import { describe, expect, it } from "vitest";
import {
  calcularIndiceConsistencia,
  calcularLimiteLiquido,
  calcularLimitePlastico,
  EJEMPLO_ATTERBERG_L4,
  EJEMPLO_ATTERBERG_L5,
  evaluarAtterberg,
  findInvalidOutputs
} from "../../src/lib/suelos/index.js";

describe("Módulo 2: Límites de Atterberg, Casagrande e Índice de Consistencia (Lecciones 4 y 5)", () => {
  it("cumple el caso obligatorio L4 ((37,15), (28,22), (19,26), (13,33); LP=5.42 -> CL)", () => {
    const res = evaluarAtterberg(EJEMPLO_ATTERBERG_L4);
    expect(res.ok).toBe(true);
    expect(findInvalidOutputs(res)).toEqual([]);
    expect(res.data.llPct).toBeGreaterThan(20);
    expect(res.data.llPct).toBeLessThan(26);
    expect(res.data.lpPct).toBeCloseTo(5.42, 2);
    expect(res.data.ipPct).toBeCloseTo(res.data.llPct - 5.42, 2);
    expect(res.data.clasificacionCasagrande.simbolo).toBe("CL");
    expect(res.data.consistencia).not.toBeNull();
    expect(res.data.consistencia.estado).toBe("Firme");
  });

  it("cumple el caso obligatorio L5 ((30,30) y (17,45), LP=17.29 -> CL; lineal LL≈35.77%)", () => {
    const res = evaluarAtterberg(EJEMPLO_ATTERBERG_L5);
    expect(res.ok).toBe(true);
    expect(res.data.llPct).toBeCloseTo(35.77, 2);
    expect(res.data.ipPct).toBeCloseTo(18.48, 2);
    expect(res.data.clasificacionCasagrande.simbolo).toBe("CL");

    // También verifica métodos ASTM y UNE para los mismos datos
    const resAstm = calcularLimiteLiquido(EJEMPLO_ATTERBERG_L5.puntosLL, { metodo: "astm" });
    const resUne = calcularLimiteLiquido(EJEMPLO_ATTERBERG_L5.puntosLL, { metodo: "une" });
    expect(resAstm.ok).toBe(true);
    expect(resUne.ok).toBe(true);
    expect(resAstm.data.llPct).toBeGreaterThan(33);
    expect(resUne.data.llPct).toBeGreaterThan(33);
  });

  it("calcula LP desde pesadas de recipientes", () => {
    const res = calcularLimitePlastico([
      { pesoRecipiente: 10, pesoRecipienteHumedo: 16.0, pesoRecipienteSeco: 15.0 }, // w = 20%
      { pesoRecipiente: 10, pesoRecipienteHumedo: 16.2, pesoRecipienteSeco: 15.0 }, // w = 24%
      { pesoRecipiente: 10, pesoRecipienteHumedo: 16.1, pesoRecipienteSeco: 15.0 }  // w = 22%
    ]);
    expect(res.ok).toBe(true);
    expect(res.data.lpPct).toBeCloseTo(22.0, 2);
  });

  it("alerta y bloquea cuando LP > LL para evitar IP negativo (Regla del Juez #3)", () => {
    const res = evaluarAtterberg({ llPct: 22.0, lpPct: 28.0 });
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain("LP");
    expect(res.errors[0]).toContain("negativo");
  });

  it("maneja correctamente IC cuando IP = 0 sin devolver Infinity ni NaN", () => {
    const res = calcularIndiceConsistencia(20, 0, 15);
    expect(res.ok).toBe(true);
    expect(res.data.ic).toBeNull();
    expect(findInvalidOutputs(res)).toEqual([]);
  });
});
