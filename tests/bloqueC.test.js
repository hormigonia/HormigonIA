import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  TIPOS_ENSAYO_SUELOS,
  buildResumenCorto
} from "../src/components/suelos/suelosHistoryStore.js";

describe("Bloque C — Estudio de Suelos (estructura, higiene y trazabilidad)", () => {
  const root = path.resolve(process.cwd());
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

  it("no contiene IDs HTML duplicados en index.html", () => {
    const idRegex = /\bid\s*=\s*["']([^"']+)["']/g;
    const seen = new Map();
    const dupes = [];
    let m;
    while ((m = idRegex.exec(html)) !== null) {
      const id = m[1];
      seen.set(id, (seen.get(id) || 0) + 1);
      if (seen.get(id) === 2) dupes.push(id);
    }
    expect(dupes).toEqual([]);
  });

  it("retira btnSubtabUscs y btnSubtabProctor de #suelosSubtabGrid y mantiene alias ocultos", () => {
    const gridStart = html.indexOf('id="suelosSubtabGrid"');
    const gridEnd = html.indexOf('id="suelosLegacySubtabAliases"');
    expect(gridStart).toBeGreaterThan(-1);
    expect(gridEnd).toBeGreaterThan(gridStart);
    const gridHtml = html.slice(gridStart, gridEnd);
    expect(gridHtml).not.toContain('id="btnSubtabUscs"');
    expect(gridHtml).not.toContain('id="btnSubtabProctor"');
    expect(gridHtml).toContain('id="btnSubtabSuelosPrediagnostico"');
    expect(gridHtml).toContain('id="btnSubtabSuelosGranulometria"');
    expect(gridHtml).toContain('id="btnSubtabSuelosProctor"');
    expect(gridHtml.indexOf('id="btnSubtabSuelosPrediagnostico"')).toBeLessThan(
      gridHtml.indexOf('id="btnSubtabSuelosBaseCte"')
    );
    expect(gridHtml).not.toMatch(/id="btnSubtabSuelosPrediagnostico"[^>]*active/);

    // #suelosPrediagnosticoMount debe vivir exclusivamente dentro de #subtab-content-suelos-prediagnostico
    const prediagStart = html.indexOf('id="subtab-content-suelos-prediagnostico"');
    const prediagMount = html.indexOf('id="suelosPrediagnosticoMount"');
    const baseCteStart = html.indexOf('id="subtab-content-suelos-base-cte"');
    expect(prediagStart).toBeGreaterThan(-1);
    expect(prediagMount).toBeGreaterThan(prediagStart);
    expect(prediagMount).toBeLessThan(baseCteStart);

    // normativeUi.js debe actualizar data-visible-count dinámicamente (9 en AR/US, 10 en ES)
    const normUiSrc = fs.readFileSync(
      path.join(root, "src", "components", "common", "normativeUi.js"),
      "utf8"
    );
    expect(normUiSrc).toContain('setSuelosSubtabVisible("btnSubtabSuelosPrediagnostico", "subtab-content-suelos-prediagnostico", true)');
    expect(normUiSrc).toContain('subtabGrid.setAttribute("data-visible-count", String(visibleGridCount))');

    // suelosController.js registra la subpestaña propia y oculta todos los .subtab-geo-content al alternar
    const ctrlSrc = fs.readFileSync(
      path.join(root, "src", "components", "suelos", "suelosController.js"),
      "utf8"
    );
    expect(ctrlSrc).toContain('{ btn: "btnSubtabSuelosPrediagnostico", content: "subtab-content-suelos-prediagnostico", charts: [] }');
    expect(ctrlSrc).toContain("activeHandles?.prediagnostico?.onSubtabActivated?.()");
    expect(ctrlSrc).toContain('document.querySelectorAll(".subtab-geo-content").forEach((c) => {');

    const aliasSection = html.slice(gridEnd, html.indexOf("</div>", gridEnd));
    expect(aliasSection).toContain('id="btnSubtabUscs"');
    expect(aliasSection).toContain('id="btnSubtabProctor"');
    expect(aliasSection).not.toContain("subtab-geo-btn");
  });

  it("mantiene DCP proyecto y responsable como solo lectura y vacía contenedores legados duplicados", () => {
    expect(html).toMatch(/id="inputDcpProject"[^>]*readonly/);
    expect(html).toMatch(/id="inputDcpOperator"[^>]*readonly/);
    expect(html).toContain('id="btnDcpEditProjectMeta"');
    expect(html).toContain('<div id="subtab-content-uscs" class="subtab-geo-content" style="display: none;" aria-hidden="true"></div>');
    expect(html).toContain('<div id="subtab-content-proctor" class="subtab-geo-content" style="display: none;" aria-hidden="true"></div>');
    expect(html).not.toContain('id="btnExportGeoJson"');
  });

  it("alinea suelosHistoryStore y buildResumenCorto con las vistas fusionadas", () => {
    expect(TIPOS_ENSAYO_SUELOS.uscs_aashto.tabBtnId).toBe("btnSubtabSuelosGranulometria");
    expect(TIPOS_ENSAYO_SUELOS.proctor.label).toBe("Proctor & Cono de Arena");
    expect(TIPOS_ENSAYO_SUELOS.granulometria.label).toBe("Granulometría & Clasificación");

    const resumen = buildResumenCorto({
      tipo_ensayo: "proctor",
      resultados: {
        curva: { gammaDMaxGcm3: 1.94, wOptPct: 12.2 },
        conoArena: { gradoCompactacionPct: 96.4, aprobado: true }
      }
    });
    expect(resumen).toContain("γd_max=1.94");
    expect(resumen).toContain("Cono GC=96.4% APROBADO");
  });

  it("mantiene 0 <input type='number'>, 0 'concreto' en UI y 0 innerHTML= en src/components y src/lib", () => {
    expect(html.toLowerCase()).not.toMatch(/type\s*=\s*["']number["']/);
    expect(html.toLowerCase()).not.toContain("concreto");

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
