/**
 * Generador de Informe Técnico Consolidado de Suelos y Geotecnia imprimible / PDF
 * vía #printCalcMemory + window.print().
 * 100% DOM seguro mediante el() / textContent (sin innerHTML).
 * Resguardos:
 * 1. Gráficos offscreen con animation: false y espera img.decode()/onload antes de imprimir.
 * 2. Restablece window.__printingGeotechReport = false en afterprint (+ fallback setTimeout).
 */

import { createPrintLogoSvg } from "../../lib/printManager.js";
import { renderChartToDataUrl } from "./charts.js";
import { clearNode, el, formatNum } from "./domUtils.js";
import { TIPOS_ENSAYO_SUELOS } from "./suelosHistoryStore.js";

const ORDER_INDEX = {
  base_cte: 1,
  reconocimiento: 2,
  fisicas: 3,
  atterberg: 4,
  granulometria: 5,
  spt: 6,
  proctor: 7,
  dcp: 8,
  uscs_aashto: 9
};

function makeKvTable(rows = []) {
  const tbody = el("tbody");
  for (const [k, v] of rows) {
    tbody.appendChild(
      el("tr", {}, [
        el("th", { text: k, style: { width: "42%", textAlign: "left" } }),
        el("td", { text: v === null || v === undefined || v === "" ? "—" : String(v) })
      ])
    );
  }
  return el("table", { className: "soil-report-table" }, [tbody]);
}

function buildAssaySection(record) {
  const r = record.resultados || {};
  const metaTitle = `${record.id} — ${TIPOS_ENSAYO_SUELOS[record.tipo_ensayo]?.label || record.tipo_ensayo}`;
  const sub = `Muestra/Punto: ${record.muestra || "—"} | Fecha: ${String(record.fecha || "").slice(0, 10)}${record.profundidad ? ` | Prof.: ${record.profundidad}` : ""}`;

  const block = el("div", { className: "soil-report-assay" }, [
    el("h4", { className: "soil-report-assay-title", text: metaTitle }),
    el("p", { className: "soil-report-assay-meta", text: sub })
  ]);

  if (record.tipo_ensayo === "fisicas") {
    block.appendChild(makeKvTable([
      ["Volumen Total Vt / Sólidos Vs / Poros Vp", `${formatNum(r.vtCm3, 2)} / ${formatNum(r.vsCm3, 2)} / ${formatNum(r.vpCm3, 2)} cm³`],
      ["Peso Seco Ps / Agua Pw / Total Pt", `${formatNum(r.psG, 2)} / ${formatNum(r.pwG, 2)} / ${formatNum(r.ptG, 2)} g`],
      ["Densidades γs / γd / γnat / γsum", `${formatNum(r.gammaSGcm3, 3)} / ${formatNum(r.gammaDGcm3, 3)} / ${formatNum(r.gammaNatGcm3, 3)} / ${formatNum(r.gammaSumGcm3, 3)} g/cm³`],
      ["Porosidad (n) / Índice de Poros (e)", `${formatNum(r.nPct, 2)} % / ${formatNum(r.eDecimal, 4)} (${formatNum(r.ePct, 2)} %)`],
      ["Humedad (w) / Saturación (Sr)", `${formatNum(r.wPct, 2)} % / ${formatNum(r.srPct, 2)} %`]
    ]));
  } else if (record.tipo_ensayo === "atterberg") {
    block.appendChild(makeKvTable([
      ["Límite Líquido (LL) / Límite Plástico (LP)", `${formatNum(r.llPct, 2)} % / ${formatNum(r.lpPct, 2)} %`],
      ["Índice de Plasticidad (IP)", `${formatNum(r.ipPct, 2)} % (${r.descripcionPlasticidad || ""})`],
      ["Carta de Plasticidad (Casagrande)", `${r.clasificacionCasagrande?.simbolo || "—"} — ${r.clasificacionCasagrande?.descripcion || ""}`],
      ["Índice de Consistencia (IC)", r.consistencia ? `${r.consistencia.ic !== null ? formatNum(r.consistencia.ic, 3) : "—"} (${r.consistencia.estado}, ${r.consistencia.resistenciaRef})` : "Humedad natural no informada"]
    ]));
  } else if (record.tipo_ensayo === "granulometria") {
    block.appendChild(makeKvTable([
      ["Normativa / Clasificación", `${r.normaNombre || r.norma || ""} — ${r.simbolo || "—"} (${r.descripcion || ""})`],
      ["Fracciones Totales (Grava / Arena / Finos)", `${formatNum(r.gravaTotalPct, 1)}% / ${formatNum(r.arenaTotalPct, 1)}% / ${formatNum(r.finosPct, 1)}%`],
      ["Fracción Gruesa (G / S)", `${formatNum(r.gravaFraccionGruesaPct, 1)}% / ${formatNum(r.arenaFraccionGruesaPct, 1)}%`],
      ["Diámetros D10 / D30 / D60", `${r.d10Mm !== null ? `${r.d10Mm} mm` : "Fuera de rango"} / ${r.d30Mm !== null ? `${r.d30Mm} mm` : "Fuera de rango"} / ${r.d60Mm !== null ? `${r.d60Mm} mm` : "Fuera de rango"}`],
      ["Coeficientes Cu / Cc", `${r.cu !== null ? formatNum(r.cu, 2) : "—"} / ${r.cc !== null ? formatNum(r.cc, 2) : "—"}`]
    ]));
  } else if (record.tipo_ensayo === "reconocimiento") {
    block.appendChild(makeKvTable([
      ["Grupo de Terreno / Tipo Edificación", `${r.grupoTerreno || "—"} / ${r.descripcionConstruccion || r.tipoConstruccion || "—"}`],
      ["Aplica Cuadro Estándar CTE", r.aplicaCuadroEstandar ? "Sí" : "No (Grupo T3 requiere campaña específica)"],
      ["Distancia Máxima d_max / Prof. Mínima P", `${r.dMaxM !== null ? `${r.dMaxM} m` : "—"} / ${r.profundidadMinM !== null ? `${r.profundidadMinM} m` : "Estrato firme"}`],
      ["Puntos Mínimos / Método", `${r.puntosRecomendados ?? 3} puntos (mín. abs. ${r.puntosMinimosAbsolutos ?? 3}) — ${r.metodoReconocimiento || "—"}`],
      ["Distribución en Planta", r.criterioDistribucion || "—"]
    ]));
  } else if (record.tipo_ensayo === "spt") {
    const tbody = el("tbody");
    const fmtTramo = (v) => (v === null || v === undefined || v === "" ? "—" : String(v));
    for (const p of r.puntos || []) {
      tbody.appendChild(el("tr", {}, [
        el("td", { text: `${formatNum(p.profundidadM, 2)} m` }),
        el("td", { text: `${fmtTramo(p.n0_15)} / ${fmtTramo(p.n15_30)} / ${fmtTramo(p.n30_45)}` }),
        el("td", { text: p.esRechazo ? (p.resultadoEtiqueta || "R (Rechazo)") : String(p.nSpt), style: { fontWeight: "700" } }),
        el("td", { text: p.compacidadOrientativa || "—" })
      ]));
    }
    block.appendChild(
      el("table", { className: "soil-report-table" }, [
        el("thead", {}, [el("tr", {}, [el("th", { text: "Prof. z" }), el("th", { text: "Golpes (15/15/15)" }), el("th", { text: "N_SPT / R" }), el("th", { text: "Compacidad Orientativa" })])]),
        tbody
      ])
    );
  } else if (record.tipo_ensayo === "proctor") {
    const rows = [];
    if (r.curva) {
      rows.push(["Ensayo / Molde", `${r.curva.configuracion?.nombre || ""} (${r.curva.configuracion?.volumenMoldeCm3} cm³, ${r.curva.configuracion?.capas}×${r.curva.configuracion?.golpesPorCapa})`]);
      rows.push(["Densidad Seca Máxima (γd_max) / w_opt", `${r.curva.gammaDMaxGcm3} g/cm³ / ${r.curva.wOptPct} %`]);
    }
    if (r.conoArena) {
      rows.push(["Cono de Arena — Vol. hoyo / γ_húm / γ_d", `${formatNum(r.conoArena.volumenHoyoCm3, 1)} cm³ / ${formatNum(r.conoArena.gammaHumedaGcm3, 3)} / ${formatNum(r.conoArena.gammaDObraGcm3, 3)} g/cm³`]);
      rows.push(["Cono de Arena — Humedad in situ / Ref. γd,max", `${formatNum(r.conoArena.humedadObraPct, 2)} % / ${formatNum(r.conoArena.gammaDMaxGcm3, 3)} g/cm³${r.conoArena.wOptRefPct !== null && r.conoArena.wOptRefPct !== undefined ? ` (w_opt ${formatNum(r.conoArena.wOptRefPct, 2)} %)` : ""}`]);
      rows.push(["Cono de Arena — GC% / Dictamen", `${formatNum(r.conoArena.gradoCompactacionPct, 1)}% (Exig. ${formatNum(r.conoArena.exigenciaPct, 1)}%) — ${r.conoArena.dictamen}`]);
    }
    if (r.controlObra) {
      rows.push(["Control Testigo (γd_obra / Ref.)", `${r.controlObra.gammaDObraGcm3} g/cm³ / ${r.controlObra.gammaDMaxGcm3} g/cm³`]);
      rows.push(["Grado de Compactación / Dictamen", `${r.controlObra.gradoCompactacionPct}% (Exig. ${r.controlObra.exigenciaPct}%) — ${r.controlObra.dictamen}`]);
    }
    block.appendChild(makeKvTable(rows));
  } else if (record.tipo_ensayo === "dcp") {
    const res = r.resumen || {};
    block.appendChild(makeKvTable([
      ["Profundidad Explorada / Golpes Totales", `${formatNum(res.profundidad_total_m, 2)} m / ${res.golpes_totales ?? "—"} golpes`],
      ["CBR Medio In Situ / Tensión Adm. σ_adm", `${formatNum(res.cbr_medio_pct, 1)} % / ${formatNum(res.sigma_adm_medio_kg_cm2, 2)} kg/cm²`],
      ["Calificación Subrasante", res.calificacion_subrasante || "—"]
    ]));
  } else if (record.tipo_ensayo === "uscs_aashto") {
    block.appendChild(makeKvTable([
      ["Clasificación USCS", `${r.clasificacion?.uscs?.simbolo || "—"} — ${r.clasificacion?.uscs?.descripcion || ""}`],
      ["Clasificación AASHTO", r.clasificacion?.aashto?.simbolo || "—"],
      ["Fracciones (% Grava / Arena / Finos)", `${r.granulometria?.fracciones?.grava_pct ?? "—"}% / ${r.granulometria?.fracciones?.arena_pct ?? "—"}% / ${r.granulometria?.fracciones?.finos_no200_pct ?? "—"}%`],
      ["Límites de Consistencia (LL / LP / IP)", `${r.atterberg?.limite_liquido ?? "—"}% / ${r.atterberg?.limite_plastico ?? "—"}% / ${r.atterberg?.indice_plasticidad ?? "—"}%`]
    ]));
  }

  return block;
}

/**
 * Construye el nodo DOM del Informe Técnico Consolidado en el orden requerido:
 * Encabezado -> Clasificación CTE y Alertas -> Tablas de Resultados -> Gráficos -> Advertencias.
 */
export function buildConsolidatedReportNode(records = []) {
  const ordered = [...records].sort(
    (a, b) => (ORDER_INDEX[a.tipo_ensayo] || 99) - (ORDER_INDEX[b.tipo_ensayo] || 99)
  );

  const proyectos = Array.from(new Set(ordered.map((r) => r.proyecto).filter(Boolean)));
  const fechaStr = new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });
  const tabStdSuelos = window.HormigonProjectConfig?.getTabStandard?.("suelos") || "AR";
  const normMetaSuelos = window.HormigonNormEngine?.getTabMeta?.(tabStdSuelos, "suelos");

  const root = el("div", { className: "soil-report-root" });

  // 1. ENCABEZADO
  root.appendChild(
    el("div", { className: "soil-report-header" }, [
      el("div", {}, [
        createPrintLogoSvg({ width: 224, height: 46 }),
        el("div", { className: "soil-report-brand", text: "hormigonia.com" }),
        el("h1", { text: "Informe Técnico de Suelos y Geotecnia" }),
        el("p", {
          text: `Laboratorio de Suelos (${normMetaSuelos?.badgeLabel || "IRAM / ASTM / CTE"})`,
          className: "soil-report-sub"
        })
      ]),
      el("div", { className: "soil-report-header-meta" }, [
        el("div", { text: "hormigonia.com" }),
        el("div", { text: `Obra / Proyecto: ${proyectos.join(" · ") || "Estudio Geotécnico"}` }),
        el("div", { text: `Fecha de emisión: ${fechaStr}` }),
        el("div", { text: `Ensayos incluidos (${ordered.length}): ${ordered.map((r) => r.id).join(", ")}` })
      ])
    ])
  );

  // 2. CLASIFICACIÓN CTE, AGRESIVIDAD QUÍMICA Y PRESIONES ADMISIBLES (SI APLICA)
  const baseCteRecords = ordered.filter((r) => r.tipo_ensayo === "base_cte");
  const hasSaline = baseCteRecords.some((r) => r.resultados?.suelo_salino_o_agresivo === true);

  if (baseCteRecords.length > 0 || hasSaline) {
    const cteSection = el("section", { className: "soil-report-section" }, [
      el("h2", { className: "soil-report-h2", text: "1. Clasificación Base CTE y Alertas de Durabilidad" })
    ]);

    for (const rec of baseCteRecords) {
      const d = rec.resultados || {};
      const rows = [
        ["Registro / Muestra", `${rec.id} (${rec.muestra})`],
        ["Grupo de Terreno CTE DB-SE-C", `${d.grupoTerreno || "—"} — ${d.descripcionGrupo || ""}`],
        ["Aplica Cuadro Estándar CTE", d.aplicaCuadroEstandarCte ? "Sí" : "No (Campaña específica hasta estrato firme)"],
        ["Suelo Salino / Agresivo", d.suelo_salino_o_agresivo ? "SÍ (Requiere cemento resistente)" : "No detectado"]
      ];
      if (d.cimentacionLabel) {
        rows.push(["Práctica de cimentación en la zona", d.cimentacionLabel]);
      }
      if (d.cimentacionNotaCte) {
        const recs = Array.isArray(d.cimentacionRecomendaciones) && d.cimentacionRecomendaciones.length > 0
          ? ` Recomendaciones: ${d.cimentacionRecomendaciones.join(" | ")}`
          : "";
        rows.push(["Criterio CTE DB-SE-C", `${d.cimentacionNotaCte}${recs}`]);
      }
      cteSection.appendChild(makeKvTable(rows));

      if (d.presionesAdmisibles) {
        const aviso = d.presionesAdmisibles.avisoObligatorio || "Valores orientativos para anteproyecto; no reemplazan ensayos in situ ni de laboratorio.";
        cteSection.appendChild(
          el("div", { className: "soil-report-alert warn" }, [
            el("strong", { text: "Aviso obligatorio (Módulo 0B — Presiones Admisibles): " }),
            el("span", { text: aviso })
          ])
        );

        const pTbody = el("tbody");
        for (const it of (d.presionesAdmisibles.items || []).slice(0, 15)) {
          pTbody.appendChild(el("tr", {}, [
            el("td", { text: it.categoria }),
            el("td", { text: it.tipo }),
            el("td", { text: it.presionTextoMPa }),
            el("td", { text: it.condiciones })
          ]));
        }
        cteSection.appendChild(
          el("table", { className: "soil-report-table" }, [
            el("thead", {}, [el("tr", {}, [el("th", { text: "Categoría" }), el("th", { text: "Tipo / Compacidad" }), el("th", { text: "Presión Adm." }), el("th", { text: "Condiciones" })])]),
            pTbody
          ])
        );
      }
    }

    if (hasSaline) {
      cteSection.appendChild(
        el("div", { className: "soil-report-alert danger" }, [
          el("strong", { text: "Recomendación de Hormigón Resistente a Sulfatos (CIRSOC 200-24 / 201-25): " }),
          el("span", {
            text: "Al haberse detectado suelo salino o químicamente agresivo, las fundaciones y elementos en contacto con el terreno deben especificarse en Laboratorio de Hormigón con cemento resistente a sulfatos (ARS / MRS), relación agua/cemento <= 0.45, resistencia mínima H-35 y recubrimientos de protección conforme a CIRSOC 200-24 / 201-25."
          })
        ])
      );
    }

    root.appendChild(cteSection);
  }

  // 3. TABLAS DE RESULTADOS DE ENSAYOS
  const ensayoRecords = ordered.filter((r) => r.tipo_ensayo !== "base_cte");
  if (ensayoRecords.length > 0) {
    const resSection = el("section", { className: "soil-report-section" }, [
      el("h2", { className: "soil-report-h2", text: `${baseCteRecords.length > 0 ? "2" : "1"}. Resultados de Ensayos de Laboratorio e In Situ` })
    ]);
    for (const rec of ensayoRecords) {
      resSection.appendChild(buildAssaySection(rec));
    }
    root.appendChild(resSection);
  }

  // 4. GRÁFICOS REGENERADOS AL VUELO (animation: false)
  const chartFigures = [];
  for (const rec of ordered) {
    const r = rec.resultados || {};
    if (rec.tipo_ensayo === "atterberg") {
      if (r.detalleLL) {
        const url = renderChartToDataUrl("atterbergFlow", r.detalleLL);
        if (url) chartFigures.push({ title: `${rec.id} — Curva de Fluidez (Límite Líquido N = 25)`, url });
      }
      const urlCas = renderChartToDataUrl("casagrande", r);
      if (urlCas) chartFigures.push({ title: `${rec.id} — Carta de Plasticidad de Casagrande`, url: urlCas });
    } else if (rec.tipo_ensayo === "granulometria") {
      const url = renderChartToDataUrl("granulometria", r);
      if (url) chartFigures.push({ title: `${rec.id} — Curva Granulométrica Semilogarítmica`, url });
    } else if (rec.tipo_ensayo === "spt") {
      const url = renderChartToDataUrl("spt", r);
      if (url) chartFigures.push({ title: `${rec.id} — Perfil Geotécnico SPT`, url });
    } else if (rec.tipo_ensayo === "proctor" && r.curva) {
      const url = renderChartToDataUrl("proctor", r.curva, r.conoArena || r.controlObra || null);
      if (url) chartFigures.push({ title: `${rec.id} — Curva de Compactación Proctor`, url });
    }
  }

  if (chartFigures.length > 0) {
    const secIdx = (baseCteRecords.length > 0 ? 1 : 0) + (ensayoRecords.length > 0 ? 1 : 0) + 1;
    const chartsSection = el("section", { className: "soil-report-section" }, [
      el("h2", { className: "soil-report-h2", text: `${secIdx}. Gráficos y Curvas de Ensayo` })
    ]);
    for (const fig of chartFigures) {
      chartsSection.appendChild(
        el("figure", { className: "soil-report-figure" }, [
          el("figcaption", { text: fig.title }),
          el("img", { className: "soil-report-chart-img", src: fig.url, alt: fig.title })
        ])
      );
    }
    root.appendChild(chartsSection);
  }

  // 5. ADVERTENCIAS Y OBSERVACIONES CONSOLIDADAS
  const warnItems = [];
  for (const rec of ordered) {
    if (rec.observaciones) {
      warnItems.push(`[${rec.id}] Observación: ${rec.observaciones}`);
    }
    for (const w of rec.warnings || []) {
      warnItems.push(`[${rec.id}] ${w}`);
    }
  }
  if (warnItems.length > 0) {
    const ul = el("ul", { className: "soil-report-warnings-list" });
    for (const item of warnItems) {
      ul.appendChild(el("li", { text: item }));
    }
    root.appendChild(
      el("section", { className: "soil-report-section" }, [
        el("h2", { className: "soil-report-h2", text: "Advertencias y Observaciones Técnicas" }),
        ul
      ])
    );
  }

  root.appendChild(
    el("footer", { className: "print-validation-disclaimer" }, [
      el("strong", { text: "Aviso técnico y validación obligatoria: " }),
      "HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra."
    ])
  );

  return root;
}

function waitForReportImages(container) {
  const imgs = Array.from(container.querySelectorAll("img"));
  if (imgs.length === 0) return Promise.resolve();

  const promises = imgs.map((img) => {
    if (typeof img.decode === "function") {
      return img.decode().catch(() => undefined);
    }
    if (img.complete) return Promise.resolve();
    return new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  });

  return Promise.race([
    Promise.all(promises),
    new Promise((resolve) => setTimeout(resolve, 1500))
  ]);
}

/**
 * Monta el reporte consolidado en #printCalcMemory, espera la carga/decodificación
 * de todas las imágenes offscreen, activa __printingGeotechReport y dispara window.print().
 */
export async function printConsolidatedSoilReport(records = []) {
  const printArea = document.getElementById("printCalcMemory");
  if (!printArea || !Array.isArray(records) || records.length === 0) return false;

  const reportNode = buildConsolidatedReportNode(records);
  clearNode(printArea);
  printArea.appendChild(reportNode);

  await waitForReportImages(printArea);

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
