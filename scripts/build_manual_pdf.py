"""
Compilador editorial a PDF del Libro-Curso Técnico de HormigónIA.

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
import sys
from typing import Any

import markdown
from PIL import Image
from playwright.sync_api import sync_playwright
from pypdf import PdfReader, PdfWriter

ROOT_DIR = Path(__file__).resolve().parent.parent
CURSO_DIR = ROOT_DIR / "docs" / "curso"
OUTPUT_PDF = CURSO_DIR / "HormigonIA_Curso_Tecnico.pdf"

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
) -> tuple[str, list[dict[str, str]]]:
    """Asigna IDs a H1/H2, resuelve imágenes Base64, limpia enlaces y etiqueta tablas."""
    # 1. Reemplazar imágenes de párrafo completo por <figure> y cachear Base64
    img_counter = 0

    def embed_img(alt_text: str, src: str) -> str:
        nonlocal img_counter
        img_counter += 1
        if src not in image_cache:
            asset_path = (CURSO_DIR / src).resolve()
            if not asset_path.exists():
                raise FileNotFoundError(f"Imagen faltante referenciada en {chap_slug}: {asset_path}")
            if asset_path.suffix.lower() == ".svg":
                image_cache[src] = _svg_to_b64(asset_path)
            else:
                image_cache[src] = _flatten_png_to_b64(asset_path)
        data_uri = image_cache[src]
        safe_alt = html.escape(alt_text, quote=True)
        return f'<img class="book-img" src="{data_uri}" alt="{safe_alt}" />'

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
            # Mostrar ruta relativa limpia dentro del repositorio sin exponer ruta de usuario local
            if "hormigon-mix-calc/" in href:
                rel = href.split("hormigon-mix-calc/", 1)[1]
            else:
                rel = Path(href).name
            return f'<span class="repo-ref">{label} <code class="repo-path">({html.escape(rel)})</code></span>'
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


def build_html_document() -> tuple[str, int, int]:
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
        final_html, toc_entries = _postprocess_html(restored_html, chap_slug, image_cache)
        all_toc.extend(toc_entries)
        chapters_html.append(f'<section class="chapter-section chapter-start" id="wrap-{chap_slug}">\n{final_html}\n</section>')

    toc_html = _build_toc_html(all_toc)
    chapters_joined = "\n".join(chapters_html)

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
    .cover-kicker {
      font-size: 8.6pt;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #334155;
      margin-bottom: 7mm;
    }
    .cover-title {
      font-size: 25.5pt;
      line-height: 1.15;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 4.5mm 0;
      letter-spacing: -0.02em;
    }
    .cover-subtitle {
      font-size: 12.8pt;
      line-height: 1.38;
      font-weight: 500;
      color: #334155;
      margin: 0 0 7mm 0;
      max-width: 155mm;
    }
    .cover-rule {
      width: 48mm;
      height: 1.8pt;
      background: #1e3a8a;
      margin-bottom: 7mm;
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
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .mermaid svg {
      max-width: 100%;
      height: auto;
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
  <title>HormigónIA — Curso Técnico Integral</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <script src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js"></script>
  <style>{css}</style>
</head>
<body>
  <section class="cover-page">
    <div>
      <div class="cover-kicker">Manual Técnico y Curso Aplicado de Ingeniería Civil</div>
      <h1 class="cover-title">HormigónIA — Curso Técnico Integral</h1>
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
            CIRSOC 201 / IRAM · Código Estructural E-21 / UNE-EN / CTE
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
          <li><strong>Capítulo 0:</strong> Arquitectura de la plataforma, flujo físico y trazabilidad entre módulos.</li>
          <li><strong>Capítulo 1 — 1. Suelos y Geotecnia:</strong> Clasificación CTE, modelo trifásico, Atterberg, granulometría, SPT y Proctor/ZAV.</li>
          <li><strong>Capítulo 2 — 2. Laboratorio de Áridos:</strong> Lotes individuales, oquedad, esponjamiento, absorción, durabilidad y Fuller (2–4 áridos).</li>
          <li><strong>Capítulo 3 — 3. Laboratorio de Hormigón:</strong> Volúmenes absolutos, Abrams, D<sub>máx</sub>, 6 métodos granulares, corrección higrométrica y GWP vivo.</li>
          <li><strong>Capítulo 4 — 4. Producción y Curado:</strong> Pastón piloto, gravimetría IRAM 1562, reología, clima/Menzel, recepción y probetas.</li>
          <li><strong>Capítulo 5 — 5. Optimización y Carbono (BETA):</strong> Benchmark 35.755 EPD, Predictor Dual (Abrams vs. Yeh), Pareto + TOPSIS y calibración OLS/Ridge.</li>
          <li><strong>Capítulo 6:</strong> Cotas físicas HTTP 422, comparativa normativa, trazabilidad H-30/Q2, glosario A–Z y referencias.</li>
        </ol>
      </div>
    </div>

    <div class="cover-disclaimer">
      <strong>Aviso obligatorio de validación técnica en laboratorio y obra</strong>
      HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados,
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
    <h2>Colofón Técnico — HormigónIA (Edición 1.0)</h2>
    <p>
      Este volumen corresponde a la <strong>Edición 1.0 — Diciembre 2026</strong> del
      <em>Libro-Curso Técnico Integral de HormigónIA</em> (<strong>hormigonia.com</strong>), compilado
      directamente desde la documentación técnica verificada contra los motores de cálculo en servidor.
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
    return full_html, len(chapter_files), len(image_cache)


def compile_pdf() -> int:
    print("[PDF] Construyendo HTML consolidado de los capítulos 00..06...")
    full_html, n_chapters, n_unique_imgs = build_html_document()
    print(f"[PDF] Capítulos procesados: {n_chapters} | Activos visuales embebidos: {n_unique_imgs}")

    browser_exe = _find_browser_executable()
    console_errors: list[str] = []
    page_errors: list[str] = []

    with sync_playwright() as p:
        launch_kwargs: dict[str, Any] = {"headless": True}
        if browser_exe:
            launch_kwargs["executable_path"] = browser_exe
        browser = p.chromium.launch(**launch_kwargs)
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

        margins = {"top": "20mm", "bottom": "20mm", "left": "18mm", "right": "18mm"}
        header_tpl = (
            '<div style="width:100%;font-family:Segoe UI,Arial,sans-serif;font-size:7.5pt;'
            'color:#475569;padding:0 18mm;display:flex;justify-content:space-between;'
            'border-bottom:0.4pt solid #cbd5e1;padding-bottom:3px;">'
            '<span><strong>HormigónIA</strong> — Curso Técnico Integral</span>'
            '<span>Manual de Ingeniería y Laboratorio</span>'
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
        browser.close()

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
            "/Creator": "scripts/build_manual_pdf.py (Playwright Chromium + KaTeX + Mermaid)",
        }
    )

    with open(OUTPUT_PDF, "wb") as f:
        writer.write(f)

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
    print(f"[PDF] OK -> {OUTPUT_PDF}")
    print(f"[PDF] Páginas totales: {len(final_reader.pages)} | Tamaño: {size_mb:.2f} MB ({size_bytes:,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(compile_pdf())
