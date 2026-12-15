/**
 * Módulo 2: Límites de Atterberg, Carta de Plasticidad de Casagrande
 * e Índice de Consistencia (Lecciones 4 y 5).
 */

import { makeResult, roundSafe, toFiniteNumber } from "./validators.js";

/**
 * Regresión lineal por mínimos cuadrados y = a + b*x.
 * @param {number[]} xs
 * @param {number[]} ys
 */
function regresionLineal(xs, ys) {
  const n = xs.length;
  const meanX = xs.reduce((acc, v) => acc + v, 0) / n;
  const meanY = ys.reduce((acc, v) => acc + v, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - meanX;
    num += dx * (ys[i] - meanY);
    den += dx * dx;
  }

  if (Math.abs(den) < 1e-12) {
    return null;
  }

  const pendiente = num / den;
  const intercepto = meanY - pendiente * meanX;

  let ssTot = 0;
  let ssRes = 0;
  for (let i = 0; i < n; i += 1) {
    const yPred = intercepto + pendiente * xs[i];
    ssTot += (ys[i] - meanY) ** 2;
    ssRes += (ys[i] - yPred) ** 2;
  }
  const r2 = ssTot < 1e-12 ? 1.0 : Math.max(0, 1 - ssRes / ssTot);

  return { intercepto, pendiente, r2 };
}

/**
 * Calcula humedad (%) a partir de pesada de recipiente si no se entregó humedad directa.
 */
function resolverHumedadRecipiente(item, idxLabel) {
  const wDirecta = toFiniteNumber(item?.humedadPct, null);
  if (wDirecta !== null) {
    if (wDirecta < 0) {
      return { error: `${idxLabel}: la humedad no puede ser negativa.` };
    }
    return { wPct: wDirecta, pwG: null, psG: null };
  }

  const pRec = toFiniteNumber(item?.pesoRecipiente, null);
  const pHum = toFiniteNumber(item?.pesoRecipienteHumedo, null);
  const pSec = toFiniteNumber(item?.pesoRecipienteSeco, null);

  if (pRec === null || pHum === null || pSec === null) {
    return { error: `${idxLabel}: faltan pesadas de recipiente (tara, húmedo, seco) o humedad directa.` };
  }
  const ps = pSec - pRec;
  const pw = pHum - pSec;
  if (ps <= 0) {
    return { error: `${idxLabel}: el peso de suelo seco (P_rec_sec - P_rec) debe ser mayor que cero.` };
  }
  if (pw < 0) {
    return { error: `${idxLabel}: el peso de agua (P_rec_hum - P_rec_sec) no puede ser negativo.` };
  }
  return {
    wPct: (pw / ps) * 100,
    pwG: pw,
    psG: ps
  };
}

/**
 * Calcula el Límite Plástico (LP) promediando determinaciones (cilindros de 3 mm).
 * @param {Array<object|number>} determinaciones
 */
export function calcularLimitePlastico(determinaciones = []) {
  if (!Array.isArray(determinaciones) || determinaciones.length === 0) {
    return makeResult(false, null, ["Debe ingresar al menos una determinación para el Límite Plástico (LP)."]);
  }

  const errors = [];
  const warnings = [];
  const detalles = [];

  determinaciones.forEach((item, idx) => {
    const label = `Determinación LP #${idx + 1}`;
    const resolved =
      typeof item === "number" || typeof item === "string"
        ? resolverHumedadRecipiente({ humedadPct: item }, label)
        : resolverHumedadRecipiente(item, label);

    if (resolved.error) {
      errors.push(resolved.error);
    } else {
      detalles.push({
        indice: idx + 1,
        pwG: resolved.pwG !== null ? roundSafe(resolved.pwG, 4) : null,
        psG: resolved.psG !== null ? roundSafe(resolved.psG, 4) : null,
        humedadPct: roundSafe(resolved.wPct, 4)
      });
    }
  });

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  if (detalles.length < 3) {
    warnings.push("Se recomienda realizar entre 3 y 5 determinaciones para el Límite Plástico.");
  }

  const lpPct = detalles.reduce((acc, d) => acc + d.humedadPct, 0) / detalles.length;

  return makeResult(
    true,
    {
      lpPct: roundSafe(lpPct, 4),
      cantidadDeterminaciones: detalles.length,
      detalles
    },
    [],
    warnings
  );
}

/**
 * Calcula el Límite Líquido (LL) evaluado en N = 25 golpes.
 * Métodos soportados:
 * - "astm": regresión semi-logarítmica (log10(N), w)
 * - "une": regresión doble-logarítmica (log10(N), log10(w))
 * - "lineal": regresión lineal (N, w)
 *
 * @param {Array<object>} puntos
 * @param {object} [opciones={}]
 */
export function calcularLimiteLiquido(puntos = [], opciones = {}) {
  const metodo = String(opciones?.metodo || "astm").toLowerCase();
  if (!["astm", "une", "lineal"].includes(metodo)) {
    return makeResult(false, null, [`Método de Límite Líquido no reconocido: "${metodo}". Use "astm", "une" o "lineal".`]);
  }

  if (!Array.isArray(puntos) || puntos.length < 2) {
    return makeResult(false, null, ["Se requieren al menos 2 puntos válidos (golpes y humedad) para calcular el Límite Líquido (LL)."]);
  }

  const errors = [];
  const warnings = [];
  const limpios = [];

  puntos.forEach((pt, idx) => {
    const label = `Punto LL #${idx + 1}`;
    const golpes = toFiniteNumber(pt?.golpes ?? pt?.n, null);
    if (golpes === null || golpes <= 0) {
      errors.push(`${label}: el número de golpes debe ser mayor que cero.`);
      return;
    }
    const humRes = resolverHumedadRecipiente(pt, label);
    if (humRes.error) {
      errors.push(humRes.error);
      return;
    }
    if (humRes.wPct <= 0) {
      errors.push(`${label}: la humedad debe ser mayor que cero.`);
      return;
    }
    limpios.push({ golpes, humedadPct: humRes.wPct });
  });

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  const golpesUnicos = new Set(limpios.map((p) => p.golpes));
  if (golpesUnicos.size < 2) {
    return makeResult(false, null, ["Los puntos de Límite Líquido deben tener al menos dos valores distintos de golpes."]);
  }

  if (limpios.length < 3) {
    warnings.push("Se recomienda ensayar entre 3 y 5 puntos en la cuchara de Casagrande.");
  }

  const tieneMenos25 = limpios.some((p) => p.golpes < 25);
  const tieneMas25 = limpios.some((p) => p.golpes > 25);
  if (!tieneMenos25 || !tieneMas25) {
    warnings.push("Conviene contar con puntos por encima y por debajo de 25 golpes para evitar extrapolación.");
  }

  const ns = limpios.map((p) => p.golpes);
  const ws = limpios.map((p) => p.humedadPct);
  const logNs = ns.map((n) => Math.log10(n));
  const logWs = ws.map((w) => Math.log10(w));

  const regAstm = regresionLineal(logNs, ws);
  const regUne = regresionLineal(logNs, logWs);
  const regLineal = regresionLineal(ns, ws);

  const llAstm = regAstm ? regAstm.intercepto + regAstm.pendiente * Math.log10(25) : null;
  const llUne = regUne ? 10 ** (regUne.intercepto + regUne.pendiente * Math.log10(25)) : null;
  const llLineal = regLineal ? regLineal.intercepto + regLineal.pendiente * 25 : null;

  const regActiva = metodo === "une" ? regUne : metodo === "lineal" ? regLineal : regAstm;
  const llActivo = metodo === "une" ? llUne : metodo === "lineal" ? llLineal : llAstm;

  if (!regActiva || llActivo === null || !Number.isFinite(llActivo) || llActivo <= 0) {
    return makeResult(false, null, ["No se pudo ajustar una curva de fluidez físicamente válida para el Límite Líquido."], warnings);
  }

  // Serie de curva ajustada para visualización (N = 10 a 45)
  const nMin = Math.max(5, Math.floor(Math.min(...ns) * 0.8));
  const nMax = Math.max(40, Math.ceil(Math.max(...ns) * 1.15));
  const curvaAjuste = [];
  for (let i = 0; i <= 16; i += 1) {
    const nVal = nMin + ((nMax - nMin) * i) / 16;
    let wPred;
    if (metodo === "une") {
      wPred = 10 ** (regUne.intercepto + regUne.pendiente * Math.log10(nVal));
    } else if (metodo === "lineal") {
      wPred = regLineal.intercepto + regLineal.pendiente * nVal;
    } else {
      wPred = regAstm.intercepto + regAstm.pendiente * Math.log10(nVal);
    }
    if (Number.isFinite(wPred) && wPred > 0) {
      curvaAjuste.push({ golpes: roundSafe(nVal, 2), humedadPct: roundSafe(wPred, 3) });
    }
  }

  return makeResult(
    true,
    {
      metodo,
      llPct: roundSafe(llActivo, 4),
      pendiente: roundSafe(regActiva.pendiente, 6),
      intercepto: roundSafe(regActiva.intercepto, 6),
      r2: roundSafe(regActiva.r2, 6),
      comparativa: {
        astm: roundSafe(llAstm, 4),
        une: roundSafe(llUne, 4),
        lineal: roundSafe(llLineal, 4)
      },
      puntosEnsayados: limpios.map((p) => ({
        golpes: roundSafe(p.golpes, 2),
        humedadPct: roundSafe(p.humedadPct, 4)
      })),
      curvaAjuste
    },
    [],
    warnings
  );
}

/**
 * Clasifica un suelo fino en la Carta de Plasticidad de Casagrande.
 * @param {number} llPct
 * @param {number} ipPct
 */
export function clasificarCasagrande(llPct, ipPct) {
  const ll = toFiniteNumber(llPct, null);
  const ip = toFiniteNumber(ipPct, null);
  if (ll === null || ip === null || ll < 0 || ip < 0) {
    return makeResult(false, null, ["LL e IP deben ser números finitos no negativos para clasificar en la Carta de Casagrande."]);
  }

  const ipLineaA = 0.73 * (ll - 20);
  const warnings = [];

  if (ip === 0) {
    return makeResult(
      true,
      {
        simbolo: "ML / NP",
        simboloBase: "ML",
        descripcion: "Suelo no plástico (IP = 0)",
        ipLineaA: roundSafe(ipLineaA, 3),
        sobreLineaA: false,
        zonaTransicionClMl: false
      },
      [],
      warnings
    );
  }

  const altaPlasticidad = ll >= 50;
  const sobreLineaA = ip >= ipLineaA;
  let simbolo;
  let simboloBase;
  let descripcion;
  const zonaTransicionClMl = !altaPlasticidad && sobreLineaA && ip >= 4 && ip <= 7;

  if (!altaPlasticidad) {
    if (sobreLineaA) {
      if (zonaTransicionClMl) {
        simbolo = "CL-ML";
        simboloBase = "CL-ML";
        descripcion = "Arcilla limosa de baja plasticidad (zona de transición 4 <= IP <= 7)";
      } else if (ip < 4) {
        simbolo = "ML";
        simboloBase = "ML";
        descripcion = "Limo inorgánico de baja plasticidad (IP < 4 sobre Línea A)";
      } else {
        simbolo = "CL";
        simboloBase = "CL";
        descripcion = "Arcilla de baja plasticidad";
      }
    } else {
      simbolo = "ML / OL";
      simboloBase = "ML";
      descripcion = "Limo o suelo orgánico de baja plasticidad";
    }
  } else if (sobreLineaA) {
    simbolo = "CH";
    simboloBase = "CH";
    descripcion = "Arcilla de alta plasticidad";
  } else {
    simbolo = "MH / OH";
    simboloBase = "MH";
    descripcion = "Limo o suelo orgánico de alta plasticidad";
  }

  return makeResult(
    true,
    {
      simbolo,
      simboloBase,
      descripcion,
      ipLineaA: roundSafe(ipLineaA, 3),
      sobreLineaA,
      zonaTransicionClMl
    },
    [],
    warnings
  );
}

/**
 * Calcula el Índice de Consistencia IC = (LL - w_nat) / IP.
 * @param {number} llPct
 * @param {number} ipPct
 * @param {number} humedadNaturalPct
 */
export function calcularIndiceConsistencia(llPct, ipPct, humedadNaturalPct) {
  const ll = toFiniteNumber(llPct, null);
  const ip = toFiniteNumber(ipPct, null);
  const wNat = toFiniteNumber(humedadNaturalPct, null);

  if (ll === null || ip === null || wNat === null || wNat < 0 || ll < 0 || ip < 0) {
    return makeResult(false, null, ["LL, IP y humedad natural deben ser números válidos no negativos."]);
  }

  if (ip === 0) {
    return makeResult(
      true,
      {
        ic: null,
        estado: "No definido (suelo no plástico, IP = 0)",
        resistenciaRef: "N/A"
      },
      [],
      ["No es posible calcular el Índice de Consistencia cuando IP = 0."]
    );
  }

  const ic = (ll - wNat) / ip;
  let estado;
  let resistenciaRef;

  if (ic > 1.0) {
    estado = "Dura";
    resistenciaRef = "> 100 kN/m²";
  } else if (Math.abs(ic - 1.0) <= 0.02) {
    estado = "Semidura";
    resistenciaRef = "~100 kN/m²";
  } else if (ic >= 0.75) {
    estado = "Firme";
    resistenciaRef = "~100 kN/m²";
  } else if (ic >= 0.5) {
    estado = "Blanda";
    resistenciaRef = "~40 kN/m²";
  } else if (ic >= 0.25) {
    estado = "Pastosa";
    resistenciaRef = "Nula";
  } else if (ic >= 0.0) {
    estado = "Semifluida";
    resistenciaRef = "Nula";
  } else {
    estado = "Fluida";
    resistenciaRef = "Nula";
  }

  return makeResult(true, {
    ic: roundSafe(ic, 4),
    estado,
    resistenciaRef
  });
}

function describirPlasticidad(ip) {
  if (ip === 0) return "No plástico (IP = 0)";
  if (ip < 4) return "Poco arcilloso (0 < IP < 4)";
  if (ip < 10) return "Moderadamente plástico (4 <= IP < 10)";
  if (ip <= 20) return "Arcilloso (10 <= IP <= 20)";
  return "Muy arcilloso (IP > 20)";
}

/**
 * Orquesta la evaluación completa de Límites de Atterberg, Casagrande e IC.
 * @param {object} [input={}]
 */
export function evaluarAtterberg(input = {}) {
  const safe = input && typeof input === "object" ? input : {};
  const warnings = [];
  const errors = [];

  // 1. Resolver LL
  let llRes = null;
  let llPct = toFiniteNumber(safe.llPct, null);
  if (Array.isArray(safe.puntosLL) && safe.puntosLL.length > 0) {
    llRes = calcularLimiteLiquido(safe.puntosLL, { metodo: safe.metodoLL || "astm" });
    if (!llRes.ok) {
      errors.push(...llRes.errors);
    } else {
      llPct = llRes.data.llPct;
      warnings.push(...llRes.warnings);
    }
  } else if (llPct === null || llPct < 0) {
    errors.push("Debe ingresar puntos de cuchara de Casagrande o un valor válido de LL (%).");
  }

  // 2. Resolver LP
  let lpRes = null;
  let lpPct = toFiniteNumber(safe.lpPct, null);
  if (Array.isArray(safe.determinacionesLP) && safe.determinacionesLP.length > 0) {
    lpRes = calcularLimitePlastico(safe.determinacionesLP);
    if (!lpRes.ok) {
      errors.push(...lpRes.errors);
    } else {
      lpPct = lpRes.data.lpPct;
      warnings.push(...lpRes.warnings);
    }
  } else if (lpPct === null || lpPct < 0) {
    errors.push("Debe ingresar determinaciones de LP o un valor válido de LP (%).");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  // Regla del Juez #3: alertar y bloquear si LP > LL (IP no puede ser negativo)
  if (lpPct > llPct) {
    return makeResult(
      false,
      null,
      [
        `Alerta crítica: LP (${roundSafe(lpPct, 2)}%) supera a LL (${roundSafe(llPct, 2)}%). El Índice de Plasticidad (IP) no puede ser negativo; verifique los ensayos.`
      ],
      warnings
    );
  }

  const ipPct = Math.max(0, llPct - lpPct);
  const clasifRes = clasificarCasagrande(llPct, ipPct);
  if (!clasifRes.ok) {
    return makeResult(false, null, clasifRes.errors, warnings);
  }

  const wNat = toFiniteNumber(safe.humedadNaturalPct, null);
  let consistencia = null;
  if (wNat !== null) {
    const icRes = calcularIndiceConsistencia(llPct, ipPct, wNat);
    if (!icRes.ok) {
      return makeResult(false, null, icRes.errors, warnings);
    }
    consistencia = icRes.data;
    warnings.push(...icRes.warnings);
  }

  return makeResult(
    true,
    {
      llPct: roundSafe(llPct, 4),
      lpPct: roundSafe(lpPct, 4),
      ipPct: roundSafe(ipPct, 4),
      descripcionPlasticidad: describirPlasticidad(ipPct),
      clasificacionCasagrande: clasifRes.data,
      consistencia,
      detalleLL: llRes ? llRes.data : null,
      detalleLP: lpRes ? lpRes.data : null,
      alertaLpMayorLl: false
    },
    [],
    warnings
  );
}
