import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  consultarPrediagnosticoRegional: vi.fn(),
  consultarTrayectoPlanta: vi.fn()
}));

vi.mock("../src/lib/suelosApi.js", () => apiMocks);
vi.mock("../src/components/common/workspaceModals.js", () => ({
  openNewProjectModal: vi.fn(),
  openProjectsListModal: vi.fn()
}));
vi.mock("../src/components/common/projectContextBar.js", () => ({
  syncWorkspaceControlsPlacement: vi.fn()
}));

function createFakeDom() {
  const byId = new Map();
  const winListeners = new Map();

  class FakeClassList {
    constructor(node) {
      this._node = node;
    }
    _parts() {
      return String(this._node.className || "").split(/\s+/).filter(Boolean);
    }
    contains(cls) {
      return this._parts().includes(cls);
    }
    add(cls) {
      const p = new Set(this._parts());
      p.add(cls);
      this._node.className = Array.from(p).join(" ");
    }
    remove(cls) {
      const p = this._parts().filter((x) => x !== cls);
      this._node.className = p.join(" ");
    }
    toggle(cls, force) {
      const has = this.contains(cls);
      const next = force === undefined ? !has : Boolean(force);
      if (next) this.add(cls);
      else this.remove(cls);
      return next;
    }
  }

  class FakeNode {
    constructor(nodeType, tagName = "") {
      this.nodeType = nodeType;
      this.tagName = String(tagName || "").toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.attrs = {};
      this.dataset = {};
      this.style = {};
      this._className = "";
      this._textContent = "";
      this._id = "";
      this.value = "";
      this.type = "";
      this.title = "";
      this.checked = false;
      this.disabled = false;
      this.offsetWidth = 600;
      this.offsetHeight = 280;
      this._listeners = new Map();
      this.classList = new FakeClassList(this);
    }
    get id() {
      return this._id;
    }
    set id(val) {
      if (this._id && byId.get(this._id) === this) byId.delete(this._id);
      this._id = String(val || "");
      if (this._id) byId.set(this._id, this);
    }
    get className() {
      return this._className;
    }
    set className(val) {
      this._className = String(val || "");
    }
    get firstChild() {
      return this.children[0] || null;
    }
    get textContent() {
      if (this.children.length === 0) return this._textContent;
      return this._textContent + this.children.map((c) => c.textContent).join("");
    }
    set textContent(val) {
      this.children = [];
      this._textContent = String(val ?? "");
    }
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === "id") this.id = v;
      if (k === "class") this.className = v;
      if (k === "type") this.type = String(v);
      if (k === "title") this.title = String(v);
    }
    getAttribute(k) {
      if (k === "id") return this.id || null;
      if (k === "class") return this.className || null;
      if (k === "type") return this.type || null;
      return this.attrs[k] ?? null;
    }
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, []);
      this._listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this._listeners.get(type) || [];
      this._listeners.set(type, list.filter((x) => x !== fn));
    }
    dispatchEvent(ev) {
      const event = typeof ev === "string" ? { type: ev, preventDefault() {} } : ev;
      if (!event.preventDefault) event.preventDefault = () => {};
      const list = this._listeners.get(event.type) || [];
      for (const fn of list) fn.call(this, event);
      return true;
    }
    click() {
      if (this.disabled) return;
      this.dispatchEvent({ type: "click", preventDefault() {} });
    }
    querySelectorAllByClass(cls, acc = []) {
      if (this.classList.contains(cls)) acc.push(this);
      for (const ch of this.children) {
        if (ch instanceof FakeNode) ch.querySelectorAllByClass(cls, acc);
      }
      return acc;
    }
  }

  class FakeLocalStorage {
    constructor() {
      this.store = new Map();
    }
    getItem(k) {
      return this.store.has(k) ? this.store.get(k) : null;
    }
    setItem(k, v) {
      this.store.set(k, String(v));
    }
    removeItem(k) {
      this.store.delete(k);
    }
    clear() {
      this.store.clear();
    }
  }

  const localStorage = new FakeLocalStorage();
  const proyectoRoot = new FakeNode(1, "div");
  proyectoRoot.id = "proyectoObraMount";
  const suelosPrediagRoot = new FakeNode(1, "div");
  suelosPrediagRoot.id = "suelosPrediagnosticoMount";

  const fakeDoc = {
    readyState: "complete",
    activeElement: null,
    createElement: (tag) => new FakeNode(1, tag),
    createTextNode: (txt) => {
      const n = new FakeNode(3);
      n._textContent = String(txt ?? "");
      return n;
    },
    getElementById: (id) => byId.get(id) || null,
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {}
  };

  const mapInstances = [];
  const fakeL = {
    map(container) {
      const listeners = new Map();
      const inst = {
        container,
        removed: false,
        view: null,
        setView(center, zoom) {
          this.view = { center, zoom };
          return this;
        },
        on(type, fn) {
          listeners.set(type, fn);
          return this;
        },
        emit(type, payload) {
          const fn = listeners.get(type);
          if (fn) fn(payload);
        },
        removeLayer() {
          return this;
        },
        invalidateSize() {},
        fitBounds() {},
        remove() {
          this.removed = true;
        }
      };
      mapInstances.push(inst);
      return inst;
    },
    tileLayer() {
      return { addTo: () => ({}) };
    },
    control: {
      layers() {
        return { addTo: () => ({}) };
      }
    },
    divIcon(opts) {
      return opts;
    },
    marker(latlng) {
      let pos = { lat: latlng[0], lng: latlng[1] };
      const m = {
        addTo: () => m,
        setLatLng(ll) {
          pos = { lat: ll[0], lng: ll[1] };
          return m;
        },
        getLatLng: () => pos,
        bindTooltip: () => m,
        getElement: () => null,
        on: () => m
      };
      return m;
    },
    circleMarker(latlng) {
      let pos = { lat: latlng[0], lng: latlng[1] };
      const m = {
        addTo: () => m,
        setLatLng(ll) {
          pos = { lat: ll[0], lng: ll[1] };
          return m;
        },
        getLatLng: () => pos,
        bindTooltip: () => m
      };
      return m;
    },
    polyline(geom) {
      const p = {
        geom,
        addTo: () => p,
        setLatLngs(g) {
          p.geom = g;
          return p;
        },
        setStyle: () => p,
        getBounds: () => ({})
      };
      return p;
    }
  };

  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const fakeWin = {
    localStorage,
    L: fakeL,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type) || [];
      winListeners.set(type, list.filter((x) => x !== fn));
    },
    dispatchEvent(ev) {
      const list = winListeners.get(ev.type) || [];
      for (const fn of list) fn(ev);
      return true;
    },
    HormigonLazyInit: {
      ensureLeafletLoaded: () => Promise.resolve(fakeL)
    }
  };

  return {
    proyectoRoot,
    suelosPrediagRoot,
    byId,
    localStorage,
    fakeDoc,
    fakeWin,
    FakeNode,
    FakeCustomEvent,
    mapInstances
  };
}

describe("Proyecto y Obra (ancho completo, Compartir ubicación) y Pre-diagnóstico en Estudio de Suelos", () => {
  let env;
  let origWindow;
  let origDocument;
  let origNode;
  let origCustomEvent;
  let origFetch;
  let origShareDescriptor;
  let origClipboardDescriptor;
  let handle;
  let suelosPrediagHandle;

  beforeEach(async () => {
    vi.useFakeTimers();
    apiMocks.consultarPrediagnosticoRegional.mockReset();
    apiMocks.consultarTrayectoPlanta.mockReset();

    apiMocks.consultarTrayectoPlanta.mockResolvedValue({
      ok: true,
      data: {
        distanceKm: 12.4,
        roundTripKm: 24.8,
        durationMin: 26,
        gwpA4KgCo2M3: 4.12,
        mixerCapacityM3: 8.0,
        method: "osrm",
        geometry: [[-34.6037, -58.3816], [-34.65, -58.42]],
        transitAlertLevel: "ok"
      },
      warnings: []
    });

    apiMocks.consultarPrediagnosticoRegional.mockResolvedValue({
      ok: true,
      data: {
        topografia_ok: true,
        hidrografia_ok: true,
        climatologia_ok: true,
        soilgrids_ok: false,
        macrostrat_ok: true,
        duracion_ms: 400,
        topografia: {
          cotaMsnm: 22.5,
          pendientePct: 1.4,
          rumboEscurrimiento: "Hacia el Este (E)",
          tpiM: 2.1,
          categoriaTpi: "alta",
          clasificacionTpi: "Lomada / Zona alta (buen drenaje)"
        },
        hidrografia: {
          radioM: 1000,
          cantidad: 1,
          hayAguaCercana: true,
          elementos: [{ tipo: "Arroyo", nombre: "Arroyo Piedras", distanciaM: 420, deltaHM: 4.5 }]
        },
        climatologia: {
          periodoAnios: 10,
          lluviaMediaAnualMm: 1080,
          mesesMasLluviosos: "Mar, Oct",
          mesesMasSecos: "Jun, Jul",
          tormentaMax24hMm: 112.4,
          direccionVientoPredominante: "Sureste (SE)",
          rafagaMaxKmh: 84.2,
          diasHeladaAnual: 2.4,
          diasCalorExtremoAnual: 19.6
        },
        napaFreatica: {
          nivel: "Moderada",
          etiqueta: "Moderada probabilidad de napa somera en excavación",
          factores: ["Desnivel moderado respecto del agua (Δh = 4,5 m)"],
          avisoVerificacion: "Verificar obligatoriamente con sondeo o freatímetro in situ."
        },
        macrostrat: {
          unidad: "Silicoclástico del Cuaternario",
          edad: "Cuaternario (2,6–0,0 Ma)",
          litologia: "Silicoclástico"
        },
        alertasCampana: [],
        avisoObligatorio: "Aviso orientativo"
      },
      warnings: []
    });

    env = createFakeDom();
    origWindow = globalThis.window;
    origDocument = globalThis.document;
    origNode = globalThis.Node;
    origCustomEvent = globalThis.CustomEvent;
    origFetch = globalThis.fetch;
    origShareDescriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, "share");
    origClipboardDescriptor = Object.getOwnPropertyDescriptor(globalThis.navigator, "clipboard");

    globalThis.window = env.fakeWin;
    globalThis.document = env.fakeDoc;
    globalThis.Node = env.FakeNode;
    globalThis.CustomEvent = env.FakeCustomEvent;
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });

    const { mountProyectoObraPanel } = await import("../src/components/proyecto/proyectoObraPanel.js");
    const { mountSuelosPrediagnosticoCard } = await import("../src/components/suelos/suelosRegionalPanel.js");
    handle = mountProyectoObraPanel(env.proyectoRoot);
    suelosPrediagHandle = mountSuelosPrediagnosticoCard(env.suelosPrediagRoot);
  });

  afterEach(() => {
    handle?.destroy();
    handle = null;
    suelosPrediagHandle?.destroy();
    suelosPrediagHandle = null;
    vi.useRealTimers();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.Node = origNode;
    globalThis.CustomEvent = origCustomEvent;
    globalThis.fetch = origFetch;
    if (origShareDescriptor) {
      Object.defineProperty(globalThis.navigator, "share", origShareDescriptor);
    } else {
      delete globalThis.navigator.share;
    }
    if (origClipboardDescriptor) {
      Object.defineProperty(globalThis.navigator, "clipboard", origClipboardDescriptor);
    } else {
      delete globalThis.navigator.clipboard;
    }
  });

  it("apila las 3 tarjetas a ancho completo en el orden correcto sin #proyectoRegionalSection en Proyecto y Obra", () => {
    const rootGrid = env.fakeDoc.getElementById("proyectoObraRoot");
    expect(rootGrid.className).toBe("proyecto-layout");
    expect(rootGrid.children.map((c) => c.id)).toEqual([
      "proyectoConfigSection",
      "proyectoUbicacionSection",
      "proyectoOrigenSection"
    ]);
    expect(env.fakeDoc.getElementById("proyectoTopGrid")).toBeNull();
    expect(env.fakeDoc.getElementById("btnProyectoApplyCoords")).toBeNull();
    expect(env.fakeDoc.getElementById("btnProyectoCalcRoute")).toBeNull();
    expect(env.proyectoRoot.querySelectorAllByClass("map-click-mode-bar")).toHaveLength(0);

    // Las coordenadas existen solo como inputs hidden
    expect(env.fakeDoc.getElementById("inputProyectoSiteCoords").getAttribute("type")).toBe("hidden");
    expect(env.fakeDoc.getElementById("inputProyectoPlantCoords").getAttribute("type")).toBe("hidden");

    // Pre-diagnóstico Regional vive ahora dentro de suelosPrediagnosticoMount
    expect(env.suelosPrediagRoot.children[0].id).toBe("proyectoRegionalSection");
  });

  it("centra #proyectoPlantMap en la Obra (zoom 12) cuando aún no hay planta y recalcula A4 tras 500 ms", async () => {
    const { setSiteLocation, setPlantLocation } = await import("../src/lib/siteLocation.js");
    setSiteLocation({ lat: -34.6037, lon: -58.3816, isUserSet: true }, { source: "externo" });

    // Al tocar el mapa de planta sin planta fijada, se centra en la zona de la Obra con zoom 12
    const plantMapEl = env.fakeDoc.getElementById("proyectoPlantMap");
    plantMapEl.dispatchEvent("pointerdown");
    await Promise.resolve();

    const plantInst = env.mapInstances.find((m) => m.container === plantMapEl);
    expect(plantInst).toBeTruthy();
    expect(plantInst.view.zoom).toBe(12);
    expect(plantInst.view.center[0]).toBeCloseTo(-34.6037, 4);
    expect(plantInst.view.center[1]).toBeCloseTo(-58.3816, 4);

    // Fijar planta externa -> recálculo automático A4 tras 500 ms
    setPlantLocation({ lat: -34.65, lon: -58.42, label: "Planta Sur" }, { source: "externo" });
    await vi.advanceTimersByTimeAsync(499);
    expect(apiMocks.consultarTrayectoPlanta).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2);
    expect(apiMocks.consultarTrayectoPlanta).toHaveBeenCalledTimes(1);

    // Cambiar capacidad del mixer también dispara recálculo automático tras 500 ms
    const mixerInput = env.fakeDoc.getElementById("inputProyectoMixerCap");
    mixerInput.value = "10,0";
    mixerInput.dispatchEvent("input");
    await vi.advanceTimersByTimeAsync(505);
    expect(apiMocks.consultarTrayectoPlanta).toHaveBeenCalledTimes(2);
    expect(apiMocks.consultarTrayectoPlanta.mock.calls[1][0].mixerCapacityM3).toBe(10);

    // Activar elaboración in situ destruye la instancia de mapa de planta
    const chkInSitu = env.fakeDoc.getElementById("chkProyectoInSitu");
    chkInSitu.checked = true;
    chkInSitu.dispatchEvent("change");
    expect(plantInst.removed).toBe(true);
  });

  it("gestiona #btnShareSiteLocation y #btnSharePlantLocation (disabled sin coords, navigator.share y fallback clipboard)", async () => {
    const { setSiteLocation, setPlantLocation } = await import("../src/lib/siteLocation.js");
    const btnShareSite = env.fakeDoc.getElementById("btnShareSiteLocation");
    const btnSharePlant = env.fakeDoc.getElementById("btnSharePlantLocation");
    const siteMsg = env.fakeDoc.getElementById("proyectoLocationFeedback");
    const plantMsg = env.fakeDoc.getElementById("proyectoRouteMsg");

    expect(btnShareSite.disabled).toBe(true);
    expect(btnSharePlant.disabled).toBe(true);

    setSiteLocation(
      { lat: -34.6037, lon: -58.3816, referenciaSitio: "Obra Centro", isUserSet: true },
      { source: "externo" }
    );
    expect(btnShareSite.disabled).toBe(false);
    expect(btnSharePlant.disabled).toBe(true);

    setPlantLocation(
      { lat: -34.65, lon: -58.42, label: "Planta Sur" },
      { source: "externo" }
    );
    expect(btnSharePlant.disabled).toBe(false);

    // Caso 1: navigator.share disponible (móvil)
    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, "share", { value: shareMock, configurable: true });
    btnShareSite.click();
    await Promise.resolve();
    expect(shareMock).toHaveBeenCalledTimes(1);
    expect(shareMock.mock.calls[0][0].url).toBe("https://www.google.com/maps?q=-34.603700,-58.381600");

    // Caso 2: sin navigator.share -> fallback clipboard.writeText + toast breve
    Object.defineProperty(globalThis.navigator, "share", { value: undefined, configurable: true });
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true
    });

    btnShareSite.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(writeTextMock).toHaveBeenCalledWith("https://www.google.com/maps?q=-34.603700,-58.381600");
    expect(siteMsg.textContent).toBe("Enlace de ubicación copiado al portapapeles");

    btnSharePlant.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(writeTextMock).toHaveBeenCalledWith("https://www.google.com/maps?q=-34.650000,-58.420000");
    expect(plantMsg.textContent).toBe("Enlace de ubicación copiado al portapapeles");
  });

  it("subpestaña Pre-diagnóstico del Terreno: sin botón Ocultar, estado vacío sin coords, auto-consulta con caché y refresco manual", async () => {
    const { setSiteLocation } = await import("../src/lib/siteLocation.js");
    const section = env.fakeDoc.getElementById("proyectoRegionalSection");
    const head = env.fakeDoc.getElementById("proyectoRegionalHead");
    const body = env.fakeDoc.getElementById("proyectoRegionalBody");
    const btnRun = env.fakeDoc.getElementById("btnProyectoRunRegional");

    expect(section.tagName).toBe("SECTION");
    expect(body.style.display).toBe("flex");
    expect(head.classList.contains("is-collapsed")).toBe(false);
    expect(head.textContent).toContain("Pre-diagnóstico Integral del Terreno");
    expect(head.textContent).not.toContain("Solo orientativo");
    expect(env.fakeDoc.getElementById("btnProyectoHideRegional")).toBeNull();
    expect(btnRun.textContent).toContain("Actualizar pre-diagnóstico");

    // Sin coordenadas: muestra estado vacío con botón directo a Proyecto y Obra sin llamar a la API
    suelosPrediagHandle.onSubtabActivated();
    expect(env.fakeDoc.getElementById("suelosPrediagnosticoEmptyState")).toBeTruthy();
    expect(env.fakeDoc.getElementById("btnPrediagGoProyecto")).toBeTruthy();
    expect(apiMocks.consultarPrediagnosticoRegional).not.toHaveBeenCalled();

    // Con coordenadas: auto-consulta al abrir la subpestaña (1 sola llamada)
    setSiteLocation({ lat: -34.6037, lon: -58.3816, isUserSet: true }, { source: "externo" });
    suelosPrediagHandle.onSubtabActivated();
    await vi.advanceTimersByTimeAsync(600);
    expect(apiMocks.consultarPrediagnosticoRegional).toHaveBeenCalledTimes(1);

    expect(env.fakeDoc.getElementById("suelosCardTopografia")).toBeTruthy();
    expect(env.fakeDoc.getElementById("suelosCardHidrografia")).toBeTruthy();
    expect(env.fakeDoc.getElementById("suelosCardClimatologia")).toBeTruthy();
    expect(env.fakeDoc.getElementById("suelosCardNapa")).toBeTruthy();
    expect(env.fakeDoc.getElementById("suelosCardNapa").textContent).toContain("freatímetro in situ");

    // Re-activar la subpestaña sin cambiar coordenadas reutiliza la caché local
    suelosPrediagHandle.onSubtabActivated();
    await vi.advanceTimersByTimeAsync(600);
    expect(apiMocks.consultarPrediagnosticoRegional).toHaveBeenCalledTimes(1);

    // Botón manual fuerza actualización
    btnRun.click();
    await vi.advanceTimersByTimeAsync(600);
    expect(apiMocks.consultarPrediagnosticoRegional).toHaveBeenCalledTimes(2);
  });
});
