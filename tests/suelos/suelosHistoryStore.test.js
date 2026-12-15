import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEGACY_GEOTECNIA_KEY,
  SUELOS_HISTORY_EVENT,
  SUELOS_HISTORY_KEY,
  buildResumenCorto,
  deleteSueloRecord,
  getUnifiedGeotechRecords,
  loadLegacyGeotecniaRecords,
  loadSuelosHistory,
  saveSueloRecord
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

describe("suelosHistoryStore (persistencia aislada y compatibilidad)", () => {
  let storage;
  let dispatchedEvents;

  beforeEach(() => {
    storage = createMemoryStorage();
    dispatchedEvents = [];
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("window", {
      dispatchEvent: (ev) => {
        dispatchedEvents.push(ev?.type || String(ev));
        return true;
      }
    });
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

  it("guarda ensayos con IDs incrementales, defaults seguros y sin binarios PNG", () => {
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
      tipo_ensayo: "base_cte",
      proyecto: "Obra Norte",
      muestra: "S-02",
      inputs: { variabilidad: "baja" },
      resultados: { grupoTerreno: "T1", suelo_salino_o_agresivo: false }
    });
    const r3 = saveSueloRecord({
      tipo_ensayo: "fisicas",
      proyecto: "Obra Norte",
      muestra: "P-01",
      inputs: { psG: 365.75 },
      resultados: { nPct: 31.01, eDecimal: 0.45, gammaDGcm3: 1.86 }
    });

    expect(r1.id).toBe("CTE-0001");
    expect(r1.proyecto).toBe("Obra sin especificar");
    expect(r1.muestra).toBe("M-01");
    expect(r1.legacy).toBe(false);
    expect(r2.id).toBe("CTE-0002");
    expect(r3.id).toBe("FIS-0001");

    const raw = storage.getItem(SUELOS_HISTORY_KEY);
    expect(raw).toBeTruthy();
    expect(raw).not.toContain("data:image/png");
    expect(storage.getItem(LEGACY_GEOTECNIA_KEY)).toBeNull();
    expect(dispatchedEvents).toEqual([
      SUELOS_HISTORY_EVENT,
      SUELOS_HISTORY_EVENT,
      SUELOS_HISTORY_EVENT
    ]);
    expect(loadSuelosHistory().records).toHaveLength(3);
  });

  it("lee en modo solo lectura registros heredados de DCP y USCS/AASHTO sin mutar la clave heredada", () => {
    const legacyPayload = JSON.stringify({
      dcpSurveys: [
        {
          code: "DCP-0007",
          createdAt: "2026-01-10T12:00:00.000Z",
          project_name: "Ruta 9",
          point_code: "PK-12",
          operator: "Ing. Pérez",
          result: { resumen: { profundidad_total_m: 1.2, cbr_medio_pct: 14.5, sigma_adm_medio_kg_cm2: 1.8 } }
        }
      ],
      soilSamples: [
        {
          code: "SUELO-0003",
          createdAt: "2026-01-11T12:00:00.000Z",
          project_name: "Ruta 9",
          sample_code: "CAL-2",
          result: { clasificacion: { uscs: { simbolo: "SC" }, aashto: { simbolo: "A-2-6" } } }
        }
      ]
    });
    storage.setItem(LEGACY_GEOTECNIA_KEY, legacyPayload);

    const legacy = loadLegacyGeotecniaRecords();
    expect(legacy).toHaveLength(2);
    expect(legacy[0]).toMatchObject({ id: "DCP-0007", tipo_ensayo: "dcp", legacy: true, proyecto: "Ruta 9" });
    expect(legacy[1]).toMatchObject({ id: "SUELO-0003", tipo_ensayo: "uscs_aashto", legacy: true });
    expect(storage.getItem(LEGACY_GEOTECNIA_KEY)).toBe(legacyPayload);
  });

  it("unifica nativos + heredados, filtra por tipo_ensayo/búsqueda y elimina solo nativos", () => {
    storage.setItem(
      LEGACY_GEOTECNIA_KEY,
      JSON.stringify({
        dcpSurveys: [
          {
            code: "DCP-0001",
            createdAt: "2026-01-01T10:00:00.000Z",
            project_name: "Parque Sur",
            point_code: "P-1",
            result: { resumen: { cbr_medio_pct: 10, sigma_adm_medio_kg_cm2: 1.4 } }
          }
        ],
        soilSamples: []
      })
    );

    const spt = saveSueloRecord({
      tipo_ensayo: "spt",
      proyecto: "Obra Norte",
      muestra: "SPT-01",
      inputs: { puntos: [{ profundidadM: 5, n015: 10, n1530: 13, n3045: 16 }] },
      resultados: { resumen: { cantidadEnsayos: 1, nPromedioValidos: 29, cantidadRechazos: 0 } }
    });
    const fis = saveSueloRecord({
      tipo_ensayo: "fisicas",
      proyecto: "Obra Norte",
      muestra: "F-01",
      inputs: { psG: 365.75 },
      resultados: { nPct: 31.01, eDecimal: 0.45, gammaDGcm3: 1.86 }
    });

    expect(getUnifiedGeotechRecords()).toHaveLength(3);
    expect(getUnifiedGeotechRecords({ tipo: "spt" }).map((r) => r.id)).toEqual([spt.id]);
    expect(getUnifiedGeotechRecords({ tipo: "dcp" }).map((r) => r.id)).toEqual(["DCP-0001"]);
    expect(getUnifiedGeotechRecords({ busqueda: "Parque Sur" }).map((r) => r.id)).toEqual(["DCP-0001"]);

    expect(deleteSueloRecord("DCP-0001")).toBe(false);
    expect(deleteSueloRecord(fis.id)).toBe(true);
    expect(deleteSueloRecord(fis.id)).toBe(false);
    expect(getUnifiedGeotechRecords().map((r) => r.id)).toContain(spt.id);
    expect(getUnifiedGeotechRecords().map((r) => r.id)).not.toContain(fis.id);
  });

  it("genera resúmenes cortos consistentes para los tipos nuevos y heredados", () => {
    expect(
      buildResumenCorto({
        tipo_ensayo: "proctor",
        resultados: {
          curva: { gammaDMaxGcm3: 1.75, wOptPct: 14.2 },
          controlObra: { gradoCompactacionPct: 95.4, dictamen: "APROBADO" }
        }
      })
    ).toContain("GC=95.4% APROBADO");

    expect(
      buildResumenCorto({
        tipo_ensayo: "base_cte",
        resultados: { grupoTerreno: "T3", suelo_salino_o_agresivo: true }
      })
    ).toBe("Grupo T3 · Salino/Agresivo");
  });
});
