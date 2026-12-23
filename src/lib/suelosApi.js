/**
 * Cliente HTTP liviano para el módulo de Geotecnia y Laboratorio de Suelos.
 * Todos los cálculos y validaciones geotécnicas se ejecutan en el backend FastAPI (/api/suelos/*).
 */

function resolveApiBaseUrl() {
  if (typeof window !== "undefined" && typeof window.HORMIGONIA_API_BASE === "string") {
    return window.HORMIGONIA_API_BASE.replace(/\/+$/, "");
  }
  return "";
}

function extractErrorMessages(body, status, path) {
  if (Array.isArray(body?.errors) && body.errors.length > 0) {
    return body.errors.map((err) => String(err));
  }
  if (Array.isArray(body?.detail) && body.detail.length > 0) {
    return body.detail.map((item) => {
      if (item && typeof item === "object") {
        const loc = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== "body").join(".")
          : "";
        const msg = item.msg ? String(item.msg) : "Valor inválido";
        return loc ? `${loc}: ${msg}` : msg;
      }
      return String(item);
    });
  }
  if (typeof body?.detail === "string" && body.detail.trim()) {
    return [body.detail];
  }
  return [`Error HTTP ${status} al consultar ${path}.`];
}

async function requestSuelosApi(path, method = "POST", payload = undefined, { signal } = {}) {
  const url = `${resolveApiBaseUrl()}${path}`;
  const headers = { Accept: "application/json" };
  const options = { method, headers };
  if (signal) options.signal = signal;

  if (method !== "GET" && payload !== undefined) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(payload);
  }

  try {
    const response = await fetch(url, options);
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      const errors = extractErrorMessages(body, response.status, path);
      return {
        ok: false,
        data: null,
        errors,
        warnings: Array.isArray(body?.warnings) ? body.warnings : []
      };
    }

    if (!body || typeof body !== "object") {
      return {
        ok: false,
        data: null,
        errors: ["Respuesta inválida del servidor de suelos."],
        warnings: []
      };
    }

    return {
      ok: Boolean(body.ok),
      data: body.data ?? null,
      errors: Array.isArray(body.errors) ? body.errors : [],
      warnings: Array.isArray(body.warnings) ? body.warnings : []
    };
  } catch (err) {
    const isAbort = err && (err.name === "AbortError" || err.code === 20);
    return {
      ok: false,
      aborted: Boolean(isAbort),
      data: null,
      errors: isAbort
        ? ["Consulta cancelada."]
        : [err?.message ? `Error de conexión: ${err.message}` : "Error de conexión con el servidor."],
      warnings: []
    };
  }
}

export function calcularBaseCte(payload = {}) {
  return requestSuelosApi("/api/suelos/base-cte", "POST", payload);
}

export function calcularFisicas(payload = {}) {
  return requestSuelosApi("/api/suelos/fisicas", "POST", payload);
}

export function calcularAtterberg(payload = {}) {
  return requestSuelosApi("/api/suelos/atterberg", "POST", payload);
}

export function calcularGranulometria(payload = {}) {
  return requestSuelosApi("/api/suelos/granulometria", "POST", payload);
}

export function calcularReconocimiento(payload = {}) {
  return requestSuelosApi("/api/suelos/reconocimiento", "POST", payload);
}

export function calcularSpt(payload = {}) {
  return requestSuelosApi("/api/suelos/spt", "POST", payload);
}

export function calcularProctor(payload = {}) {
  return requestSuelosApi("/api/suelos/proctor", "POST", payload);
}

export function obtenerEjemplosSuelos() {
  return requestSuelosApi("/api/suelos/ejemplos", "GET");
}

export function consultarPrediagnosticoRegional(payload = {}, options = {}) {
  return requestSuelosApi("/api/suelos/prediagnostico-regional", "POST", payload, options);
}

export function detectarNormaUbicacion(payload = {}, options = {}) {
  return requestSuelosApi("/api/suelos/detectar-norma", "POST", payload, options);
}

export function consultarTrayectoPlanta(payload = {}, options = {}) {
  return requestSuelosApi("/api/suelos/trayecto-planta", "POST", payload, options);
}

// Helpers puros de presentación de unidades (solo formateo UI)
function roundDisplay(value, decimals) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const f = 10 ** decimals;
  return Math.round((num + Number.EPSILON) * f) / f;
}

export function gCm3ToKgM3(gCm3) {
  if (gCm3 === null || gCm3 === undefined || gCm3 === "") return null;
  return roundDisplay(Number(gCm3) * 1000, 2);
}

export function gCm3ToKnM3(gCm3) {
  if (gCm3 === null || gCm3 === undefined || gCm3 === "") return null;
  return roundDisplay(Number(gCm3) * 9.81, 3);
}

export function mpaToKgCm2(mpa) {
  if (mpa === null || mpa === undefined || mpa === "") return null;
  return roundDisplay(Number(mpa) * 10, 3);
}

export function mpaToKnM2(mpa) {
  if (mpa === null || mpa === undefined || mpa === "") return null;
  return roundDisplay(Number(mpa) * 1000, 1);
}
