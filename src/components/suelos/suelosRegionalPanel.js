/**
 * Panel de Ubicación Unificada de Obra y Pre-diagnóstico Regional de Suelos
 * (ISRIC SoilGrids 2.0 + Macrostrat) dentro de `1. Suelos y Geotecnia`.
 *
 * REGLA ESTRICTA: información 100% orientativa para planificar la campaña.
 * NUNCA escribe en `hormigonia_contexto_suelo`, NUNCA dispara `suelo:agresividad-cambio`
 * ni inyecta datos en Terzaghi, SPT, CTE, IBC o Q2.
 *
 * Construcción 100% DOM segura (cero innerHTML, cero <input type="number">).
 */

import {
  clearPlantLocation,
  formatCoordinatesPair,
  getPlantLocation,
  getPlantRoute,
  getSiteLocation,
  hasStoredSiteLocation,
  parseCoordinatesPair,
  setPlantLocation,
  setPlantRoute,
  setSiteLocation,
  subscribeSiteLocation
} from "../../lib/siteLocation.js";
import { updateProjectConfig } from "../../lib/projectConfig.js";
import {
  consultarPrediagnosticoRegional,
  consultarTrayectoPlanta
} from "../../lib/suelosApi.js";
import { clearNode, el, formatNum, parseOptionalNumber } from "./domUtils.js";

const PROGRESS_DURATION_MS = 20000;
const PROGRESS_MAX_WAIT_PCT = 95;
const DEFAULT_DISCLAIMER =
  "Información regional orientativa (SoilGrids 2.0: perfil 0–2 m a 250 m de resolución + Macrostrat: cartografía geológica regional). Útil exclusivamente para planificar la campaña de reconocimiento; NO reemplaza calicatas, sondeos SPT/CPT ni ensayos de laboratorio in situ, y NO se inyecta en cálculos de capacidad portante ni durabilidad.";

function buildBadge(text, tone = "neutral") {
  return el("span", {
    className: `suelos-reg-badge suelos-reg-badge-${tone}`,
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

export function mountSuelosRegionalPanel(container) {
  if (!container) return null;
  clearNode(container);

  let isExpanded = true;
  let mapClickMode = "obra"; // "obra" | "planta"
  let mapInstance = null;
  let markerInstance = null;
  let plantMarkerInstance = null;
  let routePolyline = null;
  let activeAbort = null;
  let routeAbort = null;
  let rafId = null;
  let finishTimerId = null;
  let hideTimerId = null;
  let lastResultData = null;

  const initialLoc = getSiteLocation();
  const initialPlant = getPlantLocation();
  const initialRoute = getPlantRoute();

  // Header
  const coordsChip = el("span", {
    className: "suelos-reg-coords-chip",
    id: "suelosRegionalCoordsChip",
    text: formatCoordinatesPair(initialLoc.lat, initialLoc.lon, 4)
  });
  const toggleBtn = el("button", {
    type: "button",
    className: "btn btn-secondary btn-xs suelos-reg-toggle-btn",
    id: "btnToggleSuelosRegional",
    text: "Ocultar"
  });

  const headerEl = el("div", { className: "suelos-reg-header" }, [
    el("div", { className: "suelos-reg-header-left" }, [
      el("span", { className: "suelos-reg-icon", text: "🌍" }),
      el("div", { className: "suelos-reg-title-wrap" }, [
        el("strong", {
          className: "suelos-reg-title",
          text: "Ubicación de la Obra y Pre-diagnóstico Regional"
        }),
        el("span", {
          className: "suelos-reg-subtitle",
          text: "SoilGrids 2.0 (0–2 m, 250 m) + Macrostrat · Sincronizado con 4. Producción y Curado"
        })
      ])
    ]),
    el("div", { className: "suelos-reg-header-right" }, [
      buildBadge("Solo orientativo", "info"),
      coordsChip,
      toggleBtn
    ])
  ]);

  // Controls & Map
  const coordsInput = el("input", {
    type: "text",
    id: "inputSuelosSiteCoords",
    className: "form-input suelos-reg-input",
    placeholder: "ej. -34.6037, -58.3816",
    value: formatCoordinatesPair(initialLoc.lat, initialLoc.lon, 6),
    autocomplete: "off",
    inputmode: "text"
  });

  const labelInput = el("input", {
    type: "text",
    id: "inputSuelosSiteLabel",
    className: "form-input suelos-reg-input",
    placeholder: "Ej: Predio Norte / Lote 12 (opcional)",
    value: initialLoc.label || "",
    autocomplete: "off",
    maxlength: "140"
  });

  const btnRun = el("button", {
    type: "button",
    id: "btnSuelosRunRegional",
    className: "btn btn-primary suelos-reg-btn",
    text: "🔎 Fijar Ubicación y Consultar Pre-diagnóstico"
  });

  const btnGps = el("button", {
    type: "button",
    id: "btnSuelosUseGps",
    className: "btn btn-secondary suelos-reg-btn",
    text: "📍 Mi Ubicación GPS"
  });

  const mapContainer = el("div", {
    id: "suelosSiteMap",
    className: "suelos-reg-map"
  });

  // Selector de modo de clic en mapa (Obra vs Planta)
  const btnModeObra = el("button", {
    type: "button",
    id: "btnSuelosMapClickObra",
    className: "map-click-mode-btn active",
    text: "📍 Clic marca Obra"
  });
  const btnModePlanta = el("button", {
    type: "button",
    id: "btnSuelosMapClickPlanta",
    className: "map-click-mode-btn",
    text: "🏭 Clic marca Planta"
  });
  const mapModeBar = el("div", { className: "map-click-mode-bar" }, [btnModeObra, btnModePlanta]);

  // Controles de Planta de Hormigón y Trayecto A4
  const plantCoordsInput = el("input", {
    type: "text",
    id: "inputSuelosPlantCoords",
    className: "form-input suelos-reg-input",
    placeholder: "ej. -34.5800, -58.4200",
    value: initialPlant ? formatCoordinatesPair(initialPlant.lat, initialPlant.lon, 6) : "",
    autocomplete: "off",
    inputmode: "text"
  });

  const plantLabelInput = el("input", {
    type: "text",
    id: "inputSuelosPlantLabel",
    className: "form-input suelos-reg-input",
    placeholder: "Ej: Planta Norte (opcional)",
    value: initialPlant?.label || "",
    autocomplete: "off",
    maxlength: "140"
  });

  const mixerCapInput = el("input", {
    type: "text",
    id: "inputSuelosMixerCap",
    className: "form-input suelos-reg-input",
    placeholder: "ej. 8,0 · 1–20",
    value: initialRoute?.mixerCapacityM3 ? String(initialRoute.mixerCapacityM3).replace(".", ",") : "8,0",
    autocomplete: "off",
    inputmode: "decimal"
  });

  const btnCalcRoute = el("button", {
    type: "button",
    id: "btnSuelosCalcRoute",
    className: "btn btn-secondary btn-xs suelos-reg-btn",
    text: "🚚 Calcular Trayecto y A4"
  });
  const btnClearPlant = el("button", {
    type: "button",
    id: "btnSuelosClearPlant",
    className: "btn btn-secondary btn-xs suelos-reg-btn",
    text: "× Quitar Planta",
    style: { display: initialPlant ? "inline-flex" : "none" }
  });

  const routeSummaryBox = el("div", {
    id: "suelosRouteSummaryBox",
    className: "route-summary-card",
    style: { display: initialRoute ? "flex" : "none" }
  });

  const plantCard = el("div", { className: "suelos-reg-plant-box" }, [
    el("div", { className: "suelos-reg-plant-head" }, [
      el("strong", { text: "🏭 Planta de Hormigón → Obra (Trayecto y Etapa A4)" }),
      el("span", { className: "suelos-reg-plant-tag", text: "Opcional · Sincronizado con P3, P4 y P5" })
    ]),
    el("div", { className: "suelos-reg-plant-grid" }, [
      el("div", { className: "form-group suelos-reg-fg" }, [
        el("label", { for: "inputSuelosPlantCoords", text: "Planta (Lat, Lon)" }),
        plantCoordsInput
      ]),
      el("div", { className: "form-group suelos-reg-fg" }, [
        el("label", { for: "inputSuelosPlantLabel", text: "Nombre planta (opc.)" }),
        plantLabelInput
      ]),
      el("div", { className: "form-group suelos-reg-fg" }, [
        el("label", { for: "inputSuelosMixerCap", text: "Mixer (m³)" }),
        mixerCapInput
      ])
    ]),
    el("div", { className: "suelos-reg-actions" }, [btnCalcRoute, btnClearPlant]),
    routeSummaryBox
  ]);

  const mapHint = el("div", {
    className: "suelos-reg-map-hint",
    text: "Hacé clic en el mapa o arrastrá los marcadores para ubicar la obra y (opcionalmente) la planta elaboradora. Todo se sincroniza automáticamente y sigue editable en cualquier momento."
  });

  const leftCol = el("div", { className: "suelos-reg-col" }, [
    el("div", { className: "suelos-reg-form-row" }, [
      el("div", { className: "form-group suelos-reg-fg" }, [
        el("label", { for: "inputSuelosSiteCoords", text: "Coordenadas de Obra (Lat, Lon)" }),
        coordsInput
      ]),
      el("div", { className: "form-group suelos-reg-fg" }, [
        el("label", { for: "inputSuelosSiteLabel", text: "Referencia del Sitio (opcional)" }),
        labelInput
      ])
    ]),
    el("div", { className: "suelos-reg-actions" }, [btnRun, btnGps]),
    mapModeBar,
    mapContainer,
    mapHint,
    plantCard
  ]);

  // Progress bar (calibrated to 20s)
  const progressStatusText = el("span", {
    id: "suelosRegionalProgressText",
    className: "suelos-reg-progress-text",
    text: "Consultando perfil edáfico y geología regional..."
  });
  const progressPctText = el("span", {
    id: "suelosRegionalProgressPct",
    className: "suelos-reg-progress-pct",
    text: "0%"
  });
  const progressFill = el("div", {
    id: "suelosRegionalProgressFill",
    className: "suelos-reg-progress-fill",
    style: { width: "0%" }
  });
  const progressWrap = el("div", {
    id: "suelosRegionalProgressWrap",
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

  const inlineMsg = el("div", {
    id: "suelosRegionalInlineMsg",
    className: "suelos-reg-inline-msg",
    style: { display: "none" }
  });

  const resultsBox = el("div", {
    id: "suelosRegionalResults",
    className: "suelos-reg-results"
  });

  const rightCol = el("div", { className: "suelos-reg-col" }, [
    progressWrap,
    inlineMsg,
    resultsBox
  ]);

  const bodyEl = el("div", {
    className: "suelos-reg-body",
    id: "suelosRegionalBody"
  }, [
    el("div", { className: "suelos-regional-grid" }, [leftCol, rightCol])
  ]);

  const panelEl = el("section", {
    className: "suelos-regional-panel",
    id: "suelosRegionalPanel"
  }, [headerEl, bodyEl]);

  container.appendChild(panelEl);

  // Idle state message
  function renderIdle() {
    clearNode(resultsBox);
    resultsBox.appendChild(
      el("div", { className: "suelos-reg-idle" }, [
        el("strong", {
          text: hasStoredSiteLocation()
            ? "Ubicación cargada y sincronizada con Producción."
            : "Fijá el predio en el mapa para obtener un pre-diagnóstico regional."
        }),
        el("p", {
          text: "Consulta en paralelo ISRIC SoilGrids 2.0 (textura, densidad aparente, pH, CEC e incertidumbre en 0–200 cm) y Macrostrat (unidad geológica, edad y litología) para orientar la planificación de calicatas y ensayos."
        })
      ])
    );
  }

  function showInlineMessage(text, tone = "info") {
    if (!text) {
      inlineMsg.style.display = "none";
      inlineMsg.textContent = "";
      return;
    }
    inlineMsg.style.display = "block";
    inlineMsg.className = `suelos-reg-inline-msg suelos-reg-msg-${tone}`;
    inlineMsg.textContent = text;
  }

  // Progress bar animation (calibrated to 20s ease-out)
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
      // Ease-out suave hasta 95% a los 20 s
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
    // Aceleración suave hasta 100%
    progressFill.style.transition = "width 280ms cubic-bezier(0.22, 1, 0.36, 1)";
    requestAnimationFrame(() => {
      setProgressVisual(
        Math.max(currentProgressPct, 100),
        "Pre-diagnóstico regional completado."
      );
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

  function renderResults(data, warnings = [], errors = []) {
    clearNode(resultsBox);

    if (errors && errors.length > 0 && !data) {
      resultsBox.appendChild(
        el("div", { className: "suelos-status-card suelos-status-error" }, [
          el("strong", { text: "No se pudo consultar el pre-diagnóstico regional:" }),
          el("ul", { className: "suelos-status-list" }, errors.map((e) => el("li", { text: String(e) })))
        ])
      );
      return;
    }

    if (!data) {
      renderIdle();
      return;
    }

    lastResultData = data;

    // Status badges row
    const statusRow = el("div", { className: "suelos-reg-status-row" }, [
      buildBadge(
        data.soilgrids_ok ? "SoilGrids 2.0: OK" : "SoilGrids 2.0: Sin datos",
        data.soilgrids_ok ? "ok" : "warn"
      ),
      buildBadge(
        data.macrostrat_ok ? "Macrostrat: OK" : "Macrostrat: Sin datos",
        data.macrostrat_ok ? "ok" : "warn"
      ),
      data.cache_hit ? buildBadge("Caché (~110 m)", "neutral") : null,
      typeof data.duracion_ms === "number"
        ? buildBadge(`${(data.duracion_ms / 1000).toFixed(1)} s`, "neutral")
        : null
    ]);
    resultsBox.appendChild(statusRow);

    // Partial warnings
    if (Array.isArray(warnings) && warnings.length > 0) {
      resultsBox.appendChild(
        el("div", { className: "suelos-reg-warnings" }, [
          el("ul", { className: "suelos-status-list" }, warnings.map((w) => el("li", { text: String(w) })))
        ])
      );
    }

    // Campaign alerts (purely informative)
    if (Array.isArray(data.alertasCampana) && data.alertasCampana.length > 0) {
      const alertCards = data.alertasCampana.map((al) =>
        el("div", { className: `suelos-reg-alert suelos-reg-alert-${al.nivel === "warning" ? "warning" : "info"}` }, [
          el("div", { className: "suelos-reg-alert-title", text: `⚠️ ${al.titulo || "Observación de campaña"}` }),
          el("div", { className: "suelos-reg-alert-detail", text: al.detalle || "" }),
          al.accionCampana
            ? el("div", { className: "suelos-reg-alert-action", text: `Sugerencia para campaña: ${al.accionCampana}` })
            : null
        ])
      );
      resultsBox.appendChild(el("div", { className: "suelos-reg-alerts-wrap" }, alertCards));
    }

    // Macrostrat card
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

      resultsBox.appendChild(
        el("div", { className: "suelos-reg-card" }, [
          el("div", { className: "suelos-reg-card-title", text: "🪨 Geología Regional (Macrostrat)" }),
          el("div", { className: "suelos-reg-kv-grid" }, mcRows.flatMap(([k, v]) => [
            el("span", { className: "suelos-reg-k", text: k }),
            el("span", { className: "suelos-reg-v", text: v })
          ])),
          mc.descripcion
            ? el("p", { className: "suelos-reg-desc", text: mc.descripcion })
            : null
        ])
      );
    }

    // SoilGrids summary KPIs + 6 horizons table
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

      const tableDetails = el("details", { className: "suelos-reg-details" }, [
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
      ]);

      resultsBox.appendChild(
        el("div", { className: "suelos-reg-card" }, [
          el("div", { className: "suelos-reg-card-title" }, [
            el("span", { text: "🌱 Perfil Edáfico Estimado (SoilGrids 2.0 · 250 m)" }),
            res.texturaAproximada
              ? el("span", { className: "suelos-reg-texture-tag", text: res.texturaAproximada })
              : null
          ]),
          kpiGrid,
          tableDetails
        ])
      );
    }

    // Mandatory disclaimer (always shown alongside results)
    resultsBox.appendChild(
      el("div", { className: "suelos-reg-disclaimer" }, [
        el("strong", { text: "Aviso técnico obligatorio: " }),
        el("span", { text: data.avisoObligatorio || DEFAULT_DISCLAIMER })
      ])
    );
  }

  function setMapClickMode(mode) {
    mapClickMode = mode === "planta" ? "planta" : "obra";
    btnModeObra.classList.toggle("active", mapClickMode === "obra");
    btnModePlanta.classList.toggle("active", mapClickMode === "planta");
  }

  function renderRouteSummary(route) {
    clearNode(routeSummaryBox);
    if (!route) {
      routeSummaryBox.style.display = "none";
      return;
    }
    routeSummaryBox.style.display = "flex";
    const alertCls =
      route.transitAlertLevel === "critical"
        ? "warn-critical"
        : route.transitAlertLevel === "warning"
          ? "warn-amber"
          : "ok";
    const methodBadge = route.method === "osrm" ? "Ruta vial (OSRM)" : "Estimación aprox.";

    routeSummaryBox.appendChild(
      el("div", { className: "route-summary-metrics" }, [
        el("div", { className: "route-metric-item" }, [
          el("span", { className: "route-metric-lbl", text: "Distancia" }),
          el("strong", { text: `${formatNum(route.distanceKm, 1)} km` }),
          el("span", { className: "route-metric-sub", text: `Ida y vuelta: ${formatNum(route.roundTripKm, 1)} km` })
        ]),
        el("div", { className: `route-metric-item route-metric-${alertCls}` }, [
          el("span", { className: "route-metric-lbl", text: "Viaje estimado" }),
          el("strong", { text: `${formatNum(route.durationMin, 0)} min` }),
          el("span", {
            className: "route-metric-sub",
            text: route.transitAlertLevel === "critical"
              ? "Supera 90 min"
              : route.transitAlertLevel === "warning"
                ? "Cerca de 90 min"
                : "Dentro de 60 min"
          })
        ]),
        el("div", { className: "route-metric-item" }, [
          el("span", { className: "route-metric-lbl", text: "Etapa A4 (mixer)" }),
          el("strong", { text: `+${formatNum(route.gwpA4KgCo2M3, 2)} kg CO₂/m³` }),
          el("span", { className: "route-metric-sub", text: `${methodBadge} · ${formatNum(route.mixerCapacityM3, 1)} m³` })
        ])
      ])
    );

    if (Array.isArray(route.warnings) && route.warnings.length > 0) {
      routeSummaryBox.appendChild(
        el("div", { className: "route-summary-warn", text: route.warnings.join(" ") })
      );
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
    const plant = loc?.plant || null;
    const route = loc?.route || null;

    if (plant) {
      if (!plantMarkerInstance) {
        const iconOpts = { draggable: true };
        const icon = createPlantDivIcon();
        if (icon) {
          iconOpts.icon = icon;
        }
        plantMarkerInstance = L.marker([plant.lat, plant.lon], iconOpts).addTo(mapInstance);
        // Contenido textual seguro sin innerHTML
        const markerEl = plantMarkerInstance.getElement?.();
        if (markerEl && markerEl.classList?.contains("plant-map-marker")) {
          markerEl.textContent = "🏭";
        }
        plantMarkerInstance.bindTooltip("Planta de Hormigón (arrastrá para mover)");
        plantMarkerInstance.on("dragend", () => {
          const pos = plantMarkerInstance.getLatLng();
          plantCoordsInput.value = formatCoordinatesPair(pos.lat, pos.lng, 6);
          runRouteCalculation(pos.lat, pos.lng);
        });
      } else {
        plantMarkerInstance.setLatLng([plant.lat, plant.lon]);
      }
    } else if (plantMarkerInstance) {
      mapInstance.removeLayer(plantMarkerInstance);
      plantMarkerInstance = null;
    }

    if (route && Array.isArray(route.geometry) && route.geometry.length >= 2) {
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

  function applyAutoStandardFromDetection(det) {
    if (!det || typeof det !== "object") return null;
    const code = det.normaSugerida;
    if (code !== "AR" && code !== "ES" && code !== "US") return null;

    updateProjectConfig({
      defaultStandard: code,
      resetTabOverrides: true,
      location: {
        country: det.country || "",
        region: det.region || "",
        countryCode: det.countryCode || "",
        source: "site_location"
      }
    });

    const place = [det.country, det.region].filter(Boolean).join(" · ");
    const msg = `Normativa ajustada según ubicación de obra (${code}${place ? ` · ${place}` : ""}). Podés cambiarla en cualquier momento desde la barra superior.`;
    showInlineMessage(msg, "info");
    return code;
  }

  async function runRouteCalculation(plantaLat, plantaLon, { labelOverride } = {}) {
    const obra = getSiteLocation();
    const capParsed = parseOptionalNumber(mixerCapInput.value);
    const mixerCapacityM3 = capParsed !== undefined && capParsed >= 1 && capParsed <= 20 ? capParsed : 8.0;
    mixerCapInput.value = String(mixerCapacityM3).replace(".", ",");

    const saved = setPlantLocation(
      {
        lat: plantaLat,
        lon: plantaLon,
        label: labelOverride !== undefined ? labelOverride : plantLabelInput.value
      },
      { source: "suelos" }
    );
    if (!saved) {
      showInlineMessage("Coordenadas de planta inválidas. Usá lat ∈ [-90, 90] y lon ∈ [-180, 180].", "error");
      return;
    }
    btnClearPlant.style.display = "inline-flex";
    plantCoordsInput.value = formatCoordinatesPair(saved.plant.lat, saved.plant.lon, 6);

    if (routeAbort) {
      try { routeAbort.abort(); } catch { /* noop */ }
      routeAbort = null;
    }
    const controller = new AbortController();
    routeAbort = controller;
    btnCalcRoute.disabled = true;
    btnCalcRoute.textContent = "⏳ Calculando...";

    const resp = await consultarTrayectoPlanta(
      {
        obraLat: saved.lat,
        obraLon: saved.lon,
        plantaLat: saved.plant.lat,
        plantaLon: saved.plant.lon,
        mixerCapacityM3
      },
      { signal: controller.signal }
    );

    if (routeAbort !== controller) return;
    routeAbort = null;
    btnCalcRoute.disabled = false;
    btnCalcRoute.textContent = "🚚 Calcular Trayecto y A4";

    if (resp.aborted) return;
    if (resp.ok && resp.data) {
      const updated = setPlantRoute(
        {
          ...resp.data,
          warnings: resp.warnings || []
        },
        { source: "suelos" }
      );
      renderRouteSummary(updated?.route || null);
      ensurePlantMarkerAndPolyline(updated);
    } else {
      showInlineMessage(resp.errors?.[0] || "No se pudo calcular el trayecto planta → obra.", "warning");
    }
  }

  function syncUiFromLocation(loc, { moveMap = true } = {}) {
    if (!loc) return;
    const formattedFull = formatCoordinatesPair(loc.lat, loc.lon, 6);
    const formattedShort = formatCoordinatesPair(loc.lat, loc.lon, 4);
    if (document.activeElement !== coordsInput) {
      coordsInput.value = formattedFull;
    }
    if (document.activeElement !== labelInput && loc.label !== undefined) {
      labelInput.value = loc.label || "";
    }
    coordsChip.textContent = loc.label ? `${loc.label} · ${formattedShort}` : formattedShort;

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

    if (moveMap && mapInstance && markerInstance) {
      markerInstance.setLatLng([loc.lat, loc.lon]);
      mapInstance.setView([loc.lat, loc.lon], mapInstance.getZoom());
      ensurePlantMarkerAndPolyline(loc);
    }
  }

  async function runPrediagnosisFor(lat, lon, label = undefined) {
    const saved = setSiteLocation(
      { lat, lon, label: label !== undefined ? label : labelInput.value },
      { source: "suelos" }
    );
    if (!saved) {
      showInlineMessage("Coordenadas inválidas. Usá latitud ∈ [-90, 90] y longitud ∈ [-180, 180].", "error");
      return;
    }
    syncUiFromLocation(saved, { moveMap: true });
    showInlineMessage("");

    if (activeAbort) {
      try {
        activeAbort.abort();
      } catch {
        // Ignorar
      }
      activeAbort = null;
    }

    const controller = new AbortController();
    activeAbort = controller;
    btnRun.disabled = true;
    btnGps.disabled = true;
    clearNode(resultsBox);
    startProgressBar();

    const resp = await consultarPrediagnosticoRegional(
      { lat: saved.lat, lon: saved.lon },
      { signal: controller.signal }
    );

    if (activeAbort !== controller) return;
    activeAbort = null;
    btnRun.disabled = false;
    btnGps.disabled = false;

    if (resp.aborted) {
      cancelProgressBarImmediate();
      return;
    }

    completeProgressBar(() => {
      if (resp.ok && resp.data) {
        if (resp.data.ubicacionDetectada) {
          applyAutoStandardFromDetection(resp.data.ubicacionDetectada);
        }
        renderResults(resp.data, resp.warnings, []);
      } else {
        renderResults(null, resp.warnings, resp.errors);
      }
    });

    // Si ya hay una planta cargada, recalcular automáticamente el trayecto y Etapa A4
    const existingPlant = getPlantLocation();
    if (existingPlant) {
      runRouteCalculation(existingPlant.lat, existingPlant.lon);
    }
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
    if (!mapInstance) {
      if (mapContainer.offsetWidth === 0 && mapContainer.offsetHeight === 0) return;

      const L = window.L;
      mapInstance = L.map(mapContainer).setView([loc.lat, loc.lon], 12);

      const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19
      }).addTo(mapInstance);

      const satLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri",
          maxZoom: 19
        }
      );

      L.control.layers(
        { Callejero: osmLayer, Satelital: satLayer },
        null,
        { position: "topright" }
      ).addTo(mapInstance);

      markerInstance = L.marker([loc.lat, loc.lon], { draggable: true }).addTo(mapInstance);

      markerInstance.on("dragend", () => {
        const pos = markerInstance.getLatLng();
        coordsInput.value = formatCoordinatesPair(pos.lat, pos.lng, 6);
        runPrediagnosisFor(pos.lat, pos.lng);
      });

      mapInstance.on("click", (ev) => {
        const { lat, lng } = ev.latlng;
        if (mapClickMode === "planta") {
          plantCoordsInput.value = formatCoordinatesPair(lat, lng, 6);
          runRouteCalculation(lat, lng);
        } else {
          markerInstance.setLatLng([lat, lng]);
          coordsInput.value = formatCoordinatesPair(lat, lng, 6);
          runPrediagnosisFor(lat, lng);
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
      mapInstance.setView([loc.lat, loc.lon]);
      markerInstance.setLatLng([loc.lat, loc.lon]);
      ensurePlantMarkerAndPolyline(loc);
      setTimeout(() => mapInstance?.invalidateSize(), 120);
    }
  }

  // Events
  btnModeObra.addEventListener("click", () => setMapClickMode("obra"));
  btnModePlanta.addEventListener("click", () => setMapClickMode("planta"));

  btnCalcRoute.addEventListener("click", () => {
    const parsed = parseCoordinatesPair(plantCoordsInput.value);
    if (!parsed) {
      showInlineMessage("Ingresá coordenadas válidas para la planta (ej. -34.5800, -58.4200) o elegí «Clic marca Planta» y hacé clic en el mapa.", "error");
      return;
    }
    runRouteCalculation(parsed.lat, parsed.lon, { labelOverride: plantLabelInput.value });
  });

  btnClearPlant.addEventListener("click", () => {
    const cleared = clearPlantLocation({ source: "suelos" });
    syncUiFromLocation(cleared, { moveMap: true });
    showInlineMessage("Planta de hormigón quitada. Los cálculos de carbono vuelven solo a A1–A3.", "info");
  });

  plantLabelInput.addEventListener("change", () => {
    const p = getPlantLocation();
    if (!p) return;
    setPlantLocation({ lat: p.lat, lon: p.lon, label: plantLabelInput.value }, { source: "suelos" });
  });
  toggleBtn.addEventListener("click", () => {
    isExpanded = !isExpanded;
    bodyEl.style.display = isExpanded ? "block" : "none";
    toggleBtn.textContent = isExpanded ? "Ocultar" : "Mostrar";
    if (isExpanded) {
      setTimeout(() => {
        initMapIfNeeded();
        mapInstance?.invalidateSize();
      }, 120);
    }
  });

  btnRun.addEventListener("click", () => {
    const parsed = parseCoordinatesPair(coordsInput.value);
    if (!parsed) {
      showInlineMessage("Ingresá un par válido de coordenadas (ej. -34.6037, -58.3816).", "error");
      return;
    }
    runPrediagnosisFor(parsed.lat, parsed.lon, labelInput.value);
  });

  coordsInput.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      btnRun.click();
    }
  });

  labelInput.addEventListener("change", () => {
    const current = getSiteLocation();
    const saved = setSiteLocation({ lat: current.lat, lon: current.lon, label: labelInput.value }, { source: "suelos" });
    if (saved) syncUiFromLocation(saved, { moveMap: false });
  });

  btnGps.addEventListener("click", () => {
    if (!navigator.geolocation) {
      showInlineMessage("Tu navegador no soporta geolocalización GPS. Marcá el punto en el mapa.", "warning");
      return;
    }
    showInlineMessage("Obteniendo ubicación GPS...", "info");
    btnGps.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btnGps.disabled = false;
        const { latitude, longitude } = pos.coords;
        coordsInput.value = formatCoordinatesPair(latitude, longitude, 6);
        runPrediagnosisFor(latitude, longitude, labelInput.value);
      },
      (err) => {
        btnGps.disabled = false;
        const msg =
          err?.code === 1
            ? "Permiso de GPS denegado. Podés elegir la ubicación directamente en el mapa."
            : "No se pudo obtener la posición GPS. Elegí la ubicación en el mapa o pegá Lat, Lon.";
        showInlineMessage(msg, "warning");
      },
      { timeout: 12000, enableHighAccuracy: false }
    );
  });

  // Bidirectional sync from Tab 4 (Producción)
  const unsubscribe = subscribeSiteLocation(({ location, source }) => {
    if (source === "suelos") return;
    syncUiFromLocation(location, { moveMap: true });
    if (source === "produccion") {
      showInlineMessage(
        "Ubicación sincronizada desde 4. Producción y Curado. Pulsá «Fijar Ubicación y Consultar Pre-diagnóstico» si querés analizar el perfil regional.",
        "info"
      );
    }
  });

  window.addEventListener("hormigonia:tab-changed", (ev) => {
    if (ev?.detail?.tab === "geotecnia" && isExpanded) {
      setTimeout(() => {
        initMapIfNeeded();
        mapInstance?.invalidateSize();
      }, 150);
    }
  });

  renderIdle();
  renderRouteSummary(initialRoute);
  // Si la pestaña Geotecnia ya está activa y visible, inicializar el mapa ahora (si no, al abrirla)
  if (isExpanded && mapContainer.offsetWidth > 0 && mapContainer.offsetHeight > 0) {
    setTimeout(() => initMapIfNeeded(), 60);
  }

  return {
    getLastResult: () => lastResultData,
    destroy: () => unsubscribe()
  };
}
