/**
 * Motor puro de Clima, Durabilidad Avanzada y Hormigón Autocompactante (HAC)
 * Reglamento CIRSOC 200-24 (Cap. 2, 4, 5, 9.2 y Anexo A5-1) — República Argentina.
 * Cero DOM, cero dependencias externas y validación estricta de números finitos.
 */

export const CIRSOC_CONSISTENCIA_TABLA_4_1_4_2 = {
  seca: { label: "Seca (Asentamiento 2–5 cm)", minCm: 2.0, maxCm: 5.0, tolCm: 1.0, tipoEnsayo: "Asentamiento" },
  plastica: { label: "Plástica (Asentamiento 5–10 cm)", minCm: 5.0, maxCm: 10.0, tolCm: 2.0, tipoEnsayo: "Asentamiento" },
  muy_plastica: { label: "Muy plástica (Asentamiento 10–15 cm)", minCm: 10.0, maxCm: 15.0, tolCm: 2.0, tipoEnsayo: "Asentamiento" },
  fluida: { label: "Fluida (Asentamiento 15–18 cm)", minCm: 15.0, maxCm: 18.0, tolCm: 3.0, tipoEnsayo: "Asentamiento" },
  muy_fluida: { label: "Muy fluida (Extendido 60–65 cm)", minCm: 60.0, maxCm: 65.0, tolCm: 2.0, tipoEnsayo: "Extendido" }
};

export const CIRSOC_HAC_EXTENDIDO_9_2 = {
  horizontal_comun: { label: "Elementos horizontales comunes (560 ± 50 mm)", objetivoMm: 560, tolMm: 50 },
  vertical_comun: { label: "Elementos verticales comunes (630 ± 50 mm)", objetivoMm: 630, tolMm: 50 },
  denso_o_visto: { label: "Muy densamente armados / Hormigón visto (700 ± 50 mm)", objetivoMm: 700, tolMm: 50 }
};

function isFiniteNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function fmt(val, dec = 2) {
  return Number(val).toFixed(dec).replace(".", ",");
}

/**
 * Balance térmico del hormigón fresco (CIRSOC 200-24 Cap. 5 / Anexo A5-1, Ec. 5-1 y 5-2).
 */
export function calcularTemperaturaMezclaCirsoc({
  pc = 350,
  tc = 25,
  paf = 780,
  taf = 22,
  pag = 1050,
  tag = 22,
  pafs = 0,
  pags = 0,
  pa = 175,
  ta = 20,
  ph = 0,
  menorDimensionCm = 40
} = {}) {
  const errors = [];
  const warnings = [];

  for (const [val, name] of [
    [pc, "Peso cemento Pc"],
    [paf, "Peso agregado fino Paf"],
    [pag, "Peso agregado grueso Pag"],
    [pafs, "Agua libre en arena Pafs"],
    [pags, "Agua libre en grueso Pags"],
    [pa, "Agua líquida de mezclado Pa"],
    [ph, "Peso de hielo en escamas Ph"]
  ]) {
    if (!isFiniteNum(val) || val < 0) {
      errors.push(`${name} debe ser mayor o igual a 0.`);
    }
  }
  for (const [val, name] of [
    [tc, "Temperatura cemento Tc"],
    [taf, "Temperatura agregado fino Taf"],
    [tag, "Temperatura agregado grueso Tag"],
    [ta, "Temperatura agua Ta"]
  ]) {
    if (!isFiniteNum(val) || val < -40 || val > 95) {
      errors.push(`${name} debe estar entre -40 °C y 95 °C.`);
    }
  }
  if (!isFiniteNum(menorDimensionCm) || menorDimensionCm <= 0) {
    errors.push("La menor dimensión lineal del elemento debe ser mayor a 0 cm.");
  }

  const denom = 0.22 * (pc + paf + pag) + pa + pafs + pags + ph;
  if (denom <= 0) {
    errors.push("La masa térmica total de la mezcla debe ser mayor a 0.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  // Ec. 5-2: corrección de calor latente si la humedad superficial del agregado está congelada (< 0 °C)
  const finoCongelado = taf < 0 && pafs > 0;
  const gruesoCongelado = tag < 0 && pags > 0;
  const eAfs = finoCongelado ? pafs * (0.50 * taf - 80.0) : pafs * taf;
  const eAgs = gruesoCongelado ? pags * (0.50 * tag - 80.0) : pags * tag;

  const num = 0.22 * (pc * tc + paf * taf + pag * tag) + pa * ta + eAfs + eAgs - 80.0 * ph;
  const tempMezclaC = num / denom;

  // Tabla 5.1: temperatura mínima en tiempo frío según menor dimensión lineal
  let tMinFrioC = 5.0;
  if (menorDimensionCm < 30) tMinFrioC = 13.0;
  else if (menorDimensionCm <= 90) tMinFrioC = 10.0;
  else if (menorDimensionCm <= 180) tMinFrioC = 7.0;

  // Art. 5.2.2.1: temperatura máxima en tiempo cálido
  const tMaxCalidoC = menorDimensionCm <= 30 ? 35.0 : 32.0;

  const cumpleTiempoFrio = tempMezclaC >= tMinFrioC - 1e-6;
  const cumpleTiempoCalido = tempMezclaC <= tMaxCalidoC + 1e-6;

  if (!cumpleTiempoFrio) {
    warnings.push(
      `Temperatura de mezcla (${fmt(tempMezclaC, 1)} °C) por debajo del mínimo de Tabla 5.1 (${fmt(tMinFrioC, 0)} °C para espesor ${fmt(menorDimensionCm, 0)} cm).`
    );
  }
  if (!cumpleTiempoCalido) {
    warnings.push(
      `Temperatura de mezcla (${fmt(tempMezclaC, 1)} °C) supera el máximo art. 5.2.2.1 (${fmt(tMaxCalidoC, 0)} °C).`
    );
  }
  if (finoCongelado || gruesoCongelado) {
    warnings.push("Se aplicó corrección por hielo en agregados a < 0 °C (CIRSOC 200-24 Ec. 5-2).");
  }

  return {
    ok: true,
    data: {
      tempMezclaC,
      tMinFrioC,
      tMaxCalidoC,
      cumpleTiempoFrio,
      cumpleTiempoCalido,
      usoHieloEscamas: ph > 0,
      aplicoEc52Congelado: finoCongelado || gruesoCongelado
    },
    errors: [],
    warnings
  };
}

/**
 * Velocidad de evaporación superficial de agua (CIRSOC 200-24 Ec. 5-4 y C 5.2.6.2).
 */
export function calcularEvaporacionSuperficialCirsoc({
  thC = 25,
  taC = 25,
  hrPct = 50,
  vientoKmh = 15
} = {}) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(thC) || thC < -18 || thC > 80) {
    errors.push("La temperatura del hormigón Th debe estar entre -18 °C y 80 °C.");
  }
  if (!isFiniteNum(taC) || taC < -18 || taC > 80) {
    errors.push("La temperatura del aire Ta debe estar entre -18 °C y 80 °C.");
  }
  if (!isFiniteNum(hrPct) || hrPct < 0 || hrPct > 100) {
    errors.push("La humedad relativa HR debe estar entre 0 y 100%.");
  }
  if (!isFiniteNum(vientoKmh) || vientoKmh < 0 || vientoKmh > 200) {
    errors.push("La velocidad del viento V debe estar entre 0 y 200 km/h.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const termH = Math.pow(thC + 18.0, 2.5);
  const termA = (hrPct / 100.0) * Math.pow(taC + 18.0, 2.5);
  const rawE = 5.0 * (termH - termA) * (vientoKmh + 4.0) * 1e-6;
  const evaporacionKgM2H = Math.max(0.0, rawE);

  let nivelRiesgo = "normal";
  let recomendacion = "Riesgo bajo (< 0,5 kg/m²·h): aplicar curado estándar inmediatamente tras terminación.";
  if (evaporacionKgM2H >= 1.0 - 1e-9) {
    nivelRiesgo = "critico";
    recomendacion = "RIESGO CRÍTICO (≥ 1,0 kg/m²·h): fisuración plástica muy probable; usar barreras cortaviento, neblina humectante o retardador de evaporación y enfriar mezcla.";
    warnings.push(recomendacion);
  } else if (evaporacionKgM2H >= 0.5 - 1e-9) {
    nivelRiesgo = "precaucion";
    recomendacion = "PRECAUCIÓN (0,5–1,0 kg/m²·h): proteger superficie contra viento y sol e iniciar curado húmedo sin demoras.";
    warnings.push(recomendacion);
  }

  return {
    ok: true,
    data: {
      evaporacionKgM2H,
      nivelRiesgo,
      recomendacion
    },
    errors: [],
    warnings
  };
}

/**
 * Topes de cloruros solubles en agua (CIRSOC 200-24 Tabla 2.6, IRAM 1857).
 */
export function obtenerTopeClorurosTabla26({
  tipoHormigon = "armado_normal",
  exposicion = "A2",
  presenciaClorurosEnQ = false,
  clorurosMedidosPct = null
} = {}) {
  const errors = [];
  const warnings = [];
  const exp = String(exposicion || "A2").trim().toUpperCase();
  const tipo = String(tipoHormigon || "armado_normal").trim().toLowerCase();

  if (!["sin_armar", "armado_normal", "armado_vapor", "pretensado"].includes(tipo)) {
    errors.push("Tipo de hormigón/curado inválido para Tabla 2.6.");
  }
  if (clorurosMedidosPct !== null && clorurosMedidosPct !== undefined && (!isFiniteNum(clorurosMedidosPct) || clorurosMedidosPct < 0 || clorurosMedidosPct > 5)) {
    errors.push("El porcentaje de ion cloruro medido debe estar entre 0 y 5% en masa de cemento.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  let limitePct = 0.30;
  if (tipo === "sin_armar") {
    limitePct = 1.20;
  } else if (tipo === "pretensado") {
    limitePct = 0.06;
  } else if (tipo === "armado_vapor") {
    limitePct = 0.10;
  } else {
    const expCriticaCl = new Set(["CL1", "CL2", "M1", "M2", "M3", "C2"]);
    const expQ = new Set(["Q1", "Q2", "Q3", "Q4"]);
    if (expCriticaCl.has(exp) || (expQ.has(exp) && Boolean(presenciaClorurosEnQ))) {
      limitePct = 0.15;
    } else {
      limitePct = 0.30;
    }
  }

  let cumple = null;
  if (clorurosMedidosPct !== null && clorurosMedidosPct !== undefined) {
    cumple = clorurosMedidosPct <= limitePct + 1e-9;
    if (!cumple) {
      warnings.push(
        `Cloruros solubles (${fmt(clorurosMedidosPct, 3)}%) superan el tope de Tabla 2.6 (${fmt(limitePct, 2)}% m/m cemento).`
      );
    }
  }

  return {
    ok: true,
    data: {
      tipoHormigon: tipo,
      exposicion: exp,
      limitePct,
      clorurosMedidosPct: clorurosMedidosPct ?? null,
      cumple
    },
    errors: [],
    warnings
  };
}

/**
 * Succión capilar (art. 2.2.15.1, IRAM 1871) y penetración de agua a presión (art. 2.2.15.2, IRAM 1554).
 */
export function evaluarSuccionYPenetracionCirsoc({
  amc = 0.45,
  s025 = null,
  s05 = null,
  penMaxMm = null,
  penMediaMm = null
} = {}) {
  const errors = [];
  const warnings = [];

  if (!isFiniteNum(amc) || amc < 0.20 || amc > 1.00) {
    errors.push("La relación a/mc debe estar entre 0,20 y 1,00.");
  }
  for (const [val, lbl] of [
    [s025, "Capacidad de succión capilar S0,25"],
    [s05, "Velocidad de succión capilar S0,5"],
    [penMaxMm, "Penetración máxima de agua"],
    [penMediaMm, "Penetración media de agua"]
  ]) {
    if (val !== null && val !== undefined && (!isFiniteNum(val) || val < 0)) {
      errors.push(`${lbl} debe ser mayor o igual a 0.`);
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  let s025Max = 200.0;
  let s05Max = 8.0;
  if (amc <= 0.45 + 1e-6) {
    s025Max = 120.0;
    s05Max = 4.0;
  } else if (amc <= 0.50 + 1e-6) {
    s025Max = 160.0;
    s05Max = 6.0;
  }

  const penMaxLimMm = 50.0;
  const penMediaLimMm = 30.0;

  const cumpleS025 = s025 !== null && s025 !== undefined ? s025 <= s025Max + 1e-9 : null;
  const cumpleS05 = s05 !== null && s05 !== undefined ? s05 <= s05Max + 1e-9 : null;
  const cumplePenMax = penMaxMm !== null && penMaxMm !== undefined ? penMaxMm <= penMaxLimMm + 1e-9 : null;
  const cumplePenMedia = penMediaMm !== null && penMediaMm !== undefined ? penMediaMm <= penMediaLimMm + 1e-9 : null;

  if (cumpleS025 === false) warnings.push(`S0,25 (${fmt(s025, 1)} g/m²) supera el máximo (${fmt(s025Max, 0)} g/m² para a/mc ≤ ${fmt(amc, 2)}).`);
  if (cumpleS05 === false) warnings.push(`S0,5 (${fmt(s05, 2)} g/m²·s¹/²) supera el máximo (${fmt(s05Max, 1)}).`);
  if (cumplePenMax === false) warnings.push(`Penetración máxima (${fmt(penMaxMm, 1)} mm) supera 50 mm (IRAM 1554 / art. 2.2.15.2).`);
  if (cumplePenMedia === false) warnings.push(`Penetración media (${fmt(penMediaMm, 1)} mm) supera 30 mm (IRAM 1554 / art. 2.2.15.2).`);

  return {
    ok: true,
    data: {
      amc,
      limites: { s025Max, s05Max, penMaxLimMm, penMediaLimMm },
      cumpleSuccion: (cumpleS025 === false || cumpleS05 === false) ? false : ((cumpleS025 !== null || cumpleS05 !== null) ? true : null),
      cumplePenetracion: (cumplePenMax === false || cumplePenMedia === false) ? false : ((cumplePenMax !== null || cumplePenMedia !== null) ? true : null)
    },
    errors: [],
    warnings
  };
}

/**
 * Tolerancias de asentamiento y extendido (CIRSOC 200-24 Tablas 4.1 y 4.2).
 */
export function evaluarConsistenciaCirsoc({
  claseConsistencia = "plastica",
  valorNominalCm = 8.0,
  valorMedidoCm = null
} = {}) {
  const spec = CIRSOC_CONSISTENCIA_TABLA_4_1_4_2[claseConsistencia];
  if (!spec) {
    return { ok: false, errors: ["Clase de consistencia inválida (Tablas 4.1 / 4.2)."], warnings: [] };
  }
  if (!isFiniteNum(valorNominalCm) || valorNominalCm <= 0) {
    return { ok: false, errors: ["El valor nominal (cm) debe ser mayor a 0."], warnings: [] };
  }
  if (valorMedidoCm !== null && valorMedidoCm !== undefined && (!isFiniteNum(valorMedidoCm) || valorMedidoCm < 0)) {
    return { ok: false, errors: ["El valor medido (cm) debe ser mayor o igual a 0."], warnings: [] };
  }

  const warnings = [];
  const nominalEnClase = valorNominalCm >= spec.minCm - 1e-6 && valorNominalCm <= spec.maxCm + 1e-6;
  if (!nominalEnClase) {
    warnings.push(`Valor nominal (${fmt(valorNominalCm, 1)} cm) fuera del rango típico de clase ${spec.label}.`);
  }

  let cumpleTolerancia = null;
  if (valorMedidoCm !== null && valorMedidoCm !== undefined) {
    cumpleTolerancia = Math.abs(valorMedidoCm - valorNominalCm) <= spec.tolCm + 1e-9;
    if (!cumpleTolerancia) {
      warnings.push(
        `Consistencia medida (${fmt(valorMedidoCm, 1)} cm) fuera de tolerancia ${fmt(valorNominalCm, 1)} ± ${fmt(spec.tolCm, 1)} cm.`
      );
    }
  }

  return {
    ok: true,
    data: {
      claseConsistencia,
      ...spec,
      valorNominalCm,
      valorMedidoCm: valorMedidoCm ?? null,
      nominalEnClase,
      cumpleTolerancia
    },
    errors: [],
    warnings
  };
}

/**
 * Verificador de Hormigón Autocompactante — HAC (CIRSOC 200-24 art. 9.2).
 */
export function verificarHacCirsoc({
  tipoElemento = "vertical_comun",
  extendidoMm = 630,
  iev = 0,
  hormigonVisto = false,
  conoInvertido = false,
  t50Seg = null,
  anilloJMm = null,
  altaCongestion = false,
  segregacionEstaticaPct = null,
  tmnMm = 19.0
} = {}) {
  const errors = [];
  const warnings = [];
  const rechazos = [];

  const elemSpec = CIRSOC_HAC_EXTENDIDO_9_2[tipoElemento];
  if (!elemSpec) {
    errors.push("Tipo de elemento HAC inválido.");
  }
  if (!isFiniteNum(extendidoMm) || extendidoMm <= 0 || extendidoMm > 1200) {
    errors.push("El extendido libre IRAM 1890-1 (mm) debe estar entre 1 y 1.200 mm.");
  }
  if (!isFiniteNum(iev) || ![0, 1, 2, 3].includes(Number(iev))) {
    errors.push("El Índice de Estabilidad Visual (IEV) debe ser 0, 1, 2 o 3.");
  }
  if (anilloJMm !== null && anilloJMm !== undefined && (!isFiniteNum(anilloJMm) || anilloJMm <= 0)) {
    errors.push("El diámetro con Anillo J (mm) debe ser mayor a 0.");
  }
  if (t50Seg !== null && t50Seg !== undefined && (!isFiniteNum(t50Seg) || t50Seg <= 0)) {
    errors.push("El tiempo T50 (s) debe ser mayor a 0.");
  }
  if (segregacionEstaticaPct !== null && segregacionEstaticaPct !== undefined && (!isFiniteNum(segregacionEstaticaPct) || segregacionEstaticaPct < 0 || segregacionEstaticaPct > 100)) {
    errors.push("La segregación estática (%) debe estar entre 0 y 100%.");
  }
  if (!isFiniteNum(tmnMm) || tmnMm <= 0) {
    errors.push("El TMN del agregado (mm) debe ser mayor a 0.");
  }
  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  // 1. Extendido libre IRAM 1890-1
  const minExt = elemSpec.objetivoMm - elemSpec.tolMm;
  const maxExt = elemSpec.objetivoMm + elemSpec.tolMm;
  const cumpleExtendido = extendidoMm >= minExt - 1e-6 && extendidoMm <= maxExt + 1e-6;
  if (!cumpleExtendido) {
    rechazos.push(`Extendido libre (${fmt(extendidoMm, 0)} mm) fuera de ${elemSpec.objetivoMm} ± ${elemSpec.tolMm} mm.`);
  }

  // 2. IEV <= 1
  const cumpleIev = Number(iev) <= 1;
  if (!cumpleIev) {
    rechazos.push(`IEV = ${iev} (> 1): mezcla inestable o con exudación/segregación visible (rechazo art. 9.2).`);
  }

  // 3. T50 en hormigón visto
  const limT50 = conoInvertido ? 7.0 : 4.0;
  let cumpleT50 = null;
  if (hormigonVisto && t50Seg !== null && t50Seg !== undefined) {
    cumpleT50 = t50Seg <= limT50 + 1e-9;
    if (!cumpleT50) {
      rechazos.push(`T50 en hormigón visto (${fmt(t50Seg, 1)} s) supera el máximo de ${fmt(limT50, 0)} s (${conoInvertido ? "cono invertido" : "cono normal"}).`);
    }
  }

  // 4. Anillo J (habilidad pasante)
  let diffAnilloJ = null;
  let cumpleAnilloJ = null;
  const limAnilloJ = altaCongestion ? 25.0 : 50.0;
  if (anilloJMm !== null && anilloJMm !== undefined) {
    diffAnilloJ = Math.abs(extendidoMm - anilloJMm);
    cumpleAnilloJ = altaCongestion ? diffAnilloJ < 25.0 - 1e-9 : diffAnilloJ <= 50.0 + 1e-9;
    if (!cumpleAnilloJ) {
      rechazos.push(
        `Bloqueo en Anillo J: |Extendido − Anillo J| = ${fmt(diffAnilloJ, 1)} mm (${altaCongestion ? "exige < 25 mm en alta congestión" : "excede 50 mm"}).`
      );
    }
  }

  // 5. Segregación estática ASTM C1610 (< 10%)
  let cumpleSegregacion = null;
  if (segregacionEstaticaPct !== null && segregacionEstaticaPct !== undefined) {
    cumpleSegregacion = segregacionEstaticaPct < 10.0 - 1e-9;
    if (!cumpleSegregacion) {
      rechazos.push(`Segregación estática (${fmt(segregacionEstaticaPct, 1)}%) ≥ 10% (límite ASTM C1610).`);
    }
  }

  // 6. TMN <= 19 mm
  const cumpleTmn = tmnMm <= 19.0 + 1e-6;
  if (!cumpleTmn) {
    rechazos.push(`TMN (${fmt(tmnMm, 1)} mm) supera el máximo de 19 mm permitido en HAC (art. 9.2).`);
  }

  warnings.push(...rechazos);
  const conforme = rechazos.length === 0;

  return {
    ok: true,
    data: {
      conforme,
      estado: conforme ? "CONFORME" : "RECHAZADO",
      tipoElemento,
      extendidoMm,
      rangoExtendidoMm: [minExt, maxExt],
      iev: Number(iev),
      diffAnilloJ,
      limAnilloJMm: limAnilloJ,
      cumpleExtendido,
      cumpleIev,
      cumpleT50,
      cumpleAnilloJ,
      cumpleSegregacion,
      cumpleTmn,
      rechazos
    },
    errors: [],
    warnings
  };
}

if (typeof window !== "undefined") {
  window.HormigonCirsoc200_24ClimaHac = {
    CIRSOC_CONSISTENCIA_TABLA_4_1_4_2,
    CIRSOC_HAC_EXTENDIDO_9_2,
    calcularTemperaturaMezclaCirsoc,
    calcularEvaporacionSuperficialCirsoc,
    obtenerTopeClorurosTabla26,
    evaluarSuccionYPenetracionCirsoc,
    evaluarConsistenciaCirsoc,
    verificarHacCirsoc
  };
}
