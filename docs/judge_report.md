# Reporte de Pruebas Adversarias ("El Juez" + Hypothesis)

> **Modo solo diagnóstico:** Ningún archivo de producción fue modificado durante esta auditoría.

## 1. Resumen Ejecutivo

- **Endpoints cubiertos:** `25` (4 GET + 21 POST)
- **Total de requests ejecutadas:** `4978`
- **Tiempo de ejecución:** `42.55 s`
- **Hallazgos deduplicados:** `30` total (`0` **CRÍTICO**, `0` **ALTO**, `30` **MEDIO**)

## 2. Cobertura por Endpoint

| Endpoint | Requests | CRÍTICO | ALTO | MEDIO |
| :--- | ---: | ---: | ---: | ---: |
| `/api/aridos/ejemplos` | 1 | 0 | 0 | 0 |
| `/api/aridos/evaluar` | 249 | 0 | 0 | 4 |
| `/api/aridos/fuller` | 214 | 0 | 0 | 1 |
| `/api/aridos/iteraciones` | 9 | 0 | 0 | 1 |
| `/api/hormigon/dosificar` | 306 | 0 | 0 | 1 |
| `/api/hormigon/normas` | 1 | 0 | 0 | 0 |
| `/api/optimizacion/calibrar` | 216 | 0 | 0 | 0 |
| `/api/optimizacion/carbono` | 320 | 0 | 0 | 1 |
| `/api/optimizacion/catalogos` | 1 | 0 | 0 | 0 |
| `/api/optimizacion/pareto` | 326 | 0 | 0 | 1 |
| `/api/optimizacion/predecir` | 451 | 0 | 0 | 0 |
| `/api/produccion/clima` | 207 | 0 | 0 | 0 |
| `/api/produccion/probetas` | 197 | 0 | 0 | 0 |
| `/api/produccion/recepcion` | 244 | 0 | 0 | 0 |
| `/api/produccion/reologia/corregir` | 225 | 0 | 0 | 0 |
| `/api/produccion/reologia/recalcular` | 170 | 0 | 0 | 1 |
| `/api/produccion/reologia/simular` | 227 | 0 | 0 | 1 |
| `/api/suelos/atterberg` | 254 | 0 | 0 | 4 |
| `/api/suelos/base-cte` | 155 | 0 | 0 | 0 |
| `/api/suelos/ejemplos` | 1 | 0 | 0 | 0 |
| `/api/suelos/fisicas` | 254 | 0 | 0 | 3 |
| `/api/suelos/granulometria` | 310 | 0 | 0 | 4 |
| `/api/suelos/proctor` | 252 | 0 | 0 | 3 |
| `/api/suelos/reconocimiento` | 155 | 0 | 0 | 3 |
| `/api/suelos/spt` | 233 | 0 | 0 | 2 |

## 3. Hallazgos CRÍTICOS (HTTP 500 / Traceback / NaN-Inf en JSON)

_Sin hallazgos en esta categoría._

## 4. Hallazgos ALTOS (Violaciones de Invariantes Físicos o Normativos)

_Sin hallazgos en esta categoría._

## 5. Hallazgos MEDIOS (Validaciones Débiles / HTTP 200 con ok=False o Absurdos Aceptados)

### 1. [MEDIO] `/api/aridos/evaluar` — `absurd:finos_olla_mayor_muestra` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['La masa en olla fondo (600.0 g) no puede superar a la masa total seca (500.0 g).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["La masa en olla fondo (600.0 g) no puede superar a la masa total seca (500.0 g)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"tipoArido": "arena", "finosMuestraG": 500.0, "finosOllaG": 600.0}
```

### 2. [MEDIO] `/api/aridos/evaluar` — `absurd:rho_conj_mayor_rho_rel` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Inconsistencia física: la densidad de conjunto (2.9 kg/dm³) no puede superar a la densidad relativa (2.5 g/cm³).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Inconsistencia física: la densidad de conjunto (2.9 kg/dm³) no puede superar a la densidad relativa (2.5 g/cm³)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"tipoArido": "arena", "rhoConjKgDm3": 2.9, "rhoRelGCm3": 2.5}
```

### 3. [MEDIO] `/api/aridos/evaluar` — `absurd:v_agua_fin_menor_ini` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['El volumen final de agua (450.0 ml) debe ser mayor al volumen inicial (500.0 ml).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["El volumen final de agua (450.0 ml) debe ser mayor al volumen inicial (500.0 ml)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"tipoArido": "arena", "mSecoG": 1000.0, "vAguaIniMl": 500.0, "vAguaFinMl": 450.0}
```

### 4. [MEDIO] `/api/aridos/evaluar` — `eaArcillaMm:zero=0.0` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Lectura arcilla (h_arcilla) debe ser mayor que cero (0.0).', 'Para calcular el Equivalente de Arena se requieren h_arcilla (> 0) y h_arena (>= 0).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Lectura arcilla (h_arcilla) debe ser mayor que cero (0.0).", "Para calcular el Equivalente de Arena se requieren h_arcilla (> 0) y h_arena (>= 0)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"tipoArido": "arena", "origenArido": "rodado_rio", "norma": "ASTM", "tipoHormigon": "armado", "mRecG": 3200.0, "mLlenoG": 19700.0, "vRecL": 10.0, "mSecoG": 1000.0, "vAguaIniMl": 500.0, "vAguaFinMl": 880.0, "vConjL": 600.0, "mHumedoG": 1050.0, "mSecadoG": 1000.0, "mTaraG": 100.0, "mSssG": 1010.0, "mSecoEstufaG": 1000.0, "finosMuestraG": 2000.0, "finosOllaG": 45.0, "finosOrigen": "rodado", "eaArcillaMm": 0.0, "eaArenaMm": 78.0, "clorurosPct": 0.02, "sulfatosSo3Pct": 0.05, "rasMineralogy": "sano", "azufreTotalPct": 0.15, "tamices": [{"aberturaMm": 4.75, "retenidoG": 25.0}, {"aberturaMm": 2.36, "retenidoG": 115.0}, {"aberturaMm": 1.18, "retenidoG": 240.0}, {"aberturaMm": 0.6, "retenidoG": 280.0}, {"aberturaMm": 0.3, "retenidoG": 200.0}, {"aberturaMm": 0.15, "retenidoG": 110.0}, {"aberturaMm": 0.0, "retenidoG": 30.0}]}
```

### 5. [MEDIO] `/api/aridos/fuller` — `absurd:mgs_identicos` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"metodoUsado": "optimizacion_restringida", "dFullerMm": 32.0, "mgFuller": 6.69, "mgMezcla": 5.0, "rmsePct": 26.676, "proporciones": [{"nombre": "A1", "slot": "arena", "mg": 5.0, "porcentajePct": 100.0, "fraccion": 1.0}, {"nombre": "A2", "slot": "grava", "mg": 5.0, "porcentajePct": 0.0, "fraccion":...`
- **Payload reproducible mínimo:**
```json
{"norma": "UNE", "dFullerMm": 32.0, "aridos": [{"nombre": "A1", "slot": "arena", "mg": 5.0}, {"nombre": "A2", "slot": "grava", "mg": 5.0}]}
```

### 6. [MEDIO] `/api/aridos/iteraciones` — `absurd:todas_inactivas` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Debe quedar al menos 1 iteración activa en el lote.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Debe quedar al menos 1 iteración activa en el lote."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"iteraciones": [{"id": "1", "active": false, "humedadPct": 4.5}]}
```

### 7. [MEDIO] `/api/hormigon/dosificar` — `absurd:ratios_manuales_suman_mas_de_1` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"sandRatio": 0.0, "gravillaRatio": 0.5, "gravaRatio": 0.5, "grava2Ratio": 0.0, "combinedSievePassing": [100.0, 91.0, 71.5, 36.5, 10.5, 2.5, 0.5, 0.0, 0.0, 0.0], "bolomeyIdealPassing": [100.0, 100.0, 100.0, 74.2254, 56.0, 43.0143, 33.9304, 27.638, 23.0577, 19.819], "fullerIdealPassing": [100.0, 100...`
- **Payload reproducible mínimo:**
```json
{"norma": "CIRSOC_201", "clasesExposicion": ["A1"], "sieveSizes": [37.5, 25.0, 19.0, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15], "sandPassing": [100.0, 100.0, 100.0, 100.0, 96.0, 84.0, 62.0, 38.0, 16.0, 4.0], "gravillaPassing": [100.0, 100.0, 98.0, 65.0, 20.0, 5.0, 1.0, 0.0, 0.0, 0.0], "gravaPassing": [100.0, 82.0, 45.0, 8.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0], "numAggregates": 3, "designMethod": "manual", "batchVolume": 1.0, "batch_volume_unit": "m3", "targetWC": 0.48, "gravillaRatio": 0.8, "gravaRatio": 0.8}
```

### 8. [MEDIO] `/api/optimizacion/carbono` — `absurd:resistencia_casi_cero` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"cemento": {"codigo": "CPC", "nombre": "Cemento Portland Compuesto (CPC)", "clinker_pct_tipico": "65-75%", "factor_aplicado_kg_co2_por_kg": 0.62}, "perfil_transporte": "medio", "gwp_origen": "Factores IRAM 50000 + A1-A3", "gwp_kg_co2_m3": 791.1, "desglose": {"a1_cemento": 744.0, "a1_adiciones": 0....`
- **Payload reproducible mínimo:**
```json
{"tipo_cemento": "CPC", "cemento_kg": 1200.0, "resistencia_mpa": 0.001}
```

### 9. [MEDIO] `/api/optimizacion/pareto` — `absurd:pesos_topsis_todos_cero` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"factible": true, "norma": "CIRSOC_201", "fck_efectiva_mpa": 30.0, "fcm_requerida_mpa": 36.6, "max_wc_normativo": 0.85, "min_cement_normativo": 300.0, "evaluadas_total": 1060, "factibles_total": 722, "perfil_topsis": "custom", "pareto_front": [{"estrategia": "Ternaria (25% Esc + 15% Cen)", "cement...`
- **Payload reproducible mínimo:**
```json
{"target_fck_mpa": 30.0, "perfil_topsis": "custom", "peso_costo": 0.0, "peso_co2": 0.0, "peso_resistencia": 0.0}
```

### 10. [MEDIO] `/api/produccion/reologia/recalcular` — `absurd:agregar_5000_litros_a_paston_10L` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"cementBaseM3": 1.627, "sandDryWeight": 3.719, "gravillaDryWeight": 1.394, "gravaDryWeight": 3.254, "grava2DryWeight": 0.0, "waterTargetM3": 2325.006, "wcFinal": 1429.1, "realVolumeProducedL": 2151.33, "pilotVolumeL": 10.0, "rendimientoRelativo": 215.1328, "aireGravimetricoPct": 1.5, "rhoTeorica":...`
- **Payload reproducible mínimo:**
```json
{"pilotVolumeL": 10.0, "deltaW": 5000.0, "deltaC": 0.0}
```

### 11. [MEDIO] `/api/produccion/reologia/simular` — `absurd:agua_1_litro_cemento_1200` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"concreteTemp": 22.99, "evapRate": 0.3285, "densityUsed": 3001.0, "rhoTeorica": 3001.0, "timeline": [{"time": 0, "slump": 100.0, "yieldStress": 26.17, "eqAge": 0.0}, {"time": 10, "slump": 81.08, "yieldStress": 28.64, "eqAge": 11.48}, {"time": 20, "slump": 59.3, "yieldStress": 31.49, "eqAge": 22.95...`
- **Payload reproducible mínimo:**
```json
{"cementBaseM3": 1200.0, "waterTargetM3": 1.0}
```

### 12. [MEDIO] `/api/suelos/atterberg` — `puntosLL.0.golpes:tiny_pos=1e-09` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"llPct": 27.0735, "lpPct": 5.42, "ipPct": 21.6535, "descripcionPlasticidad": "Muy arcilloso (IP > 20)", "clasificacionCasagrande": {"simbolo": "CL", "simboloBase": "CL", "descripcion": "Arcilla de baja plasticidad", "ipLineaA": 5.164, "sobreLineaA": true, "zonaTransicionClMl": false}, "consistenci...`
- **Payload reproducible mínimo:**
```json
{"metodoLL": "astm", "puntosLL": [{"golpes": 1e-09, "humedadPct": 15.0}, {"golpes": 28, "humedadPct": 22.0}, {"golpes": 19, "humedadPct": 26.0}, {"golpes": 13, "humedadPct": 33.0}], "lpPct": 5.42, "humedadNaturalPct": 8.0}
```

### 13. [MEDIO] `/api/suelos/atterberg` — `absurd:lp_mayor_ll` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Alerta crítica: LP (40.0%) supera a LL (25.0%). El Índice de Plasticidad (IP) no puede ser negativo; verifique los ensayos.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Alerta crítica: LP (40.0%) supera a LL (25.0%). El Índice de Plasticidad (IP) no puede ser negativo; verifique los ensayos."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"llPct": 25.0, "lpPct": 40.0, "humedadNaturalPct": 20.0}
```

### 14. [MEDIO] `/api/suelos/atterberg` — `absurd:peso_seco_mayor_humedo_lp` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Determinación LP #1: el peso de agua (P_rec_hum - P_rec_sec) no puede ser negativo.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Determinación LP #1: el peso de agua (P_rec_hum - P_rec_sec) no puede ser negativo."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"llPct": 35.0, "determinacionesLP": [{"pesoRecipiente": 10.0, "pesoRecipienteHumedo": 14.0, "pesoRecipienteSeco": 18.0}]}
```

### 15. [MEDIO] `/api/suelos/atterberg` — `absurd:vacio_sin_datos` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Debe ingresar puntos de cuchara de Casagrande o un valor válido de LL en (0, 500] (%).', 'Debe ingresar determinaciones de LP o un valor válido de LP en [0, 500] (%).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Debe ingresar puntos de cuchara de Casagrande o un valor válido de LL en (0, 500] (%).", "Debe ingresar determinaciones de LP o un valor válido de LP en [0, 500] (%)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{}
```

### 16. [MEDIO] `/api/suelos/fisicas` — `absurd:sr_mayor_100` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Error físico: el grado de saturación calculado (150.0%) supera el 100% (Vw = 50.0 cm³ > Vp = 33.33 cm³).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Error físico: el grado de saturación calculado (150.0%) supera el 100% (Vw = 50.0 cm³ > Vp = 33.33 cm³)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"vtCm3": 100.0, "psG": 180.0, "gammaSGcm3": 2.7, "ptG": 230.0}
```

### 17. [MEDIO] `/api/suelos/fisicas` — `absurd:vacio_sin_datos` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Debe especificar el volumen total (Vt) o las dimensiones del cilindro (D y h).', 'El peso de sólidos secos (Ps) debe ser mayor que cero.', 'Debe informar la densidad de partículas (gamma_s) o el volumen de sólidos (Vs).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Debe especificar el volumen total (Vt) o las dimensiones del cilindro (D y h).", "El peso de sólidos secos (Ps) debe ser mayor que cero.", "Debe informar la densidad de partículas (gamma_s) o el volumen de sólidos (Vs)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{}
```

### 18. [MEDIO] `/api/suelos/fisicas` — `absurd:vs_mayor_vt` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Inconsistencia física: el volumen de sólidos (111.11 cm³) supera al volumen total (100.0 cm³).']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Inconsistencia física: el volumen de sólidos (111.11 cm³) supera al volumen total (100.0 cm³)."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"vtCm3": 100.0, "psG": 300.0, "gammaSGcm3": 2.7}
```

### 19. [MEDIO] `/api/suelos/granulometria` — `absurd:d10_mayor_d60` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"norma": "UNE", "normaNombre": "UNE / CTE", "finosPct": 5.0, "fraccionGruesaPct": 95.0, "gravaTotalPct": 50.0, "arenaTotalPct": 45.0, "gravaFraccionGruesaPct": 52.63, "arenaFraccionGruesaPct": 47.37, "d10Mm": 10.0, "d30Mm": 5.0, "d60Mm": 1.0, "cu": 0.1, "cc": 2.5, "esSueloFino": false, "requiereAt...`
- **Payload reproducible mínimo:**
```json
{"norma": "UNE", "d10": 10.0, "d30": 5.0, "d60": 1.0, "gravaTotalPct": 50.0, "arenaTotalPct": 45.0, "finosPct": 5.0}
```

### 20. [MEDIO] `/api/suelos/granulometria` — `absurd:abertura_negativa` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Tamiz #1: la abertura (mm) debe ser mayor que cero.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Tamiz #1: la abertura (mm) debe ser mayor que cero."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"norma": "ASTM", "tamices": [{"tamiz": "bad", "aberturaMm": -4.75, "pasantePct": 50.0}, {"tamiz": "2", "aberturaMm": 2.0, "pasantePct": 20.0}]}
```

### 21. [MEDIO] `/api/suelos/granulometria` — `absurd:fracciones_no_suman_100` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Las fracciones de grava, arena y finos superan el 100% o son negativas.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Las fracciones de grava, arena y finos superan el 100% o son negativas."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"norma": "UNE", "d10": 0.2, "d30": 1.0, "d60": 5.0, "gravaTotalPct": 70.0, "arenaTotalPct": 60.0, "finosPct": 30.0}
```

### 22. [MEDIO] `/api/suelos/granulometria` — `absurd:vacio_sin_datos` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Debe ingresar al menos 2 tamices para analizar la curva granulométrica.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Debe ingresar al menos 2 tamices para analizar la curva granulométrica."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{}
```

### 23. [MEDIO] `/api/suelos/proctor` — `absurd:control_obra_agua_mayor_pnat` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['La pérdida de agua por secado debe ser >= 0 y menor que P_nat.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["La pérdida de agua por secado debe ser >= 0 y menor que P_nat."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"controlObra": {"gammaDMaxGcm3": 1.75, "diametroCm": 6.0, "alturaCm": 10.0, "pNatG": 100.0, "perdidaAguaG": 150.0}}
```

### 24. [MEDIO] `/api/suelos/proctor` — `absurd:molde_menor_peso_vacio` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['El peso húmedo compactado (P_molde_suelo_agua - P_molde) debe ser mayor que cero.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["El peso húmedo compactado (P_molde_suelo_agua - P_molde) debe ser mayor que cero."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"opciones": {"volumenMoldeCm3": 1000.0}, "punto": {"pMoldeSueloAguaG": 4000.0, "pMoldeG": 5230.0, "humedadPct": 12.0}}
```

### 25. [MEDIO] `/api/suelos/proctor` — `absurd:vacio_sin_datos` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ["Debe enviar 'punto', 'puntos' o 'controlObra' en la solicitud."]
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Debe enviar 'punto', 'puntos' o 'controlObra' en la solicitud."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{}
```

### 26. [MEDIO] `/api/suelos/reconocimiento` — `superficiePlantaM2:huge_1e160=1e+160` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"grupoTerreno": "T1", "tipoConstruccion": "C2", "descripcionConstruccion": "C2: Edificios de 4 a 10 plantas", "aplicaCuadroEstandar": true, "dMaxM": 30, "profundidadMinM": 12, "profundidadEvaluarM": 12.0, "puntosMinimosAbsolutos": 3, "puntosRecomendados": 111111111111111112649445101096814816571809...`
- **Payload reproducible mínimo:**
```json
{"grupoTerreno": "T1", "tipoConstruccion": "C2", "superficiePlantaM2": 1e+160, "nivelFreatico": false, "terrenoExcavable": true, "requiereSPT": true, "requiereMuestrasInalteradas": true}
```

### 27. [MEDIO] `/api/suelos/reconocimiento` — `absurd:profundidad_negativa` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['La profundidad prevista de reconocimiento debe ser mayor que cero.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["La profundidad prevista de reconocimiento debe ser mayor que cero."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"grupoTerreno": "T1", "tipoConstruccion": "C1", "profundidadPrevistaM": -12.0}
```

### 28. [MEDIO] `/api/suelos/reconocimiento` — `absurd:superficie_negativa` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['La superficie en planta debe ser mayor que cero.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["La superficie en planta debe ser mayor que cero."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"grupoTerreno": "T1", "tipoConstruccion": "C1", "superficiePlantaM2": -100.0}
```

### 29. [MEDIO] `/api/suelos/spt` — `lecturas.0.profundidadM:huge_1e160=1e+160` (`absurdo_aceptado_200_ok`)
- **HTTP Status:** `200`
- **Diagnóstico:** Entrada físicamente absurda o inválida fue aceptada con HTTP 200 y ok=True.
- **Extracto de respuesta:** `{"ok": true, "data": {"especificacion": {"norma": "UNE-EN ISO 22476-3", "masaKg": 63.5, "caidaCm": 76.2, "tramosCm": 15, "umbralRechazoPorTramo": 50, "valorGraficoRechazo": 100}, "puntos": [{"profundidadM": 5.0, "n0_15": 10, "n15_30": 13, "n30_45": 16, "esRechazo": false, "nSpt": 29, "resultado": 29, "valorGrafico": 29...`
- **Payload reproducible mínimo:**
```json
{"lecturas": [{"profundidadM": 1e+160, "n0_15": 3, "n15_30": 5, "n30_45": 6}, {"profundidadM": 5.0, "n0_15": 10, "n15_30": 13, "n30_45": 16}]}
```

### 30. [MEDIO] `/api/suelos/spt` — `absurd:golpes_negativos` (`ok_false_con_http_200`)
- **HTTP Status:** `200`
- **Diagnóstico:** Validación rechazada con ok=False pero HTTP 200 (debería ser 422/400): ['Lectura SPT #1: Los tres tramos de golpeo (N0-15, N15-30, N30-45) deben ser números >= 0.']
- **Extracto de respuesta:** `{"ok": false, "data": null, "errors": ["Lectura SPT #1: Los tres tramos de golpeo (N0-15, N15-30, N30-45) deben ser números >= 0."], "warnings": []}`
- **Payload reproducible mínimo:**
```json
{"lecturas": [{"profundidadM": 2.0, "n0_15": -3, "n15_30": 5, "n30_45": 6}]}
```
