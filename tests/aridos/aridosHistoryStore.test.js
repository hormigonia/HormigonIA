import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  appendDailyMoistureEntry,
  fetchCloudAridosLotsAsync,
  importAridosBackupJson,
  MAX_ARIDOS_BACKUP_BYTES,
  saveLotToCloudAsync,
  syncLocalLotsToCloudAsync,
  validateAridosBackupFile
} from "../../src/components/aridos/aridosHistoryStore.js";

function createMockSupabase({
  user = { id: "user-aridos-1", email: "lab@hormigonia.com" },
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
      let eqFilters = [];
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
            const match = (row) => eqFilters.every(([c, v]) => row[c] === v);

            if (table === "projects") {
              if (action === "select") {
                return { data: projects.filter(match), error: null };
              }
              if (action === "insert") {
                if (failWrite) return { data: null, error: { message: "Network offline" } };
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
                return { data: records.filter(match), error: null };
              }
              if (action === "insert") {
                if (failWrite) return { data: null, error: { message: "DB error" } };
                const row = {
                  id: `rec-${seq++}`,
                  ...payload[0],
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString()
                };
                records.push(row);
                return { data: wantSingle ? row : [row], error: null };
              }
              if (action === "update") {
                if (failWrite) return { data: null, error: { message: "Update failed" } };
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

describe("aridosHistoryStore (Supabase, historial humedad diaria y JSON seguro)", () => {
  let windowMock;

  beforeEach(() => {
    windowMock = {
      supabase: null,
      dispatchEvent: vi.fn()
    };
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

  it("hace fallback sin sesión manteniendo almacenamiento local", async () => {
    const lot = {
      code: "0001",
      label: "Arena Río",
      aggregateType: "arena",
      status: "active",
      rawLab: { mSeco: 1000 }
    };

    const res = await saveLotToCloudAsync(lot);
    expect(res.storage).toBe("local");
    expect(res.pendingSync).toBe(false);
    expect(res.notice).toContain("Iniciá sesión");

    const cloud = await fetchCloudAridosLotsAsync();
    expect(cloud.auth.loggedIn).toBe(false);
    expect(cloud.cloudLots).toEqual([]);
  });

  it("persiste, lee y archiva lotes en Supabase (disciplina='aridos', tipo_ensayo='lote_arido')", async () => {
    const client = createMockSupabase();
    windowMock.supabase = client;

    const lot = {
      code: "0001",
      label: "Arena Paraná",
      aggregateType: "arena",
      status: "active",
      archived: false,
      iterations: [{ id: 1, rawLab: { mSeco: 1000 }, sieves: {}, active: true }],
      moistureHistory: [{ timestamp: "2026-12-15T10:00:00.000Z", h_pct: 5.0, h_eq: 82.5 }],
      rawLab: { mSeco: 1000 },
      sieves: {},
      metrics: { densBulk: 1650, humidityPct: 5.0 }
    };

    const saved = await saveLotToCloudAsync(lot);
    expect(saved.ok).toBe(true);
    expect(saved.storage).toBe("cloud");
    expect(saved.lot.proyecto).toBe("Obra Personal");
    expect(saved.lot.disciplina).toBe("aridos");
    expect(saved.lot.cloud_id).toBeTruthy();

    expect(client._projects).toHaveLength(1);
    expect(client._projects[0].nombre).toBe("Obra Personal");
    expect(client._records[0]).toMatchObject({
      disciplina: "aridos",
      tipo_ensayo: "lote_arido",
      codigo: "0001",
      created_by: "user-aridos-1"
    });

    // Archivar lote existente (update en Supabase)
    const archived = await saveLotToCloudAsync({ ...saved.lot, archived: true });
    expect(archived.ok).toBe(true);
    expect(client._records[0].inputs.archived).toBe(true);

    const fetched = await fetchCloudAridosLotsAsync();
    expect(fetched.auth.loggedIn).toBe(true);
    expect(fetched.cloudLots).toHaveLength(1);
    expect(fetched.cloudLots[0]).toMatchObject({
      code: "0001",
      disciplina: "aridos",
      archived: true,
      sync_status: "synced"
    });
    expect(fetched.cloudLots[0].moistureHistory).toHaveLength(1);
  });

  it("maneja falla de red con fallback pendiente y sincroniza lotes locales sin duplicar", async () => {
    windowMock.supabase = createMockSupabase({ failWrite: true });

    const lotPending = {
      code: "0002",
      label: "Gravilla 6-12",
      aggregateType: "gravilla",
      status: "active",
      rawLab: { mSeco: 1000 },
      proyecto: "Puente Norte"
    };

    const failRes = await saveLotToCloudAsync(lotPending);
    expect(failRes.ok).toBe(false);
    expect(failRes.storage).toBe("local_fallback");
    expect(failRes.pendingSync).toBe(true);
    expect(failRes.notice).toBe("Guardado localmente; pendiente de sincronizar");
    expect(failRes.lot.sync_status).toBe("pending_sync");

    // Reconexión con lote #0001 ya presente en nube
    const healthy = createMockSupabase({
      initialProjects: [{ id: "proj-1", nombre: "Puente Norte", owner_id: "user-aridos-1" }],
      initialRecords: [
        {
          id: "rec-existing",
          project_id: "proj-1",
          created_by: "user-aridos-1",
          codigo: "0001",
          disciplina: "aridos",
          tipo_ensayo: "lote_arido",
          inputs: { aggregateType: "arena" },
          resultados: { rawLab: {} },
          created_at: "2026-12-10T10:00:00.000Z"
        }
      ]
    });
    windowMock.supabase = healthy;

    const syncRes = await syncLocalLotsToCloudAsync([
      { code: "0001", aggregateType: "arena", rawLab: {}, cloud_id: null },
      failRes.lot
    ]);

    expect(syncRes.ok).toBe(true);
    expect(syncRes.synced).toBe(1);
    expect(syncRes.skipped).toBe(1);
    expect(syncRes.failed).toBe(0);
    expect(healthy._records).toHaveLength(2);
    expect(syncRes.updatedLots.every((l) => l.sync_status === "synced" && Boolean(l.cloud_id))).toBe(true);
  });

  it("registra serie histórica diaria en moistureHistory sin alterar lot.iterations", () => {
    const initialIter = [{ id: 1, rawLab: { mHumedo: 1050, mSecado: 1000 }, active: true }];
    const lot = {
      code: "0001",
      iterations: initialIter,
      metrics: { humidityPct: 5.0, equivMoistLm3: 82.5 },
      moistureUpdatedAt: "2026-12-14T08:00:00.000Z"
    };

    appendDailyMoistureEntry(lot, {
      h_pct: 6.25,
      h_eq: 103.1,
      timestamp: "2026-12-15T08:30:00.000Z"
    });
    appendDailyMoistureEntry(lot, {
      h_pct: 4.8,
      h_eq: 79.2,
      timestamp: "2026-12-16T08:30:00.000Z"
    });

    expect(lot.moistureHistory).toEqual([
      { timestamp: "2026-12-15T08:30:00.000Z", h_pct: 6.25, h_eq: 103.1 },
      { timestamp: "2026-12-16T08:30:00.000Z", h_pct: 4.8, h_eq: 79.2 }
    ]);
    expect(lot.moistureUpdatedAt).toBe("2026-12-16T08:30:00.000Z");
    expect(lot.metrics.humidityPct).toBe(4.8);
    expect(lot.iterations).toBe(initialIter);
    expect(lot.iterations[0].rawLab.mHumedo).toBe(1050);
  });

  it("valida extensión/tamaño e importa JSON seguro sin pisar duplicados ni permitir prototype pollution", () => {
    expect(validateAridosBackupFile({ name: "lotes.csv", size: 120 }).ok).toBe(false);
    expect(validateAridosBackupFile({ name: "enorme.json", size: MAX_ARIDOS_BACKUP_BYTES + 1 }).ok).toBe(false);
    expect(validateAridosBackupFile({ name: "lotes.json", size: 500 }).ok).toBe(true);

    expect(importAridosBackupJson("{ roto").ok).toBe(false);
    expect(importAridosBackupJson(JSON.stringify({ schemaVersion: 2, lots: [] })).ok).toBe(false);

    const existing = [{ code: "0001", label: "Arena Original", aggregateType: "arena", rawLab: { mSeco: 1000 } }];

    const rawBackup = JSON.stringify({
      schemaVersion: 1,
      nextId: 4,
      lots: [
        {
          code: "0001",
          label: "Intento de Pisar",
          aggregateType: "arena",
          rawLab: { mSeco: 9999 }
        },
        {
          code: "INVALID-SIN-RAW",
          aggregateType: "arena"
        },
        {
          code: "0003",
          label: "Grava Limpia",
          aggregateType: "grava",
          rawLab: { mSeco: 1000 },
          moistureHistory: [{ timestamp: "2026-12-15T09:00:00.000Z", h_pct: 1.5, h_eq: 23.0 }]
        }
      ]
    }).replace(
      '"Grava Limpia"',
      '"Grava Limpia", "__proto__": {"polluted": true}, "constructor": {"prototype": {"x": 1}}'
    );

    const imp = importAridosBackupJson(rawBackup, existing);
    expect(imp.ok).toBe(true);
    expect(imp.imported).toBe(1);
    expect(imp.skippedDuplicates).toBe(1);
    expect(imp.rejectedInvalid).toBe(1);
    expect(imp.newLots).toHaveLength(1);
    expect(imp.newLots[0].code).toBe("0003");
    expect(imp.newLots[0].moistureHistory).toHaveLength(1);
    expect(({}).polluted).toBeUndefined();
    expect(existing[0].label).toBe("Arena Original");
  });
});
