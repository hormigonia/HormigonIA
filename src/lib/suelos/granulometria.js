/**
 * Módulo 3: Granulometría de Suelos y Clasificación USCS / UNE (Lecciones 6 y 7).
 * Unidades internas: abertura en mm, masas en g, porcentajes en %.
 */

import {
  isNonNegativeFinite,
  makeResult,
  roundSafe,
  toFiniteNumber
} from "./validators.js";

export const NORMAS_GRANULOMETRIA = {
  ASTM: {
    codigo: "ASTM",
    nombre: "ASTM / USCS",
    corteGravaMm: 4.75,
    corteFinosMm: 0.075,
    etiquetaGrava: "Nº 4 (4.75 mm)",
    etiquetaFinos: "Nº 200 (0.075 mm)"
  },
  UNE: {
    codigo: "UNE",
    nombre: "UNE / CTE",
    corteGravaMm: 2.0,
    corteFinosMm: 0.08,
    etiquetaGrava: "2.0 mm",
    etiquetaFinos: "0.08 mm"
  }
};

/**
 * Interpolación logarítmica para hallar el diámetro D_T (mm) correspondiente al T% pasante.
 * Nunca extrapola fuera del rango medido (Regla del Juez #4).
 * @param {Array<{ aberturaMm: number, pasantePct: number }>} curvaOrdenadaDesc
 * @param {number} targetPct
 * @returns {number|null}
 */
export function interpolarDiametroLog(curvaOrdenadaDesc, targetPct) {
  if (!Array.isArray(curvaOrdenadaDesc) || curvaOrdenadaDesc.length < 2) return null;
  const puntos = curvaOrdenadaDesc
    .filter((p) => p && Number.isFinite(p.aberturaMm) && p.aberturaMm > 0 && Number.isFinite(p.pasantePct))
    .sort((a, b) => a.aberturaMm - b.aberturaMm); // ascendente en diámetro

  if (puntos.length < 2) return null;

  const minPasa = Math.min(...puntos.map((p) => p.pasantePct));
  const maxPasa = Math.max(...puntos.map((p) => p.pasantePct));
  if (targetPct < minPasa - 1e-6 || targetPct > maxPasa + 1e-6) {
    return null;
  }

  for (let i = 0; i < puntos.length; i += 1) {
    if (Math.abs(puntos[i].pasantePct - targetPct) <= 1e-6) {
      return puntos[i].aberturaMm;
    }
  }

  for (let i = 0; i < puntos.length - 1; i += 1) {
    const inf = puntos[i];
    const sup = puntos[i + 1];
    const pInf = inf.pasantePct;
    const pSup = sup.pasantePct;

    if ((pInf <= targetPct && pSup >= targetPct) || (pSup <= targetPct && pInf >= targetPct)) {
      if (Math.abs(pSup - pInf) < 1e-12) continue;
      const logDInf = Math.log10(inf.aberturaMm);
      const logDSup = Math.log10(sup.aberturaMm);
      const logDT = logDInf + ((targetPct - pInf) / (pSup - pInf)) * (logDSup - logDInf);
      const dT = 10 ** logDT;
      return Number.isFinite(dT) && dT > 0 ? dT : null;
    }
  }

  return null;
}

/**
 * Clasifica un suelo a partir de diámetros característicos (D10, D30, D60)
 * y porcentajes de grava, arena y finos ya conocidos.
 * @param {object} [params={}]
 */
export function clasificarGranulometriaDesdeParametros(params = {}) {
  const safe = params && typeof params === "object" ? params : {};
  const normaKey = String(safe.norma || "ASTM").toUpperCase();
  const norma = NORMAS_GRANULOMETRIA[normaKey];
  if (!norma) {
    return makeResult(false, null, [`Normativa de tamices no soportada: "${normaKey}". Use "ASTM" o "UNE".`]);
  }

  const finosPct = toFiniteNumber(safe.finosPct, null);
  const gravaInput = toFiniteNumber(safe.gravaTotalPct, null);
  const arenaInput = toFiniteNumber(safe.arenaTotalPct, null);
  const d10 = toFiniteNumber(safe.d10, null);
  const d30 = toFiniteNumber(safe.d30, null);
  const d60 = toFiniteNumber(safe.d60, null);

  if (finosPct === null || finosPct < 0 || finosPct > 100) {
    return makeResult(false, null, ["El porcentaje de finos debe estar entre 0% y 100%."]);
  }

  const fraccionGruesaPct = Math.max(0, 100 - finosPct);
  let gravaTotalPct = gravaInput;
  let arenaTotalPct = arenaInput;

  if (gravaTotalPct === null && arenaTotalPct !== null) {
    gravaTotalPct = Math.max(0, fraccionGruesaPct - arenaTotalPct);
  } else if (arenaTotalPct === null && gravaTotalPct !== null) {
    arenaTotalPct = Math.max(0, fraccionGruesaPct - gravaTotalPct);
  } else if (gravaTotalPct === null && arenaTotalPct === null) {
    return makeResult(false, null, ["Debe informar al menos el porcentaje de grava o arena."]);
  }

  if (gravaTotalPct < 0 || arenaTotalPct < 0 || gravaTotalPct + arenaTotalPct + finosPct > 100.5) {
    return makeResult(false, null, ["Las fracciones de grava, arena y finos superan el 100% o son negativas."]);
  }

  const warnings = [];
  const requiereSedimentacion = finosPct > 10;
  if (requiereSedimentacion) {
    warnings.push(
      `El contenido de finos (${roundSafe(finosPct, 2)}%) supera el 10%: requiere ensayo de sedimentación (hidrómetro) para caracterizar la fracción fina.`
    );
  }

  const gravaFgPct = fraccionGruesaPct > 0 ? (gravaTotalPct / fraccionGruesaPct) * 100 : 0;
  const arenaFgPct = fraccionGruesaPct > 0 ? (arenaTotalPct / fraccionGruesaPct) * 100 : 0;

  let cu = null;
  let cc = null;
  if (d10 !== null && d10 > 0 && d60 !== null && d60 > 0) {
    cu = d60 / d10;
  }
  if (d10 !== null && d10 > 0 && d30 !== null && d30 > 0 && d60 !== null && d60 > 0) {
    cc = (d30 * d30) / (d10 * d60);
  }

  if (finosPct > 50) {
    warnings.push("Más del 50% pasa el tamiz de finos: corresponde a un Suelo Fino; clasificar mediante Módulo 2 (Atterberg / Casagrande).");
    return makeResult(
      true,
      {
        norma: norma.codigo,
        normaNombre: norma.nombre,
        finosPct: roundSafe(finosPct, 2),
        fraccionGruesaPct: roundSafe(fraccionGruesaPct, 2),
        gravaTotalPct: roundSafe(gravaTotalPct, 2),
        arenaTotalPct: roundSafe(arenaTotalPct, 2),
        gravaFraccionGruesaPct: roundSafe(gravaFgPct, 2),
        arenaFraccionGruesaPct: roundSafe(arenaFgPct, 2),
        d10Mm: d10 !== null ? roundSafe(d10, 4) : null,
        d30Mm: d30 !== null ? roundSafe(d30, 4) : null,
        d60Mm: d60 !== null ? roundSafe(d60, 4) : null,
        cu: cu !== null ? roundSafe(cu, 2) : null,
        cc: cc !== null ? roundSafe(cc, 2) : null,
        esSueloFino: true,
        requiereAtterberg: true,
        requiereSedimentacion,
        simbolo: "FINO (Ir a Atterberg)",
        descripcion: "Suelo de grano fino (> 50% finos). Definir CL / CH / ML / MH en Módulo 2."
      },
      [],
      warnings
    );
  }

  const esGrava = gravaFgPct > 50;
  const letraGrupo = esGrava ? "G" : "S";
  const nombreGrupo = esGrava ? "Grava" : "Arena";

  let simbolo;
  let descripcion;

  if (cu === null || cc === null) {
    simbolo = `${letraGrupo} (Sin Cu/Cc)`;
    descripcion = `${nombreGrupo}: faltan diámetros D10/D30/D60 en rango para verificar gradación.`;
    warnings.push("No se pudieron determinar D10, D30 o D60 completos dentro del rango ensayado; no se extrapolan valores.");
  } else {
    const criterioCu = esGrava ? cu > 4 : cu > 6;
    const criterioCc = cc >= 1 && cc <= 3;
    const bienGraduado = criterioCu && criterioCc;
    simbolo = `${letraGrupo}${bienGraduado ? "W" : "P"}`;
    descripcion = `${nombreGrupo} ${bienGraduado ? "bien graduada" : "pobremente graduada"}`;
  }

  return makeResult(
    true,
    {
      norma: norma.codigo,
      normaNombre: norma.nombre,
      finosPct: roundSafe(finosPct, 2),
      fraccionGruesaPct: roundSafe(fraccionGruesaPct, 2),
      gravaTotalPct: roundSafe(gravaTotalPct, 2),
      arenaTotalPct: roundSafe(arenaTotalPct, 2),
      gravaFraccionGruesaPct: roundSafe(gravaFgPct, 2),
      arenaFraccionGruesaPct: roundSafe(arenaFgPct, 2),
      d10Mm: d10 !== null ? roundSafe(d10, 4) : null,
      d30Mm: d30 !== null ? roundSafe(d30, 4) : null,
      d60Mm: d60 !== null ? roundSafe(d60, 4) : null,
      cu: cu !== null ? roundSafe(cu, 2) : null,
      cc: cc !== null ? roundSafe(cc, 2) : null,
      esSueloFino: false,
      requiereAtterberg: false,
      requiereSedimentacion,
      simbolo,
      descripcion
    },
    [],
    warnings
  );
}

/**
 * Busca el % pasante en un tamiz dado por su abertura nominal (mm) o interpolando en la curva.
 */
function obtenerPasanteEnCorte(tabla, corteMm) {
  const exacto = tabla.find((r) => Math.abs(r.aberturaMm - corteMm) <= Math.max(0.015, corteMm * 0.03));
  if (exacto) return exacto.pasantePct;

  // Interpolación lineal en log10(D) sobre pasantePct si el corte cae entre dos tamices
  const asc = [...tabla].sort((a, b) => a.aberturaMm - b.aberturaMm);
  for (let i = 0; i < asc.length - 1; i += 1) {
    const inf = asc[i];
    const sup = asc[i + 1];
    if (inf.aberturaMm <= corteMm && sup.aberturaMm >= corteMm) {
      const logInf = Math.log10(inf.aberturaMm);
      const logSup = Math.log10(sup.aberturaMm);
      const logC = Math.log10(corteMm);
      if (Math.abs(logSup - logInf) < 1e-12) return inf.pasantePct;
      return inf.pasantePct + ((logC - logInf) / (logSup - logInf)) * (sup.pasantePct - inf.pasantePct);
    }
  }
  return null;
}

/**
 * Analiza una granulometría completa a partir de tamices (pesos retenidos o % pasante).
 * @param {object} [input={}]
 */
export function analizarGranulometria(input = {}) {
  const safe = input && typeof input === "object" ? input : {};
  const normaKey = String(safe.norma || "ASTM").toUpperCase();
  const norma = NORMAS_GRANULOMETRIA[normaKey];
  if (!norma) {
    return makeResult(false, null, [`Normativa no soportada: "${normaKey}". Use "ASTM" o "UNE".`]);
  }

  if (!Array.isArray(safe.tamices) || safe.tamices.length < 2) {
    return makeResult(false, null, ["Debe ingresar al menos 2 tamices para analizar la curva granulométrica."]);
  }

  const errors = [];
  const warnings = [];
  const modoPasanteDirecto = safe.tamices.every((t) => toFiniteNumber(t?.pasantePct, null) !== null);

  let tabla = [];
  let masaTotalG = null;

  if (modoPasanteDirecto) {
    safe.tamices.forEach((t, idx) => {
      const ab = toFiniteNumber(t?.aberturaMm, null);
      const pasa = toFiniteNumber(t?.pasantePct, null);
      if (ab === null || ab <= 0) {
        errors.push(`Tamiz #${idx + 1}: la abertura (mm) debe ser mayor que cero.`);
      }
      if (pasa === null || pasa < 0 || pasa > 100) {
        errors.push(`Tamiz #${idx + 1}: el % pasante debe estar entre 0% y 100%.`);
      }
      if (ab !== null && ab > 0 && pasa !== null && pasa >= 0 && pasa <= 100) {
        tabla.push({
          tamiz: String(t?.tamiz || `${ab} mm`),
          aberturaMm: ab,
          retenidoG: null,
          retParcialPct: null,
          retAcumPct: roundSafe(100 - pasa, 2),
          pasantePct: roundSafe(pasa, 2)
        });
      }
    });
    if (errors.length > 0) return makeResult(false, null, errors, warnings);
    tabla.sort((a, b) => b.aberturaMm - a.aberturaMm);
  } else {
    const fondoG = toFiniteNumber(safe.fondoG, 0) || 0;
    if (fondoG < 0) {
      return makeResult(false, null, ["El peso en fondo (cazoleta) no puede ser negativo."]);
    }

    const crudos = [];
    let sumaRetenidos = 0;
    safe.tamices.forEach((t, idx) => {
      const ab = toFiniteNumber(t?.aberturaMm, null);
      const ret = toFiniteNumber(t?.retenidoG, 0);
      if (ab === null || ab <= 0) {
        errors.push(`Tamiz #${idx + 1}: la abertura (mm) debe ser mayor que cero.`);
        return;
      }
      if (!isNonNegativeFinite(ret)) {
        errors.push(`Tamiz #${idx + 1}: el peso retenido no puede ser negativo.`);
        return;
      }
      sumaRetenidos += ret;
      crudos.push({
        tamiz: String(t?.tamiz || `${ab} mm`),
        aberturaMm: ab,
        retenidoG: ret
      });
    });

    if (errors.length > 0) return makeResult(false, null, errors, warnings);

    const masaInput = toFiniteNumber(safe.masaTotalG, null);
    masaTotalG = masaInput !== null ? masaInput : sumaRetenidos + fondoG;

    if (masaTotalG === null || masaTotalG <= 0) {
      return makeResult(false, null, ["La masa total de la muestra debe ser mayor que cero."]);
    }

    if (sumaRetenidos > masaTotalG + 1e-4) {
      return makeResult(false, null, [
        `La suma de pesos retenidos (${roundSafe(sumaRetenidos, 2)} g) supera la masa total (${roundSafe(masaTotalG, 2)} g).`
      ]);
    }

    crudos.sort((a, b) => b.aberturaMm - a.aberturaMm);
    let acumG = 0;
    tabla = crudos.map((item) => {
      acumG += item.retenidoG;
      const retParcialPct = (item.retenidoG / masaTotalG) * 100;
      const retAcumPct = Math.min(100, (acumG / masaTotalG) * 100);
      const pasantePct = Math.max(0, 100 - retAcumPct);
      return {
        tamiz: item.tamiz,
        aberturaMm: item.aberturaMm,
        retenidoG: roundSafe(item.retenidoG, 3),
        retParcialPct: roundSafe(retParcialPct, 2),
        retAcumPct: roundSafe(retAcumPct, 2),
        pasantePct: roundSafe(pasantePct, 2)
      };
    });
  }

  const pasaCorteGrava = obtenerPasanteEnCorte(tabla, norma.corteGravaMm);
  const pasaCorteFinos = obtenerPasanteEnCorte(tabla, norma.corteFinosMm);

  const finosPct = pasaCorteFinos !== null ? Math.max(0, Math.min(100, pasaCorteFinos)) : tabla[tabla.length - 1].pasantePct;
  const gravaTotalPct = pasaCorteGrava !== null ? Math.max(0, Math.min(100, 100 - pasaCorteGrava)) : 0;
  const arenaTotalPct = Math.max(0, 100 - gravaTotalPct - finosPct);

  if (pasaCorteFinos === null) {
    warnings.push(`No se encontró el tamiz de finos ${norma.etiquetaFinos}; se utilizó el último tamiz disponible (${tabla[tabla.length - 1].tamiz}).`);
  }

  const d10 = interpolarDiametroLog(tabla, 10);
  const d30 = interpolarDiametroLog(tabla, 30);
  const d60 = interpolarDiametroLog(tabla, 60);

  const clasif = clasificarGranulometriaDesdeParametros({
    norma: norma.codigo,
    finosPct,
    gravaTotalPct,
    arenaTotalPct,
    d10,
    d30,
    d60
  });

  if (!clasif.ok) {
    return makeResult(false, null, clasif.errors, [...warnings, ...clasif.warnings]);
  }

  return makeResult(
    true,
    {
      ...clasif.data,
      masaTotalG: masaTotalG !== null ? roundSafe(masaTotalG, 2) : null,
      tablaTamices: tabla
    },
    [],
    [...warnings, ...clasif.warnings]
  );
}
