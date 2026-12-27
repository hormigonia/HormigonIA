"""
Cálculo de trayecto Planta de Hormigón → Obra (OSRM público + fallback Haversine)
y huella de carbono de transporte en camión mixer (Etapa A4 según EN 15804).

100% stdlib Python, con caché en memoria por coordenadas redondeadas a 3 decimales.
"""

from __future__ import annotations

import copy
import json
import logging
import math
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Optional

from .validators import make_result, round_safe, to_finite_float

logger = logging.getLogger(__name__)

OSRM_TIMEOUT_S: float = 6.0
TORTUOSITY_FACTOR: float = 1.30
FALLBACK_SPEED_KMH: float = 35.0

# Factores típicos de emisión para camión mixer diésel (EN 15804, Etapa A4)
EMISSION_LOADED_KG_CO2_KM: float = 1.15   # Ida cargado
EMISSION_EMPTY_KG_CO2_KM: float = 0.85    # Vuelta vacío (total = 2.00 kg CO₂-eq/km simple)
DEFAULT_MIXER_CAPACITY_M3: float = 8.0

CACHE_TTL_S: float = 6.0 * 3600.0
CACHE_MAX_ENTRIES: int = 512

_ROUTE_CACHE_LOCK = threading.Lock()
_ROUTE_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}


def _route_cache_key(
    planta_lat: float,
    planta_lon: float,
    obra_lat: float,
    obra_lon: float,
) -> str:
    return (
        f"{round(planta_lat, 3):.3f},{round(planta_lon, 3):.3f}"
        f"->{round(obra_lat, 3):.3f},{round(obra_lon, 3):.3f}"
    )


def clear_trayecto_cache() -> None:
    """Limpia la caché de trayectos en memoria (útil para tests y mantenimiento)."""
    with _ROUTE_CACHE_LOCK:
        _ROUTE_CACHE.clear()


def _cache_get(key: str) -> Optional[dict[str, Any]]:
    now = time.monotonic()
    with _ROUTE_CACHE_LOCK:
        entry = _ROUTE_CACHE.get(key)
        if not entry:
            return None
        ts, data = entry
        if (now - ts) > CACHE_TTL_S:
            _ROUTE_CACHE.pop(key, None)
            return None
        return copy.deepcopy(data)


def _cache_set(key: str, data: dict[str, Any]) -> None:
    now = time.monotonic()
    with _ROUTE_CACHE_LOCK:
        if len(_ROUTE_CACHE) >= CACHE_MAX_ENTRIES:
            oldest_key = min(_ROUTE_CACHE, key=lambda k: _ROUTE_CACHE[k][0])
            _ROUTE_CACHE.pop(oldest_key, None)
        _ROUTE_CACHE[key] = (now, copy.deepcopy(data))


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distancia geodésica en línea recta (km) usando radio terrestre medio 6371.0088 km."""
    r = 6371.0088
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return r * c


def _fetch_osrm_route(
    planta_lat: float,
    planta_lon: float,
    obra_lat: float,
    obra_lon: float,
    timeout: float = OSRM_TIMEOUT_S,
) -> dict[str, Any]:
    coords = f"{planta_lon:.6f},{planta_lat:.6f};{obra_lon:.6f},{obra_lat:.6f}"
    url = f"https://router.project-osrm.org/route/v1/driving/{coords}?overview=simplified&geometries=geojson"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "HormigonIA/1.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _parse_osrm_route(raw: Any) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    if raw.get("code") not in (None, "Ok"):
        return None
    routes = raw.get("routes")
    if not isinstance(routes, list) or not routes:
        return None
    route = routes[0]
    if not isinstance(route, dict):
        return None
    dist_m = to_finite_float(route.get("distance"), None)
    dur_s = to_finite_float(route.get("duration"), None)
    if dist_m is None or dur_s is None or dist_m < 0.0 or dur_s < 0.0:
        return None

    # GeoJSON [lon, lat] -> Leaflet [lat, lon]
    geometry: list[list[float]] = []
    raw_geom = route.get("geometry")
    if isinstance(raw_geom, dict) and isinstance(raw_geom.get("coordinates"), list):
        for pt in raw_geom["coordinates"]:
            if isinstance(pt, (list, tuple)) and len(pt) >= 2:
                lon_v = to_finite_float(pt[0], None)
                lat_v = to_finite_float(pt[1], None)
                if lat_v is not None and lon_v is not None:
                    geometry.append([round_safe(lat_v, 5) or lat_v, round_safe(lon_v, 5) or lon_v])

    return {
        "distanceKm": round_safe(dist_m / 1000.0, 2) or 0.0,
        "durationMin": round_safe(dur_s / 60.0, 1) or 0.0,
        "geometry": geometry,
        "method": "osrm",
        "methodLabel": "Ruta vial (OSRM)",
    }


def _compute_a4_metrics(distance_km: float, mixer_capacity_m3: float) -> tuple[float, float]:
    round_trip_km = 2.0 * distance_km
    total_factor_per_one_way_km = EMISSION_LOADED_KG_CO2_KM + EMISSION_EMPTY_KG_CO2_KM
    gwp_a4 = (distance_km * total_factor_per_one_way_km) / mixer_capacity_m3
    return (round_safe(round_trip_km, 2) or 0.0, round_safe(gwp_a4, 2) or 0.0)


SAME_SITE_THRESHOLD_KM: float = 0.05  # 50 m


def calcular_trayecto_planta(
    obra_lat: float,
    obra_lon: float,
    planta_lat: float,
    planta_lon: float,
    mixer_capacity_m3: float = DEFAULT_MIXER_CAPACITY_M3,
    in_situ: bool = False,
) -> dict[str, Any]:
    """
    Calcula distancia, tiempo de viaje estimado en mixer y emisión Etapa A4 (ida + vuelta).
    - Si `in_situ` es True, omite OSRM y devuelve distancia = 0,0 km, tiempo = 0 min y A4 = 0,00 kg CO₂/m³.
    - Si la distancia Haversine entre planta y obra es < 50 m (0,05 km), omite OSRM para evitar
      bucles viales artificiales y devuelve 0,0 km / 0 min / 0,00 kg CO₂/m³ sugiriendo elaboración in situ.
    - Para trayectos reales >= 50 m, intenta OSRM público (timeout 6 s) con caché a 3 decimales y cae
      automáticamente en Haversine × 1,30 (35 km/h) si OSRM no responde, devolviendo siempre HTTP 200.
    """
    cap = to_finite_float(mixer_capacity_m3, DEFAULT_MIXER_CAPACITY_M3)
    if cap is None or cap < 1.0 or cap > 20.0:
        return make_result(False, None, ["La capacidad del mixer debe estar entre 1 y 20 m³."])

    o_lat = round_safe(obra_lat, 6)
    o_lon = round_safe(obra_lon, 6)
    p_lat = round_safe(planta_lat, 6)
    p_lon = round_safe(planta_lon, 6)
    if None in (o_lat, o_lon, p_lat, p_lon):
        return make_result(False, None, ["Coordenadas de planta u obra inválidas."])

    assert o_lat is not None and o_lon is not None and p_lat is not None and p_lon is not None

    cap_round = round_safe(cap, 2) or cap
    key = _route_cache_key(p_lat, p_lon, o_lat, o_lon)

    if in_situ:
        payload_insitu: dict[str, Any] = {
            "obra": {"lat": o_lat, "lon": o_lon},
            "planta": {"lat": o_lat, "lon": o_lon},
            "distanceKm": 0.0,
            "roundTripKm": 0.0,
            "durationMin": 0.0,
            "mixerCapacityM3": cap_round,
            "gwpA4KgCo2M3": 0.0,
            "factorLoadedKgKm": EMISSION_LOADED_KG_CO2_KM,
            "factorEmptyKgKm": EMISSION_EMPTY_KG_CO2_KM,
            "factorTotalOneWayKgKm": round_safe(EMISSION_LOADED_KG_CO2_KM + EMISSION_EMPTY_KG_CO2_KM, 2),
            "method": "in_situ",
            "methodLabel": "Elaboración in situ (en obra)",
            "geometry": [[o_lat, o_lon]],
            "straightLineKm": 0.0,
            "transitAlertLevel": "ok",
            "cache_hit": False,
            "cacheKey": key,
        }
        return make_result(True, payload_insitu, [], [])

    straight_km = haversine_km(p_lat, p_lon, o_lat, o_lon)
    if straight_km < SAME_SITE_THRESHOLD_KM:
        payload_same: dict[str, Any] = {
            "obra": {"lat": o_lat, "lon": o_lon},
            "planta": {"lat": p_lat, "lon": p_lon},
            "distanceKm": 0.0,
            "roundTripKm": 0.0,
            "durationMin": 0.0,
            "mixerCapacityM3": cap_round,
            "gwpA4KgCo2M3": 0.0,
            "factorLoadedKgKm": EMISSION_LOADED_KG_CO2_KM,
            "factorEmptyKgKm": EMISSION_EMPTY_KG_CO2_KM,
            "factorTotalOneWayKgKm": round_safe(EMISSION_LOADED_KG_CO2_KM + EMISSION_EMPTY_KG_CO2_KM, 2),
            "method": "same_site",
            "methodLabel": "Misma ubicación (< 50 m)",
            "geometry": [[o_lat, o_lon]],
            "straightLineKm": round_safe(straight_km, 4) or 0.0,
            "transitAlertLevel": "ok",
            "cache_hit": False,
            "cacheKey": key,
        }
        return make_result(
            True,
            payload_same,
            [],
            [
                "La planta y la obra están a menos de 50 m en línea recta. Se fijó distancia = 0,0 km y Etapa A4 = 0,00 kg CO₂/m³ sin consultar ruteo vial; se sugiere activar «Elaboración in situ»."
            ],
        )

    warnings: list[str] = []
    cache_hit = False

    base_route = _cache_get(key)
    if base_route is not None:
        cache_hit = True
    else:
        parsed_osrm: Optional[dict[str, Any]] = None
        try:
            raw_osrm = _fetch_osrm_route(p_lat, p_lon, o_lat, o_lon, timeout=OSRM_TIMEOUT_S)
            parsed_osrm = _parse_osrm_route(raw_osrm)
            if parsed_osrm is None:
                warnings.append(
                    "OSRM no devolvió una ruta válida; se usó estimación aproximada (Haversine × 1,30 · 35 km/h)."
                )
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as exc:
            logger.warning("OSRM fallo (%s) para %s", type(exc).__name__, key)
            warnings.append(
                f"Ruta vial OSRM no disponible ({type(exc).__name__}); se usó estimación aproximada (Haversine × 1,30 · 35 km/h)."
            )
        except Exception as exc:  # pragma: no cover - defensa extra sin 500
            logger.warning("OSRM error inesperado (%s) para %s", type(exc).__name__, key)
            warnings.append(
                "Ruta vial OSRM temporalmente no disponible; se usó estimación aproximada (Haversine × 1,30 · 35 km/h)."
            )

        if parsed_osrm is not None:
            base_route = parsed_osrm
            _cache_set(key, base_route)
        else:
            est_km = straight_km * TORTUOSITY_FACTOR
            est_min = (est_km / FALLBACK_SPEED_KMH) * 60.0 if est_km > 0.0 else 0.0
            base_route = {
                "distanceKm": round_safe(est_km, 2) or 0.0,
                "durationMin": round_safe(est_min, 1) or 0.0,
                "geometry": [[p_lat, p_lon], [o_lat, o_lon]],
                "method": "haversine_fallback",
                "methodLabel": "Estimación aproximada (Haversine × 1,30 · 35 km/h)",
            }

    distance_km = float(base_route["distanceKm"])
    duration_min = float(base_route["durationMin"])
    round_trip_km, gwp_a4 = _compute_a4_metrics(distance_km, cap)

    transit_alert_level = "ok"
    if duration_min > 90.0:
        transit_alert_level = "critical"
        warnings.append(
            f"El viaje estimado ({duration_min:.0f} min) supera el límite normativo habitual de 90 min (riesgo de pérdida de asentamiento)."
        )
    elif duration_min > 60.0:
        transit_alert_level = "warning"
        warnings.append(
            f"El viaje estimado ({duration_min:.0f} min) se acerca al límite normativo de 90 min; considerá retardador o logística de planta cercana."
        )

    payload: dict[str, Any] = {
        "obra": {"lat": o_lat, "lon": o_lon},
        "planta": {"lat": p_lat, "lon": p_lon},
        "distanceKm": round_safe(distance_km, 2) or 0.0,
        "roundTripKm": round_trip_km,
        "durationMin": round_safe(duration_min, 1) or 0.0,
        "mixerCapacityM3": cap_round,
        "gwpA4KgCo2M3": gwp_a4,
        "factorLoadedKgKm": EMISSION_LOADED_KG_CO2_KM,
        "factorEmptyKgKm": EMISSION_EMPTY_KG_CO2_KM,
        "factorTotalOneWayKgKm": round_safe(EMISSION_LOADED_KG_CO2_KM + EMISSION_EMPTY_KG_CO2_KM, 2),
        "method": base_route["method"],
        "methodLabel": base_route["methodLabel"],
        "geometry": base_route.get("geometry") or [[p_lat, p_lon], [o_lat, o_lon]],
        "straightLineKm": round_safe(straight_km, 4) or 0.0,
        "transitAlertLevel": transit_alert_level,
        "cache_hit": cache_hit,
        "cacheKey": key,
    }
    return make_result(True, payload, [], list(dict.fromkeys(warnings)))
