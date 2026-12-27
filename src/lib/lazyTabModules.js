/**
 * Registro central de imports dinámicos (code-splitting) para módulos de pestañas no críticas.
 * Permite que Vite emita chunks separados para Suelos, Áridos, Producción, Optimización y
 * el subpanel de Clima/HAC, además de diferir Chart.js y geotecnia.js en cargas móviles 4G.
 *
 * Seguridad: 0 usos de innerHTML/outerHTML/insertAdjacentHTML.
 */

import {
  ensureChartJsLoaded,
  ensureClassicScriptLoaded,
  registerTabModuleLoader
} from "./lazyInit.js";

registerTabModuleLoader("proyecto-obra", () =>
  import("../components/proyecto/proyectoObraPanel.js")
);

registerTabModuleLoader("laboratorio-hormigon", () =>
  import("../components/hormigon/hormigonCirsocClimaHacPanel.js")
);

registerTabModuleLoader("geotecnia", () =>
  Promise.all([
    ensureChartJsLoaded(),
    ensureClassicScriptLoaded("/geotecnia.js?v=1.2.2", "geotecnia-js"),
    import("../components/suelos/suelosController.js")
  ]).then(() => {
    if (typeof window !== "undefined" && typeof window.initGeotecniaModule === "function") {
      window.initGeotecniaModule();
    }
  })
);

registerTabModuleLoader("laboratorio-aridos", () =>
  Promise.all([
    ensureChartJsLoaded(),
    import("../components/aridos/aridosHistoryStore.js"),
    import("../components/aridos/aridosCharts.js"),
    import("../components/aridos/aridosFullerPanel.js"),
    import("../components/aridos/aridosCirsoc200_24Panel.js"),
    import("../components/aridos/aridosReport.js")
  ])
);

registerTabModuleLoader("produccion", () =>
  Promise.all([
    import("./produccionApi.js"),
    import("../components/produccion/produccionHistoryStore.js"),
    import("../components/produccion/produccionRecepcionPanel.js"),
    import("../components/produccion/produccionProbetasPanel.js"),
    import("../components/produccion/produccionCirsocObraPanel.js"),
    import("../components/produccion/produccionReport.js")
  ])
);

registerTabModuleLoader("optimizacion-ia", () =>
  Promise.all([
    ensureChartJsLoaded(),
    import("../components/optimizacion/optimizacionHistoryStore.js"),
    import("../components/optimizacion/optimizacionPanel.js"),
    import("../components/optimizacion/optimizacionReport.js")
  ])
);
