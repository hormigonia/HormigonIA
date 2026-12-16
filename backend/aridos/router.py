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
    rhoConjKgDm3: Optional[FiniteNumber] = Field(default=None, ge=0.05, le=6.0)
    rhoConj: Optional[FiniteNumber] = Field(default=None, ge=0.05, le=6.0)
    mRecG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mRec: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mLlenoG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mLleno: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vRecL: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vRec: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    rhoRelGCm3: Optional[FiniteNumber] = Field(default=None, ge=0.10, le=6.5)
    rhoRel: Optional[FiniteNumber] = Field(default=None, ge=0.10, le=6.5)
    mSecoG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSeco: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vAguaIniMl: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vAguaIni: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vAguaFinMl: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vAguaFin: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vConjL: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vConj: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    masaSecaKg: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    masaSeca: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mHumedoG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mHumedo: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSecadoG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSecado: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mTaraG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mTara: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    humedadPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=200.0)
    tipoArena: Optional[Literal["auto", "fina", "media", "gruesa"]] = "auto"
    mfArena: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=15.0)
    vDesignSecoL: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vDesignSeco: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSssG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSss: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSecoEstufaG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mSecoEstufa: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    absCoefPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    origenAbsorcion: Optional[Literal["natural", "reciclado"]] = "natural"
    aggregateOriginType: Optional[Literal["natural", "reciclado"]] = None

    # Mecánica / Geométrica
    sandDurabilityLossPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    sandDurabilityLoss: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    perdidaSulfatosPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    sandMortarRatioPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=300.0)
    sandMortarRatio: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=300.0)
    relacionMorteroPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=300.0)
    laInitialG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    laInitial: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    laInicialG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    laFinalG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    laFinal: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mallasTotalG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    mallasTotal: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    barrasPasaG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    barrasPasa: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vGranosCm3: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vGranos: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    sumL3Cm3: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    sumL3: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    longitudesMm: Optional[list[FiniteNumber]] = Field(default=None, min_length=1, max_length=100)
    vMuestraCm3: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    vMuestra: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)

    # Granulometría
    tamices: Optional[list[TamizAridoIn]] = Field(default=None, max_length=100)
    tamicesMap: Optional[dict[StrictStr, FiniteNumber]] = Field(default=None, max_length=100)

    # Química / Calidad
    finosMuestraG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    finosMuestra: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    finosOllaG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    finosOlla: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1e6)
    finosPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    finosOrigen: Optional[Literal["rodado", "machaqueo"]] = "rodado"
    finosType: Optional[Literal["rodado", "machaqueo"]] = None
    pasanteFinosGranulometriaPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    pasanteTamizFinosPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    eaArcillaMm: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=1000.0)
    eaArcilla: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=1000.0)
    hArcillaMm: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=1000.0)
    eaArenaMm: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1000.0)
    eaArena: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1000.0)
    hArenaMm: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1000.0)
    eaPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    clorurosPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    chlorides: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    sulfatosSo3Pct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    sulfates: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    so3: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    rasMineralogy: Optional[Literal["", "sano", "deformado", "dolomitico", "opalo"]] = None
    azufreTotalPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    sTotal: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)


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
    dMaxMm: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=500.0)
    curvaPasante: Optional[list[PuntoCurvaPasanteIn]] = Field(default=None, min_length=2, max_length=100)
    tamices: Optional[list[TamizAridoIn]] = Field(default=None, min_length=1, max_length=100)
    tamicesMap: Optional[dict[StrictStr, FiniteNumber]] = Field(default=None, max_length=100)


class FullerRequest(StrictSchema):
    norma: Optional[Literal["ASTM", "IRAM", "ACI", "UNE", "ISO"]] = "UNE"
    modo: Optional[Literal["auto", "analitico", "optimizacion"]] = "auto"
    dFullerMm: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=500.0)
    dIntermedioMm: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=500.0)
    mgFullerObjetivo: Optional[FiniteNumber] = Field(default=None, ge=0, le=20)
    mgIntermedioObjetivo: Optional[FiniteNumber] = Field(default=None, ge=0, le=20)
    aridos: list[FullerAridoIn] = Field(min_length=2, max_length=4)


def _safe_json_response(payload: dict[str, Any], status_code: Optional[int] = None) -> Response:
    invalid = find_invalid_outputs(payload)
    if invalid:
        logger.error("Salida numérica inválida detectada en /api/aridos: %s", invalid)
        fallback = make_result(False, None, ["Error interno de validación numérica."])
        return Response(
            content=json.dumps(fallback, allow_nan=False, ensure_ascii=False),
            status_code=500,
            media_type="application/json",
        )
    effective_status = (
        status_code
        if status_code is not None
        else (200 if payload.get("ok", True) else 422)
    )
    body = json.dumps(payload, allow_nan=False, ensure_ascii=False)
    return Response(content=body, status_code=effective_status, media_type="application/json")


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
