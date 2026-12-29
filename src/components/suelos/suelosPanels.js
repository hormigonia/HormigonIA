/**
 * Constructores de interfaz de usuario (7 submódulos de Geotecnia y Laboratorio de Suelos).
 * 100% DOM seguro mediante el() / textContent (sin innerHTML).
 * Todos los cálculos delegan exclusivamente al backend FastAPI vía src/lib/suelosApi.js.
 * Cada submódulo incluye guardado en Historial Unificado y recarga desde registros guardados.
 */

import {
  calcularAtterberg,
  calcularBaseCte,
  calcularFisicas,
  calcularGranulometria,
  calcularProctor,
  calcularReconocimiento,
  calcularSpt,
  gCm3ToKgM3,
  gCm3ToKnM3
} from "../../lib/suelosApi.js";
import { publishSoilContext } from "./aggressiveSoilBanner.js";
import {
  renderAtterbergFlowChart,
  renderCasagrandeChart,
  renderGranulometriaChart,
  renderProctorChart,
  renderSptChart
} from "./charts.js";
import {
  clearNode,
  createDecimalInput,
  el,
  formatNum,
  parseOptionalNumber,
  parseSptBlowsInput,
  renderKpiGrid,
  renderStatusBox
} from "./domUtils.js";
import { getAvailableOfficialSoilSieves, getProctorNormLabels, getSieveFamily, isSoilSieveCompatible } from "../../lib/normativeEngine.js";
import {
  CIRSOC401_TIPOLOGIAS,
  DECOURT_QUARESMA_SOIL_TABLE,
  IBC_1806_2_CLASSES,
  calcularPiloteDecourtQuaresma,
  calcularPiloteEstatico,
  calcularSptPortante,
  calcularTerzaghi,
  obtenerFsNormativoCirsoc401,
  obtenerPresionIbc1806,
  obtenerTipologiaCirsoc401
} from "../../lib/bearingCapacityEngine.js";
import {
  fetchUnifiedGeotechRecordsAsync,
  getUnifiedGeotechRecords,
  saveSueloRecordAsync,
  subscribeSuelosAuthChanges,
  SUELOS_HISTORY_EVENT
} from "./suelosHistoryStore.js";

const CONDICIONES_T3_DEF = [
  { key: "suelosExpansivos", label: "Suelos expansivos (hinchamiento/retracción)" },
  { key: "suelosColapsables", label: "Suelos colapsables (limo-yesíferos, metaestables)" },
  { key: "suelosBlandosOSueltos", label: "Suelos blandos o sueltos" },
  { key: "terrenoKarstico", label: "Terrenos kársticos en yesos, sales o calizas" },
  { key: "terrenoMuyVariable", label: "Terrenos muy variables en composición y estado" },
  { key: "rellenosIncontroladosMayor3m", label: "Rellenos antrópicos incontrolados > 3.0 m" },
  { key: "zonaDeslizamientos", label: "Zonas susceptibles a deslizamientos" },
  { key: "rocasVolcanicasColadasDelgadas", label: "Rocas volcánicas en coladas delgadas / cavidades" },
  { key: "pendienteMayor15", label: "Terrenos con pendiente / desnivel > 15°" },
  { key: "suelosResidualesOMarismas", label: "Suelos residuales o terrenos de marismas" }
];

const PROCTOR_PRESETS_DEF = {
  UNE_NORMAL: { nombre: "Proctor Normal (UNE)", v: 1000, golpes: 26, capas: 3 },
  UNE_MODIFICADO: { nombre: "Proctor Modificado (UNE)", v: 2320, golpes: 60, capas: 5 },
  ASTM_ESTANDAR: { nombre: "Proctor Estándar (ASTM / IRAM)", v: 944, golpes: 25, capas: 3 },
  ASTM_MODIFICADO: { nombre: "Proctor Modificado (ASTM / IRAM)", v: 2124, golpes: 56, capas: 5 }
};

function createPanelShell(icon, title, subtitle, headerActions = []) {
  const titleBlock = el("div", {}, [
    el("h2", { text: title, style: { margin: 0 } }),
    subtitle
      ? el("span", {
          text: subtitle,
          style: { fontSize: "0.72rem", color: "var(--text-muted)", display: "block", marginTop: "2px" }
        })
      : null
  ]);

  const left = el("div", { style: { display: "flex", alignItems: "center", gap: "10px" } }, [
    el("span", { className: "panel-icon", text: icon }),
    titleBlock
  ]);

  const right = el("div", { className: "suelos-header-actions" }, headerActions);
  const header = el(
    "div",
    {
      className: "panel-header",
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }
    },
    [left, right]
  );

  const body = el("div", { className: "panel-body" });
  const section = el("section", { className: "panel" }, [header, body]);
  return { section, body };
}

function makeField(labelText, inputEl, forId) {
  return el("div", { className: "form-group" }, [
    el("label", { for: forId, text: labelText, style: { fontSize: "0.75rem", fontWeight: "700" } }),
    inputEl
  ]);
}

function displayDensity(valGCm3, unitMode) {
  if (valGCm3 === null || valGCm3 === undefined) return { value: "—", unit: "" };
  if (unitMode === "kg_m3") return { value: formatNum(gCm3ToKgM3(valGCm3), 1), unit: "kg/m³" };
  if (unitMode === "kn_m3") return { value: formatNum(gCm3ToKnM3(valGCm3), 2), unit: "kN/m³" };
  return { value: formatNum(valGCm3, 3), unit: "g/cm³" };
}

function goToProyectoObra() {
  if (typeof window !== "undefined" && typeof window.switchTab === "function") {
    window.switchTab("proyecto-obra");
  } else {
    document.querySelector('.nav-tab[data-tab="proyecto-obra"]')?.click();
  }
}

function getSyncedProjectMeta() {
  const cfg = typeof window !== "undefined" ? window.HormigonProjectConfig?.getProjectConfig?.() : null;
  return {
    projectName: String(cfg?.projectName || "").trim(),
    responsible: String(cfg?.responsible || "").trim()
  };
}

/**
 * Barra reutilizable de metadatos + botón "Guardar en Historial".
 * Proyecto y Responsable técnico se sincronizan en solo lectura desde `projectConfig`.
 * Habilitado únicamente cuando exista un resultado válido (`ok === true`) devuelto por el motor.
 */
function createSaveHistoryBar({ tipoEnsayo, getSnapshot, statusBox }) {
  const inProj = el("input", {
    id: `suelosMetaProj_${tipoEnsayo}`,
    type: "text",
    className: "form-input input-synced-readonly",
    readOnly: true,
    placeholder: "Definido en Proyecto y Obra"
  });
  const inResp = el("input", {
    id: `suelosMetaResp_${tipoEnsayo}`,
    type: "text",
    className: "form-input input-synced-readonly",
    readOnly: true,
    placeholder: "Definido en Proyecto y Obra"
  });
  const inMuestra = el("input", {
    id: `suelosMetaMuestra_${tipoEnsayo}`,
    type: "text",
    className: "form-input",
    placeholder: "ID Muestra / Sondeo / Calicata (ej: M-01)"
  });
  const inProf = el("input", {
    id: `suelosMetaProf_${tipoEnsayo}`,
    type: "text",
    className: "form-input",
    placeholder: "Profundidad / Progresiva (ej: 1,50 m)"
  });
  const inObs = el("input", {
    id: `suelosMetaObs_${tipoEnsayo}`,
    type: "text",
    className: "form-input",
    placeholder: "Observaciones (opcional)"
  });

  const syncMetaFromProject = () => {
    const meta = getSyncedProjectMeta();
    inProj.value = meta.projectName || "Sin definir";
    inResp.value = meta.responsible || "Sin especificar";
  };
  syncMetaFromProject();
  if (typeof window !== "undefined") {
    window.addEventListener("projectConfig:changed", syncMetaFromProject);
  }

  const btnEditProject = el("button", {
    type: "button",
    className: "btn btn-secondary btn-xs btn-go-proyecto-obra",
    text: "Editar en Proyecto y Obra ↗",
    onClick: goToProyectoObra
  });

  const btnSave = el("button", {
    type: "button",
    id: `btnSaveSuelos_${tipoEnsayo}`,
    className: "btn btn-secondary",
    text: "💾 Guardar en Historial",
    disabled: true,
    onClick: async () => {
      const snap = getSnapshot();
      if (!snap || !snap.resultados) {
        renderStatusBox(statusBox, { errors: ["Primero calculá el ensayo para guardar resultados válidos."] });
        return;
      }
      const prevLabel = btnSave.textContent;
      btnSave.disabled = true;
      btnSave.textContent = "⏳ Guardando...";
      try {
        const meta = getSyncedProjectMeta();
        const obsRaw = inObs.value.trim();
        const obsWithResp = meta.responsible && !obsRaw.includes(meta.responsible)
          ? (obsRaw ? `${obsRaw} · Resp.: ${meta.responsible}` : `Resp.: ${meta.responsible}`)
          : obsRaw;
        const res = await saveSueloRecordAsync({
          tipo_ensayo: tipoEnsayo,
          proyecto: (meta.projectName || "").trim(),
          muestra: inMuestra.value,
          profundidad: inProf.value,
          observaciones: obsWithResp,
          inputs: snap.inputs,
          resultados: snap.resultados,
          warnings: snap.warnings || []
        });
        const rec = res.record;
        const warningsList = [...(snap.warnings || [])];
        if (res.storage === "local_fallback" && res.notice) {
          warningsList.push(res.notice);
          renderStatusBox(statusBox, {
            warnings: warningsList,
            successMsg: `Ensayo guardado localmente con código ${rec.id} (${rec.proyecto} · ${rec.muestra}).`
          });
        } else if (res.storage === "cloud") {
          renderStatusBox(statusBox, {
            warnings: warningsList,
            successMsg: `Ensayo guardado en tu cuenta con código ${rec.id} (${rec.proyecto} · ${rec.muestra}).`
          });
        } else {
          renderStatusBox(statusBox, {
            warnings: warningsList,
            successMsg: `Ensayo guardado localmente con código ${rec.id} (${rec.proyecto} · ${rec.muestra}). ${res.notice || ""}`.trim()
          });
        }
      } catch (err) {
        renderStatusBox(statusBox, { errors: [err?.message || "No se pudo guardar el ensayo en Historial."] });
      } finally {
        btnSave.textContent = prevLabel;
        const canSave = Boolean(getSnapshot()?.resultados);
        btnSave.dataset.prevDisabled = canSave ? "0" : "1";
        if (window.HormigonProjectConfig?.isGuestMode?.()) {
          btnSave.dataset.guestLocked = "1";
          btnSave.disabled = true;
          btnSave.classList.add("guest-save-disabled");
          btnSave.setAttribute("title", "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube");
        } else {
          btnSave.disabled = !canSave;
        }
      }
    }
  });

  const node = el("div", { className: "geo-card-surface suelos-save-bar" }, [
    el("div", { className: "suelos-save-bar-header-row" }, [
      el("div", { className: "suelos-save-bar-title" }, [
        el("strong", { text: "🗂️ Registro en Historial & Reportes" }),
        el("span", { text: "Proyecto y responsable técnico vinculados en solo lectura desde la ficha principal" })
      ]),
      btnEditProject
    ]),
    el("div", { className: "suelos-save-bar-grid" }, [
      makeField("Obra / Proyecto:", inProj, `suelosMetaProj_${tipoEnsayo}`),
      makeField("Responsable técnico:", inResp, `suelosMetaResp_${tipoEnsayo}`),
      makeField("Código de Muestra / Sondeo / Calicata:", inMuestra, `suelosMetaMuestra_${tipoEnsayo}`),
      makeField("Profundidad / Progresiva:", inProf, `suelosMetaProf_${tipoEnsayo}`),
      makeField("Observaciones:", inObs, `suelosMetaObs_${tipoEnsayo}`)
    ]),
    el("div", { className: "suelos-save-bar-actions" }, [btnSave])
  ]);

  return {
    node,
    enable: () => {
      btnSave.dataset.prevDisabled = "0";
      if (window.HormigonProjectConfig?.isGuestMode?.()) {
        btnSave.dataset.guestLocked = "1";
        btnSave.disabled = true;
        btnSave.classList.add("guest-save-disabled");
        btnSave.setAttribute("title", "Modo invitado: iniciá sesión con Google para guardar ensayos e historial en la nube");
      } else {
        btnSave.disabled = false;
      }
    },
    disable: () => {
      btnSave.dataset.prevDisabled = "1";
      btnSave.disabled = true;
    },
    setMetadata: (rec = {}) => {
      syncMetaFromProject();
      if (rec.proyecto && !getSyncedProjectMeta().projectName) {
        inProj.value = rec.proyecto;
      }
      inMuestra.value = rec.muestra || "";
      inProf.value = rec.profundidad || "";
      inObs.value = rec.observaciones || "";
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 0 y 0B: CLASIFICACIÓN CTE (T1/T2/T3) Y PRESIONES ADMISIBLES
// ---------------------------------------------------------------------------
export function mountBaseCtePanel(container, { getEjemplos, onTerrainGroupUpdated }) {
  if (!container) return { loadFromRecord: () => {} };
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusBox = el("div");
  const kpiBox = el("div");
  const extraBox = el("div");
  const pressTableWrap = el("div", { className: "table-responsive" });
  const pressAvisoBox = el("div", { className: "suelos-status-card suelos-status-warning" });

  let lastSnapshot = null;
  let savedBaseCteMap = new Map();

  const selSavedBaseCte = el("select", { id: "selectSuelosBaseCteSaved", className: "form-select" }, [
    el("option", { value: "", text: "— Seleccionar ensayo guardado del historial —" })
  ]);
  const btnLoadSavedBaseCte = el("button", {
    type: "button",
    id: "btnLoadSavedBaseCte",
    className: "btn btn-secondary btn-xs",
    text: "📂 Cargar",
    disabled: true
  });

  const selVar = el("select", { id: "suelosCteVariabilidad", className: "form-select" }, [
    el("option", { value: "baja", text: "Baja (homogéneo)" }),
    el("option", { value: "media", text: "Media (heterogeneidad moderada)" }),
    el("option", { value: "alta", text: "Alta (muy variable -> T3)" })
  ]);
  const selCim = el("select", { id: "suelosCteCimentacion", className: "form-select" }, [
    el("option", { value: "directa", text: "Directa habitual (zapata aislada)" }),
    el("option", { value: "zapata_corrida", text: "Zapata corrida" }),
    el("option", { value: "losa_platea", text: "Losa / platea de cimentación" }),
    el("option", { value: "pilotes_micropilotes", text: "Pilotes / micropilotes (cimentación profunda)" }),
    el("option", { value: "pozos_cimentacion", text: "Pozos de cimentación" }),
    el("option", { value: "variada", text: "Variada / mixta en la zona (posible T2)" })
  ]);
  const inRelleno = createDecimalInput({
    id: "suelosCteRellenoM",
    className: "form-input",
    step: "0.1",
    min: "0",
    placeholder: "ej. 0,0 · >= 0"
  });
  const inPendiente = createDecimalInput({
    id: "suelosCtePendiente",
    className: "form-input",
    step: "0.5",
    min: "0",
    max: "90",
    placeholder: "ej. 3,0 · 0–90°"
  });
  const inPh = createDecimalInput({
    id: "suelosCtePh",
    className: "form-input",
    step: "0.1",
    min: "0",
    max: "14",
    placeholder: "Vacío = N/D · 0–14"
  });

  const chkSales = el("input", { type: "checkbox", id: "suelosCteSales" });
  const chkAcida = el("input", { type: "checkbox", id: "suelosCteAcida" });
  const t3Checkboxes = {};
  for (const cond of CONDICIONES_T3_DEF) {
    t3Checkboxes[cond.key] = el("input", { type: "checkbox", id: `suelosCte_${cond.key}` });
  }

  const selCatPresion = el("select", { id: "suelosPresionCategoria", className: "form-select" }, [
    el("option", { value: "", text: "Todas las categorías" }),
    el("option", { value: "Rocas sanas", text: "Rocas sanas" }),
    el("option", { value: "Rocas", text: "Rocas diaclasadas" }),
    el("option", { value: "Granulares", text: "Suelos Granulares" }),
    el("option", { value: "Cohesivos", text: "Suelos Cohesivos" })
  ]);

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "base_cte",
    statusBox,
    getSnapshot: () => lastSnapshot
  });

  function collectPayload() {
    const payload = {
      variabilidad: selVar.value,
      cimentacionHabitual: selCim.value,
      presenciaSalesSolubles: chkSales.checked,
      tendenciaAcida: chkAcida.checked
    };
    const rell = parseOptionalNumber(inRelleno.value);
    const pend = parseOptionalNumber(inPendiente.value);
    const ph = parseOptionalNumber(inPh.value);
    if (rell !== undefined) payload.rellenoAntropicoEspesorM = rell;
    if (pend !== undefined) payload.pendienteGrados = pend;
    if (ph !== undefined) payload.phSolucionSaturada = ph;
    for (const cond of CONDICIONES_T3_DEF) {
      payload[cond.key] = t3Checkboxes[cond.key].checked;
    }
    if (selCatPresion.value) payload.categoriaPresion = selCatPresion.value;
    return payload;
  }

  function renderPresionesTable(presionesData) {
    clearNode(pressAvisoBox);
    clearNode(pressTableWrap);
    if (!presionesData) return;

    pressAvisoBox.appendChild(el("strong", { text: presionesData.avisoObligatorio || "" }));

    const tbody = el("tbody");
    for (const item of presionesData.items || []) {
      const kgText =
        item.minKgCm2 !== null && item.maxKgCm2 !== null
          ? `${item.minKgCm2} – ${item.maxKgCm2}`
          : item.maxKgCm2 !== null
            ? `${item.comparador === "menor" ? "<" : "hasta"} ${item.maxKgCm2}`
            : `> ${item.minKgCm2}`;
      const knText =
        item.minKnM2 !== null && item.maxKnM2 !== null
          ? `${item.minKnM2} – ${item.maxKnM2}`
          : item.maxKnM2 !== null
            ? `${item.comparador === "menor" ? "<" : "hasta"} ${item.maxKnM2}`
            : `> ${item.minKnM2}`;

      tbody.appendChild(
        el("tr", {}, [
          el("td", { text: item.categoria }),
          el("td", { text: item.tipo, style: { textAlign: "left" } }),
          el("td", { text: item.presionTextoMPa, style: { fontWeight: "700", color: "var(--accent)" } }),
          el("td", { text: `${kgText} kg/cm²` }),
          el("td", { text: `${knText} kN/m²` }),
          el("td", { text: item.condiciones, style: { textAlign: "left", fontSize: "0.72rem" } })
        ])
      );
    }

    const table = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.76rem", textAlign: "center" } }, [
      el("thead", {}, [
        el("tr", {}, [
          el("th", { text: "Categoría" }),
          el("th", { text: "Tipo / Compacidad / Consistencia" }),
          el("th", { text: "Presión Adm. (MPa)" }),
          el("th", { text: "Equiv. (kg/cm²)" }),
          el("th", { text: "Equiv. (kN/m²)" }),
          el("th", { text: "Condiciones / Notas" })
        ])
      ]),
      tbody
    ]);
    pressTableWrap.appendChild(table);
  }

  function applyBaseCteForm(ex) {
    if (!ex) return;
    selVar.value = ex.variabilidad || "baja";
    const validCim = Array.from(selCim.options).some((opt) => opt.value === ex.cimentacionHabitual);
    selCim.value = validCim ? ex.cimentacionHabitual : "directa";
    inRelleno.value = ex.rellenoAntropicoEspesorM !== undefined ? String(ex.rellenoAntropicoEspesorM) : "";
    inPendiente.value = ex.pendienteGrados !== undefined ? String(ex.pendienteGrados) : "";
    inPh.value = ex.phSolucionSaturada !== undefined ? String(ex.phSolucionSaturada) : "";
    chkSales.checked = Boolean(ex.presenciaSalesSolubles);
    chkAcida.checked = Boolean(ex.tendenciaAcida);
    if (ex.categoriaPresion !== undefined) selCatPresion.value = ex.categoriaPresion || "";
    for (const cond of CONDICIONES_T3_DEF) {
      t3Checkboxes[cond.key].checked = Boolean(ex[cond.key]);
    }
  }

  function displayBaseCteResult(d, warnings = [], emitContext = true) {
    renderStatusBox(statusBox, {
      warnings,
      successMsg: `Clasificación CTE completada: Grupo ${d.grupoTerreno}`
    });

    renderKpiGrid(kpiBox, [
      {
        label: "Grupo de Terreno (CTE)",
        value: d.grupoTerreno,
        subtext: d.aplicaCuadroEstandarCte ? "Aplica cuadro estándar CTE" : "No aplica cuadro estándar CTE",
        tone: d.grupoTerreno === "T3" ? "danger" : d.grupoTerreno === "T2" ? "warn" : "ok"
      },
      {
        label: "Agresividad Química",
        value: d.suelo_salino_o_agresivo ? "SÍ (Salino/Ácido)" : "No detectada",
        subtext: d.phSolucionSaturada !== null ? `pH sat.: ${d.phSolucionSaturada}` : "pH no informado",
        tone: d.suelo_salino_o_agresivo ? "danger" : "ok"
      },
      {
        label: "Condicionantes T3",
        value: String((d.motivosT3 || []).length),
        subtext: (d.motivosT3 || []).length > 0 ? "Campaña especial" : "Ninguno activo"
      }
    ]);

    clearNode(extraBox);
    extraBox.appendChild(el("p", { text: d.descripcionGrupo, style: { fontSize: "0.82rem", margin: "8px 0" } }));

    if (d.cimentacionNotaCte || d.cimentacionLabel) {
      const cimNodes = [
        el("strong", { text: `Práctica de cimentación (${d.cimentacionLabel || d.cimentacionHabitual || "Directa"}):` }),
        d.cimentacionNotaCte
          ? el("p", { text: d.cimentacionNotaCte, style: { margin: "6px 0", fontSize: "0.78rem", lineHeight: "1.4" } })
          : null
      ];
      if (Array.isArray(d.cimentacionRecomendaciones) && d.cimentacionRecomendaciones.length > 0) {
        const ul = el("ul", { className: "suelos-bullets" });
        d.cimentacionRecomendaciones.forEach((rec) => ul.appendChild(el("li", { text: rec })));
        cimNodes.push(ul);
      }
      extraBox.appendChild(el("div", { className: "geo-card-surface suelos-subcard", style: { marginBottom: "8px" } }, cimNodes));
    }

    if (d.grupoTerreno === "T2" && Array.isArray(d.motivosT2) && d.motivosT2.length > 0) {
      const ul = el("ul", { className: "suelos-bullets" });
      d.motivosT2.forEach((m) => ul.appendChild(el("li", { text: m })));
      extraBox.appendChild(el("div", { className: "geo-card-surface suelos-subcard", style: { marginBottom: "8px" } }, [
        el("strong", { text: "Motivos de clasificación Grupo T2 (CTE):" }),
        ul
      ]));
    }

    if (Array.isArray(d.motivosT3) && d.motivosT3.length > 0) {
      const ul = el("ul", { className: "suelos-bullets" });
      d.motivosT3.forEach((m) => ul.appendChild(el("li", { text: m })));
      extraBox.appendChild(el("div", { className: "geo-card-surface suelos-subcard" }, [
        el("strong", { text: "Condiciones T3 activas:" }),
        ul
      ]));
    }
    if (Array.isArray(d.ensayosSugeridos) && d.ensayosSugeridos.length > 0) {
      const ul = el("ul", { className: "suelos-bullets" });
      d.ensayosSugeridos.forEach((m) => ul.appendChild(el("li", { text: m })));
      extraBox.appendChild(el("div", { className: "geo-card-surface suelos-subcard", style: { marginTop: "8px" } }, [
        el("strong", { text: "Ensayos de expansividad sugeridos:" }),
        ul
      ]));
    }

    renderPresionesTable(d.presionesAdmisibles);

    if (typeof onTerrainGroupUpdated === "function") {
      onTerrainGroupUpdated(d.grupoTerreno);
    }

    if (emitContext) {
      const motivos = [];
      if (chkSales.checked) motivos.push("Presencia de sales solubles");
      if (chkAcida.checked) motivos.push("Tendencia ácida");
      if (d.phSolucionSaturada !== null && d.phSolucionSaturada <= 8.5) {
        motivos.push(`pH en solución saturada = ${d.phSolucionSaturada} (<= 8.5)`);
      }
      publishSoilContext({
        agresivo: d.suelo_salino_o_agresivo,
        grupoTerreno: d.grupoTerreno,
        motivo: motivos.join(" · ") || (d.suelo_salino_o_agresivo ? "Suelo salino o agresivo" : "")
      });
    }
  }

  async function runBaseCte(emitContext = true, enableSave = true) {
    const payload = collectPayload();
    renderStatusBox(statusBox, { loading: true });
    const res = await calcularBaseCte(payload);
    if (!res.ok) {
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      clearNode(kpiBox);
      clearNode(extraBox);
      return;
    }

    if (enableSave) {
      lastSnapshot = { inputs: payload, resultados: res.data, warnings: res.warnings };
      saveBar.enable();
    }
    displayBaseCteResult(res.data, res.warnings, emitContext);
  }

  const btnExT1 = el("button", {
    type: "button",
    id: "btnLoadEjemploBaseCteT1",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo del ensayo (T1)",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      applyBaseCteForm(bundle.data.ejemplos.baseCte.favorableT1);
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { successMsg: "Ejemplo T1 favorable cargado desde el servidor." });
    }
  });

  const btnExT3 = el("button", {
    type: "button",
    id: "btnLoadEjemploBaseCteT3",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo T3 (Expansivo + Salino)",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      applyBaseCteForm(bundle.data.ejemplos.baseCte.desfavorableT3ExpansivoSalino);
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { successMsg: "Ejemplo T3 expansivo y salino cargado desde el servidor." });
    }
  });

  const { section: panelCte, body: bodyCte } = createPanelShell(
    "🧭",
    "Módulo 0: Clasificación Base de Terreno (T1 / T2 / T3 — CTE DB-SE-C)",
    "Determina el grupo de terreno para el reconocimiento y detecta agresividad química vinculada a Hormigón.",
    [btnExT1, btnExT3]
  );

  const formGrid = el("div", { className: "suelos-form-grid" }, [
    makeField("Variabilidad litológica:", selVar, "suelosCteVariabilidad"),
    makeField("Práctica de cimentación en la zona:", selCim, "suelosCteCimentacion"),
    makeField("Espesor relleno antrópico (m):", inRelleno, "suelosCteRellenoM"),
    makeField("Pendiente del terreno (°):", inPendiente, "suelosCtePendiente"),
    makeField("pH en solución saturada:", inPh, "suelosCtePh")
  ]);

  const aggrGroup = el("div", { className: "geo-card-surface", style: { padding: "10px 12px", marginBottom: "12px" } }, [
    el("strong", { text: "Agresividad química y salinidad (vinculada a Dosificación de Hormigón):", style: { fontSize: "0.8rem", display: "block", marginBottom: "6px" } }),
    el("div", { className: "suelos-check-grid" }, [
      el("label", { className: "suelos-check-item", for: "suelosCteSales" }, [chkSales, el("span", { text: "Presencia de sales solubles" })]),
      el("label", { className: "suelos-check-item", for: "suelosCteAcida" }, [chkAcida, el("span", { text: "Tendencia ácida / agresiva" })])
    ])
  ]);

  const t3Group = el("div", { className: "geo-card-surface", style: { padding: "10px 12px", marginBottom: "12px" } }, [
    el("strong", { text: "Condicionantes automáticos de Grupo T3 (Desfavorable):", style: { fontSize: "0.8rem", display: "block", marginBottom: "6px" } }),
    el(
      "div",
      { className: "suelos-check-grid" },
      CONDICIONES_T3_DEF.map((c) =>
        el("label", { className: "suelos-check-item", for: `suelosCte_${c.key}` }, [
          t3Checkboxes[c.key],
          el("span", { text: c.label })
        ])
      )
    )
  ]);

  const btnCalc = el("button", {
    type: "button",
    id: "btnCalcSuelosBaseCte",
    className: "btn btn-primary",
    text: "🧭 Clasificar Terreno y Consultar Presiones",
    onClick: () => runBaseCte(true, true)
  });

  function loadSavedBaseCteRecord(record) {
    if (!record) return;
    saveBar.setMetadata(record);
    applyBaseCteForm(record.inputs || {});
    if (record.resultados) {
      lastSnapshot = { inputs: record.inputs || {}, resultados: record.resultados, warnings: record.warnings || [] };
      saveBar.enable();
      displayBaseCteResult(record.resultados, record.warnings || [], true);
      renderStatusBox(statusBox, {
        warnings: record.warnings || [],
        successMsg: `Ensayo guardado ${record.id} (${record.proyecto} / ${record.muestra}) cargado desde el historial.`
      });
    }
  }

  function populateSavedBaseCteOptions(records = []) {
    const prevValue = selSavedBaseCte.value;
    savedBaseCteMap = new Map();
    clearNode(selSavedBaseCte);
    selSavedBaseCte.appendChild(
      el("option", {
        value: "",
        text: records.length > 0
          ? `— Seleccionar ensayo guardado (${records.length} disponibles) —`
          : "— Sin ensayos CTE guardados en historial —"
      })
    );
    for (const rec of records) {
      const key = String(rec.cloud_id || rec.id);
      savedBaseCteMap.set(key, rec);
      const grupo = rec.resultados?.grupoTerreno || "CTE";
      const fecha = String(rec.fecha || "").slice(0, 10);
      selSavedBaseCte.appendChild(
        el("option", {
          value: key,
          text: `${rec.id} · ${rec.proyecto} / ${rec.muestra} (${grupo}${fecha ? ` · ${fecha}` : ""})`
        })
      );
    }
    if (prevValue && savedBaseCteMap.has(prevValue)) {
      selSavedBaseCte.value = prevValue;
    }
    btnLoadSavedBaseCte.disabled = !selSavedBaseCte.value || !savedBaseCteMap.has(selSavedBaseCte.value);
  }

  async function refreshSavedBaseCteOptions() {
    populateSavedBaseCteOptions(getUnifiedGeotechRecords({ tipo: "base_cte" }));
    try {
      const res = await fetchUnifiedGeotechRecordsAsync({ tipo: "base_cte" });
      if (Array.isArray(res?.records)) {
        populateSavedBaseCteOptions(res.records);
      }
    } catch {
      // mantener lista local ya poblada
    }
  }

  selSavedBaseCte.addEventListener("change", () => {
    const rec = savedBaseCteMap.get(selSavedBaseCte.value);
    btnLoadSavedBaseCte.disabled = !rec;
    if (rec) loadSavedBaseCteRecord(rec);
  });

  btnLoadSavedBaseCte.addEventListener("click", () => {
    const rec = savedBaseCteMap.get(selSavedBaseCte.value);
    if (rec) loadSavedBaseCteRecord(rec);
  });

  if (typeof window !== "undefined") {
    window.addEventListener(SUELOS_HISTORY_EVENT, () => {
      refreshSavedBaseCteOptions();
    });
  }
  subscribeSuelosAuthChanges(() => {
    refreshSavedBaseCteOptions();
  });

  const savedLoaderBar = el("div", { className: "suelos-saved-loader" }, [
    el("div", { className: "form-group suelos-saved-loader-field", style: { marginBottom: 0 } }, [
      el("label", {
        for: "selectSuelosBaseCteSaved",
        text: "Cargar ensayo guardado (Historial):",
        style: { fontSize: "0.75rem", fontWeight: "700" }
      }),
      selSavedBaseCte
    ]),
    btnLoadSavedBaseCte
  ]);

  bodyCte.append(
    savedLoaderBar,
    formGrid,
    aggrGroup,
    t3Group,
    el("div", { style: { marginBottom: "12px" } }, [btnCalc]),
    statusBox,
    kpiBox,
    extraBox,
    saveBar.node
  );

  selCatPresion.addEventListener("change", () => runBaseCte(false, false));
  const { section: panelPres, body: bodyPres } = createPanelShell(
    "🏛️",
    "Módulo 0B: Presiones Admisibles Orientativas (Pre-dimensionado)",
    "1 MPa = 1 N/mm² ≈ 10 kg/cm² = 1000 kN/m²",
    [selCatPresion]
  );
  bodyPres.append(pressAvisoBox, pressTableWrap);

  grid.append(panelCte, panelPres);
  container.appendChild(grid);

  refreshSavedBaseCteOptions();
  runBaseCte(false, false);

  return {
    loadFromRecord: (record) => {
      if (!record) return;
      saveBar.setMetadata(record);
      applyBaseCteForm(record.inputs || {});
      if (record.resultados) {
        lastSnapshot = { inputs: record.inputs || {}, resultados: record.resultados, warnings: record.warnings || [] };
        saveBar.enable();
        displayBaseCteResult(record.resultados, record.warnings || [], false);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 1: PROPIEDADES FÍSICAS Y MODELO TRIFÁSICO
// ---------------------------------------------------------------------------
export function mountFisicasPanel(container, { getEjemplos }) {
  if (!container) return { loadFromRecord: () => {} };
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusBox = el("div");
  const kpiBox = el("div");
  const phaseBarWrap = el("div");

  let lastData = null;
  let lastSnapshot = null;

  const selGeom = el("select", { id: "suelosFisGeom", className: "form-select" }, [
    el("option", { value: "cilindro", text: "Probeta cilíndrica (D y h)" }),
    el("option", { value: "directo", text: "Volumen total directo Vt (cm³)" })
  ]);
  const selUnit = el("select", { id: "suelosFisUnit", className: "form-select" }, [
    el("option", { value: "g_cm3", text: "Mostrar densidades en g/cm³" }),
    el("option", { value: "kg_m3", text: "Mostrar densidades en kg/m³" }),
    el("option", { value: "kn_m3", text: "Mostrar peso esp. en kN/m³" })
  ]);

  const inD = createDecimalInput({ id: "suelosFisD", className: "form-input", step: "0.1", min: "0", placeholder: "ej. 5,0 · > 0" });
  const inH = createDecimalInput({ id: "suelosFisH", className: "form-input", step: "0.1", min: "0", placeholder: "ej. 10,0 · > 0" });
  const inVt = createDecimalInput({ id: "suelosFisVt", className: "form-input", step: "0.01", min: "0", placeholder: "—", disabled: true });
  const inPs = createDecimalInput({ id: "suelosFisPs", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 365,75 · > 0" });
  const inGammaS = createDecimalInput({ id: "suelosFisGammaS", className: "form-input", step: "0.01", min: "0", value: "2.70", placeholder: "ej. 2,70 · 1,0–4,5" });
  const inPt = createDecimalInput({ id: "suelosFisPt", className: "form-input", step: "0.01", min: "0", placeholder: "Opcional (ej. 420,5)" });
  const inW = createDecimalInput({ id: "suelosFisW", className: "form-input", step: "0.1", min: "0", placeholder: "Opcional (ej. 15,0 · 0–500%)" });

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "fisicas",
    statusBox,
    getSnapshot: () => lastSnapshot
  });

  function syncGeomFields() {
    const isCil = selGeom.value === "cilindro";
    inD.disabled = !isCil;
    inH.disabled = !isCil;
    inVt.disabled = isCil;
    inD.placeholder = isCil ? "ej. 5,0 · > 0" : "—";
    inH.placeholder = isCil ? "ej. 10,0 · > 0" : "—";
    inVt.placeholder = isCil ? "—" : "ej. 196,35 · > 0";
  }
  selGeom.addEventListener("change", syncGeomFields);

  function renderFisicasResult(d) {
    if (!d) return;
    const u = selUnit.value;
    const gd = displayDensity(d.gammaDGcm3, u);
    const gs = displayDensity(d.gammaSGcm3, u);
    const gn = displayDensity(d.gammaNatGcm3, u);
    const gsum = displayDensity(d.gammaSumGcm3, u);

    renderKpiGrid(kpiBox, [
      { label: "Volumen Total (Vt)", value: formatNum(d.vtCm3, 2), unit: "cm³" },
      { label: "Volumen Sólidos (Vs)", value: formatNum(d.vsCm3, 2), unit: "cm³", tone: "ok" },
      { label: "Volumen Poros (Vp)", value: formatNum(d.vpCm3, 2), unit: "cm³" },
      { label: "Porosidad (n)", value: formatNum(d.nPct, 2), unit: "%", tone: "accent" },
      { label: "Índice de Poros (e)", value: formatNum(d.eDecimal, 4), unit: `(${formatNum(d.ePct, 2)}%)`, tone: "accent" },
      { label: "Densidad Seca (γd)", value: gd.value, unit: gd.unit },
      { label: "Densidad Real (γs)", value: gs.value, unit: gs.unit },
      { label: "Densidad Natural (γnat)", value: gn.value, unit: gn.unit },
      { label: "Peso Específico Sum. (γsum)", value: gsum.value, unit: gsum.unit },
      { label: "Humedad (w)", value: formatNum(d.wPct, 2), unit: "%" },
      { label: "Grado Saturación (Sr)", value: formatNum(d.srPct, 2), unit: "%", tone: "ok" },
      { label: "Agua / Aire (Vw / Vg)", value: `${formatNum(d.vwCm3, 2)} / ${formatNum(d.vgCm3, 2)}`, unit: "cm³" }
    ]);

    clearNode(phaseBarWrap);
    if (d.vtCm3 > 0) {
      const pctS = (d.vsCm3 / d.vtCm3) * 100;
      const pctW = (d.vwCm3 / d.vtCm3) * 100;
      const pctG = Math.max(0, 100 - pctS - pctW);

      phaseBarWrap.appendChild(
        el("div", { className: "geo-card-surface", style: { padding: "12px", marginTop: "12px" } }, [
          el("div", { style: { fontSize: "0.78rem", fontWeight: "700", marginBottom: "8px" }, text: "Diagrama Volumétrico Trifásico (% del Volumen Total Vt)" }),
          el("div", { className: "suelos-phase-bar" }, [
            el("div", { className: "suelos-phase-solid", style: { width: `${pctS.toFixed(1)}%` }, title: `Sólidos Vs: ${pctS.toFixed(1)}%` }, [
              el("span", { text: `Sólidos ${pctS.toFixed(1)}%` })
            ]),
            pctW > 0.5
              ? el("div", { className: "suelos-phase-water", style: { width: `${pctW.toFixed(1)}%` }, title: `Agua Vw: ${pctW.toFixed(1)}%` }, [
                  el("span", { text: `Agua ${pctW.toFixed(1)}%` })
                ])
              : null,
            pctG > 0.5
              ? el("div", { className: "suelos-phase-air", style: { width: `${pctG.toFixed(1)}%` }, title: `Aire Vg: ${pctG.toFixed(1)}%` }, [
                  el("span", { text: `Aire ${pctG.toFixed(1)}%` })
                ])
              : null
          ])
        ])
      );
    }
  }

  selUnit.addEventListener("change", () => {
    if (lastData) renderFisicasResult(lastData);
  });

  async function runFisicas() {
    const payload = {};
    if (selGeom.value === "cilindro") {
      const d = parseOptionalNumber(inD.value);
      const h = parseOptionalNumber(inH.value);
      if (d !== undefined) payload.diametroCm = d;
      if (h !== undefined) payload.alturaCm = h;
    } else {
      const vt = parseOptionalNumber(inVt.value);
      if (vt !== undefined) payload.vtCm3 = vt;
    }
    const ps = parseOptionalNumber(inPs.value);
    const gs = parseOptionalNumber(inGammaS.value);
    const pt = parseOptionalNumber(inPt.value);
    const w = parseOptionalNumber(inW.value);
    if (ps !== undefined) payload.psG = ps;
    if (gs !== undefined) payload.gammaSGcm3 = gs;
    if (pt !== undefined) payload.ptG = pt;
    if (w !== undefined) payload.humedadPct = w;

    renderStatusBox(statusBox, { loading: true });
    const res = await calcularFisicas(payload);
    if (!res.ok) {
      lastData = null;
      lastSnapshot = null;
      saveBar.disable();
      clearNode(kpiBox);
      clearNode(phaseBarWrap);
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      return;
    }
    lastData = res.data;
    lastSnapshot = { inputs: payload, resultados: res.data, warnings: res.warnings };
    saveBar.enable();
    renderStatusBox(statusBox, {
      warnings: res.warnings,
      successMsg: "Modelo trifásico calculado en servidor."
    });
    renderFisicasResult(lastData);
  }

  const btnEjemplo = el("button", {
    type: "button",
    id: "btnLoadEjemploFisicas",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo del ensayo",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      const ex = bundle.data.ejemplos.fisicas;
      selGeom.value = "cilindro";
      syncGeomFields();
      inD.value = String(ex.diametroCm);
      inH.value = String(ex.alturaCm);
      inVt.value = "";
      inPs.value = String(ex.psG);
      inGammaS.value = String(ex.gammaSGcm3);
      inPt.value = "";
      inW.value = "";
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { successMsg: "Ejemplo de propiedades físicas cargado desde el servidor (D=5 cm, h=10 cm, Ps=365.75 g, γs=2.7 g/cm³)." });
    }
  });

  const { section, body } = createPanelShell(
    "🧪",
    "Módulo 1: Propiedades Físicas y Modelo Trifásico (IRAM / ASTM D7263 / ISO 17892)",
    "Unidades internas en g y cm³; conversión explícita a kg/m³ o kN/m³ al renderizar.",
    [selUnit, btnEjemplo]
  );

  const inputsGrid = el("div", { className: "suelos-form-grid" }, [
    makeField("Geometría:", selGeom, "suelosFisGeom"),
    makeField("Diámetro D (cm):", inD, "suelosFisD"),
    makeField("Altura h (cm):", inH, "suelosFisH"),
    makeField("Volumen Total Vt (cm³):", inVt, "suelosFisVt"),
    makeField("Peso Seco Ps (g):", inPs, "suelosFisPs"),
    makeField("Densidad Partículas γs (g/cm³):", inGammaS, "suelosFisGammaS"),
    makeField("Peso Natural Pt (g, opc.):", inPt, "suelosFisPt"),
    makeField("Humedad w (%, opc. si no hay Pt):", inW, "suelosFisW")
  ]);

  const btnCalc = el("button", {
    type: "button",
    id: "btnCalcSuelosFisicas",
    className: "btn btn-primary",
    text: "🧪 Calcular Modelo Trifásico",
    onClick: runFisicas
  });

  body.append(inputsGrid, el("div", { style: { marginBottom: "12px" } }, [btnCalc]), statusBox, kpiBox, phaseBarWrap, saveBar.node);
  grid.appendChild(section);
  container.appendChild(grid);

  return {
    loadFromRecord: (record) => {
      if (!record) return;
      saveBar.setMetadata(record);
      const inp = record.inputs || {};
      if (inp.vtCm3 !== undefined && inp.diametroCm === undefined) {
        selGeom.value = "directo";
        inVt.value = String(inp.vtCm3);
        inD.value = "";
        inH.value = "";
      } else {
        selGeom.value = "cilindro";
        inD.value = inp.diametroCm !== undefined ? String(inp.diametroCm) : "";
        inH.value = inp.alturaCm !== undefined ? String(inp.alturaCm) : "";
        inVt.value = "";
      }
      syncGeomFields();
      inPs.value = inp.psG !== undefined ? String(inp.psG) : "";
      inGammaS.value = inp.gammaSGcm3 !== undefined ? String(inp.gammaSGcm3) : "";
      inPt.value = inp.ptG !== undefined ? String(inp.ptG) : "";
      inW.value = inp.humedadPct !== undefined ? String(inp.humedadPct) : "";
      if (record.resultados) {
        lastData = record.resultados;
        lastSnapshot = { inputs: inp, resultados: record.resultados, warnings: record.warnings || [] };
        saveBar.enable();
        renderStatusBox(statusBox, { warnings: record.warnings || [], successMsg: `Registro ${record.id} cargado.` });
        renderFisicasResult(lastData);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 2: ATTERBERG, CASAGRANDE E ÍNDICE DE CONSISTENCIA
// ---------------------------------------------------------------------------
export function mountAtterbergPanel(container, { getEjemplos }) {
  if (!container) return { loadFromRecord: () => {} };
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusBox = el("div");
  const kpiBox = el("div");
  const flowCanvas = el("canvas", { id: "chartSuelosFlowCurve" });
  const casagrandeCanvas = el("canvas", { id: "chartSuelosCasagrande" });

  let lastSnapshot = null;

  let llRows = [
    { golpes: 37, humedadPct: 15 },
    { golpes: 28, humedadPct: 22 },
    { golpes: 19, humedadPct: 26 },
    { golpes: 13, humedadPct: 33 }
  ];
  let lpRows = [
    { pesoRecipiente: 10, pesoRecipienteHumedo: 15.8, pesoRecipienteSeco: 15.0 }
  ];

  const selMetodo = el("select", { id: "suelosAttMetodo", className: "form-select" }, [
    el("option", { value: "astm", text: "ASTM (regresión semi-log w vs log10(N))" }),
    el("option", { value: "une", text: "UNE (regresión doble-log log10(w) vs log10(N))" }),
    el("option", { value: "lineal", text: "Lineal directa (w vs N)" })
  ]);
  const selLpModo = el("select", { id: "suelosAttLpModo", className: "form-select" }, [
    el("option", { value: "directo", text: "Ingresar LP (%) directo" }),
    el("option", { value: "recipientes", text: "Calcular LP desde pesadas de recipientes" })
  ]);
  const inLpDirecto = createDecimalInput({ id: "suelosAttLpDirecto", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 5,42 · 0–500%" });
  const inWNat = createDecimalInput({ id: "suelosAttWNat", className: "form-input", step: "0.1", min: "0", placeholder: "Opcional para IC (ej. 20,5)" });

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "atterberg",
    statusBox,
    getSnapshot: () => lastSnapshot
  });

  const llTbody = el("tbody");
  const lpTbody = el("tbody");
  const lpRecWrap = el("div", { style: { display: "none", marginTop: "8px" } });

  function renderLlTable() {
    clearNode(llTbody);
    llRows.forEach((row, idx) => {
      const inG = createDecimalInput({
        integer: true,
        className: "table-input",
        value: row.golpes ?? "",
        min: "1",
        step: "1",
        placeholder: "1–1000",
        style: { width: "80px", textAlign: "center" },
        onInput: (e) => { row.golpes = parseOptionalNumber(e.target.value); }
      });
      const inH = createDecimalInput({
        className: "table-input",
        value: row.humedadPct ?? "",
        min: "0",
        step: "0.01",
        placeholder: "0–500%",
        style: { width: "90px", textAlign: "center" },
        onInput: (e) => { row.humedadPct = parseOptionalNumber(e.target.value); }
      });
      const btnDel = el("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "✖",
        onClick: () => {
          if (llRows.length <= 2) return;
          llRows.splice(idx, 1);
          renderLlTable();
        }
      });
      llTbody.appendChild(el("tr", {}, [
        el("td", { text: `#${idx + 1}` }),
        el("td", {}, [inG]),
        el("td", {}, [inH]),
        el("td", {}, [btnDel])
      ]));
    });
  }

  function renderLpTable() {
    clearNode(lpTbody);
    lpRows.forEach((row, idx) => {
      const mkNum = (field) => createDecimalInput({
        className: "table-input",
        value: row[field] ?? "",
        step: "0.01",
        style: { width: "75px", textAlign: "center" },
        onInput: (e) => { row[field] = parseOptionalNumber(e.target.value); }
      });
      const btnDel = el("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "✖",
        onClick: () => {
          if (lpRows.length <= 1) return;
          lpRows.splice(idx, 1);
          renderLpTable();
        }
      });
      lpTbody.appendChild(el("tr", {}, [
        el("td", { text: `#${idx + 1}` }),
        el("td", {}, [mkNum("pesoRecipiente")]),
        el("td", {}, [mkNum("pesoRecipienteHumedo")]),
        el("td", {}, [mkNum("pesoRecipienteSeco")]),
        el("td", {}, [btnDel])
      ]));
    });
  }

  function syncLpMode() {
    const isRec = selLpModo.value === "recipientes";
    lpRecWrap.style.display = isRec ? "block" : "none";
    inLpDirecto.disabled = isRec;
    inLpDirecto.placeholder = isRec ? "—" : "ej. 5,42 · 0–500%";
  }
  selLpModo.addEventListener("change", syncLpMode);

  function displayAtterbergResult(d, warnings = []) {
    renderStatusBox(statusBox, {
      warnings,
      successMsg: `Clasificación Carta de Casagrande: ${d.clasificacionCasagrande.simbolo} — ${d.clasificacionCasagrande.descripcion}`
    });

    const comp = d.detalleLL?.comparativa;
    const compSub = comp ? `ASTM ${formatNum(comp.astm, 2)}% | UNE ${formatNum(comp.une, 2)}% | Lineal ${formatNum(comp.lineal, 2)}%` : "";

    renderKpiGrid(kpiBox, [
      { label: "Límite Líquido (LL)", value: formatNum(d.llPct, 2), unit: "%", subtext: compSub },
      { label: "Límite Plástico (LP)", value: formatNum(d.lpPct, 2), unit: "%" },
      { label: "Índice Plasticidad (IP)", value: formatNum(d.ipPct, 2), unit: "%", subtext: d.descripcionPlasticidad, tone: "accent" },
      { label: "Carta Casagrande", value: d.clasificacionCasagrande.simbolo, subtext: d.clasificacionCasagrande.descripcion, tone: "ok" },
      {
        label: "Índice Consistencia (IC)",
        value: d.consistencia?.ic !== null && d.consistencia?.ic !== undefined ? formatNum(d.consistencia.ic, 3) : "—",
        subtext: d.consistencia ? `${d.consistencia.estado} (${d.consistencia.resistenciaRef})` : "Informe w_nat para IC"
      }
    ]);

    if (d.detalleLL) renderAtterbergFlowChart(flowCanvas, d.detalleLL);
    renderCasagrandeChart(casagrandeCanvas, d);
  }

  async function runAtterberg() {
    const puntosLL = llRows
      .filter((r) => r.golpes !== undefined && r.humedadPct !== undefined)
      .map((r) => ({ golpes: r.golpes, humedadPct: r.humedadPct }));

    const payload = {
      metodoLL: selMetodo.value,
      puntosLL
    };

    if (selLpModo.value === "recipientes") {
      payload.determinacionesLP = lpRows.map((r) => ({
        pesoRecipiente: r.pesoRecipiente,
        pesoRecipienteHumedo: r.pesoRecipienteHumedo,
        pesoRecipienteSeco: r.pesoRecipienteSeco
      }));
    } else {
      const lpVal = parseOptionalNumber(inLpDirecto.value);
      if (lpVal !== undefined) payload.lpPct = lpVal;
    }

    const wNat = parseOptionalNumber(inWNat.value);
    if (wNat !== undefined) payload.humedadNaturalPct = wNat;

    renderStatusBox(statusBox, { loading: true });
    const res = await calcularAtterberg(payload);
    if (!res.ok) {
      lastSnapshot = null;
      saveBar.disable();
      clearNode(kpiBox);
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      return;
    }

    lastSnapshot = { inputs: payload, resultados: res.data, warnings: res.warnings };
    saveBar.enable();
    displayAtterbergResult(res.data, res.warnings);
  }

  function loadEjemplo(ex, label) {
    selMetodo.value = ex.metodoLL || "astm";
    llRows = (ex.puntosLL || []).map((p) => ({ golpes: p.golpes, humedadPct: p.humedadPct }));
    renderLlTable();
    selLpModo.value = "directo";
    syncLpMode();
    inLpDirecto.value = ex.lpPct !== undefined ? String(ex.lpPct) : "";
    inWNat.value = ex.humedadNaturalPct !== undefined ? String(ex.humedadNaturalPct) : "";
    lastSnapshot = null;
    saveBar.disable();
    renderStatusBox(statusBox, { successMsg: `${label} cargado desde el servidor.` });
  }

  const btnL4 = el("button", {
    type: "button",
    id: "btnLoadEjemploAtterbergL4",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo (ASTM multipunto)",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      loadEjemplo(bundle.data.ejemplos.atterbergAstm, "Ejemplo Atterberg (ASTM multipunto)");
    }
  });
  const btnL5 = el("button", {
    type: "button",
    id: "btnLoadEjemploAtterbergL5",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo (lineal 2 puntos)",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      loadEjemplo(bundle.data.ejemplos.atterbergLineal, "Ejemplo Atterberg (lineal 2 puntos)");
    }
  });

  const { section, body } = createPanelShell(
    "💧",
    "Módulo 2: Límites de Atterberg, Casagrande e Índice de Consistencia (ASTM D4318 / IRAM 10501 / ISO 17892-12)",
    "Aplica a suelos cohesivos / grano fino. Curva de fluidez (N=25) y Carta de Plasticidad.",
    [btnL4, btnL5]
  );

  renderLlTable();
  renderLpTable();

  const llTable = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "Punto" }), el("th", { text: "Golpes (N)" }), el("th", { text: "Humedad (%)" }), el("th", { text: "Acción" })])]),
    llTbody
  ]);
  const lpTable = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "Rec." }), el("th", { text: "Tara (g)" }), el("th", { text: "Húm.+Tara" }), el("th", { text: "Sec.+Tara" }), el("th", { text: "Acción" })])]),
    lpTbody
  ]);
  lpRecWrap.append(
    el("div", { className: "table-responsive" }, [lpTable]),
    el("button", {
      type: "button",
      className: "btn btn-secondary btn-xs",
      text: "➕ Agregar recipiente LP",
      onClick: () => {
        lpRows.push({ pesoRecipiente: 10, pesoRecipienteHumedo: 16, pesoRecipienteSeco: 15 });
        renderLpTable();
      }
    })
  );

  const controlsTop = el("div", { className: "suelos-form-grid" }, [
    makeField("Método ajuste LL (N=25):", selMetodo, "suelosAttMetodo"),
    makeField("Modo de ingreso LP:", selLpModo, "suelosAttLpModo"),
    makeField("Límite Plástico LP (%):", inLpDirecto, "suelosAttLpDirecto"),
    makeField("Humedad Natural w_nat (%, opc.):", inWNat, "suelosAttWNat")
  ]);

  const btnAddLl = el("button", {
    type: "button",
    className: "btn btn-secondary btn-xs",
    text: "➕ Agregar punto LL",
    onClick: () => {
      llRows.push({ golpes: 25, humedadPct: 24 });
      renderLlTable();
    }
  });
  const btnCalc = el("button", {
    type: "button",
    id: "btnCalcSuelosAtterberg",
    className: "btn btn-primary",
    text: "💧 Evaluar Atterberg y Casagrande",
    onClick: runAtterberg
  });

  const chartsGrid = el("div", { className: "geo-grid-2 suelos-charts-grid" }, [
    el("div", { className: "geo-card-surface suelos-chart-card" }, [
      el("h4", { text: "Curva de Fluidez (Límite Líquido en N = 25)" }),
      el("div", { className: "suelos-chart-box" }, [flowCanvas])
    ]),
    el("div", { className: "geo-card-surface suelos-chart-card" }, [
      el("h4", { text: "Carta de Plasticidad de Casagrande (Línea A / LL = 50)" }),
      el("div", { className: "suelos-chart-box" }, [casagrandeCanvas])
    ])
  ]);

  body.append(
    controlsTop,
    el("div", { className: "geo-card-surface", style: { padding: "12px", marginBottom: "12px" } }, [
      el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" } }, [
        el("strong", { text: "Determinaciones de Cuchara de Casagrande (LL)", style: { fontSize: "0.82rem" } }),
        btnAddLl
      ]),
      el("div", { className: "table-responsive" }, [llTable]),
      lpRecWrap
    ]),
    el("div", { style: { marginBottom: "12px" } }, [btnCalc]),
    statusBox,
    kpiBox,
    chartsGrid,
    saveBar.node
  );

  grid.appendChild(section);
  container.appendChild(grid);

  return {
    loadFromRecord: (record) => {
      if (!record) return;
      saveBar.setMetadata(record);
      const inp = record.inputs || {};
      selMetodo.value = inp.metodoLL || "astm";
      if (Array.isArray(inp.puntosLL) && inp.puntosLL.length >= 2) {
        llRows = inp.puntosLL.map((p) => ({ golpes: p.golpes, humedadPct: p.humedadPct }));
        renderLlTable();
      }
      if (Array.isArray(inp.determinacionesLP) && inp.determinacionesLP.length > 0) {
        selLpModo.value = "recipientes";
        lpRows = inp.determinacionesLP.map((d) => ({ ...d }));
        renderLpTable();
      } else {
        selLpModo.value = "directo";
        inLpDirecto.value = inp.lpPct !== undefined ? String(inp.lpPct) : "";
      }
      syncLpMode();
      inWNat.value = inp.humedadNaturalPct !== undefined ? String(inp.humedadNaturalPct) : "";
      if (record.resultados) {
        lastSnapshot = { inputs: inp, resultados: record.resultados, warnings: record.warnings || [] };
        saveBar.enable();
        displayAtterbergResult(record.resultados, record.warnings || []);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 3: GRANULOMETRÍA SUCS / AASHTO / UNE-EN ISO 14688
// ---------------------------------------------------------------------------
export function mountGranulometriaPanel(container, { getEjemplos, onNavigateAtterberg }) {
  if (!container) return { loadFromRecord: () => {} };
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusBox = el("div");
  const kpiBox = el("div");
  const fineAlertWrap = el("div");
  const granCanvas = el("canvas", { id: "chartSuelosGranulometria" });

  let lastSnapshot = null;

  const getActiveSuelosStd = () => window.HormigonProjectConfig?.getTabStandard?.("suelos") || "AR";
  const getGranTitle = (stdCode) => {
    if (stdCode === "ES") {
      return "Módulo 3: Granulometría de Suelos y Clasificación (UNE-EN ISO 14688)";
    }
    if (stdCode === "US") {
      return "Módulo 3: Granulometría de Suelos y Clasificación (USCS / ASTM D2487 / AASHTO)";
    }
    return "Módulo 3: Granulometría de Suelos y Clasificación (SUCS / AASHTO / IRAM 10507)";
  };
  const getGranExampleBtnLabel = (stdCode) => {
    if (stdCode === "ES") return "Cargar ejemplo por tamices (UNE-EN)";
    if (stdCode === "US") return "Cargar ejemplo por tamices (ASTM)";
    return "Cargar ejemplo por tamices (IRAM / ASTM)";
  };

  const formatApertureComma = (ab) => {
    const n = Number(ab);
    if (!Number.isFinite(n)) return "—";
    if (Number.isInteger(n)) return `${n},0`;
    return String(n).replace(".", ",");
  };
  const formatTamizComma = (label, ab) => {
    const raw = String(label || "").trim();
    if (raw) return raw.replace(/(\d)\.(\d)/g, "$1,$2");
    return `${formatApertureComma(ab)} mm`;
  };

  let sieveRows = [
    { tamiz: '19,0 mm (3/4")', aberturaMm: 19.0, pasantePct: 100, isRemovable: false, normFamily: "ASTM" },
    { tamiz: "12,5 mm", aberturaMm: 12.5, pasantePct: 75, isRemovable: false, normFamily: null },
    { tamiz: "4,75 mm (Nº 4)", aberturaMm: 4.75, pasantePct: 58, isRemovable: false, normFamily: "ASTM" },
    { tamiz: "2,36 mm (Nº 8)", aberturaMm: 2.36, pasantePct: 44, isRemovable: false, normFamily: "ASTM" },
    { tamiz: "0,425 mm (Nº 40)", aberturaMm: 0.425, pasantePct: 18, isRemovable: false, normFamily: "ASTM" },
    { tamiz: "0,075 mm (Nº 200)", aberturaMm: 0.075, pasantePct: 4, isRemovable: false, normFamily: "ASTM" },
    { tamiz: "2,0 mm (UNE)", aberturaMm: 2.0, pasantePct: null, isRemovable: false, normFamily: "UNE" },
    { tamiz: "0,063 mm (UNE)", aberturaMm: 0.063, pasantePct: null, isRemovable: false, normFamily: "UNE" }
  ];

  const sortSievesDescending = () => {
    const activeFam = getSieveFamily(getActiveSuelosStd());
    sieveRows.sort((a, b) => {
      const diff = (Number(b.aberturaMm) || 0) - (Number(a.aberturaMm) || 0);
      if (Math.abs(diff) > 1e-6) return diff;
      const aComp = isSoilSieveCompatible(a.aberturaMm, activeFam, a.normFamily) ? 0 : 1;
      const bComp = isSoilSieveCompatible(b.aberturaMm, activeFam, b.normFamily) ? 0 : 1;
      return aComp - bComp;
    });
  };

  const selNorma = el("select", { id: "suelosGranNorma", className: "form-select" }, [
    el("option", { value: "ASTM", text: "ASTM / USCS (corte Nº 4 = 4,75 mm | Nº 200 = 0,075 mm)" }),
    el("option", { value: "UNE", text: "UNE / CTE (corte 2,0 mm | 0,08 mm)" })
  ]);
  const selModo = el("select", { id: "suelosGranModo", className: "form-select" }, [
    el("option", { value: "pasante", text: "Tamices con % Pasante directo" }),
    el("option", { value: "retenido", text: "Tamices con Peso Retenido (g)" }),
    el("option", { value: "parametros", text: "Parámetros directos (D10/D30/D60 y % fracciones)" })
  ]);

  const inMasaTotal = createDecimalInput({ id: "suelosGranMasa", className: "form-input", step: "0.1", min: "0", placeholder: "Auto (suma + fondo)" });
  const inFondo = createDecimalInput({ id: "suelosGranFondo", className: "form-input", step: "0.1", min: "0", value: "0" });

  const inD10 = createDecimalInput({ id: "suelosGranD10", className: "form-input", step: "0.001", min: "0", placeholder: "ej. 0,16 · > 0" });
  const inD30 = createDecimalInput({ id: "suelosGranD30", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 1,25 · > 0" });
  const inD60 = createDecimalInput({ id: "suelosGranD60", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 6,30 · > 0" });
  const inGrava = createDecimalInput({ id: "suelosGranGravaPct", className: "form-input", step: "0.1", min: "0", max: "100", placeholder: "ej. 54,0 · 0–100%" });
  const inArena = createDecimalInput({ id: "suelosGranArenaPct", className: "form-input", step: "0.1", min: "0", max: "100", placeholder: "ej. 44,0 · 0–100%" });
  const inFinos = createDecimalInput({ id: "suelosGranFinosPct", className: "form-input", step: "0.1", min: "0", max: "100", placeholder: "ej. 2,0 · 0–100%" });

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "granulometria",
    statusBox,
    getSnapshot: () => lastSnapshot
  });

  const tbody = el("tbody");
  const tamicesBox = el("div", { className: "geo-card-surface", style: { padding: "12px", marginBottom: "12px" } });
  const paramsBox = el("div", { className: "geo-card-surface suelos-form-grid", style: { padding: "12px", marginBottom: "12px", display: "none" } }, [
    makeField("D10 (mm):", inD10, "suelosGranD10"),
    makeField("D30 (mm):", inD30, "suelosGranD30"),
    makeField("D60 (mm):", inD60, "suelosGranD60"),
    makeField("% Grava total:", inGrava, "suelosGranGravaPct"),
    makeField("% Arena total:", inArena, "suelosGranArenaPct"),
    makeField("% Finos:", inFinos, "suelosGranFinosPct")
  ]);

  const selAddSieve = el("select", {
    id: "suelosGranAddSieveSelect",
    className: "form-select suelos-add-sieve-select",
    "aria-label": "Seleccionar tamiz oficial para agregar",
    "data-workspace-ignore": "1"
  });
  const btnAddSieve = el("button", {
    type: "button",
    id: "btnAddOfficialSoilSieve",
    className: "btn btn-secondary btn-xs",
    text: "➕ Agregar tamiz"
  });

  function refreshAddSieveOptions() {
    clearNode(selAddSieve);
    const available = getAvailableOfficialSoilSieves(getActiveSuelosStd(), sieveRows);
    if (available.length === 0) {
      selAddSieve.appendChild(el("option", { value: "", text: "Todos los tamices oficiales agregados" }));
      selAddSieve.disabled = true;
      btnAddSieve.disabled = true;
      return;
    }
    available.forEach((item) => {
      selAddSieve.appendChild(
        el("option", {
          value: `${item.normFamily}:${item.aberturaMm}`,
          text: item.tamiz
        })
      );
    });
    selAddSieve.disabled = false;
    btnAddSieve.disabled = false;
  }

  btnAddSieve.addEventListener("click", () => {
    const val = selAddSieve.value;
    if (!val) return;
    const available = getAvailableOfficialSoilSieves(getActiveSuelosStd(), sieveRows);
    const picked = available.find((item) => `${item.normFamily}:${item.aberturaMm}` === val);
    if (!picked) return;
    sieveRows.push({
      tamiz: picked.tamiz,
      aberturaMm: picked.aberturaMm,
      pasantePct: null,
      retenidoG: null,
      isRemovable: true,
      normFamily: picked.normFamily
    });
    renderSieveTable();
  });

  function renderSieveTable() {
    sortSievesDescending();
    clearNode(tbody);
    const isRet = selModo.value === "retenido";
    const activeStd = getActiveSuelosStd();
    sieveRows.forEach((row, idx) => {
      const compatible = isSoilSieveCompatible(row.aberturaMm, activeStd, row.normFamily);
      const valRaw = isRet ? row.retenidoG : row.pasantePct;
      const isEmpty = valRaw === null || valRaw === undefined || valRaw === "";
      const isMissingReq = Boolean(compatible && row.isMissingRequired && isEmpty);
      const lockBadgeText = activeStd === "ES" ? "Solo AR/US (ASTM)" : "Solo ES (UNE-EN)";
      const isRemovable = Boolean(row.isRemovable ?? row.isCustom);

      const nameCellChildren = [
        el("span", {
          text: formatTamizComma(row.tamiz, row.aberturaMm),
          style: { fontWeight: "600" }
        })
      ];

      const abCellChild = el("span", {
        text: formatApertureComma(row.aberturaMm),
        style: { fontVariantNumeric: "tabular-nums" }
      });

      const inVal = createDecimalInput({
        className: `table-input${isMissingReq ? " norm-missing-field" : ""}`,
        value: isRet ? (row.retenidoG ?? "") : (row.pasantePct ?? ""),
        step: "0.01",
        min: "0",
        disabled: false,
        placeholder: isRet ? "ej. 120,5" : "0–100%",
        title: !compatible
          ? lockBadgeText
          : (isMissingReq ? "Dato requerido para la norma activa — no existe en la norma anterior" : ""),
        style: { width: "100%", maxWidth: "110px", textAlign: "center", margin: "0 auto", display: "block" },
        onInput: (e) => {
          const v = parseOptionalNumber(e.target.value);
          if (isRet) row.retenidoG = v;
          else row.pasantePct = v;
          if (v !== null) {
            row.isMissingRequired = false;
            inVal.classList.remove("norm-missing-field");
          }
        }
      });

      const actionCellChild = isRemovable
        ? el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs",
            text: "✖",
            onClick: () => {
              if (sieveRows.length <= 2) return;
              sieveRows.splice(idx, 1);
              renderSieveTable();
            }
          })
        : el("span", { className: "text-muted", text: "—" });

      tbody.appendChild(
        el(
          "tr",
          {
            style: compatible ? {} : { display: "none" },
            "data-norm-hidden": compatible ? "0" : "1",
            "data-abertura-mm": String(row.aberturaMm ?? ""),
            "data-norm-family": row.normFamily || "SHARED",
            "data-standard-row": isRemovable ? "0" : "1"
          },
          [
            el("td", {}, nameCellChildren),
            el("td", {}, [abCellChild]),
            el("td", {}, [inVal]),
            el("td", {}, [actionCellChild])
          ]
        )
      );
    });
    refreshAddSieveOptions();
  }

  const thValLabel = el("th", { text: "% Pasante" });
  const retenidoExtras = el("div", { className: "suelos-form-grid", style: { display: "none", marginBottom: "8px" } }, [
    makeField("Masa Total Seca (g, opc.):", inMasaTotal, "suelosGranMasa"),
    makeField("Fondo / Cazoleta (g):", inFondo, "suelosGranFondo")
  ]);

  function syncModoUI() {
    const m = selModo.value;
    tamicesBox.style.display = m === "parametros" ? "none" : "block";
    paramsBox.style.display = m === "parametros" ? "grid" : "none";
    retenidoExtras.style.display = m === "retenido" ? "grid" : "none";
    thValLabel.textContent = m === "retenido" ? "Retenido (g)" : "% Pasante";
    renderSieveTable();
  }
  selModo.addEventListener("change", syncModoUI);

  function displayGranResult(d, warnings = []) {
    clearNode(fineAlertWrap);
    renderStatusBox(statusBox, {
      warnings,
      successMsg: `Clasificación ${d.normaNombre}: ${d.simbolo} — ${d.descripcion}`
    });

    renderKpiGrid(kpiBox, [
      { label: "Símbolo USCS / Gradación", value: d.simbolo, subtext: d.descripcion, tone: d.esSueloFino ? "warn" : "ok" },
      { label: "% Grava / % Arena / % Finos", value: `${formatNum(d.gravaTotalPct, 1)} / ${formatNum(d.arenaTotalPct, 1)} / ${formatNum(d.finosPct, 1)}`, unit: "%" },
      { label: "Sobre Frac. Gruesa (G / S)", value: `${formatNum(d.gravaFraccionGruesaPct, 1)} / ${formatNum(d.arenaFraccionGruesaPct, 1)}`, unit: "%" },
      { label: "D10 (mm)", value: d.d10Mm !== null ? formatNum(d.d10Mm, 3) : "Fuera de rango", tone: "accent" },
      { label: "D30 (mm)", value: d.d30Mm !== null ? formatNum(d.d30Mm, 3) : "Fuera de rango", tone: "accent" },
      { label: "D60 (mm)", value: d.d60Mm !== null ? formatNum(d.d60Mm, 3) : "Fuera de rango", tone: "accent" },
      { label: "Coef. Uniformidad (Cu)", value: d.cu !== null ? formatNum(d.cu, 2) : "—" },
      { label: "Coef. Curvatura (Cc)", value: d.cc !== null ? formatNum(d.cc, 2) : "—" }
    ]);

    if (d.requiereAtterberg) {
      fineAlertWrap.appendChild(
        el("div", { className: "suelos-status-card suelos-status-warning", style: { marginTop: "8px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" } }, [
          el("span", { text: "Suelo fino (> 50% finos): continuá la clasificación en Módulo 2 (Atterberg & Casagrande)." }),
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs",
            text: "Ir a Atterberg & Casagrande",
            onClick: () => { if (typeof onNavigateAtterberg === "function") onNavigateAtterberg(); }
          })
        ])
      );
    }

    if (Array.isArray(d.tablaTamices) && d.tablaTamices.length > 0) {
      renderGranulometriaChart(granCanvas, d);
    }
  }

  async function runGranulometria() {
    const payload = { norma: selNorma.value };
    if (selModo.value === "parametros") {
      const f = parseOptionalNumber(inFinos.value);
      const g = parseOptionalNumber(inGrava.value);
      const a = parseOptionalNumber(inArena.value);
      const d10 = parseOptionalNumber(inD10.value);
      const d30 = parseOptionalNumber(inD30.value);
      const d60 = parseOptionalNumber(inD60.value);
      if (f !== undefined) payload.finosPct = f;
      if (g !== undefined) payload.gravaTotalPct = g;
      if (a !== undefined) payload.arenaTotalPct = a;
      if (d10 !== undefined) payload.d10 = d10;
      if (d30 !== undefined) payload.d30 = d30;
      if (d60 !== undefined) payload.d60 = d60;
    } else {
      const isRet = selModo.value === "retenido";
      const activeStd = getActiveSuelosStd();
      payload.tamices = sieveRows
        .filter((r) => {
          if (r.aberturaMm === undefined || r.aberturaMm === null) return false;
          if (!isSoilSieveCompatible(r.aberturaMm, activeStd, r.normFamily)) return false;
          const v = isRet ? r.retenidoG : r.pasantePct;
          return v !== null && v !== undefined && v !== "";
        })
        .map((r) => (
          isRet
            ? { tamiz: r.tamiz || `${r.aberturaMm} mm`, aberturaMm: r.aberturaMm, retenidoG: r.retenidoG ?? 0 }
            : { tamiz: r.tamiz || `${r.aberturaMm} mm`, aberturaMm: r.aberturaMm, pasantePct: r.pasantePct }
        ));
      if (isRet) {
        const m = parseOptionalNumber(inMasaTotal.value);
        const bg = parseOptionalNumber(inFondo.value);
        if (m !== undefined) payload.masaTotalG = m;
        if (bg !== undefined) payload.fondoG = bg;
      }
    }

    renderStatusBox(statusBox, { loading: true });
    const res = await calcularGranulometria(payload);
    clearNode(fineAlertWrap);
    if (!res.ok) {
      lastSnapshot = null;
      saveBar.disable();
      clearNode(kpiBox);
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      return;
    }

    lastSnapshot = { inputs: payload, resultados: res.data, warnings: res.warnings };
    saveBar.enable();
    displayGranResult(res.data, res.warnings);
  }

  const btnL7 = el("button", {
    type: "button",
    id: "btnLoadEjemploGranL7",
    className: "btn btn-secondary btn-xs",
    text: getGranExampleBtnLabel(getActiveSuelosStd()),
    onClick: async () => {
      const activeStd = getActiveSuelosStd();
      if (activeStd === "ES") {
        const bundle = await getEjemplos();
        if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
        const ex = bundle.data.ejemplos.granulometriaTamices;
        selNorma.value = ex.norma || "UNE";
        selModo.value = "pasante";
        sieveRows = (ex.tamices || []).map((t) => ({
          ...t,
          tamiz: formatTamizComma(t.tamiz, t.aberturaMm),
          isRemovable: false,
          normFamily: isSoilSieveCompatible(t.aberturaMm, "ASTM") ? null : "UNE"
        }));
        syncModoUI();
        lastSnapshot = null;
        saveBar.disable();
        renderStatusBox(statusBox, { successMsg: "Ejemplo de granulometría por tamices (UNE-EN -> GP) cargado desde el servidor." });
        return;
      }

      selNorma.value = "ASTM";
      selModo.value = "pasante";
      sieveRows = [
        { tamiz: '19,0 mm (3/4")', aberturaMm: 19.0, pasantePct: 100, isRemovable: false, normFamily: "ASTM" },
        { tamiz: "12,5 mm", aberturaMm: 12.5, pasantePct: 75, isRemovable: false, normFamily: null },
        { tamiz: "4,75 mm (Nº 4)", aberturaMm: 4.75, pasantePct: 58, isRemovable: false, normFamily: "ASTM" },
        { tamiz: "2,36 mm (Nº 8)", aberturaMm: 2.36, pasantePct: 44, isRemovable: false, normFamily: "ASTM" },
        { tamiz: "0,425 mm (Nº 40)", aberturaMm: 0.425, pasantePct: 18, isRemovable: false, normFamily: "ASTM" },
        { tamiz: "0,075 mm (Nº 200)", aberturaMm: 0.075, pasantePct: 4, isRemovable: false, normFamily: "ASTM" },
        { tamiz: "2,0 mm (UNE)", aberturaMm: 2.0, pasantePct: null, isRemovable: false, normFamily: "UNE" },
        { tamiz: "0,063 mm (UNE)", aberturaMm: 0.063, pasantePct: null, isRemovable: false, normFamily: "UNE" }
      ];
      syncModoUI();
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, {
        successMsg: activeStd === "US"
          ? "Ejemplo de granulometría por tamices (ASTM) cargado."
          : "Ejemplo de granulometría por tamices (IRAM / ASTM) cargado."
      });
    }
  });

  const btnL6 = el("button", {
    type: "button",
    id: "btnLoadEjemploGranL6",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo por parámetros (D10/D30/D60)",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      const ex = bundle.data.ejemplos.granulometriaParametros;
      selNorma.value = getActiveSuelosStd() === "ES" ? "UNE" : "ASTM";
      selModo.value = "parametros";
      syncModoUI();
      inD10.value = String(ex.d10);
      inD30.value = String(ex.d30);
      inD60.value = String(ex.d60);
      inGrava.value = String(ex.gravaTotalPct);
      inArena.value = String(ex.arenaTotalPct);
      inFinos.value = String(ex.finosPct);
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { successMsg: "Ejemplo de parámetros granulométricos (D10=0.16, D30=1.25, D60=6.3 -> GW) cargado." });
    }
  });

  const { section, body } = createPanelShell(
    "🪨",
    getGranTitle(getActiveSuelosStd()),
    "Interpolación logarítmica sin extrapolación fuera de rango. Curva semilogarítmica con D10, D30 y D60.",
    [btnL7, btnL6]
  );
  const granTitleEl = section.querySelector(".panel-header h2");
  if (granTitleEl) granTitleEl.id = "titleSuelosGranulometria";

  const table = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "Tamiz" }), el("th", { text: "Abertura (mm)" }), thValLabel, el("th", { text: "Acción" })])]),
    tbody
  ]);
  tamicesBox.append(
    retenidoExtras,
    el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" } }, [
      el("strong", { text: "Serie de Tamices", style: { fontSize: "0.82rem" } }),
      el("div", { className: "suelos-add-sieve-bar" }, [selAddSieve, btnAddSieve])
    ]),
    el("div", { className: "table-responsive" }, [table])
  );

  syncModoUI();

  const hiddenNormaField = makeField("Normativa de tamices de corte:", selNorma, "suelosGranNorma");
  hiddenNormaField.style.display = "none";
  selNorma.setAttribute("aria-hidden", "true");
  selNorma.setAttribute("tabindex", "-1");

  body.append(
    el("div", { className: "suelos-form-grid" }, [
      hiddenNormaField,
      makeField("Modo de carga:", selModo, "suelosGranModo")
    ]),
    tamicesBox,
    paramsBox,
    el("div", { style: { marginBottom: "12px" } }, [
      el("button", {
        type: "button",
        id: "btnCalcSuelosGranulometria",
        className: "btn btn-primary",
        text: "🪨 Analizar Granulometría y Graficar",
        onClick: runGranulometria
      })
    ]),
    statusBox,
    kpiBox,
    fineAlertWrap,
    el("div", { className: "geo-card-surface suelos-chart-card", style: { marginTop: "12px" } }, [
      el("h4", { text: "Curva Granulométrica Semilogarítmica (D10, D30, D60)" }),
      el("div", { className: "suelos-chart-box", style: { height: "280px" } }, [granCanvas])
    ]),
    saveBar.node
  );

  // Vista fusionada: Modo Carga rápida vial (USCS / AASHTO) preservando todos los IDs legados
  const vialSievesDef = [
    { label: '3"', openingAttr: "75.0", openingText: "75,0 mm", ret: "0", retAcum: "0%", pass: "100%" },
    { label: '1 1/2"', openingAttr: "37.5", openingText: "37,5 mm", ret: "0", retAcum: "0%", pass: "100%" },
    { label: '3/4"', openingAttr: "19.0", openingText: "19,0 mm", ret: "0", retAcum: "0%", pass: "100%" },
    { label: '3/8"', openingAttr: "9.5", openingText: "9,5 mm", ret: "15", retAcum: "3%", pass: "97%" },
    { label: "#4", openingAttr: "4.75", openingText: "4,75 mm", ret: "25", retAcum: "8%", pass: "92%" },
    { label: "#10", openingAttr: "2.00", openingText: "2,00 mm", ret: "40", retAcum: "16%", pass: "84%" },
    { label: "#40", openingAttr: "0.425", openingText: "0,425 mm", ret: "70", retAcum: "30%", pass: "70%" },
    { label: "#200", openingAttr: "0.075", openingText: "0,075 mm", ret: "120", retAcum: "54%", pass: "46%" }
  ];

  const inVialProjRo = el("input", {
    id: "inputVialProjectReadonly",
    type: "text",
    className: "form-input input-synced-readonly",
    readOnly: true,
    placeholder: "Definido en Proyecto y Obra"
  });
  const inVialRespRo = el("input", {
    id: "inputVialOperatorReadonly",
    type: "text",
    className: "form-input input-synced-readonly",
    readOnly: true,
    placeholder: "Definido en Proyecto y Obra"
  });
  const syncVialMeta = () => {
    const meta = getSyncedProjectMeta();
    inVialProjRo.value = meta.projectName || "Sin definir";
    inVialRespRo.value = meta.responsible || "Sin especificar";
  };
  syncVialMeta();
  if (typeof window !== "undefined") {
    window.addEventListener("projectConfig:changed", syncVialMeta);
  }

  const vialSieveTbody = el("tbody", { id: "bodySoilSieves" }, vialSievesDef.map((row) =>
    el("tr", { "data-opening": row.openingAttr }, [
      el("td", { text: row.label }),
      el("td", { text: row.openingText }),
      el("td", {}, [
        createDecimalInput({
          className: "table-input soil-sieve-ret",
          value: row.ret,
          style: { width: "70px", textAlign: "center" }
        })
      ]),
      el("td", { className: "ret-acum", text: row.retAcum }),
      el("td", { className: "passing", text: row.pass })
    ])
  ));

  const granVialView = el("div", { id: "granVialModeView", style: { display: "none" } }, [
    el("div", { className: "workspace-grid", style: { marginTop: 0 } }, [
      el("section", { className: "panel", style: { gridColumn: "span 1" } }, [
        el("div", { className: "panel-header" }, [
          el("span", { className: "panel-icon", text: "🔬" }),
          el("h2", { text: "Carga Rápida Vial — USCS / AASHTO" })
        ]),
        el("div", { className: "panel-body" }, [
          el("div", { className: "suelos-save-bar-header-row" }, [
            el("span", { style: { fontSize: "0.72rem", color: "var(--text-muted)" }, text: "Proyecto y responsable técnico sincronizados en solo lectura." }),
            el("button", { type: "button", className: "btn btn-secondary btn-xs btn-go-proyecto-obra", text: "Editar en Proyecto y Obra ↗", onClick: goToProyectoObra })
          ]),
          el("div", { className: "suelos-vial-meta-row" }, [
            makeField("Proyecto / Obra:", inVialProjRo, "inputVialProjectReadonly"),
            makeField("Responsable técnico:", inVialRespRo, "inputVialOperatorReadonly")
          ]),
          el("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" } }, [
            makeField("Código Muestra / Calicata / Progresiva:", el("input", { type: "text", id: "inputSoilSampleCode", className: "form-input", value: "M-01 (Prof. 0,40 - 0,90 m)" }), "inputSoilSampleCode"),
            makeField("Humedad Natural w (%):", createDecimalInput({ id: "inputSoilMoistureNat", className: "form-input", placeholder: "ej. 14,5", value: "15.2" }), "inputSoilMoistureNat")
          ]),
          el("h3", { style: { fontSize: "0.82rem", fontWeight: "bold", color: "var(--accent)", margin: "12px 0 6px 0" }, text: "1. Granulometría Rápida por Tamizado (IRAM 10507 / ASTM D422)" }),
          el("div", { style: { display: "flex", gap: "10px", alignItems: "center", marginBottom: "8px", flexWrap: "wrap" } }, [
            el("label", { for: "inputSoilDryMass", style: { fontSize: "0.72rem", color: "var(--text-muted)" }, text: "Masa Seca Total:" }),
            createDecimalInput({ id: "inputSoilDryMass", className: "form-input", placeholder: "ej. 500,0", style: { width: "100px", height: "30px", fontWeight: "bold" }, value: "500.0" }),
            el("span", { style: { fontSize: "0.72rem", color: "var(--text-muted)" }, text: "gramos" }),
            el("button", { type: "button", id: "btnLoadSoilExample", className: "btn btn-secondary btn-xs", style: { marginLeft: "auto" }, text: "Cargar Muestra Arcilla" })
          ]),
          el("div", { className: "table-responsive", style: { maxHeight: "240px", overflowY: "auto", marginBottom: "12px" } }, [
            el("table", { className: "data-table", id: "tableSoilSieves", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
              el("thead", {}, [el("tr", {}, [
                el("th", { text: "Tamiz" }),
                el("th", { text: "Abertura" }),
                el("th", { text: "Retenido (g)" }),
                el("th", { text: "% Ret. Acum." }),
                el("th", { text: "% Pasante" })
              ])]),
              vialSieveTbody
            ])
          ]),
          el("h3", { style: { fontSize: "0.82rem", fontWeight: "bold", color: "var(--accent)", margin: "12px 0 6px 0" }, text: "2. Límites de Consistencia Directos (IRAM 10505 / ASTM D4318)" }),
          el("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" } }, [
            makeField("Límite Líquido LL (%):", createDecimalInput({ id: "inputQuickLL", className: "form-input", placeholder: "ej. 34,5", value: "32.0" }), "inputQuickLL"),
            makeField("Límite Plástico LP (%):", createDecimalInput({ id: "inputQuickLP", className: "form-input", placeholder: "ej. 18,0", value: "18.5" }), "inputQuickLP")
          ]),
          el("div", { style: { fontSize: "0.72rem", color: "var(--text-muted)", marginBottom: "12px" } }, [
            el("span", { text: "Índice de Plasticidad IP calculado: " }),
            el("strong", { id: "displayQuickIP", style: { color: "var(--accent)" }, text: "13,5%" })
          ]),
          el("div", { style: { display: "flex", gap: "8px", flexWrap: "wrap" } }, [
            el("button", { type: "button", id: "btnClassifySoil", className: "btn btn-primary", style: { flexGrow: "1", fontWeight: "bold", padding: "10px" }, text: "🔬 Clasificar Suelo (USCS y AASHTO)" }),
            el("button", { type: "button", id: "btnSaveSoilSample", className: "btn btn-secondary", style: { fontWeight: "bold", borderColor: "var(--accent)" }, text: "💾 Guardar Muestra en Historial" })
          ])
        ])
      ]),
      el("section", { className: "panel", style: { gridColumn: "span 1" } }, [
        el("div", { className: "panel-header" }, [
          el("span", { className: "panel-icon", text: "🏷️" }),
          el("h2", { text: "Resultado y Carta de Plasticidad" })
        ]),
        el("div", { className: "panel-body" }, [
          el("div", { style: { background: "rgba(16,185,129,0.08)", border: "1.5px solid var(--accent)", borderRadius: "10px", padding: "14px", marginBottom: "15px" } }, [
            el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" } }, [
              el("span", { style: { fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "bold" }, text: "SISTEMA UNIFICADO (USCS)" }),
              el("span", { id: "badgeUscsSymbol", style: { fontSize: "1.4rem", fontWeight: "800", color: "var(--accent)", background: "rgba(15,23,42,0.12)", padding: "2px 14px", borderRadius: "8px", border: "1px solid var(--accent)" }, text: "-" })
            ]),
            el("div", { id: "textUscsDesc", style: { fontSize: "0.9rem", fontWeight: "600", color: "var(--text)", marginBottom: "10px" }, text: "Pendiente de clasificar" }),
            el("div", { style: { borderTop: "1px solid var(--border-color)", paddingTop: "8px", display: "flex", justifyContent: "space-between", alignItems: "center" } }, [
              el("span", { style: { fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "bold" }, text: "CLASIFICACIÓN AASHTO (Vialidad)" }),
              el("span", { id: "badgeAashtoSymbol", style: { fontSize: "1.1rem", fontWeight: "700", color: "#f59e0b" }, text: "-" })
            ])
          ]),
          el("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px", marginBottom: "15px", fontSize: "0.75rem", textAlign: "center" } }, [
            el("div", { className: "geo-card-surface", style: { padding: "6px" } }, [
              el("span", { style: { color: "var(--text-muted)", display: "block" }, text: "% Gravas" }),
              el("strong", { id: "kpiSoilGravel", style: { color: "var(--text)", fontSize: "0.95rem" }, text: "-" })
            ]),
            el("div", { className: "geo-card-surface", style: { padding: "6px" } }, [
              el("span", { style: { color: "var(--text-muted)", display: "block" }, text: "% Arenas" }),
              el("strong", { id: "kpiSoilSand", style: { color: "var(--text)", fontSize: "0.95rem" }, text: "-" })
            ]),
            el("div", { className: "geo-card-surface", style: { padding: "6px" } }, [
              el("span", { style: { color: "var(--text-muted)", display: "block" }, text: "% Finos (#200)" }),
              el("strong", { id: "kpiSoilFines", style: { color: "var(--accent)", fontSize: "0.95rem" }, text: "-" })
            ])
          ]),
          el("div", { className: "geo-card-surface", style: { padding: "10px" } }, [
            el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px", flexWrap: "wrap", gap: "4px" } }, [
              el("span", { style: { fontSize: "0.75rem", fontWeight: "bold", color: "var(--text)" }, text: "📈 Carta de Plasticidad (Línea A / Línea U)" }),
              el("span", { id: "textCasagrandePosition", style: { fontSize: "0.7rem", color: "var(--accent)" }, text: "-" })
            ]),
            el("div", { style: { position: "relative", height: "210px", width: "100%" } }, [
              el("canvas", { id: "chartPlasticityCasagrande" })
            ])
          ])
        ])
      ])
    ])
  ]);

  let currentEntryMode = "lab";
  const btnModeLab = el("button", {
    type: "button",
    id: "btnGranModeLab",
    className: "btn btn-primary btn-xs active",
    text: "🪨 Modo Laboratorio completo"
  });
  const btnModeVial = el("button", {
    type: "button",
    id: "btnGranModeVial",
    className: "btn btn-secondary btn-xs",
    text: "🔬 Modo Carga rápida vial (USCS / AASHTO)"
  });

  function setEntryMode(mode = "lab") {
    const isVial = mode === "vial";
    currentEntryMode = isVial ? "vial" : "lab";
    grid.style.display = isVial ? "none" : "";
    granVialView.style.display = isVial ? "block" : "none";
    btnModeLab.className = `btn ${isVial ? "btn-secondary" : "btn-primary"} btn-xs${isVial ? "" : " active"}`;
    btnModeVial.className = `btn ${isVial ? "btn-primary" : "btn-secondary"} btn-xs${isVial ? " active" : ""}`;
    if (isVial) {
      syncVialMeta();
      setTimeout(() => window.drawPlasticityChart?.(), 50);
    } else {
      setTimeout(() => window.dispatchEvent(new Event("resize")), 50);
    }
  }
  btnModeLab.addEventListener("click", () => setEntryMode("lab"));
  btnModeVial.addEventListener("click", () => setEntryMode("vial"));

  const modeSwitcherBar = el("div", { className: "suelos-mode-switcher-bar", id: "granulometriaModeSwitcher" }, [
    el("div", { className: "suelos-mode-switcher-grid" }, [btnModeLab, btnModeVial])
  ]);

  grid.appendChild(section);
  container.append(modeSwitcherBar, grid, granVialView);

  if (typeof window !== "undefined") {
    window.HormigonSuelosGranulometria = {
      setEntryMode,
      getEntryMode: () => currentEntryMode
    };
    window.HormigonSuelosNormSync = (stdCode, prevStdCode) => {
      if (granTitleEl) granTitleEl.textContent = getGranTitle(stdCode);
      btnL7.textContent = getGranExampleBtnLabel(stdCode);

      const targetGranNorma = stdCode === "ES" ? "UNE" : "ASTM";
      Array.from(selNorma.options).forEach((opt) => {
        opt.disabled = opt.value !== targetGranNorma;
      });
      if (selNorma.value !== targetGranNorma) {
        selNorma.value = targetGranNorma;
      }

      if (prevStdCode && getSieveFamily(prevStdCode) !== getSieveFamily(stdCode)) {
        const isTargetES = stdCode === "ES";
        const targetFam = isTargetES ? "UNE" : "ASTM";
        const requiredCuts = isTargetES
          ? [{ tamiz: "2,0 mm (UNE)", aberturaMm: 2.0, normFamily: "UNE" }, { tamiz: "0,063 mm (UNE)", aberturaMm: 0.063, normFamily: "UNE" }]
          : [{ tamiz: "4,75 mm (Nº 4)", aberturaMm: 4.75, normFamily: "ASTM" }, { tamiz: "0,075 mm (Nº 200)", aberturaMm: 0.075, normFamily: "ASTM" }];

        for (const cut of requiredCuts) {
          let row = sieveRows.find(
            (r) =>
              Math.abs((r.aberturaMm || 0) - cut.aberturaMm) < 0.0015 &&
              (!r.normFamily || r.normFamily === targetFam)
          );
          if (!row) {
            row = { tamiz: cut.tamiz, aberturaMm: cut.aberturaMm, pasantePct: null, retenidoG: null, isMissingRequired: true, isRemovable: false, normFamily: targetFam };
            sieveRows.push(row);
          } else if (row.pasantePct === null || row.pasantePct === undefined) {
            row.isMissingRequired = true;
          }
        }
      }

      renderSieveTable();
    };
  }

  return {
    setEntryMode,
    getEntryMode: () => currentEntryMode,
    loadFromRecord: (record) => {
      if (!record) return;
      setEntryMode("lab");
      saveBar.setMetadata(record);
      const inp = record.inputs || {};
      selNorma.value = (inp.norma || "ASTM").toUpperCase();
      if (Array.isArray(inp.tamices) && inp.tamices.length >= 2) {
        const isRet = inp.tamices.some((t) => t.retenidoG !== undefined);
        selModo.value = isRet ? "retenido" : "pasante";
        sieveRows = inp.tamices.map((t) => ({
          ...t,
          tamiz: formatTamizComma(t.tamiz, t.aberturaMm),
          isRemovable: Boolean(t.isRemovable ?? t.isCustom),
          normFamily: t.normFamily || null
        }));
        inMasaTotal.value = inp.masaTotalG !== undefined ? String(inp.masaTotalG) : "";
        inFondo.value = inp.fondoG !== undefined ? String(inp.fondoG) : "0";
      } else {
        selModo.value = "parametros";
        inD10.value = inp.d10 !== undefined ? String(inp.d10) : "";
        inD30.value = inp.d30 !== undefined ? String(inp.d30) : "";
        inD60.value = inp.d60 !== undefined ? String(inp.d60) : "";
        inGrava.value = inp.gravaTotalPct !== undefined ? String(inp.gravaTotalPct) : "";
        inArena.value = inp.arenaTotalPct !== undefined ? String(inp.arenaTotalPct) : "";
        inFinos.value = inp.finosPct !== undefined ? String(inp.finosPct) : "";
      }
      syncModoUI();
      if (record.resultados) {
        lastSnapshot = { inputs: inp, resultados: record.resultados, warnings: record.warnings || [] };
        saveBar.enable();
        displayGranResult(record.resultados, record.warnings || []);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 4: PLANIFICACIÓN DE RECONOCIMIENTO DEL TERRENO
// ---------------------------------------------------------------------------
export function mountReconocimientoPanel(container, { getEjemplos }) {
  if (!container) return { setGrupoTerreno: () => {}, loadFromRecord: () => {} };
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusBox = el("div");
  const kpiBox = el("div");
  const detailBox = el("div");

  let lastSnapshot = null;

  const selGrupo = el("select", { id: "suelosRecGrupo", className: "form-select" }, [
    el("option", { value: "T1", text: "T1 - Favorable (Módulo 0)" }),
    el("option", { value: "T2", text: "T2 - Intermedio (Módulo 0)" }),
    el("option", { value: "T3", text: "T3 - Desfavorable (Campaña especial)" })
  ]);
  const selTipo = el("select", { id: "suelosRecTipo", className: "form-select" }, [
    el("option", { value: "", text: "Auto-deducir según plantas / superficie" }),
    el("option", { value: "C0", text: "C0 (< 4 plantas y < 300 m²)" }),
    el("option", { value: "C1", text: "C1 (< 4 plantas y >= 300 m²)" }),
    el("option", { value: "C2", text: "C2 (4 a 10 plantas)" }),
    el("option", { value: "C3", text: "C3 (11 a 20 plantas)" }),
    el("option", { value: "C4", text: "C4 (> 20 plantas o singular)" })
  ]);
  const inPlantas = createDecimalInput({ id: "suelosRecPlantas", integer: true, className: "form-input", min: "1", step: "1", placeholder: "ej. 6 · 1–200" });
  const inSup = createDecimalInput({ id: "suelosRecSup", className: "form-input", min: "1", step: "10", placeholder: "ej. 450,0 · > 0" });
  const inProfPrev = createDecimalInput({ id: "suelosRecProfPrev", className: "form-input", min: "0.5", step: "0.5", placeholder: "Vacío = P tabla CTE (ej. 6,0)" });

  const chkFreatico = el("input", { type: "checkbox", id: "suelosRecFreatico" });
  const chkExcavable = el("input", { type: "checkbox", id: "suelosRecExcavable", checked: true });
  const chkSpt = el("input", { type: "checkbox", id: "suelosRecSpt" });
  const chkInalt = el("input", { type: "checkbox", id: "suelosRecInalt" });

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "reconocimiento",
    statusBox,
    getSnapshot: () => lastSnapshot
  });

  function displayRecResult(d, warnings = []) {
    clearNode(detailBox);
    renderStatusBox(statusBox, {
      warnings,
      successMsg: `Planificación CTE ${d.tipoConstruccion} + ${d.grupoTerreno}: ${d.metodoReconocimiento}`
    });

    renderKpiGrid(kpiBox, [
      { label: "Categoría Edificación", value: d.tipoConstruccion, subtext: d.descripcionConstruccion },
      { label: "Distancia Máxima (d_max)", value: d.dMaxM !== null ? String(d.dMaxM) : "No aplica", unit: d.dMaxM !== null ? "m" : "" },
      { label: "Profundidad Mínima (P)", value: d.profundidadMinM !== null ? String(d.profundidadMinM) : "Estrato firme", unit: d.profundidadMinM !== null ? "m" : "" },
      { label: "Puntos Mínimos", value: `${d.puntosRecomendados}`, subtext: `Mínimo absoluto: ${d.puntosMinimosAbsolutos}`, tone: "accent" },
      { label: "Método Recomendado", value: d.metodoReconocimiento, tone: d.esCalicata ? "ok" : "accent" }
    ]);

    const card = el("div", { className: "geo-card-surface suelos-subcard", style: { marginTop: "10px" } }, [
      el("p", { text: `Distribución en planta: ${d.criterioDistribucion}`, style: { margin: "0 0 8px 0", fontSize: "0.8rem" } })
    ]);
    if (Array.isArray(d.motivosSondeo) && d.motivosSondeo.length > 0) {
      const ul = el("ul", { className: "suelos-bullets" });
      d.motivosSondeo.forEach((m) => ul.appendChild(el("li", { text: m })));
      card.append(el("strong", { text: "Motivos que requieren Sondeo Mecánico:", style: { fontSize: "0.78rem" } }), ul);
    }
    detailBox.appendChild(card);
  }

  async function runReconocimiento() {
    const payload = {
      grupoTerreno: selGrupo.value,
      nivelFreatico: chkFreatico.checked,
      terrenoExcavable: chkExcavable.checked,
      requiereSPT: chkSpt.checked,
      requiereMuestrasInalteradas: chkInalt.checked
    };
    if (selTipo.value) payload.tipoConstruccion = selTipo.value;
    const plantas = parseOptionalNumber(inPlantas.value);
    const sup = parseOptionalNumber(inSup.value);
    const prof = parseOptionalNumber(inProfPrev.value);
    if (plantas !== undefined) payload.plantas = plantas;
    if (sup !== undefined) payload.superficiePlantaM2 = sup;
    if (prof !== undefined) payload.profundidadPrevistaM = prof;

    renderStatusBox(statusBox, { loading: true });
    const res = await calcularReconocimiento(payload);
    clearNode(detailBox);
    if (!res.ok) {
      lastSnapshot = null;
      saveBar.disable();
      clearNode(kpiBox);
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      return;
    }

    lastSnapshot = { inputs: payload, resultados: res.data, warnings: res.warnings };
    saveBar.enable();
    displayRecResult(res.data, res.warnings);
  }

  const btnEj = el("button", {
    type: "button",
    id: "btnLoadEjemploReconocimiento",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo del ensayo",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      const ex = bundle.data.ejemplos.reconocimiento;
      selGrupo.value = ex.grupoTerreno || "T1";
      selTipo.value = ex.tipoConstruccion || "C2";
      inPlantas.value = "";
      inSup.value = ex.superficiePlantaM2 ? String(ex.superficiePlantaM2) : "";
      inProfPrev.value = "";
      chkFreatico.checked = Boolean(ex.nivelFreatico);
      chkExcavable.checked = ex.terrenoExcavable !== false;
      chkSpt.checked = Boolean(ex.requiereSPT);
      chkInalt.checked = Boolean(ex.requiereMuestrasInalteradas);
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { successMsg: "Ejemplo de campaña de reconocimiento (C2 + T1) cargado desde el servidor." });
    }
  });

  const { section, body } = createPanelShell(
    "📋",
    "Módulo 4: Planificación de Reconocimiento del Terreno (CTE DB-SE-C / EN 1997-2)",
    "Cálculo de puntos mínimos, distancia máxima, profundidad y selector Calicata vs. Sondeo Mecánico.",
    [btnEj]
  );

  body.append(
    el("div", { className: "suelos-form-grid" }, [
      makeField("Grupo de Terreno (desde Módulo 0):", selGrupo, "suelosRecGrupo"),
      makeField("Tipo de Construcción:", selTipo, "suelosRecTipo"),
      makeField("Plantas (si auto-deduce):", inPlantas, "suelosRecPlantas"),
      makeField("Superficie en planta (m²):", inSup, "suelosRecSup"),
      makeField("Profundidad prevista (m, opc.):", inProfPrev, "suelosRecProfPrev")
    ]),
    el("div", { className: "geo-card-surface", style: { padding: "10px 12px", marginBottom: "12px" } }, [
      el("strong", { text: "Condiciones de campo (Selector Calicata vs. Sondeo):", style: { fontSize: "0.8rem", display: "block", marginBottom: "6px" } }),
      el("div", { className: "suelos-check-grid" }, [
        el("label", { className: "suelos-check-item", for: "suelosRecFreatico" }, [chkFreatico, el("span", { text: "Presencia de Nivel Freático" })]),
        el("label", { className: "suelos-check-item", for: "suelosRecExcavable" }, [chkExcavable, el("span", { text: "Terreno excavable con retroexcavadora" })]),
        el("label", { className: "suelos-check-item", for: "suelosRecSpt" }, [chkSpt, el("span", { text: "Requiere ensayo SPT" })]),
        el("label", { className: "suelos-check-item", for: "suelosRecInalt" }, [chkInalt, el("span", { text: "Requiere muestras inalteradas" })])
      ])
    ]),
    el("div", { style: { marginBottom: "12px" } }, [
      el("button", {
        type: "button",
        id: "btnCalcSuelosReconocimiento",
        className: "btn btn-primary",
        text: "📋 Planificar Campaña de Reconocimiento",
        onClick: runReconocimiento
      })
    ]),
    statusBox,
    kpiBox,
    detailBox,
    saveBar.node
  );

  grid.appendChild(section);
  container.appendChild(grid);

  return {
    setGrupoTerreno: (g) => {
      if (["T1", "T2", "T3"].includes(g)) selGrupo.value = g;
    },
    loadFromRecord: (record) => {
      if (!record) return;
      saveBar.setMetadata(record);
      const inp = record.inputs || {};
      selGrupo.value = inp.grupoTerreno || "T1";
      selTipo.value = inp.tipoConstruccion || "";
      inPlantas.value = inp.plantas !== undefined ? String(inp.plantas) : "";
      inSup.value = inp.superficiePlantaM2 !== undefined ? String(inp.superficiePlantaM2) : "";
      inProfPrev.value = inp.profundidadPrevistaM !== undefined ? String(inp.profundidadPrevistaM) : "";
      chkFreatico.checked = Boolean(inp.nivelFreatico);
      chkExcavable.checked = inp.terrenoExcavable !== false;
      chkSpt.checked = Boolean(inp.requiereSPT);
      chkInalt.checked = Boolean(inp.requiereMuestrasInalteradas);
      if (record.resultados) {
        lastSnapshot = { inputs: inp, resultados: record.resultados, warnings: record.warnings || [] };
        saveBar.enable();
        displayRecResult(record.resultados, record.warnings || []);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 5: ENSAYO DE PENETRACIÓN ESTÁNDAR – SPT
// ---------------------------------------------------------------------------
export function mountSptPanel(container, { getEjemplos }) {
  if (!container) return { loadFromRecord: () => {} };
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusBox = el("div");
  const kpiBox = el("div");
  const resTbody = el("tbody");
  const sptCanvas = el("canvas", { id: "chartSuelosSpt" });

  let lastSnapshot = null;

  let sptRows = [
    { profundidadM: 1.5, n0_15: 3, n15_30: 5, n30_45: 6, rechazo: false },
    { profundidadM: 3.0, n0_15: 10, n15_30: 13, n30_45: 16, rechazo: false }
  ];

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "spt",
    statusBox,
    getSnapshot: () => lastSnapshot
  });

  const inputTbody = el("tbody");

  function isTramoRefusalValue(val) {
    if (val === null || val === undefined || typeof val === "boolean") return false;
    const txt = String(val).trim().toUpperCase();
    if (txt === "R") return true;
    const num = parseOptionalNumber(val);
    return num !== undefined && num >= 50;
  }

  function fmtSptTramo(val) {
    if (val === null || val === undefined || val === "") return "—";
    return String(val);
  }

  function fmtSptDepthInput(val) {
    if (val === null || val === undefined || val === "") return "";
    const num = parseOptionalNumber(val);
    if (num === undefined) return String(val);
    return Number.isInteger(num) ? `${num},0` : String(num).replace(".", ",");
  }

  function rowHasRefusalToken(row) {
    return (
      isTramoRefusalValue(row.n0_15) ||
      isTramoRefusalValue(row.n15_30) ||
      isTramoRefusalValue(row.n30_45)
    );
  }

  function renderInputTable() {
    clearNode(inputTbody);
    sptRows.forEach((row, idx) => {
      const inProf = createDecimalInput({
        className: "table-input spt-input-z",
        value: fmtSptDepthInput(row.profundidadM),
        placeholder: "ej. 1,5",
        min: "0",
        step: "0.5",
        style: { width: "75px", textAlign: "center" },
        onInput: (e) => { row.profundidadM = parseOptionalNumber(e.target.value); }
      });

      const blowInputs = {};
      const chkRechazo = el("input", {
        type: "checkbox",
        className: "spt-row-rechazo-toggle",
        checked: Boolean(row.rechazo) || rowHasRefusalToken(row)
      });
      const toggleLabel = el("label", {
        className: `suelos-spt-r-toggle${chkRechazo.checked ? " active" : ""}`,
        title: "Marcar rechazo en el tramo activo o escribir 'R' / >= 50 directo en N0-15, N15-30 o N30-45"
      }, [chkRechazo, el("span", { text: "R" })]);

      const clearAndDisableInput = (field) => {
        row[field] = undefined;
        const inp = blowInputs[field];
        if (!inp) return;
        inp.value = "";
        inp.disabled = true;
        inp.placeholder = "—";
        inp.classList.remove("suelos-input-invalid");
      };

      const enableInput = (field) => {
        const inp = blowInputs[field];
        if (!inp) return;
        inp.disabled = false;
        inp.placeholder = "0-50 o R";
      };

      const syncRowRefusalCascade = () => {
        const ref0 = isTramoRefusalValue(row.n0_15);
        const ref1 = !ref0 && isTramoRefusalValue(row.n15_30);
        const ref2 = !ref0 && !ref1 && isTramoRefusalValue(row.n30_45);

        enableInput("n0_15");
        if (ref0) {
          clearAndDisableInput("n15_30");
          clearAndDisableInput("n30_45");
        } else if (ref1) {
          enableInput("n15_30");
          clearAndDisableInput("n30_45");
        } else {
          enableInput("n15_30");
          enableInput("n30_45");
        }

        const active = Boolean(row.rechazo) || ref0 || ref1 || ref2;
        chkRechazo.checked = active;
        toggleLabel.classList.toggle("active", active);
      };

      const mkBlowInput = (field) => {
        const inp = createDecimalInput({
          allowR: true,
          className: `table-input spt-blow-input spt-input-${field}`,
          value: row[field] ?? "",
          placeholder: "0-50 o R",
          style: { width: "78px", textAlign: "center" },
          onFocus: () => { row._activeTramo = field; },
          onInput: (e) => {
            row._activeTramo = field;
            row[field] = parseSptBlowsInput(e.target.value);
            syncRowRefusalCascade();
          }
        });
        blowInputs[field] = inp;
        return inp;
      };

      const trEl = el("tr", {}, [
        el("td", {}, [inProf]),
        el("td", {}, [mkBlowInput("n0_15")]),
        el("td", {}, [mkBlowInput("n15_30")]),
        el("td", {}, [mkBlowInput("n30_45")]),
        el("td", {}, [toggleLabel]),
        el("td", {}, [
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-xs",
            text: "✖",
            onClick: () => {
              if (sptRows.length <= 1) return;
              sptRows.splice(idx, 1);
              renderInputTable();
            }
          })
        ])
      ]);

      chkRechazo.addEventListener("change", () => {
        if (chkRechazo.checked) {
          row.rechazo = true;
          if (!rowHasRefusalToken(row)) {
            const activeField = row._activeTramo;
            const activeInp = activeField ? blowInputs[activeField] : null;
            const isEmptyVal = (v) => v === undefined || v === null || String(v).trim() === "";
            if (activeField && activeInp && !activeInp.disabled && isEmptyVal(row[activeField])) {
              row[activeField] = "R";
              activeInp.value = "R";
            } else {
              const firstEmpty = ["n0_15", "n15_30", "n30_45"].find(
                (f) => blowInputs[f] && !blowInputs[f].disabled && isEmptyVal(row[f])
              );
              if (firstEmpty) {
                row[firstEmpty] = "R";
                blowInputs[firstEmpty].value = "R";
              }
            }
          }
        } else {
          row.rechazo = false;
          for (const f of ["n0_15", "n15_30", "n30_45"]) {
            if (String(row[f] ?? "").trim().toUpperCase() === "R") {
              row[f] = undefined;
              if (blowInputs[f]) blowInputs[f].value = "";
            }
          }
        }
        syncRowRefusalCascade();
      });

      syncRowRefusalCascade();
      inputTbody.appendChild(trEl);
    });
  }

  function displaySptResult(d, warnings = []) {
    clearNode(resTbody);
    renderStatusBox(statusBox, {
      warnings,
      successMsg: `Perfil SPT procesado (${d.resumen.cantidadEnsayos} cotas; norma ${d.especificacion.norma}).`
    });

    renderKpiGrid(kpiBox, [
      { label: "Cotas Ensayadas", value: String(d.resumen.cantidadEnsayos) },
      { label: "Profundidad Máxima", value: formatNum(d.resumen.profundidadMaximaM, 2), unit: "m" },
      { label: "N_SPT Promedio Válidos", value: d.resumen.nPromedioValidos !== null ? formatNum(d.resumen.nPromedioValidos, 1) : "—", unit: "golpes" },
      {
        label: 'Rechazos ("R")',
        value: String(d.resumen.cantidadRechazos),
        subtext: 'Identificados por tramo · N = 100',
        tone: d.resumen.cantidadRechazos > 0 ? "danger" : "ok"
      }
    ]);

    for (const p of d.puntos) {
      const badge = el("span", {
        className: `suelos-spt-badge ${p.esRechazo ? "rechazo" : "valido"}`,
        text: p.esRechazo ? (p.resultadoEtiqueta || "R (Rechazo)") : String(p.nSpt)
      });
      const compText = p.esRechazo && p.motivoRechazo
        ? `${p.compacidadOrientativa} — ${p.motivoRechazo}`
        : p.compacidadOrientativa;
      resTbody.appendChild(
        el("tr", {}, [
          el("td", { text: `${formatNum(p.profundidadM, 2)} m` }),
          el("td", { text: `${fmtSptTramo(p.n0_15)} / ${fmtSptTramo(p.n15_30)} / ${fmtSptTramo(p.n30_45)}` }),
          el("td", {}, [badge]),
          el("td", { text: p.esRechazo ? "100 (R)" : String(p.valorGrafico) }),
          el("td", { text: compText, style: { textAlign: "left" } })
        ])
      );
    }

    renderSptChart(sptCanvas, d);
  }

  async function runSpt() {
    const lecturas = sptRows
      .filter((r) => r.profundidadM !== undefined)
      .map((r) => {
        const isRechazoManual = Boolean(r.rechazo);
        const hasVal = (v) => v !== undefined && v !== null && String(v).trim() !== "";
        let n0 = hasVal(r.n0_15) ? r.n0_15 : undefined;
        let n1 = hasVal(r.n15_30) ? r.n15_30 : undefined;
        let n2 = hasVal(r.n30_45) ? r.n30_45 : undefined;

        if (n0 === undefined && isRechazoManual) {
          n0 = "R";
        }
        if (n0 === undefined) return null;

        const ref0 = isTramoRefusalValue(n0);
        const ref1 = !ref0 && isTramoRefusalValue(n1);

        if (!ref0 && n1 === undefined) return null;
        if (!ref0 && !ref1 && n2 === undefined) return null;

        const item = {
          profundidadM: r.profundidadM,
          n0_15: n0
        };
        if (!ref0 && n1 !== undefined) item.n15_30 = n1;
        if (!ref0 && !ref1 && n2 !== undefined) item.n30_45 = n2;
        if (isRechazoManual) item.rechazo = true;
        return item;
      })
      .filter(Boolean);

    if (lecturas.length === 0) {
      lastSnapshot = null;
      saveBar.disable();
      clearNode(kpiBox);
      clearNode(resTbody);
      renderStatusBox(statusBox, { errors: ['Completá al menos una cota SPT con profundidad y los tramos requeridos (o ingresá "R" / >= 50 donde ocurra el rechazo).'] });
      return;
    }

    renderStatusBox(statusBox, { loading: true });
    const res = await calcularSpt({ lecturas });
    clearNode(resTbody);
    if (!res.ok) {
      lastSnapshot = null;
      saveBar.disable();
      clearNode(kpiBox);
      renderStatusBox(statusBox, { errors: res.errors, warnings: res.warnings });
      return;
    }

    lastSnapshot = { inputs: { lecturas }, resultados: res.data, warnings: res.warnings };
    saveBar.enable();
    displaySptResult(res.data, res.warnings);
  }

  const btnEj = el("button", {
    type: "button",
    id: "btnLoadEjemploSpt",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo del ensayo",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusBox, { errors: bundle.errors });
      sptRows = (bundle.data.ejemplos.spt.lecturas || []).map((l) => ({
        ...l,
        rechazo: Boolean(l.rechazo)
      }));
      renderInputTable();
      lastSnapshot = null;
      saveBar.disable();
      renderStatusBox(statusBox, { successMsg: 'Ejemplo SPT cargado (z=5.0 m -> 29, z=12.5 m -> "R (Rechazo)").' });
    }
  });

  const { section, body } = createPanelShell(
    "🔨",
    "Módulo 5: Ensayo de Penetración Estándar — SPT (ASTM D1586 / IRAM 10517 / UNE-EN ISO 22476-3)",
    'Maza 63.5 kg, caída 76.2 cm. N0-15 de asiento no se suma. Tramo >= 50, >= 100 acumulados o "R" implica R (Rechazo).',
    [btnEj]
  );

  renderInputTable();

  const inputTable = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "Prof. z (m)" }), el("th", { text: "N0–15 (Asiento)" }), el("th", { text: "N15–30" }), el("th", { text: "N30–45" }), el("th", { text: "Rechazo (R)" }), el("th", { text: "Acción" })])]),
    inputTbody
  ]);
  const resTable = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "Cota z" }), el("th", { text: "Tramos" }), el("th", { text: "N_SPT / R" }), el("th", { text: "Valor Gráfico" }), el("th", { text: "Compacidad Orientativa" })])]),
    resTbody
  ]);

  body.append(
    el("div", { className: "geo-card-surface", style: { padding: "12px", marginBottom: "12px" } }, [
      el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" } }, [
        el("strong", { text: "Lecturas de Golpeo por Profundidad (decimales con ',' o '.', y 'R' para rechazo)", style: { fontSize: "0.82rem" } }),
        el("button", {
          type: "button",
          id: "btnAddSptRow",
          className: "btn btn-secondary btn-xs",
          text: "➕ Agregar cota",
          onClick: () => {
            const lastRowVal = sptRows.length ? Number(sptRows[sptRows.length - 1].profundidadM) : NaN;
            const finiteDepths = sptRows
              .map((r) => Number(r.profundidadM))
              .filter((v) => Number.isFinite(v) && v >= 0);
            const baseZ = Number.isFinite(lastRowVal) && lastRowVal >= 0
              ? lastRowVal
              : (finiteDepths.length ? Math.max(...finiteDepths) : 0);
            let nextZ = Math.round((baseZ + 1.0) * 1000) / 1000;
            const used = new Set(finiteDepths.map((d) => Math.round(d * 1000) / 1000));
            while (nextZ <= 0 || used.has(nextZ)) {
              nextZ = Math.round((nextZ + 1.0) * 1000) / 1000;
            }
            sptRows.push({ profundidadM: nextZ, n0_15: 8, n15_30: 12, n30_45: 15, rechazo: false });
            renderInputTable();
          }
        })
      ]),
      el("div", { className: "table-responsive" }, [inputTable])
    ]),
    el("div", { style: { marginBottom: "12px" } }, [
      el("button", {
        type: "button",
        id: "btnCalcSuelosSpt",
        className: "btn btn-primary",
        text: "🔨 Procesar Perfil SPT",
        onClick: runSpt
      })
    ]),
    statusBox,
    kpiBox,
    el("div", { className: "geo-grid-2 suelos-charts-grid", style: { marginTop: "12px" } }, [
      el("div", { className: "geo-card-surface suelos-chart-card" }, [
        el("h4", { text: "Perfil Geotécnico N_SPT vs Profundidad Invertida" }),
        el("div", { className: "suelos-chart-box", style: { height: "280px" } }, [sptCanvas])
      ]),
      el("div", { className: "geo-card-surface suelos-chart-card" }, [
        el("h4", { text: "Tabla de Resultados SPT" }),
        el("div", { className: "table-responsive", style: { maxHeight: "280px", overflowY: "auto" } }, [resTable])
      ])
    ]),
    saveBar.node
  );

  grid.appendChild(section);
  container.appendChild(grid);

  return {
    loadFromRecord: (record) => {
      if (!record) return;
      saveBar.setMetadata(record);
      const inp = record.inputs || {};
      if (Array.isArray(inp.lecturas) && inp.lecturas.length > 0) {
        sptRows = inp.lecturas.map((l) => ({ ...l }));
        renderInputTable();
      }
      if (record.resultados) {
        lastSnapshot = { inputs: inp, resultados: record.resultados, warnings: record.warnings || [] };
        saveBar.enable();
        displaySptResult(record.resultados, record.warnings || []);
      }
    }
  };
}

// ---------------------------------------------------------------------------
// MÓDULO 6: PROCTOR & CONO DE ARENA (UNIFICADO)
// ---------------------------------------------------------------------------
export function mountProctorPanel(container, { getEjemplos }) {
  if (!container) return { loadFromRecord: () => {} };
  clearNode(container);
  container.dataset.unifiedProctor = "1";

  const grid = el("div", { className: "workspace-grid", style: { marginTop: 0 } });
  const statusProctorBox = el("div");
  const kpiProctorBox = el("div");
  const statusSandConeBox = el("div", { id: "sandConeStatusBox" });
  const statusObraBox = el("div");
  const kpiObraBox = el("div");
  const dictamenBox = el("div");
  const proctorCanvas = el("canvas", { id: "chartSuelosProctor" });

  let lastCurva = null;
  let lastSandCone = null;
  let lastControl = null;
  let lastPayloadCurva = null;
  let lastPayloadSandCone = null;
  let lastPayloadObra = null;
  let lastWarnings = [];
  let sandRefLinkedToProctor = false;

  let proctorRows = [
    { pMoldeSueloAguaG: 6925, pMoldeG: 5230, humedadPct: 10.96 },
    { pMoldeSueloAguaG: 7060, pMoldeG: 5230, humedadPct: 12.5 },
    { pMoldeSueloAguaG: 7215, pMoldeG: 5230, humedadPct: 14.5 },
    { pMoldeSueloAguaG: 7205, pMoldeG: 5230, humedadPct: 16.5 },
    { pMoldeSueloAguaG: 7130, pMoldeG: 5230, humedadPct: 18.5 }
  ];

  const selPreset = el("select", { id: "suelosProcPreset", className: "form-select" },
    Object.entries(PROCTOR_PRESETS_DEF).map(([k, v]) => el("option", { value: k, text: v.nombre }))
  );
  const selUnit = el("select", { id: "suelosProcUnit", className: "form-select" }, [
    el("option", { value: "g_cm3", text: "Unidades UI: g/cm³" }),
    el("option", { value: "kg_m3", text: "Unidades UI: kg/m³" }),
    el("option", { value: "kn_m3", text: "Unidades UI: kN/m³" })
  ]);
  const inVolMolde = createDecimalInput({ id: "suelosProcVolMolde", className: "form-input", value: "1000", min: "1", step: "1", placeholder: "ej. 1000 · > 0" });
  const inGolpes = createDecimalInput({ id: "suelosProcGolpes", integer: true, className: "form-input", value: "26", min: "1", step: "1", placeholder: "1–200" });
  const inCapas = createDecimalInput({ id: "suelosProcCapas", integer: true, className: "form-input", value: "3", min: "1", step: "1", placeholder: "1–20" });
  const inGammaS = createDecimalInput({ id: "suelosProcGammaS", className: "form-input", value: "2.65", min: "1", step: "0.01", placeholder: "ej. 2,65 · 1,0–4,5" });

  selPreset.addEventListener("change", () => {
    const p = PROCTOR_PRESETS_DEF[selPreset.value];
    if (p) {
      inVolMolde.value = String(p.v);
      inGolpes.value = String(p.golpes);
      inCapas.value = String(p.capas);
    }
  });

  const saveBar = createSaveHistoryBar({
    tipoEnsayo: "proctor",
    statusBox: statusProctorBox,
    getSnapshot: () => {
      if (!lastCurva && !lastSandCone && !lastControl) return null;
      return {
        inputs: {
          ...(lastPayloadCurva || {}),
          conoArena: lastPayloadSandCone || undefined,
          controlObra: lastPayloadObra || undefined
        },
        resultados: {
          curva: lastCurva || undefined,
          conoArena: lastSandCone || undefined,
          controlObra: lastControl || undefined
        },
        warnings: lastWarnings
      };
    }
  });

  const tbody = el("tbody");
  function renderRows() {
    clearNode(tbody);
    proctorRows.forEach((row, idx) => {
      const mkNum = (field, step = "0.01") => createDecimalInput({
        className: "table-input",
        value: row[field] ?? "",
        step,
        style: { width: "85px", textAlign: "center" },
        onInput: (e) => { row[field] = parseOptionalNumber(e.target.value); }
      });
      const btnDel = el("button", {
        type: "button",
        className: "btn btn-secondary btn-xs",
        text: "✖",
        onClick: () => {
          if (proctorRows.length <= 3) return;
          proctorRows.splice(idx, 1);
          renderRows();
        }
      });
      tbody.appendChild(el("tr", {}, [
        el("td", { text: `#${idx + 1}` }),
        el("td", {}, [mkNum("pMoldeSueloAguaG", "1")]),
        el("td", {}, [mkNum("pMoldeG", "1")]),
        el("td", {}, [mkNum("humedadPct", "0.01")]),
        el("td", {}, [btnDel])
      ]));
    });
  }

  // Sección B — Cono de Arena (referencia Proctor siempre editable para certificado externo)
  const sandRefBadge = el("span", {
    id: "sandConeProctorSyncBadge",
    className: "suelos-proctor-sync-badge is-manual",
    text: "Referencia Proctor manual / certificado externo"
  });
  const btnSyncSandRef = el("button", {
    type: "button",
    id: "btnSyncSandRefFromProctor",
    className: "btn btn-secondary btn-xs",
    text: "🔗 Tomar γd,max de Sección A",
    disabled: true
  });
  const inSandRefDms = createDecimalInput({
    id: "inputSandRefDms",
    className: "form-input",
    value: "1,940",
    step: "0.001",
    min: "0.1",
    placeholder: "ej. 1,940"
  });
  const inSandRefWopt = createDecimalInput({
    id: "inputSandRefWopt",
    className: "form-input",
    value: "12,2",
    step: "0.1",
    min: "0",
    placeholder: "Opcional (ej. 12,2)"
  });

  const inSandDensity = createDecimalInput({ id: "inputSandDensity", className: "form-input", placeholder: "ej. 1,42", value: "1,42" });
  const inSandConeConst = createDecimalInput({ id: "inputSandConeConst", className: "form-input", placeholder: "ej. 1520", value: "1520" });
  const inSandInitial = createDecimalInput({ id: "inputSandInitial", className: "form-input", placeholder: "ej. 6000", value: "6000" });
  const inSandRemaining = createDecimalInput({ id: "inputSandRemaining", className: "form-input", placeholder: "ej. 2100", value: "2100" });
  const inSandFinalHidden = el("input", {
    type: "hidden",
    id: "inputSandFinal",
    value: "2100",
    "data-workspace-ignore": "1"
  });
  const inSoilExtracted = createDecimalInput({ id: "inputSoilExtracted", className: "form-input", placeholder: "ej. 3450", value: "3450" });
  const inSoilExtractedDry = createDecimalInput({ id: "inputSoilExtractedDry", className: "form-input", placeholder: "Opcional (ej. 3094,2)" });
  const inSoilSiteMoisture = createDecimalInput({ id: "inputSoilSiteMoisture", className: "form-input", placeholder: "ej. 11,5", value: "11,5" });
  const inReqCompaction = createDecimalInput({ id: "inputReqCompaction", className: "form-input", placeholder: "ej. 95,0", value: "95,0" });

  inSandRemaining.addEventListener("input", () => {
    inSandFinalHidden.value = inSandRemaining.value;
  });

  const syncMoistureFromDryMass = () => {
    const mHum = parseOptionalNumber(inSoilExtracted.value);
    const mSec = parseOptionalNumber(inSoilExtractedDry.value);
    if (mHum !== undefined && mSec !== undefined && mSec > 0 && mHum >= mSec) {
      const wPct = ((mHum - mSec) / mSec) * 100.0;
      inSoilSiteMoisture.value = formatNum(wPct, 2);
    }
  };
  inSoilExtractedDry.addEventListener("input", syncMoistureFromDryMass);
  inSoilExtracted.addEventListener("input", syncMoistureFromDryMass);

  const setRefBadgeState = (linked) => {
    sandRefLinkedToProctor = Boolean(linked);
    if (sandRefLinkedToProctor) {
      sandRefBadge.textContent = "Vinculado con Sección A (editable para certificado externo)";
      sandRefBadge.classList.remove("is-manual");
    } else {
      sandRefBadge.textContent = "Referencia Proctor manual / certificado externo";
      sandRefBadge.classList.add("is-manual");
    }
  };

  inSandRefDms.addEventListener("input", () => setRefBadgeState(false));
  inSandRefWopt.addEventListener("input", () => setRefBadgeState(false));

  // Control alternativo por testigo cilíndrico (plegado)
  const inObraRefMax = createDecimalInput({ id: "suelosObraRefMax", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 1,75 · > 0" });
  const inObraD = createDecimalInput({ id: "suelosObraD", className: "form-input", step: "0.1", min: "0", placeholder: "ej. 6,0 · > 0" });
  const inObraH = createDecimalInput({ id: "suelosObraH", className: "form-input", step: "0.1", min: "0", placeholder: "ej. 10,0 · > 0" });
  const inObraPNat = createDecimalInput({ id: "suelosObraPNat", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 534,94 · > 0" });
  const inObraPerdida = createDecimalInput({ id: "suelosObraPerdida", className: "form-input", step: "0.01", min: "0", placeholder: "ej. 63,0 · >= 0" });
  const inObraExig = createDecimalInput({ id: "suelosObraExig", className: "form-input", value: "95", step: "0.5", min: "50", max: "105", placeholder: "ej. 95,0 · 50–105%" });

  const displayCompactionPct = el("strong", { id: "displayCompactionPct", style: { fontSize: "1.4rem", color: "#10b981" }, text: "—" });
  const verdictCompactionBanner = el("div", {
    id: "verdictCompactionBanner",
    style: {
      padding: "8px 12px",
      borderRadius: "6px",
      background: "rgba(148,163,184,0.12)",
      border: "1px solid var(--border-color)",
      color: "var(--text-muted)",
      fontWeight: "bold",
      fontSize: "0.8rem",
      textAlign: "center",
      marginBottom: "10px"
    },
    text: "Completá los datos y presioná Evaluar Compactación."
  });
  const valHoleVol = el("strong", { id: "valHoleVol", text: "—" });
  const valWetDens = el("strong", { id: "valWetDens", text: "—" });
  const valDryDens = el("strong", { id: "valDryDens", text: "—" });
  const valRefDms = el("strong", { id: "valRefDms", text: "—" });
  const valSiteMoistureDelta = el("strong", { id: "valSiteMoistureDelta", text: "—" });

  function getActiveFieldOverlay() {
    return lastSandCone || lastControl || null;
  }

  function applyProctorRefToSectionB(curva) {
    if (!curva) return;
    inSandRefDms.value = formatNum(curva.gammaDMaxGcm3, 3);
    inSandRefWopt.value = formatNum(curva.wOptPct, 2);
    inObraRefMax.value = formatNum(curva.gammaDMaxGcm3, 3);
    btnSyncSandRef.disabled = false;
    setRefBadgeState(true);
    if (typeof window !== "undefined") {
      window.lastProctorResult = {
        densidad_maxima_seca_dms: curva.gammaDMaxGcm3,
        humedad_optima_w_opt: curva.wOptPct
      };
    }
  }

  btnSyncSandRef.addEventListener("click", () => {
    if (!lastCurva) return;
    applyProctorRefToSectionB(lastCurva);
    renderStatusBox(statusSandConeBox, {
      successMsg: `Referencia Proctor vinculada desde Sección A (γd,max = ${formatNum(lastCurva.gammaDMaxGcm3, 3)} g/cm³, w_opt = ${formatNum(lastCurva.wOptPct, 2)}%).`
    });
  });

  function renderProctorKPIs() {
    if (!lastCurva) {
      clearNode(kpiProctorBox);
      return;
    }
    const gd = displayDensity(lastCurva.gammaDMaxGcm3, selUnit.value);
    renderKpiGrid(kpiProctorBox, [
      { label: "Densidad Seca Máxima (γd_max)", value: gd.value, unit: gd.unit, tone: "ok" },
      { label: "Humedad Óptima (w_opt)", value: formatNum(lastCurva.wOptPct, 2), unit: "%", tone: "accent" },
      {
        label: "Molde / Energía",
        value: `${lastCurva.configuracion.volumenMoldeCm3} cm³`,
        subtext: `${lastCurva.configuracion.capas} capas × ${lastCurva.configuracion.golpesPorCapa} golpes`
      }
    ]);
    renderProctorChart(proctorCanvas, lastCurva, getActiveFieldOverlay(), selUnit.value);
  }

  function renderSandConeKPIs(res) {
    if (!res) return;
    const isApproved = Boolean(res.aprobado);
    displayCompactionPct.textContent = `${formatNum(res.gradoCompactacionPct, 1)}%`;
    displayCompactionPct.style.color = isApproved ? "#10b981" : "#ef4444";

    verdictCompactionBanner.textContent = isApproved
      ? `✅ APROBADO (Alcanzó ${formatNum(res.gradoCompactacionPct, 1)}% vs ${formatNum(res.exigenciaPct, 1)}% exigido)`
      : `❌ NO CONFORME (${formatNum(res.gradoCompactacionPct, 1)}% inferior al ${formatNum(res.exigenciaPct, 1)}% exigido)`;
    verdictCompactionBanner.style.background = isApproved ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)";
    verdictCompactionBanner.style.borderColor = isApproved ? "#10b981" : "#ef4444";
    verdictCompactionBanner.style.color = isApproved ? "#10b981" : "#ef4444";

    const wetDisp = displayDensity(res.gammaHumedaGcm3, selUnit.value);
    const dryDisp = displayDensity(res.gammaDObraGcm3, selUnit.value);
    const refDisp = displayDensity(res.gammaDMaxGcm3, selUnit.value);

    valHoleVol.textContent = `${formatNum(res.volumenHoyoCm3, 1)} cm³`;
    valWetDens.textContent = `${wetDisp.value} ${wetDisp.unit}`;
    valDryDens.textContent = `${dryDisp.value} ${dryDisp.unit}`;
    valRefDms.textContent = `${refDisp.value} ${refDisp.unit}`;

    if (res.deltaWOptPct !== null && res.deltaWOptPct !== undefined) {
      const sign = res.deltaWOptPct >= 0 ? "+" : "";
      valSiteMoistureDelta.textContent = `${formatNum(res.humedadObraPct, 2)}% (${sign}${formatNum(res.deltaWOptPct, 2)}% vs w_opt)`;
    } else {
      valSiteMoistureDelta.textContent = `${formatNum(res.humedadObraPct, 2)}%`;
    }
    if (lastCurva) renderProctorChart(proctorCanvas, lastCurva, getActiveFieldOverlay(), selUnit.value);
  }

  function renderControlKPIs() {
    if (!lastControl) {
      clearNode(kpiObraBox);
      clearNode(dictamenBox);
      return;
    }
    const go = displayDensity(lastControl.gammaDObraGcm3, selUnit.value);
    const gm = displayDensity(lastControl.gammaDMaxGcm3, selUnit.value);
    renderKpiGrid(kpiObraBox, [
      { label: "Densidad Seca en Obra (γd_obra)", value: go.value, unit: go.unit },
      { label: "Referencia Proctor (γd_max)", value: gm.value, unit: gm.unit },
      { label: "Grado de Compactación (GC)", value: formatNum(lastControl.gradoCompactacionPct, 2), unit: "%", subtext: `Exigencia >= ${lastControl.exigenciaPct}%`, tone: lastControl.aprobado ? "ok" : "danger" },
      { label: "Peso Seco / Humedad", value: `${formatNum(lastControl.pSecG, 2)} g`, subtext: lastControl.humedadObraPct !== null ? `w = ${formatNum(lastControl.humedadObraPct, 2)}%` : "" }
    ]);

    clearNode(dictamenBox);
    dictamenBox.appendChild(
      el("div", {
        className: `suelos-verdict-banner ${lastControl.aprobado ? "aprobado" : "rechazado"}`,
        text: `${lastControl.dictamen} — GC = ${formatNum(lastControl.gradoCompactacionPct, 2)}% (Exigido ${lastControl.exigenciaPct}%)`
      })
    );
    if (lastCurva) renderProctorChart(proctorCanvas, lastCurva, getActiveFieldOverlay(), selUnit.value);
  }

  selUnit.addEventListener("change", () => {
    renderProctorKPIs();
    if (lastSandCone) renderSandConeKPIs(lastSandCone);
    renderControlKPIs();
  });

  async function runProctorCurve() {
    const puntos = proctorRows
      .filter((r) => r.pMoldeSueloAguaG !== undefined && r.pMoldeG !== undefined && r.humedadPct !== undefined)
      .map((r) => ({ pMoldeSueloAguaG: r.pMoldeSueloAguaG, pMoldeG: r.pMoldeG, humedadPct: r.humedadPct }));

    const payload = {
      opciones: {
        preset: selPreset.value,
        volumenMoldeCm3: parseOptionalNumber(inVolMolde.value),
        golpesPorCapa: parseOptionalNumber(inGolpes.value),
        capas: parseOptionalNumber(inCapas.value),
        gammaSGcm3: parseOptionalNumber(inGammaS.value)
      },
      puntos
    };

    renderStatusBox(statusProctorBox, { loading: true });
    const res = await calcularProctor(payload);
    if (!res.ok || !res.data?.curva) {
      lastCurva = null;
      lastPayloadCurva = null;
      btnSyncSandRef.disabled = true;
      if (!lastSandCone && !lastControl) saveBar.disable();
      clearNode(kpiProctorBox);
      renderStatusBox(statusProctorBox, { errors: res.errors, warnings: res.warnings });
      return;
    }

    lastCurva = res.data.curva;
    lastPayloadCurva = payload;
    lastWarnings = res.warnings || [];
    saveBar.enable();
    applyProctorRefToSectionB(lastCurva);
    renderStatusBox(statusProctorBox, {
      warnings: res.warnings,
      successMsg: `Curva Proctor ajustada: γd_max = ${formatNum(lastCurva.gammaDMaxGcm3, 3)} g/cm³, w_opt = ${formatNum(lastCurva.wOptPct, 2)}% (vinculado a Sección B).`
    });
    renderProctorKPIs();
  }

  function calcSandConeFallback(p) {
    const arenaEnHoyo = (p.arena_inicial_g - p.arena_sobrante_g) - p.constante_cono_g;
    if (arenaEnHoyo <= 0) throw new Error("La masa de arena en el hoyo es negativa o cero.");
    const volHoyo = arenaEnHoyo / p.arena_patron_densidad_g_cm3;
    const densHum = p.suelo_humedo_extraido_g / volHoyo;
    const densSeca = densHum / (1.0 + p.humedad_sitio_pct / 100.0);
    const gc = (densSeca / p.dms_proctor_referencia) * 100.0;
    const ok = gc >= p.exigencia_compactacion_pct;
    return {
      volumen_hoyo_cm3: Number(volHoyo.toFixed(1)),
      densidad_humeda_g_cm3: Number(densHum.toFixed(3)),
      densidad_seca_g_cm3: Number(densSeca.toFixed(3)),
      humedad_sitio_pct: Number(p.humedad_sitio_pct.toFixed(2)),
      dms_proctor_referencia: Number(p.dms_proctor_referencia.toFixed(3)),
      grado_compactacion_pct: Number(gc.toFixed(1)),
      exigencia_compactacion_pct: p.exigencia_compactacion_pct,
      dictamen: ok ? "APROBADO" : "NO CONFORME (Requiere mayor energía de compactación)"
    };
  }

  async function runSandCone() {
    inSandFinalHidden.value = inSandRemaining.value;
    syncMoistureFromDryMass();

    const refDms = parseOptionalNumber(inSandRefDms.value);
    const refWopt = parseOptionalNumber(inSandRefWopt.value);
    const sandDens = parseOptionalNumber(inSandDensity.value);
    const coneConst = parseOptionalNumber(inSandConeConst.value);
    const sandInit = parseOptionalNumber(inSandInitial.value);
    const sandRem = parseOptionalNumber(inSandRemaining.value);
    const soilWet = parseOptionalNumber(inSoilExtracted.value);
    const siteMoist = parseOptionalNumber(inSoilSiteMoisture.value);
    const reqGc = parseOptionalNumber(inReqCompaction.value);

    const errs = [];
    if (!refDms || refDms <= 0) errs.push("Ingresá una densidad seca máxima Proctor (γd,max) de referencia > 0.");
    if (!sandDens || sandDens <= 0) errs.push("Ingresá la densidad de arena patrón > 0.");
    if (coneConst === undefined || coneConst < 0) errs.push("Ingresá la constante del cono (>= 0).");
    if (sandInit === undefined || sandRem === undefined || sandInit <= sandRem) errs.push("La masa inicial de arena debe ser mayor que la sobrante.");
    if (!soilWet || soilWet <= 0) errs.push("Ingresá la masa de suelo húmedo extraído > 0.");
    if (siteMoist === undefined || siteMoist < 0) errs.push("Ingresá la humedad in situ w (%) >= 0.");
    if (!reqGc || reqGc <= 0) errs.push("Ingresá la exigencia mínima GC (%) > 0.");

    if (errs.length > 0) {
      lastSandCone = null;
      lastPayloadSandCone = null;
      if (!lastCurva && !lastControl) saveBar.disable();
      renderStatusBox(statusSandConeBox, { errors: errs });
      return null;
    }

    const payload = {
      arena_patron_densidad_g_cm3: sandDens,
      constante_cono_g: coneConst,
      arena_inicial_g: sandInit,
      arena_sobrante_g: sandRem,
      suelo_humedo_extraido_g: soilWet,
      humedad_sitio_pct: siteMoist,
      dms_proctor_referencia: refDms,
      exigencia_compactacion_pct: reqGc
    };

    renderStatusBox(statusSandConeBox, { loading: true });
    let rawRes = null;
    try {
      const resp = await fetch("/api/geotecnia/cono-arena/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      rawRes = json.data;
    } catch {
      try {
        rawRes = calcSandConeFallback(payload);
      } catch (calcErr) {
        lastSandCone = null;
        lastPayloadSandCone = null;
        if (!lastCurva && !lastControl) saveBar.disable();
        renderStatusBox(statusSandConeBox, { errors: [calcErr?.message || "No se pudo evaluar Cono de Arena."] });
        return null;
      }
    }

    const aprobado = String(rawRes.dictamen || "").includes("APROBADO");
    const deltaW = refWopt !== undefined ? Number((rawRes.humedad_sitio_pct - refWopt).toFixed(2)) : null;
    lastSandCone = {
      volumenHoyoCm3: rawRes.volumen_hoyo_cm3,
      gammaHumedaGcm3: rawRes.densidad_humeda_g_cm3,
      gammaDObraGcm3: rawRes.densidad_seca_g_cm3,
      humedadObraPct: rawRes.humedad_sitio_pct,
      gammaDMaxGcm3: rawRes.dms_proctor_referencia,
      wOptRefPct: refWopt !== undefined ? refWopt : null,
      deltaWOptPct: deltaW,
      gradoCompactacionPct: rawRes.grado_compactacion_pct,
      exigenciaPct: rawRes.exigencia_compactacion_pct,
      aprobado,
      dictamen: rawRes.dictamen
    };
    lastPayloadSandCone = {
      ...payload,
      w_opt_referencia_pct: refWopt !== undefined ? refWopt : null,
      suelo_seco_extraido_g: parseOptionalNumber(inSoilExtractedDry.value) ?? null,
      fuente_proctor: sandRefLinkedToProctor ? "seccion_a" : "manual_externo"
    };
    if (typeof window !== "undefined") {
      window.lastSandConeResult = rawRes;
    }

    saveBar.enable();
    renderStatusBox(statusSandConeBox, {
      successMsg: `Cono de Arena evaluado (${sandRefLinkedToProctor ? "Proctor Sección A" : "referencia manual"}): GC = ${formatNum(lastSandCone.gradoCompactacionPct, 1)}% — ${aprobado ? "APROBADO" : "NO CONFORME"}.`
    });
    renderSandConeKPIs(lastSandCone);
    return rawRes;
  }

  if (typeof window !== "undefined") {
    window.calculateSandCone = runSandCone;
  }

  async function runControlObra() {
    const ctrl = {};
    const gmax = parseOptionalNumber(inObraRefMax.value);
    const d = parseOptionalNumber(inObraD.value);
    const h = parseOptionalNumber(inObraH.value);
    const pnat = parseOptionalNumber(inObraPNat.value);
    const perd = parseOptionalNumber(inObraPerdida.value);
    const exig = parseOptionalNumber(inObraExig.value);
    if (gmax !== undefined) ctrl.gammaDMaxGcm3 = gmax;
    if (d !== undefined) ctrl.diametroCm = d;
    if (h !== undefined) ctrl.alturaCm = h;
    if (pnat !== undefined) ctrl.pNatG = pnat;
    if (perd !== undefined) ctrl.perdidaAguaG = perd;
    if (exig !== undefined) ctrl.exigenciaPct = exig;

    renderStatusBox(statusObraBox, { loading: true });
    const res = await calcularProctor({ controlObra: ctrl });
    if (!res.ok || !res.data?.controlObra) {
      lastControl = null;
      lastPayloadObra = null;
      if (!lastCurva && !lastSandCone) saveBar.disable();
      clearNode(kpiObraBox);
      clearNode(dictamenBox);
      renderStatusBox(statusObraBox, { errors: res.errors, warnings: res.warnings });
      return;
    }
    lastControl = res.data.controlObra;
    lastPayloadObra = ctrl;
    lastWarnings = Array.from(new Set([...lastWarnings, ...(res.warnings || [])]));
    saveBar.enable();
    renderStatusBox(statusObraBox, {
      warnings: res.warnings,
      successMsg: `Control por testigo cilíndrico evaluado: ${lastControl.dictamen}`
    });
    renderControlKPIs();
  }

  const btnEj = el("button", {
    type: "button",
    id: "btnLoadEjemploProctor",
    className: "btn btn-secondary btn-xs",
    text: "Cargar ejemplo del ensayo",
    onClick: async () => {
      const bundle = await getEjemplos();
      if (!bundle.ok) return renderStatusBox(statusProctorBox, { errors: bundle.errors });
      const ex = bundle.data.ejemplos.proctor;
      selPreset.value = ex.opciones.preset || "UNE_NORMAL";
      inVolMolde.value = String(ex.opciones.volumenMoldeCm3);
      inGolpes.value = String(ex.opciones.golpesPorCapa);
      inCapas.value = String(ex.opciones.capas);
      inGammaS.value = String(ex.opciones.gammaSGcm3);
      proctorRows = (ex.puntos || []).map((p) => ({ ...p }));
      renderRows();

      const c = ex.controlObra;
      inObraRefMax.value = String(c.gammaDMaxGcm3);
      inObraD.value = String(c.diametroCm);
      inObraH.value = String(c.alturaCm);
      inObraPNat.value = String(c.pNatG);
      inObraPerdida.value = String(c.perdidaAguaG);
      inObraExig.value = String(c.exigenciaPct);

      inSandRefDms.value = formatNum(c.gammaDMaxGcm3, 3);
      inSandRefWopt.value = "15,2";
      setRefBadgeState(false);

      lastCurva = null;
      lastSandCone = null;
      lastControl = null;
      btnSyncSandRef.disabled = true;
      saveBar.disable();
      renderStatusBox(statusProctorBox, { successMsg: "Ejemplo Proctor y Control en Obra cargado. Ajustá la curva para vincularla a Sección B." });
    }
  });

  const activeProcStd = window.HormigonProjectConfig?.getTabStandard?.("suelos") || "AR";
  const initialProcMeta = getProctorNormLabels(activeProcStd);

  const { section: panelCurva, body: bodyCurva } = createPanelShell(
    "⚖️",
    initialProcMeta.mod6ATitle,
    "Sección A — Laboratorio: ajuste parabólico y curva ZAV para obtener γd,max y w_opt.",
    [selUnit, btnEj]
  );
  const procTitleEl = panelCurva.querySelector(".panel-header h2");
  if (procTitleEl) procTitleEl.id = "titleSuelosProctor6A";

  renderRows();
  const table = el("table", { className: "data-table", style: { width: "100%", fontSize: "0.75rem", textAlign: "center" } }, [
    el("thead", {}, [el("tr", {}, [el("th", { text: "Punto" }), el("th", { text: "P_molde + suelo húmedo (g)" }), el("th", { text: "P_molde (g)" }), el("th", { text: "Humedad w (%)" }), el("th", { text: "Acción" })])]),
    tbody
  ]);

  bodyCurva.append(
    el("div", { className: "suelos-form-grid" }, [
      makeField("Preset de Norma:", selPreset, "suelosProcPreset"),
      makeField("Volumen Molde (cm³):", inVolMolde, "suelosProcVolMolde"),
      makeField("Golpes / capa:", inGolpes, "suelosProcGolpes"),
      makeField("Capas:", inCapas, "suelosProcCapas"),
      makeField("Densidad partículas γs (ZAV):", inGammaS, "suelosProcGammaS")
    ]),
    el("div", { className: "geo-card-surface", style: { padding: "12px", marginBottom: "12px" } }, [
      el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" } }, [
        el("strong", { text: "Determinaciones de Compactación", style: { fontSize: "0.82rem" } }),
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-xs",
          text: "➕ Agregar punto",
          onClick: () => {
            proctorRows.push({ pMoldeSueloAguaG: 7050, pMoldeG: 5230, humedadPct: 19.5 });
            renderRows();
          }
        })
      ]),
      el("div", { className: "table-responsive" }, [table])
    ]),
    el("div", { style: { marginBottom: "12px" } }, [
      el("button", {
        type: "button",
        id: "btnCalcSuelosProctor",
        className: "btn btn-primary",
        text: "⚖️ Ajustar Curva Proctor",
        onClick: runProctorCurve
      })
    ]),
    statusProctorBox,
    kpiProctorBox,
    el("div", { className: "geo-card-surface suelos-chart-card", style: { marginTop: "12px" } }, [
      el("h4", { text: "Curva Proctor (w vs γd) marcando γd_max, w_opt y control in situ" }),
      el("div", { className: "suelos-chart-box", style: { height: "270px" } }, [proctorCanvas])
    ])
  );

  const { section: panelObra, body: bodyObra } = createPanelShell(
    "🎯",
    initialProcMeta.sandConeTitle,
    "Evalúa el grado de compactación GC (%) in situ. Tomá γd,max/w_opt de Sección A o ingresá un certificado Proctor externo."
  );
  const sandTitleEl = panelObra.querySelector(".panel-header h2");
  if (sandTitleEl) sandTitleEl.id = "titleLegacySandCone";

  const proctorRefCard = el("div", { className: "suelos-proctor-ref-banner" }, [
    el("div", { className: "suelos-proctor-ref-head" }, [
      sandRefBadge,
      btnSyncSandRef
    ]),
    el("div", { className: "suelos-form-grid", style: { marginBottom: 0 } }, [
      makeField("γd,max de referencia (g/cm³):", inSandRefDms, "inputSandRefDms"),
      makeField("Humedad óptima w_opt (%, opc.):", inSandRefWopt, "inputSandRefWopt")
    ])
  ]);

  const sandConeResultsSection = el("div", { id: "sandConeResultsSection", className: "geo-card-surface", style: { padding: "12px", marginTop: "10px" } }, [
    el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" } }, [
      el("span", { style: { fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: "700" }, text: "GRADO DE COMPACTACIÓN (GC%):" }),
      displayCompactionPct
    ]),
    verdictCompactionBanner,
    el("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "8px", fontSize: "0.74rem" } }, [
      el("div", {}, [el("span", { style: { color: "var(--text-muted)" }, text: "Volumen Hoyo: " }), valHoleVol]),
      el("div", {}, [el("span", { style: { color: "var(--text-muted)" }, text: "Densidad Húmeda: " }), valWetDens]),
      el("div", {}, [el("span", { style: { color: "var(--text-muted)" }, text: "Densidad Seca Campo: " }), valDryDens]),
      el("div", {}, [el("span", { style: { color: "var(--text-muted)" }, text: "DMS Referencia: " }), valRefDms]),
      el("div", {}, [el("span", { style: { color: "var(--text-muted)" }, text: "Humedad In Situ: " }), valSiteMoistureDelta])
    ])
  ]);

  const detailsCilindrico = el("details", { id: "detailsProctorCilindrico", className: "bauhaus-details", style: { marginTop: "14px" } }, [
    el("summary", { className: "bauhaus-details-summary", text: "Control alternativo por Testigo Cilíndrico / Anillo Volumétrico ▾" }),
    el("div", { style: { paddingTop: "12px" } }, [
      el("div", { className: "suelos-form-grid" }, [
        makeField("γd_max Referencia (g/cm³):", inObraRefMax, "suelosObraRefMax"),
        makeField("Diámetro testigo D (cm):", inObraD, "suelosObraD"),
        makeField("Altura testigo h (cm):", inObraH, "suelosObraH"),
        makeField("Peso Natural P_nat (g):", inObraPNat, "suelosObraPNat"),
        makeField("Pérdida de agua por secado (g):", inObraPerdida, "suelosObraPerdida"),
        makeField("Exigencia mínima GC (%):", inObraExig, "suelosObraExig")
      ]),
      el("div", { style: { marginBottom: "12px" } }, [
        el("button", {
          type: "button",
          id: "btnCalcSuelosControlObra",
          className: "btn btn-secondary",
          text: "🎯 Evaluar Testigo Cilíndrico",
          onClick: runControlObra
        })
      ]),
      statusObraBox,
      dictamenBox,
      kpiObraBox
    ])
  ]);

  bodyObra.append(
    proctorRefCard,
    el("div", { className: "suelos-form-grid" }, [
      makeField("Densidad Arena Patrón (g/cm³):", inSandDensity, "inputSandDensity"),
      makeField("Constante del Cono (g):", inSandConeConst, "inputSandConeConst"),
      makeField("Masa Arena Inicial (g):", inSandInitial, "inputSandInitial"),
      makeField("Masa Arena Final / Sobrante (g):", inSandRemaining, "inputSandRemaining"),
      makeField("Masa Suelo Húmedo Extraído (g):", inSoilExtracted, "inputSoilExtracted"),
      makeField("Masa Suelo Seco (g, opc. calcula w%):", inSoilExtractedDry, "inputSoilExtractedDry"),
      makeField("Humedad In Situ w (%):", inSoilSiteMoisture, "inputSoilSiteMoisture"),
      makeField("Exigencia de Pliego GC mínimo (%):", inReqCompaction, "inputReqCompaction")
    ]),
    inSandFinalHidden,
    el("div", { style: { marginBottom: "10px" } }, [
      el("button", {
        type: "button",
        id: "btnCalcSandCone",
        className: "btn btn-primary",
        style: { width: "100%", fontWeight: "bold", padding: "10px" },
        text: "🎯 Evaluar Compactación por Cono de Arena",
        onClick: runSandCone
      })
    ]),
    statusSandConeBox,
    sandConeResultsSection,
    detailsCilindrico
  );

  saveBar.node.style.gridColumn = "1 / -1";
  grid.append(panelCurva, panelObra, saveBar.node);
  container.appendChild(grid);

  return {
    loadFromRecord: (record) => {
      if (!record) return;
      saveBar.setMetadata(record);
      const inp = record.inputs || {};
      const ops = inp.opciones || {};
      selPreset.value = ops.preset || "UNE_NORMAL";
      inVolMolde.value = ops.volumenMoldeCm3 !== undefined ? String(ops.volumenMoldeCm3) : "1000";
      inGolpes.value = ops.golpesPorCapa !== undefined ? String(ops.golpesPorCapa) : "26";
      inCapas.value = ops.capas !== undefined ? String(ops.capas) : "3";
      inGammaS.value = ops.gammaSGcm3 !== undefined ? String(ops.gammaSGcm3) : "2.65";

      if (Array.isArray(inp.puntos) && inp.puntos.length > 0) {
        proctorRows = inp.puntos.map((p) => ({ ...p }));
        renderRows();
      }
      const ca = inp.conoArena || {};
      if (ca.dms_proctor_referencia !== undefined) inSandRefDms.value = formatNum(ca.dms_proctor_referencia, 3);
      if (ca.w_opt_referencia_pct !== null && ca.w_opt_referencia_pct !== undefined) inSandRefWopt.value = formatNum(ca.w_opt_referencia_pct, 2);
      if (ca.arena_patron_densidad_g_cm3 !== undefined) inSandDensity.value = formatNum(ca.arena_patron_densidad_g_cm3, 2);
      if (ca.constante_cono_g !== undefined) inSandConeConst.value = String(ca.constante_cono_g);
      if (ca.arena_inicial_g !== undefined) inSandInitial.value = String(ca.arena_inicial_g);
      if (ca.arena_sobrante_g !== undefined) {
        inSandRemaining.value = String(ca.arena_sobrante_g);
        inSandFinalHidden.value = String(ca.arena_sobrante_g);
      }
      if (ca.suelo_humedo_extraido_g !== undefined) inSoilExtracted.value = String(ca.suelo_humedo_extraido_g);
      if (ca.suelo_seco_extraido_g !== null && ca.suelo_seco_extraido_g !== undefined) inSoilExtractedDry.value = String(ca.suelo_seco_extraido_g);
      if (ca.humedad_sitio_pct !== undefined) inSoilSiteMoisture.value = formatNum(ca.humedad_sitio_pct, 2);
      if (ca.exigencia_compactacion_pct !== undefined) inReqCompaction.value = formatNum(ca.exigencia_compactacion_pct, 1);
      setRefBadgeState(ca.fuente_proctor === "seccion_a");

      const c = inp.controlObra || {};
      inObraRefMax.value = c.gammaDMaxGcm3 !== undefined ? String(c.gammaDMaxGcm3) : "";
      inObraD.value = c.diametroCm !== undefined ? String(c.diametroCm) : "";
      inObraH.value = c.alturaCm !== undefined ? String(c.alturaCm) : "";
      inObraPNat.value = c.pNatG !== undefined ? String(c.pNatG) : "";
      inObraPerdida.value = c.perdidaAguaG !== undefined ? String(c.perdidaAguaG) : "";
      inObraExig.value = c.exigenciaPct !== undefined ? String(c.exigenciaPct) : "95";

      const res = record.resultados || {};
      lastCurva = res.curva || null;
      lastSandCone = res.conoArena || null;
      lastControl = res.controlObra || null;
      lastPayloadCurva = inp.puntos ? { opciones: ops, puntos: inp.puntos } : null;
      lastPayloadSandCone = inp.conoArena || null;
      lastPayloadObra = inp.controlObra || null;
      lastWarnings = record.warnings || [];
      btnSyncSandRef.disabled = !lastCurva;
      if (lastCurva || lastSandCone || lastControl) {
        saveBar.enable();
      }
      renderProctorKPIs();
      if (lastSandCone) renderSandConeKPIs(lastSandCone);
      renderControlKPIs();
    }
  };
}

function formatBearingNum(val, decimals = 2, useThousands = false) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
  const fixed = Number(val).toFixed(decimals);
  const [intPart, decPart] = fixed.split(".");
  const intFmt = useThousands ? intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : intPart;
  return decPart !== undefined ? `${intFmt},${decPart}` : intFmt;
}

// =============================================================================
// MÓDULO AR (CIRSOC 401): SUPERFICIALES (CAP. 3) + PROFUNDAS (CAP. 4)
// FS bloqueado por norma según tipología (con opción de ensayo de carga en profundas)
// =============================================================================
export function mountCirsoc401Panel(container) {
  if (!container) return {};
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: "0" } });

  const superficialesOpts = CIRSOC401_TIPOLOGIAS
    .filter((t) => t.familia === "superficial")
    .map((t) => el("option", { value: t.id, text: t.label }));
  const profundasOpts = CIRSOC401_TIPOLOGIAS
    .filter((t) => t.familia === "profunda")
    .map((t) => el("option", { value: t.id, text: t.label }));

  const selTipoZapata = el("select", { id: "cirsoc401TipoZapata", className: "form-select" }, [
    el("optgroup", { label: "Fundaciones Superficiales (CIRSOC 401 Cap. 3)" }, superficialesOpts),
    el("optgroup", { label: "Fundaciones Profundas (CIRSOC 401 Cap. 4)" }, profundasOpts)
  ]);

  const inB = createDecimalInput({ id: "cirsoc401B", className: "form-input", value: "2,0", min: "0.1", max: "100", step: "0.1", placeholder: "ej. 2,0 · > 0" });
  const inL = createDecimalInput({ id: "cirsoc401L", className: "form-input", value: "3,0", min: "0.1", max: "200", step: "0.1", placeholder: "ej. 3,0 · > 0" });
  const inDf = createDecimalInput({ id: "cirsoc401Df", className: "form-input", value: "1,5", min: "0", max: "30", step: "0.1", placeholder: "ej. 1,5 · ≥ 0" });

  // Factor de Seguridad oculto (bloqueado por norma; cero edición libre)
  const inFs = el("input", { type: "hidden", id: "cirsoc401Fs", value: "3,0", "aria-hidden": "true", tabindex: "-1" });
  const chkEnsayoCarga = el("input", { type: "checkbox", id: "cirsoc401EnsayoCarga" });
  const fsReadonlyText = el("strong", { id: "cirsoc401FsReadonlyVal", text: "FS = 3,0" });
  const fsReadonlySub = el("span", { id: "cirsoc401FsReadonlySub", text: "CIRSOC 401 Cap. 3 · Reglamentario fijo", style: { fontSize: "0.68rem", color: "var(--text-muted)", display: "block" } });
  const fsReadonlyBox = el("div", { id: "cirsoc401FsReadonly", className: "cirsoc401-fs-readonly" }, [
    el("div", { className: "cirsoc401-fs-row" }, [
      el("span", { text: "🔒", "aria-hidden": "true" }),
      fsReadonlyText
    ]),
    fsReadonlySub
  ]);

  const lblB = el("label", { for: "cirsoc401B", text: "Ancho zapata B (m):", style: { fontSize: "0.75rem", fontWeight: "700" } });
  const wrapB = el("div", { className: "form-group" }, [lblB, inB]);

  const lblL = el("label", { for: "cirsoc401L", text: "Largo L (m):", style: { fontSize: "0.75rem", fontWeight: "700" } });
  const wrapL = el("div", { className: "form-group", style: { display: "none" } }, [lblL, inL]);

  const wrapDf = makeField("Profundidad fundación Df (m):", inDf, "cirsoc401Df");

  const wrapEnsayoCarga = el("label", {
    className: "cirsoc401-ensayo-check",
    for: "cirsoc401EnsayoCarga",
    style: { display: "none" }
  }, [
    chkEnsayoCarga,
    el("span", { text: "Cuenta con ensayo de carga en obra (habilita FS = 2,0 en método estático)" })
  ]);

  // Espejos ocultos para compatibilidad con snapshots/tests previos
  const inSptB = el("input", { type: "hidden", id: "cirsoc401SptB", value: "2,0", "aria-hidden": "true", tabindex: "-1", "data-workspace-ignore": "1" });
  const inSptDf = el("input", { type: "hidden", id: "cirsoc401SptDf", value: "1,5", "aria-hidden": "true", tabindex: "-1", "data-workspace-ignore": "1" });
  const inSptFs = el("input", { type: "hidden", id: "cirsoc401SptFs", value: "3,0", "aria-hidden": "true", tabindex: "-1", "data-workspace-ignore": "1" });

  function getActiveFsNorm() {
    return obtenerFsNormativoCirsoc401(selTipoZapata.value, { ensayoCarga: chkEnsayoCarga.checked });
  }

  function syncSharedGeomToMirrors() {
    const fsNorm = getActiveFsNorm();
    inFs.value = String(fsNorm.fsEstatico).replace(".", ",");
    inSptB.value = inB.value;
    inSptDf.value = inDf.value;
    inSptFs.value = inFs.value;
    fsReadonlyText.textContent = fsNorm.familia === "profunda"
      ? `FS estático = ${formatBearingNum(fsNorm.fsEstatico, 1)} · D-Q: FSp = 4,0 / FSf = 1,3`
      : `FS = ${formatBearingNum(fsNorm.fsEstatico, 1)}`;
    fsReadonlySub.textContent = fsNorm.normaRef;
  }

  const { section: secGeom, body: bodyGeom } = createPanelShell(
    "📐",
    "Geometría y Seguridad de la Fundación",
    "Seleccione tipología superficial (Cap. 3) o profunda (Cap. 4). El Factor de Seguridad FS se fija automáticamente según norma CIRSOC 401."
  );
  secGeom.style.gridColumn = "1 / -1";
  bodyGeom.append(
    el("div", { className: "suelos-form-grid" }, [
      el("div", { className: "form-group" }, [
        el("label", { for: "cirsoc401TipoZapata", text: "Tipología de Fundación:", style: { fontSize: "0.75rem", fontWeight: "700" } }),
        selTipoZapata
      ]),
      wrapB,
      wrapL,
      wrapDf,
      el("div", { className: "form-group" }, [
        el("label", { text: "Factor de Seguridad normativo (solo lectura):", style: { fontSize: "0.75rem", fontWeight: "700" } }),
        fsReadonlyBox
      ])
    ]),
    wrapEnsayoCarga,
    inFs,
    inSptB,
    inSptDf,
    inSptFs
  );

  // Bloque A: Analítico estático (Terzaghi en superficiales / Punta + Fuste en profundas)
  const inC = createDecimalInput({ id: "cirsoc401Cohesion", className: "form-input", value: "15,0", min: "0", max: "5000", step: "0.5", placeholder: "ej. 15,0 · ≥ 0" });
  const inPhi = createDecimalInput({ id: "cirsoc401Phi", className: "form-input", value: "30,0", min: "0", max: "50", step: "0.5", placeholder: "ej. 30,0 · 0–50°" });
  const inGamma = createDecimalInput({ id: "cirsoc401Gamma", className: "form-input", value: "18,5", min: "0.1", max: "35", step: "0.1", placeholder: "ej. 18,5 · > 0" });

  const statusTerzBox = el("div", { id: "cirsoc401TerzaghiStatus" });
  const kpiTerzBox = el("div", { id: "cirsoc401TerzaghiKpis" });
  const btnCalcBlockA = el("button", {
    type: "button",
    id: "btnCalcCirsoc401Terzaghi",
    className: "btn btn-primary",
    text: "📐 Calcular Capacidad Portante (Terzaghi)"
  });

  const { section: secTerz, body: bodyTerz } = createPanelShell(
    "📐",
    "CIRSOC 401 · Bloque A: Capacidad Portante Analítica (Terzaghi)",
    "Falla por corte general según geometría compartida. Conversión dual kPa y kg/cm²."
  );

  bodyTerz.append(
    el("div", { className: "suelos-form-grid" }, [
      makeField("Cohesión c (kPa):", inC, "cirsoc401Cohesion"),
      makeField("Ángulo de fricción φ (°):", inPhi, "cirsoc401Phi"),
      makeField("Peso específico γ (kN/m³):", inGamma, "cirsoc401Gamma")
    ]),
    el("div", { style: { marginBottom: "12px" } }, [btnCalcBlockA]),
    statusTerzBox,
    kpiTerzBox
  );

  // Bloque B: SPT Superficial (N60) o Décourt-Quaresma en profundas
  const inSptN60 = createDecimalInput({ id: "cirsoc401SptN60", className: "form-input", value: "20", min: "1", max: "100", step: "1", placeholder: "ej. 20 · 1–100" });
  const selSptTipo = el("select", { id: "cirsoc401SptTipoSuelo", className: "form-select" }, [
    el("option", { value: "granular", text: "Granular — Meyerhof / Bowles (s ≤ 25 mm)" }),
    el("option", { value: "cohesivo", text: "Cohesivo — Terzaghi & Peck (qu ≈ 12,5·N60)" })
  ]);
  const sptSupGrid = el("div", { id: "cirsoc401SptSupGrid", className: "suelos-form-grid" }, [
    makeField("Golpes corregidos N60:", inSptN60, "cirsoc401SptN60"),
    makeField("Comportamiento del suelo:", selSptTipo, "cirsoc401SptTipoSuelo")
  ]);

  const inSptPunta = createDecimalInput({ id: "cirsoc401SptPunta", className: "form-input", value: "25", min: "1", max: "100", step: "1", placeholder: "ej. 25 · 1–100" });
  const inSptFuste = createDecimalInput({ id: "cirsoc401SptFuste", className: "form-input", value: "12", min: "1", max: "100", step: "1", placeholder: "ej. 12 · 1–100" });
  const selDqTipoSuelo = el(
    "select",
    { id: "cirsoc401DqTipoSuelo", className: "form-select" },
    Object.entries(DECOURT_QUARESMA_SOIL_TABLE).map(([k, v]) =>
      el("option", { value: k, text: `${v.label} (C = ${v.cKpa} kPa)` })
    )
  );
  const sptDeepGrid = el("div", { id: "cirsoc401SptDeepGrid", className: "suelos-form-grid", style: { display: "none" } }, [
    makeField("N_SPT en punta:", inSptPunta, "cirsoc401SptPunta"),
    makeField("N_SPT medio en fuste:", inSptFuste, "cirsoc401SptFuste"),
    makeField("Tipo de suelo (D-Q):", selDqTipoSuelo, "cirsoc401DqTipoSuelo")
  ]);

  const statusSptBox = el("div", { id: "cirsoc401SptStatus" });
  const kpiSptBox = el("div", { id: "cirsoc401SptKpis" });
  const noteSptEl = el("p", {
    id: "cirsoc401SptNote",
    className: "text-muted",
    style: { fontSize: "0.75rem", marginTop: "10px", lineHeight: "1.45" }
  });
  const btnCalcBlockB = el("button", {
    type: "button",
    id: "btnCalcCirsoc401Spt",
    className: "btn btn-primary",
    text: "🔨 Estimar q_adm por SPT"
  });

  const { section: secSpt, body: bodySpt } = createPanelShell(
    "🔨",
    "CIRSOC 401 · Bloque B: Correlación Orientativa por Ensayo SPT (N60)",
    "Estimación rápida para suelos granulares (Meyerhof/Bowles) y cohesivos (Terzaghi & Peck) usando B, Df y FS normativo."
  );

  bodySpt.append(
    sptSupGrid,
    sptDeepGrid,
    el("div", { style: { marginBottom: "12px" } }, [btnCalcBlockB]),
    statusSptBox,
    kpiSptBox,
    noteSptEl
  );

  function updatePanelTitles(tip) {
    const titleA = secTerz.querySelector(".panel-header h2, .panel-header h3");
    const titleB = secSpt.querySelector(".panel-header h2, .panel-header h3");
    if (tip.familia === "profunda") {
      if (titleA) titleA.textContent = "CIRSOC 401 · Bloque A: Capacidad Estática (Punta Qp + Fuste Qs)";
      if (titleB) titleB.textContent = "CIRSOC 401 · Bloque B: Correlación SPT (Décourt-Quaresma)";
      btnCalcBlockA.textContent = "📐 Calcular Carga Admisible Estática (kN / t)";
      btnCalcBlockB.textContent = "🔨 Calcular Décourt-Quaresma (kN / t)";
    } else {
      if (titleA) titleA.textContent = "CIRSOC 401 · Bloque A: Capacidad Portante Analítica (Terzaghi)";
      if (titleB) titleB.textContent = "CIRSOC 401 · Bloque B: Correlación Orientativa por Ensayo SPT (N60)";
      btnCalcBlockA.textContent = "📐 Calcular Capacidad Portante (Terzaghi)";
      btnCalcBlockB.textContent = "🔨 Estimar q_adm por SPT";
    }
  }

  function applyTipologiaLayout({ allowDefaultDimensionAdjust = false } = {}) {
    const tip = obtenerTipologiaCirsoc401(selTipoZapata.value);
    const isDeep = tip.familia === "profunda";
    const needsL = isDeep || tip.id === "rectangular" || tip.id === "platea";
    const isRestoringNow = typeof window !== "undefined" && Boolean(window.HormigonWorkspace?.isRestoring?.());

    if (isDeep) {
      lblB.textContent = "Diámetro D (m):";
      lblL.textContent = "Longitud empotrada L (m):";
      if (allowDefaultDimensionAdjust && !isRestoringNow) {
        if (parseOptionalNumber(inB.value) >= 1.5) inB.value = "0,6";
        if (parseOptionalNumber(inL.value) < 3) inL.value = "8,0";
      }
    } else if (tip.id === "circular") {
      lblB.textContent = "Diámetro D (m):";
    } else if (tip.id === "cuadrada") {
      lblB.textContent = "Lado B (m):";
    } else {
      lblB.textContent = "Ancho B (m):";
      lblL.textContent = "Largo L (m):";
    }

    wrapL.style.display = needsL ? "flex" : "none";
    wrapDf.style.display = isDeep ? "none" : "flex";
    wrapEnsayoCarga.style.display = isDeep ? "flex" : "none";
    sptSupGrid.style.display = isDeep ? "none" : "grid";
    sptDeepGrid.style.display = isDeep ? "grid" : "none";

    updatePanelTitles(tip);
    syncSharedGeomToMirrors();
  }

  let lastBlockA = null;
  let lastBlockB = null;

  function publishLastResult() {
    if (typeof window !== "undefined") {
      window.HormigonCirsoc401LastResult = {
        tipologia: selTipoZapata.value,
        fsNormativo: getActiveFsNorm(),
        bloqueA: lastBlockA,
        bloqueB: lastBlockB
      };
    }
  }

  function runBlockACalc() {
    syncSharedGeomToMirrors();
    const tip = obtenerTipologiaCirsoc401(selTipoZapata.value);
    const fsNorm = getActiveFsNorm();

    if (tip.familia === "profunda") {
      const res = calcularPiloteEstatico({
        tipologia: tip.id,
        diametroM: parseOptionalNumber(inB.value),
        longitudM: parseOptionalNumber(inL.value),
        cKpa: parseOptionalNumber(inC.value),
        phiDeg: parseOptionalNumber(inPhi.value),
        gammaKnM3: parseOptionalNumber(inGamma.value),
        ensayoCarga: chkEnsayoCarga.checked
      });
      if (!res.ok) {
        clearNode(kpiTerzBox);
        renderStatusBox(statusTerzBox, { errors: res.errors, warnings: res.warnings });
        return;
      }
      const d = res.data;
      lastBlockA = d;
      renderStatusBox(statusTerzBox, {
        warnings: res.warnings,
        successMsg: `${d.tipologiaLabel}: Q_adm = ${formatBearingNum(d.qAdmKn, 1)} kN (${formatBearingNum(d.qAdmT, 2)} t) · FS = ${formatBearingNum(d.fs, 1)}.`
      });
      renderKpiGrid(kpiTerzBox, [
        { label: "Resistencia Punta Qp", value: formatBearingNum(d.qpKn, 1), unit: "kN", subtext: `${formatBearingNum(d.qpT, 2)} t · qp = ${formatBearingNum(d.qpKpa, 1)} kPa` },
        { label: "Resistencia Fuste Qs", value: formatBearingNum(d.qsKn, 1), unit: "kN", subtext: `${formatBearingNum(d.qsT, 2)} t · fs = ${formatBearingNum(d.fsUnitKpa, 1)} kPa` },
        { label: "Carga Última Q_ult", value: formatBearingNum(d.qUltKn, 1), unit: "kN", subtext: `${formatBearingNum(d.qUltT, 2)} t` },
        { label: "Carga Admisible Q_adm", value: formatBearingNum(d.qAdmKn, 1), unit: "kN", subtext: `${formatBearingNum(d.qAdmT, 2)} t (FS = ${formatBearingNum(d.fs, 1)})`, tone: "success" }
      ]);
      publishLastResult();
      return;
    }

    const res = calcularTerzaghi({
      tipoZapata: tip.id,
      cKpa: parseOptionalNumber(inC.value),
      phiDeg: parseOptionalNumber(inPhi.value),
      gammaKnM3: parseOptionalNumber(inGamma.value),
      dfM: parseOptionalNumber(inDf.value),
      bM: parseOptionalNumber(inB.value),
      lM: parseOptionalNumber(inL.value),
      fs: fsNorm.fsEstatico
    });
    if (!res.ok) {
      clearNode(kpiTerzBox);
      renderStatusBox(statusTerzBox, { errors: res.errors, warnings: res.warnings });
      return;
    }
    const d = res.data;
    lastBlockA = d;
    if (d.tipoZapata === "platea") {
      renderStatusBox(statusTerzBox, {
        warnings: res.warnings,
        successMsg: `Platea (CIRSOC 401): q_adm,neta = ${formatBearingNum(d.qAdmNetaKpa, 2)} kPa · q_adm,bruta = ${formatBearingNum(d.qAdmBrutaKpa, 2)} kPa.`
      });
      renderKpiGrid(kpiTerzBox, [
        { label: "Factores sc / sγ", value: `${formatBearingNum(d.sc, 2)} / ${formatBearingNum(d.sgamma, 2)}`, subtext: `B/L = ${formatBearingNum(d.ratioBL, 2)}` },
        { label: "Tensión Neta Admisible", value: formatBearingNum(d.qAdmNetaKpa, 2), unit: "kPa", subtext: `${formatBearingNum(d.qAdmNetaKgCm2, 2)} kg/cm² (compensada)`, tone: "success" },
        { label: "Tensión Bruta Admisible", value: formatBearingNum(d.qAdmBrutaKpa, 2), unit: "kPa", subtext: `${formatBearingNum(d.qAdmBrutaKgCm2, 2)} kg/cm² · γ·Df = ${formatBearingNum(d.qSobrecargaKpa, 1)} kPa`, tone: "info" },
        { label: "Carga Última Bruta q_ult", value: formatBearingNum(d.qUltKpa, 2), unit: "kPa", subtext: `FS = ${formatBearingNum(d.fs, 1)} (fijo)` }
      ]);
    } else {
      renderStatusBox(statusTerzBox, {
        warnings: res.warnings,
        successMsg: `CIRSOC 401 / Terzaghi (${d.tipoZapata}): q_adm = ${formatBearingNum(d.qAdmKpa, 2)} kPa (${formatBearingNum(d.qAdmKgCm2, 2)} kg/cm²).`
      });
      renderKpiGrid(kpiTerzBox, [
        { label: "Factores Nc / Nq / Nγ", value: `${formatBearingNum(d.nc, 2)} / ${formatBearingNum(d.nq, 2)} / ${formatBearingNum(d.ngamma, 2)}`, subtext: `sc=${formatBearingNum(d.sc, 2)} · sγ=${formatBearingNum(d.sgamma, 2)}` },
        { label: "Carga Última q_ult", value: formatBearingNum(d.qUltKpa, 2), unit: "kPa", subtext: `${formatBearingNum(d.qUltKgCm2, 2)} kg/cm²` },
        { label: "Presión Admisible q_adm", value: formatBearingNum(d.qAdmKpa, 2), unit: "kPa", subtext: `FS = ${formatBearingNum(d.fs, 1)} (reglamentario)`, tone: "success" },
        { label: "q_adm (Sistema Técnico)", value: formatBearingNum(d.qAdmKgCm2, 2), unit: "kg/cm²", subtext: "1 kg/cm² = 98,0665 kPa", tone: "info" }
      ]);
    }
    publishLastResult();
  }

  function runBlockBCalc() {
    syncSharedGeomToMirrors();
    const tip = obtenerTipologiaCirsoc401(selTipoZapata.value);
    const fsNorm = getActiveFsNorm();

    if (tip.familia === "profunda") {
      const res = calcularPiloteDecourtQuaresma({
        tipologia: tip.id,
        diametroM: parseOptionalNumber(inB.value),
        longitudM: parseOptionalNumber(inL.value),
        nSptPunta: parseOptionalNumber(inSptPunta.value),
        nSptFuste: parseOptionalNumber(inSptFuste.value),
        tipoSuelo: selDqTipoSuelo.value
      });
      if (!res.ok) {
        clearNode(kpiSptBox);
        noteSptEl.textContent = "";
        renderStatusBox(statusSptBox, { errors: res.errors, warnings: res.warnings });
        return;
      }
      const d = res.data;
      lastBlockB = d;
      renderStatusBox(statusSptBox, {
        warnings: res.warnings,
        successMsg: `Décourt-Quaresma (${d.tipoSueloLabel} · ${d.metodo}): Q_adm = ${formatBearingNum(d.qAdmKn, 1)} kN (${formatBearingNum(d.qAdmT, 2)} t).`
      });
      renderKpiGrid(kpiSptBox, [
        { label: "Punta Qp (FSp = 4,0)", value: formatBearingNum(d.qpKn, 1), unit: "kN", subtext: `α=${formatBearingNum(d.alpha, 2)} · Qp/4 = ${formatBearingNum(d.qAdmPuntaKn, 1)} kN` },
        { label: "Fuste Qs (FSf = 1,3)", value: formatBearingNum(d.qsKn, 1), unit: "kN", subtext: `β=${formatBearingNum(d.beta, 2)} · Qs/1,3 = ${formatBearingNum(d.qAdmFusteKn, 1)} kN` },
        { label: "Carga Admisible Q_adm", value: formatBearingNum(d.qAdmKn, 1), unit: "kN", subtext: `${formatBearingNum(d.qAdmT, 2)} t`, tone: "success" },
        { label: "Carga Última Q_ult", value: formatBearingNum(d.qUltKn, 1), unit: "kN", subtext: `${formatBearingNum(d.qUltT, 2)} t`, tone: "info" }
      ]);
      noteSptEl.textContent = d.notaTecnica;
      publishLastResult();
      return;
    }

    const res = calcularSptPortante({
      n60: parseOptionalNumber(inSptN60.value),
      tipoSuelo: selSptTipo.value,
      bM: parseOptionalNumber(inB.value),
      dfM: parseOptionalNumber(inDf.value),
      fs: fsNorm.fsEstatico,
      tipoZapata: tip.id,
      gammaKnM3: parseOptionalNumber(inGamma.value)
    });
    if (!res.ok) {
      clearNode(kpiSptBox);
      noteSptEl.textContent = "";
      renderStatusBox(statusSptBox, { errors: res.errors, warnings: res.warnings });
      return;
    }
    const d = res.data;
    lastBlockB = d;
    renderStatusBox(statusSptBox, {
      warnings: res.warnings,
      successMsg: `Correlación SPT (${d.tipoSuelo}${d.tipoZapata === "platea" ? " · platea" : ""}): q_adm,SPT = ${formatBearingNum(d.qAdmKpa, 2)} kPa (${formatBearingNum(d.qAdmKgCm2, 2)} kg/cm²).`
    });
    const extraKpi = d.tipoZapata === "platea" && d.qAdmBrutaKpa !== null
      ? { label: "q_adm Bruta / Ref. s≤50mm", value: formatBearingNum(d.qAdmBrutaKpa, 1), unit: "kPa", subtext: d.qAdmPlatea50mmKpa ? `s≤50 mm ≈ ${formatBearingNum(d.qAdmPlatea50mmKpa, 1)} kPa` : `γ·Df = ${formatBearingNum(d.qSobrecargaKpa, 1)} kPa` }
      : d.tipoSuelo === "granular"
        ? { label: "Factor de profundidad Fd", value: formatBearingNum(d.fd, 3), subtext: "mín(1 + 0,33·Df/B ; 1,33)" }
        : { label: "Resistencia simple qu / cu", value: `${formatBearingNum(d.quKpa, 1)} / ${formatBearingNum(d.cuKpa, 1)}`, unit: "kPa", subtext: "qu ≈ 12,5·N60 · cu = qu/2" };

    renderKpiGrid(kpiSptBox, [
      { label: d.tipoZapata === "platea" ? "q_adm Neta SPT (kPa)" : "Presión Admisible SPT (kPa)", value: formatBearingNum(d.qAdmKpa, 2), unit: "kPa", tone: "success" },
      { label: "Presión Admisible SPT (kg/cm²)", value: formatBearingNum(d.qAdmKgCm2, 2), unit: "kg/cm²", tone: "info" },
      extraKpi
    ]);
    noteSptEl.textContent = d.notaTecnica;
    publishLastResult();
  }

  btnCalcBlockA.addEventListener("click", runBlockACalc);
  btnCalcBlockB.addEventListener("click", runBlockBCalc);

  selTipoZapata.addEventListener("change", () => {
    applyTipologiaLayout({ allowDefaultDimensionAdjust: true });
    runBlockACalc();
    runBlockBCalc();
  });

  chkEnsayoCarga.addEventListener("change", () => {
    syncSharedGeomToMirrors();
    runBlockACalc();
  });

  [inB, inL, inDf].forEach((node) => {
    const handler = () => {
      syncSharedGeomToMirrors();
      runBlockACalc();
      runBlockBCalc();
    };
    node.addEventListener("input", handler);
    node.addEventListener("change", handler);
  });

  [inC, inPhi, inGamma].forEach((node) => {
    node.addEventListener("change", runBlockACalc);
  });

  [inSptN60, selSptTipo, inSptPunta, inSptFuste, selDqTipoSuelo].forEach((node) => {
    node.addEventListener("change", runBlockBCalc);
  });

  grid.append(secGeom, secTerz, secSpt);
  container.appendChild(grid);

  applyTipologiaLayout();
  runBlockACalc();
  runBlockBCalc();

  return {
    recalculate: () => {
      applyTipologiaLayout();
      runBlockACalc();
      runBlockBCalc();
    }
  };
}

// =============================================================================
// MÓDULO US (IBC TABLE 1806.2): PRESUMPTIVE LOAD-BEARING VALUES + SPT CHECK
// =============================================================================
export function mountIbc1806Panel(container) {
  if (!container) return {};
  clearNode(container);

  const grid = el("div", { className: "workspace-grid", style: { marginTop: "0" } });

  const selClass = el(
    "select",
    { id: "ibc1806SoilClass", className: "form-select" },
    IBC_1806_2_CLASSES.map((item) =>
      el("option", {
        value: item.id,
        text: `${item.label} — ${formatBearingNum(item.psf, 0, true)} psf (${formatBearingNum(item.kpa, 1)} kPa)`
      })
    )
  );
  selClass.value = "sand_silty_clayey";

  const statusIbcBox = el("div", { id: "ibc1806Status" });
  const kpiIbcBox = el("div", { id: "ibc1806Kpis" });

  function runIbcCalc() {
    const res = obtenerPresionIbc1806(selClass.value);
    if (!res.ok) {
      clearNode(kpiIbcBox);
      renderStatusBox(statusIbcBox, { errors: res.errors });
      return;
    }
    const d = res.data;
    renderStatusBox(statusIbcBox, {
      successMsg: `IBC Table 1806.2 · ${d.label}: ${formatBearingNum(d.psf, 0, true)} psf (${formatBearingNum(d.kpa, 1)} kPa).`
    });
    renderKpiGrid(kpiIbcBox, [
      { label: "Allowable Foundation Pressure (psf)", value: formatBearingNum(d.psf, 0, true), unit: "psf", tone: "success" },
      { label: "Allowable Pressure (ksf)", value: formatBearingNum(d.ksf, 2), unit: "ksf", tone: "info" },
      { label: "SI Equivalent (kPa)", value: formatBearingNum(d.kpa, 1), unit: "kPa", subtext: "1 psf = 0,04788 kPa" }
    ]);
  }

  // Bloque B: Verificación rápida SPT (N60)
  const inSptN60 = createDecimalInput({ id: "ibc1806SptN60", className: "form-input", value: "20", min: "1", max: "100", step: "1", placeholder: "e.g. 20 · 1–100" });
  const selSptTipo = el("select", { id: "ibc1806SptTipoSuelo", className: "form-select" }, [
    el("option", { value: "granular", text: "Granular — Meyerhof / Bowles (≤ 1 in)" }),
    el("option", { value: "cohesivo", text: "Cohesive — Terzaghi & Peck" })
  ]);
  const inSptB = createDecimalInput({ id: "ibc1806SptB", className: "form-input", value: "2,0", min: "0.1", max: "50", step: "0.1", placeholder: "e.g. 2,0 · > 0 m" });
  const inSptDf = createDecimalInput({ id: "ibc1806SptDf", className: "form-input", value: "1,5", min: "0", max: "30", step: "0.1", placeholder: "e.g. 1,5 · ≥ 0 m" });
  const inSptFs = createDecimalInput({ id: "ibc1806SptFs", className: "form-input", value: "3,0", min: "1", max: "10", step: "0.1", placeholder: "e.g. 3,0 · ≥ 1,0" });

  const statusSptBox = el("div", { id: "ibc1806SptStatus" });
  const kpiSptBox = el("div", { id: "ibc1806SptKpis" });

  function runIbcSptCalc() {
    const res = calcularSptPortante({
      n60: parseOptionalNumber(inSptN60.value),
      tipoSuelo: selSptTipo.value,
      bM: parseOptionalNumber(inSptB.value),
      dfM: parseOptionalNumber(inSptDf.value),
      fs: parseOptionalNumber(inSptFs.value)
    });
    if (!res.ok) {
      clearNode(kpiSptBox);
      renderStatusBox(statusSptBox, { errors: res.errors, warnings: res.warnings });
      return;
    }
    const d = res.data;
    const presRes = obtenerPresionIbc1806(selClass.value);
    const refPsf = presRes.ok ? presRes.data.psf : null;
    const compText = refPsf !== null
      ? (d.qAdmPsf >= refPsf ? `>= IBC Table 1806.2 (${formatBearingNum(refPsf, 0, true)} psf)` : `< IBC Table 1806.2 (${formatBearingNum(refPsf, 0, true)} psf)`)
      : "";

    renderStatusBox(statusSptBox, {
      warnings: res.warnings,
      successMsg: `SPT Check (${d.tipoSuelo}): ${formatBearingNum(d.qAdmPsf, 0, true)} psf (${formatBearingNum(d.qAdmKpa, 1)} kPa).`
    });
    renderKpiGrid(kpiSptBox, [
      { label: "SPT Allowable Bearing (psf)", value: formatBearingNum(d.qAdmPsf, 0, true), unit: "psf", subtext: compText, tone: "success" },
      { label: "SPT Allowable Bearing (ksf)", value: formatBearingNum(d.qAdmKsf, 2), unit: "ksf" },
      { label: "SPT Allowable Bearing (kPa)", value: formatBearingNum(d.qAdmKpa, 1), unit: "kPa", tone: "info" }
    ]);
  }

  selClass.addEventListener("change", () => {
    runIbcCalc();
    runIbcSptCalc();
  });
  [inSptN60, selSptTipo, inSptB, inSptDf, inSptFs].forEach((node) => {
    node.addEventListener("change", runIbcSptCalc);
  });

  const { section: secIbc, body: bodyIbc } = createPanelShell(
    "🏛️",
    "IBC Table 1806.2 · Presumptive Load-Bearing Values",
    "Allowable vertical foundation pressure for soils and bedrock without detailed lab shear testing (US)."
  );
  bodyIbc.append(
    el("div", { className: "suelos-form-grid" }, [
      makeField("Class of Materials (IBC Table 1806.2):", selClass, "ibc1806SoilClass")
    ]),
    statusIbcBox,
    kpiIbcBox
  );

  const { section: secIbcSpt, body: bodyIbcSpt } = createPanelShell(
    "🔨",
    "Quick SPT N60 Verification (Meyerhof / Bowles)",
    "Cross-check presumptive IBC values against field N60 blow count in psf and kPa."
  );
  bodyIbcSpt.append(
    el("div", { className: "suelos-form-grid" }, [
      makeField("Corrected N60 blow count:", inSptN60, "ibc1806SptN60"),
      makeField("Soil behavior:", selSptTipo, "ibc1806SptTipoSuelo"),
      makeField("Footing width B (m):", inSptB, "ibc1806SptB"),
      makeField("Embedment depth Df (m):", inSptDf, "ibc1806SptDf"),
      makeField("Factor of Safety FS:", inSptFs, "ibc1806SptFs")
    ]),
    el("div", { style: { marginBottom: "12px" } }, [
      el("button", {
        type: "button",
        id: "btnCalcIbc1806Spt",
        className: "btn btn-primary",
        text: "🔨 Verify Bearing by SPT (psf / kPa)",
        onClick: runIbcSptCalc
      })
    ]),
    statusSptBox,
    kpiSptBox
  );

  grid.append(secIbc, secIbcSpt);
  container.appendChild(grid);

  runIbcCalc();
  runIbcSptCalc();

  return { recalculate: () => { runIbcCalc(); runIbcSptCalc(); } };
}

