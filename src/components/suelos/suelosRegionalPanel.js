/**
 * Contexto compacto de Obra y tarjeta de Pre-diagnóstico Regional de Suelos
 * dentro de la pestaña `Estudio de Suelos`.
 *
 * - `mountSuelosRegionalPanel(container)`: barra compacta de contexto (Proyecto, Obra, Origen).
 * - `mountSuelosPrediagnosticoCard(container)`: tarjeta compacta en 1 clic (`#proyectoRegionalSection`)
 *   con SoilGrids 2.0 + Macrostrat en español, alertas orientativas y aviso obligatorio.
 *
 * Construcción 100% DOM segura (cero innerHTML, cero <input type="number">).
 */

import { getProjectConfig, updateProjectConfig } from "../../lib/projectConfig.js";
import {
  formatCoordinatesPair,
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

export function mountSuelosPrediagnosticoCard(container) {
  if (!container) return null;
  clearNode(container);

  let activeAbort = null;
  let rafId = null;
  let finishTimerId = null;
  let hideTimerId = null;
  let lastResultData = null;
  let currentProgressPct = 0;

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

  container.appendChild(regionalSection);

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

  async function runRegionalPrediagnosis() {
    regionalBody.style.display = "flex";

    const loc = getSiteLocation();
    if (!hasValidSiteCoordinates(loc)) {
      cancelProgressBarImmediate();
      regionalStatusChip.textContent = "Falta ubicación de obra";
      regionalStatusChip.className = "proyecto-status-chip proyecto-chip-warn";
      clearNode(regionalResults);
      const btnGo = el("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "Ir a Proyecto y Obra",
        onClick: goToProyectoObra
      });
      regionalResults.appendChild(
        el("div", { className: "proyecto-inline-msg proyecto-msg-warning" }, [
          el("div", {
            className: "suelos-reg-missing-loc",
            text: "Fijá primero la ubicación de la obra en «Proyecto y Obra» antes de consultar el pre-diagnóstico regional."
          }),
          btnGo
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

  btnRunRegional.addEventListener("click", runRegionalPrediagnosis);
  btnHideRegional.addEventListener("click", () => {
    regionalBody.style.display = "none";
  });

  return {
    getLastResult: () => lastResultData,
    destroy: () => {
      clearProgressTimers();
      try { activeAbort?.abort(); } catch { /* noop */ }
    }
  };
}
