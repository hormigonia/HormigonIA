"""Evaluación pura de huella de carbono (GWP A1-A3) frente a benchmarks reales de 35.755 EPD."""

from __future__ import annotations

from typing import Any

from .catalogos import get_epd_benchmarks_data
from .validators import is_valid_number, make_result

CEMENT_ALIAS_MAP: dict[str, str] = {
    "CPC30": "CPC",
    "CPC40": "CPC",
    "CPN50": "CPN",
}


def normalize_cement_code(raw_code: str) -> str:
    clean = str(raw_code or "CPC").strip().upper()
    return CEMENT_ALIAS_MAP.get(clean, clean)


def assign_epd_class(resistencia_mpa: float, clases: list[dict[str, Any]]) -> tuple[dict[str, Any], Optional_str]:
    for c in clases:
        if float(c["mpa_min"]) <= resistencia_mpa < float(c["mpa_max"]):
            return c, None
    if resistencia_mpa < float(clases[0]["mpa_min"]):
        return (
            clases[0],
            f"Resistencia ({resistencia_mpa:.1f} MPa) inferior al rango estructural mínimo EPD ({clases[0]['mpa_min']} MPa); comparada contra clase {clases[0]['clase']}.",
        )
    return clases[-1], None


Optional_str = str | None


def clasificar_semaforo_carbono(gwp_valor: float, bench_clase: dict[str, Any]) -> dict[str, str]:
    p20 = float(bench_clase["bajo_carbono_p20_gwp"])
    p50 = float(bench_clase["mediana_p50_gwp"])
    p80 = float(bench_clase["alto_carbono_p80_gwp"])
    if gwp_valor <= p20:
        return {
            "nivel": "bajo_carbono",
            "etiqueta": "Bajo carbono (<= P20)",
            "color": "green",
        }
    if gwp_valor <= p50:
        return {
            "nivel": "mejor_que_mediana",
            "etiqueta": "Mejor que la mediana (P20–P50)",
            "color": "blue",
        }
    if gwp_valor <= p80:
        return {
            "nivel": "sobre_mediana",
            "etiqueta": "Por encima de la mediana (P50–P80)",
            "color": "amber",
        }
    return {
        "nivel": "alto_carbono",
        "etiqueta": "Alto carbono (> P80)",
        "color": "red",
    }


def evaluar_huella_carbono(params: dict[str, Any]) -> dict[str, Any]:
    epd = get_epd_benchmarks_data()
    errors: list[str] = []
    warnings: list[str] = []

    raw_cement = params.get("tipo_cemento", "CPC")
    codigo = normalize_cement_code(str(raw_cement))
    cement_map = {item["codigo"]: item for item in epd["cementos_iram_50000"]}

    if codigo not in cement_map:
        return make_result(False, None, [f"Código de cemento IRAM 50000 no reconocido: '{raw_cement}'."])

    cement_info = cement_map[codigo]
    factor_custom = params.get("factor_custom")
    if codigo == "CUSTOM":
        if not is_valid_number(factor_custom) or float(factor_custom) <= 0.0:
            return make_result(False, None, ["Debe indicar factor_custom > 0 cuando tipo_cemento es CUSTOM."])
        factor_cemento = float(factor_custom)
    else:
        factor_cemento = float(cement_info["factor_co2_kg_por_kg"])

    cemento_kg = params.get("cemento_kg", 0.0)
    agua_kg = params.get("agua_kg", 0.0)
    agregado_grueso_kg = params.get("agregado_grueso_kg", 0.0)
    agregado_fino_kg = params.get("agregado_fino_kg", 0.0)
    escoria_kg = params.get("escoria_kg", 0.0)
    ceniza_kg = params.get("ceniza_kg", 0.0)
    humo_silice_kg = params.get("humo_silice_kg", 0.0)
    superplastificante_kg = params.get("superplastificante_kg", 0.0)
    resistencia_mpa = params.get("resistencia_mpa", 30.0)

    if not is_valid_number(cemento_kg) or float(cemento_kg) < 50.0 or float(cemento_kg) > 1000.0:
        errors.append("cemento_kg debe estar en el rango físico [50, 1000] kg/m³.")
    if not is_valid_number(resistencia_mpa) or float(resistencia_mpa) < 5.0 or float(resistencia_mpa) > 150.0:
        errors.append("resistencia_mpa debe estar en el rango estructural [5, 150] MPa.")

    non_neg_fields = {
        "agua_kg": agua_kg,
        "agregado_grueso_kg": agregado_grueso_kg,
        "agregado_fino_kg": agregado_fino_kg,
        "escoria_kg": escoria_kg,
        "ceniza_kg": ceniza_kg,
        "humo_silice_kg": humo_silice_kg,
        "superplastificante_kg": superplastificante_kg,
    }
    for fname, fval in non_neg_fields.items():
        if not is_valid_number(fval) or float(fval) < 0.0:
            errors.append(f"{fname} debe ser un número >= 0.")

    if errors:
        return make_result(False, None, errors)

    perfil_transporte = str(params.get("perfil_transporte") or "medio").strip().lower()
    perfiles = epd["perfiles_transporte_a2_a3"]
    if perfil_transporte not in perfiles:
        return make_result(False, None, [f"perfil_transporte inválido: '{perfil_transporte}'."])

    gwp_a2_a3_custom = params.get("gwp_a2_a3_custom")
    if gwp_a2_a3_custom is not None:
        if not is_valid_number(gwp_a2_a3_custom) or float(gwp_a2_a3_custom) < 0.0:
            return make_result(False, None, ["gwp_a2_a3_custom debe ser >= 0."])
        a2_a3 = float(gwp_a2_a3_custom)
    else:
        a2_a3 = float(perfiles[perfil_transporte]["gwp_kg_co2_m3"])

    f_mat = epd["factores_materiales_a1_kg_co2_por_kg"]
    a1_cemento = float(cemento_kg) * factor_cemento
    a1_adiciones = (
        float(escoria_kg) * float(f_mat["escoria"])
        + float(ceniza_kg) * float(f_mat["ceniza_volante"])
        + float(humo_silice_kg) * float(f_mat.get("humo_silice", 0.03))
    )
    a1_otros = (
        float(agua_kg) * float(f_mat["agua"])
        + float(superplastificante_kg) * float(f_mat["superplastificante"])
        + float(agregado_grueso_kg) * float(f_mat["agregado_grueso"])
        + float(agregado_fino_kg) * float(f_mat["agregado_fino"])
    )

    gwp_real_planta = params.get("gwp_real_planta")
    if gwp_real_planta is not None:
        if not is_valid_number(gwp_real_planta) or float(gwp_real_planta) <= 0.0:
            return make_result(False, None, ["gwp_real_planta debe ser mayor que 0."])
        gwp_valor = round(float(gwp_real_planta), 1)
        gwp_origen = "EPD/Planta"
    else:
        gwp_valor = round(a1_cemento + a1_adiciones + a1_otros + a2_a3, 1)
        gwp_origen = "Factores IRAM 50000 + A1-A3"

    mpa_val = float(resistencia_mpa)
    bench_clase, range_warn = assign_epd_class(mpa_val, epd["por_clase_resistencia"])
    if range_warn:
        warnings.append(range_warn)

    mediana = float(bench_clase["mediana_p50_gwp"])
    diff_pct = round(((gwp_valor - mediana) / mediana) * 100.0, 1)
    semaforo = clasificar_semaforo_carbono(gwp_valor, bench_clase)

    data = {
        "cemento": {
            "codigo": codigo,
            "nombre": cement_info["nombre"],
            "clinker_pct_tipico": cement_info["clinker_pct_tipico"],
            "factor_aplicado_kg_co2_por_kg": round(factor_cemento, 4),
        },
        "perfil_transporte": perfil_transporte,
        "gwp_origen": gwp_origen,
        "gwp_kg_co2_m3": gwp_valor,
        "desglose": {
            "a1_cemento": round(a1_cemento, 1),
            "a1_adiciones": round(a1_adiciones, 1),
            "a1_aridos_agua_aditivos": round(a1_otros, 1),
            "a2_a3_transporte_planta": round(a2_a3, 1),
        },
        "intensidad_kg_co2_por_mpa": round(gwp_valor / mpa_val, 2),
        "benchmark_epd": {
            "clase": bench_clase["clase"],
            "n_mezclas": int(bench_clase["n_mezclas"]),
            "p20_bajo_carbono": float(bench_clase["bajo_carbono_p20_gwp"]),
            "p50_mediana": mediana,
            "p80_alto_carbono": float(bench_clase["alto_carbono_p80_gwp"]),
            "diferencia_vs_mediana_pct": diff_pct,
        },
        "semaforo": semaforo,
    }
    return make_result(True, data, [], warnings)
