/**
 * Gestor central de Espacio de Trabajo por Proyecto:
 * - Serialización / restauración del estado de todas las pestañas + projectConfig
 * - Pila Undo / Redo (máximo 50 estados) con descripciones legibles y atajos Ctrl+Z / Ctrl+Y
 * - Auto-guardado con debounce (2 s) en localStorage y sincronización en Supabase si hay sesión
 * - Gestión de proyectos (Nuevo / Abrir / Guardar / Eliminar)
 * Cero innerHTML y cero mutaciones fuera del estado del workspace.
 */

import {
  TAB_DOM_TO_CONFIG_KEY,
  getProjectConfig,
  isGuestMode,
  updateProjectConfig
} from "./projectConfig.js";
import {
  SITE_LOCATION_CHANGED_EVENT,
  clearSiteLocation,
  getSiteLocation,
  setSiteLocation
} from "./siteLocation.js";

export const WORKSPACES_STORAGE_KEY = "hormigonia_workspaces_v1";
export const WORKSPACE_TIPO_ENSAYO = "workspace_snapshot";
export const WORKSPACE_DISCIPLINA = "hormigon";
export const MAX_HISTORY_ENTRIES = 50;
export const AUTOSAVE_DEBOUNCE_MS = 900;
export const INPUT_COALESCE_MS = 1500;
export const WORKSPACE_EVENT = "hormigonia:workspace-changed";

export const WORKSPACE_TAB_CONTAINERS = {
  proyecto: "tab-proyecto-obra",
  suelos: "tab-geotecnia",
  aridos: "tab-laboratorio-aridos",
  hormigon: "tab-laboratorio-hormigon",
  produccion: "tab-produccion",
  optimizacion: "tab-optimizacion-ia"
};

export const TAB_SHORT_LABELS = {
  proyecto: "Proyecto",
  suelos: "Suelos",
  aridos: "Áridos",
  hormigon: "Hormigón",
  produccion: "Producción",
  optimizacion: "Optimización"
};

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const IGNORED_INPUT_TYPES = new Set(["file", "password", "hidden", "button", "submit", "reset"]);
const NORM_MANAGED_FIELD_IDS = new Set([
  "selectNorma",
  "selectProbetasNorma",
  "suelosGranNorma",
  "selectLabSieveStandard",
  "optSelectNorma",
  "selectSieveSeries"
]);
const SILENT_RESTORE_FIELD_IDS = new Set([
  "inputForecastDate",
  "inputForecastTime"
]);
const MASTER_CONTROL_ORDER = [
  "cirsoc401TipoZapata",
  "cirsoc401EnsayoCarga",
  "cirsoc401SptTipoSuelo",
  "cirsoc401DqTipoSuelo",
  "chkProyectoInSitu",
  "optChkWhatIfMode",
  "selectProdConcreteSource",
  "selectProbetasModo",
  "selectDesignMethod",
  "selectLabActiveAggregate"
];
const MASTER_CONTROL_SET = new Set(MASTER_CONTROL_ORDER);

export function sanitizePlainObject(value, depth = 0) {
  if (depth > 32) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePlainObject(item, depth + 1));
  }
  if (typeof value === "object") {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      const cleanVal = sanitizePlainObject(value[key], depth + 1);
      if (cleanVal !== undefined) {
        Object.defineProperty(clean, key, {
          value: cleanVal,
          enumerable: true,
          writable: true,
          configurable: true
        });
      }
    }
    return clean;
  }
  return null;
}

function safeClone(val) {
  try {
    return sanitizePlainObject(JSON.parse(JSON.stringify(val ?? null)));
  } catch {
    return null;
  }
}

function safeGetLocalStorage() {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
    if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  } catch {
    return null;
  }
  return null;
}

function generateId(prefix = "ws") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatTimeHHMM(isoOrDate = new Date()) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function formatTimeHHMMSS(isoOrDate = new Date()) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  return d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

/**
 * Pila Undo / Redo acotada a MAX_HISTORY_ENTRIES (50).
 */
export class WorkspaceHistoryStack {
  constructor(maxSize = MAX_HISTORY_ENTRIES) {
    this.maxSize = Math.max(2, Number(maxSize) || MAX_HISTORY_ENTRIES);
    this.entries = [];
    this.cursor = -1;
  }

  init(snapshot, label = "Estado inicial", tab = "hormigon") {
    const cleanSnap = safeClone(snapshot) || {};
    this.entries = [
      {
        id: generateId("hist"),
        timestamp: new Date().toISOString(),
        tab: tab || "hormigon",
        label: String(label || "Estado inicial"),
        snapshot: cleanSnap,
        hash: JSON.stringify(cleanSnap)
      }
    ];
    this.cursor = 0;
  }

  push({ tab = "hormigon", label = "Edición", snapshot }) {
    const cleanSnap = safeClone(snapshot);
    if (!cleanSnap) return false;
    const hash = JSON.stringify(cleanSnap);
    if (this.cursor >= 0 && this.entries[this.cursor]?.hash === hash) {
      return false;
    }

    if (this.cursor < this.entries.length - 1) {
      this.entries = this.entries.slice(0, this.cursor + 1);
    }

    this.entries.push({
      id: generateId("hist"),
      timestamp: new Date().toISOString(),
      tab: tab || "hormigon",
      label: String(label || "Edición"),
      snapshot: cleanSnap,
      hash
    });

    while (this.entries.length > this.maxSize) {
      this.entries.shift();
    }
    this.cursor = this.entries.length - 1;
    return true;
  }

  replaceCurrent({ tab = "hormigon", label = "Edición", snapshot }) {
    const cleanSnap = safeClone(snapshot);
    if (!cleanSnap || this.cursor < 0 || !this.entries[this.cursor]) {
      return this.push({ tab, label, snapshot });
    }
    const hash = JSON.stringify(cleanSnap);
    if (this.entries[this.cursor].hash === hash) {
      return false;
    }
    this.entries[this.cursor] = {
      ...this.entries[this.cursor],
      timestamp: new Date().toISOString(),
      tab: tab || this.entries[this.cursor].tab,
      label: String(label || this.entries[this.cursor].label),
      snapshot: cleanSnap,
      hash
    };
    return true;
  }

  canUndo() {
    return this.cursor > 0;
  }

  canRedo() {
    return this.cursor >= 0 && this.cursor < this.entries.length - 1;
  }

  undo() {
    if (!this.canUndo()) return null;
    this.cursor -= 1;
    return this.entries[this.cursor];
  }

  redo() {
    if (!this.canRedo()) return null;
    this.cursor += 1;
    return this.entries[this.cursor];
  }

  jumpTo(index) {
    const idx = Number(index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= this.entries.length) return null;
    this.cursor = idx;
    return this.entries[this.cursor];
  }

  getCursor() {
    return this.cursor;
  }

  getCurrentEntry() {
    return this.cursor >= 0 ? this.entries[this.cursor] : null;
  }

  getEntries() {
    return this.entries.map((e, idx) => ({
      id: e.id,
      index: idx,
      timestamp: e.timestamp,
      tab: e.tab,
      label: e.label,
      isCurrent: idx === this.cursor,
      isFuture: idx > this.cursor
    }));
  }
}

function isTrackableControl(el) {
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toUpperCase();
  if (tag !== "INPUT" && tag !== "SELECT" && tag !== "TEXTAREA") return false;
  if (el.getAttribute("data-workspace-ignore") === "1") return false;
  if (el.classList?.contains("lab-sieve-readonly")) return false;
  if (tag === "INPUT") {
    const t = String(el.type || "text").toLowerCase();
    if (IGNORED_INPUT_TYPES.has(t)) return false;
  }
  return true;
}

function readControlState(el) {
  const tag = el.tagName.toUpperCase();
  const type = tag === "INPUT" ? String(el.type || "text").toLowerCase() : tag.toLowerCase();
  if (type === "checkbox" || type === "radio") {
    return { type, checked: Boolean(el.checked), value: String(el.value ?? "") };
  }
  return { type, value: String(el.value ?? "") };
}

function getTbodyKey(tbody, container, fallbackIdx) {
  if (tbody.id) return `id:${tbody.id}`;
  const table = tbody.closest("table");
  if (table?.id) return `table:${table.id}:${fallbackIdx}`;
  const section = tbody.closest("[id]");
  const scopeId = section?.id || container.id || "tab";
  return `scope:${scopeId}:tb:${fallbackIdx}`;
}

export function resolveDomTabKey(doc = typeof document !== "undefined" ? document : null) {
  if (!doc) return "hormigon";
  const activeBtn = doc.querySelector(".nav-tab.active");
  const domTab = activeBtn?.getAttribute("data-tab") || "";
  return TAB_DOM_TO_CONFIG_KEY[domTab] || "hormigon";
}

function findTabKeyForElement(el) {
  if (!el || typeof el.closest !== "function") return null;
  for (const [tabKey, containerId] of Object.entries(WORKSPACE_TAB_CONTAINERS)) {
    if (el.closest(`#${containerId}`)) return tabKey;
  }
  return null;
}

function cleanLabelText(raw) {
  return String(raw || "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .replace(/[:*]+$/g, "")
    .trim()
    .slice(0, 48);
}

export function describeControlAction(el, tabKey = "hormigon", doc = typeof document !== "undefined" ? document : null) {
  const prefix = TAB_SHORT_LABELS[tabKey] || "Proyecto";
  const hhmm = formatTimeHHMM(new Date());
  if (!el) return `${prefix}: Cambio en parámetro · ${hhmm}`;

  let fieldName = "";
  if (el.id && doc) {
    try {
      const lbl = doc.querySelector(`label[for="${el.id}"]`);
      if (lbl) fieldName = cleanLabelText(lbl.textContent);
    } catch {
      // ignorar selector inválido
    }
  }

  if (!fieldName && typeof el.closest === "function") {
    const group = el.closest(".form-group, .suelos-field, .input-group");
    const lbl = group?.querySelector("label");
    if (lbl) fieldName = cleanLabelText(lbl.textContent);
  }

  if (!fieldName && typeof el.closest === "function") {
    const td = el.closest("td");
    const tr = td?.closest("tr");
    const table = tr?.closest("table");
    if (td && tr && table) {
      const colIdx = Array.from(tr.children).indexOf(td);
      const ths = table.querySelectorAll("thead th");
      if (colIdx >= 0 && ths[colIdx]) {
        fieldName = cleanLabelText(ths[colIdx].textContent);
      }
    }
  }

  if (!fieldName) {
    fieldName = cleanLabelText(
      el.getAttribute?.("aria-label") || el.getAttribute?.("placeholder") || el.id || "campo"
    );
  }

  if (!fieldName) fieldName = "campo";
  return `${prefix}: ${fieldName} · ${hhmm}`;
}

function getActiveStoredSnapshot() {
  const fromHist = historyStack.getCurrentEntry?.()?.snapshot;
  if (fromHist && typeof fromHist === "object") return fromHist;
  if (activeProjectId) {
    const store = loadWorkspacesStore();
    const saved = store.projects?.[activeProjectId]?.snapshot;
    if (saved && typeof saved === "object") return saved;
  }
  return null;
}

export function shouldPreferCloudEntry(localEntry, cloudUpdatedAt) {
  if (!localEntry || typeof localEntry !== "object") return true;
  const localTs = Date.parse(localEntry.updatedAt || "");
  const cloudTs = Date.parse(cloudUpdatedAt || "");
  if (!Number.isFinite(cloudTs)) return false;
  if (!Number.isFinite(localTs)) return true;
  return cloudTs > localTs;
}

export function captureWorkspaceSnapshot(
  doc = typeof document !== "undefined" ? document : null,
  { flushLazy = true, preserveUnmounted = true } = {}
) {
  if (flushLazy && typeof window !== "undefined") {
    window.HormigonLazyInit?.flushAllPendingInits?.();
  }
  const prevSnap = preserveUnmounted ? getActiveStoredSnapshot() : null;
  const cfg = getProjectConfig();
  const snapshot = {
    version: 2,
    activeTab: resolveDomTabKey(doc),
    projectConfig: {
      projectName: cfg.projectName || "",
      location: safeClone(cfg.location) || { country: "", region: "", countryCode: "", source: "default" },
      responsible: cfg.responsible || "",
      defaultStandard: cfg.defaultStandard || "AR",
      tabStandards: safeClone(cfg.tabStandards) || {},
      tabOverrides: safeClone(cfg.tabOverrides) || {},
      configured: Boolean(cfg.configured)
    },
    siteLocation: safeClone(getSiteLocation()),
    tabs: {},
    extras: {}
  };

  // Preservar pestañas previas no incluidas en WORKSPACE_TAB_CONTAINERS si existieran
  if (prevSnap?.tabs && typeof prevSnap.tabs === "object") {
    for (const [k, v] of Object.entries(prevSnap.tabs)) {
      snapshot.tabs[k] = safeClone(v) || { fields: {}, tables: {} };
    }
  }

  if (doc) {
    for (const [tabKey, containerId] of Object.entries(WORKSPACE_TAB_CONTAINERS)) {
      const prevTab = prevSnap?.tabs?.[tabKey];
      const fields = prevTab?.fields && typeof prevTab.fields === "object"
        ? safeClone(prevTab.fields) || {}
        : {};
      const tables = prevTab?.tables && typeof prevTab.tables === "object"
        ? safeClone(prevTab.tables) || {}
        : {};

      const container = doc.getElementById(containerId);
      if (container) {
        const ctrls = container.querySelectorAll("input, select, textarea");
        ctrls.forEach((ctrl) => {
          if (!ctrl.id || !isTrackableControl(ctrl)) return;
          fields[ctrl.id] = readControlState(ctrl);
        });

        const tbodies = container.querySelectorAll("tbody");
        tbodies.forEach((tb, tbIdx) => {
          const key = getTbodyKey(tb, container, tbIdx);
          const rows = [];
          let hasAnonControls = false;
          tb.querySelectorAll("tr").forEach((tr) => {
            const rowVals = [];
            tr.querySelectorAll("input, select, textarea").forEach((ctrl) => {
              if (ctrl.id || !isTrackableControl(ctrl)) return;
              hasAnonControls = true;
              rowVals.push(readControlState(ctrl));
            });
            rows.push(rowVals);
          });
          if (hasAnonControls && rows.length > 0) {
            tables[key] = rows;
          }
        });
      }

      snapshot.tabs[tabKey] = { fields, tables };
    }
  }

  if (typeof window !== "undefined" && window.aridosLabData && typeof window.aridosLabData === "object") {
    snapshot.extras.aridosLabData = safeClone(window.aridosLabData);
  } else if (prevSnap?.extras?.aridosLabData) {
    snapshot.extras.aridosLabData = safeClone(prevSnap.extras.aridosLabData);
  }

  return sanitizePlainObject(snapshot);
}

// ---------------------------------------------------------------------------
// Estado singleton del Workspace
// ---------------------------------------------------------------------------

const historyStack = new WorkspaceHistoryStack(MAX_HISTORY_ENTRIES);

let isRestoring = false;
let suppressDepth = 0;
let initialized = false;
let listenersBound = false;
let initialBlankSnapshot = null;
let activeProjectId = null;
let saveStatus = { state: "idle", label: "Modo local", lastSavedAt: null, source: "local" };
let autosaveTimer = null;
let pendingInputTimer = null;
let pendingInputMeta = null;
let lastCommittedFieldKey = null;
let lastCommittedAt = 0;
let cloudSyncInFlight = false;

function dispatchWorkspaceEvent() {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  try {
    window.dispatchEvent(
      new CustomEvent(WORKSPACE_EVENT, {
        detail: getWorkspaceState()
      })
    );
  } catch {
    // ignorar en entornos sin CustomEvent
  }
}

function setSaveStatus(next) {
  saveStatus = { ...saveStatus, ...next };
  dispatchWorkspaceEvent();
}

function loadWorkspacesStore() {
  const ls = safeGetLocalStorage();
  if (!ls) return { version: 1, activeProjectId: null, blankTemplate: null, projects: {} };
  try {
    const raw = ls.getItem(WORKSPACES_STORAGE_KEY);
    if (!raw) return { version: 1, activeProjectId: null, blankTemplate: null, projects: {} };
    const parsed = sanitizePlainObject(JSON.parse(raw));
    if (!parsed || typeof parsed !== "object") {
      return { version: 1, activeProjectId: null, blankTemplate: null, projects: {} };
    }
    return {
      version: 1,
      activeProjectId: typeof parsed.activeProjectId === "string" ? parsed.activeProjectId : null,
      blankTemplate: parsed.blankTemplate && typeof parsed.blankTemplate === "object" ? parsed.blankTemplate : null,
      projects: parsed.projects && typeof parsed.projects === "object" ? parsed.projects : {}
    };
  } catch {
    return { version: 1, activeProjectId: null, blankTemplate: null, projects: {} };
  }
}

function persistWorkspacesStore(store) {
  const ls = safeGetLocalStorage();
  if (!ls) return;
  try {
    ls.setItem(WORKSPACES_STORAGE_KEY, JSON.stringify(sanitizePlainObject(store)));
  } catch {
    // ignorar cuota
  }
}

function applyControlValue(ctrl, state, doc, shouldDispatch = true) {
  if (!ctrl || !state || typeof state !== "object") return false;
  const tag = ctrl.tagName.toUpperCase();
  const type = tag === "INPUT" ? String(ctrl.type || "text").toLowerCase() : tag.toLowerCase();

  let changed = false;
  if (type === "checkbox" || type === "radio") {
    const nextChecked = Boolean(state.checked);
    if (Boolean(ctrl.checked) !== nextChecked) {
      ctrl.checked = nextChecked;
      changed = true;
    }
  } else {
    let nextVal = String(state.value ?? "");
    if (ctrl.id === "selectExposureClass") {
      const low = nextVal.trim().toLowerCase();
      if (low === "cl") nextVal = "cl1";
      else if (low === "h1") nextVal = "a3";
    }
    if (tag === "SELECT") {
      const hasOption = Array.from(ctrl.options || []).some((o) => o.value === nextVal);
      if (hasOption && String(ctrl.value ?? "") !== nextVal) {
        ctrl.value = nextVal;
        changed = true;
      }
    } else if (String(ctrl.value ?? "") !== nextVal) {
      ctrl.value = nextVal;
      changed = true;
    }
  }

  if (changed && shouldDispatch && doc) {
    try {
      const Ev = doc.defaultView?.Event || (typeof Event !== "undefined" ? Event : null);
      if (Ev) {
        ctrl.dispatchEvent(new Ev("input", { bubbles: true }));
        ctrl.dispatchEvent(new Ev("change", { bubbles: true }));
      }
    } catch {
      // ignorar si un handler falla durante restauración
    }
  }
  return changed;
}

export function restoreWorkspaceSnapshot(snapshot, doc = typeof document !== "undefined" ? document : null) {
  if (!snapshot || typeof snapshot !== "object") return false;
  if (typeof window !== "undefined") {
    window.HormigonLazyInit?.flushAllPendingInits?.();
  }
  if (pendingInputTimer) {
    clearTimeout(pendingInputTimer);
    pendingInputTimer = null;
    pendingInputMeta = null;
  }

  const prevRestoring = isRestoring;
  isRestoring = true;
  try {
    const prevCfg = getProjectConfig();
    if (snapshot.projectConfig && typeof snapshot.projectConfig === "object") {
      const snapStd = snapshot.projectConfig.defaultStandard || prevCfg.defaultStandard || "AR";
      const normalizedSnapCfg = {
        ...snapshot.projectConfig,
        defaultStandard: snapStd,
        tabStandards: {
          suelos: snapStd,
          aridos: snapStd,
          hormigon: snapStd,
          produccion: snapStd,
          optimizacion: snapStd
        },
        tabOverrides: {
          suelos: false,
          aridos: false,
          hormigon: false,
          produccion: false,
          optimizacion: false
        }
      };
      updateProjectConfig(normalizedSnapCfg, { syncCloud: false, emit: false });
      const nextCfg = getProjectConfig();
      if (typeof window !== "undefined") {
        window.HormigonNormUI?.applyNormativeThemeAndIsolation?.(nextCfg, prevCfg);
        const hNorma = nextCfg.defaultStandard === "ES" ? "CODE_21_UNE" : "CIRSOC_201";
        if (typeof window.applyNormaUI === "function") {
          window.applyNormaUI(hNorma, { switchSieveSeries: true });
        }
        window.__syncAllTabsStandardsToUI?.(nextCfg, { skipHormigon: true });
      }
    }

    if (snapshot.siteLocation && typeof snapshot.siteLocation === "object") {
      const sLoc = snapshot.siteLocation;
      const hasAnyLoc =
        (sLoc.lat !== null && sLoc.lat !== undefined && sLoc.lon !== null && sLoc.lon !== undefined) ||
        Boolean(sLoc.inSitu) ||
        Boolean(sLoc.plant) ||
        Boolean(sLoc.referenciaSitio || sLoc.label || sLoc.direccionTexto || sLoc.localidadPais);
      if (hasAnyLoc) {
        setSiteLocation(safeClone(sLoc), { source: "workspace_restore", emit: true });
      } else {
        clearSiteLocation({ emit: true });
      }
    }

    if (typeof window !== "undefined" && snapshot.extras?.aridosLabData) {
      const clonedAridos = safeClone(snapshot.extras.aridosLabData);
      if (window.aridosLabData && typeof window.aridosLabData === "object" && clonedAridos) {
        Object.keys(clonedAridos).forEach((k) => {
          window.aridosLabData[k] = clonedAridos[k];
        });
      } else if (clonedAridos) {
        window.aridosLabData = clonedAridos;
      }
      const aggSel = doc?.getElementById("selectLabActiveAggregate");
      if (typeof window.loadAridosLabStateToUI === "function") {
        window.loadAridosLabStateToUI(aggSel?.value || "arena");
      }
    }

    if (doc && snapshot.tabs && typeof snapshot.tabs === "object") {
      for (const [tabKey, containerId] of Object.entries(WORKSPACE_TAB_CONTAINERS)) {
        const container = doc.getElementById(containerId);
        const tabState = snapshot.tabs[tabKey];
        if (!container || !tabState) continue;
        // En Hormigón evitamos despachar listeners en cascada que ejecuten autoAdjustCustomParamsFromStrength
        // y pisen el w/c o cemento restaurados; luego calculateAndUpdate() recalcula directo desde el DOM.
        const shouldDispatch = tabKey !== "hormigon";
        restoreTabStateOrdered(container, tabState, doc, shouldDispatch);
      }
    }

    if (typeof window !== "undefined") {
      try {
        if (typeof window.updateCode21EnvelopeSummaryUI === "function") window.updateCode21EnvelopeSummaryUI();
        if (typeof window.renderLabActiveSieves === "function") window.renderLabActiveSieves();
        if (typeof window.calculateAridosLab === "function") window.calculateAridosLab();
        if (typeof window.calculateAndUpdate === "function") window.calculateAndUpdate();
        if (typeof window.refreshHormigonNormChartLabels === "function") window.refreshHormigonNormChartLabels();
        if (typeof window.__renderProjectContextBar === "function") window.__renderProjectContextBar();
        if (typeof window.normalizeForecastDateTimeSilent === "function") window.normalizeForecastDateTimeSilent();
        if (typeof window.saveActiveDraft === "function") window.saveActiveDraft();
      } catch {
        // No bloquear restauración por errores en cálculos parciales
      }
    }

    return true;
  } finally {
    isRestoring = prevRestoring;
    dispatchWorkspaceEvent();
  }
}

function restoreTabStateOrdered(container, tabState, doc, shouldDispatch) {
  if (!container || !tabState || typeof tabState !== "object") return false;
  const fields = tabState.fields || {};
  let appliedAny = false;

  const applyFieldById = (fieldId) => {
    if (NORM_MANAGED_FIELD_IDS.has(fieldId)) return;
    const fieldState = fields[fieldId];
    if (!fieldState) return;
    const ctrl = doc?.getElementById(fieldId);
    if (!ctrl || !isTrackableControl(ctrl)) return;
    if (ctrl.dataset?.normLocked === "1" || ctrl.disabled) return;
    const fieldShouldDispatch = shouldDispatch && !SILENT_RESTORE_FIELD_IDS.has(fieldId);
    if (applyControlValue(ctrl, fieldState, doc, fieldShouldDispatch)) {
      appliedAny = true;
    }
  };

  // Fase A — Controles maestros (visibilidad, etiquetas y modos)
  for (const masterId of MASTER_CONTROL_ORDER) {
    if (Object.prototype.hasOwnProperty.call(fields, masterId)) {
      applyFieldById(masterId);
    }
  }
  for (const fieldId of Object.keys(fields)) {
    if (MASTER_CONTROL_SET.has(fieldId)) continue;
    const ctrl = doc?.getElementById(fieldId);
    if (!ctrl || !isTrackableControl(ctrl)) continue;
    const tag = String(ctrl.tagName || "").toUpperCase();
    const t = tag === "INPUT" ? String(ctrl.type || "text").toLowerCase() : "";
    if (tag === "SELECT" || t === "checkbox" || t === "radio") {
      applyFieldById(fieldId);
    }
  }

  // Fase B — Inputs hijos y tablas dinámicas
  for (const fieldId of Object.keys(fields)) {
    if (MASTER_CONTROL_SET.has(fieldId)) continue;
    const ctrl = doc?.getElementById(fieldId);
    if (!ctrl || !isTrackableControl(ctrl)) continue;
    const tag = String(ctrl.tagName || "").toUpperCase();
    const t = tag === "INPUT" ? String(ctrl.type || "text").toLowerCase() : "";
    if (tag === "SELECT" || t === "checkbox" || t === "radio") continue;
    applyFieldById(fieldId);
  }

  const tables = tabState.tables || {};
  const tbodies = container.querySelectorAll("tbody");
  tbodies.forEach((tb, tbIdx) => {
    const key = getTbodyKey(tb, container, tbIdx);
    const savedRows = tables[key];
    if (!Array.isArray(savedRows)) return;
    const trs = tb.querySelectorAll("tr");
    savedRows.forEach((rowVals, rowIdx) => {
      const tr = trs[rowIdx];
      if (!tr || !Array.isArray(rowVals)) return;
      const anonCtrls = Array.from(tr.querySelectorAll("input, select, textarea")).filter(
        (c) => !c.id && isTrackableControl(c)
      );
      rowVals.forEach((cellState, colIdx) => {
        const ctrl = anonCtrls[colIdx];
        if (ctrl && !ctrl.disabled) {
          if (applyControlValue(ctrl, cellState, doc, shouldDispatch)) {
            appliedAny = true;
          }
        }
      });
    });
  });

  return appliedAny;
}

export function isWorkspaceRestoring() {
  return isRestoring;
}

export function runWithSuppressedAutosave(fn) {
  if (typeof fn !== "function") return undefined;
  suppressDepth += 1;
  const prevRestoring = isRestoring;
  isRestoring = true;
  try {
    return fn();
  } finally {
    suppressDepth = Math.max(0, suppressDepth - 1);
    isRestoring = suppressDepth > 0 ? true : prevRestoring;
  }
}

export function rehydrateMountedContainer(
  container,
  doc = typeof document !== "undefined" ? document : null
) {
  if (!container || !container.id || !doc) return false;
  const tabEntry = Object.entries(WORKSPACE_TAB_CONTAINERS).find(([, cid]) => cid === container.id);
  if (!tabEntry) return false;
  const [tabKey] = tabEntry;
  const snap = getActiveStoredSnapshot();
  const tabState = snap?.tabs?.[tabKey];
  if (!tabState || typeof tabState !== "object") return false;

  const shouldDispatch = tabKey !== "hormigon";
  return Boolean(
    runWithSuppressedAutosave(() => {
      const changed = restoreTabStateOrdered(container, tabState, doc, shouldDispatch);
      if (changed && typeof window !== "undefined") {
        try {
          if (tabKey === "hormigon" && typeof window.calculateAndUpdate === "function") {
            window.calculateAndUpdate();
          } else if (tabKey === "aridos" && typeof window.calculateAridosLab === "function") {
            window.calculateAridosLab();
          }
        } catch {
          // No bloquear hidratación por errores parciales
        }
      }
      return changed;
    })
  );
}

function getFieldCoalesceKey(ctrl, tabKey) {
  if (!ctrl) return null;
  if (ctrl.id) return `${tabKey}:${ctrl.id}`;
  return null;
}

function flushPendingInput() {
  if (pendingInputTimer) {
    clearTimeout(pendingInputTimer);
    pendingInputTimer = null;
  }
  if (!pendingInputMeta || isRestoring) {
    pendingInputMeta = null;
    return false;
  }
  const { ctrl, tabKey, label } = pendingInputMeta;
  pendingInputMeta = null;
  const snap = captureWorkspaceSnapshot();
  const fieldKey = getFieldCoalesceKey(ctrl, tabKey);
  const now = Date.now();
  const shouldReplace =
    Boolean(fieldKey) &&
    fieldKey === lastCommittedFieldKey &&
    now - lastCommittedAt <= INPUT_COALESCE_MS &&
    historyStack.getCursor() > 0;

  const pushed = shouldReplace
    ? historyStack.replaceCurrent({ tab: tabKey, label, snapshot: snap })
    : historyStack.push({ tab: tabKey, label, snapshot: snap });

  if (pushed) {
    lastCommittedFieldKey = fieldKey;
    lastCommittedAt = now;
    markDirtyAndScheduleAutosave();
    dispatchWorkspaceEvent();
  }
  return pushed;
}

function recordImmediateAction(tabKey, label, ctrl = null) {
  if (isRestoring) return false;
  if (pendingInputTimer) {
    clearTimeout(pendingInputTimer);
    pendingInputTimer = null;
    pendingInputMeta = null;
  }
  const snap = captureWorkspaceSnapshot();
  const fieldKey = getFieldCoalesceKey(ctrl, tabKey);
  const now = Date.now();
  const shouldReplace =
    Boolean(fieldKey) &&
    fieldKey === lastCommittedFieldKey &&
    now - lastCommittedAt <= INPUT_COALESCE_MS &&
    historyStack.getCursor() > 0;

  const pushed = shouldReplace
    ? historyStack.replaceCurrent({ tab: tabKey, label, snapshot: snap })
    : historyStack.push({ tab: tabKey, label, snapshot: snap });

  if (pushed) {
    lastCommittedFieldKey = fieldKey;
    lastCommittedAt = now;
    markDirtyAndScheduleAutosave();
    dispatchWorkspaceEvent();
  }
  return pushed;
}

export function flushAutosaveImmediately() {
  const hadPending = Boolean(pendingInputTimer || autosaveTimer);
  flushPendingInput();
  if (!hadPending) {
    const store = loadWorkspacesStore();
    if (!activeProjectId || !store.projects[activeProjectId]?.dirty) {
      return null;
    }
  }
  return saveWorkspaceNow({ forceCloud: true });
}

function markDirtyAndScheduleAutosave() {
  const store = loadWorkspacesStore();
  if (activeProjectId && store.projects[activeProjectId]) {
    store.projects[activeProjectId].dirty = true;
    persistWorkspacesStore(store);
  }
  scheduleAutosave();
}

export function scheduleAutosave() {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    autosaveTimer = null;
    saveWorkspaceNow({ forceCloud: true });
  }, AUTOSAVE_DEBOUNCE_MS);
}

async function getSupabaseAuthContext() {
  try {
    const client = typeof window !== "undefined"
      ? (window.ensureSupabaseReady ? await window.ensureSupabaseReady() : window.supabase)
      : null;
    if (!client?.auth) return { client: null, user: null };
    let user = null;
    if (typeof client.auth.getUser === "function") {
      const { data } = await client.auth.getUser();
      user = data?.user || null;
    }
    if (!user && typeof client.auth.getSession === "function") {
      const { data } = await client.auth.getSession();
      user = data?.session?.user || null;
    }
    return { client, user };
  } catch {
    return { client: null, user: null };
  }
}

async function findOrCreateCloudProject(client, userId, projectName, locationLabel = "") {
  const cleanName = String(projectName || "").trim() || "Obra Personal";
  const { data: existing, error: selErr } = await client
    .from("projects")
    .select("id, nombre")
    .eq("nombre", cleanName)
    .limit(1);

  if (!selErr && Array.isArray(existing) && existing.length > 0 && existing[0]?.id) {
    return existing[0];
  }

  const { data: inserted, error: insErr } = await client
    .from("projects")
    .insert([{ nombre: cleanName, ubicacion: String(locationLabel || "").slice(0, 120), owner_id: userId }])
    .select("id, nombre")
    .single();

  if (insErr || !inserted?.id) {
    throw new Error(insErr?.message || "No se pudo crear la obra en Supabase.");
  }
  return inserted;
}

async function syncProjectSnapshotToCloud(projectEntry) {
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return { status: "guest" };
  }

  const cloudProject = await findOrCreateCloudProject(
    client,
    user.id,
    projectEntry.name || "Obra Personal",
    projectEntry.location || ""
  );

  const rowPayload = {
    project_id: cloudProject.id,
    created_by: user.id,
    codigo: projectEntry.id,
    disciplina: WORKSPACE_DISCIPLINA,
    tipo_ensayo: WORKSPACE_TIPO_ENSAYO,
    muestra: projectEntry.name || "Proyecto sin nombre",
    profundidad: projectEntry.defaultStandard || "AR",
    observaciones: projectEntry.location || "",
    estado: "validado",
    inputs: safeClone(projectEntry.snapshot) || {},
    resultados: {
      defaultStandard: projectEntry.defaultStandard || "AR",
      activeTab: projectEntry.snapshot?.activeTab || "hormigon",
      updatedAt: projectEntry.updatedAt
    },
    warnings: []
  };

  if (projectEntry.cloudRecordId) {
    const { data: updated, error: updErr } = await client
      .from("lab_records")
      .update(rowPayload)
      .eq("id", projectEntry.cloudRecordId)
      .select("id")
      .single();

    if (!updErr && updated?.id) {
      return { status: "synced", cloudRecordId: updated.id, cloudProjectId: cloudProject.id };
    }
  }

  const { data: inserted, error: insErr } = await client
    .from("lab_records")
    .insert([rowPayload])
    .select("id")
    .single();

  if (insErr || !inserted?.id) {
    throw new Error(insErr?.message || "No se pudo guardar el workspace en Supabase.");
  }
  return { status: "synced", cloudRecordId: inserted.id, cloudProjectId: cloudProject.id };
}

export async function saveWorkspaceNow({ forceCloud = true } = {}) {
  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }
  flushPendingInput();

  const snapshot = captureWorkspaceSnapshot();
  const cfg = getProjectConfig();
  const nowIso = new Date().toISOString();
  const store = loadWorkspacesStore();

  const id = activeProjectId || generateId("proj");
  activeProjectId = id;
  store.activeProjectId = id;

  const prev = store.projects[id] || {};
  const locText = cfg.location?.region || cfg.location?.country || prev.location || "";
  const projName = cfg.projectName || prev.name || "Proyecto sin nombre";

  const entry = {
    id,
    cloudRecordId: prev.cloudRecordId || null,
    cloudProjectId: prev.cloudProjectId || null,
    name: projName,
    location: locText,
    defaultStandard: cfg.defaultStandard || "AR",
    createdAt: prev.createdAt || nowIso,
    updatedAt: nowIso,
    lastSyncedAt: prev.lastSyncedAt || null,
    dirty: false,
    snapshot
  };

  store.projects[id] = entry;
  persistWorkspacesStore(store);

  const hhmm = formatTimeHHMM(nowIso);
  if (isGuestMode() || !forceCloud) {
    setSaveStatus({
      state: "local_guest",
      label: `Modo local · Guardado ${hhmm}`,
      lastSavedAt: nowIso,
      source: "local"
    });
    return { ok: true, mode: "guest_local", project: entry };
  }

  if (cloudSyncInFlight) {
    return { ok: true, mode: "local_queued", project: entry };
  }

  cloudSyncInFlight = true;
  setSaveStatus({ state: "saving", label: "Guardando…", source: "cloud" });
  try {
    const syncRes = await syncProjectSnapshotToCloud(entry);
    if (syncRes.status === "guest") {
      setSaveStatus({
        state: "local_guest",
        label: `Modo local · Guardado ${hhmm}`,
        lastSavedAt: nowIso,
        source: "local"
      });
      return { ok: true, mode: "local", project: entry };
    }

    const freshStore = loadWorkspacesStore();
    if (freshStore.projects[id]) {
      freshStore.projects[id].cloudRecordId = syncRes.cloudRecordId;
      freshStore.projects[id].cloudProjectId = syncRes.cloudProjectId;
      freshStore.projects[id].lastSyncedAt = nowIso;
      freshStore.projects[id].dirty = false;
      persistWorkspacesStore(freshStore);
    }

    setSaveStatus({
      state: "saved_cloud",
      label: `☁️ Guardado ${hhmm}`,
      lastSavedAt: nowIso,
      source: "cloud"
    });
    return { ok: true, mode: "cloud", project: freshStore.projects[id] || entry };
  } catch (err) {
    const freshStore = loadWorkspacesStore();
    if (freshStore.projects[id]) {
      freshStore.projects[id].dirty = true;
      persistWorkspacesStore(freshStore);
    }
    setSaveStatus({
      state: "offline_local",
      label: `Modo local · Guardado ${hhmm}`,
      lastSavedAt: nowIso,
      source: "local"
    });
    return { ok: false, mode: "offline_local", error: err?.message || "Error de conexión", project: entry };
  } finally {
    cloudSyncInFlight = false;
  }
}

export function undo() {
  if (isRestoring) return false;
  flushPendingInput();
  const prevEntry = historyStack.undo();
  if (!prevEntry) return false;
  restoreWorkspaceSnapshot(prevEntry.snapshot);
  scheduleAutosave();
  return true;
}

export function redo() {
  if (isRestoring) return false;
  flushPendingInput();
  const nextEntry = historyStack.redo();
  if (!nextEntry) return false;
  restoreWorkspaceSnapshot(nextEntry.snapshot);
  scheduleAutosave();
  return true;
}

export function jumpToHistory(index) {
  if (isRestoring) return false;
  flushPendingInput();
  const targetEntry = historyStack.jumpTo(index);
  if (!targetEntry) return false;
  restoreWorkspaceSnapshot(targetEntry.snapshot);
  scheduleAutosave();
  return true;
}

export async function createNewProject({
  name = "",
  location = "",
  defaultStandard = "AR",
  stayOnCurrentTab = false,
  clearSiteCoords = true
} = {}) {
  flushPendingInput();
  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }

  // Preservar el proyecto activo previo en localStorage antes de reemplazar por el nuevo
  const prevCfg = getProjectConfig();
  const storeSnapshot = loadWorkspacesStore();
  if (activeProjectId || storeSnapshot.activeProjectId || prevCfg.configured) {
    const prevId = activeProjectId || storeSnapshot.activeProjectId || generateId("proj");
    const prevEntry = storeSnapshot.projects[prevId] || {};
    const prevLoc = prevCfg.location?.region || prevCfg.location?.country || prevEntry.location || "";
    const prevSnap = captureWorkspaceSnapshot();
    const nowIso = new Date().toISOString();
    storeSnapshot.projects[prevId] = {
      ...prevEntry,
      id: prevId,
      name: prevCfg.projectName || prevEntry.name || "Proyecto anterior",
      location: prevLoc,
      defaultStandard: prevCfg.defaultStandard || prevEntry.defaultStandard || "AR",
      createdAt: prevEntry.createdAt || nowIso,
      updatedAt: prevEntry.updatedAt || nowIso,
      snapshot: prevSnap
    };
    persistWorkspacesStore(storeSnapshot);
  }

  const cleanName = String(name || "").trim() || "Nuevo Proyecto";
  const cleanLoc = String(location || "").trim();
  const std = String(defaultStandard || "AR").toUpperCase();

  const ls = safeGetLocalStorage();
  if (ls) {
    try {
      ls.removeItem("hormigonmix_active_draft");
    } catch {
      // ignorar
    }
  }

  if (clearSiteCoords !== false && typeof window !== "undefined") {
    window.HormigonSiteLocation?.clearSiteLocation?.();
  }

  const baseSnap = safeClone(storeSnapshot.blankTemplate || initialBlankSnapshot) || captureWorkspaceSnapshot();
  baseSnap.projectConfig = {
    ...(baseSnap.projectConfig || {}),
    projectName: cleanName,
    location: {
      country: cleanLoc,
      region: cleanLoc,
      countryCode: "",
      source: cleanLoc ? "manual" : "default"
    },
    defaultStandard: std,
    tabStandards: {
      suelos: std,
      aridos: std,
      hormigon: std,
      produccion: std,
      optimizacion: std
    },
    tabOverrides: {
      suelos: false,
      aridos: false,
      hormigon: false,
      produccion: false,
      optimizacion: false
    },
    configured: true
  };

  activeProjectId = generateId("proj");
  restoreWorkspaceSnapshot(baseSnap);
  if (!stayOnCurrentTab && typeof window !== "undefined" && typeof window.switchTab === "function") {
    window.switchTab("proyecto-obra");
  }
  historyStack.init(captureWorkspaceSnapshot(), `Nuevo proyecto: ${cleanName}`, resolveDomTabKey());
  await saveWorkspaceNow({ forceCloud: true });
  return activeProjectId;
}

export async function listSavedProjectsAsync() {
  const store = loadWorkspacesStore();
  const merged = new Map();

  for (const proj of Object.values(store.projects || {})) {
    if (!proj || !proj.id) continue;
    merged.set(proj.id, {
      ...proj,
      isActive: proj.id === activeProjectId,
      source: proj.cloudRecordId ? "cloud" : "local"
    });
  }

  if (!isGuestMode()) {
    try {
      const { client, user } = await getSupabaseAuthContext();
      if (client && user) {
        const { data: rows, error } = await client
          .from("lab_records")
          .select("id, project_id, codigo, muestra, profundidad, observaciones, inputs, resultados, updated_at, created_at")
          .eq("disciplina", WORKSPACE_DISCIPLINA)
          .eq("tipo_ensayo", WORKSPACE_TIPO_ENSAYO)
          .order("updated_at", { ascending: false })
          .limit(40);

        if (!error && Array.isArray(rows)) {
          for (const row of rows) {
            const projId = row.codigo || `cloud_${row.id}`;
            const localMatch = merged.get(projId);
            const cloudTime = row.updated_at || row.created_at || new Date().toISOString();
            const useCloud = shouldPreferCloudEntry(localMatch, cloudTime);

            if (useCloud) {
              merged.set(projId, {
                id: projId,
                cloudRecordId: row.id,
                cloudProjectId: row.project_id,
                name: row.muestra || localMatch?.name || "Proyecto en la nube",
                location: row.observaciones || localMatch?.location || "",
                defaultStandard: row.resultados?.defaultStandard || row.profundidad || "AR",
                createdAt: localMatch?.createdAt || row.created_at || cloudTime,
                updatedAt: cloudTime,
                lastSyncedAt: cloudTime,
                dirty: false,
                snapshot: safeClone(row.inputs) || localMatch?.snapshot || null,
                isActive: projId === activeProjectId,
                source: "cloud"
              });
            }
          }
        }
      }
    } catch {
      // Fallback silencioso a proyectos locales
    }
  }

  return Array.from(merged.values()).sort(
    (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
  );
}

export async function openProjectById(projectId) {
  const list = await listSavedProjectsAsync();
  const target = list.find((p) => p.id === projectId);
  if (!target || !target.snapshot) return false;

  if (autosaveTimer) {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
  }

  const store = loadWorkspacesStore();
  activeProjectId = target.id;
  store.activeProjectId = target.id;
  store.projects[target.id] = {
    id: target.id,
    cloudRecordId: target.cloudRecordId || null,
    cloudProjectId: target.cloudProjectId || null,
    name: target.name,
    location: target.location || "",
    defaultStandard: target.defaultStandard || "AR",
    createdAt: target.createdAt || target.updatedAt || new Date().toISOString(),
    updatedAt: target.updatedAt || new Date().toISOString(),
    lastSyncedAt: target.lastSyncedAt || null,
    dirty: false,
    snapshot: target.snapshot
  };
  persistWorkspacesStore(store);

  restoreWorkspaceSnapshot(target.snapshot);
  historyStack.init(
    captureWorkspaceSnapshot(),
    `Proyecto abierto: ${target.name}`,
    target.snapshot?.activeTab || resolveDomTabKey()
  );

  const hhmm = formatTimeHHMM(target.updatedAt || new Date());
  setSaveStatus({
    state: isGuestMode() ? "local_guest" : "saved_cloud",
    label: isGuestMode() ? `Modo local · ${hhmm}` : `☁️ Guardado ${hhmm}`,
    lastSavedAt: target.updatedAt || null,
    source: target.source || "local"
  });
  return true;
}

export async function deleteProjectByIdAsync(projectId) {
  if (!projectId || projectId === activeProjectId) return false;
  const store = loadWorkspacesStore();
  const existing = store.projects[projectId];
  delete store.projects[projectId];
  persistWorkspacesStore(store);

  if (!isGuestMode() && existing?.cloudRecordId) {
    try {
      const { client, user } = await getSupabaseAuthContext();
      if (client && user) {
        await client.from("lab_records").delete().eq("id", existing.cloudRecordId);
      }
    } catch {
      // ignorar fallo remoto al borrar
    }
  }
  dispatchWorkspaceEvent();
  return true;
}

function isFreeTextFocused(target) {
  if (!target || !target.tagName) return false;
  if (typeof target.closest === "function") {
    if (target.closest(".ws-modal-overlay, #welcomeOverlay, #authModal")) return true;
  }
  const tag = target.tagName.toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const type = String(target.type || "text").toLowerCase();
    const inputMode = String(target.getAttribute?.("inputmode") || "").toLowerCase();
    const isNumericInput = inputMode === "decimal" || inputMode === "numeric" || target.classList?.contains("decimal-input");
    if (!isNumericInput && (type === "text" || type === "search" || type === "email" || type === "url")) {
      return true;
    }
  }
  return false;
}

function bindGlobalWorkspaceListeners() {
  if (listenersBound || typeof document === "undefined" || typeof window === "undefined") return;
  listenersBound = true;

  document.addEventListener("input", (ev) => {
    if (isRestoring) return;
    const ctrl = ev?.target;
    if (!isTrackableControl(ctrl)) return;
    const tabKey = findTabKeyForElement(ctrl);
    if (!tabKey) return;

    const label = describeControlAction(ctrl, tabKey, document);
    if (pendingInputTimer && pendingInputMeta && pendingInputMeta.ctrl !== ctrl) {
      flushPendingInput();
    }
    if (pendingInputTimer) clearTimeout(pendingInputTimer);
    pendingInputMeta = { ctrl, tabKey, label };
    pendingInputTimer = setTimeout(() => {
      flushPendingInput();
    }, INPUT_COALESCE_MS);
  }, false);

  document.addEventListener("change", (ev) => {
    if (isRestoring) return;
    const ctrl = ev?.target;
    if (!isTrackableControl(ctrl)) return;
    const tabKey = findTabKeyForElement(ctrl);
    if (!tabKey) return;
    const tag = ctrl.tagName.toUpperCase();
    const type = tag === "INPUT" ? String(ctrl.type || "text").toLowerCase() : tag.toLowerCase();

    if (tag === "SELECT" || type === "checkbox" || type === "radio") {
      recordImmediateAction(tabKey, describeControlAction(ctrl, tabKey, document), ctrl);
    } else if (pendingInputMeta && pendingInputMeta.ctrl === ctrl) {
      flushPendingInput();
    } else {
      recordImmediateAction(tabKey, describeControlAction(ctrl, tabKey, document), ctrl);
    }
  }, false);

  window.addEventListener(SITE_LOCATION_CHANGED_EVENT, (ev) => {
    if (isRestoring) return;
    const source = String(ev?.detail?.source || "");
    if (source === "workspace_restore") return;
    const hhmm = formatTimeHHMM(new Date());
    const loc = ev?.detail?.location || {};
    const fieldDesc = loc.inSitu
      ? "Elaboración in situ"
      : loc.plant
        ? "Planta / Trayecto A4"
        : "Ubicación de obra";
    const pushed = historyStack.push({
      tab: "proyecto",
      label: `Proyecto: ${fieldDesc} · ${hhmm}`,
      snapshot: captureWorkspaceSnapshot()
    });
    if (pushed) {
      lastCommittedFieldKey = null;
      markDirtyAndScheduleAutosave();
      dispatchWorkspaceEvent();
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushAutosaveImmediately();
    }
  });

  window.addEventListener("pagehide", () => {
    flushAutosaveImmediately();
  });

  window.addEventListener("projectConfig:changed", (ev) => {
    if (isRestoring) return;
    const changedKeys = Array.isArray(ev?.detail?.changedKeys) ? ev.detail.changedKeys : [];
    const cfg = ev?.detail?.config || getProjectConfig();
    const activeTab = resolveDomTabKey();

    // Ignorar cambios de estado de sesión/invitado (no son ediciones del proyecto)
    const relevantKeys = changedKeys.filter((k) => k !== "isGuest");
    if (relevantKeys.length === 0) return;

    const snap = captureWorkspaceSnapshot();

    // Si acaba de completar la configuración inicial de bienvenida antes de editar ensayos,
    // consolidar el estado inicial con ese nombre/norma para que Ctrl+Z no deshaga el onboarding.
    if (
      relevantKeys.includes("configured") &&
      cfg.configured &&
      historyStack.entries.length === 1 &&
      historyStack.getCursor() === 0
    ) {
      historyStack.init(snap, `Inicio: ${cfg.projectName || "Proyecto"}`, activeTab);
      markDirtyAndScheduleAutosave();
      dispatchWorkspaceEvent();
      return;
    }

    let label = "Proyecto · Actualizada configuración";
    if (relevantKeys.includes("defaultStandard")) {
      label = `Norma · Perfil base → ${cfg.defaultStandard}`;
    } else {
      const tabOverrideKey = relevantKeys.find((k) => k.startsWith("tab:"));
      if (tabOverrideKey) {
        const k = tabOverrideKey.slice(4);
        label = `Norma (${TAB_SHORT_LABELS[k] || k}) · → ${cfg.tabStandards?.[k] || cfg.defaultStandard}`;
      }
    }

    const pushed = historyStack.push({ tab: activeTab, label, snapshot: snap });
    if (pushed || relevantKeys.includes("projectName") || relevantKeys.includes("location")) {
      markDirtyAndScheduleAutosave();
      dispatchWorkspaceEvent();
    }
  });

  document.addEventListener("keydown", (ev) => {
    const key = String(ev?.key || "").toLowerCase();
    const mod = Boolean(ev?.ctrlKey || ev?.metaKey);
    if (!mod || ev?.altKey) return;

    if (key !== "z" && key !== "y") return;
    if (isFreeTextFocused(ev.target)) return;

    if (key === "z" && !ev.shiftKey) {
      ev.preventDefault();
      undo();
    } else if (key === "y" || (key === "z" && ev.shiftKey)) {
      ev.preventDefault();
      redo();
    }
  });
}

export function initWorkspaceManager() {
  if (typeof document === "undefined") return;
  bindGlobalWorkspaceListeners();

  if (!initialized) {
    initialized = true;
    const domSnap = captureWorkspaceSnapshot(document, { flushLazy: false, preserveUnmounted: false });
    const store = loadWorkspacesStore();
    if (!store.blankTemplate) {
      store.blankTemplate = safeClone(domSnap);
    }
    initialBlankSnapshot = safeClone(store.blankTemplate);

    if (store.activeProjectId && store.projects[store.activeProjectId]?.snapshot) {
      persistWorkspacesStore(store);
      activeProjectId = store.activeProjectId;
      const savedProj = store.projects[activeProjectId];
      restoreWorkspaceSnapshot(savedProj.snapshot);
      historyStack.init(
        captureWorkspaceSnapshot(document, { flushLazy: false }),
        `Sesión restaurada: ${savedProj.name || "Proyecto"}`,
        savedProj.snapshot?.activeTab || resolveDomTabKey()
      );
      const hhmm = formatTimeHHMM(savedProj.updatedAt || new Date());
      setSaveStatus({
        state: isGuestMode() ? "local_guest" : (savedProj.dirty ? "offline_local" : "saved_cloud"),
        label: isGuestMode() ? `Modo local · ${hhmm}` : (savedProj.dirty ? `Modo local · ${hhmm}` : `☁️ Guardado ${hhmm}`),
        lastSavedAt: savedProj.updatedAt || null,
        source: savedProj.cloudRecordId ? "cloud" : "local"
      });
    } else {
      const cfg = getProjectConfig();
      const id = generateId("proj");
      activeProjectId = id;
      const nowIso = new Date().toISOString();
      store.activeProjectId = id;
      store.projects[id] = {
        id,
        cloudRecordId: null,
        cloudProjectId: null,
        name: cfg.projectName || "Obra Personal",
        location: cfg.location?.region || cfg.location?.country || "",
        defaultStandard: cfg.defaultStandard || "AR",
        createdAt: nowIso,
        updatedAt: nowIso,
        lastSyncedAt: null,
        dirty: false,
        snapshot: initialBlankSnapshot
      };
      persistWorkspacesStore(store);
      historyStack.init(initialBlankSnapshot, "Estado inicial", resolveDomTabKey());
      const hhmm = formatTimeHHMM(nowIso);
      setSaveStatus({
        state: isGuestMode() ? "local_guest" : "idle",
        label: isGuestMode() ? `Modo local · ${hhmm}` : `☁️ Guardado ${hhmm}`,
        lastSavedAt: nowIso,
        source: "local"
      });
    }
  } else {
    dispatchWorkspaceEvent();
  }
}

export function refreshWorkspaceAuthState() {
  const store = loadWorkspacesStore();
  const active = activeProjectId ? store.projects[activeProjectId] : null;
  const hhmm = active?.updatedAt ? formatTimeHHMM(active.updatedAt) : formatTimeHHMM(new Date());
  if (isGuestMode()) {
    setSaveStatus({
      state: "local_guest",
      label: `Modo local · Guardado ${hhmm}`,
      source: "local"
    });
  } else {
    const localTs = Date.parse(active?.updatedAt || "");
    const syncedTs = Date.parse(active?.lastSyncedAt || "");
    const needsCloudPush = Boolean(
      active && (active.dirty || !active.cloudRecordId || (Number.isFinite(localTs) && (!Number.isFinite(syncedTs) || localTs > syncedTs)))
    );
    setSaveStatus({
      state: needsCloudPush ? "offline_local" : "saved_cloud",
      label: needsCloudPush ? `Modo local · Guardado ${hhmm}` : `☁️ Guardado ${hhmm}`,
      source: needsCloudPush ? "local" : "cloud"
    });
    if (needsCloudPush) {
      scheduleAutosave();
    }
  }
}

export function getWorkspaceState() {
  const store = loadWorkspacesStore();
  const activeProj = activeProjectId ? store.projects[activeProjectId] : null;
  return {
    activeProjectId,
    activeProjectName: activeProj?.name || getProjectConfig().projectName || "Sin proyecto definido",
    hasUnsavedChanges: Boolean(activeProj?.dirty || pendingInputTimer || autosaveTimer),
    saveStatus: { ...saveStatus },
    canUndo: historyStack.canUndo(),
    canRedo: historyStack.canRedo(),
    cursor: historyStack.getCursor(),
    historyEntries: historyStack.getEntries()
  };
}

export function resetWorkspaceManagerForTests() {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  if (pendingInputTimer) clearTimeout(pendingInputTimer);
  autosaveTimer = null;
  pendingInputTimer = null;
  pendingInputMeta = null;
  isRestoring = false;
  suppressDepth = 0;
  initialized = false;
  listenersBound = false;
  initialBlankSnapshot = null;
  activeProjectId = null;
  cloudSyncInFlight = false;
  lastCommittedFieldKey = null;
  lastCommittedAt = 0;
  historyStack.entries = [];
  historyStack.cursor = -1;
}

if (typeof window !== "undefined") {
  window.HormigonWorkspace = {
    captureWorkspaceSnapshot,
    restoreWorkspaceSnapshot,
    rehydrateMountedContainer,
    runWithSuppressedAutosave,
    shouldPreferCloudEntry,
    saveWorkspaceNow,
    flushAutosaveImmediately,
    createNewProject,
    listSavedProjectsAsync,
    openProjectById,
    deleteProjectByIdAsync,
    isRestoring: isWorkspaceRestoring,
    undo,
    redo,
    jumpToHistory,
    getWorkspaceState,
    initWorkspaceManager
  };
}
