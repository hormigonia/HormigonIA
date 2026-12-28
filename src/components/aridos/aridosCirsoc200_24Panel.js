/**
 * Tarjetas CIRSOC 200-24 (Cap. 3 y Anexo A2-2) para 2. Laboratorio de Áridos (exclusivo perfil AR):
 * 1. Verificación Física y Compensación LFAG (#aridosCirsocFisicaMount)
 * 2. Evaluador de Reacción Álcali-Sílice — RAS (#aridosCirsocRasMount)
 * Seguridad: Cero innerHTML y cero <input type="number"> (solo DOM API + inputmode="decimal").
 */

import { registerTabInit } from "../../lib/lazyInit.js";
import {
  CIRSOC_RAS_REGIONES_A2_2_2,
  CIRSOC_TABLA_3_5_GRUESO,
  calcularCompensacionLfag,
  evaluarRasAnexoA22,
  verificarFormaAbrasionCirsoc,
  verificarGranulometriaFinoCirsoc,
  verificarHusoGruesoCirsoc
} from "../../lib/cirsoc200_24_aridos.js";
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

function readActiveLabSievesData() {
  const agg = document.getElementById("selectLabActiveAggregate")?.value || "arena";
  const sievesMap = window.aridosLabData?.[agg]?.sieves || {};
  const entries = Object.entries(sievesMap)
    .map(([k, v]) => ({ ab: Number(k), retG: Number(String(v ?? "").replace(",", ".")) }))
    .filter((x) => Number.isFinite(x.ab) && Number.isFinite(x.retG) && x.retG >= 0)
    .sort((a, b) => b.ab - a.ab);

  const totalG = entries.reduce((acc, x) => acc + x.retG, 0);
  if (totalG <= 0) {
    return { agg, hasSieves: false, mf: null, retenidosParciales: [], pasantes: {} };
  }

  let cumRetPct = 0;
  const pasantes = {};
  const retenidosParciales = [];
  let mfSum = 0;
  const fmSieves = [9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15];

  for (const row of entries) {
    const partPct = (row.retG / totalG) * 100.0;
    if (row.ab > 0) {
      cumRetPct += partPct;
      const passPct = Math.max(0, 100.0 - cumRetPct);
      pasantes[String(row.ab)] = passPct;
      retenidosParciales.push({ tamiz: `${fmtAr(row.ab, row.ab < 1 ? 3 : 2)} mm`, pct: partPct });
      if (fmSieves.some((ref) => Math.abs(ref - row.ab) < 0.05)) {
        mfSum += cumRetPct;
      }
    }
  }

  return {
    agg,
    hasSieves: true,
    mf: fmSieves.length > 0 ? mfSum / 100.0 : null,
    retenidosParciales,
    pasantes
  };
}

export function mountAridosCirsocFisicaPanel(mountEl) {
  if (!mountEl) return {};
  clearNode(mountEl);

  const inPfaf = createDecimalInput({ id: "cirsocAridoPfaf", className: "form-input", value: "40,0", min: "0", max: "99", step: "0.5", placeholder: "ej. 40,0 · % fino" });
  const inCfaf = createDecimalInput({ id: "cirsocAridoCfaf", className: "form-input", value: "2,0", min: "0", max: "30", step: "0.1", placeholder: "ej. 2,0 · % < Nº200" });
  const inCfag = createDecimalInput({ id: "cirsocAridoCfag", className: "form-input", value: "1,8", min: "0", max: "20", step: "0.1", placeholder: "ej. 1,8 · % < Nº200" });

  const chkDesgaste = el("input", { type: "checkbox", id: "cirsocAridoDesgasteSup", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const chkTrituracion = el("input", { type: "checkbox", id: "cirsocAridoArenaTrit", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });
  const chkAbrasion = el("input", { type: "checkbox", id: "cirsocAridoExpAbrasion", style: { width: "15px", height: "15px", accentColor: "var(--accent)" } });

  const selTipoGrueso = el("select", { id: "cirsocAridoTipoGrueso", className: "form-select" }, [
    el("option", { value: "piedra_partida", text: "Piedra Partida (base Tabla 3.6: 1,5%)" }),
    el("option", { value: "grava", text: "Canto Rodado / Grava (base Tabla 3.6: 1,0%)" })
  ]);

  const selHusoGrueso = el("select", { id: "cirsocAridoHusoGrueso", className: "form-select" },
    Object.entries(CIRSOC_TABLA_3_5_GRUESO).map(([k, v]) => el("option", { value: k, text: v.label }))
  );
  selHusoGrueso.value = "190_475";

  const inMfActual = createDecimalInput({ id: "cirsocAridoMfActual", className: "form-input", value: "2,65", min: "0", max: "8", step: "0.05", placeholder: "ej. 2,65 · 2,3–3,1" });
  const inMfDosif = createDecimalInput({ id: "cirsocAridoMfDosif", className: "form-input", value: "2,70", min: "0", max: "8", step: "0.05", placeholder: "ej. 2,70 · ref" });
  const inFcHorm = createDecimalInput({ id: "cirsocAridoClaseHormigon", className: "form-input", value: "30", min: "15", max: "110", step: "5", placeholder: "ej. 30 · MPa" });
  const inLA = createDecimalInput({ id: "cirsocAridoLosAngeles", className: "form-input", value: "28,0", min: "0", max: "100", step: "0.5", placeholder: "ej. 28,0 · ≤ 50%" });
  const inLajosidad = createDecimalInput({ id: "cirsocAridoLajosidad", className: "form-input", value: "22,0", min: "0", max: "100", step: "0.5", placeholder: "ej. 22,0 · ≤ 30%" });
  const inElongacion = createDecimalInput({ id: "cirsocAridoElongacion", className: "form-input", value: "35,0", min: "0", max: "100", step: "0.5", placeholder: "ej. 35,0 · ≤ 45%" });

  const statusBox = el("div", { id: "cirsocAridoFisicaStatus", style: { marginTop: "10px" } });
  const kpiBox = el("div", { id: "cirsocAridoFisicaResultados", style: { marginTop: "10px" } });

  function runCalc(useActiveSieves = true) {
    const pfaf = parseOptionalNumber(inPfaf.value);
    const cfaf = parseOptionalNumber(inCfaf.value);
    const cfag = parseOptionalNumber(inCfag.value);
    const mf = parseOptionalNumber(inMfActual.value);
    const mfDosif = parseOptionalNumber(inMfDosif.value);
    const fc = parseOptionalNumber(inFcHorm.value) ?? 30;
    const la = parseOptionalNumber(inLA.value);
    const lajas = parseOptionalNumber(inLajosidad.value);
    const elong = parseOptionalNumber(inElongacion.value);

    const labRead = useActiveSieves ? readActiveLabSievesData() : { hasSieves: false, retenidosParciales: [], pasantes: {} };
    const warnings = [];

    const lfagRes = calcularCompensacionLfag({
      pfafPct: pfaf,
      cfafPct: cfaf,
      cfagPct: cfag,
      desgasteSuperficial: chkDesgaste.checked,
      arenaTrituracion: chkTrituracion.checked,
      tipoGrueso: selTipoGrueso.value
    });
    if (!lfagRes.ok) {
      clearNode(kpiBox);
      renderStatusBox(statusBox, { errors: lfagRes.errors });
      return;
    }
    warnings.push(...(lfagRes.warnings || []));

    const granRes = verificarGranulometriaFinoCirsoc({
      mf: mf ?? 2.65,
      mfDosificacion: mfDosif,
      retenidosParcialesPct: labRead.agg === "arena" ? labRead.retenidosParciales : []
    });
    if (granRes.ok) warnings.push(...(granRes.warnings || []));

    const formaRes = verificarFormaAbrasionCirsoc({
      losAngelesPct: la,
      lajosidadPct: lajas,
      elongacionPct: elong,
      expuestoAbrasion: chkAbrasion.checked,
      fcMpa: fc
    });
    if (formaRes.ok) warnings.push(...(formaRes.warnings || []));

    if (labRead.hasSieves && labRead.agg !== "arena") {
      const husoRes = verificarHusoGruesoCirsoc(selHusoGrueso.value, labRead.pasantes);
      if (husoRes.ok) warnings.push(...(husoRes.warnings || []));
    }

    const dL = lfagRes.data;
    const dG = granRes.ok ? granRes.data : null;
    const dF = formaRes.ok ? formaRes.data : null;

    renderStatusBox(statusBox, {
      warnings,
      successMsg: `CIRSOC 200-24 Cap. 3 · Límite compensado grueso LFAG = ${fmtAr(dL.lfagAdmisiblePct, 2)}% (LFAF arena = ${fmtAr(dL.lfafPct, 1)}%).`
    });

    const lim = dF?.limites || { losAngelesMaxPct: 50, lajosidadMaxPct: 30, elongacionMaxPct: 45 };
    renderKpiGrid(kpiBox, [
      {
        label: "LFAG Admisible Grueso (art. 3.2.4.3.c)",
        value: fmtAr(dL.lfagAdmisiblePct, 2),
        unit: "%",
        subtext: dL.cumpleGrueso === null ? `LFAF = ${fmtAr(dL.lfafPct, 1)}%` : (dL.cumpleGrueso ? "Grueso CUMPLE LFAG" : "Grueso EXCEDE LFAG"),
        tone: dL.cumpleGrueso === false ? "error" : "success"
      },
      {
        label: "Módulo de Finura & Monogranularidad",
        value: dG ? fmtAr(dG.mf, 2) : "—",
        subtext: dG?.esMonogranular ? "⚠️ Monogranular (> 45%)" : (dG?.mfEnRango ? "Rango 2,3–3,1 · OK" : "Fuera de 2,3–3,1"),
        tone: dG?.esMonogranular || dG?.superaVariacionMf ? "warning" : "info"
      },
      {
        label: "Límite Lajosidad / Elongación (Tabla 3.7)",
        value: `${fmtAr(lim.lajosidadMaxPct, 0)}% / ${fmtAr(lim.elongacionMaxPct, 0)}%`,
        subtext: `LA ≤ ${fmtAr(lim.losAngelesMaxPct, 0)}% · H-${Math.round(fc)}`,
        tone: (dF?.resultados?.cumpleLajas === false || dF?.resultados?.cumpleElong === false || dF?.resultados?.cumpleLA === false) ? "warning" : "success"
      }
    ]);
  }

  const manualEdited = new Set();

  function syncFromActiveAggregate({ force = false } = {}) {
    const la = (document.getElementById("resLACoef")?.textContent || document.getElementById("resLA")?.textContent || "").trim();
    const laj = (document.getElementById("resILajas")?.textContent || document.getElementById("resLajas")?.textContent || "").trim();
    const fin = (document.getElementById("resFinosPct")?.textContent || document.getElementById("resFinos")?.textContent || "").trim();
    const agg = document.getElementById("selectLabActiveAggregate")?.value || "arena";
    const mfRaw = (agg === "arena"
      ? (document.getElementById("labActiveCalculatedFM")?.textContent || document.getElementById("resSandMF")?.textContent)
      : document.getElementById("resSandMF")?.textContent || "").trim();
    const sandRatioRaw = document.getElementById("resSandRatio")?.textContent?.trim();
    const targetFcRaw = document.getElementById("inputTargetStrength")?.value?.trim();
    const aathVal = document.getElementById("selectLabAggregateAATHType")?.value || "";

    const setIfSynced = (inp, val) => {
      if (!inp || !val || val === "—") return;
      if (force || !manualEdited.has(inp.id)) {
        inp.value = String(val).replace(".", ",");
      }
    };

    setIfSynced(inLA, la);
    setIfSynced(inLajosidad, laj);
    if (fin && fin !== "—") {
      if (agg === "arena") setIfSynced(inCfaf, fin);
      else setIfSynced(inCfag, fin);
    }
    setIfSynced(inMfActual, mfRaw);
    const sandRatioNum = parseOptionalNumber(sandRatioRaw);
    if (sandRatioNum !== null && sandRatioNum > 0) {
      setIfSynced(inPfaf, fmtAr(sandRatioNum, 1));
    }
    if (targetFcRaw) {
      const fcNum = parseOptionalNumber(targetFcRaw);
      if (fcNum !== null && fcNum >= 15 && fcNum <= 110) {
        setIfSynced(inFcHorm, String(Math.round(fcNum)));
      }
    }
    if (aathVal && (force || !manualEdited.has(selTipoGrueso.id))) {
      if (aathVal.startsWith("rodado")) {
        selTipoGrueso.value = "grava";
        if (agg === "arena") chkTrituracion.checked = false;
      } else if (aathVal.startsWith("triturado")) {
        selTipoGrueso.value = "piedra_partida";
        if (agg === "arena") chkTrituracion.checked = true;
      }
    }
    runCalc(true);
  }

  [inPfaf, inCfaf, inCfag, chkDesgaste, chkTrituracion, chkAbrasion, selTipoGrueso, selHusoGrueso, inMfActual, inMfDosif, inFcHorm, inLA, inLajosidad, inElongacion].forEach((node) => {
    node.addEventListener("change", () => {
      if (node.id) manualEdited.add(node.id);
      runCalc(true);
    });
  });

  const panel = el("details", { id: "cardAridosCirsocFisica", className: "panel bauhaus-panel-details", style: { border: "1px solid var(--border-color)", margin: 0 } }, [
    el("summary", { className: "panel-header", style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", cursor: "pointer" } }, [
      el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        el("span", { className: "panel-icon", text: "📐" }),
        el("h2", { text: "Verificación Física y Compensación LFAG (CIRSOC 200-24 Cap. 3)" })
      ])
    ]),
    el("div", { className: "panel-body" }, [
      el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "10px" } }, [
        el("span", { style: { fontSize: "0.74rem", color: "var(--text-muted)" }, text: "⚡ Prealimentado desde el lote activo y la mezcla de Hormigón." }),
        el("button", {
          type: "button",
          id: "btnSyncAridosCirsoc",
          className: "btn btn-secondary btn-xs",
          text: "🔄 Traer datos del árido activo",
          onClick: () => {
            manualEdited.clear();
            syncFromActiveAggregate({ force: true });
          }
        })
      ]),
      el("div", { className: "suelos-form-grid" }, [
        makeField("% Agregado Fino en mezcla PFAF (%):", inPfaf, "cirsocAridoPfaf"),
        makeField("Finos reales en Arena CFAF (%):", inCfaf, "cirsocAridoCfaf"),
        makeField("Finos reales en Grueso CFAG (%):", inCfag, "cirsocAridoCfag"),
        makeField("Tipo Agregado Grueso (Tabla 3.6):", selTipoGrueso, "cirsocAridoTipoGrueso"),
        makeField("Huso Grueso Oficial (Tabla 3.5):", selHusoGrueso, "cirsocAridoHusoGrueso"),
        makeField("MF Arena actual (Tabla 3.3):", inMfActual, "cirsocAridoMfActual"),
        makeField("MF Dosificación ref. (±0,20):", inMfDosif, "cirsocAridoMfDosif"),
        makeField("Clase Hormigón f'c (MPa):", inFcHorm, "cirsocAridoClaseHormigon"),
        makeField("Desgaste Los Ángeles IRAM 1532 (%):", inLA, "cirsocAridoLosAngeles"),
        makeField("Índice de Lajosidad IRAM 1687-1 (%):", inLajosidad, "cirsocAridoLajosidad"),
        makeField("Índice de Elongación IRAM 1687-2 (%):", inElongacion, "cirsocAridoElongacion")
      ]),
      el("div", { style: { display: "flex", flexWrap: "wrap", gap: "16px", margin: "10px 0 12px 0", fontSize: "0.78rem" } }, [
        el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkDesgaste, "Hormigón sujeto a desgaste superficial (LFAF 3,0%)"]),
        el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkTrituracion, "Arena de trituración (+2,0% LFAF)"]),
        el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkAbrasion, "Agregado expuesto a abrasión (LA ≤ 30%)"])
      ]),
      el("div", { style: { marginBottom: "8px" } }, [
        el("button", {
          type: "button",
          id: "btnCalcAridosCirsocFisica",
          className: "btn btn-primary",
          text: "📐 Verificar Cap. 3 y Compensación LFAG",
          onClick: () => runCalc(true)
        })
      ]),
      statusBox,
      kpiBox
    ])
  ]);

  mountEl.appendChild(panel);
  syncFromActiveAggregate({ force: false });

  if (typeof window !== "undefined") {
    window.addEventListener("aridos:ensayo-actualizado", () => syncFromActiveAggregate({ force: false }));
    window.addEventListener("hormigon:dosificacion-actualizada", () => syncFromActiveAggregate({ force: false }));
  }

  return { recalculate: () => runCalc(true), syncFromActive: () => syncFromActiveAggregate({ force: true }) };
}

export function mountAridosCirsocRasPanel(mountEl) {
  if (!mountEl) return {};
  clearNode(mountEl);

  const selModo = el("select", { id: "cirsocRasModo", className: "form-select" }, [
    el("option", { value: "region", text: "Por Provincia / Cantera (Tabla A2-2.2)" }),
    el("option", { value: "ensayo", text: "Por Ensayo de Expansión (Tabla A2-2.1)" })
  ]);
  const selRegion = el(
    "select",
    { id: "cirsocRasRegion", className: "form-select" },
    CIRSOC_RAS_REGIONES_A2_2_2.map((r) => el("option", { value: r.id, text: `${r.label} (${r.reactividad})` }))
  );
  selRegion.value = "buenos_aires_olavarria";

  const selMetodo = el("select", { id: "cirsocRasMetodoEnsayo", className: "form-select" }, [
    el("option", { value: "IRAM_1674", text: "IRAM 1674 (Barra de mortero · 16 días)" }),
    el("option", { value: "IRAM_1700_60C", text: "IRAM 1700 a 60 °C (Prisma hormigón · 13 sem.)" }),
    el("option", { value: "IRAM_1700_38C", text: "IRAM 1700 a 38 °C (Prisma hormigón · 52 sem.)" })
  ]);
  const inExpansion = createDecimalInput({ id: "cirsocRasExpansionPct", className: "form-input", value: "0,35", min: "0", max: "10", step: "0.01", placeholder: "ej. 0,35 · %" });

  const selExposicion = el("select", { id: "cirsocRasExposicion", className: "form-select" }, [
    el("option", { value: "seco_menor_090", text: "Ambiente seco · espesor ≤ 0,90 m" }),
    el("option", { value: "seco_mayor_090", text: "Ambiente seco · elemento masivo > 0,90 m" }),
    el("option", { value: "humedo_sumergido", text: "Ambiente húmedo / enterrado / sumergido", selected: true }),
    el("option", { value: "humedo_alcalis_externos", text: "Húmedo + aporte de álcalis externos / deshielo" })
  ]);
  selExposicion.value = "humedo_sumergido";

  const selEstructura = el("select", { id: "cirsocRasEstructura", className: "form-select" }, [
    el("option", { value: "S1", text: "S1 — Baja consecuencia / vida útil reducida" }),
    el("option", { value: "S2", text: "S2 — Estructura común de edificios / obras menores" }),
    el("option", { value: "S3", text: "S3 — Puentes, pavimentos, túneles y presas medianas", selected: true }),
    el("option", { value: "S4", text: "S4 — Grandes presas, centrales nucleares / críticas" })
  ]);
  selEstructura.value = "S3";

  const selAlcalisCem = el("select", { id: "cirsocRasAlcalisCemento", className: "form-select" }, [
    el("option", { value: "lt_070", text: "Álcalis cemento < 0,70% Na₂Oeq (Bajo)" }),
    el("option", { value: "070_100", text: "Álcalis cemento 0,70–1,00% Na₂Oeq (Medio)", selected: true }),
    el("option", { value: "100_125", text: "Álcalis cemento 1,00–1,25% Na₂Oeq (Alto · Tabla A2-2.9)" })
  ]);
  selAlcalisCem.value = "070_100";

  const wrapRegion = makeField("Provincia / Cantera Argentina (Tabla A2-2.2):", selRegion, "cirsocRasRegion");
  const wrapMetodo = makeField("Método de Ensayo (Tabla A2-2.1):", selMetodo, "cirsocRasMetodoEnsayo");
  const wrapExp = makeField("Expansión medida (%):", inExpansion, "cirsocRasExpansionPct");

  function syncModeFields() {
    const isEnsayo = selModo.value === "ensayo";
    wrapRegion.style.display = isEnsayo ? "none" : "flex";
    wrapMetodo.style.display = isEnsayo ? "flex" : "none";
    wrapExp.style.display = isEnsayo ? "flex" : "none";
  }

  const statusBox = el("div", { id: "cirsocRasStatus", style: { marginTop: "10px" } });
  const kpiBox = el("div", { id: "cirsocRasResultados", style: { marginTop: "10px" } });
  const prescEl = el("p", {
    id: "cirsocRasPrescripcion",
    style: { fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "10px", lineHeight: "1.45" }
  });

  function runRasCalc() {
    syncModeFields();
    const res = evaluarRasAnexoA22({
      modo: selModo.value,
      metodoEnsayo: selMetodo.value,
      expansionPct: parseOptionalNumber(inExpansion.value),
      regionId: selRegion.value,
      exposicion: selExposicion.value,
      claseEstructura: selEstructura.value,
      alcalisCemento: selAlcalisCem.value
    });

    if (!res.ok) {
      clearNode(kpiBox);
      prescEl.textContent = "";
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      return;
    }

    const d = res.data;
    renderStatusBox(statusBox, {
      warnings: res.warnings,
      successMsg: `Anexo A2-2 · Reactividad ${d.reactividad} · Riesgo ${d.riesgo}/5 · Nivel de Prevención ${d.nivelPrevencion}.`
    });

    const topeTxt = d.topeAlcalisKgM3 !== null
      ? `≤ ${fmtAr(d.topeAlcalisKgM3, 1)} kg Na₂Oeq/m³`
      : "Sin tope (V)";

    renderKpiGrid(kpiBox, [
      { label: "Reactividad / Riesgo RAS", value: `${d.reactividad} · Riesgo ${d.riesgo}`, subtext: d.origenReactividad, tone: d.riesgo >= 4 ? "warning" : "info" },
      { label: "Nivel de Prevención (Tabla A2-2.5)", value: `Nivel ${d.nivelPrevencion}`, subtext: `Estructura ${d.claseEstructura}`, tone: ["Y", "Z", "ZZ"].includes(d.nivelPrevencion) ? "warning" : "success" },
      { label: "Tope Máximo Álcalis Hormigón", value: topeTxt, subtext: d.requiereAdicionObligatoria ? "Adición obligatoria" : "Opción por tope o adición", tone: d.topeAlcalisKgM3 ? "info" : "success" },
      {
        label: "Adición Mínima Activa (Tabla A2-2.7/9)",
        value: d.nivelPrevencion === "V" ? "0%" : `CV ≥ ${d.adicionesMinPct.cenizaVolante}% · Esc ≥ ${d.adicionesMinPct.escoria}% · HS ≥ ${d.adicionesMinPct.humoSilice}%`,
        subtext: "Ceniza volante / Escoria / Humo de sílice"
      }
    ]);
    prescEl.textContent = d.prescripcionTexto;
  }

  [selModo, selRegion, selMetodo, inExpansion, selExposicion, selEstructura, selAlcalisCem].forEach((node) => {
    node.addEventListener("change", runRasCalc);
  });

  const panel = el("section", { id: "cardAridosCirsocRas", className: "panel", style: { border: "1px solid var(--border-color)" } }, [
    el("div", { className: "panel-header", style: { display: "flex", alignItems: "center", gap: "8px" } }, [
      el("span", { className: "panel-icon", text: "🛡️" }),
      el("h2", { text: "Evaluador de Reacción Álcali-Sílice — RAS (CIRSOC 200-24 Anexo A2-2)" })
    ]),
    el("div", { className: "panel-body" }, [
      el("div", { className: "suelos-form-grid" }, [
        makeField("Origen de calificación RAS:", selModo, "cirsocRasModo"),
        wrapRegion,
        wrapMetodo,
        wrapExp,
        makeField("Tamaño / Exposición (Tabla A2-2.3):", selExposicion, "cirsocRasExposicion"),
        makeField("Clase de Estructura (Tabla A2-2.4):", selEstructura, "cirsocRasEstructura"),
        makeField("Álcalis del Cemento (Tabla A2-2.9):", selAlcalisCem, "cirsocRasAlcalisCemento")
      ]),
      el("div", { style: { marginTop: "10px", marginBottom: "8px" } }, [
        el("button", {
          type: "button",
          id: "btnCalcCirsocRas",
          className: "btn btn-primary",
          text: "🛡️ Evaluar Prevención RAS (Anexo A2-2)",
          onClick: runRasCalc
        })
      ]),
      statusBox,
      kpiBox,
      prescEl
    ])
  ]);

  mountEl.appendChild(panel);
  runRasCalc();

  return { recalculate: runRasCalc };
}

export function initAridosCirsoc200_24Panels() {
  const mFis = document.getElementById("aridosCirsocFisicaMount");
  const mRas = document.getElementById("aridosCirsocRasMount");
  if (!mFis && !mRas) return;

  const fisHandle = mFis ? mountAridosCirsocFisicaPanel(mFis) : null;
  const rasHandle = mRas ? mountAridosCirsocRasPanel(mRas) : null;

  const curStd = window.HormigonProjectConfig?.getTabStandard?.("aridos") || "AR";
  const isAR = curStd === "AR";
  if (mFis) {
    mFis.style.display = isAR ? "" : "none";
    mFis.setAttribute("data-norm-hidden", isAR ? "0" : "1");
  }
  if (mRas) {
    mRas.style.display = isAR ? "" : "none";
    mRas.setAttribute("data-norm-hidden", isAR ? "0" : "1");
  }

  if (typeof window !== "undefined") {
    window.HormigonAridosCirsoc200_24 = {
      recalculateFisica: () => fisHandle?.recalculate?.(),
      recalculateRas: () => rasHandle?.recalculate?.()
    };
  }
}

if (typeof document !== "undefined") {
  const register = () => registerTabInit("laboratorio-aridos", [initAridosCirsoc200_24Panels]);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", register);
  } else {
    register();
  }
}
