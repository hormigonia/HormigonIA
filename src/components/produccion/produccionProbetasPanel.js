/**
 * Piso 9 — Control de Probetas Cilíndricas (100x200 / 150x300 mm / h/d)
 * y Conformidad Estadística de Lote (CIRSOC 201 / IRAM 1546 y CódE-21).
 * Cálculos vía POST /api/produccion/probetas (src/lib/produccionApi.js).
 * Persistencia en produccionHistoryStore.js (tipo_ensayo = 'control_probetas').
 * Construcción DOM segura exclusivamente con createElement / textContent / addEventListener.
 */

import { registerTabInit } from "../../lib/lazyInit.js";
import { evaluarProbetasLote } from "../../lib/produccionApi.js";
import {
  fetchProduccionRecordsAsync,
  saveProduccionRecordAsync,
  subscribeProduccionAuthChanges
} from "./produccionHistoryStore.js";

let amasadasDraft = [
  {
    id_amasada: "AM-01",
    edad_dias: "28",
    probetas: [
      { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "495,0" },
      { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "510,0" }
    ]
  },
  {
    id_amasada: "AM-02",
    edad_dias: "28",
    probetas: [
      { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "525,0" },
      { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "540,0" }
    ]
  },
  {
    id_amasada: "AM-03",
    edad_dias: "28",
    probetas: [
      { molde: "100x200", diametro_mm: "", altura_mm: "", carga_kn: "235,6" },
      { molde: "100x200", diametro_mm: "", altura_mm: "", carga_kn: "242,0" },
      { molde: "100x200", diametro_mm: "", altura_mm: "", carga_kn: "239,0" }
    ]
  }
];

let lastProbetasResult = null;
let lastProbetasInputs = null;
let savedProbetasRecords = [];
let isProbetasInitialized = false;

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
      } else if (k === "value") {
        node.value = String(v);
      } else if (k === "disabled") {
        node.disabled = Boolean(v);
      } else if (k.startsWith("on") && typeof v === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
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

function syncModeOptions(preferredMode = null) {
  const normSel = document.getElementById("selectProbetasNorma");
  const modeSel = document.getElementById("selectProbetasModo");
  const knWrap = document.getElementById("wrapProbetasKnOverride");
  if (!normSel || !modeSel) return;

  const norma = normSel.value === "CODE_21_UNE" ? "CODE_21_UNE" : "CIRSOC_201";
  const prev = preferredMode || modeSel.value;
  clearNode(modeSel);

  const opts =
    norma === "CIRSOC_201"
      ? [
          { value: "MODO_1", label: "Modo 1 (Media móvil 3 ≥ f'c · Ind. ≥ f'c−3,5 ó 0,90·f'c)" },
          { value: "MODO_2", label: "Modo 2 (Media móvil 3 ≥ f'c + 5,0 · Ind. ≥ f'c)" }
        ]
      : [
          { value: "ESTADISTICO_CASO_3", label: "Estadístico Caso 3 (K_N × x₁ ≥ fck)" },
          { value: "CONTROL_100", label: "Control al 100% (x₁ o cuantil 5% ≥ fck)" }
        ];

  opts.forEach((o) => {
    modeSel.appendChild(el("option", { value: o.value, text: o.label }));
  });
  if (opts.some((o) => o.value === prev)) {
    modeSel.value = prev;
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("produccion:probetas-modo-cambiado", { detail: { modo: modeSel.value, norma } }));
  }

  if (knWrap) {
    knWrap.style.display =
      norma === "CODE_21_UNE" && modeSel.value === "ESTADISTICO_CASO_3" ? "flex" : "none";
  }
}

function renderAmasadasDraft() {
  const container = document.getElementById("probetasAmasadasContainer");
  if (!container) return;
  clearNode(container);

  amasadasDraft.forEach((ama, aIdx) => {
    const probetaRows = ama.probetas.map((prob, pIdx) => {
      const customWrap = el(
        "div",
        {
          className: "probeta-dim-custom",
          style: {
            display: prob.molde === "personalizado" ? "flex" : "none",
            gap: "6px",
            alignItems: "center"
          }
        },
        [
          el("input", {
            type: "text",
            inputmode: "decimal",
            autocomplete: "off",
            "aria-label": `Diámetro probeta #${pIdx + 1} amasada ${aIdx + 1} (mm)`,
            className: "form-input probeta-diametro",
            placeholder: "d ej. 150",
            value: prob.diametro_mm ?? "",
            style: { width: "74px", height: "30px", fontSize: "0.75rem" },
            onInput: (e) => {
              amasadasDraft[aIdx].probetas[pIdx].diametro_mm = e.target.value;
            }
          }),
          el("input", {
            type: "text",
            inputmode: "decimal",
            autocomplete: "off",
            "aria-label": `Altura probeta #${pIdx + 1} amasada ${aIdx + 1} (mm)`,
            className: "form-input probeta-altura",
            placeholder: "h ej. 300",
            value: prob.altura_mm ?? "",
            style: { width: "74px", height: "30px", fontSize: "0.75rem" },
            onInput: (e) => {
              amasadasDraft[aIdx].probetas[pIdx].altura_mm = e.target.value;
            }
          })
        ]
      );

      const moldeSelect = el(
        "select",
        {
          className: "form-select probeta-molde",
          "aria-label": `Tipo de molde probeta #${pIdx + 1} amasada ${aIdx + 1}`,
          style: { width: "145px", height: "30px", fontSize: "0.75rem" },
          onChange: (e) => {
            amasadasDraft[aIdx].probetas[pIdx].molde = e.target.value;
            customWrap.style.display = e.target.value === "personalizado" ? "flex" : "none";
          }
        },
        [
          el("option", { value: "150x300", text: "150 × 300 mm" }),
          el("option", { value: "100x200", text: "100 × 200 mm (×0,95 · mín. 3 en AR)" }),
          el("option", { value: "personalizado", text: "Personalizado (h/d)" })
        ]
      );
      moldeSelect.value = prob.molde || "150x300";

      return el(
        "div",
        {
          className: "probeta-row",
          style: {
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            alignItems: "center",
            padding: "6px 8px",
            borderRadius: "6px",
            backgroundColor: "rgba(255,255,255,0.02)",
            border: "1px solid var(--border-color)"
          }
        },
        [
          el("span", {
            style: { fontSize: "0.73rem", color: "var(--text-muted)", minWidth: "66px" },
            text: `Probeta #${pIdx + 1}`
          }),
          moldeSelect,
          customWrap,
          el("input", {
            type: "text",
            inputmode: "decimal",
            autocomplete: "off",
            "aria-label": `Carga de rotura probeta #${pIdx + 1} amasada ${aIdx + 1} (kN)`,
            className: "form-input probeta-carga-kn",
            placeholder: "ej. 500,0",
            value: prob.carga_kn ?? "",
            style: { width: "110px", height: "30px", fontSize: "0.78rem", fontWeight: "600" },
            onInput: (e) => {
              amasadasDraft[aIdx].probetas[pIdx].carga_kn = e.target.value;
            }
          }),
          el("span", { style: { fontSize: "0.72rem", color: "var(--text-muted)" }, text: "kN" }),
          ama.probetas.length > 1
            ? el("button", {
                type: "button",
                className: "btn btn-secondary btn-xs btn-remove-probeta",
                text: "✕",
                title: "Quitar probeta",
                style: { cursor: "pointer", padding: "2px 7px" },
                onClick: () => {
                  amasadasDraft[aIdx].probetas.splice(pIdx, 1);
                  renderAmasadasDraft();
                }
              })
            : null
        ]
      );
    });

    const card = el(
      "div",
      {
        className: "geo-card-surface probeta-amasada-card",
        style: { padding: "10px 12px", marginBottom: "10px" }
      },
      [
        el(
          "div",
          {
            style: {
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "8px",
              marginBottom: "8px"
            }
          },
          [
            el("div", { style: { display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" } }, [
              el("strong", { style: { fontSize: "0.78rem", color: "var(--accent)" }, text: `Amasada #${aIdx + 1}` }),
              el("input", {
                type: "text",
                inputmode: "text",
                autocomplete: "off",
                "aria-label": `Identificador de amasada #${aIdx + 1}`,
                className: "form-input probeta-amasada-id",
                value: ama.id_amasada,
                style: { width: "120px", height: "28px", fontSize: "0.76rem", fontWeight: "600" },
                onInput: (e) => {
                  amasadasDraft[aIdx].id_amasada = e.target.value;
                }
              }),
              el("span", { style: { fontSize: "0.73rem", color: "var(--text-muted)" }, text: "Edad (d):" }),
              el("input", {
                type: "text",
                inputmode: "numeric",
                autocomplete: "off",
                "aria-label": `Edad de ensayo amasada #${aIdx + 1} (días)`,
                placeholder: "1–365",
                className: "form-input probeta-amasada-edad",
                value: String(ama.edad_dias ?? "28"),
                style: { width: "68px", height: "28px", fontSize: "0.76rem" },
                onInput: (e) => {
                  amasadasDraft[aIdx].edad_dias = e.target.value;
                }
              })
            ]),
            el("div", { style: { display: "flex", gap: "6px" } }, [
              ama.probetas.length < 6
                ? el("button", {
                    type: "button",
                    className: "btn btn-secondary btn-xs btn-add-companion",
                    text: "+ Probeta",
                    style: { cursor: "pointer" },
                    onClick: () => {
                      const prevMolde = ama.probetas[ama.probetas.length - 1]?.molde || "150x300";
                      amasadasDraft[aIdx].probetas.push({
                        molde: prevMolde,
                        diametro_mm: "",
                        altura_mm: "",
                        carga_kn: "500,0"
                      });
                      renderAmasadasDraft();
                    }
                  })
                : null,
              amasadasDraft.length > 1
                ? el("button", {
                    type: "button",
                    className: "btn btn-secondary btn-xs btn-remove-amasada",
                    text: "🗑️ Quitar amasada",
                    style: { cursor: "pointer", color: "#f87171" },
                    onClick: () => {
                      amasadasDraft.splice(aIdx, 1);
                      renderAmasadasDraft();
                    }
                  })
                : null
            ])
          ]
        ),
        el("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } }, probetaRows)
      ]
    );
    container.appendChild(card);
  });
}

function buildProbetasPayload() {
  const norma =
    document.getElementById("selectProbetasNorma")?.value === "CODE_21_UNE" ? "CODE_21_UNE" : "CIRSOC_201";
  const modo = document.getElementById("selectProbetasModo")?.value || (norma === "CIRSOC_201" ? "MODO_1" : "ESTADISTICO_CASO_3");
  const fcVal = parseDecimal(document.getElementById("inputProbetasFc")?.value, null);
  const knRaw = parseDecimal(document.getElementById("inputProbetasKnOverride")?.value, null);

  if (fcVal === null || fcVal < 5 || fcVal > 120) {
    return { ok: false, error: "Ingresá una resistencia especificada f'c / fck válida entre 5 y 120 MPa." };
  }

  const amasadas = [];
  for (let i = 0; i < amasadasDraft.length; i++) {
    const ama = amasadasDraft[i];
    const idAma = String(ama.id_amasada || "").trim() || `AM-0${i + 1}`;
    const edad = parseInt(String(ama.edad_dias || "28"), 10);
    const probetasPayload = [];

    for (let j = 0; j < ama.probetas.length; j++) {
      const p = ama.probetas[j];
      const carga = parseDecimal(p.carga_kn, null);
      if (carga === null || carga <= 0) {
        return { ok: false, error: `Carga (kN) inválida en ${idAma}, probeta #${j + 1}.` };
      }
      const item = {
        molde: p.molde || "150x300",
        carga_kn: carga
      };
      if (item.molde === "personalizado") {
        const dMm = parseDecimal(p.diametro_mm, null);
        const hMm = parseDecimal(p.altura_mm, null);
        if (dMm === null || dMm <= 0 || hMm === null || hMm <= 0) {
          return { ok: false, error: `Ingresá diámetro y altura (mm) en ${idAma}, probeta #${j + 1}.` };
        }
        item.diametro_mm = dMm;
        item.altura_mm = hMm;
      }
      probetasPayload.push(item);
    }

    amasadas.push({
      id_amasada: idAma,
      edad_dias: Number.isFinite(edad) && edad >= 1 ? edad : 28,
      probetas: probetasPayload
    });
  }

  const payload = {
    norma,
    modo_control: modo,
    fc_especificada_mpa: fcVal,
    amasadas
  };
  if (norma === "CODE_21_UNE" && modo === "ESTADISTICO_CASO_3" && knRaw !== null) {
    payload.k_n_override = knRaw;
  }

  return { ok: true, payload };
}

function renderProbetasResults(data, warnings = []) {
  const resultWrap = document.getElementById("probetasResultContainer");
  const badge = document.getElementById("badgeProbetasConformidad");
  const summaryMeta = document.getElementById("probetasSummaryMeta");
  const tbody = document.getElementById("bodyProbetasResultado");
  const warnBox = document.getElementById("probetasAlertsContainer");
  const saveBtn = document.getElementById("btnSaveProbetasLote");
  if (!resultWrap || !badge || !tbody) return;

  resultWrap.style.display = "block";
  if (saveBtn) {
    saveBtn.dataset.prevDisabled = "0";
    if (window.HormigonProjectConfig?.isGuestMode?.()) {
      saveBtn.dataset.guestLocked = "1";
      saveBtn.disabled = true;
      saveBtn.classList.add("guest-save-disabled");
      saveBtn.setAttribute("title", "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube");
    } else {
      saveBtn.disabled = false;
    }
  }

  const conf = data.conformidad_lote || {};
  const resumen = data.resumen || {};
  const estado = conf.estado || (conf.conforme ? "CONFORME" : "NO CONFORME");
  const isOk = Boolean(conf.conforme);

  badge.textContent =
    estado === "SIN_AMASADAS_VALIDAS"
      ? "SIN AMASADAS VÁLIDAS"
      : isOk
        ? `LOTE CONFORME (${conf.norma || data.norma})`
        : `LOTE NO CONFORME (${conf.norma || data.norma})`;
  badge.style.background =
    estado === "SIN_AMASADAS_VALIDAS"
      ? "rgba(245, 158, 11, 0.16)"
      : isOk
        ? "rgba(16, 185, 129, 0.16)"
        : "rgba(239, 68, 68, 0.16)";
  badge.style.color =
    estado === "SIN_AMASADAS_VALIDAS" ? "#f59e0b" : isOk ? "#10b981" : "#ef4444";
  badge.style.borderColor = badge.style.color;

  if (summaryMeta) {
    clearNode(summaryMeta);
    const statsParts = [
      `Amasadas válidas: ${resumen.amasadas_validas ?? 0}/${resumen.total_amasadas ?? 0}`,
      `Anuladas por dispersión: ${resumen.amasadas_anuladas ?? 0}`,
      conf.media_global_mpa !== null && conf.media_global_mpa !== undefined
        ? `Media global: ${Number(conf.media_global_mpa).toFixed(2)} MPa`
        : null,
      conf.minimo_individual_mpa !== null && conf.minimo_individual_mpa !== undefined
        ? `Mín. amasada: ${Number(conf.minimo_individual_mpa).toFixed(2)} MPa`
        : null,
      Array.isArray(conf.medias_moviles_3) && conf.medias_moviles_3.length > 0
        ? `Medias móviles (3): ${conf.medias_moviles_3.map((m) => Number(m).toFixed(2)).join(" / ")} MPa`
        : null,
      conf.f_est_mpa !== undefined && conf.f_est_mpa !== null
        ? `f_est: ${Number(conf.f_est_mpa).toFixed(2)} MPa`
        : null
    ].filter(Boolean);

    summaryMeta.append(
      el("div", { style: { fontWeight: "600", marginBottom: "4px" }, text: conf.detalle || "" }),
      el("div", { style: { color: "var(--text-muted)" }, text: statsParts.join(" · ") })
    );
  }

  clearNode(tbody);
  (data.amasadas || []).forEach((ama) => {
    const probText = (ama.probetas || [])
      .map(
        (p) => {
          const factors = [];
          if (p.factor_esbeltez !== undefined && p.factor_esbeltez !== 1) factors.push(`esb×${String(p.factor_esbeltez).replace(".", ",")}`);
          if (p.factor_tamano !== undefined && p.factor_tamano !== 1) factors.push(`tam×${String(p.factor_tamano).replace(".", ",")}`);
          const fNote = factors.length > 0 ? `, ${factors.join(" ")}` : "";
          return `${p.molde} (${Number(p.carga_kn).toFixed(1).replace(".", ",")} kN → ${Number(p.tension_corregida_mpa).toFixed(2).replace(".", ",")} MPa${fNote})`;
        }
      )
      .join(" | ");

    const statusColor = ama.anulada ? "#ef4444" : "#10b981";
    const statusLabel = ama.anulada ? "🚫 ANULADA" : "✔️ VÁLIDA";

    tbody.appendChild(
      el("tr", { style: ama.anulada ? { backgroundColor: "rgba(239, 68, 68, 0.08)" } : {} }, [
        el("td", {}, [el("strong", { text: ama.id_amasada })]),
        el("td", { text: `${ama.edad_dias} d` }),
        el("td", { style: { textAlign: "left" }, text: probText }),
        el("td", {}, [el("strong", { text: `${Number(ama.media_mpa).toFixed(2)} MPa` })]),
        el("td", {
          style: { color: ama.anulada ? "#ef4444" : "var(--text)" },
          text: `${Number(ama.recorrido_pct).toFixed(1)}% (máx. ${Number(ama.limite_recorrido_pct).toFixed(0)}%)`
        }),
        el("td", { style: { color: statusColor, fontWeight: "bold" }, text: statusLabel })
      ])
    );
  });

  if (warnBox) {
    clearNode(warnBox);
    (warnings || []).forEach((w) => {
      warnBox.appendChild(el("div", { className: "alert-card alert-warning", text: `⚠️ ${w}` }));
    });
  }
}

export async function evaluateProbetas() {
  const built = buildProbetasPayload();
  const warnBox = document.getElementById("probetasAlertsContainer");
  const resultWrap = document.getElementById("probetasResultContainer");
  const saveBtn = document.getElementById("btnSaveProbetasLote");

  if (!built.ok) {
    notifyToast(built.error, "warning");
    return null;
  }

  if (resultWrap) resultWrap.style.display = "block";
  if (warnBox) {
    clearNode(warnBox);
    warnBox.appendChild(
      el("div", { className: "alert-card alert-info", text: "⏳ Evaluando probetas y conformidad en servidor..." })
    );
  }

  const resp = await evaluarProbetasLote(built.payload);
  if (!resp.ok || !resp.data) {
    lastProbetasResult = null;
    lastProbetasInputs = null;
    if (saveBtn) saveBtn.disabled = true;
    const msg = (resp.errors && resp.errors[0]) || "No se pudo evaluar el lote de probetas.";
    if (warnBox) {
      clearNode(warnBox);
      warnBox.appendChild(el("div", { className: "alert-card alert-error", text: `❌ ${msg}` }));
    }
    notifyToast(msg, "error");
    return null;
  }

  lastProbetasInputs = built.payload;
  lastProbetasResult = resp.data;
  renderProbetasResults(resp.data, resp.warnings || []);
  return resp.data;
}

function loadSavedProbetasRecord(rec) {
  if (!rec) return;
  const inp = rec.inputs || {};
  const normSel = document.getElementById("selectProbetasNorma");
  const fcInp = document.getElementById("inputProbetasFc");
  const knInp = document.getElementById("inputProbetasKnOverride");

  if (typeof window !== "undefined" && typeof window.setProduccionConcreteSourceMode === "function") {
    window.setProduccionConcreteSourceMode("external", { syncNow: false, silent: true });
  }
  if (normSel && inp.norma) normSel.value = inp.norma;
  syncModeOptions(inp.modo_control || null);
  if (fcInp && inp.fc_especificada_mpa !== undefined) fcInp.value = String(inp.fc_especificada_mpa);
  if (knInp) knInp.value = inp.k_n_override !== undefined && inp.k_n_override !== null ? String(inp.k_n_override) : "";

  if (Array.isArray(inp.amasadas) && inp.amasadas.length > 0) {
    amasadasDraft = inp.amasadas.map((a, idx) => ({
      id_amasada: a.id_amasada || `AM-0${idx + 1}`,
      edad_dias: String(a.edad_dias ?? 28),
      probetas: (a.probetas || []).map((p) => ({
        molde: p.molde || "150x300",
        diametro_mm: p.diametro_mm !== undefined && p.diametro_mm !== null ? String(p.diametro_mm) : "",
        altura_mm: p.altura_mm !== undefined && p.altura_mm !== null ? String(p.altura_mm) : "",
        carga_kn: p.carga_kn !== undefined && p.carga_kn !== null ? String(p.carga_kn) : ""
      }))
    }));
    renderAmasadasDraft();
  }

  if (rec.resultados) {
    lastProbetasInputs = JSON.parse(JSON.stringify(inp));
    lastProbetasResult = JSON.parse(JSON.stringify(rec.resultados));
    renderProbetasResults(lastProbetasResult, rec.warnings || []);
  }
  notifyToast(`Lote ${rec.code} cargado en Control de Probetas.`, "info");
}

export async function renderSavedProbetasHistory() {
  const tbody = document.getElementById("bodySavedProbetasLogs");
  if (!tbody) return [];

  const { records } = await fetchProduccionRecordsAsync({ tipo_ensayo: "control_probetas" });
  savedProbetasRecords = records || [];
  clearNode(tbody);

  if (savedProbetasRecords.length === 0) {
    tbody.appendChild(
      el("tr", {}, [
        el("td", {
          colspan: "7",
          style: { color: "var(--text-muted)", padding: "10px" },
          text: "Sin lotes de probetas guardados aún."
        })
      ])
    );
    return [];
  }

  [...savedProbetasRecords].reverse().forEach((rec) => {
    const res = rec.resultados || {};
    const conf = res.conformidad_lote || {};
    const resum = res.resumen || {};
    const isOk = Boolean(conf.conforme);
    const syncTag = rec.cloud_id ? " ☁️" : "";

    tbody.appendChild(
      el("tr", {}, [
        el("td", {}, [el("span", { className: "lot-code-badge", text: `${rec.code}${syncTag}` })]),
        el("td", { text: rec.pour_date || String(rec.createdAt || "").slice(0, 10) }),
        el("td", { text: `${conf.norma || res.norma || "CIRSOC_201"} / ${conf.modo || res.modo_control || ""}` }),
        el("td", { text: conf.fc_especificada_mpa ? `${conf.fc_especificada_mpa} MPa` : "-" }),
        el("td", { text: `${resum.amasadas_validas ?? 0}/${resum.total_amasadas ?? 0} válidas` }),
        el("td", {
          style: { color: isOk ? "#10b981" : "#ef4444", fontWeight: "bold" },
          text: conf.estado || (isOk ? "CONFORME" : "NO CONFORME")
        }),
        el("td", {}, [
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs btn-load-probetas",
            text: "📂 Ver",
            onClick: () => loadSavedProbetasRecord(rec)
          })
        ])
      ])
    );
  });

  return savedProbetasRecords;
}

export async function saveProbetas() {
  if (!lastProbetasResult || !lastProbetasInputs) {
    const evalRes = await evaluateProbetas();
    if (!evalRes) return null;
  }

  const mixName = document.getElementById("activeMixNameDisplay")?.textContent?.trim() || "";
  const fc = lastProbetasInputs?.fc_especificada_mpa;
  const conf = lastProbetasResult?.conformidad_lote || {};
  const todayIso = new Date().toISOString().slice(0, 10);

  const saveRes = await saveProduccionRecordAsync(
    {
      tipo_ensayo: "control_probetas",
      estado: conf.conforme ? "validado" : "borrador",
      pour_date: todayIso,
      mix_name: mixName,
      concrete_class: fc ? `H-${Math.round(fc)}` : "",
      delivery_note: `Lote ${lastProbetasInputs?.amasadas?.length || 0} amasadas`,
      inputs: lastProbetasInputs,
      resultados: lastProbetasResult,
      warnings: []
    },
    { proyecto: mixName || "Obra Personal" }
  );

  await renderSavedProbetasHistory();
  if (typeof window !== "undefined" && typeof window.renderFreshConcreteHistory === "function") {
    await window.renderFreshConcreteHistory();
  }

  notifyToast(
    saveRes.storage === "cloud"
      ? `Lote de probetas ${saveRes.record.code} guardado en Supabase.`
      : `Lote de probetas ${saveRes.record.code} guardado en historial.`,
    saveRes.storage === "local_fallback" ? "warning" : "success"
  );
  return saveRes.record;
}

export function loadExample() {
  if (typeof window !== "undefined" && typeof window.setProduccionConcreteSourceMode === "function") {
    window.setProduccionConcreteSourceMode("external", { syncNow: false, silent: true });
  }
  const normSel = document.getElementById("selectProbetasNorma");
  const fcInp = document.getElementById("inputProbetasFc");
  if (normSel) normSel.value = "CIRSOC_201";
  syncModeOptions("MODO_1");
  if (fcInp) fcInp.value = "25";

  amasadasDraft = [
    {
      id_amasada: "AM-01",
      edad_dias: "28",
      probetas: [
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "530,14" },
        { molde: "100x200", diametro_mm: "", altura_mm: "", carga_kn: "235,62" }
      ]
    },
    {
      id_amasada: "AM-02",
      edad_dias: "28",
      probetas: [
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "495,00" },
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "512,50" }
      ]
    },
    {
      id_amasada: "AM-03",
      edad_dias: "28",
      probetas: [
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "485,00" },
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "502,00" }
      ]
    },
    {
      id_amasada: "AM-DISP",
      edad_dias: "28",
      probetas: [
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "310,00" },
        { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "540,00" }
      ]
    }
  ];
  renderAmasadasDraft();
  return evaluateProbetas();
}

export function initProduccionProbetasPanel() {
  const mount = document.getElementById("produccionProbetasMount");
  if (!mount || isProbetasInitialized) return;
  isProbetasInitialized = true;

  const defaultFc = document.getElementById("inputTargetStrength")?.value || "25";

  clearNode(mount);
  mount.appendChild(
    el(
      "div",
      {
        className: "panel-header",
        style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }
      },
      [
        el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
          el("span", { className: "panel-icon", text: "🧪" }),
          el("h2", {
            id: "titleProduccionProbetas",
            text: (() => {
              const std = window.HormigonProjectConfig?.getTabStandard?.("produccion") || "AR";
              if (std === "ES") return "Control de Probetas y Conformidad de Lote (UNE-EN 12390 / CódE-21)";
              if (std === "US") return "Control de Probetas y Conformidad de Lote (ASTM C39 / ACI 318)";
              return "Control de Probetas y Conformidad de Lote (IRAM 1546 / CIRSOC 200-24 / 201-25)";
            })()
          })
        ]),
        el("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } }, [
          el("button", {
            type: "button",
            id: "btnLoadProbetasExample",
            className: "btn btn-secondary btn-xs",
            style: { cursor: "pointer" },
            text: "📋 Cargar ejemplo",
            onClick: loadExample
          }),
          el("button", {
            type: "button",
            id: "btnAddProbetasAmasada",
            className: "btn btn-secondary btn-xs",
            style: { cursor: "pointer", borderColor: "var(--accent)", color: "var(--accent)" },
            text: "➕ Agregar amasada",
            onClick: () => {
              const nextN = amasadasDraft.length + 1;
              amasadasDraft.push({
                id_amasada: `AM-${String(nextN).padStart(2, "0")}`,
                edad_dias: "28",
                probetas: [
                  { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "500,0" },
                  { molde: "150x300", diametro_mm: "", altura_mm: "", carga_kn: "515,0" }
                ]
              });
              renderAmasadasDraft();
            }
          })
        ])
      ]
    )
  );

  const body = el("div", { className: "panel-body" }, [
    el(
      "p",
      {
        style: { fontSize: "0.8rem", color: "var(--text-muted)", lineHeight: "1.4", marginBottom: "14px" },
        text: "Convierte cargas de rotura (kN) a tensión (MPa) para probetas de 100×200 mm, 150×300 mm o esbeltez personalizada h/d, controla el recorrido máximo entre compañeras (anulando amasadas con dispersión excesiva) y verifica la conformidad estadística del lote."
      }
    ),
    el(
      "div",
      {
        style: {
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "12px",
          marginBottom: "14px"
        }
      },
      [
        el("div", { className: "form-group", style: { display: "none" } }, [
          el("label", { for: "selectProbetasNorma", style: { fontSize: "0.75rem", fontWeight: "bold" }, text: "Perfil Normativo:" }),
          el(
            "select",
            {
              id: "selectProbetasNorma",
              className: "form-select",
              "aria-hidden": "true",
              tabindex: "-1",
              onChange: () => syncModeOptions()
            },
            [
              el("option", { value: "CIRSOC_201", text: "CIRSOC 200-24 / 201-25 / IRAM 1546" }),
              el("option", { value: "CODE_21_UNE", text: "Código Estructural 2021 (UNE-EN)" })
            ]
          )
        ]),
        el("div", { className: "form-group" }, [
          el("label", { for: "selectProbetasModo", style: { fontSize: "0.75rem", fontWeight: "bold" }, text: "Modalidad de Control:" }),
          el("select", {
            id: "selectProbetasModo",
            className: "form-select",
            onChange: () => syncModeOptions()
          })
        ]),
        el("div", { className: "form-group" }, [
          el("label", { for: "inputProbetasFc", style: { fontSize: "0.75rem", fontWeight: "bold" }, text: "Resistencia Especificada f'c / fck (MPa):" }),
          el("input", {
            type: "text",
            inputmode: "decimal",
            id: "inputProbetasFc",
            className: "form-input",
            placeholder: "ej. 25,0 · 5–120",
            value: defaultFc
          })
        ]),
        el(
          "div",
          {
            id: "wrapProbetasKnOverride",
            className: "form-group",
            style: { display: "none", flexDirection: "column" }
          },
          [
            el("label", { for: "inputProbetasKnOverride", style: { fontSize: "0.75rem", fontWeight: "bold" }, text: "K_N opcional (CódE-21):" }),
            el("input", {
              type: "text",
              inputmode: "decimal",
              id: "inputProbetasKnOverride",
              className: "form-input",
              placeholder: "Auto (0,50–1,20)"
            })
          ]
        )
      ]
    ),
    el("div", { id: "probetasAmasadasContainer", style: { marginBottom: "14px" } }),
    el("div", { style: { display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" } }, [
      el("button", {
        type: "button",
        id: "btnEvalProbetasLote",
        className: "btn btn-primary",
        style: { fontWeight: "bold", padding: "10px 20px", cursor: "pointer" },
        text: "📊 Evaluar Lote de Probetas",
        onClick: evaluateProbetas
      }),
      el("button", {
        type: "button",
        id: "btnSaveProbetasLote",
        className: "btn btn-secondary",
        disabled: true,
        style: { fontWeight: "bold", borderColor: "var(--accent)", cursor: "pointer" },
        text: "💾 Guardar Lote en Historial",
        onClick: saveProbetas
      })
    ]),
    el(
      "div",
      {
        id: "probetasResultContainer",
        className: "geo-card-surface",
        style: { display: "none", padding: "14px", marginBottom: "14px" }
      },
      [
        el(
          "div",
          { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" } },
          [
            el("h3", { style: { fontSize: "0.9rem", fontWeight: "bold", margin: "0" }, text: "Resultado de Conformidad del Lote:" }),
            el("span", {
              id: "badgeProbetasConformidad",
              style: { padding: "4px 12px", borderRadius: "12px", fontWeight: "bold", fontSize: "0.8rem", border: "1px solid var(--border-color)" },
              text: "—"
            })
          ]
        ),
        el("div", { id: "probetasSummaryMeta", style: { fontSize: "0.76rem", marginBottom: "10px" } }),
        el("div", { id: "probetasAlertsContainer", style: { marginBottom: "10px" } }),
        el("div", { className: "table-responsive" }, [
          el("table", { id: "tableProbetasResultado", className: "data-table", style: { width: "100%", fontSize: "0.74rem", textAlign: "center" } }, [
            el("thead", {}, [
              el("tr", {}, [
                el("th", { text: "Amasada" }),
                el("th", { text: "Edad" }),
                el("th", { text: "Probetas (Carga → Tensión)" }),
                el("th", { text: "Media" }),
                el("th", { text: "Recorrido" }),
                el("th", { text: "Estado" })
              ])
            ]),
            el("tbody", { id: "bodyProbetasResultado" })
          ])
        ])
      ]
    ),
    el("details", { id: "detailsProbetasHistory", className: "bauhaus-details", style: { marginTop: "12px" } }, [
      el("summary", { style: { fontSize: "0.84rem", fontWeight: "bold", color: "var(--accent)", cursor: "pointer" }, text: "📋 Historial de Lotes de Probetas Evaluados ▾" }),
      el("div", { className: "table-responsive", style: { maxHeight: "190px", overflowY: "auto", marginTop: "8px" } }, [
        el("table", { className: "data-table", style: { width: "100%", fontSize: "0.74rem", textAlign: "center" } }, [
          el("thead", {}, [
            el("tr", {}, [
              el("th", { text: "Código" }),
              el("th", { text: "Fecha" }),
              el("th", { text: "Norma / Modo" }),
              el("th", { text: "f'c / fck" }),
              el("th", { text: "Amasadas" }),
              el("th", { text: "Conformidad" }),
              el("th", { text: "Acción" })
            ])
          ]),
          el("tbody", { id: "bodySavedProbetasLogs" })
        ])
      ])
    ])
  ]);

  mount.appendChild(body);
  syncModeOptions();
  if (typeof window !== "undefined" && window.getProduccionConcreteSourceMode?.() === "active_mix") {
    const fcInp = document.getElementById("inputProbetasFc");
    if (fcInp) {
      fcInp.readOnly = true;
      fcInp.classList.add("input-synced-readonly");
    }
    window.syncFreshConcreteFromActiveMix?.(true);
  }
  renderAmasadasDraft();
  renderSavedProbetasHistory();
  subscribeProduccionAuthChanges(() => {
    renderSavedProbetasHistory();
  });
}

if (typeof window !== "undefined") {
  window.ProduccionProbetasPanel = {
    getLastResult: () => lastProbetasResult,
    getLastInputs: () => lastProbetasInputs,
    evaluateProbetas,
    saveProbetas,
    renderSavedProbetasHistory,
    loadExample
  };

  if (typeof document !== "undefined") {
    const register = () => registerTabInit("produccion", [initProduccionProbetasPanel]);
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", register);
    } else {
      register();
    }
  }
}
