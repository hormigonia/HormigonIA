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
      this.checked = false;
      this.disabled = false;
      this.offsetWidth = 600;
      this.offsetHeight = 240;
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
    }
    getAttribute(k) {
      if (k === "id") return this.id || null;
      if (k === "class") return this.className || null;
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
  const root = new FakeNode(1, "div");
  root.id = "proyectoObraMount";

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
      const handlers = new Map();
      const m = {
        addTo: () => m,
        setLatLng(ll) {
          pos = { lat: ll[0], lng: ll[1] };
          return m;
        },
        getLatLng: () => pos,
        bindTooltip: () => m,
        getElement: () => null,
        on(t, fn) {
          handlers.set(t, fn);
          return m;
        }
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

  return { root, byId, localStorage, fakeDoc, fakeWin, FakeNode, FakeCustomEvent, mapInstances };
}

describe("Proyecto y Obra reactivo (localizadores Obra/Planta, ruta A4 500ms y Pre-diagnóstico 1 clic)", () => {
  let env;
  let origWindow;
  let origDocument;
  let origNode;
  let origCustomEvent;
  let origFetch;
  let handle;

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
        soilgrids_ok: false,
        macrostrat_ok: true,
        duracion_ms: 400,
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

    globalThis.window = env.fakeWin;
    globalThis.document = env.fakeDoc;
    globalThis.Node = env.FakeNode;
    globalThis.CustomEvent = env.FakeCustomEvent;
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) });

    const { mountProyectoObraPanel } = await import("../src/components/proyecto/proyectoObraPanel.js");
    handle = mountProyectoObraPanel(env.root);
  });

  afterEach(() => {
    handle?.destroy();
    handle = null;
    vi.useRealTimers();
    globalThis.window = origWindow;
    globalThis.document = origDocument;
    globalThis.Node = origNode;
    globalThis.CustomEvent = origCustomEvent;
    globalThis.fetch = origFetch;
  });

  it("omite #btnProyectoApplyCoords, .map-click-mode-bar y #btnProyectoCalcRoute del DOM real", () => {
    expect(env.fakeDoc.getElementById("btnProyectoApplyCoords")).toBeNull();
    expect(env.fakeDoc.getElementById("btnProyectoMapClickObra")).toBeNull();
    expect(env.fakeDoc.getElementById("btnProyectoMapClickPlanta")).toBeNull();
    expect(env.fakeDoc.getElementById("btnProyectoCalcRoute")).toBeNull();
    expect(env.root.querySelectorAllByClass("map-click-mode-bar")).toHaveLength(0);
  });

  it("auto-guarda coordenadas de obra tras 600 ms y recalcula A4 automáticamente tras 500 ms", async () => {
    const { getSiteLocation } = await import("../src/lib/siteLocation.js");
    const siteCoords = env.fakeDoc.getElementById("inputProyectoSiteCoords");
    const plantCoords = env.fakeDoc.getElementById("inputProyectoPlantCoords");

    siteCoords.value = "-34.603700, -58.381600";
    siteCoords.dispatchEvent("input");

    await vi.advanceTimersByTimeAsync(599);
    expect(getSiteLocation().lat).toBeNull();

    await vi.advanceTimersByTimeAsync(2);
    expect(getSiteLocation().lat).toBeCloseTo(-34.6037, 4);
    expect(getSiteLocation().lon).toBeCloseTo(-58.3816, 4);

    // Ahora ingresar coordenadas de planta externa: debe disparar OSRM/A4 automáticamente tras 500 ms
    plantCoords.value = "-34.650000, -58.420000";
    plantCoords.dispatchEvent("input");

    await vi.advanceTimersByTimeAsync(600); // aplica coords de planta
    expect(apiMocks.consultarTrayectoPlanta).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(500); // debounce automático de ruta A4
    expect(apiMocks.consultarTrayectoPlanta).toHaveBeenCalledTimes(1);

    // Cambiar capacidad del mixer también dispara recálculo automático tras 500 ms
    const mixerInput = env.fakeDoc.getElementById("inputProyectoMixerCap");
    mixerInput.value = "10,0";
    mixerInput.dispatchEvent("input");
    await vi.advanceTimersByTimeAsync(505);
    expect(apiMocks.consultarTrayectoPlanta).toHaveBeenCalledTimes(2);
    expect(apiMocks.consultarTrayectoPlanta.mock.calls[1][0].mixerCapacityM3).toBe(10);
  });

  it("monta #proyectoPlantMap perezosamente cuando !inSitu y lo destruye (.remove) al volver a inSitu", async () => {
    const chkInSitu = env.fakeDoc.getElementById("chkProyectoInSitu");
    const plantMapEl = env.fakeDoc.getElementById("proyectoPlantMap");
    const extWrap = env.fakeDoc.getElementById("proyectoExternalPlantFields");

    // Desmarcado inicialmente: al interactuar con el mapa de planta se monta su instancia Leaflet
    chkInSitu.checked = false;
    chkInSitu.dispatchEvent("change");
    await Promise.resolve();

    const plantInst = env.mapInstances.find((m) => m.container === plantMapEl);
    expect(plantInst).toBeTruthy();
    expect(plantInst.removed).toBe(false);
    expect(extWrap.style.display).toBe("flex");

    // Activar elaboración in situ: oculta el bloque y destruye la instancia de mapa de planta
    chkInSitu.checked = true;
    chkInSitu.dispatchEvent("change");
    expect(extWrap.style.display).toBe("none");
    expect(plantInst.removed).toBe(true);
  });

  it("abre Pre-diagnóstico Regional en 1 solo clic y permite ocultarlo con #btnProyectoHideRegional", async () => {
    const section = env.fakeDoc.getElementById("proyectoRegionalSection");
    const body = env.fakeDoc.getElementById("proyectoRegionalBody");
    const btnRun = env.fakeDoc.getElementById("btnProyectoRunRegional");
    const btnHide = env.fakeDoc.getElementById("btnProyectoHideRegional");

    expect(section.tagName).toBe("SECTION");
    expect(body.style.display).toBe("none");

    // Fijar ubicación mínima para que ejecute la consulta
    const siteCoords = env.fakeDoc.getElementById("inputProyectoSiteCoords");
    siteCoords.value = "-34.603700, -58.381600";
    siteCoords.dispatchEvent("blur");

    btnRun.click();
    expect(body.style.display).toBe("flex");
    await vi.advanceTimersByTimeAsync(600);
    expect(apiMocks.consultarPrediagnosticoRegional).toHaveBeenCalledTimes(1);

    btnHide.click();
    expect(body.style.display).toBe("none");
  });
});
