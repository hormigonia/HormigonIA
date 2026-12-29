import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());

describe("Proyecto y Obra: ancho completo 1fr, coords ocultas, Compartir ubicación y mudanza de Pre-diagnóstico", () => {
  it("vite.config.js define explícitamente open: false en server y preview (sin open: true)", () => {
    const viteCfg = fs.readFileSync(path.join(ROOT, "vite.config.js"), "utf8");
    expect(viteCfg).not.toMatch(/open\s*:\s*true/);
    expect(viteCfg).toMatch(/server\s*:\s*\{[\s\S]*?open\s*:\s*false/);
    expect(viteCfg).toMatch(/preview\s*:\s*\{[\s\S]*?open\s*:\s*false/);

    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    for (const cmd of Object.values(pkg.scripts || {})) {
      expect(String(cmd)).not.toContain("--open");
    }
  });

  it("index.css define layout de ancho completo minmax(0, 1fr) y mantiene encabezado apilado sin huecos", () => {
    const css = fs.readFileSync(path.join(ROOT, "index.css"), "utf8");

    const layoutMatch = css.match(/\.proyecto-layout\s*\{[^}]*\}/);
    expect(layoutMatch).not.toBeNull();
    expect(layoutMatch[0]).toContain("grid-template-columns: minmax(0, 1fr)");

    const topGridMatch = css.match(/\.proyecto-top-grid\s*\{[^}]*\}/);
    expect(topGridMatch).not.toBeNull();
    expect(topGridMatch[0]).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(topGridMatch[0]).toContain("align-items: start");
    expect(topGridMatch[0]).not.toContain("align-items: stretch");

    expect(css).toMatch(
      /\.proyecto-top-grid\s*>\s*\.proyecto-card\s*\{[\s\S]*?height:\s*auto;[\s\S]*?min-height:\s*0;[\s\S]*?\}/
    );

    const stackedMatch = css.match(
      /\.proyecto-card-head\.proyecto-card-head-stacked\s*\{[^}]*\}/
    );
    expect(stackedMatch).not.toBeNull();
    expect(stackedMatch[0]).toContain("flex-direction: column");
    expect(stackedMatch[0]).toContain("justify-content: flex-start");
    expect(stackedMatch[0]).toContain("gap: var(--space-2)");

    const titleGroupResetMatch = css.match(
      /\.proyecto-card-head-stacked\s*>\s*\.proyecto-card-title-group\s*\{[^}]*\}/
    );
    expect(titleGroupResetMatch).not.toBeNull();
    expect(titleGroupResetMatch[0]).toContain("flex: 0 0 auto");
    expect(titleGroupResetMatch[0]).toContain("height: auto");
    expect(titleGroupResetMatch[0]).toContain("min-height: 0");

    const toolbarMatch = css.match(/\.proyecto-ws-toolbar\s*\{[^}]*\}/);
    expect(toolbarMatch).not.toBeNull();
    expect(toolbarMatch[0]).toContain("padding-top: var(--space-2)");
    expect(toolbarMatch[0]).toContain("flex: 0 0 auto");
  });

  it("proyectoObraPanel.js oculta coords, agrega Compartir ubicación y retira Pre-diagnóstico Regional hacia Estudio de Suelos", () => {
    const panelSrc = fs.readFileSync(
      path.join(ROOT, "src/components/proyecto/proyectoObraPanel.js"),
      "utf8"
    );
    const barSrc = fs.readFileSync(
      path.join(ROOT, "src/components/common/projectContextBar.js"),
      "utf8"
    );
    const suelosRegSrc = fs.readFileSync(
      path.join(ROOT, "src/components/suelos/suelosRegionalPanel.js"),
      "utf8"
    );
    const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

    expect(panelSrc).toContain('id: "proyectoConfigSection"');
    expect(panelSrc).toContain('text: "Proyecto y Normativa"');
    expect(panelSrc).toContain('id: "proyectoWsToolbar"');
    expect(panelSrc).toContain('id: "proyectoWsSharedSlot"');
    expect(panelSrc).toContain('text: "Origen del Hormigón y Traslado a Obra (Carbono A4)"');
    expect(panelSrc).toContain('id: "btnShareSiteLocation"');
    expect(panelSrc).toContain('id: "btnSharePlantLocation"');
    expect(panelSrc).toMatch(/type:\s*"hidden",\s*id:\s*"inputProyectoSiteCoords"/);
    expect(panelSrc).toMatch(/type:\s*"hidden",\s*id:\s*"inputProyectoPlantCoords"/);
    expect(panelSrc).toContain("createLocatorMap");
    expect(panelSrc).toContain('id: "proyectoPlantMap"');
    expect(panelSrc).not.toContain('id: "proyectoRegionalSection"');
    expect(panelSrc).not.toContain('id: "btnProyectoRunRegional"');
    expect(panelSrc).not.toContain("Origen de la Mezcla y Etapa A4");
    expect(panelSrc).not.toContain("btnProyectoApplyCoords");
    expect(panelSrc).not.toContain("map-click-mode-bar");
    expect(panelSrc).not.toContain("btnProyectoCalcRoute");
    expect(panelSrc).not.toContain("btnProyectoSaveConfig");
    expect(panelSrc).not.toContain("btnProyectoResetConfig");
    expect(panelSrc).not.toContain("proyectoActiveNormChip");
    expect(panelSrc).not.toMatch(/innerHTML\s*=/);
    expect(panelSrc).not.toMatch(/type:\s*"number"/);

    // Pre-diagnóstico Regional vive ahora en suelosRegionalPanel.js y se monta debajo de .suelos-subtab-grid y antes de cirsoc401
    expect(suelosRegSrc).toContain("export function mountSuelosPrediagnosticoCard");
    expect(suelosRegSrc).toContain('id: "proyectoRegionalSection"');
    expect(suelosRegSrc).toContain('text: "Pre-diagnóstico Integral del Terreno"');
    expect(suelosRegSrc).not.toContain('buildStatusChip("Solo orientativo"');
    expect(suelosRegSrc).toContain("is-collapsed");
    expect(suelosRegSrc).toContain('id: "btnProyectoRunRegional"');
    expect(suelosRegSrc).toContain('id: "btnProyectoHideRegional"');
    expect(suelosRegSrc).toContain('id: "proyectoRegionalBody"');
    expect(suelosRegSrc).not.toMatch(/innerHTML\s*=/);
    expect(suelosRegSrc).not.toMatch(/type:\s*"number"/);

    const suelosPanelsSrc = fs.readFileSync(
      path.join(ROOT, "src/components/suelos/suelosPanels.js"),
      "utf8"
    );
    expect(suelosPanelsSrc).toContain("Tipología de Fundación:");
    expect(suelosPanelsSrc).toContain("Fundaciones Superficiales (CIRSOC 401 Cap. 3)");
    expect(suelosPanelsSrc).toContain("Fundaciones Profundas (CIRSOC 401 Cap. 4)");
    expect(suelosPanelsSrc).toMatch(/type:\s*"hidden",\s*id:\s*"cirsoc401Fs"/);
    expect(suelosPanelsSrc).toContain('id: "cirsoc401FsReadonly"');
    expect(suelosPanelsSrc).toContain('id: "cirsoc401EnsayoCarga"');

    const idxGrid = indexHtml.indexOf('id="suelosSubtabGrid"');
    const idxPrediag = indexHtml.indexOf('id="suelosPrediagnosticoMount"');
    const idxCirsoc401 = indexHtml.indexOf('id="subtab-content-suelos-cirsoc401"');
    expect(idxGrid).toBeGreaterThan(-1);
    expect(idxPrediag).toBeGreaterThan(idxGrid);
    expect(idxCirsoc401).toBeGreaterThan(idxPrediag);

    expect(barSrc).not.toContain("btnWsSave");
    expect(barSrc).not.toContain("btnOpenProjectConfig");
    expect(barSrc).not.toContain("ctxSessionBadge");
    expect(barSrc).not.toContain("ctxGuestBadge");
    expect(barSrc).not.toMatch(/innerHTML\s*=/);

    expect(indexHtml).toContain('href="index.css?v=1.0.13"');
  });
});
