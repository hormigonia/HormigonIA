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

  it("regresión crítica: preserva campos de Estudio de Suelos no montado, re-hidrata maestros→hijos vía lazyInit y protege snapshot local frente a nube vieja", async () => {
    const sharedStorage = createMemoryStorage();
    const sharedSession = createMemoryStorage();

    function buildSessionDom({ mountSuelos = false, defaultSuelosValues = {} } = {}) {
      const elements = new Map();
      const docListeners = new Map();
      const winListeners = new Map();
      const suelosControls = [];

      const projectNameInput = createFakeControl({
        id: "inputProyectoNombre",
        tagName: "INPUT",
        type: "text",
        value: "Obra Inicial",
        labelText: "Nombre del proyecto",
        parentTab: "tab-proyecto-obra"
      });
      elements.set("inputProyectoNombre", projectNameInput);

      const proyectoTab = {
        id: "tab-proyecto-obra",
        querySelectorAll: (sel) => (sel === "tbody" ? [] : [projectNameInput])
      };
      elements.set("tab-proyecto-obra", proyectoTab);

      const attachSuelosControls = () => {
        suelosControls.length = 0;
        const specs = [
          { id: "cirsoc401TipoZapata", tagName: "SELECT", value: defaultSuelosValues.tipo ?? "corrida", options: [{ value: "corrida" }, { value: "platea" }, { value: "pilotin" }] },
          { id: "cirsoc401B", tagName: "INPUT", type: "text", value: defaultSuelosValues.b ?? "2,0" },
          { id: "cirsoc401L", tagName: "INPUT", type: "text", value: defaultSuelosValues.l ?? "3,0" },
          { id: "cirsoc401Df", tagName: "INPUT", type: "text", value: defaultSuelosValues.df ?? "1,5" },
          { id: "cirsoc401Cohesion", tagName: "INPUT", type: "text", value: defaultSuelosValues.c ?? "15,0" },
          { id: "cirsoc401Phi", tagName: "INPUT", type: "text", value: defaultSuelosValues.phi ?? "30,0" }
        ];
        for (const sp of specs) {
          const ctrl = createFakeControl({ ...sp, parentTab: "tab-geotecnia" });
          if (sp.options) ctrl.options = sp.options;
          suelosControls.push(ctrl);
          elements.set(sp.id, ctrl);
        }
      };

      if (mountSuelos) attachSuelosControls();

      const suelosTab = {
        id: "tab-geotecnia",
        querySelectorAll: (sel) => (sel === "tbody" ? [] : suelosControls)
      };
      elements.set("tab-geotecnia", suelosTab);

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
      globalThis.localStorage = sharedStorage;
      globalThis.sessionStorage = sharedSession;
      globalThis.document = {
        getElementById: (id) => elements.get(id) || null,
        querySelector: (sel) => (sel === ".nav-tab.active" ? { getAttribute: () => "proyecto-obra" } : null),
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
      globalThis.window = {
        localStorage: sharedStorage,
        sessionStorage: sharedSession,
        addEventListener: (t, fn) => {
          if (!winListeners.has(t)) winListeners.set(t, []);
          winListeners.get(t).push(fn);
        },
        dispatchEvent: (ev) => {
          for (const fn of winListeners.get(ev.type) || []) fn(ev);
          return true;
        }
      };

      return { elements, attachSuelosControls, projectNameInput };
    }

    // (1) Arrancar en Proyecto y Obra sin montar Estudio de Suelos
    const dom1 = buildSessionDom({ mountSuelos: false });
    const pc1 = await import("../src/lib/projectConfig.js");
    pc1.updateProjectConfig({ projectName: "Obra Test", isGuest: true, configured: true }, { emit: false });
    const wm1 = await import("../src/lib/workspaceManager.js");
    const lazy1 = await import("../src/lib/lazyInit.js");
    wm1.initWorkspaceManager();

    // (2) Montar Estudio de Suelos, editar a Platea con B=8,5 L=12,0 Df=2,4 c=35,0 phi=22,0 y esperar autosave
    dom1.attachSuelosControls();
    const tipo = dom1.elements.get("cirsoc401TipoZapata");
    const b = dom1.elements.get("cirsoc401B");
    const l = dom1.elements.get("cirsoc401L");
    const df = dom1.elements.get("cirsoc401Df");
    const coh = dom1.elements.get("cirsoc401Cohesion");
    const phi = dom1.elements.get("cirsoc401Phi");
    tipo.value = "platea";
    globalThis.document.dispatchEvent({ type: "change", target: tipo });
    b.value = "8,5";
    globalThis.document.dispatchEvent({ type: "change", target: b });
    l.value = "12,0";
    globalThis.document.dispatchEvent({ type: "change", target: l });
    df.value = "2,4";
    globalThis.document.dispatchEvent({ type: "change", target: df });
    coh.value = "35,0";
    globalThis.document.dispatchEvent({ type: "change", target: coh });
    phi.value = "22,0";
    globalThis.document.dispatchEvent({ type: "change", target: phi });
    await vi.advanceTimersByTimeAsync(1000);
    lazy1.resetLazyInitForTests();

    // (3) Simular recarga completa desde cero en Proyecto y Obra (Suelos desmontado) y disparar otro autosave
    vi.resetModules();
    const dom2 = buildSessionDom({ mountSuelos: false });
    const pc2 = await import("../src/lib/projectConfig.js");
    pc2.updateProjectConfig({ projectName: "Obra Test", isGuest: true, configured: true }, { emit: false });
    const wm2 = await import("../src/lib/workspaceManager.js");
    const lazy2 = await import("../src/lib/lazyInit.js");
    wm2.initWorkspaceManager();

    dom2.projectNameInput.value = "Obra Editada Recarga";
    globalThis.document.dispatchEvent({ type: "change", target: dom2.projectNameInput });
    await vi.advanceTimersByTimeAsync(1000);

    // Verificar en localStorage que tabs.suelos.fields NO se perdió
    const storedAfterReload = JSON.parse(sharedStorage.getItem(wm2.WORKSPACES_STORAGE_KEY));
    const savedSuelos = storedAfterReload.projects[storedAfterReload.activeProjectId].snapshot.tabs.suelos.fields;
    expect(savedSuelos.cirsoc401TipoZapata.value).toBe("platea");
    expect(savedSuelos.cirsoc401B.value).toBe("8,5");
    expect(savedSuelos.cirsoc401L.value).toBe("12,0");
    expect(savedSuelos.cirsoc401Df.value).toBe("2,4");

    // (4) Recién ahora montar Estudio de Suelos vía lazyInit con valores por defecto (corrida / 2,0 / 1,5)
    lazy2.registerTabInit("geotecnia", () => {
      dom2.attachSuelosControls();
    });
    lazy2.ensureTabInitialized("geotecnia");

    expect(dom2.elements.get("cirsoc401TipoZapata").value).toBe("platea");
    expect(dom2.elements.get("cirsoc401B").value).toBe("8,5");
    expect(dom2.elements.get("cirsoc401L").value).toBe("12,0");
    expect(dom2.elements.get("cirsoc401Df").value).toBe("2,4");
    expect(dom2.elements.get("cirsoc401Cohesion").value).toBe("35,0");
    expect(dom2.elements.get("cirsoc401Phi").value).toBe("22,0");

    // (5) Protección contra sobreescritura desde nube más vieja o igual
    expect(
      wm2.shouldPreferCloudEntry({ updatedAt: "2026-12-29T16:40:00.000Z" }, "2026-12-29T16:39:00.000Z")
    ).toBe(false);
    expect(
      wm2.shouldPreferCloudEntry({ updatedAt: "2026-12-29T16:40:00.000Z" }, "2026-12-29T16:40:00.000Z")
    ).toBe(false);
    expect(
      wm2.shouldPreferCloudEntry({ updatedAt: "2026-12-29T16:40:00.000Z" }, "2026-12-29T16:41:00.000Z")
    ).toBe(true);
    expect(wm2.shouldPreferCloudEntry(null, "2026-12-29T16:41:00.000Z")).toBe(true);
  });
});
