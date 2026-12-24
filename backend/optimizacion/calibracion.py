"""Calibración estadística real (OLS / Ridge en Python puro + LOO-CV) sobre roturas de obra/planta."""

from __future__ import annotations

import math
from typing import Any

from .validators import is_valid_number, make_result


# Factores de madurez relativa respecto a 28 días (ACI 209 / fib)
_MATURITY_POINTS: list[tuple[float, float]] = [
    (3.0, 0.46),
    (7.0, 0.70),
    (14.0, 0.88),
    (28.0, 1.00),
    (56.0, 1.08),
    (90.0, 1.13),
]


def _factor_madurez_28d(edad_dias: float) -> float:
    """Interpola el factor de madurez f(t)/f(28) acotado en [0.30, 1.20]."""
    if edad_dias <= _MATURITY_POINTS[0][0]:
        return max(0.30, _MATURITY_POINTS[0][1] * (edad_dias / _MATURITY_POINTS[0][0]))
    if edad_dias >= _MATURITY_POINTS[-1][0]:
        return min(1.20, _MATURITY_POINTS[-1][1])
    for i in range(len(_MATURITY_POINTS) - 1):
        d0, f0 = _MATURITY_POINTS[i]
        d1, f1 = _MATURITY_POINTS[i + 1]
        if d0 <= edad_dias <= d1:
            t = (edad_dias - d0) / (d1 - d0)
            return max(0.30, min(1.20, f0 + t * (f1 - f0)))
    return 1.0


def _fit_abrams_ols_ridge(
    wcs: list[float],
    ys_log: list[float],
    ridge_lambda: float = 0.0,
) -> tuple[float, float] | None:
    """Ajusta ln(fcm_sin_aire) = ln(K) - b * wc mediante OLS/Ridge centrado."""
    n = len(wcs)
    if n < 2:
        return None
    x_mean = sum(wcs) / n
    y_mean = sum(ys_log) / n
    var_x = sum((x - x_mean) ** 2 for x in wcs)
    denom = var_x + ridge_lambda
    if denom <= 1e-12:
        return None
    cov_xy = sum((x - x_mean) * (y - y_mean) for x, y in zip(wcs, ys_log))
    slope = cov_xy / denom
    b_obra = -slope
    if not math.isfinite(b_obra) or b_obra <= 0.0:
        return None
    ln_k = y_mean + b_obra * x_mean
    if ln_k > 15.0:
        return None
    k_obra = math.exp(ln_k)
    if not math.isfinite(k_obra) or k_obra <= 0.0:
        return None
    return k_obra, b_obra


def calibrar_curva_planta(params: dict[str, Any]) -> dict[str, Any]:
    raw_muestras = params.get("muestras") or []
    ridge_lambda = float(params.get("ridge_lambda", 0.0) or 0.0)
    warnings: list[str] = []

    if ridge_lambda < 0.0 or not is_valid_number(ridge_lambda):
        return make_result(False, None, ["ridge_lambda debe ser un número >= 0."])

    valid_samples: list[dict[str, Any]] = []
    n_muestras_tempranas = 0
    for idx, item in enumerate(raw_muestras):
        wc = item.get("wc")
        fcm = item.get("fcm_28d")
        edad_raw = item.get("edad_dias", 28.0)
        edad = 28.0 if edad_raw is None else edad_raw
        aire = item.get("aire_pct", 1.5)
        if not is_valid_number(wc) or float(wc) <= 0.0 or float(wc) > 1.5:
            return make_result(False, None, [f"Muestra #{idx + 1}: relación a/c inválida (0 < wc <= 1.5)."])
        if not is_valid_number(fcm) or float(fcm) <= 0.0 or float(fcm) > 150.0:
            return make_result(False, None, [f"Muestra #{idx + 1}: fcm inválida (0 < fcm <= 150 MPa)."])
        if not is_valid_number(edad) or float(edad) < 1.0 or float(edad) > 365.0:
            return make_result(False, None, [f"Muestra #{idx + 1}: edad_dias inválida (1 <= edad_dias <= 365)."])
        if not is_valid_number(aire) or float(aire) < 0.0 or float(aire) > 25.0:
            return make_result(False, None, [f"Muestra #{idx + 1}: aire_pct inválido (0 <= aire <= 25%)."])

        edad_f = float(edad)
        f_edad = _factor_madurez_28d(edad_f)
        fcm_medida = float(fcm)
        fcm_eq_28d = min(150.0, fcm_medida / f_edad)
        if abs(edad_f - 28.0) > 0.5:
            n_muestras_tempranas += 1

        aire_f = float(aire)
        air_corr = max(0.40, 1.0 - 0.05 * max(0.0, aire_f - 1.5))
        valid_samples.append({
            "wc": float(wc),
            "fcm_medida": fcm_medida,
            "fcm_28d": fcm_eq_28d,
            "edad_dias": edad_f,
            "aire_pct": aire_f,
            "air_corr": air_corr,
            "y_log": math.log(fcm_eq_28d / air_corr),
            "cemento_kg": item.get("cemento_kg"),
            "etiqueta": item.get("etiqueta") or f"M-{idx + 1}",
        })

    if n_muestras_tempranas > 0:
        warnings.append(
            f"Se incluyeron {n_muestras_tempranas} rotura(s) a edad distinta de 28 días proyectadas a 28 d mediante factores de madurez ACI 209 / fib (7 d ÷ 0,70; 14 d ÷ 0,88) para agilizar la iteración en obra sin esperar los 28 días."
        )

    n = len(valid_samples)
    distinct_wcs = {round(s["wc"], 3) for s in valid_samples}
    wc_span = (max(s["wc"] for s in valid_samples) - min(s["wc"] for s in valid_samples)) if n else 0.0

    # Ajuste fino obligatorio: exigir >= 5 roturas y >= 2 relaciones a/c distintas (span >= 0.01)
    if n < 5 or len(distinct_wcs) < 2 or wc_span < 0.01:
        reasons = []
        if n < 5:
            reasons.append(f"se recibieron {n} roturas y se requieren al menos 5")
        if len(distinct_wcs) < 2 or wc_span < 0.01:
            reasons.append(
                f"solo hay {len(distinct_wcs)} relación(es) a/c distinta(s) (amplitud {wc_span:.3f}) y se requieren al menos 2 relaciones distintas con Δ(a/c) >= 0.01"
            )
        warnings.append(
            f"Calibración omitida: {' y '.join(reasons)} para ajustar K_obra, b_obra y LOO-CV sin sobreajuste."
        )
        return make_result(
            True,
            {
                "calibrado": False,
                "n_muestras": n,
                "n_muestras_tempranas": n_muestras_tempranas,
                "n_wc_distintos": len(distinct_wcs),
                "wc_min": round(min((s["wc"] for s in valid_samples), default=0.0), 3),
                "wc_max": round(max((s["wc"] for s in valid_samples), default=0.0), 3),
                "k_obra": None,
                "b_obra": None,
                "s_planta": None,
                "rmse_mpa": None,
                "mae_mpa": None,
                "r2": None,
                "loo_cv": None,
                "curva_ajustada": [],
                "residuos": [],
            },
            [],
            warnings,
        )

    wcs = [s["wc"] for s in valid_samples]
    ys_log = [s["y_log"] for s in valid_samples]
    fcms = [s["fcm_28d"] for s in valid_samples]

    fit = _fit_abrams_ols_ridge(wcs, ys_log, ridge_lambda=ridge_lambda)
    if fit is None:
        warnings.append(
            "Las muestras presentan tendencia física invertida (a/c mayor con igual o mayor resistencia) o colinealidad extrema; se mantiene la curva normativa estándar."
        )
        return make_result(
            True,
            {
                "calibrado": False,
                "n_muestras": n,
                "n_muestras_tempranas": n_muestras_tempranas,
                "n_wc_distintos": len(distinct_wcs),
                "wc_min": round(min(wcs), 3),
                "wc_max": round(max(wcs), 3),
                "k_obra": None,
                "b_obra": None,
                "s_planta": None,
                "rmse_mpa": None,
                "mae_mpa": None,
                "r2": None,
                "loo_cv": None,
                "curva_ajustada": [],
                "residuos": [],
            },
            [],
            warnings,
        )

    k_obra, b_obra = fit
    preds_mpa: list[float] = []
    residuos_detalle: list[dict[str, Any]] = []
    sq_errs = 0.0
    abs_errs = 0.0

    for s in valid_samples:
        pred = k_obra * math.exp(-b_obra * s["wc"]) * s["air_corr"]
        err = s["fcm_28d"] - pred
        preds_mpa.append(pred)
        sq_errs += err * err
        abs_errs += abs(err)
        residuos_detalle.append({
            "etiqueta": s["etiqueta"],
            "wc": round(s["wc"], 3),
            "edad_dias": round(s["edad_dias"], 1),
            "fcm_medida_mpa": round(s["fcm_medida"], 2),
            "fcm_observada_mpa": round(s["fcm_28d"], 2),
            "fcm_ajustada_mpa": round(pred, 2),
            "residuo_mpa": round(err, 2),
        })

    rmse_mpa = math.sqrt(sq_errs / n)
    mae_mpa = abs_errs / n
    s_planta = math.sqrt(sq_errs / max(1, n - 2))

    y_mpa_mean = sum(fcms) / n
    sst_mpa = sum((f - y_mpa_mean) ** 2 for f in fcms)
    r2_mpa = 1.0 - (sq_errs / sst_mpa) if sst_mpa > 1e-12 else 0.0

    # Leave-One-Out Cross Validation (LOO-CV)
    loo_sq_errs = 0.0
    loo_abs_errs = 0.0
    loo_valid_count = 0
    for i in range(n):
        sub_wcs = [wcs[j] for j in range(n) if j != i]
        sub_ys = [ys_log[j] for j in range(n) if j != i]
        sub_distinct = {round(w, 3) for w in sub_wcs}
        if len(sub_distinct) < 2:
            continue
        sub_fit = _fit_abrams_ols_ridge(sub_wcs, sub_ys, ridge_lambda=ridge_lambda)
        if sub_fit is None:
            continue
        k_sub, b_sub = sub_fit
        pred_loo = k_sub * math.exp(-b_sub * wcs[i]) * valid_samples[i]["air_corr"]
        err_loo = fcms[i] - pred_loo
        loo_sq_errs += err_loo * err_loo
        loo_abs_errs += abs(err_loo)
        loo_valid_count += 1

    loo_cv: dict[str, Any] | None = None
    if loo_valid_count > 0:
        loo_cv = {
            "n_evaluados": loo_valid_count,
            "rmse_mpa": round(math.sqrt(loo_sq_errs / loo_valid_count), 3),
            "mae_mpa": round(loo_abs_errs / loo_valid_count, 3),
        }
        if loo_valid_count < n:
            warnings.append(
                f"LOO-CV evaluado sobre {loo_valid_count} de {n} muestras (algunas particiones sin variabilidad suficiente en a/c)."
            )
    else:
        warnings.append("No se pudo completar LOO-CV por falta de dispersión en a/c al omitir muestras.")

    if n < 8:
        warnings.append(
            f"Calibración preliminar con {n} roturas: se recomienda acumular al menos 8 a 15 ensayos para estabilizar S_planta."
        )

    curva_ajustada = []
    for step in range(30, 76, 5):
        w_pt = round(step / 100.0, 2)
        f_pt = k_obra * math.exp(-b_obra * w_pt)
        curva_ajustada.append({
            "wc": w_pt,
            "fcm_mpa": round(f_pt, 2),
            "fc_mpa": round(max(0.0, f_pt - 1.65 * s_planta), 2),
        })

    data = {
        "calibrado": True,
        "metodo": "Ridge_OLS" if ridge_lambda > 0.0 else "OLS",
        "ridge_lambda": round(ridge_lambda, 4),
        "n_muestras": n,
        "n_muestras_tempranas": n_muestras_tempranas,
        "n_wc_distintos": len(distinct_wcs),
        "wc_min": round(min(wcs), 3),
        "wc_max": round(max(wcs), 3),
        "k_obra": round(k_obra, 3),
        "b_obra": round(b_obra, 4),
        "s_planta": round(s_planta, 3),
        "rmse_mpa": round(rmse_mpa, 3),
        "mae_mpa": round(mae_mpa, 3),
        "r2": round(r2_mpa, 4),
        "loo_cv": loo_cv,
        "zona_region": params.get("zona_region") or "",
        "cemento_iram": params.get("cemento_iram") or "",
        "curva_ajustada": curva_ajustada,
        "residuos": residuos_detalle,
    }
    return make_result(True, data, [], warnings)
