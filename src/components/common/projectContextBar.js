/**
 * Barra superior de contexto activo (proyecto, normativa vigente de la pestaña y estado invitado)
 * + sincronización hacia los selectores normativos internos + bloqueo de guardado en modo invitado.
 * Construcción 100% segura vía DOM (cero innerHTML).
 */

import {
  STANDARD_PROFILES,
  TAB_DOM_TO_CONFIG_KEY,
  TAB_LABELS,
  getProjectConfig,
  getTabStandard,
  isGuestMode,
  setTabStandard
} from "../../lib/projectConfig.js";
import { openNewProjectModal, openProjectsListModal } from "./workspaceModals.js";
import {
  TAB_SHORT_LABELS,
  WORKSPACE_EVENT,
  formatTimeHHMMSS,
  getWorkspaceState,
  isWorkspaceRestoring,
  jumpToHistory,
  redo,
  saveWorkspaceNow,
  undo
} from "../../lib/workspaceManager.js";

export const GUEST_SAVE_TOOLTIP = "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube";

const SAVE_BUTTON_IDS = [
  "btnSaveSuelos_base_cte",
  "btnSaveSuelos_fisicas",
  "btnSaveSuelos_atterberg",
  "btnSaveSuelos_granulometria",
  "btnSaveSuelos_reconocimiento",
  "btnSaveSuelos_spt",
  "btnSaveSuelos_proctor",
  "btnSaveDcp",
  "btnSaveSoilSample",
  "btnSaveNewAridoLot",
  "btnUpdateExistingAridoLot",
  "btnSaveCurrentMix",
  "btnSaveProbetasLote",
  "btnSaveFreshConcrete",
  "btnOptSaveCarbono",
  "btnOptSavePareto",
  "btnOptCalSaveActivate"
];

let activeTabKey = "hormigon";
let isSyncingNormUI = false;

function dom(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null) continue;
    if (k === "className") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "disabled" || k === "checked" || k === "readOnly") node[k] = Boolean(v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  for (const child of children || []) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

export function resolveActiveTabKey() {
  const activeNav = document.querySelector(".nav-tab.active");
  const domTab = activeNav?.getAttribute("data-tab") || "";
  if (TAB_DOM_TO_CONFIG_KEY[domTab]) {
    activeTabKey = TAB_DOM_TO_CONFIG_KEY[domTab];
  }
  return activeTabKey;
}

export function setActiveTabFromDom(domTabName) {
  if (TAB_DOM_TO_CONFIG_KEY[domTabName]) {
    activeTabKey = TAB_DOM_TO_CONFIG_KEY[domTabName];
    renderContextBar();
    applyGuestSaveGuards(isGuestMode());
  }
}

let innerNormSelectorsBound = false;

export function bindInnerNormSelectors() {
  if (innerNormSelectorsBound || typeof document === "undefined") return;
  innerNormSelectorsBound = true;

  document.addEventListener("change", (ev) => {
    if (isSyncingNormUI || isWorkspaceRestoring()) return;
    const el = ev?.target;
    if (!el || !el.id) return;

    if (el.id === "selectNorma") {
      if (el.value === "CODE_21_UNE" && getTabStandard("hormigon") !== "ES") {
        setTabStandard("hormigon", "ES");
      } else if (el.value === "CIRSOC_201" && getTabStandard("hormigon") === "ES") {
        setTabStandard("hormigon", "AR");
      }
    } else if (el.id === "selectProbetasNorma") {
      if (el.value === "CODE_21_UNE" && getTabStandard("produccion") !== "ES") {
        setTabStandard("produccion", "ES");
      } else if (el.value === "CIRSOC_201" && getTabStandard("produccion") === "ES") {
        setTabStandard("produccion", "AR");
      }
    } else if (el.id === "selectLabSieveStandard") {
      if ((el.value === "UNE" || el.value === "ISO") && getTabStandard("aridos") !== "ES") {
        setTabStandard("aridos", "ES");
      } else if ((el.value === "ASTM" || el.value === "IRAM" || el.value === "ACI") && getTabStandard("aridos") === "ES") {
        setTabStandard("aridos", "AR");
      }
    } else if (el.id === "suelosGranNorma") {
      if (el.value === "UNE" && getTabStandard("suelos") !== "ES") {
        setTabStandard("suelos", "ES");
      } else if (el.value === "ASTM" && getTabStandard("suelos") === "ES") {
        setTabStandard("suelos", "AR");
      }
    }
  });
}

export function syncTabStandardToUI(tabKey, standardCode) {
  if (isSyncingNormUI) return;
  const prof = STANDARD_PROFILES[standardCode] || STANDARD_PROFILES.AR;
  isSyncingNormUI = true;
  try {
    if (tabKey === "suelos") {
      const selGran = document.getElementById("suelosGranNorma");
      if (selGran && selGran.value !== prof.suelosNorma) {
        selGran.value = prof.suelosNorma;
        selGran.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else if (tabKey === "aridos") {
      const selSieve = document.getElementById("selectLabSieveStandard");
      if (selSieve && selSieve.value !== prof.aridosNorma) {
        selSieve.value = prof.aridosNorma;
        selSieve.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else if (tabKey === "hormigon") {
      const selNorma = document.getElementById("selectNorma");
      if (selNorma && selNorma.value !== prof.hormigonNorma) {
        selNorma.value = prof.hormigonNorma;
        selNorma.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else if (tabKey === "produccion") {
      const selProbetas = document.getElementById("selectProbetasNorma");
      if (selProbetas && selProbetas.value !== prof.probetasNorma) {
        selProbetas.value = prof.probetasNorma;
        selProbetas.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else if (tabKey === "optimizacion") {
      const selOptNorma = document.getElementById("optSelectNorma");
      if (selOptNorma && selOptNorma.value !== prof.hormigonNorma) {
        selOptNorma.value = prof.hormigonNorma;
        selOptNorma.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  } finally {
    isSyncingNormUI = false;
  }
}

export function syncAllTabsStandardsToUI(cfg = getProjectConfig(), { skipHormigon = false } = {}) {
  for (const [tabKey, stdCode] of Object.entries(cfg.tabStandards || {})) {
    if (skipHormigon && tabKey === "hormigon") continue;
    syncTabStandardToUI(tabKey, stdCode);
  }
}

if (typeof window !== "undefined") {
  window.__syncAllTabsStandardsToUI = syncAllTabsStandardsToUI;
  window.__renderProjectContextBar = renderContextBar;
}

export function applyGuestSaveGuards(guest = isGuestMode()) {
  for (const id of SAVE_BUTTON_IDS) {
    const btn = document.getElementById(id);
    if (!btn) continue;

    if (guest) {
      if (btn.dataset.guestLocked !== "1") {
        btn.dataset.prevDisabled = btn.disabled ? "1" : "0";
        btn.dataset.prevTitle = btn.getAttribute("title") || "";
      }
      btn.dataset.guestLocked = "1";
      btn.disabled = true;
      btn.classList.add("guest-save-disabled");
      btn.setAttribute("title", GUEST_SAVE_TOOLTIP);
    } else if (btn.dataset.guestLocked === "1") {
      const wasDisabled = btn.dataset.prevDisabled === "1";
      const prevTitle = btn.dataset.prevTitle || "";
      delete btn.dataset.guestLocked;
      delete btn.dataset.prevDisabled;
      delete btn.dataset.prevTitle;
      btn.classList.remove("guest-save-disabled");
      btn.disabled = wasDisabled;
      if (prevTitle) btn.setAttribute("title", prevTitle);
      else btn.removeAttribute("title");
    }
  }
}

export function renderContextBar() {
  const host = document.getElementById("projectContextBar");
  if (!host) return;

  const cfg = getProjectConfig();
  const tabKey = resolveActiveTabKey();
  const activeTabStd = getTabStandard(tabKey);
  const isOverridden = Boolean(cfg.tabOverrides?.[tabKey] && activeTabStd !== cfg.defaultStandard);

  const projEl = document.getElementById("ctxProjectName");
  const tabLblEl = document.getElementById("ctxActiveTabLabel");
  const stdSelectEl = document.getElementById("ctxTabStandardSelect");
  const overridePill = document.getElementById("ctxTabOverridePill");
  const guestBadge = document.getElementById("ctxGuestBadge");
  const sessionBadge = document.getElementById("ctxSessionBadge");
  const btnQuickLogin = document.getElementById("btnCtxGoogleLogin");

  if (projEl) {
    const loc = cfg.location?.region || cfg.location?.country || "";
    const baseName = cfg.projectName || "Sin proyecto definido";
    projEl.textContent = loc ? `${baseName} · ${loc}` : baseName;
  }
  if (tabLblEl) {
    tabLblEl.textContent = `Norma (${TAB_LABELS[tabKey] || "Estudio"}):`;
  }
  if (stdSelectEl) {
    stdSelectEl.value = activeTabStd;
  }
  if (overridePill) {
    overridePill.style.display = isOverridden ? "inline-flex" : "none";
  }

  const guest = Boolean(cfg.isGuest);
  if (guestBadge) guestBadge.style.display = guest ? "inline-flex" : "none";
  if (btnQuickLogin) btnQuickLogin.style.display = guest ? "inline-flex" : "none";
  if (sessionBadge) sessionBadge.style.display = guest ? "none" : "inline-flex";
}

let wsHistoryOutsideBound = false;
let wsHistorySubscribed = false;

export function renderWorkspaceBarControls() {
  if (typeof document === "undefined") return;
  const st = getWorkspaceState();

  const btnUndo = document.getElementById("btnWsUndo");
  const btnRedo = document.getElementById("btnWsRedo");
  const badgeStatus = document.getElementById("wsSaveStatusBadge");
  const dropdown = document.getElementById("wsHistoryDropdown");

  if (btnUndo) btnUndo.disabled = !st.canUndo;
  if (btnRedo) btnRedo.disabled = !st.canRedo;
  if (badgeStatus) {
    badgeStatus.textContent = st.saveStatus?.label || "Guardado local";
    badgeStatus.setAttribute("data-ws-state", st.saveStatus?.state || "idle");
  }

  if (dropdown) {
    while (dropdown.firstChild) dropdown.removeChild(dropdown.firstChild);
    const entries = Array.isArray(st.historyEntries) ? [...st.historyEntries].reverse() : [];
    if (entries.length === 0) {
      dropdown.appendChild(dom("div", { className: "ws-history-empty", text: "Sin acciones registradas" }));
    } else {
      for (const entry of entries) {
        const cls = `ws-history-item${entry.isCurrent ? " is-current" : ""}${entry.isFuture ? " is-future" : ""}`;
        const itemBtn = dom(
          "button",
          {
            type: "button",
            className: cls,
            "data-history-index": String(entry.index),
            onClick: () => {
              jumpToHistory(entry.index);
              dropdown.style.display = "none";
              dropdown.classList.remove("open");
            }
          },
          [
            dom("span", { className: "ws-history-time", text: formatTimeHHMMSS(entry.timestamp) }),
            dom("span", { className: "ws-history-tab", text: TAB_SHORT_LABELS[entry.tab] || entry.tab || "Proyecto" }),
            dom("span", { className: "ws-history-desc", text: entry.label })
          ]
        );
        dropdown.appendChild(itemBtn);
      }
    }
  }
}

export function mountProjectContextBar() {
  const host = document.getElementById("projectContextBar");
  if (!host) return;

  while (host.firstChild) host.removeChild(host.firstChild);

  const stdSelect = dom(
    "select",
    {
      id: "ctxTabStandardSelect",
      className: "ctx-std-select",
      "aria-label": "Normativa vigente de la pestaña actual",
      onChange: (e) => {
        const tabKey = resolveActiveTabKey();
        const chosen = e.target.value;
        setTabStandard(tabKey, chosen);
        syncTabStandardToUI(tabKey, chosen);
      }
    },
    Object.values(STANDARD_PROFILES).map((p) =>
      dom("option", { value: p.code, text: p.shortLabel })
    )
  );

  const btnConfig = dom("button", {
    type: "button",
    id: "btnOpenProjectConfig",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Configurar",
    title: "Editar datos del proyecto y normativa en Proyecto y Obra",
    onClick: () => {
      if (typeof window !== "undefined" && typeof window.switchTab === "function") {
        window.switchTab("proyecto-obra");
      } else {
        document.querySelector('.nav-tab[data-tab="proyecto-obra"]')?.click();
      }
      setTimeout(() => {
        document.getElementById("proyectoConfigSection")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 160);
    }
  });

  const btnWsNew = dom("button", {
    type: "button",
    id: "btnWsNew",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Nuevo",
    title: "Crear un proyecto nuevo",
    onClick: () => openNewProjectModal()
  });

  const btnWsOpen = dom("button", {
    type: "button",
    id: "btnWsOpen",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Abrir",
    title: "Abrir un proyecto guardado",
    onClick: () => openProjectsListModal()
  });

  const btnWsSave = dom("button", {
    type: "button",
    id: "btnWsSave",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Guardar",
    title: "Guardar estado actual del proyecto",
    onClick: () => saveWorkspaceNow({ forceCloud: true })
  });

  const wsStatusBadge = dom("span", {
    id: "wsSaveStatusBadge",
    className: "ws-status-pill",
    text: "Guardado local"
  });

  const btnWsUndo = dom("button", {
    type: "button",
    id: "btnWsUndo",
    className: "btn btn-secondary btn-xs ctx-btn ctx-hist-icon",
    text: "↩",
    title: "Deshacer (Ctrl+Z)",
    disabled: true,
    onClick: () => undo()
  });

  const btnWsRedo = dom("button", {
    type: "button",
    id: "btnWsRedo",
    className: "btn btn-secondary btn-xs ctx-btn ctx-hist-icon",
    text: "↪",
    title: "Rehacer (Ctrl+Y)",
    disabled: true,
    onClick: () => redo()
  });

  const historyDropdown = dom("div", {
    id: "wsHistoryDropdown",
    className: "ws-history-dropdown",
    style: { display: "none" }
  });

  const btnWsHistoryToggle = dom("button", {
    type: "button",
    id: "btnWsHistoryToggle",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Historial ▾",
    title: "Ver acciones recientes del proyecto",
    onClick: (ev) => {
      ev.stopPropagation();
      const isOpen = historyDropdown.style.display === "block";
      if (!isOpen) renderWorkspaceBarControls();
      historyDropdown.style.display = isOpen ? "none" : "block";
      historyDropdown.classList.toggle("open", !isOpen);
    }
  });

  const historyWrap = dom("div", { className: "ws-history-wrap" }, [btnWsHistoryToggle, historyDropdown]);

  if (!wsHistoryOutsideBound && typeof document !== "undefined") {
    wsHistoryOutsideBound = true;
    document.addEventListener("click", (ev) => {
      const dd = document.getElementById("wsHistoryDropdown");
      const wrap = dd?.closest(".ws-history-wrap");
      if (dd && dd.style.display === "block" && wrap && !wrap.contains(ev.target)) {
        dd.style.display = "none";
        dd.classList.remove("open");
      }
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        const dd = document.getElementById("wsHistoryDropdown");
        if (dd && dd.style.display === "block") {
          dd.style.display = "none";
          dd.classList.remove("open");
        }
      }
    });
  }

  if (!wsHistorySubscribed && typeof window !== "undefined") {
    wsHistorySubscribed = true;
    window.addEventListener(WORKSPACE_EVENT, () => {
      renderWorkspaceBarControls();
    });
  }

  const btnGoogle = dom("button", {
    type: "button",
    id: "btnCtxGoogleLogin",
    className: "btn btn-primary btn-xs ctx-btn-google",
    text: "Iniciar sesión con Google",
    onClick: async () => {
      try {
        const sb = window.ensureSupabaseReady ? await window.ensureSupabaseReady() : window.supabase;
        if (sb && window.signInWithGoogle) {
          await window.signInWithGoogle();
          return;
        }
      } catch {
        // Fallback al modal de login si OAuth falla
      }
      const authModal = document.getElementById("authModal");
      if (authModal) {
        authModal.open = true;
        authModal.classList.add("open");
      }
    }
  });

  const leftGroup = dom("div", { className: "ctx-group ctx-project-group" }, [
    dom("span", { className: "ctx-kicker", text: "📁 Proyecto:" }),
    dom("strong", { id: "ctxProjectName", className: "ctx-project-name", text: "Sin proyecto definido" }),
    btnConfig
  ]);

  const workspaceGroup = dom("div", { className: "ctx-group ctx-ws-group" }, [
    btnWsNew,
    btnWsOpen,
    btnWsSave,
    wsStatusBadge
  ]);

  const historyGroup = dom("div", { className: "ctx-group ctx-history-group" }, [
    btnWsUndo,
    btnWsRedo,
    historyWrap
  ]);

  const centerGroup = dom("div", { className: "ctx-group ctx-norm-group" }, [
    dom("label", { id: "ctxActiveTabLabel", for: "ctxTabStandardSelect", className: "ctx-kicker", text: "Norma:" }),
    stdSelect,
    dom("span", {
      id: "ctxTabOverridePill",
      className: "ctx-override-pill",
      text: "Personalizada",
      title: "Esta pestaña usa un perfil normativo independiente del proyecto",
      style: { display: "none" }
    })
  ]);

  const rightGroup = dom("div", { className: "ctx-group ctx-session-group" }, [
    dom("span", {
      id: "ctxGuestBadge",
      className: "guest-badge",
      text: "Modo invitado · Sin guardado en la nube"
    }),
    dom("span", {
      id: "ctxSessionBadge",
      className: "ctx-session-badge",
      text: "☁️ Guardado activo",
      style: { display: "none" }
    }),
    btnGoogle
  ]);

  host.append(leftGroup, workspaceGroup, historyGroup, centerGroup, rightGroup);
  renderContextBar();
  renderWorkspaceBarControls();
  applyGuestSaveGuards(isGuestMode());
}
