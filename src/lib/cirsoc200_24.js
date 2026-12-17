/**
 * Motor normativo puro CIRSOC 200-24 (Tecnología del Hormigón) / CIRSOC 201-2025
 * Resolución 11/2026 — República Argentina:
 * - Clases de hormigón Tabla 2.8 (H-15 simple y H-20 a H-110)
 * - Clases de exposición y durabilidad Tablas 2.1, 2.2 y 2.5 (incluye CL1, CL2 y Q4)
 * - Límites de material cementicio y pulverulento (art. 2.1.5, 4.1.5.2, 2.2.9.3, 2.2.10.2, Tabla 4.4)
 * - Resistencia media de diseño f'cr (art. 4.2.2.2, art. 4.2.2.3 y Tabla 4.5)
 * - Control de conformidad Cap. 6 y corrección por tamaño probetas 10x20 cm (art. 6.1.6.1 y 6.1.6.3)
 */

export const CIRSOC_200_24_CONCRETE_CLASSES = [
  { code: "H-15", fcMpa: 15, tipo: "simple", label: "H-15 (Simple · f'c = 15 MPa)" },
  { code: "H-20", fcMpa: 20, tipo: "estructural", label: "H-20 (f'c = 20 MPa)" },
  { code: "H-25", fcMpa: 25, tipo: "estructural", label: "H-25 (f'c = 25 MPa)" },
  { code: "H-30", fcMpa: 30, tipo: "estructural", label: "H-30 (f'c = 30 MPa)" },
  { code: "H-35", fcMpa: 35, tipo: "estructural", label: "H-35 (f'c = 35 MPa)" },
  { code: "H-40", fcMpa: 40, tipo: "estructural", label: "H-40 (f'c = 40 MPa)" },
  { code: "H-45", fcMpa: 45, tipo: "estructural", label: "H-45 (f'c = 45 MPa)" },
  { code: "H-50", fcMpa: 50, tipo: "estructural", label: "H-50 (f'c = 50 MPa)" },
  { code: "H-60", fcMpa: 60, tipo: "alta_resistencia", label: "H-60 (f'c = 60 MPa)" },
  { code: "H-70", fcMpa: 70, tipo: "alta_resistencia", label: "H-70 (f'c = 70 MPa)" },
  { code: "H-80", fcMpa: 80, tipo: "alta_resistencia", label: "H-80 (f'c = 80 MPa)" },
  { code: "H-90", fcMpa: 90, tipo: "alta_resistencia", label: "H-90 (f'c = 90 MPa)" },
  { code: "H-100", fcMpa: 100, tipo: "alta_resistencia", label: "H-100 (f'c = 100 MPa)" },
  { code: "H-110", fcMpa: 110, tipo: "alta_resistencia", label: "H-110 (f'c = 110 MPa)" }
];

export const CIRSOC_200_24_LIMITS = {
  minCementGeneralArmadoPret: 280.0,
  minCementQ3Q4: 380.0,
  maxCementicioTermico: 465.0,
  snMinimoMpa: 3.0,
  factorTamano10x20: 0.95,
  minProbetas10x20: 3
};

export const CIRSOC_PULVERULENTO_TABLA_4_4 = [
  { tmnMm: 13.2, maxKgM3: 480 },
  { tmnMm: 19.0, maxKgM3: 440 },
  { tmnMm: 26.5, maxKgM3: 410 },
  { tmnMm: 37.5, maxKgM3: 380 },
  { tmnMm: 53.0, maxKgM3: 350 }
];

export const CIRSOC_200_24_EXPOSURE_TABLE = {
  A1: {
    code: "A1",
    selectVal: "ninguna",
    simple: { maxWc: 0.60, minFc: 15, minCement: 220 },
    armado: { maxWc: 0.60, minFc: 20, minCement: 280 },
    pretensado: { maxWc: 0.60, minFc: 25, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ambiente interior seco / sin agresividad (Tabla 2.5)"
  },
  A2: {
    code: "A2",
    selectVal: "a2",
    simple: { maxWc: 0.60, minFc: 15, minCement: 220 },
    armado: { maxWc: 0.60, minFc: 20, minCement: 280 },
    pretensado: { maxWc: 0.60, minFc: 25, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Humedad media o exteriores protegidos (Tabla 2.5)"
  },
  A3: {
    code: "A3",
    selectVal: "a3",
    simple: { maxWc: 0.50, minFc: 20, minCement: 220 },
    armado: { maxWc: 0.50, minFc: 25, minCement: 280 },
    pretensado: { maxWc: 0.50, minFc: 30, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Exposición severa / ciclos de humedad y secado (Tabla 2.5)"
  },
  CL1: {
    code: "CL1",
    selectVal: "cl1",
    simple: { maxWc: 0.50, minFc: 25, minCement: 250 },
    armado: { maxWc: 0.50, minFc: 30, minCement: 280 },
    pretensado: { maxWc: 0.50, minFc: 35, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Cloruros de origen no marino · exposición moderada (Tabla 2.5)"
  },
  CL2: {
    code: "CL2",
    selectVal: "cl2",
    simple: { maxWc: 0.40, minFc: 35, minCement: 280 },
    armado: { maxWc: 0.40, minFc: 40, minCement: 280 },
    pretensado: { maxWc: 0.40, minFc: 45, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Cloruros severos o emanaciones de gas Cl₂ (Tabla 2.5)"
  },
  M1: {
    code: "M1",
    selectVal: "m1",
    simple: { maxWc: 0.50, minFc: 25, minCement: 250 },
    armado: { maxWc: 0.50, minFc: 30, minCement: 280 },
    pretensado: { maxWc: 0.50, minFc: 35, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ambiente marino aéreo / zona de brisa marina (Tabla 2.5)"
  },
  M2: {
    code: "M2",
    selectVal: "m2",
    simple: { maxWc: 0.45, minFc: 30, minCement: 280 },
    armado: { maxWc: 0.45, minFc: 35, minCement: 280 },
    pretensado: { maxWc: 0.45, minFc: 40, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ambiente marino sumergido permanente (Tabla 2.5)"
  },
  M3: {
    code: "M3",
    selectVal: "m3",
    simple: { maxWc: 0.40, minFc: 35, minCement: 280 },
    armado: { maxWc: 0.40, minFc: 40, minCement: 280 },
    pretensado: { maxWc: 0.40, minFc: 45, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ambiente marino en carrera de mareas o salpicaduras (Tabla 2.5)"
  },
  C1: {
    code: "C1",
    selectVal: "c1",
    simple: { maxWc: 0.45, minFc: 30, minCement: 280 },
    armado: { maxWc: 0.45, minFc: 30, minCement: 280 },
    pretensado: { maxWc: 0.45, minFc: 30, minCement: 280 },
    minAir: 5.0,
    requiereAireIncorporado: true,
    descripcion: "Congelación y deshielo moderado (aire incorporado Tabla 4.3)"
  },
  C2: {
    code: "C2",
    selectVal: "c2",
    simple: { maxWc: 0.40, minFc: 35, minCement: 280 },
    armado: { maxWc: 0.40, minFc: 35, minCement: 280 },
    pretensado: { maxWc: 0.40, minFc: 35, minCement: 280 },
    minAir: 6.0,
    requiereAireIncorporado: true,
    descripcion: "Congelación y deshielo severo con sales descongelantes (Tabla 4.3)"
  },
  Q1: {
    code: "Q1",
    selectVal: "q1",
    simple: { maxWc: 0.50, minFc: 30, minCement: 280 },
    armado: { maxWc: 0.50, minFc: 30, minCement: 280 },
    pretensado: { maxWc: 0.50, minFc: 35, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ataque químico débil / sulfatos moderados (Tabla 2.5)"
  },
  Q2: {
    code: "Q2",
    selectVal: "q2",
    simple: { maxWc: 0.45, minFc: 35, minCement: 280 },
    armado: { maxWc: 0.45, minFc: 35, minCement: 280 },
    pretensado: { maxWc: 0.45, minFc: 40, minCement: 280 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ataque químico moderado / sulfatos fuertes (Tabla 2.5)"
  },
  Q3: {
    code: "Q3",
    selectVal: "q3",
    simple: { maxWc: 0.40, minFc: 40, minCement: 380 },
    armado: { maxWc: 0.40, minFc: 40, minCement: 380 },
    pretensado: { maxWc: 0.40, minFc: 45, minCement: 380 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ataque químico muy fuerte · cementicio ≥ 380 kg/m³ (art. 2.2.9.3)"
  },
  Q4: {
    code: "Q4",
    selectVal: "q4",
    simple: { maxWc: 0.40, minFc: 40, minCement: 380 },
    armado: { maxWc: 0.40, minFc: 40, minCement: 380 },
    pretensado: { maxWc: 0.40, minFc: 45, minCement: 380 },
    minAir: 1.0,
    requiereAireIncorporado: false,
    descripcion: "Ácido biogénico en conductos cloacales a pelo libre · cementicio ≥ 380 kg/m³ (art. 2.2.10.2)"
  }
};

function isFiniteNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

export function normalizeCirsocExposureCode(raw) {
  const clean = String(raw || "").trim().toUpperCase();
  if (!clean || clean === "NINGUNA") return "A1";
  if (clean === "CL") return "CL1";
  if (clean === "H1") return "A3";
  return CIRSOC_200_24_EXPOSURE_TABLE[clean] ? clean : "A1";
}

export function mapLegacyExposureSelectValue(raw) {
  const code = normalizeCirsocExposureCode(raw);
  return CIRSOC_200_24_EXPOSURE_TABLE[code]?.selectVal || "ninguna";
}

export function getCirsocExposureRequirements(exposicion = "A1", tipoHormigon = "armado") {
  const code = normalizeCirsocExposureCode(exposicion);
  const entry = CIRSOC_200_24_EXPOSURE_TABLE[code] || CIRSOC_200_24_EXPOSURE_TABLE.A1;
  const kindRaw = String(tipoHormigon || "armado").trim().toLowerCase();
  const kind = ["simple", "armado", "pretensado"].includes(kindRaw) ? kindRaw : "armado";
  const spec = entry[kind] || entry.armado;

  return {
    code: entry.code,
    selectVal: entry.selectVal,
    tipoHormigon: kind,
    maxWc: spec.maxWc,
    minFc: spec.minFc,
    minCementKgM3: spec.minCement,
    maxCementicioTermicoKgM3: CIRSOC_200_24_LIMITS.maxCementicioTermico,
    minAirPct: entry.minAir,
    requiereAireIncorporado: entry.requiereAireIncorporado,
    descripcion: entry.descripcion
  };
}

export function getMaxPulverulentoTabla44(tmnMm) {
  const tmn = Number(tmnMm);
  if (!Number.isFinite(tmn) || tmn <= 0) return 440;
  for (const row of CIRSOC_PULVERULENTO_TABLA_4_4) {
    if (tmn <= row.tmnMm + 0.5) {
      return row.maxKgM3;
    }
  }
  return 350;
}

export function evaluarMaterialCementicioCirsoc({
  cementoKgM3,
  adicionesKgM3 = 0,
  pulverulentoTotalKgM3 = null,
  tmnMm = 19.0,
  exposicion = "A1",
  tipoHormigon = "armado"
} = {}) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(cementoKgM3) || cementoKgM3 < 0) {
    errors.push("El contenido de cemento (kg/m³) debe ser un número finito mayor o igual a 0.");
  }
  if (!isFiniteNum(adicionesKgM3) || adicionesKgM3 < 0) {
    errors.push("Las adiciones minerales (kg/m³) deben ser un número finito mayor o igual a 0.");
  }
  if (pulverulentoTotalKgM3 !== null && pulverulentoTotalKgM3 !== undefined && (!isFiniteNum(pulverulentoTotalKgM3) || pulverulentoTotalKgM3 < 0)) {
    errors.push("El contenido de material pulverulento (< 300 µm) debe ser mayor o igual a 0.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const req = getCirsocExposureRequirements(exposicion, tipoHormigon);
  const materialCementicioKgM3 = cementoKgM3 + adicionesKgM3;
  const maxPulv = getMaxPulverulentoTabla44(tmnMm);

  if (materialCementicioKgM3 < req.minCementKgM3 - 1e-6) {
    warnings.push(
      `Material cementicio (${materialCementicioKgM3.toFixed(1).replace(".", ",")} kg/m³) inferior al mínimo (${req.minCementKgM3} kg/m³) para exposición ${req.code} (${req.tipoHormigon}).`
    );
  }

  const superaLimiteTermico = materialCementicioKgM3 > CIRSOC_200_24_LIMITS.maxCementicioTermico + 1e-6;
  if (superaLimiteTermico) {
    warnings.push(
      `Alerta por fisuración térmica (CIRSOC 200-24 art. 2.1.5): el material cementicio total (${materialCementicioKgM3.toFixed(1).replace(".", ",")} kg/m³) supera 465 kg/m³.`
    );
  }

  let superaPulverulento = false;
  if (pulverulentoTotalKgM3 !== null && pulverulentoTotalKgM3 !== undefined && pulverulentoTotalKgM3 > maxPulv + 1e-6) {
    superaPulverulento = true;
    warnings.push(
      `Material pulverulento < 300 µm (${pulverulentoTotalKgM3.toFixed(1).replace(".", ",")} kg/m³) supera el máximo de Tabla 4.4 (${maxPulv} kg/m³ para TMN ${String(tmnMm).replace(".", ",")} mm).`
    );
  }

  return {
    ok: true,
    data: {
      cementoKgM3,
      adicionesKgM3,
      materialCementicioKgM3,
      minCementicioKgM3: req.minCementKgM3,
      maxCementicioTermicoKgM3: CIRSOC_200_24_LIMITS.maxCementicioTermico,
      superaLimiteTermico,
      maxPulverulentoKgM3: maxPulv,
      superaPulverulento
    },
    errors: [],
    warnings
  };
}

/**
 * Resistencia media de diseño f'cr (CIRSOC 200-24 art. 4.2.2.2, 4.2.2.3 y Tabla 4.5).
 */
export function calcularResistenciaDisenoFcr({
  fcMpa,
  modo = "MODO_1",
  snMpa = null
} = {}) {
  const errors = [];
  const warnings = [];
  const cleanModo = String(modo || "MODO_1").trim().toUpperCase();

  if (!isFiniteNum(fcMpa) || fcMpa <= 0 || fcMpa > 120) {
    errors.push("La resistencia especificada f'c debe ser mayor a 0 y menor o igual a 120 MPa.");
  }
  if (!["MODO_1", "MODO_2"].includes(cleanModo)) {
    errors.push("El modo debe ser MODO_1 o MODO_2.");
  }
  if (snMpa !== null && snMpa !== undefined && (!isFiniteNum(snMpa) || snMpa < 0 || snMpa > 30)) {
    errors.push("El desvío estándar sn debe estar entre 0 y 30 MPa.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  if (snMpa === null || snMpa === undefined) {
    let fcrSinSn = fcMpa + 10.0;
    if (fcMpa <= 20) fcrSinSn = fcMpa + 7.0;
    else if (fcMpa <= 35) fcrSinSn = fcMpa + 8.5;
    return {
      ok: true,
      data: {
        fcMpa,
        modo: cleanModo,
        usaTabla45: true,
        snIngresadoMpa: null,
        snAplicadoMpa: null,
        fcrMpa: fcrSinSn
      },
      errors: [],
      warnings
    };
  }

  const snAplicado = Math.max(CIRSOC_200_24_LIMITS.snMinimoMpa, snMpa);
  if (snMpa < CIRSOC_200_24_LIMITS.snMinimoMpa) {
    warnings.push("Desvío sn menor a 3,0 MPa: por art. 4.2.2.3 se adopta el mínimo de diseño sn = 3,0 MPa.");
  }

  let eq1 = 0;
  let eq2 = 0;
  if (cleanModo === "MODO_2") {
    eq1 = fcMpa + 5.0 + 1.34 * snAplicado;
    eq2 = fcMpa + 2.33 * snAplicado;
  } else if (fcMpa <= 35.0) {
    eq1 = fcMpa + 1.34 * snAplicado;
    eq2 = fcMpa + 2.33 * snAplicado - 3.5;
  } else {
    eq1 = fcMpa + 1.34 * snAplicado;
    eq2 = 0.90 * fcMpa + 2.33 * snAplicado;
  }

  return {
    ok: true,
    data: {
      fcMpa,
      modo: cleanModo,
      usaTabla45: false,
      snIngresadoMpa: snMpa,
      snAplicadoMpa: snAplicado,
      fcrMpa: Math.max(eq1, eq2)
    },
    errors: [],
    warnings
  };
}

/**
 * Conformidad estadística CIRSOC 200-24 Cap. 6 (art. 6.2.3.7 y 6.2.4).
 */
export function evaluarConformidadCirsoc200_24({
  fcMpa,
  modo = "MODO_1",
  mediasAmasadas = []
} = {}) {
  const errors = [];
  const warnings = [];
  const cleanModo = String(modo || "MODO_1").trim().toUpperCase();

  if (!isFiniteNum(fcMpa) || fcMpa <= 0 || fcMpa > 120) {
    errors.push("La resistencia especificada f'c debe ser mayor a 0 y menor o igual a 120 MPa.");
  }
  if (!["MODO_1", "MODO_2"].includes(cleanModo)) {
    errors.push("El modo debe ser MODO_1 o MODO_2.");
  }
  if (!Array.isArray(mediasAmasadas) || mediasAmasadas.length === 0) {
    errors.push("Debe ingresar al menos una media de ensayo.");
  } else if (mediasAmasadas.some((v) => !isFiniteNum(v) || v <= 0)) {
    errors.push("Todas las resistencias medias de amasada deben ser números finitos mayores a 0.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const reqMediaMovil3 = cleanModo === "MODO_2" ? fcMpa + 5.0 : fcMpa;
  const reqIndividual = cleanModo === "MODO_2"
    ? fcMpa
    : (fcMpa <= 35.0 ? Math.max(0, fcMpa - 3.5) : Math.max(0, fcMpa - 0.10 * fcMpa));

  const minIndividual = Math.min(...mediasAmasadas);
  const mediasMoviles3 = [];
  for (let i = 0; i <= mediasAmasadas.length - 3; i++) {
    mediasMoviles3.push((mediasAmasadas[i] + mediasAmasadas[i + 1] + mediasAmasadas[i + 2]) / 3.0);
  }
  const mediaGlobal = mediasAmasadas.reduce((a, b) => a + b, 0) / mediasAmasadas.length;

  const okIndividual = minIndividual >= reqIndividual - 1e-6;
  const okMediaMovil = mediasMoviles3.length > 0
    ? mediasMoviles3.every((m) => m >= reqMediaMovil3 - 1e-6)
    : mediaGlobal >= reqMediaMovil3 - 1e-6;

  if (mediasAmasadas.length < 3) {
    warnings.push("Se evaluaron menos de 3 amasadas; para media móvil completa se requieren al menos 3.");
  }

  return {
    ok: true,
    data: {
      modo: cleanModo,
      fcMpa,
      reqIndividualMpa: reqIndividual,
      reqMediaMovil3Mpa: reqMediaMovil3,
      minIndividualMpa: minIndividual,
      mediasMoviles3,
      conforme: okIndividual && okMediaMovil
    },
    errors: [],
    warnings
  };
}

/**
 * Corrección por efecto tamaño en probetas de 10x20 cm (CIRSOC 200-24 art. 6.1.6.1 y 6.1.6.3).
 */
export function corregirProbeta10x20Cirsoc({
  tensionMpa,
  molde = "150x300",
  cantidadCompaneras = 3
} = {}) {
  const errors = [];
  const warnings = [];
  if (!isFiniteNum(tensionMpa) || tensionMpa <= 0) {
    errors.push("La tensión medida debe ser mayor a 0 MPa.");
  }
  const cleanMolde = String(molde || "150x300").trim().toLowerCase();
  if (!["100x200", "150x300", "personalizado"].includes(cleanMolde)) {
    errors.push("Molde no válido.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const es10x20 = cleanMolde === "100x200";
  const factorTamano = es10x20 ? CIRSOC_200_24_LIMITS.factorTamano10x20 : 1.0;
  if (es10x20 && Number(cantidadCompaneras) < CIRSOC_200_24_LIMITS.minProbetas10x20) {
    warnings.push(
      "CIRSOC 200-24 art. 6.1.6.3: los ensayos con probetas de 10×20 cm requieren un mínimo de 3 probetas compañeras por amasada."
    );
  }

  return {
    ok: true,
    data: {
      molde: cleanMolde,
      factorTamano,
      tensionEquivalente15x30Mpa: tensionMpa * factorTamano,
      minProbetasRequeridas: es10x20 ? CIRSOC_200_24_LIMITS.minProbetas10x20 : 2
    },
    errors: [],
    warnings
  };
}

if (typeof window !== "undefined") {
  window.HormigonCirsoc200_24 = {
    CIRSOC_200_24_CONCRETE_CLASSES,
    CIRSOC_200_24_LIMITS,
    CIRSOC_PULVERULENTO_TABLA_4_4,
    CIRSOC_200_24_EXPOSURE_TABLE,
    normalizeCirsocExposureCode,
    mapLegacyExposureSelectValue,
    getCirsocExposureRequirements,
    getMaxPulverulentoTabla44,
    evaluarMaterialCementicioCirsoc,
    calcularResistenciaDisenoFcr,
    evaluarConformidadCirsoc200_24,
    corregirProbeta10x20Cirsoc
  };
}
