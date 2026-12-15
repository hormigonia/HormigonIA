/**
 * Gráficos interactivos con Chart.js para el Laboratorio de Suelos:
 * - Curva de fluidez de Atterberg (marcando N = 25)
 * - Carta de Plasticidad de Casagrande (Línea A, LL = 50 y punto del suelo)
 * - Curva granulométrica semilogarítmica (D10, D30, D60 en rango)
 * - Perfil SPT (N_SPT vs profundidad invertida, "R" graficado como 100)
 * - Curva Proctor (w vs gamma_d marcando gamma_d_max y w_opt)
 */

import { gCm3ToKgM3, gCm3ToKnM3 } from "../../lib/suelosApi.js";

const chartInstances = new Map();

function getThemeColors() {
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
  const inst = new window.Chart(canvas, config);
  chartInstances.set(key, inst);
  return inst;
}

/**
 * 1A. Curva de fluidez de Límite Líquido marcando N = 25 golpes.
 */
export function renderAtterbergFlowChart(canvas, detalleLL) {
  if (!canvas || !detalleLL) return null;
  const theme = getThemeColors();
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

  return createChart("atterbergFlow", canvas, {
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
  });
}

/**
 * 1B. Carta de Plasticidad de Casagrande: Línea A + vertical LL = 50 + punto del suelo.
 */
export function renderCasagrandeChart(canvas, data) {
  if (!canvas || !data) return null;
  const theme = getThemeColors();
  const ll = Number(data.llPct);
  const ip = Number(data.ipPct);
  const simbolo = data.clasificacionCasagrande?.simbolo || "Suelo";

  const xMax = Math.max(100, Number.isFinite(ll) ? Math.ceil(ll / 10) * 10 + 10 : 100);
  const yMax = Math.max(60, Number.isFinite(ip) ? Math.ceil(ip / 10) * 10 + 10 : 60);

  return createChart("casagrande", canvas, {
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
          borderColor: "rgba(16, 185, 129, 0.4)",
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
  });
}

/**
 * 2. Curva granulométrica semilogarítmica marcando D10, D30 y D60 en rango.
 */
export function renderGranulometriaChart(canvas, data) {
  if (!canvas || !data) return null;
  const theme = getThemeColors();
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

  return createChart("granulometria", canvas, {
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
  });
}

/**
 * 3. Perfil geotécnico SPT: Eje X = N_SPT (Rechazo "R" = 100), Eje Y invertido = Profundidad z (m).
 */
export function renderSptChart(canvas, data) {
  if (!canvas || !data) return null;
  const theme = getThemeColors();
  const puntos = Array.isArray(data.puntos) ? data.puntos : [];

  const serie = puntos.map((p) => ({ x: p.valorGrafico, y: p.profundidadM }));
  const rechazos = puntos.filter((p) => p.esRechazo).map((p) => ({ x: 100, y: p.profundidadM }));
  const validos = puntos.filter((p) => !p.esRechazo).map((p) => ({ x: p.valorGrafico, y: p.profundidadM }));

  return createChart("spt", canvas, {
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
          label: 'Rechazo "R" (graficado como 100)',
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
        legend: { labels: { color: theme.text, font: { size: 11 } } }
      }
    }
  });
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

/**
 * 4. Curva Proctor (w vs gamma_d) marcando gamma_d_max, w_opt y control en obra.
 */
export function renderProctorChart(canvas, curvaData, controlObraData = null, unitMode = "g_cm3") {
  if (!canvas || !curvaData) return null;
  const theme = getThemeColors();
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

  return createChart("proctor", canvas, {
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
  });
}
