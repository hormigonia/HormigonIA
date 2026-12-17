"""
Suite de unit tests e integración HTTP para el motor de Producción y Curado (Fase A).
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
from backend.produccion.clima import evaluar_clima_y_curado
from backend.produccion.probetas import evaluar_probetas_lote
from backend.produccion.recepcion import evaluar_recepcion_hormigon
from backend.produccion.reologia import corregir_reologia, recalcular_reologia, simular_reologia
from backend.produccion.validators import menzel_evaporation_rate

client = TestClient(app)


def _assert_safe_json(payload: dict) -> None:
    raw = json.dumps(payload, allow_nan=False)
    assert "NaN" not in raw and "Infinity" not in raw


def test_reologia_wet_sin_explosion_de_solidos_y_proporcional():
    # Exceso leve (+2 mm sobre sTarget=100 mm, t1=0 para evaluar slumpFresco exacto):
    # antes dividía por delta_tau_abs y sugería miles de kg; ahora debe ser pequeño y proporcional.
    base = {
        "sTarget": 100.0,
        "s1": 102.0,
        "t1": 0.0,
        "tc": 20.0,
        "cementBaseM3": 350.0,
        "sandDryWeight": 800.0,
        "gravillaDryWeight": 300.0,
        "gravaDryWeight": 700.0,
        "grava2DryWeight": 100.0,
        "waterTargetM3": 175.0,
        "wcMax": 0.50,
        "pilotVolumeL": 80.0,
    }
    res_leve = corregir_reologia(base)
    _assert_safe_json(res_leve)
    assert res_leve["ok"] is True
    corr_leve = res_leve["data"]["correction"]
    assert corr_leve["type"] == "wet"
    assert 0.0 < corr_leve["solidsKg"] < 2.0

    # Exceso mayor (+40 mm): debe crecer proporcionalmente sin explotar y sin superar tope del 15% mortero
    res_mayor = corregir_reologia({**base, "s1": 140.0})
    _assert_safe_json(res_mayor)
    assert res_mayor["ok"] is True
    corr_mayor = res_mayor["data"]["correction"]
    assert corr_mayor["type"] == "wet"
    assert corr_mayor["solidsKg"] > corr_leve["solidsKg"]
    assert corr_mayor["solidsKg"] <= 0.15 * (350.0 + 800.0) * 0.08 + 0.01

    # Exceso nulo (s1 == sTarget, t1=0) -> solidsKg == 0
    res_exacto = corregir_reologia({**base, "s1": 100.0})
    assert res_exacto["ok"] is True
    assert res_exacto["data"]["validated"] is True
    assert res_exacto["data"]["correction"]["solidsKg"] == 0.0


def test_menzel_temperatura_extrema_negativa_y_viento_mas_4():
    # T = -25 °C (< -18 °C): nunca debe lanzar excepción de complejos ni devolver NaN
    evap_frio = menzel_evaporation_rate(-25.0, -25.0, 60.0, 20.0)
    assert evap_frio == 0.0

    sim_frio = simular_reologia(
        {
            "sTarget": 100.0,
            "tempAmbient": -25.0,
            "tempWater": 5.0,
            "tc": -25.0,
            "rh": 60.0,
            "wind": 20.0,
        }
    )
    _assert_safe_json(sim_frio)
    assert sim_frio["ok"] is True
    assert sim_frio["data"]["evapRate"] == 0.0

    # Verificar uso de (wind + 4.0) en lugar del antiguo (wind + 0.4)
    evap_pos = menzel_evaporation_rate(28.0, 26.0, 35.0, 10.0)
    expected = 5.0 * ((28.0 + 18.0) ** 2.5 - 0.35 * ((26.0 + 18.0) ** 2.5)) * (10.0 + 4.0) * 1e-6
    assert abs(evap_pos - expected) < 1e-9

    # Endpoint /api/produccion/clima con T=-25 °C
    resp = client.post(
        "/api/produccion/clima",
        json={
            "lat": -54.8,
            "lon": -68.3,
            "tempAmbient": -25.0,
            "tempConcrete": -25.0,
            "rh": 65.0,
            "wind": 18.0,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    _assert_safe_json(body)
    assert body["ok"] is True
    assert body["data"]["evapRate"] == 0.0
    assert body["data"]["curingDays"] >= 14
    assert len(body["data"]["freezeAlerts"]) >= 1


def test_density_real_grava2_rendimiento_relativo_y_aire_gravimetrico():
    sim_a = simular_reologia(
        {
            "sTarget": 100.0,
            "densityReal": 2280.0,
            "cementBaseM3": 350.0,
            "sandDryWeight": 750.0,
            "gravillaDryWeight": 300.0,
            "gravaDryWeight": 500.0,
            "grava2DryWeight": 250.0,
            "waterTargetM3": 175.0,
        }
    )
    assert sim_a["ok"] is True
    assert sim_a["data"]["densityUsed"] == 2280.0
    assert sim_a["data"]["rhoTeorica"] == 2325.0

    corr = corregir_reologia(
        {
            "sTarget": 100.0,
            "s1": 75.0,
            "t1": 15.0,
            "tc": 22.0,
            "densityReal": 2260.0,
            "cementBaseM3": 350.0,
            "sandDryWeight": 750.0,
            "gravillaDryWeight": 300.0,
            "gravaDryWeight": 500.0,
            "grava2DryWeight": 250.0,
            "waterTargetM3": 175.0,
            "wcMax": 0.50,
            "pilotVolumeL": 80.0,
            "airPct": 1.5,
        }
    )
    _assert_safe_json(corr)
    assert corr["ok"] is True
    d = corr["data"]
    # Ry = rhoTeorica / rhoReal = 2325 / 2260 ≈ 1.0288
    assert abs(d["rendimientoRelativo"] - (2325.0 / 2260.0)) < 0.002
    assert d["aireGravimetricoPct"] > 1.5
    assert d["correction"]["type"] == "dry"

    rec = recalcular_reologia(
        {
            "cementBaseM3": 350.0,
            "sandDryWeight": 750.0,
            "gravillaDryWeight": 300.0,
            "gravaDryWeight": 500.0,
            "grava2DryWeight": 250.0,
            "waterTargetM3": 175.0,
            "deltaW": 1.0,
            "deltaC": 2.0,
            "deltaSand": 0.0,
            "pilotVolumeL": 80.0,
            "densityReal": 2260.0,
            "airPct": 1.5,
        }
    )
    _assert_safe_json(rec)
    assert rec["ok"] is True
    rd = rec["data"]
    assert rd["grava2DryWeight"] > 0.0
    assert rd["realVolumeProducedL"] > 80.0
    assert rd["rendimientoRelativo"] > 1.0


def test_clima_curado_cementos_normas_lluvia_y_alta_evaporacion():
    # Templado CIRSOC 201: normal 7 d vs puzolánico LC3 10 d
    c_normal = evaluar_clima_y_curado(20.0, 60.0, 8.0, norma="CIRSOC_201", cement_category="CPC40")
    c_lc3 = evaluar_clima_y_curado(20.0, 60.0, 8.0, norma="CIRSOC_201", cement_category="LC3")
    assert c_normal["data"]["curingDays"] == 7
    assert c_lc3["data"]["curingDays"] == 10

    # CódE-21 con exposición marina XS3 -> mínimo 10 d
    c_une_xs3 = evaluar_clima_y_curado(20.0, 60.0, 8.0, norma="CODE_21_UNE", cement_category="CPC40", exposure_class="XS3")
    assert c_une_xs3["data"]["curingDays"] == 10

    # Alta evaporación + lluvia en serie horaria
    c_hot = evaluar_clima_y_curado(
        34.0,
        20.0,
        35.0,
        hourly={
            "time": ["2026-12-15T12:00", "2026-12-15T13:00"],
            "temperature_2m": [34.0, 35.0],
            "relative_humidity_2m": [20.0, 18.0],
            "wind_speed_10m": [35.0, 40.0],
            "precipitation": [0.0, 2.5],
            "precipitation_probability": [10, 75],
        },
        temp_concrete_c=35.0,
    )
    _assert_safe_json(c_hot)
    assert c_hot["ok"] is True
    assert c_hot["data"]["evapRate"] > 1.0
    assert c_hot["data"]["waterFrequencyHours"] == 3
    assert len(c_hot["data"]["rainAlerts"]) == 1


def test_recepcion_cirsoc_iram1666_y_code21_une():
    # CIRSOC 201 conforme dentro de IRAM 1666 (±2 cm para nominal 10 cm)
    r_ok = client.post(
        "/api/produccion/recepcion",
        json={
            "norma": "CIRSOC_201",
            "remito_numero": "REM-101",
            "clase_especificada": "H-25",
            "asentamiento_medido_cm": 11.5,
            "asentamiento_nominal_cm": 10.0,
            "temp_ambiente_c": 22.0,
            "temp_hormigon_c": 24.0,
            "tiempo_descarga_min": 60.0,
            "agua_agregada_litros": 0.0,
            "probetas_moldeadas": 4,
            "fecha_moldeo_iso": "2026-12-01",
        },
    )
    assert r_ok.status_code == 200
    d_ok = r_ok.json()["data"]
    assert d_ok["asentamiento"]["tolerancia_cm"] == 2.0
    assert d_ok["asentamiento"]["conforme"] is True
    assert d_ok["dictamen"] == "CONFORME"
    assert d_ok["fechas_ensayo_programadas"]["7_dias_iso"] == "2026-12-08"
    assert d_ok["fechas_ensayo_programadas"]["28_dias_iso"] == "2026-12-29"

    # CIRSOC 201 con tiempo > 90 min, temp > 32 °C y agua agregada
    r_bad = evaluar_recepcion_hormigon(
        {
            "norma": "CIRSOC_201",
            "remito_numero": "REM-102",
            "clase_especificada": "H-30",
            "asentamiento_medido_cm": 4.0,
            "asentamiento_nominal_cm": 5.0,
            "temp_hormigon_c": 34.0,
            "tiempo_descarga_min": 95.0,
            "agua_agregada_litros": 15.0,
            "probetas_moldeadas": 4,
        }
    )
    _assert_safe_json(r_bad)
    assert r_bad["ok"] is True
    db = r_bad["data"]
    assert db["asentamiento"]["tolerancia_cm"] == 1.0
    assert db["asentamiento"]["conforme"] is True
    assert db["tiempo_descarga"]["conforme"] is False
    assert db["temperaturas"]["conforme"] is False
    assert db["dictamen"] == "NO CONFORME"
    assert len(db["alertas"]) >= 3

    # CódE-21 consistencia Fluida (90-160 mm) y Líquida (150-220 mm)
    r_une = evaluar_recepcion_hormigon(
        {
            "norma": "CODE_21_UNE",
            "remito_numero": "ALB-201",
            "clase_especificada": "HA-30",
            "consistencia_especificada": "Fluida",
            "asentamiento_medido_cm": 13.0,
            "asentamiento_nominal_cm": 12.0,
            "tiempo_descarga_min": 50.0,
            "temp_hormigon_c": 21.0,
        }
    )
    assert r_une["ok"] is True
    assert r_une["data"]["asentamiento"]["rango_admisible_mm"] == [90.0, 160.0]
    assert r_une["data"]["dictamen"] == "CONFORME"


def test_probetas_conversion_recorrido_y_conformidad_lote():
    # Conversión exacta carga -> MPa para 100x200 y 150x300 + esbeltez h/d=1.50
    area_100 = math.pi * (100.0 ** 2) / 4.0
    carga_100 = 30.0 * area_100 / 1000.0  # 30.0 MPa exactos en 100x200
    area_150 = math.pi * (150.0 ** 2) / 4.0
    carga_150 = 32.0 * area_150 / 1000.0  # 32.0 MPa exactos en 150x300

    res_conv = evaluar_probetas_lote(
        {
            "norma": "CIRSOC_201",
            "modo_control": "MODO_1",
            "fc_especificada_mpa": 25.0,
            "amasadas": [
                {
                    "id_amasada": "A-1",
                    "probetas": [
                        {"molde": "100x200", "carga_kn": carga_100},
                        {"molde": "150x300", "carga_kn": carga_150},
                    ],
                },
                {
                    "id_amasada": "A-2",
                    "probetas": [
                        {"molde": "personalizado", "diametro_mm": 100.0, "altura_mm": 150.0, "carga_kn": carga_100},
                        {"molde": "150x300", "tension_mpa": 29.0},
                    ],
                },
                {
                    "id_amasada": "A-3",
                    "probetas": [
                        {"molde": "150x300", "tension_mpa": 27.0},
                        {"molde": "150x300", "tension_mpa": 28.0},
                    ],
                },
            ],
        }
    )
    _assert_safe_json(res_conv)
    assert res_conv["ok"] is True
    a1, a2, _ = res_conv["data"]["amasadas"]
    # En CIRSOC 200-24 (art. 6.1.6.1), probetas 10x20 cm aplican factor tamaño 0.95 -> 30.0 * 0.95 = 28.50 MPa
    assert abs(a1["probetas"][0]["factor_tamano"] - 0.95) < 1e-4
    assert abs(a1["probetas"][0]["tension_corregida_mpa"] - 28.5) < 0.05
    assert abs(a1["probetas"][1]["tension_corregida_mpa"] - 32.0) < 0.05
    # h/d = 1.50 en 100x150 (molde personalizado): factor esbeltez 0.96 -> 30 * 0.96 = 28.80 MPa
    assert abs(a2["probetas"][0]["factor_esbeltez"] - 0.96) < 1e-4
    assert abs(a2["probetas"][0]["tension_corregida_mpa"] - 28.8) < 0.05
    assert res_conv["data"]["conformidad_lote"]["conforme"] is True

    # CIRSOC 200-24 Modo 1 para f'c > 35 MPa (art. 6.2.3.7): ind >= f'c - 0.10*f'c (45 -> 40.5 MPa)
    res_m1_45 = evaluar_probetas_lote(
        {
            "norma": "CIRSOC_201",
            "modo_control": "MODO_1",
            "fc_especificada_mpa": 45.0,
            "amasadas": [
                {"id_amasada": "H45-1", "probetas": [{"molde": "150x300", "tension_mpa": 41.0}, {"molde": "150x300", "tension_mpa": 41.2}]},
                {"id_amasada": "H45-2", "probetas": [{"molde": "150x300", "tension_mpa": 47.0}, {"molde": "150x300", "tension_mpa": 48.0}]},
                {"id_amasada": "H45-3", "probetas": [{"molde": "150x300", "tension_mpa": 48.0}, {"molde": "150x300", "tension_mpa": 49.0}]},
            ],
        }
    )
    assert res_m1_45["ok"] is True
    assert abs(res_m1_45["data"]["conformidad_lote"]["requerido_individual_mpa"] - 40.5) < 1e-4
    assert res_m1_45["data"]["conformidad_lote"]["conforme"] is True

    # Recorrido excesivo en CIRSOC (> 15% con 2 probetas) anula la amasada y la excluye del lote
    res_anulada = evaluar_probetas_lote(
        {
            "norma": "CIRSOC_201",
            "modo_control": "MODO_1",
            "fc_especificada_mpa": 25.0,
            "amasadas": [
                {
                    "id_amasada": "A-MALA",
                    "probetas": [
                        {"molde": "150x300", "tension_mpa": 18.0},
                        {"molde": "150x300", "tension_mpa": 32.0},
                    ],
                },
                {
                    "id_amasada": "A-OK1",
                    "probetas": [
                        {"molde": "150x300", "tension_mpa": 27.0},
                        {"molde": "150x300", "tension_mpa": 28.0},
                    ],
                },
                {
                    "id_amasada": "A-OK2",
                    "probetas": [
                        {"molde": "150x300", "tension_mpa": 29.0},
                        {"molde": "150x300", "tension_mpa": 30.0},
                    ],
                },
                {
                    "id_amasada": "A-OK3",
                    "probetas": [
                        {"molde": "150x300", "tension_mpa": 26.5},
                        {"molde": "150x300", "tension_mpa": 27.5},
                    ],
                },
            ],
        }
    )
    assert res_anulada["ok"] is True
    assert res_anulada["data"]["amasadas"][0]["anulada"] is True
    assert res_anulada["data"]["resumen"]["amasadas_anuladas"] == 1
    assert res_anulada["data"]["resumen"]["amasadas_validas"] == 3
    assert res_anulada["data"]["conformidad_lote"]["conforme"] is True

    # CIRSOC 201 MODO_2 rechazado si alguna individual < f'c o media móvil < f'c + 5
    res_m2_fail = evaluar_probetas_lote(
        {
            "norma": "CIRSOC_201",
            "modo_control": "MODO_2",
            "fc_especificada_mpa": 25.0,
            "amasadas": [
                {"id_amasada": "A1", "probetas": [{"molde": "150x300", "tension_mpa": 24.0}, {"molde": "150x300", "tension_mpa": 24.5}]},
                {"id_amasada": "A2", "probetas": [{"molde": "150x300", "tension_mpa": 32.0}, {"molde": "150x300", "tension_mpa": 33.0}]},
                {"id_amasada": "A3", "probetas": [{"molde": "150x300", "tension_mpa": 33.0}, {"molde": "150x300", "tension_mpa": 34.0}]},
            ],
        }
    )
    assert res_m2_fail["ok"] is True
    assert res_m2_fail["data"]["conformidad_lote"]["conforme"] is False

    # CódE-21: recorrido > 13% (2 probetas) anula amasada y CONTROL_100
    res_une_100 = evaluar_probetas_lote(
        {
            "norma": "CODE_21_UNE",
            "modo_control": "CONTROL_100",
            "fc_especificada_mpa": 25.0,
            "amasadas": [
                {"id_amasada": "U-ANULADA", "probetas": [{"molde": "150x300", "tension_mpa": 20.0}, {"molde": "150x300", "tension_mpa": 24.0}]},
                {"id_amasada": "U-1", "probetas": [{"molde": "150x300", "tension_mpa": 26.0}, {"molde": "150x300", "tension_mpa": 27.0}]},
                {"id_amasada": "U-2", "probetas": [{"molde": "150x300", "tension_mpa": 28.0}, {"molde": "150x300", "tension_mpa": 29.0}]},
            ],
        }
    )
    assert res_une_100["ok"] is True
    assert res_une_100["data"]["amasadas"][0]["anulada"] is True
    assert res_une_100["data"]["conformidad_lote"]["conforme"] is True

    # CódE-21 Caso 3 (K_3 = 0.88; media AM-1 = 30.5 -> f_est = 0.88 * 30.5 = 26.84 >= 25.0 -> CONFORME)
    res_une = client.post(
        "/api/produccion/probetas",
        json={
            "norma": "CODE_21_UNE",
            "modo_control": "ESTADISTICO_CASO_3",
            "fc_especificada_mpa": 25.0,
            "amasadas": [
                {"id_amasada": "AM-1", "probetas": [{"molde": "150x300", "tension_mpa": 30.0}, {"molde": "150x300", "tension_mpa": 31.0}]},
                {"id_amasada": "AM-2", "probetas": [{"molde": "150x300", "tension_mpa": 32.0}, {"molde": "150x300", "tension_mpa": 33.0}]},
                {"id_amasada": "AM-3", "probetas": [{"molde": "150x300", "tension_mpa": 34.0}, {"molde": "150x300", "tension_mpa": 35.0}]},
            ],
        },
    )
    assert res_une.status_code == 200
    conf_une = res_une.json()["data"]["conformidad_lote"]
    assert conf_une["k_n"] == 0.88
    assert conf_une["f_est_mpa"] == 26.84
    assert conf_une["conforme"] is True


def test_validacion_estricta_http_422_y_compatibilidad_legacy():
    # NaN / Infinity rechazados por Pydantic (422)
    r_nan = client.post(
        "/api/produccion/reologia/simular",
        content='{"sTarget": NaN}',
        headers={"Content-Type": "application/json"},
    )
    assert r_nan.status_code == 422

    # Extra fields prohibidos (422)
    r_extra = client.post(
        "/api/produccion/clima",
        json={"lat": -34.6, "lon": -58.38, "campoInventado": 123},
    )
    assert r_extra.status_code == 422

    # Divisores en cero prohibidos (422)
    assert client.post("/api/produccion/reologia/corregir", json={"ksp": 0}).status_code == 422
    assert client.post("/api/produccion/reologia/corregir", json={"wcMax": 0}).status_code == 422
    assert client.post("/api/produccion/reologia/corregir", json={"densityReal": 0}).status_code == 422
    assert client.post("/api/produccion/reologia/recalcular", json={"pilotVolumeL": 0}).status_code == 422
    assert client.post(
        "/api/produccion/probetas",
        json={"fc_especificada_mpa": 25.0, "amasadas": []},
    ).status_code == 422
    assert client.post(
        "/api/produccion/probetas",
        json={
            "fc_especificada_mpa": 25.0,
            "amasadas": [{"id_amasada": "A1", "probetas": [{"molde": "personalizado", "diametro_mm": 0, "altura_mm": 200, "carga_kn": 100}]}],
        },
    ).status_code == 422

    # Compatibilidad legacy en /api/reologia/* y /api/geotecnia/hormigon-fresco/evaluar
    r_leg_sim = client.post(
        "/api/reologia/simular",
        json={
            "sTarget": 100,
            "s1": 90,
            "t1": 15,
            "tc": 22,
            "densityReal": None,
            "cementBaseM3": 350,
            "sandDryWeight": 800,
            "gravillaDryWeight": 300,
            "gravaDryWeight": 700,
            "grava2DryWeight": 0,
            "waterTargetM3": 175,
            "wcMax": 0.5,
            "pilotVolumeL": 80,
            "k20": 0.01,
            "ksp": 500,
            "beta": 1000,
            "tempAmbient": 25,
            "tempWater": 15,
            "rh": 50,
            "wind": 10,
        },
    )
    assert r_leg_sim.status_code == 200
    assert "timeline" in r_leg_sim.json()

    r_leg_corr = client.post("/api/reologia/corregir", json={"sTarget": 100, "s1": 120, "pilotVolumeL": 80})
    assert r_leg_corr.status_code == 200
    assert r_leg_corr.json()["correction"]["type"] == "wet"

    r_leg_rec = client.post("/api/reologia/recalcular", json={"cementBaseM3": 350, "pilotVolumeL": 80})
    assert r_leg_rec.status_code == 200
    assert "cementBaseM3" in r_leg_rec.json()

    r_leg_hf = client.post(
        "/api/geotecnia/hormigon-fresco/evaluar",
        json={"remito_numero": "R-01", "clase_especificada": "H-25", "asentamiento_medido_cm": 10.0},
    )
    assert r_leg_hf.status_code == 200
    assert r_leg_hf.json()["status"] == "success"


def test_ola1_reologia_corregir_sin_assertion_500():
    # Falta pilotVolumeL/batchVolumeL y wcMax=0.01 deben rechazar limpio con 422 (nunca 500)
    r_sin_vol = client.post(
        "/api/produccion/reologia/corregir",
        json={"wcMax": 0.45, "cementBaseM3": 350.0, "waterTargetM3": 175.0},
    )
    assert r_sin_vol.status_code == 422

    r_wc_low = client.post(
        "/api/produccion/reologia/corregir",
        json={"wcMax": 0.01, "pilotVolumeL": 80.0, "cementBaseM3": 350.0, "waterTargetM3": 175.0},
    )
    assert r_wc_low.status_code == 422

    res_directo = corregir_reologia({"wcMax": 0.01, "cementBaseM3": 350.0, "waterTargetM3": 175.0})
    assert res_directo["ok"] is False
    assert len(res_directo["errors"]) >= 1


def test_ola2_reologia_recalcular_adicion_desproporcionada_y_wc_extremo():
    r_desprop = client.post(
        "/api/produccion/reologia/recalcular",
        json={"pilotVolumeL": 10.0, "deltaW": 5000.0, "deltaC": 0.0, "cementBaseM3": 350.0, "waterTargetM3": 185.0},
    )
    assert r_desprop.status_code == 422

    r_wc_abs = client.post(
        "/api/produccion/reologia/simular",
        json={"cementBaseM3": 100.0, "waterTargetM3": 350.0},
    )
    assert r_wc_abs.status_code == 422
