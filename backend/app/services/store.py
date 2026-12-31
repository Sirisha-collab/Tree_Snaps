"""Redis-backed storage with a transparent in-memory fallback.

Redis keeps: analysis results, stored photos, an image-hash cache (identical
uploads return instantly without calling the AI again), recent history and a
per-IP rate limiter. If Redis is not running the app still works – data just
lives in memory until the server restarts.
"""
from __future__ import annotations

import json
import logging
import time
from typing import Any

import redis.asyncio as aioredis

from ..config import settings

log = logging.getLogger("treesnap.store")
PREFIX = "treesnap:"


class _MemoryBackend:
    def __init__(self) -> None:
        self._data: dict[str, tuple[Any, float | None]] = {}

    def _alive(self, key: str):
        item = self._data.get(key)
        if not item:
            return None
        value, exp = item
        if exp and exp < time.time():
            self._data.pop(key, None)
            return None
        return value

    async def get(self, key):
        return self._alive(key)

    async def set(self, key, value, ex=None):
        self._data[key] = (value, time.time() + ex if ex else None)

    async def lpush(self, key, value):
        lst = self._alive(key) or []
        lst = [v for v in lst if v != value]
        lst.insert(0, value)
        self._data[key] = (lst, None)

    async def ltrim(self, key, start, end):
        lst = self._alive(key) or []
        self._data[key] = (lst[start : end + 1], None)

    async def lrange(self, key, start, end):
        lst = self._alive(key) or []
        return lst[start : (None if end == -1 else end + 1)]

    async def lrem(self, key, count, value):
        lst = self._alive(key) or []
        self._data[key] = ([v for v in lst if v != value], None)

    async def incr(self, key):
        val = int(self._alive(key) or 0) + 1
        exp = self._data.get(key, (None, None))[1]
        self._data[key] = (val, exp)
        return val

    async def expire(self, key, seconds):
        if key in self._data:
            self._data[key] = (self._data[key][0], time.time() + seconds)

    async def delete(self, *keys):
        for k in keys:
            self._data.pop(k, None)


class Store:
    def __init__(self) -> None:
        self.backend: Any = _MemoryBackend()
        self.mode = "memory"

    async def connect(self) -> None:
        try:
            client = aioredis.from_url(
                settings.redis_url, socket_connect_timeout=2, socket_timeout=5
            )
            await client.ping()
            self.backend = client
            self.mode = "redis"
            log.info("Connected to Redis at %s", settings.redis_url)
        except Exception as exc:  # noqa: BLE001
            log.warning("Redis unavailable (%s) – using in-memory storage.", exc)
            self.mode = "memory"

    async def close(self) -> None:
        if self.mode == "redis":
            await self.backend.aclose()

    # ---- JSON / bytes helpers -------------------------------------------
    async def set_json(self, key: str, value: dict, ttl: int | None = None) -> None:
        await self.backend.set(PREFIX + key, json.dumps(value), ex=ttl)

    async def get_json(self, key: str) -> dict | None:
        raw = await self.backend.get(PREFIX + key)
        if raw is None:
            return None
        return json.loads(raw)

    async def set_bytes(self, key: str, value: bytes, ttl: int | None = None) -> None:
        await self.backend.set(PREFIX + key, value, ex=ttl)

    async def get_bytes(self, key: str) -> bytes | None:
        return await self.backend.get(PREFIX + key)

    async def get_str(self, key: str) -> str | None:
        raw = await self.backend.get(PREFIX + key)
        if raw is None:
            return None
        return raw.decode() if isinstance(raw, bytes) else str(raw)

    async def set_str(self, key: str, value: str, ttl: int | None = None) -> None:
        await self.backend.set(PREFIX + key, value, ex=ttl)

    # ---- history ---------------------------------------------------------
    async def push_history(self, analysis_id: str) -> None:
        key = PREFIX + "history"
        await self.backend.lrem(key, 0, analysis_id)
        await self.backend.lpush(key, analysis_id)
        await self.backend.ltrim(key, 0, settings.history_size - 1)

    async def history_ids(self) -> list[str]:
        ids = await self.backend.lrange(PREFIX + "history", 0, -1)
        return [i.decode() if isinstance(i, bytes) else i for i in ids]

    async def remove_history(self, analysis_id: str) -> None:
        await self.backend.lrem(PREFIX + "history", 0, analysis_id)

    # ---- counters / rate limit --------------------------------------------
    async def incr(self, key: str, ttl: int | None = None) -> int:
        val = await self.backend.incr(PREFIX + key)
        if ttl and val == 1:
            await self.backend.expire(PREFIX + key, ttl)
        return int(val)

    async def get_int(self, key: str) -> int:
        raw = await self.backend.get(PREFIX + key)
        return int(raw or 0)


store = Store()
