/**
 * Módulo 5: Ensayo de Penetración Estándar – SPT (Lección 9).
 * Norma: UNE-EN ISO 22476-3 (maza 63.5 kg, caída 76.2 cm, 3 tramos de 15 cm).
 */

import { isNonNegativeFinite, makeResult, roundSafe, toFiniteNumber } from "./validators.js";

export const SPT_ESPECIFICACION = {
  norma: "UNE-EN ISO 22476-3",
  masaKg: 63.5,
  caidaCm: 76.2,
  tramosCm: 15,
  umbralRechazoPorTramo: 50,
  valorGraficoRechazo: 100
};

function clasificarCompacidadSPT(nSpt) {
  if (nSpt === null) return "Rechazo (estrato muy denso / roca)";
  if (nSpt < 4) return "Muy suelta (N < 4)";
  if (nSpt < 10) return "Suelta (4 <= N < 10)";
  if (nSpt < 30) return "Medianamente densa (10 <= N < 30)";
  if (nSpt < 50) return "Densa (30 <= N < 50)";
  return "Muy densa (N >= 50)";
}

/**
 * Evalúa una lectura individual de SPT en profundidad z (m).
 * N0_15 es de asiento y NUNCA se suma a N_SPT.
 * Si cualquier tramo >= 50 golpes -> resultado = "R" y valorGrafico = 100.
 * @param {object} [input={}]
 */
export function evaluarPuntoSPT(input = {}) {
  const safe = input && typeof input === "object" ? input : {};
  const errors = [];

  const profundidadM = toFiniteNumber(safe.profundidadM ?? safe.z, null);
  const n0_15 = toFiniteNumber(safe.n0_15, null);
  const n15_30 = toFiniteNumber(safe.n15_30, null);
  const n30_45 = toFiniteNumber(safe.n30_45, null);

  if (!isNonNegativeFinite(profundidadM)) {
    errors.push("La profundidad z (m) debe ser un número >= 0.");
  }
  if (!isNonNegativeFinite(n0_15) || !isNonNegativeFinite(n15_30) || !isNonNegativeFinite(n30_45)) {
    errors.push("Los tres tramos de golpeo (N0-15, N15-30, N30-45) deben ser números >= 0.");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors);
  }

  const umbral = SPT_ESPECIFICACION.umbralRechazoPorTramo;
  const esRechazo = n0_15 >= umbral || n15_30 >= umbral || n30_45 >= umbral;
  const nSpt = esRechazo ? null : Math.round(n15_30 + n30_45);
  const resultado = esRechazo ? "R" : nSpt;
  const valorGrafico = esRechazo ? SPT_ESPECIFICACION.valorGraficoRechazo : nSpt;

  return makeResult(true, {
    profundidadM: roundSafe(profundidadM, 3),
    n0_15: Math.round(n0_15),
    n15_30: Math.round(n15_30),
    n30_45: Math.round(n30_45),
    esRechazo,
    nSpt,
    resultado,
    valorGrafico,
    compacidadOrientativa: clasificarCompacidadSPT(nSpt)
  });
}

/**
 * Procesa una campaña completa de lecturas SPT, ordenadas por profundidad creciente.
 * @param {Array<object>} [lecturas=[]]
 */
export function procesarPerfilSPT(lecturas = []) {
  if (!Array.isArray(lecturas) || lecturas.length === 0) {
    return makeResult(false, null, ["Debe ingresar al menos una lectura de ensayo SPT."]);
  }

  const errors = [];
  const warnings = [];
  const puntos = [];

  lecturas.forEach((item, idx) => {
    const res = evaluarPuntoSPT(item);
    if (!res.ok) {
      errors.push(`Lectura SPT #${idx + 1}: ${res.errors.join(" ")}`);
    } else {
      puntos.push(res.data);
    }
  });

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  puntos.sort((a, b) => a.profundidadM - b.profundidadM);

  const validos = puntos.filter((p) => !p.esRechazo && p.nSpt !== null);
  const cantidadRechazos = puntos.filter((p) => p.esRechazo).length;
  const nPromedioValidos =
    validos.length > 0
      ? roundSafe(validos.reduce((acc, p) => acc + p.nSpt, 0) / validos.length, 1)
      : null;

  if (cantidadRechazos > 0) {
    warnings.push(`Se registró rechazo ("R") en ${cantidadRechazos} cota(s); graficado con valor 100.`);
  }

  return makeResult(
    true,
    {
      especificacion: SPT_ESPECIFICACION,
      puntos,
      serieGrafico: puntos.map((p) => ({
        x: p.valorGrafico,
        y: p.profundidadM,
        etiqueta: p.esRechazo ? "R (100)" : String(p.nSpt)
      })),
      resumen: {
        cantidadEnsayos: puntos.length,
        cantidadRechazos,
        profundidadMaximaM: puntos[puntos.length - 1].profundidadM,
        nPromedioValidos
      }
    },
    [],
    warnings
  );
}
