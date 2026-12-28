/**
 * Motor normativo puro multi-perfil (AR / ES / US):
 * - Metadatos y citas normativas aisladas por pestaña
 * - Series de tamices, compatibilidad de aberturas y filas de referencia incompatibles
 * - Migración sin interpolación ni invención de datos entre normas
 */

import "./cirsoc200_24.js";

export const NORM_CODES = ["AR", "ES", "US"];

export const NORM_TAB_META = {
  AR: {
    badgeLabel: "AR · IRAM / CIRSOC 200-24 / 201-25",
    colorName: "Azul IRAM",
    hormigonApiNorma: "CIRSOC_201",
    defaultSieveStandard: "IRAM",
    sieveFamily: "ASTM",
    tabCitations: {
      suelos: "SUCS (ASTM D2487) · AASHTO M 145 · CIRSOC 401 (Terzaghi / SPT) · SPT (IRAM 10517) · Proctor (IRAM 10511) · Cono de Arena (IRAM 10539)",
      aridos: "IRAM 1505 / 1512 / 1531 / 1520 / 1533 · Tamices Serie ASTM / IRAM · Desgaste Los Ángeles (IRAM 1532)",
      hormigon: "Reglamento CIRSOC 200-24 / CIRSOC 201-25 (Res. 11/2026) · IRAM 1534 / 1666 · Cementos IRAM 50000",
      produccion: "Recepción IRAM 1666 · Probetas IRAM 1546 (10×20 ×0,95) · Conformidad CIRSOC 200-24 / 201-25 (Modos 1 y 2) · Curado Menzel",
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
      suelos: "CTE DB-SE-C · UNE-EN ISO 14688 · UNE-EN ISO 17892-12 · SPT (UNE-EN ISO 22476-3) · Proctor (UNE 103500 / UNE 103501)",
      aridos: "Código Estructural · UNE-EN 12620 · Serie Tamices UNE-EN 933-2 · Los Ángeles (UNE-EN 1097-2) · Forma (UNE-EN 933-4 / UNE 7238)",
      hormigon: "Código Estructural 2021 (RD 470/2021) · UNE-EN 206 · Exposición combinable X0–XM3 · Volumen absoluto 1.000 L/m³",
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
      suelos: "USCS (ASTM D2487) · AASHTO M 145 · IBC 1806.2 (Load-Bearing) · Atterberg (ASTM D4318) · SPT (ASTM D1586) · Proctor (ASTM D698 / D1557)",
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
    { tamiz: "19,0 mm (3/4\")", aberturaMm: 19.0 },
    { tamiz: "4,75 mm (Nº 4)", aberturaMm: 4.75 },
    { tamiz: "2,36 mm (Nº 8)", aberturaMm: 2.36 },
    { tamiz: "0,425 mm (Nº 40)", aberturaMm: 0.425 },
    { tamiz: "0,075 mm (Nº 200)", aberturaMm: 0.075 }
  ],
  UNE: [
    { tamiz: "20,0 mm", aberturaMm: 20.0 },
    { tamiz: "2,0 mm (UNE)", aberturaMm: 2.0 },
    { tamiz: "0,40 mm (UNE)", aberturaMm: 0.4 },
    { tamiz: "0,063 mm (UNE)", aberturaMm: 0.063 }
  ]
};

export const SUELOS_OFFICIAL_SIEVES = {
  ASTM: [
    { tamiz: '75,0 mm (3")', aberturaMm: 75.0, normFamily: "ASTM" },
    { tamiz: '50,0 mm (2")', aberturaMm: 50.0, normFamily: "ASTM" },
    { tamiz: '37,5 mm (1 1/2")', aberturaMm: 37.5, normFamily: "ASTM" },
    { tamiz: '25,0 mm (1")', aberturaMm: 25.0, normFamily: "ASTM" },
    { tamiz: '19,0 mm (3/4")', aberturaMm: 19.0, normFamily: "ASTM" },
    { tamiz: '12,5 mm (1/2")', aberturaMm: 12.5, normFamily: "ASTM" },
    { tamiz: '9,5 mm (3/8")', aberturaMm: 9.5, normFamily: "ASTM" },
    { tamiz: "4,75 mm (Nº 4)", aberturaMm: 4.75, normFamily: "ASTM" },
    { tamiz: "2,36 mm (Nº 8)", aberturaMm: 2.36, normFamily: "ASTM" },
    { tamiz: "2,00 mm (Nº 10)", aberturaMm: 2.0, normFamily: "ASTM" },
    { tamiz: "1,18 mm (Nº 16)", aberturaMm: 1.18, normFamily: "ASTM" },
    { tamiz: "0,85 mm (Nº 20)", aberturaMm: 0.85, normFamily: "ASTM" },
    { tamiz: "0,60 mm (Nº 30)", aberturaMm: 0.6, normFamily: "ASTM" },
    { tamiz: "0,425 mm (Nº 40)", aberturaMm: 0.425, normFamily: "ASTM" },
    { tamiz: "0,30 mm (Nº 50)", aberturaMm: 0.3, normFamily: "ASTM" },
    { tamiz: "0,15 mm (Nº 100)", aberturaMm: 0.15, normFamily: "ASTM" },
    { tamiz: "0,075 mm (Nº 200)", aberturaMm: 0.075, normFamily: "ASTM" }
  ],
  UNE: [
    { tamiz: "63,0 mm", aberturaMm: 63.0, normFamily: "UNE" },
    { tamiz: "40,0 mm", aberturaMm: 40.0, normFamily: "UNE" },
    { tamiz: "31,5 mm", aberturaMm: 31.5, normFamily: "UNE" },
    { tamiz: "22,4 mm", aberturaMm: 22.4, normFamily: "UNE" },
    { tamiz: "16,0 mm", aberturaMm: 16.0, normFamily: "UNE" },
    { tamiz: "11,2 mm", aberturaMm: 11.2, normFamily: "UNE" },
    { tamiz: "8,0 mm", aberturaMm: 8.0, normFamily: "UNE" },
    { tamiz: "5,6 mm", aberturaMm: 5.6, normFamily: "UNE" },
    { tamiz: "4,0 mm", aberturaMm: 4.0, normFamily: "UNE" },
    { tamiz: "2,0 mm", aberturaMm: 2.0, normFamily: "UNE" },
    { tamiz: "1,0 mm", aberturaMm: 1.0, normFamily: "UNE" },
    { tamiz: "0,50 mm", aberturaMm: 0.5, normFamily: "UNE" },
    { tamiz: "0,25 mm", aberturaMm: 0.25, normFamily: "UNE" },
    { tamiz: "0,125 mm", aberturaMm: 0.125, normFamily: "UNE" },
    { tamiz: "0,08 mm", aberturaMm: 0.08, normFamily: "UNE" },
    { tamiz: "0,063 mm", aberturaMm: 0.063, normFamily: "UNE" }
  ]
};

const SUELOS_UNE_EXCLUSIVE_MM = [63.0, 40.0, 31.5, 22.4, 20.0, 16.0, 11.2, 8.0, 6.3, 5.6, 4.0, 2.0, 1.0, 0.5, 0.4, 0.25, 0.125, 0.08, 0.063];
const SUELOS_ASTM_EXCLUSIVE_MM = [75.0, 50.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.85, 0.6, 0.425, 0.3, 0.15, 0.075];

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
  return `H-${rounded} (f'c = ${fcStr} MPa · CIRSOC 200-24 / 201-25)`;
}

export function getIncompatibleRefSieves(sieveStdOrNorm, isFine = true) {
  const fam = getSieveFamily(sieveStdOrNorm);
  const group = ARIDOS_INCOMPATIBLE_REF_SIEVES[fam] || ARIDOS_INCOMPATIBLE_REF_SIEVES.ASTM;
  return (isFine ? group.fine : group.coarse).map((item) => ({ ...item }));
}

export function isSoilSieveCompatible(aberturaMm, standardCode, rowNormFamily = null) {
  const fam = getSieveFamily(standardCode);
  if (rowNormFamily === "ASTM" || rowNormFamily === "UNE") {
    return rowNormFamily === fam;
  }
  const val = Number(aberturaMm);
  if (!Number.isFinite(val) || val <= 0) return true;
  // Tolerancia 0.0015 mm evita colisión entre 0,075 mm (ASTM Nº 200) y 0,08 mm (UNE)
  if (fam === "ASTM") {
    return !SUELOS_UNE_EXCLUSIVE_MM.some((u) => Math.abs(u - val) < 0.0015);
  }
  return !SUELOS_ASTM_EXCLUSIVE_MM.some((a) => Math.abs(a - val) < 0.0015);
}

export function getAvailableOfficialSoilSieves(standardCode, existingRows = []) {
  const fam = getSieveFamily(standardCode);
  const catalog = SUELOS_OFFICIAL_SIEVES[fam] || SUELOS_OFFICIAL_SIEVES.ASTM;
  const rows = Array.isArray(existingRows) ? existingRows : [];
  return catalog
    .filter((item) => {
      const alreadyPresent = rows.some((r) => {
        if (!r || !isSoilSieveCompatible(r.aberturaMm, fam, r.normFamily)) return false;
        return Math.abs(Number(r.aberturaMm) - item.aberturaMm) < 0.0015;
      });
      return !alreadyPresent;
    })
    .map((item) => ({ ...item }));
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

export function getAridosSieveDisplayLabel(stdCode) {
  const std = normalizeStandard(stdCode);
  if (std === "ES") return "UNE-EN 933-2";
  if (std === "US") return "ASTM C136";
  return "IRAM 1501 / ASTM";
}

export function getHormigonNormDisplayLabel(stdCode) {
  const std = normalizeStandard(stdCode);
  if (std === "ES") return "UNE-EN / CódE-21";
  if (std === "US") return "ASTM / ACI 211.1";
  return "IRAM / CIRSOC 200-24 / 201-25";
}

export function getProbetasTitle(stdCode) {
  const std = normalizeStandard(stdCode);
  if (std === "ES") return "Control de Probetas y Conformidad de Lote (UNE-EN 12390 / CódE-21)";
  if (std === "US") return "Control de Probetas y Conformidad de Lote (ASTM C39 / ACI 318)";
  return "Control de Probetas y Conformidad de Lote (IRAM 1546 / CIRSOC 200-24 / 201-25)";
}

export function getCementFamilyCatalog(stdCode) {
  const std = normalizeStandard(stdCode);
  if (std === "ES") {
    return {
      label: "Familia UNE-EN 197-1 (CO₂)",
      hormigonLabel: "Familia UNE-EN 197-1 (Huella CO₂)",
      options: [
        { value: "CPN", optText: "CEM I — Portland (0,83)", hormigonText: "CEM I — Portland (0,83 kg CO₂/kg)" },
        { value: "CPF", optText: "CEM II/A-L — Caliza (0,70)", hormigonText: "CEM II/A-L — Caliza (0,70 kg CO₂/kg)" },
        { value: "CPC", optText: "CEM II/B-M — Compuesto (0,62)", hormigonText: "CEM II/B-M — Compuesto (0,62 kg CO₂/kg)" },
        { value: "CPE", optText: "CEM II/B-S — Escoria (0,58)", hormigonText: "CEM II/B-S — Escoria (0,58 kg CO₂/kg)" },
        { value: "CPP", optText: "CEM IV/A — Puzolánico (0,56)", hormigonText: "CEM IV/A — Puzolánico (0,56 kg CO₂/kg)" },
        { value: "LC3", optText: "CEM II/C-M (LC3) — Arcilla Calc. (0,50)", hormigonText: "CEM II/C-M (LC3) — Arcilla Calc. (0,50 kg CO₂/kg)" },
        { value: "CAH", optText: "CEM III/A — Horno Alto (0,42)", hormigonText: "CEM III/A — Horno Alto (0,42 kg CO₂/kg)" },
        { value: "CUSTOM", optText: "CUSTOM — DAP / EPD Fabricante", hormigonText: "CUSTOM — DAP / EPD del Fabricante" }
      ]
    };
  }
  if (std === "US") {
    return {
      label: "Familia ASTM C150/C595 (CO₂)",
      hormigonLabel: "Familia ASTM C150/C595 (Huella CO₂)",
      options: [
        { value: "CPN", optText: "Type I/II — Portland ASTM C150 (0,83)", hormigonText: "Type I/II — Portland ASTM C150 (0,83 kg CO₂/kg)" },
        { value: "CPF", optText: "Type IL — Portland-Limestone C595 (0,70)", hormigonText: "Type IL — Portland-Limestone C595 (0,70 kg CO₂/kg)" },
        { value: "CPC", optText: "Type IT — Ternary Blended C595 (0,62)", hormigonText: "Type IT — Ternary Blended C595 (0,62 kg CO₂/kg)" },
        { value: "CPE", optText: "Type IS(25) — Slag Blended C595 (0,58)", hormigonText: "Type IS(25) — Slag Blended C595 (0,58 kg CO₂/kg)" },
        { value: "CPP", optText: "Type IP — Pozzolan Blended C595 (0,56)", hormigonText: "Type IP — Pozzolan Blended C595 (0,56 kg CO₂/kg)" },
        { value: "LC3", optText: "Type IT (LC3) — Calcined Clay (0,50)", hormigonText: "Type IT (LC3) — Calcined Clay (0,50 kg CO₂/kg)" },
        { value: "CAH", optText: "Type IS(50) — High Slag C595 (0,42)", hormigonText: "Type IS(50) — High Slag C595 (0,42 kg CO₂/kg)" },
        { value: "CUSTOM", optText: "CUSTOM — Manufacturer EPD", hormigonText: "CUSTOM — Manufacturer EPD" }
      ]
    };
  }
  return {
    label: "Familia IRAM 50000 (CO₂)",
    hormigonLabel: "Familia IRAM 50000 (Huella CO₂)",
    options: [
      { value: "CPN", optText: "CPN — Portland Normal (0,83)", hormigonText: "CPN — Portland Normal (0,83 kg CO₂/kg)" },
      { value: "CPF", optText: "CPF — Con Filler Calcáreo (0,70)", hormigonText: "CPF — Con Filler Calcáreo (0,70 kg CO₂/kg)" },
      { value: "CPC", optText: "CPC — Compuesto (0,62)", hormigonText: "CPC — Compuesto (0,62 kg CO₂/kg)" },
      { value: "CPE", optText: "CPE — Con Escoria (0,58)", hormigonText: "CPE — Con Escoria (0,58 kg CO₂/kg)" },
      { value: "CPP", optText: "CPP — Puzolánico (0,56)", hormigonText: "CPP — Puzolánico (0,56 kg CO₂/kg)" },
      { value: "LC3", optText: "LC3 — Arcilla Calcinada (0,50)", hormigonText: "LC3 — Arcilla Calcinada (0,50 kg CO₂/kg)" },
      { value: "CAH", optText: "CAH — Alto Horno (0,42)", hormigonText: "CAH — Alto Horno (0,42 kg CO₂/kg)" },
      { value: "CUSTOM", optText: "CUSTOM — EPD Fabricante", hormigonText: "CUSTOM — EPD del Fabricante" }
    ]
  };
}

export function getProctorNormLabels(stdCode) {
  const std = normalizeStandard(stdCode);
  if (std === "ES") {
    return {
      normRef: "UNE 103500 / UNE 103501",
      buttonLabel: "Proctor & Cono de Arena (UNE)",
      legacyTitle: "1. Ensayo de Compactación Proctor (UNE 103500 / UNE 103501)",
      legacyStandardOpt: "Proctor Normal (3 capas · UNE 103500)",
      legacyModifiedOpt: "Proctor Modificado (5 capas · UNE 103501)",
      sandConeTitle: "Sección B: Control In Situ por Cono de Arena (UNE 103503)",
      mod6ATitle: "Módulo 6A: Ensayo de Compactación Proctor (UNE 103500 / UNE 103501)",
      allowedPresets: ["UNE_NORMAL", "UNE_MODIFICADO"],
      presetLabels: {
        UNE_NORMAL: "Proctor Normal (UNE 103500)",
        UNE_MODIFICADO: "Proctor Modificado (UNE 103501)"
      }
    };
  }
  if (std === "US") {
    return {
      normRef: "ASTM D698 / D1557",
      buttonLabel: "Proctor & Cono de Arena (ASTM)",
      legacyTitle: "1. Ensayo de Compactación Proctor (ASTM D698 / D1557)",
      legacyStandardOpt: "Proctor Estándar (3 capas · ASTM D698)",
      legacyModifiedOpt: "Proctor Modificado (5 capas · ASTM D1557)",
      sandConeTitle: "Sección B: Control In Situ por Cono de Arena (ASTM D1556)",
      mod6ATitle: "Módulo 6A: Ensayo de Compactación Proctor (ASTM D698 / D1557)",
      allowedPresets: ["ASTM_ESTANDAR", "ASTM_MODIFICADO"],
      presetLabels: {
        ASTM_ESTANDAR: "Proctor Estándar (ASTM D698)",
        ASTM_MODIFICADO: "Proctor Modificado (ASTM D1557)"
      }
    };
  }
  return {
    normRef: "IRAM 10511",
    buttonLabel: "Proctor & Cono de Arena (IRAM)",
    legacyTitle: "1. Ensayo de Compactación Proctor (IRAM 10511)",
    legacyStandardOpt: "Proctor Estándar (3 capas · IRAM 10511)",
    legacyModifiedOpt: "Proctor Modificado (5 capas · IRAM 10511)",
    sandConeTitle: "Sección B: Control In Situ por Cono de Arena (IRAM 10539)",
    mod6ATitle: "Módulo 6A: Ensayo de Compactación Proctor (IRAM 10511)",
    allowedPresets: ["ASTM_ESTANDAR", "ASTM_MODIFICADO"],
    presetLabels: {
      ASTM_ESTANDAR: "Proctor Estándar (IRAM 10511)",
      ASTM_MODIFICADO: "Proctor Modificado (IRAM 10511)"
    }
  };
}

if (typeof window !== "undefined") {
  window.HormigonNormEngine = {
    NORM_CODES,
    NORM_TAB_META,
    ARIDOS_SIEVES,
    ARIDOS_INCOMPATIBLE_REF_SIEVES,
    SUELOS_KEY_SIEVES,
    SUELOS_OFFICIAL_SIEVES,
    normalizeStandard,
    getTabMeta,
    getSieveFamily,
    formatStrengthDesignation,
    getIncompatibleRefSieves,
    isSoilSieveCompatible,
    getAvailableOfficialSoilSieves,
    migrateSievesBetweenNorms,
    getAridosSieveDisplayLabel,
    getHormigonNormDisplayLabel,
    getProbetasTitle,
    getCementFamilyCatalog,
    getProctorNormLabels
  };
}
