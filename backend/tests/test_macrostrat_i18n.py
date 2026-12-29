"""
Tests unitarios de traducción determinística al español geotécnico para Macrostrat
e integración con `_parse_macrostrat` y `_generar_alertas_campana`.
"""

from __future__ import annotations

import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from backend.suelos.macrostrat_i18n import (
    translate_macrostrat_age,
    translate_macrostrat_description,
    translate_macrostrat_lith,
    translate_macrostrat_unit_name,
)
from backend.suelos.prediagnostico import _generar_alertas_campana, _parse_macrostrat


def test_traducciones_deterministicas_unidades():
    assert translate_macrostrat_unit_name("Quaternary Siliciclastic") == "Silicoclástico del Cuaternario"
    assert translate_macrostrat_unit_name("Holocene Alluvium") == "Aluvión del Holoceno"
    assert translate_macrostrat_unit_name("Pleistocene Loess") == "Loess del Pleistoceno"
    assert translate_macrostrat_unit_name("Neogene Siliciclastic") == "Silicoclástico del Neógeno"
    assert translate_macrostrat_unit_name("Cretaceous Carbonate") == "Carbonático del Cretácico"
    assert translate_macrostrat_unit_name("Cenozoic sedimentary rocks") == "Rocas sedimentarias cenozoicas"
    assert translate_macrostrat_unit_name("Quaternary unconsolidated deposits") == "Depósitos no consolidados del Cuaternario"

    # Nombres propios locales preservados intactos
    assert translate_macrostrat_unit_name("Formación Pampeana") == "Formación Pampeana"
    assert translate_macrostrat_unit_name("Pampeano") == "Pampeano"
    assert translate_macrostrat_unit_name("Puelches") == "Puelches"
    assert translate_macrostrat_unit_name("Unidad Basal") == "Unidad Basal"


def test_traducciones_edades_y_coma_decimal():
    assert translate_macrostrat_age("Quaternary (2.6–0.0 Ma)") == "Cuaternario (2,6–0,0 Ma)"
    assert translate_macrostrat_age("2.6-0.0 Ma") == "2,6–0,0 Ma"
    assert translate_macrostrat_age("Early Pleistocene") == "Pleistoceno temprano"
    assert translate_macrostrat_age("Late Cretaceous") == "Cretácico tardío"
    assert translate_macrostrat_age("Pleistocene – Holocene") == "Pleistoceno – Holoceno"


def test_traducciones_litologia_y_capitalizacion():
    assert translate_macrostrat_lith("Siliciclastic") == "Silicoclástico"
    assert translate_macrostrat_lith("Cenozoic sedimentary rocks") == "Rocas sedimentarias cenozoicas"
    lith_lower = translate_macrostrat_lith("loess, limestone, gypsum evaporite")
    assert lith_lower.startswith("loess")
    assert "caliza" in lith_lower
    assert "yeso" in lith_lower

    desc = translate_macrostrat_description("Cenozoic sedimentary rocks with gypsum and limestone.")
    assert desc.startswith("Rocas sedimentarias cenozoicas")
    assert "yeso" in desc
    assert "caliza" in desc


def test_parse_macrostrat_y_alertas_bilingues():
    raw = {
        "success": {
            "data": [
                {
                    "name": "Quaternary Siliciclastic",
                    "strat_name": "Quaternary Siliciclastic",
                    "lith": "Siliciclastic, gypsum evaporite, limestone",
                    "t_int_name": "Quaternary",
                    "b_int_name": "Quaternary",
                    "t_age": 0.0,
                    "b_age": 2.6,
                    "descrip": "Cenozoic sedimentary rocks with eolian loess.",
                    "source_id": "42",
                },
                {
                    "name": "Neogene Siliciclastic",
                    "strat_name": "Neogene Siliciclastic",
                    "lith": "sandstone",
                },
            ]
        }
    }
    parsed = _parse_macrostrat(raw)
    assert parsed is not None
    assert parsed["unidad"] == "Silicoclástico del Cuaternario"
    assert parsed["edad"] == "Cuaternario (2,6–0,0 Ma)"
    assert parsed["litologia"].startswith("Silicoclástico")
    assert "yeso" in parsed["litologia"]
    assert "caliza" in parsed["litologia"]
    assert parsed["descripcion"] is not None
    assert parsed["descripcion"].startswith("Rocas sedimentarias cenozoicas")
    assert parsed["unidadesSecundarias"] == ["Silicoclástico del Neógeno"]

    alerts = _generar_alertas_campana(None, parsed)
    codes = {a["codigo"] for a in alerts}
    assert "SULFATOS_ACIDEZ" in codes
    assert "KARST_CARBONATOS" in codes
    assert "COLAPSABILIDAD_LOESS" in codes
