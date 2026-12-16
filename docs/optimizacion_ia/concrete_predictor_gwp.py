"""
concrete_predictor_gwp.py
-------------------------
Predictor de resistencia a la compresión (MPa) y evaluador de huella de carbono (GWP A1-A3)
frente a benchmarks reales de 35.755 EPD de hormigón estructural a 28 días.

Requisitos:
    pip install pandas numpy scikit-learn openpyxl xlrd joblib
"""

import json
import os
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor

DEFAULT_DATASET = "Concrete_Data.xls"
DEFAULT_BENCHMARKS = "epd_carbon_benchmarks.json"
DEFAULT_MODEL_CACHE = "modelo_resistencia_gb.joblib"

# Factores aproximados de referencia (kg CO2-eq / kg de material) + A2-A3 fijo
DEFAULT_EMISSION_FACTORS = {
    "cemento": 0.85,
    "escoria": 0.08,
    "ceniza_volante": 0.02,
    "agua": 0.001,
    "superplastificante": 1.50,
    "agregado_grueso": 0.008,
    "agregado_fino": 0.005,
    "transporte_y_planta_a2_a3_fijo_m3": 35.0,
}

FEATURE_COLS = [
    "Cemento",
    "Escoria",
    "Ceniza_Volante",
    "Agua",
    "Superplastificante",
    "Agregado_Grueso",
    "Agregado_Fino",
    "Edad_dias",
    "Ligante_Total",
    "Relacion_a_ligante",
    "Relacion_a_c",
]


def _add_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["Ligante_Total"] = df["Cemento"] + df["Escoria"] + df["Ceniza_Volante"]
    df["Relacion_a_ligante"] = df["Agua"] / np.maximum(df["Ligante_Total"], 1e-6)
    df["Relacion_a_c"] = df["Agua"] / np.maximum(df["Cemento"], 1e-6)
    return df[FEATURE_COLS]


def cargar_o_entrenar_modelo(
    dataset_path: str = DEFAULT_DATASET,
    cache_path: str = DEFAULT_MODEL_CACHE,
    forzar_reentrenamiento: bool = False,
) -> GradientBoostingRegressor:
    """Carga el modelo cacheado o entrena Gradient Boosting desde Concrete_Data.xls."""
    if not forzar_reentrenamiento and os.path.exists(cache_path):
        return joblib.load(cache_path)

    xls = pd.ExcelFile(dataset_path)
    df = pd.read_excel(xls, sheet_name=xls.sheet_names[0]).drop_duplicates().reset_index(drop=True)
    df.columns = [
        "Cemento",
        "Escoria",
        "Ceniza_Volante",
        "Agua",
        "Superplastificante",
        "Agregado_Grueso",
        "Agregado_Fino",
        "Edad_dias",
        "Resistencia_MPa",
    ]

    X = _add_features(df)
    y = df["Resistencia_MPa"]

    model = GradientBoostingRegressor(
        n_estimators=300,
        learning_rate=0.1,
        max_depth=4,
        random_state=42,
    )
    model.fit(X, y)
    joblib.dump(model, cache_path)
    return model


def cargar_benchmarks(json_path: str = DEFAULT_BENCHMARKS) -> dict:
    with open(json_path, "r", encoding="utf-8") as f:
        return json.load(f)


def asignar_clase_resistencia(mpa_28d: float, benchmarks: dict) -> dict:
    clases = benchmarks["por_clase_resistencia"]
    for c in clases:
        if c["mpa_min"] <= mpa_28d < c["mpa_max"]:
            return c
    return clases[0] if mpa_28d < clases[0]["mpa_min"] else clases[-1]


def estimar_gwp_desde_dosificacion(
    cemento: float,
    escoria: float,
    ceniza_volante: float,
    agua: float,
    superplastificante: float,
    agregado_grueso: float,
    agregado_fino: float,
    factores: dict | None = None,
) -> float:
    """Estima GWP A1-A3 (kg CO2-eq/m3) usando factores de emisión típicos si no se cuenta con EPD propia."""
    f = factores or DEFAULT_EMISSION_FACTORS
    gwp_a1 = (
        cemento * f["cemento"]
        + escoria * f["escoria"]
        + ceniza_volante * f["ceniza_volante"]
        + agua * f["agua"]
        + superplastificante * f["superplastificante"]
        + agregado_grueso * f["agregado_grueso"]
        + agregado_fino * f["agregado_fino"]
    )
    return round(gwp_a1 + f["transporte_y_planta_a2_a3_fijo_m3"], 1)


def clasificar_posicion_carbono(gwp: float, bench_clase: dict) -> str:
    if gwp <= bench_clase["bajo_carbono_p20_gwp"]:
        return "Bajo carbono (<= P20)"
    if gwp <= bench_clase["mediana_p50_gwp"]:
        return "Mejor que la mediana (P20–P50)"
    if gwp <= bench_clase["alto_carbono_p80_gwp"]:
        return "Por encima de la mediana (P50–P80)"
    return "Alto carbono (> P80)"


def evaluar_dosificacion(
    cemento: float,
    escoria: float,
    ceniza_volante: float,
    agua: float,
    superplastificante: float,
    agregado_grueso: float,
    agregado_fino: float,
    edad_dias: float = 28.0,
    gwp_real_planta: float | None = None,
    modelo: GradientBoostingRegressor | None = None,
    benchmarks: dict | None = None,
) -> dict:
    """
    Evalúa una dosificación (en kg/m3) devolviendo:
    - Resistencia estimada (MPa) a la edad indicada y a 28 días
    - Relaciones a/c y a/ligante
    - Clase estructural equivalente (H-17 a H-50+)
    - GWP estimado (o real de planta) y posición frente al benchmark EPD
    """
    modelo = modelo or cargar_o_entrenar_modelo()
    benchmarks = benchmarks or cargar_benchmarks()

    base = {
        "Cemento": cemento,
        "Escoria": escoria,
        "Ceniza_Volante": ceniza_volante,
        "Agua": agua,
        "Superplastificante": superplastificante,
        "Agregado_Grueso": agregado_grueso,
        "Agregado_Fino": agregado_fino,
    }

    row_edad = _add_features(pd.DataFrame([{**base, "Edad_dias": edad_dias}]))
    row_28d = _add_features(pd.DataFrame([{**base, "Edad_dias": 28.0}]))

    mpa_edad = float(modelo.predict(row_edad)[0])
    mpa_28d = float(modelo.predict(row_28d)[0])

    ligante_total = cemento + escoria + ceniza_volante
    clase_info = asignar_clase_resistencia(mpa_28d, benchmarks)

    factores = benchmarks.get("factores_emision_referencia_kg_co2_por_kg", DEFAULT_EMISSION_FACTORS)
    gwp_valor = (
        round(float(gwp_real_planta), 1)
        if gwp_real_planta is not None
        else estimar_gwp_desde_dosificacion(
            cemento, escoria, ceniza_volante, agua,
            superplastificante, agregado_grueso, agregado_fino, factores
        )
    )

    mediana = clase_info["mediana_p50_gwp"]
    diff_pct = round((gwp_valor - mediana) / mediana * 100, 1)

    return {
        "edad_evaluada_dias": edad_dias,
        "resistencia_estimada_mpa": round(mpa_edad, 2),
        "resistencia_28d_estimada_mpa": round(mpa_28d, 2),
        "ligante_total_kg_m3": round(ligante_total, 1),
        "relacion_a_c": round(agua / max(cemento, 1e-6), 3),
        "relacion_a_ligante": round(agua / max(ligante_total, 1e-6), 3),
        "clase_equivalente": clase_info["clase"],
        "gwp_origen": "EPD/Planta" if gwp_real_planta is not None else "Estimado por factores típicos",
        "gwp_kg_co2_m3": gwp_valor,
        "intensidad_kg_co2_por_mpa": round(gwp_valor / max(mpa_28d, 1e-6), 2),
        "benchmark_p20_bajo_carbono": clase_info["bajo_carbono_p20_gwp"],
        "benchmark_p50_mediana": mediana,
        "benchmark_p80_alto_carbono": clase_info["alto_carbono_p80_gwp"],
        "diferencia_vs_mediana_pct": diff_pct,
        "posicion_carbono": clasificar_posicion_carbono(gwp_valor, clase_info),
    }


if __name__ == "__main__":
    modelo = cargar_o_entrenar_modelo()
    benchmarks = cargar_benchmarks()

    ejemplos = [
        (
            "Mezcla A — H-30 convencional (Solo OPC)",
            dict(
                cemento=360, escoria=0, ceniza_volante=0,
                agua=180, superplastificante=3.0,
                agregado_grueso=1020, agregado_fino=780, edad_dias=28
            ),
        ),
        (
            "Mezcla B — H-30/H-35 optimizada (Con Escoria + Ceniza Volante)",
            dict(
                cemento=230, escoria=90, ceniza_volante=60,
                agua=165, superplastificante=6.5,
                agregado_grueso=1010, agregado_fino=775, edad_dias=28
            ),
        ),
    ]

    for nombre, params in ejemplos:
        res = evaluar_dosificacion(**params, modelo=modelo, benchmarks=benchmarks)
        print(f"\n=== {nombre} ===")
        print(f"  Resistencia estimada (28d): {res['resistencia_28d_estimada_mpa']} MPa -> Clase {res['clase_equivalente']}")
        print(f"  Relación a/c: {res['relacion_a_c']} | a/ligante: {res['relacion_a_ligante']}")
        print(f"  GWP estimado (A1–A3):       {res['gwp_kg_co2_m3']} kg CO2-eq/m3 ({res['intensidad_kg_co2_por_mpa']} kg CO2/MPa)")
        print(f"  Benchmark {res['clase_equivalente']}:           P20={res['benchmark_p20_bajo_carbono']} | Mediana={res['benchmark_p50_mediana']} | P80={res['benchmark_p80_alto_carbono']}")
        print(f"  Posición de carbono:        {res['posicion_carbono']} ({res['diferencia_vs_mediana_pct']:+.1f}% vs mediana)")
