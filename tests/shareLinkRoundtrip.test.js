import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { hasSharedMixParamInUrl } from "../src/components/common/welcomeOverlay.js";

function loadPackHelpers() {
  const src = fs.readFileSync(path.join(process.cwd(), "public", "app_v2.js"), "utf8");
  const start = src.indexOf("function normaToProjectStdCode(");
  const end = src.indexOf("function buildCurrentMixStateForShare()");
  if (start === -1 || end === -1) {
    throw new Error("No se encontraron packState/unpackState en public/app_v2.js");
  }
  const snippet = src.slice(start, end);
  const sandbox = {};
  vm.runInNewContext(snippet, sandbox);
  return sandbox;
}

describe("Links compartidos WhatsApp (packState / unpackState / welcomeOverlay)", () => {
  it("serializa e hidrata norma, exposición, volumen y configuración completa", () => {
    const { packState, unpackState } = loadPackHelpers();
    const state = {
      norma: "CODE_21_UNE",
      exposureClass: "a2",
      clasesExposicionCode21: ["XC2", "XS1"],
      structuralElement: "column",
      tipoHormigon: "armado",
      batchVolume: "120",
      batchVolumeUnit: "L",
      sieveStandard: "UNE",
      compensarMermaFresco: true,
      config: {
        designMethod: "fuller",
        customCement: "380",
        customWC: "0.42",
        customBolomeyA: "",
        maxSieveSize: "20",
        airPercentage: "2.0",
        manualStrength: "35",
        cementCategory: "CPN50"
      },
      additives: [
        { id: "a1", typeKey: "plast", name: "Plastificante", dosage: 0.6, minDosage: 0.2, maxDosage: 1.0, density: 1.1, type: "liquid" }
      ],
      lab: {
        numAggregates: "3",
        sandSieves: [], gravillaSieves: [], gravaSieves: [], grava2Sieves: [],
        densCement: "1400", coefCement: "0.47",
        densSand: "1650", coefSand: "0.63", moistSand: "4", absSand: "1",
        densGravilla: "1600", coefGravilla: "0.51", moistGravilla: "1", absGravilla: "0.8",
        densGrava: "1600", coefGrava: "0.51", moistGrava: "1", absGrava: "0.8",
        densGrava2: "1600", coefGrava2: "0.51", moistGrava2: "0.5", absGrava2: "0.5"
      }
    };

    const packed = packState(state, "Receta Puente H-35");
    expect(packed._v).toBe(2);
    expect(packed.nm).toBe("CODE_21_UNE");
    expect(packed.ce).toEqual(["XC2", "XS1"]);
    expect(packed.bv).toBe("120");
    expect(packed.bu).toBe("L");
    expect(packed.se).toBe("column");
    expect(packed.ss).toBe("UNE");
    expect(packed.cm).toBe(true);

    const unpacked = unpackState(JSON.parse(JSON.stringify(packed)));
    expect(unpacked.name).toBe("Receta Puente H-35");
    expect(unpacked.norma).toBe("CODE_21_UNE");
    expect(unpacked.exposureClass).toBe("a2");
    expect(unpacked.clasesExposicionCode21).toEqual(["XC2", "XS1"]);
    expect(unpacked.batchVolume).toBe("120");
    expect(unpacked.batchVolL).toBe("120");
    expect(unpacked.batchVolumeUnit).toBe("L");
    expect(unpacked.structuralElement).toBe("column");
    expect(unpacked.sieveStandard).toBe("UNE");
    expect(unpacked.compensarMermaFresco).toBe(true);
    expect(unpacked.concreteClass).toBe("H35");
    expect(unpacked.config.designMethod).toBe("fuller");
    expect(unpacked.config.cementCategory).toBe("CPN50");
    expect(unpacked.config.customWC).toBe("0.42");
    expect(unpacked.config.manualStrength).toBe("35");
  });

  it("mantiene retrocompatibilidad total con enlaces _v: 2 antiguos sin nm/ex/ce/bv", () => {
    const { unpackState } = loadPackHelpers();
    const legacy = {
      _v: 2,
      n: "Vieja H-30",
      c: { m: "bolomey", c: "", w: "0.45", a: "", ms: "19", ap: "2", s: "30", cc: "CPC40" },
      ad: [],
      l: {
        n: "3", ss: [], gvs: [], gvs1: [], gvs2: [],
        dc: "1400", cc: "0.47", ds: "1650", cs: "0.63", ms: "4", as: "1",
        dg: "1600", cg: "0.51", mg: "1", ag: "0.8",
        d1: "1600", c1: "0.51", m1: "1", a1: "0.8",
        d2: "1600", c2: "0.51", m2: "0.5", a2: "0.5"
      }
    };
    const unpacked = unpackState(legacy);
    expect(unpacked.name).toBe("Vieja H-30");
    expect(unpacked.config.designMethod).toBe("bolomey");
    expect(unpacked.config.manualStrength).toBe("30");
    expect(unpacked.concreteClass).toBe("H30");
    expect(unpacked.norma).toBeUndefined();
    expect(unpacked.batchVolume).toBeUndefined();
  });

  it("detecta parámetros de receta compartida para suprimir #welcomeOverlay", () => {
    expect(hasSharedMixParamInUrl("?compartir=eyJfdiI6Mn0=")).toBe(true);
    expect(hasSharedMixParamInUrl("?mixId=abc-123")).toBe(true);
    expect(hasSharedMixParamInUrl("?mix_id=abc-123")).toBe(true);
    expect(hasSharedMixParamInUrl("?mix=xyz")).toBe(true);
    expect(hasSharedMixParamInUrl("?utm_source=whatsapp")).toBe(false);
    expect(hasSharedMixParamInUrl("")).toBe(false);
  });
});
