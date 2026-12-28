import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHUNK_RELOAD_SESSION_KEY,
  PENDING_ROUTE_SESSION_KEY,
  consumePendingRecoveryRoute,
  ensureAllTabModulesLoaded,
  ensureChartJsLoaded,
  ensureKatexLoaded,
  ensureLeafletLoaded,
  ensureTabInitialized,
  ensureTabLoadedAsync,
  flushAllPendingInits,
  isChunkLoadError,
  isTabInitialized,
  promoteAsyncStylesheets,
  registerTabInit,
  registerTabModuleLoader,
  resetLazyInitForTests,
  savePendingRecoveryRoute,
  scheduleBackgroundTabWarmup
} from "../src/lib/lazyInit.js";
import {
  flushPendingUxInit,
  resetUxAccessibilityForTests
} from "../src/lib/uxAccessibility.js";

describe("lazyInit & incremental UX initialization", () => {
  beforeEach(() => {
    resetLazyInitForTests();
    resetUxAccessibilityForTests();
  });

  it("registers and initializes tab tasks idempotently and emits hormigonia:tab-initialized", () => {
    const events = [];
    const origWindow = globalThis.window;
    globalThis.window = {
      dispatchEvent: (ev) => events.push(ev)
    };
    try {
      const fn1 = vi.fn();
      const fn2 = vi.fn();
      registerTabInit("geotecnia", [fn1, fn2]);
      expect(isTabInitialized("geotecnia")).toBe(false);

      expect(ensureTabInitialized("geotecnia")).toBe(true);
      expect(fn1).toHaveBeenCalledTimes(1);
      expect(fn2).toHaveBeenCalledTimes(1);
      expect(isTabInitialized("geotecnia")).toBe(true);
      expect(events).toHaveLength(1);
      expect(events[0].type).toBe("hormigonia:tab-initialized");
      expect(events[0].detail.tab).toBe("geotecnia");

      // Segunda llamada no debe repetir tareas
      expect(ensureTabInitialized("geotecnia")).toBe(false);
      expect(fn1).toHaveBeenCalledTimes(1);
      expect(fn2).toHaveBeenCalledTimes(1);

      // Registrar nueva tarea después de inicializar ejecuta inmediatamente
      const fn3 = vi.fn();
      registerTabInit("geotecnia", [fn3]);
      expect(fn3).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.window = origWindow;
    }
  });

  it("flushes all pending tabs synchronously via flushAllPendingInits", () => {
    const calls = [];
    registerTabInit("laboratorio-aridos", [() => calls.push("aridos")]);
    registerTabInit("produccion", [() => calls.push("prod-1"), () => calls.push("prod-2")]);
    registerTabInit("optimizacion-ia", [() => calls.push("opt")]);

    expect(flushAllPendingInits()).toBe(true);
    expect(calls).toEqual(["aridos", "prod-1", "prod-2", "opt"]);
    expect(flushAllPendingInits()).toBe(false);
  });

  it("returns singleton promises for ensureLeafletLoaded and resolves immediately if globals exist", async () => {
    const origWindow = globalThis.window;
    const origDocument = globalThis.document;
    const appended = [];

    const makeNode = (tag) => {
      const listeners = new Map();
      const attrs = new Map();
      return {
        tagName: tag.toUpperCase(),
        sheet: null,
        setAttribute: (k, v) => attrs.set(k, String(v)),
        getAttribute: (k) => attrs.get(k) ?? null,
        addEventListener: (name, fn) => listeners.set(name, fn),
        remove: () => {},
        _emit: (name) => listeners.get(name)?.()
      };
    };

    const head = {
      appendChild: (n) => {
        appended.push(n);
        return n;
      }
    };
    globalThis.window = {};
    globalThis.document = {
      head,
      createElement: makeNode,
      querySelector: () => null
    };

    try {
      const p1 = ensureLeafletLoaded();
      const p2 = ensureLeafletLoaded();
      expect(p1).toBe(p2);
      expect(appended).toHaveLength(2); // 1 css + 1 js

      globalThis.window.L = { map: () => ({}) };
      appended.forEach((n) => n._emit("load"));
      const L = await p1;
      expect(L).toBe(globalThis.window.L);

      // Si ya existe window.L resuelve inmediatamente sin inyectar más nodos
      const res = await ensureLeafletLoaded();
      expect(res).toBe(globalThis.window.L);
      expect(appended).toHaveLength(2);
    } finally {
      globalThis.window = origWindow;
      globalThis.document = origDocument;
    }
  });

  it("resolves ensureKatexLoaded immediately when renderMathInElement is already available", async () => {
    const origWindow = globalThis.window;
    const fakeRender = vi.fn();
    globalThis.window = { renderMathInElement: fakeRender };
    try {
      const fn = await ensureKatexLoaded();
      expect(fn).toBe(fakeRender);
    } finally {
      globalThis.window = origWindow;
    }
  });

  it("promotes async stylesheets without inline onload handlers", () => {
    const listeners = new Map();
    const linkLoaded = {
      media: "print",
      sheet: {},
      addEventListener: vi.fn()
    };
    const linkPending = {
      media: "print",
      sheet: null,
      addEventListener: (ev, fn) => listeners.set(ev, fn)
    };
    const fakeDoc = {
      querySelectorAll: (sel) => (sel === 'link[data-async-css="1"]' ? [linkLoaded, linkPending] : [])
    };

    expect(promoteAsyncStylesheets(fakeDoc)).toBe(2);
    expect(linkLoaded.media).toBe("all");
    expect(linkPending.media).toBe("print");
    listeners.get("load")();
    expect(linkPending.media).toBe("all");
  });

  it("loads dynamic tab module loaders idempotently and initializes tasks after resolution", async () => {
    const events = [];
    const origWindow = globalThis.window;
    globalThis.window = {
      dispatchEvent: (ev) => events.push(ev)
    };
    try {
      const calls = [];
      const loader = vi.fn(async () => {
        calls.push("chunk");
        registerTabInit("optimizacion-ia", [() => calls.push("mount")]);
      });
      registerTabModuleLoader("optimizacion-ia", loader);
      expect(isTabInitialized("optimizacion-ia")).toBe(false);

      const [r1, r2] = await Promise.all([
        ensureTabLoadedAsync("optimizacion-ia"),
        ensureTabLoadedAsync("optimizacion-ia")
      ]);
      expect(r1).toBe(true);
      expect(r2).toBe(true);
      expect(loader).toHaveBeenCalledTimes(1);
      expect(calls).toEqual(["chunk", "mount"]);
      expect(isTabInitialized("optimizacion-ia")).toBe(true);

      const loader2 = vi.fn(async () => {
        registerTabInit("produccion", [() => calls.push("prod-mount")]);
      });
      registerTabModuleLoader("produccion", loader2);
      await ensureAllTabModulesLoaded();
      expect(loader2).toHaveBeenCalledTimes(1);
      expect(calls).toContain("prod-mount");
    } finally {
      globalThis.window = origWindow;
    }
  });

  it("loads Chart.js via singleton promise and resolves immediately if window.Chart exists", async () => {
    const origWindow = globalThis.window;
    const origDocument = globalThis.document;
    const appended = [];

    const makeScript = () => {
      const listeners = new Map();
      const attrs = new Map();
      return {
        setAttribute: (k, v) => attrs.set(k, String(v)),
        getAttribute: (k) => attrs.get(k) ?? null,
        addEventListener: (name, fn) => listeners.set(name, fn),
        remove: () => {},
        _emit: (name) => listeners.get(name)?.()
      };
    };

    globalThis.window = {};
    globalThis.document = {
      head: { appendChild: (n) => (appended.push(n), n) },
      createElement: makeScript,
      querySelector: () => null
    };

    try {
      const p1 = ensureChartJsLoaded();
      const p2 = ensureChartJsLoaded();
      expect(p1).toBe(p2);
      expect(appended).toHaveLength(1);

      globalThis.window.Chart = function FakeChart() {};
      appended[0]._emit("load");
      expect(await p1).toBe(globalThis.window.Chart);
      expect(await ensureChartJsLoaded()).toBe(globalThis.window.Chart);
      expect(appended).toHaveLength(1);
    } finally {
      globalThis.window = origWindow;
      globalThis.document = origDocument;
    }
  });

  it("flushes pending UX accessibility scan on a specific root without altering id/name/data-*/type", () => {
    const origDocument = globalThis.document;
    const attrs = new Map([
      ["type", "text"],
      ["id", "inputHiddenTabField"],
      ["name", "hiddenField"],
      ["inputmode", "decimal"]
    ]);
    const inp = {
      tagName: "INPUT",
      id: "inputHiddenTabField",
      className: "",
      dataset: { normKey: "k1" },
      getAttribute: (k) => attrs.get(k) ?? null,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
      hasAttribute: (k) => attrs.has(k),
      matches: (s) => s.includes("input"),
      closest: () => null,
      previousElementSibling: null
    };
    const root = {
      matches: () => false,
      hasAttribute: () => false,
      querySelectorAll: (sel) => {
        if (sel === "input, select, textarea") return [inp];
        return [];
      }
    };
    globalThis.document = {
      querySelectorAll: () => []
    };

    try {
      flushPendingUxInit(root);
      expect(inp.getAttribute("id")).toBe("inputHiddenTabField");
      expect(inp.getAttribute("name")).toBe("hiddenField");
      expect(inp.getAttribute("type")).toBe("text");
      expect(inp.dataset.normKey).toBe("k1");
      expect(inp.getAttribute("autocomplete")).toBe("off");
      expect(inp.getAttribute("spellcheck")).toBe("false");
      expect(inp.getAttribute("aria-label")).toBeTruthy();
    } finally {
      globalThis.document = origDocument;
    }
  });

  it("does not mark tab initialized when its dynamic loader has not loaded yet", () => {
    registerTabModuleLoader("geotecnia", async () => {});
    expect(ensureTabInitialized("geotecnia")).toBe(false);
    expect(isTabInitialized("geotecnia")).toBe(false);
  });

  it("detects stale chunk / dynamic import errors across browsers", () => {
    expect(isChunkLoadError(new Error("Failed to fetch dynamically imported module: https://x/a.js"))).toBe(true);
    expect(isChunkLoadError(new Error("Importing a module script failed."))).toBe(true);
    expect(isChunkLoadError(new Error("error loading dynamically imported module"))).toBe(true);
    expect(isChunkLoadError(new Error("Loading chunk 42 failed"))).toBe(true);
    expect(isChunkLoadError(new Error("Random validation error"))).toBe(false);
  });

  it("saves and consumes pending recovery route with 60s TTL", () => {
    const origWindow = globalThis.window;
    const store = new Map();
    globalThis.window = {
      sessionStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k)
      }
    };
    try {
      savePendingRecoveryRoute("geotecnia", "btnSubtabSuelosFisicas");
      expect(consumePendingRecoveryRoute()).toEqual({
        tab: "geotecnia",
        subtab: "btnSubtabSuelosFisicas"
      });
      // Consumido una sola vez
      expect(consumePendingRecoveryRoute()).toBeNull();

      // Expirado (> 60s)
      store.set(
        PENDING_ROUTE_SESSION_KEY,
        JSON.stringify({ tab: "geotecnia", subtab: "", ts: Date.now() - 61000 })
      );
      expect(consumePendingRecoveryRoute()).toBeNull();
    } finally {
      globalThis.window = origWindow;
    }
  });

  it("retries silently once online and reloads once with cooldown on stale deploy chunk (zero DOM banners)", async () => {
    const origWindow = globalThis.window;
    const origDocument = globalThis.document;
    const origNavigator = globalThis.navigator;
    const store = new Map();
    const reloadSpy = vi.fn();
    const createElementSpy = vi.fn();

    globalThis.window = {
      dispatchEvent: () => {},
      location: { reload: reloadSpy },
      sessionStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k)
      }
    };
    globalThis.document = {
      createElement: createElementSpy,
      querySelector: () => null,
      getElementById: () => null
    };
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: true },
      configurable: true
    });

    try {
      const loader = vi.fn(async () => {
        throw new Error("Failed to fetch dynamically imported module: https://x/old.js");
      });
      registerTabModuleLoader("geotecnia", loader);

      const ok = await ensureTabLoadedAsync("geotecnia");
      expect(ok).toBe(false);
      expect(loader).toHaveBeenCalledTimes(2); // intento inicial + 1 reintento silencioso
      expect(reloadSpy).toHaveBeenCalledTimes(1);
      expect(createElementSpy).not.toHaveBeenCalled(); // Cero banners/botones
      expect(JSON.parse(store.get(PENDING_ROUTE_SESSION_KEY)).tab).toBe("geotecnia");
      expect(store.has(CHUNK_RELOAD_SESSION_KEY)).toBe(true);

      // Cooldown activo: segundo fallo NO vuelve a recargar en bucle
      const ok2 = await ensureTabLoadedAsync("geotecnia");
      expect(ok2).toBe(false);
      expect(reloadSpy).toHaveBeenCalledTimes(1);
      expect(createElementSpy).not.toHaveBeenCalled();
    } finally {
      globalThis.window = origWindow;
      globalThis.document = origDocument;
      Object.defineProperty(globalThis, "navigator", {
        value: origNavigator,
        configurable: true
      });
    }
  });

  it("recovers silently offline without creating banners or reloading", async () => {
    const origWindow = globalThis.window;
    const origDocument = globalThis.document;
    const origNavigator = globalThis.navigator;
    const createElementSpy = vi.fn();
    const reloadSpy = vi.fn();
    const events = [];

    globalThis.window = {
      dispatchEvent: (ev) => events.push(ev),
      location: { reload: reloadSpy }
    };
    globalThis.document = {
      createElement: createElementSpy,
      getElementById: () => null
    };
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      configurable: true
    });

    try {
      let shouldFail = true;
      const mounted = vi.fn();
      registerTabModuleLoader("geotecnia", async () => {
        if (shouldFail) throw new Error("Failed to fetch dynamically imported module");
        registerTabInit("geotecnia", [mounted]);
      });

      const ok1 = await ensureTabLoadedAsync("geotecnia");
      expect(ok1).toBe(false);
      expect(isTabInitialized("geotecnia")).toBe(false);
      expect(reloadSpy).not.toHaveBeenCalled();
      expect(createElementSpy).not.toHaveBeenCalled();

      shouldFail = false;
      const ok2 = await ensureTabLoadedAsync("geotecnia", { silentBackground: true });
      expect(ok2).toBe(true);
      expect(mounted).toHaveBeenCalledTimes(1);
      expect(isTabInitialized("geotecnia")).toBe(true);
      expect(events.some((e) => e.type === "hormigonia:tab-recovered" && e.detail.tab === "geotecnia")).toBe(true);
    } finally {
      globalThis.window = origWindow;
      globalThis.document = origDocument;
      Object.defineProperty(globalThis, "navigator", {
        value: origNavigator,
        configurable: true
      });
    }
  });

  it("scheduleBackgroundTabWarmup preloads dynamic module chunks without running pending tab init tasks", async () => {
    const loader = vi.fn(async () => {});
    const taskFn = vi.fn();

    registerTabModuleLoader("produccion", loader);
    registerTabInit("produccion", [taskFn]);

    scheduleBackgroundTabWarmup(0);
    await new Promise((resolve) => setTimeout(resolve, 260));

    expect(loader).toHaveBeenCalledTimes(1);
    expect(taskFn).not.toHaveBeenCalled();
    expect(isTabInitialized("produccion")).toBe(false);

    // Al abrir realmente la pestaña, el módulo ya está cargado y se inicializa instantáneamente
    const ok = await ensureTabLoadedAsync("produccion");
    expect(ok).toBe(true);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(taskFn).toHaveBeenCalledTimes(1);
    expect(isTabInitialized("produccion")).toBe(true);
  });
});
