/**
 * Gráficos interactivos con Chart.js y helpers puros de granulometría para 2. Laboratorio de Áridos:
 * - Curva Pasante Acumulada (%) en escala semilogarítmica + huso granulométrico para Arena (6% / 10% / 16%)
 * - Badges seguros (textContent) para tipo de curva (Continua, Discontinua, Unimodular), fracción d/D y cumplimiento de huso
 * - Gráfico del Mezclador Fuller (curvas individuales + Parábola ideal de Fuller + Curva de Mezcla resultante)
 *
 * Seguridad: Cero uso de innerHTML/outerHTML/insertAdjacentHTML. Solo el() y textContent.
 */

const chartInstances = new Map();

export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null) continue;
    if (k === "text") {
      node.textContent = String(v);
    } else if (k === "className") {
      node.className = String(v);
    } else if (k === "style" && typeof v === "object") {
      Object.assign(node.style, v);
    } else if (k === "dataset" && typeof v === "object") {
      for (const [dk, dv] of Object.entries(v)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k in node && k !== "list" && k !== "type") {
      node[k] = v;
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const childList = Array.isArray(children) ? children : [children];
  for (const child of childList) {
    if (child === undefined || child === null || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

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
    danger: "#ef4444",
    purple: "#a855f7",
    pink: "#ec4899"
  };
}

export function destroyAridosChart(key) {
  const prev = chartInstances.get(key);
  if (prev && typeof prev.destroy === "function") {
    prev.destroy();
  }
  chartInstances.delete(key);
}

export function resizeAridosCharts() {
  for (const inst of chartInstances.values()) {
    if (inst && typeof inst.resize === "function") {
      inst.resize();
    }
  }
}

function createChart(key, canvas, config) {
  if (!canvas || typeof window === "undefined" || typeof window.Chart !== "function") {
    return null;
  }
  destroyAridosChart(key);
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

export function resolveArenaFinosCeilingPct(origenKey = "", finosType = "rodado") {
  const origin = String(origenKey || "").trim().toLowerCase();
  const fType = String(finosType || "").trim().toLowerCase();
  if (origin === "triturado_calizo") return 16;
  if (origin.startsWith("triturado")) return fType === "machaqueo" ? 16 : 10;
  if (origin.startsWith("rodado")) return fType === "machaqueo" ? 16 : 6;
  return fType === "machaqueo" ? 16 : 6;
}

export function buildArenaHusoBands(norma = "ASTM", finosCeilingPct = 6) {
  const stdUpper = String(norma || "ASTM").trim().toUpperCase();
  const isEuro = stdUpper === "UNE" || stdUpper === "ISO";
  const ceiling = Number.isFinite(Number(finosCeilingPct)) ? Number(finosCeilingPct) : 6;

  if (isEuro) {
    return [
      { aberturaMm: 0.063, minPct: 0, maxPct: ceiling },
      { aberturaMm: 0.125, minPct: 2, maxPct: 15 },
      { aberturaMm: 0.25, minPct: 10, maxPct: 35 },
      { aberturaMm: 0.5, minPct: 25, maxPct: 60 },
      { aberturaMm: 1.0, minPct: 45, maxPct: 80 },
      { aberturaMm: 2.0, minPct: 65, maxPct: 95 },
      { aberturaMm: 4.0, minPct: 85, maxPct: 100 }
    ];
  }
  return [
    { aberturaMm: 0.075, minPct: 0, maxPct: ceiling },
    { aberturaMm: 0.15, minPct: 2, maxPct: 15 },
    { aberturaMm: 0.3, minPct: 10, maxPct: 35 },
    { aberturaMm: 0.6, minPct: 25, maxPct: 60 },
    { aberturaMm: 1.18, minPct: 45, maxPct: 85 },
    { aberturaMm: 2.36, minPct: 70, maxPct: 97 },
    { aberturaMm: 4.75, minPct: 90, maxPct: 100 },
    { aberturaMm: 9.5, minPct: 100, maxPct: 100 }
  ];
}

function interpolatePassingFromRows(positiveRowsDesc, targetMm) {
  if (!Array.isArray(positiveRowsDesc) || positiveRowsDesc.length === 0) return null;
  for (const row of positiveRowsDesc) {
    if (Math.abs(row.aberturaMm - targetMm) <= Math.max(0.005, targetMm * 0.06)) {
      return Number(row.pasanteAcumuladoPct);
    }
  }
  for (let i = 0; i < positiveRowsDesc.length - 1; i += 1) {
    const hi = positiveRowsDesc[i];
    const lo = positiveRowsDesc[i + 1];
    if (lo.aberturaMm <= targetMm && targetMm <= hi.aberturaMm) {
      const span = hi.aberturaMm - lo.aberturaMm;
      if (span <= 0) return Number(lo.pasanteAcumuladoPct);
      const t = (targetMm - lo.aberturaMm) / span;
      return Number(lo.pasanteAcumuladoPct) + t * (Number(hi.pasanteAcumuladoPct) - Number(lo.pasanteAcumuladoPct));
    }
  }
  if (targetMm > positiveRowsDesc[0].aberturaMm) return 100.0;
  if (targetMm < positiveRowsDesc[positiveRowsDesc.length - 1].aberturaMm) {
    return Number(positiveRowsDesc[positiveRowsDesc.length - 1].pasanteAcumuladoPct);
  }
  return null;
}

export function computeLocalGranulometryMeta(snapshot = {}) {
  const tabla = Array.isArray(snapshot.tabla) ? snapshot.tabla : [];
  const tipoArido = String(snapshot.tipoArido || "arena").trim().toLowerCase();
  const norma = String(snapshot.norma || "ASTM").trim().toUpperCase();
  const isEuro = norma === "UNE" || norma === "ISO";
  const positiveRows = tabla
    .filter((r) => Number(r?.aberturaMm) > 0)
    .map((r) => ({
      aberturaMm: Number(r.aberturaMm),
      tamiz: String(r.tamiz || `${r.aberturaMm} mm`),
      retenidoParcialPct: Number(r.retenidoParcialPct) || 0,
      retenidoAcumuladoPct: Number(r.retenidoAcumuladoPct) || 0,
      pasanteAcumuladoPct: Number(r.pasanteAcumuladoPct) || 0
    }))
    .sort((a, b) => b.aberturaMm - a.aberturaMm);

  const muestraTotalG = Number(snapshot.muestraTotalG) || 0;
  if (muestraTotalG <= 0 || positiveRows.length === 0) {
    return {
      ensayado: false,
      dMinMm: null,
      dMaxMm: null,
      fraccion: null,
      tipoCurva: "sin_datos",
      pasanteFinosPct: null,
      finosCeilingPct: null,
      husoBands: null,
      fueraDeBandaCount: 0
    };
  }

  let dMaxMm = null;
  for (let i = positiveRows.length - 1; i >= 0; i -= 1) {
    if (positiveRows[i].retenidoAcumuladoPct < 15.0) {
      dMaxMm = positiveRows[i].aberturaMm;
      break;
    }
  }
  if (dMaxMm === null) {
    dMaxMm = positiveRows[0].aberturaMm;
  }

  let dMinMm = 0;
  for (const row of positiveRows) {
    if (row.retenidoAcumuladoPct >= 85.0) {
      dMinMm = row.aberturaMm;
      break;
    }
  }
  const fraccion = `${Number(dMinMm)}/${Number(dMaxMm)} mm`;

  const partVals = positiveRows.map((r) => r.retenidoParcialPct);
  const sortedParts = [...partVals].sort((a, b) => b - a);
  let tipoCurva = "continua";
  const restSum = sortedParts.slice(2).reduce((acc, v) => acc + v, 0);
  if (
    sortedParts.length > 0 &&
    (sortedParts[0] >= 70.0 || (sortedParts.length >= 2 && sortedParts[0] + sortedParts[1] >= 85.0 && restSum < 5.0))
  ) {
    tipoCurva = "unimodular";
  } else {
    for (let i = 1; i < partVals.length - 1; i += 1) {
      const maxLeft = Math.max(...partVals.slice(0, i));
      const maxRight = Math.max(...partVals.slice(i + 1));
      if (partVals[i] < 2.0 && maxLeft >= 5.0 && maxRight >= 5.0) {
        tipoCurva = "discontinua";
        break;
      }
    }
  }

  const tamizFinos = isEuro ? 0.063 : 0.075;
  const pasanteFinosPct = interpolatePassingFromRows(positiveRows, tamizFinos);

  let finosCeilingPct = null;
  let husoBands = null;
  let fueraDeBandaCount = 0;
  if (tipoArido === "arena") {
    finosCeilingPct = resolveArenaFinosCeilingPct(snapshot.aathType, snapshot.finosType);
    husoBands = buildArenaHusoBands(norma, finosCeilingPct);
    for (const band of husoBands) {
      const passing = interpolatePassingFromRows(positiveRows, band.aberturaMm);
      if (passing !== null && (passing < band.minPct - 0.05 || passing > band.maxPct + 0.05)) {
        fueraDeBandaCount += 1;
      }
    }
  }

  return {
    ensayado: true,
    dMinMm,
    dMaxMm,
    fraccion,
    tipoCurva,
    pasanteFinosPct,
    finosCeilingPct,
    husoBands,
    fueraDeBandaCount
  };
}

function makeBadgeStyle(kind) {
  const styles = {
    success: {
      background: "rgba(16, 185, 129, 0.14)",
      color: "#10b981",
      border: "1px solid rgba(16, 185, 129, 0.35)"
    },
    warn: {
      background: "rgba(245, 158, 11, 0.14)",
      color: "#f59e0b",
      border: "1px solid rgba(245, 158, 11, 0.35)"
    },
    danger: {
      background: "rgba(239, 68, 68, 0.14)",
      color: "#ef4444",
      border: "1px solid rgba(239, 68, 68, 0.35)"
    },
    info: {
      background: "rgba(56, 189, 248, 0.12)",
      color: "#38bdf8",
      border: "1px solid rgba(56, 189, 248, 0.35)"
    },
    muted: {
      background: "rgba(148, 163, 184, 0.12)",
      color: "var(--text-muted)",
      border: "1px solid var(--border-color)"
    }
  };
  return {
    padding: "4px 10px",
    borderRadius: "999px",
    fontSize: "0.75rem",
    fontWeight: "600",
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    ...(styles[kind] || styles.muted)
  };
}

export function renderGranulometryBadges(container, meta) {
  if (!container) return;
  clearNode(container);

  if (!meta || !meta.ensayado) {
    container.appendChild(
      el("span", {
        style: makeBadgeStyle("muted"),
        text: "Cargá pesos retenidos en la tabla para graficar la curva granulométrica"
      })
    );
    return;
  }

  const curveLabels = {
    continua: { text: "Curva: Continua", kind: "success" },
    discontinua: { text: "Curva: Discontinua (riesgo segregación)", kind: "warn" },
    unimodular: { text: "Curva: Unimodular (alta demanda de pasta)", kind: "warn" }
  };
  const curveCfg = curveLabels[meta.tipoCurva] || { text: `Curva: ${meta.tipoCurva}`, kind: "info" };
  container.appendChild(el("span", { style: makeBadgeStyle(curveCfg.kind), text: curveCfg.text }));

  if (meta.fraccion) {
    container.appendChild(
      el("span", {
        style: makeBadgeStyle("info"),
        text: `Fracción d/D: ${meta.fraccion}`
      })
    );
  }

  if (meta.husoBands && meta.finosCeilingPct !== null) {
    const okHuso = meta.fueraDeBandaCount === 0;
    container.appendChild(
      el("span", {
        style: makeBadgeStyle(okHuso ? "success" : "warn"),
        text: okHuso
          ? `Huso Arena (Finos ≤ ${meta.finosCeilingPct}%): Dentro de huso`
          : `Huso Arena (Finos ≤ ${meta.finosCeilingPct}%): ${meta.fueraDeBandaCount} tamiz(es) fuera`
      })
    );
  }
}

function buildGranulometryChartConfig(snapshot, meta) {
  const theme = getThemeColors();
  const tabla = Array.isArray(snapshot?.tabla) ? snapshot.tabla : [];
  const curvePts = tabla
    .filter((r) => Number(r?.aberturaMm) > 0)
    .map((r) => ({ x: Number(r.aberturaMm), y: Number(r.pasanteAcumuladoPct) || 0 }))
    .sort((a, b) => a.x - b.x);

  const datasets = [];
  if (meta?.husoBands && meta.husoBands.length > 0) {
    datasets.push({
      label: "Huso Límite Inferior",
      data: meta.husoBands.map((b) => ({ x: b.aberturaMm, y: b.minPct })),
      showLine: true,
      borderColor: "rgba(16, 185, 129, 0.6)",
      borderDash: [5, 4],
      borderWidth: 1.5,
      pointRadius: 2,
      fill: false,
      tension: 0.1
    });
    datasets.push({
      label: `Huso Límite Superior (Finos ≤ ${meta.finosCeilingPct}%)`,
      data: meta.husoBands.map((b) => ({ x: b.aberturaMm, y: b.maxPct })),
      showLine: true,
      borderColor: "rgba(16, 185, 129, 0.6)",
      backgroundColor: "rgba(16, 185, 129, 0.12)",
      borderDash: [5, 4],
      borderWidth: 1.5,
      pointRadius: 2,
      fill: "-1",
      tension: 0.1
    });
  }

  datasets.push({
    label: `Curva Pasante Acumulada (${snapshot?.tipoArido || "árido"})`,
    data: meta?.ensayado ? curvePts : [],
    showLine: true,
    borderColor: theme.primary,
    backgroundColor: "rgba(56, 189, 248, 0.25)",
    borderWidth: 2.8,
    pointRadius: 4,
    pointHoverRadius: 6,
    fill: false,
    tension: 0.15
  });

  const allXs = datasets.flatMap((d) => d.data.map((p) => p.x)).filter((v) => Number.isFinite(v) && v > 0);
  const xMin = allXs.length ? Math.max(0.04, Math.min(...allXs) * 0.8) : 0.05;
  const xMax = allXs.length ? Math.max(...allXs) * 1.15 : 80;

  return {
    type: "scatter",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: theme.text, boxWidth: 14, font: { size: 11 } }
        },
        tooltip: {
          callbacks: {
            label(ctx) {
              const p = ctx.raw || {};
              return `${ctx.dataset.label}: ${Number(p.y).toFixed(1)}% (tamiz ${Number(p.x)} mm)`;
            }
          }
        }
      },
      scales: {
        x: {
          type: "logarithmic",
          min: xMin,
          max: xMax,
          title: {
            display: true,
            text: "Abertura de Tamiz (mm) — escala logarítmica",
            color: theme.text,
            font: { size: 11, weight: "bold" }
          },
          ticks: {
            color: theme.muted,
            callback(val) {
              const num = Number(val);
              if (!Number.isFinite(num)) return val;
              return num >= 1 ? String(Number(num.toFixed(2))) : String(Number(num.toFixed(3)));
            }
          },
          grid: { color: theme.grid }
        },
        y: {
          min: 0,
          max: 100,
          title: {
            display: true,
            text: "Pasante Acumulado (%)",
            color: theme.text,
            font: { size: 11, weight: "bold" }
          },
          ticks: { color: theme.muted },
          grid: { color: theme.grid }
        }
      }
    }
  };
}

export function renderAridoGranulometryChart(canvas, snapshot, badgesContainer = null) {
  const meta = computeLocalGranulometryMeta(snapshot);
  if (badgesContainer) {
    renderGranulometryBadges(badgesContainer, meta);
  }
  const config = buildGranulometryChartConfig(snapshot, meta);
  createChart("aridos:active-granulometry", canvas, config);
  return meta;
}

export function renderFullerMixerChart(canvas, fullerData) {
  if (!canvas || !fullerData) return null;
  const theme = getThemeColors();
  const mixPoints = Array.isArray(fullerData.curvaMezcla) ? fullerData.curvaMezcla : [];
  const indivCurves = Array.isArray(fullerData.curvasIndividuales) ? fullerData.curvasIndividuales : [];

  const indivColors = ["#38bdf8", "#a855f7", "#ec4899", "#94a3b8"];
  const datasets = [];

  indivCurves.forEach((c, idx) => {
    const pts = (Array.isArray(c.puntos) ? c.puntos : [])
      .filter((p) => Number(p?.aberturaMm) > 0)
      .map((p) => ({ x: Number(p.aberturaMm), y: Number(p.pasantePct) || 0 }))
      .sort((a, b) => a.x - b.x);
    const col = indivColors[idx % indivColors.length];
    datasets.push({
      label: `${c.nombre || `Árido ${idx + 1}`} (${Number(c.porcentajePct ?? 0).toFixed(1)}%)`,
      data: pts,
      showLine: true,
      borderColor: col,
      borderDash: [3, 3],
      borderWidth: 1.6,
      pointRadius: 2,
      fill: false,
      tension: 0.15
    });
  });

  datasets.push({
    label: `Parábola ideal de Fuller (D = ${fullerData.dFullerMm ?? "—"} mm)`,
    data: mixPoints
      .filter((p) => Number(p?.aberturaMm) > 0)
      .map((p) => ({ x: Number(p.aberturaMm), y: Number(p.pasanteFullerPct) || 0 }))
      .sort((a, b) => a.x - b.x),
    showLine: true,
    borderColor: theme.warn,
    borderDash: [7, 4],
    borderWidth: 2.4,
    pointRadius: 3,
    fill: false,
    tension: 0.2
  });

  datasets.push({
    label: "Curva de Mezcla resultante",
    data: mixPoints
      .filter((p) => Number(p?.aberturaMm) > 0)
      .map((p) => ({ x: Number(p.aberturaMm), y: Number(p.pasanteMezclaPct) || 0 }))
      .sort((a, b) => a.x - b.x),
    showLine: true,
    borderColor: theme.accent,
    backgroundColor: "rgba(16, 185, 129, 0.18)",
    borderWidth: 3.0,
    pointRadius: 4,
    pointHoverRadius: 6,
    fill: false,
    tension: 0.15
  });

  const allXs = datasets.flatMap((d) => d.data.map((p) => p.x)).filter((v) => Number.isFinite(v) && v > 0);
  const xMin = allXs.length ? Math.max(0.04, Math.min(...allXs) * 0.85) : 0.05;
  const xMax = allXs.length ? Math.max(...allXs) * 1.15 : 64;

  return createChart("aridos:fuller-mixer", canvas, {
    type: "scatter",
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: theme.text, boxWidth: 14, font: { size: 11 } }
        },
        tooltip: {
          callbacks: {
            label(ctx) {
              const p = ctx.raw || {};
              return `${ctx.dataset.label}: ${Number(p.y).toFixed(1)}% (tamiz ${Number(p.x)} mm)`;
            }
          }
        }
      },
      scales: {
        x: {
          type: "logarithmic",
          min: xMin,
          max: xMax,
          title: {
            display: true,
            text: "Abertura de Tamiz (mm) — escala logarítmica",
            color: theme.text,
            font: { size: 11, weight: "bold" }
          },
          ticks: {
            color: theme.muted,
            callback(val) {
              const num = Number(val);
              if (!Number.isFinite(num)) return val;
              return num >= 1 ? String(Number(num.toFixed(2))) : String(Number(num.toFixed(3)));
            }
          },
          grid: { color: theme.grid }
        },
        y: {
          min: 0,
          max: 100,
          title: {
            display: true,
            text: "Pasante Acumulado (%)",
            color: theme.text,
            font: { size: 11, weight: "bold" }
          },
          ticks: { color: theme.muted },
          grid: { color: theme.grid }
        }
      }
    }
  });
}

function renderActiveGranulometryFromWindow(snapshotArg) {
  if (typeof document === "undefined") return;
  const canvas = document.getElementById("aridoActiveGranulometryChart");
  if (!canvas) return;
  const badges = document.getElementById("aridoGranulometryBadges");
  const snap = snapshotArg || (typeof window !== "undefined" ? window.getAridosActiveGranulometrySnapshot?.() : null);
  if (snap) {
    renderAridoGranulometryChart(canvas, snap, badges);
  }
}

function initAridosChartsBridge() {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  window.AridosCharts = {
    renderAridoGranulometryChart,
    renderFullerMixerChart,
    renderGranulometryBadges,
    resizeAridosCharts,
    destroyAridosChart,
    computeLocalGranulometryMeta,
    resolveArenaFinosCeilingPct,
    buildArenaHusoBands
  };

  window.addEventListener("aridos:granulometria-actualizada", (e) => {
    renderActiveGranulometryFromWindow(e?.detail || null);
  });

  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("[data-subtab='mecanica'], [data-tab='laboratorio-aridos']");
    if (btn) {
      requestAnimationFrame(() => {
        renderActiveGranulometryFromWindow(null);
        resizeAridosCharts();
      });
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => renderActiveGranulometryFromWindow(null));
  } else {
    renderActiveGranulometryFromWindow(null);
  }
}

initAridosChartsBridge();
