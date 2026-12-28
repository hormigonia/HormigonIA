/**
 * Pantalla inicial de bienvenida ultraliviana (acceso Google / Invitado + normativa global del proyecto).
 * Cero inputs de dirección/país (evita centroides falsos) y cero innerHTML.
 */

import {
  STANDARD_PROFILES,
  detectLocaleSuggestion,
  dismissWelcomeForSession,
  getProjectConfig,
  isGuestMode,
  isWelcomeDismissed,
  setDefaultStandard,
  updateProjectConfig
} from "../../lib/projectConfig.js";

function dom(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null) continue;
    if (k === "className") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "disabled" || k === "checked" || k === "selected") node[k] = Boolean(v);
    else node.setAttribute(k, String(v));
  }
  for (const child of children || []) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

let currentMode = "welcome";

function ensureOverlayMounted() {
  let existing = document.getElementById("welcomeOverlay");
  if (existing) return existing;

  const btnClose = dom("button", {
    type: "button",
    id: "btnWelcomeCloseX",
    className: "welcome-close-btn",
    "aria-label": "Cerrar",
    text: "×",
    onClick: () => {
      if (currentMode === "welcome") dismissWelcomeForSession();
      closeWelcomeOverlay();
    }
  });

  const stdSelect = dom(
    "select",
    { id: "welcomeSelectStandard", className: "form-select" },
    Object.values(STANDARD_PROFILES).map((prof) =>
      dom("option", { value: prof.code, text: prof.label })
    )
  );

  const normHint = dom("div", {
    id: "welcomeLocationHint",
    className: "welcome-location-hint",
    text: "Cada proyecto trabaja bajo una única normativa global. Podés completar los datos de obra y ubicación en Proyecto y Obra."
  });

  function applyChosenStandard(extra = {}) {
    const chosenStd = stdSelect.value || "AR";
    return {
      defaultStandard: chosenStd,
      configured: true,
      ...extra
    };
  }

  const btnGoogle = dom("button", {
    type: "button",
    id: "btnWelcomeGoogleLogin",
    className: "btn btn-primary welcome-btn-google",
    text: "Iniciar sesión con Google",
    onClick: async () => {
      updateProjectConfig(applyChosenStandard(), { syncCloud: false });
      try {
        const sb = window.ensureSupabaseReady ? await window.ensureSupabaseReady() : window.supabase;
        if (sb && window.signInWithGoogle) {
          await window.signInWithGoogle();
          return;
        }
      } catch (err) {
        normHint.textContent = `No se pudo iniciar OAuth con Google: ${err?.message || "error inesperado"}`;
      }
      closeWelcomeOverlay();
      dismissWelcomeForSession();
      const authModal = document.getElementById("authModal");
      if (authModal) {
        authModal.open = true;
        authModal.classList.add("open");
      }
    }
  });

  const btnGuest = dom("button", {
    type: "button",
    id: "btnWelcomeGuestContinue",
    className: "btn btn-secondary welcome-btn-guest",
    text: "Explorar sin cuenta (modo invitado)",
    onClick: () => {
      updateProjectConfig(applyChosenStandard({ isGuest: true }), { syncCloud: false });
      dismissWelcomeForSession();
      closeWelcomeOverlay();
    }
  });

  const guestNotice = dom("p", {
    id: "welcomeGuestDisclaimer",
    className: "welcome-guest-disclaimer",
    text: "Podés usar las calculadoras sin registro. Para guardar proyectos e historial en la nube, iniciá sesión."
  });

  const btnSaveSettings = dom("button", {
    type: "button",
    id: "btnWelcomeSaveSettings",
    className: "btn btn-primary",
    text: "Guardar normativa",
    onClick: () => {
      setDefaultStandard(stdSelect.value || "AR", { syncCloud: true });
      closeWelcomeOverlay();
    }
  });

  const btnCancelSettings = dom("button", {
    type: "button",
    id: "btnWelcomeCancelSettings",
    className: "btn btn-secondary",
    text: "Cancelar",
    onClick: closeWelcomeOverlay
  });

  const welcomeActionsWrap = dom("div", { id: "welcomeModeActions", className: "welcome-actions" }, [
    btnGoogle,
    btnGuest,
    guestNotice
  ]);

  const settingsActionsWrap = dom("div", {
    id: "welcomeSettingsActions",
    className: "welcome-settings-actions modal-footer-symmetric",
    style: { display: "none" }
  }, [
    btnCancelSettings,
    btnSaveSettings
  ]);

  const card = dom("div", { className: "welcome-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "welcomeTitle" }, [
    btnClose,
    dom("div", { className: "welcome-header" }, [
      dom("img", { src: "/hormigonia-badge.svg?v=2", alt: "HormigonIA", className: "welcome-logo", width: "116", height: "64", decoding: "async" }),
      dom("div", {}, [
        dom("h2", { id: "welcomeTitle", text: "Bienvenido a HormigonIA" }),
        dom("p", {
          id: "welcomeSubtitle",
          className: "welcome-subtitle",
          text: "Elegí la normativa inicial del proyecto e ingresá con tu cuenta o como invitado."
        })
      ])
    ]),
    dom("div", { className: "welcome-section" }, [
      dom("label", { for: "welcomeSelectStandard", text: "Normativa global del proyecto:" }),
      stdSelect,
      normHint
    ]),
    welcomeActionsWrap,
    settingsActionsWrap
  ]);

  const overlay = dom("div", { id: "welcomeOverlay", className: "welcome-overlay" }, [card]);
  document.body.appendChild(overlay);
  return overlay;
}

export function openWelcomeOverlay({ mode = "welcome" } = {}) {
  currentMode = mode === "settings" ? "settings" : "welcome";
  const overlay = ensureOverlayMounted();
  const cfg = getProjectConfig();

  const titleEl = document.getElementById("welcomeTitle");
  const subtitleEl = document.getElementById("welcomeSubtitle");
  const stdSelect = document.getElementById("welcomeSelectStandard");
  const normHint = document.getElementById("welcomeLocationHint");
  const welcomeActions = document.getElementById("welcomeModeActions");
  const settingsActions = document.getElementById("welcomeSettingsActions");

  if (currentMode === "welcome" && !cfg.configured) {
    const sugg = detectLocaleSuggestion();
    if (stdSelect) stdSelect.value = sugg.standard;
    if (normHint) {
      normHint.textContent = `Sugerencia regional: ${STANDARD_PROFILES[sugg.standard].shortLabel}. La ubicación exacta de la obra se fija dentro de Proyecto y Obra.`;
    }
  } else {
    if (stdSelect) stdSelect.value = cfg.defaultStandard || "AR";
    if (normHint) {
      normHint.textContent = `Normativa global actual: ${STANDARD_PROFILES[cfg.defaultStandard || "AR"].shortLabel}. Cada proyecto trabaja bajo una única normativa.`;
    }
  }

  if (currentMode === "settings") {
    if (titleEl) titleEl.textContent = "Normativa del Proyecto";
    if (subtitleEl) subtitleEl.textContent = "Seleccioná el perfil normativo global aplicable a todas las pestañas.";
    if (welcomeActions) welcomeActions.style.display = "none";
    if (settingsActions) settingsActions.style.display = "grid";
  } else {
    if (titleEl) titleEl.textContent = "Bienvenido a HormigonIA";
    if (subtitleEl) subtitleEl.textContent = "Elegí la normativa inicial del proyecto e ingresá con tu cuenta o como invitado.";
    if (welcomeActions) welcomeActions.style.display = "flex";
    if (settingsActions) settingsActions.style.display = "none";
  }

  overlay.classList.add("open");
}

export function closeWelcomeOverlay() {
  const overlay = document.getElementById("welcomeOverlay");
  if (overlay) overlay.classList.remove("open");
}

export function hasSharedMixParamInUrl(searchStr = "") {
  try {
    const raw =
      searchStr ||
      (typeof window !== "undefined" ? String(window.location?.search || "") : "");
    if (!raw) return false;
    const params = new URLSearchParams(raw);
    return Boolean(
      params.get("compartir") ||
        params.get("mix") ||
        params.get("mixId") ||
        params.get("mix_id")
    );
  } catch {
    return false;
  }
}

export async function maybeShowInitialWelcome() {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  // Suprimir bienvenida cuando el usuario entra por enlace de mezcla compartida
  if (hasSharedMixParamInUrl() || window.__hormigoniaSharedMixImported === true) {
    closeWelcomeOverlay();
    return;
  }

  const isOAuthCallback = Boolean(
    window.hasOAuthCallbackParams?.() ||
      /(?:^|[#&?])(?:access_token|refresh_token)=/.test(String(window.location?.hash || ""))
  );

  if (isWelcomeDismissed() && !isOAuthCallback) return;

  const hasStoredAuth = Boolean(
    window.hasStoredSupabaseSession?.() ||
      localStorage.getItem("hormigonmix_active_user")
  );

  if (!isOAuthCallback && !hasStoredAuth) {
    if (isGuestMode() && !isWelcomeDismissed()) {
      openWelcomeOverlay({ mode: "welcome" });
    }
    return;
  }

  let activeSession = null;
  try {
    if (window.ensureSupabaseReady) {
      await Promise.race([
        window.ensureSupabaseReady(),
        new Promise((resolve) => setTimeout(resolve, isOAuthCallback ? 2000 : 650))
      ]);
    }
    if (window.getSession) {
      activeSession = await Promise.race([
        window.getSession(),
        new Promise((resolve) => setTimeout(() => resolve(null), isOAuthCallback ? 2000 : 400))
      ]);
    }
  } catch {
    activeSession = null;
  }

  const fallbackUser = !window.supabase ? localStorage.getItem("hormigonmix_active_user") : null;
  if (activeSession?.user || fallbackUser) {
    closeWelcomeOverlay();
    if (typeof window.scrubOAuthCallbackUrl === "function") {
      window.scrubOAuthCallbackUrl();
    }
    return;
  }

  if (isOAuthCallback) return;

  if (isGuestMode() && !isWelcomeDismissed()) {
    openWelcomeOverlay({ mode: "welcome" });
  }
}
