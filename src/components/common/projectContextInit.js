/**
 * Inicializador de Etapa 1:
 * - Monta la barra superior de contexto activo.
 * - Conecta autenticación (Supabase + fallback local) con projectConfig y guardas de invitado.
 * - Sincroniza cambios de normativa y pestaña activa.
 * - Muestra la pantalla inicial de bienvenida cuando entra sin sesión activa.
 */

import {
  TAB_DOM_TO_CONFIG_KEY,
  getProjectConfig,
  isGuestMode,
  syncFromAuthSession
} from "../../lib/projectConfig.js";
import {
  initWorkspaceManager,
  refreshWorkspaceAuthState
} from "../../lib/workspaceManager.js";
import { initUxAccessibility } from "../../lib/uxAccessibility.js";
import { initPrintManager } from "../../lib/printManager.js";
import { initPwaManager } from "../../lib/pwaManager.js";
import { applyNormativeThemeAndIsolation } from "./normativeUi.js";
import {
  applyGuestSaveGuards,
  bindInnerNormSelectors,
  mountProjectContextBar,
  renderContextBar,
  renderWorkspaceBarControls,
  resolveActiveTabKey,
  setActiveTabFromDom,
  syncAllTabsStandardsToUI
} from "./projectContextBar.js";
import { closeWelcomeOverlay, maybeShowInitialWelcome } from "./welcomeOverlay.js";

let lastAppliedConfig = null;

function initProjectContext() {
  initUxAccessibility();
  initPrintManager();
  initPwaManager();
  mountProjectContextBar();
  bindInnerNormSelectors();

  // Sincronizar con el estado inicial de autenticación si el script clásico ya corrió
  const fallbackUser = !window.supabase ? localStorage.getItem("hormigonmix_active_user") : null;
  if (fallbackUser) {
    syncFromAuthSession(null, fallbackUser);
  }

  lastAppliedConfig = getProjectConfig();
  applyNormativeThemeAndIsolation(lastAppliedConfig, null);

  window.addEventListener("hormigonia:auth-changed", (ev) => {
    const session = ev?.detail?.session || null;
    const activeUser = ev?.detail?.activeUser || null;
    syncFromAuthSession(session, activeUser);
    if (!isGuestMode()) {
      closeWelcomeOverlay();
    }
    renderContextBar();
    applyGuestSaveGuards(isGuestMode());
    refreshWorkspaceAuthState();
  });

  window.addEventListener("hormigonia:tab-changed", (ev) => {
    const domTab = ev?.detail?.tab || "";
    if (domTab) setActiveTabFromDom(domTab);
  });

  // Respaldo por si el cambio de pestaña ocurrió antes de registrar el listener o por click directo
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const domTab = btn.getAttribute("data-tab") || "";
      if (TAB_DOM_TO_CONFIG_KEY[domTab]) {
        setTimeout(() => setActiveTabFromDom(domTab), 0);
      }
    });
  });

  window.addEventListener("projectConfig:changed", (ev) => {
    const cfg = ev?.detail?.config || getProjectConfig();
    const changedKeys = Array.isArray(ev?.detail?.changedKeys) ? ev.detail.changedKeys : [];
    renderContextBar();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    const normsChanged = changedKeys.some(
      (k) => k === "defaultStandard" || k === "tabStandards" || k.startsWith("tab:")
    );
    if (cfg && normsChanged) syncAllTabsStandardsToUI(cfg);
    applyGuestSaveGuards(isGuestMode());
  });

  // Aplicar perfil inicial en los selectores montados y mostrar bienvenida si corresponde
  setTimeout(() => {
    resolveActiveTabKey();
    const cfg = getProjectConfig();
    renderContextBar();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    syncAllTabsStandardsToUI(cfg);
    applyGuestSaveGuards(isGuestMode());
    initWorkspaceManager();
    renderWorkspaceBarControls();
  }, 150);

  maybeShowInitialWelcome();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initProjectContext);
} else {
  initProjectContext();
}
