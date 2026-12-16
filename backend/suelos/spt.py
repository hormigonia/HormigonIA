"""
Módulo 5: Ensayo de Penetración Estándar – SPT (Lección 9).
Norma: UNE-EN ISO 22476-3 (maza 63.5 kg, caída 76.2 cm, 3 tramos de 15 cm).
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import is_non_negative_finite, make_result, round_safe, to_finite_float

SPT_ESPECIFICACION: dict[str, Any] = {
    "norma": "UNE-EN ISO 22476-3",
    "masaKg": 63.5,
    "caidaCm": 76.2,
    "tramosCm": 15,
    "umbralRechazoPorTramo": 50,
    "valorGraficoRechazo": 100,
}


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

    z_raw = safe.get("profundidadM") if safe.get("profundidadM") is not None else safe.get("z")
    profundidad_m = to_finite_float(z_raw, None)
    n0_15 = to_finite_float(safe.get("n0_15"), None)
    n15_30 = to_finite_float(safe.get("n15_30"), None)
    n30_45 = to_finite_float(safe.get("n30_45"), None)

    if not is_non_negative_finite(profundidad_m) or (profundidad_m is not None and profundidad_m > 300.0):
        errors.append("La profundidad z (m) debe estar entre 0 y 300 m.")
    if (
        not is_non_negative_finite(n0_15)
        or not is_non_negative_finite(n15_30)
        or not is_non_negative_finite(n30_45)
        or (n0_15 is not None and n0_15 > 200.0)
        or (n15_30 is not None and n15_30 > 200.0)
        or (n30_45 is not None and n30_45 > 200.0)
    ):
        errors.append("Los tres tramos de golpeo (N0-15, N15-30, N30-45) deben estar entre 0 y 200 golpes.")

    if errors:
        return make_result(False, None, errors)

    assert profundidad_m is not None and n0_15 is not None and n15_30 is not None and n30_45 is not None

    umbral = SPT_ESPECIFICACION["umbralRechazoPorTramo"]
    es_rechazo = (n0_15 >= umbral) or (n15_30 >= umbral) or (n30_45 >= umbral)
    n_spt = None if es_rechazo else int(round(n15_30 + n30_45))
    resultado: Any = "R" if es_rechazo else n_spt
    valor_grafico = SPT_ESPECIFICACION["valorGraficoRechazo"] if es_rechazo else n_spt

    return make_result(
        True,
        {
            "profundidadM": round_safe(profundidad_m, 3),
            "n0_15": int(round(n0_15)),
            "n15_30": int(round(n15_30)),
            "n30_45": int(round(n30_45)),
            "esRechazo": es_rechazo,
            "nSpt": n_spt,
            "resultado": resultado,
            "valorGrafico": valor_grafico,
            "compacidadOrientativa": _clasificar_compacidad_spt(n_spt),
        },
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

    if errors:
        return make_result(False, None, errors, warnings)

    puntos.sort(key=lambda p: p["profundidadM"])

    validos = [p for p in puntos if (not p["esRechazo"]) and (p["nSpt"] is not None)]
    cantidad_rechazos = sum(1 for p in puntos if p["esRechazo"])
    n_promedio = round_safe(sum(p["nSpt"] for p in validos) / len(validos), 1) if validos else None

    if cantidad_rechazos > 0:
        warnings.append(f'Se registró rechazo ("R") en {cantidad_rechazos} cota(s); graficado con valor 100.')

    return make_result(
        True,
        {
            "especificacion": SPT_ESPECIFICACION,
            "puntos": puntos,
            "serieGrafico": [
                {
                    "x": p["valorGrafico"],
                    "y": p["profundidadM"],
                    "etiqueta": "R (100)" if p["esRechazo"] else str(p["nSpt"]),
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
