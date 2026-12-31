from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env regardless of the current working directory
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

def _list(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]

@dataclass(frozen=True)
class Settings:
    groq_api_key: str = os.getenv("GROQ_API_KEY", "").strip()
    groq_models: list[str] = field(
        default_factory=lambda: _list(
            os.getenv(
                "GROQ_MODELS",
                "qwen/qwen3.8-27b,meta-llama/llama-4-scout-17b-16e-instruct",
            )
        )
    )
    groq_reasoning_effort: str = os.getenv("GROQ_REASONING_EFFORT", "low")
    
    verify_below: int = int(os.getenv("VERIFY_BELOW_CONFIDENCE", "80"))
    verify_reasoning_effort: str = os.getenv("VERIFY_REASONING_EFFORT", "medium")
    groq_timeout: float = float(os.getenv("GROQ_TIMEOUT", "60"))

    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    cache_ttl_seconds: int = int(os.getenv("CACHE_TTL_SECONDS", str(7 * 24 * 3600)))
    history_size: int = int(os.getenv("HISTORY_SIZE", "24"))

    max_images: int = int(os.getenv("MAX_IMAGES", "3"))  # Groq vision limit per request
    max_upload_mb: float = float(os.getenv("MAX_UPLOAD_MB", "15"))
    low_confidence_threshold: int = int(os.getenv("LOW_CONFIDENCE_THRESHOLD", "60"))

    cors_origins: list[str] = field(
        default_factory=lambda: _list(
            os.getenv(
                "CORS_ORIGINS",
                "http://localhost:5173,http://127.0.0.1:5173",
            )
        )
    )


settings = Settings()
