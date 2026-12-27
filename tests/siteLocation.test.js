import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SITE_LOCATION,
  SITE_LOCATION_CHANGED_EVENT,
  SITE_LOCATION_STORAGE_KEY,
  buildInSituRoute,
  buildSameSiteRoute,
  clearPlantLocation,
  clearSiteLocation,
  formatCoordinatesPair,
  getPlantLocation,
  getPlantRoute,
  getSiteLocation,
  hasStoredSiteLocation,
  haversineKm,
  parseCoordinatesPair,
  setInSituMode,
  setPlantLocation,
  setPlantRoute,
  setSiteLocation,
  subscribeSiteLocation
} from "../src/lib/siteLocation.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(String(k), String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear()
  };
}

describe("siteLocation (hormigonia_ubicacion_obra)", () => {
  beforeEach(() => {
    const ls = createMemoryStorage();
    globalThis.localStorage = ls;
    globalThis.window = {
      localStorage: ls,
      _listeners: new Map(),
      addEventListener(name, fn) {
        if (!this._listeners.has(name)) this._listeners.set(name, new Set());
        this._listeners.get(name).add(fn);
      },
      removeEventListener(name, fn) {
        this._listeners.get(name)?.delete(fn);
      },
      dispatchEvent(ev) {
        const set = this._listeners.get(ev.type);
        if (set) for (const fn of set) fn(ev);
        return true;
      }
    };
    globalThis.CustomEvent = class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    };
  });

  it("retorna ubicación por defecto cuando no hay nada persistido", () => {
    expect(hasStoredSiteLocation()).toBe(false);
    const loc = getSiteLocation();
    expect(loc.lat).toBe(DEFAULT_SITE_LOCATION.lat);
    expect(loc.lon).toBe(DEFAULT_SITE_LOCATION.lon);
    expect(loc.updatedAt).toBeNull();
  });

  it("persiste en hormigonia_ubicacion_obra y notifica suscriptores con source", () => {
    const handler = vi.fn();
    const unsub = subscribeSiteLocation(handler);

    const saved = setSiteLocation(
      { lat: -31.420083, lon: -64.188776, label: "Obra Córdoba Centro" },
      { source: "suelos" }
    );
    expect(saved).not.toBeNull();
    expect(saved.lat).toBeCloseTo(-31.420083, 6);
    expect(saved.lon).toBeCloseTo(-64.188776, 6);
    expect(saved.label).toBe("Obra Córdoba Centro");
    expect(saved.updatedAt).toBeTruthy();

    const raw = JSON.parse(globalThis.localStorage.getItem(SITE_LOCATION_STORAGE_KEY));
    expect(raw.lat).toBeCloseTo(-31.420083, 6);
    expect(raw.label).toBe("Obra Córdoba Centro");
    expect(hasStoredSiteLocation()).toBe(true);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].source).toBe("suelos");
    expect(handler.mock.calls[0][0].location.lat).toBeCloseTo(-31.420083, 6);

    // Sincronización inversa desde Producción conserva label si no se sobreescribe
    const fromProd = setSiteLocation({ lat: -31.425, lon: -64.19 }, { source: "produccion" });
    expect(fromProd.label).toBe("Obra Córdoba Centro");
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler.mock.calls[1][0].source).toBe("produccion");

    unsub();
    setSiteLocation({ lat: -32.0, lon: -64.0 }, { source: "manual" });
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("rechaza coordenadas inválidas o fuera de rango sin corromper storage", () => {
    setSiteLocation({ lat: -34.5, lon: -58.4, label: "Válida" }, { source: "suelos" });

    expect(setSiteLocation({ lat: 91, lon: 0 })).toBeNull();
    expect(setSiteLocation({ lat: -91, lon: 0 })).toBeNull();
    expect(setSiteLocation({ lat: 0, lon: 181 })).toBeNull();
    expect(setSiteLocation({ lat: NaN, lon: -58 })).toBeNull();
    expect(setSiteLocation({ lat: -34, lon: Infinity })).toBeNull();
    expect(setSiteLocation({ lat: "abc", lon: -58 })).toBeNull();

    const current = getSiteLocation();
    expect(current.lat).toBe(-34.5);
    expect(current.lon).toBe(-58.4);
    expect(current.label).toBe("Válida");
  });

  it("parsea y formatea pares de coordenadas en múltiples formatos", () => {
    expect(parseCoordinatesPair("-34.6037, -58.3816")).toEqual({ lat: -34.6037, lon: -58.3816 });
    expect(parseCoordinatesPair("-34,6037, -58,3816")).toEqual({ lat: -34.6037, lon: -58.3816 });
    expect(parseCoordinatesPair("-34.6037; -58.3816")).toEqual({ lat: -34.6037, lon: -58.3816 });
    expect(parseCoordinatesPair("-34.6037 -58.3816")).toEqual({ lat: -34.6037, lon: -58.3816 });
    expect(parseCoordinatesPair("95.0, -58.0")).toBeNull();
    expect(parseCoordinatesPair("invalido")).toBeNull();
    expect(formatCoordinatesPair(-34.6037, -58.3816, 4)).toBe("-34.6037, -58.3816");
  });

  it("clearSiteLocation limpia storage y emite evento clear", () => {
    setSiteLocation({ lat: -33.0, lon: -60.0, label: "Rosario" });
    const events = [];
    globalThis.window.addEventListener(SITE_LOCATION_CHANGED_EVENT, (ev) => events.push(ev.detail));

    const cleared = clearSiteLocation();
    expect(hasStoredSiteLocation()).toBe(false);
    expect(cleared.lat).toBe(DEFAULT_SITE_LOCATION.lat);
    expect(events[events.length - 1].source).toBe("clear");
  });

  it("gestiona planta, ruta A4 y clearPlantLocation conservando la obra", () => {
    const handler = vi.fn();
    subscribeSiteLocation(handler);

    setSiteLocation({ lat: -34.6037, lon: -58.3816, label: "Obra Obelisco" }, { source: "suelos" });
    expect(getPlantLocation()).toBeNull();
    expect(getPlantRoute()).toBeNull();

    // Coordenadas de planta inválidas se ignoran
    expect(setPlantLocation({ lat: 120, lon: -58 })).toBeNull();

    const withPlant = setPlantLocation(
      { lat: -34.58, lon: -58.42, label: "Planta Palermo" },
      { source: "produccion" }
    );
    expect(withPlant.plant.label).toBe("Planta Palermo");
    expect(withPlant.lat).toBe(-34.6037);

    const withRoute = setPlantRoute(
      {
        distanceKm: 20.0,
        roundTripKm: 40.0,
        durationMin: 42.5,
        gwpA4KgCo2M3: 5.0,
        mixerCapacityM3: 8.0,
        method: "osrm",
        methodLabel: "Ruta vial (OSRM)",
        geometry: [[-34.58, -58.42], [-34.6037, -58.3816]],
        transitAlertLevel: "ok",
        warnings: []
      },
      { source: "produccion" }
    );
    expect(withRoute.route.gwpA4KgCo2M3).toBe(5.0);
    expect(getPlantRoute().distanceKm).toBe(20.0);
    expect(getPlantRoute().roundTripKm).toBe(40.0);
    expect(getPlantRoute().method).toBe("osrm");

    // Actualizar solo label de obra preserva plant y route
    const updatedObra = setSiteLocation({ label: "Obra Obelisco II" }, { source: "suelos" });
    expect(updatedObra.plant.label).toBe("Planta Palermo");
    expect(updatedObra.route.gwpA4KgCo2M3).toBe(5.0);

    // clearPlantLocation borra plant y route pero conserva coordenadas de la obra
    const afterClear = clearPlantLocation({ source: "hormigon" });
    expect(afterClear.plant).toBeNull();
    expect(afterClear.route).toBeNull();
    expect(afterClear.lat).toBe(-34.6037);
    expect(afterClear.label).toBe("Obra Obelisco II");
    expect(handler).toHaveBeenCalled();
  });

  it("activa y desactiva elaboración in situ fijando distancia = 0, viaje = 0 y A4 = 0", () => {
    setSiteLocation(
      { lat: -34.7966, lon: -58.3428, localidadPais: "Rafael Calzada, Argentina", direccionTexto: "Rafael Calzada, Buenos Aires" },
      { source: "welcome" }
    );
    const onState = setInSituMode(true, { source: "proyecto", mixerCapacityM3: 8.0 });
    expect(onState.inSitu).toBe(true);
    expect(onState.plant.lat).toBeCloseTo(-34.7966, 6);
    expect(onState.plant.lon).toBeCloseTo(-58.3428, 6);
    expect(onState.route.method).toBe("in_situ");
    expect(onState.route.distanceKm).toBe(0);
    expect(onState.route.roundTripKm).toBe(0);
    expect(onState.route.durationMin).toBe(0);
    expect(onState.route.gwpA4KgCo2M3).toBe(0);

    // Al mover la obra con inSitu activo, la planta acompaña y A4 sigue en 0
    const moved = setSiteLocation({ lat: -34.81, lon: -58.35 }, { source: "proyecto" });
    expect(moved.inSitu).toBe(true);
    expect(moved.plant.lat).toBeCloseTo(-34.81, 6);
    expect(moved.route.gwpA4KgCo2M3).toBe(0);

    // Desactivar inSitu limpia la ruta sintética
    const offState = setInSituMode(false, { source: "proyecto" });
    expect(offState.inSitu).toBe(false);
    expect(offState.plant).toBeNull();
    expect(offState.route).toBeNull();

    // Haversine < 50 m y ruta same_site
    expect(haversineKm(-34.7966, -58.3428, -34.79678, -58.3428)).toBeLessThan(0.05);
    expect(buildInSituRoute(8).gwpA4KgCo2M3).toBe(0);
    const same = buildSameSiteRoute(8);
    expect(same.method).toBe("same_site");
    expect(same.distanceKm).toBe(0);
    expect(same.gwpA4KgCo2M3).toBe(0);
    expect(same.warnings.length).toBeGreaterThan(0);
  });
});
