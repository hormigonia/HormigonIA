/**
 * Mezclador de 2, 3 y 4 Áridos por Método de Fuller para 2. Laboratorio de Áridos.
 * Se conecta exclusivamente a FastAPI vía src/lib/aridosApi.js (/api/aridos/fuller y /api/aridos/ejemplos).
 *
 * Seguridad: Cero innerHTML / outerHTML / insertAdjacentHTML. Todo el DOM usa el() y textContent.
 */

import { calcularMezclaFuller, obtenerEjemplosAridos } from "../../lib/aridosApi.js";
import { registerTabInit } from "../../lib/lazyInit.js";
import { clearNode, el, renderFullerMixerChart, resizeAridosCharts } from "./aridosCharts.js";

const ARIDOS_LOTS_STORAGE_KEY = "hormigonmix_aridos_lotes_v1";

const DEFAULT_SLOTS = [
  { key: "arena", title: "Árido 1 · Arena" },
  { key: "gravilla", title: "Árido 2 · Gravilla / Intermedio" },
  { key: "grava", title: "Árido 3 · Grava" },
  { key: "grava2", title: "Árido 4 · Grava 2 / Adicional" }
];

const METODO_LABELS = {
  analitico_2_aridos: "Analítico exacto (2 áridos · MG)",
  analitico_3_aridos: "Analítico exacto (3 áridos · MG)",
  optimizacion_restringida: "Optimización restringida (pᵢ ≥ 0, ∑pᵢ = 100%)"
};

function parseNum(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function getLotSieveWeight(lot) {
  const sieves = lot?.sieves || {};
  let total = 0;
  for (const val of Object.values(sieves)) {
    const n = parseNum(val);
    if (n !== null && n > 0) total += n;
  }
  return total;
}

function readSavedLots() {
  if (typeof window !== "undefined" && typeof window.getAridosSavedLots === "function") {
    const list = window.getAridosSavedLots();
    if (Array.isArray(list)) return list;
  }
  try {
    const raw = localStorage.getItem(ARIDOS_LOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.lots) ? parsed.lots : [];
  } catch {
    return [];
  }
}

function getEligibleLots() {
  return readSavedLots().filter((lot) => !lot?.archived && getLotSieveWeight(lot) > 0);
}

function lotToTamicesArray(lot) {
  const sieves = lot?.sieves || {};
  const list = [];
  for (const [k, rawVal] of Object.entries(sieves)) {
    const ab = parseNum(k);
    const ret = parseNum(rawVal);
    if (ab !== null && ab >= 0 && ret !== null && ret >= 0) {
      list.push({ aberturaMm: ab, retenidoG: ret });
    }
  }
  return list.sort((a, b) => b.aberturaMm - a.aberturaMm);
}

function normalizeExampleKeyForCount(count) {
  if (count === 2) return "fuller2Aridos";
  if (count === 4) return "fuller4Aridos";
  return "fuller3Aridos";
}

function createKpiCard(label, value, highlight = false) {
  return el(
    "div",
    {
      style: {
        background: "rgba(255,255,255,0.025)",
        border: `1px solid ${highlight ? "rgba(16, 185, 129, 0.4)" : "var(--border-color)"}`,
        borderRadius: "8px",
        padding: "8px 10px"
      }
    },
    [
      el("div", {
        style: { fontSize: "0.7rem", color: "var(--text-muted)", marginBottom: "2px" },
        text: label
      }),
      el("div", {
        style: {
          fontSize: "0.95rem",
          fontWeight: "700",
          color: highlight ? "var(--accent)" : "var(--text)"
        },
        text: value
      })
    ]
  );
}

export function mountAridosFullerPanel(mountNode) {
  if (!mountNode) return null;
  clearNode(mountNode);

  const labStd =
    (typeof document !== "undefined" && document.getElementById("selectLabSieveStandard")?.value) || "ASTM";

  const state = {
    count: 3,
    modo: "auto",
    norma: ["ASTM", "IRAM", "UNE"].includes(labStd) ? labStd : "ASTM",
    dFullerMm: "",
    dIntermedioMm: null,
    selectedLotCodes: ["", "", "", ""],
    exampleItems: [null, null, null, null],
    loading: false,
    lastResponse: null
  };

  const panel = el("section", { className: "panel", id: "panelAridosFullerMixer" });

  const header = el(
    "div",
    {
      className: "panel-header",
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }
    },
    [
      el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        el("span", { className: "panel-icon", text: "📐" }),
        el("h2", { text: "Mezclador de Áridos por Método de Fuller (2, 3 o 4 Áridos)" })
      ]),
      el("span", {
        style: {
          fontSize: "0.72rem",
          background: "rgba(56, 189, 248, 0.12)",
          color: "var(--primary, #38bdf8)",
          padding: "2px 9px",
          borderRadius: "999px",
          fontWeight: "600"
        },
        text: "Cálculo en FastAPI · Parábola y = 100 · √(d / D)"
      })
    ]
  );

  const body = el("div", { className: "panel-body", style: { display: "flex", flexDirection: "column", gap: "14px" } });

  body.appendChild(
    el("p", {
      style: { fontSize: "0.8rem", color: "var(--text-muted)", margin: "0", lineHeight: "1.4" },
      text: "Combiná 2, 3 o 4 lotes guardados con granulometría ensayada (o cargá un ejemplo oficial) para calcular la proporción óptima de mezcla contra la parábola teórica de Fuller."
    })
  );

  const selectCount = el("select", { id: "selectFullerCount", className: "form-select" }, [
    el("option", { value: "2", text: "2 Áridos" }),
    el("option", { value: "3", text: "3 Áridos", selected: true }),
    el("option", { value: "4", text: "4 Áridos" })
  ]);
  selectCount.value = "3";

  const selectMode = el("select", { id: "selectFullerMode", className: "form-select" }, [
    el("option", { value: "auto", text: "Automático (analítico 2–3 / optimización)" }),
    el("option", { value: "analitico", text: "Analítico exacto (2–3 áridos)" }),
    el("option", { value: "optimizacion", text: "Optimización restringida (2–4 áridos)" })
  ]);
  selectMode.value = state.modo;

  const selectNorma = el("select", { id: "selectFullerNorma", className: "form-select" }, [
    el("option", { value: "ASTM", text: "ASTM" }),
    el("option", { value: "IRAM", text: "IRAM" }),
    el("option", { value: "UNE", text: "UNE" })
  ]);
  selectNorma.value = state.norma;

  const inputDMax = el("input", {
    type: "text",
    inputmode: "decimal",
    id: "inputFullerDMax",
    className: "form-input",
    placeholder: "Auto (ej. 32,0 · 1–500)"
  });

  const controlsGrid = el("div", { className: "form-grid-4", style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px" } }, [
    el("div", { className: "form-group" }, [
      el("label", { for: "selectFullerCount", text: "Cantidad de Áridos:" }),
      selectCount
    ]),
    el("div", { className: "form-group" }, [
      el("label", { for: "selectFullerMode", text: "Modo de Cálculo:" }),
      selectMode
    ]),
    el("div", { className: "form-group" }, [
      el("label", { for: "selectFullerNorma", text: "Norma de Tamices:" }),
      selectNorma
    ]),
    el("div", { className: "form-group" }, [
      el("label", { for: "inputFullerDMax", text: "D Fuller (mm, opcional):" }),
      inputDMax
    ])
  ]);

  const btnRefreshLots = el("button", {
    type: "button",
    id: "btnFullerRefreshLots",
    className: "btn btn-secondary",
    style: { fontSize: "0.8rem", padding: "7px 12px" },
    text: "🔄 Actualizar lotes"
  });

  const btnLoadExample = el("button", {
    type: "button",
    id: "btnFullerLoadExample",
    className: "btn btn-secondary",
    style: { fontSize: "0.8rem", padding: "7px 12px" },
    text: "🧪 Cargar ejemplo Fuller"
  });

  const btnCalculate = el("button", {
    type: "button",
    id: "btnFullerCalculate",
    className: "btn btn-primary",
    style: { fontSize: "0.82rem", padding: "7px 14px" },
    text: "⚙️ Calcular Mezcla Fuller"
  });

  const actionsRow = el(
    "div",
    { style: { display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" } },
    [btnCalculate, btnLoadExample, btnRefreshLots]
  );

  const slotsContainer = el("div", {
    id: "fullerSlotsContainer",
    style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }
  });

  const statusBanner = el("div", {
    id: "fullerStatusBanner",
    style: {
      display: "none",
      padding: "8px 12px",
      borderRadius: "8px",
      fontSize: "0.8rem",
      border: "1px solid var(--border-color)"
    }
  });

  const resultsContainer = el("div", {
    id: "fullerResultsContainer",
    style: { display: "none", flexDirection: "column", gap: "12px" }
  });

  function showStatus(kind, message) {
    if (!message) {
      statusBanner.style.display = "none";
      statusBanner.textContent = "";
      return;
    }
    const palette = {
      info: {
        bg: "rgba(56, 189, 248, 0.1)",
        border: "rgba(56, 189, 248, 0.35)",
        color: "#38bdf8"
      },
      warn: {
        bg: "rgba(245, 158, 11, 0.12)",
        border: "rgba(245, 158, 11, 0.35)",
        color: "#f59e0b"
      },
      error: {
        bg: "rgba(239, 68, 68, 0.12)",
        border: "rgba(239, 68, 68, 0.4)",
        color: "#ef4444"
      },
      success: {
        bg: "rgba(16, 185, 129, 0.12)",
        border: "rgba(16, 185, 129, 0.35)",
        color: "#10b981"
      }
    };
    const p = palette[kind] || palette.info;
    statusBanner.style.display = "block";
    statusBanner.style.background = p.bg;
    statusBanner.style.borderColor = p.border;
    statusBanner.style.color = p.color;
    statusBanner.textContent = message;
  }

  function renderSlots() {
    clearNode(slotsContainer);
    const eligibleLots = getEligibleLots();

    for (let i = 0; i < state.count; i += 1) {
      const slotCfg = DEFAULT_SLOTS[i];
      const exampleItem = state.exampleItems[i];
      const selId = `selectFullerSlotLot_${i}`;

      const selectLot = el("select", {
        id: selId,
        className: "form-select fuller-lot-select",
        dataset: { slotIndex: String(i) },
        style: { fontSize: "0.78rem" }
      });

      if (exampleItem) {
        const dTxt = exampleItem.dMaxMm ? ` · D=${exampleItem.dMaxMm} mm` : "";
        selectLot.appendChild(
          el("option", {
            value: "__EXAMPLE__",
            text: `🧪 Ejemplo: ${exampleItem.nombre} (MG=${exampleItem.mg}${dTxt})`
          })
        );
      } else {
        selectLot.appendChild(
          el("option", {
            value: "",
            text: eligibleLots.length > 0 ? "-- Elegir lote con tamizado --" : "-- Sin lotes con tamizado --"
          })
        );
      }

      for (const lot of eligibleLots) {
        const mfTxt = lot?.metrics?.mf !== null && lot?.metrics?.mf !== undefined ? ` · MF ${Number(lot.metrics.mf).toFixed(2)}` : "";
        selectLot.appendChild(
          el("option", {
            value: lot.code,
            text: `#${lot.code} · ${lot.label || lot.aggregateType} (${lot.aggregateType}${mfTxt})`
          })
        );
      }

      if (exampleItem && !state.selectedLotCodes[i]) {
        selectLot.value = "__EXAMPLE__";
      } else if (state.selectedLotCodes[i] && eligibleLots.some((l) => l.code === state.selectedLotCodes[i])) {
        selectLot.value = state.selectedLotCodes[i];
      } else {
        state.selectedLotCodes[i] = "";
        selectLot.value = exampleItem ? "__EXAMPLE__" : "";
      }

      selectLot.addEventListener("change", (e) => {
        const val = e.target.value;
        if (val === "__EXAMPLE__") {
          state.selectedLotCodes[i] = "";
        } else {
          state.selectedLotCodes[i] = val;
          state.exampleItems[i] = null;
          state.dIntermedioMm = null;
        }
      });

      const hintText = exampleItem && !state.selectedLotCodes[i]
        ? `Ejemplo cargado · MG=${exampleItem.mg}${exampleItem.dMaxMm ? ` · D=${exampleItem.dMaxMm} mm` : ""}`
        : `${eligibleLots.length} lote(s) con granulometría disponible`;

      const card = el(
        "div",
        {
          style: {
            background: "rgba(255,255,255,0.02)",
            border: "1px solid var(--border-color)",
            borderRadius: "8px",
            padding: "10px",
            display: "flex",
            flexDirection: "column",
            gap: "6px"
          }
        },
        [
          el("label", {
            for: selId,
            style: { fontSize: "0.78rem", fontWeight: "700", color: "var(--accent)" },
            text: slotCfg.title
          }),
          selectLot,
          el("div", {
            style: { fontSize: "0.7rem", color: "var(--text-muted)" },
            text: hintText
          })
        ]
      );
      slotsContainer.appendChild(card);
    }
  }

  function renderResults(res) {
    clearNode(resultsContainer);
    if (!res || !res.ok || !res.data) {
      resultsContainer.style.display = "none";
      return;
    }

    const d = res.data;
    resultsContainer.style.display = "flex";

    const kpiGrid = el(
      "div",
      {
        style: {
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: "8px"
        }
      },
      [
        createKpiCard("Método aplicado", METODO_LABELS[d.metodoUsado] || d.metodoUsado || "—"),
        createKpiCard("Tamaño Máximo D_fuller", d.dFullerMm !== null ? `${d.dFullerMm} mm` : "—"),
        createKpiCard("MG Parábola Fuller", d.mgFuller !== null ? String(d.mgFuller) : "—"),
        createKpiCard("MG Mezcla Resultante", d.mgMezcla !== null ? String(d.mgMezcla) : "—", true),
        createKpiCard("Desvío RMSE", d.rmsePct !== null ? `${Number(d.rmsePct).toFixed(2)} %` : "—", true)
      ]
    );
    resultsContainer.appendChild(kpiGrid);

    if (Array.isArray(res.warnings) && res.warnings.length > 0) {
      const warnBox = el(
        "div",
        {
          style: {
            background: "rgba(245, 158, 11, 0.12)",
            border: "1px solid rgba(245, 158, 11, 0.35)",
            borderRadius: "8px",
            padding: "8px 12px",
            fontSize: "0.78rem",
            color: "#f59e0b",
            display: "flex",
            flexDirection: "column",
            gap: "4px"
          }
        },
        res.warnings.map((w) => el("div", { text: `⚠️ ${w}` }))
      );
      resultsContainer.appendChild(warnBox);
    }

    const propRows = (Array.isArray(d.proporciones) ? d.proporciones : []).map((p) => {
      const pct = Math.max(0, Math.min(100, Number(p.porcentajePct) || 0));
      const barFill = el("div", {
        style: {
          width: `${pct}%`,
          height: "100%",
          background: "var(--accent)",
          borderRadius: "999px"
        }
      });
      const barTrack = el(
        "div",
        {
          style: {
            width: "100%",
            maxWidth: "150px",
            height: "7px",
            background: "rgba(148,163,184,0.2)",
            borderRadius: "999px",
            overflow: "hidden"
          }
        },
        [barFill]
      );

      return el("tr", {}, [
        el("td", { style: { textAlign: "left", padding: "7px 8px", fontWeight: "600" }, text: p.nombre || "—" }),
        el("td", { style: { padding: "7px 8px", color: "var(--text-muted)" }, text: p.slot || "—" }),
        el("td", { style: { padding: "7px 8px" }, text: p.mg !== null && p.mg !== undefined ? Number(p.mg).toFixed(2) : "—" }),
        el("td", { style: { padding: "7px 8px" } }, [
          el("div", { style: { display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" } }, [
            el("strong", { style: { color: "var(--accent)", minWidth: "56px" }, text: `${pct.toFixed(2)}%` }),
            barTrack
          ])
        ]),
        el("td", { style: { padding: "7px 8px", color: "var(--text-muted)" }, text: p.fraccion !== null ? Number(p.fraccion).toFixed(4) : "—" })
      ]);
    });

    const tableWrap = el("div", { className: "table-responsive" }, [
      el("table", { id: "tableFullerProportions", className: "data-table", style: { width: "100%", fontSize: "0.78rem", textAlign: "center" } }, [
        el("thead", {}, [
          el("tr", { style: { background: "rgba(255,255,255,0.03)" } }, [
            el("th", { style: { textAlign: "left", padding: "8px" }, text: "Árido" }),
            el("th", { style: { padding: "8px" }, text: "Fracción / Slot" }),
            el("th", { style: { padding: "8px" }, text: "MG" }),
            el("th", { style: { padding: "8px" }, text: "Proporción Óptima (%)" }),
            el("th", { style: { padding: "8px" }, text: "Fracción (0–1)" })
          ])
        ]),
        el("tbody", {}, propRows)
      ])
    ]);
    resultsContainer.appendChild(tableWrap);

    const chartCanvas = el("canvas", { id: "aridosFullerChartCanvas" });
    const chartWrap = el(
      "div",
      {
        id: "aridosFullerChartWrap",
        style: {
          position: "relative",
          width: "100%",
          height: "310px",
          background: "rgba(255,255,255,0.015)",
          border: "1px solid var(--border-color)",
          borderRadius: "8px",
          padding: "10px"
        }
      },
      [chartCanvas]
    );
    resultsContainer.appendChild(chartWrap);

    requestAnimationFrame(() => {
      renderFullerMixerChart(chartCanvas, d);
      resizeAridosCharts();
    });
  }

  async function handleLoadExample() {
    if (state.loading) return;
    state.loading = true;
    btnLoadExample.disabled = true;
    showStatus("info", "Cargando ejemplo oficial desde FastAPI...");
    const res = await obtenerEjemplosAridos();
    state.loading = false;
    btnLoadExample.disabled = false;

    if (!res.ok || !res.data) {
      showStatus("error", (res.errors && res.errors.join(" · ")) || "No se pudo cargar el ejemplo Fuller.");
      return;
    }

    const exKey = normalizeExampleKeyForCount(state.count);
    const ex = res.data[exKey];
    if (!ex || !Array.isArray(ex.aridos)) {
      showStatus("error", "El ejemplo oficial no contiene datos de áridos.");
      return;
    }

    state.norma = ex.norma || "UNE";
    selectNorma.value = state.norma;
    if (ex.modo) {
      state.modo = ex.modo;
      selectMode.value = ex.modo;
    } else if (state.count === 4) {
      state.modo = "optimizacion";
      selectMode.value = "optimizacion";
    }
    state.dFullerMm = ex.dFullerMm ? String(ex.dFullerMm) : "";
    inputDMax.value = state.dFullerMm;
    state.dIntermedioMm = ex.dIntermedioMm || null;

    state.selectedLotCodes = ["", "", "", ""];
    state.exampleItems = [null, null, null, null];
    ex.aridos.slice(0, state.count).forEach((item, idx) => {
      state.exampleItems[idx] = item;
    });

    renderSlots();
    showStatus(
      "info",
      `Ejemplo cargado (${state.count} áridos · ${ex.norma || "UNE"}). Pulsá «Calcular Mezcla Fuller» para resolver proporciones y graficar.`
    );
  }

  async function handleCalculate() {
    if (state.loading) return;

    const eligibleLots = getEligibleLots();
    const lotsByCode = new Map(eligibleLots.map((l) => [l.code, l]));
    const aridosPayload = [];
    const seenLotCodes = new Set();

    for (let i = 0; i < state.count; i += 1) {
      const code = state.selectedLotCodes[i];
      const ex = state.exampleItems[i];
      if (code) {
        if (seenLotCodes.has(code)) {
          showStatus("error", `El Lote #${code} está repetido. Seleccioná lotes distintos en cada posición.`);
          return;
        }
        seenLotCodes.add(code);
        const lot = lotsByCode.get(code);
        if (!lot) {
          showStatus("error", `El Lote #${code} no tiene una granulometría válida.`);
          return;
        }
        const tamices = lotToTamicesArray(lot);
        if (tamices.length === 0) {
          showStatus("error", `El Lote #${code} no tiene pesos retenidos cargados.`);
          return;
        }
        aridosPayload.push({
          nombre: `#${lot.code} ${lot.label || lot.aggregateType}`,
          slot: lot.aggregateType || DEFAULT_SLOTS[i].key,
          tamices
        });
      } else if (ex) {
        const item = {
          nombre: ex.nombre || DEFAULT_SLOTS[i].title,
          slot: ex.slot || DEFAULT_SLOTS[i].key
        };
        if (ex.mg !== undefined && ex.mg !== null) item.mg = ex.mg;
        if (ex.dMaxMm !== undefined && ex.dMaxMm !== null) item.dMaxMm = ex.dMaxMm;
        if (Array.isArray(ex.tamices)) item.tamices = ex.tamices;
        aridosPayload.push(item);
      } else {
        showStatus("error", `Falta seleccionar un lote con tamizado (o cargar ejemplo) en ${DEFAULT_SLOTS[i].title}.`);
        return;
      }
    }

    const payload = {
      norma: selectNorma.value || "ASTM",
      modo: state.count === 4 && selectMode.value === "analitico" ? "optimizacion" : selectMode.value || "auto",
      aridos: aridosPayload
    };

    const dFullerNum = parseNum(inputDMax.value);
    if (dFullerNum !== null && dFullerNum > 0) {
      payload.dFullerMm = dFullerNum;
    }
    if (state.dIntermedioMm && state.exampleItems.some(Boolean) && state.count === 3) {
      payload.dIntermedioMm = state.dIntermedioMm;
    }

    state.loading = true;
    btnCalculate.disabled = true;
    btnCalculate.textContent = "⏳ Calculando...";
    showStatus("info", "Calculando mezcla óptima en FastAPI...");

    const res = await calcularMezclaFuller(payload);

    state.loading = false;
    btnCalculate.disabled = false;
    btnCalculate.textContent = "⚙️ Calcular Mezcla Fuller";

    if (!res.ok) {
      showStatus("error", (res.errors && res.errors.join(" · ")) || "No se pudo calcular la mezcla Fuller.");
      resultsContainer.style.display = "none";
      return;
    }

    state.lastResponse = res;
    showStatus("success", `Mezcla calculada (${METODO_LABELS[res.data?.metodoUsado] || res.data?.metodoUsado}).`);
    renderResults(res);
  }

  selectCount.addEventListener("change", (e) => {
    const nextCount = parseInt(e.target.value, 10) || 3;
    state.count = Math.min(4, Math.max(2, nextCount));
    if (state.count === 4 && selectMode.value === "analitico") {
      selectMode.value = "optimizacion";
      state.modo = "optimizacion";
      showStatus("info", "Para 4 áridos se activó Optimización restringida (el método analítico exacto admite 2 o 3 áridos).");
    }
    renderSlots();
  });

  selectMode.addEventListener("change", (e) => {
    state.modo = e.target.value || "auto";
    if (state.count === 4 && state.modo === "analitico") {
      selectMode.value = "optimizacion";
      state.modo = "optimizacion";
      showStatus("warn", "Con 4 áridos el modo analítico exacto no aplica; se mantiene Optimización restringida.");
    }
  });

  selectNorma.addEventListener("change", (e) => {
    state.norma = e.target.value || "ASTM";
  });

  btnRefreshLots.addEventListener("click", () => {
    renderSlots();
    showStatus("info", "Lista de lotes actualizada.");
  });
  btnLoadExample.addEventListener("click", handleLoadExample);
  btnCalculate.addEventListener("click", handleCalculate);

  if (typeof window !== "undefined") {
    window.addEventListener("aridos:lotes-actualizados", () => renderSlots());
  }

  renderSlots();

  body.append(controlsGrid, slotsContainer, actionsRow, statusBanner, resultsContainer);
  panel.append(header, body);
  mountNode.appendChild(panel);

  return {
    reloadLots: renderSlots,
    loadExample: handleLoadExample,
    calculate: handleCalculate
  };
}

function initAridosFullerPanel() {
  if (typeof document === "undefined") return;
  const mount = () => {
    const node = document.getElementById("aridosFullerPanelMount");
    if (node && !node.dataset.fullerMounted) {
      node.dataset.fullerMounted = "1";
      const api = mountAridosFullerPanel(node);
      if (typeof window !== "undefined") {
        window.AridosFuller = api;
      }
    }
  };
  const register = () => registerTabInit("laboratorio-aridos", [mount]);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", register);
  } else {
    register();
  }
}

initAridosFullerPanel();
