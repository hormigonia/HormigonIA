"""Suite unitaria e integración FastAPI para /api/optimizacion/* y /api/ia/*."""

from __future__ import annotations

import math

from fastapi.testclient import TestClient

from backend.main import app
from backend.optimizacion.catalogos import get_epd_benchmarks_data, get_yeh_gb_model_data
from backend.optimizacion.pareto import _is_dominated
from backend.optimizacion.validators import find_invalid_outputs

client = TestClient(app)


def test_lru_cache_singletons():
    assert get_epd_benchmarks_data() is get_epd_benchmarks_data()
    assert get_yeh_gb_model_data() is get_yeh_gb_model_data()
    resp = client.get("/api/optimizacion/catalogos")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    codes = [c["codigo"] for c in body["data"]["cementosIram50000"]]
    assert codes == ["CPN", "CPF", "CPC", "CPE", "CPP", "LC3", "CAH", "CUSTOM"]
    assert body["data"]["mlDominioYeh"]["n_samples_unique"] == 1005


def test_carbono_epd_h30_casos_oficiales():
    base = {
        "cemento_kg": 340.0,
        "agua_kg": 175.0,
        "superplastificante_kg": 2.5,
        "agregado_grueso_kg": 1020.0,
        "agregado_fino_kg": 780.0,
        "resistencia_mpa": 30.0,
        "perfil_transporte": "medio",
    }

    r_cpn = client.post("/api/optimizacion/carbono", json={**base, "tipo_cemento": "CPN"})
    assert r_cpn.status_code == 200
    d_cpn = r_cpn.json()["data"]
    assert d_cpn["benchmark_epd"]["clase"] == "H-30"
    assert d_cpn["gwp_kg_co2_m3"] == 333.2
    assert d_cpn["intensidad_kg_co2_por_mpa"] == 11.11
    assert d_cpn["benchmark_epd"]["diferencia_vs_mediana_pct"] == -3.4
    assert d_cpn["semaforo"]["nivel"] == "mejor_que_mediana"
    assert d_cpn["semaforo"]["color"] == "blue"

    r_cpc = client.post("/api/optimizacion/carbono", json={**base, "tipo_cemento": "CPC"})
    assert r_cpc.status_code == 200
    d_cpc = r_cpc.json()["data"]
    assert d_cpc["benchmark_epd"]["clase"] == "H-30"
    assert d_cpc["gwp_kg_co2_m3"] == 261.8
    assert d_cpc["intensidad_kg_co2_por_mpa"] == 8.73
    assert d_cpc["benchmark_epd"]["diferencia_vs_mediana_pct"] == -24.1
    assert d_cpc["semaforo"]["nivel"] == "bajo_carbono"
    assert d_cpc["semaforo"]["color"] == "green"

    r_cah = client.post("/api/optimizacion/carbono", json={**base, "tipo_cemento": "CAH"})
    assert r_cah.status_code == 200
    d_cah = r_cah.json()["data"]
    assert d_cah["benchmark_epd"]["clase"] == "H-30"
    assert d_cah["gwp_kg_co2_m3"] == 193.8
    assert d_cah["intensidad_kg_co2_por_mpa"] == 6.46
    assert d_cah["benchmark_epd"]["diferencia_vs_mediana_pct"] == -43.8
    assert d_cah["semaforo"]["nivel"] == "bajo_carbono"

    r_lc3 = client.post("/api/optimizacion/carbono", json={**base, "tipo_cemento": "LC3"})
    assert r_lc3.status_code == 200
    assert r_lc3.json()["data"]["cemento"]["factor_aplicado_kg_co2_por_kg"] == 0.50

    r_custom_ok = client.post(
        "/api/optimizacion/carbono",
        json={**base, "tipo_cemento": "CUSTOM", "factor_custom": 0.48},
    )
    assert r_custom_ok.status_code == 200
    assert r_custom_ok.json()["data"]["cemento"]["factor_aplicado_kg_co2_por_kg"] == 0.48

    r_custom_err = client.post("/api/optimizacion/carbono", json={**base, "tipo_cemento": "CUSTOM"})
    assert r_custom_err.status_code == 422
    assert r_custom_err.json()["ok"] is False


def test_predictor_yeh_mezclas_ab_lc3_y_sensibilidad():
    mix_a = {
        "cemento_kg": 360.0,
        "escoria_kg": 0.0,
        "ceniza_kg": 0.0,
        "agua_kg": 180.0,
        "superplastificante_kg": 3.0,
        "agregado_grueso_kg": 1020.0,
        "agregado_fino_kg": 780.0,
        "edad_dias": 28.0,
        "cement_category": "CPC40",
        "tipo_cemento": "CPC",
    }
    resp_a = client.post("/api/optimizacion/predecir", json=mix_a)
    assert resp_a.status_code == 200
    body_a = resp_a.json()
    assert body_a["ok"] is True
    assert abs(body_a["data"]["ml_yeh"]["resistencia_28d_mpa"] - 35.03) < 0.05
    assert body_a["data"]["ml_yeh"]["en_dominio"] is True
    assert body_a["data"]["ml_yeh"]["ml_es_referencial"] is False

    # Sensibilidad coherente: bajar a/ligante aumenta resistencia (> 0) y subir aire la baja (< 0)
    sens = {s["variable"]: s["delta_mpa"] for s in body_a["data"]["sensibilidad_local_mpa"]}
    assert sens["Relación a/ligante (-0.05)"] > 0.0
    assert sens["Aire incorporado (+1.5%)"] < 0.0

    mix_b = {
        "cemento_kg": 230.0,
        "escoria_kg": 90.0,
        "ceniza_kg": 60.0,
        "agua_kg": 165.0,
        "superplastificante_kg": 6.5,
        "agregado_grueso_kg": 1010.0,
        "agregado_fino_kg": 775.0,
        "edad_dias": 28.0,
        "cement_category": "CPC40",
        "tipo_cemento": "CPC",
    }
    resp_b = client.post("/api/optimizacion/predecir", json=mix_b)
    assert resp_b.status_code == 200
    assert abs(resp_b.json()["data"]["ml_yeh"]["resistencia_28d_mpa"] - 44.17) < 0.05

    # Ajuste fino LC3: warning explícito de dominio
    resp_lc3 = client.post(
        "/api/optimizacion/predecir",
        json={**mix_a, "cement_category": "LC3", "tipo_cemento": "LC3"},
    )
    assert resp_lc3.status_code == 200
    b_lc3 = resp_lc3.json()
    assert b_lc3["data"]["ml_yeh"]["ml_es_referencial"] is True
    assert any("LC3" in w for w in b_lc3["warnings"])

    # Fuera de dominio (cemento = 750 kg/m3 > max UCI 540 kg/m3)
    resp_ood = client.post("/api/optimizacion/predecir", json={**mix_a, "cemento_kg": 750.0})
    assert resp_ood.status_code == 200
    b_ood = resp_ood.json()
    assert b_ood["data"]["ml_yeh"]["en_dominio"] is False
    assert any("Cemento" in v for v in b_ood["data"]["ml_yeh"]["variables_fuera_dominio"])


def test_calibracion_ols_loocv_y_minimos():
    k_true = 115.0
    b_true = 2.15
    muestras = [
        {"wc": 0.40, "fcm_28d": round(k_true * math.exp(-b_true * 0.40), 2)},
        {"wc": 0.44, "fcm_28d": round(k_true * math.exp(-b_true * 0.44), 2)},
        {"wc": 0.48, "fcm_28d": round(k_true * math.exp(-b_true * 0.48), 2)},
        {"wc": 0.50, "fcm_28d": round(k_true * math.exp(-b_true * 0.50), 2)},
        {"wc": 0.54, "fcm_28d": round(k_true * math.exp(-b_true * 0.54), 2)},
        {"wc": 0.58, "fcm_28d": round(k_true * math.exp(-b_true * 0.58), 2)},
        {"wc": 0.62, "fcm_28d": round(k_true * math.exp(-b_true * 0.62), 2)},
    ]

    r_ok = client.post("/api/optimizacion/calibrar", json={"muestras": muestras})
    assert r_ok.status_code == 200
    d_ok = r_ok.json()["data"]
    assert d_ok["calibrado"] is True
    assert abs(d_ok["k_obra"] - k_true) < 0.2
    assert abs(d_ok["b_obra"] - b_true) < 0.01
    assert d_ok["r2"] > 0.999
    assert d_ok["loo_cv"]["n_evaluados"] == 7
    assert d_ok["loo_cv"]["rmse_mpa"] < 0.05

    # Menos de 5 muestras -> warning limpio sin calibrar
    r_few = client.post("/api/optimizacion/calibrar", json={"muestras": muestras[:4]})
    assert r_few.status_code == 200
    b_few = r_few.json()
    assert b_few["data"]["calibrado"] is False
    assert any("al menos 5" in w for w in b_few["warnings"])

    # >= 5 muestras pero todas con la misma relación a/c -> warning limpio sin calibrar
    same_wc = [{"wc": 0.45, "fcm_28d": 35.0 + i * 0.4} for i in range(6)]
    r_same = client.post("/api/optimizacion/calibrar", json={"muestras": same_wc})
    assert r_same.status_code == 200
    b_same = r_same.json()
    assert b_same["data"]["calibrado"] is False
    assert b_same["data"]["n_wc_distintos"] == 1
    assert any("a/c" in w for w in b_same["warnings"])

    # Tendencia invertida (mayor a/c -> mayor resistencia)
    inverted = [
        {"wc": 0.40, "fcm_28d": 22.0},
        {"wc": 0.45, "fcm_28d": 28.0},
        {"wc": 0.50, "fcm_28d": 33.0},
        {"wc": 0.55, "fcm_28d": 38.0},
        {"wc": 0.60, "fcm_28d": 42.0},
    ]
    r_inv = client.post("/api/optimizacion/calibrar", json={"muestras": inverted})
    assert r_inv.status_code == 200
    assert r_inv.json()["data"]["calibrado"] is False
    assert any("invertida" in w for w in r_inv.json()["warnings"])

    # Edades tempranas (7 y 14 días) proyectadas a 28 días mediante factores de madurez ACI 209 / fib
    muestras_tempranas = [
        {"wc": 0.40, "fcm_28d": round(k_true * math.exp(-b_true * 0.40) * 0.70, 2), "edad_dias": 7, "aire_pct": 1.5},
        {"wc": 0.44, "fcm_28d": round(k_true * math.exp(-b_true * 0.44) * 0.88, 2), "edad_dias": 14, "aire_pct": 1.5},
        {"wc": 0.48, "fcm_28d": round(k_true * math.exp(-b_true * 0.48) * 1.00, 2), "edad_dias": 28, "aire_pct": 1.5},
        {"wc": 0.52, "fcm_28d": round(k_true * math.exp(-b_true * 0.52) * 0.70, 2), "edad_dias": 7, "aire_pct": 1.5},
        {"wc": 0.56, "fcm_28d": round(k_true * math.exp(-b_true * 0.56) * 0.88, 2), "edad_dias": 14, "aire_pct": 1.5},
    ]
    r_temp = client.post("/api/optimizacion/calibrar", json={"muestras": muestras_tempranas})
    assert r_temp.status_code == 200
    b_temp = r_temp.json()
    assert b_temp["data"]["calibrado"] is True
    assert b_temp["data"]["n_muestras_tempranas"] == 4
    assert abs(b_temp["data"]["k_obra"] - k_true) < 0.8
    assert abs(b_temp["data"]["b_obra"] - b_true) < 0.02
    assert any("madurez" in w.lower() for w in b_temp["warnings"])


def test_pareto_deterministico_normas_y_factibilidad():
    req_cirsoc = {
        "target_fck_mpa": 30.0,
        "norma": "CIRSOC_201",
        "clases_exposicion": ["Q2"],
        "cement_category": "CPC40",
        "tipo_cemento": "CPC",
        "perfil_topsis": "bajo_carbono",
    }
    r1 = client.post("/api/optimizacion/pareto", json=req_cirsoc)
    r2 = client.post("/api/optimizacion/pareto", json=req_cirsoc)
    assert r1.status_code == 200
    assert r1.json() == r2.json()

    d1 = r1.json()["data"]
    assert d1["factible"] is True
    assert d1["max_wc_normativo"] == 0.45
    front = d1["pareto_front"]
    assert len(front) >= 2
    # Verificar no-dominancia real en todo el frente y cumplimiento Q2
    for i, a in enumerate(front):
        assert a["wc"] <= 0.45
        assert a["ligante_total_kg"] >= 300.0
        for j, b in enumerate(front):
            if i != j:
                assert not _is_dominated(a, b)

    # Perfil CODE_21_UNE con adiciones limitadas al 20%
    r_une = client.post(
        "/api/optimizacion/pareto",
        json={
            "target_fck_mpa": 30.0,
            "norma": "CODE_21_UNE",
            "clases_exposicion": ["XC4", "XD3"],
            "cement_category": "CPC40",
            "tipo_cemento": "CPC",
            "max_adicion_pct": 35.0,
        },
    )
    assert r_une.status_code == 200
    b_une = r_une.json()
    assert b_une["data"]["factible"] is True
    assert b_une["data"]["max_wc_normativo"] == 0.50
    assert b_une["data"]["min_cement_normativo"] == 325.0
    for item in b_une["data"]["pareto_front"]:
        add_pct = (item["escoria_kg"] + item["ceniza_kg"]) / item["ligante_total_kg"] * 100.0
        assert add_pct <= 20.1

    # Restricción imposible (max_gwp=60 kg CO2/m3) -> respuesta vacía honesta, sin inventar mezclas
    r_imp = client.post(
        "/api/optimizacion/pareto",
        json={**req_cirsoc, "max_gwp": 60.0},
    )
    assert r_imp.status_code == 200
    b_imp = r_imp.json()
    assert b_imp["data"]["factible"] is False
    assert b_imp["data"]["pareto_front"] == []
    assert b_imp["data"]["topsis_ranking"] == []
    assert len(b_imp["warnings"]) >= 1
    assert find_invalid_outputs(b_imp) == []


def test_rechazos_422_y_compatibilidad_legacy_ia():
    # Extra field, NaN, masa negativa y cruce normativo CIRSOC_201 + XC4
    r_extra = client.post(
        "/api/optimizacion/carbono",
        json={"tipo_cemento": "CPC", "cemento_kg": 340, "resistencia_mpa": 30, "campoExtra": 1},
    )
    assert r_extra.status_code == 422

    r_nan = client.post(
        "/api/optimizacion/carbono",
        content='{"tipo_cemento":"CPC","cemento_kg":NaN,"resistencia_mpa":30}',
        headers={"Content-Type": "application/json"},
    )
    assert r_nan.status_code == 422

    r_neg = client.post(
        "/api/optimizacion/predecir",
        json={"cemento_kg": -10, "agua_kg": 160},
    )
    assert r_neg.status_code == 422

    r_cross = client.post(
        "/api/optimizacion/pareto",
        json={"target_fck_mpa": 30, "norma": "CIRSOC_201", "clases_exposicion": ["XC4"]},
    )
    assert r_cross.status_code == 422

    # Compatibilidad /api/ia/predecir y /api/ia/optimizar
    r_leg_p = client.post(
        "/api/ia/predecir",
        json={"cement": 350, "water": 160, "sand": 800, "gravilla": 300, "grava": 700, "additive": 0.8},
    )
    assert r_leg_p.status_code == 200
    dp = r_leg_p.json()
    assert {"predictedStrength", "reliability", "inDomain", "shapValues"} <= set(dp.keys())

    r_leg_o = client.post(
        "/api/ia/optimizar",
        json={"cementBase": 350, "targetStrength": 30, "maxCO2": 280, "maxCost": 8500},
    )
    assert r_leg_o.status_code == 200
    do = r_leg_o.json()
    assert {"paretoFront", "topsisBest"} <= set(do.keys())
    assert len(do["topsisBest"]) >= 1


def test_ola1_predecir_sin_overflow_y_cotas_fisicas():
    from backend.hormigon.normativa import calcular_resistencia_abrams

    ab_extremo = calcular_resistencia_abrams("CPC40", 500.0)
    assert math.isfinite(ab_extremo["fcmMpa"]) and ab_extremo["fcmMpa"] == 0.0

    r_wc_absurdo = client.post("/api/optimizacion/predecir", json={"cemento_kg": 1.0, "agua_kg": 500.0})
    assert r_wc_absurdo.status_code == 422

    r_wc_bajo = client.post("/api/optimizacion/predecir", json={"cemento_kg": 1000.0, "agua_kg": 60.0})
    assert r_wc_bajo.status_code == 422


def test_ola2_pareto_pesos_cero_y_carbono_fuera_rango_422():
    r_zero_weights = client.post(
        "/api/optimizacion/pareto",
        json={
            "target_fck_mpa": 30.0,
            "perfil_topsis": "custom",
            "peso_costo": 0.0,
            "peso_co2": 0.0,
            "peso_resistencia": 0.0,
        },
    )
    assert r_zero_weights.status_code == 422

    assert client.post(
        "/api/optimizacion/carbono",
        json={"tipo_cemento": "CPC", "cemento_kg": 340.0, "resistencia_mpa": 1.0},
    ).status_code == 422
    assert client.post(
        "/api/optimizacion/carbono",
        json={"tipo_cemento": "CPC", "cemento_kg": 10.0, "resistencia_mpa": 30.0},
    ).status_code == 422
