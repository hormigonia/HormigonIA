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
import { scheduleBackgroundTabWarmup } from "../../lib/lazyInit.js";
import { initAggressiveSoilBanner } from "../suelos/aggressiveSoilBanner.js";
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
  initAggressiveSoilBanner();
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

  window.addEventListener("hormigonia:tab-initialized", () => {
    const cfg = getProjectConfig();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    applyGuestSaveGuards(isGuestMode());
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

  // Desdoblar inicialización en dos micro-fases para evitar Long Tasks en CPU 4×
  setTimeout(() => {
    resolveActiveTabKey();
    const cfg = getProjectConfig();
    renderContextBar();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    syncAllTabsStandardsToUI(cfg);
    applyGuestSaveGuards(isGuestMode());
  }, 120);

  setTimeout(() => {
    initWorkspaceManager();
    renderWorkspaceBarControls();
  }, 380);

  // Calentar chunks/tareas de pestañas ocultas según velocidad de red (no competir en 4G)
  const startWarmup = () => {
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    const isSlowNet = Boolean(
      conn && (conn.rtt >= 100 || (conn.downlink > 0 && conn.downlink <= 5))
    );
    scheduleBackgroundTabWarmup(isSlowNet ? 2800 : 200);
  };
  if (document.readyState === "complete") {
    startWarmup();
  } else {
    window.addEventListener("load", startWarmup, { once: true });
  }

  maybeShowInitialWelcome();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initProjectContext);
} else {
  initProjectContext();
}
