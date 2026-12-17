import { describe, expect, it } from "vitest";
import {
  CIRSOC_RAS_REGIONES_A2_2_2,
  CIRSOC_TABLA_3_5_GRUESO,
  calcularCompensacionLfag,
  clasificarReactividadRasPorEnsayo,
  evaluarRasAnexoA22,
  verificarFormaAbrasionCirsoc,
  verificarGranulometriaFinoCirsoc,
  verificarHusoGruesoCirsoc
} from "../src/lib/cirsoc200_24_aridos.js";

describe("CIRSOC 200-24 Etapa 2 — Áridos Cap. 3 y RAS Anexo A2-2", () => {
  it("calcula compensación de finos pasa Nº 200 LFAG (art. 3.2.4.3.c, Tablas 3.4 y 3.6)", () => {
    // PFAF = 40%, CFAF = 2,0%, uso general (LFAF = 5,0%) -> 1 + 40*(5 - 2)/(100 - 40) = 1 + 120/60 = 3,00%
    const res = calcularCompensacionLfag({
      pfafPct: 40,
      cfafPct: 2.0,
      cfagPct: 2.5,
      desgasteSuperficial: false,
      arenaTrituracion: false,
      tipoGrueso: "piedra_partida"
    });
    expect(res.ok).toBe(true);
    expect(res.data.lfafPct).toBe(5.0);
    expect(res.data.lfagFormulaPct).toBeCloseTo(3.0, 5);
    expect(res.data.lfagAdmisiblePct).toBeCloseTo(3.0, 5);
    expect(res.data.cumpleGrueso).toBe(true);

    // Desgaste superficial (3,0%) + arena de trituración (+2,0%) -> LFAF = 5,0%
    // Grava base = 1,0%; si CFAF > LFAF no permite compensación y alerta
    const failArena = calcularCompensacionLfag({
      pfafPct: 40,
      cfafPct: 6.0,
      cfagPct: 1.5,
      desgasteSuperficial: true,
      arenaTrituracion: false,
      tipoGrueso: "grava"
    });
    expect(failArena.ok).toBe(true);
    expect(failArena.data.lfafPct).toBe(3.0);
    expect(failArena.data.arenaCumple).toBe(false);
    expect(failArena.data.lfagAdmisiblePct).toBe(1.0);
    expect(failArena.data.cumpleGrueso).toBe(false);
    expect(failArena.warnings.length).toBeGreaterThan(0);
  });

  it("detecta monogranularidad (> 45% retenido entre tamices) y variación de MF > ±0,20", () => {
    const res = verificarGranulometriaFinoCirsoc({
      mf: 2.15,
      mfDosificacion: 2.65,
      retenidosParcialesPct: [
        { tamiz: "1,18 mm", pct: 20.0 },
        { tamiz: "0,60 mm", pct: 52.0 },
        { tamiz: "0,30 mm", pct: 28.0 }
      ]
    });
    expect(res.ok).toBe(true);
    expect(res.data.mfEnRango).toBe(false);
    expect(res.data.superaVariacionMf).toBe(true);
    expect(res.data.esMonogranular).toBe(true);
    expect(res.data.tamicesExcedidos).toHaveLength(1);
    expect(res.warnings.some((w) => w.includes("45%"))).toBe(true);
    expect(res.warnings.some((w) => w.includes("±0,20"))).toBe(true);
  });

  it("expone los 7 husos de Tabla 3.5 y valida límites de lajosidad/elongación/LA para H-50", () => {
    expect(Object.keys(CIRSOC_TABLA_3_5_GRUESO)).toHaveLength(7);
    const husoOk = verificarHusoGruesoCirsoc("190_475", { 26.5: 100, 19.0: 95, 9.5: 38, 4.75: 5, 2.36: 1 });
    expect(husoOk.data.cumpleHuso).toBe(true);

    // H-50 endurece lajosidad <= 25% y elongación <= 40%; expuesto a abrasión LA <= 30%
    const h50Fail = verificarFormaAbrasionCirsoc({
      losAngelesPct: 34,
      lajosidadPct: 27,
      elongacionPct: 42,
      expuestoAbrasion: true,
      fcMpa: 50
    });
    expect(h50Fail.ok).toBe(true);
    expect(h50Fail.data.limites).toEqual({
      losAngelesMaxPct: 30,
      lajosidadMaxPct: 25,
      elongacionMaxPct: 40
    });
    expect(h50Fail.data.resultados).toEqual({
      cumpleLA: false,
      cumpleLajas: false,
      cumpleElong: false
    });
    expect(h50Fail.warnings).toHaveLength(3);
  });

  it("ejecuta flujo completo RAS Anexo A2-2: Olavarría R2 + húmedo + S3 -> Nivel Y -> 1,8 kg Na2Oeq/m³", () => {
    const olavarria = evaluarRasAnexoA22({
      modo: "region",
      regionId: "buenos_aires_olavarria",
      exposicion: "humedo_sumergido",
      claseEstructura: "S3",
      alcalisCemento: "070_100"
    });
    expect(olavarria.ok).toBe(true);
    expect(olavarria.data.reactividad).toBe("R2");
    expect(olavarria.data.riesgo).toBe(4);
    expect(olavarria.data.nivelPrevencion).toBe("Y");
    expect(olavarria.data.topeAlcalisKgM3).toBe(1.8);
    expect(olavarria.data.adicionesMinPct.cenizaVolante).toBe(25);

    // Mismo escenario con cemento de alto álcali (1,00–1,25%, Tabla A2-2.9) sube adición
    const altoAlcali = evaluarRasAnexoA22({
      modo: "region",
      regionId: "buenos_aires_olavarria",
      exposicion: "humedo_sumergido",
      claseEstructura: "S3",
      alcalisCemento: "100_125"
    });
    expect(altoAlcali.data.adicionesMinPct.cenizaVolante).toBe(30);
    expect(altoAlcali.data.adicionesMinPct.escoria).toBe(60);

    // Sin datos -> R3 por defecto + advertencia
    expect(CIRSOC_RAS_REGIONES_A2_2_2.some((r) => r.id === "sin_datos" && r.reactividad === "R3")).toBe(true);
    const sinDatos = evaluarRasAnexoA22({ modo: "region", regionId: "sin_datos", exposicion: "humedo_sumergido", claseEstructura: "S4" });
    expect(sinDatos.data.reactividad).toBe("R3");
    expect(sinDatos.data.nivelPrevencion).toBe("ZZ");
    expect(sinDatos.warnings.length).toBeGreaterThan(0);

    // Clasificación por ensayo IRAM 1674 e IRAM 1700
    expect(clasificarReactividadRasPorEnsayo({ metodo: "IRAM_1674", expansionPct: 0.08 }).data.reactividad).toBe("R0");
    expect(clasificarReactividadRasPorEnsayo({ metodo: "IRAM_1674", expansionPct: 0.35 }).data.reactividad).toBe("R2");
    expect(clasificarReactividadRasPorEnsayo({ metodo: "IRAM_1700_60C", expansionPct: 0.25 }).data.reactividad).toBe("R3");
  });
});
