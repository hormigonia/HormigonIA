/**
 * Controlador principal de Fase 3/4 para el módulo de Geotecnia y Laboratorio de Suelos.
 * Conecta las 7 sub-pestañas dentro de #tab-geotecnia a /api/suelos/*,
 * integra el Historial & Reportes unificado manteniendo intactas las secciones heredadas
 * de public/geotecnia.js, y gestiona el banner desacoplado de agresividad en Hormigón.
 */

import { ensureTabInitialized, registerTabInit } from "../../lib/lazyInit.js";
import { obtenerEjemplosSuelos } from "../../lib/suelosApi.js";
import { initAggressiveSoilBanner } from "./aggressiveSoilBanner.js";
import { resizeChartsByKeys } from "./charts.js";
import { mountSuelosHistoryPanel } from "./suelosHistoryPanel.js";
import { mountSuelosRegionalPanel } from "./suelosRegionalPanel.js";
import {
  mountAtterbergPanel,
  mountBaseCtePanel,
  mountCirsoc401Panel,
  mountFisicasPanel,
  mountGranulometriaPanel,
  mountIbc1806Panel,
  mountProctorPanel,
  mountReconocimientoPanel,
  mountSptPanel
} from "./suelosPanels.js";

let cachedEjemplos = null;
let isInitialized = false;

async function getEjemplosCached() {
  if (cachedEjemplos && cachedEjemplos.ok) {
    return cachedEjemplos;
  }
  const res = await obtenerEjemplosSuelos();
  if (res.ok) {
    cachedEjemplos = res;
  }
  return res;
}

const SUBTABS_SUELOS = [
  { btn: "btnSubtabSuelosBaseCte", content: "subtab-content-suelos-base-cte", charts: [] },
  { btn: "btnSubtabSuelosCirsoc401", content: "subtab-content-suelos-cirsoc401", charts: [] },
  { btn: "btnSubtabSuelosIbc1806", content: "subtab-content-suelos-ibc1806", charts: [] },
  { btn: "btnSubtabSuelosFisicas", content: "subtab-content-suelos-fisicas", charts: [] },
  { btn: "btnSubtabSuelosAtterberg", content: "subtab-content-suelos-atterberg", charts: ["atterbergFlow", "casagrande"] },
  { btn: "btnSubtabSuelosGranulometria", content: "subtab-content-suelos-granulometria", charts: ["granulometria"] },
  { btn: "btnSubtabSuelosReconocimiento", content: "subtab-content-suelos-reconocimiento", charts: [] },
  { btn: "btnSubtabSuelosSpt", content: "subtab-content-suelos-spt", charts: ["spt"] },
  { btn: "btnSubtabSuelosProctor", content: "subtab-content-suelos-proctor", charts: ["proctor"] }
];

function activateSuelosSubtab(btnId) {
  const item = SUBTABS_SUELOS.find((s) => s.btn === btnId);
  if (!item) return;

  const targetBtn = document.getElementById(item.btn);
  if (!targetBtn) return;

  document.querySelectorAll(".subtab-geo-btn").forEach((b) => b.classList.remove("active"));
  targetBtn.classList.add("active");

  document.querySelectorAll(".subtab-geo-content").forEach((c) => {
    c.style.display = "none";
  });

  const targetContent = document.getElementById(item.content);
  if (targetContent) {
    targetContent.style.display = "block";
  }

  if (item.charts.length > 0) {
    setTimeout(() => resizeChartsByKeys(item.charts), 50);
  }
}

function setupSuelosSubtabNavigation() {
  for (const item of SUBTABS_SUELOS) {
    const btn = document.getElementById(item.btn);
    if (!btn) continue;
    btn.addEventListener("click", () => activateSuelosSubtab(item.btn));
  }
}

export function initSuelosSuite() {
  ensureTabInitialized("geotecnia");
}

function registerSuelosTasks() {
  if (isInitialized) return;
  isInitialized = true;

  initAggressiveSoilBanner();

  const handles = {
    base_cte: null,
    fisicas: null,
    atterberg: null,
    granulometria: null,
    reconocimiento: null,
    spt: null,
    proctor: null
  };

  registerTabInit("geotecnia", [
    () => {
      mountSuelosRegionalPanel(document.getElementById("suelosRegionalLocationMount"));
      setupSuelosSubtabNavigation();
    },
    () => {
      handles.reconocimiento = mountReconocimientoPanel(
        document.getElementById("subtab-content-suelos-reconocimiento"),
        { getEjemplos: getEjemplosCached }
      );
    },
    () => {
      handles.base_cte = mountBaseCtePanel(
        document.getElementById("subtab-content-suelos-base-cte"),
        {
          getEjemplos: getEjemplosCached,
          onTerrainGroupUpdated: (grupo) => handles.reconocimiento?.setGrupoTerreno(grupo)
        }
      );
    },
    () => {
      mountCirsoc401Panel(document.getElementById("subtab-content-suelos-cirsoc401"));
    },
    () => {
      mountIbc1806Panel(document.getElementById("subtab-content-suelos-ibc1806"));
    },
    () => {
      handles.fisicas = mountFisicasPanel(
        document.getElementById("subtab-content-suelos-fisicas"),
        { getEjemplos: getEjemplosCached }
      );
    },
    () => {
      handles.atterberg = mountAtterbergPanel(
        document.getElementById("subtab-content-suelos-atterberg"),
        { getEjemplos: getEjemplosCached }
      );
    },
    () => {
      handles.granulometria = mountGranulometriaPanel(
        document.getElementById("subtab-content-suelos-granulometria"),
        {
          getEjemplos: getEjemplosCached,
          onNavigateAtterberg: () => activateSuelosSubtab("btnSubtabSuelosAtterberg")
        }
      );
    },
    () => {
      handles.spt = mountSptPanel(
        document.getElementById("subtab-content-suelos-spt"),
        { getEjemplos: getEjemplosCached }
      );
    },
    () => {
      handles.proctor = mountProctorPanel(
        document.getElementById("subtab-content-suelos-proctor"),
        { getEjemplos: getEjemplosCached }
      );
    },
    () => {
      mountSuelosHistoryPanel(
        document.getElementById("suelosUnifiedHistoryMount"),
        {
          panelHandles: handles,
          activateSubtab: activateSuelosSubtab
        }
      );
    }
  ]);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", registerSuelosTasks);
} else {
  registerSuelosTasks();
}
