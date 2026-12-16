"""
Motor orquestador de El Juez:
1. Verifica los 4 GET y 21 POST baselines.
2. Ejecuta sondas determinísticas de frontera y payloads tóxicos/estructurales.
3. Ejecuta combinaciones físicamente absurdas y falla de red simulada en Open-Meteo.
4. Ejecuta fuzzing con Hypothesis + shrinking automático y pruebas metamórficas.
5. Deduplica hallazgos, ordena por severidad y genera el reporte Markdown reproducible.
"""

from __future__ import annotations

import copy
import json
import time
import urllib.error
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app
from backend.tests.judge.catalog import (
    GENERIC_BOUNDARY_VALUES,
    RAW_TOXIC_NUMBERS,
    SYNTHETIC_HOURLY,
    TYPED_TOXIC_VALUES,
    EndpointSpec,
    build_catalog,
)
from backend.tests.judge.hypothesis_fuzzer import (
    run_hypothesis_for_endpoint,
    run_metamorphic_abrams_checks,
    set_by_path,
)
from backend.tests.judge.invariants import Violation, audit_response


@dataclass
class JudgeSummary:
    total_requests: int = 0
    endpoints_covered: int = 0
    elapsed_seconds: float = 0.0
    violations: list[Violation] = field(default_factory=list)
    endpoint_stats: dict[str, dict[str, int]] = field(default_factory=dict)


def _synthetic_open_meteo(_lat: float, _lon: float) -> dict[str, Any]:
    return {
        "hourly": SYNTHETIC_HOURLY,
        "current": {
            "temperature_2m": 22.0,
            "relative_humidity_2m": 55.0,
            "wind_speed_10m": 12.0,
            "precipitation": 0.0,
        },
    }


def _bump_stat(stats: dict[str, dict[str, int]], path: str, sev: str | None = None, req_inc: int = 0) -> None:
    row = stats.setdefault(path, {"requests": 0, "CRÍTICO": 0, "ALTO": 0, "MEDIO": 0})
    row["requests"] += req_inc
    if sev:
        row[sev] += 1


def _raw_json_with_token(baseline: dict[str, Any], path: str, raw_token: str) -> str:
    """Serializa baseline y reemplaza el campo `path` con un token JSON literal (p. ej. NaN)."""
    sentinel = "__JUDGE_RAW_TOKEN_SENTINEL__"
    mutated = set_by_path(baseline, path, sentinel)
    dumped = json.dumps(mutated, ensure_ascii=False)
    return dumped.replace(f'"{sentinel}"', raw_token)


def _deduplicate_violations(violations: list[Violation]) -> list[Violation]:
    """Mantiene el primer hallazgo (o el más corto en payload) por (severity, endpoint, category, case_prefix)."""
    best: dict[tuple[str, str, str, str], Violation] = {}
    sev_rank = {"CRÍTICO": 0, "ALTO": 1, "MEDIO": 2}
    for v in violations:
        case_prefix = v.case_name.split("=")[0].strip()
        key = (v.severity, v.endpoint, v.category, case_prefix)
        if key not in best:
            best[key] = v
        else:
            prev_len = len(json.dumps(best[key].payload, default=str))
            cur_len = len(json.dumps(v.payload, default=str))
            if cur_len < prev_len:
                best[key] = v
    return sorted(
        best.values(),
        key=lambda x: (sev_rank.get(x.severity, 9), x.endpoint, x.category, x.case_name),
    )


def run_all_attacks(hypothesis_examples: int = 45) -> JudgeSummary:
    t0 = time.perf_counter()
    specs = build_catalog()
    summary = JudgeSummary(endpoints_covered=len(specs))
    all_violations: list[Violation] = []

    client = TestClient(app, raise_server_exceptions=False)

    with patch("backend.produccion.clima._fetch_open_meteo", side_effect=_synthetic_open_meteo):
        # -------------------------------------------------------------------
        # Batería 1: Baselines GET y POST
        # -------------------------------------------------------------------
        for spec in specs:
            if spec.method == "GET":
                resp = client.get(spec.path)
                summary.total_requests += 1
                _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                all_violations.extend(
                    audit_response(
                        endpoint=spec.path,
                        case_name="baseline_get",
                        req_payload=None,
                        status_code=resp.status_code,
                        raw_text=resp.text,
                    )
                )
            else:
                resp = client.post(spec.path, json=spec.baseline)
                summary.total_requests += 1
                _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                all_violations.extend(
                    audit_response(
                        endpoint=spec.path,
                        case_name="baseline_post",
                        req_payload=spec.baseline,
                        status_code=resp.status_code,
                        raw_text=resp.text,
                    )
                )

        # -------------------------------------------------------------------
        # Batería 2: Sondas estructurales y tóxicas + fronteras numéricas
        # -------------------------------------------------------------------
        for spec in specs:
            if spec.method != "POST" or spec.baseline is None:
                continue

            # Estructurales globales
            struct_probes: list[tuple[str, Any, bool, bool]] = [
                ("extra_field_forbid", {**copy.deepcopy(spec.baseline), "campoMaliciosoExtra": 999}, True, True),
                ("proto_key", {**copy.deepcopy(spec.baseline), "__proto__": {"polluted": True}}, True, True),
                ("constructor_key", {**copy.deepcopy(spec.baseline), "constructor": {"prototype": {}}}, True, True),
            ]
            for name, payload, exp_rej, is_tox in struct_probes:
                resp = client.post(spec.path, json=payload)
                summary.total_requests += 1
                _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                all_violations.extend(
                    audit_response(
                        endpoint=spec.path,
                        case_name=name,
                        req_payload=payload,
                        status_code=resp.status_code,
                        raw_text=resp.text,
                        expect_reject=exp_rej,
                        is_toxic_or_invalid=is_tox,
                    )
                )

            # JSON sintácticamente inválido y cuerpo no-objeto
            for bad_name, raw_body in [("malformed_json", "{broken"), ("root_list", "[1,2,3]"), ("root_null", "null")]:
                resp = client.post(spec.path, content=raw_body, headers={"Content-Type": "application/json"})
                summary.total_requests += 1
                _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                all_violations.extend(
                    audit_response(
                        endpoint=spec.path,
                        case_name=bad_name,
                        req_payload=raw_body,
                        status_code=resp.status_code,
                        raw_text=resp.text,
                        expect_reject=True,
                        is_toxic_or_invalid=True,
                    )
                )

            # Por cada campo numérico catalogado
            for path, bound in spec.numeric_fields.items():
                # 2a. NaN / Infinity / -Infinity en texto JSON crudo
                for tok_name, tok_str in RAW_TOXIC_NUMBERS:
                    raw_payload = _raw_json_with_token(spec.baseline, path, tok_str)
                    resp = client.post(spec.path, content=raw_payload, headers={"Content-Type": "application/json"})
                    summary.total_requests += 1
                    _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                    all_violations.extend(
                        audit_response(
                            endpoint=spec.path,
                            case_name=f"{path}:{tok_name}",
                            req_payload=raw_payload,
                            status_code=resp.status_code,
                            raw_text=resp.text,
                            expect_reject=True,
                            is_toxic_or_invalid=True,
                        )
                    )

                # 2b. Tipos tóxicos (None, "", "300", True, False, [], {})
                for t_name, t_val in TYPED_TOXIC_VALUES:
                    if t_name == "null":
                        # Algunos campos Optional[...] aceptan null legítimamente -> no exigir rechazo si Optional
                        continue
                    payload = set_by_path(spec.baseline, path, t_val)
                    resp = client.post(spec.path, json=payload)
                    summary.total_requests += 1
                    _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                    all_violations.extend(
                        audit_response(
                            endpoint=spec.path,
                            case_name=f"{path}:{t_name}",
                            req_payload={path: t_val, "_base": "baseline"},
                            status_code=resp.status_code,
                            raw_text=resp.text,
                            expect_reject=True,
                            is_toxic_or_invalid=True,
                        )
                    )

                # 2c. Sondas de frontera (genéricas + min-0.0001 / max+0.0001)
                boundary_probes: list[tuple[str, float, bool]] = []
                for g_name, g_val in GENERIC_BOUNDARY_VALUES:
                    outside = False
                    if bound.min_val is not None:
                        if g_val < bound.min_val or (bound.min_exclusive and g_val == bound.min_val):
                            outside = True
                    if bound.max_val is not None:
                        if g_val > bound.max_val or (bound.max_exclusive and g_val == bound.max_val):
                            outside = True
                    boundary_probes.append((g_name, g_val, outside))

                if bound.min_val is not None:
                    boundary_probes.append(("just_below_min", bound.min_val - 0.0001, True))
                    if bound.min_exclusive:
                        boundary_probes.append(("at_exclusive_min", bound.min_val, True))
                if bound.max_val is not None:
                    boundary_probes.append(("just_above_max", bound.max_val + 0.0001, True))

                for b_name, b_val, is_outside in boundary_probes:
                    payload = set_by_path(spec.baseline, path, b_val)
                    resp = client.post(spec.path, json=payload)
                    summary.total_requests += 1
                    _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                    all_violations.extend(
                        audit_response(
                            endpoint=spec.path,
                            case_name=f"{path}:{b_name}={b_val}",
                            req_payload=payload,
                            status_code=resp.status_code,
                            raw_text=resp.text,
                            expect_reject=is_outside,
                            is_toxic_or_invalid=is_outside,
                        )
                    )

        # -------------------------------------------------------------------
        # Batería 3: Combinaciones físicamente absurdas
        # -------------------------------------------------------------------
        for spec in specs:
            for absurd in spec.absurd_cases:
                resp = client.post(spec.path, json=absurd.payload)
                summary.total_requests += 1
                _bump_stat(summary.endpoint_stats, spec.path, req_inc=1)
                all_violations.extend(
                    audit_response(
                        endpoint=spec.path,
                        case_name=f"absurd:{absurd.name}",
                        req_payload=absurd.payload,
                        status_code=resp.status_code,
                        raw_text=resp.text,
                        expect_reject=absurd.expect_reject,
                        is_toxic_or_invalid=absurd.expect_reject,
                    )
                )

        # -------------------------------------------------------------------
        # Batería 4: Fuzzing con Hypothesis + Shrinking y pruebas metamórficas
        # -------------------------------------------------------------------
        for spec in specs:
            if spec.method != "POST":
                continue
            h_violations, h_calls = run_hypothesis_for_endpoint(client, spec, max_examples=hypothesis_examples)
            summary.total_requests += h_calls
            _bump_stat(summary.endpoint_stats, spec.path, req_inc=h_calls)
            all_violations.extend(h_violations)

        meta_v, meta_calls = run_metamorphic_abrams_checks(client)
        summary.total_requests += meta_calls
        _bump_stat(summary.endpoint_stats, "/api/optimizacion/predecir", req_inc=meta_calls)
        all_violations.extend(meta_v)

    # -----------------------------------------------------------------------
    # Batería 5: Falla de red externa simulada en /api/produccion/clima
    # -----------------------------------------------------------------------
    with patch(
        "backend.produccion.clima._fetch_open_meteo",
        side_effect=urllib.error.URLError("Timeout simulado Open-Meteo"),
    ):
        net_payload = {"lat": -34.6037, "lon": -58.3816, "norma": "CIRSOC_201", "cementCategory": "CPC40"}
        resp = client.post("/api/produccion/clima", json=net_payload)
        summary.total_requests += 1
        _bump_stat(summary.endpoint_stats, "/api/produccion/clima", req_inc=1)
        all_violations.extend(
            audit_response(
                endpoint="/api/produccion/clima",
                case_name="network_failure_open_meteo",
                req_payload=net_payload,
                status_code=resp.status_code,
                raw_text=resp.text,
                expect_reject=False,
                is_toxic_or_invalid=False,
            )
        )

    deduped = _deduplicate_violations(all_violations)
    for v in deduped:
        _bump_stat(summary.endpoint_stats, v.endpoint, sev=v.severity)

    summary.violations = deduped
    summary.elapsed_seconds = round(time.perf_counter() - t0, 2)
    return summary


def format_markdown_report(summary: JudgeSummary) -> str:
    """Genera el contenido completo de docs/judge_report.md."""
    crit = [v for v in summary.violations if v.severity == "CRÍTICO"]
    high = [v for v in summary.violations if v.severity == "ALTO"]
    med = [v for v in summary.violations if v.severity == "MEDIO"]

    lines: list[str] = [
        "# Reporte de Pruebas Adversarias (\"El Juez\" + Hypothesis)",
        "",
        "> **Modo solo diagnóstico:** Ningún archivo de producción fue modificado durante esta auditoría.",
        "",
        "## 1. Resumen Ejecutivo",
        "",
        f"- **Endpoints cubiertos:** `{summary.endpoints_covered}` (4 GET + 21 POST)",
        f"- **Total de requests ejecutadas:** `{summary.total_requests}`",
        f"- **Tiempo de ejecución:** `{summary.elapsed_seconds} s`",
        f"- **Hallazgos deduplicados:** `{len(summary.violations)}` total "
        f"(`{len(crit)}` **CRÍTICO**, `{len(high)}` **ALTO**, `{len(med)}` **MEDIO**)",
        "",
        "## 2. Cobertura por Endpoint",
        "",
        "| Endpoint | Requests | CRÍTICO | ALTO | MEDIO |",
        "| :--- | ---: | ---: | ---: | ---: |",
    ]

    for ep in sorted(summary.endpoint_stats.keys()):
        st = summary.endpoint_stats[ep]
        lines.append(f"| `{ep}` | {st['requests']} | {st['CRÍTICO']} | {st['ALTO']} | {st['MEDIO']} |")

    def append_section(title: str, items: list[Violation]) -> None:
        lines.extend(["", f"## {title}", ""])
        if not items:
            lines.append("_Sin hallazgos en esta categoría._")
            return
        for idx, v in enumerate(items, 1):
            payload_str = v.payload if isinstance(v.payload, str) else json.dumps(v.payload, ensure_ascii=False)
            if len(payload_str) > 900:
                payload_str = payload_str[:900] + "... (truncado)"
            lines.extend(
                [
                    f"### {idx}. [{v.severity}] `{v.endpoint}` — `{v.case_name}` (`{v.category}`)",
                    f"- **HTTP Status:** `{v.status_code}`",
                    f"- **Diagnóstico:** {v.message}",
                    f"- **Extracto de respuesta:** `{v.response_excerpt}`",
                    "- **Payload reproducible mínimo:**",
                    "```json",
                    payload_str,
                    "```",
                    "",
                ]
            )

    append_section("3. Hallazgos CRÍTICOS (HTTP 500 / Traceback / NaN-Inf en JSON)", crit)
    append_section("4. Hallazgos ALTOS (Violaciones de Invariantes Físicos o Normativos)", high)
    append_section("5. Hallazgos MEDIOS (Validaciones Débiles / HTTP 200 con ok=False o Absurdos Aceptados)", med)

    return "\n".join(lines).rstrip() + "\n"


def write_report(report_path: Path, summary: JudgeSummary) -> None:
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(format_markdown_report(summary), encoding="utf-8")
