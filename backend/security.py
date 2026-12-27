"""
Controles transversales de seguridad HTTP para HormigónIA FastAPI:
- Extracción segura de IP real (`x-vercel-forwarded-for` / `x-forwarded-for`).
- Rate-limiter deslizante en memoria por IP (3 niveles: IA estricto, externos/soporte y físico amplio).
- Límite estricto de tamaño máximo de body HTTP (`HTTP 413`).
- Bypass controlado únicamente para loopback/TestClient directo sin cabeceras de proxy
  (permite que `scripts/run_judge.py` y `full_system_audit.py` corran sin falsos 429).
"""

from __future__ import annotations

import os
import re
import threading
import time
from collections import deque
from dataclasses import dataclass
from typing import Deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

_LOCAL_TEST_HOSTS = frozenset({"testclient", "127.0.0.1", "::1", "localhost"})
_IP_TOKEN_RE = re.compile(r"^[0-9a-fA-F:.]{2,64}$")

AI_PATHS = frozenset({"/api/chat"})
EXTERNAL_OR_SUPPORT_PATHS = frozenset({
    "/api/support",
    "/api/weather",
    "/api/produccion/clima",
    "/api/suelos/prediagnostico-regional",
    "/api/suelos/trayecto-planta",
})
EXEMPT_PATHS = frozenset({"/api/health", "/api/config"})

DEFAULT_MAX_BODY_BYTES = 256 * 1024  # 256 KB
CHAT_MAX_BODY_BYTES = 96 * 1024      # 96 KB
SUPPORT_MAX_BODY_BYTES = 32 * 1024   # 32 KB


@dataclass(frozen=True)
class RateLimitRule:
    tier: str
    limit: int
    window_seconds: float = 60.0


AI_RULE = RateLimitRule(tier="ai", limit=15, window_seconds=60.0)
EXTERNAL_RULE = RateLimitRule(tier="external", limit=20, window_seconds=60.0)
COMPUTE_RULE = RateLimitRule(tier="compute", limit=240, window_seconds=60.0)


def resolve_rate_limit_rule(path: str) -> RateLimitRule | None:
    if not path.startswith("/api/") or path in EXEMPT_PATHS:
        return None
    if path in AI_PATHS:
        return AI_RULE
    if path in EXTERNAL_OR_SUPPORT_PATHS:
        return EXTERNAL_RULE
    return COMPUTE_RULE


def resolve_max_body_bytes(path: str) -> int | None:
    if not path.startswith("/api/"):
        return None
    if path == "/api/chat":
        return CHAT_MAX_BODY_BYTES
    if path == "/api/support":
        return SUPPORT_MAX_BODY_BYTES
    return DEFAULT_MAX_BODY_BYTES


def extract_client_ip(request: Request) -> tuple[str, bool]:
    """
    Devuelve `(client_ip, is_direct_local_test)`.
    Si llegan cabeceras de proxy (`x-vercel-forwarded-for` o `x-forwarded-for`),
    se considera tráfico real (nunca aplica bypass local).
    """
    raw_vercel = request.headers.get("x-vercel-forwarded-for", "").strip()
    raw_xff = request.headers.get("x-forwarded-for", "").strip()
    header_ip = raw_vercel or raw_xff
    if header_ip:
        first_ip = header_ip.split(",", 1)[0].strip()
        if _IP_TOKEN_RE.match(first_ip):
            return first_ip, False
        return "invalid-proxy-ip", False

    host = request.client.host if request.client and request.client.host else "unknown"
    is_local = host.lower() in _LOCAL_TEST_HOSTS
    return host, is_local


class SlidingWindowRateLimiter:
    """Rate-limiter thread-safe por (tier, ip) con ventana deslizante y limpieza periódica."""

    def __init__(self, max_keys: int = 5000) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[tuple[str, str], Deque[float]] = {}
        self._ops = 0
        self._max_keys = max_keys

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._ops = 0

    def check(self, tier: str, client_ip: str, limit: int, window_seconds: float) -> tuple[bool, int, int]:
        """Retorna `(allowed, remaining, retry_after_seconds)`."""
        now = time.monotonic()
        cutoff = now - window_seconds
        key = (tier, client_ip)

        with self._lock:
            self._ops += 1
            if self._ops % 250 == 0 or len(self._buckets) > self._max_keys:
                self._prune_expired(now, window_seconds)

            dq = self._buckets.get(key)
            if dq is None:
                dq = deque()
                self._buckets[key] = dq

            while dq and dq[0] <= cutoff:
                dq.popleft()

            if len(dq) >= limit:
                retry_after = max(1, int(window_seconds - (now - dq[0])) + 1)
                return False, 0, retry_after

            dq.append(now)
            remaining = max(0, limit - len(dq))
            return True, remaining, 0

    def _prune_expired(self, now: float, default_window: float) -> None:
        cutoff = now - max(60.0, default_window)
        stale_keys = [
            k for k, dq in self._buckets.items() if not dq or dq[-1] <= cutoff
        ]
        for k in stale_keys:
            self._buckets.pop(k, None)


rate_limiter = SlidingWindowRateLimiter()


class MaxBodySizeMiddleware(BaseHTTPMiddleware):
    """Rechaza payloads excesivos con HTTP 413 antes de llegar al parser Pydantic."""

    async def dispatch(self, request: Request, call_next):
        max_bytes = resolve_max_body_bytes(request.url.path)
        if max_bytes is not None and request.method in ("POST", "PUT", "PATCH"):
            cl_header = request.headers.get("content-length")
            if cl_header is not None:
                try:
                    if int(cl_header) > max_bytes:
                        return _payload_too_large_response(max_bytes)
                except ValueError:
                    return JSONResponse(
                        status_code=400,
                        content={
                            "ok": False,
                            "data": None,
                            "detail": "Cabecera Content-Length inválida.",
                            "errors": ["Cabecera Content-Length inválida."],
                            "warnings": [],
                        },
                    )
            body = await request.body()
            if len(body) > max_bytes:
                return _payload_too_large_response(max_bytes)
        return await call_next(request)


def _payload_too_large_response(max_bytes: int) -> JSONResponse:
    kb = max(1, max_bytes // 1024)
    msg = f"El cuerpo de la solicitud excede el tamaño máximo permitido ({kb} KB)."
    return JSONResponse(
        status_code=413,
        content={
            "ok": False,
            "data": None,
            "detail": msg,
            "errors": [msg],
            "warnings": [],
        },
    )


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Aplica cuotas por IP real a endpoints de IA, externos/soporte y cálculo físico."""

    def __init__(self, app, limiter: SlidingWindowRateLimiter | None = None) -> None:
        super().__init__(app)
        self._limiter = limiter or rate_limiter

    async def dispatch(self, request: Request, call_next):
        if request.method == "OPTIONS":
            return await call_next(request)

        rule = resolve_rate_limit_rule(request.url.path)
        if rule is None:
            return await call_next(request)

        if os.environ.get("HORMIGONIA_DISABLE_RATE_LIMIT") == "1":
            return await call_next(request)

        client_ip, is_direct_local = extract_client_ip(request)
        if is_direct_local:
            return await call_next(request)

        allowed, remaining, retry_after = self._limiter.check(
            rule.tier, client_ip, rule.limit, rule.window_seconds
        )
        if not allowed:
            msg = (
                f"Demasiadas solicitudes al servicio ({rule.tier}). "
                f"Por favor, esperá {retry_after} segundos antes de reintentar."
            )
            return JSONResponse(
                status_code=429,
                headers={
                    "Retry-After": str(retry_after),
                    "X-RateLimit-Limit": str(rule.limit),
                    "X-RateLimit-Remaining": "0",
                },
                content={
                    "ok": False,
                    "data": None,
                    "detail": msg,
                    "errors": [msg],
                    "warnings": [],
                },
            )

        response = await call_next(request)
        response.headers.setdefault("X-RateLimit-Limit", str(rule.limit))
        response.headers.setdefault("X-RateLimit-Remaining", str(remaining))
        return response
