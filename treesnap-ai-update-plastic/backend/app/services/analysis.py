"""Turn raw model output into a cautious, validated result.

The AI's numbers are never shown as-is: confidence is tempered by objective
photo quality, and age is always returned as a deliberately wide range using
the ISA growth-factor method when a trunk measurement exists.
"""
from __future__ import annotations

import math
import re
from typing import Any

from ..config import settings

AGE_DISCLAIMER = (
    "Age is an estimate, not a measurement. The only precise methods are counting "
    "growth rings from an increment core (taken by a professional) or documented "
    "planting records. Site, soil, water, climate and competition can make trees of "
    "the same size differ in age by decades."
)
MEDICAL_DISCLAIMER = (
    "Traditional and documented uses for information only – not medical advice. "
    "Never consume plant material without guidance from a qualified professional."
)
EDIBLE_DISCLAIMER = (
    "Never eat any part of a tree based on an AI identification alone. Confirm the species with a "
    "local expert first – several look-alikes are toxic."
)
VIEW_LABELS = {
    "leaves": "Close-up of leaves (both sides if possible)",
    "bark": "Close-up of bark at chest height",
    "trunk": "Whole trunk with a person or object for scale",
    "roots": "Base of the trunk, root flare or hanging aerial roots",
    "whole_tree": "Whole tree from a distance",
    "flowers": "Flowers or buds",
    "fruit": "Fruit, nuts, cones or seeds",
}
DEFAULT_GF = (3.5, 5.5)  # generic years-per-inch when the species is unknown


# --------------------------------------------------------------------------- helpers
def _num(v: Any, default: float | None = None) -> float | None:
    try:
        if v is None or v == "":
            return default
        f = float(v)
        return f if math.isfinite(f) else default
    except (TypeError, ValueError):
        return default


def _str(v: Any, default: str = "") -> str:
    if v is None:
        return default
    return str(v).strip() or default


def _list(v: Any, limit: int = 8) -> list[str]:
    if isinstance(v, str):
        v = [v]
    if not isinstance(v, list):
        return []
    return [str(x).strip() for x in v if str(x).strip()][:limit]


def _short(v: Any, limit: int = 32) -> str:
    """Keep chip-sized fields short: cut at the first comma/parenthesis if too long."""
    text = _str(v)
    if len(text) <= limit:
        return text
    for sep in (" (", ",", ";", " – ", " - "):
        if sep in text and text.index(sep) <= limit:
            return text[: text.index(sep)].strip()
    return text[: limit - 1].rstrip() + "…"


def _uses(v: Any) -> list[dict]:
    out = []
    for item in v if isinstance(v, list) else []:
        if isinstance(item, str) and item.strip():
            out.append({"use": item.strip(), "part": "", "why": "", "when": ""})
        elif isinstance(item, dict) and _str(item.get("use")):
            out.append({k: _str(item.get(k)) for k in ("use", "part", "why", "when")})
    return out[:5]


def _edibility(v: Any) -> dict:
    v = v if isinstance(v, dict) else {}
    verdict = _str(v.get("verdict"), "unknown").lower().split("|")[0].strip()
    if verdict not in {"edible", "partly edible", "not edible", "unknown"}:
        verdict = "unknown"
    parts = []
    for p in v.get("parts") or []:
        if isinstance(p, dict) and _str(p.get("part")):
            edible = p.get("edible")
            if isinstance(edible, str):
                edible = edible.strip().lower() in {"true", "yes", "edible"}
            parts.append({"part": _str(p.get("part")), "edible": bool(edible),
                          "why": _str(p.get("why")), "when": _str(p.get("when"))})
    return {"verdict": verdict, "summary": _str(v.get("summary")), "parts": parts[:6],
            "disclaimer": EDIBLE_DISCLAIMER}


def _checks(v: Any) -> list[dict]:
    out = []
    for c in v if isinstance(v, list) else []:
        if isinstance(c, dict) and _str(c.get("feature")):
            out.append({k: _str(c.get(k)) for k in ("feature", "observed", "supports")})
    return out[:6]


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _nice(n: float) -> int:
    """Round age bounds to honest, non-precise-looking numbers."""
    if n < 10:
        return max(1, int(round(n)))
    if n < 50:
        return int(5 * round(n / 5))
    return int(10 * round(n / 10))


def confidence_label(score: int) -> str:
    if score >= 85:
        return "High"
    if score >= 65:
        return "Good"
    if score >= 45:
        return "Moderate"
    return "Low"


def reliability_label(score: int) -> str:
    if score >= 60:
        return "Fair"
    if score >= 40:
        return "Moderate"
    return "Low"


# --------------------------------------------------------------------------- age
def approx_age(lo: float, hi: float) -> int:
    """One easy-to-read number for the simple view: the middle of the range, rounded to 5 (10 above 100)."""
    mid = (lo + hi) / 2
    if mid < 10:
        return max(1, int(round(mid)))
    step = 10 if mid >= 100 else 5
    return int(step * round(mid / step))


def estimate_age(raw_age: dict, circumference_cm: float | None, id_confidence: int) -> dict:
    v_min = _num(raw_age.get("visual_age_min"))
    v_max = _num(raw_age.get("visual_age_max"))
    if v_min is None and v_max is None:
        v_min, v_max = 10, 60
    v_min = v_min if v_min is not None else (v_max or 20) * 0.5
    v_max = v_max if v_max is not None else v_min * 2
    if v_min > v_max:
        v_min, v_max = v_max, v_min

    gf_min = _num(raw_age.get("growth_factor_min"))
    gf_max = _num(raw_age.get("growth_factor_max"))
    if not gf_min or not gf_max:
        gf_min, gf_max = DEFAULT_GF
    gf_min, gf_max = sorted((_clamp(gf_min, 1.5, 10), _clamp(gf_max, 1.5, 10)))
    if id_confidence < 50:  # species uncertain -> growth factor uncertain
        gf_min, gf_max = min(gf_min, DEFAULT_GF[0]), max(gf_max, DEFAULT_GF[1])

    d_min = _num(raw_age.get("trunk_diameter_cm_min"))
    d_max = _num(raw_age.get("trunk_diameter_cm_max"))
    ai_reliability = int(_clamp(_num(raw_age.get("reliability"), 30), 0, 100))

    if circumference_cm and circumference_cm > 0:
        dbh_cm = circumference_cm / math.pi
        dbh_in = dbh_cm / 2.54
        lo, hi = dbh_in * gf_min * 0.8, dbh_in * gf_max * 1.2  # ±20 % for site conditions
        method = "measured_girth"
        method_label = "Measured trunk circumference × species growth factor (ISA method)"
        reliability = int(_clamp(40 + id_confidence * 0.3, 35, 72))
        diameter = {"min": round(dbh_cm, 1), "max": round(dbh_cm, 1), "measured": True}
    elif d_min and d_max:
        d_min, d_max = sorted((d_min, d_max))
        g_lo = d_min / 2.54 * gf_min
        g_hi = d_max / 2.54 * gf_max
        lo, hi = (v_min + g_lo) / 2, (v_max + g_hi) / 2
        method = "visual_with_scale"
        method_label = "Visual girth estimate with scale reference + bark and crown maturity"
        reliability = int(_clamp(min(ai_reliability, 45), 15, 45))
        diameter = {"min": round(d_min), "max": round(d_max), "measured": False}
    else:
        lo, hi = v_min, v_max
        method = "visual_only"
        method_label = "Visual maturity cues only (bark, branching, crown form)"
        reliability = int(_clamp(min(ai_reliability, 35), 10, 35))
        diameter = None

    # Enforce a minimum honest width: never narrower than ±25 % around the midpoint.
    mid = (lo + hi) / 2
    spread = 0.15 if method == "measured_girth" else 0.25
    lo, hi = min(lo, mid * (1 - spread)), max(hi, mid * (1 + spread))
    if hi - lo < 4:
        lo, hi = lo - 2, hi + 2
    lo, hi = _nice(max(1, lo)), _nice(max(lo + 2, hi))
    if hi <= lo:
        hi = lo + max(2, int(lo * 0.5))

    return {
        "min_years": lo,
        "max_years": hi,
        "display": f"{lo}–{hi} years",
        "approx_years": approx_age(lo, hi),
        "simple_text": f"About {approx_age(lo, hi)} years old",
        "life_stage": _str(raw_age.get("life_stage"), "unknown").split("|")[0].strip(),
        "method": method,
        "method_label": method_label,
        "reliability": reliability,
        "reliability_label": reliability_label(reliability),
        "growth_rate": _str(raw_age.get("growth_rate"), "unknown").split("|")[0].strip(),
        "growth_factor": {"min": round(gf_min, 1), "max": round(gf_max, 1)},
        "trunk_diameter_cm": diameter,
        "diameter_basis": _str(raw_age.get("diameter_estimation_basis")),
        "circumference_cm": circumference_cm,
        "indicators": _list(raw_age.get("indicators"), 6),
        "disclaimer": AGE_DISCLAIMER,
    }


# --------------------------------------------------------------------------- main
def build_result(
    raw: dict,
    *,
    labels: list[str],
    qualities: list[dict],
    circumference_cm: float | None,
    region: str | None,
    species_hint: str | None = None,
    verified: bool = False,
) -> dict:
    ident = raw.get("identification") or {}
    info = raw.get("tree_info") or {}
    guidance = raw.get("photo_guidance") or {}
    is_tree = bool(raw.get("is_tree", True))

    photo_quality = int(sum(q["score"] for q in qualities) / max(1, len(qualities)))
    ai_conf = int(_clamp(_num(ident.get("confidence"), 40), 0, 100))
    # Blurry/dark photos lower trust in the model's self-reported confidence.
    adjusted = ai_conf * (0.75 + 0.25 * photo_quality / 100)
    if not is_tree:
        adjusted = min(adjusted, 20)
    confidence = int(round(_clamp(adjusted, 0, 99)))

    alternatives = []
    for alt in (ident.get("alternatives") or [])[:3]:
        if isinstance(alt, dict) and alt.get("common_name"):
            alternatives.append(
                {
                    "common_name": _str(alt.get("common_name")),
                    "scientific_name": _str(alt.get("scientific_name")),
                    "confidence": int(_clamp(_num(alt.get("confidence"), 0), 0, 100)),
                    "distinguishing_tip": _str(alt.get("distinguishing_tip")),
                }
            )

    scientific = _str(ident.get("scientific_name"), "Unknown")
    genus = _str(ident.get("genus"), scientific.split(" ")[0] if scientific != "Unknown" else "Unknown")
    species = _str(ident.get("species"), scientific.split(" ")[1] if len(scientific.split(" ")) > 1 else "sp.")

    common = _str(ident.get("common_name"), "Unidentified tree")
    taken = {common.lower()} | {a["common_name"].lower() for a in alternatives}
    def _dup(name: str) -> bool:
        n = name.lower()
        return any(n == t or n in t or t in n for t in taken) or "regional" in n

    other_names = [n for n in _list(ident.get("other_common_names"), 8) if not _dup(n)][:4]

    identification = {
        "common_name": common,
        "scientific_name": scientific,
        "family": _str(ident.get("family"), "Unknown"),
        "genus": genus,
        "species": species,
        "other_common_names": other_names,
        "confidence": confidence,
        "ai_confidence": ai_conf,
        "confidence_label": confidence_label(confidence),
        "confidence_rationale": _str(ident.get("confidence_rationale")),
        "key_features": _list(ident.get("key_features_observed"), 6),
        "alternatives": alternatives,
        "lookalike_checks": _checks(ident.get("lookalike_checks")),
    }

    age = estimate_age(raw.get("age_estimate") or {}, circumference_cm, confidence)

    chars = info.get("characteristics") or {}
    tree_info = {
        "description": _str(info.get("description")),
        "typical_lifespan": _str(info.get("typical_lifespan"), "Unknown"),
        "typical_height": _str(info.get("typical_height"), "Unknown"),
        "native_range": _short(info.get("native_range"), 60) or "Unknown",
        "growth_habit": _short(info.get("growth_habit"), 28),
        "characteristics": {
            k: _str(chars.get(k)) for k in ("leaves", "bark", "roots", "flowers", "fruit", "crown_shape")
        },
        "medicinal_uses": _uses(info.get("medicinal_uses")),
        "edibility": _edibility(info.get("edibility")),
        "medical_disclaimer": MEDICAL_DISCLAIMER,
        "environmental_benefits": _list(info.get("environmental_benefits"), 6),
        "wildlife_value": _str(info.get("wildlife_value")),
        "conservation_status": _short(info.get("conservation_status"), 24) or "Unknown",
        "toxicity_warning": _str(info.get("toxicity_warning")) or None,
        "fun_fact": _str(info.get("fun_fact")),
    }

    # ---- photo requests ------------------------------------------------------
    provided = set(labels)
    requested: list[dict] = []
    for item in guidance.get("requested_views") or []:
        if isinstance(item, dict):
            view = _str(item.get("view")).lower().replace(" ", "_").split("|")[0].strip()
            if view in VIEW_LABELS and view not in provided and view not in {r["view"] for r in requested}:
                requested.append({"view": view, "label": VIEW_LABELS[view], "reason": _str(item.get("reason"))})

    low = confidence < settings.low_confidence_threshold
    small_photo = any("Low resolution" in i for q in qualities for i in q["issues"])
    if small_photo and "leaves" not in provided and "leaves" not in {r["view"] for r in requested}:
        requested.insert(0, {"view": "leaves", "label": VIEW_LABELS["leaves"],
                             "reason": "The photo is too small to see leaf shape."})
    needs_more = (not is_tree) or low or small_photo or bool(guidance.get("needs_more_photos"))
    if needs_more and not requested:
        for view in ("leaves", "bark", "roots", "whole_tree"):
            if view not in provided:
                requested.append({"view": view, "label": VIEW_LABELS[view], "reason": ""})
            if len(requested) == 2:
                break

    if not is_tree:
        message = _str(raw.get("not_tree_reason"), "We couldn't find a tree in this photo.")
    elif low:
        message = (
            f"Confidence is {confidence}% – too low to be sure. Adding the photos below "
            "usually makes identification much more reliable."
        )
    elif needs_more:
        message = "Result looks plausible, but extra photos would help confirm it."
    else:
        message = ""

    simple = raw.get("simple_summary") or {}
    simple_uses = [u.rstrip(".") for u in _list(simple.get("simple_uses"), 5)]
    if not simple_uses:  # fall back to short titles of documented uses / benefits
        simple_uses = tree_info["environmental_benefits"][:2] + [u["use"] for u in tree_info["medicinal_uses"][:3]]
    name = identification["common_name"]
    also = list(identification["other_common_names"])
    paren = re.match(r"^(.+?)\s*\((.+)\)\s*$", name)  # "Peepal (Sacred Fig)" -> "Peepal" + "Sacred Fig"
    if paren:
        name = paren.group(1).strip()
        extra = paren.group(2).strip()
        if extra.lower() in {"artificial", "fake", "plastic", "silk", "imitation"}:
            pass
        elif extra.lower() not in {a.lower() for a in also}:
            also.insert(0, extra)
    also = also[:4]
    if is_tree and name and "tree" not in name.lower():
        name = f"{name} tree"
    also_text = ", ".join(also[:-1]) + f" or {also[-1]}" if len(also) > 1 else (also[0] if also else "")
    # ---- real or artificial? The AI decides from the leaves; OpenCV adds a supporting hint ----
    auth_raw = raw.get("authenticity") if isinstance(raw.get("authenticity"), dict) else {}
    ai_fake = bool(auth_raw.get("is_artificial"))
    ai_fake_conf = int(_clamp(_num(auth_raw.get("confidence"), 0), 0, 100))
    hints = [q.get("artificial_hint") or {} for q in qualities]
    cv_scores = [h["score"] for h in hints if h.get("score") is not None]
    cv_score = max(cv_scores) if cv_scores else None
    cv_reasons = sorted({r for h in hints for r in h.get("reasons", [])})
    if ai_fake and ai_fake_conf >= 55:
        status = "artificial"
    elif ai_fake or (cv_score is not None and cv_score >= 70):
        status = "possibly_artificial"
    else:
        status = "real"
    imitates = _str(auth_raw.get("imitates")) if ai_fake else ""
    if imitates.lower() in {"null", "none", "unknown"}:
        imitates = ""
    authenticity = {
        "status": status,
        "is_artificial": status == "artificial",
        "ai_says_artificial": ai_fake,
        "ai_confidence": ai_fake_conf,
        "opencv_score": cv_score,
        "signs": _list(auth_raw.get("signs"), 6),
        "opencv_reasons": cv_reasons,
        "imitates": imitates,
    }

    low_res = any("Low resolution" in i for q in qualities for i in q["issues"])
    unsure = is_tree and confidence < 75
    alt = alternatives[0]["common_name"] if alternatives else ""
    alt = re.sub(r"\s*\(.*\)\s*$", "", alt).strip()
    if alt and "tree" not in alt.lower():
        alt += " tree"
    also_part = f", also called {also_text}" if also_text else ""
    if not is_tree:
        sentence = "This doesn't look like a tree."
    elif unsure:
        sentence = f"This looks most like a {name}{also_part}." + (f" It could also be a {alt}." if alt else "")
    else:
        sentence = f"This is a {name}{also_part}."

    tip = ""
    if status == "artificial":
        sentence = "This looks like an artificial (plastic) tree, not a real one."
        if imitates:
            sentence += f" It is made to look like a {re.sub(r'(?i) tree$', '', imitates)} tree."
    elif status == "possibly_artificial":
        tip = "This might be an artificial (plastic) tree. Add a close-up of the leaves to check."
    if tip:
        pass
    elif low_res:
        tip = ("Your photo is small, so leaf details are too tiny for the AI to read. Use the original camera "
               "photo or add a close-up of a few leaves.")
    elif unsure:
        tip = "Not fully sure – add a close-up photo of a few leaves (showing the leaf tip) to confirm."

    summary = {
        "name": name,
        "also_called": also,
        "sentence": sentence,
        "unsure": (unsure or not is_tree) and status != "artificial",
        "artificial": status == "artificial",
        "alternative": alt if unsure else "",
        "tip": tip,
        "age_text": "No age: it is not a real tree" if status == "artificial" else age["simple_text"],
        "uses": [] if status == "artificial" else simple_uses,
    }

    return {
        "is_tree": is_tree,
        "authenticity": authenticity,
        "summary": summary,
        "observations": {k: _str(v) for k, v in (raw.get("observations") or {}).items() if _str(v)},
        "identification": identification,
        "age": age,
        "tree_info": tree_info,
        "photo_quality_score": photo_quality,
        "photo_quality_issues": sorted({i for q in qualities for i in q["issues"]}),
        "needs_more_photos": needs_more,
        "low_confidence": low or not is_tree,
        "guidance_message": message,
        "requested_views": requested[:3],
        "verified": verified,
        "inputs": {"circumference_cm": circumference_cm, "region": region, "labels": labels,
                   "species_hint": species_hint},
    }
