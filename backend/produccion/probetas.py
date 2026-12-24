"""
Motor puro de Control de Probetas Cilíndricas (100x200 / 150x300 mm)
y Conformidad Estadística de Lote:
- CIRSOC 201 / IRAM 1546 (recorrido <= 15% / 17%, Modos 1 y 2)
- Código Estructural 2021 / UNE-EN 12390-3 (recorrido <= 13% / 20%, Caso 3 K_N*x1 y Control 100%)
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import make_result, require_in_range, require_positive, round_safe

MOLDE_DIMENSIONS_MM: dict[str, tuple[float, float]] = {
    "100x200": (100.0, 200.0),
    "150x300": (150.0, 300.0),
}

# Factor de corrección por esbeltez h/d (IRAM 1546 / 1551 · ASTM C39 / C42 · UNE-EN 12390-3 / 12504-1)
SLENDERNESS_POINTS: list[tuple[float, float]] = [
    (1.00, 0.87),
    (1.25, 0.93),
    (1.50, 0.96),
    (1.75, 0.98),
    (2.00, 1.00),
]

# Tabla K_N para Control Estadístico Caso 3 (Código Estructural 2021)
CODE_21_KN_TABLE: dict[int, float] = {
    2: 0.85,
    3: 0.88,
    4: 0.91,
    5: 0.93,
    6: 0.94,
    7: 0.95,
    8: 0.96,
}


def slenderness_factor(diameter_mm: float, height_mm: float, warnings: list[str], errors: list[str]) -> float:
    ratio = height_mm / diameter_mm
    if ratio < 1.0:
        errors.append(
            f"Relación de esbeltez h/d = {ratio:.2f} (< 1.00) fuera del rango normativo para probetas cilíndricas."
        )
        return 1.0
    if ratio >= 1.80 and ratio <= 2.20:
        return 1.0
    if ratio > 2.20:
        warnings.append(
            f"Relación de esbeltez h/d = {ratio:.2f} > 2.20; verificar geometría de refrentado (se adopta factor 1.00)."
        )
        return 1.0

    for idx in range(len(SLENDERNESS_POINTS) - 1):
        r0, f0 = SLENDERNESS_POINTS[idx]
        r1, f1 = SLENDERNESS_POINTS[idx + 1]
        if r0 <= ratio <= r1:
            t = (ratio - r0) / (r1 - r0)
            return f0 + t * (f1 - f0)
    return 1.0


def _resolve_kn(n_valid: int, kn_override: Optional[float]) -> float:
    if kn_override is not None:
        return kn_override
    if n_valid <= 2:
        return CODE_21_KN_TABLE[2]
    return CODE_21_KN_TABLE.get(n_valid, 0.97)


def _evaluate_batch_conformity(
    norma: str,
    modo: str,
    fc: float,
    valid_means: list[float],
    kn_override: Optional[float],
    warnings: list[str],
) -> dict[str, Any]:
    n_valid = len(valid_means)
    if n_valid == 0:
        warnings.append("No quedaron amasadas válidas tras el control de recorrido; lote no verificable.")
        return {
            "norma": norma,
            "modo": modo,
            "fc_especificada_mpa": round_safe(fc, 2),
            "amasadas_validas": 0,
            "conforme": False,
            "estado": "SIN_AMASADAS_VALIDAS",
            "media_global_mpa": None,
            "minimo_individual_mpa": None,
            "medias_moviles_3": [],
            "detalle": "Sin amasadas válidas para evaluar conformidad.",
        }

    media_global = sum(valid_means) / n_valid
    min_ind = min(valid_means)

    if norma == "CIRSOC_201":
        medias_moviles = [
            round_safe((valid_means[i] + valid_means[i + 1] + valid_means[i + 2]) / 3.0, 2) or 0.0
            for i in range(max(0, n_valid - 2))
        ]
        if modo == "MODO_2":
            req_moving = fc + 5.0
            req_ind = fc
        else:
            modo = "MODO_1"
            req_moving = fc
            req_ind = max(0.0, fc - 3.5) if fc <= 35.0 else max(0.0, fc - 0.10 * fc)

        ok_ind = min_ind >= req_ind
        if n_valid < 3:
            ok_moving = media_global >= req_moving
            warnings.append(
                f"Se evaluaron {n_valid} amasada(s) válida(s); CIRSOC 200-24 / 201-25 requiere al menos 3 amasadas para media móvil completa."
            )
        else:
            ok_moving = all(mm >= req_moving for mm in medias_moviles)

        conforme = ok_moving and ok_ind
        detalle = (
            f"CIRSOC 200-24 {modo}: mín. individual = {min_ind:.2f} MPa (req ≥ {req_ind:.2f} MPa); "
            + (
                f"mín. media móvil de 3 = {min(medias_moviles):.2f} MPa (req ≥ {req_moving:.2f} MPa)."
                if medias_moviles
                else f"media disponible = {media_global:.2f} MPa (req ≥ {req_moving:.2f} MPa)."
            )
        )
        return {
            "norma": norma,
            "modo": modo,
            "fc_especificada_mpa": round_safe(fc, 2),
            "amasadas_validas": n_valid,
            "conforme": conforme,
            "estado": "CONFORME" if conforme else "NO CONFORME",
            "media_global_mpa": round_safe(media_global, 2),
            "minimo_individual_mpa": round_safe(min_ind, 2),
            "requerido_media_movil_mpa": round_safe(req_moving, 2),
            "requerido_individual_mpa": round_safe(req_ind, 2),
            "medias_moviles_3": medias_moviles,
            "detalle": detalle,
        }

    # Perfil CODE_21_UNE
    sorted_vals = sorted(valid_means)
    if modo == "CONTROL_100":
        if n_valid <= 20:
            f_est = sorted_vals[0]
            orden_idx = 1
        else:
            orden_idx = max(1, math.floor(0.05 * n_valid))
            f_est = sorted_vals[orden_idx - 1]
        conforme = f_est >= fc
        return {
            "norma": norma,
            "modo": "CONTROL_100",
            "fc_especificada_mpa": round_safe(fc, 2),
            "amasadas_validas": n_valid,
            "conforme": conforme,
            "estado": "CONFORME" if conforme else "NO CONFORME",
            "media_global_mpa": round_safe(media_global, 2),
            "minimo_individual_mpa": round_safe(min_ind, 2),
            "f_est_mpa": round_safe(f_est, 2),
            "estadistico_orden": orden_idx,
            "detalle": f"CódE-21 Control 100%: f_est = {f_est:.2f} MPa vs fck = {fc:.2f} MPa.",
        }

    # ESTADISTICO_CASO_3 por defecto
    kn = _resolve_kn(n_valid, kn_override)
    if n_valid < 2:
        warnings.append("CódE-21 Caso 3 requiere al menos 2 amasadas válidas para control estadístico.")
    f_est = kn * min_ind
    conforme = (n_valid >= 2) and (f_est >= fc)
    return {
        "norma": norma,
        "modo": "ESTADISTICO_CASO_3",
        "fc_especificada_mpa": round_safe(fc, 2),
        "amasadas_validas": n_valid,
        "conforme": conforme,
        "estado": "CONFORME" if conforme else "NO CONFORME",
        "media_global_mpa": round_safe(media_global, 2),
        "minimo_individual_mpa": round_safe(min_ind, 2),
        "k_n": round_safe(kn, 3),
        "f_est_mpa": round_safe(f_est, 2),
        "detalle": f"CódE-21 Caso 3: K_N ({kn:.2f}) × x₁ ({min_ind:.2f}) = {f_est:.2f} MPa vs fck = {fc:.2f} MPa.",
    }


def evaluar_probetas_lote(params: dict[str, Any]) -> dict[str, Any]:
    """
    Calcula tensiones de rotura desde carga (kN) o tensión directa (MPa),
    aplica esbeltez h/d, controla recorrido por amasada y determina conformidad del lote.
    """
    errors: list[str] = []
    warnings: list[str] = []

    norma = str(params.get("norma") or "CIRSOC_201").strip().upper()
    if norma not in {"CIRSOC_201", "CODE_21_UNE"}:
        errors.append("La norma debe ser 'CIRSOC_201' o 'CODE_21_UNE'.")

    default_modo = "MODO_1" if norma == "CIRSOC_201" else "ESTADISTICO_CASO_3"
    modo = str(params.get("modo_control") or default_modo).strip().upper()
    allowed_modes = {"MODO_1", "MODO_2"} if norma == "CIRSOC_201" else {"ESTADISTICO_CASO_3", "CONTROL_100"}
    if modo not in allowed_modes:
        errors.append(
            f"El modo_control '{modo}' no corresponde a la norma {norma}. Permitidos: {', '.join(sorted(allowed_modes))}."
        )

    fc = require_in_range(params.get("fc_especificada_mpa"), "Resistencia especificada f'c / fck (MPa)", 5.0, 120.0, errors)
    if fc is None:
        errors.append("La resistencia especificada f'c / fck es obligatoria.")

    kn_override: Optional[float] = None
    if params.get("k_n_override") is not None:
        kn_override = require_in_range(params.get("k_n_override"), "Factor K_N", 0.50, 1.20, errors)

    amasadas_in = params.get("amasadas")
    if not isinstance(amasadas_in, list) or len(amasadas_in) == 0:
        errors.append("Debe enviar al menos una amasada con probetas.")

    if errors:
        return make_result(False, None, errors, warnings)

    assert fc is not None and isinstance(amasadas_in, list)

    amasadas_out: list[dict[str, Any]] = []
    valid_means: list[float] = []

    for idx_a, ama in enumerate(amasadas_in):
        if not isinstance(ama, dict):
            errors.append(f"La amasada #{idx_a + 1} debe ser un objeto.")
            continue
        id_ama = str(ama.get("id_amasada") or f"Amasada-{idx_a + 1}").strip()
        probetas_in = ama.get("probetas")
        if not isinstance(probetas_in, list) or len(probetas_in) == 0:
            errors.append(f"La amasada '{id_ama}' debe incluir al menos una probeta.")
            continue

        probetas_out: list[dict[str, Any]] = []
        tensiones_corr: list[float] = []

        for idx_p, prob in enumerate(probetas_in):
            if not isinstance(prob, dict):
                errors.append(f"La probeta #{idx_p + 1} de '{id_ama}' debe ser un objeto.")
                continue

            molde = str(prob.get("molde") or "150x300").strip().lower()
            if molde in MOLDE_DIMENSIONS_MM:
                d_mm, h_mm = MOLDE_DIMENSIONS_MM[molde]
                if prob.get("diametro_mm") is not None:
                    d_req = require_positive(prob.get("diametro_mm"), f"Diámetro probeta #{idx_p + 1}", errors)
                    if d_req is not None:
                        d_mm = d_req
                if prob.get("altura_mm") is not None:
                    h_req = require_positive(prob.get("altura_mm"), f"Altura probeta #{idx_p + 1}", errors)
                    if h_req is not None:
                        h_mm = h_req
            elif molde == "personalizado":
                d_req = require_in_range(prob.get("diametro_mm"), f"Diámetro probeta #{idx_p + 1}", 50.0, 300.0, errors)
                h_req = require_in_range(prob.get("altura_mm"), f"Altura probeta #{idx_p + 1}", 50.0, 600.0, errors)
                if d_req is None or h_req is None:
                    errors.append(f"La probeta personalizada #{idx_p + 1} de '{id_ama}' requiere diámetro y altura.")
                    continue
                d_mm, h_mm = d_req, h_req
            else:
                errors.append(f"Molde '{molde}' inválido en probeta #{idx_p + 1}. Usar '100x200', '150x300' o 'personalizado'.")
                continue

            carga_kn = prob.get("carga_kn")
            tension_directa = prob.get("tension_mpa")
            if carga_kn is None and tension_directa is None:
                errors.append(f"La probeta #{idx_p + 1} de '{id_ama}' requiere 'carga_kn' o 'tension_mpa'.")
                continue

            area_mm2 = math.pi * (d_mm ** 2) / 4.0
            if carga_kn is not None:
                carga_val = require_positive(carga_kn, f"Carga (kN) probeta #{idx_p + 1}", errors)
                if carga_val is None:
                    continue
                tension_bruta = (carga_val * 1000.0) / area_mm2
            else:
                t_val = require_positive(tension_directa, f"Tensión (MPa) probeta #{idx_p + 1}", errors)
                if t_val is None:
                    continue
                tension_bruta = t_val
                carga_val = (tension_bruta * area_mm2) / 1000.0

            factor_esb = slenderness_factor(d_mm, h_mm, warnings, errors)
            factor_tamano = 0.95 if (norma == "CIRSOC_201" and molde == "100x200") else 1.0
            tension_corr = tension_bruta * factor_esb * factor_tamano
            tensiones_corr.append(tension_corr)

            probetas_out.append(
                {
                    "index": idx_p + 1,
                    "molde": molde,
                    "diametro_mm": round_safe(d_mm, 1),
                    "altura_mm": round_safe(h_mm, 1),
                    "esbeltez": round_safe(h_mm / d_mm, 3),
                    "factor_esbeltez": round_safe(factor_esb, 4),
                    "factor_tamano": round_safe(factor_tamano, 4),
                    "area_mm2": round_safe(area_mm2, 2),
                    "carga_kn": round_safe(carga_val, 2),
                    "tension_bruta_mpa": round_safe(tension_bruta, 2),
                    "tension_corregida_mpa": round_safe(tension_corr, 2),
                }
            )

        if errors or not tensiones_corr:
            continue

        if norma == "CIRSOC_201" and any(p.get("molde") == "100x200" for p in probetas_out) and len(probetas_out) < 3:
            warnings.append(
                f"Amasada '{id_ama}': CIRSOC 200-24 art. 6.1.6.3 requiere mínimo 3 probetas de 10×20 cm (factor tamaño 0,95 aplicado)."
            )

        n_comp = len(tensiones_corr)
        media_ama = sum(tensiones_corr) / n_comp
        max_ama = max(tensiones_corr)
        min_ama = min(tensiones_corr)

        if n_comp >= 2 and media_ama > 0.0:
            recorrido_pct = ((max_ama - min_ama) / media_ama) * 100.0
            if norma == "CIRSOC_201":
                limite_recorrido = 15.0 if n_comp == 2 else 17.0
            else:
                limite_recorrido = 13.0 if n_comp == 2 else 20.0
            anulada = recorrido_pct > limite_recorrido
        else:
            recorrido_pct = 0.0
            limite_recorrido = 15.0 if norma == "CIRSOC_201" else 13.0
            anulada = False
            warnings.append(
                f"La amasada '{id_ama}' tiene una sola probeta; no se pudo verificar recorrido entre compañeras."
            )

        if anulada:
            warnings.append(
                f"Amasada '{id_ama}' ANULADA: recorrido entre compañeras ({recorrido_pct:.1f}%) supera el límite de {limite_recorrido:.1f}%."
            )
            estado_ama = "ANULADA_POR_RECORRIDO"
        else:
            estado_ama = "VALIDA"
            valid_means.append(media_ama)

        amasadas_out.append(
            {
                "id_amasada": id_ama,
                "edad_dias": int(ama.get("edad_dias") or 28),
                "probetas": probetas_out,
                "media_mpa": round_safe(media_ama, 2),
                "min_mpa": round_safe(min_ama, 2),
                "max_mpa": round_safe(max_ama, 2),
                "recorrido_pct": round_safe(recorrido_pct, 2),
                "limite_recorrido_pct": round_safe(limite_recorrido, 1),
                "anulada": anulada,
                "estado": estado_ama,
            }
        )

    if errors:
        return make_result(False, None, errors, warnings)

    conformidad = _evaluate_batch_conformity(norma, modo, fc, valid_means, kn_override, warnings)
    data = {
        "norma": norma,
        "modo_control": modo,
        "amasadas": amasadas_out,
        "conformidad_lote": conformidad,
        "resumen": {
            "total_amasadas": len(amasadas_out),
            "amasadas_validas": len(valid_means),
            "amasadas_anuladas": sum(1 for a in amasadas_out if a["anulada"]),
        },
    }
    return make_result(True, data, errors, warnings)
