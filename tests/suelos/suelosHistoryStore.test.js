import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteSueloRecord,
  deleteSueloRecordAsync,
  fetchUnifiedGeotechRecordsAsync,
  getUnifiedGeotechRecords,
  importSuelosBackupJson,
  LEGACY_GEOTECNIA_KEY,
  loadLegacyGeotecniaRecords,
  loadSuelosHistory,
  MAX_BACKUP_FILE_BYTES,
  saveSueloRecord,
  saveSueloRecordAsync,
  SUELOS_HISTORY_EVENT,
  SUELOS_HISTORY_KEY,
  syncLocalRecordsToCloud,
  validateBackupFileMeta,
  buildResumenCorto
} from "../../src/components/suelos/suelosHistoryStore.js";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    clear: () => {
      map.clear();
    }
  };
}

/**
 * Mock minimalista de Supabase JS v2 (auth + projects + lab_records) para tests puros.
 */
function createMockSupabase({
  user = { id: "user-123", email: "geologo@hormigonia.com" },
  initialProjects = [],
  initialRecords = [],
  failOnInsert = false
} = {}) {
  const projects = [...initialProjects];
  const records = [...initialRecords];
  let uuidCounter = 1;

  const client = {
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
      let filterEq = [];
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
        delete() {
          action = "delete";
          return builder;
        },
        eq(col, val) {
          filterEq.push([col, val]);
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
            const matchRow = (row) => filterEq.every(([c, v]) => row[c] === v);

            if (table === "projects") {
              if (action === "select") {
                const matched = projects.filter(matchRow);
                return { data: matched, error: null };
              }
              if (action === "insert") {
                if (failOnInsert) {
                  return { data: null, error: { message: "Network offline" } };
                }
                const row = {
                  id: `proj-${uuidCounter++}`,
                  ...payload[0],
                  created_at: new Date().toISOString()
                };
                projects.push(row);
                return { data: wantSingle ? row : [row], error: null };
              }
            }

            if (table === "lab_records") {
              if (action === "select") {
                const matched = records.filter(matchRow);
                return { data: matched, error: null };
              }
              if (action === "insert") {
                if (failOnInsert) {
                  return { data: null, error: { message: "Database timeout" } };
                }
                const row = {
                  id: `rec-${uuidCounter++}`,
                  ...payload[0],
                  created_at: payload[0].created_at || new Date().toISOString(),
                  updated_at: new Date().toISOString()
                };
                records.push(row);
                return { data: wantSingle ? row : [row], error: null };
              }
              if (action === "delete") {
                const toKeep = [];
                const deleted = [];
                for (const r of records) {
                  if (matchRow(r)) deleted.push({ id: r.id });
                  else toKeep.push(r);
                }
                records.length = 0;
                records.push(...toKeep);
                return { data: deleted, error: null };
              }
            }

            return { data: [], error: null };
          }).then(resolve, reject);
        }
      };

      return builder;
    }
  };

  return client;
}

describe("suelosHistoryStore (local, Supabase fallback, sync e importación JSON)", () => {
  let storage;
  let dispatchedEvents;
  let windowMock;

  beforeEach(() => {
    storage = createMemoryStorage();
    dispatchedEvents = [];
    windowMock = {
      supabase: null,
      dispatchEvent: (ev) => {
        dispatchedEvents.push(ev?.type || String(ev));
        return true;
      }
    };
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("window", windowMock);
    if (typeof globalThis.CustomEvent === "undefined") {
      vi.stubGlobal(
        "CustomEvent",
        class CustomEvent {
          constructor(type, init = {}) {
            this.type = type;
            this.detail = init.detail;
          }
        }
      );
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("guarda ensayos locales con esquema extendido (project_id, disciplina, estado), IDs incrementales y sin binarios PNG", () => {
    const r1 = saveSueloRecord({
      tipo_ensayo: "base_cte",
      proyecto: "",
      muestra: "",
      profundidad: "2.5",
      observaciones: "Muestra alterada",
      inputs: { variabilidad: "alta" },
      resultados: { grupoTerreno: "T3", suelo_salino_o_agresivo: true },
      warnings: ["Requiere estudio específico"]
    });
    const r2 = saveSueloRecord({
      tipo_ensayo: "fisicas",
      proyecto: "Obra Norte",
      muestra: "P-01",
      inputs: { psG: 365.75 },
      resultados: { nPct: 31.01, eDecimal: 0.45, gammaDGcm3: 1.86 }
    });

    expect(r1).toMatchObject({
      id: "CTE-0001",
      project_id: null,
      disciplina: "suelos",
      estado: "borrador",
      proyecto: "Obra sin especificar",
      muestra: "M-01",
      legacy: false
    });
    expect(r2.id).toBe("FIS-0001");

    const raw = storage.getItem(SUELOS_HISTORY_KEY);
    expect(raw).not.toContain("data:image/png");
    expect(storage.getItem(LEGACY_GEOTECNIA_KEY)).toBeNull();
    expect(dispatchedEvents).toEqual([SUELOS_HISTORY_EVENT, SUELOS_HISTORY_EVENT]);
  });

  it("hace fallback a localStorage sin sesión activa y preserva registros heredados", async () => {
    storage.setItem(
      LEGACY_GEOTECNIA_KEY,
      JSON.stringify({
        dcpSurveys: [
          {
            code: "DCP-0007",
            createdAt: "2026-01-10T12:00:00.000Z",
            project_name: "Ruta 9",
            point_code: "PK-12",
            result: { resumen: { cbr_medio_pct: 14.5, sigma_adm_medio_kg_cm2: 1.8 } }
          }
        ],
        soilSamples: []
      })
    );

    const saved = await saveSueloRecordAsync({
      tipo_ensayo: "spt",
      proyecto: "Obra Local",
      muestra: "SPT-01",
      inputs: { puntos: [{ profundidadM: 5, n015: 10, n1530: 13, n3045: 16 }] },
      resultados: { resumen: { cantidadEnsayos: 1, nPromedioValidos: 29, cantidadRechazos: 0 } }
    });

    expect(saved.storage).toBe("local");
    expect(saved.notice).toContain("Iniciá sesión");
    expect(saved.record).toMatchObject({ id: "SPT-0001", project_id: null, disciplina: "suelos", estado: "borrador" });

    const listRes = await fetchUnifiedGeotechRecordsAsync();
    expect(listRes.auth.loggedIn).toBe(false);
    expect(listRes.records.map((r) => r.id)).toEqual(["SPT-0001", "DCP-0007"]);

    const delLegacy = await deleteSueloRecordAsync({ id: "DCP-0007", legacy: true });
    expect(delLegacy.ok).toBe(false);
    const delLocal = await deleteSueloRecordAsync(saved.record);
    expect(delLocal.ok).toBe(true);
    expect(loadLegacyGeotecniaRecords()).toHaveLength(1);
    expect(getUnifiedGeotechRecords().map((r) => r.id)).toEqual(["DCP-0007"]);
  });

  it("persiste, lista y elimina en Supabase cuando hay sesión activa (creando 'Obra Personal' si está vacío)", async () => {
    const client = createMockSupabase();
    windowMock.supabase = client;

    const resEmptyProj = await saveSueloRecordAsync({
      tipo_ensayo: "fisicas",
      proyecto: "",
      muestra: "M-02",
      inputs: { psG: 365.75 },
      resultados: { nPct: 31.01, eDecimal: 0.45, gammaDGcm3: 1.86 }
    });

    expect(resEmptyProj.storage).toBe("cloud");
    expect(resEmptyProj.record).toMatchObject({
      id: "FIS-0001",
      proyecto: "Obra Personal",
      disciplina: "suelos",
      estado: "borrador",
      sync_status: "synced"
    });
    expect(client._projects).toHaveLength(1);
    expect(client._projects[0].nombre).toBe("Obra Personal");
    expect(client._projects[0].owner_id).toBe("user-123");
    expect(client._records).toHaveLength(1);
    expect(client._records[0].created_by).toBe("user-123");

    const fetched = await fetchUnifiedGeotechRecordsAsync();
    expect(fetched.auth.loggedIn).toBe(true);
    expect(fetched.records).toHaveLength(1);
    expect(fetched.records[0].cloud_id).toBe("rec-2");

    const delCloud = await deleteSueloRecordAsync(fetched.records[0]);
    expect(delCloud).toEqual({ ok: true, storage: "cloud" });
    expect(client._records).toHaveLength(0);
  });

  it("guarda en localStorage con pendiente de sincronización ante falla de red en Supabase y luego sincroniza sin duplicar", async () => {
    // 1. Falla al guardar estando logueado -> fallback local pendiente
    windowMock.supabase = createMockSupabase({ failOnInsert: true });

    const fallback = await saveSueloRecordAsync({
      tipo_ensayo: "atterberg",
      proyecto: "Puente Sur",
      muestra: "CAL-1",
      inputs: { lpPct: 17.29 },
      resultados: { llPct: 35.77, lpPct: 17.29, ipPct: 18.48, clasificacionCasagrande: { simbolo: "CL" } }
    });

    expect(fallback.storage).toBe("local_fallback");
    expect(fallback.pendingSync).toBe(true);
    expect(fallback.notice).toBe("Guardado localmente; pendiente de sincronizar");
    expect(loadSuelosHistory().records).toHaveLength(1);

    // También agregamos otro registro local que ya existe en la nube para validar no duplicación
    saveSueloRecord({
      tipo_ensayo: "base_cte",
      proyecto: "Puente Sur",
      muestra: "C-9",
      inputs: {},
      resultados: { grupoTerreno: "T2", suelo_salino_o_agresivo: false }
    });

    // 2. Reconexión con Supabase teniendo ya CTE-0001 en la nube
    const healthyClient = createMockSupabase({
      initialProjects: [{ id: "proj-existing", nombre: "Puente Sur", owner_id: "user-123" }],
      initialRecords: [
        {
          id: "rec-existing",
          project_id: "proj-existing",
          created_by: "user-123",
          codigo: "CTE-0001",
          disciplina: "suelos",
          tipo_ensayo: "base_cte",
          muestra: "C-9",
          inputs: {},
          resultados: { grupoTerreno: "T2" },
          warnings: [],
          created_at: "2026-12-10T10:00:00.000Z"
        }
      ]
    });
    windowMock.supabase = healthyClient;

    const syncRes = await syncLocalRecordsToCloud();
    expect(syncRes).toEqual({ ok: true, synced: 1, skipped: 1, failed: 0, errors: [] });
    expect(healthyClient._records).toHaveLength(2);
    expect(loadSuelosHistory().records).toHaveLength(0);
  });

  it("valida extensión/tamaño de archivo e importa respaldos JSON de forma segura", () => {
    expect(validateBackupFileMeta({ name: "notas.txt", size: 100 }).ok).toBe(false);
    expect(validateBackupFileMeta({ name: "gigante.json", size: MAX_BACKUP_FILE_BYTES + 1 }).ok).toBe(false);
    expect(validateBackupFileMeta({ name: "respaldo.json", size: 1200 }).ok).toBe(true);

    // JSON corrupto
    const corrupt = importSuelosBackupJson("{ invalido");
    expect(corrupt.ok).toBe(false);

    // Registro previo para probar omisión de duplicados
    saveSueloRecord({
      tipo_ensayo: "fisicas",
      proyecto: "Obra A",
      muestra: "M-1",
      inputs: {},
      resultados: { nPct: 30 }
    });

    // Respaldo mixto con payload malicioso __proto__, un duplicado, uno inválido y uno válido
    const maliciousJson = JSON.stringify({
      suelosLab: [
        {
          id: "FIS-0001",
          fecha: "2026-12-14T10:00:00.000Z",
          tipo_ensayo: "fisicas",
          proyecto: "Obra A",
          resultados: { nPct: 30 }
        },
        {
          id: "MAL-INCOMPLETO",
          fecha: "fecha-invalida",
          tipo_ensayo: "fisicas"
        },
        {
          id: "SPT-0005",
          fecha: "2026-12-14T11:00:00.000Z",
          tipo_ensayo: "spt",
          proyecto: "Obra Importada",
          muestra: "SPT-5",
          resultados: { resumen: { cantidadEnsayos: 2, nPromedioValidos: 22, cantidadRechazos: 0 } }
        }
      ]
    }).replace(
      '"Obra Importada"',
      '"Obra Importada", "__proto__": {"polluted": true}, "constructor": {"prototype": {"x": 1}}'
    );

    const impRes = importSuelosBackupJson(maliciousJson);
    expect(impRes).toEqual({
      ok: true,
      imported: 1,
      skippedDuplicates: 1,
      rejectedInvalid: 1,
      errors: []
    });
    expect(({}).polluted).toBeUndefined();

    const stored = loadSuelosHistory();
    expect(stored.records.map((r) => r.id)).toEqual(["FIS-0001", "SPT-0005"]);
    expect(stored.nextSeq.spt).toBe(6);

    // Limpieza rápida verificada
    expect(deleteSueloRecord("SPT-0005")).toBe(true);
    expect(
      buildResumenCorto({ tipo_ensayo: "base_cte", resultados: { grupoTerreno: "T3", suelo_salino_o_agresivo: true } })
    ).toBe("Grupo T3 · Salino/Agresivo");
  });
});
