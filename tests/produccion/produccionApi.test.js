import { afterEach, describe, expect, it, vi } from "vitest";
import {
  consultarClimaCurado,
  corregirReologia,
  evaluarProbetasLote,
  evaluarRecepcionHormigon,
  recalcularReologia,
  simularReologia
} from "../../src/lib/produccionApi.js";

describe("Cliente API /api/produccion/*", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== "undefined") {
      delete window.HORMIGONIA_API_BASE;
    }
  });

  it("invoca los 6 endpoints POST devolviendo contrato uniforme", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, data: { status: "ok" }, errors: [], warnings: [] })
    });
    vi.stubGlobal("fetch", fetchMock);

    const results = await Promise.all([
      simularReologia({ sTarget: 100 }),
      corregirReologia({ sTarget: 100, s1: 120 }),
      recalcularReologia({ cementBaseM3: 350 }),
      consultarClimaCurado({ lat: -34.6, lon: -58.38 }),
      evaluarRecepcionHormigon({ remito_numero: "R-1", clase_especificada: "H-25", asentamiento_medido_cm: 10 }),
      evaluarProbetasLote({
        fc_especificada_mpa: 25,
        amasadas: [{ id_amasada: "A1", probetas: [{ molde: "150x300", carga_kn: 500 }] }]
      })
    ]);

    results.forEach((res) => {
      expect(res).toEqual({
        ok: true,
        data: { status: "ok" },
        errors: [],
        warnings: []
      });
    });

    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/produccion/reologia/simular",
      "/api/produccion/reologia/corregir",
      "/api/produccion/reologia/recalcular",
      "/api/produccion/clima",
      "/api/produccion/recepcion",
      "/api/produccion/probetas"
    ]);
    fetchMock.mock.calls.forEach((c) => {
      expect(c[1].method).toBe("POST");
    });
  });

  it("maneja HTTP 422/500 y errores de red sin lanzar excepciones", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ ok: false, data: null, errors: ["Parámetro inválido"], warnings: [] })
      })
    );

    const bad = await evaluarProbetasLote({ fc_especificada_mpa: 25, amasadas: [] });
    expect(bad).toEqual({
      ok: false,
      data: null,
      errors: ["Parámetro inválido"],
      warnings: []
    });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    const netErr = await consultarClimaCurado({ lat: -34.6, lon: -58.38 });
    expect(netErr.ok).toBe(false);
    expect(netErr.data).toBeNull();
    expect(netErr.errors[0]).toContain("Error de conexión");
  });
});
