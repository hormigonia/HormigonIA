"""Optimizador multiobjetivo determinístico:
- Respeto estricto de CIRSOC 201 y Código Estructural 2021 (sin pisos artificiales ni random).
- Frente real de Pareto no-dominado (Costo $/m³, GWP CO2 kg/m³, Resistencia f'cm MPa).
- Ranking multicriterio TOPSIS ponderado.
"""

from __future__ import annotations

import math
from typing import Any

from backend.hormigon.normativa import calcular_resistencia_abrams, evaluar_exigencias_normativas

from .carbono import evaluar_huella_carbono, normalize_cement_code
from .catalogos import DEFAULT_UNIT_COSTS_ARS
from .predictor import evaluar_arboles_gb_yeh
from .validators import is_valid_number, make_result

TOPSIS_PROFILES: dict[str, tuple[float, float, float]] = {
    "equilibrado": (0.35, 0.35, 0.30),
    "bajo_carbono": (0.20, 0.60, 0.20),
    "economico": (0.60, 0.20, 0.20),
}

# Estrategias determinísticas de ligante: (nombre, %escoria, %ceniza)
_BINDER_STRATEGIES: list[tuple[str, float, float]] = [
    ("Solo Cemento", 0.0, 0.0),
    ("Escoria 15%", 0.15, 0.0),
    ("Escoria 25%", 0.25, 0.0),
    ("Escoria 35%", 0.35, 0.0),
    ("Ceniza 10%", 0.0, 0.10),
    ("Ceniza 20%", 0.0, 0.20),
    ("Ceniza 30%", 0.0, 0.30),
    ("Ternaria (15% Esc + 10% Cen)", 0.15, 0.10),
    ("Ternaria (20% Esc + 15% Cen)", 0.20, 0.15),
    ("Ternaria (25% Esc + 15% Cen)", 0.25, 0.15),
]


def _is_dominated(a: dict[str, Any], b: dict[str, Any]) -> bool:
    """Devuelve True si b domina estrictamente a a (menor costo, menor CO2, mayor fcm)."""
    better_or_eq = (
        b["costo_m3"] <= a["costo_m3"]
        and b["gwp_kg_co2_m3"] <= a["gwp_kg_co2_m3"]
        and b["fcm_28d_mpa"] >= a["fcm_28d_mpa"]
    )
    strictly_better = (
        b["costo_m3"] < a["costo_m3"]
        or b["gwp_kg_co2_m3"] < a["gwp_kg_co2_m3"]
        or b["fcm_28d_mpa"] > a["fcm_28d_mpa"]
    )
    return better_or_eq and strictly_better


def _apply_topsis(
    candidates: list[dict[str, Any]],
    weights: tuple[float, float, float],
) -> list[dict[str, Any]]:
    if not candidates:
        return []

    w_cost, w_co2, w_str = weights
    w_sum = w_cost + w_co2 + w_str
    if w_sum <= 0.0:
        w_cost, w_co2, w_str = TOPSIS_PROFILES["equilibrado"]
    else:
        w_cost, w_co2, w_str = w_cost / w_sum, w_co2 / w_sum, w_str / w_sum

    denom_cost = math.sqrt(sum(c["costo_m3"] ** 2 for c in candidates)) or 1.0
    denom_co2 = math.sqrt(sum(c["gwp_kg_co2_m3"] ** 2 for c in candidates)) or 1.0
    denom_str = math.sqrt(sum(c["fcm_28d_mpa"] ** 2 for c in candidates)) or 1.0

    v_cost = [(c["costo_m3"] / denom_cost) * w_cost for c in candidates]
    v_co2 = [(c["gwp_kg_co2_m3"] / denom_co2) * w_co2 for c in candidates]
    v_str = [(c["fcm_28d_mpa"] / denom_str) * w_str for c in candidates]

    ideal_best = (min(v_cost), min(v_co2), max(v_str))
    ideal_worst = (max(v_cost), max(v_co2), min(v_str))

    ranked: list[dict[str, Any]] = []
    for idx, c in enumerate(candidates):
        d_pos = math.sqrt(
            (v_cost[idx] - ideal_best[0]) ** 2
            + (v_co2[idx] - ideal_best[1]) ** 2
            + (v_str[idx] - ideal_best[2]) ** 2
        )
        d_neg = math.sqrt(
            (v_cost[idx] - ideal_worst[0]) ** 2
            + (v_co2[idx] - ideal_worst[1]) ** 2
            + (v_str[idx] - ideal_worst[2]) ** 2
        )
        denom = d_pos + d_neg
        score = (d_neg / denom) if denom > 1e-12 else 0.5
        item = dict(c)
        item["topsis_score"] = round(score, 4)
        ranked.append(item)

    ranked.sort(key=lambda x: (-x["topsis_score"], x["gwp_kg_co2_m3"], x["costo_m3"]))
    return ranked


def optimizar_pareto(params: dict[str, Any]) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    target_fck = params.get("target_fck_mpa", 30.0)
    if not is_valid_number(target_fck) or float(target_fck) < 5.0 or float(target_fck) > 100.0:
        errors.append("target_fck_mpa debe estar entre 5 y 100 MPa.")

    aire_pct = params.get("aire_pct", 1.5)
    std_dev_s = params.get("std_dev_s", 4.0)
    max_adicion_pct = params.get("max_adicion_pct", 45.0)
    if not is_valid_number(aire_pct) or float(aire_pct) < 0.0 or float(aire_pct) > 25.0:
        errors.append("aire_pct debe estar entre 0 y 25%.")
    if not is_valid_number(std_dev_s) or float(std_dev_s) < 0.0 or float(std_dev_s) > 15.0:
        errors.append("std_dev_s debe estar entre 0 y 15 MPa.")
    if not is_valid_number(max_adicion_pct) or float(max_adicion_pct) < 0.0 or float(max_adicion_pct) > 60.0:
        errors.append("max_adicion_pct debe estar entre 0 y 60%.")

    max_cost = params.get("max_cost")
    max_gwp = params.get("max_gwp")
    if max_cost is not None and (not is_valid_number(max_cost) or float(max_cost) <= 0.0):
        errors.append("max_cost debe ser > 0.")
    if max_gwp is not None and (not is_valid_number(max_gwp) or float(max_gwp) <= 0.0):
        errors.append("max_gwp debe ser > 0.")

    k_obra = params.get("k_obra")
    b_obra = params.get("b_obra")
    if k_obra is not None and (not is_valid_number(k_obra) or float(k_obra) <= 0.0):
        errors.append("k_obra debe ser > 0.")
    if b_obra is not None and (not is_valid_number(b_obra) or float(b_obra) <= 0.0):
        errors.append("b_obra debe ser > 0.")

    if errors:
        return make_result(False, None, errors)

    norma = str(params.get("norma") or "CIRSOC_201")
    clases_exp = params.get("clases_exposicion")
    target_fck_f = float(target_fck)
    norm_reqs, norm_errs = evaluar_exigencias_normativas(norma, clases_exp, target_fck=target_fck_f)
    if norm_errs:
        return make_result(False, None, norm_errs)

    cement_cat = str(params.get("cement_category") or "CPC40").strip().upper()
    tipo_cemento = normalize_cement_code(str(params.get("tipo_cemento") or cement_cat))
    factor_custom = params.get("factor_custom")
    perfil_transporte = str(params.get("perfil_transporte") or "medio").strip().lower()

    if tipo_cemento == "CUSTOM" and (not is_valid_number(factor_custom) or float(factor_custom) <= 0.0):
        return make_result(False, None, ["Debe indicar factor_custom > 0 cuando tipo_cemento es CUSTOM."])

    if cement_cat == "LC3" or tipo_cemento == "LC3":
        warnings.append(
            "Con cemento LC3 la resistencia proyectada en el barrido Pareto se evalúa con la Ley de Abrams / curva calibrada (ML Yeh solo referencial)."
        )

    raw_costs = params.get("costos") or {}
    costs = {k: float(raw_costs.get(k, v)) for k, v in DEFAULT_UNIT_COSTS_ARS.items()}
    for cname, cval in costs.items():
        if not is_valid_number(cval) or cval < 0.0:
            return make_result(False, None, [f"Costo unitario inválido para '{cname}': debe ser >= 0."])

    permitir_escoria = bool(params.get("permitir_escoria", True))
    permitir_ceniza = bool(params.get("permitir_ceniza", True))

    sd_f = float(std_dev_s)
    air_f = max(float(aire_pct), float(norm_reqs["minAirPct"]))
    if float(aire_pct) < float(norm_reqs["minAirPct"]):
        warnings.append(
            f"Aire ajustado automáticamente a {air_f:.1f}% para cumplir el mínimo normativo de {norma}."
        )

    fck_efectiva = max(target_fck_f, float(norm_reqs["minFckMpa"]))
    if fck_efectiva > target_fck_f:
        warnings.append(
            f"Exposición normativa exige resistencia mínima {fck_efectiva:.1f} MPa (superior al objetivo {target_fck_f:.1f} MPa)."
        )
    fcm_requerida = fck_efectiva + 1.65 * sd_f

    max_wc_norm = float(norm_reqs["maxWc"])
    min_cement_norm = float(norm_reqs["minCementKgM3"])
    max_cement_norm = float(norm_reqs["maxCementKgM3"]) if norm_reqs.get("maxCementKgM3") else 520.0
    vol_base_l = 1025.0 if norma == "CODE_21_UNE" else 1000.0

    # Código Estructural 2021 limita adiciones a 20%
    add_cap_pct = float(max_adicion_pct)
    if norma == "CODE_21_UNE" and norm_reqs.get("maxAdditionsPct") is not None:
        norm_add_cap = float(norm_reqs["maxAdditionsPct"])
        if add_cap_pct > norm_add_cap:
            add_cap_pct = norm_add_cap
            warnings.append(
                f"En {norma} las adiciones minerales quedan acotadas al máximo normativo de {norm_add_cap:.0f}% del cemento."
            )

    wc_grid: list[float] = []
    w = 0.34
    while w <= max_wc_norm + 1e-9:
        wc_grid.append(round(w, 2))
        w += 0.02
    if round(max_wc_norm, 3) not in wc_grid and max_wc_norm >= 0.34:
        wc_grid.append(round(max_wc_norm, 3))
        wc_grid.sort()

    binder_min = max(220.0, min_cement_norm)
    binder_max = min(500.0, max_cement_norm)
    binder_grid = [float(b) for b in range(int(math.ceil(binder_min)), int(binder_max) + 1, 20)]
    if not binder_grid or binder_grid[-1] < binder_max:
        binder_grid.append(round(binder_max, 1))

    # Filtrar estrategias permitidas
    strategies: list[tuple[str, float, float]] = []
    for label, p_esc, p_cen in _BINDER_STRATEGIES:
        if p_esc > 0 and not permitir_escoria:
            continue
        if p_cen > 0 and not permitir_ceniza:
            continue
        if (p_esc + p_cen) * 100.0 > add_cap_pct + 1e-6:
            continue
        strategies.append((label, p_esc, p_cen))
    if not strategies:
        strategies = [_BINDER_STRATEGIES[0]]

    air_corr = max(0.40, 1.0 - 0.05 * max(0.0, air_f - 1.5))

    feasible: list[dict[str, Any]] = []
    total_evaluated = 0

    for lig_total in binder_grid:
        for strat_label, p_esc, p_cen in strategies:
            escoria_kg = round(lig_total * p_esc, 1)
            ceniza_kg = round(lig_total * p_cen, 1)
            cemento_kg = round(lig_total - escoria_kg - ceniza_kg, 1)
            if cemento_kg <= 0.0:
                continue
            if norma == "CODE_21_UNE" and cemento_kg > max_cement_norm:
                continue

            ligante_efectivo = cemento_kg + 0.90 * escoria_kg + 0.60 * ceniza_kg

            for wc_val in wc_grid:
                agua_kg = round(lig_total * wc_val, 1)
                if agua_kg < 130.0 or agua_kg > 215.0:
                    continue

                # Superplastificante necesario si agua < 165 L/m³
                sp_kg = round(max(0.0, (165.0 - agua_kg) * 0.14 + 0.8), 2) if agua_kg < 165.0 else 0.0
                if norma == "CODE_21_UNE" and sp_kg > 0.05 * cemento_kg:
                    continue

                vol_pasta_y_aire = (
                    cemento_kg / 3.10
                    + escoria_kg / 2.90
                    + ceniza_kg / 2.35
                    + agua_kg
                    + sp_kg / 1.15
                    + air_f * 10.0
                )
                vol_agg = vol_base_l - vol_pasta_y_aire
                if vol_agg < 450.0 or vol_agg > 820.0:
                    continue

                fino_kg = round(vol_agg * 0.42 * 2.63, 1)
                grueso_kg = round(vol_agg * 0.58 * 2.68, 1)

                wc_efectivo = agua_kg / max(ligante_efectivo, 1e-6)
                if k_obra is not None and b_obra is not None and float(k_obra) > 0 and float(b_obra) > 0:
                    fcm_28d = float(k_obra) * math.exp(-float(b_obra) * wc_efectivo) * air_corr
                else:
                    abrams = calcular_resistencia_abrams(cement_cat, wc_efectivo, air_f, sd_f)
                    fcm_28d = float(abrams["fcmMpa"])

                fc_28d = max(0.0, fcm_28d - 1.65 * sd_f)
                total_evaluated += 1

                if fcm_28d < fcm_requerida or fc_28d < fck_efectiva:
                    continue

                carb_res = evaluar_huella_carbono({
                    "tipo_cemento": tipo_cemento,
                    "factor_custom": factor_custom,
                    "cemento_kg": cemento_kg,
                    "escoria_kg": escoria_kg,
                    "ceniza_kg": ceniza_kg,
                    "humo_silice_kg": 0.0,
                    "agua_kg": agua_kg,
                    "superplastificante_kg": sp_kg,
                    "agregado_grueso_kg": grueso_kg,
                    "agregado_fino_kg": fino_kg,
                    "resistencia_mpa": fck_efectiva,
                    "perfil_transporte": perfil_transporte,
                })
                if not carb_res["ok"] or not carb_res["data"]:
                    continue

                gwp_val = float(carb_res["data"]["gwp_kg_co2_m3"])
                if max_gwp is not None and gwp_val > float(max_gwp):
                    continue

                costo_m3 = round(
                    cemento_kg * costs["cemento"]
                    + escoria_kg * costs["escoria"]
                    + ceniza_kg * costs["ceniza_volante"]
                    + agua_kg * costs["agua"]
                    + sp_kg * costs["superplastificante"]
                    + grueso_kg * costs["agregado_grueso"]
                    + fino_kg * costs["agregado_fino"],
                    1,
                )
                if max_cost is not None and costo_m3 > float(max_cost):
                    continue

                ml_ref = round(
                    evaluar_arboles_gb_yeh(cemento_kg, escoria_kg, ceniza_kg, agua_kg, sp_kg, grueso_kg, fino_kg, 28.0),
                    2,
                )

                feasible.append({
                    "estrategia": strat_label,
                    "cemento_kg": cemento_kg,
                    "escoria_kg": escoria_kg,
                    "ceniza_kg": ceniza_kg,
                    "ligante_total_kg": round(lig_total, 1),
                    "agua_kg": agua_kg,
                    "superplastificante_kg": sp_kg,
                    "agregado_fino_kg": fino_kg,
                    "agregado_grueso_kg": grueso_kg,
                    "wc": round(wc_val, 3),
                    "wc_efectivo": round(wc_efectivo, 3),
                    "aire_pct": round(air_f, 1),
                    "fcm_28d_mpa": round(fcm_28d, 2),
                    "fc_28d_mpa": round(fc_28d, 2),
                    "ml_yeh_referencia_mpa": ml_ref,
                    "costo_m3": costo_m3,
                    "gwp_kg_co2_m3": gwp_val,
                    "intensidad_kg_co2_por_mpa": round(gwp_val / max(fck_efectiva, 1.0), 2),
                    "semaforo_carbono": carb_res["data"]["semaforo"],
                })

    if not feasible:
        warnings.append(
            f"Ninguna mezcla factible cumple simultáneamente f'cm >= {fcm_requerida:.1f} MPa, exigencias de {norma}"
            + (f", GWP <= {max_gwp} kg CO2/m³" if max_gwp is not None else "")
            + (f" y Costo <= {max_cost}" if max_cost is not None else "")
            + ". Ampliá los límites de costo/CO₂ o habilitá adiciones."
        )
        return make_result(
            True,
            {
                "factible": False,
                "norma": norma,
                "fck_efectiva_mpa": round(fck_efectiva, 2),
                "fcm_requerida_mpa": round(fcm_requerida, 2),
                "max_wc_normativo": round(max_wc_norm, 3),
                "min_cement_normativo": round(min_cement_norm, 1),
                "evaluadas_total": total_evaluated,
                "factibles_total": 0,
                "pareto_front": [],
                "topsis_ranking": [],
            },
            [],
            warnings,
        )

    # Extraer frente real de soluciones no-dominadas
    pareto_front = [
        cand
        for i, cand in enumerate(feasible)
        if not any(_is_dominated(cand, other) for j, other in enumerate(feasible) if i != j)
    ]
    pareto_front.sort(key=lambda x: (x["gwp_kg_co2_m3"], x["costo_m3"]))

    perfil_topsis = str(params.get("perfil_topsis") or "equilibrado").strip().lower()
    if perfil_topsis == "custom":
        weights = (
            float(params.get("peso_costo", 0.35)),
            float(params.get("peso_co2", 0.35)),
            float(params.get("peso_resistencia", 0.30)),
        )
        if sum(weights) <= 1e-6:
            return make_result(
                False,
                None,
                ["La suma de pesos TOPSIS (peso_costo + peso_co2 + peso_resistencia) debe ser mayor que 0."],
            )
    else:
        weights = TOPSIS_PROFILES.get(perfil_topsis, TOPSIS_PROFILES["equilibrado"])

    topsis_ranking = _apply_topsis(pareto_front, weights)

    data = {
        "factible": True,
        "norma": norma,
        "fck_efectiva_mpa": round(fck_efectiva, 2),
        "fcm_requerida_mpa": round(fcm_requerida, 2),
        "max_wc_normativo": round(max_wc_norm, 3),
        "min_cement_normativo": round(min_cement_norm, 1),
        "evaluadas_total": total_evaluated,
        "factibles_total": len(feasible),
        "perfil_topsis": perfil_topsis,
        "pareto_front": pareto_front,
        "topsis_ranking": topsis_ranking[:10],
    }
    return make_result(True, data, [], warnings)
