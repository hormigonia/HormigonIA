/**
 * Reporte Imprimible / PDF de Optimización, Huella de Carbono EPD y Calibración OLS (Pestaña 5).
 * - Trazabilidad completa (35.755 EPD a 28 d, familia y factor IRAM 50000, aviso ML referencial).
 * - Legible en blanco y negro (etiquetas explícitas, escala P20/P50/P80, estilos de línea diferenciados).
 * - Cero innerHTML, cero alert(), cero cálculos en frontend.
 */

import { createPrintLogoSvg } from "../../lib/printManager.js";
import { fetchOptimizacionRecordsAsync, loadLocalOptimizacionStore } from "./optimizacionHistoryStore.js";

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === "object") {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "className") node.className = String(v);
      else if (k === "text") node.textContent = String(v);
      else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
      else node.setAttribute(k, String(v));
    }
  }
  const items = Array.isArray(children) ? children : [children];
  for (const child of items) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      node.appendChild(child);
    }
  }
  return node;
}

function clearNode(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function makeKvTable(rows = []) {
  const tbody = el("tbody");
  rows.forEach(([k, v]) => {
    tbody.appendChild(
      el("tr", {}, [
        el("th", { style: { width: "42%", textAlign: "left" }, text: String(k) }),
        el("td", { text: v === null || v === undefined || v === "" ? "—" : String(v) })
      ])
    );
  });
  return el("table", { className: "soil-report-table" }, [tbody]);
}

function makeDataTable(headers = [], rows = []) {
  const thead = el("thead", {}, el("tr", {}, headers.map((h) => el("th", { text: h }))));
  const tbody = el(
    "tbody",
    {},
    rows.map((cells) => el("tr", {}, cells.map((c) => el("td", { text: c ?? "—" }))))
  );
  return el("table", { className: "soil-report-table" }, [thead, tbody]);
}

const WHITE_BG_PLUGIN = {
  id: "optWhitePrintBg",
  beforeDraw(chart) {
    const ctx = chart.ctx;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, chart.width, chart.height);
    ctx.restore();
  }
};

function renderOffscreenChartDataUrl(chartConfig, width = 620, height = 240) {
  if (typeof window === "undefined" || typeof window.Chart !== "function" || typeof document === "undefined") {
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let chart = null;
  try {
    const safeCfg = {
      ...chartConfig,
      options: {
        ...(chartConfig.options || {}),
        responsive: false,
        animation: false
      },
      plugins: [WHITE_BG_PLUGIN, ...(chartConfig.plugins || [])]
    };
    chart = new window.Chart(ctx, safeCfg);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  } finally {
    if (chart) chart.destroy();
  }
}

async function waitImagesDecoded(container) {
  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (typeof img.decode === "function") {
        return img.decode().catch(() => {});
      }
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    })
  );
}

function buildChartFigure(caption, dataUrl, altText) {
  if (!dataUrl) return null;
  const img = el("img", {
    src: dataUrl,
    alt: altText || caption,
    className: "soil-report-chart-img"
  });
  return el(
    "figure",
    {
      className: "soil-report-figure opt-print-keep-together",
      style: { breakInside: "avoid", pageBreakInside: "avoid" }
    },
    [el("figcaption", { text: caption }), img]
  );
}

export function buildOptimizacionReportNode(snapshot = {}, records = []) {
  const nowStr = new Date().toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const predictBlock = snapshot?.predict || null;
  const paretoBlock = snapshot?.pareto || null;
  const calBlock = snapshot?.calibracion || null;

  const savedPareto = !paretoBlock
    ? records.find((r) => r.tipo_ensayo === "optimizacion_pareto" && r.resultados?.factible)
    : null;
  const savedCal = !calBlock
    ? records.find((r) => r.tipo_ensayo === "calibracion_planta" && r.resultados?.calibrado)
    : null;

  const predData = predictBlock?.data || null;
  const carb = predData?.carbono || null;
  const cem = carb?.cemento || {};
  const bench = carb?.benchmark_epd || {};
  const desg = carb?.desglose || {};
  const sem = carb?.semaforo || {};
  const fisico = predData?.fisico || {};
  const ml = predData?.ml_yeh || {};
  const norm = predData?.normativa || {};

  const proyecto = snapshot?.proyecto || "Obra Personal";

  const tabStdOpt = window.HormigonProjectConfig?.getTabStandard?.("optimizacion") || "AR";
  const normMetaOpt = window.HormigonNormEngine?.getTabMeta?.(tabStdOpt, "optimizacion");

  const root = el("div", { className: "soil-report-root" }, [
    el(
      "header",
      {
        className: "soil-report-header opt-print-keep-together",
        style: { breakInside: "avoid", pageBreakInside: "avoid" }
      },
      [
        el("div", {}, [
          createPrintLogoSvg({ width: 176, height: 42 }),
          el("div", { className: "soil-report-brand", text: "hormigonia.com" }),
          el("h1", { text: "Informe Técnico de Huella de Carbono (EPD), Predicción y Optimización" }),
          el("p", {
            className: "soil-report-sub",
            text: `Obra / Referencia: ${proyecto} · ${normMetaOpt?.badgeLabel || "CIRSOC 200-24 / 201-25 · IRAM"}`
          }),
          el("p", {
            className: "soil-report-sub",
            text: "Referencia de Benchmark: 35.755 EPD de hormigón estructural a 28 días (etapas A1–A3, kg CO₂-eq/m³)."
          })
        ]),
        el("div", { className: "soil-report-header-meta" }, [
          el("div", { text: "hormigonia.com" }),
          el("div", { text: `Fecha: ${nowStr}` }),
          el("div", { text: `Norma activa: ${normMetaOpt?.badgeLabel || norm.norma || snapshot?.formPayload?.norma || "CIRSOC_201"}` }),
          el("div", {
            text: `Cemento IRAM 50000: ${cem.codigo || "—"} (Factor: ${cem.factor_aplicado_kg_co2_por_kg ?? "—"} kg CO₂/kg)`
          })
        ])
      ]
    )
  ]);

  // 1. Sección Huella de Carbono EPD
  const secCarb = el(
    "section",
    {
      className: "soil-report-section opt-print-keep-together",
      style: { breakInside: "avoid", pageBreakInside: "avoid" }
    },
    [el("h2", { className: "soil-report-h2", text: "1. Huella de Carbono (GWP A1–A3) y Trazabilidad IRAM 50000" })]
  );

  if (carb) {
    const diff = Number(bench.diferencia_vs_mediana_pct || 0);
    const diffStr = `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;

    secCarb.appendChild(
      makeKvTable([
        ["Base Comparativa EPD", `35.755 EPD estructurales a 28 d · Clase ${bench.clase || "—"} (N=${bench.n_mezclas ?? "—"} mezclas)`],
        ["Cemento IRAM 50000 Aplicado", `${cem.codigo || "—"} — ${cem.nombre || "—"} (Clínker típico: ${cem.clinker_pct_tipico || "—"})`],
        ["Factor de Emisión Cemento Aplicado", `${cem.factor_aplicado_kg_co2_por_kg ?? "—"} kg CO₂-eq/kg · Origen GWP: ${carb.gwp_origen || "—"}`],
        ["Perfil Acarreo y Planta (A2–A3)", `${carb.perfil_transporte || "medio"} (${desg.a2_a3_transporte_planta ?? "—"} kg CO₂-eq/m³)`],
        ["Desglose A1 por Materiales", `Cemento: ${desg.a1_cemento ?? "—"} kg · Adiciones SCM: ${desg.a1_adiciones ?? "—"} kg · Áridos/Agua/Adit.: ${desg.a1_aridos_agua_aditivos ?? "—"} kg`]
      ])
    );

    secCarb.appendChild(
      el("div", {
        className: "opt-print-bw-verdict",
        text: `Dictamen Ambiental (${bench.clase || "—"}): ${sem.etiqueta || "Evaluado"} · ${diffStr} vs. Mediana P50 (${bench.p50_mediana ?? "—"} kg CO₂-eq/m³) · Intensidad: ${carb.intensidad_kg_co2_por_mpa ?? "—"} kg CO₂/MPa`
      })
    );

    secCarb.appendChild(
      el("div", { className: "opt-print-bw-scale" }, [
        el("div", {}, [
          el("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Bajo Carbono (P20)" }),
          el("strong", { text: `${bench.p20_bajo_carbono ?? "—"} kg CO₂/m³` })
        ]),
        el("div", {}, [
          el("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Mediana Mercado (P50)" }),
          el("strong", { text: `${bench.p50_mediana ?? "—"} kg CO₂/m³` })
        ]),
        el("div", {}, [
          el("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Alto Carbono (P80)" }),
          el("strong", { text: `${bench.p80_alto_carbono ?? "—"} kg CO₂/m³` })
        ]),
        el("div", {}, [
          el("span", { style: { display: "block", fontSize: "0.7rem" }, text: "Mezcla Evaluada (GWP)" }),
          el("strong", { text: `${carb.gwp_kg_co2_m3 ?? "—"} kg CO₂/m³` })
        ])
      ])
    );
  } else {
    secCarb.appendChild(el("p", { className: "soil-report-assay-meta", text: "Sin evaluación de huella de carbono en esta sesión." }));
  }
  root.appendChild(secCarb);

  // 2. Sección Predictor Dual de Resistencia
  const secPred = el(
    "section",
    {
      className: "soil-report-section opt-print-keep-together",
      style: { breakInside: "avoid", pageBreakInside: "avoid" }
    },
    [el("h2", { className: "soil-report-h2", text: "2. Predicción Dual de Resistencia (Abrams Físico / Calibrado vs. ML Yeh UCI)" })]
  );

  if (predData) {
    secPred.appendChild(
      makeKvTable([
        ["Modelo Físico / Calibrado (28 d)", `f'cm = ${fisico.fcm_28d_mpa ?? "—"} MPa · f'c = ${fisico.fc_28d_mpa ?? "—"} MPa (Origen: ${fisico.origen || "—"}, K=${fisico.k_aplicado ?? "—"}, a/lig.=${predData.ratios?.a_ligante ?? "—"})`],
        ["Cumplimiento Normativo", `${norm.cumple_norma ? "CONFORME" : "NO CONFORME"} con ${norm.norma || "CIRSOC_201"} (máx. a/c=${norm.maxWc ?? "—"}, mín. ligante=${norm.minCementKgM3 ?? "—"} kg/m³)`],
        ["Predictor ML Yeh (300 árboles, 1.005 mezclas)", `A ${ml.edad_evaluada_dias ?? 28} d: ${ml.resistencia_edad_mpa ?? "—"} MPa · A 28 d: ${ml.resistencia_28d_mpa ?? "—"} MPa · Dominio UCI: ${ml.en_dominio ? "Dentro de dominio" : "FUERA DE DOMINIO"}`]
      ])
    );

    if (ml.ml_es_referencial || !ml.en_dominio) {
      const reasons = [];
      if (ml.ml_es_referencial) {
        reasons.push("el dataset UCI (Yeh) fue entrenado solo con cemento Portland, escoria y ceniza volante (sin arcilla calcinada LC3 ni humo de sílice)");
      }
      if (!ml.en_dominio) {
        const vars = Array.isArray(ml.variables_fuera_dominio) ? ml.variables_fuera_dominio.join(", ") : "rango superado";
        reasons.push(`variables fuera de rango experimental UCI (${vars})`);
      }
      secPred.appendChild(
        el("div", {
          className: "opt-print-bw-referencial",
          text: `LEYENDA DE TRAZABILIDAD ML: Estimación ML Yeh SOLO REFERENCIAL (${reasons.join("; ")}). Para diseño estructural adopte la curva física de Abrams o su calibración local OLS de planta.`
        })
      );
    }

    if (Array.isArray(predData.curva_edades) && predData.curva_edades.length > 0) {
      const ageUrl = renderOffscreenChartDataUrl({
        type: "line",
        data: {
          labels: predData.curva_edades.map((p) => `${p.edad_dias}d`),
          datasets: [
            {
              label: "Curva Física / Calibrada (Sólida)",
              data: predData.curva_edades.map((p) => p.fisico_mpa),
              borderColor: "#0f172a",
              backgroundColor: "#0f172a",
              borderWidth: 2.5,
              pointStyle: "circle",
              pointRadius: 4,
              tension: 0.2
            },
            {
              label: "ML Yeh UCI (Discontinua)",
              data: predData.curva_edades.map((p) => p.ml_yeh_mpa),
              borderColor: "#475569",
              backgroundColor: "#ffffff",
              borderWidth: 2,
              borderDash: [6, 4],
              pointStyle: "rect",
              pointRadius: 4,
              tension: 0.2
            }
          ]
        },
        options: {
          scales: {
            y: { title: { display: true, text: "Resistencia (MPa)", color: "#0f172a" }, ticks: { color: "#0f172a" } },
            x: { ticks: { color: "#0f172a" } }
          },
          plugins: { legend: { labels: { color: "#0f172a" } } }
        }
      });
      const figAge = buildChartFigure("Evolución de Resistencia por Edad (3–90 días)", ageUrl, "Gráfico de evolución por edad");
      if (figAge) secPred.appendChild(figAge);
    }

    if (Array.isArray(predData.sensibilidad_local_mpa) && predData.sensibilidad_local_mpa.length > 0) {
      const sensUrl = renderOffscreenChartDataUrl({
        type: "bar",
        data: {
          labels: predData.sensibilidad_local_mpa.map((s) => s.variable),
          datasets: [
            {
              label: "Δ MPa",
              data: predData.sensibilidad_local_mpa.map((s) => s.delta_mpa),
              backgroundColor: predData.sensibilidad_local_mpa.map((s) => (s.delta_mpa >= 0 ? "#1e293b" : "#94a3b8")),
              borderColor: "#0f172a",
              borderWidth: 1.5
            }
          ]
        },
        options: {
          indexAxis: "y",
          plugins: { legend: { display: false } },
          scales: {
            x: { title: { display: true, text: "Variación Δ MPa", color: "#0f172a" }, ticks: { color: "#0f172a" } },
            y: { ticks: { color: "#0f172a" } }
          }
        }
      });
      const figSens = buildChartFigure("Análisis de Sensibilidad Local (Δ MPa ante perturbación unitaria)", sensUrl, "Gráfico de sensibilidad local");
      if (figSens) secPred.appendChild(figSens);
    }
  } else {
    secPred.appendChild(el("p", { className: "soil-report-assay-meta", text: "Sin corrida predictiva disponible en la sesión." }));
  }
  root.appendChild(secPred);

  // 3. Sección Optimización Multiobjetivo Pareto + TOPSIS (si existe)
  const activePareto = paretoBlock?.data || savedPareto?.resultados || null;
  if (activePareto && activePareto.factible && Array.isArray(activePareto.topsis_ranking) && activePareto.topsis_ranking.length > 0) {
    const secPareto = el(
      "section",
      {
        className: "soil-report-section opt-print-keep-together",
        style: { breakInside: "avoid", pageBreakInside: "avoid" }
      },
      [el("h2", { className: "soil-report-h2", text: `3. Optimización Multiobjetivo Pareto (${activePareto.norma || "CIRSOC_201"}) y Ranking TOPSIS` })]
    );

    const rows = activePareto.topsis_ranking.slice(0, 6).map((c) => [
      c.estrategia,
      `${Math.round(c.ligante_total_kg)} kg (${Math.round(c.cemento_kg)} cto + ${Math.round(c.escoria_kg)} esc + ${Math.round(c.ceniza_kg)} cen)`,
      Number(c.wc).toFixed(2),
      `${Number(c.fcm_28d_mpa).toFixed(1)} MPa`,
      `${Number(c.gwp_kg_co2_m3).toFixed(1)} kg CO₂`,
      `$${Math.round(c.costo_m3).toLocaleString("es-AR")}`,
      `${Math.round(Number(c.topsis_score) * 100)}%`
    ]);
    secPareto.appendChild(
      makeDataTable(["Estrategia", "Composición Ligante", "a/c", "f'cm 28d", "GWP A1–A3", "Costo/m³", "TOPSIS"], rows)
    );

    if (Array.isArray(activePareto.pareto_front) && activePareto.pareto_front.length > 0) {
      const paretoUrl = renderOffscreenChartDataUrl({
        type: "scatter",
        data: {
          datasets: [
            {
              label: "Frente Real Pareto",
              data: activePareto.pareto_front.map((p) => ({ x: p.costo_m3, y: p.gwp_kg_co2_m3 })),
              backgroundColor: "#cbd5e1",
              borderColor: "#0f172a",
              borderWidth: 1.2,
              pointRadius: 5
            },
            {
              label: "Top 3 TOPSIS",
              data: activePareto.topsis_ranking.slice(0, 3).map((p) => ({ x: p.costo_m3, y: p.gwp_kg_co2_m3 })),
              backgroundColor: "#0f172a",
              borderColor: "#0f172a",
              pointStyle: "triangle",
              pointRadius: 8
            }
          ]
        },
        options: {
          scales: {
            x: { title: { display: true, text: "Costo ($/m³)", color: "#0f172a" }, ticks: { color: "#0f172a" } },
            y: { title: { display: true, text: "GWP (kg CO₂-eq/m³)", color: "#0f172a" }, ticks: { color: "#0f172a" } }
          },
          plugins: { legend: { labels: { color: "#0f172a" } } }
        }
      });
      const figPar = buildChartFigure("Frente Real de Soluciones No-Dominadas (Costo vs. GWP)", paretoUrl, "Gráfico Pareto Costo vs CO2");
      if (figPar) secPareto.appendChild(figPar);
    }
    root.appendChild(secPareto);
  }

  // 4. Sección Calibración OLS de Planta (si existe)
  const activeCal = (calBlock?.data?.calibrado ? calBlock.data : null) || savedCal?.resultados || null;
  if (activeCal && activeCal.calibrado) {
    const secCal = el(
      "section",
      {
        className: "soil-report-section opt-print-keep-together",
        style: { breakInside: "avoid", pageBreakInside: "avoid" }
      },
      [el("h2", { className: "soil-report-h2", text: "4. Calibración Estadística OLS de Planta y Validación LOO-CV" })]
    );

    secCal.appendChild(
      makeKvTable([
        ["Muestras / Variabilidad a/c", `N = ${activeCal.n_muestras} roturas (${activeCal.n_wc_distintos} relaciones a/c entre ${activeCal.wc_min} y ${activeCal.wc_max})`],
        ["Parámetros Calibrados Abrams", `K_obra = ${activeCal.k_obra} · b_obra = ${activeCal.b_obra} · S_planta = ${activeCal.s_planta} MPa`],
        ["Bondad de Ajuste", `RMSE = ${activeCal.rmse_mpa} MPa · MAE = ${activeCal.mae_mpa} MPa · R² = ${activeCal.r2}`],
        ["Validación Cruzada LOO-CV", activeCal.loo_cv ? `RMSE LOO = ${activeCal.loo_cv.rmse_mpa} MPa · MAE LOO = ${activeCal.loo_cv.mae_mpa} MPa (N=${activeCal.loo_cv.n_evaluados})` : "No disponible"]
      ])
    );

    if (Array.isArray(activeCal.curva_ajustada) && activeCal.curva_ajustada.length > 0) {
      const calUrl = renderOffscreenChartDataUrl({
        type: "scatter",
        data: {
          datasets: [
            {
              label: "Roturas observadas (MPa)",
              data: (activeCal.residuos || []).map((r) => ({ x: r.wc, y: r.fcm_observada_mpa })),
              backgroundColor: "#ffffff",
              borderColor: "#0f172a",
              borderWidth: 2,
              pointRadius: 5
            },
            {
              label: "Curva OLS calibrada",
              type: "line",
              data: activeCal.curva_ajustada.map((c) => ({ x: c.wc, y: c.fcm_mpa })),
              borderColor: "#0f172a",
              borderWidth: 2.5,
              tension: 0.25,
              pointRadius: 0
            }
          ]
        },
        options: {
          scales: {
            x: { title: { display: true, text: "Relación a/c", color: "#0f172a" }, ticks: { color: "#0f172a" } },
            y: { title: { display: true, text: "f'cm 28 d (MPa)", color: "#0f172a" }, ticks: { color: "#0f172a" } }
          },
          plugins: { legend: { labels: { color: "#0f172a" } } }
        }
      });
      const figCal = buildChartFigure("Curva Calibrada de Abrams vs. Roturas de Planta", calUrl, "Gráfico calibración OLS");
      if (figCal) secCal.appendChild(figCal);
    }
    root.appendChild(secCal);
  }

  root.appendChild(
    el("footer", { className: "print-validation-disclaimer" }, [
      el("strong", { text: "Aviso técnico y validación obligatoria: " }),
      "HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra."
    ])
  );

  return root;
}

export async function printOptimizacionReport() {
  const printArea = document.getElementById("printCalcMemory");
  if (!printArea) return false;

  if (window.OptimizacionPanel && !window.OptimizacionPanel.getSessionSnapshot?.()?.predict) {
    await window.OptimizacionPanel.runPredictAndCarbon();
  }

  const snapshot = window.OptimizacionPanel?.getSessionSnapshot?.() || {};
  let records = loadLocalOptimizacionStore().records || [];
  try {
    const fetched = await fetchOptimizacionRecordsAsync();
    if (Array.isArray(fetched?.records) && fetched.records.length > 0) {
      records = fetched.records;
    }
  } catch {
    // Fallback a almacenamiento local
  }

  const reportNode = buildOptimizacionReportNode(snapshot, records);
  clearNode(printArea);
  printArea.appendChild(reportNode);

  await waitImagesDecoded(printArea);

  window.__printingGeotechReport = true;
  document.body.classList.add("printing-dedicated-report");
  const clearFlag = () => {
    window.__printingGeotechReport = false;
    document.body.classList.remove("printing-dedicated-report");
  };
  window.addEventListener("afterprint", clearFlag, { once: true });
  setTimeout(clearFlag, 2500);

  window.print();
  return true;
}

function setupOptimizacionReportButton() {
  const btn = document.getElementById("btnPrintOptimizacionReport");
  if (btn && !btn.dataset.reportBound) {
    btn.dataset.reportBound = "1";
    btn.addEventListener("click", () => {
      printOptimizacionReport();
    });
  }
}

if (typeof window !== "undefined") {
  window.printOptimizacionReport = printOptimizacionReport;
  window.buildOptimizacionReportNode = buildOptimizacionReportNode;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", setupOptimizacionReportButton);
    } else {
      setupOptimizacionReportButton();
    }
  }
}
