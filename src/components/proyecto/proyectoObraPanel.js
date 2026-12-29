/**
 * Panel central `Proyecto y Obra` (primera pestaña de navegación principal).
 * Unifica en un único flujo ortogonal (estética Bauhaus):
 *   A) Datos generales del proyecto y paquete normativo por defecto (mismo store `projectConfig`).
 *   B) Ubicación unificada de la obra (búsqueda por dirección postal Nominatim, GPS, Lat/Lon,
 *      referencia del sitio y mapa interactivo Leaflet cargado de forma diferida).
 *   C) Modalidad de origen de la mezcla: «Elaboración in situ» vs. planta externa y Etapa A4.
 *   D) Pre-diagnóstico regional orientativo (SoilGrids 2.0 + Macrostrat + aviso obligatorio).
 *
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML, 0 <input type="number">.
 * Terminología: siempre "hormigón" (jamás "concreto" ni "obra chica").
 */

import {
  STANDARD_PROFILES,
  getProjectConfig,
  updateProjectConfig
} from "../../lib/projectConfig.js";
import {
  SAME_SITE_THRESHOLD_KM,
  clearPlantLocation,
  formatCoordinatesPair,
  geocodeAddressNominatim,
  getPlantLocation,
  getSiteLocation,
  hasValidSiteCoordinates,
  haversineKm,
  isPureCountryText,
  parseCoordinatesPair,
  reverseGeocodeNominatim,
  setInSituMode,
  setPlantLocation,
  setPlantRoute,
  setSiteLocation,
  subscribeSiteLocation,
  buildSameSiteRoute
} from "../../lib/siteLocation.js";
import {
  consultarPrediagnosticoRegional,
  consultarTrayectoPlanta
} from "../../lib/suelosApi.js";
import { ensureTabInitialized, registerTabInit } from "../../lib/lazyInit.js";
import { openNewProjectModal, openProjectsListModal } from "../common/workspaceModals.js";
import { syncWorkspaceControlsPlacement } from "../common/projectContextBar.js";
import { clearNode, el, formatNum, parseOptionalNumber } from "../suelos/domUtils.js";

const PROGRESS_DURATION_MS = 20000;
const PROGRESS_MAX_WAIT_PCT = 95;
const ADDRESS_DEBOUNCE_MS = 450;
const DEFAULT_DISCLAIMER =
  "Información regional orientativa (SoilGrids 2.0: perfil 0–2 m a 250 m de resolución + Macrostrat: cartografía geológica regional). Útil exclusivamente para planificar la campaña de reconocimiento; NO reemplaza calicatas, sondeos SPT/CPT ni ensayos de laboratorio in situ, y NO se inyecta en cálculos de capacidad portante ni durabilidad.";

function buildStatusChip(text, tone = "neutral", id = undefined) {
  return el("span", {
    id,
    className: `proyecto-status-chip proyecto-chip-${tone}`,
    text
  });
}

function formatUncertaintyBand(band, decimals = 1, unit = "") {
  if (!band || typeof band !== "object") return "—";
  const q05 = formatNum(band.q05, decimals, null);
  const q95 = formatNum(band.q95, decimals, null);
  if (q05 === null && q95 === null) return "—";
  const suffix = unit ? ` ${unit}` : "";
  return `P05–P95: ${q05 ?? "—"} – ${q95 ?? "—"}${suffix}`;
}

let isProyectoPanelInitialized = false;

export function mountProyectoObraPanel(container) {
  if (!container) return null;
  clearNode(container);

  let mapClickMode = "obra"; // "obra" | "planta"
  let mapInstance = null;
  let markerInstance = null;
  let plantMarkerInstance = null;
  let routePolyline = null;
  let activeAbort = null;
  let routeAbort = null;
  let addressAbort = null;
  let addressDebounceId = null;
  let rafId = null;
  let finishTimerId = null;
  let hideTimerId = null;
  let lastResultData = null;

  const initialCfg = getProjectConfig();
  const initialLoc = getSiteLocation();

  // =========================================================================
  // SECCIÓN A — DATOS GENERALES DEL PROYECTO Y NORMATIVA
  // =========================================================================
  const inputProjectName = el("input", {
    type: "text",
    id: "inputProyectoNombre",
    className: "form-input",
    maxlength: "120",
    placeholder: "ej. Edificio Mirador / Ruta 9",
    value: initialCfg.projectName || "",
    autocomplete: "off"
  });

  const inputResponsible = el("input", {
    type: "text",
    id: "inputProyectoResponsable",
    className: "form-input",
    maxlength: "120",
    placeholder: "ej. Ing. / Lab. responsable",
    value: initialCfg.responsible || "",
    autocomplete: "off"
  });

  const selectNormaDefault = el(
    "select",
    { id: "selectProyectoNormaDefault", className: "form-input" },
    Object.values(STANDARD_PROFILES).map((prof) =>
      el("option", { value: prof.code, text: prof.label })
    )
  );
  selectNormaDefault.value = initialCfg.defaultStandard || "AR";

  const cfgFeedback = el("div", {
    id: "proyectoConfigFeedback",
    className: "proyecto-inline-msg proyecto-msg-info",
    style: { display: "none" }
  });

  const btnWsNew = el("button", {
    type: "button",
    id: "btnWsNew",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Nuevo",
    title: "Crear un proyecto nuevo"
  });

  const btnWsOpen = el("button", {
    type: "button",
    id: "btnWsOpen",
    className: "btn btn-secondary btn-xs ctx-btn",
    text: "Abrir",
    title: "Abrir un proyecto guardado"
  });

  const proyectoWsSharedSlot = el("div", {
    id: "proyectoWsSharedSlot",
    className: "proyecto-ws-shared-slot"
  });

  const proyectoWsToolbar = el("div", { id: "proyectoWsToolbar", className: "proyecto-ws-toolbar" }, [
    el("div", { className: "ctx-group ctx-ws-file-group" }, [btnWsNew, btnWsOpen]),
    proyectoWsSharedSlot
  ]);

  const configSection = el("section", { className: "proyecto-card", id: "proyectoConfigSection" }, [
    el("div", { className: "proyecto-card-head proyecto-card-head-stacked" }, [
      el("div", { className: "proyecto-card-title-group" }, [
        el("h2", { className: "proyecto-card-title", text: "Proyecto y Normativa" }),
        el("p", {
          className: "proyecto-card-subtitle",
          text: "Gestión del proyecto y marco normativo único en todas las pestañas."
        })
      ]),
      proyectoWsToolbar
    ]),
    el("div", { className: "proyecto-form-grid proyecto-grid-2" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoNombre", text: "Nombre del proyecto" }),
        inputProjectName
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoResponsable", text: "Responsable técnico" }),
        inputResponsible
      ])
    ]),
    el("div", { className: "proyecto-form-grid proyecto-grid-1" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "selectProyectoNormaDefault", text: "Normativa global del proyecto" }),
        selectNormaDefault
      ])
    ]),
    cfgFeedback
  ]);

  // =========================================================================
  // SECCIÓN B — UBICACIÓN UNIFICADA DE OBRA Y MAPA INTERACTIVO
  // =========================================================================
  const initialAddrRaw = initialLoc.direccionTexto || initialLoc.localidadPais || "";
  const addressInput = el("input", {
    type: "text",
    id: "inputProyectoAddressSearch",
    className: "form-input",
    placeholder: "ej. Rafael Calzada, Buenos Aires o calle y número",
    value: isPureCountryText(initialAddrRaw) ? "" : initialAddrRaw,
    autocomplete: "off"
  });

  const btnSearchAddress = el("button", {
    type: "button",
    id: "btnProyectoSearchAddress",
    className: "btn btn-secondary proyecto-btn",
    text: "Buscar dirección"
  });

  const addressStatus = el("div", {
    id: "proyectoAddressStatus",
    className: "proyecto-inline-msg proyecto-msg-info",
    style: { display: "none" }
  });

  const addressSuggestions = el("div", {
    id: "proyectoAddressSuggestions",
    className: "proyecto-address-suggestions",
    role: "listbox",
    "aria-label": "Sugerencias de dirección postal",
    style: { display: "none" }
  });

  const initialHasCoords = hasValidSiteCoordinates(initialLoc);
  const coordsInput = el("input", {
    type: "text",
    id: "inputProyectoSiteCoords",
    className: "form-input",
    placeholder: "Sin ubicación fijada (Lat, Lon)",
    value: initialHasCoords ? formatCoordinatesPair(initialLoc.lat, initialLoc.lon, 6) : "",
    autocomplete: "off",
    inputmode: "text"
  });

  const labelInput = el("input", {
    type: "text",
    id: "inputProyectoSiteLabel",
    className: "form-input",
    placeholder: "ej. Predio Norte / Lote 12 (opcional)",
    value: initialLoc.referenciaSitio || initialLoc.label || "",
    autocomplete: "off",
    maxlength: "140"
  });

  const btnGps = el("button", {
    type: "button",
    id: "btnProyectoUseGps",
    className: "btn btn-secondary proyecto-btn",
    text: "Mi Ubicación GPS"
  });

  const btnApplyCoords = el("button", {
    type: "button",
    id: "btnProyectoApplyCoords",
    className: "btn btn-primary proyecto-btn",
    text: "Fijar Ubicación"
  });

  const btnModeObra = el("button", {
    type: "button",
    id: "btnProyectoMapClickObra",
    className: "map-click-mode-btn active",
    text: "Clic marca Obra"
  });

  const btnModePlanta = el("button", {
    type: "button",
    id: "btnProyectoMapClickPlanta",
    className: "map-click-mode-btn",
    text: "Clic marca Planta"
  });

  const mapModeBar = el("div", { className: "map-click-mode-bar", id: "proyectoMapModeBar" }, [
    btnModeObra,
    btnModePlanta
  ]);

  const mapContainer = el("div", {
    id: "proyectoSiteMap",
    className: "proyecto-map-canvas"
  });

  const siteCoordsChip = buildStatusChip(
    initialHasCoords ? formatCoordinatesPair(initialLoc.lat, initialLoc.lon, 4) : "Sin ubicación",
    initialHasCoords ? "neutral" : "warn",
    "proyectoSiteCoordsChip"
  );
  const sitePlaceChip = buildStatusChip(
    initialLoc.localidadPais || initialLoc.referenciaSitio || (initialHasCoords ? "Ubicación fijada" : "Sin ubicación fijada"),
    initialHasCoords ? "ok" : "warn",
    "proyectoSitePlaceChip"
  );

  const locationFeedback = el("div", {
    id: "proyectoLocationFeedback",
    className: "proyecto-inline-msg proyecto-msg-info",
    style: { display: "none" }
  });

  const ubicacionSection = el("section", { className: "proyecto-card", id: "proyectoUbicacionSection" }, [
    el("div", { className: "proyecto-card-head" }, [
      el("div", { className: "proyecto-card-title-group" }, [
        el("h2", { className: "proyecto-card-title", text: "Ubicación de la Obra" }),
        el("p", {
          className: "proyecto-card-subtitle",
          text: "Fuente única sincronizada con Estudio de Suelos, Laboratorio de Hormigón, Producción y Curado, Optimización y Carbono y encabezados de reporte."
        })
      ]),
      el("div", { className: "proyecto-chips-row" }, [
        sitePlaceChip,
        siteCoordsChip
      ])
    ]),
    el("div", { className: "proyecto-address-grid" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoAddressSearch", text: "Buscar dirección postal o localidad" }),
        addressInput
      ]),
      btnSearchAddress
    ]),
    addressStatus,
    addressSuggestions,
    el("div", { className: "proyecto-form-grid proyecto-grid-2" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoSiteCoords", text: "Coordenadas de Obra (Lat, Lon)" }),
        coordsInput
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoSiteLabel", text: "Referencia del sitio (opcional)" }),
        labelInput
      ])
    ]),
    el("div", { className: "proyecto-actions-grid" }, [
      btnApplyCoords,
      btnGps
    ]),
    locationFeedback,
    mapModeBar,
    mapContainer,
    el("p", {
      className: "proyecto-map-hint",
      text: "Hacé clic en el mapa o arrastrá el marcador para actualizar la obra. Cuando se usa planta elaboradora externa, también podés marcar la planta desde el mapa."
    })
  ]);

  // =========================================================================
  // SECCIÓN C — MODALIDAD DE ORIGEN DE LA MEZCLA Y ETAPA A4
  // =========================================================================
  const chkInSitu = el("input", {
    type: "checkbox",
    id: "chkProyectoInSitu",
    checked: Boolean(initialLoc.inSitu)
  });

  const inSituActiveBanner = el("div", {
    id: "proyectoInSituBadge",
    className: "proyecto-insitu-banner",
    style: { display: initialLoc.inSitu ? "flex" : "none" }
  }, [
    el("strong", {
      text: "Elaboración in situ activa · Trayecto mixer A4 = 0,00 kg CO₂/m³"
    }),
    el("div", { className: "route-summary-metrics proyecto-insitu-kpis" }, [
      el("div", { className: "route-metric-item" }, [
        el("span", { className: "route-metric-lbl", text: "Distancia" }),
        el("strong", { id: "proyectoInSituDistVal", text: "0,0 km" })
      ]),
      el("div", { className: "route-metric-item route-metric-ok" }, [
        el("span", { className: "route-metric-lbl", text: "Tiempo de traslado" }),
        el("strong", { id: "proyectoInSituTimeVal", text: "0 min" })
      ]),
      el("div", { className: "route-metric-item" }, [
        el("span", {
          className: "route-metric-lbl",
          text: "Carbono traslado A4 (mixer)",
          title: "Etapa A4 (EN 15804): emisiones de CO₂ del transporte en camión mixer desde planta hasta obra."
        }),
        el("strong", { id: "proyectoInSituA4Val", text: "0,00 kg CO₂/m³" })
      ])
    ])
  ]);

  const plantCoordsInput = el("input", {
    type: "text",
    id: "inputProyectoPlantCoords",
    className: "form-input",
    placeholder: "ej. -34.580000, -58.420000",
    value: initialLoc.plant && !initialLoc.inSitu
      ? formatCoordinatesPair(initialLoc.plant.lat, initialLoc.plant.lon, 6)
      : "",
    autocomplete: "off",
    inputmode: "text"
  });

  const plantLabelInput = el("input", {
    type: "text",
    id: "inputProyectoPlantLabel",
    className: "form-input",
    placeholder: "ej. Planta Norte (opcional)",
    value: !initialLoc.inSitu ? initialLoc.plant?.label || "" : "",
    autocomplete: "off",
    maxlength: "140"
  });

  const mixerCapInput = el("input", {
    type: "text",
    id: "inputProyectoMixerCap",
    className: "form-input",
    placeholder: "ej. 8,0 · 1–20",
    value: initialLoc.route?.mixerCapacityM3
      ? String(initialLoc.route.mixerCapacityM3).replace(".", ",")
      : "8,0",
    autocomplete: "off",
    inputmode: "decimal"
  });

  const btnCalcRoute = el("button", {
    type: "button",
    id: "btnProyectoCalcRoute",
    className: "btn btn-primary proyecto-btn",
    text: "Calcular Trayecto y A4"
  });

  const btnClearPlant = el("button", {
    type: "button",
    id: "btnProyectoClearPlant",
    className: "btn btn-secondary proyecto-btn",
    text: "Quitar Planta",
    style: { display: initialLoc.plant && !initialLoc.inSitu ? "inline-flex" : "none" }
  });

  const routeSummaryBox = el("div", {
    id: "proyectoRouteSummaryBox",
    className: "route-summary-card",
    style: { display: initialLoc.route && !initialLoc.inSitu ? "flex" : "none" }
  });

  const externalPlantWrap = el("div", {
    id: "proyectoExternalPlantFields",
    className: "proyecto-external-plant",
    style: { display: initialLoc.inSitu ? "none" : "flex" }
  }, [
    el("div", { className: "proyecto-form-grid proyecto-grid-3" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantCoords", text: "Planta (Lat, Lon)" }),
        plantCoordsInput
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantLabel", text: "Nombre planta (opcional)" }),
        plantLabelInput
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoMixerCap", text: "Capacidad mixer (m³)" }),
        mixerCapInput
      ])
    ]),
    el("div", { className: "proyecto-actions-grid" }, [
      btnCalcRoute,
      btnClearPlant
    ]),
    routeSummaryBox
  ]);

  const origenSection = el("section", { className: "proyecto-card", id: "proyectoOrigenSection" }, [
    el("div", { className: "proyecto-card-head" }, [
      el("div", { className: "proyecto-card-title-group" }, [
        el("h2", { className: "proyecto-card-title", text: "Origen del Hormigón y Traslado a Obra (Carbono A4)" }),
        el("p", {
          className: "proyecto-card-subtitle",
          text: "Sincronizado con Laboratorio de Hormigón, Producción y Curado y Optimización y Carbono."
        })
      ]),
      el("div", { className: "proyecto-chips-row" }, [
        buildStatusChip(
          initialLoc.inSitu ? "En obra (A4 = 0)" : "Planta externa",
          initialLoc.inSitu ? "ok" : "neutral",
          "proyectoOriginStatusChip"
        )
      ])
    ]),
    el("label", { className: "proyecto-insitu-check", for: "chkProyectoInSitu" }, [
      chkInSitu,
      el("span", {
        text: "Elaboración in situ (hormigonera o planta instalada en la misma obra)"
      })
    ]),
    inSituActiveBanner,
    externalPlantWrap
  ]);

  // =========================================================================
  // SECCIÓN D — PRE-DIAGNÓSTICO REGIONAL ORIENTATIVO
  // =========================================================================
  const btnRunRegional = el("button", {
    type: "button",
    id: "btnProyectoRunRegional",
    className: "btn btn-primary proyecto-btn",
    text: "Consultar Pre-diagnóstico Regional (SoilGrids + Macrostrat)"
  });

  const progressStatusText = el("span", {
    id: "proyectoRegionalProgressText",
    className: "suelos-reg-progress-text",
    text: "Consultando perfil edáfico y geología regional..."
  });
  const progressPctText = el("span", {
    id: "proyectoRegionalProgressPct",
    className: "suelos-reg-progress-pct",
    text: "0%"
  });
  const progressFill = el("div", {
    id: "proyectoRegionalProgressFill",
    className: "suelos-reg-progress-fill",
    style: { width: "0%" }
  });
  const progressWrap = el("div", {
    id: "proyectoRegionalProgressWrap",
    className: "suelos-reg-progress-wrap",
    style: { display: "none" }
  }, [
    el("div", { className: "suelos-reg-progress-head" }, [
      progressStatusText,
      progressPctText
    ]),
    el("div", { className: "suelos-reg-progress-track" }, [progressFill]),
    el("div", {
      className: "suelos-reg-progress-sub",
      text: "Las bases globales SoilGrids 2.0 y Macrostrat pueden demorar hasta ~18–20 s según la zona."
    })
  ]);

  const regionalResults = el("div", {
    id: "proyectoRegionalResults",
    className: "suelos-reg-results"
  });

  const regionalSection = el("details", { className: "proyecto-card proyecto-regional-details", id: "proyectoRegionalSection" }, [
    el("summary", { className: "proyecto-card-head proyecto-regional-summary" }, [
      el("div", { className: "proyecto-card-title-group" }, [
        el("h2", { className: "proyecto-card-title", text: "Pre-diagnóstico Regional de Suelos" }),
        el("p", {
          className: "proyecto-card-subtitle",
          text: "SoilGrids 2.0 (perfil 0–2 m, 250 m) + cartografía geológica Macrostrat para planificar la campaña."
        })
      ]),
      el("div", { className: "proyecto-chips-row proyecto-regional-summary-actions" }, [
        buildStatusChip("Solo orientativo", "info"),
        el("span", { className: "proyecto-details-caret", "aria-hidden": "true", text: "▾" })
      ])
    ]),
    el("div", { className: "proyecto-regional-body" }, [
      el("div", { className: "proyecto-actions-single" }, [btnRunRegional]),
      progressWrap,
      regionalResults
    ])
  ]);

  // Al pulsar Consultar Pre-diagnóstico Regional se despliega automáticamente el acordeón
  btnRunRegional.addEventListener("click", () => {
    regionalSection.open = true;
  }, true);

  // Montaje en retícula Bauhaus: arriba 2 columnas (Datos & Norma + Origen & A4), centro Mapa único, abajo Acordeón Pre-diagnóstico
  const topGrid = el("div", { className: "proyecto-top-grid", id: "proyectoTopGrid" }, [
    configSection,
    origenSection
  ]);
  const rootGrid = el("div", { className: "proyecto-layout", id: "proyectoObraRoot" }, [
    topGrid,
    ubicacionSection,
    regionalSection
  ]);
  container.appendChild(rootGrid);

  // =========================================================================
  // HELPERS DE FEEDBACK / ESTADO
  // =========================================================================
  function showMsg(node, text, tone = "info") {
    if (!node) return;
    if (!text) {
      node.style.display = "none";
      node.textContent = "";
      return;
    }
    node.style.display = "block";
    node.className = `proyecto-inline-msg proyecto-msg-${tone}`;
    node.textContent = text;
  }

  function clearProgressTimers() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (finishTimerId !== null) {
      clearTimeout(finishTimerId);
      finishTimerId = null;
    }
    if (hideTimerId !== null) {
      clearTimeout(hideTimerId);
      hideTimerId = null;
    }
  }

  let currentProgressPct = 0;

  function setProgressVisual(pct, statusText) {
    const clamped = Math.max(0, Math.min(100, pct));
    currentProgressPct = clamped;
    progressFill.style.width = `${clamped.toFixed(1)}%`;
    progressPctText.textContent = `${Math.round(clamped)}%`;
    if (statusText) progressStatusText.textContent = statusText;
  }

  function startProgressBar() {
    clearProgressTimers();
    progressFill.style.transition = "none";
    progressWrap.style.display = "flex";
    setProgressVisual(2, "Consultando perfil edáfico y geología regional...");
    const startTs = performance.now();
    const tick = (now) => {
      const elapsed = Math.max(0, now - startTs);
      const t = Math.min(1, elapsed / PROGRESS_DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const targetPct = Math.max(2, eased * PROGRESS_MAX_WAIT_PCT);
      const elapsedS = (elapsed / 1000).toFixed(0);
      setProgressVisual(
        targetPct,
        elapsed > 10000
          ? `Consultando perfil edáfico y geología regional... (${elapsedS} s)`
          : "Consultando perfil edáfico y geología regional..."
      );
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(tick);
  }

  function completeProgressBar(onHidden) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    progressFill.style.transition = "width 280ms cubic-bezier(0.22, 1, 0.36, 1)";
    requestAnimationFrame(() => {
      setProgressVisual(Math.max(currentProgressPct, 100), "Pre-diagnóstico regional completado.");
    });
    finishTimerId = setTimeout(() => {
      hideTimerId = setTimeout(() => {
        progressWrap.style.display = "none";
        progressFill.style.transition = "none";
        if (typeof onHidden === "function") onHidden();
      }, 180);
    }, 300);
  }

  function cancelProgressBarImmediate() {
    clearProgressTimers();
    progressWrap.style.display = "none";
    progressFill.style.transition = "none";
    setProgressVisual(0, "Consultando perfil edáfico y geología regional...");
  }

  function renderRegionalIdle() {
    clearNode(regionalResults);
    regionalResults.appendChild(
      el("div", { className: "suelos-reg-idle" }, [
        el("strong", {
          text: "Pre-diagnóstico listo para consultar."
        }),
        el("p", {
          text: "Consulta en paralelo ISRIC SoilGrids 2.0 (textura, densidad aparente, pH, CEC e incertidumbre en 0–200 cm) y Macrostrat (unidad geológica, edad y litología) para las coordenadas activas."
        })
      ])
    );
  }

  function renderRegionalResults(data, warnings = [], errors = []) {
    clearNode(regionalResults);
    if (errors && errors.length > 0 && !data) {
      regionalResults.appendChild(
        el("div", { className: "suelos-status-card suelos-status-error" }, [
          el("strong", { text: "No se pudo consultar el pre-diagnóstico regional:" }),
          el("ul", { className: "suelos-status-list" }, errors.map((e) => el("li", { text: String(e) })))
        ])
      );
      return;
    }
    if (!data) {
      renderRegionalIdle();
      return;
    }
    lastResultData = data;

    regionalResults.appendChild(
      el("div", { className: "suelos-reg-status-row" }, [
        buildStatusChip(
          data.soilgrids_ok ? "SoilGrids 2.0: OK" : "SoilGrids 2.0: Sin datos",
          data.soilgrids_ok ? "ok" : "warn"
        ),
        buildStatusChip(
          data.macrostrat_ok ? "Macrostrat: OK" : "Macrostrat: Sin datos",
          data.macrostrat_ok ? "ok" : "warn"
        ),
        data.cache_hit ? buildStatusChip("Caché (~110 m)", "neutral") : null,
        typeof data.duracion_ms === "number"
          ? buildStatusChip(`${(data.duracion_ms / 1000).toFixed(1)} s`, "neutral")
          : null
      ])
    );

    if (Array.isArray(warnings) && warnings.length > 0) {
      regionalResults.appendChild(
        el("div", { className: "suelos-reg-warnings" }, [
          el("ul", { className: "suelos-status-list" }, warnings.map((w) => el("li", { text: String(w) })))
        ])
      );
    }

    if (Array.isArray(data.alertasCampana) && data.alertasCampana.length > 0) {
      regionalResults.appendChild(
        el(
          "div",
          { className: "suelos-reg-alerts-wrap" },
          data.alertasCampana.map((al) =>
            el("div", { className: `suelos-reg-alert suelos-reg-alert-${al.nivel === "warning" ? "warning" : "info"}` }, [
              el("div", { className: "suelos-reg-alert-title", text: al.titulo || "Observación de campaña" }),
              el("div", { className: "suelos-reg-alert-detail", text: al.detalle || "" }),
              al.accionCampana
                ? el("div", { className: "suelos-reg-alert-action", text: `Sugerencia para campaña: ${al.accionCampana}` })
                : null
            ])
          )
        )
      );
    }

    if (data.macrostrat_ok && data.macrostrat) {
      const mc = data.macrostrat;
      const mcRows = [
        ["Unidad", mc.unidad || "—"],
        mc.formacion && mc.formacion !== mc.unidad ? ["Formación", mc.formacion] : null,
        ["Edad", mc.edad || "—"],
        ["Litología", mc.litologia || "—"],
        mc.unidadesSecundarias && mc.unidadesSecundarias.length > 0
          ? ["Otras unidades", mc.unidadesSecundarias.join(" · ")]
          : null
      ].filter(Boolean);

      regionalResults.appendChild(
        el("div", { className: "suelos-reg-card" }, [
          el("div", { className: "suelos-reg-card-title", text: "Geología Regional (Macrostrat)" }),
          el("div", { className: "suelos-reg-kv-grid" }, mcRows.flatMap(([k, v]) => [
            el("span", { className: "suelos-reg-k", text: k }),
            el("span", { className: "suelos-reg-v", text: v })
          ])),
          mc.descripcion ? el("p", { className: "suelos-reg-desc", text: mc.descripcion }) : null
        ])
      );
    }

    if (data.soilgrids_ok && data.soilgrids) {
      const sg = data.soilgrids;
      const res = sg.resumen0a200cm || {};
      const band = res.bandaIncertidumbre || {};
      const kpiItems = [
        { label: "Arena (0–2 m)", val: formatNum(res.arenaPct, 1), unit: "%", sub: formatUncertaintyBand(band.arenaPct, 1, "%") },
        { label: "Limo (0–2 m)", val: formatNum(res.limoPct, 1), unit: "%", sub: res.texturaAproximada || "Textura aprox." },
        { label: "Arcilla (0–2 m)", val: formatNum(res.arcillaPct, 1), unit: "%", sub: formatUncertaintyBand(band.arcillaPct, 1, "%") },
        { label: "Dens. aparente", val: formatNum(res.densidadAparenteGcm3, 2), unit: "g/cm³", sub: formatUncertaintyBand(band.densidadAparenteGcm3, 2) },
        { label: "pH (H₂O)", val: formatNum(res.ph, 2), unit: "", sub: formatUncertaintyBand(band.ph, 2) },
        { label: "CEC", val: formatNum(res.cecCmolKg, 1), unit: "cmol/kg", sub: formatUncertaintyBand(band.cecCmolKg, 1) }
      ];

      const kpiGrid = el("div", { className: "suelos-reg-kpi-grid" }, kpiItems.map((it) =>
        el("div", { className: "suelos-reg-kpi" }, [
          el("span", { className: "suelos-reg-kpi-lbl", text: it.label }),
          el("div", { className: "suelos-reg-kpi-val" }, [
            el("strong", { text: it.val }),
            it.unit ? el("span", { className: "suelos-reg-kpi-unit", text: ` ${it.unit}` }) : null
          ]),
          el("span", { className: "suelos-reg-kpi-sub", text: it.sub })
        ])
      ));

      const horizontes = Array.isArray(sg.horizontes) ? sg.horizontes : [];
      const tbody = el("tbody", {}, horizontes.map((h) => {
        const inc = h.incertidumbre || {};
        return el("tr", {}, [
          el("td", { text: h.profundidad || "—" }),
          el("td", { text: formatNum(h.arenaPct, 1) }),
          el("td", { text: formatNum(h.limoPct, 1) }),
          el("td", { text: formatNum(h.arcillaPct, 1), title: formatUncertaintyBand(inc.arcillaPct, 1, "%") }),
          el("td", { text: formatNum(h.densidadAparenteGcm3, 2) }),
          el("td", { text: formatNum(h.ph, 2), title: formatUncertaintyBand(inc.ph, 2) }),
          el("td", { text: formatNum(h.cecCmolKg, 1), title: formatUncertaintyBand(inc.cecCmolKg, 1) })
        ]);
      }));

      regionalResults.appendChild(
        el("div", { className: "suelos-reg-card" }, [
          el("div", { className: "suelos-reg-card-title" }, [
            el("span", { text: "Perfil Edáfico Estimado (SoilGrids 2.0 · 250 m)" }),
            res.texturaAproximada
              ? el("span", { className: "suelos-reg-texture-tag", text: res.texturaAproximada })
              : null
          ]),
          kpiGrid,
          el("details", { className: "suelos-reg-details" }, [
            el("summary", { text: "Ver perfil estimado por profundidad (6 horizontes · 0–200 cm)" }),
            el("div", { className: "table-responsive suelos-reg-table-wrap" }, [
              el("table", { className: "data-table small-table suelos-reg-table" }, [
                el("thead", {}, [
                  el("tr", {}, [
                    el("th", { text: "Prof." }),
                    el("th", { text: "Arena %" }),
                    el("th", { text: "Limo %" }),
                    el("th", { text: "Arcilla %" }),
                    el("th", { text: "ρd g/cm³" }),
                    el("th", { text: "pH" }),
                    el("th", { text: "CEC" })
                  ])
                ]),
                tbody
              ])
            ])
          ])
        ])
      );
    }

    regionalResults.appendChild(
      el("div", { className: "suelos-reg-disclaimer" }, [
        el("strong", { text: "Aviso técnico obligatorio: " }),
        el("span", { text: data.avisoObligatorio || DEFAULT_DISCLAIMER })
      ])
    );
  }

  function formatNumEs(val, decimals = 1) {
  const s = formatNum(val, decimals);
  return typeof s === "string" ? s.replace(".", ",") : String(s);
}

function renderRouteSummary(route) {
    clearNode(routeSummaryBox);
    if (!route || route.method === "in_situ") {
      routeSummaryBox.style.display = "none";
      return;
    }
    routeSummaryBox.style.display = "flex";
    const isSameSite = route.method === "same_site";
    const alertCls =
      route.transitAlertLevel === "critical"
        ? "warn-critical"
        : route.transitAlertLevel === "warning"
          ? "warn-amber"
          : "ok";
    const methodBadge = isSameSite
      ? "Misma ubicación (< 50 m)"
      : route.method === "osrm"
        ? "Ruta vial (OSRM)"
        : "Estimación aprox.";

    routeSummaryBox.appendChild(
      el("div", { className: "route-summary-metrics" }, [
        el("div", { className: "route-metric-item" }, [
          el("span", { className: "route-metric-lbl", text: "Distancia" }),
          el("strong", { text: `${formatNumEs(route.distanceKm, 1)} km` }),
          el("span", { className: "route-metric-sub", text: `Ida y vuelta: ${formatNumEs(route.roundTripKm, 1)} km` })
        ]),
        el("div", { className: `route-metric-item route-metric-${alertCls}` }, [
          el("span", { className: "route-metric-lbl", text: "Tiempo de traslado" }),
          el("strong", { text: `${formatNumEs(route.durationMin, 0)} min` }),
          el("span", {
            className: "route-metric-sub",
            text: isSameSite
              ? "Sin trayecto vial"
              : route.transitAlertLevel === "critical"
                ? "Supera 90 min"
                : route.transitAlertLevel === "warning"
                  ? "Cerca de 90 min"
                  : "Dentro de 60 min"
          })
        ]),
        el("div", { className: "route-metric-item" }, [
          el("span", {
          className: "route-metric-lbl",
          text: "Carbono traslado A4 (mixer)",
          title: "Etapa A4 (EN 15804): emisiones de CO₂ del transporte en camión mixer desde planta hasta obra."
        }),
          el("strong", { text: `${route.gwpA4KgCo2M3 > 0 ? "+" : ""}${formatNumEs(route.gwpA4KgCo2M3, 2)} kg CO₂/m³` }),
          el("span", { className: "route-metric-sub", text: `${methodBadge} · ${formatNumEs(route.mixerCapacityM3, 1)} m³` })
        ])
      ])
    );

    if (Array.isArray(route.warnings) && route.warnings.length > 0) {
      routeSummaryBox.appendChild(
        el("div", { className: "route-summary-warn", text: route.warnings.join(" ") })
      );
    }
  }

  function setMapClickMode(mode) {
    const cur = getSiteLocation();
    const target = mode === "planta" && !cur.inSitu ? "planta" : "obra";
    mapClickMode = target;
    btnModeObra.classList.toggle("active", mapClickMode === "obra");
    btnModePlanta.classList.toggle("active", mapClickMode === "planta");
  }

  function applyInSituUiState(isInSitu) {
    const flag = Boolean(isInSitu);
    chkInSitu.checked = flag;
    inSituActiveBanner.style.display = flag ? "flex" : "none";
    externalPlantWrap.style.display = flag ? "none" : "flex";
    plantCoordsInput.disabled = flag;
    plantLabelInput.disabled = flag;
    mixerCapInput.disabled = flag;
    btnCalcRoute.disabled = flag;
    btnClearPlant.disabled = flag;
    btnModePlanta.disabled = flag;
    btnModePlanta.style.display = flag ? "none" : "inline-flex";
    mapModeBar.classList.toggle("is-single-mode", flag);
    if (flag && mapClickMode === "planta") {
      setMapClickMode("obra");
    }
    const chip = document.getElementById("proyectoOriginStatusChip");
    if (chip) {
      chip.textContent = flag ? "En obra (A4 = 0,00)" : "Planta externa";
      chip.className = `proyecto-status-chip proyecto-chip-${flag ? "ok" : "neutral"}`;
    }
  }

  function syncUiFromConfig(cfg) {
    if (!cfg) return;
    if (document.activeElement !== inputProjectName) {
      inputProjectName.value = cfg.projectName || "";
    }
    if (document.activeElement !== inputResponsible) {
      inputResponsible.value = cfg.responsible || "";
    }
    if (document.activeElement !== selectNormaDefault) {
      selectNormaDefault.value = cfg.defaultStandard || "AR";
    }
  }

  function syncUiFromLocation(loc, { moveMap = true } = {}) {
    if (!loc) return;
    const hasCoords = hasValidSiteCoordinates(loc);
    const formattedFull = hasCoords ? formatCoordinatesPair(loc.lat, loc.lon, 6) : "";
    const formattedShort = hasCoords ? formatCoordinatesPair(loc.lat, loc.lon, 4) : "Sin ubicación";

    if (document.activeElement !== coordsInput) {
      coordsInput.value = formattedFull;
    }
    if (document.activeElement !== labelInput) {
      labelInput.value = loc.referenciaSitio || loc.label || "";
    }
    if (document.activeElement !== addressInput) {
      const addrText = loc.direccionTexto || loc.localidadPais || "";
      if (addrText && !isPureCountryText(addrText)) addressInput.value = addrText;
    }
    siteCoordsChip.textContent = formattedShort;
    siteCoordsChip.className = `proyecto-status-chip proyecto-chip-${hasCoords ? "neutral" : "warn"}`;
    sitePlaceChip.textContent =
      loc.localidadPais || loc.referenciaSitio || (hasCoords ? "Ubicación fijada" : "Sin ubicación fijada");
    sitePlaceChip.className = `proyecto-status-chip proyecto-chip-${hasCoords ? "ok" : "warn"}`;

    applyInSituUiState(loc.inSitu);

    if (!loc.inSitu) {
      if (loc.plant) {
        if (document.activeElement !== plantCoordsInput) {
          plantCoordsInput.value = formatCoordinatesPair(loc.plant.lat, loc.plant.lon, 6);
        }
        if (document.activeElement !== plantLabelInput) {
          plantLabelInput.value = loc.plant.label || "";
        }
        btnClearPlant.style.display = "inline-flex";
      } else {
        if (document.activeElement !== plantCoordsInput) plantCoordsInput.value = "";
        if (document.activeElement !== plantLabelInput) plantLabelInput.value = "";
        btnClearPlant.style.display = "none";
      }
      if (loc.route && document.activeElement !== mixerCapInput) {
        mixerCapInput.value = String(loc.route.mixerCapacityM3).replace(".", ",");
      }
      renderRouteSummary(loc.route || null);
    } else {
      routeSummaryBox.style.display = "none";
    }

    if (moveMap && mapInstance && typeof window !== "undefined" && window.L) {
      if (hasCoords) {
        if (!markerInstance) {
          markerInstance = window.L.marker([loc.lat, loc.lon], { draggable: true }).addTo(mapInstance);
          markerInstance.on("dragend", () => {
            const pos = markerInstance.getLatLng();
            coordsInput.value = formatCoordinatesPair(pos.lat, pos.lng, 6);
            applySiteCoordinates(pos.lat, pos.lng, { doReverse: true });
          });
        } else {
          markerInstance.setLatLng([loc.lat, loc.lon]);
        }
        mapInstance.setView([loc.lat, loc.lon], 15);
      } else if (markerInstance) {
        mapInstance.removeLayer(markerInstance);
        markerInstance = null;
        mapInstance.setView([-25, -58], 3);
      }
      ensurePlantMarkerAndPolyline(loc);
    }
  }

  function createPlantDivIcon() {
    if (typeof window === "undefined" || !window.L?.divIcon) return undefined;
    return window.L.divIcon({
      className: "plant-map-marker",
      html: "",
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  function ensurePlantMarkerAndPolyline(loc) {
    if (!mapInstance || typeof window === "undefined" || !window.L) return;
    const L = window.L;
    const showPlant = Boolean(loc?.plant && !loc?.inSitu);
    const route = !loc?.inSitu ? loc?.route || null : null;

    if (showPlant) {
      if (!plantMarkerInstance) {
        const iconOpts = { draggable: true };
        const icon = createPlantDivIcon();
        if (icon) iconOpts.icon = icon;
        plantMarkerInstance = L.marker([loc.plant.lat, loc.plant.lon], iconOpts).addTo(mapInstance);
        const markerEl = plantMarkerInstance.getElement?.();
        if (markerEl && markerEl.classList?.contains("plant-map-marker")) {
          markerEl.textContent = "P";
        }
        plantMarkerInstance.bindTooltip("Planta de Hormigón (arrastrá para mover)");
        plantMarkerInstance.on("dragend", () => {
          const pos = plantMarkerInstance.getLatLng();
          plantCoordsInput.value = formatCoordinatesPair(pos.lat, pos.lng, 6);
          runRouteCalculation(pos.lat, pos.lng);
        });
      } else {
        plantMarkerInstance.setLatLng([loc.plant.lat, loc.plant.lon]);
      }
    } else if (plantMarkerInstance) {
      mapInstance.removeLayer(plantMarkerInstance);
      plantMarkerInstance = null;
    }

    if (route && route.method !== "same_site" && Array.isArray(route.geometry) && route.geometry.length >= 2) {
      const styleOpts = {
        color: route.method === "osrm" ? "#f59e0b" : "#94a3b8",
        weight: 3.5,
        opacity: 0.9,
        dashArray: route.method === "osrm" ? null : "6 6"
      };
      if (!routePolyline) {
        routePolyline = L.polyline(route.geometry, styleOpts).addTo(mapInstance);
      } else {
        routePolyline.setLatLngs(route.geometry);
        routePolyline.setStyle(styleOpts);
      }
    } else if (routePolyline) {
      mapInstance.removeLayer(routePolyline);
      routePolyline = null;
    }
  }

  function applyDetectedLocationToProject(place, { quiet = false } = {}) {
    if (!place || typeof place !== "object") return;
    const code = place.normaSugerida;
    const patch = {
      location: {
        country: place.country || "",
        region: place.localidadPais || place.region || "",
        countryCode: place.countryCode || "",
        source: "site_location"
      }
    };
    if (code === "AR" || code === "ES" || code === "US") {
      patch.defaultStandard = code;
      patch.resetTabOverrides = true;
    }
    updateProjectConfig(patch);
    if (!quiet && (code === "AR" || code === "ES" || code === "US")) {
      const where = place.localidadPais || place.country || "";
      showMsg(
        locationFeedback,
        `Ubicación fijada${where ? ` (${where})` : ""} · Normativa sugerida: ${code}. Podés cambiarla en cualquier momento desde la barra superior.`,
        "info"
      );
    }
  }

  async function applySiteCoordinates(lat, lon, { label, direccionTexto, localidadPais, normaSugerida, doReverse = true, placeMeta = null } = {}) {
    const patch = {
      lat,
      lon,
      isUserSet: true
    };
    if (label !== undefined) patch.referenciaSitio = label;
    if (direccionTexto !== undefined) patch.direccionTexto = direccionTexto;
    if (localidadPais !== undefined) patch.localidadPais = localidadPais;
    if (normaSugerida !== undefined) patch.normaSugerida = normaSugerida;

    const saved = setSiteLocation(patch, { source: "proyecto" });
    if (!saved) {
      showMsg(locationFeedback, "Coordenadas inválidas. Usá latitud ∈ [-90, 90] y longitud ∈ [-180, 180].", "error");
      return null;
    }
    syncUiFromLocation(saved, { moveMap: true });

    if (placeMeta) {
      applyDetectedLocationToProject(placeMeta);
    } else if (doReverse) {
      const rev = await reverseGeocodeNominatim(saved.lat, saved.lon);
      if (rev.ok && rev.place) {
        const updated = setSiteLocation(
          {
            lat: saved.lat,
            lon: saved.lon,
            direccionTexto: rev.place.direccionTexto,
            localidadPais: rev.place.localidadPais,
            normaSugerida: rev.place.normaSugerida,
            isUserSet: true
          },
          { source: "proyecto" }
        );
        if (updated) syncUiFromLocation(updated, { moveMap: false });
        applyDetectedLocationToProject(rev.place);
      }
    }

    // Recalcular ruta solo si NO está en modo in situ y hay planta externa cargada
    const cur = getSiteLocation();
    if (!cur.inSitu && cur.plant) {
      runRouteCalculation(cur.plant.lat, cur.plant.lon);
    }
    return saved;
  }

  async function runAddressSearch(query) {
    const q = String(query || "").trim();
    clearNode(addressSuggestions);
    if (q.length < 3) {
      addressSuggestions.style.display = "none";
      showMsg(addressStatus, "");
      return;
    }
    if (addressAbort) {
      try { addressAbort.abort(); } catch { /* noop */ }
      addressAbort = null;
    }
    const ctrl = new AbortController();
    addressAbort = ctrl;
    btnSearchAddress.disabled = true;
    showMsg(addressStatus, "Buscando dirección postal...", "info");

    const resp = await geocodeAddressNominatim(q, { signal: ctrl.signal, limit: 5 });
    if (addressAbort !== ctrl) return;
    addressAbort = null;
    btnSearchAddress.disabled = false;

    if (resp.aborted) return;
    if (!resp.ok) {
      addressSuggestions.style.display = "none";
      showMsg(addressStatus, resp.error || "No se pudo consultar la dirección.", "warning");
      return;
    }
    if (!resp.results.length) {
      addressSuggestions.style.display = "none";
      showMsg(addressStatus, "Sin resultados para esa dirección. Probá agregando localidad o país.", "warning");
      return;
    }

    showMsg(addressStatus, "Seleccioná una opción de la lista para fijar la obra:", "info");
    resp.results.forEach((place) => {
      const btn = el("button", {
        type: "button",
        className: "proyecto-address-item",
        role: "option",
        onClick: () => {
          addressInput.value = place.direccionTexto;
          addressSuggestions.style.display = "none";
          clearNode(addressSuggestions);
          showMsg(addressStatus, "");
          applySiteCoordinates(place.lat, place.lon, {
            direccionTexto: place.direccionTexto,
            localidadPais: place.localidadPais,
            normaSugerida: place.normaSugerida,
            doReverse: false,
            placeMeta: place
          });
        }
      }, [
        el("strong", { text: place.localidadPais || place.country || "Ubicación" }),
        el("span", { text: place.direccionTexto })
      ]);
      addressSuggestions.appendChild(btn);
    });
    addressSuggestions.style.display = "grid";
  }

  async function runRouteCalculation(plantaLat, plantaLon, { labelOverride } = {}) {
    const cur = getSiteLocation();
    if (cur.inSitu) return;

    const capParsed = parseOptionalNumber(mixerCapInput.value);
    const mixerCapacityM3 = capParsed !== null && capParsed >= 1 && capParsed <= 20 ? capParsed : 8.0;
    mixerCapInput.value = String(mixerCapacityM3).replace(".", ",");

    const saved = setPlantLocation(
      {
        lat: plantaLat,
        lon: plantaLon,
        label: labelOverride !== undefined ? labelOverride : plantLabelInput.value
      },
      { source: "proyecto" }
    );
    if (!saved) {
      showMsg(locationFeedback, "Coordenadas de planta inválidas. Usá lat ∈ [-90, 90] y lon ∈ [-180, 180].", "error");
      return;
    }
    btnClearPlant.style.display = "inline-flex";
    plantCoordsInput.value = formatCoordinatesPair(saved.plant.lat, saved.plant.lon, 6);

    // Guardia Haversine < 50 m: no consultar OSRM
    const distKm = haversineKm(saved.lat, saved.lon, saved.plant.lat, saved.plant.lon);
    if (distKm < SAME_SITE_THRESHOLD_KM) {
      const sameRoute = buildSameSiteRoute(mixerCapacityM3);
      const updatedSame = setPlantRoute(sameRoute, { source: "proyecto" });
      renderRouteSummary(updatedSame?.route || null);
      ensurePlantMarkerAndPolyline(updatedSame);
      return;
    }

    if (routeAbort) {
      try { routeAbort.abort(); } catch { /* noop */ }
      routeAbort = null;
    }
    const controller = new AbortController();
    routeAbort = controller;
    btnCalcRoute.disabled = true;
    btnCalcRoute.textContent = "Calculando...";

    const resp = await consultarTrayectoPlanta(
      {
        obraLat: saved.lat,
        obraLon: saved.lon,
        plantaLat: saved.plant.lat,
        plantaLon: saved.plant.lon,
        mixerCapacityM3,
        inSitu: false
      },
      { signal: controller.signal }
    );

    if (routeAbort !== controller) return;
    routeAbort = null;
    btnCalcRoute.disabled = false;
    btnCalcRoute.textContent = "Calcular Trayecto y A4";

    if (resp.aborted) return;
    if (resp.ok && resp.data) {
      const updated = setPlantRoute(
        {
          ...resp.data,
          warnings: resp.warnings || []
        },
        { source: "proyecto" }
      );
      renderRouteSummary(updated?.route || null);
      ensurePlantMarkerAndPolyline(updated);
    } else {
      showMsg(locationFeedback, resp.errors?.[0] || "No se pudo calcular el trayecto planta → obra.", "warning");
    }
  }

  async function runRegionalPrediagnosis() {
    const loc = getSiteLocation();
    if (!hasValidSiteCoordinates(loc)) {
      showMsg(
        locationFeedback,
        "Fijá primero la ubicación de la obra (dirección postal, GPS, coordenadas o clic en el mapa) antes de consultar el pre-diagnóstico regional.",
        "warning"
      );
      return;
    }
    if (activeAbort) {
      try { activeAbort.abort(); } catch { /* noop */ }
      activeAbort = null;
    }
    const controller = new AbortController();
    activeAbort = controller;
    btnRunRegional.disabled = true;
    clearNode(regionalResults);
    startProgressBar();

    const resp = await consultarPrediagnosticoRegional(
      { lat: loc.lat, lon: loc.lon },
      { signal: controller.signal }
    );

    if (activeAbort !== controller) return;
    activeAbort = null;
    btnRunRegional.disabled = false;

    if (resp.aborted) {
      cancelProgressBarImmediate();
      return;
    }

    completeProgressBar(() => {
      if (resp.ok && resp.data) {
        if (resp.data.ubicacionDetectada) {
          const det = resp.data.ubicacionDetectada;
          applyDetectedLocationToProject({
            country: det.country || "",
            localidadPais: [det.region, det.country].filter(Boolean).join(", "),
            countryCode: det.countryCode || "",
            normaSugerida: det.normaSugerida || ""
          }, { quiet: true });
        }
        renderRegionalResults(resp.data, resp.warnings, []);
      } else {
        renderRegionalResults(null, resp.warnings, resp.errors);
      }
    });
  }

  function initMapIfNeeded() {
    if (typeof window === "undefined") return;
    if (typeof window.L === "undefined") {
      if (window.HormigonLazyInit?.ensureLeafletLoaded) {
        window.HormigonLazyInit.ensureLeafletLoaded().then((L) => {
          if (L && mapContainer.offsetWidth > 0) {
            initMapIfNeeded();
          }
        });
      }
      return;
    }
    const loc = getSiteLocation();
    const hasCoords = hasValidSiteCoordinates(loc);
    if (!mapInstance) {
      if (mapContainer.offsetWidth === 0 && mapContainer.offsetHeight === 0) return;
      const L = window.L;
      mapInstance = L.map(mapContainer).setView(
        hasCoords ? [loc.lat, loc.lon] : [-25, -58],
        hasCoords ? 15 : 3
      );

      const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
      }).addTo(mapInstance);

      const satLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Tiles &copy; Esri", maxZoom: 19 }
      );

      L.control.layers({ Callejero: osmLayer, Satelital: satLayer }, null, { position: "topright" }).addTo(mapInstance);

      if (hasCoords) {
        markerInstance = L.marker([loc.lat, loc.lon], { draggable: true }).addTo(mapInstance);
        markerInstance.on("dragend", () => {
          const pos = markerInstance.getLatLng();
          coordsInput.value = formatCoordinatesPair(pos.lat, pos.lng, 6);
          applySiteCoordinates(pos.lat, pos.lng, { doReverse: true });
        });
      }

      mapInstance.on("click", (ev) => {
        const { lat, lng } = ev.latlng;
        if (mapClickMode === "planta" && !getSiteLocation().inSitu) {
          plantCoordsInput.value = formatCoordinatesPair(lat, lng, 6);
          runRouteCalculation(lat, lng);
        } else {
          if (!markerInstance) {
            markerInstance = L.marker([lat, lng], { draggable: true }).addTo(mapInstance);
            markerInstance.on("dragend", () => {
              const pos = markerInstance.getLatLng();
              coordsInput.value = formatCoordinatesPair(pos.lat, pos.lng, 6);
              applySiteCoordinates(pos.lat, pos.lng, { doReverse: true });
            });
          } else {
            markerInstance.setLatLng([lat, lng]);
          }
          coordsInput.value = formatCoordinatesPair(lat, lng, 6);
          applySiteCoordinates(lat, lng, { doReverse: true });
        }
      });

      ensurePlantMarkerAndPolyline(loc);

      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => {
          if (mapInstance && mapContainer.offsetWidth > 0 && mapContainer.offsetHeight > 0) {
            mapInstance.invalidateSize();
          }
        });
        ro.observe(mapContainer);
      }
    } else {
      if (hasCoords) {
        mapInstance.setView([loc.lat, loc.lon], 15);
        if (!markerInstance) {
          markerInstance = window.L.marker([loc.lat, loc.lon], { draggable: true }).addTo(mapInstance);
        } else {
          markerInstance.setLatLng([loc.lat, loc.lon]);
        }
      } else {
        if (markerInstance) {
          mapInstance.removeLayer(markerInstance);
          markerInstance = null;
        }
        mapInstance.setView([-25, -58], 3);
      }
      ensurePlantMarkerAndPolyline(loc);
      setTimeout(() => mapInstance?.invalidateSize(), 120);
    }
  }

  // =========================================================================
  // EVENTOS
  // =========================================================================
  btnWsNew.addEventListener("click", () => openNewProjectModal());
  btnWsOpen.addEventListener("click", () => openProjectsListModal());

  const applyReactiveProjectConfig = () => {
    const chosenStd = selectNormaDefault.value || "AR";
    updateProjectConfig({
      projectName: inputProjectName.value.trim(),
      responsible: inputResponsible.value.trim(),
      defaultStandard: chosenStd,
      configured: true
    });
  };
  inputProjectName.addEventListener("change", applyReactiveProjectConfig);
  inputResponsible.addEventListener("change", applyReactiveProjectConfig);
  selectNormaDefault.addEventListener("change", applyReactiveProjectConfig);

  btnSearchAddress.addEventListener("click", () => {
    if (addressDebounceId) clearTimeout(addressDebounceId);
    runAddressSearch(addressInput.value);
  });

  addressInput.addEventListener("input", () => {
    if (addressDebounceId) clearTimeout(addressDebounceId);
    const val = addressInput.value.trim();
    if (val.length < 3) {
      clearNode(addressSuggestions);
      addressSuggestions.style.display = "none";
      showMsg(addressStatus, "");
      return;
    }
    addressDebounceId = setTimeout(() => {
      runAddressSearch(val);
    }, ADDRESS_DEBOUNCE_MS);
  });

  addressInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      if (addressDebounceId) clearTimeout(addressDebounceId);
      runAddressSearch(addressInput.value);
    }
  });

  btnApplyCoords.addEventListener("click", () => {
    const parsed = parseCoordinatesPair(coordsInput.value);
    if (!parsed) {
      showMsg(locationFeedback, "Ingresá coordenadas válidas en formato Lat, Lon (lat ∈ [-90, 90], lon ∈ [-180, 180]).", "error");
      return;
    }
    applySiteCoordinates(parsed.lat, parsed.lon, { label: labelInput.value, doReverse: true });
  });

  coordsInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      btnApplyCoords.click();
    }
  });

  labelInput.addEventListener("change", () => {
    const cur = getSiteLocation();
    const saved = setSiteLocation(
      { lat: cur.lat, lon: cur.lon, referenciaSitio: labelInput.value },
      { source: "proyecto" }
    );
    if (saved) syncUiFromLocation(saved, { moveMap: false });
  });

  btnGps.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showMsg(locationFeedback, "Tu navegador no soporta geolocalización GPS. Usá el buscador o el mapa.", "warning");
      return;
    }
    showMsg(locationFeedback, "Obteniendo ubicación GPS...", "info");
    btnGps.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btnGps.disabled = false;
        const { latitude, longitude } = pos.coords;
        coordsInput.value = formatCoordinatesPair(latitude, longitude, 6);
        applySiteCoordinates(latitude, longitude, { label: labelInput.value, doReverse: true });
      },
      (err) => {
        btnGps.disabled = false;
        const msg =
          err?.code === 1
            ? "Permiso de GPS denegado. Podés buscar la dirección o hacer clic en el mapa."
            : "No se pudo obtener la posición GPS. Probá buscar la dirección o pegar Lat, Lon.";
        showMsg(locationFeedback, msg, "warning");
      },
      { timeout: 12000, enableHighAccuracy: false }
    );
  });

  btnModeObra.addEventListener("click", () => setMapClickMode("obra"));
  btnModePlanta.addEventListener("click", () => setMapClickMode("planta"));

  chkInSitu.addEventListener("change", () => {
    const capParsed = parseOptionalNumber(mixerCapInput.value);
    const mixerCapacityM3 = capParsed !== null && capParsed >= 1 && capParsed <= 20 ? capParsed : 8.0;
    const updated = setInSituMode(chkInSitu.checked, { source: "proyecto", mixerCapacityM3 });
    syncUiFromLocation(updated, { moveMap: true });
    if (chkInSitu.checked) {
      showMsg(locationFeedback, "Elaboración in situ activada: Distancia = 0,0 km, Viaje = 0 min y Etapa A4 = 0,00 kg CO₂/m³.", "ok");
    } else {
      showMsg(locationFeedback, "Modalidad de planta externa habilitada. Podés ingresar la planta o marcarla en el mapa.", "info");
    }
  });

  btnCalcRoute.addEventListener("click", () => {
    const parsed = parseCoordinatesPair(plantCoordsInput.value);
    if (!parsed) {
      showMsg(locationFeedback, "Ingresá coordenadas válidas para la planta o elegí «Clic marca Planta» en el mapa.", "error");
      return;
    }
    runRouteCalculation(parsed.lat, parsed.lon, { labelOverride: plantLabelInput.value });
  });

  btnClearPlant.addEventListener("click", () => {
    const cleared = clearPlantLocation({ source: "proyecto" });
    syncUiFromLocation(cleared, { moveMap: true });
    showMsg(locationFeedback, "Planta externa quitada. La huella vuelve a etapas A1–A3.", "info");
  });

  plantLabelInput.addEventListener("change", () => {
    const p = getPlantLocation();
    if (!p || getSiteLocation().inSitu) return;
    setPlantLocation({ lat: p.lat, lon: p.lon, label: plantLabelInput.value }, { source: "proyecto" });
  });

  btnRunRegional.addEventListener("click", runRegionalPrediagnosis);

  // Suscripciones globales
  const unsubLoc = subscribeSiteLocation(({ location, source }) => {
    if (source === "proyecto") return;
    syncUiFromLocation(location, { moveMap: true });
  });

  const onCfgChange = (ev) => syncUiFromConfig(ev?.detail?.config || getProjectConfig());
  window.addEventListener("projectConfig:changed", onCfgChange);

  const onTabChanged = (ev) => {
    if (ev?.detail?.tab === "proyecto-obra") {
      setTimeout(() => {
        initMapIfNeeded();
        mapInstance?.invalidateSize();
      }, 150);
    }
  };
  window.addEventListener("hormigonia:tab-changed", onTabChanged);

  // Estado inicial y ubicación de controles compartidos de guardado/historial
  renderRegionalIdle();
  syncUiFromConfig(initialCfg);
  syncUiFromLocation(initialLoc, { moveMap: false });
  syncWorkspaceControlsPlacement();

  // Carga estrictamente diferida de Leaflet para proteger FCP/LCP/TBT en 4G inicial
  let deferredMapScheduled = false;
  const scheduleDeferredMapInit = () => {
    if (deferredMapScheduled || mapInstance) return;
    deferredMapScheduled = true;
    const run = () => {
      if (mapContainer.offsetWidth > 0 && mapContainer.offsetHeight > 0) {
        initMapIfNeeded();
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 2200 });
    } else {
      setTimeout(run, 1600);
    }
  };
  if (mapContainer.offsetWidth > 0 && mapContainer.offsetHeight > 0) {
    if (document.readyState === "complete") {
      setTimeout(scheduleDeferredMapInit, 1600);
    } else {
      window.addEventListener("load", () => setTimeout(scheduleDeferredMapInit, 1600), { once: true });
    }
    mapContainer.addEventListener("pointerdown", () => initMapIfNeeded(), { once: true });
    mapContainer.addEventListener("focusin", () => initMapIfNeeded(), { once: true });
  }

  return {
    getLastResult: () => lastResultData,
    invalidateMap: () => initMapIfNeeded(),
    destroy: () => {
      unsubLoc();
      window.removeEventListener("projectConfig:changed", onCfgChange);
      window.removeEventListener("hormigonia:tab-changed", onTabChanged);
    }
  };
}

export function initProyectoObraSuite() {
  ensureTabInitialized("proyecto-obra");
}

function registerProyectoObraTasks() {
  if (isProyectoPanelInitialized) return;
  isProyectoPanelInitialized = true;
  registerTabInit("proyecto-obra", [
    () => {
      const handle = mountProyectoObraPanel(document.getElementById("proyectoObraMount"));
      if (typeof window !== "undefined") {
        window.HormigonProyectoObra = handle;
      }
    }
  ]);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", registerProyectoObraTasks);
  } else {
    registerProyectoObraTasks();
  }
}
