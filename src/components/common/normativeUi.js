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

export function applyHormigonExposureLocks(apiNorma) {
  const isCode21 = apiNorma === "CODE_21_UNE";
  const wrapCirsoc = document.getElementById("wrapExposureCirsoc");
  const wrapCode21 = document.getElementById("wrapExposureCode21");
  const wrapMerma = document.getElementById("wrapCompensarMermaFresco");

  if (wrapCirsoc) wrapCirsoc.style.display = "flex";
  if (wrapCode21) wrapCode21.style.display = "flex";
  if (wrapMerma) wrapMerma.style.display = "flex";

  setBlockNormLocked(wrapCirsoc, isCode21, "🔒 Solo norma AR / US (CIRSOC 201)");
  setBlockNormLocked(wrapCode21, !isCode21, "🔒 Solo norma ES (Código Estructural 2021)");
  setBlockNormLocked(wrapMerma, !isCode21, "🔒 Solo norma ES (Código Estructural 2021)");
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
    granSubtabLbl.textContent = isES
      ? "Granulometría UNE-EN ISO"
      : stdCode === "US"
        ? "Granulometría USCS/ASTM"
        : "Granulometría SUCS/IRAM";
  }

  // Bloques específicos CTE DB-SE-C bloqueados en gris claro bajo AR / US (visibles, nunca ocultos)
  setBlockNormLocked(
    document.getElementById("subtab-content-suelos-base-cte"),
    !isES,
    "🔒 Solo norma ES (CTE DB-SE-C · T1/T2/T3)"
  );
  setBlockNormLocked(
    document.getElementById("subtab-content-suelos-reconocimiento"),
    !isES,
    "🔒 Solo norma ES (CTE DB-SE-C · C0–C4)"
  );
  setSubtabButtonLockTag("btnSubtabSuelosBaseCte", !isES, "🔒 ES");
  setSubtabButtonLockTag("btnSubtabSuelosReconocimiento", !isES, "🔒 ES");

  // Bloques heredados ASTM / IRAM bloqueados en ES
  setBlockNormLocked(
    document.getElementById("subtab-content-uscs"),
    isES,
    "🔒 Solo norma AR / US (ASTM D2487 / AASHTO)"
  );
  setBlockNormLocked(
    document.getElementById("subtab-content-proctor"),
    isES,
    "🔒 Solo norma AR / US (Cono de Arena IRAM 10539)"
  );
  setSubtabButtonLockTag("btnSubtabUscs", isES, "🔒 AR/US");
  setSubtabButtonLockTag("btnSubtabProctor", isES, "🔒 AR/US");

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

  // Coeficiente de Forma (UNE 7104): exclusivo norma ES
  setBlockNormLocked(
    document.getElementById("cardAridoCoefForma"),
    !isES,
    "🔒 Solo norma ES (UNE 7104)"
  );

  // Al cambiar entre ASTM/IRAM y UNE, heredar tamices coincidentes y marcar los nuevos faltantes en rojo
  const prevFam = prevStdCode ? getSieveFamily(prevStdCode) : getSieveFamily(stdCode);
  const nextFam = getSieveFamily(stdCode);

  if (prevStdCode && prevFam !== nextFam) {
    const activeAgg = document.getElementById("selectLabActiveAggregate")?.value || "arena";
    const labMap = window.aridosLabData?.[activeAgg]?.sieves || {};
    const mig = migrateSievesBetweenNorms(labMap, prevStdCode, stdCode, activeAgg);
    if (window.aridosLabData?.[activeAgg]) {
      window.aridosLabData[activeAgg].sieves = mig.inherited;
    }
    window.__aridosMissingSieves = new Set(mig.missingApertures);
    if (typeof window.renderLabActiveSieves === "function") {
      window.renderLabActiveSieves();
    }
  } else if (typeof window.renderLabActiveSieves === "function" && window.__aridosMissingSieves instanceof Set) {
    window.renderLabActiveSieves();
  }

  const badgeEl = document.getElementById("labActiveSieveStandardLabel");
  if (badgeEl) badgeEl.textContent = getAridosSieveDisplayLabel(stdCode);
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
      optCirsoc.textContent = stdCode === "US" ? "ACI 318 / ASTM (US)" : "CIRSOC 201 (IRAM / AR)";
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
    markMissingField,
    applyHormigonExposureLocks,
    updateStrengthDesignationUI,
    applyNormativeThemeAndIsolation
  };
}
