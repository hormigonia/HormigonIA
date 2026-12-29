import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import {
  OFFICIAL_ISOTIPO_CYAN_D,
  OFFICIAL_ISOTIPO_WHITE_D,
  createPrintLogoSvg
} from "../src/lib/printManager.js";

const ROOT = process.cwd();
const PUB = path.join(ROOT, "public");
const PDF_URL_VERSION = "?v=20261228-144p";

function readJpegDimensions(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1];
    i += 2;
    if (marker === 0xd8 || marker === 0xd9) continue;
    const len = buf.readUInt16BE(i);
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return { height: buf.readUInt16BE(i + 3), width: buf.readUInt16BE(i + 5) };
    }
    i += len;
  }
  return null;
}

describe("Identidad corporativa, SEO/OG, PWA y seguridad HTTP", () => {
  it("mantiene los SVGs maestros oficiales con trayectorias Bézier exactas y fill-rule evenodd", () => {
    const svgFiles = [
      "hormigonia-badge.svg",
      "hormigonia-isotipo.svg",
      "favicon.svg",
      "hormigonia-logo-dark.svg",
      "hormigonia-logo-dark-transparent.svg",
      "hormigonia-logo-light.svg"
    ];
    for (const file of svgFiles) {
      const content = fs.readFileSync(path.join(PUB, file), "utf8");
      expect(content).toContain(OFFICIAL_ISOTIPO_WHITE_D);
      expect(content).toContain(OFFICIAL_ISOTIPO_CYAN_D);
      expect(content).toContain('fill-rule="evenodd"');
    }
    const badge = fs.readFileSync(path.join(PUB, "hormigonia-badge.svg"), "utf8");
    expect(badge).toContain('viewBox="10 120 492 272"');
    expect(badge).toContain('stroke-width="5.5"');

    const iso = fs.readFileSync(path.join(PUB, "hormigonia-isotipo.svg"), "utf8");
    const fav = fs.readFileSync(path.join(PUB, "favicon.svg"), "utf8");
    expect(fav).toBe(iso);
    expect(iso).toContain('viewBox="20 21 472 472"');
    expect(iso).toContain('scale(1.06 1.22)');
    expect(iso).toContain('stroke-width="9"');
  });

  it("public/og-hormigonia.jpg tiene 1200x630 exactos y pesa menos de 200 KB", () => {
    const ogPath = path.join(PUB, "og-hormigonia.jpg");
    const buf = fs.readFileSync(ogPath);
    expect(buf.length).toBeLessThan(200 * 1024);
    expect(readJpegDimensions(buf)).toEqual({ width: 1200, height: 630 });
  });

  it("createPrintLogoSvg genera un SVG inline vía createElementNS sin innerHTML", () => {
    const prevDoc = globalThis.document;
    globalThis.document = {
      createElementNS(ns, tag) {
        return {
          ns,
          tag,
          attrs: {},
          children: [],
          textContent: "",
          setAttribute(k, v) {
            this.attrs[k] = v;
          },
          appendChild(ch) {
            this.children.push(ch);
          }
        };
      }
    };
    try {
      const svg = createPrintLogoSvg({ width: 224, height: 46 });
      expect(svg.ns).toBe("http://www.w3.org/2000/svg");
      expect(svg.tag).toBe("svg");
      expect(svg.attrs.viewBox).toBe("0 0 640 132");
      const g = svg.children[0];
      expect(g.tag).toBe("g");
      expect(g.children[0].attrs.d).toBe(OFFICIAL_ISOTIPO_WHITE_D);
      expect(g.children[1].attrs.d).toBe(OFFICIAL_ISOTIPO_CYAN_D);
      expect(g.children[0].attrs["fill-rule"]).toBe("evenodd");
      expect(g.children[0].attrs["stroke-width"]).toBe("4.5");
      expect(g.children[1].attrs["stroke-width"]).toBe("4.5");
    } finally {
      globalThis.document = prevDoc;
    }
  });

  it("manifest, robots.txt y sitemap.xml apuntan exclusivamente a https://hormigonia.com", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(PUB, "manifest.webmanifest"), "utf8"));
    expect(manifest.name).toBe("HormigonIA — Hormigón Inteligente");
    expect(manifest.short_name).toBe("HormigonIA");
    expect(manifest.theme_color).toBe("#0F172A");
    expect(manifest.background_color).toBe("#0F172A");
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/");
    const iconSizes = manifest.icons.map((ic) => ic.sizes);
    expect(iconSizes).toContain("192x192");
    expect(iconSizes).toContain("512x512");

    const robots = fs.readFileSync(path.join(PUB, "robots.txt"), "utf8");
    expect(robots).toContain("Sitemap: https://hormigonia.com/sitemap.xml");
    expect(robots).toContain("Disallow: /api/");

    const sitemap = fs.readFileSync(path.join(PUB, "sitemap.xml"), "utf8");
    expect(sitemap).toContain("<loc>https://hormigonia.com/</loc>");
    expect(sitemap).not.toContain("/curso/");
  });

  it("elimina manuales secundarios y /curso/ dejando un único enlace directo al PDF oficial de 142 páginas", () => {
    const removedPaths = [
      path.join(PUB, "curso"),
      path.join(ROOT, "manual_tecnico.html"),
      path.join(ROOT, "manual_usuario.html"),
      path.join(ROOT, "manual_reologia_print.html"),
      path.join(ROOT, "docs", "Manual_Laboratorio_de_Aridos_HormigonIA.pdf"),
      path.join(ROOT, "docs", "Manual_Laboratorio_de_Hormigon_HormigonIA.pdf")
    ];
    for (const p of removedPaths) {
      expect(fs.existsSync(p)).toBe(false);
    }
    // Las fuentes maestras editables del PDF siguen intactas en docs/curso/
    expect(fs.existsSync(path.join(ROOT, "docs", "curso", "00_indice_y_arquitectura.md"))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, "docs", "curso", "06_apendices_y_glosario.md"))).toBe(true);

    const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    const pdfMatches = indexHtml.match(/HormigonIA_Curso_Tecnico\.pdf/g) || [];
    expect(pdfMatches).toHaveLength(1);
    expect(indexHtml).toContain(
      `id="btnHeaderCursoTecnico" href="https://tjhdjmwcesrwrfbubtbs.supabase.co/storage/v1/object/public/curso-tecnico/HormigonIA_Curso_Tecnico.pdf${PDF_URL_VERSION}" target="_blank" rel="noopener noreferrer"`
    );
    expect(indexHtml).not.toContain("dropdown-manuales");
    expect(indexHtml).not.toContain("/curso/index.html");
    expect(indexHtml).not.toContain("/manual_tecnico.html");
    expect(indexHtml).not.toContain("/manual_usuario.html");
    expect(indexHtml).toContain('property="og:image" content="https://hormigonia.com/og-hormigonia.jpg"');
    expect(indexHtml).toContain('rel="canonical" href="https://hormigonia.com/"');
    expect(indexHtml).toContain('/hormigonia-badge.svg?v=2');
    expect(indexHtml).toContain('Hormigon<span class="accent-text">IA</span>');
    expect(indexHtml).toContain('<strong>HormigonIA</strong>');
    expect(indexHtml).not.toContain('**HormigónIA**');
    expect(indexHtml).not.toContain('**peso retenido en gramos**');
  });

  it("sw.js v19-20261229 excluye /api/*, *.supabase.co, OAuth y rutas retiradas, y purga cachés viejas en activate", async () => {
    const swSrc = fs.readFileSync(path.join(PUB, "sw.js"), "utf8");
    expect(swSrc).toContain('const STATIC_CACHE = "hormigonia-static-v19-20261229";');
    expect(swSrc).not.toContain("CURSO_CACHE");
    expect(swSrc).not.toContain("CACHE_COURSE_ASSETS");
    expect(swSrc).not.toContain('"/curso/index.html"');

    const listeners = {};
    const deleted = [];
    const sandbox = {
      self: {
        location: { origin: "https://hormigonia.com" },
        addEventListener(name, fn) {
          listeners[name] = fn;
        },
        skipWaiting() {},
        clients: { claim() {} }
      },
      URL,
      Set,
      caches: {
        async keys() {
          return [
            "hormigonia-curso-v8-20261227",
            "hormigonia-static-v18-20261229",
            "hormigonia-static-v19-20261229"
          ];
        },
        async delete(k) {
          deleted.push(k);
          return true;
        }
      },
      fetch: () => {}
    };
    vm.runInNewContext(swSrc, sandbox);
    const shouldBypass = sandbox.shouldBypass;

    expect(shouldBypass({ method: "POST" }, new URL("https://hormigonia.com/"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/api/hormigon/dosificar"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://tjhdjmwcesrwrfbubtbs.supabase.co/rest/v1/mixes"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/#access_token=abc"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/?code=12345"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/supabase-client.js"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/curso/"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/curso/index.html"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/manual_tecnico.html"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/manual_usuario.html"))).toBe(true);
    expect(shouldBypass({ method: "GET" }, new URL("https://hormigonia.com/"))).toBe(false);

    let activatePromise = null;
    listeners.activate({
      waitUntil(p) {
        activatePromise = p;
      }
    });
    await activatePromise;
    expect(deleted.sort()).toEqual([
      "hormigonia-curso-v8-20261227",
      "hormigonia-static-v18-20261229"
    ]);
  });

  it("vercel.json define cabeceras de seguridad, CSP, geolocation=(self), redirects 308 de manuales y Cache-Control correcto", () => {
    const vj = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
    const rules = vj.headers || [];
    const globalRule = rules.find((r) => r.source === "/(.*)");
    expect(globalRule).toBeTruthy();
    const mapHeaders = (rule) => Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
    const g = mapHeaders(globalRule);

    expect(g["X-Content-Type-Options"]).toBe("nosniff");
    expect(g["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(g["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(g["Strict-Transport-Security"]).toContain("max-age=31536000");
    expect(g["Permissions-Policy"]).toContain("geolocation=(self)");
    expect(g["Content-Security-Policy"]).toContain("https://*.supabase.co");
    expect(g["Content-Security-Policy"]).toContain("wss://*.supabase.co");
    expect(g["Content-Security-Policy"]).toContain("data: blob:");

    const assetsRule = rules.find((r) => r.source === "/assets/(.*)");
    expect(mapHeaders(assetsRule)["Cache-Control"]).toBe("public, max-age=31536000, immutable");
    for (const src of ["/", "/index.html", "/sw.js", "/supabase-client.js"]) {
      const r = rules.find((x) => x.source === src);
      expect(r).toBeTruthy();
      expect(mapHeaders(r)["Cache-Control"]).toBe("no-cache");
    }
    expect(rules.find((x) => x.source === "/curso/index.html")).toBeUndefined();

    const redirects = vj.redirects || [];
    const redirectSources = redirects.map((r) => r.source);
    for (const src of ["/curso", "/curso/", "/curso/:path*", "/manual_tecnico.html", "/manual_usuario.html"]) {
      const item = redirects.find((r) => r.source === src);
      expect(item).toBeTruthy();
      expect(item.permanent).toBe(true);
      expect(item.destination).toContain(`HormigonIA_Curso_Tecnico.pdf${PDF_URL_VERSION}`);
    }
    expect(redirectSources.length).toBeGreaterThanOrEqual(5);
  });
});
