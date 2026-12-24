/**
 * Puente simétrico de estado entre 5. Optimización y Carbono y 3. Laboratorio de Hormigón.
 * - En Pestaña 5 se valida y habilita una mezcla optimizada candidata.
 * - En Pestaña 3 el usuario aplica explícitamente esa mezcla al diseño activo.
 * Cero innerHTML y persistencia liviana en localStorage.
 */

export const VALIDATED_OPT_MIX_STORAGE_KEY = "hormigonia_validated_optimized_mix_v1";
export const VALIDATED_OPT_MIX_EVENT = "hormigonia:optimized-mix-validated";

let memoryStagedMix = null;

function getStorage(storageArg) {
  if (storageArg) return storageArg;
  if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  if (typeof globalThis !== "undefined" && globalThis.localStorage) return globalThis.localStorage;
  return null;
}

function normalizeStagedPayload(payload) {
  if (!payload || typeof payload !== "object") return null;
  const candidate = payload.candidate;
  if (!candidate || typeof candidate !== "object") return null;
  const meta = payload.meta && typeof payload.meta === "object" ? payload.meta : {};

  const ligante = Number(candidate.ligante_total_kg ?? candidate.cemento_kg ?? 0);
  const wc = Number(candidate.wc ?? 0);
  if (!Number.isFinite(ligante) || ligante <= 0 || !Number.isFinite(wc) || wc <= 0) {
    return null;
  }

  return {
    candidate: { ...candidate },
    meta: { ...meta },
    validatedAt:
      typeof payload.validatedAt === "string" && payload.validatedAt
        ? payload.validatedAt
        : new Date().toISOString()
  };
}

export function getValidatedOptimizedMix(storageArg = null) {
  if (memoryStagedMix) return memoryStagedMix;
  const storage = getStorage(storageArg);
  if (!storage) return null;
  try {
    const raw = storage.getItem(VALIDATED_OPT_MIX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const normalized = normalizeStagedPayload(parsed);
    memoryStagedMix = normalized;
    return normalized;
  } catch {
    return null;
  }
}

export function setValidatedOptimizedMix({ candidate, meta = {} }, storageArg = null) {
  const normalized = normalizeStagedPayload({ candidate, meta });
  if (!normalized) return null;
  memoryStagedMix = normalized;
  const storage = getStorage(storageArg);
  if (storage) {
    try {
      storage.setItem(VALIDATED_OPT_MIX_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      /* ignore quota errors */
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(VALIDATED_OPT_MIX_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function clearValidatedOptimizedMix(storageArg = null) {
  memoryStagedMix = null;
  const storage = getStorage(storageArg);
  if (storage) {
    try {
      storage.removeItem(VALIDATED_OPT_MIX_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(VALIDATED_OPT_MIX_EVENT, { detail: null }));
  }
}

export function subscribeValidatedOptimizedMix(callback) {
  if (typeof window === "undefined" || typeof callback !== "function") return () => {};
  const handler = (ev) => callback(ev?.detail ?? null);
  window.addEventListener(VALIDATED_OPT_MIX_EVENT, handler);
  return () => window.removeEventListener(VALIDATED_OPT_MIX_EVENT, handler);
}

const bridgeApi = {
  VALIDATED_OPT_MIX_STORAGE_KEY,
  VALIDATED_OPT_MIX_EVENT,
  getValidatedOptimizedMix,
  setValidatedOptimizedMix,
  clearValidatedOptimizedMix,
  subscribeValidatedOptimizedMix
};

if (typeof window !== "undefined") {
  window.HormigonOptimizedMixBridge = bridgeApi;
}
