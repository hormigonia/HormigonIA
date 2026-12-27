/**
 * Persistencia en Supabase (disciplina = 'hormigon', tipo_ensayo = 'dosificacion_hormigon'),
 * compatibilidad con `public.saved_mixes` y `?mixId=`, y respaldo JSON blindado
 * para el módulo 3. Laboratorio de Hormigón.
 * Reutiliza el cliente global de `public/supabase-client.js` vía `window` sin modificarlo.
 */

export const HORMIGON_MIXES_STORAGE_KEY = "hormigonmix_saved_mixes";
export const HORMIGON_HISTORY_EVENT = "hormigon:historial-actualizado";
export const MAX_HORMIGON_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB
export const HORMIGON_DISCIPLINA = "hormigon";
export const HORMIGON_TIPO_ENSAYO = "dosificacion_hormigon";
export const VALID_NORMAS = ["CIRSOC_201", "CODE_21_UNE"];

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
  if (!clean || clean.toLowerCase() === "obra sin especificar") {
    return "Obra Personal";
  }
  return clean;
}

function migrateLegacyLabDensities(labRaw) {
  const lab = isPlainObject(labRaw) ? { ...labRaw } : {};
  const densCem = Number(lab.densCement);
  if (Number.isFinite(densCem) && densCem > 0 && densCem < 100) {
    lab.densCement = "1400";
    lab.coefCement = "0.47";
    lab.densSand = "1650";
    lab.coefSand = "0.63";
    lab.densGravilla = "1600";
    lab.coefGravilla = "0.51";
    lab.densGrava = "1600";
    lab.coefGrava = "0.51";
    if (lab.densGrava2 !== undefined && lab.densGrava2 !== null && lab.densGrava2 !== "") {
      lab.densGrava2 = "1600";
      lab.coefGrava2 = "0.51";
    }
  }
  return lab;
}

function normalizeSelectedMixLots(lotsRaw) {
  const src = isPlainObject(lotsRaw) ? lotsRaw : {};
  return {
    arena: typeof src.arena === "string" ? src.arena : "",
    gravilla: typeof src.gravilla === "string" ? src.gravilla : "",
    grava: typeof src.grava === "string" ? src.grava : "",
    grava2: typeof src.grava2 === "string" ? src.grava2 : ""
  };
}

function generateLocalMixId() {
  return `mix_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Normaliza un objeto de mezcla preservando `selectedMixLots`, `sieveStandard`,
 * `grava2`, `norma`, `currentMixIteration` y `mixIterationHistory`.
 */
export function normalizeHormigonMix(rawMix) {
  const clean = isPlainObject(rawMix) ? sanitizePlainObject(rawMix) : {};
  const rawState = isPlainObject(clean.state) ? clean.state : {};
  const rawConfig = isPlainObject(clean.config)
    ? clean.config
    : (isPlainObject(rawState.config) ? rawState.config : {});
  const mergedConfig = {
    ...(isPlainObject(rawState.config) ? rawState.config : {}),
    ...rawConfig
  };

  const rawNorma = clean.norma || rawState.norma || mergedConfig.norma || "CIRSOC_201";
  const norma = VALID_NORMAS.includes(rawNorma) ? rawNorma : "CIRSOC_201";

  const sieveStandard =
    typeof rawState.sieveStandard === "string" && rawState.sieveStandard
      ? rawState.sieveStandard
      : (typeof clean.sieveStandard === "string" && clean.sieveStandard ? clean.sieveStandard : "ASTM");

  const selectedMixLots = normalizeSelectedMixLots(
    rawState.selectedMixLots || clean.selectedMixLots
  );

  const lab = migrateLegacyLabDensities(rawState.lab || clean.lab || {});
  const additives = Array.isArray(rawState.additives)
    ? rawState.additives
    : (Array.isArray(clean.additives) ? clean.additives : []);

  const concreteClass =
    typeof clean.concreteClass === "string" && clean.concreteClass
      ? clean.concreteClass
      : (typeof rawState.concreteClass === "string" && rawState.concreteClass ? rawState.concreteClass : "H21");

  const name =
    typeof clean.name === "string" && clean.name.trim()
      ? clean.name.trim()
      : "Mezcla Sin Nombre";

  const savedDateNum = Number(clean.savedDate);
  const savedDate = Number.isFinite(savedDateNum) && savedDateNum > 0 ? savedDateNum : Date.now();

  const state = {
    structuralElement: typeof rawState.structuralElement === "string" ? rawState.structuralElement : "",
    exposureClass: typeof rawState.exposureClass === "string" ? rawState.exposureClass : "",
    concreteClass,
    batchVolume: rawState.batchVolume !== undefined && rawState.batchVolume !== null ? String(rawState.batchVolume) : "80",
    currentClassIndex: Number.isFinite(Number(rawState.currentClassIndex)) ? Number(rawState.currentClassIndex) : 0,
    norma,
    sieveStandard,
    selectedMixLots,
    config: mergedConfig,
    additives,
    lab,
    currentMixIteration: Number.isFinite(Number(rawState.currentMixIteration)) ? Number(rawState.currentMixIteration) : 0,
    mixIterationHistory: Array.isArray(rawState.mixIterationHistory) ? rawState.mixIterationHistory : []
  };

  const location = isPlainObject(clean.location)
    ? {
        lat: clean.location.lat ?? null,
        lon: clean.location.lon ?? null,
        displayName: typeof clean.location.displayName === "string" ? clean.location.displayName : ""
      }
    : { lat: null, lon: null, displayName: "" };

  const id =
    typeof clean.id === "string" && clean.id.trim()
      ? clean.id.trim()
      : (clean.cloud_id ? String(clean.cloud_id) : generateLocalMixId());

  const source =
    clean.source === "lab_records" || clean.source === "saved_mixes" || clean.source === "local"
      ? clean.source
      : (clean.cloud_id ? "lab_records" : "local");

  const estado = clean.estado === "validado" ? "validado" : "borrador";
  const syncStatus =
    clean.sync_status === "synced" || clean.sync_status === "pending_sync" || clean.sync_status === "local"
      ? clean.sync_status
      : (clean.cloud_id ? "synced" : "local");

  return {
    id,
    cloud_id: typeof clean.cloud_id === "string" && clean.cloud_id ? clean.cloud_id : null,
    legacy_saved_mix_id:
      typeof clean.legacy_saved_mix_id === "string" && clean.legacy_saved_mix_id
        ? clean.legacy_saved_mix_id
        : null,
    source,
    project_id: typeof clean.project_id === "string" && clean.project_id ? clean.project_id : null,
    proyecto: resolveCloudProjectName(clean.proyecto),
    disciplina: HORMIGON_DISCIPLINA,
    estado,
    sync_status: syncStatus,
    name,
    concreteClass,
    norma,
    config: mergedConfig,
    savedDate,
    updatedAt: typeof clean.updatedAt === "string" && clean.updatedAt ? clean.updatedAt : new Date(savedDate).toISOString(),
    state,
    location,
    weather: isPlainObject(clean.weather) ? clean.weather : null
  };
}

/**
 * Construye el payload versionado para exportar respaldo `.json`.
 */
export function buildHormigonBackupPayload(mixes = []) {
  const list = Array.isArray(mixes) ? mixes : [];
  return {
    schemaVersion: 1,
    disciplina: HORMIGON_DISCIPLINA,
    exportedAt: new Date().toISOString(),
    mixes: list
      .filter((m) => m && typeof m === "object")
      .map((m) => safeCloneJson(normalizeHormigonMix(m)))
      .filter(Boolean)
  };
}

/**
 * Valida extensión `.json` y tamaño máximo `<= 5 MB`.
 */
export function validateHormigonBackupFile(file) {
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
  if (size > MAX_HORMIGON_BACKUP_BYTES) {
    return { ok: false, error: "El archivo supera el tamaño máximo permitido de 5 MB." };
  }
  return { ok: true, error: null };
}

/**
 * Valida e importa un respaldo JSON de dosificaciones de hormigón:
 * - Descarta `__proto__`, `constructor`, `prototype`
 * - Exige `schemaVersion === 1` y `mixes` array
 * - Valida estructura obligatoria (`name` no vacío y `state` o `config`)
 * - Omite duplicados por `id` o `name` (modo fusión sin pisar mezclas existentes)
 */
export function importHormigonBackupJson(rawText, existingMixes = []) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newMixes: [],
      errors: ["El respaldo JSON está vacío."]
    };
  }
  if (rawText.length > MAX_HORMIGON_BACKUP_BYTES) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newMixes: [],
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
      newMixes: [],
      errors: ["El archivo no contiene un JSON válido o está corrupto."]
    };
  }

  const cleanRoot = sanitizePlainObject(parsedRaw);
  if (!isPlainObject(cleanRoot) || cleanRoot.schemaVersion !== 1 || !Array.isArray(cleanRoot.mixes)) {
    return {
      ok: false,
      imported: 0,
      skippedDuplicates: 0,
      rejectedInvalid: 0,
      newMixes: [],
      errors: ["Estructura de respaldo inválida: se requiere schemaVersion === 1 y arreglo 'mixes'."]
    };
  }

  const existingList = Array.isArray(existingMixes) ? existingMixes : [];
  const seenIds = new Set(
    existingList.map((m) => String(m?.id || "").trim()).filter(Boolean)
  );
  const seenNames = new Set(
    existingList.map((m) => String(m?.name || "").trim().toLowerCase()).filter(Boolean)
  );

  let imported = 0;
  let skippedDuplicates = 0;
  let rejectedInvalid = 0;
  const newMixes = [];

  for (const rawMix of cleanRoot.mixes) {
    if (!isPlainObject(rawMix)) {
      rejectedInvalid += 1;
      continue;
    }

    const name = typeof rawMix.name === "string" ? rawMix.name.trim() : "";
    const hasStateOrConfig = isPlainObject(rawMix.state) || isPlainObject(rawMix.config);
    if (!name || name.length > 160 || !hasStateOrConfig) {
      rejectedInvalid += 1;
      continue;
    }

    const rawId = typeof rawMix.id === "string" ? rawMix.id.trim() : "";
    const lowerName = name.toLowerCase();
    if ((rawId && seenIds.has(rawId)) || seenNames.has(lowerName)) {
      skippedDuplicates += 1;
      continue;
    }

    const normalized = normalizeHormigonMix({
      ...rawMix,
      id: rawId || generateLocalMixId(),
      name,
      cloud_id: null,
      legacy_saved_mix_id: null,
      project_id: null,
      source: "local",
      disciplina: HORMIGON_DISCIPLINA,
      sync_status: "local"
    });

    newMixes.push(normalized);
    seenIds.add(normalized.id);
    seenNames.add(lowerName);
    imported += 1;
  }

  const errors = [];
  if (imported === 0 && skippedDuplicates === 0 && rejectedInvalid > 0) {
    errors.push(`Todas las mezclas (${rejectedInvalid}) resultaron inválidas o incompletas.`);
  } else if (cleanRoot.mixes.length === 0) {
    errors.push("El respaldo JSON no contiene mezclas para importar.");
  }

  return {
    ok: imported > 0 || (skippedDuplicates > 0 && rejectedInvalid === 0),
    imported,
    skippedDuplicates,
    rejectedInvalid,
    newMixes,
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

export function subscribeHormigonAuthChanges(callback) {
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

function buildCloudMixRecordPayload(mix, projectId, userId, isInsert) {
  const normMix = normalizeHormigonMix(mix);
  const cfg = normMix.config || {};
  const st = normMix.state || {};

  const base = {
    codigo: String(normMix.id || normMix.name),
    muestra: String(normMix.name || "Mezcla Sin Nombre"),
    estado: normMix.estado === "validado" ? "validado" : "borrador",
    observaciones: String(normMix.location?.displayName || ""),
    inputs:
      safeCloneJson({
        name: normMix.name,
        concreteClass: normMix.concreteClass,
        norma: normMix.norma,
        sieveStandard: st.sieveStandard || "ASTM",
        selectedMixLots: st.selectedMixLots || { arena: "", gravilla: "", grava: "", grava2: "" },
        config: cfg,
        state: st,
        location: normMix.location,
        weather: normMix.weather,
        savedDate: normMix.savedDate,
        legacy_saved_mix_id: normMix.legacy_saved_mix_id || null
      }) || {},
    resultados:
      safeCloneJson({
        concreteClass: normMix.concreteClass,
        designMethod: cfg.designMethod || "bolomey",
        customCement: cfg.customCement || "350",
        customWC: cfg.customWC || "0.45",
        maxSieveSize: cfg.maxSieveSize || "19",
        norma: normMix.norma,
        sieveStandard: st.sieveStandard || "ASTM",
        batchVolume: st.batchVolume || "80"
      }) || {},
    warnings: []
  };

  if (isInsert) {
    return {
      ...base,
      project_id: projectId,
      created_by: userId,
      disciplina: HORMIGON_DISCIPLINA,
      tipo_ensayo: HORMIGON_TIPO_ENSAYO
    };
  }
  return {
    ...base,
    updated_at: new Date().toISOString()
  };
}

export function mapCloudRowToMix(row, projectMap = new Map()) {
  const inp = isPlainObject(row?.inputs) ? row.inputs : {};
  const res = isPlainObject(row?.resultados) ? row.resultados : {};
  const createdMs = row?.created_at ? new Date(row.created_at).getTime() : Date.now();
  const savedDateNum = Number(inp.savedDate);
  const savedDate = Number.isFinite(savedDateNum) && savedDateNum > 0 ? savedDateNum : createdMs;

  return normalizeHormigonMix({
    id: row.id,
    cloud_id: row.id,
    legacy_saved_mix_id: inp.legacy_saved_mix_id || null,
    source: "lab_records",
    project_id: row.project_id || null,
    proyecto: projectMap.get(row.project_id) || "Obra Personal",
    disciplina: HORMIGON_DISCIPLINA,
    estado: row.estado === "validado" ? "validado" : "borrador",
    sync_status: "synced",
    name: inp.name || row.muestra || "Mezcla Sin Nombre",
    concreteClass: inp.concreteClass || res.concreteClass || "H21",
    norma: inp.norma || res.norma || "CIRSOC_201",
    sieveStandard: inp.sieveStandard || res.sieveStandard || "ASTM",
    selectedMixLots: inp.selectedMixLots || inp.state?.selectedMixLots,
    config: inp.config || inp.state?.config || {},
    state: inp.state || {
      config: inp.config || {},
      sieveStandard: inp.sieveStandard || res.sieveStandard || "ASTM",
      selectedMixLots: inp.selectedMixLots
    },
    savedDate,
    updatedAt: row.updated_at || row.created_at || new Date(savedDate).toISOString(),
    location: inp.location || { lat: null, lon: null, displayName: row.observaciones || "" },
    weather: inp.weather || null
  });
}

export function mapLegacySavedMixRow(dbMix) {
  if (!dbMix || typeof dbMix !== "object") return null;
  let materials = dbMix.materials;
  if (typeof materials === "string") {
    try {
      materials = JSON.parse(materials);
    } catch {
      materials = {};
    }
  }
  materials = isPlainObject(materials) ? materials : {};

  let additives = dbMix.additives;
  if (typeof additives === "string") {
    try {
      additives = JSON.parse(additives);
    } catch {
      additives = [];
    }
  }
  additives = Array.isArray(additives) ? additives : [];

  const mState = isPlainObject(materials.state) ? materials.state : {};
  const lab = migrateLegacyLabDensities(mState.lab || materials.lab || {});
  const createdMs = dbMix.created_at ? new Date(dbMix.created_at).getTime() : Date.now();

  return normalizeHormigonMix({
    id: dbMix.id,
    cloud_id: null,
    legacy_saved_mix_id: dbMix.id,
    source: "saved_mixes",
    project_id: null,
    proyecto: "Obra Personal",
    disciplina: HORMIGON_DISCIPLINA,
    estado: "borrador",
    sync_status: "synced",
    name: dbMix.name || "Mezcla Guardada",
    concreteClass: dbMix.concrete_class || mState.concreteClass || "H21",
    norma: mState.norma || materials.config?.norma || "CIRSOC_201",
    config: mState.config || materials.config || {},
    savedDate: Number.isFinite(createdMs) ? createdMs : Date.now(),
    updatedAt: dbMix.created_at || new Date().toISOString(),
    state: {
      structuralElement: mState.structuralElement || "",
      exposureClass: mState.exposureClass || dbMix.exposure_class || "",
      concreteClass: mState.concreteClass || dbMix.concrete_class || "H21",
      batchVolume: mState.batchVolume || dbMix.batch_volume || "80",
      currentClassIndex: mState.currentClassIndex || 0,
      norma: mState.norma || materials.config?.norma || "CIRSOC_201",
      sieveStandard: mState.sieveStandard || "ASTM",
      selectedMixLots: mState.selectedMixLots || { arena: "", gravilla: "", grava: "", grava2: "" },
      config: mState.config || materials.config || {},
      additives: mState.additives || additives,
      lab,
      currentMixIteration: mState.currentMixIteration || 0,
      mixIterationHistory: Array.isArray(mState.mixIterationHistory) ? mState.mixIterationHistory : []
    },
    location: materials.location || { lat: null, lon: null, displayName: "" },
    weather: materials.weather || null
  });
}

/**
 * Persiste (inserta o actualiza IN-PLACE) una mezcla en Supabase (`lab_records`, disciplina='hormigon').
 * Ante ausencia de sesión o falla de red hace fallback limpio a localStorage sin bloquear al usuario.
 */
export async function saveMixToCloudAsync(mix, { proyecto = "" } = {}) {
  if (!mix || typeof mix !== "object" || !String(mix.name || "").trim()) {
    throw new Error("Mezcla inválida para persistir.");
  }

  const normalized = normalizeHormigonMix(mix);
  const { client, user } = await getSupabaseAuthContext();

  if (!client || !user) {
    return {
      ok: true,
      storage: "local",
      pendingSync: false,
      mix: { ...normalized, disciplina: HORMIGON_DISCIPLINA, sync_status: normalized.sync_status || "local" },
      notice: "Guardado localmente en este navegador. Iniciá sesión para sincronizar con tu cuenta."
    };
  }

  try {
    let savedRow = null;
    const projectName = resolveCloudProjectName(proyecto || normalized.proyecto);

    if (normalized.cloud_id) {
      // Actualización in-place para conservar el UUID y no romper enlaces ?mixId=
      const updatePayload = buildCloudMixRecordPayload(normalized, normalized.project_id, user.id, false);
      const { data, error } = await client
        .from("lab_records")
        .update(updatePayload)
        .eq("id", normalized.cloud_id)
        .select()
        .single();
      if (error || !data?.id) {
        throw new Error(error?.message || "No se pudo actualizar la mezcla en Supabase.");
      }
      savedRow = data;
    } else {
      const proj = await findOrCreateProject(client, user.id, projectName);
      const insertPayload = buildCloudMixRecordPayload(normalized, proj.id, user.id, true);
      const { data, error } = await client
        .from("lab_records")
        .insert([insertPayload])
        .select()
        .single();
      if (error || !data?.id) {
        throw new Error(error?.message || "No se pudo insertar la mezcla en Supabase.");
      }
      savedRow = data;
    }

    const updatedMix = normalizeHormigonMix({
      ...normalized,
      id: savedRow.id,
      cloud_id: savedRow.id,
      source: "lab_records",
      project_id: savedRow.project_id || normalized.project_id || null,
      proyecto: projectName,
      disciplina: HORMIGON_DISCIPLINA,
      sync_status: "synced",
      updatedAt: savedRow.updated_at || new Date().toISOString()
    });

    return {
      ok: true,
      storage: "cloud",
      pendingSync: false,
      mix: updatedMix,
      notice: null
    };
  } catch (err) {
    return {
      ok: false,
      storage: "local_fallback",
      pendingSync: true,
      mix: { ...normalized, disciplina: HORMIGON_DISCIPLINA, sync_status: "pending_sync" },
      notice: "Guardado localmente; pendiente de sincronizar",
      error: err?.message || "Error de conexión"
    };
  }
}

/**
 * Elimina una mezcla en Supabase (`lab_records` o legado `saved_mixes`).
 */
export async function deleteMixFromCloudAsync(mix) {
  if (!mix || typeof mix !== "object") {
    return { ok: true, storage: "local" };
  }
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return { ok: true, storage: "local" };
  }

  if (mix.cloud_id) {
    const { error } = await client
      .from("lab_records")
      .delete()
      .eq("id", mix.cloud_id);
    if (error) {
      throw new Error(error.message || "Error al eliminar la mezcla en Supabase.");
    }
    return { ok: true, storage: "cloud" };
  }

  if (mix.source === "saved_mixes" && mix.id && typeof window !== "undefined" && typeof window.deleteMix === "function") {
    await window.deleteMix(mix.id);
    return { ok: true, storage: "saved_mixes" };
  }

  return { ok: true, storage: "local" };
}

/**
 * Lee mezclas de `lab_records` (disciplina = 'hormigon') y fusiona lecturas heredadas de `saved_mixes` sin duplicar.
 */
export async function fetchCloudHormigonMixesAsync() {
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      auth: { loggedIn: false, email: null, userId: null },
      cloudMixes: [],
      cloudError: null
    };
  }

  try {
    const [{ data: projRows, error: projErr }, { data: recRows, error: recErr }] = await Promise.all([
      client.from("projects").select("id, nombre"),
      client
        .from("lab_records")
        .select("*")
        .eq("disciplina", HORMIGON_DISCIPLINA)
        .eq("tipo_ensayo", HORMIGON_TIPO_ENSAYO)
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

    const modernMixes = (Array.isArray(recRows) ? recRows : []).map((r) => mapCloudRowToMix(r, projectMap));
    const seenIds = new Set();
    const seenLegacyIds = new Set();
    for (const m of modernMixes) {
      if (m.id) seenIds.add(String(m.id));
      if (m.cloud_id) seenIds.add(String(m.cloud_id));
      if (m.legacy_saved_mix_id) seenLegacyIds.add(String(m.legacy_saved_mix_id));
    }

    let legacyMixes = [];
    if (typeof window !== "undefined" && typeof window.getUserMixes === "function") {
      try {
        const rawLegacy = await window.getUserMixes();
        if (Array.isArray(rawLegacy)) {
          for (const row of rawLegacy) {
            const mapped = mapLegacySavedMixRow(row);
            if (!mapped) continue;
            const lid = String(mapped.id || "");
            if (seenIds.has(lid) || seenLegacyIds.has(lid)) continue;
            legacyMixes.push(mapped);
            seenIds.add(lid);
          }
        }
      } catch {
        // Si saved_mixes no está accesible o vacía, continuar con lab_records
      }
    }

    const combined = [...modernMixes, ...legacyMixes].sort((a, b) => (b.savedDate || 0) - (a.savedDate || 0));
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      cloudMixes: combined,
      cloudError: null
    };
  } catch (err) {
    return {
      auth: { loggedIn: true, email: user.email || null, userId: user.id },
      cloudMixes: [],
      cloudError: err?.message || "No se pudo conectar con Supabase."
    };
  }
}

/**
 * Busca una mezcla compartida por ID (`?mixId=`) primero en `lab_records` y luego en `saved_mixes`.
 */
export async function fetchMixByIdAsync(mixId) {
  const cleanId = String(mixId || "").trim();
  if (!cleanId) return null;

  const { client } = await getSupabaseAuthContext();
  if (client) {
    try {
      const { data, error } = await client
        .from("lab_records")
        .select("*")
        .eq("id", cleanId)
        .eq("disciplina", HORMIGON_DISCIPLINA)
        .single();
      if (!error && data?.id) {
        return mapCloudRowToMix(data, new Map());
      }
    } catch {
      // Fallback a saved_mixes
    }
  }

  if (typeof window !== "undefined" && typeof window.getMixById === "function") {
    const dbMix = await window.getMixById(cleanId);
    if (dbMix) {
      return mapLegacySavedMixRow(dbMix);
    }
  }
  return null;
}

/**
 * Sube mezclas locales pendientes (`!cloud_id` y `source !== 'saved_mixes'`) a Supabase sin duplicar.
 */
export async function syncLocalMixesToCloudAsync(localMixes = []) {
  const { client, user } = await getSupabaseAuthContext();
  if (!client || !user) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: 0,
      updatedMixes: Array.isArray(localMixes) ? localMixes : [],
      errors: ["Iniciá sesión para sincronizar tus mezclas con tu cuenta."]
    };
  }

  const list = Array.isArray(localMixes) ? localMixes.map((m) => normalizeHormigonMix(m)) : [];
  const pending = list.filter((m) => m && !m.cloud_id && m.source !== "saved_mixes");
  if (pending.length === 0) {
    return { ok: true, synced: 0, skipped: 0, failed: 0, updatedMixes: list, errors: [] };
  }

  const existingByCodigo = new Map();
  const existingByName = new Map();
  try {
    const { data: existingRows, error: existingErr } = await client
      .from("lab_records")
      .select("id, project_id, codigo, muestra")
      .eq("disciplina", HORMIGON_DISCIPLINA)
      .eq("tipo_ensayo", HORMIGON_TIPO_ENSAYO);
    if (existingErr) throw new Error(existingErr.message);
    if (Array.isArray(existingRows)) {
      for (const row of existingRows) {
        const code = String(row.codigo || "").trim();
        const muestra = String(row.muestra || "").trim().toLowerCase();
        if (code) existingByCodigo.set(code, row);
        if (muestra) existingByName.set(muestra, row);
      }
    }
  } catch (err) {
    return {
      ok: false,
      synced: 0,
      skipped: 0,
      failed: pending.length,
      updatedMixes: list,
      errors: [err?.message || "Error verificando mezclas existentes en Supabase."]
    };
  }

  let synced = 0;
  let skipped = 0;
  let failed = 0;
  const errors = [];
  const projectCache = new Map();
  const updatedByKey = new Map();

  for (const mix of pending) {
    const key = String(mix.id || mix.name);
    const codeKey = String(mix.id || "").trim();
    const nameKey = String(mix.name || "").trim().toLowerCase();
    const matched = existingByCodigo.get(codeKey) || existingByName.get(nameKey);

    if (matched) {
      skipped += 1;
      updatedByKey.set(key, {
        ...mix,
        id: matched.id,
        cloud_id: matched.id,
        source: "lab_records",
        project_id: matched.project_id || mix.project_id || null,
        disciplina: HORMIGON_DISCIPLINA,
        sync_status: "synced"
      });
      continue;
    }

    try {
      const projectName = resolveCloudProjectName(mix.proyecto);
      const proj = await findOrCreateProject(client, user.id, projectName, projectCache);
      const payload = buildCloudMixRecordPayload(mix, proj.id, user.id, true);
      const { data: inserted, error: insErr } = await client
        .from("lab_records")
        .insert([payload])
        .select("id, project_id, updated_at")
        .single();
      if (insErr || !inserted?.id) {
        throw new Error(insErr?.message || "Error al insertar en Supabase.");
      }
      synced += 1;
      existingByCodigo.set(codeKey, inserted);
      existingByName.set(nameKey, inserted);
      updatedByKey.set(key, {
        ...mix,
        id: inserted.id,
        cloud_id: inserted.id,
        source: "lab_records",
        project_id: inserted.project_id || proj.id,
        proyecto: projectName,
        disciplina: HORMIGON_DISCIPLINA,
        sync_status: "synced",
        updatedAt: inserted.updated_at || mix.updatedAt
      });
    } catch (err) {
      failed += 1;
      errors.push(`${mix.name}: ${err?.message || "Error al sincronizar"}`);
      updatedByKey.set(key, { ...mix, sync_status: "pending_sync" });
    }
  }

  const updatedMixes = list.map((m) => updatedByKey.get(String(m.id || m.name)) || m);
  return {
    ok: failed === 0,
    synced,
    skipped,
    failed,
    updatedMixes,
    errors
  };
}

const apiExport = {
  HORMIGON_MIXES_STORAGE_KEY,
  HORMIGON_HISTORY_EVENT,
  MAX_HORMIGON_BACKUP_BYTES,
  HORMIGON_DISCIPLINA,
  HORMIGON_TIPO_ENSAYO,
  VALID_NORMAS,
  sanitizePlainObject,
  normalizeHormigonMix,
  buildHormigonBackupPayload,
  validateHormigonBackupFile,
  importHormigonBackupJson,
  mapCloudRowToMix,
  mapLegacySavedMixRow,
  getSupabaseAuthContext,
  subscribeHormigonAuthChanges,
  saveMixToCloudAsync,
  deleteMixFromCloudAsync,
  fetchCloudHormigonMixesAsync,
  fetchMixByIdAsync,
  syncLocalMixesToCloudAsync
};

if (typeof window !== "undefined") {
  window.HormigonHistoryStore = apiExport;
  window.dispatchEvent(new CustomEvent("hormigon:store-ready"));
}
