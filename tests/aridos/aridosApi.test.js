import { afterEach, describe, expect, it, vi } from "vitest";
import {
  calcularMezclaFuller,
  consolidarIteracionesArido,
  evaluarArido,
  obtenerEjemplosAridos
} from "../../src/lib/aridosApi.js";

describe("Cliente API /api/aridos/*", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== "undefined") {
      delete window.HORMIGONIA_API_BASE;
    }
  });

  it("invoca los 4 endpoints POST/GET devolviendo el contrato uniforme", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, data: { mocked: true }, errors: [], warnings: [] })
    });
    vi.stubGlobal("fetch", fetchMock);

    await evaluarArido({ tipoArido: "arena" });
    await consolidarIteracionesArido({ iteraciones: [{ rhoConjKgDm3: 1.5 }] });
    await calcularMezclaFuller({ aridos: [{ mg: 3.33 }, { mg: 8.79 }] });
    const ej = await obtenerEjemplosAridos();

    expect(ej.ok).toBe(true);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "/api/aridos/evaluar",
      "/api/aridos/iteraciones",
      "/api/aridos/fuller",
      "/api/aridos/ejemplos"
    ]);
    expect(fetchMock.mock.calls[3][1].method).toBe("GET");
  });

  it("maneja HTTP 422/500 y errores de red devolviendo contrato seguro sin lanzar", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({ ok: false, data: null, errors: ["Dato negativo"], warnings: [] })
      })
    );

    const bad = await evaluarArido({ mRecG: -1 });
    expect(bad).toEqual({
      ok: false,
      data: null,
      errors: ["Dato negativo"],
      warnings: []
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 422,
        json: async () => ({
          detail: [{ loc: ["body", "dFullerMm"], msg: "Input should be greater than or equal to 1" }]
        })
      })
    );
    const badPydantic = await calcularMezclaFuller({ dFullerMm: 0.2 });
    expect(badPydantic.ok).toBe(false);
    expect(badPydantic.data).toBeNull();
    expect(badPydantic.errors).toEqual(["dFullerMm: Input should be greater than or equal to 1"]);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));
    const netErr = await calcularMezclaFuller({});
    expect(netErr.ok).toBe(false);
    expect(netErr.data).toBeNull();
    expect(netErr.errors[0]).toContain("Error de conexión");
  });
});
