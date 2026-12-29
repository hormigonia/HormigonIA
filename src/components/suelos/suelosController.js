/**
 * Controlador principal de Fase 3/4 para el módulo de Geotecnia y Laboratorio de Suelos.
 * Conecta las 7 sub-pestañas dentro de #tab-geotecnia a /api/suelos/*,
 * integra el Historial & Reportes unificado manteniendo intactas las secciones heredadas
 * de public/geotecnia.js, y gestiona el banner desacoplado de agresividad en Hormigón.
 */

import { ensureTabInitialized, registerTabInit } from "../../lib/lazyInit.js";
import { obtenerEjemplosSuelos } from "../../lib/suelosApi.js";
import { applyGuestSaveGuards } from "../common/projectContextBar.js";
import { initAggressiveSoilBanner } from "./aggressiveSoilBanner.js";
import { resizeChartsByKeys } from "./charts.js";
import { mountSuelosHistoryPanel } from "./suelosHistoryPanel.js";
import {
  mountSuelosPrediagnosticoCard,
  mountSuelosRegionalPanel
} from "./suelosRegionalPanel.js";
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
  { btn: "btnSubtabSuelosPrediagnostico", content: "subtab-content-suelos-prediagnostico", charts: [] },
  { btn: "btnSubtabSuelosBaseCte", content: "subtab-content-suelos-base-cte", charts: [] },
  { btn: "btnSubtabSuelosCirsoc401", content: "subtab-content-suelos-cirsoc401", charts: [] },
  { btn: "btnSubtabSuelosIbc1806", content: "subtab-content-suelos-ibc1806", charts: [] },
  { btn: "btnSubtabSuelosFisicas", content: "subtab-content-suelos-fisicas", charts: [] },
  { btn: "btnSubtabSuelosAtterberg", content: "subtab-content-suelos-atterberg", charts: ["atterbergFlow", "casagrande"] },
  { btn: "btnSubtabSuelosGranulometria", content: "subtab-content-suelos-granulometria", charts: ["granulometria"] },
  { btn: "btnSubtabSuelosReconocimiento", content: "subtab-content-suelos-reconocimiento", charts: [] },
  { btn: "btnSubtabSuelosSpt", content: "subtab-content-suelos-spt", charts: ["spt"] },
  { btn: "btnSubtabSuelosProctor", content: "subtab-content-suelos-proctor", charts: ["proctor"] },
  { btn: "btnSubtabDcp", content: "subtab-content-dcp", charts: [] },
  { btn: "btnSubtabHistorialGeo", content: "subtab-content-historial-geo", charts: [] }
];

let activeHandles = null;

function activateSuelosSubtab(btnId) {
  let resolvedId = btnId;
  let forceGranMode = null;

  if (btnId === "btnSubtabProctor") {
    resolvedId = "btnSubtabSuelosProctor";
  } else if (btnId === "btnSubtabUscs") {
    resolvedId = "btnSubtabSuelosGranulometria";
    forceGranMode = "vial";
  }

  const item = SUBTABS_SUELOS.find((s) => s.btn === resolvedId);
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

  if (forceGranMode === "vial") {
    activeHandles?.granulometria?.setEntryMode?.("vial");
    window.HormigonSuelosGranulometria?.setEntryMode?.("vial");
  }

  if (item.btn === "btnSubtabSuelosPrediagnostico") {
    activeHandles?.prediagnostico?.onSubtabActivated?.();
  } else if (item.btn === "btnSubtabDcp") {
    setTimeout(() => window.resizeGeotecniaCharts?.("dcp"), 50);
  } else if (item.btn === "btnSubtabHistorialGeo") {
    window.loadGeotechHistory?.();
  } else if (item.charts.length > 0) {
    setTimeout(() => resizeChartsByKeys(item.charts), 50);
  }
}

function setupSuelosSubtabNavigation() {
  for (const item of SUBTABS_SUELOS) {
    const btn = document.getElementById(item.btn);
    if (!btn) continue;
    btn.addEventListener("click", () => activateSuelosSubtab(item.btn));
  }
  // Alias ocultos para compatibilidad con llamadas legadas
  document.getElementById("btnSubtabProctor")?.addEventListener("click", () => activateSuelosSubtab("btnSubtabSuelosProctor"));
  document.getElementById("btnSubtabUscs")?.addEventListener("click", () => activateSuelosSubtab("btnSubtabUscs"));
}

export function initSuelosSuite() {
  ensureTabInitialized("geotecnia");
}

function registerSuelosTasks() {
  if (isInitialized) return;
  isInitialized = true;

  initAggressiveSoilBanner();

  const handles = {
    prediagnostico: null,
    base_cte: null,
    fisicas: null,
    atterberg: null,
    granulometria: null,
    reconocimiento: null,
    spt: null,
    proctor: null
  };
  activeHandles = handles;

  registerTabInit("geotecnia", [
    () => {
      mountSuelosRegionalPanel(document.getElementById("suelosRegionalLocationMount"));
      const prediagHandle = mountSuelosPrediagnosticoCard(
        document.getElementById("suelosPrediagnosticoMount")
      );
      handles.prediagnostico = prediagHandle;
      if (typeof window !== "undefined") {
        window.HormigonSuelosPrediagnostico = prediagHandle;
      }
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
    },
    () => {
      if (typeof window !== "undefined") {
        window.initGeotecniaModule?.();
        applyGuestSaveGuards();
        window.HormigonNormUI?.applyNormativeThemeAndIsolation?.(
          window.HormigonProjectConfig?.getProjectConfig?.()
        );
      }
    }
  ]);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", registerSuelosTasks);
} else {
  registerSuelosTasks();
}
