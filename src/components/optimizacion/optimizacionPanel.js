/**
 * Controlador de 5. Optimización y Carbono (#tab-optimizacion-ia).
 * - Cero cálculos en el frontend (consume /api/optimizacion/* vía optimizacionApi.js).
 * - Cero innerHTML y cero alert() (construcción DOM segura vía createElement + textContent).
 * - Gráficos Chart.js para evolución por edad, sensibilidad local Δ MPa, Pareto y Calibración OLS.
 * - Persistencia en Supabase (lab_records, disciplina='hormigon') y respaldo JSON <= 5 MB.
 */

import { registerTabInit } from "../../lib/lazyInit.js";
import {
  calibrarCurvaPlanta,
  optimizarParetoMezcla,
  predecirResistenciaMezcla
} from "../../lib/optimizacionApi.js";
import {
  clearPlantLocation,
  getPlantRoute,
  getSiteLocation,
  subscribeSiteLocation
} from "../../lib/siteLocation.js";
import {
  getValidatedOptimizedMix,
  setValidatedOptimizedMix,
  subscribeValidatedOptimizedMix
} from "../../lib/optimizedMixBridge.js";
import {
  ACTIVE_CALIBRATION_EVENT,
  buildOptimizacionBackupPayload,
  deleteOptimizacionRecordAsync,
  extractProbetasSamplesForCalibration,
  fetchOptimizacionRecordsAsync,
  getActiveCalibrationLocal,
  importOptimizacionBackupJson,
  loadLocalOptimizacionStore,
  OPTIMIZACION_HISTORY_EVENT,
  saveLocalOptimizacionStore,
  saveOptimizacionRecordAsync,
  setActiveCalibrationLocal,
  subscribeOptimizacionAuthChanges,
  syncLocalOptimizacionToCloudAsync,
  validateOptimizacionBackupFile
} from "./optimizacionHistoryStore.js";

const CIRSOC_EXPOSURES = [
  ["A1", "A1 - Interior seco / sin agresividad"],
  ["A2", "A2 - Humedad media / protegido"],
  ["A3", "A3 - Severa / ciclos humedad-secado"],
  ["CL1", "CL1 - Cloruros no marinos moderado"],
  ["CL2", "CL2 - Cloruros severos / gas Cl₂"],
  ["M1", "M1 - Marina aérea"],
  ["M2", "M2 - Marina sumergida"],
  ["M3", "M3 - Marina mareas / salpicaduras"],
  ["C1", "C1 - Congelación y deshielo moderado"],
  ["C2", "C2 - Congelación severa con sales"],
  ["Q1", "Q1 - Ataque químico leve"],
  ["Q2", "Q2 - Sulfatos / químico moderado"],
  ["Q3", "Q3 - Químico muy fuerte (≥ 380 kg/m³)"],
  ["Q4", "Q4 - Ácido biogénico cloacal (≥ 380 kg/m³)"]
];

const CODE21_EXPOSURES = [
  ["X0", "X0 - Sin riesgo"],
  ["XC1", "XC1 - Carbonatación seca"],
  ["XC2", "XC2 - Carbonatación húmeda"],
  ["XC3", "XC3 - Humedad moderada"],
  ["XC4", "XC4 - Cíclico húmedo/seco"],
  ["XD1", "XD1 - Cloruros moderado"],
  ["XD2", "XD2 - Cloruros húmedo"],
  ["XD3", "XD3 - Cloruros cíclico"],
  ["XS1", "XS1 - Marino aéreo"],
  ["XS2", "XS2 - Marino sumergido"],
  ["XS3", "XS3 - Carrera mareas"],
  ["XF1", "XF1 - Hielo moderado"],
  ["XF2", "XF2 - Hielo con sales"],
  ["XF3", "XF3 - Hielo saturado"],
  ["XF4", "XF4 - Hielo sat. con sales"],
  ["XA1", "XA1 - Químico débil"],
  ["XA2", "XA2 - Químico medio"],
  ["XA3", "XA3 - Químico fuerte"],
  ["XM1", "XM1 - Erosión moderada"],
  ["XM2", "XM2 - Erosión intensa"],
  ["XM3", "XM3 - Erosión extrema"]
];

const TIPO_LABELS = {
  evaluacion_carbono_epd: "Carbono EPD & Predictor",
  optimizacion_pareto: "Pareto Costo / CO₂",
  calibracion_planta: "Calibración OLS"
};

function domEl(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "text") node.textContent = String(v ?? "");
    else if (k === "className") node.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  for (const child of children) {
    if (child !== null && child !== undefined) {
      node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }
  return node;
}

function clearEl(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

function parseDec(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  const s = String(val).trim().replace(",", ".");
  if (!s) return fallback;
  const num = Number(s);
  return Number.isFinite(num) ? num : fallback;
}

function getEl(id) {
  return typeof document !== "undefined" ? document.getElementById(id) : null;
}

function renderAlertList(container, messages = [], type = "warning") {
  if (!container) return;
  clearEl(container);
  const list = Array.isArray(messages) ? messages.filter((m) => String(m || "").trim()) : [];
  if (list.length === 0) {
    container.style.display = "none";
    return;
  }
  container.style.display = "flex";
  list.forEach((msg) => {
    container.appendChild(domEl("div", { className: `alert-card alert-${type}`, style: { margin: "0" }, text: String(msg) }));
  });
}

function initOptimizacionPanel() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!getEl("tab-optimizacion-ia")) return;

  let lastPredictResult = null;
  let lastPredictInput = null;
  let lastPredictWarnings = [];
  let lastParetoResult = null;
  let lastParetoInput = null;
  let lastParetoWarnings = [];
  let lastCalResult = null;
  let lastCalSamples = null;
  let lastCalWarnings = [];
  let currentRecords = [];
  let calibrationRows = [
    { etiqueta: "M-1", wc: "0.42", edad_dias: "28", fcm_28d: "42.5", aire_pct: "1.5" },
    { etiqueta: "M-2", wc: "0.52", edad_dias: "28", fcm_28d: "31.0", aire_pct: "1.5" }
  ];

  let ageChart = null;
  let sensChart = null;
  let paretoChart = null;
  let calChart = null;

  function showStatusNotice(msg, isError = false) {
    const box = getEl("optimizacionImportStatusBox");
    if (!box) return;
    box.textContent = msg;
    box.style.display = "block";
    box.style.background = isError ? "rgba(239,68,68,0.12)" : "rgba(16,185,129,0.12)";
    box.style.border = `1px solid ${isError ? "rgba(239,68,68,0.4)" : "rgba(16,185,129,0.4)"}`;
    box.style.color = isError ? "#ef4444" : "var(--accent)";
  }

  function populateExposuresForNorma(norma, preferredVal = null) {
    const sel = getEl("optSelectExposicion");
    if (!sel) return;
    const opts = norma === "CODE_21_UNE" ? CODE21_EXPOSURES : CIRSOC_EXPOSURES;
    clearEl(sel);
    opts.forEach(([val, label]) => {
      sel.appendChild(domEl("option", { value: val, text: label }));
    });
    if (preferredVal && opts.some(([v]) => v === preferredVal)) {
      sel.value = preferredVal;
    }
  }

  function syncActiveCalCheckboxUI() {
    const cal = getActiveCalibrationLocal();
    const chk = getEl("optChkUseActiveCal");
    const lbl = getEl("optLblActiveCalStatus");
    if (!chk || !lbl) return;
    if (cal && cal.k_obra > 0 && cal.b_obra > 0) {
      chk.disabled = false;
      lbl.textContent = `Usar curva calibrada activa: K=${cal.k_obra}, b=${cal.b_obra} (S=${cal.s_planta} MPa)`;
    } else {
      chk.checked = false;
      chk.disabled = true;
      lbl.textContent = "Sin calibración local OLS activa (se usará Abrams estándar)";
    }
  }

  function switchSubtab(idx) {
    const btns = ["subtabOptBtnPredict", "subtabOptBtnPareto", "subtabOptBtnCalibrate"].map(getEl);
    const panes = ["subtabOptContentPredict", "subtabOptContentPareto", "subtabOptContentCalibrate"].map(getEl);
    btns.forEach((b, i) => {
      if (!b) return;
      const active = i === idx;
      b.classList.toggle("active", active);
      b.style.color = active ? "var(--accent)" : "var(--text-muted)";
      b.style.borderBottomColor = active ? "var(--accent)" : "transparent";
    });
    panes.forEach((p, i) => {
      if (p) p.style.display = i === idx ? "flex" : "none";
    });
  }

  function readMixFormPayload() {
    const tipo = getEl("optSelectIramCement")?.value || "CPC";
    const factorCustom = parseDec(getEl("optInputCustomFactor")?.value, null);
    const gwpReal = parseDec(getEl("optInputGwpReal")?.value, null);
    const useCal = Boolean(getEl("optChkUseActiveCal")?.checked);
    const cal = useCal ? getActiveCalibrationLocal() : null;
    const expVal = getEl("optSelectExposicion")?.value || "";

    return {
      cemento_kg: parseDec(getEl("optInputCement")?.value, 340),
      escoria_kg: parseDec(getEl("optInputEscoria")?.value, 0),
      ceniza_kg: parseDec(getEl("optInputCeniza")?.value, 0),
      humo_silice_kg: parseDec(getEl("optInputSilica")?.value, 0),
      agua_kg: parseDec(getEl("optInputWater")?.value, 175),
      superplastificante_kg: parseDec(getEl("optInputSp")?.value, 0),
      agregado_fino_kg: parseDec(getEl("optInputSand")?.value, 780),
      agregado_grueso_kg: parseDec(getEl("optInputCoarse")?.value, 1020),
      edad_dias: parseDec(getEl("optInputAge")?.value, 28),
      aire_pct: parseDec(getEl("optInputAir")?.value, 1.5),
      temp_c: parseDec(getEl("optInputTemp")?.value, 20),
      tiempo_transito_min: parseDec(getEl("optInputTransit")?.value, 20),
      norma: getEl("optSelectNorma")?.value || "CIRSOC_201",
      clases_exposicion: expVal ? [expVal] : null,
      cement_category: getEl("optSelectCementCat")?.value || "CPC40",
      tipo_cemento: tipo,
      ...(tipo === "CUSTOM" && factorCustom !== null ? { factor_custom: factorCustom } : {}),
      perfil_transporte: getEl("optSelectTransport")?.value || "medio",
      ...(gwpReal !== null && gwpReal > 0 ? { gwp_real_planta: gwpReal } : {}),
      ...(cal ? { k_obra: cal.k_obra, b_obra: cal.b_obra, std_dev_s: cal.s_planta } : {})
    };
  }

  function setMixFormValues(vals) {
    const map = {
      optInputCement: vals.cemento_kg,
      optInputEscoria: vals.escoria_kg,
      optInputCeniza: vals.ceniza_kg,
      optInputSilica: vals.humo_silice_kg ?? 0,
      optInputWater: vals.agua_kg,
      optInputSp: vals.superplastificante_kg,
      optInputSand: vals.agregado_fino_kg,
      optInputCoarse: vals.agregado_grueso_kg,
      optInputAge: vals.edad_dias ?? 28,
      optInputAir: vals.aire_pct ?? 1.5,
      optInputTemp: vals.temp_c ?? 20,
      optInputTransit: vals.tiempo_transito_min ?? 20
    };
    Object.entries(map).forEach(([id, v]) => {
      const el = getEl(id);
      if (el && v !== undefined && v !== null) el.value = String(v);
    });
    if (vals.cement_category && getEl("optSelectCementCat")) {
      getEl("optSelectCementCat").value = vals.cement_category;
    }
    if (vals.tipo_cemento && getEl("optSelectIramCement")) {
      getEl("optSelectIramCement").value = vals.tipo_cemento;
      const wrap = getEl("optWrapCustomFactor");
      if (wrap) wrap.style.display = vals.tipo_cemento === "CUSTOM" ? "block" : "none";
    }
    if (vals.factor_custom && getEl("optInputCustomFactor")) {
      getEl("optInputCustomFactor").value = String(vals.factor_custom);
    }
    if (vals.perfil_transporte && getEl("optSelectTransport")) {
      getEl("optSelectTransport").value = vals.perfil_transporte;
    }
    if (getEl("optSelectNorma")) {
      const selNorma = getEl("optSelectNorma");
      const activeNorma = selNorma.disabled ? selNorma.value : (vals.norma || selNorma.value);
      if (!selNorma.disabled && vals.norma) {
        selNorma.value = vals.norma;
      }
      const firstCls = (vals.norma === activeNorma && Array.isArray(vals.clases_exposicion))
        ? vals.clases_exposicion[0]
        : null;
      populateExposuresForNorma(activeNorma, firstCls);
    }
  }

  async function runPredictAndCarbon() {
    switchSubtab(0);
    const btn = getEl("btnOptPredecir");
    const errBox = getEl("optPredictErrorBox");
    const warnBox = getEl("optPredictWarningsBox");
    const card = getEl("optPredictResultCard");
    if (errBox) errBox.style.display = "none";

    const payload = readMixFormPayload();
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ Calculando en FastAPI...";
    }

    const res = await predecirResistenciaMezcla(payload);
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Evaluar Carbono y Resistencia (Backend)";
    }

    if (!res.ok || !res.data) {
      if (card) card.style.display = "none";
      if (errBox) {
        errBox.textContent = res.errors?.join(" · ") || "Error al evaluar mezcla en el backend.";
        errBox.style.display = "block";
      }
      renderAlertList(warnBox, res.warnings, "warning");
      return;
    }

    lastPredictResult = res.data;
    lastPredictInput = payload;
    lastPredictWarnings = Array.isArray(res.warnings) ? res.warnings : [];
    const btnSave = getEl("btnOptSaveCarbono");
    if (btnSave) {
      btnSave.dataset.prevDisabled = "0";
      if (window.HormigonProjectConfig?.isGuestMode?.()) {
        btnSave.dataset.guestLocked = "1";
        btnSave.disabled = true;
        btnSave.classList.add("guest-save-disabled");
        btnSave.setAttribute("title", "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube");
      } else {
        btnSave.disabled = false;
      }
    }

    const d = res.data;
    if (card) card.style.display = "flex";
    renderAlertList(warnBox, res.warnings, "warning");

    // Tarjeta Física / Calibrada
    getEl("optFisicoFcmVal").textContent = Number(d.fisico.fcm_28d_mpa).toFixed(1);
    getEl("optFisicoFcVal").textContent = Number(d.fisico.fc_28d_mpa).toFixed(1);
    getEl("optFisicoMetaText").textContent = `${d.fisico.origen === "calibrada_planta" ? "Curva calibrada" : "Abrams estándar"} · a/lig.=${d.ratios.a_ligante} · K=${d.fisico.k_aplicado}`;

    const normBadge = getEl("optNormBadge");
    if (normBadge) {
      normBadge.textContent = d.normativa.cumple_norma ? `✓ Cumple ${d.normativa.norma}` : `⚠️ Revisar ${d.normativa.norma}`;
      normBadge.style.background = d.normativa.cumple_norma ? "rgba(16,185,129,0.16)" : "rgba(245,158,11,0.2)";
      normBadge.style.color = d.normativa.cumple_norma ? "#10b981" : "#f59e0b";
    }

    // Tarjeta ML Yeh + Detalle puntual #2 (badge pegado al número MPa)
    getEl("optMl28dVal").textContent = Number(d.ml_yeh.resistencia_28d_mpa).toFixed(1);
    const mlWarnBadge = getEl("optMlWarningBadge");
    if (mlWarnBadge) {
      if (d.ml_yeh.ml_es_referencial) {
        mlWarnBadge.textContent = "⚠️ Solo referencial (sin LC3/sílice en dataset UCI)";
        mlWarnBadge.style.background = "rgba(245,158,11,0.22)";
        mlWarnBadge.style.color = "#f59e0b";
      } else if (!d.ml_yeh.en_dominio) {
        mlWarnBadge.textContent = "⚠️ Extrapolación fuera de dominio UCI";
        mlWarnBadge.style.background = "rgba(239,68,68,0.2)";
        mlWarnBadge.style.color = "#ef4444";
      } else {
        mlWarnBadge.textContent = `✓ En dominio (${Math.round(d.ml_yeh.confiabilidad_dominio * 100)}%)`;
        mlWarnBadge.style.background = "rgba(16,185,129,0.16)";
        mlWarnBadge.style.color = "#10b981";
      }
    }
    const fueraTxt = Array.isArray(d.ml_yeh.variables_fuera_dominio) && d.ml_yeh.variables_fuera_dominio.length > 0
      ? ` · Fuera: ${d.ml_yeh.variables_fuera_dominio.join(", ")}`
      : "";
    getEl("optMlMetaText").textContent = `A ${d.ml_yeh.edad_evaluada_dias} d: ${d.ml_yeh.resistencia_edad_mpa} MPa${fueraTxt}`;

    // Tarjeta Carbono EPD
    const carb = d.carbono;
    if (carb) {
      getEl("optEpdGwpVal").textContent = Number(carb.gwp_kg_co2_m3).toFixed(1);
      getEl("optEpdIntensityVal").textContent = Number(carb.intensidad_kg_co2_por_mpa).toFixed(2);
      const sem = getEl("optEpdSemaforoBadge");
      if (sem) {
        sem.textContent = carb.semaforo.etiqueta;
        const cMap = { green: "#10b981", blue: "#60a5fa", amber: "#f59e0b", red: "#ef4444" };
        sem.style.background = "rgba(255,255,255,0.06)";
        sem.style.color = cMap[carb.semaforo.color] || "var(--accent)";
      }
      const diff = carb.benchmark_epd.diferencia_vs_mediana_pct;
      getEl("optEpdBenchText").textContent = `${carb.benchmark_epd.clase}: P20=${carb.benchmark_epd.p20_bajo_carbono} | P50=${carb.benchmark_epd.p50_mediana} | P80=${carb.benchmark_epd.p80_alto_carbono} (${diff > 0 ? "+" : ""}${diff}%)`;
      getEl("optEpdBreakdownText").textContent = `A1 Cemento: ${carb.desglose.a1_cemento} · Adiciones: ${carb.desglose.a1_adiciones} · Áridos/SP: ${carb.desglose.a1_aridos_agua_aditivos} · A2-A3: ${carb.desglose.a2_a3_transporte_planta} kg CO₂/m³`;
      renderOptA4Extension(carb.gwp_kg_co2_m3);
    }

    // Gráficos Chart.js
    if (typeof window.Chart === "function") {
      if (ageChart) ageChart.destroy();
      const ctxAge = getEl("optAgeChart")?.getContext("2d");
      if (ctxAge) {
        if (typeof window.Chart.getChart === "function") window.Chart.getChart(ctxAge.canvas)?.destroy();
        ageChart = new window.Chart(ctxAge, {
          type: "line",
          data: {
            labels: d.curva_edades.map((pt) => `${pt.edad_dias}d`),
            datasets: [
              {
                label: "Curva Física / Calibrada",
                data: d.curva_edades.map((pt) => pt.fisico_mpa),
                borderColor: "#10b981",
                tension: 0.25
              },
              {
                label: "ML Yeh (UCI)",
                data: d.curva_edades.map((pt) => pt.ml_yeh_mpa),
                borderColor: "#60a5fa",
                borderDash: [4, 4],
                tension: 0.25
              }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false }
        });
      }

      if (sensChart) sensChart.destroy();
      const ctxSens = getEl("optSensitivityChart")?.getContext("2d");
      if (ctxSens) {
        if (typeof window.Chart.getChart === "function") window.Chart.getChart(ctxSens.canvas)?.destroy();
        sensChart = new window.Chart(ctxSens, {
          type: "bar",
          data: {
            labels: d.sensibilidad_local_mpa.map((s) => s.variable),
            datasets: [
              {
                label: "Δ MPa",
                data: d.sensibilidad_local_mpa.map((s) => s.delta_mpa),
                backgroundColor: d.sensibilidad_local_mpa.map((s) =>
                  s.delta_mpa >= 0 ? "rgba(16,185,129,0.75)" : "rgba(239,68,68,0.75)"
                )
              }
            ]
          },
          options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
          }
        });
      }
    }
  }

  function renderValidatedMixBanner(staged = getValidatedOptimizedMix()) {
    const bar = getEl("optValidatedMixStatusBar");
    const txt = getEl("optValidatedMixStatusText");
    if (!bar || !txt) return;
    if (!staged || !staged.candidate) {
      bar.style.display = "none";
      return;
    }
    const c = staged.candidate;
    txt.textContent = `✓ Mezcla validada para Diseño: ${c.estrategia || "Pareto"} · ${Math.round(c.ligante_total_kg || c.cemento_kg || 0)} kg/m³ · a/c ${Number(c.wc || 0).toFixed(2)} · ${Number(c.gwp_kg_co2_m3 || 0).toFixed(1)} kg CO₂/m³. Habilitada en Laboratorio de Hormigón.`;
    bar.style.display = "flex";
  }

  async function runParetoOptimization() {
    const btn = getEl("btnOptPareto");
    const warnBox = getEl("optParetoWarningsBox");
    const card = getEl("optParetoResultCard");
    const base = readMixFormPayload();
    const maxGwp = parseDec(getEl("optParetoMaxGwp")?.value, null);
    const maxCost = parseDec(getEl("optParetoMaxCost")?.value, null);

    const payload = {
      target_fck_mpa: parseDec(getEl("optParetoTargetFck")?.value, 30),
      norma: base.norma,
      clases_exposicion: base.clases_exposicion,
      cement_category: base.cement_category,
      tipo_cemento: base.tipo_cemento,
      ...(base.factor_custom ? { factor_custom: base.factor_custom } : {}),
      perfil_transporte: base.perfil_transporte,
      aire_pct: base.aire_pct,
      ...(base.k_obra ? { k_obra: base.k_obra, b_obra: base.b_obra, std_dev_s: base.std_dev_s } : {}),
      permitir_escoria: Boolean(getEl("optParetoAllowEscoria")?.checked),
      permitir_ceniza: Boolean(getEl("optParetoAllowCeniza")?.checked),
      max_adicion_pct: parseDec(getEl("optParetoMaxAddPct")?.value, 35),
      perfil_topsis: getEl("optParetoPerfilTopsis")?.value || "equilibrado",
      ...(maxGwp !== null && maxGwp > 0 ? { max_gwp: maxGwp } : {}),
      ...(maxCost !== null && maxCost > 0 ? { max_cost: maxCost } : {}),
      costos: {
        cemento: parseDec(getEl("optCostCement")?.value, 210),
        escoria: parseDec(getEl("optCostEscoria")?.value, 95),
        ceniza_volante: parseDec(getEl("optCostCeniza")?.value, 75),
        agua: 1.5,
        superplastificante: 2800,
        agregado_grueso: 24,
        agregado_fino: 22
      }
    };

    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ Optimizando frente Pareto...";
    }
    const res = await optimizarParetoMezcla(payload);
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Calcular Frente Real de Pareto";
    }

    if (!res.ok || !res.data) {
      if (card) card.style.display = "none";
      renderAlertList(warnBox, res.errors?.length ? res.errors : ["Error en optimización Pareto."], "error");
      return;
    }

    lastParetoResult = res.data;
    lastParetoInput = payload;
    lastParetoWarnings = Array.isArray(res.warnings) ? res.warnings : [];
    const btnSave = getEl("btnOptSavePareto");
    if (btnSave) {
      btnSave.dataset.prevDisabled = "0";
      if (window.HormigonProjectConfig?.isGuestMode?.()) {
        btnSave.dataset.guestLocked = "1";
        btnSave.disabled = true;
        btnSave.classList.add("guest-save-disabled");
        btnSave.setAttribute("title", "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube");
      } else {
        btnSave.disabled = false;
      }
    }

    renderAlertList(warnBox, res.warnings, res.data.factible ? "info" : "warning");
    if (!res.data.factible || !res.data.pareto_front.length) {
      if (card) card.style.display = "none";
      return;
    }

    if (card) card.style.display = "flex";
    const tbody = getEl("optParetoTableBody");
    if (tbody) {
      clearEl(tbody);
      res.data.topsis_ranking.forEach((cand) => {
        const validateBtn = domEl("button", {
          type: "button",
          className: "btn btn-primary btn-xs",
          "data-action": "validate-opt-mix",
          style: { fontSize: "0.7rem", padding: "3px 8px", cursor: "pointer" },
          text: "✓ Validar y habilitar para Diseño",
          onClick: () => {
            const staged = setValidatedOptimizedMix({
              candidate: cand,
              meta: {
                norma: payload.norma,
                cement_category: payload.cement_category,
                tipo_cemento: payload.tipo_cemento,
                factor_custom: payload.factor_custom,
                perfil_transporte: payload.perfil_transporte
              }
            });
            renderValidatedMixBanner(staged);
            showStatusNotice(
              `Mezcla "${cand.estrategia}" validada y habilitada. Pasá a Laboratorio de Hormigón para aplicarla directamente al diseño activo.`
            );
          }
        });

        tbody.appendChild(
          domEl("tr", { style: { borderBottom: "1px solid var(--border-color)" } }, [
            domEl("td", { text: cand.estrategia }),
            domEl("td", { text: `${Math.round(cand.ligante_total_kg)} kg` }),
            domEl("td", { text: Number(cand.wc).toFixed(2) }),
            domEl("td", { text: `${Number(cand.fcm_28d_mpa).toFixed(1)} MPa` }),
            domEl("td", { text: `${Number(cand.gwp_kg_co2_m3).toFixed(1)} kg` }),
            domEl("td", { text: `$${Math.round(cand.costo_m3).toLocaleString("es-AR")}` }),
            domEl("td", { text: `${Math.round(Number(cand.topsis_score) * 100)}%` }),
            domEl("td", {}, [validateBtn])
          ])
        );
      });
    }

    if (typeof window.Chart === "function") {
      if (paretoChart) paretoChart.destroy();
      const ctx = getEl("optParetoScatterChart")?.getContext("2d");
      if (ctx) {
        if (typeof window.Chart.getChart === "function") window.Chart.getChart(ctx.canvas)?.destroy();
        paretoChart = new window.Chart(ctx, {
          type: "scatter",
          data: {
            datasets: [
              {
                label: "Frente Real Pareto",
                data: res.data.pareto_front.map((p) => ({ x: p.costo_m3, y: p.gwp_kg_co2_m3 })),
                backgroundColor: "rgba(96, 165, 250, 0.7)",
                pointRadius: 5
              },
              {
                label: "Top TOPSIS",
                data: res.data.topsis_ranking.slice(0, 3).map((p) => ({ x: p.costo_m3, y: p.gwp_kg_co2_m3 })),
                backgroundColor: "#10b981",
                pointRadius: 8
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { title: { display: true, text: "Costo ($/m³)" } },
              y: { title: { display: true, text: "GWP (kg CO₂-eq/m³)" } }
            }
          }
        });
      }
    }
  }

  function renderCalSamplesTable() {
    const tbody = getEl("optCalSamplesBody");
    if (!tbody) return;
    clearEl(tbody);
    calibrationRows.forEach((row, idx) => {
      const FIELD_CONFIG = {
        wc: { inputmode: "decimal", placeholder: "ej. 0,45 · 0,2–1,5" },
        fcm_28d: { inputmode: "decimal", placeholder: "ej. 34,5 · >0–150" },
        aire_pct: { inputmode: "decimal", placeholder: "ej. 1,5 · 0–25" },
        etiqueta: { inputmode: "text", placeholder: "ej. Pastón 1" }
      };
      const makeCellInput = (field) => {
        const cfg = FIELD_CONFIG[field] || { inputmode: "text", placeholder: "" };
        return domEl("input", {
          type: "text",
          inputmode: cfg.inputmode,
          placeholder: cfg.placeholder,
          className: "form-input",
          value: row[field],
          style: { height: "26px", fontSize: "0.74rem", textAlign: "center", padding: "2px 4px" },
          onInput: (e) => {
            calibrationRows[idx][field] = e.target.value;
          }
        });
      };

      const delBtn = domEl("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "×",
        style: { padding: "2px 7px", cursor: "pointer" },
        onClick: () => {
          calibrationRows.splice(idx, 1);
          renderCalSamplesTable();
        }
      });

      const ageSelect = domEl(
        "select",
        {
          className: "form-select",
          style: { height: "26px", fontSize: "0.72rem", padding: "1px 4px", minWidth: "56px" },
          onChange: (e) => {
            calibrationRows[idx].edad_dias = e.target.value;
          }
        },
        [
          domEl("option", { value: "28", text: "28 d" }),
          domEl("option", { value: "14", text: "14 d" }),
          domEl("option", { value: "7", text: "7 d" })
        ]
      );
      ageSelect.value = ["7", "14", "28"].includes(String(row.edad_dias || "28"))
        ? String(row.edad_dias || "28")
        : "28";

      tbody.appendChild(
        domEl("tr", {}, [
          domEl("td", {}, [makeCellInput("etiqueta")]),
          domEl("td", {}, [makeCellInput("wc")]),
          domEl("td", {}, [ageSelect]),
          domEl("td", {}, [makeCellInput("fcm_28d")]),
          domEl("td", {}, [makeCellInput("aire_pct")]),
          domEl("td", {}, [delBtn])
        ])
      );
    });
  }

  async function runCalibrationOLS() {
    const warnBox = getEl("optCalWarningsBox");
    const card = getEl("optCalResultCard");
    const muestras = calibrationRows
      .map((r, i) => ({
        etiqueta: String(r.etiqueta || `M-${i + 1}`).trim(),
        wc: parseDec(r.wc, null),
        edad_dias: parseDec(r.edad_dias, 28) ?? 28,
        fcm_28d: parseDec(r.fcm_28d, null),
        aire_pct: parseDec(r.aire_pct, 1.5)
      }))
      .filter((m) => m.wc !== null && m.fcm_28d !== null);

    if (muestras.length === 0) {
      renderAlertList(warnBox, ["Cargá roturas válidas en la tabla antes de calibrar."], "warning");
      if (card) card.style.display = "none";
      return;
    }

    const payload = {
      muestras,
      ridge_lambda: parseDec(getEl("optCalRidge")?.value, 0.0) ?? 0.0,
      zona_region: getEl("optCalZona")?.value || "",
      cemento_iram: getEl("optCalCemento")?.value || ""
    };

    const res = await calibrarCurvaPlanta(payload);
    if (!res.ok || !res.data) {
      renderAlertList(warnBox, res.errors?.length ? res.errors : ["Error en calibración OLS."], "error");
      if (card) card.style.display = "none";
      return;
    }

    lastCalResult = res.data;
    lastCalSamples = payload;
    lastCalWarnings = Array.isArray(res.warnings) ? res.warnings : [];
    const btnSave = getEl("btnOptCalSaveActivate");
    if (btnSave) {
      const canSave = Boolean(res.data.calibrado);
      btnSave.dataset.prevDisabled = canSave ? "0" : "1";
      if (window.HormigonProjectConfig?.isGuestMode?.()) {
        btnSave.dataset.guestLocked = "1";
        btnSave.disabled = true;
        btnSave.classList.add("guest-save-disabled");
        btnSave.setAttribute("title", "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube");
      } else {
        btnSave.disabled = !canSave;
      }
    }

    renderAlertList(warnBox, res.warnings, res.data.calibrado ? "info" : "warning");
    if (!res.data.calibrado) {
      if (card) card.style.display = "none";
      return;
    }

    if (card) card.style.display = "flex";
    const d = res.data;
    const summaryEl = getEl("optCalMetricsSummary");
    if (summaryEl) {
      summaryEl.textContent = `N=${d.n_muestras} (${d.n_wc_distintos} a/c distintos) · K_obra=${d.k_obra} · b_obra=${d.b_obra} · S_planta=${d.s_planta} MPa · RMSE=${d.rmse_mpa} · R²=${d.r2}${d.loo_cv ? ` · LOO-CV RMSE=${d.loo_cv.rmse_mpa} MPa` : ""}`;
    }

    if (typeof window.Chart === "function") {
      if (calChart) calChart.destroy();
      const ctx = getEl("optCalibracionChart")?.getContext("2d");
      if (ctx) {
        if (typeof window.Chart.getChart === "function") window.Chart.getChart(ctx.canvas)?.destroy();
        calChart = new window.Chart(ctx, {
          type: "scatter",
          data: {
            datasets: [
              {
                label: "Roturas observadas (MPa)",
                data: d.residuos.map((r) => ({ x: r.wc, y: r.fcm_observada_mpa })),
                backgroundColor: "#f59e0b",
                pointRadius: 5
              },
              {
                label: "Curva OLS calibrada",
                type: "line",
                data: d.curva_ajustada.map((c) => ({ x: c.wc, y: c.fcm_mpa })),
                borderColor: "#10b981",
                tension: 0.25,
                pointRadius: 0
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { title: { display: true, text: "Relación a/c" } },
              y: { title: { display: true, text: "f'cm 28d (MPa)" } }
            }
          }
        });
      }
    }
  }

  async function refreshHistory() {
    const filter = getEl("optHistoryFilterSelect")?.value || "all";
    const res = await fetchOptimizacionRecordsAsync({
      tipo_ensayo: filter === "all" ? null : filter
    });
    currentRecords = res.records || [];

    const statusText = getEl("optimizacionCloudStatusText");
    const syncBtn = getEl("btnSyncOptCloud");
    const pendingCount = loadLocalOptimizacionStore().records.filter((r) => !r.cloud_id).length;
    if (statusText) {
      statusText.textContent = res.auth.loggedIn
        ? `Conectado como ${res.auth.email || "usuario"} · ${currentRecords.length} registro(s)`
        : `Modo local (${currentRecords.length} registro(s)). Iniciá sesión para respaldar en Supabase.`;
    }
    if (syncBtn) {
      syncBtn.style.display = res.auth.loggedIn && pendingCount > 0 ? "inline-flex" : "none";
      syncBtn.textContent = `☁️ Sincronizar pendientes (${pendingCount})`;
    }

    const tbody = getEl("optHistoryTableBody");
    if (!tbody) return;
    clearEl(tbody);

    if (currentRecords.length === 0) {
      tbody.appendChild(
        domEl("tr", {}, [
          domEl("td", {
            colspan: "6",
            style: { textAlign: "center", color: "var(--text-muted)", padding: "12px" },
            text: "Aún no hay evaluaciones, optimizaciones Pareto ni calibraciones guardadas."
          })
        ])
      );
      return;
    }

    currentRecords.forEach((rec) => {
      let summary = "—";
      if (rec.tipo_ensayo === "evaluacion_carbono_epd") {
        const gwp = rec.resultados?.carbono?.gwp_kg_co2_m3 ?? rec.resultados?.gwp_kg_co2_m3;
        const fcm = rec.resultados?.fisico?.fcm_28d_mpa;
        summary = `${gwp ?? "—"} kg CO₂/m³ · ${fcm ?? "—"} MPa`;
      } else if (rec.tipo_ensayo === "optimizacion_pareto") {
        const top = rec.resultados?.topsis_ranking?.[0];
        summary = top ? `${top.estrategia} · ${top.gwp_kg_co2_m3} kg CO₂` : "Sin factibles";
      } else if (rec.tipo_ensayo === "calibracion_planta") {
        summary = `K=${rec.resultados?.k_obra ?? "—"}, b=${rec.resultados?.b_obra ?? "—"} (N=${rec.resultados?.n_muestras ?? 0})`;
      }

      const loadBtn = domEl("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "Cargar",
        style: { marginRight: "4px", cursor: "pointer" },
        onClick: () => {
          if (rec.tipo_ensayo === "calibracion_planta" && Array.isArray(rec.inputs?.muestras)) {
            calibrationRows = rec.inputs.muestras.map((m, idx) => ({
              etiqueta: String(m.etiqueta || `M-${idx + 1}`),
              wc: String(m.wc ?? ""),
              edad_dias: String(m.edad_dias ?? "28"),
              fcm_28d: String(m.fcm_28d ?? ""),
              aire_pct: String(m.aire_pct ?? "1.5")
            }));
            renderCalSamplesTable();
            switchSubtab(2);
            runCalibrationOLS();
          } else {
            setMixFormValues(rec.inputs || {});
            switchSubtab(0);
            runPredictAndCarbon();
          }
        }
      });

      const delBtn = domEl("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "Eliminar",
        style: { cursor: "pointer", color: "#ef4444" },
        onClick: async () => {
          await deleteOptimizacionRecordAsync(rec.id);
          await refreshHistory();
        }
      });

      tbody.appendChild(
        domEl("tr", { style: { borderBottom: "1px solid var(--border-color)" } }, [
          domEl("td", { text: rec.code }),
          domEl("td", { text: TIPO_LABELS[rec.tipo_ensayo] || rec.tipo_ensayo }),
          domEl("td", { text: rec.proyecto }),
          domEl("td", { text: summary }),
          domEl("td", { text: rec.sync_status === "synced" ? "☁️ Sincronizado" : "💾 Local" }),
          domEl("td", {}, [loadBtn, delBtn])
        ])
      );
    });
  }

  // Listeners principales
  getEl("subtabOptBtnPredict")?.addEventListener("click", () => switchSubtab(0));
  getEl("subtabOptBtnPareto")?.addEventListener("click", () => switchSubtab(1));
  getEl("subtabOptBtnCalibrate")?.addEventListener("click", () => switchSubtab(2));

  getEl("optSelectNorma")?.addEventListener("change", (e) => {
    populateExposuresForNorma(e.target.value);
  });
  getEl("optSelectIramCement")?.addEventListener("change", (e) => {
    const wrap = getEl("optWrapCustomFactor");
    if (wrap) wrap.style.display = e.target.value === "CUSTOM" ? "block" : "none";
  });

  let transitManualEdited = false;

  function syncProjectNameFromConfig() {
    const inp = getEl("optInputProyecto");
    if (!inp) return;
    const cfgName = window.HormigonProjectConfig?.getProjectConfig?.()?.projectName;
    inp.value = (cfgName && String(cfgName).trim()) || "Proyecto activo";
  }

  function syncTransitFromSiteLocation({ force = false } = {}) {
    const inp = getEl("optInputTransit");
    if (!inp || (!force && transitManualEdited)) return;
    const loc = getSiteLocation();
    const route = getPlantRoute();
    if (loc?.inSitu || route?.method === "in_situ") {
      inp.value = "0";
    } else if (route && Number.isFinite(Number(route.durationMin))) {
      inp.value = String(Math.max(0, Math.round(Number(route.durationMin))));
    }
  }

  function updateSyncedMixSummaryCard() {
    const card = getEl("optSyncedMixSummaryCard");
    if (!card) return;
    const snap = window.getHormigonActiveMixSnapshot?.();
    const setTxt = (id, txt) => {
      const node = getEl(id);
      if (node) node.textContent = String(txt ?? "—");
    };
    const cemVal = parseDec(getEl("optInputCement")?.value, 0);
    const escoria = parseDec(getEl("optInputEscoria")?.value, 0);
    const ceniza = parseDec(getEl("optInputCeniza")?.value, 0);
    const watVal = parseDec(getEl("optInputWater")?.value, 0);
    const ligTot = cemVal + escoria + ceniza;
    const wcVal = ligTot > 0 ? watVal / ligTot : (snap?.wc ?? 0.45);
    const fineVal = parseDec(getEl("optInputSand")?.value, 0);
    const coarseVal = parseDec(getEl("optInputCoarse")?.value, 0);
    const iramCode = getEl("optSelectIramCement")?.value || "CPC";
    const expCode = getEl("optSelectExposicion")?.value || "A1";
    const airVal = parseDec(getEl("optInputAir")?.value, 1.5);

    setTxt("optSumCement", `${Math.round(cemVal)} kg/m³ (${iramCode})${escoria + ceniza > 0 ? ` + SCM ${Math.round(escoria + ceniza)}` : ""}`);
    setTxt("optSumWaterWc", `${Math.round(watVal)} L/m³ · a/c ${Number(wcVal).toFixed(2).replace(".", ",")}`);
    setTxt("optSumAggregates", `Fino ${Math.round(fineVal)} · Grueso ${Math.round(coarseVal)} kg/m³`);
    setTxt("optSumExpAir", `${expCode} · Aire ${Number(airVal).toFixed(1).replace(".", ",")}%`);
  }

  function applyWhatIfModeUI(isWhatIf) {
    const chk = getEl("optChkWhatIfMode");
    const box = getEl("optWhatIfInputsContainer");
    const summaryCard = getEl("optSyncedMixSummaryCard");
    const badge = getEl("optMixSyncBadge");
    if (chk) chk.checked = Boolean(isWhatIf);
    if (box) box.style.display = isWhatIf ? "flex" : "none";
    if (summaryCard) summaryCard.style.display = isWhatIf ? "none" : "grid";
    if (badge) {
      badge.textContent = isWhatIf
        ? "Modo What-If (simulación independiente)"
        : "⚡ Sincronizado con Mezcla Activa";
      badge.style.background = isWhatIf ? "rgba(245, 158, 11, 0.16)" : "rgba(16, 185, 129, 0.16)";
      badge.style.color = isWhatIf ? "#f59e0b" : "#10b981";
    }
  }

  function syncMixFromActiveHormigon() {
    if (getEl("optChkWhatIfMode")?.checked) return;
    const snap = window.getHormigonActiveMixSnapshot?.();
    if (!snap || !(snap.cemento_kg > 0)) {
      updateSyncedMixSummaryCard();
      return;
    }
    setMixFormValues({
      ...snap,
      tipo_cemento: snap.tipo_cemento_iram,
      agregado_fino_kg: Math.round(snap.agregado_fino_kg || 780),
      agregado_grueso_kg: Math.round(snap.agregado_grueso_kg || 1020),
      agua_kg: Math.round(snap.agua_kg || 175),
      tiempo_transito_min: transitManualEdited
        ? parseDec(getEl("optInputTransit")?.value, 20)
        : undefined
    });
    if (getEl("optParetoTargetFck") && snap.resistencia_fc_mpa > 0) {
      getEl("optParetoTargetFck").value = String(Math.round(snap.resistencia_fc_mpa));
    }
    syncTransitFromSiteLocation({ force: false });
    updateSyncedMixSummaryCard();
  }

  getEl("optInputTransit")?.addEventListener("input", () => {
    transitManualEdited = true;
  });

  getEl("optChkWhatIfMode")?.addEventListener("change", (e) => {
    const isWhatIf = Boolean(e.target.checked);
    applyWhatIfModeUI(isWhatIf);
    if (!isWhatIf) {
      syncMixFromActiveHormigon();
    }
  });

  getEl("btnOptImportActiveMix")?.addEventListener("click", () => {
    const snap = window.getHormigonActiveMixSnapshot?.();
    if (!snap || !snap.ready) {
      showStatusNotice("Calculá primero una dosificación en Laboratorio de Hormigón.", true);
      return;
    }
    applyWhatIfModeUI(false);
    transitManualEdited = false;
    setMixFormValues({
      ...snap,
      tipo_cemento: snap.tipo_cemento_iram,
      agregado_fino_kg: snap.agregado_fino_kg,
      agregado_grueso_kg: snap.agregado_grueso_kg
    });
    syncTransitFromSiteLocation({ force: true });
    updateSyncedMixSummaryCard();
    if (getEl("optParetoTargetFck")) {
      getEl("optParetoTargetFck").value = String(Math.round(snap.resistencia_fc_mpa || 30));
    }
    runPredictAndCarbon();
  });

  getEl("btnOptExampleA")?.addEventListener("click", () => {
    applyWhatIfModeUI(true);
    setMixFormValues({
      cemento_kg: 360,
      escoria_kg: 0,
      ceniza_kg: 0,
      humo_silice_kg: 0,
      agua_kg: 180,
      superplastificante_kg: 3.0,
      agregado_grueso_kg: 1020,
      agregado_fino_kg: 780,
      edad_dias: 28,
      aire_pct: 1.5,
      temp_c: 20,
      tiempo_transito_min: 20,
      cement_category: "CPC40",
      tipo_cemento: "CPC"
    });
    updateSyncedMixSummaryCard();
    runPredictAndCarbon();
  });

  getEl("btnOptExampleB")?.addEventListener("click", () => {
    applyWhatIfModeUI(true);
    setMixFormValues({
      cemento_kg: 230,
      escoria_kg: 90,
      ceniza_kg: 60,
      humo_silice_kg: 0,
      agua_kg: 165,
      superplastificante_kg: 6.5,
      agregado_grueso_kg: 1010,
      agregado_fino_kg: 775,
      edad_dias: 28,
      aire_pct: 1.5,
      temp_c: 20,
      tiempo_transito_min: 20,
      cement_category: "CPC40",
      tipo_cemento: "CPC"
    });
    updateSyncedMixSummaryCard();
    runPredictAndCarbon();
  });

  getEl("btnOptPredecir")?.addEventListener("click", runPredictAndCarbon);
  getEl("btnOptSaveCarbono")?.addEventListener("click", async () => {
    if (!lastPredictResult || !lastPredictInput) return;
    const proyecto = getEl("optInputProyecto")?.value || "Obra Personal";
    const saveRes = await saveOptimizacionRecordAsync(
      {
        tipo_ensayo: "evaluacion_carbono_epd",
        mix_name: `${lastPredictInput.cement_category} ${lastPredictInput.cemento_kg}kg`,
        inputs: lastPredictInput,
        resultados: lastPredictResult
      },
      { proyecto }
    );
    showStatusNotice(saveRes.notice || `Evaluación ${saveRes.record.code} guardada en tu cuenta.`);
    await refreshHistory();
  });

  getEl("btnOptPareto")?.addEventListener("click", runParetoOptimization);
  getEl("btnOptSavePareto")?.addEventListener("click", async () => {
    if (!lastParetoResult || !lastParetoInput) return;
    const proyecto = getEl("optInputProyecto")?.value || "Obra Personal";
    const saveRes = await saveOptimizacionRecordAsync(
      {
        tipo_ensayo: "optimizacion_pareto",
        mix_name: `Pareto H-${Math.round(lastParetoInput.target_fck_mpa)}`,
        inputs: lastParetoInput,
        resultados: lastParetoResult
      },
      { proyecto }
    );
    showStatusNotice(saveRes.notice || `Optimización ${saveRes.record.code} guardada.`);
    await refreshHistory();
  });

  getEl("btnOptCalAddRow")?.addEventListener("click", () => {
    calibrationRows.push({
      etiqueta: `M-${calibrationRows.length + 1}`,
      wc: "0.48",
      edad_dias: "28",
      fcm_28d: "35.0",
      aire_pct: "1.5"
    });
    renderCalSamplesTable();
  });

  getEl("btnOptCalExample")?.addEventListener("click", () => {
    calibrationRows = [
      { etiqueta: "E-1", wc: "0.40", edad_dias: "28", fcm_28d: "48.6", aire_pct: "1.5" },
      { etiqueta: "E-2", wc: "0.44", edad_dias: "14", fcm_28d: "39.2", aire_pct: "1.6" },
      { etiqueta: "E-3", wc: "0.48", edad_dias: "7", fcm_28d: "28.6", aire_pct: "1.5" },
      { etiqueta: "E-4", wc: "0.50", edad_dias: "28", fcm_28d: "39.1", aire_pct: "1.4" },
      { etiqueta: "E-5", wc: "0.54", edad_dias: "14", fcm_28d: "31.7", aire_pct: "1.5" },
      { etiqueta: "E-6", wc: "0.58", edad_dias: "7", fcm_28d: "23.0", aire_pct: "1.7" },
      { etiqueta: "E-7", wc: "0.62", edad_dias: "28", fcm_28d: "30.2", aire_pct: "1.5" }
    ];
    renderCalSamplesTable();
    runCalibrationOLS();
  });

  getEl("btnOptCalImportProbetas")?.addEventListener("click", () => {
    const imported = extractProbetasSamplesForCalibration();
    if (imported.length === 0) {
      showStatusNotice("No hay amasadas válidas guardadas en Control de Probetas (Producción y Curado).", true);
      return;
    }
    calibrationRows = imported.map((s) => ({
      etiqueta: s.etiqueta,
      wc: String(s.wc),
      edad_dias: String(s.edad_dias ?? 28),
      fcm_28d: String(s.fcm_28d),
      aire_pct: String(s.aire_pct)
    }));
    renderCalSamplesTable();
    showStatusNotice(`Importadas ${imported.length} amasada(s) desde Control de Probetas.`);
  });

  getEl("btnOptCalRun")?.addEventListener("click", runCalibrationOLS);
  getEl("btnOptCalSaveActivate")?.addEventListener("click", async () => {
    if (!lastCalResult || !lastCalResult.calibrado) return;
    const proyecto = getEl("optInputProyecto")?.value || "Obra Personal";
    const saveRes = await saveOptimizacionRecordAsync(
      {
        tipo_ensayo: "calibracion_planta",
        mix_name: `${lastCalResult.cemento_iram || "Planta"} (${lastCalResult.zona_region || "Local"})`,
        inputs: lastCalSamples || {},
        resultados: lastCalResult
      },
      { proyecto }
    );
    setActiveCalibrationLocal({
      k_obra: lastCalResult.k_obra,
      b_obra: lastCalResult.b_obra,
      s_planta: lastCalResult.s_planta,
      n_muestras: lastCalResult.n_muestras,
      code: saveRes.record.code,
      zona_region: lastCalResult.zona_region,
      cemento_iram: lastCalResult.cemento_iram
    });
    const chk = getEl("optChkUseActiveCal");
    if (chk) {
      chk.disabled = false;
      chk.checked = true;
    }
    syncActiveCalCheckboxUI();
    showStatusNotice(`Curva calibrada ${saveRes.record.code} guardada y activada.`);
    await refreshHistory();
  });

  getEl("optHistoryFilterSelect")?.addEventListener("change", refreshHistory);
  getEl("btnSyncOptCloud")?.addEventListener("click", async () => {
    const syncRes = await syncLocalOptimizacionToCloudAsync();
    showStatusNotice(`Sincronizados: ${syncRes.synced} · Omitidos: ${syncRes.skipped} · Errores: ${syncRes.failed}`, syncRes.failed > 0);
    await refreshHistory();
  });

  getEl("btnExportOptJson")?.addEventListener("click", () => {
    const payload = buildOptimizacionBackupPayload(currentRecords, getActiveCalibrationLocal());
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `respaldo_optimizacion_carbono_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  getEl("btnTriggerImportOptJson")?.addEventListener("click", () => {
    getEl("inputImportOptJson")?.click();
  });

  getEl("inputImportOptJson")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const fileCheck = validateOptimizacionBackupFile(file);
    if (!fileCheck.ok) {
      showStatusNotice(fileCheck.error, true);
      return;
    }
    const text = await file.text();
    const store = loadLocalOptimizacionStore();
    const imp = importOptimizacionBackupJson(text, store.records);
    if (!imp.ok && imp.newRecords.length === 0) {
      showStatusNotice(imp.errors[0] || "Error al importar respaldo JSON.", true);
      return;
    }
    if (imp.newRecords.length > 0) {
      store.records.push(...imp.newRecords);
    }
    if (imp.activeCalibration && !store.activeCalibration) {
      store.activeCalibration = imp.activeCalibration;
    }
    saveLocalOptimizacionStore(store);
    syncActiveCalCheckboxUI();
    showStatusNotice(`Importación: ${imp.imported} agregado(s), ${imp.skippedDuplicates} duplicado(s) omitido(s).`);
    await refreshHistory();
  });

  function renderOptA4Extension(a1a3Value) {
    const block = getEl("optEpdA4Block");
    if (!block) return;
    const loc = getSiteLocation();
    const route = getPlantRoute();
    const baseVal = Number(a1a3Value);
    if (!Number.isFinite(baseVal)) {
      block.style.display = "none";
      return;
    }
    const lbl = getEl("optEpdA4Label");
    const val = getEl("optEpdA4Value");
    const tot = getEl("optEpdA1A4Total");
    if (loc?.inSitu || route?.method === "in_situ") {
      block.style.display = "flex";
      if (lbl) lbl.textContent = "Transporte a obra (A4 — Elaboración in situ en obra, 0,0 km · 0 min):";
      if (val) val.textContent = "0,00 kg CO₂-eq/m³";
      if (tot) tot.textContent = `${baseVal.toFixed(1)} kg CO₂-eq/m³`;
      return;
    }
    if (!route) {
      block.style.display = "none";
      return;
    }
    const a4Val = route.method === "same_site" ? 0 : (Number(route.gwpA4KgCo2M3) || 0);
    const totalVal = baseVal + a4Val;
    block.style.display = "flex";
    if (lbl) {
      lbl.textContent = `Transporte a obra (A4 — Planta → Obra, ${Number(route.distanceKm).toFixed(1)} km · ${route.method === "osrm" ? "OSRM" : route.method === "same_site" ? "Misma ubicación" : "Est. aprox."}):`;
    }
    if (val) val.textContent = `${a4Val > 0 ? "+" : ""}${a4Val.toFixed(2)} kg CO₂-eq/m³`;
    if (tot) tot.textContent = `${totalVal.toFixed(1)} kg CO₂-eq/m³`;
  }

  getEl("btnOptClearPlant")?.addEventListener("click", () => {
    if (typeof window.switchTab === "function") {
      window.switchTab("proyecto-obra");
    } else {
      document.querySelector('.nav-tab[data-tab="proyecto-obra"]')?.click();
    }
  });

  subscribeSiteLocation(() => {
    transitManualEdited = false;
    syncTransitFromSiteLocation({ force: true });
    renderOptA4Extension(lastPredictResult?.carbono?.gwp_kg_co2_m3);
  });

  window.addEventListener("projectConfig:changed", syncProjectNameFromConfig);
  window.addEventListener("hormigon:dosificacion-actualizada", syncMixFromActiveHormigon);
  window.addEventListener("hormigonia:tab-changed", (ev) => {
    if (ev?.detail?.tab === "optimizacion-ia") {
      syncProjectNameFromConfig();
      syncTransitFromSiteLocation({ force: false });
      syncMixFromActiveHormigon();
    }
  });

  window.addEventListener(ACTIVE_CALIBRATION_EVENT, syncActiveCalCheckboxUI);
  window.addEventListener(OPTIMIZACION_HISTORY_EVENT, refreshHistory);
  subscribeOptimizacionAuthChanges(refreshHistory);

  window.OptimizacionPanel = {
    runPredictAndCarbon,
    getSessionSnapshot: () => ({
      proyecto: getEl("optInputProyecto")?.value || "Obra Personal",
      formPayload: readMixFormPayload(),
      predict: lastPredictResult
        ? { data: lastPredictResult, inputs: lastPredictInput, warnings: lastPredictWarnings }
        : null,
      pareto: lastParetoResult
        ? { data: lastParetoResult, inputs: lastParetoInput, warnings: lastParetoWarnings }
        : null,
      calibracion: lastCalResult
        ? { data: lastCalResult, inputs: lastCalSamples, warnings: lastCalWarnings }
        : null
    })
  };

  getEl("btnOptGoToTab3FromValidated")?.addEventListener("click", () => {
    const tabHormigon = document.querySelector('.nav-tab[data-tab="laboratorio-hormigon"]');
    if (tabHormigon) tabHormigon.click();
  });

  subscribeValidatedOptimizedMix((staged) => renderValidatedMixBanner(staged));

  populateExposuresForNorma("CIRSOC_201", "A1");
  syncProjectNameFromConfig();
  applyWhatIfModeUI(false);
  syncTransitFromSiteLocation({ force: true });
  syncMixFromActiveHormigon();
  renderCalSamplesTable();
  syncActiveCalCheckboxUI();
  renderValidatedMixBanner();
  refreshHistory();
}

if (typeof document !== "undefined") {
  const register = () => registerTabInit("optimizacion-ia", [initOptimizacionPanel]);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", register);
  } else {
    register();
  }
}
