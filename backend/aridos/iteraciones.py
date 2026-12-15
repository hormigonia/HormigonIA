"""
Consolidación estadística de iteraciones (réplicas) por lote de árido
y semáforo de homogeneidad del acopio (mean, median, trimmed, conservative, latest).
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .fisicas import evaluar_fisicas
from .granulometria import analizar_granulometria
from .mecanica import evaluar_mecanica
from .quimica import evaluar_quimica
from .validators import make_result, round_safe

MODELOS_ESTADISTICOS = {"mean", "median", "trimmed", "conservative", "latest"}


def _sample_mean_std(values: list[float]) -> tuple[float, float]:
    if not values:
        return 0.0, 0.0
    mean = sum(values) / len(values)
    if len(values) < 2:
        return mean, 0.0
    var = sum((v - mean) ** 2 for v in values) / (len(values) - 1)
    return mean, math.sqrt(max(0.0, var))


def _compute_stat_value(values: list[float], model: str = "mean", conservative_dir: str = "mean") -> Optional[float]:
    if not values:
        return None
    if len(values) == 1 or model == "latest":
        return values[-1]
    sorted_vals = sorted(values)
    n = len(sorted_vals)
    if model == "median":
        mid = n // 2
        return sorted_vals[mid] if (n % 2 == 1) else ((sorted_vals[mid - 1] + sorted_vals[mid]) / 2.0)
    if model == "trimmed":
        if n >= 4:
            return _sample_mean_std(sorted_vals[1:-1])[0]
        mean, std = _sample_mean_std(sorted_vals)
        if std <= 1e-9:
            return mean
        filtered = [v for v in sorted_vals if abs(v - mean) <= 1.35 * std]
        return _sample_mean_std(filtered)[0] if filtered else mean

    mean, std = _sample_mean_std(values)
    if model == "conservative":
        if conservative_dir == "high":
            return mean + 1.28 * std
        if conservative_dir == "low":
            return max(0.0, mean - 1.28 * std)
    return mean


def _eval_replica(replica: dict[str, Any], tipo_arido: str, origen_arido: str, norma: str, tipo_hormigon: str) -> tuple[Optional[dict[str, Any]], list[str]]:
    errors: list[str] = []
    fis_in = {**replica, "tipoArido": tipo_arido, "origenArido": origen_arido}
    mec_in = {**replica, "tipoArido": tipo_arido}
    qm_in = {**replica, "tipoArido": tipo_arido, "tipoHormigon": tipo_hormigon}

    gran_res = None
    if replica.get("tamices") or replica.get("tamicesMap"):
        gran_res = analizar_granulometria(
            {
                "norma": replica.get("sieveStandard") or norma,
                "tipoArido": tipo_arido,
                "tamices": replica.get("tamices"),
                "tamicesMap": replica.get("tamicesMap"),
            }
        )
        if not gran_res["ok"]:
            errors.extend(gran_res["errors"])
            return None, errors
        fis_in["mfArena"] = gran_res["data"].get("mf")
        if gran_res["data"].get("pasanteFinosPct") is not None:
            qm_in["pasanteFinosGranulometriaPct"] = gran_res["data"]["pasanteFinosPct"]

    fis_res = evaluar_fisicas(fis_in)
    if not fis_res["ok"]:
        errors.extend(fis_res["errors"])
    mec_res = evaluar_mecanica(mec_in)
    if not mec_res["ok"]:
        errors.extend(mec_res["errors"])
    qm_res = evaluar_quimica(qm_in)
    if not qm_res["ok"]:
        errors.extend(qm_res["errors"])

    if errors:
        return None, errors

    return {
        "fisicas": fis_res["data"],
        "mecanica": mec_res["data"],
        "granulometria": gran_res["data"] if gran_res else {"ensayado": False, "mf": None},
        "quimica": qm_res["data"],
    }, []


def consolidar_iteraciones(payload: dict[str, Any]) -> dict[str, Any]:
    """Consolida N réplicas de un mismo lote y evalúa su homogeneidad."""
    data = payload or {}
    iteraciones = data.get("iteraciones")
    if not isinstance(iteraciones, list) or len(iteraciones) == 0:
        return make_result(False, None, ["Debe enviar al menos una iteración para consolidar."])

    modelo = str(data.get("modeloEstadistico") or data.get("statModel") or "mean").strip().lower()
    if modelo not in MODELOS_ESTADISTICOS:
        return make_result(False, None, [f"Modelo estadístico inválido: '{modelo}'."])

    tipo_arido = str(data.get("tipoArido") or "arena").strip().lower()
    origen_arido = str(data.get("origenArido") or "rodado_rio").strip().lower()
    norma = str(data.get("norma") or "ASTM").strip().upper()
    tipo_hormigon = str(data.get("tipoHormigon") or "armado").strip().lower()

    activas = [it for it in iteraciones if isinstance(it, dict) and it.get("active", True) is not False]
    if not activas:
        return make_result(False, None, ["Debe quedar al menos 1 iteración activa en el lote."])

    evals: list[dict[str, Any]] = []
    for idx, it in enumerate(activas):
        ev, errs = _eval_replica(it, tipo_arido, origen_arido, norma, tipo_hormigon)
        if errs or ev is None:
            return make_result(False, None, [f"Iteración #{idx + 1}: {e}" for e in errs])
        evals.append(ev)

    def pick(section: str, key: str, direction: str) -> Optional[float]:
        vals = []
        for ev in evals:
            v = (ev.get(section) or {}).get(key)
            if v is not None:
                vals.append(float(v))
        return _compute_stat_value(vals, modelo, direction)

    rho_conj = pick("fisicas", "rhoConjKgDm3", "mean")
    rho_rel = pick("fisicas", "rhoRelGCm3", "mean")
    humedad = pick("fisicas", "humedadPct", "high")
    absorcion = pick("fisicas", "absCoefPct", "high")
    mf = pick("granulometria", "mf", "mean")
    la = pick("mecanica", "laCoefPct", "high")
    lajas = pick("mecanica", "iLajasPct", "high")
    cf = pick("mecanica", "cf", "low")
    sanidad = pick("mecanica", "sandDurabilityLossPct", "high")
    mortero = pick("mecanica", "sandMortarRatioPct", "low")
    finos = pick("quimica", "finosPct", "high")
    ea = pick("quimica", "eaPct", "low")
    cloruros = pick("quimica", "clorurosPct", "high")
    sulfatos = pick("quimica", "sulfatosSo3Pct", "high")
    delta_s = pick("quimica", "deltaSPiritasPct", "high")

    coef_aporte = (rho_conj / rho_rel) if (rho_conj is not None and rho_rel is not None and rho_rel > 0) else None
    oquedad = (((rho_rel - rho_conj) / rho_rel) * 100.0) if (rho_conj is not None and rho_rel is not None and rho_rel >= rho_conj and rho_rel > 0) else None
    humedad_equiv = (rho_conj * 1000.0 * (humedad / 100.0)) if (rho_conj is not None and humedad is not None) else None

    # Semáforo de homogeneidad
    max_cv = 0.0
    mf_std = 0.0
    if len(evals) >= 2:
        cv_targets = [
            ("fisicas", "rhoConjKgDm3"),
            ("fisicas", "rhoRelGCm3"),
            ("fisicas", "absCoefPct"),
            ("mecanica", "laCoefPct"),
            ("quimica", "eaPct"),
            ("quimica", "finosPct"),
        ]
        for sec, k in cv_targets:
            vals = [float(ev[sec][k]) for ev in evals if (ev.get(sec) or {}).get(k) is not None]
            if len(vals) >= 2:
                m_v, s_v = _sample_mean_std(vals)
                if m_v > 0.05:
                    max_cv = max(max_cv, (s_v / m_v) * 100.0)

        mf_vals = [float(ev["granulometria"]["mf"]) for ev in evals if (ev.get("granulometria") or {}).get("mf") is not None]
        if len(mf_vals) >= 2:
            mf_std = _sample_mean_std(mf_vals)[1]

    if len(evals) < 2:
        nivel = "single"
        etiqueta = "1 ensayo registrado"
    elif max_cv <= 8.0 and mf_std <= 0.15:
        nivel = "ok"
        etiqueta = f"Homogéneo (CV máx {round_safe(max_cv, 1)}% · s(MF)={round_safe(mf_std, 2)})"
    elif max_cv <= 18.0 and mf_std <= 0.30:
        nivel = "warn"
        etiqueta = f"Variabilidad moderada (CV máx {round_safe(max_cv, 1)}% · s(MF)={round_safe(mf_std, 2)})"
    else:
        nivel = "bad"
        etiqueta = f"Heterogéneo: revisar acopio (CV máx {round_safe(max_cv, 1)}% · s(MF)={round_safe(mf_std, 2)})"

    warnings = []
    if nivel == "bad":
        warnings.append(f"Alta dispersión entre réplicas ({etiqueta}). Se recomienda verificar muestreo y acopio.")

    return make_result(
        True,
        {
            "modeloEstadistico": modelo,
            "consolidado": {
                "rhoConjKgDm3": round_safe(rho_conj, 4),
                "densBulkKgM3": round_safe(rho_conj * 1000.0, 2) if rho_conj is not None else None,
                "rhoRelGCm3": round_safe(rho_rel, 4),
                "oquedadPct": round_safe(oquedad, 2),
                "coefAporte": round_safe(coef_aporte, 4),
                "humedadPct": round_safe(humedad, 2),
                "humedadEquivKgM3": round_safe(humedad_equiv, 2),
                "absCoefPct": round_safe(absorcion, 2),
                "mf": round_safe(mf, 2),
                "laCoefPct": round_safe(la, 2),
                "iLajasPct": round_safe(lajas, 2),
                "cf": round_safe(cf, 4),
                "sandDurabilityLossPct": round_safe(sanidad, 2),
                "sandMortarRatioPct": round_safe(mortero, 2),
                "finosPct": round_safe(finos, 2),
                "eaPct": round_safe(ea, 2),
                "clorurosPct": round_safe(cloruros, 3),
                "sulfatosSo3Pct": round_safe(sulfatos, 2),
                "deltaSPiritasPct": round_safe(delta_s, 3),
            },
            "homogeneidad": {
                "nivel": nivel,
                "etiqueta": etiqueta,
                "activeCount": len(evals),
                "totalCount": len(iteraciones),
                "maxCV": round_safe(max_cv, 1),
                "mfStd": round_safe(mf_std, 2),
            },
        },
        [],
        warnings,
    )
