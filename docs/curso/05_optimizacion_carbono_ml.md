# Capítulo 5 — Optimización Multiobjetivo, Huella de Carbono (GWP A1–A3), Predictor ML y Calibración Estadística Real

**Pestaña en la aplicación:** `5. Optimización y Carbono (BETA)` *(con tarjeta viva de carbono integrada en `3. Laboratorio de Hormigón`)*  
**Normativa y fuentes de referencia:** `IRAM 50000` (Cementos para uso general) · `CIRSOC 201` (Argentina) · `Código Estructural 2021` (`CódE-21 / UNE-EN 206`) · `ISO 14040 / 14044` & `EN 15804` (`GWP A1–A3`) · Base estadística de `35.755 EPD` estructurales a 28 días · Dataset experimental `Concrete_Data.xls` (`1.005` mezclas únicas, Prof. I-Cheng Yeh, UCI)

> [!IMPORTANT]
> **Estatus `BETA` y carácter orientativo obligatorio:** El módulo `5. Optimización y Carbono` se identifica con la etiqueta `BETA` porque integra herramientas estadísticas, benchmarks ambientales globales y modelos experimentales de aprendizaje automático pensados para asistir el pre-diseño y la descarbonización. Todo resultado arrojado por sus predictores, optimizadores o calibradores **requiere validación física mediante pastones piloto, probetas en `4. Producción y Curado` y aprobación de un profesional responsable** antes de su empleo en obra.

---

## Mapa Operativo de `5. Optimización y Carbono (BETA)`

| Sección | Bloque en la Interfaz / Arquitectura | Motor en Servidor (`backend/optimizacion/`) | Qué Resuelve | Salida / Trazabilidad |
| :-: | :--- | :--- | :--- | :--- |
| **5.0** | **Arquitectura, Fuentes y Límites `BETA`** | `catalogos.py` (`@lru_cache`) | Carga en memoria de `35.755 EPD`, `IRAM 50000` y `modelo_gb_yeh.json` sin librerías pesadas en producción | Auditoría abierta de supuestos, dominio y ciclo de validación |
| **5.1** | **Huella de Carbono `GWP A1–A3` + Tarjeta en Pestaña 3** | `POST /api/optimizacion/carbono` (`carbono.py`) | Cálculo `A1–A3` por kg/m³, intensidad $\text{kg CO}_2/\text{MPa}$, percentiles `P20/P50/P80` y semáforo `EPD` | Tarjeta reactiva (`250 ms`) en `3. Lab. Hormigón` e informe |
| **5.2** | **Predictor Dual de Resistencia y Sensibilidad** | `POST /api/optimizacion/predecir` (`predictor.py`) | Ley física de Abrams ($B_{\text{ef}}$) vs. `Gradient Boosting` (`300` árboles), curva `3–90 d` y derivadas $\Delta\text{MPa}$ | Bandera `ml_es_referencial` (`LC3`/sílice) y control `feature_bounds` |
| **5.3** | **Optimizador Multiobjetivo `Pareto + TOPSIS`** | `POST /api/optimizacion/pareto` (`pareto.py`) | Barrido determinístico normativo, frente no dominado `(Costo, GWP, f'cm)` y ranking multicriterio `TOPSIS` | Botón *"Aplicar mezcla elegida en 3. Lab. Hormigón"* |
| **5.4** | **Calibración Estadística Real de Planta** | `POST /api/optimizacion/calibrar` (`calibracion.py`) | Regresión logarítmica `OLS / Ridge` corregida por aire, $S_{\text{planta}}$ y validación cruzada `LOO-CV` | Parámetros reales $(K_{\text{obra}},\, b_{\text{obra}})$ e importación de probetas |
| **5.5** | **Persistencia en Nube, `.json` y Reporte B&N** | `optimizacionHistoryStore.js` · `optimizacionReport.js` | Registro en `projects` / `lab_records` (`GWP`, `PAR`, `CAL`), `activeCalibration` y reporte monocromo | Historial trazable, respaldo `<= 5 MB` e impresión legible en B&N |

---

## 5.0 Origen, Fuentes, Alcance y Limitaciones del Módulo (Versión Beta)

### 1. Propósito y filosofía de ingeniería abierta

Durante años, el análisis de **huella de carbono incorporada** y la **optimización estadística de mezclas** quedaron confinados a consultoras especializadas o plantillas privadas opacas. El objetivo de incorporar la pestaña `5. Optimización y Carbono (BETA)` en una plataforma gratuita y abierta es acercar la descarbonización medible y el control estadístico de datos a cualquier técnico de laboratorio, planta elaboradora de hormigón o ingeniero proyectista, **sin prometer magia ni ocultar ecuaciones detrás de cajas negras**.

Esa transparencia exige ser explícitos sobre lo que el módulo **sí hace** y lo que **no hace**:

- **No reemplaza el ensayo físico:** ninguna red de árboles de decisión ni ninguna recta de regresión conoce la textura superficial exacta de una piedra partida regional, la avidez de agua de una arena local o la compatibilidad fina entre un cemento específico y un aditivo superplastificante.
- **No inventa calibraciones ni simula inteligencia artificial:** versiones preliminares históricas mostraron que usar demoras ficticias o números pseudoaleatorios engañaba al operador. En la arquitectura actual de [`backend/optimizacion/`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/router.py), **cero cálculos ocurren en el navegador**, no existe ninguna semilla aleatoria en el optimizador y cada estimación estadística exhibe sus residuos, su intervalo de entrenamiento y sus alertas de extrapolación.

### 2. Arquitectura *serverless* y fuentes reales auditables

Para correr con baja latencia dentro de funciones *serverless* con límite estricto de empaquetado (`250 MB` descomprimidos, sin arrastrar `numpy`, `scipy` ni `scikit-learn` en producción), todo el motor de cálculo fue escrito en **Python estándar puro + Pydantic v2 (`extra="forbid"`, `allow_inf_nan=False`)** y lee sus catálogos una única vez por proceso mediante `@lru_cache(maxsize=1)` en [`catalogos.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/catalogos.py):

1. **Base ambiental real (`epd_carbon_benchmarks_iram.json`):**
   - Depurada a partir de `Compiled Concrete EPD Data Revised 11_06_2023.csv` (`39.213` declaraciones ambientales de producto originales de industria real).
   - Se retuvieron únicamente mezclas estructurales ensayadas a **28 días**, con resistencia nominal entre $2.000\text{ psi}$ y $12.000\text{ psi}$ ($\approx 13{,}8\text{–}82{,}7\text{ MPa}$) y huella declarada `GWP A1–A3` dentro del rango físico depurado $[80,\, 1.000]\;\text{kg CO}_2\text{-eq/m}^3$, conformando un conjunto limpio de **35.755 EPD** agrupadas en **8 clases** (`H-17` a `H-50+`).
   - Se integra con la tabla de factores de emisión típicos por tipo de cemento según **`IRAM 50000`** (`CPN`, `CPF`, `CPC`, `CPE`, `CPP`, `LC3`, `CAH` y modo `CUSTOM` para ficha declarada de fabricante) y tres perfiles de acarreo y planta (`A2–A3`).
2. **Modelo predictivo entrenado en datos reales (`modelo_gb_yeh.json`):**
   - Entrenado *offline* con `GradientBoostingRegressor` (`n_estimators = 300`, `learning_rate = 0.1`, `max_depth = 4`, `random_state = 42`, `base_score = 35.2503 MPa`) sobre el célebre conjunto experimental del Prof. **I-Cheng Yeh** (Universidad Chung-Hua / repositorio UCI, `Concrete_Data.xls`), depurado de `1.030` filas a **1.005 mezclas reales únicas** sin duplicados exactos.
   - Exportado íntegramente como estructura de nodos JSON de apenas **~200 KB** con **11 variables de entrada** (`8` componentes físicos originales más `Ligante_Total`, `Relacion_a_ligante` y `Relacion_a_c`). La función [`evaluar_arboles_gb_yeh`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/predictor.py#L34-L74) recorre los 300 árboles binarios en Python puro reproduciendo la predicción de `scikit-learn` con diferencia numérica inferior a $2 \times 10^{-8}\;\text{MPa}$.
3. **Motor físico, estadístico y determinístico complementario:**
   - **Rama física de Abrams con ligante efectivo ($B_{\text{ef}}$)** y factores $k$ de eficiencia para escoria, ceniza volante y humo de sílice, acoplada a los perfiles normativos `CIRSOC 201` y `CODE_21_UNE`.
   - **Calibrador estadístico de planta (`OLS / Ridge` + `LOO-CV`)** para reemplazar las constantes de fábrica $(K,\, b)$ por la curva real $(K_{\text{obra}},\, b_{\text{obra}})$ medida en la propia hormigonera.
   - **Optimizador determinístico `Pareto + TOPSIS`** que barre una grilla física acotada sin números aleatorios ni pisos artificiales de resistencia.

### 3. Limitaciones explícitas y honestidad de dominio

Un ingeniero sénior distingue entre un cálculo válido y una extrapolación arriesgada. Por diseño, el módulo expone cuatro límites explícitos:

1. **Cemento `LC3` y humo de sílice en el predictor ML (`ml_es_referencial = true`):** el dataset histórico de I-Cheng Yeh fue ensayado con cemento Portland ordinario, escoria granulada de alto horno y ceniza volante; **no contiene arcilla calcinada (`LC3`) ni humo de sílice como variable separada**. Siempre que el usuario seleccione `LC3` o ingrese `humo_silice_kg > 0`, el backend activa `ml_es_referencial = true` y advierte al operador que se apoye en la curva física de Abrams o en su calibración local de planta.
2. **Fronteras experimentales (`feature_bounds`) del modelo Yeh:** si la dosis de cemento, agua, superplastificante, árido grueso, árido fino o edad sale del rango mínimo–máximo observado en las `1.005` mezclas de entrenamiento (por ejemplo, una mezcla muy arenosa diseñada por Bolomey con `571,6 kg` de grava y `1.188,6 kg` de arena), `evaluar_dominio_yeh` marca `en_dominio = false`, enumera qué variables quedaron fuera de rango y reduce la métrica `confiabilidad_dominio` hasta un piso de `0,05`.
3. **Factores genéricos `IRAM 50000` vs. `EPD` específica de cemento:** los factores precargados (`CPN 0,83`, `CPC 0,62`, etc.) representan promedios regionales típicos del clínker y molienda; dos plantas cementeras distintas con el mismo nombre comercial pueden diferir en `±10–15 %` según la eficiencia de su horno o el uso de combustibles alternativos. Cuando se disponga de la Declaración Ambiental verificada del proveedor, debe usarse el código `CUSTOM` (`factor_custom`) o cargar el valor total certificado en `gwp_real_planta`.
4. **Variabilidad mineralógica y reológica local:** ni el GWP ni el árbol de Yeh miden la forma lajosa de la piedra, la demanda de agua de las arcillas finas ni la pérdida de asentamiento por temperatura en tránsito; esos fenómenos pertenecen a las pestañas `2. Laboratorio de Áridos` y `4. Producción y Curado`.

### 4. El ciclo dorado de validación obligatoria en HormigónIA

La pestaña `5. Optimización y Carbono (BETA)` nunca trabaja aislada; forma parte de un lazo cerrado con el resto de la aplicación:

```mermaid
flowchart LR
    A["5. Optimización y Carbono (BETA)<br/>Pre-diseño GWP + Pareto/TOPSIS"] -->|"Aplicar mezcla elegida"| B["3. Laboratorio de Hormigón<br/>Ajuste granulométrico y agua libre"]
    B -->|"Receta de obra"| C["4. Producción y Curado<br/>Pastón piloto, Slump y roturas 28 d"]
    C -->|"Importar ensayos válidos"| D["Calibración Real OLS / Ridge<br/>Ajuste de K_obra, b_obra y LOO-CV"]
    D -->|"Curva real de planta"| A
```

> [!TIP]
> Nunca envíes directo a producción masiva una fórmula sugerida por el optimizador Pareto sin ejecutar al menos **un pastón piloto** en `4. Producción y Curado` para verificar asentamiento real (`Cono de Abrams`), contenido de aire (`IRAM 1562`) y resistencia a `7` y `28` días.

---

## 5.1 Huella de Carbono (`GWP A1–A3`), Cementos `IRAM 50000` y Benchmark de `35.755 EPD`

### 1. ¿Qué estamos midiendo y por qué importa en obra?

El **Potencial de Calentamiento Global (`GWP`, *Global Warming Potential*)** cuantifica cuántos kilogramos equivalentes de dióxido de carbono ($\text{kg CO}_2\text{-eq}$) se emiten a la atmósfera para fabricar **un metro cúbico ($1\text{ m}^3$)** de hormigón listo para colocar.

Siguiendo la normativa internacional de Análisis de Ciclo de Vida (`EN 15804` / `ISO 14040`), la etapa *"de la cuna a la puerta"* (**A1–A3**) abarca tres eslabones:
- **A1 (Extracción y fabricación de materias primas):** calcinación de la caliza y combustión en el horno cementero (descarbonatación química $\text{CaCO}_3 \rightarrow \text{CaO} + \text{CO}_2$ + energía térmica), trituración de áridos y síntesis de aditivos.
- **A2 (Transporte de insumos hasta la planta):** traslado ferroviario o en camión de cemento, adiciones y agregados.
- **A3 (Operación en planta dosificadora):** energía eléctrica de silos, cintas, dosificación y mezclado.

En las `35.755` EPD analizadas en la base de referencia de HormigónIA, el reparto mediano de etapas es contundente: **A1 concentra el `88,8 %`** de las emisiones totales, **A2 aporta el `8,6 %`** y **A3 apenas el `2,2 %`**. Dicho en términos de obra: reducir el consumo de clínker (cambiando de `CPN` a `CPC`, `LC3`, `CAH` o incorporando escoria/ceniza volante sin sacrificar resistencia ni durabilidad) logra entre 8 y 10 veces más impacto climático que optimizar el transporte cercano.

### 2. Fundamento matemático, factores `IRAM 50000` y percentiles `EPD`

En [`backend/optimizacion/carbono.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/carbono.py), dado un dosaje por $\text{m}^3$ ($C$, $E$, $FA$, $HS$, $W$, $SP$, $A_g$, $A_f$), la huella declarada se calcula exactamente mediante suma ponderada de masas por factor de emisión:

$$GWP_{A1} = C \cdot f_{\text{cem}} + E \cdot 0{,}08 + FA \cdot 0{,}02 + HS \cdot 0{,}03 + W \cdot 0{,}001 + SP \cdot 1{,}50 + A_g \cdot 0{,}008 + A_f \cdot 0{,}005$$

$$GWP_{\text{total}} = GWP_{A1} + GWP_{A2\text{–}A3}\;\left[\text{kg CO}_2\text{-eq/m}^3\right]$$

Si el usuario ingresa un valor certificado de planta (`gwp_real_planta > 0`), el servidor lo adopta directamente con etiqueta `gwp_origen = "EPD/Planta"` y lo compara contra el mismo benchmark estadístico.

**Factores de emisión por cemento (`IRAM 50000`) y transporte (`A2–A3`) implementados en `epd_carbon_benchmarks_iram.json`:**

| Código | Denominación (`IRAM 50000`) | Clínker Típico (%) | Factor $f_{\text{cem}}$ ($\text{kg CO}_2/\text{kg}$) | Observación Técnica |
| :---: | :--- | :---: | :---: | :--- |
| **`CPN`** | Cemento Portland Normal | `90–95 %` | **`0,83`** | Alias de `CPN50`; referencia base de mayor huella |
| **`CPF`** | Cemento Portland con Filler Calcáreo | `75–85 %` | **`0,70`** | Sustitución parcial por caliza molida sin calcinar |
| **`CPC`** | Cemento Portland Compuesto | `65–75 %` | **`0,62`** | Alias de `CPC30` y `CPC40`; estándar de obra general |
| **`CPE`** | Cemento Portland con Escoria | `65–75 %` | **`0,58`** | Buen balance entre durabilidad química y reducción de $\text{CO}_2$ |
| **`CPP`** | Cemento Portland Puzolánico | `55–75 %` | **`0,56`** | Menor calor de hidratación para piezas masivas |
| **`LC3`** | Cemento de Arcilla Calcinada y Caliza | `45–55 %` | **`0,50`** | Alta reducción de clínker con arcilla metacaolínica + caliza |
| **`CAH`** | Cemento de Alto Horno | `25–65 %` | **`0,42`** | Muy baja huella `A1`; requiere mayor cuidado de curado inicial |
| **`CUSTOM`** | Cemento Personalizado (`EPD` fabricante) | Variable | `factor_custom` $\in (0,\, 2{,}5]$ | Obligatorio cuando se cuenta con ficha ambiental oficial |

*Perfiles de transporte y planta `A2–A3`:* **`cercano`** (`< 50 km`: **`25,0`**), **`medio`** (`50–150 km`: **`35,0`** por defecto) y **`lejano`** (`> 150 km`: **`55,0 kg CO₂-eq/m³`**), o valor manual `gwp_a2_a3_custom >= 0`.

**Tabla oficial de benchmarks estructurales a 28 días (`35.755 EPD` reales):**

| Clase | Rango (`MPa`, semiabierto $[\min,\, \max)$) | $N$ mezclas | `P20` Bajo Carbono | `P50` Mediana | `P80` Alto Carbono | Intensidad media ($\text{kg CO}_2/\text{MPa}$) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`H-17`** | `[13,5 ; 19,0)` | `1.520` | `236,0` | **`285,0`** | `337,0` | `17,58` |
| **`H-21`** | `[19,0 ; 22,5)` | `6.036` | `253,0` | **`307,0`** | `378,0` | `14,75` |
| **`H-25`** | `[22,5 ; 26,0)` | `3.043` | `264,0` | **`321,0`** | `394,0` | `13,26` |
| **`H-30`** | `[26,0 ; 30,5)` | `10.686` | `279,0` | **`345,0`** | `421,0` | `12,51` |
| **`H-35`** | `[30,5 ; 36,5)` | `10.129` | `303,0` | **`375,0`** | `452,0` | `11,25` |
| **`H-40`** | `[36,5 ; 43,0)` | `3.181` | `313,0` | **`391,0`** | `481,0` | `9,57` |
| **`H-45`** | `[43,0 ; 50,0)` | `537` | `316,4` | **`394,0`** | `466,8` | `8,29` |
| **`H-50+`** | `[50,0 ; 85,0+)` | `623` | `303,0` | **`362,0`** | `448,2` | `6,11` |

*(Observá la caída continua de la intensidad específica $\text{kg CO}_2/\text{MPa}$ desde `17,58` en `H-17` hasta `6,11` en `H-50+`, y recordá el límite ajustado en `30,5 MPa` para que un hormigón `H-30` exacto de $30{,}0\text{ MPa}$ quede comparado contra las `10.686` mezclas de su propia clase).*

Además, el catálogo cuantifica el impacto real de las adiciones minerales sobre la banda de `4.000 psi` ($\approx 28\text{ MPa}$): frente a mezclas **`Solo OPC / PLC`** (`P50 = 394,0 kg CO₂/m³`, $N=4.724$), las mezclas **`Con Ceniza Volante`** ($N=5.163$) y **`Con Escoria`** ($N=649$) bajan ambas a `P50 = 319,0` (**`-19,0 %`**), y las mezclas **`Ternario (Escoria + Ceniza)`** ($N=111$) alcanzan `P50 = 235,0` (**`-40,4 %`**).

**Reglas del semáforo e intensidad:**
- `GWP <= P20` → **Bajo carbono (`<= P20`)** *(verde)*.
- `P20 < GWP <= P50` → **Mejor que la mediana (`P20–P50`)** *(azul)*.
- `P50 < GWP <= P80` → **Por encima de la mediana (`P50–P80`)** *(ámbar)*.
- `GWP > P80` → **Alto carbono (`> P80`)** *(rojo)*.
- **Intensidad específica:** $I_{\text{CO}_2} = \text{GWP}_{\text{total}} / f'_{c}\;[\text{kg CO}_2/\text{MPa}]$, y variación porcentual $\Delta_{\text{P50}} = \frac{\text{GWP}_{\text{total}} - \text{P50}}{\text{P50}} \times 100$.

**Cotas duras `HTTP 422` (`CarbonoRequest` en `router.py`):**
`cemento_kg` $\in [50,\, 1.000]$, `escoria_kg`, `ceniza_kg` $\in [0,\, 800]$, `humo_silice_kg` $\in [0,\, 200]$, `agua_kg` $\in [0,\, 500]$, `superplastificante_kg` $\in [0,\, 80]$, `agregado_grueso_kg`, `agregado_fino_kg` $\in [0,\, 2.500]$, `resistencia_mpa` $\in [5,\, 150]$, `factor_custom` $\in (0,\, 2{,}5]$ y `gwp_real_planta` $\in (0,\, 1.500]$.

### 3. Cómo usar la aplicación paso a paso

1. **En tiempo real dentro de `3. Laboratorio de Hormigón`:** cada vez que cambiás el cemento, la dosificación o las adiciones, la interfaz espera un *debounce* de `250 ms` y consulta silenciosamente `POST /api/optimizacion/carbono` para actualizar la tarjeta lateral de **Huella de Carbono (GWP A1–A3)** sin bloquear el dosificador.
2. **Evaluación dedicada en `5. Optimización y Carbono (BETA)`:** ingresá el código de cemento (`IRAM 50000` o `CUSTOM`), las masas en $\text{kg/m}^3$, la resistencia característica de proyecto (MPa) y el perfil de acarreo (`cercano`, `medio`, `lejano` o valor propio), o bien cargá tu valor certificado en **EPD de planta**.
3. Leé el **desglose `A1` vs. `A2–A3`**, la barra de posición relativa frente a `P20 / P50 / P80` (con etiqueta textual legible también en impresoras blanco y negro) y guardá el registro como **`GWP-XXXX`** si querés archivarlo en tu proyecto.

### 4. Caso práctico resuelto (Valores exactos del motor)

**Consigna:** Evaluar la transición de cemento para una misma dosificación estructural **`H-30`** ($f'_c = 30{,}0\text{ MPa}$, acarreo **`medio`** $= 35{,}0\text{ kg CO}_2/\text{m}^3$) compuesta por $380{,}0\text{ kg/m}^3$ de cemento, $160{,}0\text{ kg/m}^3$ de agua, $3{,}8\text{ kg/m}^3$ de superplastificante, $1.020{,}0\text{ kg/m}^3$ de agregado grueso y $760{,}0\text{ kg/m}^3$ de arena.

**Componentes no cementicios comunes a las cuatro variantes:**
- `A1 áridos + agua + aditivos`: $160{,}0 \cdot 0{,}001 + 3{,}8 \cdot 1{,}50 + 1.020{,}0 \cdot 0{,}008 + 760{,}0 \cdot 0{,}005 = 0{,}16 + 5{,}70 + 8{,}16 + 3{,}80 = \mathbf{17{,}8\;\text{kg CO}_2/\text{m}^3}$.
- `A2–A3 transporte y planta (medio)`: $\mathbf{35{,}0\;\text{kg CO}_2/\text{m}^3}$.
- Clase asignada (`30,0 MPa` $\in [26{,}0;\, 30{,}5)$): **`H-30`** ($N = 10.686$, `P20 = 279,0`, `P50 = 345,0`, `P80 = 421,0`).

| Variante Cemento | $A_1$ Cemento ($\text{kg CO}_2/\text{m}^3$) | `GWP Total` ($\text{kg CO}_2\text{-eq/m}^3$) | Intensidad ($\text{kg CO}_2/\text{MPa}$) | $\Delta$ vs. `P50 (345)` | Semáforo `EPD` |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`CPN`** ($f=0{,}83$) | `315,4` | **`368,2`** | `12,27` | **`+6,7 %`** | Por encima de la mediana (`P50–P80`) |
| **`CPC`** ($f=0{,}62$) | `235,6` | **`288,4`** | `9,61` | **`-16,4 %`** | Mejor que la mediana (`P20–P50`) |
| **`LC3`** ($f=0{,}50$) | `190,0` | **`242,8`** | `8,09` | **`-29,6 %`** | **Bajo carbono (`<= P20`)** |
| **`CAH`** ($f=0{,}42$) | `159,6` | **`212,4`** | `7,08` | **`-38,4 %`** | **Bajo carbono (`<= P20`)** |

![Huella de Carbono (GWP A1–A3) frente a Benchmarks Reales de 35.755 EPD](assets/cap05_benchmark_epd_carbono.png)

### 5. Errores típicos de obra y bloqueos del sistema

- **Seleccionar `CUSTOM` sin cargar el factor de fabricante:** si dejás `factor_custom` vacío o $\le 0$, tanto Pydantic como [`evaluar_huella_carbono`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/carbono.py#L80-L83) rechazan la solicitud con error explícito (`HTTP 422`), evitando asumir un factor `0,0` ficticio.
- **Confundir `CPN` con `CPC` en mezclas de pliego verde:** como el cemento representa más del `80–85 %` del `GWP` de toda la fórmula, cargar mal el tipo de cemento en el cálculo desplaza la mezcla desde `Bajo carbono / Mejor que la mediana` hacia `Por encima de la mediana` sin cambiar un solo kilo de piedra ni arena.
- **Subestimar resistencias inferiores a `13,5 MPa`:** si evaluás un hormigón pobre de limpieza ($< 13{,}5\text{ MPa}$), `assign_epd_class` lo compara contra `H-17` y adjunta una advertencia indicando que está por debajo del rango estructural mínimo de las `EPD`.

---

## 5.2 Predictor Dual de Resistencia: Ley Física de Abrams ($B_{\text{ef}}$) vs. `Gradient Boosting` (Dataset UCI de Yeh)

### 1. ¿Qué estamos resolviendo y por qué combinar física con Machine Learning?

Cuando una planta dosificadora reemplaza parte del cemento por escoria o ceniza volante, modifica la temperatura de colocación o alarga el tiempo en motohormigonero, las tablas rígidas de una sola variable ($a/c$) dejan de contar toda la historia:
- Un **modelo físico puramente paramétrico** (Ley de Abrams) respeta siempre las leyes de monotonicidad e ingeniería (si sube el agua o el aire, baja la resistencia; si no hay datos nuevos, nunca oscila), pero por sí solo no captura interacciones finas entre edad, superplastificante y adiciones minerales.
- Un **modelo de Machine Learning (`Gradient Boosting`)** aprende patrones no lineales directamente desde mezclas ensayadas en laboratorio (en este caso, `1.005` hormigones reales del dataset de Yeh), pero es **ciego fuera de su nube de entrenamiento** y no conoce cementos nuevos que no existían en esa matriz histórica.

Por eso el módulo `5. Optimización y Carbono` implementa un **Predictor Dual** (`POST /api/optimizacion/predecir`): calcula **en paralelo** ambos modelos y le explica explícitamente al usuario cuándo coinciden, qué variable manda en la sensibilidad local y cuándo el modelo ML debe leerse **únicamente como referencia**.

### 2. Fundamento matemático y arquitectura interna (`predictor.py`)

#### A) Rama física / calibrada (Ley de Abrams con ligante efectivo $B_{\text{ef}}$)

En [`_calcular_fisico_y_calibrado`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/predictor.py#L118-L170), el motor pondera la actividad cementicia equivalente de las adiciones minerales según factores $k$ de eficiencia:

$$B_{\text{ef}} = C + 0{,}90\,E + 0{,}60\,FA + 2{,}00\,HS\;\left[\text{kg/m}^3\right], \qquad \left(\frac{a}{b}\right)_{\text{ef}} = \frac{W}{B_{\text{ef}}}$$

La relación $(a/b)_{\text{ef}}$ está restringida al dominio físico **$[0{,}15,\, 1{,}50]$** (`HTTP 422` fuera de rango) y el aire incorporado aplica la penalización $C_{\text{aire}} = \max\!\left(0{,}40,\; 1 - 0{,}05\max(0,\, A\% - 1{,}5)\right)$. Si el usuario cargó una calibración activa de planta $(K_{\text{obra}},\, b_{\text{obra}})$, calcula:

$$f'_{cm,\text{base}} = K_{\text{obra}} \cdot e^{-b_{\text{obra}} \cdot (a/b)_{\text{ef}}} \cdot C_{\text{aire}}$$

De lo contrario usa la curva normativa de fábrica (`CIRSOC_201` / `CODE_21_UNE`: para `CPC40`, $K = 96{,}0$, $b = \ln(8{,}5) \approx 2{,}1401$). Luego aplica un ajuste cinético acotado por temperatura de colocación $T_c$ y tiempo de tránsito $t_{\text{tr}}$ (exactamente nulo en las condiciones estándar de referencia $T_c = 20\;^\circ\text{C}$ y $t_{\text{tr}} \le 20\text{ min}$):

$$\Delta T = \operatorname{clip}_{[-8,\,+2]}\!\left(-0{,}12\,(T_c - 20)\right), \qquad \Delta t_{\text{tr}} = \max\!\left(-6,\; -0{,}04\max(0,\, t_{\text{tr}} - 20)\right)$$

$$f'_{cm,28} = \max\!\left(1{,}0,\; f'_{cm,\text{base}} + \Delta T + \Delta t_{\text{tr}}\right), \qquad f'_{c,28} = \max\!\left(0{,}0,\; f'_{cm,28} - 1{,}65\,s\right)$$

Para la proyección evolutiva (`3, 7, 14, 28, 56 y 90 días`), el modelo físico multiplica $f'_{cm,28}$ por los factores de madurez relativa `[0,46; 0,70; 0,88; 1,00; 1,08; 1,13]`, mientras el ensamble ML evalúa directamente cada edad como variable de entrada. Además, el motor ejecuta **seis perturbaciones por diferencias finitas reales** sobre el modelo físico activo para reportar la sensibilidad local ($\Delta\text{MPa}$): `a/ligante (-0,05)`, `Cemento (+30 kg/m³)`, `Escoria (+50 kg/m³)`, `Aire (+1,5 %)`, `Temperatura (+10 °C)` y `Tránsito (+30 min)`.

#### B) Rama experimental `Gradient Boosting` (Yeh / UCI, `1.005` mezclas)

El archivo `modelo_gb_yeh.json` serializa `300` árboles de regresión binarios entrenados con `11` atributos (donde las mayores importancias aprendidas corresponden a **`Edad_dias` `39,24 %`**, **`Relacion_a_ligante` `32,11 %`**, **`Relacion_a_c` `10,23 %`** y **`Ligante_Total` `7,64 %`**). Antes de aceptar su predicción sin reservas, [`evaluar_dominio_yeh`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/predictor.py#L77-L115) audita las 8 variables experimentales contra sus límites observados y calcula `confiabilidad_dominio = clip_[0.05, 1.0](1 - 1.5 * max_penalty)`:

| Variable (`feature_bounds` UCI) | Mínimo entrenado | Máximo entrenado | Media del dataset |
| :--- | :---: | :---: | :---: |
| `Cemento` ($\text{kg/m}^3$) | `102,0` | `540,0` | `278,63` |
| `Escoria` ($\text{kg/m}^3$) | `0,0` | `359,4` | `72,04` |
| `Ceniza_Volante` ($\text{kg/m}^3$) | `0,0` | `200,1` | `55,54` |
| `Agua` ($\text{kg/m}^3$) | `121,75` | `247,0` | `182,07` |
| `Superplastificante` ($\text{kg/m}^3$) | `0,0` | `32,2` | `6,03` |
| `Agregado_Grueso` ($\text{kg/m}^3$) | `801,0` | `1.145,0` | `974,38` |
| `Agregado_Fino` ($\text{kg/m}^3$) | `594,0` | `992,6` | `772,69` |
| `Edad_dias` ($\text{días}$) | `1,0` | `365,0` | `45,86` |

Siempre que `cement_category == "LC3"`, `tipo_cemento == "LC3"` o `humo_silice_kg > 0`, el sistema fuerza **`ml_es_referencial = True`** y pasa `modelo_recomendado` del modo `"dual"` al origen físico/calibrado, mostrando el badge de advertencia pegado al valor numérico del ML.

![Viñeta: Límite de dominio histórico del modelo ML frente a cementos ternarios LC3](assets/vineta_05_lc3_referencial.png)

### 3. Cómo usar la aplicación paso a paso

1. En `5. Optimización y Carbono (BETA)` → bloque **Predictor Dual de Resistencia**, ingresá las masas por $\text{m}^3$ (`cemento`, `escoria`, `ceniza`, `humo de sílice`, `agua`, `superplastificante`, `grueso`, `fino`), el contenido de aire, el desvío típico `s` (default `4,0 MPa`), la edad, temperatura y tiempo de tránsito, junto con el perfil normativo (`CIRSOC_201` o `CODE_21_UNE`) y clases de exposición.
2. Si existe una calibración activa guardada (`CAL-XXXX`), el frontend envía automáticamente `(k_obra, b_obra)` para que la rama física refleje tu planta real.
3. Inspeccioná ambos indicadores en paralelo, verificá el cumplimiento normativo (`cumple_wc`, `cumple_cemento`, `cumple_aire`, `cumple_fck`), leé la curva `3–90 d` y observá qué variable tiene mayor $\Delta\text{MPa}$ en tu mezcla antes de ajustar la dosificación.

### 4. Casos prácticos resueltos (Valores exactos del motor)

#### Caso A — Mezcla binaria en dominio (`320 kg CPC40 + 80 kg Escoria`, exposición `Q2`, `CIRSOC 201`)

- **Entradas:** `cemento_kg = 320,0`, `escoria_kg = 80,0`, `agua_kg = 168,0`, `sp = 3,2`, `grueso = 1.010,0`, `fino = 780,0`, `aire = 1,5 %`, `s = 4,0 MPa`, `edad = 28 d`, `temp = 20 °C`, `tránsito = 20 min`, transporte `medio`.
- **Rama Física (`fisico_abrams`):**
  $$B_{\text{ef}} = 320{,}0 + 0{,}90 \cdot 80{,}0 = \mathbf{392{,}0\;\text{kg/m}^3}, \qquad \left(\frac{a}{b}\right)_{\text{ef}} = \frac{168{,}0}{392{,}0} = \mathbf{0{,}4286}$$
  $$f'_{cm,28} = 96{,}0 \cdot e^{-2{,}1401 \cdot 0{,}4286} \cdot 1{,}00 = \mathbf{46{,}04\;\text{MPa}}, \qquad f'_{c,28} = 46{,}04 - 1{,}65 \cdot 4{,}0 = \mathbf{39{,}44\;\text{MPa}}$$
- **Rama `ML Gradient Boosting (Yeh)`:** `resistencia_28d_mpa = 49,99 MPa`, `en_dominio = True`, `confiabilidad_dominio = 1,0`, `ml_es_referencial = False` → `modelo_recomendado = "dual"`.
- **Cumplimiento normativo (`Q2`):** `a/ligante = 0,42 <= 0,45`, `ligante_total = 400,0 >= 300,0 kg/m³`, `aire = 1,5 >= 1,0 %`, `f'c = 39,44 >= 30,0 MPa` → **`cumple_norma = True`**.
- **Carbono integrado:** `GWP = 256,7 kg CO₂-eq/m³` (`-34,3 %` respecto a `H-40 P50 = 391,0`, semáforo **Bajo carbono (`<= P20`)**).
- **Curva de edades y sensibilidad local (valores exactos del backend):**
  - Edades `[3, 7, 14, 28, 56, 90] d`: Físico **`[21,18; 32,23; 40,52; 46,04; 49,72; 52,03] MPa`** vs. ML Yeh **`[28,33; 38,24; 44,80; 49,99; 57,98; 58,40] MPa`**.
  - Sensibilidad $\Delta\text{MPa}$: `Relación a/ligante (-0,05): +5,20`, `Adición Escoria (+50 kg/m³): +4,56`, `Cemento (+30 kg/m³): +3,10`, `Temperatura (+10 °C): -1,20`, `Tiempo tránsito (+30 min): -1,20`, `Aire incorporado (+1,5 %): -3,45 MPa`.

![Predictor Dual (Ley de Abrams vs. Gradient Boosting UCI) y Sensibilidad Operativa](assets/cap05_predictor_dual_sensibilidad.png)

#### Caso B — Control de honestidad en `LC3` y detección fuera de dominio granular

1. **Al seleccionar cemento `LC3`** (`350 kg LC3`, `154 kg agua`, `3,5 kg SP`, `1.020 kg grueso`, `770 kg fino`, `A2`): la rama física (`k_aplicado = 85,0`) proyecta **`f'cm,28 = 39,78 MPa`** (`f'c = 33,18 MPa`, `GWP = 227,4 kg CO₂/m³`), y aunque todas las masas caen dentro de las cotas numéricas (`en_dominio = True`), el sistema activa **`ml_es_referencial = True`** (`modelo_recomendado = "fisico_abrams"`) y emite la advertencia explícita de que el dataset Yeh no contiene arcilla calcinada.
2. **Al evaluar una mezcla arenosa fuera de dominio** (`350 kg CPC`, `165 kg agua`, `2 kg SP`, **`571,62 kg` grueso**, **`1.188,60 kg` fino** como en el ajuste Bolomey del Capítulo 3): `evaluar_dominio_yeh` reporta **`en_dominio = False`**, lista **`Agregado_Grueso (571.6 < 801.0), Agregado_Fino (1188.6 > 992.6)`** y desploma `confiabilidad_dominio` a **`0,05`**, advirtiendo al instante que la cifra ML (`30,37 MPa`) es una extrapolación arriesgada.

### 5. Errores típicos de obra y bloqueos del sistema

- **Tomar la salida del modelo ML como verdad absoluta al usar `LC3` o microsílice:** la app pega la insignia de advertencia junto a la tarjeta ML y pasa el indicador principal al modelo físico/calibrado para evitar sobrestimar resistencias tempranas o tardías sin ensayos.
- **Ingresar relaciones agua/ligante imposibles ($\lt 0{,}15$ o $\gt 1{,}50$) o masas exageradas:** `predecir_resistencia_dual` bloquea con `HTTP 422` cualquier combinación fuera de `[0,15; 1,50]` o si la resistencia proyectada excede `180 MPa`.
- **Omitir el efecto del aire atrapado:** cada `+1,5 %` de aire no previsto recorta `3,45 MPa` en la mezcla del Caso A; verificar la sensibilidad te alerta antes de dosificar sin densímetro.

---

## 5.3 Optimización Multiobjetivo Determinística: Frente de Pareto y Decisión `TOPSIS`

### 1. ¿Qué resuelve este módulo y por qué no existe una única "mezcla perfecta"?

En planta elaboradora todo director técnico enfrenta una tensión permanente entre tres metas en conflicto:
1. **Minimizar el costo directo de materiales ($\text{ARS/m}^3$)**.
2. **Minimizar la huella de carbono (`GWP A1–A3` en $\text{kg CO}_2\text{-eq/m}^3$)**.
3. **Maximizar (o asegurar con margen) la resistencia a compresión $f'_{cm,28}$** sin violar ningún límite normativo de durabilidad (`CIRSOC 201` o `CODE_21_UNE`).

Si intentás bajar al mínimo posible el costo usando cemento puro a máxima relación $a/c$ permitida, suele subir la huella frente a una mezcla binaria o ternaria; si forzás el menor $\text{CO}_2$ con dosis muy bajas de ligante y gran volumen de agregado + superplastificante, sube el costo por aditivo químico. La herramienta matemática rigurosa para mostrar **todas las soluciones sin desperdicio** se llama **Frente de Pareto**, y el método para escoger una ganadora según tus prioridades se llama **TOPSIS**.

![Viñeta: Compromiso multiobjetivo en el Frente de Pareto entre resistencia, costo y carbono](assets/vineta_05_pareto_equilibrio.png)

### 2. Fundamento matemático: Dominancia de Pareto, barrido normativo y `TOPSIS`

#### A) Barrido determinístico sobre grilla física (`pareto.py`)

En [`optimizar_pareto`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/pareto.py#L102-L403), dada la resistencia característica objetivo `target_fck_mpa`, el perfil normativo y las clases de exposición:

1. **Piso normativo real (sin pisos artificiales):** calcula `fck_efectiva = max(target_fck, minFckMpa_norma)` y `fcm_requerida = fck_efectiva + 1,65 * std_dev_s`. En `CODE_21_UNE`, si el usuario pide `max_adicion_pct > 20 %`, el servidor acota automáticamente las adiciones al **`20 %`** normativo y avisa.
2. **Grilla de trabajo:**
   - Relaciones $a/b$ desde `0,34` hasta `maxWc` normativo con paso `0,02`.
   - Ligante total desde `max(220, minCement)` hasta `min(500, maxCement)` con paso `20 kg/m³`.
   - Hasta **10 estrategias determinísticas de ligante (`_BINDER_STRATEGIES`):** `Solo Cemento`, `Escoria 15/25/35 %`, `Ceniza 10/20/30 %` y tres ternarias (`15+10 %`, `20+15 %`, `25+15 %`), filtradas por `permitir_escoria`, `permitir_ceniza` y `add_cap_pct`.
3. **Filtros de realizabilidad física:** exige `agua_kg` $\in [130,\, 215]\;\text{kg/m}^3$ (calculando superplastificante automático `sp_kg = max(0, (165 - agua_kg)*0,14 + 0,8)` cuando `agua_kg < 165`, respetando el tope `5 %` del cemento en `CODE_21_UNE`), volumen de agregados en $[450,\, 820]\;\text{L/m}^3$ (balance `42 %` fino `2,63` / `58 %` grueso `2,68` sobre `1.000 L` en `CIRSOC_201` o `1.025 L` en `CODE_21_UNE`), $f'_{cm,28} \ge f'_{cm,\text{req}}$ y cotas opcionales `max_cost` / `max_gwp`.

#### B) Definición exacta de No-Dominancia de Pareto

Una mezcla $b$ **domina estrictamente** a otra mezcla $a$ (`_is_dominated(a, b)`) si $b$ es igual o mejor en los tres objetivos y estrictamente mejor en al menos uno:

$$\text{Costo}(b) \le \text{Costo}(a) \;\land\; \text{GWP}(b) \le \text{GWP}(a) \;\land\; f'_{cm}(b) \ge f'_{cm}(a)$$
$$\text{con al menos una desigualdad estricta en } \{\text{Costo},\; \text{GWP},\; f'_{cm}\}$$

El **Frente de Pareto** reúne exactamente aquellas mezclas factibles que **ninguna otra mezcla domina**.

#### C) Ranking multicriterio `TOPSIS` (*Technique for Order of Preference by Similarity to Ideal Solution*)

Sobre las $M$ mezclas del Frente de Pareto, [`_apply_topsis`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/pareto.py#L55-L99) normaliza cada columna $j \in \{\text{Costo}, \text{GWP}, f'_{cm}\}$ por su norma euclídea y pondera por los pesos normalizados $(w_{\text{costo}},\, w_{\text{co2}},\, w_{\text{res}})$:

$$v_{ij} = \frac{x_{ij}}{\sqrt{\sum_{k=1}^{M} x_{kj}^2}} \cdot w_j$$

Define la solución ideal positiva $A^+ = (\min v_{\text{costo}},\, \min v_{\text{co2}},\, \max v_{\text{res}})$ y anti-ideal $A^- = (\max v_{\text{costo}},\, \max v_{\text{co2}},\, \min v_{\text{res}})$, mide la distancia euclídea de cada candidata a ambas ($D_i^+$, $D_i^-$) y calcula el índice de cercanía relativa al ideal:

$$C_i^* = \frac{D_i^-}{D_i^+ + D_i^-} \in [0,\, 1]$$

Cuanto más alto $C_i^*$, mejor equilibra la mezcla el perfil elegido: **`equilibrado`** `(0,35 / 0,35 / 0,30)`, **`bajo_carbono`** `(0,20 / 0,60 / 0,20)`, **`economico`** `(0,60 / 0,20 / 0,20)` o **`custom`** (validado por Pydantic para que la suma de pesos sea $> 10^{-6}$).

### 3. Cómo usar la aplicación paso a paso

1. En `5. Optimización y Carbono (BETA)` → bloque **Optimizador Multiobjetivo (Pareto + TOPSIS)**, definí la resistencia característica objetivo (`target_fck_mpa`), norma, clases de exposición, cemento base, aire, desvío `s` y habilitación de escoria/ceniza con su porcentaje máximo.
2. Ajustá los **costos unitarios** de tu planta (en ARS o tu moneda local por kg: por defecto cemento `210`, escoria `95`, ceniza `75`, agua `1,5`, superplastificante `2.800`, grueso `24`, fino `22`) y elegí el perfil `TOPSIS` (`Equilibrado`, `Bajo Carbono`, `Económico` o `Personalizado`).
3. Ejecutá el optimizador, revisá el gráfico de dispersión **Costo vs. $\text{CO}_2$** y el ranking de las mejores `10` mezclas no dominadas.
4. Seleccioná una fila del ranking y pulsá **"Aplicar mezcla elegida en 3. Lab. Hormigón"**: la app copia cemento, agua, adiciones y relación $a/c$ hacia la Pestaña 3 y dispara **una única consulta** al backend para refrescar el `GWP` vivo de la mezcla importada (sincronización unidireccional sin mutar datos de áridos guardados).

### 4. Caso práctico resuelto (Valores exactos del motor)

**Consigna:** Optimizar un hormigón estructural **`H-30`** bajo **`CIRSOC 201`** en ambiente químico **`Q2`** (`maxWc = 0,45`, `minCement = 300 kg/m³`), cemento base `CPC40`, `aire = 1,5 %`, `s = 4,0 MPa`, admitiendo escoria y ceniza volante hasta `35 %` del ligante y acarreo `medio`, con costos unitarios estándar.

**Resultados exactos devueltos por `optimizar_pareto`:**
- **Resistencia media requerida:** $f'_{cm,\text{req}} = 30{,}0 + 1{,}65 \cdot 4{,}0 = \mathbf{36{,}60\;\text{MPa}}$.
- **Espacio de búsqueda:** **`531`** combinaciones evaluadas, **`531`** factibles y **`71`** soluciones óptimas en el **Frente No Dominado de Pareto**.
- **Comparación de la ganadora `TOP 1` (`topsis_ranking[0]`) según el perfil `TOPSIS` elegido:**

| Perfil `TOPSIS` (`w_costo / w_co2 / w_res`) | Estrategia Ganadora | Cemento / Escoria / Agua ($\text{kg/m}^3$) | `SP` ($\text{kg}$) | $(a/b)_{\text{ef}}$ | $f'_{cm,28}$ ($\text{MPa}$) | Costo ($\text{ARS/m}^3$) | `GWP` ($\text{kg CO}_2/\text{m}^3$) | Score $C_i^*$ |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`Equilibrado`** `(0,35 / 0,35 / 0,30)` | `Escoria 35%` | `208,0 / 112,0 / 134,4` | `5,08` | `0,435` | **`45,39`** | **`114.363,4`** | **`194,0`** | **`0,7301`** |
| **`Bajo Carbono`** `(0,20 / 0,60 / 0,20)` | `Escoria 35%` | `195,0 / 105,0 / 132,0` | `5,42` | `0,456` | **`43,42`** | **`112.452,0`** | **`186,0`** | **`0,8581`** |
| **`Económico`** `(0,60 / 0,20 / 0,20)` | `Escoria 35%` | `247,0 / 133,0 / 167,2` | `0,00` | `0,456` | **`43,42`** | **`107.403,2`** | **`211,4`** | **`0,7714`** |

Observá la lógica física transparente detrás del gráfico: para bajar la huella a `186,0 kg CO₂/m³` (**Bajo Carbono**), el algoritmo recorta el ligante al mínimo normativo (`300 kg/m³`) y agrega `5,42 kg` de superplastificante para sostener `132 L` de agua; en cambio, **Económico** sube a `380 kg/m³` de ligante (`167,2 L` de agua) para **eliminar por completo el costo del superplastificante** (`0,00 kg`), ahorrando `ARS 5.048,8/m³` a costa de emitir `+25,4 kg CO₂/m³`. Todas cumplen $f'_{c} \ge 36{,}8\text{ MPa}$ y todas quedan muy por debajo del umbral `H-30 P20 (279,0 kg CO₂/m³)`.

![Frente Multiobjetivo de Pareto y Selección TOPSIS (H-30, Exposición Q2, CIRSOC 201)](assets/cap05_frente_pareto_topsis.png)

### 5. Errores típicos de obra y bloqueos del sistema

- **Poner todos los pesos `TOPSIS` en cero (`0 / 0 / 0`):** el validador `ParetoRequest` en `router.py` rechaza la petición con **`HTTP 422`** exigiendo que la suma de pesos supere `1e-6`.
- **Fijar techos irreales de `max_cost` o `max_gwp` combinados con alta exposición (`Q3`/`M2`):** el servidor devuelve `factible: false` con una advertencia clara indicando que ninguna mezcla cumple simultáneamente los límites normativos y los techos ingresados, sugiriendo ampliar límites o habilitar adiciones.
- **Llevar la mezcla Pareto directo al mixer sin corregir humedad de acopios:** recordá que la receta Pareto asume áridos en condición **SSS**. Al enviarla a `3. Laboratorio de Hormigón`, verificá tus lotes reales de `2. Laboratorio de Áridos` para descontar la humedad superficial.

---

## 5.4 Calibración Estadística Real de Planta (`OLS / Ridge` + Validación Cruzada `LOO-CV`)

### 1. ¿Qué resuelve y por qué reemplaza las constantes teóricas de fábrica?

Las constantes genéricas de fábrica ($K = 96$, $b = 2{,}1401$ para `CPC40`) describen el comportamiento promedio de cementos ensayados con arenas silíceas normalizadas. En una planta real, la resistencia efectiva a igual $a/c$ cambia según la trituración de la piedra local, la limpieza de los finos, el cemento de la región y la energía de amasado del mixer.

En la Pestaña `5`, el módulo de **Calibración Real de Planta** (`POST /api/optimizacion/calibrar`) toma tus propias roturas históricas a 28 días (ingresadas manualmente o importadas desde `4. Producción y Curado`), corrige el efecto del aire incorporado y ajusta mediante **Mínimos Cuadrados Ordinarios (`OLS`)** o **Regresión Ridge (`L2`)** la curva exponencial propia de tu hormigonera $(K_{\text{obra}},\, b_{\text{obra}})$ junto con su desvío típico residual real **$S_{\text{planta}}$** y su error fuera de muestra **`LOO-CV`**.

### 2. Fundamento matemático, regularización `Ridge` y guardas anti-sobreajuste

En [`calibracion.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/calibracion.py), cada muestra $i$ aporta su relación $(a/c)_i$, su resistencia media observada $f'_{cm,i}$ a 28 días y su contenido de aire $A_i\,(\%)$. Primero se descuenta la penalización por aire $C_{\text{aire},i} = \max(0{,}40,\, 1 - 0{,}05\max(0,\, A_i - 1{,}5))$ y se linealiza la Ley de Abrams tomando logaritmo natural:

$$y_i = \ln\!\left(\frac{f'_{cm,i}}{C_{\text{aire},i}}\right) = \ln(K_{\text{obra}}) - b_{\text{obra}} \cdot \left(\frac{a}{c}\right)_i$$

Con $x_i = (a/c)_i$, promedios muestrales $(\bar{x},\, \bar{y})$ y parámetro de regularización `ridge_lambda` ($\lambda \ge 0$), el estimador centrado de [`_fit_abrams_ols_ridge`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/optimizacion/calibracion.py#L11-L37) calcula:

$$\hat{b}_{\text{obra}} = -\frac{\sum_{i=1}^{n}(x_i - \bar{x})(y_i - \bar{y})}{\sum_{i=1}^{n}(x_i - \bar{x})^2 + \lambda}, \qquad \ln(\hat{K}_{\text{obra}}) = \bar{y} + \hat{b}_{\text{obra}}\,\bar{x}, \qquad \hat{K}_{\text{obra}} = e^{\ln(\hat{K}_{\text{obra}})}$$

A partir de los residuos en escala real de presión ($e_i = f'_{cm,i} - \hat{K}_{\text{obra}}\,e^{-\hat{b}_{\text{obra}} x_i} C_{\text{aire},i}$), el motor reporta:
- **Desvío residual de planta:** $S_{\text{planta}} = \sqrt{\frac{\sum e_i^2}{\max(1,\, n - 2)}}\;\left[\text{MPa}\right]$ (usado luego para trazar la banda característica $\hat{f}'_c = \hat{f}'_{cm} - 1{,}65\,S_{\text{planta}}$).
- **`RMSE` y `MAE` de ajuste** (en $\text{MPa}$) y coeficiente de determinación **$R^2$** en el espacio real $\text{MPa}$.
- **Validación Cruzada Dejando Uno Afuera (`LOO-CV`):** repite el ajuste $n$ veces excluyendo cada vez la observación $i$, predice $f'_{cm,i}$ sobre la muestra omitida y computa `loo_cv.rmse_mpa` y `loo_cv.mae_mpa`, midiendo la capacidad real de predicción sobre hormigones futuros que la recta aún no vio.

**Guardas duras anti-sobreajuste (`calibrado = False`):**
El servidor **se niega a calibrar** y emite un aviso explicativo si ocurre cualquiera de estas condiciones:
1. Menos de **`5` roturas válidas** ($n < 5$).
2. Menos de **`2` relaciones $a/c$ distintas** o una amplitud $\Delta(a/c) < 0{,}01$ (ajustar una pendiente con un único valor $a/c$ es matemáticamente indefinido).
3. Pendiente invertida o no física ($\hat{b}_{\text{obra}} \le 0$: mayor agua dando igual o mayor resistencia) o desborde exponencial ($\ln \hat{K}_{\text{obra}} > 15$).
4. Si $5 \le n < 8$, calibra como preliminar pero advierte acumular entre `8` y `15` ensayos para estabilizar $S_{\text{planta}}$.

### 3. Cómo usar la aplicación paso a paso

1. En `5. Optimización y Carbono (BETA)` → bloque **Calibración Estadística de Planta**, ingresá tus campañas históricas de rotura a 28 días (`etiqueta`, `wc`, `fcm_28d`, `aire_pct`) **o pulsá el botón de importación directa desde `4. Producción y Curado`** para traer automáticamente lotes válidos de `control_probetas`.
2. Mantené `ridge_lambda = 0,0` (`OLS` clásico) cuando tengas al menos `8` ensayos bien distribuidos en $a/c$, o aplicá una regularización suave (`0,001–0,01`) si tus muestras tienen mucho ruido en un rango estrecho de $a/c$.
3. Analizá la recta calibrada, los residuos individuales por remito y el error `LOO-CV`. Si la calibración te convence, guardala (`CAL-XXXX`) y quedarán activados `(k_obra, b_obra)` para el **Predictor Dual** y el **Optimizador Pareto** (pudiendo desactivar la calibración activa cuando quieras volver a la curva normativa estándar).

### 4. Caso práctico resuelto (Valores exactos del motor)

**Consigna:** Calibrar una planta de hormigón elaborado (`AMBA Sur`, cemento `CPC40`) a partir de `8` campañas reales `PR-01` a `PR-08` cubriendo $a/c \in [0{,}38;\, 0{,}60]$ con dispersión realista de planta:

| Muestra | `wc` ($a/c$) | `aire_pct` (%) | $f'_{cm,\text{obs}}$ (MPa) | $f'_{cm,\text{ajust}}$ `OLS` (MPa) | Residuo `OLS` (MPa) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| `PR-01` | `0,38` | `1,5` | `50,8` | `49,67` | **`+1,13`** |
| `PR-02` | `0,40` | `1,6` | `45,2` | `46,91` | **`-1,71`** |
| `PR-03` | `0,42` | `1,5` | `46,0` | `44,75` | **`+1,25`** |
| `PR-04` | `0,45` | `1,5` | `39,6` | `41,38` | **`-1,78`** |
| `PR-05` | `0,48` | `1,4` | `39,9` | `38,27` | **`+1,63`** |
| `PR-06` | `0,52` | `1,8` | `32,8` | `33,96` | **`-1,16`** |
| `PR-07` | `0,55` | `1,5` | `33,1` | `31,88` | **`+1,22`** |
| `PR-08` | `0,60` | `1,5` | `27,6` | `27,98` | **`-0,38`** |

**Comparación exacta entre `OLS` ($\lambda = 0{,}0$) y `Ridge` ($\lambda = 0{,}02$):**
- **Ajuste `OLS` ($\lambda = 0{,}0$):** **`K_obra = 133,865`**, **`b_obra = 2,6089`**, **`S_planta = 1,559 MPa`**, `RMSE = 1,350 MPa`, `MAE = 1,283 MPa`, **$R^2 = 0{,}9661$**, y validación fuera de muestra **`LOO-CV RMSE = 1,724 MPa`** (`MAE = 1,667 MPa` sobre los `8` pliegues).
- **Sensibilidad de penalización `Ridge` ($\lambda = 0{,}02$):** como $\sum (x_i - \bar{x})^2 \approx 0{,}041$ es pequeño en la escala adimensional $a/c$, sumar $\lambda = 0{,}02$ reduce artificialmente la pendiente a `b_obra = 1,7619` (`K_obra = 89,522`), degradando `RMSE` a `2,717 MPa`, $R^2$ a `0,8627` y `LOO-CV RMSE` a `3,723 MPa`. Esto demuestra en vivo por qué en `OLS` de una sola variable adimensional las regularizaciones fuertes deben reservarse únicamente para nubes colineales muy ruidosas.

![Calibración Estadística de Planta (OLS vs. Ridge) y Validación Cruzada LOO-CV](assets/cap05_calibracion_ols_planta.png)

### 5. Errores típicos de obra y bloqueos del sistema

- **Intentar calibrar `K` y `b` con 3 o 4 probetas de la misma mezcla (`a/c = 0,45`):** las guardas anti-sobreajuste devuelven `calibrado = False` al exigir $n \ge 5$ y al menos `2` relaciones $a/c$ distintas con $\Delta(a/c) \ge 0{,}01$.
- **Mezclar probetas de cementos distintos (`CPN50` con `CPC30`) o edades distintas (`7 d` con `28 d`) en una sola tabla:** la regresión atribuye erróneamente a $a/c$ diferencias debidas a edad o tipo de cemento; separá siempre las campañas por tipo de cemento y región.
- **Atribuir a la constante $K$ un problema de áridos sucios o mal curado:** como indica la teoría de calibración, solo se recalibra la curva cuando los ensayos provienen de pastones con áridos caracterizados y curado normativo controlado (`IRAM 1534`).

---

## 5.5 Trazabilidad en la Nube (`GWP / PAR / CAL`), Respaldo `.json` y Reporte Imprimible B&N

### 1. ¿Para qué sirve la persistencia híbrida y el informe trazable?

Un estudio de descarbonización, un ranking Pareto o una calibración de planta pierden valor si quedan encerrados en la sesión del navegador o si requieren conexión obligatoria para imprimir un PDF. En [`optimizacionHistoryStore.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/optimizacion/optimizacionHistoryStore.js) y [`optimizacionReport.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/optimizacion/optimizacionReport.js), el módulo unifica el almacenamiento entre modo local y nube manteniendo el mismo esquema de proyectos colaborativos del resto de HormigónIA.

### 2. Estructura técnica de persistencia y seguridad

- **Mapeo en Supabase (`projects` + `lab_records`):** todos los registros de la Pestaña 5 se persisten bajo `disciplina = 'hormigon'` diferenciados por `tipo_ensayo` y prefijo legible en código:
  - `'evaluacion_carbono_epd'` → código **`GWP-0001`**, `GWP-0002`…
  - `'optimizacion_pareto'` → código **`PAR-0001`**, `PAR-0002`…
  - `'calibracion_planta'` → código **`CAL-0001`**, `CAL-0002`…
- **Sincronización de `activeCalibration`:** además de guardar el historial, la última calibración válida (`calibrado === true`) puede activarse o limpiarse sobre `hormigonmix_optimizacion_store_v1.activeCalibration` para alimentar automáticamente al Predictor y a Pareto.
- **Fallback sin sesión o sin red:** los registros permanecen en `localStorage["hormigonmix_optimizacion_store_v1"]` y, cuando el usuario inicia sesión en Supabase, aparece la barra `#optimizacionCloudSyncBar` para subir los ensayos locales pendientes sin duplicarlos.
- **Respaldo `.json` blindado (`schemaVersion === 1`):** admite archivos `.json` de hasta **`5 MB`** (`5 * 1024 * 1024` bytes), descarta recursivamente claves peligrosas (`__proto__`, `constructor`, `prototype`), valida cada registro con `tipo_ensayo` permitido y fusiona sin sobrescribir códigos ni IDs existentes.
- **Construcción DOM segura (`cero innerHTML`):** tanto la tienda de historial como el generador de reportes operan exclusivamente con `createElement`, `textContent` y listeners explícitos (`addEventListener`).

### 3. Cómo generar e imprimir el reporte B&N paso a paso

1. Guardá en historial las evaluaciones de carbono (`GWP`), corridas Pareto (`PAR`) o calibración de planta (`CAL`) que quieras documentar (no requiere estar logueado para imprimir).
2. Pulsá **Imprimir / Exportar Reporte de Optimización y Carbono** (ingresando título opcional de obra o informe en el prompt).
3. El constructor [`optimizacionReport.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/optimizacion/optimizacionReport.js) renderiza los gráficos offscreen de **Chart.js** con `animation: false`, espera a que decodifiquen las imágenes (`img.decode()`), inyecta la vista monocroma con `break-inside: avoid`, activa el modo de impresión y restablece el estado en `afterprint`.

### 4. Trazabilidad obligatoria incluida en el reporte impreso

Todo informe impreso en Pestaña 5 (y el bloque integrado en la Memoria de `3. Laboratorio de Hormigón`) garantiza cuatro elementos legibles incluso en impresoras láser blanco y negro:
1. **Referencia del benchmark ambiental:** explicitación de las `35.755 EPD` estructurales a 28 días, código `IRAM 50000` aplicado con su factor $\text{kg CO}_2/\text{kg}$, y etiquetas textuales completas del semáforo y barra `P20 / P50 / P80` (por ejemplo: `Bajo carbono (<= P20) · -34,3 % vs. P50`) para no depender jamás únicamente del color.
2. **Bloque `[LEYENDA DE TRAZABILIDAD ML]`:** declara si la evaluación usó `LC3` o cayó fuera del rango `feature_bounds` de las `1.005` mezclas UCI (`ml_es_referencial`), explicando en papel cuándo manda el modelo físico/calibrado.
3. **Tabla de calibración `OLS/Ridge` + `LOO-CV`** (si hay calibración activa) y ranking top de Pareto con estrategia y puntaje `TOPSIS`.
4. **Pie de validación técnica obligatoria (`#globalValidationDisclaimer`):** recuerda formalmente que todos los valores son orientativos y requieren validación experimental mediante pastones piloto, ensayos físicos y firma de un profesional responsable antes de su aplicación en obra.

### 5. Errores típicos y protecciones de seguridad

- **Importar un respaldo `.json` de otra pestaña (Suelos o Áridos) en Optimización:** el validador `parseImportedOptimizacionJson` filtra estrictamente los `tipo_ensayo` válidos (`evaluacion_carbono_epd`, `optimizacion_pareto`, `calibracion_planta`) y rechaza archivos ajenos o sin `schemaVersion === 1`.
- **Imprimir un informe sin esperar el render de gráficos:** gracias a la cola `await waitForImagesReady(printArea)` antes de `window.print()`, los gráficos de dispersión Pareto y curva de calibración aparecen nítidos en la primera vista previa sin hojas en blanco.
