"""
Motor puro de Recepción de Hormigón Fresco en Obra:
- Perfil CIRSOC_201 (IRAM 1536 / 1534 / 1666)
- Perfil CODE_21_UNE (rangos de consistencia Seca / Plástica / Blanda / Fluida / Líquida)
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any, Optional

from .validators import make_result, require_in_range, require_non_negative, round_safe

# Rangos en mm según Código Estructural 2021 / UNE-EN 206
CODE_21_CONSISTENCY_RANGES_MM: dict[str, tuple[float, float]] = {
    "SECA": (0.0, 20.0),
    "PLASTICA": (20.0, 60.0),
    "BLANDA": (50.0, 100.0),
    "FLUIDA": (90.0, 160.0),
    "LIQUIDA": (150.0, 220.0),
}

CONSISTENCY_ALIASES: dict[str, str] = {
    "SECA": "SECA",
    "S": "SECA",
    "PLASTICA": "PLASTICA",
    "PLÁSTICA": "PLASTICA",
    "P": "PLASTICA",
    "BLANDA": "BLANDA",
    "B": "BLANDA",
    "FLUIDA": "FLUIDA",
    "F": "FLUIDA",
    "LIQUIDA": "LIQUIDA",
    "LÍQUIDA": "LIQUIDA",
    "L": "LIQUIDA",
}


def get_iram1666_tolerance_cm(nominal_cm: float) -> float:
    """Tolerancias de asentamiento IRAM 1666."""
    if nominal_cm <= 5.0:
        return 1.0
    if nominal_cm <= 10.0:
        return 2.0
    return 3.0


def _infer_consistency_from_nominal_mm(nominal_mm: float) -> str:
    if nominal_mm <= 20.0:
        return "SECA"
    if nominal_mm <= 55.0:
        return "PLASTICA"
    if nominal_mm <= 95.0:
        return "BLANDA"
    if nominal_mm <= 155.0:
        return "FLUIDA"
    return "LIQUIDA"


def _parse_pour_date(fecha_iso: Optional[str], errors: list[str]) -> date:
    if not fecha_iso or str(fecha_iso).strip() == "":
        return date.today()
    txt = str(fecha_iso).strip()
    try:
        return datetime.strptime(txt, "%Y-%m-%d").date()
    except ValueError:
        errors.append("La fecha de moldeo (fecha_moldeo_iso) debe tener formato YYYY-MM-DD.")
        return date.today()


def evaluar_recepcion_hormigon(params: dict[str, Any]) -> dict[str, Any]:
    """Evalúa recepción de hormigón fresco según CIRSOC 201 / IRAM 1666 o CódE-21."""
    errors: list[str] = []
    warnings: list[str] = []

    norma = str(params.get("norma") or "CIRSOC_201").strip().upper()
    if norma not in {"CIRSOC_201", "CODE_21_UNE"}:
        errors.append("El perfil normativo debe ser 'CIRSOC_201' o 'CODE_21_UNE'.")

    remito = str(params.get("remito_numero") or "").strip()
    clase = str(params.get("clase_especificada") or "").strip().upper()
    if not remito:
        errors.append("El número de remito es obligatorio.")
    if not clase:
        errors.append("La clase de hormigón especificada es obligatoria.")

    slump_med_cm = require_in_range(
        params.get("asentamiento_medido_cm"), "Asentamiento medido (cm)", 0.0, 30.0, errors
    )
    slump_nom_cm = require_in_range(
        params.get("asentamiento_nominal_cm", 10.0), "Asentamiento nominal (cm)", 0.0, 30.0, errors
    )
    temp_amb = require_in_range(
        params.get("temp_ambiente_c", 20.0), "Temperatura ambiente (°C)", -40.0, 65.0, errors
    )
    temp_conc = require_in_range(
        params.get("temp_hormigon_c", 22.0), "Temperatura del hormigón (°C)", -20.0, 70.0, errors
    )
    agua_l = require_non_negative(
        params.get("agua_agregada_litros", 0.0), "Agua agregada en obra (L)", errors
    )
    tiempo_min = require_in_range(
        params.get("tiempo_descarga_min", 45.0), "Tiempo desde carga hasta descarga (min)", 0.0, 600.0, errors
    )
    probetas_raw = params.get("probetas_moldeadas", 4)
    probetas = int(probetas_raw) if isinstance(probetas_raw, int) and not isinstance(probetas_raw, bool) else -1
    if probetas < 0 or probetas > 50:
        errors.append("La cantidad de probetas moldeadas debe ser un entero entre 0 y 50.")

    tol_explicit = params.get("tolerancia_cm")
    tol_val: Optional[float] = None
    if tol_explicit is not None and not (isinstance(tol_explicit, str) and tol_explicit.strip() == ""):
        tol_val = require_in_range(tol_explicit, "Tolerancia (cm)", 0.1, 10.0, errors)

    pour_date = _parse_pour_date(params.get("fecha_moldeo_iso"), errors)

    consistencia_in = params.get("consistencia_especificada")
    consistencia_key: Optional[str] = None
    if consistencia_in is not None and str(consistencia_in).strip() != "":
        norm_c = CONSISTENCY_ALIASES.get(str(consistencia_in).strip().upper())
        if norm_c is None:
            errors.append(
                "Consistencia especificada inválida. Valores admitidos: Seca, Plástica, Blanda, Fluida, Líquida."
            )
        else:
            consistencia_key = norm_c

    if errors:
        return make_result(False, None, errors, warnings)

    assert slump_med_cm is not None and slump_nom_cm is not None
    assert temp_amb is not None and temp_conc is not None
    assert agua_l is not None and tiempo_min is not None

    tiempo_limite = 90.0
    tiempo_conforme = tiempo_min <= tiempo_limite
    if not tiempo_conforme:
        warnings.append(
            f"Tiempo de descarga excedido ({tiempo_min:.0f} min > {tiempo_limite:.0f} min máx. normativo): riesgo de pérdida irreversible de trabajabilidad y fraguado."
        )

    if agua_l > 0.0:
        warnings.append(
            f"Atención: se incorporaron {agua_l:.1f} L de agua en obra. Altera la relación a/c y compromete resistencia y durabilidad."
        )

    if norma == "CODE_21_UNE":
        slump_med_mm = slump_med_cm * 10.0
        slump_nom_mm = slump_nom_cm * 10.0
        cons_key = consistencia_key or _infer_consistency_from_nominal_mm(slump_nom_mm)
        r_min_mm, r_max_mm = CODE_21_CONSISTENCY_RANGES_MM[cons_key]
        asentamiento_conforme = r_min_mm <= slump_med_mm <= r_max_mm

        if not asentamiento_conforme:
            warnings.append(
                f"Asentamiento medido ({slump_med_mm:.0f} mm) fuera del rango {cons_key.title()} CódE-21 ({r_min_mm:.0f}–{r_max_mm:.0f} mm)."
            )

        temp_conforme = 5.0 <= temp_conc <= 35.0
        if temp_conc > 35.0:
            warnings.append("Temperatura del hormigón > 35 °C (límite superior CódE-21): extremar medidas contra tiempo caluroso.")
        elif temp_conc < 5.0:
            warnings.append("Temperatura del hormigón < 5 °C (límite inferior CódE-21): riesgo de congelamiento temprano.")

        asentamiento_info: dict[str, Any] = {
            "medido_cm": round_safe(slump_med_cm, 1),
            "nominal_cm": round_safe(slump_nom_cm, 1),
            "medido_mm": round_safe(slump_med_mm, 0),
            "consistencia_especificada": cons_key.title(),
            "rango_admisible_mm": [r_min_mm, r_max_mm],
            "tolerancia_cm": round_safe((r_max_mm - r_min_mm) / 20.0, 2),
            "conforme": asentamiento_conforme,
        }
    else:
        tol_cm = tol_val if tol_val is not None else get_iram1666_tolerance_cm(slump_nom_cm)
        diff_cm = abs(slump_med_cm - slump_nom_cm)
        asentamiento_conforme = diff_cm <= tol_cm

        if not asentamiento_conforme:
            warnings.append(
                f"Asentamiento medido ({slump_med_cm:.1f} cm) fuera de tolerancia IRAM 1666 (±{tol_cm:.1f} cm respecto a {slump_nom_cm:.1f} cm)."
            )

        temp_conforme = 10.0 <= temp_conc <= 32.0
        if temp_conc > 32.0:
            warnings.append(
                "Alerta: Temperatura del hormigón superior a 32 °C (Riesgo de fraguado acelerado y pérdida de slump - CIRSOC 201)."
            )
        elif temp_conc < 10.0:
            warnings.append(
                "Alerta: Temperatura del hormigón inferior a 10 °C (Fraguado retardado - extremar protección térmica CIRSOC 201)."
            )

        asentamiento_info = {
            "medido_cm": round_safe(slump_med_cm, 1),
            "nominal_cm": round_safe(slump_nom_cm, 1),
            "tolerancia_cm": round_safe(tol_cm, 1),
            "desvio_cm": round_safe(slump_med_cm - slump_nom_cm, 1),
            "conforme": asentamiento_conforme,
        }

    if temp_amb < 5.0:
        warnings.append("Temperatura ambiente < 5 °C: prever protección de hormigón recién colocado.")

    d7 = pour_date + timedelta(days=7)
    d14 = pour_date + timedelta(days=14)
    d28 = pour_date + timedelta(days=28)

    if not asentamiento_conforme or not tiempo_conforme or not temp_conforme:
        dictamen = "NO CONFORME"
    elif agua_l > 0.0:
        dictamen = "CONFORME CON OBSERVACIONES"
    else:
        dictamen = "CONFORME"

    data = {
        "norma": norma,
        "remito": remito,
        "clase": clase,
        "fecha_moldeo_iso": pour_date.isoformat(),
        "asentamiento": asentamiento_info,
        "temperaturas": {
            "ambiente_c": round_safe(temp_amb, 1),
            "hormigon_c": round_safe(temp_conc, 1),
            "conforme": temp_conforme,
        },
        "tiempo_descarga": {
            "minutos": round_safe(tiempo_min, 1),
            "limite_min": tiempo_limite,
            "conforme": tiempo_conforme,
        },
        "agua_incorporada_l": round_safe(agua_l, 2),
        "aditivo_obra": params.get("aditivo_en_obra"),
        "probetas_moldeadas": probetas,
        "fechas_ensayo_programadas": {
            "7_dias": f"{d7.strftime('%d/%m/%Y')} (Control temprano)",
            "14_dias": f"{d14.strftime('%d/%m/%Y')} (Intermedio optativo)",
            "28_dias": f"{d28.strftime('%d/%m/%Y')} (Control contractual f'c)",
            "7_dias_iso": d7.isoformat(),
            "14_dias_iso": d14.isoformat(),
            "28_dias_iso": d28.isoformat(),
        },
        "dictamen": dictamen,
        "alertas": list(warnings),
    }
    return make_result(True, data, errors, warnings)
