"""
Tests unitarios para POST /api/suelos/prediagnostico-regional
(SoilGrids 2.0 + Macrostrat) con mocks de respuesta completa, parcial,
fallo total, caché por 3 decimales y validación estricta Pydantic.
"""

from __future__ import annotations

import os
import sys
import urllib.error
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.main import app
from backend.suelos import (
    AVISO_PREDIAGNOSTICO_REGIONAL,
    clear_prediagnostico_cache,
    find_invalid_outputs,
)

client = TestClient(app)


def _mock_soilgrids_payload(
    *,
    sand: float = 200.0,
    silt: float = 500.0,
    clay: float = 300.0,
    bdod: float = 128.0,
    ph: float = 52.0,
    cec: float = 290.0,
) -> dict:
    depths = ["0-5cm", "5-15cm", "15-30cm", "30-60cm", "60-100cm", "100-200cm"]
    specs = [
        ("sand", 10, sand),
        ("silt", 10, silt),
        ("clay", 10, clay),
        ("bdod", 100, bdod),
        ("phh2o", 10, ph),
        ("cec", 10, cec),
    ]
    layers = []
    for name, d_factor, val in specs:
        layers.append(
            {
                "name": name,
                "unit_measure": {"d_factor": d_factor},
                "depths": [
                    {
                        "label": d,
                        "values": {
                            "mean": val,
                            "Q0.05": val * 0.85,
                            "Q0.5": val,
                            "Q0.95": val * 1.15,
                        },
                    }
                    for d in depths
                ],
            }
        )
    return {"properties": {"layers": layers}}


def _mock_macrostrat_payload(
    *,
    name: str = "Formación Pampeana",
    lith: str = "loess, limestone, gypsum evaporite",
    descrip: str = "Sedimentos eólicos limosos con niveles carbonáticos y yesíferos.",
) -> dict:
    return {
        "success": {
            "data": [
                {
                    "name": name,
                    "strat_name": name,
                    "lith": lith,
                    "t_int_name": "Holoceno",
                    "b_int_name": "Pleistoceno",
                    "t_age": 0.0,
                    "b_age": 2.6,
                    "descrip": descrip,
                    "source_id": "123",
                },
                {
                    "name": "Unidad Basal",
                    "strat_name": "Unidad Basal",
                    "lith": "basalt",
                },
            ]
        }
    }


@pytest.fixture(autouse=True)
def _clean_cache():
    clear_prediagnostico_cache()
    with (
        patch("backend.suelos.prediagnostico._fetch_elevation", side_effect=TimeoutError("mock-skip")),
        patch("backend.suelos.prediagnostico._fetch_overpass", side_effect=TimeoutError("mock-skip")),
        patch("backend.suelos.prediagnostico._fetch_era5", side_effect=TimeoutError("mock-skip")),
    ):
        yield
    clear_prediagnostico_cache()


def test_prediagnostico_pydantic_rechaza_invalidos():
    for bad_payload in [
        {"lat": 91.0, "lon": -58.0},
        {"lat": -91.0, "lon": -58.0},
        {"lat": -34.6, "lon": 181.0},
        {"lat": -34.6, "lon": -181.0},
        {"lat": -34.6},
        {"lat": -34.6, "lon": -58.3, "extra": 123},
        {"lat": "no-num", "lon": -58.3},
    ]:
        r = client.post("/api/suelos/prediagnostico-regional", json=bad_payload)
        assert r.status_code == 422, f"Se esperaba 422 para {bad_payload}, llegó {r.status_code}"

    # NaN en body JSON crudo
    r_nan = client.post(
        "/api/suelos/prediagnostico-regional",
        content='{"lat": NaN, "lon": -58.38}',
        headers={"Content-Type": "application/json"},
    )
    assert r_nan.status_code == 422


def test_prediagnostico_respuesta_completa_y_alertas():
    with (
        patch("backend.suelos.prediagnostico._fetch_soilgrids", return_value=_mock_soilgrids_payload()),
        patch("backend.suelos.prediagnostico._fetch_macrostrat", return_value=_mock_macrostrat_payload()),
    ):
        r = client.post("/api/suelos/prediagnostico-regional", json={"lat": -34.6037, "lon": -58.3816})

    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert find_invalid_outputs(body) == []

    data = body["data"]
    assert data["soilgrids_ok"] is True
    assert data["macrostrat_ok"] is True
    assert data["cache_hit"] is False
    assert data["soloOrientativo"] is True
    assert data["avisoObligatorio"] == AVISO_PREDIAGNOSTICO_REGIONAL

    sg = data["soilgrids"]
    assert len(sg["horizontes"]) == 6
    res = sg["resumen0a200cm"]
    assert res["arenaPct"] == 20.0
    assert res["limoPct"] == 50.0
    assert res["arcillaPct"] == 30.0
    assert res["densidadAparenteGcm3"] == 1.28
    assert res["ph"] == 5.2
    assert res["cecCmolKg"] == 29.0
    assert res["texturaAproximada"] is not None
    assert "q05" in res["bandaIncertidumbre"]["arcillaPct"]
    assert "q95" in res["bandaIncertidumbre"]["ph"]

    mc = data["macrostrat"]
    assert mc["unidad"] == "Formación Pampeana"
    assert "Pleistoceno" in mc["edad"]
    assert "loess" in mc["litologia"]
    assert mc["unidadesSecundarias"] == ["Unidad Basal"]

    alert_codes = {a["codigo"] for a in data["alertasCampana"]}
    assert "SULFATOS_ACIDEZ" in alert_codes
    assert "KARST_CARBONATOS" in alert_codes
    assert "EXPANSIVIDAD_ARCILLAS" in alert_codes
    assert "COLAPSABILIDAD_LOESS" in alert_codes


def test_prediagnostico_respuesta_parcial_soilgrids_falla():
    with (
        patch("backend.suelos.prediagnostico._fetch_soilgrids", side_effect=TimeoutError("timeout")),
        patch("backend.suelos.prediagnostico._fetch_macrostrat", return_value=_mock_macrostrat_payload(lith="granite", descrip="Roca ígnea")),
    ):
        r = client.post("/api/suelos/prediagnostico-regional", json={"lat": -31.4, "lon": -64.2})

    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["data"]["soilgrids_ok"] is False
    assert body["data"]["macrostrat_ok"] is True
    assert body["data"]["soilgrids"] is None
    assert body["data"]["macrostrat"] is not None
    assert any("SoilGrids" in w for w in body["warnings"])


def test_prediagnostico_respuesta_parcial_macrostrat_falla():
    with (
        patch("backend.suelos.prediagnostico._fetch_soilgrids", return_value=_mock_soilgrids_payload(ph=72.0, cec=140.0, clay=150.0, silt=250.0, sand=600.0, bdod=155.0)),
        patch("backend.suelos.prediagnostico._fetch_macrostrat", side_effect=urllib.error.URLError("down")),
    ):
        r = client.post("/api/suelos/prediagnostico-regional", json={"lat": -32.9, "lon": -60.6})

    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["data"]["soilgrids_ok"] is True
    assert body["data"]["macrostrat_ok"] is False
    assert body["data"]["soilgrids"] is not None
    assert body["data"]["macrostrat"] is None
    assert body["data"]["alertasCampana"] == []
    assert any("Macrostrat" in w for w in body["warnings"])


def test_prediagnostico_ambas_apis_fallan_sin_500():
    with (
        patch("backend.suelos.prediagnostico._fetch_soilgrids", side_effect=TimeoutError("t1")),
        patch("backend.suelos.prediagnostico._fetch_macrostrat", side_effect=urllib.error.URLError("e2")),
    ):
        r = client.post("/api/suelos/prediagnostico-regional", json={"lat": -34.0, "lon": -58.0})

    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert body["data"]["soilgrids_ok"] is False
    assert body["data"]["macrostrat_ok"] is False
    assert len(body["warnings"]) >= 2


def test_prediagnostico_cache_3_decimales():
    with (
        patch("backend.suelos.prediagnostico._fetch_soilgrids", return_value=_mock_soilgrids_payload()) as m_sg,
        patch("backend.suelos.prediagnostico._fetch_macrostrat", return_value=_mock_macrostrat_payload()) as m_mc,
    ):
        r1 = client.post("/api/suelos/prediagnostico-regional", json={"lat": -34.60371, "lon": -58.38162})
        # Redondean ambos a -34.604, -58.382
        r2 = client.post("/api/suelos/prediagnostico-regional", json={"lat": -34.60399, "lon": -58.38191})

    assert r1.status_code == 200 and r2.status_code == 200
    assert r1.json()["data"]["cache_hit"] is False
    assert r2.json()["data"]["cache_hit"] is True
    assert m_sg.call_count == 1
    assert m_mc.call_count == 1
