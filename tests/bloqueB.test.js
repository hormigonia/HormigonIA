import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  CEMENT_TO_IRAM_DEFAULT,
  getAllowedIramFamiliesForCategory
} from "../src/components/optimizacion/hormigonCarbonCard.js";
import {
  EXPORT_BTN_LABELS
} from "../src/lib/printManager.js";

describe("Bloque B — Cemento vs. Familia CO2 (matriz sin contradicciones)", () => {
  it("bloquea contradicciones para LC3 permitiendo solo LC3 y CUSTOM", () => {
    expect(CEMENT_TO_IRAM_DEFAULT.LC3).toBe("LC3");
    expect(getAllowedIramFamiliesForCategory("LC3")).toEqual(["LC3", "CUSTOM"]);
  });

  it("permite CPN/CPF/CUSTOM para CPN50", () => {
    expect(CEMENT_TO_IRAM_DEFAULT.CPN50).toBe("CPN");
    expect(getAllowedIramFamiliesForCategory("CPN50")).toContain("CPN");
    expect(getAllowedIramFamiliesForCategory("CPN50")).toContain("CPF");
    expect(getAllowedIramFamiliesForCategory("CPN50")).not.toContain("LC3");
    expect(getAllowedIramFamiliesForCategory("CPN50")).not.toContain("CAH");
  });

  it("conserva CPF/CPE/CPP/CAH/CUSTOM para CPC40 y CPC30", () => {
    for (const cat of ["CPC40", "CPC30"]) {
      const allowed = getAllowedIramFamiliesForCategory(cat);
      expect(CEMENT_TO_IRAM_DEFAULT[cat]).toBe("CPC");
      expect(allowed).toEqual(expect.arrayContaining(["CPC", "CPF", "CPE", "CPP", "CAH", "CUSTOM"]));
      expect(allowed).not.toContain("LC3");
      expect(allowed).not.toContain("CPN");
    }
  });
});

describe("Bloque B — Etiquetas contextuales de #btnExportPDF", () => {
  it("define etiquetas contextuales para las 6 pestañas principales", () => {
    expect(EXPORT_BTN_LABELS["proyecto-obra"]).toBe("Imprimir Ficha de Proyecto");
    expect(EXPORT_BTN_LABELS.geotecnia).toBe("Imprimir Reporte de Suelos");
    expect(EXPORT_BTN_LABELS["laboratorio-aridos"]).toBe("Imprimir Informe de Áridos");
    expect(EXPORT_BTN_LABELS["laboratorio-hormigon"]).toBe("Salvar e Imprimir Dosificación");
    expect(EXPORT_BTN_LABELS.produccion).toBe("Imprimir Control de Obra");
    expect(EXPORT_BTN_LABELS["optimizacion-ia"]).toBe("Imprimir Reporte Carbono / IA");
  });
});

describe("Bloque B — Higiene estructural de index.html y código fuente", () => {
  const root = path.resolve(process.cwd());
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

  it("elimina mini-botones Undo/Redo locales y botones de impresión redundantes", () => {
    for (const removedId of [
      "btnUndoLab",
      "btnRedoLab",
      "btnUndoConfig",
      "btnRedoConfig",
      "btnUndoAdditives",
      "btnRedoAdditives",
      "btnPrintAridosReport",
      "btnPrintProduccionReport",
      "btnPrintOptimizacionReport",
      "btnToggleQCAccordion",
      "produccionModeSwitcher"
    ]) {
      expect(html).not.toContain(`id="${removedId}"`);
    }
  });

  it("mantiene las 4 subpestañas Bauhaus de Producción y el interruptor de origen", () => {
    for (const id of [
      "btnProdSubtabRecetaPiloto",
      "btnProdSubtabObraCurado",
      "btnProdSubtabRecepcionProbetas",
      "btnProdSubtabPlantaVidaUtil",
      "btnProdSourceActiveMix",
      "btnProdSourceExternal",
      "optChkWhatIfMode",
      "detailsHormigonAggDensities",
      "detailsHormigonSieves",
      "detailsHormigonAiChat",
      "detailsAdditivesInfoGuide",
      "cardAridoRasSimple"
    ]) {
      expect(html).toContain(`id="${id}"`);
    }
  });

  it("mantiene 0 <input type='number'> en index.html y 0 innerHTML= en src/components y src/lib", () => {
    expect(html.toLowerCase()).not.toMatch(/type\s*=\s*["']number["']/);

    const scanDir = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) scanDir(full);
        else if (entry.name.endsWith(".js")) {
          const content = fs.readFileSync(full, "utf8");
          expect(content, full).not.toMatch(/\.innerHTML\s*=/);
          expect(content, full).not.toMatch(/\.outerHTML\s*=/);
          expect(content, full).not.toMatch(/insertAdjacentHTML\s*\(/);
        }
      }
    };
    scanDir(path.join(root, "src", "components"));
    scanDir(path.join(root, "src", "lib"));
  });
});
