/**
 * Gestor Central de Impresión Editorial A4 para HormigónIA.
 * - Soporta impresión directa de la pestaña activa (Ctrl+P / window.print() / emulate_media)
 *   con encabezado formal unificado ("HormigonIA — Hormigón Inteligente · hormigonia.com").
 * - Soporta impresión de reportes dedicados (#printCalcMemory) vía clase body.printing-dedicated-report.
 * - Convierte gráficos Chart.js vivos en snapshots PNG de alto contraste editorial (#ffffff bg,
 *   ejes y leyendas #111827, grilla #cbd5e1), funcionando tanto en modo oscuro como en modo claro.
 *
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML. Solo DOM seguro.
 */

export const PRINT_BRAND_TITLE = "HormigonIA — Hormigón Inteligente";
export const PRINT_BRAND_DOMAIN = "hormigonia.com";

const SVG_NS = "http://www.w3.org/2000/svg";
export const OFFICIAL_ISOTIPO_WHITE_D =
  "M59.0 160.0C58.5 162.5 61.0 164.6 62.9 165.9C64.7 166.7 66.6 167.3 68.5 167.8C91.8 170.5 117.9 175.8 132.7 196.4C135.3 199.4 137.5 202.8 139.6 206.2C138.1 207.9 136.2 209.2 134.6 210.7C132.6 210.0 130.8 208.1 128.8 207.1C100.7 187.3 64.0 194.5 34.4 205.9C33.5 206.4 32.3 206.8 32.0 207.9C32.5 210.4 35.4 211.2 37.6 211.7C39.3 211.7 41.0 211.9 42.6 211.5C70.3 201.7 104.6 195.7 129.2 216.7C122.6 224.7 117.1 233.9 113.9 243.8C109.1 258.3 107.3 275.0 113.6 289.3C114.5 290.8 115.6 292.1 117.2 292.9C119.3 293.7 121.6 293.2 123.5 292.1C151.8 271.4 213.1 263.9 200.4 215.4C198.3 210.1 194.8 205.3 190.3 201.7C185.0 197.7 178.5 195.5 171.9 195.1C162.7 194.7 153.7 197.7 145.7 202.0C144.0 199.8 142.7 197.2 140.9 194.9C123.4 168.3 89.9 161.6 60.7 159.1C60.1 159.3 59.4 159.4 59.0 160.0Z M121.2 280.9C116.3 260.3 124.0 238.1 137.8 222.4C142.2 224.0 145.3 229.3 149.7 229.9C151.9 224.8 145.3 220.7 142.8 217.1C148.4 212.0 155.2 208.0 162.6 206.2C168.2 204.9 174.3 205.0 179.7 207.3C183.8 209.2 187.2 212.3 189.5 216.2C191.0 219.1 192.0 222.3 192.2 225.5C192.4 229.6 191.5 233.4 190.1 237.1C178.0 264.6 144.0 263.2 123.2 279.9C122.5 280.1 121.9 281.3 121.2 280.9Z M278.4 179.4C280.8 181.8 283.7 184.3 286.5 186.4C289.5 182.9 292.0 178.5 295.5 175.3C331.9 139.4 397.4 161.8 416.1 206.0C410.8 213.6 403.0 219.3 395.3 224.2C390.9 220.6 387.4 215.5 383.2 211.4C380.4 208.3 377.4 205.3 374.2 202.5C371.9 200.5 369.4 198.5 366.7 196.9C364.4 195.3 361.6 194.2 358.8 193.4C337.4 189.8 324.4 212.7 308.8 223.3C310.4 226.7 311.5 230.6 313.3 233.8C327.1 226.0 336.3 210.8 351.2 204.8C352.8 204.5 354.5 204.6 356.1 204.8C358.4 205.5 360.6 206.5 362.6 207.9C364.4 209.2 366.1 210.6 367.7 212.2C370.1 214.3 372.3 216.8 374.7 219.0C377.9 222.7 381.8 226.1 384.3 230.1C366.4 239.1 346.3 241.6 326.5 241.4C326.3 241.6 326.6 241.9 326.8 242.0C347.9 248.5 371.2 245.8 391.5 237.6C413.3 262.6 445.8 283.5 480.0 276.6C480.1 276.3 479.9 275.9 479.5 275.8C448.9 273.8 421.2 255.9 401.9 232.2C411.3 225.5 421.8 218.2 427.3 207.5C427.5 206.5 427.0 205.6 426.8 204.6C407.2 152.9 333.0 126.1 290.1 165.3C285.5 169.3 281.5 174.1 278.4 179.4Z";
export const OFFICIAL_ISOTIPO_CYAN_D =
  "M104.7 321.4C104.7 321.6 104.9 321.8 105.1 321.8C129.0 324.3 146.1 303.2 154.3 283.6C150.1 284.5 145.7 286.3 141.8 288.4C133.6 303.2 121.5 316.9 104.7 321.4Z M210.7 226.5C221.9 231.3 236.2 238.0 239.1 250.9C236.5 253.4 232.6 253.1 229.3 254.1C221.8 255.5 213.6 256.5 207.3 261.6C205.2 263.5 203.3 265.7 201.9 268.2C189.0 297.8 190.4 333.8 166.1 358.2C164.2 360.6 161.1 362.6 159.6 365.1C163.2 364.7 166.6 362.0 169.9 360.2C199.5 341.0 200.2 303.4 211.9 273.9C213.7 270.6 216.9 268.5 220.5 267.6C224.4 266.7 228.3 266.1 232.2 265.2C235.2 264.8 238.2 264.1 241.1 263.1C243.8 262.1 246.4 260.6 248.4 258.4C249.8 256.7 250.5 254.6 250.8 252.5C249.1 234.0 227.0 224.3 210.7 226.5Z M195.4 195.7C197.8 198.4 200.6 201.1 203.2 203.8C206.5 200.9 209.5 197.5 213.2 195.0C217.0 192.1 221.4 189.7 226.0 188.2C229.2 187.0 232.5 186.3 235.9 186.0C263.8 182.2 283.9 208.4 292.1 232.2C280.0 240.0 263.9 232.9 257.0 221.3C256.5 237.8 275.2 250.2 290.4 244.7C292.4 244.7 294.2 243.5 296.1 243.3C307.4 272.7 313.6 310.2 345.2 325.5C349.3 327.5 354.0 329.5 358.4 329.8C356.6 327.5 353.0 326.2 350.7 324.1C345.1 320.0 340.1 315.1 335.8 309.8C308.5 272.1 312.1 218.3 275.0 186.5C271.2 183.5 266.9 180.9 262.5 178.8C256.4 176.1 249.9 174.8 243.3 174.3C235.3 174.1 227.5 175.3 220.0 178.1C210.6 182.0 202.0 188.0 195.4 195.7Z";

function svgEl(tag, attrs = {}, text = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  if (text !== null) node.textContent = String(text);
  return node;
}

export function createPrintLogoSvg({ width = 224, height = 46 } = {}) {
  const svg = svgEl("svg", {
    xmlns: SVG_NS,
    viewBox: "0 0 640 132",
    width,
    height,
    class: "print-brand-logo-svg",
    role: "img",
    "aria-label": PRINT_BRAND_TITLE
  });

  const g = svgEl("g", { transform: "translate(-4 -54) scale(0.45)" });
  g.appendChild(
    svgEl("path", {
      fill: "#0F172A",
      "fill-rule": "evenodd",
      stroke: "#0F172A",
      "stroke-width": "4.5",
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      d: OFFICIAL_ISOTIPO_WHITE_D
    })
  );
  g.appendChild(
    svgEl("path", {
      fill: "#0284C7",
      "fill-rule": "evenodd",
      stroke: "#0284C7",
      "stroke-width": "4.5",
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      d: OFFICIAL_ISOTIPO_CYAN_D
    })
  );
  svg.appendChild(g);

  const title = svgEl("text", {
    x: "222",
    y: "76",
    "font-family": "'Outfit','Inter',system-ui,-apple-system,sans-serif",
    "font-size": "68",
    "font-weight": "800",
    "letter-spacing": "-1.2"
  });
  title.appendChild(svgEl("tspan", { fill: "#0F172A" }, "Hormigon"));
  title.appendChild(svgEl("tspan", { fill: "#0284C7" }, "IA"));
  svg.appendChild(title);

  svg.appendChild(
    svgEl(
      "text",
      {
        x: "225",
        y: "108",
        "font-family": "'Inter',system-ui,-apple-system,sans-serif",
        "font-size": "18.5",
        "font-weight": "600",
        "letter-spacing": "5.2",
        fill: "#475569"
      },
      "HORMIGÓN INTELIGENTE"
    )
  );
  return svg;
}

const TAB_TITLES_MAP = {
  "proyecto-obra": "Proyecto y Obra",
  geotecnia: "Estudio de Suelos",
  "laboratorio-aridos": "Laboratorio de Áridos",
  "laboratorio-hormigon": "Laboratorio de Hormigón",
  produccion: "Producción y Curado",
  "optimizacion-ia": "Optimización y Carbono (BETA)"
};

const TAB_KEY_MAP = {
  "proyecto-obra": "proyecto",
  geotecnia: "suelos",
  "laboratorio-aridos": "aridos",
  "laboratorio-hormigon": "hormigon",
  produccion: "produccion",
  "optimizacion-ia": "optimizacion"
};

export const EXPORT_BTN_LABELS = {
  "proyecto-obra": "Imprimir Ficha de Proyecto",
  geotecnia: "Imprimir Reporte de Suelos",
  "laboratorio-aridos": "Imprimir Informe de Áridos",
  "laboratorio-hormigon": "Salvar e Imprimir Dosificación",
  produccion: "Imprimir Control de Obra",
  "optimizacion-ia": "Imprimir Reporte Carbono / IA"
};

export function updateExportPdfButtonLabel(domTabOverride = null) {
  const activeNav = document.querySelector(".nav-tab.active");
  const domTab = domTabOverride || activeNav?.getAttribute("data-tab") || "proyecto-obra";
  const labelText = EXPORT_BTN_LABELS[domTab] || "Imprimir Reporte";
  const lbl = document.getElementById("lblBtnExportPDF");
  if (lbl) {
    lbl.textContent = labelText;
  }
  const btn = document.getElementById("btnExportPDF");
  if (btn) {
    btn.setAttribute("title", `${labelText} (A4 / PDF)`);
    btn.setAttribute("aria-label", labelText);
  }
}

function makePrintKvTable(rows = []) {
  const tbody = domEl("tbody");
  rows.forEach(([k, v]) => {
    tbody.appendChild(
      domEl("tr", {}, [
        domEl("th", { style: { width: "42%", textAlign: "left" }, text: String(k) }),
        domEl("td", { text: v === null || v === undefined || v === "" ? "—" : String(v) })
      ])
    );
  });
  return domEl("table", { className: "soil-report-table" }, [tbody]);
}

function fmtPrintNum(val, dec = 1) {
  const n = Number(val);
  if (val === null || val === undefined || !Number.isFinite(n)) return "—";
  return n.toFixed(dec).replace(".", ",");
}

export function buildProyectoObraReportNode({
  cfgOverride = null,
  locOverride = null,
  regionalOverride = undefined
} = {}) {
  const cfg = cfgOverride || window.HormigonProjectConfig?.getProjectConfig?.() || {};
  const loc = locOverride || window.HormigonSiteLocation?.getSiteLocation?.() || {};
  const regional =
    regionalOverride !== undefined
      ? regionalOverride
      : window.HormigonSuelosPrediagnostico?.getLastResult?.() ||
        window.HormigonProyectoObra?.getLastResult?.() ||
        null;

  const stdCode = cfg.defaultStandard || "AR";
  const normMeta = window.HormigonNormEngine?.getTabMeta?.(stdCode, "hormigon");
  const normLabel =
    normMeta?.badgeLabel ||
    (stdCode === "ES"
      ? "Código Estructural 2021 (UNE-EN)"
      : stdCode === "US"
        ? "ACI 211.1 / ACI 318 (ASTM)"
        : "CIRSOC 200-24 / 201-25 (IRAM)");
  const normCitation = normMeta?.citation || "";

  const hasCoords = Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lon)) && loc.lat !== null && loc.lon !== null;
  const coordsText = hasCoords ? `${Number(loc.lat).toFixed(6)}, ${Number(loc.lon).toFixed(6)}` : "Sin coordenadas fijadas";
  const placeText = loc.direccionTexto || loc.localidadPais || "Sin dirección especificada";
  const refText = loc.referenciaSitio || loc.label || "—";

  const nowStr = new Date().toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const root = domEl("div", { className: "soil-report-root" }, [
    buildFormalReportHeader(
      "Ficha Ejecutiva de Proyecto y Obra",
      [
        `Proyecto: ${cfg.projectName || "Proyecto activo"}`,
        `Responsable técnico: ${cfg.responsible || "Sin asignar"}`
      ],
      [PRINT_BRAND_DOMAIN, `Fecha: ${nowStr}`, `Norma global: ${normLabel}`]
    )
  ]);

  root.appendChild(
    domEl("section", { className: "soil-report-section opt-print-keep-together" }, [
      domEl("h2", { className: "soil-report-h2", text: "1. Datos Generales y Marco Normativo" }),
      makePrintKvTable([
        ["Nombre del proyecto", cfg.projectName || "Proyecto activo"],
        ["Responsable técnico", cfg.responsible || "Sin asignar"],
        ["Normativa global del proyecto", normLabel],
        ...(normCitation ? [["Referencias normativas activas", normCitation]] : [])
      ])
    ])
  );

  root.appendChild(
    domEl("section", { className: "soil-report-section opt-print-keep-together" }, [
      domEl("h2", { className: "soil-report-h2", text: "2. Ubicación Geográfica de la Obra" }),
      makePrintKvTable([
        ["Dirección / Localidad", placeText],
        ["Referencia del sitio", refText],
        ["Coordenadas (Lat, Lon)", coordsText]
      ])
    ])
  );

  const isInSitu = Boolean(loc.inSitu || loc.route?.method === "in_situ");
  const route = !isInSitu ? loc.route : null;
  const originRows = isInSitu
    ? [
        ["Modalidad de origen", "Elaboración in situ (hormigonera / planta en obra)"],
        ["Distancia y tiempo de traslado", "0,0 km · 0 min"],
        ["Huella de transporte Etapa A4", "0,00 kg CO₂-eq/m³"]
      ]
    : route
      ? [
          ["Modalidad de origen", "Planta elaboradora externa"],
          ["Ubicación de planta", loc.plant ? `${Number(loc.plant.lat).toFixed(6)}, ${Number(loc.plant.lon).toFixed(6)}${loc.plant.label ? ` (${loc.plant.label})` : ""}` : "—"],
          ["Distancia ida / ida y vuelta", `${fmtPrintNum(route.distanceKm, 1)} km / ${fmtPrintNum(route.roundTripKm ?? route.distanceKm * 2, 1)} km (${route.method === "osrm" ? "OSRM" : "Est. aprox."})`],
          ["Tiempo de viaje estimado", `${Math.round(Number(route.durationMin) || 0)} min`],
          ["Capacidad mixer", `${fmtPrintNum(route.mixerCapacityM3 || 8, 1)} m³`],
          ["Huella de transporte Etapa A4", `${fmtPrintNum(route.gwpA4KgCo2M3, 2)} kg CO₂-eq/m³`]
        ]
      : [
          ["Modalidad de origen", "Planta externa (sin trayecto A4 calculado)"],
          ["Huella de transporte Etapa A4", "No calculada en esta sesión"]
        ];

  root.appendChild(
    domEl("section", { className: "soil-report-section opt-print-keep-together" }, [
      domEl("h2", { className: "soil-report-h2", text: "3. Origen del Hormigón y Traslado a Obra (Carbono A4)" }),
      makePrintKvTable(originRows)
    ])
  );

  const regSec = domEl("section", { className: "soil-report-section" }, [
    domEl("h2", { className: "soil-report-h2", text: "4. Pre-diagnóstico Integral del Terreno" })
  ]);
  if (!regional) {
    regSec.appendChild(
      domEl("p", {
        className: "soil-report-assay-meta",
        text: "Aún no se ejecutó la consulta integral del terreno para esta sesión."
      })
    );
  } else {
    const rows = [];
    if (regional.topografia_ok && regional.topografia) {
      const tp = regional.topografia;
      rows.push(["Topografía (DEM 30 m)", `${fmtPrintNum(tp.cotaMsnm, 1)} m s.n.m. · Pendiente ${fmtPrintNum(tp.pendientePct, 2)} %`]);
      rows.push(["Escurrimiento y TPI (500 m)", `${tp.rumboEscurrimiento || "—"} · TPI ${fmtPrintNum(tp.tpiM, 2)} m (${tp.clasificacionTpi || "—"})`]);
    }
    if (regional.hidrografia_ok && regional.hidrografia) {
      const elems = Array.isArray(regional.hidrografia.elementos) ? regional.hidrografia.elementos : [];
      rows.push([
        "Hidrografía cercana (≤ 1.000 m)",
        elems.length > 0
          ? elems.map((e) => `${e.tipo} ${e.nombre} (${e.distanciaM} m${e.deltaHM !== null && e.deltaHM !== undefined ? `, Δh ${fmtPrintNum(e.deltaHM, 1)} m` : ""})`).join(" · ")
          : "Sin cursos ni humedales registrados en 1.000 m"
      ]);
    }
    if (regional.climatologia_ok && regional.climatologia) {
      const cl = regional.climatologia;
      rows.push(["Climatología (10 años · ERA5-Land)", `Lluvia ${fmtPrintNum(cl.lluviaMediaAnualMm, 0)} mm/año · Máx 24 h: ${fmtPrintNum(cl.tormentaMax24hMm, 1)} mm`]);
      rows.push(["Meses lluviosos / secos", `${cl.mesesMasLluviosos || "—"} / ${cl.mesesMasSecos || "—"}`]);
      rows.push(["Viento y ráfaga máx.", `${cl.direccionVientoPredominante || "—"} · Ráfaga máx. ${fmtPrintNum(cl.rafagaMaxKmh, 1)} km/h`]);
      rows.push(["Heladas / Calor extremo", `${fmtPrintNum(cl.diasHeladaAnual, 1)} d/año (< 0 °C) · ${fmtPrintNum(cl.diasCalorExtremoAnual, 1)} d/año (> 32 °C)`]);
    }
    if (regional.napaFreatica) {
      rows.push(["Susceptibilidad a napa somera", regional.napaFreatica.etiqueta || regional.napaFreatica.nivel || "—"]);
    }
    if (regional.macrostrat_ok && regional.macrostrat) {
      const mc = regional.macrostrat;
      rows.push(["Unidad geológica (Macrostrat)", mc.unidad || "—"]);
      rows.push(["Edad geológica", mc.edad || "—"]);
      rows.push(["Litología regional", mc.litologia || "—"]);
    }
    if (regional.soilgrids_ok && regional.soilgrids?.resumen0a200cm) {
      const sg = regional.soilgrids.resumen0a200cm;
      rows.push(["Textura estimada (0–2 m)", sg.texturaAproximada || "—"]);
      rows.push(["Arena / Limo / Arcilla (0–2 m)", `${fmtPrintNum(sg.arenaPct, 1)}% / ${fmtPrintNum(sg.limoPct, 1)}% / ${fmtPrintNum(sg.arcillaPct, 1)}%`]);
      if (sg.ph !== undefined && sg.ph !== null) rows.push(["pH del suelo (0–2 m)", fmtPrintNum(sg.ph, 2)]);
      const bd = sg.densidadAparenteGcm3 ?? sg.densidadAparenteGCm3;
      if (bd !== undefined && bd !== null) {
        rows.push(["Densidad aparente (0–2 m)", `${fmtPrintNum(bd, 2)} g/cm³`]);
      }
    }
    if (rows.length > 0) {
      regSec.appendChild(makePrintKvTable(rows));
    }
    if (Array.isArray(regional.alertasCampana) && regional.alertasCampana.length > 0) {
      const ul = domEl("ul", { style: { margin: "8px 0 0 18px", fontSize: "0.78rem", lineHeight: "1.45" } });
      regional.alertasCampana.forEach((al) => {
        ul.appendChild(domEl("li", { text: `${al.titulo || "Alerta"}: ${al.detalle || ""}` }));
      });
      regSec.appendChild(ul);
    }
    regSec.appendChild(
      domEl("p", {
        className: "soil-report-assay-meta",
        style: { marginTop: "8px" },
        text: "Información orientativa de planificación: no reemplaza calicatas, sondeos SPT/CPT, freatímetro in situ ni ensayos de laboratorio."
      })
    );
  }
  root.appendChild(regSec);

  root.appendChild(
    domEl("footer", { className: "print-validation-disclaimer" }, [
      domEl("strong", { text: "Aviso técnico y validación obligatoria: " }),
      `${PRINT_BRAND_TITLE} (${PRINT_BRAND_DOMAIN}) es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.`
    ])
  );

  return root;
}

export async function printProyectoObraReport() {
  const printArea = document.getElementById("printCalcMemory");
  if (!printArea) return false;
  const node = buildProyectoObraReportNode();
  clearNode(printArea);
  printArea.appendChild(node);
  return runDedicatedPrintReport(printArea);
}

let isPrintManagerInit = false;
let liveSnapshotsInjected = false;

function domEl(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "className") node.className = String(v);
    else if (k === "text") node.textContent = String(v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else node.setAttribute(k, String(v));
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === undefined || child === null || child === false) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function clearNode(node) {
  if (!node) return;
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function getActivePrintMeta() {
  const activeNav = document.querySelector(".nav-tab.active");
  const domTab = activeNav?.getAttribute("data-tab") || "laboratorio-hormigon";
  const tabTitle = TAB_TITLES_MAP[domTab] || "HormigónIA";
  const configKey = TAB_KEY_MAP[domTab] || "hormigon";

  const cfg = window.HormigonProjectConfig?.getProjectConfig?.() || {};
  const tabStd = window.HormigonProjectConfig?.getTabStandard?.(configKey) || cfg.defaultStandard || "AR";
  const normMeta = window.HormigonNormEngine?.getTabMeta?.(tabStd, configKey);
  const normLabel =
    normMeta?.badgeLabel ||
    (tabStd === "ES"
      ? "Código Estructural 2021 (UNE-EN)"
      : tabStd === "US"
        ? "ACI 211.1 / ACI 318 (ASTM)"
        : "CIRSOC 200-24 / 201-25 (IRAM)");

  const projectName =
    cfg.projectName ||
    document.getElementById("activeMixNameDisplay")?.textContent?.trim() ||
    "Proyecto activo";

  const loc = window.HormigonSiteLocation?.getSiteLocation?.();
  const siteSummary = loc
    ? (loc.localidadPais || loc.referenciaSitio || (Number.isFinite(loc.lat) ? `${Number(loc.lat).toFixed(4)}, ${Number(loc.lon).toFixed(4)}` : ""))
    : "";

  const nowStr = new Date().toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  return { domTab, tabTitle, configKey, tabStd, normLabel, projectName, siteSummary, nowStr };
}

export function canvasToWhitePngDataUrl(canvas) {
  if (!canvas || !canvas.width || !canvas.height) return null;
  try {
    const tmp = document.createElement("canvas");
    tmp.width = canvas.width;
    tmp.height = canvas.height;
    const ctx = tmp.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(canvas, 0, 0);
    return tmp.toDataURL("image/png");
  } catch {
    return null;
  }
}

/**
 * Captura un canvas de Chart.js como PNG nítido de alto contraste editorial sobre blanco.
 * Si el chart está en modo oscuro, cambia temporalmente los colores de ejes y leyendas
 * a tonos oscuros (#111827 / #334155 / #cbd5e1), renderiza sin animación, exporta PNG y restaura.
 */
export function snapshotChartForPrint(canvas) {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const chart =
    typeof window !== "undefined" && typeof window.Chart?.getChart === "function"
      ? window.Chart.getChart(canvas)
      : null;

  if (!chart || !chart.options) {
    return canvasToWhitePngDataUrl(canvas);
  }

  const saved = [];
  const saveAndSet = (obj, key, newVal) => {
    if (!obj || typeof obj !== "object") return;
    saved.push([obj, key, obj[key]]);
    obj[key] = newVal;
  };

  try {
    const opts = chart.options;
    if (opts.plugins?.legend?.labels) {
      saveAndSet(opts.plugins.legend.labels, "color", "#111827");
    }
    if (opts.plugins?.title) {
      saveAndSet(opts.plugins.title, "color", "#111827");
    }
    if (opts.scales && typeof opts.scales === "object") {
      Object.values(opts.scales).forEach((scale) => {
        if (!scale || typeof scale !== "object") return;
        if (scale.title) saveAndSet(scale.title, "color", "#111827");
        if (scale.ticks) saveAndSet(scale.ticks, "color", "#334155");
        if (scale.grid) saveAndSet(scale.grid, "color", "rgba(15, 23, 42, 0.14)");
        if (scale.border) saveAndSet(scale.border, "color", "#64748b");
      });
    }
    if (typeof chart.update === "function") {
      chart.update("none");
    }
    return canvasToWhitePngDataUrl(canvas);
  } catch {
    return canvasToWhitePngDataUrl(canvas);
  } finally {
    for (let i = saved.length - 1; i >= 0; i -= 1) {
      const [obj, key, oldVal] = saved[i];
      obj[key] = oldVal;
    }
    try {
      if (typeof chart.update === "function") chart.update("none");
    } catch {
      // ignorar restauración si el chart fue destruido
    }
  }
}

export function buildFormalReportHeader(titleText, subtitleParts = [], metaLines = []) {
  const { nowStr, normLabel } = getActivePrintMeta();
  const rightLines = metaLines.length > 0
    ? metaLines
    : [PRINT_BRAND_DOMAIN, `Fecha: ${nowStr}`, `Norma: ${normLabel}`];

  return domEl("header", { className: "soil-report-header opt-print-keep-together" }, [
    domEl("div", {}, [
      createPrintLogoSvg({ width: 224, height: 46 }),
      domEl("div", { className: "soil-report-brand", text: PRINT_BRAND_DOMAIN }),
      domEl("h1", { text: titleText }),
      ...subtitleParts
        .filter(Boolean)
        .map((txt) => domEl("p", { className: "soil-report-sub", text: txt }))
    ]),
    domEl(
      "div",
      { className: "soil-report-header-meta" },
      rightLines.filter(Boolean).map((line) => domEl("div", { text: line }))
    )
  ]);
}

function ensureLivePrintHeader() {
  let header = document.getElementById("livePrintHeader");
  if (!header) {
    const appContainer = document.querySelector(".app-container");
    if (!appContainer) return null;
    header = domEl("header", {
      id: "livePrintHeader",
      className: "live-print-header",
      "aria-hidden": "true"
    });
    appContainer.insertBefore(header, appContainer.firstChild);
  }
  return header;
}

export function updateLivePrintHeader() {
  const header = ensureLivePrintHeader();
  if (!header) return;
  const meta = getActivePrintMeta();
  clearNode(header);
  header.appendChild(
    domEl("div", { className: "live-print-header-left" }, [
      createPrintLogoSvg({ width: 214, height: 44 }),
      domEl("span", {
        text: meta.siteSummary
          ? `${meta.tabTitle} · Proyecto: ${meta.projectName} · ${meta.siteSummary}`
          : `${meta.tabTitle} · Proyecto: ${meta.projectName}`
      })
    ])
  );
  header.appendChild(
    domEl("div", { className: "live-print-header-right" }, [
      domEl("span", { text: PRINT_BRAND_DOMAIN }),
      domEl("span", { text: `Fecha: ${meta.nowStr} · Norma: ${meta.normLabel}` })
    ])
  );
}

function injectLiveCanvasSnapshots() {
  if (liveSnapshotsInjected) return;
  const isDedicated =
    document.body.classList.contains("printing-dedicated-report") ||
    document.body.classList.contains("printing-active");
  if (isDedicated) return;

  const activeTab = document.querySelector(".tab-content.active");
  if (!activeTab) return;

  liveSnapshotsInjected = true;
  activeTab.querySelectorAll("canvas").forEach((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const visible = rect.width > 10 && rect.height > 10;
    if (!visible && (!canvas.width || !canvas.height)) return;
    const dataUrl = snapshotChartForPrint(canvas);
    if (!dataUrl) return;
    const img = domEl("img", {
      src: dataUrl,
      alt: canvas.getAttribute("aria-label") || "Gráfico técnico",
      className: "print-canvas-snapshot"
    });
    canvas.classList.add("print-replaced-canvas");
    canvas.parentNode?.insertBefore(img, canvas.nextSibling);
  });
}

function cleanupLiveCanvasSnapshots() {
  document.querySelectorAll(".print-canvas-snapshot").forEach((img) => img.remove());
  document.querySelectorAll(".print-replaced-canvas").forEach((c) => {
    c.classList.remove("print-replaced-canvas");
  });
  liveSnapshotsInjected = false;
}

export async function waitImagesDecoded(container, timeoutMs = 1800) {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll("img"));
  if (imgs.length === 0) return;
  const promises = imgs.map((img) => {
    if (typeof img.decode === "function") return img.decode().catch(() => undefined);
    if (img.complete) return Promise.resolve();
    return new Promise((resolve) => {
      img.addEventListener("load", resolve, { once: true });
      img.addEventListener("error", resolve, { once: true });
    });
  });
  await Promise.race([Promise.all(promises), new Promise((r) => setTimeout(r, timeoutMs))]);
}

export async function runDedicatedPrintReport(printArea) {
  if (!printArea) return false;
  await Promise.all([
    window.HormigonLazyInit?.ensureChartJsLoaded?.(),
    window.HormigonLazyInit?.ensureAllTabModulesLoaded
      ? window.HormigonLazyInit.ensureAllTabModulesLoaded()
      : Promise.resolve(window.HormigonLazyInit?.flushAllPendingInits?.())
  ]);
  window.HormigonUxA11y?.flushPendingUxInit?.();
  if (printArea.id === "printCalcMemory" || (printArea.textContent || "").includes("$")) {
    const renderFn = await window.HormigonLazyInit?.ensureKatexLoaded?.();
    if (typeof renderFn === "function") {
      try {
        renderFn(printArea, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false }
          ],
          throwOnError: false
        });
      } catch {
        // continuar impresión aunque KaTeX falle
      }
    }
  }
  cleanupLiveCanvasSnapshots();
  await waitImagesDecoded(printArea);

  window.__printingGeotechReport = true;
  document.body.classList.add("printing-dedicated-report");

  const clearFlags = () => {
    window.__printingGeotechReport = false;
    document.body.classList.remove("printing-dedicated-report");
    document.body.classList.remove("printing-active");
  };
  window.addEventListener("afterprint", clearFlags, { once: true });
  setTimeout(clearFlags, 3000);

  window.print();
  return true;
}

export function initPrintManager() {
  if (isPrintManagerInit || typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  isPrintManagerInit = true;

  updateLivePrintHeader();
  updateExportPdfButtonLabel();

  window.addEventListener("hormigonia:tab-changed", (ev) => {
    updateLivePrintHeader();
    updateExportPdfButtonLabel(ev?.detail?.tab || null);
  });
  window.addEventListener("projectConfig:changed", () => {
    updateLivePrintHeader();
  });

  window.addEventListener("beforeprint", () => {
    window.HormigonLazyInit?.flushAllPendingInits?.();
    window.HormigonUxA11y?.flushPendingUxInit?.();
    updateLivePrintHeader();
    injectLiveCanvasSnapshots();
  });
  window.addEventListener("afterprint", () => {
    cleanupLiveCanvasSnapshots();
    document.body.classList.remove("printing-dedicated-report");
    document.body.classList.remove("printing-active");
  });

  if (typeof window.matchMedia === "function") {
    const mq = window.matchMedia("print");
    const onMqChange = (ev) => {
      if (ev.matches) {
        window.HormigonLazyInit?.flushAllPendingInits?.();
        window.HormigonUxA11y?.flushPendingUxInit?.();
        updateLivePrintHeader();
        injectLiveCanvasSnapshots();
      } else {
        cleanupLiveCanvasSnapshots();
      }
    };
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onMqChange);
    } else if (typeof mq.addListener === "function") {
      mq.addListener(onMqChange);
    }
  }

  window.HormigonPrintManager = {
    PRINT_BRAND_TITLE,
    PRINT_BRAND_DOMAIN,
    EXPORT_BTN_LABELS,
    createPrintLogoSvg,
    getActivePrintMeta,
    updateExportPdfButtonLabel,
    buildProyectoObraReportNode,
    printProyectoObraReport,
    canvasToWhitePngDataUrl,
    snapshotChartForPrint,
    buildFormalReportHeader,
    updateLivePrintHeader,
    injectLiveCanvasSnapshots,
    cleanupLiveCanvasSnapshots,
    waitImagesDecoded,
    runDedicatedPrintReport
  };
}
