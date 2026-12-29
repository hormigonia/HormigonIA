/**
 * Fuente única de verdad reactiva para la Ubicación Unificada de Obra (`hormigonia_ubicacion_obra`).
 * Centraliza:
 * - Coordenadas (`lat`, `lon`), `direccionTexto`, `localidadPais`, `referenciaSitio` (alias de `label`), `normaSugerida`
 * - Modalidad de elaboración `inSitu` (cuando es true, fija distancia = 0,0 km, viaje = 0 min, A4 = 0,00 kg CO₂/m³)
 * - Planta elaboradora externa (`plant`) y trayecto calculado (`route`, con Etapa A4 EN 15804)
 * - Helpers de distancia Haversine y geocodificación / reverse-geocoding vía Nominatim (OSM)
 *
 * Sincroniza bidireccionalmente entre Proyecto y Obra, Estudio de Suelos, Laboratorio de Hormigón,
 * Producción y Curado, Optimización y Carbono y reportes imprimibles A4.
 */

export const SITE_LOCATION_STORAGE_KEY = "hormigonia_ubicacion_obra";
export const SITE_LOCATION_CHANGED_EVENT = "hormigonia:ubicacion-obra-cambio";
export const SAME_SITE_THRESHOLD_KM = 0.05; // 50 m

// Coordenadas del antiguo fallback hardcodeado (Obelisco, Buenos Aires)
// solo se conservan como patrón de detección para migrar sesiones heredadas.
const LEGACY_OBELISCO_LAT = -34.6037;
const LEGACY_OBELISCO_LON = -58.3816;
const LEGACY_OBELISCO_TOL = 0.002;

// Centroides de país devueltos por Nominatim al geocodificar cadenas genéricas ("Argentina", "España", etc.)
const COUNTRY_ONLY_NAMES = new Set([
  "argentina",
  "españa",
  "espana",
  "spain",
  "estados unidos",
  "united states",
  "united states of america",
  "ee. uu.",
  "eeuu",
  "usa",
  "uruguay",
  "paraguay",
  "bolivia",
  "europa",
  "europe",
  "internacional",
  "internacional (américa)",
  "internacional (america)"
]);

const COUNTRY_CENTROIDS = [
  { lat: -34.996496, lon: -64.967282 }, // Argentina
  { lat: 39.326069, lon: -4.837979 },   // España
  { lat: 39.78373, lon: -100.445882 },  // EE. UU.
  { lat: -32.875555, lon: -56.020153 }, // Uruguay
  { lat: -23.316594, lon: -58.169345 }  // Paraguay
];
const COUNTRY_CENTROID_TOL = 0.005;

export function isPureCountryText(text) {
  const clean = String(text || "").trim().toLowerCase();
  if (!clean || clean.includes(",")) return false;
  return COUNTRY_ONLY_NAMES.has(clean);
}

export function isCountryCentroidFallback(loc) {
  if (!loc || typeof loc !== "object") return false;
  const latN = toFiniteCoord(loc.lat);
  const lonN = toFiniteCoord(loc.lon);
  if (latN !== null && lonN !== null && isValidLatLon(latN, lonN)) {
    for (const c of COUNTRY_CENTROIDS) {
      if (Math.abs(latN - c.lat) <= COUNTRY_CENTROID_TOL && Math.abs(lonN - c.lon) <= COUNTRY_CENTROID_TOL) {
        return true;
      }
    }
  }
  const hasRef = Boolean(String(loc.referenciaSitio || loc.label || "").trim());
  if (!hasRef) {
    const lp = String(loc.localidadPais || "").trim();
    const dt = String(loc.direccionTexto || "").trim();
    if (isPureCountryText(lp) && (!dt || isPureCountryText(dt))) return true;
    if (isPureCountryText(dt) && (!lp || isPureCountryText(lp))) return true;
  }
  return false;
}

export const DEFAULT_SITE_LOCATION = Object.freeze({
  lat: null,
  lon: null,
  label: "",
  referenciaSitio: "",
  direccionTexto: "",
  localidadPais: "",
  normaSugerida: "",
  inSitu: false,
  isUserSet: false,
  updatedAt: null,
  plant: null,
  route: null
});

export function isLegacyObeliscoCoords(lat, lon) {
  const latN = toFiniteCoord(lat);
  const lonN = toFiniteCoord(lon);
  if (latN === null || lonN === null) return false;
  return (
    Math.abs(latN - LEGACY_OBELISCO_LAT) < LEGACY_OBELISCO_TOL &&
    Math.abs(lonN - LEGACY_OBELISCO_LON) < LEGACY_OBELISCO_TOL
  );
}

export function hasValidSiteCoordinates(loc) {
  if (!loc || typeof loc !== "object") return false;
  return (
    typeof loc.lat === "number" &&
    typeof loc.lon === "number" &&
    isValidLatLon(loc.lat, loc.lon)
  );
}

const EUROPEAN_ISO_CODES = new Set([
  "es", "pt", "fr", "de", "it", "gb", "uk", "nl", "be", "at", "ch", "ie",
  "se", "no", "dk", "fi", "pl", "cz", "gr", "ro", "hu", "bg", "hr", "sk", "si", "lu"
]);
const SOUTH_CONESUR_CODES = new Set(["ar", "uy", "py", "bo"]);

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

function normStr(val, maxLen = 200) {
  if (val === null || val === undefined) return "";
  return String(val).trim().slice(0, maxLen);
}

function mapCountryCodeToNormLocal(cc) {
  const code = String(cc || "").trim().toLowerCase();
  if (!code) return "";
  if (SOUTH_CONESUR_CODES.has(code)) return "AR";
  if (EUROPEAN_ISO_CODES.has(code)) return "ES";
  return "US";
}

function formatNormaSugerida(val) {
  const u = String(val || "").trim().toUpperCase();
  return u === "AR" || u === "ES" || u === "US" ? u : "";
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const a1 = toFiniteCoord(lat1);
  const o1 = toFiniteCoord(lon1);
  const a2 = toFiniteCoord(lat2);
  const o2 = toFiniteCoord(lon2);
  if (a1 === null || o1 === null || a2 === null || o2 === null) return Infinity;
  const R = 6371.0088;
  const rad = Math.PI / 180;
  const phi1 = a1 * rad;
  const phi2 = a2 * rad;
  const dphi = (a2 - a1) * rad;
  const dlam = (o2 - o1) * rad;
  const s =
    Math.sin(dphi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dlam / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(s), Math.sqrt(Math.max(0, 1 - s)));
  return R * c;
}

export function buildInSituRoute(mixerCapacityM3 = 8.0) {
  const cap = toFiniteCoord(mixerCapacityM3);
  const clamped = cap !== null && cap >= 1 && cap <= 20 ? roundCoord(cap, 2) : 8.0;
  return {
    distanceKm: 0,
    roundTripKm: 0,
    durationMin: 0,
    gwpA4KgCo2M3: 0,
    mixerCapacityM3: clamped,
    method: "in_situ",
    methodLabel: "Elaboración in situ (en obra)",
    geometry: [],
    warnings: [],
    transitAlertLevel: "ok",
    updatedAt: new Date().toISOString()
  };
}

export function buildSameSiteRoute(mixerCapacityM3 = 8.0) {
  const cap = toFiniteCoord(mixerCapacityM3);
  const clamped = cap !== null && cap >= 1 && cap <= 20 ? roundCoord(cap, 2) : 8.0;
  return {
    distanceKm: 0,
    roundTripKm: 0,
    durationMin: 0,
    gwpA4KgCo2M3: 0,
    mixerCapacityM3: clamped,
    method: "same_site",
    methodLabel: "Misma ubicación (< 50 m)",
    geometry: [],
    warnings: [
      "La planta y la obra están a menos de 50 m en línea recta. Se fijó distancia = 0,0 km y Etapa A4 = 0,00 kg CO₂/m³ sin consultar ruteo vial; se sugiere activar «Elaboración in situ»."
    ],
    transitAlertLevel: "ok",
    updatedAt: new Date().toISOString()
  };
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
    direccionTexto: typeof raw.direccionTexto === "string" ? raw.direccionTexto.trim().slice(0, 240) : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null
  };
}

function sanitizeRoute(raw) {
  if (!raw || typeof raw !== "object") return null;
  const distanceKm = toFiniteCoord(raw.distanceKm);
  const durationMin = toFiniteCoord(raw.durationMin);
  const gwpA4 = toFiniteCoord(raw.gwpA4KgCo2M3);
  const mixerCap = toFiniteCoord(raw.mixerCapacityM3) ?? 8.0;
  if (
    distanceKm === null ||
    distanceKm < 0 ||
    durationMin === null ||
    durationMin < 0 ||
    gwpA4 === null ||
    gwpA4 < 0
  ) {
    return null;
  }
  const roundTripKm = toFiniteCoord(raw.roundTripKm) ?? roundCoord(distanceKm * 2, 2);
  let method = "haversine_fallback";
  if (raw.method === "osrm") method = "osrm";
  else if (raw.method === "in_situ") method = "in_situ";
  else if (raw.method === "same_site") method = "same_site";

  const geometry = Array.isArray(raw.geometry)
    ? raw.geometry
        .filter(
          (pt) =>
            Array.isArray(pt) &&
            pt.length >= 2 &&
            Number.isFinite(Number(pt[0])) &&
            Number.isFinite(Number(pt[1]))
        )
        .slice(0, 500)
        .map((pt) => [roundCoord(Number(pt[0]), 5), roundCoord(Number(pt[1]), 5)])
    : [];

  const defaultMethodLabel =
    method === "in_situ"
      ? "Elaboración in situ (en obra)"
      : method === "same_site"
        ? "Misma ubicación (< 50 m)"
        : method === "osrm"
          ? "Ruta vial (OSRM)"
          : "Estimación aproximada (Haversine × 1,30 · 35 km/h)";

  return {
    distanceKm: method === "in_situ" || method === "same_site" ? 0 : roundCoord(distanceKm, 2),
    roundTripKm: method === "in_situ" || method === "same_site" ? 0 : roundCoord(roundTripKm, 2),
    durationMin: method === "in_situ" || method === "same_site" ? 0 : roundCoord(durationMin, 1),
    gwpA4KgCo2M3: method === "in_situ" || method === "same_site" ? 0 : roundCoord(gwpA4, 2),
    mixerCapacityM3: roundCoord(Math.max(1, Math.min(20, mixerCap)), 2),
    method,
    methodLabel:
      typeof raw.methodLabel === "string" && raw.methodLabel.trim()
        ? raw.methodLabel.trim().slice(0, 120)
        : defaultMethodLabel,
    geometry,
    warnings: Array.isArray(raw.warnings) ? raw.warnings.slice(0, 5).map((w) => String(w)) : [],
    transitAlertLevel:
      method === "in_situ" || method === "same_site"
        ? "ok"
        : raw.transitAlertLevel === "critical" || raw.transitAlertLevel === "warning"
          ? raw.transitAlertLevel
          : "ok",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null
  };
}

function cloneRecord(rec) {
  const refLabel = rec.referenciaSitio || rec.label || "";
  return {
    lat: rec.lat,
    lon: rec.lon,
    label: refLabel,
    referenciaSitio: refLabel,
    direccionTexto: rec.direccionTexto || "",
    localidadPais: rec.localidadPais || "",
    normaSugerida: formatNormaSugerida(rec.normaSugerida),
    inSitu: Boolean(rec.inSitu),
    isUserSet: Boolean(rec.isUserSet),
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
    const commaParts = trimmed
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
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
    return "";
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
    let lat = toFiniteCoord(parsed.lat);
    let lon = toFiniteCoord(parsed.lon);
    let isUserSet = parsed.isUserSet !== undefined ? Boolean(parsed.isUserSet) : true;

    const hasPair = lat !== null && lon !== null && isValidLatLon(lat, lon);
    const refLabel = normStr(parsed.referenciaSitio ?? parsed.label ?? "", 140);
    let direccionTexto = normStr(parsed.direccionTexto, 240);
    let localidadPais = normStr(parsed.localidadPais, 160);
    let needsPersistSanitized = false;

    if (!hasPair) {
      lat = null;
      lon = null;
      isUserSet = false;
    } else if (isLegacyObeliscoCoords(lat, lon) && parsed.isUserSet !== true) {
      // Descartar fallback heredado del Obelisco sin confirmación explícita del usuario
      lat = null;
      lon = null;
      isUserSet = false;
      needsPersistSanitized = true;
    } else {
      lat = roundCoord(lat, 6);
      lon = roundCoord(lon, 6);
    }

    if (
      isCountryCentroidFallback({
        lat,
        lon,
        localidadPais,
        direccionTexto,
        referenciaSitio: refLabel
      })
    ) {
      if (lat !== null || lon !== null || isUserSet) {
        needsPersistSanitized = true;
      }
      lat = null;
      lon = null;
      isUserSet = false;
      if (isPureCountryText(direccionTexto)) {
        direccionTexto = "";
        needsPersistSanitized = true;
      }
      if (isPureCountryText(localidadPais)) {
        localidadPais = "";
        needsPersistSanitized = true;
      }
    }

    const inSitu = Boolean(parsed.inSitu);
    let plant = sanitizePlant(parsed.plant);
    let route = sanitizeRoute(parsed.route);
    if (inSitu) {
      plant =
        lat !== null && lon !== null
          ? {
              lat,
              lon,
              label: "Elaboración in situ (en obra)",
              updatedAt: parsed.updatedAt || null
            }
          : null;
      route = buildInSituRoute(route?.mixerCapacityM3 ?? 8.0);
    }
    const result = {
      lat,
      lon,
      label: refLabel,
      referenciaSitio: refLabel,
      direccionTexto,
      localidadPais,
      normaSugerida: formatNormaSugerida(parsed.normaSugerida),
      inSitu,
      isUserSet,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
      plant,
      route
    };
    if (needsPersistSanitized) {
      try {
        ls.setItem(SITE_LOCATION_STORAGE_KEY, JSON.stringify(result));
      } catch {
        // Ignorar errores de cuota
      }
    }
    return result;
  } catch {
    return null;
  }
}

export function hasStoredSiteLocation() {
  const stored = readStoredLocation();
  return hasValidSiteCoordinates(stored);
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
        geometry: Array.isArray(loc.route.geometry) ? recGeometryCopy(loc.route.geometry) : [],
        warnings: Array.isArray(loc.route.warnings) ? [...loc.route.warnings] : []
      }
    : null;
}

function recGeometryCopy(geom) {
  return geom.map((p) => [...p]);
}

export function setSiteLocation(next = {}, { source = "manual", emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);

  const explicitClearCoords = next.lat === null && next.lon === null;
  let latR = current.lat;
  let lonR = current.lon;
  let hasCoordsChange = false;

  if (explicitClearCoords) {
    latR = null;
    lonR = null;
    hasCoordsChange = true;
  } else if (next.lat !== undefined || next.lon !== undefined) {
    const lat = next.lat !== undefined ? toFiniteCoord(next.lat) : current.lat;
    const lon = next.lon !== undefined ? toFiniteCoord(next.lon) : current.lon;
    if (lat === null || lon === null || !isValidLatLon(lat, lon)) {
      return null;
    }
    latR = roundCoord(lat, 6);
    lonR = roundCoord(lon, 6);
    hasCoordsChange = true;
  }

  const refInput = next.referenciaSitio !== undefined ? next.referenciaSitio : next.label;
  const refLabel = refInput !== undefined ? normStr(refInput, 140) : current.label;
  const direccionTexto =
    next.direccionTexto !== undefined ? normStr(next.direccionTexto, 240) : current.direccionTexto;
  const localidadPais =
    next.localidadPais !== undefined ? normStr(next.localidadPais, 160) : current.localidadPais;
  const normaSugerida =
    next.normaSugerida !== undefined
      ? formatNormaSugerida(next.normaSugerida)
      : current.normaSugerida;
  const inSitu = next.inSitu !== undefined ? Boolean(next.inSitu) : Boolean(current.inSitu);
  const isUserSet =
    next.isUserSet !== undefined
      ? Boolean(next.isUserSet)
      : hasCoordsChange
        ? latR !== null && lonR !== null
        : Boolean(current.isUserSet);

  let plant = next.plant !== undefined ? sanitizePlant(next.plant) : current.plant;
  let route = next.route !== undefined ? sanitizeRoute(next.route) : current.route;

  if (inSitu) {
    plant =
      latR !== null && lonR !== null
        ? {
            lat: latR,
            lon: lonR,
            label: "Elaboración in situ (en obra)",
            updatedAt: new Date().toISOString()
          }
        : null;
    route = buildInSituRoute(route?.mixerCapacityM3 ?? 8.0);
  }

  const record = {
    lat: latR,
    lon: lonR,
    label: refLabel,
    referenciaSitio: refLabel,
    direccionTexto,
    localidadPais,
    normaSugerida,
    inSitu,
    isUserSet,
    updatedAt: new Date().toISOString(),
    plant,
    route
  };

  return persistAndEmit(record, source, emit);
}

export function setInSituMode(enabled, { source = "proyecto", mixerCapacityM3, emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);
  const flag = Boolean(enabled);
  const cap = mixerCapacityM3 ?? current.route?.mixerCapacityM3 ?? 8.0;

  let plant = current.plant;
  let route = current.route;
  if (flag) {
    plant = hasValidSiteCoordinates(current)
      ? {
          lat: current.lat,
          lon: current.lon,
          label: "Elaboración in situ (en obra)",
          updatedAt: new Date().toISOString()
        }
      : null;
    route = buildInSituRoute(cap);
  } else {
    if (route?.method === "in_situ") {
      plant = null;
      route = null;
    }
  }

  const record = {
    ...current,
    inSitu: flag,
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
      ? normStr(plant.label, 140)
      : current.plant?.label || "";

  const prevPlantLat = current.plant?.lat;
  const prevPlantLon = current.plant?.lon;
  const coordsChanged =
    prevPlantLat === undefined ||
    prevPlantLon === undefined ||
    Math.abs(prevPlantLat - roundCoord(lat, 6)) > 1e-6 ||
    Math.abs(prevPlantLon - roundCoord(lon, 6)) > 1e-6;

  const direccionTexto =
    plant.direccionTexto !== undefined
      ? normStr(plant.direccionTexto, 240)
      : coordsChanged
        ? ""
        : current.plant?.direccionTexto || "";

  const record = {
    ...current,
    inSitu: false,
    plant: {
      lat: roundCoord(lat, 6),
      lon: roundCoord(lon, 6),
      label,
      direccionTexto,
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

  const isInSituRoute = sanitized?.method === "in_situ";
  const record = {
    ...current,
    inSitu: isInSituRoute ? true : Boolean(current.inSitu && !sanitized),
    route: sanitized
  };

  return persistAndEmit(record, source, emit);
}

export function clearPlantLocation({ source = "manual", emit = true } = {}) {
  const current = readStoredLocation() || cloneRecord(DEFAULT_SITE_LOCATION);
  const record = {
    ...current,
    inSitu: false,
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

function parseNominatimPlace(item) {
  if (!item || typeof item !== "object") return null;
  const lat = toFiniteCoord(item.lat);
  const lon = toFiniteCoord(item.lon);
  if (lat === null || lon === null || !isValidLatLon(lat, lon)) return null;
  const addr = item.address && typeof item.address === "object" ? item.address : {};
  const countryCode = String(addr.country_code || "").trim().toLowerCase();
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.suburb ||
    addr.municipality ||
    addr.county ||
    addr.state ||
    "";
  const country = addr.country || "";
  const region = addr.state || addr.region || "";
  const localidadPais = [city, country].filter(Boolean).join(", ");
  const direccionTexto = normStr(item.display_name || localidadPais || "", 240);
  const normaSugerida = mapCountryCodeToNormLocal(countryCode);
  return {
    lat: roundCoord(lat, 6),
    lon: roundCoord(lon, 6),
    direccionTexto,
    localidadPais: normStr(localidadPais || region || country, 160),
    country: normStr(country, 80),
    region: normStr(localidadPais || region, 120),
    countryCode,
    normaSugerida
  };
}

/**
 * Búsqueda de direcciones postales o localidades vía Nominatim (OpenStreetMap).
 * Timeout acotado (8 s), abortable, sin lanzar excepciones hacia la UI.
 */
export async function geocodeAddressNominatim(query, { signal, limit = 5, timeoutMs = 8000 } = {}) {
  const q = String(query || "").trim();
  if (q.length < 3) return { ok: true, results: [], error: "" };

  const ctrl = new AbortController();
  let abortedExternally = false;
  const onExtAbort = () => {
    abortedExternally = true;
    ctrl.abort();
  };
  if (signal) {
    if (signal.aborted) return { ok: false, aborted: true, results: [], error: "" };
    signal.addEventListener("abort", onExtAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const safeLimit = Math.max(1, Math.min(8, Number(limit) || 5));
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=${safeLimit}&accept-language=es&q=${encodeURIComponent(q)}`;
    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: "application/json" }
    });
    if (!resp.ok) {
      return { ok: false, results: [], error: `El servicio de geocodificación respondió HTTP ${resp.status}.` };
    }
    const raw = await resp.json();
    const list = Array.isArray(raw) ? raw.map(parseNominatimPlace).filter(Boolean) : [];
    return { ok: true, results: list, error: "" };
  } catch (err) {
    if (abortedExternally) return { ok: false, aborted: true, results: [], error: "" };
    const isTimeout = err?.name === "AbortError";
    return {
      ok: false,
      results: [],
      error: isTimeout
        ? "La búsqueda de dirección excedió el tiempo de espera. Podés fijar el punto en el mapa."
        : "No se pudo consultar el servicio de direcciones. Podés usar GPS o hacer clic en el mapa."
    };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onExtAbort);
  }
}

/**
 * Geocodificación inversa de coordenadas (Lat, Lon) vía Nominatim (OpenStreetMap).
 */
export async function reverseGeocodeNominatim(lat, lon, { signal, timeoutMs = 6000 } = {}) {
  const latN = toFiniteCoord(lat);
  const lonN = toFiniteCoord(lon);
  if (latN === null || lonN === null || !isValidLatLon(latN, lonN)) {
    return { ok: false, place: null, error: "Coordenadas inválidas." };
  }

  const ctrl = new AbortController();
  let abortedExternally = false;
  const onExtAbort = () => {
    abortedExternally = true;
    ctrl.abort();
  };
  if (signal) {
    if (signal.aborted) return { ok: false, aborted: true, place: null, error: "" };
    signal.addEventListener("abort", onExtAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=es&lat=${encodeURIComponent(latN)}&lon=${encodeURIComponent(lonN)}`;
    const resp = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: "application/json" }
    });
    if (!resp.ok) {
      return { ok: false, place: null, error: `Error HTTP ${resp.status}` };
    }
    const raw = await resp.json();
    const place = parseNominatimPlace({ ...raw, lat: raw?.lat ?? latN, lon: raw?.lon ?? lonN });
    return { ok: Boolean(place), place, error: place ? "" : "Sin dirección encontrada." };
  } catch (err) {
    if (abortedExternally) return { ok: false, aborted: true, place: null, error: "" };
    return { ok: false, place: null, error: "Sin respuesta de geocodificación inversa." };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onExtAbort);
  }
}

export function formatSiteDisplaySummary(loc = getSiteLocation()) {
  if (!loc) return "Sin ubicación fijada";
  if (loc.localidadPais) return loc.localidadPais;
  if (loc.referenciaSitio) return loc.referenciaSitio;
  if (loc.direccionTexto) return loc.direccionTexto;
  if (hasValidSiteCoordinates(loc)) {
    return formatCoordinatesPair(loc.lat, loc.lon, 4);
  }
  return "Sin ubicación fijada";
}

let activeMigrationPromise = null;

/**
 * Migra automáticamente sesiones heredadas que tienen texto de ubicación en projectConfig
 * (ej. "Rafael Calzada, Argentina") pero conservan coordenadas ausentes o el viejo fallback
 * del Obelisco (-34.6037, -58.3816) sin isUserSet.
 */
export async function migrateLegacyLocationIfNeeded(projectCfg = null, { source = "migration", force = false } = {}) {
  const cur = getSiteLocation();
  const cfgLoc = projectCfg?.location || {};
  const regionStr = normStr(cfgLoc.region, 160);
  const countryStr = normStr(cfgLoc.country, 80);
  const fallbackText =
    regionStr ||
    [regionStr, countryStr].filter(Boolean).join(", ") ||
    cur.localidadPais ||
    cur.direccionTexto ||
    "";

  if (!fallbackText || fallbackText.length < 3) return cur;
  if (isPureCountryText(fallbackText)) return cur;

  const explicitlyObelisco = /(obelisco|caba|ciudad aut[oó]noma de buenos aires)/i.test(fallbackText);
  const needsMigration =
    force ||
    !hasValidSiteCoordinates(cur) ||
    !cur.isUserSet ||
    (isLegacyObeliscoCoords(cur.lat, cur.lon) && !explicitlyObelisco);

  if (!needsMigration) return cur;
  if (activeMigrationPromise) return activeMigrationPromise;

  activeMigrationPromise = (async () => {
    try {
      const resp = await geocodeAddressNominatim(fallbackText, { limit: 1, timeoutMs: 8000 });
      if (resp.ok && resp.results.length > 0) {
        const place = resp.results[0];
        return setSiteLocation(
          {
            lat: place.lat,
            lon: place.lon,
            direccionTexto: place.direccionTexto,
            localidadPais: place.localidadPais || fallbackText,
            normaSugerida: place.normaSugerida || projectCfg?.defaultStandard || "",
            isUserSet: true
          },
          { source }
        );
      }
      return cur;
    } finally {
      activeMigrationPromise = null;
    }
  })();

  return activeMigrationPromise;
}

if (typeof window !== "undefined") {
  window.HormigonSiteLocation = {
    SITE_LOCATION_STORAGE_KEY,
    SITE_LOCATION_CHANGED_EVENT,
    SAME_SITE_THRESHOLD_KM,
    DEFAULT_SITE_LOCATION,
    isLegacyObeliscoCoords,
    isPureCountryText,
    isCountryCentroidFallback,
    hasValidSiteCoordinates,
    migrateLegacyLocationIfNeeded,
    haversineKm,
    buildInSituRoute,
    buildSameSiteRoute,
    parseCoordinatesPair,
    formatCoordinatesPair,
    formatSiteDisplaySummary,
    hasStoredSiteLocation,
    getSiteLocation,
    getPlantLocation,
    getPlantRoute,
    setSiteLocation,
    setInSituMode,
    setPlantLocation,
    setPlantRoute,
    clearPlantLocation,
    clearSiteLocation,
    subscribeSiteLocation,
    geocodeAddressNominatim,
    reverseGeocodeNominatim
  };
}
