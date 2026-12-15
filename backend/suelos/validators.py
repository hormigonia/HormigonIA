"""
Utilidades de validación, parseo seguro y conversión explícita de unidades
para el motor geotécnico en Python (unidades base internas: g, cm³, mm, %).
"""

from __future__ import annotations

import math
from typing import Any, Optional

GAMMA_WATER_G_CM3: float = 1.0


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


def round_safe(value: Any, decimals: int = 4) -> Optional[float]:
    """Redondea de forma segura evitando -0.0, NaN e Infinity."""
    if not isinstance(value, (int, float)) or isinstance(value, bool):
        return None
    fval = float(value)
    if not math.isfinite(fval):
        return None
    factor = 10 ** decimals
    # Mitiga artefactos binarios de punto flotante tipo 1.53499999999
    rounded = math.floor(fval * factor + 0.5 + 1e-12) / factor if fval >= 0 else -math.floor(-fval * factor + 0.5 + 1e-12) / factor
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


def g_cm3_to_kg_m3(g_cm3: Any) -> Optional[float]:
    v = to_finite_float(g_cm3, None)
    return None if v is None else round_safe(v * 1000.0, 2)


def g_cm3_to_kn_m3(g_cm3: Any) -> Optional[float]:
    v = to_finite_float(g_cm3, None)
    return None if v is None else round_safe(v * 9.81, 3)


def mpa_to_kg_cm2(mpa: Any) -> Optional[float]:
    v = to_finite_float(mpa, None)
    return None if v is None else round_safe(v * 10.0, 3)


def mpa_to_kn_m2(mpa: Any) -> Optional[float]:
    v = to_finite_float(mpa, None)
    return None if v is None else round_safe(v * 1000.0, 1)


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
