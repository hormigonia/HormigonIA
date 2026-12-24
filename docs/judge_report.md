# Reporte de Pruebas Adversarias ("El Juez" + Hypothesis)

> **Modo solo diagnóstico:** Ningún archivo de producción fue modificado durante esta auditoría.

## 1. Resumen Ejecutivo

- **Endpoints cubiertos:** `25` (4 GET + 21 POST)
- **Total de requests ejecutadas:** `4973`
- **Tiempo de ejecución:** `42.24 s`
- **Hallazgos deduplicados:** `0` total (`0` **CRÍTICO**, `0` **ALTO**, `0` **MEDIO**)

## 2. Cobertura por Endpoint

| Endpoint | Requests | CRÍTICO | ALTO | MEDIO |
| :--- | ---: | ---: | ---: | ---: |
| `/api/aridos/ejemplos` | 1 | 0 | 0 | 0 |
| `/api/aridos/evaluar` | 249 | 0 | 0 | 0 |
| `/api/aridos/fuller` | 213 | 0 | 0 | 0 |
| `/api/aridos/iteraciones` | 9 | 0 | 0 | 0 |
| `/api/hormigon/dosificar` | 306 | 0 | 0 | 0 |
| `/api/hormigon/normas` | 1 | 0 | 0 | 0 |
| `/api/optimizacion/calibrar` | 216 | 0 | 0 | 0 |
| `/api/optimizacion/carbono` | 318 | 0 | 0 | 0 |
| `/api/optimizacion/catalogos` | 1 | 0 | 0 | 0 |
| `/api/optimizacion/pareto` | 325 | 0 | 0 | 0 |
| `/api/optimizacion/predecir` | 451 | 0 | 0 | 0 |
| `/api/produccion/clima` | 207 | 0 | 0 | 0 |
| `/api/produccion/probetas` | 197 | 0 | 0 | 0 |
| `/api/produccion/recepcion` | 244 | 0 | 0 | 0 |
| `/api/produccion/reologia/corregir` | 225 | 0 | 0 | 0 |
| `/api/produccion/reologia/recalcular` | 170 | 0 | 0 | 0 |
| `/api/produccion/reologia/simular` | 225 | 0 | 0 | 0 |
| `/api/suelos/atterberg` | 255 | 0 | 0 | 0 |
| `/api/suelos/base-cte` | 155 | 0 | 0 | 0 |
| `/api/suelos/ejemplos` | 1 | 0 | 0 | 0 |
| `/api/suelos/fisicas` | 254 | 0 | 0 | 0 |
| `/api/suelos/granulometria` | 310 | 0 | 0 | 0 |
| `/api/suelos/proctor` | 252 | 0 | 0 | 0 |
| `/api/suelos/reconocimiento` | 155 | 0 | 0 | 0 |
| `/api/suelos/spt` | 233 | 0 | 0 | 0 |

## 3. Hallazgos CRÍTICOS (HTTP 500 / Traceback / NaN-Inf en JSON)

_Sin hallazgos en esta categoría._

## 4. Hallazgos ALTOS (Violaciones de Invariantes Físicos o Normativos)

_Sin hallazgos en esta categoría._

## 5. Hallazgos MEDIOS (Validaciones Débiles / HTTP 200 con ok=False o Absurdos Aceptados)

_Sin hallazgos en esta categoría._
