/**
 * Motor puro de Capacidad Portante y Presiones Admisibles:
 * - AR (CIRSOC 401): Terzaghi (falla por corte general) y correlación SPT (N60)
 * - US (IBC Table 1806.2): Presumptive Load-Bearing Values y verificación SPT (N60)
 */

export const KPA_PER_KGCM2 = 98.0665;
export const KPA_PER_PSF = 0.04788025898;
export const PSF_PER_KSF = 1000;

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
 * Capacidad portante analítica por Terzaghi (CIRSOC 401 — falla por corte general).
 */
export function calcularTerzaghi({
  tipoZapata = "corrida",
  cKpa,
  phiDeg,
  gammaKnM3,
  dfM,
  bM,
  fs = 3.0
} = {}) {
  const errors = [];
  const warnings = [];
  const shape = String(tipoZapata || "corrida").toLowerCase();

  if (!["corrida", "cuadrada", "circular"].includes(shape)) {
    errors.push("Tipo de zapata inválido (use corrida, cuadrada o circular).");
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
  if (!isFiniteNum(bM) || bM <= 0 || bM > 50) {
    errors.push("El ancho B de zapata debe ser mayor a 0 y menor o igual a 50 m.");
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
  if (shape === "cuadrada") {
    sc = 1.3;
    sgamma = 0.4;
  } else if (shape === "circular") {
    sc = 1.3;
    sgamma = 0.3;
  }

  const qUltKpa =
    sc * cKpa * factors.nc +
    gammaKnM3 * dfM * factors.nq +
    sgamma * gammaKnM3 * bM * factors.ngamma;

  const qAdmKpa = qUltKpa / fs;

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
      nc: factors.nc,
      nq: factors.nq,
      ngamma: factors.ngamma,
      qUltKpa,
      qUltKgCm2: qUltKpa / KPA_PER_KGCM2,
      qAdmKpa,
      qAdmKgCm2: qAdmKpa / KPA_PER_KGCM2,
      fs
    },
    errors: [],
    warnings
  };
}

/**
 * Correlación orientativa por Ensayo SPT (N60).
 * - Granular: Meyerhof / Bowles (asentamiento <= 25 mm)
 * - Cohesivo: Terzaghi & Peck
 */
export function calcularSptPortante({
  n60,
  tipoSuelo = "granular",
  bM,
  dfM,
  fs = 3.0
} = {}) {
  const errors = [];
  const warnings = [];
  const soilKind = String(tipoSuelo || "granular").toLowerCase();

  if (!["granular", "cohesivo"].includes(soilKind)) {
    errors.push("Tipo de suelo inválido (use granular o cohesivo).");
  }
  if (!isFiniteNum(n60) || n60 <= 0 || n60 > 100) {
    errors.push("El valor corregido N60 debe ser mayor a 0 y menor o igual a 100 golpes.");
  }
  if (!isFiniteNum(bM) || bM <= 0 || bM > 50) {
    errors.push("El ancho B de zapata debe ser mayor a 0 y menor o igual a 50 m.");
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

  let fd = null;
  let quKpa = null;
  let cuKpa = null;
  let qAdmKpa = 0;

  if (soilKind === "granular") {
    fd = Math.min(1 + 0.33 * (dfM / bM), 1.33);
    if (bM <= 1.22) {
      qAdmKpa = 19.16 * n60 * fd;
    } else {
      const bFactor = (3.28 * bM + 1) / (3.28 * bM);
      qAdmKpa = 11.98 * n60 * bFactor * bFactor * fd;
    }
  } else {
    quKpa = 12.5 * n60;
    cuKpa = quKpa / 2;
    qAdmKpa = (5.14 * cuKpa) / fs;
  }

  if (n60 < 5) {
    warnings.push("N60 < 5 golpes (suelo muy suelto o muy blando): alto riesgo de asentamientos excesivos.");
  }

  const qAdmPsf = qAdmKpa / KPA_PER_PSF;

  return {
    ok: true,
    data: {
      tipoSuelo: soilKind,
      n60,
      fd,
      quKpa,
      cuKpa,
      qAdmKpa,
      qAdmKgCm2: qAdmKpa / KPA_PER_KGCM2,
      qAdmPsf,
      qAdmKsf: qAdmPsf / PSF_PER_KSF,
      notaTecnica:
        "Nota técnica: los valores estimados mediante correlación SPT (N60) son estrictamente orientativos para asentamientos <= 25 mm y requieren validación geotécnica de laboratorio y estudio de suelos conforme a CIRSOC 401."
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
