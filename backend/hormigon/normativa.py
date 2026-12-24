"""
Perfiles normativos independientes para dosificación y durabilidad de hormigón:
- CIRSOC_201 (Argentina — CIRSOC 200-24 / 201-25, Res. 11/2026): clases A1–Q4 (incluye CL1, CL2, Q4),
  cementos CPC30/CPC40/CPN50/LC3, Ley de Abrams, ASTM/IRAM, 1000 L/m³, límite térmico 465 kg/m³.
- CODE_21_UNE (España / Código Estructural 2021): clases combinables X0–XM3, aire >= 4.5% en XF2/XF4,
  techo cemento 500 kg/m³, aditivos <= 5%, adiciones <= 20% (humo sílice <= 10%), UNE/ISO y cierre volumétrico exacto 1000 L/m³.
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import round_safe

CEMENT_K_CIRSOC: dict[str, float] = {
    "CPC30": 75.0,
    "CPC40": 96.0,
    "CPN50": 120.0,
    "LC3": 85.0,
}

CIRSOC_LIMITS: dict[str, Any] = {
    "minCementGeneralArmadoPretKgM3": 280.0,
    "minCementQ3Q4KgM3": 380.0,
    "maxCementicioTermicoKgM3": 465.0,
    "snMinimoMpa": 3.0,
    "pulverulentoTabla44KgM3": {
        "13.2": 480.0,
        "19.0": 440.0,
        "26.5": 410.0,
        "37.5": 380.0,
        "53.0": 350.0,
    },
}

# CIRSOC 200-24 Cap. 2 (Tablas 2.1, 2.2 y 2.5)
CIRSOC_EXPOSURE_TABLE: dict[str, dict[str, Any]] = {
    "A1": {
        "minFck": 20.0, "maxWc": 0.60, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 15.0, "maxWc": 0.60, "minCement": 220.0},
        "armado": {"minFck": 20.0, "maxWc": 0.60, "minCement": 280.0},
        "pretensado": {"minFck": 25.0, "maxWc": 0.60, "minCement": 280.0},
        "descripcion": "Ambiente interior seco / sin agresividad (Tabla 2.5)",
    },
    "A2": {
        "minFck": 20.0, "maxWc": 0.60, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 15.0, "maxWc": 0.60, "minCement": 220.0},
        "armado": {"minFck": 20.0, "maxWc": 0.60, "minCement": 280.0},
        "pretensado": {"minFck": 25.0, "maxWc": 0.60, "minCement": 280.0},
        "descripcion": "Humedad media o exteriores protegidos (Tabla 2.5)",
    },
    "A3": {
        "minFck": 25.0, "maxWc": 0.50, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 20.0, "maxWc": 0.50, "minCement": 220.0},
        "armado": {"minFck": 25.0, "maxWc": 0.50, "minCement": 280.0},
        "pretensado": {"minFck": 30.0, "maxWc": 0.50, "minCement": 280.0},
        "descripcion": "Exposición severa / ciclos de humedad y secado (Tabla 2.5)",
    },
    "CL1": {
        "minFck": 30.0, "maxWc": 0.50, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 25.0, "maxWc": 0.50, "minCement": 250.0},
        "armado": {"minFck": 30.0, "maxWc": 0.50, "minCement": 280.0},
        "pretensado": {"minFck": 35.0, "maxWc": 0.50, "minCement": 280.0},
        "descripcion": "Cloruros no marinos · exposición moderada (Tabla 2.5)",
    },
    "CL2": {
        "minFck": 40.0, "maxWc": 0.40, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 35.0, "maxWc": 0.40, "minCement": 280.0},
        "armado": {"minFck": 40.0, "maxWc": 0.40, "minCement": 280.0},
        "pretensado": {"minFck": 45.0, "maxWc": 0.40, "minCement": 280.0},
        "descripcion": "Cloruros severos o emanaciones de gas Cl₂ (Tabla 2.5)",
    },
    "M1": {
        "minFck": 30.0, "maxWc": 0.50, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 25.0, "maxWc": 0.50, "minCement": 250.0},
        "armado": {"minFck": 30.0, "maxWc": 0.50, "minCement": 280.0},
        "pretensado": {"minFck": 35.0, "maxWc": 0.50, "minCement": 280.0},
        "descripcion": "Exposición marina aérea (Tabla 2.5)",
    },
    "M2": {
        "minFck": 35.0, "maxWc": 0.45, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 30.0, "maxWc": 0.45, "minCement": 280.0},
        "armado": {"minFck": 35.0, "maxWc": 0.45, "minCement": 280.0},
        "pretensado": {"minFck": 40.0, "maxWc": 0.45, "minCement": 280.0},
        "descripcion": "Exposición marina sumergida (Tabla 2.5)",
    },
    "M3": {
        "minFck": 40.0, "maxWc": 0.40, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 35.0, "maxWc": 0.40, "minCement": 280.0},
        "armado": {"minFck": 40.0, "maxWc": 0.40, "minCement": 280.0},
        "pretensado": {"minFck": 45.0, "maxWc": 0.40, "minCement": 280.0},
        "descripcion": "Exposición marina en mareas / salpicaduras (Tabla 2.5)",
    },
    "C1": {
        "minFck": 30.0, "maxWc": 0.45, "minCement": 280.0, "minAir": 5.0,
        "simple": {"minFck": 30.0, "maxWc": 0.45, "minCement": 280.0},
        "armado": {"minFck": 30.0, "maxWc": 0.45, "minCement": 280.0},
        "pretensado": {"minFck": 30.0, "maxWc": 0.45, "minCement": 280.0},
        "descripcion": "Congelación y deshielo moderado con aire incorporado (Tablas 2.5 y 4.3)",
    },
    "C2": {
        "minFck": 35.0, "maxWc": 0.40, "minCement": 280.0, "minAir": 6.0,
        "simple": {"minFck": 35.0, "maxWc": 0.40, "minCement": 280.0},
        "armado": {"minFck": 35.0, "maxWc": 0.40, "minCement": 280.0},
        "pretensado": {"minFck": 35.0, "maxWc": 0.40, "minCement": 280.0},
        "descripcion": "Congelación y deshielo con sales descongelantes y aire incorporado (Tablas 2.5 y 4.3)",
    },
    "Q1": {
        "minFck": 30.0, "maxWc": 0.50, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 30.0, "maxWc": 0.50, "minCement": 280.0},
        "armado": {"minFck": 30.0, "maxWc": 0.50, "minCement": 280.0},
        "pretensado": {"minFck": 35.0, "maxWc": 0.50, "minCement": 280.0},
        "descripcion": "Ataque químico leve (Tabla 2.5)",
    },
    "Q2": {
        "minFck": 35.0, "maxWc": 0.45, "minCement": 280.0, "minAir": 1.0,
        "simple": {"minFck": 35.0, "maxWc": 0.45, "minCement": 280.0},
        "armado": {"minFck": 35.0, "maxWc": 0.45, "minCement": 280.0},
        "pretensado": {"minFck": 40.0, "maxWc": 0.45, "minCement": 280.0},
        "descripcion": "Ataque químico moderado / sulfatos (Tabla 2.5)",
    },
    "Q3": {
        "minFck": 40.0, "maxWc": 0.40, "minCement": 380.0, "minAir": 1.0,
        "simple": {"minFck": 40.0, "maxWc": 0.40, "minCement": 380.0},
        "armado": {"minFck": 40.0, "maxWc": 0.40, "minCement": 380.0},
        "pretensado": {"minFck": 45.0, "maxWc": 0.40, "minCement": 380.0},
        "descripcion": "Ataque químico muy fuerte · cementicio ≥ 380 kg/m³ (art. 2.2.9.3)",
    },
    "Q4": {
        "minFck": 40.0, "maxWc": 0.40, "minCement": 380.0, "minAir": 1.0,
        "simple": {"minFck": 40.0, "maxWc": 0.40, "minCement": 380.0},
        "armado": {"minFck": 40.0, "maxWc": 0.40, "minCement": 380.0},
        "pretensado": {"minFck": 45.0, "maxWc": 0.40, "minCement": 380.0},
        "descripcion": "Ácido biogénico en conductos cloacales a pelo libre · cementicio ≥ 380 kg/m³ (art. 2.2.10.2)",
    },
}

CODE_21_EXPOSURE_TABLE: dict[str, dict[str, Any]] = {
    "X0": {"minFck": 25.0, "maxWc": 0.65, "minCement": 250.0, "minAir": None, "descripcion": "Sin riesgo de corrosión ni ataque"},
    "XC1": {"minFck": 25.0, "maxWc": 0.60, "minCement": 275.0, "minAir": None, "descripcion": "Corrosión por carbonatación (seco / húmedo perm.)"},
    "XC2": {"minFck": 25.0, "maxWc": 0.60, "minCement": 275.0, "minAir": None, "descripcion": "Corrosión por carbonatación (húmedo casi perm.)"},
    "XC3": {"minFck": 30.0, "maxWc": 0.55, "minCement": 300.0, "minAir": None, "descripcion": "Corrosión por carbonatación (humedad moderada)"},
    "XC4": {"minFck": 30.0, "maxWc": 0.55, "minCement": 300.0, "minAir": None, "descripcion": "Corrosión por carbonatación (cíclico húmedo/seco)"},
    "XD1": {"minFck": 30.0, "maxWc": 0.55, "minCement": 300.0, "minAir": None, "descripcion": "Cloruros no marinos (humedad moderada)"},
    "XD2": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": None, "descripcion": "Cloruros no marinos (húmedo casi perm.)"},
    "XD3": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": None, "descripcion": "Cloruros no marinos (ciclos húmedo/seco)"},
    "XS1": {"minFck": 30.0, "maxWc": 0.50, "minCement": 300.0, "minAir": None, "descripcion": "Ambiente marino aéreo"},
    "XS2": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": None, "descripcion": "Ambiente marino sumergido"},
    "XS3": {"minFck": 35.0, "maxWc": 0.45, "minCement": 350.0, "minAir": None, "descripcion": "Ambiente marino en carrera de mareas / salpicaduras"},
    "XF1": {"minFck": 30.0, "maxWc": 0.55, "minCement": 300.0, "minAir": None, "descripcion": "Hielo/deshielo saturación moderada sin sales"},
    "XF2": {"minFck": 30.0, "maxWc": 0.55, "minCement": 300.0, "minAir": 4.5, "descripcion": "Hielo/deshielo saturación moderada con sales (aire >= 4.5%)"},
    "XF3": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": None, "descripcion": "Hielo/deshielo alta saturación sin sales"},
    "XF4": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": 4.5, "descripcion": "Hielo/deshielo alta saturación con sales (aire >= 4.5%)"},
    "XA1": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": None, "descripcion": "Ataque químico débil"},
    "XA2": {"minFck": 30.0, "maxWc": 0.50, "minCement": 350.0, "minAir": None, "descripcion": "Ataque químico medio"},
    "XA3": {"minFck": 35.0, "maxWc": 0.45, "minCement": 350.0, "minAir": None, "descripcion": "Ataque químico fuerte"},
    "XM1": {"minFck": 30.0, "maxWc": 0.55, "minCement": 300.0, "minAir": None, "descripcion": "Erosión / abrasión moderada"},
    "XM2": {"minFck": 30.0, "maxWc": 0.50, "minCement": 325.0, "minAir": None, "descripcion": "Erosión / abrasión intensa"},
    "XM3": {"minFck": 35.0, "maxWc": 0.45, "minCement": 350.0, "minAir": None, "descripcion": "Erosión / abrasión extrema"},
}

CODE_21_LIMITS = {
    "maxCementKgM3": 500.0,
    "maxAdditivesPct": 5.0,
    "maxAdditionsPct": 20.0,
    "maxSilicaFumePct": 10.0,
    "minAirFrostSaltsPct": 4.5,
    "volumenFrescoBaseDm3": 1000.0,
}


def normalize_exposure_token(norma: str, token: str) -> str:
    clean = str(token or "").strip().upper()
    if norma == "CIRSOC_201":
        if clean == "NINGUNA":
            return "A1"
        if clean == "CL":
            return "CL1"
        if clean == "H1":
            return "A3"
    return clean


def validar_clases_exposicion(norma: str, clases: Optional[list[str]]) -> tuple[list[str], list[str]]:
    """
    Valida que todas las clases pertenezcan estrictamente al perfil normativo seleccionado.
    Rechaza cualquier mezcla cruzada entre CIRSOC_201 y CODE_21_UNE.
    """
    errors: list[str] = []
    if clases is None:
        return [], errors

    valid_table = CIRSOC_EXPOSURE_TABLE if norma == "CIRSOC_201" else CODE_21_EXPOSURE_TABLE
    other_table = CODE_21_EXPOSURE_TABLE if norma == "CIRSOC_201" else CIRSOC_EXPOSURE_TABLE

    normalized: list[str] = []
    for raw in clases:
        tok = normalize_exposure_token(norma, raw)
        if not tok:
            continue
        if tok not in valid_table:
            if tok in other_table:
                other_norm = "CODE_21_UNE" if norma == "CIRSOC_201" else "CIRSOC_201"
                errors.append(
                    f"La clase de exposición '{tok}' pertenece a {other_norm} y no es válida bajo el perfil {norma}."
                )
            else:
                errors.append(f"Clase de exposición '{tok}' no reconocida para el perfil {norma}.")
            continue
        if tok not in normalized:
            normalized.append(tok)

    return normalized, errors


def calcular_resistencia_abrams(
    cement_category: str,
    wc: float,
    air_pct: float = 1.5,
    std_dev_s: float = 4.0,
) -> dict[str, float]:
    """Calcula resistencia media y característica teórica por Ley de Abrams (CIRSOC 201)."""
    k_val = CEMENT_K_CIRSOC.get(str(cement_category or "CPC40").strip().upper(), 96.0)
    air_corr = max(0.40, 1.0 - 0.05 * max(0.0, air_pct - 1.5))
    wc_clamped = max(0.0, float(wc))
    exp_arg = wc_clamped * math.log(8.5)
    fcm_cement = 0.0 if exp_arg > 700.0 else (k_val * math.exp(-exp_arg))
    fcm_achieved = fcm_cement * 1.20 * air_corr
    fc_achieved = max(0.0, fcm_achieved - 1.65 * std_dev_s)
    return {
        "k": float(k_val),
        "airCorrection": float(round_safe(air_corr, 4) or 0.4),
        "fcmMpa": float(round_safe(fcm_achieved, 2) or 0.0),
        "fcMpa": float(round_safe(fc_achieved, 2) or 0.0),
    }


def evaluar_exigencias_normativas(
    norma: str,
    clases_exposicion: Optional[list[str]],
    target_fck: Optional[float] = None,
    allow_below_min_cement: bool = False,
    tipo_hormigon: str = "armado",
) -> tuple[dict[str, Any], list[str]]:
    """
    Combina todas las clases de exposición activas devolviendo la envolvente más exigente:
    - min(max_wc)
    - max(min_cement)
    - max(min_fck)
    - max(min_air)
    """
    normalized, errors = validar_clases_exposicion(norma, clases_exposicion)
    if errors:
        return {}, errors

    if not normalized:
        normalized = ["A1"] if norma == "CIRSOC_201" else ["X0"]

    table = CIRSOC_EXPOSURE_TABLE if norma == "CIRSOC_201" else CODE_21_EXPOSURE_TABLE
    entries = [table[c] for c in normalized]
    kind = str(tipo_hormigon or "armado").strip().lower()
    if kind not in {"simple", "armado", "pretensado"}:
        kind = "armado"

    if norma == "CIRSOC_201":
        max_wc = min(float(e.get(kind, e)["maxWc"]) for e in entries)
        min_cement = max(float(e.get(kind, e)["minCement"]) for e in entries)
        min_fck = max(float(e.get(kind, e)["minFck"]) for e in entries)
    else:
        max_wc = min(float(e["maxWc"]) for e in entries)
        min_cement = max(float(e["minCement"]) for e in entries)
        min_fck = max(float(e["minFck"]) for e in entries)

    air_reqs = [float(e["minAir"]) for e in entries if e["minAir"] is not None]
    min_air = max(air_reqs) if air_reqs else (1.0 if norma == "CIRSOC_201" else 0.0)

    if norma == "CIRSOC_201":
        if not allow_below_min_cement and kind != "simple":
            min_cement = max(min_cement, CIRSOC_LIMITS["minCementGeneralArmadoPretKgM3"])
        if allow_below_min_cement:
            min_cement = 150.0

    result = {
        "norma": norma,
        "tipoHormigon": kind if norma == "CIRSOC_201" else None,
        "clasesExposicion": normalized,
        "maxWc": float(round_safe(max_wc, 4) or max_wc),
        "minCementKgM3": float(round_safe(min_cement, 2) or min_cement),
        "maxCementKgM3": (
            CODE_21_LIMITS["maxCementKgM3"]
            if norma == "CODE_21_UNE"
            else CIRSOC_LIMITS["maxCementicioTermicoKgM3"]
        ),
        "minFckMpa": float(round_safe(min_fck, 2) or min_fck),
        "minAirPct": float(round_safe(min_air, 2) or 0.0),
        "maxAdditivesPct": CODE_21_LIMITS["maxAdditivesPct"] if norma == "CODE_21_UNE" else None,
        "maxAdditionsPct": CODE_21_LIMITS["maxAdditionsPct"] if norma == "CODE_21_UNE" else None,
        "maxSilicaFumePct": CODE_21_LIMITS["maxSilicaFumePct"] if norma == "CODE_21_UNE" else None,
    }
    return result, []


def obtener_catalogo_normas() -> dict[str, Any]:
    """Expone las tablas normativas completas para GET /api/hormigon/normas."""
    return {
        "CIRSOC_201": {
            "nombre": "CIRSOC 200-24 / 201-25 (Argentina)",
            "serieTamicesDefault": "ASTM",
            "volumenFrescoBaseDm3": 1000.0,
            "cementosK": CEMENT_K_CIRSOC,
            "formulaAbrams": "f'cm = (K / 8.5^(a/c)) * 1.20 * max(0.40, 1 - 0.05 * max(0, Aire - 1.5))",
            "desviacionEstandarS": 4.0,
            "cementoMinimoEstructuralKgM3": CIRSOC_LIMITS["minCementGeneralArmadoPretKgM3"],
            "cementoMaximoTermicoKgM3": CIRSOC_LIMITS["maxCementicioTermicoKgM3"],
            "pulverulentoTabla44": CIRSOC_LIMITS["pulverulentoTabla44KgM3"],
            "clasesExposicion": CIRSOC_EXPOSURE_TABLE,
        },
        "CODE_21_UNE": {
            "nombre": "Código Estructural 2021 / UNE (España)",
            "serieTamicesDefault": "UNE",
            "volumenFrescoBaseDm3": CODE_21_LIMITS["volumenFrescoBaseDm3"],
            "limites": CODE_21_LIMITS,
            "combinacionClases": "Envolvente más exigente: min(max_wc), max(min_cement), max(min_fck), max(min_air)",
            "clasesExposicion": CODE_21_EXPOSURE_TABLE,
        },
    }
