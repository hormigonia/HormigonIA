"""
Módulo 0 y 0B: Clasificación Base de Terrenos (T1 / T2 / T3 según CTE DB-SE-C)
y Tabla Orientativa de Presiones Admisibles (Lecciones 1 y 2).
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import (
    make_result,
    mpa_to_kg_cm2,
    mpa_to_kn_m2,
    round_safe,
    to_finite_float,
)

AVISO_PRESIONES_ADMISIBLES = (
    "Valores orientativos para anteproyecto; no reemplazan ensayos in situ ni de laboratorio."
)

CONDICIONES_T3: list[dict[str, str]] = [
    {"key": "suelosExpansivos", "label": "Suelos expansivos (arcillas con hinchamiento/retracción por humedad)"},
    {"key": "suelosColapsables", "label": "Suelos colapsables (limo-yesíferos, limo-arenosos metaestables, rellenos flojos)"},
    {"key": "suelosBlandosOSueltos", "label": "Suelos blandos o sueltos"},
    {"key": "terrenoKarstico", "label": "Terrenos kársticos en yesos, sales o calizas (riesgo de cavidades/simas)"},
    {"key": "terrenoMuyVariable", "label": "Terrenos muy variables en composición y estado"},
    {"key": "rellenosIncontroladosMayor3m", "label": "Rellenos antrópicos incontrolados o vertederos con espesor > 3.0 m"},
    {"key": "zonaDeslizamientos", "label": "Zonas susceptibles de sufrir deslizamientos"},
    {"key": "rocasVolcanicasColadasDelgadas", "label": "Rocas volcánicas en coladas delgadas o con cavidades"},
    {"key": "pendienteMayor15", "label": "Terrenos con pendiente / desnivel > 15°"},
    {"key": "suelosResidualesOMarismas", "label": "Suelos residuales o terrenos de marismas"},
]

PRESIONES_ADMISIBLES_CTE: list[dict[str, Any]] = [
    {
        "id": "roca_ignea_metamorfica_sana",
        "categoria": "Rocas sanas",
        "tipo": "Ígneas y metamórficas sanas (granito, basalto, gneis)",
        "comparador": "hasta",
        "minMPa": None,
        "maxMPa": 10.0,
        "presionTextoMPa": "hasta 10.0 MPa",
        "condiciones": "No meteorizadas",
    },
    {
        "id": "roca_metamorfica_esquisto_pizarra",
        "categoria": "Rocas sanas",
        "tipo": "Metamórficas sanas (esquistos, pizarras)",
        "comparador": "hasta",
        "minMPa": None,
        "maxMPa": 3.0,
        "presionTextoMPa": "hasta 3.0 MPa",
        "condiciones": "No meteorizadas",
    },
    {
        "id": "roca_sedimentaria_sana",
        "categoria": "Rocas sanas",
        "tipo": "Sedimentarias sanas (limolitas, areniscas, calizas)",
        "comparador": "rango",
        "minMPa": 1.0,
        "maxMPa": 4.0,
        "presionTextoMPa": "1.0 – 4.0 MPa",
        "condiciones": "No meteorizadas",
    },
    {
        "id": "roca_arcillosa_sana",
        "categoria": "Rocas sanas",
        "tipo": "Arcillosas sanas",
        "comparador": "rango",
        "minMPa": 0.5,
        "maxMPa": 1.0,
        "presionTextoMPa": "0.5 – 1.0 MPa",
        "condiciones": "No meteorizadas",
    },
    {
        "id": "roca_diaclasada",
        "categoria": "Rocas",
        "tipo": "Diaclasadas (espaciamiento > 0.30 m, salvo arcillosas)",
        "comparador": "hasta",
        "minMPa": None,
        "maxMPa": 1.0,
        "presionTextoMPa": "hasta 1.0 MPa",
        "condiciones": "Espaciamiento entre diaclasas > 0.30 m (salvo rocas arcillosas)",
    },
    {
        "id": "granular_grava_muy_densa",
        "categoria": "Granulares",
        "tipo": "Gravas / grava-arena (predominio grava) – Muy densa",
        "comparador": "mayor",
        "minMPa": 0.6,
        "maxMPa": None,
        "presionTextoMPa": "> 0.60 MPa",
        "condiciones": "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base",
    },
    {
        "id": "granular_grava_media",
        "categoria": "Granulares",
        "tipo": "Gravas / grava-arena (predominio grava) – Med. densa",
        "comparador": "rango",
        "minMPa": 0.2,
        "maxMPa": 0.6,
        "presionTextoMPa": "0.20 – 0.60 MPa",
        "condiciones": "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base",
    },
    {
        "id": "granular_grava_suelta",
        "categoria": "Granulares",
        "tipo": "Gravas / grava-arena (predominio grava) – Suelta",
        "comparador": "menor",
        "minMPa": None,
        "maxMPa": 0.2,
        "presionTextoMPa": "< 0.20 MPa",
        "condiciones": "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base",
    },
    {
        "id": "granular_arena_muy_densa",
        "categoria": "Granulares",
        "tipo": "Arenas – Muy densa",
        "comparador": "mayor",
        "minMPa": 0.3,
        "maxMPa": None,
        "presionTextoMPa": "> 0.30 MPa",
        "condiciones": "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base",
    },
    {
        "id": "granular_arena_media",
        "categoria": "Granulares",
        "tipo": "Arenas – Medianamente densa",
        "comparador": "rango",
        "minMPa": 0.1,
        "maxMPa": 0.3,
        "presionTextoMPa": "0.10 – 0.30 MPa",
        "condiciones": "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base",
    },
    {
        "id": "granular_arena_suelta",
        "categoria": "Granulares",
        "tipo": "Arenas – Suelta",
        "comparador": "menor",
        "minMPa": None,
        "maxMPa": 0.1,
        "presionTextoMPa": "< 0.10 MPa",
        "condiciones": "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base",
    },
    {
        "id": "cohesivo_arcilla_dura",
        "categoria": "Cohesivos",
        "tipo": "Arcillas duras",
        "comparador": "rango",
        "minMPa": 0.3,
        "maxMPa": 0.6,
        "presionTextoMPa": "0.30 – 0.60 MPa",
        "condiciones": "Sin observaciones especiales",
    },
    {
        "id": "cohesivo_arcilla_muy_firme",
        "categoria": "Cohesivos",
        "tipo": "Arcillas muy firmes",
        "comparador": "rango",
        "minMPa": 0.15,
        "maxMPa": 0.3,
        "presionTextoMPa": "0.15 – 0.30 MPa",
        "condiciones": "Sin observaciones especiales",
    },
    {
        "id": "cohesivo_arcilla_firme",
        "categoria": "Cohesivos",
        "tipo": "Arcillas firmes",
        "comparador": "rango",
        "minMPa": 0.075,
        "maxMPa": 0.15,
        "presionTextoMPa": "0.075 – 0.15 MPa",
        "condiciones": "Sin observaciones especiales",
    },
    {
        "id": "cohesivo_muy_blando",
        "categoria": "Cohesivos",
        "tipo": "Arcillas y limos muy blandos (alta humedad)",
        "comparador": "menor",
        "minMPa": None,
        "maxMPa": 0.075,
        "presionTextoMPa": "< 0.075 MPa",
        "condiciones": "Estudio especial de asientos/consolidación",
    },
]


def clasificar_terreno_cte(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    errors: list[str] = []
    warnings: list[str] = []

    relleno_espesor_m = to_finite_float(safe.get("rellenoAntropicoEspesorM"), None)
    pendiente_grados = to_finite_float(safe.get("pendienteGrados"), None)
    ph_solucion = to_finite_float(safe.get("phSolucionSaturada"), None)

    if relleno_espesor_m is not None and relleno_espesor_m < 0:
        errors.append("El espesor de relleno antrópico no puede ser negativo.")
    if pendiente_grados is not None and (pendiente_grados < 0 or pendiente_grados > 90):
        errors.append("La pendiente del terreno debe ubicarse entre 0° y 90°.")
    if ph_solucion is not None and (ph_solucion < 0 or ph_solucion > 14):
        errors.append("El pH en solución saturada debe ubicarse entre 0 y 14.")

    if errors:
        return make_result(False, None, errors, warnings)

    motivos_t3: list[str] = []
    for cond in CONDICIONES_T3:
        if bool(safe.get(cond["key"])):
            motivos_t3.append(cond["label"])

    if relleno_espesor_m is not None and relleno_espesor_m > 3.0 and not safe.get("rellenosIncontroladosMayor3m"):
        motivos_t3.append(f"Relleno antrópico con espesor {round_safe(relleno_espesor_m, 2)} m (> 3.0 m)")
    if pendiente_grados is not None and pendiente_grados > 15.0 and not safe.get("pendienteMayor15"):
        motivos_t3.append(f"Pendiente del terreno {round_safe(pendiente_grados, 1)}° (> 15°)")
    if safe.get("variabilidad") == "alta":
        motivos_t3.append("Alta variabilidad litológica / geotécnica")

    grupo_terreno = "T1"
    descripcion_grupo = (
        "Favorable: poca variabilidad litológica; práctica habitual de cimentación directa con zapatas aisladas."
    )
    motivos_t2: list[str] = []

    if motivos_t3:
        grupo_terreno = "T3"
        descripcion_grupo = (
            "Desfavorable: requiere campaña geotécnica específica hasta estrato firme y evaluación de cimentaciones especiales o profundas."
        )
    else:
        if safe.get("variabilidad") == "media" or bool(safe.get("heterogeneidad")):
            motivos_t2.append("Variabilidad / heterogeneidad moderada del terreno")
        if safe.get("cimentacionHabitual") == "variada" or bool(safe.get("solucionesVariadas")):
            motivos_t2.append("Soluciones de cimentación variadas en la zona")
        if (relleno_espesor_m is not None and 0 < relleno_espesor_m <= 3.0) or bool(safe.get("rellenoMenorIgual3m")):
            motivos_t2.append("Presencia de rellenos antrópicos de espesor <= 3.0 m")

        if motivos_t2:
            grupo_terreno = "T2"
            descripcion_grupo = (
                "Intermedio: cierta variabilidad litológica, cimentaciones variadas en la zona o rellenos <= 3.0 m."
            )

    tiene_expansivos = bool(safe.get("suelosExpansivos"))
    ensayos_sugeridos: list[str] = []

    if grupo_terreno == "T3":
        warnings.append(
            "Grupo T3 detectado: el cuadro estándar del CTE no aplica; requiere campaña geotécnica específica hasta estrato firme y cimentaciones especiales/profundas."
        )
    if tiene_expansivos:
        ensayos_sugeridos.extend([
            "Ensayo Lambe (cambio de volumen potencial)",
            "Presión de hinchamiento en edómetro",
            "Hinchamiento libre",
        ])
        warnings.append(
            "Suelos expansivos marcados: se recomienda ejecutar ensayos Lambe, presión de hinchamiento en edómetro e hinchamiento libre."
        )

    suelo_salino_o_agresivo = bool(
        safe.get("suelo_salino_o_agresivo")
        or safe.get("sueloSalinoOAgresivo")
        or safe.get("presenciaSalesSolubles")
        or safe.get("tendenciaAcida")
        or (ph_solucion is not None and ph_solucion <= 8.5)
    )

    alerta_hormigon: Optional[str] = None
    if suelo_salino_o_agresivo:
        alerta_hormigon = (
            "Suelo salino o químicamente agresivo: vincular al módulo de Hormigón para especificar cementos/hormigones resistentes a agresividad química (sulfatos/ácidos, baja relación a/c)."
        )
        warnings.append(alerta_hormigon)

    return make_result(
        True,
        {
            "grupoTerreno": grupo_terreno,
            "descripcionGrupo": descripcion_grupo,
            "aplicaCuadroEstandarCte": grupo_terreno != "T3",
            "motivosT3": motivos_t3,
            "motivosT2": motivos_t2,
            "ensayosSugeridos": ensayos_sugeridos,
            "suelo_salino_o_agresivo": suelo_salino_o_agresivo,
            "phSolucionSaturada": ph_solucion,
            "alertaHormigon": alerta_hormigon,
        },
        [],
        warnings,
    )


def consultar_presion_admisible(filtro: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = filtro if isinstance(filtro, dict) else {}
    filas = list(PRESIONES_ADMISIBLES_CTE)

    item_id = safe.get("id") or safe.get("presionId")
    if item_id:
        filas = [f for f in filas if f["id"] == item_id]

    categoria = safe.get("categoria") or safe.get("categoriaPresion")
    if categoria:
        cat_lower = str(categoria).strip().lower()
        filas = [f for f in filas if f["categoria"].lower() == cat_lower]

    items = []
    for row in filas:
        items.append({
            **row,
            "minKgCm2": mpa_to_kg_cm2(row["minMPa"]) if row["minMPa"] is not None else None,
            "maxKgCm2": mpa_to_kg_cm2(row["maxMPa"]) if row["maxMPa"] is not None else None,
            "minKnM2": mpa_to_kn_m2(row["minMPa"]) if row["minMPa"] is not None else None,
            "maxKnM2": mpa_to_kn_m2(row["maxMPa"]) if row["maxMPa"] is not None else None,
        })

    return make_result(
        True,
        {
            "avisoObligatorio": AVISO_PRESIONES_ADMISIBLES,
            "items": items,
            "seleccionado": items[0] if items else None,
        },
        [],
        [AVISO_PRESIONES_ADMISIBLES],
    )
