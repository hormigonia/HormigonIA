"""
Catálogo exhaustivo de los 25 endpoints del backend (4 GET + 21 POST):
- Payloads base válidos
- Rutas numéricas con rangos esperados para sondas de frontera y valores tóxicos
- Casos físicamente absurdos o normativamente inválidos que el backend debería rechazar o alertar
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class NumericBound:
    """Rango físico/esquema esperado para un campo numérico."""

    min_val: float | None = None
    max_val: float | None = None
    min_exclusive: bool = False
    max_exclusive: bool = False


@dataclass(frozen=True)
class AbsurdCase:
    """Combinación físicamente absurda o inválida."""

    name: str
    payload: dict[str, Any]
    description: str
    expect_reject: bool = True


@dataclass(frozen=True)
class EndpointSpec:
    """Especificación de ataque para un endpoint."""

    key: str
    module: str
    method: str
    path: str
    baseline: dict[str, Any] | None = None
    numeric_fields: dict[str, NumericBound] = field(default_factory=dict)
    absurd_cases: list[AbsurdCase] = field(default_factory=list)
    supports_extra_forbid: bool = True


# ---------------------------------------------------------------------------
# Valores tóxicos y sondas de frontera determinísticas
# ---------------------------------------------------------------------------
RAW_TOXIC_NUMBERS: list[tuple[str, Any]] = [
    ("raw_nan", "NaN"),
    ("raw_inf", "Infinity"),
    ("raw_neg_inf", "-Infinity"),
]

TYPED_TOXIC_VALUES: list[tuple[str, Any]] = [
    ("null", None),
    ("empty_str", ""),
    ("numeric_str", "300"),
    ("bool_true", True),
    ("bool_false", False),
    ("empty_list", []),
    ("nested_obj", {"nested": 1}),
]

GENERIC_BOUNDARY_VALUES: list[tuple[str, float]] = [
    ("zero", 0.0),
    ("neg_zero", -0.0),
    ("minus_one", -1.0),
    ("minus_1e9", -1e9),
    ("tiny_pos", 1e-9),
    ("plus_1e9", 1e9),
    ("huge_1e160", 1e160),
]


# ---------------------------------------------------------------------------
# Payloads base reutilizables
# ---------------------------------------------------------------------------
ASTM_SIEVES = [37.5, 25.0, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15]
ASTM_SAND = [100.0, 100.0, 100.0, 100.0, 96.0, 84.0, 62.0, 38.0, 16.0, 4.0]
ASTM_GRAVILLA = [100.0, 100.0, 98.0, 65.0, 20.0, 5.0, 1.0, 0.0, 0.0, 0.0]
ASTM_GRAVA = [100.0, 82.0, 45.0, 8.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0]
ASTM_GRAVA2 = [75.0, 30.0, 10.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]

SYNTHETIC_HOURLY = {
    "time": [f"2026-12-16T{h:02d}:00" for h in range(24)],
    "temperature_2m": [20.0 + (h % 8) for h in range(24)],
    "relative_humidity_2m": [55.0] * 24,
    "wind_speed_10m": [12.0] * 24,
    "precipitation": [0.0] * 24,
    "precipitation_probability": [10.0] * 24,
}


def build_catalog() -> list[EndpointSpec]:
    """Devuelve la especificación completa de los 25 endpoints bajo auditoría."""
    specs: list[EndpointSpec] = []

    # =======================================================================
    # 1. SUELOS (8 endpoints: 1 GET + 7 POST)
    # =======================================================================
    specs.append(EndpointSpec(key="suelos_ejemplos", module="suelos", method="GET", path="/api/suelos/ejemplos"))

    specs.append(
        EndpointSpec(
            key="suelos_base_cte",
            module="suelos",
            method="POST",
            path="/api/suelos/base-cte",
            baseline={
                "variabilidad": "baja",
                "cimentacionHabitual": "directa",
                "rellenoAntropicoEspesorM": 0.0,
                "pendienteGrados": 3.0,
                "phSolucionSaturada": 7.0,
                "presenciaSalesSolubles": False,
            },
            numeric_fields={
                "rellenoAntropicoEspesorM": NumericBound(0.0, 1000.0),
                "pendienteGrados": NumericBound(0.0, 90.0),
                "phSolucionSaturada": NumericBound(0.0, 14.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "relleno_negativo",
                    {"rellenoAntropicoEspesorM": -5.0},
                    "Espesor de relleno negativo.",
                ),
                AbsurdCase(
                    "ph_fuera_rango",
                    {"phSolucionSaturada": 16.5},
                    "pH > 14 imposible químicamente.",
                ),
                AbsurdCase(
                    "pendiente_mayor_90",
                    {"pendienteGrados": 120.0},
                    "Pendiente topográfica > 90°.",
                ),
                AbsurdCase(
                    "booleano_contradictorio_relleno",
                    {"rellenoMenorIgual3m": True, "rellenoAntropicoEspesorM": 15.0},
                    "Contradicción lógica: rellenoMenorIgual3m=True con espesor=15 m.",
                    expect_reject=False,  # revisar comportamiento
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="suelos_fisicas",
            module="suelos",
            method="POST",
            path="/api/suelos/fisicas",
            baseline={
                "diametroCm": 5.0,
                "alturaCm": 10.0,
                "psG": 365.75,
                "gammaSGcm3": 2.7,
                "ptG": 402.325,
            },
            numeric_fields={
                "vtCm3": NumericBound(0.1, 1e6, min_exclusive=True),
                "diametroCm": NumericBound(0.5, 200.0, min_exclusive=True),
                "alturaCm": NumericBound(0.5, 500.0, min_exclusive=True),
                "psG": NumericBound(0.1, 5e6, min_exclusive=True),
                "ptG": NumericBound(0.1, 6e6, min_exclusive=True),
                "humedadPct": NumericBound(0.0, 1000.0),
                "gammaSGcm3": NumericBound(1.0, 5.5),
                "vsCm3": NumericBound(0.05, 1e6, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase(
                    "vacio_sin_datos",
                    {},
                    "Payload vacío {} en endpoint físico.",
                ),
                AbsurdCase(
                    "gamma_s_oro_o_imposible",
                    {"diametroCm": 5.0, "alturaCm": 10.0, "psG": 300.0, "gammaSGcm3": 25.0},
                    "Peso específico de partículas sólido=25 g/cm³ (> osmio).",
                ),
                AbsurdCase(
                    "gamma_s_muy_bajo",
                    {"diametroCm": 5.0, "alturaCm": 10.0, "psG": 10.0, "gammaSGcm3": 0.1},
                    "gammaSGcm3 = 0.1 g/cm³ imposible para suelo mineral/orgánico.",
                ),
                AbsurdCase(
                    "humedad_negativa",
                    {"diametroCm": 5.0, "alturaCm": 10.0, "psG": 200.0, "gammaSGcm3": 2.65, "humedadPct": -15.0},
                    "Humedad negativa -15%.",
                ),
                AbsurdCase(
                    "pt_menor_ps",
                    {"vtCm3": 196.35, "psG": 350.0, "gammaSGcm3": 2.7, "ptG": 300.0},
                    "Peso total menor que peso seco.",
                ),
                AbsurdCase(
                    "vs_mayor_vt",
                    {"vtCm3": 100.0, "psG": 300.0, "gammaSGcm3": 2.7},
                    "Volumen de sólidos supera volumen total.",
                ),
                AbsurdCase(
                    "sr_mayor_100",
                    {"vtCm3": 100.0, "psG": 180.0, "gammaSGcm3": 2.7, "ptG": 230.0},
                    "Grado de saturación > 100%.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="suelos_atterberg",
            module="suelos",
            method="POST",
            path="/api/suelos/atterberg",
            baseline={
                "metodoLL": "astm",
                "puntosLL": [
                    {"golpes": 37, "humedadPct": 15.0},
                    {"golpes": 28, "humedadPct": 22.0},
                    {"golpes": 19, "humedadPct": 26.0},
                    {"golpes": 13, "humedadPct": 33.0},
                ],
                "lpPct": 5.42,
                "humedadNaturalPct": 8.0,
            },
            numeric_fields={
                "llPct": NumericBound(0.0, 500.0, min_exclusive=True),
                "lpPct": NumericBound(0.0, 500.0),
                "humedadNaturalPct": NumericBound(0.0, 500.0),
                "puntosLL.0.golpes": NumericBound(1.0, 500.0),
                "puntosLL.0.humedadPct": NumericBound(0.0, 500.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase("vacio_sin_datos", {}, "Payload vacío {}."),
                AbsurdCase(
                    "lp_mayor_ll",
                    {"llPct": 25.0, "lpPct": 40.0, "humedadNaturalPct": 20.0},
                    "Límite plástico mayor que límite líquido (advertencia orientativa, IP=0).",
                    expect_reject=False,
                ),
                AbsurdCase(
                    "golpes_cero",
                    {"metodoLL": "astm", "puntosLL": [{"golpes": 0, "humedadPct": 20.0}, {"golpes": 25, "humedadPct": 25.0}], "lpPct": 12.0},
                    "N=0 golpes en cuchara de Casagrande (log(0) indefinido).",
                ),
                AbsurdCase(
                    "humedad_negativa",
                    {"llPct": 30.0, "lpPct": 15.0, "humedadNaturalPct": -10.0},
                    "Humedad natural negativa.",
                ),
                AbsurdCase(
                    "pendiente_invertida_casagrande",
                    {
                        "metodoLL": "astm",
                        "puntosLL": [
                            {"golpes": 12, "humedadPct": 15.0},
                            {"golpes": 38, "humedadPct": 35.0},
                        ],
                        "lpPct": 10.0,
                    },
                    "Más golpes requiere mayor humedad (curva física invertida).",
                    expect_reject=False,
                ),
                AbsurdCase(
                    "peso_seco_mayor_humedo_lp",
                    {
                        "llPct": 35.0,
                        "determinacionesLP": [
                            {"pesoRecipiente": 10.0, "pesoRecipienteHumedo": 14.0, "pesoRecipienteSeco": 18.0}
                        ],
                    },
                    "Peso recipiente seco > húmedo en LP.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="suelos_granulometria",
            module="suelos",
            method="POST",
            path="/api/suelos/granulometria",
            baseline={
                "norma": "UNE",
                "tamices": [
                    {"tamiz": "40 mm", "aberturaMm": 40.0, "pasantePct": 100.0},
                    {"tamiz": "25 mm", "aberturaMm": 25.0, "pasantePct": 78.0},
                    {"tamiz": "20 mm", "aberturaMm": 20.0, "pasantePct": 60.24},
                    {"tamiz": "12.5 mm", "aberturaMm": 12.5, "pasantePct": 45.0},
                    {"tamiz": "6.3 mm", "aberturaMm": 6.3, "pasantePct": 31.35},
                    {"tamiz": "2.0 mm", "aberturaMm": 2.0, "pasantePct": 20.0},
                    {"tamiz": "0.40 mm", "aberturaMm": 0.4, "pasantePct": 10.4},
                    {"tamiz": "0.08 mm", "aberturaMm": 0.08, "pasantePct": 3.0},
                ],
            },
            numeric_fields={
                "masaTotalG": NumericBound(0.0, 1e6, min_exclusive=True),
                "fondoG": NumericBound(0.0, 1e6),
                "finosPct": NumericBound(0.0, 100.0),
                "gravaTotalPct": NumericBound(0.0, 100.0),
                "arenaTotalPct": NumericBound(0.0, 100.0),
                "d10": NumericBound(0.0, 500.0, min_exclusive=True),
                "d30": NumericBound(0.0, 500.0, min_exclusive=True),
                "d60": NumericBound(0.0, 500.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase("vacio_sin_datos", {}, "Payload vacío {}."),
                AbsurdCase(
                    "fracciones_no_suman_100",
                    {"norma": "UNE", "d10": 0.2, "d30": 1.0, "d60": 5.0, "gravaTotalPct": 70.0, "arenaTotalPct": 60.0, "finosPct": 30.0},
                    "Grava + Arena + Finos = 160% != 100%.",
                ),
                AbsurdCase(
                    "d10_mayor_d60",
                    {"norma": "UNE", "d10": 10.0, "d30": 5.0, "d60": 1.0, "gravaTotalPct": 50.0, "arenaTotalPct": 45.0, "finosPct": 5.0},
                    "Orden invertido D10 > D30 > D60 (advertencia orientativa).",
                    expect_reject=False,
                ),
                AbsurdCase(
                    "curva_no_monotona_tamices",
                    {
                        "norma": "UNE",
                        "tamices": [
                            {"tamiz": "20 mm", "aberturaMm": 20.0, "pasantePct": 40.0},
                            {"tamiz": "2.0 mm", "aberturaMm": 2.0, "pasantePct": 95.0},
                            {"tamiz": "0.08 mm", "aberturaMm": 0.08, "pasantePct": 120.0},
                        ],
                    },
                    "Tamiz menor tiene mayor % pasante y > 100%.",
                ),
                AbsurdCase(
                    "abertura_negativa",
                    {
                        "norma": "ASTM",
                        "tamices": [
                            {"tamiz": "bad", "aberturaMm": -4.75, "pasantePct": 50.0},
                            {"tamiz": "2", "aberturaMm": 2.0, "pasantePct": 20.0},
                        ],
                    },
                    "Abertura de tamiz negativa.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="suelos_reconocimiento",
            module="suelos",
            method="POST",
            path="/api/suelos/reconocimiento",
            baseline={
                "grupoTerreno": "T1",
                "tipoConstruccion": "C2",
                "superficiePlantaM2": 450.0,
                "nivelFreatico": False,
                "terrenoExcavable": True,
                "requiereSPT": True,
                "requiereMuestrasInalteradas": True,
            },
            numeric_fields={
                "plantas": NumericBound(0.0, 250.0),
                "superficiePlantaM2": NumericBound(0.0, 1e6, min_exclusive=True),
                "profundidadPrevistaM": NumericBound(0.0, 200.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase(
                    "superficie_negativa",
                    {"grupoTerreno": "T1", "tipoConstruccion": "C1", "superficiePlantaM2": -100.0},
                    "Superficie en planta negativa.",
                ),
                AbsurdCase(
                    "profundidad_negativa",
                    {"grupoTerreno": "T1", "tipoConstruccion": "C1", "profundidadPrevistaM": -12.0},
                    "Profundidad prevista negativa.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="suelos_spt",
            module="suelos",
            method="POST",
            path="/api/suelos/spt",
            baseline={
                "lecturas": [
                    {"profundidadM": 2.0, "n0_15": 3, "n15_30": 5, "n30_45": 6},
                    {"profundidadM": 5.0, "n0_15": 10, "n15_30": 13, "n30_45": 16},
                ]
            },
            numeric_fields={
                "lecturas.0.profundidadM": NumericBound(0.0, 300.0),
                "lecturas.0.n0_15": NumericBound(0.0, 200.0),
                "lecturas.0.n15_30": NumericBound(0.0, 200.0),
                "lecturas.0.n30_45": NumericBound(0.0, 200.0),
            },
            absurd_cases=[
                AbsurdCase("lecturas_vacia", {"lecturas": []}, "Lista de lecturas vacía."),
                AbsurdCase(
                    "golpes_negativos",
                    {"lecturas": [{"profundidadM": 2.0, "n0_15": -3, "n15_30": 5, "n30_45": 6}]},
                    "Número de golpes SPT negativo.",
                ),
                AbsurdCase(
                    "profundidad_negativa",
                    {"lecturas": [{"profundidadM": -4.0, "n0_15": 3, "n15_30": 5, "n30_45": 6}]},
                    "Profundidad SPT negativa.",
                ),
                AbsurdCase(
                    "golpes_desmedidos_5000",
                    {"lecturas": [{"profundidadM": 2.0, "n0_15": 5000, "n15_30": 5000, "n30_45": 5000}]},
                    "5000 golpes sin cortar por rechazo en tramo.",
                    expect_reject=False,
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="suelos_proctor",
            module="suelos",
            method="POST",
            path="/api/suelos/proctor",
            baseline={
                "opciones": {"preset": "UNE_NORMAL", "volumenMoldeCm3": 1000.0, "gammaSGcm3": 2.65},
                "puntos": [
                    {"pMoldeSueloAguaG": 6925.0, "pMoldeG": 5230.0, "humedadPct": 10.96},
                    {"pMoldeSueloAguaG": 7060.0, "pMoldeG": 5230.0, "humedadPct": 12.5},
                    {"pMoldeSueloAguaG": 7215.0, "pMoldeG": 5230.0, "humedadPct": 14.5},
                    {"pMoldeSueloAguaG": 7205.0, "pMoldeG": 5230.0, "humedadPct": 16.5},
                    {"pMoldeSueloAguaG": 7130.0, "pMoldeG": 5230.0, "humedadPct": 18.5},
                ],
                "controlObra": {
                    "gammaDMaxGcm3": 1.75,
                    "diametroCm": 6.0,
                    "alturaCm": 10.0,
                    "pNatG": 534.94,
                    "perdidaAguaG": 63.0,
                    "exigenciaPct": 95.0,
                },
            },
            numeric_fields={
                "opciones.volumenMoldeCm3": NumericBound(100.0, 20000.0),
                "opciones.gammaSGcm3": NumericBound(1.2, 5.5),
                "controlObra.gammaDMaxGcm3": NumericBound(0.8, 3.5),
                "controlObra.exigenciaPct": NumericBound(50.0, 105.0),
                "controlObra.pNatG": NumericBound(0.0, 250000.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase("vacio_sin_datos", {}, "Payload vacío {}."),
                AbsurdCase(
                    "molde_menor_peso_vacio",
                    {
                        "opciones": {"volumenMoldeCm3": 1000.0},
                        "punto": {"pMoldeSueloAguaG": 4000.0, "pMoldeG": 5230.0, "humedadPct": 12.0},
                    },
                    "Molde + suelo pesa menos que molde vacío.",
                ),
                AbsurdCase(
                    "densidad_seca_imposible_10",
                    {
                        "opciones": {"gammaSGcm3": 2.65},
                        "puntos": [
                            {"humedadPct": 10.0, "gammaDGcm3": 10.0},
                            {"humedadPct": 12.0, "gammaDGcm3": 11.0},
                            {"humedadPct": 14.0, "gammaDGcm3": 9.5},
                        ],
                    },
                    "Densidad seca Proctor = 11 g/cm³ (> gammaS y > curva saturación).",
                ),
                AbsurdCase(
                    "control_obra_agua_mayor_pnat",
                    {
                        "controlObra": {
                            "gammaDMaxGcm3": 1.75,
                            "diametroCm": 6.0,
                            "alturaCm": 10.0,
                            "pNatG": 100.0,
                            "perdidaAguaG": 150.0,
                        }
                    },
                    "Pérdida de agua mayor que peso natural de la muestra.",
                ),
            ],
        )
    )

    # =======================================================================
    # 2. ÁRIDOS (4 endpoints: 1 GET + 3 POST)
    # =======================================================================
    specs.append(EndpointSpec(key="aridos_ejemplos", module="aridos", method="GET", path="/api/aridos/ejemplos"))

    specs.append(
        EndpointSpec(
            key="aridos_evaluar",
            module="aridos",
            method="POST",
            path="/api/aridos/evaluar",
            baseline={
                "tipoArido": "arena",
                "origenArido": "rodado_rio",
                "norma": "ASTM",
                "tipoHormigon": "armado",
                "mRecG": 3200.0,
                "mLlenoG": 19700.0,
                "vRecL": 10.0,
                "mSecoG": 1000.0,
                "vAguaIniMl": 500.0,
                "vAguaFinMl": 880.0,
                "vConjL": 600.0,
                "mHumedoG": 1050.0,
                "mSecadoG": 1000.0,
                "mTaraG": 100.0,
                "mSssG": 1010.0,
                "mSecoEstufaG": 1000.0,
                "finosMuestraG": 2000.0,
                "finosOllaG": 45.0,
                "finosOrigen": "rodado",
                "eaArcillaMm": 100.0,
                "eaArenaMm": 78.0,
                "clorurosPct": 0.02,
                "sulfatosSo3Pct": 0.05,
                "rasMineralogy": "sano",
                "azufreTotalPct": 0.15,
                "tamices": [
                    {"aberturaMm": 4.75, "retenidoG": 25.0},
                    {"aberturaMm": 2.36, "retenidoG": 115.0},
                    {"aberturaMm": 1.18, "retenidoG": 240.0},
                    {"aberturaMm": 0.6, "retenidoG": 280.0},
                    {"aberturaMm": 0.3, "retenidoG": 200.0},
                    {"aberturaMm": 0.15, "retenidoG": 110.0},
                    {"aberturaMm": 0.0, "retenidoG": 30.0},
                ],
            },
            numeric_fields={
                "rhoConjKgDm3": NumericBound(0.05, 6.0),
                "rhoRelGCm3": NumericBound(0.1, 6.5),
                "humedadPct": NumericBound(0.0, 200.0),
                "clorurosPct": NumericBound(0.0, 100.0),
                "sulfatosSo3Pct": NumericBound(0.0, 100.0),
                "azufreTotalPct": NumericBound(0.0, 100.0),
                "eaArcillaMm": NumericBound(0.0, 1000.0, min_exclusive=True),
                "eaArenaMm": NumericBound(0.0, 1000.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "rho_conj_mayor_rho_rel",
                    {"tipoArido": "arena", "rhoConjKgDm3": 2.9, "rhoRelGCm3": 2.5},
                    "Densidad aparente supera densidad real (oquedad negativa).",
                ),
                AbsurdCase(
                    "humedad_negativa",
                    {"tipoArido": "arena", "humedadPct": -5.0},
                    "Humedad negativa en árido.",
                ),
                AbsurdCase(
                    "cloruros_negativos",
                    {"tipoArido": "arena", "clorurosPct": -0.2},
                    "Porcentaje de cloruros negativo.",
                ),
                AbsurdCase(
                    "v_agua_fin_menor_ini",
                    {"tipoArido": "arena", "mSecoG": 1000.0, "vAguaIniMl": 500.0, "vAguaFinMl": 450.0},
                    "Volumen final en picnómetro menor al inicial.",
                ),
                AbsurdCase(
                    "finos_olla_mayor_muestra",
                    {"tipoArido": "arena", "finosMuestraG": 500.0, "finosOllaG": 600.0},
                    "Masa de finos lavados > masa de muestra.",
                ),
                AbsurdCase(
                    "ea_arena_mayor_arcilla",
                    {"tipoArido": "arena", "eaArcillaMm": 80.0, "eaArenaMm": 95.0},
                    "Lectura de arena superior a arcilla (EA > 100%).",
                ),
                AbsurdCase(
                    "tamices_todos_cero",
                    {"tipoArido": "arena", "tamices": [{"aberturaMm": 4.75, "retenidoG": 0.0}, {"aberturaMm": 2.36, "retenidoG": 0.0}]},
                    "Tamices con masa retenida total = 0.",
                    expect_reject=False,
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="aridos_iteraciones",
            module="aridos",
            method="POST",
            path="/api/aridos/iteraciones",
            baseline={
                "tipoArido": "arena",
                "modeloEstadistico": "mean",
                "iteraciones": [
                    {"id": "1", "humedadPct": 4.5, "rhoConjKgDm3": 1.52, "rhoRelGCm3": 2.62},
                    {"id": "2", "humedadPct": 4.9, "rhoConjKgDm3": 1.55, "rhoRelGCm3": 2.63},
                ],
            },
            numeric_fields={},
            absurd_cases=[
                AbsurdCase("iteraciones_vacia", {"iteraciones": []}, "Lista de iteraciones vacía."),
                AbsurdCase(
                    "todas_inactivas",
                    {"iteraciones": [{"id": "1", "active": False, "humedadPct": 4.5}]},
                    "Todas las iteraciones marcadas como inactivas.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="aridos_fuller",
            module="aridos",
            method="POST",
            path="/api/aridos/fuller",
            baseline={
                "norma": "UNE",
                "dFullerMm": 32.0,
                "aridos": [
                    {"nombre": "Arena (A)", "slot": "arena", "mg": 3.33},
                    {"nombre": "Grava (G)", "slot": "grava", "mg": 8.79},
                ],
            },
            numeric_fields={
                "dFullerMm": NumericBound(1.0, 500.0),
                "mgFullerObjetivo": NumericBound(0.0, 20.0),
                "aridos.0.mg": NumericBound(0.0, 20.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "un_solo_arido",
                    {"norma": "UNE", "dFullerMm": 32.0, "aridos": [{"nombre": "A", "mg": 3.5}]},
                    "Solo 1 árido (mínimo 2).",
                ),
                AbsurdCase(
                    "mgs_identicos",
                    {
                        "norma": "UNE",
                        "dFullerMm": 32.0,
                        "aridos": [
                            {"nombre": "A1", "slot": "arena", "mg": 5.0},
                            {"nombre": "A2", "slot": "grava", "mg": 5.0},
                        ],
                    },
                    "Dos áridos con idéntico Módulo Granulométrico (denominador 0).",
                ),
            ],
        )
    )

    # =======================================================================
    # 3. HORMIGÓN (2 endpoints: 1 GET + 1 POST)
    # =======================================================================
    specs.append(EndpointSpec(key="hormigon_normas", module="hormigon", method="GET", path="/api/hormigon/normas"))

    specs.append(
        EndpointSpec(
            key="hormigon_dosificar",
            module="hormigon",
            method="POST",
            path="/api/hormigon/dosificar",
            baseline={
                "norma": "CIRSOC_201",
                "clasesExposicion": ["A2"],
                "sieveStandard": "ASTM",
                "sieveSizes": ASTM_SIEVES,
                "sandPassing": ASTM_SAND,
                "gravillaPassing": ASTM_GRAVILLA,
                "gravaPassing": ASTM_GRAVA,
                "numAggregates": 3,
                "designMethod": "bolomey",
                "splitSieveSize": 4.75,
                "maxSieveSizeD": 25.0,
                "bolomeyA": 12.0,
                "gravillaRatio": 0.30,
                "gravaRatio": 0.35,
                "concreteClass": "H25",
                "batchVolume": 1.0,
                "batch_volume_unit": "m3",
                "targetWC": 0.48,
                "airPct": 1.5,
                "densCement": 1400.0,
                "coefCement": 0.47,
                "densSand": 1650.0,
                "coefSand": 0.63,
                "densGravilla": 1600.0,
                "coefGravilla": 0.51,
                "densGrava": 1600.0,
                "coefGrava": 0.51,
                "moistSand": 40.0,
                "absSand": 0.8,
                "moistGravilla": 10.0,
                "absGravilla": 0.5,
                "moistGrava": 10.0,
                "absGrava": 0.5,
                "customCement": 350.0,
                "additives": [],
            },
            numeric_fields={
                "batchVolume": NumericBound(0.0, 100000.0, min_exclusive=True),
                "targetWC": NumericBound(0.20, 1.20),
                "airPct": NumericBound(0.0, 25.0),
                "customCement": NumericBound(100.0, 1000.0),
                "densCement": NumericBound(800.0, 2500.0),
                "coefCement": NumericBound(0.25, 0.85),
                "gravillaRatio": NumericBound(0.0, 1.0),
                "gravaRatio": NumericBound(0.0, 1.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "ratios_manuales_suman_mas_de_1",
                    {
                        "norma": "CIRSOC_201",
                        "clasesExposicion": ["A1"],
                        "sieveSizes": ASTM_SIEVES,
                        "sandPassing": ASTM_SAND,
                        "gravillaPassing": ASTM_GRAVILLA,
                        "gravaPassing": ASTM_GRAVA,
                        "numAggregates": 3,
                        "designMethod": "manual",
                        "batchVolume": 1.0,
                        "batch_volume_unit": "m3",
                        "targetWC": 0.48,
                        "gravillaRatio": 0.8,
                        "gravaRatio": 0.8,
                    },
                    "Suma de gravillaRatio + gravaRatio = 1.6 > 1.0 (arena negativa).",
                ),
                AbsurdCase(
                    "cruce_normativo_cirsoc_xc4",
                    {
                        "norma": "CIRSOC_201",
                        "clasesExposicion": ["XC4"],
                        "sieveSizes": ASTM_SIEVES,
                        "sandPassing": ASTM_SAND,
                        "gravillaPassing": ASTM_GRAVILLA,
                        "gravaPassing": ASTM_GRAVA,
                        "batchVolume": 1.0,
                        "batch_volume_unit": "m3",
                        "targetWC": 0.48,
                    },
                    "Clase europea XC4 mezclada con norma CIRSOC_201.",
                ),
                AbsurdCase(
                    "densidad_real_imposible_y_pasta_mayor_1000",
                    {
                        "norma": "CIRSOC_201",
                        "clasesExposicion": ["A1"],
                        "sieveSizes": ASTM_SIEVES,
                        "sandPassing": ASTM_SAND,
                        "gravillaPassing": ASTM_GRAVILLA,
                        "gravaPassing": ASTM_GRAVA,
                        "batchVolume": 1.0,
                        "batch_volume_unit": "m3",
                        "targetWC": 0.90,
                        "customCement": 1100.0,
                        "useCustomCement": True,
                        "airPct": 20.0,
                    },
                    "Volumen de pasta + aire excede 1000 L/m³ (áridos <= 0).",
                ),
                AbsurdCase(
                    "wc_absurdamente_bajo",
                    {
                        "norma": "CIRSOC_201",
                        "clasesExposicion": ["A1"],
                        "sieveSizes": ASTM_SIEVES,
                        "sandPassing": ASTM_SAND,
                        "gravillaPassing": ASTM_GRAVILLA,
                        "gravaPassing": ASTM_GRAVA,
                        "batchVolume": 1.0,
                        "batch_volume_unit": "m3",
                        "targetWC": 0.01,
                    },
                    "Relación a/c = 0.01 físicamente imposible sin pasta fluida.",
                ),
            ],
        )
    )

    # =======================================================================
    # 4. PRODUCCIÓN (6 POST)
    # =======================================================================
    specs.append(
        EndpointSpec(
            key="produccion_reologia_simular",
            module="produccion",
            method="POST",
            path="/api/produccion/reologia/simular",
            baseline={
                "sTarget": 100.0,
                "tempAmbient": 25.0,
                "tempWater": 15.0,
                "tempCement": 20.0,
                "rh": 50.0,
                "wind": 10.0,
                "k20": 0.01,
                "cementBaseM3": 350.0,
                "sandDryWeight": 800.0,
                "gravillaDryWeight": 300.0,
                "gravaDryWeight": 700.0,
                "grava2DryWeight": 0.0,
                "waterTargetM3": 185.0,
            },
            numeric_fields={
                "sTarget": NumericBound(0.0, 300.0),
                "tempAmbient": NumericBound(-60.0, 70.0),
                "tempWater": NumericBound(0.0, 90.0),
                "rh": NumericBound(0.0, 100.0),
                "wind": NumericBound(0.0, 200.0),
                "cementBaseM3": NumericBound(50.0, 1000.0),
                "waterTargetM3": NumericBound(60.0, 380.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "densidad_real_50",
                    {"densityReal": 50.0, "cementBaseM3": 350.0, "waterTargetM3": 185.0},
                    "Densidad real 50 kg/m³ absurda para hormigón.",
                ),
                AbsurdCase(
                    "agua_1_litro_cemento_1200",
                    {"cementBaseM3": 1200.0, "waterTargetM3": 1.0},
                    "a/c = 0.00083 imposible.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="produccion_reologia_corregir",
            module="produccion",
            method="POST",
            path="/api/produccion/reologia/corregir",
            baseline={
                "sTarget": 100.0,
                "s1": 80.0,
                "t1": 15.0,
                "tc": 22.0,
                "densityReal": 2300.0,
                "cementBaseM3": 350.0,
                "sandDryWeight": 800.0,
                "gravillaDryWeight": 300.0,
                "gravaDryWeight": 700.0,
                "grava2DryWeight": 0.0,
                "waterTargetM3": 175.0,
                "wcMax": 0.50,
                "pilotVolumeL": 80.0,
                "k20": 0.01,
                "ksp": 500.0,
                "airPct": 1.5,
            },
            numeric_fields={
                "sTarget": NumericBound(0.0, 300.0),
                "s1": NumericBound(0.0, 300.0),
                "t1": NumericBound(0.0, 1000.0),
                "tc": NumericBound(-40.0, 80.0),
                "wcMax": NumericBound(0.20, 1.50),
                "pilotVolumeL": NumericBound(1.0, 50000.0),
                "airPct": NumericBound(0.0, 25.0, max_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase(
                    "pilot_volume_microscopico",
                    {"pilotVolumeL": 0.001, "sTarget": 100.0, "s1": 70.0, "wcMax": 0.50},
                    "Pastón piloto de 1 mililitro.",
                ),
                AbsurdCase(
                    "wc_max_imposible",
                    {"wcMax": 0.01, "cementBaseM3": 350.0, "waterTargetM3": 175.0},
                    "wcMax = 0.01 por debajo de hidratación mínima.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="produccion_reologia_recalcular",
            module="produccion",
            method="POST",
            path="/api/produccion/reologia/recalcular",
            baseline={
                "cementBaseM3": 350.0,
                "sandDryWeight": 800.0,
                "gravillaDryWeight": 300.0,
                "gravaDryWeight": 700.0,
                "grava2DryWeight": 0.0,
                "waterTargetM3": 175.0,
                "deltaW": 1.0,
                "deltaC": 2.0,
                "deltaSand": 0.0,
                "pilotVolumeL": 80.0,
                "densityReal": 2300.0,
                "airPct": 1.5,
            },
            numeric_fields={
                "deltaW": NumericBound(0.0, 40.0),
                "deltaC": NumericBound(0.0, 120.0),
                "deltaSand": NumericBound(0.0, 200.0),
                "pilotVolumeL": NumericBound(1.0, 50000.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "agregar_5000_litros_a_paston_10L",
                    {"pilotVolumeL": 10.0, "deltaW": 5000.0, "deltaC": 0.0},
                    "5000 L de agua extra en pastón de 10 L.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="produccion_clima",
            module="produccion",
            method="POST",
            path="/api/produccion/clima",
            baseline={
                "lat": -34.6037,
                "lon": -58.3816,
                "date": "2026-12-16",
                "time": "09:00",
                "norma": "CIRSOC_201",
                "cementCategory": "CPC40",
                "tempAmbient": 24.0,
                "tempConcrete": 22.0,
                "rh": 55.0,
                "wind": 12.0,
                "hourly": SYNTHETIC_HOURLY,
            },
            numeric_fields={
                "lat": NumericBound(-90.0, 90.0),
                "lon": NumericBound(-180.0, 180.0),
                "tempAmbient": NumericBound(-60.0, 70.0),
                "tempConcrete": NumericBound(-40.0, 80.0),
                "rh": NumericBound(0.0, 100.0),
                "wind": NumericBound(0.0, 200.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "hourly_longitudes_desiguales",
                    {
                        "lat": -34.6,
                        "lon": -58.4,
                        "hourly": {
                            "time": ["2026-12-16T09:00", "2026-12-16T10:00"],
                            "temperature_2m": [20.0],
                            "relative_humidity_2m": [],
                            "wind_speed_10m": [10.0],
                            "precipitation": [0.0],
                            "precipitation_probability": [0.0],
                        },
                    },
                    "Listas de pronóstico horario con longitudes inconsistentes.",
                    expect_reject=False,
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="produccion_recepcion",
            module="produccion",
            method="POST",
            path="/api/produccion/recepcion",
            baseline={
                "norma": "CIRSOC_201",
                "remito_numero": "REM-001",
                "clase_especificada": "H-30",
                "asentamiento_medido_cm": 10.5,
                "asentamiento_nominal_cm": 10.0,
                "temp_ambiente_c": 22.0,
                "temp_hormigon_c": 24.0,
                "tiempo_descarga_min": 45.0,
                "agua_agregada_litros": 0.0,
                "probetas_moldeadas": 4,
            },
            numeric_fields={
                "asentamiento_medido_cm": NumericBound(0.0, 30.0),
                "asentamiento_nominal_cm": NumericBound(0.0, 30.0),
                "tolerancia_cm": NumericBound(0.0, 10.0, min_exclusive=True),
                "temp_ambiente_c": NumericBound(-40.0, 65.0),
                "temp_hormigon_c": NumericBound(-20.0, 70.0),
                "tiempo_descarga_min": NumericBound(0.0, 600.0),
                "agua_agregada_litros": NumericBound(0.0, 2000.0),
                "probetas_moldeadas": NumericBound(0.0, 50.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "remito_solo_espacios",
                    {
                        "remito_numero": "   ",
                        "clase_especificada": "   ",
                        "asentamiento_medido_cm": 10.0,
                    },
                    "Remito y clase con solo espacios.",
                ),
                AbsurdCase(
                    "fecha_moldeo_invalida",
                    {
                        "remito_numero": "REM-999",
                        "clase_especificada": "H-30",
                        "asentamiento_medido_cm": 10.0,
                        "fecha_moldeo_iso": "99-99-9999",
                    },
                    "Fecha ISO malformada en recepción.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="produccion_probetas",
            module="produccion",
            method="POST",
            path="/api/produccion/probetas",
            baseline={
                "norma": "CIRSOC_201",
                "modo_control": "MODO_1",
                "fc_especificada_mpa": 30.0,
                "amasadas": [
                    {
                        "id_amasada": "A-01",
                        "edad_dias": 28,
                        "probetas": [
                            {"molde": "150x300", "carga_kn": 600.0},
                            {"molde": "150x300", "carga_kn": 615.0},
                        ],
                    }
                ],
            },
            numeric_fields={
                "fc_especificada_mpa": NumericBound(5.0, 120.0),
                "k_n_override": NumericBound(0.50, 1.20),
            },
            absurd_cases=[
                AbsurdCase(
                    "probeta_sin_carga_ni_tension",
                    {
                        "norma": "CIRSOC_201",
                        "fc_especificada_mpa": 30.0,
                        "amasadas": [{"id_amasada": "A-1", "probetas": [{"molde": "150x300"}]}],
                    },
                    "Probeta sin carga_kn ni tension_mpa.",
                ),
                AbsurdCase(
                    "personalizado_sin_dimensiones",
                    {
                        "norma": "CIRSOC_201",
                        "fc_especificada_mpa": 30.0,
                        "amasadas": [{"id_amasada": "A-1", "probetas": [{"molde": "personalizado", "carga_kn": 500.0}]}],
                    },
                    "Molde personalizado sin diametro_mm ni altura_mm.",
                ),
                AbsurdCase(
                    "esbeltez_extrema_1x800",
                    {
                        "norma": "CIRSOC_201",
                        "fc_especificada_mpa": 30.0,
                        "amasadas": [
                            {
                                "id_amasada": "A-1",
                                "probetas": [{"molde": "personalizado", "diametro_mm": 1.0, "altura_mm": 800.0, "carga_kn": 500.0}],
                            }
                        ],
                    },
                    "Probeta aguja d=1 mm, h=800 mm (tensión 636,000 MPa).",
                ),
                AbsurdCase(
                    "modo_incompat_norma",
                    {
                        "norma": "CIRSOC_201",
                        "modo_control": "ESTADISTICO_CASO_3",
                        "fc_especificada_mpa": 30.0,
                        "amasadas": [{"id_amasada": "A-1", "probetas": [{"molde": "150x300", "carga_kn": 600.0}]}],
                    },
                    "Modo de control CódE-21 mezclado con CIRSOC_201.",
                ),
            ],
        )
    )

    # =======================================================================
    # 5. OPTIMIZACIÓN Y CARBONO (5 endpoints: 1 GET + 4 POST)
    # =======================================================================
    specs.append(
        EndpointSpec(
            key="optimizacion_catalogos",
            module="optimizacion",
            method="GET",
            path="/api/optimizacion/catalogos",
        )
    )

    specs.append(
        EndpointSpec(
            key="optimizacion_carbono",
            module="optimizacion",
            method="POST",
            path="/api/optimizacion/carbono",
            baseline={
                "tipo_cemento": "CPC",
                "cemento_kg": 340.0,
                "agua_kg": 175.0,
                "superplastificante_kg": 2.5,
                "agregado_grueso_kg": 1020.0,
                "agregado_fino_kg": 780.0,
                "resistencia_mpa": 30.0,
                "perfil_transporte": "medio",
            },
            numeric_fields={
                "factor_custom": NumericBound(0.0, 2.5, min_exclusive=True),
                "cemento_kg": NumericBound(50.0, 1000.0),
                "escoria_kg": NumericBound(0.0, 800.0),
                "ceniza_kg": NumericBound(0.0, 800.0),
                "humo_silice_kg": NumericBound(0.0, 200.0),
                "agua_kg": NumericBound(0.0, 500.0),
                "superplastificante_kg": NumericBound(0.0, 80.0),
                "agregado_grueso_kg": NumericBound(0.0, 2500.0),
                "agregado_fino_kg": NumericBound(0.0, 2500.0),
                "resistencia_mpa": NumericBound(5.0, 150.0),
                "gwp_a2_a3_custom": NumericBound(0.0, 500.0),
                "gwp_real_planta": NumericBound(0.0, 1500.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase(
                    "custom_sin_factor",
                    {"tipo_cemento": "CUSTOM", "cemento_kg": 340.0, "resistencia_mpa": 30.0},
                    "Tipo CUSTOM sin factor_custom.",
                ),
                AbsurdCase(
                    "tipo_cemento_desconocido",
                    {"tipo_cemento": "INEXISTENTE_XYZ", "cemento_kg": 340.0, "resistencia_mpa": 30.0},
                    "Código de cemento inexistente.",
                ),
                AbsurdCase(
                    "resistencia_casi_cero",
                    {"tipo_cemento": "CPC", "cemento_kg": 1200.0, "resistencia_mpa": 0.001},
                    "Resistencia 0.001 MPa genera intensidad CO2 > 1,000,000 kg/MPa.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="optimizacion_predecir",
            module="optimizacion",
            method="POST",
            path="/api/optimizacion/predecir",
            baseline={
                "cemento_kg": 360.0,
                "escoria_kg": 0.0,
                "ceniza_kg": 0.0,
                "agua_kg": 180.0,
                "superplastificante_kg": 3.0,
                "agregado_grueso_kg": 1020.0,
                "agregado_fino_kg": 780.0,
                "edad_dias": 28.0,
                "cement_category": "CPC40",
                "tipo_cemento": "CPC",
            },
            numeric_fields={
                "cemento_kg": NumericBound(50.0, 1000.0),
                "escoria_kg": NumericBound(0.0, 800.0),
                "ceniza_kg": NumericBound(0.0, 800.0),
                "humo_silice_kg": NumericBound(0.0, 200.0),
                "agua_kg": NumericBound(60.0, 380.0),
                "superplastificante_kg": NumericBound(0.0, 80.0),
                "agregado_grueso_kg": NumericBound(0.0, 2500.0),
                "agregado_fino_kg": NumericBound(0.0, 2500.0),
                "edad_dias": NumericBound(1.0, 365.0),
                "aire_pct": NumericBound(0.0, 25.0),
                "std_dev_s": NumericBound(0.0, 15.0),
                "temp_c": NumericBound(-10.0, 60.0),
                "tiempo_transito_min": NumericBound(0.0, 300.0),
                "k_obra": NumericBound(20.0, 500.0),
                "b_obra": NumericBound(0.5, 6.0),
            },
            absurd_cases=[
                AbsurdCase(
                    "masa_total_imposible_6000kg",
                    {
                        "cemento_kg": 1200.0,
                        "escoria_kg": 800.0,
                        "ceniza_kg": 800.0,
                        "humo_silice_kg": 200.0,
                        "agua_kg": 500.0,
                        "agregado_grueso_kg": 2500.0,
                        "agregado_fino_kg": 2500.0,
                    },
                    "Masa total = 8,500 kg/m³ (3.5x densidad real hormigón).",
                ),
                AbsurdCase(
                    "agua_1_cemento_1200",
                    {"cemento_kg": 1200.0, "agua_kg": 1.0},
                    "a/c = 0.00083 absurdo.",
                ),
                AbsurdCase(
                    "cemento_1_agua_500",
                    {"cemento_kg": 1.0, "agua_kg": 500.0},
                    "a/c = 500 (agua pura sin ligante).",
                ),
                AbsurdCase(
                    "clase_exposicion_cruzada",
                    {"cemento_kg": 350.0, "agua_kg": 175.0, "norma": "CIRSOC_201", "clases_exposicion": ["XC4"]},
                    "XC4 europeo en CIRSOC_201.",
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="optimizacion_calibrar",
            module="optimizacion",
            method="POST",
            path="/api/optimizacion/calibrar",
            baseline={
                "muestras": [
                    {"wc": 0.40, "fcm_28d": 48.0},
                    {"wc": 0.45, "fcm_28d": 42.0},
                    {"wc": 0.50, "fcm_28d": 36.0},
                    {"wc": 0.55, "fcm_28d": 31.0},
                    {"wc": 0.60, "fcm_28d": 27.0},
                ],
                "ridge_lambda": 0.0,
            },
            numeric_fields={
                "ridge_lambda": NumericBound(0.0, 10.0),
                "muestras.0.wc": NumericBound(0.0, 1.5, min_exclusive=True),
                "muestras.0.fcm_28d": NumericBound(0.0, 150.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase(
                    "matriz_singular_identicas",
                    {"muestras": [{"wc": 0.50, "fcm_28d": 32.0}] * 6},
                    "6 muestras idénticas -> varianza X = 0.",
                    expect_reject=False,  # devuelve calibrado=False
                ),
                AbsurdCase(
                    "tendencia_invertida",
                    {
                        "muestras": [
                            {"wc": 0.40, "fcm_28d": 20.0},
                            {"wc": 0.45, "fcm_28d": 26.0},
                            {"wc": 0.50, "fcm_28d": 32.0},
                            {"wc": 0.55, "fcm_28d": 38.0},
                            {"wc": 0.60, "fcm_28d": 45.0},
                        ]
                    },
                    "Mayor a/c -> mayor resistencia (antifísico).",
                    expect_reject=False,  # devuelve calibrado=False
                ),
                AbsurdCase(
                    "menos_de_5_muestras",
                    {"muestras": [{"wc": 0.40, "fcm_28d": 48.0}, {"wc": 0.50, "fcm_28d": 35.0}]},
                    "Solo 2 muestras (insuficiente para calibrar).",
                    expect_reject=False,  # devuelve calibrado=False
                ),
            ],
        )
    )

    specs.append(
        EndpointSpec(
            key="optimizacion_pareto",
            module="optimizacion",
            method="POST",
            path="/api/optimizacion/pareto",
            baseline={
                "target_fck_mpa": 30.0,
                "norma": "CIRSOC_201",
                "clases_exposicion": ["A2"],
                "cement_category": "CPC40",
                "tipo_cemento": "CPC",
                "perfil_topsis": "equilibrado",
            },
            numeric_fields={
                "target_fck_mpa": NumericBound(5.0, 100.0),
                "aire_pct": NumericBound(0.0, 25.0),
                "std_dev_s": NumericBound(0.0, 15.0),
                "max_adicion_pct": NumericBound(0.0, 60.0),
                "peso_costo": NumericBound(0.0, 1.0),
                "peso_co2": NumericBound(0.0, 1.0),
                "peso_resistencia": NumericBound(0.0, 1.0),
                "max_cost": NumericBound(0.0, 1e7, min_exclusive=True),
                "max_gwp": NumericBound(0.0, 2000.0, min_exclusive=True),
            },
            absurd_cases=[
                AbsurdCase(
                    "pesos_topsis_todos_cero",
                    {
                        "target_fck_mpa": 30.0,
                        "perfil_topsis": "custom",
                        "peso_costo": 0.0,
                        "peso_co2": 0.0,
                        "peso_resistencia": 0.0,
                    },
                    "Todos los pesos TOPSIS en 0.0 (división por suma de pesos = 0).",
                ),
                AbsurdCase(
                    "custom_sin_factor",
                    {"target_fck_mpa": 30.0, "tipo_cemento": "CUSTOM"},
                    "Tipo cemento CUSTOM sin factor_custom.",
                ),
                AbsurdCase(
                    "cruce_normativo",
                    {"target_fck_mpa": 30.0, "norma": "CIRSOC_201", "clases_exposicion": ["XD3"]},
                    "Clase XD3 europea en CIRSOC_201.",
                ),
                AbsurdCase(
                    "restriccion_imposible_gwp_1",
                    {"target_fck_mpa": 35.0, "max_gwp": 1.0},
                    "Tope imposible max_gwp = 1 kg CO2/m³.",
                    expect_reject=False,  # devuelve factible=False honesto
                ),
            ],
        )
    )

    return specs
