"""
Módulo 3: Granulometría de Suelos y Clasificación SUCS / AASHTO / UNE-EN ISO 14688.
Unidades internas: abertura en mm, masas en g, porcentajes en %.
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import is_non_negative_finite, make_result, round_safe, to_finite_float

NORMAS_GRANULOMETRIA: dict[str, dict[str, Any]] = {
    "ASTM": {
        "codigo": "ASTM",
        "nombre": "ASTM / USCS",
        "corteGravaMm": 4.75,
        "corteFinosMm": 0.075,
        "etiquetaGrava": "Nº 4 (4.75 mm)",
        "etiquetaFinos": "Nº 200 (0.075 mm)",
    },
    "UNE": {
        "codigo": "UNE",
        "nombre": "UNE / CTE",
        "corteGravaMm": 2.0,
        "corteFinosMm": 0.08,
        "etiquetaGrava": "2.0 mm",
        "etiquetaFinos": "0.08 mm",
    },
}


def interpolar_diametro_log(curva: Optional[list[dict[str, Any]]], target_pct: float) -> Optional[float]:
    """
    Interpolación logarítmica para hallar el diámetro D_T (mm) al T% pasante.
    Nunca extrapola fuera del rango medido (Regla del Juez #4).
    """
    if not isinstance(curva, list) or len(curva) < 2:
        return None

    puntos = []
    for p in curva:
        if not isinstance(p, dict):
            continue
        ab = to_finite_float(p.get("aberturaMm"), None)
        pasa = to_finite_float(p.get("pasantePct"), None)
        if ab is not None and ab > 0 and pasa is not None:
            puntos.append({"aberturaMm": ab, "pasantePct": pasa})

    if len(puntos) < 2:
        return None

    puntos.sort(key=lambda item: item["aberturaMm"])
    min_pasa = min(p["pasantePct"] for p in puntos)
    max_pasa = max(p["pasantePct"] for p in puntos)

    if target_pct < min_pasa - 1e-6 or target_pct > max_pasa + 1e-6:
        return None

    for p in puntos:
        if abs(p["pasantePct"] - target_pct) <= 1e-6:
            return p["aberturaMm"]

    for i in range(len(puntos) - 1):
        inf = puntos[i]
        sup = puntos[i + 1]
        p_inf = inf["pasantePct"]
        p_sup = sup["pasantePct"]

        if (p_inf <= target_pct <= p_sup) or (p_sup <= target_pct <= p_inf):
            if abs(p_sup - p_inf) < 1e-12:
                continue
            log_d_inf = math.log10(inf["aberturaMm"])
            log_d_sup = math.log10(sup["aberturaMm"])
            log_dt = log_d_inf + ((target_pct - p_inf) / (p_sup - p_inf)) * (log_d_sup - log_d_inf)
            d_t = 10.0 ** log_dt
            return d_t if math.isfinite(d_t) and d_t > 0 else None

    return None


def clasificar_granulometria_desde_parametros(params: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = params if isinstance(params, dict) else {}
    norma_key = str(safe.get("norma") or "ASTM").strip().upper()
    norma = NORMAS_GRANULOMETRIA.get(norma_key)
    if not norma:
        return make_result(False, None, [f'Normativa de tamices no soportada: "{norma_key}". Use "ASTM" o "UNE".'])

    finos_pct = to_finite_float(safe.get("finosPct"), None)
    grava_input = to_finite_float(safe.get("gravaTotalPct"), None)
    arena_input = to_finite_float(safe.get("arenaTotalPct"), None)
    d10 = to_finite_float(safe.get("d10"), None)
    d30 = to_finite_float(safe.get("d30"), None)
    d60 = to_finite_float(safe.get("d60"), None)

    if finos_pct is None or finos_pct < 0 or finos_pct > 100:
        return make_result(False, None, ["El porcentaje de finos debe estar entre 0% y 100%."])

    warnings: list[str] = []
    alerta_orden_granulometrico = False
    for label_d, val_d in (("D10", d10), ("D30", d30), ("D60", d60)):
        if val_d is not None and (val_d <= 0.0 or val_d > 500.0):
            return make_result(False, None, [f"{label_d} debe estar entre > 0 y 500 mm."])
    if (
        (d10 is not None and d30 is not None and d10 > d30 + 1e-6)
        or (d30 is not None and d60 is not None and d30 > d60 + 1e-6)
        or (d10 is not None and d60 is not None and d10 > d60 + 1e-6)
    ):
        alerta_orden_granulometrico = True
        warnings.append(
            "Advertencia orientativa: orden granulométrico invertido (D10/D30/D60 no creciente). Revise los diámetros o confirme si desea conservar esta carga; Cu y Cc se informan a título orientativo."
        )

    fraccion_gruesa_pct = max(0.0, 100.0 - finos_pct)
    grava_total_pct = grava_input
    arena_total_pct = arena_input

    if grava_total_pct is None and arena_total_pct is not None:
        grava_total_pct = max(0.0, fraccion_gruesa_pct - arena_total_pct)
    elif arena_total_pct is None and grava_total_pct is not None:
        arena_total_pct = max(0.0, fraccion_gruesa_pct - grava_total_pct)
    elif grava_total_pct is None and arena_total_pct is None:
        return make_result(False, None, ["Debe informar al menos el porcentaje de grava o arena."])

    assert grava_total_pct is not None and arena_total_pct is not None
    if grava_total_pct < 0 or arena_total_pct < 0 or (grava_total_pct + arena_total_pct + finos_pct) > 100.5:
        return make_result(False, None, ["Las fracciones de grava, arena y finos superan el 100% o son negativas."])

    requiere_sedimentacion = finos_pct > 10.0
    if requiere_sedimentacion:
        warnings.append(
            f"El contenido de finos ({round_safe(finos_pct, 2)}%) supera el 10%: requiere ensayo de sedimentación (hidrómetro) para caracterizar la fracción fina."
        )

    grava_fg_pct = (grava_total_pct / fraccion_gruesa_pct) * 100.0 if fraccion_gruesa_pct > 0 else 0.0
    arena_fg_pct = (arena_total_pct / fraccion_gruesa_pct) * 100.0 if fraccion_gruesa_pct > 0 else 0.0

    cu = (d60 / d10) if (d10 is not None and d10 > 0 and d60 is not None and d60 > 0) else None
    cc = (
        (d30 * d30) / (d10 * d60)
        if (d10 is not None and d10 > 0 and d30 is not None and d30 > 0 and d60 is not None and d60 > 0)
        else None
    )

    if finos_pct > 50.0:
        warnings.append(
            "Más del 50% pasa el tamiz de finos: corresponde a un Suelo Fino; clasificar mediante Módulo 2 (Atterberg / Casagrande)."
        )
        return make_result(
            True,
            {
                "norma": norma["codigo"],
                "normaNombre": norma["nombre"],
                "finosPct": round_safe(finos_pct, 2),
                "fraccionGruesaPct": round_safe(fraccion_gruesa_pct, 2),
                "gravaTotalPct": round_safe(grava_total_pct, 2),
                "arenaTotalPct": round_safe(arena_total_pct, 2),
                "gravaFraccionGruesaPct": round_safe(grava_fg_pct, 2),
                "arenaFraccionGruesaPct": round_safe(arena_fg_pct, 2),
                "d10Mm": round_safe(d10, 4) if d10 is not None else None,
                "d30Mm": round_safe(d30, 4) if d30 is not None else None,
                "d60Mm": round_safe(d60, 4) if d60 is not None else None,
                "cu": round_safe(cu, 2) if cu is not None else None,
                "cc": round_safe(cc, 2) if cc is not None else None,
                "esSueloFino": True,
                "requiereAtterberg": True,
                "requiereSedimentacion": requiere_sedimentacion,
                "alertaOrdenGranulometrico": alerta_orden_granulometrico,
                "simbolo": "FINO (Ir a Atterberg)",
                "descripcion": "Suelo de grano fino (> 50% finos). Definir CL / CH / ML / MH en Módulo 2.",
            },
            [],
            warnings,
        )

    es_grava = grava_fg_pct > 50.0
    letra_grupo = "G" if es_grava else "S"
    nombre_grupo = "Grava" if es_grava else "Arena"

    if cu is None or cc is None:
        simbolo = f"{letra_grupo} (Sin Cu/Cc)"
        descripcion = f"{nombre_grupo}: faltan diámetros D10/D30/D60 en rango para verificar gradación."
        warnings.append("No se pudieron determinar D10, D30 o D60 completos dentro del rango ensayado; no se extrapolan valores.")
    else:
        criterio_cu = cu > 4.0 if es_grava else cu > 6.0
        criterio_cc = 1.0 <= cc <= 3.0
        bien_graduado = criterio_cu and criterio_cc
        simbolo = f"{letra_grupo}{'W' if bien_graduado else 'P'}"
        descripcion = f"{nombre_grupo} {'bien graduada' if bien_graduado else 'pobremente graduada'}"

    return make_result(
        True,
        {
            "norma": norma["codigo"],
            "normaNombre": norma["nombre"],
            "finosPct": round_safe(finos_pct, 2),
            "fraccionGruesaPct": round_safe(fraccion_gruesa_pct, 2),
            "gravaTotalPct": round_safe(grava_total_pct, 2),
            "arenaTotalPct": round_safe(arena_total_pct, 2),
            "gravaFraccionGruesaPct": round_safe(grava_fg_pct, 2),
            "arenaFraccionGruesaPct": round_safe(arena_fg_pct, 2),
            "d10Mm": round_safe(d10, 4) if d10 is not None else None,
            "d30Mm": round_safe(d30, 4) if d30 is not None else None,
            "d60Mm": round_safe(d60, 4) if d60 is not None else None,
            "cu": round_safe(cu, 2) if cu is not None else None,
            "cc": round_safe(cc, 2) if cc is not None else None,
            "esSueloFino": False,
            "requiereAtterberg": False,
            "requiereSedimentacion": requiere_sedimentacion,
            "alertaOrdenGranulometrico": alerta_orden_granulometrico,
            "simbolo": simbolo,
            "descripcion": descripcion,
        },
        [],
        warnings,
    )


def _obtener_pasante_en_corte(tabla: list[dict[str, Any]], corte_mm: float) -> Optional[float]:
    for row in tabla:
        if abs(row["aberturaMm"] - corte_mm) <= max(0.015, corte_mm * 0.03):
            return row["pasantePct"]

    asc = sorted(tabla, key=lambda r: r["aberturaMm"])
    for i in range(len(asc) - 1):
        inf = asc[i]
        sup = asc[i + 1]
        if inf["aberturaMm"] <= corte_mm <= sup["aberturaMm"]:
            log_inf = math.log10(inf["aberturaMm"])
            log_sup = math.log10(sup["aberturaMm"])
            if abs(log_sup - log_inf) < 1e-12:
                return inf["pasantePct"]
            log_c = math.log10(corte_mm)
            return inf["pasantePct"] + ((log_c - log_inf) / (log_sup - log_inf)) * (sup["pasantePct"] - inf["pasantePct"])
    return None


def analizar_granulometria(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    norma_key = str(safe.get("norma") or "ASTM").strip().upper()
    norma = NORMAS_GRANULOMETRIA.get(norma_key)
    if not norma:
        return make_result(False, None, [f'Normativa no soportada: "{norma_key}". Use "ASTM" o "UNE".'])

    tamices = safe.get("tamices")
    if not isinstance(tamices, list) or len(tamices) < 2:
        # Permite delegar a modo por parámetros directos si no se envían tamices
        if safe.get("finosPct") is not None and (safe.get("gravaTotalPct") is not None or safe.get("arenaTotalPct") is not None):
            res_param = clasificar_granulometria_desde_parametros(safe)
            if res_param["ok"]:
                res_param["data"]["masaTotalG"] = None
                res_param["data"]["tablaTamices"] = []
            return res_param
        return make_result(False, None, ["Debe ingresar al menos 2 tamices para analizar la curva granulométrica."])

    errors: list[str] = []
    warnings: list[str] = []
    modo_pasante_directo = all(isinstance(t, dict) and to_finite_float(t.get("pasantePct"), None) is not None for t in tamices)

    tabla: list[dict[str, Any]] = []
    masa_total_g: Optional[float] = None

    if modo_pasante_directo:
        for idx, t in enumerate(tamices):
            ab = to_finite_float(t.get("aberturaMm"), None)
            pasa = to_finite_float(t.get("pasantePct"), None)
            if ab is None or ab <= 0:
                errors.append(f"Tamiz #{idx + 1}: la abertura (mm) debe ser mayor que cero.")
            if pasa is None or pasa < 0 or pasa > 100:
                errors.append(f"Tamiz #{idx + 1}: el % pasante debe estar entre 0% y 100%.")
            if ab is not None and ab > 0 and pasa is not None and 0 <= pasa <= 100:
                tabla.append({
                    "tamiz": str(t.get("tamiz") or f"{ab} mm"),
                    "aberturaMm": ab,
                    "retenidoG": None,
                    "retParcialPct": None,
                    "retAcumPct": round_safe(100.0 - pasa, 2),
                    "pasantePct": round_safe(pasa, 2),
                })
        if errors:
            return make_result(False, None, errors, warnings)
        tabla.sort(key=lambda r: r["aberturaMm"], reverse=True)
        alerta_curva_invertida = False
        for idx_t in range(len(tabla) - 1):
            if abs(tabla[idx_t]["aberturaMm"] - tabla[idx_t + 1]["aberturaMm"]) <= 1e-9:
                return make_result(False, None, [f"Tamiz duplicado en abertura {tabla[idx_t]['aberturaMm']} mm."])
            if tabla[idx_t + 1]["pasantePct"] > tabla[idx_t]["pasantePct"] + 0.2:
                alerta_curva_invertida = True
                warnings.append(
                    f"Advertencia orientativa: curva granulométrica no monotónica entre tamiz {tabla[idx_t + 1]['aberturaMm']} mm ({tabla[idx_t + 1]['pasantePct']}%) y {tabla[idx_t]['aberturaMm']} mm ({tabla[idx_t]['pasantePct']}%). Revise el tamizado o decida si conservar la carga."
                )
    else:
        fondo_g = to_finite_float(safe.get("fondoG"), 0.0)
        if fondo_g is None or fondo_g < 0:
            return make_result(False, None, ["El peso en fondo (cazoleta) no puede ser negativo."])

        crudos = []
        suma_retenidos = 0.0
        for idx, t in enumerate(tamices):
            if not isinstance(t, dict):
                errors.append(f"Tamiz #{idx + 1}: formato inválido.")
                continue
            ab = to_finite_float(t.get("aberturaMm"), None)
            ret = to_finite_float(t.get("retenidoG"), 0.0)
            if ab is None or ab <= 0:
                errors.append(f"Tamiz #{idx + 1}: la abertura (mm) debe ser mayor que cero.")
                continue
            if not is_non_negative_finite(ret):
                errors.append(f"Tamiz #{idx + 1}: el peso retenido no puede ser negativo.")
                continue
            assert ret is not None
            suma_retenidos += ret
            crudos.append({"tamiz": str(t.get("tamiz") or f"{ab} mm"), "aberturaMm": ab, "retenidoG": ret})

        if errors:
            return make_result(False, None, errors, warnings)

        masa_input = to_finite_float(safe.get("masaTotalG"), None)
        masa_total_g = masa_input if masa_input is not None else (suma_retenidos + fondo_g)

        if masa_total_g is None or masa_total_g <= 0:
            return make_result(False, None, ["La masa total de la muestra debe ser mayor que cero."])

        if suma_retenidos > masa_total_g + 1e-4:
            return make_result(
                False,
                None,
                [f"La suma de pesos retenidos ({round_safe(suma_retenidos, 2)} g) supera la masa total ({round_safe(masa_total_g, 2)} g)."],
            )

        crudos.sort(key=lambda r: r["aberturaMm"], reverse=True)
        acum_g = 0.0
        for item in crudos:
            acum_g += item["retenidoG"]
            ret_parcial_pct = (item["retenidoG"] / masa_total_g) * 100.0
            ret_acum_pct = min(100.0, (acum_g / masa_total_g) * 100.0)
            pasante_pct = max(0.0, 100.0 - ret_acum_pct)
            tabla.append({
                "tamiz": item["tamiz"],
                "aberturaMm": item["aberturaMm"],
                "retenidoG": round_safe(item["retenidoG"], 3),
                "retParcialPct": round_safe(ret_parcial_pct, 2),
                "retAcumPct": round_safe(ret_acum_pct, 2),
                "pasantePct": round_safe(pasante_pct, 2),
            })

    pasa_corte_grava = _obtener_pasante_en_corte(tabla, norma["corteGravaMm"])
    pasa_corte_finos = _obtener_pasante_en_corte(tabla, norma["corteFinosMm"])

    finos_pct = max(0.0, min(100.0, pasa_corte_finos)) if pasa_corte_finos is not None else tabla[-1]["pasantePct"]
    grava_total_pct = max(0.0, min(100.0, 100.0 - pasa_corte_grava)) if pasa_corte_grava is not None else 0.0
    arena_total_pct = max(0.0, 100.0 - grava_total_pct - finos_pct)

    if pasa_corte_finos is None:
        warnings.append(
            f"No se encontró el tamiz de finos {norma['etiquetaFinos']}; se utilizó el último tamiz disponible ({tabla[-1]['tamiz']})."
        )

    d10 = interpolar_diametro_log(tabla, 10.0)
    d30 = interpolar_diametro_log(tabla, 30.0)
    d60 = interpolar_diametro_log(tabla, 60.0)

    clasif = clasificar_granulometria_desde_parametros({
        "norma": norma["codigo"],
        "finosPct": finos_pct,
        "gravaTotalPct": grava_total_pct,
        "arenaTotalPct": arena_total_pct,
        "d10": d10,
        "d30": d30,
        "d60": d60,
    })

    if not clasif["ok"]:
        return make_result(False, None, clasif["errors"], [*warnings, *clasif["warnings"]])

    alerta_curva_invertida = locals().get("alerta_curva_invertida", False)
    return make_result(
        True,
        {
            **clasif["data"],
            "masaTotalG": round_safe(masa_total_g, 2) if masa_total_g is not None else None,
            "tablaTamices": tabla,
            "alertaCurvaInvertida": alerta_curva_invertida,
        },
        [],
        [*warnings, *clasif["warnings"]],
    )
