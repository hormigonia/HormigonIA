"""
Módulos 4 y 7 de Calidad y Durabilidad Química de Áridos:
- Contenido de Finos (< 0.063 / 0.075 mm) con cruce contra granulometría (> 2% diferencia)
- Equivalente de Arena (EA, exclusivo para arena; error físico si h_arena > h_arcilla)
- Cloruros (Cl⁻) según tipo de hormigón (masa / armado / pretensado)
- Sulfatos (SO₃), RAS mineralógica y Piritas con corrección estequiométrica:
  delta_s = max(0, s_total - 0.4 * so3)
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import make_result, require_non_negative, require_positive, round_safe, to_finite_float

LIMITES_CLORUROS_PCT = {
    "masa": 0.15,
    "armado": 0.05,
    "pretensado": 0.03,
}

RAS_DESCRIPCIONES = {
    "sano": ("apto", "Árido químicamente estable (Cuarzo sano)."),
    "deformado": ("advertencia", "Árido reactivo a largo plazo (RAS visible >= 10 años)."),
    "dolomitico": ("advertencia", "Riesgo de reacción álcali-carbonato (desdolomitización)."),
    "opalo": ("rechazo", "Árido potencialmente reactivo a corto plazo (RAS visible >= 5 años)."),
}


def _pick_first(payload: dict[str, Any], *keys: str) -> Any:
    for k in keys:
        if k in payload and payload[k] is not None and payload[k] != "":
            return payload[k]
    return None


def evaluar_quimica(payload: dict[str, Any]) -> dict[str, Any]:
    """Evalúa pureza (Finos, EA) y durabilidad química (Cl⁻, SO₃, RAS, Piritas)."""
    data = payload or {}
    errors: list[str] = []
    warnings: list[str] = []

    tipo_arido = str(data.get("tipoArido") or "arena").strip().lower()
    tipo_hormigon = str(data.get("tipoHormigon") or data.get("structureType") or "armado").strip().lower()
    if tipo_hormigon not in LIMITES_CLORUROS_PCT:
        tipo_hormigon = "armado"

    # --- A. Contenido de Finos (< 0.063 / 0.075 mm) ---
    finos_muestra = require_positive(
        _pick_first(data, "finosMuestraG", "finosMuestra"), "Masa total seca (Finos)", errors
    )
    finos_olla = require_non_negative(
        _pick_first(data, "finosOllaG", "finosOlla"), "Masa en olla fondo (Finos)", errors
    )
    finos_pct: Optional[float] = require_non_negative(
        _pick_first(data, "finosPct"), "Porcentaje de Finos", errors
    )

    if finos_pct is None and (finos_muestra is not None or finos_olla is not None):
        if finos_muestra is None or finos_olla is None:
            errors.append("Para calcular el porcentaje de finos se requieren Masa Total (> 0) y Masa en Olla (>= 0).")
        elif finos_olla > finos_muestra:
            errors.append(
                f"La masa en olla fondo ({finos_olla} g) no puede superar a la masa total seca ({finos_muestra} g)."
            )
        else:
            finos_pct = (finos_olla / finos_muestra) * 100.0

    finos_origen = str(data.get("finosOrigen") or data.get("finosType") or "rodado").strip().lower()
    finos_limite = 16.0 if finos_origen == "machaqueo" else 6.0

    finos_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar", "limitePct": finos_limite}
    if finos_pct is not None:
        if finos_pct > finos_limite:
            estado_f = "rechazo" if finos_origen == "machaqueo" else "advertencia"
            msg_f = (
                f"Supera el límite normativo de finos para {finos_origen} ({finos_limite:.1f}%)."
            )
            finos_dictamen = {"estado": estado_f, "mensaje": msg_f, "limitePct": finos_limite}
            warnings.append(msg_f)
        else:
            finos_dictamen = {
                "estado": "apto",
                "mensaje": f"Apto (<= {finos_limite:.1f}%).",
                "limitePct": finos_limite,
            }

        pasante_gran = to_finite_float(
            _pick_first(data, "pasanteFinosGranulometriaPct", "pasanteTamizFinosPct"), None
        )
        if pasante_gran is not None and abs(finos_pct - pasante_gran) > 2.0:
            warnings.append(
                f"Discrepancia (> 2.0%): Finos por lavado ({round_safe(finos_pct, 2)}%) difiere del % pasante en tamiz N° 200 / 0.063 mm ({round_safe(pasante_gran, 2)}%). Verificá si el tamizado se hizo en seco."
            )

    # --- B. Equivalente de Arena (EA - exclusivo de arena) ---
    ea_arcilla = require_positive(
        _pick_first(data, "eaArcillaMm", "eaArcilla", "hArcillaMm"), "Lectura arcilla (h_arcilla)", errors
    )
    ea_arena = require_non_negative(
        _pick_first(data, "eaArenaMm", "eaArena", "hArenaMm"), "Lectura arena (h_arena)", errors
    )
    ea_pct: Optional[float] = require_non_negative(_pick_first(data, "eaPct"), "Equivalente de Arena (EA)", errors)

    if ea_pct is None and (ea_arcilla is not None or ea_arena is not None):
        if ea_arcilla is None or ea_arena is None:
            errors.append("Para calcular el Equivalente de Arena se requieren h_arcilla (> 0) y h_arena (>= 0).")
        elif ea_arena > ea_arcilla:
            errors.append(
                f"Inconsistencia física en EA: la altura de arena ({ea_arena} mm) no puede superar la lectura de arcilla ({ea_arcilla} mm)."
            )
        else:
            ea_pct = (ea_arena / ea_arcilla) * 100.0

    ea_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if ea_pct is not None:
        if tipo_arido != "arena":
            ea_dictamen = {
                "estado": "no_aplica",
                "mensaje": "No aplica: el Equivalente de Arena es exclusivo de arena.",
            }
            warnings.append("El ensayo Equivalente de Arena (EA) aplica exclusivamente a arena; se ignoró su dictamen en árido grueso.")
        elif ea_pct < 70.0:
            ea_dictamen = {
                "estado": "rechazo",
                "mensaje": "Rechazado (EA < 70%): contaminación por arcillas incompatible con hormigón estructural.",
            }
            warnings.append(ea_dictamen["mensaje"])
        elif ea_pct < 75.0:
            ea_dictamen = {
                "estado": "advertencia",
                "mensaje": "EA entre 70% y 75%: permitido únicamente en ambientes de exposición no agresiva.",
            }
            warnings.append(ea_dictamen["mensaje"])
        else:
            ea_dictamen = {"estado": "apto", "mensaje": "Apto para cualquier clase de exposición (EA >= 75%)."}

    # --- C. Cloruros (Cl⁻) ---
    cloruros = require_non_negative(_pick_first(data, "clorurosPct", "chlorides"), "Cloruros (Cl⁻)", errors)
    lim_cl = LIMITES_CLORUROS_PCT[tipo_hormigon]
    cloruros_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar", "limitePct": lim_cl}
    if cloruros is not None:
        if cloruros > lim_cl:
            msg_cl = f"Exceso de Cloruros ({round_safe(cloruros, 3)}%): supera límite de {lim_cl}% para hormigón {tipo_hormigon}."
            cloruros_dictamen = {"estado": "rechazo", "mensaje": msg_cl, "limitePct": lim_cl}
            warnings.append(msg_cl)
        else:
            cloruros_dictamen = {
                "estado": "apto",
                "mensaje": f"Cloruros dentro de límite (<= {lim_cl}%).",
                "limitePct": lim_cl,
            }

    # --- D. Sulfatos (SO₃ - campo único) ---
    sulfatos_so3 = require_non_negative(
        _pick_first(data, "sulfatosSo3Pct", "sulfates", "so3"), "Sulfatos (SO₃)", errors
    )
    sulfatos_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar", "limitePct": 0.8}
    if sulfatos_so3 is not None:
        if sulfatos_so3 > 0.8:
            msg_so3 = "Sulfatos > 0.8%: riesgo de reacción expansiva interna destructiva (etringita)."
            sulfatos_dictamen = {"estado": "rechazo", "mensaje": msg_so3, "limitePct": 0.8}
            warnings.append(msg_so3)
        else:
            sulfatos_dictamen = {"estado": "apto", "mensaje": "Sulfatos dentro de límite (<= 0.8%).", "limitePct": 0.8}

    # --- E. RAS Mineralógica ---
    ras_raw = str(data.get("rasMineralogy") or "").strip().lower()
    ras_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar"}
    if ras_raw:
        if ras_raw not in RAS_DESCRIPCIONES:
            errors.append(f"Valor inválido para rasMineralogy: '{ras_raw}'.")
        else:
            est_ras, msg_ras = RAS_DESCRIPCIONES[ras_raw]
            ras_dictamen = {"estado": est_ras, "mensaje": msg_ras}
            if est_ras != "apto":
                warnings.append(msg_ras)

    # --- F. Sulfuros Oxidables / Piritas (corrección estequiométrica S_SO3 = 0.4 * SO3) ---
    azufre_total = require_non_negative(_pick_first(data, "azufreTotalPct", "sTotal"), "Azufre total (S_total)", errors)
    delta_s: Optional[float] = None
    piritas_dictamen = {"estado": "sin_ensayar", "mensaje": "Sin ensayar", "limitePct": 0.25}
    if azufre_total is not None:
        so3_eff = sulfatos_so3 if sulfatos_so3 is not None else 0.0
        # Factor estequiométrico exacto S/SO3 ≈ 32.06 / 80.06 = 0.4004 ≈ 0.4
        delta_s = max(0.0, azufre_total - 0.4 * so3_eff)
        if delta_s > 0.25:
            msg_pir = "Riesgo crítico de fisuración por sulfuros oxidables / piritas (ΔS > 0.25%)."
            piritas_dictamen = {"estado": "rechazo", "mensaje": msg_pir, "limitePct": 0.25}
            warnings.append(msg_pir)
        else:
            piritas_dictamen = {
                "estado": "apto",
                "mensaje": "Sulfuros oxidables dentro de límite (ΔS <= 0.25%).",
                "limitePct": 0.25,
            }

    if errors:
        return make_result(False, None, errors, warnings)

    return make_result(
        True,
        {
            "tipoHormigon": tipo_hormigon,
            "finosPct": round_safe(finos_pct, 2),
            "finosDictamen": finos_dictamen,
            "eaPct": round_safe(ea_pct, 2) if tipo_arido == "arena" else None,
            "eaDictamen": ea_dictamen,
            "clorurosPct": round_safe(cloruros, 3),
            "clorurosDictamen": cloruros_dictamen,
            "sulfatosSo3Pct": round_safe(sulfatos_so3, 2),
            "sulfatosDictamen": sulfatos_dictamen,
            "rasMineralogy": ras_raw or None,
            "rasDictamen": ras_dictamen,
            "azufreTotalPct": round_safe(azufre_total, 2),
            "deltaSPiritasPct": round_safe(delta_s, 3),
            "piritasDictamen": piritas_dictamen,
        },
        [],
        warnings,
    )
