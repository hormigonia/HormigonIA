/**
 * Controlador visual de Etapa 2 para arquitectura multi-norma:
 * - Temas por norma (`data-norm-theme="AR" | "ES" | "US"`) y banners de cita exclusiva
 * - Bloqueo en gris claro de secciones/tarjetas/opciones incompatibles (sin ocultar)
 * - Marcado en rojo (`.norm-missing-field`) de campos requeridos al migrar de norma
 * Construcción 100% DOM segura (cero innerHTML).
 */

import {
  formatStrengthDesignation,
  getAridosSieveDisplayLabel,
  getCementFamilyCatalog,
  getHormigonNormDisplayLabel,
  getProbetasTitle,
  getProctorNormLabels,
  getSieveFamily,
  getTabMeta,
  migrateSievesBetweenNorms,
  normalizeStandard
} from "../../lib/normativeEngine.js";

export const MISSING_FIELD_TOOLTIP = "Dato requerido para la norma activa — no existe en la norma anterior";

const TAB_DOM_MAP = {
  suelos: "tab-geotecnia",
  aridos: "tab-laboratorio-aridos",
  hormigon: "tab-laboratorio-hormigon",
  produccion: "tab-produccion",
  optimizacion: "tab-optimizacion-ia"
};

function dom(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null) continue;
    if (k === "className") node.className = v;
    else if (k === "text") node.textContent = String(v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else node.setAttribute(k, String(v));
  }
  for (const child of children || []) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

export function setBlockNormLocked(containerEl, locked, badgeText = "Incompatible con norma activa") {
  if (!containerEl) return;

  let badge = containerEl.querySelector(":scope > .norm-locked-badge");
  const controls = containerEl.querySelectorAll("input, select, textarea, button");

  if (locked) {
    containerEl.classList.add("norm-locked-block");
    containerEl.setAttribute("data-norm-locked", "1");
    if (!badge) {
      badge = dom("div", { className: "norm-locked-badge", text: badgeText });
      containerEl.prepend(badge);
    } else {
      badge.textContent = badgeText;
    }

    controls.forEach((ctrl) => {
      if (ctrl.dataset.normLocked !== "1") {
        ctrl.dataset.normPrevDisabled = ctrl.disabled ? "1" : "0";
        if (ctrl.tagName === "INPUT" && ctrl.type !== "checkbox" && ctrl.type !== "radio") {
          ctrl.dataset.normPrevPlaceholder = ctrl.getAttribute("placeholder") || "";
          ctrl.setAttribute("placeholder", "—");
        }
      }
      ctrl.dataset.normLocked = "1";
      ctrl.disabled = true;
      ctrl.setAttribute("title", badgeText);
    });
  } else {
    containerEl.classList.remove("norm-locked-block");
    containerEl.removeAttribute("data-norm-locked");
    if (badge) badge.remove();

    controls.forEach((ctrl) => {
      if (ctrl.dataset.normLocked !== "1") return;
      const prevDisabled = ctrl.dataset.normPrevDisabled === "1";
      const prevPlaceholder = ctrl.dataset.normPrevPlaceholder;
      delete ctrl.dataset.normLocked;
      delete ctrl.dataset.normPrevDisabled;
      delete ctrl.dataset.normPrevPlaceholder;

      if (ctrl.tagName === "INPUT" && ctrl.type !== "checkbox" && ctrl.type !== "radio") {
        if (prevPlaceholder) ctrl.setAttribute("placeholder", prevPlaceholder);
        else ctrl.removeAttribute("placeholder");
      }

      if (ctrl.dataset.guestLocked === "1") {
        ctrl.disabled = true;
      } else {
        ctrl.disabled = prevDisabled;
        if (ctrl.getAttribute("title") === badgeText) {
          ctrl.removeAttribute("title");
        }
      }
    });
  }
}

export function setSubtabButtonLockTag(btnId, locked, tagText = "🔒 Solo ES") {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  let tag = btn.querySelector(".norm-subtab-lock-tag");
  if (locked) {
    btn.classList.add("norm-subtab-is-locked");
    if (!tag) {
      tag = dom("span", { className: "norm-subtab-lock-tag", text: tagText });
      btn.appendChild(tag);
    } else {
      tag.textContent = tagText;
    }
  } else {
    btn.classList.remove("norm-subtab-is-locked");
    if (tag) tag.remove();
  }
}

export function markMissingField(el, isMissing) {
  if (!el) return;
  if (isMissing) {
    el.classList.add("norm-missing-field");
    el.setAttribute("title", MISSING_FIELD_TOOLTIP);
  } else {
    el.classList.remove("norm-missing-field");
    if (el.getAttribute("title") === MISSING_FIELD_TOOLTIP) {
      el.removeAttribute("title");
    }
  }
}

let missingClearBound = false;
export function bindAutoClearMissingField() {
  if (missingClearBound || typeof document === "undefined") return;
  missingClearBound = true;

  const handler = (ev) => {
    const t = ev?.target;
    if (!t || !t.classList) return;

    if (t.classList.contains("norm-missing-field")) {
      const hasVal = t.tagName === "SELECT"
        ? Boolean(t.value)
        : t.type === "checkbox"
          ? Boolean(t.checked)
          : String(t.value || "").trim() !== "";
      if (hasVal) {
        markMissingField(t, false);
        const sieveAttr = t.getAttribute("data-sieve-size");
        if (sieveAttr && window.__aridosMissingSieves instanceof Set) {
          window.__aridosMissingSieves.delete(Number(sieveAttr));
        }
      }
    }

    const parentMissing = t.closest?.(".norm-missing-field");
    if (parentMissing && parentMissing !== t) {
      if (t.type === "checkbox" && parentMissing.querySelector("input[type='checkbox']:checked")) {
        markMissingField(parentMissing, false);
      } else if (t.value !== undefined && String(t.value).trim() !== "") {
        markMissingField(parentMissing, false);
      }
    }
  };

  document.addEventListener("input", handler, true);
  document.addEventListener("change", handler, true);
}

function syncSelectOptionLocks(selectEl, allowedValues) {
  if (!selectEl) return;
  const allowSet = new Set(allowedValues);
  Array.from(selectEl.options).forEach((opt) => {
    const allowed = allowSet.has(opt.value);
    opt.disabled = !allowed;
  });
}

function upsertTabBanner(tabKey, stdCode) {
  const domId = TAB_DOM_MAP[tabKey];
  const tabEl = domId ? document.getElementById(domId) : null;
  if (!tabEl) return;

  const std = normalizeStandard(stdCode);
  const meta = getTabMeta(std, tabKey);
  tabEl.setAttribute("data-norm-theme", std);

  let banner = tabEl.querySelector(":scope > .tab-norm-banner");
  if (!banner) {
    banner = dom("div", { className: "tab-norm-banner", id: `tabNormBanner_${tabKey}` }, [
      dom("span", { className: "tab-norm-pill", text: meta.badgeLabel }),
      dom("span", { className: "tab-norm-citation", text: meta.citation })
    ]);
    tabEl.prepend(banner);
  } else {
    const pill = banner.querySelector(".tab-norm-pill");
    const cit = banner.querySelector(".tab-norm-citation");
    if (pill) pill.textContent = meta.badgeLabel;
    if (cit) cit.textContent = meta.citation;
  }
}

export function setBlockNormHidden(containerEl, hidden, visibleDisplay = "") {
  if (!containerEl) return;
  setBlockNormLocked(containerEl, false);
  if (hidden) {
    containerEl.style.display = "none";
    containerEl.setAttribute("data-norm-hidden", "1");
  } else {
    containerEl.style.display = visibleDisplay;
    containerEl.removeAttribute("data-norm-hidden");
  }
}

export function applyHormigonExposureLocks(apiNorma) {
  const isCode21 = apiNorma === "CODE_21_UNE";
  const wrapCirsoc = document.getElementById("wrapExposureCirsoc");
  const wrapCode21 = document.getElementById("wrapExposureCode21");
  const wrapMerma = document.getElementById("wrapCompensarMermaFresco");

  setBlockNormHidden(wrapCirsoc, isCode21, "flex");
  setBlockNormHidden(wrapCode21, !isCode21, "flex");
  setBlockNormHidden(wrapMerma, !isCode21, "flex");
}

export function updateStrengthDesignationUI(stdCode = "AR") {
  const el = document.getElementById("lblNormStrengthDesignation");
  const inp = document.getElementById("inputTargetStrength");
  if (!el) return;
  const raw = String(inp?.value || "21").replace(",", ".");
  const fc = Number(raw);
  el.textContent = formatStrengthDesignation(Number.isFinite(fc) ? fc : 21, stdCode);
}

function applySuelosIsolation(stdCode, prevStdCode) {
  const isES = stdCode === "ES";

  const granSubtabLbl = document.getElementById("lblSubtabSuelosGranulometria");
  if (granSubtabLbl) {
    granSubtabLbl.textContent = "Granulometría & Clasificación";
  }

  const setSuelosSubtabVisible = (btnId, contentId, visible) => {
    const btn = document.getElementById(btnId);
    const content = document.getElementById(contentId);
    setSubtabButtonLockTag(btnId, false);
    setBlockNormLocked(content, false);

    if (btn) {
      btn.style.display = visible ? "" : "none";
      btn.setAttribute("data-norm-hidden", visible ? "0" : "1");
      if (!visible) btn.classList.remove("active");
    }
    if (content) {
      if (!visible) {
        content.style.display = "none";
        content.setAttribute("data-norm-hidden", "1");
      } else {
        content.removeAttribute("data-norm-hidden");
        content.style.display = btn?.classList.contains("active") ? "block" : "none";
      }
    }
  };

  const prevActiveId = document.getElementById("tab-geotecnia")?.querySelector(".subtab-geo-btn.active")?.id || null;

  // Ocultamiento dinámico limpio de sub-pestañas exclusivas por país (Pre-diagnóstico y Proctor & Cono de Arena visibles en AR, ES y US)
  setSuelosSubtabVisible("btnSubtabSuelosPrediagnostico", "subtab-content-suelos-prediagnostico", true);
  setSuelosSubtabVisible("btnSubtabSuelosBaseCte", "subtab-content-suelos-base-cte", isES);
  setSuelosSubtabVisible("btnSubtabSuelosReconocimiento", "subtab-content-suelos-reconocimiento", isES);
  setSuelosSubtabVisible("btnSubtabSuelosCirsoc401", "subtab-content-suelos-cirsoc401", stdCode === "AR");
  setSuelosSubtabVisible("btnSubtabSuelosIbc1806", "subtab-content-suelos-ibc1806", stdCode === "US");
  setSuelosSubtabVisible("btnSubtabSuelosProctor", "subtab-content-suelos-proctor", true);
  // Botones/contenedores legados fusionados siempre ocultos
  setSuelosSubtabVisible("btnSubtabUscs", "subtab-content-uscs", false);
  setSuelosSubtabVisible("btnSubtabProctor", "subtab-content-proctor", false);

  // Actualizar contador exacto de subpestañas visibles para la grilla Bauhaus sin huérfanos (9 en AR/US, 10 en ES)
  const subtabGrid = document.getElementById("suelosSubtabGrid");
  if (subtabGrid) {
    const visibleGridCount = Array.from(subtabGrid.querySelectorAll(".subtab-geo-btn")).filter(
      (b) => b.style.display !== "none" && b.getAttribute("data-norm-hidden") !== "1"
    ).length;
    subtabGrid.setAttribute("data-visible-count", String(visibleGridCount));
  }

  // Etiquetas normativas dinámicas para Proctor (AR: IRAM 10511, ES: UNE 103500/103501, US: ASTM D698/D1557)
  const procMeta = getProctorNormLabels(stdCode);
  const lblSubtabProc = document.getElementById("lblSubtabProctor");
  if (lblSubtabProc) lblSubtabProc.textContent = procMeta.buttonLabel;
  const titleLegacyProc = document.getElementById("titleLegacyProctor");
  if (titleLegacyProc) titleLegacyProc.textContent = procMeta.legacyTitle;
  const titleLegacySand = document.getElementById("titleLegacySandCone");
  if (titleLegacySand) titleLegacySand.textContent = procMeta.sandConeTitle;

  const selProcType = document.getElementById("selectProctorType");
  if (selProcType) {
    const optEst = Array.from(selProcType.options).find((o) => o.value === "ESTANDAR");
    const optMod = Array.from(selProcType.options).find((o) => o.value === "MODIFICADO");
    if (optEst) optEst.textContent = procMeta.legacyStandardOpt;
    if (optMod) optMod.textContent = procMeta.legacyModifiedOpt;
  }

  const titleProc6A = document.getElementById("titleSuelosProctor6A");
  if (titleProc6A) titleProc6A.textContent = procMeta.mod6ATitle;

  const selProcPreset = document.getElementById("suelosProcPreset");
  if (selProcPreset) {
    const allowedSet = new Set(procMeta.allowedPresets);
    Array.from(selProcPreset.options).forEach((opt) => {
      const allowed = allowedSet.has(opt.value);
      opt.disabled = !allowed;
      opt.hidden = !allowed;
      if (procMeta.presetLabels[opt.value]) {
        opt.textContent = procMeta.presetLabels[opt.value];
      }
    });
    if (!allowedSet.has(selProcPreset.value)) {
      const mapped =
        selProcPreset.value === "UNE_MODIFICADO" || selProcPreset.value === "ASTM_MODIFICADO"
          ? (isES ? "UNE_MODIFICADO" : "ASTM_MODIFICADO")
          : (isES ? "UNE_NORMAL" : "ASTM_ESTANDAR");
      selProcPreset.value = mapped;
      if (!prevStdCode || getSieveFamily(prevStdCode) !== getSieveFamily(stdCode)) {
        selProcPreset.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  }

  // Si la sub-pestaña activa quedó oculta al cambiar de norma, redirigir al módulo equivalente o a la primera visible
  const tabGeo = document.getElementById("tab-geotecnia");
  if (tabGeo) {
    const activeBtn = tabGeo.querySelector(".subtab-geo-btn.active");
    const activeHidden =
      !activeBtn ||
      activeBtn.style.display === "none" ||
      activeBtn.getAttribute("data-norm-hidden") === "1";
    if (activeHidden) {
      const BEARING_EQUIV = {
        ES: { btn: "btnSubtabSuelosBaseCte", content: "subtab-content-suelos-base-cte" },
        AR: { btn: "btnSubtabSuelosCirsoc401", content: "subtab-content-suelos-cirsoc401" },
        US: { btn: "btnSubtabSuelosIbc1806", content: "subtab-content-suelos-ibc1806" }
      };
      const BEARING_BTNS = new Set([
        "btnSubtabSuelosBaseCte",
        "btnSubtabSuelosCirsoc401",
        "btnSubtabSuelosIbc1806"
      ]);
      const CONTENT_MAP = {
        btnSubtabSuelosBaseCte: "subtab-content-suelos-base-cte",
        btnSubtabSuelosCirsoc401: "subtab-content-suelos-cirsoc401",
        btnSubtabSuelosIbc1806: "subtab-content-suelos-ibc1806",
        btnSubtabSuelosFisicas: "subtab-content-suelos-fisicas"
      };

      const visibleBtns = Array.from(tabGeo.querySelectorAll(".subtab-geo-btn")).filter(
        (b) => b.style.display !== "none" && b.getAttribute("data-norm-hidden") !== "1"
      );
      let nextBtn = null;
      if (BEARING_EQUIV[stdCode] && (!prevActiveId || BEARING_BTNS.has(prevActiveId))) {
        const cand = document.getElementById(BEARING_EQUIV[stdCode].btn);
        if (cand && cand.style.display !== "none" && cand.getAttribute("data-norm-hidden") !== "1") {
          nextBtn = cand;
        }
      }
      if (!nextBtn && visibleBtns.length > 0) {
        nextBtn = visibleBtns.find((b) => b.id !== "btnSubtabSuelosPrediagnostico") || visibleBtns[0];
      }

      if (nextBtn) {
        tabGeo.querySelectorAll(".subtab-geo-btn").forEach((b) => b.classList.remove("active"));
        tabGeo.querySelectorAll(".subtab-geo-content").forEach((c) => {
          c.style.display = "none";
        });
        nextBtn.classList.add("active");
        const fallbackContentId = CONTENT_MAP[nextBtn.id];
        if (fallbackContentId) {
          const nextContent = document.getElementById(fallbackContentId);
          if (nextContent) nextContent.style.display = "block";
        }
        nextBtn.click();
      }
    }
  }

  if (typeof window.HormigonSuelosNormSync === "function") {
    window.HormigonSuelosNormSync(stdCode, prevStdCode);
  }
}

function applyCementCatalogToSelect(selectEl, labelEl, stdCode, useHormigonText = false) {
  const catalog = getCementFamilyCatalog(stdCode);
  if (labelEl) {
    labelEl.textContent = useHormigonText ? catalog.hormigonLabel : catalog.label;
  }
  if (!selectEl) return;
  const optMap = new Map(catalog.options.map((o) => [o.value, useHormigonText ? o.hormigonText : o.optText]));
  Array.from(selectEl.options).forEach((opt) => {
    const text = optMap.get(opt.value);
    if (text) opt.textContent = text;
  });
}

function applyAridosIsolation(stdCode, prevStdCode) {
  const selStd = document.getElementById("selectLabSieveStandard");
  const isES = stdCode === "ES";

  if (selStd) {
    const optAstm = Array.from(selStd.options).find((o) => o.value === "ASTM");
    const optUne = Array.from(selStd.options).find((o) => o.value === "UNE");
    if (optAstm) {
      optAstm.textContent = stdCode === "US" ? "ASTM C136 (No./in)" : "IRAM 1501 / ASTM (mm / Nº)";
    }
    if (optUne) {
      optUne.textContent = "UNE-EN 933-2 (mm)";
    }

    const allowed = isES ? ["UNE", "ISO"] : stdCode === "US" ? ["ASTM", "ACI"] : ["ASTM", "IRAM"];
    syncSelectOptionLocks(selStd, allowed);
    const targetStd = isES ? "UNE" : "ASTM";
    if (selStd.value !== targetStd) {
      selStd.value = targetStd;
    }
    selStd.disabled = true;
    selStd.setAttribute("title", "Sincronizado automáticamente con la norma activa de la barra superior");
  }

  // Coeficiente de Forma (UNE-EN 933-4 / UNE 7238): visible únicamente bajo norma ES
  setBlockNormHidden(document.getElementById("cardAridoCoefForma"), !isES, "");
  // Módulo 7 C simple (RAS mineralogía): oculto en AR porque se usa el Evaluador Anexo A2-2
  setBlockNormHidden(document.getElementById("cardAridoRasSimple"), stdCode === "AR", "");

  // Al cambiar entre ASTM/IRAM y UNE, preservar datos por familia y heredar tamices coincidentes
  const prevFam = prevStdCode ? getSieveFamily(prevStdCode) : getSieveFamily(stdCode);
  const nextFam = getSieveFamily(stdCode);

  if (prevStdCode && prevFam !== nextFam) {
    const activeAgg = document.getElementById("selectLabActiveAggregate")?.value || "arena";
    const labRoot = window.aridosLabData || {};
    let activeMissing = [];

    for (const aggKey of Object.keys(labRoot)) {
      const aggObj = labRoot[aggKey];
      if (!aggObj || typeof aggObj !== "object") continue;
      if (!aggObj.sievesByFamily || typeof aggObj.sievesByFamily !== "object") {
        aggObj.sievesByFamily = {};
      }
      const prevSieves = { ...(aggObj.sieves || {}) };
      aggObj.sievesByFamily[prevFam] = prevSieves;

      const mig = migrateSievesBetweenNorms(prevSieves, prevStdCode, stdCode, aggKey);
      const savedNext = aggObj.sievesByFamily[nextFam] || {};
      const mergedNext = { ...mig.inherited, ...savedNext };
      aggObj.sieves = mergedNext;
      aggObj.sievesByFamily[nextFam] = { ...mergedNext };

      if (aggKey === activeAgg) {
        activeMissing = (mig.missingApertures || []).filter((ap) => {
          const hit = Object.keys(mergedNext).find((k) => Math.abs(Number(k) - ap) < 0.01);
          return !hit || mergedNext[hit] === null || mergedNext[hit] === undefined || mergedNext[hit] === "";
        });
      }
    }

    window.__aridosMissingSieves = new Set(activeMissing);
    if (typeof window.renderLabActiveSieves === "function") {
      window.renderLabActiveSieves();
    }
  } else if (typeof window.renderLabActiveSieves === "function" && window.__aridosMissingSieves instanceof Set) {
    window.renderLabActiveSieves();
  }

  const badgeEl = document.getElementById("labActiveSieveStandardLabel");
  if (badgeEl) badgeEl.textContent = getAridosSieveDisplayLabel(stdCode);

  setBlockNormHidden(document.getElementById("aridosCirsocFisicaMount"), stdCode !== "AR", "");
  setBlockNormHidden(document.getElementById("aridosCirsocRasMount"), stdCode !== "AR", "");
}

function applyHormigonIsolation(stdCode, prevStdCode) {
  const isES = stdCode === "ES";
  const apiNorma = isES ? "CODE_21_UNE" : "CIRSOC_201";
  applyHormigonExposureLocks(apiNorma);
  updateStrengthDesignationUI(stdCode);

  const selSieve = document.getElementById("selectSieveSeries");
  if (selSieve) {
    const allowed = isES ? ["UNE", "ISO"] : stdCode === "US" ? ["ASTM", "ACI"] : ["IRAM", "ASTM"];
    syncSelectOptionLocks(selSieve, allowed);
    const target = getTabMeta(stdCode, "hormigon").defaultSieveStandard;
    if (!allowed.includes(selSieve.value)) {
      selSieve.value = target;
      selSieve.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  const mixBadge = document.getElementById("lblMixSieveStandardBadge");
  if (mixBadge) {
    mixBadge.textContent = `Norma: ${getHormigonNormDisplayLabel(stdCode)}`;
  }
  window.refreshHormigonNormChartLabels?.(stdCode);

  const selNormaEl = document.getElementById("selectNorma");
  if (selNormaEl) {
    const optCirsoc = Array.from(selNormaEl.options).find((o) => o.value === "CIRSOC_201");
    if (optCirsoc) {
      optCirsoc.textContent = stdCode === "US"
        ? "ACI 318 / ASTM (US)"
        : "CIRSOC 200-24 / 201-25 (IRAM / ASTM)";
    }
  }
  const lblExpCirsoc = document.getElementById("lblExposureCirsoc");
  if (lblExpCirsoc) {
    lblExpCirsoc.textContent = stdCode === "US"
      ? "Exposición Ambiental (ACI 318)"
      : "Exposición Ambiental (CIRSOC 200-24 / 201-25)";
  }
  setBlockNormHidden(document.getElementById("wrapCirsocConcreteType"), stdCode !== "AR", "flex");
  setBlockNormHidden(document.getElementById("hormigonCirsocClimaHacMount"), stdCode !== "AR", "flex");

  applyCementCatalogToSelect(
    document.getElementById("selectIramCementCarbon"),
    document.getElementById("lblHormigonIramCement"),
    stdCode,
    true
  );

  // Herencia y marcado en rojo de exposición al cruzar AR/US <-> ES
  if (prevStdCode && getSieveFamily(prevStdCode) !== getSieveFamily(stdCode)) {
    const selExpCirsoc = document.getElementById("selectExposureClass");
    const gridCode21 = document.getElementById("code21ExposureGrid");

    if (isES) {
      markMissingField(selExpCirsoc, false);
      if (selExpCirsoc && selExpCirsoc.value && selExpCirsoc.value !== "ninguna") {
        markMissingField(gridCode21, true);
      }
    } else {
      markMissingField(gridCode21, false);
      const hasNonDefaultC21 = Array.from(document.querySelectorAll(".code21-exp-chk:checked"))
        .some((c) => c.value && c.value !== "X0");
      if (hasNonDefaultC21 && selExpCirsoc) {
        markMissingField(selExpCirsoc, true);
      }
    }
  }
}

function applyProduccionIsolation(stdCode) {
  const isES = stdCode === "ES";
  const verdictHeading = document.getElementById("titleFreshReceptionVerdict");
  const probetasHeading = document.getElementById("titleProduccionProbetas");
  const inputClass = document.getElementById("inputFreshClass");
  const selProbetas = document.getElementById("selectProbetasNorma");

  if (verdictHeading) {
    verdictHeading.textContent = isES
      ? "Dictamen de Recepción Código Estructural / UNE-EN 206:"
      : stdCode === "US"
        ? "Dictamen de Recepción ASTM C94 / ACI 301:"
        : "Dictamen de Recepción IRAM 1666:";
  }
  if (probetasHeading) {
    probetasHeading.textContent = getProbetasTitle(stdCode);
  }
  if (inputClass) {
    inputClass.setAttribute(
      "placeholder",
      isES ? "ej. HA-25, HA-30" : stdCode === "US" ? "ej. 3500 psi, 4500 psi" : "ej. H-21, H-25, H-30"
    );
  }
  if (selProbetas) {
    const targetVal = isES ? "CODE_21_UNE" : "CIRSOC_201";
    syncSelectOptionLocks(selProbetas, [targetVal]);
    if (selProbetas.value !== targetVal) {
      selProbetas.value = targetVal;
      selProbetas.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
  const isAR = stdCode === "AR";
  setBlockNormHidden(document.getElementById("produccionCirsocObraMount"), !isAR, "flex");
  const btnPlanta = document.getElementById("btnProdSubtabPlantaVidaUtil");
  const panelPlanta = document.getElementById("prodSubtabPlantaVidaUtil");
  if (btnPlanta) {
    btnPlanta.style.display = isAR ? "" : "none";
    btnPlanta.setAttribute("data-norm-hidden", isAR ? "0" : "1");
    if (!isAR && btnPlanta.classList.contains("active")) {
      if (typeof window.switchProduccionSubtab === "function") {
        window.switchProduccionSubtab("receta-piloto");
      } else {
        btnPlanta.classList.remove("active");
        if (panelPlanta) panelPlanta.style.display = "none";
      }
    }
  }
  if (panelPlanta && !isAR) {
    panelPlanta.style.display = "none";
  }
}

function applyOptimizacionIsolation(stdCode) {
  applyCementCatalogToSelect(
    document.getElementById("optSelectIramCement"),
    document.getElementById("lblOptIramCement"),
    stdCode,
    false
  );

  const selOptNorma = document.getElementById("optSelectNorma");
  if (selOptNorma) {
    const targetApiNorma = stdCode === "ES" ? "CODE_21_UNE" : "CIRSOC_201";
    const optCirsoc = Array.from(selOptNorma.options).find((o) => o.value === "CIRSOC_201");
    const optCode21 = Array.from(selOptNorma.options).find((o) => o.value === "CODE_21_UNE");
    if (optCirsoc) {
      optCirsoc.textContent = stdCode === "US" ? "ACI 318 / ASTM (US)" : "CIRSOC 200-24 / 201-25 (IRAM / AR)";
    }
    if (optCode21) {
      optCode21.textContent = "Código Estructural 2021 (UNE-EN)";
    }
    syncSelectOptionLocks(selOptNorma, [targetApiNorma]);
    if (selOptNorma.value !== targetApiNorma) {
      selOptNorma.value = targetApiNorma;
      selOptNorma.dispatchEvent(new Event("change", { bubbles: true }));
    }
    selOptNorma.disabled = true;
    selOptNorma.setAttribute("title", "Sincronizado automáticamente con la norma activa de la barra superior");
  }
}

export function applyNormativeThemeAndIsolation(cfg, prevCfg = null) {
  if (!cfg || typeof document === "undefined") return;
  bindAutoClearMissingField();

  const tabStds = cfg.tabStandards || {};
  const prevStds = prevCfg?.tabStandards || {};

  for (const tabKey of Object.keys(TAB_DOM_MAP)) {
    upsertTabBanner(tabKey, tabStds[tabKey] || cfg.defaultStandard || "AR");
  }

  applySuelosIsolation(tabStds.suelos || cfg.defaultStandard || "AR", prevStds.suelos || null);
  applyAridosIsolation(tabStds.aridos || cfg.defaultStandard || "AR", prevStds.aridos || null);
  applyHormigonIsolation(tabStds.hormigon || cfg.defaultStandard || "AR", prevStds.hormigon || null);
  applyProduccionIsolation(tabStds.produccion || cfg.defaultStandard || "AR");
  applyOptimizacionIsolation(tabStds.optimizacion || cfg.defaultStandard || "AR");
}

if (typeof window !== "undefined") {
  window.HormigonNormUI = {
    MISSING_FIELD_TOOLTIP,
    setBlockNormLocked,
    setBlockNormHidden,
    markMissingField,
    applyHormigonExposureLocks,
    updateStrengthDesignationUI,
    applyNormativeThemeAndIsolation
  };
}
