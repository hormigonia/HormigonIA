import { describe, expect, it } from "vitest";
import {
  calcularPropiedadesFisicas,
  EJEMPLO_FISICAS_L3,
  findInvalidOutputs
} from "../../src/lib/suelos/index.js";

describe("Módulo 1: Propiedades Físicas y Modelo Trifásico (Lección 3)", () => {
  it("cumple el caso de prueba obligatorio de Lección 3 (D=5, h=10, Ps=365.75, gamma_s=2.7)", () => {
    const res = calcularPropiedadesFisicas(EJEMPLO_FISICAS_L3);
    expect(res.ok).toBe(true);
    expect(findInvalidOutputs(res)).toEqual([]);

    // Tolerancia ±0.2% según especificación
    expect(res.data.vtCm3).toBeCloseTo(196.35, 1);
    expect(res.data.vsCm3).toBeCloseTo(135.46, 2);
    expect(res.data.vpCm3).toBeCloseTo(60.89, 1);
    expect(res.data.nPct).toBeCloseTo(31.01, 1);
    expect(res.data.eDecimal).toBeCloseTo(0.4495, 3);
    expect(res.data.ePct).toBeCloseTo(44.95, 1);
  });

  it("calcula gamma_nat, humedad y saturación Sr cuando se informa Pt", () => {
    const res = calcularPropiedadesFisicas({
      diametroCm: 5,
      alturaCm: 10,
      psG: 365.75,
      gammaSGcm3: 2.7,
      ptG: 402.325 // Pw = 36.575 g -> w = 10% -> Sr = 36.575 / 60.887 ≈ 60.07%
    });
    expect(res.ok).toBe(true);
    expect(res.data.wPct).toBeCloseTo(10.0, 2);
    expect(res.data.srPct).toBeCloseTo(60.07, 0);
    expect(res.data.gammaNatGcm3).toBeCloseTo(402.325 / 196.3495, 3);
  });

  it("bloquea físicamente cuando Sr > 100%, Vs > Vt o Pt < Ps", () => {
    const srExceso = calcularPropiedadesFisicas({
      vtCm3: 100,
      psG: 180,
      gammaSGcm3: 2.7, // Vs = 66.67, Vp = 33.33
      ptG: 230 // Pw = 50 g -> Vw = 50 > Vp
    });
    expect(srExceso.ok).toBe(false);
    expect(srExceso.errors[0]).toContain("100%");

    const vsExceso = calcularPropiedadesFisicas({
      vtCm3: 100,
      psG: 300,
      gammaSGcm3: 2.7 // Vs = 111.11 > Vt
    });
    expect(vsExceso.ok).toBe(false);

    const ptMenor = calcularPropiedadesFisicas({
      vtCm3: 100,
      psG: 150,
      gammaSGcm3: 2.7,
      ptG: 140
    });
    expect(ptMenor.ok).toBe(false);
  });
});
