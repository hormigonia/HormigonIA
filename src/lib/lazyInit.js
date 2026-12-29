/**
 * Cargador diferido idempotente, precarga silenciosa en idle (post-LCP) y auto-recuperación
 * invisible ante rotación de deploy o cortes de red para HormigónIA.
 *
 * REGLA ESTRICTA: cero botones, cero banners y cero carteles técnicos en el DOM.
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML. Solo DOM seguro.
 */

const LEAFLET_CSS_URL = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
const LEAFLET_JS_URL = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
const CHARTJS_JS_URL = "https://cdn.jsdelivr.net/npm/chart.js";
const KATEX_CSS_URL = "https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css";
const KATEX_JS_URL = "https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js";
const KATEX_AUTORENDER_URL =
  "https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js";

const BACKGROUND_TAB_ORDER = [
  "laboratorio-hormigon",
  "geotecnia",
  "laboratorio-aridos",
  "produccion",
  "optimizacion-ia"
];

export const PENDING_ROUTE_SESSION_KEY = "hormigonia_pending_route_v1";
export const CHUNK_RELOAD_SESSION_KEY = "hormigonia_chunk_reload_ts";
const CHUNK_RELOAD_COOLDOWN_MS = 30000;
const PENDING_ROUTE_TTL_MS = 60000;
const RETRY_DELAYS_MS = [1500, 3000, 6000, 12000];
const DEFAULT_IDLE_WARMUP_DELAY_MS = 2500;

let leafletPromise = null;
let chartJsPromise = null;
let katexPromise = null;
const classicScriptPromises = new Map();
let warmupTimerId = null;
let warmupIdleId = null;
let warmupRunning = false;

/** @type {Map<string, Array<() => void>>} */
const pendingTabTasks = new Map();
/** @type {Set<string>} */
const initializedTabs = new Set();
/** @type {Map<string, () => Promise<unknown>>} */
const tabModuleLoaders = new Map();
/** @type {Map<string, Promise<boolean>>} */
const tabModulePromises = new Map();
/** @type {Set<string>} */
const loadedTabModules = new Set();
/** @type {Map<string, { attempts: number, timerId: any }>} */
const pendingRecoveryTabs = new Map();
/** @type {Set<string>} */
const onlineRetriedTabs = new Set();

function loadStylesheetOnce(href, markerAttr) {
  if (typeof document === "undefined" || !document.head) return Promise.resolve();
  const existing = document.querySelector(`link[data-lazy-asset="${markerAttr}"]`);
  if (existing) {
    return existing.sheet
      ? Promise.resolve()
      : new Promise((resolve) => {
          existing.addEventListener("load", () => resolve(), { once: true });
          existing.addEventListener("error", () => resolve(), { once: true });
        });
  }
  return new Promise((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute("data-lazy-asset", markerAttr);
    link.addEventListener("load", () => resolve(), { once: true });
    link.addEventListener("error", () => resolve(), { once: true });
    document.head.appendChild(link);
  });
}

function loadScriptOnce(src, markerAttr) {
  if (typeof document === "undefined" || !document.head) {
    return Promise.reject(new Error("document.head no disponible"));
  }
  const existing = document.querySelector(`script[data-lazy-asset="${markerAttr}"]`);
  if (existing) {
    if (existing.getAttribute("data-lazy-loaded") === "1") {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Error cargando ${src}`)), {
        once: true
      });
    });
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.setAttribute("data-lazy-asset", markerAttr);
    script.addEventListener(
      "load",
      () => {
        script.setAttribute("data-lazy-loaded", "1");
        resolve();
      },
      { once: true }
    );
    script.addEventListener(
      "error",
      () => {
        script.remove();
        reject(new Error(`Error cargando ${src}`));
      },
      { once: true }
    );
    document.head.appendChild(script);
  });
}

/**
 * Promueve `<link rel="stylesheet" media="print" data-async-css="1">` a `media="all"`
 * sin usar handlers inline `onload="..."` (100% compatible con CSP estricta).
 */
export function promoteAsyncStylesheets(doc = typeof document !== "undefined" ? document : null) {
  if (!doc || typeof doc.querySelectorAll !== "function") return 0;
  let promoted = 0;
  const links = doc.querySelectorAll('link[data-async-css="1"]');
  links.forEach((link) => {
    if (link.media === "all") return;
    const activate = () => {
      link.media = "all";
    };
    if (link.sheet) {
      activate();
      promoted += 1;
    } else if (typeof link.addEventListener === "function") {
      link.addEventListener("load", activate, { once: true });
      promoted += 1;
    }
  });
  return promoted;
}

export function ensureClassicScriptLoaded(src, markerAttr = src) {
  if (!src) return Promise.resolve(false);
  const key = String(markerAttr);
  if (classicScriptPromises.has(key)) return classicScriptPromises.get(key);
  const p = loadScriptOnce(src, key)
    .then(() => true)
    .catch((err) => {
      classicScriptPromises.delete(key);
      console.warn(`No se pudo cargar script ${src}:`, err?.message || err);
      return false;
    });
  classicScriptPromises.set(key, p);
  return p;
}

export function ensureChartJsLoaded() {
  if (typeof window !== "undefined" && typeof window.Chart !== "undefined") {
    return Promise.resolve(window.Chart);
  }
  if (chartJsPromise) return chartJsPromise;

  chartJsPromise = loadScriptOnce(CHARTJS_JS_URL, "chartjs-js")
    .then(() => {
      if (typeof window !== "undefined" && typeof window.Chart !== "undefined") {
        return window.Chart;
      }
      chartJsPromise = null;
      return null;
    })
    .catch((err) => {
      chartJsPromise = null;
      console.warn("No se pudo cargar Chart.js:", err?.message || err);
      return null;
    });

  return chartJsPromise;
}

export function ensureLeafletLoaded() {
  if (typeof window !== "undefined" && typeof window.L !== "undefined") {
    return Promise.resolve(window.L);
  }
  if (leafletPromise) return leafletPromise;

  leafletPromise = Promise.all([
    loadStylesheetOnce(LEAFLET_CSS_URL, "leaflet-css"),
    loadScriptOnce(LEAFLET_JS_URL, "leaflet-js")
  ])
    .then(() => {
      if (typeof window !== "undefined" && typeof window.L !== "undefined") {
        return window.L;
      }
      leafletPromise = null;
      return null;
    })
    .catch((err) => {
      leafletPromise = null;
      console.warn("No se pudo cargar Leaflet:", err?.message || err);
      return null;
    });

  return leafletPromise;
}

export function ensureKatexLoaded() {
  if (typeof window !== "undefined" && typeof window.renderMathInElement === "function") {
    return Promise.resolve(window.renderMathInElement);
  }
  if (katexPromise) return katexPromise;

  katexPromise = (async () => {
    const cssTask = loadStylesheetOnce(KATEX_CSS_URL, "katex-css");
    await loadScriptOnce(KATEX_JS_URL, "katex-js");
    await Promise.all([cssTask, loadScriptOnce(KATEX_AUTORENDER_URL, "katex-auto-render-js")]);
    if (typeof window !== "undefined" && typeof window.renderMathInElement === "function") {
      return window.renderMathInElement;
    }
    katexPromise = null;
    return null;
  })().catch((err) => {
    katexPromise = null;
    console.warn("No se pudo cargar KaTeX:", err?.message || err);
    return null;
  });

  return katexPromise;
}

function runTaskSafely(fn, domTab) {
  try {
    fn();
  } catch (err) {
    console.error(`Error inicializando módulo de ${domTab}:`, err);
  }
}

function dispatchWindowEvent(eventName, detail) {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  try {
    window.dispatchEvent(new CustomEvent(eventName, { detail }));
  } catch {
    // entornos de test sin CustomEvent completo
  }
}

export function isChunkLoadError(err) {
  const msg = String(err?.message || err || "");
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk|preload error|unable to preload css/i.test(
    msg
  );
}

export function savePendingRecoveryRoute(tab, subtab = "") {
  if (!tab || typeof window === "undefined") return;
  try {
    window.sessionStorage?.setItem(
      PENDING_ROUTE_SESSION_KEY,
      JSON.stringify({
        tab: String(tab),
        subtab: String(subtab || ""),
        ts: Date.now()
      })
    );
  } catch {
    // ignorar si sessionStorage no está disponible
  }
}

export function consumePendingRecoveryRoute() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage?.getItem(PENDING_ROUTE_SESSION_KEY);
    if (!raw) return null;
    window.sessionStorage?.removeItem(PENDING_ROUTE_SESSION_KEY);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.tab) return null;
    const ts = Number(parsed.ts || 0);
    if (!Number.isFinite(ts) || Date.now() - ts > PENDING_ROUTE_TTL_MS) return null;
    return {
      tab: String(parsed.tab),
      subtab: typeof parsed.subtab === "string" ? parsed.subtab : ""
    };
  } catch {
    return null;
  }
}

function detectActiveSubtabId(domTab) {
  if (typeof document === "undefined" || domTab !== "geotecnia") return "";
  const activeBtn = document.querySelector(".subtab-geo-btn.active");
  return activeBtn?.id || "";
}

function tryGuardedChunkReload(domTab = "") {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (navigator.onLine === false) return false;
  try {
    const raw = window.sessionStorage?.getItem(CHUNK_RELOAD_SESSION_KEY);
    const lastTs = raw ? Number(raw) : 0;
    const now = Date.now();
    if (Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    if (domTab) {
      savePendingRecoveryRoute(domTab, detectActiveSubtabId(domTab));
    }
    try {
      window.HormigonWorkspace?.saveNow?.();
    } catch {
      // no bloquear recarga silenciosa
    }
    window.sessionStorage?.setItem(CHUNK_RELOAD_SESSION_KEY, String(now));
    if (typeof window.location?.reload === "function") {
      window.location.reload();
      return true;
    }
  } catch {
    // sin sessionStorage o reload bloqueado
  }
  return false;
}

function clearPendingRecovery(domTab) {
  const entry = pendingRecoveryTabs.get(domTab);
  if (entry?.timerId) {
    clearTimeout(entry.timerId);
  }
  pendingRecoveryTabs.delete(domTab);
}

function scheduleSilentBackgroundRetry(domTab) {
  if (typeof setTimeout !== "function") return;
  const existing = pendingRecoveryTabs.get(domTab);
  const attempts = existing ? existing.attempts : 0;
  if (attempts >= RETRY_DELAYS_MS.length) {
    pendingRecoveryTabs.set(domTab, { attempts, timerId: null });
    return;
  }
  if (existing?.timerId) {
    clearTimeout(existing.timerId);
  }
  const delay = RETRY_DELAYS_MS[attempts];
  const timerId = setTimeout(() => {
    const cur = pendingRecoveryTabs.get(domTab);
    if (!cur || loadedTabModules.has(domTab)) return;
    pendingRecoveryTabs.set(domTab, { attempts: attempts + 1, timerId: null });
    ensureTabLoadedAsync(domTab, { silentBackground: true });
  }, delay);
  pendingRecoveryTabs.set(domTab, { attempts: attempts + 1, timerId });
}

const TAB_DOM_TO_CONTAINER_ID = {
  "proyecto-obra": "tab-proyecto-obra",
  geotecnia: "tab-geotecnia",
  "laboratorio-aridos": "tab-laboratorio-aridos",
  "laboratorio-hormigon": "tab-laboratorio-hormigon",
  produccion: "tab-produccion",
  "optimizacion-ia": "tab-optimizacion-ia"
};

function runTasksWithSuppressedAutosave(tasks, domTab) {
  const exec = () => {
    for (const fn of tasks) {
      runTaskSafely(fn, domTab);
    }
  };
  if (typeof window !== "undefined" && typeof window.HormigonWorkspace?.runWithSuppressedAutosave === "function") {
    window.HormigonWorkspace.runWithSuppressedAutosave(exec);
  } else {
    exec();
  }
}

function rehydrateTabContainer(domTab) {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const containerId = TAB_DOM_TO_CONTAINER_ID[domTab];
  if (!containerId) return;
  const containerEl = document.getElementById(containerId);
  if (!containerEl) return;
  try {
    window.HormigonWorkspace?.rehydrateMountedContainer?.(containerEl, document);
  } catch (err) {
    console.warn(`Error re-hidratando pestaña ${domTab}:`, err?.message || err);
  }
}

export function registerTabInit(domTab, tasks) {
  if (!domTab) return;
  const list = Array.isArray(tasks) ? tasks : [tasks];
  const valid = list.filter((fn) => typeof fn === "function");
  if (valid.length === 0) return;

  if (initializedTabs.has(domTab)) {
    runTasksWithSuppressedAutosave(valid, domTab);
    rehydrateTabContainer(domTab);
    dispatchWindowEvent("hormigonia:tab-initialized", { tab: domTab });
    return;
  }

  const queue = pendingTabTasks.get(domTab) || [];
  queue.push(...valid);
  pendingTabTasks.set(domTab, queue);
}

/**
 * Ejecuta síncronamente todas las tareas pendientes de `domTab`.
 * NO marca como inicializada si la pestaña tiene un loader dinámico aún sin cargar.
 */
export function ensureTabInitialized(domTab) {
  if (!domTab) return false;
  const loaderPending = tabModuleLoaders.has(domTab) && !loadedTabModules.has(domTab);
  if (loaderPending) {
    return false;
  }
  const queue = pendingTabTasks.get(domTab);
  const hadPending = Boolean(queue && queue.length > 0);
  if (queue && queue.length > 0) {
    const snapshot = queue.splice(0, queue.length);
    pendingTabTasks.delete(domTab);
    initializedTabs.add(domTab);
    runTasksWithSuppressedAutosave(snapshot, domTab);
    rehydrateTabContainer(domTab);
    dispatchWindowEvent("hormigonia:tab-initialized", { tab: domTab });
    return true;
  }
  initializedTabs.add(domTab);
  return hadPending;
}

export function flushAllPendingInits() {
  if (warmupTimerId !== null) {
    clearTimeout(warmupTimerId);
    warmupTimerId = null;
  }
  if (warmupIdleId !== null && typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") {
    window.cancelIdleCallback(warmupIdleId);
    warmupIdleId = null;
  }
  warmupRunning = false;
  const keys = Array.from(pendingTabTasks.keys());
  let ranAny = false;
  for (const domTab of keys) {
    if (ensureTabInitialized(domTab)) ranAny = true;
  }
  return ranAny;
}

export function registerTabModuleLoader(domTab, loaderFn) {
  if (!domTab || typeof loaderFn !== "function") return;
  tabModuleLoaders.set(domTab, loaderFn);
}

/**
 * Carga de forma asíncrona (memoizada) el chunk de una pestaña con auto-recuperación silenciosa:
 * - Online: reintenta 1 vez silenciosamente; si el chunk fue rotado por un deploy nuevo,
 *   persiste la pestaña solicitada en sessionStorage y recarga limpiamente (cooldown 30 s).
 * - Offline (o cooldown activo): programa reintento exponencial + escucha evento `online`,
 *   sin mostrar ningún banner ni botón.
 */
export function ensureTabLoadedAsync(domTab, { silentBackground = false } = {}) {
  if (!domTab) return Promise.resolve(false);
  if (loadedTabModules.has(domTab)) {
    ensureTabInitialized(domTab);
    return Promise.resolve(true);
  }
  const existing = tabModulePromises.get(domTab);
  if (existing) return existing;

  const loader = tabModuleLoaders.get(domTab);
  if (!loader) {
    loadedTabModules.add(domTab);
    ensureTabInitialized(domTab);
    return Promise.resolve(true);
  }

  const p = Promise.resolve()
    .then(() => loader())
    .then(() => {
      const wasRecovering = pendingRecoveryTabs.has(domTab);
      loadedTabModules.add(domTab);
      onlineRetriedTabs.delete(domTab);
      clearPendingRecovery(domTab);
      ensureTabInitialized(domTab);
      if (wasRecovering) {
        dispatchWindowEvent("hormigonia:tab-recovered", { tab: domTab });
      }
      return true;
    })
    .catch(async (err) => {
      tabModulePromises.delete(domTab);
      const isOnline = typeof navigator === "undefined" || navigator.onLine !== false;

      if (isOnline && !silentBackground && !onlineRetriedTabs.has(domTab)) {
        onlineRetriedTabs.add(domTab);
        await new Promise((resolve) => setTimeout(resolve, 250));
        try {
          await loader();
          loadedTabModules.add(domTab);
          onlineRetriedTabs.delete(domTab);
          clearPendingRecovery(domTab);
          ensureTabInitialized(domTab);
          dispatchWindowEvent("hormigonia:tab-recovered", { tab: domTab });
          return true;
        } catch (retryErr) {
          if (isChunkLoadError(retryErr) && tryGuardedChunkReload(domTab)) {
            return false;
          }
          scheduleSilentBackgroundRetry(domTab);
          return false;
        }
      }

      if (isOnline && !silentBackground && isChunkLoadError(err) && tryGuardedChunkReload(domTab)) {
        return false;
      }

      scheduleSilentBackgroundRetry(domTab);
      return false;
    });

  tabModulePromises.set(domTab, p);
  return p;
}

export async function ensureAllTabModulesLoaded() {
  const keys = Array.from(tabModuleLoaders.keys());
  await Promise.all(keys.map((k) => ensureTabLoadedAsync(k)));
  flushAllPendingInits();
  return true;
}

function scheduleNextIdleStep(fn) {
  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    warmupIdleId = window.requestIdleCallback(
      () => {
        warmupIdleId = null;
        fn();
      },
      { timeout: 1200 }
    );
  } else {
    warmupTimerId = setTimeout(fn, 120);
  }
}

/**
 * Precarga silenciosa en idle (post-LCP): SOLO pre-descarga los chunks dinámicos (`import()`)
 * de a un módulo por ventana idle, sin ejecutar tareas ni validaciones de pestañas inactivas.
 * Al abrir la pestaña, `ensureTabLoadedAsync` inicializa instantáneamente el módulo ya cargado.
 */
export function scheduleBackgroundTabWarmup(delayMs = DEFAULT_IDLE_WARMUP_DELAY_MS) {
  if (warmupRunning || typeof setTimeout !== "function") return;
  if (tabModuleLoaders.size === 0) return;
  warmupRunning = true;

  const pendingModuleKeys = Array.from(
    new Set([...BACKGROUND_TAB_ORDER, ...Array.from(tabModuleLoaders.keys())])
  ).filter((k) => tabModuleLoaders.has(k) && !loadedTabModules.has(k));

  const step = () => {
    warmupTimerId = null;
    warmupIdleId = null;

    const nextModTab = pendingModuleKeys.shift();
    if (nextModTab) {
      if (loadedTabModules.has(nextModTab)) {
        scheduleNextIdleStep(step);
        return;
      }
      const loader = tabModuleLoaders.get(nextModTab);
      if (!loader) {
        scheduleNextIdleStep(step);
        return;
      }
      Promise.resolve()
        .then(() => loader())
        .then(() => {
          loadedTabModules.add(nextModTab);
        })
        .catch(() => {
          // Silencioso en warmup; si el usuario abre la pestaña actuará la auto-recuperación.
        })
        .finally(() => {
          scheduleNextIdleStep(step);
        });
      return;
    }

    warmupRunning = false;
  };

  const initialWait = Math.max(0, Number(delayMs) || 0);
  warmupTimerId = setTimeout(() => {
    scheduleNextIdleStep(step);
  }, initialWait);
}

export function isTabInitialized(domTab) {
  const modReady = !tabModuleLoaders.has(domTab) || loadedTabModules.has(domTab);
  return modReady && initializedTabs.has(domTab) && !pendingTabTasks.has(domTab);
}

export function resetLazyInitForTests() {
  if (warmupTimerId !== null) {
    clearTimeout(warmupTimerId);
    warmupTimerId = null;
  }
  if (warmupIdleId !== null && typeof window !== "undefined" && typeof window.cancelIdleCallback === "function") {
    window.cancelIdleCallback(warmupIdleId);
    warmupIdleId = null;
  }
  for (const entry of pendingRecoveryTabs.values()) {
    if (entry?.timerId) clearTimeout(entry.timerId);
  }
  pendingRecoveryTabs.clear();
  onlineRetriedTabs.clear();
  warmupRunning = false;
  leafletPromise = null;
  chartJsPromise = null;
  katexPromise = null;
  classicScriptPromises.clear();
  pendingTabTasks.clear();
  initializedTabs.clear();
  tabModuleLoaders.clear();
  tabModulePromises.clear();
  loadedTabModules.clear();
}

const api = {
  promoteAsyncStylesheets,
  ensureClassicScriptLoaded,
  ensureChartJsLoaded,
  ensureLeafletLoaded,
  ensureKatexLoaded,
  registerTabInit,
  registerTabModuleLoader,
  ensureTabInitialized,
  ensureTabLoadedAsync,
  ensureAllTabModulesLoaded,
  flushAllPendingInits,
  scheduleBackgroundTabWarmup,
  isTabInitialized,
  isChunkLoadError,
  savePendingRecoveryRoute,
  consumePendingRecoveryRoute
};

if (typeof window !== "undefined") {
  window.HormigonLazyInit = api;
  if (typeof window.addEventListener === "function") {
    window.addEventListener("vite:preloadError", (ev) => {
      const activeDomTab =
        typeof document !== "undefined"
          ? document.querySelector?.(".nav-tab.active")?.getAttribute?.("data-tab") || ""
          : "";
      if (tryGuardedChunkReload(activeDomTab)) {
        ev?.preventDefault?.();
      }
    });
    window.addEventListener("online", () => {
      const tabsToRetry = Array.from(pendingRecoveryTabs.keys());
      for (const tabName of tabsToRetry) {
        if (!loadedTabModules.has(tabName)) {
          ensureTabLoadedAsync(tabName, { silentBackground: true });
        } else {
          clearPendingRecovery(tabName);
        }
      }
    });
  }
}

if (typeof document !== "undefined") {
  promoteAsyncStylesheets(document);
}
