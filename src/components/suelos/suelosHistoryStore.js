/**
 * Persistencia unificada liviana para los 7 submódulos del Laboratorio de Suelos
 * en clave aislada (`hormigonmix_suelos_lab_history_v1`), evitando colisiones
 * con `loadGeotecniaStore()` de public/geotecnia.js (`hormigonmix_geotecnia_store_v1`),
 * el cual se lee únicamente en modo compatibilidad (solo lectura).
 * No almacena PNGs ni binarios en localStorage; los gráficos se regeneran desde `resultados`.
 */

export const SUELOS_HISTORY_KEY = "hormigonmix_suelos_lab_history_v1";
export const LEGACY_GEOTECNIA_KEY = "hormigonmix_geotecnia_store_v1";
export const SUELOS_HISTORY_EVENT = "suelos:historial-actualizado";

export const TIPOS_ENSAYO_SUELOS = {
  base_cte: { codigo: "CTE", label: "Clasificación CTE & Presiones", tabBtnId: "btnSubtabSuelosBaseCte", legacy: false },
  fisicas: { codigo: "FIS", label: "Propiedades Físicas (Trifásico)", tabBtnId: "btnSubtabSuelosFisicas", legacy: false },
  atterberg: { codigo: "ATT", label: "Atterberg & Casagrande", tabBtnId: "btnSubtabSuelosAtterberg", legacy: false },
  granulometria: { codigo: "GRA", label: "Granulometría USCS / UNE", tabBtnId: "btnSubtabSuelosGranulometria", legacy: false },
  reconocimiento: { codigo: "REC", label: "Reconocimiento CTE", tabBtnId: "btnSubtabSuelosReconocimiento", legacy: false },
  spt: { codigo: "SPT", label: "Ensayo SPT", tabBtnId: "btnSubtabSuelosSpt", legacy: false },
  proctor: { codigo: "PRO", label: "Proctor & Control de Obra", tabBtnId: "btnSubtabSuelosProctor", legacy: false },
  dcp: { codigo: "DCP", label: "Sondeo Dinámico (DCP)", tabBtnId: "btnSubtabDcp", legacy: true },
  uscs_aashto: { codigo: "SUELO", label: "USCS / AASHTO (Vial)", tabBtnId: "btnSubtabUscs", legacy: true }
};

function safeCloneJson(val) {
  try {
    return JSON.parse(JSON.stringify(val ?? null));
  } catch {
    return null;
  }
}

export function loadSuelosHistory() {
  try {
    const raw = localStorage.getItem(SUELOS_HISTORY_KEY);
    if (!raw) return { nextSeq: {}, records: [] };
    const parsed = JSON.parse(raw);
    return {
      nextSeq: parsed?.nextSeq && typeof parsed.nextSeq === "object" ? parsed.nextSeq : {},
      records: Array.isArray(parsed?.records) ? parsed.records : []
    };
  } catch {
    return { nextSeq: {}, records: [] };
  }
}

function persistSuelosHistory(store) {
  try {
    localStorage.setItem(SUELOS_HISTORY_KEY, JSON.stringify(store));
  } catch {
    // ignorar error de cuota localStorage
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SUELOS_HISTORY_EVENT));
  }
}

/**
 * Guarda un ensayo de alguno de los 7 submódulos nuevos con esquema unificado.
 */
export function saveSueloRecord({
  tipo_ensayo,
  proyecto,
  muestra,
  profundidad,
  observaciones,
  inputs,
  resultados,
  warnings
}) {
  const meta = TIPOS_ENSAYO_SUELOS[tipo_ensayo];
  if (!meta || meta.legacy) {
    throw new Error(`Tipo de ensayo inválido para guardar: ${String(tipo_ensayo)}`);
  }
  if (!resultados || typeof resultados !== "object") {
    throw new Error("No hay resultados válidos para guardar en el historial.");
  }

  const store = loadSuelosHistory();
  const nextNum = Math.max(1, parseInt(store.nextSeq[tipo_ensayo], 10) || 1);
  store.nextSeq[tipo_ensayo] = nextNum + 1;

  const id = `${meta.codigo}-${String(nextNum).padStart(4, "0")}`;
  const fecha = new Date().toISOString();

  const cleanProject = String(proyecto ?? "").trim() || "Obra sin especificar";
  const cleanMuestra = String(muestra ?? "").trim() || "M-01";
  const cleanProf = String(profundidad ?? "").trim();
  const cleanObs = String(observaciones ?? "").trim();

  const record = {
    id,
    fecha,
    tipo_ensayo,
    proyecto: cleanProject,
    muestra: cleanMuestra,
    profundidad: cleanProf,
    observaciones: cleanObs,
    inputs: safeCloneJson(inputs) || {},
    resultados: safeCloneJson(resultados),
    warnings: Array.isArray(warnings) ? warnings.map((w) => String(w)) : [],
    legacy: false
  };

  store.records.push(record);
  persistSuelosHistory(store);
  return record;
}

/**
 * Elimina un registro nativo por su ID. Devuelve true si existía y fue eliminado.
 */
export function deleteSueloRecord(id) {
  const store = loadSuelosHistory();
  const before = store.records.length;
  store.records = store.records.filter((r) => r.id !== id);
  if (store.records.length === before) return false;
  persistSuelosHistory(store);
  return true;
}

/**
 * Lee en modo solo-lectura los registros heredados de DCP y USCS/AASHTO (Vial)
 * guardados en localStorage["hormigonmix_geotecnia_store_v1"].
 */
export function loadLegacyGeotecniaRecords() {
  try {
    const raw = localStorage.getItem(LEGACY_GEOTECNIA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return [];

    const out = [];

    if (Array.isArray(parsed.dcpSurveys)) {
      for (const s of parsed.dcpSurveys) {
        if (!s || !s.code) continue;
        out.push({
          id: String(s.code),
          fecha: s.createdAt || new Date().toISOString(),
          tipo_ensayo: "dcp",
          proyecto: String(s.project_name || "Estudio Geotécnico").trim(),
          muestra: String(s.point_code || "P-01").trim(),
          profundidad: s.result?.resumen?.profundidad_total_m !== undefined
            ? `${Number(s.result.resumen.profundidad_total_m).toFixed(2)} m`
            : "",
          observaciones: s.operator ? `Operador: ${s.operator}` : "",
          inputs: safeCloneJson({
            hammer_mass_kg: s.hammer_mass_kg,
            soil_type: s.soil_type,
            raw_readings: s.raw_readings
          }) || {},
          resultados: safeCloneJson(s.result),
          warnings: [],
          legacy: true
        });
      }
    }

    if (Array.isArray(parsed.soilSamples)) {
      for (const m of parsed.soilSamples) {
        if (!m || !m.code) continue;
        out.push({
          id: String(m.code),
          fecha: m.createdAt || new Date().toISOString(),
          tipo_ensayo: "uscs_aashto",
          proyecto: String(m.project_name || "Estudio Geotécnico").trim(),
          muestra: String(m.sample_code || "M-01").trim(),
          profundidad: "",
          observaciones: "",
          inputs: safeCloneJson({
            moisture_natural: m.moisture_natural,
            total_dry_mass_g: m.total_dry_mass_g,
            tamices: m.tamices
          }) || {},
          resultados: safeCloneJson(m.result),
          warnings: [],
          legacy: true
        });
      }
    }

    return out;
  } catch {
    return [];
  }
}

/**
 * Devuelve lista unificada (nativos + heredados) ordenada por fecha descendente,
 * filtrada opcionalmente por `tipo` y texto de búsqueda.
 */
export function getUnifiedGeotechRecords({ tipo = "", busqueda = "" } = {}) {
  const nativeRecords = loadSuelosHistory().records;
  const legacyRecords = loadLegacyGeotecniaRecords();
  let all = [...nativeRecords, ...legacyRecords];

  if (tipo && tipo !== "todos") {
    all = all.filter((r) => r.tipo_ensayo === tipo);
  }

  const q = String(busqueda ?? "").trim().toLowerCase();
  if (q) {
    all = all.filter((r) => {
      const text = `${r.id} ${r.proyecto} ${r.muestra} ${r.observaciones}`.toLowerCase();
      return text.includes(q);
    });
  }

  all.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  return all;
}

/**
 * Resumen compacto de 1 línea para mostrar en tabla unificada.
 */
export function buildResumenCorto(record) {
  const r = record?.resultados;
  if (!r || typeof r !== "object") return "—";

  switch (record.tipo_ensayo) {
    case "base_cte":
      return `Grupo ${r.grupoTerreno || "?"}${r.suelo_salino_o_agresivo ? " · Salino/Agresivo" : ""}`;
    case "fisicas":
      return `n=${r.nPct ?? "—"}%, e=${r.eDecimal ?? "—"}, γd=${r.gammaDGcm3 ?? "—"} g/cm³`;
    case "atterberg":
      return `${r.clasificacionCasagrande?.simbolo || "—"} (LL=${r.llPct ?? "—"}%, IP=${r.ipPct ?? "—"}%)`;
    case "granulometria":
      return `${r.simbolo || "—"} (${r.norma || ""}) · Finos ${r.finosPct ?? "—"}%`;
    case "reconocimiento":
      return `${r.tipoConstruccion || ""}+${r.grupoTerreno || ""} · ${r.metodoReconocimiento || "—"} (P=${r.profundidadMinM ?? "esp."} m)`;
    case "spt":
      return `${r.resumen?.cantidadEnsayos ?? 0} cotas · N_prom=${r.resumen?.nPromedioValidos ?? "—"} · R=${r.resumen?.cantidadRechazos ?? 0}`;
    case "proctor": {
      const parts = [];
      if (r.curva) parts.push(`γd_max=${r.curva.gammaDMaxGcm3} (${r.curva.wOptPct}%)`);
      if (r.controlObra) parts.push(`GC=${r.controlObra.gradoCompactacionPct}% ${r.controlObra.dictamen}`);
      return parts.join(" · ") || "—";
    }
    case "dcp":
      return `CBR=${r.resumen?.cbr_medio_pct ?? "—"}% · σ_adm=${r.resumen?.sigma_adm_medio_kg_cm2 ?? "—"} kg/cm²`;
    case "uscs_aashto":
      return `USCS ${r.clasificacion?.uscs?.simbolo || "—"} / AASHTO ${r.clasificacion?.aashto?.simbolo || "—"}`;
    default:
      return "—";
  }
}

export function exportUnifiedHistoryJSON() {
  const payload = {
    app: "HormigonIA-V2-LaboratorioSuelos",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    suelosLab: loadSuelosHistory().records,
    legacyGeotecnia: loadLegacyGeotecniaRecords()
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hormigonia_suelos_historial_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return payload;
}
