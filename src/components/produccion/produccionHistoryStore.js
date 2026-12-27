/**
 * Persistencia en Supabase (disciplina = 'hormigon', tipo_ensayo dedicado por submódulo),
 * fallback localStorage ('hormigonmix_produccion_store_v1'), migración compatible desde
 * 'hormigonmix_geotecnia_store_v1'.freshLogs y respaldo JSON blindado para 4. Producción y Curado.
 * Reutiliza el cliente global de `public/supabase-client.js` vía `window` sin modificarlo.
 */

export const PRODUCCION_STORAGE_KEY = "hormigonmix_produccion_store_v1";
export const LEGACY_GEOTECNIA_STORE_KEY = "hormigonmix_geotecnia_store_v1";
export const PRODUCCION_DISCIPLINA = "hormigon";
export const PRODUCCION_TIPOS_ENSAYO = [
  "recepcion_hormigon_fresco",
  "control_probetas",
  "ajuste_reologico",
  "plan_curado"
];
export const MAX_PRODUCCION_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB
export const PRODUCCION_HISTORY_EVENT = "produccion:historial-actualizado";

const TIPO_PREFIX_MAP = {
  recepcion_hormigon_fresco: "HF",
  control_probetas: "PR",
  ajuste_reologico: "REO",
  plan_curado: "CUR"
};

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(val) {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
}

/**
 * Copia recursivamente descartando `__proto__`, `constructor` y `prototype`
 * y convirtiendo `NaN`/`Infinity` a `null`.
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

function formatProdCode(prefix, num) {
  const n = Math.max(1, parseInt(num, 10) || 1);
  return `${prefix}-${String(n).padStart(4, "0")}`;
}

function generateLocalRecordId(tipo = "recepcion_hormigon_fresco") {
  const prefix = TIPO_PREFIX_MAP[tipo] || "PRD";
  return `prod_${prefix.toLowerCase()}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function defaultCounters() {
  return {
    recepcion_hormigon_fresco: 1,
    control_probetas: 1,
    ajuste_reologico: 1,
    plan_curado: 1
  };
}

function createEmptyStore() {
  return {
    schemaVersion: 1,
    nextCounters: defaultCounters(),
    records: []
  };
}

export function nextCodeForTipo(store, tipo = "recepcion_hormigon_fresco") {
  const safeTipo = PRODUCCION_TIPOS_ENSAYO.includes(tipo) ? tipo : "recepcion_hormigon_fresco";
  const prefix = TIPO_PREFIX_MAP[safeTipo] || "PRD";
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
  return formatProdCode(prefix, currentCounter);
}

/**
 * Normaliza un registro de Producción preservando `tipo_ensayo`, `disciplina = 'hormigon'`,
 * `resultados` (o legado `.result`), `inputs`, `warnings` y metadatos de obra.
 */
export function normalizeProduccionRecord(rawRecord) {
  const clean = isPlainObject(rawRecord) ? sanitizePlainObject(rawRecord) : {};
  const rawTipo = String(clean.tipo_ensayo || "recepcion_hormigon_fresco").trim();
  const tipo_ensayo = PRODUCCION_TIPOS_ENSAYO.includes(rawTipo) ? rawTipo : "recepcion_hormigon_fresco";
  const prefix = TIPO_PREFIX_MAP[tipo_ensayo] || "PRD";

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
  const warnings = Array.isArray(clean.warnings)
    ? clean.warnings.map((w) => String(w))
    : (Array.isArray(rawResultados.alertas) ? rawResultados.alertas.map((w) => String(w)) : []);

  const createdAt =
    typeof clean.createdAt === "string" && clean.createdAt.trim()
      ? clean.createdAt.trim()
      : (typeof clean.created_at === "string" && clean.created_at.trim() ? clean.created_at.trim() : new Date().toISOString());

  const updatedAt =
    typeof clean.updatedAt === "string" && clean.updatedAt.trim()
      ? clean.updatedAt.trim()
      : createdAt;

  const pourDate =
    typeof clean.pour_date === "string" && clean.pour_date.trim()
      ? clean.pour_date.trim()
      : (typeof rawResultados.fecha_moldeo_iso === "string" && rawResultados.fecha_moldeo_iso.trim()
          ? rawResultados.fecha_moldeo_iso.trim()
          : createdAt.slice(0, 10));

  const deliveryNote =
    typeof clean.delivery_note === "string" && clean.delivery_note.trim()
      ? clean.delivery_note.trim()
      : (typeof rawResultados.remito === "string" && rawResultados.remito.trim()
          ? rawResultados.remito.trim()
          : (typeof rawInputs.remito_numero === "string" ? rawInputs.remito_numero.trim() : ""));

  const concreteClass =
    typeof clean.concrete_class === "string" && clean.concrete_class.trim()
      ? clean.concrete_class.trim()
      : (typeof rawResultados.clase === "string" && rawResultados.clase.trim()
          ? rawResultados.clase.trim()
          : (typeof rawInputs.clase_especificada === "string" ? rawInputs.clase_especificada.trim() : ""));

  const mixName =
    typeof clean.mix_name === "string" && clean.mix_name.trim()
      ? clean.mix_name.trim()
      : "";

  const estado = clean.estado === "validado" ? "validado" : "borrador";
  const cloudId = typeof clean.cloud_id === "string" && clean.cloud_id.trim() ? clean.cloud_id.trim() : null;
  const syncStatus =
    clean.sync_status === "synced" || clean.sync_status === "pending_sync" || clean.sync_status === "local"
      ? clean.sync_status
      : (cloudId ? "synced" : "local");

  return {
    id,
    code,
    cloud_id: cloudId,
    project_id: typeof clean.project_id === "string" && clean.project_id ? clean.project_id : null,
    proyecto: resolveCloudProjectName(clean.proyecto || clean.project_name || mixName),
    disciplina: PRODUCCION_DISCIPLINA,
    tipo_ensayo,
    estado,
    sync_status: syncStatus,
    createdAt,
    updatedAt,
    pour_date: pourDate,
    mix_name: mixName,
    delivery_note: deliveryNote,
    concrete_class: concreteClass,
    observaciones: typeof clean.observaciones === "string" ? clean.observaciones : "",
    inputs: rawInputs,
    resultados: rawResultados,
    warnings,
    archived: Boolean(clean.archived)
  };
}

function getStorage(storageArg) {
  if (storageArg) return storageArg;
  if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

/**
 * Lee el almacén heredado `hormigonmix_geotecnia_store_v1` sin modificar sus encuestas DCP/suelos
 * y migra sus `freshLogs` hacia `hormigonmix_produccion_store_v1` sin duplicar.
 */
export function migrateLegacyFreshLogs(storeArg = null, storageArg = null) {
  const storage = getStorage(storageArg);
  const store = storeArg && isPlainObject(storeArg) ? storeArg : createEmptyStore();
  if (!Array.isArray(store.records)) store.records = [];
  if (!isPlainObject(store.nextCounters)) store.nextCounters = defaultCounters();

  if (!storage) return { migrated: 0, store };

  let legacyRaw = null;
  try {
    legacyRaw = storage.getItem(LEGACY_GEOTECNIA_STORE_KEY);
  } catch {
    return { migrated: 0, store };
  }
  if (!legacyRaw) return { migrated: 0, store };

  let parsedLegacy;
  try {
    parsedLegacy = JSON.parse(legacyRaw, (key, val) => (DANGEROUS_KEYS.has(key) ? undefined : val));
  } catch {
    return { migrated: 0, store };
  }
  const freshLogs = Array.isArray(parsedLegacy?.freshLogs) ? parsedLegacy.freshLogs : [];
  if (freshLogs.length === 0) return { migrated: 0, store };

  const seenKeys = new Set();
  for (const r of store.records) {
    if (r?.id) seenKeys.add(String(r.id));
    if (r?.code) seenKeys.add(`${r.tipo_ensayo}::${String(r.code).toUpperCase()}`);
  }

  let migrated = 0;
  let maxHfNum = Math.max(0, (parseInt(store.nextCounters.recepcion_hormigon_fresco, 10) || 1) - 1);

  for (const item of freshLogs) {
    if (!isPlainObject(item)) continue;
    const norm = normalizeProduccionRecord({
      ...item,
      tipo_ensayo: "recepcion_hormigon_fresco",
      resultados: isPlainObject(item.result) ? item.result : item.resultados
    });
    const codeKey = `${norm.tipo_ensayo}::${String(norm.code).toUpperCase()}`;
    if (seenKeys.has(norm.id) || seenKeys.has(codeKey)) continue;

    store.records.push(norm);
    seenKeys.add(norm.id);
    seenKeys.add(codeKey);
    migrated += 1;

    const m = String(norm.code).match(/^HF-(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxHfNum) maxHfNum = n;
    }
  }

  const legacyNext = parseInt(parsedLegacy?.nextFreshId, 10) || 1;
  store.nextCounters.recepcion_hormigon_fresco = Math.max(
    parseInt(store.nextCounters.recepcion_hormigon_fresco, 10) || 1,
    legacyNext,
    maxHfNum + 1
  );

  return { migrated, store };
}

export function loadLocalProduccionStore(storageArg = null) {
  const storage = getStorage(storageArg);
  let store = createEmptyStore();
  let hadExistingStore = false;

  if (storage) {
    try {
      const raw = storage.getItem(PRODUCCION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw, (key, val) => (DANGEROUS_KEYS.has(key) ? undefined : val));
        if (isPlainObject(parsed)) {
          hadExistingStore = true;
          const clean = sanitizePlainObject(parsed);
          store = {
            schemaVersion: 1,
            nextCounters: {
              ...defaultCounters(),
              ...(isPlainObject(clean.nextCounters) ? clean.nextCounters : {})
            },
            records: Array.isArray(clean.records)
              ? clean.records.filter(isPlainObject).map((r) => normalizeProduccionRecord(r))
              : []
          };
        }
      }
    } catch {
      store = createEmptyStore();
    }
  }

  const mig = migrateLegacyFreshLogs(store, storage);
  if ((mig.migrated > 0 || !hadExistingStore) && storage && mig.store.records.length > 0) {
    saveLocalProduccionStore(mig.store, storage);
  }
  return mig.store;
}

export function saveLocalProduccionStore(store, storageArg = null) {
  const storage = getStorage(storageArg);
  const safeStore = {
    schemaVersion: 1,
    nextCounters: {
      ...defaultCounters(),
      ...(isPlainObject(store?.nextCounters) ? store.nextCounters : {})
    },
    records: Array.isArray(store?.records)
      ? store.records.filter(isPlainObject).map((r) => normalizeProduccionRecord(r))
      : []
  };
  if (storage) {
    try {
      storage.setItem(PRODUCCION_STORAGE_KEY, JSON.stringify(safeStore));
    } catch {
      /* ignore quota errors */
    }
  }
  return safeStore;
}

export function buildProduccionBackupPayload(records = []) {
  const list = Array.isArray(records) ? records : [];
  return {
    app: "HormigonIA-V2-Produccion",
    schemaVersion: 1,
    disciplina: PRODUCCION_DISCIPLINA,
    exportedAt: new Date().toISOString(),
    records: list
      .filter((r) => isPlainObject(r))
      .map((r) => safeCloneJson(normalizeProduccionRecord(r)))
      .filter(Boolean)
  };
}

export function validateProduccionBackupFile(file) {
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
  if (size > MAX_PRODUCCION_BACKUP_BYTES) {
    return { ok: false, error: "El archivo supera el tamaño máximo permitido de 5 MB." };
  }
  return { ok: true, error: null };
}

/**
 * Valida e importa un respaldo `.json` de Producción:
 * - Tamaño <= 5 MB
 * - Protección anti-prototype pollution (`__proto__`, `constructor`, `prototype`)
 * - Exige `schemaVersion === 1` y arreglo `records` (o `freshLogs` heredado)
 * - Exige identificador (`code` o `id`), `tipo_ensayo` válido y objeto `resultados`/`result`
 * - Fusión sin sobrescribir duplicados por `id` o `tipo_ensayo::code`
 */
export function importProduccionBackupJson(rawText, existingRecords = []) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newRecords: [],
      errors: ["El respaldo JSON está vacío."]
    };
  }
  if (rawText.length > MAX_PRODUCCION_BACKUP_BYTES) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newRecords: [],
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
      newRecords: [],
      errors: ["El archivo no contiene un JSON válido o está corrupto."]
    };
  }

  const cleanRoot = sanitizePlainObject(parsedRaw);
  const isNewFormat = isPlainObject(cleanRoot) && cleanRoot.schemaVersion === 1 && Array.isArray(cleanRoot.records);
  const isLegacyFreshFormat = isPlainObject(cleanRoot) && cleanRoot.schemaVersion === 1 && Array.isArray(cleanRoot.freshLogs);

  if (!isNewFormat && !isLegacyFreshFormat) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newRecords: [],
      errors: ["Estructura de respaldo inválida: se requiere schemaVersion === 1 y arreglo 'records' (o 'freshLogs')."]
    };
  }

  const sourceList = isNewFormat ? cleanRoot.records : cleanRoot.freshLogs;
  const existingList = Array.isArray(existingRecords) ? existingRecords : [];
  const seenIds = new Set(existingList.map((r) => String(r?.id || "").trim()).filter(Boolean));
  const seenTypeCodes = new Set(
    existingList
      .filter((r) => r?.tipo_ensayo && r?.code)
      .map((r) => `${r.tipo_ensayo}::${String(r.code).trim().toUpperCase()}`)
  );

  let imported = 0;
  let skippedDuplicates = 0;
  let rejectedInvalid = 0;
  const newRecords = [];

  for (const item of sourceList) {
    if (!isPlainObject(item)) {
      rejectedInvalid += 1;
      continue;
    }

    const tipoCandidate = isLegacyFreshFormat
      ? "recepcion_hormigon_fresco"
      : String(item.tipo_ensayo || "").trim();
    const rawCode = typeof item.code === "string" ? item.code.trim() : (typeof item.codigo === "string" ? item.codigo.trim() : "");
    const rawId = typeof item.id === "string" ? item.id.trim() : "";
    const hasResultsObj = isPlainObject(item.resultados) || isPlainObject(item.result);

    if (!PRODUCCION_TIPOS_ENSAYO.includes(tipoCandidate) || (!rawCode && !rawId) || !hasResultsObj) {
      rejectedInvalid += 1;
      continue;
    }

    const norm = normalizeProduccionRecord({
      ...item,
      tipo_ensayo: tipoCandidate,
      id: rawId || `${tipoCandidate}::${rawCode}`,
      code: rawCode || rawId,
      cloud_id: null,
      project_id: null,
      sync_status: "local"
    });

    const typeCodeKey = `${norm.tipo_ensayo}::${String(norm.code).toUpperCase()}`;
    if (seenIds.has(norm.id) || seenTypeCodes.has(typeCodeKey)) {
      skippedDuplicates += 1;
      continue;
    }

    newRecords.push(norm);
    seenIds.add(norm.id);
    seenTypeCodes.add(typeCodeKey);
    imported += 1;
  }

  const errors = [];
  if (imported === 0 && skippedDuplicates === 0 && rejectedInvalid > 0) {
    errors.push(`Todos los registros (${rejectedInvalid}) resultaron inválidos o incompletos.`);
  } else if (sourceList.length === 0) {
    errors.push("El respaldo JSON no contiene registros para importar.");
  }

  return {
    ok: imported > 0 || (skippedDuplicates > 0 && rejectedInvalid === 0),
    imported,
    skippedDuplicates,
    rejectedInvalid,
    newRecords,
    errors
  };
}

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

export function subscribeProduccionAuthChanges(callback) {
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

  if (insErr || !created?.id) {
    throw new Error(insErr?.message || "No se pudo crear la obra en Supabase.");
  }
  projectCache.set(key, created);
  return created;
}

function buildCloudLabRecordPayload(record, projectId, userId, isInsert) {
  const norm = normalizeProduccionRecord(record);
  const sampleLabel =
    norm.delivery_note ||
    norm.concrete_class ||
    norm.mix_name ||
    norm.code;

  const base = {
    codigo: String(norm.code || norm.id),
    muestra: String(sampleLabel || norm.code),
    profundidad: String(norm.pour_date || ""),
    observaciones: String(norm.observaciones || ""),
    estado: norm.estado === "validado" ? "validado" : "borrador",
    inputs:
      safeCloneJson({
        ...norm.inputs,
        mix_name: norm.mix_name,
        delivery_note: norm.delivery_note,
        concrete_class: norm.concrete_class,
        pour_date: norm.pour_date,
        archived: norm.archived,
        local_id: norm.id
      }) || {},
    resultados: safeCloneJson(norm.resultados) || {},
    warnings: safeCloneJson(norm.warnings) || []
  };

  if (isInsert) {
    return {
      ...base,
      project_id: projectId,
      created_by: userId,
      disciplina: PRODUCCION_DISCIPLINA,
      tipo_ensayo: norm.tipo_ensayo
    };
  }
  return {
    ...base,
    updated_at: new Date().toISOString()
  };
}

export function mapCloudRowToProduccionRecord(row, projectMap = new Map()) {
  const inp = isPlainObject(row?.inputs) ? row.inputs : {};
  const res = isPlainObject(row?.resultados) ? row.resultados : {};
  const warns = Array.isArray(row?.warnings) ? row.warnings : [];
  return normalizeProduccionRecord({
    id: row.id,
    cloud_id: row.id,
    code: row.codigo || row.id,
    project_id: row.project_id || null,
    proyecto: projectMap.get(row.project_id) || "Obra Personal",
    disciplina: PRODUCCION_DISCIPLINA,
    tipo_ensayo: row.tipo_ensayo || "recepcion_hormigon_fresco",
    estado: row.estado || "borrador",
    sync_status: "synced",
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
    pour_date: inp.pour_date || row.profundidad || "",
    mix_name: inp.mix_name || "",
    delivery_note: inp.delivery_note || row.muestra || "",
    concrete_class: inp.concrete_class || res.clase || "",
    observaciones: row.observaciones || "",
    inputs: inp,
    resultados: res,
    warnings: warns,
    archived: Boolean(inp.archived)
  });
}

function upsertRecordInStore(store, record) {
  const norm = normalizeProduccionRecord(record);
  const idx = store.records.findIndex(
    (r) =>
      (norm.cloud_id && r.cloud_id === norm.cloud_id) ||
      r.id === norm.id ||
      (r.tipo_ensayo === norm.tipo_ensayo && r.code === norm.code)
  );
  if (idx >= 0) {
    store.records[idx] = norm;
  } else {
    store.records.push(norm);
  }
  return norm;
}

/**
 * Persiste un registro de Producción en Supabase (`lab_records`, `disciplina = 'hormigon'`)
 * con fallback automático a `localStorage["hormigonmix_produccion_store_v1"]` si no hay sesión o falla la red.
 */
export async function saveProduccionRecordAsync(rawRecord, { proyecto = "", storage = null } = {}) {
  if (!rawRecord || typeof rawRecord !== "object") {
    throw new Error("Registro de producción inválido.");
  }

  const store = loadLocalProduccionStore(storage);
  const tipo = PRODUCCION_TIPOS_ENSAYO.includes(rawRecord.tipo_ensayo)
    ? rawRecord.tipo_ensayo
    : "recepcion_hormigon_fresco";
  const code = rawRecord.code ? String(rawRecord.code).trim() : nextCodeForTipo(store, tipo);
  const norm = normalizeProduccionRecord({
    ...rawRecord,
    tipo_ensayo: tipo,
    code,
    id: rawRecord.id || generateLocalRecordId(tipo),
    proyecto: proyecto || rawRecord.proyecto || rawRecord.project_name || rawRecord.mix_name
  });

  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    const savedLocal = upsertRecordInStore(store, { ...norm, sync_status: "local" });
    saveLocalProduccionStore(store, storage);
    return {
      ok: true,
      storage: "local",
      pendingSync: false,
      record: savedLocal,
      notice: "Guardado localmente en este navegador. Iniciá sesión para sincronizar con tu cuenta."
    };
  }

  try {
    let savedRow = null;
    const projectName = resolveCloudProjectName(proyecto || norm.proyecto);

    if (norm.cloud_id) {
      const updatePayload = buildCloudLabRecordPayload(norm, norm.project_id, user.id, false);
      const { data, error } = await client
        .from("lab_records")
        .update(updatePayload)
        .eq("id", norm.cloud_id)
        .select()
        .single();
      if (error || !data?.id) {
        throw new Error(error?.message || "No se pudo actualizar el registro en Supabase.");
      }
      savedRow = data;
    } else {
      const proj = await findOrCreateProject(client, user.id, projectName);
      const insertPayload = buildCloudLabRecordPayload(norm, proj.id, user.id, true);
      const { data, error } = await client
        .from("lab_records")
        .insert([insertPayload])
        .select()
        .single();
      if (error || !data?.id) {
        throw new Error(error?.message || "No se pudo guardar el registro en Supabase.");
      }
      savedRow = data;
    }

    const syncedRecord = upsertRecordInStore(store, {
      ...norm,
      id: savedRow.id,
      cloud_id: savedRow.id,
      project_id: savedRow.project_id || norm.project_id || null,
      proyecto: projectName,
      sync_status: "synced",
      updatedAt: savedRow.updated_at || new Date().toISOString()
    });
    saveLocalProduccionStore(store, storage);

    return {
      ok: true,
      storage: "cloud",
      pendingSync: false,
      record: syncedRecord,
      notice: null
    };
  } catch (err) {
    const fallbackRec = upsertRecordInStore(store, { ...norm, sync_status: "pending_sync" });
    saveLocalProduccionStore(store, storage);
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

/**
 * Lee registros de Producción desde Supabase (`disciplina = 'hormigon'`, `tipo_ensayo in PRODUCCION_TIPOS_ENSAYO`)
 * y los combina con pendientes locales. Sin sesión o ante error de red devuelve el store local.
 */
export async function fetchProduccionRecordsAsync({ tipo_ensayo = null, storage = null } = {}) {
  const localStore = loadLocalProduccionStore(storage);
  const filterRecords = (list) =>
    tipo_ensayo ? list.filter((r) => r.tipo_ensayo === tipo_ensayo) : list;

  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      auth: { loggedIn: false, email: null, userId: null },
      records: filterRecords(localStore.records),
      cloudError: null
    };
  }

  try {
    const [{ data: projRows, error: projErr }, { data: recRows, error: recErr }] = await Promise.all([
      client.from("projects").select("id, nombre"),
      client
        .from("lab_records")
        .select("*")
        .eq("disciplina", PRODUCCION_DISCIPLINA)
        .in("tipo_ensayo", PRODUCCION_TIPOS_ENSAYO)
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

    const cloudRecords = (Array.isArray(recRows) ? recRows : []).map((r) =>
      mapCloudRowToProduccionRecord(r, projectMap)
    );

    const seenCloud = new Set();
    const seenTypeCode = new Set();
    for (const c of cloudRecords) {
      if (c.cloud_id) seenCloud.add(String(c.cloud_id));
      seenTypeCode.add(`${c.tipo_ensayo}::${String(c.code).toUpperCase()}`);
    }

    const pendingLocals = localStore.records.filter((r) => {
      if (r.cloud_id && seenCloud.has(String(r.cloud_id))) return false;
      const key = `${r.tipo_ensayo}::${String(r.code).toUpperCase()}`;
      if (seenTypeCode.has(key)) return false;
      return !r.cloud_id;
    });

    const merged = [...cloudRecords, ...pendingLocals].sort((a, b) =>
      String(a.createdAt || "").localeCompare(String(b.createdAt || ""))
    );

    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      records: filterRecords(merged),
      cloudError: null
    };
  } catch (err) {
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      records: filterRecords(localStore.records),
      cloudError: err?.message || "Error consultando Supabase."
    };
  }
}

/**
 * Sube todos los registros locales pendientes (`!cloud_id`) a `lab_records` sin duplicar por `codigo + tipo_ensayo`.
 */
export async function syncLocalProduccionToCloudAsync({ storage = null } = {}) {
  const localStore = loadLocalProduccionStore(storage);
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
      .eq("disciplina", PRODUCCION_DISCIPLINA)
      .in("tipo_ensayo", PRODUCCION_TIPOS_ENSAYO);
    if (error) throw new Error(error.message);
    if (Array.isArray(rows)) {
      for (const row of rows) {
        const key = `${row.tipo_ensayo}::${String(row.codigo || "").trim().toUpperCase()}`;
        existingByTypeCode.set(key, row);
      }
    }
  } catch (err) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: pending.length,
      updatedRecords: localStore.records,
      errors: [err?.message || "Error verificando registros existentes en Supabase."]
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
      localStore.records[i] = normalizeProduccionRecord({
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
      if (insErr || !inserted?.id) {
        throw new Error(insErr?.message || "Error al insertar en Supabase.");
      }
      synced += 1;
      existingByTypeCode.set(key, inserted);
      localStore.records[i] = normalizeProduccionRecord({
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
      localStore.records[i] = normalizeProduccionRecord({ ...rec, sync_status: "pending_sync" });
    }
  }

  saveLocalProduccionStore(localStore, storage);
  return {
    ok: failed === 0,
    synced,
    skipped,
    failed,
    updatedRecords: localStore.records,
    errors
  };
}

const apiExport = {
  PRODUCCION_STORAGE_KEY,
  LEGACY_GEOTECNIA_STORE_KEY,
  PRODUCCION_DISCIPLINA,
  PRODUCCION_TIPOS_ENSAYO,
  MAX_PRODUCCION_BACKUP_BYTES,
  PRODUCCION_HISTORY_EVENT,
  sanitizePlainObject,
  normalizeProduccionRecord,
  nextCodeForTipo,
  migrateLegacyFreshLogs,
  loadLocalProduccionStore,
  saveLocalProduccionStore,
  buildProduccionBackupPayload,
  validateProduccionBackupFile,
  importProduccionBackupJson,
  getSupabaseAuthContext,
  subscribeProduccionAuthChanges,
  mapCloudRowToProduccionRecord,
  saveProduccionRecordAsync,
  fetchProduccionRecordsAsync,
  syncLocalProduccionToCloudAsync
};

if (typeof window !== "undefined") {
  window.ProduccionHistoryStore = apiExport;
  window.dispatchEvent(new CustomEvent("produccion:store-ready"));
}
