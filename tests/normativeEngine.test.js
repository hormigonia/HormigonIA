import { describe, expect, it } from "vitest";
import {
  NORM_CODES,
  NORM_TAB_META,
  formatStrengthDesignation,
  getIncompatibleRefSieves,
  getSieveFamily,
  getTabMeta,
  isSoilSieveCompatible,
  migrateSievesBetweenNorms
} from "../src/lib/normativeEngine.js";

describe("normativeEngine multi-perfil AR / ES / US", () => {
  it("define metadatos completos y citas aisladas para las 3 normas x 5 pestañas", () => {
    for (const code of NORM_CODES) {
      expect(NORM_TAB_META[code]).toBeDefined();
      for (const tab of ["suelos", "aridos", "hormigon", "produccion", "optimizacion"]) {
        const meta = getTabMeta(code, tab);
        expect(meta.standard).toBe(code);
        expect(meta.citation.length).toBeGreaterThan(15);
      }
    }
    expect(getSieveFamily("AR")).toBe("ASTM");
    expect(getSieveFamily("US")).toBe("ASTM");
    expect(getSieveFamily("ES")).toBe("UNE");
  });

  it("formatea designación de resistencia acorde a CIRSOC, Código Estructural y ACI", () => {
    expect(formatStrengthDesignation(25, "AR")).toContain("H-25");
    expect(formatStrengthDesignation(25, "ES")).toContain("HA-25");
    expect(formatStrengthDesignation(25, "US")).toContain("psi");
  });

  it("hereda solo tamices coincidentes y marca faltantes sin interpolar al cambiar de norma", () => {
    const astmGrava = {
      "25": 120,
      "12.5": 350,
      "9.5": 280,
      "4.75": 200,
      "0": 50
    };
    const mig = migrateSievesBetweenNorms(astmGrava, "AR", "ES", "grava");
    expect(mig.hadPriorData).toBe(true);
    expect(mig.crossedFamilies).toBe(true);
    // 12.5 mm y 0 mm coinciden exactamente -> se heredan; 25/9.5/4.75 no existen en UNE
    expect(mig.inherited["12.5"]).toBe(350);
    expect(mig.inherited["0"]).toBe(50);
    expect(mig.inherited["16"]).toBeUndefined();
    expect(mig.missingApertures).toContain(16);
    expect(mig.missingApertures).toContain(31.5);
    expect(mig.missingApertures).not.toContain(12.5);
    expect(mig.missingApertures).not.toContain(0);
  });

  it("identifica tamices de suelos y referencia incompatible según norma activa", () => {
    expect(isSoilSieveCompatible(4.75, "AR")).toBe(true);
    expect(isSoilSieveCompatible(2.0, "AR")).toBe(false);
    expect(isSoilSieveCompatible(0.063, "AR")).toBe(false);

    expect(isSoilSieveCompatible(2.0, "ES")).toBe(true);
    expect(isSoilSieveCompatible(0.063, "ES")).toBe(true);
    expect(isSoilSieveCompatible(4.75, "ES")).toBe(false);
    expect(isSoilSieveCompatible(0.075, "ES")).toBe(false);

    expect(getIncompatibleRefSieves("AR", true).some((r) => r.size === 0.063)).toBe(true);
    expect(getIncompatibleRefSieves("ES", true).some((r) => r.size === 0.075)).toBe(true);
  });
});
