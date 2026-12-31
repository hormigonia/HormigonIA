import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ROOT = process.cwd();
const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const indexCss = fs.readFileSync(path.join(ROOT, "index.css"), "utf8");
const appV2Src = fs.readFileSync(path.join(ROOT, "public", "app_v2.js"), "utf8");
const rasPanelSrc = fs.readFileSync(path.join(ROOT, "src", "components", "aridos", "aridosCirsoc200_24Panel.js"), "utf8");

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

  class FakeElement {
    constructor(tagName) {
      this.tagName = String(tagName || "div").toUpperCase();
      this.id = "";
      this.className = "";
      this.classList = new FakeClassList(this);
      this.children = [];
      this.parentNode = null;
      this.style = {};
      this.dataset = {};
      this.attributes = {};
      this.value = "";
      this.type = "";
      this.disabled = false;
      this._text = "";
      this._listeners = new Map();
    }
    get firstChild() {
      return this.children[0] || null;
    }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent || "").join("");
    }
    set textContent(v) {
      this.children = [];
      this._text = String(v ?? "");
    }
    setAttribute(k, v) {
      const val = String(v);
      this.attributes[k] = val;
      if (k === "id") {
        this.id = val;
        byId.set(val, this);
      } else if (k === "class") {
        this.className = val;
      }
    }
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null;
    }
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.children.push(child);
      if (child.id) byId.set(child.id, child);
      return child;
    }
    append(...items) {
      items.forEach((it) => {
        if (typeof it === "string") {
          const t = new FakeElement("#text");
          t._text = it;
          this.appendChild(t);
        } else if (it) {
          this.appendChild(it);
        }
      });
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) this.children.splice(idx, 1);
      return child;
    }
    insertBefore(newNode, refNode) {
      newNode.parentNode = this;
      const idx = this.children.indexOf(refNode);
      if (idx === -1) this.children.push(newNode);
      else this.children.splice(idx, 0, newNode);
      return newNode;
    }
    addEventListener(type, fn) {
      const arr = this._listeners.get(type) || [];
      arr.push(fn);
      this._listeners.set(type, arr);
    }
    dispatchEvent(typeOrEv) {
      const type = typeof typeOrEv === "string" ? typeOrEv : typeOrEv.type;
      const ev = typeof typeOrEv === "string" ? { type, target: this } : typeOrEv;
      const arr = this._listeners.get(type) || [];
      arr.forEach((fn) => fn(ev));
    }
    querySelector(selector) {
      if (selector.startsWith("#")) {
        return this._find((n) => n.id === selector.slice(1));
      }
      if (selector.startsWith(".")) {
        return this._find((n) => n.classList.contains(selector.slice(1)));
      }
      return null;
    }
    _find(pred) {
      for (const ch of this.children) {
        if (pred(ch)) return ch;
        const sub = ch._find?.(pred);
        if (sub) return sub;
      }
      return null;
    }
  }

  const fakeDocument = {
    createElement: (tag) => new FakeElement(tag),
    createTextNode: (txt) => {
      const t = new FakeElement("#text");
      t._text = String(txt ?? "");
      return t;
    },
    getElementById: (id) => byId.get(id) || null,
    querySelector: () => null,
    readyState: "complete",
    addEventListener: () => {}
  };

  const fakeWindow = {
    addEventListener: (type, fn) => {
      const arr = winListeners.get(type) || [];
      arr.push(fn);
      winListeners.set(type, arr);
    },
    removeEventListener: (type, fn) => {
      const arr = (winListeners.get(type) || []).filter((x) => x !== fn);
      winListeners.set(type, arr);
    },
    dispatchEvent: (ev) => {
      const arr = winListeners.get(ev.type) || [];
      arr.forEach((fn) => fn(ev));
    },
    HormigonProjectConfig: { getTabStandard: () => "AR" }
  };

  return { FakeElement, byId, fakeDocument, fakeWindow };
}

function getTomorrowDateStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function loadProduccionBatchHelpers(fakeDom, { siteLocation, isRestoring = false, fetchImpl = vi.fn(), showToast = vi.fn(), normalizeSilent = vi.fn(), validateExplicit = vi.fn(() => ({ valid: true, dateVal: getTomorrowDateStr(), timeVal: "10:00" })) } = {}) {
  const startMarker = "const PROD_SUBTAB_MAP = {";
  const endMarker = "function renderWeatherAlertsInUI(ctx) {";
  const sIdx = appV2Src.indexOf(startMarker);
  const eIdx = appV2Src.indexOf(endMarker);
  const alertsStart = appV2Src.indexOf("function renderWeatherAlertsInUI(ctx) {");
  const alertsEnd = appV2Src.indexOf("function renderWeatherInfoInUI(location, weather) {");
  if (sIdx === -1 || eIdx === -1 || alertsStart === -1 || alertsEnd === -1) {
    throw new Error("No se encontraron los helpers de producción/clima en public/app_v2.js");
  }
  const snippet = appV2Src.slice(sIdx, eIdx) + "\n" + appV2Src.slice(alertsStart, alertsEnd);

  const mockWindow = {
    ...fakeDom.fakeWindow,
    HormigonSiteLocation: siteLocation,
    HormigonWorkspace: { isRestoring: () => isRestoring },
    ProduccionApi: { consultarClimaCurado: fetchImpl },
    switchTab: vi.fn(),
    syncFreshConcreteFromActiveMix: vi.fn(),
    applyRecommendedAdditive: vi.fn()
  };

  const sandbox = {
    window: mockWindow,
    document: fakeDom.fakeDocument,
    console,
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Map,
    Set,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: vi.fn(async () => ({ ok: false })),
    parseOptionalNum: (v) => {
      const n = Number(String(v).replace(",", "."));
      return Number.isFinite(n) ? n : null;
    },
    _hasValidSiteCoords: (loc) =>
      Boolean(loc && typeof loc.lat === "number" && typeof loc.lon === "number" && Number.isFinite(loc.lat) && Number.isFinite(loc.lon)),
    parseSiteCoordsPair: () => null,
    isProduccionTabActive: () => true,
    showProduccionWeatherPendingHint: vi.fn(),
    showToast,
    normalizeForecastDateTimeSilent: normalizeSilent,
    validateForecastDateTimeExplicit: validateExplicit,
    getActiveNormativeEnvelope: () => ({ norma: "CIRSOC_201", clases: ["A2"] }),
    clearDomNode: (el) => {
      if (el) el.children = [];
    },
    aridosEl: (tag, attrs = {}, children = []) => {
      const node = fakeDom.fakeDocument.createElement(tag);
      if (attrs.className) node.className = attrs.className;
      if (attrs.text !== undefined) node.textContent = String(attrs.text);
      if (attrs.style) Object.assign(node.style, attrs.style);
      if (attrs.id) node.setAttribute("id", attrs.id);
      if (attrs.type) node.type = attrs.type;
      if (attrs.onClick) node.addEventListener("click", attrs.onClick);
      (children || []).forEach((c) => {
        if (c === null || c === undefined) return;
        node.appendChild(typeof c === "string" ? fakeDom.fakeDocument.createTextNode(c) : c);
      });
      return node;
    },
    createAlertCard: (type, title, body) => {
      const d = fakeDom.fakeDocument.createElement("div");
      d.className = `alert-card alert-${type}`;
      const strong = fakeDom.fakeDocument.createElement("strong");
      strong.textContent = title;
      d.appendChild(strong);
      if (Array.isArray(body)) {
        body.forEach((b) => d.appendChild(typeof b === "string" ? fakeDom.fakeDocument.createTextNode(b) : b));
      } else if (typeof body === "string") {
        d.appendChild(fakeDom.fakeDocument.createTextNode(body));
      }
      return d;
    },
    renderWeatherInfoInUI: vi.fn(),
    renderAdditivesList: vi.fn(),
    checkSikaFumeVisibility: vi.fn(),
    calculateAndUpdate: vi.fn(),
    lastLocationData: null,
    lastWeatherData: null,
    currentClimateTemp: 20
  };

  vm.runInNewContext(snippet, sandbox);
  return { win: mockWindow, sandbox };
}

describe("Lote Visual Bauhaus y Automatización (v22-20261229)", () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("Punto 1: #subtab-fisica separa Módulo 1&2, Módulo 3 y Módulo 5 a ancho completo y .lab-grid usa align-items: start", () => {
    const startIdx = indexHtml.indexOf('id="subtab-fisica"');
    const endIdx = indexHtml.indexOf('id="subtab-mecanica"');
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const subtabFisica = indexHtml.slice(startIdx, endIdx);

    // No debe quedar el wrapper vertical de la columna derecha
    expect(subtabFisica).not.toContain('<!-- COLUMNA 2 DE FÍSICA: HUMEDAD (MÓDULO 3) Y ABSORCIÓN (MÓDULO 5) -->');
    expect(subtabFisica).toContain('id="panelSandMoistureBulking"');
    expect(subtabFisica).toContain('class="panel aridos-full-width-panel" id="panelAggregateAbsorption"');
    expect(subtabFisica).toContain('class="panel-body aridos-absorption-body"');
    expect(subtabFisica).toContain('id="inputMsss"');
    expect(subtabFisica).toContain('id="inputMsecoEstufa"');
    expect(subtabFisica).toContain('id="resAbsCoef"');

    // Asesor Técnico de Materiales usa grid-column: 1 / -1
    expect(indexHtml).toMatch(/<!-- PANEL DE ASESOR TÉCNICO DE MATERIALES -->[\s\S]*?grid-column:\s*1\s*\/\s*-1;/);

    // Reglas CSS Bauhaus
    expect(indexCss).toMatch(/\.lab-grid\s*\{[^}]*align-items:\s*start;/s);
    expect(indexCss).toMatch(/\.lab-grid\s*>\s*\.aridos-full-width-panel,\s*\.lab-grid\s*>\s*\.panel:last-child:nth-child\(odd\)\s*\{\s*grid-column:\s*1\s*\/\s*-1;/s);
    expect(indexCss).toMatch(/\.panel-body\.aridos-absorption-body\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/s);
  });

  it("Punto 2: Evaluador RAS usa .ras-form-grid con align-items: end, sin botón manual y recalcula en vivo (change/input)", async () => {
    expect(rasPanelSrc).toContain('className: "ras-form-grid"');
    expect(rasPanelSrc).not.toContain('id: "btnCalcCirsocRas"');
    expect(rasPanelSrc).toContain('inExpansion.addEventListener("input", runRasCalc)');
    expect(indexCss).toMatch(/\.ras-form-grid\s*\{[^}]*align-items:\s*end;/s);
    expect(indexCss).toMatch(/\.ras-form-grid\s+\.form-group,\s*\.suelos-form-grid\s+\.form-group\s*\{[^}]*justify-content:\s*flex-end;/s);

    // Montaje real con FakeDOM para verificar reactividad sin botón manual
    const fakeDom = createFakeDom();
    vi.stubGlobal("document", fakeDom.fakeDocument);
    vi.stubGlobal("window", fakeDom.fakeWindow);
    vi.stubGlobal("Node", fakeDom.FakeElement);

    const { mountAridosCirsocRasPanel } = await import("../src/components/aridos/aridosCirsoc200_24Panel.js");
    const mount = fakeDom.fakeDocument.createElement("div");
    mountAridosCirsocRasPanel(mount);

    expect(mount.querySelector(".ras-form-grid")).toBeTruthy();
    expect(mount.querySelector("#btnCalcCirsocRas")).toBeNull();

    const selRegion = fakeDom.byId.get("cirsocRasRegion");
    selRegion.value = "buenos_aires_olavarria";
    selRegion.dispatchEvent("change");
    expect(mount.textContent).toContain("R2");

    const selModo = fakeDom.byId.get("cirsocRasModo");
    selModo.value = "ensayo";
    selModo.dispatchEvent("change");

    const inExp = fakeDom.byId.get("cirsocRasExpansionPct");
    inExp.value = "0.05";
    inExp.dispatchEvent("input");
    expect(mount.textContent).toContain("R0");

    inExp.value = "0.42";
    inExp.dispatchEvent("input");
    expect(mount.textContent).toContain("R3");
  });

  it("Punto 3: #additivesPanel ocupa el 100 % sin override de .panel-body", () => {
    expect(indexHtml).toContain('<div class="panel-body panel-additives-body">');
    expect(indexCss).toMatch(/\.panel-additives\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;[^}]*width:\s*100%;/s);
    const panelBodyIdx = indexCss.indexOf("\n.panel-body {");
    const additivesBodyIdx = indexCss.indexOf(".panel-body.panel-additives-body {");
    expect(panelBodyIdx).toBeGreaterThan(-1);
    expect(additivesBodyIdx).toBeGreaterThan(panelBodyIdx);
  });

  it("Punto 4: Pastón Piloto (#qualityControlPanelUnified) es 50/50 sin min-height: 250px muerto", () => {
    const startIdx = indexHtml.indexOf('id="qualityControlPanelUnified"');
    const endIdx = indexHtml.indexOf('id="prodSubtabObraCurado"');
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const qcHtml = indexHtml.slice(startIdx, endIdx);

    expect(qcHtml).not.toContain("min-height: 250px");
    expect(qcHtml).toContain("repeat(3, minmax(0, 1fr)); gap: 8px; align-items: end;");
    expect(qcHtml).toContain("repeat(2, minmax(0, 1fr)); gap: 8px; align-items: end;");

    const panelBodyIdx = indexCss.indexOf("\n.panel-body {");
    const qualityBodyIdx = indexCss.indexOf(".panel-body.panel-quality-body {");
    expect(qualityBodyIdx).toBeGreaterThan(panelBodyIdx);
    expect(indexCss).toMatch(/\.panel-body\.panel-quality-body\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);[^}]*align-items:\s*start;/s);
  });

  it("Punto 5 (DOM + Suelos): sin badge duplicado, sin botón aplicar tránsito, sin coords visibles y orden lógico Fecha/Hora → Pronóstico → Curado/Control", async () => {
    const startIdx = indexHtml.indexOf('id="prodSubtabObraCurado"');
    const endIdx = indexHtml.indexOf('id="prodSubtabRecepcionProbetas"');
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const obraHtml = indexHtml.slice(startIdx, endIdx);

    expect(obraHtml).not.toContain("prodSiteLocationSyncBadge");
    expect(obraHtml).not.toContain("btnProdApplyTransitTime");
    expect(obraHtml).not.toContain("prodRouteSummaryCard");
    expect(obraHtml).toContain("↻ Actualizar pronóstico");
    expect(obraHtml).toContain("btn-secondary btn-xs prod-forecast-refresh-btn");

    // Orden estricto: ReadonlySiteOrigin → Fecha/Hora → Pronóstico → Pareja 50/50
    const idxSite = obraHtml.indexOf('id="prodReadonlySiteOriginCard"');
    const idxDate = obraHtml.indexOf('id="prodForecastDateTimeBar"');
    const idxWeather = obraHtml.indexOf('id="prodWeatherForecastCard"');
    const idxPair = obraHtml.indexOf('id="prodCuringControlPairGrid"');
    expect(idxSite).toBeGreaterThan(-1);
    expect(idxDate).toBeGreaterThan(idxSite);
    expect(idxWeather).toBeGreaterThan(idxDate);
    expect(idxPair).toBeGreaterThan(idxWeather);

    // Suelos context bar sin coordenadas decimales visibles
    const memStorage = new Map();
    const fakeLocalStorage = {
      getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
      setItem: (k, v) => memStorage.set(k, String(v)),
      removeItem: (k) => memStorage.delete(k)
    };
    const fakeDom = createFakeDom();
    fakeDom.fakeWindow.localStorage = fakeLocalStorage;
    vi.stubGlobal("document", fakeDom.fakeDocument);
    vi.stubGlobal("window", fakeDom.fakeWindow);
    vi.stubGlobal("localStorage", fakeLocalStorage);
    vi.stubGlobal("Node", fakeDom.FakeElement);

    const { setSiteLocation } = await import("../src/lib/siteLocation.js");
    const { mountSuelosRegionalPanel } = await import("../src/components/suelos/suelosRegionalPanel.js");
    setSiteLocation({ lat: -34.781234, lon: -58.345678, localidadPais: "Rafael Calzada, Argentina", inSitu: true });

    const mount = fakeDom.fakeDocument.createElement("div");
    mountSuelosRegionalPanel(mount);
    const chipTxt = fakeDom.byId.get("suelosCtxLocationChip")?.textContent || "";
    expect(chipTxt).toContain("Rafael Calzada, Argentina");
    expect(chipTxt).not.toMatch(/-?\d+\.\d{3,}/);
  });

  it("Punto 5 (runtime): sync automático de tránsito y auto-consulta climática cacheada por (lat,lon,fecha,hora) + debounce 600 ms", async () => {
    const fakeDom = createFakeDom();
    const makeNode = (id, tag = "div", value = "") => {
      const node = fakeDom.fakeDocument.createElement(tag);
      node.setAttribute("id", id);
      node.value = value;
      return node;
    };

    const elGps = makeNode("inputGpsCoords", "input", "");
    const elSiteSum = makeNode("prodReadonlySiteSummary", "strong");
    const elSiteSub = makeNode("prodReadonlySiteCoords", "span");
    const elOrigSum = makeNode("prodReadonlyOriginSummary", "strong");
    const elOrigMeta = makeNode("prodReadonlyOriginMeta", "span");
    const elT1 = makeNode("inputTimeElapsed", "input", "15");
    const elDisch = makeNode("inputFreshDischargeTime", "input", "30");
    const elOptTr = makeNode("optInputTransit", "input", "15");
    const tomorrowStr = getTomorrowDateStr();
    const elDate = makeNode("inputForecastDate", "input", tomorrowStr);
    const elTime = makeNode("inputForecastTime", "input", "10:00");
    makeNode("btnGetGpsWeatherManual", "button");
    makeNode("manualGpsLoadingSpinner", "span");
    makeNode("curingWeatherInfo", "div");
    makeNode("curingWeatherAlertsBlock", "div");

    let currentLoc = {
      lat: -34.781234,
      lon: -58.345678,
      localidadPais: "Rafael Calzada, Argentina",
      inSitu: false,
      route: { distanceKm: 12.4, durationMin: 27, gwpA4KgCo2M3: 3.85, mixerCapacityM3: 8 }
    };

    const consultarClimaCurado = vi.fn(async () => ({
      ok: true,
      data: {
        temp: 24,
        hum: 55,
        wind: 12,
        evapRate: 0.22,
        maxEvap72h: 0.35,
        curingDays: 7,
        curingReason: "Templado",
        waterFrequencyText: "Regar 3 veces al día",
        waterFrequencyHours: 8,
        hourly: { time: [], temperature_2m: [], relative_humidity_2m: [], wind_speed_10m: [] }
      },
      warnings: []
    }));

    const { win } = loadProduccionBatchHelpers(fakeDom, {
      siteLocation: {
        getSiteLocation: () => currentLoc,
        hasValidSiteCoordinates: (l) => Boolean(l && Number.isFinite(l.lat) && Number.isFinite(l.lon)),
        subscribeSiteLocation: () => () => {}
      },
      fetchImpl: consultarClimaCurado
    });

    // 1) Sin coordenadas visibles + tránsito OSRM auto-sincronizado
    win.renderProduccionReadonlySiteCard(currentLoc);
    expect(elSiteSum.textContent).toBe("Rafael Calzada, Argentina");
    expect(elSiteSub.textContent).not.toMatch(/-?\d+\.\d{3,}/);
    expect(elOrigSum.textContent).toContain("27 min");
    expect(elOrigMeta.textContent).toContain("A4");
    expect(elGps.value).toContain("-34.781234");
    expect(elT1.value).toBe("27");
    expect(elDisch.value).toBe("27");
    expect(elOptTr.value).toBe("27");

    // 2) Al cambiar a in situ sincroniza 0 min automáticamente
    currentLoc = { ...currentLoc, inSitu: true, route: null };
    win.renderProduccionReadonlySiteCard(currentLoc);
    expect(elT1.value).toBe("0");
    expect(elDisch.value).toBe("0");
    expect(elOptTr.value).toBe("0");

    // 3) Auto-consulta y caché por (lat,lon,fecha,hora)
    const r1 = await win.maybeAutoFetchProduccionWeather({ force: false, notifyInvalidDate: false });
    expect(r1.ok).toBe(true);
    expect(r1.cached).toBe(false);
    expect(consultarClimaCurado).toHaveBeenCalledTimes(1);
    expect(win.__getProduccionWeatherCacheSize()).toBe(1);

    const r2 = await win.maybeAutoFetchProduccionWeather({ force: false, notifyInvalidDate: false });
    expect(r2.ok).toBe(true);
    expect(r2.cached).toBe(true);
    expect(consultarClimaCurado).toHaveBeenCalledTimes(1);

    // 4) Force refresh ignora caché
    const r3 = await win.maybeAutoFetchProduccionWeather({ force: true, notifyInvalidDate: true });
    expect(r3.ok).toBe(true);
    expect(r3.cached).toBe(false);
    expect(consultarClimaCurado).toHaveBeenCalledTimes(2);

    // 5) Debounce 600 ms al cambiar fecha/hora (con fake timers activos antes de crear el sandbox)
    vi.useFakeTimers();
    const { win: winTimed } = loadProduccionBatchHelpers(fakeDom, {
      siteLocation: {
        getSiteLocation: () => currentLoc,
        hasValidSiteCoordinates: (l) => Boolean(l && Number.isFinite(l.lat) && Number.isFinite(l.lon)),
        subscribeSiteLocation: () => () => {}
      },
      fetchImpl: consultarClimaCurado
    });
    elDate.value = tomorrowStr;
    elTime.value = "14:00";
    winTimed.scheduleAutoFetchProduccionWeather({ delayMs: 600, notifyInvalidDate: true });
    await vi.advanceTimersByTimeAsync(500);
    expect(consultarClimaCurado).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(150);
    expect(consultarClimaCurado).toHaveBeenCalledTimes(3);
  });

  it("Punto 6: index.html y sw.js están alineados en v23-20261231 y admin soporte no usa innerHTML", () => {
    expect(indexHtml).toContain('href="index.css?v=1.0.15"');
    expect(indexHtml).toContain('src="/app_v2.js?v=3.11.1"');
    const swSrc = fs.readFileSync(path.join(ROOT, "public", "sw.js"), "utf8");
    expect(swSrc).toContain('const STATIC_CACHE = "hormigonia-static-v23-20261231";');

    const adminStart = appV2Src.indexOf("// --- ADMIN SUPPORT PANEL SYSTEM ---");
    const adminEnd = appV2Src.indexOf("// Bind Admin tab search and filter listeners");
    expect(adminStart).toBeGreaterThan(-1);
    expect(adminEnd).toBeGreaterThan(adminStart);
    expect(appV2Src.slice(adminStart, adminEnd)).not.toMatch(/\.innerHTML\b/);
  });
});
