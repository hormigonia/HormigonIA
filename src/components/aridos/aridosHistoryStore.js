/**
 * Persistencia en Supabase (disciplina = 'aridos', tipo_ensayo = 'lote_arido'),
 * historial diario real de humedad (`moistureHistory`) y respaldo JSON blindado
 * para el módulo 2. Laboratorio de Áridos.
 * Reutiliza el cliente global de `public/supabase-client.js` vía `window`.
 */

export const ARIDOS_LOTS_STORE_KEY = "hormigonmix_aridos_lotes_v1";
export const ARIDOS_HISTORY_EVENT = "aridos:historial-actualizado";
export const MAX_ARIDOS_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB
export const VALID_AGGREGATE_TYPES = ["arena", "gravilla", "grava", "grava2"];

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

function normalizeMoistureHistory(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  for (const item of rawList) {
    if (!isPlainObject(item)) continue;
    const h = Number(item.h_pct);
    if (!Number.isFinite(h) || h < 0) continue;
    const heqNum = item.h_eq === null || item.h_eq === undefined ? null : Number(item.h_eq);
    out.push({
      timestamp: typeof item.timestamp === "string" && item.timestamp ? item.timestamp : new Date().toISOString(),
      h_pct: Number(h.toFixed(2)),
      h_eq: heqNum !== null && Number.isFinite(heqNum) && heqNum >= 0 ? Number(heqNum.toFixed(1)) : null
    });
  }
  return out;
}

function resolveCloudProjectName(rawName) {
  const clean = String(rawName ?? "").trim();
  if (!clean || clean.toLowerCase() === "obra sin especificar") {
    return "Obra Personal";
  }
  return clean;
}

/**
 * Valida extensión `.json` y tamaño máximo `<= 5 MB`.
 */
export function validateAridosBackupFile(file) {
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
  if (size > MAX_ARIDOS_BACKUP_BYTES) {
    return { ok: false, error: "El archivo supera el tamaño máximo permitido de 5 MB." };
  }
  return { ok: true, error: null };
}

/**
 * Valida e importa un respaldo JSON de lotes de áridos:
 * - Descarta `__proto__`, `constructor`, `prototype`
 * - Exige `schemaVersion === 1` y `lots` array
 * - Valida estructura obligatoria (`code`, `aggregateType`, `rawLab`)
 * - Omite duplicados por `code` (modo fusión sin pisar lotes existentes)
 */
export function importAridosBackupJson(rawText, existingLots = []) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newLots: [],
      nextId: 1,
      errors: ["El respaldo JSON está vacío."]
    };
  }
  if (rawText.length > MAX_ARIDOS_BACKUP_BYTES) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newLots: [],
      nextId: 1,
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
      newLots: [],
      nextId: 1,
      errors: ["El archivo no contiene un JSON válido o está corrupto."]
    };
  }

  const cleanRoot = sanitizePlainObject(parsedRaw);
  if (!isPlainObject(cleanRoot) || cleanRoot.schemaVersion !== 1 || !Array.isArray(cleanRoot.lots)) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newLots: [],
      nextId: 1,
      errors: ["Estructura de respaldo inválida: se requiere schemaVersion === 1 y arreglo 'lots'."]
    };
  }

  const seenCodes = new Set(
    (Array.isArray(existingLots) ? existingLots : [])
      .map((l) => String(l?.code || "").trim())
      .filter(Boolean)
  );

  let imported = 0;
  let skippedDuplicates = 0;
  let rejectedInvalid = 0;
  const newLots = [];

  for (const rawLot of cleanRoot.lots) {
    if (!isPlainObject(rawLot)) {
      rejectedInvalid += 1;
      continue;
    }

    const code = typeof rawLot.code === "string" ? rawLot.code.trim() : "";
    const aggregateType = typeof rawLot.aggregateType === "string" ? rawLot.aggregateType.trim() : "";
    if (
      !code ||
      code.length > 32 ||
      !VALID_AGGREGATE_TYPES.includes(aggregateType) ||
      !isPlainObject(rawLot.rawLab)
    ) {
      rejectedInvalid += 1;
      continue;
    }

    if (seenCodes.has(code)) {
      skippedDuplicates += 1;
      continue;
    }

    const normalized = {
      ...rawLot,
      code,
      label: typeof rawLot.label === "string" && rawLot.label.trim() ? rawLot.label.trim() : code,
      aggregateType,
      aathType: typeof rawLot.aathType === "string" ? rawLot.aathType : (aggregateType === "arena" ? "rodado_rio" : "triturado_granitico"),
      sieveStandard: typeof rawLot.sieveStandard === "string" ? rawLot.sieveStandard : "ASTM",
      statModel: typeof rawLot.statModel === "string" ? rawLot.statModel : "mean",
      sieves: isPlainObject(rawLot.sieves) ? rawLot.sieves : {},
      rawLab: rawLot.rawLab,
      iterations: Array.isArray(rawLot.iterations) ? rawLot.iterations : [],
      moistureHistory: normalizeMoistureHistory(rawLot.moistureHistory),
      archived: Boolean(rawLot.archived),
      cloud_id: null,
      project_id: null,
      disciplina: "aridos",
      sync_status: "local"
    };

    newLots.push(normalized);
    seenCodes.add(code);
    imported += 1;
  }

  const maxExistingCode = (Array.isArray(existingLots) ? existingLots : []).reduce(
    (mx, l) => Math.max(mx, parseInt(l?.code, 10) || 0),
    0
  );
  const maxNewCode = newLots.reduce((mx, l) => Math.max(mx, parseInt(l.code, 10) || 0), 0);
  const nextId = Math.max(parseInt(cleanRoot.nextId, 10) || 1, maxExistingCode + 1, maxNewCode + 1, 1);

  const errors = [];
  if (imported === 0 && skippedDuplicates === 0 && rejectedInvalid > 0) {
    errors.push(`Todos los lotes (${rejectedInvalid}) resultaron inválidos o incompletos.`);
  } else if (cleanRoot.lots.length === 0) {
    errors.push("El respaldo JSON no contiene lotes para importar.");
  }

  return {
    ok: imported > 0 || (skippedDuplicates > 0 && rejectedInvalid === 0),
    imported,
    skippedDuplicates,
    rejectedInvalid,
    newLots,
    nextId,
    errors
  };
}

/**
 * Registra una medición diaria en `lot.moistureHistory` sin modificar `lot.iterations`.
 */
export function appendDailyMoistureEntry(lot, { h_pct, h_eq = null, timestamp = new Date().toISOString() } = {}) {
  if (!lot || typeof lot !== "object") {
    throw new Error("Lote inválido para registrar humedad.");
  }
  const hNum = Number(h_pct);
  if (!Number.isFinite(hNum) || hNum < 0) {
    throw new Error("La humedad porcentual (H) debe ser un número finito >= 0.");
  }
  const heqNum = h_eq === null || h_eq === undefined || h_eq === "" ? null : Number(h_eq);
  const entry = {
    timestamp: String(timestamp || new Date().toISOString()),
    h_pct: Number(hNum.toFixed(2)),
    h_eq: heqNum !== null && Number.isFinite(heqNum) && heqNum >= 0 ? Number(heqNum.toFixed(1)) : null
  };

  if (!Array.isArray(lot.moistureHistory)) {
    lot.moistureHistory = [];
  }
  lot.moistureHistory.push(entry);
  lot.moistureUpdatedAt = entry.timestamp;
  lot.updatedAt = entry.timestamp;
  if (lot.metrics && typeof lot.metrics === "object") {
    lot.metrics.humidityPct = entry.h_pct;
    if (entry.h_eq !== null) {
      lot.metrics.equivMoistLm3 = entry.h_eq;
    }
  }
  return { entry, lot };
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

export function subscribeAridosAuthChanges(callback) {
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
    // Encola el listener en supabase-client.js sin descargar el SDK en visitas anónimas frías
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

function buildCloudRecordPayload(lot, projectId, userId, isInsert) {
  const base = {
    codigo: String(lot.code || ""),
    muestra: String(lot.label || lot.aggregateType || ""),
    estado: lot.status === "active" ? "validado" : "borrador",
    inputs: safeCloneJson({
      aggregateType: lot.aggregateType,
      aathType: lot.aathType,
      sieveStandard: lot.sieveStandard,
      statModel: lot.statModel || "mean",
      label: lot.label || "",
      archived: Boolean(lot.archived),
      iterations: Array.isArray(lot.iterations) ? lot.iterations : [],
      moistureHistory: normalizeMoistureHistory(lot.moistureHistory)
    }) || {},
    resultados: safeCloneJson({
      metrics: lot.metrics || {},
      completeness: lot.completeness || {},
      homogeneity: lot.homogeneity || {},
      status: lot.status || "draft",
      missingBasics: Array.isArray(lot.missingBasics) ? lot.missingBasics : [],
      rawLab: lot.rawLab || {},
      sieves: lot.sieves || {},
      moistureUpdatedAt: lot.moistureUpdatedAt || null,
      createdAt: lot.createdAt || null,
      updatedAt: lot.updatedAt || null
    }) || {},
    warnings: []
  };

  if (isInsert) {
    return {
      ...base,
      project_id: projectId,
      created_by: userId,
      disciplina: "aridos",
      tipo_ensayo: "lote_arido"
    };
  }
  return {
    ...base,
    updated_at: new Date().toISOString()
  };
}

function mapCloudRowToLot(row, projectMap) {
  const inp = isPlainObject(row.inputs) ? row.inputs : {};
  const res = isPlainObject(row.resultados) ? row.resultados : {};
  const agg = VALID_AGGREGATE_TYPES.includes(inp.aggregateType) ? inp.aggregateType : "arena";

  return {
    code: String(row.codigo || row.id),
    label: String(inp.label || row.muestra || agg),
    aggregateType: agg,
    aathType: String(inp.aathType || (agg === "arena" ? "rodado_rio" : "triturado_granitico")),
    sieveStandard: String(inp.sieveStandard || "ASTM"),
    statModel: String(inp.statModel || "mean"),
    iterations: Array.isArray(inp.iterations) ? safeCloneJson(inp.iterations) : [],
    moistureHistory: normalizeMoistureHistory(inp.moistureHistory),
    rawLab: isPlainObject(res.rawLab) ? safeCloneJson(res.rawLab) : {},
    sieves: isPlainObject(res.sieves) ? safeCloneJson(res.sieves) : {},
    metrics: isPlainObject(res.metrics) ? safeCloneJson(res.metrics) : {},
    completeness: isPlainObject(res.completeness) ? safeCloneJson(res.completeness) : {},
    homogeneity: isPlainObject(res.homogeneity) ? safeCloneJson(res.homogeneity) : {},
    status: res.status || (row.estado === "validado" ? "active" : "draft"),
    missingBasics: Array.isArray(res.missingBasics) ? res.missingBasics : [],
    archived: Boolean(inp.archived),
    moistureUpdatedAt: res.moistureUpdatedAt || row.updated_at || row.created_at,
    createdAt: res.createdAt || row.created_at,
    updatedAt: res.updatedAt || row.updated_at || row.created_at,
    cloud_id: row.id,
    project_id: row.project_id || null,
    proyecto: projectMap.get(row.project_id) || "Obra Personal",
    disciplina: "aridos",
    sync_status: "synced"
  };
}

/**
 * Persiste (inserta o actualiza) un lote individual en Supabase (`lab_records`, disciplina='aridos').
 * Ante ausencia de sesión o falla de red hace fallback limpio indicando estado pendiente.
 */
export async function saveLotToCloudAsync(lot, { proyecto = "" } = {}) {
  if (!lot || typeof lot !== "object" || !lot.code) {
    throw new Error("Lote inválido para persistir.");
  }

  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      ok: true,
      storage: "local",
      pendingSync: false,
      lot: { ...lot, disciplina: "aridos", sync_status: lot.sync_status || "local" },
      notice: "Guardado localmente en este navegador. Iniciá sesión para guardar en tu cuenta."
    };
  }

  try {
    let savedRow = null;
    const projectName = resolveCloudProjectName(proyecto || lot.proyecto);
    if (lot.cloud_id) {
      const updatePayload = buildCloudRecordPayload(lot, lot.project_id, user.id, false);
      const { data, error } = await client
        .from("lab_records")
        .update(updatePayload)
        .eq("id", lot.cloud_id)
        .select()
        .single();
      if (error || !data?.id) {
        throw new Error(error?.message || "No se pudo actualizar el lote en Supabase.");
      }
      savedRow = data;
    } else {
      const proj = await findOrCreateProject(client, user.id, projectName);
      const insertPayload = buildCloudRecordPayload(lot, proj.id, user.id, true);
      const { data, error } = await client
        .from("lab_records")
        .insert([insertPayload])
        .select()
        .single();
      if (error || !data?.id) {
        throw new Error(error?.message || "No se pudo insertar el lote en Supabase.");
      }
      savedRow = data;
    }

    const updatedLot = {
      ...lot,
      cloud_id: savedRow.id,
      project_id: savedRow.project_id || lot.project_id || null,
      proyecto: projectName,
      disciplina: "aridos",
      sync_status: "synced"
    };
    return {
      ok: true,
      storage: "cloud",
      pendingSync: false,
      lot: updatedLot,
      notice: null
    };
  } catch (err) {
    return {
      ok: false,
      storage: "local_fallback",
      pendingSync: true,
      lot: { ...lot, disciplina: "aridos", sync_status: "pending_sync" },
      notice: "Guardado localmente; pendiente de sincronizar",
      error: err?.message || "Error de conexión"
    };
  }
}

/**
 * Obtiene los lotes de áridos desde Supabase (`disciplina = 'aridos'`, `tipo_ensayo = 'lote_arido'`).
 */
export async function fetchCloudAridosLotsAsync() {
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      auth: { loggedIn: false, email: null, userId: null },
      cloudLots: [],
      cloudError: null
    };
  }

  try {
    const [{ data: projRows, error: projErr }, { data: recRows, error: recErr }] = await Promise.all([
      client.from("projects").select("id, nombre"),
      client
        .from("lab_records")
        .select("*")
        .eq("disciplina", "aridos")
        .eq("tipo_ensayo", "lote_arido")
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

    const cloudLots = (Array.isArray(recRows) ? recRows : []).map((r) => mapCloudRowToLot(r, projectMap));
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      cloudLots,
      cloudError: null
    };
  } catch (err) {
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      cloudLots: [],
      cloudError: err?.message || "No se pudo conectar con Supabase."
    };
  }
}

/**
 * Sube lotes locales pendientes (`!cloud_id`) a Supabase sin duplicar códigos existentes.
 */
export async function syncLocalLotsToCloudAsync(localLots = []) {
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: 0,
      updatedLots: Array.isArray(localLots) ? localLots : [],
      errors: ["Iniciá sesión para sincronizar tus lotes con tu cuenta."]
    };
  }

  const list = Array.isArray(localLots) ? localLots : [];
  const pending = list.filter((l) => l && !l.cloud_id);
  if (pending.length === 0) {
    return { ok: true, synced: 0, skipped: 0, failed: 0, updatedLots: list, errors: [] };
  }

  let existingByCode = new Map();
  try {
    const { data: existingRows, error: existingErr } = await client
      .from("lab_records")
      .select("id, project_id, codigo")
      .eq("disciplina", "aridos")
      .eq("tipo_ensayo", "lote_arido");
    if (existingErr) throw new Error(existingErr.message);
    if (Array.isArray(existingRows)) {
      for (const row of existingRows) {
        const code = String(row.codigo || "").trim();
        if (code) existingByCode.set(code, row);
      }
    }
  } catch (err) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: pending.length,
      updatedLots: list,
      errors: [err?.message || "Error verificando lotes existentes en Supabase."]
    };
  }

  let synced = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];
  const projectCache = new Map();
  const updatedMap = new Map();

  for (const lot of pending) {
    const code = String(lot.code || "").trim();
    if (existingByCode.has(code)) {
      const existing = existingByCode.get(code);
      skipped += 1;
      updatedMap.set(code, {
        ...lot,
        cloud_id: existing.id,
        project_id: existing.project_id || lot.project_id || null,
        disciplina: "aridos",
        sync_status: "synced"
      });
      continue;
    }

    try {
      const projectName = resolveCloudProjectName(lot.proyecto);
      const proj = await findOrCreateProject(client, user.id, projectName, projectCache);
      const payload = buildCloudRecordPayload(lot, proj.id, user.id, true);
      const { data: inserted, error: insErr } = await client
        .from("lab_records")
        .insert([payload])
        .select("id, project_id")
        .single();
      if (insErr || !inserted?.id) {
        throw new Error(insErr?.message || "Error al insertar en Supabase.");
      }
      synced += 1;
      existingByCode.set(code, inserted);
      updatedMap.set(code, {
        ...lot,
        cloud_id: inserted.id,
        project_id: inserted.project_id || proj.id,
        proyecto: projectName,
        disciplina: "aridos",
        sync_status: "synced"
      });
    } catch (err) {
      failed += 1;
      errors.push(`#${code}: ${err?.message || "Error al sincronizar"}`);
      updatedMap.set(code, { ...lot, sync_status: "pending_sync" });
    }
  }

  const updatedLots = list.map((l) => updatedMap.get(String(l?.code || "").trim()) || l);
  return {
    ok: failed === 0,
    synced,
    skipped,
    failed,
    updatedLots,
    errors
  };
}

const apiExport = {
  ARIDOS_LOTS_STORE_KEY,
  ARIDOS_HISTORY_EVENT,
  MAX_ARIDOS_BACKUP_BYTES,
  VALID_AGGREGATE_TYPES,
  sanitizePlainObject,
  validateAridosBackupFile,
  importAridosBackupJson,
  appendDailyMoistureEntry,
  getSupabaseAuthContext,
  subscribeAridosAuthChanges,
  saveLotToCloudAsync,
  fetchCloudAridosLotsAsync,
  syncLocalLotsToCloudAsync
};

if (typeof window !== "undefined") {
  window.AridosHistoryStore = apiExport;
  window.dispatchEvent(new CustomEvent("aridos:store-ready"));
}
