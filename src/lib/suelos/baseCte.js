/**
 * Módulo 0 y 0B: Clasificación Base de Terrenos (T1 / T2 / T3 según CTE DB-SE-C)
 * y Tabla Orientativa de Presiones Admisibles (Lecciones 1 y 2).
 */

import {
  makeResult,
  mpaToKgCm2,
  mpaToKnM2,
  roundSafe,
  toFiniteNumber
} from "./validators.js";

export const AVISO_PRESIONES_ADMISIBLES =
  "Valores orientativos para anteproyecto; no reemplazan ensayos in situ ni de laboratorio.";

/**
 * Condiciones que activan automáticamente el grupo T3 (Desfavorable).
 */
export const CONDICIONES_T3 = [
  { key: "suelosExpansivos", label: "Suelos expansivos (arcillas con hinchamiento/retracción por humedad)" },
  { key: "suelosColapsables", label: "Suelos colapsables (limo-yesíferos, limo-arenosos metaestables, rellenos flojos)" },
  { key: "suelosBlandosOSueltos", label: "Suelos blandos o sueltos" },
  { key: "terrenoKarstico", label: "Terrenos kársticos en yesos, sales o calizas (riesgo de cavidades/simas)" },
  { key: "terrenoMuyVariable", label: "Terrenos muy variables en composición y estado" },
  { key: "rellenosIncontroladosMayor3m", label: "Rellenos antrópicos incontrolados o vertederos con espesor > 3.0 m" },
  { key: "zonaDeslizamientos", label: "Zonas susceptibles de sufrir deslizamientos" },
  { key: "rocasVolcanicasColadasDelgadas", label: "Rocas volcánicas en coladas delgadas o con cavidades" },
  { key: "pendienteMayor15", label: "Terrenos con pendiente / desnivel > 15°" },
  { key: "suelosResidualesOMarismas", label: "Suelos residuales o terrenos de marismas" }
];

/**
 * Tabla orientativa de presiones admisibles para pre-dimensionado (Sección 0.2).
 */
export const PRESIONES_ADMISIBLES_CTE = [
  {
    id: "roca_ignea_metamorfica_sana",
    categoria: "Rocas sanas",
    tipo: "Ígneas y metamórficas sanas (granito, basalto, gneis)",
    comparador: "hasta",
    minMPa: null,
    maxMPa: 10.0,
    presionTextoMPa: "hasta 10.0 MPa",
    condiciones: "No meteorizadas"
  },
  {
    id: "roca_metamorfica_esquisto_pizarra",
    categoria: "Rocas sanas",
    tipo: "Metamórficas sanas (esquistos, pizarras)",
    comparador: "hasta",
    minMPa: null,
    maxMPa: 3.0,
    presionTextoMPa: "hasta 3.0 MPa",
    condiciones: "No meteorizadas"
  },
  {
    id: "roca_sedimentaria_sana",
    categoria: "Rocas sanas",
    tipo: "Sedimentarias sanas (limolitas, areniscas, calizas)",
    comparador: "rango",
    minMPa: 1.0,
    maxMPa: 4.0,
    presionTextoMPa: "1.0 – 4.0 MPa",
    condiciones: "No meteorizadas"
  },
  {
    id: "roca_arcillosa_sana",
    categoria: "Rocas sanas",
    tipo: "Arcillosas sanas",
    comparador: "rango",
    minMPa: 0.5,
    maxMPa: 1.0,
    presionTextoMPa: "0.5 – 1.0 MPa",
    condiciones: "No meteorizadas"
  },
  {
    id: "roca_diaclasada",
    categoria: "Rocas",
    tipo: "Diaclasadas (espaciamiento > 0.30 m, salvo arcillosas)",
    comparador: "hasta",
    minMPa: null,
    maxMPa: 1.0,
    presionTextoMPa: "hasta 1.0 MPa",
    condiciones: "Espaciamiento entre diaclasas > 0.30 m (salvo rocas arcillosas)"
  },
  {
    id: "granular_grava_muy_densa",
    categoria: "Granulares",
    tipo: "Gravas / grava-arena (predominio grava) – Muy densa",
    comparador: "mayor",
    minMPa: 0.6,
    maxMPa: null,
    presionTextoMPa: "> 0.60 MPa",
    condiciones: "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base"
  },
  {
    id: "granular_grava_media",
    categoria: "Granulares",
    tipo: "Gravas / grava-arena (predominio grava) – Med. densa",
    comparador: "rango",
    minMPa: 0.2,
    maxMPa: 0.6,
    presionTextoMPa: "0.20 – 0.60 MPa",
    condiciones: "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base"
  },
  {
    id: "granular_grava_suelta",
    categoria: "Granulares",
    tipo: "Gravas / grava-arena (predominio grava) – Suelta",
    comparador: "menor",
    minMPa: null,
    maxMPa: 0.2,
    presionTextoMPa: "< 0.20 MPa",
    condiciones: "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base"
  },
  {
    id: "granular_arena_muy_densa",
    categoria: "Granulares",
    tipo: "Arenas – Muy densa",
    comparador: "mayor",
    minMPa: 0.3,
    maxMPa: null,
    presionTextoMPa: "> 0.30 MPa",
    condiciones: "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base"
  },
  {
    id: "granular_arena_media",
    categoria: "Granulares",
    tipo: "Arenas – Medianamente densa",
    comparador: "rango",
    minMPa: 0.1,
    maxMPa: 0.3,
    presionTextoMPa: "0.10 – 0.30 MPa",
    condiciones: "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base"
  },
  {
    id: "granular_arena_suelta",
    categoria: "Granulares",
    tipo: "Arenas – Suelta",
    comparador: "menor",
    minMPa: null,
    maxMPa: 0.1,
    presionTextoMPa: "< 0.10 MPa",
    condiciones: "Requiere B >= 1.0 m y N.F. a profundidad > B bajo base"
  },
  {
    id: "cohesivo_arcilla_dura",
    categoria: "Cohesivos",
    tipo: "Arcillas duras",
    comparador: "rango",
    minMPa: 0.3,
    maxMPa: 0.6,
    presionTextoMPa: "0.30 – 0.60 MPa",
    condiciones: "Sin observaciones especiales"
  },
  {
    id: "cohesivo_arcilla_muy_firme",
    categoria: "Cohesivos",
    tipo: "Arcillas muy firmes",
    comparador: "rango",
    minMPa: 0.15,
    maxMPa: 0.3,
    presionTextoMPa: "0.15 – 0.30 MPa",
    condiciones: "Sin observaciones especiales"
  },
  {
    id: "cohesivo_arcilla_firme",
    categoria: "Cohesivos",
    tipo: "Arcillas firmes",
    comparador: "rango",
    minMPa: 0.075,
    maxMPa: 0.15,
    presionTextoMPa: "0.075 – 0.15 MPa",
    condiciones: "Sin observaciones especiales"
  },
  {
    id: "cohesivo_muy_blando",
    categoria: "Cohesivos",
    tipo: "Arcillas y limos muy blandos (alta humedad)",
    comparador: "menor",
    minMPa: null,
    maxMPa: 0.075,
    presionTextoMPa: "< 0.075 MPa",
    condiciones: "Estudio especial de asientos/consolidación"
  }
];

/**
 * Clasifica el grupo de terreno (T1 / T2 / T3) según CTE DB-SE-C y evalúa
 * agresividad química / salinidad del suelo.
 * @param {object} [input={}]
 */
export function clasificarTerrenoCTE(input = {}) {
  const safeInput = input && typeof input === "object" ? input : {};
  const errors = [];
  const warnings = [];

  const rellenoEspesorM = toFiniteNumber(safeInput.rellenoAntropicoEspesorM, null);
  const pendienteGrados = toFiniteNumber(safeInput.pendienteGrados, null);
  const phSolucion = toFiniteNumber(safeInput.phSolucionSaturada, null);

  if (rellenoEspesorM !== null && rellenoEspesorM < 0) {
    errors.push("El espesor de relleno antrópico no puede ser negativo.");
  }
  if (pendienteGrados !== null && (pendienteGrados < 0 || pendienteGrados > 90)) {
    errors.push("La pendiente del terreno debe ubicarse entre 0° y 90°.");
  }
  if (phSolucion !== null && (phSolucion < 0 || phSolucion > 14)) {
    errors.push("El pH en solución saturada debe ubicarse entre 0 y 14.");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  const motivosT3 = [];
  for (const cond of CONDICIONES_T3) {
    if (Boolean(safeInput[cond.key])) {
      motivosT3.push(cond.label);
    }
  }

  if (rellenoEspesorM !== null && rellenoEspesorM > 3.0 && !safeInput.rellenosIncontroladosMayor3m) {
    motivosT3.push(`Relleno antrópico con espesor ${roundSafe(rellenoEspesorM, 2)} m (> 3.0 m)`);
  }
  if (pendienteGrados !== null && pendienteGrados > 15.0 && !safeInput.pendienteMayor15) {
    motivosT3.push(`Pendiente del terreno ${roundSafe(pendienteGrados, 1)}° (> 15°)`);
  }
  if (safeInput.variabilidad === "alta") {
    motivosT3.push("Alta variabilidad litológica / geotécnica");
  }

  let grupoTerreno = "T1";
  let descripcionGrupo = "Favorable: poca variabilidad litológica; práctica habitual de cimentación directa con zapatas aisladas.";
  const motivosT2 = [];

  if (motivosT3.length > 0) {
    grupoTerreno = "T3";
    descripcionGrupo =
      "Desfavorable: requiere campaña geotécnica específica hasta estrato firme y evaluación de cimentaciones especiales o profundas.";
  } else {
    if (safeInput.variabilidad === "media" || Boolean(safeInput.heterogeneidad)) {
      motivosT2.push("Variabilidad / heterogeneidad moderada del terreno");
    }
    if (safeInput.cimentacionHabitual === "variada" || Boolean(safeInput.solucionesVariadas)) {
      motivosT2.push("Soluciones de cimentación variadas en la zona");
    }
    if (
      (rellenoEspesorM !== null && rellenoEspesorM > 0 && rellenoEspesorM <= 3.0) ||
      Boolean(safeInput.rellenoMenorIgual3m)
    ) {
      motivosT2.push("Presencia de rellenos antrópicos de espesor <= 3.0 m");
    }

    if (motivosT2.length > 0) {
      grupoTerreno = "T2";
      descripcionGrupo =
        "Intermedio: cierta variabilidad litológica, cimentaciones variadas en la zona o rellenos <= 3.0 m.";
    }
  }

  const tieneExpansivos = Boolean(safeInput.suelosExpansivos);
  const ensayosSugeridos = [];

  if (grupoTerreno === "T3") {
    warnings.push(
      "Grupo T3 detectado: el cuadro estándar del CTE no aplica; requiere campaña geotécnica específica hasta estrato firme y cimentaciones especiales/profundas."
    );
  }
  if (tieneExpansivos) {
    ensayosSugeridos.push(
      "Ensayo Lambe (cambio de volumen potencial)",
      "Presión de hinchamiento en edómetro",
      "Hinchamiento libre"
    );
    warnings.push(
      "Suelos expansivos marcados: se recomienda ejecutar ensayos Lambe, presión de hinchamiento en edómetro e hinchamiento libre."
    );
  }

  const sueloSalinoOAgresivo = Boolean(
    safeInput.suelo_salino_o_agresivo ||
    safeInput.sueloSalinoOAgresivo ||
    safeInput.presenciaSalesSolubles ||
    safeInput.tendenciaAcida ||
    (phSolucion !== null && phSolucion <= 8.5)
  );

  let alertaHormigon = null;
  if (sueloSalinoOAgresivo) {
    alertaHormigon =
      "Suelo salino o químicamente agresivo: vincular al módulo de Hormigón para especificar cementos/hormigones resistentes a agresividad química (sulfatos/ácidos, baja relación a/c).";
    warnings.push(alertaHormigon);
  }

  return makeResult(
    true,
    {
      grupoTerreno,
      descripcionGrupo,
      aplicaCuadroEstandarCte: grupoTerreno !== "T3",
      motivosT3,
      motivosT2,
      ensayosSugeridos,
      suelo_salino_o_agresivo: sueloSalinoOAgresivo,
      phSolucionSaturada: phSolucion,
      alertaHormigon
    },
    [],
    warnings
  );
}

/**
 * Consulta la tabla orientativa de presiones admisibles (Módulo 0B)
 * devolviendo equivalencias en kg/cm² y kN/m² y el aviso obligatorio.
 * @param {object} [filtro={}]
 */
export function consultarPresionAdmisible(filtro = {}) {
  const safeFiltro = filtro && typeof filtro === "object" ? filtro : {};
  let filas = PRESIONES_ADMISIBLES_CTE;

  if (safeFiltro.id) {
    filas = filas.filter((item) => item.id === safeFiltro.id);
  }
  if (safeFiltro.categoria) {
    const catLower = String(safeFiltro.categoria).trim().toLowerCase();
    filas = filas.filter((item) => item.categoria.toLowerCase() === catLower);
  }

  const items = filas.map((item) => ({
    ...item,
    minKgCm2: item.minMPa !== null ? mpaToKgCm2(item.minMPa) : null,
    maxKgCm2: item.maxMPa !== null ? mpaToKgCm2(item.maxMPa) : null,
    minKnM2: item.minMPa !== null ? mpaToKnM2(item.minMPa) : null,
    maxKnM2: item.maxMPa !== null ? mpaToKnM2(item.maxMPa) : null
  }));

  return makeResult(
    true,
    {
      avisoObligatorio: AVISO_PRESIONES_ADMISIBLES,
      items,
      seleccionado: items.length > 0 ? items[0] : null
    },
    [],
    [AVISO_PRESIONES_ADMISIBLES]
  );
}
