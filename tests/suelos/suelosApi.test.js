import { afterEach, describe, expect, it, vi } from "vitest";
import {
  calcularAtterberg,
  calcularBaseCte,
  calcularFisicas,
  calcularGranulometria,
  calcularProctor,
  calcularReconocimiento,
  calcularSpt,
  gCm3ToKgM3,
  gCm3ToKnM3,
  mpaToKgCm2,
  mpaToKnM2,
  obtenerEjemplosSuelos
} from "../../src/lib/suelosApi.js";

describe("Cliente API /api/suelos/* y conversión de presentación", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("invoca los endpoints POST y GET esperados devolviendo el contrato uniforme", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, data: { okMock: 1 }, errors: [], warnings: [] })
    });
    vi.stubGlobal("fetch", fetchMock);

    await calcularBaseCte({ variabilidad: "baja" });
    await calcularFisicas({ psG: 365.75 });
    await calcularAtterberg({ llPct: 30, lpPct: 15 });
    await calcularGranulometria({ norma: "UNE" });
    await calcularReconocimiento({ grupoTerreno: "T1" });
    await calcularSpt({ lecturas: [] });
    await calcularProctor({ puntos: [] });
    const ej = await obtenerEjemplosSuelos();

    expect(ej.ok).toBe(true);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/suelos/base-cte",
      "/api/suelos/fisicas",
      "/api/suelos/atterberg",
      "/api/suelos/granulometria",
      "/api/suelos/reconocimiento",
      "/api/suelos/spt",
      "/api/suelos/proctor",
      "/api/suelos/ejemplos"
    ]);
    expect(fetchMock.mock.calls[7][1].method).toBe("GET");
  });

  it("maneja limpiamente respuestas HTTP 422/500 y errores de red sin lanzar ni devolver undefined", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ ok: false, data: null, errors: ["Dato inválido"], warnings: [] })
      })
    );
    const err422 = await calcularFisicas({ psG: -5 });
    expect(err422).toEqual({ ok: false, data: null, errors: ["Dato inválido"], warnings: [] });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          detail: [{ loc: ["body", "humedadPct"], msg: "Input should be less than or equal to 500" }]
        })
      })
    );
    const errPydantic = await calcularFisicas({ psG: 100 });
    expect(errPydantic.ok).toBe(false);
    expect(errPydantic.data).toBeNull();
    expect(errPydantic.errors).toEqual(["humedadPct: Input should be less than or equal to 500"]);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
    const netErr = await calcularSpt({ lecturas: [] });
    expect(netErr.ok).toBe(false);
    expect(netErr.data).toBeNull();
    expect(netErr.errors[0]).toContain("Network down");
  });

  it("convierte unidades para UI correctamente", () => {
    expect(gCm3ToKgM3(1.75)).toBe(1750);
    expect(gCm3ToKnM3(2.0)).toBe(19.62);
    expect(mpaToKgCm2(0.3)).toBe(3);
    expect(mpaToKnM2(0.2)).toBe(200);
    expect(gCm3ToKgM3(null)).toBeNull();
  });
});
