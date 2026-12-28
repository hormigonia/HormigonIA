/**
 * Tarjetas CIRSOC 200-24 Etapa 4 para 4. Producción y Control (exclusivo perfil AR):
 * 1. Control de Planta, Lotes, Testigos y Madurez (Cap. 4 y 6)
 * 2. Curado, Desencofrado y Recubrimientos / Vida Útil 50–100 años (Cap. 4, 7 y 8)
 * Seguridad: Cero innerHTML y cero <input type="number"> (solo DOM API + inputmode="decimal").
 */

import { registerTabInit } from "../../lib/lazyInit.js";
import {
  calcularFactorAjusteSnCirsoc,
  calcularMadurezCirsoc,
  calcularRecubrimientoNominalCarbonatacion,
  evaluarTestigosLoteNoConformeCirsoc,
  obtenerLimitesLoteCirsoc,
  obtenerPlazoApuntalamientoCirsoc,
  obtenerPlazoCuradoCirsoc,
  obtenerPlazoDesencofradoLateralCirsoc,
  obtenerRecubrimientoEfectivoCirsoc,
  verificarToleranciasPesajeCirsoc
} from "../../lib/cirsoc200_24_produccion_obra.js";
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

function makeSubDivider(title) {
  return el("div", {
    style: {
      margin: "14px 0 10px 0",
      paddingTop: "12px",
      borderTop: "1px dashed var(--border-color)",
      fontSize: "0.82rem",
      fontWeight: "700",
      color: "var(--primary)"
    },
    text: title
  });
}

export function mountProduccionCirsocObraPanel(mountEl) {
  if (!mountEl) return {};
  clearNode(mountEl);

  // ===========================================================================
  // TARJETA 1: CONTROL DE PLANTA, LOTES, TESTIGOS Y MADUREZ (Cap. 4 y 6)
  // ===========================================================================
  // 1A — Tolerancias de pesaje (Tabla 4.7)
  const inCemNom = createDecimalInput({ id: "cirsocPesajeCementoNom", className: "form-input", value: "350", min: "0", max: "2000", step: "5", placeholder: "kg" });
  const inCemMed = createDecimalInput({ id: "cirsocPesajeCementoMed", className: "form-input", value: "352", min: "0", max: "2000", step: "5", placeholder: "kg" });
  const inAdicNom = createDecimalInput({ id: "cirsocPesajeAdicNom", className: "form-input", value: "0", min: "0", max: "1000", step: "1", placeholder: "kg" });
  const inAdicMed = createDecimalInput({ id: "cirsocPesajeAdicMed", className: "form-input", value: "0", min: "0", max: "1000", step: "1", placeholder: "kg" });
  const inArenaNom = createDecimalInput({ id: "cirsocPesajeArenaNom", className: "form-input", value: "780", min: "0", max: "4000", step: "10", placeholder: "kg" });
  const inArenaMed = createDecimalInput({ id: "cirsocPesajeArenaMed", className: "form-input", value: "790", min: "0", max: "4000", step: "10", placeholder: "kg" });
  const inGravaNom = createDecimalInput({ id: "cirsocPesajeGravaNom", className: "form-input", value: "1050", min: "0", max: "4000", step: "10", placeholder: "kg" });
  const inGravaMed = createDecimalInput({ id: "cirsocPesajeGravaMed", className: "form-input", value: "1060", min: "0", max: "4000", step: "10", placeholder: "kg" });
  const inAguaNom = createDecimalInput({ id: "cirsocPesajeAguaNom", className: "form-input", value: "165", min: "0", max: "1000", step: "1", placeholder: "kg / L" });
  const inAguaMed = createDecimalInput({ id: "cirsocPesajeAguaMed", className: "form-input", value: "166", min: "0", max: "1000", step: "1", placeholder: "kg / L" });
  const inAditNom = createDecimalInput({ id: "cirsocPesajeAditNom", className: "form-input", value: "2,80", min: "0", max: "100", step: "0.05", placeholder: "kg / L" });
  const inAditMed = createDecimalInput({ id: "cirsocPesajeAditMed", className: "form-input", value: "2,85", min: "0", max: "100", step: "0.05", placeholder: "kg / L" });

  const statusPesajeBox = el("div", { id: "cirsocPesajeStatus", style: { marginTop: "8px" } });
  const resPesajeBox = el("div", { id: "cirsocPesajeResultados", style: { marginTop: "8px" } });

  function runPesajeCalc() {
    const res = verificarToleranciasPesajeCirsoc(
      {
        cemento: parseOptionalNumber(inCemNom.value) ?? 0,
        adiciones: parseOptionalNumber(inAdicNom.value) ?? 0,
        agregadoFino: parseOptionalNumber(inArenaNom.value) ?? 0,
        agregadoGrueso: parseOptionalNumber(inGravaNom.value) ?? 0,
        agua: parseOptionalNumber(inAguaNom.value) ?? 0,
        aditivos: parseOptionalNumber(inAditNom.value) ?? 0
      },
      {
        cemento: parseOptionalNumber(inCemMed.value) ?? 0,
        adiciones: parseOptionalNumber(inAdicMed.value) ?? 0,
        agregadoFino: parseOptionalNumber(inArenaMed.value) ?? 0,
        agregadoGrueso: parseOptionalNumber(inGravaMed.value) ?? 0,
        agua: parseOptionalNumber(inAguaMed.value) ?? 0,
        aditivos: parseOptionalNumber(inAditMed.value) ?? 0
      }
    );

    if (!res.ok) {
      clearNode(resPesajeBox);
      renderStatusBox(statusPesajeBox, { errors: res.errors });
      return;
    }

    const d = res.data;
    renderStatusBox(statusPesajeBox, {
      warnings: res.warnings,
      successMsg: d.conformeGlobal
        ? `Pastón CONFORME según Tabla 4.7 (${d.items.length} materiales dentro de tolerancia).`
        : `Pastón NO CONFORME: ${d.noConformes.length} material(es) fuera de tolerancia Tabla 4.7.`
    });

    clearNode(resPesajeBox);
    const kpiWrap = el("div", { style: { marginBottom: "8px" } });
    renderKpiGrid(kpiWrap, [
      {
        label: "Dictamen Pesaje (Tabla 4.7)",
        value: d.estadoGlobal,
        subtext: `${d.items.length - d.noConformes.length}/${d.items.length} materiales conformes`,
        tone: d.conformeGlobal ? "success" : "error"
      }
    ]);

    const tbody = el("tbody");
    d.items.forEach((it) => {
      const badgeColor = it.conforme ? "#10b981" : "#ef4444";
      tbody.appendChild(
        el("tr", {}, [
          el("td", { text: it.material, style: { textAlign: "left", padding: "6px 8px", fontWeight: "600" } }),
          el("td", { text: fmtAr(it.nominal, 2), style: { textAlign: "right", padding: "6px 8px" } }),
          el("td", { text: fmtAr(it.medido, 2), style: { textAlign: "right", padding: "6px 8px" } }),
          el("td", {
            text: it.desvioPct === null ? "N/A" : `${it.desvioPct >= 0 ? "+" : ""}${fmtAr(it.desvioPct, 2)}%`,
            style: { textAlign: "right", padding: "6px 8px", fontWeight: "700", color: badgeColor }
          }),
          el("td", { text: `±${fmtAr(it.toleranciaPct, 1)}%`, style: { textAlign: "center", padding: "6px 8px" } }),
          el("td", {
            text: it.estado,
            style: { textAlign: "center", padding: "6px 8px", fontWeight: "700", color: badgeColor }
          })
        ])
      );
    });

    const table = el("div", { className: "table-responsive" }, [
      el("table", { className: "data-table", style: { width: "100%", fontSize: "0.76rem", borderCollapse: "collapse" } }, [
        el("thead", {}, [
          el("tr", {}, [
            el("th", { text: "Material", style: { textAlign: "left", padding: "6px 8px" } }),
            el("th", { text: "Nominal", style: { textAlign: "right", padding: "6px 8px" } }),
            el("th", { text: "Medido", style: { textAlign: "right", padding: "6px 8px" } }),
            el("th", { text: "Desvío (%)", style: { textAlign: "right", padding: "6px 8px" } }),
            el("th", { text: "Tolerancia", style: { textAlign: "center", padding: "6px 8px" } }),
            el("th", { text: "Estado", style: { textAlign: "center", padding: "6px 8px" } })
          ])
        ]),
        tbody
      ])
    ]);

    resPesajeBox.append(kpiWrap, table);
  }

  [inCemNom, inCemMed, inAdicNom, inAdicMed, inArenaNom, inArenaMed, inGravaNom, inGravaMed, inAguaNom, inAguaMed, inAditNom, inAditMed].forEach(
    (node) => node.addEventListener("change", runPesajeCalc)
  );

  // 1B — Límites de Lote (Tabla 4.6) y Ajuste sn (Tabla 6.1)
  const selLoteModo = el("select", { id: "cirsocLoteModo", className: "form-select" }, [
    el("option", { value: "MODO_1", text: "Modo 1 — Control Estadístico" }),
    el("option", { value: "MODO_2", text: "Modo 2 — Control por Promedios" })
  ]);
  const selLoteElem = el("select", { id: "cirsocLoteElemento", className: "form-select" }, [
    el("option", { value: "comprimidos", text: "Elementos comprimidos (col./tabiques)" }),
    el("option", { value: "flexion", text: "Elementos en flexión (vigas/losas)" }),
    el("option", { value: "grandes_dimensiones", text: "Elementos de grandes dimensiones" })
  ]);
  const inSnN = createDecimalInput({ id: "cirsocSnN", className: "form-input", integer: true, value: "18", min: "1", max: "500", step: "1", placeholder: "ej. 18" });
  const inSnVal = createDecimalInput({ id: "cirsocSnVal", className: "form-input", value: "3,20", min: "0.1", max: "25", step: "0.1", placeholder: "MPa" });

  const statusLoteSnBox = el("div", { id: "cirsocLoteSnStatus", style: { marginTop: "8px" } });
  const resLoteSnBox = el("div", { id: "cirsocLoteSnResultados", style: { marginTop: "8px" } });

  function runLoteSnCalc() {
    const rLote = obtenerLimitesLoteCirsoc(selLoteModo.value, selLoteElem.value);
    const nVal = parseOptionalNumber(inSnN.value);
    const snVal = parseOptionalNumber(inSnVal.value);
    const rSn = calcularFactorAjusteSnCirsoc(nVal, snVal);

    const errs = [...(rLote.errors || []), ...(rSn.errors || [])];
    if (errs.length > 0) {
      clearNode(resLoteSnBox);
      renderStatusBox(statusLoteSnBox, { errors: errs });
      return;
    }

    const ld = rLote.data;
    const sd = rSn.data;
    const supTxt = ld.superficieMaxM2 ? `${fmtAr(ld.superficieMaxM2, 0)} m² · máx. ${ld.plantasMax} planta(s)` : "Sin límite de m²/plantas";

    renderStatusBox(statusLoteSnBox, {
      warnings: [...(rLote.warnings || []), ...(rSn.warnings || [])],
      successMsg: `Tabla 4.6 (${ld.modo}): máx. ${ld.volumenMaxM3} m³ · ${ld.pastonesMax} pastones · ${ld.plazoMax}. ${sd.motivo}`
    });

    renderKpiGrid(resLoteSnBox, [
      {
        label: "Lote Máx. (Tabla 4.6)",
        value: `${ld.volumenMaxM3} m³`,
        subtext: `${ld.pastonesMax} pastones · ${ld.plazoMax} · ${supTxt}`,
        tone: "info"
      },
      {
        label: "Factor Ajuste k (Tabla 6.1)",
        value: sd.aplicable ? fmtAr(sd.factorK, 3) : "No aplicable",
        subtext: sd.aplicable
          ? (sd.snAjustadoMpa !== null ? `sn ajustado = ${fmtAr(sd.snAjustadoMpa, 2)} MPa` : `Para n = ${sd.nEnsayos} ensayos`)
          : "n < 15 ensayos",
        tone: sd.aplicable ? "success" : "warning"
      }
    ]);
  }

  [selLoteModo, selLoteElem, inSnN, inSnVal].forEach((node) => node.addEventListener("change", runLoteSnCalc));

  // 1C — Testigos (art. 6.3.3) y Madurez (art. 6.4.3)
  const inTestigoFc = createDecimalInput({ id: "cirsocTestigoFc", className: "form-input", value: "30,0", min: "5", max: "130", step: "1", placeholder: "MPa" });
  const inTestigo1 = createDecimalInput({ id: "cirsocTestigo1", className: "form-input", value: "26,5", min: "1", max: "150", step: "0.5", placeholder: "MPa" });
  const inTestigo2 = createDecimalInput({ id: "cirsocTestigo2", className: "form-input", value: "27,2", min: "1", max: "150", step: "0.5", placeholder: "MPa" });
  const inTestigo3 = createDecimalInput({ id: "cirsocTestigo3", className: "form-input", value: "25,8", min: "1", max: "150", step: "0.5", placeholder: "MPa" });
  const inTestigo4 = createDecimalInput({ id: "cirsocTestigo4", className: "form-input", value: "", min: "1", max: "150", step: "0.5", placeholder: "Opcional (MPa)" });

  const statusTestigosBox = el("div", { id: "cirsocTestigosStatus", style: { marginTop: "8px" } });
  const resTestigosBox = el("div", { id: "cirsocTestigosResultados", style: { marginTop: "8px" } });

  function runTestigosCalc() {
    const vals = [inTestigo1, inTestigo2, inTestigo3, inTestigo4]
      .map((inp) => parseOptionalNumber(inp.value))
      .filter((v) => v !== undefined);
    const res = evaluarTestigosLoteNoConformeCirsoc(parseOptionalNumber(inTestigoFc.value), vals);
    if (!res.ok) {
      clearNode(resTestigosBox);
      renderStatusBox(statusTestigosBox, { errors: res.errors });
      return;
    }
    const d = res.data;
    renderStatusBox(statusTestigosBox, {
      warnings: res.warnings,
      successMsg: d.conforme
        ? `Testigos CONFORMES (art. 6.3.3): media = ${fmtAr(d.fcm, 2)} MPa ≥ ${fmtAr(d.limiteMedia, 2)} MPa y mín. = ${fmtAr(d.fcMin, 2)} MPa ≥ ${fmtAr(d.limiteIndividual, 2)} MPa.`
        : `Testigos NO CONFORMES según art. 6.3.3.`
    });
    renderKpiGrid(resTestigosBox, [
      {
        label: "Dictamen Testigos (art. 6.3.3)",
        value: d.estado,
        subtext: `${d.cantidad} testigo(s) · f'c = ${fmtAr(d.fc, 1)} MPa`,
        tone: d.conforme ? "success" : "error"
      },
      {
        label: "Media f'cm vs 0,85·f'c",
        value: `${fmtAr(d.fcm, 2)} MPa`,
        subtext: `Mínimo requerido: ≥ ${fmtAr(d.limiteMedia, 2)} MPa`,
        tone: d.cumpleMedia ? "success" : "error"
      },
      {
        label: "Mín. individual vs 0,75·f'c",
        value: `${fmtAr(d.fcMin, 2)} MPa`,
        subtext: `Mínimo requerido: ≥ ${fmtAr(d.limiteIndividual, 2)} MPa`,
        tone: d.cumpleIndividual ? "success" : "error"
      }
    ]);
  }

  [inTestigoFc, inTestigo1, inTestigo2, inTestigo3, inTestigo4].forEach((n) => n.addEventListener("change", runTestigosCalc));

  const selMadUnidad = el("select", { id: "cirsocMadUnidad", className: "form-select" }, [
    el("option", { value: "h", text: "Horas (°C·h)" }),
    el("option", { value: "d", text: "Días (°C·día)" })
  ]);
  const inMadT1 = createDecimalInput({ id: "cirsocMadTemp1", className: "form-input", value: "22,0", min: "-40", max: "100", step: "0.5", placeholder: "°C" });
  const inMadDt1 = createDecimalInput({ id: "cirsocMadDt1", className: "form-input", value: "24", min: "0.1", max: "1000", step: "1", placeholder: "Δt" });
  const inMadT2 = createDecimalInput({ id: "cirsocMadTemp2", className: "form-input", value: "19,0", min: "-40", max: "100", step: "0.5", placeholder: "°C" });
  const inMadDt2 = createDecimalInput({ id: "cirsocMadDt2", className: "form-input", value: "24", min: "0.1", max: "1000", step: "1", placeholder: "Δt" });
  const inMadT3 = createDecimalInput({ id: "cirsocMadTemp3", className: "form-input", value: "21,0", min: "-40", max: "100", step: "0.5", placeholder: "°C" });
  const inMadDt3 = createDecimalInput({ id: "cirsocMadDt3", className: "form-input", value: "24", min: "0.1", max: "1000", step: "1", placeholder: "Δt" });

  const statusMadurezBox = el("div", { id: "cirsocMadurezStatus", style: { marginTop: "8px" } });
  const resMadurezBox = el("div", { id: "cirsocMadurezResultados", style: { marginTop: "8px" } });

  function runMadurezCalc() {
    const pares = [
      [inMadT1, inMadDt1],
      [inMadT2, inMadDt2],
      [inMadT3, inMadDt3]
    ];
    const registros = [];
    for (const [tEl, dtEl] of pares) {
      const tVal = parseOptionalNumber(tEl.value);
      const dtVal = parseOptionalNumber(dtEl.value);
      if (tVal === undefined && dtVal === undefined) continue;
      registros.push({ tempC: tVal, dt: dtVal });
    }
    const res = calcularMadurezCirsoc(registros, selMadUnidad.value);
    if (!res.ok) {
      clearNode(resMadurezBox);
      renderStatusBox(statusMadurezBox, { errors: res.errors });
      return;
    }
    const d = res.data;
    renderStatusBox(statusMadurezBox, {
      warnings: res.warnings,
      successMsg: `Madurez Nurse-Saul (T₀ = -10 °C): M = ${fmtAr(d.madurezPrincipal, 1)} ${d.unidad} (${fmtAr(d.madurezCHora, 0)} °C·h · ${fmtAr(d.madurezCDia, 1)} °C·día).`
    });
    renderKpiGrid(resMadurezBox, [
      {
        label: "Índice de Madurez (M)",
        value: fmtAr(d.madurezPrincipal, 1),
        unit: d.unidad,
        subtext: `${d.tramos.length} tramo(s) · Δt total = ${fmtAr(d.tiempoTotal, 1)} ${d.unidadTiempo}`,
        tone: "info"
      },
      {
        label: "Equivalencia °C·h / °C·día",
        value: `${fmtAr(d.madurezCHora, 0)} °C·h`,
        subtext: `${fmtAr(d.madurezCDia, 1)} °C·día (datum -10 °C)`,
        tone: "success"
      }
    ]);
  }

  [selMadUnidad, inMadT1, inMadDt1, inMadT2, inMadDt2, inMadT3, inMadDt3].forEach((n) => n.addEventListener("change", runMadurezCalc));

  const cardPlantaLotes = el(
    "details",
    {
      id: "cardProduccionCirsocPlantaLotes",
      open: true,
      className: "panel",
      style: { border: "1px solid var(--border-color)", margin: 0 }
    },
    [
      el(
        "summary",
        {
          className: "panel-header",
          style: { display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }
        },
        [
          el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
            el("span", { className: "panel-icon", text: "🏭" }),
            el("h2", { text: "Control de Planta, Lotes, Testigos y Madurez (CIRSOC 200-24 Cap. 4 y 6)" })
          ])
        ]
      ),
      el("div", { className: "panel-body" }, [
        el("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" } }, [
          el("div", { style: { fontSize: "0.82rem", fontWeight: "700", color: "var(--primary)" }, text: "1. Tolerancias de Pesaje por Pastón (Tabla 4.7)" }),
          el("button", {
            type: "button",
            id: "btnSyncCirsocObraNominals",
            className: "btn btn-secondary btn-xs",
            text: "🔄 Traer nominales de mezcla activa",
            onClick: () => {
              manualNominalEdited.clear();
              syncNominalFromActiveMix({ force: true });
            }
          })
        ]),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Cemento nominal (kg):", inCemNom, "cirsocPesajeCementoNom"),
          makeField("Cemento medido (kg):", inCemMed, "cirsocPesajeCementoMed"),
          makeField("Adiciones nominal (kg):", inAdicNom, "cirsocPesajeAdicNom"),
          makeField("Adiciones medido (kg):", inAdicMed, "cirsocPesajeAdicMed"),
          makeField("Agregado fino nominal (kg):", inArenaNom, "cirsocPesajeArenaNom"),
          makeField("Agregado fino medido (kg):", inArenaMed, "cirsocPesajeArenaMed"),
          makeField("Agregado grueso nominal (kg):", inGravaNom, "cirsocPesajeGravaNom"),
          makeField("Agregado grueso medido (kg):", inGravaMed, "cirsocPesajeGravaMed"),
          makeField("Agua + hielo nominal (kg/L):", inAguaNom, "cirsocPesajeAguaNom"),
          makeField("Agua + hielo medido (kg/L):", inAguaMed, "cirsocPesajeAguaMed"),
          makeField("Aditivos/fibras nominal (kg/L):", inAditNom, "cirsocPesajeAditNom"),
          makeField("Aditivos/fibras medido (kg/L):", inAditMed, "cirsocPesajeAditMed")
        ]),
        el("div", { style: { marginBottom: "8px" } }, [
          el("button", { type: "button", id: "btnCalcCirsocPesaje", className: "btn btn-primary", text: "⚖️ Verificar Tolerancias de Pesaje (Tabla 4.7)", onClick: runPesajeCalc })
        ]),
        statusPesajeBox,
        resPesajeBox,

        makeSubDivider("2. Tamaño Máximo de Lotes (Tabla 4.6) y Ajuste del Desvío Estándar sn (Tabla 6.1)"),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Modo de Control (Tabla 4.6):", selLoteModo, "cirsocLoteModo"),
          makeField("Tipo de Elemento Estructural:", selLoteElem, "cirsocLoteElemento"),
          makeField("Cantidad de ensayos n (Tabla 6.1):", inSnN, "cirsocSnN"),
          makeField("Desvío muestral sn (MPa, opcional):", inSnVal, "cirsocSnVal")
        ]),
        el("div", { style: { marginBottom: "8px" } }, [
          el("button", { type: "button", id: "btnCalcCirsocLoteSn", className: "btn btn-secondary", text: "📊 Evaluar Lote Máximo y Ajuste sn", onClick: runLoteSnCalc })
        ]),
        statusLoteSnBox,
        resLoteSnBox,

        makeSubDivider("3. Verificación por Testigos (art. 6.3.3) y Función de Madurez Nurse-Saul (art. 6.4.3)"),
        el("div", { className: "suelos-form-grid" }, [
          makeField("f'c especificada (MPa):", inTestigoFc, "cirsocTestigoFc"),
          makeField("Testigo #1 (MPa):", inTestigo1, "cirsocTestigo1"),
          makeField("Testigo #2 (MPa):", inTestigo2, "cirsocTestigo2"),
          makeField("Testigo #3 (MPa):", inTestigo3, "cirsocTestigo3"),
          makeField("Testigo #4 (MPa, opc.):", inTestigo4, "cirsocTestigo4")
        ]),
        el("div", { style: { marginBottom: "8px" } }, [
          el("button", { type: "button", id: "btnCalcCirsocTestigos", className: "btn btn-secondary", text: "🔍 Evaluar Testigos (art. 6.3.3)", onClick: runTestigosCalc })
        ]),
        statusTestigosBox,
        resTestigosBox,

        el("div", { className: "suelos-form-grid", style: { marginTop: "12px" } }, [
          makeField("Unidad de tiempo madurez:", selMadUnidad, "cirsocMadUnidad"),
          makeField("Tramo 1 · Temp. T₁ (°C):", inMadT1, "cirsocMadTemp1"),
          makeField("Tramo 1 · Δt₁:", inMadDt1, "cirsocMadDt1"),
          makeField("Tramo 2 · Temp. T₂ (°C):", inMadT2, "cirsocMadTemp2"),
          makeField("Tramo 2 · Δt₂:", inMadDt2, "cirsocMadDt2"),
          makeField("Tramo 3 · Temp. T₃ (°C):", inMadT3, "cirsocMadTemp3"),
          makeField("Tramo 3 · Δt₃:", inMadDt3, "cirsocMadDt3")
        ]),
        el("div", { style: { marginBottom: "8px" } }, [
          el("button", { type: "button", id: "btnCalcCirsocMadurez", className: "btn btn-secondary", text: "⏱️ Calcular Madurez Nurse-Saul (art. 6.4.3)", onClick: runMadurezCalc })
        ]),
        statusMadurezBox,
        resMadurezBox
      ])
    ]
  );

  // ===========================================================================
  // TARJETA 2: CURADO, DESENCOFRADO Y RECUBRIMIENTOS / VIDA ÚTIL 50–100 AÑOS
  // ===========================================================================
  const selCurEdad = el("select", { id: "cirsocCuradoEdad", className: "form-select" }, [
    el("option", { value: "28", text: "28 días (estándar)" }),
    el("option", { value: "7", text: "7 días (solo ARI cat. 50)" })
  ]);
  const selCurCem = el("select", { id: "cirsocCuradoCemento", className: "form-select" }, [
    el("option", { value: "CPN", text: "CPN — Pórtland Normal" }),
    el("option", { value: "CPF", text: "CPF — con Filler Calcáreo" }),
    el("option", { value: "CPC", text: "CPC — Compuesto" }),
    el("option", { value: "CPE", text: "CPE — con Escoria" }),
    el("option", { value: "CPP", text: "CPP — Puzolánico" }),
    el("option", { value: "CAH", text: "CAH — Alto Horno" }),
    el("option", { value: "ARI", text: "ARI — Alta Resistencia Inicial" })
  ]);
  const selCurCat = el("select", { id: "cirsocCuradoCat", className: "form-select" }, [
    el("option", { value: "40", text: "Categoría 40" }),
    el("option", { value: "50", text: "Categoría 50" }),
    el("option", { value: "30", text: "Categoría 30" })
  ]);

  const selDesencElem = el("select", { id: "cirsocDesencElem", className: "form-select" }, [
    el("option", { value: "tabiques_columnas_laterales", text: "Tabiques, columnas y laterales de vigas" }),
    el("option", { value: "casetonado_menor_75", text: "Casetonados interiores (ancho ≤ 75 cm)" }),
    el("option", { value: "casetonado_mayor_75", text: "Casetonados interiores (ancho > 75 cm)" })
  ]);
  const inDesencTemp = createDecimalInput({ id: "cirsocDesencTemp", className: "form-input", value: "18,0", min: "-20", max: "65", step: "1", placeholder: "°C sup." });

  const selApuntElem = el("select", { id: "cirsocApuntElem", className: "form-select" }, [
    el("option", { value: "losas_1dir", text: "Losas en una dirección" }),
    el("option", { value: "vigas", text: "Vigas y nervios" })
  ]);
  const inApuntLuz = createDecimalInput({ id: "cirsocApuntLuz", className: "form-input", value: "4,5", min: "0.5", max: "60", step: "0.5", placeholder: "m" });
  const chkApuntSc = el("input", {
    type: "checkbox",
    id: "cirsocApuntSobrecarga",
    style: { width: "15px", height: "15px", accentColor: "var(--accent)" }
  });

  const statusCuradoDesencBox = el("div", { id: "cirsocCuradoDesencStatus", style: { marginTop: "8px" } });
  const resCuradoDesencBox = el("div", { id: "cirsocCuradoDesencResultados", style: { marginTop: "8px" } });

  function runCuradoDesencCalc() {
    const rCur = obtenerPlazoCuradoCirsoc({
      edadDisenoDias: Number(selCurEdad.value),
      tipoCemento: selCurCem.value,
      categoriaResistencia: Number(selCurCat.value)
    });
    const rDes = obtenerPlazoDesencofradoLateralCirsoc({
      elemento: selDesencElem.value,
      tempSuperficialC: parseOptionalNumber(inDesencTemp.value)
    });
    const rApu = obtenerPlazoApuntalamientoCirsoc({
      elemento: selApuntElem.value,
      luzM: parseOptionalNumber(inApuntLuz.value),
      sobrecargaMayorPesoPropio: chkApuntSc.checked
    });

    const errs = [...(rCur.errors || []), ...(rDes.errors || []), ...(rApu.errors || [])];
    if (errs.length > 0) {
      clearNode(resCuradoDesencBox);
      renderStatusBox(statusCuradoDesencBox, { errors: errs });
      return;
    }

    const cd = rCur.data;
    const dd = rDes.data;
    const ad = rApu.data;

    renderStatusBox(statusCuradoDesencBox, {
      warnings: [...(rCur.warnings || []), ...(rDes.warnings || []), ...(rApu.warnings || [])],
      successMsg: `Curado húmedo: ${cd.plazoCuradoDias} días · Desencofrado lateral: ${dd.etiquetaPlazo} · Apuntalamientos: ${ad.plazoDias} días.`
    });

    renderKpiGrid(resCuradoDesencBox, [
      {
        label: "Curado Húmedo Mínimo (Tabla 4.9)",
        value: `${cd.plazoCuradoDias} días`,
        subtext: `${cd.tipoCemento} cat. ${cd.categoriaResistencia} (${cd.edadDisenoDias} d)`,
        tone: "success"
      },
      {
        label: "Encofrado Lateral CPN (Tabla 7.1)",
        value: dd.etiquetaPlazo,
        subtext: `Escalón ${dd.escalonTabla}`,
        tone: dd.tempSuperficialC < 2 ? "warning" : "info"
      },
      {
        label: "Apuntalamientos CPN (Tabla 7.2)",
        value: `${ad.plazoDias} días`,
        subtext: `${ad.elementoLabel} · luz ${ad.tramoLabel}`,
        tone: "info"
      }
    ]);
  }

  [selCurEdad, selCurCem, selCurCat, selDesencElem, inDesencTemp, selApuntElem, inApuntLuz, chkApuntSc].forEach((n) =>
    n.addEventListener("change", runCuradoDesencCalc)
  );

  // 2B — Recubrimientos efectivos (Tablas 8.3–8.5) + Carbonatación prestacional (Tabla 2.7)
  const selRecTipo = el("select", { id: "cirsocRecubTipoEst", className: "form-select" }, [
    el("option", { value: "in_situ_no_pretensado", text: "In situ — No pretensado (Tabla 8.3)" }),
    el("option", { value: "in_situ_pretensado", text: "In situ — Pretensado (Tabla 8.4)" }),
    el("option", { value: "prefabricado", text: "Prefabricado con control (Tabla 8.5)" })
  ]);
  const selRecCond = el("select", { id: "cirsocRecubCond", className: "form-select" }, [
    el("option", { value: "expuesto_suelo_intemperie", text: "Expuesto al suelo o intemperie" }),
    el("option", { value: "contra_suelo", text: "Hormigonado contra el suelo" }),
    el("option", { value: "interior_protegido", text: "Interior / protegido de intemperie" })
  ]);
  const selRecElem = el("select", { id: "cirsocRecubElem", className: "form-select" }, [
    el("option", { value: "vigas_columnas", text: "Vigas y columnas" }),
    el("option", { value: "losas_tabiques_nervaduras", text: "Losas, tabiques y nervaduras" }),
    el("option", { value: "cascaras_laminas", text: "Cáscaras y láminas plegadas" }),
    el("option", { value: "tabiques_paneles", text: "Paneles / tabiques prefabricados" }),
    el("option", { value: "otros_elementos", text: "Otros elementos estructurales" })
  ]);
  const inRecDb = createDecimalInput({ id: "cirsocRecubDb", className: "form-input", value: "16", min: "4", max: "60", step: "2", placeholder: "mm" });
  const selRecVu = el("select", { id: "cirsocRecubVidaUtil", className: "form-select" }, [
    el("option", { value: "50", text: "50 años (estructural estándar)" }),
    el("option", { value: "100", text: "100 años (obra de gran durabilidad)" })
  ]);

  const inCarbKn = createDecimalInput({ id: "cirsocCarbKn", className: "form-input", value: "2,80", min: "0.1", max: "30", step: "0.1", placeholder: "mm/año^0,5" });
  const selCarbExp = el("select", { id: "cirsocCarbExp", className: "form-select" }, [
    el("option", { value: "A2", text: "A2 — Exterior protegido de lluvia" }),
    el("option", { value: "A3", text: "A3 — Exterior no protegido de lluvia" }),
    el("option", { value: "A1", text: "A1 — Sumergido o enterrado saturado" })
  ]);
  const selCarbClase = el("select", { id: "cirsocCarbClase", className: "form-select" }, [
    el("option", { value: "H-20", text: "H-20 (< H-25)" }),
    el("option", { value: "H-25", text: "H-25" }),
    el("option", { value: "H-30", selected: true, text: "H-30" }),
    el("option", { value: "H-35", text: "H-35 (> H-30)" }),
    el("option", { value: "H-40", text: "H-40 (> H-30)" }),
    el("option", { value: "H-50", text: "H-50 (> H-30)" })
  ]);
  selCarbClase.value = "H-30";
  const selCarbCtrl = el("select", { id: "cirsocCarbControl", className: "form-select" }, [
    el("option", { value: "in_situ_control", text: "In situ con control (Δr = 5 mm)" }),
    el("option", { value: "prefabricado_control", text: "Prefabricado con control (Δr = 0 mm)" }),
    el("option", { value: "resto", text: "Sin control específico / resto (Δr = 10 mm)" })
  ]);

  const statusCarbBox = el("div", { id: "cirsocCarbStatus", style: { marginTop: "8px" } });
  const resCarbBox = el("div", { id: "cirsocCarbResultados", style: { marginTop: "8px" } });

  function runRecubCarbCalc() {
    const vu = Number(selRecVu.value);
    const rTab = obtenerRecubrimientoEfectivoCirsoc(
      selRecTipo.value,
      selRecCond.value,
      selRecElem.value,
      parseOptionalNumber(inRecDb.value),
      vu
    );
    const rCarb = calcularRecubrimientoNominalCarbonatacion({
      kn: parseOptionalNumber(inCarbKn.value),
      vidaUtil: vu,
      claseExposicion: selCarbExp.value,
      claseHormigon: selCarbClase.value,
      nivelControl: selCarbCtrl.value
    });

    const errs = [...(rTab.errors || []), ...(rCarb.errors || [])];
    if (errs.length > 0) {
      clearNode(resCarbBox);
      renderStatusBox(statusCarbBox, { errors: errs });
      return;
    }

    const td = rTab.data;
    const cd = rCarb.data;
    const refGobernante = Math.max(td.refEfectivoMm, cd.refCarbonatacionMm);
    const rNomGobernante = refGobernante + cd.deltaRMm;

    renderStatusBox(statusCarbBox, {
      warnings: [...(rTab.warnings || []), ...(rCarb.warnings || [])],
      successMsg: `Ref (${td.tablaRef}) = ${fmtAr(td.refEfectivoMm, 1)} mm · Ref carbonatación = ${fmtAr(cd.refCarbonatacionMm, 2)} mm · Rnom gobernante = ${fmtAr(rNomGobernante, 1)} mm.`
    });

    renderKpiGrid(resCarbBox, [
      {
        label: `Ref Tabular (${td.tablaRef})`,
        value: `${fmtAr(td.refEfectivoMm, 0)} mm`,
        subtext: `Vida útil ${td.vidaUtil} años · db = ${fmtAr(td.db, 0)} mm`,
        tone: "info"
      },
      {
        label: "Ref Carbonatación (Tabla 2.7)",
        value: `${fmtAr(cd.refCarbonatacionMm, 2)} mm`,
        subtext: `φ = ${fmtAr(cd.phi, 2)} · Kn = ${fmtAr(cd.kn, 2)} · t = ${cd.vidaUtil} años`,
        tone: cd.kn > 5 ? "warning" : "info"
      },
      {
        label: "Rnom Carbonatación (Ref + Δr)",
        value: `${fmtAr(cd.rNomMm, 2)} mm`,
        subtext: `Δr = ${cd.deltaRMm} mm (${cd.nivelControl})`,
        tone: "success"
      },
      {
        label: "Recubrimiento Nominal de Plano",
        value: `${fmtAr(rNomGobernante, 1)} mm`,
        subtext: `Máx(Ref tabla, Ref carb.) + Δr = ${fmtAr(refGobernante, 1)} + ${cd.deltaRMm}`,
        tone: cd.kn > 5 ? "warning" : "success"
      }
    ]);
  }

  [selRecTipo, selRecCond, selRecElem, inRecDb, selRecVu, inCarbKn, selCarbExp, selCarbClase, selCarbCtrl].forEach((n) =>
    n.addEventListener("change", runRecubCarbCalc)
  );

  const cardCuradoRecub = el(
    "details",
    {
      id: "cardProduccionCirsocCuradoRecub",
      open: false,
      className: "panel",
      style: { border: "1px solid var(--border-color)", margin: 0 }
    },
    [
      el(
        "summary",
        {
          className: "panel-header",
          style: { display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }
        },
        [
          el("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
            el("span", { className: "panel-icon", text: "🛡️" }),
            el("h2", { text: "Curado, Desencofrado y Recubrimientos / Vida Útil 50–100 años (Cap. 4, 7 y 8)" })
          ])
        ]
      ),
      el("div", { className: "panel-body" }, [
        el("div", { style: { fontSize: "0.82rem", fontWeight: "700", color: "var(--primary)", marginBottom: "8px" }, text: "1. Plazos Mínimos de Curado (Tabla 4.9), Desencofrado Lateral (Tabla 7.1) y Apuntalamientos (Tabla 7.2)" }),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Edad de diseño (Tabla 4.9):", selCurEdad, "cirsocCuradoEdad"),
          makeField("Tipo de cemento:", selCurCem, "cirsocCuradoCemento"),
          makeField("Categoría resistente:", selCurCat, "cirsocCuradoCat"),
          makeField("Encofrado lateral (Tabla 7.1):", selDesencElem, "cirsocDesencElem"),
          makeField("Temp. superficial hormigón (°C):", inDesencTemp, "cirsocDesencTemp"),
          makeField("Apuntalamiento (Tabla 7.2):", selApuntElem, "cirsocApuntElem"),
          makeField("Luz libre del elemento (m):", inApuntLuz, "cirsocApuntLuz")
        ]),
        el("div", { style: { display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center", marginBottom: "8px", fontSize: "0.78rem" } }, [
          el("label", { style: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" } }, [chkApuntSc, "Sobrecarga mayor que el peso propio"]),
          el("button", { type: "button", id: "btnCalcCirsocCuradoDesenc", className: "btn btn-primary", text: "🧱 Calcular Plazos de Curado y Desencofrado", onClick: runCuradoDesencCalc })
        ]),
        statusCuradoDesencBox,
        resCuradoDesencBox,

        makeSubDivider("2. Recubrimientos Efectivos (Tablas 8.3–8.5) y Carbonatación Prestacional (art. 2.2.13 y Tabla 2.7)"),
        el("div", { className: "suelos-form-grid" }, [
          makeField("Tipo de estructura:", selRecTipo, "cirsocRecubTipoEst"),
          makeField("Condición de exposición:", selRecCond, "cirsocRecubCond"),
          makeField("Elemento estructural:", selRecElem, "cirsocRecubElem"),
          makeField("Diámetro de barra db (mm):", inRecDb, "cirsocRecubDb"),
          makeField("Vida útil de proyecto:", selRecVu, "cirsocRecubVidaUtil"),
          makeField("Coef. carbonatación Kn (mm/año⁰·⁵):", inCarbKn, "cirsocCarbKn"),
          makeField("Exposición carbonatación (Tabla 2.7):", selCarbExp, "cirsocCarbExp"),
          makeField("Clase de hormigón:", selCarbClase, "cirsocCarbClase"),
          makeField("Nivel de control Δr:", selCarbCtrl, "cirsocCarbControl")
        ]),
        el("div", { style: { marginBottom: "8px" } }, [
          el("button", { type: "button", id: "btnCalcCirsocCarb", className: "btn btn-primary", text: "🛡️ Calcular Recubrimiento Efectivo y Nominal (Rnom)", onClick: runRecubCarbCalc })
        ]),
        statusCarbBox,
        resCarbBox
      ])
    ]
  );

  const manualNominalEdited = new Set();

  function syncNominalFromActiveMix({ force = false } = {}) {
    const sourceMode = window.getProduccionConcreteSourceMode?.() || "active_mix";
    if (!force && sourceMode !== "active_mix") return;

    const snap =
      typeof window !== "undefined" && typeof window.getHormigonActiveMixSnapshot === "function"
        ? window.getHormigonActiveMixSnapshot()
        : null;

    const setNom = (inp, val) => {
      if (!inp || val === null || val === undefined || !Number.isFinite(Number(val))) return;
      if (force || !manualNominalEdited.has(inp.id)) {
        inp.value = fmtAr(val, inp === inAditNom ? 2 : (inp === inTestigoFc ? 1 : 0));
      }
    };

    if (snap) {
      setNom(inCemNom, snap.cemento_kg);
      const adic = Number(snap.escoria_kg || 0) + Number(snap.ceniza_kg || 0);
      setNom(inAdicNom, adic);
      if (Number(snap.agregado_fino_kg) > 0) setNom(inArenaNom, snap.agregado_fino_kg);
      if (Number(snap.agregado_grueso_kg) > 0) setNom(inGravaNom, snap.agregado_grueso_kg);
      if (Number(snap.agua_kg) > 0) setNom(inAguaNom, snap.agua_kg);
      if (Number.isFinite(Number(snap.superplastificante_kg))) setNom(inAditNom, snap.superplastificante_kg);

      const fc = Number(snap.resistencia_fc_mpa);
      if (fc > 0) {
        setNom(inTestigoFc, fc);
        if (force || !manualNominalEdited.has(selCarbClase.id)) {
          const hLabel = `H-${Math.round(fc)}`;
          if (Array.from(selCarbClase.options).some((o) => o.value === hLabel)) {
            selCarbClase.value = hLabel;
          }
        }
      }
      const expRaw = String(snap.cirsoc_exposure_raw || "ninguna").toUpperCase();
      const mappedCarbExp = expRaw === "NINGUNA" ? "A1" : expRaw;
      if ((force || !manualNominalEdited.has(selCarbExp.id)) && Array.from(selCarbExp.options).some((o) => o.value === mappedCarbExp)) {
        selCarbExp.value = mappedCarbExp;
      }
    }

    runPesajeCalc();
    runTestigosCalc();
    runRecubCarbCalc();
  }

  [inCemNom, inAdicNom, inArenaNom, inGravaNom, inAguaNom, inAditNom, inTestigoFc, selCarbClase, selCarbExp].forEach((node) => {
    node.addEventListener("change", () => {
      if (node.id) manualNominalEdited.add(node.id);
    });
  });

  if (typeof window !== "undefined") {
    window.addEventListener("produccion:probetas-modo-cambiado", (ev) => {
      const modo = ev?.detail?.modo;
      if (modo === "MODO_1" || modo === "MODO_2") {
        selLoteModo.value = modo;
        runLoteSnCalc();
      }
    });
    window.addEventListener("hormigon:dosificacion-actualizada", () => {
      syncNominalFromActiveMix({ force: false });
    });
    window.addEventListener("produccion:origen-cambiado", (ev) => {
      if (ev?.detail?.mode === "active_mix") {
        manualNominalEdited.clear();
        syncNominalFromActiveMix({ force: true });
      }
    });
  }

  mountEl.append(cardPlantaLotes, cardCuradoRecub);
  const initialProbetasModo = document.getElementById("selectProbetasModo")?.value;
  if (initialProbetasModo === "MODO_1" || initialProbetasModo === "MODO_2") {
    selLoteModo.value = initialProbetasModo;
  }
  syncNominalFromActiveMix({ force: false });
  runPesajeCalc();
  runLoteSnCalc();
  runTestigosCalc();
  runMadurezCalc();
  runCuradoDesencCalc();
  runRecubCarbCalc();

  return {
    syncFromActiveMix: () => {
      manualNominalEdited.clear();
      syncNominalFromActiveMix({ force: true });
    },
    recalculate: () => {
      runPesajeCalc();
      runLoteSnCalc();
      runTestigosCalc();
      runMadurezCalc();
      runCuradoDesencCalc();
      runRecubCarbCalc();
    }
  };
}

export function initProduccionCirsocObra() {
  const mountEl = document.getElementById("produccionCirsocObraMount");
  if (!mountEl) return;

  const handle = mountProduccionCirsocObraPanel(mountEl);
  const curStd = window.HormigonProjectConfig?.getTabStandard?.("produccion") || "AR";
  mountEl.style.display = curStd === "AR" ? "flex" : "none";
  mountEl.setAttribute("data-norm-hidden", curStd === "AR" ? "0" : "1");

  if (typeof window !== "undefined") {
    window.ProduccionCirsocObraUI = handle;
  }
}

if (typeof document !== "undefined") {
  const register = () => registerTabInit("produccion", [initProduccionCirsocObra]);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", register);
  } else {
    register();
  }
}
