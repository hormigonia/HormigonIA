"""
Motor puro de Clima, Evaporación de Menzel y Plan de Curado (CIRSOC 201 / CódE-21)
para Producción y Curado.
"""

from __future__ import annotations

import json
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Optional

from .validators import (
    make_result,
    menzel_evaporation_rate,
    require_in_range,
    round_safe,
    to_finite_float,
)

SLOW_CEMENTS = {"CPP", "CPF", "CPE", "LC3", "PUZOLANICO", "CEM_II_P", "CEM_III", "CEM_IV"}
AGGRESSIVE_EXPOSURES_UNE = ("XS", "XD", "XF", "XA")


def _safe_float_at(seq: Any, idx: int, default: float) -> float:
    if not isinstance(seq, list) or idx < 0 or idx >= len(seq):
        return default
    val = to_finite_float(seq[idx], None)
    return default if val is None else val


def _fetch_open_meteo(lat: float, lon: float) -> dict[str, Any]:
    params = urllib.parse.urlencode(
        {
            "latitude": f"{lat:.6f}",
            "longitude": f"{lon:.6f}",
            "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,precipitation_probability",
            "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation",
            "timezone": "auto",
            "forecast_days": 16,
        }
    )
    url = f"https://api.open-meteo.com/v1/forecast?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "HormigonIA/1.0"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _compute_curing_days(
    avg_temp: float,
    avg_hum: float,
    max_evap: float,
    norma: str,
    cement_category: str,
    exposure_class: Optional[str],
) -> tuple[int, str]:
    cem_norm = (cement_category or "CPC40").strip().upper()
    is_slow = cem_norm in SLOW_CEMENTS
    exp_upper = (exposure_class or "").strip().upper()

    if norma == "CODE_21_UNE":
        is_aggressive = any(tag in exp_upper for tag in AGGRESSIVE_EXPOSURES_UNE)
        base_days = 10 if (is_slow or is_aggressive) else 7
        reasons: list[str] = []
        if is_slow:
            reasons.append(f"cemento adicionado/lento ({cem_norm})")
        if is_aggressive:
            reasons.append(f"exposición exigente ({exp_upper})")
        curing_days = base_days
        if avg_temp < 10.0:
            curing_days = max(base_days + 4, 14)
            reasons.append("clima frío (< 10 °C)")
        elif avg_temp < 15.0:
            curing_days = max(base_days, 10)
            reasons.append("clima fresco (10–15 °C)")
        elif avg_temp > 25.0 or max_evap > 0.8:
            curing_days = max(base_days, 10)
            reasons.append("calor o alta evaporación")

        if avg_hum < 40.0:
            curing_days += 2
            reasons.append("baja humedad relativa (< 40%)")

        if not reasons:
            return curing_days, "Condiciones templadas estables según Código Estructural 2021."
        return curing_days, f"Curado CódE-21 ajustado por: {', '.join(reasons)}."

    # Perfil por defecto: CIRSOC 201
    base_days = 10 if is_slow else 7
    reasons = []
    if is_slow:
        reasons.append(f"cemento puzolánico/adicionado ({cem_norm}: mín. 10 días CIRSOC 201)")

    curing_days = base_days
    if avg_temp < 10.0:
        curing_days = max(base_days + 4, 14)
        reasons.append("baja temperatura (< 10 °C: hidratación lenta)")
    elif avg_temp < 15.0:
        curing_days = max(base_days, 10)
        reasons.append("temperatura templada-fría (10–15 °C)")
    elif avg_temp > 25.0 or max_evap > 0.8:
        curing_days = max(base_days, 10)
        reasons.append("alta temperatura (> 25 °C) o evaporación elevada (> 0.8 kg/m²/h)")

    if avg_hum < 40.0:
        curing_days += 2
        reasons.append("humedad ambiental severamente baja (< 40%)")

    if not reasons:
        return curing_days, "Condiciones templadas y húmedas estables (curado mínimo 7 días CIRSOC 201)."
    return curing_days, f"Plan de curado CIRSOC 201 ajustado por: {', '.join(reasons)}."


def evaluar_clima_y_curado(
    temp_ambient_c: float,
    rh_pct: float,
    wind_kmh: float,
    hourly: Optional[dict[str, list[Any]]] = None,
    *,
    norma: str = "CIRSOC_201",
    cement_category: str = "CPC40",
    exposure_class: Optional[str] = None,
    temp_concrete_c: Optional[float] = None,
    start_index: int = 0,
) -> dict[str, Any]:
    """Evalúa tasa de evaporación de Menzel, días de curado, frecuencia de riego y alertas climáticas."""
    errors: list[str] = []
    warnings: list[str] = []

    ta = require_in_range(temp_ambient_c, "Temperatura ambiente", -60.0, 70.0, errors)
    rh = require_in_range(rh_pct, "Humedad relativa", 0.0, 100.0, errors)
    wind = require_in_range(wind_kmh, "Velocidad del viento", 0.0, 200.0, errors)

    if temp_concrete_c is not None:
        tc_val = require_in_range(temp_concrete_c, "Temperatura del hormigón", -40.0, 80.0, errors)
    else:
        tc_val = (ta + 2.0) if ta is not None else 22.0

    if errors:
        return make_result(False, None, errors, warnings)

    assert ta is not None and rh is not None and wind is not None and tc_val is not None

    evap_now = menzel_evaporation_rate(tc_val, ta, rh, wind)

    hourly = hourly or {}
    times = hourly.get("time") or []
    temps = hourly.get("temperature_2m") or []
    hums = hourly.get("relative_humidity_2m") or []
    winds = hourly.get("wind_speed_10m") or []
    precs = hourly.get("precipitation") or []
    prec_probs = hourly.get("precipitation_probability") or []

    end_idx = min(len(times), start_index + 72) if times else 0
    sliced_hourly: dict[str, list[Any]] = {
        "time": [],
        "temperature_2m": [],
        "relative_humidity_2m": [],
        "wind_speed_10m": [],
        "precipitation": [],
        "precipitation_probability": [],
    }

    evap_24h_sum = 0.0
    evap_24h_count = 0
    sum_temp = 0.0
    sum_hum = 0.0
    count_hours = 0
    min_temp = ta
    max_evap_72h = evap_now
    rain_alerts: list[dict[str, Any]] = []
    freeze_alerts: list[dict[str, Any]] = []
    frost_alerts: list[dict[str, Any]] = []

    for i in range(start_index, end_idx):
        t_i = _safe_float_at(temps, i, ta)
        h_i = max(0.0, min(100.0, _safe_float_at(hums, i, rh)))
        w_i = max(0.0, _safe_float_at(winds, i, wind))
        p_i = max(0.0, _safe_float_at(precs, i, 0.0))
        pp_i = max(0.0, min(100.0, _safe_float_at(prec_probs, i, 0.0)))
        time_i = str(times[i])

        sliced_hourly["time"].append(time_i)
        sliced_hourly["temperature_2m"].append(round_safe(t_i, 2))
        sliced_hourly["relative_humidity_2m"].append(round_safe(h_i, 1))
        sliced_hourly["wind_speed_10m"].append(round_safe(w_i, 1))
        sliced_hourly["precipitation"].append(round_safe(p_i, 2))
        sliced_hourly["precipitation_probability"].append(round_safe(pp_i, 0))

        h_evap = menzel_evaporation_rate(t_i + 2.0, t_i, h_i, w_i)
        if i - start_index < 24:
            evap_24h_sum += h_evap
            evap_24h_count += 1
        if h_evap > max_evap_72h:
            max_evap_72h = h_evap

        sum_temp += t_i
        sum_hum += h_i
        count_hours += 1
        if t_i < min_temp:
            min_temp = t_i

        if p_i > 0.2 and pp_i > 30.0:
            rain_alerts.append({"time": time_i, "amount": round_safe(p_i, 2), "prob": round_safe(pp_i, 0)})
        if t_i < 0.0:
            freeze_alerts.append({"time": time_i, "temp": round_safe(t_i, 1)})
        elif t_i < 3.0:
            frost_alerts.append({"time": time_i, "temp": round_safe(t_i, 1)})

    if count_hours == 0:
        if ta < 0.0:
            freeze_alerts.append({"time": "actual", "temp": round_safe(ta, 1)})
        elif ta < 3.0:
            frost_alerts.append({"time": "actual", "temp": round_safe(ta, 1)})

    avg_temp = (sum_temp / count_hours) if count_hours > 0 else ta
    avg_hum = (sum_hum / count_hours) if count_hours > 0 else rh
    avg_evap_24h = (evap_24h_sum / evap_24h_count) if evap_24h_count > 0 else evap_now

    curing_days, curing_reason = _compute_curing_days(
        avg_temp, avg_hum, max_evap_72h, norma, cement_category, exposure_class
    )

    governing_evap = max(evap_now, max_evap_72h)
    if governing_evap > 1.0:
        water_freq_hours = 3
        water_freq_text = "Riego crítico continuo (cada 3 horas) o barrera de vapor / membrana de curado"
        warnings.append(
            f"Evaporación crítica ({governing_evap:.2f} kg/m²/h > 1.0): riesgo alto de fisuración por retracción plástica."
        )
    elif governing_evap > 0.5:
        water_freq_hours = 6
        water_freq_text = "Regar 4 veces al día (cada 6 horas) y proteger contra viento"
        warnings.append(
            f"Evaporación moderada-alta ({governing_evap:.2f} kg/m²/h > 0.5): mantener superficie continuamente húmeda."
        )
    elif governing_evap > 0.2:
        water_freq_hours = 8
        water_freq_text = "Regar 3 veces al día (cada 8 horas)"
    else:
        water_freq_hours = 12
        water_freq_text = "Regar 2 veces al día (cada 12 horas)"

    if freeze_alerts:
        warnings.append(
            f"Peligro de congelamiento (< 0 °C, mínima {min_temp:.1f} °C): proteger térmicamente el hormigón fresco."
        )
    elif frost_alerts or min_temp < 3.0:
        warnings.append(
            f"Alerta de helada temprana (< 3 °C, mínima {min_temp:.1f} °C): prever mantas térmicas."
        )
    if rain_alerts:
        warnings.append(
            f"Probabilidad de lluvia detectada ({len(rain_alerts)} franja(s) horarias): disponer lonas cobertoras."
        )

    data = {
        "norma": norma,
        "cementCategory": (cement_category or "CPC40").strip().upper(),
        "temp": round_safe(ta, 2),
        "tempConcrete": round_safe(tc_val, 2),
        "hum": round_safe(rh, 1),
        "wind": round_safe(wind, 1),
        "evapRate": round_safe(evap_now, 4),
        "avgEvap24h": round_safe(avg_evap_24h, 4),
        "maxEvap72h": round_safe(max_evap_72h, 4),
        "curingDays": curing_days,
        "curingReason": curing_reason,
        "waterFrequencyHours": water_freq_hours,
        "waterFrequencyText": water_freq_text,
        "rainAlerts": rain_alerts,
        "freezeAlerts": freeze_alerts,
        "frostAlerts": frost_alerts,
        "hourly": sliced_hourly,
    }
    return make_result(True, data, errors, warnings)


def consultar_clima_y_curado(params: dict[str, Any]) -> dict[str, Any]:
    """
    Orquesta la consulta climática (Open-Meteo u overrides directos) y calcula el plan de curado.
    """
    errors: list[str] = []
    warnings: list[str] = []

    lat = require_in_range(params.get("lat"), "Latitud (lat)", -90.0, 90.0, errors)
    lon = require_in_range(params.get("lon"), "Longitud (lon)", -180.0, 180.0, errors)

    norma = str(params.get("norma") or "CIRSOC_201").strip().upper()
    if norma not in {"CIRSOC_201", "CODE_21_UNE"}:
        errors.append("La norma debe ser 'CIRSOC_201' o 'CODE_21_UNE'.")

    date_str = str(params.get("date") or datetime.now(timezone.utc).strftime("%Y-%m-%d")).strip()
    time_str = str(params.get("time") or "09:00").strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", date_str):
        errors.append("La fecha (date) debe tener formato YYYY-MM-DD.")
    if not re.match(r"^\d{2}:\d{2}$", time_str):
        errors.append("La hora (time) debe tener formato HH:MM.")

    if errors:
        return make_result(False, None, errors, warnings)

    assert lat is not None and lon is not None

    cement_category = str(params.get("cementCategory") or "CPC40").strip().upper()
    exposure_class = params.get("exposureClass")
    temp_concrete = to_finite_float(params.get("tempConcrete"), None)

    direct_temp = params.get("tempAmbient")
    direct_hum = params.get("rh")
    direct_wind = params.get("wind")
    hourly_override = params.get("hourly")

    if direct_temp is not None or direct_hum is not None or direct_wind is not None or hourly_override is not None:
        ta = to_finite_float(direct_temp, 20.0)
        rh = to_finite_float(direct_hum, 50.0)
        wind = to_finite_float(direct_wind, 10.0)
        assert ta is not None and rh is not None and wind is not None
        return evaluar_clima_y_curado(
            ta,
            rh,
            wind,
            hourly_override if isinstance(hourly_override, dict) else None,
            norma=norma,
            cement_category=cement_category,
            exposure_class=exposure_class,
            temp_concrete_c=temp_concrete,
            start_index=0,
        )

    try:
        raw = _fetch_open_meteo(lat, lon)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        return make_result(
            False,
            None,
            [f"No se pudo consultar el servicio meteorológico Open-Meteo: {type(exc).__name__}"],
            warnings,
        )

    current = raw.get("current") or {}
    hourly = raw.get("hourly") or {}
    times = hourly.get("time") or []
    target_dt = f"{date_str}T{time_str}"

    start_index = -1
    for i, t_str in enumerate(times):
        if str(t_str) >= target_dt:
            start_index = i
            break
    is_far_future = False
    if start_index == -1:
        start_index = max(0, len(times) - 72)
        is_far_future = True

    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    is_future = date_str != today_str

    ta = to_finite_float(current.get("temperature_2m"), 20.0) or 20.0
    rh = to_finite_float(current.get("relative_humidity_2m"), 50.0) or 50.0
    wind = to_finite_float(current.get("wind_speed_10m"), 10.0) or 10.0

    if is_future and times:
        ta = _safe_float_at(hourly.get("temperature_2m"), start_index, ta)
        rh = _safe_float_at(hourly.get("relative_humidity_2m"), start_index, rh)
        wind = _safe_float_at(hourly.get("wind_speed_10m"), start_index, wind)

    res = evaluar_clima_y_curado(
        ta,
        rh,
        wind,
        hourly,
        norma=norma,
        cement_category=cement_category,
        exposure_class=exposure_class,
        temp_concrete_c=temp_concrete,
        start_index=start_index,
    )
    if res["ok"] and is_far_future:
        res["warnings"].append(
            "La fecha seleccionada supera el horizonte directo de 16 días; se usó el último tramo disponible como referencia."
        )
    if res["ok"]:
        res["data"]["lat"] = round_safe(lat, 6)
        res["data"]["lon"] = round_safe(lon, 6)
        res["data"]["date"] = date_str
        res["data"]["time"] = time_str
        res["data"]["isFarFuture"] = is_far_future
    return res
