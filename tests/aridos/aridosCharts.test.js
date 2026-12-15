import { describe, expect, it } from "vitest";
import {
  buildArenaHusoBands,
  computeLocalGranulometryMeta,
  resolveArenaFinosCeilingPct
} from "../../src/components/aridos/aridosCharts.js";

describe("aridosCharts helpers", () => {
  it("resuelve techos de finos de arena 6% / 10% / 16%", () => {
    expect(resolveArenaFinosCeilingPct("rodado_rio", "rodado")).toBe(6);
    expect(resolveArenaFinosCeilingPct("triturado_granitico", "rodado")).toBe(10);
    expect(resolveArenaFinosCeilingPct("triturado_calizo", "machaqueo")).toBe(16);
    expect(resolveArenaFinosCeilingPct("", "machaqueo")).toBe(16);
  });

  it("construye bandas de huso de arena diferenciando ASTM y UNE", () => {
    const astm = buildArenaHusoBands("ASTM", 6);
    expect(astm[0].aberturaMm).toBe(0.075);
    expect(astm[0].maxPct).toBe(6);
    expect(astm[astm.length - 1].aberturaMm).toBe(9.5);

    const une = buildArenaHusoBands("UNE", 16);
    expect(une[0].aberturaMm).toBe(0.063);
    expect(une[0].maxPct).toBe(16);
    expect(une[une.length - 1].aberturaMm).toBe(4.0);
  });

  it("clasifica curva continua, fraccion d/D y cumplimiento de huso para arena", () => {
    const tablaContinua = [
      { aberturaMm: 9.5, tamiz: '3/8"', retenidoParcialPct: 0, retenidoAcumuladoPct: 0, pasanteAcumuladoPct: 100 },
      { aberturaMm: 4.75, tamiz: "N° 4", retenidoParcialPct: 2.5, retenidoAcumuladoPct: 2.5, pasanteAcumuladoPct: 97.5 },
      { aberturaMm: 2.36, tamiz: "N° 8", retenidoParcialPct: 11.5, retenidoAcumuladoPct: 14, pasanteAcumuladoPct: 86 },
      { aberturaMm: 1.18, tamiz: "N° 16", retenidoParcialPct: 24, retenidoAcumuladoPct: 38, pasanteAcumuladoPct: 62 },
      { aberturaMm: 0.6, tamiz: "N° 30", retenidoParcialPct: 28, retenidoAcumuladoPct: 66, pasanteAcumuladoPct: 34 },
      { aberturaMm: 0.3, tamiz: "N° 50", retenidoParcialPct: 20, retenidoAcumuladoPct: 86, pasanteAcumuladoPct: 14 },
      { aberturaMm: 0.15, tamiz: "N° 100", retenidoParcialPct: 11, retenidoAcumuladoPct: 97, pasanteAcumuladoPct: 3 },
      { aberturaMm: 0.075, tamiz: "N° 200", retenidoParcialPct: 2, retenidoAcumuladoPct: 99, pasanteAcumuladoPct: 1 },
      { aberturaMm: 0, tamiz: "Fondo", retenidoParcialPct: 1, retenidoAcumuladoPct: 100, pasanteAcumuladoPct: 0 }
    ];

    const meta = computeLocalGranulometryMeta({
      tabla: tablaContinua,
      tipoArido: "arena",
      norma: "ASTM",
      aathType: "rodado_rio",
      finosType: "rodado",
      muestraTotalG: 1000
    });

    expect(meta.ensayado).toBe(true);
    expect(meta.tipoCurva).toBe("continua");
    expect(meta.dMaxMm).toBe(2.36);
    expect(meta.dMinMm).toBe(0.3);
    expect(meta.fraccion).toBe("0.3/2.36 mm");
    expect(meta.finosCeilingPct).toBe(6);
    expect(meta.fueraDeBandaCount).toBe(0);
  });

  it("detecta curvas discontinua y unimodular", () => {
    const discontinua = computeLocalGranulometryMeta({
      tipoArido: "grava",
      norma: "ASTM",
      muestraTotalG: 1000,
      tabla: [
        { aberturaMm: 25, retenidoParcialPct: 30, retenidoAcumuladoPct: 30, pasanteAcumuladoPct: 70 },
        { aberturaMm: 19, retenidoParcialPct: 20, retenidoAcumuladoPct: 50, pasanteAcumuladoPct: 50 },
        { aberturaMm: 12.5, retenidoParcialPct: 0.5, retenidoAcumuladoPct: 50.5, pasanteAcumuladoPct: 49.5 },
        { aberturaMm: 9.5, retenidoParcialPct: 25, retenidoAcumuladoPct: 75.5, pasanteAcumuladoPct: 24.5 },
        { aberturaMm: 4.75, retenidoParcialPct: 24.5, retenidoAcumuladoPct: 100, pasanteAcumuladoPct: 0 }
      ]
    });
    expect(discontinua.tipoCurva).toBe("discontinua");

    const unimodular = computeLocalGranulometryMeta({
      tipoArido: "grava",
      norma: "UNE",
      muestraTotalG: 1000,
      tabla: [
        { aberturaMm: 31.5, retenidoParcialPct: 5, retenidoAcumuladoPct: 5, pasanteAcumuladoPct: 95 },
        { aberturaMm: 16, retenidoParcialPct: 82, retenidoAcumuladoPct: 87, pasanteAcumuladoPct: 13 },
        { aberturaMm: 8, retenidoParcialPct: 13, retenidoAcumuladoPct: 100, pasanteAcumuladoPct: 0 }
      ]
    });
    expect(unimodular.tipoCurva).toBe("unimodular");
  });
});
