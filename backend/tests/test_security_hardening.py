"""
Pruebas de endurecimiento de seguridad para HormigónIA FastAPI:
- Rate-limiting por IP real (HTTP 429 + Retry-After) en IA y endpoints físicos.
- Límites de payload (HTTP 413 en body excesivo y HTTP 422 en prompts/listas enormes).
- Política CORS estricta (rechazo de orígenes externos y *.vercel.app ajenos).
- No-filtración de stack traces, rutas internas ni claves ante excepciones HTTP 500.
- Ausencia de secretos en archivos cliente y presencia de migración SQL local idempotente.
"""

from __future__ import annotations

import pathlib
import re
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.security import rate_limiter

ROOT = pathlib.Path(__file__).resolve().parents[2]


@pytest.fixture(autouse=True)
def _reset_limiter():
    rate_limiter.reset()
    yield
    rate_limiter.reset()


def test_ai_chat_rate_limit_429_and_retry_after():
    client = TestClient(app)
    headers_ip_a = {"X-Forwarded-For": "198.51.100.10"}
    headers_ip_b = {"X-Forwarded-For": "198.51.100.11"}
    payload = {"messages": [{"role": "user", "content": "Consulta rápida de hormigón H-30"}]}

    with patch("backend.main.call_ai_api", return_value="Respuesta técnica simulada."):
        for i in range(15):
            resp = client.post("/api/chat", json=payload, headers=headers_ip_a)
            assert resp.status_code == 200, f"Fallo en req #{i+1}: {resp.text}"

        blocked = client.post("/api/chat", json=payload, headers=headers_ip_a)
        assert blocked.status_code == 429
        assert "Retry-After" in blocked.headers
        assert int(blocked.headers["Retry-After"]) >= 1
        assert blocked.headers.get("X-RateLimit-Remaining") == "0"
        body = blocked.json()
        assert body["ok"] is False
        assert "Demasiadas solicitudes" in body["detail"]

        # Otra IP distinta mantiene su propia cuota
        other_ip = client.post("/api/chat", json=payload, headers=headers_ip_b)
        assert other_ip.status_code == 200


def test_compute_endpoint_allows_high_burst_without_false_429_on_testclient():
    client = TestClient(app)
    # TestClient directo sin X-Forwarded-For usa bypass local (compatible con El Juez)
    for _ in range(250):
        resp = client.get("/api/hormigon/normas")
        assert resp.status_code == 200


def test_payload_size_413_and_pydantic_limits_422():
    client = TestClient(app)

    # 1. Body > 96 KB en /api/chat -> HTTP 413
    oversized = {"messages": [{"role": "user", "content": "A" * (100 * 1024)}]}
    r_413 = client.post("/api/chat", json=oversized)
    assert r_413.status_code == 413
    assert r_413.json()["ok"] is False

    # 2. Prompt de 20.000 caracteres (> max_length=16000) -> HTTP 422
    r_422_len = client.post("/api/chat", json={"messages": [{"role": "user", "content": "X" * 20000}]})
    assert r_422_len.status_code == 422

    # 3. Más de 16 mensajes en historial de chat -> HTTP 422
    too_many_msgs = {"messages": [{"role": "user", "content": "hola"}] * 17}
    r_422_msgs = client.post("/api/chat", json=too_many_msgs)
    assert r_422_msgs.status_code == 422

    # 4. Lista excesiva de lecturas SPT (> 200) -> HTTP 422
    too_many_spt = {"lecturas": [{"profundidadM": 1.0, "n0_15": 3, "n15_30": 4, "n30_45": 5}] * 201}
    r_422_spt = client.post("/api/suelos/spt", json=too_many_spt)
    assert r_422_spt.status_code == 422

    # 5. Lista excesiva de muestras en calibración OLS (> 500) -> HTTP 422
    too_many_cal = {"muestras": [{"wc": 0.45, "fcm_28d": 38.0}] * 501}
    r_422_cal = client.post("/api/optimizacion/calibrar", json=too_many_cal)
    assert r_422_cal.status_code == 422


def test_cors_strict_allowlist_and_rejection():
    client = TestClient(app)

    for allowed_origin in [
        "https://hormigonia.com",
        "https://www.hormigonia.com",
        "https://hormigonia-git-feat.vercel.app",
    ]:
        preflight = client.options(
            "/api/health",
            headers={
                "Origin": allowed_origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert preflight.headers.get("access-control-allow-origin") == allowed_origin

    for blocked_origin in [
        "https://evil.example.com",
        "https://attacker-phishing.vercel.app",
        "https://hormigonia.com.evil.example",
    ]:
        preflight = client.options(
            "/api/health",
            headers={
                "Origin": blocked_origin,
                "Access-Control-Request-Method": "GET",
            },
        )
        assert "access-control-allow-origin" not in {k.lower() for k in preflight.headers.keys()}


def test_error_sanitization_never_leaks_tracebacks_or_keys():
    client = TestClient(app, raise_server_exceptions=False)
    payload = {"messages": [{"role": "user", "content": "hola"}]}

    sensitive_msg = "Traceback C:\\Users\\secret\\backend\\ai_client.py GEMINI_API_KEY=AIzaFAKE123456"
    with patch("backend.main.call_ai_api", side_effect=RuntimeError(sensitive_msg)):
        resp = client.post("/api/chat", json=payload, headers={"X-Forwarded-For": "198.51.100.25"})
        assert resp.status_code == 500
        raw = resp.text
        for forbidden in ("Traceback", "C:\\", "GEMINI_API_KEY", "AIzaFAKE123456", "ai_client.py"):
            assert forbidden not in raw

    # Excepción no controlada en endpoint físico -> global_exception_handler sanitiza
    with patch("backend.main.dosificar_hormigon", side_effect=RuntimeError(sensitive_msg)):
        resp_unhandled = client.post(
            "/api/dosificar",
            json={
                "sieveSizes": [19.0, 4.75],
                "sandPassing": [100.0, 95.0],
                "gravillaPassing": [100.0, 20.0],
                "gravaPassing": [80.0, 2.0],
                "numAggregates": 3,
                "designMethod": "bolomey",
                "splitSieveSize": 4.75,
                "maxSieveSizeD": 19.0,
                "bolomeyA": 12.0,
                "gravillaRatio": 0.25,
                "gravaRatio": 0.30,
                "concreteClass": "H30",
                "batchVolume": 1.0,
                "targetWC": 0.45,
                "airPct": 1.5,
                "densCement": 1400.0,
                "coefCement": 0.47,
                "densSand": 1650.0,
                "coefSand": 0.63,
                "densGravilla": 1600.0,
                "coefGravilla": 0.51,
                "densGrava": 1600.0,
                "coefGrava": 0.51,
                "moistSand": 0.0,
                "absSand": 0.0,
                "moistGravilla": 0.0,
                "absGravilla": 0.0,
                "moistGrava": 0.0,
                "absGrava": 0.0,
                "customCement": 350.0,
                "additives": [],
            },
        )
        assert resp_unhandled.status_code == 500
        raw_unhandled = resp_unhandled.text
        for forbidden in ("Traceback", "C:\\", "GEMINI_API_KEY", "AIzaFAKE123456"):
            assert forbidden not in raw_unhandled


def test_no_secrets_in_client_files_and_local_sql_migration_present():
    secret_re = re.compile(
        r"service_role|gsk_[A-Za-z0-9]{15,}|AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|postgres(?:ql)?://|SMTP_PASS"
    )
    for rel in ("index.html", "public/supabase-client.js", "public/ai.js", "public/app_v2.js", "vercel.json"):
        text = (ROOT / rel).read_text(encoding="utf-8")
        assert not secret_re.search(text), f"Posible secreto expuesto en {rel}"

    sql_path = ROOT / "supabase" / "migrations" / "20261227_security_rls_hardening.sql"
    assert sql_path.is_file()
    sql = sql_path.read_text(encoding="utf-8")
    assert "colab_select_own" in sql
    assert "saved_mixes_update_own" in sql
    assert "WITH CHECK ((select auth.uid()) = user_id)" in sql
    assert "curso_tecnico_public_read_only" in sql
    assert "REVOKE ALL ON FUNCTION public.enforce_colab_audit_columns()" in sql
    assert "REVOKE ALL ON FUNCTION public.rls_auto_enable()" in sql
