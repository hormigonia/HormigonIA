/**
 * Panel central `Proyecto y Obra` (primera pestaña de navegación principal).
 * Layout ortogonal de 1 columna a ancho completo (`minmax(0, 1fr)`):
 *   1) `Proyecto y Normativa` (Nombre, Responsable técnico y Normativa en 1 fila de 3 columnas).
 *   2) `Ubicación de la Obra` (búsqueda postal, GPS, mapa Leaflet y botón Compartir ubicación).
 *   3) `Origen del Hormigón y Traslado a Obra (Carbono A4)` (in situ vs. planta externa con
 *      buscador, GPS, mapa dedicado centrado en la Obra, Compartir ubicación y ruta A4 automática).
 *
 * El Pre-diagnóstico Regional de Suelos vive en `Estudio de Suelos` (`suelosRegionalPanel.js`).
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML, 0 <input type="number">.
 * Terminología: siempre "hormigón" (jamás "concreto").
 */

import {
  STANDARD_PROFILES,
  getProjectConfig,
  updateProjectConfig
} from "../../lib/projectConfig.js";
import {
  SAME_SITE_THRESHOLD_KM,
  buildSameSiteRoute,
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
  subscribeSiteLocation
} from "../../lib/siteLocation.js";
import { consultarTrayectoPlanta } from "../../lib/suelosApi.js";
import { ensureTabInitialized, registerTabInit } from "../../lib/lazyInit.js";
import { openNewProjectModal, openProjectsListModal } from "../common/workspaceModals.js";
import { syncWorkspaceControlsPlacement } from "../common/projectContextBar.js";
import { clearNode, el, formatNum, parseOptionalNumber } from "../suelos/domUtils.js";

const ADDRESS_DEBOUNCE_MS = 450;
const REVERSE_DEBOUNCE_MS = 450;
const AUTO_ROUTE_DEBOUNCE_MS = 500;
const TOAST_AUTO_HIDE_MS = 3500;
const DEFAULT_MAP_CENTER = [-25, -58];
const DEFAULT_MAP_ZOOM = 3;
const FOCUSED_MAP_ZOOM = 15;
const PLANT_FALLBACK_OBRA_ZOOM = 12;

function buildStatusChip(text, tone = "neutral", id = undefined) {
  return el("span", {
    id,
    className: `proyecto-status-chip proyecto-chip-${tone}`,
    text
  });
}

function formatNumEs(val, decimals = 1) {
  const s = formatNum(val, decimals);
  return typeof s === "string" ? s.replace(".", ",") : String(s);
}

/**
 * Helper reutilizable para instanciar y destruir de forma segura mapas Leaflet
 * tanto para la Obra como para la Planta Externa (carga diferida, sin memory leaks).
 */
function createLocatorMap({
  container,
  onPick,
  getInitialCenter,
  isPlant = false,
  markerTooltip = "Ubicación (arrastrá para mover)",
  referenceTooltip = "Obra (referencia)"
}) {
  let map = null;
  let mainMarker = null;
  let refMarker = null;
  let polyline = null;
  let resizeObserver = null;
  let destroyed = false;
  let initPromise = null;
  let pendingPin = null;
  let pendingRef = null;
  let pendingPolyline = null;

  function buildPlantIcon(L) {
    if (!L?.divIcon) return undefined;
    return L.divIcon({
      className: "plant-map-marker",
      html: "",
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  function applyPinToMap(L, pin) {
    if (!map) return;
    if (!pin) {
      if (mainMarker) {
        map.removeLayer(mainMarker);
        mainMarker = null;
      }
      return;
    }
    const { lat, lon, pan = false, zoom = FOCUSED_MAP_ZOOM } = pin;
    if (!mainMarker) {
      const opts = { draggable: true };
      if (isPlant) {
        const icon = buildPlantIcon(L);
        if (icon) opts.icon = icon;
      }
      mainMarker = L.marker([lat, lon], opts).addTo(map);
      if (isPlant) {
        const markerEl = mainMarker.getElement?.();
        if (markerEl?.classList?.contains("plant-map-marker")) {
          markerEl.textContent = "P";
        }
      }
      if (typeof mainMarker.bindTooltip === "function" && markerTooltip) {
        mainMarker.bindTooltip(markerTooltip);
      }
      if (typeof mainMarker.on === "function") {
        mainMarker.on("dragend", () => {
          if (destroyed) return;
          const pos = mainMarker.getLatLng();
          if (pos && typeof onPick === "function") {
            onPick(pos.lat, pos.lng);
          }
        });
      }
    } else {
      mainMarker.setLatLng([lat, lon]);
    }
    if (pan) {
      map.setView([lat, lon], zoom);
    }
  }

  function applyRefToMap(L, ref) {
    if (!map) return;
    if (!ref) {
      if (refMarker) {
        map.removeLayer(refMarker);
        refMarker = null;
      }
      return;
    }
    const { lat, lon, label } = ref;
    if (!refMarker) {
      if (typeof L.circleMarker === "function") {
        refMarker = L.circleMarker([lat, lon], {
          radius: 7,
          color: "#0284c7",
          fillColor: "#38bdf8",
          fillOpacity: 0.9,
          weight: 2,
          interactive: true
        }).addTo(map);
      } else {
        refMarker = L.marker([lat, lon], { draggable: false }).addTo(map);
      }
      if (typeof refMarker.bindTooltip === "function") {
        refMarker.bindTooltip(label || referenceTooltip);
      }
    } else {
      refMarker.setLatLng([lat, lon]);
    }
  }

  function applyPolylineToMap(L, poly) {
    if (!map) return;
    if (!poly || !Array.isArray(poly.geometry) || poly.geometry.length < 2) {
      if (polyline) {
        map.removeLayer(polyline);
        polyline = null;
      }
      return;
    }
    const styleOpts = poly.styleOpts || {
      color: "#f59e0b",
      weight: 3.5,
      opacity: 0.9
    };
    if (!polyline) {
      polyline = L.polyline(poly.geometry, styleOpts).addTo(map);
    } else {
      polyline.setLatLngs(poly.geometry);
      polyline.setStyle?.(styleOpts);
    }
    if (poly.fitBounds && typeof polyline.getBounds === "function" && typeof map.fitBounds === "function") {
      try {
        map.fitBounds(polyline.getBounds(), { padding: [24, 24], maxZoom: 14 });
      } catch {
        // Ignorar si los bounds no son válidos
      }
    }
  }

  function mountLeaflet(L) {
    if (destroyed || !container || !L || map) return map;
    if (container.offsetWidth === 0 && container.offsetHeight === 0) return null;

    const initial = typeof getInitialCenter === "function" ? getInitialCenter() : null;
    const center = initial?.center || DEFAULT_MAP_CENTER;
    const zoom = initial?.zoom || DEFAULT_MAP_ZOOM;

    map = L.map(container).setView(center, zoom);

    if (typeof L.tileLayer === "function") {
      const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
      }).addTo(map);

      const satLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Tiles &copy; Esri", maxZoom: 19 }
      );

      if (typeof L.control?.layers === "function") {
        L.control.layers({ Callejero: osmLayer, Satelital: satLayer }, null, { position: "topright" }).addTo(map);
      }
    }

    if (typeof map.on === "function") {
      map.on("click", (ev) => {
        if (destroyed || !ev?.latlng) return;
        const { lat, lng } = ev.latlng;
        applyPinToMap(L, { lat, lon: lng, pan: false });
        if (typeof onPick === "function") {
          onPick(lat, lng);
        }
      });
    }

    if (pendingPin) applyPinToMap(L, pendingPin);
    if (pendingRef) applyRefToMap(L, pendingRef);
    if (pendingPolyline) applyPolylineToMap(L, pendingPolyline);

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        if (!destroyed && map && container.offsetWidth > 0 && container.offsetHeight > 0) {
          map.invalidateSize?.();
        }
      });
      resizeObserver.observe(container);
    }

    return map;
  }

  function ensureReady() {
    if (destroyed || typeof window === "undefined") return Promise.resolve(null);
    if (map) return Promise.resolve(map);
    if (window.L) {
      return Promise.resolve(mountLeaflet(window.L));
    }
    if (initPromise) return initPromise;
    if (window.HormigonLazyInit?.ensureLeafletLoaded) {
      initPromise = window.HormigonLazyInit.ensureLeafletLoaded()
        .then((L) => {
          initPromise = null;
          if (destroyed || !L) return null;
          return mountLeaflet(L);
        })
        .catch(() => {
          initPromise = null;
          return null;
        });
      return initPromise;
    }
    return Promise.resolve(null);
  }

  return {
    ensureReady,
    isMounted: () => Boolean(map && !destroyed),
    focusOn(lat, lon, zoom = PLANT_FALLBACK_OBRA_ZOOM) {
      if (!destroyed && map && typeof map.setView === "function") {
        map.setView([lat, lon], zoom);
      }
    },
    setPin(lat, lon, opts = {}) {
      pendingPin = { lat, lon, pan: Boolean(opts.pan), zoom: opts.zoom || FOCUSED_MAP_ZOOM };
      if (map && window.L && !destroyed) {
        applyPinToMap(window.L, pendingPin);
      }
    },
    clearPin(opts = {}) {
      pendingPin = null;
      if (map && window.L && !destroyed) {
        applyPinToMap(window.L, null);
        if (opts.center) {
          map.setView(opts.center, opts.zoom || PLANT_FALLBACK_OBRA_ZOOM);
        } else {
          map.setView(DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM);
        }
      }
    },
    setReferencePin(lat, lon, opts = {}) {
      pendingRef = { lat, lon, label: opts.label || referenceTooltip };
      if (map && window.L && !destroyed) {
        applyRefToMap(window.L, pendingRef);
      }
    },
    clearReferencePin() {
      pendingRef = null;
      if (map && window.L && !destroyed) {
        applyRefToMap(window.L, null);
      }
    },
    setPolyline(geometry, styleOpts, opts = {}) {
      pendingPolyline = { geometry, styleOpts, fitBounds: Boolean(opts.fitBounds) };
      if (map && window.L && !destroyed) {
        applyPolylineToMap(window.L, pendingPolyline);
      }
    },
    clearPolyline() {
      pendingPolyline = null;
      if (map && window.L && !destroyed) {
        applyPolylineToMap(window.L, null);
      }
    },
    invalidate() {
      if (!destroyed && map) {
        map.invalidateSize?.();
      }
    },
    destroy() {
      destroyed = true;
      if (resizeObserver) {
        try {
          resizeObserver.disconnect();
        } catch {
          // Ignorar
        }
        resizeObserver = null;
      }
      if (map) {
        try {
          if (polyline) map.removeLayer?.(polyline);
          if (refMarker) map.removeLayer?.(refMarker);
          if (mainMarker) map.removeLayer?.(mainMarker);
          map.remove?.();
        } catch {
          // Ignorar
        }
        map = null;
      }
      mainMarker = null;
      refMarker = null;
      polyline = null;
      pendingPin = null;
      pendingRef = null;
      pendingPolyline = null;
      initPromise = null;
    }
  };
}

let isProyectoPanelInitialized = false;

export function mountProyectoObraPanel(container) {
  if (!container) return null;
  clearNode(container);

  let siteMap = null;
  let plantMap = null;
  let routeAbort = null;
  let addressAbort = null;
  let plantAddressAbort = null;
  let addressDebounceId = null;
  let plantAddressDebounceId = null;
  let reverseDebounceId = null;
  let autoRouteDebounceId = null;
  let siteToastTimerId = null;
  let plantToastTimerId = null;
  let reverseRequestSeq = 0;
  let routeRequestSeq = 0;
  let lastRouteSignature = "";

  const initialCfg = getProjectConfig();
  const initialLoc = getSiteLocation();

  // =========================================================================
  // TARJETA 1 — PROYECTO Y NORMATIVA (ANCHO COMPLETO, 3 COLUMNAS EN DESKTOP)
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
    el("div", { className: "proyecto-form-grid proyecto-grid-3" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoNombre", text: "Nombre del proyecto" }),
        inputProjectName
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoResponsable", text: "Responsable técnico" }),
        inputResponsible
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "selectProyectoNormaDefault", text: "Normativa global del proyecto" }),
        selectNormaDefault
      ])
    ]),
    cfgFeedback
  ]);

  // =========================================================================
  // TARJETA 2 — UBICACIÓN DE LA OBRA (ANCHO COMPLETO, COORDS OCULTAS)
  // =========================================================================
  const initialAddrRaw = initialLoc.direccionTexto || initialLoc.localidadPais || "";
  const addressInput = el("input", {
    type: "text",
    id: "inputProyectoAddressSearch",
    className: "form-input",
    placeholder: "Dirección, localidad o ciudad",
    value: isPureCountryText(initialAddrRaw) ? "" : initialAddrRaw,
    autocomplete: "off"
  });

  const btnSearchAddress = el("button", {
    type: "button",
    id: "btnProyectoSearchAddress",
    className: "btn btn-secondary proyecto-btn",
    text: "Buscar"
  });

  const btnGps = el("button", {
    type: "button",
    id: "btnProyectoUseGps",
    className: "btn btn-secondary proyecto-btn",
    text: "Mi Ubicación GPS"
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
    "aria-label": "Sugerencias de dirección postal de obra",
    style: { display: "none" }
  });

  const initialHasCoords = hasValidSiteCoordinates(initialLoc);
  const coordsInput = el("input", {
    type: "hidden",
    id: "inputProyectoSiteCoords",
    value: initialHasCoords ? formatCoordinatesPair(initialLoc.lat, initialLoc.lon, 6) : ""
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

  const btnShareSiteLocation = el("button", {
    type: "button",
    id: "btnShareSiteLocation",
    className: "btn btn-secondary proyecto-btn proyecto-share-btn",
    text: "📍 Compartir ubicación",
    disabled: !initialHasCoords,
    title: initialHasCoords
      ? "Compartir ubicación de la obra en Google Maps"
      : "Fijá primero la ubicación de la obra para compartirla."
  });

  const siteMapContainer = el("div", {
    id: "proyectoSiteMap",
    className: "proyecto-map-canvas"
  });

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
          text: "Fuente única sincronizada con Estudio de Suelos, Laboratorio de Hormigón, Producción y Curado, Optimización y Carbono y reportes A4."
        })
      ]),
      el("div", { className: "proyecto-chips-row" }, [sitePlaceChip])
    ]),
    el("div", { className: "proyecto-address-grid" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoAddressSearch", text: "Dirección, localidad o ciudad" }),
        addressInput
      ]),
      btnSearchAddress,
      btnGps
    ]),
    addressStatus,
    addressSuggestions,
    locationFeedback,
    siteMapContainer,
    el("p", {
      className: "proyecto-map-hint",
      text: "Hacé clic en el mapa o arrastrá el marcador para ubicar la obra. Los cambios se guardan automáticamente."
    }),
    coordsInput,
    el("div", { className: "proyecto-form-grid proyecto-grid-2" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoSiteLabel", text: "Referencia del sitio" }),
        labelInput
      ]),
      el("div", { className: "form-group" }, [
        btnShareSiteLocation
      ])
    ])
  ]);

  // =========================================================================
  // TARJETA 3 — ORIGEN DEL HORMIGÓN Y TRASLADO A OBRA (ANCHO COMPLETO)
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

  const plantAddressInput = el("input", {
    type: "text",
    id: "inputProyectoPlantAddressSearch",
    className: "form-input",
    placeholder: "Buscar dirección o localidad de la planta elaboradora",
    value: !initialLoc.inSitu ? initialLoc.plant?.direccionTexto || "" : "",
    autocomplete: "off"
  });

  const btnPlantSearchAddress = el("button", {
    type: "button",
    id: "btnProyectoPlantSearchAddress",
    className: "btn btn-secondary proyecto-btn",
    text: "Buscar"
  });

  const btnPlantGps = el("button", {
    type: "button",
    id: "btnProyectoPlantUseGps",
    className: "btn btn-secondary proyecto-btn",
    text: "GPS Planta"
  });

  const plantAddressStatus = el("div", {
    id: "proyectoPlantAddressStatus",
    className: "proyecto-inline-msg proyecto-msg-info",
    style: { display: "none" }
  });

  const plantAddressSuggestions = el("div", {
    id: "proyectoPlantAddressSuggestions",
    className: "proyecto-address-suggestions",
    role: "listbox",
    "aria-label": "Sugerencias de dirección de planta elaboradora",
    style: { display: "none" }
  });

  const plantMapContainer = el("div", {
    id: "proyectoPlantMap",
    className: "proyecto-plant-map-canvas"
  });

  const initialHasPlant = Boolean(initialLoc.plant && !initialLoc.inSitu);
  const plantCoordsInput = el("input", {
    type: "hidden",
    id: "inputProyectoPlantCoords",
    value: initialHasPlant
      ? formatCoordinatesPair(initialLoc.plant.lat, initialLoc.plant.lon, 6)
      : ""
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

  const btnSharePlantLocation = el("button", {
    type: "button",
    id: "btnSharePlantLocation",
    className: "btn btn-secondary proyecto-btn proyecto-share-btn",
    text: "📍 Compartir ubicación",
    disabled: !initialHasPlant,
    title: initialHasPlant
      ? "Compartir ubicación de la planta en Google Maps"
      : "Fijá primero la ubicación de la planta para compartirla."
  });

  const btnClearPlant = el("button", {
    type: "button",
    id: "btnProyectoClearPlant",
    className: "btn btn-secondary proyecto-btn proyecto-btn-subtle",
    text: "Quitar planta",
    style: { display: initialHasPlant ? "inline-flex" : "none" }
  });

  const routeMsg = el("div", {
    id: "proyectoRouteMsg",
    className: "proyecto-inline-msg proyecto-msg-info",
    style: { display: "none" }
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
    el("div", { className: "proyecto-address-grid" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantAddressSearch", text: "Buscar dirección o localidad de la planta elaboradora" }),
        plantAddressInput
      ]),
      btnPlantSearchAddress,
      btnPlantGps
    ]),
    plantAddressStatus,
    plantAddressSuggestions,
    plantMapContainer,
    el("p", {
      className: "proyecto-map-hint",
      text: "Hacé clic en el mapa o arrastrá el pin «P» para ubicar la planta. El trayecto y Etapa A4 se recalculan automáticamente."
    }),
    plantCoordsInput,
    el("div", { className: "proyecto-form-grid proyecto-grid-3" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantLabel", text: "Nombre de planta (opcional)" }),
        plantLabelInput
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoMixerCap", text: "Capacidad mixer (m³)" }),
        mixerCapInput
      ]),
      el("div", { className: "form-group" }, [
        btnSharePlantLocation
      ])
    ]),
    routeMsg,
    routeSummaryBox,
    el("div", { className: "proyecto-plant-actions-row" }, [btnClearPlant])
  ]);

  const originStatusChip = buildStatusChip(
    initialLoc.inSitu ? "En obra (A4 = 0,00)" : "Planta externa",
    initialLoc.inSitu ? "ok" : "neutral",
    "proyectoOriginStatusChip"
  );

  const origenSection = el("section", { className: "proyecto-card", id: "proyectoOrigenSection" }, [
    el("div", { className: "proyecto-card-head" }, [
      el("div", { className: "proyecto-card-title-group" }, [
        el("h2", { className: "proyecto-card-title", text: "Origen del Hormigón y Traslado a Obra (Carbono A4)" }),
        el("p", {
          className: "proyecto-card-subtitle",
          text: "Sincronizado con Laboratorio de Hormigón, Producción y Curado y Optimización y Carbono."
        })
      ]),
      el("div", { className: "proyecto-chips-row" }, [originStatusChip])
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

  // Montaje estrictamente en 1 columna a ancho completo y en orden lógico:
  // 1) Proyecto y Normativa -> 2) Ubicación de la Obra -> 3) Origen del Hormigón y Traslado a Obra
  const rootGrid = el("div", { className: "proyecto-layout", id: "proyectoObraRoot" }, [
    configSection,
    ubicacionSection,
    origenSection
  ]);
  container.appendChild(rootGrid);

  // =========================================================================
  // HELPERS DE FEEDBACK / COMPARTIR / MAPAS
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

  function showTransientShareToast(node, text, tone = "ok", isPlant = false) {
    showMsg(node, text, tone);
    const prevTimer = isPlant ? plantToastTimerId : siteToastTimerId;
    if (prevTimer) clearTimeout(prevTimer);
    const timer = setTimeout(() => {
      if (node.textContent === text) {
        showMsg(node, "");
      }
      if (isPlant) plantToastTimerId = null;
      else siteToastTimerId = null;
    }, TOAST_AUTO_HIDE_MS);
    if (isPlant) plantToastTimerId = timer;
    else siteToastTimerId = timer;
  }

  function updateShareButtonsState(loc) {
    const hasSite = hasValidSiteCoordinates(loc);
    btnShareSiteLocation.disabled = !hasSite;
    btnShareSiteLocation.title = hasSite
      ? "Compartir ubicación de la obra en Google Maps"
      : "Fijá primero la ubicación de la obra para compartirla.";

    const hasPlant = Boolean(!loc?.inSitu && loc?.plant);
    btnSharePlantLocation.disabled = !hasPlant;
    btnSharePlantLocation.title = hasPlant
      ? "Compartir ubicación de la planta en Google Maps"
      : "Fijá primero la ubicación de la planta para compartirla.";
  }

  async function copyTextFallback(url) {
    if (typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function") {
      await navigator.clipboard.writeText(url);
      return true;
    }
    return false;
  }

  async function handleShareLocation({ isPlant = false } = {}) {
    const loc = getSiteLocation();
    const cfg = getProjectConfig();
    const targetNode = isPlant ? routeMsg : locationFeedback;

    let lat = null;
    let lon = null;
    let title = "";
    let desc = "";

    if (isPlant) {
      if (loc.inSitu || !loc.plant) return;
      lat = loc.plant.lat;
      lon = loc.plant.lon;
      const plantName = loc.plant.label || cfg.projectName || "Planta elaboradora";
      title = `Planta de Hormigón — ${plantName}`;
      desc = loc.plant.direccionTexto || loc.plant.label || "Ubicación de planta elaboradora de hormigón";
    } else {
      if (!hasValidSiteCoordinates(loc)) return;
      lat = loc.lat;
      lon = loc.lon;
      const obraName = cfg.projectName || loc.referenciaSitio || loc.localidadPais || "Obra";
      title = `Ubicación de Obra — ${obraName}`;
      desc = loc.direccionTexto || loc.localidadPais || loc.referenciaSitio || "Ubicación de obra";
    }

    const url = `https://www.google.com/maps?q=${Number(lat).toFixed(6)},${Number(lon).toFixed(6)}`;
    const sharePayload = {
      title,
      text: `${title}${desc ? ` · ${desc}` : ""}`,
      url
    };

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share(sharePayload);
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          return;
        }
        // Fallback al portapapeles ante cualquier otro error
      }
    }

    try {
      const copied = await copyTextFallback(url);
      if (copied) {
        showTransientShareToast(targetNode, "Enlace de ubicación copiado al portapapeles", "ok", isPlant);
      } else {
        showTransientShareToast(targetNode, `Enlace de ubicación: ${url}`, "info", isPlant);
      }
    } catch {
      showTransientShareToast(targetNode, `No se pudo copiar automáticamente. Enlace: ${url}`, "warning", isPlant);
    }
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

  function buildRouteStyle(route) {
    return {
      color: route?.method === "osrm" ? "#f59e0b" : "#94a3b8",
      weight: 3.5,
      opacity: 0.9,
      dashArray: route?.method === "osrm" ? null : "6 6"
    };
  }

  function getValidatedMixerCap() {
    const capParsed = parseOptionalNumber(mixerCapInput.value);
    if (capParsed !== null && capParsed >= 1 && capParsed <= 20) return capParsed;
    return 8.0;
  }

  function computeRouteSignature(loc, mixerCap) {
    if (!hasValidSiteCoordinates(loc) || !loc?.plant || loc.inSitu) return "";
    return `${loc.lat.toFixed(6)},${loc.lon.toFixed(6)}|${loc.plant.lat.toFixed(6)},${loc.plant.lon.toFixed(6)}|${Number(mixerCap).toFixed(2)}`;
  }

  function destroyPlantMap() {
    if (plantMap) {
      plantMap.destroy();
      plantMap = null;
    }
  }

  function ensureSiteMap() {
    if (!siteMap) {
      siteMap = createLocatorMap({
        container: siteMapContainer,
        isPlant: false,
        markerTooltip: "Obra (arrastrá para mover)",
        getInitialCenter: () => {
          const loc = getSiteLocation();
          return hasValidSiteCoordinates(loc)
            ? { center: [loc.lat, loc.lon], zoom: FOCUSED_MAP_ZOOM }
            : { center: DEFAULT_MAP_CENTER, zoom: DEFAULT_MAP_ZOOM };
        },
        onPick: (lat, lng) => {
          coordsInput.value = formatCoordinatesPair(lat, lng, 6);
          applySiteCoordinates(lat, lng, { doReverse: true, moveMap: false });
        }
      });
    }
    const cur = getSiteLocation();
    if (hasValidSiteCoordinates(cur)) {
      siteMap.setPin(cur.lat, cur.lon, { pan: !siteMap.isMounted() });
    } else {
      siteMap.clearPin();
    }
    siteMap.ensureReady().then(() => {
      const latest = getSiteLocation();
      if (hasValidSiteCoordinates(latest)) {
        siteMap?.setPin(latest.lat, latest.lon, { pan: false });
      }
      siteMap?.invalidate();
    });
    return siteMap;
  }

  function ensurePlantMap() {
    const cur = getSiteLocation();
    if (cur.inSitu) {
      destroyPlantMap();
      return null;
    }
    if (!plantMap) {
      plantMap = createLocatorMap({
        container: plantMapContainer,
        isPlant: true,
        markerTooltip: "Planta de Hormigón (arrastrá para mover)",
        referenceTooltip: "Obra (referencia)",
        getInitialCenter: () => {
          const loc = getSiteLocation();
          if (loc.plant) return { center: [loc.plant.lat, loc.plant.lon], zoom: 13 };
          if (hasValidSiteCoordinates(loc)) return { center: [loc.lat, loc.lon], zoom: PLANT_FALLBACK_OBRA_ZOOM };
          return { center: DEFAULT_MAP_CENTER, zoom: DEFAULT_MAP_ZOOM };
        },
        onPick: (lat, lng) => {
          plantCoordsInput.value = formatCoordinatesPair(lat, lng, 6);
          applyPlantCoordinates(lat, lng, { doReverse: true, moveMap: false });
        }
      });
    }
    syncPlantMapOverlays(cur);
    plantMap.ensureReady().then(() => {
      const latest = getSiteLocation();
      if (!latest.inSitu) {
        syncPlantMapOverlays(latest, { fitBounds: Boolean(latest.route?.geometry?.length >= 2) });
        if (!latest.plant && hasValidSiteCoordinates(latest)) {
          plantMap?.focusOn(latest.lat, latest.lon, PLANT_FALLBACK_OBRA_ZOOM);
        }
        plantMap?.invalidate();
      }
    });
    return plantMap;
  }

  function syncPlantMapOverlays(loc, { fitBounds = false } = {}) {
    if (!plantMap || !loc || loc.inSitu) return;
    if (loc.plant) {
      plantMap.setPin(loc.plant.lat, loc.plant.lon, { pan: !fitBounds && !plantMap.isMounted(), zoom: 13 });
    } else if (hasValidSiteCoordinates(loc)) {
      plantMap.clearPin({ center: [loc.lat, loc.lon], zoom: PLANT_FALLBACK_OBRA_ZOOM });
    } else {
      plantMap.clearPin();
    }
    if (hasValidSiteCoordinates(loc)) {
      plantMap.setReferencePin(loc.lat, loc.lon, {
        label: loc.referenciaSitio || loc.localidadPais || "Obra (referencia)"
      });
    } else {
      plantMap.clearReferencePin();
    }
    const route = loc.route;
    if (route && route.method !== "same_site" && Array.isArray(route.geometry) && route.geometry.length >= 2) {
      plantMap.setPolyline(route.geometry, buildRouteStyle(route), { fitBounds });
    } else {
      plantMap.clearPolyline();
    }
  }

  function applyInSituUiState(isInSitu) {
    const flag = Boolean(isInSitu);
    chkInSitu.checked = flag;
    inSituActiveBanner.style.display = flag ? "flex" : "none";
    externalPlantWrap.style.display = flag ? "none" : "flex";
    plantAddressInput.disabled = flag;
    btnPlantSearchAddress.disabled = flag;
    btnPlantGps.disabled = flag;
    plantLabelInput.disabled = flag;
    mixerCapInput.disabled = flag;
    btnClearPlant.disabled = flag;
    originStatusChip.textContent = flag ? "En obra (A4 = 0,00)" : "Planta externa";
    originStatusChip.className = `proyecto-status-chip proyecto-chip-${flag ? "ok" : "neutral"}`;
    if (flag) {
      if (autoRouteDebounceId) {
        clearTimeout(autoRouteDebounceId);
        autoRouteDebounceId = null;
      }
      if (routeAbort) {
        try { routeAbort.abort(); } catch { /* noop */ }
        routeAbort = null;
      }
      lastRouteSignature = "";
      showMsg(routeMsg, "");
      destroyPlantMap();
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

  function syncUiFromLocation(loc, { moveMap = true, fitRoute = false } = {}) {
    if (!loc) return;
    const hasCoords = hasValidSiteCoordinates(loc);
    const formattedFull = hasCoords ? formatCoordinatesPair(loc.lat, loc.lon, 6) : "";

    coordsInput.value = formattedFull;
    if (document.activeElement !== labelInput) {
      labelInput.value = loc.referenciaSitio || loc.label || "";
    }
    if (document.activeElement !== addressInput) {
      const addrText = loc.direccionTexto || loc.localidadPais || "";
      if (addrText && !isPureCountryText(addrText)) addressInput.value = addrText;
    }
    sitePlaceChip.textContent =
      loc.localidadPais || loc.referenciaSitio || (hasCoords ? "Ubicación fijada" : "Sin ubicación fijada");
    sitePlaceChip.className = `proyecto-status-chip proyecto-chip-${hasCoords ? "ok" : "warn"}`;

    applyInSituUiState(loc.inSitu);
    updateShareButtonsState(loc);

    if (!loc.inSitu) {
      if (loc.plant) {
        plantCoordsInput.value = formatCoordinatesPair(loc.plant.lat, loc.plant.lon, 6);
        if (document.activeElement !== plantLabelInput) {
          plantLabelInput.value = loc.plant.label || "";
        }
        if (document.activeElement !== plantAddressInput && loc.plant.direccionTexto) {
          plantAddressInput.value = loc.plant.direccionTexto;
        }
        btnClearPlant.style.display = "inline-flex";
      } else {
        plantCoordsInput.value = "";
        if (document.activeElement !== plantLabelInput) plantLabelInput.value = "";
        btnClearPlant.style.display = "none";
      }
      if (loc.route && document.activeElement !== mixerCapInput) {
        mixerCapInput.value = String(loc.route.mixerCapacityM3).replace(".", ",");
      }
      renderRouteSummary(loc.route || null);
      if (plantMap) {
        syncPlantMapOverlays(loc, { fitBounds: fitRoute });
      }
    } else {
      routeSummaryBox.style.display = "none";
    }

    if (moveMap && siteMap) {
      if (hasCoords) {
        siteMap.setPin(loc.lat, loc.lon, { pan: true, zoom: FOCUSED_MAP_ZOOM });
      } else {
        siteMap.clearPin();
      }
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
        `Ubicación guardada${where ? ` (${where})` : ""} · Normativa sugerida: ${code}. Podés cambiarla en cualquier momento.`,
        "info"
      );
    }
  }

  function scheduleReverseGeocodeSite(lat, lon) {
    if (reverseDebounceId) clearTimeout(reverseDebounceId);
    const seq = ++reverseRequestSeq;
    reverseDebounceId = setTimeout(async () => {
      reverseDebounceId = null;
      const rev = await reverseGeocodeNominatim(lat, lon);
      if (seq !== reverseRequestSeq) return;
      if (rev?.ok && rev.place) {
        const cur = getSiteLocation();
        if (!hasValidSiteCoordinates(cur)) return;
        const updated = setSiteLocation(
          {
            lat: cur.lat,
            lon: cur.lon,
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
    }, REVERSE_DEBOUNCE_MS);
  }

  function scheduleAutoRouteRecalc({ force = false } = {}) {
    if (autoRouteDebounceId) {
      clearTimeout(autoRouteDebounceId);
      autoRouteDebounceId = null;
    }
    const cur = getSiteLocation();
    if (cur.inSitu || !cur.plant || !hasValidSiteCoordinates(cur)) {
      return;
    }
    const mixerCapacityM3 = getValidatedMixerCap();
    const signature = computeRouteSignature(cur, mixerCapacityM3);
    if (!force && signature && signature === lastRouteSignature && cur.route) {
      return;
    }
    autoRouteDebounceId = setTimeout(() => {
      autoRouteDebounceId = null;
      executeAutoRouteCalculation({ force });
    }, AUTO_ROUTE_DEBOUNCE_MS);
  }

  async function executeAutoRouteCalculation({ force = false } = {}) {
    const cur = getSiteLocation();
    if (cur.inSitu || !cur.plant) return;
    if (!hasValidSiteCoordinates(cur)) {
      showMsg(routeMsg, "Ubicá primero la obra para calcular automáticamente el trayecto y Etapa A4.", "info");
      return;
    }

    const mixerCapacityM3 = getValidatedMixerCap();
    const signature = computeRouteSignature(cur, mixerCapacityM3);
    if (!force && signature && signature === lastRouteSignature && cur.route) {
      return;
    }

    // Guardia Haversine < 50 m: no consultar OSRM
    const distKm = haversineKm(cur.lat, cur.lon, cur.plant.lat, cur.plant.lon);
    if (distKm < SAME_SITE_THRESHOLD_KM) {
      lastRouteSignature = signature;
      const sameRoute = buildSameSiteRoute(mixerCapacityM3);
      const updatedSame = setPlantRoute(sameRoute, { source: "proyecto" });
      renderRouteSummary(updatedSame?.route || null);
      if (plantMap && updatedSame) syncPlantMapOverlays(updatedSame, { fitBounds: false });
      showMsg(routeMsg, "");
      return;
    }

    if (routeAbort) {
      try { routeAbort.abort(); } catch { /* noop */ }
      routeAbort = null;
    }
    const controller = new AbortController();
    routeAbort = controller;
    const seq = ++routeRequestSeq;
    showMsg(routeMsg, "Calculando trayecto OSRM y Etapa A4...", "info");

    const resp = await consultarTrayectoPlanta(
      {
        obraLat: cur.lat,
        obraLon: cur.lon,
        plantaLat: cur.plant.lat,
        plantaLon: cur.plant.lon,
        mixerCapacityM3,
        inSitu: false
      },
      { signal: controller.signal }
    );

    if (routeAbort !== controller || seq !== routeRequestSeq) return;
    routeAbort = null;

    if (resp?.aborted) return;
    if (resp?.ok && resp.data) {
      lastRouteSignature = signature;
      const updated = setPlantRoute(
        {
          ...resp.data,
          warnings: resp.warnings || []
        },
        { source: "proyecto" }
      );
      showMsg(routeMsg, "");
      renderRouteSummary(updated?.route || null);
      if (plantMap && updated) syncPlantMapOverlays(updated, { fitBounds: true });
    } else {
      showMsg(routeMsg, resp?.errors?.[0] || "No se pudo calcular automáticamente el trayecto planta → obra.", "warning");
    }
  }

  function applySiteCoordinates(lat, lon, {
    label,
    direccionTexto,
    localidadPais,
    normaSugerida,
    doReverse = true,
    moveMap = true,
    placeMeta = null
  } = {}) {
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
      showMsg(locationFeedback, "Coordenadas inválidas.", "error");
      return null;
    }
    showMsg(locationFeedback, "");
    syncUiFromLocation(saved, { moveMap });

    if (placeMeta) {
      applyDetectedLocationToProject(placeMeta);
    } else if (doReverse) {
      scheduleReverseGeocodeSite(saved.lat, saved.lon);
    }

    if (!saved.inSitu && saved.plant) {
      scheduleAutoRouteRecalc();
    }
    return saved;
  }

  function applyPlantCoordinates(lat, lon, {
    labelOverride,
    direccionTexto,
    doReverse = false,
    moveMap = true
  } = {}) {
    const cur = getSiteLocation();
    if (cur.inSitu) return null;

    const patch = {
      lat,
      lon,
      label: labelOverride !== undefined ? labelOverride : plantLabelInput.value
    };
    if (direccionTexto !== undefined) {
      patch.direccionTexto = direccionTexto;
    }

    const saved = setPlantLocation(patch, { source: "proyecto" });
    if (!saved) {
      showMsg(routeMsg, "Coordenadas de planta inválidas.", "error");
      return null;
    }
    plantCoordsInput.value = formatCoordinatesPair(saved.plant.lat, saved.plant.lon, 6);
    btnClearPlant.style.display = "inline-flex";
    updateShareButtonsState(saved);
    if (moveMap && plantMap) {
      plantMap.setPin(saved.plant.lat, saved.plant.lon, { pan: true, zoom: 13 });
    }
    if (doReverse) {
      reverseGeocodeNominatim(saved.plant.lat, saved.plant.lon).then((rev) => {
        if (!rev?.ok || !rev.place) return;
        const latest = getSiteLocation();
        if (latest.inSitu || !latest.plant) return;
        if (Math.abs(latest.plant.lat - saved.plant.lat) > 1e-5 || Math.abs(latest.plant.lon - saved.plant.lon) > 1e-5) {
          return;
        }
        const upd = setPlantLocation(
          {
            lat: latest.plant.lat,
            lon: latest.plant.lon,
            label: latest.plant.label,
            direccionTexto: rev.place.direccionTexto
          },
          { source: "proyecto" }
        );
        if (upd && document.activeElement !== plantAddressInput) {
          plantAddressInput.value = rev.place.direccionTexto;
        }
      });
    }

    scheduleAutoRouteRecalc();
    return saved;
  }

  async function runAddressSearch({
    query,
    inputEl,
    buttonEl,
    statusEl,
    suggestionsEl,
    isPlant = false
  }) {
    const q = String(query || "").trim();
    clearNode(suggestionsEl);
    if (q.length < 3) {
      suggestionsEl.style.display = "none";
      showMsg(statusEl, "");
      return;
    }
    const prevAbort = isPlant ? plantAddressAbort : addressAbort;
    if (prevAbort) {
      try { prevAbort.abort(); } catch { /* noop */ }
    }
    const ctrl = new AbortController();
    if (isPlant) plantAddressAbort = ctrl;
    else addressAbort = ctrl;
    buttonEl.disabled = true;
    showMsg(statusEl, "Buscando dirección postal...", "info");

    const resp = await geocodeAddressNominatim(q, { signal: ctrl.signal, limit: 5 });
    const currentAbort = isPlant ? plantAddressAbort : addressAbort;
    if (currentAbort !== ctrl) return;
    if (isPlant) plantAddressAbort = null;
    else addressAbort = null;
    buttonEl.disabled = false;

    if (resp?.aborted) return;
    if (!resp?.ok) {
      suggestionsEl.style.display = "none";
      showMsg(statusEl, resp?.error || "No se pudo consultar la dirección.", "warning");
      return;
    }
    if (!resp.results?.length) {
      suggestionsEl.style.display = "none";
      showMsg(statusEl, "Sin resultados para esa dirección. Probá agregando localidad o país.", "warning");
      return;
    }

    showMsg(
      statusEl,
      isPlant
        ? "Seleccioná una opción para fijar la planta elaboradora:"
        : "Seleccioná una opción para fijar la obra:",
      "info"
    );
    resp.results.forEach((place) => {
      const btn = el("button", {
        type: "button",
        className: "proyecto-address-item",
        role: "option",
        onClick: () => {
          inputEl.value = place.direccionTexto;
          suggestionsEl.style.display = "none";
          clearNode(suggestionsEl);
          showMsg(statusEl, "");
          if (isPlant) {
            plantCoordsInput.value = formatCoordinatesPair(place.lat, place.lon, 6);
            applyPlantCoordinates(place.lat, place.lon, {
              direccionTexto: place.direccionTexto,
              doReverse: false,
              moveMap: true
            });
          } else {
            coordsInput.value = formatCoordinatesPair(place.lat, place.lon, 6);
            applySiteCoordinates(place.lat, place.lon, {
              direccionTexto: place.direccionTexto,
              localidadPais: place.localidadPais,
              normaSugerida: place.normaSugerida,
              doReverse: false,
              moveMap: true,
              placeMeta: place
            });
          }
        }
      }, [
        el("strong", { text: place.localidadPais || place.country || "Ubicación" }),
        el("span", { text: place.direccionTexto })
      ]);
      suggestionsEl.appendChild(btn);
    });
    suggestionsEl.style.display = "grid";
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

  // Búsqueda postal Obra
  btnSearchAddress.addEventListener("click", () => {
    if (addressDebounceId) clearTimeout(addressDebounceId);
    runAddressSearch({
      query: addressInput.value,
      inputEl: addressInput,
      buttonEl: btnSearchAddress,
      statusEl: addressStatus,
      suggestionsEl: addressSuggestions,
      isPlant: false
    });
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
      runAddressSearch({
        query: val,
        inputEl: addressInput,
        buttonEl: btnSearchAddress,
        statusEl: addressStatus,
        suggestionsEl: addressSuggestions,
        isPlant: false
      });
    }, ADDRESS_DEBOUNCE_MS);
  });

  addressInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      if (addressDebounceId) clearTimeout(addressDebounceId);
      runAddressSearch({
        query: addressInput.value,
        inputEl: addressInput,
        buttonEl: btnSearchAddress,
        statusEl: addressStatus,
        suggestionsEl: addressSuggestions,
        isPlant: false
      });
    }
  });

  // Referencia de sitio Obra
  const persistSiteLabel = () => {
    const cur = getSiteLocation();
    const saved = setSiteLocation(
      { lat: cur.lat, lon: cur.lon, referenciaSitio: labelInput.value },
      { source: "proyecto" }
    );
    if (saved) syncUiFromLocation(saved, { moveMap: false });
  };
  labelInput.addEventListener("change", persistSiteLabel);
  labelInput.addEventListener("blur", persistSiteLabel);

  // GPS Obra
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
        applySiteCoordinates(latitude, longitude, { label: labelInput.value, doReverse: true, moveMap: true });
      },
      (err) => {
        btnGps.disabled = false;
        const msg =
          err?.code === 1
            ? "Permiso de GPS denegado. Podés buscar la dirección o hacer clic en el mapa."
            : "No se pudo obtener la posición GPS. Probá buscar la dirección o marcarla en el mapa.";
        showMsg(locationFeedback, msg, "warning");
      },
      { timeout: 12000, enableHighAccuracy: false }
    );
  });

  // Compartir ubicación (Obra y Planta)
  btnShareSiteLocation.addEventListener("click", () => handleShareLocation({ isPlant: false }));
  btnSharePlantLocation.addEventListener("click", () => handleShareLocation({ isPlant: true }));

  // Búsqueda postal Planta
  btnPlantSearchAddress.addEventListener("click", () => {
    if (plantAddressDebounceId) clearTimeout(plantAddressDebounceId);
    runAddressSearch({
      query: plantAddressInput.value,
      inputEl: plantAddressInput,
      buttonEl: btnPlantSearchAddress,
      statusEl: plantAddressStatus,
      suggestionsEl: plantAddressSuggestions,
      isPlant: true
    });
  });

  plantAddressInput.addEventListener("input", () => {
    if (plantAddressDebounceId) clearTimeout(plantAddressDebounceId);
    const val = plantAddressInput.value.trim();
    if (val.length < 3) {
      clearNode(plantAddressSuggestions);
      plantAddressSuggestions.style.display = "none";
      showMsg(plantAddressStatus, "");
      return;
    }
    plantAddressDebounceId = setTimeout(() => {
      runAddressSearch({
        query: val,
        inputEl: plantAddressInput,
        buttonEl: btnPlantSearchAddress,
        statusEl: plantAddressStatus,
        suggestionsEl: plantAddressSuggestions,
        isPlant: true
      });
    }, ADDRESS_DEBOUNCE_MS);
  });

  plantAddressInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      if (plantAddressDebounceId) clearTimeout(plantAddressDebounceId);
      runAddressSearch({
        query: plantAddressInput.value,
        inputEl: plantAddressInput,
        buttonEl: btnPlantSearchAddress,
        statusEl: plantAddressStatus,
        suggestionsEl: plantAddressSuggestions,
        isPlant: true
      });
    }
  });

  // GPS Planta
  btnPlantGps.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showMsg(routeMsg, "Tu navegador no soporta geolocalización GPS. Usá el buscador o el mapa de planta.", "warning");
      return;
    }
    showMsg(routeMsg, "Obteniendo ubicación GPS de la planta...", "info");
    btnPlantGps.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btnPlantGps.disabled = false;
        const { latitude, longitude } = pos.coords;
        plantCoordsInput.value = formatCoordinatesPair(latitude, longitude, 6);
        showMsg(routeMsg, "");
        applyPlantCoordinates(latitude, longitude, { doReverse: true, moveMap: true });
      },
      (err) => {
        btnPlantGps.disabled = false;
        const msg =
          err?.code === 1
            ? "Permiso de GPS denegado. Podés buscar la planta o hacer clic en su mapa."
            : "No se pudo obtener la posición GPS de la planta.";
        showMsg(routeMsg, msg, "warning");
      },
      { timeout: 12000, enableHighAccuracy: false }
    );
  });

  // Nombre de planta
  const persistPlantLabel = () => {
    const p = getPlantLocation();
    if (!p || getSiteLocation().inSitu) return;
    setPlantLocation(
      { lat: p.lat, lon: p.lon, label: plantLabelInput.value, direccionTexto: p.direccionTexto || "" },
      { source: "proyecto" }
    );
  };
  plantLabelInput.addEventListener("change", persistPlantLabel);
  plantLabelInput.addEventListener("blur", persistPlantLabel);

  // Capacidad de mixer reactiva (recalcula A4 automáticamente tras debounce 500 ms)
  const onMixerCapChanged = () => {
    const cur = getSiteLocation();
    if (cur.inSitu || !cur.plant) return;
    const capParsed = parseOptionalNumber(mixerCapInput.value);
    if (capParsed === null || capParsed < 1 || capParsed > 20) return;
    scheduleAutoRouteRecalc();
  };
  mixerCapInput.addEventListener("input", onMixerCapChanged);
  mixerCapInput.addEventListener("change", onMixerCapChanged);

  // Toggle Elaboración in situ <-> Planta externa
  chkInSitu.addEventListener("change", () => {
    const mixerCapacityM3 = getValidatedMixerCap();
    const updated = setInSituMode(chkInSitu.checked, { source: "proyecto", mixerCapacityM3 });
    syncUiFromLocation(updated, { moveMap: true });
    if (chkInSitu.checked) {
      showMsg(locationFeedback, "Elaboración in situ activada: Distancia = 0,0 km, Viaje = 0 min y Etapa A4 = 0,00 kg CO₂/m³.", "ok");
    } else {
      showMsg(locationFeedback, "");
      ensurePlantMap();
      if (updated.plant && hasValidSiteCoordinates(updated)) {
        scheduleAutoRouteRecalc({ force: true });
      }
    }
  });

  // Quitar planta
  btnClearPlant.addEventListener("click", () => {
    if (autoRouteDebounceId) {
      clearTimeout(autoRouteDebounceId);
      autoRouteDebounceId = null;
    }
    if (routeAbort) {
      try { routeAbort.abort(); } catch { /* noop */ }
      routeAbort = null;
    }
    lastRouteSignature = "";
    const cleared = clearPlantLocation({ source: "proyecto" });
    plantAddressInput.value = "";
    plantCoordsInput.value = "";
    plantLabelInput.value = "";
    showMsg(routeMsg, "");
    syncUiFromLocation(cleared, { moveMap: true });
    if (plantMap) {
      if (hasValidSiteCoordinates(cleared)) {
        plantMap.clearPin({ center: [cleared.lat, cleared.lon], zoom: PLANT_FALLBACK_OBRA_ZOOM });
      } else {
        plantMap.clearPin();
      }
      plantMap.clearPolyline();
    }
  });

  // Suscripciones globales
  const unsubLoc = subscribeSiteLocation(({ location, source }) => {
    if (source === "proyecto") return;
    syncUiFromLocation(location, { moveMap: true });
    if (!location.inSitu && location.plant && hasValidSiteCoordinates(location)) {
      scheduleAutoRouteRecalc();
    }
  });

  const onCfgChange = (ev) => syncUiFromConfig(ev?.detail?.config || getProjectConfig());
  window.addEventListener("projectConfig:changed", onCfgChange);

  const onTabChanged = (ev) => {
    if (ev?.detail?.tab === "proyecto-obra") {
      setTimeout(() => {
        ensureSiteMap();
        siteMap?.invalidate();
        if (!getSiteLocation().inSitu) {
          ensurePlantMap();
          plantMap?.invalidate();
        }
      }, 150);
    }
  };
  window.addEventListener("hormigonia:tab-changed", onTabChanged);

  // Estado inicial y ubicación de controles compartidos de guardado/historial
  syncUiFromConfig(initialCfg);
  syncUiFromLocation(initialLoc, { moveMap: false });
  syncWorkspaceControlsPlacement();

  // Carga estrictamente diferida de Leaflet para proteger FCP/LCP/TBT en 4G inicial
  let deferredMapScheduled = false;
  const scheduleDeferredMapInit = () => {
    if (deferredMapScheduled) return;
    deferredMapScheduled = true;
    const run = () => {
      if (siteMapContainer.offsetWidth > 0 && siteMapContainer.offsetHeight > 0) {
        ensureSiteMap();
      }
      if (!getSiteLocation().inSitu && plantMapContainer.offsetWidth > 0 && plantMapContainer.offsetHeight > 0) {
        ensurePlantMap();
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 2200 });
    } else {
      setTimeout(run, 1600);
    }
  };
  if (siteMapContainer.offsetWidth > 0 && siteMapContainer.offsetHeight > 0) {
    if (document.readyState === "complete") {
      setTimeout(scheduleDeferredMapInit, 1600);
    } else {
      window.addEventListener("load", () => setTimeout(scheduleDeferredMapInit, 1600), { once: true });
    }
    siteMapContainer.addEventListener("pointerdown", () => ensureSiteMap(), { once: true });
    siteMapContainer.addEventListener("focusin", () => ensureSiteMap(), { once: true });
  }
  plantMapContainer.addEventListener("pointerdown", () => ensurePlantMap(), { once: true });
  plantMapContainer.addEventListener("focusin", () => ensurePlantMap(), { once: true });

  return {
    getLastResult: () =>
      typeof window !== "undefined" ? window.HormigonSuelosPrediagnostico?.getLastResult?.() || null : null,
    parseCoordsInternal: parseCoordinatesPair,
    invalidateMap: () => {
      ensureSiteMap();
      siteMap?.invalidate();
      if (!getSiteLocation().inSitu) {
        ensurePlantMap();
        plantMap?.invalidate();
      }
    },
    destroy: () => {
      if (addressDebounceId) clearTimeout(addressDebounceId);
      if (plantAddressDebounceId) clearTimeout(plantAddressDebounceId);
      if (reverseDebounceId) clearTimeout(reverseDebounceId);
      if (autoRouteDebounceId) clearTimeout(autoRouteDebounceId);
      if (siteToastTimerId) clearTimeout(siteToastTimerId);
      if (plantToastTimerId) clearTimeout(plantToastTimerId);
      try { routeAbort?.abort(); } catch { /* noop */ }
      try { addressAbort?.abort(); } catch { /* noop */ }
      try { plantAddressAbort?.abort(); } catch { /* noop */ }
      siteMap?.destroy();
      siteMap = null;
      destroyPlantMap();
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
