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
  hasValidSiteCoordinates,
  haversineKm,
  isCountryCentroidFallback,
  isLegacyObeliscoCoords,
  isPureCountryText,
  migrateLegacyLocationIfNeeded,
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

  it("retorna ubicación vacía (sin Obelisco) cuando no hay nada persistido", () => {
    expect(hasStoredSiteLocation()).toBe(false);
    const loc = getSiteLocation();
    expect(loc.lat).toBeNull();
    expect(loc.lon).toBeNull();
    expect(hasValidSiteCoordinates(loc)).toBe(false);
    expect(DEFAULT_SITE_LOCATION.lat).toBeNull();
    expect(DEFAULT_SITE_LOCATION.lon).toBeNull();
    expect(formatCoordinatesPair(loc.lat, loc.lon)).toBe("");
  });

  it("descarta fallback heredado del Obelisco sin isUserSet y migra desde texto de proyecto", async () => {
    globalThis.localStorage.setItem(
      SITE_LOCATION_STORAGE_KEY,
      JSON.stringify({ lat: -34.6037, lon: -58.3816, label: "" })
    );
    expect(isLegacyObeliscoCoords(-34.6037, -58.3816)).toBe(true);
    expect(isLegacyObeliscoCoords(-34.7966, -58.3428)).toBe(false);

    // Sin isUserSet: al persistir un registro legacy sin isUserSet explícito no se asume confirmado si ya viene marcado false
    globalThis.localStorage.setItem(
      SITE_LOCATION_STORAGE_KEY,
      JSON.stringify({ lat: -34.6037, lon: -58.3816, label: "", isUserSet: false })
    );
    const readBack = getSiteLocation();
    expect(readBack.lat).toBeNull();
    expect(readBack.lon).toBeNull();
    expect(readBack.isUserSet).toBe(false);

    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          lat: "-34.796600",
          lon: "-58.342800",
          display_name: "Rafael Calzada, Almirante Brown, Buenos Aires, Argentina",
          address: { city: "Rafael Calzada", state: "Buenos Aires", country: "Argentina", country_code: "ar" }
        }
      ]
    });
    try {
      const migrated = await migrateLegacyLocationIfNeeded({
        projectName: "Casa-3684",
        location: { region: "Rafael Calzada, Argentina", country: "Argentina" },
        defaultStandard: "AR"
      });
      expect(migrated.lat).toBeCloseTo(-34.7966, 4);
      expect(migrated.lon).toBeCloseTo(-58.3428, 4);
      expect(migrated.localidadPais).toContain("Rafael Calzada");
      expect(migrated.isUserSet).toBe(true);
    } finally {
      globalThis.fetch = origFetch;
    }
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
    expect(cleared.lat).toBeNull();
    expect(cleared.lon).toBeNull();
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

  it("sanea centroide de país ('Argentina' -34.996496, -64.967282) y rechaza geocodificar países puros", async () => {
    expect(isPureCountryText("Argentina")).toBe(true);
    expect(isPureCountryText("España")).toBe(true);
    expect(isPureCountryText("Estados Unidos")).toBe(true);
    expect(isPureCountryText("Rafael Calzada, Argentina")).toBe(false);

    expect(
      isCountryCentroidFallback({
        lat: -34.996496,
        lon: -64.967282,
        localidadPais: "Argentina",
        direccionTexto: "Argentina",
        referenciaSitio: ""
      })
    ).toBe(true);

    // Tolerancia estricta ±0.005°: obra real cercana fuera del radio se preserva
    expect(
      isCountryCentroidFallback({
        lat: -34.985,
        lon: -64.95,
        localidadPais: "Paraje Real, Córdoba",
        direccionTexto: "Ruta 35, Córdoba, Argentina",
        referenciaSitio: ""
      })
    ).toBe(false);

    // Al leer un localStorage contaminado, se limpia y persiste lat/lon null
    globalThis.localStorage.setItem(
      SITE_LOCATION_STORAGE_KEY,
      JSON.stringify({
        lat: -34.996496,
        lon: -64.967282,
        localidadPais: "Argentina",
        direccionTexto: "Argentina",
        isUserSet: true
      })
    );
    const sanitized = getSiteLocation();
    expect(sanitized.lat).toBeNull();
    expect(sanitized.lon).toBeNull();
    expect(sanitized.isUserSet).toBe(false);
    expect(sanitized.localidadPais).toBe("");
    const persisted = JSON.parse(globalThis.localStorage.getItem(SITE_LOCATION_STORAGE_KEY));
    expect(persisted.lat).toBeNull();
    expect(persisted.lon).toBeNull();

    // migrateLegacyLocationIfNeeded no debe llamar a fetch para "Argentina"
    const origFetch = globalThis.fetch;
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy;
    try {
      const res = await migrateLegacyLocationIfNeeded({
        location: { country: "Argentina", region: "Argentina" },
        defaultStandard: "AR"
      }, { force: true });
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(res.lat).toBeNull();
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});
