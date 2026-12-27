"""
Tests unitarios para:
- POST /api/suelos/trayecto-planta (OSRM + fallback Haversine + Etapa A4 + caché 3 dec.)
- POST /api/suelos/detectar-norma (Nominatim + fallback por cajas geográficas)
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
    clear_prediagnostico_cache,
    clear_trayecto_cache,
    detectar_pais_y_norma,
    find_invalid_outputs,
    haversine_km,
    map_country_code_to_norma,
    round_safe,
)

client = TestClient(app)


@pytest.fixture(autouse=True)
def _clean_caches():
    clear_prediagnostico_cache()
    clear_trayecto_cache()
    yield
    clear_prediagnostico_cache()
    clear_trayecto_cache()


def _mock_osrm_response(distance_m: float, duration_s: float) -> dict:
    return {
        "code": "Ok",
        "routes": [
            {
                "distance": distance_m,
                "duration": duration_s,
                "geometry": {
                    "type": "LineString",
                    "coordinates": [[-58.42, -34.58], [-58.40, -34.59], [-58.3816, -34.6037]],
                },
            }
        ],
    }


def test_trayecto_pydantic_422():
    for bad in [
        {"obraLat": 95, "obraLon": -58, "plantaLat": -34, "plantaLon": -58},
        {"obraLat": -34, "obraLon": -58, "plantaLat": -34, "plantaLon": -190},
        {"obraLat": -34, "obraLon": -58, "plantaLat": -34, "plantaLon": -58, "mixerCapacityM3": 0.5},
        {"obraLat": -34, "obraLon": -58, "plantaLat": -34, "plantaLon": -58, "mixerCapacityM3": 25},
        {"obraLat": -34, "obraLon": -58, "plantaLat": -34, "plantaLon": -58, "extra": 1},
    ]:
        r = client.post("/api/suelos/trayecto-planta", json=bad)
        assert r.status_code == 422, f"Se esperaba 422 para {bad}, llegó {r.status_code}"


def test_trayecto_osrm_calculo_exacto_a4_y_alertas():
    # 20 km simples -> ida+vuelta 40 km -> (20 * 2.00) / 8 = 5.00 kg CO2-eq/m3
    with patch("backend.suelos.trayecto._fetch_osrm_route", return_value=_mock_osrm_response(20000.0, 4200.0)):
        r = client.post(
            "/api/suelos/trayecto-planta",
            json={
                "obraLat": -34.6037,
                "obraLon": -58.3816,
                "plantaLat": -34.58,
                "plantaLon": -58.42,
                "mixerCapacityM3": 8.0,
            },
        )
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    assert find_invalid_outputs(body) == []
    d = body["data"]
    assert d["method"] == "osrm"
    assert d["distanceKm"] == 20.0
    assert d["roundTripKm"] == 40.0
    assert d["durationMin"] == 70.0
    assert d["gwpA4KgCo2M3"] == 5.0
    assert d["transitAlertLevel"] == "warning"
    assert len(d["geometry"]) == 3
    assert d["geometry"][0] == [-34.58, -58.42]
    assert any("90 min" in w for w in body["warnings"])

    # Viaje > 90 min -> alerta crítica
    with patch("backend.suelos.trayecto._fetch_osrm_route", return_value=_mock_osrm_response(60000.0, 6000.0)):
        r_crit = client.post(
            "/api/suelos/trayecto-planta",
            json={
                "obraLat": -34.90,
                "obraLon": -58.10,
                "plantaLat": -34.58,
                "plantaLon": -58.42,
                "mixerCapacityM3": 6.0,
            },
        )
    assert r_crit.status_code == 200
    dc = r_crit.json()["data"]
    assert dc["transitAlertLevel"] == "critical"
    assert dc["gwpA4KgCo2M3"] == 20.0  # (60 * 2.00) / 6 = 20.0


def test_trayecto_fallback_haversine_sin_500():
    with patch("backend.suelos.trayecto._fetch_osrm_route", side_effect=urllib.error.URLError("down")):
        r = client.post(
            "/api/suelos/trayecto-planta",
            json={
                "obraLat": -34.6037,
                "obraLon": -58.3816,
                "plantaLat": -34.50,
                "plantaLon": -58.50,
                "mixerCapacityM3": 8.0,
            },
        )
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    d = body["data"]
    assert d["method"] == "haversine_fallback"
    expected_km = round(haversine_km(-34.50, -58.50, -34.6037, -58.3816) * 1.30, 2)
    assert abs(d["distanceKm"] - expected_km) <= 0.02
    assert d["durationMin"] > 0
    assert d["gwpA4KgCo2M3"] == round_safe((d["distanceKm"] * 2.0) / 8.0, 2)
    assert any("aproximada" in w.lower() for w in body["warnings"])


def test_trayecto_cache_3_decimales_recalcula_a4_por_capacidad():
    with patch("backend.suelos.trayecto._fetch_osrm_route", return_value=_mock_osrm_response(20000.0, 1800.0)) as mock_osrm:
        r1 = client.post(
            "/api/suelos/trayecto-planta",
            json={"obraLat": -34.60371, "obraLon": -58.38161, "plantaLat": -34.58001, "plantaLon": -58.42001, "mixerCapacityM3": 8.0},
        )
        r2 = client.post(
            "/api/suelos/trayecto-planta",
            json={"obraLat": -34.60399, "obraLon": -58.38199, "plantaLat": -34.58040, "plantaLon": -58.42040, "mixerCapacityM3": 6.0},
        )
    assert mock_osrm.call_count == 1
    assert r1.json()["data"]["cache_hit"] is False
    assert r2.json()["data"]["cache_hit"] is True
    assert r1.json()["data"]["gwpA4KgCo2M3"] == 5.0
    assert r2.json()["data"]["gwpA4KgCo2M3"] == 6.67


def test_mapeo_y_deteccion_pais_norma():
    assert map_country_code_to_norma("ar") == "AR"
    assert map_country_code_to_norma("AR") == "AR"
    assert map_country_code_to_norma("es") == "ES"
    assert map_country_code_to_norma("fr") == "ES"
    assert map_country_code_to_norma("us") == "US"
    assert map_country_code_to_norma("mx") == "US"
    assert map_country_code_to_norma("") is None

    # Nominatim mocked OK
    with patch(
        "backend.suelos.prediagnostico._fetch_nominatim_country",
        return_value={"address": {"country_code": "es", "country": "España", "state": "Comunidad de Madrid"}},
    ):
        r = client.post("/api/suelos/detectar-norma", json={"lat": 40.4168, "lon": -3.7038})
    assert r.status_code == 200
    d = r.json()["data"]
    assert d["normaSugerida"] == "ES"
    assert d["fuente"] == "nominatim"
    assert d["country"] == "España"

    # Fallback bbox cuando Nominatim falla
    with patch("backend.suelos.prediagnostico._fetch_nominatim_country", side_effect=TimeoutError("timeout")):
        ar = detectar_pais_y_norma(-31.42, -64.18)
        es = detectar_pais_y_norma(41.38, 2.17)
        us = detectar_pais_y_norma(40.71, -74.00)
        oc = detectar_pais_y_norma(0.0, -30.0)
    assert ar["normaSugerida"] == "AR" and ar["fuente"] == "bbox_fallback"
    assert es["normaSugerida"] == "ES" and es["fuente"] == "bbox_fallback"
    assert us["normaSugerida"] == "US" and us["fuente"] == "bbox_fallback"
    assert oc["normaSugerida"] is None


def test_trayecto_in_situ_y_guardia_50m_omiten_osrm():
    # inSitu = True -> omite OSRM y fija 0 exacto
    with patch("backend.suelos.trayecto._fetch_osrm_route") as mock_osrm:
        r = client.post(
            "/api/suelos/trayecto-planta",
            json={
                "obraLat": -34.7966,
                "obraLon": -58.3428,
                "plantaLat": -34.5800,
                "plantaLon": -58.4200,
                "mixerCapacityM3": 8.0,
                "inSitu": True,
            },
        )
    mock_osrm.assert_not_called()
    assert r.status_code == 200
    body = r.json()
    assert body["ok"] is True
    d = body["data"]
    assert d["distanceKm"] == 0.0
    assert d["roundTripKm"] == 0.0
    assert d["durationMin"] == 0.0
    assert d["gwpA4KgCo2M3"] == 0.0
    assert d["method"] == "in_situ"
    assert d["transitAlertLevel"] == "ok"
    assert d["planta"] == d["obra"]

    # inSitu = False pero distancia Haversine ~ 20 m (< 0.05 km) -> omite OSRM y sugiere in situ
    with patch("backend.suelos.trayecto._fetch_osrm_route") as mock_osrm_near:
        r_near = client.post(
            "/api/suelos/trayecto-planta",
            json={
                "obraLat": -34.796600,
                "obraLon": -58.342800,
                "plantaLat": -34.796780,
                "plantaLon": -58.342800,
                "mixerCapacityM3": 8.0,
                "inSitu": False,
            },
        )
    mock_osrm_near.assert_not_called()
    assert r_near.status_code == 200
    bn = r_near.json()
    dn = bn["data"]
    assert haversine_km(-34.796600, -58.342800, -34.796780, -58.342800) < 0.05
    assert dn["distanceKm"] == 0.0
    assert dn["roundTripKm"] == 0.0
    assert dn["durationMin"] == 0.0
    assert dn["gwpA4KgCo2M3"] == 0.0
    assert dn["method"] == "same_site"
    assert any("in situ" in w.lower() for w in bn["warnings"])
