import json
import math
import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.hormigon.mezcla import dosificar_hormigon
from backend.hormigon.normativa import calcular_resistencia_abrams, evaluar_exigencias_normativas
from backend.main import app

client = TestClient(app)

ASTM_SIEVES = [37.5, 25.0, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15]
ASTM_SAND = [100.0, 100.0, 100.0, 100.0, 96.0, 84.0, 62.0, 38.0, 16.0, 4.0]
ASTM_GRAVILLA = [100.0, 100.0, 98.0, 65.0, 20.0, 5.0, 1.0, 0.0, 0.0, 0.0]
ASTM_GRAVA = [100.0, 82.0, 45.0, 8.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0]
ASTM_GRAVA2 = [75.0, 30.0, 10.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]

UNE_SIEVES = [31.5, 22.4, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125]
UNE_SAND = [100.0, 100.0, 100.0, 100.0, 95.0, 78.0, 58.0, 35.0, 15.0, 4.0]
UNE_GRAVILLA = [100.0, 100.0, 95.0, 55.0, 15.0, 3.0, 0.0, 0.0, 0.0, 0.0]
UNE_GRAVA = [95.0, 72.0, 35.0, 5.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]
UNE_GRAVA2 = [65.0, 20.0, 5.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]


def _assert_safe_json(payload):
    dumped = json.dumps(payload, allow_nan=False)
    assert "NaN" not in dumped and "Infinity" not in dumped


def _base_payload(serie="ASTM", num_agg=3, method="bolomey"):
    is_une = serie == "UNE"
    p = {
        "norma": "CODE_21_UNE" if is_une else "CIRSOC_201",
        "clasesExposicion": ["XC4"] if is_une else ["A2"],
        "sieveStandard": "UNE" if is_une else "ASTM",
        "sieveSizes": UNE_SIEVES if is_une else ASTM_SIEVES,
        "sandPassing": UNE_SAND if is_une else ASTM_SAND,
        "gravillaPassing": UNE_GRAVILLA if is_une else ASTM_GRAVILLA,
        "numAggregates": num_agg,
        "designMethod": method,
        "splitSieveSize": 4.0 if is_une else 4.75,
        "maxSieveSizeD": 31.5 if is_une else 25.0,
        "bolomeyA": 12.0,
        "gravillaRatio": 0.30,
        "gravaRatio": 0.35,
        "grava2Ratio": 0.20,
        "concreteClass": "HA-25" if is_une else "H25",
        "batchVolume": 1.0,
        "batch_volume_unit": "m3",
        "targetWC": 0.48,
        "airPct": 1.5,
        "densCement": 1400.0,
        "coefCement": 0.47,
        "densSand": 1650.0,
        "coefSand": 0.63,
        "densGravilla": 1600.0,
        "coefGravilla": 0.51,
        "densGrava": 1600.0,
        "coefGrava": 0.51,
        "densGrava2": 1600.0,
        "coefGrava2": 0.51,
        "moistSand": 60.0,
        "absSand": 0.8,
        "moistGravilla": 20.0,
        "absGravilla": 0.5,
        "moistGrava": 15.0,
        "absGrava": 0.5,
        "moistGrava2": 10.0,
        "absGrava2": 0.5,
        "customCement": 350.0,
        "additives": [
            {
                "name": "Plastificante",
                "dosage": 0.7,
                "density": 1.11,
                "type": "plasticizer",
                "dosageBasis": "cement",
                "waterReductionPct": 10.0,
            }
        ],
    }
    if num_agg >= 3:
        p["gravaPassing"] = UNE_GRAVA if is_une else ASTM_GRAVA
    if num_agg == 4:
        p["grava2Passing"] = UNE_GRAVA2 if is_une else ASTM_GRAVA2
    return p


def test_todos_los_metodos_2_3_4_aridos_astm_y_une():
    for serie in ("ASTM", "UNE"):
        for num_agg in (2, 3, 4):
            for method in ("bolomey", "fuller", "delapena", "aci", "larrard"):
                payload = _base_payload(serie=serie, num_agg=num_agg, method=method)
                res = dosificar_hormigon(payload)
                _assert_safe_json(res)
                assert res["ok"] is True, f"Fallo en {serie} / {num_agg} / {method}: {res['errors']}"
                d = res["data"]
                assert d["serieTamices"] == serie
                assert d["combinedFM"] > 0.5, f"MF colapsado en {serie}: {d['combinedFM']}"
                ratio_sum = d["sandRatio"] + d["gravillaRatio"] + d["gravaRatio"] + d["grava2Ratio"]
                assert abs(ratio_sum - 1.0) <= 1e-4
                if num_agg == 4:
                    assert d["grava2Ratio"] > 0.0
                    assert d["grava2DryWeight"] > 0.0
                else:
                    assert d["grava2Ratio"] == 0.0
                    assert d["grava2DryWeight"] == 0.0


def test_cirsoc_201_perfiles_y_abrams():
    ab_cpc40 = calcular_resistencia_abrams("CPC40", 0.45, air_pct=1.5)
    assert ab_cpc40["k"] == 96.0
    assert ab_cpc40["fcmMpa"] > ab_cpc40["fcMpa"] > 20.0

    # C2 (CIRSOC 200-24 Tabla 2.5): a/c <= 0.40, fck >= 35, aire >= 6.0%, cemento >= 280
    reqs, errs = evaluar_exigencias_normativas("CIRSOC_201", ["C2"], target_fck=25.0)
    assert not errs
    assert reqs["maxWc"] == 0.40
    assert reqs["minFckMpa"] == 35.0
    assert reqs["minAirPct"] == 6.0
    assert reqs["minCementKgM3"] == 280.0

    payload_c2 = _base_payload(serie="ASTM", num_agg=3, method="bolomey")
    payload_c2.update(
        {
            "norma": "CIRSOC_201",
            "clasesExposicion": ["C2"],
            "concreteClass": "H25",
            "targetWC": 0.55,  # se ajustará a 0.40
            "airPct": 2.0,     # menor a 6.0% -> warning
        }
    )
    res_c2 = dosificar_hormigon(payload_c2)
    _assert_safe_json(res_c2)
    assert res_c2["ok"] is True
    assert res_c2["data"]["volumenFrescoBaseL"] == 1000.0
    assert res_c2["data"]["effectiveWC"] <= 0.40
    assert any("aire" in w.lower() for w in res_c2["warnings"])
    assert any("resistencia" in w.lower() for w in res_c2["warnings"])

    # CL -> CL1 retrocompatibilidad, CL2 pretensado (f'c >= 45), Q4 (cementicio >= 380) y alerta térmica > 465 kg/m³
    reqs_cl, errs_cl = evaluar_exigencias_normativas("CIRSOC_201", ["CL"], tipo_hormigon="armado")
    assert not errs_cl
    assert reqs_cl["clasesExposicion"] == ["CL1"]
    assert reqs_cl["maxWc"] == 0.50 and reqs_cl["minFckMpa"] == 30.0

    reqs_cl2_pret, errs_cl2 = evaluar_exigencias_normativas("CIRSOC_201", ["CL2"], tipo_hormigon="pretensado")
    assert not errs_cl2
    assert reqs_cl2_pret["maxWc"] == 0.40 and reqs_cl2_pret["minFckMpa"] == 45.0

    reqs_q4, errs_q4 = evaluar_exigencias_normativas("CIRSOC_201", ["Q4"], target_fck=40.0)
    assert not errs_q4
    assert reqs_q4["maxWc"] == 0.40
    assert reqs_q4["minCementKgM3"] == 380.0
    assert reqs_q4["maxCementKgM3"] == 465.0

    payload_termico = {
        **_base_payload(serie="ASTM", num_agg=3, method="bolomey"),
        "norma": "CIRSOC_201",
        "clasesExposicion": ["A2"],
        "useCustomCement": True,
        "customCement": 480.0,
    }
    res_termico = dosificar_hormigon(payload_termico)
    assert res_termico["ok"] is True
    assert any("465" in w for w in res_termico["warnings"])


def test_code_21_une_caso_exacto_ha30_xc4_xd3_xf3_y_alertas():
    # Caso exacto de referencia (cierre volumétrico absoluto estricto 1000.0 L/m³):
    # HA-30 / XC4+XD3+XF3 -> w/c <= 0.50, C >= 325 kg/m³, volumen absoluto 1000 L/m³,
    # 5% aire (50 L) y 4% humedad arena -> Arena húmeda ≈ 794.625 kg, Agua corregida ≈ 131.9375 kg.
    payload = {
        "norma": "CODE_21_UNE",
        "clasesExposicion": ["XC4", "XD3", "XF3"],
        "sieveStandard": "UNE",
        "compensar_merma_fresco": True,
        "concreteClass": "HA-30",
        "targetStrengthMpa": 30.0,
        "sieveSizes": UNE_SIEVES,
        "sandPassing": UNE_SAND,
        "gravillaPassing": UNE_GRAVILLA,
        "numAggregates": 2,
        "designMethod": "manual",
        "sandRatio": 0.45,
        "gravillaRatio": 0.55,
        "batchVolume": 1.0,
        "batch_volume_unit": "m3",
        "targetWC": 0.50,
        "airPct": 5.0,
        "densCement": 1500.0,   # rho_real = 1500 / 0.50 = 3.00 kg/dm³
        "coefCement": 0.50,
        "densSand": 1500.0,     # rho_real = 1500 / 0.60 = 2.50 kg/dm³
        "coefSand": 0.60,
        "densGravilla": 1600.0,
        "coefGravilla": 0.64,
        "moistUnit": "pct",
        "moistSand": 4.0,
        "absSand": 0.0,
        "moistGravilla": 0.0,
        "absGravilla": 0.0,
        "customCement": 325.0,
        "useCustomCement": True,
        "additives": [],
    }

    r = client.post("/api/hormigon/dosificar", json=payload)
    assert r.status_code == 200
    body = r.json()
    _assert_safe_json(body)
    assert body["ok"] is True
    d = body["data"]

    assert d["normativaAplicada"]["maxWc"] == 0.50
    assert d["normativaAplicada"]["minCementKgM3"] == 325.0
    assert d["effectiveWC"] <= 0.50
    assert d["cementBaseM3"] >= 325.0
    assert d["volumenFrescoBaseL"] == 1000.0
    assert abs(d["sandWetWeight"] - 794.625) <= 0.05
    assert abs(d["netWaterFinal"] - 131.9375) <= 0.05

    # Probar alertas CódE-21: XF4 aire < 4.5%, cemento > 500, aditivos > 5%, humo sílice > 10%, adiciones > 20%
    payload_limits = {
        **payload,
        "clasesExposicion": ["XF4"],
        "airPct": 3.0,
        "customCement": 520.0,
        "additives": [
            {"name": "Plastificante", "dosage": 6.0, "density": 1.1, "type": "plasticizer"},
            {"name": "Humo de Sílice", "dosage": 12.0, "density": 2.2, "type": "fume"},
            {"name": "Ceniza Volante", "dosage": 10.0, "density": 2.3, "type": "addition"},
        ],
    }
    r_lim = client.post("/api/hormigon/dosificar", json=payload_limits)
    assert r_lim.status_code == 200
    w_txt = " | ".join(r_lim.json()["warnings"]).lower()
    assert "4.5%" in w_txt
    assert "500 kg/m³" in w_txt
    assert "5.0%" in w_txt
    assert "10.0%" in w_txt
    assert "20.0%" in w_txt


def test_cierre_volumetrico_estricto_1000L_todas_normas_y_metodos():
    methods = ("bolomey", "fuller", "delapena", "aci", "larrard", "manual")
    for norma in ("CIRSOC_201", "CODE_21_UNE"):
        serie = "UNE" if norma == "CODE_21_UNE" else "ASTM"
        clases = ["XC4", "XF2"] if norma == "CODE_21_UNE" else ["A2"]
        air_pct = 4.5 if norma == "CODE_21_UNE" else 1.5
        merma_opts = (False, True, None) if norma == "CODE_21_UNE" else (False,)
        for method in methods:
            for merma_flag in merma_opts:
                payload = _base_payload(serie=serie, num_agg=3, method=method)
                payload.update({
                    "norma": norma,
                    "clasesExposicion": clases,
                    "airPct": air_pct,
                    "batchVolume": 1.0,
                    "batch_volume_unit": "m3",
                })
                if method == "manual":
                    payload.update({"sandRatio": 0.40, "gravillaRatio": 0.25, "gravaRatio": 0.35})
                if merma_flag is not None:
                    payload["compensar_merma_fresco"] = merma_flag
                else:
                    payload.pop("compensar_merma_fresco", None)

                r = client.post("/api/hormigon/dosificar", json=payload)
                assert r.status_code == 200, f"{norma}/{method}/merma={merma_flag}: HTTP {r.status_code} {r.text}"
                body = r.json()
                assert body["ok"] is True, f"{norma}/{method}: {body.get('errors')}"
                d = body["data"]
                assert d["volumenFrescoBaseL"] == 1000.0, f"{norma}/{method}/merma={merma_flag}: base={d['volumenFrescoBaseL']}"

                v_c = d["cementWeightBatch"] / (payload["densCement"] / payload["coefCement"]) * 1000.0
                v_w = d["waterTargetM3"]
                v_air = air_pct * 10.0
                v_ad = sum(float(a["volume"]) for a in d.get("admixtureRecipes", []))
                v_sand = d["sandDryWeight"] / (payload["densSand"] / payload["coefSand"]) * 1000.0
                v_gv = d.get("gravillaDryWeight", 0.0) / (payload["densGravilla"] / payload["coefGravilla"]) * 1000.0
                v_gr = d.get("gravaDryWeight", 0.0) / (payload["densGrava"] / payload["coefGrava"]) * 1000.0
                v_gr2 = d.get("grava2DryWeight", 0.0) / (payload["densGrava2"] / payload["coefGrava2"]) * 1000.0 if payload.get("densGrava2") else 0.0
                sum_v = v_c + v_w + v_air + v_ad + v_sand + v_gv + v_gr + v_gr2
                assert abs(sum_v - 1000.0) <= 0.5, (
                    f"{norma}/{method}/merma={merma_flag}: ΣV={sum_v:.4f} L/m³ != 1000.0"
                )

    # Caso adicional CIRSOC con aditivo 1.0% (densidad 1.15)
    payload_add = _base_payload(serie="ASTM", num_agg=3, method="bolomey")
    payload_add.update({
        "norma": "CIRSOC_201",
        "clasesExposicion": ["A2"],
        "airPct": 1.5,
        "batchVolume": 1.0,
        "batch_volume_unit": "m3",
        "additives": [{"name": "Superplastificante", "dosage": 1.0, "density": 1.15, "type": "superplasticizer"}],
    })
    r_add = client.post("/api/hormigon/dosificar", json=payload_add)
    assert r_add.status_code == 200 and r_add.json()["ok"] is True
    da = r_add.json()["data"]
    assert da["volumenFrescoBaseL"] == 1000.0
    v_sum_add = (
        da["cementWeightBatch"] / (payload_add["densCement"] / payload_add["coefCement"]) * 1000.0
        + da["waterTargetM3"]
        + 1.5 * 10.0
        + sum(float(a["volume"]) for a in da.get("admixtureRecipes", []))
        + da["sandDryWeight"] / (payload_add["densSand"] / payload_add["coefSand"]) * 1000.0
        + da["gravillaDryWeight"] / (payload_add["densGravilla"] / payload_add["coefGravilla"]) * 1000.0
        + da["gravaDryWeight"] / (payload_add["densGrava"] / payload_add["coefGrava"]) * 1000.0
    )
    assert abs(v_sum_add - 1000.0) <= 0.5, f"CIRSOC+aditivo: ΣV={v_sum_add:.4f} L/m³ != 1000.0"


def test_theoretical_density_invariante_y_volumen_12m3():
    p_1m3 = _base_payload(serie="ASTM", num_agg=3, method="bolomey")
    p_80l = {**p_1m3, "batchVolume": 80.0, "batch_volume_unit": "L"}
    p_12m3 = {**p_1m3, "batchVolume": 12.0, "batch_volume_unit": "m3"}

    r_1 = dosificar_hormigon(p_1m3)["data"]
    r_80 = dosificar_hormigon(p_80l)["data"]
    r_12 = dosificar_hormigon(p_12m3)["data"]

    assert 1900.0 <= r_1["theoreticalDensity"] <= 2600.0
    assert abs(r_1["theoreticalDensity"] - r_80["theoreticalDensity"]) <= 0.05
    assert abs(r_1["theoreticalDensity"] - r_12["theoreticalDensity"]) <= 0.05

    # 12 m³ debe escalar x12 respecto a 1 m³ (nunca convertirse en 12 L = 0.012 m³)
    assert abs(r_12["cementWeightBatch"] - 12.0 * r_1["cementWeightBatch"]) <= 0.05
    assert abs(r_12["sandDryWeight"] - 12.0 * r_1["sandDryWeight"]) <= 0.1
    assert abs(r_12["batchVolumeM3"] - 12.0) <= 1e-5


def test_http_endpoints_rechazo_422_cruce_normas_nan_extra_y_ceros():
    # 1. GET /api/hormigon/normas
    r_normas = client.get("/api/hormigon/normas")
    assert r_normas.status_code == 200
    normas_body = r_normas.json()
    assert normas_body["ok"] is True
    assert "CIRSOC_201" in normas_body["data"] and "CODE_21_UNE" in normas_body["data"]

    base = _base_payload(serie="ASTM", num_agg=3, method="bolomey")

    # 2. Cruce normativo inválido: CIRSOC_201 + XC4 y CODE_21_UNE + Q3
    r_cross1 = client.post("/api/hormigon/dosificar", json={**base, "norma": "CIRSOC_201", "clasesExposicion": ["XC4"]})
    assert r_cross1.status_code == 422

    r_cross2 = client.post("/api/hormigon/dosificar", json={**base, "norma": "CODE_21_UNE", "clasesExposicion": ["Q3"]})
    assert r_cross2.status_code == 422

    # 3. NaN / Infinity en JSON crudo
    raw_nan = json.dumps(base).replace('"targetWC": 0.48', '"targetWC": NaN')
    r_nan = client.post("/api/hormigon/dosificar", content=raw_nan, headers={"Content-Type": "application/json"})
    assert r_nan.status_code == 422

    # 4. Campo extra prohibido
    r_extra = client.post("/api/hormigon/dosificar", json={**base, "campoInventado": 123})
    assert r_extra.status_code == 422

    # 5. Divisores en cero rechazados con HTTP 422
    for field, bad_val in [
        ("targetWC", 0.0),
        ("densCement", 0.0),
        ("coefSand", 0.0),
        ("maxSieveSizeD", 0.0),
        ("batchVolume", 0.0),
    ]:
        r_zero = client.post("/api/hormigon/dosificar", json={**base, field: bad_val})
        assert r_zero.status_code == 422, f"Divisor {field}=0 debía devolver 422"

    r_add_zero = client.post(
        "/api/hormigon/dosificar",
        json={**base, "additives": [{"name": "Mal", "dosage": 1.0, "density": 0.0}]},
    )
    assert r_add_zero.status_code == 422


def test_compatibilidad_legacy_post_api_dosificar():
    # Payload tal cual envía public/app_v2.js hoy (batchVolume=12.0 m³ y serie UNE)
    legacy_payload = {
        "sieveSizes": UNE_SIEVES,
        "sandPassing": UNE_SAND,
        "gravillaPassing": UNE_GRAVILLA,
        "gravaPassing": UNE_GRAVA,
        "numAggregates": 3,
        "designMethod": "bolomey",
        "splitSieveSize": 4.0,
        "maxSieveSizeD": 31.5,
        "bolomeyA": 12.0,
        "gravillaRatio": 0.3,
        "gravaRatio": 0.3,
        "concreteClass": "H25",
        "batchVolume": 12.0,
        "targetWC": 0.45,
        "airPct": 1.5,
        "densCement": 1400.0,
        "coefCement": 0.47,
        "densSand": 1650.0,
        "coefSand": 0.63,
        "densGravilla": 1600.0,
        "coefGravilla": 0.51,
        "densGrava": 1600.0,
        "coefGrava": 0.51,
        "moistSand": 80.0,
        "absSand": 0.6,
        "moistGravilla": 50.0,
        "absGravilla": 0.5,
        "moistGrava": 50.0,
        "absGrava": 0.5,
        "customCement": 350.0,
        "additives": [],
    }
    r = client.post("/api/dosificar", json=legacy_payload)
    assert r.status_code == 200
    d = r.json()
    _assert_safe_json(d)
    assert d["combinedFM"] > 0.5
    assert abs(d["batchVolumeM3"] - 12.0) <= 1e-5
    assert d["cementWeightBatch"] > 3000.0


def test_ola1_hormigon_cotas_fisicas_wc_y_densidad():
    base = _base_payload(serie="ASTM", num_agg=3, method="bolomey")
    for bad_wc in (0.01, 1e-9, 1.40):
        r = client.post("/api/hormigon/dosificar", json={**base, "targetWC": bad_wc})
        assert r.status_code == 422, f"targetWC={bad_wc} debía devolverse como 422"


def test_ola2_hormigon_manual_ratios_mayores_1_rechazado():
    base = _base_payload(serie="ASTM", num_agg=3, method="manual")
    r_bad_sum = client.post(
        "/api/hormigon/dosificar",
        json={**base, "gravillaRatio": 0.85, "gravaRatio": 0.85},
    )
    assert r_bad_sum.status_code == 422
    assert r_bad_sum.json()["ok"] is False
