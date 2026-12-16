/**
 * Cliente HTTP liviano para el módulo de Laboratorio de Áridos (/api/aridos/*).
 * Todos los cálculos y validaciones se ejecutan en el backend FastAPI.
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

async function requestAridosApi(path, method = "POST", payload = undefined) {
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
        errors: ["Respuesta inválida del servidor de áridos."],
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

export function evaluarArido(payload = {}) {
  return requestAridosApi("/api/aridos/evaluar", "POST", payload);
}

export function consolidarIteracionesArido(payload = {}) {
  return requestAridosApi("/api/aridos/iteraciones", "POST", payload);
}

export function calcularMezclaFuller(payload = {}) {
  return requestAridosApi("/api/aridos/fuller", "POST", payload);
}

export function obtenerEjemplosAridos() {
  return requestAridosApi("/api/aridos/ejemplos", "GET");
}
