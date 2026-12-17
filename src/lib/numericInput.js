/**
 * Utilidades compartidas de normalización y validación de entradas numéricas
 * para todas las pestañas de HormigónIA.
 * Acepta coma (,) y punto (.) como separador decimal y evita el bloqueo nativo de <input type="number">.
 */

/**
 * Parsea un valor decimal aceptando coma (,) o punto (.).
 * Devuelve un número finito o `undefined` si está vacío, es booleano o inválido.
 */
export function parseDecimalNumber(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === "boolean") {
    return undefined;
  }
  if (typeof rawValue === "number") {
    return Number.isFinite(rawValue) ? rawValue : undefined;
  }
  const normalized = String(rawValue).trim().replace(/\s+/g, "").replace(",", ".");
  if (normalized === "") return undefined;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(normalized)) return undefined;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : undefined;
}

/**
 * Parsea un entero puro (sin decimales).
 * Devuelve un entero finito o `undefined`.
 */
export function parseIntegerNumber(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === "boolean") {
    return undefined;
  }
  if (typeof rawValue === "number") {
    return Number.isInteger(rawValue) && Number.isFinite(rawValue) ? rawValue : undefined;
  }
  const cleaned = String(rawValue).trim().replace(/\s+/g, "");
  if (cleaned === "") return undefined;
  if (!/^[+-]?\d+$/.test(cleaned)) return undefined;
  const num = Number(cleaned);
  return Number.isSafeInteger(num) ? num : undefined;
}

/**
 * Formatea un número usando coma decimal para mostrar en inputs o hints.
 */
export function formatCommaNumber(val, decimals = null) {
  const num = parseDecimalNumber(val);
  if (num === undefined) return "";
  const str = decimals !== null && Number.isInteger(decimals)
    ? num.toFixed(decimals)
    : String(num);
  return str.replace(".", ",");
}

/**
 * Verifica si el texto es válido para feedback visual (vacío siempre se considera válido).
 */
export function isValidNumericText(rawValue, { integer = false, allowR = false } = {}) {
  if (rawValue === null || rawValue === undefined) return true;
  const trimmed = String(rawValue).trim();
  if (trimmed === "") return true;
  if (allowR && trimmed.toUpperCase() === "R") return true;
  return integer
    ? parseIntegerNumber(trimmed) !== undefined
    : parseDecimalNumber(trimmed) !== undefined;
}
