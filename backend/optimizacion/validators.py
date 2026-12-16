"""Validadores numéricos estrictos y helpers de contrato uniforme para Optimización y Carbono."""

from __future__ import annotations

import math
from typing import Any, Optional


def is_valid_number(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(float(val))


def round_safe(val: Any, digits: int = 2) -> Optional[float]:
    if not is_valid_number(val):
        return None
    return round(float(val), digits)


def find_invalid_outputs(obj: Any, path: str = "root") -> list[str]:
    issues: list[str] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            issues.extend(find_invalid_outputs(v, f"{path}.{k}"))
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            issues.extend(find_invalid_outputs(v, f"{path}[{i}]"))
    elif isinstance(obj, float) and not math.isfinite(obj):
        issues.append(f"{path}={obj}")
    return issues


def make_result(
    ok: bool,
    data: Any = None,
    errors: Optional[list[str]] = None,
    warnings: Optional[list[str]] = None,
) -> dict[str, Any]:
    return {
        "ok": bool(ok),
        "data": data,
        "errors": list(errors or []),
        "warnings": list(warnings or []),
    }
