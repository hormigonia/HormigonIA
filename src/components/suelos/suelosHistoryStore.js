/**
 * Persistencia unificada para los 7 submódulos del Laboratorio de Suelos:
 * - Almacén local aislado en `localStorage["hormigonmix_suelos_lab_history_v1"]`
 *   (compatible en solo lectura con `hormigonmix_geotecnia_store_v1`).
 * - Persistencia en Supabase (`projects`, `lab_records`) cuando hay sesión activa
 *   vía los helpers globales de `public/supabase-client.js`, con fallback a localStorage
 *   ante fallas de red y sincronización manual sin duplicados.
 * - Importación/exportación de respaldos JSON segura (sin PNGs y anti-prototype-pollution).
 */

export const SUELOS_HISTORY_KEY = "hormigonmix_suelos_lab_history_v1";
export const LEGACY_GEOTECNIA_KEY = "hormigonmix_geotecnia_store_v1";
export const SUELOS_HISTORY_EVENT = "suelos:historial-actualizado";
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export const TIPOS_ENSAYO_SUELOS = {
  base_cte: { codigo: "CTE", label: "Clasificación CTE & Presiones", tabBtnId: "btnSubtabSuelosBaseCte", legacy: false },
  fisicas: { codigo: "FIS", label: "Propiedades Físicas (Trifásico)", tabBtnId: "btnSubtabSuelosFisicas", legacy: false },
  atterberg: { codigo: "ATT", label: "Atterberg & Casagrande", tabBtnId: "btnSubtabSuelosAtterberg", legacy: false },
  granulometria: { codigo: "GRA", label: "Granulometría & Clasificación", tabBtnId: "btnSubtabSuelosGranulometria", legacy: false },
  reconocimiento: { codigo: "REC", label: "Reconocimiento CTE", tabBtnId: "btnSubtabSuelosReconocimiento", legacy: false },
  spt: { codigo: "SPT", label: "Ensayo SPT", tabBtnId: "btnSubtabSuelosSpt", legacy: false },
  proctor: { codigo: "PRO", label: "Proctor & Cono de Arena", tabBtnId: "btnSubtabSuelosProctor", legacy: false },
  dcp: { codigo: "DCP", label: "Sondeo Dinámico (DCP)", tabBtnId: "btnSubtabDcp", legacy: true },
  uscs_aashto: { codigo: "SUELO", label: "USCS / AASHTO (Carga rápida vial)", tabBtnId: "btnSubtabSuelosGranulometria", legacy: true }
};

function isPlainObject(val) {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

/**
 * Copia recursivamente objetos/arreglos JSON descartando `__proto__`,
 * `constructor` y `prototype`, y normalizando `NaN`/`Infinity` a `null`.
 */
export function sanitizePlainObject(value, depth = 0) {
  if (depth > 32) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePlainObject(item, depth + 1));
  }
  if (typeof value === "object") {
    const clean = {};
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      const cleanVal = sanitizePlainObject(value[key], depth + 1);
      if (cleanVal !== undefined) {
        Object.defineProperty(clean, key, {
          value: cleanVal,
          enumerable: true,
          writable: true,
          configurable: true
        });
      }
    }
    return clean;
  }
  return null;
}

function safeCloneJson(val) {
  try {
    return sanitizePlainObject(JSON.parse(JSON.stringify(val ?? null)));
  } catch {
    return null;
  }
}

function normalizeNativeRecord(raw) {
  const rec = isPlainObject(raw) ? raw : {};
  return {
    id: String(rec.id || "").trim(),
    cloud_id: typeof rec.cloud_id === "string" && rec.cloud_id ? rec.cloud_id : null,
    project_id: typeof rec.project_id === "string" && rec.project_id ? rec.project_id : null,
    disciplina: rec.disciplina === "hormigon" || rec.disciplina === "aridos" ? rec.disciplina : "suelos",
    estado: rec.estado === "validado" ? "validado" : "borrador",
    sync_status:
      rec.sync_status === "synced" || rec.sync_status === "pending_sync" ? rec.sync_status : "local",
    fecha: String(rec.fecha || new Date().toISOString()),
    tipo_ensayo: String(rec.tipo_ensayo || ""),
    proyecto: String(rec.proyecto ?? "").trim() || "Obra sin especificar",
    muestra: String(rec.muestra ?? "").trim() || "M-01",
    profundidad: String(rec.profundidad ?? "").trim(),
    observaciones: String(rec.observaciones ?? "").trim(),
    inputs: safeCloneJson(rec.inputs) || {},
    resultados: safeCloneJson(rec.resultados) || {},
    warnings: Array.isArray(rec.warnings) ? rec.warnings.map((w) => String(w)) : [],
    legacy: false
  };
}

function dispatchHistoryEvent() {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new CustomEvent(SUELOS_HISTORY_EVENT));
  }
}

export function loadSuelosHistory() {
  try {
    const raw = localStorage.getItem(SUELOS_HISTORY_KEY);
    if (!raw) return { nextSeq: {}, records: [] };
    const parsed = JSON.parse(raw);
    const records = Array.isArray(parsed?.records)
      ? parsed.records.map((r) => normalizeNativeRecord(r)).filter((r) => r.id && r.tipo_ensayo)
      : [];
    return {
      nextSeq: parsed?.nextSeq && typeof parsed.nextSeq === "object" ? sanitizePlainObject(parsed.nextSeq) || {} : {},
      records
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
  dispatchHistoryEvent();
}

function allocateNextCode(tipo_ensayo, { persistSeq = true } = {}) {
  const meta = TIPOS_ENSAYO_SUELOS[tipo_ensayo];
  if (!meta || meta.legacy) {
    throw new Error(`Tipo de ensayo inválido para guardar: ${String(tipo_ensayo)}`);
  }
  const store = loadSuelosHistory();
  const nextNum = Math.max(1, parseInt(store.nextSeq[tipo_ensayo], 10) || 1);
  store.nextSeq[tipo_ensayo] = nextNum + 1;
  if (persistSeq) {
    try {
      localStorage.setItem(SUELOS_HISTORY_KEY, JSON.stringify(store));
    } catch {
      // ignorar error de cuota localStorage
    }
  }
  return {
    store,
    code: `${meta.codigo}-${String(nextNum).padStart(4, "0")}`
  };
}

function resolveCloudProjectName(rawName) {
  const clean = String(rawName ?? "").trim();
  if (!clean || clean.toLowerCase() === "obra sin especificar") {
    return "Obra Personal";
  }
  return clean;
}

/**
 * Guarda un ensayo de alguno de los 7 submódulos nuevos en localStorage.
 */
export function saveSueloRecord({
  tipo_ensayo,
  proyecto,
  muestra,
  profundidad,
  observaciones,
  inputs,
  resultados,
  warnings,
  project_id = null,
  disciplina = "suelos",
  estado = "borrador",
  sync_status = "local",
  cloud_id = null,
  codigo = ""
}) {
  const meta = TIPOS_ENSAYO_SUELOS[tipo_ensayo];
  if (!meta || meta.legacy) {
    throw new Error(`Tipo de ensayo inválido para guardar: ${String(tipo_ensayo)}`);
  }
  if (!resultados || typeof resultados !== "object") {
    throw new Error("No hay resultados válidos para guardar en el historial.");
  }

  const { store, code } = allocateNextCode(tipo_ensayo, { persistSeq: false });
  const id = String(codigo || "").trim() || code;

  const record = normalizeNativeRecord({
    id,
    cloud_id,
    project_id,
    disciplina,
    estado,
    sync_status,
    fecha: new Date().toISOString(),
    tipo_ensayo,
    proyecto: String(proyecto ?? "").trim() || "Obra sin especificar",
    muestra: String(muestra ?? "").trim() || "M-01",
    profundidad,
    observaciones,
    inputs: safeCloneJson(inputs) || {},
    resultados: safeCloneJson(resultados),
    warnings: Array.isArray(warnings) ? warnings.map((w) => String(w)) : []
  });

  store.records.push(record);
  persistSuelosHistory(store);
  return record;
}

/**
 * Elimina un registro nativo local por su ID. Devuelve true si existía y fue eliminado.
 */
export function deleteSueloRecord(id) {
  const store = loadSuelosHistory();
  const before = store.records.length;
  store.records = store.records.filter((r) => r.id !== id && r.cloud_id !== id);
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
          cloud_id: null,
          project_id: null,
          disciplina: "suelos",
          estado: "borrador",
          sync_status: "local",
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
          cloud_id: null,
          project_id: null,
          disciplina: "suelos",
          estado: "borrador",
          sync_status: "local",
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

function filterAndSortRecords(records, { tipo = "", busqueda = "" } = {}) {
  let out = Array.isArray(records) ? [...records] : [];

  if (tipo && tipo !== "todos") {
    out = out.filter((r) => r.tipo_ensayo === tipo);
  }

  const q = String(busqueda ?? "").trim().toLowerCase();
  if (q) {
    out = out.filter((r) => {
      const text = `${r.id} ${r.proyecto} ${r.muestra} ${r.observaciones}`.toLowerCase();
      return text.includes(q);
    });
  }

  out.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  return out;
}

/**
 * Devuelve lista unificada local (nativos locales + heredados) ordenada por fecha descendente.
 */
export function getUnifiedGeotechRecords({ tipo = "", busqueda = "" } = {}) {
  const nativeRecords = loadSuelosHistory().records;
  const legacyRecords = loadLegacyGeotecniaRecords();
  return filterAndSortRecords([...nativeRecords, ...legacyRecords], { tipo, busqueda });
}

/**
 * Resuelve el cliente Supabase y la sesión actual desde `public/supabase-client.js` (vía `window`).
 */
export async function getSupabaseAuthContext() {
  if (typeof window === "undefined") {
    return { client: null, user: null };
  }
  let client = window.supabase || null;
  const shouldLoadAuth = Boolean(
    window.hasOAuthCallbackParams?.() || window.hasStoredSupabaseSession?.()
  );
  if (!client && shouldLoadAuth && typeof window.ensureSupabaseReady === "function") {
    try {
      client = await window.ensureSupabaseReady();
    } catch {
      client = window.supabase || null;
    }
  }
  if (!client || !client.auth || typeof client.auth.getSession !== "function") {
    return { client: null, user: null };
  }
  try {
    const { data, error } = await client.auth.getSession();
    if (error || !data?.session?.user) {
      return { client, user: null };
    }
    return { client, user: data.session.user };
  } catch {
    return { client, user: null };
  }
}

export function subscribeSuelosAuthChanges(callback) {
  if (typeof window === "undefined" || typeof callback !== "function") {
    return () => {};
  }
  let unsub = null;
  let cancelled = false;

  const attach = (client) => {
    if (cancelled) return;
    if (typeof window.onAuthStateChange === "function") {
      unsub = window.onAuthStateChange(() => callback());
    } else if (client?.auth && typeof client.auth.onAuthStateChange === "function") {
      const res = client.auth.onAuthStateChange(() => callback());
      const subscription = res?.data?.subscription;
      unsub = () => subscription?.unsubscribe?.();
    }
  };

  if (window.supabase) {
    attach(window.supabase);
  } else if (typeof window.onAuthStateChange === "function") {
    unsub = window.onAuthStateChange(() => callback());
  }

  return () => {
    cancelled = true;
    if (typeof unsub === "function") unsub();
  };
}

async function findOrCreateUserProject(client, userId, rawProjectName, projectCache = new Map()) {
  const nombre = resolveCloudProjectName(rawProjectName);
  const cacheKey = nombre.toLowerCase();
  if (projectCache.has(cacheKey)) {
    return projectCache.get(cacheKey);
  }

  const { data: found, error: selErr } = await client
    .from("projects")
    .select("id, nombre")
    .eq("nombre", nombre)
    .limit(1);

  if (selErr) throw new Error(selErr.message || "Error consultando obras en Supabase.");
  if (Array.isArray(found) && found.length > 0 && found[0]?.id) {
    projectCache.set(cacheKey, found[0]);
    return found[0];
  }

  const { data: created, error: insErr } = await client
    .from("projects")
    .insert([{ nombre, owner_id: userId }])
    .select("id, nombre")
    .single();

  if (insErr || !created?.id) {
    throw new Error(insErr?.message || "No se pudo crear la obra en Supabase.");
  }
  projectCache.set(cacheKey, created);
  return created;
}

function mapCloudRowToRecord(row, projectNameMap) {
  return normalizeNativeRecord({
    id: row.codigo || row.id,
    cloud_id: row.id,
    project_id: row.project_id || null,
    disciplina: row.disciplina || "suelos",
    estado: row.estado || "borrador",
    sync_status: "synced",
    fecha: row.created_at || new Date().toISOString(),
    tipo_ensayo: row.tipo_ensayo,
    proyecto: projectNameMap.get(row.project_id) || "Obra Personal",
    muestra: row.muestra || "M-01",
    profundidad: row.profundidad || "",
    observaciones: row.observaciones || "",
    inputs: row.inputs || {},
    resultados: row.resultados || {},
    warnings: Array.isArray(row.warnings) ? row.warnings : []
  });
}

/**
 * Guarda un ensayo en Supabase cuando hay sesión activa; si falla la red o no hay sesión,
 * guarda en localStorage con trazabilidad de estado pendiente o modo local.
 */
export async function saveSueloRecordAsync(payload) {
  const meta = TIPOS_ENSAYO_SUELOS[payload?.tipo_ensayo];
  if (!meta || meta.legacy) {
    throw new Error(`Tipo de ensayo inválido para guardar: ${String(payload?.tipo_ensayo)}`);
  }
  if (!payload?.resultados || typeof payload.resultados !== "object") {
    throw new Error("No hay resultados válidos para guardar en el historial.");
  }

  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    const localRecord = saveSueloRecord({
      ...payload,
      sync_status: "local"
    });
    return {
      record: localRecord,
      storage: "local",
      pendingSync: false,
      notice: "Guardado localmente en este navegador. Iniciá sesión para guardar en tu cuenta."
    };
  }

  const { code } = allocateNextCode(payload.tipo_ensayo, { persistSeq: false });
  const cloudProjectName = resolveCloudProjectName(payload.proyecto);
  const cleanMuestra = String(payload.muestra ?? "").trim() || "M-01";
  const cleanProf = String(payload.profundidad ?? "").trim();
  const cleanObs = String(payload.observaciones ?? "").trim();
  const cleanEstado = payload.estado === "validado" ? "validado" : "borrador";

  try {
    const project = await findOrCreateUserProject(client, user.id, cloudProjectName);
    const { data: inserted, error: insErr } = await client
      .from("lab_records")
      .insert([
        {
          project_id: project.id,
          created_by: user.id,
          codigo: code,
          disciplina: "suelos",
          tipo_ensayo: payload.tipo_ensayo,
          muestra: cleanMuestra,
          profundidad: cleanProf,
          observaciones: cleanObs,
          estado: cleanEstado,
          inputs: safeCloneJson(payload.inputs) || {},
          resultados: safeCloneJson(payload.resultados) || {},
          warnings: Array.isArray(payload.warnings) ? payload.warnings.map((w) => String(w)) : []
        }
      ])
      .select()
      .single();

    if (insErr || !inserted?.id) {
      throw new Error(insErr?.message || "No se pudo guardar en Supabase.");
    }

    // Avanzar contador local de códigos sin duplicar el registro en localStorage
    allocateNextCode(payload.tipo_ensayo, { persistSeq: true });
    const projectMap = new Map([[project.id, project.nombre || cloudProjectName]]);
    const mapped = mapCloudRowToRecord(inserted, projectMap);
    dispatchHistoryEvent();
    return {
      record: mapped,
      storage: "cloud",
      pendingSync: false,
      notice: null
    };
  } catch (err) {
    const fallbackRecord = saveSueloRecord({
      ...payload,
      proyecto: cloudProjectName,
      sync_status: "pending_sync",
      codigo: code
    });
    return {
      record: fallbackRecord,
      storage: "local_fallback",
      pendingSync: true,
      notice: "Guardado localmente; pendiente de sincronizar",
      error: err?.message || "Error de conexión"
    };
  }
}

/**
 * Obtiene registros unificados (nube Supabase si hay sesión + pendientes locales + heredados).
 */
export async function fetchUnifiedGeotechRecordsAsync({ tipo = "", busqueda = "" } = {}) {
  const { client, user } = await getSupabaseAuthContext();
  const localRecords = loadSuelosHistory().records;
  const legacyRecords = loadLegacyGeotecniaRecords();

  if (!client || !user) {
    return {
      records: filterAndSortRecords([...localRecords, ...legacyRecords], { tipo, busqueda }),
      auth: { loggedIn: false, email: null, userId: null },
      pendingLocalCount: localRecords.filter((r) => !r.cloud_id).length,
      cloudError: null
    };
  }

  try {
    const [{ data: projRows, error: projErr }, { data: recRows, error: recErr }] = await Promise.all([
      client.from("projects").select("id, nombre"),
      client
        .from("lab_records")
        .select("*")
        .eq("disciplina", "suelos")
        .order("created_at", { ascending: false })
    ]);

    if (projErr) throw new Error(projErr.message);
    if (recErr) throw new Error(recErr.message);

    const projectMap = new Map();
    if (Array.isArray(projRows)) {
      for (const p of projRows) {
        if (p?.id) projectMap.set(p.id, p.nombre || "Obra Personal");
      }
    }

    const cloudRecords = (Array.isArray(recRows) ? recRows : []).map((row) =>
      mapCloudRowToRecord(row, projectMap)
    );

    const cloudKeys = new Set();
    for (const c of cloudRecords) {
      cloudKeys.add(`${c.tipo_ensayo}::${c.id}`);
      if (c.cloud_id) cloudKeys.add(`cid::${c.cloud_id}`);
    }

    const pendingLocals = localRecords
      .filter((lr) => !cloudKeys.has(`${lr.tipo_ensayo}::${lr.id}`) && (!lr.cloud_id || !cloudKeys.has(`cid::${lr.cloud_id}`)))
      .map((lr) => ({ ...lr, sync_status: "pending_sync" }));

    return {
      records: filterAndSortRecords([...cloudRecords, ...pendingLocals, ...legacyRecords], { tipo, busqueda }),
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      pendingLocalCount: pendingLocals.length,
      cloudError: null
    };
  } catch (err) {
    return {
      records: filterAndSortRecords([...localRecords, ...legacyRecords], { tipo, busqueda }),
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      pendingLocalCount: localRecords.filter((r) => !r.cloud_id).length,
      cloudError: err?.message
        ? `Sin conexión con Supabase (${err.message}); mostrando registros locales.`
        : "Sin conexión con Supabase; mostrando registros locales."
    };
  }
}

/**
 * Elimina un registro de Supabase (si tiene cloud_id) o de localStorage.
 */
export async function deleteSueloRecordAsync(recordOrId) {
  const rec = typeof recordOrId === "object" && recordOrId !== null ? recordOrId : { id: recordOrId };
  if (rec.legacy) {
    return { ok: false, storage: "legacy", error: "Los registros heredados son de solo lectura." };
  }

  if (rec.cloud_id) {
    const { client, user } = await getSupabaseAuthContext();
    if (!client || !user) {
      return { ok: false, storage: "cloud", error: "Iniciá sesión para eliminar ensayos de tu cuenta." };
    }
    try {
      const { data, error } = await client
        .from("lab_records")
        .delete()
        .eq("id", rec.cloud_id)
        .select("id");
      if (error) {
        return { ok: false, storage: "cloud", error: error.message || "Error al eliminar en Supabase." };
      }
      if (!Array.isArray(data) || data.length === 0) {
        return { ok: false, storage: "cloud", error: "No tenés permisos para eliminar este ensayo en la nube." };
      }
      deleteSueloRecord(rec.id || rec.cloud_id);
      dispatchHistoryEvent();
      return { ok: true, storage: "cloud" };
    } catch (err) {
      return { ok: false, storage: "cloud", error: err?.message || "Error de red al eliminar." };
    }
  }

  const deleted = deleteSueloRecord(rec.id);
  return { ok: deleted, storage: "local" };
}

/**
 * Sube a Supabase todos los ensayos locales pendientes del usuario logueado sin duplicar códigos.
 */
export async function syncLocalRecordsToCloud() {
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: 0,
      errors: ["Iniciá sesión para sincronizar tus ensayos locales con tu cuenta."]
    };
  }

  const store = loadSuelosHistory();
  const pending = store.records.filter((r) => !r.cloud_id);
  if (pending.length === 0) {
    return { ok: true, synced: 0, skipped: 0, failed: 0, errors: [] };
  }

  let synced = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];
  const remaining = [...store.records.filter((r) => Boolean(r.cloud_id))];
  const projectCache = new Map();

  let existingKeys = new Set();
  try {
    const { data: existingRows, error: existingErr } = await client
      .from("lab_records")
      .select("id, codigo, tipo_ensayo")
      .eq("disciplina", "suelos");
    if (existingErr) throw new Error(existingErr.message);
    if (Array.isArray(existingRows)) {
      existingKeys = new Set(
        existingRows.map((row) => `${row.tipo_ensayo}::${String(row.codigo || "").trim()}`)
      );
    }
  } catch (err) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: pending.length,
      errors: [err?.message || "No se pudo consultar la nube para verificar duplicados."]
    };
  }

  for (const rec of pending) {
    const dedupKey = `${rec.tipo_ensayo}::${String(rec.id || "").trim()}`;
    if (existingKeys.has(dedupKey)) {
      skipped += 1;
      continue;
    }

    try {
      const project = await findOrCreateUserProject(client, user.id, rec.proyecto, projectCache);
      const { data: inserted, error: insErr } = await client
        .from("lab_records")
        .insert([
          {
            project_id: project.id,
            created_by: user.id,
            codigo: rec.id,
            disciplina: "suelos",
            tipo_ensayo: rec.tipo_ensayo,
            muestra: rec.muestra || "M-01",
            profundidad: rec.profundidad || "",
            observaciones: rec.observaciones || "",
            estado: rec.estado === "validado" ? "validado" : "borrador",
            inputs: safeCloneJson(rec.inputs) || {},
            resultados: safeCloneJson(rec.resultados) || {},
            warnings: Array.isArray(rec.warnings) ? rec.warnings : [],
            created_at: rec.fecha
          }
        ])
        .select("id")
        .single();

      if (insErr || !inserted?.id) {
        throw new Error(insErr?.message || "Error al insertar en Supabase.");
      }
      existingKeys.add(dedupKey);
      synced += 1;
    } catch (err) {
      failed += 1;
      errors.push(`${rec.id}: ${err?.message || "Error de sincronización"}`);
      remaining.push({ ...rec, sync_status: "pending_sync" });
    }
  }

  persistSuelosHistory({
    nextSeq: store.nextSeq,
    records: remaining
  });

  return {
    ok: failed === 0,
    synced,
    skipped,
    failed,
    errors
  };
}

/**
 * Valida extensión `.json` y límite máximo de 5 MB antes de leer el respaldo.
 */
export function validateBackupFileMeta(file) {
  if (!file || typeof file !== "object") {
    return { ok: false, error: "No se seleccionó ningún archivo." };
  }
  const name = String(file.name || "").trim().toLowerCase();
  if (!name.endsWith(".json")) {
    return { ok: false, error: "Formato inválido: solo se permiten archivos de respaldo .json." };
  }
  const size = Number(file.size);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: "El archivo JSON está vacío." };
  }
  if (size > MAX_BACKUP_FILE_BYTES) {
    return { ok: false, error: "El archivo supera el tamaño máximo permitido de 5 MB." };
  }
  return { ok: true, error: null };
}

/**
 * Importa de forma segura un respaldo JSON en el historial local:
 * - Descarta claves peligrosas (`__proto__`, `constructor`, `prototype`).
 * - Valida campos obligatorios (`id`, `tipo_ensayo`, `fecha`, `resultados`).
 * - Omite duplicados por `id`.
 */
export function importSuelosBackupJson(rawText, { existingIds = [] } = {}) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      errors: ["El respaldo JSON está vacío."]
    };
  }
  if (rawText.length > MAX_BACKUP_FILE_BYTES) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      errors: ["El contenido del respaldo supera el límite permitido de 5 MB."]
    };
  }

  let parsedRaw;
  try {
    parsedRaw = JSON.parse(rawText, (key, val) => (DANGEROUS_KEYS.has(key) ? undefined : val));
  } catch {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      errors: ["El archivo no contiene un JSON válido o está corrupto."]
    };
  }

  const cleanRoot = sanitizePlainObject(parsedRaw);
  let candidates = null;
  if (Array.isArray(cleanRoot)) {
    candidates = cleanRoot;
  } else if (isPlainObject(cleanRoot) && Array.isArray(cleanRoot.suelosLab)) {
    candidates = cleanRoot.suelosLab;
  } else if (isPlainObject(cleanRoot) && Array.isArray(cleanRoot.records)) {
    candidates = cleanRoot.records;
  } else if (
    isPlainObject(cleanRoot) &&
    (Array.isArray(cleanRoot.legacyGeotecnia) || Array.isArray(cleanRoot.dcpSurveys) || Array.isArray(cleanRoot.soilSamples))
  ) {
    candidates = [];
  }

  if (!Array.isArray(candidates)) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      errors: ["Estructura de respaldo no reconocida: se esperaba una lista en `suelosLab` o `records`."]
    };
  }

  const store = loadSuelosHistory();
  const seenIds = new Set(store.records.map((r) => r.id));
  for (const extraId of existingIds || []) {
    if (extraId) seenIds.add(String(extraId).trim());
  }

  let imported = 0;
  let skippedDuplicates = 0;
  let rejectedInvalid = 0;

  for (const item of candidates) {
    if (!isPlainObject(item)) {
      rejectedInvalid += 1;
      continue;
    }

    const id = typeof item.id === "string" ? item.id.trim() : "";
    const tipo = typeof item.tipo_ensayo === "string" ? item.tipo_ensayo.trim() : "";
    const fecha = typeof item.fecha === "string" ? item.fecha.trim() : "";
    const meta = TIPOS_ENSAYO_SUELOS[tipo];

    if (
      !id ||
      id.length > 64 ||
      !meta ||
      meta.legacy ||
      !fecha ||
      Number.isNaN(Date.parse(fecha)) ||
      !isPlainObject(item.resultados)
    ) {
      rejectedInvalid += 1;
      continue;
    }

    if (seenIds.has(id)) {
      skippedDuplicates += 1;
      continue;
    }

    const normalized = normalizeNativeRecord({
      ...item,
      id,
      tipo_ensayo: tipo,
      fecha,
      cloud_id: null,
      sync_status: "local"
    });

    const matchSeq = new RegExp(`^${meta.codigo}-(\\d+)$`).exec(id);
    if (matchSeq) {
      const n = parseInt(matchSeq[1], 10);
      if (Number.isFinite(n)) {
        const curNext = parseInt(store.nextSeq[tipo], 10) || 1;
        if (n >= curNext) store.nextSeq[tipo] = n + 1;
      }
    }

    store.records.push(normalized);
    seenIds.add(id);
    imported += 1;
  }

  if (imported > 0) {
    persistSuelosHistory(store);
  }

  const errors = [];
  if (imported === 0 && skippedDuplicates === 0 && rejectedInvalid > 0) {
    errors.push(`Todos los registros (${rejectedInvalid}) resultaron inválidos o incompletos.`);
  } else if (candidates.length === 0) {
    errors.push("El respaldo JSON no contiene ensayos para importar.");
  }

  return {
    ok: imported > 0 || (skippedDuplicates > 0 && rejectedInvalid === 0),
    imported,
    skippedDuplicates,
    rejectedInvalid,
    errors
  };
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
      if (r.conoArena) parts.push(`Cono GC=${r.conoArena.gradoCompactacionPct}% ${r.conoArena.aprobado ? "APROBADO" : "NO CONFORME"}`);
      if (r.controlObra) parts.push(`Testigo GC=${r.controlObra.gradoCompactacionPct}% ${r.controlObra.dictamen}`);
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

export function exportUnifiedHistoryJSON(recordsOverride = null) {
  const nativeRows = Array.isArray(recordsOverride)
    ? recordsOverride.filter((r) => !r.legacy)
    : loadSuelosHistory().records;
  const payload = {
    app: "HormigonIA-V2-LaboratorioSuelos",
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    suelosLab: nativeRows,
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
