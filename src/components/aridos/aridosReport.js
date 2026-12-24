/**
 * Generador de Reporte Imprimible de Laboratorio de Áridos (2. Laboratorio de Áridos).
 * Consolida propiedades físicas, humedad, ensayos mecánicos/químicos, curva granulométrica,
 * mezclador Fuller (si fue calculado) y lotes guardados con gráficos PNG de alto contraste.
 *
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML. Solo DOM seguro.
 */

import {
  PRINT_BRAND_DOMAIN,
  PRINT_BRAND_TITLE,
  buildFormalReportHeader,
  runDedicatedPrintReport,
  snapshotChartForPrint
} from "../../lib/printManager.js";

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
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    node.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }
  return node;
}

function clearNode(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function getTxt(id, fallback = "—") {
  const raw = document.getElementById(id)?.textContent?.trim();
  return raw ? raw : fallback;
}

function getVal(id, fallback = "—") {
  const node = document.getElementById(id);
  if (!node) return fallback;
  if (node.tagName === "SELECT") {
    const opt = node.options?.[node.selectedIndex];
    return opt?.textContent?.trim() || node.value || fallback;
  }
  const raw = String(node.value ?? "").trim();
  return raw ? raw : fallback;
}

function makeKvTable(rows = []) {
  const tbody = el("tbody");
  rows.forEach(([k, v]) => {
    tbody.appendChild(
      el("tr", {}, [
        el("th", { style: { width: "44%", textAlign: "left" }, text: String(k) }),
        el("td", { text: v === null || v === undefined || v === "" ? "—" : String(v) })
      ])
    );
  });
  return el("table", { className: "soil-report-table" }, [tbody]);
}

function makeDataTable(headers = [], rows = []) {
  const thead = el(
    "thead",
    {},
    el("tr", {}, headers.map((h) => el("th", { text: h })))
  );
  const tbody = el(
    "tbody",
    {},
    rows.map((cells) => el("tr", {}, cells.map((c) => el("td", { text: c ?? "—" }))))
  );
  return el("table", { className: "soil-report-table" }, [thead, tbody]);
}

function extractTableRows(tableId, skipLastCol = false) {
  const table = document.getElementById(tableId);
  if (!table) return { headers: [], rows: [] };

  const headerCells = Array.from(table.querySelectorAll("thead tr:last-child th"));
  const headers = (skipLastCol ? headerCells.slice(0, -1) : headerCells).map((th) =>
    th.textContent.replace(/\s+/g, " ").trim()
  );

  const rows = [];
  table.querySelectorAll("tbody tr").forEach((tr) => {
    if (getComputedStyle(tr).display === "none") return;
    const tds = Array.from(tr.cells || []);
    const slice = skipLastCol ? tds.slice(0, -1) : tds;
    const vals = slice.map((td) => {
      const inp = td.querySelector("input, select");
      if (inp) {
        if (inp.tagName === "SELECT") {
          return inp.options?.[inp.selectedIndex]?.textContent?.trim() || inp.value || "—";
        }
        return String(inp.value ?? "").trim() || "—";
      }
      return td.textContent.replace(/\s+/g, " ").trim() || "—";
    });
    if (vals.some((v) => v !== "—" && v !== "0" && v !== "0,0" && v !== "0.0")) {
      rows.push(vals);
    }
  });

  return { headers, rows };
}

export function buildAridosReportNode() {
  const cfg = window.HormigonProjectConfig?.getProjectConfig?.() || {};
  const tabStd = window.HormigonProjectConfig?.getTabStandard?.("aridos") || cfg.defaultStandard || "AR";
  const normMeta = window.HormigonNormEngine?.getTabMeta?.(tabStd, "aridos");
  const normLabel =
    normMeta?.badgeLabel ||
    (tabStd === "ES" ? "UNE-EN 933 / Código Estructural" : tabStd === "US" ? "ASTM C33 / ACI" : "CIRSOC 200-24 / IRAM");

  const aggLabel = getVal("selectLabActiveAggregate", "Arena (Árido Fino)");
  const originLabel = getVal("selectLabAggregateAATHType", "—");
  const lotLabel = getVal("inputLotLabel", "Borrador activo");
  const sieveNorm = getTxt("labActiveSieveStandardLabel", normLabel);
  const nowStr = new Date().toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const root = el("div", { className: "soil-report-root" }, [
    buildFormalReportHeader(
      "Informe Técnico de Laboratorio de Áridos",
      [
        `Proyecto: ${cfg.projectName || "Proyecto activo"} · Árido: ${aggLabel}`,
        `Lote / Referencia: ${lotLabel} · Clasificación / Origen: ${originLabel}`
      ],
      [PRINT_BRAND_DOMAIN, `Fecha: ${nowStr}`, `Norma: ${normLabel}`, `Serie de tamices: ${sieveNorm}`]
    )
  ]);

  // 1. Propiedades Físicas, Densidades, Humedad y Esponjamiento
  const secFis = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: "1. Propiedades Físicas, Densidades y Humedad" }),
    makeKvTable([
      ["Densidad Aparente / de Conjunto (kg/m³)", `${getTxt("resConjDens")} (Estado: ${getTxt("badgeConjDens")})`],
      ["Densidad Real / Relativa (g/cm³)", `${getTxt("resRelDens")} (Estado: ${getTxt("badgeRelDens")})`],
      ["Coeficiente de Aporte / Oquedad", `${getTxt("resCoefAporte")} / ${getTxt("resOquedadPct")} %`],
      ["Humedad Total (%)", `${getTxt("resHumidityPct")} %`],
      ["Absorción 24 h (%)", `${getTxt("resAbsorptionPct")} % (${getTxt("badgeAbsorption")})`],
      ["Agua Libre / Equivalente (L/m³)", getTxt("resEquivMoisture")],
      ["Esponjamiento de Arena (%)", `${getTxt("resBulkingPct")} % (${getTxt("badgeBulking")})`]
    ])
  ]);
  root.appendChild(secFis);

  // 2. Ensayos Mecánicos, Forma y Química
  const secMec = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: "2. Ensayos Mecánicos, Forma y Calidad Química" }),
    makeKvTable([
      ["Desgaste Los Ángeles (%)", `${getTxt("resLosAngelesPct")} % — ${getTxt("badgeLosAngeles")}`],
      ["Índice de Lajas / Forma (%)", `${getTxt("resFlakinessPct")} % — ${getTxt("badgeFlakiness")}`],
      ["Contenido de Finos (%)", `${getTxt("resFinosPct")} % — ${getTxt("badgeFinos")}`],
      ["Equivalente de Arena (%)", `${getTxt("resEaPct")} % — ${getTxt("badgeEa")}`],
      ["Cloruros Solubles (%)", `${getTxt("resChloridesPct")} % — ${getTxt("badgeChlorides")}`],
      ["Sulfatos Solubles (%)", `${getTxt("resSulfatesPct")} % — ${getTxt("badgeSulfates")}`],
      ["Reactividad Álcali-Sílice (RAS)", getTxt("badgeRasResult", getTxt("badgeRas", "Sin evaluar"))],
      ["Durabilidad en Sulfatos (Arena)", `${getTxt("resSandDurability")} % — ${getTxt("badgeSandDurability")}`],
      ["Resistencia en Mortero 28 d (%)", `${getTxt("resSandMortarRatio")} % — ${getTxt("badgeSandMortar")}`]
    ])
  ]);
  root.appendChild(secMec);

  // 3. Curva Granulométrica y Módulo de Finura
  const sieveTableData = extractTableRows("tableLabActiveSieves", false);
  const badgesText = Array.from(document.querySelectorAll("#aridoGranulometryBadges span"))
    .map((s) => s.textContent.trim())
    .filter(Boolean)
    .join(" · ");

  const secGran = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: `3. Granulometría del Árido Activo (${sieveNorm})` }),
    makeKvTable([
      ["Muestra Total (g)", `${getTxt("labActiveTotalSample", "0")} g`],
      ["Módulo de Finura (MF)", `${getTxt("labActiveCalculatedFM")} (${getTxt("labActiveFMClass")})`],
      ["Diagnóstico de Curva y Huso", badgesText || "Sin evaluar"]
    ])
  ]);

  if (sieveTableData.headers.length > 0 && sieveTableData.rows.length > 0) {
    secGran.appendChild(makeDataTable(sieveTableData.headers, sieveTableData.rows));
  } else {
    secGran.appendChild(
      el("p", {
        className: "soil-report-assay-meta",
        text: "Sin pesos retenidos cargados en la tabla de tamizado del árido activo."
      })
    );
  }

  const granCanvas = document.getElementById("aridoActiveGranulometryChart");
  if (granCanvas && granCanvas.width > 0 && granCanvas.height > 0) {
    const granUrl = snapshotChartForPrint(granCanvas);
    if (granUrl) {
      secGran.appendChild(
        el("figure", { className: "soil-report-figure" }, [
          el("figcaption", { text: `Curva Granulométrica Semilogarítmica — ${aggLabel} (${sieveNorm})` }),
          el("img", {
            src: granUrl,
            alt: `Curva granulométrica de ${aggLabel}`,
            className: "soil-report-chart-img"
          })
        ])
      );
    }
  }
  root.appendChild(secGran);

  // 4. Mezclador Fuller (si está renderizado)
  const fullerMount = document.getElementById("aridosFullerPanelMount");
  const fullerCanvas = fullerMount?.querySelector("canvas") || null;
  if (fullerCanvas && fullerCanvas.width > 0 && fullerCanvas.height > 0) {
    const fullerUrl = snapshotChartForPrint(fullerCanvas);
    if (fullerUrl) {
      root.appendChild(
        el("section", { className: "soil-report-section" }, [
          el("h2", { className: "soil-report-h2", text: "4. Combinación Óptima de Áridos (Parábola de Fuller)" }),
          el("figure", { className: "soil-report-figure" }, [
            el("figcaption", { text: "Curva Combinada de Mezcla vs. Parábola Ideal de Fuller" }),
            el("img", {
              src: fullerUrl,
              alt: "Curva combinada de áridos según Fuller",
              className: "soil-report-chart-img"
            })
          ])
        ])
      );
    }
  }

  // 5. Resumen de Lotes Guardados
  const lotsData = extractTableRows("tableAridosLots", true);
  if (lotsData.headers.length > 0 && lotsData.rows.length > 0) {
    root.appendChild(
      el("section", { className: "soil-report-section" }, [
        el("h2", { className: "soil-report-h2", text: "Registro de Lotes Individuales de Áridos" }),
        makeDataTable(lotsData.headers, lotsData.rows)
      ])
    );
  }

  root.appendChild(
    el("footer", { className: "print-validation-disclaimer" }, [
      el("strong", { text: "Aviso técnico y validación obligatoria: " }),
      `${PRINT_BRAND_TITLE} (${PRINT_BRAND_DOMAIN}) es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.`
    ])
  );

  return root;
}

export async function printAridosReport() {
  const printArea = document.getElementById("printCalcMemory");
  if (!printArea) return false;

  const node = buildAridosReportNode();
  clearNode(printArea);
  printArea.appendChild(node);

  return runDedicatedPrintReport(printArea);
}

function bindAridosReportButton() {
  const btn = document.getElementById("btnPrintAridosReport");
  if (btn && !btn.dataset.reportBound) {
    btn.dataset.reportBound = "1";
    btn.addEventListener("click", () => {
      printAridosReport();
    });
  }
}

if (typeof window !== "undefined") {
  window.printAridosReport = printAridosReport;
  window.buildAridosReportNode = buildAridosReportNode;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", bindAridosReportButton);
    } else {
      bindAridosReportButton();
    }
  }
}
