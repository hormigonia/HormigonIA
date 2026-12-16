"""Carga única en memoria (@lru_cache) de benchmarks EPD e IRAM 50000 y árboles GB de Yeh."""

from __future__ import annotations

from functools import lru_cache
import json
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).resolve().parent / "data"

DEFAULT_UNIT_COSTS_ARS: dict[str, float] = {
    "cemento": 210.0,
    "escoria": 95.0,
    "ceniza_volante": 75.0,
    "humo_silice": 450.0,
    "agua": 1.5,
    "superplastificante": 2800.0,
    "agregado_grueso": 24.0,
    "agregado_fino": 22.0,
}


@lru_cache(maxsize=1)
def get_epd_benchmarks_data() -> dict[str, Any]:
    path = DATA_DIR / "epd_carbon_benchmarks_iram.json"
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


@lru_cache(maxsize=1)
def get_yeh_gb_model_data() -> dict[str, Any]:
    path = DATA_DIR / "modelo_gb_yeh.json"
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def obtener_catalogos_optimizacion() -> dict[str, Any]:
    epd = get_epd_benchmarks_data()
    yeh = get_yeh_gb_model_data()
    return {
        "metadataEpd": epd.get("metadata", {}),
        "desgloseEtapasMediana": epd.get("desglose_etapas_mediana", {}),
        "cementosIram50000": epd.get("cementos_iram_50000", []),
        "factoresMaterialesA1": epd.get("factores_materiales_a1_kg_co2_por_kg", {}),
        "perfilesTransporte": epd.get("perfiles_transporte_a2_a3", {}),
        "benchmarksEpd": epd.get("por_clase_resistencia", []),
        "impactoAdiciones4000psi": epd.get("impacto_adiciones_4000psi", []),
        "mlDominioYeh": {
            "n_samples_unique": yeh.get("n_samples_unique", 0),
            "nota_dominio": yeh.get("metadata", {}).get("nota_dominio", ""),
            "feature_bounds": yeh.get("feature_bounds", {}),
            "feature_importances": yeh.get("feature_importances", {}),
        },
        "costosDefault": dict(DEFAULT_UNIT_COSTS_ARS),
    }
