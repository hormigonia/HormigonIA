"""
Análisis granulométrico completo de áridos (Módulo Granulometría):
- Series ASTM/IRAM/ACI y UNE/ISO para árido fino y grueso
- Cálculo de Muestra Total, % Retenido Parcial/Acumulado, % Pasante Acumulado
- Módulo de Finura (MF), Módulo Granulométrico (MG), fracción d/D
- Detección de tipo de curva (continua, discontinua, unimodular)
- Verificación contra huso de arena y techos de finos (6%, 10%, 16% en 0.063/0.075 mm)
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import make_result, round_safe, to_finite_float

TAMICES_SERIES = {
    "ASTM": {
        "arena": [9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075, 0.0],
        "grueso": [75.0, 50.0, 37.5, 25.0, 19.0, 12.5, 9.5, 4.75, 2.36, 1.18, 0.0],
        "mf": [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15],
        "mg": [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15, 0.075],
        "tamiz_finos": 0.075,
    },
    "UNE": {
        "arena": [4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063, 0.0],
        "grueso": [63.0, 40.0, 31.5, 22.4, 16.0, 12.5, 8.0, 5.6, 4.0, 2.0, 0.0],
        "mf": [63.0, 31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125],
        "mg": [63.0, 31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125, 0.063],
        "tamiz_finos": 0.063,
    },
}

# Huso granulométrico referencial de arena 0/4 mm (en % que pasa)
HUSO_ARENA_0_4 = [
    {"aberturaMm": 4.0, "minPct": 85.0, "maxPct": 100.0},
    {"aberturaMm": 2.0, "minPct": 65.0, "maxPct": 95.0},
    {"aberturaMm": 1.0, "minPct": 45.0, "maxPct": 80.0},
    {"aberturaMm": 0.5, "minPct": 25.0, "maxPct": 60.0},
    {"aberturaMm": 0.25, "minPct": 10.0, "maxPct": 35.0},
    {"aberturaMm": 0.125, "minPct": 2.0, "maxPct": 15.0},
    {"aberturaMm": 0.063, "minPct": 0.0, "maxPct": 16.0},
]


def _normalize_standard_family(standard: Optional[str]) -> tuple[str, str]:
    std_upper = str(standard or "ASTM").strip().upper()
    if std_upper not in {"ASTM", "IRAM", "ACI", "UNE", "ISO"}:
        std_upper = "ASTM"
    family = "UNE" if std_upper in {"UNE", "ISO"} else "ASTM"
    return std_upper, family


def _extract_sieve_entries(payload: dict[str, Any], errors: list[str]) -> list[tuple[float, float, Optional[str]]]:
    tamices_list = payload.get("tamices")
    tamices_map = payload.get("tamicesMap")

    entries: list[tuple[float, float, Optional[str]]] = []
    if isinstance(tamices_list, list):
        for idx, item in enumerate(tamices_list):
            if not isinstance(item, dict):
                errors.append(f"Tamiz #{idx + 1}: formato inválido.")
                continue
            ab = to_finite_float(item.get("aberturaMm"), None)
            ret = to_finite_float(item.get("retenidoG"), 0.0)
            if ab is None or ab < 0.0:
                errors.append(f"Tamiz #{idx + 1}: aberturaMm debe ser >= 0.")
                continue
            if ret is None or ret < 0.0:
                errors.append(f"Tamiz #{idx + 1} ({ab} mm): el peso retenido no puede ser negativo ({ret}).")
                continue
            lbl = str(item.get("tamiz")).strip() if item.get("tamiz") else None
            entries.append((ab, ret, lbl))
    elif isinstance(tamices_map, dict):
        for k, raw_val in tamices_map.items():
            ab = to_finite_float(k, None)
            ret = to_finite_float(raw_val, 0.0)
            if ab is None or ab < 0.0:
                errors.append(f"Tamiz '{k}': abertura inválida.")
                continue
            if ret is None or ret < 0.0:
                errors.append(f"Tamiz {ab} mm: el peso retenido no puede ser negativo ({ret}).")
                continue
            entries.append((ab, ret, None))

    return entries


def _interpolate_passing(tabla_desc: list[dict[str, Any]], target_mm: float) -> Optional[float]:
    if not tabla_desc:
        return None
    pts = [row for row in tabla_desc if row["aberturaMm"] > 0]
    if not pts:
        return None
    for row in pts:
        if abs(row["aberturaMm"] - target_mm) <= max(0.005, target_mm * 0.06):
            return float(row["pasanteAcumuladoPct"])
    # Interpolación lineal en abertura (o log) entre puntos adyacentes
    for i in range(len(pts) - 1):
        hi = pts[i]
        lo = pts[i + 1]
        if lo["aberturaMm"] <= target_mm <= hi["aberturaMm"]:
            span = hi["aberturaMm"] - lo["aberturaMm"]
            if span <= 0:
                return float(lo["pasanteAcumuladoPct"])
            t = (target_mm - lo["aberturaMm"]) / span
            return float(lo["pasanteAcumuladoPct"] + t * (hi["pasanteAcumuladoPct"] - lo["pasanteAcumuladoPct"]))
    if target_mm > pts[0]["aberturaMm"]:
        return 100.0
    if target_mm < pts[-1]["aberturaMm"]:
        return float(pts[-1]["pasanteAcumuladoPct"])
    return None


def analizar_granulometria(payload: dict[str, Any]) -> dict[str, Any]:
    """Calcula la curva granulométrica, MF, MG, d/D, tipo de curva y huso de arena."""
    data = payload or {}
    errors: list[str] = []
    warnings: list[str] = []

    norma_raw, family = _normalize_standard_family(data.get("norma"))
    tipo_arido = str(data.get("tipoArido") or "arena").strip().lower()
    is_arena = tipo_arido == "arena"

    entries = _extract_sieve_entries(data, errors)
    if errors:
        return make_result(False, None, errors, warnings)

    series_cfg = TAMICES_SERIES[family]
    base_sizes = series_cfg["arena"] if is_arena else series_cfg["grueso"]

    # Combinar tamices base con aberturas ingresadas por el usuario
    by_size: dict[float, dict[str, Any]] = {sz: {"retenidoG": 0.0, "label": None} for sz in base_sizes}
    for ab, ret, lbl in entries:
        matched_key = None
        for k in by_size:
            if abs(k - ab) < 0.01:
                matched_key = k
                break
        if matched_key is None:
            by_size[ab] = {"retenidoG": ret, "label": lbl}
        else:
            by_size[matched_key]["retenidoG"] = ret
            if lbl:
                by_size[matched_key]["label"] = lbl

    ordered_sizes = sorted(by_size.keys(), reverse=True)
    muestra_total = sum(by_size[sz]["retenidoG"] for sz in ordered_sizes)

    if muestra_total <= 0.0:
        return make_result(
            True,
            {
                "norma": norma_raw,
                "familiaNorma": family,
                "tipoArido": tipo_arido,
                "ensayado": False,
                "muestraTotalG": 0.0,
                "mf": None,
                "mg": None,
                "clasificacionArenaMF": "Sin ensayar",
                "dMinMm": None,
                "dMaxMm": None,
                "fraccion": None,
                "tipoCurva": "sin_datos",
                "pasanteFinosPct": None,
                "tabla": [],
                "husoArena": None,
            },
            [],
            warnings,
        )

    tabla: list[dict[str, Any]] = []
    cum_ret = 0.0
    mf_sieves = series_cfg["mf"]
    mg_sieves = series_cfg["mg"]
    mf_sum = 0.0
    mg_sum = 0.0

    for sz in ordered_sizes:
        ret_g = by_size[sz]["retenidoG"]
        part_pct = (ret_g / muestra_total) * 100.0
        if sz > 0.0:
            cum_ret = min(100.0, cum_ret + part_pct)
            passing_pct = max(0.0, 100.0 - cum_ret)
            if any(abs(sz - ref) < 0.01 for ref in mf_sieves):
                mf_sum += cum_ret
            if any(abs(sz - ref) < 0.01 for ref in mg_sieves):
                mg_sum += cum_ret
        else:
            cum_ret = 100.0
            passing_pct = 0.0

        tabla.append(
            {
                "aberturaMm": round_safe(sz, 3),
                "tamiz": by_size[sz]["label"] or ("Fondo" if sz == 0 else f"{round_safe(sz, 3)} mm"),
                "retenidoG": round_safe(ret_g, 2),
                "retenidoParcialPct": round_safe(part_pct, 2),
                "retenidoAcumuladoPct": round_safe(cum_ret, 2),
                "pasanteAcumuladoPct": round_safe(passing_pct, 2),
            }
        )

    mf = mf_sum / 100.0
    mg = mg_sum / 100.0

    clasif_mf = f"Árido Grueso (MF: {round_safe(mf, 2)})"
    if is_arena:
        if mf < 2.30:
            clasif_mf = "Arena Fina"
        elif mf <= 3.10:
            clasif_mf = "Arena Media"
        else:
            clasif_mf = "Arena Gruesa"

    # Fracción granular d/D: D = menor tamiz con retenido acumulado < 15%, d = menor abertura con retenido acumulado >= 85%
    positive_rows = [r for r in tabla if r["aberturaMm"] > 0]
    d_max_mm: Optional[float] = None
    for row in reversed(positive_rows):
        if row["retenidoAcumuladoPct"] < 15.0:
            d_max_mm = float(row["aberturaMm"])
            break
    if d_max_mm is None and positive_rows:
        d_max_mm = float(positive_rows[0]["aberturaMm"])

    d_min_mm: Optional[float] = 0.0
    for row in positive_rows:
        if row["retenidoAcumuladoPct"] >= 85.0:
            d_min_mm = float(row["aberturaMm"])
            break

    fraccion = f"{d_min_mm:g}/{d_max_mm:g}" if d_max_mm is not None and d_min_mm is not None else None

    # Tipo de curva (continua / discontinua / unimodular)
    part_vals = [float(r["retenidoParcialPct"]) for r in positive_rows]
    sorted_parts = sorted(part_vals, reverse=True)
    tipo_curva = "continua"
    if sorted_parts and (
        sorted_parts[0] >= 70.0
        or (len(sorted_parts) >= 2 and (sorted_parts[0] + sorted_parts[1]) >= 85.0 and sum(sorted_parts[2:]) < 5.0)
    ):
        tipo_curva = "unimodular"
    else:
        for i in range(1, len(part_vals) - 1):
            if part_vals[i] < 2.0 and max(part_vals[:i]) >= 5.0 and max(part_vals[i + 1 :]) >= 5.0:
                tipo_curva = "discontinua"
                break

    if tipo_curva == "unimodular":
        warnings.append("Curva granulométrica unimodular (tamaño casi único): mayor demanda de pasta por alta oquedad.")
    elif tipo_curva == "discontinua":
        warnings.append("Curva granulométrica discontinua (falta de tamaños intermedios): vigilar riesgo de segregación.")

    # Pasante de finos (< 0.063 o < 0.075 mm según norma)
    tamiz_finos = series_cfg["tamiz_finos"]
    pasante_finos_pct = _interpolate_passing(tabla, tamiz_finos)

    # Verificación contra huso granulométrico de arena y techos 6% / 10% / 16%
    huso_arena = None
    if is_arena:
        checks = []
        fuera_huso = 0
        for band in HUSO_ARENA_0_4:
            ab = band["aberturaMm"]
            passing = _interpolate_passing(tabla, ab)
            en_banda = None
            if passing is not None:
                en_banda = band["minPct"] <= passing <= band["maxPct"]
                if not en_banda:
                    fuera_huso += 1
            checks.append(
                {
                    "aberturaMm": ab,
                    "minPct": band["minPct"],
                    "maxPct": band["maxPct"],
                    "pasantePct": round_safe(passing, 2),
                    "dentro": en_banda,
                }
            )

        finos_ref = pasante_finos_pct if pasante_finos_pct is not None else 0.0
        techos_finos = {
            "rodadoMax6Pct": finos_ref <= 6.0,
            "machaqueoNoCalizoMax10Pct": finos_ref <= 10.0,
            "machaqueoCalizoMax16Pct": finos_ref <= 16.0,
        }
        if fuera_huso > 0:
            warnings.append(f"La arena presenta {fuera_huso} tamiz(es) fuera del huso referencial 0/4 mm.")
        huso_arena = {
            "cumpleGeneral": fuera_huso == 0,
            "fueraDeBandaCount": fuera_huso,
            "techosFinos": techos_finos,
            "bandas": checks,
        }

    return make_result(
        True,
        {
            "norma": norma_raw,
            "familiaNorma": family,
            "tipoArido": tipo_arido,
            "ensayado": True,
            "muestraTotalG": round_safe(muestra_total, 2),
            "mf": round_safe(mf, 2),
            "mg": round_safe(mg, 2),
            "clasificacionArenaMF": clasif_mf,
            "dMinMm": round_safe(d_min_mm, 3),
            "dMaxMm": round_safe(d_max_mm, 3),
            "fraccion": fraccion,
            "tipoCurva": tipo_curva,
            "pasanteFinosPct": round_safe(pasante_finos_pct, 2),
            "tamizFinosMm": tamiz_finos,
            "tabla": tabla,
            "husoArena": huso_arena,
        },
        [],
        warnings,
    )
