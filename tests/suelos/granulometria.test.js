import { describe, expect, it } from "vitest";
import {
  analizarGranulometria,
  clasificarGranulometriaDesdeParametros,
  EJEMPLO_GRANULOMETRIA_L6_PARAMETROS,
  EJEMPLO_GRANULOMETRIA_L7_UNE,
  findInvalidOutputs,
  interpolarDiametroLog
} from "../../src/lib/suelos/index.js";

describe("Módulo 3: Granulometría USCS / UNE (Lecciones 6 y 7)", () => {
  it("cumple el caso L6 (Cu≈39.38, Cc≈1.55) clasificando GW en UNE y SW en ASTM", () => {
    const resUne = clasificarGranulometriaDesdeParametros(EJEMPLO_GRANULOMETRIA_L6_PARAMETROS);
    expect(resUne.ok).toBe(true);
    expect(resUne.data.cu).toBeCloseTo(39.38, 1);
    expect(resUne.data.cc).toBeCloseTo(1.55, 2);
    expect(resUne.data.simbolo).toBe("GW");

    const resAstm = clasificarGranulometriaDesdeParametros({
      norma: "ASTM",
      d10: 0.16,
      d30: 1.25,
      d60: 6.3,
      gravaTotalPct: 41.5,
      arenaTotalPct: 56.5,
      finosPct: 2.0
    });
    expect(resAstm.ok).toBe(true);
    expect(resAstm.data.simbolo).toBe("SW");
  });

  it("cumple el caso L7 (UNE) obteniendo D10≈0.367, D30≈5.495, D60≈19.851, Cu≈54.1, Cc≈4.15 -> GP", () => {
    const res = analizarGranulometria(EJEMPLO_GRANULOMETRIA_L7_UNE);
    expect(res.ok).toBe(true);
    expect(findInvalidOutputs(res)).toEqual([]);
    expect(res.data.d10Mm).toBeCloseTo(0.367, 2);
    expect(res.data.d30Mm).toBeCloseTo(5.495, 1);
    expect(res.data.d60Mm).toBeCloseTo(19.851, 1);
    expect(res.data.cu).toBeCloseTo(54.1, 0);
    expect(res.data.cc).toBeCloseTo(4.15, 1);
    expect(res.data.simbolo).toBe("GP");
  });

  it("no extrapola D10/D30/D60 fuera del rango medido y alerta sedimentación si %Finos > 10% (Regla del Juez #4)", () => {
    const curva = [
      { aberturaMm: 2.0, pasantePct: 90 },
      { aberturaMm: 0.08, pasantePct: 22 }
    ];
    expect(interpolarDiametroLog(curva, 10)).toBeNull();

    const res = analizarGranulometria({
      norma: "UNE",
      tamices: [
        { tamiz: "2.0 mm", aberturaMm: 2.0, pasantePct: 90 },
        { tamiz: "0.40 mm", aberturaMm: 0.4, pasantePct: 48 },
        { tamiz: "0.08 mm", aberturaMm: 0.08, pasantePct: 22 }
      ]
    });
    expect(res.ok).toBe(true);
    expect(res.data.d10Mm).toBeNull();
    expect(res.data.cu).toBeNull();
    expect(res.data.requiereSedimentacion).toBe(true);
    expect(res.warnings.some((w) => w.toLowerCase().includes("sedimentación"))).toBe(true);
  });

  it("deriva al Módulo 2 (Atterberg) cuando %Finos > 50%", () => {
    const res = analizarGranulometria({
      norma: "ASTM",
      tamices: [
        { tamiz: "Nº 4", aberturaMm: 4.75, pasantePct: 98 },
        { tamiz: "Nº 200", aberturaMm: 0.075, pasantePct: 65 }
      ]
    });
    expect(res.ok).toBe(true);
    expect(res.data.esSueloFino).toBe(true);
    expect(res.data.requiereAtterberg).toBe(true);
  });
});
