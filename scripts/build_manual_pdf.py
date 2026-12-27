"""
Compilador editorial a PDF del Libro-Curso Técnico de HormigonIA.

Compila los capítulos Markdown (`docs/curso/00_*.md` a `06_*.md`) en un único
libro PDF profesional A4 (`docs/curso/HormigonIA_Curso_Tecnico.pdf`) usando
Playwright (Chromium) + KaTeX + Mermaid.js + Pillow + pypdf.

Uso:
  uv run --with playwright --with markdown --with pillow --with pypdf python scripts/build_manual_pdf.py
"""

from __future__ import annotations

import base64
import html
import io
import os
from pathlib import Path
import re
import shutil
import sys
from typing import Any

import markdown
from PIL import Image
from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter

ROOT_DIR = Path(__file__).resolve().parent.parent
CURSO_DIR = ROOT_DIR / "docs" / "curso"
OUTPUT_PDF = CURSO_DIR / "HormigonIA_Curso_Tecnico.pdf"
PUBLIC_CURSO_DIR = ROOT_DIR / "public" / "curso"
PUBLIC_CURSO_ASSETS_DIR = PUBLIC_CURSO_DIR / "assets"
OUTPUT_WEB_HTML = PUBLIC_CURSO_DIR / "index.html"
OUTPUT_WEB_PDF = PUBLIC_CURSO_DIR / "HormigonIA_Curso_Tecnico.pdf"
DEFAULT_COURSE_PDF_URL = (
    "https://tjhdjmwcesrwrfbubtbs.supabase.co/storage/v1/object/public/"
    "curso-tecnico/HormigonIA_Curso_Tecnico.pdf?v=20261227-142p"
)
COURSE_PDF_URL = os.environ.get("COURSE_PDF_URL", "").strip() or DEFAULT_COURSE_PDF_URL

OFFICIAL_ISOTIPO_WHITE_D = (
    "M59.0 160.0C58.5 162.5 61.0 164.6 62.9 165.9C64.7 166.7 66.6 167.3 68.5 167.8"
    "C91.8 170.5 117.9 175.8 132.7 196.4C135.3 199.4 137.5 202.8 139.6 206.2"
    "C138.1 207.9 136.2 209.2 134.6 210.7C132.6 210.0 130.8 208.1 128.8 207.1"
    "C100.7 187.3 64.0 194.5 34.4 205.9C33.5 206.4 32.3 206.8 32.0 207.9"
    "C32.5 210.4 35.4 211.2 37.6 211.7C39.3 211.7 41.0 211.9 42.6 211.5"
    "C70.3 201.7 104.6 195.7 129.2 216.7C122.6 224.7 117.1 233.9 113.9 243.8"
    "C109.1 258.3 107.3 275.0 113.6 289.3C114.5 290.8 115.6 292.1 117.2 292.9"
    "C119.3 293.7 121.6 293.2 123.5 292.1C151.8 271.4 213.1 263.9 200.4 215.4"
    "C198.3 210.1 194.8 205.3 190.3 201.7C185.0 197.7 178.5 195.5 171.9 195.1"
    "C162.7 194.7 153.7 197.7 145.7 202.0C144.0 199.8 142.7 197.2 140.9 194.9"
    "C123.4 168.3 89.9 161.6 60.7 159.1C60.1 159.3 59.4 159.4 59.0 160.0Z "
    "M121.2 280.9C116.3 260.3 124.0 238.1 137.8 222.4C142.2 224.0 145.3 229.3 149.7 229.9"
    "C151.9 224.8 145.3 220.7 142.8 217.1C148.4 212.0 155.2 208.0 162.6 206.2"
    "C168.2 204.9 174.3 205.0 179.7 207.3C183.8 209.2 187.2 212.3 189.5 216.2"
    "C191.0 219.1 192.0 222.3 192.2 225.5C192.4 229.6 191.5 233.4 190.1 237.1"
    "C178.0 264.6 144.0 263.2 123.2 279.9C122.5 280.1 121.9 281.3 121.2 280.9Z "
    "M278.4 179.4C280.8 181.8 283.7 184.3 286.5 186.4C289.5 182.9 292.0 178.5 295.5 175.3"
    "C331.9 139.4 397.4 161.8 416.1 206.0C410.8 213.6 403.0 219.3 395.3 224.2"
    "C390.9 220.6 387.4 215.5 383.2 211.4C380.4 208.3 377.4 205.3 374.2 202.5"
    "C371.9 200.5 369.4 198.5 366.7 196.9C364.4 195.3 361.6 194.2 358.8 193.4"
    "C337.4 189.8 324.4 212.7 308.8 223.3C310.4 226.7 311.5 230.6 313.3 233.8"
    "C327.1 226.0 336.3 210.8 351.2 204.8C352.8 204.5 354.5 204.6 356.1 204.8"
    "C358.4 205.5 360.6 206.5 362.6 207.9C364.4 209.2 366.1 210.6 367.7 212.2"
    "C370.1 214.3 372.3 216.8 374.7 219.0C377.9 222.7 381.8 226.1 384.3 230.1"
    "C366.4 239.1 346.3 241.6 326.5 241.4C326.3 241.6 326.6 241.9 326.8 242.0"
    "C347.9 248.5 371.2 245.8 391.5 237.6C413.3 262.6 445.8 283.5 480.0 276.6"
    "C480.1 276.3 479.9 275.9 479.5 275.8C448.9 273.8 421.2 255.9 401.9 232.2"
    "C411.3 225.5 421.8 218.2 427.3 207.5C427.5 206.5 427.0 205.6 426.8 204.6"
    "C407.2 152.9 333.0 126.1 290.1 165.3C285.5 169.3 281.5 174.1 278.4 179.4Z"
)
OFFICIAL_ISOTIPO_CYAN_D = (
    "M104.7 321.4C104.7 321.6 104.9 321.8 105.1 321.8C129.0 324.3 146.1 303.2 154.3 283.6"
    "C150.1 284.5 145.7 286.3 141.8 288.4C133.6 303.2 121.5 316.9 104.7 321.4Z "
    "M210.7 226.5C221.9 231.3 236.2 238.0 239.1 250.9C236.5 253.4 232.6 253.1 229.3 254.1"
    "C221.8 255.5 213.6 256.5 207.3 261.6C205.2 263.5 203.3 265.7 201.9 268.2"
    "C189.0 297.8 190.4 333.8 166.1 358.2C164.2 360.6 161.1 362.6 159.6 365.1"
    "C163.2 364.7 166.6 362.0 169.9 360.2C199.5 341.0 200.2 303.4 211.9 273.9"
    "C213.7 270.6 216.9 268.5 220.5 267.6C224.4 266.7 228.3 266.1 232.2 265.2"
    "C235.2 264.8 238.2 264.1 241.1 263.1C243.8 262.1 246.4 260.6 248.4 258.4"
    "C249.8 256.7 250.5 254.6 250.8 252.5C249.1 234.0 227.0 224.3 210.7 226.5Z "
    "M195.4 195.7C197.8 198.4 200.6 201.1 203.2 203.8C206.5 200.9 209.5 197.5 213.2 195.0"
    "C217.0 192.1 221.4 189.7 226.0 188.2C229.2 187.0 232.5 186.3 235.9 186.0"
    "C263.8 182.2 283.9 208.4 292.1 232.2C280.0 240.0 263.9 232.9 257.0 221.3"
    "C256.5 237.8 275.2 250.2 290.4 244.7C292.4 244.7 294.2 243.5 296.1 243.3"
    "C307.4 272.7 313.6 310.2 345.2 325.5C349.3 327.5 354.0 329.5 358.4 329.8"
    "C356.6 327.5 353.0 326.2 350.7 324.1C345.1 320.0 340.1 315.1 335.8 309.8"
    "C308.5 272.1 312.1 218.3 275.0 186.5C271.2 183.5 266.9 180.9 262.5 178.8"
    "C256.4 176.1 249.9 174.8 243.3 174.3C235.3 174.1 227.5 175.3 220.0 178.1"
    "C210.6 182.0 202.0 188.0 195.4 195.7Z"
)

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]

ALERT_META: dict[str, tuple[str, str]] = {
    "NOTE": ("NOTA TÉCNICA", "note"),
    "TIP": ("RECOMENDACIÓN PRÁCTICA", "tip"),
    "IMPORTANT": ("VALIDACIÓN Y CRITERIO CRÍTICO", "important"),
    "WARNING": ("ADVERTENCIA OPERATIVA", "warning"),
    "CAUTION": ("PRECAUCIÓN", "caution"),
}


def _find_browser_executable() -> str | None:
    for cand in CHROME_CANDIDATES:
        if os.path.exists(cand):
            return cand
    return None


def _b64_utf8(text: str) -> str:
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def _fix_katex_expr(expr: str) -> str:
    # KaTeX rechaza secuencias del tipo "\;^\circ" sin base previa; inserta grupo vacío "{}"
    return re.sub(r"(\\[;,!])\s*\^", r"\1{}^", expr.strip())


def _flatten_png_to_b64(img_path: Path) -> str:
    with Image.open(img_path) as im:
        if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
            rgba = im.convert("RGBA")
            bg = Image.new("RGB", rgba.size, (255, 255, 255))
            bg.paste(rgba, mask=rgba.split()[3])
            out_im = bg
        else:
            out_im = im.convert("RGB")
        buf = io.BytesIO()
        out_im.save(buf, format="PNG", optimize=True)
        return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def _svg_to_b64(svg_path: Path) -> str:
    raw = svg_path.read_bytes()
    return "data:image/svg+xml;base64," + base64.b64encode(raw).decode("ascii")


def _extract_tokens(md_text: str) -> tuple[str, dict[str, str]]:
    """Protege bloques Mermaid, código y fórmulas LaTeX antes de ejecutar Markdown."""
    tokens: dict[str, str] = {}
    counter = 0

    def new_token(prefix: str, html_payload: str) -> str:
        nonlocal counter
        key = f"@@{prefix}_{counter:05d}@@"
        counter += 1
        tokens[key] = html_payload
        return key

    # 1. Bloques Mermaid
    def repl_mermaid(m: re.Match[str]) -> str:
        diagram_src = html.escape(m.group(1).strip(), quote=False)
        return new_token(
            "MERMAID",
            f'\n<div class="mermaid-wrap"><pre class="mermaid">{diagram_src}</pre></div>\n',
        )

    text = re.sub(r"```mermaid[ \t]*\r?\n(.*?)```", repl_mermaid, md_text, flags=re.S)

    # 2. Otros bloques de código
    def repl_codeblock(m: re.Match[str]) -> str:
        lang = html.escape((m.group(1) or "").strip())
        code = html.escape(m.group(2))
        cls = f' class="language-{lang}"' if lang else ""
        return new_token("CODEBLK", f'\n<pre class="code-block"><code{cls}>{code}</code></pre>\n')

    text = re.sub(r"```([A-Za-z0-9_+-]*)[ \t]*\r?\n(.*?)```", repl_codeblock, text, flags=re.S)

    # 3. Código inline
    def repl_inlcode(m: re.Match[str]) -> str:
        return new_token("INLCODE", f"<code>{html.escape(m.group(1))}</code>")

    text = re.sub(r"`([^`\n]+)`", repl_inlcode, text)

    # 4. Ecuaciones display $$...$$
    def repl_disp_math(m: re.Match[str]) -> str:
        expr = _fix_katex_expr(m.group(1))
        b64 = _b64_utf8(expr)
        return new_token(
            "MATHDISP",
            f'\n<div class="katex-display-wrap"><span class="katex-disp" data-expr-b64="{b64}"></span></div>\n',
        )

    text = re.sub(r"\$\$(.*?)\$\$", repl_disp_math, text, flags=re.S)

    # 5. Ecuaciones inline $...$ (línea por línea, respetando \$ literal)
    out_lines: list[str] = []
    for lineno, line in enumerate(text.splitlines(), 1):
        safe_line = line.replace(r"\$", "@@LITERALDOLLAR@@")
        parts = safe_line.split("$")
        if len(parts) % 2 == 0:
            raise ValueError(f"Delimitador '$' sin cerrar en línea {lineno}: {line[:120]}")
        rebuilt: list[str] = []
        for idx, chunk in enumerate(parts):
            if idx % 2 == 0:
                rebuilt.append(chunk)
            else:
                expr = _fix_katex_expr(chunk)
                b64 = _b64_utf8(expr)
                rebuilt.append(
                    new_token("MATHINL", f'<span class="katex-inl" data-expr-b64="{b64}"></span>')
                )
        out_lines.append("".join(rebuilt).replace("@@LITERALDOLLAR@@", "$"))

    return "\n".join(out_lines), tokens


def _convert_github_alerts(md_text: str) -> str:
    """Convierte bloques > [!NOTE|TIP|IMPORTANT|WARNING|CAUTION] en <aside> estilizados."""
    lines = md_text.splitlines()
    out: list[str] = []
    i = 0
    header_re = re.compile(r"^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$")

    while i < len(lines):
        m = header_re.match(lines[i])
        if not m:
            out.append(lines[i])
            i += 1
            continue

        kind = m.group(1)
        first_rest = m.group(2).strip()
        body_lines: list[str] = []
        if first_rest:
            body_lines.append(first_rest)
        i += 1
        while i < len(lines) and lines[i].startswith(">"):
            stripped = re.sub(r"^>\s?", "", lines[i])
            body_lines.append(stripped)
            i += 1

        inner_md = "\n".join(body_lines).strip()
        inner_html = markdown.markdown(inner_md, extensions=["tables", "sane_lists"])
        label, css_mod = ALERT_META[kind]
        out.append("")
        out.append(
            f'<aside class="callout callout-{css_mod}">'
            f'<div class="callout-title">{label}</div>'
            f'<div class="callout-body">{inner_html}</div>'
            f"</aside>"
        )
        out.append("")

    return "\n".join(out)


def _restore_tokens(html_str: str, tokens: dict[str, str]) -> str:
    # Restaurar en varias pasadas por si un token quedaba dentro de otro bloque HTML
    out = html_str
    for _ in range(3):
        changed = False
        for key, val in tokens.items():
            if key in out:
                out = out.replace(key, val)
                changed = True
        if not changed:
            break
    return out


def _postprocess_html(
    raw_html: str,
    chap_slug: str,
    image_cache: dict[str, str],
    embed_images: bool = True,
    web_assets_dir: Path | None = None,
) -> tuple[str, list[dict[str, str]]]:
    """Asigna IDs a H1/H2, resuelve imágenes (Base64 o ./assets), limpia enlaces y etiqueta tablas."""
    # 1. Reemplazar imágenes de párrafo completo por <figure> y cachear ruta o Base64
    img_counter = 0

    def embed_img(alt_text: str, src: str) -> str:
        nonlocal img_counter
        img_counter += 1
        if src not in image_cache:
            asset_path = (CURSO_DIR / src).resolve()
            if not asset_path.exists():
                raise FileNotFoundError(f"Imagen faltante referenciada en {chap_slug}: {asset_path}")
            if embed_images:
                if asset_path.suffix.lower() == ".svg":
                    image_cache[src] = _svg_to_b64(asset_path)
                else:
                    image_cache[src] = _flatten_png_to_b64(asset_path)
            else:
                target_dir = web_assets_dir or PUBLIC_CURSO_ASSETS_DIR
                target_dir.mkdir(parents=True, exist_ok=True)
                shutil.copy2(asset_path, target_dir / asset_path.name)
                image_cache[src] = f"./assets/{asset_path.name}"
        img_src = image_cache[src]
        safe_alt = html.escape(alt_text, quote=True)
        lazy_attr = "" if embed_images else ' loading="lazy"'
        return f'<img class="book-img" src="{img_src}"{lazy_attr} alt="{safe_alt}" />'

    def repl_p_img(m: re.Match[str]) -> str:
        alt_txt = m.group(1)
        src = m.group(2)
        img_tag = embed_img(alt_txt, src)
        caption = html.escape(alt_txt) if alt_txt.strip() else "Figura técnica"
        return (
            f'<figure class="book-figure">'
            f"{img_tag}"
            f"<figcaption>{caption}</figcaption>"
            f"</figure>"
        )

    out = re.sub(
        r'<p>\s*<img\s+[^>]*alt="([^"]*)"\s+src="([^"]+)"[^>]*/?>\s*</p>',
        repl_p_img,
        raw_html,
    )
    # También soportar orden src antes que alt por seguridad
    out = re.sub(
        r'<p>\s*<img\s+[^>]*src="([^"]+)"\s+alt="([^"]*)"[^>]*/?>\s*</p>',
        lambda m: repl_p_img_swap(m, embed_img),
        out,
    )
    # Cualquier <img> suelta restante
    out = re.sub(
        r'<img\s+[^>]*alt="([^"]*)"\s+src="([^"]+)"[^>]*/?>',
        lambda m: embed_img(m.group(1), m.group(2)),
        out,
    )

    # 2. Resolver hipervínculos internos y rutas locales file:///
    def repl_anchor(m: re.Match[str]) -> str:
        href = m.group(1)
        label = m.group(2)
        chap_match = re.match(r"^(0[0-6])_[a-z0-9_]+\.md(?:#.*)?$", href)
        if chap_match:
            target_id = f"cap-{chap_match.group(1)}"
            return f'<a class="internal-link" href="#{target_id}">{label}</a>'
        if href.startswith("file:///"):
            # Mostrar ruta relativa limpia dentro del repositorio sin duplicar nombres ni exponer rutas locales
            if "hormigon-mix-calc/" in href:
                rel = href.split("hormigon-mix-calc/", 1)[1]
            else:
                rel = Path(href).name
            rel_clean = rel.split("#", 1)[0]
            label_plain = re.sub(r"<[^>]+>", "", label).strip()
            norm_label = label_plain.rstrip("/")
            norm_rel = rel_clean.rstrip("/")
            norm_rel_full = rel.rstrip("/")
            is_duplicate_or_path = (
                norm_label == norm_rel
                or norm_label == norm_rel_full
                or norm_label == Path(norm_rel).name
                or "/" in label_plain
                or bool(re.search(r"\.(py|js|json|html|css|md)$", label_plain, re.I))
            )
            if is_duplicate_or_path:
                return f'<span class="repo-ref">{label}</span>'
            return f'<span class="repo-ref">{label} <code class="repo-path">({html.escape(rel_clean)})</code></span>'
        if href.startswith("assets/"):
            return f'<span class="repo-ref">{label}</span>'
        return f'<a href="{html.escape(href, quote=True)}">{label}</a>'

    out = re.sub(r'<a\s+href="([^"]+)"[^>]*>(.*?)</a>', repl_anchor, out, flags=re.S)

    # 3. Etiquetar tablas cortas vs. largas
    def repl_table(m: re.Match[str]) -> str:
        tbl = m.group(0)
        row_count = len(re.findall(r"<tr\b", tbl))
        cls = "compact-table" if row_count <= 13 else "long-table"
        return tbl.replace("<table>", f'<table class="{cls}">', 1)

    out = re.sub(r"<table>.*?</table>", repl_table, out, flags=re.S)

    # 4. Inyectar IDs determinísticos en H1 y H2 y recolectar TOC
    toc_entries: list[dict[str, str]] = []
    sec_idx = 0

    def repl_h1(m: re.Match[str]) -> str:
        inner = m.group(1)
        hid = chap_slug
        toc_entries.append({"level": "1", "id": hid, "html": inner})
        return f'<h1 id="{hid}">{inner}</h1>'

    def repl_h2(m: re.Match[str]) -> str:
        nonlocal sec_idx
        sec_idx += 1
        inner = m.group(1)
        hid = f"{chap_slug}-sec-{sec_idx:02d}"
        toc_entries.append({"level": "2", "id": hid, "html": inner})
        return f'<h2 id="{hid}">{inner}</h2>'

    out = re.sub(r"<h1>(.*?)</h1>", repl_h1, out, flags=re.S)
    out = re.sub(r"<h2>(.*?)</h2>", repl_h2, out, flags=re.S)

    # 5. Envolver Sección 6.5 con clase APA para aplicar sangría francesa en los párrafos de referencia
    if chap_slug == "cap-06":
        m_sec65 = re.search(r'<h2\b[^>]*>\s*6\.5\b', out)
        if m_sec65:
            pos = m_sec65.start()
            out = f'{out[:pos]}<div class="apa-section">{out[pos:]}</div>'

    return out, toc_entries


def repl_p_img_swap(m: re.Match[str], embed_fn: Any) -> str:
    src = m.group(1)
    alt_txt = m.group(2)
    img_tag = embed_fn(alt_txt, src)
    caption = html.escape(alt_txt) if alt_txt.strip() else "Figura técnica"
    return f'<figure class="book-figure">{img_tag}<figcaption>{caption}</figcaption></figure>'


def _build_toc_html(all_toc: list[dict[str, str]]) -> str:
    items: list[str] = []
    for entry in all_toc:
        if entry["level"] == "1":
            items.append(
                f'<li class="toc-h1"><a href="#{entry["id"]}">{entry["html"]}</a></li>'
            )
        else:
            items.append(
                f'<li class="toc-h2"><a href="#{entry["id"]}">{entry["html"]}</a></li>'
            )
    return "\n".join(items)


def build_course_parts(
    embed_images: bool = True,
    web_assets_dir: Path | None = None,
) -> tuple[str, str, list[dict[str, str]], int, int]:
    chapter_files = sorted(CURSO_DIR.glob("0[0-6]_*.md"))
    if len(chapter_files) != 7:
        raise RuntimeError(f"Se esperaban 7 capítulos (00..06), se encontraron: {[p.name for p in chapter_files]}")

    image_cache: dict[str, str] = {}
    chapters_html: list[str] = []
    all_toc: list[dict[str, str]] = []

    for cpath in chapter_files:
        prefix = cpath.name[:2]
        chap_slug = f"cap-{prefix}"
        md_raw = cpath.read_text(encoding="utf-8")
        tokenized, tokens = _extract_tokens(md_raw)
        with_alerts = _convert_github_alerts(tokenized)
        raw_html = markdown.markdown(with_alerts, extensions=["tables", "sane_lists"])
        restored_html = _restore_tokens(raw_html, tokens)
        final_html, toc_entries = _postprocess_html(
            restored_html,
            chap_slug,
            image_cache,
            embed_images=embed_images,
            web_assets_dir=web_assets_dir,
        )
        all_toc.extend(toc_entries)
        chapters_html.append(f'<section class="chapter-section chapter-start" id="wrap-{chap_slug}">\n{final_html}\n</section>')

    toc_html = _build_toc_html(all_toc)
    chapters_joined = "\n".join(chapters_html)
    chapter_nav_items = [e for e in all_toc if e["level"] == "1"]
    return chapters_joined, toc_html, chapter_nav_items, len(chapter_files), len(image_cache)


def build_html_document(chapters_joined: str | None = None, toc_html: str | None = None) -> tuple[str, int, int]:
    if chapters_joined is None or toc_html is None:
        chapters_joined, toc_html, _, n_chapters, n_unique_imgs = build_course_parts()
    else:
        n_chapters = 7
        n_unique_imgs = 0

    css = """
    @page {
      size: A4;
      margin: 20mm 18mm 20mm 18mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      font-size: 9.7pt;
      line-height: 1.48;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    /* Portada Editorial A4 */
    .cover-page {
      height: 242mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 6mm 3mm 4mm 3mm;
      border-top: 4pt solid #0f172a;
      border-bottom: 2pt solid #334155;
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: page;
      page-break-after: always;
    }
    .cover-brand {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6mm;
      padding-bottom: 5.5mm;
      margin-bottom: 5.5mm;
      border-bottom: 1pt solid #cbd5e1;
    }
    .cover-brand-left {
      display: flex;
      align-items: center;
      gap: 4.5mm;
    }
    .cover-brand-badge {
      width: 31mm;
      height: 17.1mm;
      display: block;
      flex-shrink: 0;
    }
    .cover-brand-wordmark {
      display: flex;
      flex-direction: column;
      gap: 0.7mm;
    }
    .cover-brand-name {
      font-size: 20pt;
      font-weight: 800;
      letter-spacing: -0.025em;
      line-height: 1.02;
      color: #0f172a;
    }
    .cover-brand-ia {
      color: #0284c7;
    }
    .cover-brand-tagline {
      font-size: 7.4pt;
      font-weight: 700;
      letter-spacing: 0.22em;
      color: #475569;
      text-transform: uppercase;
    }
    .cover-brand-domain {
      font-size: 8.6pt;
      font-weight: 700;
      color: #0284c7;
      letter-spacing: 0.02em;
    }
    .cover-kicker {
      font-size: 8.4pt;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #334155;
      margin-bottom: 4.5mm;
    }
    .cover-title {
      font-size: 24.5pt;
      line-height: 1.14;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 3.8mm 0;
      letter-spacing: -0.02em;
    }
    .cover-subtitle {
      font-size: 12.2pt;
      line-height: 1.36;
      font-weight: 500;
      color: #334155;
      margin: 0 0 5.5mm 0;
      max-width: 155mm;
    }
    .cover-rule {
      width: 48mm;
      height: 1.8pt;
      background: #0284c7;
      margin-bottom: 5.5mm;
    }
    .cover-meta-grid {
      display: table;
      width: 100%;
      border-collapse: collapse;
      margin: 4mm 0 7mm 0;
      border: 0.8pt solid #cbd5e1;
      background: #f8fafc;
    }
    .cover-meta-row {
      display: table-row;
    }
    .cover-meta-cell {
      display: table-cell;
      width: 50%;
      padding: 3mm 4mm;
      border: 0.6pt solid #cbd5e1;
      font-size: 8.7pt;
    }
    .cover-meta-label {
      display: block;
      font-size: 7.3pt;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #475569;
      font-weight: 700;
      margin-bottom: 0.8mm;
    }
    .cover-modules {
      margin: 3mm 0 6mm 0;
      padding: 3.5mm 4.5mm;
      border-left: 3pt solid #1e3a8a;
      background: #f8fafc;
    }
    .cover-modules h3 {
      margin: 0 0 2mm 0;
      font-size: 9.2pt;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #0f172a;
    }
    .cover-modules ol {
      margin: 0;
      padding-left: 5mm;
      font-size: 8.7pt;
      line-height: 1.46;
      color: #1e293b;
    }
    .cover-disclaimer {
      border: 1pt solid #0f172a;
      background: #f8fafc;
      padding: 3.5mm 4mm;
      font-size: 8.3pt;
      line-height: 1.38;
      color: #1e293b;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .cover-disclaimer strong {
      display: block;
      margin-bottom: 1mm;
      text-transform: uppercase;
      font-size: 8pt;
      letter-spacing: 0.06em;
      color: #0f172a;
    }
    /* Índice General */
    .toc-page {
      break-before: page;
      page-break-before: always;
    }
    .toc-title {
      font-size: 17pt;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 3mm 0;
      padding-bottom: 2.5mm;
      border-bottom: 1.5pt solid #0f172a;
    }
    .toc-lead {
      font-size: 9pt;
      color: #475569;
      margin: 0 0 4.5mm 0;
    }
    .toc-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .toc-h1 {
      margin-top: 3.5mm;
      margin-bottom: 1.2mm;
      font-size: 10pt;
      font-weight: 700;
      color: #0f172a;
      border-bottom: 0.6pt solid #cbd5e1;
      padding-bottom: 0.8mm;
      break-after: avoid;
      page-break-after: avoid;
    }
    .toc-h1 a {
      color: #0f172a;
      text-decoration: none;
    }
    .toc-h2 {
      margin: 0.7mm 0 0.7mm 4.5mm;
      font-size: 8.7pt;
      color: #1e293b;
      line-height: 1.35;
    }
    .toc-h2 a {
      color: #1e293b;
      text-decoration: none;
    }
    /* Capítulos */
    .chapter-start {
      break-before: page;
      page-break-before: always;
    }
    h1, h2, h3, h4 {
      color: #0f172a;
      break-after: avoid;
      page-break-after: avoid;
    }
    .chapter-section h1 {
      font-size: 17.5pt;
      line-height: 1.2;
      font-weight: 800;
      margin: 0 0 4mm 0;
      padding-bottom: 2.5mm;
      border-bottom: 1.8pt solid #0f172a;
    }
    .chapter-section h2 {
      font-size: 13pt;
      line-height: 1.28;
      font-weight: 700;
      margin: 7mm 0 2.5mm 0;
      padding-bottom: 1.2mm;
      border-bottom: 0.8pt solid #94a3b8;
    }
    .chapter-section h3 {
      font-size: 10.6pt;
      line-height: 1.32;
      font-weight: 700;
      margin: 4.5mm 0 1.8mm 0;
      color: #1e293b;
    }
    .chapter-section h4 {
      font-size: 9.8pt;
      font-weight: 700;
      margin: 3.5mm 0 1.5mm 0;
      color: #334155;
    }
    p {
      margin: 0 0 2.6mm 0;
      text-align: left;
      orphans: 3;
      widows: 3;
    }
    ul, ol {
      margin: 0 0 3mm 0;
      padding-left: 5.5mm;
    }
    li {
      margin-bottom: 1mm;
    }
    hr {
      border: none;
      border-top: 0.7pt solid #cbd5e1;
      margin: 5mm 0;
    }
    a {
      color: #1e3a8a;
      text-decoration: underline;
    }
    code {
      font-family: Consolas, "Courier New", monospace;
      font-size: 8.3pt;
      background: #f1f5f9;
      padding: 0.3mm 1.1mm;
      border-radius: 1.5pt;
      color: #0f172a;
    }
    .repo-path {
      font-size: 7.7pt;
      color: #475569;
    }
    .code-block {
      font-family: Consolas, "Courier New", monospace;
      font-size: 8pt;
      line-height: 1.4;
      background: #f8fafc;
      border: 0.7pt solid #cbd5e1;
      padding: 2.8mm 3.5mm;
      margin: 3mm 0;
      white-space: pre-wrap;
      word-break: break-word;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .code-block code {
      background: transparent;
      padding: 0;
    }
    /* Alertas Editoriales (compatibles B&N) */
    .callout {
      margin: 3.5mm 0;
      padding: 2.8mm 3.8mm;
      border: 0.6pt solid #94a3b8;
      border-left-width: 3.5pt;
      background: #f8fafc;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .callout-note { border-left-color: #1e3a8a; }
    .callout-tip { border-left-color: #15803d; border-left-style: double; border-left-width: 4pt; }
    .callout-important { border-left-color: #0f172a; background: #f1f5f9; }
    .callout-warning { border-left-color: #b45309; }
    .callout-caution { border-left-color: #991b1b; }
    .callout-title {
      font-size: 8.1pt;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #0f172a;
      margin-bottom: 1.2mm;
    }
    .callout-body p:last-child {
      margin-bottom: 0;
    }
    /* Tablas */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 3.5mm 0 4.5mm 0;
      font-size: 8.3pt;
      line-height: 1.35;
    }
    table.compact-table {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th, td {
      border: 0.6pt solid #64748b;
      padding: 1.6mm 2mm;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #e2e8f0;
      color: #0f172a;
      font-weight: 700;
    }
    tbody tr:nth-child(even) {
      background: #f8fafc;
    }
    /* Figuras y Diagramas */
    .book-figure {
      margin: 4mm auto 4.5mm auto;
      padding: 2.5mm;
      border: 0.6pt solid #cbd5e1;
      background: #ffffff;
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .book-img {
      display: block;
      max-width: 100%;
      max-height: 118mm;
      width: auto;
      height: auto;
      margin: 0 auto;
    }
    .book-figure figcaption {
      margin-top: 2mm;
      font-size: 8.2pt;
      line-height: 1.35;
      color: #334155;
      font-style: italic;
    }
    .mermaid-wrap {
      margin: 4mm 0;
      padding: 3mm;
      border: 0.6pt solid #cbd5e1;
      background: #ffffff;
      text-align: center;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .mermaid svg {
      display: block;
      max-width: 100%;
      max-height: 118mm;
      width: auto;
      height: auto;
      margin: 0 auto;
    }
    /* KaTeX */
    .katex-display-wrap {
      margin: 2.6mm 0;
      padding: 1.2mm 0;
      text-align: center;
      overflow-x: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .katex {
      font-size: 1.0em;
    }
    /* Referencias APA 7 (sangría francesa) */
    .apa-section p {
      padding-left: 7.5mm;
      text-indent: -7.5mm;
      margin-bottom: 2.1mm;
      overflow-wrap: anywhere;
    }
    .apa-section h2 + p {
      padding-left: 0;
      text-indent: 0;
      margin-bottom: 3mm;
    }
    .apa-section .callout p {
      padding-left: 0;
      text-indent: 0;
    }
    .apa-section h3 {
      margin-top: 5mm;
      margin-bottom: 2.5mm;
    }
    /* Colofón */
    .colophon-box {
      margin-top: 10mm;
      padding: 5mm;
      border: 0.9pt solid #0f172a;
      background: #f8fafc;
      font-size: 8.7pt;
      line-height: 1.48;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .colophon-box h2 {
      margin: 0 0 2.5mm 0;
      font-size: 11pt;
      border-bottom: 0.8pt solid #94a3b8;
      padding-bottom: 1.2mm;
    }
    """

    full_html = f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>HormigonIA — Curso Técnico Integral</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
  <style>{css}</style>
</head>
<body>
  <section class="cover-page">
    <div>
      <div class="cover-brand">
        <div class="cover-brand-left">
          <svg class="cover-brand-badge" viewBox="10 120 492 272" width="118" height="65" aria-label="HormigonIA">
            <rect x="10" y="120" width="492" height="272" rx="48" fill="#0F172A"/>
            <path fill="#FFFFFF" fill-rule="evenodd" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" d="{OFFICIAL_ISOTIPO_WHITE_D}"/>
            <path fill="#38BDF8" fill-rule="evenodd" stroke="#38BDF8" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" d="{OFFICIAL_ISOTIPO_CYAN_D}"/>
          </svg>
          <div class="cover-brand-wordmark">
            <div class="cover-brand-name">Hormigon<span class="cover-brand-ia">IA</span></div>
            <div class="cover-brand-tagline">HORMIGÓN INTELIGENTE</div>
          </div>
        </div>
        <div class="cover-brand-domain">hormigonia.com</div>
      </div>
      <div class="cover-kicker">Manual Técnico y Curso Aplicado de Ingeniería Civil</div>
      <h1 class="cover-title">Hormigon<span style="color:#0284c7;">IA</span> — Curso Técnico Integral</h1>
      <p class="cover-subtitle">
        Geotecnia, Áridos, Dosificación, Producción, Curado y Optimización de Carbono
      </p>
      <div class="cover-rule"></div>

      <div class="cover-meta-grid">
        <div class="cover-meta-row">
          <div class="cover-meta-cell">
            <span class="cover-meta-label">Plataforma Web</span>
            <strong>hormigonia.com</strong>
          </div>
          <div class="cover-meta-cell">
            <span class="cover-meta-label">Edición y Fecha</span>
            <strong>Edición 1.0 — Diciembre 2026</strong>
          </div>
        </div>
        <div class="cover-meta-row">
          <div class="cover-meta-cell">
            <span class="cover-meta-label">Marcos Normativos Integrados</span>
            CIRSOC 200-24 / 201-25 / 401 (AR) · CódE-21 / CTE (ES) · ASTM / ACI 318 / IBC (US)
          </div>
          <div class="cover-meta-cell">
            <span class="cover-meta-label">Alcance del Volumen</span>
            7 Capítulos (00 a 06) · Casos Verificados · Apéndices y Glosario
          </div>
        </div>
      </div>

      <div class="cover-modules">
        <h3>Estructura de la Obra y Flujo de Ingeniería</h3>
        <ol>
          <li><strong>Capítulo 0:</strong> Recorrido general, flujo físico y trazabilidad entre módulos.</li>
          <li><strong>Capítulo 1 — 1. Suelos y Geotecnia:</strong> Clasificación CTE, CIRSOC 401, IBC 1806.2, modelo trifásico, Atterberg, granulometría, SPT y Proctor/ZAV.</li>
          <li><strong>Capítulo 2 — 2. Laboratorio de Áridos:</strong> Lotes individuales, oquedad, esponjamiento, absorción, durabilidad y Fuller (2–4 áridos).</li>
          <li><strong>Capítulo 3 — 3. Laboratorio de Hormigón:</strong> Volúmenes absolutos, Abrams, D<sub>máx</sub>, 6 métodos granulares, corrección higrométrica y GWP vivo.</li>
          <li><strong>Capítulo 4 — 4. Producción y Curado:</strong> Pastón piloto, gravimetría IRAM 1562, reología, clima/Menzel, recepción y probetas.</li>
          <li><strong>Capítulo 5 — 5. Optimización y Carbono (BETA):</strong> Benchmark 35.755 EPD, Predictor Dual (Abrams vs. Yeh), Pareto + TOPSIS y calibración OLS/Ridge.</li>
          <li><strong>Capítulo 6:</strong> Validación física automática, comparativa tri-norma, trazabilidad H-30/Q2, glosario A–Z y referencias.</li>
        </ol>
      </div>
    </div>

    <div class="cover-disclaimer">
      <strong>Aviso obligatorio de validación técnica en laboratorio y obra</strong>
      HormigonIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados,
      dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante
      pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.
    </div>
  </section>

  <section class="toc-page">
    <h1 class="toc-title">Índice General</h1>
    <p class="toc-lead">Tabla de contenidos generada automáticamente a partir de los capítulos 00 a 06 del curso.</p>
    <ul class="toc-list">
      {toc_html}
    </ul>
  </section>

  {chapters_joined}

  <section class="colophon-box">
    <h2>Colofón Técnico — HormigonIA (Edición 1.0)</h2>
    <p>
      Este volumen corresponde a la <strong>Edición 1.0 — Diciembre 2026</strong> del
      <em>Libro-Curso Técnico Integral de HormigonIA</em> (<strong>hormigonia.com</strong>), compilado
      directamente desde la documentación técnica verificada contra los procedimientos de cálculo vigentes de la plataforma.
      Todas las fórmulas, tablas normativas y casos resueltos reflejan el comportamiento vigente de
      la plataforma en producción.
    </p>
    <p>
      <strong>Responsabilidad profesional:</strong> ningún resultado numérico, predicción estadística o
      optimización multiobjetivo sustituye los ensayos físicos de control ni el criterio y firma del
      profesional habilitado responsable de la obra.
    </p>
  </section>

  <script>
    window.__renderStatus = null;
    (async () => {{
      const katexErrors = [];
      const mermaidErrors = [];
      const decodeB64Utf8 = (b64) => {{
        const bin = atob(b64);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        return new TextDecoder("utf-8").decode(bytes);
      }};

      document.querySelectorAll(".katex-disp").forEach((el, idx) => {{
        const expr = decodeB64Utf8(el.dataset.exprB64 || "");
        try {{
          katex.render(expr, el, {{ displayMode: true, throwOnError: true, strict: false }});
        }} catch (err) {{
          katexErrors.push({{ idx, mode: "display", expr, msg: String(err && err.message ? err.message : err) }});
        }}
      }});

      document.querySelectorAll(".katex-inl").forEach((el, idx) => {{
        const expr = decodeB64Utf8(el.dataset.exprB64 || "");
        try {{
          katex.render(expr, el, {{ displayMode: false, throwOnError: true, strict: false }});
        }} catch (err) {{
          katexErrors.push({{ idx, mode: "inline", expr, msg: String(err && err.message ? err.message : err) }});
        }}
      }});

      const mermaidNodes = document.querySelectorAll(".mermaid");
      try {{
        mermaid.initialize({{ startOnLoad: false, theme: "neutral", securityLevel: "strict" }});
        if (mermaidNodes.length > 0) {{
          await mermaid.run({{ querySelector: ".mermaid" }});
          document.querySelectorAll(".mermaid svg").forEach((svg) => {{
            if (!svg.getAttribute("viewBox")) {{
              const rect = svg.getBoundingClientRect();
              if (rect.width > 0 && rect.height > 0) {{
                svg.setAttribute("viewBox", `0 0 ${{rect.width}} ${{rect.height}}`);
              }}
            }}
            svg.removeAttribute("width");
            svg.removeAttribute("height");
            svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
            svg.style.maxHeight = "118mm";
            svg.style.maxWidth = "100%";
            svg.style.width = "auto";
            svg.style.height = "auto";
            svg.style.display = "block";
            svg.style.margin = "0 auto";
          }});
        }}
      }} catch (err) {{
        mermaidErrors.push(String(err && err.message ? err.message : err));
      }}

      if (document.fonts && document.fonts.ready) {{
        await document.fonts.ready;
      }}

      const imgs = Array.from(document.querySelectorAll("img"));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? (img.decode ? img.decode().catch(() => {{}}) : Promise.resolve())
            : new Promise((resolve) => {{
                img.addEventListener("load", resolve, {{ once: true }});
                img.addEventListener("error", resolve, {{ once: true }});
              }})
        )
      );

      const brokenImgs = imgs.filter((img) => !img.complete || img.naturalWidth <= 0).map((img) => img.alt);
      const mermaidSvgs = document.querySelectorAll(".mermaid svg").length;

      window.__renderStatus = {{
        katexTotal: document.querySelectorAll(".katex-disp, .katex-inl").length,
        katexErrors,
        mermaidExpected: mermaidNodes.length,
        mermaidSvgs,
        mermaidErrors,
        imagesTotal: imgs.length,
        brokenImgs,
      }};
    }})();
  </script>
</body>
</html>
"""
    return full_html, n_chapters, n_unique_imgs


def build_web_html_document(
    chapters_joined: str,
    toc_html: str,
    chapter_nav_items: list[dict[str, str]],
    pdf_url: str = COURSE_PDF_URL,
) -> str:
    safe_pdf_url = html.escape(pdf_url, quote=True)
    # Envolver tablas en un contenedor con scroll horizontal propio para que mobile 390px nunca desborde la página
    web_chapters = re.sub(
        r'(<table\b.*?</table>)',
        r'<div class="table-scroll">\1</div>',
        chapters_joined,
        flags=re.S,
    )

    quick_pills = "\n".join(
        f'<a class="chap-pill" href="#{html.escape(item["id"], quote=True)}">{item["html"]}</a>'
        for item in chapter_nav_items
    )

    web_css = """
    :root {
      --bg: #f1f5f9;
      --paper: #ffffff;
      --ink: #0f172a;
      --muted: #475569;
      --border: #cbd5e1;
      --accent: #0f766e;
      --accent-dark: #115e59;
      --topbar-bg: #0f172a;
      --topbar-fg: #f8fafc;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; overflow-x: clip; }
    body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      font-size: 16px;
      line-height: 1.65;
      overflow-x: clip;
    }
    .web-topbar {
      position: sticky;
      top: 0;
      z-index: 40;
      background: var(--topbar-bg);
      color: var(--topbar-fg);
      border-bottom: 1px solid #334155;
      padding: 10px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .topbar-toggle {
      display: none;
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid #475569;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 0.88rem;
      font-weight: 600;
      cursor: pointer;
    }
    .topbar-title {
      font-weight: 700;
      font-size: 0.98rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .topbar-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .topbar-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 0.82rem;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid #475569;
      color: #e2e8f0;
      background: #1e293b;
      cursor: pointer;
      white-space: nowrap;
    }
    .topbar-btn:hover { background: #334155; }
    .topbar-btn-primary {
      background: #10b981;
      border-color: #10b981;
      color: #06281e;
      font-weight: 700;
    }
    .topbar-btn-primary:hover { background: #34d399; border-color: #34d399; }
    .web-layout {
      display: grid;
      grid-template-columns: 310px minmax(0, 1fr);
      max-width: 1440px;
      margin: 0 auto;
      min-height: calc(100vh - 56px);
    }
    .web-sidebar {
      position: sticky;
      top: 54px;
      height: calc(100vh - 54px);
      overflow-y: auto;
      background: #f8fafc;
      border-right: 1px solid var(--border);
      padding: 18px 16px 28px 16px;
    }
    .sidebar-heading {
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--muted);
      margin: 0 0 10px 0;
      padding-bottom: 6px;
      border-bottom: 1px solid var(--border);
    }
    .toc-list {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .toc-h1 {
      margin: 12px 0 4px 0;
      font-size: 0.85rem;
      font-weight: 700;
      line-height: 1.3;
    }
    .toc-h1 a {
      color: var(--ink);
      text-decoration: none;
      display: block;
      padding: 4px 6px;
      border-radius: 5px;
    }
    .toc-h2 {
      margin: 2px 0 2px 10px;
      font-size: 0.79rem;
      line-height: 1.32;
    }
    .toc-h2 a {
      color: var(--muted);
      text-decoration: none;
      display: block;
      padding: 3px 6px;
      border-radius: 4px;
    }
    .toc-list a:hover, .toc-list a.active-toc {
      background: #e2e8f0;
      color: #0f172a;
      font-weight: 600;
    }
    .web-content {
      padding: 24px 36px 56px 36px;
      background: var(--paper);
      min-width: 0;
      max-width: 100%;
      overflow-x: hidden;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.06);
    }
    .web-hero {
      padding: 22px 24px;
      border-radius: 10px;
      background: linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%);
      border: 1px solid var(--border);
      border-left: 5px solid #0f172a;
      margin-bottom: 24px;
    }
    .web-hero-kicker {
      font-size: 0.76rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 6px;
    }
    .web-hero h1 {
      margin: 0 0 8px 0;
      font-size: 1.85rem;
      line-height: 1.2;
      color: var(--ink);
      border: none;
      padding: 0;
    }
    .web-hero-sub {
      margin: 0 0 14px 0;
      color: #334155;
      font-size: 1rem;
    }
    .web-hero-meta {
      font-size: 0.85rem;
      color: var(--muted);
      margin-bottom: 14px;
    }
    .web-hero-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chap-pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 600;
      background: #ffffff;
      border: 1px solid var(--border);
      color: #1e3a8a;
      text-decoration: none;
    }
    .chap-pill:hover { background: #e0e7ff; }
    .chapter-section {
      position: relative;
      padding-top: 12px;
      margin-bottom: 36px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 24px;
      max-width: 100%;
      overflow-x: hidden;
    }
    h1[id], h2[id], h3[id] { scroll-margin-top: 74px; }
    .chapter-section h1 {
      font-size: 1.65rem;
      line-height: 1.22;
      font-weight: 800;
      margin: 0 0 14px 0;
      padding-bottom: 8px;
      border-bottom: 2px solid #0f172a;
    }
    .chapter-section h2 {
      font-size: 1.25rem;
      line-height: 1.3;
      font-weight: 700;
      margin: 28px 0 10px 0;
      padding-bottom: 5px;
      border-bottom: 1px solid #94a3b8;
    }
    .chapter-section h3 {
      font-size: 1.05rem;
      font-weight: 700;
      margin: 18px 0 8px 0;
      color: #1e293b;
    }
    .chapter-section h4 {
      font-size: 0.96rem;
      font-weight: 700;
      margin: 14px 0 6px 0;
      color: #334155;
    }
    p { margin: 0 0 11px 0; }
    ul, ol { margin: 0 0 12px 0; padding-left: 22px; }
    li { margin-bottom: 4px; }
    hr { border: none; border-top: 1px solid var(--border); margin: 20px 0; }
    a { color: #1d4ed8; }
    code {
      font-family: Consolas, "Courier New", monospace;
      font-size: 0.85em;
      background: #f1f5f9;
      padding: 1px 4px;
      border-radius: 3px;
      color: #0f172a;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    p, li, a, .repo-ref, .repo-path {
      overflow-wrap: anywhere;
    }
    .repo-path { font-size: 0.8em; color: var(--muted); }
    .code-block {
      font-family: Consolas, "Courier New", monospace;
      font-size: 0.84rem;
      line-height: 1.45;
      background: #f8fafc;
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 12px 14px;
      margin: 12px 0;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .code-block code { background: transparent; padding: 0; }
    .callout {
      margin: 14px 0;
      padding: 12px 16px;
      border: 1px solid #94a3b8;
      border-left-width: 5px;
      border-radius: 6px;
      background: #f8fafc;
    }
    .callout-note { border-left-color: #1e3a8a; }
    .callout-tip { border-left-color: #15803d; }
    .callout-important { border-left-color: #0f172a; background: #f1f5f9; }
    .callout-warning { border-left-color: #b45309; background: #fffbeb; }
    .callout-caution { border-left-color: #991b1b; background: #fef2f2; }
    .callout-title {
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .callout-body p:last-child { margin-bottom: 0; }
    .table-scroll {
      width: 100%;
      overflow-x: auto;
      margin: 14px 0 18px 0;
      -webkit-overflow-scrolling: touch;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.86rem;
      line-height: 1.4;
    }
    th, td {
      border: 1px solid #94a3b8;
      padding: 7px 10px;
      vertical-align: top;
      text-align: left;
    }
    th {
      background: #e2e8f0;
      color: #0f172a;
      font-weight: 700;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .book-figure {
      margin: 18px auto;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #ffffff;
      text-align: center;
      max-width: 100%;
    }
    .book-img {
      display: block;
      max-width: 100%;
      max-height: 540px;
      width: auto;
      height: auto;
      margin: 0 auto;
    }
    .book-figure figcaption {
      margin-top: 8px;
      font-size: 0.85rem;
      color: #334155;
      font-style: italic;
    }
    .mermaid-wrap {
      margin: 16px 0;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: #ffffff;
      text-align: center;
      overflow-x: auto;
    }
    .mermaid svg { max-width: 100%; height: auto; }
    .katex-display-wrap {
      position: relative;
      margin: 12px 0;
      padding: 6px 0;
      text-align: center;
      overflow-x: auto;
      max-width: 100%;
    }
    .katex-display {
      overflow-x: auto;
      overflow-y: hidden;
      max-width: 100%;
    }
    .katex-inl {
      display: inline;
    }
    .katex-inl .katex {
      position: relative;
      font-size: 0.98em;
      white-space: normal;
    }
    .katex-display-wrap .katex {
      position: relative;
      white-space: nowrap;
    }
    .apa-section p {
      padding-left: 28px;
      text-indent: -28px;
      margin-bottom: 8px;
      overflow-wrap: anywhere;
    }
    .apa-section h2 + p, .apa-section .callout p { padding-left: 0; text-indent: 0; }
    .colophon-box {
      margin-top: 24px;
      padding: 18px;
      border: 1px solid #0f172a;
      border-radius: 8px;
      background: #f8fafc;
      font-size: 0.9rem;
    }
    .colophon-box h2 { margin-top: 0; font-size: 1.1rem; }
    .sidebar-backdrop { display: none; }
    @media (max-width: 1024px) {
      .topbar-toggle { display: inline-flex; align-items: center; }
      .web-layout { grid-template-columns: minmax(0, 1fr); width: 100%; }
      .web-sidebar {
        position: fixed;
        top: 52px;
        left: 0;
        width: 295px;
        max-width: 85vw;
        height: calc(100vh - 52px);
        z-index: 50;
        transform: translateX(-105%);
        transition: transform 0.2s ease;
        box-shadow: 4px 0 20px rgba(15, 23, 42, 0.18);
      }
      .web-sidebar.open { transform: translateX(0); }
      .sidebar-backdrop.open {
        display: block;
        position: fixed;
        inset: 52px 0 0 0;
        background: rgba(15, 23, 42, 0.45);
        z-index: 45;
      }
      .web-content { padding: 16px 14px 40px 14px; }
      .web-hero { padding: 16px; }
      .web-hero h1 { font-size: 1.38rem; }
    }
    .topbar-title {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .topbar-logo-svg {
      width: 68px;
      height: 38px;
      border-radius: 7px;
      flex-shrink: 0;
      display: block;
    }
    @media (max-width: 480px) {
      .topbar-logo-svg {
        width: 54px;
        height: 30px;
        border-radius: 6px;
      }
    }
    .offline-status-banner {
      position: fixed;
      bottom: 14px;
      right: 14px;
      z-index: 9800;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 999px;
      background: #0F172A;
      color: #F8FAFC;
      border: 1px solid rgba(56, 189, 248, 0.45);
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.35);
      font-size: 0.78rem;
      font-weight: 600;
      opacity: 0;
      transform: translateY(10px);
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .offline-status-banner.is-visible {
      opacity: 1;
      transform: translateY(0);
      pointer-events: auto;
    }
    @media print {
      .web-topbar, .web-sidebar, .sidebar-backdrop, .web-hero-pills, .offline-status-banner { display: none !important; }
      .web-layout { display: block; }
      .web-content { box-shadow: none; padding: 0; }
    }
    """

    web_js = """
    window.__renderStatus = null;
    (async () => {
      const katexErrors = [];
      const mermaidErrors = [];
      const decodeB64Utf8 = (b64) => {
        const bin = atob(b64);
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        return new TextDecoder("utf-8").decode(bytes);
      };

      document.querySelectorAll(".katex-disp").forEach((el, idx) => {
        const expr = decodeB64Utf8(el.dataset.exprB64 || "");
        try {
          katex.render(expr, el, { displayMode: true, throwOnError: true, strict: false });
        } catch (err) {
          katexErrors.push({ idx, mode: "display", expr, msg: String(err && err.message ? err.message : err) });
        }
      });

      document.querySelectorAll(".katex-inl").forEach((el, idx) => {
        const expr = decodeB64Utf8(el.dataset.exprB64 || "");
        try {
          katex.render(expr, el, { displayMode: false, throwOnError: true, strict: false });
        } catch (err) {
          katexErrors.push({ idx, mode: "inline", expr, msg: String(err && err.message ? err.message : err) });
        }
      });

      const mermaidNodes = document.querySelectorAll(".mermaid");
      try {
        mermaid.initialize({ startOnLoad: false, theme: "neutral", securityLevel: "strict" });
        if (mermaidNodes.length > 0) {
          await mermaid.run({ querySelector: ".mermaid" });
        }
      } catch (err) {
        mermaidErrors.push(String(err && err.message ? err.message : err));
      }

      const imgs = Array.from(document.querySelectorAll("img"));
      await Promise.all(
        imgs
          .filter((img) => img.loading !== "lazy" || img.complete)
          .map((img) =>
            img.complete
              ? (img.decode ? img.decode().catch(() => {}) : Promise.resolve())
              : new Promise((resolve) => {
                  img.addEventListener("load", resolve, { once: true });
                  img.addEventListener("error", resolve, { once: true });
                })
          )
      );

      const brokenImgs = imgs.filter((img) => img.complete && img.naturalWidth <= 0).map((img) => img.alt);
      const mermaidSvgs = document.querySelectorAll(".mermaid svg").length;

      // UI interactiva de sidebar y resaltado de sección activa
      const sidebar = document.getElementById("courseSidebar");
      const backdrop = document.getElementById("courseSidebarBackdrop");
      const toggleBtn = document.getElementById("btnCourseSidebarToggle");
      const closeSidebar = () => {
        if (sidebar) sidebar.classList.remove("open");
        if (backdrop) backdrop.classList.remove("open");
      };
      if (toggleBtn && sidebar) {
        toggleBtn.addEventListener("click", () => {
          const isOpen = sidebar.classList.toggle("open");
          if (backdrop) backdrop.classList.toggle("open", isOpen);
        });
      }
      if (backdrop) backdrop.addEventListener("click", closeSidebar);
      document.querySelectorAll("#courseSidebar a").forEach((link) => {
        link.addEventListener("click", closeSidebar);
      });

      window.__renderStatus = {
        katexTotal: document.querySelectorAll(".katex-disp, .katex-inl").length,
        katexErrors,
        mermaidExpected: mermaidNodes.length,
        mermaidSvgs,
        mermaidErrors,
        imagesTotal: imgs.length,
        brokenImgs,
      };

      // Aviso discreto sin conexión + lectura offline del curso
      const offlineBanner = document.getElementById("offlineStatusBanner");
      const updateOnlineUi = () => {
        if (!offlineBanner) return;
        const isOff = navigator.onLine === false;
        offlineBanner.classList.toggle("is-visible", isOff);
        offlineBanner.setAttribute("aria-hidden", isOff ? "false" : "true");
      };
      window.addEventListener("online", updateOnlineUi);
      window.addEventListener("offline", updateOnlineUi);
      updateOnlineUi();

      if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
        navigator.serviceWorker.register("/sw.js").then(async () => {
          try {
            const reg = await navigator.serviceWorker.ready;
            const assetUrls = Array.from(document.querySelectorAll("img"))
              .map((im) => im.getAttribute("src"))
              .filter(Boolean)
              .map((src) => new URL(src, location.href).pathname);
            const cdnUrls = [
              "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css",
              "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js",
              "https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js",
            ];
            const target = navigator.serviceWorker.controller || reg.active;
            if (target) {
              target.postMessage({
                type: "CACHE_COURSE_ASSETS",
                urls: Array.from(new Set([...assetUrls, ...cdnUrls, "/curso/", "/curso/index.html"])),
              });
            }
          } catch (_) {
            // Silencioso en navegación privada o restricciones del navegador
          }
        }).catch(() => {});
      }
    })();
    """

    return f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HormigonIA — Curso Técnico Integral (Edición Online)</title>
  <meta name="description" content="Curso técnico integral de geotecnia, áridos, dosificación de hormigón, producción, curado y optimización de carbono (CIRSOC 200-24 / 201-25 / 401, Código Estructural, ACI 318)." />
  <meta name="theme-color" content="#0F172A" />
  <link rel="canonical" href="https://hormigonia.com/curso/" />
  <link rel="manifest" href="../manifest.webmanifest" />
  <link rel="icon" type="image/svg+xml" href="../favicon.svg?v=2" />
  <link rel="icon" type="image/png" sizes="32x32" href="../favicon-32x32.png?v=2" />
  <link rel="apple-touch-icon" sizes="180x180" href="../apple-touch-icon.png?v=2" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="HormigonIA" />
  <meta property="og:locale" content="es_AR" />
  <meta property="og:url" content="https://hormigonia.com/curso/" />
  <meta property="og:title" content="HormigonIA — Curso Técnico Integral" />
  <meta property="og:description" content="Geotecnia, áridos, dosificación, producción, curado y optimización de carbono. Lectura técnica completa online y PDF." />
  <meta property="og:image" content="https://hormigonia.com/og-hormigonia.jpg" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="HormigonIA — Curso Técnico Integral" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="HormigonIA — Curso Técnico Integral" />
  <meta name="twitter:description" content="Geotecnia, áridos, dosificación, producción, curado y optimización de carbono." />
  <meta name="twitter:image" content="https://hormigonia.com/og-hormigonia.jpg" />
  <script type="application/ld+json">
    {{
      "@context": "https://schema.org",
      "@type": "Course",
      "name": "HormigonIA — Curso Técnico Integral",
      "description": "Manual técnico y curso aplicado de geotecnia, áridos, dosificación de hormigón, producción, curado y optimización de carbono.",
      "url": "https://hormigonia.com/curso/",
      "image": "https://hormigonia.com/og-hormigonia.jpg",
      "inLanguage": "es-AR",
      "isAccessibleForFree": true,
      "provider": {{
        "@type": "Organization",
        "name": "HormigonIA",
        "sameAs": "https://hormigonia.com/"
      }}
    }}
  </script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
  <style>{web_css}</style>
</head>
<body>
  <header class="web-topbar">
    <div class="topbar-left">
      <button type="button" id="btnCourseSidebarToggle" class="topbar-toggle" aria-label="Abrir índice del curso">☰ Índice</button>
      <span class="topbar-title">
        <svg class="topbar-logo-svg" viewBox="10 120 492 272" width="68" height="38" aria-hidden="true">
          <rect x="10" y="120" width="492" height="272" rx="48" fill="#0F172A"/>
          <path fill="#FFFFFF" fill-rule="evenodd" stroke="#FFFFFF" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" d="{OFFICIAL_ISOTIPO_WHITE_D}"/>
          <path fill="#38BDF8" fill-rule="evenodd" stroke="#38BDF8" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round" d="{OFFICIAL_ISOTIPO_CYAN_D}"/>
        </svg>
        <span>HormigonIA — Curso Técnico Integral</span>
      </span>
    </div>
    <div class="topbar-actions">
      <a class="topbar-btn" href="/">← Volver a la App</a>
      <a id="btnOpenCoursePdf" class="topbar-btn topbar-btn-primary" href="{safe_pdf_url}" target="_blank" rel="noopener noreferrer">📄 Descargar PDF</a>
    </div>
  </header>

  <div id="offlineStatusBanner" class="offline-status-banner" role="status" aria-live="polite" aria-hidden="true">
    Sin conexión — lectura local del curso disponible
  </div>

  <div id="courseSidebarBackdrop" class="sidebar-backdrop"></div>

  <div class="web-layout">
    <aside id="courseSidebar" class="web-sidebar" aria-label="Índice de capítulos">
      <h2 class="sidebar-heading">Índice del Curso (Caps. 00–06)</h2>
      <ul class="toc-list">
        {toc_html}
      </ul>
    </aside>

    <main class="web-content">
      <section class="web-hero">
        <div class="web-hero-kicker">HORMIGÓN INTELIGENTE · Manual Técnico y Curso Aplicado de Ingeniería Civil · Edición 1.0 (Diciembre 2026)</div>
        <h1>HormigonIA — Curso Técnico Integral</h1>
        <p class="web-hero-sub">Geotecnia, Áridos, Dosificación, Producción, Curado y Optimización de Carbono</p>
        <div class="web-hero-meta">
          <strong>Marcos Normativos:</strong> CIRSOC 200-24 / 201-25 / 401 (AR) · Código Estructural E-21 / CTE DB-SE-C (ES) · ASTM / ACI 318 / IBC 1806.2 (US)
        </div>
        <div class="web-hero-pills">
          {quick_pills}
        </div>
      </section>

      <div class="callout callout-important">
        <div class="callout-title">Validación obligatoria en laboratorio y obra</div>
        <div class="callout-body">
          <p>HormigonIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.</p>
        </div>
      </div>

      {web_chapters}

      <section class="colophon-box">
        <h2>Colofón Técnico — HormigonIA (Edición 1.0)</h2>
        <p>
          Edición web sincronizada con los capítulos técnicos del curso (<strong>hormigonia.com</strong>). También disponible en versión PDF paginada mediante el botón superior <strong>Descargar PDF</strong>.
        </p>
      </section>
    </main>
  </div>

  <script>{web_js}</script>
</body>
</html>
"""


def compile_pdf(web_only: bool = False) -> int:
    PUBLIC_CURSO_DIR.mkdir(parents=True, exist_ok=True)
    if not web_only:
        print("[PDF] Construyendo HTML consolidado de los capítulos 00..06...")
        chapters_pdf, toc_pdf, _, n_chapters, n_unique_imgs = build_course_parts(embed_images=True)
        full_html, _, _ = build_html_document(chapters_pdf, toc_pdf)
    else:
        print("[WEB] Modo --web-only: regenerando únicamente public/curso/index.html y public/curso/assets/...")
        full_html = ""
        n_chapters = 0
        n_unique_imgs = 0

    chapters_web, toc_web, chapter_nav_items, _, n_web_imgs = build_course_parts(
        embed_images=False,
        web_assets_dir=PUBLIC_CURSO_ASSETS_DIR,
    )
    if web_only:
        n_chapters = len(chapter_nav_items)
        n_unique_imgs = n_web_imgs
    web_html = build_web_html_document(chapters_web, toc_web, chapter_nav_items, pdf_url=COURSE_PDF_URL)
    OUTPUT_WEB_HTML.write_text(web_html, encoding="utf-8")
    print(
        f"[PDF] Capítulos procesados: {n_chapters} | Activos embebidos PDF: {n_unique_imgs} | "
        f"Activos externos Web: {n_web_imgs} ({PUBLIC_CURSO_ASSETS_DIR})"
    )

    browser_exe = _find_browser_executable()
    console_errors: list[str] = []
    page_errors: list[str] = []

    with sync_playwright() as p:
        launch_kwargs: dict[str, Any] = {"headless": True}
        if browser_exe:
            launch_kwargs["executable_path"] = browser_exe
        browser = p.chromium.launch(**launch_kwargs)
        cover_bytes = b""
        full_bytes = b""
        if not web_only:
            page = browser.new_page(viewport={"width": 1200, "height": 1600})
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)

            page.set_content(full_html, wait_until="networkidle")
            page.wait_for_function("window.__renderStatus !== null", timeout=30000)
            status = page.evaluate("window.__renderStatus")

            print(
                f"[PDF] Render Chromium -> KaTeX: {status['katexTotal']} (errores={len(status['katexErrors'])}) | "
                f"Mermaid: {status['mermaidSvgs']}/{status['mermaidExpected']} (errores={len(status['mermaidErrors'])}) | "
                f"Imágenes: {status['imagesTotal']} (rotas={len(status['brokenImgs'])})"
            )

            if status["katexErrors"]:
                print("[ERROR] Fallos de KaTeX:", status["katexErrors"][:5], file=sys.stderr)
                browser.close()
                return 1
            if status["mermaidErrors"] or status["mermaidSvgs"] != status["mermaidExpected"]:
                print("[ERROR] Fallos de Mermaid:", status["mermaidErrors"], file=sys.stderr)
                browser.close()
                return 1
            if status["brokenImgs"]:
                print("[ERROR] Imágenes rotas:", status["brokenImgs"], file=sys.stderr)
                browser.close()
                return 1
            if page_errors or console_errors:
                print("[ERROR] Errores de página/consola:", page_errors, console_errors, file=sys.stderr)
                browser.close()
                return 1

            badge_path = ROOT_DIR / "public" / "hormigonia-badge.svg"
            badge_b64 = _svg_to_b64(badge_path)
            margins = {"top": "20mm", "bottom": "20mm", "left": "18mm", "right": "18mm"}
            header_tpl = (
                '<div style="width:100%;font-family:Segoe UI,Arial,sans-serif;font-size:7.3pt;'
                'color:#475569;padding:0 18mm;display:flex;justify-content:space-between;align-items:center;'
                'border-bottom:0.5pt solid #cbd5e1;padding-bottom:3px;">'
                '<span style="display:inline-flex;align-items:center;gap:6px;">'
                f'<img src="{badge_b64}" style="height:12px;width:auto;display:block;" alt="" />'
                '<span><strong style="color:#0f172a;">Hormigon<span style="color:#0284c7;">IA</span></strong> — Curso Técnico Integral</span>'
                '</span>'
                '<span>HORMIGÓN INTELIGENTE · Manual de Ingeniería y Laboratorio</span>'
                "</div>"
            )
            footer_tpl = (
                '<div style="width:100%;font-family:Segoe UI,Arial,sans-serif;font-size:7.5pt;'
                'color:#475569;padding:0 18mm;display:flex;justify-content:space-between;'
                'border-top:0.4pt solid #cbd5e1;padding-top:3px;">'
                '<span>hormigonia.com · Edición 1.0 (Diciembre 2026)</span>'
                '<span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span>'
                "</div>"
            )

            # Exportar portada sin encabezado/pie y el documento completo con numeración real (2..N)
            cover_bytes = page.pdf(
                format="A4",
                margin=margins,
                print_background=True,
                display_header_footer=False,
                page_ranges="1",
            )
            full_bytes = page.pdf(
                format="A4",
                margin=margins,
                print_background=True,
                display_header_footer=True,
                header_template=header_tpl,
                footer_template=footer_tpl,
            )

        # Verificar versión web (public/curso/index.html) en Chromium desktop y mobile 390px
        web_console_errs: list[str] = []
        web_page_errs: list[str] = []
        web_page = browser.new_page(viewport={"width": 1280, "height": 900})
        web_page.on("pageerror", lambda err: web_page_errs.append(str(err)))
        web_page.on("console", lambda msg: web_console_errs.append(msg.text) if msg.type == "error" else None)
        web_page.goto(OUTPUT_WEB_HTML.as_uri(), wait_until="networkidle")
        web_page.wait_for_function(
            "() => Boolean(window.__renderStatus && typeof window.__renderStatus.katexTotal === 'number')",
            timeout=30000,
        )
        # Forzar carga eager en todas las imágenes lazy para verificar que las 30/30 existen y decodifican sin error
        web_imgs_check = web_page.evaluate(
            """async () => {
              const imgs = Array.from(document.querySelectorAll('img'));
              imgs.forEach((im) => { im.loading = 'eager'; });
              await Promise.all(imgs.map((im) =>
                (im.complete && im.naturalWidth > 0)
                  ? Promise.resolve()
                  : new Promise((res) => {
                      im.addEventListener('load', res, { once: true });
                      im.addEventListener('error', res, { once: true });
                    })
              ));
              return {
                total: imgs.length,
                loaded: imgs.filter((im) => im.complete && im.naturalWidth > 0).length,
                broken: imgs.filter((im) => !im.complete || im.naturalWidth <= 0).map((im) => im.getAttribute('src')),
              };
            }"""
        )
        web_status = web_page.evaluate("window.__renderStatus")
        web_status["imagesTotal"] = web_imgs_check["total"]
        web_status["brokenImgs"] = web_imgs_check["broken"]
        web_page.set_viewport_size({"width": 390, "height": 844})
        web_page.wait_for_timeout(150)
        web_mobile_overflow = web_page.evaluate(
            "() => document.documentElement.scrollWidth > document.documentElement.clientWidth"
        )
        print(
            f"[WEB] Render Chromium -> KaTeX: {web_status['katexTotal']} (errores={len(web_status['katexErrors'])}) | "
            f"Mermaid: {web_status['mermaidSvgs']}/{web_status['mermaidExpected']} (errores={len(web_status['mermaidErrors'])}) | "
            f"Imágenes: {web_status['imagesTotal']} (rotas={len(web_status['brokenImgs'])}) | "
            f"MobileOverflow390: {web_mobile_overflow}"
        )
        if (
            web_status["katexErrors"]
            or web_status["mermaidErrors"]
            or web_status["mermaidSvgs"] != web_status["mermaidExpected"]
            or web_status["brokenImgs"]
            or web_page_errs
            or web_console_errs
            or web_mobile_overflow
        ):
            print(
                "[ERROR] Validación Web fallida:",
                {
                    "katexErrors": web_status["katexErrors"][:5],
                    "mermaidErrors": web_status["mermaidErrors"],
                    "brokenImgs": web_status["brokenImgs"],
                    "pageErrors": web_page_errs,
                    "consoleErrors": web_console_errs,
                    "mobileOverflow": web_mobile_overflow,
                },
                file=sys.stderr,
            )
            browser.close()
            return 1

        browser.close()

    if web_only:
        web_html_kb = OUTPUT_WEB_HTML.stat().st_size / 1024.0
        print(f"[WEB] OK (--web-only) -> {OUTPUT_WEB_HTML} ({web_html_kb:.1f} KB)")
        return 0

    r_cov = PdfReader(io.BytesIO(cover_bytes))
    r_full = PdfReader(io.BytesIO(full_bytes))
    total_pages = len(r_full.pages)
    if total_pages < 2:
        print("[ERROR] El PDF generado tiene menos de 2 páginas.", file=sys.stderr)
        return 1

    writer = PdfWriter()
    writer.append(r_cov, pages=(0, 1))
    writer.append(r_full, pages=(1, total_pages))
    writer.add_metadata(
        {
            "/Title": "HormigonIA - Curso Tecnico Integral",
            "/Author": "HormigonIA (hormigonia.com)",
            "/Subject": "Geotecnia, Aridos, Dosificacion, Produccion, Curado y Optimizacion de Carbono",
            "/Creator": "HormigonIA (hormigonia.com)",
        }
    )

    with open(OUTPUT_PDF, "wb") as f:
        writer.write(f)
    shutil.copy2(OUTPUT_PDF, OUTPUT_WEB_PDF)

    # Verificación final del archivo PDF escrito en disco
    final_reader = PdfReader(str(OUTPUT_PDF))
    cover_text = final_reader.pages[0].extract_text() or ""
    assert "Página 1 de" not in cover_text and "Manual de Ingeniería" not in cover_text, (
        "La portada no debe contener encabezado ni pie de página."
    )
    second_text = final_reader.pages[1].extract_text() or ""
    assert f"Página 2 de {total_pages}" in second_text, (
        f"Se esperaba pie 'Página 2 de {total_pages}' en página 2."
    )
    size_bytes = OUTPUT_PDF.stat().st_size
    size_mb = size_bytes / (1024.0 * 1024.0)
    web_html_kb = OUTPUT_WEB_HTML.stat().st_size / 1024.0
    print(f"[PDF] OK -> {OUTPUT_PDF}")
    print(f"[PDF] Páginas totales: {len(final_reader.pages)} | Tamaño: {size_mb:.2f} MB ({size_bytes:,} bytes)")
    print(f"[WEB] OK -> {OUTPUT_WEB_HTML} ({web_html_kb:.1f} KB)")
    print(f"[WEB] OK -> {OUTPUT_WEB_PDF} ({size_mb:.2f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(compile_pdf(web_only="--web-only" in sys.argv[1:]))
