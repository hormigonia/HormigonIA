/**
 * Panel unificado en "Historial & Reportes" (#suelosUnifiedHistoryMount):
 * - Lista ensayos de los 7 submódulos nuevos + DCP y USCS/AASHTO heredados
 * - Filtro por tipo_ensayo y búsqueda por obra / muestra / código
 * - Acciones por registro: Ver detalle (con gráficos regenerados), Cargar en formulario y Eliminar
 * - Selección múltiple por obra y emisión de Informe Técnico Consolidado imprimible/PDF
 * 100% DOM seguro mediante el() / textContent (sin innerHTML).
 */

import { renderDetailChartsForRecord } from "./charts.js";
import { clearNode, el, formatNum, renderStatusBox } from "./domUtils.js";
import {
  buildResumenCorto,
  deleteSueloRecord,
  exportUnifiedHistoryJSON,
  getUnifiedGeotechRecords,
  SUELOS_HISTORY_EVENT,
  TIPOS_ENSAYO_SUELOS
} from "./suelosHistoryStore.js";
import { printConsolidatedSoilReport } from "./suelosReportBuilder.js";

function flattenSummaryPairs(record) {
  const r = record?.resultados || {};
  const pairs = [];
  if (record.tipo_ensayo === "base_cte") {
    pairs.push(["Grupo CTE", r.grupoTerreno || "—"]);
    pairs.push(["Cuadro Estándar CTE", r.aplicaCuadroEstandarCte ? "Aplica" : "No aplica (T3)"]);
    pairs.push(["Salino / Agresivo", r.suelo_salino_o_agresivo ? "SÍ" : "No"]);
  } else if (record.tipo_ensayo === "fisicas") {
    pairs.push(["Vt / Vs / Vp (cm³)", `${formatNum(r.vtCm3, 2)} / ${formatNum(r.vsCm3, 2)} / ${formatNum(r.vpCm3, 2)}`]);
    pairs.push(["Porosidad n / e", `${formatNum(r.nPct, 2)}% / ${formatNum(r.eDecimal, 4)}`]);
    pairs.push(["γs / γd / γnat (g/cm³)", `${formatNum(r.gammaSGcm3, 3)} / ${formatNum(r.gammaDGcm3, 3)} / ${formatNum(r.gammaNatGcm3, 3)}`]);
    pairs.push(["Humedad w / Sr", `${formatNum(r.wPct, 2)}% / ${formatNum(r.srPct, 2)}%`]);
  } else if (record.tipo_ensayo === "atterberg") {
    pairs.push(["LL / LP / IP (%)", `${formatNum(r.llPct, 2)} / ${formatNum(r.lpPct, 2)} / ${formatNum(r.ipPct, 2)}`]);
    pairs.push(["Casagrande", `${r.clasificacionCasagrande?.simbolo || "—"} (${r.clasificacionCasagrande?.descripcion || ""})`]);
    if (r.consistencia) pairs.push(["Consistencia (IC)", `${r.consistencia.ic ?? "—"} — ${r.consistencia.estado}`]);
  } else if (record.tipo_ensayo === "granulometria") {
    pairs.push(["Norma / Símbolo", `${r.normaNombre || ""} · ${r.simbolo || "—"}`]);
    pairs.push(["% Grava / Arena / Finos", `${formatNum(r.gravaTotalPct, 1)}% / ${formatNum(r.arenaTotalPct, 1)}% / ${formatNum(r.finosPct, 1)}%`]);
    pairs.push(["D10 / D30 / D60 (mm)", `${r.d10Mm ?? "—"} / ${r.d30Mm ?? "—"} / ${r.d60Mm ?? "—"}`]);
    pairs.push(["Cu / Cc", `${r.cu ?? "—"} / ${r.cc ?? "—"}`]);
  } else if (record.tipo_ensayo === "reconocimiento") {
    pairs.push(["Edificación + Terreno", `${r.tipoConstruccion || "—"} + ${r.grupoTerreno || "—"}`]);
    pairs.push(["d_max / Prof. Mín. P", `${r.dMaxM ?? "—"} m / ${r.profundidadMinM ?? "Estrato firme"} m`]);
    pairs.push(["Método / Puntos", `${r.metodoReconocimiento || "—"} (${r.puntosRecomendados ?? 3} pts)`]);
  } else if (record.tipo_ensayo === "spt") {
    pairs.push(["Cotas / Prof. Máx.", `${r.resumen?.cantidadEnsayos ?? 0} cotas / ${formatNum(r.resumen?.profundidadMaximaM, 2)} m`]);
    pairs.push(["N_SPT Prom. / Rechazos", `${r.resumen?.nPromedioValidos ?? "—"} / ${r.resumen?.cantidadRechazos ?? 0}`]);
  } else if (record.tipo_ensayo === "proctor") {
    if (r.curva) pairs.push(["γd_max / w_opt", `${r.curva.gammaDMaxGcm3} g/cm³ / ${r.curva.wOptPct}%`]);
    if (r.controlObra) pairs.push(["Control Obra (GC%)", `${r.controlObra.gradoCompactacionPct}% — ${r.controlObra.dictamen}`]);
  } else if (record.tipo_ensayo === "dcp") {
    pairs.push(["Prof. / CBR / σ_adm", `${formatNum(r.resumen?.profundidad_total_m, 2)} m / ${formatNum(r.resumen?.cbr_medio_pct, 1)}% / ${formatNum(r.resumen?.sigma_adm_medio_kg_cm2, 2)} kg/cm²`]);
  } else if (record.tipo_ensayo === "uscs_aashto") {
    pairs.push(["USCS / AASHTO", `${r.clasificacion?.uscs?.simbolo || "—"} / ${r.clasificacion?.aashto?.simbolo || "—"}`]);
  }
  return pairs;
}

export function mountSuelosHistoryPanel(container, { panelHandles = {}, activateSubtab }) {
  if (!container) return { refresh: () => {} };
  clearNode(container);

  const selectedIds = new Set();
  let pendingDeleteId = null;

  const statusBox = el("div");
  const detailPanel = el("div", { id: "suelosHistoryDetailPanel", className: "geo-card-surface suelos-detail-panel", style: { display: "none" } });

  const selTipo = el("select", { id: "selectSuelosHistTipo", className: "form-select", style: { maxWidth: "240px" } }, [
    el("option", { value: "todos", text: "Todos los ensayos (Nativos + Heredados)" }),
    ...Object.entries(TIPOS_ENSAYO_SUELOS).map(([k, v]) => el("option", { value: k, text: v.label }))
  ]);

  const inSearch = el("input", {
    id: "inputSuelosHistSearch",
    type: "text",
    className: "form-input",
    placeholder: "Filtrar por obra, muestra o código...",
    style: { flex: "1", minWidth: "180px" }
  });

  const btnSelectSameProject = el("button", {
    type: "button",
    id: "btnSelectSameProject",
    className: "btn btn-secondary btn-xs",
    text: "☑️ Seleccionar misma obra"
  });

  const btnPrintConsolidated = el("button", {
    type: "button",
    id: "btnPrintConsolidatedSoilReport",
    className: "btn btn-primary btn-xs",
    text: "🖨️ Emitir Informe Consolidado (0)",
    disabled: true
  });

  const btnExportJson = el("button", {
    type: "button",
    id: "btnExportSuelosLabJson",
    className: "btn btn-secondary btn-xs",
    text: "⬇️ Exportar Suelos (.json)",
    onClick: () => {
      exportUnifiedHistoryJSON();
      renderStatusBox(statusBox, { successMsg: "Respaldo JSON del historial de suelos descargado." });
    }
  });

  const tbody = el("tbody", { id: "bodyUnifiedSuelosHistory" });

  function updatePrintButtonLabel() {
    const count = selectedIds.size;
    btnPrintConsolidated.textContent = `🖨️ Emitir Informe Consolidado (${count})`;
    btnPrintConsolidated.disabled = count === 0;
  }

  function showDetail(record) {
    clearNode(detailPanel);
    if (!record) {
      detailPanel.style.display = "none";
      return;
    }

    const header = el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" } }, [
      el("strong", { text: `Detalle de Ensayo: ${record.id} (${TIPOS_ENSAYO_SUELOS[record.tipo_ensayo]?.label || record.tipo_ensayo})`, style: { color: "var(--accent)", fontSize: "0.88rem" } }),
      el("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "✖ Cerrar detalle",
        onClick: () => { detailPanel.style.display = "none"; }
      })
    ]);

    const metaLine = el("p", {
      text: `Obra: ${record.proyecto} · Muestra/Punto: ${record.muestra} · Fecha: ${String(record.fecha || "").slice(0, 10)}${record.profundidad ? ` · Prof.: ${record.profundidad}` : ""}${record.observaciones ? ` · Obs.: ${record.observaciones}` : ""}`,
      style: { fontSize: "0.78rem", color: "var(--text-muted)", margin: "0 0 10px 0" }
    });

    const kvTbody = el("tbody");
    for (const [k, v] of flattenSummaryPairs(record)) {
      kvTbody.appendChild(el("tr", {}, [
        el("th", { text: k, style: { textAlign: "left", width: "40%" } }),
        el("td", { text: String(v), style: { textAlign: "left" } })
      ]));
    }
    const kvTable = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.76rem", marginBottom: "8px" } }, [kvTbody]);

    const chartsContainer = el("div", { id: "suelosDetailChartsMount" });
    detailPanel.append(header, metaLine, kvTable, chartsContainer);

    if (Array.isArray(record.warnings) && record.warnings.length > 0) {
      const ul = el("ul", { className: "suelos-bullets" });
      record.warnings.forEach((w) => ul.appendChild(el("li", { text: w })));
      detailPanel.appendChild(el("div", { className: "suelos-status-card suelos-status-warning", style: { marginTop: "8px" } }, [
        el("strong", { text: "Advertencias registradas:" }),
        ul
      ]));
    }

    detailPanel.style.display = "block";
    renderDetailChartsForRecord(chartsContainer, record);
  }

  function loadRecordIntoForm(record) {
    const meta = TIPOS_ENSAYO_SUELOS[record.tipo_ensayo];
    if (!meta) return;

    if (record.legacy) {
      if (record.tipo_ensayo === "dcp") {
        document.querySelector(`.btn-load-dcp[data-code="${CSS.escape(record.id)}"]`)?.click();
      } else if (record.tipo_ensayo === "uscs_aashto") {
        document.querySelector(`.btn-load-soil[data-code="${CSS.escape(record.id)}"]`)?.click();
      }
      return;
    }

    if (typeof activateSubtab === "function") {
      activateSubtab(meta.tabBtnId);
    }
    const handle = panelHandles[record.tipo_ensayo];
    if (handle && typeof handle.loadFromRecord === "function") {
      handle.loadFromRecord(record);
    }
  }

  function renderTable() {
    clearNode(tbody);
    const rows = getUnifiedGeotechRecords({
      tipo: selTipo.value,
      busqueda: inSearch.value
    });

    const visibleIds = new Set(rows.map((r) => r.id));
    for (const id of Array.from(selectedIds)) {
      if (!visibleIds.has(id)) selectedIds.delete(id);
    }
    updatePrintButtonLabel();

    if (rows.length === 0) {
      tbody.appendChild(
        el("tr", {}, [
          el("td", {
            colspan: "7",
            text: "No hay ensayos guardados que coincidan con el filtro actual.",
            style: { color: "var(--text-muted)", padding: "12px" }
          })
        ])
      );
      return;
    }

    for (const rec of rows) {
      const tipoInfo = TIPOS_ENSAYO_SUELOS[rec.tipo_ensayo];
      const chk = el("input", {
        type: "checkbox",
        className: "suelos-hist-select",
        checked: selectedIds.has(rec.id),
        onChange: (e) => {
          if (e.target.checked) selectedIds.add(rec.id);
          else selectedIds.delete(rec.id);
          updatePrintButtonLabel();
        }
      });

      const actionCells = [
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-xs btn-hist-detail",
          text: "👁️ Ver",
          dataset: { id: rec.id },
          onClick: () => showDetail(rec)
        }),
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-xs btn-hist-load",
          text: "📂 Cargar",
          dataset: { id: rec.id },
          onClick: () => loadRecordIntoForm(rec)
        })
      ];

      if (rec.legacy) {
        actionCells.push(el("span", { className: "suelos-legacy-tag", text: "Heredado" }));
      } else if (pendingDeleteId === rec.id) {
        actionCells.push(
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs btn-hist-del-confirm",
            text: "Confirmar",
            style: { color: "#ef4444", borderColor: "#ef4444", fontWeight: "700" },
            dataset: { id: rec.id },
            onClick: () => {
              deleteSueloRecord(rec.id);
              selectedIds.delete(rec.id);
              pendingDeleteId = null;
              detailPanel.style.display = "none";
              renderStatusBox(statusBox, { successMsg: `Registro ${rec.id} eliminado del historial.` });
              renderTable();
            }
          }),
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs",
            text: "Cancelar",
            onClick: () => {
              pendingDeleteId = null;
              renderTable();
            }
          })
        );
      } else {
        actionCells.push(
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs btn-hist-delete",
            text: "🗑️",
            title: "Eliminar registro",
            style: { color: "#ef4444" },
            dataset: { id: rec.id },
            onClick: () => {
              pendingDeleteId = rec.id;
              renderTable();
            }
          })
        );
      }

      tbody.appendChild(
        el("tr", {}, [
          el("td", {}, [chk]),
          el("td", {}, [el("span", { className: "lot-code-badge", text: rec.id })]),
          el("td", { text: String(rec.fecha || "").slice(0, 10) }),
          el("td", { text: tipoInfo ? tipoInfo.label : rec.tipo_ensayo }),
          el("td", { text: `${rec.proyecto} · ${rec.muestra}`, style: { textAlign: "left" } }),
          el("td", { text: buildResumenCorto(rec), style: { textAlign: "left", fontSize: "0.73rem" } }),
          el("td", {}, [el("div", { style: { display: "flex", gap: "4px", justifyContent: "center", flexWrap: "wrap" } }, actionCells)])
        ])
      );
    }
  }

  btnSelectSameProject.addEventListener("click", () => {
    const rows = getUnifiedGeotechRecords({ tipo: selTipo.value, busqueda: inSearch.value });
    if (rows.length === 0) return;
    let targetProj = rows[0].proyecto;
    if (selectedIds.size > 0) {
      const firstSelected = rows.find((r) => selectedIds.has(r.id));
      if (firstSelected) targetProj = firstSelected.proyecto;
    }
    selectedIds.clear();
    rows
      .filter((r) => r.proyecto === targetProj)
      .forEach((r) => selectedIds.add(r.id));
    renderTable();
    renderStatusBox(statusBox, {
      successMsg: `Seleccionados ${selectedIds.size} ensayo(s) de la obra "${targetProj}".`
    });
  });

  btnPrintConsolidated.addEventListener("click", async () => {
    const all = getUnifiedGeotechRecords();
    const chosen = all.filter((r) => selectedIds.has(r.id));
    if (chosen.length === 0) {
      renderStatusBox(statusBox, { errors: ["Seleccioná al menos un ensayo para emitir el Informe Técnico Consolidado."] });
      return;
    }
    await printConsolidatedSoilReport(chosen);
  });

  selTipo.addEventListener("change", renderTable);
  inSearch.addEventListener("input", renderTable);

  const wrapper = el("div", { className: "geo-card-surface", style: { padding: "14px" } }, [
    el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" } }, [
      el("h3", { text: "📊 Historial Unificado de Laboratorio de Suelos (Módulos 0–6 + DCP/USCS)", style: { fontSize: "0.92rem", margin: 0, color: "var(--accent)" } }),
      el("div", { style: { display: "flex", gap: "6px", flexWrap: "wrap" } }, [
        btnSelectSameProject,
        btnPrintConsolidated,
        btnExportJson
      ])
    ]),
    el("div", { className: "suelos-history-toolbar" }, [selTipo, inSearch]),
    statusBox,
    el("div", { className: "table-responsive", style: { maxHeight: "260px", overflowY: "auto" } }, [
      el("table", { id: "tableUnifiedSuelosHistory", className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Sel." }),
            el("th", { text: "Código" }),
            el("th", { text: "Fecha" }),
            el("th", { text: "Tipo de Ensayo" }),
            el("th", { text: "Obra / Muestra" }),
            el("th", { text: "Resumen Técnico" }),
            el("th", { text: "Acciones" })
          ])
        ]),
        tbody
      ])
    ]),
    detailPanel
  ]);

  container.appendChild(wrapper);
  renderTable();

  window.addEventListener(SUELOS_HISTORY_EVENT, renderTable);
  document.getElementById("btnSubtabHistorialGeo")?.addEventListener("click", renderTable);
  document.getElementById("btnRefreshGeoHistory")?.addEventListener("click", renderTable);

  return { refresh: renderTable };
}
