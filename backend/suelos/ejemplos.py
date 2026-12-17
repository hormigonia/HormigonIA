"""
Datasets de ejemplo oficiales (IRAM / ASTM / UNE / CTE) servidos por GET /api/suelos/ejemplos
para pruebas y el botón "Cargar ejemplo del ensayo" en la interfaz.
"""

from __future__ import annotations

from typing import Any

from .base_cte import AVISO_PRESIONES_ADMISIBLES, CONDICIONES_T3, PRESIONES_ADMISIBLES_CTE
from .granulometria import NORMAS_GRANULOMETRIA
from .proctor import PROCTOR_PRESETS
from .reconocimiento import DESCRIPCION_CONSTRUCCION
from .spt import SPT_ESPECIFICACION

EJEMPLO_BASE_CTE: dict[str, Any] = {
    "favorableT1": {
        "variabilidad": "baja",
        "cimentacionHabitual": "directa",
        "rellenoAntropicoEspesorM": 0,
        "pendienteGrados": 3,
    },
    "desfavorableT3ExpansivoSalino": {
        "suelosExpansivos": True,
        "presenciaSalesSolubles": True,
        "phSolucionSaturada": 6.1,
        "pendienteGrados": 8,
    },
}

EJEMPLO_FISICAS_REF: dict[str, Any] = {
    "diametroCm": 5,
    "alturaCm": 10,
    "psG": 365.75,
    "gammaSGcm3": 2.7,
}

EJEMPLO_ATTERBERG_ASTM: dict[str, Any] = {
    "metodoLL": "astm",
    "puntosLL": [
        {"golpes": 37, "humedadPct": 15},
        {"golpes": 28, "humedadPct": 22},
        {"golpes": 19, "humedadPct": 26},
        {"golpes": 13, "humedadPct": 33},
    ],
    "lpPct": 5.42,
    "humedadNaturalPct": 8.0,
}

EJEMPLO_ATTERBERG_LINEAL: dict[str, Any] = {
    "metodoLL": "lineal",
    "puntosLL": [
        {"golpes": 30, "humedadPct": 30},
        {"golpes": 17, "humedadPct": 45},
    ],
    "lpPct": 17.29,
    "humedadNaturalPct": 24.0,
}

EJEMPLO_GRANULOMETRIA_PARAMETROS: dict[str, Any] = {
    "norma": "UNE",
    "d10": 0.16,
    "d30": 1.25,
    "d60": 6.3,
    "gravaTotalPct": 54.0,
    "arenaTotalPct": 44.0,
    "finosPct": 2.0,
}

EJEMPLO_GRANULOMETRIA_TAMICES: dict[str, Any] = {
    "norma": "UNE",
    "tamices": [
        {"tamiz": "40 mm", "aberturaMm": 40, "pasantePct": 100},
        {"tamiz": "25 mm", "aberturaMm": 25, "pasantePct": 78},
        {"tamiz": "20 mm", "aberturaMm": 20, "pasantePct": 60.24},
        {"tamiz": "12.5 mm", "aberturaMm": 12.5, "pasantePct": 45.0},
        {"tamiz": "6.3 mm", "aberturaMm": 6.3, "pasantePct": 31.35},
        {"tamiz": "2.0 mm", "aberturaMm": 2.0, "pasantePct": 20.0},
        {"tamiz": "0.40 mm", "aberturaMm": 0.4, "pasantePct": 10.4},
        {"tamiz": "0.08 mm", "aberturaMm": 0.08, "pasantePct": 3.0},
    ],
}

EJEMPLO_RECONOCIMIENTO_C2_T1: dict[str, Any] = {
    "grupoTerreno": "T1",
    "tipoConstruccion": "C2",
    "superficiePlantaM2": 450,
    "nivelFreatico": False,
    "terrenoExcavable": True,
    "requiereSPT": True,
    "requiereMuestrasInalteradas": True,
}

EJEMPLO_SPT_REF: list[dict[str, Any]] = [
    {"profundidadM": 2.0, "n0_15": 3, "n15_30": 5, "n30_45": 6},
    {"profundidadM": 5.0, "n0_15": 10, "n15_30": 13, "n30_45": 16},
    {"profundidadM": 8.5, "n0_15": 12, "n15_30": 18, "n30_45": 21},
    {"profundidadM": 12.5, "n0_15": 20, "n15_30": 45, "n30_45": 51},
]

EJEMPLO_PROCTOR_REF: dict[str, Any] = {
    "opciones": {
        "preset": "UNE_NORMAL",
        "volumenMoldeCm3": 1000,
        "golpesPorCapa": 26,
        "capas": 3,
        "gammaSGcm3": 2.65,
    },
    "puntos": [
        {"pMoldeSueloAguaG": 6925, "pMoldeG": 5230, "humedadPct": 10.96},
        {"pMoldeSueloAguaG": 7060, "pMoldeG": 5230, "humedadPct": 12.5},
        {"pMoldeSueloAguaG": 7215, "pMoldeG": 5230, "humedadPct": 14.5},
        {"pMoldeSueloAguaG": 7205, "pMoldeG": 5230, "humedadPct": 16.5},
        {"pMoldeSueloAguaG": 7130, "pMoldeG": 5230, "humedadPct": 18.5},
    ],
    "controlObra": {
        "gammaDMaxGcm3": 1.75,
        "diametroCm": 6,
        "alturaCm": 10,
        "pNatG": 534.94,
        "perdidaAguaG": 63,
        "exigenciaPct": 95,
    },
}


def obtener_ejemplos_suelos() -> dict[str, Any]:
    return {
        "ejemplos": {
            "baseCte": EJEMPLO_BASE_CTE,
            "fisicas": EJEMPLO_FISICAS_REF,
            "atterbergAstm": EJEMPLO_ATTERBERG_ASTM,
            "atterbergLineal": EJEMPLO_ATTERBERG_LINEAL,
            "granulometriaParametros": EJEMPLO_GRANULOMETRIA_PARAMETROS,
            "granulometriaTamices": EJEMPLO_GRANULOMETRIA_TAMICES,
            "reconocimiento": EJEMPLO_RECONOCIMIENTO_C2_T1,
            "spt": {"lecturas": EJEMPLO_SPT_REF},
            "proctor": EJEMPLO_PROCTOR_REF,
        },
        "catalogos": {
            "condicionesT3": CONDICIONES_T3,
            "avisoPresiones": AVISO_PRESIONES_ADMISIBLES,
            "presionesAdmisibles": PRESIONES_ADMISIBLES_CTE,
            "normasGranulometria": NORMAS_GRANULOMETRIA,
            "tiposConstruccion": DESCRIPCION_CONSTRUCCION,
            "sptEspecificacion": SPT_ESPECIFICACION,
            "proctorPresets": PROCTOR_PRESETS,
        },
    }
