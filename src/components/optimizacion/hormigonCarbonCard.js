/**
 * Tarjeta en vivo de Huella de Carbono (GWP A1-A3) y Semáforo EPD en 3. Laboratorio de Hormigón.
 * 100% server-side vía POST /api/optimizacion/carbono con debounce 250 ms, AbortController,
 * estado de carga atenuado sin valores viejos y fallback limpio ante caída de red.
 */

import { evaluarCarbonoMezcla } from "../../lib/optimizacionApi.js";
import { clearPlantLocation, getPlantRoute, getSiteLocation, subscribeSiteLocation } from "../../lib/siteLocation.js";

const DEBOUNCE_MS = 250;

export const CEMENT_TO_IRAM_DEFAULT = {
  CPC40: "CPC",
  CPC30: "CPC",
  CPN50: "CPN",
  LC3: "LC3"
};

const CEMENT_TO_ALLOWED_IRAM = {
  LC3: ["LC3", "CUSTOM"],
  CPN50: ["CPN", "CPF", "CUSTOM"],
  CPC40: ["CPC", "CPF", "CPE", "CPP", "CAH", "CUSTOM"],
  CPC30: ["CPC", "CPF", "CPE", "CPP", "CAH", "CUSTOM"]
};

export function getAllowedIramFamiliesForCategory(cementCategory) {
  const key = String(cementCategory || "CPC40").trim().toUpperCase();
  return CEMENT_TO_ALLOWED_IRAM[key] || CEMENT_TO_ALLOWED_IRAM.CPC40;
}

export function syncIramSelectForCementCategory(selCat, selIram, wrapCustom, { forceDefault = false } = {}) {
  if (!selIram) return;
  const catVal = selCat?.value || "CPC40";
  const allowed = getAllowedIramFamiliesForCategory(catVal);
  const allowedSet = new Set(allowed);
  Array.from(selIram.options).forEach((opt) => {
    opt.disabled = !allowedSet.has(opt.value);
  });
  const mappedDefault = CEMENT_TO_IRAM_DEFAULT[catVal] || allowed[0] || "CPC";
  if (forceDefault || !allowedSet.has(selIram.value)) {
    selIram.value = mappedDefault;
  }
  if (wrapCustom) {
    wrapCustom.style.display = selIram.value === "CUSTOM" ? "block" : "none";
  }
}

const SEMAPHORE_STYLES = {
  green: { bg: "rgba(16, 185, 129, 0.18)", fg: "#10b981", markerLeft: "15%" },
  blue: { bg: "rgba(59, 130, 246, 0.18)", fg: "#60a5fa", markerLeft: "40%" },
  amber: { bg: "rgba(245, 158, 11, 0.18)", fg: "#f59e0b", markerLeft: "68%" },
  red: { bg: "rgba(239, 68, 68, 0.18)", fg: "#ef4444", markerLeft: "90%" }
};

function parseDec(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  const normalized = String(val).trim().replace(",", ".");
  if (!normalized) return fallback;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : fallback;
}

function getEl(id) {
  return typeof document !== "undefined" ? document.getElementById(id) : null;
}

function setText(id, text) {
  const el = getEl(id);
  if (el) el.textContent = String(text ?? "—");
}

function buildPayloadFromDom() {
  const snap =
    typeof window !== "undefined" && typeof window.getHormigonActiveMixSnapshot === "function"
      ? window.getHormigonActiveMixSnapshot()
      : null;

  const tipoCemento = getEl("selectIramCementCarbon")?.value || snap?.tipo_cemento_iram || "CPC";
  const factorCustom = parseDec(getEl("inputCustomCementCo2Factor")?.value, null);
  const perfilTransporte = getEl("selectCarbonTransportProfile")?.value || snap?.perfil_transporte || "medio";

  const cementoKg = snap && snap.cemento_kg > 0 ? snap.cemento_kg : parseDec(getEl("inputCustomCement")?.value, 350);
  const resMpa = snap && snap.resistencia_fc_mpa > 0
    ? snap.resistencia_fc_mpa
    : parseDec(getEl("inputTargetStrength")?.value, 21);

  return {
    snapshot: snap,
    payload: {
      tipo_cemento: tipoCemento,
      ...(tipoCemento === "CUSTOM" && factorCustom !== null ? { factor_custom: factorCustom } : {}),
      cemento_kg: cementoKg,
      escoria_kg: snap?.escoria_kg ?? 0,
      ceniza_kg: snap?.ceniza_kg ?? 0,
      humo_silice_kg: 0,
      agua_kg: snap?.agua_kg ?? 165,
      superplastificante_kg: snap?.superplastificante_kg ?? 0,
      agregado_grueso_kg: snap?.agregado_grueso_kg ?? 1000,
      agregado_fino_kg: snap?.agregado_fino_kg ?? 780,
      resistencia_mpa: resMpa > 0 ? resMpa : 21,
      perfil_transporte: perfilTransporte
    }
  };
}

function setLoadingState() {
  const badge = getEl("carbonLiveStatusBadge");
  if (badge) {
    badge.textContent = "⏳ Actualizando huella...";
    badge.style.background = "rgba(245, 158, 11, 0.16)";
    badge.style.color = "#f59e0b";
  }
  const errBox = getEl("carbonLiveErrorBox");
  if (errBox) errBox.style.display = "none";

  const body = getEl("carbonLiveMetricsBody");
  if (body) {
    body.style.display = "block";
    body.style.opacity = "0.45";
    body.setAttribute("aria-busy", "true");
  }
  setText("carbonLiveGwpVal", "...");
  setText("carbonLiveIntensityVal", "...");
}

function setErrorState(message) {
  const badge = getEl("carbonLiveStatusBadge");
  if (badge) {
    badge.textContent = "Sin respuesta del servidor";
    badge.style.background = "rgba(239, 68, 68, 0.16)";
    badge.style.color = "#ef4444";
  }
  const body = getEl("carbonLiveMetricsBody");
  if (body) {
    body.style.display = "none";
    body.setAttribute("aria-busy", "false");
  }
  const errBox = getEl("carbonLiveErrorBox");
  const errTxt = getEl("carbonLiveErrorText");
  if (errTxt) {
    errTxt.textContent = message || "No se pudo consultar /api/optimizacion/carbono.";
  }
  if (errBox) {
    errBox.style.display = "flex";
  }
}

function renderReadyState(data, warnings, snapshot) {
  const errBox = getEl("carbonLiveErrorBox");
  if (errBox) errBox.style.display = "none";

  const scmBanner = getEl("carbonParetoScmBanner");
  const scmText = getEl("carbonParetoScmText");
  if (scmBanner && scmText) {
    const scm = snapshot?.pareto_scm_activo;
    if (scm && (Number(scm.escoria_kg) > 0 || Number(scm.ceniza_kg) > 0)) {
      scmText.textContent = `Adiciones Pareto activas: ${scm.estrategia || "SCM"} — Cemento ${Math.round(scm.cemento_kg)} kg/m³, Escoria ${Math.round(scm.escoria_kg)} kg/m³, Ceniza ${Math.round(scm.ceniza_kg)} kg/m³.`;
      scmBanner.style.display = "flex";
    } else {
      scmBanner.style.display = "none";
    }
  }

  const badge = getEl("carbonLiveStatusBadge");
  if (badge) {
    badge.textContent = `${data.cemento.codigo} (${data.cemento.factor_aplicado_kg_co2_por_kg} kg CO₂/kg)`;
    badge.style.background = "rgba(16, 185, 129, 0.14)";
    badge.style.color = "var(--accent)";
  }

  const body = getEl("carbonLiveMetricsBody");
  if (body) {
    body.style.display = "block";
    body.style.opacity = "1";
    body.setAttribute("aria-busy", "false");
  }

  setText("carbonLiveGwpVal", Number(data.gwp_kg_co2_m3).toFixed(1));
  setText("carbonLiveIntensityVal", Number(data.intensidad_kg_co2_por_mpa).toFixed(2));
  setText("carbonLiveEpdClass", data.benchmark_epd.clase);

  const diff = Number(data.benchmark_epd.diferencia_vs_mediana_pct);
  const diffStr = `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;
  setText("carbonLiveDiffPct", diffStr);

  const semBadge = getEl("carbonLiveSemaphoreBadge");
  const styleCfg = SEMAPHORE_STYLES[data.semaforo?.color] || SEMAPHORE_STYLES.blue;
  if (semBadge) {
    semBadge.textContent = data.semaforo?.etiqueta || "Evaluado";
    semBadge.style.background = styleCfg.bg;
    semBadge.style.color = styleCfg.fg;
  }

  const marker = getEl("carbonLiveMarker");
  if (marker) {
    marker.style.left = styleCfg.markerLeft;
  }

  setText("carbonLiveP20Lbl", `${data.benchmark_epd.p20_bajo_carbono} kg`);
  setText("carbonLiveP50Lbl", `${data.benchmark_epd.p50_mediana} kg`);
  setText("carbonLiveP80Lbl", `${data.benchmark_epd.p80_alto_carbono} kg`);

  setText("carbonLiveA1Cement", `${data.desglose.a1_cemento} kg CO₂`);
  setText("carbonLiveA1Scm", `${data.desglose.a1_adiciones} kg CO₂`);
  setText("carbonLiveA1Other", `${data.desglose.a1_aridos_agua_aditivos} kg CO₂`);
  setText("carbonLiveA2A3", `${data.desglose.a2_a3_transporte_planta} kg CO₂`);

  setText("carbonLiveWarningNote", Array.isArray(warnings) && warnings.length > 0 ? warnings[0] : "");
  renderA4Extension(data.gwp_kg_co2_m3);
}

function renderA4Extension(a1a3Value) {
  const block = getEl("carbonLiveA4Block");
  if (!block) return;
  const loc = getSiteLocation();
  const route = getPlantRoute();
  const baseVal = Number(a1a3Value);
  if (!Number.isFinite(baseVal)) {
    block.style.display = "none";
    return;
  }
  if (loc?.inSitu || route?.method === "in_situ") {
    block.style.display = "flex";
    setText(
      "carbonLiveA4Label",
      "Transporte a obra (A4 — Elaboración in situ en obra, 0,0 km · 0 min):"
    );
    setText("carbonLiveA4Value", "0,00 kg CO₂-eq/m³");
    setText("carbonLiveA1A4Total", `${baseVal.toFixed(1)} kg CO₂-eq/m³`);
    return;
  }
  if (!route) {
    block.style.display = "none";
    return;
  }
  const a4Val = route.method === "same_site" ? 0 : (Number(route.gwpA4KgCo2M3) || 0);
  const totalVal = baseVal + a4Val;
  block.style.display = "flex";
  const methodLabel =
    route.method === "same_site"
      ? "Misma ubicación < 50 m"
      : route.method === "osrm"
        ? "OSRM"
        : "Est. aprox.";
  setText(
    "carbonLiveA4Label",
    `Transporte a obra (A4 — Planta → Obra, ${Number(route.distanceKm).toFixed(1)} km · ${methodLabel}):`
  );
  setText("carbonLiveA4Value", `${a4Val > 0 ? "+" : ""}${a4Val.toFixed(2)} kg CO₂-eq/m³`);
  setText("carbonLiveA1A4Total", `${totalVal.toFixed(1)} kg CO₂-eq/m³`);
}

function initHormigonCarbonCard() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!getEl("hormigonLiveCarbonPanel")) return;

  let debounceTimer = null;
  let activeController = null;
  let latestSeq = 0;
  let lastEvaluation = null;

  async function executeFetch() {
    const seq = ++latestSeq;
    if (activeController) {
      activeController.abort();
    }
    activeController = new AbortController();

    const { snapshot, payload } = buildPayloadFromDom();
    if (!Number.isFinite(payload.cemento_kg) || payload.cemento_kg <= 0) {
      lastEvaluation = null;
      setErrorState("Indicá cemento > 0 kg/m³ para calcular la huella de carbono.");
      return null;
    }
    if (payload.tipo_cemento === "CUSTOM" && (!Number.isFinite(payload.factor_custom) || payload.factor_custom <= 0)) {
      lastEvaluation = null;
      setErrorState("Ingresá un factor EPD personalizado mayor a 0.");
      return null;
    }

    const res = await evaluarCarbonoMezcla(payload, { signal: activeController.signal });
    if (res.aborted || seq !== latestSeq) return null;

    if (!res.ok || !res.data) {
      lastEvaluation = null;
      setErrorState(res.errors?.[0] || "No se pudo obtener la evaluación GWP desde el servidor.");
      return null;
    }

    lastEvaluation = {
      data: res.data,
      warnings: Array.isArray(res.warnings) ? res.warnings : [],
      payload,
      snapshot
    };
    renderReadyState(res.data, res.warnings, snapshot);
    return lastEvaluation;
  }

  function scheduleRefresh({ immediate = false } = {}) {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
    setLoadingState();

    if (immediate) {
      return executeFetch();
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      executeFetch();
    }, DEBOUNCE_MS);
    return Promise.resolve(lastEvaluation);
  }

  const selCat = getEl("selectCementCategory");
  const selIram = getEl("selectIramCementCarbon");
  const wrapCustom = getEl("wrapCustomCementCo2Factor");
  const inpCustom = getEl("inputCustomCementCo2Factor");
  const selTransp = getEl("selectCarbonTransportProfile");

  if (selCat && selIram) {
    syncIramSelectForCementCategory(selCat, selIram, wrapCustom, { forceDefault: false });
    selCat.addEventListener("change", () => {
      syncIramSelectForCementCategory(selCat, selIram, wrapCustom, { forceDefault: true });
      if (window.__suppressAutoCarbonHook) return;
      scheduleRefresh();
    });
  }

  if (selIram) {
    selIram.addEventListener("change", () => {
      if (wrapCustom) {
        wrapCustom.style.display = selIram.value === "CUSTOM" ? "block" : "none";
      }
      if (!window.__suppressAutoCarbonHook) scheduleRefresh();
    });
  }

  if (inpCustom) {
    inpCustom.addEventListener("input", () => {
      if (!window.__suppressAutoCarbonHook) scheduleRefresh();
    });
  }

  if (selTransp) {
    selTransp.addEventListener("change", () => {
      if (!window.__suppressAutoCarbonHook) scheduleRefresh();
    });
  }

  getEl("btnRetryLiveCarbon")?.addEventListener("click", () => scheduleRefresh({ immediate: true }));
  getEl("btnClearParetoScm")?.addEventListener("click", () => {
    window.clearActiveParetoScmContext?.();
  });
  getEl("btnCarbonClearPlant")?.addEventListener("click", () => {
    if (typeof window.switchTab === "function") {
      window.switchTab("proyecto-obra");
    } else {
      document.querySelector('.nav-tab[data-tab="proyecto-obra"]')?.click();
    }
  });
  subscribeSiteLocation(() => {
    renderA4Extension(lastEvaluation?.data?.gwp_kg_co2_m3);
  });
  getEl("btnGoToOptimizacionTab")?.addEventListener("click", () => {
    const tabBtn = document.querySelector('.nav-tab[data-tab="optimizacion-ia"]');
    if (tabBtn) tabBtn.click();
    getEl("btnOptImportActiveMix")?.click();
  });

  window.addEventListener("hormigon:dosificacion-actualizada", () => {
    syncIramSelectForCementCategory(selCat, selIram, wrapCustom, { forceDefault: false });
    if (window.__suppressAutoCarbonHook) return;
    scheduleRefresh();
  });

  window.HormigonCarbonCard = {
    refresh: (opts = {}) => scheduleRefresh(opts),
    getLastEvaluation: () => lastEvaluation,
    isPending: () => Boolean(debounceTimer)
  };

  // Disparo inicial diferido para dar tiempo a que app_v2 complete su primera dosificación
  setTimeout(() => {
    if (!window.__suppressAutoCarbonHook) {
      scheduleRefresh({ immediate: true });
    }
  }, 350);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHormigonCarbonCard);
  } else {
    initHormigonCarbonCard();
  }
}
