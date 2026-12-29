/**
 * Panel central `Proyecto y Obra` (primera pestaña de navegación principal).
 * Unifica en un único flujo ortogonal (estética Bauhaus):
 *   A) Datos generales del proyecto y paquete normativo único (mismo store `projectConfig`).
 *   B) Ubicación unificada de la obra 100% reactiva (búsqueda postal Nominatim, GPS,
 *      coordenadas Lat/Lon con auto-aplicado, referencia y mapa Leaflet dedicado).
 *   C) Modalidad de origen del hormigón: «Elaboración in situ» vs. planta elaboradora externa
 *      con localizador propio (búsqueda, GPS, mapa dedicado y ruta A4 automática con debounce).
 *   D) Pre-diagnóstico regional orientativo en 1 clic (SoilGrids 2.0 + Macrostrat en español).
 *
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
const REVERSE_DEBOUNCE_MS = 450;
const COORDS_AUTO_DEBOUNCE_MS = 600;
const AUTO_ROUTE_DEBOUNCE_MS = 500;
const DEFAULT_MAP_CENTER = [-25, -58];
const DEFAULT_MAP_ZOOM = 3;
const FOCUSED_MAP_ZOOM = 15;
const DEFAULT_DISCLAIMER =
  "Información regional orientativa (SoilGrids 2.0: perfil 0–2 m a 250 m de resolución + Macrostrat: cartografía geológica regional). Útil exclusivamente para planificar la campaña de reconocimiento; NO reemplaza calicatas, sondeos SPT/CPT ni ensayos de laboratorio in situ, y NO se inyecta en cálculos de capacidad portante ni durabilidad.";

const MACROSTRAT_FALLBACK_MAP = new Map([
  ["quaternary siliciclastic", "Silicoclástico del Cuaternario"],
  ["siliciclastic", "Silicoclástico"],
  ["cenozoic sedimentary rocks", "Rocas sedimentarias cenozoicas"],
  ["holocene alluvium", "Aluvión del Holoceno"],
  ["pleistocene loess", "Loess del Pleistoceno"],
  ["quaternary unconsolidated deposits", "Depósitos no consolidados del Cuaternario"]
]);

function formatMacrostratTextFallback(val) {
  const raw = String(val || "").trim();
  if (!raw) return "";
  const exact = MACROSTRAT_FALLBACK_MAP.get(raw.toLowerCase());
  if (exact) return exact;
  return raw
    .replace(/\bQuaternary\s*\((\d+)\.(\d+)\s*[-–]\s*(\d+)\.(\d+)\s*Ma\)/gi, "Cuaternario ($1,$2–$3,$4 Ma)")
    .replace(/(\d+)\.(\d+)\s*[-–]\s*(\d+)\.(\d+)\s*Ma\b/g, "$1,$2–$3,$4 Ma");
}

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
    setPin(lat, lon, opts = {}) {
      pendingPin = { lat, lon, pan: Boolean(opts.pan), zoom: opts.zoom || FOCUSED_MAP_ZOOM };
      if (map && window.L && !destroyed) {
        applyPinToMap(window.L, pendingPin);
      }
    },
    clearPin() {
      pendingPin = null;
      if (map && window.L && !destroyed) {
        applyPinToMap(window.L, null);
        map.setView(DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM);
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
  let activeAbort = null;
  let routeAbort = null;
  let addressAbort = null;
  let plantAddressAbort = null;
  let addressDebounceId = null;
  let plantAddressDebounceId = null;
  let siteCoordsDebounceId = null;
  let plantCoordsDebounceId = null;
  let reverseDebounceId = null;
  let autoRouteDebounceId = null;
  let reverseRequestSeq = 0;
  let routeRequestSeq = 0;
  let lastRouteSignature = "";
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
  // SECCIÓN B — UBICACIÓN UNIFICADA DE OBRA (100% REACTIVA)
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
    type: "text",
    id: "inputProyectoSiteCoords",
    className: "form-input",
    placeholder: "ej. -34.603700, -58.381600",
    value: initialHasCoords ? formatCoordinatesPair(initialLoc.lat, initialLoc.lon, 6) : "",
    autocomplete: "off",
    inputmode: "decimal"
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

  const siteMapContainer = el("div", {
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
          text: "Fuente única sincronizada con Estudio de Suelos, Laboratorio de Hormigón, Producción y Curado, Optimización y Carbono y reportes A4."
        })
      ]),
      el("div", { className: "proyecto-chips-row" }, [
        sitePlaceChip,
        siteCoordsChip
      ])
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
    el("div", { className: "proyecto-form-grid proyecto-grid-2" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoSiteLabel", text: "Referencia del sitio" }),
        labelInput
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoSiteCoords", text: "Coordenadas (Lat, Lon)" }),
        coordsInput
      ])
    ])
  ]);

  // =========================================================================
  // SECCIÓN C — ORIGEN DEL HORMIGÓN Y TRASLADO A OBRA (CARBONO A4)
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

  const plantCoordsInput = el("input", {
    type: "text",
    id: "inputProyectoPlantCoords",
    className: "form-input",
    placeholder: "ej. -34.580000, -58.420000",
    value: initialLoc.plant && !initialLoc.inSitu
      ? formatCoordinatesPair(initialLoc.plant.lat, initialLoc.plant.lon, 6)
      : "",
    autocomplete: "off",
    inputmode: "decimal"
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

  const btnClearPlant = el("button", {
    type: "button",
    id: "btnProyectoClearPlant",
    className: "btn btn-secondary proyecto-btn proyecto-btn-subtle",
    text: "Quitar planta",
    style: { display: initialLoc.plant && !initialLoc.inSitu ? "inline-flex" : "none" }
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
    el("div", { className: "proyecto-plant-search-grid" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantAddressSearch", text: "Buscar dirección o localidad de la planta elaboradora" }),
        plantAddressInput
      ]),
      el("div", { className: "proyecto-plant-search-btns" }, [
        btnPlantSearchAddress,
        btnPlantGps
      ])
    ]),
    plantAddressStatus,
    plantAddressSuggestions,
    plantMapContainer,
    el("p", {
      className: "proyecto-map-hint",
      text: "Hacé clic en el mapa o arrastrá el pin «P» para ubicar la planta. El trayecto y Etapa A4 se recalculan automáticamente."
    }),
    el("div", { className: "proyecto-form-grid proyecto-grid-1" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantLabel", text: "Nombre de planta (opcional)" }),
        plantLabelInput
      ])
    ]),
    el("div", { className: "proyecto-form-grid proyecto-grid-2" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoMixerCap", text: "Capacidad mixer (m³)" }),
        mixerCapInput
      ]),
      el("div", { className: "form-group" }, [
        el("label", { for: "inputProyectoPlantCoords", text: "Coordenadas de planta (Lat, Lon)" }),
        plantCoordsInput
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

  // =========================================================================
  // SECCIÓN D — PRE-DIAGNÓSTICO REGIONAL DE SUELOS (1 SOLO CLIC)
  // =========================================================================
  const btnRunRegional = el("button", {
    type: "button",
    id: "btnProyectoRunRegional",
    className: "btn btn-primary proyecto-btn",
    text: "Consultar Pre-diagnóstico"
  });

  const btnHideRegional = el("button", {
    type: "button",
    id: "btnProyectoHideRegional",
    className: "btn btn-secondary btn-xs proyecto-hide-regional-btn",
    text: "Ocultar resultados"
  });

  const regionalStatusChip = buildStatusChip("Listo para consultar", "neutral", "proyectoRegionalStatus");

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

  const regionalBody = el("div", {
    id: "proyectoRegionalBody",
    className: "proyecto-regional-body",
    style: { display: "none" }
  }, [
    el("div", { className: "proyecto-regional-body-bar" }, [
      regionalStatusChip,
      btnHideRegional
    ]),
    progressWrap,
    regionalResults
  ]);

  const regionalSection = el("section", { className: "proyecto-card", id: "proyectoRegionalSection" }, [
    el("div", { className: "proyecto-card-head proyecto-regional-head" }, [
      el("div", { className: "proyecto-card-title-group" }, [
        el("h2", { className: "proyecto-card-title", text: "Pre-diagnóstico Regional de Suelos" }),
        el("p", {
          className: "proyecto-card-subtitle",
          text: "Perfil edafológico SoilGrids 2.0 (0–200 cm) y geología regional Macrostrat para la ubicación de obra."
        })
      ]),
      el("div", { className: "proyecto-chips-row proyecto-regional-head-actions" }, [
        buildStatusChip("Solo orientativo", "warn"),
        btnRunRegional
      ])
    ]),
    regionalBody
  ]);

  // Montaje en retícula Bauhaus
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
  // HELPERS DE FEEDBACK / PROGRESO / MAPAS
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
    regionalStatusChip.textContent = "Consultando...";
    regionalStatusChip.className = "proyecto-status-chip proyecto-chip-info";
    setProgressVisual(2, "Consultando perfil edáfico y geología regional...");
    const startTs = typeof performance !== "undefined" ? performance.now() : Date.now();
    const tick = (now) => {
      const ts = typeof now === "number" ? now : Date.now();
      const elapsed = Math.max(0, ts - startTs);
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
      if (t < 1 && typeof requestAnimationFrame === "function") {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };
    if (typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(tick);
    }
  }

  function completeProgressBar(onHidden) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    progressFill.style.transition = "width 280ms cubic-bezier(0.22, 1, 0.36, 1)";
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        setProgressVisual(Math.max(currentProgressPct, 100), "Pre-diagnóstico regional completado.");
      });
    } else {
      setProgressVisual(100, "Pre-diagnóstico regional completado.");
    }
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

  function renderRegionalResults(data, warnings = [], errors = []) {
    clearNode(regionalResults);
    if (errors && errors.length > 0 && !data) {
      regionalStatusChip.textContent = "Error de consulta";
      regionalStatusChip.className = "proyecto-status-chip proyecto-chip-warn";
      regionalResults.appendChild(
        el("div", { className: "suelos-status-card suelos-status-error" }, [
          el("strong", { text: "No se pudo consultar el pre-diagnóstico regional:" }),
          el("ul", { className: "suelos-status-list" }, errors.map((e) => el("li", { text: String(e) })))
        ])
      );
      return;
    }
    if (!data) {
      regionalStatusChip.textContent = "Listo para consultar";
      regionalStatusChip.className = "proyecto-status-chip proyecto-chip-neutral";
      return;
    }
    lastResultData = data;
    regionalStatusChip.textContent =
      data.soilgrids_ok || data.macrostrat_ok ? "Consulta completada" : "Sin cobertura regional";
    regionalStatusChip.className = `proyecto-status-chip proyecto-chip-${
      data.soilgrids_ok || data.macrostrat_ok ? "ok" : "warn"
    }`;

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
      const unidadTxt = formatMacrostratTextFallback(mc.unidad) || "—";
      const formacionTxt = mc.formacion ? formatMacrostratTextFallback(mc.formacion) : "";
      const edadTxt = formatMacrostratTextFallback(mc.edad) || "—";
      const litologiaTxt = formatMacrostratTextFallback(mc.litologia) || "—";
      const descTxt = mc.descripcion ? formatMacrostratTextFallback(mc.descripcion) : "";
      const secundarias = Array.isArray(mc.unidadesSecundarias)
        ? mc.unidadesSecundarias.map((u) => formatMacrostratTextFallback(u)).filter(Boolean)
        : [];

      const mcRows = [
        ["Unidad", unidadTxt],
        formacionTxt && formacionTxt !== unidadTxt ? ["Formación", formacionTxt] : null,
        ["Edad", edadTxt],
        ["Litología", litologiaTxt],
        secundarias.length > 0 ? ["Otras unidades", secundarias.join(" · ")] : null
      ].filter(Boolean);

      regionalResults.appendChild(
        el("div", { className: "suelos-reg-card" }, [
          el("div", { className: "suelos-reg-card-title", text: "Geología Regional (Macrostrat)" }),
          el("div", { className: "suelos-reg-kv-grid" }, mcRows.flatMap(([k, v]) => [
            el("span", { className: "suelos-reg-k", text: k }),
            el("span", { className: "suelos-reg-v", text: v })
          ])),
          descTxt ? el("p", { className: "suelos-reg-desc", text: descTxt }) : null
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
          if (hasValidSiteCoordinates(loc)) return { center: [loc.lat, loc.lon], zoom: 12 };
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
        plantMap?.invalidate();
      }
    });
    return plantMap;
  }

  function syncPlantMapOverlays(loc, { fitBounds = false } = {}) {
    if (!plantMap || !loc || loc.inSitu) return;
    if (loc.plant) {
      plantMap.setPin(loc.plant.lat, loc.plant.lon, { pan: !fitBounds && !plantMap.isMounted(), zoom: 13 });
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
    plantCoordsInput.disabled = flag;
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
        if (document.activeElement !== plantAddressInput && loc.plant.direccionTexto) {
          plantAddressInput.value = loc.plant.direccionTexto;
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
    if (cur.inSitu) return;
    if (!cur.plant) return;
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
      showMsg(locationFeedback, "Coordenadas inválidas. Usá latitud ∈ [-90, 90] y longitud ∈ [-180, 180].", "error");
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
      showMsg(routeMsg, "Coordenadas de planta inválidas. Usá lat ∈ [-90, 90] y lon ∈ [-180, 180].", "error");
      return null;
    }
    btnClearPlant.style.display = "inline-flex";
    if (document.activeElement !== plantCoordsInput) {
      plantCoordsInput.value = formatCoordinatesPair(saved.plant.lat, saved.plant.lon, 6);
    }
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

  async function runRegionalPrediagnosis() {
    // Abrir el panel inferior de inmediato en el mismo clic
    regionalBody.style.display = "flex";

    const loc = getSiteLocation();
    if (!hasValidSiteCoordinates(loc)) {
      cancelProgressBarImmediate();
      regionalStatusChip.textContent = "Falta ubicación de obra";
      regionalStatusChip.className = "proyecto-status-chip proyecto-chip-warn";
      clearNode(regionalResults);
      regionalResults.appendChild(
        el("div", { className: "proyecto-inline-msg proyecto-msg-warning" }, [
          el("span", {
            text: "Fijá primero la ubicación de la obra (dirección postal, GPS, coordenadas o clic en el mapa) antes de consultar el pre-diagnóstico regional."
          })
        ])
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

    if (resp?.aborted) {
      cancelProgressBarImmediate();
      return;
    }

    completeProgressBar(() => {
      if (resp?.ok && resp.data) {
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
        renderRegionalResults(null, resp?.warnings || [], resp?.errors || ["Error al consultar el servicio."]);
      }
    });
  }

  function handleCoordsAutoInput(inputEl, isPlant, { immediate = false } = {}) {
    const raw = inputEl.value;
    const trimmed = String(raw || "").trim();
    const prevTimer = isPlant ? plantCoordsDebounceId : siteCoordsDebounceId;
    if (prevTimer) {
      clearTimeout(prevTimer);
      if (isPlant) plantCoordsDebounceId = null;
      else siteCoordsDebounceId = null;
    }

    const commit = () => {
      if (!trimmed) return;
      const parsed = parseCoordinatesPair(trimmed);
      if (!parsed) {
        if (immediate) {
          showMsg(
            isPlant ? routeMsg : locationFeedback,
            "Ingresá coordenadas válidas en formato Lat, Lon (lat ∈ [-90, 90], lon ∈ [-180, 180]).",
            "error"
          );
        }
        return;
      }
      if (isPlant) {
        applyPlantCoordinates(parsed.lat, parsed.lon, { doReverse: true, moveMap: true });
      } else {
        applySiteCoordinates(parsed.lat, parsed.lon, {
          label: labelInput.value,
          doReverse: true,
          moveMap: true
        });
      }
    };

    if (immediate) {
      commit();
      return;
    }

    // Solo auto-disparar con debounce si el texto ya parece un par válido
    if (!parseCoordinatesPair(trimmed)) return;
    const timer = setTimeout(() => {
      if (isPlant) plantCoordsDebounceId = null;
      else siteCoordsDebounceId = null;
      commit();
    }, COORDS_AUTO_DEBOUNCE_MS);
    if (isPlant) plantCoordsDebounceId = timer;
    else siteCoordsDebounceId = timer;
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

  // Coordenadas Obra reactivas
  coordsInput.addEventListener("input", () => handleCoordsAutoInput(coordsInput, false, { immediate: false }));
  coordsInput.addEventListener("blur", () => handleCoordsAutoInput(coordsInput, false, { immediate: true }));
  coordsInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      handleCoordsAutoInput(coordsInput, false, { immediate: true });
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
            : "No se pudo obtener la posición GPS. Probá buscar la dirección o pegar Lat, Lon.";
        showMsg(locationFeedback, msg, "warning");
      },
      { timeout: 12000, enableHighAccuracy: false }
    );
  });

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

  // Coordenadas Planta reactivas
  plantCoordsInput.addEventListener("input", () => handleCoordsAutoInput(plantCoordsInput, true, { immediate: false }));
  plantCoordsInput.addEventListener("blur", () => handleCoordsAutoInput(plantCoordsInput, true, { immediate: true }));
  plantCoordsInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      handleCoordsAutoInput(plantCoordsInput, true, { immediate: true });
    }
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
      plantMap.clearPin();
      plantMap.clearPolyline();
    }
  });

  // Pre-diagnóstico regional en 1 clic
  btnRunRegional.addEventListener("click", runRegionalPrediagnosis);
  btnHideRegional.addEventListener("click", () => {
    regionalBody.style.display = "none";
  });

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
    getLastResult: () => lastResultData,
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
      if (siteCoordsDebounceId) clearTimeout(siteCoordsDebounceId);
      if (plantCoordsDebounceId) clearTimeout(plantCoordsDebounceId);
      if (reverseDebounceId) clearTimeout(reverseDebounceId);
      if (autoRouteDebounceId) clearTimeout(autoRouteDebounceId);
      clearProgressTimers();
      try { activeAbort?.abort(); } catch { /* noop */ }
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
