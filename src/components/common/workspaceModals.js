/**
 * Modales de Espacio de Trabajo ("Nuevo Proyecto" y "Abrir Proyecto").
 * Construcción 100% segura vía DOM (createElement + textContent, cero innerHTML / alert / confirm).
 */

import { STANDARD_PROFILES, getProjectConfig } from "../../lib/projectConfig.js";
import {
  createNewProject,
  deleteProjectByIdAsync,
  formatTimeHHMM,
  getWorkspaceState,
  listSavedProjectsAsync,
  openProjectById
} from "../../lib/workspaceManager.js";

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

function closeModal(overlay) {
  if (!overlay) return;
  overlay.classList.remove("open");
  overlay.style.display = "none";
}

function formatDateTimeShort(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString("es-AR")} ${formatTimeHHMM(d)}`;
}

export function openNewProjectModal({ preselectedStandard } = {}) {
  if (typeof document === "undefined") return;
  let overlay = document.getElementById("workspaceNewProjectModal");
  if (!overlay) {
    overlay = dom("div", {
      id: "workspaceNewProjectModal",
      className: "ws-modal-overlay",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "wsNewProjTitle"
    });
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) closeModal(overlay);
    });
    document.body.appendChild(overlay);
  }

  while (overlay.firstChild) overlay.removeChild(overlay.firstChild);

  const wsState = getWorkspaceState();
  const cfg = getProjectConfig();

  const inpName = dom("input", {
    type: "text",
    id: "wsNewProjectName",
    className: "form-input",
    placeholder: "ej. Edificio Libertador / Tramo Ruta 9",
    value: "",
    "data-workspace-ignore": "1"
  });

  const inpLocation = dom("input", {
    type: "text",
    id: "wsNewProjectLocation",
    className: "form-input",
    placeholder: "ej. Córdoba, Argentina (opcional)",
    value: "",
    "data-workspace-ignore": "1"
  });

  const selStd = dom(
    "select",
    {
      id: "wsNewProjectStandard",
      className: "form-select",
      "data-workspace-ignore": "1"
    },
    Object.values(STANDARD_PROFILES).map((p) =>
      dom("option", { value: p.code, text: p.label })
    )
  );
  selStd.value = preselectedStandard || cfg.defaultStandard || "AR";

  const warnBox = wsState.hasUnsavedChanges
    ? dom("div", {
        className: "ws-modal-warn",
        text: "⚠️ El proyecto actual tiene cambios recientes pendientes de sincronizar. Se guardará respaldo local antes de abrir el nuevo espacio."
      })
    : null;

  const btnCreate = dom("button", {
    type: "button",
    id: "btnWsConfirmNewProject",
    className: "btn btn-primary btn-xs",
    text: "Crear nuevo proyecto",
    onClick: async () => {
      btnCreate.disabled = true;
      await createNewProject({
        name: inpName.value,
        location: inpLocation.value,
        defaultStandard: selStd.value
      });
      closeModal(overlay);
    }
  });

  const card = dom("div", { className: "ws-modal-card" }, [
    dom("div", { className: "ws-modal-header" }, [
      dom("h3", { id: "wsNewProjTitle", text: "✨ Nuevo Proyecto de Ingeniería" }),
      dom("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "✕",
        onClick: () => closeModal(overlay)
      })
    ]),
    warnBox,
    dom("div", { className: "form-group" }, [
      dom("label", { for: "wsNewProjectName", text: "Nombre del proyecto / obra:" }),
      inpName
    ]),
    dom("div", { className: "form-group" }, [
      dom("label", { for: "wsNewProjectLocation", text: "Ubicación (opcional):" }),
      inpLocation
    ]),
    dom("div", { className: "form-group" }, [
      dom("label", { for: "wsNewProjectStandard", text: "Normativa global del proyecto:" }),
      selStd,
      dom("p", {
        className: "text-muted",
        style: { fontSize: "0.72rem", marginTop: "4px", lineHeight: "1.35" },
        text: "Cada proyecto trabaja bajo una única normativa en todas sus pestañas."
      })
    ]),
    dom("div", { className: "ws-modal-actions" }, [
      dom("button", {
        type: "button",
        id: "btnWsCancelNewProject",
        className: "btn btn-secondary btn-xs",
        text: "Cancelar",
        onClick: () => closeModal(overlay)
      }),
      btnCreate
    ])
  ]);

  overlay.appendChild(card);
  overlay.style.display = "flex";
  overlay.classList.add("open");
  setTimeout(() => inpName.focus(), 20);
}

export async function openProjectsListModal() {
  if (typeof document === "undefined") return;
  let overlay = document.getElementById("workspaceOpenProjectModal");
  if (!overlay) {
    overlay = dom("div", {
      id: "workspaceOpenProjectModal",
      className: "ws-modal-overlay",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "wsOpenProjTitle"
    });
    overlay.addEventListener("click", (ev) => {
      if (ev.target === overlay) closeModal(overlay);
    });
    document.body.appendChild(overlay);
  }

  const listWrap = dom("div", { id: "wsOpenProjectList", className: "ws-project-list" }, [
    dom("div", { className: "ws-modal-empty", text: "Cargando proyectos guardados..." })
  ]);

  while (overlay.firstChild) overlay.removeChild(overlay.firstChild);
  overlay.appendChild(
    dom("div", { className: "ws-modal-card ws-modal-card-wide" }, [
      dom("div", { className: "ws-modal-header" }, [
        dom("h3", { id: "wsOpenProjTitle", text: "📂 Abrir Proyecto Guardado" }),
        dom("button", {
          type: "button",
          id: "btnWsCloseOpenModal",
          className: "btn btn-secondary btn-xs",
          text: "✕",
          onClick: () => closeModal(overlay)
        })
      ]),
      listWrap
    ])
  );

  overlay.style.display = "flex";
  overlay.classList.add("open");

  async function renderList() {
    const projects = await listSavedProjectsAsync();
    while (listWrap.firstChild) listWrap.removeChild(listWrap.firstChild);

    if (!projects.length) {
      listWrap.appendChild(
        dom("div", { className: "ws-modal-empty", text: "Todavía no hay proyectos guardados." })
      );
      return;
    }

    for (const proj of projects) {
      const btnOpen = dom("button", {
        type: "button",
        className: "btn btn-primary btn-xs ws-btn-open-item",
        "data-project-id": proj.id,
        text: proj.isActive ? "Activo" : "Abrir",
        disabled: Boolean(proj.isActive),
        onClick: async () => {
          btnOpen.disabled = true;
          await openProjectById(proj.id);
          closeModal(overlay);
        }
      });

      const actions = [btnOpen];
      if (!proj.isActive) {
        actions.push(
          dom("button", {
            type: "button",
            className: "btn btn-secondary btn-xs",
            text: "Eliminar",
            style: { color: "#ef4444" },
            onClick: async () => {
              await deleteProjectByIdAsync(proj.id);
              await renderList();
            }
          })
        );
      }

      const row = dom("div", { className: `ws-project-row${proj.isActive ? " is-active" : ""}` }, [
        dom("div", { className: "ws-project-meta" }, [
          dom("div", { className: "ws-project-title-line" }, [
            dom("strong", { text: proj.name || "Proyecto sin nombre" }),
            dom("span", { className: "ws-project-std-badge", text: proj.defaultStandard || "AR" }),
            dom("span", {
              className: "ws-project-src-badge",
              text: proj.source === "cloud" ? "☁️ Nube" : "💾 Local"
            })
          ]),
          dom("div", {
            className: "ws-project-sub",
            text: `${proj.location || "Sin ubicación"} · Últ. mod.: ${formatDateTimeShort(proj.updatedAt)}`
          })
        ]),
        dom("div", { className: "ws-project-row-actions" }, actions)
      ]);
      listWrap.appendChild(row);
    }
  }

  await renderList();
}
