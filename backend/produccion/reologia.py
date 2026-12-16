"""
Motor puro de Reología, Corrección de Pastón, Rendimiento Relativo (Ry)
y Aire Gravimétrico (IRAM 1562 / ASTM C138) para Producción.
"""

from __future__ import annotations

import math
from typing import Any

from .validators import (
    make_result,
    menzel_evaporation_rate,
    require_in_range,
    require_non_negative,
    require_positive,
    round_safe,
    to_finite_float,
)

G_ACCEL = 9.81
ABRAMS_CONE_HEIGHT_M = 0.30


def _resolve_density_for_simulation(
    params: dict[str, Any],
    rho_teorica: float,
    errors: list[str],
) -> float:
    raw_real = params.get("densityReal")
    if raw_real is None:
        raw_real = params.get("density")
    if raw_real is not None and not (isinstance(raw_real, str) and raw_real.strip() == ""):
        rho = require_positive(raw_real, "Densidad real del hormigón (densityReal)", errors)
        if rho is None:
            return 2400.0
        if rho < 500.0 or rho > 4500.0:
            errors.append("La densidad real del hormigón debe estar entre 500 y 4500 kg/m³.")
        return rho
    return rho_teorica if rho_teorica > 100.0 else 2400.0


def _compute_air_gravimetric_pct(
    rho_teorica: float,
    rho_real: float,
    air_design_pct: float,
    warnings: list[str],
) -> float:
    """
    Calcula el contenido de aire gravimétrico según IRAM 1562 / ASTM C138.
    rho_teorica incluye el volumen de aire de diseño (1 m³ con air_design_pct),
    por lo que la densidad teórica libre de aire es T = rho_teorica / (1 - air_design_pct/100).
    """
    air_frac = max(0.0, min(0.249, air_design_pct / 100.0))
    t_air_free = rho_teorica / (1.0 - air_frac) if (1.0 - air_frac) > 0.0 else rho_teorica
    if t_air_free <= 0.0:
        return 0.0
    if rho_real > t_air_free:
        warnings.append(
            f"La densidad real medida ({rho_real:.1f} kg/m³) supera la densidad teórica libre de aire ({t_air_free:.1f} kg/m³); verificar pesada/densidades de entrada."
        )
        return 0.0
    air_pct = ((t_air_free - rho_real) / t_air_free) * 100.0
    return max(0.0, min(99.9, air_pct))


def simular_reologia(params: dict[str, Any]) -> dict[str, Any]:
    """Simula la pérdida de asentamiento en 120 minutos con modelo Roussel + Arrhenius + Menzel."""
    errors: list[str] = []
    warnings: list[str] = []

    s_target_mm = require_in_range(
        params.get("sTarget", 100.0), "Asentamiento objetivo (sTarget)", 0.0, 300.0, errors
    )
    temp_ambient = require_in_range(
        params.get("tempAmbient", 25.0), "Temperatura ambiente", -60.0, 70.0, errors
    )
    temp_water = require_in_range(
        params.get("tempWater", 15.0), "Temperatura del agua", 0.0, 90.0, errors
    )
    rh = require_in_range(params.get("rh", 50.0), "Humedad relativa", 0.0, 100.0, errors)
    wind = require_in_range(params.get("wind", 10.0), "Velocidad del viento", 0.0, 200.0, errors)
    k_20 = require_non_negative(params.get("k20", 0.01), "Tasa cinética k20", errors)

    cement = require_in_range(params.get("cementBaseM3", 350.0), "Cemento base (kg/m³)", 50.0, 1000.0, errors)
    sand = require_non_negative(params.get("sandDryWeight", 800.0), "Arena seca (kg/m³)", errors)
    gravilla = require_non_negative(params.get("gravillaDryWeight", 300.0), "Gravilla seca (kg/m³)", errors)
    grava = require_non_negative(params.get("gravaDryWeight", 700.0), "Grava seca (kg/m³)", errors)
    grava2 = require_non_negative(params.get("grava2DryWeight", 0.0), "Grava 2 seca (kg/m³)", errors)
    water = require_in_range(params.get("waterTargetM3", 185.0), "Agua objetivo (L/m³)", 60.0, 380.0, errors)
    if cement is not None and water is not None:
        wc_base = water / cement
        if wc_base < 0.15 or wc_base > 1.50:
            errors.append("La relación a/c base (waterTargetM3 / cementBaseM3) debe estar entre 0.15 y 1.50.")

    if (
        errors
        or s_target_mm is None
        or temp_ambient is None
        or temp_water is None
        or rh is None
        or wind is None
        or k_20 is None
        or cement is None
        or sand is None
        or gravilla is None
        or grava is None
        or grava2 is None
        or water is None
    ):
        return make_result(False, None, errors or ["Parámetros inválidos en simulación reológica."], warnings)

    rho_teorica = cement + sand + gravilla + grava + grava2 + water
    rho = _resolve_density_for_simulation(params, rho_teorica, errors)
    if errors:
        return make_result(False, None, errors, warnings)

    c_temp = to_finite_float(params.get("tempCement"), 20.0)
    if c_temp is None or c_temp <= -273.15:
        c_temp = 20.0
    agg_mass = sand + gravilla + grava + grava2
    agg_temp = temp_ambient

    tc_num = 0.22 * (cement * c_temp + agg_mass * agg_temp) + water * temp_water
    tc_den = 0.22 * (cement + agg_mass) + water
    tc = tc_num / tc_den if tc_den > 0.1 else temp_ambient

    if params.get("tc") is not None and not (isinstance(params.get("tc"), str) and str(params.get("tc")).strip() == ""):
        tc_override = require_in_range(params.get("tc"), "Temperatura del hormigón (tc)", -40.0, 80.0, errors)
        if errors or tc_override is None:
            return make_result(False, None, errors or ["Temperatura del hormigón (tc) inválida."], warnings)
        tc = tc_override

    if tc <= -273.15:
        return make_result(False, None, ["La temperatura del hormigón (tc) debe superar -273.15 °C."], warnings)

    evap_rate = menzel_evaporation_rate(tc, temp_ambient, rh, wind)
    if evap_rate > 1.0:
        warnings.append(f"Tasa de evaporación crítica ({evap_rate:.2f} kg/m²/h > 1.0): riesgo severo de fisuración plástica.")
    elif evap_rate > 0.5:
        warnings.append(f"Tasa de evaporación moderada ({evap_rate:.2f} kg/m²/h > 0.5): extremar protección contra viento y sol.")

    if tc > 32.0:
        warnings.append(f"Temperatura inicial del hormigón ({tc:.1f} °C) superior a 32 °C (CIRSOC 201).")
    elif tc < 10.0:
        warnings.append(f"Temperatura inicial del hormigón ({tc:.1f} °C) inferior a 10 °C: hidratación ralentizada.")

    s_target = s_target_mm / 1000.0
    tau_target = rho * G_ACCEL * max(0.0, ABRAMS_CONE_HEIGHT_M - s_target) / 225.0

    arr_exp = max(-50.0, min(50.0, -4000.0 * (1.0 / (273.15 + tc) - 1.0 / 293.15)))
    arr_factor = math.exp(arr_exp)

    timeline: list[dict[str, float]] = []
    for t in range(0, 121, 10):
        te = float(t) * arr_factor
        tau_t = tau_target + k_20 * (te ** 1.2)
        water_lost = evap_rate * 0.5 * (float(t) / 60.0)
        water_fraction = max(0.5, (water - water_lost) / water)
        tau_t = tau_t / (water_fraction ** 3.0)

        s_t = ABRAMS_CONE_HEIGHT_M - (225.0 * tau_t) / (rho * G_ACCEL)
        s_t = max(0.0, min(ABRAMS_CONE_HEIGHT_M, s_t))

        timeline.append(
            {
                "time": t,
                "slump": round_safe(s_t * 1000.0, 2) or 0.0,
                "yieldStress": round_safe(tau_t, 2) or 0.0,
                "eqAge": round_safe(te, 2) or 0.0,
            }
        )

    data = {
        "concreteTemp": round_safe(tc, 2),
        "evapRate": round_safe(evap_rate, 4),
        "densityUsed": round_safe(rho, 2),
        "rhoTeorica": round_safe(rho_teorica, 2),
        "timeline": timeline,
    }
    return make_result(True, data, errors, warnings)


def corregir_reologia(params: dict[str, Any]) -> dict[str, Any]:
    """
    Evalúa el pastón piloto medido en obra/laboratorio y sugiere correcciones físicas acotadas:
    - Mezcla seca: superplastificante (manteniendo a/c) o agua + cemento compensatorio.
    - Mezcla fluida (wet): aporte acotado y proporcional de cemento + arena manteniendo a/c máxima
      (sin división inversa por delta_tau_abs).
    Calcula rendimiento relativo Ry y aire gravimétrico (IRAM 1562 / ASTM C138).
    """
    errors: list[str] = []
    warnings: list[str] = []

    raw_vol = params.get("pilotVolumeL")
    if raw_vol is None:
        raw_vol = params.get("batchVolumeL")
    if raw_vol is None or (isinstance(raw_vol, str) and raw_vol.strip() == ""):
        errors.append("Debe informar el volumen del pastón piloto (pilotVolumeL).")
        vol_paston_l = None
    else:
        vol_paston_l = require_in_range(
            raw_vol, "Volumen del pastón piloto (pilotVolumeL)", 1.0, 50000.0, errors
        )

    s_target_mm = require_in_range(params.get("sTarget", 100.0), "Asentamiento objetivo (sTarget)", 0.0, 300.0, errors)
    s1_mm = require_in_range(params.get("s1", 80.0), "Asentamiento medido (s1)", 0.0, 300.0, errors)
    t1 = require_non_negative(params.get("t1", 15.0), "Tiempo transcurrido (t1)", errors)
    tc = require_in_range(params.get("tc", 22.0), "Temperatura del hormigón (tc)", -40.0, 80.0, errors)

    cement_1m3 = require_in_range(params.get("cementBaseM3", 350.0), "Cemento base (kg/m³)", 50.0, 1000.0, errors)
    sand_1m3 = require_non_negative(params.get("sandDryWeight", 800.0), "Arena seca (kg/m³)", errors)
    gravilla_1m3 = require_non_negative(params.get("gravillaDryWeight", 300.0), "Gravilla seca (kg/m³)", errors)
    grava_1m3 = require_non_negative(params.get("gravaDryWeight", 700.0), "Grava seca (kg/m³)", errors)
    grava2_1m3 = require_non_negative(params.get("grava2DryWeight", 0.0), "Grava 2 seca (kg/m³)", errors)
    water_1m3 = require_in_range(params.get("waterTargetM3", 185.0), "Agua objetivo (L/m³)", 60.0, 380.0, errors)
    if cement_1m3 is not None and water_1m3 is not None:
        wc_base = water_1m3 / cement_1m3
        if wc_base < 0.15 or wc_base > 1.50:
            errors.append("La relación a/c base (waterTargetM3 / cementBaseM3) debe estar entre 0.15 y 1.50.")

    k_20 = require_non_negative(params.get("k20", 0.01), "Tasa cinética k20", errors)
    k_sp = require_positive(params.get("ksp", 500.0), "Eficiencia de superplastificante (ksp)", errors)
    wc_max = require_in_range(params.get("wcMax", 0.45), "Relación a/c máxima (wcMax)", 0.20, 1.50, errors)
    air_design_pct = require_in_range(params.get("airPct", 1.5), "Aire de diseño (%)", 0.0, 24.9, errors)

    if (
        errors
        or vol_paston_l is None
        or s_target_mm is None
        or s1_mm is None
        or t1 is None
        or tc is None
        or cement_1m3 is None
        or sand_1m3 is None
        or gravilla_1m3 is None
        or grava_1m3 is None
        or grava2_1m3 is None
        or water_1m3 is None
        or k_20 is None
        or k_sp is None
        or wc_max is None
        or air_design_pct is None
    ):
        return make_result(False, None, errors or ["Parámetros inválidos para corrección reológica."], warnings)

    if tc <= -273.15:
        return make_result(False, None, ["La temperatura del hormigón (tc) debe superar -273.15 °C."], warnings)

    rho_teorica = cement_1m3 + sand_1m3 + gravilla_1m3 + grava_1m3 + grava2_1m3 + water_1m3
    rho_real = rho_teorica
    if params.get("densityReal") is not None and not (isinstance(params.get("densityReal"), str) and str(params.get("densityReal")).strip() == ""):
        rho_real_req = require_in_range(
            params.get("densityReal"), "Densidad real medida (densityReal)", 500.0, 4500.0, errors
        )
        if errors or rho_real_req is None:
            return make_result(False, None, errors or ["Densidad real medida (densityReal) inválida."], warnings)
        rho_real = rho_real_req

    vol_paston = vol_paston_l / 1000.0
    s_target = s_target_mm / 1000.0
    s1 = s1_mm / 1000.0

    tau_target = rho_teorica * G_ACCEL * max(0.0, ABRAMS_CONE_HEIGHT_M - s_target) / 225.0
    tau_1 = rho_real * G_ACCEL * max(0.0, ABRAMS_CONE_HEIGHT_M - s1) / 225.0

    arr_exp = max(-50.0, min(50.0, -4000.0 * (1.0 / (273.15 + tc) - 1.0 / 293.15)))
    te1 = t1 * math.exp(arr_exp)
    tau_fresco = max(0.0, tau_1 - k_20 * (te1 ** 1.2))
    delta_tau = tau_fresco - tau_target

    s_fresco = ABRAMS_CONE_HEIGHT_M - (225.0 * tau_fresco) / (rho_real * G_ACCEL)
    s_fresco = max(0.0, min(ABRAMS_CONE_HEIGHT_M, s_fresco))
    validated = abs(s_fresco - s_target) <= 0.010

    ry = rho_teorica / rho_real
    aire_grav_pct = _compute_air_gravimetric_pct(rho_teorica, rho_real, air_design_pct, warnings)

    if ry < 0.98 or ry > 1.02:
        warnings.append(
            f"Rendimiento relativo fuera del ±2% ({ry:.3f}): el volumen real producido difiere del teórico."
        )

    correction: dict[str, Any]
    if s_fresco < s_target:
        delta_sp_g = (delta_tau / k_sp) * (cement_1m3 * vol_paston) if delta_tau > 0 else 0.0
        delta_sp_g = max(0.0, delta_sp_g)

        ratio_slump = max(0.05, s1 / s_target) if s_target > 0.001 else 1.0
        raw_delta_w = abs(vol_paston * water_1m3 * ((ratio_slump ** 0.10) - 1.0))
        max_water_adj = 0.20 * water_1m3 * vol_paston
        delta_w_pilot = min(max_water_adj, raw_delta_w)
        delta_c_pilot = delta_w_pilot / wc_max

        correction = {
            "type": "dry",
            "optionSP": {"aditivoDoseGrams": round_safe(delta_sp_g, 2) or 0.0},
            "optionWater": {
                "waterLiters": round_safe(delta_w_pilot, 3) or 0.0,
                "cementKg": round_safe(delta_c_pilot, 3) or 0.0,
            },
        }
    else:
        excess_slump_cm = max(0.0, (s_fresco - s_target) * 100.0)
        if excess_slump_cm > 5.0:
            warnings.append(
                f"Exceso de asentamiento elevado (+{excess_slump_cm:.1f} cm): evaluar rediseño de mezcla o rechazo si superó la tolerancia."
            )

        # 2 L/m³ de agua equivalente por cada cm de exceso en cono de Abrams
        excess_water_pilot = 2.0 * excess_slump_cm * vol_paston
        delta_c_raw = excess_water_pilot / wc_max
        sand_cement_ratio = (sand_1m3 / cement_1m3) if cement_1m3 > 0 else 2.2
        sand_cement_ratio = max(1.0, min(4.0, sand_cement_ratio))
        delta_sand_raw = delta_c_raw * sand_cement_ratio

        total_solids_raw = delta_c_raw + delta_sand_raw
        max_solids_allowed = 0.15 * (cement_1m3 + sand_1m3) * vol_paston

        if max_solids_allowed > 0.0 and total_solids_raw > max_solids_allowed:
            cap_factor = max_solids_allowed / total_solids_raw
            delta_c = delta_c_raw * cap_factor
            delta_sand = delta_sand_raw * cap_factor
            total_solids = max_solids_allowed
            warnings.append(
                "Corrección de sólidos acotada al 15% del mortero del pastón para evitar alteración severa de granulometría."
            )
        else:
            delta_c = delta_c_raw
            delta_sand = delta_sand_raw
            total_solids = total_solids_raw

        correction = {
            "type": "wet",
            "solidsKg": round_safe(total_solids, 3) or 0.0,
            "cementAdditionKg": round_safe(delta_c, 3) or 0.0,
            "sandAdditionKg": round_safe(delta_sand, 3) or 0.0,
        }

    data = {
        "validated": bool(validated),
        "tauTarget": round_safe(tau_target, 2),
        "tau1": round_safe(tau_1, 2),
        "tauFresco": round_safe(tau_fresco, 2),
        "slumpFresco": round_safe(s_fresco * 1000.0, 2),
        "rhoTeorica": round_safe(rho_teorica, 2),
        "rhoReal": round_safe(rho_real, 2),
        "rendimientoRelativo": round_safe(ry, 4),
        "aireGravimetricoPct": round_safe(aire_grav_pct, 2),
        "correction": correction,
    }
    return make_result(True, data, errors, warnings)


def recalcular_reologia(params: dict[str, Any]) -> dict[str, Any]:
    """Re-escala a 1 m³ la fórmula ajustada en pastón piloto y actualiza Ry y aire gravimétrico."""
    errors: list[str] = []
    warnings: list[str] = []

    raw_vol = params.get("pilotVolumeL")
    if raw_vol is None:
        raw_vol = params.get("batchVolumeL")
    if raw_vol is None or (isinstance(raw_vol, str) and raw_vol.strip() == ""):
        errors.append("Debe informar el volumen del pastón piloto (pilotVolumeL).")
        vol_paston_l = None
    else:
        vol_paston_l = require_in_range(
            raw_vol, "Volumen del pastón piloto (pilotVolumeL)", 1.0, 50000.0, errors
        )

    cement_1m3 = require_in_range(params.get("cementBaseM3", 350.0), "Cemento base (kg/m³)", 50.0, 1000.0, errors)
    sand_1m3 = require_non_negative(params.get("sandDryWeight", 800.0), "Arena seca (kg/m³)", errors)
    gravilla_1m3 = require_non_negative(params.get("gravillaDryWeight", 300.0), "Gravilla seca (kg/m³)", errors)
    grava_1m3 = require_non_negative(params.get("gravaDryWeight", 700.0), "Grava seca (kg/m³)", errors)
    grava2_1m3 = require_non_negative(params.get("grava2DryWeight", 0.0), "Grava 2 seca (kg/m³)", errors)
    water_1m3 = require_in_range(params.get("waterTargetM3", 185.0), "Agua objetivo (L/m³)", 60.0, 380.0, errors)

    delta_w = require_non_negative(params.get("deltaW", 0.0), "Agua añadida (deltaW)", errors)
    delta_c = require_non_negative(params.get("deltaC", 0.0), "Cemento añadido (deltaC)", errors)
    delta_sand = require_non_negative(params.get("deltaSand", 0.0), "Arena añadida (deltaSand)", errors)
    air_design_pct = require_in_range(params.get("airPct", 1.5), "Aire de diseño (%)", 0.0, 24.9, errors)

    if (
        not errors
        and vol_paston_l is not None
        and cement_1m3 is not None
        and water_1m3 is not None
        and delta_w is not None
        and delta_c is not None
        and delta_sand is not None
    ):
        wc_base = water_1m3 / cement_1m3
        if wc_base < 0.15 or wc_base > 1.50:
            errors.append("La relación a/c base (waterTargetM3 / cementBaseM3) debe estar entre 0.15 y 1.50.")
        if delta_w > 0.50 * vol_paston_l:
            errors.append("deltaW desproporcionado: no puede superar el 50 % del volumen del pastón piloto.")
        if delta_c > 1.50 * vol_paston_l:
            errors.append("deltaC desproporcionado: supera el límite físico para el pastón piloto.")
        if delta_sand > 2.50 * vol_paston_l:
            errors.append("deltaSand desproporcionado: supera el límite físico para el pastón piloto.")

    if (
        errors
        or vol_paston_l is None
        or cement_1m3 is None
        or sand_1m3 is None
        or gravilla_1m3 is None
        or grava_1m3 is None
        or grava2_1m3 is None
        or water_1m3 is None
        or delta_w is None
        or delta_c is None
        or delta_sand is None
        or air_design_pct is None
    ):
        return make_result(False, None, errors or ["Parámetros inválidos para recalcular reología."], warnings)

    rho_teorica_init = cement_1m3 + sand_1m3 + gravilla_1m3 + grava_1m3 + grava2_1m3 + water_1m3
    density_real = rho_teorica_init
    if params.get("densityReal") is not None and not (isinstance(params.get("densityReal"), str) and str(params.get("densityReal")).strip() == ""):
        dr_req = require_in_range(
            params.get("densityReal"), "Densidad real medida (densityReal)", 500.0, 4500.0, errors
        )
        if errors or dr_req is None:
            return make_result(False, None, errors or ["Densidad real medida (densityReal) inválida."], warnings)
        density_real = dr_req

    vol_paston = vol_paston_l / 1000.0
    c_final = cement_1m3 * vol_paston + delta_c
    sand_final = sand_1m3 * vol_paston + delta_sand
    gravilla_final = gravilla_1m3 * vol_paston
    grava_final = grava_1m3 * vol_paston
    grava2_final = grava2_1m3 * vol_paston
    water_final = water_1m3 * vol_paston + delta_w

    m_total = c_final + sand_final + gravilla_final + grava_final + grava2_final + water_final
    v_real = m_total / density_real
    if v_real <= 1e-6:
        return make_result(False, None, ["El volumen real calculado resultó inválido (<= 0)."], warnings)

    scale_factor = 1.0 / v_real
    ry = v_real / vol_paston
    aire_grav_pct = _compute_air_gravimetric_pct(rho_teorica_init, density_real, air_design_pct, warnings)

    c_m3 = c_final * scale_factor
    w_m3 = water_final * scale_factor
    wc_final = w_m3 / c_m3 if c_m3 > 0 else 0.0
    if wc_final < 0.15 or wc_final > 1.50:
        return make_result(
            False,
            None,
            ["La relación a/c final tras la corrección queda fuera del rango físico [0.15, 1.50]."],
            warnings,
        )

    data = {
        "cementBaseM3": round_safe(c_m3, 3),
        "sandDryWeight": round_safe(sand_final * scale_factor, 3),
        "gravillaDryWeight": round_safe(gravilla_final * scale_factor, 3),
        "gravaDryWeight": round_safe(grava_final * scale_factor, 3),
        "grava2DryWeight": round_safe(grava2_final * scale_factor, 3),
        "waterTargetM3": round_safe(w_m3, 3),
        "wcFinal": round_safe(wc_final, 4),
        "realVolumeProducedL": round_safe(v_real * 1000.0, 2),
        "pilotVolumeL": round_safe(vol_paston_l, 2),
        "rendimientoRelativo": round_safe(ry, 4),
        "aireGravimetricoPct": round_safe(aire_grav_pct, 2),
        "rhoTeorica": round_safe(rho_teorica_init, 2),
        "rhoReal": round_safe(density_real, 2),
    }
    return make_result(True, data, errors, warnings)
