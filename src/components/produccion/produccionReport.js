/**
 * Generador de Reporte Imprimible de Control de Obra (4. Producción y Curado).
 * Consolida Recepción de Hormigón Fresco, Control de Probetas y Conformidad,
 * Plan de Curado / Menzel y Ajuste Reológico sin exigir login.
 * Construcción 100% DOM segura (createElement / textContent).
 */

import { createPrintLogoSvg } from "../../lib/printManager.js";
import { fetchProduccionRecordsAsync, loadLocalProduccionStore } from "./produccionHistoryStore.js";

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === "object") {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === "className") {
        node.className = String(v);
      } else if (k === "text") {
        node.textContent = String(v);
      } else if (k === "style" && typeof v === "object") {
        Object.assign(node.style, v);
      } else {
        node.setAttribute(k, String(v));
      }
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
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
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

export function buildProduccionReportNode(recordsInput = null) {
  const records = Array.isArray(recordsInput) ? recordsInput : loadLocalProduccionStore().records || [];

  const mixName = document.getElementById("activeMixNameDisplay")?.textContent?.trim() || "Diseño Activo HormigónIA";
  const tabStdProd = window.HormigonProjectConfig?.getTabStandard?.("produccion") || "AR";
  const normMetaProd = window.HormigonNormEngine?.getTabMeta?.(tabStdProd, "produccion");
  const normaProfile =
    normMetaProd?.badgeLabel ||
    (document.getElementById("selectProbetasNorma")?.value === "CODE_21_UNE"
      ? "Código Estructural 2021 (UNE-EN)"
      : "CIRSOC 200-24 / 201-25 · IRAM");
  const targetStr = document.getElementById("inputTargetStrength")?.value?.trim() || "21";
  const batchVal = document.getElementById("inputBatchVolumeValue")?.value || "80";
  const batchUnit = document.getElementById("selectBatchVolumeUnit")?.value === "m3" ? "m³" : "L";
  const nowStr = new Date().toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const root = el("div", { className: "soil-report-root" }, [
    el("header", { className: "soil-report-header" }, [
      el("div", {}, [
        createPrintLogoSvg({ width: 176, height: 42 }),
        el("div", { className: "soil-report-brand", text: "hormigonia.com" }),
        el("h1", { text: "Informe Técnico de Control de Obra y Producción" }),
        el("p", { className: "soil-report-sub", text: `Obra / Mezcla Activa: ${mixName}` })
      ]),
      el("div", { className: "soil-report-header-meta" }, [
        el("div", { text: "hormigonia.com" }),
        el("div", { text: `Fecha: ${nowStr}` }),
        el("div", { text: `Norma: ${normaProfile} · Clase H-${targetStr} · Pastón: ${batchVal} ${batchUnit}` })
      ])
    ])
  ]);

  // 1. Recepción de Hormigón Fresco
  const freshRecords = records.filter((r) => r.tipo_ensayo === "recepcion_hormigon_fresco");
  const secFresh = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: "1. Control de Recepción de Hormigón Fresco en Obra" })
  ]);
  if (freshRecords.length === 0) {
    secFresh.appendChild(
      el("p", {
        className: "soil-report-assay-meta",
        text: "Sin remitos de recepción registrados en historial hasta el momento."
      })
    );
  } else {
    const freshRows = freshRecords.map((rec) => {
      const r = rec.resultados || {};
      const asen = r.asentamiento || {};
      const temps = r.temperaturas || {};
      const med = asen.medido_cm !== undefined ? `${Number(asen.medido_cm).toFixed(1)} cm` : "—";
      const nom = asen.nominal_cm !== undefined ? `${Number(asen.nominal_cm).toFixed(1)} cm` : "—";
      const tHorm = temps.hormigon_c !== undefined ? `${Number(temps.hormigon_c).toFixed(1)} °C` : "—";
      const agua = r.agua_incorporada_l !== undefined ? `${Number(r.agua_incorporada_l).toFixed(1)} L` : "0 L";
      const dictamen = r.dictamen || (asen.conforme ? "CONFORME" : "NO CONFORME");
      return [
        rec.code,
        rec.pour_date || String(rec.createdAt || "").slice(0, 10),
        rec.delivery_note || r.remito || "—",
        rec.concrete_class || r.clase || "—",
        `${med} / ${nom}`,
        tHorm,
        agua,
        String(r.probetas_moldeadas ?? "—"),
        dictamen
      ];
    });
    secFresh.appendChild(
      makeDataTable(
        ["Código", "Fecha", "Remito", "Clase", "Asent. Med/Nom", "T° Horm.", "Agua Obra", "Probetas", "Dictamen"],
        freshRows
      )
    );
  }
  root.appendChild(secFresh);

  // 2. Control de Probetas y Conformidad de Lote
  const probetasRecords = records.filter((r) => r.tipo_ensayo === "control_probetas");
  const liveProbetas =
    typeof window !== "undefined" && window.ProduccionProbetasPanel?.getLastResult
      ? window.ProduccionProbetasPanel.getLastResult()
      : null;
  const probetasToShow = liveProbetas
    ? {
        code: probetasRecords[probetasRecords.length - 1]?.code || "EVALUACIÓN ACTIVA",
        resultados: liveProbetas
      }
    : probetasRecords.length > 0
      ? probetasRecords[probetasRecords.length - 1]
      : null;

  const secProbetas = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: "2. Control de Probetas y Conformidad de Lote" })
  ]);
  if (!probetasToShow || !probetasToShow.resultados) {
    secProbetas.appendChild(
      el("p", {
        className: "soil-report-assay-meta",
        text: "Sin lotes de probetas evaluados o guardados en historial."
      })
    );
  } else {
    const pr = probetasToShow.resultados;
    const conf = pr.conformidad_lote || {};
    const res = pr.resumen || {};
    secProbetas.appendChild(
      makeKvTable([
        ["Referencia de Lote", probetasToShow.code],
        ["Norma / Modalidad", `${conf.norma || pr.norma || "—"} / ${conf.modo || pr.modo_control || "—"}`],
        ["Resistencia Especificada", conf.fc_especificada_mpa ? `${conf.fc_especificada_mpa} MPa` : "—"],
        ["Amasadas Válidas / Anuladas", `${res.amasadas_validas ?? 0} válidas · ${res.amasadas_anuladas ?? 0} anuladas`],
        ["Media Global / Mín. Amasada", `${conf.media_global_mpa ?? "—"} MPa / ${conf.minimo_individual_mpa ?? "—"} MPa`],
        ["Dictamen de Conformidad", `${conf.estado || (conf.conforme ? "CONFORME" : "NO CONFORME")} — ${conf.detalle || ""}`]
      ])
    );

    if (Array.isArray(pr.amasadas) && pr.amasadas.length > 0) {
      const amaRows = pr.amasadas.map((a) => [
        a.id_amasada,
        `${a.edad_dias} d`,
        (a.probetas || [])
          .map((p) => `${p.molde}: ${Number(p.carga_kn).toFixed(1)} kN (${Number(p.tension_corregida_mpa).toFixed(2)} MPa)`)
          .join(" | "),
        `${Number(a.media_mpa).toFixed(2)} MPa`,
        `${Number(a.recorrido_pct).toFixed(1)}% / ${Number(a.limite_recorrido_pct).toFixed(0)}%`,
        a.anulada ? "ANULADA" : "VÁLIDA"
      ]);
      secProbetas.appendChild(
        makeDataTable(["Amasada", "Edad", "Probetas", "Media", "Recorrido", "Estado"], amaRows)
      );
    }
  }
  root.appendChild(secProbetas);

  // 3. Plan de Curado y Evaporación (Menzel)
  const curingRecords = records.filter((r) => r.tipo_ensayo === "plan_curado");
  const lastCuring = curingRecords.length > 0 ? curingRecords[curingRecords.length - 1] : null;
  const domCuringDays = document.getElementById("displayCuringDays")?.textContent?.trim();
  const domCuringReason = document.getElementById("displayCuringReason")?.textContent?.trim();
  const domWaterFreq = document.getElementById("displayWaterFrequency")?.textContent?.trim();
  const domEvapRate = document.getElementById("displayEvapRate")?.textContent?.trim();

  const secCuring = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: "3. Plan de Curado y Evaporación (Menzel)" })
  ]);
  if (lastCuring?.resultados) {
    const cr = lastCuring.resultados;
    secCuring.appendChild(
      makeKvTable([
        ["Registro / Ubicación", `${lastCuring.code} — ${lastCuring.inputs?.displayName || "Obra"}`],
        ["Duración Sugerida de Curado", `${cr.curingDays ?? "—"} días`],
        ["Criterio Aplicado", cr.curingReason || "—"],
        ["Frecuencia de Riego", cr.waterFrequencyText || "—"],
        ["Tasa de Evaporación (Menzel)", cr.evapRate !== undefined ? `${Number(cr.evapRate).toFixed(2)} kg/m²/h` : "—"]
      ])
    );
  } else if (domCuringDays || domEvapRate) {
    secCuring.appendChild(
      makeKvTable([
        ["Duración Sugerida de Curado", domCuringDays || "—"],
        ["Criterio Aplicado", domCuringReason || "—"],
        ["Frecuencia de Riego", domWaterFreq || "—"],
        ["Tasa de Evaporación", domEvapRate || "—"]
      ])
    );
  } else {
    secCuring.appendChild(
      el("p", {
        className: "soil-report-assay-meta",
        text: "Sin consulta climática ni plan de curado registrado."
      })
    );
  }
  root.appendChild(secCuring);

  // 4. Ajuste Reológico y Rendimiento Real
  const rheoRecords = records.filter((r) => r.tipo_ensayo === "ajuste_reologico");
  const lastRheo = rheoRecords.length > 0 ? rheoRecords[rheoRecords.length - 1] : null;
  const domRheoStatus = document.getElementById("rheologyStatus")?.textContent?.trim();
  const domRheoInfo = document.getElementById("rheologyCorrectionInfo")?.textContent?.trim();

  const secRheo = el("section", { className: "soil-report-section" }, [
    el("h2", { className: "soil-report-h2", text: "4. Ajuste Reológico y Rendimiento Real" })
  ]);
  if (lastRheo?.resultados) {
    const rr = lastRheo.resultados;
    secRheo.appendChild(
      makeKvTable([
        ["Registro", lastRheo.code],
        ["Pastón Piloto / Vol. Real Producido", `${rr.pilotVolumeL ?? "—"} L / ${rr.realVolumeProducedL ?? "—"} L`],
        ["Rendimiento Relativo (Ry) / Aire Gravimétrico", `${rr.rendimientoRelativo ?? "—"} / ${rr.aireGravimetricoPct ?? "—"} %`],
        ["Cemento / Agua Re-escalados (1 m³)", `${Math.round(rr.cementBaseM3 || 0)} kg/m³ · ${Number(rr.waterTargetM3 || 0).toFixed(1)} L/m³ (a/c ${rr.wcFinal ?? "—"})`]
      ])
    );
  } else if (domRheoStatus) {
    secRheo.appendChild(
      makeKvTable([
        ["Estado en Sesión", domRheoStatus],
        ["Detalle", domRheoInfo || "—"]
      ])
    );
  } else {
    secRheo.appendChild(
      el("p", {
        className: "soil-report-assay-meta",
        text: "Sin ajustes reológicos registrados en esta obra."
      })
    );
  }
  root.appendChild(secRheo);

  root.appendChild(
    el("footer", { className: "print-validation-disclaimer" }, [
      el("strong", { text: "Aviso técnico y validación obligatoria: " }),
      "HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra."
    ])
  );

  return root;
}

export async function printProduccionReport() {
  const printArea = document.getElementById("printCalcMemory");
  if (!printArea) return false;

  let records = loadLocalProduccionStore().records || [];
  try {
    const fetched = await fetchProduccionRecordsAsync();
    if (Array.isArray(fetched?.records) && fetched.records.length > 0) {
      records = fetched.records;
    }
  } catch {
    // fallback a datos locales ya cargados
  }

  const reportNode = buildProduccionReportNode(records);
  clearNode(printArea);
  printArea.appendChild(reportNode);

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

function setupProduccionReportButton() {
  const btn = document.getElementById("btnPrintProduccionReport");
  if (btn && !btn.dataset.reportBound) {
    btn.dataset.reportBound = "1";
    btn.addEventListener("click", () => {
      printProduccionReport();
    });
  }
}

if (typeof window !== "undefined") {
  window.printProduccionReport = printProduccionReport;
  window.buildProduccionReportNode = buildProduccionReportNode;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", setupProduccionReportButton);
    } else {
      setupProduccionReportButton();
    }
  }
}
