import os
import hmac
import json
import logging
import math
import time
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Header, Depends, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Load environment variables using absolute path resolution
current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(current_dir)
load_dotenv(os.path.join(current_dir, ".env"))
load_dotenv(os.path.join(root_dir, ".env.local"))
load_dotenv(os.path.join(root_dir, ".env"))
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, model_validator
from typing import List, Dict, Any, Optional, Literal

from backend.dosificador import dosificar_mezcla, calcular_reologia_y_perdida, calcular_correcciones_reologia, recalcular_formula_validada
from backend.clima import fetch_weather_and_curing
from backend.ai_client import call_ai_api
from backend.security import MaxBodySizeMiddleware, RateLimitMiddleware
from backend.geotecnia import (
    procesar_ensayo_dcp,
    calcular_limites_atterberg,
    procesar_granulometria_suelos,
    clasificar_suelo_uscs_aashto,
    ajustar_curva_proctor,
    calcular_densidad_cono_arena,
    registrar_control_hormigon_fresco,
)
from backend.suelos.router import router as suelos_router
from backend.aridos.router import router as aridos_router
from backend.hormigon.router import router as hormigon_router
from backend.produccion.router import (
    ReologiaCorregirRequest,
    ReologiaRecalcularRequest,
    ReologiaSimularRequest,
    router as produccion_router,
)
from backend.produccion.reologia import corregir_reologia, recalcular_reologia, simular_reologia
from backend.hormigon.mezcla import dosificar_hormigon
from backend.hormigon.validators import find_invalid_outputs
from backend.optimizacion.pareto import optimizar_pareto
from backend.optimizacion.predictor import predecir_resistencia_dual
from backend.optimizacion.router import router as optimizacion_router

logger = logging.getLogger(__name__)

app = FastAPI(
    title="HormigónIA Backend",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)

def _sanitize_validation_value(val):
    if isinstance(val, float) and not math.isfinite(val):
        return str(val)
    if isinstance(val, BaseException):
        return str(val)
    if isinstance(val, list):
        return [_sanitize_validation_value(v) for v in val]
    if isinstance(val, tuple):
        return [_sanitize_validation_value(v) for v in val]
    if isinstance(val, dict):
        return {k: _sanitize_validation_value(v) for k, v in val.items()}
    return val

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    safe_errors = _sanitize_validation_value(exc.errors())
    messages = [
        f"{'.'.join(str(x) for x in err.get('loc', []))}: {err.get('msg', 'Dato inválido')}"
        for err in safe_errors
    ] if isinstance(safe_errors, list) else ["Error de validación en los datos enviados."]
    return JSONResponse(
        status_code=422,
        content={
            "ok": False,
            "data": None,
            "detail": safe_errors,
            "errors": messages,
            "warnings": [],
        },
    )

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled server exception on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "ok": False,
            "data": None,
            "detail": "Error interno del servidor.",
            "errors": ["Error interno del servidor."],
            "warnings": [],
        },
    )

# Security middlewares (CORSMiddleware registrado al final para envolver 413/429 con headers CORS)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(MaxBodySizeMiddleware)

# Enable CORS strictly for trusted frontend origins (no wildcard * on vercel.app)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://hormigonia.com",
        "https://www.hormigonia.com",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_origin_regex=r"^https://([a-z0-9-]+\.)?hormigonia\.com$|^https://hormigon[a-z0-9-]*\.vercel\.app$|^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(suelos_router)
app.include_router(aridos_router)
app.include_router(hormigon_router)
app.include_router(produccion_router)
app.include_router(optimizacion_router)

# Pydantic schemas
class DosificacionRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    sieveSizes: List[float] = Field(min_length=1, max_length=30)
    sandPassing: List[float] = Field(min_length=1, max_length=30)
    gravillaPassing: List[float] = Field(min_length=1, max_length=30)
    gravaPassing: List[float] = Field(max_length=30)
    numAggregates: int
    designMethod: str = Field(max_length=32)
    splitSieveSize: float
    maxSieveSizeD: float
    bolomeyA: float
    gravillaRatio: float
    gravaRatio: float
    concreteClass: str = Field(max_length=32)
    batchVolume: float
    batch_volume_unit: Optional[Literal["L", "m3"]] = "m3"
    targetWC: float
    airPct: float
    densCement: float
    coefCement: float
    densSand: float
    coefSand: float
    densGravilla: float
    coefGravilla: float
    densGrava: float
    coefGrava: float
    moistSand: float
    absSand: float
    moistGravilla: float
    absGravilla: float
    moistGrava: float
    absGrava: float
    customCement: float
    additives: List[Dict[str, Any]] = Field(default_factory=list, max_length=25)
    grava2Passing: Optional[List[float]] = Field(default=None, max_length=30)
    grava2Ratio: Optional[float] = 0.20
    densGrava2: Optional[float] = 1600.0
    coefGrava2: Optional[float] = 0.51
    moistGrava2: Optional[float] = 0.0
    absGrava2: Optional[float] = 0.5
    sandAATHType: Optional[str] = Field(default="rodado_rio", max_length=60)
    gravillaAATHType: Optional[str] = Field(default="triturado_granitico", max_length=60)
    gravaAATHType: Optional[str] = Field(default="triturado_granitico", max_length=60)
    grava2AATHType: Optional[str] = Field(default="triturado_granitico", max_length=60)
    useCustomCement: Optional[bool] = False
    allowBelowMinCement: Optional[bool] = False
    slumpTarget: Optional[float] = None
    sieveStandard: Optional[str] = Field(default=None, max_length=20)
    norma: Optional[Literal["CIRSOC_201", "CODE_21_UNE"]] = "CIRSOC_201"
    clasesExposicion: Optional[List[str]] = Field(default=None, max_length=12)
    exposureClass: Optional[str] = Field(default=None, max_length=32)
    cementCategory: Optional[str] = Field(default="CPC40", max_length=20)

class WeatherRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    lat: float = Field(ge=-90.0, le=90.0)
    lon: float = Field(ge=-180.0, le=180.0)
    date: str = Field(min_length=8, max_length=16)
    time: str = Field(min_length=4, max_length=10)

class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: Literal["system", "user", "assistant", "model"]
    content: str = Field(min_length=1, max_length=16000)

class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    messages: List[ChatMessage] = Field(min_length=1, max_length=16)

    @model_validator(mode="after")
    def _check_total_chars(self) -> "ChatRequest":
        total_chars = sum(len(m.content) for m in self.messages)
        if total_chars > 48000:
            raise ValueError("El historial de chat excede el límite máximo de 48.000 caracteres.")
        return self

class SupportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=3, max_length=160)
    subject: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1, max_length=4000)
    ticket_id: str = Field(min_length=1, max_length=64)

@app.get("/api/config")
def api_get_config():
    return {
        "supabaseUrl": os.environ.get("VITE_SUPABASE_URL") or os.environ.get("SUPABASE_URL", ""),
        "supabaseAnonKey": os.environ.get("VITE_SUPABASE_ANON_KEY") or os.environ.get("SUPABASE_ANON_KEY") or os.environ.get("SUPABASE_KEY", "")
    }

@app.get("/api/health")
def health_check():
    return {"status": "ok", "message": "Servidor de HormigónIA activo."}

@app.post("/api/dosificar")
def api_dosificar(payload: DosificacionRequest):
    try:
        params = payload.model_dump()
        res = dosificar_hormigon(params)
        if not res["ok"]:
            return JSONResponse(
                status_code=422,
                content={
                    "ok": False,
                    "data": None,
                    "detail": "; ".join(res["errors"]) or "Parámetros inválidos de dosificación.",
                    "errors": res["errors"],
                    "warnings": res["warnings"],
                },
            )
        data = res["data"]
        if find_invalid_outputs(data):
            raise HTTPException(status_code=500, detail="Error numérico interno al generar dosificación.")
        return Response(
            content=json.dumps(data, allow_nan=False, ensure_ascii=False),
            status_code=200,
            media_type="application/json",
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/dosificar")
        raise HTTPException(status_code=500, detail="Error interno en el servidor de dosificación.")

@app.post("/api/weather")
def api_weather(payload: WeatherRequest):
    try:
        result = fetch_weather_and_curing(payload.lat, payload.lon, payload.date, payload.time)
        if find_invalid_outputs(result):
            raise HTTPException(status_code=500, detail="Error numérico interno al evaluar clima.")
        return Response(
            content=json.dumps(result, allow_nan=False, ensure_ascii=False),
            status_code=200,
            media_type="application/json",
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/weather")
        raise HTTPException(status_code=500, detail="Error interno al consultar el servicio meteorológico.")

@app.post("/api/chat")
def api_chat(payload: ChatRequest):
    try:
        clean_messages = [m.model_dump() for m in payload.messages]
        result = call_ai_api(clean_messages)
        return {"response": result}
    except ValueError:
        logger.warning("Servicio de IA sin API key configurada.")
        raise HTTPException(
            status_code=503,
            detail="El asistente de IA no está disponible en este momento.",
        )
    except Exception:
        logger.exception("Error inesperado en POST /api/chat")
        raise HTTPException(
            status_code=500,
            detail="Error interno al consultar el asistente de IA.",
        )

# Helper functions for tickets JSON persistence
TICKETS_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tickets.json")

def load_tickets() -> list:
    if not os.path.exists(TICKETS_FILE):
        return []
    try:
        with open(TICKETS_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        print(f"Error loading tickets: {e}")
        return []

def save_tickets(tickets: list):
    try:
        with open(TICKETS_FILE, "w", encoding="utf-8") as f:
            json.dump(tickets, f, ensure_ascii=False, indent=4)
    except Exception as e:
        print(f"Error saving tickets: {e}")

class UpdateStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ticket_id: str = Field(min_length=1, max_length=64)
    status: str = Field(min_length=1, max_length=40)

@app.post("/api/support")
def api_support(payload: SupportRequest):
    try:
        # Log the ticket details
        print(f"SUPPORT TICKET RECEIVED: {payload.ticket_id} | From: {payload.email} | Subject: {payload.subject}")
        
        # 1. Persist the ticket in the JSON file
        tickets = load_tickets()
        # Avoid duplicate entries
        if not any(t.get("ticket_id") == payload.ticket_id for t in tickets):
            tickets.append({
                "ticket_id": payload.ticket_id,
                "email": payload.email,
                "subject": payload.subject,
                "message": payload.message,
                "date": int(time.time() * 1000), # Unix timestamp in milliseconds
                "status": "Abierto"
            })
            save_tickets(tickets)
            print(f"Ticket {payload.ticket_id} persisted in tickets.json")
        
        # 2. Try SMTP sending as background/secondary action
        smtp_user = os.environ.get("SMTP_USER", "hormixia@gmail.com")
        smtp_pass = os.environ.get("SMTP_PASS")
        smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
        smtp_port = int(os.environ.get("SMTP_PORT", "587"))
        
        if not smtp_pass:
            print("WARNING: SMTP_PASS env variable not set. Support email notification skipped.")
            return {"status": "logged", "message": "Ticket registrado y guardado en el servidor.", "ticket_id": payload.ticket_id}
            
        import smtplib
        from email.mime.text import MIMEText
        
        msg = MIMEText(f"Ticket ID: {payload.ticket_id}\nDe: {payload.email}\nAsunto: {payload.subject}\n\nMensaje:\n{payload.message}")
        msg['Subject'] = f"[Soporte HormigónMix] {payload.subject} ({payload.ticket_id})"
        msg['From'] = smtp_user
        msg['To'] = "hormixia@gmail.com"
        
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.sendmail(smtp_user, ["hormixia@gmail.com"], msg.as_string())
            
        return {"status": "sent", "message": "Email de soporte enviado y guardado en servidor.", "ticket_id": payload.ticket_id}
    except Exception:
        logger.exception("Error al gestionar ticket de soporte %s", payload.ticket_id)
        # Even if SMTP fails, return logged because we saved it in the JSON file
        return {"status": "logged_fallback", "message": "Ticket registrado en el servidor. No se pudo enviar la notificación por correo.", "ticket_id": payload.ticket_id}

def require_support_admin(authorization: Optional[str] = Header(default=None)):
    expected_token = os.environ.get("SUPPORT_ADMIN_TOKEN", "")
    if not expected_token:
        raise HTTPException(status_code=503, detail="Servicio de administración de soporte no configurado")
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Autenticación requerida")
    provided_token = authorization.split(" ", 1)[1].strip()
    if not hmac.compare_digest(provided_token, expected_token):
        raise HTTPException(status_code=401, detail="Token inválido")

@app.get("/api/support/list")
def api_support_list(_: None = Depends(require_support_admin)):
    try:
        return load_tickets()
    except Exception:
        logger.exception("Error inesperado en GET /api/support/list")
        raise HTTPException(status_code=500, detail="Error interno al listar tickets de soporte.")

@app.post("/api/support/update_status")
def api_support_update_status(payload: UpdateStatusRequest, _: None = Depends(require_support_admin)):
    try:
        tickets = load_tickets()
        updated = False
        for t in tickets:
            if t.get("ticket_id") == payload.ticket_id:
                t["status"] = payload.status
                updated = True
                break
        if not updated:
            raise HTTPException(status_code=404, detail="Ticket no encontrado")
        save_tickets(tickets)
        return {"status": "success", "message": f"Estado del ticket {payload.ticket_id} actualizado a {payload.status}"}
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/support/update_status")
        raise HTTPException(status_code=500, detail="Error interno al actualizar el ticket de soporte.")

def _legacy_produccion_response(res: Dict[str, Any], endpoint_label: str) -> Response:
    if not res.get("ok"):
        return JSONResponse(
            status_code=422,
            content={
                "ok": False,
                "data": None,
                "detail": "; ".join(res.get("errors") or []) or f"Parámetros inválidos en {endpoint_label}.",
                "errors": res.get("errors") or [],
                "warnings": res.get("warnings") or [],
            },
        )
    data = res["data"]
    if find_invalid_outputs(data):
        raise HTTPException(status_code=500, detail=f"Error numérico interno en {endpoint_label}.")
    return Response(
        content=json.dumps(data, allow_nan=False, ensure_ascii=False),
        status_code=200,
        media_type="application/json",
    )


@app.post("/api/reologia/simular")
def api_simular_reologia(payload: ReologiaSimularRequest):
    try:
        return _legacy_produccion_response(simular_reologia(payload.model_dump()), "/api/reologia/simular")
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/reologia/simular")
        raise HTTPException(status_code=500, detail="Error interno en simulación reológica.")

@app.post("/api/reologia/corregir")
def api_corregir_reologia(payload: ReologiaCorregirRequest):
    try:
        return _legacy_produccion_response(corregir_reologia(payload.model_dump()), "/api/reologia/corregir")
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/reologia/corregir")
        raise HTTPException(status_code=500, detail="Error interno en corrección reológica.")

@app.post("/api/reologia/recalcular")
def api_recalcular_reologia(payload: ReologiaRecalcularRequest):
    try:
        return _legacy_produccion_response(recalcular_reologia(payload.model_dump()), "/api/reologia/recalcular")
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/reologia/recalcular")
        raise HTTPException(status_code=500, detail="Error interno en re-escalado reológico.")

class LegacyIaPredictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    cement: float = Field(default=350.0, gt=0.0, le=1200.0)
    water: float = Field(default=160.0, gt=0.0, le=500.0)
    sand: float = Field(default=800.0, ge=0.0, le=2500.0)
    gravilla: float = Field(default=300.0, ge=0.0, le=2500.0)
    grava: float = Field(default=700.0, ge=0.0, le=2500.0)
    additive: float = Field(default=0.8, ge=0.0, le=15.0)
    slump: float = Field(default=8.0, ge=0.0, le=30.0)
    temp: float = Field(default=22.0, ge=-10.0, le=60.0)
    transitTime: float = Field(default=30.0, ge=0.0, le=300.0)


class LegacyIaOptimizeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    cementBase: float = Field(default=350.0, gt=0.0, le=1200.0)
    targetStrength: float = Field(default=30.0, gt=0.0, le=100.0)
    maxCO2: float = Field(default=280.0, gt=0.0, le=2000.0)
    maxCost: float = Field(default=8500.0, gt=0.0, le=10000000.0)


@app.post("/api/ia/predecir")
def api_predecir_resistencia_ia(payload: LegacyIaPredictRequest):
    try:
        sp_kg = round(payload.cement * (payload.additive / 100.0), 2)
        res = predecir_resistencia_dual({
            "cemento_kg": payload.cement,
            "agua_kg": payload.water,
            "agregado_fino_kg": payload.sand,
            "agregado_grueso_kg": payload.gravilla + payload.grava,
            "superplastificante_kg": sp_kg,
            "temp_c": payload.temp,
            "tiempo_transito_min": payload.transitTime,
        })
        if not res["ok"] or not res["data"]:
            raise HTTPException(status_code=422, detail="Parámetros inválidos para predicción.")
        d = res["data"]
        legacy_payload = {
            "predictedStrength": d["fisico"]["fcm_28d_mpa"],
            "reliability": d["ml_yeh"]["confiabilidad_dominio"],
            "inDomain": d["ml_yeh"]["en_dominio"],
            "shapValues": {
                item["variable"]: item["delta_mpa"]
                for item in d["sensibilidad_local_mpa"]
            },
        }
        return Response(
            content=json.dumps(legacy_payload, allow_nan=False, ensure_ascii=False),
            status_code=200,
            media_type="application/json",
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/ia/predecir")
        raise HTTPException(status_code=500, detail="Error interno al predecir resistencia.")


@app.post("/api/ia/optimizar")
def api_optimizar_mezcla_ia(payload: LegacyIaOptimizeRequest):
    try:
        legacy_costs = (
            {
                "cemento": 14.5,
                "escoria": 5.0,
                "ceniza_volante": 4.5,
                "agua": 1.5,
                "superplastificante": 90.0,
                "agregado_grueso": 2.0,
                "agregado_fino": 2.0,
            }
            if payload.maxCost <= 25000.0
            else None
        )
        res = optimizar_pareto({
            "target_fck_mpa": payload.targetStrength,
            "max_gwp": payload.maxCO2,
            "max_cost": payload.maxCost,
            "costos": legacy_costs,
        })
        if not res["ok"] or not res["data"]:
            raise HTTPException(status_code=422, detail="Parámetros inválidos para optimización.")
        d = res["data"]

        def _map_legacy(item: Dict[str, Any]) -> Dict[str, Any]:
            return {
                "cement": item["ligante_total_kg"],
                "water": item["agua_kg"],
                "wc": item["wc"],
                "cost": item["costo_m3"],
                "co2": item["gwp_kg_co2_m3"],
                "strength": item["fcm_28d_mpa"],
                **({"score": item["topsis_score"]} if "topsis_score" in item else {}),
            }

        legacy_payload = {
            "paretoFront": [_map_legacy(x) for x in d["pareto_front"][:40]],
            "topsisBest": [_map_legacy(x) for x in d["topsis_ranking"][:3]],
        }
        return Response(
            content=json.dumps(legacy_payload, allow_nan=False, ensure_ascii=False),
            status_code=200,
            media_type="application/json",
        )
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error inesperado en POST /api/ia/optimizar")
        raise HTTPException(status_code=500, detail="Error interno al optimizar mezcla.")

# ==============================================================================
# ENDPOINTS REST: ESTUDIO DE SUELO / GEOTECNIA
# ==============================================================================

class DcpCalculateRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    readings: List[Dict[str, Any]] = Field(min_length=1, max_length=200)
    hammer_mass_kg: Optional[float] = 8.0
    soil_type: Optional[str] = Field(default="general", max_length=40)

class AtterbergCalculateRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    puntos_casagrande: List[Dict[str, Any]] = Field(max_length=200)
    puntos_limite_plastico: List[Dict[str, Any]] = Field(max_length=200)

class SoilClassificationRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    tamices: List[Dict[str, Any]] = Field(min_length=1, max_length=200)
    total_dry_mass_g: float
    puntos_casagrande: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=200)
    puntos_limite_plastico: Optional[List[Dict[str, Any]]] = Field(default=None, max_length=200)
    liquid_limit: Optional[float] = None
    plastic_limit: Optional[float] = None

class ProctorAdjustRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    puntos: List[Dict[str, float]] = Field(min_length=1, max_length=200)
    tipo_ensayo: Optional[str] = Field(default="MODIFICADO", max_length=32)

class SandConeCalculateRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    arena_patron_densidad_g_cm3: float
    constante_cono_g: float
    arena_inicial_g: float
    arena_sobrante_g: float
    suelo_humedo_extraido_g: float
    humedad_sitio_pct: float
    dms_proctor_referencia: float
    exigencia_compactacion_pct: Optional[float] = 95.0

class FreshConcreteEvaluateRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    remito_numero: str = Field(max_length=60)
    clase_especificada: str = Field(max_length=40)
    asentamiento_medido_cm: float
    asentamiento_nominal_cm: Optional[float] = 10.0
    tolerancia_cm: Optional[float] = 2.0
    temp_ambiente_c: Optional[float] = 20.0
    temp_hormigon_c: Optional[float] = 22.0
    agua_agregada_litros: Optional[float] = 0.0
    aditivo_en_obra: Optional[str] = Field(default=None, max_length=120)
    probetas_moldeadas: Optional[int] = 4

@app.post("/api/geotecnia/dcp/calcular")
def api_calcular_dcp(req: DcpCalculateRequest):
    try:
        resultado = procesar_ensayo_dcp(req.readings, req.hammer_mass_kg, req.soil_type)
        return {"status": "success", "data": resultado}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)[:300])
    except Exception:
        logger.exception("Error inesperado en POST /api/geotecnia/dcp/calcular")
        raise HTTPException(status_code=500, detail="Error interno en el cálculo geotécnico.")

@app.post("/api/geotecnia/atterberg/calcular")
def api_calcular_atterberg(req: AtterbergCalculateRequest):
    try:
        resultado = calcular_limites_atterberg(req.puntos_casagrande, req.puntos_limite_plastico)
        return {"status": "success", "data": resultado}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)[:300])
    except Exception:
        logger.exception("Error inesperado en POST /api/geotecnia/atterberg/calcular")
        raise HTTPException(status_code=500, detail="Error interno en el cálculo geotécnico.")

@app.post("/api/geotecnia/suelos/clasificar")
def api_clasificar_suelo(req: SoilClassificationRequest):
    try:
        granulo = procesar_granulometria_suelos(req.tamices, req.total_dry_mass_g)
        if req.liquid_limit is not None and req.plastic_limit is not None:
            ip = max(0.0, req.liquid_limit - req.plastic_limit)
            atterberg = {
                "limite_liquido": req.liquid_limit,
                "limite_plastico": req.plastic_limit,
                "indice_plasticidad": ip,
                "es_no_plastico": req.plastic_limit >= req.liquid_limit
            }
        elif req.puntos_casagrande and req.puntos_limite_plastico:
            atterberg = calcular_limites_atterberg(req.puntos_casagrande, req.puntos_limite_plastico)
        else:
            atterberg = {
                "limite_liquido": 0.0,
                "limite_plastico": 0.0,
                "indice_plasticidad": 0.0,
                "es_no_plastico": True
            }
        clasif = clasificar_suelo_uscs_aashto(granulo, atterberg)
        return {
            "status": "success",
            "granulometria": granulo,
            "atterberg": atterberg,
            "clasificacion": clasif
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)[:300])
    except Exception:
        logger.exception("Error inesperado en POST /api/geotecnia/suelos/clasificar")
        raise HTTPException(status_code=500, detail="Error interno en el cálculo geotécnico.")

@app.post("/api/geotecnia/proctor/ajustar")
def api_ajustar_proctor(req: ProctorAdjustRequest):
    try:
        resultado = ajustar_curva_proctor(req.puntos, req.tipo_ensayo)
        return {"status": "success", "data": resultado}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)[:300])
    except Exception:
        logger.exception("Error inesperado en POST /api/geotecnia/proctor/ajustar")
        raise HTTPException(status_code=500, detail="Error interno en el cálculo geotécnico.")

@app.post("/api/geotecnia/cono-arena/calcular")
def api_calcular_cono_arena(req: SandConeCalculateRequest):
    try:
        resultado = calcular_densidad_cono_arena(
            arena_patron_densidad_g_cm3=req.arena_patron_densidad_g_cm3,
            constante_cono_g=req.constante_cono_g,
            arena_inicial_g=req.arena_inicial_g,
            arena_sobrante_g=req.arena_sobrante_g,
            suelo_humedo_extraido_g=req.suelo_humedo_extraido_g,
            humedad_sitio_pct=req.humedad_sitio_pct,
            dms_proctor_referencia=req.dms_proctor_referencia,
            exigencia_compactacion_pct=req.exigencia_compactacion_pct
        )
        return {"status": "success", "data": resultado}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)[:300])
    except Exception:
        logger.exception("Error inesperado en POST /api/geotecnia/cono-arena/calcular")
        raise HTTPException(status_code=500, detail="Error interno en el cálculo geotécnico.")

@app.post("/api/geotecnia/hormigon-fresco/evaluar")
def api_evaluar_hormigon_fresco(req: FreshConcreteEvaluateRequest):
    try:
        resultado = registrar_control_hormigon_fresco(
            remito_numero=req.remito_numero,
            clase_especificada=req.clase_especificada,
            asentamiento_medido_cm=req.asentamiento_medido_cm,
            asentamiento_nominal_cm=req.asentamiento_nominal_cm,
            tolerancia_cm=req.tolerancia_cm,
            temp_ambiente_c=req.temp_ambiente_c,
            temp_hormigon_c=req.temp_hormigon_c,
            agua_agregada_litros=req.agua_agregada_litros,
            aditivo_en_obra=req.aditivo_en_obra,
            probetas_moldeadas=req.probetas_moldeadas
        )
        return {"status": "success", "data": resultado}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)[:300])
    except Exception:
        logger.exception("Error inesperado en POST /api/geotecnia/hormigon-fresco/evaluar")
        raise HTTPException(status_code=500, detail="Error interno en el cálculo geotécnico.")

# Serve static frontend files (only when running locally as main script)
if __name__ == "__main__":
    import uvicorn
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    app.mount("/", StaticFiles(directory=root_dir, html=True), name="static")
    uvicorn.run(app, host="127.0.0.1", port=8000)


