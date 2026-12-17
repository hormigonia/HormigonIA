/**
 * Motor normativo puro multi-perfil (AR / ES / US):
 * - Metadatos y citas normativas aisladas por pestaña
 * - Series de tamices, compatibilidad de aberturas y filas de referencia incompatibles
 * - Migración sin interpolación ni invención de datos entre normas
 */

export const NORM_CODES = ["AR", "ES", "US"];

export const NORM_TAB_META = {
  AR: {
    badgeLabel: "AR · IRAM / CIRSOC 201",
    colorName: "Azul IRAM",
    hormigonApiNorma: "CIRSOC_201",
    defaultSieveStandard: "IRAM",
    sieveFamily: "ASTM",
    tabCitations: {
      suelos: "SUCS (ASTM D2487) · AASHTO M 145 · SPT (IRAM 10517 / ASTM D1586) · Proctor (IRAM 10511) · Cono de Arena (IRAM 10539)",
      aridos: "IRAM 1505 / 1512 / 1531 / 1520 / 1533 · Tamices Serie ASTM / IRAM · Desgaste Los Ángeles (IRAM 1532)",
      hormigon: "Reglamento CIRSOC 201-2005 / CIRSOC 201-2023 · IRAM 1534 / 1666 · Cementos IRAM 50000",
      produccion: "Recepción IRAM 1666 · Rotura cilíndrica IRAM 1546 · Conformidad CIRSOC 201 (Modos 1 y 2) · Curado Menzel",
      optimizacion: "Cementos IRAM 50000 · Ley de Abrams / Calibración OLS · Huella A1–A3 (35.755 EPD ref.)"
    }
  },
  ES: {
    badgeLabel: "ES/EU · UNE-EN / CTE / CódE-21",
    colorName: "Esmeralda UNE",
    hormigonApiNorma: "CODE_21_UNE",
    defaultSieveStandard: "UNE",
    sieveFamily: "UNE",
    tabCitations: {
      suelos: "CTE DB-SE-C · UNE-EN ISO 14688 · UNE-EN ISO 17892-12 · SPT (UNE-EN ISO 22476-3) · Proctor (UNE 103500)",
      aridos: "Código Estructural · UNE-EN 12620 · Serie Tamices UNE-EN 933-2 · Los Ángeles (UNE-EN 1097-2) · Forma (UNE 7104)",
      hormigon: "Código Estructural 2021 (RD 470/2021) · UNE-EN 206 · Exposición combinable X0–XM3 · Volumen fresco 1025 dm³",
      produccion: "Recepción Código Estructural / UNE-EN 206 · Probetas UNE-EN 12390-3 · Control Estadístico Caso 3 / 100%",
      optimizacion: "Referencia CódE-21 / EN 15804 (A1–A3) · Equivalencia clínica de cementos · Benchmark 35.755 EPD"
    }
  },
  US: {
    badgeLabel: "US/INT · ASTM / ACI 211-318",
    colorName: "Índigo ASTM",
    hormigonApiNorma: "CIRSOC_201",
    defaultSieveStandard: "ASTM",
    sieveFamily: "ASTM",
    tabCitations: {
      suelos: "USCS (ASTM D2487) · AASHTO M 145 · Atterberg (ASTM D4318) · SPT (ASTM D1586) · Proctor (ASTM D698 / D1557)",
      aridos: "ASTM C33 / C127 / C128 / C136 · Equivalente de Arena (ASTM D2419) · Los Ángeles (ASTM C131)",
      hormigon: "ACI 211.1 / ACI 318 · Diseño volumétrico y durabilidad · Unidades SI (MPa, kg/m³) + equivalencia psi",
      produccion: "ASTM C94 (Ready-Mixed Concrete) · Asentamiento ASTM C143 · Compresión ASTM C39 · Curado ASTM C309",
      optimizacion: "Mixtures & ACI 318 Strength Curves · Benchmark A1–A3 (35.755 EPD · Referencia global) · Optimización Pareto"
    }
  }
};

export const ARIDOS_SIEVES = {
  ASTM: {
    fine: [9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075, 0.0],
    coarse: [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.0]
  },
  UNE: {
    fine: [4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063, 0.0],
    coarse: [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 0.0]
  }
};

export const ARIDOS_INCOMPATIBLE_REF_SIEVES = {
  // Cuando la norma activa es ASTM/IRAM (AR/US), mostramos tamices clave exclusivos de UNE-EN bloqueados
  ASTM: {
    fine: [
      { size: 2.0, label: "2,0 mm (UNE-EN 933-2)", normTag: "Solo norma ES (UNE-EN)" },
      { size: 0.063, label: "0,063 mm (UNE-EN 933-2)", normTag: "Solo norma ES (UNE-EN)" }
    ],
    coarse: [
      { size: 31.5, label: "31,5 mm (UNE-EN 933-2)", normTag: "Solo norma ES (UNE-EN)" },
      { size: 16.0, label: "16,0 mm (UNE-EN 933-2)", normTag: "Solo norma ES (UNE-EN)" },
      { size: 2.0, label: "2,0 mm (UNE-EN 933-2)", normTag: "Solo norma ES (UNE-EN)" }
    ]
  },
  // Cuando la norma activa es UNE-EN (ES), mostramos tamices clave exclusivos de ASTM/IRAM bloqueados
  UNE: {
    fine: [
      { size: 4.75, label: "4,75 mm · Nº 4 (ASTM/IRAM)", normTag: "Solo norma AR/US (ASTM/IRAM)" },
      { size: 0.075, label: "0,075 mm · Nº 200 (ASTM/IRAM)", normTag: "Solo norma AR/US (ASTM/IRAM)" }
    ],
    coarse: [
      { size: 19.0, label: "19,0 mm · 3/4\" (ASTM/IRAM)", normTag: "Solo norma AR/US (ASTM/IRAM)" },
      { size: 9.5, label: "9,5 mm · 3/8\" (ASTM/IRAM)", normTag: "Solo norma AR/US (ASTM/IRAM)" },
      { size: 4.75, label: "4,75 mm · Nº 4 (ASTM/IRAM)", normTag: "Solo norma AR/US (ASTM/IRAM)" }
    ]
  }
};

export const SUELOS_KEY_SIEVES = {
  ASTM: [
    { tamiz: "19.0 mm (3/4\")", aberturaMm: 19.0 },
    { tamiz: "4.75 mm (Nº 4)", aberturaMm: 4.75 },
    { tamiz: "2.36 mm (Nº 8)", aberturaMm: 2.36 },
    { tamiz: "0.425 mm (Nº 40)", aberturaMm: 0.425 },
    { tamiz: "0.075 mm (Nº 200)", aberturaMm: 0.075 }
  ],
  UNE: [
    { tamiz: "20.0 mm", aberturaMm: 20.0 },
    { tamiz: "2.0 mm (UNE)", aberturaMm: 2.0 },
    { tamiz: "0.40 mm (UNE)", aberturaMm: 0.4 },
    { tamiz: "0.063 mm (UNE)", aberturaMm: 0.063 }
  ]
};

const SUELOS_UNE_EXCLUSIVE_MM = [2.0, 0.4, 0.08, 0.063, 6.3, 20.0, 40.0, 31.5, 22.4, 16.0, 8.0, 5.6];
const SUELOS_ASTM_EXCLUSIVE_MM = [4.75, 2.36, 1.18, 0.6, 0.425, 0.3, 0.15, 0.075, 19.0, 9.5, 37.5, 75.0];

export function normalizeStandard(code) {
  const up = String(code || "AR").trim().toUpperCase();
  return NORM_TAB_META[up] ? up : "AR";
}

export function getTabMeta(standardCode, tabKey) {
  const std = normalizeStandard(standardCode);
  const meta = NORM_TAB_META[std];
  return {
    standard: std,
    badgeLabel: meta.badgeLabel,
    colorName: meta.colorName,
    hormigonApiNorma: meta.hormigonApiNorma,
    defaultSieveStandard: meta.defaultSieveStandard,
    sieveFamily: meta.sieveFamily,
    citation: meta.tabCitations[tabKey] || meta.tabCitations.hormigon
  };
}

export function getSieveFamily(sieveStdOrNorm) {
  const up = String(sieveStdOrNorm || "AR").trim().toUpperCase();
  if (up === "ES" || up === "UNE" || up === "ISO" || up === "CODE_21_UNE") return "UNE";
  return "ASTM";
}

export function formatStrengthDesignation(fcMpa, standardCode) {
  const std = normalizeStandard(standardCode);
  const fc = Number(fcMpa);
  const validFc = Number.isFinite(fc) && fc > 0 ? fc : 21;
  const rounded = Math.round(validFc);
  const fcStr = Number.isInteger(validFc) ? String(validFc) : validFc.toFixed(1).replace(".", ",");
  if (std === "ES") {
    return `HA-${rounded} (fck = ${fcStr} MPa · Código Estructural 2021)`;
  }
  if (std === "US") {
    const psi = Math.round(validFc * 145.038);
    return `ACI 318 · f'c = ${fcStr} MPa (~${psi} psi)`;
  }
  return `H-${rounded} (f'c = ${fcStr} MPa · CIRSOC 201)`;
}

export function getIncompatibleRefSieves(sieveStdOrNorm, isFine = true) {
  const fam = getSieveFamily(sieveStdOrNorm);
  const group = ARIDOS_INCOMPATIBLE_REF_SIEVES[fam] || ARIDOS_INCOMPATIBLE_REF_SIEVES.ASTM;
  return (isFine ? group.fine : group.coarse).map((item) => ({ ...item }));
}

export function isSoilSieveCompatible(aberturaMm, standardCode) {
  const val = Number(aberturaMm);
  if (!Number.isFinite(val) || val <= 0) return true;
  const fam = getSieveFamily(standardCode);
  if (fam === "ASTM") {
    return !SUELOS_UNE_EXCLUSIVE_MM.some((u) => Math.abs(u - val) < 0.006);
  }
  return !SUELOS_ASTM_EXCLUSIVE_MM.some((a) => Math.abs(a - val) < 0.006);
}

/**
 * Hereda únicamente los tamices cuya abertura coincide exactamente entre normas.
 * No interpola ni inventa valores para aberturas exclusivas de la norma destino.
 */
export function migrateSievesBetweenNorms(prevMap, fromStd, toStd, aggregateKind = "fine") {
  const safePrev = prevMap && typeof prevMap === "object" ? prevMap : {};
  const fromFam = getSieveFamily(fromStd);
  const toFam = getSieveFamily(toStd);
  const kind = aggregateKind === "arena" || aggregateKind === "fine" ? "fine" : "coarse";
  const targetSieves = ARIDOS_SIEVES[toFam]?.[kind] || ARIDOS_SIEVES.ASTM.fine;

  const inherited = {};
  let hadPriorData = false;
  for (const [k, v] of Object.entries(safePrev)) {
    const ab = Number(k);
    const num = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
    if (!Number.isFinite(ab) || !Number.isFinite(num)) continue;
    if (num > 0) hadPriorData = true;
    const exactMatch = targetSieves.find((t) => Math.abs(t - ab) < 0.01);
    if (exactMatch !== undefined) {
      inherited[String(exactMatch)] = num;
    }
  }

  const missingApertures = [];
  if (hadPriorData && fromFam !== toFam) {
    for (const targetSize of targetSieves) {
      if (targetSize <= 0) continue; // Fondo no obligatorio
      const hasInherited = Object.prototype.hasOwnProperty.call(inherited, String(targetSize));
      if (!hasInherited) {
        missingApertures.push(targetSize);
      }
    }
  }

  return {
    inherited,
    missingApertures,
    hadPriorData,
    crossedFamilies: fromFam !== toFam
  };
}

if (typeof window !== "undefined") {
  window.HormigonNormEngine = {
    NORM_CODES,
    NORM_TAB_META,
    ARIDOS_SIEVES,
    ARIDOS_INCOMPATIBLE_REF_SIEVES,
    SUELOS_KEY_SIEVES,
    normalizeStandard,
    getTabMeta,
    getSieveFamily,
    formatStrengthDesignation,
    getIncompatibleRefSieves,
    isSoilSieveCompatible,
    migrateSievesBetweenNorms
  };
}
