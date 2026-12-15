/**
 * HormigónIA V2 - Módulo Estudio de Suelo / Geotecnia
 * Adaptado al flujo standalone / localStorage con trazabilidad permanente:
 * - Sondeo Dinámico DCP (ASTM D6951)
 * - Clasificación de Suelos USCS / AASHTO (IRAM 10507 / 10505 / ASTM D2487)
 * - Compactación Proctor y Cono de Arena (IRAM 10511/12 / IRAM 10536)
 * - Control de Recepción de Hormigón Fresco (IRAM 1536 / 1534 / 1666)
 * - Historial local permanente (sin eliminación) + Respaldo JSON + Reporte Imprimible
 */

const GEOTECNIA_STORE_KEY = "hormigonmix_geotecnia_store_v1";

let dcpReadingsState = [
    { blows: 0, penetration_mm: 0.0 },
    { blows: 5, penetration_mm: 75.0 },
    { blows: 10, penetration_mm: 150.0 },
    { blows: 20, penetration_mm: 220.0 },
    { blows: 35, penetration_mm: 290.0 },
    { blows: 50, penetration_mm: 350.0 }
];

let geotecniaStore = {
    nextDcpId: 1,
    nextSoilId: 1,
    nextFreshId: 1,
    dcpSurveys: [],
    soilSamples: [],
    freshLogs: []
};

let lastDcpResult = null;
let lastSoilResult = null;
let lastProctorResult = null;
let lastSandConeResult = null;
let lastFreshConcreteResult = null;
let lastSavedDcpCode = null;
let lastSavedSoilCode = null;
let freshSyncDirty = false;

let dcpChartInstance = null;
let proctorChartInstance = null;
let isGeotecniaInitialized = false;

function geoToast(msg, type = "info") {
    if (typeof showToast === "function") {
        showToast(msg, type);
    } else {
        console.log(`[${type}] ${msg}`);
    }
}

function getGeoThemeColors() {
    const isLight = document.documentElement.classList.contains("light-mode");
    return {
        text: isLight ? "#0f172a" : "#e5e7eb",
        muted: isLight ? "#475569" : "#9ca3af",
        grid: isLight ? "rgba(15, 23, 42, 0.1)" : "rgba(255, 255, 255, 0.08)",
        axis: isLight ? "rgba(15, 23, 42, 0.35)" : "rgba(255, 255, 255, 0.25)",
        zoneLabel: isLight ? "rgba(15, 23, 42, 0.45)" : "rgba(255, 255, 255, 0.38)"
    };
}

function loadGeotecniaStore() {
    try {
        const raw = localStorage.getItem(GEOTECNIA_STORE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
            geotecniaStore = {
                nextDcpId: Math.max(1, parseInt(parsed.nextDcpId, 10) || 1),
                nextSoilId: Math.max(1, parseInt(parsed.nextSoilId, 10) || 1),
                nextFreshId: Math.max(1, parseInt(parsed.nextFreshId, 10) || 1),
                dcpSurveys: Array.isArray(parsed.dcpSurveys) ? parsed.dcpSurveys : [],
                soilSamples: Array.isArray(parsed.soilSamples) ? parsed.soilSamples : [],
                freshLogs: Array.isArray(parsed.freshLogs) ? parsed.freshLogs : []
            };
        }
    } catch (e) { /* ignore storage errors */ }
}

function saveGeotecniaStore() {
    try {
        localStorage.setItem(GEOTECNIA_STORE_KEY, JSON.stringify(geotecniaStore));
    } catch (e) { /* ignore quota errors */ }
}

function formatGeoCode(prefix, num) {
    return `${prefix}-${String(Math.max(1, parseInt(num, 10) || 1)).padStart(4, "0")}`;
}

function initGeotecniaModule() {
    loadGeotecniaStore();
    if (!isGeotecniaInitialized) {
        isGeotecniaInitialized = true;
        setupGeoSubtabsNavigation();
        setupDcpHandlers();
        setupSoilHandlers();
        setupProctorHandlers();
        setupFreshConcreteHandlers();
        setupGeoHistoryHandlers();

        renderDcpTable();
        updateSoilSieveCalculations();
        updateFreshConcreteDates();
        loadGeotechHistory();
    } else {
        if (dcpChartInstance) dcpChartInstance.resize();
        if (proctorChartInstance) proctorChartInstance.resize();
        if (lastSoilResult) {
            drawPlasticityChart(lastSoilResult.atterberg?.limite_liquido || 32, lastSoilResult.atterberg?.indice_plasticidad || 13.5);
        }
        loadGeotechHistory();
    }
}

// -----------------------------------------------------------------------------
// 1. SUB-TAB NAVIGATION
// -----------------------------------------------------------------------------
function setupGeoSubtabsNavigation() {
    const subtabs = [
        { btn: "btnSubtabDcp", content: "subtab-content-dcp" },
        { btn: "btnSubtabUscs", content: "subtab-content-uscs" },
        { btn: "btnSubtabProctor", content: "subtab-content-proctor" },
        { btn: "btnSubtabHistorialGeo", content: "subtab-content-historial-geo" }
    ];

    subtabs.forEach(item => {
        const btn = document.getElementById(item.btn);
        if (!btn) return;
        btn.addEventListener("click", () => {
            document.querySelectorAll(".subtab-geo-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");

            document.querySelectorAll(".subtab-geo-content").forEach(c => {
                c.style.display = "none";
            });
            const targetContent = document.getElementById(item.content);
            if (targetContent) targetContent.style.display = "block";

            if (item.btn === "btnSubtabUscs") {
                const ll = lastSoilResult ? (lastSoilResult.atterberg?.limite_liquido || 0) : 0;
                const ip = lastSoilResult ? (lastSoilResult.atterberg?.indice_plasticidad || 0) : 0;
                setTimeout(() => drawPlasticityChart(ll, ip), 50);
            } else if (item.btn === "btnSubtabDcp" && dcpChartInstance) {
                setTimeout(() => dcpChartInstance.resize(), 50);
            } else if (item.btn === "btnSubtabProctor" && proctorChartInstance) {
                setTimeout(() => proctorChartInstance.resize(), 50);
            } else if (item.btn === "btnSubtabHistorialGeo") {
                loadGeotechHistory();
            }
        });
    });
}

// -----------------------------------------------------------------------------
// 2. SONDEO DINÁMICO DCP (ASTM D6951)
// -----------------------------------------------------------------------------
function setupDcpHandlers() {
    document.querySelectorAll(".btn-quick-blow").forEach(btn => {
        btn.addEventListener("click", () => {
            const addBlows = parseInt(btn.getAttribute("data-blows"), 10) || 1;
            const inputBlows = document.getElementById("inputDcpBlows");
            if (!inputBlows) return;
            const lastBlow = dcpReadingsState.length ? dcpReadingsState[dcpReadingsState.length - 1].blows : 0;
            const currentBlows = parseInt(inputBlows.value, 10);
            inputBlows.value = (isNaN(currentBlows) ? lastBlow : currentBlows) + addBlows;
            document.getElementById("inputDcpPenMm")?.focus();
        });
    });

    document.getElementById("btnAddDcpReading")?.addEventListener("click", () => {
        const blows = parseInt(document.getElementById("inputDcpBlows")?.value, 10);
        const pen = parseFloat(document.getElementById("inputDcpPenMm")?.value);

        if (isNaN(blows) || isNaN(pen)) {
            geoToast("Ingresá tanto los golpes acumulados como la penetración en mm.", "warning");
            return;
        }

        dcpReadingsState.push({ blows, penetration_mm: pen });
        dcpReadingsState.sort((a, b) => a.blows - b.blows);
        renderDcpTable();

        const inBlows = document.getElementById("inputDcpBlows");
        const inPen = document.getElementById("inputDcpPenMm");
        if (inBlows) inBlows.value = blows + 5;
        if (inPen) {
            inPen.value = "";
            inPen.focus();
        }
    });

    document.getElementById("btnLoadDcpExample")?.addEventListener("click", () => {
        dcpReadingsState = [
            { blows: 0, penetration_mm: 0.0 },
            { blows: 5, penetration_mm: 75.0 },
            { blows: 10, penetration_mm: 150.0 },
            { blows: 20, penetration_mm: 220.0 },
            { blows: 35, penetration_mm: 290.0 },
            { blows: 50, penetration_mm: 350.0 },
            { blows: 70, penetration_mm: 410.0 }
        ];
        renderDcpTable();
        geoToast("Ejemplo DCP cargado.", "info");
    });

    document.getElementById("btnClearDcpReadings")?.addEventListener("click", () => {
        dcpReadingsState = [{ blows: 0, penetration_mm: 0.0 }];
        renderDcpTable();
        const sec = document.getElementById("dcpResultsSection");
        if (sec) sec.style.display = "none";
        lastDcpResult = null;
        geoToast("Lecturas DCP reiniciadas.", "info");
    });

    document.getElementById("btnProcessDcp")?.addEventListener("click", processDcpSurvey);
    document.getElementById("btnSaveDcp")?.addEventListener("click", saveDcpSurvey);
}

function renderDcpTable() {
    const tbody = document.getElementById("bodyDcpReadings");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (dcpReadingsState.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="color: var(--text-muted); padding: 12px;">Sin lecturas agregadas. Ingresá los primeros golpes arriba.</td></tr>`;
        return;
    }

    for (let i = 0; i < dcpReadingsState.length; i++) {
        const curr = dcpReadingsState[i];
        let deltaBlows = "-";
        let deltaPen = "-";
        let dpi = "-";

        if (i > 0) {
            const prev = dcpReadingsState[i - 1];
            const dB = curr.blows - prev.blows;
            const dP = curr.penetration_mm - prev.penetration_mm;
            deltaBlows = dB;
            deltaPen = dP.toFixed(1);
            dpi = dB > 0 ? (dP / dB).toFixed(2) : "-";
        }

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>#${i + 1}</strong></td>
            <td><input type="number" class="table-input dcp-row-blows" data-idx="${i}" value="${curr.blows}" style="width: 70px; text-align: center;"></td>
            <td><input type="number" class="table-input dcp-row-pen" data-idx="${i}" value="${curr.penetration_mm}" step="0.1" style="width: 80px; text-align: center; color: var(--accent); font-weight: bold;"></td>
            <td>${deltaBlows}</td>
            <td>${deltaPen}</td>
            <td style="color: var(--primary); font-weight: bold;">${dpi}</td>
            <td>
                <button type="button" class="btn btn-secondary btn-xs btn-delete-dcp-row" data-idx="${i}" style="color: #ef4444; border-color: rgba(239,68,68,0.3);">✖</button>
            </td>
        `;
        tbody.appendChild(tr);
    }

    tbody.querySelectorAll(".dcp-row-blows").forEach(input => {
        input.addEventListener("change", (e) => {
            const idx = parseInt(e.target.getAttribute("data-idx"), 10);
            dcpReadingsState[idx].blows = parseInt(e.target.value, 10) || 0;
            renderDcpTable();
        });
    });
    tbody.querySelectorAll(".dcp-row-pen").forEach(input => {
        input.addEventListener("change", (e) => {
            const idx = parseInt(e.target.getAttribute("data-idx"), 10);
            dcpReadingsState[idx].penetration_mm = parseFloat(e.target.value) || 0.0;
            renderDcpTable();
        });
    });
    tbody.querySelectorAll(".btn-delete-dcp-row").forEach(btn => {
        btn.addEventListener("click", () => {
            const idx = parseInt(btn.getAttribute("data-idx"), 10);
            dcpReadingsState.splice(idx, 1);
            renderDcpTable();
        });
    });
}

function calcCbrLocal(dpi, hammerMass = 8.0, soilType = "general") {
    if (dpi <= 0) return 100.0;
    const dpiEff = hammerMass >= 7.0 ? dpi : dpi / 2.0;
    let cbr = 100.0;
    if (soilType === "clay_plastic") {
        cbr = 1.0 / Math.pow(0.017019 * dpiEff, 2);
    } else if (soilType === "sand") {
        cbr = 245.0 / Math.pow(dpiEff, 1.12);
    } else {
        cbr = 292.0 / Math.pow(dpiEff, 1.12);
    }
    return Math.max(0.5, Math.min(100.0, cbr));
}

function calcSigmaAdmLocal(cbr) {
    if (cbr <= 0) return 0.2;
    return Math.max(0.3, Math.min(3.5, 0.075 * cbr));
}

function classifySubgradeLocal(cbr) {
    if (cbr < 3) return "Muy mala (Inadecuada, requiere estabilización o reemplazo)";
    if (cbr < 6) return "Pobre a Regular (Apta para subbase tratada o fundación liviana)";
    if (cbr < 10) return "Buena (Adecuada para subrasante vial y plateas residenciales)";
    if (cbr < 20) return "Muy Buena (Excelente estrato de soporte / subbase granular)";
    return "Excelente (Estrato granular de alta capacidad portante)";
}

function consolidateStratumLocal(items, num) {
    const zFrom = items[0].depth_from_mm / 1000.0;
    const zTo = items[items.length - 1].depth_to_mm / 1000.0;
    const totPen = items.reduce((s, x) => s + x.delta_pen_mm, 0);
    const totBlows = items.reduce((s, x) => s + x.delta_blows, 0);
    const dpiAvg = totBlows > 0 ? totPen / totBlows : 0;
    const cbrAvg = calcCbrLocal(dpiAvg);
    const sigmaAdm = calcSigmaAdmLocal(cbrAvg);
    let desc = "Estrato denso / muy firme";
    if (cbrAvg < 3) desc = "Estrato blando / compresible";
    else if (cbrAvg < 7) desc = "Estrato de consistencia media";
    else if (cbrAvg < 15) desc = "Estrato firme / compactado";
    return {
        numero: num,
        profundidad_desde_m: Number(zFrom.toFixed(3)),
        profundidad_hasta_m: Number(zTo.toFixed(3)),
        espesor_m: Number((zTo - zFrom).toFixed(3)),
        dpi_medio_mm_golpe: Number(dpiAvg.toFixed(2)),
        cbr_pct: Number(cbrAvg.toFixed(1)),
        sigma_adm_kg_cm2: Number(sigmaAdm.toFixed(2)),
        descripcion: desc
    };
}

function processDcpLocally(payload) {
    const readings = [...payload.readings].sort((a, b) => (a.blows || 0) - (b.blows || 0));
    if (readings.length < 2) throw new Error("Se requieren al menos 2 lecturas.");
    const hammer = payload.hammer_mass_kg || 8.0;
    const soilType = payload.soil_type || "general";
    const totPen = readings[readings.length - 1].penetration_mm - readings[0].penetration_mm;
    const totBlows = readings[readings.length - 1].blows - readings[0].blows;
    if (totBlows <= 0 || totPen <= 0) throw new Error("Golpes y penetración deben ser crecientes.");

    const intervals = [];
    for (let i = 1; i < readings.length; i++) {
        const dB = readings[i].blows - readings[i - 1].blows;
        const dP = readings[i].penetration_mm - readings[i - 1].penetration_mm;
        if (dB <= 0) continue;
        const dpi = dP / dB;
        const cbr = calcCbrLocal(dpi, hammer, soilType);
        const sigma = calcSigmaAdmLocal(cbr);
        intervals.push({
            depth_from_mm: readings[i - 1].penetration_mm,
            depth_to_mm: readings[i].penetration_mm,
            depth_mid_m: Number(((readings[i - 1].penetration_mm + readings[i].penetration_mm) / 2000.0).toFixed(3)),
            delta_blows: dB,
            delta_pen_mm: Number(dP.toFixed(1)),
            dpi_mm_blow: Number(dpi.toFixed(2)),
            cbr_pct: Number(cbr.toFixed(1)),
            sigma_adm_kg_cm2: Number(sigma.toFixed(2)),
            sigma_adm_kpa: Number((sigma * 98.07).toFixed(1)),
            k30_kg_cm3: cbr > 0 ? Number((1.2 * Math.pow(cbr, 0.77)).toFixed(2)) : 0.5
        });
    }

    const estratos = [];
    if (intervals.length > 0) {
        let cur = [intervals[0]];
        for (let i = 1; i < intervals.length; i++) {
            const relDiff = Math.abs(intervals[i].dpi_mm_blow - cur[cur.length - 1].dpi_mm_blow) / Math.max(cur[cur.length - 1].dpi_mm_blow, 0.01);
            if (relDiff > 0.45) {
                estratos.push(consolidateStratumLocal(cur, estratos.length + 1));
                cur = [intervals[i]];
            } else {
                cur.push(intervals[i]);
            }
        }
        estratos.push(consolidateStratumLocal(cur, estratos.length + 1));
    }

    const dpiAvg = totPen / totBlows;
    const cbrAvg = calcCbrLocal(dpiAvg, hammer, soilType);
    const sigmaAvg = calcSigmaAdmLocal(cbrAvg);

    return {
        resumen: {
            profundidad_total_m: Number((totPen / 1000.0).toFixed(3)),
            golpes_totales: totBlows,
            dpi_medio_mm_golpe: Number(dpiAvg.toFixed(2)),
            cbr_medio_pct: Number(cbrAvg.toFixed(1)),
            sigma_adm_medio_kg_cm2: Number(sigmaAvg.toFixed(2)),
            calificacion_subrasante: classifySubgradeLocal(cbrAvg)
        },
        intervalos: intervals,
        estratos: estratos
    };
}

async function processDcpSurvey() {
    if (dcpReadingsState.length < 2) {
        geoToast("Se requieren al menos 2 lecturas para procesar el sondeo DCP.", "warning");
        return null;
    }

    const hammerMass = parseFloat(document.getElementById("selectDcpHammerMass")?.value) || 8.0;
    const soilType = document.getElementById("selectDcpSoilType")?.value || "general";
    const payload = {
        readings: dcpReadingsState,
        hammer_mass_kg: hammerMass,
        soil_type: soilType
    };

    const btn = document.getElementById("btnProcessDcp");
    if (btn) btn.innerText = "⏳ Procesando...";

    try {
        try {
            const res = await fetch("/api/geotecnia/dcp/calcular", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            lastDcpResult = data.data;
        } catch (fetchErr) {
            lastDcpResult = processDcpLocally(payload);
        }
        lastSavedDcpCode = null;
        displayDcpResults(lastDcpResult);
        return lastDcpResult;
    } catch (err) {
        lastDcpResult = null;
        geoToast(`Error en ensayo DCP: ${err.message}`, "error");
        return null;
    } finally {
        if (btn) btn.innerText = "⚡ Procesar Sondeo y Estratos";
    }
}

function displayDcpResults(res) {
    const sec = document.getElementById("dcpResultsSection");
    if (sec) sec.style.display = "block";

    document.getElementById("kpiDcpDepth").innerText = res.resumen.profundidad_total_m.toFixed(2);
    document.getElementById("kpiDcpBlows").innerText = res.resumen.golpes_totales;
    document.getElementById("kpiDcpDpi").innerText = res.resumen.dpi_medio_mm_golpe.toFixed(2);
    document.getElementById("kpiDcpCbr").innerText = res.resumen.cbr_medio_pct.toFixed(1) + "%";
    document.getElementById("kpiDcpSigma").innerText = res.resumen.sigma_adm_medio_kg_cm2.toFixed(2);

    const k30Val = (1.2 * Math.pow(res.resumen.cbr_medio_pct, 0.77)).toFixed(2);
    document.getElementById("kpiDcpK30").innerText = k30Val;
    document.getElementById("textDcpAptitude").innerText = "Aptitud Subrasante: " + res.resumen.calificacion_subrasante;

    const tbodyStrata = document.getElementById("bodyDcpStrata");
    if (tbodyStrata && res.estratos) {
        tbodyStrata.innerHTML = "";
        res.estratos.forEach(e => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>Estrato #${e.numero}</strong></td>
                <td>${e.profundidad_desde_m.toFixed(2)} - ${e.profundidad_hasta_m.toFixed(2)}</td>
                <td>${e.espesor_m.toFixed(2)}</td>
                <td style="color: #10b981; font-weight: bold;">${e.cbr_pct.toFixed(1)}%</td>
                <td style="color: #f59e0b; font-weight: bold;">${e.sigma_adm_kg_cm2.toFixed(2)}</td>
                <td style="text-align: left; font-size: 0.7rem;">${e.descripcion}</td>
            `;
            tbodyStrata.appendChild(tr);
        });
    }

    renderDcpChart(res.intervalos || []);
}

function renderDcpChart(intervals) {
    const ctx = document.getElementById("chartDcpProfile");
    if (!ctx || typeof Chart === "undefined") return;
    if (dcpChartInstance) dcpChartInstance.destroy();

    const theme = getGeoThemeColors();
    const labels = intervals.map(item => item.depth_mid_m.toFixed(2) + " m");
    const dataCbr = intervals.map(item => item.cbr_pct);
    const dataSigma = intervals.map(item => Number((item.sigma_adm_kg_cm2 * 10).toFixed(1)));

    dcpChartInstance = new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "CBR In Situ (%)",
                    data: dataCbr,
                    borderColor: "#10b981",
                    backgroundColor: "rgba(16, 185, 129, 0.15)",
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.2,
                    pointRadius: 4,
                    pointBackgroundColor: "#10b981"
                },
                {
                    label: "Tensión Admisible x10 (kg/cm²)",
                    data: dataSigma,
                    borderColor: "#f59e0b",
                    borderWidth: 2,
                    borderDash: [5, 5],
                    fill: false,
                    tension: 0.2,
                    pointRadius: 3
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    title: { display: true, text: "Profundidad Media del Sondeo", color: theme.muted },
                    grid: { color: theme.grid },
                    ticks: { color: theme.muted }
                },
                y: {
                    title: { display: true, text: "CBR (%)", color: theme.muted },
                    grid: { color: theme.grid },
                    ticks: { color: theme.muted },
                    beginAtZero: true
                }
            },
            plugins: {
                legend: { labels: { color: theme.text } }
            }
        }
    });
}

async function saveDcpSurvey() {
    if (!lastDcpResult) {
        await processDcpSurvey();
        if (!lastDcpResult) return null;
    }

    const code = formatGeoCode("DCP", geotecniaStore.nextDcpId++);
    const projectName = document.getElementById("inputDcpProject")?.value.trim() || "Estudio Geotécnico";
    const pointCode = document.getElementById("inputDcpPointCode")?.value.trim() || "P-01";
    const operator = document.getElementById("inputDcpOperator")?.value.trim() || "Operador Local";
    const hammerMass = parseFloat(document.getElementById("selectDcpHammerMass")?.value) || 8.0;
    const soilType = document.getElementById("selectDcpSoilType")?.value || "general";

    const record = {
        code,
        createdAt: new Date().toISOString(),
        project_name: projectName,
        point_code: pointCode,
        operator,
        hammer_mass_kg: hammerMass,
        soil_type: soilType,
        raw_readings: JSON.parse(JSON.stringify(dcpReadingsState)),
        result: JSON.parse(JSON.stringify(lastDcpResult)),
        archived: false
    };

    geotecniaStore.dcpSurveys.push(record);
    saveGeotecniaStore();
    lastSavedDcpCode = code;
    loadGeotechHistory();
    geoToast(`Sondeo ${code} (${pointCode}) guardado en historial local.`, "success");
    return record;
}

// -----------------------------------------------------------------------------
// 3. CLASIFICACIÓN DE SUELOS USCS / AASHTO (IRAM 10507 / ASTM D2487)
// -----------------------------------------------------------------------------
function setupSoilHandlers() {
    document.querySelectorAll(".soil-sieve-ret").forEach(input => {
        input.addEventListener("input", updateSoilSieveCalculations);
    });
    document.getElementById("inputSoilDryMass")?.addEventListener("input", updateSoilSieveCalculations);
    document.getElementById("inputQuickLL")?.addEventListener("input", updateQuickIp);
    document.getElementById("inputQuickLP")?.addEventListener("input", updateQuickIp);

    document.getElementById("btnLoadSoilExample")?.addEventListener("click", () => {
        const values = [0, 0, 0, 15, 25, 40, 70, 120];
        document.querySelectorAll(".soil-sieve-ret").forEach((inp, idx) => {
            if (idx < values.length) inp.value = values[idx];
        });
        document.getElementById("inputSoilDryMass").value = "500.0";
        document.getElementById("inputQuickLL").value = "32.0";
        document.getElementById("inputQuickLP").value = "18.5";
        updateSoilSieveCalculations();
        updateQuickIp();
        geoToast("Muestra de arcilla cargada.", "info");
    });

    document.getElementById("btnClassifySoil")?.addEventListener("click", classifySoilSample);
    document.getElementById("btnSaveSoilSample")?.addEventListener("click", saveSoilSample);
}

function updateQuickIp() {
    const ll = parseFloat(document.getElementById("inputQuickLL")?.value) || 0.0;
    const lp = parseFloat(document.getElementById("inputQuickLP")?.value) || 0.0;
    const ip = Math.max(0.0, ll - lp);
    const el = document.getElementById("displayQuickIP");
    if (el) el.innerText = ip.toFixed(1) + "%";
}

function updateSoilSieveCalculations() {
    const totalMass = Math.max(0.1, parseFloat(document.getElementById("inputSoilDryMass")?.value) || 500.0);
    const rows = document.querySelectorAll("#bodySoilSieves tr");
    let retAcum = 0.0;

    rows.forEach(tr => {
        const retG = parseFloat(tr.querySelector(".soil-sieve-ret")?.value) || 0.0;
        retAcum += retG;
        const retAcumPct = (retAcum / totalMass) * 100.0;
        const passPct = Math.max(0.0, Math.min(100.0, 100.0 - retAcumPct));
        const tdRetAcum = tr.querySelector(".ret-acum");
        const tdPassing = tr.querySelector(".passing");
        if (tdRetAcum) tdRetAcum.innerText = retAcumPct.toFixed(1) + "%";
        if (tdPassing) tdPassing.innerText = passPct.toFixed(1) + "%";
    });
}

function getSoilSievesPayload() {
    const sieves = [];
    document.querySelectorAll("#bodySoilSieves tr").forEach(tr => {
        const name = tr.cells[0].innerText.trim();
        const opening = parseFloat(tr.getAttribute("data-opening")) || 0.0;
        const ret = parseFloat(tr.querySelector(".soil-sieve-ret")?.value) || 0.0;
        sieves.push({ sieve_name: name, opening_mm: opening, retained_g: ret });
    });
    return sieves;
}

function classifySoilLocally(payload) {
    const totalMass = Math.max(0.1, payload.total_dry_mass_g || 500.0);
    const sorted = [...payload.tamices].sort((a, b) => b.opening_mm - a.opening_mm);
    let retAcum = 0;
    let p4 = 100, p10 = 100, p40 = 100, p200 = 50;

    sorted.forEach(s => {
        retAcum += s.retained_g;
        const passing = Math.max(0, Math.min(100, 100 - (retAcum / totalMass) * 100));
        if (Math.abs(s.opening_mm - 4.75) < 0.1) p4 = passing;
        if (Math.abs(s.opening_mm - 2.00) < 0.1) p10 = passing;
        if (Math.abs(s.opening_mm - 0.425) < 0.05) p40 = passing;
        if (Math.abs(s.opening_mm - 0.075) < 0.02) p200 = passing;
    });

    const ll = payload.liquid_limit || 0;
    const lp = payload.plastic_limit || 0;
    const ip = Math.max(0, ll - lp);
    const esNp = lp >= ll || ll === 0;
    const lineA = ll >= 20 ? 0.73 * (ll - 20) : 0;
    const overA = ip >= lineA && !esNp;

    const pctGrava = 100 - p4;
    const pctArena = p4 - p200;

    let symbol = "CL", desc = "Arcilla inorgánica de baja plasticidad";
    if (p200 >= 50) {
        if (ll >= 50) {
            symbol = overA ? "CH" : "MH";
            desc = overA ? "Arcilla inorgánica de alta plasticidad" : "Limo elástico de alta plasticidad";
        } else if (ip >= 4 && ip <= 7 && overA) {
            symbol = "CL-ML";
            desc = "Arcilla limosa de baja plasticidad";
        } else {
            symbol = (ip > 7 && overA) ? "CL" : "ML";
            desc = (ip > 7 && overA) ? "Arcilla inorgánica de baja plasticidad" : "Limo inorgánico de baja plasticidad";
        }
    } else if (pctGrava > pctArena) {
        if (p200 < 5) {
            symbol = "GP";
            desc = "Grava limpia pobremente graduada";
        } else {
            symbol = (ip > 7 && overA) ? "GC" : "GM";
            desc = (ip > 7 && overA) ? "Grava arcillosa" : "Grava limosa";
        }
    } else {
        if (p200 < 5) {
            symbol = "SP";
            desc = "Arena limpia pobremente graduada";
        } else {
            symbol = (ip > 7 && overA) ? "SC" : "SM";
            desc = (ip > 7 && overA) ? "Arena arcillosa" : "Arena limosa";
        }
    }

    let aashtoSym = "A-4 (0)", aashtoGi = 0;
    if (p200 <= 35) {
        if (p200 <= 15 && p40 <= 30 && p10 <= 50) aashtoSym = "A-1-a";
        else if (p200 <= 25 && p40 <= 50) aashtoSym = "A-1-b";
        else if (p200 <= 10 && p40 >= 51 && esNp) aashtoSym = "A-3";
        else if (ll <= 40) aashtoSym = ip <= 10 ? "A-2-4" : "A-2-6";
        else aashtoSym = ip <= 10 ? "A-2-5" : "A-2-7";
    } else {
        aashtoGi = Math.max(0, Math.round((p200 - 35) * (0.2 + 0.005 * (ll - 40)) + 0.01 * (p200 - 15) * (ip - 10)));
        if (ll <= 40) aashtoSym = `${ip <= 10 ? "A-4" : "A-6"} (${aashtoGi})`;
        else if (ip <= ll - 30) aashtoSym = `A-7-5 (${aashtoGi})`;
        else aashtoSym = `${ip > 10 ? "A-7-6" : "A-5"} (${aashtoGi})`;
    }

    return {
        granulometria: {
            fracciones: {
                grava_pct: Number(pctGrava.toFixed(2)),
                arena_pct: Number(pctArena.toFixed(2)),
                finos_no200_pct: Number(p200.toFixed(2))
            }
        },
        atterberg: {
            limite_liquido: ll,
            limite_plastico: lp,
            indice_plasticidad: ip
        },
        clasificacion: {
            uscs: { simbolo: symbol, descripcion: desc },
            aashto: { simbolo: aashtoSym, indice_grupo: aashtoGi }
        }
    };
}

async function classifySoilSample() {
    const totalDryMass = parseFloat(document.getElementById("inputSoilDryMass")?.value) || 500.0;
    const sieves = getSoilSievesPayload();
    const ll = parseFloat(document.getElementById("inputQuickLL")?.value) || 0.0;
    const lp = parseFloat(document.getElementById("inputQuickLP")?.value) || 0.0;
    const payload = {
        tamices: sieves,
        total_dry_mass_g: totalDryMass,
        liquid_limit: ll,
        plastic_limit: lp
    };

    try {
        try {
            const res = await fetch("/api/geotecnia/suelos/clasificar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            lastSoilResult = await res.json();
        } catch (fetchErr) {
            lastSoilResult = classifySoilLocally(payload);
        }
        lastSavedSoilCode = null;
        displaySoilResults(lastSoilResult);
        return lastSoilResult;
    } catch (err) {
        lastSoilResult = null;
        geoToast(`Error clasificando suelo: ${err.message}`, "error");
        return null;
    }
}

function displaySoilResults(res) {
    const uscs = res.clasificacion.uscs;
    const aashto = res.clasificacion.aashto;
    const frac = res.granulometria.fracciones;

    document.getElementById("badgeUscsSymbol").innerText = uscs.simbolo;
    document.getElementById("textUscsDesc").innerText = uscs.descripcion;
    document.getElementById("badgeAashtoSymbol").innerText = aashto.simbolo;

    document.getElementById("kpiSoilGravel").innerText = frac.grava_pct.toFixed(1) + "%";
    document.getElementById("kpiSoilSand").innerText = frac.arena_pct.toFixed(1) + "%";
    document.getElementById("kpiSoilFines").innerText = frac.finos_no200_pct.toFixed(1) + "%";

    const ll = res.atterberg.limite_liquido;
    const ip = res.atterberg.indice_plasticidad;
    const lineA = 0.73 * (ll - 20.0);
    const pos = ip >= lineA ? "Sobre Línea A (Arcilla)" : "Bajo Línea A (Limo)";
    document.getElementById("textCasagrandePosition").innerText = `${pos} | LL=${ll}%, IP=${ip}%`;

    drawPlasticityChart(ll, ip);
}

function drawPlasticityChart(ll = 32.0, ip = 13.5) {
    const canvas = document.getElementById("chartPlasticityCasagrande");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const theme = getGeoThemeColors();
    const w = canvas.width = canvas.parentElement.clientWidth || 340;
    const h = canvas.height = canvas.parentElement.clientHeight || 210;
    ctx.clearRect(0, 0, w, h);

    const mLeft = 40, mRight = 20, mTop = 20, mBottom = 30;
    const graphW = w - mLeft - mRight;
    const graphH = h - mTop - mBottom;
    const mapX = (valLL) => mLeft + (valLL / 100.0) * graphW;
    const mapY = (valIP) => mTop + graphH - (valIP / 60.0) * graphH;

    ctx.strokeStyle = theme.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mLeft, mTop);
    ctx.lineTo(mLeft, mTop + graphH);
    ctx.lineTo(mLeft + graphW, mTop + graphH);
    ctx.stroke();

    ctx.strokeStyle = theme.grid;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mapX(50), mTop);
    ctx.lineTo(mapX(50), mTop + graphH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = theme.zoneLabel;
    ctx.font = "10px Outfit, sans-serif";
    ctx.fillText("LL=50", mapX(50) - 15, mTop + 12);
    ctx.fillText("CL", mapX(30), mapY(25));
    ctx.fillText("CH", mapX(70), mapY(42));
    ctx.fillText("ML", mapX(35), mapY(8));
    ctx.fillText("MH", mapX(75), mapY(15));

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mapX(20), mapY(0));
    ctx.lineTo(mapX(100), mapY(0.73 * (100 - 20)));
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.fillText("Línea A", mapX(80), mapY(0.73 * 60) - 5);

    ctx.strokeStyle = "rgba(244, 63, 94, 0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mapX(8), mapY(0));
    ctx.lineTo(mapX(74), mapY(0.9 * (74 - 8)));
    ctx.stroke();

    if (ll > 0 || ip > 0) {
        const ptX = mapX(Math.min(100, Math.max(0, ll)));
        const ptY = mapY(Math.min(60, Math.max(0, ip)));
        ctx.fillStyle = "rgba(16, 185, 129, 0.3)";
        ctx.beginPath();
        ctx.arc(ptX, ptY, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#10b981";
        ctx.beginPath();
        ctx.arc(ptX, ptY, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = theme.text;
        ctx.font = "bold 11px Outfit, sans-serif";
        ctx.fillText(`Muestra (${ll.toFixed(1)}, ${ip.toFixed(1)})`, ptX + 8, ptY - 4);
    }
}

async function saveSoilSample() {
    if (!lastSoilResult) {
        await classifySoilSample();
        if (!lastSoilResult) return null;
    }

    const code = formatGeoCode("SUELO", geotecniaStore.nextSoilId++);
    const sampleCode = document.getElementById("inputSoilSampleCode")?.value.trim() || "M-01";
    const natMoist = parseFloat(document.getElementById("inputSoilMoistureNat")?.value) || 0.0;
    const projectName = document.getElementById("inputDcpProject")?.value.trim() || "Estudio Geotécnico";
    const totalDryMass = parseFloat(document.getElementById("inputSoilDryMass")?.value) || 500.0;

    const record = {
        code,
        createdAt: new Date().toISOString(),
        project_name: projectName,
        sample_code: sampleCode,
        moisture_natural: natMoist,
        total_dry_mass_g: totalDryMass,
        tamices: getSoilSievesPayload(),
        result: JSON.parse(JSON.stringify(lastSoilResult)),
        archived: false
    };

    geotecniaStore.soilSamples.push(record);
    saveGeotecniaStore();
    lastSavedSoilCode = code;
    loadGeotechHistory();
    geoToast(`Muestra ${code} (${lastSoilResult.clasificacion.uscs.simbolo}) guardada en historial.`, "success");
    return record;
}

// -----------------------------------------------------------------------------
// 4. COMPACTACIÓN PROCTOR & CONO DE ARENA (IRAM 10511/12 / 10536)
// -----------------------------------------------------------------------------
function setupProctorHandlers() {
    document.getElementById("btnAddProctorRow")?.addEventListener("click", () => {
        const tbody = document.getElementById("bodyProctorPoints");
        if (!tbody) return;
        const tr = document.createElement("tr");
        const count = tbody.querySelectorAll("tr").length + 1;
        tr.innerHTML = `
            <td>${count}</td>
            <td><input type="number" class="table-input proc-w" value="" step="0.1" style="width:70px; text-align:center;"></td>
            <td><input type="number" class="table-input proc-d" value="" step="0.01" style="width:70px; text-align:center;"></td>
            <td><button type="button" class="btn btn-secondary btn-xs btn-remove-row">✖</button></td>
        `;
        tbody.appendChild(tr);
        tr.querySelector(".btn-remove-row")?.addEventListener("click", () => tr.remove());
    });

    document.querySelectorAll(".btn-remove-row").forEach(btn => {
        btn.addEventListener("click", (e) => e.target.closest("tr")?.remove());
    });

    document.getElementById("btnLoadProctorExample")?.addEventListener("click", () => {
        const data = [
            { w: 8.0, d: 1.78 },
            { w: 10.0, d: 1.88 },
            { w: 12.0, d: 1.95 },
            { w: 14.0, d: 1.91 },
            { w: 16.0, d: 1.81 }
        ];
        const tbody = document.getElementById("bodyProctorPoints");
        if (!tbody) return;
        tbody.innerHTML = "";
        data.forEach((p, idx) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td>${idx + 1}</td>
                <td><input type="number" class="table-input proc-w" value="${p.w}" step="0.1" style="width:70px; text-align:center;"></td>
                <td><input type="number" class="table-input proc-d" value="${p.d}" step="0.01" style="width:70px; text-align:center;"></td>
                <td><button type="button" class="btn btn-secondary btn-xs btn-remove-row">✖</button></td>
            `;
            tbody.appendChild(tr);
            tr.querySelector(".btn-remove-row")?.addEventListener("click", () => tr.remove());
        });
        geoToast("Puntos Proctor de ejemplo cargados.", "info");
    });

    document.getElementById("btnFitProctor")?.addEventListener("click", fitProctorCurve);
    document.getElementById("btnCalcSandCone")?.addEventListener("click", calculateSandCone);
}

function fitProctorLocally(puntos, tipo) {
    const n = puntos.length;
    let sx = 0, sx2 = 0, sx3 = 0, sx4 = 0, sy = 0, sxy = 0, sx2y = 0;
    puntos.forEach(p => {
        const x = p.moisture_pct, y = p.dry_density_g_cm3;
        sx += x; sx2 += x * x; sx3 += x ** 3; sx4 += x ** 4;
        sy += y; sxy += x * y; sx2y += (x * x) * y;
    });
    const det = sx4 * (sx2 * n - sx * sx) - sx3 * (sx3 * n - sx * sx2) + sx2 * (sx3 * sx - sx2 * sx2);
    if (Math.abs(det) < 1e-9) throw new Error("Puntos colineales en Proctor.");
    const detA = sx2y * (sx2 * n - sx * sx) - sx3 * (sxy * n - sx * sy) + sx2 * (sxy * sx - sx2 * sy);
    const detB = sx4 * (sxy * n - sx * sy) - sx2y * (sx3 * n - sx * sx2) + sx2 * (sx3 * sy - sxy * sx2);
    const detC = sx4 * (sx2 * sy - sxy * sx) - sx3 * (sx3 * sy - sxy * sx2) + sx2y * (sx3 * sx - sx2 * sx2);
    const a = detA / det, b = detB / det, c = detC / det;

    let wOpt, dms;
    if (a >= 0) {
        const mx = puntos.reduce((best, cur) => cur.dry_density_g_cm3 > best.dry_density_g_cm3 ? cur : best, puntos[0]);
        wOpt = mx.moisture_pct;
        dms = mx.dry_density_g_cm3;
    } else {
        wOpt = -b / (2 * a);
        dms = a * wOpt * wOpt + b * wOpt + c;
    }

    const wMin = Math.min(...puntos.map(p => p.moisture_pct)) - 2.0;
    const wMax = Math.max(...puntos.map(p => p.moisture_pct)) + 2.0;
    const step = (wMax - wMin) / 20.0;
    const curva = [], zav = [];
    const gs = 2.65;
    for (let i = 0; i <= 20; i++) {
        const wi = wMin + i * step;
        const gf = a * wi * wi + b * wi + c;
        const gz = gs / (1.0 + (wi * gs / 100.0));
        curva.push({ w: Number(wi.toFixed(2)), dry_density: Number(Math.max(0, gf).toFixed(3)) });
        zav.push({ w: Number(wi.toFixed(2)), zav_density: Number(gz.toFixed(3)) });
    }
    return {
        tipo_ensayo: tipo.toUpperCase(),
        densidad_maxima_seca_dms: Number(dms.toFixed(3)),
        humedad_optima_w_opt: Number(wOpt.toFixed(2)),
        puntos_ensayados: puntos,
        curva_ajustada: curva,
        curva_zav_gs_2_65: zav
    };
}

async function fitProctorCurve() {
    const points = [];
    document.querySelectorAll("#bodyProctorPoints tr").forEach(tr => {
        const w = parseFloat(tr.querySelector(".proc-w")?.value);
        const d = parseFloat(tr.querySelector(".proc-d")?.value);
        if (!isNaN(w) && !isNaN(d)) {
            points.push({ moisture_pct: w, dry_density_g_cm3: d });
        }
    });

    if (points.length < 3) {
        geoToast("Se requieren al menos 3 puntos para ajustar la parábola Proctor.", "warning");
        return null;
    }

    const proctorType = document.getElementById("selectProctorType")?.value || "MODIFICADO";
    try {
        try {
            const res = await fetch("/api/geotecnia/proctor/ajustar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ puntos: points, tipo_ensayo: proctorType })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            lastProctorResult = data.data;
        } catch (fetchErr) {
            lastProctorResult = fitProctorLocally(points, proctorType);
        }

        document.getElementById("kpiProctorDms").innerText = lastProctorResult.densidad_maxima_seca_dms.toFixed(3);
        document.getElementById("kpiProctorWopt").innerText = lastProctorResult.humedad_optima_w_opt.toFixed(1) + "%";
        renderProctorChart(lastProctorResult);
        return lastProctorResult;
    } catch (e) {
        lastProctorResult = null;
        geoToast(`Error en curva Proctor: ${e.message}`, "error");
        return null;
    }
}

function renderProctorChart(res) {
    const ctx = document.getElementById("chartProctorCurve");
    if (!ctx || typeof Chart === "undefined") return;
    if (proctorChartInstance) proctorChartInstance.destroy();

    const theme = getGeoThemeColors();
    const curveData = res.curva_ajustada.map(pt => ({ x: pt.w, y: pt.dry_density }));
    const rawData = res.puntos_ensayados.map(pt => ({ x: pt.moisture_pct, y: pt.dry_density_g_cm3 }));
    const zavData = res.curva_zav_gs_2_65.map(pt => ({ x: pt.w, y: pt.zav_density }));

    proctorChartInstance = new Chart(ctx, {
        type: "line",
        data: {
            datasets: [
                { label: "Curva Proctor Ajustada", data: curveData, borderColor: "#10b981", borderWidth: 2.5, fill: false, tension: 0.3, pointRadius: 0 },
                { label: "Puntos Ensayados", data: rawData, borderColor: "#38bdf8", backgroundColor: "#38bdf8", borderWidth: 0, pointRadius: 6, showLine: false },
                { label: "Curva ZAV (Saturación 100%)", data: zavData, borderColor: "rgba(244, 63, 94, 0.5)", borderDash: [5, 5], borderWidth: 1.5, fill: false, pointRadius: 0 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { type: "linear", title: { display: true, text: "Humedad w (%)", color: theme.muted }, grid: { color: theme.grid }, ticks: { color: theme.muted } },
                y: { title: { display: true, text: "Densidad Seca (g/cm³)", color: theme.muted }, grid: { color: theme.grid }, ticks: { color: theme.muted } }
            },
            plugins: { legend: { labels: { color: theme.text, font: { size: 10 } } } }
        }
    });
}

function calculateSandConeLocally(p) {
    const arenaEnHoyo = (p.arena_inicial_g - p.arena_sobrante_g) - p.constante_cono_g;
    if (arenaEnHoyo <= 0) throw new Error("La masa de arena en el hoyo es negativa.");
    const volHoyo = arenaEnHoyo / p.arena_patron_densidad_g_cm3;
    const densHum = p.suelo_humedo_extraido_g / volHoyo;
    const densSeca = densHum / (1.0 + p.humedad_sitio_pct / 100.0);
    const gc = (densSeca / p.dms_proctor_referencia) * 100.0;
    const ok = gc >= p.exigencia_compactacion_pct;
    return {
        volumen_hoyo_cm3: Number(volHoyo.toFixed(1)),
        densidad_humeda_g_cm3: Number(densHum.toFixed(3)),
        densidad_seca_g_cm3: Number(densSeca.toFixed(3)),
        humedad_sitio_pct: Number(p.humedad_sitio_pct.toFixed(2)),
        dms_proctor_referencia: Number(p.dms_proctor_referencia.toFixed(3)),
        grado_compactacion_pct: Number(gc.toFixed(1)),
        exigencia_compactacion_pct: p.exigencia_compactacion_pct,
        dictamen: ok ? "APROBADO" : "NO CONFORME (Requiere mayor energía de compactación)"
    };
}

async function calculateSandCone() {
    const refDms = lastProctorResult ? lastProctorResult.densidad_maxima_seca_dms : 1.940;
    const payload = {
        arena_patron_densidad_g_cm3: parseFloat(document.getElementById("inputSandDensity")?.value) || 1.42,
        constante_cono_g: parseFloat(document.getElementById("inputSandConeConst")?.value) || 1520.0,
        arena_inicial_g: parseFloat(document.getElementById("inputSandInitial")?.value) || 6000.0,
        arena_sobrante_g: parseFloat(document.getElementById("inputSandRemaining")?.value) || 2100.0,
        suelo_humedo_extraido_g: parseFloat(document.getElementById("inputSoilExtracted")?.value) || 3450.0,
        humedad_sitio_pct: parseFloat(document.getElementById("inputSoilSiteMoisture")?.value) || 11.5,
        dms_proctor_referencia: refDms,
        exigencia_compactacion_pct: parseFloat(document.getElementById("inputReqCompaction")?.value) || 95.0
    };

    try {
        try {
            const res = await fetch("/api/geotecnia/cono-arena/calcular", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            lastSandConeResult = data.data;
        } catch (fetchErr) {
            lastSandConeResult = calculateSandConeLocally(payload);
        }
        displaySandConeResults(lastSandConeResult);
        return lastSandConeResult;
    } catch (e) {
        lastSandConeResult = null;
        geoToast(`Error Cono de Arena: ${e.message}`, "error");
        return null;
    }
}

function displaySandConeResults(res) {
    document.getElementById("displayCompactionPct").innerText = res.grado_compactacion_pct.toFixed(1) + "%";
    document.getElementById("valHoleVol").innerText = res.volumen_hoyo_cm3.toFixed(1) + " cm³";
    document.getElementById("valWetDens").innerText = res.densidad_humeda_g_cm3.toFixed(3) + " g/cm³";
    document.getElementById("valDryDens").innerText = res.densidad_seca_g_cm3.toFixed(3) + " g/cm³";
    document.getElementById("valRefDms").innerText = res.dms_proctor_referencia.toFixed(3) + " g/cm³";

    const banner = document.getElementById("verdictCompactionBanner");
    const isApproved = res.dictamen.includes("APROBADO");
    banner.innerText = isApproved
        ? `✅ APROBADO (Alcanzó ${res.grado_compactacion_pct.toFixed(1)}% vs ${res.exigencia_compactacion_pct}% exigido)`
        : `❌ NO CONFORME (${res.grado_compactacion_pct.toFixed(1)}% inferior al ${res.exigencia_compactacion_pct}% exigido)`;
    banner.style.background = isApproved ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)";
    banner.style.borderColor = isApproved ? "#10b981" : "#ef4444";
    banner.style.color = isApproved ? "#10b981" : "#ef4444";
}

// -----------------------------------------------------------------------------
// 5. CONTROL DE HORMIGÓN FRESCO EN OBRA (IRAM 1536 / 1534 / 1666)
// -----------------------------------------------------------------------------
function getLocalTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function getIram1666ToleranceCm(nominalCm) {
    const nom = Number(nominalCm) || 0;
    if (nom <= 5.0) return 1.0;
    if (nom <= 10.0) return 2.0;
    return 3.0;
}

function escapeFreshHtml(val) {
    return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function setupFreshConcreteHandlers() {
    document.getElementById("btnEvalFreshConcrete")?.addEventListener("click", evaluateFreshConcrete);
    document.getElementById("btnSaveFreshConcrete")?.addEventListener("click", saveFreshConcrete);
    document.getElementById("btnSyncFreshFromMix")?.addEventListener("click", () => {
        freshSyncDirty = false;
        syncFreshConcreteFromActiveMix(false);
    });
    document.getElementById("btnSendFreshToRheology")?.addEventListener("click", sendFreshConcreteToRheology);
    document.getElementById("btnExportFreshLogsJson")?.addEventListener("click", exportFreshLogsJSON);

    const dateInp = document.getElementById("inputFreshPourDate");
    if (dateInp) {
        if (!dateInp.value) dateInp.value = getLocalTodayISO();
        dateInp.addEventListener("change", updateFreshConcreteDates);
    }
    document.getElementById("inputFreshClass")?.addEventListener("input", () => { freshSyncDirty = true; });
    document.getElementById("inputFreshSlumpNominal")?.addEventListener("input", () => { freshSyncDirty = true; });

    updateFreshConcreteDates();
    renderFreshConcreteHistory();
}

function updateFreshConcreteDates() {
    const dateInp = document.getElementById("inputFreshPourDate");
    let baseDate = new Date();
    if (dateInp) {
        if (!dateInp.value) dateInp.value = getLocalTodayISO();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateInp.value)) {
            const parsed = new Date(`${dateInp.value}T12:00:00`);
            if (!isNaN(parsed.getTime())) baseDate = parsed;
        }
    }
    const d7 = new Date(baseDate); d7.setDate(baseDate.getDate() + 7);
    const d14 = new Date(baseDate); d14.setDate(baseDate.getDate() + 14);
    const d28 = new Date(baseDate); d28.setDate(baseDate.getDate() + 28);
    const fmt = (d) => d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });

    const el7 = document.getElementById("dateFresh7d");
    const el14 = document.getElementById("dateFresh14d");
    const el28 = document.getElementById("dateFresh28d");
    if (el7) el7.innerText = fmt(d7);
    if (el14) el14.innerText = fmt(d14);
    if (el28) el28.innerText = fmt(d28);
}

function syncFreshConcreteFromActiveMix(silent = false) {
    if (silent && freshSyncDirty) return;

    const targetStrength = document.getElementById("inputTargetStrength")?.value?.trim();
    const slumpTarget = document.getElementById("inputSlumpTarget")?.value;
    const tempConcrete = document.getElementById("inputTempConcrete")?.value;
    const forecastDate = document.getElementById("inputForecastDate")?.value;

    const elClass = document.getElementById("inputFreshClass");
    const elSlumpNom = document.getElementById("inputFreshSlumpNominal");
    const elTempConc = document.getElementById("inputFreshTempConcrete");
    const elPourDate = document.getElementById("inputFreshPourDate");

    if (elClass && targetStrength) {
        elClass.value = /^H/i.test(targetStrength) ? targetStrength.toUpperCase() : `H-${targetStrength}`;
    }
    if (elSlumpNom && slumpTarget !== undefined && slumpTarget !== "") {
        const parsedSlump = parseFloat(slumpTarget);
        if (!isNaN(parsedSlump)) elSlumpNom.value = parsedSlump.toFixed(1);
    }

    if (!silent) {
        if (elTempConc && tempConcrete !== undefined && tempConcrete !== "") {
            const parsedTc = parseFloat(tempConcrete);
            if (!isNaN(parsedTc)) elTempConc.value = parsedTc.toFixed(1);
        }
        if (elPourDate && forecastDate && /^\d{4}-\d{2}-\d{2}$/.test(forecastDate)) {
            elPourDate.value = forecastDate;
        }
        updateFreshConcreteDates();
        geoToast("Parámetros sincronizados desde el diseño activo.", "info");
    }
}

function sendFreshConcreteToRheology() {
    const slumpMed = document.getElementById("inputFreshSlumpMeasured")?.value;
    const tempConc = document.getElementById("inputFreshTempConcrete")?.value;

    const targetSlump = document.getElementById("inputSlumpMeasured");
    const targetTemp = document.getElementById("inputTempConcrete");
    if (targetSlump && slumpMed !== undefined && slumpMed !== "") targetSlump.value = slumpMed;
    if (targetTemp && tempConc !== undefined && tempConc !== "") targetTemp.value = tempConc;

    const qcAccordionBody = document.getElementById("qcAccordionBody");
    const btnToggleQCAccordion = document.getElementById("btnToggleQCAccordion");
    if (qcAccordionBody && qcAccordionBody.style.display === "none" && btnToggleQCAccordion) {
        btnToggleQCAccordion.click();
    }

    document.getElementById("tabBtnRheology")?.click();
    document.getElementById("qualityControlPanelUnified")?.scrollIntoView({ behavior: "smooth", block: "start" });
    geoToast("Asentamiento y temperatura enviados a Ajuste Reológico.", "info");
}

function evaluateFreshConcreteLocally(p) {
    const tol = p.tolerancia_cm || getIram1666ToleranceCm(p.asentamiento_nominal_cm);
    const conforme = Math.abs(p.asentamiento_medido_cm - p.asentamiento_nominal_cm) <= tol;
    const alertas = [];
    if (p.temp_hormigon_c > 32.0) {
        alertas.push("Alerta: Temperatura del hormigón superior a 32 °C (Riesgo de fraguado acelerado - CIRSOC 201).");
    } else if (p.temp_hormigon_c < 10.0) {
        alertas.push("Alerta: Baja temperatura en hormigón fresco (Fraguado retardado - extremar protección térmica).");
    }
    if (p.agua_agregada_litros > 0) {
        alertas.push(`Atención: Se incorporaron ${p.agua_agregada_litros} L de agua en obra sin dosificación controlada.`);
    }
    return {
        remito: p.remito_numero,
        clase: p.clase_especificada.toUpperCase(),
        asentamiento: {
            medido_cm: Number(p.asentamiento_medido_cm.toFixed(1)),
            nominal_cm: Number(p.asentamiento_nominal_cm.toFixed(1)),
            tolerancia_cm: tol,
            conforme
        },
        temperaturas: { ambiente_c: p.temp_ambiente_c, hormigon_c: p.temp_hormigon_c },
        agua_incorporada_l: p.agua_agregada_litros,
        probetas_moldeadas: p.probetas_moldeadas,
        alertas
    };
}

async function evaluateFreshConcrete() {
    const slumpMedRaw = parseFloat(document.getElementById("inputFreshSlumpMeasured")?.value);
    const slumpNomRaw = parseFloat(document.getElementById("inputFreshSlumpNominal")?.value);
    const tempAmbRaw = parseFloat(document.getElementById("inputFreshTempAmbient")?.value);
    const tempConcRaw = parseFloat(document.getElementById("inputFreshTempConcrete")?.value);
    const waterAddedRaw = parseFloat(document.getElementById("inputFreshWaterAdded")?.value);
    const cylindersRaw = parseInt(document.getElementById("inputFreshCylinders")?.value, 10);

    const slumpNom = !isNaN(slumpNomRaw) ? slumpNomRaw : 10.0;
    const tolCm = getIram1666ToleranceCm(slumpNom);

    const payload = {
        remito_numero: document.getElementById("inputFreshRemito")?.value?.trim() || "R-001",
        clase_especificada: document.getElementById("inputFreshClass")?.value?.trim() || "H-21",
        asentamiento_medido_cm: !isNaN(slumpMedRaw) ? slumpMedRaw : 10.0,
        asentamiento_nominal_cm: slumpNom,
        tolerancia_cm: tolCm,
        temp_ambiente_c: !isNaN(tempAmbRaw) ? tempAmbRaw : 20.0,
        temp_hormigon_c: !isNaN(tempConcRaw) ? tempConcRaw : 22.0,
        agua_agregada_litros: !isNaN(waterAddedRaw) ? waterAddedRaw : 0.0,
        probetas_moldeadas: !isNaN(cylindersRaw) ? cylindersRaw : 4
    };

    try {
        try {
            const res = await fetch("/api/geotecnia/hormigon-fresco/evaluar", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            lastFreshConcreteResult = data.data;
        } catch (fetchErr) {
            lastFreshConcreteResult = evaluateFreshConcreteLocally(payload);
        }
        if (lastFreshConcreteResult?.asentamiento && lastFreshConcreteResult.asentamiento.tolerancia_cm == null) {
            lastFreshConcreteResult.asentamiento.tolerancia_cm = tolCm;
        }
        updateFreshConcreteDates();
        displayFreshConcreteResults(lastFreshConcreteResult);
        return lastFreshConcreteResult;
    } catch (e) {
        lastFreshConcreteResult = null;
        geoToast(`Error evaluando hormigón fresco: ${e.message}`, "error");
        return null;
    }
}

function displayFreshConcreteResults(res) {
    const badge = document.getElementById("badgeFreshVerdict");
    const tolEl = document.getElementById("textFreshToleranceInfo");
    const alertsContainer = document.getElementById("freshAlertsContainer");
    if (!badge || !alertsContainer || !res) return;

    const asen = res.asentamiento || {};
    const isConforme = Boolean(asen.conforme);
    const tol = Number(asen.tolerancia_cm ?? getIram1666ToleranceCm(asen.nominal_cm ?? 10));
    const med = Number(asen.medido_cm ?? 0);
    const nom = Number(asen.nominal_cm ?? 0);

    badge.innerText = isConforme ? "CONFORME (IRAM 1666)" : "FUERA DE TOLERANCIA";
    badge.style.background = isConforme ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)";
    badge.style.borderColor = isConforme ? "#10b981" : "#ef4444";
    badge.style.color = isConforme ? "#10b981" : "#ef4444";

    if (tolEl) {
        tolEl.innerText = `Tolerancia IRAM 1666: ±${tol.toFixed(1)} cm (Medido ${med.toFixed(1)} cm vs Nominal ${nom.toFixed(1)} cm)`;
    }

    alertsContainer.innerHTML = "";
    if (res.alertas && res.alertas.length > 0) {
        res.alertas.forEach(a => {
            const div = document.createElement("div");
            div.className = "alert-card alert-warning";
            div.innerText = a;
            alertsContainer.appendChild(div);
        });
    } else {
        const div = document.createElement("div");
        div.className = "alert-card alert-success";
        div.innerText = "Parámetros térmicos y de fluidez conformes con CIRSOC 201.";
        alertsContainer.appendChild(div);
    }
}

async function saveFreshConcrete() {
    await evaluateFreshConcrete();
    if (!lastFreshConcreteResult) return null;

    const code = formatGeoCode("HF", geotecniaStore.nextFreshId++);
    const mixName = document.getElementById("activeMixNameDisplay")?.innerText?.trim() || "";
    const pourDate = document.getElementById("inputFreshPourDate")?.value || getLocalTodayISO();
    const record = {
        code,
        createdAt: new Date().toISOString(),
        pour_date: pourDate,
        mix_name: mixName,
        project_name: mixName || "Obra Local",
        delivery_note: document.getElementById("inputFreshRemito")?.value?.trim() || "R-001",
        concrete_class: document.getElementById("inputFreshClass")?.value?.trim() || "H-21",
        result: JSON.parse(JSON.stringify(lastFreshConcreteResult)),
        archived: false
    };
    geotecniaStore.freshLogs.push(record);
    saveGeotecniaStore();
    renderFreshConcreteHistory();
    geoToast(`Recepción ${code} (Remito ${record.delivery_note}) guardada en historial.`, "success");
    return record;
}

function loadSavedFreshRecord(code) {
    const rec = geotecniaStore.freshLogs.find(item => item.code === code);
    if (!rec) return;
    const r = rec.result || {};
    const asen = r.asentamiento || {};
    const temps = r.temperaturas || {};

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null) el.value = val;
    };

    setVal("inputFreshRemito", rec.delivery_note || r.remito || "");
    setVal("inputFreshPourDate", rec.pour_date || (rec.createdAt ? rec.createdAt.slice(0, 10) : getLocalTodayISO()));
    setVal("inputFreshClass", rec.concrete_class || r.clase || "");
    setVal("inputFreshSlumpNominal", asen.nominal_cm ?? "");
    setVal("inputFreshSlumpMeasured", asen.medido_cm ?? "");
    setVal("inputFreshTempAmbient", temps.ambiente_c ?? "");
    setVal("inputFreshTempConcrete", temps.hormigon_c ?? "");
    setVal("inputFreshWaterAdded", r.agua_incorporada_l ?? 0);
    setVal("inputFreshCylinders", r.probetas_moldeadas ?? 4);

    freshSyncDirty = true;
    lastFreshConcreteResult = JSON.parse(JSON.stringify(r));
    updateFreshConcreteDates();
    displayFreshConcreteResults(lastFreshConcreteResult);
    geoToast(`Recepción ${rec.code} (Remito ${rec.delivery_note}) cargada.`, "info");
}

function renderFreshConcreteHistory() {
    const tbody = document.getElementById("bodySavedFreshLogs");
    if (!tbody) return;
    if (!Array.isArray(geotecniaStore.freshLogs) || geotecniaStore.freshLogs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="color: var(--text-muted); padding: 10px;">Sin recepciones registradas aún.</td></tr>`;
        return;
    }

    tbody.innerHTML = "";
    const items = [...geotecniaStore.freshLogs].reverse();
    items.forEach(item => {
        const r = item.result || {};
        const asen = r.asentamiento || {};
        const temps = r.temperaturas || {};
        const dateStr = item.pour_date || (item.createdAt ? item.createdAt.slice(0, 10) : "-");
        const medStr = asen.medido_cm !== undefined ? Number(asen.medido_cm).toFixed(1) : "-";
        const nomStr = asen.nominal_cm !== undefined ? Number(asen.nominal_cm).toFixed(1) : "-";
        const tempStr = temps.hormigon_c !== undefined ? `${Number(temps.hormigon_c).toFixed(1)} °C` : "-";
        const probStr = r.probetas_moldeadas !== undefined ? String(r.probetas_moldeadas) : "-";
        const ok = Boolean(asen.conforme);
        const verdictText = ok ? "CONFORME" : "NO CONFORME";
        const verdictColor = ok ? "#10b981" : "#ef4444";

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><span class="lot-code-badge">${escapeFreshHtml(item.code)}</span></td>
            <td>${escapeFreshHtml(dateStr)}</td>
            <td><strong>${escapeFreshHtml(item.delivery_note || "-")}</strong></td>
            <td>${escapeFreshHtml(item.concrete_class || "-")}</td>
            <td>${medStr} / ${nomStr} cm</td>
            <td>${tempStr}</td>
            <td>${escapeFreshHtml(probStr)}</td>
            <td style="color: ${verdictColor}; font-weight: bold;">${verdictText}</td>
            <td><button type="button" class="btn btn-secondary btn-xs btn-load-fresh" data-code="${escapeFreshHtml(item.code)}">📂 Ver</button></td>
        `;
        tr.querySelector(".btn-load-fresh")?.addEventListener("click", () => loadSavedFreshRecord(item.code));
        tbody.appendChild(tr);
    });
}

function exportFreshLogsJSON() {
    const payload = {
        app: "HormigonIA-V2-RecepcionHormigon",
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        freshLogs: geotecniaStore.freshLogs || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hormigonia_recepcion_hormigon_${getLocalTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    geoToast("Historial de recepciones de hormigón exportado (.json).", "success");
    return payload;
}

// -----------------------------------------------------------------------------
// 6. HISTORIAL LOCAL PERMANENTE, CARGA Y REPORTES TÉCNICOS
// -----------------------------------------------------------------------------
function setupGeoHistoryHandlers() {
    document.getElementById("btnRefreshGeoHistory")?.addEventListener("click", loadGeotechHistory);
    document.getElementById("btnExportGeoJson")?.addEventListener("click", exportGeotechStoreJSON);
    document.getElementById("btnPrintGeotechReport")?.addEventListener("click", printGeotechnicalReport);
}

function loadSavedDcpRecord(code) {
    const rec = geotecniaStore.dcpSurveys.find(s => s.code === code);
    if (!rec) return;
    document.getElementById("inputDcpProject").value = rec.project_name || "";
    document.getElementById("inputDcpPointCode").value = rec.point_code || "";
    document.getElementById("inputDcpOperator").value = rec.operator || "";
    document.getElementById("selectDcpHammerMass").value = String(rec.hammer_mass_kg || 8.0);
    document.getElementById("selectDcpSoilType").value = rec.soil_type || "general";
    dcpReadingsState = JSON.parse(JSON.stringify(rec.raw_readings || []));
    renderDcpTable();
    if (rec.result) {
        lastDcpResult = JSON.parse(JSON.stringify(rec.result));
        lastSavedDcpCode = rec.code;
        displayDcpResults(lastDcpResult);
    }
    document.getElementById("btnSubtabDcp")?.click();
    geoToast(`Sondeo ${rec.code} cargado.`, "info");
}

function loadSavedSoilRecord(code) {
    const rec = geotecniaStore.soilSamples.find(s => s.code === code);
    if (!rec) return;
    document.getElementById("inputSoilSampleCode").value = rec.sample_code || "";
    document.getElementById("inputSoilMoistureNat").value = rec.moisture_natural ?? 15.0;
    document.getElementById("inputSoilDryMass").value = rec.total_dry_mass_g || 500.0;
    if (Array.isArray(rec.tamices)) {
        const rows = document.querySelectorAll("#bodySoilSieves tr");
        rows.forEach((tr, idx) => {
            const inp = tr.querySelector(".soil-sieve-ret");
            if (inp && rec.tamices[idx]) inp.value = rec.tamices[idx].retained_g || 0;
        });
        updateSoilSieveCalculations();
    }
    if (rec.result) {
        lastSoilResult = JSON.parse(JSON.stringify(rec.result));
        lastSavedSoilCode = rec.code;
        document.getElementById("inputQuickLL").value = rec.result.atterberg?.limite_liquido ?? 0;
        document.getElementById("inputQuickLP").value = rec.result.atterberg?.limite_plastico ?? 0;
        updateQuickIp();
        displaySoilResults(lastSoilResult);
    }
    document.getElementById("btnSubtabUscs")?.click();
    geoToast(`Muestra ${rec.code} cargada.`, "info");
}

function loadGeotechHistory() {
    const tbodyDcp = document.getElementById("bodySavedDcp");
    if (tbodyDcp) {
        if (geotecniaStore.dcpSurveys.length === 0) {
            tbodyDcp.innerHTML = `<tr><td colspan="7" style="color: var(--text-muted); padding: 12px;">Sin sondeos DCP guardados aún.</td></tr>`;
        } else {
            tbodyDcp.innerHTML = "";
            geotecniaStore.dcpSurveys.forEach(s => {
                const dateStr = s.createdAt ? s.createdAt.slice(0, 10) : "Hoy";
                const cbr = s.result?.resumen?.cbr_medio_pct;
                const sigma = s.result?.resumen?.sigma_adm_medio_kg_cm2;
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td><span class="lot-code-badge">${s.code}</span></td>
                    <td>${dateStr}</td>
                    <td><strong>${s.project_name}</strong></td>
                    <td>${s.point_code}</td>
                    <td style="color: #10b981; font-weight: bold;">${cbr !== undefined ? cbr.toFixed(1) + "%" : "-"}</td>
                    <td style="color: #f59e0b; font-weight: bold;">${sigma !== undefined ? sigma.toFixed(2) : "-"}</td>
                    <td><button type="button" class="btn btn-secondary btn-xs btn-load-dcp" data-code="${s.code}">📂 Ver</button></td>
                `;
                tr.querySelector(".btn-load-dcp")?.addEventListener("click", () => loadSavedDcpRecord(s.code));
                tbodyDcp.appendChild(tr);
            });
        }
    }

    const tbodySoils = document.getElementById("bodySavedSoils");
    if (tbodySoils) {
        if (geotecniaStore.soilSamples.length === 0) {
            tbodySoils.innerHTML = `<tr><td colspan="7" style="color: var(--text-muted); padding: 12px;">Sin muestras de suelo guardadas aún.</td></tr>`;
        } else {
            tbodySoils.innerHTML = "";
            geotecniaStore.soilSamples.forEach(m => {
                const dateStr = m.createdAt ? m.createdAt.slice(0, 10) : "Hoy";
                const uscs = m.result?.clasificacion?.uscs?.simbolo || "-";
                const aashto = m.result?.clasificacion?.aashto?.simbolo || "-";
                const finos = m.result?.granulometria?.fracciones?.finos_no200_pct;
                const ip = m.result?.atterberg?.indice_plasticidad;
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td><span class="lot-code-badge">${m.code}</span></td>
                    <td>${dateStr}</td>
                    <td><strong>${m.sample_code}</strong></td>
                    <td style="color: var(--accent); font-weight: bold;">${uscs}</td>
                    <td style="color: #f59e0b; font-weight: bold;">${aashto}</td>
                    <td>${finos !== undefined ? finos.toFixed(1) + "%" : "-"} / ${ip !== undefined ? ip.toFixed(1) + "%" : "-"}</td>
                    <td><button type="button" class="btn btn-secondary btn-xs btn-load-soil" data-code="${m.code}">📂 Ver</button></td>
                `;
                tr.querySelector(".btn-load-soil")?.addEventListener("click", () => loadSavedSoilRecord(m.code));
                tbodySoils.appendChild(tr);
            });
        }
    }
}

function buildGeotechExportPayload() {
    return {
        app: "HormigonIA-V2-EstudioSuelo",
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        ...geotecniaStore
    };
}

function exportGeotechStoreJSON() {
    const payload = buildGeotechExportPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hormigonia_estudio_suelo_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    geoToast("Respaldo de Estudio de Suelo descargado (.json).", "success");
    return payload;
}

function printGeotechnicalReport() {
    const printArea = document.getElementById("printCalcMemory");
    if (!printArea) return;

    if (!lastDcpResult && !lastSoilResult) {
        geoToast("Primero procesá al menos un sondeo DCP o una clasificación de suelo para imprimir.", "warning");
        return;
    }

    const projName = document.getElementById("inputDcpProject")?.value || "Estudio Geotécnico de Fundación";
    const pointCode = document.getElementById("inputDcpPointCode")?.value || "P-01";
    const operator = document.getElementById("inputDcpOperator")?.value || "Operador Local";
    const todayStr = new Date().toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });

    const dcpSectionHtml = lastDcpResult
        ? `<table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 0.85rem; text-align: center;">
                <tr style="background: #e8e8e8; font-weight: bold;">
                    <td style="padding: 6px; border: 1px solid #000;">Profundidad de Exploración</td>
                    <td style="padding: 6px; border: 1px solid #000;">Índice CBR In Situ</td>
                    <td style="padding: 6px; border: 1px solid #000;">Tensión Admisible Estimada (σ_adm)</td>
                    <td style="padding: 6px; border: 1px solid #000;">Módulo Balasto k30</td>
                </tr>
                <tr>
                    <td style="padding: 8px; border: 1px solid #000;">${lastDcpResult.resumen.profundidad_total_m.toFixed(2)} metros</td>
                    <td style="padding: 8px; border: 1px solid #000; font-weight: bold;">${lastDcpResult.resumen.cbr_medio_pct.toFixed(1)}%</td>
                    <td style="padding: 8px; border: 1px solid #000; font-weight: bold;">${lastDcpResult.resumen.sigma_adm_medio_kg_cm2.toFixed(2)} kg/cm² (Fs ≥ 3)</td>
                    <td style="padding: 8px; border: 1px solid #000;">${(1.2 * Math.pow(lastDcpResult.resumen.cbr_medio_pct, 0.77)).toFixed(2)} kg/cm³</td>
                </tr>
            </table>`
        : `<p style="font-size: 0.85rem; color: #555; margin-bottom: 20px;"><em>Ensayo DCP no ejecutado en este protocolo.</em></p>`;

    const soilSectionHtml = lastSoilResult
        ? `<p style="font-size: 0.85rem; margin-bottom: 20px;">
                El estrato ensayado corresponde según USCS (ASTM D2487) a:
                <br>
                <strong style="font-size: 1.05rem;">${lastSoilResult.clasificacion.uscs.simbolo}</strong> &mdash; <em>${lastSoilResult.clasificacion.uscs.descripcion}</em>
                (AASHTO: <strong>${lastSoilResult.clasificacion.aashto.simbolo}</strong>).
            </p>`
        : `<p style="font-size: 0.85rem; color: #555; margin-bottom: 20px;"><em>Clasificación USCS/AASHTO no ejecutada en este protocolo.</em></p>`;

    printArea.innerHTML = `
        <div style="font-family: Arial, sans-serif; color: #000; padding: 25px; line-height: 1.5;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 16px;">
                <div>
                    <h1 style="font-size: 1.3rem; margin: 0; text-transform: uppercase;">Estudio de Suelo y Geotecnia</h1>
                    <span style="font-size: 0.85rem; color: #444;">HormigónIA V2</span>
                </div>
                <div style="text-align: right; font-size: 0.8rem;">
                    <strong>Registro:</strong> ${lastSavedDcpCode || lastSavedSoilCode || "BORRADOR"}<br>
                    <strong>Fecha:</strong> ${todayStr}
                </div>
            </div>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 0.85rem;">
                <tr>
                    <td style="padding: 5px; border: 1px solid #ccc; width: 25%; font-weight: bold;">Proyecto / Obra:</td>
                    <td style="padding: 5px; border: 1px solid #ccc;">${projName}</td>
                    <td style="padding: 5px; border: 1px solid #ccc; width: 20%; font-weight: bold;">Punto / Sondeo:</td>
                    <td style="padding: 5px; border: 1px solid #ccc; width: 20%;">${pointCode}</td>
                </tr>
                <tr>
                    <td style="padding: 5px; border: 1px solid #ccc; font-weight: bold;">Responsable:</td>
                    <td style="padding: 5px; border: 1px solid #ccc;">${operator}</td>
                    <td style="padding: 5px; border: 1px solid #ccc; font-weight: bold;">Normativas:</td>
                    <td style="padding: 5px; border: 1px solid #ccc;">ASTM D6951 / IRAM 10507 / 10505</td>
                </tr>
            </table>
            <h3 style="font-size: 0.95rem; margin-bottom: 8px; border-bottom: 1px solid #000; padding-bottom: 3px;">1. Parámetros Geotécnicos In Situ (DCP)</h3>
            ${dcpSectionHtml}
            <h3 style="font-size: 0.95rem; margin-bottom: 8px; border-bottom: 1px solid #000; padding-bottom: 3px;">2. Clasificación del Suelo</h3>
            ${soilSectionHtml}
        </div>
    `;

    window.__printingGeotechReport = true;
    const clearFlag = () => { window.__printingGeotechReport = false; };
    window.addEventListener("afterprint", clearFlag, { once: true });
    setTimeout(clearFlag, 1500);
    window.print();
}

window.initGeotecniaModule = initGeotecniaModule;
window.loadGeotechHistory = loadGeotechHistory;
window.processDcpSurvey = processDcpSurvey;
window.classifySoilSample = classifySoilSample;
window.fitProctorCurve = fitProctorCurve;
window.calculateSandCone = calculateSandCone;
window.evaluateFreshConcrete = evaluateFreshConcrete;
window.saveDcpSurvey = saveDcpSurvey;
window.saveSoilSample = saveSoilSample;
window.saveFreshConcrete = saveFreshConcrete;
window.syncFreshConcreteFromActiveMix = syncFreshConcreteFromActiveMix;
window.renderFreshConcreteHistory = renderFreshConcreteHistory;
window.printGeotechnicalReport = printGeotechnicalReport;
window.buildGeotechExportPayload = buildGeotechExportPayload;

document.addEventListener("DOMContentLoaded", () => {
    initGeotecniaModule();
});
