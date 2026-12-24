"""
Evaluación mecánica y geométrica de áridos:
- Arena: Sanidad en sulfatos (IRAM 1525) y Resistencia en Mortero (IRAM 1512 / 1622).
- Áridos Gruesos: Desgaste de Los Ángeles (LA), Índice de Lajas (I_lajas) y Coeficiente de Forma (C_f).
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import make_result, require_non_negative, require_positive, round_safe, to_finite_float


def _pick_first(payload: dict[str, Any], *keys: str) -> Any:
    for k in keys:
        if k in payload and payload[k] is not None and payload[k] != "":
            return payload[k]
    return None


def evaluar_mecanica(payload: dict[str, Any]) -> dict[str, Any]:
    """Evalúa ensayos mecánicos y geométricos de arena o árido grueso."""
    data = payload or {}
    errors: list[str] = []
    warnings: list[str] = []

    tipo_arido = str(data.get("tipoArido") or "arena").strip().lower()

    # --- Arena: IRAM 1525 & IRAM 1512 / 1622 ---
    sanidad_loss = require_non_negative(
        _pick_first(data, "sandDurabilityLossPct", "sandDurabilityLoss", "perdidaSulfatosPct"),
        "Pérdida por desintegración en sulfatos (IRAM 1525)",
        errors,
    )
    if sanidad_loss is not None and sanidad_loss > 100.0:
        errors.append(f"La pérdida por desintegración ({sanidad_loss}%) no puede superar 100%.")

    mortar_ratio = require_positive(
        _pick_first(data, "sandMortarRatioPct", "sandMortarRatio", "relacionMorteroPct"),
        "Resistencia compresiva en mortero vs. patrón (IRAM 1512 / 1622)",
        errors,
    )

    sanidad_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if sanidad_loss is not None:
        if tipo_arido != "arena":
            warnings.append("El ensayo IRAM 1525 de esta sub-pestaña está orientado a arena.")
        if sanidad_loss > 10.0:
            sanidad_dictamen = {
                "estado": "rechazo",
                "mensaje": "No Apto (> 10.0% pérdida en Sulfato de Sodio, IRAM 1525).",
            }
            warnings.append(sanidad_dictamen["mensaje"])
        else:
            sanidad_dictamen = {"estado": "apto", "mensaje": "Apto (<= 10.0% pérdida, IRAM 1525)."}

    mortero_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if mortar_ratio is not None:
        if tipo_arido != "arena":
            warnings.append("El ensayo IRAM 1512 / 1622 aplica a árido fino (arena).")
        if mortar_ratio < 95.0:
            mortero_dictamen = {
                "estado": "rechazo",
                "mensaje": "No Apto (< 95.0% resistencia vs. patrón, IRAM 1512 / 1622).",
            }
            warnings.append(mortero_dictamen["mensaje"])
        else:
            mortero_dictamen = {"estado": "apto", "mensaje": "Apto (>= 95.0% resistencia, IRAM 1512 / 1622)."}

    # --- Gruesos: Los Ángeles ---
    la_ini = require_positive(_pick_first(data, "laInitialG", "laInitial", "laInicialG"), "Masa inicial Los Ángeles (M_ini)", errors)
    la_fin = require_non_negative(_pick_first(data, "laFinalG", "laFinal"), "Masa final Los Ángeles (M_fin)", errors)
    la_coef: Optional[float] = None
    if la_ini is not None or la_fin is not None:
        if la_ini is None or la_fin is None:
            errors.append("Para calcular Los Ángeles se requieren M_ini (> 0) y M_fin (>= 0).")
        elif la_fin > la_ini:
            errors.append(
                f"La masa retenida final ({la_fin} g) no puede superar la masa inicial ({la_ini} g) en Los Ángeles."
            )
        else:
            la_coef = ((la_ini - la_fin) / la_ini) * 100.0

    la_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if la_coef is not None:
        if la_coef > 40.0:
            la_dictamen = {
                "estado": "rechazo",
                "mensaje": "Árido no apto para hormigón estructural ordinario (LA > 40%).",
            }
            warnings.append(la_dictamen["mensaje"])
        elif la_coef > 25.0:
            la_dictamen = {
                "estado": "advertencia",
                "mensaje": "No apto para hormigones de alta resistencia (25% < LA <= 40%).",
            }
            warnings.append(la_dictamen["mensaje"])
        else:
            la_dictamen = {"estado": "apto", "mensaje": "Apto (LA <= 25%)."}

    # --- Gruesos: Índice de Lajas ---
    mallas_total = require_positive(
        _pick_first(data, "mallasTotalG", "mallasTotal"), "Masa total mallas de barras", errors
    )
    barras_pasa = require_non_negative(
        _pick_first(data, "barrasPasaG", "barrasPasa"), "Masa pasa barras", errors
    )
    i_lajas: Optional[float] = None
    if mallas_total is not None or barras_pasa is not None:
        if mallas_total is None or barras_pasa is None:
            errors.append("Para calcular Índice de Lajas se requieren masa total en mallas y masa que pasa barras.")
        elif barras_pasa > mallas_total:
            errors.append(
                f"La masa que pasa barras ({barras_pasa} g) no puede superar la masa total ({mallas_total} g)."
            )
        else:
            i_lajas = (barras_pasa / mallas_total) * 100.0

    lajas_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if i_lajas is not None:
        if i_lajas > 35.0:
            lajas_dictamen = {
                "estado": "rechazo",
                "mensaje": "Índice de lajas excesivo (> 35%): riesgo de pérdida de docilidad.",
            }
            warnings.append(lajas_dictamen["mensaje"])
        else:
            lajas_dictamen = {"estado": "apto", "mensaje": "Apto (I_lajas <= 35%)."}

    # --- Gruesos: Coeficiente de Forma (C_f = 6*V / (pi * sum(L_i^3))) ---
    v_granos = require_positive(_pick_first(data, "vGranosCm3", "vGranos"), "Volumen de granos (V_granos)", errors)
    sum_l3 = require_positive(_pick_first(data, "sumL3Cm3", "sumL3"), "Sumatoria L_i³", errors)

    longitudes_raw = data.get("longitudesMm")
    v_muestra_caliper = require_positive(
        _pick_first(data, "vMuestraCm3", "vMuestra"), "Volumen muestra calibre (V_muestra)", errors
    )
    caliper_avg_l_mm: Optional[float] = None

    if longitudes_raw is not None:
        if not isinstance(longitudes_raw, list) or len(longitudes_raw) == 0:
            errors.append("longitudesMm debe ser una lista no vacía de longitudes en mm.")
        else:
            longs_mm: list[float] = []
            for idx, raw_l in enumerate(longitudes_raw):
                val = to_finite_float(raw_l, None)
                if val is None or val <= 0:
                    errors.append(f"La longitud #{idx + 1} en longitudesMm debe ser mayor a 0 mm.")
                    break
                longs_mm.append(val)
            if len(longs_mm) == len(longitudes_raw):
                sum_l3_raw = sum((l_mm / 10.0) ** 3 for l_mm in longs_mm)
                caliper_avg_l_mm = sum(longs_mm) / len(longs_mm)
                if v_muestra_caliper is not None:
                    scale = 20.0 / len(longs_mm)
                    if v_granos is None:
                        v_granos = v_muestra_caliper * scale
                    if sum_l3 is None:
                        sum_l3 = sum_l3_raw * scale
                elif sum_l3 is None:
                    sum_l3 = sum_l3_raw

    cf: Optional[float] = None
    if v_granos is not None or sum_l3 is not None:
        if v_granos is None or sum_l3 is None:
            errors.append("Para calcular el Coeficiente de Forma C_f se requieren V_granos y sum(L_i³) positivos.")
        else:
            cf = (6.0 * v_granos) / (math.pi * sum_l3)

    forma_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if cf is not None:
        if cf >= 0.20:
            forma_dictamen = {
                "estado": "apto",
                "categoria": "excelente",
                "mensaje": "Forma cúbica / excelente (C_f >= 0.20): mínima fricción interna.",
            }
        elif cf >= 0.15:
            forma_dictamen = {
                "estado": "advertencia",
                "categoria": "aceptable",
                "mensaje": "Forma aceptable normativa (0.15 <= C_f < 0.20).",
            }
        else:
            forma_dictamen = {
                "estado": "rechazo",
                "categoria": "inadecuado",
                "mensaje": "Forma inadecuada / acicular (C_f < 0.15): excesiva fricción por partículas laminares.",
            }
            warnings.append(forma_dictamen["mensaje"])

    if errors:
        return make_result(False, None, errors, warnings)

    out = {
        "sandDurabilityLossPct": round_safe(sanidad_loss, 2),
        "sandMortarRatioPct": round_safe(mortar_ratio, 2),
        "sanidadDictamen": sanidad_dictamen,
        "morteroDictamen": mortero_dictamen,
        "laCoefPct": round_safe(la_coef, 2),
        "laDictamen": la_dictamen,
        "iLajasPct": round_safe(i_lajas, 2),
        "lajasDictamen": lajas_dictamen,
        "cf": round_safe(cf, 4),
        "vGranos20Cm3": round_safe(v_granos, 3),
        "sumL3Cm3": round_safe(sum_l3, 3),
        "caliperAvgLMm": round_safe(caliper_avg_l_mm, 2),
        "formaDictamen": forma_dictamen,
    }
    return make_result(True, out, [], warnings)
