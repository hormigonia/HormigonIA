import { describe, expect, it } from "vitest";
import {
  ajustarCurvaProctor,
  calcularPuntoProctor,
  EJEMPLO_PROCTOR_L10,
  evaluarControlCompactacionObra,
  findInvalidOutputs,
  PROCTOR_PRESETS
} from "../../src/lib/suelos/index.js";

describe("Módulo 6: Compactación – Proctor y Control en Obra (Lección 10)", () => {
  it("cumple el caso Punto 1 de Lección 10 (6925 g, 5230 g, V=1000, w=10.96% -> gamma_d≈1.53 g/cm³)", () => {
    const res = calcularPuntoProctor({
      pMoldeSueloAguaG: 6925,
      pMoldeG: 5230,
      humedadPct: 10.96
    }, 1000);
    expect(res.ok).toBe(true);
    expect(res.data.gammaDGcm3).toBeCloseTo(1.53, 2);
  });

  it("calcula humedad de submuestra correctamente y soporta presets editables UNE y ASTM/IRAM", () => {
    expect(PROCTOR_PRESETS.UNE_NORMAL.volumenMoldeCm3).toBe(1000);
    expect(PROCTOR_PRESETS.UNE_MODIFICADO.volumenMoldeCm3).toBe(2320);
    expect(PROCTOR_PRESETS.ASTM_ESTANDAR.golpesPorCapa).toBe(25);

    const pt = calcularPuntoProctor({
      pTaraG: 20,
      pTaraHumG: 140,
      pTaraSecG: 128, // Pw=12, Ps=108 -> w=11.11%
      pMoldeSueloAguaG: 6900,
      pMoldeG: 5000
    }, 944);
    expect(pt.ok).toBe(true);
    expect(pt.data.humedadPct).toBeCloseTo(11.11, 2);
  });

  it("ajusta curva Proctor completa y rechaza si < 3 puntos o faltan puntos a ambos lados del pico (Regla #5)", () => {
    const resCurva = ajustarCurvaProctor(EJEMPLO_PROCTOR_L10.puntos, EJEMPLO_PROCTOR_L10.opciones);
    expect(resCurva.ok).toBe(true);
    expect(findInvalidOutputs(resCurva)).toEqual([]);
    expect(resCurva.data.gammaDMaxGcm3).toBeGreaterThan(1.70);
    expect(resCurva.data.wOptPct).toBeGreaterThan(14);
    expect(resCurva.data.wOptPct).toBeLessThan(17);

    const soloRamaSeca = ajustarCurvaProctor([
      { humedadPct: 10, gammaDGcm3: 1.50 },
      { humedadPct: 12, gammaDGcm3: 1.62 },
      { humedadPct: 14, gammaDGcm3: 1.72 }
    ]);
    expect(soloRamaSeca.ok).toBe(false);
    expect(soloRamaSeca.errors[0]).toContain("ambos lados del pico");
  });

  it("cumple el caso de control de obra Lección 10 (D=6, h=10, P_nat=534.94, pérdida=63 g -> GC≈95.4% -> APROBADO)", () => {
    const res = evaluarControlCompactacionObra(EJEMPLO_PROCTOR_L10.controlObra);
    expect(res.ok).toBe(true);
    expect(findInvalidOutputs(res)).toEqual([]);
    expect(res.data.pSecG).toBeCloseTo(471.94, 2);
    expect(res.data.gammaDObraGcm3).toBeCloseTo(1.67, 2);
    expect(res.data.gradoCompactacionPct).toBeCloseTo(95.4, 1);
    expect(res.data.dictamen).toBe("APROBADO");

    const rechazado = evaluarControlCompactacionObra({
      ...EJEMPLO_PROCTOR_L10.controlObra,
      pNatG: 500,
      perdidaAguaG: 70
    });
    expect(rechazado.ok).toBe(true);
    expect(rechazado.data.dictamen).toBe("RECHAZADO");
  });
});
