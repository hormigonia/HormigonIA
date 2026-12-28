/**
 * Control de Recepción de Hormigón Fresco en Obra (Piso 8 de #tab-produccion).
 * Desacoplado de public/geotecnia.js:
 * - Cálculos en FastAPI vía /api/produccion/recepcion (src/lib/produccionApi.js)
 * - Persistencia en Supabase (disciplina='hormigon', tipo_ensayo='recepcion_hormigon_fresco')
 *   y fallback localStorage ('hormigonmix_produccion_store_v1')
 * - Construcción DOM 100% segura (cero innerHTML, cero alert())
 */

import { registerTabInit } from "../../lib/lazyInit.js";
import { evaluarRecepcionHormigon } from "../../lib/produccionApi.js";
import {
  buildProduccionBackupPayload,
  fetchProduccionRecordsAsync,
  importProduccionBackupJson,
  loadLocalProduccionStore,
  saveLocalProduccionStore,
  saveProduccionRecordAsync,
  subscribeProduccionAuthChanges,
  syncLocalProduccionToCloudAsync,
  validateProduccionBackupFile
} from "./produccionHistoryStore.js";

let lastFreshConcreteResult = null;
let lastFreshConcreteInputs = null;
let freshSyncDirty = false;
let currentFreshRecords = [];
let lastAuthState = { loggedIn: false, email: null, userId: null };
let isRecepcionInitialized = false;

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
      } else if (k === "dataset" && typeof v === "object") {
        for (const [dk, dv] of Object.entries(v)) {
          if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
        }
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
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

function notifyToast(msg, type = "info") {
  if (typeof window !== "undefined" && typeof window.showToast === "function") {
    window.showToast(msg, type);
  }
}

function parseDecimal(rawVal, fallback = null) {
  if (rawVal === undefined || rawVal === null) return fallback;
  const cleaned = String(rawVal).trim().replace(",", ".");
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : fallback;
}

function getLocalTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getActiveNorma() {
  const sel = document.getElementById("selectNormaProfile");
  return sel?.value === "CODE_21_UNE" ? "CODE_21_UNE" : "CIRSOC_201";
}

function updateFreshConcreteDates(scheduled = null) {
  const dateInp = document.getElementById("inputFreshPourDate");
  const el7 = document.getElementById("dateFresh7d");
  const el14 = document.getElementById("dateFresh14d");
  const el28 = document.getElementById("dateFresh28d");

  if (scheduled && scheduled["7_dias_iso"] && scheduled["14_dias_iso"] && scheduled["28_dias_iso"]) {
    const fmtIso = (iso) => {
      const d = new Date(`${iso}T12:00:00`);
      return Number.isNaN(d.getTime())
        ? iso
        : d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
    };
    if (el7) el7.textContent = fmtIso(scheduled["7_dias_iso"]);
    if (el14) el14.textContent = fmtIso(scheduled["14_dias_iso"]);
    if (el28) el28.textContent = fmtIso(scheduled["28_dias_iso"]);
    return;
  }

  let baseDate = new Date();
  if (dateInp) {
    if (!dateInp.value) dateInp.value = getLocalTodayISO();
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateInp.value)) {
      const parsed = new Date(`${dateInp.value}T12:00:00`);
      if (!Number.isNaN(parsed.getTime())) baseDate = parsed;
    }
  }

  const d7 = new Date(baseDate);
  d7.setDate(baseDate.getDate() + 7);
  const d14 = new Date(baseDate);
  d14.setDate(baseDate.getDate() + 14);
  const d28 = new Date(baseDate);
  d28.setDate(baseDate.getDate() + 28);
  const fmt = (d) => d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });

  if (el7) el7.textContent = fmt(d7);
  if (el14) el14.textContent = fmt(d14);
  if (el28) el28.textContent = fmt(d28);
}

export function getProduccionConcreteSourceMode() {
  const sel = document.getElementById("selectProdConcreteSource");
  return sel?.value === "external" ? "external" : "active_mix";
}

export function setProduccionConcreteSourceMode(mode, { syncNow = true, silent = true } = {}) {
  const next = mode === "external" ? "external" : "active_mix";
  const sel = document.getElementById("selectProdConcreteSource");
  if (sel) sel.value = next;

  const btnActive = document.getElementById("btnProdSourceActiveMix");
  const btnExternal = document.getElementById("btnProdSourceExternal");
  const badge = document.getElementById("lblProdConcreteSourceStatus");
  const btnSync = document.getElementById("btnSyncFreshFromMix");
  const isLinked = next === "active_mix";

  if (btnActive) {
    btnActive.classList.toggle("active", isLinked);
    btnActive.setAttribute("aria-selected", isLinked ? "true" : "false");
  }
  if (btnExternal) {
    btnExternal.classList.toggle("active", !isLinked);
    btnExternal.setAttribute("aria-selected", !isLinked ? "true" : "false");
  }
  if (badge) {
    badge.textContent = isLinked
      ? "Nominales vinculados en solo lectura desde Laboratorio de Hormigón"
      : "Modo externo activo: clase, asentamiento nominal y f'c de edición libre";
  }
  if (btnSync) {
    btnSync.style.display = isLinked ? "none" : "inline-flex";
  }

  ["inputFreshClass", "inputFreshSlumpNominal", "inputProbetasFc"].forEach((id) => {
    const inp = document.getElementById(id);
    if (!inp) return;
    inp.readOnly = isLinked;
    inp.classList.toggle("input-synced-readonly", isLinked);
    if (isLinked) {
      inp.setAttribute("title", "Vinculado a la mezcla activa del proyecto (cambiá a Hormigón externo para editar)");
    } else if (inp.getAttribute("title") === "Vinculado a la mezcla activa del proyecto (cambiá a Hormigón externo para editar)") {
      inp.removeAttribute("title");
    }
  });

  freshSyncDirty = !isLinked;
  if (isLinked && syncNow) {
    syncFreshConcreteFromActiveMix(silent);
  }
  window.dispatchEvent(new CustomEvent("produccion:origen-cambiado", { detail: { mode: next } }));
}

export function syncFreshConcreteFromActiveMix(silent = false) {
  const mode = getProduccionConcreteSourceMode();
  if (silent && (freshSyncDirty || mode === "external")) return;

  const targetStrength = document.getElementById("inputTargetStrength")?.value?.trim();
  const slumpTarget = document.getElementById("inputSlumpTarget")?.value;
  const tempConcrete = document.getElementById("inputTempConcrete")?.value;
  const forecastDate = document.getElementById("inputForecastDate")?.value;

  const elClass = document.getElementById("inputFreshClass");
  const elSlumpNom = document.getElementById("inputFreshSlumpNominal");
  const elProbetasFc = document.getElementById("inputProbetasFc");
  const elTempConc = document.getElementById("inputFreshTempConcrete");
  const elPourDate = document.getElementById("inputFreshPourDate");

  if (elClass && targetStrength) {
    const fcClean = targetStrength.replace(/^H-?/i, "").trim();
    elClass.value = /^H/i.test(targetStrength) ? targetStrength.toUpperCase() : `H-${fcClean}`;
  }
  if (elProbetasFc && targetStrength) {
    const fcNum = parseDecimal(targetStrength.replace(/^H-?/i, ""), null);
    if (fcNum !== null) elProbetasFc.value = String(fcNum);
  }
  if (elSlumpNom && slumpTarget !== undefined && slumpTarget !== "") {
    const parsedSlump = parseDecimal(slumpTarget, null);
    if (parsedSlump !== null) elSlumpNom.value = parsedSlump.toFixed(1);
  }

  if (!silent) {
    if (elTempConc && tempConcrete !== undefined && tempConcrete !== "") {
      const parsedTc = parseDecimal(tempConcrete, null);
      if (parsedTc !== null) elTempConc.value = parsedTc.toFixed(1);
    }
    if (elPourDate && forecastDate && /^\d{4}-\d{2}-\d{2}$/.test(forecastDate)) {
      elPourDate.value = forecastDate;
    }
    updateFreshConcreteDates();
    notifyToast("Parámetros sincronizados desde el diseño activo.", "info");
  }
}

function sendFreshConcreteToRheology() {
  const slumpMed = document.getElementById("inputFreshSlumpMeasured")?.value;
  const tempConc = document.getElementById("inputFreshTempConcrete")?.value;

  const targetSlump = document.getElementById("inputSlumpMeasured");
  const targetTemp = document.getElementById("inputTempConcrete");
  if (targetSlump && slumpMed !== undefined && slumpMed !== "") {
    targetSlump.value = String(slumpMed).replace(",", ".");
  }
  if (targetTemp && tempConc !== undefined && tempConc !== "") {
    targetTemp.value = String(tempConc).replace(",", ".");
  }

  const qcAccordionBody = document.getElementById("qcAccordionBody");
  const btnToggleQCAccordion = document.getElementById("btnToggleQCAccordion");
  if (qcAccordionBody && qcAccordionBody.style.display === "none" && btnToggleQCAccordion) {
    btnToggleQCAccordion.click();
  }

  if (typeof window !== "undefined" && typeof window.switchProduccionSubtab === "function") {
    window.switchProduccionSubtab("receta-piloto");
  } else if (typeof window !== "undefined" && typeof window.setProduccionWorkMode === "function") {
    window.setProduccionWorkMode("pilot");
  }
  document.getElementById("tabBtnRheology")?.click();
  document.getElementById("qualityControlPanelUnified")?.scrollIntoView({ behavior: "smooth", block: "start" });
  notifyToast("Asentamiento y temperatura enviados a Ajuste Reológico.", "info");
}

function displayFreshConcreteResults(res) {
  const badge = document.getElementById("badgeFreshVerdict");
  const tolEl = document.getElementById("textFreshToleranceInfo");
  const alertsContainer = document.getElementById("freshAlertsContainer");
  if (!badge || !alertsContainer || !res) return;

  const asen = res.asentamiento || {};
  const isConforme = Boolean(asen.conforme) && res.dictamen !== "NO CONFORME";
  const tol = Number(asen.tolerancia_cm ?? 2.0);
  const med = Number(asen.medido_cm ?? 0);
  const nom = Number(asen.nominal_cm ?? 0);

  const labelDictamen =
    res.dictamen || (isConforme ? "CONFORME (IRAM 1666)" : "FUERA DE TOLERANCIA");
  badge.textContent = res.norma === "CODE_21_UNE" ? `${labelDictamen} (CódE-21)` : `${labelDictamen} (IRAM 1666)`;
  badge.style.background = isConforme ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)";
  badge.style.borderColor = isConforme ? "#10b981" : "#ef4444";
  badge.style.color = isConforme ? "#10b981" : "#ef4444";

  if (tolEl) {
    if (res.norma === "CODE_21_UNE" && Array.isArray(asen.rango_admisible_mm)) {
      tolEl.textContent = `Consistencia ${asen.consistencia_especificada || ""}: rango ${asen.rango_admisible_mm[0]}–${asen.rango_admisible_mm[1]} mm (Medido ${(med * 10).toFixed(0)} mm)`;
    } else {
      tolEl.textContent = `Tolerancia IRAM 1666: ±${tol.toFixed(1)} cm (Medido ${med.toFixed(1)} cm vs Nominal ${nom.toFixed(1)} cm)`;
    }
  }

  clearNode(alertsContainer);
  const alertas = Array.isArray(res.alertas) ? res.alertas : [];
  if (alertas.length > 0) {
    alertas.forEach((a) => {
      alertsContainer.appendChild(
        el("div", { className: "alert-card alert-warning", text: String(a) })
      );
    });
  } else {
    alertsContainer.appendChild(
      el("div", {
        className: "alert-card alert-success",
        text: "Parámetros térmicos, de descarga y de fluidez conformes con la normativa."
      })
    );
  }
}

export async function evaluateFreshConcrete() {
  const slumpMedRaw = parseDecimal(document.getElementById("inputFreshSlumpMeasured")?.value, null);
  const slumpNomRaw = parseDecimal(document.getElementById("inputFreshSlumpNominal")?.value, 10.0);
  const tempAmbRaw = parseDecimal(document.getElementById("inputFreshTempAmbient")?.value, 20.0);
  const tempConcRaw = parseDecimal(document.getElementById("inputFreshTempConcrete")?.value, 22.0);
  const waterAddedRaw = parseDecimal(document.getElementById("inputFreshWaterAdded")?.value, 0.0);
  const dischargeTimeRaw = parseDecimal(document.getElementById("inputFreshDischargeTime")?.value, 45.0);
  const cylindersRaw = parseInt(
    String(document.getElementById("inputFreshCylinders")?.value ?? "4").replace(",", "."),
    10
  );

  const remito = document.getElementById("inputFreshRemito")?.value?.trim() || "R-001";
  const clase = document.getElementById("inputFreshClass")?.value?.trim() || "H-21";
  const fechaMoldeo = document.getElementById("inputFreshPourDate")?.value || getLocalTodayISO();
  const norma = getActiveNorma();

  if (slumpMedRaw === null || slumpMedRaw < 0) {
    notifyToast("Ingresá un asentamiento medido válido (cm).", "warning");
    return null;
  }

  const payload = {
    norma,
    remito_numero: remito,
    clase_especificada: clase,
    asentamiento_medido_cm: slumpMedRaw,
    asentamiento_nominal_cm: slumpNomRaw ?? 10.0,
    temp_ambiente_c: tempAmbRaw ?? 20.0,
    temp_hormigon_c: tempConcRaw ?? 22.0,
    agua_agregada_litros: Math.max(0.0, waterAddedRaw ?? 0.0),
    tiempo_descarga_min: Math.max(0.0, Math.min(600.0, dischargeTimeRaw ?? 45.0)),
    probetas_moldeadas: Number.isFinite(cylindersRaw) && cylindersRaw >= 0 ? cylindersRaw : 4,
    fecha_moldeo_iso: /^\d{4}-\d{2}-\d{2}$/.test(fechaMoldeo) ? fechaMoldeo : getLocalTodayISO()
  };

  const alertsContainer = document.getElementById("freshAlertsContainer");
  if (alertsContainer) {
    clearNode(alertsContainer);
    alertsContainer.appendChild(
      el("div", {
        className: "alert-card alert-info",
        text: "⏳ Evaluando recepción de hormigón fresco en servidor..."
      })
    );
  }

  const resp = await evaluarRecepcionHormigon(payload);
  if (!resp.ok || !resp.data) {
    lastFreshConcreteResult = null;
    lastFreshConcreteInputs = null;
    const errMsg = (resp.errors && resp.errors[0]) || "No se pudo evaluar la recepción de hormigón fresco.";
    if (alertsContainer) {
      clearNode(alertsContainer);
      alertsContainer.appendChild(el("div", { className: "alert-card alert-error", text: `❌ ${errMsg}` }));
    }
    notifyToast(errMsg, "error");
    return null;
  }

  lastFreshConcreteInputs = payload;
  lastFreshConcreteResult = resp.data;
  updateFreshConcreteDates(resp.data.fechas_ensayo_programadas);
  displayFreshConcreteResults(lastFreshConcreteResult);
  return lastFreshConcreteResult;
}

function loadSavedFreshRecord(recordId) {
  const rec = currentFreshRecords.find((item) => item.id === recordId || item.code === recordId);
  if (!rec) return;
  const r = rec.resultados || {};
  const asen = r.asentamiento || {};
  const temps = r.temperaturas || {};

  const setVal = (id, val) => {
    const node = document.getElementById(id);
    if (node && val !== undefined && val !== null) node.value = String(val);
  };

  setProduccionConcreteSourceMode("external", { syncNow: false, silent: true });
  setVal("inputFreshRemito", rec.delivery_note || r.remito || "");
  setVal("inputFreshPourDate", rec.pour_date || (rec.createdAt ? rec.createdAt.slice(0, 10) : getLocalTodayISO()));
  setVal("inputFreshClass", rec.concrete_class || r.clase || "");
  setVal("inputFreshSlumpNominal", asen.nominal_cm ?? "");
  setVal("inputFreshSlumpMeasured", asen.medido_cm ?? "");
  setVal("inputFreshTempAmbient", temps.ambiente_c ?? "");
  setVal("inputFreshTempConcrete", temps.hormigon_c ?? "");
  setVal("inputFreshWaterAdded", r.agua_incorporada_l ?? 0);
  setVal("inputFreshCylinders", r.probetas_moldeadas ?? 4);

  freshSyncDirty = true;
  lastFreshConcreteResult = JSON.parse(JSON.stringify(r));
  lastFreshConcreteInputs = JSON.parse(JSON.stringify(rec.inputs || {}));
  updateFreshConcreteDates(r.fechas_ensayo_programadas);
  displayFreshConcreteResults(lastFreshConcreteResult);
  notifyToast(`Recepción ${rec.code} (Remito ${rec.delivery_note || "-"}) cargada.`, "info");
}

function renderProduccionCloudSyncBar(cloudError = null) {
  const bar = document.getElementById("produccionCloudSyncBar");
  if (!bar) return;
  clearNode(bar);

  const pendingCount = currentFreshRecords.filter((r) => r && !r.cloud_id).length;
  if (!lastAuthState || !lastAuthState.loggedIn) {
    bar.appendChild(
      el("span", {
        className: "suelos-sync-note",
        text: "💾 Modo local: los registros de producción se guardan en este navegador. Iniciá sesión para sincronizar con tu cuenta."
      })
    );
    return;
  }

  const statusText = cloudError
    ? `⚠️ Sin conexión con Supabase (${cloudError}); trabajando en modo local.`
    : `☁️ Cuenta conectada (${lastAuthState.email || "Sesión activa"}) · Persistencia activa en Supabase (disciplina: hormigon)`;
  bar.appendChild(el("span", { className: "suelos-sync-note", text: statusText }));

  if (pendingCount > 0) {
    const btnSync = el("button", {
      type: "button",
      id: "btnSyncLocalProduccionToCloud",
      className: "btn btn-primary btn-xs",
      text: `☁️ Sincronizar registros de producción con mi cuenta (${pendingCount})`,
      onClick: async () => {
        btnSync.disabled = true;
        btnSync.textContent = "⏳ Sincronizando...";
        const res = await syncLocalProduccionToCloudAsync();
        await renderFreshConcreteHistory();
        if (res.ok) {
          renderImportStatus([], `Sincronización completada: ${res.synced} subido(s), ${res.skipped} ya existente(s) omitido(s).`);
          notifyToast(`Sincronización completa (${res.synced} registro(s)).`, "success");
        } else {
          renderImportStatus(res.errors || ["No se pudieron sincronizar todos los registros."], null);
          notifyToast("Error parcial al sincronizar registros con Supabase.", "warning");
        }
      }
    });
    bar.appendChild(btnSync);
  }
}

function renderImportStatus(errors = [], okMessage = null) {
  const box = document.getElementById("produccionImportStatusBox");
  if (!box) return;
  clearNode(box);

  if ((!errors || errors.length === 0) && !okMessage) {
    box.style.display = "none";
    return;
  }
  box.style.display = "block";
  if (okMessage) {
    box.appendChild(el("div", { className: "alert-card alert-success", text: `✅ ${okMessage}` }));
  }
  (errors || []).forEach((err) => {
    box.appendChild(el("div", { className: "alert-card alert-error", text: `❌ ${err}` }));
  });
}

function renderFreshHistoryTable(records = []) {
  const tbody = document.getElementById("bodySavedFreshLogs");
  if (!tbody) return;
  clearNode(tbody);

  const freshOnly = (records || []).filter((r) => r.tipo_ensayo === "recepcion_hormigon_fresco");
  if (freshOnly.length === 0) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", {
          colspan: "9",
          style: { color: "var(--text-muted)", padding: "10px" },
          text: "Sin recepciones registradas aún."
        })
      ])
    );
    return;
  }

  const ordered = [...freshOnly].reverse();
  ordered.forEach((item) => {
    const r = item.resultados || {};
    const asen = r.asentamiento || {};
    const temps = r.temperaturas || {};
    const dateStr = item.pour_date || (item.createdAt ? item.createdAt.slice(0, 10) : "-");
    const medStr = asen.medido_cm !== undefined ? Number(asen.medido_cm).toFixed(1) : "-";
    const nomStr = asen.nominal_cm !== undefined ? Number(asen.nominal_cm).toFixed(1) : "-";
    const tempStr = temps.hormigon_c !== undefined ? `${Number(temps.hormigon_c).toFixed(1)} °C` : "-";
    const probStr = r.probetas_moldeadas !== undefined ? String(r.probetas_moldeadas) : "-";
    const ok = Boolean(asen.conforme) && r.dictamen !== "NO CONFORME";
    const verdictText = ok ? "CONFORME" : "NO CONFORME";
    const verdictColor = ok ? "#10b981" : "#ef4444";
    const syncTag = item.cloud_id ? " ☁️" : "";

    const tr = el("tr", {}, [
      el("td", {}, [el("span", { className: "lot-code-badge", text: `${item.code}${syncTag}` })]),
      el("td", { text: dateStr }),
      el("td", {}, [el("strong", { text: item.delivery_note || "-" })]),
      el("td", { text: item.concrete_class || "-" }),
      el("td", { text: `${medStr} / ${nomStr} cm` }),
      el("td", { text: tempStr }),
      el("td", { text: probStr }),
      el("td", { style: { color: verdictColor, fontWeight: "bold" }, text: verdictText }),
      el("td", {}, [
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-xs btn-load-fresh",
          dataset: { code: item.code },
          text: "📂 Ver",
          onClick: () => loadSavedFreshRecord(item.id || item.code)
        })
      ])
    ]);
    tbody.appendChild(tr);
  });
}

export async function renderFreshConcreteHistory() {
  const { auth, records, cloudError } = await fetchProduccionRecordsAsync();
  lastAuthState = auth;
  currentFreshRecords = records;
  renderFreshHistoryTable(records);
  renderProduccionCloudSyncBar(cloudError);
  return records;
}

export async function saveFreshConcrete() {
  const evaluated = await evaluateFreshConcrete();
  if (!evaluated) return null;

  const mixName = document.getElementById("activeMixNameDisplay")?.textContent?.trim() || "";
  const pourDate = document.getElementById("inputFreshPourDate")?.value || getLocalTodayISO();
  const remito = document.getElementById("inputFreshRemito")?.value?.trim() || "R-001";
  const clase = document.getElementById("inputFreshClass")?.value?.trim() || "H-21";

  const saveRes = await saveProduccionRecordAsync(
    {
      tipo_ensayo: "recepcion_hormigon_fresco",
      estado: evaluated.dictamen === "CONFORME" ? "validado" : "borrador",
      pour_date: pourDate,
      mix_name: mixName,
      delivery_note: remito,
      concrete_class: clase,
      inputs: lastFreshConcreteInputs || {},
      resultados: evaluated,
      warnings: Array.isArray(evaluated.alertas) ? evaluated.alertas : []
    },
    { proyecto: mixName || "Obra Personal" }
  );

  await renderFreshConcreteHistory();
  if (saveRes.storage === "cloud") {
    notifyToast(`Recepción ${saveRes.record.code} (Remito ${remito}) guardada en Supabase.`, "success");
  } else if (saveRes.storage === "local_fallback") {
    notifyToast(`Recepción ${saveRes.record.code} guardada localmente; pendiente de sincronizar.`, "warning");
  } else {
    notifyToast(`Recepción ${saveRes.record.code} (Remito ${remito}) guardada localmente.`, "success");
  }
  return saveRes.record;
}

export function exportFreshLogsJSON() {
  const store = loadLocalProduccionStore();
  const allToExport = currentFreshRecords.length > 0 ? currentFreshRecords : store.records;
  const payload = buildProduccionBackupPayload(allToExport);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hormigonia_produccion_respaldo_${getLocalTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notifyToast(`Respaldo exportado (${payload.records.length} registro(s)).`, "success");
  return payload;
}

async function handleImportProduccionFile(file) {
  const fileCheck = validateProduccionBackupFile(file);
  if (!fileCheck.ok) {
    renderImportStatus([fileCheck.error], null);
    notifyToast(fileCheck.error, "error");
    return;
  }

  let text = "";
  try {
    text = await file.text();
  } catch {
    renderImportStatus(["No se pudo leer el archivo seleccionado."], null);
    return;
  }

  const store = loadLocalProduccionStore();
  const baseRecords = currentFreshRecords.length > 0 ? currentFreshRecords : store.records;
  const res = importProduccionBackupJson(text, baseRecords);
  if (!res.ok) {
    renderImportStatus(res.errors, null);
    notifyToast(res.errors[0] || "Respaldo JSON inválido.", "error");
    return;
  }

  if (res.newRecords.length > 0) {
    store.records.push(...res.newRecords);
    saveLocalProduccionStore(store);
  }
  await renderFreshConcreteHistory();
  const summary = `Importación completada: ${res.imported} nuevo(s), ${res.skippedDuplicates} duplicado(s) omitido(s)${res.rejectedInvalid > 0 ? `, ${res.rejectedInvalid} inválido(s)` : ""}.`;
  renderImportStatus([], summary);
  notifyToast(summary, "success");
}

export function initProduccionRecepcionPanel() {
  if (isRecepcionInitialized) return;
  isRecepcionInitialized = true;

  document.getElementById("btnEvalFreshConcrete")?.addEventListener("click", evaluateFreshConcrete);
  document.getElementById("btnSaveFreshConcrete")?.addEventListener("click", saveFreshConcrete);
  document.getElementById("btnSyncFreshFromMix")?.addEventListener("click", () => {
    setProduccionConcreteSourceMode("active_mix", { syncNow: true, silent: false });
  });
  document.getElementById("btnProdSourceActiveMix")?.addEventListener("click", () => {
    setProduccionConcreteSourceMode("active_mix", { syncNow: true, silent: true });
  });
  document.getElementById("btnProdSourceExternal")?.addEventListener("click", () => {
    setProduccionConcreteSourceMode("external", { syncNow: false, silent: true });
  });
  document.getElementById("selectProdConcreteSource")?.addEventListener("change", (e) => {
    setProduccionConcreteSourceMode(e.target.value, { syncNow: e.target.value === "active_mix", silent: true });
  });
  document.getElementById("btnSendFreshToRheology")?.addEventListener("click", sendFreshConcreteToRheology);
  document.getElementById("btnExportFreshLogsJson")?.addEventListener("click", exportFreshLogsJSON);

  const btnImport = document.getElementById("btnImportProduccionJson");
  const inputImport = document.getElementById("inputImportProduccionJson");
  if (btnImport && inputImport) {
    btnImport.addEventListener("click", () => {
      inputImport.value = "";
      inputImport.click();
    });
    inputImport.addEventListener("change", (e) => {
      const file = e.target?.files?.[0];
      if (file) handleImportProduccionFile(file);
    });
  }

  const dateInp = document.getElementById("inputFreshPourDate");
  if (dateInp) {
    if (!dateInp.value) dateInp.value = getLocalTodayISO();
    dateInp.addEventListener("change", () => updateFreshConcreteDates());
  }
  document.getElementById("inputFreshClass")?.addEventListener("input", () => {
    freshSyncDirty = true;
  });
  document.getElementById("inputFreshSlumpNominal")?.addEventListener("input", () => {
    freshSyncDirty = true;
  });

  window.addEventListener("hormigon:dosificacion-actualizada", () => {
    if (getProduccionConcreteSourceMode() === "active_mix") {
      syncFreshConcreteFromActiveMix(true);
    }
  });

  setProduccionConcreteSourceMode(getProduccionConcreteSourceMode(), { syncNow: true, silent: true });
  updateFreshConcreteDates();
  renderFreshConcreteHistory();
  subscribeProduccionAuthChanges(() => {
    renderFreshConcreteHistory();
  });
}

if (typeof window !== "undefined") {
  window.evaluateFreshConcrete = evaluateFreshConcrete;
  window.saveFreshConcrete = saveFreshConcrete;
  window.syncFreshConcreteFromActiveMix = syncFreshConcreteFromActiveMix;
  window.getProduccionConcreteSourceMode = getProduccionConcreteSourceMode;
  window.setProduccionConcreteSourceMode = setProduccionConcreteSourceMode;
  window.renderFreshConcreteHistory = renderFreshConcreteHistory;
  window.exportFreshLogsJSON = exportFreshLogsJSON;
  window.renderProduccionCloudSyncBar = renderProduccionCloudSyncBar;

  if (typeof document !== "undefined") {
    const register = () => registerTabInit("produccion", [initProduccionRecepcionPanel]);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", register);
    } else {
      register();
    }
  }
}
