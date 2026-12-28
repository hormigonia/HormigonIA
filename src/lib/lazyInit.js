/**
 * Cargador diferido idempotente y planificador chunked por pestaña para HormigónIA.
 * - Promueve hojas de estilo asíncronas (`data-async-css="1"`) sin handlers inline (CSP-safe).
 * - Carga Leaflet (CSS + JS) y KaTeX (CSS + JS + auto-render) bajo demanda como promesas singleton.
 * - Registra tareas pequeñas de inicialización por pestaña y permite drenarlas:
 *     (a) síncronamente al cambiar de pestaña (`ensureTabInitialized`), imprimir o capturar workspace, o
 *     (b) de forma escalonada (1 tarea por macrotask) en segundo plano sin bloquear el hilo principal.
 *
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
  "laboratorio-aridos",
  "produccion",
  "optimizacion-ia",
  "geotecnia"
];

let leafletPromise = null;
let chartJsPromise = null;
let katexPromise = null;
const classicScriptPromises = new Map();
let warmupTimerId = null;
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

/**
 * Carga un script clásico local o externo una sola vez (promesa singleton idempotente).
 */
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

/**
 * Carga Chart.js bajo demanda (promesa singleton idempotente).
 */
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

/**
 * Carga Leaflet CSS + JS bajo demanda (promesa singleton idempotente).
 */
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

/**
 * Carga KaTeX CSS + JS + auto-render bajo demanda (promesa singleton idempotente).
 */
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

function dispatchTabInitialized(domTab) {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  try {
    window.dispatchEvent(
      new CustomEvent("hormigonia:tab-initialized", { detail: { tab: domTab } })
    );
  } catch {
    // entornos de test sin CustomEvent completo
  }
}

/**
 * Registra una o varias tareas de inicialización para una pestaña.
 * Si la pestaña ya fue drenada (`ensureTabInitialized`), ejecuta inmediatamente.
 */
export function registerTabInit(domTab, tasks) {
  if (!domTab) return;
  const list = Array.isArray(tasks) ? tasks : [tasks];
  const valid = list.filter((fn) => typeof fn === "function");
  if (valid.length === 0) return;

  if (initializedTabs.has(domTab)) {
    for (const fn of valid) runTaskSafely(fn, domTab);
    dispatchTabInitialized(domTab);
    return;
  }

  const queue = pendingTabTasks.get(domTab) || [];
  queue.push(...valid);
  pendingTabTasks.set(domTab, queue);
}

const CHUNK_RELOAD_SESSION_KEY = "hormigonia_chunk_reload_ts";
const CHUNK_RELOAD_COOLDOWN_MS = 30000;

export function isChunkLoadError(err) {
  const msg = String(err?.message || err || "");
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk|preload error|unable to preload css/i.test(
    msg
  );
}

function tryGuardedChunkReload() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (navigator.onLine === false) return false;
  try {
    const raw = window.sessionStorage?.getItem(CHUNK_RELOAD_SESSION_KEY);
    const lastTs = raw ? Number(raw) : 0;
    const now = Date.now();
    if (Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage?.setItem(CHUNK_RELOAD_SESSION_KEY, String(now));
    if (typeof window.location?.reload === "function") {
      window.location.reload();
      return true;
    }
  } catch {
    // Sin sessionStorage o reload bloqueado -> mostrar banner de recuperación
  }
  return false;
}

export function clearTabRecoveryBanner(domTab) {
  if (typeof document === "undefined" || !domTab) return;
  const tabEl = document.getElementById(`tab-${domTab}`);
  if (!tabEl) return;
  const existing = tabEl.querySelector(":scope > .tab-chunk-recovery-banner");
  if (existing && typeof existing.remove === "function") existing.remove();
}

function showTabRecoveryBanner(domTab, err) {
  if (typeof document === "undefined" || !domTab) return;
  const tabEl = document.getElementById(`tab-${domTab}`);
  if (!tabEl) return;

  let banner = tabEl.querySelector(":scope > .tab-chunk-recovery-banner");
  if (banner) return;

  const mk = (tag, attrs = {}, text = null) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
    if (text !== null) node.textContent = String(text);
    return node;
  };

  banner = mk("div", {
    class: "tab-chunk-recovery-banner",
    role: "alert",
    "data-recovery-tab": domTab
  });

  const title = mk(
    "strong",
    { class: "tab-chunk-recovery-title" },
    "No se pudo cargar este módulo"
  );
  const desc = mk(
    "p",
    { class: "tab-chunk-recovery-desc" },
    "Ocurrió un corte de conexión o una actualización reciente de la plataforma. Podés reintentar la carga o actualizar la aplicación."
  );

  const actions = mk("div", { class: "tab-chunk-recovery-actions" });
  const btnRetry = mk(
    "button",
    { type: "button", class: "btn btn-primary tab-chunk-recovery-btn" },
    "Reintentar carga"
  );
  btnRetry.addEventListener("click", () => {
    btnRetry.disabled = true;
    btnRetry.textContent = "Reintentando...";
    ensureTabLoadedAsync(domTab).then((ok) => {
      if (!ok) {
        btnRetry.disabled = false;
        btnRetry.textContent = "Reintentar carga";
      }
    });
  });

  const btnReload = mk(
    "button",
    { type: "button", class: "btn btn-secondary tab-chunk-recovery-btn" },
    "Actualizar aplicación"
  );
  btnReload.addEventListener("click", () => {
    if (typeof window !== "undefined" && typeof window.location?.reload === "function") {
      window.location.reload();
    }
  });

  actions.appendChild(btnRetry);
  actions.appendChild(btnReload);
  banner.appendChild(title);
  banner.appendChild(desc);
  if (err?.message) {
    banner.appendChild(
      mk("span", { class: "tab-chunk-recovery-detail" }, String(err.message).slice(0, 140))
    );
  }
  banner.appendChild(actions);

  if (typeof tabEl.prepend === "function") {
    tabEl.prepend(banner);
  } else if (typeof tabEl.insertBefore === "function") {
    tabEl.insertBefore(banner, tabEl.firstChild || null);
  } else if (typeof tabEl.appendChild === "function") {
    tabEl.appendChild(banner);
  }
}

/**
 * Ejecuta síncronamente todas las tareas pendientes de `domTab`.
 * NO marca como inicializada si la pestaña tiene un loader dinámico aún sin cargar.
 * Idempotente: si ya no quedan tareas pendientes, no repite trabajo.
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
    for (const fn of snapshot) {
      runTaskSafely(fn, domTab);
    }
    dispatchTabInitialized(domTab);
    return true;
  }
  initializedTabs.add(domTab);
  return hadPending;
}

/**
 * Drena síncronamente todas las pestañas registradas pendientes.
 */
export function flushAllPendingInits() {
  if (warmupTimerId !== null) {
    clearTimeout(warmupTimerId);
    warmupTimerId = null;
  }
  warmupRunning = false;
  const keys = Array.from(pendingTabTasks.keys());
  let ranAny = false;
  for (const domTab of keys) {
    if (ensureTabInitialized(domTab)) ranAny = true;
  }
  return ranAny;
}

/**
 * Registra un loader dinámico (`() => import(...)`) para el chunk de una pestaña.
 */
export function registerTabModuleLoader(domTab, loaderFn) {
  if (!domTab || typeof loaderFn !== "function") return;
  tabModuleLoaders.set(domTab, loaderFn);
}

/**
 * Carga de forma asíncrona (memoizada) el chunk de una pestaña y ejecuta sus tareas de init.
 */
export function ensureTabLoadedAsync(domTab) {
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
      loadedTabModules.add(domTab);
      clearTabRecoveryBanner(domTab);
      ensureTabInitialized(domTab);
      return true;
    })
    .catch((err) => {
      tabModulePromises.delete(domTab);
      console.error(`Error cargando chunk de pestaña ${domTab}:`, err);
      if (isChunkLoadError(err) && tryGuardedChunkReload()) {
        return false;
      }
      showTabRecoveryBanner(domTab, err);
      return false;
    });

  tabModulePromises.set(domTab, p);
  return p;
}

/**
 * Carga todos los chunks registrados de pestañas y drena todas sus tareas pendientes.
 */
export async function ensureAllTabModulesLoaded() {
  const keys = Array.from(tabModuleLoaders.keys());
  await Promise.all(keys.map((k) => ensureTabLoadedAsync(k)));
  flushAllPendingInits();
  return true;
}

/**
 * Ejecuta tareas de pestañas y chunks pendientes en segundo plano, 1 paso por macrotask
 * (`setTimeout(..., 0)`), evitando competir con FCP/LCP/TBT en cargas 4G.
 */
export function scheduleBackgroundTabWarmup(delayMs = 1200) {
  if (warmupRunning || typeof setTimeout !== "function") return;
  if (pendingTabTasks.size === 0 && tabModuleLoaders.size === 0) return;
  warmupRunning = true;

  const pendingModuleKeys = Array.from(
    new Set([...BACKGROUND_TAB_ORDER, ...Array.from(tabModuleLoaders.keys())])
  ).filter((k) => tabModuleLoaders.has(k) && !loadedTabModules.has(k));

  const pickNextTab = () => {
    for (const tab of BACKGROUND_TAB_ORDER) {
      const q = pendingTabTasks.get(tab);
      if (q && q.length > 0) return tab;
    }
    for (const [tab, q] of pendingTabTasks.entries()) {
      if (q && q.length > 0) return tab;
    }
    return null;
  };

  const step = () => {
    warmupTimerId = null;
    const domTab = pickNextTab();
    if (domTab) {
      const queue = pendingTabTasks.get(domTab);
      if (queue && queue.length > 0) {
        const task = queue.shift();
        runTaskSafely(task, domTab);
        if (queue.length === 0) {
          pendingTabTasks.delete(domTab);
          initializedTabs.add(domTab);
          dispatchTabInitialized(domTab);
        }
      } else {
        pendingTabTasks.delete(domTab);
        initializedTabs.add(domTab);
      }
      warmupTimerId = setTimeout(step, 30);
      return;
    }

    const nextModTab = pendingModuleKeys.shift();
    if (nextModTab) {
      if (loadedTabModules.has(nextModTab)) {
        warmupTimerId = setTimeout(step, 30);
        return;
      }
      const loader = tabModuleLoaders.get(nextModTab);
      if (!loader) {
        warmupTimerId = setTimeout(step, 30);
        return;
      }
      Promise.resolve()
        .then(() => loader())
        .then(() => {
          loadedTabModules.add(nextModTab);
        })
        .catch((err) => {
          console.error(`Error precargando chunk ${nextModTab}:`, err);
        })
        .finally(() => {
          warmupTimerId = setTimeout(step, 40);
        });
      return;
    }

    warmupRunning = false;
  };

  warmupTimerId = setTimeout(step, Math.max(0, Number(delayMs) || 0));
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
  clearTabRecoveryBanner
};

if (typeof window !== "undefined") {
  window.HormigonLazyInit = api;
  if (typeof window.addEventListener === "function") {
    window.addEventListener("vite:preloadError", (ev) => {
      if (tryGuardedChunkReload()) {
        ev?.preventDefault?.();
      }
    });
    window.addEventListener("online", () => {
      if (typeof document === "undefined") return;
      const activeTab = document.querySelector?.(".tab-content.active");
      const banner = activeTab?.querySelector?.(":scope > .tab-chunk-recovery-banner");
      const tabName = banner?.getAttribute?.("data-recovery-tab");
      if (tabName) {
        ensureTabLoadedAsync(tabName);
      }
    });
  }
}

if (typeof document !== "undefined") {
  promoteAsyncStylesheets(document);
}
