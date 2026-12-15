import { describe, expect, it } from "vitest";
import {
  AVISO_PRESIONES_ADMISIBLES,
  clasificarTerrenoCTE,
  consultarPresionAdmisible,
  findInvalidOutputs
} from "../../src/lib/suelos/index.js";

describe("Módulo 0 y 0B: Clasificador CTE T1/T2/T3 y Presiones Admisibles", () => {
  it("clasifica como T1 cuando el terreno es homogéneo y sin condicionantes", () => {
    const res = clasificarTerrenoCTE({
      variabilidad: "baja",
      cimentacionHabitual: "directa",
      rellenoAntropicoEspesorM: 0,
      pendienteGrados: 4
    });
    expect(res.ok).toBe(true);
    expect(res.data.grupoTerreno).toBe("T1");
    expect(res.data.aplicaCuadroEstandarCte).toBe(true);
    expect(res.data.suelo_salino_o_agresivo).toBe(false);
    expect(findInvalidOutputs(res)).toEqual([]);
  });

  it("clasifica como T2 cuando hay relleno antrópico <= 3.0 m o variabilidad media", () => {
    const res = clasificarTerrenoCTE({
      variabilidad: "media",
      rellenoAntropicoEspesorM: 2.5
    });
    expect(res.ok).toBe(true);
    expect(res.data.grupoTerreno).toBe("T2");
    expect(res.data.motivosT2.length).toBeGreaterThanOrEqual(2);
  });

  it("detecta T3 automáticamente ante relleno > 3.0 m o pendiente > 15°", () => {
    const resRelleno = clasificarTerrenoCTE({ rellenoAntropicoEspesorM: 3.5 });
    expect(resRelleno.ok).toBe(true);
    expect(resRelleno.data.grupoTerreno).toBe("T3");
    expect(resRelleno.data.aplicaCuadroEstandarCte).toBe(false);

    const resPendiente = clasificarTerrenoCTE({ pendienteGrados: 18 });
    expect(resPendiente.ok).toBe(true);
    expect(resPendiente.data.grupoTerreno).toBe("T3");
  });

  it("activa T3, sugerencias Lambe/edómetro para suelos expansivos y flag suelo_salino_o_agresivo", () => {
    const res = clasificarTerrenoCTE({
      suelosExpansivos: true,
      presenciaSalesSolubles: true,
      phSolucionSaturada: 7.9
    });
    expect(res.ok).toBe(true);
    expect(res.data.grupoTerreno).toBe("T3");
    expect(res.data.suelo_salino_o_agresivo).toBe(true);
    expect(res.data.alertaHormigon).toContain("Hormigón");
    expect(res.data.ensayosSugeridos.some((e) => e.includes("Lambe"))).toBe(true);
    expect(res.data.ensayosSugeridos.some((e) => e.includes("edómetro"))).toBe(true);
  });

  it("activa flag suelo_salino_o_agresivo por pH <= 8.5 aunque no se marquen sales", () => {
    const res = clasificarTerrenoCTE({ phSolucionSaturada: 8.2 });
    expect(res.ok).toBe(true);
    expect(res.data.suelo_salino_o_agresivo).toBe(true);
  });

  it("consulta tabla de presiones admisibles incluyendo aviso obligatorio y equivalencias", () => {
    const res = consultarPresionAdmisible({ categoria: "Granulares" });
    expect(res.ok).toBe(true);
    expect(res.data.avisoObligatorio).toBe(AVISO_PRESIONES_ADMISIBLES);
    expect(res.data.items.length).toBe(6);
    const arenaMedia = res.data.items.find((i) => i.id === "granular_arena_media");
    expect(arenaMedia.minMPa).toBe(0.1);
    expect(arenaMedia.maxMPa).toBe(0.3);
    expect(arenaMedia.minKgCm2).toBe(1);
    expect(arenaMedia.maxKnM2).toBe(300);
  });
});
