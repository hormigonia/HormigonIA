/**
 * Barra compacta de contexto de Obra dentro de `Estudio de Suelos`.
 * La configuración completa de proyecto, dirección postal, mapa Leaflet, origen de mezcla
 * (in situ vs. planta externa) y pre-diagnóstico regional vive ahora en `Proyecto y Obra`.
 *
 * Construcción 100% DOM segura (cero innerHTML).
 */

import { getProjectConfig } from "../../lib/projectConfig.js";
import {
  formatCoordinatesPair,
  formatSiteDisplaySummary,
  getSiteLocation,
  subscribeSiteLocation
} from "../../lib/siteLocation.js";
import { clearNode, el } from "./domUtils.js";

export function mountSuelosRegionalPanel(container) {
  if (!container) return null;
  clearNode(container);

  const projectChip = el("span", {
    className: "suelos-ctx-chip suelos-ctx-chip-project",
    id: "suelosCtxProjectChip",
    text: "Proyecto: Sin definir"
  });
  const locationChip = el("span", {
    className: "suelos-ctx-chip suelos-ctx-chip-location",
    id: "suelosCtxLocationChip",
    text: "Ubicación: —"
  });
  const originChip = el("span", {
    className: "suelos-ctx-chip suelos-ctx-chip-origin",
    id: "suelosCtxOriginChip",
    text: "Origen: Planta externa"
  });

  const btnGoProyecto = el("button", {
    type: "button",
    id: "btnSuelosGoProyecto",
    className: "btn btn-secondary btn-xs suelos-ctx-action-btn",
    text: "Cambiar en Proyecto y Obra"
  });

  btnGoProyecto.addEventListener("click", () => {
    if (typeof window !== "undefined" && typeof window.switchTab === "function") {
      window.switchTab("proyecto-obra");
    } else {
      document.querySelector('.nav-tab[data-tab="proyecto-obra"]')?.click();
    }
  });

  const bar = el("div", { className: "suelos-compact-ctx-bar", id: "suelosCompactContextBar" }, [
    el("div", { className: "suelos-compact-ctx-info" }, [
      projectChip,
      locationChip,
      originChip
    ]),
    btnGoProyecto
  ]);

  container.appendChild(bar);

  function render() {
    const cfg = getProjectConfig();
    const loc = getSiteLocation();
    projectChip.textContent = `Proyecto: ${cfg.projectName || "Sin definir"}`;
    const place = formatSiteDisplaySummary(loc);
    const coordsShort = formatCoordinatesPair(loc.lat, loc.lon, 4);
    locationChip.textContent = coordsShort
      ? place && place !== coordsShort
        ? `Obra: ${place} (${coordsShort})`
        : `Obra: ${coordsShort}`
      : `Obra: ${place}`;
    originChip.textContent = loc.inSitu
      ? "Elaboración in situ · A4 = 0,00 kg CO₂/m³"
      : loc.route
        ? `Planta externa · ${String(loc.route.distanceKm).replace(".", ",")} km`
        : "Origen: Planta externa";
    originChip.className = `suelos-ctx-chip ${loc.inSitu ? "suelos-ctx-chip-ok" : "suelos-ctx-chip-origin"}`;
  }

  const unsubLoc = subscribeSiteLocation(() => render());
  const onCfgChange = () => render();
  if (typeof window !== "undefined") {
    window.addEventListener("projectConfig:changed", onCfgChange);
  }

  render();

  return {
    destroy: () => {
      unsubLoc();
      if (typeof window !== "undefined") {
        window.removeEventListener("projectConfig:changed", onCfgChange);
      }
    }
  };
}
