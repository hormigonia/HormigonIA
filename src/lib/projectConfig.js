/**
 * Estado global de Proyecto, Ubicación, Normativa única del proyecto y Modo Invitado.
 * Regla arquitectónica: 1 Proyecto = 1 Única Normativa Global (sin overrides por pestaña).
 * Se persiste en localStorage y sincroniza con user_metadata cuando hay sesión Supabase.
 */

import { isPureCountryText } from "./siteLocation.js";

export const PROJECT_CONFIG_STORAGE_KEY = "hormigonia_project_config_v1";
export const WELCOME_DISMISSED_SESSION_KEY = "hormigonia_welcome_dismissed_v1";

export const TAB_KEYS = ["suelos", "aridos", "hormigon", "produccion", "optimizacion"];

export const TAB_DOM_TO_CONFIG_KEY = {
  "proyecto-obra": "proyecto",
  geotecnia: "suelos",
  "laboratorio-aridos": "aridos",
  "laboratorio-hormigon": "hormigon",
  produccion: "produccion",
  "optimizacion-ia": "optimizacion"
};

export const LEGACY_TAB_ALIASES = Object.freeze({
  tab0: "proyecto-obra",
  tab1: "geotecnia",
  tab2: "laboratorio-aridos",
  tab3: "laboratorio-hormigon",
  tab4: "produccion",
  tab5: "optimizacion-ia",
  "1": "geotecnia",
  "2": "laboratorio-aridos",
  "3": "laboratorio-hormigon",
  "4": "produccion",
  "5": "optimizacion-ia",
  suelos: "geotecnia",
  aridos: "laboratorio-aridos",
  hormigon: "laboratorio-hormigon",
  optimizacion: "optimizacion-ia",
  proyecto: "proyecto-obra"
});

export function normalizeLegacyTabId(rawTab) {
  const clean = String(rawTab || "").trim().toLowerCase();
  if (!clean) return "";
  return LEGACY_TAB_ALIASES[clean] || clean;
}

export const TAB_LABELS = {
  proyecto: "Proyecto y Obra",
  suelos: "Estudio de Suelos",
  aridos: "Laboratorio de Áridos",
  hormigon: "Laboratorio de Hormigón",
  produccion: "Producción y Curado",
  optimizacion: "Optimización y Carbono"
};

export const STANDARD_PROFILES = {
  AR: {
    code: "AR",
    shortLabel: "AR · IRAM / CIRSOC 200-24 / 201-25",
    label: "Argentina (IRAM / CIRSOC 200-24 / 201-25 / SUCS-AASHTO)",
    countryDefault: "Argentina",
    hormigonNorma: "CIRSOC_201",
    aridosNorma: "ASTM",
    suelosNorma: "ASTM",
    probetasNorma: "CIRSOC_201"
  },
  ES: {
    code: "ES",
    shortLabel: "ES/EU · UNE-EN / CTE / CódE-21",
    label: "España / Europa (UNE-EN / ISO 14688 / CTE / Código Estructural)",
    countryDefault: "España",
    hormigonNorma: "CODE_21_UNE",
    aridosNorma: "UNE",
    suelosNorma: "UNE",
    probetasNorma: "CODE_21_UNE"
  },
  US: {
    code: "US",
    shortLabel: "US/INT · ASTM / ACI 211-318",
    label: "EE. UU. / Internacional (ASTM / ACI 211-318 / USCS-AASHTO)",
    countryDefault: "Estados Unidos",
    hormigonNorma: "CIRSOC_201",
    aridosNorma: "ASTM",
    suelosNorma: "ASTM",
    probetasNorma: "CIRSOC_201"
  }
};

const EUROPEAN_ISO_CODES = new Set([
  "es", "pt", "fr", "de", "it", "gb", "uk", "nl", "be", "at", "ch", "ie",
  "se", "no", "dk", "fi", "pl", "cz", "gr", "ro", "hu", "bg", "hr", "sk", "si", "lu"
]);

const SOUTH_CONESUR_CODES = new Set(["ar", "uy", "py", "bo"]);

function safeGetStorage(type) {
  try {
    if (typeof window !== "undefined" && window[type]) return window[type];
    if (typeof globalThis !== "undefined" && globalThis[type]) return globalThis[type];
  } catch {
    return null;
  }
  return null;
}

function normalizeStandardCode(code, fallback = "AR") {
  const upper = String(code || "").trim().toUpperCase();
  return STANDARD_PROFILES[upper] ? upper : fallback;
}

function cloneState(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function buildDefaultProjectConfig(defaultStandard = "AR") {
  const std = normalizeStandardCode(defaultStandard, "AR");
  const tabStandards = {};
  const tabOverrides = {};
  for (const k of TAB_KEYS) {
    tabStandards[k] = std;
    tabOverrides[k] = false;
  }
  return {
    projectName: "",
    location: {
      country: "",
      region: "",
      countryCode: "",
      source: "default"
    },
    responsible: "",
    defaultStandard: std,
    tabStandards,
    tabOverrides,
    isGuest: true,
    configured: false,
    updatedAt: null
  };
}

function sanitizeConfig(raw) {
  const base = buildDefaultProjectConfig(raw?.defaultStandard || "AR");
  if (!raw || typeof raw !== "object") return base;

  const std = normalizeStandardCode(raw.defaultStandard, base.defaultStandard);
  base.defaultStandard = std;
  base.projectName = typeof raw.projectName === "string" ? raw.projectName.slice(0, 120) : "";
  base.responsible = typeof raw.responsible === "string" ? raw.responsible.slice(0, 120) : "";
  base.isGuest = raw.isGuest !== undefined ? Boolean(raw.isGuest) : true;
  base.configured = Boolean(raw.configured);
  base.updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;

  if (raw.location && typeof raw.location === "object") {
    const rawRegion = typeof raw.location.region === "string" ? raw.location.region.slice(0, 120) : "";
    const rawCountry = typeof raw.location.country === "string" ? raw.location.country.slice(0, 80) : "";
    base.location = {
      country: isPureCountryText(rawCountry) ? "" : rawCountry,
      region: isPureCountryText(rawRegion) ? "" : rawRegion,
      countryCode: typeof raw.location.countryCode === "string" ? raw.location.countryCode.slice(0, 8).toLowerCase() : "",
      source: typeof raw.location.source === "string" ? raw.location.source.slice(0, 40) : "manual"
    };
  }

  for (const tab of TAB_KEYS) {
    base.tabOverrides[tab] = false;
    base.tabStandards[tab] = std;
  }

  return base;
}

function readStoredConfig() {
  const ls = safeGetStorage("localStorage");
  if (!ls) return buildDefaultProjectConfig("AR");
  try {
    const raw = ls.getItem(PROJECT_CONFIG_STORAGE_KEY);
    if (!raw) return buildDefaultProjectConfig("AR");
    const parsed = JSON.parse(raw);
    return sanitizeConfig(parsed);
  } catch {
    return buildDefaultProjectConfig("AR");
  }
}

let currentConfig = readStoredConfig();

function persistConfig(cfg) {
  const ls = safeGetStorage("localStorage");
  if (!ls) return;
  try {
    ls.setItem(PROJECT_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignorar error de cuota
  }
}

function emitConfigChanged(changedKeys = []) {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  try {
    window.dispatchEvent(
      new CustomEvent("projectConfig:changed", {
        detail: {
          config: cloneState(currentConfig),
          changedKeys
        }
      })
    );
  } catch {
    // Ignorar en entornos sin CustomEvent
  }
}

function syncCloudMetadataIfPossible(cfg) {
  if (cfg.isGuest) return;
  try {
    if (typeof window !== "undefined" && window.supabase?.auth?.updateUser) {
      window.supabase.auth
        .updateUser({
          data: {
            project_config: {
              projectName: cfg.projectName,
              location: cfg.location,
              responsible: cfg.responsible,
              defaultStandard: cfg.defaultStandard,
              tabStandards: cfg.tabStandards,
              tabOverrides: cfg.tabOverrides,
              configured: cfg.configured,
              updatedAt: cfg.updatedAt
            }
          }
        })
        .catch(() => {});
    }
  } catch {
    // No bloquear por errores de red
  }
}

export function getProjectConfig() {
  return cloneState(currentConfig);
}

export function reloadProjectConfigFromStorage() {
  currentConfig = readStoredConfig();
  return cloneState(currentConfig);
}

export function getStandardProfile(code) {
  return STANDARD_PROFILES[normalizeStandardCode(code, "AR")];
}

export function getTabStandard() {
  return currentConfig.defaultStandard;
}

export function isGuestMode() {
  return Boolean(currentConfig.isGuest);
}

export function updateProjectConfig(patch = {}, { syncCloud = true, emit = true } = {}) {
  const prev = currentConfig;
  const next = cloneState(prev);
  const changedKeys = [];

  if (patch.projectName !== undefined) {
    next.projectName = String(patch.projectName || "").trim().slice(0, 120);
    changedKeys.push("projectName");
  }
  if (patch.responsible !== undefined) {
    next.responsible = String(patch.responsible || "").trim().slice(0, 120);
    changedKeys.push("responsible");
  }
  if (patch.location && typeof patch.location === "object") {
    const nextCountry = String(patch.location.country ?? next.location.country ?? "").trim().slice(0, 80);
    const nextRegion = String(patch.location.region ?? next.location.region ?? "").trim().slice(0, 120);
    next.location = {
      country: isPureCountryText(nextCountry) ? "" : nextCountry,
      region: isPureCountryText(nextRegion) ? "" : nextRegion,
      countryCode: String(patch.location.countryCode ?? next.location.countryCode ?? "").trim().slice(0, 8).toLowerCase(),
      source: String(patch.location.source ?? next.location.source ?? "manual").trim().slice(0, 40)
    };
    changedKeys.push("location");
  }
  if (patch.isGuest !== undefined) {
    next.isGuest = Boolean(patch.isGuest);
    changedKeys.push("isGuest");
  }
  if (patch.configured !== undefined) {
    next.configured = Boolean(patch.configured);
    changedKeys.push("configured");
  }

  // Regla global: 1 Proyecto = 1 única normativa para todas las pestañas
  let incomingStd = patch.defaultStandard;
  if (incomingStd === undefined && patch.tabStandards && typeof patch.tabStandards === "object") {
    const firstTabStd = TAB_KEYS.map((t) => patch.tabStandards[t]).find((v) => v !== undefined);
    if (firstTabStd !== undefined) incomingStd = firstTabStd;
  }
  if (incomingStd !== undefined || patch.resetTabOverrides) {
    const nextStd = normalizeStandardCode(incomingStd ?? next.defaultStandard, next.defaultStandard);
    next.defaultStandard = nextStd;
    for (const tab of TAB_KEYS) {
      next.tabOverrides[tab] = false;
      next.tabStandards[tab] = nextStd;
    }
    changedKeys.push("defaultStandard", "tabStandards");
  }

  next.updatedAt = new Date().toISOString();
  currentConfig = sanitizeConfig(next);
  persistConfig(currentConfig);

  if (syncCloud) syncCloudMetadataIfPossible(currentConfig);
  if (emit) emitConfigChanged(changedKeys);

  return cloneState(currentConfig);
}

export function setDefaultStandard(standardCode, { syncCloud = true, emit = true } = {}) {
  return updateProjectConfig({ defaultStandard: standardCode }, { syncCloud, emit });
}

// Fachada de compatibilidad: todo cambio de norma se aplica globalmente al proyecto
export function setTabStandard(_tabKey, standardCode, { syncCloud = true } = {}) {
  return setDefaultStandard(standardCode, { syncCloud, emit: true });
}

export function setGuestMode(guest) {
  return updateProjectConfig({ isGuest: Boolean(guest) }, { syncCloud: false, emit: true });
}

export function syncFromAuthSession(session, fallbackUser = null) {
  const hasCloudSession = Boolean(session && session.user);
  const hasLocalFallback = Boolean(!hasCloudSession && fallbackUser);
  const isAuthenticated = hasCloudSession || hasLocalFallback;

  const cloudCfg = session?.user?.user_metadata?.project_config;
  const patch = { isGuest: !isAuthenticated };

  if (hasCloudSession && cloudCfg && typeof cloudCfg === "object" && !currentConfig.configured) {
    if (cloudCfg.projectName !== undefined) patch.projectName = cloudCfg.projectName;
    if (cloudCfg.responsible !== undefined) patch.responsible = cloudCfg.responsible;
    if (cloudCfg.location !== undefined) patch.location = cloudCfg.location;
    if (cloudCfg.defaultStandard !== undefined) patch.defaultStandard = cloudCfg.defaultStandard;
    if (cloudCfg.tabStandards !== undefined) patch.tabStandards = cloudCfg.tabStandards;
    patch.configured = true;
  }

  return updateProjectConfig(patch, { syncCloud: false, emit: true });
}

export function mapCountryCodeToStandard(countryCode) {
  const code = String(countryCode || "").trim().toLowerCase();
  if (!code) return "AR";
  if (SOUTH_CONESUR_CODES.has(code)) return "AR";
  if (EUROPEAN_ISO_CODES.has(code)) return "ES";
  return "US";
}

export function detectLocaleSuggestion({ timeZone, language } = {}) {
  let tz = timeZone;
  let lang = language;
  if (tz === undefined) {
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {
      tz = "";
    }
  }
  if (lang === undefined) {
    try {
      lang = (typeof navigator !== "undefined" && navigator.language) || "";
    } catch {
      lang = "";
    }
  }

  const tzLow = String(tz || "").toLowerCase();
  const langLow = String(lang || "").toLowerCase();

  if (
    tzLow.includes("argentina") ||
    tzLow.includes("buenos_aires") ||
    tzLow.includes("montevideo") ||
    tzLow.includes("asuncion") ||
    langLow === "es-ar" ||
    langLow === "es-uy" ||
    langLow === "es-py"
  ) {
    return {
      standard: "AR",
      country: tzLow.includes("montevideo") ? "Uruguay" : tzLow.includes("asuncion") ? "Paraguay" : "Argentina",
      countryCode: tzLow.includes("montevideo") ? "uy" : tzLow.includes("asuncion") ? "py" : "ar",
      region: "",
      reason: `Zona horaria / idioma (${tz || lang || "predeterminado"})`
    };
  }

  if (
    tzLow.startsWith("europe/") ||
    langLow === "es-es" ||
    langLow === "pt-pt" ||
    langLow === "en-gb" ||
    langLow.startsWith("fr-") ||
    langLow.startsWith("de-") ||
    langLow.startsWith("it-")
  ) {
    return {
      standard: "ES",
      country: langLow === "es-es" || tzLow.includes("madrid") ? "España" : "Europa",
      countryCode: langLow === "es-es" || tzLow.includes("madrid") ? "es" : "eu",
      region: "",
      reason: `Zona horaria / idioma (${tz || lang})`
    };
  }

  if (
    tzLow.includes("new_york") ||
    tzLow.includes("chicago") ||
    tzLow.includes("denver") ||
    tzLow.includes("los_angeles") ||
    tzLow.includes("phoenix") ||
    tzLow.includes("toronto") ||
    langLow === "en-us" ||
    langLow === "en-ca" ||
    tzLow.startsWith("america/")
  ) {
    return {
      standard: "US",
      country: langLow === "en-us" ? "Estados Unidos" : "Internacional (América)",
      countryCode: langLow === "en-us" ? "us" : "",
      region: "",
      reason: `Zona horaria / idioma (${tz || lang})`
    };
  }

  return {
    standard: "AR",
    country: "Argentina",
    countryCode: "ar",
    region: "",
    reason: "Perfil por defecto"
  };
}

export function isWelcomeDismissed() {
  const ss = safeGetStorage("sessionStorage");
  if (!ss) return false;
  try {
    return ss.getItem(WELCOME_DISMISSED_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissWelcomeForSession() {
  const ss = safeGetStorage("sessionStorage");
  if (!ss) return;
  try {
    ss.setItem(WELCOME_DISMISSED_SESSION_KEY, "1");
  } catch {
    // Ignorar en entornos sin sessionStorage
  }
}

export function resetWelcomeDismissed() {
  const ss = safeGetStorage("sessionStorage");
  if (!ss) return;
  try {
    ss.removeItem(WELCOME_DISMISSED_SESSION_KEY);
  } catch {
    // Ignorar
  }
}

if (typeof window !== "undefined") {
  window.HormigonProjectConfig = {
    STANDARD_PROFILES,
    TAB_KEYS,
    TAB_DOM_TO_CONFIG_KEY,
    LEGACY_TAB_ALIASES,
    normalizeLegacyTabId,
    TAB_LABELS,
    getProjectConfig,
    updateProjectConfig,
    setDefaultStandard,
    setTabStandard,
    getTabStandard,
    getStandardProfile,
    isGuestMode,
    setGuestMode,
    syncFromAuthSession,
    mapCountryCodeToStandard,
    detectLocaleSuggestion,
    isWelcomeDismissed,
    dismissWelcomeForSession,
    resetWelcomeDismissed,
    reloadProjectConfigFromStorage
  };
}
