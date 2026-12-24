"""
Módulo 2: Límites de Atterberg, Carta de Plasticidad de Casagrande
e Índice de Consistencia (ASTM D4318 / IRAM 10501 / UNE-EN ISO 17892-12).
"""

from __future__ import annotations

import math
from typing import Any, Optional

from .validators import make_result, round_safe, to_finite_float


def _regresion_lineal(xs: list[float], ys: list[float]) -> Optional[dict[str, float]]:
    n = len(xs)
    if n < 2:
        return None
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n

    try:
        num = 0.0
        den = 0.0
        for x, y in zip(xs, ys):
            dx = x - mean_x
            num += dx * (y - mean_y)
            den += dx * dx

        if abs(den) < 1e-12 or not math.isfinite(num) or not math.isfinite(den):
            return None

        pendiente = num / den
        intercepto = mean_y - pendiente * mean_x

        ss_tot = sum((y - mean_y) ** 2 for y in ys)
        ss_res = sum((y - (intercepto + pendiente * x)) ** 2 for x, y in zip(xs, ys))
    except OverflowError:
        return None

    if not all(math.isfinite(v) for v in (pendiente, intercepto, ss_tot, ss_res)):
        return None
    r2 = 1.0 if ss_tot < 1e-12 else max(0.0, 1.0 - ss_res / ss_tot)

    return {"intercepto": intercepto, "pendiente": pendiente, "r2": r2}


def _resolver_humedad_recipiente(item: Any, idx_label: str) -> dict[str, Any]:
    if isinstance(item, dict):
        w_directa = to_finite_float(item.get("humedadPct"), None)
        p_rec = to_finite_float(item.get("pesoRecipiente"), None)
        p_hum = to_finite_float(item.get("pesoRecipienteHumedo"), None)
        p_sec = to_finite_float(item.get("pesoRecipienteSeco"), None)
    else:
        w_directa = to_finite_float(item, None)
        p_rec = p_hum = p_sec = None

    if w_directa is not None:
        if w_directa < 0:
            return {"error": f"{idx_label}: la humedad no puede ser negativa."}
        if w_directa > 500.0:
            return {"error": f"{idx_label}: la humedad supera el límite físico admisible (500%)."}
        return {"wPct": w_directa, "pwG": None, "psG": None}

    if p_rec is None or p_hum is None or p_sec is None:
        return {"error": f"{idx_label}: faltan pesadas de recipiente (tara, húmedo, seco) o humedad directa."}

    ps = p_sec - p_rec
    pw = p_hum - p_sec
    if ps <= 0:
        return {"error": f"{idx_label}: el peso de suelo seco (P_rec_sec - P_rec) debe ser mayor que cero."}
    if pw < 0:
        return {"error": f"{idx_label}: el peso de agua (P_rec_hum - P_rec_sec) no puede ser negativo."}

    w_calc = (pw / ps) * 100.0
    if not math.isfinite(w_calc) or w_calc > 500.0:
        return {"error": f"{idx_label}: la humedad supera el límite físico admisible (500%)."}

    return {"wPct": w_calc, "pwG": pw, "psG": ps}


def calcular_limite_plastico(determinaciones: Optional[list[Any]] = None) -> dict[str, Any]:
    if not isinstance(determinaciones, list) or len(determinaciones) == 0:
        return make_result(False, None, ["Debe ingresar al menos una determinación para el Límite Plástico (LP)."])

    errors: list[str] = []
    warnings: list[str] = []
    detalles: list[dict[str, Any]] = []

    for idx, item in enumerate(determinaciones):
        label = f"Determinación LP #{idx + 1}"
        resolved = _resolver_humedad_recipiente(item, label)
        if "error" in resolved:
            errors.append(resolved["error"])
        else:
            detalles.append({
                "indice": idx + 1,
                "pwG": round_safe(resolved["pwG"], 4) if resolved["pwG"] is not None else None,
                "psG": round_safe(resolved["psG"], 4) if resolved["psG"] is not None else None,
                "humedadPct": round_safe(resolved["wPct"], 4),
            })

    if errors:
        return make_result(False, None, errors, warnings)

    if len(detalles) < 3:
        warnings.append("Se recomienda realizar entre 3 y 5 determinaciones para el Límite Plástico.")

    lp_pct = sum(d["humedadPct"] for d in detalles) / len(detalles)
    return make_result(
        True,
        {
            "lpPct": round_safe(lp_pct, 4),
            "cantidadDeterminaciones": len(detalles),
            "detalles": detalles,
        },
        [],
        warnings,
    )


def calcular_limite_liquido(
    puntos: Optional[list[dict[str, Any]]] = None,
    metodo: str = "astm",
) -> dict[str, Any]:
    metodo_norm = str(metodo or "astm").strip().lower()
    if metodo_norm not in {"astm", "une", "lineal"}:
        return make_result(
            False,
            None,
            [f'Método de Límite Líquido no reconocido: "{metodo}". Use "astm", "une" o "lineal".'],
        )

    if not isinstance(puntos, list) or len(puntos) < 2:
        return make_result(
            False,
            None,
            ["Se requieren al menos 2 puntos válidos (golpes y humedad) para calcular el Límite Líquido (LL)."],
        )

    errors: list[str] = []
    warnings: list[str] = []
    limpios: list[dict[str, float]] = []

    for idx, pt in enumerate(puntos):
        label = f"Punto LL #{idx + 1}"
        if not isinstance(pt, dict):
            errors.append(f"{label}: formato de punto inválido.")
            continue
        golpes = to_finite_float(pt.get("golpes") if pt.get("golpes") is not None else pt.get("n"), None)
        if golpes is None or golpes < 1.0 or golpes > 500.0:
            errors.append(f"{label}: el número de golpes debe estar entre 1 y 500.")
            continue
        hum_res = _resolver_humedad_recipiente(pt, label)
        if "error" in hum_res:
            errors.append(hum_res["error"])
            continue
        if hum_res["wPct"] <= 0 or hum_res["wPct"] > 500.0:
            errors.append(f"{label}: la humedad debe estar entre > 0% y 500%.")
            continue
        limpios.append({"golpes": golpes, "humedadPct": hum_res["wPct"]})

    if errors:
        return make_result(False, None, errors, warnings)

    if len({p["golpes"] for p in limpios}) < 2:
        return make_result(
            False,
            None,
            ["Los puntos de Límite Líquido deben tener al menos dos valores distintos de golpes."],
        )

    if len(limpios) < 3:
        warnings.append("Se recomienda ensayar entre 3 y 5 puntos en la cuchara de Casagrande.")

    if not any(p["golpes"] < 25 for p in limpios) or not any(p["golpes"] > 25 for p in limpios):
        warnings.append("Conviene contar con puntos por encima y por debajo de 25 golpes para evitar extrapolación.")

    ns = [p["golpes"] for p in limpios]
    ws = [p["humedadPct"] for p in limpios]
    log_ns = [math.log10(n) for n in ns]
    log_ws = [math.log10(w) for w in ws]

    reg_astm = _regresion_lineal(log_ns, ws)
    reg_une = _regresion_lineal(log_ns, log_ws)
    reg_lineal = _regresion_lineal(ns, ws)

    ll_astm = (reg_astm["intercepto"] + reg_astm["pendiente"] * math.log10(25.0)) if reg_astm else None
    ll_une: Optional[float] = None
    if reg_une is not None:
        try:
            exp_val = reg_une["intercepto"] + reg_une["pendiente"] * math.log10(25.0)
            if math.isfinite(exp_val) and -50.0 <= exp_val <= 10.0:
                ll_une = 10.0 ** exp_val
        except OverflowError:
            ll_une = None
    ll_lineal = (reg_lineal["intercepto"] + reg_lineal["pendiente"] * 25.0) if reg_lineal else None

    reg_activa = reg_une if metodo_norm == "une" else (reg_lineal if metodo_norm == "lineal" else reg_astm)
    ll_activo = ll_une if metodo_norm == "une" else (ll_lineal if metodo_norm == "lineal" else ll_astm)

    if not reg_activa or ll_activo is None or not math.isfinite(ll_activo) or ll_activo <= 0 or ll_activo > 500.0:
        return make_result(
            False,
            None,
            ["No se pudo ajustar una curva de fluidez físicamente válida para el Límite Líquido (0 < LL <= 500%)."],
            warnings,
        )

    n_min = max(5, math.floor(min(ns) * 0.8))
    n_max = max(40, math.ceil(max(ns) * 1.15))
    curva_ajuste = []
    for i in range(17):
        n_val = n_min + ((n_max - n_min) * i) / 16.0
        w_pred = float("nan")
        if metodo_norm == "une" and reg_une is not None:
            try:
                exp_p = reg_une["intercepto"] + reg_une["pendiente"] * math.log10(n_val)
                if math.isfinite(exp_p) and -50.0 <= exp_p <= 10.0:
                    w_pred = 10.0 ** exp_p
            except OverflowError:
                w_pred = float("nan")
        elif metodo_norm == "lineal" and reg_lineal is not None:
            w_pred = reg_lineal["intercepto"] + reg_lineal["pendiente"] * n_val
        elif reg_astm is not None:
            w_pred = reg_astm["intercepto"] + reg_astm["pendiente"] * math.log10(n_val)
        if math.isfinite(w_pred) and w_pred > 0:
            curva_ajuste.append({"golpes": round_safe(n_val, 2), "humedadPct": round_safe(w_pred, 3)})

    return make_result(
        True,
        {
            "metodo": metodo_norm,
            "llPct": round_safe(ll_activo, 4),
            "pendiente": round_safe(reg_activa["pendiente"], 6),
            "intercepto": round_safe(reg_activa["intercepto"], 6),
            "r2": round_safe(reg_activa["r2"], 6),
            "comparativa": {
                "astm": round_safe(ll_astm, 4),
                "une": round_safe(ll_une, 4),
                "lineal": round_safe(ll_lineal, 4),
            },
            "puntosEnsayados": [
                {"golpes": round_safe(p["golpes"], 2), "humedadPct": round_safe(p["humedadPct"], 4)}
                for p in limpios
            ],
            "curvaAjuste": curva_ajuste,
        },
        [],
        warnings,
    )


def clasificar_casagrande(ll_pct: Any, ip_pct: Any) -> dict[str, Any]:
    ll = to_finite_float(ll_pct, None)
    ip = to_finite_float(ip_pct, None)
    if ll is None or ip is None or ll < 0 or ip < 0:
        return make_result(
            False,
            None,
            ["LL e IP deben ser números finitos no negativos para clasificar en la Carta de Casagrande."],
        )

    ip_linea_a = 0.73 * (ll - 20.0)
    if ip == 0:
        return make_result(
            True,
            {
                "simbolo": "ML / NP",
                "simboloBase": "ML",
                "descripcion": "Suelo no plástico (IP = 0)",
                "ipLineaA": round_safe(ip_linea_a, 3),
                "sobreLineaA": False,
                "zonaTransicionClMl": False,
            },
        )

    alta_plasticidad = ll >= 50.0
    sobre_linea_a = ip >= ip_linea_a
    zona_transicion = (not alta_plasticidad) and sobre_linea_a and (4.0 <= ip <= 7.0)

    if not alta_plasticidad:
        if sobre_linea_a:
            if zona_transicion:
                simbolo = "CL-ML"
                simbolo_base = "CL-ML"
                descripcion = "Arcilla limosa de baja plasticidad (zona de transición 4 <= IP <= 7)"
            elif ip < 4.0:
                simbolo = "ML"
                simbolo_base = "ML"
                descripcion = "Limo inorgánico de baja plasticidad (IP < 4 sobre Línea A)"
            else:
                simbolo = "CL"
                simbolo_base = "CL"
                descripcion = "Arcilla de baja plasticidad"
        else:
            simbolo = "ML / OL"
            simbolo_base = "ML"
            descripcion = "Limo o suelo orgánico de baja plasticidad"
    elif sobre_linea_a:
        simbolo = "CH"
        simbolo_base = "CH"
        descripcion = "Arcilla de alta plasticidad"
    else:
        simbolo = "MH / OH"
        simbolo_base = "MH"
        descripcion = "Limo o suelo orgánico de alta plasticidad"

    return make_result(
        True,
        {
            "simbolo": simbolo,
            "simboloBase": simbolo_base,
            "descripcion": descripcion,
            "ipLineaA": round_safe(ip_linea_a, 3),
            "sobreLineaA": sobre_linea_a,
            "zonaTransicionClMl": zona_transicion,
        },
    )


def calcular_indice_consistencia(ll_pct: Any, ip_pct: Any, humedad_natural_pct: Any) -> dict[str, Any]:
    ll = to_finite_float(ll_pct, None)
    ip = to_finite_float(ip_pct, None)
    w_nat = to_finite_float(humedad_natural_pct, None)

    if ll is None or ip is None or w_nat is None or w_nat < 0 or ll < 0 or ip < 0:
        return make_result(False, None, ["LL, IP y humedad natural deben ser números válidos no negativos."])

    if ip == 0:
        return make_result(
            True,
            {
                "ic": None,
                "estado": "No definido (suelo no plástico, IP = 0)",
                "resistenciaRef": "N/A",
            },
            [],
            ["No es posible calcular el Índice de Consistencia cuando IP = 0."],
        )

    ic = (ll - w_nat) / ip
    if ic > 1.0:
        estado, resistencia_ref = "Dura", "> 100 kN/m²"
    elif abs(ic - 1.0) <= 0.02:
        estado, resistencia_ref = "Semidura", "~100 kN/m²"
    elif ic >= 0.75:
        estado, resistencia_ref = "Firme", "~100 kN/m²"
    elif ic >= 0.50:
        estado, resistencia_ref = "Blanda", "~40 kN/m²"
    elif ic >= 0.25:
        estado, resistencia_ref = "Pastosa", "Nula"
    elif ic >= 0.0:
        estado, resistencia_ref = "Semifluida", "Nula"
    else:
        estado, resistencia_ref = "Fluida", "Nula"

    return make_result(true := True, {"ic": round_safe(ic, 4), "estado": estado, "resistenciaRef": resistencia_ref})


def _describir_plasticidad(ip: float) -> str:
    if ip == 0:
        return "No plástico (IP = 0)"
    if ip < 4:
        return "Poco arcilloso (0 < IP < 4)"
    if ip < 10:
        return "Moderadamente plástico (4 <= IP < 10)"
    if ip <= 20:
        return "Arcilloso (10 <= IP <= 20)"
    return "Muy arcilloso (IP > 20)"


def evaluar_atterberg(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    warnings: list[str] = []
    errors: list[str] = []

    ll_res = None
    ll_pct = to_finite_float(safe.get("llPct"), None)
    puntos_ll = safe.get("puntosLL")
    if isinstance(puntos_ll, list) and len(puntos_ll) > 0:
        ll_res = calcular_limite_liquido(puntos_ll, safe.get("metodoLL") or "astm")
        if not ll_res["ok"]:
            errors.extend(ll_res["errors"])
        else:
            ll_pct = ll_res["data"]["llPct"]
            warnings.extend(ll_res["warnings"])
    elif ll_pct is None or ll_pct <= 0.0 or ll_pct > 500.0:
        errors.append("Debe ingresar puntos de cuchara de Casagrande o un valor válido de LL en (0, 500] (%).")

    lp_res = None
    lp_pct = to_finite_float(safe.get("lpPct"), None)
    det_lp = safe.get("determinacionesLP")
    if isinstance(det_lp, list) and len(det_lp) > 0:
        lp_res = calcular_limite_plastico(det_lp)
        if not lp_res["ok"]:
            errors.extend(lp_res["errors"])
        else:
            lp_pct = lp_res["data"]["lpPct"]
            warnings.extend(lp_res["warnings"])
    elif lp_pct is None or lp_pct < 0.0 or lp_pct > 500.0:
        errors.append("Debe ingresar determinaciones de LP o un valor válido de LP en [0, 500] (%).")

    w_nat = to_finite_float(safe.get("humedadNaturalPct"), None)
    if w_nat is not None and (w_nat < 0.0 or w_nat > 500.0):
        errors.append("La humedad natural (%) debe estar entre 0 y 500%.")

    if errors:
        return make_result(False, None, errors, warnings)

    assert ll_pct is not None and lp_pct is not None

    alerta_lp_mayor_ll = lp_pct > ll_pct
    if alerta_lp_mayor_ll:
        warnings.append(
            f"Advertencia orientativa: LP ({round_safe(lp_pct, 2)}%) supera a LL ({round_safe(ll_pct, 2)}%). Verifique los ensayos o decida si conservar esta carga; se adopta IP = 0% (no plástico) para la clasificación orientativa."
        )

    ip_pct = max(0.0, ll_pct - lp_pct)
    clasif_res = clasificar_casagrande(ll_pct, ip_pct)
    if not clasif_res["ok"]:
        return make_result(False, None, clasif_res["errors"], warnings)

    consistencia = None
    if w_nat is not None:
        ic_res = calcular_indice_consistencia(ll_pct, ip_pct, w_nat)
        if not ic_res["ok"]:
            return make_result(False, None, ic_res["errors"], warnings)
        consistencia = ic_res["data"]
        warnings.extend(ic_res["warnings"])

    return make_result(
        True,
        {
            "llPct": round_safe(ll_pct, 4),
            "lpPct": round_safe(lp_pct, 4),
            "ipPct": round_safe(ip_pct, 4),
            "descripcionPlasticidad": _describir_plasticidad(ip_pct),
            "clasificacionCasagrande": clasif_res["data"],
            "consistencia": consistencia,
            "detalleLL": ll_res["data"] if ll_res else None,
            "detalleLP": lp_res["data"] if lp_res else None,
            "alertaLpMayorLl": alerta_lp_mayor_ll,
        },
        [],
        warnings,
    )
