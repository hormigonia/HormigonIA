"""
Motor puro de cálculo de dosificación de hormigón (CIRSOC 201 y CódE-21 / UNE).
Corrige las brechas de backend/dosificador.py:
- Serie dinámica de MF según familia normativa (ASTM/IRAM vs UNE/ISO)
- Unidad explícita de volumen de pastón (batch_volume_unit: 'L' | 'm3')
- theoreticalDensity siempre normalizada a 1 m³ (kg/m³)
- Soporte completo de grava2 en Larrard (4 áridos) y coef_gravilla en ACI (2 áridos)
- Defaults coherentes para grava2 y guardas anti-división por cero
- Compensación de merma en fresco 1025 dm³/m³ (CódE-21) y alertas normativas centralizadas
"""

from __future__ import annotations

import math
import re
from typing import Any, Optional

from .normativa import (
    CEMENT_K_CIRSOC,
    CIRSOC_LIMITS,
    CODE_21_LIMITS,
    calcular_resistencia_abrams,
    evaluar_exigencias_normativas,
)
from .validators import make_result, round_safe, to_finite_float

FM_SIEVES_ASTM: list[float] = [75.0, 37.5, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15]
FM_SIEVES_UNE: list[float] = [63.0, 31.5, 16.0, 8.0, 4.0, 2.0, 1.0, 0.5, 0.25, 0.125]

ABACO1_GRID = {
    "mfValues": [3.0, 4.0, 5.0, 6.0, 6.5],
    "slumpValues": [2, 5, 10, 15, 20],
    "data": [
        [204, 218, 234, 244, 250],  # MF 3.0
        [174, 187, 202, 212, 220],  # MF 4.0
        [151, 164, 178, 188, 195],  # MF 5.0
        [134, 145, 156, 165, 172],  # MF 6.0
        [127, 138, 148, 157, 163],  # MF 6.5
    ],
}


def resolve_sieve_family(
    sieve_sizes: list[float],
    sieve_standard: Optional[str] = None,
    norma: str = "CIRSOC_201",
) -> str:
    """Determina la familia de tamices ('UNE' o 'ASTM') sin colapsar MF a cero."""
    if sieve_standard:
        std_up = str(sieve_standard).strip().upper()
        if std_up in {"UNE", "ISO"}:
            return "UNE"
        if std_up in {"ASTM", "IRAM", "ACI"}:
            return "ASTM"

    une_hits = sum(
        1 for sz in sieve_sizes if any(abs(sz - ref) < 0.01 for ref in FM_SIEVES_UNE)
    )
    astm_hits = sum(
        1 for sz in sieve_sizes if any(abs(sz - ref) < 0.01 for ref in FM_SIEVES_ASTM)
    )
    if une_hits > astm_hits:
        return "UNE"
    if astm_hits > une_hits:
        return "ASTM"
    return "UNE" if norma == "CODE_21_UNE" else "ASTM"


def loosening_effect(z: float) -> float:
    zc = max(0.0, min(1.0, z))
    return 0.7 * (1.0 - zc) + 0.3 * ((1.0 - zc) ** 12)


def wall_effect(z: float) -> float:
    zc = max(0.0, min(1.0, z))
    return (1.0 - zc) ** 1.3


def get_representative_diameters(sieve_sizes: list[float]) -> list[float]:
    if not sieve_sizes:
        return [0.1]
    top = sieve_sizes[0]
    upper_limit = 100.0 if top >= 63.0 else (75.0 if top >= 40.0 else 50.0)
    sizes = [upper_limit, *sieve_sizes, 0.0]
    diams: list[float] = []
    for i in range(len(sieve_sizes) + 1):
        d_hi = max(0.01, float(sizes[i]))
        d_lo = float(sizes[i + 1])
        if d_lo <= 0.0:
            diams.append(max(0.005, math.sqrt(d_hi * 0.01)))
        else:
            diams.append(max(0.005, math.sqrt(d_hi * d_lo)))
    return diams


def calculate_curve_fm(
    sieve_sizes: list[float],
    passing: list[float],
    family: str = "ASTM",
) -> float:
    fm_sieves = FM_SIEVES_UNE if family == "UNE" else FM_SIEVES_ASTM
    sum_fm = 0.0
    for size, pass_val in zip(sieve_sizes, passing):
        if any(abs(size - ref) < 0.01 for ref in fm_sieves):
            sum_fm += 100.0 - float(pass_val)
    return sum_fm / 100.0


def interpolate_water_demand(mf: float, slump: float) -> float:
    mfs = ABACO1_GRID["mfValues"]
    slumps = ABACO1_GRID["slumpValues"]
    data = ABACO1_GRID["data"]

    clean_mf = max(mfs[0], min(mfs[-1], mf))
    clean_slump = max(slumps[0], min(slumps[-1], slump))

    mf_idx = 0
    for i in range(len(mfs) - 1):
        if mfs[i] <= clean_mf <= mfs[i + 1]:
            mf_idx = i
            break

    slump_idx = 0
    for i in range(len(slumps) - 1):
        if slumps[i] <= clean_slump <= slumps[i + 1]:
            slump_idx = i
            break

    q11 = data[mf_idx][slump_idx]
    q21 = data[mf_idx + 1][slump_idx]
    q12 = data[mf_idx][slump_idx + 1]
    q22 = data[mf_idx + 1][slump_idx + 1]

    x1, x2 = mfs[mf_idx], mfs[mf_idx + 1]
    y1, y2 = slumps[slump_idx], slumps[slump_idx + 1]

    r1 = ((x2 - clean_mf) / (x2 - x1)) * q11 + ((clean_mf - x1) / (x2 - x1)) * q21
    r2 = ((x2 - clean_mf) / (x2 - x1)) * q12 + ((clean_mf - x1) / (x2 - x1)) * q22
    return ((y2 - clean_slump) / (y2 - y1)) * r1 + ((clean_slump - y1) / (y2 - y1)) * r2


def predict_slump_from_water(
    mf: float,
    water_m3: float,
    water_reduction: float,
    is_crushed: bool = True,
) -> float:
    w_equiv = water_m3 / max(0.50, water_reduction)
    if is_crushed:
        w_equiv /= 1.07

    mfs = ABACO1_GRID["mfValues"]
    slumps = ABACO1_GRID["slumpValues"]
    data = ABACO1_GRID["data"]
    clean_mf = max(mfs[0], min(mfs[-1], mf))

    mf_idx = 0
    for i in range(len(mfs) - 1):
        if mfs[i] <= clean_mf <= mfs[i + 1]:
            mf_idx = i
            break

    x1, x2 = mfs[mf_idx], mfs[mf_idx + 1]
    t = (clean_mf - x1) / (x2 - x1)

    water_for_slumps = [
        (1.0 - t) * data[mf_idx][j] + t * data[mf_idx + 1][j]
        for j in range(len(slumps))
    ]

    if w_equiv <= water_for_slumps[0]:
        ratio = max(0.1, w_equiv / max(1.0, water_for_slumps[0]))
        base_slump = 2.0 * ratio
    elif w_equiv >= water_for_slumps[-1]:
        diff = w_equiv - water_for_slumps[-1]
        base_slump = 20.0 + min(5.0, diff / 5.0)
    else:
        base_slump = 8.0
        for j in range(len(water_for_slumps) - 1):
            w1, w2 = water_for_slumps[j], water_for_slumps[j + 1]
            if w1 <= w_equiv <= w2 and w2 > w1:
                y1, y2 = slumps[j], slumps[j + 1]
                base_slump = y1 + ((w_equiv - w1) / (w2 - w1)) * (y2 - y1)
                break

    slump_boost = 0.0
    if water_reduction < 1.0:
        slump_boost = ((1.0 - water_reduction) * 100.0) * 0.80
    return min(24.0, max(0.0, base_slump + slump_boost))


def slump_pred_from_class(concrete_class: str) -> float:
    class_slumps = {
        "H8": 6.0,
        "H15": 8.0,
        "H20": 9.0,
        "H21": 9.5,
        "H25": 10.0,
        "HA-25": 10.0,
        "H30": 11.0,
        "HA-30": 11.0,
        "H35": 12.0,
        "HA-35": 12.0,
        "H40": 12.0,
        "HA-40": 12.0,
    }
    return class_slumps.get(str(concrete_class or "").upper(), 10.0)


def get_aci_coarse_aggregate_volume(max_sieve: float, sand_fm: float) -> float:
    fms = [2.4, 2.6, 2.8, 3.0]
    sizes = [9.5, 12.5, 19.0, 25.0, 37.5]
    table = [
        [0.50, 0.48, 0.46, 0.44],
        [0.59, 0.57, 0.55, 0.53],
        [0.66, 0.64, 0.62, 0.60],
        [0.71, 0.69, 0.67, 0.65],
        [0.75, 0.73, 0.71, 0.69],
    ]
    fm = max(2.4, min(3.0, sand_fm))
    size_idx = len(sizes) - 1
    for i, s in enumerate(sizes):
        if max_sieve <= s:
            size_idx = i
            break
    fm_idx = 0
    for i in range(len(fms) - 1):
        if fms[i] <= fm <= fms[i + 1]:
            fm_idx = i
            break
    v1, v2 = table[size_idx][fm_idx], table[size_idx][fm_idx + 1]
    f1, f2 = fms[fm_idx], fms[fm_idx + 1]
    return v1 + (v2 - v1) * (fm - f1) / (f2 - f1)


def _to_fractions(passing: list[float]) -> list[float]:
    fractions: list[float] = []
    prev = 100.0
    for val in passing:
        fractions.append((prev - float(val)) / 100.0)
        prev = float(val)
    fractions.append(prev / 100.0)
    return fractions


def calculate_larrard_packing_curve(
    sieve_sizes: list[float],
    sand_sieves: list[float],
    stone_sieves: list[float],
) -> list[dict[str, float]]:
    diams = get_representative_diameters(sieve_sizes)
    default_alpha = 0.58
    sand_fractions = _to_fractions(sand_sieves)
    stone_fractions = _to_fractions(stone_sieves)
    n_classes = min(len(sand_fractions), len(stone_fractions), len(diams))

    packing_points: list[dict[str, float]] = []
    for s in range(0, 101, 2):
        sand_frac = s / 100.0
        stone_frac = 1.0 - sand_frac
        y = [
            sand_frac * sand_fractions[i] + stone_frac * stone_fractions[i]
            for i in range(n_classes)
        ]
        c_i: list[float] = []
        for i in range(n_classes):
            loosening_sum = sum(
                y[j] * loosening_effect(diams[i] / diams[j]) for j in range(i)
            )
            wall_sum = sum(
                y[j] * wall_effect(diams[j] / diams[i]) for j in range(i + 1, n_classes)
            )
            denominator = 1.0 - loosening_sum - (1.0 - default_alpha) * wall_sum
            c_i.append(default_alpha / max(0.01, denominator))
        packing_points.append({"x": float(s), "y": float(min(c_i))})
    return packing_points


def calculate_larrard_packing_density(
    sieve_sizes: list[float],
    combined_sieve_passing: list[float],
) -> float:
    diams = get_representative_diameters(sieve_sizes)
    default_alpha = 0.58
    fractions = _to_fractions(combined_sieve_passing)
    n_classes = min(len(fractions), len(diams))
    c_i: list[float] = []
    for i in range(n_classes):
        loosening_sum = sum(
            fractions[j] * loosening_effect(diams[i] / diams[j]) for j in range(i)
        )
        wall_sum = sum(
            fractions[j] * wall_effect(diams[j] / diams[i])
            for j in range(i + 1, n_classes)
        )
        denominator = 1.0 - loosening_sum - (1.0 - default_alpha) * wall_sum
        c_i.append(default_alpha / max(0.01, denominator))
    return float(min(c_i)) if c_i else 0.58


def get_ideal_curve(
    method: str,
    sieve_sizes: list[float],
    d_target: float,
    a_param: float,
) -> list[float]:
    d_safe = max(0.01, float(d_target))
    curve: list[float] = []
    for size in sieve_sizes:
        sz = max(0.0, float(size))
        if sz >= d_safe:
            p = 100.0
        elif method == "fuller":
            p = 100.0 * math.sqrt(sz / d_safe)
        elif method == "delapena":
            p = a_param + (100.0 - a_param) * ((sz / d_safe) ** 0.40)
        else:
            p = a_param + (100.0 - a_param) * math.sqrt(sz / d_safe)
        curve.append(min(100.0, max(0.0, p)))
    return curve


def compute_additive_water_reduction(additives: list[dict[str, Any]]) -> float:
    water_reduction = 1.0
    for add in additives:
        dosage = float(add.get("dosage", 0.0) or 0.0)
        if dosage <= 0.0:
            continue
        if add.get("waterReductionPct") is not None:
            red_pct = max(0.0, float(add.get("waterReductionPct", 0.0)))
            water_reduction *= 1.0 - (red_pct / 100.0)
        elif add.get("type") == "plasticizer":
            min_d = float(add.get("minDosage", 0.5))
            max_d = float(add.get("maxDosage", 1.2))
            clamped_d = max(min_d, min(max_d, dosage))
            span = max(0.01, max_d - min_d)
            red_pct = 8.0 + (clamped_d - min_d) * (12.0 / span)
            water_reduction *= 1.0 - (red_pct / 100.0)
    return max(0.60, min(1.0, water_reduction))


def compute_additive_weight(
    add: dict[str, Any],
    cement_weight: float,
    water_weight: float,
) -> float:
    dosage = float(add.get("dosage", 0.0) or 0.0)
    if dosage <= 0.0:
        return 0.0
    basis = add.get("dosageBasis", "cement")
    base_mass = water_weight if basis == "water" else cement_weight
    return base_mass * (dosage / 100.0)


def _extract_target_fck(concrete_class: str, explicit_fck: Optional[float]) -> Optional[float]:
    if explicit_fck is not None:
        return float(explicit_fck)
    m = re.search(r"(\d+(?:[.,]\d+)?)", str(concrete_class or ""))
    if m:
        val = to_finite_float(m.group(1), None)
        if val is not None and val > 0:
            return val
    return None


def _combine_coarse_curves(
    num_aggregates: int,
    sieve_sizes: list[float],
    gravilla_sieves: list[float],
    grava_sieves: list[float],
    grava2_sieves: list[float],
    gravilla_ratio: float,
    grava_ratio: float,
    grava2_ratio: float,
) -> tuple[list[float], float, float, float]:
    if num_aggregates == 2:
        return list(gravilla_sieves), 1.0, 0.0, 0.0
    if num_aggregates == 3:
        tot = gravilla_ratio + grava_ratio
        wg = (gravilla_ratio / tot) if tot > 0 else 0.5
        wG = (grava_ratio / tot) if tot > 0 else 0.5
        comb = [wg * gravilla_sieves[i] + wG * grava_sieves[i] for i in range(len(sieve_sizes))]
        return comb, wg, wG, 0.0
    tot = gravilla_ratio + grava_ratio + grava2_ratio
    if tot > 0:
        wg, wG, wG2 = gravilla_ratio / tot, grava_ratio / tot, grava2_ratio / tot
    else:
        wg, wG, wG2 = 1.0 / 3.0, 1.0 / 3.0, 1.0 / 3.0
    comb = [
        wg * gravilla_sieves[i] + wG * grava_sieves[i] + wG2 * grava2_sieves[i]
        for i in range(len(sieve_sizes))
    ]
    return comb, wg, wG, wG2


def dosificar_hormigon(params: dict[str, Any]) -> dict[str, Any]:
    """
    Motor unificado y puro de dosificación de hormigón.
    Soporta CIRSOC_201 y CODE_21_UNE, 2/3/4 áridos, ASTM/IRAM y UNE/ISO.
    """
    p = params or {}
    errors: list[str] = []
    warnings: list[str] = []

    norma = str(p.get("norma") or "CIRSOC_201").strip().upper()
    if norma not in {"CIRSOC_201", "CODE_21_UNE"}:
        return make_result(False, None, [f"Perfil normativo '{norma}' no soportado."])

    # 1. Validación estricta de listas de tamices
    sieve_sizes_raw = p.get("sieveSizes")
    if not isinstance(sieve_sizes_raw, list) or len(sieve_sizes_raw) == 0:
        return make_result(False, None, ["sieveSizes debe contener al menos un tamiz (> 0 mm)."])
    sieve_sizes: list[float] = []
    for idx, sz in enumerate(sieve_sizes_raw):
        fval = to_finite_float(sz, None)
        if fval is None or fval <= 0.0:
            errors.append(f"sieveSizes[{idx}] debe ser un número finito mayor que cero.")
        else:
            sieve_sizes.append(fval)

    n_sieves = len(sieve_sizes_raw)
    num_aggregates = int(p.get("numAggregates") or 3)
    if num_aggregates not in {2, 3, 4}:
        errors.append("numAggregates debe ser 2, 3 o 4.")

    def _validate_passing(key: str, required: bool = True) -> list[float]:
        arr = p.get(key)
        if arr is None:
            if required:
                errors.append(f"{key} es obligatorio.")
                return []
            return [0.0] * n_sieves
        if not isinstance(arr, list) or len(arr) != n_sieves:
            errors.append(f"{key} debe tener exactamente {n_sieves} valores.")
            return []
        out: list[float] = []
        for idx, v in enumerate(arr):
            fv = to_finite_float(v, None)
            if fv is None or fv < 0.0 or fv > 100.0:
                errors.append(f"{key}[{idx}] debe estar entre 0 y 100%.")
            else:
                out.append(fv)
        return out

    sand_sieves = _validate_passing("sandPassing", required=True)
    gravilla_sieves = _validate_passing("gravillaPassing", required=True)
    grava_sieves = _validate_passing("gravaPassing", required=(num_aggregates >= 3))
    grava2_sieves = _validate_passing("grava2Passing", required=(num_aggregates == 4))

    # 2. Volumen de pastón con unidad explícita (sin heurística ambigua sobre 12 m³)
    batch_vol_raw = to_finite_float(p.get("batchVolume"), None)
    batch_unit_raw = p.get("batch_volume_unit") or p.get("batchVolumeUnit")
    batch_unit = str(batch_unit_raw).strip() if batch_unit_raw is not None else "m3"
    if batch_unit not in {"L", "m3"}:
        errors.append("batch_volume_unit debe ser 'L' o 'm3'.")
    if batch_vol_raw is None or batch_vol_raw <= 0.0:
        errors.append("batchVolume debe ser mayor que cero.")
        vol_m3 = 0.0
    else:
        vol_m3 = (batch_vol_raw / 1000.0) if batch_unit == "L" else batch_vol_raw

    # 3. Guardas anti-división por cero y dominio físico
    target_wc = to_finite_float(p.get("targetWC"), None)
    if target_wc is None or target_wc < 0.20 or target_wc > 1.20:
        errors.append("targetWC (relación a/c) debe estar entre 0.20 y 1.20.")

    split_sieve_size = to_finite_float(p.get("splitSieveSize"), 4.75)
    max_sieve_size_d = to_finite_float(p.get("maxSieveSizeD"), 19.0)
    if split_sieve_size is None or split_sieve_size <= 0.0:
        errors.append("splitSieveSize debe ser mayor que cero.")
    if max_sieve_size_d is None or max_sieve_size_d <= 0.0:
        errors.append("maxSieveSizeD (tamaño máximo D) debe ser mayor que cero.")

    bolomey_a = to_finite_float(p.get("bolomeyA"), 12.0)
    if bolomey_a is None or bolomey_a < 0.0 or bolomey_a > 50.0:
        errors.append("bolomeyA debe estar entre 0 y 50.")

    air_pct = to_finite_float(p.get("airPct"), 1.5)
    if air_pct is None or air_pct < 0.0 or air_pct > 25.0:
        errors.append("airPct debe estar entre 0 y 25%.")

    def _req_pos(key: str, default_val: float, label: str) -> float:
        raw = p.get(key)
        val = to_finite_float(raw, default_val if raw is None else None)
        if val is None or val <= 0.0:
            errors.append(f"{label} debe ser mayor que cero.")
            return default_val
        return val

    def _req_non_neg(key: str, default_val: float, label: str) -> float:
        raw = p.get(key)
        val = to_finite_float(raw, default_val if raw is None else None)
        if val is None or val < 0.0:
            errors.append(f"{label} no puede ser negativo.")
            return default_val
        return val

    dens_cement = _req_pos("densCement", 1400.0, "densCement")
    coef_cement = _req_pos("coefCement", 0.47, "coefCement")
    dens_sand = _req_pos("densSand", 1650.0, "densSand")
    coef_sand = _req_pos("coefSand", 0.63, "coefSand")
    dens_gravilla = _req_pos("densGravilla", 1600.0, "densGravilla")
    coef_gravilla = _req_pos("coefGravilla", 0.51, "coefGravilla")
    dens_grava = _req_pos("densGrava", 1600.0, "densGrava")
    coef_grava = _req_pos("coefGrava", 0.51, "coefGrava")
    dens_grava2 = _req_pos("densGrava2", 1600.0, "densGrava2")
    coef_grava2 = _req_pos("coefGrava2", 0.51, "coefGrava2")

    moist_sand = _req_non_neg("moistSand", 0.0, "moistSand")
    abs_sand = _req_non_neg("absSand", 0.0, "absSand")
    moist_gravilla = _req_non_neg("moistGravilla", 0.0, "moistGravilla")
    abs_gravilla = _req_non_neg("absGravilla", 0.0, "absGravilla")
    moist_grava = _req_non_neg("moistGrava", 0.0, "moistGrava")
    abs_grava = _req_non_neg("absGrava", 0.0, "absGrava")
    moist_grava2 = _req_non_neg("moistGrava2", 0.0, "moistGrava2")
    abs_grava2 = _req_non_neg("absGrava2", 0.0, "absGrava2")

    moist_unit = str(p.get("moistUnit") or "kg_m3").strip()
    if moist_unit not in {"kg_m3", "pct"}:
        errors.append("moistUnit debe ser 'kg_m3' o 'pct'.")

    additives_raw = p.get("additives") or []
    additives: list[dict[str, Any]] = []
    for idx, add in enumerate(additives_raw):
        if not isinstance(add, dict):
            errors.append(f"additives[{idx}] debe ser un objeto.")
            continue
        dosage = to_finite_float(add.get("dosage"), 0.0)
        density = to_finite_float(add.get("density"), 1.11 if add.get("density") is None else None)
        if dosage is None or dosage < 0.0:
            errors.append(f"additives[{idx}].dosage no puede ser negativo.")
            continue
        if density is None or density <= 0.0:
            errors.append(f"additives[{idx}].density debe ser mayor que cero.")
            continue
        additives.append({**add, "dosage": dosage, "density": density})

    # 4. Validación normativa de clases de exposición
    concrete_class = str(p.get("concreteClass") or "H25").strip()
    target_fck = _extract_target_fck(concrete_class, to_finite_float(p.get("targetStrengthMpa"), None))
    allow_below_min_cement = bool(p.get("allowBelowMinCement", False))
    use_custom_cement = bool(p.get("useCustomCement", False))

    clases_in = p.get("clasesExposicion")
    if clases_in is None and p.get("exposureClass"):
        clases_in = [str(p.get("exposureClass"))]
    norm_active = clases_in is not None or norma == "CODE_21_UNE"

    norm_reqs: Optional[dict[str, Any]] = None
    if norm_active:
        norm_reqs, norm_errs = evaluar_exigencias_normativas(
            norma=norma,
            clases_exposicion=clases_in,
            target_fck=target_fck,
            allow_below_min_cement=allow_below_min_cement,
            tipo_hormigon=str(p.get("tipoHormigon") or "armado").lower(),
        )
        errors.extend(norm_errs)

    if errors:
        return make_result(False, None, errors, warnings)

    assert target_wc is not None
    assert split_sieve_size is not None
    assert max_sieve_size_d is not None
    assert bolomey_a is not None
    assert air_pct is not None

    # 5. Determinar familia de tamices y orígenes
    sieve_family = resolve_sieve_family(sieve_sizes, p.get("sieveStandard"), norma)
    design_method = str(p.get("designMethod") or "bolomey").strip().lower()

    gravilla_ratio_in = float(to_finite_float(p.get("gravillaRatio"), 0.30) or 0.0)
    grava_ratio_in = float(to_finite_float(p.get("gravaRatio"), 0.30) or 0.0)
    grava2_ratio_in = float(to_finite_float(p.get("grava2Ratio"), 0.20) or 0.0)
    sand_ratio_in = to_finite_float(p.get("sandRatio"), None)

    gravilla_aath = str(p.get("gravillaAATHType") or "triturado_granitico")
    grava_aath = str(p.get("gravaAATHType") or "triturado_granitico")
    coarse_aath = gravilla_aath if num_aggregates == 2 else grava_aath
    is_crushed = not coarse_aath.startswith("rodado")

    slump_target_in = to_finite_float(p.get("slumpTarget"), None)
    slump_ref = slump_target_in if (slump_target_in is not None and slump_target_in > 0) else slump_pred_from_class(concrete_class)

    # 6. Chequeo de relación a/c frente a normativa activa
    effective_wc = float(target_wc)
    if norm_reqs is not None and effective_wc > norm_reqs["maxWc"] + 1e-6:
        if use_custom_cement or concrete_class == "Personalizado":
            warnings.append(
                f"La relación a/c ({effective_wc:.2f}) supera el máximo normativo ({norm_reqs['maxWc']:.2f}) para {', '.join(norm_reqs['clasesExposicion'])}."
            )
        else:
            effective_wc = norm_reqs["maxWc"]
            warnings.append(
                f"Relación a/c ajustada automáticamente a {effective_wc:.2f} por exposición {', '.join(norm_reqs['clasesExposicion'])}."
            )

    # 7. Cálculo de proporciones entre áridos (2, 3 o 4 fracciones)
    sand_ratio, gravilla_ratio, grava_ratio, grava2_ratio = 0.40, 0.30, 0.30, 0.0

    if design_method == "manual":
        g1_w = max(0.0, gravilla_ratio_in)
        g2_w = max(0.0, grava_ratio_in) if num_aggregates >= 3 else 0.0
        g3_w = max(0.0, grava2_ratio_in) if num_aggregates == 4 else 0.0
        coarse_sum = g1_w + g2_w + g3_w
        if sand_ratio_in is None and coarse_sum > 1.0 + 1e-4:
            return make_result(False, None, ["La suma de proporciones manuales de áridos gruesos supera 1.0 (100%)."])
        if sand_ratio_in is not None and (float(sand_ratio_in) + coarse_sum) > 1.0 + 1e-3:
            return make_result(False, None, ["La suma de proporciones manuales de áridos supera 1.0 (100%)."])
        s_w = float(sand_ratio_in) if sand_ratio_in is not None else max(0.0, 1.0 - coarse_sum)
        tot_w = s_w + coarse_sum
        if tot_w <= 0.0:
            return make_result(False, None, ["La suma de proporciones manuales de áridos debe ser mayor que cero."])
        sand_ratio, gravilla_ratio, grava_ratio, grava2_ratio = s_w / tot_w, g1_w / tot_w, g2_w / tot_w, g3_w / tot_w

    elif design_method == "larrard":
        stone_combined, wg, wG, wG2 = _combine_coarse_curves(
            num_aggregates, sieve_sizes, gravilla_sieves, grava_sieves, grava2_sieves,
            gravilla_ratio_in, grava_ratio_in, grava2_ratio_in,
        )
        packing_points = calculate_larrard_packing_curve(sieve_sizes, sand_sieves, stone_combined)
        best_pt = max(packing_points, key=lambda pt: pt["y"])
        sand_ratio = best_pt["x"] / 100.0
        rem = 1.0 - sand_ratio
        if num_aggregates == 2:
            gravilla_ratio, grava_ratio, grava2_ratio = rem, 0.0, 0.0
        elif num_aggregates == 3:
            gravilla_ratio, grava_ratio, grava2_ratio = rem * wg, rem * wG, 0.0
        else:
            gravilla_ratio, grava_ratio, grava2_ratio = rem * wg, rem * wG, rem * wG2

    elif design_method == "aci":
        m_a = calculate_curve_fm(sieve_sizes, sand_sieves, sieve_family)
        stone_combined, wg, wG, wG2 = _combine_coarse_curves(
            num_aggregates, sieve_sizes, gravilla_sieves, grava_sieves, grava2_sieves,
            gravilla_ratio_in, grava_ratio_in, grava2_ratio_in,
        )
        v_coarse = get_aci_coarse_aggregate_volume(max_sieve_size_d, m_a)
        coef_coarse_eff = (
            coef_gravilla
            if num_aggregates == 2
            else (wg * coef_gravilla + wG * coef_grava + (wG2 * coef_grava2 if num_aggregates == 4 else 0.0))
        )
        w_red = compute_additive_water_reduction(additives)
        min_cement_aci = (
            norm_reqs["minCementKgM3"]
            if norm_reqs is not None
            else (150.0 if allow_below_min_cement else (220.0 if concrete_class == "H8" else 300.0))
        )
        custom_cement_val = float(to_finite_float(p.get("customCement"), 350.0) or 350.0)
        vol_fresh_1m3 = CODE_21_LIMITS["volumenFrescoBaseDm3"] / 1000.0 if (
            p.get("compensar_merma_fresco") if p.get("compensar_merma_fresco") is not None else (norma == "CODE_21_UNE")
        ) else 1.0

        for _ in range(4):
            combined_sieve = [
                sand_ratio * sand_sieves[i] + (1.0 - sand_ratio) * stone_combined[i]
                for i in range(len(sieve_sizes))
            ]
            comb_fm = calculate_curve_fm(sieve_sizes, combined_sieve, sieve_family)
            b_water = interpolate_water_demand(comb_fm, slump_ref)
            w_target = b_water * (1.07 if is_crushed else 1.0)
            if air_pct > 1.0:
                w_target *= 1.0 - 0.025 * (air_pct - 1.0)
            d_water = w_target * w_red
            if concrete_class == "Personalizado" or use_custom_cement:
                c_base = max(10.0, custom_cement_val)
            else:
                c_base = max(min_cement_aci, d_water / effective_wc)
            final_water = c_base * effective_wc
            vs_c = (c_base / dens_cement) * coef_cement
            vs_a = air_pct / 100.0
            vs_ad = sum(
                (compute_additive_weight(add, c_base, final_water) / add["density"]) / 1000.0
                for add in additives
                if add["dosage"] > 0.0
            )
            vs_w = final_water / 1000.0
            vs_agg = max(0.0, vol_fresh_1m3 - vs_c - vs_w - vs_ad - vs_a)
            vs_stone_aci = v_coarse * coef_coarse_eff
            vs_sand_aci = max(0.0, vs_agg - vs_stone_aci)
            sand_ratio = (vs_sand_aci / vs_agg) if vs_agg > 0 else 0.40

        rem = 1.0 - sand_ratio
        if num_aggregates == 2:
            gravilla_ratio, grava_ratio, grava2_ratio = rem, 0.0, 0.0
        elif num_aggregates == 3:
            gravilla_ratio, grava_ratio, grava2_ratio = rem * wg, rem * wG, 0.0
        else:
            gravilla_ratio, grava_ratio, grava2_ratio = rem * wg, rem * wG, rem * wG2

    else:  # bolomey, fuller, delapena
        m_a = calculate_curve_fm(sieve_sizes, sand_sieves, sieve_family)
        m_g = calculate_curve_fm(sieve_sizes, gravilla_sieves, sieve_family)
        m_G = calculate_curve_fm(sieve_sizes, grava_sieves, sieve_family) if num_aggregates >= 3 else 0.0
        act_method = design_method if design_method in {"bolomey", "fuller", "delapena"} else "bolomey"

        if num_aggregates == 2:
            ideal_passing = get_ideal_curve(act_method, sieve_sizes, max_sieve_size_d, bolomey_a)
            m_ideal = calculate_curve_fm(sieve_sizes, ideal_passing, sieve_family)
            den = m_a - m_g
            a_pct = min(100.0, max(0.0, (100.0 * (m_ideal - m_g)) / den)) if abs(den) > 0.001 else 40.0
            sand_ratio = a_pct / 100.0
            gravilla_ratio = 1.0 - sand_ratio
            grava_ratio, grava2_ratio = 0.0, 0.0
        elif num_aggregates == 3:
            ideal_split = get_ideal_curve(act_method, sieve_sizes, split_sieve_size, bolomey_a)
            ideal_max = get_ideal_curve(act_method, sieve_sizes, max_sieve_size_d, bolomey_a)
            m_ideal_split = calculate_curve_fm(sieve_sizes, ideal_split, sieve_family)
            m_ideal_max = calculate_curve_fm(sieve_sizes, ideal_max, sieve_family)
            den_g = m_G - m_ideal_split
            G_pct = min(100.0, max(0.0, (100.0 * (m_ideal_max - m_ideal_split)) / den_g)) if abs(den_g) > 0.001 else 30.0
            s_f = 100.0 - G_pct
            den_a = m_a - m_g
            a_pct = min(s_f, max(0.0, s_f * ((m_ideal_split - m_g) / den_a))) if abs(den_a) > 0.001 else 40.0
            sand_ratio = a_pct / 100.0
            gravilla_ratio = (s_f - a_pct) / 100.0
            grava_ratio = G_pct / 100.0
            grava2_ratio = 0.0
        else:
            coarse_combined, wg, wG, wG2 = _combine_coarse_curves(
                4, sieve_sizes, gravilla_sieves, grava_sieves, grava2_sieves,
                gravilla_ratio_in, grava_ratio_in, grava2_ratio_in,
            )
            m_coarse = calculate_curve_fm(sieve_sizes, coarse_combined, sieve_family)
            ideal_passing = get_ideal_curve(act_method, sieve_sizes, max_sieve_size_d, bolomey_a)
            m_ideal = calculate_curve_fm(sieve_sizes, ideal_passing, sieve_family)
            den = m_a - m_coarse
            a_pct = min(100.0, max(0.0, (100.0 * (m_ideal - m_coarse)) / den)) if abs(den) > 0.001 else 40.0
            sand_ratio = a_pct / 100.0
            rem = 1.0 - sand_ratio
            gravilla_ratio, grava_ratio, grava2_ratio = rem * wg, rem * wG, rem * wG2

    # 8. Curvas ideales y combinada
    bolomey_ideal_passing = get_ideal_curve("bolomey", sieve_sizes, max_sieve_size_d, bolomey_a)
    fuller_ideal_passing = get_ideal_curve("fuller", sieve_sizes, max_sieve_size_d, bolomey_a)
    delapena_ideal_passing = get_ideal_curve("delapena", sieve_sizes, max_sieve_size_d, bolomey_a)

    combined_sieve_passing = [
        min(
            100.0,
            max(
                0.0,
                sand_ratio * sand_sieves[i]
                + gravilla_ratio * gravilla_sieves[i]
                + (grava_ratio * grava_sieves[i] if num_aggregates >= 3 else 0.0)
                + (grava2_ratio * grava2_sieves[i] if num_aggregates == 4 else 0.0),
            ),
        )
        for i in range(len(sieve_sizes))
    ]
    combined_fm = calculate_curve_fm(sieve_sizes, combined_sieve_passing, sieve_family)

    # 9. Demanda de agua y consumo de cemento (por 1 m³)
    base_water_m3 = interpolate_water_demand(combined_fm, slump_ref)
    water_target_pre_m3 = base_water_m3 * (1.07 if is_crushed else 1.0)
    if air_pct > 1.0:
        water_target_pre_m3 *= 1.0 - 0.025 * (air_pct - 1.0)
    water_reduction = compute_additive_water_reduction(additives)
    design_water_m3 = water_target_pre_m3 * water_reduction

    custom_cement = float(to_finite_float(p.get("customCement"), 350.0) or 350.0)
    min_cement_req = (
        norm_reqs["minCementKgM3"]
        if norm_reqs is not None
        else (150.0 if allow_below_min_cement else (220.0 if concrete_class in {"H8", "H15"} else CIRSOC_LIMITS["minCementGeneralArmadoPretKgM3"]))
    )

    if concrete_class == "Personalizado" or use_custom_cement:
        cement_base_m3 = max(10.0, custom_cement)
        if norm_reqs is not None and cement_base_m3 < norm_reqs["minCementKgM3"] - 0.1:
            warnings.append(
                f"Cemento base ({cement_base_m3:.1f} kg/m³) inferior al mínimo normativo ({norm_reqs['minCementKgM3']:.0f} kg/m³) para {', '.join(norm_reqs['clasesExposicion'])}."
            )
    else:
        cement_base_m3 = design_water_m3 / effective_wc
        if not allow_below_min_cement and cement_base_m3 < min_cement_req:
            cement_base_m3 = min_cement_req
            effective_wc = design_water_m3 / cement_base_m3
            warnings.append(
                f"Cemento ajustado al mínimo normativo ({min_cement_req:.0f} kg/m³), reduciendo a/c efectiva a {effective_wc:.2f}."
            )
        elif allow_below_min_cement:
            cement_base_m3 = max(150.0, cement_base_m3)

    water_target_m3 = cement_base_m3 * effective_wc

    # 10. Alertas normativas adicionales (CódE-21 y CIRSOC 200-24 / 201-25)
    additions_kg_m3 = 0.0
    for add in additives:
        d_pct = float(add.get("dosage") or 0.0)
        a_type = str(add.get("type") or "").strip().lower()
        a_name = str(add.get("name") or "").strip().lower()
        if a_type in {"fume", "addition", "adicion"} or "silice" in a_name or "sílice" in a_name or "sikafume" in a_name:
            additions_kg_m3 += cement_base_m3 * (d_pct / 100.0)
    cementitious_total_m3 = cement_base_m3 + additions_kg_m3

    if norma == "CIRSOC_201":
        if cementitious_total_m3 > CIRSOC_LIMITS["maxCementicioTermicoKgM3"] + 0.1:
            warnings.append(
                f"Alerta por fisuración térmica (CIRSOC 200-24 art. 2.1.5): material cementicio total ({cementitious_total_m3:.1f} kg/m³) supera {CIRSOC_LIMITS['maxCementicioTermicoKgM3']:.0f} kg/m³."
            )

    if norma == "CODE_21_UNE":
        if cement_base_m3 > CODE_21_LIMITS["maxCementKgM3"] + 0.1:
            warnings.append(
                f"Cemento ({cement_base_m3:.1f} kg/m³) supera el límite máximo recomendado de {CODE_21_LIMITS['maxCementKgM3']:.0f} kg/m³ del CódE-21."
            )
        chem_pct = 0.0
        fume_pct = 0.0
        additions_pct = 0.0
        for add in additives:
            d_pct = float(add.get("dosage") or 0.0)
            a_type = str(add.get("type") or "").strip().lower()
            a_name = str(add.get("name") or "").strip().lower()
            if a_type in {"fume"} or "silice" in a_name or "sílice" in a_name or "sikafume" in a_name:
                fume_pct += d_pct
                additions_pct += d_pct
            elif a_type in {"addition", "adicion"}:
                additions_pct += d_pct
            else:
                chem_pct += d_pct
        if chem_pct > CODE_21_LIMITS["maxAdditivesPct"] + 1e-6:
            warnings.append(
                f"Dosificación total de aditivos químicos ({chem_pct:.2f}%) supera el máximo del {CODE_21_LIMITS['maxAdditivesPct']:.1f}% del CódE-21."
            )
        if fume_pct > CODE_21_LIMITS["maxSilicaFumePct"] + 1e-6:
            warnings.append(
                f"Contenido de humo de sílice ({fume_pct:.2f}%) supera el máximo del {CODE_21_LIMITS['maxSilicaFumePct']:.1f}% del CódE-21."
            )
        if additions_pct > CODE_21_LIMITS["maxAdditionsPct"] + 1e-6:
            warnings.append(
                f"Total de adiciones minerales ({additions_pct:.2f}%) supera el máximo del {CODE_21_LIMITS['maxAdditionsPct']:.1f}% del CódE-21."
            )

    if norm_reqs is not None:
        if target_fck is not None and target_fck < norm_reqs["minFckMpa"] - 0.1:
            warnings.append(
                f"Resistencia especificada ({target_fck:.1f} MPa) inferior al mínimo ({norm_reqs['minFckMpa']:.0f} MPa) requerido por exposición {', '.join(norm_reqs['clasesExposicion'])}."
            )
        if norm_reqs["minAirPct"] > 1.0 and air_pct < norm_reqs["minAirPct"] - 1e-6:
            warnings.append(
                f"Contenido de aire ({air_pct:.1f}%) inferior al mínimo normativo ({norm_reqs['minAirPct']:.1f}%) para {', '.join(norm_reqs['clasesExposicion'])}."
            )

    # 11. Volúmenes absolutos del pastón (1000 L/m³ o 1025 dm³/m³)
    compensar_fresco = (
        bool(p.get("compensar_merma_fresco"))
        if p.get("compensar_merma_fresco") is not None
        else (norma == "CODE_21_UNE")
    )
    vol_fresh_base_l = CODE_21_LIMITS["volumenFrescoBaseDm3"] if compensar_fresco else 1000.0
    vol_fresh_batch = vol_m3 * (vol_fresh_base_l / 1000.0)

    cement_weight_batch = cement_base_m3 * vol_m3
    vs_cement = (cement_weight_batch / dens_cement) * coef_cement
    vs_air = vol_m3 * (air_pct / 100.0)

    target_water_batch = water_target_m3 * vol_m3
    vs_water = target_water_batch / 1000.0

    vs_admixture_total = 0.0
    admixture_recipes: list[dict[str, Any]] = []
    for add in additives:
        weight_kg = compute_additive_weight(add, cement_weight_batch, target_water_batch)
        vol_l = weight_kg / add["density"]
        if weight_kg > 0.0:
            vs_admixture_total += vol_l / 1000.0
        admixture_recipes.append(
            {
                "id": add.get("id"),
                "name": add.get("name"),
                "dosage": add.get("dosage", 0.0),
                "percentage": add.get("dosage", 0.0),
                "dosageBasis": add.get("dosageBasis", "cement"),
                "weight": float(weight_kg),
                "volume": float(vol_l),
            }
        )

    vs_agg_raw = vol_fresh_batch - vs_cement - vs_water - vs_admixture_total - vs_air
    if vs_agg_raw < 0.05 * vol_m3:
        return make_result(
            False,
            None,
            [
                "Inconsistencia volumétrica: el volumen de pasta, aire y aditivos supera el límite físico dejando menos de 50 L/m³ para los áridos."
            ],
            warnings,
        )
    vs_aggregates = vs_agg_raw

    vs_sand = vs_aggregates * sand_ratio
    vs_gravilla = vs_aggregates * gravilla_ratio
    vs_grava = vs_aggregates * grava_ratio if num_aggregates >= 3 else 0.0
    vs_grava2 = vs_aggregates * grava2_ratio if num_aggregates == 4 else 0.0

    sand_dry_weight = (vs_sand / coef_sand) * dens_sand
    gravilla_dry_weight = (vs_gravilla / coef_gravilla) * dens_gravilla
    grava_dry_weight = ((vs_grava / coef_grava) * dens_grava) if num_aggregates >= 3 else 0.0
    grava2_dry_weight = ((vs_grava2 / coef_grava2) * dens_grava2) if num_aggregates == 4 else 0.0

    # 12. Corrección por humedad y absorción
    if moist_unit == "pct":
        w_sand_total = sand_dry_weight * (moist_sand / 100.0)
        w_gravilla_total = gravilla_dry_weight * (moist_gravilla / 100.0)
        w_grava_total = grava_dry_weight * (moist_grava / 100.0)
        w_grava2_total = grava2_dry_weight * (moist_grava2 / 100.0)

        w_sand_free = sand_dry_weight * ((moist_sand - abs_sand) / 100.0)
        w_gravilla_free = gravilla_dry_weight * ((moist_gravilla - abs_gravilla) / 100.0)
        w_grava_free = grava_dry_weight * ((moist_grava - abs_grava) / 100.0)
        w_grava2_free = grava2_dry_weight * ((moist_grava2 - abs_grava2) / 100.0)
    else:
        w_sand_total = (vs_sand / coef_sand) * moist_sand
        w_gravilla_total = (vs_gravilla / coef_gravilla) * moist_gravilla
        w_grava_total = ((vs_grava / coef_grava) * moist_grava) if num_aggregates >= 3 else 0.0
        w_grava2_total = ((vs_grava2 / coef_grava2) * moist_grava2) if num_aggregates == 4 else 0.0

        w_sand_free = (vs_sand / coef_sand) * (moist_sand - (dens_sand * abs_sand / 100.0))
        w_gravilla_free = (vs_gravilla / coef_gravilla) * (moist_gravilla - (dens_gravilla * abs_gravilla / 100.0))
        w_grava_free = ((vs_grava / coef_grava) * (moist_grava - (dens_grava * abs_grava / 100.0))) if num_aggregates >= 3 else 0.0
        w_grava2_free = ((vs_grava2 / coef_grava2) * (moist_grava2 - (dens_grava2 * abs_grava2 / 100.0))) if num_aggregates == 4 else 0.0

    total_free_water = w_sand_free + w_gravilla_free + w_grava_free + w_grava2_free
    net_water_raw = target_water_batch - total_free_water
    if net_water_raw < 0.0:
        warnings.append("El agua libre aportada por los áridos supera el agua teórica de amasado.")
    net_water_final = max(0.0, net_water_raw)
    net_water_theoretical = max(0.0, target_water_batch)

    sand_wet_weight = sand_dry_weight + w_sand_total
    gravilla_wet_weight = gravilla_dry_weight + w_gravilla_total
    grava_wet_weight = grava_dry_weight + w_grava_total
    grava2_wet_weight = grava2_dry_weight + w_grava2_total

    # 13. Densidad teórica SIEMPRE normalizada a 1 m³
    theoretical_density_kg_m3 = (
        cement_weight_batch
        + sand_dry_weight
        + gravilla_dry_weight
        + grava_dry_weight
        + grava2_dry_weight
        + target_water_batch
    ) / vol_m3
    if not math.isfinite(theoretical_density_kg_m3) or theoretical_density_kg_m3 < 500.0 or theoretical_density_kg_m3 > 4500.0:
        return make_result(
            False,
            None,
            [
                f"La densidad teórica resultante ({round_safe(theoretical_density_kg_m3, 1)} kg/m³) está fuera del rango físico admisible [500, 4500] kg/m³."
            ],
            warnings,
        )

    # 14. Consistencia e indicadores LPDM
    slump_pred = predict_slump_from_water(combined_fm, water_target_m3, water_reduction, is_crushed)
    if slump_pred < 3.0:
        warnings.append(f"Consistencia predicha seca ({slump_pred:.1f} cm): evaluar uso de plastificante.")
    elif slump_pred > 15.0:
        warnings.append(f"Consistencia predicha líquida ({slump_pred:.1f} cm): vigilar riesgo de segregación y exudación.")

    g_frac = vs_aggregates / vol_m3
    vw_frac = vs_water / vol_m3
    va_frac = air_pct / 100.0
    mfp = (((0.23 * vw_frac) + va_frac) / (1.0 - g_frac)) * 100.0 if (0.001 < g_frac < 0.99) else 0.0

    agg_packing_density = calculate_larrard_packing_density(sieve_sizes, combined_sieve_passing)
    mpt = (
        max_sieve_size_d * (((agg_packing_density / g_frac) ** (1.0 / 3.0)) - 1.0)
        if (g_frac > 0.001 and agg_packing_density > g_frac)
        else 0.0
    )

    stone_combined, _, _, _ = _combine_coarse_curves(
        num_aggregates, sieve_sizes, gravilla_sieves, grava_sieves, grava2_sieves,
        gravilla_ratio, grava_ratio, grava2_ratio,
    )
    packing_points = calculate_larrard_packing_curve(sieve_sizes, sand_sieves, stone_combined)

    cement_cat = str(p.get("cementCategory") or "CPC40").strip().upper()
    resistencia_teorica = calcular_resistencia_abrams(cement_cat, effective_wc, air_pct)

    data = {
        "sandRatio": float(round_safe(sand_ratio, 6) or 0.0),
        "gravillaRatio": float(round_safe(gravilla_ratio, 6) or 0.0),
        "gravaRatio": float(round_safe(grava_ratio, 6) or 0.0),
        "grava2Ratio": float(round_safe(grava2_ratio, 6) or 0.0),
        "combinedSievePassing": [float(round_safe(v, 4) or 0.0) for v in combined_sieve_passing],
        "bolomeyIdealPassing": [float(round_safe(v, 4) or 0.0) for v in bolomey_ideal_passing],
        "fullerIdealPassing": [float(round_safe(v, 4) or 0.0) for v in fuller_ideal_passing],
        "delapenaIdealPassing": [float(round_safe(v, 4) or 0.0) for v in delapena_ideal_passing],
        "combinedFM": float(round_safe(combined_fm, 4) or 0.0),
        "designWaterM3": float(round_safe(design_water_m3, 4) or 0.0),
        "cementBaseM3": float(round_safe(cement_base_m3, 4) or 0.0),
        "targetWC": float(round_safe(effective_wc, 4) or 0.0),
        "effectiveWC": float(round_safe(effective_wc, 4) or 0.0),
        "waterTargetM3": float(round_safe(water_target_m3, 2) or 0.0),
        "cementWeightBatch": float(round_safe(cement_weight_batch, 4) or 0.0),
        "sandDryWeight": float(round_safe(sand_dry_weight, 4) or 0.0),
        "sandWetWeight": float(round_safe(sand_wet_weight, 4) or 0.0),
        "gravillaDryWeight": float(round_safe(gravilla_dry_weight, 4) or 0.0),
        "gravillaWetWeight": float(round_safe(gravilla_wet_weight, 4) or 0.0),
        "gravaDryWeight": float(round_safe(grava_dry_weight, 4) or 0.0),
        "gravaWetWeight": float(round_safe(grava_wet_weight, 4) or 0.0),
        "grava2DryWeight": float(round_safe(grava2_dry_weight, 4) or 0.0),
        "grava2WetWeight": float(round_safe(grava2_wet_weight, 4) or 0.0),
        "sandDryM3": float(round_safe(sand_dry_weight / vol_m3, 2) or 0.0),
        "gravillaDryM3": float(round_safe(gravilla_dry_weight / vol_m3, 2) or 0.0),
        "gravaDryM3": float(round_safe(grava_dry_weight / vol_m3, 2) or 0.0),
        "grava2DryM3": float(round_safe(grava2_dry_weight / vol_m3, 2) or 0.0),
        "coarseDryTotalM3": float(
            round_safe((gravilla_dry_weight + grava_dry_weight + grava2_dry_weight) / vol_m3, 2) or 0.0
        ),
        "superplasticizerKgM3": float(
            round_safe(sum(float(r.get("weight", 0.0) or 0.0) for r in admixture_recipes) / vol_m3, 3) or 0.0
        ),
        "netWaterFinal": float(round_safe(net_water_final, 4) or 0.0),
        "netWaterTheoretical": float(round_safe(net_water_theoretical, 4) or 0.0),
        "theoreticalDensity": float(round_safe(theoretical_density_kg_m3, 2) or 0.0),
        "batchVolumeM3": float(round_safe(vol_m3, 6) or 0.0),
        "volumenFrescoBaseL": float(vol_fresh_base_l),
        "serieTamices": sieve_family,
        "slumpPred": float(round_safe(slump_pred, 2) or 0.0),
        "admixtureRecipes": admixture_recipes,
        "mpt": float(round_safe(mpt, 4) or 0.0),
        "mfp": float(round_safe(mfp, 4) or 0.0),
        "packingPoints": packing_points,
        "normativaAplicada": norm_reqs,
        "resistenciaTeorica": resistencia_teorica,
        "warnings": list(dict.fromkeys(warnings)),
    }

    return make_result(True, data, [], list(dict.fromkeys(warnings)))
