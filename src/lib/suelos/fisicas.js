/**
 * Módulo 1: Propiedades Físicas y Modelo Trifásico (Lección 3).
 * Unidades internas: g, cm³, porcentaje (%) explícitamente tipado.
 */

import {
  GAMMA_WATER_G_CM3,
  isPositiveFinite,
  makeResult,
  roundSafe,
  toFiniteNumber
} from "./validators.js";

/**
 * Calcula las propiedades físicas y relaciones de fase del suelo (modelo trifásico).
 *
 * Entradas aceptadas:
 * - Volumen total: `vtCm3` directo, o cilindro (`diametroCm` y `alturaCm`)
 * - Sólidos: `psG` (peso seco > 0) y (`gammaSGcm3` ó `vsCm3`)
 * - Fase líquida: `ptG` (peso total natural) o `humedadPct` (%). Si no se informan, asume estado seco (`Pw = 0`).
 *
 * @param {object} [input={}]
 */
export function calcularPropiedadesFisicas(input = {}) {
  const safe = input && typeof input === "object" ? input : {};
  const errors = [];
  const warnings = [];

  // 1. Volumen total Vt (cm³)
  let vtCm3 = toFiniteNumber(safe.vtCm3, null);
  let geometria = "directo";

  const diametroCm = toFiniteNumber(safe.diametroCm, null);
  const alturaCm = toFiniteNumber(safe.alturaCm, null);

  if (vtCm3 === null && (diametroCm !== null || alturaCm !== null)) {
    geometria = "cilindro";
    if (!isPositiveFinite(diametroCm) || !isPositiveFinite(alturaCm)) {
      errors.push("Para probeta cilíndrica, diámetro (D) y altura (h) deben ser mayores que cero.");
    } else {
      const radioCm = diametroCm / 2;
      vtCm3 = Math.PI * radioCm * radioCm * alturaCm;
    }
  } else if (vtCm3 === null) {
    errors.push("Debe especificar el volumen total (Vt) o las dimensiones del cilindro (D y h).");
  } else if (vtCm3 <= 0) {
    errors.push("El volumen total (Vt) debe ser mayor que cero.");
  }

  // 2. Peso seco Ps (g)
  const psG = toFiniteNumber(safe.psG, null);
  if (psG === null || psG <= 0) {
    errors.push("El peso de sólidos secos (Ps) debe ser mayor que cero.");
  }

  // 3. Densidad real gamma_s (g/cm³) o Volumen de sólidos Vs (cm³)
  const gammaSInput = toFiniteNumber(safe.gammaSGcm3, null);
  const vsInput = toFiniteNumber(safe.vsCm3, null);

  if (gammaSInput === null && vsInput === null) {
    errors.push("Debe informar la densidad de partículas (gamma_s) o el volumen de sólidos (Vs).");
  }
  if (gammaSInput !== null && gammaSInput <= 0) {
    errors.push("La densidad real de partículas (gamma_s) debe ser mayor que cero.");
  }
  if (vsInput !== null && vsInput <= 0) {
    errors.push("El volumen de sólidos (Vs) debe ser mayor que cero.");
  }

  // 4. Peso total Pt (g) o humedad w (%)
  const ptInput = toFiniteNumber(safe.ptG, null);
  const humedadInputPct = toFiniteNumber(safe.humedadPct, null);

  if (ptInput !== null && ptInput <= 0) {
    errors.push("El peso total (Pt) debe ser mayor que cero.");
  }
  if (humedadInputPct !== null && humedadInputPct < 0) {
    errors.push("La humedad (w) no puede ser negativa.");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  let vsCm3;
  let gammaSGcm3;
  if (gammaSInput !== null) {
    gammaSGcm3 = gammaSInput;
    vsCm3 = psG / gammaSGcm3;
  } else {
    vsCm3 = vsInput;
    gammaSGcm3 = psG / vsCm3;
  }

  // Validación física: Vt >= Vs > 0
  if (vsCm3 > vtCm3 + 1e-6) {
    return makeResult(
      false,
      null,
      [`Inconsistencia física: el volumen de sólidos (${roundSafe(vsCm3, 2)} cm³) supera al volumen total (${roundSafe(vtCm3, 2)} cm³).`],
      warnings
    );
  }

  let ptG = psG;
  let pwG = 0;
  let humedadInformada = false;

  if (ptInput !== null) {
    if (ptInput < psG - 1e-6) {
      return makeResult(
        false,
        null,
        [`Inconsistencia física: el peso total Pt (${roundSafe(ptInput, 2)} g) no puede ser menor que el peso seco Ps (${roundSafe(psG, 2)} g).`],
        warnings
      );
    }
    ptG = ptInput;
    pwG = Math.max(0, ptG - psG);
    humedadInformada = true;
  } else if (humedadInputPct !== null) {
    pwG = psG * (humedadInputPct / 100);
    ptG = psG + pwG;
    humedadInformada = true;
  }

  const vpCm3 = Math.max(0, vtCm3 - vsCm3);
  const vwCm3 = pwG / GAMMA_WATER_G_CM3;

  // Validación física: Sr <= 100% (Vw <= Vp)
  if (vwCm3 > vpCm3 + 1e-4) {
    const srExceso = vpCm3 > 0 ? roundSafe((vwCm3 / vpCm3) * 100, 1) : 999;
    return makeResult(
      false,
      null,
      [
        vpCm3 > 0
          ? `Error físico: el grado de saturación calculado (${srExceso}%) supera el 100% (Vw = ${roundSafe(vwCm3, 2)} cm³ > Vp = ${roundSafe(vpCm3, 2)} cm³).`
          : "Error físico: existe volumen de agua cuando el volumen de poros es nulo (Sr > 100%)."
      ],
      warnings
    );
  }

  const vgCm3 = Math.max(0, vpCm3 - vwCm3);
  const gammaDGcm3 = psG / vtCm3;
  const gammaNatGcm3 = ptG / vtCm3;
  const gammaSumGcm3 = (psG - vsCm3 * GAMMA_WATER_G_CM3) / vtCm3;

  const nDecimal = vpCm3 / vtCm3;
  const nPct = nDecimal * 100;
  const eDecimal = vpCm3 / vsCm3;
  const ePct = eDecimal * 100;
  const wDecimal = pwG / psG;
  const wPct = wDecimal * 100;

  const srDecimal = vpCm3 > 0 ? Math.min(1, vwCm3 / vpCm3) : 0;
  const srPct = srDecimal * 100;

  // Alertas no bloqueantes de rangos típicos (Sección 1.3)
  if (gammaSGcm3 < 2.65 || gammaSGcm3 > 2.90) {
    warnings.push(
      `gamma_s (${roundSafe(gammaSGcm3, 2)} g/cm³) fuera del rango típico mineral (2.65 – 2.90 g/cm³).`
    );
  }
  if (gammaDGcm3 < 0.60) {
    warnings.push(
      `gamma_d (${roundSafe(gammaDGcm3, 2)} g/cm³) extremadamente baja (< 0.60 g/cm³).`
    );
  } else if (gammaDGcm3 >= 0.60 && gammaDGcm3 <= 1.20) {
    warnings.push(
      `gamma_d (${roundSafe(gammaDGcm3, 2)} g/cm³) en rango compatible con suelos volcánicos o eólicos (0.60 – 1.20 g/cm³).`
    );
  } else if (gammaDGcm3 < 1.30 || gammaDGcm3 > 1.90) {
    warnings.push(
      `gamma_d (${roundSafe(gammaDGcm3, 2)} g/cm³) fuera del rango habitual de suelos comunes (1.30 – 1.90 g/cm³).`
    );
  }

  if (humedadInformada && (gammaNatGcm3 < 1.50 || gammaNatGcm3 > 2.10)) {
    warnings.push(
      `gamma_nat (${roundSafe(gammaNatGcm3, 2)} g/cm³) fuera del rango típico (1.50 – 2.10 g/cm³).`
    );
  }

  if (nPct > 89) {
    warnings.push(
      `Porosidad muy elevada (${roundSafe(nPct, 1)}% > 89%): posible arcilla recién sedimentada o suelo orgánico.`
    );
  } else if (nPct < 30) {
    warnings.push(
      `Porosidad baja (${roundSafe(nPct, 1)}% < 30%): suelo muy denso o bien graduado.`
    );
  }

  if (eDecimal < 0.30 || eDecimal > 1.30) {
    warnings.push(
      eDecimal > 3.0
        ? `Índice de poros muy alto (${roundSafe(eDecimal, 3)} > 3.0): compatible con suelos muy flojos u orgánicos.`
        : `Índice de poros (${roundSafe(eDecimal, 3)}) fuera del rango común (0.30 – 1.30).`
    );
  }

  if (humedadInformada && wPct > 70) {
    warnings.push(
      `Humedad elevada (${roundSafe(wPct, 1)}% > 70%): compatible con arcillas blandas o expansivas.`
    );
  }

  return makeResult(
    true,
    {
      geometria,
      vtCm3: roundSafe(vtCm3, 4),
      vsCm3: roundSafe(vsCm3, 4),
      vpCm3: roundSafe(vpCm3, 4),
      vwCm3: roundSafe(vwCm3, 4),
      vgCm3: roundSafe(vgCm3, 4),
      psG: roundSafe(psG, 4),
      pwG: roundSafe(pwG, 4),
      ptG: roundSafe(ptG, 4),
      gammaSGcm3: roundSafe(gammaSGcm3, 4),
      gammaDGcm3: roundSafe(gammaDGcm3, 4),
      gammaNatGcm3: roundSafe(gammaNatGcm3, 4),
      gammaSumGcm3: roundSafe(gammaSumGcm3, 4),
      nDecimal: roundSafe(nDecimal, 6),
      nPct: roundSafe(nPct, 2),
      eDecimal: roundSafe(eDecimal, 6),
      ePct: roundSafe(ePct, 2),
      wDecimal: roundSafe(wDecimal, 6),
      wPct: roundSafe(wPct, 2),
      srDecimal: roundSafe(srDecimal, 6),
      srPct: roundSafe(srPct, 2),
      humedadInformada
    },
    [],
    warnings
  );
}
