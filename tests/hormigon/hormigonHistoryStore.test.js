import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildHormigonBackupPayload,
  deleteMixFromCloudAsync,
  fetchCloudHormigonMixesAsync,
  fetchMixByIdAsync,
  HORMIGON_DISCIPLINA,
  HORMIGON_TIPO_ENSAYO,
  importHormigonBackupJson,
  MAX_HORMIGON_BACKUP_BYTES,
  saveMixToCloudAsync,
  syncLocalMixesToCloudAsync,
  validateHormigonBackupFile
} from "../../src/components/hormigon/hormigonHistoryStore.js";

function createMockSupabase({
  user = { id: "user-hormigon-1", email: "ing@hormigonia.com" },
  initialProjects = [],
  initialRecords = [],
  failWrite = false
} = {}) {
  const projects = [...initialProjects];
  const records = [...initialRecords];
  const calls = [];
  let seq = 1;

  return {
    _projects: projects,
    _records: records,
    _calls: calls,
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
        delete() {
          action = "delete";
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
            calls.push({ table, action, eqFilters: [...eqFilters] });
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
                const matched = records.filter(match);
                if (wantSingle) {
                  return matched.length > 0
                    ? { data: matched[0], error: null }
                    : { data: null, error: { message: "Not found" } };
                }
                return { data: matched, error: null };
              }
              if (action === "insert") {
                if (failWrite) return { data: null, error: { message: "DB error" } };
                const row = {
                  id: `uuid-mix-${seq++}`,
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
              if (action === "delete") {
                if (failWrite) return { data: null, error: { message: "Delete failed" } };
                for (let i = records.length - 1; i >= 0; i--) {
                  if (match(records[i])) records.splice(i, 1);
                }
                return { data: null, error: null };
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

function makeSampleMix(overrides = {}) {
  return {
    id: "mix-local-1",
    name: "Columnas H30 - 0001",
    concreteClass: "H30",
    norma: "CODE_21_UNE",
    config: {
      designMethod: "larrard",
      customCement: "380",
      customWC: "0.42",
      maxSieveSize: "22.4",
      airPercentage: "2.0",
      manualStrength: "30",
      cementCategory: "CPC40",
      norma: "CODE_21_UNE"
    },
    savedDate: 1734200000000,
    state: {
      structuralElement: "columnas_alta",
      exposureClass: "xc4",
      concreteClass: "H30",
      batchVolume: "1000",
      norma: "CODE_21_UNE",
      sieveStandard: "UNE",
      selectedMixLots: { arena: "0001", gravilla: "0002", grava: "0003", grava2: "0004" },
      config: {
        designMethod: "larrard",
        customCement: "380",
        customWC: "0.42",
        maxSieveSize: "22.4",
        norma: "CODE_21_UNE"
      },
      additives: [{ id: "add_1", typeKey: "protex_2011", name: "PROTEX 2011", dosage: 0.8 }],
      lab: {
        numAggregates: "4",
        sandSieves: ["0", "0", "0", "0", "10"],
        gravillaSieves: ["0", "20", "30"],
        gravaSieves: ["10", "40"],
        grava2Sieves: ["50", "50"],
        densGrava2: "1620",
        coefGrava2: "0.52",
        moistGrava2: "1.5",
        absGrava2: "0.9"
      },
      currentMixIteration: 2,
      mixIterationHistory: [{ iteration: 1, slumpCm: 10 }]
    },
    ...overrides
  };
}

describe("hormigonHistoryStore", () => {
  beforeEach(() => {
    globalThis.window = {
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn()
    };
  });

  afterEach(() => {
    delete globalThis.window;
    delete Object.prototype.polluted;
  });

  it("hace fallback limpio a local sin sesión sin lanzar error", async () => {
    const res = await saveMixToCloudAsync(makeSampleMix());
    expect(res.ok).toBe(true);
    expect(res.storage).toBe("local");
    expect(res.pendingSync).toBe(false);
    expect(res.mix.disciplina).toBe(HORMIGON_DISCIPLINA);
    expect(res.mix.state.sieveStandard).toBe("UNE");
    expect(res.mix.state.selectedMixLots.grava2).toBe("0004");
    expect(res.mix.state.lab.grava2Sieves).toEqual(["50", "50"]);
    expect(res.mix.state.lab.densGrava2).toBe("1620");

    const fetchRes = await fetchCloudHormigonMixesAsync();
    expect(fetchRes.auth.loggedIn).toBe(false);
    expect(fetchRes.cloudMixes).toEqual([]);
  });

  it("inserta en projects/lab_records y actualiza IN-PLACE conservando UUID y propiedades completas", async () => {
    const mockClient = createMockSupabase();
    globalThis.window.supabase = mockClient;

    const firstSave = await saveMixToCloudAsync(makeSampleMix());
    expect(firstSave.ok).toBe(true);
    expect(firstSave.storage).toBe("cloud");
    expect(firstSave.mix.cloud_id).toBe("uuid-mix-2");
    expect(firstSave.mix.id).toBe("uuid-mix-2");
    expect(mockClient._projects[0].nombre).toBe("Obra Personal");
    expect(mockClient._projects[0].owner_id).toBe("user-hormigon-1");
    expect(mockClient._records[0].disciplina).toBe(HORMIGON_DISCIPLINA);
    expect(mockClient._records[0].tipo_ensayo).toBe(HORMIGON_TIPO_ENSAYO);
    expect(mockClient._records[0].created_by).toBe("user-hormigon-1");

    // Sobrescribir la misma mezcla: debe actualizar IN-PLACE sin DELETE ni nuevo INSERT
    const edited = {
      ...firstSave.mix,
      config: { ...firstSave.mix.config, customCement: "410" },
      state: { ...firstSave.mix.state, config: { ...firstSave.mix.state.config, customCement: "410" } }
    };
    const updateSave = await saveMixToCloudAsync(edited);
    expect(updateSave.ok).toBe(true);
    expect(updateSave.mix.cloud_id).toBe("uuid-mix-2");
    expect(updateSave.mix.id).toBe("uuid-mix-2");
    expect(mockClient._records).toHaveLength(1);
    expect(mockClient._records[0].resultados.customCement).toBe("410");

    const labRecordCalls = mockClient._calls.filter((c) => c.table === "lab_records");
    expect(labRecordCalls.some((c) => c.action === "delete")).toBe(false);
    expect(labRecordCalls.filter((c) => c.action === "insert")).toHaveLength(1);
    expect(labRecordCalls.filter((c) => c.action === "update")).toHaveLength(1);

    // Verificar preservación al leer desde Supabase
    const fetched = await fetchCloudHormigonMixesAsync();
    expect(fetched.auth.loggedIn).toBe(true);
    expect(fetched.cloudMixes).toHaveLength(1);
    const loaded = fetched.cloudMixes[0];
    expect(loaded.norma).toBe("CODE_21_UNE");
    expect(loaded.state.sieveStandard).toBe("UNE");
    expect(loaded.state.selectedMixLots).toEqual({ arena: "0001", gravilla: "0002", grava: "0003", grava2: "0004" });
    expect(loaded.state.lab.grava2Sieves).toEqual(["50", "50"]);
    expect(loaded.state.lab.densGrava2).toBe("1620");
    expect(loaded.state.currentMixIteration).toBe(2);
  });

  it("hace fallback a local_fallback cuando Supabase falla", async () => {
    globalThis.window.supabase = createMockSupabase({ failWrite: true });

    const res = await saveMixToCloudAsync(makeSampleMix());
    expect(res.ok).toBe(false);
    expect(res.storage).toBe("local_fallback");
    expect(res.pendingSync).toBe(true);
    expect(res.mix.sync_status).toBe("pending_sync");
  });

  it("lee compatiblemente lab_records + saved_mixes sin duplicar y soporta fetchMixByIdAsync", async () => {
    const mockClient = createMockSupabase();
    globalThis.window.supabase = mockClient;

    // Insertar un registro moderno que referencia a legacy_1
    await saveMixToCloudAsync(makeSampleMix({ id: "legacy_1", legacy_saved_mix_id: "legacy_1", name: "Mezcla Migrada" }));

    globalThis.window.getUserMixes = vi.fn(async () => [
      {
        id: "legacy_1",
        name: "Mezcla Migrada",
        concrete_class: "H25",
        exposure_class: "a2",
        batch_volume: 100,
        materials: JSON.stringify({ config: { customCement: "340" }, state: { sieveStandard: "ASTM" } }),
        additives: "[]",
        created_at: new Date(1734000000000).toISOString()
      },
      {
        id: "legacy_only_2",
        name: "Pavimento Legacy H25",
        concrete_class: "H25",
        exposure_class: "c1",
        batch_volume: 1000,
        materials: { config: { customCement: "360", customWC: "0.45" }, state: { selectedMixLots: { arena: "0009" } } },
        additives: [],
        created_at: new Date(1734100000000).toISOString()
      }
    ]);
    globalThis.window.getMixById = vi.fn(async (id) =>
      id === "legacy_only_2"
        ? {
            id: "legacy_only_2",
            name: "Pavimento Legacy H25",
            concrete_class: "H25",
            exposure_class: "c1",
            batch_volume: 1000,
            materials: { config: { customCement: "360" } },
            additives: []
          }
        : null
    );

    const fetched = await fetchCloudHormigonMixesAsync();
    expect(fetched.cloudMixes).toHaveLength(2);
    expect(fetched.cloudMixes.map((m) => m.name)).toContain("Mezcla Migrada");
    expect(fetched.cloudMixes.map((m) => m.name)).toContain("Pavimento Legacy H25");

    // fetchMixByIdAsync resuelve primero lab_records y hace fallback a saved_mixes
    const modernById = await fetchMixByIdAsync(mockClient._records[0].id);
    expect(modernById?.name).toBe("Mezcla Migrada");
    const legacyById = await fetchMixByIdAsync("legacy_only_2");
    expect(legacyById?.name).toBe("Pavimento Legacy H25");
    expect(legacyById?.source).toBe("saved_mixes");

    // deleteMixFromCloudAsync respeta cada origen
    globalThis.window.deleteMix = vi.fn(async () => {});
    await deleteMixFromCloudAsync(legacyById);
    expect(globalThis.window.deleteMix).toHaveBeenCalledWith("legacy_only_2");
  });

  it("sincroniza mezclas locales pendientes sin duplicar existentes", async () => {
    const mockClient = createMockSupabase();
    globalThis.window.supabase = mockClient;

    await saveMixToCloudAsync(makeSampleMix({ id: "mix-dup", name: "Ya Existente" }));

    const localMixes = [
      makeSampleMix({ id: "mix-dup", name: "Ya Existente" }),
      makeSampleMix({ id: "mix-new", name: "Losa Nueva H21" })
    ];

    const syncRes = await syncLocalMixesToCloudAsync(localMixes);
    expect(syncRes.ok).toBe(true);
    expect(syncRes.skipped).toBe(1);
    expect(syncRes.synced).toBe(1);
    expect(mockClient._records).toHaveLength(2);
    expect(syncRes.updatedMixes.every((m) => Boolean(m.cloud_id) && m.sync_status === "synced")).toBe(true);
  });

  it("valida archivo y protege importación JSON contra >5MB, corrupción, duplicados y prototype pollution", () => {
    expect(validateHormigonBackupFile({ name: "backup.txt", size: 120 }).ok).toBe(false);
    expect(validateHormigonBackupFile({ name: "backup.json", size: 0 }).ok).toBe(false);
    expect(validateHormigonBackupFile({ name: "big.json", size: MAX_HORMIGON_BACKUP_BYTES + 1 }).ok).toBe(false);
    expect(validateHormigonBackupFile({ name: "ok.json", size: 512 }).ok).toBe(true);

    // JSON corrupto / esquema inválido
    expect(importHormigonBackupJson("{ roto").ok).toBe(false);
    expect(importHormigonBackupJson(JSON.stringify({ schemaVersion: 2, mixes: [] })).ok).toBe(false);

    // Respaldo válido + duplicado + payload malicioso con __proto__/constructor/prototype
    const sample = makeSampleMix({ id: "mix-valid-99", name: "Viga H30 - 0009" });
    const dup = makeSampleMix({ id: "mix-dup-1", name: "Mezcla Existente" });
    const backup = buildHormigonBackupPayload([sample, dup]);

    // Inyectar __proto__, constructor, prototype crudo en el JSON
    const maliciousJson = `{
      "schemaVersion": 1,
      "disciplina": "hormigon",
      "__proto__": { "polluted": true },
      "constructor": { "prototype": { "polluted": true } },
      "mixes": [
        ${JSON.stringify(backup.mixes[0]).slice(0, -1)}, "__proto__": { "polluted": "yes" } },
        ${JSON.stringify(backup.mixes[1])},
        { "id": "invalida", "name": "" }
      ]
    }`;

    const existing = [makeSampleMix({ id: "mix-dup-1", name: "Mezcla Existente" })];
    const res = importHormigonBackupJson(maliciousJson, existing);

    expect(res.ok).toBe(true);
    expect(res.imported).toBe(1);
    expect(res.skippedDuplicates).toBe(1);
    expect(res.rejectedInvalid).toBe(1);
    expect(res.newMixes[0].name).toBe("Viga H30 - 0009");
    expect(res.newMixes[0].state.selectedMixLots.grava2).toBe("0004");
    expect(res.newMixes[0].state.lab.grava2Sieves).toEqual(["50", "50"]);
    expect(res.newMixes[0].norma).toBe("CODE_21_UNE");
    expect(({}).polluted).toBeUndefined();
    expect(Object.prototype.polluted).toBeUndefined();
  });
});
