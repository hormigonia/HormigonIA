import { afterEach, describe, expect, it, vi } from "vitest";
import {
  calibrarCurvaPlanta,
  evaluarCarbonoMezcla,
  obtenerCatalogosOptimizacion,
  optimizarParetoMezcla,
  predecirResistenciaMezcla
} from "../../src/lib/optimizacionApi.js";

describe("Cliente API /api/optimizacion/*", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== "undefined") {
      delete window.HORMIGONIA_API_BASE;
    }
  });

  it("invoca los 5 endpoints devolviendo contrato uniforme", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, data: { status: "ok" }, errors: [], warnings: [] })
    });
    vi.stubGlobal("fetch", fetchMock);

    const cat = await obtenerCatalogosOptimizacion();
    const carb = await evaluarCarbonoMezcla({ tipo_cemento: "CPC", cemento_kg: 340, resistencia_mpa: 30 });
    const pred = await predecirResistenciaMezcla({ cemento_kg: 350, agua_kg: 165 });
    const cal = await calibrarCurvaPlanta({ muestras: [] });
    const par = await optimizarParetoMezcla({ target_fck_mpa: 30 });

    expect([cat, carb, pred, cal, par].every((r) => r.ok === true)).toBe(true);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/optimizacion/catalogos",
      "/api/optimizacion/carbono",
      "/api/optimizacion/predecir",
      "/api/optimizacion/calibrar",
      "/api/optimizacion/pareto"
    ]);
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("maneja HTTP 422, errores de red y cancelación por AbortController", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ ok: false, data: null, errors: ["factor_custom requerido"], warnings: [] })
      })
    );

    const bad = await evaluarCarbonoMezcla({ tipo_cemento: "CUSTOM", cemento_kg: 340, resistencia_mpa: 30 });
    expect(bad).toEqual({
      ok: false,
      data: null,
      errors: ["factor_custom requerido"],
      warnings: []
    });

    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortErr));
    const aborted = await evaluarCarbonoMezcla({ tipo_cemento: "CPC", cemento_kg: 340, resistencia_mpa: 30 });
    expect(aborted.ok).toBe(false);
    expect(aborted.aborted).toBe(true);
    expect(aborted.errors).toEqual([]);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    const netErr = await obtenerCatalogosOptimizacion();
    expect(netErr.ok).toBe(false);
    expect(netErr.errors[0]).toContain("Error de conexión");
  });
});
