"""
Pre-diagnóstico regional de suelos (ISRIC SoilGrids 2.0 + Macrostrat).

Información 100% orientativa para planificar la campaña geotécnica:
- Perfil edáfico estimado 0–200 cm (250 m de resolución) desde SoilGrids 2.0.
- Geología y litología regional desde Macrostrat (/api/v2/geologic_units/map).
- Alertas informativas de campaña (sulfatos/acidez, karst, expansividad, loess).

No se inyecta en cálculos de capacidad portante (Terzaghi/SPT/CTE/IBC) ni en
criterios de durabilidad (Q2) hacia Hormigón.
"""

from __future__ import annotations

import asyncio
import concurrent.futures
import copy
import json
import logging
import math
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Optional

from .macrostrat_i18n import (
    format_age_ranges_es,
    translate_macrostrat_age,
    translate_macrostrat_description,
    translate_macrostrat_lith,
    translate_macrostrat_unit_name,
)
from .terreno_integral import (
    ELEVATION_TIMEOUT_S,
    ERA5_TIMEOUT_S,
    OVERPASS_TIMEOUT_S,
    build_dem_sample_grid,
    evaluar_napa_freatica,
    fetch_elevation_batch,
    fetch_era5_climatologia,
    fetch_overpass_hidrografia,
    parse_climatologia_era5,
    parse_hidrografia,
    parse_topografia,
)
from .validators import make_result, round_safe, to_finite_float

logger = logging.getLogger(__name__)

TOTAL_TIMEOUT_S: float = 18.0
PER_SOURCE_TIMEOUT_S: float = 16.5
CACHE_TTL_S: float = 6.0 * 3600.0
CACHE_MAX_ENTRIES: int = 512

AVISO_PREDIAGNOSTICO_REGIONAL: str = (
    "Información regional orientativa (SoilGrids 2.0: perfil 0–2 m a 250 m de resolución "
    "+ Macrostrat: cartografía geológica regional). Útil exclusivamente para planificar "
    "la campaña de reconocimiento; NO reemplaza calicatas, sondeos SPT/CPT ni ensayos de "
    "laboratorio in situ, y NO se inyecta en cálculos de capacidad portante ni durabilidad."
)

SOILGRIDS_DEPTHS: tuple[str, ...] = (
    "0-5cm",
    "5-15cm",
    "15-30cm",
    "30-60cm",
    "60-100cm",
    "100-200cm",
)

DEPTH_WEIGHTS_CM: dict[str, float] = {
    "0-5cm": 5.0,
    "5-15cm": 10.0,
    "15-30cm": 15.0,
    "30-60cm": 30.0,
    "60-100cm": 40.0,
    "100-200cm": 100.0,
}

SOILGRIDS_PROPERTIES: tuple[str, ...] = ("sand", "silt", "clay", "bdod", "phh2o", "cec")

DEFAULT_D_FACTORS: dict[str, float] = {
    "sand": 10.0,   # g/kg -> % (divide by 10)
    "silt": 10.0,   # g/kg -> % (divide by 10)
    "clay": 10.0,   # g/kg -> % (divide by 10)
    "bdod": 100.0,  # cg/cm³ -> g/cm³ (divide by 100)
    "phh2o": 10.0,  # pH * 10 -> pH (divide by 10)
    "cec": 10.0,    # mmol(c)/kg -> cmol(c)/kg (divide by 10)
}

_PROP_TO_FIELD: dict[str, tuple[str, int]] = {
    "sand": ("arenaPct", 1),
    "silt": ("limoPct", 1),
    "clay": ("arcillaPct", 1),
    "bdod": ("densidadAparenteGcm3", 2),
    "phh2o": ("ph", 2),
    "cec": ("cecCmolKg", 1),
}

_RE_EVAPORITAS = re.compile(
    r"\b(evaporit\w*|gypsum|yeso\w*|anhydrit\w*|anhidrit\w*|halit\w*|salin\w*|marism\w*|sulfat\w*)\b",
    re.IGNORECASE,
)
_RE_CARBONATOS = re.compile(
    r"\b(limestone|dolomit\w*|dolostone|caliza\w*|dolom\w*|karst\w*|carbonat\w*|travertin\w*|chalk|creta\w*)\b",
    re.IGNORECASE,
)
_RE_EXPANSIVAS = re.compile(
    r"\b(smectit\w*|bentonit\w*|montmorillon\w*|expansiv\w*|vertisol\w*)\b",
    re.IGNORECASE,
)
_RE_LOESS = re.compile(
    r"\b(loess\w*|eolian|aeolian|e[oó]lic\w*|pampean\w*)\b",
    re.IGNORECASE,
)

_CACHE_LOCK = threading.Lock()
_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_NORMA_CACHE_LOCK = threading.Lock()
_NORMA_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}

EU_COUNTRY_CODES: frozenset[str] = frozenset({
    "es", "pt", "fr", "de", "it", "nl", "be", "at", "ie", "se", "dk", "fi",
    "pl", "cz", "gr", "ro", "hu", "bg", "hr", "sk", "si", "lu", "ee", "lv",
    "lt", "cy", "mt", "gb", "uk", "no", "ch",
})

NOMINATIM_TIMEOUT_S: float = 3.0


def map_country_code_to_norma(country_code: Optional[str]) -> Optional[str]:
    """Mapea un código ISO-2 de país al perfil normativo de HormigónIA ('AR', 'ES', 'US' o None)."""
    code = str(country_code or "").strip().lower()
    if len(code) != 2:
        return None
    if code == "ar":
        return "AR"
    if code in EU_COUNTRY_CODES:
        return "ES"
    return "US"


def _infer_country_by_bbox(lat: float, lon: float) -> dict[str, Any]:
    """Fallback rápido por cajas geográficas si el reverse geocoding no responde."""
    # Argentina (excluyendo grandes zonas oceánicas y manteniendo precisión razonable en centros urbanos)
    if -55.2 <= lat <= -21.7 and -73.6 <= lon <= -53.6:
        # Excluir gran parte de Uruguay y sur de Brasil oriental
        if -35.0 <= lat <= -30.1 and -58.4 <= lon <= -53.6:
            if lat > -34.2 and lon > -58.1 and not (lon < -57.6 and lat < -33.0):
                return {"countryCode": "", "country": "", "region": "", "normaSugerida": None, "fuente": "unresolved"}
        return {
            "countryCode": "ar",
            "country": "Argentina",
            "region": "",
            "normaSugerida": "AR",
            "fuente": "bbox_fallback",
        }
    # España peninsular + Baleares + Islas Canarias
    if (35.9 <= lat <= 43.9 and -9.4 <= lon <= 4.4) or (27.6 <= lat <= 29.5 and -18.3 <= lon <= -13.3):
        return {
            "countryCode": "es",
            "country": "España",
            "region": "",
            "normaSugerida": "ES",
            "fuente": "bbox_fallback",
        }
    # Europa occidental / central continental + UK/IE
    if 36.0 <= lat <= 60.5 and -10.8 <= lon <= 25.0:
        return {
            "countryCode": "",
            "country": "Europa",
            "region": "",
            "normaSugerida": "ES",
            "fuente": "bbox_fallback",
        }
    # Estados Unidos continental (CONUS)
    if 24.4 <= lat <= 49.4 and -125.0 <= lon <= -66.9:
        return {
            "countryCode": "us",
            "country": "Estados Unidos",
            "region": "",
            "normaSugerida": "US",
            "fuente": "bbox_fallback",
        }
    return {
        "countryCode": "",
        "country": "",
        "region": "",
        "normaSugerida": None,
        "fuente": "unresolved",
    }


def _fetch_nominatim_country(lat: float, lon: float, timeout: float = NOMINATIM_TIMEOUT_S) -> dict[str, Any]:
    params = urllib.parse.urlencode(
        {
            "lat": f"{lat:.5f}",
            "lon": f"{lon:.5f}",
            "format": "jsonv2",
            "zoom": 5,
            "addressdetails": 1,
        }
    )
    url = f"https://nominatim.openstreetmap.org/reverse?{params}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "HormigonIA/1.0",
            "Accept-Language": "es",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def detectar_pais_y_norma(lat: float, lon: float) -> dict[str, Any]:
    """
    Detecta país/región y normativa sugerida ('AR' | 'ES' | 'US' | None) mediante
    reverse geocoding liviano (Nominatim, timeout corto) con fallback por cajas geográficas.
    Nunca lanza excepción.
    """
    key = _cache_key(lat, lon)
    now = time.monotonic()
    with _NORMA_CACHE_LOCK:
        entry = _NORMA_CACHE.get(key)
        if entry and (now - entry[0]) <= CACHE_TTL_S:
            return copy.deepcopy(entry[1])

    result: Optional[dict[str, Any]] = None
    try:
        raw = _fetch_nominatim_country(lat, lon, timeout=NOMINATIM_TIMEOUT_S)
        if isinstance(raw, dict):
            addr = raw.get("address") if isinstance(raw.get("address"), dict) else {}
            cc = str(addr.get("country_code") or "").strip().lower()
            country = str(addr.get("country") or "").strip()
            region = str(
                addr.get("state")
                or addr.get("region")
                or addr.get("province")
                or addr.get("county")
                or ""
            ).strip()
            norma = map_country_code_to_norma(cc)
            if norma is not None:
                result = {
                    "countryCode": cc,
                    "country": country,
                    "region": region,
                    "normaSugerida": norma,
                    "fuente": "nominatim",
                }
    except (urllib.error.URLError, TimeoutError, ValueError, OSError) as exc:
        logger.debug("Nominatim reverse geocoding fallo (%s) para %s", type(exc).__name__, key)
    except Exception as exc:  # pragma: no cover - defensa extra
        logger.debug("Nominatim error inesperado (%s) para %s", type(exc).__name__, key)

    if result is None:
        result = _infer_country_by_bbox(lat, lon)

    if result.get("normaSugerida") is not None:
        with _NORMA_CACHE_LOCK:
            if len(_NORMA_CACHE) >= CACHE_MAX_ENTRIES:
                oldest_key = min(_NORMA_CACHE, key=lambda k: _NORMA_CACHE[k][0])
                _NORMA_CACHE.pop(oldest_key, None)
            _NORMA_CACHE[key] = (time.monotonic(), copy.deepcopy(result))

    return result


def _cache_key(lat: float, lon: float) -> str:
    return f"{round(lat, 3):.3f},{round(lon, 3):.3f}"


def clear_prediagnostico_cache() -> None:
    """Limpia las cachés en memoria (útil para tests y mantenimiento)."""
    with _CACHE_LOCK:
        _CACHE.clear()
    with _NORMA_CACHE_LOCK:
        _NORMA_CACHE.clear()


def _cache_get(key: str) -> Optional[dict[str, Any]]:
    now = time.monotonic()
    with _CACHE_LOCK:
        entry = _CACHE.get(key)
        if not entry:
            return None
        ts, payload = entry
        if (now - ts) > CACHE_TTL_S:
            _CACHE.pop(key, None)
            return None
        return copy.deepcopy(payload)


def _cache_set(key: str, payload: dict[str, Any]) -> None:
    now = time.monotonic()
    with _CACHE_LOCK:
        if len(_CACHE) >= CACHE_MAX_ENTRIES:
            oldest_key = min(_CACHE, key=lambda k: _CACHE[k][0])
            _CACHE.pop(oldest_key, None)
        _CACHE[key] = (now, copy.deepcopy(payload))


def _clasificar_textura_usda(
    arena: Optional[float],
    limo: Optional[float],
    arcilla: Optional[float],
) -> Optional[str]:
    if arena is None or limo is None or arcilla is None:
        return None
    total = arena + limo + arcilla
    if total <= 0.0:
        return None
    sa = (arena / total) * 100.0
    si = (limo / total) * 100.0
    cl = (arcilla / total) * 100.0

    if si + 1.5 * cl < 15.0:
        return "Arenoso"
    if si + 2.0 * cl < 30.0:
        return "Areno-franco"
    if (cl >= 7.0 and cl < 20.0 and sa > 52.0 and si + 2.0 * cl >= 30.0) or (
        cl < 7.0 and si < 50.0 and si + 2.0 * cl >= 30.0
    ):
        return "Franco-arenoso"
    if 7.0 <= cl < 27.0 and 28.0 <= si < 50.0 and sa <= 52.0:
        return "Franco"
    if (si >= 50.0 and 12.0 <= cl < 27.0) or (50.0 <= si < 80.0 and cl < 12.0):
        return "Franco-limoso"
    if si >= 80.0 and cl < 12.0:
        return "Limoso"
    if 20.0 <= cl < 35.0 and si < 28.0 and sa > 45.0:
        return "Franco-arcillo-arenoso"
    if 27.0 <= cl < 40.0 and 20.0 < sa <= 45.0:
        return "Franco-arcilloso"
    if 27.0 <= cl < 40.0 and sa <= 20.0:
        return "Franco-arcillo-limoso"
    if cl >= 35.0 and sa > 45.0:
        return "Arcillo-arenoso"
    if cl >= 40.0 and si >= 40.0:
        return "Arcillo-limoso"
    if cl >= 40.0 and sa <= 45.0 and si < 40.0:
        return "Arcilloso"
    return "Franco"


def _fetch_soilgrids(lat: float, lon: float, timeout: float = PER_SOURCE_TIMEOUT_S) -> dict[str, Any]:
    params = urllib.parse.urlencode(
        {
            "lon": f"{lon:.6f}",
            "lat": f"{lat:.6f}",
            "property": list(SOILGRIDS_PROPERTIES),
            "depth": list(SOILGRIDS_DEPTHS),
            "value": ["mean", "Q0.05", "Q0.5", "Q0.95"],
        },
        doseq=True,
    )
    url = f"https://rest.isric.org/soilgrids/v2.0/properties/query?{params}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "HormigonIA/1.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _parse_soilgrids(raw: Any) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    layers = raw.get("properties", {}).get("layers")
    if not isinstance(layers, list) or not layers:
        return None

    # depth_label -> field_name -> {"mean": ..., "q05": ..., "q50": ..., "q95": ...}
    by_depth: dict[str, dict[str, dict[str, Optional[float]]]] = {d: {} for d in SOILGRIDS_DEPTHS}
    any_numeric = False

    for layer in layers:
        if not isinstance(layer, dict):
            continue
        prop = str(layer.get("name") or "").strip().lower()
        if prop not in _PROP_TO_FIELD:
            continue
        field_name, decimals = _PROP_TO_FIELD[prop]
        um = layer.get("unit_measure") if isinstance(layer.get("unit_measure"), dict) else {}
        d_factor = to_finite_float(um.get("d_factor"), None)
        if d_factor is None or d_factor <= 0.0:
            d_factor = DEFAULT_D_FACTORS[prop]

        depths_list = layer.get("depths")
        if not isinstance(depths_list, list):
            continue
        for d_item in depths_list:
            if not isinstance(d_item, dict):
                continue
            label = str(d_item.get("label") or "").strip()
            if label not in by_depth:
                continue
            values = d_item.get("values") if isinstance(d_item.get("values"), dict) else {}

            def _scale(key: str) -> Optional[float]:
                v = to_finite_float(values.get(key), None)
                if v is None:
                    return None
                return round_safe(v / d_factor, decimals)

            scaled = {
                "mean": _scale("mean"),
                "q05": _scale("Q0.05"),
                "q50": _scale("Q0.5"),
                "q95": _scale("Q0.95"),
            }
            if any(x is not None for x in scaled.values()):
                any_numeric = True
            by_depth[label][field_name] = scaled

    if not any_numeric:
        return None

    horizontes: list[dict[str, Any]] = []
    for label in SOILGRIDS_DEPTHS:
        d_map = by_depth[label]
        incertidumbre: dict[str, dict[str, Optional[float]]] = {}
        row: dict[str, Any] = {"profundidad": label}
        for _prop, (field_name, _dec) in _PROP_TO_FIELD.items():
            entry = d_map.get(field_name) or {}
            mean_val = entry.get("mean")
            if mean_val is None:
                mean_val = entry.get("q50")
            row[field_name] = mean_val
            if any(entry.get(qk) is not None for qk in ("q05", "q50", "q95")):
                incertidumbre[field_name] = {
                    "q05": entry.get("q05"),
                    "q50": entry.get("q50"),
                    "q95": entry.get("q95"),
                }
        row["incertidumbre"] = incertidumbre
        horizontes.append(row)

    def _weighted_stat(field_name: str, stat_key: str, decimals: int) -> Optional[float]:
        num = 0.0
        den = 0.0
        for label in SOILGRIDS_DEPTHS:
            w = DEPTH_WEIGHTS_CM[label]
            v = by_depth[label].get(field_name, {}).get(stat_key)
            if v is None and stat_key == "mean":
                v = by_depth[label].get(field_name, {}).get("q50")
            if v is not None and math.isfinite(v):
                num += v * w
                den += w
        if den <= 0.0:
            return None
        return round_safe(num / den, decimals)

    resumen: dict[str, Any] = {}
    banda_incertidumbre: dict[str, dict[str, Optional[float]]] = {}
    for _prop, (field_name, decimals) in _PROP_TO_FIELD.items():
        resumen[field_name] = _weighted_stat(field_name, "mean", decimals)
        if field_name != "limoPct":
            q05 = _weighted_stat(field_name, "q05", decimals)
            q50 = _weighted_stat(field_name, "q50", decimals)
            q95 = _weighted_stat(field_name, "q95", decimals)
            if any(x is not None for x in (q05, q50, q95)):
                banda_incertidumbre[field_name] = {"q05": q05, "q50": q50, "q95": q95}

    resumen["texturaAproximada"] = _clasificar_textura_usda(
        resumen.get("arenaPct"),
        resumen.get("limoPct"),
        resumen.get("arcillaPct"),
    )
    resumen["bandaIncertidumbre"] = banda_incertidumbre

    return {
        "fuente": "ISRIC SoilGrids 2.0",
        "resolucionM": 250,
        "profundidadCm": "0–200",
        "resumen0a200cm": resumen,
        "horizontes": horizontes,
    }


def _fetch_macrostrat(lat: float, lon: float, timeout: float = PER_SOURCE_TIMEOUT_S) -> dict[str, Any]:
    params = urllib.parse.urlencode(
        {
            "lat": f"{lat:.6f}",
            "lng": f"{lon:.6f}",
            "response": "long",
        }
    )
    url = f"https://macrostrat.org/api/v2/geologic_units/map?{params}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "HormigonIA/1.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _format_lithology(raw_lith: Any) -> str:
    if isinstance(raw_lith, str):
        return raw_lith.strip()
    if isinstance(raw_lith, list):
        parts: list[str] = []
        for item in raw_lith:
            if isinstance(item, str) and item.strip():
                parts.append(item.strip())
            elif isinstance(item, dict):
                name = str(item.get("name") or item.get("lith") or "").strip()
                if name:
                    parts.append(name)
        return ", ".join(dict.fromkeys(parts))
    return ""


def _parse_macrostrat(raw: Any) -> Optional[dict[str, Any]]:
    if not isinstance(raw, dict):
        return None
    success = raw.get("success")
    if not isinstance(success, dict):
        return None
    units = success.get("data")
    if not isinstance(units, list) or not units:
        return None

    primary: Optional[dict[str, Any]] = None
    for u in units:
        if isinstance(u, dict) and (u.get("lith") or u.get("strat_name") or u.get("name")):
            primary = u
            break
    if primary is None:
        return None

    unidad_raw = str(primary.get("name") or primary.get("strat_name") or "Unidad sin nombre").strip()
    formacion_raw = str(primary.get("strat_name") or "").strip() or None
    litologia_raw = _format_lithology(primary.get("lith")) or ""

    unidad = translate_macrostrat_unit_name(unidad_raw) or "Unidad sin nombre"
    formacion = translate_macrostrat_unit_name(formacion_raw) if formacion_raw else None
    litologia = translate_macrostrat_lith(litologia_raw) if litologia_raw else "No especificada"

    t_int = str(primary.get("t_int_name") or "").strip()
    b_int = str(primary.get("b_int_name") or "").strip()
    t_age = to_finite_float(primary.get("t_age"), None)
    b_age = to_finite_float(primary.get("b_age"), None)

    if t_int and b_int and t_int.lower() != b_int.lower():
        edad_raw = f"{b_int} – {t_int}"
    else:
        edad_raw = b_int or t_int or "No especificada"
    edad = translate_macrostrat_age(edad_raw)
    if t_age is not None and b_age is not None:
        if abs(b_age - t_age) < 0.05:
            edad = f"{edad} (~{round_safe(t_age, 1):.1f} Ma)".replace(".", ",")
        else:
            edad = f"{edad} ({round_safe(b_age, 1):.1f}–{round_safe(t_age, 1):.1f} Ma)".replace(".", ",")
    else:
        edad = format_age_ranges_es(edad)

    descrip_raw = str(primary.get("descrip") or "").strip()
    descrip_es = translate_macrostrat_description(descrip_raw) if descrip_raw else ""
    descripcion = (descrip_es[:357] + "...") if len(descrip_es) > 360 else (descrip_es or None)

    secundarias: list[str] = []
    for u in units:
        if u is primary or not isinstance(u, dict):
            continue
        nm_raw = str(u.get("name") or u.get("strat_name") or "").strip()
        nm = translate_macrostrat_unit_name(nm_raw) if nm_raw else ""
        if nm and nm != unidad and nm not in secundarias:
            secundarias.append(nm)
        if len(secundarias) >= 2:
            break

    raw_geo_blob = " ".join(
        p for p in (unidad_raw, formacion_raw or "", litologia_raw, descrip_raw) if p
    )

    return {
        "fuente": "Macrostrat",
        "unidad": unidad,
        "formacion": formacion,
        "edad": edad,
        "litologia": litologia,
        "descripcion": descripcion,
        "unidadesSecundarias": secundarias,
        "escalaMapa": str(primary.get("source_id") or "").strip() or None,
        "_rawGeoText": raw_geo_blob,
    }


def _generar_alertas_campana(
    soilgrids: Optional[dict[str, Any]],
    macrostrat: Optional[dict[str, Any]],
) -> list[dict[str, str]]:
    alertas: list[dict[str, str]] = []

    geo_text_parts: list[str] = []
    if macrostrat:
        for k in ("unidad", "formacion", "litologia", "descripcion", "_rawGeoText"):
            val = macrostrat.get(k)
            if isinstance(val, str) and val:
                geo_text_parts.append(val)
    geo_text = " ".join(geo_text_parts)

    resumen = (soilgrids or {}).get("resumen0a200cm") or {}
    horizontes = (soilgrids or {}).get("horizontes") or []

    ph_vals = [to_finite_float(h.get("ph"), None) for h in horizontes]
    ph_vals = [v for v in ph_vals if v is not None]
    ph_mean = to_finite_float(resumen.get("ph"), None)
    ph_min = min(ph_vals) if ph_vals else ph_mean

    cec_vals = [to_finite_float(h.get("cecCmolKg"), None) for h in horizontes]
    cec_vals = [v for v in cec_vals if v is not None]
    cec_mean = to_finite_float(resumen.get("cecCmolKg"), None)
    cec_max = max(cec_vals) if cec_vals else cec_mean

    clay_mean = to_finite_float(resumen.get("arcillaPct"), None)
    silt_mean = to_finite_float(resumen.get("limoPct"), None)
    bdod_mean = to_finite_float(resumen.get("densidadAparenteGcm3"), None)

    # 1. Evaporitas / yesos o pH ácido (< 5.5)
    evap_match = bool(geo_text and _RE_EVAPORITAS.search(geo_text))
    ph_acido = (ph_min is not None and ph_min < 5.5) or (ph_mean is not None and ph_mean < 5.5)
    if evap_match or ph_acido:
        motivos: list[str] = []
        if evap_match:
            motivos.append("litología con indicios de evaporitas, yesos o sales")
        if ph_acido and ph_min is not None:
            motivos.append(f"pH regional estimado ácido ({ph_min:.2f} < 5,5)")
        alertas.append(
            {
                "codigo": "SULFATOS_ACIDEZ",
                "nivel": "warning",
                "titulo": "Indicio regional de sulfatos o acidez",
                "detalle": f"Se detectó {' y '.join(motivos)}.",
                "accionCampana": "Incluir análisis químicos de sulfatos (SO₄²⁻), cloruros y pH en suelo y agua freática durante la campaña.",
            }
        )

    # 2. Calizas / dolomías (posible karst)
    if geo_text and _RE_CARBONATOS.search(geo_text):
        alertas.append(
            {
                "codigo": "KARST_CARBONATOS",
                "nivel": "warning",
                "titulo": "Presencia regional de calizas / dolomías (posible karst)",
                "detalle": "La cartografía geológica regional reporta formaciones carbonáticas.",
                "accionCampana": "Evaluar posibles oquedades, cavidades o disolución kárstica mediante sondeos mecánicos o geofísica previa.",
            }
        )

    # 3. Arcillas con alto CEC (posible expansividad)
    exp_lit = bool(geo_text and _RE_EXPANSIVAS.search(geo_text))
    exp_soil = (
        (cec_max is not None and cec_max >= 25.0 and clay_mean is not None and clay_mean >= 25.0)
        or (cec_mean is not None and cec_mean >= 30.0)
    )
    if exp_lit or exp_soil:
        ref = []
        if cec_max is not None:
            ref.append(f"CEC máx. ~{cec_max:.1f} cmol/kg")
        if clay_mean is not None:
            ref.append(f"arcilla media ~{clay_mean:.1f}%")
        if exp_lit:
            ref.append("indicios de minerales arcillosos expansivos en geología regional")
        alertas.append(
            {
                "codigo": "EXPANSIVIDAD_ARCILLAS",
                "nivel": "warning",
                "titulo": "Posible potencial expansivo en suelos finos",
                "detalle": f"Indicadores regionales detectados ({', '.join(ref)}).",
                "accionCampana": "Programar límites de Atterberg, hinchamiento libre/edómetro y profundidad de estrato activo en laboratorio.",
            }
        )

    # 4. Sedimentos eólicos / loess (posible colapsabilidad)
    loess_lit = bool(geo_text and _RE_LOESS.search(geo_text))
    loess_soil = (
        silt_mean is not None
        and silt_mean >= 45.0
        and bdod_mean is not None
        and bdod_mean <= 1.35
    )
    if loess_lit or loess_soil:
        motivos_l: list[str] = []
        if loess_lit:
            motivos_l.append("sedimentos eólicos / loess en geología regional")
        if loess_soil:
            motivos_l.append(f"alto contenido de limo (~{silt_mean:.1f}%) y baja densidad aparente (~{bdod_mean:.2f} g/cm³)")
        alertas.append(
            {
                "codigo": "COLAPSABILIDAD_LOESS",
                "nivel": "info",
                "titulo": "Posible colapsabilidad (loess / limos sueltos)",
                "detalle": f"Indicadores regionales detectados ({' y '.join(motivos_l)}).",
                "accionCampana": "Considerar ensayos de colapso por saturación (edómetro doble) y muestreo inalterado en estratos superficiales.",
            }
        )

    return alertas


def _fetch_elevation(lats: list[float], lons: list[float], timeout: float = ELEVATION_TIMEOUT_S) -> dict[str, Any]:
    return fetch_elevation_batch(lats, lons, timeout=timeout)


def _fetch_overpass(lat: float, lon: float, timeout: float = OVERPASS_TIMEOUT_S) -> dict[str, Any]:
    return fetch_overpass_hidrografia(lat, lon, radius_m=1000, timeout=timeout)


def _fetch_era5(lat: float, lon: float, timeout: float = ERA5_TIMEOUT_S) -> dict[str, Any]:
    return fetch_era5_climatologia(lat, lon, timeout=timeout)


async def _run_source(coro_fn, timeout_s: float):
    return await asyncio.wait_for(asyncio.to_thread(coro_fn), timeout=timeout_s)


async def consultar_prediagnostico_regional_async(lat: float, lon: float) -> dict[str, Any]:
    """
    Ejecuta todas las fuentes del Pre-diagnóstico Integral del Terreno en paralelo
    vía asyncio.gather(..., return_exceptions=True) con timeouts independientes y
    tolerancia total a fallos parciales (jamás retorna HTTP 500 si una API cae).
    """
    t0 = time.monotonic()
    lat_f = round_safe(lat, 6)
    lon_f = round_safe(lon, 6)
    if lat_f is None or lon_f is None:
        return make_result(False, None, ["Coordenadas inválidas."])

    key = _cache_key(lat_f, lon_f)
    cached = _cache_get(key)
    if cached is not None:
        cached["cache_hit"] = True
        cached["duracion_ms"] = int(round((time.monotonic() - t0) * 1000))
        cached["coordenadas"] = {"lat": lat_f, "lon": lon_f, "cacheKey": key}
        return make_result(True, cached, [], [])

    dem_lats, dem_lons = build_dem_sample_grid(lat_f, lon_f)

    results = await asyncio.gather(
        _run_source(lambda: _fetch_soilgrids(lat_f, lon_f, PER_SOURCE_TIMEOUT_S), PER_SOURCE_TIMEOUT_S + 0.5),
        _run_source(lambda: _fetch_macrostrat(lat_f, lon_f, PER_SOURCE_TIMEOUT_S), PER_SOURCE_TIMEOUT_S + 0.5),
        _run_source(lambda: detectar_pais_y_norma(lat_f, lon_f), NOMINATIM_TIMEOUT_S + 1.5),
        _run_source(lambda: _fetch_elevation(dem_lats, dem_lons, ELEVATION_TIMEOUT_S), ELEVATION_TIMEOUT_S + 0.5),
        _run_source(lambda: _fetch_overpass(lat_f, lon_f, OVERPASS_TIMEOUT_S), OVERPASS_TIMEOUT_S + 0.5),
        _run_source(lambda: _fetch_era5(lat_f, lon_f, ERA5_TIMEOUT_S), ERA5_TIMEOUT_S + 0.5),
        return_exceptions=True,
    )

    raw_sg, raw_mc, raw_geo, raw_elev, raw_overpass, raw_era5 = results
    warnings: list[str] = []

    ubicacion_detectada: dict[str, Any] = _infer_country_by_bbox(lat_f, lon_f)
    if not isinstance(raw_geo, BaseException) and isinstance(raw_geo, dict):
        ubicacion_detectada = raw_geo

    soilgrids_data: Optional[dict[str, Any]] = None
    soilgrids_ok = False
    if isinstance(raw_sg, BaseException):
        logger.warning("SoilGrids 2.0 fallo (%s) para %s", type(raw_sg).__name__, key)
        warnings.append(f"No se pudo obtener respuesta de SoilGrids 2.0 ({type(raw_sg).__name__}).")
    else:
        soilgrids_data = _parse_soilgrids(raw_sg)
        if soilgrids_data is not None:
            soilgrids_ok = True
        else:
            warnings.append(
                "SoilGrids 2.0 no devolvió datos edáficos válidos para este punto (posible zona urbana densa o cuerpo de agua)."
            )

    macrostrat_data: Optional[dict[str, Any]] = None
    macrostrat_ok = False
    if isinstance(raw_mc, BaseException):
        logger.warning("Macrostrat fallo (%s) para %s", type(raw_mc).__name__, key)
        warnings.append(f"No se pudo obtener respuesta de Macrostrat ({type(raw_mc).__name__}).")
    else:
        macrostrat_data = _parse_macrostrat(raw_mc)
        if macrostrat_data is not None:
            macrostrat_ok = True
        else:
            warnings.append(
                "Macrostrat no registró unidades geológicas cartografiadas para estas coordenadas."
            )

    topografia_data: Optional[dict[str, Any]] = None
    topografia_ok = False
    if isinstance(raw_elev, BaseException):
        logger.warning("Elevation API fallo (%s) para %s", type(raw_elev).__name__, key)
        warnings.append("No se pudo obtener topografía DEM 30 m (Open-Meteo Elevation).")
    else:
        topografia_data = parse_topografia(raw_elev)
        if topografia_data is not None:
            topografia_ok = True

    hidrografia_data: Optional[dict[str, Any]] = None
    hidrografia_ok = False
    if isinstance(raw_overpass, BaseException):
        logger.warning("Overpass API fallo (%s) para %s", type(raw_overpass).__name__, key)
        warnings.append("No se pudo consultar hidrografía cercana (OpenStreetMap Overpass).")
    else:
        cota_lote = topografia_data.get("cotaMsnm") if topografia_data else None
        hidrografia_data = parse_hidrografia(raw_overpass, lat_f, lon_f, cota_lote=cota_lote)
        if hidrografia_data is not None:
            hidrografia_ok = True
            # Si hay agua cercana y cota disponible, intentar consultar elevación de hasta 3 elementos cercanos
            if cota_lote is not None and hidrografia_data["elementos"]:
                near = hidrografia_data["elementos"][:3]
                try:
                    n_elev = await _run_source(
                        lambda: _fetch_elevation(
                            [e["lat"] for e in near],
                            [e["lon"] for e in near],
                            4.5,
                        ),
                        5.0,
                    )
                    if isinstance(n_elev, dict) and isinstance(n_elev.get("elevation"), list):
                        for elem, z_w in zip(near, n_elev["elevation"]):
                            zw = to_finite_float(z_w, None)
                            if zw is not None:
                                elem["deltaHM"] = round_safe(cota_lote - zw, 1)
                except Exception:
                    pass

    climatologia_data: Optional[dict[str, Any]] = None
    climatologia_ok = False
    if isinstance(raw_era5, BaseException):
        logger.warning("ERA5-Land API fallo (%s) para %s", type(raw_era5).__name__, key)
        warnings.append("No se pudo obtener climatología histórica 10 años (ERA5-Land).")
    else:
        climatologia_data = parse_climatologia_era5(raw_era5)
        if climatologia_data is not None:
            climatologia_ok = True

    alertas = _generar_alertas_campana(soilgrids_data, macrostrat_data)
    if isinstance(macrostrat_data, dict):
        macrostrat_data.pop("_rawGeoText", None)

    napa_data = evaluar_napa_freatica(
        topografia_data,
        hidrografia_data,
        climatologia_data,
        soilgrids_data,
        macrostrat_data,
    )

    if not soilgrids_ok and not macrostrat_ok and not topografia_ok and not hidrografia_ok and not climatologia_ok:
        warnings.append(
            "No fue posible recuperar datos de ninguna fuente regional en este momento. Podés reintentar en unos segundos o continuar cargando ensayos de campaña."
        )

    payload: dict[str, Any] = {
        "coordenadas": {"lat": lat_f, "lon": lon_f, "cacheKey": key},
        "ubicacionDetectada": ubicacion_detectada,
        "soilgrids_ok": soilgrids_ok,
        "macrostrat_ok": macrostrat_ok,
        "topografia_ok": topografia_ok,
        "hidrografia_ok": hidrografia_ok,
        "climatologia_ok": climatologia_ok,
        "cache_hit": False,
        "duracion_ms": int(round((time.monotonic() - t0) * 1000)),
        "soilgrids": soilgrids_data,
        "macrostrat": macrostrat_data,
        "topografia": topografia_data,
        "hidrografia": hidrografia_data,
        "climatologia": climatologia_data,
        "napaFreatica": napa_data,
        "alertasCampana": alertas,
        "avisoObligatorio": AVISO_PREDIAGNOSTICO_REGIONAL,
        "soloOrientativo": True,
    }

    if soilgrids_ok or macrostrat_ok or topografia_ok or hidrografia_ok or climatologia_ok:
        _cache_set(key, payload)

    return make_result(True, payload, [], list(dict.fromkeys(warnings)))


def consultar_prediagnostico_regional(lat: float, lon: float) -> dict[str, Any]:
    """Wrapper síncrono compatible con llamadas existentes."""
    return asyncio.run(consultar_prediagnostico_regional_async(lat, lon))
