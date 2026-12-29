"""
Tests unitarios del Pre-diagnóstico Integral del Terreno (backend):
  - Topografía, pendiente, rumbo de escurrimiento y TPI (DEM 30 m, 17 puntos)
  - Hidrografía cercana en radio 1000 m (Overpass API) y desnivel Δh
  - Climatología real 10 años (ERA5-Land)
  - Susceptibilidad física a napa freática somera (Alta / Moderada / Baja)
  - Alias POST /api/suelos/prediagnostico y tolerancia a fallos parciales (HTTP 200)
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
from backend.suelos import clear_prediagnostico_cache
from backend.suelos.terreno_integral import (
    build_dem_sample_grid,
    evaluar_napa_freatica,
    parse_climatologia_era5,
    parse_hidrografia,
    parse_topografia,
)

client = TestClient(app)


def _mock_elevation_vaguada():
    # Centro = 10.0 m; vecinos 100m descendentes hacia Este (8.0 m); vecinos 500m = 13.0 m -> TPI = -3.0 m (baja)
    ring100 = [11.0, 10.5, 8.0, 9.5, 10.5, 11.5, 12.0, 11.0]
    ring500 = [13.0] * 8
    return {"elevation": [10.0] + ring100 + ring500}


def _mock_elevation_lomada():
    ring100 = [18.0] * 8
    ring500 = [16.0] * 8
    return {"elevation": [20.0] + ring100 + ring500}


def _mock_overpass_payload():
    return {
        "elements": [
            {
                "type": "way",
                "id": 1001,
                "center": {"lat": -34.6048, "lon": -58.3820},
                "tags": {"waterway": "stream", "name": "Arroyo Las Piedras"},
            },
            {
                "type": "way",
                "id": 1002,
                "center": {"lat": -34.6095, "lon": -58.3816},
                "tags": {"natural": "wetland", "name": "Bañado Norte"},
            },
        ]
    }


def _mock_era5_payload():
    times = []
    precip = []
    tmin = []
    tmax = []
    gusts = []
    wdir = []
    sm = []
    for y in range(2016, 2026):
        for m in range(1, 13):
            for d in (1, 15):
                times.append(f"{y}-{m:02d}-{d:02d}")
                precip.append(60.0 if m in (3, 10) else 25.0)
                tmin.append(-1.0 if (m == 7 and d == 1) else 12.0)
                tmax.append(34.0 if (m == 1 and d == 15) else 24.0)
                gusts.append(88.5 if (y == 2020 and m == 10 and d == 15) else 32.0)
                wdir.append(135.0)
                sm.append(0.39)
    return {
        "daily": {
            "time": times,
            "precipitation_sum": precip,
            "temperature_2m_min": tmin,
            "temperature_2m_max": tmax,
            "wind_gusts_10m_max": gusts,
            "wind_direction_10m_dominant": wdir,
            "soil_moisture_100_to_255cm_mean": sm,
        }
    }


@pytest.fixture(autouse=True)
def _clean():
    clear_prediagnostico_cache()
    yield
    clear_prediagnostico_cache()


def test_build_dem_grid_y_parse_topografia():
    lats, lons = build_dem_sample_grid(-34.6037, -58.3816)
    assert len(lats) == 17 and len(lons) == 17

    tp_baja = parse_topografia(_mock_elevation_vaguada())
    assert tp_baja is not None
    assert tp_baja["cotaMsnm"] == 10.0
    assert tp_baja["rumboEscurrimientoCodigo"] == "E"
    assert tp_baja["tpiM"] == -3.0
    assert tp_baja["categoriaTpi"] == "baja"
    assert "Vaguada" in tp_baja["clasificacionTpi"]

    tp_alta = parse_topografia(_mock_elevation_lomada())
    assert tp_alta is not None
    assert tp_alta["categoriaTpi"] == "alta"
    assert "Lomada" in tp_alta["clasificacionTpi"]


def test_parse_hidrografia_clima_y_napa():
    hd = parse_hidrografia(
        _mock_overpass_payload(),
        -34.6037,
        -58.3816,
        cota_lote=10.0,
        elev_lookup={1001: 8.2},
    )
    assert hd is not None
    assert hd["cantidad"] == 2
    assert hd["elementos"][0]["nombre"] == "Arroyo Las Piedras"
    assert hd["elementos"][0]["tipo"] == "Arroyo"
    assert hd["elementos"][0]["deltaHM"] == 1.8

    cl = parse_climatologia_era5(_mock_era5_payload())
    assert cl is not None
    assert cl["periodoAnios"] == 10
    assert cl["tormentaMax24hMm"] == 60.0
    assert cl["rafagaMaxKmh"] == 88.5
    assert cl["direccionVientoCodigo"] == "SE"
    assert cl["diasHeladaAnual"] == 1.0
    assert cl["diasCalorExtremoAnual"] == 1.0
    assert cl["humedadProfundaM3M3"] == 0.39

    napa_alta = evaluar_napa_freatica(
        parse_topografia(_mock_elevation_vaguada()),
        hd,
        cl,
        {"resumen0a200cm": {"texturaAproximada": "Franco arcilloso"}},
        {"litologia": "aluvión, arena"},
    )
    assert napa_alta["nivel"] == "Alta"
    assert "freatímetro in situ" in napa_alta["avisoVerificacion"]

    napa_baja = evaluar_napa_freatica(
        parse_topografia(_mock_elevation_lomada()),
        {"elementos": []},
        {"humedadProfundaM3M3": 0.15, "lluviaMediaAnualMm": 450},
        {"resumen0a200cm": {"texturaAproximada": "Arenoso"}},
        {"litologia": "granito"},
    )
    assert napa_baja["nivel"] == "Baja"


def test_endpoint_prediagnostico_alias_y_paralelismo_parcial():
    def _elev_side_effect(lats, lons, timeout=8.0):
        if len(lats) == 17:
            return _mock_elevation_vaguada()
        return {"elevation": [8.0 for _ in lats]}

    with (
        patch("backend.suelos.prediagnostico._fetch_soilgrids", side_effect=TimeoutError("sg down")),
        patch("backend.suelos.prediagnostico._fetch_macrostrat", side_effect=urllib.error.URLError("mc down")),
        patch("backend.suelos.prediagnostico._fetch_elevation", side_effect=_elev_side_effect),
        patch("backend.suelos.prediagnostico._fetch_overpass", return_value=_mock_overpass_payload()),
        patch("backend.suelos.prediagnostico._fetch_era5", return_value=_mock_era5_payload()),
    ):
        r = client.post("/api/suelos/prediagnostico", json={"lat": -34.6037, "lon": -58.3816})

    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    data = body["data"]
    assert data["soilgrids_ok"] is False
    assert data["topografia_ok"] is True
    assert data["hidrografia_ok"] is True
    assert data["climatologia_ok"] is True
    assert data["hidrografia"]["elementos"][0]["deltaHM"] == 2.0
    assert data["napaFreatica"]["nivel"] == "Alta"
