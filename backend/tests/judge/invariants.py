"""
Oráculo de invariantes ("El Juez") para auditar respuestas HTTP + JSON
según severidad:
- CRÍTICO: HTTP >= 500, Traceback, excepciones no controladas, NaN/Infinity en JSON.
- ALTO: Violación de invariantes físicos, matemáticos o normativos con ok=True.
- MEDIO: Entradas inválidas o absurdas aceptadas con 200 ok=True, o errores devolviendo 200 ok=False.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Violation:
    severity: str  # CRÍTICO | ALTO | MEDIO
    category: str
    endpoint: str
    case_name: str
    message: str
    status_code: int | None
    payload: Any
    response_excerpt: str = ""
    details: dict[str, Any] = field(default_factory=dict)


def _strict_parse_json(raw_text: str) -> tuple[bool, Any, str | None]:
    """Parsea JSON rechazando NaN, Infinity y -Infinity."""
    bad_consts: list[str] = []

    def _reject_const(val: str) -> Any:
        bad_consts.append(val)
        raise ValueError(f"Constante JSON no estándar detectada: {val}")

    try:
        parsed = json.loads(raw_text, parse_constant=_reject_const)
        return True, parsed, None
    except Exception as exc:
        if bad_consts:
            return False, None, f"Constante JSON prohibida: {bad_consts}"
        return False, None, f"Respuesta no es JSON válido: {exc}"


def _scan_non_finite(obj: Any, path: str = "root") -> list[str]:
    bad: list[str] = []
    if isinstance(obj, float):
        if not math.isfinite(obj):
            bad.append(f"{path}={obj}")
    elif isinstance(obj, dict):
        for k, v in obj.items():
            bad.extend(_scan_non_finite(v, f"{path}.{k}"))
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            bad.extend(_scan_non_finite(item, f"{path}[{idx}]"))
    return bad


def _excerpt(text: str, limit: int = 320) -> str:
    clean = text.replace("\n", " ").strip()
    return clean if len(clean) <= limit else clean[:limit] + "..."


def _is_pareto_dominated(a: dict[str, Any], b: dict[str, Any]) -> bool:
    """b domina a a si b es <= en costo y CO2, >= en fcm, y estricto en al menos uno."""
    c_a, g_a, f_a = a.get("costo_m3"), a.get("gwp_kg_co2_m3"), a.get("fcm_estimada_mpa")
    c_b, g_b, f_b = b.get("costo_m3"), b.get("gwp_kg_co2_m3"), b.get("fcm_estimada_mpa")
    if None in (c_a, g_a, f_a, c_b, g_b, f_b):
        return False
    no_worse = c_b <= c_a + 1e-6 and g_b <= g_a + 1e-6 and f_b >= f_a - 1e-6
    strict = c_b < c_a - 1e-6 or g_b < g_a - 1e-6 or f_b > f_a + 1e-6
    return no_worse and strict


def _audit_domain_invariants(
    endpoint: str,
    case_name: str,
    req_payload: Any,
    data: dict[str, Any],
    warnings: list[str],
    status_code: int,
    raw_text: str,
) -> list[Violation]:
    """Verifica invariantes físicos y normativos específicos de cada dominio."""
    v: list[Violation] = []
    exc = _excerpt(raw_text)

    def add_high(cat: str, msg: str) -> None:
        v.append(
            Violation(
                severity="ALTO",
                category=cat,
                endpoint=endpoint,
                case_name=case_name,
                message=msg,
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )

    # --- SUELOS ---
    if endpoint == "/api/suelos/base-cte":
        grupo = data.get("grupoTerreno")
        if grupo not in {"T1", "T2", "T3"}:
            add_high("normativa_cte", f"grupoTerreno inválido: {grupo}")
        if isinstance(req_payload, dict):
            if any(
                req_payload.get(k) is True
                for k in (
                    "suelosExpansivos",
                    "suelosColapsables",
                    "terrenoKarstico",
                    "zonaDeslizamientos",
                )
            ) and grupo != "T3":
                add_high("normativa_cte", f"Condición crítica T3 ignorada: devolvió {grupo}")

    elif endpoint == "/api/suelos/fisicas":
        for k in ("vtCm3", "vsCm3", "gammaDGcm3", "gammaSatGcm3"):
            val = data.get(k)
            if isinstance(val, (int, float)) and val <= 0:
                add_high("fisica_suelos", f"{k} debe ser > 0, obtenido {val}")
        n_pct = data.get("nPct")
        if isinstance(n_pct, (int, float)) and not (0.0 <= n_pct < 100.0):
            add_high("fisica_suelos", f"Porosidad nPct fuera de [0, 100): {n_pct}")
        e_dec = data.get("eDecimal")
        if isinstance(e_dec, (int, float)) and e_dec < 0:
            add_high("fisica_suelos", f"Índice de poros e negativo: {e_dec}")
        sr = data.get("srPct")
        if isinstance(sr, (int, float)) and (sr < 0.0 or sr > 100.5):
            add_high("fisica_suelos", f"Saturación Sr fuera de [0, 100]%: {sr}")
        if isinstance(data.get("gammaSatGcm3"), (int, float)) and isinstance(data.get("gammaDGcm3"), (int, float)):
            if data["gammaSatGcm3"] + 1e-6 < data["gammaDGcm3"]:
                add_high("fisica_suelos", "gammaSat < gammaD físicamente imposible")

    elif endpoint == "/api/suelos/atterberg":
        ll = data.get("llPct")
        lp = data.get("lpPct")
        ip = data.get("ipPct")
        if isinstance(ll, (int, float)) and isinstance(lp, (int, float)):
            if lp > ll + 1e-6:
                if not data.get("alertaLpMayorLl"):
                    add_high("fisica_suelos", f"LP ({lp}) > LL ({ll}) en respuesta ok=True sin alertaLpMayorLl")
                elif isinstance(ip, (int, float)) and abs(ip) > 1e-6:
                    add_high("fisica_suelos", f"LP ({lp}) > LL ({ll}) pero IP ({ip}) != 0")
            elif isinstance(ip, (int, float)) and abs((ll - lp) - ip) > 0.25:
                add_high("fisica_suelos", f"IP ({ip}) != LL - LP ({ll - lp})")

    elif endpoint == "/api/suelos/granulometria":
        g = data.get("gravaTotalPct")
        a = data.get("arenaTotalPct")
        f = data.get("finosPct")
        if all(isinstance(x, (int, float)) for x in (g, a, f)):
            total = g + a + f
            if abs(total - 100.0) > 1.5:
                add_high("fisica_suelos", f"Suma grava+arena+finos = {total:.2f}% != 100%")
        d10, d30, d60 = data.get("d10"), data.get("d30"), data.get("d60")
        has_gran_warn = bool(data.get("alertaOrdenGranulometrico") or data.get("alertaCurvaInvertida"))
        if not has_gran_warn:
            if isinstance(d10, (int, float)) and isinstance(d60, (int, float)) and d10 > d60 + 1e-6:
                add_high("fisica_suelos", f"D10 ({d10}) > D60 ({d60})")
            if isinstance(d10, (int, float)) and isinstance(d30, (int, float)) and d10 > d30 + 1e-6:
                add_high("fisica_suelos", f"D10 ({d10}) > D30 ({d30})")
            if isinstance(d30, (int, float)) and isinstance(d60, (int, float)) and d30 > d60 + 1e-6:
                add_high("fisica_suelos", f"D30 ({d30}) > D60 ({d60})")

    elif endpoint == "/api/suelos/proctor":
        curva = data.get("curva")
        if isinstance(curva, dict):
            gd = curva.get("gammaDMaxGcm3")
            wopt = curva.get("wOptPct")
            if isinstance(gd, (int, float)) and gd <= 0:
                add_high("fisica_suelos", f"gammaDMax <= 0: {gd}")
            if isinstance(wopt, (int, float)) and wopt < 0:
                add_high("fisica_suelos", f"wOptPct negativo: {wopt}")
            if isinstance(gd, (int, float)) and gd > 3.5:
                add_high("fisica_suelos", f"gammaDMax físicamente inverosímil: {gd} g/cm³")
        ctrl = data.get("controlObra")
        if isinstance(ctrl, dict):
            gc = ctrl.get("gradoCompactacionPct")
            if isinstance(gc, (int, float)) and (gc <= 0 or gc > 200):
                add_high("fisica_suelos", f"Grado de compactación fuera de rango razonable: {gc}%")

    # --- ÁRIDOS ---
    elif endpoint == "/api/aridos/evaluar":
        fis = data.get("fisicas") or {}
        if isinstance(fis.get("oquedadPct"), (int, float)) and not (0.0 <= fis["oquedadPct"] < 100.0):
            add_high("fisica_aridos", f"Oquedad fuera de [0, 100)%: {fis['oquedadPct']}")
        if isinstance(fis.get("humedadPct"), (int, float)) and fis["humedadPct"] < 0:
            add_high("fisica_aridos", f"Humedad negativa: {fis['humedadPct']}")
        if isinstance(fis.get("absorcionPct"), (int, float)) and fis["absorcionPct"] < 0:
            add_high("fisica_aridos", f"Absorción negativa: {fis['absorcionPct']}")
        qm = data.get("quimica") or {}
        if isinstance(qm.get("eaPct"), (int, float)) and not (0.0 <= qm["eaPct"] <= 100.0):
            add_high("quimica_aridos", f"Equivalente de Arena fuera de [0, 100]%: {qm['eaPct']}")
        if isinstance(qm.get("deltaSPiritasPct"), (int, float)) and qm["deltaSPiritasPct"] < 0:
            add_high("quimica_aridos", f"deltaSPiritasPct negativo: {qm['deltaSPiritasPct']}")

    elif endpoint == "/api/aridos/fuller":
        props = data.get("proporciones") or []
        if props:
            pcts = [p.get("porcentajePct", 0.0) for p in props]
            if any(p < -1e-4 for p in pcts):
                add_high("matematica_fuller", f"Proporción negativa en Fuller: {pcts}")
            if abs(sum(pcts) - 100.0) > 0.5:
                add_high("matematica_fuller", f"Suma de proporciones Fuller = {sum(pcts):.2f}% != 100%")

    # --- HORMIGÓN ---
    elif endpoint == "/api/hormigon/dosificar":
        ratio_sum = (
            float(data.get("sandRatio") or 0.0)
            + float(data.get("gravillaRatio") or 0.0)
            + float(data.get("gravaRatio") or 0.0)
            + float(data.get("grava2Ratio") or 0.0)
        )
        if abs(ratio_sum - 1.0) > 0.01:
            add_high("conservacion_aridos", f"Suma de ratios de áridos = {ratio_sum:.4f} != 1.0")
        for k in ("sandRatio", "gravillaRatio", "gravaRatio", "grava2Ratio"):
            val = data.get(k)
            if isinstance(val, (int, float)) and val < -1e-6:
                add_high("fisica_hormigon", f"{k} negativo: {val}")
        for k in ("cementWeight", "waterWeight", "sandDryWeight", "gravillaDryWeight", "gravaDryWeight", "grava2DryWeight"):
            val = data.get(k)
            if isinstance(val, (int, float)) and val < -1e-4:
                add_high("fisica_hormigon", f"Peso negativo {k}: {val}")
        td = data.get("theoreticalDensity")
        if isinstance(td, (int, float)) and (td < 500 or td > 4500):
            add_high("fisica_hormigon", f"Densidad teórica fuera de rango [500, 4500] kg/m³: {td}")
        vol_base = float(data.get("volumenFrescoBaseL") or 1000.0)
        if abs(vol_base - 1000.0) > 0.5:
            add_high("conservacion_volumen", f"volumenFrescoBaseL={vol_base} L != 1000.0 L/m³")
        vol_agg = float(data.get("volAggregates") or 0.0)
        if vol_agg < -1e-4 or vol_agg > vol_base:
            add_high("conservacion_volumen", f"volAggregates={vol_agg} L fuera de [0, {vol_base}]")

    # --- PRODUCCIÓN ---
    elif endpoint == "/api/produccion/reologia/simular":
        evap = data.get("evapRate")
        if isinstance(evap, (int, float)) and evap < 0:
            add_high("fisica_produccion", f"evapRate negativo: {evap}")
        du = data.get("densityUsed")
        if isinstance(du, (int, float)) and (du < 500 or du > 4500):
            add_high("fisica_produccion", f"densityUsed fuera de [500, 4500] kg/m³: {du}")

    elif endpoint == "/api/produccion/reologia/corregir":
        ry = data.get("rendimientoRelativo")
        if isinstance(ry, (int, float)) and (ry <= 0 or ry > 3.0):
            add_high("fisica_produccion", f"Rendimiento relativo absurdo Ry={ry}")
        corr = data.get("correction") or {}
        for k in ("waterKg", "cementKg", "solidsKg", "spKg"):
            val = corr.get(k)
            if isinstance(val, (int, float)) and val < -1e-6:
                add_high("fisica_produccion", f"Corrección negativa {k}={val}")

    elif endpoint == "/api/produccion/reologia/recalcular":
        rv = data.get("realVolumeProducedL")
        if isinstance(rv, (int, float)) and rv <= 0:
            add_high("fisica_produccion", f"realVolumeProducedL <= 0: {rv}")

    elif endpoint == "/api/produccion/clima":
        cd = data.get("curingDays")
        if isinstance(cd, (int, float)) and (cd < 1 or cd > 60):
            add_high("normativa_curado", f"curingDays fuera de [1, 60]: {cd}")
        ev = data.get("evapRate")
        if isinstance(ev, (int, float)) and ev < 0:
            add_high("fisica_clima", f"evapRate negativo: {ev}")

    elif endpoint == "/api/produccion/probetas":
        for am in data.get("amasadas") or []:
            rec = am.get("recorrido_pct")
            if isinstance(rec, (int, float)) and rec < 0:
                add_high("probetas", f"Recorrido negativo: {rec}%")
            for p in am.get("probetas") or []:
                t = p.get("tension_mpa")
                if isinstance(t, (int, float)) and (t <= 0 or t > 300):
                    add_high("probetas", f"Tensión probeta fuera de rango (0, 300] MPa: {t}")

    # --- OPTIMIZACIÓN ---
    elif endpoint == "/api/optimizacion/carbono":
        gwp = data.get("gwp_kg_co2_m3")
        desglose = data.get("desglose_kg_co2_m3") or {}
        if isinstance(gwp, (int, float)) and isinstance(desglose, dict):
            if gwp < 0:
                add_high("carbono", f"GWP negativo: {gwp}")
            if "a1_materiales" in desglose and "a2_a3_transporte_planta" in desglose:
                suma = float(desglose["a1_materiales"]) + float(desglose["a2_a3_transporte_planta"])
                if abs(suma - gwp) > 0.5:
                    add_high("conservacion_gwp", f"A1+A2_A3 ({suma:.2f}) != gwp_kg_co2_m3 ({gwp:.2f})")
            a1 = desglose.get("componentes_a1")
            if isinstance(a1, dict) and "a1_materiales" in desglose:
                suma_a1 = sum(float(val) for val in a1.values() if isinstance(val, (int, float)))
                if abs(suma_a1 - float(desglose["a1_materiales"])) > 0.6:
                    add_high("conservacion_gwp", f"Suma componentes_a1 ({suma_a1:.2f}) != a1_materiales ({desglose['a1_materiales']})")

    elif endpoint == "/api/optimizacion/predecir":
        ml = data.get("ml_yeh") or {}
        for blk_name, key in (("fisico", "fcm_28d_mpa"), ("ml_yeh", "resistencia_28d_mpa")):
            blk = data.get(blk_name) or {}
            val = blk.get(key)
            if isinstance(val, (int, float)) and (val <= 0 or val > 180):
                add_high("resistencia_out_of_bounds", f"{blk_name}.{key}={val} fuera de (0, 180] MPa")
        if isinstance(req_payload, dict) and req_payload.get("tipo_cemento") == "LC3":
            if ml.get("ml_es_referencial") is not True:
                add_high("normativa_ml", "LC3 seleccionado pero ml_yeh.ml_es_referencial != True")

    elif endpoint == "/api/optimizacion/calibrar":
        n_m = data.get("n_muestras")
        n_wc = data.get("n_wc_distintos")
        cal = data.get("calibrado")
        if cal is True:
            if (isinstance(n_m, int) and n_m < 5) or (isinstance(n_wc, int) and n_wc < 2):
                add_high("calibracion_ols", f"Calibrado con datos insuficientes: n={n_m}, n_wc={n_wc}")
            if (data.get("k_obra") or 0) <= 0 or (data.get("b_obra") or 0) <= 0:
                add_high("calibracion_ols", f"k_obra/b_obra <= 0: k={data.get('k_obra')}, b={data.get('b_obra')}")

    elif endpoint == "/api/optimizacion/pareto":
        front = data.get("pareto_front") or []
        factible = data.get("factible")
        max_wc = data.get("max_wc_normativo")
        min_cem = data.get("min_cement_normativo")
        if factible is False and front:
            add_high("pareto", "factible=False pero pareto_front no está vacío")
        for i, a in enumerate(front):
            if max_wc is not None and (a.get("wc") or 0) > float(max_wc) + 1e-4:
                add_high("normativa_pareto", f"Solución Pareto viola max_wc={max_wc}: wc={a.get('wc')}")
            if min_cem is not None and (a.get("ligante_total_kg") or 0) < float(min_cem) - 0.5:
                add_high("normativa_pareto", f"Solución Pareto viola min_cement={min_cem}: ligante={a.get('ligante_total_kg')}")
            for j, b in enumerate(front):
                if i != j and _is_pareto_dominated(a, b):
                    add_high("pareto_dominancia", f"Solución Pareto index {i} dominada por index {j}")
                    break

    return v


def audit_response(
    *,
    endpoint: str,
    case_name: str,
    req_payload: Any,
    status_code: int,
    raw_text: str,
    expect_reject: bool = False,
    is_toxic_or_invalid: bool = False,
) -> list[Violation]:
    """Audita una respuesta HTTP completa y devuelve la lista de violaciones detectadas."""
    violations: list[Violation] = []
    exc = _excerpt(raw_text)

    # 1. CRÍTICO: HTTP >= 500 o Traceback
    if status_code >= 500 or "Traceback" in raw_text:
        violations.append(
            Violation(
                severity="CRÍTICO",
                category="http_500_o_traceback",
                endpoint=endpoint,
                case_name=case_name,
                message=f"Respuesta crítica del servidor: HTTP {status_code}",
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )
        return violations

    # 2. CRÍTICO: JSON válido sin NaN / Infinity
    ok_json, parsed, json_err = _strict_parse_json(raw_text)
    if not ok_json:
        violations.append(
            Violation(
                severity="CRÍTICO",
                category="json_invalido_o_nan",
                endpoint=endpoint,
                case_name=case_name,
                message=json_err or "JSON inválido",
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )
        return violations

    bad_nums = _scan_non_finite(parsed)
    if bad_nums:
        violations.append(
            Violation(
                severity="CRÍTICO",
                category="nan_infinity_en_json",
                endpoint=endpoint,
                case_name=case_name,
                message=f"Valores no finitos en JSON: {bad_nums[:5]}",
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )
        return violations

    if not isinstance(parsed, dict):
        violations.append(
            Violation(
                severity="ALTO",
                category="contrato_uniforme",
                endpoint=endpoint,
                case_name=case_name,
                message="La respuesta raíz no es un objeto JSON.",
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )
        return violations

    # En respuestas 422 generadas por Pydantic o contrato uniforme, verificar si sigue contrato o FastAPI detail
    if status_code == 422:
        if expect_reject or is_toxic_or_invalid:
            return violations
        # Si un baseline válido devolvió 422, reportarlo como ALTO
        if "baseline" in case_name:
            violations.append(
                Violation(
                    severity="ALTO",
                    category="baseline_rechazado",
                    endpoint=endpoint,
                    case_name=case_name,
                    message="El payload baseline válido fue rechazado con HTTP 422.",
                    status_code=status_code,
                    payload=req_payload,
                    response_excerpt=exc,
                )
            )
        return violations

    # Para HTTP 200 verificar contrato uniforme
    missing_keys = [k for k in ("ok", "data", "errors", "warnings") if k not in parsed]
    if missing_keys:
        violations.append(
            Violation(
                severity="ALTO",
                category="contrato_uniforme",
                endpoint=endpoint,
                case_name=case_name,
                message=f"Faltan claves del contrato uniforme en HTTP 200: {missing_keys}",
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )
        return violations

    ok_flag = parsed.get("ok")
    if ok_flag is False:
        # MEDIO: errores de validación devolviendo HTTP 200 con ok=False
        if expect_reject or is_toxic_or_invalid:
            violations.append(
                Violation(
                    severity="MEDIO",
                    category="ok_false_con_http_200",
                    endpoint=endpoint,
                    case_name=case_name,
                    message=f"Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): {parsed.get('errors')}",
                    status_code=status_code,
                    payload=req_payload,
                    response_excerpt=exc,
                )
            )
        return violations

    # ok_flag is True
    if expect_reject:
        violations.append(
            Violation(
                severity="MEDIO",
                category="absurdo_aceptado_200_ok",
                endpoint=endpoint,
                case_name=case_name,
                message="Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.",
                status_code=status_code,
                payload=req_payload,
                response_excerpt=exc,
            )
        )

    data = parsed.get("data")
    warnings = parsed.get("warnings") or []
    if isinstance(data, dict):
        violations.extend(
            _audit_domain_invariants(
                endpoint=endpoint,
                case_name=case_name,
                req_payload=req_payload,
                data=data,
                warnings=warnings if isinstance(warnings, list) else [],
                status_code=status_code,
                raw_text=raw_text,
            )
        )

    return violations
