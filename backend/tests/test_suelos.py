"""
Suite completa de Unit Tests + TestClient FastAPI para backend/suelos.
"""

from __future__ import annotations

import math
import os
import sys

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.suelos import (
    AVISO_PRESIONES_ADMISIBLES,
    EJEMPLO_ATTERBERG_ASTM,
    EJEMPLO_ATTERBERG_LINEAL,
    EJEMPLO_FISICAS_REF,
    EJEMPLO_GRANULOMETRIA_PARAMETROS,
    EJEMPLO_GRANULOMETRIA_TAMICES,
    EJEMPLO_PROCTOR_REF,
    EJEMPLO_RECONOCIMIENTO_C2_T1,
    EJEMPLO_SPT_REF,
    PROCTOR_PRESETS,
    ajustar_curva_proctor,
    analizar_granulometria,
    calcular_indice_consistencia,
    calcular_limite_liquido,
    calcular_limite_plastico,
    calcular_propiedades_fisicas,
    calcular_punto_proctor,
    clasificar_casagrande,
    clasificar_granulometria_desde_parametros,
    clasificar_terreno_cte,
    consultar_presion_admisible,
    determinar_tipo_construccion,
    evaluar_atterberg,
    evaluar_control_compactacion_obra,
    evaluar_punto_spt,
    find_invalid_outputs,
    g_cm3_to_kg_m3,
    g_cm3_to_kn_m3,
    interpolar_diametro_log,
    mpa_to_kg_cm2,
    mpa_to_kn_m2,
    planificar_reconocimiento_cte,
    procesar_perfil_spt,
    round_safe,
    to_finite_float,
)

client = TestClient(app)


# ---------------------------------------------------------------------------
# 1. Validadores, conversiones e invariante cero NaN / Infinity
# ---------------------------------------------------------------------------
def test_validators_y_conversiones():
    assert to_finite_float("12,5") == 12.5
    assert to_finite_float("") is None
    assert to_finite_float(float("nan"), -1.0) == -1.0
    assert to_finite_float(float("inf")) is None
    assert round_safe(3.14159, 2) == 3.14
    assert round_safe(float("nan"), 2) is None

    assert g_cm3_to_kg_m3(1.75) == 1750.0
    assert g_cm3_to_kn_m3(2.0) == 19.62
    assert mpa_to_kg_cm2(0.3) == 3.0
    assert mpa_to_kn_m2(0.2) == 200.0


def test_ninguna_funcion_devuelve_nan_o_inf():
    casos_borde = [None, {}, {"diametroCm": 0, "alturaCm": -5, "psG": ""}]
    for c in casos_borde:
        assert find_invalid_outputs(clasificar_terreno_cte(c)) == []
        assert find_invalid_outputs(consultar_presion_admisible(c)) == []
        assert find_invalid_outputs(calcular_propiedades_fisicas(c)) == []
        assert find_invalid_outputs(evaluar_atterberg(c)) == []
        assert find_invalid_outputs(analizar_granulometria(c)) == []
        assert find_invalid_outputs(clasificar_granulometria_desde_parametros(c)) == []
        assert find_invalid_outputs(planificar_reconocimiento_cte(c)) == []
        assert find_invalid_outputs(evaluar_punto_spt(c)) == []
        assert find_invalid_outputs(procesar_perfil_spt(c if isinstance(c, list) else [])) == []
        assert find_invalid_outputs(ajustar_curva_proctor([])) == []
        assert find_invalid_outputs(evaluar_control_compactacion_obra(c)) == []

    assert find_invalid_outputs(calcular_limite_plastico([])) == []
    assert find_invalid_outputs(calcular_limite_liquido([])) == []
    assert find_invalid_outputs(clasificar_casagrande(-1, -1)) == []


# ---------------------------------------------------------------------------
# 2. Módulo 0 y 0B: Base CTE (T1/T2/T3) y Presiones Admisibles
# ---------------------------------------------------------------------------
def test_base_cte_t1_t2_t3_y_presiones():
    t1 = clasificar_terreno_cte({"variabilidad": "baja", "cimentacionHabitual": "directa", "pendienteGrados": 4})
    assert t1["ok"] is True
    assert t1["data"]["grupoTerreno"] == "T1"
    assert t1["data"]["aplicaCuadroEstandarCte"] is True
    assert t1["data"]["suelo_salino_o_agresivo"] is False
    assert t1["data"]["cimentacionHabitual"] == "directa"
    assert "zapata aislada" in t1["data"]["cimentacionLabel"].lower()
    assert len(t1["data"]["cimentacionRecomendaciones"]) >= 2

    t1_corrida = clasificar_terreno_cte({"variabilidad": "baja", "cimentacionHabitual": "zapata_corrida"})
    assert t1_corrida["ok"] is True
    assert t1_corrida["data"]["grupoTerreno"] == "T1"
    assert "Zapata corrida" in t1_corrida["data"]["cimentacionLabel"]

    for cim_t2 in ("losa_platea", "pilotes_micropilotes", "pozos_cimentacion", "variada"):
        r_cim = clasificar_terreno_cte({"variabilidad": "baja", "cimentacionHabitual": cim_t2})
        assert r_cim["ok"] is True
        assert r_cim["data"]["grupoTerreno"] == "T2"
        assert r_cim["data"]["cimentacionHabitual"] == cim_t2
        assert r_cim["data"]["cimentacionNotaCte"]
        assert len(r_cim["data"]["cimentacionRecomendaciones"]) >= 2

    t2 = clasificar_terreno_cte({"variabilidad": "media", "rellenoAntropicoEspesorM": 2.5})
    assert t2["ok"] is True
    assert t2["data"]["grupoTerreno"] == "T2"
    assert len(t2["data"]["motivosT2"]) >= 2

    t3_relleno = clasificar_terreno_cte({"rellenoAntropicoEspesorM": 3.5})
    assert t3_relleno["data"]["grupoTerreno"] == "T3"
    assert t3_relleno["data"]["aplicaCuadroEstandarCte"] is False

    t3_pend = clasificar_terreno_cte({"pendienteGrados": 18})
    assert t3_pend["data"]["grupoTerreno"] == "T3"

    exp_salino = clasificar_terreno_cte({"suelosExpansivos": True, "presenciaSalesSolubles": True, "phSolucionSaturada": 7.9})
    assert exp_salino["data"]["grupoTerreno"] == "T3"
    assert exp_salino["data"]["suelo_salino_o_agresivo"] is True
    assert "Hormigón" in exp_salino["data"]["alertaHormigon"]
    assert any("Lambe" in e for e in exp_salino["data"]["ensayosSugeridos"])

    salino_ph = clasificar_terreno_cte({"phSolucionSaturada": 8.2})
    assert salino_ph["data"]["suelo_salino_o_agresivo"] is True

    pres = consultar_presion_admisible({"categoria": "Granulares"})
    assert pres["ok"] is True
    assert pres["data"]["avisoObligatorio"] == AVISO_PRESIONES_ADMISIBLES
    assert len(pres["data"]["items"]) == 6


# ---------------------------------------------------------------------------
# 3. Módulo 1: Propiedades Físicas
# ---------------------------------------------------------------------------
def test_fisicas_referencia_y_bloqueos():
    res = calcular_propiedades_fisicas(EJEMPLO_FISICAS_REF)
    assert res["ok"] is True
    assert find_invalid_outputs(res) == []
    assert res["data"]["vtCm3"] == pytest.approx(196.35, abs=0.05)
    assert res["data"]["vsCm3"] == pytest.approx(135.46, abs=0.02)
    assert res["data"]["vpCm3"] == pytest.approx(60.89, abs=0.05)
    assert res["data"]["nPct"] == pytest.approx(31.01, abs=0.2)
    assert res["data"]["eDecimal"] == pytest.approx(0.4495, abs=0.002)

    hum = calcular_propiedades_fisicas({
        "diametroCm": 5,
        "alturaCm": 10,
        "psG": 365.75,
        "gammaSGcm3": 2.7,
        "ptG": 402.325,
    })
    assert hum["ok"] is True
    assert hum["data"]["wPct"] == pytest.approx(10.0, abs=0.05)
    assert hum["data"]["srPct"] == pytest.approx(60.07, abs=0.3)

    # Sr > 100%
    sr_err = calcular_propiedades_fisicas({"vtCm3": 100, "psG": 180, "gammaSGcm3": 2.7, "ptG": 230})
    assert sr_err["ok"] is False
    assert "100%" in sr_err["errors"][0]

    # Vs > Vt
    vs_err = calcular_propiedades_fisicas({"vtCm3": 100, "psG": 300, "gammaSGcm3": 2.7})
    assert vs_err["ok"] is False

    # Pt < Ps
    pt_err = calcular_propiedades_fisicas({"vtCm3": 100, "psG": 150, "gammaSGcm3": 2.7, "ptG": 140})
    assert pt_err["ok"] is False


# ---------------------------------------------------------------------------
# 4. Módulo 2: Atterberg y Casagrande
# ---------------------------------------------------------------------------
def test_atterberg_astm_lineal_y_regla_lp_mayor_ll():
    res4 = evaluar_atterberg(EJEMPLO_ATTERBERG_ASTM)
    assert res4["ok"] is True
    assert 20 < res4["data"]["llPct"] < 26
    assert res4["data"]["lpPct"] == pytest.approx(5.42, abs=0.01)
    assert res4["data"]["clasificacionCasagrande"]["simbolo"] == "CL"
    assert res4["data"]["consistencia"]["estado"] == "Firme"

    res5 = evaluar_atterberg(EJEMPLO_ATTERBERG_LINEAL)
    assert res5["ok"] is True
    assert res5["data"]["llPct"] == pytest.approx(35.77, abs=0.02)
    assert res5["data"]["ipPct"] == pytest.approx(18.48, abs=0.02)
    assert res5["data"]["clasificacionCasagrande"]["simbolo"] == "CL"

    lp_rec = calcular_limite_plastico([
        {"pesoRecipiente": 10, "pesoRecipienteHumedo": 16.0, "pesoRecipienteSeco": 15.0},
        {"pesoRecipiente": 10, "pesoRecipienteHumedo": 16.2, "pesoRecipienteSeco": 15.0},
        {"pesoRecipiente": 10, "pesoRecipienteHumedo": 16.1, "pesoRecipienteSeco": 15.0},
    ])
    assert lp_rec["ok"] is True
    assert lp_rec["data"]["lpPct"] == pytest.approx(22.0, abs=0.05)

    aviso_lp = evaluar_atterberg({"llPct": 22.0, "lpPct": 28.0})
    assert aviso_lp["ok"] is True
    assert aviso_lp["data"]["alertaLpMayorLl"] is True
    assert aviso_lp["data"]["ipPct"] == 0.0
    assert any("LP" in w for w in aviso_lp["warnings"])

    ic_zero = calcular_indice_consistencia(20, 0, 15)
    assert ic_zero["ok"] is True
    assert ic_zero["data"]["ic"] is None


# ---------------------------------------------------------------------------
# 5. Módulo 3: Granulometría SUCS / UNE
# ---------------------------------------------------------------------------
def test_granulometria_parametros_tamices_y_reglas():
    gw = clasificar_granulometria_desde_parametros(EJEMPLO_GRANULOMETRIA_PARAMETROS)
    assert gw["ok"] is True
    assert gw["data"]["cu"] == pytest.approx(39.38, abs=0.1)
    assert gw["data"]["cc"] == pytest.approx(1.55, abs=0.02)
    assert gw["data"]["simbolo"] == "GW"

    sw = clasificar_granulometria_desde_parametros({
        "norma": "ASTM",
        "d10": 0.16,
        "d30": 1.25,
        "d60": 6.3,
        "gravaTotalPct": 41.5,
        "arenaTotalPct": 56.5,
        "finosPct": 2.0,
    })
    assert sw["ok"] is True
    assert sw["data"]["simbolo"] == "SW"

    gp = analizar_granulometria(EJEMPLO_GRANULOMETRIA_TAMICES)
    assert gp["ok"] is True
    assert gp["data"]["d10Mm"] == pytest.approx(0.367, abs=0.005)
    assert gp["data"]["d30Mm"] == pytest.approx(5.495, abs=0.05)
    assert gp["data"]["d60Mm"] == pytest.approx(19.851, abs=0.1)
    assert gp["data"]["cu"] == pytest.approx(54.1, abs=0.5)
    assert gp["data"]["cc"] == pytest.approx(4.15, abs=0.05)
    assert gp["data"]["simbolo"] == "GP"

    assert interpolar_diametro_log([{"aberturaMm": 2.0, "pasantePct": 90}, {"aberturaMm": 0.08, "pasantePct": 22}], 10) is None

    sed = analizar_granulometria({
        "norma": "UNE",
        "tamices": [
            {"tamiz": "2.0 mm", "aberturaMm": 2.0, "pasantePct": 90},
            {"tamiz": "0.40 mm", "aberturaMm": 0.4, "pasantePct": 48},
            {"tamiz": "0.08 mm", "aberturaMm": 0.08, "pasantePct": 22},
        ],
    })
    assert sed["data"]["d10Mm"] is None
    assert sed["data"]["requiereSedimentacion"] is True
    assert any("sedimentación" in w.lower() for w in sed["warnings"])


# ---------------------------------------------------------------------------
# 6. Módulo 4: Reconocimiento CTE / EN 1997-2
# ---------------------------------------------------------------------------
def test_reconocimiento_cte():
    res = planificar_reconocimiento_cte(EJEMPLO_RECONOCIMIENTO_C2_T1)
    assert res["ok"] is True
    assert res["data"]["dMaxM"] == 30
    assert res["data"]["profundidadMinM"] == 12
    assert res["data"]["puntosMinimosAbsolutos"] == 3
    assert res["data"]["metodoReconocimiento"] == "Sondeo Mecánico"

    cal = planificar_reconocimiento_cte({
        "grupoTerreno": "T1",
        "tipoConstruccion": "C0",
        "profundidadPrevistaM": 3.0,
        "nivelFreatico": False,
        "terrenoExcavable": True,
        "requiereSPT": False,
    })
    assert cal["data"]["esCalicata"] is True
    assert cal["data"]["metodoReconocimiento"] == "Calicata / Pozo"
    assert any("entibar" in w for w in cal["warnings"])
    assert determinar_tipo_construccion({"plantas": 6}) == "C2"


# ---------------------------------------------------------------------------
# 7. Módulo 5: SPT
# ---------------------------------------------------------------------------
def test_spt_perfil_y_rechazos():
    p1 = evaluar_punto_spt({"profundidadM": 5.0, "n0_15": 10, "n15_30": 13, "n30_45": 16})
    assert p1["ok"] is True
    assert p1["data"]["nSpt"] == 29
    assert p1["data"]["resultado"] == 29
    assert p1["data"]["valorGrafico"] == 29

    p2 = evaluar_punto_spt({"profundidadM": 12.5, "n0_15": 20, "n15_30": 45, "n30_45": 51})
    assert p2["ok"] is True
    assert p2["data"]["esRechazo"] is True
    assert p2["data"]["tramoRechazo"] == "30-45"
    assert p2["data"]["resultado"] == "R"
    assert p2["data"]["resultadoEtiqueta"] == "R (Rechazo en 30–45 cm)"
    assert p2["data"]["valorGrafico"] == 100

    p_r0 = evaluar_punto_spt({"profundidadM": 6.0, "n0_15": "R"})
    assert p_r0["ok"] is True
    assert p_r0["data"]["esRechazo"] is True
    assert p_r0["data"]["tramoRechazo"] == "0-15"
    assert p_r0["data"]["n15_30"] is None
    assert p_r0["data"]["n30_45"] is None
    assert p_r0["data"]["resultadoEtiqueta"] == "R (Rechazo en asiento 0–15 cm)"
    assert any("piedra" in w.lower() for w in p_r0["warnings"])

    p_r0_50 = evaluar_punto_spt({"profundidadM": 7.0, "n0_15": 50})
    assert p_r0_50["ok"] is True
    assert p_r0_50["data"]["tramoRechazo"] == "0-15"
    assert p_r0_50["data"]["resultadoEtiqueta"] == "R (Rechazo en asiento 0–15 cm)"

    p_r1 = evaluar_punto_spt({"profundidadM": 14.0, "n0_15": 18, "n15_30": "R"})
    assert p_r1["ok"] is True
    assert p_r1["data"]["esRechazo"] is True
    assert p_r1["data"]["tramoRechazo"] == "15-30"
    assert p_r1["data"]["n15_30"] == "R"
    assert p_r1["data"]["n30_45"] is None
    assert p_r1["data"]["resultadoEtiqueta"] == "R (Rechazo en 15–30 cm)"

    p_acum = evaluar_punto_spt({"profundidadM": 16.0, "n0_15": 35, "n15_30": 35, "n30_45": 35})
    assert p_acum["ok"] is True
    assert p_acum["data"]["esRechazo"] is True
    assert p_acum["data"]["tramoRechazo"] == "30-45"
    assert p_acum["data"]["resultadoEtiqueta"] == "R (Rechazo en 30–45 cm)"
    assert "100" in p_acum["data"]["motivoRechazo"]

    p_toggle = evaluar_punto_spt({"profundidadM": 18.0, "n0_15": 12, "n15_30": 20, "n30_45": 22, "rechazo": True})
    assert p_toggle["ok"] is True
    assert p_toggle["data"]["esRechazo"] is True
    assert p_toggle["data"]["tramoRechazo"] == "30-45"
    assert p_toggle["data"]["rechazoManual"] is True

    perfil = procesar_perfil_spt(list(reversed(EJEMPLO_SPT_REF)))
    assert perfil["ok"] is True
    assert perfil["data"]["puntos"][0]["profundidadM"] == 2.0
    assert perfil["data"]["puntos"][1]["nSpt"] == 29
    assert perfil["data"]["puntos"][3]["resultado"] == "R"
    assert perfil["data"]["serieGrafico"][3]["x"] == 100
    assert perfil["data"]["serieGrafico"][3]["etiqueta"] == "R (Rechazo en 30–45 cm)"


# ---------------------------------------------------------------------------
# 8. Módulo 6: Proctor y Control en Obra
# ---------------------------------------------------------------------------
def test_proctor_y_control_en_obra():
    assert PROCTOR_PRESETS["UNE_NORMAL"]["volumenMoldeCm3"] == 1000
    assert PROCTOR_PRESETS["ASTM_ESTANDAR"]["golpesPorCapa"] == 25

    pt1 = calcular_punto_proctor({"pMoldeSueloAguaG": 6925, "pMoldeG": 5230, "humedadPct": 10.96}, 1000)
    assert pt1["ok"] is True
    assert pt1["data"]["gammaDGcm3"] == pytest.approx(1.53, abs=0.01)

    curva = ajustar_curva_proctor(EJEMPLO_PROCTOR_REF["puntos"], EJEMPLO_PROCTOR_REF["opciones"])
    assert curva["ok"] is True
    assert curva["data"]["gammaDMaxGcm3"] > 1.70
    assert 14 < curva["data"]["wOptPct"] < 17

    unilateral = ajustar_curva_proctor([
        {"humedadPct": 10, "gammaDGcm3": 1.50},
        {"humedadPct": 12, "gammaDGcm3": 1.62},
        {"humedadPct": 14, "gammaDGcm3": 1.72},
    ])
    assert unilateral["ok"] is False

    ctrl = evaluar_control_compactacion_obra(EJEMPLO_PROCTOR_REF["controlObra"])
    assert ctrl["ok"] is True
    assert ctrl["data"]["pSecG"] == pytest.approx(471.94, abs=0.05)
    assert ctrl["data"]["gammaDObraGcm3"] == pytest.approx(1.67, abs=0.01)
    assert ctrl["data"]["gradoCompactacionPct"] == pytest.approx(95.4, abs=0.1)
    assert ctrl["data"]["dictamen"] == "APROBADO"


# ---------------------------------------------------------------------------
# 9. Endpoints HTTP FastAPI (/api/suelos/*) y validación estricta Pydantic
# ---------------------------------------------------------------------------
def test_http_endpoints_suelos_y_seguridad():
    # Health existente intacto
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    # GET /api/suelos/ejemplos
    ej = client.get("/api/suelos/ejemplos")
    assert ej.status_code == 200
    ej_json = ej.json()
    assert ej_json["ok"] is True
    assert "fisicas" in ej_json["data"]["ejemplos"]
    assert "proctorPresets" in ej_json["data"]["catalogos"]

    # POST /api/suelos/base-cte
    r_cte = client.post("/api/suelos/base-cte", json={"suelosExpansivos": True, "phSolucionSaturada": 7.0})
    assert r_cte.status_code == 200
    assert r_cte.json()["data"]["grupoTerreno"] == "T3"
    assert r_cte.json()["data"]["suelo_salino_o_agresivo"] is True

    # POST /api/suelos/fisicas
    r_fis = client.post("/api/suelos/fisicas", json=EJEMPLO_FISICAS_REF)
    assert r_fis.status_code == 200
    assert r_fis.json()["data"]["nPct"] == pytest.approx(31.01, abs=0.2)

    # POST /api/suelos/atterberg
    r_att = client.post("/api/suelos/atterberg", json=EJEMPLO_ATTERBERG_ASTM)
    assert r_att.status_code == 200
    assert r_att.json()["data"]["clasificacionCasagrande"]["simbolo"] == "CL"

    # POST /api/suelos/granulometria
    r_gran = client.post("/api/suelos/granulometria", json=EJEMPLO_GRANULOMETRIA_TAMICES)
    assert r_gran.status_code == 200
    assert r_gran.json()["data"]["simbolo"] == "GP"

    # POST /api/suelos/reconocimiento
    r_rec = client.post("/api/suelos/reconocimiento", json=EJEMPLO_RECONOCIMIENTO_C2_T1)
    assert r_rec.status_code == 200
    assert r_rec.json()["data"]["dMaxM"] == 30

    # POST /api/suelos/spt
    r_spt = client.post("/api/suelos/spt", json={"lecturas": EJEMPLO_SPT_REF})
    assert r_spt.status_code == 200
    assert r_spt.json()["data"]["puntos"][1]["nSpt"] == 29
    assert r_spt.json()["data"]["puntos"][3]["resultado"] == "R"

    # POST /api/suelos/proctor (curva + control en obra)
    r_proc = client.post("/api/suelos/proctor", json=EJEMPLO_PROCTOR_REF)
    assert r_proc.status_code == 200
    assert r_proc.json()["data"]["controlObra"]["dictamen"] == "APROBADO"

    # Validación Pydantic estricta: rechaza NaN/Infinity, campos extra, tipos inválidos y listas vacías/desmedidas
    r_nan = client.post(
        "/api/suelos/fisicas",
        content='{"diametroCm": NaN, "alturaCm": 10, "psG": 365.75, "gammaSGcm3": 2.7}',
        headers={"Content-Type": "application/json"},
    )
    assert r_nan.status_code == 422

    r_extra = client.post("/api/suelos/fisicas", json={"campoDesconocido": 123})
    assert r_extra.status_code == 422

    r_empty_spt = client.post("/api/suelos/spt", json={"lecturas": []})
    assert r_empty_spt.status_code == 422

    r_oversized_spt = client.post(
        "/api/suelos/spt",
        json={"lecturas": [{"z": 1, "n0_15": 1, "n15_30": 1, "n30_45": 1}] * 201},
    )
    assert r_oversized_spt.status_code == 422


def test_ola1_cotas_fisicas_atterberg_fisicas_y_proctor():
    # Atterberg: humedad extrema 1e160 no debe causar OverflowError 500
    r_att_ext = client.post(
        "/api/suelos/atterberg",
        json={
            "metodoLL": "astm",
            "puntosLL": [
                {"golpes": 37, "humedadPct": 1e160},
                {"golpes": 19, "humedadPct": 26.0},
            ],
            "lpPct": 12.0,
        },
    )
    assert r_att_ext.status_code == 422

    # Físicas: altura/gammaS 1e160 deben rechazarse con 422
    assert client.post(
        "/api/suelos/fisicas",
        json={"diametroCm": 5.0, "alturaCm": 1e160, "psG": 365.75, "gammaSGcm3": 2.7},
    ).status_code == 422
    assert client.post(
        "/api/suelos/fisicas",
        json={"diametroCm": 5.0, "alturaCm": 10.0, "psG": 365.75, "gammaSGcm3": 1e160},
    ).status_code == 422

    # Proctor: densidades imposibles (> ZAV / > gamma_s) o molde minúsculo rechazados
    assert client.post(
        "/api/suelos/proctor",
        json={
            "opciones": {"gammaSGcm3": 2.65},
            "puntos": [
                {"humedadPct": 10.0, "gammaDGcm3": 10.0},
                {"humedadPct": 12.0, "gammaDGcm3": 11.0},
                {"humedadPct": 14.0, "gammaDGcm3": 9.5},
            ],
        },
    ).status_code == 422
    assert client.post(
        "/api/suelos/proctor",
        json={"opciones": {"volumenMoldeCm3": 1e-9}, "puntos": EJEMPLO_PROCTOR_REF["puntos"]},
    ).status_code == 422

    zav_directo = ajustar_curva_proctor(
        [
            {"humedadPct": 12.0, "gammaDGcm3": 2.5},
            {"humedadPct": 15.0, "gammaDGcm3": 2.6},
            {"humedadPct": 18.0, "gammaDGcm3": 2.4},
        ],
        {"gammaSGcm3": 2.65},
    )
    assert zav_directo["ok"] is False


def test_ola2_suelos_http_422_y_granulometria_invertida():
    # Errores de dominio deben devolver HTTP 422 (no 200 ok: false)
    r_empty = client.post("/api/suelos/fisicas", json={})
    assert r_empty.status_code == 422
    assert r_empty.json()["ok"] is False

    # Granulometría con D10 > D30 > D60 devuelve 200 con advertencia orientativa (no bloqueo estricto)
    r_d_inv = client.post(
        "/api/suelos/granulometria",
        json={"finosPct": 10.0, "gravaTotalPct": 40.0, "d10": 5.0, "d30": 2.0, "d60": 1.0},
    )
    assert r_d_inv.status_code == 200
    assert r_d_inv.json()["ok"] is True
    assert r_d_inv.json()["data"]["alertaOrdenGranulometrico"] is True
    assert len(r_d_inv.json()["warnings"]) > 0

    # Curva granulométrica por tamices no monotónica devuelve 200 con advertencia orientativa
    r_curva_inv = client.post(
        "/api/suelos/granulometria",
        json={
            "tamices": [
                {"aberturaMm": 4.75, "pasantePct": 40.0},
                {"aberturaMm": 2.0, "pasantePct": 75.0},
                {"aberturaMm": 0.075, "pasantePct": 5.0},
            ]
        },
    )
    assert r_curva_inv.status_code == 200
    assert r_curva_inv.json()["ok"] is True
    assert r_curva_inv.json()["data"]["alertaCurvaInvertida"] is True
    assert len(r_curva_inv.json()["warnings"]) > 0

    # Reconocimiento y Atterberg con cotas estrictas
    assert client.post("/api/suelos/reconocimiento", json={"grupoTerreno": "T1", "superficiePlantaM2": 1e9}).status_code == 422
    assert client.post(
        "/api/suelos/atterberg",
        json={"puntosLL": [{"golpes": 25, "humedadPct": 0.0}, {"golpes": 15, "humedadPct": 30.0}], "lpPct": 15.0},
    ).status_code == 422

    # SPT HTTP con rechazo temprano por tramo ("0-15", "15-30", "30-45") y rechazo 422 si faltan tramos sin rechazo
    r_spt_r = client.post(
        "/api/suelos/spt",
        json={
            "lecturas": [
                {"profundidadM": 2.0, "n0_15": "R"},
                {"profundidadM": 3.0, "n0_15": 10, "n15_30": "R"},
                {"profundidadM": 4.0, "n0_15": 35, "n15_30": 35, "n30_45": 35},
                {"profundidadM": 5.0, "n0_15": 8, "n15_30": 14, "n30_45": 18, "rechazo": True},
            ]
        },
    )
    assert r_spt_r.status_code == 200
    spt_data = r_spt_r.json()["data"]
    assert spt_data["puntos"][0]["resultadoEtiqueta"] == "R (Rechazo en asiento 0–15 cm)"
    assert spt_data["puntos"][1]["resultadoEtiqueta"] == "R (Rechazo en 15–30 cm)"
    assert spt_data["puntos"][2]["resultadoEtiqueta"] == "R (Rechazo en 30–45 cm)"
    assert spt_data["puntos"][3]["resultadoEtiqueta"] == "R (Rechazo en 30–45 cm)"
    assert any("piedra" in w.lower() for w in r_spt_r.json()["warnings"])

    assert client.post(
        "/api/suelos/spt",
        json={"lecturas": [{"profundidadM": 2.0, "n0_15": 12}]},
    ).status_code == 422
    assert client.post(
        "/api/suelos/spt",
        json={"lecturas": [{"profundidadM": 2.0, "n0_15": 12, "n15_30": 15}]},
    ).status_code == 422
    assert client.post(
        "/api/suelos/spt",
        json={"lecturas": [{"profundidadM": 3.0, "n0_15": "XYZ", "n15_30": 10, "n30_45": 10}]},
    ).status_code == 422
    assert client.post(
        "/api/suelos/spt",
        json={"lecturas": [{"profundidadM": 3.0, "n0_15": True, "n15_30": 10, "n30_45": 10}]},
    ).status_code == 422

    # Base CTE HTTP con opciones ampliadas de cimentación y rechazo ante valor desconocido
    r_pilotes = client.post(
        "/api/suelos/base-cte",
        json={"variabilidad": "baja", "cimentacionHabitual": "pilotes_micropilotes"},
    )
    assert r_pilotes.status_code == 200
    assert r_pilotes.json()["data"]["grupoTerreno"] == "T2"
    assert "Pilotes" in r_pilotes.json()["data"]["cimentacionLabel"]
    assert client.post(
        "/api/suelos/base-cte",
        json={"variabilidad": "baja", "cimentacionHabitual": "inexistente"},
    ).status_code == 422
