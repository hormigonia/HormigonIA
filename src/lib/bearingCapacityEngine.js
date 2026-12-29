/**
 * Motor puro de Capacidad Portante y Presiones Admisibles:
 * - AR (CIRSOC 401):
 *   * Fundaciones Superficiales (Cap. 3): corrida, cuadrada, rectangular (interpolación B/L),
 *     circular y platea de fundación (tensión bruta y neta compensada + SPT plateas).
 *   * Fundaciones Profundas (Cap. 4): pilotín perforado, pilote perforado/excavado,
 *     pilote hincado prefabricado y pozo romano (Punta + Fuste estático y Décourt-Quaresma).
 *   * Factor de Seguridad FS normativo bloqueado por tipología (con opción de ensayo de carga).
 * - US (IBC Table 1806.2): Presumptive Load-Bearing Values y verificación SPT (N60).
 */

export const KPA_PER_KGCM2 = 98.0665;
export const KPA_PER_PSF = 0.04788025898;
export const PSF_PER_KSF = 1000;
export const KN_PER_TON = 9.80665;

export const CIRSOC401_TIPOLOGIAS = [
  // Superficiales (CIRSOC 401 Cap. 3)
  { id: "corrida", familia: "superficial", label: "Cimiento / Zapata corrida", metodo: "superficial" },
  { id: "cuadrada", familia: "superficial", label: "Zapata aislada cuadrada", metodo: "superficial" },
  { id: "rectangular", familia: "superficial", label: "Zapata rectangular / Viga de fundación", metodo: "superficial" },
  { id: "circular", familia: "superficial", label: "Base circular", metodo: "superficial" },
  { id: "platea", familia: "superficial", label: "Platea de fundación (radier)", metodo: "superficial" },
  // Profundas (CIRSOC 401 Cap. 4)
  { id: "pilotin", familia: "profunda", label: "Pilotín perforado in situ", metodo: "perforado" },
  { id: "pilote_perforado", familia: "profunda", label: "Pilote perforado / excavado", metodo: "perforado" },
  { id: "pilote_hincado", familia: "profunda", label: "Pilote hincado prefabricado", metodo: "hincado" },
  { id: "pozo_romano", familia: "profunda", label: "Pozo romano / Cilindro de fundación", metodo: "perforado" }
];

export const DECOURT_QUARESMA_SOIL_TABLE = {
  arcilla: {
    label: "Arcilla",
    cKpa: 120,
    perforado: { alpha: 0.85, beta: 0.80 },
    hincado: { alpha: 1.0, beta: 1.0 }
  },
  limo_arcilloso: {
    label: "Limo arcilloso",
    cKpa: 200,
    perforado: { alpha: 0.60, beta: 0.65 },
    hincado: { alpha: 1.0, beta: 1.0 }
  },
  limo_arenoso: {
    label: "Limo arenoso",
    cKpa: 250,
    perforado: { alpha: 0.60, beta: 0.65 },
    hincado: { alpha: 1.0, beta: 1.0 }
  },
  arena: {
    label: "Arena",
    cKpa: 400,
    perforado: { alpha: 0.50, beta: 0.50 },
    hincado: { alpha: 1.0, beta: 1.0 }
  }
};

export const IBC_1806_2_CLASSES = [
  {
    id: "crystalline_bedrock",
    label: "Crystalline bedrock",
    psf: 12000,
    ksf: 12.0,
    kpa: Math.round(12000 * KPA_PER_PSF * 10) / 10
  },
  {
    id: "sedimentary_rock",
    label: "Sedimentary and foliated rock",
    psf: 4000,
    ksf: 4.0,
    kpa: Math.round(4000 * KPA_PER_PSF * 10) / 10
  },
  {
    id: "sandy_gravel",
    label: "Sandy gravel and/or gravel (GW, GP)",
    psf: 3000,
    ksf: 3.0,
    kpa: Math.round(3000 * KPA_PER_PSF * 10) / 10
  },
  {
    id: "sand_silty_clayey",
    label: "Sand, silty/clayey sand, silty/clayey gravel (SW, SP, SM, SC, GM, GC)",
    psf: 2000,
    ksf: 2.0,
    kpa: Math.round(2000 * KPA_PER_PSF * 10) / 10
  },
  {
    id: "clay_silt",
    label: "Clay, sandy/silty clay, silt (CL, ML, MH, CH)",
    psf: 1500,
    ksf: 1.5,
    kpa: Math.round(1500 * KPA_PER_PSF * 10) / 10
  }
];

function isFiniteNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

export function obtenerTipologiaCirsoc401(tipologiaId) {
  const key = String(tipologiaId || "corrida").toLowerCase();
  return CIRSOC401_TIPOLOGIAS.find((t) => t.id === key) || CIRSOC401_TIPOLOGIAS[0];
}

/**
 * Devuelve el Factor de Seguridad reglamentario bloqueado según norma y tipología CIRSOC 401.
 */
export function obtenerFsNormativoCirsoc401(tipologiaId = "corrida", { ensayoCarga = false } = {}) {
  const tip = obtenerTipologiaCirsoc401(tipologiaId);
  if (tip.familia === "profunda") {
    const fsEstatico = ensayoCarga ? 2.0 : 3.0;
    return {
      familia: "profunda",
      metodo: tip.metodo,
      fsEstatico,
      fsPuntaDq: 4.0,
      fsFusteDq: 1.3,
      normaRef: ensayoCarga
        ? "CIRSOC 401 Cap. 4 · FS = 2,0 (con ensayo de carga en obra)"
        : "CIRSOC 401 Cap. 4 · FS = 3,0 (sin ensayo de carga)"
    };
  }
  return {
    familia: "superficial",
    metodo: "superficial",
    fsEstatico: 3.0,
    fsPuntaDq: null,
    fsFusteDq: null,
    normaRef: "CIRSOC 401 Cap. 3 · FS = 3,0 (cargas permanentes / transitorias)"
  };
}

/**
 * Factores de capacidad de carga de Terzaghi (corte general).
 */
export function calcularFactoresTerzaghi(phiDeg) {
  if (!isFiniteNum(phiDeg) || phiDeg < 0 || phiDeg > 50) {
    return null;
  }
  if (phiDeg === 0) {
    return { nc: 5.7, nq: 1.0, ngamma: 0.0 };
  }
  const phiRad = (phiDeg * Math.PI) / 180;
  const tanPhi = Math.tan(phiRad);
  const aTheta = Math.exp((0.75 * Math.PI - phiRad / 2) * tanPhi);
  const cosTerm = Math.cos(Math.PI / 4 + phiRad / 2);
  const nq = (aTheta * aTheta) / (2 * cosTerm * cosTerm);
  const nc = (nq - 1) / tanPhi;
  // Aproximación analítica estándar de Terzaghi / Kumbhojkar
  const ngamma = (2 * (nq + 1) * tanPhi) / (1 + 0.4 * Math.sin(4 * phiRad));

  return {
    nc,
    nq,
    ngamma
  };
}

/**
 * Capacidad portante analítica por Terzaghi (CIRSOC 401 Cap. 3 — falla por corte general).
 * Soporta: corrida, cuadrada, rectangular (interpolación B/L), circular y platea (radier).
 */
export function calcularTerzaghi({
  tipoZapata = "corrida",
  cKpa,
  phiDeg,
  gammaKnM3,
  dfM,
  bM,
  lM = null,
  fs = 3.0
} = {}) {
  const errors = [];
  const warnings = [];
  const shape = String(tipoZapata || "corrida").toLowerCase();

  if (!["corrida", "cuadrada", "rectangular", "circular", "platea"].includes(shape)) {
    errors.push("Tipología de fundación superficial inválida.");
  }
  if (!isFiniteNum(cKpa) || cKpa < 0 || cKpa > 5000) {
    errors.push("La cohesión c debe estar entre 0 y 5.000 kPa.");
  }
  if (!isFiniteNum(phiDeg) || phiDeg < 0 || phiDeg > 50) {
    errors.push("El ángulo de fricción φ debe estar entre 0° y 50°.");
  }
  if (!isFiniteNum(gammaKnM3) || gammaKnM3 <= 0 || gammaKnM3 > 35) {
    errors.push("El peso específico γ debe ser mayor a 0 y menor o igual a 35 kN/m³.");
  }
  if (!isFiniteNum(dfM) || dfM < 0 || dfM > 30) {
    errors.push("La profundidad de fundación Df debe estar entre 0 y 30 m.");
  }
  if (!isFiniteNum(bM) || bM <= 0 || bM > 100) {
    errors.push("La dimensión B / D debe ser mayor a 0 y menor o igual a 100 m.");
  }
  const needsLength = shape === "rectangular" || shape === "platea";
  if (needsLength && (!isFiniteNum(lM) || lM <= 0 || lM > 200)) {
    errors.push("El largo L debe ser mayor a 0 y menor o igual a 200 m.");
  }
  if (!isFiniteNum(fs) || fs < 1.0 || fs > 10.0) {
    errors.push("El Factor de Seguridad (FS) debe estar entre 1,0 y 10,0.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const factors = calcularFactoresTerzaghi(phiDeg);
  if (!factors) {
    return { ok: false, errors: ["No se pudieron calcular los factores de Terzaghi."], warnings };
  }

  let sc = 1.0;
  let sgamma = 0.5;
  let ratioBL = null;
  let bEff = bM;

  if (shape === "cuadrada") {
    sc = 1.3;
    sgamma = 0.4;
    ratioBL = 1.0;
  } else if (shape === "circular") {
    sc = 1.3;
    sgamma = 0.3;
    ratioBL = 1.0;
  } else if (needsLength) {
    const bMin = Math.min(bM, lM);
    const lMax = Math.max(bM, lM);
    bEff = bMin;
    ratioBL = bMin / lMax;
    sc = 1.0 + 0.3 * ratioBL;
    sgamma = 0.5 - 0.1 * ratioBL;
  }

  const qSobrecargaKpa = gammaKnM3 * dfM;
  const qUltKpa =
    sc * cKpa * factors.nc +
    qSobrecargaKpa * factors.nq +
    sgamma * gammaKnM3 * bEff * factors.ngamma;

  let qAdmKpa = qUltKpa / fs;
  let qUltNetaKpa = null;
  let qAdmNetaKpa = null;
  let qAdmBrutaKpa = qAdmKpa;

  if (shape === "platea") {
    qUltNetaKpa = Math.max(0, qUltKpa - qSobrecargaKpa);
    qAdmNetaKpa = qUltNetaKpa / fs;
    qAdmBrutaKpa = qAdmNetaKpa + qSobrecargaKpa;
    qAdmKpa = qAdmBrutaKpa;
  }

  if (qAdmKpa <= 0) {
    warnings.push("Capacidad admisible nula: revise cohesión, fricción o profundidad de desplante.");
  }
  if (fs < 2.5) {
    warnings.push("Factor de Seguridad FS < 2,5: verifique exigencia mínima para carga permanente en CIRSOC 401.");
  }

  return {
    ok: true,
    data: {
      tipoZapata: shape,
      sc,
      sgamma,
      ratioBL,
      nc: factors.nc,
      nq: factors.nq,
      ngamma: factors.ngamma,
      qSobrecargaKpa,
      qUltKpa,
      qUltKgCm2: qUltKpa / KPA_PER_KGCM2,
      qUltNetaKpa,
      qAdmKpa,
      qAdmKgCm2: qAdmKpa / KPA_PER_KGCM2,
      qAdmBrutaKpa,
      qAdmBrutaKgCm2: qAdmBrutaKpa / KPA_PER_KGCM2,
      qAdmNetaKpa,
      qAdmNetaKgCm2: qAdmNetaKpa !== null ? qAdmNetaKpa / KPA_PER_KGCM2 : null,
      fs
    },
    errors: [],
    warnings
  };
}

/**
 * Correlación orientativa por Ensayo SPT (N60) para fundaciones superficiales.
 * - Zapatas granulares: Meyerhof / Bowles (s <= 25 mm)
 * - Plateas granulares: Bowles (q_adm,neta ≈ 8,0 · N60 · Fd para s <= 25 mm; 16,0 · N60 · Fd para s <= 50 mm)
 * - Cohesivos: Terzaghi & Peck
 */
export function calcularSptPortante({
  n60,
  tipoSuelo = "granular",
  bM,
  dfM,
  fs = 3.0,
  tipoZapata = "corrida",
  gammaKnM3 = 18.0
} = {}) {
  const errors = [];
  const warnings = [];
  const soilKind = String(tipoSuelo || "granular").toLowerCase();
  const shape = String(tipoZapata || "corrida").toLowerCase();

  if (!["granular", "cohesivo"].includes(soilKind)) {
    errors.push("Tipo de suelo inválido (use granular o cohesivo).");
  }
  if (!isFiniteNum(n60) || n60 <= 0 || n60 > 100) {
    errors.push("El valor corregido N60 debe ser mayor a 0 y menor o igual a 100 golpes.");
  }
  if (!isFiniteNum(bM) || bM <= 0 || bM > 100) {
    errors.push("El ancho B debe ser mayor a 0 y menor o igual a 100 m.");
  }
  if (!isFiniteNum(dfM) || dfM < 0 || dfM > 30) {
    errors.push("La profundidad de fundación Df debe estar entre 0 y 30 m.");
  }
  if (!isFiniteNum(fs) || fs < 1.0 || fs > 10.0) {
    errors.push("El Factor de Seguridad (FS) debe estar entre 1,0 y 10,0.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const gammaEff = isFiniteNum(gammaKnM3) && gammaKnM3 > 0 ? gammaKnM3 : 18.0;
  const qSobrecargaKpa = gammaEff * dfM;
  let fd = null;
  let quKpa = null;
  let cuKpa = null;
  let qAdmKpa = 0;
  let qAdmNetaKpa = null;
  let qAdmBrutaKpa = null;
  let qAdmPlatea50mmKpa = null;

  if (shape === "platea") {
    if (soilKind === "granular") {
      fd = Math.min(1 + 0.33 * (dfM / bM), 1.33);
      qAdmNetaKpa = 8.0 * n60 * fd;
      qAdmPlatea50mmKpa = 16.0 * n60 * fd;
      qAdmBrutaKpa = qAdmNetaKpa + qSobrecargaKpa;
      qAdmKpa = qAdmNetaKpa;
    } else {
      quKpa = 12.5 * n60;
      cuKpa = quKpa / 2;
      qAdmNetaKpa = (5.14 * cuKpa) / fs;
      qAdmBrutaKpa = qAdmNetaKpa + qSobrecargaKpa;
      qAdmKpa = qAdmBrutaKpa;
    }
  } else if (soilKind === "granular") {
    fd = Math.min(1 + 0.33 * (dfM / bM), 1.33);
    if (bM <= 1.22) {
      qAdmKpa = 19.16 * n60 * fd;
    } else {
      const bFactor = (3.28 * bM + 1) / (3.28 * bM);
      qAdmKpa = 11.98 * n60 * bFactor * bFactor * fd;
    }
    qAdmBrutaKpa = qAdmKpa;
  } else {
    quKpa = 12.5 * n60;
    cuKpa = quKpa / 2;
    qAdmKpa = (5.14 * cuKpa) / fs;
    qAdmBrutaKpa = qAdmKpa;
  }

  if (n60 < 5) {
    warnings.push("N60 < 5 golpes (suelo muy suelto o muy blando): alto riesgo de asentamientos excesivos.");
  }

  const qAdmPsf = qAdmKpa / KPA_PER_PSF;

  return {
    ok: true,
    data: {
      tipoZapata: shape,
      tipoSuelo: soilKind,
      n60,
      fd,
      quKpa,
      cuKpa,
      qSobrecargaKpa,
      qAdmKpa,
      qAdmKgCm2: qAdmKpa / KPA_PER_KGCM2,
      qAdmNetaKpa,
      qAdmNetaKgCm2: qAdmNetaKpa !== null ? qAdmNetaKpa / KPA_PER_KGCM2 : null,
      qAdmBrutaKpa,
      qAdmBrutaKgCm2: qAdmBrutaKpa !== null ? qAdmBrutaKpa / KPA_PER_KGCM2 : null,
      qAdmPlatea50mmKpa,
      qAdmPsf,
      qAdmKsf: qAdmPsf / PSF_PER_KSF,
      notaTecnica:
        shape === "platea"
          ? "Nota técnica: correlación orientativa específica para plateas de fundación (s ≤ 25 mm en granulares; se indica referencia s ≤ 50 mm). Verificar módulos de balasto y asentamientos diferenciales conforme a CIRSOC 401."
          : "Nota técnica: los valores estimados mediante correlación SPT (N60) son estrictamente orientativos para asentamientos <= 25 mm y requieren validación geotécnica de laboratorio y estudio de suelos conforme a CIRSOC 401."
    },
    errors: [],
    warnings
  };
}

/**
 * Fundaciones Profundas (CIRSOC 401 Cap. 4) — Método analítico estático:
 * Q_ult = Qp + Qs = Ap * qp + (π * D * L) * fs
 * FS reglamentario bloqueado: 3,0 (sin ensayo de carga) o 2,0 (con ensayo de carga en obra).
 */
export function calcularPiloteEstatico({
  tipologia = "pilote_perforado",
  diametroM,
  longitudM,
  cKpa,
  phiDeg,
  gammaKnM3,
  ensayoCarga = false
} = {}) {
  const errors = [];
  const warnings = [];
  const tip = obtenerTipologiaCirsoc401(tipologia);
  if (tip.familia !== "profunda") {
    errors.push("Seleccione una tipología de fundación profunda (pilotín, pilote o pozo romano).");
  }
  if (!isFiniteNum(diametroM) || diametroM <= 0 || diametroM > 10) {
    errors.push("El diámetro D debe ser mayor a 0 y menor o igual a 10 m.");
  }
  if (!isFiniteNum(longitudM) || longitudM <= 0 || longitudM > 100) {
    errors.push("La longitud empotrada L debe ser mayor a 0 y menor o igual a 100 m.");
  }
  if (!isFiniteNum(cKpa) || cKpa < 0 || cKpa > 5000) {
    errors.push("La cohesión c debe estar entre 0 y 5.000 kPa.");
  }
  if (!isFiniteNum(phiDeg) || phiDeg < 0 || phiDeg > 50) {
    errors.push("El ángulo de fricción φ debe estar entre 0° y 50°.");
  }
  if (!isFiniteNum(gammaKnM3) || gammaKnM3 <= 0 || gammaKnM3 > 35) {
    errors.push("El peso específico γ debe ser mayor a 0 y menor o igual a 35 kN/m³.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const fsNorm = obtenerFsNormativoCirsoc401(tip.id, { ensayoCarga });
  const fs = fsNorm.fsEstatico;
  const esHincado = tip.metodo === "hincado";

  const apM2 = (Math.PI * diametroM * diametroM) / 4;
  const perimetroM = Math.PI * diametroM;
  const zCrit = Math.min(longitudM, (esHincado ? 15 : 20) * diametroM);
  const sigmaVPuntaKpa = gammaKnM3 * zCrit;
  const sigmaVMedioKpa =
    zCrit >= longitudM
      ? 0.5 * gammaKnM3 * longitudM
      : (gammaKnM3 * (0.5 * zCrit * zCrit + zCrit * (longitudM - zCrit))) / longitudM;

  // Punta
  const ncStar = Math.min(9.0, 6.0 * (1 + 0.2 * (longitudM / diametroM)));
  let nqBase = 0;
  let qpFricKpa = 0;
  if (phiDeg > 0) {
    const phiRad = (phiDeg * Math.PI) / 180;
    const tanPhi = Math.tan(phiRad);
    const term = Math.tan(Math.PI / 4 + phiRad / 2);
    nqBase = Math.exp(Math.PI * tanPhi) * term * term;
    const fPunta = esHincado ? 1.0 : 0.5;
    qpFricKpa = Math.min(esHincado ? 15000 : 10000, fPunta * nqBase * sigmaVPuntaKpa);
  }
  const qpKpa = ncStar * cKpa + qpFricKpa;
  const qpKn = apM2 * qpKpa;

  // Fuste
  const alpha =
    cKpa <= 25
      ? 1.0
      : cKpa <= 100
        ? 1.0 - 0.5 * ((cKpa - 25) / 75)
        : 0.45;
  const fsCohKpa = alpha * cKpa;
  const kCoeff = esHincado ? 1.2 : 0.7;
  const deltaRad = ((esHincado ? 0.85 : 0.75) * phiDeg * Math.PI) / 180;
  const fsGranKpa = phiDeg > 0 ? Math.min(120, kCoeff * sigmaVMedioKpa * Math.tan(deltaRad)) : 0;
  const fsUnitKpa = fsCohKpa + fsGranKpa;
  const qsKn = perimetroM * longitudM * fsUnitKpa;

  const qUltKn = qpKn + qsKn;
  const qAdmKn = qUltKn / fs;

  if (longitudM / diametroM < 3) {
    warnings.push("Relación L/D < 3: verifique si corresponde comportamiento intermedio o pozo corto.");
  }

  return {
    ok: true,
    data: {
      tipologia: tip.id,
      tipologiaLabel: tip.label,
      metodo: tip.metodo,
      diametroM,
      longitudM,
      apM2,
      perimetroM,
      ncStar,
      nqBase,
      alpha,
      kCoeff,
      qpKpa,
      qpKn,
      qpT: qpKn / KN_PER_TON,
      fsUnitKpa,
      qsKn,
      qsT: qsKn / KN_PER_TON,
      qUltKn,
      qUltT: qUltKn / KN_PER_TON,
      fs,
      ensayoCarga: Boolean(ensayoCarga),
      qAdmKn,
      qAdmT: qAdmKn / KN_PER_TON
    },
    errors: [],
    warnings
  };
}

/**
 * Fundaciones Profundas (CIRSOC 401 Cap. 4) — Correlación SPT Décourt-Quaresma (1978/1996).
 * Parciales normativos fijos: FS_punta = 4,0 y FS_fuste = 1,3.
 */
export function calcularPiloteDecourtQuaresma({
  tipologia = "pilote_perforado",
  diametroM,
  longitudM,
  nSptPunta,
  nSptFuste,
  tipoSuelo = "arcilla"
} = {}) {
  const errors = [];
  const warnings = [];
  const tip = obtenerTipologiaCirsoc401(tipologia);
  const soilKey = String(tipoSuelo || "arcilla").toLowerCase();
  const soil = DECOURT_QUARESMA_SOIL_TABLE[soilKey];

  if (tip.familia !== "profunda") {
    errors.push("Seleccione una tipología de fundación profunda.");
  }
  if (!soil) {
    errors.push("Tipo de suelo inválido para Décourt-Quaresma.");
  }
  if (!isFiniteNum(diametroM) || diametroM <= 0 || diametroM > 10) {
    errors.push("El diámetro D debe ser mayor a 0 y menor o igual a 10 m.");
  }
  if (!isFiniteNum(longitudM) || longitudM <= 0 || longitudM > 100) {
    errors.push("La longitud empotrada L debe ser mayor a 0 y menor o igual a 100 m.");
  }
  if (!isFiniteNum(nSptPunta) || nSptPunta <= 0 || nSptPunta > 100) {
    errors.push("N_SPT en punta debe estar entre 1 y 100 golpes.");
  }
  if (!isFiniteNum(nSptFuste) || nSptFuste <= 0 || nSptFuste > 100) {
    errors.push("N_SPT medio en fuste debe estar entre 1 y 100 golpes.");
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const esHincado = tip.metodo === "hincado";
  const coeffs = esHincado ? soil.hincado : soil.perforado;
  const apM2 = (Math.PI * diametroM * diametroM) / 4;
  const perimetroM = Math.PI * diametroM;

  let nFusteEff = nSptFuste;
  if (nSptFuste < 3) {
    nFusteEff = 3;
    warnings.push("N_SPT en fuste < 3: acotado a 3 según criterio Décourt-Quaresma.");
  } else if (nSptFuste > 50) {
    nFusteEff = 50;
    warnings.push("N_SPT en fuste > 50: acotado a 50 según criterio Décourt-Quaresma.");
  }

  const qpKpa = coeffs.alpha * soil.cKpa * nSptPunta;
  const qpKn = apM2 * qpKpa;
  const qsKpa = coeffs.beta * 10 * (nFusteEff / 3 + 1);
  const qsKn = perimetroM * longitudM * qsKpa;
  const qUltKn = qpKn + qsKn;

  const fsPunta = 4.0;
  const fsFuste = 1.3;
  const qAdmPuntaKn = qpKn / fsPunta;
  const qAdmFusteKn = qsKn / fsFuste;
  const qAdmKn = qAdmPuntaKn + qAdmFusteKn;

  return {
    ok: true,
    data: {
      tipologia: tip.id,
      tipologiaLabel: tip.label,
      metodo: tip.metodo,
      tipoSuelo: soilKey,
      tipoSueloLabel: soil.label,
      cKpa: soil.cKpa,
      alpha: coeffs.alpha,
      beta: coeffs.beta,
      diametroM,
      longitudM,
      apM2,
      perimetroM,
      qpKpa,
      qpKn,
      qpT: qpKn / KN_PER_TON,
      qsKpa,
      qsKn,
      qsT: qsKn / KN_PER_TON,
      qUltKn,
      qUltT: qUltKn / KN_PER_TON,
      fsPunta,
      fsFuste,
      qAdmPuntaKn,
      qAdmFusteKn,
      qAdmKn,
      qAdmT: qAdmKn / KN_PER_TON,
      notaTecnica:
        "Décourt-Quaresma: parciales reglamentarios fijos FS_punta = 4,0 y FS_fuste = 1,3. Verificar integridad estructural del pilote y ensayos de campo conforme a CIRSOC 401 Cap. 4."
    },
    errors: [],
    warnings
  };
}

/**
 * Presumptive Load-Bearing Values según IBC Table 1806.2.
 */
export function obtenerPresionIbc1806(classId) {
  const found = IBC_1806_2_CLASSES.find((c) => c.id === classId);
  if (!found) {
    return {
      ok: false,
      errors: ["Clase de suelo/roca inválida para IBC Table 1806.2."],
      warnings: []
    };
  }
  return {
    ok: true,
    data: { ...found },
    errors: [],
    warnings: []
  };
}
