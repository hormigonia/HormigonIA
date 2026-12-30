/**
 * Contexto compacto de Obra y tarjeta de Pre-diagnóstico Integral del Terreno
 * dentro de la pestaña `Estudio de Suelos`.
 *
 * - `mountSuelosRegionalPanel(container)`: barra compacta de contexto (Proyecto, Obra, Origen).
 * - `mountSuelosPrediagnosticoCard(container)`: tarjeta compacta en 1 clic (`#proyectoRegionalSection`)
 *   con Topografía/DEM, Hidrografía (1000 m), Climatología 10 años (ERA5-Land), Susceptibilidad
 *   a Napa Freática Somera, Perfil Edáfico SoilGrids 2.0 y Geología Macrostrat en español.
 *
 * Construcción 100% DOM segura (cero innerHTML, cero <input type="number">).
 */

import { getProjectConfig, updateProjectConfig } from "../../lib/projectConfig.js";
import {
  formatSiteDisplaySummary,
  getSiteLocation,
  hasValidSiteCoordinates,
  subscribeSiteLocation
} from "../../lib/siteLocation.js";
import { consultarPrediagnosticoRegional } from "../../lib/suelosApi.js";
import { clearNode, el, formatNum } from "./domUtils.js";

const PROGRESS_DURATION_MS = 20000;
const PROGRESS_MAX_WAIT_PCT = 95;
const DEFAULT_DISCLAIMER =
  "Información regional orientativa (Copernicus DEM 30 m, OSM Overpass, ERA5-Land 10 años, SoilGrids 2.0 y Macrostrat). Útil exclusivamente para planificar la campaña de reconocimiento; NO reemplaza calicatas, sondeos SPT/CPT, freatímetro in situ ni ensayos de laboratorio.";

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

function fmtEs(val, decimals = 1, fallback = "—") {
  const s = formatNum(val, decimals, null);
  if (s === null) return fallback;
  return String(s).replace(".", ",");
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
  const q05 = fmtEs(band.q05, decimals, null);
  const q95 = fmtEs(band.q95, decimals, null);
  if (q05 === null && q95 === null) return "—";
  const suffix = unit ? ` ${unit}` : "";
  return `P05–P95: ${q05 ?? "—"} – ${q95 ?? "—"}${suffix}`;
}

function goToProyectoObra() {
  if (typeof window !== "undefined" && typeof window.switchTab === "function") {
    window.switchTab("proyecto-obra");
  } else {
    document.querySelector('.nav-tab[data-tab="proyecto-obra"]')?.click();
  }
}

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

  btnGoProyecto.addEventListener("click", goToProyectoObra);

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
    const place = String(formatSiteDisplaySummary(loc) || "").trim();
    const isRawCoords = /^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(place);
    const namedPlace = !isRawCoords && place && place !== "Sin definir"
      ? place
      : (loc?.localidadPais || loc?.direccionTexto || loc?.referenciaSitio || loc?.label || "");
    if (namedPlace) {
      locationChip.textContent = `Obra: ${namedPlace}`;
    } else if (hasValidSiteCoordinates(loc)) {
      locationChip.textContent = "Obra: Ubicación fijada en mapa";
    } else {
      locationChip.textContent = "Obra: Sin definir";
    }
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

function renderIntegralCards(data) {
  const cards = [];

  // 1) Topografía, Pendiente y Escurrimiento
  if (data.topografia_ok && data.topografia) {
    const tp = data.topografia;
    const tpiVal = tp.tpiM !== undefined && tp.tpiM !== null
      ? `${tp.tpiM > 0 ? "+" : ""}${fmtEs(tp.tpiM, 2)} m`
      : "—";
    const tone = tp.categoriaTpi === "alta" ? "ok" : tp.categoriaTpi === "baja" ? "warn" : "info";
    cards.push(
      el("div", { className: "suelos-reg-card suelos-integral-card", id: "suelosCardTopografia" }, [
        el("div", { className: "suelos-reg-card-title" }, [
          el("span", { text: "Topografía, Pendiente y Escurrimiento" }),
          buildStatusChip("DEM 30 m", tone)
        ]),
        el("div", { className: "suelos-reg-kv-grid" }, [
          el("span", { className: "suelos-reg-k", text: "Cota del lote" }),
          el("span", { className: "suelos-reg-v", text: `${fmtEs(tp.cotaMsnm, 1)} m s.n.m.` }),
          el("span", { className: "suelos-reg-k", text: "Pendiente media" }),
          el("span", { className: "suelos-reg-v", text: `${fmtEs(tp.pendientePct, 2)} %` }),
          el("span", { className: "suelos-reg-k", text: "Escurrimiento" }),
          el("span", { className: "suelos-reg-v", text: tp.rumboEscurrimiento || "—" }),
          el("span", { className: "suelos-reg-k", text: "TPI (500 m)" }),
          el("span", { className: "suelos-reg-v", text: tpiVal }),
          el("span", { className: "suelos-reg-k", text: "Clasificación" }),
          el("span", { className: "suelos-reg-v", text: tp.clasificacionTpi || "—" })
        ])
      ])
    );
  }

  // 2) Hidrografía Cercana (radio 1000 m)
  if (data.hidrografia_ok && data.hidrografia) {
    const hd = data.hidrografia;
    const elems = Array.isArray(hd.elementos) ? hd.elementos : [];
    const listNode = elems.length > 0
      ? el(
          "ul",
          { className: "suelos-hydro-list" },
          elems.map((item) => {
            const dhTxt = item.deltaHM !== null && item.deltaHM !== undefined
              ? ` · Δh ${item.deltaHM > 0 ? "+" : ""}${fmtEs(item.deltaHM, 1)} m`
              : "";
            return el("li", { className: "suelos-hydro-item" }, [
              el("strong", { text: `${item.tipo}: ${item.nombre}` }),
              el("span", { className: "suelos-hydro-meta", text: ` · ${item.distanciaM} m${dhTxt}` })
            ]);
          })
        )
      : el("p", {
          className: "suelos-reg-desc",
          text: "No se registran ríos, arroyos, canales ni humedales cartografiados en un radio de 1.000 m."
        });

    cards.push(
      el("div", { className: "suelos-reg-card suelos-integral-card", id: "suelosCardHidrografia" }, [
        el("div", { className: "suelos-reg-card-title" }, [
          el("span", { text: "Hidrografía Cercana (radio 1.000 m)" }),
          buildStatusChip(
            elems.length > 0 ? `${elems.length} detectado${elems.length === 1 ? "" : "s"}` : "Sin cursos",
            elems.length > 0 ? "info" : "ok"
          )
        ]),
        listNode
      ])
    );
  }

  // 3) Climatología Real 10 Años (ERA5-Land)
  if (data.climatologia_ok && data.climatologia) {
    const cl = data.climatologia;
    cards.push(
      el("div", { className: "suelos-reg-card suelos-integral-card", id: "suelosCardClimatologia" }, [
        el("div", { className: "suelos-reg-card-title" }, [
          el("span", { text: `Climatología Real (${cl.periodoAnios || 10} años · ERA5-Land)` }),
          buildStatusChip("Histórico", "neutral")
        ]),
        el("div", { className: "suelos-reg-kv-grid" }, [
          el("span", { className: "suelos-reg-k", text: "Lluvia media anual" }),
          el("span", { className: "suelos-reg-v", text: `${fmtEs(cl.lluviaMediaAnualMm, 0)} mm/año` }),
          el("span", { className: "suelos-reg-k", text: "Meses lluviosos / secos" }),
          el("span", { className: "suelos-reg-v", text: `${cl.mesesMasLluviosos || "—"} / ${cl.mesesMasSecos || "—"}` }),
          el("span", { className: "suelos-reg-k", text: "Tormenta máx. 24 h" }),
          el("span", { className: "suelos-reg-v", text: `${fmtEs(cl.tormentaMax24hMm, 1)} mm` }),
          el("span", { className: "suelos-reg-k", text: "Viento predominante" }),
          el("span", { className: "suelos-reg-v", text: `${cl.direccionVientoPredominante || "—"} · Ráfaga máx. ${fmtEs(cl.rafagaMaxKmh, 1)} km/h` }),
          el("span", { className: "suelos-reg-k", text: "Heladas / Calor extremo" }),
          el("span", { className: "suelos-reg-v", text: `${fmtEs(cl.diasHeladaAnual, 1)} d/año (< 0 °C) · ${fmtEs(cl.diasCalorExtremoAnual, 1)} d/año (> 32 °C)` })
        ])
      ])
    );
  }

  // 4) Susceptibilidad a Napa Freática Somera
  if (data.napaFreatica) {
    const nf = data.napaFreatica;
    const tone = nf.nivel === "Alta" ? "warn" : nf.nivel === "Moderada" ? "info" : "ok";
    const factors = Array.isArray(nf.factores) ? nf.factores : [];
    cards.push(
      el("div", { className: "suelos-reg-card suelos-integral-card", id: "suelosCardNapa" }, [
        el("div", { className: "suelos-reg-card-title" }, [
          el("span", { text: "Susceptibilidad a Napa Freática Somera" }),
          buildStatusChip(nf.nivel || "Estimada", tone)
        ]),
        el("p", { className: "suelos-napa-label", text: nf.etiqueta || "—" }),
        factors.length > 0
          ? el("ul", { className: "suelos-status-list" }, factors.map((f) => el("li", { text: String(f) })))
          : null,
        el("p", { className: "suelos-reg-desc suelos-napa-aviso", text: nf.avisoVerificacion || "" })
      ])
    );
  }

  if (cards.length === 0) return null;
  return el("div", { className: "suelos-integral-grid", id: "suelosIntegralCardsGrid" }, cards);
}

export function mountSuelosPrediagnosticoCard(container) {
  if (!container) return null;
  clearNode(container);

  let activeAbort = null;
  let rafId = null;
  let finishTimerId = null;
  let hideTimerId = null;
  let lastResultData = null;
  let lastQueriedKey = null;
  let currentProgressPct = 0;

  const btnRunRegional = el("button", {
    type: "button",
    id: "btnProyectoRunRegional",
    className: "btn btn-secondary btn-xs proyecto-refresh-regional-btn",
    text: "↻ Actualizar pre-diagnóstico"
  });

  const regionalStatusChip = buildStatusChip("Listo para consultar", "neutral", "proyectoRegionalStatus");

  const progressStatusText = el("span", {
    id: "proyectoRegionalProgressText",
    className: "suelos-reg-progress-text",
    text: "Consultando topografía, hidrografía, clima y perfil de suelos..."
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
      text: "Se consultan en paralelo Copernicus DEM, Overpass, ERA5-Land, SoilGrids 2.0 y Macrostrat."
    })
  ]);

  const regionalResults = el("div", {
    id: "proyectoRegionalResults",
    className: "suelos-reg-results"
  });

  const regionalBody = el("div", {
    id: "proyectoRegionalBody",
    className: "proyecto-regional-body",
    style: { display: "flex" }
  }, [
    el("div", { className: "proyecto-regional-body-bar" }, [
      regionalStatusChip
    ]),
    progressWrap,
    regionalResults
  ]);

  const regionalHead = el("div", { className: "proyecto-card-head proyecto-regional-head", id: "proyectoRegionalHead" }, [
    el("div", { className: "proyecto-card-title-group" }, [
      el("h2", { className: "proyecto-card-title", text: "Pre-diagnóstico Integral del Terreno" }),
      el("p", {
        className: "proyecto-card-subtitle",
        text: "Topografía, hidrografía, clima 10 años, napa somera, perfil SoilGrids 2.0 y geología Macrostrat para la ubicación de obra."
      })
    ]),
    el("div", { className: "proyecto-chips-row proyecto-regional-head-actions" }, [
      btnRunRegional
    ])
  ]);

  const regionalSection = el("section", { className: "proyecto-card", id: "proyectoRegionalSection" }, [
    regionalHead,
    regionalBody
  ]);

  container.appendChild(regionalSection);

  function coordCacheKey(loc) {
    if (!hasValidSiteCoordinates(loc)) return null;
    return `${Number(loc.lat).toFixed(3)},${Number(loc.lon).toFixed(3)}`;
  }

  function renderEmptyLocationState() {
    cancelProgressBarImmediate();
    regionalStatusChip.textContent = "Falta ubicación de obra";
    regionalStatusChip.className = "proyecto-status-chip proyecto-chip-warn";
    clearNode(regionalResults);
    const btnGo = el("button", {
      type: "button",
      id: "btnPrediagGoProyecto",
      className: "btn btn-primary btn-xs",
      text: "Fijar ubicación en Proyecto y Obra",
      onClick: goToProyectoObra
    });
    regionalResults.appendChild(
      el("div", { className: "suelos-prediag-empty", id: "suelosPrediagnosticoEmptyState" }, [
        el("strong", { text: "Ubicación de obra no fijada todavía" }),
        el("p", {
          text: "Definí la ubicación en «Proyecto y Obra» y volvé a esta subpestaña para obtener automáticamente topografía, hidrografía, clima de 10 años, susceptibilidad a napa somera, suelos SoilGrids 2.0 y geología Macrostrat."
        }),
        btnGo
      ])
    );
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
    setProgressVisual(2, "Consultando topografía, hidrografía, clima y perfil de suelos...");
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
          ? `Consultando fuentes regionales en paralelo... (${elapsedS} s)`
          : "Consultando topografía, hidrografía, clima y perfil de suelos..."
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
        setProgressVisual(Math.max(currentProgressPct, 100), "Pre-diagnóstico integral completado.");
      });
    } else {
      setProgressVisual(100, "Pre-diagnóstico integral completado.");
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
    setProgressVisual(0, "Consultando topografía, hidrografía, clima y perfil de suelos...");
  }

  function renderRegionalResults(data, warnings = [], errors = []) {
    clearNode(regionalResults);
    if (errors && errors.length > 0 && !data) {
      regionalStatusChip.textContent = "Error de consulta";
      regionalStatusChip.className = "proyecto-status-chip proyecto-chip-warn";
      regionalResults.appendChild(
        el("div", { className: "suelos-status-card suelos-status-error" }, [
          el("strong", { text: "No se pudo consultar el pre-diagnóstico integral:" }),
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
    const anyOk = Boolean(
      data.soilgrids_ok || data.macrostrat_ok || data.topografia_ok || data.hidrografia_ok || data.climatologia_ok
    );
    regionalStatusChip.textContent = anyOk ? "Consulta completada" : "Sin cobertura regional";
    regionalStatusChip.className = `proyecto-status-chip proyecto-chip-${anyOk ? "ok" : "warn"}`;

    regionalResults.appendChild(
      el("div", { className: "suelos-reg-status-row" }, [
        data.topografia_ok !== undefined
          ? buildStatusChip(data.topografia_ok ? "DEM 30 m: OK" : "DEM 30 m: —", data.topografia_ok ? "ok" : "neutral")
          : null,
        data.hidrografia_ok !== undefined
          ? buildStatusChip(data.hidrografia_ok ? "Hidrografía: OK" : "Hidrografía: —", data.hidrografia_ok ? "ok" : "neutral")
          : null,
        data.climatologia_ok !== undefined
          ? buildStatusChip(data.climatologia_ok ? "Clima 10 a: OK" : "Clima 10 a: —", data.climatologia_ok ? "ok" : "neutral")
          : null,
        buildStatusChip(data.soilgrids_ok ? "SoilGrids 2.0: OK" : "SoilGrids 2.0: Sin datos", data.soilgrids_ok ? "ok" : "warn"),
        buildStatusChip(data.macrostrat_ok ? "Macrostrat: OK" : "Macrostrat: Sin datos", data.macrostrat_ok ? "ok" : "warn"),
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

    const integralGrid = renderIntegralCards(data);
    if (integralGrid) {
      regionalResults.appendChild(integralGrid);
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
        { label: "Arena (0–2 m)", val: fmtEs(res.arenaPct, 1), unit: "%", sub: formatUncertaintyBand(band.arenaPct, 1, "%") },
        { label: "Limo (0–2 m)", val: fmtEs(res.limoPct, 1), unit: "%", sub: res.texturaAproximada || "Textura aprox." },
        { label: "Arcilla (0–2 m)", val: fmtEs(res.arcillaPct, 1), unit: "%", sub: formatUncertaintyBand(band.arcillaPct, 1, "%") },
        { label: "Dens. aparente", val: fmtEs(res.densidadAparenteGcm3, 2), unit: "g/cm³", sub: formatUncertaintyBand(band.densidadAparenteGcm3, 2) },
        { label: "pH (H₂O)", val: fmtEs(res.ph, 2), unit: "", sub: formatUncertaintyBand(band.ph, 2) },
        { label: "CEC", val: fmtEs(res.cecCmolKg, 1), unit: "cmol/kg", sub: formatUncertaintyBand(band.cecCmolKg, 1) }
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
          el("td", { text: fmtEs(h.arenaPct, 1) }),
          el("td", { text: fmtEs(h.limoPct, 1) }),
          el("td", { text: fmtEs(h.arcillaPct, 1), title: formatUncertaintyBand(inc.arcillaPct, 1, "%") }),
          el("td", { text: fmtEs(h.densidadAparenteGcm3, 2) }),
          el("td", { text: fmtEs(h.ph, 2), title: formatUncertaintyBand(inc.ph, 2) }),
          el("td", { text: fmtEs(h.cecCmolKg, 1), title: formatUncertaintyBand(inc.cecCmolKg, 1) })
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

  async function runRegionalPrediagnosis({ force = false } = {}) {
    const loc = getSiteLocation();
    if (!hasValidSiteCoordinates(loc)) {
      lastQueriedKey = null;
      renderEmptyLocationState();
      return;
    }
    const key = coordCacheKey(loc);
    if (!force && key && key === lastQueriedKey && lastResultData) {
      return;
    }
    if (!force && activeAbort) {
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
        lastQueriedKey = key;
        if (resp.data.ubicacionDetectada) {
          const det = resp.data.ubicacionDetectada;
          const code = det.normaSugerida;
          const patch = {
            location: {
              country: det.country || "",
              region: [det.region, det.country].filter(Boolean).join(", "),
              countryCode: det.countryCode || "",
              source: "site_location"
            }
          };
          if (code === "AR" || code === "ES" || code === "US") {
            patch.defaultStandard = code;
            patch.resetTabOverrides = true;
          }
          updateProjectConfig(patch);
        }
        renderRegionalResults(resp.data, resp.warnings, []);
      } else {
        renderRegionalResults(null, resp?.warnings || [], resp?.errors || ["Error al consultar el servicio."]);
      }
    });
  }

  function onSubtabActivated() {
    const loc = getSiteLocation();
    if (!hasValidSiteCoordinates(loc)) {
      lastQueriedKey = null;
      renderEmptyLocationState();
      return;
    }
    const key = coordCacheKey(loc);
    if (key !== lastQueriedKey || !lastResultData) {
      runRegionalPrediagnosis({ force: false });
    }
  }

  btnRunRegional.addEventListener("click", () => runRegionalPrediagnosis({ force: true }));

  if (!hasValidSiteCoordinates(getSiteLocation())) {
    renderEmptyLocationState();
  }

  return {
    getLastResult: () => lastResultData,
    onSubtabActivated,
    refresh: () => runRegionalPrediagnosis({ force: true }),
    destroy: () => {
      clearProgressTimers();
      try { activeAbort?.abort(); } catch { /* noop */ }
    }
  };
}
