"""
Suite de unit tests e integración HTTP para el motor de Laboratorio de Áridos (Fase A).
"""

from __future__ import annotations

import json
import math
import os
import sys

from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.aridos.asesor import generar_recomendaciones_arido
from backend.aridos.fisicas import evaluar_fisicas
from backend.aridos.fuller import calcular_mezcla_fuller, calcular_mg_fuller
from backend.aridos.granulometria import analizar_granulometria
from backend.aridos.iteraciones import consolidar_iteraciones
from backend.aridos.mecanica import evaluar_mecanica
from backend.aridos.quimica import evaluar_quimica

client = TestClient(app)


def _assert_safe_json(payload: dict) -> None:
    raw = json.dumps(payload, allow_nan=False)
    assert "NaN" not in raw and "Infinity" not in raw


def test_fisicas_referencia_y_validaciones():
    # Caso de referencia: 24 kg arena seca, rho_rel=2.5 g/cm³, rho_conj=1.5 g/cm³ -> O=40%, V_conj=16 L, V_pasta=6.4 L
    res = evaluar_fisicas(
        {
            "tipoArido": "arena",
            "rhoConjKgDm3": 1.5,
            "rhoRelGCm3": 2.5,
            "masaSecaKg": 24.0,
        }
    )
    _assert_safe_json(res)
    assert res["ok"] is True
    d = res["data"]
    assert abs(d["oquedadPct"] - 40.0) <= 0.05
    assert abs(d["vConjL"] - 16.0) <= 0.01
    assert abs(d["vPastaL"] - 6.4) <= 0.01
    assert abs(d["coefAporte"] - 0.6) <= 0.005

    # Errores físicos explícitos
    bad_vol = evaluar_fisicas({"mSecoG": 1000, "vAguaIniMl": 500, "vAguaFinMl": 500})
    assert bad_vol["ok"] is False
    assert any("volumen final" in e.lower() for e in bad_vol["errors"])

    bad_dens = evaluar_fisicas({"rhoConjKgDm3": 2.8, "rhoRelGCm3": 2.6})
    assert bad_dens["ok"] is False
    assert any("no puede superar" in e.lower() for e in bad_dens["errors"])


def test_fuller_2_3_y_4_aridos():
    # Confirmar MG_fuller de referencia: D=16 -> 5.74, D=32 -> 6.69
    assert abs(calcular_mg_fuller(16.0) - 5.74) <= 0.01
    assert abs(calcular_mg_fuller(32.0) - 6.69) <= 0.01

    # Ajuste analítico (2 áridos): MG_A=3.33, MG_G=8.79, D=32 -> A ≈ 38.46%, G ≈ 61.54%
    r2 = calcular_mezcla_fuller(
        {
            "norma": "UNE",
            "dFullerMm": 32.0,
            "aridos": [
                {"nombre": "Arena", "slot": "arena", "mg": 3.33},
                {"nombre": "Grava", "slot": "grava", "mg": 8.79},
            ],
        }
    )
    _assert_safe_json(r2)
    assert r2["ok"] is True
    assert r2["data"]["metodoUsado"] == "analitico_2_aridos"
    p2 = {x["slot"]: x["porcentajePct"] for x in r2["data"]["proporciones"]}
    assert abs(p2["arena"] - 38.46) <= 0.1
    assert abs(p2["grava"] - 61.54) <= 0.1
    assert len(r2["data"]["curvasIndividuales"]) == 2
    assert len(r2["data"]["curvasIndividuales"][0]["puntos"]) == len(r2["data"]["curvaMezcla"])

    # Ajuste analítico (3 áridos): MG_A=4.56, MG_g=7.65 (D=16), MG_G=9.09 (D=32) -> A≈44.23%, g≈27.41%, G≈28.36%
    r3 = calcular_mezcla_fuller(
        {
            "norma": "UNE",
            "dFullerMm": 32.0,
            "dIntermedioMm": 16.0,
            "aridos": [
                {"nombre": "Arena", "slot": "arena", "mg": 4.56, "dMaxMm": 4.0},
                {"nombre": "Gravilla", "slot": "gravilla", "mg": 7.65, "dMaxMm": 16.0},
                {"nombre": "Grava", "slot": "grava", "mg": 9.09, "dMaxMm": 32.0},
            ],
        }
    )
    _assert_safe_json(r3)
    assert r3["ok"] is True
    assert r3["data"]["metodoUsado"] == "analitico_3_aridos"
    p3 = {x["slot"]: x["porcentajePct"] for x in r3["data"]["proporciones"]}
    assert abs(p3["arena"] - 44.23) <= 0.15
    assert abs(p3["gravilla"] - 27.41) <= 0.15
    assert abs(p3["grava"] - 28.36) <= 0.1
    assert len(r3["data"]["curvasIndividuales"]) == 3
    assert all(len(c["puntos"]) == len(r3["data"]["curvaMezcla"]) for c in r3["data"]["curvasIndividuales"])

    # 4 áridos (optimización restringida): todos >= 0, suma 100%, RMSE finito válido
    r4 = calcular_mezcla_fuller(
        {
            "norma": "UNE",
            "dFullerMm": 32.0,
            "aridos": [
                {"nombre": "Arena Fina", "slot": "arena", "mg": 3.4},
                {"nombre": "Arena Triturada", "slot": "gravilla", "mg": 5.2},
                {"nombre": "Gravilla", "slot": "grava", "mg": 7.7},
                {"nombre": "Grava", "slot": "grava2", "mg": 9.3},
            ],
        }
    )
    _assert_safe_json(r4)
    assert r4["ok"] is True
    assert r4["data"]["metodoUsado"] == "optimizacion_restringida"
    pcts = [x["porcentajePct"] for x in r4["data"]["proporciones"]]
    assert all(p >= 0.0 for p in pcts)
    assert abs(sum(pcts) - 100.0) <= 0.05
    assert math.isfinite(r4["data"]["rmsePct"]) and r4["data"]["rmsePct"] >= 0.0
    assert len(r4["data"]["curvasIndividuales"]) == 4
    assert all(len(c["puntos"]) == len(r4["data"]["curvaMezcla"]) for c in r4["data"]["curvasIndividuales"])


def test_mecanica_y_quimica():
    # Los Ángeles (5000 g -> 3800 g = 24% -> apto), Lajas (350/1000 = 35% -> apto), Forma (Cf = 0.15 -> advertencia aceptable)
    # V_granos = 0.15 * pi * sumL3 / 6
    v_cf = (0.15 * math.pi * 350.0) / 6.0
    mec = evaluar_mecanica(
        {
            "tipoArido": "grava",
            "laInitialG": 5000.0,
            "laFinalG": 3800.0,
            "mallasTotalG": 1000.0,
            "barrasPasaG": 350.0,
            "vGranosCm3": v_cf,
            "sumL3Cm3": 350.0,
        }
    )
    _assert_safe_json(mec)
    assert mec["ok"] is True
    assert mec["data"]["laCoefPct"] == 24.0
    assert mec["data"]["laDictamen"]["estado"] == "apto"
    assert mec["data"]["iLajasPct"] == 35.0
    assert mec["data"]["lajasDictamen"]["estado"] == "apto"
    assert abs(mec["data"]["cf"] - 0.15) <= 0.001
    assert mec["data"]["formaDictamen"]["categoria"] == "aceptable"

    # Cloruros por tipo de hormigón (0.04% pasa en armado<=0.05% pero rechaza en pretensado<=0.03%)
    cl_arm = evaluar_quimica({"tipoArido": "arena", "tipoHormigon": "armado", "clorurosPct": 0.04})
    cl_pre = evaluar_quimica({"tipoArido": "arena", "tipoHormigon": "pretensado", "clorurosPct": 0.04})
    assert cl_arm["data"]["clorurosDictamen"]["estado"] == "apto"
    assert cl_pre["data"]["clorurosDictamen"]["estado"] == "rechazo"

    # Piritas con corrección estequiométrica: delta_s = s_total - 0.4 * so3 = 0.40 - 0.4 * 0.50 = 0.20 (apto <= 0.25)
    pir = evaluar_quimica(
        {
            "tipoArido": "arena",
            "azufreTotalPct": 0.40,
            "sulfatosSo3Pct": 0.50,
            "finosMuestraG": 1000.0,
            "finosOllaG": 55.0,
            "finosOrigen": "rodado",
            "pasanteFinosGranulometriaPct": 1.0,  # diferencia 4.5% > 2% -> alerta
            "eaArcillaMm": 100.0,
            "eaArenaMm": 72.0,  # 70-75% -> advertencia
        }
    )
    _assert_safe_json(pir)
    assert pir["ok"] is True
    assert pir["data"]["deltaSPiritasPct"] == 0.2
    assert pir["data"]["piritasDictamen"]["estado"] == "apto"
    assert pir["data"]["eaDictamen"]["estado"] == "advertencia"
    assert any("discrepancia" in w.lower() for w in pir["warnings"])

    # Errores físicos explícitos en química
    bad_finos = evaluar_quimica({"finosMuestraG": 100.0, "finosOllaG": 120.0})
    assert bad_finos["ok"] is False
    bad_ea = evaluar_quimica({"eaArcillaMm": 80.0, "eaArenaMm": 90.0})
    assert bad_ea["ok"] is False


def test_granulometria_y_asesor_alineado():
    gran = analizar_granulometria(
        {
            "norma": "UNE",
            "tipoArido": "arena",
            "tamices": [
                {"aberturaMm": 4.0, "retenidoG": 40.0},
                {"aberturaMm": 2.0, "retenidoG": 160.0},
                {"aberturaMm": 1.0, "retenidoG": 200.0},
                {"aberturaMm": 0.5, "retenidoG": 220.0},
                {"aberturaMm": 0.25, "retenidoG": 180.0},
                {"aberturaMm": 0.125, "retenidoG": 110.0},
                {"aberturaMm": 0.063, "retenidoG": 30.0},
                {"aberturaMm": 0.0, "retenidoG": 60.0},
            ],
        }
    )
    _assert_safe_json(gran)
    assert gran["ok"] is True
    assert gran["data"]["muestraTotalG"] == 1000.0
    assert gran["data"]["pasanteFinosPct"] == 6.0
    assert gran["data"]["husoArena"]["techosFinos"]["rodadoMax6Pct"] is True

    # Asesor alineado con efecto camisa, LA 25-40 y cloruros en triturado
    recs = generar_recomendaciones_arido(
        "grava",
        "triturado_granitico",
        "armado",
        {
            "fisicas": {"absCoefPct": 1.4, "absorcionDictamen": {"estado": "advertencia"}},
            "mecanica": {"laCoefPct": 30.0},
            "granulometria": {"ensayado": False},
            "quimica": {
                "clorurosPct": 0.08,
                "clorurosDictamen": {"estado": "rechazo", "limitePct": 0.05},
                "sulfatosSo3Pct": 0.9,
            },
        },
    )
    titulos = " | ".join(r["titulo"].lower() for r in recs)
    assert "camisa" in titulos
    assert "los ángeles 25%–40%" in titulos
    assert "cloruros" in titulos
    assert "sulfatos" in titulos


def test_iteraciones_5_modelos_y_semaforo():
    base_reps = [
        {"mRecG": 3200, "mLlenoG": 19700, "vRecL": 10, "mSecoG": 1000, "vAguaIniMl": 500, "vAguaFinMl": 880},
        {"mRecG": 3200, "mLlenoG": 19800, "vRecL": 10, "mSecoG": 1000, "vAguaIniMl": 500, "vAguaFinMl": 878},
        {"mRecG": 3200, "mLlenoG": 19750, "vRecL": 10, "mSecoG": 1000, "vAguaIniMl": 500, "vAguaFinMl": 881},
        {"mRecG": 3200, "mLlenoG": 22500, "vRecL": 10, "mSecoG": 1000, "vAguaIniMl": 500, "vAguaFinMl": 860},
    ]
    for model in ("mean", "median", "trimmed", "conservative", "latest"):
        res = consolidar_iteraciones({"tipoArido": "arena", "modeloEstadistico": model, "iteraciones": base_reps})
        _assert_safe_json(res)
        assert res["ok"] is True
        assert res["data"]["consolidado"]["rhoConjKgDm3"] is not None

    # Semáforo ok (baja dispersión)
    ok_res = consolidar_iteraciones({"tipoArido": "arena", "iteraciones": base_reps[:2]})
    assert ok_res["data"]["homogeneidad"]["nivel"] == "ok"

    # Semáforo warn (CV entre 8% y 18%)
    warn_res = consolidar_iteraciones(
        {
            "tipoArido": "grava",
            "iteraciones": [
                {"laInitialG": 5000, "laFinalG": 3900},  # LA = 22%
                {"laInitialG": 5000, "laFinalG": 3600},  # LA = 28% (CV ~16.9%)
            ],
        }
    )
    assert warn_res["data"]["homogeneidad"]["nivel"] == "warn"

    # Semáforo bad (CV > 18%)
    bad_res = consolidar_iteraciones(
        {
            "tipoArido": "grava",
            "iteraciones": [
                {"laInitialG": 5000, "laFinalG": 4500},  # LA = 10%
                {"laInitialG": 5000, "laFinalG": 3000},  # LA = 40%
            ],
        }
    )
    assert bad_res["data"]["homogeneidad"]["nivel"] == "bad"


def test_http_endpoints_aridos_y_seguridad_422():
    # GET ejemplos
    ej = client.get("/api/aridos/ejemplos")
    assert ej.status_code == 200
    ej_json = ej.json()
    assert ej_json["ok"] is True
    assert "fuller3Aridos" in ej_json["data"]

    # POST evaluar con payload válido
    ev_ok = client.post("/api/aridos/evaluar", json=ej_json["data"]["evaluacionArena"])
    assert ev_ok.status_code == 200
    assert ev_ok.json()["ok"] is True
    _assert_safe_json(ev_ok.json())

    # POST fuller con 3 áridos
    fl_ok = client.post("/api/aridos/fuller", json=ej_json["data"]["fuller3Aridos"])
    assert fl_ok.status_code == 200
    assert fl_ok.json()["ok"] is True

    # POST iteraciones con 2 réplicas
    it_ok = client.post(
        "/api/aridos/iteraciones",
        json={
            "tipoArido": "arena",
            "iteraciones": [
                {"mRecG": 3200, "mLlenoG": 19700, "vRecL": 10},
                {"mRecG": 3200, "mLlenoG": 19750, "vRecL": 10},
            ],
        },
    )
    assert it_ok.status_code == 200
    assert it_ok.json()["data"]["homogeneidad"]["nivel"] == "ok"

    # HTTP 422 ante NaN crudo en JSON
    nan_resp = client.post(
        "/api/aridos/evaluar",
        content='{"rhoConjKgDm3": NaN}',
        headers={"Content-Type": "application/json"},
    )
    assert nan_resp.status_code == 422

    # HTTP 422 ante campos extra (extra="forbid")
    extra_resp = client.post("/api/aridos/evaluar", json={"campoInventado": 123})
    assert extra_resp.status_code == 422

    # HTTP 422 ante listas vacías
    empty_it = client.post("/api/aridos/iteraciones", json={"iteraciones": []})
    assert empty_it.status_code == 422
    empty_fl = client.post("/api/aridos/fuller", json={"aridos": [{"mg": 4.0}]})
    assert empty_fl.status_code == 422

    # HTTP 422 ante pesos retenidos negativos en tamices
    neg_sieve = client.post(
        "/api/aridos/evaluar",
        json={"tamices": [{"aberturaMm": 4.75, "retenidoG": -5.0}]},
    )
    assert neg_sieve.status_code == 422


def test_ola1_aridos_cotas_fisicas_densidad():
    r_ext = client.post(
        "/api/aridos/evaluar",
        json={"tipoArido": "arena", "rhoConjKgDm3": 1.5, "rhoRelGCm3": 1e160},
    )
    assert r_ext.status_code == 422

    r_direct = evaluar_fisicas({"tipoArido": "arena", "rhoConjKgDm3": 1.5, "rhoRelGCm3": 100.0})
    assert r_direct["ok"] is False


def test_ola2_aridos_http_422_y_fuller_mg_identicos():
    # Errores de dominio en /api/aridos/* deben devolver HTTP 422
    r_bad = client.post(
        "/api/aridos/evaluar",
        json={"tipoArido": "arena", "mRecG": 200.0, "mLlenoG": 100.0},
    )
    assert r_bad.status_code == 422
    assert r_bad.json()["ok"] is False

    # Equivalente de arena con altura de arcilla 0 o negativa rechazado con 422
    assert client.post(
        "/api/aridos/evaluar",
        json={"tipoArido": "arena", "eaArcillaMm": 0.0, "eaArenaMm": 50.0},
    ).status_code == 422

    # Fuller con módulos granulométricos idénticos rechazado con 422
    r_fuller_dup = client.post(
        "/api/aridos/fuller",
        json={
            "norma": "UNE",
            "dFullerMm": 32.0,
            "aridos": [
                {"nombre": "A1", "slot": "arena", "mg": 4.5},
                {"nombre": "A2", "slot": "grava", "mg": 4.5},
            ],
        },
    )
    assert r_fuller_dup.status_code == 422
    assert r_fuller_dup.json()["ok"] is False
