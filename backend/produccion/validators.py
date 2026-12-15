"""
Utilidades de validación, parseo seguro, fórmula de Menzel protegida y guardas numéricas
para el módulo de Producción y Curado.
"""

from __future__ import annotations

import math
from typing import Any, Optional


def to_finite_float(value: Any, fallback: Optional[float] = None) -> Optional[float]:
    """Convierte un número o texto (admite coma decimal) a float finito."""
    if value is None or isinstance(value, bool):
        return fallback
    if isinstance(value, (int, float)):
        fval = float(value)
        return fval if math.isfinite(fval) else fallback
    if isinstance(value, str):
        cleaned = value.strip().replace(",", ".")
        if cleaned == "":
            return fallback
        try:
            fval = float(cleaned)
            return fval if math.isfinite(fval) else fallback
        except ValueError:
            return fallback
    return fallback


def require_non_negative(value: Any, label: str, errors: list[str]) -> Optional[float]:
    """Valida que el valor sea finito y >= 0."""
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return None
    num = to_finite_float(value, None)
    if num is None:
        errors.append(f"{label} debe ser un número finito válido.")
        return None
    if num < 0.0:
        errors.append(f"{label} no puede ser negativo ({num}).")
        return None
    return num


def require_positive(value: Any, label: str, errors: list[str]) -> Optional[float]:
    """Valida que el valor sea finito y > 0."""
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return None
    num = to_finite_float(value, None)
    if num is None:
        errors.append(f"{label} debe ser un número finito válido.")
        return None
    if num <= 0.0:
        errors.append(f"{label} debe ser mayor que cero ({num}).")
        return None
    return num


def require_in_range(
    value: Any,
    label: str,
    low: float,
    high: float,
    errors: list[str],
    *,
    inclusive: bool = True,
) -> Optional[float]:
    """Valida que el valor esté dentro de un rango físico."""
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return None
    num = to_finite_float(value, None)
    if num is None:
        errors.append(f"{label} debe ser un número finito válido.")
        return None
    if inclusive:
        if num < low or num > high:
            errors.append(f"{label} debe estar entre {low} y {high} ({num}).")
            return None
    else:
        if num <= low or num >= high:
            errors.append(f"{label} debe estar estrictamente entre {low} y {high} ({num}).")
            return None
    return num


def round_safe(value: Any, decimals: int = 4) -> Optional[float]:
    """Redondea de forma segura evitando -0.0, NaN e Infinity."""
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return None
    fval = float(value)
    if not math.isfinite(fval):
        return None
    factor = 10 ** decimals
    rounded = (
        math.floor(fval * factor + 0.5 + 1e-12) / factor
        if fval >= 0
        else -math.floor(-fval * factor + 0.5 + 1e-12) / factor
    )
    if rounded == 0.0:
        return 0.0
    return float(round(rounded, decimals))


def make_result(
    ok: bool,
    data: Any,
    errors: Optional[list[str]] = None,
    warnings: Optional[list[str]] = None,
) -> dict[str, Any]:
    return {
        "ok": bool(ok),
        "data": data,
        "errors": [str(e) for e in (errors or []) if e],
        "warnings": [str(w) for w in (warnings or []) if w],
    }


def find_invalid_outputs(value: Any, path: str = "root") -> list[str]:
    """Detecta recursivamente cualquier float NaN o +/-Infinity."""
    invalid: list[str] = []
    if isinstance(value, float):
        if not math.isfinite(value):
            invalid.append(f"{path}: {value}")
        return invalid
    if isinstance(value, list):
        for idx, item in enumerate(value):
            invalid.extend(find_invalid_outputs(item, f"{path}[{idx}]"))
        return invalid
    if isinstance(value, dict):
        for k, v in value.items():
            invalid.extend(find_invalid_outputs(v, f"{path}.{k}"))
    return invalid


def menzel_evaporation_rate(
    temp_concrete_c: float,
    temp_ambient_c: float,
    rh_pct: float,
    wind_kmh: float,
) -> float:
    """
    Tasa de evaporación de Menzel (kg/m²/h):
    E = 5 * ((Tc + 18)^2.5 - (HR/100) * (Ta + 18)^2.5) * (V + 4) * 1e-6
    Protegida ante temperaturas bajo -18 °C para evitar potencias fraccionarias complejas / NaN.
    """
    rh_c = max(0.0, min(100.0, float(rh_pct)))
    wind_c = max(0.0, float(wind_kmh))
    term_c = max(0.0, float(temp_concrete_c) + 18.0) ** 2.5
    term_a = (rh_c / 100.0) * (max(0.0, float(temp_ambient_c) + 18.0) ** 2.5)
    evap = 5.0 * (term_c - term_a) * (wind_c + 4.0) * 1e-6
    if not math.isfinite(evap):
        return 0.0
    return max(0.0, evap)
