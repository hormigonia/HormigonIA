"""
Router FastAPI (/api/suelos) con validación estricta Pydantic y respuestas seguras JSON.
"""

from __future__ import annotations

import json
import logging
from typing import Annotated, Any, Literal, Optional

from fastapi import APIRouter, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictFloat, StrictInt, StrictStr

from .atterberg import evaluar_atterberg
from .base_cte import clasificar_terreno_cte, consultar_presion_admisible
from .ejemplos import obtener_ejemplos_suelos
from .fisicas import calcular_propiedades_fisicas
from .granulometria import analizar_granulometria
from .prediagnostico import (
    consultar_prediagnostico_regional_async,
    detectar_pais_y_norma,
)
from .proctor import (
    ajustar_curva_proctor,
    calcular_punto_proctor,
    evaluar_control_compactacion_obra,
)
from .reconocimiento import planificar_reconocimiento_cte
from .spt import procesar_perfil_spt
from .trayecto import calcular_trayecto_planta
from .validators import find_invalid_outputs, make_result

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/suelos", tags=["suelos"])

FiniteNumber = StrictFloat | StrictInt
SptGolpesValue = Annotated[FiniteNumber, Field(ge=0.0, le=200.0)] | Literal["R", "r"]


class StrictSchema(BaseModel):
    model_config = ConfigDict(
        allow_inf_nan=False,
        extra="forbid",
        str_strip_whitespace=True,
    )


class BaseCteRequest(StrictSchema):
    variabilidad: Optional[Literal["baja", "media", "alta"]] = None
    cimentacionHabitual: Optional[
        Literal[
            "directa",
            "zapata_corrida",
            "losa_platea",
            "pilotes_micropilotes",
            "pozos_cimentacion",
            "variada",
        ]
    ] = None
    heterogeneidad: Optional[StrictBool] = None
    solucionesVariadas: Optional[StrictBool] = None
    rellenoMenorIgual3m: Optional[StrictBool] = None
    rellenoAntropicoEspesorM: Optional[FiniteNumber] = Field(default=None, ge=0, le=1000)
    pendienteGrados: Optional[FiniteNumber] = Field(default=None, ge=0, le=90)
    phSolucionSaturada: Optional[FiniteNumber] = Field(default=None, ge=0, le=14)
    presenciaSalesSolubles: Optional[StrictBool] = None
    tendenciaAcida: Optional[StrictBool] = None
    sueloSalinoOAgresivo: Optional[StrictBool] = None
    suelo_salino_o_agresivo: Optional[StrictBool] = None

    suelosExpansivos: Optional[StrictBool] = None
    suelosColapsables: Optional[StrictBool] = None
    suelosBlandosOSueltos: Optional[StrictBool] = None
    terrenoKarstico: Optional[StrictBool] = None
    terrenoMuyVariable: Optional[StrictBool] = None
    rellenosIncontroladosMayor3m: Optional[StrictBool] = None
    zonaDeslizamientos: Optional[StrictBool] = None
    rocasVolcanicasColadasDelgadas: Optional[StrictBool] = None
    pendienteMayor15: Optional[StrictBool] = None
    suelosResidualesOMarismas: Optional[StrictBool] = None

    categoriaPresion: Optional[StrictStr] = Field(default=None, max_length=60)
    presionId: Optional[StrictStr] = Field(default=None, max_length=80)


class FisicasRequest(StrictSchema):
    vtCm3: Optional[FiniteNumber] = Field(default=None, gt=0.1, le=1e6)
    diametroCm: Optional[FiniteNumber] = Field(default=None, gt=0.5, le=200.0)
    alturaCm: Optional[FiniteNumber] = Field(default=None, gt=0.5, le=500.0)
    psG: Optional[FiniteNumber] = Field(default=None, gt=0.1, le=5e6)
    ptG: Optional[FiniteNumber] = Field(default=None, gt=0.1, le=6e6)
    humedadPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1000.0)
    gammaSGcm3: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=5.5)
    vsCm3: Optional[FiniteNumber] = Field(default=None, gt=0.05, le=1e6)


class PuntoLLIn(StrictSchema):
    golpes: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=500.0)
    n: Optional[FiniteNumber] = Field(default=None, ge=1.0, le=500.0)
    humedadPct: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=500.0)
    pesoRecipiente: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=50000.0)
    pesoRecipienteHumedo: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=50000.0)
    pesoRecipienteSeco: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=50000.0)


class DeterminacionLPIn(StrictSchema):
    humedadPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=500.0)
    pesoRecipiente: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=50000.0)
    pesoRecipienteHumedo: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=50000.0)
    pesoRecipienteSeco: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=50000.0)


class AtterbergRequest(StrictSchema):
    metodoLL: Optional[Literal["astm", "une", "lineal"]] = "astm"
    llPct: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=500.0)
    lpPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=500.0)
    humedadNaturalPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=500.0)
    puntosLL: Optional[list[PuntoLLIn]] = Field(default=None, max_length=100)
    determinacionesLP: Optional[list[DeterminacionLPIn]] = Field(default=None, max_length=100)


class TamizIn(StrictSchema):
    tamiz: Optional[StrictStr] = Field(default=None, max_length=40)
    aberturaMm: FiniteNumber = Field(gt=0.0, le=500.0)
    retenidoG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=1000000.0)
    pasantePct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)


class GranulometriaRequest(StrictSchema):
    norma: Optional[Literal["ASTM", "UNE", "astm", "une"]] = "ASTM"
    tamices: Optional[list[TamizIn]] = Field(default=None, max_length=200)
    masaTotalG: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=1000000.0)
    fondoG: Optional[FiniteNumber] = Field(default=0.0, ge=0.0, le=1000000.0)
    finosPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    gravaTotalPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    arenaTotalPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100.0)
    d10: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=500.0)
    d30: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=500.0)
    d60: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=500.0)


class ReconocimientoRequest(StrictSchema):
    grupoTerreno: Optional[Literal["T1", "T2", "T3", "t1", "t2", "t3"]] = "T1"
    tipoConstruccion: Optional[Literal["C0", "C1", "C2", "C3", "C4", "c0", "c1", "c2", "c3", "c4"]] = None
    plantas: Optional[FiniteNumber] = Field(default=None, ge=0, le=250)
    superficiePlantaM2: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=1000000.0)
    esSingular: Optional[StrictBool] = None
    profundidadPrevistaM: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=200.0)
    nivelFreatico: Optional[StrictBool] = False
    terrenoExcavable: Optional[StrictBool] = True
    requiereSPT: Optional[StrictBool] = False
    requiereMuestrasInalteradas: Optional[StrictBool] = False


class SptLecturaIn(StrictSchema):
    profundidadM: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=300.0)
    z: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=300.0)
    n0_15: SptGolpesValue
    n15_30: Optional[SptGolpesValue] = None
    n30_45: Optional[SptGolpesValue] = None
    rechazo: Optional[StrictBool] = None


class SptRequest(StrictSchema):
    lecturas: list[SptLecturaIn] = Field(min_length=1, max_length=200)


class ProctorPuntoIn(StrictSchema):
    volumenMoldeCm3: Optional[FiniteNumber] = Field(default=None, ge=100.0, le=20000.0)
    humedadPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=150.0)
    gammaDGcm3: Optional[FiniteNumber] = Field(default=None, ge=0.5, le=3.5)
    pTaraG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=50000.0)
    pTaraHumG: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=50000.0)
    pTaraSecG: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=50000.0)
    pMoldeSueloAguaG: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=100000.0)
    pMoldeG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=100000.0)


class ProctorOpcionesIn(StrictSchema):
    preset: Optional[Literal["UNE_NORMAL", "UNE_MODIFICADO", "ASTM_ESTANDAR", "ASTM_MODIFICADO"]] = "UNE_NORMAL"
    volumenMoldeCm3: Optional[FiniteNumber] = Field(default=None, ge=100.0, le=20000.0)
    golpesPorCapa: Optional[FiniteNumber] = Field(default=None, ge=5, le=200)
    capas: Optional[FiniteNumber] = Field(default=None, ge=1, le=15)
    gammaSGcm3: Optional[FiniteNumber] = Field(default=2.65, ge=1.2, le=5.5)


class ProctorControlObraIn(StrictSchema):
    gammaDMaxGcm3: Optional[FiniteNumber] = Field(default=None, ge=0.8, le=3.5)
    exigenciaPct: Optional[FiniteNumber] = Field(default=95.0, ge=50.0, le=105.0)
    volumenCm3: Optional[FiniteNumber] = Field(default=None, ge=20.0, le=50000.0)
    diametroCm: Optional[FiniteNumber] = Field(default=None, ge=2.0, le=100.0)
    alturaCm: Optional[FiniteNumber] = Field(default=None, ge=2.0, le=100.0)
    pSecG: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=200000.0)
    pNatG: Optional[FiniteNumber] = Field(default=None, gt=0.0, le=250000.0)
    humedadObraPct: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=150.0)
    perdidaAguaG: Optional[FiniteNumber] = Field(default=None, ge=0.0, le=150000.0)


class ProctorRequest(StrictSchema):
    opciones: Optional[ProctorOpcionesIn] = None
    punto: Optional[ProctorPuntoIn] = None
    puntos: Optional[list[ProctorPuntoIn]] = Field(default=None, max_length=100)
    controlObra: Optional[ProctorControlObraIn] = None


class PrediagnosticoRegionalRequest(StrictSchema):
    lat: FiniteNumber = Field(ge=-90.0, le=90.0)
    lon: FiniteNumber = Field(ge=-180.0, le=180.0)


class TrayectoPlantaRequest(StrictSchema):
    obraLat: FiniteNumber = Field(ge=-90.0, le=90.0)
    obraLon: FiniteNumber = Field(ge=-180.0, le=180.0)
    plantaLat: FiniteNumber = Field(ge=-90.0, le=90.0)
    plantaLon: FiniteNumber = Field(ge=-180.0, le=180.0)
    mixerCapacityM3: FiniteNumber = Field(default=8.0, ge=1.0, le=20.0)
    inSitu: StrictBool = False


def _safe_json_response(payload: dict[str, Any], status_code: Optional[int] = None) -> Response:
    invalid = find_invalid_outputs(payload)
    if invalid:
        logger.error("Salida numérica inválida detectada en /api/suelos: %s", invalid)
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


@router.post("/base-cte")
def endpoint_base_cte(req: BaseCteRequest) -> Response:
    raw = req.model_dump()
    clasif = clasificar_terreno_cte(raw)
    presiones = consultar_presion_admisible({
        "categoriaPresion": req.categoriaPresion,
        "presionId": req.presionId,
    })
    if not clasif["ok"]:
        return _safe_json_response(clasif)

    merged_warnings = list(dict.fromkeys([*clasif["warnings"], *presiones["warnings"]]))
    combined = make_result(
        True,
        {
            **clasif["data"],
            "presionesAdmisibles": presiones["data"],
        },
        [],
        merged_warnings,
    )
    return _safe_json_response(combined)


@router.post("/fisicas")
def endpoint_fisicas(req: FisicasRequest) -> Response:
    return _safe_json_response(calcular_propiedades_fisicas(req.model_dump()))


@router.post("/atterberg")
def endpoint_atterberg(req: AtterbergRequest) -> Response:
    return _safe_json_response(evaluar_atterberg(req.model_dump()))


@router.post("/granulometria")
def endpoint_granulometria(req: GranulometriaRequest) -> Response:
    return _safe_json_response(analizar_granulometria(req.model_dump()))


@router.post("/reconocimiento")
def endpoint_reconocimiento(req: ReconocimientoRequest) -> Response:
    return _safe_json_response(planificar_reconocimiento_cte(req.model_dump()))


@router.post("/spt")
def endpoint_spt(req: SptRequest) -> Response:
    lecturas = [item.model_dump() for item in req.lecturas]
    return _safe_json_response(procesar_perfil_spt(lecturas))


@router.post("/proctor")
def endpoint_proctor(req: ProctorRequest) -> Response:
    ops_dict = req.opciones.model_dump() if req.opciones else {}

    if req.punto is None and req.puntos is None and req.controlObra is None:
        return _safe_json_response(
            make_result(False, None, ["Debe enviar 'punto', 'puntos' o 'controlObra' en la solicitud."])
        )

    data_out: dict[str, Any] = {}
    warnings_out: list[str] = []

    if req.punto is not None:
        vol_molde = ops_dict.get("volumenMoldeCm3") or 1000.0
        pt_res = calcular_punto_proctor(req.punto.model_dump(), float(vol_molde))
        if not pt_res["ok"]:
            return _safe_json_response(pt_res)
        data_out["punto"] = pt_res["data"]
        warnings_out.extend(pt_res["warnings"])

    if req.puntos is not None:
        curva_res = ajustar_curva_proctor([p.model_dump() for p in req.puntos], ops_dict)
        if not curva_res["ok"]:
            return _safe_json_response(curva_res)
        data_out["curva"] = curva_res["data"]
        warnings_out.extend(curva_res["warnings"])

    if req.controlObra is not None:
        ctrl_dict = req.controlObra.model_dump()
        if ctrl_dict.get("gammaDMaxGcm3") is None and "curva" in data_out:
            ctrl_dict["gammaDMaxGcm3"] = data_out["curva"]["gammaDMaxGcm3"]
        ctrl_res = evaluar_control_compactacion_obra(ctrl_dict)
        if not ctrl_res["ok"]:
            return _safe_json_response(ctrl_res)
        data_out["controlObra"] = ctrl_res["data"]
        warnings_out.extend(ctrl_res["warnings"])

    return _safe_json_response(make_result(True, data_out, [], list(dict.fromkeys(warnings_out))))


@router.post("/prediagnostico")
@router.post("/prediagnostico-regional")
async def endpoint_prediagnostico_regional(req: PrediagnosticoRegionalRequest) -> Response:
    return _safe_json_response(
        await consultar_prediagnostico_regional_async(float(req.lat), float(req.lon))
    )


@router.post("/detectar-norma")
def endpoint_detectar_norma(req: PrediagnosticoRegionalRequest) -> Response:
    return _safe_json_response(
        make_result(True, detectar_pais_y_norma(float(req.lat), float(req.lon)), [], [])
    )


@router.post("/trayecto-planta")
def endpoint_trayecto_planta(req: TrayectoPlantaRequest) -> Response:
    return _safe_json_response(
        calcular_trayecto_planta(
            float(req.obraLat),
            float(req.obraLon),
            float(req.plantaLat),
            float(req.plantaLon),
            float(req.mixerCapacityM3),
            in_situ=bool(req.inSitu),
        )
    )


@router.get("/ejemplos")
def endpoint_ejemplos() -> Response:
    return _safe_json_response(make_result(True, obtener_ejemplos_suelos(), [], []))
