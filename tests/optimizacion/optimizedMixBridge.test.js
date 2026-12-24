import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearValidatedOptimizedMix,
  getValidatedOptimizedMix,
  setValidatedOptimizedMix,
  subscribeValidatedOptimizedMix
} from "../../src/lib/optimizedMixBridge.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

describe("optimizedMixBridge (flujo simétrico Pestaña 5 ↔ Pestaña 3)", () => {
  beforeEach(() => {
    clearValidatedOptimizedMix(createMemoryStorage());
  });

  it("valida, persiste y recupera una mezcla optimizada candidata", () => {
    const storage = createMemoryStorage();
    const staged = setValidatedOptimizedMix(
      {
        candidate: {
          estrategia: "Escoria 30%",
          ligante_total_kg: 320,
          cemento_kg: 224,
          escoria_kg: 96,
          wc: 0.44,
          fcm_28d_mpa: 38.2,
          gwp_kg_co2_m3: 215.4
        },
        meta: {
          norma: "CIRSOC_201",
          cement_category: "CPC40",
          tipo_cemento: "CPC",
          perfil_transporte: "medio"
        }
      },
      storage
    );

    expect(staged).not.toBeNull();
    expect(staged.candidate.estrategia).toBe("Escoria 30%");
    expect(getValidatedOptimizedMix(storage)?.candidate.wc).toBe(0.44);
  });

  it("rechaza payloads inválidos sin ligante o sin relación a/c", () => {
    const storage = createMemoryStorage();
    expect(setValidatedOptimizedMix({ candidate: { ligante_total_kg: 0, wc: 0.45 } }, storage)).toBeNull();
    expect(setValidatedOptimizedMix({ candidate: { ligante_total_kg: 340, wc: 0 } }, storage)).toBeNull();
  });

  it("limpia correctamente el estado y notifica a suscriptores cuando existe window", () => {
    const storage = createMemoryStorage();
    const cb = vi.fn();
    setValidatedOptimizedMix({ candidate: { ligante_total_kg: 350, wc: 0.45 } }, storage);
    clearValidatedOptimizedMix(storage);
    expect(getValidatedOptimizedMix(storage)).toBeNull();

    // En entorno Node puro subscribeValidatedOptimizedMix devuelve noop seguro
    const unsub = subscribeValidatedOptimizedMix(cb);
    expect(typeof unsub).toBe("function");
    unsub();
  });
});
