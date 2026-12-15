/**
 * Utilidades de validación, parseo seguro y conversión explícita de unidades
 * para el motor geotécnico (unidades base internas: g, cm³, mm, %).
 */

export const GAMMA_WATER_G_CM3 = 1.0;

/**
 * Convierte un valor numérico o cadena (admite coma decimal) a número finito.
 * Nunca devuelve NaN ni Infinity.
 * @param {unknown} value
 * @param {number|null} [fallback=null]
 * @returns {number|null}
 */
export function toFiniteNumber(value, fallback = null) {
  if (value === null || value === undefined || typeof value === "boolean") {
    return fallback;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".");
    if (cleaned === "") return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

/**
 * Verifica que el valor sea un número finito estrictamente mayor que cero.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPositiveFinite(value) {
  const num = toFiniteNumber(value, null);
  return num !== null && num > 0;
}

/**
 * Verifica que el valor sea un número finito mayor o igual a cero.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isNonNegativeFinite(value) {
  const num = toFiniteNumber(value, null);
  return num !== null && num >= 0;
}

/**
 * Redondea un número finito de forma segura; devuelve null si no es finito.
 * @param {number} value
 * @param {number} [decimals=4]
 * @returns {number|null}
 */
export function roundSafe(value, decimals = 4) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Construye una respuesta uniforme y libre de undefined.
 * @template T
 * @param {boolean} ok
 * @param {T|null} data
 * @param {string[]} [errors=[]]
 * @param {string[]} [warnings=[]]
 * @returns {{ ok: boolean, data: T|null, errors: string[], warnings: string[] }}
 */
export function makeResult(ok, data, errors = [], warnings = []) {
  return {
    ok: Boolean(ok),
    data: data === undefined ? null : data,
    errors: Array.isArray(errors) ? errors.filter(Boolean) : [],
    warnings: Array.isArray(warnings) ? warnings.filter(Boolean) : []
  };
}

/**
 * Convierte densidad en g/cm³ a kg/m³ (para renderizado en UI).
 * @param {number|null} gCm3
 * @returns {number|null}
 */
export function gCm3ToKgM3(gCm3) {
  const v = toFiniteNumber(gCm3, null);
  return v === null ? null : roundSafe(v * 1000, 2);
}

/**
 * Convierte densidad en g/cm³ a peso específico aproximado en kN/m³ (× 9.81).
 * @param {number|null} gCm3
 * @returns {number|null}
 */
export function gCm3ToKnM3(gCm3) {
  const v = toFiniteNumber(gCm3, null);
  return v === null ? null : roundSafe(v * 9.81, 3);
}

/**
 * Convierte presión en MPa a kg/cm² (1 MPa ≈ 10 kg/cm² según especificación).
 * @param {number|null} mpa
 * @returns {number|null}
 */
export function mpaToKgCm2(mpa) {
  const v = toFiniteNumber(mpa, null);
  return v === null ? null : roundSafe(v * 10, 3);
}

/**
 * Convierte presión en MPa a kN/m² (× 1000).
 * @param {number|null} mpa
 * @returns {number|null}
 */
export function mpaToKnM2(mpa) {
  const v = toFiniteNumber(mpa, null);
  return v === null ? null : roundSafe(v * 1000, 1);
}

/**
 * Recorre recursivamente un objeto o arreglo y detecta valores inválidos
 * (NaN, Infinity, -Infinity o undefined). Útil para invariantes de tests.
 * @param {unknown} value
 * @param {string} [path="root"]
 * @returns {string[]} Lista de rutas inválidas encontradas.
 */
export function findInvalidOutputs(value, path = "root") {
  const invalid = [];
  if (value === undefined) {
    invalid.push(`${path}: undefined`);
    return invalid;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      invalid.push(`${path}: ${String(value)}`);
    }
    return invalid;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      invalid.push(...findInvalidOutputs(value[i], `${path}[${i}]`));
    }
    return invalid;
  }
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      invalid.push(...findInvalidOutputs(v, `${path}.${k}`));
    }
  }
  return invalid;
}
