import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { PRINT_BRAND_DOMAIN } from "../src/lib/printManager.js";
import {
  hasOAuthCallbackParams,
  resolveOAuthRedirectUrl,
  scrubOAuthCallbackUrl
} from "../public/supabase-client.js";

describe("Supabase OAuth redirect & callback URL hardening", () => {
  it("normalizes official hormigonia.com origins to clean HTTPS preserving www vs apex", () => {
    expect(resolveOAuthRedirectUrl({ href: "https://hormigonia.com/app?x=1#hash" })).toBe(
      "https://hormigonia.com"
    );
    expect(resolveOAuthRedirectUrl({ href: "https://www.hormigonia.com/" })).toBe(
      "https://www.hormigonia.com"
    );
    expect(resolveOAuthRedirectUrl({ href: "http://www.hormigonia.com/tab" })).toBe(
      "https://www.hormigonia.com"
    );
    expect(resolveOAuthRedirectUrl({ href: "http://hormigonia.com/tab" })).toBe(
      "https://hormigonia.com"
    );
  });

  it("keeps active preview/dev origin dynamically without hardcoding fixed local ports", () => {
    expect(resolveOAuthRedirectUrl({ href: "https://hormigon-preview.vercel.app/tab" })).toBe(
      "https://hormigon-preview.vercel.app"
    );
    expect(resolveOAuthRedirectUrl({ href: "http://localhost:5173/" })).toBe(
      "http://localhost:5173"
    );
    expect(resolveOAuthRedirectUrl({ origin: "null", href: "file:///tmp/index.html" })).toBeUndefined();
    expect(resolveOAuthRedirectUrl(null)).toBeUndefined();
  });

  it("detects OAuth callback fragments and PKCE code params", () => {
    expect(
      hasOAuthCallbackParams({
        hash: "#access_token=abc&refresh_token=def&token_type=bearer",
        search: ""
      })
    ).toBe(true);
    expect(hasOAuthCallbackParams({ hash: "", search: "?code=123&state=xyz" })).toBe(true);
    expect(hasOAuthCallbackParams({ hash: "#section", search: "?tab=aridos" })).toBe(false);
    expect(hasOAuthCallbackParams({ hash: "", search: "" })).toBe(false);
  });

  it("scrubs #access_token fragment using history.replaceState while keeping pathname and non-OAuth query", () => {
    const replaceState = vi.fn();
    const fakeWin = {
      location: {
        pathname: "/app",
        search: "?tab=hormigon",
        hash: "#access_token=jwt123&refresh_token=rt456&expires_in=3600&token_type=bearer"
      },
      document: { title: "HormigónIA" },
      history: { replaceState }
    };

    expect(scrubOAuthCallbackUrl(fakeWin)).toBe(true);
    expect(replaceState).toHaveBeenCalledTimes(1);
    expect(replaceState).toHaveBeenCalledWith(null, "HormigónIA", "/app?tab=hormigon");

    const replaceStateNoop = vi.fn();
    expect(
      scrubOAuthCallbackUrl({
        location: { pathname: "/", search: "?tab=suelos", hash: "#top" },
        document: { title: "HormigónIA" },
        history: { replaceState: replaceStateNoop }
      })
    ).toBe(false);
    expect(replaceStateNoop).not.toHaveBeenCalled();
  });

  it("contains no hardcoded localhost or 127.0.0.1 URLs inside public/supabase-client.js", () => {
    const src = fs.readFileSync(path.resolve("public/supabase-client.js"), "utf8");
    expect(src).not.toMatch(/127\.0\.0\.1/);
    expect(src).not.toMatch(/localhost/);
  });

  it("unifies print headers and OAuth sources strictly to hormigonia.com with zero discarded domain refs", () => {
    expect(PRINT_BRAND_DOMAIN).toBe("hormigonia.com");
    const discardedRe = new RegExp("construyendo" + "facil", "i");
    const filesToCheck = [
      "public/supabase-client.js",
      "src/lib/printManager.js",
      "src/components/aridos/aridosReport.js",
      "src/components/suelos/suelosReportBuilder.js",
      "src/components/produccion/produccionReport.js",
      "src/components/optimizacion/optimizacionReport.js",
      "public/app_v2.js",
      "public/geotecnia.js"
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.resolve(rel), "utf8");
      expect(content, `Unexpected discarded domain in ${rel}`).not.toMatch(discardedRe);
    }
  });
});
