"""
Asesor Técnico de Materiales para Laboratorio de Áridos.
Reglas 100% alineadas con los dictámenes de Módulos 1–7 (sin contradicciones de umbrales).
"""

from __future__ import annotations

from typing import Any


def generar_recomendaciones_arido(
    tipo_arido: str,
    origen_arido: str,
    tipo_hormigon: str,
    evaluacion: dict[str, Any],
) -> list[dict[str, str]]:
    """Genera lista estructurada de recomendaciones ({nivel, titulo, mensaje}) según ensayos informados."""
    fis = evaluacion.get("fisicas") or {}
    mec = evaluacion.get("mecanica") or {}
    gran = evaluacion.get("granulometria") or {}
    qm = evaluacion.get("quimica") or {}

    origen = str(origen_arido or "").strip().lower()
    tipo = str(tipo_arido or "arena").strip().lower()
    recs: list[dict[str, str]] = []

    def add(nivel: str, titulo: str, mensaje: str) -> None:
        recs.append({"nivel": nivel, "titulo": titulo, "mensaje": mensaje})

    # Comprobar si existe al menos un dato ensayado real
    any_measured = any(
        [
            fis.get("rhoConjKgDm3") is not None,
            fis.get("rhoRelGCm3") is not None,
            fis.get("humedadPct") is not None,
            fis.get("absCoefPct") is not None,
            gran.get("ensayado") is True,
            mec.get("sandDurabilityLossPct") is not None,
            mec.get("sandMortarRatioPct") is not None,
            mec.get("laCoefPct") is not None,
            mec.get("iLajasPct") is not None,
            mec.get("cf") is not None,
            qm.get("finosPct") is not None,
            qm.get("eaPct") is not None,
            qm.get("clorurosPct") is not None,
            qm.get("sulfatosSo3Pct") is not None,
            qm.get("rasMineralogy") is not None,
            qm.get("deltaSPiritasPct") is not None,
        ]
    )
    if not any_measured:
        return recs

    # 1. Reología e influencia de origen
    if tipo == "arena":
        if origen.startswith("rodado"):
            add(
                "info",
                "Reología Natural",
                "Los áridos rodados tienen partículas redondeadas que minimizan la fricción interna, reduciendo pasta y agua de amasado.",
            )
            finos = qm.get("finosPct")
            if finos is not None and finos > 6.0:
                add(
                    "warning",
                    "Exceso de Finos en Arena Rodada (> 6.0%)",
                    f"Finos de {finos}% superan el límite normativo del 6.0% para áridos rodados. Incrementará la demanda de agua.",
                )
        elif origen.startswith("triturado"):
            add(
                "warning",
                "Efecto Camisa y Polvo de Trituración",
                "Los áridos de machaqueo pueden presentar película adherida de polvo ('efecto camisa') que debilita la interfaz pasta-árido: garantizar lavado eficaz o control de adherencia.",
            )
            finos = qm.get("finosPct")
            if finos is not None:
                if 6.0 <= finos <= 16.0:
                    add(
                        "ok",
                        "Efecto Filler en Machaqueo (6.0%–16.0%)",
                        f"El contenido de finos inertes ({finos}%) mejora cohesión y docilidad sin exceder el límite normativo (16.0%).",
                    )
                elif finos > 16.0:
                    add(
                        "danger",
                        "Exceso de Polvo en Machaqueo (> 16.0%)",
                        f"Los finos ({finos}%) superan el límite absoluto del 16.0%, elevando la demanda de agua y retracción.",
                    )
        elif origen == "especial_reciclado":
            abs_val = fis.get("absCoefPct")
            msg_rec = "En árido fino reciclado (RCD) se recomienda limitar la sustitución a <= 20% para evitar caída brusca de asentamiento."
            if abs_val is not None and abs_val > 7.0:
                add("danger", "Arena Reciclada fuera de límite (Ab > 7.0%)", f"Absorción de {abs_val}% supera 7.0%. {msg_rec}")
            else:
                add("info", "Arena Reciclada (RCD)", msg_rec)
    else:
        if origen.startswith("triturado"):
            add(
                "warning",
                "Fricción de Triturados y Efecto Camisa",
                "El machaqueo grueso genera mayor trabazón (+5–10% demanda de agua vs. rodado). Verificar limpieza superficial contra 'efecto camisa' (polvo adherido).",
            )
        elif origen.startswith("rodado"):
            add(
                "info",
                "Fluidez por Forma Rodada",
                "El árido grueso rodado reduce huecos y fricción interna, favoreciendo bombeabilidad con menor agua.",
            )
        elif origen == "especial_reciclado":
            abs_val = fis.get("absCoefPct")
            if abs_val is not None and abs_val > 7.0:
                add("danger", "Grava Reciclada fuera de límite (Ab > 7.0%)", f"Absorción de {abs_val}% supera 7.0%.")
            else:
                add(
                    "info",
                    "Grava Reciclada (RCD)",
                    "Se sugiere limitar reemplazo a <= 20%, verificar Ab <= 7.0% y pre-humedecer antes del amasado.",
                )

    # 2. Absorción en naturales (hielo-deshielo)
    if origen != "especial_reciclado":
        abs_val = fis.get("absCoefPct")
        abs_est = (fis.get("absorcionDictamen") or {}).get("estado")
        if abs_val is not None and abs_est == "advertencia":
            add(
                "warning",
                "Absorción > 1.0% (Hielo-Deshielo)",
                f"La absorción registrada ({abs_val}%) supera el 1.0%: evaluar durabilidad frente a ciclos de congelamiento y deshielo.",
            )

    # 3. Mecánica y geométrica
    san_loss = mec.get("sandDurabilityLossPct")
    if san_loss is not None and san_loss > 10.0:
        add("danger", "Baja Sanidad frente a Sulfatos (IRAM 1525)", f"Pérdida de {san_loss}% (> 10.0%): riesgo de desintegración.")

    mor_ratio = mec.get("sandMortarRatioPct")
    if mor_ratio is not None and mor_ratio < 95.0:
        add("danger", "Bajo Desempeño en Mortero (IRAM 1512 / 1622)", f"Relación de {mor_ratio}% (< 95.0%): indica impurezas orgánicas o mecánicas.")

    la = mec.get("laCoefPct")
    if la is not None:
        if la > 40.0:
            add("danger", "Desgaste Los Ángeles > 40%", f"LA = {la}%: no apto para hormigón estructural ordinario.")
        elif la > 25.0:
            add("warning", "Desgaste Los Ángeles 25%–40%", f"LA = {la}%: no apto para hormigones de alta resistencia o desgaste superficial severo.")

    lajas = mec.get("iLajasPct")
    if lajas is not None and lajas > 35.0:
        add("danger", "Índice de Lajas Excesivo (> 35%)", f"I_lajas = {lajas}%: compromete docilidad, bombeo y compactación.")

    cf = mec.get("cf")
    if cf is not None and cf < 0.15:
        add("warning", "Partículas Alargadas (C_f < 0.15)", f"Coeficiente de forma {cf}: aumentar plastificante (+0.15%) o revisar trituración.")

    # 4. Pureza y Química (en todos los orígenes)
    ea = qm.get("eaPct")
    if ea is not None:
        if ea < 70.0:
            add("danger", "Contaminación Arcillosa Crítica (EA < 70%)", f"EA = {ea}%: requiere lavado enérgico antes de usar en hormigón estructural.")
        elif ea < 75.0:
            add("warning", "Equivalente de Arena Intermedio (70%–75%)", f"EA = {ea}%: restringido únicamente a exposición no agresiva.")

    cl = qm.get("clorurosPct")
    cl_dict = qm.get("clorurosDictamen") or {}
    if cl is not None:
        if origen == "rodado_mar":
            add(
                "warning" if cl_dict.get("estado") == "apto" else "danger",
                "Árido de Origen Marino (Control de Cloruros)",
                f"Cl⁻ = {cl}% (límite {cl_dict.get('limitePct')}% para hormigón {tipo_hormigon}). Exige lavado con agua dulce.",
            )
        elif cl_dict.get("estado") == "rechazo":
            add(
                "danger",
                "Exceso de Cloruros (Riesgo de Corrosión)",
                f"Cl⁻ = {cl}% supera el límite de {cl_dict.get('limitePct')}% para hormigón {tipo_hormigon}.",
            )

    so3 = qm.get("sulfatosSo3Pct")
    if so3 is not None and so3 > 0.8:
        add("danger", "Exceso de Sulfatos (SO₃ > 0.8%)", f"SO₃ = {so3}%: alto riesgo de formación destructiva de etringita.")

    ras = qm.get("rasMineralogy")
    if ras and ras != "sano":
        add("warning", f"Peligro RAS / Álcali-Agregado ({ras})", "Usar cementos con adiciones puzolánicas/escoria (CPP, CPE o LC3) o limitar álcalis.")

    ds = qm.get("deltaSPiritasPct")
    if ds is not None and ds > 0.25:
        add("danger", "Sulfuros Oxidables / Piritas (> 0.25%)", f"ΔS = {ds}%: riesgo crítico de expansiones tardías y manchas férricas.")

    # 5. Granulometría
    if gran.get("tipoCurva") == "discontinua":
        add("warning", "Granulometría Discontinua", "Faltan fracciones intermedias: controlar segregación y exudación.")

    return recs
