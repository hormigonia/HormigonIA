/**
 * Inicializador de Etapa 1:
 * - Monta la barra superior de contexto activo.
 * - Conecta autenticación (Supabase + fallback local) con projectConfig y guardas de invitado.
 * - Sincroniza cambios de normativa y pestaña activa.
 * - Muestra la pantalla inicial de bienvenida cuando entra sin sesión activa.
 */

import {
  STANDARD_PROFILES,
  TAB_DOM_TO_CONFIG_KEY,
  getProjectConfig,
  isGuestMode,
  syncFromAuthSession
} from "../../lib/projectConfig.js";
import {
  formatCoordinatesPair,
  formatSiteDisplaySummary,
  getSiteLocation,
  hasValidSiteCoordinates,
  migrateLegacyLocationIfNeeded,
  subscribeSiteLocation
} from "../../lib/siteLocation.js";
import {
  initWorkspaceManager,
  refreshWorkspaceAuthState
} from "../../lib/workspaceManager.js";
import { initUxAccessibility } from "../../lib/uxAccessibility.js";
import { initPrintManager } from "../../lib/printManager.js";
import { initPwaManager } from "../../lib/pwaManager.js";
import {
  consumePendingRecoveryRoute,
  ensureTabLoadedAsync,
  scheduleBackgroundTabWarmup
} from "../../lib/lazyInit.js";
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
import {
  closeWelcomeOverlay,
  hasSharedMixParamInUrl,
  maybeShowInitialWelcome
} from "./welcomeOverlay.js";

let lastAppliedConfig = null;

function renderProyectoSummaryHero() {
  const host = document.getElementById("proyectoActiveSummaryCard");
  if (!host) return;
  // Ocultar tarjeta resumen redundante cuando ya estamos dentro de Proyecto y Obra
  host.style.display = "none";
  const cfg = getProjectConfig();
  const loc = getSiteLocation();
  const prof = STANDARD_PROFILES[cfg.defaultStandard || "AR"] || STANDARD_PROFILES.AR;

  const setTxt = (id, text) => {
    const node = document.getElementById(id);
    if (node) node.textContent = String(text);
  };

  setTxt("summaryProyectoNombre", cfg.projectName || "Sin proyecto definido");
  setTxt("summaryProyectoResponsable", cfg.responsible || "Sin responsable asignado");
  setTxt("summaryProyectoNorma", prof.shortLabel);

  const hasCoords = hasValidSiteCoordinates(loc);
  const place = formatSiteDisplaySummary(loc);
  const coordsTxt = hasCoords ? formatCoordinatesPair(loc.lat, loc.lon, 4) : "";
  const cfgRegion = cfg.location?.region || cfg.location?.country || "";
  const locDisplay = hasCoords
    ? place && place !== coordsTxt
      ? `${place} (${coordsTxt})`
      : coordsTxt
    : cfgRegion
      ? `${cfgRegion} (resolviendo coordenadas...)`
      : "Sin ubicación fijada";
  setTxt("summaryProyectoUbicacion", locDisplay);

  const originDisplay = loc.inSitu
    ? "Elaboración in situ · A4 = 0,00 kg CO₂/m³"
    : loc.route
      ? `Planta externa · ${String(loc.route.distanceKm).replace(".", ",")} km`
      : "Planta externa (sin ruta)";
  setTxt("summaryProyectoOrigen", originDisplay);
}

function initProjectContext() {
  initUxAccessibility();
  initPrintManager();
  initPwaManager();
  initAggressiveSoilBanner();
  mountProjectContextBar();
  bindInnerNormSelectors();

  // Renderizado instantáneo del resumen del proyecto activo en la pestaña inicial
  renderProyectoSummaryHero();
  subscribeSiteLocation(() => renderProyectoSummaryHero());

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
    renderProyectoSummaryHero();
    applyGuestSaveGuards(isGuestMode());
    refreshWorkspaceAuthState();
  });

  window.addEventListener("hormigonia:tab-changed", (ev) => {
    const domTab = ev?.detail?.tab || "";
    if (domTab) setActiveTabFromDom(domTab);
    if (domTab === "proyecto-obra") renderProyectoSummaryHero();
  });

  window.addEventListener("hormigonia:tab-initialized", () => {
    const cfg = getProjectConfig();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    renderProyectoSummaryHero();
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
    renderProyectoSummaryHero();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    const normsChanged = changedKeys.some(
      (k) => k === "defaultStandard" || k === "tabStandards" || k.startsWith("tab:")
    );
    if (cfg && normsChanged) syncAllTabsStandardsToUI(cfg);
    applyGuestSaveGuards(isGuestMode());
  });

  const isSharedUrl = hasSharedMixParamInUrl();

  // Desdoblar inicialización en dos micro-fases para evitar Long Tasks en CPU 4×
  setTimeout(() => {
    resolveActiveTabKey();
    const cfg = getProjectConfig();
    renderContextBar();
    renderProyectoSummaryHero();
    applyNormativeThemeAndIsolation(cfg, lastAppliedConfig);
    lastAppliedConfig = cfg;
    syncAllTabsStandardsToUI(cfg);
    applyGuestSaveGuards(isGuestMode());
  }, 120);

  // Cargar panel interactivo de Proyecto y Obra + migración retroactiva tras window.load
  // (o inmediatamente ante interacción), protegiendo FCP/LCP/TBT en 4G mientras el resumen
  // superior (#proyectoActiveSummaryCard) ya está pintado en HTML/CSS.
  let proyectoBootDone = false;
  const bootProyectoAndMigration = () => {
    if (proyectoBootDone) return;
    proyectoBootDone = true;
    const cfg = getProjectConfig();
    if (!isSharedUrl) {
      ensureTabLoadedAsync("proyecto-obra");
    }
    migrateLegacyLocationIfNeeded(cfg).then(() => {
      renderProyectoSummaryHero();
    });
  };
  const proyectoTabEl = document.getElementById("tab-proyecto-obra");
  if (proyectoTabEl) {
    proyectoTabEl.addEventListener("pointerdown", bootProyectoAndMigration, { once: true });
    proyectoTabEl.addEventListener("focusin", bootProyectoAndMigration, { once: true });
  }
  const scheduleProyectoPostLoad = () => {
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    const isSlowNet = Boolean(
      conn && (conn.rtt >= 100 || (conn.downlink > 0 && conn.downlink <= 5))
    );
    const delayMs = isSlowNet ? 900 : 120;
    setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(bootProyectoAndMigration, { timeout: 600 });
      } else {
        bootProyectoAndMigration();
      }
    }, delayMs);
  };
  if (document.readyState === "complete") {
    scheduleProyectoPostLoad();
  } else {
    window.addEventListener("load", scheduleProyectoPostLoad, { once: true });
  }

  setTimeout(() => {
    initWorkspaceManager();
    renderWorkspaceBarControls();
  }, 380);

  // Restauración silenciosa de pestaña solicitada tras auto-recarga por rotación de deploy
  const pendingRecovery = !isSharedUrl ? consumePendingRecoveryRoute() : null;
  if (pendingRecovery && pendingRecovery.tab) {
    const applyPendingRoute = () => {
      if (typeof window.switchTab === "function") {
        window.switchTab(pendingRecovery.tab);
      } else {
        document.querySelector(`.nav-tab[data-tab="${pendingRecovery.tab}"]`)?.click();
      }
      if (pendingRecovery.subtab) {
        const tryActivateSubtab = () => {
          const btn = document.getElementById(pendingRecovery.subtab);
          if (btn) btn.click();
        };
        setTimeout(tryActivateSubtab, 200);
        window.addEventListener(
          "hormigonia:tab-initialized",
          (ev) => {
            if (ev?.detail?.tab === pendingRecovery.tab) {
              setTimeout(tryActivateSubtab, 60);
            }
          },
          { once: true }
        );
      }
    };
    setTimeout(applyPendingRoute, 40);
  }

  // Warmup silencioso en idle 2500 ms post-load (0 bytes extra durante FCP y LCP en 4G)
  const startWarmup = () => {
    scheduleBackgroundTabWarmup(2500);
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
