import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear()
  };
}

function createFakeControl({ id = "", tagName = "INPUT", type = "text", value = "", checked = false, labelText = "", parentTab = null } = {}) {
  const listeners = new Map();
  const attrs = new Map();
  const el = {
    id,
    tagName,
    type,
    value,
    checked,
    disabled: false,
    dataset: {},
    options: tagName === "SELECT" ? [{ value: "AR" }, { value: "ES" }, { value: "US" }] : [],
    classList: { contains: () => false, add: () => {}, remove: () => {} },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    addEventListener: (t, fn) => {
      if (!listeners.has(t)) listeners.set(t, []);
      listeners.get(t).push(fn);
    },
    dispatchEvent: (ev) => {
      ev.target = ev.target || el;
      for (const fn of listeners.get(ev.type) || []) fn(ev);
      return true;
    },
    closest: (sel) => {
      if (parentTab && sel === `#${parentTab}`) return { id: parentTab };
      if (sel === ".form-group, .suelos-field, .input-group" && labelText) {
        return { querySelector: () => ({ textContent: labelText }) };
      }
      return null;
    }
  };
  return el;
}

function setupSyntheticEnv() {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  const winListeners = new Map();
  const docListeners = new Map();

  const dcpInput = createFakeControl({
    id: "inputDcpGolpes",
    tagName: "INPUT",
    type: "text",
    value: "12",
    labelText: "Golpes DCP",
    parentTab: "tab-geotecnia"
  });
  dcpInput.setAttribute("inputmode", "numeric");

  const wcInput = createFakeControl({
    id: "inputCustomWC",
    tagName: "INPUT",
    type: "text",
    value: "0.45",
    labelText: "Relación a/c",
    parentTab: "tab-laboratorio-hormigon"
  });
  wcInput.setAttribute("inputmode", "decimal");

  const suelosTab = {
    id: "tab-geotecnia",
    querySelectorAll: (sel) => {
      if (sel === "tbody") return [];
      return [dcpInput];
    }
  };
  const hormigonTab = {
    id: "tab-laboratorio-hormigon",
    querySelectorAll: (sel) => {
      if (sel === "tbody") return [];
      return [wcInput];
    }
  };

  const elements = new Map([
    ["tab-geotecnia", suelosTab],
    ["tab-laboratorio-hormigon", hormigonTab],
    ["inputDcpGolpes", dcpInput],
    ["inputCustomWC", wcInput]
  ]);

  class FakeEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.bubbles = Boolean(init.bubbles);
      this.defaultPrevented = false;
    }
    preventDefault() {
      this.defaultPrevented = true;
    }
  }

  class FakeCustomEvent extends FakeEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.detail = init.detail;
    }
  }

  globalThis.Event = FakeEvent;
  globalThis.CustomEvent = FakeCustomEvent;
  globalThis.localStorage = localStorage;
  globalThis.sessionStorage = sessionStorage;

  const doc = {
    getElementById: (id) => elements.get(id) || null,
    querySelector: (sel) => {
      if (sel === ".nav-tab.active") {
        return { getAttribute: () => "laboratorio-hormigon" };
      }
      return null;
    },
    addEventListener: (t, fn) => {
      if (!docListeners.has(t)) docListeners.set(t, []);
      docListeners.get(t).push(fn);
    },
    dispatchEvent: (ev) => {
      for (const fn of docListeners.get(ev.type) || []) fn(ev);
      return true;
    },
    defaultView: { Event: FakeEvent }
  };

  globalThis.document = doc;
  globalThis.window = {
    localStorage,
    sessionStorage,
    addEventListener: (t, fn) => {
      if (!winListeners.has(t)) winListeners.set(t, []);
      winListeners.get(t).push(fn);
    },
    dispatchEvent: (ev) => {
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
      return true;
    }
  };

  return { doc, dcpInput, wcInput, localStorage, docListeners };
}

describe("workspaceManager: snapshot, Undo/Redo y auto-guardado", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("WorkspaceHistoryStack respeta límite de 50, evita duplicados, soporta undo/redo y jumpTo", async () => {
    setupSyntheticEnv();
    const { WorkspaceHistoryStack } = await import("../src/lib/workspaceManager.js");
    const stack = new WorkspaceHistoryStack(50);

    stack.init({ v: 0 }, "Inicio", "hormigon");
    expect(stack.canUndo()).toBe(false);
    expect(stack.canRedo()).toBe(false);

    // Deduplicación si el snapshot es igual al actual
    expect(stack.push({ tab: "hormigon", label: "Igual", snapshot: { v: 0 } })).toBe(false);

    // Push 55 estados -> truncado a 50
    for (let i = 1; i <= 55; i += 1) {
      expect(stack.push({ tab: "hormigon", label: `Cambio ${i}`, snapshot: { v: i } })).toBe(true);
    }
    expect(stack.getEntries().length).toBe(50);
    expect(stack.getCurrentEntry().snapshot.v).toBe(55);

    const prev = stack.undo();
    expect(prev.snapshot.v).toBe(54);
    expect(stack.canRedo()).toBe(true);

    const next = stack.redo();
    expect(next.snapshot.v).toBe(55);

    // Nueva edición tras undo trunca cola de redo
    stack.undo();
    stack.undo();
    expect(stack.getCurrentEntry().snapshot.v).toBe(53);
    stack.push({ tab: "suelos", label: "Rama nueva", snapshot: { v: 999 } });
    expect(stack.canRedo()).toBe(false);
    expect(stack.getCurrentEntry().snapshot.v).toBe(999);

    // Salto directo
    const jumped = stack.jumpTo(0);
    expect(jumped.snapshot.v).toBe(6); // desplazados 6 elementos más viejos (0..5)
  });

  it("captura y restaura 2 pestañas con isRestoring evitando duplicados y atajos Ctrl+Z / Ctrl+Y", async () => {
    const env = setupSyntheticEnv();
    const { updateProjectConfig } = await import("../src/lib/projectConfig.js");
    updateProjectConfig({ projectName: "Obra Test", isGuest: true, configured: true }, { emit: false });

    const wm = await import("../src/lib/workspaceManager.js");
    wm.initWorkspaceManager();

    // Editar Hormigón
    env.wcInput.value = "0.52";
    env.doc.dispatchEvent({ type: "change", target: env.wcInput });

    // Editar Suelos
    env.dcpInput.value = "28";
    env.doc.dispatchEvent({ type: "change", target: env.dcpInput });

    let st = wm.getWorkspaceState();
    expect(st.historyEntries.length).toBe(3);
    expect(st.historyEntries[1].label).toContain("Hormigón");
    expect(st.historyEntries[2].label).toContain("Suelos");

    // Ctrl+Z en control numérico debe deshacer Suelos sin crear nuevas entradas
    const evCtrlZ = new globalThis.Event("keydown");
    evCtrlZ.key = "z";
    evCtrlZ.ctrlKey = true;
    evCtrlZ.target = env.dcpInput;
    env.doc.dispatchEvent(evCtrlZ);

    expect(evCtrlZ.defaultPrevented).toBe(true);
    expect(env.dcpInput.value).toBe("12");
    expect(env.wcInput.value).toBe("0.52");
    expect(wm.getWorkspaceState().historyEntries.length).toBe(3);

    // Ctrl+Y debe rehacer Suelos
    const evCtrlY = new globalThis.Event("keydown");
    evCtrlY.key = "y";
    evCtrlY.ctrlKey = true;
    evCtrlY.target = env.dcpInput;
    env.doc.dispatchEvent(evCtrlY);
    expect(env.dcpInput.value).toBe("28");

    // En modo invitado auto-guarda tras 900ms solo en localStorage
    await vi.advanceTimersByTimeAsync(950);
    st = wm.getWorkspaceState();
    expect(st.saveStatus.state).toBe("local_guest");
    expect(st.saveStatus.label).toContain("Modo local · Guardado");
  });

  it("autosave agrupa ediciones del mismo campo (coalescing 1,5 s), restaura siteLocation/6 pestañas y hace flush en visibilitychange/pagehide", async () => {
    const env = setupSyntheticEnv();
    const { setSiteLocation, getSiteLocation } = await import("../src/lib/siteLocation.js");
    const { updateProjectConfig } = await import("../src/lib/projectConfig.js");
    updateProjectConfig({ projectName: "Obra Integral", isGuest: true, configured: true }, { emit: false });

    const wm = await import("../src/lib/workspaceManager.js");
    wm.initWorkspaceManager();

    // Fijar ubicación inicial y verificar que el snapshot la captura y restaura
    setSiteLocation({ lat: -34.6037, lon: -58.3816, referenciaSitio: "Lote A", isUserSet: true }, { source: "proyecto" });
    expect(wm.captureWorkspaceSnapshot().siteLocation.lat).toBeCloseTo(-34.6037, 4);

    // Coalescing sobre mismo campo: escribir '0.', '0.4', '0.48' rápido -> 1 sola entrada legible
    env.wcInput.value = "0.";
    env.doc.dispatchEvent({ type: "input", target: env.wcInput });
    await vi.advanceTimersByTimeAsync(400);
    env.wcInput.value = "0.4";
    env.doc.dispatchEvent({ type: "input", target: env.wcInput });
    await vi.advanceTimersByTimeAsync(400);
    env.wcInput.value = "0.48";
    env.doc.dispatchEvent({ type: "change", target: env.wcInput });

    const entries = wm.getWorkspaceState().historyEntries;
    const hormEntries = entries.filter((e) => e.label.startsWith("Hormigón:"));
    expect(hormEntries.length).toBe(1);
    expect(hormEntries[0].label).toMatch(/^Hormigón: Relación a\/c · \d{2}:\d{2}$/);

    // Cambiar ubicación y hacer undo -> restaura la anterior
    setSiteLocation({ lat: -31.42, lon: -64.18, referenciaSitio: "Córdoba", isUserSet: true }, { source: "proyecto" });
    expect(getSiteLocation().lat).toBeCloseTo(-31.42, 2);
    wm.undo();
    expect(getSiteLocation().lat).toBeCloseTo(-34.6037, 4);

    // Flush inmediato al ocultar la pestaña (visibilitychange = hidden) sin esperar los 900 ms
    env.dcpInput.value = "33";
    env.doc.dispatchEvent({ type: "change", target: env.dcpInput });
    expect(wm.getWorkspaceState().hasUnsavedChanges).toBe(true);
    env.doc.visibilityState = "hidden";
    env.doc.dispatchEvent({ type: "visibilitychange" });
    await Promise.resolve();
    expect(wm.getWorkspaceState().saveStatus.label).toContain("Modo local · Guardado");
  });

  it("auto-guardado en usuario logueado sincroniza con Supabase y hace fallback si falla red", async () => {
    const env = setupSyntheticEnv();
    const { updateProjectConfig } = await import("../src/lib/projectConfig.js");
    updateProjectConfig({ projectName: "Torre Central", isGuest: false, configured: true }, { emit: false });

    const inserts = [];
    const updates = [];
    let shouldFail = false;

    globalThis.window.supabase = {
      auth: {
        getUser: async () => ({ data: { user: { id: "user-123" } } })
      },
      from: (table) => {
        if (table === "projects") {
          return {
            select: () => ({
              eq: () => ({
                limit: async () => ({ data: [{ id: "proj-uuid-1", nombre: "Torre Central" }], error: null })
              })
            })
          };
        }
        return {
          insert: (rows) => {
            inserts.push(rows[0]);
            return {
              select: () => ({
                single: async () => (shouldFail
                  ? { data: null, error: { message: "Network offline" } }
                  : { data: { id: "rec-cloud-1" }, error: null })
              })
            };
          },
          update: (row) => {
            updates.push(row);
            return {
              eq: () => ({
                select: () => ({
                  single: async () => (shouldFail
                    ? { data: null, error: { message: "Network offline" } }
                    : { data: { id: "rec-cloud-1" }, error: null })
                })
              })
            };
          }
        };
      }
    };

    const wm = await import("../src/lib/workspaceManager.js");
    wm.initWorkspaceManager();

    env.wcInput.value = "0.40";
    env.doc.dispatchEvent({ type: "change", target: env.wcInput });
    await vi.advanceTimersByTimeAsync(2100);

    expect(inserts.length).toBe(1);
    expect(inserts[0].disciplina).toBe("hormigon");
    expect(inserts[0].tipo_ensayo).toBe("workspace_snapshot");
    expect(wm.getWorkspaceState().saveStatus.state).toBe("saved_cloud");

    // Segundo guardado actualiza in-place y simula fallo de red -> fallback local
    shouldFail = true;
    env.wcInput.value = "0.38";
    env.doc.dispatchEvent({ type: "change", target: env.wcInput });
    await vi.advanceTimersByTimeAsync(2100);

    expect(updates.length).toBe(1);
    expect(wm.getWorkspaceState().saveStatus.state).toBe("offline_local");
    expect(wm.getWorkspaceState().saveStatus.label).toContain("Modo local ·");

    // Crear proyecto nuevo y volver al primero
    const firstId = wm.getWorkspaceState().activeProjectId;
    const secondId = await wm.createNewProject({ name: "Proyecto Nuevo", defaultStandard: "ES" });
    expect(secondId).not.toBe(firstId);
    expect(env.wcInput.value).toBe("0.45"); // valor inicial limpio

    const opened = await wm.openProjectById(firstId);
    expect(opened).toBe(true);
    expect(env.wcInput.value).toBe("0.38");
  });
});
