"""
Utilidades de validación, parseo seguro y guardas físicas explícitas
para el motor de Laboratorio de Áridos (unidades base: g, kg, cm³, L, ml, mm, %).
"""

from __future__ import annotations

import math
from typing import Any, Optional


def to_finite_float(value: Any, fallback: Optional[float] = None) -> Optional[float]:
    """Convierte un valor numérico o string (admite coma decimal) a float finito."""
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


def is_positive_finite(value: Any) -> bool:
    num = to_finite_float(value, None)
    return num is not None and num > 0.0


def is_non_negative_finite(value: Any) -> bool:
    num = to_finite_float(value, None)
    return num is not None and num >= 0.0


def require_non_negative(value: Any, label: str, errors: list[str]) -> Optional[float]:
    """Convierte a float y registra error explícito si es inválido o negativo."""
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
    """Convierte a float y registra error explícito si es <= 0 o inválido."""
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
