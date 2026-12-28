/**
 * Service Worker oficial de HormigonIA (PWA).
 *
 * REGLA ESTRICTA DE EXCLUSIÓN:
 * Jamás intercepta ni cachea /api/*, *.supabase.co, peticiones no-GET,
 * ni URLs con parámetros de autenticación (#access_token, #refresh_token, ?code=).
 */

const STATIC_CACHE = "hormigonia-static-v12-20261228";
const ACTIVE_CACHES = [STATIC_CACHE];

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

  // Excluir rutas retiradas de manuales/curso (redirigidas a PDF externo en Vercel)
  if (
    url.origin === self.location.origin &&
    (url.pathname === "/curso" ||
      url.pathname.startsWith("/curso/") ||
      url.pathname === "/manual_tecnico.html" ||
      url.pathname === "/manual_usuario.html")
  ) {
    return true;
  }

  // Excluir APIs externas dinámicas y mosaicos de mapa
  if (DYNAMIC_EXTERNAL_HOSTS.has(url.hostname) || url.hostname.endsWith(".tile.openstreetmap.org")) {
    return true;
  }

  return false;
}

function isStaticCacheFirst(url) {
  if (url.origin === self.location.origin) {
    return (
      url.pathname.startsWith("/assets/") ||
      url.pathname.endsWith(".svg") ||
      url.pathname.endsWith(".png") ||
      url.pathname.endsWith(".webp") ||
      url.pathname.endsWith(".jpg") ||
      url.pathname.endsWith(".woff2")
    );
  }
  return false;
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
      await Promise.allSettled(
        STATIC_PRECACHE_URLS.map((u) => staticCache.add(u))
      );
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

self.addEventListener("fetch", (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (shouldBypass(req, url)) return;

  if (req.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(networkFirst(req, STATIC_CACHE, "/"));
    return;
  }

  if (isStaticCacheFirst(url)) {
    event.respondWith(cacheFirst(req, STATIC_CACHE));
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
