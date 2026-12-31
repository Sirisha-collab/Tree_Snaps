from __future__ import annotations

import asyncio
import json
import logging
import re

import httpx

from ..config import settings

log = logging.getLogger("treesnap.groq")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


class AIServiceError(RuntimeError):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


def _extract_json(text: str) -> dict:
    text = re.sub(r"<think>.*?</think>", "", text or "", flags=re.S).strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip(), flags=re.I)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            return json.loads(text[start : end + 1])
        raise


def _payload_variants(model: str, content: list, effort: str) -> list[dict]:
    base = {
        "model": model,
        "messages": [{"role": "user", "content": content}],
        "temperature": 0.2,
        "max_completion_tokens": 3000,
    }
    full = {
        **base,
        "response_format": {"type": "json_object"},
        "reasoning_effort": effort,
        "reasoning_format": "hidden",
    }
    json_only = {**base, "response_format": {"type": "json_object"}}
    return [full, json_only, base]


def _is_model_unavailable(status: int, body: str) -> bool:
    b = body.lower()
    return status == 404 or any(
        k in b for k in ("model_not_found", "decommissioned", "does not exist", "model_decommissioned")
    )


async def analyze_images(
    prompt: str, image_data_urls: list[str], reasoning_effort: str | None = None
) -> tuple[dict, str]:
    """Send prompt + images to Groq. Returns (parsed_json, model_used)."""
    if not settings.groq_api_key:
        raise AIServiceError(
            "GROQ_API_KEY is not set. Get a free key at https://console.groq.com/keys "
            "and put it in backend/.env",
            status_code=503,
        )

    content: list = [{"type": "text", "text": prompt}]
    content += [{"type": "image_url", "image_url": {"url": u}} for u in image_data_urls]
    headers = {"Authorization": f"Bearer {settings.groq_api_key}"}
    last_error = "No Groq model available"

    async with httpx.AsyncClient(timeout=settings.groq_timeout) as client:
        for model in settings.groq_models:
            for payload in _payload_variants(model, content, reasoning_effort or settings.groq_reasoning_effort):
                try:
                    resp = await client.post(GROQ_URL, json=payload, headers=headers)
                except httpx.HTTPError as exc:
                    raise AIServiceError(f"Could not reach Groq: {exc}") from exc

                body = resp.text
                if resp.status_code == 200:
                    try:
                        text = resp.json()["choices"][0]["message"]["content"]
                        return _extract_json(text), model
                    except (KeyError, IndexError, json.JSONDecodeError, TypeError) as exc:
                        last_error = f"Model returned unparseable output ({exc})"
                        log.warning("%s: %s", model, last_error)
                        continue  # try a simpler payload variant
                if resp.status_code == 401:
                    raise AIServiceError("Groq rejected the API key (401). Check GROQ_API_KEY.", 401)
                if resp.status_code == 429:
                    try:
                        wait = float(resp.headers.get("retry-after", "0"))
                    except ValueError:
                        wait = 0
                    if 0 < wait <= 20 and not payload.get("_retried"):
                        log.info("Groq rate limit – waiting %.0fs and retrying", wait)
                        await asyncio.sleep(wait + 0.5)
                        payload["_retried"] = True
                        resp = await client.post(GROQ_URL, json={k: v for k, v in payload.items() if k != "_retried"},
                                                 headers=headers)
                        if resp.status_code == 200:
                            try:
                                text = resp.json()["choices"][0]["message"]["content"]
                                return _extract_json(text), model
                            except (KeyError, IndexError, json.JSONDecodeError, TypeError):
                                pass
                    raise AIServiceError(
                        "Groq free-tier rate limit reached. Please wait a minute and try again.", 429
                    )
                if resp.status_code == 413:
                    raise AIServiceError("Images are too large for the AI service.", 413)
                if _is_model_unavailable(resp.status_code, body):
                    log.warning("Model %s unavailable, trying next. %s", model, body[:200])
                    last_error = f"Model {model} unavailable"
                    break  # next model
                # 400 for an unsupported parameter -> try next, simpler variant
                last_error = f"Groq error {resp.status_code}: {body[:300]}"
                log.warning("%s", last_error)

    raise AIServiceError(last_error)
