/**
 * Utilidades DOM seguras (anti-XSS: sin uso de innerHTML) y helpers de UI
 * para el módulo de Laboratorio de Suelos.
 */

export function clearNode(node) {
  if (!node) return;
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/**
 * Crea un nodo DOM de forma segura usando textContent para texto y números.
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);

  if (attrs && typeof attrs === "object") {
    for (const [key, val] of Object.entries(attrs)) {
      if (val === undefined || val === null || val === false) continue;

      if (key === "className") {
        node.className = String(val);
      } else if (key === "text") {
        node.textContent = String(val);
      } else if (key === "style" && typeof val === "object") {
        Object.assign(node.style, val);
      } else if (key === "style" && typeof val === "string") {
        node.setAttribute("style", val);
      } else if (key === "dataset" && typeof val === "object") {
        for (const [dk, dv] of Object.entries(val)) {
          if (dv !== undefined && dv !== null) {
            node.dataset[dk] = String(dv);
          }
        }
      } else if (key.startsWith("on") && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (key === "checked" || key === "disabled" || key === "selected") {
        node[key] = Boolean(val);
      } else if (key === "value") {
        node.value = String(val);
      } else {
        node.setAttribute(key, val === true ? "" : String(val));
      }
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === "string" || typeof child === "number") {
      node.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      node.appendChild(child);
    }
  }

  return node;
}

/**
 * Convierte el valor de un input a número finito o undefined si está vacío o inválido.
 * Acepta indistintamente coma (,) o punto (.) como separador decimal.
 */
export function parseOptionalNumber(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === "boolean") return undefined;
  if (typeof rawValue === "number") {
    return Number.isFinite(rawValue) ? rawValue : undefined;
  }
  const normalized = String(rawValue).trim().replace(/\s+/g, "").replace(",", ".");
  if (normalized === "") return undefined;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(normalized)) return undefined;
  const num = Number(normalized);
  return Number.isFinite(num) ? num : undefined;
}

/**
 * Parsea un tramo de golpeo SPT aceptando enteros/decimales con coma o punto,
 * o la marca "R"/"r" (Rechazo). Si es texto inválido no vacío, lo conserva
 * trimmeado para que el validador del backend reporte un error claro.
 */
export function parseSptBlowsInput(rawValue) {
  if (rawValue === null || rawValue === undefined || typeof rawValue === "boolean") return undefined;
  const trimmed = String(rawValue).trim();
  if (trimmed === "") return undefined;
  if (trimmed.toUpperCase() === "R") return "R";
  const num = parseOptionalNumber(trimmed);
  return num !== undefined ? num : trimmed;
}

/**
 * Crea un input numérico decimal tolerante a coma (,) y punto (.) usando type="text"
 * e inputmode="decimal" (evita rechazos nativos de <input type="number"> según locale).
 */
export function createDecimalInput({
  allowR = false,
  min,
  max,
  step,
  onInput,
  className = "form-input",
  value,
  ...rest
} = {}) {
  const dataset = { ...(rest.dataset || {}) };
  if (min !== undefined) dataset.min = min;
  if (max !== undefined) dataset.max = max;
  if (step !== undefined) dataset.step = step;

  let inputNode = null;
  const validateVisual = (raw) => {
    if (!inputNode) return;
    const trimmed = String(raw ?? "").trim();
    if (trimmed === "") {
      inputNode.classList.remove("suelos-input-invalid");
      return;
    }
    const isValidR = allowR && trimmed.toUpperCase() === "R";
    const isValidNum = parseOptionalNumber(trimmed) !== undefined;
    inputNode.classList.toggle("suelos-input-invalid", !isValidR && !isValidNum);
  };

  inputNode = el("input", {
    ...rest,
    type: "text",
    inputmode: allowR ? "text" : "decimal",
    autocomplete: "off",
    className,
    value: value !== undefined && value !== null ? String(value) : "",
    dataset,
    onInput: (e) => {
      validateVisual(e.target.value);
      if (typeof onInput === "function") onInput(e);
    }
  });

  return inputNode;
}

export function formatNum(val, decimals = 2, fallback = "—") {
  if (val === null || val === undefined || typeof val === "boolean") return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return num.toFixed(decimals);
}

/**
 * Renderiza estados de carga, errores de servidor/validación y alertas no bloqueantes.
 */
export function renderStatusBox(container, { loading = false, errors = [], warnings = [], successMsg = "" } = {}) {
  clearNode(container);
  if (!container) return;

  if (loading) {
    container.appendChild(
      el("div", { className: "suelos-status-card suelos-status-loading" }, [
        el("span", { text: "⏳ Calculando en servidor FastAPI (/api/suelos)..." })
      ])
    );
    return;
  }

  if (Array.isArray(errors) && errors.length > 0) {
    const list = el("ul", { className: "suelos-status-list" });
    errors.forEach((msg) => list.appendChild(el("li", { text: String(msg) })));
    container.appendChild(
      el("div", { className: "suelos-status-card suelos-status-error" }, [
        el("strong", { text: "No se pudo completar el cálculo:" }),
        list
      ])
    );
  }

  if (successMsg) {
    container.appendChild(
      el("div", { className: "suelos-status-card suelos-status-success" }, [
        el("span", { text: successMsg })
      ])
    );
  }

  if (Array.isArray(warnings) && warnings.length > 0) {
    const list = el("ul", { className: "suelos-status-list" });
    warnings.forEach((msg) => list.appendChild(el("li", { text: String(msg) })));
    container.appendChild(
      el("div", { className: "suelos-status-card suelos-status-warning" }, [
        el("strong", { text: "Alertas y criterio geotécnico:" }),
        list
      ])
    );
  }
}

/**
 * Renderiza tarjetas KPI de forma segura mediante textContent.
 */
export function renderKpiGrid(container, kpis = []) {
  clearNode(container);
  if (!container || !Array.isArray(kpis) || kpis.length === 0) return;

  const grid = el("div", { className: "suelos-kpi-grid" });
  for (const item of kpis) {
    const toneClass = item.tone ? ` suelos-kpi-${item.tone}` : "";
    const valueRow = el("div", { className: "suelos-kpi-val-row" }, [
      el("strong", { className: "suelos-kpi-val", text: String(item.value ?? "—") }),
      item.unit ? el("span", { className: "suelos-kpi-unit", text: ` ${item.unit}` }) : null
    ]);

    grid.appendChild(
      el("div", { className: `geo-card-surface suelos-kpi-card${toneClass}` }, [
        el("span", { className: "suelos-kpi-label", text: item.label || "" }),
        valueRow,
        item.subtext ? el("span", { className: "suelos-kpi-sub", text: item.subtext }) : null
      ])
    );
  }
  container.appendChild(grid);
}
