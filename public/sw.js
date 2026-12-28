/**
 * Service Worker oficial de HormigonIA (PWA + Curso Técnico offline).
 *
 * REGLA ESTRICTA DE EXCLUSIÓN:
 * Jamás intercepta ni cachea /api/*, *.supabase.co, peticiones no-GET,
 * ni URLs con parámetros de autenticación (#access_token, #refresh_token, ?code=).
 */

const STATIC_CACHE = "hormigonia-static-v7-20261227";
const CURSO_CACHE = "hormigonia-curso-v7-20261227";
const ACTIVE_CACHES = [STATIC_CACHE, CURSO_CACHE];

const STATIC_PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/favicon.svg",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
  "/icon-192.png",
  "/icon-512.png",
  "/hormigonia-badge.svg",
  "/hormigonia-isotipo.svg",
  "/hormigonia-logo-dark.svg",
  "/hormigonia-logo-light.svg"
];

const CURSO_PRECACHE_URLS = [
  "/curso/",
  "/curso/index.html",
  "/curso/assets/cap01_modelo_trifasico.svg",
  "/curso/assets/cap02_estados_humedad_arido.svg",
  "/curso/assets/cap03_balance_volumen_absoluto_1000L.svg",
  "/curso/assets/cap04_flujo_control_obra_produccion.svg"
];

const DYNAMIC_EXTERNAL_HOSTS = new Set([
  "nominatim.openstreetmap.org",
  "api.open-meteo.com",
  "router.project-osrm.org",
  "tile.openstreetmap.org",
  "server.arcgisonline.com"
]);

function shouldBypass(request, url) {
  if (!request || request.method !== "GET") return true;
  if (url.protocol !== "http:" && url.protocol !== "https:") return true;

  // Excluir backend y Supabase (auth, REST, storage, realtime)
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return true;
  if (url.hostname === "supabase.co" || url.hostname.endsWith(".supabase.co")) return true;

  // Excluir callbacks OAuth / tokens
  const full = url.href;
  if (
    full.includes("#access_token") ||
    full.includes("#refresh_token") ||
    full.includes("?code=") ||
    full.includes("&code=") ||
    full.includes("?access_token=") ||
    url.searchParams.has("code") ||
    url.searchParams.has("access_token")
  ) {
    return true;
  }

  // No servir versiones viejas de supabase-client.js
  if (url.origin === self.location.origin && url.pathname === "/supabase-client.js") {
    return true;
  }

  // Excluir APIs externas dinámicas y mosaicos de mapa
  if (DYNAMIC_EXTERNAL_HOSTS.has(url.hostname) || url.hostname.endsWith(".tile.openstreetmap.org")) {
    return true;
  }

  return false;
}

function isCourseCdnAsset(url) {
  if (url.hostname !== "cdn.jsdelivr.net") return false;
  return (
    url.pathname.startsWith("/npm/katex@") ||
    url.pathname.startsWith("/npm/mermaid@")
  );
}

function isStaticCacheFirst(url) {
  if (url.origin === self.location.origin) {
    return (
      url.pathname.startsWith("/assets/") ||
      url.pathname.startsWith("/curso/assets/") ||
      url.pathname.endsWith(".svg") ||
      url.pathname.endsWith(".png") ||
      url.pathname.endsWith(".webp") ||
      url.pathname.endsWith(".jpg") ||
      url.pathname.endsWith(".woff2")
    );
  }
  return isCourseCdnAsset(url);
}

function isSafeToCache(requestUrl, response) {
  if (!response) return false;
  if (response.type === "opaque") return true;
  if (!response.ok) return false;
  // Evitar envenenar la caché si el servidor devuelve un fallback HTML 404 para un chunk JS/CSS
  if (requestUrl.pathname.endsWith(".js") || requestUrl.pathname.endsWith(".css")) {
    const ct = (response.headers && response.headers.get("content-type")) || "";
    if (ct.toLowerCase().includes("text/html")) return false;
  }
  return true;
}

async function networkFirst(request, cacheName, fallbackPath = null) {
  const cache = await caches.open(cacheName);
  let reqUrl;
  try { reqUrl = new URL(request.url); } catch { reqUrl = { pathname: "" }; }
  try {
    const response = await fetch(request);
    if (isSafeToCache(reqUrl, response)) {
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: false });
    if (cached) return cached;
    if (fallbackPath) {
      const fb = await cache.match(fallbackPath);
      if (fb) return fb;
    }
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  let reqUrl;
  try { reqUrl = new URL(request.url); } catch { reqUrl = { pathname: "" }; }
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (isSafeToCache(reqUrl, response)) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      const cursoCache = await caches.open(CURSO_CACHE);
      await Promise.allSettled([
        ...STATIC_PRECACHE_URLS.map((u) => staticCache.add(u)),
        ...CURSO_PRECACHE_URLS.map((u) => cursoCache.add(u))
      ]);
      // Sin skipWaiting(): no invalidar chunks de pestañas abiertas a mitad de sesión.
      // El nuevo SW se activa limpiamente en la próxima navegación natural.
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((k) => !ACTIVE_CACHES.includes(k)).map((k) => caches.delete(k))
      );
      // Sin clients.claim(): cada pestaña abierta conserva sus chunks coherentes.
    })()
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "CACHE_COURSE_ASSETS" || !Array.isArray(data.urls)) return;

  event.waitUntil(
    (async () => {
      const cache = await caches.open(CURSO_CACHE);
      let cachedCount = 0;
      await Promise.allSettled(
        data.urls.map(async (rawUrl) => {
          try {
            const u = new URL(rawUrl, self.location.origin);
            if (u.pathname.startsWith("/api/") || u.hostname.endsWith(".supabase.co")) return;
            const existing = await cache.match(rawUrl);
            if (existing) {
              cachedCount += 1;
              return;
            }
            const req = new Request(rawUrl, u.origin !== self.location.origin ? { mode: "no-cors" } : {});
            const res = await fetch(req);
            if (res && (res.ok || res.type === "opaque")) {
              await cache.put(rawUrl, res.clone());
              cachedCount += 1;
            }
          } catch (_) {
            // Ignorar fallos aislados de red durante pre-warm
          }
        })
      );
      if (event.source && typeof event.source.postMessage === "function") {
        event.source.postMessage({ type: "COURSE_ASSETS_CACHED", total: data.urls.length, cached: cachedCount });
      }
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (shouldBypass(req, url)) return;

  // Navegación HTML o assets del visor del curso
  const isCourseRoute =
    url.origin === self.location.origin &&
    (url.pathname === "/curso" || url.pathname === "/curso/" || url.pathname === "/curso/index.html");

  if (isCourseRoute) {
    event.respondWith(networkFirst(req, CURSO_CACHE, "/curso/index.html"));
    return;
  }

  if (req.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(networkFirst(req, STATIC_CACHE, "/"));
    return;
  }

  if (isStaticCacheFirst(url)) {
    const targetCache =
      url.pathname.startsWith("/curso/assets/") || isCourseCdnAsset(url)
        ? CURSO_CACHE
        : STATIC_CACHE;
    event.respondWith(cacheFirst(req, targetCache));
    return;
  }

  // Scripts / CSS propios sin hash -> Network-First
  if (
    url.origin === self.location.origin &&
    (url.pathname.endsWith(".js") || url.pathname.endsWith(".css") || url.pathname.endsWith(".webmanifest"))
  ) {
    event.respondWith(networkFirst(req, STATIC_CACHE));
  }
});
