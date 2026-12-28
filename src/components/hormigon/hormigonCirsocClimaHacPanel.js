/**
 * Tarjetas CIRSOC 200-24 Etapa 3 para 3. Laboratorio de Hormigón (exclusivo perfil AR):
 * 1. Clima (Tiempo Frío/Cálido) y Evaporación (Cap. 5 / Anexo A5-1)
 * 2. Durabilidad Avanzada (Cloruros/Succión/Consistencia) y Verificador HAC (Cap. 2, 4 y 9.2)
 * Seguridad: Cero innerHTML y cero <input type="number"> (solo DOM API + inputmode="decimal").
 */

import { registerTabInit } from "../../lib/lazyInit.js";
import {
  CIRSOC_CONSISTENCIA_TABLA_4_1_4_2,
  CIRSOC_HAC_EXTENDIDO_9_2,
  calcularEvaporacionSuperficialCirsoc,
  calcularTemperaturaMezclaCirsoc,
  evaluarConsistenciaCirsoc,
  evaluarSuccionYPenetracionCirsoc,
  obtenerTopeClorurosTabla26,
  verificarHacCirsoc
} from "../../lib/cirsoc200_24_clima_hac.js";
import { clearNode, createDecimalInput, el, parseOptionalNumber, renderKpiGrid, renderStatusBox } from "../suelos/domUtils.js";

function fmtAr(val, dec = 2) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
  return Number(val).toFixed(dec).replace(".", ",");
}

function makeField(labelText, ctrlEl, forId) {
  return el("div", { className: "form-group", style: { minWidth: "0" } }, [
    el("label", { for: forId, text: labelText, style: { fontSize: "0.74rem", fontWeight: "700" } }),
    ctrlEl
  ]);
}

function readNumFromEl(id, fallback = 0) {
  const txt = document.getElementById(id)?.textContent ?? document.getElementById(id)?.value ?? "";
  const parsed = parseOptionalNumber(txt);
  return parsed !== undefined && parsed !== null ? parsed : fallback;
}

export function mountHormigonCirsocClimaHacPanel(mountEl) {
  if (!mountEl) return {};
  clearNode(mountEl);

  // ===========================================================================
  // TARJETA 1: CLIMA (TIEMPO FRÍO / CÁLIDO) Y EVAPORACIÓN SUPERFICIAL (Cap. 5)
  // ===========================================================================
  const inPc = createDecimalInput({ id: "cirsocClimaPc", className: "form-input", value: "350", min: "0", max: "1200", step: "5", placeholder: "kg/m³" });
  const inTc = createDecimalInput({ id: "cirsocClimaTc", className: "form-input", value: "28,0", min: "-40", max: "95", step: "0.5", placeholder: "°C" });
  const inPaf = createDecimalInput({ id: "cirsocClimaPaf", className: "form-input", value: "780", min: "0", max: "2500", step: "10", placeholder: "kg/m³" });
  const inTaf = createDecimalInput({ id: "cirsocClimaTaf", className: "form-input", value: "22,0", min: "-40", max: "95", step: "0.5", placeholder: "°C" });
  const inPag = createDecimalInput({ id: "cirsocClimaPag", className: "form-input", value: "1050", min: "0", max: "2500", step: "10", placeholder: "kg/m³" });
  const inTag = createDecimalInput({ id: "cirsocClimaTag", className: "form-input", value: "22,0", min: "-40", max: "95", step: "0.5", placeholder: "°C" });
  const inPafs = createDecimalInput({ id: "cirsocClimaPafs", className: "form-input", value: "20", min: "0", max: "200", step: "1", placeholder: "agua libre arena" });
  const inPags = createDecimalInput({ id: "cirsocClimaPags", className: "form-input", value: "5", min: "0", max: "200", step: "1", placeholder: "agua libre grueso" });
  const inPa = createDecimalInput({ id: "cirsocClimaPa", className: "form-input", value: "155", min: "0", max: "500", step: "5", placeholder: "kg/m³" });
  const inTa = createDecimalInput({ id: "cirsocClimaTa", className: "form-input", value: "20,0", min: "0", max: "95", step: "0.5", placeholder: "°C agua" });
  const inPh = createDecimalInput({ id: "cirsocClimaPh", className: "form-input", value: "0", min: "0", max: "200", step: "5", placeholder: "hielo kg/m³" });
  const inMenorDim = createDecimalInput({ id: "cirsocClimaMenorDim", className: "form-input", value: "40", min: "1", max: "1000", step: "5", placeholder: "cm" });

  const inEvapTa = createDecimalInput({ id: "cirsocEvapTa", className: "form-input", value: "26,0", min: "-18", max: "80", step: "0.5", placeholder: "°C aire" });
  const inEvapHr = createDecimalInput({ id: "cirsocEvapHr", className: "form-input", value: "45", min: "0", max: "100", step: "1", placeholder: "0–100%" });
  const inEvapViento = createDecimalInput({ id: "cirsocEvapViento", className: "form-input", value: "18,0", min: "0", max: "200", step: "1", placeholder: "km/h" });

  const statusClimaBox = el("div", { id: "cirsocClimaStatus", style: { marginTop: "10px" } });
  const kpiClimaBox = el("div", { id: "cirsocClimaResultados", style: { marginTop: "10px" } });

  function runClimaCalc() {
    const tempRes = calcularTemperaturaMezclaCirsoc({
      pc: parseOptionalNumber(inPc.value) ?? 0,
      tc: parseOptionalNumber(inTc.value),
      paf: parseOptionalNumber(inPaf.value) ?? 0,
      taf: parseOptionalNumber(inTaf.value),
      pag: parseOptionalNumber(inPag.value) ?? 0,
      tag: parseOptionalNumber(inTag.value),
      pafs: parseOptionalNumber(inPafs.value) ?? 0,
      pags: parseOptionalNumber(inPags.value) ?? 0,
      pa: parseOptionalNumber(inPa.value) ?? 0,
      ta: parseOptionalNumber(inTa.value),
      ph: parseOptionalNumber(inPh.value) ?? 0,
      menorDimensionCm: parseOptionalNumber(inMenorDim.value)
    });

    if (!tempRes.ok) {
      clearNode(kpiClimaBox);
      renderStatusBox(statusClimaBox, { errors: tempRes.errors });
      return;
    }

    const th = tempRes.data.tempMezclaC;
    const evapRes = calcularEvaporacionSuperficialCirsoc({
      thC: th,
      taC: parseOptionalNumber(inEvapTa.value),
      hrPct: parseOptionalNumber(inEvapHr.value),
      vientoKmh: parseOptionalNumber(inEvapViento.value)
    });

    if (!evapRes.ok) {
      clearNode(kpiClimaBox);
      renderStatusBox(statusClimaBox, { errors: evapRes.errors });
      return;
    }

    const dT = tempRes.data;
    const dE = evapRes.data;
    const warnings = [...(tempRes.warnings || []), ...(evapRes.warnings || [])];

    renderStatusBox(statusClimaBox, {
      warnings,
      successMsg: `T mezcla = ${fmtAr(dT.tempMezclaC, 1)} °C · Tasa de evaporación E = ${fmtAr(dE.evaporacionKgM2H, 2)} kg/m²·h (${dE.nivelRiesgo.toUpperCase()}).`
    });

    renderKpiGrid(kpiClimaBox, [
      {
        label: "Temperatura Hormigón Fresco (T)",
        value: fmtAr(dT.tempMezclaC, 1),
        unit: "°C",
        subtext: `Frío ≥ ${fmtAr(dT.tMinFrioC, 0)} °C (Tabla 5.1) · Cálido ≤ ${fmtAr(dT.tMaxCalidoC, 0)} °C`,
        tone: dT.cumpleTiempoFrio && dT.cumpleTiempoCalido ? "success" : "warning"
      },
      {
        label: "Velocidad de Evaporación (Ec. 5-4)",
        value: fmtAr(dE.evaporacionKgM2H, 2),
        unit: "kg/m²·h",
        subtext: dE.nivelRiesgo === "critico" ? "CRÍTICO ≥ 1,0" : dE.nivelRiesgo === "precaucion" ? "PRECAUCIÓN 0,5–1,0" : "NORMAL < 0,5",
        tone: dE.nivelRiesgo === "critico" ? "error" : (dE.nivelRiesgo === "precaucion" ? "warning" : "success")
      }
    ]);
  }

  function syncWeightsFromMix() {
    if (chkManualWeights.checked) return;
    const snap =
      typeof window !== "undefined" && typeof window.getHormigonActiveMixSnapshot === "function"
        ? window.getHormigonActiveMixSnapshot()
        : null;

    const rawVol = readNumFromEl("inputBatchVolumeValue", readNumFromEl("inputBatchVolume", 80));
    const unit = document.getElementById("selectBatchVolumeUnit")?.value === "m3" ? "m3" : "L";
    const batchVolL = unit === "m3" ? rawVol * 1000 : rawVol;
    const scale = batchVolL > 0 ? 1000.0 / batchVolL : 1.0;

    const cM3 = snap
      ? Number(snap.cemento_kg || 0) + Number(snap.escoria_kg || 0) + Number(snap.ceniza_kg || 0)
      : readNumFromEl("resCementPerM3", 350);
    const sandKg = snap && Number.isFinite(Number(snap.agregado_fino_kg)) && Number(snap.agregado_fino_kg) > 0
      ? Number(snap.agregado_fino_kg)
      : readNumFromEl("resSand", 0) * scale;
    const coarseKg = snap && Number.isFinite(Number(snap.agregado_grueso_kg)) && Number(snap.agregado_grueso_kg) > 0
      ? Number(snap.agregado_grueso_kg)
      : (readNumFromEl("resGravilla", 0) + readNumFromEl("resGrava", 0) + readNumFromEl("resGrava2", 0)) * scale;
    const pafsKg = snap && Number.isFinite(Number(snap.agua_libre_fino_kg))
      ? Math.max(0, Number(snap.agua_libre_fino_kg))
      : 0;
    const pagsKg = snap && Number.isFinite(Number(snap.agua_libre_grueso_kg))
      ? Math.max(0, Number(snap.agua_libre_grueso_kg))
      : 0;
    const baseNetWaterKg = snap && Number.isFinite(Number(snap.agua_neta_mezclado_kg)) && Number(snap.agua_neta_mezclado_kg) >= 0
      ? Number(snap.agua_neta_mezclado_kg)
      : Math.max(0, (snap ? Number(snap.agua_kg || 0) : readNumFromEl("resWaterTheoretical", 0) * scale) - pafsKg - pagsKg);
    const phKg = Math.max(0, parseOptionalNumber(inPh.value) ?? 0);
    const waterNetAfterIce = Math.max(0, baseNetWaterKg - phKg);

    if (cM3 > 0) inPc.value = String(Math.round(cM3));
    if (sandKg > 0) inPaf.value = fmtAr(sandKg, 1);
    if (coarseKg > 0) inPag.value = fmtAr(coarseKg, 1);
    inPafs.value = fmtAr(pafsKg, 1);
    inPags.value = fmtAr(pagsKg, 1);
    inPa.value = fmtAr(waterNetAfterIce, 1);
  }

  const syncedWeightInputs = [inPc, inPaf, inPag, inPafs, inPags, inPa];
  const chkManualWeights = el("input", {
    type: "checkbox",
    id: "chkClimaManualWeights",
    style: { width: "15px", height: "15px", accentColor: "var(--accent)" }
  });
  const lblClimaSyncMode = el("span", {
    id: "lblClimaWeightsSyncMode",
    style: { fontSize: "0.74rem", fontWeight: "600", color: "var(--accent)" },
    text: "⚡ Pesos (1 m³) sincronizados en vivo con la mezcla activa (descuento automático de Pafs, Pags y hielo Ph)"
  });

  function applyWeightReadOnlyState() {
    const manual = Boolean(chkManualWeights.checked);
    syncedWeightInputs.forEach((inp) => {
      inp.readOnly = !manual;
      inp.classList.toggle("input-synced-readonly", !manual);
    });
    lblClimaSyncMode.textContent = manual
      ? "Modo manual activo: editá los pesos libremente para simular escenarios"
      : "⚡ Pesos (1 m³) sincronizados en vivo con la mezcla activa (descuento automático de Pafs, Pags y hielo Ph)";
    lblClimaSyncMode.style.color = manual ? "var(--text-muted)" : "var(--accent)";
  }

  chkManualWeights.addEventListener("change", () => {
    applyWeightReadOnlyState();
    if (!chkManualWeights.checked) {
      syncWeightsFromMix();
    }
    runClimaCalc();
  });

  inPh.addEventListener("input", () => {
    if (!chkManualWeights.checked) syncWeightsFromMix();
  });

  [inPc, inTc, inPaf, inTaf, inPag, inTag, inPafs, inPags, inPa, inTa, inPh, inMenorDim, inEvapTa, inEvapHr, inEvapViento].forEach((node) => {
    node.addEventListener("change", () => {
      if (node === inPh && !chkManualWeights.checked) {
        syncWeightsFromMix();
      }
      runClimaCalc();
    });
  });

  const cardClima = el(
    "details",
    {
      id: "cardHormigonCirsocClima",
      className: "panel bauhaus-panel-details",
      style: { border: "1px solid var(--border-color)", margin: 0 }
    },
    [
      el(
        "summary",
        {
          className: "panel-header",
          style: {
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "8px",
            cursor: "pointer"
          }
        },
        [
          el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
            el("span", { className: "panel-icon", text: "🌡️" }),
            el("h2", { text: "Balance térmico de mezclado y evaporación manual — CIRSOC 200-24 Cap. 5 / Anexo A5-1" })
          ])
        ]
      ),
      el("div", { className: "panel-body" }, [
        el(
          "div",
          {
            style: {
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
              marginBottom: "10px",
              padding: "8px 10px",
              borderRadius: "6px",
              border: "1px solid var(--border-color)",
              background: "rgba(16, 185, 129, 0.05)"
            }
          },
          [
            lblClimaSyncMode,
            el("label", { style: { display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.75rem", fontWeight: "600", cursor: "pointer" } }, [
              chkManualWeights,
              "Editar pesos manualmente"
            ])
          ]
        ),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Cemento Pc (kg/m³):", inPc, "cirsocClimaPc"),
          makeField("Temp. cemento Tc (°C):", inTc, "cirsocClimaTc"),
          makeField("Agregado fino Paf (kg/m³):", inPaf, "cirsocClimaPaf"),
          makeField("Temp. fino Taf (°C):", inTaf, "cirsocClimaTaf"),
          makeField("Agregado grueso Pag (kg/m³):", inPag, "cirsocClimaPag"),
          makeField("Temp. grueso Tag (°C):", inTag, "cirsocClimaTag"),
          makeField("Agua libre fino Pafs (kg/m³):", inPafs, "cirsocClimaPafs"),
          makeField("Agua libre grueso Pags (kg/m³):", inPags, "cirsocClimaPags"),
          makeField("Agua mezclado Pa (kg/m³):", inPa, "cirsocClimaPa"),
          makeField("Temp. agua Ta (°C):", inTa, "cirsocClimaTa"),
          makeField("Hielo en escamas Ph (kg/m³):", inPh, "cirsocClimaPh"),
          makeField("Menor dimensión elemento (cm):", inMenorDim, "cirsocClimaMenorDim"),
          makeField("Temp. aire ambiente Ta (°C):", inEvapTa, "cirsocEvapTa"),
          makeField("Humedad relativa HR (%):", inEvapHr, "cirsocEvapHr"),
          makeField("Velocidad del viento V (km/h):", inEvapViento, "cirsocEvapViento")
        ]),
        el("div", { style: { marginTop: "8px", marginBottom: "8px" } }, [
          el("button", {
            type: "button",
            id: "btnCalcCirsocClima",
            className: "btn btn-primary",
            text: "🌡️ Calcular T mezcla y Evaporación (Cap. 5)",
            onClick: runClimaCalc
          })
        ]),
        statusClimaBox,
        kpiClimaBox
      ])
    ]
  );

  // ===========================================================================
  // TARJETA 2: DURABILIDAD AVANZADA (Cap. 2/4) Y VERIFICADOR HAC (art. 9.2)
  // ===========================================================================
  const selClorTipo = el("select", { id: "cirsocClorTipo", className: "form-select" }, [
    el("option", { value: "armado_normal", text: "Hormigón Armado · curado normal" }),
    el("option", { value: "armado_vapor", text: "Hormigón Armado · curado a vapor (0,10%)" }),
    el("option", { value: "pretensado", text: "Hormigón Pretensado (0,06%)" }),
    el("option", { value: "sin_armar", text: "Hormigón Simple / Sin Armar (1,20%)" })
  ]);
  const selClorExp = el("select", { id: "cirsocClorExp", className: "form-select" }, [
    "A1", "A2", "A3", "CL1", "CL2", "M1", "M2", "M3", "C1", "C2", "Q1", "Q2", "Q3", "Q4"
  ].map((c) => el("option", { value: c, text: c })));
  selClorExp.value = "A2";
  const chkClorVapor = el("input", { type: "checkbox", id: "cirsocClorVapor", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const chkClorQ = el("input", { type: "checkbox", id: "cirsocClorEnQ", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const inClorMedido = createDecimalInput({ id: "cirsocClorMedido", className: "form-input", value: "0,12", min: "0", max: "5", step: "0.01", placeholder: "ej. 0,12 · %" });

  const inSuccionAmc = createDecimalInput({ id: "cirsocSuccionAmc", className: "form-input input-synced-readonly", value: "0,45", min: "0.20", max: "1.00", step: "0.01", placeholder: "ej. 0,45" });
  inSuccionAmc.readOnly = true;
  selClorTipo.disabled = true;
  selClorTipo.classList.add("input-synced-readonly");
  selClorExp.disabled = true;
  selClorExp.classList.add("input-synced-readonly");
  const inSuccionS025 = createDecimalInput({ id: "cirsocSuccionS025", className: "form-input", value: "95,0", min: "0", max: "1000", step: "5", placeholder: "g/m²" });
  const inSuccionS05 = createDecimalInput({ id: "cirsocSuccionS05", className: "form-input", value: "3,4", min: "0", max: "50", step: "0.1", placeholder: "g/m²·s¹/²" });
  const inPenMax = createDecimalInput({ id: "cirsocPenMax", className: "form-input", value: "35", min: "0", max: "300", step: "1", placeholder: "≤ 50 mm" });
  const inPenMedia = createDecimalInput({ id: "cirsocPenMedia", className: "form-input", value: "20", min: "0", max: "300", step: "1", placeholder: "≤ 30 mm" });

  const selConsClase = el(
    "select",
    { id: "cirsocConsistenciaClase", className: "form-select" },
    Object.entries(CIRSOC_CONSISTENCIA_TABLA_4_1_4_2).map(([k, v]) => el("option", { value: k, text: v.label }))
  );
  selConsClase.value = "plastica";
  const inConsNom = createDecimalInput({ id: "cirsocConsistenciaNom", className: "form-input input-synced-readonly", value: "8,0", min: "1", max: "80", step: "0.5", placeholder: "cm" });
  inConsNom.readOnly = true;
  const inConsMed = createDecimalInput({ id: "cirsocConsistenciaMed", className: "form-input", value: "8,5", min: "0", max: "80", step: "0.5", placeholder: "cm" });

  const statusDurBox = el("div", { id: "cirsocDurabilidadStatus", style: { marginTop: "8px" } });
  const kpiDurBox = el("div", { id: "cirsocDurabilidadResultados", style: { marginTop: "8px" } });

  function runDurabilidadCalc() {
    const rCl = obtenerTopeClorurosTabla26({
      tipoHormigon: selClorTipo.value,
      exposicion: selClorExp.value,
      presenciaClorurosEnQ: chkClorQ.checked,
      clorurosMedidosPct: parseOptionalNumber(inClorMedido.value)
    });
    const rSuc = evaluarSuccionYPenetracionCirsoc({
      amc: parseOptionalNumber(inSuccionAmc.value) ?? 0.45,
      s025: parseOptionalNumber(inSuccionS025.value),
      s05: parseOptionalNumber(inSuccionS05.value),
      penMaxMm: parseOptionalNumber(inPenMax.value),
      penMediaMm: parseOptionalNumber(inPenMedia.value)
    });
    const rCon = evaluarConsistenciaCirsoc({
      claseConsistencia: selConsClase.value,
      valorNominalCm: parseOptionalNumber(inConsNom.value) ?? 8.0,
      valorMedidoCm: parseOptionalNumber(inConsMed.value)
    });

    const errs = [...(rCl.errors || []), ...(rSuc.errors || []), ...(rCon.errors || [])];
    if (errs.length > 0) {
      clearNode(kpiDurBox);
      renderStatusBox(statusDurBox, { errors: errs });
      return;
    }
    const warns = [...(rCl.warnings || []), ...(rSuc.warnings || []), ...(rCon.warnings || [])];
    const clD = rCl.data;
    const sucD = rSuc.data;
    const conD = rCon.data;

    renderStatusBox(statusDurBox, {
      warnings: warns,
      successMsg: `Tabla 2.6: Cl⁻ ≤ ${fmtAr(clD.limitePct, 2)}% · IRAM 1871: S0,25 ≤ ${fmtAr(sucD.limites.s025Max, 0)} / S0,5 ≤ ${fmtAr(sucD.limites.s05Max, 1)} · Tol. ±${fmtAr(conD.tolCm, 1)} cm.`
    });
    renderKpiGrid(kpiDurBox, [
      {
        label: "Tope Cloruros Solubles (Tabla 2.6)",
        value: `≤ ${fmtAr(clD.limitePct, 2)}%`,
        subtext: clD.cumple === null ? clD.exposicion : (clD.cumple ? "Medido CUMPLE" : "EXCEDE tope Cl⁻"),
        tone: clD.cumple === false ? "error" : "success"
      },
      {
        label: "Succión Capilar & Penetración (2.2.15)",
        value: `S0,5 ≤ ${fmtAr(sucD.limites.s05Max, 1)}`,
        subtext: `S0,25 ≤ ${fmtAr(sucD.limites.s025Max, 0)} · Pen ≤ 50/30 mm`,
        tone: (sucD.cumpleSuccion === false || sucD.cumplePenetracion === false) ? "warning" : "info"
      },
      {
        label: `Consistencia (${conD.tipoEnsayo})`,
        value: `±${fmtAr(conD.tolCm, 1)} cm`,
        subtext: conD.cumpleTolerancia === null ? conD.label : (conD.cumpleTolerancia ? "En tolerancia" : "Fuera de tolerancia"),
        tone: conD.cumpleTolerancia === false ? "warning" : "success"
      }
    ]);
  }

  // Sub-bloque Verificador HAC (art. 9.2)
  const selHacElem = el(
    "select",
    { id: "cirsocHacElemento", className: "form-select" },
    Object.entries(CIRSOC_HAC_EXTENDIDO_9_2).map(([k, v]) => el("option", { value: k, text: v.label }))
  );
  selHacElem.value = "vertical_comun";
  const inHacExt = createDecimalInput({ id: "cirsocHacExtendido", className: "form-input", value: "640", min: "100", max: "1200", step: "10", placeholder: "mm" });
  const selHacIev = el("select", { id: "cirsocHacIev", className: "form-select" }, [
    el("option", { value: "0", text: "IEV 0 — Estable sin exudación ni halo" }),
    el("option", { value: "1", text: "IEV 1 — Estable (halo de mortero mínimo ≤ 10 mm)" }),
    el("option", { value: "2", text: "IEV 2 — Inestable (halo evidente > 10 mm · Rechazo)" }),
    el("option", { value: "3", text: "IEV 3 — Segregación severa (acumulación gruesos · Rechazo)" })
  ]);
  selHacIev.value = "0";
  const chkHacVisto = el("input", { type: "checkbox", id: "cirsocHacVisto", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const chkHacConoInv = el("input", { type: "checkbox", id: "cirsocHacConoInv", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const inHacT50 = createDecimalInput({ id: "cirsocHacT50", className: "form-input", value: "3,2", min: "0.1", max: "60", step: "0.2", placeholder: "seg" });
  const inHacAnilloJ = createDecimalInput({ id: "cirsocHacAnilloJ", className: "form-input", value: "620", min: "100", max: "1200", step: "10", placeholder: "mm" });
  const chkHacAltaCong = el("input", { type: "checkbox", id: "cirsocHacAltaCong", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const inHacSeg = createDecimalInput({ id: "cirsocHacSegregacion", className: "form-input", value: "6,5", min: "0", max: "100", step: "0.5", placeholder: "< 10%" });
  const inHacTmn = createDecimalInput({ id: "cirsocHacTmn", className: "form-input input-synced-readonly", value: "19,0", min: "4", max: "60", step: "0.5", placeholder: "≤ 19 mm" });
  inHacTmn.readOnly = true;

  const statusHacBox = el("div", { id: "cirsocHacStatus", style: { marginTop: "8px" } });
  const kpiHacBox = el("div", { id: "cirsocHacResultados", style: { marginTop: "8px" } });

  function runHacCalc() {
    const res = verificarHacCirsoc({
      tipoElemento: selHacElem.value,
      extendidoMm: parseOptionalNumber(inHacExt.value),
      iev: Number(selHacIev.value),
      hormigonVisto: chkHacVisto.checked,
      conoInvertido: chkHacConoInv.checked,
      t50Seg: parseOptionalNumber(inHacT50.value),
      anilloJMm: parseOptionalNumber(inHacAnilloJ.value),
      altaCongestion: chkHacAltaCong.checked,
      segregacionEstaticaPct: parseOptionalNumber(inHacSeg.value),
      tmnMm: parseOptionalNumber(inHacTmn.value)
    });

    if (!res.ok) {
      clearNode(kpiHacBox);
      renderStatusBox(statusHacBox, { errors: res.errors });
      return;
    }

    const d = res.data;
    renderStatusBox(statusHacBox, {
      warnings: res.warnings,
      successMsg: d.conforme ? "HAC CONFORME según CIRSOC 200-24 art. 9.2." : undefined
    });
    renderKpiGrid(kpiHacBox, [
      {
        label: "Dictamen HAC (art. 9.2)",
        value: d.estado,
        subtext: `Extendido ${fmtAr(d.extendidoMm, 0)} mm [${d.rangoExtendidoMm[0]}–${d.rangoExtendidoMm[1]}]`,
        tone: d.conforme ? "success" : "error"
      },
      {
        label: "Estabilidad Visual (IEV)",
        value: `IEV ${d.iev}`,
        subtext: d.cumpleIev ? "Admisible (≤ 1)" : "RECHAZO (> 1)",
        tone: d.cumpleIev ? "success" : "error"
      },
      {
        label: "Anillo J · |Ext − Anillo J|",
        value: d.diffAnilloJ !== null ? `${fmtAr(d.diffAnilloJ, 0)} mm` : "—",
        subtext: `Tope ≤ ${d.limAnilloJMm} mm · TMN ${d.cumpleTmn ? "≤ 19 mm OK" : "> 19 mm"}`,
        tone: d.cumpleAnilloJ === false || !d.cumpleTmn ? "error" : "info"
      }
    ]);
  }

  function syncDurabilidadHacFromMix() {
    const snap =
      typeof window !== "undefined" && typeof window.getHormigonActiveMixSnapshot === "function"
        ? window.getHormigonActiveMixSnapshot()
        : null;
    const concType = snap?.cirsoc_concrete_type || document.getElementById("selectCirsocConcreteType")?.value || "armado";
    if (concType === "armado") {
      chkClorVapor.disabled = false;
      selClorTipo.value = chkClorVapor.checked ? "armado_vapor" : "armado_normal";
    } else if (concType === "pretensado") {
      chkClorVapor.checked = false;
      chkClorVapor.disabled = true;
      selClorTipo.value = "pretensado";
    } else {
      chkClorVapor.checked = false;
      chkClorVapor.disabled = true;
      selClorTipo.value = "sin_armar";
    }

    const expRaw = String(snap?.cirsoc_exposure_raw || document.getElementById("selectExposureClass")?.value || "ninguna").toLowerCase();
    const mappedExp = expRaw === "ninguna" || !expRaw ? "A1" : expRaw.toUpperCase();
    if (Array.from(selClorExp.options).some((o) => o.value === mappedExp)) {
      selClorExp.value = mappedExp;
    }

    const wcVal = snap && Number.isFinite(Number(snap.wc)) && Number(snap.wc) > 0
      ? Number(snap.wc)
      : readNumFromEl("inputCustomWC", 0.45);
    inSuccionAmc.value = fmtAr(wcVal, 2);

    const slumpVal = snap && Number.isFinite(Number(snap.asentamiento_nominal_cm)) && Number(snap.asentamiento_nominal_cm) > 0
      ? Number(snap.asentamiento_nominal_cm)
      : readNumFromEl("inputSlumpTarget", 8.0);
    inConsNom.value = fmtAr(slumpVal, 1);

    const tmnVal = snap && Number.isFinite(Number(snap.tmn_mm)) && Number(snap.tmn_mm) > 0
      ? Number(snap.tmn_mm)
      : readNumFromEl("inputMaxSieveSize", 19.0);
    inHacTmn.value = fmtAr(tmnVal, 1);
  }

  [chkClorVapor, chkClorQ, inClorMedido, inSuccionS025, inSuccionS05, inPenMax, inPenMedia, selConsClase, inConsMed].forEach((n) => {
    n.addEventListener("change", () => {
      if (n === chkClorVapor) syncDurabilidadHacFromMix();
      runDurabilidadCalc();
    });
  });
  [selHacElem, inHacExt, selHacIev, chkHacVisto, chkHacConoInv, inHacT50, inHacAnilloJ, chkHacAltaCong, inHacSeg].forEach((n) => {
    n.addEventListener("change", runHacCalc);
  });

  const cardDurHac = el(
    "details",
    {
      id: "cardHormigonCirsocDurHac",
      className: "panel bauhaus-panel-details",
      style: { border: "1px solid var(--border-color)", margin: 0 }
    },
    [
      el("summary", { className: "panel-header", style: { display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" } }, [
        el("span", { className: "panel-icon", text: "🛡️" }),
        el("h2", { text: "Durabilidad Avanzada (Cloruros / Succión / Consistencia) y Verificador HAC — CIRSOC 200-24 Cap. 2, 4 y 9.2" })
      ]),
      el("div", { className: "panel-body" }, [
        el("p", {
          style: { fontSize: "0.74rem", color: "var(--text-muted)", margin: "0 0 10px 0" },
          text: "⚡ Tipo de hormigón, exposición, relación a/c, asentamiento nominal y TMN vinculados en solo lectura desde la mezcla activa."
        }),
        el("h3", { text: "A. Cloruros Solubles (Tabla 2.6), Succión Capilar (IRAM 1871 / 1554) y Consistencia (Tablas 4.1–4.2)", style: { fontSize: "0.86rem", color: "var(--accent)", marginBottom: "8px" } }),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Tipo de hormigón / curado (Tabla 2.6):", selClorTipo, "cirsocClorTipo"),
          makeField("Exposición (Tabla 2.6):", selClorExp, "cirsocClorExp"),
          makeField("Cloruros solubles medidos (% cem.):", inClorMedido, "cirsocClorMedido"),
          makeField("Relación a/mc (IRAM 1871):", inSuccionAmc, "cirsocSuccionAmc"),
          makeField("Succión S0,25 (g/m²):", inSuccionS025, "cirsocSuccionS025"),
          makeField("Succión S0,5 (g/m²·s¹/²):", inSuccionS05, "cirsocSuccionS05"),
          makeField("Penetración máx. IRAM 1554 (mm):", inPenMax, "cirsocPenMax"),
          makeField("Penetración media IRAM 1554 (mm):", inPenMedia, "cirsocPenMedia"),
          makeField("Clase consistencia (Tablas 4.1–4.2):", selConsClase, "cirsocConsistenciaClase"),
          makeField("Consistencia nominal (cm):", inConsNom, "cirsocConsistenciaNom"),
          makeField("Consistencia medida (cm):", inConsMed, "cirsocConsistenciaMed")
        ]),
        el("div", { style: { display: "flex", alignItems: "center", gap: "12px", margin: "8px 0 10px 0", flexWrap: "wrap", fontSize: "0.78rem" } }, [
          el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkClorVapor, "Curado a vapor (0,10 %)"]),
          el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkClorQ, "Exposición Q1–Q4 con presencia de cloruros (tope 0,15%)"]),
          el("button", { type: "button", id: "btnCalcCirsocDurabilidad", className: "btn btn-primary", text: "🛡️ Evaluar Durabilidad y Consistencia", onClick: runDurabilidadCalc })
        ]),
        statusDurBox,
        kpiDurBox,

        el("hr", { style: { border: "none", borderTop: "1px solid var(--border-color)", margin: "16px 0" } }),
        el("h3", { text: "B. Verificador de Hormigón Autocompactante — HAC (CIRSOC 200-24 art. 9.2)", style: { fontSize: "0.86rem", color: "var(--accent)", marginBottom: "8px" } }),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Tipo de elemento / armado (9.2):", selHacElem, "cirsocHacElemento"),
          makeField("Extendido libre IRAM 1890-1 (mm):", inHacExt, "cirsocHacExtendido"),
          makeField("Índice de Estabilidad Visual (IEV):", selHacIev, "cirsocHacIev"),
          makeField("Tiempo T50 (s):", inHacT50, "cirsocHacT50"),
          makeField("Diámetro con Anillo J (mm):", inHacAnilloJ, "cirsocHacAnilloJ"),
          makeField("Segregación estática ASTM C1610 (%):", inHacSeg, "cirsocHacSegregacion"),
          makeField("TMN agregado grueso (mm):", inHacTmn, "cirsocHacTmn")
        ]),
        el("div", { style: { display: "flex", alignItems: "center", gap: "14px", margin: "8px 0 10px 0", flexWrap: "wrap", fontSize: "0.78rem" } }, [
          el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkHacVisto, "Hormigón visto (exige T50)"]),
          el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkHacConoInv, "Cono invertido (T50 ≤ 7 s)"]),
          el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkHacAltaCong, "Alta congestión armaduras (Anillo J < 25 mm)"]),
          el("button", { type: "button", id: "btnCalcCirsocHac", className: "btn btn-primary", text: "🧪 Verificar Conformidad HAC", onClick: runHacCalc })
        ]),
        statusHacBox,
        kpiHacBox
      ])
    ]
  );

  const sectionHeader = el("div", {
    className: "cirsoc-adv-group-heading",
    style: {
      fontSize: "0.84rem",
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: "0.04em",
      color: "var(--text-muted)",
      padding: "4px 2px 0 2px"
    },
    text: "Verificaciones Avanzadas CIRSOC 200-24"
  });

  mountEl.append(sectionHeader, cardClima, cardDurHac);
  applyWeightReadOnlyState();
  syncWeightsFromMix();
  syncDurabilidadHacFromMix();
  runClimaCalc();
  runDurabilidadCalc();
  runHacCalc();

  const onMixUpdated = () => {
    syncWeightsFromMix();
    syncDurabilidadHacFromMix();
    runClimaCalc();
    runDurabilidadCalc();
    runHacCalc();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("hormigon:dosificacion-actualizada", onMixUpdated);
  }
  ["selectCirsocConcreteType", "selectExposureClass", "inputCustomWC", "inputSlumpTarget", "inputMaxSieveSize"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", onMixUpdated);
    document.getElementById(id)?.addEventListener("input", onMixUpdated);
  });

  return {
    syncFromMix: onMixUpdated,
    recalculate: () => {
      syncWeightsFromMix();
      syncDurabilidadHacFromMix();
      runClimaCalc();
      runDurabilidadCalc();
      runHacCalc();
    }
  };
}

export function initHormigonCirsocClimaHac() {
  const mountEl = document.getElementById("hormigonCirsocClimaHacMount");
  if (!mountEl) return;

  const handle = mountHormigonCirsocClimaHacPanel(mountEl);
  const curStd = window.HormigonProjectConfig?.getTabStandard?.("hormigon") || "AR";
  mountEl.style.display = curStd === "AR" ? "flex" : "none";
  mountEl.setAttribute("data-norm-hidden", curStd === "AR" ? "0" : "1");

  if (typeof window !== "undefined") {
    window.HormigonCirsocClimaHacUI = handle;
  }
}

if (typeof document !== "undefined") {
  const register = () => registerTabInit("laboratorio-hormigon", [initHormigonCirsocClimaHac]);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", register);
  } else {
    register();
  }
}
