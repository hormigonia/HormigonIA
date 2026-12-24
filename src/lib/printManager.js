/**
 * Gestor Central de Impresión Editorial A4 para HormigónIA.
 * - Soporta impresión directa de la pestaña activa (Ctrl+P / window.print() / emulate_media)
 *   con encabezado formal unificado ("HormigonIA — Hormigón Inteligente · construyendofacil.com").
 * - Soporta impresión de reportes dedicados (#printCalcMemory) vía clase body.printing-dedicated-report.
 * - Convierte gráficos Chart.js vivos en snapshots PNG de alto contraste editorial (#ffffff bg,
 *   ejes y leyendas #111827, grilla #cbd5e1), funcionando tanto en modo oscuro como en modo claro.
 *
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML. Solo DOM seguro.
 */

export const PRINT_BRAND_TITLE = "HormigonIA — Hormigón Inteligente";
export const PRINT_BRAND_DOMAIN = "construyendofacil.com";

const TAB_TITLES_MAP = {
  geotecnia: "1. Suelos y Geotecnia",
  "laboratorio-aridos": "2. Laboratorio de Áridos",
  "laboratorio-hormigon": "3. Laboratorio de Hormigón",
  produccion: "4. Producción y Curado",
  "optimizacion-ia": "5. Optimización y Carbono (BETA)"
};

const TAB_KEY_MAP = {
  geotecnia: "suelos",
  "laboratorio-aridos": "aridos",
  "laboratorio-hormigon": "hormigon",
  produccion: "produccion",
  "optimizacion-ia": "optimizacion"
};

let isPrintManagerInit = false;
let liveSnapshotsInjected = false;

function domEl(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "className") node.className = String(v);
    else if (k === "text") node.textContent = String(v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function clearNode(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function getActivePrintMeta() {
  const activeNav = document.querySelector(".nav-tab.active");
  const domTab = activeNav?.getAttribute("data-tab") || "laboratorio-hormigon";
  const tabTitle = TAB_TITLES_MAP[domTab] || "HormigónIA";
  const configKey = TAB_KEY_MAP[domTab] || "hormigon";

  const cfg = window.HormigonProjectConfig?.getProjectConfig?.() || {};
  const tabStd = window.HormigonProjectConfig?.getTabStandard?.(configKey) || cfg.defaultStandard || "AR";
  const normMeta = window.HormigonNormEngine?.getTabMeta?.(tabStd, configKey);
  const normLabel =
    normMeta?.badgeLabel ||
    (tabStd === "ES"
      ? "Código Estructural 2021 (UNE-EN)"
      : tabStd === "US"
        ? "ACI 211.1 / ACI 318 (ASTM)"
        : "CIRSOC 200-24 / 201-25 (IRAM)");

  const projectName =
    cfg.projectName ||
    document.getElementById("activeMixNameDisplay")?.textContent?.trim() ||
    "Proyecto activo";

  const nowStr = new Date().toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  return { domTab, tabTitle, configKey, tabStd, normLabel, projectName, nowStr };
}

export function canvasToWhitePngDataUrl(canvas) {
  if (!canvas || !canvas.width || !canvas.height) return null;
  try {
    const tmp = document.createElement("canvas");
    tmp.width = canvas.width;
    tmp.height = canvas.height;
    const ctx = tmp.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(canvas, 0, 0);
    return tmp.toDataURL("image/png");
  } catch {
    return null;
  }
}

/**
 * Captura un canvas de Chart.js como PNG nítido de alto contraste editorial sobre blanco.
 * Si el chart está en modo oscuro, cambia temporalmente los colores de ejes y leyendas
 * a tonos oscuros (#111827 / #334155 / #cbd5e1), renderiza sin animación, exporta PNG y restaura.
 */
export function snapshotChartForPrint(canvas) {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const chart =
    typeof window !== "undefined" && typeof window.Chart?.getChart === "function"
      ? window.Chart.getChart(canvas)
      : null;

  if (!chart || !chart.options) {
    return canvasToWhitePngDataUrl(canvas);
  }

  const saved = [];
  const saveAndSet = (obj, key, newVal) => {
    if (!obj || typeof obj !== "object") return;
    saved.push([obj, key, obj[key]]);
    obj[key] = newVal;
  };

  try {
    const opts = chart.options;
    if (opts.plugins?.legend?.labels) {
      saveAndSet(opts.plugins.legend.labels, "color", "#111827");
    }
    if (opts.plugins?.title) {
      saveAndSet(opts.plugins.title, "color", "#111827");
    }
    if (opts.scales && typeof opts.scales === "object") {
      Object.values(opts.scales).forEach((scale) => {
        if (!scale || typeof scale !== "object") return;
        if (scale.title) saveAndSet(scale.title, "color", "#111827");
        if (scale.ticks) saveAndSet(scale.ticks, "color", "#334155");
        if (scale.grid) saveAndSet(scale.grid, "color", "rgba(15, 23, 42, 0.14)");
        if (scale.border) saveAndSet(scale.border, "color", "#64748b");
      });
    }
    if (typeof chart.update === "function") {
      chart.update("none");
    }
    return canvasToWhitePngDataUrl(canvas);
  } catch {
    return canvasToWhitePngDataUrl(canvas);
  } finally {
    for (let i = saved.length - 1; i >= 0; i -= 1) {
      const [obj, key, oldVal] = saved[i];
      obj[key] = oldVal;
    }
    try {
      if (typeof chart.update === "function") chart.update("none");
    } catch {
      // ignorar restauración si el chart fue destruido
    }
  }
}

export function buildFormalReportHeader(titleText, subtitleParts = [], metaLines = []) {
  const { nowStr, normLabel } = getActivePrintMeta();
  const rightLines = metaLines.length > 0
    ? metaLines
    : [PRINT_BRAND_DOMAIN, `Fecha: ${nowStr}`, `Norma: ${normLabel}`];

  return domEl("header", { className: "soil-report-header opt-print-keep-together" }, [
    domEl("div", {}, [
      domEl("div", { className: "soil-report-brand", text: `${PRINT_BRAND_TITLE} · ${PRINT_BRAND_DOMAIN}` }),
      domEl("h1", { text: titleText }),
      ...subtitleParts
        .filter(Boolean)
        .map((txt) => domEl("p", { className: "soil-report-sub", text: txt }))
    ]),
    domEl(
      "div",
      { className: "soil-report-header-meta" },
      rightLines.filter(Boolean).map((line) => domEl("div", { text: line }))
    )
  ]);
}

function ensureLivePrintHeader() {
  let header = document.getElementById("livePrintHeader");
  if (!header) {
    const appContainer = document.querySelector(".app-container");
    if (!appContainer) return null;
    header = domEl("header", {
      id: "livePrintHeader",
      className: "live-print-header",
      "aria-hidden": "true"
    });
    appContainer.insertBefore(header, appContainer.firstChild);
  }
  return header;
}

export function updateLivePrintHeader() {
  const header = ensureLivePrintHeader();
  if (!header) return;
  const meta = getActivePrintMeta();
  clearNode(header);
  header.appendChild(
    domEl("div", { className: "live-print-header-left" }, [
      domEl("strong", { text: PRINT_BRAND_TITLE }),
      domEl("span", { text: `${meta.tabTitle} · Proyecto: ${meta.projectName}` })
    ])
  );
  header.appendChild(
    domEl("div", { className: "live-print-header-right" }, [
      domEl("span", { text: PRINT_BRAND_DOMAIN }),
      domEl("span", { text: `Fecha: ${meta.nowStr} · Norma: ${meta.normLabel}` })
    ])
  );
}

function injectLiveCanvasSnapshots() {
  if (liveSnapshotsInjected) return;
  const isDedicated =
    document.body.classList.contains("printing-dedicated-report") ||
    document.body.classList.contains("printing-active");
  if (isDedicated) return;

  const activeTab = document.querySelector(".tab-content.active");
  if (!activeTab) return;

  liveSnapshotsInjected = true;
  activeTab.querySelectorAll("canvas").forEach((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const visible = rect.width > 10 && rect.height > 10;
    if (!visible && (!canvas.width || !canvas.height)) return;
    const dataUrl = snapshotChartForPrint(canvas);
    if (!dataUrl) return;
    const img = domEl("img", {
      src: dataUrl,
      alt: canvas.getAttribute("aria-label") || "Gráfico técnico",
      className: "print-canvas-snapshot"
    });
    canvas.classList.add("print-replaced-canvas");
    canvas.parentNode?.insertBefore(img, canvas.nextSibling);
  });
}

function cleanupLiveCanvasSnapshots() {
  document.querySelectorAll(".print-canvas-snapshot").forEach((img) => img.remove());
  document.querySelectorAll(".print-replaced-canvas").forEach((c) => {
    c.classList.remove("print-replaced-canvas");
  });
  liveSnapshotsInjected = false;
}

export async function waitImagesDecoded(container, timeoutMs = 1800) {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll("img"));
  if (imgs.length === 0) return;
  const promises = imgs.map((img) => {
    if (typeof img.decode === "function") return img.decode().catch(() => undefined);
    if (img.complete) return Promise.resolve();
    return new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  });
  await Promise.race([Promise.all(promises), new Promise((r) => setTimeout(r, timeoutMs))]);
}

export async function runDedicatedPrintReport(printArea) {
  if (!printArea) return false;
  cleanupLiveCanvasSnapshots();
  await waitImagesDecoded(printArea);

  window.__printingGeotechReport = true;
  document.body.classList.add("printing-dedicated-report");

  const clearFlags = () => {
    window.__printingGeotechReport = false;
    document.body.classList.remove("printing-dedicated-report");
    document.body.classList.remove("printing-active");
  };
  window.addEventListener("afterprint", clearFlags, { once: true });
  setTimeout(clearFlags, 3000);

  window.print();
  return true;
}

export function initPrintManager() {
  if (isPrintManagerInit || typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  isPrintManagerInit = true;

  updateLivePrintHeader();

  window.addEventListener("hormigonia:tab-changed", () => {
    updateLivePrintHeader();
  });
  window.addEventListener("projectConfig:changed", () => {
    updateLivePrintHeader();
  });

  window.addEventListener("beforeprint", () => {
    updateLivePrintHeader();
    injectLiveCanvasSnapshots();
  });
  window.addEventListener("afterprint", () => {
    cleanupLiveCanvasSnapshots();
    document.body.classList.remove("printing-dedicated-report");
    document.body.classList.remove("printing-active");
  });

  if (typeof window.matchMedia === "function") {
    const mq = window.matchMedia("print");
    const onMqChange = (ev) => {
      if (ev.matches) {
        updateLivePrintHeader();
        injectLiveCanvasSnapshots();
      } else {
        cleanupLiveCanvasSnapshots();
      }
    };
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onMqChange);
    } else if (typeof mq.addListener === "function") {
      mq.addListener(onMqChange);
    }
  }

  window.HormigonPrintManager = {
    PRINT_BRAND_TITLE,
    PRINT_BRAND_DOMAIN,
    getActivePrintMeta,
    canvasToWhitePngDataUrl,
    snapshotChartForPrint,
    buildFormalReportHeader,
    updateLivePrintHeader,
    injectLiveCanvasSnapshots,
    cleanupLiveCanvasSnapshots,
    waitImagesDecoded,
    runDedicatedPrintReport
  };
}
