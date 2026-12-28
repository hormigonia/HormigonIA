/**
 * Gestor PWA e indicador discreto de conectividad (offline / online).
 * - Registra /sw.js después del evento load para no penalizar FCP/LCP/TBT en 4G.
 * - Muestra un aviso discreto #offlineStatusBanner cuando cae la conexión y lo oculta al volver.
 * Seguridad: 0 usos de innerHTML. Solo DOM seguro.
 */

let isPwaInit = false;

function ensureOfflineBanner() {
  let banner = document.getElementById("offlineStatusBanner");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "offlineStatusBanner";
    banner.className = "offline-status-banner";
    banner.setAttribute("role", "status");
    banner.setAttribute("aria-live", "polite");
    banner.textContent = "Sin conexión — el Curso Técnico y datos locales siguen disponibles";
    document.body.appendChild(banner);
  }
  return banner;
}

export function updateOfflineBannerState() {
  if (typeof document === "undefined" || typeof navigator === "undefined") return;
  const banner = ensureOfflineBanner();
  const isOffline = navigator.onLine === false;
  banner.classList.toggle("is-visible", isOffline);
  banner.setAttribute("aria-hidden", isOffline ? "false" : "true");
}

function showSwUpdateBanner() {
  if (typeof document === "undefined") return;
  let banner = document.getElementById("swUpdateBanner");
  if (banner) {
    banner.classList.add("is-visible");
    return;
  }
  banner = document.createElement("div");
  banner.id = "swUpdateBanner";
  banner.className = "sw-update-banner is-visible";
  banner.setAttribute("role", "status");
  banner.setAttribute("aria-live", "polite");

  const msg = document.createElement("span");
  msg.textContent = "Hay una nueva versión de HormigónIA disponible.";

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "btnSwUpdateReload";
  btn.className = "btn btn-primary btn-xs sw-update-btn";
  btn.textContent = "Actualizar ahora";
  btn.addEventListener("click", () => {
    window.location.reload();
  });

  banner.appendChild(msg);
  banner.appendChild(btn);
  document.body.appendChild(banner);
}

export function initPwaManager() {
  if (isPwaInit || typeof window === "undefined" || typeof document === "undefined") return;
  isPwaInit = true;

  updateOfflineBannerState();
  window.addEventListener("online", updateOfflineBannerState);
  window.addEventListener("offline", updateOfflineBannerState);

  const registerSw = () => {
    if (!("serviceWorker" in navigator)) return;
    if (window.location.protocol !== "https:" && window.location.protocol !== "http:") return;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadNotified = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloadNotified) return;
      reloadNotified = true;
      showSwUpdateBanner();
    });
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Fallo silencioso en entornos sin soporte SW o navegación privada estricta
    });
  };

  if (document.readyState === "complete") {
    registerSw();
  } else {
    window.addEventListener("load", registerSw, { once: true });
  }
}
