"""
Script offline reproducible para entrenar el modelo GradientBoostingRegressor
sobre Concrete_Data.xls (1.005 mezclas únicas) y exportar sus 300 árboles a JSON
para inferencia exacta en Python puro dentro de Vercel (< 250 MB).

Uso:
    uv run --with scikit-learn --with pandas --with xlrd python scripts/export_yeh_gb_trees.py
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor

ROOT_DIR = Path(__file__).resolve().parents[1]
DATASET_PATH = ROOT_DIR / "docs" / "optimizacion_ia" / "Data" / "Concrete_Data.xls"
OUTPUT_PATH = ROOT_DIR / "backend" / "optimizacion" / "data" / "modelo_gb_yeh.json"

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


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["Ligante_Total"] = df["Cemento"] + df["Escoria"] + df["Ceniza_Volante"]
    df["Relacion_a_ligante"] = df["Agua"] / np.maximum(df["Ligante_Total"], 1e-6)
    df["Relacion_a_c"] = df["Agua"] / np.maximum(df["Cemento"], 1e-6)
    return df[FEATURE_COLS]


def eval_pure_python_trees(features: list[float], model_data: dict) -> float:
    pred = float(model_data["base_score"])
    lr = float(model_data["learning_rate"])
    for nodes in model_data["trees"]:
        idx = 0
        while True:
            feat_idx, thresh, left, right, val = nodes[idx]
            if feat_idx < 0:
                pred += lr * float(val)
                break
            idx = left if features[feat_idx] <= thresh else right
    return pred


def main() -> None:
    if not DATASET_PATH.exists():
        raise FileNotFoundError(f"No se encontró el dataset: {DATASET_PATH}")

    xls = pd.ExcelFile(DATASET_PATH)
    df = pd.read_excel(xls, sheet_name=xls.sheet_names[0]).drop_duplicates().reset_index(drop=True)
    if len(df.columns) != 9:
        raise ValueError(f"Se esperaban 9 columnas y llegaron {len(df.columns)}: {list(df.columns)}")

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

    X = add_features(df)
    y = df["Resistencia_MPa"]

    model = GradientBoostingRegressor(
        n_estimators=300,
        learning_rate=0.1,
        max_depth=4,
        random_state=42,
    )
    model.fit(X, y)

    feature_bounds = {}
    for col in FEATURE_COLS:
        feature_bounds[col] = {
            "min": round(float(X[col].min()), 4),
            "max": round(float(X[col].max()), 4),
            "mean": round(float(X[col].mean()), 4),
        }

    feature_importances = {
        col: round(float(imp), 4)
        for col, imp in zip(FEATURE_COLS, model.feature_importances_)
    }

    trees_exported: list[list[list[int | float]]] = []
    for estimator in model.estimators_.ravel():
        tree = estimator.tree_
        nodes: list[list[int | float]] = []
        for i in range(tree.node_count):
            feat_idx = int(tree.feature[i])
            if feat_idx < 0:
                nodes.append([
                    -2,
                    0.0,
                    -1,
                    -1,
                    round(float(tree.value[i].ravel()[0]), 8),
                ])
            else:
                nodes.append([
                    feat_idx,
                    round(float(tree.threshold[i]), 8),
                    int(tree.children_left[i]),
                    int(tree.children_right[i]),
                    0.0,
                ])
        trees_exported.append(nodes)

    model_data = {
        "metadata": {
            "fuente": "Concrete_Data.xls (Prof. I-Cheng Yeh, UCI)",
            "modelo": "GradientBoostingRegressor(n_estimators=300, learning_rate=0.1, max_depth=4, random_state=42)",
            "nota_dominio": "Entrenado con cemento Portland, escoria y ceniza volante (sin LC3 ni humo de silice).",
        },
        "n_samples_unique": int(len(df)),
        "feature_names": FEATURE_COLS,
        "feature_bounds": feature_bounds,
        "feature_importances": feature_importances,
        "base_score": round(float(model.init_.constant_.ravel()[0]), 8),
        "learning_rate": float(model.learning_rate),
        "trees": trees_exported,
    }

    # Verify exact parity against scikit-learn across all 1005 samples and reference mixes A & B
    sk_preds = model.predict(X)
    max_diff = 0.0
    for row_vals, sk_pred in zip(X.to_numpy().tolist(), sk_preds):
        py_pred = eval_pure_python_trees(row_vals, model_data)
        max_diff = max(max_diff, abs(float(sk_pred) - py_pred))

    test_df = add_features(pd.DataFrame([
        {
            "Cemento": 360.0, "Escoria": 0.0, "Ceniza_Volante": 0.0,
            "Agua": 180.0, "Superplastificante": 3.0,
            "Agregado_Grueso": 1020.0, "Agregado_Fino": 780.0, "Edad_dias": 28.0,
        },
        {
            "Cemento": 230.0, "Escoria": 90.0, "Ceniza_Volante": 60.0,
            "Agua": 165.0, "Superplastificante": 6.5,
            "Agregado_Grueso": 1010.0, "Agregado_Fino": 775.0, "Edad_dias": 28.0,
        },
    ]))
    sk_ab = model.predict(test_df)
    py_ab = [eval_pure_python_trees(r, model_data) for r in test_df.to_numpy().tolist()]
    max_ab_diff = max(abs(float(a) - b) for a, b in zip(sk_ab, py_ab))

    if max_diff > 1e-5 or max_ab_diff > 1e-5:
        raise RuntimeError(f"Paridad insuficiente: max_diff={max_diff}, max_ab_diff={max_ab_diff}")

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(model_data, f, ensure_ascii=False, separators=(",", ":"), allow_nan=False)

    size_kb = OUTPUT_PATH.stat().st_size / 1024.0
    print(f"Exportado {OUTPUT_PATH} ({size_kb:.1f} KB)")
    print(f"Muestras unicas: {len(df)} | Max diff 1005 filas: {max_diff:.2e} MPa | Max diff A/B: {max_ab_diff:.2e} MPa")
    print(f"Mezcla A sklearn={sk_ab[0]:.4f} py={py_ab[0]:.4f}")
    print(f"Mezcla B sklearn={sk_ab[1]:.4f} py={py_ab[1]:.4f}")


if __name__ == "__main__":
    main()
