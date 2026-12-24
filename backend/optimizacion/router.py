"""
Router FastAPI con validación estricta Pydantic para /api/optimizacion/*:
- GET  /api/optimizacion/catalogos
- POST /api/optimizacion/carbono
- POST /api/optimizacion/predecir
- POST /api/optimizacion/calibrar
- POST /api/optimizacion/pareto
"""

from __future__ import annotations

import json
import logging
from typing import Any, Literal, Optional

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict, Field, StrictFloat, StrictInt, StrictStr, StrictBool, model_validator

from .calibracion import calibrar_curva_planta
from .carbono import evaluar_huella_carbono
from .catalogos import obtener_catalogos_optimizacion
from .pareto import optimizar_pareto
from .predictor import predecir_resistencia_dual
from .validators import find_invalid_outputs, make_result

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/optimizacion", tags=["optimizacion"])


class StrictSchema(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class CarbonoRequest(StrictSchema):
    tipo_cemento: StrictStr = Field(default="CPC", min_length=2, max_length=20)
    factor_custom: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=2.5)
    cemento_kg: StrictFloat | StrictInt = Field(ge=50.0, le=1000.0)
    escoria_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=800.0)
    ceniza_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=800.0)
    humo_silice_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=200.0)
    agua_kg: StrictFloat | StrictInt = Field(default=165.0, ge=0.0, le=500.0)
    superplastificante_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=80.0)
    agregado_grueso_kg: StrictFloat | StrictInt = Field(default=1000.0, ge=0.0, le=2500.0)
    agregado_fino_kg: StrictFloat | StrictInt = Field(default=780.0, ge=0.0, le=2500.0)
    resistencia_mpa: StrictFloat | StrictInt = Field(ge=5.0, le=150.0)
    perfil_transporte: Literal["cercano", "medio", "lejano"] = "medio"
    gwp_a2_a3_custom: Optional[StrictFloat | StrictInt] = Field(default=None, ge=0.0, le=500.0)
    gwp_real_planta: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=1500.0)


class PredictorRequest(StrictSchema):
    cemento_kg: StrictFloat | StrictInt = Field(ge=50.0, le=1000.0)
    escoria_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=800.0)
    ceniza_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=800.0)
    humo_silice_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=200.0)
    agua_kg: StrictFloat | StrictInt = Field(ge=60.0, le=380.0)
    superplastificante_kg: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=80.0)
    agregado_grueso_kg: StrictFloat | StrictInt = Field(default=1020.0, ge=0.0, le=2500.0)
    agregado_fino_kg: StrictFloat | StrictInt = Field(default=780.0, ge=0.0, le=2500.0)
    edad_dias: StrictFloat | StrictInt = Field(default=28.0, ge=1.0, le=365.0)
    aire_pct: StrictFloat | StrictInt = Field(default=1.5, ge=0.0, le=25.0)
    std_dev_s: StrictFloat | StrictInt = Field(default=4.0, ge=0.0, le=15.0)
    temp_c: StrictFloat | StrictInt = Field(default=20.0, ge=-10.0, le=60.0)
    tiempo_transito_min: StrictFloat | StrictInt = Field(default=20.0, ge=0.0, le=300.0)
    norma: Literal["CIRSOC_201", "CODE_21_UNE"] = "CIRSOC_201"
    clases_exposicion: Optional[list[StrictStr]] = Field(default=None, max_length=12)
    cement_category: Literal["CPC30", "CPC40", "CPN50", "LC3"] = "CPC40"
    tipo_cemento: StrictStr = Field(default="CPC", min_length=2, max_length=20)
    factor_custom: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=2.5)
    perfil_transporte: Literal["cercano", "medio", "lejano"] = "medio"
    gwp_real_planta: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=1500.0)
    k_obra: Optional[StrictFloat | StrictInt] = Field(default=None, ge=20.0, le=500.0)
    b_obra: Optional[StrictFloat | StrictInt] = Field(default=None, ge=0.5, le=6.0)


class MuestraCalibracionIn(StrictSchema):
    wc: StrictFloat | StrictInt = Field(gt=0.0, le=1.5)
    fcm_28d: StrictFloat | StrictInt = Field(gt=0.0, le=150.0)
    edad_dias: StrictFloat | StrictInt = Field(default=28.0, ge=1.0, le=365.0)
    aire_pct: StrictFloat | StrictInt = Field(default=1.5, ge=0.0, le=25.0)
    cemento_kg: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=1200.0)
    etiqueta: Optional[StrictStr] = Field(default=None, max_length=64)


class CalibrarRequest(StrictSchema):
    muestras: list[MuestraCalibracionIn] = Field(min_length=1, max_length=500)
    ridge_lambda: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=10.0)
    zona_region: Optional[StrictStr] = Field(default="", max_length=100)
    cemento_iram: Optional[StrictStr] = Field(default="", max_length=40)


class CostosUnitariosIn(StrictSchema):
    cemento: StrictFloat | StrictInt = Field(default=210.0, ge=0.0, le=100000.0)
    escoria: StrictFloat | StrictInt = Field(default=95.0, ge=0.0, le=100000.0)
    ceniza_volante: StrictFloat | StrictInt = Field(default=75.0, ge=0.0, le=100000.0)
    agua: StrictFloat | StrictInt = Field(default=1.5, ge=0.0, le=10000.0)
    superplastificante: StrictFloat | StrictInt = Field(default=2800.0, ge=0.0, le=200000.0)
    agregado_grueso: StrictFloat | StrictInt = Field(default=24.0, ge=0.0, le=50000.0)
    agregado_fino: StrictFloat | StrictInt = Field(default=22.0, ge=0.0, le=50000.0)


class ParetoRequest(StrictSchema):
    target_fck_mpa: StrictFloat | StrictInt = Field(default=30.0, ge=5.0, le=100.0)
    norma: Literal["CIRSOC_201", "CODE_21_UNE"] = "CIRSOC_201"
    clases_exposicion: Optional[list[StrictStr]] = Field(default=None, max_length=12)
    cement_category: Literal["CPC30", "CPC40", "CPN50", "LC3"] = "CPC40"
    tipo_cemento: StrictStr = Field(default="CPC", min_length=2, max_length=20)
    factor_custom: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=2.5)
    perfil_transporte: Literal["cercano", "medio", "lejano"] = "medio"
    aire_pct: StrictFloat | StrictInt = Field(default=1.5, ge=0.0, le=25.0)
    std_dev_s: StrictFloat | StrictInt = Field(default=4.0, ge=0.0, le=15.0)
    k_obra: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=2000.0)
    b_obra: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=10.0)
    permitir_escoria: StrictBool = True
    permitir_ceniza: StrictBool = True
    max_adicion_pct: StrictFloat | StrictInt = Field(default=45.0, ge=0.0, le=60.0)
    perfil_topsis: Literal["equilibrado", "bajo_carbono", "economico", "custom"] = "equilibrado"
    peso_costo: StrictFloat | StrictInt = Field(default=0.35, ge=0.0, le=1.0)
    peso_co2: StrictFloat | StrictInt = Field(default=0.35, ge=0.0, le=1.0)
    peso_resistencia: StrictFloat | StrictInt = Field(default=0.30, ge=0.0, le=1.0)
    max_cost: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=10000000.0)
    max_gwp: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=2000.0)
    costos: Optional[CostosUnitariosIn] = None

    @model_validator(mode="after")
    def _validate_topsis_weights(self) -> "ParetoRequest":
        if (float(self.peso_costo) + float(self.peso_co2) + float(self.peso_resistencia)) <= 1e-6:
            raise ValueError(
                "La suma de pesos TOPSIS (peso_costo + peso_co2 + peso_resistencia) debe ser mayor que 0."
            )
        return self


def _safe_json_response(payload: dict[str, Any], status_code: int = 200) -> Response:
    invalid = find_invalid_outputs(payload)
    if invalid:
        logger.error("Salida numérica inválida detectada en /api/optimizacion: %s", invalid)
        fallback = make_result(False, None, ["Error interno de validación numérica."])
        return Response(
            content=json.dumps(fallback, allow_nan=False, ensure_ascii=False),
            status_code=500,
            media_type="application/json",
        )
    body = json.dumps(payload, allow_nan=False, ensure_ascii=False)
    return Response(content=body, status_code=status_code, media_type="application/json")


@router.get("/catalogos")
def endpoint_catalogos_optimizacion() -> Response:
    return _safe_json_response(make_result(True, obtener_catalogos_optimizacion()))


@router.post("/carbono")
def endpoint_evaluar_carbono(req: CarbonoRequest) -> Response:
    res = evaluar_huella_carbono(req.model_dump())
    return _safe_json_response(res, status_code=200 if res["ok"] else 422)


@router.post("/predecir")
def endpoint_predecir_resistencia(req: PredictorRequest) -> Response:
    res = predecir_resistencia_dual(req.model_dump())
    return _safe_json_response(res, status_code=200 if res["ok"] else 422)


@router.post("/calibrar")
def endpoint_calibrar_planta(req: CalibrarRequest) -> Response:
    res = calibrar_curva_planta(req.model_dump())
    return _safe_json_response(res, status_code=200 if res["ok"] else 422)


@router.post("/pareto")
def endpoint_optimizar_pareto(req: ParetoRequest) -> Response:
    res = optimizar_pareto(req.model_dump())
    return _safe_json_response(res, status_code=200 if res["ok"] else 422)
