"""
Módulo 4: Planificación de Reconocimiento del Terreno según CTE DB-SE-C / EN 1997-2.
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import make_result, round_safe, to_finite_float

TABLA_CTE_RECONOCIMIENTO: dict[str, dict[str, dict[str, Any]]] = {
    "T1": {
        "C0": {"dMaxM": 35, "profundidadMinM": 6, "puntosMinimos": 3},
        "C1": {"dMaxM": 35, "profundidadMinM": 6, "puntosMinimos": 3},
        "C2": {"dMaxM": 30, "profundidadMinM": 12, "puntosMinimos": 3},
        "C3": {"dMaxM": 25, "profundidadMinM": 14, "puntosMinimos": 3},
        "C4": {"dMaxM": 20, "profundidadMinM": 16, "puntosMinimos": 3},
    },
    "T2": {
        "C0": {"dMaxM": 30, "profundidadMinM": 18, "puntosMinimos": 3},
        "C1": {"dMaxM": 30, "profundidadMinM": 18, "puntosMinimos": 3},
        "C2": {"dMaxM": 25, "profundidadMinM": 25, "puntosMinimos": 3},
        "C3": {"dMaxM": 20, "profundidadMinM": 30, "puntosMinimos": 3},
        "C4": {"dMaxM": 17, "profundidadMinM": 35, "puntosMinimos": 3},
    },
}

DESCRIPCION_CONSTRUCCION: dict[str, str] = {
    "C0": "C0: < 4 plantas y superficie < 300 m²",
    "C1": "C1: < 4 plantas y superficie >= 300 m²",
    "C2": "C2: Edificios de 4 a 10 plantas",
    "C3": "C3: Edificios de 11 a 20 plantas",
    "C4": "C4: > 20 plantas o construcciones singulares / monumentales",
}


def determinar_tipo_construccion(params: Optional[dict[str, Any]] = None) -> str:
    safe = params if isinstance(params, dict) else {}
    if safe.get("esSingular"):
        return "C4"
    plantas = to_finite_float(safe.get("plantas"), None)
    sup = to_finite_float(safe.get("superficieM2"), None)

    if plantas is not None:
        if plantas > 20:
            return "C4"
        if plantas >= 11:
            return "C3"
        if plantas >= 4:
            return "C2"
        if sup is not None and sup >= 300:
            return "C1"
        return "C0"
    if sup is not None and sup >= 300:
        return "C1"
    return "C0"


def planificar_reconocimiento_cte(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    errors: list[str] = []
    warnings: list[str] = []

    grupo_terreno = str(safe.get("grupoTerreno") or "T1").strip().upper()
    if grupo_terreno not in {"T1", "T2", "T3"}:
        errors.append(f'Grupo de terreno inválido: "{grupo_terreno}". Use T1, T2 o T3.')

    tipo_construccion = str(safe.get("tipoConstruccion")).strip().upper() if safe.get("tipoConstruccion") else None
    if not tipo_construccion:
        tipo_construccion = determinar_tipo_construccion({
            "plantas": safe.get("plantas"),
            "superficieM2": safe.get("superficiePlantaM2"),
            "esSingular": safe.get("esSingular"),
        })

    if tipo_construccion not in DESCRIPCION_CONSTRUCCION:
        errors.append(f'Tipo de construcción inválido: "{tipo_construccion}". Use C0, C1, C2, C3 o C4.')

    prof_usuario = to_finite_float(safe.get("profundidadPrevistaM"), None)
    sup_planta = to_finite_float(safe.get("superficiePlantaM2"), None)

    if prof_usuario is not None and (prof_usuario <= 0 or prof_usuario > 200.0):
        errors.append("La profundidad prevista de reconocimiento debe estar entre > 0 y 200 m.")
    if sup_planta is not None and (sup_planta <= 0 or sup_planta > 1000000.0):
        errors.append("La superficie en planta debe estar entre > 0 y 1.000.000 m².")

    if errors:
        return make_result(False, None, errors, warnings)

    assert tipo_construccion is not None
    regla_tabla = None if grupo_terreno == "T3" else TABLA_CTE_RECONOCIMIENTO[grupo_terreno][tipo_construccion]
    aplica_cuadro = grupo_terreno != "T3"

    d_max_m = regla_tabla["dMaxM"] if regla_tabla else None
    prof_min_m = regla_tabla["profundidadMinM"] if regla_tabla else None

    if not aplica_cuadro:
        warnings.append(
            "Grupo T3 (Desfavorable): el cuadro estándar CTE no aplica. Planificar campaña geotécnica específica hasta alcanzar estrato firme competente."
        )

    puntos_recomendados = 3
    if sup_planta is not None and d_max_m is not None and d_max_m > 0:
        import math
        por_area = math.ceil(sup_planta / (d_max_m * d_max_m))
        puntos_recomendados = max(3, por_area)

    profundidad_evaluar_m = prof_usuario if prof_usuario is not None else float(prof_min_m if prof_min_m is not None else 6.0)
    nivel_freatico = bool(safe.get("nivelFreatico"))
    terreno_excavable = True if safe.get("terrenoExcavable") is None else bool(safe.get("terrenoExcavable"))
    requiere_spt = bool(safe.get("requiereSPT"))
    requiere_inalteradas = bool(safe.get("requiereMuestrasInalteradas"))

    motivos_sondeo: list[str] = []
    if profundidad_evaluar_m >= 4.0:
        motivos_sondeo.append(f"Profundidad requerida/prevista ({round_safe(profundidad_evaluar_m, 2)} m) >= 4.0 m")
    if nivel_freatico:
        motivos_sondeo.append("Presencia de nivel freático en zona de exploración")
    if not terreno_excavable:
        motivos_sondeo.append("Terreno no excavable mecánicamente (roca / horizonte muy duro)")
    if requiere_spt:
        motivos_sondeo.append("Requiere ejecución de ensayos SPT (UNE-EN ISO 22476-3)")
    if requiere_inalteradas:
        motivos_sondeo.append("Requiere toma de muestras inalteradas profundas")

    es_calicata = len(motivos_sondeo) == 0
    metodo_reconocimiento = "Calicata / Pozo" if es_calicata else "Sondeo Mecánico"

    if es_calicata and profundidad_evaluar_m > 1.5:
        warnings.append(
            f"Seguridad en calicata ({round_safe(profundidad_evaluar_m, 2)} m > 1.5 m): obligatorio entibar las paredes si supera 1.5 – 2.0 m de profundidad."
        )

    return make_result(
        True,
        {
            "grupoTerreno": grupo_terreno,
            "tipoConstruccion": tipo_construccion,
            "descripcionConstruccion": DESCRIPCION_CONSTRUCCION[tipo_construccion],
            "aplicaCuadroEstandar": aplica_cuadro,
            "dMaxM": d_max_m,
            "profundidadMinM": prof_min_m,
            "profundidadEvaluarM": round_safe(profundidad_evaluar_m, 2),
            "puntosMinimosAbsolutos": 3,
            "puntosRecomendados": puntos_recomendados,
            "criterioDistribucion": "Ubicar los puntos en el perímetro de la planta edificada y en el centro; nunca en patios o zonas sin carga.",
            "metodoReconocimiento": metodo_reconocimiento,
            "esCalicata": es_calicata,
            "motivosSondeo": motivos_sondeo,
        },
        [],
        warnings,
    )
