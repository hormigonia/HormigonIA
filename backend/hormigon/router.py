"""
Router FastAPI con validación estricta Pydantic para /api/hormigon/*:
- POST /api/hormigon/dosificar
- GET  /api/hormigon/normas
"""

from __future__ import annotations

import json
import logging
from typing import Any, Literal, Optional

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictFloat, StrictInt, StrictStr, field_validator, model_validator

from .mezcla import dosificar_hormigon
from .normativa import obtener_catalogo_normas, validar_clases_exposicion
from .validators import find_invalid_outputs, make_result

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/hormigon", tags=["hormigon"])

FinitePositive = StrictFloat | StrictInt


class StrictSchema(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class AdditiveIn(StrictSchema):
    id: Optional[StrictStr] = Field(default=None, max_length=64)
    typeKey: Optional[StrictStr] = Field(default=None, max_length=64)
    name: StrictStr = Field(min_length=1, max_length=100)
    dosage: StrictFloat | StrictInt = Field(ge=0.0, le=50.0)
    minDosage: Optional[StrictFloat | StrictInt] = Field(default=0.0, ge=0.0, le=50.0)
    maxDosage: Optional[StrictFloat | StrictInt] = Field(default=50.0, ge=0.0, le=50.0)
    density: StrictFloat | StrictInt = Field(default=1.11, gt=0.0, le=10.0)
    type: Optional[StrictStr] = Field(default="plasticizer", max_length=40)
    dosageBasis: Optional[Literal["cement", "water"]] = "cement"
    waterReductionPct: Optional[StrictFloat | StrictInt] = Field(default=None, ge=0.0, le=45.0)


class HormigonDosificarRequest(StrictSchema):
    norma: Literal["CIRSOC_201", "CODE_21_UNE"] = "CIRSOC_201"
    tipoHormigon: Optional[Literal["simple", "armado", "pretensado"]] = "armado"
    clasesExposicion: Optional[list[StrictStr]] = Field(default=None, max_length=12)
    exposureClass: Optional[StrictStr] = Field(default=None, max_length=32)
    sieveStandard: Optional[Literal["ASTM", "IRAM", "ACI", "UNE", "ISO"]] = None
    compensar_merma_fresco: Optional[StrictBool] = None
    moistUnit: Optional[Literal["kg_m3", "pct"]] = "kg_m3"
    cementCategory: Optional[Literal["CPC30", "CPC40", "CPN50", "LC3"]] = "CPC40"
    targetStrengthMpa: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=120.0)

    sieveSizes: list[StrictFloat | StrictInt] = Field(min_length=1, max_length=30)
    sandPassing: list[StrictFloat | StrictInt] = Field(min_length=1, max_length=30)
    gravillaPassing: list[StrictFloat | StrictInt] = Field(min_length=1, max_length=30)
    gravaPassing: Optional[list[StrictFloat | StrictInt]] = Field(default=None, min_length=1, max_length=30)
    grava2Passing: Optional[list[StrictFloat | StrictInt]] = Field(default=None, min_length=1, max_length=30)

    numAggregates: StrictInt = Field(default=3, ge=2, le=4)
    designMethod: Literal["bolomey", "fuller", "delapena", "aci", "larrard", "manual"] = "bolomey"
    splitSieveSize: StrictFloat | StrictInt = Field(default=4.75, gt=0.0, le=150.0)
    maxSieveSizeD: StrictFloat | StrictInt = Field(default=19.0, gt=0.0, le=150.0)
    bolomeyA: StrictFloat | StrictInt = Field(default=12.0, ge=0.0, le=50.0)

    sandRatio: Optional[StrictFloat | StrictInt] = Field(default=None, ge=0.0, le=1.0)
    gravillaRatio: StrictFloat | StrictInt = Field(default=0.30, ge=0.0, le=1.0)
    gravaRatio: StrictFloat | StrictInt = Field(default=0.30, ge=0.0, le=1.0)
    grava2Ratio: Optional[StrictFloat | StrictInt] = Field(default=0.20, ge=0.0, le=1.0)

    concreteClass: StrictStr = Field(default="H25", min_length=1, max_length=32)
    batchVolume: StrictFloat | StrictInt = Field(gt=0.0, le=100000.0)
    batch_volume_unit: Literal["L", "m3"] = "m3"
    targetWC: StrictFloat | StrictInt = Field(ge=0.20, le=1.20)
    airPct: StrictFloat | StrictInt = Field(default=1.5, ge=0.0, le=25.0)
    slumpTarget: Optional[StrictFloat | StrictInt] = Field(default=None, gt=0.0, le=30.0)

    densCement: StrictFloat | StrictInt = Field(default=1400.0, ge=800.0, le=2500.0)
    coefCement: StrictFloat | StrictInt = Field(default=0.47, ge=0.25, le=0.85)
    densSand: StrictFloat | StrictInt = Field(default=1650.0, ge=100.0, le=5000.0)
    coefSand: StrictFloat | StrictInt = Field(default=0.63, ge=0.20, le=1.0)
    densGravilla: StrictFloat | StrictInt = Field(default=1600.0, ge=100.0, le=5000.0)
    coefGravilla: StrictFloat | StrictInt = Field(default=0.51, ge=0.20, le=1.0)
    densGrava: StrictFloat | StrictInt = Field(default=1600.0, ge=100.0, le=5000.0)
    coefGrava: StrictFloat | StrictInt = Field(default=0.51, ge=0.20, le=1.0)
    densGrava2: Optional[StrictFloat | StrictInt] = Field(default=1600.0, ge=100.0, le=5000.0)
    coefGrava2: Optional[StrictFloat | StrictInt] = Field(default=0.51, ge=0.20, le=1.0)

    moistSand: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=1000.0)
    absSand: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=100.0)
    moistGravilla: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=1000.0)
    absGravilla: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=100.0)
    moistGrava: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=1000.0)
    absGrava: StrictFloat | StrictInt = Field(default=0.0, ge=0.0, le=100.0)
    moistGrava2: Optional[StrictFloat | StrictInt] = Field(default=0.0, ge=0.0, le=1000.0)
    absGrava2: Optional[StrictFloat | StrictInt] = Field(default=0.5, ge=0.0, le=100.0)

    customCement: StrictFloat | StrictInt = Field(default=350.0, ge=100.0, le=1000.0)
    additives: list[AdditiveIn] = Field(default_factory=list, max_length=25)
    sandAATHType: Optional[StrictStr] = Field(default="rodado_rio", max_length=60)
    gravillaAATHType: Optional[StrictStr] = Field(default="triturado_granitico", max_length=60)
    gravaAATHType: Optional[StrictStr] = Field(default="triturado_granitico", max_length=60)
    grava2AATHType: Optional[StrictStr] = Field(default="triturado_granitico", max_length=60)
    useCustomCement: Optional[StrictBool] = False
    allowBelowMinCement: Optional[StrictBool] = False

    @field_validator("sieveSizes")
    @classmethod
    def _check_sieves_positive(cls, vals: list[float]) -> list[float]:
        if any(v <= 0.0 for v in vals):
            raise ValueError("Todos los tamices de sieveSizes deben ser mayores que 0 mm.")
        return vals

    @field_validator("sandPassing", "gravillaPassing", "gravaPassing", "grava2Passing")
    @classmethod
    def _check_passing_bounds(cls, vals: Optional[list[float]]) -> Optional[list[float]]:
        if vals is not None and any(v < 0.0 or v > 100.0 for v in vals):
            raise ValueError("Los porcentajes pasantes deben estar entre 0 y 100.")
        return vals

    @model_validator(mode="after")
    def _validate_cross_fields(self) -> "HormigonDosificarRequest":
        n = len(self.sieveSizes)
        if len(self.sandPassing) != n or len(self.gravillaPassing) != n:
            raise ValueError("sandPassing y gravillaPassing deben coincidir en longitud con sieveSizes.")
        if self.numAggregates >= 3:
            if not self.gravaPassing or len(self.gravaPassing) != n:
                raise ValueError("gravaPassing es obligatorio para 3 o 4 áridos y debe coincidir con sieveSizes.")
        elif self.gravaPassing is not None and len(self.gravaPassing) != n:
            raise ValueError("gravaPassing debe coincidir en longitud con sieveSizes.")
        if self.numAggregates == 4:
            if not self.grava2Passing or len(self.grava2Passing) != n:
                raise ValueError("grava2Passing es obligatorio para 4 áridos y debe coincidir con sieveSizes.")
        elif self.grava2Passing is not None and len(self.grava2Passing) != n:
            raise ValueError("grava2Passing debe coincidir en longitud con sieveSizes.")

        clases = self.clasesExposicion if self.clasesExposicion is not None else (
            [self.exposureClass] if self.exposureClass else None
        )
        _, norm_errs = validar_clases_exposicion(self.norma, clases)
        if norm_errs:
            raise ValueError("; ".join(norm_errs))
        return self


def _safe_json_response(payload: dict[str, Any], status_code: int = 200) -> Response:
    invalid = find_invalid_outputs(payload)
    if invalid:
        logger.error("Salida numérica inválida detectada en /api/hormigon: %s", invalid)
        fallback = make_result(False, None, ["Error interno de validación numérica."])
        return Response(
            content=json.dumps(fallback, allow_nan=False, ensure_ascii=False),
            status_code=500,
            media_type="application/json",
        )
    body = json.dumps(payload, allow_nan=False, ensure_ascii=False)
    return Response(content=body, status_code=status_code, media_type="application/json")


@router.get("/normas")
def endpoint_normas_hormigon() -> Response:
    return _safe_json_response(make_result(True, obtener_catalogo_normas()))


@router.post("/dosificar")
def endpoint_dosificar_hormigon(req: HormigonDosificarRequest) -> Response:
    res = dosificar_hormigon(req.model_dump())
    status = 200 if res["ok"] else 422
    return _safe_json_response(res, status_code=status)
