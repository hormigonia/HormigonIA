import { afterEach, describe, expect, it, vi } from "vitest";
import { dosificarHormigon, obtenerNormasHormigon } from "../../src/lib/hormigonApi.js";

describe("Cliente API /api/hormigon/*", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== "undefined") {
      delete window.HORMIGONIA_API_BASE;
    }
  });

  it("invoca POST /api/hormigon/dosificar y GET /api/hormigon/normas devolviendo contrato uniforme", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, data: { cementBaseM3: 325 }, errors: [], warnings: [] })
    });
    vi.stubGlobal("fetch", fetchMock);

    const mix = await dosificarHormigon({ norma: "CIRSOC_201", batchVolume: 1, batch_volume_unit: "m3" });
    const normas = await obtenerNormasHormigon();

    expect(mix.ok).toBe(true);
    expect(mix.data.cementBaseM3).toBe(325);
    expect(normas.ok).toBe(true);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/hormigon/dosificar",
      "/api/hormigon/normas"
    ]);
    expect(fetchMock.mock.calls[1][1].method).toBe("GET");
  });

  it("maneja HTTP 422/500 y errores de red sin lanzar excepciones", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ ok: false, data: null, errors: ["Cruce normativo inválido"], warnings: [] })
      })
    );

    const bad = await dosificarHormigon({ norma: "CIRSOC_201", clasesExposicion: ["XC4"] });
    expect(bad).toEqual({
      ok: false,
      data: null,
      errors: ["Cruce normativo inválido"],
      warnings: []
    });

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    const netErr = await obtenerNormasHormigon();
    expect(netErr.ok).toBe(false);
    expect(netErr.data).toBeNull();
    expect(netErr.errors[0]).toContain("Error de conexión");
  });
});
