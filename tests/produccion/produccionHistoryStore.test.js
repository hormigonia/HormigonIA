import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildProduccionBackupPayload,
  fetchProduccionRecordsAsync,
  importProduccionBackupJson,
  LEGACY_GEOTECNIA_STORE_KEY,
  loadLocalProduccionStore,
  MAX_PRODUCCION_BACKUP_BYTES,
  migrateLegacyFreshLogs,
  PRODUCCION_DISCIPLINA,
  PRODUCCION_STORAGE_KEY,
  PRODUCCION_TIPOS_ENSAYO,
  saveProduccionRecordAsync,
  syncLocalProduccionToCloudAsync,
  validateProduccionBackupFile
} from "../../src/components/produccion/produccionHistoryStore.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    }
  };
}

function createMockSupabase({
  user = { id: "user-prod-1", email: "obra@hormigonia.com" },
  initialProjects = [],
  initialRecords = [],
  failWrite = false
} = {}) {
  const projects = [...initialProjects];
  const records = [...initialRecords];
  let seq = 1;

  return {
    _projects: projects,
    _records: records,
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: user ? { user } : null },
        error: null
      })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } }
      }))
    },
    from(table) {
      const eqFilters = [];
      const inFilters = [];
      let action = null;
      let payload = null;
      let wantSingle = false;

      const builder = {
        select() {
          if (!action) action = "select";
          return builder;
        },
        insert(rows) {
          action = "insert";
          payload = rows;
          return builder;
        },
        update(patch) {
          action = "update";
          payload = patch;
          return builder;
        },
        eq(col, val) {
          eqFilters.push([col, val]);
          return builder;
        },
        in(col, vals) {
          inFilters.push([col, Array.isArray(vals) ? vals : []]);
          return builder;
        },
        limit() {
          return builder;
        },
        order() {
          return builder;
        },
        single() {
          wantSingle = true;
          return builder.then((r) => r);
        },
        then(resolve, reject) {
          return Promise.resolve().then(() => {
            const match = (row) =>
              eqFilters.every(([c, v]) => row[c] === v) &&
              inFilters.every(([c, vals]) => vals.includes(row[c]));

            if (table === "projects") {
              if (action === "select") {
                return { data: projects.filter(match), error: null };
              }
              if (action === "insert") {
                if (failWrite) return { data: null, error: { message: "Network error" } };
                const row = {
                  id: `proj-${seq++}`,
                  ...payload[0],
                  created_at: new Date().toISOString()
                };
                projects.push(row);
                return { data: wantSingle ? row : [row], error: null };
              }
            }

            if (table === "lab_records") {
              if (action === "select") {
                const matched = records.filter(match);
                return { data: wantSingle ? matched[0] || null : matched, error: null };
              }
              if (action === "insert") {
                if (failWrite) return { data: null, error: { message: "DB offline" } };
                const row = {
                  id: `uuid-prod-${seq++}`,
                  ...payload[0],
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                };
                records.push(row);
                return { data: wantSingle ? row : [row], error: null };
              }
              if (action === "update") {
                if (failWrite) return { data: null, error: { message: "DB offline" } };
                let updated = null;
                for (let i = 0; i < records.length; i++) {
                  if (match(records[i])) {
                    records[i] = { ...records[i], ...payload };
                    updated = records[i];
                  }
                }
                return { data: wantSingle ? updated : (updated ? [updated] : []), error: null };
              }
            }

            return { data: [], error: null };
          }).then(resolve, reject);
        }
      };

      return builder;
    }
  };
}

describe("produccionHistoryStore: local fallback, migración geotecnia, Supabase y JSON seguro", () => {
  let memStorage;

  beforeEach(() => {
    memStorage = createMemoryStorage();
    vi.stubGlobal("localStorage", memStorage);
    if (typeof window !== "undefined") {
      delete window.supabase;
      delete window.ensureSupabaseReady;
    } else {
      vi.stubGlobal("window", { localStorage: memStorage, dispatchEvent: vi.fn() });
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("funciona sin sesión en localStorage para los 4 tipos de ensayo dedicados", async () => {
    for (const tipo of PRODUCCION_TIPOS_ENSAYO) {
      const res = await saveProduccionRecordAsync(
        {
          tipo_ensayo: tipo,
          delivery_note: `REM-${tipo}`,
          concrete_class: "H-30",
          inputs: { sample: 1 },
          resultados: { ok: true, dictamen: "CONFORME" }
        },
        { storage: memStorage }
      );
      expect(res.ok).toBe(true);
      expect(res.storage).toBe("local");
      expect(res.record.disciplina).toBe(PRODUCCION_DISCIPLINA);
      expect(res.record.tipo_ensayo).toBe(tipo);
    }

    const loaded = await fetchProduccionRecordsAsync({ storage: memStorage });
    expect(loaded.auth.loggedIn).toBe(false);
    expect(loaded.records).toHaveLength(4);
    expect(loaded.records.map((r) => r.tipo_ensayo).sort()).toEqual([...PRODUCCION_TIPOS_ENSAYO].sort());
  });

  it("migra registros heredados de hormigonmix_geotecnia_store_v1.freshLogs sin duplicar ni perder DCP/suelos", () => {
    memStorage.setItem(
      LEGACY_GEOTECNIA_STORE_KEY,
      JSON.stringify({
        nextDcpId: 2,
        nextSoilId: 2,
        nextFreshId: 3,
        dcpSurveys: [{ code: "DCP-0001", project_name: "Torre Sur" }],
        soilSamples: [{ code: "SU-0001", sample_code: "M-1" }],
        freshLogs: [
          {
            code: "HF-0001",
            createdAt: "2026-12-10T12:00:00.000Z",
            pour_date: "2026-12-10",
            delivery_note: "R-8801",
            concrete_class: "H-25",
            result: { asentamiento: { medido_cm: 10, nominal_cm: 10, conforme: true }, probetas_moldeadas: 4 }
          },
          {
            code: "HF-0002",
            createdAt: "2026-12-11T12:00:00.000Z",
            pour_date: "2026-12-11",
            delivery_note: "R-8802",
            concrete_class: "H-30",
            result: { asentamiento: { medido_cm: 12, nominal_cm: 10, conforme: true }, probetas_moldeadas: 6 }
          }
        ]
      })
    );

    const store1 = loadLocalProduccionStore(memStorage);
    expect(store1.records).toHaveLength(2);
    expect(store1.records[0].tipo_ensayo).toBe("recepcion_hormigon_fresco");
    expect(store1.records[0].resultados.asentamiento.medido_cm).toBe(10);

    // Segunda migración no duplica
    const second = migrateLegacyFreshLogs(store1, memStorage);
    expect(second.migrated).toBe(0);
    expect(second.store.records).toHaveLength(2);

    // Datos geotécnicos heredados intactos
    const geoAfter = JSON.parse(memStorage.getItem(LEGACY_GEOTECNIA_STORE_KEY));
    expect(geoAfter.dcpSurveys).toHaveLength(1);
    expect(geoAfter.soilSamples).toHaveLength(1);
  });

  it("persiste y sincroniza con Supabase mockeado usando disciplina='hormigon' y maneja fallback ante error de red", async () => {
    // Guardar 1 registro local primero
    await saveProduccionRecordAsync(
      {
        tipo_ensayo: "recepcion_hormigon_fresco",
        code: "HF-0001",
        delivery_note: "R-LOCAL-1",
        resultados: { asentamiento: { medido_cm: 9.5, nominal_cm: 10, conforme: true } }
      },
      { proyecto: "", storage: memStorage }
    );

    const sb = createMockSupabase({
      initialRecords: [
        {
          id: "uuid-existing-1",
          project_id: "proj-0",
          codigo: "PR-0001",
          disciplina: "hormigon",
          tipo_ensayo: "control_probetas",
          muestra: "Lote A",
          estado: "validado",
          inputs: {},
          resultados: { conforme: true },
          warnings: [],
          created_at: "2026-12-14T10:00:00.000Z"
        }
      ]
    });
    window.supabase = sb;

    // Sincronizar local pendiente
    const syncRes = await syncLocalProduccionToCloudAsync({ storage: memStorage });
    expect(syncRes.ok).toBe(true);
    expect(syncRes.synced).toBe(1);
    expect(sb._projects.some((p) => p.nombre === "Obra Personal")).toBe(true);
    expect(sb._records.some((r) => r.codigo === "HF-0001" && r.disciplina === "hormigon")).toBe(true);

    // Resincronizar no duplica
    const syncAgain = await syncLocalProduccionToCloudAsync({ storage: memStorage });
    expect(syncAgain.synced).toBe(0);

    // Simular falla de red al guardar nuevo ajuste reológico -> fallback a pending_sync
    window.supabase = createMockSupabase({ failWrite: true });
    const offlineSave = await saveProduccionRecordAsync(
      {
        tipo_ensayo: "ajuste_reologico",
        resultados: { rendimientoRelativo: 1.01 }
      },
      { storage: memStorage }
    );
    expect(offlineSave.ok).toBe(false);
    expect(offlineSave.storage).toBe("local_fallback");
    expect(offlineSave.pendingSync).toBe(true);
    expect(offlineSave.record.sync_status).toBe("pending_sync");
  });

  it("valida respaldo JSON: exporta, fusiona sin duplicar, soporta freshLogs legacy, rechaza >5MB, corrupto y __proto__", () => {
    const existing = [
      {
        id: "recepcion_hormigon_fresco::HF-0001",
        code: "HF-0001",
        tipo_ensayo: "recepcion_hormigon_fresco",
        delivery_note: "R-1",
        resultados: { dictamen: "CONFORME" }
      }
    ];

    const payload = buildProduccionBackupPayload(existing);
    expect(payload.schemaVersion).toBe(1);
    expect(payload.disciplina).toBe("hormigon");
    expect(payload.records).toHaveLength(1);

    // Validar tamaño y extensión
    expect(validateProduccionBackupFile({ name: "malo.txt", size: 100 }).ok).toBe(false);
    expect(validateProduccionBackupFile({ name: "gigante.json", size: MAX_PRODUCCION_BACKUP_BYTES + 1 }).ok).toBe(false);
    expect(validateProduccionBackupFile({ name: "ok.json", size: 500 }).ok).toBe(true);

    // Importación válida con duplicado + nuevo + ataque __proto__/constructor
    const maliciousJson = `{
      "schemaVersion": 1,
      "records": [
        {
          "code": "HF-0001",
          "tipo_ensayo": "recepcion_hormigon_fresco",
          "resultados": { "dictamen": "PISADO" }
        },
        {
          "code": "PR-0001",
          "tipo_ensayo": "control_probetas",
          "__proto__": { "polluted": true },
          "constructor": { "prototype": { "hacked": true } },
          "resultados": { "conforme": true }
        }
      ]
    }`;

    const impRes = importProduccionBackupJson(maliciousJson, existing);
    expect(impRes.ok).toBe(true);
    expect(impRes.imported).toBe(1);
    expect(impRes.skippedDuplicates).toBe(1);
    expect({}.polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(impRes.newRecords[0], "__proto__")).toBe(false);

    // Soporte legacy freshLogs
    const legacyJson = JSON.stringify({
      schemaVersion: 1,
      freshLogs: [{ code: "HF-0009", result: { asentamiento: { conforme: true } } }]
    });
    const impLegacy = importProduccionBackupJson(legacyJson, existing);
    expect(impLegacy.ok).toBe(true);
    expect(impLegacy.imported).toBe(1);
    expect(impLegacy.newRecords[0].tipo_ensayo).toBe("recepcion_hormigon_fresco");

    // JSON corrupto / inválido
    const corrupt = importProduccionBackupJson("{invalido...", existing);
    expect(corrupt.ok).toBe(false);
    const wrongSchema = importProduccionBackupJson(JSON.stringify({ schemaVersion: 99, records: [] }), existing);
    expect(wrongSchema.ok).toBe(false);
  });
});
