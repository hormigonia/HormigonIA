/**
 * Módulo 4: Planificación de Reconocimiento del Terreno según CTE DB-SE-C (Lección 8).
 */

import { makeResult, roundSafe, toFiniteNumber } from "./validators.js";

/**
 * Distancias máximas entre puntos d_max (m) y profundidades mínimas orientativas P (m)
 * bajo el nivel final de excavación/cimentación para T1 y T2.
 */
export const TABLA_CTE_RECONOCIMIENTO = {
  T1: {
    C0: { dMaxM: 35, profundidadMinM: 6, puntosMinimos: 3 },
    C1: { dMaxM: 35, profundidadMinM: 6, puntosMinimos: 3 },
    C2: { dMaxM: 30, profundidadMinM: 12, puntosMinimos: 3 },
    C3: { dMaxM: 25, profundidadMinM: 14, puntosMinimos: 3 },
    C4: { dMaxM: 20, profundidadMinM: 16, puntosMinimos: 3 }
  },
  T2: {
    C0: { dMaxM: 30, profundidadMinM: 18, puntosMinimos: 3 },
    C1: { dMaxM: 30, profundidadMinM: 18, puntosMinimos: 3 },
    C2: { dMaxM: 25, profundidadMinM: 25, puntosMinimos: 3 },
    C3: { dMaxM: 20, profundidadMinM: 30, puntosMinimos: 3 },
    C4: { dMaxM: 17, profundidadMinM: 35, puntosMinimos: 3 }
  }
};

export const DESCRIPCION_CONSTRUCCION = {
  C0: "C0: < 4 plantas y superficie < 300 m²",
  C1: "C1: < 4 plantas y superficie >= 300 m²",
  C2: "C2: Edificios de 4 a 10 plantas",
  C3: "C3: Edificios de 11 a 20 plantas",
  C4: "C4: > 20 plantas o construcciones singulares / monumentales"
};

/**
 * Determina la categoría C0–C4 a partir de número de plantas y superficie.
 * @param {{ plantas?: number, superficieM2?: number, esSingular?: boolean }} [params={}]
 * @returns {string}
 */
export function determinarTipoConstruccion(params = {}) {
  if (params?.esSingular) return "C4";
  const plantas = toFiniteNumber(params?.plantas, null);
  const sup = toFiniteNumber(params?.superficieM2, null);

  if (plantas !== null) {
    if (plantas > 20) return "C4";
    if (plantas >= 11) return "C3";
    if (plantas >= 4) return "C2";
    if (sup !== null && sup >= 300) return "C1";
    return "C0";
  }
  if (sup !== null && sup >= 300) return "C1";
  return "C0";
}

/**
 * Planifica el reconocimiento del terreno (distancia máxima, profundidad mínima,
 * cantidad mínima de puntos y selección Calicata vs Sondeo Mecánico).
 * @param {object} [input={}]
 */
export function planificarReconocimientoCTE(input = {}) {
  const safe = input && typeof input === "object" ? input : {};
  const errors = [];
  const warnings = [];

  const grupoTerreno = String(safe.grupoTerreno || "T1").toUpperCase();
  if (!["T1", "T2", "T3"].includes(grupoTerreno)) {
    errors.push(`Grupo de terreno inválido: "${grupoTerreno}". Use T1, T2 o T3.`);
  }

  let tipoConstruccion = safe.tipoConstruccion ? String(safe.tipoConstruccion).toUpperCase() : null;
  if (!tipoConstruccion) {
    tipoConstruccion = determinarTipoConstruccion({
      plantas: safe.plantas,
      superficieM2: safe.superficiePlantaM2,
      esSingular: safe.esSingular
    });
  }
  if (!DESCRIPCION_CONSTRUCCION[tipoConstruccion]) {
    errors.push(`Tipo de construcción inválido: "${tipoConstruccion}". Use C0, C1, C2, C3 o C4.`);
  }

  const profUsuario = toFiniteNumber(safe.profundidadPrevistaM, null);
  const supPlanta = toFiniteNumber(safe.superficiePlantaM2, null);

  if (profUsuario !== null && profUsuario <= 0) {
    errors.push("La profundidad prevista de reconocimiento debe ser mayor que cero.");
  }
  if (supPlanta !== null && supPlanta <= 0) {
    errors.push("La superficie en planta debe ser mayor que cero.");
  }

  if (errors.length > 0) {
    return makeResult(false, null, errors, warnings);
  }

  const reglaTabla = grupoTerreno === "T3" ? null : TABLA_CTE_RECONOCIMIENTO[grupoTerreno][tipoConstruccion];
  const aplicaCuadroEstandar = grupoTerreno !== "T3";

  let dMaxM = reglaTabla ? reglaTabla.dMaxM : null;
  let profundidadMinM = reglaTabla ? reglaTabla.profundidadMinM : null;

  if (!aplicaCuadroEstandar) {
    warnings.push(
      "Grupo T3 (Desfavorable): el cuadro estándar CTE no aplica. Planificar campaña geotécnica específica hasta alcanzar estrato firme competente."
    );
  }

  // Mínimo absoluto 3 puntos siempre; si se indica superficie, validar cobertura por d_max²
  let puntosRecomendados = 3;
  if (supPlanta !== null && dMaxM !== null && dMaxM > 0) {
    const porArea = Math.ceil(supPlanta / (dMaxM * dMaxM));
    puntosRecomendados = Math.max(3, porArea);
  }

  const profundidadEvaluarM = profUsuario !== null ? profUsuario : (profundidadMinM ?? 6.0);
  const nivelFreatico = Boolean(safe.nivelFreatico);
  const terrenoExcavable = safe.terrenoExcavable === undefined ? true : Boolean(safe.terrenoExcavable);
  const requiereSPT = Boolean(safe.requiereSPT);
  const requiereMuestrasInalteradas = Boolean(safe.requiereMuestrasInalteradas);

  const motivosSondeo = [];
  if (profundidadEvaluarM >= 4.0) {
    motivosSondeo.push(`Profundidad requerida/prevista (${roundSafe(profundidadEvaluarM, 2)} m) >= 4.0 m`);
  }
  if (nivelFreatico) {
    motivosSondeo.push("Presencia de nivel freático en zona de exploración");
  }
  if (!terrenoExcavable) {
    motivosSondeo.push("Terreno no excavable mecánicamente (roca / horizonte muy duro)");
  }
  if (requiereSPT) {
    motivosSondeo.push("Requiere ejecución de ensayos SPT (UNE-EN ISO 22476-3)");
  }
  if (requiereMuestrasInalteradas) {
    motivosSondeo.push("Requiere toma de muestras inalteradas profundas");
  }

  const esCalicata = motivosSondeo.length === 0;
  const metodoReconocimiento = esCalicata ? "Calicata / Pozo" : "Sondeo Mecánico";

  if (esCalicata && profundidadEvaluarM > 1.5) {
    warnings.push(
      `Seguridad en calicata (${roundSafe(profundidadEvaluarM, 2)} m > 1.5 m): obligatorio entibar las paredes si supera 1.5 – 2.0 m de profundidad.`
    );
  }

  return makeResult(
    true,
    {
      grupoTerreno,
      tipoConstruccion,
      descripcionConstruccion: DESCRIPCION_CONSTRUCCION[tipoConstruccion],
      aplicaCuadroEstandar,
      dMaxM,
      profundidadMinM,
      profundidadEvaluarM: roundSafe(profundidadEvaluarM, 2),
      puntosMinimosAbsolutos: 3,
      puntosRecomendados,
      criterioDistribucion:
        "Ubicar los puntos en el perímetro de la planta edificada y en el centro; nunca en patios o zonas sin carga.",
      metodoReconocimiento,
      esCalicata,
      motivosSondeo
    },
    [],
    warnings
  );
}
