/**
 * Cliente HTTP liviano para el módulo de Optimización, Huella de Carbono EPD,
 * Predictor Dual y Calibración OLS (/api/optimizacion/*).
 * Cero cálculos en el frontend; soporta AbortSignal para debounce en vivo.
 */

function resolveApiBaseUrl() {
  if (typeof window !== "undefined" && typeof window.HORMIGONIA_API_BASE === "string") {
    return window.HORMIGONIA_API_BASE.replace(/\/+$/, "");
  }
  return "";
}

async function requestOptimizacionApi(path, method = "POST", payload = undefined, { signal } = {}) {
  const url = `${resolveApiBaseUrl()}${path}`;
  const headers = { Accept: "application/json" };
  const options = { method, headers };

  if (signal) {
    options.signal = signal;
  }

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
        errors: ["Respuesta inválida del servidor de optimización."],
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
    if (err?.name === "AbortError") {
      return {
        ok: false,
        aborted: true,
        data: null,
        errors: [],
        warnings: []
      };
    }
    return {
      ok: false,
      data: null,
      errors: [err?.message ? `Error de conexión: ${err.message}` : "Error de conexión con el servidor."],
      warnings: []
    };
  }
}

export function obtenerCatalogosOptimizacion(opts = {}) {
  return requestOptimizacionApi("/api/optimizacion/catalogos", "GET", undefined, opts);
}

export function evaluarCarbonoMezcla(payload = {}, opts = {}) {
  return requestOptimizacionApi("/api/optimizacion/carbono", "POST", payload, opts);
}

export function predecirResistenciaMezcla(payload = {}, opts = {}) {
  return requestOptimizacionApi("/api/optimizacion/predecir", "POST", payload, opts);
}

export function calibrarCurvaPlanta(payload = {}, opts = {}) {
  return requestOptimizacionApi("/api/optimizacion/calibrar", "POST", payload, opts);
}

export function optimizarParetoMezcla(payload = {}, opts = {}) {
  return requestOptimizacionApi("/api/optimizacion/pareto", "POST", payload, opts);
}
