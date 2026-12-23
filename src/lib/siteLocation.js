/**
 * Estado compartido de Ubicación Unificada de Obra (`hormigonia_ubicacion_obra`).
 * Incluye opcionalmente la ubicación de la Planta de Hormigón (`plant`) y el trayecto
 * calculado Planta → Obra (`route`, con emisión Etapa A4 EN 15804).
 *
 * Sincroniza bidireccionalmente entre Suelos, Hormigón, Producción y Optimización
 * sin disparar cálculos climáticos ni bloquear la edición manual.
 */

export const SITE_LOCATION_STORAGE_KEY = "hormigonia_ubicacion_obra";
export const SITE_LOCATION_CHANGED_EVENT = "hormigonia:ubicacion-obra-cambio";

export const DEFAULT_SITE_LOCATION = Object.freeze({
  lat: -34.6037,
  lon: -58.3816,
  label: "",
  updatedAt: null,
  plant: null,
  route: null
});

function safeGetLocalStorage() {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  } catch {
    return null;
  }
  return null;
}

function toFiniteCoord(value) {
  if (value === null || value === undefined || typeof value === "boolean") return null;
  const cleaned = typeof value === "string" ? value.trim().replace(",", ".") : value;
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function isValidLatLon(lat, lon) {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function roundCoord(val, decimals = 6) {
  const f = 10 ** decimals;
  const rounded = Math.round((val + Number.EPSILON) * f) / f;
  return rounded === 0 ? 0 : rounded;
}

function sanitizePlant(raw) {
  if (!raw || typeof raw !== "object") return null;
  const lat = toFiniteCoord(raw.lat);
  const lon = toFiniteCoord(raw.lon);
  if (lat === null || lon === null || !isValidLatLon(lat, lon)) return null;
  return {
    lat: roundCoord(lat, 6),
    lon: roundCoord(lon, 6),
    label: typeof raw.label === "string" ? raw.label.trim().slice(0, 140) : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null
  };
}

function sanitizeRoute(raw) {
  if (!raw || typeof raw !== "object") return null;
  const distanceKm = toFiniteCoord(raw.distanceKm);
  const durationMin = toFiniteCoord(raw.durationMin);
  const gwpA4 = toFiniteCoord(raw.gwpA4KgCo2M3);
  const mixerCap = toFiniteCoord(raw.mixerCapacityM3) ?? 8.0;
  if (distanceKm === null || distanceKm < 0 || durationMin === null || durationMin < 0 || gwpA4 === null || gwpA4 < 0) {
    return null;
  }
  const roundTripKm = toFiniteCoord(raw.roundTripKm) ?? roundCoord(distanceKm * 2, 2);
  const method = raw.method === "osrm" ? "osrm" : "haversine_fallback";
  const geometry = Array.isArray(raw.geometry)
    ? raw.geometry
        .filter((pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(Number(pt[0])) && Number.isFinite(Number(pt[1])))
        .slice(0, 500)
        .map((pt) => [roundCoord(Number(pt[0]), 5), roundCoord(Number(pt[1]), 5)])
    : [];

  return {
    distanceKm: roundCoord(distanceKm, 2),
    roundTripKm: roundCoord(roundTripKm, 2),
    durationMin: roundCoord(durationMin, 1),
    gwpA4KgCo2M3: roundCoord(gwpA4, 2),
    mixerCapacityM3: roundCoord(Math.max(1, Math.min(20, mixerCap)), 2),
    method,
    methodLabel:
      typeof raw.methodLabel === "string" && raw.methodLabel.trim()
        ? raw.methodLabel.trim().slice(0, 120)
        : method === "osrm"
          ? "Ruta vial (OSRM)"
          : "Estimación aproximada (Haversine × 1,30 · 35 km/h)",
    geometry,
    warnings: Array.isArray(raw.warnings) ? raw.warnings.slice(0, 5).map((w) => String(w)) : [],
    transitAlertLevel:
      raw.transitAlertLevel === "critical" || raw.transitAlertLevel === "warning"
        ? raw.transitAlertLevel
        : "ok",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null
  };
}

function cloneRecord(rec) {
  return {
    lat: rec.lat,
    lon: rec.lon,
    label: rec.label || "",
    updatedAt: rec.updatedAt || null,
    plant: rec.plant ? { ...rec.plant } : null,
    route: rec.route
      ? {
          ...rec.route,
          geometry: Array.isArray(rec.route.geometry) ? rec.route.geometry.map((p) => [...p]) : [],
          warnings: Array.isArray(rec.route.warnings) ? [...rec.route.warnings] : []
        }
      : null
  };
}

function persistAndEmit(record, source, emit) {
  const ls = safeGetLocalStorage();
  if (ls) {
    try {
      ls.setItem(SITE_LOCATION_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignorar errores de cuota
    }
  }
  if (emit && typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    try {
      window.dispatchEvent(
        new CustomEvent(SITE_LOCATION_CHANGED_EVENT, {
          detail: {
            location: cloneRecord(record),
            source: String(source || "manual")
          }
        })
      );
    } catch {
      // Ignorar en entornos sin CustomEvent
    }
  }
  return cloneRecord(record);
}

/**
 * Parsea un string "lat, lon" (acepta coma o punto decimal en coordenadas separadas por coma, punto y coma o espacio).
 */
export function parseCoordinatesPair(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parts;
  if (trimmed.includes(";")) {
    parts = trimmed.split(";");
  } else if (trimmed.includes(",")) {
    const commaParts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
    if (commaParts.length === 2) {
      parts = commaParts;
    } else if (commaParts.length === 4) {
      parts = [`${commaParts[0]}.${commaParts[1]}`, `${commaParts[2]}.${commaParts[3]}`];
    } else {
      return null;
    }
  } else {
    parts = trimmed.split(/\s+/);
  }

  if (!parts || parts.length !== 2) return null;
  const lat = toFiniteCoord(parts[0]);
  const lon = toFiniteCoord(parts[1]);
  if (lat === null || lon === null || !isValidLatLon(lat, lon)) return null;

  return {
    lat: roundCoord(lat, 6),
    lon: roundCoord(lon, 6)
  };
}

export function formatCoordinatesPair(lat, lon, decimals = 6) {
  const latN = toFiniteCoord(lat);
  const lonN = toFiniteCoord(lon);
  if (latN === null || lonN === null || !isValidLatLon(latN, lonN)) {
    return `${DEFAULT_SITE_LOCATION.lat.toFixed(4)}, ${DEFAULT_SITE_LOCATION.lon.toFixed(4)}`;
  }
  return `${latN.toFixed(decimals)}, ${lonN.toFixed(decimals)}`;
}

function readStoredLocation() {
  const ls = safeGetLocalStorage();
  if (!ls) return null;
  try {
    const raw = ls.getItem(SITE_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const lat = toFiniteCoord(parsed.lat);
    const lon = toFiniteCoord(parsed.lon);
    if (lat === null || lon === null || !isValidLatLon(lat, lon)) return null;
    return {
      lat: roundCoord(lat, 6),
      lon: roundCoord(lon, 6),
      label: typeof parsed.label === "string" ? parsed.label.slice(0, 140) : "",
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
      plant: sanitizePlant(parsed.plant),
      route: sanitizeRoute(parsed.route)
    };
  } catch {
    return null;
  }
}

export function hasStoredSiteLocation() {
  return readStoredLocation() !== null;
}

export function getSiteLocation() {
  const stored = readStoredLocation();
  if (stored) return cloneRecord(stored);
  return cloneRecord(DEFAULT_SITE_LOCATION);
}

export function getPlantLocation() {
  const loc = getSiteLocation();
  return loc.plant ? { ...loc.plant } : null;
}

export function getPlantRoute() {
  const loc = getSiteLocation();
  return loc.route
    ? {
        ...loc.route,
        geometry: Array.isArray(loc.route.geometry) ? loc.route.geometry.map((p) => [...p]) : [],
        warnings: Array.isArray(loc.route.warnings) ? [...loc.route.warnings] : []
      }
    : null;
}

export function setSiteLocation(next = {}, { source = "manual", emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);
  const lat = next.lat !== undefined ? toFiniteCoord(next.lat) : current.lat;
  const lon = next.lon !== undefined ? toFiniteCoord(next.lon) : current.lon;

  if (lat === null || lon === null || !isValidLatLon(lat, lon)) {
    return null;
  }

  const label =
    next.label !== undefined
      ? String(next.label || "").trim().slice(0, 140)
      : current.label;

  const plant = next.plant !== undefined ? sanitizePlant(next.plant) : current.plant;
  const route = next.route !== undefined ? sanitizeRoute(next.route) : current.route;

  const record = {
    lat: roundCoord(lat, 6),
    lon: roundCoord(lon, 6),
    label,
    updatedAt: new Date().toISOString(),
    plant,
    route
  };

  return persistAndEmit(record, source, emit);
}

export function setPlantLocation(plant = {}, { source = "manual", emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);
  const lat = plant.lat !== undefined ? toFiniteCoord(plant.lat) : current.plant?.lat ?? null;
  const lon = plant.lon !== undefined ? toFiniteCoord(plant.lon) : current.plant?.lon ?? null;

  if (lat === null || lon === null || !isValidLatLon(lat, lon)) {
    return null;
  }

  const label =
    plant.label !== undefined
      ? String(plant.label || "").trim().slice(0, 140)
      : current.plant?.label || "";

  const record = {
    ...current,
    plant: {
      lat: roundCoord(lat, 6),
      lon: roundCoord(lon, 6),
      label,
      updatedAt: new Date().toISOString()
    }
  };

  return persistAndEmit(record, source, emit);
}

export function setPlantRoute(routeData = null, { source = "manual", emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);
  const sanitized = routeData
    ? sanitizeRoute({
        ...routeData,
        updatedAt: routeData.updatedAt || new Date().toISOString()
      })
    : null;

  const record = {
    ...current,
    route: sanitized
  };

  return persistAndEmit(record, source, emit);
}

export function clearPlantLocation({ source = "manual", emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);
  const record = {
    ...current,
    plant: null,
    route: null
  };
  return persistAndEmit(record, source, emit);
}

export function clearSiteLocation({ emit = true } = {}) {
  const ls = safeGetLocalStorage();
  if (ls) {
    try {
      ls.removeItem(SITE_LOCATION_STORAGE_KEY);
    } catch {
      // Ignorar
    }
  }
  const fallback = cloneRecord(DEFAULT_SITE_LOCATION);
  if (emit && typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    try {
      window.dispatchEvent(
        new CustomEvent(SITE_LOCATION_CHANGED_EVENT, {
          detail: {
            location: fallback,
            source: "clear"
          }
        })
      );
    } catch {
      // Ignorar
    }
  }
  return fallback;
}

export function subscribeSiteLocation(listener) {
  if (typeof listener !== "function") return () => {};
  if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
    return () => {};
  }
  const handler = (ev) => {
    const detail = ev?.detail || {};
    if (detail.location) {
      listener({
        location: cloneRecord(detail.location),
        source: String(detail.source || "manual")
      });
    }
  };
  window.addEventListener(SITE_LOCATION_CHANGED_EVENT, handler);
  return () => {
    window.removeEventListener(SITE_LOCATION_CHANGED_EVENT, handler);
  };
}

if (typeof window !== "undefined") {
  window.HormigonSiteLocation = {
    SITE_LOCATION_STORAGE_KEY,
    SITE_LOCATION_CHANGED_EVENT,
    DEFAULT_SITE_LOCATION,
    parseCoordinatesPair,
    formatCoordinatesPair,
    hasStoredSiteLocation,
    getSiteLocation,
    getPlantLocation,
    getPlantRoute,
    setSiteLocation,
    setPlantLocation,
    setPlantRoute,
    clearPlantLocation,
    clearSiteLocation,
    subscribeSiteLocation
  };
}
