"""Predictor dual de resistencia a compresión:
1) Modelo físico / calibrado de Abrams (CIRSOC 201 / CódE-21) con sensibilidad local real (Δ MPa).
2) Modelo experimental ML (Gradient Boosting de 300 árboles sobre 1.005 mezclas únicas de Yeh/UCI) en Python puro.
"""

from __future__ import annotations

import math
from typing import Any

from backend.hormigon.normativa import (
    CEMENT_K_CIRSOC,
    calcular_resistencia_abrams,
    evaluar_exigencias_normativas,
)

from .carbono import evaluar_huella_carbono, normalize_cement_code
from .catalogos import get_yeh_gb_model_data
from .validators import is_valid_number, make_result

AGE_CURVE_DAYS = [3, 7, 14, 28, 56, 90]

# Factores de madurez relativa aproximados respecto a 28 días (ACI 209 / fib)
_MATURITY_FACTOR_28D: dict[int, float] = {
    3: 0.46,
    7: 0.70,
    14: 0.88,
    28: 1.00,
    56: 1.08,
    90: 1.13,
}


def evaluar_arboles_gb_yeh(
    cemento_kg: float,
    escoria_kg: float,
    ceniza_kg: float,
    agua_kg: float,
    superplastificante_kg: float,
    agregado_grueso_kg: float,
    agregado_fino_kg: float,
    edad_dias: float = 28.0,
) -> float:
    """Evalúa los 300 árboles GradientBoostingRegressor en Python estándar puro."""
    model_data = get_yeh_gb_model_data()
    ligante_total = cemento_kg + escoria_kg + ceniza_kg
    a_ligante = agua_kg / max(ligante_total, 1e-6)
    a_c = agua_kg / max(cemento_kg, 1e-6)

    features = [
        float(cemento_kg),
        float(escoria_kg),
        float(ceniza_kg),
        float(agua_kg),
        float(superplastificante_kg),
        float(agregado_grueso_kg),
        float(agregado_fino_kg),
        float(edad_dias),
        float(ligante_total),
        float(a_ligante),
        float(a_c),
    ]

    pred = float(model_data["base_score"])
    lr = float(model_data["learning_rate"])
    for nodes in model_data["trees"]:
        idx = 0
        while True:
            feat_idx, thresh, left, right, val = nodes[idx]
            if feat_idx < 0:
                pred += lr * float(val)
                break
            idx = left if features[feat_idx] <= thresh else right
    return pred


def evaluar_dominio_yeh(
    cemento_kg: float,
    escoria_kg: float,
    ceniza_kg: float,
    agua_kg: float,
    superplastificante_kg: float,
    agregado_grueso_kg: float,
    agregado_fino_kg: float,
    edad_dias: float,
) -> tuple[bool, list[str], float]:
    """Verifica si los componentes caen dentro del rango experimental de las 1.005 mezclas UCI."""
    bounds = get_yeh_gb_model_data()["feature_bounds"]
    valores = {
        "Cemento": cemento_kg,
        "Escoria": escoria_kg,
        "Ceniza_Volante": ceniza_kg,
        "Agua": agua_kg,
        "Superplastificante": superplastificante_kg,
        "Agregado_Grueso": agregado_grueso_kg,
        "Agregado_Fino": agregado_fino_kg,
        "Edad_dias": edad_dias,
    }
    fuera: list[str] = []
    penalties: list[float] = []
    for key, val in valores.items():
        b = bounds[key]
        b_min = float(b["min"])
        b_max = float(b["max"])
        span = max(b_max - b_min, 1.0)
        if val < b_min:
            fuera.append(f"{key} ({val:.1f} < {b_min:.1f})")
            penalties.append((b_min - val) / span)
        elif val > b_max:
            fuera.append(f"{key} ({val:.1f} > {b_max:.1f})")
            penalties.append((val - b_max) / span)

    max_pen = max(penalties) if penalties else 0.0
    reliability = max(0.05, min(1.0, 1.0 - 1.5 * max_pen))
    return len(fuera) == 0, fuera, round(reliability, 3)


def _calcular_fisico_y_calibrado(
    cemento_kg: float,
    escoria_kg: float,
    ceniza_kg: float,
    humo_silice_kg: float,
    agua_kg: float,
    aire_pct: float,
    std_dev_s: float,
    cement_category: str,
    temp_c: float,
    tiempo_transito_min: float,
    k_obra: float | None,
    b_obra: float | None,
) -> dict[str, Any]:
    ligante_efectivo = (
        cemento_kg
        + 0.90 * escoria_kg
        + 0.60 * ceniza_kg
        + 2.00 * humo_silice_kg
    )
    wc_ef = agua_kg / max(ligante_efectivo, 1e-6)
    air_corr = max(0.40, 1.0 - 0.05 * max(0.0, aire_pct - 1.5))

    if k_obra is not None and b_obra is not None and k_obra > 0.0 and b_obra > 0.0:
        exp_arg = min(700.0, max(-50.0, float(b_obra) * wc_ef))
        fcm_base_28d = float(k_obra) * math.exp(-exp_arg) * air_corr
        origen_curva = "calibrada_planta"
        k_aplicado = float(k_obra)
        b_aplicado = float(b_obra)
    else:
        abrams = calcular_resistencia_abrams(cement_category, wc_ef, aire_pct, std_dev_s)
        fcm_base_28d = float(abrams["fcmMpa"])
        origen_curva = "fisico_abrams"
        k_aplicado = CEMENT_K_CIRSOC.get(str(cement_category or "CPC40").upper(), 96.0)
        b_aplicado = math.log(8.5)

    # Ajuste cinético acotado por temperatura de colocación y tiempo de tránsito (nulo a 20°C y <=20 min)
    temp_delta = max(-8.0, min(2.0, -0.12 * (temp_c - 20.0)))
    transit_delta = max(-6.0, -0.04 * max(0.0, tiempo_transito_min - 20.0))
    fcm_28d = max(1.0, fcm_base_28d + temp_delta + transit_delta)
    fc_28d = max(0.0, fcm_28d - 1.65 * std_dev_s)

    return {
        "origen": origen_curva,
        "k_aplicado": round(k_aplicado, 3),
        "b_aplicado": round(b_aplicado, 4),
        "ligante_efectivo_kg_m3": round(ligante_efectivo, 1),
        "wc_efectivo": round(wc_ef, 4),
        "air_corr": round(air_corr, 4),
        "ajuste_termico_transito_mpa": round(temp_delta + transit_delta, 2),
        "fcm_28d_mpa": round(fcm_28d, 2),
        "fc_28d_mpa": round(fc_28d, 2),
    }


def predecir_resistencia_dual(params: dict[str, Any]) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    cemento_kg = params.get("cemento_kg", 350.0)
    escoria_kg = params.get("escoria_kg", 0.0)
    ceniza_kg = params.get("ceniza_kg", 0.0)
    humo_silice_kg = params.get("humo_silice_kg", 0.0)
    agua_kg = params.get("agua_kg", 165.0)
    sp_kg = params.get("superplastificante_kg", 0.0)
    grueso_kg = params.get("agregado_grueso_kg", 1020.0)
    fino_kg = params.get("agregado_fino_kg", 780.0)
    edad_dias = params.get("edad_dias", 28.0)
    aire_pct = params.get("aire_pct", 1.5)
    std_dev_s = params.get("std_dev_s", 4.0)
    temp_c = params.get("temp_c", 20.0)
    tiempo_transito_min = params.get("tiempo_transito_min", 20.0)

    if not is_valid_number(cemento_kg) or float(cemento_kg) < 50.0 or float(cemento_kg) > 1000.0:
        errors.append("cemento_kg debe estar entre 50 y 1000 kg/m³.")
    if not is_valid_number(agua_kg) or float(agua_kg) < 60.0 or float(agua_kg) > 380.0:
        errors.append("agua_kg debe estar entre 60 y 380 kg/m³.")
    if not is_valid_number(edad_dias) or float(edad_dias) < 1.0 or float(edad_dias) > 365.0:
        errors.append("edad_dias debe estar entre 1 y 365.")

    for fname, val in [
        ("escoria_kg", escoria_kg),
        ("ceniza_kg", ceniza_kg),
        ("humo_silice_kg", humo_silice_kg),
        ("superplastificante_kg", sp_kg),
        ("agregado_grueso_kg", grueso_kg),
        ("agregado_fino_kg", fino_kg),
        ("aire_pct", aire_pct),
        ("std_dev_s", std_dev_s),
        ("tiempo_transito_min", tiempo_transito_min),
    ]:
        if not is_valid_number(val) or float(val) < 0.0:
            errors.append(f"{fname} debe ser un número >= 0.")

    k_obra = params.get("k_obra")
    b_obra = params.get("b_obra")
    if k_obra is not None and (not is_valid_number(k_obra) or float(k_obra) < 20.0 or float(k_obra) > 500.0):
        errors.append("k_obra debe estar entre 20 y 500.")
    if b_obra is not None and (not is_valid_number(b_obra) or float(b_obra) < 0.5 or float(b_obra) > 6.0):
        errors.append("b_obra debe estar entre 0.5 y 6.0.")

    if errors:
        return make_result(False, None, errors)

    ligante_ef_chk = (
        float(cemento_kg)
        + 0.90 * float(escoria_kg)
        + 0.60 * float(ceniza_kg)
        + 2.00 * float(humo_silice_kg)
    )
    wc_ef_chk = float(agua_kg) / max(ligante_ef_chk, 1e-6)
    if wc_ef_chk < 0.15 or wc_ef_chk > 1.50:
        return make_result(
            False,
            None,
            [
                f"La relación agua/ligante efectiva ({wc_ef_chk:.3f}) está fuera del dominio físico del hormigón [0.15, 1.50]."
            ],
        )

    norma = str(params.get("norma") or "CIRSOC_201")
    clases_exp = params.get("clases_exposicion")
    norm_reqs, norm_errs = evaluar_exigencias_normativas(norma, clases_exp)
    if norm_errs:
        return make_result(False, None, norm_errs)

    cement_cat = str(params.get("cement_category") or "CPC40").strip().upper()
    tipo_cemento_iram = normalize_cement_code(str(params.get("tipo_cemento") or cement_cat))

    # Ajuste fino obligatorio: aviso explícito para LC3 (y humo de sílice) en ML Yeh
    is_lc3 = cement_cat == "LC3" or tipo_cemento_iram == "LC3"
    has_silica = float(humo_silice_kg) > 0.0
    ml_es_referencial = bool(is_lc3 or has_silica)
    if is_lc3:
        warnings.append(
            "El modelo experimental ML (Yeh/UCI) fue entrenado únicamente con cemento Portland, escoria y ceniza volante (sin arcilla calcinada LC3). Para LC3 la estimación ML es solo referencial; apóyese en la curva física de Abrams o en su calibración local de planta."
        )
    elif has_silica:
        warnings.append(
            "El modelo experimental ML (Yeh/UCI) no incluye humo de sílice como variable independiente; la predicción ML debe tomarse solo como referencia."
        )

    c_kg = float(cemento_kg)
    s_kg = float(escoria_kg)
    f_kg = float(ceniza_kg)
    hs_kg = float(humo_silice_kg)
    w_kg = float(agua_kg)
    sp = float(sp_kg)
    ca_kg = float(grueso_kg)
    fa_kg = float(fino_kg)
    age_d = float(edad_dias)
    air_f = float(aire_pct)
    sd_f = float(std_dev_s)
    t_c = float(temp_c)
    tr_m = float(tiempo_transito_min)

    fisico = _calcular_fisico_y_calibrado(
        cemento_kg=c_kg,
        escoria_kg=s_kg,
        ceniza_kg=f_kg,
        humo_silice_kg=hs_kg,
        agua_kg=w_kg,
        aire_pct=air_f,
        std_dev_s=sd_f,
        cement_category=cement_cat,
        temp_c=t_c,
        tiempo_transito_min=tr_m,
        k_obra=float(k_obra) if k_obra is not None else None,
        b_obra=float(b_obra) if b_obra is not None else None,
    )

    if fisico["fcm_28d_mpa"] > 180.0:
        return make_result(
            False,
            None,
            ["La resistencia física/calibrada estimada supera el límite físico admisible (180 MPa)."],
        )

    ml_edad = evaluar_arboles_gb_yeh(c_kg, s_kg, f_kg, w_kg, sp, ca_kg, fa_kg, age_d)
    ml_28d = evaluar_arboles_gb_yeh(c_kg, s_kg, f_kg, w_kg, sp, ca_kg, fa_kg, 28.0)
    en_dom, fuera_dom, reliability = evaluar_dominio_yeh(c_kg, s_kg, f_kg, w_kg, sp, ca_kg, fa_kg, age_d)
    if not en_dom:
        warnings.append(
            f"Combinación fuera del dominio experimental ML (1.005 mezclas UCI): {', '.join(fuera_dom)}."
        )

    ligante_total = c_kg + s_kg + f_kg + hs_kg
    a_c = w_kg / c_kg
    a_ligante = w_kg / max(ligante_total, 1e-6)

    # Sensibilidad local real (diferencias finitas sobre el modelo físico/calibrado activo)
    base_fcm = fisico["fcm_28d_mpa"]
    # 1) Reducir a/c en -0.05 manteniendo ligante constante -> cambia agua
    w_wc_down = max(80.0, w_kg - 0.05 * fisico["ligante_efectivo_kg_m3"])
    f_wc_down = _calcular_fisico_y_calibrado(
        c_kg, s_kg, f_kg, hs_kg, w_wc_down, air_f, sd_f, cement_cat, t_c, tr_m,
        float(k_obra) if k_obra is not None else None, float(b_obra) if b_obra is not None else None,
    )["fcm_28d_mpa"]
    # 2) +30 kg cemento manteniendo agua constante
    f_cem_up = _calcular_fisico_y_calibrado(
        c_kg + 30.0, s_kg, f_kg, hs_kg, w_kg, air_f, sd_f, cement_cat, t_c, tr_m,
        float(k_obra) if k_obra is not None else None, float(b_obra) if b_obra is not None else None,
    )["fcm_28d_mpa"]
    # 3) +1.5% aire
    f_air_up = _calcular_fisico_y_calibrado(
        c_kg, s_kg, f_kg, hs_kg, w_kg, air_f + 1.5, sd_f, cement_cat, t_c, tr_m,
        float(k_obra) if k_obra is not None else None, float(b_obra) if b_obra is not None else None,
    )["fcm_28d_mpa"]
    # 4) +50 kg escoria manteniendo agua constante
    f_scm_up = _calcular_fisico_y_calibrado(
        c_kg, s_kg + 50.0, f_kg, hs_kg, w_kg, air_f, sd_f, cement_cat, t_c, tr_m,
        float(k_obra) if k_obra is not None else None, float(b_obra) if b_obra is not None else None,
    )["fcm_28d_mpa"]
    # 5) +10°C temperatura
    f_temp_up = _calcular_fisico_y_calibrado(
        c_kg, s_kg, f_kg, hs_kg, w_kg, air_f, sd_f, cement_cat, t_c + 10.0, tr_m,
        float(k_obra) if k_obra is not None else None, float(b_obra) if b_obra is not None else None,
    )["fcm_28d_mpa"]
    # 6) +30 min tránsito
    f_tr_up = _calcular_fisico_y_calibrado(
        c_kg, s_kg, f_kg, hs_kg, w_kg, air_f, sd_f, cement_cat, t_c, tr_m + 30.0,
        float(k_obra) if k_obra is not None else None, float(b_obra) if b_obra is not None else None,
    )["fcm_28d_mpa"]

    sensibilidad_local = [
        {"variable": "Relación a/ligante (-0.05)", "delta_mpa": round(f_wc_down - base_fcm, 2)},
        {"variable": "Cemento (+30 kg/m³)", "delta_mpa": round(f_cem_up - base_fcm, 2)},
        {"variable": "Adición Escoria (+50 kg/m³)", "delta_mpa": round(f_scm_up - base_fcm, 2)},
        {"variable": "Aire incorporado (+1.5%)", "delta_mpa": round(f_air_up - base_fcm, 2)},
        {"variable": "Temperatura (+10 °C)", "delta_mpa": round(f_temp_up - base_fcm, 2)},
        {"variable": "Tiempo tránsito (+30 min)", "delta_mpa": round(f_tr_up - base_fcm, 2)},
    ]

    curva_edades = []
    for d in AGE_CURVE_DAYS:
        ml_d = evaluar_arboles_gb_yeh(c_kg, s_kg, f_kg, w_kg, sp, ca_kg, fa_kg, float(d))
        fis_d = round(base_fcm * _MATURITY_FACTOR_28D[d], 2)
        curva_edades.append({
            "edad_dias": d,
            "fisico_mpa": fis_d,
            "ml_yeh_mpa": round(ml_d, 2),
        })

    # Verificación normativa
    cumple_wc = a_ligante <= float(norm_reqs["maxWc"]) + 1e-4
    cumple_cemento = ligante_total >= float(norm_reqs["minCementKgM3"]) - 1e-4
    cumple_aire = air_f >= float(norm_reqs["minAirPct"]) - 1e-4
    cumple_fck = fisico["fc_28d_mpa"] >= float(norm_reqs["minFckMpa"]) - 1e-4
    cumple_norma = bool(cumple_wc and cumple_cemento and cumple_aire and cumple_fck)
    if not cumple_wc:
        warnings.append(
            f"Relación a/ligante ({a_ligante:.3f}) supera el máximo normativo {norm_reqs['maxWc']} para {norma}."
        )
    if not cumple_cemento:
        warnings.append(
            f"Ligante total ({ligante_total:.1f} kg/m³) inferior al mínimo normativo {norm_reqs['minCementKgM3']} kg/m³."
        )
    if not cumple_aire:
        warnings.append(
            f"Aire ({air_f:.1f}%) inferior al mínimo normativo {norm_reqs['minAirPct']}%."
        )

    # Evaluación de carbono integrada (usa resistencia característica/estimada de diseño)
    res_carbono = evaluar_huella_carbono({
        "tipo_cemento": tipo_cemento_iram,
        "factor_custom": params.get("factor_custom"),
        "cemento_kg": c_kg,
        "escoria_kg": s_kg,
        "ceniza_kg": f_kg,
        "humo_silice_kg": hs_kg,
        "agua_kg": w_kg,
        "superplastificante_kg": sp,
        "agregado_grueso_kg": ca_kg,
        "agregado_fino_kg": fa_kg,
        "resistencia_mpa": max(1.0, fisico["fc_28d_mpa"] if fisico["fc_28d_mpa"] >= 13.5 else base_fcm),
        "perfil_transporte": params.get("perfil_transporte") or "medio",
        "gwp_real_planta": params.get("gwp_real_planta"),
    })
    if res_carbono["warnings"]:
        warnings.extend(res_carbono["warnings"])

    data = {
        "modelo_recomendado": fisico["origen"] if ml_es_referencial or not en_dom else "dual",
        "fisico": fisico,
        "ml_yeh": {
            "resistencia_edad_mpa": round(ml_edad, 2),
            "resistencia_28d_mpa": round(ml_28d, 2),
            "edad_evaluada_dias": age_d,
            "en_dominio": en_dom,
            "variables_fuera_dominio": fuera_dom,
            "confiabilidad_dominio": reliability,
            "ml_es_referencial": ml_es_referencial,
        },
        "ratios": {
            "ligante_total_kg_m3": round(ligante_total, 1),
            "a_c": round(a_c, 3),
            "a_ligante": round(a_ligante, 3),
        },
        "sensibilidad_local_mpa": sensibilidad_local,
        "curva_edades": curva_edades,
        "normativa": {
            **norm_reqs,
            "cumple_norma": cumple_norma,
            "cumple_wc": cumple_wc,
            "cumple_cemento": cumple_cemento,
            "cumple_aire": cumple_aire,
            "cumple_fck": cumple_fck,
        },
        "carbono": res_carbono["data"],
    }
    return make_result(True, data, [], warnings)
