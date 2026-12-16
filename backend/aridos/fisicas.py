"""
Módulos 1, 2, 3 y 5 del Laboratorio de Áridos:
- Densidades (de conjunto y relativa), Oquedad (O), Demanda de Pasta (V_pasta) y Coeficiente de Aporte.
- Humedad (H), Esponjamiento parabólico de arena (K_ent), Volumen corregido en obra (V_obra) y Humedad equivalente (H_eq).
- Coeficiente de Absorción de Agua (Ab) y evaluación por origen natural vs reciclado.
"""

from __future__ import annotations

from typing import Any, Optional

from .validators import make_result, require_non_negative, require_positive, round_safe, to_finite_float

ESPONJAMIENTO_PARAMS = {
    "fina": {"sp": 0.40, "hp": 8.5, "label": "Arena Fina (MF < 2.30)"},
    "media": {"sp": 0.30, "hp": 6.0, "label": "Arena Media (MF 2.30 - 3.10)"},
    "gruesa": {"sp": 0.25, "hp": 5.0, "label": "Arena Gruesa (MF > 3.10)"},
}


def _pick_first(payload: dict[str, Any], *keys: str) -> Any:
    for k in keys:
        if k in payload and payload[k] is not None and payload[k] != "":
            return payload[k]
    return None


def evaluar_fisicas(payload: dict[str, Any]) -> dict[str, Any]:
    """Evalúa propiedades físicas de un árido con validaciones físicas explícitas."""
    data = payload or {}
    errors: list[str] = []
    warnings: list[str] = []

    tipo_arido = str(data.get("tipoArido") or "arena").strip().lower()

    # --- A. Densidad de Conjunto (rho_conj en kg/dm3 = g/cm3) ---
    rho_conj_direct = require_positive(
        _pick_first(data, "rhoConjKgDm3", "rhoConj"), "Densidad de conjunto (rho_conj)", errors
    )
    m_rec = require_non_negative(_pick_first(data, "mRecG", "mRec"), "Masa recipiente (M_rec)", errors)
    m_lleno = require_non_negative(_pick_first(data, "mLlenoG", "mLleno"), "Masa lleno (M_lleno)", errors)
    v_rec = require_positive(_pick_first(data, "vRecL", "vRec"), "Volumen recipiente (V_rec)", errors)

    rho_conj: Optional[float] = rho_conj_direct
    if rho_conj is None and (m_lleno is not None or v_rec is not None):
        if m_lleno is None or v_rec is None:
            errors.append("Para calcular rho_conj se requieren M_lleno y V_rec positivos.")
        else:
            m_rec_eff = m_rec if m_rec is not None else 0.0
            if m_lleno <= m_rec_eff:
                errors.append(
                    f"La masa llena ({m_lleno} g) debe ser mayor a la masa del recipiente ({m_rec_eff} g)."
                )
            else:
                rho_conj = (m_lleno - m_rec_eff) / (1000.0 * v_rec)

    # --- B. Densidad Relativa Seca (rho_rel en g/cm3) ---
    rho_rel_direct = require_positive(
        _pick_first(data, "rhoRelGCm3", "rhoRel"), "Densidad relativa (rho_rel)", errors
    )
    m_seco = require_positive(_pick_first(data, "mSecoG", "mSeco"), "Masa seca probeta (M_seco)", errors)
    v_ini = require_non_negative(_pick_first(data, "vAguaIniMl", "vAguaIni"), "Volumen inicial de agua (V_ini)", errors)
    v_fin = require_non_negative(_pick_first(data, "vAguaFinMl", "vAguaFin"), "Volumen final de agua (V_fin)", errors)

    rho_rel: Optional[float] = rho_rel_direct
    if rho_rel is None and (m_seco is not None or v_ini is not None or v_fin is not None):
        if m_seco is None or v_ini is None or v_fin is None:
            errors.append("Para calcular rho_rel se requieren M_seco, V_ini y V_fin.")
        elif v_fin <= v_ini:
            errors.append(
                f"El volumen final de agua ({v_fin} ml) debe ser mayor al volumen inicial ({v_ini} ml)."
            )
        else:
            rho_rel = m_seco / (v_fin - v_ini)

    # Validación física cruzada rho_rel >= rho_conj y cotas físicas
    if rho_conj is not None and (rho_conj < 0.05 or rho_conj > 6.0):
        errors.append(
            f"La densidad de conjunto ({round_safe(rho_conj, 3)} kg/dm³) está fuera del rango físico [0.05, 6.0] kg/dm³."
        )
    if rho_rel is not None and (rho_rel < 0.10 or rho_rel > 6.5):
        errors.append(
            f"La densidad relativa ({round_safe(rho_rel, 3)} g/cm³) está fuera del rango físico [0.10, 6.5] g/cm³."
        )

    oquedad_pct: Optional[float] = None
    coef_aporte: Optional[float] = None
    if rho_conj is not None and rho_rel is not None and not errors:
        if rho_conj > rho_rel:
            errors.append(
                f"Inconsistencia física: la densidad de conjunto ({round_safe(rho_conj, 3)} kg/dm³) no puede superar a la densidad relativa ({round_safe(rho_rel, 3)} g/cm³)."
            )
        else:
            oquedad_pct = ((rho_rel - rho_conj) / rho_rel) * 100.0
            coef_aporte = rho_conj / rho_rel
            if oquedad_pct >= 99.5:
                errors.append(
                    f"La oquedad resultante ({round_safe(oquedad_pct, 2)}%) supera el límite físico admisible (< 99.5%)."
                )

    # --- C. Volumen de Conjunto (V_conj) y Demanda Mínima de Pasta (V_pasta) ---
    v_conj = require_non_negative(_pick_first(data, "vConjL", "vConj"), "Volumen de conjunto (V_conj)", errors)
    masa_seca_kg = require_positive(_pick_first(data, "masaSecaKg", "masaSeca"), "Masa seca de referencia (kg)", errors)
    if v_conj is None and masa_seca_kg is not None and rho_conj is not None and rho_conj > 0:
        v_conj = masa_seca_kg / rho_conj

    v_pasta: Optional[float] = None
    if oquedad_pct is not None and v_conj is not None:
        v_pasta = (oquedad_pct / 100.0) * v_conj

    # --- D. Humedad (H) y Esponjamiento (K_ent) ---
    m_humedo = require_non_negative(_pick_first(data, "mHumedoG", "mHumedo"), "Masa húmeda (M_humedo)", errors)
    m_secado = require_positive(_pick_first(data, "mSecadoG", "mSecado"), "Masa secada (M_secado)", errors)
    m_tara = require_non_negative(_pick_first(data, "mTaraG", "mTara"), "Tara recipiente (M_tara)", errors)
    v_design_seco = require_non_negative(
        _pick_first(data, "vDesignSecoL", "vDesignSeco"), "Volumen seco de diseño (V_design)", errors
    )

    humidity_pct: Optional[float] = None
    humedad_directa = require_non_negative(_pick_first(data, "humedadPct"), "Humedad porcentual (H)", errors)
    if humedad_directa is not None:
        humidity_pct = humedad_directa
    elif m_humedo is not None or m_secado is not None:
        if m_humedo is None or m_secado is None:
            errors.append("Para calcular la humedad H se requieren Masa Húmeda y Masa Seca.")
        else:
            m_tara_eff = m_tara if m_tara is not None else 0.0
            if m_secado <= m_tara_eff:
                errors.append(
                    f"La masa seca con recipiente ({m_secado} g) debe ser mayor a la tara ({m_tara_eff} g)."
                )
            elif m_humedo < m_secado:
                errors.append(
                    f"La masa húmeda ({m_humedo} g) no puede ser menor a la masa secada ({m_secado} g)."
                )
            else:
                humidity_pct = ((m_humedo - m_secado) / (m_secado - m_tara_eff)) * 100.0

    # Tipo efectivo de arena para esponjamiento
    raw_tipo_arena = str(data.get("tipoArena") or "auto").strip().lower()
    mf_arena = to_finite_float(data.get("mfArena"), None)
    effective_sand_type: Optional[str] = None
    if raw_tipo_arena in ESPONJAMIENTO_PARAMS:
        effective_sand_type = raw_tipo_arena
    elif raw_tipo_arena == "auto" and mf_arena is not None and mf_arena >= 0:
        if mf_arena < 2.30:
            effective_sand_type = "fina"
        elif mf_arena <= 3.10:
            effective_sand_type = "media"
        else:
            effective_sand_type = "gruesa"

    k_ent: Optional[float] = None
    v_obra: Optional[float] = None
    if tipo_arido == "arena" and humidity_pct is not None and effective_sand_type in ESPONJAMIENTO_PARAMS:
        sp = ESPONJAMIENTO_PARAMS[effective_sand_type]["sp"]
        hp = ESPONJAMIENTO_PARAMS[effective_sand_type]["hp"]
        swell = max(0.0, -(sp / (hp * hp)) * (humidity_pct * humidity_pct) + ((2.0 * sp) / hp) * humidity_pct)
        k_ent = 1.0 + swell
        if v_design_seco is not None:
            v_obra = v_design_seco * k_ent

    equiv_moist_kg_m3: Optional[float] = None
    if rho_conj is not None and humidity_pct is not None:
        equiv_moist_kg_m3 = rho_conj * 1000.0 * (humidity_pct / 100.0)

    # --- E. Coeficiente de Absorción (Ab) ---
    m_sss = require_non_negative(_pick_first(data, "mSssG", "mSss"), "Masa SSS (M_sss)", errors)
    m_seco_estufa = require_positive(_pick_first(data, "mSecoEstufaG", "mSecoEstufa"), "Masa seca estufa (M_seco)", errors)
    abs_coef_pct: Optional[float] = require_non_negative(_pick_first(data, "absCoefPct"), "Absorción (Ab)", errors)

    if abs_coef_pct is None and (m_sss is not None or m_seco_estufa is not None):
        if m_sss is None or m_seco_estufa is None:
            errors.append("Para calcular la absorción Ab se requieren Masa SSS y Masa Seca en estufa.")
        elif m_sss < m_seco_estufa:
            errors.append(
                f"La masa SSS ({m_sss} g) no puede ser menor que la masa seca en estufa ({m_seco_estufa} g)."
            )
        else:
            abs_coef_pct = ((m_sss - m_seco_estufa) / m_seco_estufa) * 100.0

    origen_abs = str(data.get("origenAbsorcion") or data.get("aggregateOriginType") or "natural").strip().lower()
    if str(data.get("origenArido") or "").strip().lower() == "especial_reciclado":
        origen_abs = "reciclado"

    absorcion_estado = "sin_ensayar"
    absorcion_mensaje = "Sin ensayar"
    if abs_coef_pct is not None:
        if origen_abs == "reciclado" and abs_coef_pct > 7.0:
            absorcion_estado = "rechazo"
            absorcion_mensaje = "El árido reciclado supera el límite normativo de absorción (7.0%)."
            warnings.append(absorcion_mensaje)
        elif origen_abs != "reciclado" and abs_coef_pct > 1.0:
            absorcion_estado = "advertencia"
            absorcion_mensaje = "Absorción mayor al 1.0%: evaluar riesgo frente a ciclos hielo-deshielo."
            warnings.append(absorcion_mensaje)
        else:
            absorcion_estado = "apto"
            absorcion_mensaje = "Apto"

    if errors:
        return make_result(False, None, errors, warnings)

    if rho_conj is not None and (rho_conj < 0.4 or rho_conj > 4.5):
        warnings.append(f"Densidad de conjunto ({round_safe(rho_conj, 3)} kg/dm³) fuera de rango usual (0.4–4.5 kg/dm³).")
    if rho_rel is not None and (rho_rel < 0.8 or rho_rel > 5.0):
        warnings.append(f"Densidad relativa ({round_safe(rho_rel, 3)} g/cm³) fuera de rango usual.")

    out = {
        "rhoConjKgDm3": round_safe(rho_conj, 4),
        "densBulkKgM3": round_safe(rho_conj * 1000.0, 2) if rho_conj is not None else None,
        "rhoRelGCm3": round_safe(rho_rel, 4),
        "oquedadPct": round_safe(oquedad_pct, 2),
        "coefAporte": round_safe(coef_aporte, 4),
        "vConjL": round_safe(v_conj, 3),
        "vPastaL": round_safe(v_pasta, 3),
        "humedadPct": round_safe(humidity_pct, 2),
        "tipoArenaEfectivo": effective_sand_type,
        "kEnt": round_safe(k_ent, 4),
        "vObraL": round_safe(v_obra, 2),
        "humedadEquivKgM3": round_safe(equiv_moist_kg_m3, 2),
        "absCoefPct": round_safe(abs_coef_pct, 2),
        "origenAbsorcion": origen_abs,
        "absorcionDictamen": {
            "estado": absorcion_estado,
            "mensaje": absorcion_mensaje,
        },
    }
    return make_result(True, out, [], warnings)
