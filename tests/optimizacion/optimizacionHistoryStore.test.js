import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildOptimizacionBackupPayload,
  extractProbetasSamplesForCalibration,
  fetchOptimizacionRecordsAsync,
  getActiveCalibrationLocal,
  importOptimizacionBackupJson,
  loadLocalOptimizacionStore,
  MAX_OPTIMIZACION_BACKUP_BYTES,
  PRODUCCION_STORAGE_KEY,
  saveOptimizacionRecordAsync,
  setActiveCalibrationLocal,
  syncLocalOptimizacionToCloudAsync,
  validateOptimizacionBackupFile
} from "../../src/components/optimizacion/optimizacionHistoryStore.js";

function createMemoryStorage() {
  const mem = new Map();
  return {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k)
  };
}

describe("optimizacionHistoryStore", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    if (typeof window !== "undefined") {
      delete window.supabase;
      delete window.ensureSupabaseReady;
    }
  });

  it("guarda localmente sin sesión y conserva calibración activa", async () => {
    const storage = createMemoryStorage();
    const res = await saveOptimizacionRecordAsync(
      {
        tipo_ensayo: "evaluacion_carbono_epd",
        mix_name: "H-30 CPC",
        inputs: { cemento_kg: 340, tipo_cemento: "CPC" },
        resultados: { gwp_kg_co2_m3: 261.8 }
      },
      { proyecto: "Edificio Norte", storage }
    );

    expect(res.ok).toBe(true);
    expect(res.storage).toBe("local");
    expect(res.record.code).toBe("GWP-0001");

    setActiveCalibrationLocal({ k_obra: 112.5, b_obra: 2.1, s_planta: 2.4, n_muestras: 7 }, storage);
    expect(getActiveCalibrationLocal(storage).k_obra).toBe(112.5);

    const loaded = loadLocalOptimizacionStore(storage);
    expect(loaded.records).toHaveLength(1);
    expect(loaded.records[0].proyecto).toBe("Edificio Norte");
  });

  it("extrae amasadas válidas de control_probetas descartando anuladas", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PRODUCCION_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        records: [
          {
            id: "pr-1",
            code: "PR-0001",
            tipo_ensayo: "control_probetas",
            inputs: { wc: 0.45, aire_pct: 2.0 },
            resultados: {
              amasadas: [
                { indice: 1, media_mpa: 34.8, anulada: false },
                { indice: 2, media_mpa: 28.0, anulada: true }
              ]
            }
          }
        ]
      })
    );

    const samples = extractProbetasSamplesForCalibration(storage);
    expect(samples).toHaveLength(1);
    expect(samples[0]).toEqual({
      etiqueta: "PR-0001-A1",
      wc: 0.45,
      edad_dias: 28,
      fcm_28d: 34.8,
      aire_pct: 2.0
    });
  });

  it("sincroniza pendientes con Supabase mockeado sin duplicar", async () => {
    const storage = createMemoryStorage();
    await saveOptimizacionRecordAsync(
      {
        tipo_ensayo: "optimizacion_pareto",
        mix_name: "Pareto H-30",
        inputs: { target_fck_mpa: 30 },
        resultados: { topsis_ranking: [{ costo_m3: 100000, gwp_kg_co2_m3: 250 }] }
      },
      { proyecto: "Planta Sur", storage }
    );

    const insertedRows = [];
    const fakeSupabase = {
      auth: {
        getSession: async () => ({
          data: { session: { user: { id: "usr-1", email: "lab@test.com" } } },
          error: null
        })
      },
      from: (table) => {
        if (table === "projects") {
          return {
            select: () => ({
              eq: () => ({
                limit: async () => ({ data: [{ id: "proj-1", nombre: "Planta Sur" }], error: null })
              })
            })
          };
        }
        return {
          select: () => ({
            eq: () => ({
              in: () => {
                const res = { data: insertedRows, error: null };
                return {
                  order: async () => res,
                  then: (cb) => Promise.resolve(res).then(cb)
                };
              }
            })
          }),
          insert: (rows) => ({
            select: () => ({
              single: async () => {
                const row = {
                  ...rows[0],
                  id: `cloud-${insertedRows.length + 1}`,
                  created_at: "2026-12-16T10:00:00Z",
                  updated_at: "2026-12-16T10:00:00Z"
                };
                insertedRows.push(row);
                return { data: row, error: null };
              }
            })
          })
        };
      }
    };
    vi.stubGlobal("window", { supabase: fakeSupabase, dispatchEvent: () => {} });

    const syncRes = await syncLocalOptimizacionToCloudAsync({ storage });
    expect(syncRes.ok).toBe(true);
    expect(syncRes.synced).toBe(1);

    const fetched = await fetchOptimizacionRecordsAsync({ storage });
    expect(fetched.auth.loggedIn).toBe(true);
    expect(fetched.records).toHaveLength(1);
    expect(fetched.records[0].sync_status).toBe("synced");
  });

  it("valida respaldos JSON contra corrupción, duplicados, prototype pollution y >5 MB", () => {
    expect(validateOptimizacionBackupFile({ name: "bad.txt", size: 100 }).ok).toBe(false);
    expect(validateOptimizacionBackupFile({ name: "big.json", size: MAX_OPTIMIZACION_BACKUP_BYTES + 1 }).ok).toBe(false);
    expect(validateOptimizacionBackupFile({ name: "ok.json", size: 1024 }).ok).toBe(true);

    const existing = [
      { id: "opt-1", code: "GWP-0001", tipo_ensayo: "evaluacion_carbono_epd", resultados: { gwp_kg_co2_m3: 261.8 } }
    ];
    const backup = buildOptimizacionBackupPayload([
      ...existing,
      { id: "opt-2", code: "CAL-0001", tipo_ensayo: "calibracion_planta", resultados: { k_obra: 110 } }
    ]);
    const rawStr = JSON.stringify(backup).slice(0, -1) + ', "__proto__": {"polluted": true}}';

    const imp = importOptimizacionBackupJson(rawStr, existing);
    expect(imp.ok).toBe(true);
    expect(imp.imported).toBe(1);
    expect(imp.skippedDuplicates).toBe(1);
    expect(imp.newRecords[0].id).toBe("opt-2");
    expect(({}).polluted).toBeUndefined();

    expect(importOptimizacionBackupJson("{bad json", existing).ok).toBe(false);
  });
});
