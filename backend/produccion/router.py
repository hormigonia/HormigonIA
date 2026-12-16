"""
Router FastAPI (/api/produccion) con validación estricta Pydantic y respuestas uniformes.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Literal, Optional

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt, StrictStr, model_validator

from .clima import consultar_clima_y_curado
from .probetas import evaluar_probetas_lote
from .recepcion import evaluar_recepcion_hormigon
from .reologia import corregir_reologia, recalcular_reologia, simular_reologia
from .validators import find_invalid_outputs, make_result

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/produccion", tags=["produccion"])

FiniteNumber = StrictFloat | StrictInt


class StrictSchema(BaseModel):
    model_config = ConfigDict(
        allow_inf_nan=False,
        extra="forbid",
        str_strip_whitespace=True,
    )


class ReologiaSimularRequest(StrictSchema):
    sTarget: FiniteNumber = Field(default=100.0, ge=0.0, le=300.0)
    tempAmbient: FiniteNumber = Field(default=25.0, ge=-60.0, le=70.0)
    tempWater: FiniteNumber = Field(default=15.0, ge=0.0, le=90.0)
    tempCement: Optional[FiniteNumber] = Field(default=20.0, ge=-40.0, le=80.0)
    rh: FiniteNumber = Field(default=50.0, ge=0.0, le=100.0)
    wind: FiniteNumber = Field(default=10.0, ge=0.0, le=200.0)
    k20: FiniteNumber = Field(default=0.01, ge=0.0, le=100.0)
    tc: Optional[FiniteNumber] = Field(default=None, ge=-40.0, le=80.0)
    densityReal: Optional[FiniteNumber] = Field(default=None, ge=500.0, le=4500.0)
    density: Optional[FiniteNumber] = Field(default=None, ge=500.0, le=4500.0)
    cementBaseM3: FiniteNumber = Field(default=350.0, ge=50.0, le=1000.0)
    sandDryWeight: FiniteNumber = Field(default=800.0, ge=0.0, le=3000.0)
    gravillaDryWeight: FiniteNumber = Field(default=300.0, ge=0.0, le=3000.0)
    gravaDryWeight: FiniteNumber = Field(default=700.0, ge=0.0, le=3000.0)
    grava2DryWeight: FiniteNumber = Field(default=0.0, ge=0.0, le=3000.0)
    waterTargetM3: FiniteNumber = Field(default=185.0, ge=60.0, le=380.0)
    # Compatibilidad si el frontend reutiliza simPayload
    s1: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=300.0)
    t1: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1000.0)
    wcMax: Optional[FiniteNumber] = Field(default=None, ge=0.20, le=1.50)
    pilotVolumeL: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=50000.0)
    ksp: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=100000.0)
    beta: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100000.0)

    @model_validator(mode="after")
    def _validate_wc_ratio(self) -> "ReologiaSimularRequest":
        wc = float(self.waterTargetM3) / float(self.cementBaseM3)
        if wc < 0.15 or wc > 1.50:
            raise ValueError("La relación a/c base (waterTargetM3 / cementBaseM3) debe estar entre 0.15 y 1.50.")
        return self


class ReologiaCorregirRequest(StrictSchema):
    sTarget: FiniteNumber = Field(default=100.0, ge=0.0, le=300.0)
    s1: FiniteNumber = Field(default=80.0, ge=0.0, le=300.0)
    t1: FiniteNumber = Field(default=15.0, ge=0.0, le=1000.0)
    tc: FiniteNumber = Field(default=22.0, ge=-40.0, le=80.0)
    densityReal: Optional[FiniteNumber] = Field(default=None, ge=500.0, le=4500.0)
    cementBaseM3: FiniteNumber = Field(default=350.0, ge=50.0, le=1000.0)
    sandDryWeight: FiniteNumber = Field(default=800.0, ge=0.0, le=3000.0)
    gravillaDryWeight: FiniteNumber = Field(default=300.0, ge=0.0, le=3000.0)
    gravaDryWeight: FiniteNumber = Field(default=700.0, ge=0.0, le=3000.0)
    grava2DryWeight: FiniteNumber = Field(default=0.0, ge=0.0, le=3000.0)
    waterTargetM3: FiniteNumber = Field(default=185.0, ge=60.0, le=380.0)
    wcMax: FiniteNumber = Field(default=0.45, ge=0.20, le=1.50)
    pilotVolumeL: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=50000.0)
    batchVolumeL: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=50000.0)
    k20: FiniteNumber = Field(default=0.01, ge=0.0, le=100.0)
    ksp: FiniteNumber = Field(default=500.0, gt=0.0, le=100000.0)
    beta: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100000.0)
    airPct: FiniteNumber = Field(default=1.5, ge=0.0, lt=25.0)

    @model_validator(mode="after")
    def _require_pilot_volume(self) -> "ReologiaCorregirRequest":
        if self.pilotVolumeL is None and self.batchVolumeL is None:
            raise ValueError(
                "Debe informar pilotVolumeL (o batchVolumeL) dentro del rango físico [1.0, 50000.0] L."
            )
        wc = float(self.waterTargetM3) / float(self.cementBaseM3)
        if wc < 0.15 or wc > 1.50:
            raise ValueError("La relación a/c base (waterTargetM3 / cementBaseM3) debe estar entre 0.15 y 1.50.")
        return self


class ReologiaRecalcularRequest(StrictSchema):
    cementBaseM3: FiniteNumber = Field(default=350.0, ge=50.0, le=1000.0)
    sandDryWeight: FiniteNumber = Field(default=800.0, ge=0.0, le=3000.0)
    gravillaDryWeight: FiniteNumber = Field(default=300.0, ge=0.0, le=3000.0)
    gravaDryWeight: FiniteNumber = Field(default=700.0, ge=0.0, le=3000.0)
    grava2DryWeight: FiniteNumber = Field(default=0.0, ge=0.0, le=3000.0)
    waterTargetM3: FiniteNumber = Field(default=185.0, ge=60.0, le=380.0)
    deltaW: FiniteNumber = Field(default=0.0, ge=0.0, le=5000.0)
    deltaC: FiniteNumber = Field(default=0.0, ge=0.0, le=5000.0)
    deltaSand: FiniteNumber = Field(default=0.0, ge=0.0, le=10000.0)
    pilotVolumeL: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=50000.0)
    batchVolumeL: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=50000.0)
    densityReal: Optional[FiniteNumber] = Field(default=None, ge=500.0, le=4500.0)
    airPct: FiniteNumber = Field(default=1.5, ge=0.0, lt=25.0)

    @model_validator(mode="after")
    def _require_pilot_volume(self) -> "ReologiaRecalcularRequest":
        raw_vol = self.pilotVolumeL if self.pilotVolumeL is not None else self.batchVolumeL
        if raw_vol is None:
            raise ValueError(
                "Debe informar pilotVolumeL (o batchVolumeL) dentro del rango físico [1.0, 50000.0] L."
            )
        vol_l = float(raw_vol)
        wc_base = float(self.waterTargetM3) / float(self.cementBaseM3)
        if wc_base < 0.15 or wc_base > 1.50:
            raise ValueError("La relación a/c base (waterTargetM3 / cementBaseM3) debe estar entre 0.15 y 1.50.")
        if float(self.deltaW) > 0.50 * vol_l:
            raise ValueError("deltaW desproporcionado: no puede superar el 50 % del volumen del pastón piloto.")
        if float(self.deltaC) > 1.50 * vol_l:
            raise ValueError("deltaC desproporcionado: supera el límite físico para el pastón piloto.")
        if float(self.deltaSand) > 2.50 * vol_l:
            raise ValueError("deltaSand desproporcionado: supera el límite físico para el pastón piloto.")
        vol_m3 = vol_l / 1000.0
        c_fin = float(self.cementBaseM3) * vol_m3 + float(self.deltaC)
        w_fin = float(self.waterTargetM3) * vol_m3 + float(self.deltaW)
        wc_fin = w_fin / c_fin if c_fin > 0 else 999.0
        if wc_fin < 0.15 or wc_fin > 1.50:
            raise ValueError("La relación a/c final tras la corrección queda fuera del rango físico [0.15, 1.50].")
        return self


class HourlyForecastOverride(StrictSchema):
    time: list[StrictStr] = Field(default_factory=list, max_length=400)
    temperature_2m: list[Optional[FiniteNumber]] = Field(default_factory=list, max_length=400)
    relative_humidity_2m: list[Optional[FiniteNumber]] = Field(default_factory=list, max_length=400)
    wind_speed_10m: list[Optional[FiniteNumber]] = Field(default_factory=list, max_length=400)
    precipitation: list[Optional[FiniteNumber]] = Field(default_factory=list, max_length=400)
    precipitation_probability: list[Optional[FiniteNumber]] = Field(default_factory=list, max_length=400)


class ClimaRequest(StrictSchema):
    lat: FiniteNumber = Field(ge=-90.0, le=90.0)
    lon: FiniteNumber = Field(ge=-180.0, le=180.0)
    date: Optional[StrictStr] = Field(default=None, max_length=16)
    time: Optional[StrictStr] = Field(default="09:00", max_length=10)
    norma: Literal["CIRSOC_201", "CODE_21_UNE"] = "CIRSOC_201"
    cementCategory: StrictStr = Field(default="CPC40", min_length=1, max_length=32)
    exposureClass: Optional[StrictStr] = Field(default=None, max_length=40)
    tempAmbient: Optional[FiniteNumber] = Field(default=None, ge=-60.0, le=70.0)
    tempConcrete: Optional[FiniteNumber] = Field(default=None, ge=-40.0, le=80.0)
    rh: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    wind: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=200.0)
    hourly: Optional[HourlyForecastOverride] = None


class RecepcionRequest(StrictSchema):
    norma: Literal["CIRSOC_201", "CODE_21_UNE"] = "CIRSOC_201"
    remito_numero: StrictStr = Field(min_length=1, max_length=60)
    clase_especificada: StrictStr = Field(min_length=1, max_length=40)
    asentamiento_medido_cm: FiniteNumber = Field(ge=0.0, le=30.0)
    asentamiento_nominal_cm: FiniteNumber = Field(default=10.0, ge=0.0, le=30.0)
    tolerancia_cm: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=10.0)
    consistencia_especificada: Optional[StrictStr] = Field(default=None, max_length=30)
    temp_ambiente_c: FiniteNumber = Field(default=20.0, ge=-40.0, le=65.0)
    temp_hormigon_c: FiniteNumber = Field(default=22.0, ge=-20.0, le=70.0)
    tiempo_descarga_min: FiniteNumber = Field(default=45.0, ge=0.0, le=600.0)
    agua_agregada_litros: FiniteNumber = Field(default=0.0, ge=0.0, le=2000.0)
    aditivo_en_obra: Optional[StrictStr] = Field(default=None, max_length=120)
    probetas_moldeadas: StrictInt = Field(default=4, ge=0, le=50)
    fecha_moldeo_iso: Optional[StrictStr] = Field(default=None, max_length=16)


class ProbetaIn(StrictSchema):
    molde: Literal["100x200", "150x300", "personalizado"] = "150x300"
    diametro_mm: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=400.0)
    altura_mm: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=800.0)
    carga_kn: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=10000.0)
    tension_mpa: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=250.0)


class AmasadaProbetasIn(StrictSchema):
    id_amasada: StrictStr = Field(min_length=1, max_length=60)
    edad_dias: StrictInt = Field(default=28, ge=1, le=365)
    probetas: list[ProbetaIn] = Field(min_length=1, max_length=12)


class ProbetasLoteRequest(StrictSchema):
    norma: Literal["CIRSOC_201", "CODE_21_UNE"] = "CIRSOC_201"
    modo_control: Optional[Literal["MODO_1", "MODO_2", "ESTADISTICO_CASO_3", "CONTROL_100"]] = None
    fc_especificada_mpa: FiniteNumber = Field(ge=5.0, le=120.0)
    k_n_override: Optional[FiniteNumber] = Field(default=None, ge=0.50, le=1.20)
    amasadas: list[AmasadaProbetasIn] = Field(min_length=1, max_length=100)


def _json_response(res: dict[str, Any]) -> Response:
    invalid = find_invalid_outputs(res)
    if invalid:
        logger.error("Salida numérica inválida detectada en /api/produccion: %s", invalid)
        safe_err = make_result(False, None, ["Error numérico interno en cálculos de producción."], [])
        return Response(
            content=json.dumps(safe_err, allow_nan=False, ensure_ascii=False),
            status_code=500,
            media_type="application/json",
        )
    status_code = 200 if res.get("ok") else 422
    return Response(
        content=json.dumps(res, allow_nan=False, ensure_ascii=False),
        status_code=status_code,
        media_type="application/json",
    )


@router.post("/reologia/simular")
def api_produccion_reologia_simular(payload: ReologiaSimularRequest):
    return _json_response(simular_reologia(payload.model_dump()))


@router.post("/reologia/corregir")
def api_produccion_reologia_corregir(payload: ReologiaCorregirRequest):
    return _json_response(corregir_reologia(payload.model_dump()))


@router.post("/reologia/recalcular")
def api_produccion_reologia_recalcular(payload: ReologiaRecalcularRequest):
    return _json_response(recalcular_reologia(payload.model_dump()))


@router.post("/clima")
def api_produccion_clima(payload: ClimaRequest):
    return _json_response(consultar_clima_y_curado(payload.model_dump()))


@router.post("/recepcion")
def api_produccion_recepcion(payload: RecepcionRequest):
    return _json_response(evaluar_recepcion_hormigon(payload.model_dump()))


@router.post("/probetas")
def api_produccion_probetas(payload: ProbetasLoteRequest):
    return _json_response(evaluar_probetas_lote(payload.model_dump()))
