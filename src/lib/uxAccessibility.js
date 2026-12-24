/**
 * Módulo transversal de UX, Accesibilidad, Protección contra Rueda del Mouse,
 * Autocompletado Técnico, Etiquetas Accesibles y Tooltips Táctiles/Teclado.
 *
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML. Solo DOM seguro.
 * Regla crítica: jamás altera id, name, data-*, ni type="text" <-> type="number".
 */

const FLOATING_TOOLTIP_ID = "hormigonFloatingTooltip";
const ENHANCED_FLAG = "uxA11yBound";

const SEMANTIC_AUTOCOMPLETE_MAP = {
  inputAuthEmail: "email",
  inputLoginEmail: "email",
  inputSupportEmail: "email",
  inputAuthPassword: "current-password",
  inputLoginPassword: "current-password",
  welcomeInputResponsible: "name"
};

const EXPLICIT_ARIA_LABELS = {
  chatInput: "Consulta para el asistente de dosificación de hormigón",
  selectSieveSeries: "Serie normativa de tamices de laboratorio",
  inputBatchVolumeValue: "Volumen del pastón",
  selectBatchVolumeUnit: "Unidad de volumen del pastón (litros o metros cúbicos)",
  inputBatchVolume: "Volumen del pastón en litros (selector rápido)",
  selectOpenExistingLot: "Abrir lote guardado de áridos",
  optHistoryFilterSelect: "Filtrar historial de optimización y carbono",
  inputSearchAdminTickets: "Buscar tickets de soporte por ID, correo o asunto",
  selectFilterAdminTicketsStatus: "Filtrar tickets de soporte por estado",
  selectUnifiedRole: "Perfil de usuario y rol técnico",
  inputGpsCoords: "Coordenadas de obra (latitud, longitud)",
  inputProdPlantCoords: "Coordenadas de planta elaboradora (latitud, longitud)",
  suelosPresionCategoria: "Categoría de suelo para presiones admisibles",
  suelosFisUnit: "Unidad de propiedades físicas del suelo",
  suelosProcUnit: "Unidad de densidad del ensayo Proctor",
  selectSuelosHistTipo: "Filtrar historial geotécnico por tipo de ensayo",
  inputSuelosHistSearch: "Buscar ensayos geotécnicos por obra, muestra o código"
};

const CLASS_ARIA_LABELS = [
  ["probeta-amasada-id", "Identificador de amasada"],
  ["probeta-amasada-edad", "Edad de ensayo de la amasada (días)"],
  ["probeta-molde", "Tipo de molde de probeta cilíndrica"],
  ["probeta-diametro", "Diámetro de la probeta (mm)"],
  ["probeta-altura", "Altura de la probeta (mm)"],
  ["probeta-carga-kn", "Carga máxima de rotura (kN)"],
  ["add-select-in", "Tipo de aditivo químico"],
  ["add-dose-in", "Dosis de aditivo químico (%)"],
  ["dcp-row-blows", "Golpes de penetración DCP"],
  ["dcp-row-depth", "Profundidad acumulada DCP (cm)"]
];

let wheelGuardInstalled = false;
let tooltipsInstalled = false;
let observerInstance = null;
let pendingScanRaf = null;
let tooltipEl = null;
let activeTooltipTrigger = null;
let touchInfoPinned = false;

function cleanText(raw, maxLen = 110) {
  if (!raw) return "";
  const txt = String(raw).replace(/\s+/g, " ").trim();
  return txt.length > maxLen ? txt.slice(0, maxLen).trim() : txt;
}

function hasAccessibleName(el) {
  if (!el || typeof el.getAttribute !== "function") return true;
  if (cleanText(el.getAttribute("aria-label"))) return true;
  if (cleanText(el.getAttribute("aria-labelledby"))) return true;
  if (el.id && typeof document !== "undefined") {
    try {
      const escaped =
        typeof CSS !== "undefined" && typeof CSS.escape === "function"
          ? CSS.escape(el.id)
          : el.id.replace(/["\\]/g, "\\$&");
      const lbl = document.querySelector(`label[for="${escaped}"]`);
      if (lbl && cleanText(lbl.textContent)) return true;
    } catch {
      // continuar con respaldo
    }
  }
  const wrap = typeof el.closest === "function" ? el.closest("label") : null;
  if (wrap && cleanText(wrap.textContent)) return true;
  return false;
}

function buildTableCellAriaLabel(el) {
  const td = el.closest?.("td, th");
  const tr = el.closest?.("tr");
  const table = el.closest?.("table");
  if (!td || !tr || !table) return "";

  const cellIdx = td.cellIndex;
  let colHeader = "";
  const theadRows = table.querySelectorAll("thead tr");
  if (theadRows.length > 0) {
    const headerRow = theadRows[theadRows.length - 1];
    const headerCells = headerRow?.cells;
    if (headerCells && headerCells[cellIdx]) {
      colHeader = cleanText(headerCells[cellIdx].textContent, 50);
    }
  }

  let rowLabel = "";
  const firstCell = tr.cells?.[0];
  if (firstCell && firstCell !== td) {
    const firstInput = firstCell.querySelector?.("input, select");
    rowLabel = cleanText(
      firstInput ? firstInput.value || firstInput.placeholder : firstCell.textContent,
      45
    );
  }
  if (!rowLabel) {
    const tbody = tr.parentElement;
    if (tbody && tbody.rows) {
      const idx = Array.from(tbody.rows).indexOf(tr);
      if (idx >= 0) rowLabel = `Fila ${idx + 1}`;
    }
  }

  const parts = [];
  if (rowLabel) parts.push(rowLabel);
  if (colHeader) parts.push(colHeader);
  if (parts.length > 0) {
    return cleanText(parts.join(" — "), 110);
  }
  return "";
}

function inferContextualAriaLabel(el) {
  const id = el.id || "";
  if (id && EXPLICIT_ARIA_LABELS[id]) {
    return EXPLICIT_ARIA_LABELS[id];
  }

  const clsStr = typeof el.className === "string" ? el.className : "";
  if (clsStr.includes("caliper-particle-input")) {
    const prev = cleanText(el.previousElementSibling?.textContent, 30);
    return prev ? `Dimensión máxima ${prev} (mm)` : "Dimensión máxima de grano (mm)";
  }

  for (const [cls, label] of CLASS_ARIA_LABELS) {
    if (clsStr.includes(cls)) {
      const rowWrap = el.closest?.("[data-amasada-idx], .probeta-row, .additive-row, tr");
      const prev = cleanText(el.previousElementSibling?.textContent, 30);
      if (rowWrap && prev && !prev.toLowerCase().includes(label.toLowerCase())) {
        return cleanText(`${label} (${prev})`, 110);
      }
      return label;
    }
  }

  const tableLabel = buildTableCellAriaLabel(el);
  if (tableLabel) return tableLabel;

  const placeholder = cleanText(el.getAttribute("placeholder"), 65);
  if (placeholder) return placeholder;

  const prevText = cleanText(el.previousElementSibling?.textContent, 45);
  if (prevText) return prevText;

  const tip = cleanText(el.dataset?.tooltip || el.getAttribute("title"), 65);
  if (tip) return tip;

  const section = el.closest?.("section, .panel, .card, .modal, .ws-modal-card");
  const heading = cleanText(section?.querySelector?.("h2, h3, h4")?.textContent, 45);
  if (el.tagName === "SELECT") {
    return heading ? `Selector en ${heading}` : "Selector de opción";
  }
  return heading ? `Campo de entrada en ${heading}` : "Campo de entrada";
}

function applyAutocompleteAttr(el) {
  if (!el || el.tagName !== "INPUT") return;
  const type = (el.getAttribute("type") || "text").toLowerCase();
  if (["hidden", "checkbox", "radio", "file", "submit", "button", "reset", "image"].includes(type)) {
    return;
  }

  const id = el.id || "";
  if (id && SEMANTIC_AUTOCOMPLETE_MAP[id]) {
    if (!el.getAttribute("autocomplete")) {
      el.setAttribute("autocomplete", SEMANTIC_AUTOCOMPLETE_MAP[id]);
    }
    return;
  }
  if (type === "email") {
    if (!el.getAttribute("autocomplete")) el.setAttribute("autocomplete", "email");
    return;
  }
  if (type === "password") {
    if (!el.getAttribute("autocomplete")) el.setAttribute("autocomplete", "current-password");
    return;
  }

  if (!el.getAttribute("autocomplete")) {
    el.setAttribute("autocomplete", "off");
  }
  const im = (el.getAttribute("inputmode") || "").toLowerCase();
  if ((im === "decimal" || im === "numeric") && !el.getAttribute("spellcheck")) {
    el.setAttribute("spellcheck", "false");
  }
}

export function installWheelGuard(targetDoc = document) {
  if (wheelGuardInstalled || !targetDoc || typeof targetDoc.addEventListener !== "function") {
    return;
  }
  wheelGuardInstalled = true;
  targetDoc.addEventListener(
    "wheel",
    (e) => {
      const active = targetDoc.activeElement;
      const isFocusedNumber =
        active &&
        active.tagName === "INPUT" &&
        String(active.getAttribute("type") || "").toLowerCase() === "number";
      const targetIsNumber =
        e.target &&
        e.target.tagName === "INPUT" &&
        String(e.target.getAttribute("type") || "").toLowerCase() === "number";
      if (isFocusedNumber && (e.target === active || targetIsNumber)) {
        e.preventDefault();
      }
    },
    { passive: false, capture: true }
  );
}

export function enhanceControlAccessibility(root = document) {
  if (!root || typeof root.querySelectorAll !== "function") return 0;
  let fixedLabels = 0;

  const controls = root.querySelectorAll("input, select, textarea");
  controls.forEach((el) => {
    const tag = el.tagName;
    const type = tag === "INPUT" ? (el.getAttribute("type") || "text").toLowerCase() : tag.toLowerCase();
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) return;

    applyAutocompleteAttr(el);

    if (el.id === "inputGpsCoords" || el.id === "inputProdPlantCoords") {
      if (!el.getAttribute("inputmode")) el.setAttribute("inputmode", "text");
    }

    if (type !== "file" && !hasAccessibleName(el)) {
      const label = inferContextualAriaLabel(el);
      if (label) {
        el.setAttribute("aria-label", label);
        fixedLabels += 1;
      }
    }
  });

  return fixedLabels;
}

function ensureTooltipElement() {
  if (tooltipEl && document.body.contains(tooltipEl)) return tooltipEl;
  let existing = document.getElementById(FLOATING_TOOLTIP_ID);
  if (!existing) {
    existing = document.createElement("div");
    existing.id = FLOATING_TOOLTIP_ID;
    existing.className = "hm-floating-tooltip";
    existing.setAttribute("role", "tooltip");
    existing.setAttribute("aria-hidden", "true");
    document.body.appendChild(existing);
  }
  tooltipEl = existing;
  return tooltipEl;
}

function isInformativeTrigger(el) {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "LABEL" || tag === "SPAN") return true;
  if (typeof el.matches === "function" && el.matches(".slump-zone, .indicator-box, .ctx-override-pill")) {
    return true;
  }
  return false;
}

function hideTooltip() {
  if (!tooltipEl) return;
  tooltipEl.classList.remove("is-open");
  tooltipEl.setAttribute("aria-hidden", "true");
  if (activeTooltipTrigger) {
    if (activeTooltipTrigger.getAttribute("aria-describedby") === FLOATING_TOOLTIP_ID) {
      activeTooltipTrigger.removeAttribute("aria-describedby");
    }
    activeTooltipTrigger = null;
  }
  touchInfoPinned = false;
}

function positionAndShowTooltip(trigger, pinnedByTouch = false) {
  if (!trigger || !trigger.dataset?.tooltip) return;
  const text = cleanText(trigger.dataset.tooltip, 400);
  if (!text) return;

  const tip = ensureTooltipElement();
  if (activeTooltipTrigger && activeTooltipTrigger !== trigger) {
    if (activeTooltipTrigger.getAttribute("aria-describedby") === FLOATING_TOOLTIP_ID) {
      activeTooltipTrigger.removeAttribute("aria-describedby");
    }
  }

  tip.textContent = text;
  tip.classList.add("is-open");
  tip.setAttribute("aria-hidden", "false");
  trigger.setAttribute("aria-describedby", FLOATING_TOOLTIP_ID);
  activeTooltipTrigger = trigger;
  touchInfoPinned = pinnedByTouch;

  const vw = window.innerWidth || document.documentElement.clientWidth || 390;
  const vh = window.innerHeight || document.documentElement.clientHeight || 844;
  const rect = trigger.getBoundingClientRect();

  // Reset temporario para medir con max-width clampado al viewport
  tip.style.left = "8px";
  tip.style.top = "8px";
  const tipRect = tip.getBoundingClientRect();
  const tipW = Math.min(tipRect.width || 240, Math.max(120, vw - 16));
  const tipH = tipRect.height || 36;

  const centeredLeft = rect.left + rect.width / 2 - tipW / 2;
  const clampedLeft = Math.max(8, Math.min(vw - tipW - 8, centeredLeft));

  let top = rect.top - tipH - 8;
  if (top < 8) {
    top = rect.bottom + 8;
  }
  if (top + tipH > vh - 8) {
    top = Math.max(8, vh - tipH - 8);
  }

  tip.style.left = `${Math.round(clampedLeft)}px`;
  tip.style.top = `${Math.round(top)}px`;
}

export function upgradeTooltips(root = document) {
  if (!root || typeof root.querySelectorAll !== "function") return 0;
  let upgraded = 0;

  root.querySelectorAll("[title]").forEach((el) => {
    const tag = el.tagName;
    if (tag === "IFRAME" || tag === "SVG") return;
    const text = cleanText(el.getAttribute("title"), 400);
    if (!text) return;

    el.dataset.tooltip = text;
    el.dataset.hasTooltip = "1";
    el.removeAttribute("title");

    if (isInformativeTrigger(el) && !el.hasAttribute("tabindex")) {
      el.setAttribute("tabindex", "0");
    }
    upgraded += 1;
  });

  return upgraded;
}

export function initAccessibleTooltips(targetDoc = document) {
  if (tooltipsInstalled || !targetDoc) return;
  tooltipsInstalled = true;

  ensureTooltipElement();
  upgradeTooltips(targetDoc);

  targetDoc.addEventListener(
    "mouseenter",
    (e) => {
      const trigger = e.target?.closest?.("[data-tooltip]");
      if (trigger && !touchInfoPinned) {
        positionAndShowTooltip(trigger, false);
      }
    },
    true
  );

  targetDoc.addEventListener(
    "mouseleave",
    (e) => {
      const trigger = e.target?.closest?.("[data-tooltip]");
      if (trigger && trigger === activeTooltipTrigger && !touchInfoPinned) {
        hideTooltip();
      }
    },
    true
  );

  targetDoc.addEventListener(
    "focusin",
    (e) => {
      const trigger = e.target?.closest?.("[data-tooltip]");
      if (trigger) {
        positionAndShowTooltip(trigger, false);
      }
    },
    true
  );

  targetDoc.addEventListener(
    "focusout",
    (e) => {
      if (e.target && e.target === activeTooltipTrigger && !touchInfoPinned) {
        hideTooltip();
      }
    },
    true
  );

  targetDoc.addEventListener(
    "pointerdown",
    (e) => {
      const trigger = e.target?.closest?.("[data-tooltip]");
      if (!trigger) {
        if (activeTooltipTrigger && !tooltipEl?.contains(e.target)) {
          hideTooltip();
        }
        return;
      }
      if (e.pointerType === "touch" && isInformativeTrigger(trigger)) {
        if (activeTooltipTrigger === trigger && touchInfoPinned) {
          hideTooltip();
        } else {
          positionAndShowTooltip(trigger, true);
        }
      }
    },
    true
  );

  targetDoc.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && activeTooltipTrigger) {
        hideTooltip();
      }
    },
    true
  );

  if (typeof window !== "undefined") {
    window.addEventListener(
      "scroll",
      () => {
        if (activeTooltipTrigger) hideTooltip();
      },
      { passive: true, capture: true }
    );
    window.addEventListener("resize", () => {
      if (activeTooltipTrigger) hideTooltip();
    });
  }
}

export function initUxAccessibility() {
  if (typeof document === "undefined") return;
  if (document.documentElement?.dataset?.[ENHANCED_FLAG] === "1") return;
  if (document.documentElement) {
    document.documentElement.dataset[ENHANCED_FLAG] = "1";
  }

  installWheelGuard(document);
  enhanceControlAccessibility(document);
  initAccessibleTooltips(document);

  if (typeof MutationObserver === "function" && document.body) {
    observerInstance = new MutationObserver(() => {
      if (pendingScanRaf !== null) return;
      const schedule =
        typeof window !== "undefined" && typeof window.requestAnimationFrame === "function"
          ? window.requestAnimationFrame
          : (cb) => setTimeout(cb, 32);
      pendingScanRaf = schedule(() => {
        pendingScanRaf = null;
        enhanceControlAccessibility(document);
        upgradeTooltips(document);
      });
    });
    observerInstance.observe(document.body, { childList: true, subtree: true });
  }

  if (typeof window !== "undefined") {
    window.HormigonUxA11y = {
      enhanceControlAccessibility,
      upgradeTooltips,
      installWheelGuard,
      hideTooltip,
      showTooltipFor: positionAndShowTooltip
    };
  }
}

export function resetUxAccessibilityForTests() {
  wheelGuardInstalled = false;
  tooltipsInstalled = false;
  if (observerInstance) {
    observerInstance.disconnect();
    observerInstance = null;
  }
  activeTooltipTrigger = null;
  touchInfoPinned = false;
  tooltipEl = null;
}
