"""TreeSnap AI – FastAPI backend."""
from __future__ import annotations

import hashlib
import mimetypes
import logging
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .config import settings
from .prompts import build_prompt
from .services.analysis import build_result
from .services.groq_client import AIServiceError, analyze_images
from .services.image_processing import ImageError, process_image
from .services.report import build_pdf
from .services.store import store

mimetypes.add_type("application/manifest+json", ".webmanifest")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("treesnap")

VALID_LABELS = {"whole_tree", "leaves", "bark", "trunk", "roots", "flowers", "fruit", "other"}
RATE_LIMIT_PER_HOUR = 60


@asynccontextmanager
async def lifespan(_: FastAPI):
    await store.connect()
    if not settings.groq_api_key:
        log.warning("GROQ_API_KEY missing – add it to backend/.env (free at console.groq.com)")
    yield
    await store.close()


app = FastAPI(title="TreeSnap AI", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------- helpers
def _photo_urls(analysis_id: str, labels: list[str]) -> list[dict]:
    return [
        {"index": i, "label": lbl, "url": f"/api/analysis/{analysis_id}/image/{i}"}
        for i, lbl in enumerate(labels)
    ]


async def _get_analysis(analysis_id: str) -> dict:
    if not analysis_id.isalnum():
        raise HTTPException(400, "Invalid analysis id")
    data = await store.get_json(f"analysis:{analysis_id}")
    if not data:
        raise HTTPException(404, "Analysis not found or expired")
    return data


# --------------------------------------------------------------------------- routes
@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "storage": store.mode,
        "groq_configured": bool(settings.groq_api_key),
        "models": settings.groq_models,
        "max_images": settings.max_images,
        "total_analyses": await store.get_int("stats:total"),
    }


async def _rate_limit(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    hour = datetime.now(timezone.utc).strftime("%Y%m%d%H")
    if await store.incr(f"rl:{ip}:{hour}", ttl=3600) > RATE_LIMIT_PER_HOUR:
        raise HTTPException(429, "Too many analyses this hour – please try again later.")


async def _run_ai(processed, labels, circumference_cm, region, species_hint):
    """Pass 1 identifies; if unsure, pass 2 takes a careful second look at the look-alikes."""
    images = [p.ai_data_url for p in processed]
    ai_labels = list(labels)
    # Fill free image slots with automatic leaf zooms so the AI can see leaf shape and tip.
    for i, p in enumerate(processed):
        if len(images) >= settings.max_images:
            break
        if p.leaf_zoom_data_url:
            images.append(p.leaf_zoom_data_url)
            ai_labels.append(f"automatic zoom on the leaves, cropped from photo {i + 1} (same tree)")
    labels_for_prompt = ai_labels
    prompt = build_prompt(labels_for_prompt, circumference_cm, region, species_hint=species_hint)
    try:
        raw, model = await analyze_images(prompt, images)
    except AIServiceError as exc:
        raise HTTPException(exc.status_code, str(exc)) from exc

    review = "user_hint" if species_hint else None
    ident = raw.get("identification") or {}
    try:
        confidence = float(ident.get("confidence") or 0)
    except (TypeError, ValueError):
        confidence = 0
    if (
        not species_hint
        and settings.verify_below
        and raw.get("is_tree", True)
        and not (raw.get("authenticity") or {}).get("is_artificial")
        and confidence < settings.verify_below
    ):
        candidates = [f"{ident.get('common_name')} ({ident.get('scientific_name')})"]
        candidates += [
            f"{a.get('common_name')} ({a.get('scientific_name')})"
            for a in (ident.get("alternatives") or [])[:3]
            if isinstance(a, dict) and a.get("common_name")
        ]
        if len(candidates) > 1:
            try:
                prompt2 = build_prompt(labels_for_prompt, circumference_cm, region, candidates=candidates)
                raw2, model2 = await analyze_images(prompt2, images, settings.verify_reasoning_effort)
                if isinstance(raw2.get("identification"), dict) and raw2["identification"].get("common_name"):
                    log.info("Second look: %s -> %s", ident.get("scientific_name"),
                             raw2["identification"].get("scientific_name"))
                    raw, model, review = raw2, model2, "second_look"
            except AIServiceError as exc:  # rate limit etc. – keep the first answer, but say so
                log.warning("Second-look pass skipped: %s", exc)
                review = "second_look_skipped"
    return raw, model, review


async def _finish(processed, labels, circumference_cm, region, species_hint, cache_key=None):
    raw, model, review = await _run_ai(processed, labels, circumference_cm, region, species_hint)
    result = build_result(
        raw,
        labels=labels,
        qualities=[p.quality for p in processed],
        circumference_cm=circumference_cm,
        region=region,
        species_hint=species_hint,
        verified=review in {"second_look", "user_hint"},
    )
    analysis_id = uuid.uuid4().hex
    result.update(
        {
            "id": analysis_id,
            "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "model": model,
            "review": review,
            "photos": [
                {**ph, "quality": p.quality, "width": p.width, "height": p.height}
                for ph, p in zip(_photo_urls(analysis_id, labels), processed)
            ],
            "cached": False,
        }
    )
    ttl = settings.cache_ttl_seconds
    for i, p in enumerate(processed):
        await store.set_bytes(f"img:{analysis_id}:{i}", p.display_jpeg, ttl)
    await store.set_bytes(f"thumb:{analysis_id}", processed[0].thumb_jpeg, ttl)
    await store.set_json(f"analysis:{analysis_id}", result, ttl)
    if cache_key:
        await store.set_str(cache_key, analysis_id, ttl)
    await store.push_history(analysis_id)
    await store.incr("stats:total")
    return result


def _clean_hint(hint: Optional[str]) -> Optional[str]:
    hint = " ".join((hint or "").split())[:60]
    return hint or None


@app.post("/api/analyze")
async def analyze(
    request: Request,
    files: list[UploadFile] = File(..., description="1-3 photos of the same tree"),
    labels: list[str] = Form(default=[]),
    circumference_cm: Optional[float] = Form(default=None),
    region: Optional[str] = Form(default=None),
    species_hint: Optional[str] = Form(default=None),
    force: bool = Form(default=False),
):
    await _rate_limit(request)

    if not files:
        raise HTTPException(400, "Please add at least one photo.")
    if len(files) > settings.max_images:
        raise HTTPException(400, f"Up to {settings.max_images} photos per analysis.")
    if circumference_cm is not None and not (5 <= circumference_cm <= 3000):
        raise HTTPException(400, "Circumference should be between 5 and 3000 cm.")
    region = (region or "").strip()[:80] or None
    species_hint = _clean_hint(species_hint)
    labels = [(labels[i] if i < len(labels) else "whole_tree") for i in range(len(files))]
    labels = [lbl if lbl in VALID_LABELS else "other" for lbl in labels]

    processed = []
    for f, lbl in zip(files, labels):
        data = await f.read()
        if len(data) > settings.max_upload_mb * 1024 * 1024:
            raise HTTPException(413, f"'{f.filename}' is larger than {settings.max_upload_mb:.0f} MB.")
        try:
            processed.append(await run_in_threadpool(process_image, data, lbl))
        except ImageError as exc:
            raise HTTPException(415, f"{f.filename}: {exc}") from exc

    # Identical photos + inputs => instant cached result (no AI call)
    fingerprint = "|".join(
        [p.sha256 for p in processed] + labels + [str(circumference_cm), str(region), str(species_hint), "v5"]
    )
    cache_key = "cache:" + hashlib.sha256(fingerprint.encode()).hexdigest()
    if not force:
        cached_id = await store.get_str(cache_key)
        if cached_id:
            cached = await store.get_json(f"analysis:{cached_id}")
            if cached:
                await store.push_history(cached_id)
                return {**cached, "cached": True}

    return await _finish(processed, labels, circumference_cm, region, species_hint, cache_key)


class ReanalyzeBody(BaseModel):
    species_hint: str = Field(..., min_length=2, max_length=60)


@app.post("/api/analysis/{analysis_id}/reanalyze")
async def reanalyze(analysis_id: str, body: ReanalyzeBody, request: Request):
    """Re-run the analysis on the stored photos with the user's species suggestion."""
    await _rate_limit(request)
    previous = await _get_analysis(analysis_id)
    labels = previous["inputs"]["labels"]
    processed = []
    for i, lbl in enumerate(labels):
        data = await store.get_bytes(f"img:{analysis_id}:{i}")
        if not data:
            raise HTTPException(404, "Original photos have expired – please upload them again.")
        processed.append(await run_in_threadpool(process_image, data, lbl))
    return await _finish(
        processed, labels, previous["inputs"].get("circumference_cm"),
        previous["inputs"].get("region"), _clean_hint(body.species_hint),
    )


@app.get("/api/analysis/{analysis_id}")
async def get_analysis(analysis_id: str):
    return await _get_analysis(analysis_id)


@app.get("/api/analysis/{analysis_id}/image/{index}")
async def get_image(analysis_id: str, index: int):
    if not analysis_id.isalnum():
        raise HTTPException(400, "Invalid id")
    data = await store.get_bytes(f"img:{analysis_id}:{index}")
    if not data:
        raise HTTPException(404, "Image not found")
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/analysis/{analysis_id}/thumb")
async def get_thumb(analysis_id: str):
    if not analysis_id.isalnum():
        raise HTTPException(400, "Invalid id")
    data = await store.get_bytes(f"thumb:{analysis_id}")
    if not data:
        raise HTTPException(404, "Thumbnail not found")
    return Response(data, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/analysis/{analysis_id}/report.pdf")
async def get_report(analysis_id: str, inline: bool = False):
    result = await _get_analysis(analysis_id)
    image = await store.get_bytes(f"img:{analysis_id}:0")
    pdf = await run_in_threadpool(build_pdf, result, image)
    name = "".join(c if (c.isascii() and c.isalnum()) else "-" for c in result["identification"]["common_name"]).strip("-").lower()
    return Response(
        pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{"inline" if inline else "attachment"}; '
                                        f'filename="treesnap-{name or "report"}-{analysis_id[:6]}.pdf"'},
    )


@app.get("/api/history")
async def history():
    items = []
    for aid in await store.history_ids():
        data = await store.get_json(f"analysis:{aid}")
        if not data:
            await store.remove_history(aid)
            continue
        items.append(
            {
                "id": aid,
                "created_at": data["created_at"],
                "common_name": data["identification"]["common_name"],
                "scientific_name": data["identification"]["scientific_name"],
                "confidence": data["identification"]["confidence"],
                "age_display": data["age"]["display"],
                "thumb_url": f"/api/analysis/{aid}/thumb",
            }
        )
    return {"items": items, "storage": store.mode}


@app.delete("/api/history/{analysis_id}")
async def delete_history(analysis_id: str):
    await store.remove_history(analysis_id)
    return {"ok": True}


# --------------------------------------------------------------------------- SPA
# After `npm run build`, the backend also serves the frontend at http://localhost:8000
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str):
        candidate = DIST / full_path
        if full_path and candidate.is_file() and DIST in candidate.resolve().parents:
            return FileResponse(candidate)
        return FileResponse(DIST / "index.html")
