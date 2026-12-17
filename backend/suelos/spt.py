"""
Módulo 5: Ensayo de Penetración Estándar – SPT (ASTM D1586 / IRAM 10517).
Norma: UNE-EN ISO 22476-3 (maza 63.5 kg, caída 76.2 cm, 3 tramos de 15 cm).
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import is_non_negative_finite, make_result, round_safe, to_finite_float

SPT_ESPECIFICACION: dict[str, Any] = {
    "norma": "ASTM D1586 / UNE-EN ISO 22476-3",
    "masaKg": 63.5,
    "caidaCm": 76.2,
    "tramosCm": 15,
    "umbralRechazoPorTramo": 50,
    "umbralRechazoAcumulado": 100,
    "valorGraficoRechazo": 100,
}


def _parse_spt_tramo(raw_val: Any) -> tuple[Any, bool, bool, bool]:
    """Parsea un tramo SPT aceptando None/vacío, 0–200 golpes o 'R' (Rechazo).

    Retorna (valor_normalizado, es_r_explicito, es_vacio, es_valido).
    """
    if raw_val is None:
        return None, False, True, True
    if isinstance(raw_val, bool):
        return None, False, False, False
    if isinstance(raw_val, str):
        clean = raw_val.strip().upper()
        if clean == "":
            return None, False, True, True
        if clean == "R":
            return "R", True, False, True
        return None, False, False, False
    num = to_finite_float(raw_val, None)
    if is_non_negative_finite(num) and num is not None and num <= 200.0:
        return int(round(num)), False, False, True
    return None, False, False, False


def _clasificar_compacidad_spt(n_spt: Optional[int]) -> str:
    if n_spt is None:
        return "Rechazo (estrato muy denso / roca)"
    if n_spt < 4:
        return "Muy suelta (N < 4)"
    if n_spt < 10:
        return "Suelta (4 <= N < 10)"
    if n_spt < 30:
        return "Medianamente densa (10 <= N < 30)"
    if n_spt < 50:
        return "Densa (30 <= N < 50)"
    return "Muy densa (N >= 50)"


def evaluar_punto_spt(payload: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    safe = payload if isinstance(payload, dict) else {}
    errors: list[str] = []
    warnings: list[str] = []

    z_raw = safe.get("profundidadM") if safe.get("profundidadM") is not None else safe.get("z")
    profundidad_m = to_finite_float(z_raw, None)
    v0, r0, empty0, ok0 = _parse_spt_tramo(safe.get("n0_15"))
    v1, r1, empty1, ok1 = _parse_spt_tramo(safe.get("n15_30"))
    v2, r2, empty2, ok2 = _parse_spt_tramo(safe.get("n30_45"))

    if not is_non_negative_finite(profundidad_m) or (profundidad_m is not None and profundidad_m > 300.0):
        errors.append("La profundidad z (m) debe estar entre 0 y 300 m.")

    if empty0 or not ok0:
        errors.append('El tramo N0-15 es obligatorio y acepta valores entre 0 y 200 golpes o "R".')

    umbral_tramo = SPT_ESPECIFICACION["umbralRechazoPorTramo"]
    umbral_acum = SPT_ESPECIFICACION["umbralRechazoAcumulado"]
    rechazo_0_15 = (not empty0 and ok0) and (r0 or (isinstance(v0, int) and v0 >= umbral_tramo))

    if not ok1:
        errors.append('El tramo N15-30 acepta valores entre 0 y 200 golpes o "R".')
    elif empty1 and not rechazo_0_15:
        errors.append('Debe informar N15-30 (o registrar rechazo en N0-15 con "R" o >= 50).')

    rechazo_15_30 = (not empty1 and ok1) and (r1 or (isinstance(v1, int) and v1 >= umbral_tramo))

    if not ok2:
        errors.append('El tramo N30-45 acepta valores entre 0 y 200 golpes o "R".')
    elif empty2 and not (rechazo_0_15 or rechazo_15_30):
        errors.append('Debe informar N30-45 (o registrar rechazo en N0-15 o N15-30 con "R" o >= 50).')

    rechazo_30_45 = (not empty2 and ok2) and (r2 or (isinstance(v2, int) and v2 >= umbral_tramo))

    if errors:
        return make_result(False, None, errors)

    assert profundidad_m is not None

    if rechazo_0_15:
        if empty1:
            v1 = None
        if empty2:
            v2 = None
    elif rechazo_15_30 and empty2:
        v2 = None

    rechazo_manual = bool(safe.get("rechazo"))
    nums = [v for v in (v0, v1, v2) if isinstance(v, int)]
    acumulado_mayor_100 = (sum(nums) >= umbral_acum) or (
        isinstance(v1, int) and isinstance(v2, int) and (v1 + v2) >= umbral_acum
    )

    es_rechazo = rechazo_0_15 or rechazo_15_30 or rechazo_30_45 or acumulado_mayor_100 or rechazo_manual

    tramo_rechazo: Optional[str] = None
    motivo_rechazo: Optional[str] = None
    if rechazo_0_15:
        tramo_rechazo = "0-15"
        motivo_rechazo = "Rechazo en tramo de asiento 0–15 cm"
        resultado_etiqueta = "R (Rechazo en asiento 0–15 cm)"
        warnings.append(
            f"Cota z = {round_safe(profundidad_m, 2)} m: rechazo en tramo de asiento 0–15 cm; "
            "verificar si corresponde a una piedra/obstáculo aislado o al techo del estrato resistente."
        )
    elif rechazo_15_30:
        tramo_rechazo = "15-30"
        motivo_rechazo = "Rechazo en tramo 15–30 cm"
        resultado_etiqueta = "R (Rechazo en 15–30 cm)"
    elif es_rechazo:
        tramo_rechazo = "30-45"
        resultado_etiqueta = "R (Rechazo en 30–45 cm)"
        if rechazo_30_45:
            motivo_rechazo = "Rechazo en tramo 30–45 cm"
        elif acumulado_mayor_100:
            motivo_rechazo = ">= 100 golpes acumulados (tramo 30–45 cm)"
        else:
            motivo_rechazo = "Marcado manualmente como R (tramo 30–45 cm)"
    else:
        n_spt_val = int(v1 + v2)  # type: ignore[operator]
        resultado_etiqueta = str(n_spt_val)

    n_spt = None if es_rechazo else int(v1 + v2)  # type: ignore[operator]
    resultado: Any = "R" if es_rechazo else n_spt
    valor_grafico = SPT_ESPECIFICACION["valorGraficoRechazo"] if es_rechazo else n_spt

    return make_result(
        True,
        {
            "profundidadM": round_safe(profundidad_m, 3),
            "n0_15": v0,
            "n15_30": v1,
            "n30_45": v2,
            "rechazoManual": rechazo_manual,
            "esRechazo": es_rechazo,
            "tramoRechazo": tramo_rechazo,
            "motivoRechazo": motivo_rechazo,
            "nSpt": n_spt,
            "resultado": resultado,
            "resultadoEtiqueta": resultado_etiqueta,
            "valorGrafico": valor_grafico,
            "compacidadOrientativa": _clasificar_compacidad_spt(n_spt),
        },
        [],
        warnings,
    )


def procesar_perfil_spt(lecturas: Optional[list[dict[str, Any]]] = None) -> dict[str, Any]:
    if not isinstance(lecturas, list) or len(lecturas) == 0:
        return make_result(False, None, ["Debe ingresar al menos una lectura de ensayo SPT."])

    errors: list[str] = []
    warnings: list[str] = []
    puntos: list[dict[str, Any]] = []

    for idx, item in enumerate(lecturas):
        res = evaluar_punto_spt(item)
        if not res["ok"]:
            errors.append(f"Lectura SPT #{idx + 1}: {' '.join(res['errors'])}")
        else:
            puntos.append(res["data"])
            for w in res.get("warnings", []):
                if w not in warnings:
                    warnings.append(w)

    if errors:
        return make_result(False, None, errors, warnings)

    puntos.sort(key=lambda p: p["profundidadM"])

    validos = [p for p in puntos if (not p["esRechazo"]) and (p["nSpt"] is not None)]
    cantidad_rechazos = sum(1 for p in puntos if p["esRechazo"])
    n_promedio = round_safe(sum(p["nSpt"] for p in validos) / len(validos), 1) if validos else None

    if cantidad_rechazos > 0:
        warnings.append(
            f'Se registró R (Rechazo) en {cantidad_rechazos} cota(s) (tramo >= 50, >= 100 acumulados o marca R); graficado en N = 100.'
        )

    return make_result(
        True,
        {
            "especificacion": SPT_ESPECIFICACION,
            "puntos": puntos,
            "serieGrafico": [
                {
                    "x": p["valorGrafico"],
                    "y": p["profundidadM"],
                    "etiqueta": p["resultadoEtiqueta"],
                    "tramoRechazo": p["tramoRechazo"],
                }
                for p in puntos
            ],
            "resumen": {
                "cantidadEnsayos": len(puntos),
                "cantidadRechazos": cantidad_rechazos,
                "profundidadMaximaM": puntos[-1]["profundidadM"],
                "nPromedioValidos": n_promedio,
            },
        },
        [],
        warnings,
    )
