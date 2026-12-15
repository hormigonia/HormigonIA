import { describe, expect, it } from "vitest";
import {
  ajustarCurvaProctor,
  analizarGranulometria,
  calcularLimiteLiquido,
  calcularLimitePlastico,
  calcularPropiedadesFisicas,
  clasificarCasagrande,
  clasificarGranulometriaDesdeParametros,
  clasificarTerrenoCTE,
  consultarPresionAdmisible,
  evaluarAtterberg,
  evaluarControlCompactacionObra,
  evaluarPuntoSPT,
  findInvalidOutputs,
  gCm3ToKgM3,
  gCm3ToKnM3,
  mpaToKgCm2,
  mpaToKnM2,
  planificarReconocimientoCTE,
  procesarPerfilSPT,
  roundSafe,
  toFiniteNumber
} from "../../src/lib/suelos/index.js";

describe("Validadores, conversiones e invariantes sin NaN/Infinity/undefined", () => {
  it("parsea números y cadenas con coma decimal de forma segura", () => {
    expect(toFiniteNumber("12,5")).toBe(12.5);
    expect(toFiniteNumber("")).toBeNull();
    expect(toFiniteNumber(NaN, -1)).toBe(-1);
    expect(toFiniteNumber(Infinity)).toBeNull();
    expect(roundSafe(3.14159, 2)).toBe(3.14);
    expect(roundSafe(NaN, 2)).toBeNull();
  });

  it("convierte unidades explícitamente para renderizado UI", () => {
    expect(gCm3ToKgM3(1.75)).toBe(1750);
    expect(gCm3ToKnM3(2.0)).toBe(19.62);
    expect(mpaToKgCm2(0.3)).toBe(3);
    expect(mpaToKnM2(0.2)).toBe(200);
  });

  it("ninguna función devuelve NaN, Infinity o undefined ante entradas vacías, ceros o negativos", () => {
    const casosBorde = [undefined, null, {}, { diametroCm: 0, alturaCm: -5, psG: "" }];

    for (const c of casosBorde) {
      expect(findInvalidOutputs(clasificarTerrenoCTE(c))).toEqual([]);
      expect(findInvalidOutputs(consultarPresionAdmisible(c))).toEqual([]);
      expect(findInvalidOutputs(calcularPropiedadesFisicas(c))).toEqual([]);
      expect(findInvalidOutputs(evaluarAtterberg(c))).toEqual([]);
      expect(findInvalidOutputs(analizarGranulometria(c))).toEqual([]);
      expect(findInvalidOutputs(clasificarGranulometriaDesdeParametros(c))).toEqual([]);
      expect(findInvalidOutputs(planificarReconocimientoCTE(c))).toEqual([]);
      expect(findInvalidOutputs(evaluarPuntoSPT(c))).toEqual([]);
      expect(findInvalidOutputs(procesarPerfilSPT(c))).toEqual([]);
      expect(findInvalidOutputs(ajustarCurvaProctor(c))).toEqual([]);
      expect(findInvalidOutputs(evaluarControlCompactacionObra(c))).toEqual([]);
    }

    expect(findInvalidOutputs(calcularLimitePlastico([]))).toEqual([]);
    expect(findInvalidOutputs(calcularLimiteLiquido([]))).toEqual([]);
    expect(findInvalidOutputs(clasificarCasagrande(-1, -1))).toEqual([]);
  });
});
