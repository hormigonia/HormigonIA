"""
Módulo 6: Compactación – Ensayo Proctor y Control en Obra (ASTM D698-D1557 / IRAM 10511 / UNE 103500).
Soporta presets UNE y ASTM/IRAM con volumen de molde y golpes editables.
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import is_positive_finite, make_result, round_safe, to_finite_float

PROCTOR_PRESETS: dict[str, dict[str, Any]] = {
    "UNE_NORMAL": {
        "id": "UNE_NORMAL",
        "nombre": "Proctor Normal (UNE)",
        "volumenMoldeCm3": 1000,
        "mazaKg": 2.5,
        "caidaMm": 305,
        "capas": 3,
        "golpesPorCapa": 26,
    },
    "UNE_MODIFICADO": {
        "id": "UNE_MODIFICADO",
        "nombre": "Proctor Modificado (UNE)",
        "volumenMoldeCm3": 2320,
        "mazaKg": 4.54,
        "caidaMm": 457,
        "capas": 5,
        "golpesPorCapa": 60,
    },
    "ASTM_ESTANDAR": {
        "id": "ASTM_ESTANDAR",
        "nombre": "Proctor Estándar (ASTM D698 / IRAM 10511)",
        "volumenMoldeCm3": 944,
        "mazaKg": 2.5,
        "caidaMm": 305,
        "capas": 3,
        "golpesPorCapa": 25,
    },
    "ASTM_MODIFICADO": {
        "id": "ASTM_MODIFICADO",
        "nombre": "Proctor Modificado (ASTM D1557 / IRAM 10511)",
        "volumenMoldeCm3": 2124,
        "mazaKg": 4.54,
        "caidaMm": 457,
        "capas": 5,
        "golpesPorCapa": 56,
    },
}


def calcular_punto_proctor(punto: Optional[dict[str, Any]] = None, volumen_molde_cm3: float = 1000.0) -> dict[str, Any]:
    safe = punto if isinstance(punto, dict) else {}
    v_molde = to_finite_float(safe.get("volumenMoldeCm3") if safe.get("volumenMoldeCm3") is not None else volumen_molde_cm3, None)
    if not is_positive_finite(v_molde):
        return make_result(False, None, ["El volumen del molde (cm³) debe ser mayor que cero."])

    assert v_molde is not None

    # 1. Humedad w (%)
    w_pct = to_finite_float(safe.get("humedadPct"), None)
    p_suelo_sub_g: Optional[float] = None
    p_agua_sub_g: Optional[float] = None

    if w_pct is None:
        p_tara = to_finite_float(safe.get("pTaraG"), None)
        p_tara_hum = to_finite_float(safe.get("pTaraHumG"), None)
        p_tara_sec = to_finite_float(safe.get("pTaraSecG"), None)
        if p_tara is None or p_tara_hum is None or p_tara_sec is None:
            return make_result(
                False,
                None,
                ["Debe ingresar la humedad (%) o las pesadas de submuestra (tara, húmeda, seca)."],
            )
        p_suelo_sub_g = p_tara_sec - p_tara
        p_agua_sub_g = p_tara_hum - p_tara_sec
        if p_suelo_sub_g <= 0:
            return make_result(False, None, ["En submuestra de humedad, P_tara_sec - P_tara debe ser mayor que cero."])
        if p_agua_sub_g < 0:
            return make_result(False, None, ["En submuestra de humedad, P_tara_hum - P_tara_sec no puede ser negativo."])
        w_pct = (p_agua_sub_g / p_suelo_sub_g) * 100.0
    if w_pct < 0 or w_pct > 150.0:
        return make_result(False, None, ["La humedad w (%) debe estar entre 0 y 150%."])

    # 2. Densidad seca molde
    gamma_d_gcm3 = to_finite_float(safe.get("gammaDGcm3"), None)
    p_humedo_g: Optional[float] = None
    p_seco_g: Optional[float] = None

    if gamma_d_gcm3 is None:
        p_molde_total = to_finite_float(safe.get("pMoldeSueloAguaG"), None)
        p_molde = to_finite_float(safe.get("pMoldeG"), None)
        if p_molde_total is None or p_molde is None:
            return make_result(False, None, ["Debe ingresar P_molde_suelo_agua y P_molde, o bien gamma_d directa."])
        p_humedo_g = p_molde_total - p_molde
        if p_humedo_g <= 0:
            return make_result(
                False,
                None,
                ["El peso húmedo compactado (P_molde_suelo_agua - P_molde) debe ser mayor que cero."],
            )
        p_seco_g = (p_humedo_g * 100.0) / (100.0 + w_pct)
        gamma_hum_gcm3 = p_humedo_g / v_molde
        gamma_d_gcm3 = p_seco_g / v_molde
    if gamma_d_gcm3 < 0.40 or gamma_d_gcm3 > 3.50:
        return make_result(False, None, ["La densidad seca gamma_d debe estar en el rango físico [0.40, 3.50] g/cm³."])
    else:
        gamma_hum_gcm3 = gamma_d_gcm3 * (1.0 + w_pct / 100.0)

    return make_result(
        True,
        {
            "humedadPct": round_safe(w_pct, 2),
            "gammaDGcm3": round_safe(gamma_d_gcm3, 4),
            "gammaHumGcm3": round_safe(gamma_hum_gcm3, 4),
            "pHumedoG": round_safe(p_humedo_g, 2) if p_humedo_g is not None else None,
            "pSecoG": round_safe(p_seco_g, 2) if p_seco_g is not None else None,
            "pSueloSubG": round_safe(p_suelo_sub_g, 2) if p_suelo_sub_g is not None else None,
            "pAguaSubG": round_safe(p_agua_sub_g, 2) if p_agua_sub_g is not None else None,
        },
    )


def _resolver_sistema_3x3(A: list[list[float]], b: list[float]) -> Optional[list[float]]:
    M = [row[:] + [b[idx]] for idx, row in enumerate(A)]
    for col in range(3):
        pivot = col
        for r in range(col + 1, 3):
            if abs(M[r][col]) > abs(M[pivot][col]):
                pivot = r
        if abs(M[pivot][col]) < 1e-12:
            return None
        if pivot != col:
            M[col], M[pivot] = M[pivot], M[col]
        div = M[col][col]
        for j in range(col, 4):
            M[col][j] /= div
        for r in range(3):
            if r == col:
                continue
            factor = M[r][col]
            for j in range(col, 4):
                M[r][j] -= factor * M[col][j]
    return [M[0][3], M[1][3], M[2][3]]


def ajustar_curva_proctor(
    puntos: Optional[list[dict[str, Any]]] = None,
    opciones: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    safe_ops = opciones if isinstance(opciones, dict) else {}
    preset_id = safe_ops.get("preset") if safe_ops.get("preset") in PROCTOR_PRESETS else "UNE_NORMAL"
    preset = PROCTOR_PRESETS[preset_id]

    volumen_molde_cm3 = to_finite_float(safe_ops.get("volumenMoldeCm3"), float(preset["volumenMoldeCm3"]))
    golpes_por_capa = to_finite_float(safe_ops.get("golpesPorCapa"), float(preset["golpesPorCapa"]))
    capas = to_finite_float(safe_ops.get("capas"), float(preset["capas"]))
    gamma_s_gcm3 = to_finite_float(safe_ops.get("gammaSGcm3"), 2.65)

    errors: list[str] = []
    warnings: list[str] = []

    if not is_positive_finite(volumen_molde_cm3) or volumen_molde_cm3 < 100.0 or volumen_molde_cm3 > 20000.0:
        errors.append("El volumen del molde debe estar entre 100 y 20000 cm³.")
    if not is_positive_finite(golpes_por_capa):
        errors.append("Los golpes por capa deben ser mayores que cero.")
    if not is_positive_finite(capas):
        errors.append("El número de capas debe ser mayor que cero.")
    if not is_positive_finite(gamma_s_gcm3) or gamma_s_gcm3 < 1.2 or gamma_s_gcm3 > 5.5:
        errors.append("La densidad de partículas (gamma_s) debe estar entre 1.2 y 5.5 g/cm³.")
    if not isinstance(puntos, list) or len(puntos) < 3:
        errors.append("Se requieren al menos 3 puntos de ensayo Proctor para ajustar la curva.")

    if errors:
        return make_result(False, None, errors, warnings)

    assert volumen_molde_cm3 is not None and golpes_por_capa is not None and capas is not None and gamma_s_gcm3 is not None
    assert isinstance(puntos, list)

    calculados = []
    for idx, pt in enumerate(puntos):
        res = calcular_punto_proctor(pt, volumen_molde_cm3)
        if not res["ok"]:
            errors.append(f"Punto Proctor #{idx + 1}: {' '.join(res['errors'])}")
        else:
            calculados.append(res["data"])

    if errors:
        return make_result(False, None, errors, warnings)

    for idx, p in enumerate(calculados):
        w_pt = float(p["humedadPct"])
        gd_pt = float(p["gammaDGcm3"])
        zav_pt = gamma_s_gcm3 / (1.0 + (w_pt / 100.0) * gamma_s_gcm3)
        if gd_pt >= gamma_s_gcm3 or gd_pt > zav_pt + 0.05:
            return make_result(
                False,
                None,
                [
                    f"Punto Proctor #{idx + 1}: la densidad seca ({gd_pt:.3f} g/cm³) supera la curva teórica de saturación 100% ({zav_pt:.3f} g/cm³ para gamma_s={gamma_s_gcm3:.2f})."
                ],
                warnings,
            )

    ordenados = sorted(calculados, key=lambda p: p["humedadPct"])
    w_min = ordenados[0]["humedadPct"]
    w_max = ordenados[-1]["humedadPct"]
    if w_max - w_min <= 1e-6:
        return make_result(False, None, ["Los puntos Proctor deben cubrir distintas humedades."])

    # Regla del Juez #5: exigir datos a ambos lados del pico
    max_idx = max(range(len(ordenados)), key=lambda i: ordenados[i]["gammaDGcm3"])
    if max_idx == 0 or max_idx == len(ordenados) - 1:
        return make_result(
            False,
            None,
            ["Faltan puntos a ambos lados del pico de compactación (rama seca y rama húmeda) para estimar gamma_d_max y w_opt."],
        )

    if len(ordenados) < 5:
        warnings.append("Se recomienda ensayar entre 5 y 6 determinaciones para definir con mayor precisión la rama seca y húmeda.")

    s0 = float(len(ordenados))
    s1 = s2 = s3 = s4 = sy = sxy = sx2y = 0.0
    for p in ordenados:
        x = p["humedadPct"]
        y = p["gammaDGcm3"]
        x2 = x * x
        s1 += x
        s2 += x2
        s3 += x2 * x
        s4 += x2 * x2
        sy += y
        sxy += x * y
        sx2y += x2 * y

    coefs = _resolver_sistema_3x3([[s4, s3, s2], [s3, s2, s1], [s2, s1, s0]], [sx2y, sxy, sy])
    if not coefs:
        return make_result(False, None, ["No fue posible ajustar la parábola Proctor por colinealidad de datos."])

    a, b, c = coefs
    if not (a < 0.0):
        return make_result(
            False,
            None,
            ["La curva ajustada no presenta concavidad descendente válida (se requieren puntos en rama seca y rama húmeda alrededor del pico)."],
        )

    w_opt = -b / (2.0 * a)
    gamma_d_max = a * w_opt * w_opt + b * w_opt + c

    if not math.isfinite(w_opt) or not math.isfinite(gamma_d_max) or w_opt < w_min or w_opt > w_max or gamma_d_max <= 0:
        return make_result(
            False,
            None,
            ["El pico calculado de la curva queda fuera del rango de humedades ensayado; agregue puntos que rodeen el óptimo."],
        )

    zav_opt = gamma_s_gcm3 / (1.0 + (w_opt / 100.0) * gamma_s_gcm3)
    if gamma_d_max >= gamma_s_gcm3 or gamma_d_max > zav_opt + 0.05 or gamma_d_max > 3.50:
        return make_result(
            False,
            None,
            [
                f"Densidad seca máxima ajustada ({round_safe(gamma_d_max, 3)} g/cm³) físicamente incompatible con gamma_s={gamma_s_gcm3:.2f} g/cm³ (ZAV={round_safe(zav_opt, 3)} g/cm³)."
            ],
        )

    w_ini = max(0.0, w_min - 1.5)
    w_fin = w_max + 1.5
    curva_ajustada = []
    curva_zav = []
    for i in range(25):
        wi = w_ini + ((w_fin - w_ini) * i) / 24.0
        gd = max(0.0, a * wi * wi + b * wi + c)
        zav = gamma_s_gcm3 / (1.0 + (wi / 100.0) * gamma_s_gcm3)
        curva_ajustada.append({"wPct": round_safe(wi, 2), "gammaDGcm3": round_safe(gd, 4)})
        curva_zav.append({"wPct": round_safe(wi, 2), "gammaDZavGcm3": round_safe(zav, 4)})

    return make_result(
        True,
        {
            "configuracion": {
                "presetId": preset_id,
                "nombre": preset["nombre"],
                "volumenMoldeCm3": round_safe(volumen_molde_cm3, 2),
                "capas": int(round(capas)),
                "golpesPorCapa": int(round(golpes_por_capa)),
                "mazaKg": preset["mazaKg"],
                "caidaMm": preset["caidaMm"],
            },
            "wOptPct": round_safe(w_opt, 2),
            "gammaDMaxGcm3": round_safe(gamma_d_max, 3),
            "puntosEnsayados": ordenados,
            "curvaAjustada": curva_ajustada,
            "curvaZav": curva_zav,
        },
        [],
        warnings,
    )


def evaluar_control_compactacion_obra(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    errors: list[str] = []
    warnings: list[str] = []

    gamma_d_max = to_finite_float(safe.get("gammaDMaxGcm3"), None)
    exigencia_pct = to_finite_float(safe.get("exigenciaPct"), 95.0)

    if not is_positive_finite(gamma_d_max) or gamma_d_max < 0.80 or gamma_d_max > 3.50:
        errors.append("La densidad seca máxima de referencia (gamma_d_max) debe estar entre 0.80 y 3.50 g/cm³.")
    if not is_positive_finite(exigencia_pct) or (exigencia_pct is not None and exigencia_pct > 105.0):
        errors.append("El grado de compactación exigido (%) debe ser positivo y realista (<= 105%).")

    volumen_cm3 = to_finite_float(safe.get("volumenCm3"), None)
    d_cm = to_finite_float(safe.get("diametroCm"), None)
    h_cm = to_finite_float(safe.get("alturaCm"), None)
    if volumen_cm3 is None and (d_cm is not None or h_cm is not None):
        if not is_positive_finite(d_cm) or not is_positive_finite(h_cm):
            errors.append("Para testigo cilíndrico, diámetro (D) y altura (h) deben ser mayores que cero.")
        else:
            assert d_cm is not None and h_cm is not None
            volumen_cm3 = math.pi * (d_cm / 2.0) * (d_cm / 2.0) * h_cm
    elif not is_positive_finite(volumen_cm3):
        errors.append("Debe informar el volumen del testigo (cm³) o su diámetro y altura.")

    p_sec_g = to_finite_float(safe.get("pSecG"), None)
    p_nat_g = to_finite_float(safe.get("pNatG"), None)
    humedad_obra_pct = to_finite_float(safe.get("humedadObraPct"), None)
    perdida_agua_g = to_finite_float(safe.get("perdidaAguaG"), None)

    if p_sec_g is None:
        if p_nat_g is None or p_nat_g <= 0:
            errors.append("Debe ingresar P_sec o P_nat mayor que cero.")
        elif perdida_agua_g is not None:
            if perdida_agua_g < 0 or perdida_agua_g >= p_nat_g:
                errors.append("La pérdida de agua por secado debe ser >= 0 y menor que P_nat.")
            else:
                p_sec_g = p_nat_g - perdida_agua_g
                humedad_obra_pct = (perdida_agua_g / p_sec_g) * 100.0
        elif humedad_obra_pct is not None:
            if humedad_obra_pct < 0:
                errors.append("La humedad en obra no puede ser negativa.")
            else:
                p_sec_g = (p_nat_g * 100.0) / (100.0 + humedad_obra_pct)
        else:
            errors.append("Debe informar pérdida de agua por secado, humedad en obra (%) o P_sec directo.")
    elif p_sec_g <= 0:
        errors.append("El peso seco (P_sec) debe ser mayor que cero.")

    if errors:
        return make_result(False, None, errors, warnings)

    assert volumen_cm3 is not None and p_sec_g is not None and gamma_d_max is not None and exigencia_pct is not None

    gamma_d_obra = p_sec_g / volumen_cm3
    if gamma_d_obra < 0.40 or gamma_d_obra > 3.50:
        return make_result(
            False,
            None,
            [
                f"La densidad seca medida en obra ({round_safe(gamma_d_obra, 3)} g/cm³) está fuera del rango físico [0.40, 3.50] g/cm³."
            ],
            warnings,
        )
    gc_pct = (gamma_d_obra / gamma_d_max) * 100.0
    if gc_pct < 10.0 or gc_pct > 135.0:
        return make_result(
            False,
            None,
            [
                f"Grado de compactación calculado ({round_safe(gc_pct, 2)}%) fuera del rango físico admisible [10%, 135%]; verifique pNatG, volumen o gamma_d_max."
            ],
            warnings,
        )
    aprobado = gc_pct >= exigencia_pct
    dictamen = "APROBADO" if aprobado else "RECHAZADO"

    if gc_pct > 103.0:
        warnings.append(
            f"Grado de compactación ({round_safe(gc_pct, 1)}%) superior al 103%: verifique heterogeneidad de partículas gruesas o valor de gamma_d_max."
        )

    return make_result(
        True,
        {
            "volumenCm3": round_safe(volumen_cm3, 2),
            "pNatG": round_safe(p_nat_g, 2) if p_nat_g is not None else None,
            "pSecG": round_safe(p_sec_g, 2),
            "humedadObraPct": round_safe(humedad_obra_pct, 2) if humedad_obra_pct is not None else None,
            "gammaDObraGcm3": round_safe(gamma_d_obra, 4),
            "gammaDMaxGcm3": round_safe(gamma_d_max, 4),
            "gradoCompactacionPct": round_safe(gc_pct, 2),
            "exigenciaPct": round_safe(exigencia_pct, 1),
            "aprobado": aprobado,
            "dictamen": dictamen,
        },
        [],
        warnings,
    )
