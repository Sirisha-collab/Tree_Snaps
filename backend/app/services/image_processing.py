"""OpenCV image pipeline: decode, normalise, quality-check and enhance photos.

Nothing here identifies the tree – it prepares images for the vision model and
measures photo quality so the app can be honest about how reliable a result is.
"""
from __future__ import annotations

import base64
import hashlib
from dataclasses import dataclass, field

import cv2
import numpy as np

AI_MAX_SIDE = 1280      # long side sent to the vision model
DISPLAY_MAX_SIDE = 1600  # long side stored for the dashboard / PDF
THUMB_MAX_SIDE = 360


class ImageError(ValueError):
    """Raised when an uploaded file is not a usable image."""


@dataclass
class ProcessedImage:
    label: str
    sha256: str
    width: int
    height: int
    ai_jpeg: bytes
    display_jpeg: bytes
    thumb_jpeg: bytes
    quality: dict = field(default_factory=dict)
    leaf_zoom_jpeg: bytes | None = None

    @property
    def leaf_zoom_data_url(self) -> str | None:
        if not self.leaf_zoom_jpeg:
            return None
        return "data:image/jpeg;base64," + base64.b64encode(self.leaf_zoom_jpeg).decode()

    @property
    def ai_data_url(self) -> str:
        return "data:image/jpeg;base64," + base64.b64encode(self.ai_jpeg).decode()


def _resize_max(img: np.ndarray, max_side: int) -> np.ndarray:
    h, w = img.shape[:2]
    scale = max_side / max(h, w)
    if scale >= 1:
        return img
    return cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)


def _encode_jpeg(img: np.ndarray, quality: int = 85) -> bytes:
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not ok:
        raise ImageError("Could not encode image")
    return buf.tobytes()


def _dominant_colors(img: np.ndarray, k: int = 4) -> list[dict]:
    small = cv2.resize(img, (64, 64), interpolation=cv2.INTER_AREA)
    data = small.reshape(-1, 3).astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0)
    _, labels, centers = cv2.kmeans(data, k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.flatten(), minlength=k)
    order = np.argsort(-counts)
    out = []
    for i in order:
        b, g, r = (int(c) for c in centers[i])
        out.append({"hex": f"#{r:02x}{g:02x}{b:02x}", "share": round(float(counts[i] / counts.sum()), 3)})
    return out


def artificial_hint(work: np.ndarray, hsv: np.ndarray, gray: np.ndarray) -> dict:
    """Weak supporting signal for plastic/artificial foliage (the AI makes the decision).

    Real leaves vary in hue and saturation and show fine vein texture; plastic leaves tend to be one
    flat, saturated green with smooth surfaces and bright glare.
    """
    h, s, v = hsv[..., 0].astype(np.float32), hsv[..., 1].astype(np.float32), hsv[..., 2].astype(np.float32)
    leaf = (h >= 30) & (h <= 90) & (s > 40) & (v > 35)
    n = int(leaf.sum())
    if n < 800:
        return {"score": None, "reasons": [], "leaf_pixels": n}
    hue_std, sat_std, sat_mean = float(h[leaf].std()), float(s[leaf].std()), float(s[leaf].mean())
    around = cv2.dilate(leaf.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    glare = float(((v > 235) & (s < 45) & around).sum() / max(1, around.sum()))
    lap = cv2.Laplacian(gray, cv2.CV_32F)
    leaf_texture = float(np.abs(lap[leaf]).mean())

    score, reasons = 0, []
    if hue_std < 5:
        score += 30; reasons.append("Leaf colour is unusually uniform")
    elif hue_std < 8:
        score += 12
    if sat_std < 22:
        score += 20; reasons.append("Very little natural colour variation between leaves")
    if sat_mean > 165:
        score += 15; reasons.append("Very saturated, bright green")
    if glare > 0.04:
        score += 20; reasons.append("Shiny glare on leaves, like plastic")
    if leaf_texture < 4:
        score += 15; reasons.append("Leaves look smooth, with little vein texture")
    return {"score": min(100, score), "reasons": reasons, "leaf_pixels": n,
            "hue_std": round(hue_std, 1), "sat_std": round(sat_std, 1), "sat_mean": round(sat_mean, 1),
            "glare": round(glare, 3), "leaf_texture": round(leaf_texture, 2)}


def assess_quality(img: np.ndarray) -> dict:
    """Return objective photo-quality metrics and human-readable issues."""
    work = _resize_max(img, 800)
    gray = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(work, cv2.COLOR_BGR2HSV)

    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(hsv[..., 2].mean())
    contrast = float(gray.std())

    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    vegetation = float(((h >= 30) & (h <= 90) & (s > 40) & (v > 35)).mean())
    bark_tones = float(((h >= 5) & (h <= 25) & (s > 30) & (v > 30) & (v < 200)).mean())
    edges = cv2.Canny(gray, 80, 160)
    texture = float((edges > 0).mean())

    ih, iw = img.shape[:2]
    issues: list[str] = []
    score = 100.0

    if sharpness < 40:
        issues.append("Photo looks blurry – hold steady and tap to focus.")
        score -= 35
    elif sharpness < 100:
        issues.append("Photo is slightly soft; fine details may be lost.")
        score -= 15
    if brightness < 60:
        issues.append("Photo is quite dark – try better light.")
        score -= 20
    elif brightness > 225:
        issues.append("Photo is over-exposed – avoid shooting into the sun.")
        score -= 15
    if contrast < 25:
        issues.append("Low contrast – textures of bark/leaves are hard to read.")
        score -= 10
    if min(ih, iw) < 400:
        issues.append("Low resolution – a larger photo will improve accuracy.")
        score -= 15
    if vegetation < 0.03 and bark_tones < 0.05:
        issues.append("Little foliage or bark detected – make sure a tree fills the frame.")
        score -= 20

    return {
        "score": int(max(0, min(100, round(score)))),
        "sharpness": round(sharpness, 1),
        "brightness": round(brightness, 1),
        "contrast": round(contrast, 1),
        "vegetation_ratio": round(vegetation, 3),
        "bark_tone_ratio": round(bark_tones, 3),
        "texture_density": round(texture, 3),
        "resolution": f"{iw}x{ih}",
        "dominant_colors": _dominant_colors(work),
        "artificial_hint": artificial_hint(work, hsv, gray),
        "issues": issues,
    }


def _enhance_for_ai(img: np.ndarray, quality: dict) -> np.ndarray:
    """Gentle CLAHE boost on dark / flat photos so bark and leaf texture is visible."""
    if quality["brightness"] >= 70 and quality["contrast"] >= 35:
        return img
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    l = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(l)
    return cv2.cvtColor(cv2.merge((l, a, b)), cv2.COLOR_LAB2BGR)


def leaf_zoom(img: np.ndarray) -> bytes | None:
    """Crop the leafiest square of the photo so the AI can see leaf shape and tip up close.

    Skipped for small photos – enlarging a few pixels does not add detail.
    """
    h, w = img.shape[:2]
    if min(h, w) < 700:
        return None
    scale = 400 / max(h, w)
    small = cv2.resize(img, (max(1, int(w * scale)), max(1, int(h * scale))), interpolation=cv2.INTER_AREA)
    hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
    green = ((hsv[..., 0] >= 30) & (hsv[..., 0] <= 90) & (hsv[..., 1] > 40) & (hsv[..., 2] > 35)).astype(np.uint8)
    sh, sw = green.shape
    win = int(min(sh, sw) * 0.35)
    if win < 20:
        return None
    integral = cv2.integral(green)
    best, best_xy = -1, (0, 0)
    for y in range(0, sh - win + 1, 6):
        for x in range(0, sw - win + 1, 6):
            total = integral[y + win, x + win] - integral[y, x + win] - integral[y + win, x] + integral[y, x]
            if total > best:
                best, best_xy = total, (x, y)
    if best < win * win * 0.25:  # not enough foliage to be worth zooming
        return None
    x, y = best_xy
    x0, y0, size = int(x / scale), int(y / scale), int(win / scale)
    crop = img[y0 : y0 + size, x0 : x0 + size]
    if crop.size == 0:
        return None
    return _encode_jpeg(_resize_max(crop, 1024), 88)


def _safe_zoom(img: np.ndarray) -> bytes | None:
    try:
        return leaf_zoom(img)
    except cv2.error:  # never let the optional zoom break an analysis
        return None


def _decode_heic(data: bytes) -> np.ndarray | None:
    """Decode iPhone HEIC/HEIF photos (OpenCV can't) via the free pillow-heif package."""
    try:
        import io

        import pillow_heif
        from PIL import Image, ImageOps

        pillow_heif.register_heif_opener()
        with Image.open(io.BytesIO(data)) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            return cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    except Exception:  # noqa: BLE001 – not HEIC, or pillow-heif not installed
        return None


def process_image(data: bytes, label: str = "photo") -> ProcessedImage:
    if not data:
        raise ImageError("Empty file")
    arr = np.frombuffer(data, dtype=np.uint8)
    # IMREAD_COLOR honours EXIF orientation, so phone photos come out upright.
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        img = _decode_heic(data)  # iPhone HEIC/HEIF photos
    if img is None:
        raise ImageError(
            "Unsupported image format. Please use JPG, PNG, WebP or HEIC."
        )

    quality = assess_quality(img)
    display = _resize_max(img, DISPLAY_MAX_SIDE)
    ai_img = _enhance_for_ai(_resize_max(img, AI_MAX_SIDE), quality)
    thumb = _resize_max(img, THUMB_MAX_SIDE)
    h, w = img.shape[:2]

    return ProcessedImage(
        label=label,
        sha256=hashlib.sha256(data).hexdigest(),
        width=w,
        height=h,
        ai_jpeg=_encode_jpeg(ai_img, 85),
        display_jpeg=_encode_jpeg(display, 85),
        thumb_jpeg=_encode_jpeg(thumb, 75),
        quality=quality,
        leaf_zoom_jpeg=_safe_zoom(img) if label != "leaves" else None,
    )
