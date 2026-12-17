/**
 * Motor puro de Áridos y Reacción Álcali-Sílice (RAS) — CIRSOC 200-24 (Cap. 3 y Anexo A2-2):
 * - Compensación de finos pasa Nº 200 en agregado grueso (art. 3.2.4.3.c, Tablas 3.4 y 3.6)
 * - Granulometría de fino (Tabla 3.3, MF 2,3–3,1, variación ±0,20, no monogranularidad <= 45%)
 * - Husos granulométricos de grueso (Tabla 3.5: 7 husos oficiales)
 * - Calidad física: Los Ángeles (IRAM 1532), Lajosidad (IRAM 1687-1) y Elongación (IRAM 1687-2) (Tabla 3.7)
 * - Evaluador completo de RAS (Anexo A2-2: Tablas A2-2.1 a A2-2.9)
 * Cero DOM, cero dependencias externas y validación estricta de números finitos.
 */

export const CIRSOC_TABLA_3_3_FINO = {
  A: {
    9.5: [100, 100],
    4.75: [95, 100],
    2.36: [80, 100],
    1.18: [50, 85],
    0.6: [25, 60],
    0.3: [10, 30],
    0.15: [2, 10]
  },
  B: {
    9.5: [100, 100],
    4.75: [95, 100],
    2.36: [95, 100],
    1.18: [85, 100],
    0.6: [60, 85],
    0.3: [25, 60],
    0.15: [5, 15]
  },
  C: {
    9.5: [100, 100],
    4.75: [85, 100],
    2.36: [65, 85],
    1.18: [40, 65],
    0.6: [20, 45],
    0.3: [5, 25],
    0.15: [0, 10]
  }
};

export const CIRSOC_TABLA_3_5_GRUESO = {
  "53_475": {
    label: "53,0–4,75 mm (Huso 1 · TMN 53,0 mm)",
    tmnMm: 53.0,
    ranges: { 63.0: [100, 100], 53.0: [95, 100], 26.5: [35, 70], 13.2: [10, 30], 4.75: [0, 5] }
  },
  "375_475": {
    label: "37,5–4,75 mm (Huso 2 · TMN 37,5 mm)",
    tmnMm: 37.5,
    ranges: { 53.0: [100, 100], 37.5: [95, 100], 19.0: [35, 70], 9.5: [10, 30], 4.75: [0, 5] }
  },
  "265_475": {
    label: "26,5–4,75 mm (Huso 3 · TMN 26,5 mm)",
    tmnMm: 26.5,
    ranges: { 37.5: [100, 100], 26.5: [95, 100], 13.2: [25, 60], 4.75: [0, 10], 2.36: [0, 5] }
  },
  "190_475": {
    label: "19,0–4,75 mm (Huso 4 · TMN 19,0 mm)",
    tmnMm: 19.0,
    ranges: { 26.5: [100, 100], 19.0: [90, 100], 9.5: [20, 55], 4.75: [0, 10], 2.36: [0, 5] }
  },
  "132_475": {
    label: "13,2–4,75 mm (Huso 5 · TMN 13,2 mm)",
    tmnMm: 13.2,
    ranges: { 19.0: [100, 100], 13.2: [90, 100], 9.5: [40, 70], 4.75: [0, 15], 2.36: [0, 5] }
  },
  "53_265": {
    label: "53,0–26,5 mm (Huso 6 · TMN 53,0 mm)",
    tmnMm: 53.0,
    ranges: { 63.0: [100, 100], 53.0: [90, 100], 37.5: [35, 70], 26.5: [0, 15], 13.2: [0, 5] }
  },
  "375_190": {
    label: "37,5–19,0 mm (Huso 7 · TMN 37,5 mm)",
    tmnMm: 37.5,
    ranges: { 53.0: [100, 100], 37.5: [90, 100], 26.5: [20, 55], 19.0: [0, 15], 9.5: [0, 5] }
  }
};

export const CIRSOC_RAS_REGIONES_A2_2_2 = [
  { id: "buenos_aires_olavarria", label: "Buenos Aires — Olavarría (granito / milonita)", reactividad: "R2" },
  { id: "buenos_aires_tandil", label: "Buenos Aires — Tandil (granito / migmatita)", reactividad: "R1" },
  { id: "buenos_aires_bahia_blanca", label: "Buenos Aires — Bahía Blanca / Sierras Australes", reactividad: "R3" },
  { id: "entre_rios_uruguay", label: "Entre Ríos — Cuenca del Río Uruguay (silíceo / calcedonia)", reactividad: "R2" },
  { id: "misiones", label: "Misiones (basalto / cuarcita silícea)", reactividad: "R2" },
  { id: "corrientes", label: "Corrientes (arenas / cantos silíceos)", reactividad: "R2" },
  { id: "chaco", label: "Chaco (aluvial / cuarcítico)", reactividad: "R1" },
  { id: "mendoza", label: "Mendoza (gravas volcánicas / andesitas / riolitas)", reactividad: "R3" },
  { id: "tucuman", label: "Tucumán (cuarcita / arenisca)", reactividad: "R2" },
  { id: "salta", label: "Salta (gravas fluviales / volcánicas)", reactividad: "R2" },
  { id: "cordoba", label: "Córdoba (granitos / gneises)", reactividad: "R1" },
  { id: "san_luis", label: "San Luis (granitos / cuarcitas)", reactividad: "R1" },
  { id: "rio_negro", label: "Río Negro (gravas patagónicas volcánicas)", reactividad: "R3" },
  { id: "patagonia", label: "Patagonia Austral (cantos rodados volcánicos)", reactividad: "R3" },
  { id: "sin_datos", label: "Sin datos o cantera no clasificada (por defecto R3)", reactividad: "R3" }
];

const RAS_RIESGO_A2_2_3 = {
  seco_menor_090: { R0: 1, R1: 1, R2: 2, R3: 3 },
  seco_mayor_090: { R0: 1, R1: 2, R2: 3, R3: 4 },
  humedo_sumergido: { R0: 1, R1: 3, R2: 4, R3: 5 },
  humedo_alcalis_externos: { R0: 1, R1: 4, R2: 5, R3: 5 }
};

const RAS_PREVENCION_A2_2_5 = {
  1: { S1: "V", S2: "V", S3: "V", S4: "V" },
  2: { S1: "V", S2: "V", S3: "W", S4: "X" },
  3: { S1: "V", S2: "W", S3: "X", S4: "Y" },
  4: { S1: "W", S2: "X", S3: "Y", S4: "Z" },
  5: { S1: "X", S2: "Y", S3: "Z", S4: "ZZ" }
};

const RAS_TOPES_ALCALIS_A2_2_6 = {
  V: null,
  W: 3.0,
  X: 2.4,
  Y: 1.8,
  Z: 1.8,
  ZZ: 1.8
};

// Tablas A2-2.7 / A2-2.8 base para álcalis de cemento medio (0,70–1,00% Na2Oeq)
const RAS_ADICIONES_NOMINAL_A2_2_7 = {
  V: { cenizaVolantePct: 0, escoriaPct: 0, humoSilicePct: 0, requiereAdicion: false, nota: "Sin medidas preventivas adicionales (Nivel V)." },
  W: { cenizaVolantePct: 15, escoriaPct: 25, humoSilicePct: 5, requiereAdicion: false, nota: "Limitar álcalis ≤ 3,0 kg Na₂Oeq/m³ o emplear adición mineral activa." },
  X: { cenizaVolantePct: 20, escoriaPct: 35, humoSilicePct: 7, requiereAdicion: false, nota: "Limitar álcalis ≤ 2,4 kg Na₂Oeq/m³ o emplear adición mineral activa." },
  Y: { cenizaVolantePct: 25, escoriaPct: 50, humoSilicePct: 10, requiereAdicion: false, nota: "Limitar álcalis ≤ 1,8 kg Na₂Oeq/m³ o emplear adición mineral activa." },
  Z: { cenizaVolantePct: 25, escoriaPct: 50, humoSilicePct: 10, requiereAdicion: true, nota: "Combinar tope ≤ 1,8 kg Na₂Oeq/m³ + adición mineral activa obligatoria (Nivel Z)." },
  ZZ: { cenizaVolantePct: 30, escoriaPct: 60, humoSilicePct: 12, requiereAdicion: true, nota: "Nivel máximo ZZ: doble barrera o reemplazo de agregado reactivo obligatorio." }
};

function isFiniteNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

/**
 * Compensación de finos pasa Nº 200 en agregado grueso (CIRSOC 200-24 art. 3.2.4.3.c).
 * LFAG = 1 + PFAF * (LFAF - CFAF) / (100 - PFAF)
 */
export function calcularCompensacionLfag({
  pfafPct,
  cfafPct,
  cfagPct = null,
  desgasteSuperficial = false,
  arenaTrituracion = false,
  tipoGrueso = "piedra_partida"
} = {}) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(pfafPct) || pfafPct < 0 || pfafPct >= 100) {
    errors.push("El porcentaje de agregado fino PFAF debe estar entre 0 y < 100%.");
  }
  if (!isFiniteNum(cfafPct) || cfafPct < 0 || cfafPct > 100) {
    errors.push("El contenido real de finos en arena CFAF debe estar entre 0 y 100%.");
  }
  if (cfagPct !== null && cfagPct !== undefined && (!isFiniteNum(cfagPct) || cfagPct < 0 || cfagPct > 100)) {
    errors.push("El contenido real de finos en agregado grueso CFAG debe estar entre 0 y 100%.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const lfafBase = desgasteSuperficial ? 3.0 : 5.0;
  const lfafPct = lfafBase + (arenaTrituracion ? 2.0 : 0.0);
  const baseGruesoPct = tipoGrueso === "grava" ? 1.0 : 1.5;

  const lfagFormulaPct = 1.0 + (pfafPct * (lfafPct - cfafPct)) / (100.0 - pfafPct);
  const arenaCumple = cfafPct <= lfafPct + 1e-9;
  const lfagAdmisiblePct = arenaCumple ? Math.max(baseGruesoPct, lfagFormulaPct) : baseGruesoPct;

  if (!arenaCumple) {
    warnings.push(
      `La arena supera el límite Tabla 3.4 (CFAF = ${cfafPct.toFixed(2).replace(".", ",")}% > LFAF = ${lfafPct.toFixed(1).replace(".", ",")}%): no se permite compensación en el agregado grueso.`
    );
  }

  let cumpleGrueso = null;
  if (cfagPct !== null && cfagPct !== undefined) {
    cumpleGrueso = cfagPct <= lfagAdmisiblePct + 1e-9;
    if (!cumpleGrueso) {
      warnings.push(
        `El fino del grueso CFAG (${cfagPct.toFixed(2).replace(".", ",")}%) supera el admisible compensado LFAG (${lfagAdmisiblePct.toFixed(2).replace(".", ",")}%).`
      );
    }
  }

  return {
    ok: true,
    data: {
      pfafPct,
      cfafPct,
      cfagPct: cfagPct ?? null,
      lfafPct,
      baseGruesoPct,
      lfagFormulaPct,
      lfagAdmisiblePct,
      arenaCumple,
      cumpleGrueso
    },
    errors: [],
    warnings
  };
}

/**
 * Validación granulométrica del agregado fino (CIRSOC 200-24 art. 3.2.3.2 y Tabla 3.3).
 * Incluye control de MF [2,3; 3,1], variación <= ±0,20 y no monogranularidad <= 45%.
 */
export function verificarGranulometriaFinoCirsoc({
  mf,
  mfDosificacion = null,
  retenidosParcialesPct = []
} = {}) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(mf) || mf < 0 || mf > 8) {
    errors.push("El Módulo de Finura (MF) del fino debe ser un número finito válido.");
  }
  if (mfDosificacion !== null && mfDosificacion !== undefined && (!isFiniteNum(mfDosificacion) || mfDosificacion < 0 || mfDosificacion > 8)) {
    errors.push("El MF de dosificación debe ser un número finito válido.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const mfEnRango = mf >= 2.3 - 1e-6 && mf <= 3.1 + 1e-6;
  if (!mfEnRango) {
    warnings.push(
      `MF = ${mf.toFixed(2).replace(".", ",")} fuera del rango recomendado CIRSOC 200-24 art. 3.2.3.2 (2,30 a 3,10).`
    );
  }

  let variacionMf = null;
  let superaVariacionMf = false;
  if (mfDosificacion !== null && mfDosificacion !== undefined) {
    variacionMf = mf - mfDosificacion;
    superaVariacionMf = Math.abs(variacionMf) > 0.20 + 1e-6;
    if (superaVariacionMf) {
      warnings.push(
        `Variación de MF (${variacionMf >= 0 ? "+" : ""}${variacionMf.toFixed(2).replace(".", ",")}) supera ±0,20 respecto a la dosificación de referencia: requiere reajuste de mezcla.`
      );
    }
  }

  const tamicesExcedidos = [];
  let maxRetenidoParcialPct = 0;
  for (const item of Array.isArray(retenidosParcialesPct) ? retenidosParcialesPct : []) {
    const pct = Number(item?.pct ?? item?.retenidoPct);
    if (!Number.isFinite(pct) || pct < 0) continue;
    if (pct > maxRetenidoParcialPct) maxRetenidoParcialPct = pct;
    if (pct > 45.0 + 1e-6) {
      tamicesExcedidos.push({ tamiz: String(item?.tamiz || "Tamiz"), pct });
    }
  }
  const esMonogranular = tamicesExcedidos.length > 0;
  if (esMonogranular) {
    const desc = tamicesExcedidos.map((t) => `${t.tamiz} (${t.pct.toFixed(1).replace(".", ",")}%)`).join(", ");
    warnings.push(
      `Arena potencialmente monogranular / discontinua (retenido parcial > 45% entre tamices consecutivos): ${desc}.`
    );
  }

  return {
    ok: true,
    data: {
      mf,
      mfEnRango,
      mfDosificacion: mfDosificacion ?? null,
      variacionMf,
      superaVariacionMf,
      maxRetenidoParcialPct,
      esMonogranular,
      tamicesExcedidos
    },
    errors: [],
    warnings
  };
}

/**
 * Verifica pasantes del agregado grueso contra uno de los 7 husos de Tabla 3.5.
 */
export function verificarHusoGruesoCirsoc(husoId, pasantesPorTamiz = {}) {
  const huso = CIRSOC_TABLA_3_5_GRUESO[husoId];
  if (!huso) {
    return { ok: false, errors: ["Huso granulométrico de Tabla 3.5 inválido."], warnings: [] };
  }
  const evaluados = [];
  const fueraDeHuso = [];

  for (const [abStr, [minP, maxP]] of Object.entries(huso.ranges)) {
    const ab = Number(abStr);
    const matchKey = Object.keys(pasantesPorTamiz || {}).find((k) => Math.abs(Number(k) - ab) < 0.05);
    if (!matchKey) continue;
    const passVal = Number(pasantesPorTamiz[matchKey]);
    if (!Number.isFinite(passVal)) continue;
    const ok = passVal >= minP - 1e-6 && passVal <= maxP + 1e-6;
    evaluados.push({ aberturaMm: ab, pasantePct: passVal, minPct: minP, maxPct: maxP, ok });
    if (!ok) {
      fueraDeHuso.push(`${abStr.replace(".", ",")} mm (${passVal.toFixed(1).replace(".", ",")}% fuera de [${minP}–${maxP}%])`);
    }
  }

  const warnings = fueraDeHuso.length > 0
    ? [`Huso ${huso.label}: fuera de rango en ${fueraDeHuso.join("; ")}.`]
    : [];

  return {
    ok: true,
    data: {
      husoId,
      label: huso.label,
      tmnMm: huso.tmnMm,
      evaluados,
      cumpleHuso: evaluados.length > 0 ? fueraDeHuso.length === 0 : null
    },
    errors: [],
    warnings
  };
}

/**
 * Verificación de forma y abrasión (CIRSOC 200-24 Tabla 3.7 y art. 3.2.4.5).
 */
export function verificarFormaAbrasionCirsoc({
  losAngelesPct = null,
  lajosidadPct = null,
  elongacionPct = null,
  expuestoAbrasion = false,
  fcMpa = 30
} = {}) {
  const errors = [];
  const warnings = [];
  const fc = isFiniteNum(fcMpa) && fcMpa > 0 ? fcMpa : 30;
  const esAltaResistencia = fc >= 50.0;

  const limLA = expuestoAbrasion ? 30.0 : 50.0;
  const limLajas = esAltaResistencia ? 25.0 : 30.0;
  const limElong = esAltaResistencia ? 40.0 : 45.0;

  for (const [val, lbl] of [
    [losAngelesPct, "Desgaste Los Ángeles (%)"],
    [lajosidadPct, "Índice de Lajosidad (%)"],
    [elongacionPct, "Índice de Elongación (%)"]
  ]) {
    if (val !== null && val !== undefined && (!isFiniteNum(val) || val < 0 || val > 100)) {
      errors.push(`${lbl} debe estar entre 0 y 100%.`);
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const cumpleLA = losAngelesPct !== null && losAngelesPct !== undefined ? losAngelesPct <= limLA + 1e-9 : null;
  const cumpleLajas = lajosidadPct !== null && lajosidadPct !== undefined ? lajosidadPct <= limLajas + 1e-9 : null;
  const cumpleElong = elongacionPct !== null && elongacionPct !== undefined ? elongacionPct <= limElong + 1e-9 : null;

  if (cumpleLA === false) {
    warnings.push(`Desgaste Los Ángeles (${losAngelesPct.toFixed(1).replace(".", ",")}%) supera el límite CIRSOC 200-24 (${limLA}%).`);
  }
  if (cumpleLajas === false) {
    warnings.push(`Índice de Lajosidad IRAM 1687-1 (${lajosidadPct.toFixed(1).replace(".", ",")}%) supera ${limLajas}% (${esAltaResistencia ? "≥ H-50" : "uso general"}).`);
  }
  if (cumpleElong === false) {
    warnings.push(`Índice de Elongación IRAM 1687-2 (${elongacionPct.toFixed(1).replace(".", ",")}%) supera ${limElong}% (${esAltaResistencia ? "≥ H-50" : "uso general"}).`);
  }

  return {
    ok: true,
    data: {
      fcMpa: fc,
      esAltaResistencia,
      limites: {
        losAngelesMaxPct: limLA,
        lajosidadMaxPct: limLajas,
        elongacionMaxPct: limElong
      },
      resultados: {
        cumpleLA,
        cumpleLajas,
        cumpleElong
      }
    },
    errors: [],
    warnings
  };
}

/**
 * Clasificación de reactividad potencial RAS por ensayo (Tabla A2-2.1).
 */
export function clasificarReactividadRasPorEnsayo({ metodo = "IRAM_1674", expansionPct } = {}) {
  if (!isFiniteNum(expansionPct) || expansionPct < 0 || expansionPct > 10) {
    return { ok: false, errors: ["La expansión del ensayo RAS (%) debe ser un número finito entre 0 y 10%."], warnings: [] };
  }
  const m = String(metodo || "IRAM_1674").trim().toUpperCase();
  let reactividad = "R3";
  if (m === "IRAM_1674") {
    if (expansionPct < 0.10) reactividad = "R0";
    else if (expansionPct < 0.30) reactividad = "R1";
    else if (expansionPct < 0.45) reactividad = "R2";
    else reactividad = "R3";
  } else if (m === "IRAM_1700_60C" || m === "IRAM_1700_38C") {
    if (expansionPct < 0.04) reactividad = "R0";
    else if (expansionPct < 0.12) reactividad = "R1";
    else if (expansionPct < 0.24) reactividad = "R2";
    else reactividad = "R3";
  } else {
    return { ok: false, errors: ["Método de ensayo RAS no reconocido."], warnings: [] };
  }

  return { ok: true, data: { metodo: m, expansionPct, reactividad }, errors: [], warnings: [] };
}

/**
 * Flujo completo Anexo A2-2 CIRSOC 200-24:
 * Reactividad (R0–R3) -> Riesgo (1–5) -> Estructura (S1–S4) -> Nivel Prevención (V–ZZ) -> Prescripción.
 */
export function evaluarRasAnexoA22({
  modo = "region",
  metodoEnsayo = "IRAM_1674",
  expansionPct = null,
  regionId = "buenos_aires_olavarria",
  exposicion = "humedo_sumergido",
  claseEstructura = "S3",
  alcalisCemento = "070_100"
} = {}) {
  const errors = [];
  const warnings = [];
  const cleanModo = String(modo || "region").toLowerCase();

  let reactividad = "R3";
  let origenReactividad = "";

  if (cleanModo === "ensayo") {
    const rEns = clasificarReactividadRasPorEnsayo({ metodo: metodoEnsayo, expansionPct });
    if (!rEns.ok) return rEns;
    reactividad = rEns.data.reactividad;
    origenReactividad = `Ensayo ${rEns.data.metodo} (${expansionPct.toFixed(3).replace(".", ",")}%)`;
  } else {
    const reg = CIRSOC_RAS_REGIONES_A2_2_2.find((r) => r.id === regionId)
      || CIRSOC_RAS_REGIONES_A2_2_2.find((r) => r.id === "sin_datos");
    reactividad = reg.reactividad;
    origenReactividad = `Tabla A2-2.2 · ${reg.label}`;
    if (reg.id === "sin_datos") {
      warnings.push("Sin datos petrográficos ni de expansión: por defecto Anexo A2-2 adopta reactividad máxima R3.");
    }
  }

  const expRow = RAS_RIESGO_A2_2_3[exposicion];
  if (!expRow) {
    errors.push("Condición de exposición / tamaño RAS inválida (Tabla A2-2.3).");
  }
  const cleanStruct = String(claseEstructura || "S3").trim().toUpperCase();
  if (!["S1", "S2", "S3", "S4"].includes(cleanStruct)) {
    errors.push("Clase de estructura inválida (debe ser S1, S2, S3 o S4 según Tabla A2-2.4).");
  }
  const cleanAlc = ["lt_070", "070_100", "100_125"].includes(alcalisCemento) ? alcalisCemento : "070_100";

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const riesgo = expRow[reactividad] || 5;
  const nivelPrevencion = RAS_PREVENCION_A2_2_5[riesgo]?.[cleanStruct] || "ZZ";
  const topeAlcalisKgM3 = RAS_TOPES_ALCALIS_A2_2_6[nivelPrevencion] ?? null;

  const baseAd = RAS_ADICIONES_NOMINAL_A2_2_7[nivelPrevencion] || RAS_ADICIONES_NOMINAL_A2_2_7.ZZ;
  let cenizaDelta = 0;
  let escoriaDelta = 0;
  let siliceDelta = 0;
  if (nivelPrevencion !== "V") {
    if (cleanAlc === "lt_070") {
      cenizaDelta = -5;
      escoriaDelta = -5;
      siliceDelta = -2;
    } else if (cleanAlc === "100_125") {
      cenizaDelta = 5;
      escoriaDelta = 10;
      siliceDelta = 2;
    }
  }

  const cenizaMinPct = baseAd.cenizaVolantePct > 0 ? Math.max(10, baseAd.cenizaVolantePct + cenizaDelta) : 0;
  const escoriaMinPct = baseAd.escoriaPct > 0 ? Math.max(20, baseAd.escoriaPct + escoriaDelta) : 0;
  const siliceMinPct = baseAd.humoSilicePct > 0 ? Math.max(4, baseAd.humoSilicePct + siliceDelta) : 0;

  return {
    ok: true,
    data: {
      reactividad,
      origenReactividad,
      riesgo,
      exposicion,
      claseEstructura: cleanStruct,
      nivelPrevencion,
      topeAlcalisKgM3,
      alcalisCemento: cleanAlc,
      adicionesMinPct: {
        cenizaVolante: cenizaMinPct,
        escoria: escoriaMinPct,
        humoSilice: siliceMinPct
      },
      requiereAdicionObligatoria: baseAd.requiereAdicion,
      prescripcionTexto: baseAd.nota
    },
    errors: [],
    warnings
  };
}

if (typeof window !== "undefined") {
  window.HormigonCirsoc200_24Aridos = {
    CIRSOC_TABLA_3_3_FINO,
    CIRSOC_TABLA_3_5_GRUESO,
    CIRSOC_RAS_REGIONES_A2_2_2,
    calcularCompensacionLfag,
    verificarGranulometriaFinoCirsoc,
    verificarHusoGruesoCirsoc,
    verificarFormaAbrasionCirsoc,
    clasificarReactividadRasPorEnsayo,
    evaluarRasAnexoA22
  };
}
