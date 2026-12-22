/**
 * Conexión desacoplada entre 1. Suelos y Geotecnia (Módulo 0) y 3. Laboratorio de Hormigón:
 * - Persiste { agresivo, grupoTerreno, motivo } en localStorage ("hormigonia_contexto_suelo")
 * - Emite window.dispatchEvent(new CustomEvent("suelo:agresividad-cambio", { detail }))
 * - Renderiza banner de advertencia CIRSOC 200-24 / 201-25 únicamente cuando agresivo === true
 */

import { clearNode, el } from "./domUtils.js";

export const SOIL_CONTEXT_STORAGE_KEY = "hormigonia_contexto_suelo";
export const SOIL_AGGRESSIVITY_EVENT = "suelo:agresividad-cambio";

let dismissedSignature = null;

export function readSoilContext() {
  try {
    const raw = localStorage.getItem(SOIL_CONTEXT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        agresivo: Boolean(parsed.agresivo),
        grupoTerreno: String(parsed.grupoTerreno || "T1"),
        motivo: String(parsed.motivo || "")
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function publishSoilContext({ agresivo, grupoTerreno, motivo }) {
  const detail = {
    agresivo: Boolean(agresivo),
    grupoTerreno: String(grupoTerreno || "T1"),
    motivo: String(motivo || "")
  };

  try {
    localStorage.setItem(SOIL_CONTEXT_STORAGE_KEY, JSON.stringify(detail));
  } catch {
    // ignorar error de cuota localStorage
  }

  if (!detail.agresivo) {
    dismissedSignature = null;
  }

  window.dispatchEvent(new CustomEvent(SOIL_AGGRESSIVITY_EVENT, { detail }));
  return detail;
}

function getSignature(ctx) {
  return `${ctx.grupoTerreno}|${ctx.motivo}`;
}

function applyDurabilityCriteriaToConcreteUI(feedbackNode) {
  const applied = [];

  const selectExposure = document.getElementById("selectExposureClass");
  if (selectExposure) {
    const current = selectExposure.value;
    if (current !== "q2" && current !== "q3" && current !== "q4") {
      selectExposure.value = "q2";
      selectExposure.dispatchEvent(new Event("change", { bubbles: true }));
      applied.push("Exposición CIRSOC 200-24 / 201-25 ajustada a Q2 (Ataque químico moderado / sulfatos)");
    } else {
      applied.push(`Exposición ya en nivel químico ${current.toUpperCase()}`);
    }
  }

  const inputStrength = document.getElementById("inputTargetStrength");
  if (inputStrength) {
    const currFc = Number(String(inputStrength.value).replace(",", "."));
    if (!Number.isFinite(currFc) || currFc < 35) {
      inputStrength.value = "35";
      inputStrength.dispatchEvent(new Event("input", { bubbles: true }));
      inputStrength.dispatchEvent(new Event("change", { bubbles: true }));
      applied.push("Resistencia de diseño elevada a H-35 (f'c = 35 MPa)");
    }
  }

  const inputWc = document.getElementById("inputCustomWC");
  if (inputWc) {
    const currWc = Number(String(inputWc.value).replace(",", "."));
    if (!Number.isFinite(currWc) || currWc > 0.45) {
      inputWc.value = "0.45";
      inputWc.dispatchEvent(new Event("change", { bubbles: true }));
      applied.push("Relación máxima a/c limitada a 0.45");
    }
  }

  if (feedbackNode) {
    clearNode(feedbackNode);
    feedbackNode.style.display = "block";
    feedbackNode.appendChild(
      el("span", {
        text: `Criterios aplicados: ${applied.join(" · ")}. Recordá seleccionar cemento ARS/MRS y asegurar recubrimiento mínimo según CIRSOC 200-24 / 201-25.`
      })
    );
  }
}

export function renderAggressiveSoilBanner(context = readSoilContext()) {
  const container = document.getElementById("aggressiveSoilBanner");
  if (!container) return;

  clearNode(container);

  if (!context || context.agresivo !== true) {
    container.style.display = "none";
    return;
  }

  if (dismissedSignature && dismissedSignature === getSignature(context)) {
    container.style.display = "none";
    return;
  }

  const feedbackLine = el("div", {
    className: "soil-aggressive-feedback",
    style: { display: "none" }
  });

  const motivoText = context.motivo
    ? ` (${context.motivo})`
    : "";

  const banner = el("div", { className: "soil-aggressive-banner" }, [
    el("div", { className: "soil-aggressive-header" }, [
      el("strong", {
        text: `⚠️ Alerta Geotécnica (1. Suelos y Geotecnia) — Suelo Salino o Químicamente Agresivo (Grupo ${context.grupoTerreno})${motivoText}`
      })
    ]),
    el("p", {
      className: "soil-aggressive-desc",
      text: "Criterio CIRSOC 200-24 / 201-25 (Tabla 2.5) recomendado para contacto con suelo agresivo: utilizar cemento resistente a sulfatos (ARS / MRS), relación agua/cemento a/c <= 0.45, resistencia mínima H-35 y recubrimiento adecuado de armaduras."
    }),
    el("div", { className: "soil-aggressive-actions" }, [
      el("button", {
        type: "button",
        id: "btnApplySoilDurability",
        className: "btn btn-primary btn-xs",
        text: "🛡️ Aplicar criterios de durabilidad",
        onClick: () => applyDurabilityCriteriaToConcreteUI(feedbackLine)
      }),
      el("button", {
        type: "button",
        id: "btnDismissSoilBanner",
        className: "btn btn-secondary btn-xs",
        text: "Descartar aviso",
        onClick: () => {
          dismissedSignature = getSignature(context);
          container.style.display = "none";
        }
      })
    ]),
    feedbackLine
  ]);

  container.appendChild(banner);
  container.style.display = "block";
}

export function initAggressiveSoilBanner() {
  window.addEventListener(SOIL_AGGRESSIVITY_EVENT, (ev) => {
    renderAggressiveSoilBanner(ev?.detail || readSoilContext());
  });
  renderAggressiveSoilBanner(readSoilContext());
}
