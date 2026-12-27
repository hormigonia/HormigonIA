/**
 * Persistencia en Supabase (disciplina = 'hormigon', tipo_ensayo dedicado para
 * evaluacion_carbono_epd, optimizacion_pareto y calibracion_planta),
 * fallback localStorage ('hormigonmix_optimizacion_store_v1'), respaldo JSON blindado (<= 5 MB)
 * y extractor de roturas reales desde Control de Probetas ('hormigonmix_produccion_store_v1').
 */

export const OPTIMIZACION_STORAGE_KEY = "hormigonmix_optimizacion_store_v1";
export const PRODUCCION_STORAGE_KEY = "hormigonmix_produccion_store_v1";
export const OPTIMIZACION_DISCIPLINA = "hormigon";
export const OPTIMIZACION_TIPOS_ENSAYO = [
  "evaluacion_carbono_epd",
  "optimizacion_pareto",
  "calibracion_planta"
];
export const MAX_OPTIMIZACION_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB
export const OPTIMIZACION_HISTORY_EVENT = "optimizacion:historial-actualizado";
export const ACTIVE_CALIBRATION_EVENT = "optimizacion:calibracion-activa";

const TIPO_PREFIX_MAP = {
  evaluacion_carbono_epd: "GWP",
  optimizacion_pareto: "PAR",
  calibracion_planta: "CAL"
};

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(val) {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

/**
 * Copia recursivamente descartando `__proto__`, `constructor` y `prototype`
 * y convirtiendo `NaN`/`Infinity` en `null`.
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

function resolveCloudProjectName(rawName) {
  const clean = String(rawName ?? "").trim();
  if (!clean || clean.toLowerCase() === "obra sin especificar" || clean.toLowerCase() === "obra local") {
    return "Obra Personal";
  }
  return clean;
}

function formatCode(prefix, num) {
  const n = Math.max(1, parseInt(num, 10) || 1);
  return `${prefix}-${String(n).padStart(4, "0")}`;
}

function generateLocalRecordId(tipo = "evaluacion_carbono_epd") {
  const prefix = TIPO_PREFIX_MAP[tipo] || "OPT";
  return `opt_${prefix.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultCounters() {
  return {
    evaluacion_carbono_epd: 1,
    optimizacion_pareto: 1,
    calibracion_planta: 1
  };
}

function normalizeActiveCalibration(raw) {
  if (!isPlainObject(raw)) return null;
  const clean = sanitizePlainObject(raw);
  const k = Number(clean.k_obra);
  const b = Number(clean.b_obra);
  if (!Number.isFinite(k) || k <= 0 || !Number.isFinite(b) || b <= 0) return null;
  return {
    k_obra: k,
    b_obra: b,
    s_planta: Number.isFinite(Number(clean.s_planta)) ? Number(clean.s_planta) : 4.0,
    n_muestras: parseInt(clean.n_muestras, 10) || 0,
    code: typeof clean.code === "string" ? clean.code : "",
    zona_region: typeof clean.zona_region === "string" ? clean.zona_region : "",
    cemento_iram: typeof clean.cemento_iram === "string" ? clean.cemento_iram : "",
    updatedAt: typeof clean.updatedAt === "string" ? clean.updatedAt : new Date().toISOString()
  };
}

function createEmptyStore() {
  return {
    schemaVersion: 1,
    nextCounters: defaultCounters(),
    activeCalibration: null,
    records: []
  };
}

export function nextCodeForTipo(store, tipo = "evaluacion_carbono_epd") {
  const safeTipo = OPTIMIZACION_TIPOS_ENSAYO.includes(tipo) ? tipo : "evaluacion_carbono_epd";
  const prefix = TIPO_PREFIX_MAP[safeTipo] || "OPT";
  const counters = isPlainObject(store?.nextCounters) ? store.nextCounters : defaultCounters();
  const existing = Array.isArray(store?.records) ? store.records : [];
  let maxSeen = 0;
  const re = new RegExp(`^${prefix}-(\\d+)$`, "i");
  for (const r of existing) {
    const m = String(r?.code || "").match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxSeen) maxSeen = n;
    }
  }
  const currentCounter = Math.max(1, parseInt(counters[safeTipo], 10) || 1, maxSeen + 1);
  counters[safeTipo] = currentCounter + 1;
  if (store && typeof store === "object") {
    store.nextCounters = counters;
  }
  return formatCode(prefix, currentCounter);
}

export function normalizeOptimizacionRecord(rawRecord) {
  const clean = isPlainObject(rawRecord) ? sanitizePlainObject(rawRecord) : {};
  const rawTipo = String(clean.tipo_ensayo || "evaluacion_carbono_epd").trim();
  const tipo_ensayo = OPTIMIZACION_TIPOS_ENSAYO.includes(rawTipo) ? rawTipo : "evaluacion_carbono_epd";
  const prefix = TIPO_PREFIX_MAP[tipo_ensayo] || "OPT";

  const code =
    typeof clean.code === "string" && clean.code.trim()
      ? clean.code.trim()
      : (typeof clean.codigo === "string" && clean.codigo.trim() ? clean.codigo.trim() : `${prefix}-0001`);

  const id =
    typeof clean.id === "string" && clean.id.trim()
      ? clean.id.trim()
      : (clean.cloud_id ? String(clean.cloud_id) : `${tipo_ensayo}::${code}`);

  const rawResultados = isPlainObject(clean.resultados)
    ? clean.resultados
    : (isPlainObject(clean.result) ? clean.result : {});
  const rawInputs = isPlainObject(clean.inputs) ? clean.inputs : {};
  const warnings = Array.isArray(clean.warnings) ? clean.warnings.map((w) => String(w)) : [];

  const createdAt =
    typeof clean.createdAt === "string" && clean.createdAt.trim()
      ? clean.createdAt.trim()
      : (typeof clean.created_at === "string" && clean.created_at.trim() ? clean.created_at.trim() : new Date().toISOString());

  const updatedAt =
    typeof clean.updatedAt === "string" && clean.updatedAt.trim()
      ? clean.updatedAt.trim()
      : createdAt;

  const estado = clean.estado === "validado" ? "validado" : "borrador";
  const cloudId = typeof clean.cloud_id === "string" && clean.cloud_id.trim() ? clean.cloud_id.trim() : null;
  const syncStatus =
    clean.sync_status === "synced" || clean.sync_status === "pending_sync" || clean.sync_status === "local"
      ? clean.sync_status
      : (cloudId ? "synced" : "local");

  const mixName = typeof clean.mix_name === "string" ? clean.mix_name.trim() : "";

  return {
    id,
    code,
    cloud_id: cloudId,
    project_id: typeof clean.project_id === "string" && clean.project_id ? clean.project_id : null,
    proyecto: resolveCloudProjectName(clean.proyecto || clean.project_name || mixName),
    disciplina: OPTIMIZACION_DISCIPLINA,
    tipo_ensayo,
    estado,
    sync_status: syncStatus,
    createdAt,
    updatedAt,
    mix_name: mixName,
    observaciones: typeof clean.observaciones === "string" ? clean.observaciones : "",
    inputs: rawInputs,
    resultados: rawResultados,
    warnings
  };
}

function getStorage(storageArg) {
  if (storageArg) return storageArg;
  if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

export function loadLocalOptimizacionStore(storageArg = null) {
  const storage = getStorage(storageArg);
  let store = createEmptyStore();
  if (!storage) return store;

  try {
    const raw = storage.getItem(OPTIMIZACION_STORAGE_KEY);
    if (!raw) return store;
    const parsed = JSON.parse(raw, (key, val) => (DANGEROUS_KEYS.has(key) ? undefined : val));
    if (isPlainObject(parsed)) {
      const clean = sanitizePlainObject(parsed);
      store = {
        schemaVersion: 1,
        nextCounters: {
          ...defaultCounters(),
          ...(isPlainObject(clean.nextCounters) ? clean.nextCounters : {})
        },
        activeCalibration: normalizeActiveCalibration(clean.activeCalibration),
        records: Array.isArray(clean.records)
          ? clean.records.filter(isPlainObject).map((r) => normalizeOptimizacionRecord(r))
          : []
      };
    }
  } catch {
    store = createEmptyStore();
  }
  return store;
}

export function saveLocalOptimizacionStore(store, storageArg = null) {
  const storage = getStorage(storageArg);
  const safeStore = {
    schemaVersion: 1,
    nextCounters: {
      ...defaultCounters(),
      ...(isPlainObject(store?.nextCounters) ? store.nextCounters : {})
    },
    activeCalibration: normalizeActiveCalibration(store?.activeCalibration),
    records: Array.isArray(store?.records)
      ? store.records.filter(isPlainObject).map((r) => normalizeOptimizacionRecord(r))
      : []
  };
  if (storage) {
    try {
      storage.setItem(OPTIMIZACION_STORAGE_KEY, JSON.stringify(safeStore));
    } catch {
      /* ignore quota errors */
    }
  }
  return safeStore;
}

export function getActiveCalibrationLocal(storageArg = null) {
  return loadLocalOptimizacionStore(storageArg).activeCalibration || null;
}

export function setActiveCalibrationLocal(calData, storageArg = null) {
  const store = loadLocalOptimizacionStore(storageArg);
  store.activeCalibration = normalizeActiveCalibration(calData);
  const saved = saveLocalOptimizacionStore(store, storageArg);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ACTIVE_CALIBRATION_EVENT, { detail: saved.activeCalibration }));
  }
  return saved.activeCalibration;
}

export function buildOptimizacionBackupPayload(records = [], activeCalibration = null) {
  const list = Array.isArray(records) ? records : [];
  return {
    app: "HormigonIA-V2-Optimizacion",
    schemaVersion: 1,
    disciplina: OPTIMIZACION_DISCIPLINA,
    exportedAt: new Date().toISOString(),
    activeCalibration: normalizeActiveCalibration(activeCalibration),
    records: list
      .filter((r) => isPlainObject(r))
      .map((r) => safeCloneJson(normalizeOptimizacionRecord(r)))
      .filter(Boolean)
  };
}

export function validateOptimizacionBackupFile(file) {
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
  if (size > MAX_OPTIMIZACION_BACKUP_BYTES) {
    return { ok: false, error: "El archivo supera el tamaño máximo permitido de 5 MB." };
  }
  return { ok: true, error: null };
}

export function importOptimizacionBackupJson(rawText, existingRecords = []) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return { ok: false, imported: 0, skippedDuplicates: 0, rejectedInvalid: 0, newRecords: [], activeCalibration: null, errors: ["Archivo JSON vacío."] };
  }
  if (rawText.length > MAX_OPTIMIZACION_BACKUP_BYTES * 1.2) {
    return { ok: false, imported: 0, skippedDuplicates: 0, rejectedInvalid: 0, newRecords: [], activeCalibration: null, errors: ["Contenido excede el máximo de 5 MB."] };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText, (key, val) => (DANGEROUS_KEYS.has(key) ? undefined : val));
  } catch {
    return { ok: false, imported: 0, skippedDuplicates: 0, rejectedInvalid: 0, newRecords: [], activeCalibration: null, errors: ["JSON corrupto o malformado."] };
  }

  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1 || !Array.isArray(parsed.records)) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newRecords: [],
      activeCalibration: null,
      errors: ["Esquema de respaldo inválido (requiere schemaVersion: 1 y arreglo 'records')."]
    };
  }

  const seenIds = new Set();
  const seenTypeCodes = new Set();
  for (const r of Array.isArray(existingRecords) ? existingRecords : []) {
    if (r?.id) seenIds.add(String(r.id));
    if (r?.code && r?.tipo_ensayo) seenTypeCodes.add(`${r.tipo_ensayo}::${String(r.code).toUpperCase()}`);
  }

  let imported = 0;
  let skippedDuplicates = 0;
  let rejectedInvalid = 0;
  const newRecords = [];

  for (const item of parsed.records) {
    if (
      !isPlainObject(item) ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      typeof item.tipo_ensayo !== "string" ||
      !OPTIMIZACION_TIPOS_ENSAYO.includes(item.tipo_ensayo.trim()) ||
      !isPlainObject(item.resultados)
    ) {
      rejectedInvalid += 1;
      continue;
    }

    const norm = normalizeOptimizacionRecord({
      ...item,
      cloud_id: null,
      sync_status: "local"
    });
    const key = `${norm.tipo_ensayo}::${String(norm.code).toUpperCase()}`;
    if (seenIds.has(norm.id) || seenTypeCodes.has(key)) {
      skippedDuplicates += 1;
      continue;
    }

    newRecords.push(norm);
    seenIds.add(norm.id);
    seenTypeCodes.add(key);
    imported += 1;
  }

  const errors = [];
  if (imported === 0 && skippedDuplicates === 0 && rejectedInvalid > 0) {
    errors.push(`Todos los registros (${rejectedInvalid}) resultaron inválidos o incompletos.`);
  } else if (parsed.records.length === 0) {
    errors.push("El respaldo JSON no contiene registros para importar.");
  }

  return {
    ok: imported > 0 || (skippedDuplicates > 0 && rejectedInvalid === 0),
    imported,
    skippedDuplicates,
    rejectedInvalid,
    newRecords,
    activeCalibration: normalizeActiveCalibration(parsed.activeCalibration),
    errors
  };
}

/**
 * Extrae roturas reales de probetas guardadas en 4. Producción y Curado (`hormigonmix_produccion_store_v1`)
 * para pre-cargar la tabla de Calibración OLS sin simular datos.
 */
export function extractProbetasSamplesForCalibration(storageArg = null) {
  const storage = getStorage(storageArg);
  if (!storage) return [];
  let raw = null;
  try {
    raw = storage.getItem(PRODUCCION_STORAGE_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  let parsed;
  try {
    parsed = JSON.parse(raw, (key, val) => (DANGEROUS_KEYS.has(key) ? undefined : val));
  } catch {
    return [];
  }
  const recs = Array.isArray(parsed?.records) ? parsed.records : [];
  const samples = [];
  for (const r of recs) {
    if (r?.tipo_ensayo !== "control_probetas") continue;
    const amasadas = Array.isArray(r?.resultados?.amasadas) ? r.resultados.amasadas : [];
    const wcGuess = Number(r?.inputs?.wc);
    const aireGuess = Number(r?.inputs?.aire_pct);
    amasadas.forEach((am, idx) => {
      if (am?.anulada) return;
      const media = Number(am?.media_mpa);
      if (!Number.isFinite(media) || media <= 0) return;
      samples.push({
        etiqueta: `${r.code || "PR"}-A${am.indice ?? idx + 1}`,
        wc: Number.isFinite(wcGuess) && wcGuess > 0 && wcGuess <= 1.5 ? wcGuess : 0.48,
        edad_dias: Number.isFinite(Number(r?.inputs?.edad_dias)) && Number(r?.inputs?.edad_dias) >= 1 && Number(r?.inputs?.edad_dias) <= 365
          ? Number(r.inputs.edad_dias)
          : 28,
        fcm_28d: Math.round(media * 100) / 100,
        aire_pct: Number.isFinite(aireGuess) && aireGuess >= 0 && aireGuess <= 25 ? aireGuess : 1.5
      });
    });
  }
  return samples;
}

export async function getSupabaseAuthContext() {
  if (typeof window === "undefined") return { client: null, user: null };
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
    if (error || !data?.session?.user) return { client, user: null };
    return { client, user: data.session.user };
  } catch {
    return { client, user: null };
  }
}

export function subscribeOptimizacionAuthChanges(callback) {
  if (typeof window === "undefined" || typeof callback !== "function") return () => {};
  let unsub = null;
  let cancelled = false;
  const attach = (client) => {
    if (cancelled) return;
    if (typeof window.onAuthStateChange === "function") {
      unsub = window.onAuthStateChange(() => callback());
    } else if (client?.auth && typeof client.auth.onAuthStateChange === "function") {
      const res = client.auth.onAuthStateChange(() => callback());
      unsub = () => res?.data?.subscription?.unsubscribe?.();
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

async function findOrCreateProject(client, userId, rawProjectName, projectCache = new Map()) {
  const nombre = resolveCloudProjectName(rawProjectName);
  const key = nombre.toLowerCase();
  if (projectCache.has(key)) return projectCache.get(key);

  const { data: found, error: selErr } = await client
    .from("projects")
    .select("id, nombre")
    .eq("nombre", nombre)
    .limit(1);
  if (selErr) throw new Error(selErr.message || "Error consultando obras en Supabase.");
  if (Array.isArray(found) && found.length > 0 && found[0]?.id) {
    projectCache.set(key, found[0]);
    return found[0];
  }

  const { data: created, error: insErr } = await client
    .from("projects")
    .insert([{ nombre, owner_id: userId }])
    .select("id, nombre")
    .single();
  if (insErr || !created?.id) throw new Error(insErr?.message || "No se pudo crear la obra en Supabase.");
  projectCache.set(key, created);
  return created;
}

function buildCloudLabRecordPayload(record, projectId, userId, isInsert) {
  const norm = normalizeOptimizacionRecord(record);
  const base = {
    codigo: String(norm.code || norm.id),
    muestra: String(norm.mix_name || norm.code),
    profundidad: "",
    observaciones: String(norm.observaciones || ""),
    estado: norm.estado === "validado" ? "validado" : "borrador",
    inputs: safeCloneJson({ ...norm.inputs, mix_name: norm.mix_name, local_id: norm.id }) || {},
    resultados: safeCloneJson(norm.resultados) || {},
    warnings: safeCloneJson(norm.warnings) || []
  };
  if (isInsert) {
    return {
      ...base,
      project_id: projectId,
      created_by: userId,
      disciplina: OPTIMIZACION_DISCIPLINA,
      tipo_ensayo: norm.tipo_ensayo
    };
  }
  return { ...base, updated_at: new Date().toISOString() };
}

export function mapCloudRowToOptimizacionRecord(row, projectMap = new Map()) {
  const inp = isPlainObject(row?.inputs) ? row.inputs : {};
  const res = isPlainObject(row?.resultados) ? row.resultados : {};
  const warns = Array.isArray(row?.warnings) ? row.warnings : [];
  return normalizeOptimizacionRecord({
    id: row.id,
    cloud_id: row.id,
    code: row.codigo || row.id,
    project_id: row.project_id || null,
    proyecto: projectMap.get(row.project_id) || "Obra Personal",
    disciplina: OPTIMIZACION_DISCIPLINA,
    tipo_ensayo: row.tipo_ensayo || "evaluacion_carbono_epd",
    estado: row.estado || "borrador",
    sync_status: "synced",
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
    mix_name: inp.mix_name || row.muestra || "",
    observaciones: row.observaciones || "",
    inputs: inp,
    resultados: res,
    warnings: warns
  });
}

function upsertRecordInStore(store, record) {
  const norm = normalizeOptimizacionRecord(record);
  const idx = store.records.findIndex(
    (r) =>
      (norm.cloud_id && r.cloud_id === norm.cloud_id) ||
      r.id === norm.id ||
      (r.tipo_ensayo === norm.tipo_ensayo && r.code === norm.code)
  );
  if (idx >= 0) store.records[idx] = norm;
  else store.records.push(norm);
  return norm;
}

export async function saveOptimizacionRecordAsync(rawRecord, { proyecto = "", storage = null } = {}) {
  if (!rawRecord || typeof rawRecord !== "object") {
    throw new Error("Registro de optimización inválido.");
  }
  const store = loadLocalOptimizacionStore(storage);
  const tipo = OPTIMIZACION_TIPOS_ENSAYO.includes(rawRecord.tipo_ensayo)
    ? rawRecord.tipo_ensayo
    : "evaluacion_carbono_epd";
  const code = rawRecord.code ? String(rawRecord.code).trim() : nextCodeForTipo(store, tipo);
  const norm = normalizeOptimizacionRecord({
    ...rawRecord,
    tipo_ensayo: tipo,
    code,
    id: rawRecord.id || generateLocalRecordId(tipo),
    proyecto: proyecto || rawRecord.proyecto || rawRecord.mix_name
  });

  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    const savedLocal = upsertRecordInStore(store, { ...norm, sync_status: "local" });
    saveLocalOptimizacionStore(store, storage);
    return {
      ok: true,
      storage: "local",
      pendingSync: false,
      record: savedLocal,
      notice: "Guardado localmente en este navegador. Iniciá sesión para sincronizar con tu cuenta."
    };
  }

  try {
    const projectName = resolveCloudProjectName(proyecto || norm.proyecto);
    const proj = await findOrCreateProject(client, user.id, projectName);
    const insertPayload = buildCloudLabRecordPayload(norm, proj.id, user.id, true);
    const { data, error } = await client.from("lab_records").insert([insertPayload]).select().single();
    if (error || !data?.id) throw new Error(error?.message || "No se pudo guardar en Supabase.");

    const syncedRecord = upsertRecordInStore(store, {
      ...norm,
      id: data.id,
      cloud_id: data.id,
      project_id: data.project_id || proj.id,
      proyecto: projectName,
      sync_status: "synced",
      updatedAt: data.updated_at || new Date().toISOString()
    });
    saveLocalOptimizacionStore(store, storage);
    return { ok: true, storage: "cloud", pendingSync: false, record: syncedRecord, notice: null };
  } catch (err) {
    const fallbackRec = upsertRecordInStore(store, { ...norm, sync_status: "pending_sync" });
    saveLocalOptimizacionStore(store, storage);
    return {
      ok: false,
      storage: "local_fallback",
      pendingSync: true,
      record: fallbackRec,
      notice: "Guardado localmente; pendiente de sincronizar",
      error: err?.message || "Error de conexión"
    };
  }
}

export async function fetchOptimizacionRecordsAsync({ tipo_ensayo = null, storage = null } = {}) {
  const localStore = loadLocalOptimizacionStore(storage);
  const filterFn = (list) => (tipo_ensayo ? list.filter((r) => r.tipo_ensayo === tipo_ensayo) : list);

  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return { auth: { loggedIn: false, email: null, userId: null }, records: filterFn(localStore.records), cloudError: null };
  }

  try {
    const [{ data: projRows, error: projErr }, { data: recRows, error: recErr }] = await Promise.all([
      client.from("projects").select("id, nombre"),
      client
        .from("lab_records")
        .select("*")
        .eq("disciplina", OPTIMIZACION_DISCIPLINA)
        .in("tipo_ensayo", OPTIMIZACION_TIPOS_ENSAYO)
        .order("created_at", { ascending: false })
    ]);
    if (projErr) throw new Error(projErr.message);
    if (recErr) throw new Error(recErr.message);

    const projectMap = new Map();
    for (const p of Array.isArray(projRows) ? projRows : []) {
      if (p?.id) projectMap.set(p.id, p.nombre || "Obra Personal");
    }

    const cloudRecords = (Array.isArray(recRows) ? recRows : []).map((r) =>
      mapCloudRowToOptimizacionRecord(r, projectMap)
    );
    const seenCloud = new Set(cloudRecords.map((c) => String(c.cloud_id)).filter(Boolean));
    const seenTypeCode = new Set(cloudRecords.map((c) => `${c.tipo_ensayo}::${String(c.code).toUpperCase()}`));
    const pendingLocals = localStore.records.filter((r) => {
      if (r.cloud_id && seenCloud.has(String(r.cloud_id))) return false;
      if (seenTypeCode.has(`${r.tipo_ensayo}::${String(r.code).toUpperCase()}`)) return false;
      return !r.cloud_id;
    });

    const merged = [...cloudRecords, ...pendingLocals].sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
    );
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      records: filterFn(merged),
      cloudError: null
    };
  } catch (err) {
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      records: filterFn(localStore.records),
      cloudError: err?.message || "Error consultando Supabase."
    };
  }
}

export async function deleteOptimizacionRecordAsync(recordId, { storage = null } = {}) {
  const store = loadLocalOptimizacionStore(storage);
  const target = store.records.find((r) => r.id === recordId || r.cloud_id === recordId);
  store.records = store.records.filter((r) => r.id !== recordId && r.cloud_id !== recordId);
  saveLocalOptimizacionStore(store, storage);

  const cloudId = target?.cloud_id || (String(recordId).includes("-") && !String(recordId).startsWith("opt_") ? recordId : null);
  const { client, user } = await getSupabaseAuthContext();
  if (client && user && cloudId) {
    try {
      await client.from("lab_records").delete().eq("id", cloudId);
    } catch {
      /* ignore cloud delete error */
    }
  }
  return { ok: true };
}

export async function syncLocalOptimizacionToCloudAsync({ storage = null } = {}) {
  const localStore = loadLocalOptimizacionStore(storage);
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: 0,
      updatedRecords: localStore.records,
      errors: ["Iniciá sesión para sincronizar tus registros con tu cuenta."]
    };
  }

  const pending = localStore.records.filter((r) => !r.cloud_id);
  if (pending.length === 0) {
    return { ok: true, synced: 0, skipped: 0, failed: 0, updatedRecords: localStore.records, errors: [] };
  }

  const existingByTypeCode = new Map();
  try {
    const { data: rows, error } = await client
      .from("lab_records")
      .select("id, project_id, codigo, tipo_ensayo")
      .eq("disciplina", OPTIMIZACION_DISCIPLINA)
      .in("tipo_ensayo", OPTIMIZACION_TIPOS_ENSAYO);
    if (error) throw new Error(error.message);
    for (const row of Array.isArray(rows) ? rows : []) {
      existingByTypeCode.set(`${row.tipo_ensayo}::${String(row.codigo || "").trim().toUpperCase()}`, row);
    }
  } catch (err) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: pending.length,
      updatedRecords: localStore.records,
      errors: [err?.message || "Error verificando registros en Supabase."]
    };
  }

  let synced = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];
  const projectCache = new Map();

  for (let i = 0; i < localStore.records.length; i++) {
    const rec = localStore.records[i];
    if (rec.cloud_id) continue;

    const key = `${rec.tipo_ensayo}::${String(rec.code || "").trim().toUpperCase()}`;
    const existing = existingByTypeCode.get(key);
    if (existing) {
      skipped += 1;
      localStore.records[i] = normalizeOptimizacionRecord({
        ...rec,
        id: existing.id,
        cloud_id: existing.id,
        project_id: existing.project_id || rec.project_id || null,
        sync_status: "synced"
      });
      continue;
    }

    try {
      const proj = await findOrCreateProject(client, user.id, rec.proyecto, projectCache);
      const payload = buildCloudLabRecordPayload(rec, proj.id, user.id, true);
      const { data: inserted, error: insErr } = await client
        .from("lab_records")
        .insert([payload])
        .select("id, project_id, updated_at")
        .single();
      if (insErr || !inserted?.id) throw new Error(insErr?.message || "Error al insertar en Supabase.");
      synced += 1;
      existingByTypeCode.set(key, inserted);
      localStore.records[i] = normalizeOptimizacionRecord({
        ...rec,
        id: inserted.id,
        cloud_id: inserted.id,
        project_id: inserted.project_id || proj.id,
        proyecto: proj.nombre,
        sync_status: "synced",
        updatedAt: inserted.updated_at || rec.updatedAt
      });
    } catch (err) {
      failed += 1;
      errors.push(`${rec.code}: ${err?.message || "Error al sincronizar"}`);
      localStore.records[i] = normalizeOptimizacionRecord({ ...rec, sync_status: "pending_sync" });
    }
  }

  saveLocalOptimizacionStore(localStore, storage);
  return { ok: failed === 0, synced, skipped, failed, updatedRecords: localStore.records, errors };
}

const apiExport = {
  OPTIMIZACION_STORAGE_KEY,
  PRODUCCION_STORAGE_KEY,
  OPTIMIZACION_DISCIPLINA,
  OPTIMIZACION_TIPOS_ENSAYO,
  MAX_OPTIMIZACION_BACKUP_BYTES,
  OPTIMIZACION_HISTORY_EVENT,
  ACTIVE_CALIBRATION_EVENT,
  sanitizePlainObject,
  normalizeOptimizacionRecord,
  nextCodeForTipo,
  loadLocalOptimizacionStore,
  saveLocalOptimizacionStore,
  getActiveCalibrationLocal,
  setActiveCalibrationLocal,
  buildOptimizacionBackupPayload,
  validateOptimizacionBackupFile,
  importOptimizacionBackupJson,
  extractProbetasSamplesForCalibration,
  getSupabaseAuthContext,
  subscribeOptimizacionAuthChanges,
  mapCloudRowToOptimizacionRecord,
  saveOptimizacionRecordAsync,
  fetchOptimizacionRecordsAsync,
  deleteOptimizacionRecordAsync,
  syncLocalOptimizacionToCloudAsync
};

if (typeof window !== "undefined") {
  window.OptimizacionHistoryStore = apiExport;
  window.dispatchEvent(new CustomEvent("optimizacion:store-ready"));
}
