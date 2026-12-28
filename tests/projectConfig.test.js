import { beforeEach, describe, expect, it, vi } from "vitest";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear()
  };
}

describe("projectConfig multi-norma y modo invitado", () => {
  beforeEach(() => {
    vi.resetModules();
    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    const listeners = new Map();
    globalThis.localStorage = localStorage;
    globalThis.sessionStorage = sessionStorage;
    globalThis.CustomEvent = class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    };
    globalThis.window = {
      localStorage,
      sessionStorage,
      addEventListener: (t, fn) => {
        if (!listeners.has(t)) listeners.set(t, []);
        listeners.get(t).push(fn);
      },
      dispatchEvent: (ev) => {
        for (const fn of listeners.get(ev.type) || []) fn(ev);
        return true;
      }
    };
  });

  it("inicia por defecto en AR e invitado y hereda defaultStandard a todas las pestañas", async () => {
    const mod = await import("../src/lib/projectConfig.js");
    const initCfg = mod.getProjectConfig();
    expect(initCfg.defaultStandard).toBe("AR");
    expect(initCfg.isGuest).toBe(true);
    expect(initCfg.tabStandards.hormigon).toBe("AR");
    expect(initCfg.tabStandards.suelos).toBe("AR");

    const updated = mod.updateProjectConfig({
      projectName: "Edificio Mirador",
      defaultStandard: "ES",
      configured: true
    });
    expect(updated.projectName).toBe("Edificio Mirador");
    expect(updated.defaultStandard).toBe("ES");
    expect(updated.tabStandards.suelos).toBe("ES");
    expect(updated.tabStandards.hormigon).toBe("ES");
    expect(updated.tabStandards.produccion).toBe("ES");
  });

  it("aplica regla 1 Proyecto = 1 Normativa Global (setTabStandard actúa como fachada global sin overrides)", async () => {
    const mod = await import("../src/lib/projectConfig.js");
    const events = [];
    globalThis.window.addEventListener("projectConfig:changed", (e) => events.push(e.detail));

    mod.setTabStandard("hormigon", "US");
    expect(mod.getProjectConfig().defaultStandard).toBe("US");
    expect(mod.getTabStandard("hormigon")).toBe("US");
    expect(mod.getTabStandard("suelos")).toBe("US");
    expect(mod.getProjectConfig().tabOverrides.hormigon).toBe(false);

    const afterDefaultChange = mod.setDefaultStandard("ES");
    expect(afterDefaultChange.defaultStandard).toBe("ES");
    expect(afterDefaultChange.tabStandards.suelos).toBe("ES");
    expect(afterDefaultChange.tabStandards.hormigon).toBe("ES");
    expect(afterDefaultChange.tabOverrides.suelos).toBe(false);
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events[events.length - 1].config.tabStandards.hormigon).toBe("ES");
  });

  it("detecta sugerencia normativa por país, zona horaria e idioma", async () => {
    const mod = await import("../src/lib/projectConfig.js");
    expect(mod.mapCountryCodeToStandard("AR")).toBe("AR");
    expect(mod.mapCountryCodeToStandard("es")).toBe("ES");
    expect(mod.mapCountryCodeToStandard("FR")).toBe("ES");
    expect(mod.mapCountryCodeToStandard("US")).toBe("US");

    expect(mod.detectLocaleSuggestion({ timeZone: "America/Argentina/Buenos_Aires", language: "es-AR" }).standard).toBe("AR");
    expect(mod.detectLocaleSuggestion({ timeZone: "Europe/Madrid", language: "es-ES" }).standard).toBe("ES");
    expect(mod.detectLocaleSuggestion({ timeZone: "America/New_York", language: "en-US" }).standard).toBe("US");
  });

  it("sincroniza isGuest y metadata desde sesión autenticada o fallback local", async () => {
    const mod = await import("../src/lib/projectConfig.js");
    expect(mod.isGuestMode()).toBe(true);

    mod.syncFromAuthSession({
      user: {
        email: "ing@test.com",
        user_metadata: {
          project_config: {
            projectName: "Planta Centro",
            defaultStandard: "ES"
          }
        }
      }
    });
    expect(mod.isGuestMode()).toBe(false);
    expect(mod.getProjectConfig().projectName).toBe("Planta Centro");
    expect(mod.getProjectConfig().defaultStandard).toBe("ES");

    mod.syncFromAuthSession(null, null);
    expect(mod.isGuestMode()).toBe(true);

    mod.syncFromAuthSession(null, "e2e@hormigonia.local");
    expect(mod.isGuestMode()).toBe(false);
  });

  it("persiste el cierre de bienvenida solo durante la sesión", async () => {
    const mod = await import("../src/lib/projectConfig.js");
    expect(mod.isWelcomeDismissed()).toBe(false);
    mod.dismissWelcomeForSession();
    expect(mod.isWelcomeDismissed()).toBe(true);
    mod.resetWelcomeDismissed();
    expect(mod.isWelcomeDismissed()).toBe(false);
  });

  it("elimina prefijos numéricos en TAB_LABELS y mapea alias legacy tab0..tab5", async () => {
    const mod = await import("../src/lib/projectConfig.js");
    for (const label of Object.values(mod.TAB_LABELS)) {
      expect(label).not.toMatch(/^\d+\./);
    }
    expect(mod.TAB_LABELS.proyecto).toBe("Proyecto y Obra");
    expect(mod.TAB_LABELS.suelos).toBe("Estudio de Suelos");
    expect(mod.normalizeLegacyTabId("tab1")).toBe("geotecnia");
    expect(mod.normalizeLegacyTabId("tab3")).toBe("laboratorio-hormigon");
    expect(mod.normalizeLegacyTabId("tab5")).toBe("optimizacion-ia");
    expect(mod.normalizeLegacyTabId("proyecto")).toBe("proyecto-obra");
    expect(mod.TAB_DOM_TO_CONFIG_KEY["proyecto-obra"]).toBe("proyecto");
  });
});
