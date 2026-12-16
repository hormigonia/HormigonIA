/**
 * Cliente HTTP liviano para el módulo de Producción y Curado (/api/produccion/*).
 * Todos los cálculos corren en el backend FastAPI.
 */

function resolveApiBaseUrl() {
  if (typeof window !== "undefined" && typeof window.HORMIGONIA_API_BASE === "string") {
    return window.HORMIGONIA_API_BASE.replace(/\/+$/, "");
  }
  return "";
}

async function requestProduccionApi(path, method = "POST", payload = undefined) {
  const url = `${resolveApiBaseUrl()}${path}`;
  const headers = { Accept: "application/json" };
  const options = { method, headers };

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
      const errors = Array.isArray(body?.errors) && body.errors.length > 0
        ? body.errors
        : [
            typeof body?.detail === "string"
              ? body.detail
              : `Error HTTP ${response.status} al consultar ${path}.`
          ];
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
        errors: ["Respuesta inválida del servidor de producción."],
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
    return {
      ok: false,
      data: null,
      errors: [err?.message ? `Error de conexión: ${err.message}` : "Error de conexión con el servidor."],
      warnings: []
    };
  }
}

export function simularReologia(payload = {}) {
  return requestProduccionApi("/api/produccion/reologia/simular", "POST", payload);
}

export function corregirReologia(payload = {}) {
  return requestProduccionApi("/api/produccion/reologia/corregir", "POST", payload);
}

export function recalcularReologia(payload = {}) {
  return requestProduccionApi("/api/produccion/reologia/recalcular", "POST", payload);
}

export function consultarClimaCurado(payload = {}) {
  return requestProduccionApi("/api/produccion/clima", "POST", payload);
}

export function evaluarRecepcionHormigon(payload = {}) {
  return requestProduccionApi("/api/produccion/recepcion", "POST", payload);
}

export function evaluarProbetasLote(payload = {}) {
  return requestProduccionApi("/api/produccion/probetas", "POST", payload);
}

const produccionApiGlobal = {
  simularReologia,
  corregirReologia,
  recalcularReologia,
  consultarClimaCurado,
  evaluarRecepcionHormigon,
  evaluarProbetasLote
};

if (typeof window !== "undefined") {
  window.ProduccionApi = produccionApiGlobal;
  window.dispatchEvent(new CustomEvent("produccion:api-ready"));
}
