"""
Suite de verificación E2E en modo solo lectura contra producción (https://hormigonia.com).

Verifica 5 bloques sin escribir en Supabase:
  1. Salud de red y consola en las 5 pestañas (Desktop 1440x900).
  2. Latencia y HTTP 200 OK en endpoints críticos de FastAPI.
  3. Mapa #curingMap (OpenStreetMap + Esri Satelital) y consulta climática en Pestaña 4.
  4. Flujo E2E Carbono (CPN -> CPC -> LC3), Pareto + Aplicar mezcla y reportes imprimibles.
  5. Auditoría responsive mobile (390x844) sin desborde horizontal en las 5 pestañas.

Uso:
  uv run --with-requirements requirements.txt --with playwright --with httpx python scripts/test_web_prod.py
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sys
import time
from typing import Any
from urllib.parse import urlparse

import httpx
from playwright.sync_api import sync_playwright

PROD_URL = os.environ.get("HORMIGONIA_TEST_URL", "https://hormigonia.com").rstrip("/")
INIT_READONLY_STUBS = """
window.__promptReturn = "Mezcla Verificacion Prod";
window.prompt = function(msg, defVal) { return window.__promptReturn || defVal || "Mezcla Prod"; };
window.__printCalled = false;
window.print = function() { window.__printCalled = true; };
"""
CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
DESKTOP_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
MOBILE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)

TABS = [
    ("geotecnia", "1. Suelos y Geotecnia"),
    ("laboratorio-aridos", "2. Laboratorio de Áridos"),
    ("laboratorio-hormigon", "3. Laboratorio de Hormigón"),
    ("produccion", "4. Producción y Curado"),
    ("optimizacion-ia", "5. Optimización y Carbono BETA"),
]

ROOT_DIR = Path(__file__).resolve().parent.parent
REPORT_PATH = ROOT_DIR / "docs" / "web_prod_report.md"


@dataclass
class BlockResult:
    number: int
    name: str
    passed: bool = False
    duration_ms: float = 0.0
    details: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def parse_first_float(text: str) -> float:
    m = re.search(r"(\d+(?:[.,]\d+)?)", text or "")
    if not m:
        raise ValueError(f"No se encontró número en '{text}'")
    return float(m.group(1).replace(",", "."))


def attach_supabase_readonly_guard(context: Any, write_attempts: list[str]) -> None:
    def _route_handler(route: Any) -> None:
        req = route.request
        if "supabase.co" in req.url and req.method.upper() in {"POST", "PUT", "PATCH", "DELETE"}:
            write_attempts.append(f"{req.method} {req.url}")
            route.abort()
            return
        route.continue_()

    context.route("**/*supabase.co/**", _route_handler)


def attach_network_listeners(page: Any, telemetry: dict[str, Any]) -> None:
    def _on_pageerror(err: Any) -> None:
        telemetry["pageerrors"].append(str(err))

    def _on_console(msg: Any) -> None:
        if msg.type == "error":
            telemetry["console_errors"].append(msg.text)

    def _on_request(req: Any) -> None:
        url = req.url
        if "localhost:8000" in url or "127.0.0.1:8000" in url:
            telemetry["localhost_calls"].append(f"{req.method} {url}")
        if "cartocdn.com" in url or "basemaps" in url:
            telemetry["carto_calls"].append(url)

    def _on_response(resp: Any) -> None:
        url = resp.url
        host = (urlparse(url).hostname or "").lower()
        if host in {"hormigonia.com", "www.hormigonia.com"} and resp.status >= 400:
            telemetry["own_http_errors"].append(f"HTTP {resp.status} {url}")
        if "tile.openstreetmap.org" in url and resp.status == 200:
            telemetry["osm_200"].append(url)
        if "server.arcgisonline.com" in url and "World_Imagery" in url and resp.status == 200:
            telemetry["esri_200"].append(url)

    page.on("pageerror", _on_pageerror)
    page.on("console", _on_console)
    page.on("request", _on_request)
    page.on("response", _on_response)


def launch_browser(p: Any) -> Any:
    kwargs: dict[str, Any] = {"headless": True}
    if os.path.isfile(CHROME_EXE):
        kwargs["executable_path"] = CHROME_EXE
    return p.chromium.launch(**kwargs)


def run_block_1_health_and_tabs(page: Any, telemetry: dict[str, Any]) -> BlockResult:
    res = BlockResult(number=1, name="Salud de Red y Consola en las 5 Pestañas (Desktop 1440×900)")
    t0 = time.perf_counter()
    try:
        nav_start = time.perf_counter()
        page.goto(f"{PROD_URL}/", wait_until="networkidle", timeout=35000)
        nav_ms = (time.perf_counter() - nav_start) * 1000.0
        page.wait_for_timeout(800)
        if page.locator("#welcomeOverlay.open").count() > 0:
            page.click("#btnWelcomeGuestContinue")
            page.wait_for_timeout(250)
        res.details.append(f"Carga inicial (`networkidle`): `{nav_ms:.1f} ms`")

        # Verificar que el orden real de los botones .nav-tab visibles coincida con TABS
        actual_tabs = page.evaluate(
            """() => Array.from(document.querySelectorAll('.app-nav .nav-tab'))
                .filter(b => b.id !== 'tabNavAdminSoporte' && window.getComputedStyle(b).display !== 'none')
                .map(b => [b.getAttribute('data-tab'), (b.textContent || '').replace(/\\s+/g, ' ').trim()])"""
        )
        expected_tabs = [[k, v] for k, v in TABS]
        if actual_tabs != expected_tabs:
            res.errors.append(f"Orden/etiquetas de pestañas incorrectos: esperado={expected_tabs}, actual={actual_tabs}")
        disclaimer_ok = page.evaluate(
            """() => {
                const f = document.getElementById('globalValidationDisclaimer');
                return Boolean(f && f.textContent && f.textContent.includes('pastones piloto'));
            }"""
        )
        if not disclaimer_ok:
            res.errors.append("Falta #globalValidationDisclaimer visible con aviso de validación obligatoria")

        tab_timings: list[str] = []
        for tab_key, tab_label in TABS:
            t_tab = time.perf_counter()
            page.locator(f'.nav-tab[data-tab="{tab_key}"]').click()
            page.wait_for_selector(f"#tab-{tab_key}", state="visible", timeout=10000)
            page.wait_for_timeout(300)
            dt_ms = (time.perf_counter() - t_tab) * 1000.0
            tab_timings.append(f"{tab_label}: `{dt_ms:.1f} ms`")
        res.details.append("Navegación por las 5 pestañas OK: " + " | ".join(tab_timings))

        if telemetry["pageerrors"]:
            res.errors.append(f"pageerror detectados: {telemetry['pageerrors']}")
        if telemetry["console_errors"]:
            res.errors.append(f"console.error detectados: {telemetry['console_errors']}")
        if telemetry["own_http_errors"]:
            res.errors.append(f"HTTP >= 400 en hormigonia.com: {telemetry['own_http_errors']}")
        if telemetry["localhost_calls"]:
            res.errors.append(f"Llamadas a localhost:8000 detectadas: {telemetry['localhost_calls']}")
        if telemetry["supabase_writes"]:
            res.errors.append(f"Intentos de escritura a Supabase: {telemetry['supabase_writes']}")

        res.passed = len(res.errors) == 0
    except Exception as exc:
        res.errors.append(f"Excepción en Bloque 1: {exc}")
        res.passed = False
    res.duration_ms = (time.perf_counter() - t0) * 1000.0
    return res


def run_block_2_api_latency() -> tuple[BlockResult, list[dict[str, Any]]]:
    res = BlockResult(number=2, name="Latencia y 200 OK en Endpoints Críticos")
    t0 = time.perf_counter()
    metrics: list[dict[str, Any]] = []

    dosificar_payload = {
        "norma": "CIRSOC_201",
        "sieveStandard": "IRAM",
        "sieveSizes": [37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15],
        "sandPassing": [100, 100, 100, 100, 100, 98, 85, 62, 38, 15, 3],
        "gravillaPassing": [100, 100, 95, 55, 20, 3, 0, 0, 0, 0, 0],
        "gravaPassing": [100, 95, 40, 8, 2, 0, 0, 0, 0, 0, 0],
        "numAggregates": 3,
        "designMethod": "bolomey",
        "concreteClass": "H30",
        "batchVolume": 1.0,
        "batch_volume_unit": "m3",
        "targetWC": 0.45,
    }
    carbono_payload = {
        "tipo_cemento": "CPC",
        "cemento_kg": 350.0,
        "agua_kg": 175.0,
        "agregado_grueso_kg": 1020.0,
        "agregado_fino_kg": 760.0,
        "resistencia_mpa": 30.0,
        "perfil_transporte": "medio",
    }

    checks = [
        ("GET", "/api/optimizacion/catalogos", None),
        ("POST", "/api/optimizacion/carbono", carbono_payload),
        ("POST", "/api/hormigon/dosificar", dosificar_payload),
    ]

    try:
        with httpx.Client(base_url=PROD_URL, timeout=25.0, headers={"User-Agent": DESKTOP_UA}) as client:
            for method, path, body_in in checks:
                call_times: list[float] = []
                last_body: dict[str, Any] | None = None
                last_status = 0
                for _attempt in range(2):
                    req_t0 = time.perf_counter()
                    if method == "GET":
                        resp = client.get(path)
                    else:
                        resp = client.post(path, json=body_in)
                    elapsed_ms = (time.perf_counter() - req_t0) * 1000.0
                    call_times.append(elapsed_ms)
                    last_status = resp.status_code
                    if resp.status_code != 200:
                        res.errors.append(f"{method} {path} devolvió HTTP {resp.status_code}")
                        continue
                    parsed = resp.json()
                    json.dumps(parsed, allow_nan=False)
                    last_body = parsed

                if last_status == 200 and last_body is not None:
                    if last_body.get("ok") is not True:
                        res.errors.append(f"{method} {path} devolvió ok={last_body.get('ok')}")
                    data = last_body.get("data") or {}
                    extra_info = ""
                    if path == "/api/optimizacion/catalogos":
                        has_keys = "cementosIram50000" in data and "benchmarksEpd" in data
                        if not has_keys:
                            res.errors.append("catalogos sin cementosIram50000 o benchmarksEpd")
                        extra_info = f"{len(data.get('cementosIram50000', []))} cementos, {len(data.get('benchmarksEpd', []))} clases EPD"
                    elif path == "/api/optimizacion/carbono":
                        gwp = data.get("gwp_kg_co2_m3")
                        if not isinstance(gwp, (int, float)) or gwp <= 0:
                            res.errors.append(f"gwp_kg_co2_m3 inválido: {gwp}")
                        extra_info = f"GWP={gwp} kg CO₂/m³ ({data.get('clase_epd')})"
                    elif path == "/api/hormigon/dosificar":
                        dens = data.get("theoreticalDensity")
                        if not isinstance(dens, (int, float)) or not (1800 <= dens <= 2700):
                            res.errors.append(f"theoreticalDensity fuera de rango: {dens}")
                        extra_info = f"Densidad teórica={dens} kg/m³, Cemento={data.get('cementBaseM3')} kg/m³"

                    metrics.append(
                        {
                            "endpoint": f"{method} {path}",
                            "status": last_status,
                            "cold_ms": call_times[0],
                            "warm_ms": call_times[1],
                            "note": extra_info,
                        }
                    )
                    res.details.append(
                        f"`{method} {path}` -> HTTP `{last_status}` (`1ª: {call_times[0]:.1f} ms` | `2ª: {call_times[1]:.1f} ms`) · {extra_info}"
                    )
        res.passed = len(res.errors) == 0 and len(metrics) == len(checks)
    except Exception as exc:
        res.errors.append(f"Excepción en Bloque 2: {exc}")
        res.passed = False

    res.duration_ms = (time.perf_counter() - t0) * 1000.0
    return res, metrics


def run_block_3_map_and_weather(page: Any, telemetry: dict[str, Any]) -> tuple[BlockResult, float | None]:
    res = BlockResult(number=3, name="Mapa #curingMap (OSM + Esri Satélite) y Clima en Pestaña 4")
    t0 = time.perf_counter()
    clima_latency_ms: float | None = None
    try:
        page.locator('.nav-tab[data-tab="produccion"]').click()
        page.wait_for_selector("#tab-produccion", state="visible", timeout=10000)
        page.wait_for_selector("#curingMap", state="visible", timeout=10000)

        # Esperar mosaicos OpenStreetMap cargados en el DOM
        page.wait_for_function(
            """() => Array.from(document.querySelectorAll('#curingMap img.leaflet-tile'))
                .some(img => img.src.includes('tile.openstreetmap.org') && img.complete && img.naturalWidth > 0)""",
            timeout=15000,
        )
        osm_loaded = page.evaluate(
            """() => Array.from(document.querySelectorAll('#curingMap img.leaflet-tile'))
                .filter(img => img.src.includes('tile.openstreetmap.org') && img.complete && img.naturalWidth > 0).length"""
        )
        res.details.append(
            f"Mosaicos OpenStreetMap cargados: `{osm_loaded}` tiles visibles (`respuestas HTTP 200: {len(telemetry['osm_200'])}`)"
        )

        # Cambiar capa a Satelital Esri
        layers_ctrl = page.locator("#curingMap .leaflet-control-layers")
        layers_ctrl.hover()
        page.wait_for_timeout(200)
        sat_label = page.locator('#curingMap .leaflet-control-layers-base label:has-text("Satelital")')
        if not sat_label.is_visible():
            toggle = page.locator("#curingMap .leaflet-control-layers-toggle")
            if toggle.is_visible():
                toggle.click()
                page.wait_for_timeout(200)
        sat_label.click()

        page.wait_for_function(
            """() => Array.from(document.querySelectorAll('#curingMap img.leaflet-tile'))
                .some(img => img.src.includes('arcgisonline.com') && img.complete && img.naturalWidth > 0)""",
            timeout=15000,
        )
        esri_loaded = page.evaluate(
            """() => Array.from(document.querySelectorAll('#curingMap img.leaflet-tile'))
                .filter(img => img.src.includes('arcgisonline.com') && img.complete && img.naturalWidth > 0).length"""
        )
        res.details.append(
            f"Cambio a capa Esri Satélite OK: `{esri_loaded}` tiles visibles (`respuestas HTTP 200: {len(telemetry['esri_200'])}`)"
        )

        # Consulta climática /api/produccion/clima
        clima_start = time.perf_counter()
        with page.expect_response(
            lambda r: "/api/produccion/clima" in r.url and r.request.method == "POST",
            timeout=20000,
        ) as resp_info:
            page.locator("#btnGetGpsWeatherManual").click()
        clima_resp = resp_info.value
        clima_latency_ms = (time.perf_counter() - clima_start) * 1000.0
        if clima_resp.status != 200:
            res.errors.append(f"POST /api/produccion/clima devolvió HTTP {clima_resp.status}")

        page.wait_for_function(
            """() => {
                const el = document.getElementById('curingWeatherInfo');
                return el && el.innerText.includes('Clima:') && el.innerText.includes('Pronóstico de Curado');
            }""",
            timeout=12000,
        )
        res.details.append(f"Consulta climática `/api/produccion/clima` -> HTTP `{clima_resp.status}` en `{clima_latency_ms:.1f} ms`")

        if telemetry["carto_calls"]:
            res.errors.append(f"Se detectaron referencias residuales a CARTO: {telemetry['carto_calls']}")

        res.passed = len(res.errors) == 0
    except Exception as exc:
        res.errors.append(f"Excepción en Bloque 3: {exc}")
        res.passed = False

    res.duration_ms = (time.perf_counter() - t0) * 1000.0
    return res, clima_latency_ms


def run_block_4_e2e_carbon_pareto_print(page: Any) -> tuple[BlockResult, dict[str, float]]:
    res = BlockResult(number=4, name="Flujo E2E Carbono (CPN→CPC→LC3), Pareto y Reportes Imprimibles")
    t0 = time.perf_counter()
    latencies: dict[str, float] = {}
    try:
        page.locator('.nav-tab[data-tab="laboratorio-hormigon"]').click()
        page.wait_for_selector("#tab-laboratorio-hormigon", state="visible", timeout=10000)

        # CPN -> CPC -> LC3
        t_c = time.perf_counter()
        with page.expect_response(lambda r: "/api/optimizacion/carbono" in r.url and r.status == 200, timeout=15000):
            page.select_option("#selectIramCementCarbon", "CPN")
        latencies["carbono_cpn_ms"] = (time.perf_counter() - t_c) * 1000.0
        page.wait_for_timeout(200)
        gwp_cpn = parse_first_float(page.inner_text("#carbonLiveGwpVal"))

        t_c = time.perf_counter()
        with page.expect_response(lambda r: "/api/optimizacion/carbono" in r.url and r.status == 200, timeout=15000):
            page.select_option("#selectIramCementCarbon", "CPC")
        latencies["carbono_cpc_ms"] = (time.perf_counter() - t_c) * 1000.0
        page.wait_for_timeout(200)
        gwp_cpc = parse_first_float(page.inner_text("#carbonLiveGwpVal"))

        t_c = time.perf_counter()
        with page.expect_response(lambda r: "/api/optimizacion/carbono" in r.url and r.status == 200, timeout=15000):
            page.select_option("#selectCementCategory", "LC3")
        latencies["carbono_lc3_ms"] = (time.perf_counter() - t_c) * 1000.0
        page.wait_for_timeout(200)
        gwp_lc3 = parse_first_float(page.inner_text("#carbonLiveGwpVal"))
        iram_sel = page.input_value("#selectIramCementCarbon")

        if not (gwp_lc3 < gwp_cpc < gwp_cpn) or iram_sel != "LC3":
            res.errors.append(
                f"Progresión GWP inválida: CPN={gwp_cpn}, CPC={gwp_cpc}, LC3={gwp_lc3}, iram_sel={iram_sel}"
            )
        res.details.append(
            f"Tarjeta GWP viva: `CPN={gwp_cpn}` → `CPC={gwp_cpc}` → `LC3={gwp_lc3}` kg CO₂/m³"
        )

        # Ir a Pestaña 5 y verificar Predictor + Reporte Tab 5
        t_p = time.perf_counter()
        with page.expect_response(lambda r: "/api/optimizacion/predecir" in r.url and r.status == 200, timeout=15000):
            page.click("#btnGoToOptimizacionTab")
        latencies["predecir_ms"] = (time.perf_counter() - t_p) * 1000.0
        page.wait_for_timeout(250)
        badge_txt = page.inner_text("#optMlWarningBadge")
        if "Solo referencial" not in badge_txt:
            res.errors.append(f"Badge LC3 inesperado en Pestaña 5: '{badge_txt}'")

        page.evaluate("() => { window.__printCalled = false; }")
        page.click("#btnPrintOptimizacionReport")
        page.wait_for_timeout(600)
        rep5 = page.evaluate(
            """() => {
                const mem = document.getElementById("printCalcMemory");
                return {
                    printed: Boolean(window.__printCalled),
                    text: mem ? mem.innerText : ""
                };
            }"""
        )
        if not rep5["printed"] or "35.755 EPD" not in rep5["text"] or "NaN" in rep5["text"]:
            res.errors.append("Fallo en reporte imprimible de Pestaña 5")
        res.details.append(
            f"Predictor `/api/optimizacion/predecir` (`{latencies['predecir_ms']:.1f} ms`) + Reporte Pestaña 5 OK (`window.print` invocado, `35.755 EPD`, sin `NaN`)"
        )

        # Pareto + Aplicar mezcla elegida
        page.select_option("#optSelectCementCat", "CPC40")
        page.select_option("#optSelectIramCement", "CPC")
        page.click("#subtabOptBtnPareto")
        page.wait_for_timeout(150)

        t_par = time.perf_counter()
        with page.expect_response(lambda r: "/api/optimizacion/pareto" in r.url and r.status == 200, timeout=20000):
            page.click("#btnOptPareto")
        latencies["pareto_ms"] = (time.perf_counter() - t_par) * 1000.0
        page.wait_for_timeout(250)
        pareto_rows = page.locator("#optParetoTableBody tr").count()
        if pareto_rows < 2:
            res.errors.append(f"Se esperaban >= 2 filas Pareto, hubo {pareto_rows}")

        t_app = time.perf_counter()
        page.locator('#optParetoTableBody tr button:has-text("Validar y habilitar")').first.click()
        page.wait_for_timeout(150)
        page.click("#btnOptGoToTab3FromValidated")
        page.wait_for_timeout(150)
        with page.expect_response(lambda r: "/api/hormigon/dosificar" in r.url and r.status == 200, timeout=20000):
            with page.expect_response(lambda r: "/api/optimizacion/carbono" in r.url and r.status == 200, timeout=20000):
                page.click("#btnApplyValidatedOptMixTab3")
        latencies["aplicar_mezcla_ms"] = (time.perf_counter() - t_app) * 1000.0
        page.wait_for_timeout(300)

        if not page.is_visible("#tab-laboratorio-hormigon"):
            res.errors.append("No regresó a #tab-laboratorio-hormigon tras aplicar mezcla Pareto")
        applied_gwp = parse_first_float(page.inner_text("#carbonLiveGwpVal"))
        res.details.append(
            f"Pareto `/api/optimizacion/pareto` (`{latencies['pareto_ms']:.1f} ms`, `{pareto_rows}` filas) + Aplicar mezcla (`{latencies['aplicar_mezcla_ms']:.1f} ms`, GWP=`{applied_gwp}`)"
        )

        # Memoria de Cálculo de Hormigón (sin login)
        page.evaluate("() => { window.__printCalled = false; }")
        page.click("#btnExportPDF")
        page.wait_for_timeout(500)
        mem2 = page.evaluate(
            """() => {
                const mem = document.getElementById("printCalcMemory");
                return {
                    printed: Boolean(window.__printCalled),
                    text: mem ? mem.innerText : ""
                };
            }"""
        )
        if (
            not mem2["printed"]
            or "6. Huella de Carbono" not in mem2["text"]
            or "35.755 EPD" not in mem2["text"]
            or "NaN" in mem2["text"]
        ):
            res.errors.append("Fallo en Memoria de Hormigón (#btnExportPDF)")
        else:
            res.details.append("Memoria de Cálculo de Hormigón (#btnExportPDF) generada sin login y sin `NaN`")

        res.passed = len(res.errors) == 0
    except Exception as exc:
        res.errors.append(f"Excepción en Bloque 4: {exc}")
        res.passed = False

    res.duration_ms = (time.perf_counter() - t0) * 1000.0
    return res, latencies


def run_block_5_mobile_audit(page: Any, telemetry: dict[str, Any]) -> BlockResult:
    res = BlockResult(number=5, name="Auditoría Responsive Mobile (390×844) sin Desborde Horizontal")
    t0 = time.perf_counter()
    try:
        page.goto(f"{PROD_URL}/", wait_until="networkidle", timeout=35000)
        page.wait_for_timeout(450)

        overflows: list[str] = []
        tab_metrics: list[str] = []
        for tab_key, tab_label in TABS:
            page.locator(f'.nav-tab[data-tab="{tab_key}"]').click()
            page.wait_for_selector(f"#tab-{tab_key}", state="visible", timeout=10000)
            page.wait_for_timeout(350)
            info = page.evaluate(
                """() => {
                    const cw = document.documentElement.clientWidth;
                    const sw = document.documentElement.scrollWidth;
                    const culprits = [];
                    if (sw > cw + 1) {
                        for (const el of document.querySelectorAll('body *')) {
                            const rect = el.getBoundingClientRect();
                            if (rect.width > 0 && rect.height > 0 && rect.right > cw + 1.5) {
                                const style = window.getComputedStyle(el);
                                // Ignorar hijos contenidos dentro de un scroll container horizontal válido
                                const tag = el.tagName.toLowerCase();
                                const id = el.id ? '#' + el.id : '';
                                const cls = (typeof el.className === 'string' && el.className.trim())
                                    ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.')
                                    : '';
                                if (culprits.length < 6) {
                                    culprits.push(`${tag}${id}${cls} (right=${Math.round(rect.right)}, overflowX=${style.overflowX})`);
                                }
                            }
                        }
                    }
                    return { cw, sw, culprits };
                }"""
            )
            tab_metrics.append(f"{tab_label}: `scrollWidth={info['sw']}/{info['cw']}px`")
            if info["sw"] > info["cw"] + 1:
                overflows.append(
                    f"{tab_label} desborda (`scrollWidth={info['sw']} > clientWidth={info['cw']}`): {', '.join(info['culprits'])}"
                )

            if tab_key == "optimizacion-ia":
                for sub_btn, sub_name in (
                    ("#subtabOptBtnPareto", "Pareto"),
                    ("#subtabOptBtnCalibrate", "Calibración OLS"),
                ):
                    page.locator(sub_btn).click()
                    page.wait_for_timeout(250)
                    sub_info = page.evaluate(
                        "() => ({ cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth })"
                    )
                    tab_metrics.append(f"Tab 5 ({sub_name}): `scrollWidth={sub_info['sw']}/{sub_info['cw']}px`")
                    if sub_info["sw"] > sub_info["cw"] + 1:
                        overflows.append(
                            f"Tab 5 ({sub_name}) desborda (`scrollWidth={sub_info['sw']} > clientWidth={sub_info['cw']}`)"
                        )

        res.details.append("Mediciones viewport `390×844`: " + " | ".join(tab_metrics))
        if overflows:
            res.errors.extend(overflows)
        if telemetry["pageerrors"]:
            res.errors.append(f"pageerror en mobile: {telemetry['pageerrors']}")
        if telemetry["console_errors"]:
            res.errors.append(f"console.error en mobile: {telemetry['console_errors']}")
        if telemetry["supabase_writes"]:
            res.errors.append(f"Escrituras a Supabase en mobile: {telemetry['supabase_writes']}")

        res.passed = len(res.errors) == 0
    except Exception as exc:
        res.errors.append(f"Excepción en Bloque 5: {exc}")
        res.passed = False

    res.duration_ms = (time.perf_counter() - t0) * 1000.0
    return res


def render_report(
    blocks: list[BlockResult],
    api_metrics: list[dict[str, Any]],
    clima_ms: float | None,
    flow_latencies: dict[str, float],
    telemetry_desktop: dict[str, Any],
    telemetry_mobile: dict[str, Any],
) -> str:
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    overall_pass = all(b.passed for b in blocks)
    lines = [
        "# Reporte de Verificación Web en Producción (`https://hormigonia.com`)",
        "",
        f"- **Fecha de ejecución:** `{now_str}`",
        f"- **Estado global:** `{'PASS' if overall_pass else 'FAIL'}` ({sum(1 for b in blocks if b.passed)}/{len(blocks)} bloques en verde)",
        "- **Modo:** Solo lectura (guarda activa bloqueando `POST/PUT/PATCH/DELETE` hacia `*.supabase.co`)",
        f"- **Escrituras intentadas en Supabase:** `{len(telemetry_desktop['supabase_writes']) + len(telemetry_mobile['supabase_writes'])}`",
        f"- **Llamadas residuales a `localhost:8000`:** `{len(telemetry_desktop['localhost_calls']) + len(telemetry_mobile['localhost_calls'])}`",
        "",
        "## 1. Resumen por Bloque",
        "",
        "| # | Bloque | Estado | Duración |",
        "| :-: | :--- | :-: | ---: |",
    ]
    for b in blocks:
        lines.append(f"| {b.number} | {b.name} | **{'PASS' if b.passed else 'FAIL'}** | `{b.duration_ms:.0f} ms` |")

    lines.extend([
        "",
        "## 2. Latencia de Endpoints Críticos (Producción Vercel)",
        "",
        "| Endpoint | HTTP | 1ª Llamada | 2ª Llamada (warm) | Validación |",
        "| :--- | :-: | ---: | ---: | :--- |",
    ])
    for m in api_metrics:
        lines.append(
            f"| `{m['endpoint']}` | `{m['status']}` | `{m['cold_ms']:.1f} ms` | `{m['warm_ms']:.1f} ms` | {m['note']} |"
        )
    if clima_ms is not None:
        lines.append(f"| `POST /api/produccion/clima` (UI Pestaña 4) | `200` | `{clima_ms:.1f} ms` | — | Clima + Pronóstico de curado renderizado |")
    if "pareto_ms" in flow_latencies:
        lines.append(f"| `POST /api/optimizacion/pareto` (UI Pestaña 5) | `200` | `{flow_latencies['pareto_ms']:.1f} ms` | — | Frente Pareto + TOPSIS aplicado |")

    lines.extend(["", "## 3. Detalle Técnico y Hallazgos por Bloque", ""])
    for b in blocks:
        lines.append(f"### Bloque {b.number}: {b.name} — `{'PASS' if b.passed else 'FAIL'}`")
        for d in b.details:
            lines.append(f"- {d}")
        if b.errors:
            lines.append("- **Errores detectados:**")
            for e in b.errors:
                lines.append(f"  - `{e}`")
        lines.append("")

    return "\n".join(lines).rstrip() + "\n"


def main() -> int:
    telemetry_desktop: dict[str, Any] = {
        "pageerrors": [],
        "console_errors": [],
        "localhost_calls": [],
        "own_http_errors": [],
        "carto_calls": [],
        "osm_200": [],
        "esri_200": [],
        "supabase_writes": [],
    }
    telemetry_mobile: dict[str, Any] = {
        "pageerrors": [],
        "console_errors": [],
        "localhost_calls": [],
        "own_http_errors": [],
        "carto_calls": [],
        "osm_200": [],
        "esri_200": [],
        "supabase_writes": [],
    }

    blocks: list[BlockResult] = []
    api_metrics: list[dict[str, Any]] = []
    clima_ms: float | None = None
    flow_latencies: dict[str, float] = {}

    with sync_playwright() as p:
        browser = launch_browser(p)
        try:
            # Contexto Desktop (1440x900)
            ctx_desktop = browser.new_context(
                viewport={"width": 1440, "height": 900},
                user_agent=DESKTOP_UA,
            )
            ctx_desktop.add_init_script(INIT_READONLY_STUBS)
            attach_supabase_readonly_guard(ctx_desktop, telemetry_desktop["supabase_writes"])
            page_desktop = ctx_desktop.new_page()
            attach_network_listeners(page_desktop, telemetry_desktop)

            b1 = run_block_1_health_and_tabs(page_desktop, telemetry_desktop)
            blocks.append(b1)

            b2, api_metrics = run_block_2_api_latency()
            blocks.append(b2)

            b3, clima_ms = run_block_3_map_and_weather(page_desktop, telemetry_desktop)
            blocks.append(b3)

            b4, flow_latencies = run_block_4_e2e_carbon_pareto_print(page_desktop)
            # Verificar que durante B3 y B4 tampoco se acumularon errores globales en desktop
            if b4.passed:
                if telemetry_desktop["pageerrors"]:
                    b4.errors.append(f"pageerror acumulados: {telemetry_desktop['pageerrors']}")
                if telemetry_desktop["console_errors"]:
                    b4.errors.append(f"console.error acumulados: {telemetry_desktop['console_errors']}")
                if telemetry_desktop["own_http_errors"]:
                    b4.errors.append(f"HTTP >= 400 propios acumulados: {telemetry_desktop['own_http_errors']}")
                if telemetry_desktop["localhost_calls"]:
                    b4.errors.append(f"Llamadas a localhost:8000: {telemetry_desktop['localhost_calls']}")
                if telemetry_desktop["supabase_writes"]:
                    b4.errors.append(f"Escrituras a Supabase: {telemetry_desktop['supabase_writes']}")
                b4.passed = len(b4.errors) == 0
            blocks.append(b4)
            ctx_desktop.close()

            # Contexto Mobile (390x844)
            ctx_mobile = browser.new_context(
                viewport={"width": 390, "height": 844},
                is_mobile=True,
                has_touch=True,
                user_agent=MOBILE_UA,
            )
            ctx_mobile.add_init_script(INIT_READONLY_STUBS)
            attach_supabase_readonly_guard(ctx_mobile, telemetry_mobile["supabase_writes"])
            page_mobile = ctx_mobile.new_page()
            attach_network_listeners(page_mobile, telemetry_mobile)

            b5 = run_block_5_mobile_audit(page_mobile, telemetry_mobile)
            blocks.append(b5)
            ctx_mobile.close()
        finally:
            browser.close()

    report_text = render_report(blocks, api_metrics, clima_ms, flow_latencies, telemetry_desktop, telemetry_mobile)
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(report_text, encoding="utf-8")

    for b in blocks:
        status_str = "PASS" if b.passed else "FAIL"
        print(f"[WEB_PROD] Bloque {b.number} ({b.name}): {status_str} ({b.duration_ms:.0f} ms)")
        for err in b.errors:
            print(f"  ERROR: {err}")
    print(f"[WEB_PROD] Reporte guardado en: {REPORT_PATH}")

    return 0 if all(b.passed for b in blocks) else 1


if __name__ == "__main__":
    raise SystemExit(main())
