"""
Router FastAPI (/api/aridos) con validación estricta Pydantic y respuestas seguras JSON.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Literal, Optional

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictFloat, StrictInt, StrictStr

from .asesor import generar_recomendaciones_arido
from .ejemplos import obtener_ejemplos_aridos
from .fisicas import evaluar_fisicas
from .fuller import calcular_mezcla_fuller
from .granulometria import analizar_granulometria
from .iteraciones import consolidar_iteraciones
from .mecanica import evaluar_mecanica
from .quimica import evaluar_quimica
from .validators import find_invalid_outputs, make_result

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/aridos", tags=["aridos"])

FiniteNumber = StrictFloat | StrictInt


class StrictSchema(BaseModel):
    model_config = ConfigDict(
        allow_inf_nan=False,
        extra="forbid",
        str_strip_whitespace=True,
    )


class TamizAridoIn(StrictSchema):
    tamiz: Optional[StrictStr] = Field(default=None, max_length=40)
    aberturaMm: FiniteNumber = Field(ge=0, le=500)
    retenidoG: Optional[FiniteNumber] = Field(default=0.0, ge=0, le=1000000)


class EvaluarAridoRequest(StrictSchema):
    tipoArido: Optional[Literal["arena", "gravilla", "grava", "grava2"]] = "arena"
    origenArido: Optional[StrictStr] = Field(default="rodado_rio", max_length=60)
    norma: Optional[Literal["ASTM", "IRAM", "ACI", "UNE", "ISO"]] = "ASTM"
    tipoHormigon: Optional[Literal["masa", "armado", "pretensado"]] = "armado"
    structureType: Optional[Literal["masa", "armado", "pretensado"]] = None

    # Físicas
    rhoConjKgDm3: Optional[FiniteNumber] = None
    rhoConj: Optional[FiniteNumber] = None
    mRecG: Optional[FiniteNumber] = None
    mRec: Optional[FiniteNumber] = None
    mLlenoG: Optional[FiniteNumber] = None
    mLleno: Optional[FiniteNumber] = None
    vRecL: Optional[FiniteNumber] = None
    vRec: Optional[FiniteNumber] = None
    rhoRelGCm3: Optional[FiniteNumber] = None
    rhoRel: Optional[FiniteNumber] = None
    mSecoG: Optional[FiniteNumber] = None
    mSeco: Optional[FiniteNumber] = None
    vAguaIniMl: Optional[FiniteNumber] = None
    vAguaIni: Optional[FiniteNumber] = None
    vAguaFinMl: Optional[FiniteNumber] = None
    vAguaFin: Optional[FiniteNumber] = None
    vConjL: Optional[FiniteNumber] = None
    vConj: Optional[FiniteNumber] = None
    masaSecaKg: Optional[FiniteNumber] = None
    masaSeca: Optional[FiniteNumber] = None
    mHumedoG: Optional[FiniteNumber] = None
    mHumedo: Optional[FiniteNumber] = None
    mSecadoG: Optional[FiniteNumber] = None
    mSecado: Optional[FiniteNumber] = None
    mTaraG: Optional[FiniteNumber] = None
    mTara: Optional[FiniteNumber] = None
    humedadPct: Optional[FiniteNumber] = None
    tipoArena: Optional[Literal["auto", "fina", "media", "gruesa"]] = "auto"
    mfArena: Optional[FiniteNumber] = None
    vDesignSecoL: Optional[FiniteNumber] = None
    vDesignSeco: Optional[FiniteNumber] = None
    mSssG: Optional[FiniteNumber] = None
    mSss: Optional[FiniteNumber] = None
    mSecoEstufaG: Optional[FiniteNumber] = None
    mSecoEstufa: Optional[FiniteNumber] = None
    absCoefPct: Optional[FiniteNumber] = None
    origenAbsorcion: Optional[Literal["natural", "reciclado"]] = "natural"
    aggregateOriginType: Optional[Literal["natural", "reciclado"]] = None

    # Mecánica / Geométrica
    sandDurabilityLossPct: Optional[FiniteNumber] = None
    sandDurabilityLoss: Optional[FiniteNumber] = None
    perdidaSulfatosPct: Optional[FiniteNumber] = None
    sandMortarRatioPct: Optional[FiniteNumber] = None
    sandMortarRatio: Optional[FiniteNumber] = None
    relacionMorteroPct: Optional[FiniteNumber] = None
    laInitialG: Optional[FiniteNumber] = None
    laInitial: Optional[FiniteNumber] = None
    laInicialG: Optional[FiniteNumber] = None
    laFinalG: Optional[FiniteNumber] = None
    laFinal: Optional[FiniteNumber] = None
    mallasTotalG: Optional[FiniteNumber] = None
    mallasTotal: Optional[FiniteNumber] = None
    barrasPasaG: Optional[FiniteNumber] = None
    barrasPasa: Optional[FiniteNumber] = None
    vGranosCm3: Optional[FiniteNumber] = None
    vGranos: Optional[FiniteNumber] = None
    sumL3Cm3: Optional[FiniteNumber] = None
    sumL3: Optional[FiniteNumber] = None
    longitudesMm: Optional[list[FiniteNumber]] = Field(default=None, min_length=1, max_length=100)
    vMuestraCm3: Optional[FiniteNumber] = None
    vMuestra: Optional[FiniteNumber] = None

    # Granulometría
    tamices: Optional[list[TamizAridoIn]] = Field(default=None, max_length=100)
    tamicesMap: Optional[dict[StrictStr, FiniteNumber]] = Field(default=None, max_length=100)

    # Química / Calidad
    finosMuestraG: Optional[FiniteNumber] = None
    finosMuestra: Optional[FiniteNumber] = None
    finosOllaG: Optional[FiniteNumber] = None
    finosOlla: Optional[FiniteNumber] = None
    finosPct: Optional[FiniteNumber] = None
    finosOrigen: Optional[Literal["rodado", "machaqueo"]] = "rodado"
    finosType: Optional[Literal["rodado", "machaqueo"]] = None
    pasanteFinosGranulometriaPct: Optional[FiniteNumber] = None
    pasanteTamizFinosPct: Optional[FiniteNumber] = None
    eaArcillaMm: Optional[FiniteNumber] = None
    eaArcilla: Optional[FiniteNumber] = None
    hArcillaMm: Optional[FiniteNumber] = None
    eaArenaMm: Optional[FiniteNumber] = None
    eaArena: Optional[FiniteNumber] = None
    hArenaMm: Optional[FiniteNumber] = None
    eaPct: Optional[FiniteNumber] = None
    clorurosPct: Optional[FiniteNumber] = None
    chlorides: Optional[FiniteNumber] = None
    sulfatosSo3Pct: Optional[FiniteNumber] = None
    sulfates: Optional[FiniteNumber] = None
    so3: Optional[FiniteNumber] = None
    rasMineralogy: Optional[Literal["", "sano", "deformado", "dolomitico", "opalo"]] = None
    azufreTotalPct: Optional[FiniteNumber] = None
    sTotal: Optional[FiniteNumber] = None


class IteracionItemIn(EvaluarAridoRequest):
    id: Optional[StrictInt | StrictStr] = None
    timestamp: Optional[StrictStr] = Field(default=None, max_length=64)
    sieveStandard: Optional[Literal["ASTM", "IRAM", "ACI", "UNE", "ISO"]] = None
    active: Optional[StrictBool] = True


class IteracionesRequest(StrictSchema):
    tipoArido: Optional[Literal["arena", "gravilla", "grava", "grava2"]] = "arena"
    origenArido: Optional[StrictStr] = Field(default="rodado_rio", max_length=60)
    norma: Optional[Literal["ASTM", "IRAM", "ACI", "UNE", "ISO"]] = "ASTM"
    tipoHormigon: Optional[Literal["masa", "armado", "pretensado"]] = "armado"
    modeloEstadistico: Optional[Literal["mean", "median", "trimmed", "conservative", "latest"]] = "mean"
    statModel: Optional[Literal["mean", "median", "trimmed", "conservative", "latest"]] = None
    iteraciones: list[IteracionItemIn] = Field(min_length=1, max_length=50)


class PuntoCurvaPasanteIn(StrictSchema):
    aberturaMm: FiniteNumber = Field(ge=0, le=500)
    pasantePct: FiniteNumber = Field(ge=0, le=100)


class FullerAridoIn(StrictSchema):
    nombre: Optional[StrictStr] = Field(default=None, max_length=80)
    slot: Optional[Literal["arena", "gravilla", "grava", "grava2"]] = None
    mg: Optional[FiniteNumber] = Field(default=None, ge=0, le=20)
    dMaxMm: Optional[FiniteNumber] = Field(default=None, gt=0, le=500)
    curvaPasante: Optional[list[PuntoCurvaPasanteIn]] = Field(default=None, min_length=2, max_length=100)
    tamices: Optional[list[TamizAridoIn]] = Field(default=None, min_length=1, max_length=100)
    tamicesMap: Optional[dict[StrictStr, FiniteNumber]] = Field(default=None, max_length=100)


class FullerRequest(StrictSchema):
    norma: Optional[Literal["ASTM", "IRAM", "ACI", "UNE", "ISO"]] = "UNE"
    modo: Optional[Literal["auto", "analitico", "optimizacion"]] = "auto"
    dFullerMm: Optional[FiniteNumber] = Field(default=None, gt=0, le=500)
    dIntermedioMm: Optional[FiniteNumber] = Field(default=None, gt=0, le=500)
    mgFullerObjetivo: Optional[FiniteNumber] = Field(default=None, ge=0, le=20)
    mgIntermedioObjetivo: Optional[FiniteNumber] = Field(default=None, ge=0, le=20)
    aridos: list[FullerAridoIn] = Field(min_length=2, max_length=4)


def _safe_json_response(payload: dict[str, Any], status_code: int = 200) -> Response:
    invalid = find_invalid_outputs(payload)
    if invalid:
        logger.error("Salida numérica inválida detectada en /api/aridos: %s", invalid)
        fallback = make_result(False, None, ["Error interno de validación numérica."])
        return Response(
            content=json.dumps(fallback, allow_nan=False, ensure_ascii=False),
            status_code=500,
            media_type="application/json",
        )
    body = json.dumps(payload, allow_nan=False, ensure_ascii=False)
    return Response(content=body, status_code=status_code, media_type="application/json")


@router.post("/evaluar")
def endpoint_evaluar_arido(req: EvaluarAridoRequest) -> Response:
    raw = req.model_dump()
    tipo_arido = raw.get("tipoArido") or "arena"
    origen_arido = raw.get("origenArido") or "rodado_rio"
    tipo_hormigon = raw.get("tipoHormigon") or raw.get("structureType") or "armado"

    gran_res = analizar_granulometria(raw)
    if not gran_res["ok"]:
        return _safe_json_response(gran_res)

    gran_data = gran_res["data"]
    fis_in = dict(raw)
    if fis_in.get("mfArena") is None and tipo_arido == "arena" and gran_data.get("mf") is not None:
        fis_in["mfArena"] = gran_data["mf"]

    fis_res = evaluar_fisicas(fis_in)
    if not fis_res["ok"]:
        return _safe_json_response(fis_res)

    mec_res = evaluar_mecanica(raw)
    if not mec_res["ok"]:
        return _safe_json_response(mec_res)

    qm_in = dict(raw)
    if qm_in.get("pasanteFinosGranulometriaPct") is None and gran_data.get("pasanteFinosPct") is not None:
        qm_in["pasanteFinosGranulometriaPct"] = gran_data["pasanteFinosPct"]

    qm_res = evaluar_quimica(qm_in)
    if not qm_res["ok"]:
        return _safe_json_response(qm_res)

    evaluacion = {
        "fisicas": fis_res["data"],
        "mecanica": mec_res["data"],
        "granulometria": gran_data,
        "quimica": qm_res["data"],
    }
    recomendaciones = generar_recomendaciones_arido(tipo_arido, origen_arido, tipo_hormigon, evaluacion)

    warnings = list(
        dict.fromkeys(
            [
                *fis_res["warnings"],
                *mec_res["warnings"],
                *gran_res["warnings"],
                *qm_res["warnings"],
            ]
        )
    )

    return _safe_json_response(
        make_result(
            True,
            {
                **evaluacion,
                "asesor": recomendaciones,
            },
            [],
            warnings,
        )
    )


@router.post("/iteraciones")
def endpoint_iteraciones(req: IteracionesRequest) -> Response:
    return _safe_json_response(consolidar_iteraciones(req.model_dump()))


@router.post("/fuller")
def endpoint_fuller(req: FullerRequest) -> Response:
    return _safe_json_response(calcular_mezcla_fuller(req.model_dump()))


@router.get("/ejemplos")
def endpoint_ejemplos() -> Response:
    return _safe_json_response(make_result(True, obtener_ejemplos_aridos(), [], []))
