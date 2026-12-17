"""
Módulo 1: Propiedades Físicas y Modelo Trifásico (IRAM / ASTM D7263 / ISO 17892).
Unidades internas: g, cm³, porcentaje (%) explícitamente tipado.
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import (
    GAMMA_WATER_G_CM3,
    is_positive_finite,
    make_result,
    round_safe,
    to_finite_float,
)


def calcular_propiedades_fisicas(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    errors: list[str] = []
    warnings: list[str] = []

    vt_cm3 = to_finite_float(safe.get("vtCm3"), None)
    geometria = "directo"

    diametro_cm = to_finite_float(safe.get("diametroCm"), None)
    altura_cm = to_finite_float(safe.get("alturaCm"), None)

    if vt_cm3 is None and (diametro_cm is not None or altura_cm is not None):
        geometria = "cilindro"
        if not is_positive_finite(diametro_cm) or not is_positive_finite(altura_cm):
            errors.append("Para probeta cilíndrica, diámetro (D) y altura (h) deben ser mayores que cero.")
        else:
            radio_cm = diametro_cm / 2.0
            vt_cm3 = math.pi * radio_cm * radio_cm * altura_cm
    elif vt_cm3 is None:
        errors.append("Debe especificar el volumen total (Vt) o las dimensiones del cilindro (D y h).")
    elif vt_cm3 <= 0:
        errors.append("El volumen total (Vt) debe ser mayor que cero.")

    ps_g = to_finite_float(safe.get("psG"), None)
    if ps_g is None or ps_g <= 0:
        errors.append("El peso de sólidos secos (Ps) debe ser mayor que cero.")

    gamma_s_input = to_finite_float(safe.get("gammaSGcm3"), None)
    vs_input = to_finite_float(safe.get("vsCm3"), None)

    if gamma_s_input is None and vs_input is None:
        errors.append("Debe informar la densidad de partículas (gamma_s) o el volumen de sólidos (Vs).")
    if gamma_s_input is not None and gamma_s_input <= 0:
        errors.append("La densidad real de partículas (gamma_s) debe ser mayor que cero.")
    if vs_input is not None and vs_input <= 0:
        errors.append("El volumen de sólidos (Vs) debe ser mayor que cero.")

    pt_input = to_finite_float(safe.get("ptG"), None)
    humedad_input_pct = to_finite_float(safe.get("humedadPct"), None)

    if pt_input is not None and pt_input <= 0:
        errors.append("El peso total (Pt) debe ser mayor que cero.")
    if humedad_input_pct is not None and humedad_input_pct < 0:
        errors.append("La humedad (w) no puede ser negativa.")

    if errors:
        return make_result(False, None, errors, warnings)

    assert vt_cm3 is not None and ps_g is not None

    if gamma_s_input is not None:
        gamma_s_gcm3 = gamma_s_input
        vs_cm3 = ps_g / gamma_s_gcm3
    else:
        assert vs_input is not None
        vs_cm3 = vs_input
        gamma_s_gcm3 = ps_g / vs_cm3

    if gamma_s_gcm3 < 1.0 or gamma_s_gcm3 > 5.5:
        return make_result(
            False,
            None,
            [
                f"La densidad real de partículas (gamma_s = {round_safe(gamma_s_gcm3, 3)} g/cm³) debe estar en el rango físico [1.0, 5.5] g/cm³."
            ],
            warnings,
        )

    # Validación física: Vt >= Vs > 0
    if vs_cm3 > vt_cm3 + 1e-6:
        return make_result(
            False,
            None,
            [
                f"Inconsistencia física: el volumen de sólidos ({round_safe(vs_cm3, 2)} cm³) supera al volumen total ({round_safe(vt_cm3, 2)} cm³)."
            ],
            warnings,
        )

    pt_g = ps_g
    pw_g = 0.0
    humedad_informada = False

    if pt_input is not None:
        if pt_input < ps_g - 1e-6:
            return make_result(
                False,
                None,
                [
                    f"Inconsistencia física: el peso total Pt ({round_safe(pt_input, 2)} g) no puede ser menor que el peso seco Ps ({round_safe(ps_g, 2)} g)."
                ],
                warnings,
            )
        pt_g = pt_input
        pw_g = max(0.0, pt_g - ps_g)
        humedad_informada = True
    elif humedad_input_pct is not None:
        pw_g = ps_g * (humedad_input_pct / 100.0)
        pt_g = ps_g + pw_g
        humedad_informada = True

    vp_cm3 = max(0.0, vt_cm3 - vs_cm3)
    vw_cm3 = pw_g / GAMMA_WATER_G_CM3

    # Validación física: Sr <= 100%
    if vw_cm3 > vp_cm3 + 1e-4:
        sr_exceso = round_safe((vw_cm3 / vp_cm3) * 100.0, 1) if vp_cm3 > 0 else 999.0
        msg = (
            f"Error físico: el grado de saturación calculado ({sr_exceso}%) supera el 100% (Vw = {round_safe(vw_cm3, 2)} cm³ > Vp = {round_safe(vp_cm3, 2)} cm³)."
            if vp_cm3 > 0
            else "Error físico: existe volumen de agua cuando el volumen de poros es nulo (Sr > 100%)."
        )
        return make_result(False, None, [msg], warnings)

    vg_cm3 = max(0.0, vp_cm3 - vw_cm3)
    gamma_d_gcm3 = ps_g / vt_cm3
    gamma_nat_gcm3 = pt_g / vt_cm3
    gamma_sum_gcm3 = (ps_g - vs_cm3 * GAMMA_WATER_G_CM3) / vt_cm3

    n_decimal = vp_cm3 / vt_cm3
    n_pct = n_decimal * 100.0
    if gamma_d_gcm3 < 0.05 or n_pct >= 99.0:
        return make_result(
            False,
            None,
            [
                f"Relación masa/volumen fuera de rango físico (gamma_d = {round_safe(gamma_d_gcm3, 4)} g/cm³, n = {round_safe(n_pct, 2)}%)."
            ],
            warnings,
        )
    e_decimal = vp_cm3 / vs_cm3
    e_pct = e_decimal * 100.0
    w_decimal = pw_g / ps_g
    w_pct = w_decimal * 100.0

    sr_decimal = min(1.0, vw_cm3 / vp_cm3) if vp_cm3 > 0 else 0.0
    sr_pct = sr_decimal * 100.0

    # Alertas no bloqueantes de rangos típicos (Sección 1.3)
    if gamma_s_gcm3 < 2.65 or gamma_s_gcm3 > 2.90:
        warnings.append(
            f"gamma_s ({round_safe(gamma_s_gcm3, 2)} g/cm³) fuera del rango típico mineral (2.65 – 2.90 g/cm³)."
        )
    if gamma_d_gcm3 < 0.60:
        warnings.append(f"gamma_d ({round_safe(gamma_d_gcm3, 2)} g/cm³) extremadamente baja (< 0.60 g/cm³).")
    elif 0.60 <= gamma_d_gcm3 <= 1.20:
        warnings.append(
            f"gamma_d ({round_safe(gamma_d_gcm3, 2)} g/cm³) en rango compatible con suelos volcánicos o eólicos (0.60 – 1.20 g/cm³)."
        )
    elif gamma_d_gcm3 < 1.30 or gamma_d_gcm3 > 1.90:
        warnings.append(
            f"gamma_d ({round_safe(gamma_d_gcm3, 2)} g/cm³) fuera del rango habitual de suelos comunes (1.30 – 1.90 g/cm³)."
        )

    if humedad_informada and (gamma_nat_gcm3 < 1.50 or gamma_nat_gcm3 > 2.10):
        warnings.append(
            f"gamma_nat ({round_safe(gamma_nat_gcm3, 2)} g/cm³) fuera del rango típico (1.50 – 2.10 g/cm³)."
        )

    if n_pct > 89.0:
        warnings.append(
            f"Porosidad muy elevada ({round_safe(n_pct, 1)}% > 89%): posible arcilla recién sedimentada o suelo orgánico."
        )
    elif n_pct < 30.0:
        warnings.append(f"Porosidad baja ({round_safe(n_pct, 1)}% < 30%): suelo muy denso o bien graduado.")

    if e_decimal < 0.30 or e_decimal > 1.30:
        warnings.append(
            f"Índice de poros muy alto ({round_safe(e_decimal, 3)} > 3.0): compatible con suelos muy flojos u orgánicos."
            if e_decimal > 3.0
            else f"Índice de poros ({round_safe(e_decimal, 3)}) fuera del rango común (0.30 – 1.30)."
        )

    if humedad_informada and w_pct > 70.0:
        warnings.append(f"Humedad elevada ({round_safe(w_pct, 1)}% > 70%): compatible con arcillas blandas o expansivas.")

    return make_result(
        True,
        {
            "geometria": geometria,
            "vtCm3": round_safe(vt_cm3, 4),
            "vsCm3": round_safe(vs_cm3, 4),
            "vpCm3": round_safe(vp_cm3, 4),
            "vwCm3": round_safe(vw_cm3, 4),
            "vgCm3": round_safe(vg_cm3, 4),
            "psG": round_safe(ps_g, 4),
            "pwG": round_safe(pw_g, 4),
            "ptG": round_safe(pt_g, 4),
            "gammaSGcm3": round_safe(gamma_s_gcm3, 4),
            "gammaDGcm3": round_safe(gamma_d_gcm3, 4),
            "gammaNatGcm3": round_safe(gamma_nat_gcm3, 4),
            "gammaSumGcm3": round_safe(gamma_sum_gcm3, 4),
            "nDecimal": round_safe(n_decimal, 6),
            "nPct": round_safe(n_pct, 2),
            "eDecimal": round_safe(e_decimal, 6),
            "ePct": round_safe(e_pct, 2),
            "wDecimal": round_safe(w_decimal, 6),
            "wPct": round_safe(w_pct, 2),
            "srDecimal": round_safe(sr_decimal, 6),
            "srPct": round_safe(sr_pct, 2),
            "humedadInformada": humedad_informada,
        },
        [],
        warnings,
    )
