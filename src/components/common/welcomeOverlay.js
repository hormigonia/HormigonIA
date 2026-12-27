/**
 * Pantalla inicial de bienvenida y configuración de Proyecto / Normativa.
 * Construcción 100% segura vía DOM (cero innerHTML).
 */

import {
  migrateLegacyLocationIfNeeded,
  setSiteLocation
} from "../../lib/siteLocation.js";
import {
  STANDARD_PROFILES,
  detectLocaleSuggestion,
  dismissWelcomeForSession,
  getProjectConfig,
  isGuestMode,
  isWelcomeDismissed,
  mapCountryCodeToStandard,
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
let detectedLocationMeta = null;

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

  const locationHint = dom("div", {
    id: "welcomeLocationHint",
    className: "welcome-location-hint",
    text: "Normativa sugerida automáticamente según configuración regional. Podés ajustarla manualmente."
  });

  const inProject = dom("input", {
    id: "welcomeInputProjectName",
    type: "text",
    className: "form-input",
    maxlength: "120",
    placeholder: "Opcional · ej. Edificio Mirador / Ruta 9"
  });

  const inLocation = dom("input", {
    id: "welcomeInputLocation",
    type: "text",
    className: "form-input",
    maxlength: "120",
    placeholder: "Opcional · ej. Córdoba, Argentina"
  });

  const inResponsible = dom("input", {
    id: "welcomeInputResponsible",
    type: "text",
    className: "form-input",
    maxlength: "120",
    placeholder: "Opcional · ej. Ing. / Lab. responsable"
  });

  const chkApplyAll = dom("input", {
    id: "welcomeChkApplyAllTabs",
    type: "checkbox",
    checked: true
  });

  const wrapApplyAll = dom("label", {
    id: "welcomeWrapApplyAllTabs",
    className: "welcome-checkbox-row",
    style: { display: "none" }
  }, [
    chkApplyAll,
    dom("span", { text: "Aplicar esta normativa por defecto a todas las pestañas (limpiar ajustes individuales)" })
  ]);

  function collectFormPatch(extra = {}) {
    const chosenStd = stdSelect.value || "AR";
    const prof = STANDARD_PROFILES[chosenStd] || STANDARD_PROFILES.AR;
    const rawLocText = inLocation.value.trim();
    const locObj = detectedLocationMeta
      ? { ...detectedLocationMeta, region: rawLocText || detectedLocationMeta.region }
      : {
          country: rawLocText ? "" : prof.countryDefault,
          region: rawLocText,
          countryCode: chosenStd.toLowerCase(),
          source: rawLocText ? "manual" : "default"
        };
    if (detectedLocationMeta && Number.isFinite(detectedLocationMeta.lat) && Number.isFinite(detectedLocationMeta.lon)) {
      setSiteLocation(
        {
          lat: detectedLocationMeta.lat,
          lon: detectedLocationMeta.lon,
          direccionTexto: detectedLocationMeta.direccionTexto || rawLocText || "",
          localidadPais: rawLocText || detectedLocationMeta.region || "",
          normaSugerida: chosenStd,
          isUserSet: true
        },
        { source: "welcome" }
      );
    } else if (rawLocText) {
      setSiteLocation(
        {
          localidadPais: rawLocText,
          normaSugerida: chosenStd
        },
        { source: "welcome" }
      );
      migrateLegacyLocationIfNeeded({ location: locObj, defaultStandard: chosenStd }, { source: "welcome", force: true });
    }
    return {
      projectName: inProject.value.trim(),
      responsible: inResponsible.value.trim(),
      location: locObj,
      defaultStandard: chosenStd,
      configured: true,
      ...extra
    };
  }

  async function detectLocationWithFallback() {
    const btnDetect = document.getElementById("btnWelcomeDetectLocation");
    if (btnDetect) {
      btnDetect.disabled = true;
      btnDetect.textContent = "⏳ Detectando...";
    }

    const applyLocaleFallback = (prefixMsg) => {
      const sugg = detectLocaleSuggestion();
      stdSelect.value = sugg.standard;
      if (!inLocation.value.trim() && sugg.country) {
        inLocation.value = sugg.country;
      }
      detectedLocationMeta = {
        country: sugg.country,
        region: inLocation.value.trim(),
        countryCode: sugg.countryCode,
        source: "locale_fallback"
      };
      locationHint.textContent = `${prefixMsg} Sugerencia aplicada: ${STANDARD_PROFILES[sugg.standard].shortLabel} (${sugg.reason}).`;
    };

    if (!navigator.geolocation) {
      applyLocaleFallback("Geolocalización no disponible en este navegador.");
      if (btnDetect) {
        btnDetect.disabled = false;
        btnDetect.textContent = "📍 Detectar mi ubicación";
      }
      return;
    }

    try {
      const pos = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 6000,
          maximumAge: 60000
        });
      });

      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      let address = null;
      let displayName = "";
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);
        const resp = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=json&accept-language=es`,
          { signal: ctrl.signal, headers: { Accept: "application/json" } }
        );
        clearTimeout(timer);
        if (resp.ok) {
          const json = await resp.json();
          address = json?.address || null;
          displayName = typeof json?.display_name === "string" ? json.display_name : "";
        }
      } catch {
        address = null;
      }

      if (address && (address.country_code || address.country)) {
        const cc = String(address.country_code || "").toLowerCase();
        const std = mapCountryCodeToStandard(cc);
        const city = address.city || address.town || address.village || address.suburb || address.municipality || address.state || "";
        const country = address.country || STANDARD_PROFILES[std].countryDefault;
        const formatted = [city, country].filter(Boolean).join(", ");
        stdSelect.value = std;
        inLocation.value = formatted;
        detectedLocationMeta = {
          lat,
          lon,
          direccionTexto: displayName || formatted,
          country,
          region: formatted,
          countryCode: cc,
          source: "geolocation"
        };
        setSiteLocation(
          {
            lat,
            lon,
            direccionTexto: displayName || formatted,
            localidadPais: formatted,
            normaSugerida: std,
            isUserSet: true
          },
          { source: "welcome" }
        );
        locationHint.textContent = `Ubicación detectada (${formatted || cc.toUpperCase()}) · Norma sugerida: ${STANDARD_PROFILES[std].shortLabel}.`;
      } else {
        setSiteLocation({ lat, lon, isUserSet: true }, { source: "welcome" });
        applyLocaleFallback("No se pudo resolver la dirección por GPS.");
      }
    } catch {
      applyLocaleFallback("Permiso de ubicación no otorgado o sin respuesta.");
    } finally {
      if (btnDetect) {
        btnDetect.disabled = false;
        btnDetect.textContent = "📍 Detectar mi ubicación";
      }
    }
  }

  const btnDetect = dom("button", {
    type: "button",
    id: "btnWelcomeDetectLocation",
    className: "btn btn-secondary btn-xs",
    text: "📍 Detectar mi ubicación",
    onClick: detectLocationWithFallback
  });

  const btnGoogle = dom("button", {
    type: "button",
    id: "btnWelcomeGoogleLogin",
    className: "btn btn-primary welcome-btn-google",
    text: "Iniciar sesión con Google",
    onClick: async () => {
      updateProjectConfig(collectFormPatch(), { syncCloud: false });
      try {
        const sb = window.ensureSupabaseReady ? await window.ensureSupabaseReady() : window.supabase;
        if (sb && window.signInWithGoogle) {
          await window.signInWithGoogle();
          return;
        }
      } catch (err) {
        locationHint.textContent = `No se pudo iniciar OAuth con Google: ${err?.message || "error inesperado"}`;
      }
      // Fallback al modal de autenticación si Supabase no está configurado en entorno local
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
      updateProjectConfig(collectFormPatch({ isGuest: true }), { syncCloud: false });
      dismissWelcomeForSession();
      closeWelcomeOverlay();
    }
  });

  const guestNotice = dom("p", {
    id: "welcomeGuestDisclaimer",
    className: "welcome-guest-disclaimer",
    text: "Podés usar y probar las calculadoras sin compromiso, pero no podrás guardar ensayos ni historial en la nube."
  });

  const btnSaveSettings = dom("button", {
    type: "button",
    id: "btnWelcomeSaveSettings",
    className: "btn btn-primary",
    text: "💾 Guardar configuración",
    onClick: () => {
      updateProjectConfig(
        collectFormPatch({ resetTabOverrides: Boolean(chkApplyAll.checked) }),
        { syncCloud: true }
      );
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
          text: "Configurá tu proyecto y el paquete normativo de trabajo antes de comenzar."
        })
      ])
    ]),
    dom("div", { className: "welcome-section" }, [
      dom("div", { className: "welcome-norm-row" }, [
        dom("label", { for: "welcomeSelectStandard", text: "Paquete normativo por defecto:" }),
        btnDetect
      ]),
      stdSelect,
      locationHint
    ]),
    dom("div", { className: "welcome-form-grid" }, [
      dom("div", { className: "form-group" }, [
        dom("label", { for: "welcomeInputProjectName", text: "Nombre del proyecto (opcional):" }),
        inProject
      ]),
      dom("div", { className: "form-group" }, [
        dom("label", { for: "welcomeInputLocation", text: "Ubicación (opcional):" }),
        inLocation
      ]),
      dom("div", { className: "form-group" }, [
        dom("label", { for: "welcomeInputResponsible", text: "Responsable técnico (opcional):" }),
        inResponsible
      ])
    ]),
    wrapApplyAll,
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
  detectedLocationMeta = null;

  const titleEl = document.getElementById("welcomeTitle");
  const subtitleEl = document.getElementById("welcomeSubtitle");
  const stdSelect = document.getElementById("welcomeSelectStandard");
  const inProject = document.getElementById("welcomeInputProjectName");
  const inLocation = document.getElementById("welcomeInputLocation");
  const inResponsible = document.getElementById("welcomeInputResponsible");
  const locationHint = document.getElementById("welcomeLocationHint");
  const welcomeActions = document.getElementById("welcomeModeActions");
  const settingsActions = document.getElementById("welcomeSettingsActions");
  const wrapApplyAll = document.getElementById("welcomeWrapApplyAllTabs");
  const chkApplyAll = document.getElementById("welcomeChkApplyAllTabs");

  if (inProject) inProject.value = cfg.projectName || "";
  if (inLocation) inLocation.value = cfg.location?.region || cfg.location?.country || "";
  if (inResponsible) inResponsible.value = cfg.responsible || "";

  if (currentMode === "welcome" && !cfg.configured) {
    const sugg = detectLocaleSuggestion();
    if (stdSelect) stdSelect.value = sugg.standard;
    if (inLocation && !inLocation.value && sugg.country) inLocation.value = sugg.country;
    if (locationHint) {
      locationHint.textContent = `Normativa sugerida según tu entorno: ${STANDARD_PROFILES[sugg.standard].shortLabel} (${sugg.reason}). Podés cambiarla manualmente.`;
    }
  } else {
    if (stdSelect) stdSelect.value = cfg.defaultStandard || "AR";
    if (locationHint) {
      locationHint.textContent = `Norma por defecto actual: ${STANDARD_PROFILES[cfg.defaultStandard || "AR"].shortLabel}.`;
    }
  }

  if (currentMode === "settings") {
    if (titleEl) titleEl.textContent = "Configuración de Proyecto y Normativa";
    if (subtitleEl) subtitleEl.textContent = "Definí los datos del proyecto y el perfil normativo base de tus estudios.";
    if (welcomeActions) welcomeActions.style.display = "none";
    if (settingsActions) settingsActions.style.display = "grid";
    if (wrapApplyAll) wrapApplyAll.style.display = "flex";
    if (chkApplyAll) chkApplyAll.checked = false;
  } else {
    if (titleEl) titleEl.textContent = "Bienvenido a HormigonIA";
    if (subtitleEl) subtitleEl.textContent = "Configurá tu proyecto y el paquete normativo de trabajo antes de comenzar.";
    if (welcomeActions) welcomeActions.style.display = "flex";
    if (settingsActions) settingsActions.style.display = "none";
    if (wrapApplyAll) wrapApplyAll.style.display = "none";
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

  // Ruta rápida anónima fría: no esperar 1,05 s por Supabase cuando no hay sesión ni callback OAuth
  if (!isOAuthCallback && !hasStoredAuth) {
    if (isGuestMode() && !isWelcomeDismissed()) {
      openWelcomeOverlay({ mode: "welcome" });
    }
    return;
  }

  // Esperar a que Supabase resuelva la sesión (más margen cuando vuelve de callback OAuth)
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

  // Mientras se procesa un callback OAuth con access_token, no mostrar el overlay de bienvenida
  if (isOAuthCallback) return;

  if (isGuestMode() && !isWelcomeDismissed()) {
    openWelcomeOverlay({ mode: "welcome" });
  }
}
