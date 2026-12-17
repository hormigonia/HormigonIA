import { describe, expect, it } from "vitest";
import {
  NORM_CODES,
  NORM_TAB_META,
  SUELOS_OFFICIAL_SIEVES,
  formatStrengthDesignation,
  getAridosSieveDisplayLabel,
  getAvailableOfficialSoilSieves,
  getCementFamilyCatalog,
  getHormigonNormDisplayLabel,
  getIncompatibleRefSieves,
  getProbetasTitle,
  getProctorNormLabels,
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
    // AR y US: Nº 200 (0,075 mm) y Nº 4 (4,75 mm) habilitados; 2,0 mm / 0,08 mm / 0,063 mm bloqueados
    expect(isSoilSieveCompatible(4.75, "AR")).toBe(true);
    expect(isSoilSieveCompatible(0.075, "AR")).toBe(true);
    expect(isSoilSieveCompatible(4.75, "US")).toBe(true);
    expect(isSoilSieveCompatible(0.075, "US")).toBe(true);
    expect(isSoilSieveCompatible(2.0, "AR")).toBe(false);
    expect(isSoilSieveCompatible(0.08, "AR")).toBe(false);
    expect(isSoilSieveCompatible(0.063, "AR")).toBe(false);

    // ES: 2,0 mm, 0,08 mm y 0,063 mm habilitados; Nº 4 (4,75 mm) y Nº 200 (0,075 mm) bloqueados
    expect(isSoilSieveCompatible(2.0, "ES")).toBe(true);
    expect(isSoilSieveCompatible(0.08, "ES")).toBe(true);
    expect(isSoilSieveCompatible(0.063, "ES")).toBe(true);
    expect(isSoilSieveCompatible(4.75, "ES")).toBe(false);
    expect(isSoilSieveCompatible(0.075, "ES")).toBe(false);

    expect(getIncompatibleRefSieves("AR", true).some((r) => r.size === 0.063)).toBe(true);
    expect(getIncompatibleRefSieves("ES", true).some((r) => r.size === 0.075)).toBe(true);
  });

  it("expone etiquetas y catálogos de cemento aislados para AR, ES y US preservando códigos backend", () => {
    expect(getAridosSieveDisplayLabel("AR")).toBe("IRAM 1501 / ASTM");
    expect(getAridosSieveDisplayLabel("ES")).toBe("UNE-EN 933-2");
    expect(getAridosSieveDisplayLabel("US")).toBe("ASTM C136");

    expect(getHormigonNormDisplayLabel("AR")).toBe("IRAM / CIRSOC 200-24 / 201-25");
    expect(getHormigonNormDisplayLabel("ES")).toBe("UNE-EN / CódE-21");
    expect(getHormigonNormDisplayLabel("US")).toBe("ASTM / ACI 211.1");

    expect(getProbetasTitle("AR")).toContain("CIRSOC 200-24 / 201-25");
    expect(getProbetasTitle("AR")).not.toContain("CódE-21");
    expect(getProbetasTitle("US")).not.toContain("CódE-21");
    expect(getProbetasTitle("ES")).toContain("UNE-EN 12390 / CódE-21");
    expect(getProbetasTitle("US")).toContain("ASTM C39 / ACI 318");

    const catAR = getCementFamilyCatalog("AR");
    const catES = getCementFamilyCatalog("ES");
    const catUS = getCementFamilyCatalog("US");
    expect(catAR.label).toContain("IRAM 50000");
    expect(catES.label).toContain("UNE-EN 197-1");
    expect(catUS.label).toContain("ASTM C150/C595");
    expect(catES.options.some((o) => o.value === "CPC" && o.optText.includes("CEM II"))).toBe(true);
    expect(catUS.options.some((o) => o.value === "CPN" && o.optText.includes("Type I/II"))).toBe(true);
    expect(catAR.options.map((o) => o.value)).toEqual(catES.options.map((o) => o.value));
    expect(catAR.options.map((o) => o.value)).toEqual(catUS.options.map((o) => o.value));
  });

  it("expone catálogo oficial de tamices por norma y filtra disponibles sin duplicados", () => {
    expect(SUELOS_OFFICIAL_SIEVES.ASTM.length).toBe(17);
    expect(SUELOS_OFFICIAL_SIEVES.UNE.length).toBe(16);
    expect(isSoilSieveCompatible(2.0, "AR", "ASTM")).toBe(true);
    expect(isSoilSieveCompatible(2.0, "AR", "UNE")).toBe(false);
    expect(isSoilSieveCompatible(2.0, "ES", "UNE")).toBe(true);
    expect(isSoilSieveCompatible(2.0, "ES", "ASTM")).toBe(false);

    const existing = [
      { aberturaMm: 19.0, normFamily: "ASTM" },
      { aberturaMm: 4.75, normFamily: "ASTM" },
      { aberturaMm: 2.0, normFamily: "UNE" }
    ];
    const availAR = getAvailableOfficialSoilSieves("AR", existing);
    expect(availAR.some((s) => s.aberturaMm === 9.5)).toBe(true);
    expect(availAR.some((s) => s.aberturaMm === 2.0 && s.normFamily === "ASTM")).toBe(true);
    expect(availAR.some((s) => s.aberturaMm === 19.0)).toBe(false);
    expect(availAR.some((s) => s.aberturaMm === 4.75)).toBe(false);

    const availES = getAvailableOfficialSoilSieves("ES", existing);
    expect(availES.some((s) => s.aberturaMm === 16.0)).toBe(true);
    expect(availES.some((s) => s.aberturaMm === 2.0)).toBe(false);
  });

  it("expone etiquetas y presets Proctor específicos para AR, ES y US sin mezclar normas", () => {
    const procAR = getProctorNormLabels("AR");
    const procES = getProctorNormLabels("ES");
    const procUS = getProctorNormLabels("US");

    expect(procAR.normRef).toBe("IRAM 10511");
    expect(procAR.legacyTitle).toContain("IRAM 10511");
    expect(procAR.allowedPresets).toEqual(["ASTM_ESTANDAR", "ASTM_MODIFICADO"]);

    expect(procES.normRef).toBe("UNE 103500 / UNE 103501");
    expect(procES.legacyTitle).toContain("UNE 103500 / UNE 103501");
    expect(procES.legacyStandardOpt).toContain("Proctor Normal");
    expect(procES.mod6ATitle).toContain("UNE 103500 / UNE 103501");
    expect(procES.allowedPresets).toEqual(["UNE_NORMAL", "UNE_MODIFICADO"]);

    expect(procUS.normRef).toBe("ASTM D698 / D1557");
    expect(procUS.mod6ATitle).toContain("ASTM D698 / D1557");
    expect(procUS.allowedPresets).toEqual(["ASTM_ESTANDAR", "ASTM_MODIFICADO"]);
  });
});
