import { describe, expect, it } from "vitest";
import {
  determinarTipoConstruccion,
  EJEMPLO_RECONOCIMIENTO_C2_T1,
  findInvalidOutputs,
  planificarReconocimientoCTE
} from "../../src/lib/suelos/index.js";

describe("Módulo 4: Planificación de Reconocimiento CTE DB-SE-C (Lección 8)", () => {
  it("aplica exactamente el caso de referencia C2 + T1 -> d_max = 30 m, P = 12 m, mínimo 3 puntos", () => {
    const res = planificarReconocimientoCTE(EJEMPLO_RECONOCIMIENTO_C2_T1);
    expect(res.ok).toBe(true);
    expect(findInvalidOutputs(res)).toEqual([]);
    expect(res.data.dMaxM).toBe(30);
    expect(res.data.profundidadMinM).toBe(12);
    expect(res.data.puntosMinimosAbsolutos).toBe(3);
    expect(res.data.puntosRecomendados).toBeGreaterThanOrEqual(3);
    expect(res.data.metodoReconocimiento).toBe("Sondeo Mecánico");
  });

  it("selecciona Calicata / Pozo solo si prof < 4 m, sin nivel freático, excavable y sin SPT/inalteradas", () => {
    const resCalicata = planificarReconocimientoCTE({
      grupoTerreno: "T1",
      tipoConstruccion: "C0",
      profundidadPrevistaM: 3.0,
      nivelFreatico: false,
      terrenoExcavable: true,
      requiereSPT: false,
      requiereMuestrasInalteradas: false
    });
    expect(resCalicata.ok).toBe(true);
    expect(resCalicata.data.esCalicata).toBe(true);
    expect(resCalicata.data.metodoReconocimiento).toBe("Calicata / Pozo");
    expect(resCalicata.warnings.some((w) => w.includes("entibar"))).toBe(true);

    const resConFreatico = planificarReconocimientoCTE({
      grupoTerreno: "T1",
      tipoConstruccion: "C0",
      profundidadPrevistaM: 2.5,
      nivelFreatico: true,
      terrenoExcavable: true,
      requiereSPT: false
    });
    expect(resConFreatico.data.esCalicata).toBe(false);
    expect(resConFreatico.data.metodoReconocimiento).toBe("Sondeo Mecánico");
  });

  it("invalida el cuadro estándar en T3 y deduce C0–C4 desde plantas/superficie", () => {
    expect(determinarTipoConstruccion({ plantas: 2, superficieM2: 180 })).toBe("C0");
    expect(determinarTipoConstruccion({ plantas: 2, superficieM2: 450 })).toBe("C1");
    expect(determinarTipoConstruccion({ plantas: 6 })).toBe("C2");
    expect(determinarTipoConstruccion({ plantas: 15 })).toBe("C3");
    expect(determinarTipoConstruccion({ plantas: 25 })).toBe("C4");

    const resT3 = planificarReconocimientoCTE({ grupoTerreno: "T3", tipoConstruccion: "C2" });
    expect(resT3.ok).toBe(true);
    expect(resT3.data.aplicaCuadroEstandar).toBe(false);
    expect(resT3.data.dMaxM).toBeNull();
  });
});
