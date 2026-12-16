"""
Generador de ataques basado en Hypothesis (`hypothesis`) con shrinking automático
de contraejemplos mínimos para los 21 endpoints POST del backend.
"""

from __future__ import annotations

import copy
from typing import Any, Callable

from fastapi.testclient import TestClient
from hypothesis import HealthCheck, given, settings, strategies as st

from .catalog import EndpointSpec
from .invariants import Violation, audit_response


def set_by_path(obj: Any, dotted_path: str, value: Any) -> Any:
    """Clona `obj` y asigna `value` siguiendo una ruta con índices numéricos opcionales."""
    clone = copy.deepcopy(obj)
    parts = dotted_path.split(".")
    cur = clone
    for idx, part in enumerate(parts[:-1]):
        nxt = parts[idx + 1]
        if part.isdigit():
            cur = cur[int(part)]
        else:
            if part not in cur or cur[part] is None:
                cur[part] = [] if nxt.isdigit() else {}
            cur = cur[part]
    last = parts[-1]
    if last.isdigit():
        cur[int(last)] = value
    else:
        cur[last] = value
    return clone


def _numeric_strategy_for_bound(min_val: float | None, max_val: float | None) -> st.SearchStrategy[float]:
    """Combina rango local, bordes e intervalos extremos (-1e150..1e150) sin NaN/Inf."""
    choices: list[st.SearchStrategy[float]] = [
        st.just(0.0),
        st.just(-0.0),
        st.just(-1.0),
        st.just(1e-9),
        st.just(1e9),
        st.floats(min_value=-1e150, max_value=1e150, allow_nan=False, allow_infinity=False),
    ]
    if min_val is not None and max_val is not None and max_val > min_val:
        span = max_val - min_val
        lo = min_val - max(1.0, span * 0.25)
        hi = max_val + max(1.0, span * 0.25)
        choices.append(st.floats(min_value=lo, max_value=hi, allow_nan=False, allow_infinity=False))
        choices.append(st.floats(min_value=min_val, max_value=max_val, allow_nan=False, allow_infinity=False))
    return st.one_of(*choices)


def run_hypothesis_for_endpoint(
    client: TestClient,
    spec: EndpointSpec,
    max_examples: int = 50,
) -> tuple[list[Violation], int]:
    """
    Ejecuta propiedades Hypothesis sobre `spec` capturando el contraejemplo mínimo
    tras el proceso de shrinking de Hypothesis.
    """
    violations: list[Violation] = []
    calls_count = 0

    if spec.method != "POST" or spec.baseline is None:
        return violations, calls_count

    # 1. Fuzzing numérico por ruta de campo (buscando primero CRÍTICO, luego ALTO)
    if spec.numeric_fields:
        field_strategies = {
            path: _numeric_strategy_for_bound(b.min_val, b.max_val)
            for path, b in spec.numeric_fields.items()
        }
        combo_strategy = st.fixed_dictionaries(field_strategies)

        for target_severity in ("CRÍTICO", "ALTO"):
            last_shrunk: dict[str, Any] = {}

            @settings(
                max_examples=max_examples,
                deadline=None,
                database=None,
                derandomize=True,
                suppress_health_check=[HealthCheck.too_slow, HealthCheck.filter_too_much],
            )
            @given(mutations=combo_strategy)
            def _prop_numeric(mutations: dict[str, Any]) -> None:
                nonlocal calls_count
                payload = copy.deepcopy(spec.baseline)
                # Mutar una o varias rutas manteniendo legibilidad en el contraejemplo
                for p, val in mutations.items():
                    payload = set_by_path(payload, p, val)
                calls_count += 1
                resp = client.post(spec.path, json=payload)
                found = audit_response(
                    endpoint=spec.path,
                    case_name=f"hypothesis_numeric_{target_severity.lower()}",
                    req_payload=payload,
                    status_code=resp.status_code,
                    raw_text=resp.text,
                    expect_reject=False,
                    is_toxic_or_invalid=False,
                )
                matched = [x for x in found if x.severity == target_severity]
                if matched:
                    last_shrunk["violation"] = matched[0]
                    raise AssertionError(matched[0].message)

            try:
                _prop_numeric()
            except AssertionError:
                if "violation" in last_shrunk:
                    violations.append(last_shrunk["violation"])

    # 2. Fuzzing de mutaciones estructurales (listas vacías/variables/opciones mixtas)
    struct_strategy = _build_structural_strategy(spec)
    if struct_strategy is not None:
        for target_severity in ("CRÍTICO", "ALTO"):
            last_struct: dict[str, Any] = {}

            @settings(
                max_examples=max(30, max_examples // 2),
                deadline=None,
                database=None,
                derandomize=True,
                suppress_health_check=[HealthCheck.too_slow, HealthCheck.filter_too_much],
            )
            @given(payload=struct_strategy)
            def _prop_struct(payload: dict[str, Any]) -> None:
                nonlocal calls_count
                calls_count += 1
                resp = client.post(spec.path, json=payload)
                found = audit_response(
                    endpoint=spec.path,
                    case_name=f"hypothesis_structural_{target_severity.lower()}",
                    req_payload=payload,
                    status_code=resp.status_code,
                    raw_text=resp.text,
                    expect_reject=False,
                    is_toxic_or_invalid=False,
                )
                matched = [x for x in found if x.severity == target_severity]
                if matched:
                    last_struct["violation"] = matched[0]
                    raise AssertionError(matched[0].message)

            try:
                _prop_struct()
            except AssertionError:
                if "violation" in last_struct:
                    violations.append(last_struct["violation"])

    return violations, calls_count


def _build_structural_strategy(spec: EndpointSpec) -> st.SearchStrategy[dict[str, Any]] | None:
    """Construye una estrategia de mutación estructural acorde al dominio del endpoint."""
    base = spec.baseline
    if base is None:
        return None

    num_small = st.floats(-50.0, 250.0, allow_nan=False, allow_infinity=False)

    if spec.path == "/api/suelos/atterberg":
        punto = st.fixed_dictionaries({"golpes": st.integers(-5, 80), "humedadPct": num_small})
        return st.builds(
            lambda pts, met, lp: {**base, "puntosLL": pts, "metodoLL": met, "lpPct": lp},
            st.lists(punto, min_size=0, max_size=6),
            st.sampled_from(["astm", "une", "lineal"]),
            st.one_of(st.none(), num_small),
        )

    if spec.path == "/api/suelos/granulometria":
        tam = st.fixed_dictionaries({"aberturaMm": num_small, "pasantePct": num_small})
        return st.builds(
            lambda ts, nrm: {"norma": nrm, "tamices": ts},
            st.lists(tam, min_size=0, max_size=8),
            st.sampled_from(["ASTM", "UNE"]),
        )

    if spec.path == "/api/suelos/spt":
        lec = st.fixed_dictionaries(
            {
                "profundidadM": st.floats(-10.0, 60.0, allow_nan=False, allow_infinity=False),
                "n0_15": st.integers(-5, 120),
                "n15_30": st.integers(-5, 120),
                "n30_45": st.integers(-5, 120),
            }
        )
        return st.builds(lambda ls: {"lecturas": ls}, st.lists(lec, min_size=0, max_size=6))

    if spec.path == "/api/suelos/proctor":
        pt = st.fixed_dictionaries(
            {
                "humedadPct": st.floats(-10.0, 60.0, allow_nan=False, allow_infinity=False),
                "gammaDGcm3": st.floats(-1.0, 4.5, allow_nan=False, allow_infinity=False),
            }
        )
        return st.builds(lambda pts: {"opciones": base["opciones"], "puntos": pts}, st.lists(pt, min_size=0, max_size=6))

    if spec.path == "/api/aridos/fuller":
        ar = st.fixed_dictionaries(
            {
                "nombre": st.sampled_from(["A", "B", "C", "D"]),
                "slot": st.sampled_from(["arena", "gravilla", "grava", "grava2"]),
                "mg": st.floats(-2.0, 15.0, allow_nan=False, allow_infinity=False),
            }
        )
        return st.builds(
            lambda ars, d: {"norma": "UNE", "dFullerMm": d, "aridos": ars},
            st.lists(ar, min_size=1, max_size=4),
            st.floats(-5.0, 100.0, allow_nan=False, allow_infinity=False),
        )

    if spec.path == "/api/hormigon/dosificar":
        return st.builds(
            lambda met, wc, cem, bv, unit: {
                **base,
                "designMethod": met,
                "targetWC": wc,
                "customCement": cem,
                "batchVolume": bv,
                "batch_volume_unit": unit,
            },
            st.sampled_from(["bolomey", "fuller", "delapena", "aci", "larrard", "manual"]),
            st.floats(0.05, 1.5, allow_nan=False, allow_infinity=False),
            st.floats(50.0, 900.0, allow_nan=False, allow_infinity=False),
            st.floats(0.01, 5000.0, allow_nan=False, allow_infinity=False),
            st.sampled_from(["L", "m3"]),
        )

    if spec.path == "/api/produccion/probetas":
        prob = st.fixed_dictionaries(
            {
                "molde": st.sampled_from(["100x200", "150x300", "personalizado"]),
                "diametro_mm": st.one_of(st.none(), st.floats(1.0, 300.0, allow_nan=False, allow_infinity=False)),
                "altura_mm": st.one_of(st.none(), st.floats(1.0, 600.0, allow_nan=False, allow_infinity=False)),
                "carga_kn": st.one_of(st.none(), st.floats(-50.0, 5000.0, allow_nan=False, allow_infinity=False)),
            }
        )
        am = st.fixed_dictionaries({"id_amasada": st.just("A-1"), "edad_dias": st.integers(1, 90), "probetas": st.lists(prob, min_size=1, max_size=4)})
        return st.builds(
            lambda ams, nrm, fc: {"norma": nrm, "fc_especificada_mpa": fc, "amasadas": ams},
            st.lists(am, min_size=1, max_size=3),
            st.sampled_from(["CIRSOC_201", "CODE_21_UNE"]),
            st.floats(5.0, 90.0, allow_nan=False, allow_infinity=False),
        )

    if spec.path == "/api/optimizacion/calibrar":
        mu = st.fixed_dictionaries(
            {
                "wc": st.floats(0.05, 1.5, allow_nan=False, allow_infinity=False),
                "fcm_28d": st.floats(1.0, 140.0, allow_nan=False, allow_infinity=False),
            }
        )
        return st.builds(
            lambda ms, rl: {"muestras": ms, "ridge_lambda": rl},
            st.lists(mu, min_size=1, max_size=10),
            st.floats(0.0, 10.0, allow_nan=False, allow_infinity=False),
        )

    if spec.path == "/api/optimizacion/pareto":
        return st.builds(
            lambda fck, adm, pw1, pw2, pw3: {
                **base,
                "target_fck_mpa": fck,
                "max_adicion_pct": adm,
                "perfil_topsis": "custom",
                "peso_costo": pw1,
                "peso_co2": pw2,
                "peso_resistencia": pw3,
            },
            st.floats(5.0, 90.0, allow_nan=False, allow_infinity=False),
            st.floats(0.0, 60.0, allow_nan=False, allow_infinity=False),
            st.floats(0.0, 1.0, allow_nan=False, allow_infinity=False),
            st.floats(0.0, 1.0, allow_nan=False, allow_infinity=False),
            st.floats(0.0, 1.0, allow_nan=False, allow_infinity=False),
        )

    return None


def run_metamorphic_abrams_checks(client: TestClient) -> tuple[list[Violation], int]:
    """
    Pruebas metamórficas pareadas (Hypothesis):
    Manteniendo cemento constante, aumentar agua (subir a/c) NO puede aumentar f'cm de Abrams.
    """
    violations: list[Violation] = []
    calls = 0
    shrunk: dict[str, Any] = {}

    @settings(
        max_examples=40,
        deadline=None,
        database=None,
        derandomize=True,
        suppress_health_check=[HealthCheck.too_slow],
    )
    @given(
        cem=st.floats(250.0, 600.0, allow_nan=False, allow_infinity=False),
        w_low=st.floats(110.0, 200.0, allow_nan=False, allow_infinity=False),
        delta_w=st.floats(10.0, 120.0, allow_nan=False, allow_infinity=False),
        cat=st.sampled_from(["CPC30", "CPC40", "CPN50", "LC3"]),
    )
    def _prop_abrams(cem: float, w_low: float, delta_w: float, cat: str) -> None:
        nonlocal calls
        base = {
            "cemento_kg": round(cem, 3),
            "agua_kg": round(w_low, 3),
            "edad_dias": 28.0,
            "cement_category": cat,
            "tipo_cemento": "LC3" if cat == "LC3" else "CPC",
        }
        high = {**base, "agua_kg": round(w_low + delta_w, 3)}
        calls += 2
        r1 = client.post("/api/optimizacion/predecir", json=base)
        r2 = client.post("/api/optimizacion/predecir", json=high)
        if r1.status_code == 200 and r2.status_code == 200:
            d1 = r1.json().get("data", {}).get("fisico", {})
            d2 = r2.json().get("data", {}).get("fisico", {})
            f1 = d1.get("fcm_28d_mpa")
            f2 = d2.get("fcm_28d_mpa")
            if isinstance(f1, (int, float)) and isinstance(f2, (int, float)) and f2 > f1 + 0.05:
                v = Violation(
                    severity="ALTO",
                    category="metamorfico_monotonia_abrams",
                    endpoint="/api/optimizacion/predecir",
                    case_name="abrams_monotonicity",
                    message=f"Subir agua ({w_low:.2f} -> {w_low + delta_w:.2f}) aumentó Abrams fcm ({f1} -> {f2})",
                    status_code=200,
                    payload={"low_water": base, "high_water": high},
                    response_excerpt=f"fcm_low={f1}, fcm_high={f2}",
                )
                shrunk["v"] = v
                raise AssertionError(v.message)

    try:
        _prop_abrams()
    except AssertionError:
        if "v" in shrunk:
            violations.append(shrunk["v"])

    return violations, calls
