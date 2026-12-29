import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());

describe("Proyecto y Obra: layout sin huecos vacíos y Vite open: false", () => {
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

  it("index.css elimina el hueco vertical de flex-basis en .proyecto-card-head-stacked y alinea .proyecto-top-grid arriba", () => {
    const css = fs.readFileSync(path.join(ROOT, "index.css"), "utf8");

    const topGridMatch = css.match(/\.proyecto-top-grid\s*\{[^}]*\}/);
    expect(topGridMatch).not.toBeNull();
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

  it("proyectoObraPanel.js y projectContextBar.js mantienen #proyectoConfigSection limpio y sin innerHTML", () => {
    const panelSrc = fs.readFileSync(
      path.join(ROOT, "src/components/proyecto/proyectoObraPanel.js"),
      "utf8"
    );
    const barSrc = fs.readFileSync(
      path.join(ROOT, "src/components/common/projectContextBar.js"),
      "utf8"
    );

    expect(panelSrc).toContain('id: "proyectoConfigSection"');
    expect(panelSrc).toContain('text: "Proyecto y Normativa"');
    expect(panelSrc).toContain('id: "proyectoWsToolbar"');
    expect(panelSrc).toContain('id: "proyectoWsSharedSlot"');
    expect(panelSrc).toContain('text: "Origen del Hormigón y Traslado a Obra (Carbono A4)"');
    expect(panelSrc).toContain("createLocatorMap");
    expect(panelSrc).toContain('id: "proyectoPlantMap"');
    expect(panelSrc).toContain('id: "inputProyectoPlantAddressSearch"');
    expect(panelSrc).toContain('id: "btnProyectoPlantSearchAddress"');
    expect(panelSrc).toContain('id: "btnProyectoPlantUseGps"');
    expect(panelSrc).toContain('id: "btnProyectoRunRegional"');
    expect(panelSrc).toContain('id: "btnProyectoHideRegional"');
    expect(panelSrc).toContain('id: "proyectoRegionalBody"');
    expect(panelSrc).toMatch(/el\("section",\s*\{\s*className:\s*"proyecto-card",\s*id:\s*"proyectoRegionalSection"/);
    expect(panelSrc).not.toContain("Origen de la Mezcla y Etapa A4");
    expect(panelSrc).not.toContain("btnProyectoApplyCoords");
    expect(panelSrc).not.toContain("map-click-mode-bar");
    expect(panelSrc).not.toContain("btnProyectoMapClickObra");
    expect(panelSrc).not.toContain("btnProyectoMapClickPlanta");
    expect(panelSrc).not.toContain("btnProyectoCalcRoute");
    expect(panelSrc).not.toContain("btnProyectoSaveConfig");
    expect(panelSrc).not.toContain("btnProyectoResetConfig");
    expect(panelSrc).not.toContain("proyectoActiveNormChip");
    expect(panelSrc).not.toMatch(/innerHTML\s*=/);
    expect(panelSrc).not.toMatch(/type:\s*"number"/);

    expect(barSrc).not.toContain("btnOpenProjectConfig");
    expect(barSrc).not.toContain("ctxSessionBadge");
    expect(barSrc).not.toContain("ctxGuestBadge");
    expect(barSrc).not.toMatch(/innerHTML\s*=/);

    const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    expect(indexHtml).toContain('href="index.css?v=1.0.11"');
  });
});
