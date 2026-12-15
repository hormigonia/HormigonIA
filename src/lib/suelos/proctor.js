/**
 * Módulo 6: Compactación – Ensayo Proctor y Control en Obra (Lección 10).
 * Soporta presets UNE y ASTM/IRAM con volumen de molde y golpes editables.
 */

import {
  isPositiveFinite,
  makeResult,
  roundSafe,
  toFiniteNumber
} from "./validators.js";

export const PROCTOR_PRESETS = {
  UNE_NORMAL: {
    id: "UNE_NORMAL",
    nombre: "Proctor Normal (UNE)",
    volumenMoldeCm3: 1000,
    mazaKg: 2.5,
    caidaMm: 305,
    capas: 3,
    golpesPorCapa: 26
  },
  UNE_MODIFICADO: {
    id: "UNE_MODIFICADO",
    nombre: "Proctor Modificado (UNE)",
    volumenMoldeCm3: 2320,
    mazaKg: 4.54,
    caidaMm: 457,
    capas: 5,
    golpesPorCapa: 60
  },
  ASTM_ESTANDAR: {
    id: "ASTM_ESTANDAR",
    nombre: "Proctor Estándar (ASTM D698 / IRAM 10511)",
    volumenMoldeCm3: 944,
    mazaKg: 2.5,
    caidaMm: 305,
    capas: 3,
    golpesPorCapa: 25
  },
  ASTM_MODIFICADO: {
    id: "ASTM_MODIFICADO",
    nombre: "Proctor Modificado (ASTM D1557 / IRAM 10511)",
    volumenMoldeCm3: 2124,
    mazaKg: 4.54,
    caidaMm: 457,
    capas: 5,
    golpesPorCapa: 56
  }
};

/**
 * Calcula humedad w (%) y densidad seca gamma_d (g/cm³) para un punto de ensayo Proctor.
 * Acepta humedad directa `humedadPct` o pesadas de submuestra (`pTaraG`, `pTaraHumG`, `pTaraSecG`),
 * y `gammaDGcm3` directa o pesadas de molde (`pMoldeSueloAguaG`, `pMoldeG`).
 * @param {object} punto
 * @param {number} [volumenMoldeCm3=1000]
 */
export function calcularPuntoProctor(punto = {}, volumenMoldeCm3 = 1000) {
  const safe = punto && typeof punto === "object" ? punto : {};
  const vMolde = toFiniteNumber(safe.volumenMoldeCm3 ?? volumenMoldeCm3, null);
  if (!isPositiveFinite(vMolde)) {
    return makeResult(false, null, ["El volumen del molde (cm³) debe ser mayor que cero."]);
  }

  // 1. Humedad w (%)
  let wPct = toFiniteNumber(safe.humedadPct, null);
  let pSueloSubG = null;
  let pAguaSubG = null;

  if (wPct === null) {
    const pTara = toFiniteNumber(safe.pTaraG, null);
    const pTaraHum = toFiniteNumber(safe.pTaraHumG, null);
    const pTaraSec = toFiniteNumber(safe.pTaraSecG, null);
    if (pTara === null || pTaraHum === null || pTaraSec === null) {
      return makeResult(false, null, ["Debe ingresar la humedad (%) o las pesadas de submuestra (tara, húmeda, seca)."]);
    }
    pSueloSubG = pTaraSec - pTara;
    pAguaSubG = pTaraHum - pTaraSec;
    if (pSueloSubG <= 0) {
      return makeResult(false, null, ["En submuestra de humedad, P_tara_sec - P_tara debe ser mayor que cero."]);
    }
    if (pAguaSubG < 0) {
      return makeResult(false, null, ["En submuestra de humedad, P_tara_hum - P_tara_sec no puede ser negativo."]);
    }
    wPct = (pAguaSubG / pSueloSubG) * 100;
  } else if (wPct < 0) {
    return makeResult(false, null, ["La humedad w (%) no puede ser negativa."]);
  }

  // 2. Densidad seca molde
  let gammaDGcm3 = toFiniteNumber(safe.gammaDGcm3, null);
  let pHumedoG = null;
  let pSecoG = null;
  let gammaHumGcm3 = null;

  if (gammaDGcm3 === null) {
    const pMoldeTotal = toFiniteNumber(safe.pMoldeSueloAguaG, null);
    const pMolde = toFiniteNumber(safe.pMoldeG, null);
    if (pMoldeTotal === null || pMolde === null) {
      return makeResult(false, null, ["Debe ingresar P_molde_suelo_agua y P_molde, o bien gamma_d directa."]);
    }
    pHumedoG = pMoldeTotal - pMolde;
    if (pHumedoG <= 0) {
      return makeResult(false, null, ["El peso húmedo compactado (P_molde_suelo_agua - P_molde) debe ser mayor que cero."]);
    }
    pSecoG = (pHumedoG * 100) / (100 + wPct);
    gammaHumGcm3 = pHumedoG / vMolde;
    gammaDGcm3 = pSecoG / vMolde;
  } else if (gammaDGcm3 <= 0) {
    return makeResult(false, null, ["La densidad seca gamma_d debe ser mayor que cero."]);
  } else {
    gammaHumGcm3 = gammaDGcm3 * (1 + wPct / 100);
  }

  return makeResult(true, {
    humedadPct: roundSafe(wPct, 2),
    gammaDGcm3: roundSafe(gammaDGcm3, 4),
    gammaHumGcm3: roundSafe(gammaHumGcm3, 4),
    pHumedoG: pHumedoG !== null ? roundSafe(pHumedoG, 2) : null,
    pSecoG: pSecoG !== null ? roundSafe(pSecoG, 2) : null,
    pSueloSubG: pSueloSubG !== null ? roundSafe(pSueloSubG, 2) : null,
    pAguaSubG: pAguaSubG !== null ? roundSafe(pAguaSubG, 2) : null
  });
}

/**
 * Resuelve sistema lineal 3x3 por eliminación gaussiana con pivoteo parcial.
 * @param {number[][]} A
 * @param {number[]} b
 * @returns {number[]|null}
 */
function resolverSistema3x3(A, b) {
  const M = A.map((row, idx) => [...row, b[idx]]);
  for (let col = 0; col < 3; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < 3; r += 1) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-12) return null;
    if (pivot !== col) {
      [M[col], M[pivot]] = [M[pivot], M[col]];
    }
    const div = M[col][col];
    for (let j = col; j < 4; j += 1) M[col][j] /= div;
    for (let r = 0; r < 3; r += 1) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j < 4; j += 1) M[r][j] -= factor * M[col][j];
    }
  }
  return [M[0][3], M[1][3], M[2][3]];
}

/**
 * Ajusta la curva Proctor cuadrática sobre (w, gamma_d) para hallar gamma_d_max y w_opt.
 * Regla del Juez #5: exige >= 3 puntos y datos a ambos lados del pico.
 * @param {Array<object>} [puntos=[]]
 * @param {object} [opciones={}]
 */
export function ajustarCurvaProctor(puntos = [], opciones = {}) {
  const safeOps = opciones && typeof opciones === "object" ? opciones : {};
  const presetId = safeOps.preset && PROCTOR_PRESETS[safeOps.preset] ? safeOps.preset : "UNE_NORMAL";
  const preset = PROCTOR_PRESETS[presetId];

  const volumenMoldeCm3 = toFiniteNumber(safeOps.volumenMoldeCm3, preset.volumenMoldeCm3);
  const golpesPorCapa = toFiniteNumber(safeOps.golpesPorCapa, preset.golpesPorCapa);
  const capas = toFiniteNumber(safeOps.capas, preset.capas);
  const gammaSGcm3 = toFiniteNumber(safeOps.gammaSGcm3, 2.65);

  const errors = [];
  const warnings = [];

  if (!isPositiveFinite(volumenMoldeCm3)) errors.push("El volumen del molde debe ser mayor que cero.");
  if (!isPositiveFinite(golpesPorCapa)) errors.push("Los golpes por capa deben ser mayores que cero.");
  if (!isPositiveFinite(capas)) errors.push("El número de capas debe ser mayor que cero.");
  if (!isPositiveFinite(gammaSGcm3)) errors.push("La densidad de partículas (gamma_s) debe ser mayor que cero.");

  if (!Array.isArray(puntos) || puntos.length < 3) {
    errors.push("Se requieren al menos 3 puntos de ensayo Proctor para ajustar la curva.");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  const calculados = [];
  puntos.forEach((pt, idx) => {
    const res = calcularPuntoProctor(pt, volumenMoldeCm3);
    if (!res.ok) {
      errors.push(`Punto Proctor #${idx + 1}: ${res.errors.join(" ")}`);
    } else {
      calculados.push(res.data);
    }
  });

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  const ordenados = [...calculados].sort((a, b) => a.humedadPct - b.humedadPct);

  // Verificar humedades distintas
  const wMin = ordenados[0].humedadPct;
  const wMax = ordenados[ordenados.length - 1].humedadPct;
  if (wMax - wMin <= 1e-6) {
    return makeResult(false, null, ["Los puntos Proctor deben cubrir distintas humedades."]);
  }

  // Regla del Juez #5: exigir datos a ambos lados del pico (el máximo no puede estar en un extremo)
  let maxIdx = 0;
  for (let i = 1; i < ordenados.length; i += 1) {
    if (ordenados[i].gammaDGcm3 > ordenados[maxIdx].gammaDGcm3) {
      maxIdx = i;
    }
  }
  if (maxIdx === 0 || maxIdx === ordenados.length - 1) {
    return makeResult(false, null, [
      "Faltan puntos a ambos lados del pico de compactación (rama seca y rama húmeda) para estimar gamma_d_max y w_opt."
    ]);
  }

  if (ordenados.length < 5) {
    warnings.push("Se recomienda ensayar entre 5 y 6 determinaciones para definir con mayor precisión la rama seca y húmeda.");
  }

  // Ajuste por mínimos cuadrados: y = a*x^2 + b*x + c
  let s0 = ordenados.length;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let sy = 0;
  let sxy = 0;
  let sx2y = 0;

  for (const p of ordenados) {
    const x = p.humedadPct;
    const y = p.gammaDGcm3;
    const x2 = x * x;
    s1 += x;
    s2 += x2;
    s3 += x2 * x;
    s4 += x2 * x2;
    sy += y;
    sxy += x * y;
    sx2y += x2 * y;
  }

  const coefs = resolverSistema3x3(
    [
      [s4, s3, s2],
      [s3, s2, s1],
      [s2, s1, s0]
    ],
    [sx2y, sxy, sy]
  );

  if (!coefs) {
    return makeResult(false, null, ["No fue posible ajustar la parábola Proctor por colinealidad de datos."]);
  }

  const [a, b, c] = coefs;
  if (!(a < 0)) {
    return makeResult(false, null, [
      "La curva ajustada no presenta concavidad descendente válida (se requieren puntos en rama seca y rama húmeda alrededor del pico)."
    ]);
  }

  const wOpt = -b / (2 * a);
  const gammaDMax = a * wOpt * wOpt + b * wOpt + c;

  if (!Number.isFinite(wOpt) || !Number.isFinite(gammaDMax) || wOpt < wMin || wOpt > wMax || gammaDMax <= 0) {
    return makeResult(false, null, [
      "El pico calculado de la curva queda fuera del rango de humedades ensayado; agregue puntos que rodeen el óptimo."
    ]);
  }

  const wIni = Math.max(0, wMin - 1.5);
  const wFin = wMax + 1.5;
  const pasos = 24;
  const curvaAjustada = [];
  const curvaZav = [];

  for (let i = 0; i <= pasos; i += 1) {
    const wi = wIni + ((wFin - wIni) * i) / pasos;
    const gd = Math.max(0, a * wi * wi + b * wi + c);
    const zav = gammaSGcm3 / (1 + (wi / 100) * gammaSGcm3);
    curvaAjustada.push({ wPct: roundSafe(wi, 2), gammaDGcm3: roundSafe(gd, 4) });
    curvaZav.push({ wPct: roundSafe(wi, 2), gammaDZavGcm3: roundSafe(zav, 4) });
  }

  return makeResult(
    true,
    {
      configuracion: {
        presetId,
        nombre: preset.nombre,
        volumenMoldeCm3: roundSafe(volumenMoldeCm3, 2),
        capas: Math.round(capas),
        golpesPorCapa: Math.round(golpesPorCapa),
        mazaKg: preset.mazaKg,
        caidaMm: preset.caidaMm
      },
      wOptPct: roundSafe(wOpt, 2),
      gammaDMaxGcm3: roundSafe(gammaDMax, 3),
      puntosEnsayados: ordenados,
      curvaAjustada,
      curvaZav
    },
    [],
    warnings
  );
}

/**
 * Evalúa el control de compactación en obra (testigo cilíndrico / volumen conocido).
 * GC (%) = (gamma_d_obra / gamma_d_max) * 100. APROBADO si GC >= exigencia (default 95%).
 * @param {object} [input={}]
 */
export function evaluarControlCompactacionObra(input = {}) {
  const safe = input && typeof input === "object" ? input : {};
  const errors = [];
  const warnings = [];

  const gammaDMax = toFiniteNumber(safe.gammaDMaxGcm3, null);
  const exigenciaPct = toFiniteNumber(safe.exigenciaPct, 95.0);

  if (!isPositiveFinite(gammaDMax)) {
    errors.push("La densidad seca máxima de referencia (gamma_d_max) debe ser mayor que cero.");
  }
  if (!isPositiveFinite(exigenciaPct) || exigenciaPct > 105) {
    errors.push("El grado de compactación exigido (%) debe ser positivo y realista (<= 105%).");
  }

  // Volumen del testigo (directo o cilíndrico)
  let volumenCm3 = toFiniteNumber(safe.volumenCm3, null);
  const dCm = toFiniteNumber(safe.diametroCm, null);
  const hCm = toFiniteNumber(safe.alturaCm, null);
  if (volumenCm3 === null && (dCm !== null || hCm !== null)) {
    if (!isPositiveFinite(dCm) || !isPositiveFinite(hCm)) {
      errors.push("Para testigo cilíndrico, diámetro (D) y altura (h) deben ser mayores que cero.");
    } else {
      volumenCm3 = Math.PI * (dCm / 2) * (dCm / 2) * hCm;
    }
  } else if (!isPositiveFinite(volumenCm3)) {
    errors.push("Debe informar el volumen del testigo (cm³) o su diámetro y altura.");
  }

  // Peso seco in situ P_sec (g)
  let pSecG = toFiniteNumber(safe.pSecG, null);
  let pNatG = toFiniteNumber(safe.pNatG, null);
  let humedadObraPct = toFiniteNumber(safe.humedadObraPct, null);
  const perdidaAguaG = toFiniteNumber(safe.perdidaAguaG, null);

  if (pSecG === null) {
    if (pNatG === null || pNatG <= 0) {
      errors.push("Debe ingresar P_sec o P_nat mayor que cero.");
    } else if (perdidaAguaG !== null) {
      if (perdidaAguaG < 0 || perdidaAguaG >= pNatG) {
        errors.push("La pérdida de agua por secado debe ser >= 0 y menor que P_nat.");
      } else {
        pSecG = pNatG - perdidaAguaG;
        humedadObraPct = (perdidaAguaG / pSecG) * 100;
      }
    } else if (humedadObraPct !== null) {
      if (humedadObraPct < 0) {
        errors.push("La humedad en obra no puede ser negativa.");
      } else {
        pSecG = (pNatG * 100) / (100 + humedadObraPct);
      }
    } else {
      errors.push("Debe informar pérdida de agua por secado, humedad en obra (%) o P_sec directo.");
    }
  } else if (pSecG <= 0) {
    errors.push("El peso seco (P_sec) debe ser mayor que cero.");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  const gammaDObraGcm3 = pSecG / volumenCm3;
  const gradoCompactacionPct = (gammaDObraGcm3 / gammaDMax) * 100;
  const aprobado = gradoCompactacionPct >= exigenciaPct;
  const dictamen = aprobado ? "APROBADO" : "RECHAZADO";

  if (gradoCompactacionPct > 103) {
    warnings.push(
      `Grado de compactación (${roundSafe(gradoCompactacionPct, 1)}%) superior al 103%: verifique heterogeneidad de partículas gruesas o valor de gamma_d_max.`
    );
  }

  return makeResult(
    true,
    {
      volumenCm3: roundSafe(volumenCm3, 2),
      pNatG: pNatG !== null ? roundSafe(pNatG, 2) : null,
      pSecG: roundSafe(pSecG, 2),
      humedadObraPct: humedadObraPct !== null ? roundSafe(humedadObraPct, 2) : null,
      gammaDObraGcm3: roundSafe(gammaDObraGcm3, 4),
      gammaDMaxGcm3: roundSafe(gammaDMax, 4),
      gradoCompactacionPct: roundSafe(gradoCompactacionPct, 2),
      exigenciaPct: roundSafe(exigenciaPct, 1),
      aprobado,
      dictamen
    },
    [],
    warnings
  );
}
