import { describe, expect, it } from "vitest";
import {
  EJEMPLO_SPT_L9,
  evaluarPuntoSPT,
  findInvalidOutputs,
  procesarPerfilSPT
} from "../../src/lib/suelos/index.js";

describe("Módulo 5: Ensayo de Penetración Estándar – SPT (Lección 9)", () => {
  it("cumple el caso z=5.0 m (10/13/16) -> N_SPT=29 excluyendo N0_15", () => {
    const res = evaluarPuntoSPT({ profundidadM: 5.0, n0_15: 10, n15_30: 13, n30_45: 16 });
    expect(res.ok).toBe(true);
    expect(res.data.esRechazo).toBe(false);
    expect(res.data.nSpt).toBe(29);
    expect(res.data.resultado).toBe(29);
    expect(res.data.valorGrafico).toBe(29);
  });

  it('cumple el caso z=12.5 m (20/45/51) -> "R" graficado como 100', () => {
    const res = evaluarPuntoSPT({ profundidadM: 12.5, n0_15: 20, n15_30: 45, n30_45: 51 });
    expect(res.ok).toBe(true);
    expect(res.data.esRechazo).toBe(true);
    expect(res.data.resultado).toBe("R");
    expect(res.data.nSpt).toBeNull();
    expect(res.data.valorGrafico).toBe(100);
  });

  it('detecta rechazo también si N0_15 >= 50', () => {
    const res = evaluarPuntoSPT({ profundidadM: 1.5, n0_15: 50, n15_30: 5, n30_45: 5 });
    expect(res.ok).toBe(true);
    expect(res.data.esRechazo).toBe(true);
    expect(res.data.resultado).toBe("R");
    expect(res.data.valorGrafico).toBe(100);
  });

  it("procesa perfil SPT completo ordenado por profundidad sin salidas inválidas", () => {
    const perfil = procesarPerfilSPT([...EJEMPLO_SPT_L9].reverse());
    expect(perfil.ok).toBe(true);
    expect(findInvalidOutputs(perfil)).toEqual([]);
    expect(perfil.data.puntos[0].profundidadM).toBe(2.0);
    expect(perfil.data.puntos[1].nSpt).toBe(29);
    expect(perfil.data.puntos[3].resultado).toBe("R");
    expect(perfil.data.serieGrafico[3].x).toBe(100);
    expect(perfil.data.resumen.cantidadRechazos).toBe(1);
  });
});
