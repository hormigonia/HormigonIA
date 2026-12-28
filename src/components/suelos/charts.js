/**
 * Gráficos interactivos con Chart.js para el Laboratorio de Suelos y exportación offscreen:
 * - Curva de fluidez de Atterberg (marcando N = 25)
 * - Carta de Plasticidad de Casagrande (Línea A, LL = 50 y punto del suelo)
 * - Curva granulométrica semilogarítmica (D10, D30, D60 en rango)
 * - Perfil SPT (N_SPT vs profundidad invertida, "R" graficado como 100)
 * - Curva Proctor (w vs gamma_d marcando gamma_d_max y w_opt)
 */

import { gCm3ToKgM3, gCm3ToKnM3 } from "../../lib/suelosApi.js";
import { clearNode, el } from "./domUtils.js";

const chartInstances = new Map();

function getThemeColors(printMode = false) {
  if (printMode) {
    return {
      text: "#0f172a",
      muted: "#334155",
      grid: "#e2e8f0",
      axis: "#64748b",
      accent: "#059669",
      primary: "#0284c7",
      warn: "#d97706",
      danger: "#dc2626"
    };
  }
  const isLight =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("light-mode");
  return {
    text: isLight ? "#0f172a" : "#e5e7eb",
    muted: isLight ? "#475569" : "#9ca3af",
    grid: isLight ? "rgba(15, 23, 42, 0.1)" : "rgba(255, 255, 255, 0.08)",
    axis: isLight ? "rgba(15, 23, 42, 0.35)" : "rgba(255, 255, 255, 0.25)",
    accent: "#10b981",
    primary: "#38bdf8",
    warn: "#f59e0b",
    danger: "#ef4444"
  };
}

const WHITE_BG_PLUGIN = {
  id: "suelosPrintWhiteBg",
  beforeDraw(chart) {
    const ctx = chart.ctx;
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, chart.width, chart.height);
    ctx.restore();
  }
};

export function destroyChart(key) {
  const prev = chartInstances.get(key);
  if (prev && typeof prev.destroy === "function") {
    prev.destroy();
  }
  chartInstances.delete(key);
}

export function resizeChartsByKeys(keys = []) {
  for (const k of keys) {
    const inst = chartInstances.get(k);
    if (inst && typeof inst.resize === "function") {
      inst.resize();
    }
  }
}

function createChart(key, canvas, config) {
  if (!canvas || typeof window === "undefined" || typeof window.Chart !== "function") {
    return null;
  }
  destroyChart(key);
  if (typeof window.Chart.getChart === "function") {
    const existing = window.Chart.getChart(canvas);
    if (existing && typeof existing.destroy === "function") {
      existing.destroy();
    }
  }
  const inst = new window.Chart(canvas, config);
  chartInstances.set(key, inst);
  return inst;
}

function convertDensity(valGCm3, unitMode) {
  if (!Number.isFinite(Number(valGCm3))) return null;
  if (unitMode === "kg_m3") return gCm3ToKgM3(valGCm3);
  if (unitMode === "kn_m3") return gCm3ToKnM3(valGCm3);
  return Number(valGCm3);
}

function unitLabel(unitMode) {
  if (unitMode === "kg_m3") return "kg/m³";
  if (unitMode === "kn_m3") return "kN/m³";
  return "g/cm³";
}

function applyChartMode(config, printMode) {
  if (!printMode) return config;
  return {
    ...config,
    plugins: [...(config.plugins || []), WHITE_BG_PLUGIN],
    options: {
      ...config.options,
      responsive: false,
      maintainAspectRatio: false,
      animation: false
    }
  };
}

function buildAtterbergFlowConfig(detalleLL, printMode = false) {
  const theme = getThemeColors(printMode);
  const puntos = Array.isArray(detalleLL.puntosEnsayados)
    ? detalleLL.puntosEnsayados.map((p) => ({ x: p.golpes, y: p.humedadPct }))
    : [];
  const curva = Array.isArray(detalleLL.curvaAjuste)
    ? detalleLL.curvaAjuste.map((p) => ({ x: p.golpes, y: p.humedadPct }))
    : [];
  const ll = Number(detalleLL.llPct);
  const yVals = [...puntos.map((p) => p.y), ...curva.map((p) => p.y)].filter(Number.isFinite);
  const yMin = yVals.length ? Math.max(0, Math.floor(Math.min(...yVals) - 5)) : 0;
  const yMax = yVals.length ? Math.ceil(Math.max(...yVals) + 5) : 60;

  return applyChartMode(
    {
      type: "scatter",
      data: {
        datasets: [
          {
            label: "Recta / Curva de Fluidez",
            data: curva,
            showLine: true,
            borderColor: theme.primary,
            borderWidth: 2,
            pointRadius: 0,
            fill: false
          },
          {
            label: "Puntos Ensayados",
            data: puntos,
            backgroundColor: theme.warn,
            borderColor: theme.warn,
            pointRadius: 5,
            showLine: false
          },
          {
            label: `N = 25 golpes (LL = ${Number.isFinite(ll) ? ll.toFixed(2) : "—"}%)`,
            data: Number.isFinite(ll) ? [{ x: 25, y: ll }] : [],
            backgroundColor: theme.accent,
            borderColor: "#ffffff",
            borderWidth: 2,
            pointRadius: 7,
            showLine: false
          },
          {
            label: "Referencia N = 25",
            data: [{ x: 25, y: yMin }, { x: 25, y: yMax }],
            showLine: true,
            borderColor: "rgba(16, 185, 129, 0.55)",
            borderDash: [5, 5],
            borderWidth: 1.5,
            pointRadius: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: "logarithmic",
            min: 10,
            max: 50,
            title: { display: true, text: "Número de Golpes (N) [escala log]", color: theme.muted },
            grid: { color: theme.grid },
            ticks: {
              color: theme.muted,
              callback: (v) => ([10, 15, 20, 25, 30, 40, 50].includes(Number(v)) ? String(v) : "")
            }
          },
          y: {
            min: yMin,
            max: yMax,
            title: { display: true, text: "Humedad w (%)", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          }
        },
        plugins: {
          legend: { labels: { color: theme.text, font: { size: 11 } } }
        }
      }
    },
    printMode
  );
}

function buildCasagrandeConfig(data, printMode = false) {
  const theme = getThemeColors(printMode);
  const ll = Number(data.llPct);
  const ip = Number(data.ipPct);
  const simbolo = data.clasificacionCasagrande?.simbolo || "Suelo";
  const xMax = Math.max(100, Number.isFinite(ll) ? Math.ceil(ll / 10) * 10 + 10 : 100);
  const yMax = Math.max(60, Number.isFinite(ip) ? Math.ceil(ip / 10) * 10 + 10 : 60);

  return applyChartMode(
    {
      type: "scatter",
      data: {
        datasets: [
          {
            label: "Línea A: IP = 0.73(LL - 20)",
            data: [{ x: 20, y: 0 }, { x: xMax, y: 0.73 * (xMax - 20) }],
            showLine: true,
            borderColor: theme.primary,
            borderWidth: 2.5,
            pointRadius: 0
          },
          {
            label: "Vertical LL = 50%",
            data: [{ x: 50, y: 0 }, { x: 50, y: yMax }],
            showLine: true,
            borderColor: theme.warn,
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 0
          },
          {
            label: "Línea U (límite superior ref.)",
            data: [{ x: 8, y: 0 }, { x: 74, y: 0.9 * (74 - 8) }],
            showLine: true,
            borderColor: "rgba(239, 68, 68, 0.55)",
            borderDash: [3, 3],
            borderWidth: 1.5,
            pointRadius: 0
          },
          {
            label: "Franja CL-ML (IP 4–7)",
            data: [
              { x: 4 / 0.73 + 20, y: 4 },
              { x: 0, y: 4 },
              { x: 0, y: 7 },
              { x: 7 / 0.73 + 20, y: 7 }
            ],
            showLine: true,
            borderColor: "rgba(16, 185, 129, 0.45)",
            borderDash: [2, 3],
            borderWidth: 1.2,
            pointRadius: 0
          },
          {
            label: `Muestra (${simbolo}: LL=${Number.isFinite(ll) ? ll.toFixed(1) : "—"}%, IP=${Number.isFinite(ip) ? ip.toFixed(1) : "—"}%)`,
            data: Number.isFinite(ll) && Number.isFinite(ip) ? [{ x: ll, y: ip }] : [],
            backgroundColor: theme.accent,
            borderColor: "#ffffff",
            borderWidth: 2,
            pointRadius: 8,
            showLine: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            min: 0,
            max: xMax,
            title: { display: true, text: "Límite Líquido LL (%)", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          },
          y: {
            min: 0,
            max: yMax,
            title: { display: true, text: "Índice de Plasticidad IP (%)", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          }
        },
        plugins: {
          legend: { labels: { color: theme.text, font: { size: 10.5 } } }
        }
      }
    },
    printMode
  );
}

function buildGranulometriaConfig(data, printMode = false) {
  const theme = getThemeColors(printMode);
  const tabla = Array.isArray(data.tablaTamices) ? data.tablaTamices : [];
  const curva = [...tabla]
    .filter((r) => Number.isFinite(r.aberturaMm) && r.aberturaMm > 0 && Number.isFinite(r.pasantePct))
    .sort((a, b) => a.aberturaMm - b.aberturaMm)
    .map((r) => ({ x: r.aberturaMm, y: r.pasantePct }));

  const destacados = [];
  if (Number.isFinite(data.d10Mm)) destacados.push({ x: data.d10Mm, y: 10, label: `D10=${data.d10Mm} mm` });
  if (Number.isFinite(data.d30Mm)) destacados.push({ x: data.d30Mm, y: 30, label: `D30=${data.d30Mm} mm` });
  if (Number.isFinite(data.d60Mm)) destacados.push({ x: data.d60Mm, y: 60, label: `D60=${data.d60Mm} mm` });

  const datasets = [
    {
      label: `Curva Granulométrica (${data.norma || "ASTM"} - ${data.simbolo || ""})`,
      data: curva,
      showLine: true,
      borderColor: theme.primary,
      backgroundColor: "rgba(56, 189, 248, 0.16)",
      borderWidth: 2.5,
      pointRadius: 4,
      pointBackgroundColor: theme.primary,
      tension: 0.15
    }
  ];

  if (destacados.length > 0) {
    datasets.push({
      label: "Diámetros característicos (D10 / D30 / D60)",
      data: destacados.map((d) => ({ x: d.x, y: d.y })),
      backgroundColor: theme.warn,
      borderColor: "#ffffff",
      borderWidth: 2,
      pointRadius: 7,
      showLine: false
    });
  }

  return applyChartMode(
    {
      type: "scatter",
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            type: "logarithmic",
            title: { display: true, text: "Abertura de Tamiz (mm) [escala log]", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          },
          y: {
            min: 0,
            max: 100,
            title: { display: true, text: "% Que Pasa Acumulado", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          }
        },
        plugins: {
          legend: { labels: { color: theme.text, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const d = destacados[ctx.dataIndex];
                if (ctx.datasetIndex === 1 && d) return d.label;
                return `D = ${ctx.parsed.x} mm | Pasa = ${ctx.parsed.y}%`;
              }
            }
          }
        }
      }
    },
    printMode
  );
}

function buildSptConfig(data, printMode = false) {
  const theme = getThemeColors(printMode);
  const puntos = Array.isArray(data.puntos) ? data.puntos : [];
  const serie = puntos.map((p) => ({ x: p.valorGrafico, y: p.profundidadM }));
  const rechazos = puntos
    .filter((p) => p.esRechazo)
    .map((p) => ({
      x: 100,
      y: p.profundidadM,
      etiqueta: p.resultadoEtiqueta || "R (Rechazo)",
      tramoRechazo: p.tramoRechazo || null
    }));
  const validos = puntos.filter((p) => !p.esRechazo).map((p) => ({ x: p.valorGrafico, y: p.profundidadM }));

  const sptRefusalTextPlugin = {
    id: "sptRefusalTextPlugin",
    afterDatasetsDraw(chart) {
      const idxRechazo = chart.data.datasets.findIndex((ds) => ds && ds.isRefusalDataset);
      if (idxRechazo < 0) return;
      const meta = chart.getDatasetMeta(idxRechazo);
      const rawData = chart.data.datasets[idxRechazo]?.data || [];
      if (!meta || !Array.isArray(meta.data) || meta.data.length === 0) return;
      const ctx = chart.ctx;
      ctx.save();
      ctx.fillStyle = theme.danger;
      ctx.font = "bold 10px Outfit, Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      meta.data.forEach((pt, idx) => {
        if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;
        const tramo = rawData[idx]?.tramoRechazo;
        const shortLabel = tramo ? `R (${tramo} cm)` : "R (Rechazo)";
        ctx.fillText(shortLabel, pt.x - 10, pt.y);
      });
      ctx.restore();
    }
  };

  return applyChartMode(
    {
      type: "scatter",
      data: {
        datasets: [
          {
            label: "Perfil N_SPT en Profundidad",
            data: serie,
            showLine: true,
            borderColor: theme.primary,
            borderWidth: 2,
            pointRadius: 0
          },
          {
            label: "N_SPT válido (N15-30 + N30-45)",
            data: validos,
            backgroundColor: theme.accent,
            borderColor: "#ffffff",
            borderWidth: 1.5,
            pointRadius: 6,
            showLine: false
          },
          {
            label: "R (Rechazo) — graficado en N = 100",
            isRefusalDataset: true,
            data: rechazos,
            backgroundColor: theme.danger,
            borderColor: "#ffffff",
            borderWidth: 2,
            pointStyle: "rectRot",
            pointRadius: 8,
            showLine: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            position: "top",
            min: 0,
            max: 105,
            title: { display: true, text: "Resistencia a Penetración N_SPT (golpes / 30 cm)", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          },
          y: {
            reverse: true,
            min: 0,
            title: { display: true, text: "Profundidad z (m)", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          }
        },
        plugins: {
          legend: { labels: { color: theme.text, font: { size: 11 } } },
          tooltip: {
            callbacks: {
              label(ctx) {
                const dsLabel = ctx.dataset?.label || "";
                const yVal = ctx.parsed?.y;
                const xVal = ctx.parsed?.x;
                if (ctx.dataset?.isRefusalDataset || dsLabel.includes("Rechazo")) {
                  const etiq = ctx.raw?.etiqueta || "R (Rechazo)";
                  return `z = ${yVal} m · ${etiq}`;
                }
                return `z = ${yVal} m · N_SPT = ${xVal}`;
              }
            }
          }
        }
      },
      plugins: [sptRefusalTextPlugin]
    },
    printMode
  );
}

function buildProctorConfig(curvaData, controlObraData = null, unitMode = "g_cm3", printMode = false) {
  const theme = getThemeColors(printMode);
  const unit = unitLabel(unitMode);

  const curva = (curvaData.curvaAjustada || []).map((p) => ({
    x: p.wPct,
    y: convertDensity(p.gammaDGcm3, unitMode)
  }));
  const zav = (curvaData.curvaZav || []).map((p) => ({
    x: p.wPct,
    y: convertDensity(p.gammaDZavGcm3, unitMode)
  }));
  const puntos = (curvaData.puntosEnsayados || []).map((p) => ({
    x: p.humedadPct,
    y: convertDensity(p.gammaDGcm3, unitMode)
  }));
  const optPoint = [
    {
      x: curvaData.wOptPct,
      y: convertDensity(curvaData.gammaDMaxGcm3, unitMode)
    }
  ];

  const datasets = [
    {
      label: "Curva Proctor Ajustada",
      data: curva,
      showLine: true,
      borderColor: theme.accent,
      borderWidth: 2.5,
      pointRadius: 0,
      tension: 0.25
    },
    {
      label: "Puntos Ensayados",
      data: puntos,
      backgroundColor: theme.primary,
      borderColor: theme.primary,
      pointRadius: 5,
      showLine: false
    },
    {
      label: `Óptimo (w_opt=${curvaData.wOptPct}%, γd_max=${optPoint[0].y} ${unit})`,
      data: optPoint,
      backgroundColor: theme.warn,
      borderColor: "#ffffff",
      borderWidth: 2,
      pointRadius: 8,
      showLine: false
    },
    {
      label: "Curva ZAV (Saturación 100%)",
      data: zav,
      showLine: true,
      borderColor: "rgba(239, 68, 68, 0.55)",
      borderDash: [5, 5],
      borderWidth: 1.5,
      pointRadius: 0
    }
  ];

  if (controlObraData && Number.isFinite(controlObraData.humedadObraPct) && Number.isFinite(controlObraData.gammaDObraGcm3)) {
    datasets.push({
      label: `Control en Obra (${controlObraData.dictamen}: GC=${controlObraData.gradoCompactacionPct}%)`,
      data: [
        {
          x: controlObraData.humedadObraPct,
          y: convertDensity(controlObraData.gammaDObraGcm3, unitMode)
        }
      ],
      backgroundColor: controlObraData.aprobado ? "#22c55e" : theme.danger,
      borderColor: "#ffffff",
      borderWidth: 2,
      pointStyle: "triangle",
      pointRadius: 9,
      showLine: false
    });
  }

  return applyChartMode(
    {
      type: "scatter",
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            title: { display: true, text: "Humedad w (%)", color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          },
          y: {
            title: { display: true, text: `Densidad Seca γd (${unit})`, color: theme.muted },
            grid: { color: theme.grid },
            ticks: { color: theme.muted }
          }
        },
        plugins: {
          legend: { labels: { color: theme.text, font: { size: 10.5 } } }
        }
      }
    },
    printMode
  );
}

export function renderAtterbergFlowChart(canvas, detalleLL, key = "atterbergFlow") {
  if (!canvas || !detalleLL) return null;
  return createChart(key, canvas, buildAtterbergFlowConfig(detalleLL, false));
}

export function renderCasagrandeChart(canvas, data, key = "casagrande") {
  if (!canvas || !data) return null;
  return createChart(key, canvas, buildCasagrandeConfig(data, false));
}

export function renderGranulometriaChart(canvas, data, key = "granulometria") {
  if (!canvas || !data) return null;
  return createChart(key, canvas, buildGranulometriaConfig(data, false));
}

export function renderSptChart(canvas, data, key = "spt") {
  if (!canvas || !data) return null;
  return createChart(key, canvas, buildSptConfig(data, false));
}

export function renderProctorChart(canvas, curvaData, controlObraData = null, unitMode = "g_cm3", key = "proctor") {
  if (!canvas || !curvaData) return null;
  return createChart(key, canvas, buildProctorConfig(curvaData, controlObraData, unitMode, false));
}

/**
 * Renderiza un gráfico offscreen con `animation: false` y devuelve PNG Data URL en memoria.
 * Nunca se persiste en localStorage; se destruye inmediatamente tras extraer el PNG.
 */
export function renderChartToDataUrl(chartType, data, extra = null) {
  if (typeof document === "undefined" || typeof window === "undefined" || typeof window.Chart !== "function") {
    return null;
  }

  let config = null;
  if (chartType === "atterbergFlow" && data) {
    config = buildAtterbergFlowConfig(data, true);
  } else if (chartType === "casagrande" && data) {
    config = buildCasagrandeConfig(data, true);
  } else if (chartType === "granulometria" && data && Array.isArray(data.tablaTamices) && data.tablaTamices.length > 0) {
    config = buildGranulometriaConfig(data, true);
  } else if (chartType === "spt" && data && Array.isArray(data.puntos) && data.puntos.length > 0) {
    config = buildSptConfig(data, true);
  } else if (chartType === "proctor" && data) {
    config = buildProctorConfig(data, extra, "g_cm3", true);
  }

  if (!config) return null;

  const canvas = document.createElement("canvas");
  canvas.width = 760;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let inst = null;
  try {
    inst = new window.Chart(ctx, config);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  } finally {
    if (inst && typeof inst.destroy === "function") {
      inst.destroy();
    }
  }
}

/**
 * Regenera los gráficos correspondientes a un registro guardado dentro de un contenedor de detalle.
 */
export function renderDetailChartsForRecord(container, record) {
  clearNode(container);
  if (!container || !record || !record.resultados) return;

  const r = record.resultados;
  const slots = [];

  if (record.tipo_ensayo === "atterberg") {
    if (r.detalleLL) {
      const cv = el("canvas");
      slots.push({ title: "Curva de Fluidez (Límite Líquido N = 25)", cv, draw: () => renderAtterbergFlowChart(cv, r.detalleLL, "detail_flow") });
    }
    const cvCas = el("canvas");
    slots.push({ title: "Carta de Plasticidad de Casagrande", cv: cvCas, draw: () => renderCasagrandeChart(cvCas, r, "detail_casagrande") });
  } else if (record.tipo_ensayo === "granulometria" && Array.isArray(r.tablaTamices) && r.tablaTamices.length > 0) {
    const cv = el("canvas");
    slots.push({ title: "Curva Granulométrica Semilogarítmica", cv, draw: () => renderGranulometriaChart(cv, r, "detail_granulometria") });
  } else if (record.tipo_ensayo === "spt" && Array.isArray(r.puntos) && r.puntos.length > 0) {
    const cv = el("canvas");
    slots.push({ title: "Perfil Geotécnico SPT", cv, draw: () => renderSptChart(cv, r, "detail_spt") });
  } else if (record.tipo_ensayo === "proctor" && r.curva) {
    const cv = el("canvas");
    slots.push({ title: "Curva Proctor (w vs γd)", cv, draw: () => renderProctorChart(cv, r.curva, r.conoArena || r.controlObra || null, "g_cm3", "detail_proctor") });
  }

  if (slots.length === 0) return;

  const grid = el("div", { className: slots.length > 1 ? "suelos-charts-grid" : "" });
  for (const s of slots) {
    grid.appendChild(
      el("div", { className: "geo-card-surface suelos-chart-card", style: { marginTop: "10px" } }, [
        el("h4", { text: s.title }),
        el("div", { className: "suelos-chart-box" }, [s.cv])
      ])
    );
  }
  container.appendChild(grid);
  slots.forEach((s) => s.draw());
}
