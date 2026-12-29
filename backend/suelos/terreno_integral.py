"""
Cálculos y fetchers puros del Pre-diagnóstico Integral del Terreno (solo stdlib):
  a) Topografía, pendiente y escurrimiento (Open-Meteo Elevation API / Copernicus DEM 30 m)
  b) Hidrografía cercana en radio 1000 m (OpenStreetMap Overpass API)
  c) Climatología real 10 años (Open-Meteo Archive ERA5-Land)
  d) Susceptibilidad física a napa freática somera (estimación regional orientativa)
"""

from __future__ import annotations

import datetime as dt
import json
import math
import urllib.parse
import urllib.request
from typing import Any, Optional

from .validators import round_safe, to_finite_float

ELEVATION_TIMEOUT_S: float = 8.0
OVERPASS_TIMEOUT_S: float = 9.0
ERA5_TIMEOUT_S: float = 11.0

AVISO_NAPA_FREATICA: str = (
    "Estimación regional orientativa basada en topografía, hidrografía cercana, humedad "
    "profunda ERA5-Land y textura/litología. El nivel freático exacto debe verificarse "
    "obligatoriamente mediante sondeo o freatímetro in situ antes de excavar."
)

# 8 direcciones cardinales en sentido horario desde Norte (azimuth en grados)
_CARDINAL_DIRS: tuple[tuple[str, str, float], ...] = (
    ("N", "Norte", 0.0),
    ("NE", "Noreste", 45.0),
    ("E", "Este", 90.0),
    ("SE", "Sureste", 135.0),
    ("S", "Sur", 180.0),
    ("SO", "Suroeste", 225.0),
    ("O", "Oeste", 270.0),
    ("NO", "Noroeste", 315.0),
)

_MESES_ES: tuple[str, ...] = (
    "Ene", "Feb", "Mar", "Abr", "May", "Jun",
    "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
)

_WATERWAY_LABELS: dict[str, str] = {
    "river": "Río",
    "stream": "Arroyo",
    "canal": "Canal",
    "drain": "Drenaje / Canal",
    "ditch": "Zanja / Canal",
    "brook": "Arroyo",
    "tidal_channel": "Canal de marea",
}


def _bearing_to_cardinal(deg: float) -> tuple[str, str]:
    norm = deg % 360.0
    idx = int(((norm + 22.5) % 360.0) // 45.0)
    code, label, _ = _CARDINAL_DIRS[idx]
    return code, label


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_m = 6371008.8
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    s = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r_m * math.atan2(math.sqrt(s), math.sqrt(max(0.0, 1.0 - s)))


def _offset_lat_lon(lat: float, lon: float, dist_m: float, azimuth_deg: float) -> tuple[float, float]:
    rad = math.radians(azimuth_deg)
    d_north = dist_m * math.cos(rad)
    d_east = dist_m * math.sin(rad)
    d_lat = d_north / 111320.0
    cos_lat = max(0.05, math.cos(math.radians(lat)))
    d_lon = d_east / (111320.0 * cos_lat)
    return round(lat + d_lat, 6), round(lon + d_lon, 6)


def build_dem_sample_grid(lat: float, lon: float) -> tuple[list[float], list[float]]:
    """
    Genera 17 puntos en 1 solo batch:
      - índice 0: centro (lote)
      - índices 1..8: 8 vecinos a 100 m (N, NE, E, SE, S, SO, O, NO)
      - índices 9..16: 8 vecinos a 500 m (N, NE, E, SE, S, SO, O, NO)
    """
    lats: list[float] = [round(lat, 6)]
    lons: list[float] = [round(lon, 6)]
    for dist_m in (100.0, 500.0):
        for _, _, az in _CARDINAL_DIRS:
            n_lat, n_lon = _offset_lat_lon(lat, lon, dist_m, az)
            lats.append(n_lat)
            lons.append(n_lon)
    return lats, lons


def fetch_elevation_batch(
    lats: list[float],
    lons: list[float],
    timeout: float = ELEVATION_TIMEOUT_S,
) -> dict[str, Any]:
    params = urllib.parse.urlencode(
        {
            "latitude": ",".join(f"{x:.6f}" for x in lats),
            "longitude": ",".join(f"{x:.6f}" for x in lons),
        }
    )
    url = f"https://api.open-meteo.com/v1/elevation?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "HormigonIA/1.0", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def parse_topografia(raw: Any) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    elev_list = raw.get("elevation")
    if not isinstance(elev_list, list) or len(elev_list) < 17:
        return None

    vals = [to_finite_float(v, None) for v in elev_list[:17]]
    z_center = vals[0]
    ring_100 = vals[1:9]
    ring_500 = vals[9:17]
    if z_center is None:
        return None

    valid_100 = [(i, v) for i, v in enumerate(ring_100) if v is not None]
    valid_500 = [v for v in ring_500 if v is not None]
    if not valid_100 or not valid_500:
        return None

    # Pendiente máxima y media en el anillo de 100 m
    slopes_pct = [abs(z_center - v) / 100.0 * 100.0 for _, v in valid_100]
    slope_mean_pct = sum(slopes_pct) / len(slopes_pct)

    # Rumbo hacia donde desciende el terreno (escurrimiento superficial)
    lowest_idx, lowest_z = min(valid_100, key=lambda pair: pair[1])
    if lowest_z < z_center - 0.15:
        rumbo_code, rumbo_label = _CARDINAL_DIRS[lowest_idx][0], _CARDINAL_DIRS[lowest_idx][1]
        rumbo_texto = f"Hacia el {rumbo_label} ({rumbo_code})"
    else:
        rumbo_code = "PLANO"
        rumbo_texto = "Terreno sensiblemente plano (escurrimiento lento)"

    media_500 = sum(valid_500) / len(valid_500)
    tpi_m = z_center - media_500

    if tpi_m >= 1.5:
        categoria = "alta"
        clasificacion = "Lomada / Zona alta (buen drenaje)"
    elif tpi_m <= -1.5:
        categoria = "baja"
        clasificacion = "Bajo topográfico / Vaguada (posible paso o acumulación de agua de lluvia)"
    else:
        categoria = "media"
        clasificacion = "Media ladera / Planicie"

    return {
        "fuente": "Open-Meteo Elevation (Copernicus DEM 30 m)",
        "cotaMsnm": round_safe(z_center, 1),
        "pendientePct": round_safe(slope_mean_pct, 2),
        "rumboEscurrimientoCodigo": rumbo_code,
        "rumboEscurrimiento": rumbo_texto,
        "media500mMsnm": round_safe(media_500, 1),
        "tpiM": round_safe(tpi_m, 2),
        "categoriaTpi": categoria,
        "clasificacionTpi": clasificacion,
    }


def fetch_overpass_hidrografia(
    lat: float,
    lon: float,
    radius_m: int = 1000,
    timeout: float = OVERPASS_TIMEOUT_S,
) -> dict[str, Any]:
    query = (
        f"[out:json][timeout:8];"
        f"("
        f'way["waterway"](around:{radius_m},{lat:.6f},{lon:.6f});'
        f'way["natural"~"^(water|wetland)$"](around:{radius_m},{lat:.6f},{lon:.6f});'
        f'relation["natural"~"^(water|wetland)$"](around:{radius_m},{lat:.6f},{lon:.6f});'
        f");"
        f"out center tags 20;"
    )
    data = urllib.parse.urlencode({"data": query}).encode("utf-8")
    req = urllib.request.Request(
        "https://overpass-api.de/api/interpreter",
        data=data,
        headers={
            "User-Agent": "HormigonIA/1.0",
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def parse_hidrografia(
    raw: Any,
    lat: float,
    lon: float,
    cota_lote: Optional[float] = None,
    elev_lookup: Optional[dict[int, float]] = None,
) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    elements = raw.get("elements")
    if not isinstance(elements, list):
        return None

    items: list[dict[str, Any]] = []
    seen_keys: set[str] = set()

    for elem in elements:
        if not isinstance(elem, dict):
            continue
        tags = elem.get("tags") or {}
        if not isinstance(tags, dict):
            continue

        center = elem.get("center") or {}
        e_lat = to_finite_float(elem.get("lat") or center.get("lat"), None)
        e_lon = to_finite_float(elem.get("lon") or center.get("lon"), None)
        if e_lat is None or e_lon is None:
            continue

        waterway = str(tags.get("waterway") or "").strip().lower()
        natural = str(tags.get("natural") or "").strip().lower()
        if waterway:
            tipo = _WATERWAY_LABELS.get(waterway, "Curso de agua")
            es_humedal = False
        elif natural == "wetland":
            tipo = "Humedal"
            es_humedal = True
        elif natural == "water":
            tipo = "Cuerpo de agua"
            es_humedal = False
        else:
            continue

        nombre = str(tags.get("name") or "").strip() or f"{tipo} sin nombre"
        dist_m = _haversine_m(lat, lon, e_lat, e_lon)
        dedup_key = f"{tipo}:{nombre.lower()}"
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)

        elem_id = elem.get("id")
        delta_h: Optional[float] = None
        if cota_lote is not None and elev_lookup and isinstance(elem_id, int) and elem_id in elev_lookup:
            delta_h = round_safe(cota_lote - elev_lookup[elem_id], 1)

        items.append(
            {
                "id": elem_id,
                "nombre": nombre,
                "tipo": tipo,
                "esHumedal": es_humedal,
                "distanciaM": int(round(dist_m)),
                "lat": round_safe(e_lat, 5),
                "lon": round_safe(e_lon, 5),
                "deltaHM": delta_h,
            }
        )

    items.sort(key=lambda x: x["distanciaM"])
    top_items = items[:5]
    return {
        "fuente": "OpenStreetMap Overpass API",
        "radioM": 1000,
        "cantidad": len(top_items),
        "hayAguaCercana": len(top_items) > 0,
        "elementos": top_items,
    }


def fetch_era5_climatologia(
    lat: float,
    lon: float,
    timeout: float = ERA5_TIMEOUT_S,
) -> dict[str, Any]:
    today = dt.date.today()
    end_year = today.year - 1
    start_year = end_year - 9
    params = urllib.parse.urlencode(
        {
            "latitude": f"{lat:.6f}",
            "longitude": f"{lon:.6f}",
            "start_date": f"{start_year}-01-01",
            "end_date": f"{end_year}-12-31",
            "daily": ",".join([
                "precipitation_sum",
                "temperature_2m_min",
                "temperature_2m_max",
                "wind_gusts_10m_max",
                "wind_direction_10m_dominant",
                "soil_moisture_100_to_255cm_mean",
            ]),
            "timezone": "auto",
        }
    )
    url = f"https://archive-api.open-meteo.com/v1/archive?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "HormigonIA/1.0", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def parse_climatologia_era5(raw: Any) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    daily = raw.get("daily")
    if not isinstance(daily, dict):
        return None
    times = daily.get("time")
    if not isinstance(times, list) or not times:
        return None

    precip = daily.get("precipitation_sum") or []
    tmin = daily.get("temperature_2m_min") or []
    tmax = daily.get("temperature_2m_max") or []
    gusts = daily.get("wind_gusts_10m_max") or []
    wdir = daily.get("wind_direction_10m_dominant") or []
    sm_deep = daily.get("soil_moisture_100_to_255cm_mean") or []

    years_set: set[str] = set()
    month_rain: dict[int, float] = {m: 0.0 for m in range(1, 13)}
    rain_total = 0.0
    max_24h = 0.0
    max_gust = 0.0
    frost_days = 0
    heat_days = 0
    sin_sum = 0.0
    cos_sum = 0.0
    wdir_count = 0
    sm_vals: list[float] = []

    for i, t_str in enumerate(times):
        if isinstance(t_str, str) and len(t_str) >= 7:
            years_set.add(t_str[:4])
            try:
                month_idx = int(t_str[5:7])
            except ValueError:
                month_idx = 0
        else:
            month_idx = 0

        p = to_finite_float(precip[i] if i < len(precip) else None, None)
        if p is not None and p >= 0:
            rain_total += p
            if 1 <= month_idx <= 12:
                month_rain[month_idx] += p
            if p > max_24h:
                max_24h = p

        tn = to_finite_float(tmin[i] if i < len(tmin) else None, None)
        if tn is not None and tn < 0.0:
            frost_days += 1

        tx = to_finite_float(tmax[i] if i < len(tmax) else None, None)
        if tx is not None and tx > 32.0:
            heat_days += 1

        g = to_finite_float(gusts[i] if i < len(gusts) else None, None)
        if g is not None and g > max_gust:
            max_gust = g

        wd = to_finite_float(wdir[i] if i < len(wdir) else None, None)
        if wd is not None:
            rad = math.radians(wd)
            sin_sum += math.sin(rad)
            cos_sum += math.cos(rad)
            wdir_count += 1

        sm = to_finite_float(sm_deep[i] if i < len(sm_deep) else None, None)
        if sm is not None and sm >= 0:
            sm_vals.append(sm)

    n_years = max(1, len(years_set))
    lluvia_anual = rain_total / n_years
    month_avg = [(m, month_rain[m] / n_years) for m in range(1, 13)]
    sorted_rain = sorted(month_avg, key=lambda x: x[1], reverse=True)
    meses_lluviosos = ", ".join(_MESES_ES[m - 1] for m, _ in sorted_rain[:2])
    meses_secos = ", ".join(_MESES_ES[m - 1] for m, _ in sorted_rain[-2:])

    if wdir_count > 0:
        avg_deg = math.degrees(math.atan2(sin_sum / wdir_count, cos_sum / wdir_count)) % 360.0
        v_code, v_label = _bearing_to_cardinal(avg_deg)
        viento_texto = f"{v_label} ({v_code})"
    else:
        v_code = ""
        viento_texto = "Sin datos"

    sm_mean = (sum(sm_vals) / len(sm_vals)) if sm_vals else None

    return {
        "fuente": "Open-Meteo Archive (ERA5-Land)",
        "periodoAnios": n_years,
        "lluviaMediaAnualMm": round_safe(lluvia_anual, 0),
        "mesesMasLluviosos": meses_lluviosos,
        "mesesMasSecos": meses_secos,
        "tormentaMax24hMm": round_safe(max_24h, 1),
        "direccionVientoCodigo": v_code,
        "direccionVientoPredominante": viento_texto,
        "rafagaMaxKmh": round_safe(max_gust, 1),
        "diasHeladaAnual": round_safe(frost_days / n_years, 1),
        "diasCalorExtremoAnual": round_safe(heat_days / n_years, 1),
        "humedadProfundaM3M3": round_safe(sm_mean, 3),
    }


def evaluar_napa_freatica(
    topografia: Optional[dict[str, Any]],
    hidrografia: Optional[dict[str, Any]],
    climatologia: Optional[dict[str, Any]],
    soilgrids: Optional[dict[str, Any]],
    macrostrat: Optional[dict[str, Any]],
) -> dict[str, Any]:
    """
    Estima susceptibilidad física orientativa a napa freática somera en excavación
    cruzando Δh/distancia hidrográfica, TPI, humedad profunda ERA5-Land y textura/litología.
    """
    score = 0
    factores: list[str] = []

    if hidrografia and hidrografia.get("elementos"):
        nearest = hidrografia["elementos"][0]
        dist = nearest.get("distanciaM", 9999)
        dh = nearest.get("deltaHM")
        if nearest.get("esHumedal"):
            score += 3
            factores.append(f"Humedal cercano ({nearest['nombre']} a {dist} m)")
        elif dist <= 300:
            score += 2
            factores.append(f"Curso o cuerpo de agua muy cercano ({nearest['nombre']} a {dist} m)")
        elif dist <= 700:
            score += 1
            factores.append(f"Agua superficial en el entorno ({nearest['nombre']} a {dist} m)")
        if dh is not None:
            if dh <= 3.0:
                score += 2
                factores.append(f"Desnivel reducido respecto del agua (Δh = {dh:.1f} m)".replace(".", ","))
            elif dh <= 8.0:
                score += 1
                factores.append(f"Desnivel moderado respecto del agua (Δh = {dh:.1f} m)".replace(".", ","))

    if topografia:
        cat = topografia.get("categoriaTpi")
        tpi = topografia.get("tpiM")
        if cat == "baja":
            score += 2
            factores.append(f"Bajo topográfico / vaguada (TPI = {tpi:.2f} m)".replace(".", ","))
        elif cat == "alta":
            score -= 1
            factores.append(f"Posición en lomada / zona alta (TPI = +{tpi:.2f} m)".replace(".", ","))

    if climatologia:
        sm = climatologia.get("humedadProfundaM3M3")
        if sm is not None:
            if sm >= 0.36:
                score += 2
                factores.append(f"Humedad volumétrica profunda alta ({sm:.2f} m³/m³ en 1,0–2,55 m)".replace(".", ","))
            elif sm >= 0.28:
                score += 1
                factores.append(f"Humedad volumétrica profunda moderada ({sm:.2f} m³/m³ en 1,0–2,55 m)".replace(".", ","))
        lluvia = climatologia.get("lluviaMediaAnualMm")
        if lluvia is not None and lluvia >= 1100:
            score += 1
            factores.append(f"Régimen pluvial elevado ({int(round(lluvia))} mm/año)")

    textura = ((soilgrids or {}).get("resumen0a200cm") or {}).get("texturaAproximada") or ""
    litologia = ((macrostrat or {}).get("litologia") or "").lower()
    if any(k in litologia for k in ("aluv", "alluv", "turba", "peat", "lacustr", "marism")):
        score += 2
        factores.append("Litología regional aluvial / lacustre favorable a napa somera")
    elif any(k in textura.lower() for k in ("arcill", "limos")) or any(k in litologia for k in ("arcill", "clay", "lutit")):
        score += 1
        factores.append("Textura fina con drenaje interno lento")

    if score >= 5:
        nivel = "Alta"
        tono = "warning"
    elif score >= 2:
        nivel = "Moderada"
        tono = "info"
    else:
        nivel = "Baja"
        tono = "ok"

    if not factores:
        factores.append("Sin indicadores regionales fuertes de napa freática somera.")

    return {
        "nivel": nivel,
        "tono": tono,
        "etiqueta": f"{nivel} probabilidad de napa somera en excavación",
        "puntaje": score,
        "factores": factores,
        "avisoVerificacion": AVISO_NAPA_FREATICA,
    }
