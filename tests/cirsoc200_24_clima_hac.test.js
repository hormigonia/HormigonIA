import { describe, expect, it } from "vitest";
import {
  calcularEvaporacionSuperficialCirsoc,
  calcularTemperaturaMezclaCirsoc,
  evaluarConsistenciaCirsoc,
  evaluarSuccionYPenetracionCirsoc,
  obtenerTopeClorurosTabla26,
  verificarHacCirsoc
} from "../src/lib/cirsoc200_24_clima_hac.js";

describe("CIRSOC 200-24 Etapa 3 — Clima, Durabilidad Avanzada y HAC", () => {
  it("calcula temperatura de mezcla con y sin hielo en escamas + Ec. 5-2 agregados congelados", () => {
    const sinHielo = calcularTemperaturaMezclaCirsoc({
      pc: 350,
      tc: 40,
      paf: 780,
      taf: 30,
      pag: 1050,
      tag: 30,
      pa: 170,
      ta: 28,
      ph: 0,
      menorDimensionCm: 40
    });
    expect(sinHielo.ok).toBe(true);
    expect(sinHielo.data.tempMezclaC).toBeGreaterThan(29);
    expect(sinHielo.data.cumpleTiempoCalido).toBe(true);

    // Con hielo en escamas Ph = 50 kg y Pa = 120 kg baja fuertemente la temperatura
    const conHielo = calcularTemperaturaMezclaCirsoc({
      pc: 350,
      tc: 40,
      paf: 780,
      taf: 30,
      pag: 1050,
      tag: 30,
      pa: 120,
      ta: 28,
      ph: 50,
      menorDimensionCm: 40
    });
    expect(conHielo.ok).toBe(true);
    expect(conHielo.data.usoHieloEscamas).toBe(true);
    expect(conHielo.data.tempMezclaC).toBeLessThan(sinHielo.data.tempMezclaC - 5);

    // Ec. 5-2 con agregados a < 0 °C y verificación Tabla 5.1 (< 30 cm exige >= 13 °C)
    const frio = calcularTemperaturaMezclaCirsoc({
      pc: 350,
      tc: 10,
      paf: 780,
      taf: -2,
      pag: 1050,
      tag: 2,
      pafs: 25,
      pags: 5,
      pa: 145,
      ta: 35,
      ph: 0,
      menorDimensionCm: 25
    });
    expect(frio.ok).toBe(true);
    expect(frio.data.aplicoEc52Congelado).toBe(true);
    expect(frio.data.tMinFrioC).toBe(13);
    expect(frio.data.cumpleTiempoFrio).toBe(false);
    expect(frio.warnings.some((w) => w.includes("Ec. 5-2"))).toBe(true);
  });

  it("calcula tasa de evaporación Ec. 5-4 (normal vs crítica >= 1,0 kg/m²·h)", () => {
    const normal = calcularEvaporacionSuperficialCirsoc({ thC: 20, taC: 22, hrPct: 70, vientoKmh: 10 });
    expect(normal.ok).toBe(true);
    expect(normal.data.evaporacionKgM2H).toBeLessThan(0.5);
    expect(normal.data.nivelRiesgo).toBe("normal");

    const critico = calcularEvaporacionSuperficialCirsoc({ thC: 32, taC: 35, hrPct: 20, vientoKmh: 35 });
    expect(critico.ok).toBe(true);
    expect(critico.data.evaporacionKgM2H).toBeGreaterThanOrEqual(1.0);
    expect(critico.data.nivelRiesgo).toBe("critico");
    expect(critico.warnings.length).toBeGreaterThan(0);
  });

  it("valida topes de cloruros Tabla 2.6, succión capilar IRAM 1871 y consistencia Tablas 4.1-4.2", () => {
    expect(obtenerTopeClorurosTabla26({ tipoHormigon: "sin_armar" }).data.limitePct).toBe(1.2);
    expect(obtenerTopeClorurosTabla26({ tipoHormigon: "armado_normal", exposicion: "A2" }).data.limitePct).toBe(0.3);
    expect(obtenerTopeClorurosTabla26({ tipoHormigon: "armado_normal", exposicion: "CL2" }).data.limitePct).toBe(0.15);
    expect(obtenerTopeClorurosTabla26({ tipoHormigon: "armado_vapor", exposicion: "A1" }).data.limitePct).toBe(0.1);
    expect(obtenerTopeClorurosTabla26({ tipoHormigon: "pretensado", exposicion: "A1" }).data.limitePct).toBe(0.06);

    const clFail = obtenerTopeClorurosTabla26({
      tipoHormigon: "armado_normal",
      exposicion: "M2",
      clorurosMedidosPct: 0.22
    });
    expect(clFail.data.cumple).toBe(false);

    const sucOk = evaluarSuccionYPenetracionCirsoc({ amc: 0.45, s025: 110, s05: 3.8, penMaxMm: 42, penMediaMm: 25 });
    expect(sucOk.data.cumpleSuccion).toBe(true);
    expect(sucOk.data.cumplePenetracion).toBe(true);

    const sucFail = evaluarSuccionYPenetracionCirsoc({ amc: 0.45, s025: 135, s05: 4.5, penMaxMm: 55, penMediaMm: 35 });
    expect(sucFail.data.cumpleSuccion).toBe(false);
    expect(sucFail.data.cumplePenetracion).toBe(false);

    expect(evaluarConsistenciaCirsoc({ claseConsistencia: "muy_fluida", valorNominalCm: 62, valorMedidoCm: 63.5 }).data.cumpleTolerancia).toBe(true);
    expect(evaluarConsistenciaCirsoc({ claseConsistencia: "fluida", valorNominalCm: 16, valorMedidoCm: 20 }).data.cumpleTolerancia).toBe(false);
  });

  it("verifica HAC art. 9.2 (conforme vs rechazo por Anillo J > 50 mm o IEV = 2)", () => {
    const conforme = verificarHacCirsoc({
      tipoElemento: "vertical_comun",
      extendidoMm: 640,
      iev: 0,
      hormigonVisto: true,
      conoInvertido: false,
      t50Seg: 3.2,
      anilloJMm: 615,
      altaCongestion: false,
      segregacionEstaticaPct: 6.5,
      tmnMm: 19
    });
    expect(conforme.ok).toBe(true);
    expect(conforme.data.conforme).toBe(true);
    expect(conforme.data.estado).toBe("CONFORME");

    const rechazoAnillo = verificarHacCirsoc({
      tipoElemento: "vertical_comun",
      extendidoMm: 650,
      iev: 1,
      anilloJMm: 585,
      altaCongestion: false,
      tmnMm: 19
    });
    expect(rechazoAnillo.data.conforme).toBe(false);
    expect(rechazoAnillo.data.cumpleAnilloJ).toBe(false);

    const rechazoIev = verificarHacCirsoc({
      tipoElemento: "denso_o_visto",
      extendidoMm: 700,
      iev: 2,
      anilloJMm: 690,
      altaCongestion: true,
      tmnMm: 19
    });
    expect(rechazoIev.data.conforme).toBe(false);
    expect(rechazoIev.data.cumpleIev).toBe(false);
  });
});
