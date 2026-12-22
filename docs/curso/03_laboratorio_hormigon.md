# Capítulo 3 — Laboratorio de Hormigón: Diseño de Mezclas, Volúmenes Absolutos y Huella de Carbono

**Pestaña en la aplicación:** `3. Laboratorio de Hormigón`  
**Normativa de referencia:** `CIRSOC 200-24 / CIRSOC 201-2025 (Resolución 11/2026)` (Argentina) · `Código Estructural 2021` (`CódE-21 / UNE-EN 206`) · `ACI 211.1 / 318` (`US`) · `IRAM 1536 / 1546 / 1554 / 1666 / 1857 / 1871 / 1890-1 / 1890-2 / 50000` · `ASTM C1610` · `Modelo de Empaquetamiento Compresible (De Larrard LPDM / CPM)`

> [!NOTE]
> Todo lo ensayado en `1. Suelos y Geotecnia` (agresividad química del terreno) y en `2. Laboratorio de Áridos` (densidades, coeficiente de aporte $C_a$, humedad equivalente, absorción $Ab$ y tamaño máximo real $D_{\max}$) converge en `3. Laboratorio de Hormigón`. El navegador **no ejecuta ninguna fórmula de dosificación ni de carbono**: el cliente envía la configuración y los lotes seleccionados hacia `POST /api/hormigon/dosificar` y `POST /api/optimizacion/carbono` (`FastAPI` + `Pydantic` estricto con `extra="forbid"` y `allow_inf_nan=False`), garantizando trazabilidad matemática, aislamiento normativo y cero salidas `NaN` o `Infinity`.

---

## Mapa Operativo de `3. Laboratorio de Hormigón`

| Sección | Bloque en la Interfaz | Motor en Servidor | Qué Resuelve | Salida Principal / Trazabilidad |
| :-: | :--- | :--- | :--- | :--- |
| **3.1** | **Perfil Normativo y Exposición + Banner Geotécnico** | `POST /api/hormigon/dosificar` · `cirsoc200_24.js` | Perfiles aislados `CIRSOC 200-24 / 201-25` (`AR`), `CODE_21_UNE` (`ES`) y `ACI 318` (`US`); clases `H-15` a `H-110`, Tabla 2.5 (`CL1`, `CL2`, `Q4`), techo térmico `465 kg/m³` y puente geotécnico (`Q2`) | Topes de $a/c_{\max}$, cementicio mín./máx., pulverulentos Tabla 4.4 y aire mínimo |
| **3.2** | **Cemento, Resistencia de Diseño ($f'_{cr}$), Abrams y Aire** | `calcular_resistencia_abrams` · `calcularResistenciaDisenoFcr` | Criterio $f'_{cr}$ (art. 4.2.2.2 y Tabla 4.5, piso $s_n = 3{,}0\text{ MPa}$), Ley de Abrams por constante $K$ de cemento y penalización por aire | $a/c$ gobernante y resistencia estimada ($f'_{cm}$, $f'_c$) |
| **3.3** | **Elemento a Hormigonar y Auditoría de $D_{\max}$** | `ELEMENT_SETTINGS` + validación cruzada | Perfil de clase mínima (`H8`–`H35`), aditivos sugeridos y lectura automática de $D_{\max}$ desde los áridos activos | Bloqueo preventivo contra atoramiento entre armaduras |
| **3.4** | **Esqueleto Granular (2, 3 o 4 Áridos)** | `dosificar_hormigon` (`mezcla.py`) | Proporcionamiento por **Bolomey**, **Fuller**, **De la Peña**, **ACI 211.1**, **De Larrard (CPM)** y **Manual**; serie dinámica `ASTM` / `UNE` | Fracciones óptimas, $MF_{\text{comb}}$, `MPT`, `MFP` y compacidad $\gamma$ |
| **3.5** | **Demanda de Agua, Aditivos y Cierre Volumétrico** | `dosificar_hormigon` (`mezcla.py`) | Interpolación en `ABACO1_GRID`, reducción por plastificante y cierre en $1.000\text{ L/m}^3$ o $1.025\text{ dm}^3/\text{m}^3$ | Receta seca, $\rho_{\text{teór}}$ normalizada a $1\text{ m}^3$ y unidad explícita `L`/`m3` |
| **3.6** | **Corrección Higrométrica de Obra y Balanza** | `dosificar_hormigon` (`mezcla.py`) | Conversión de masas secas a cargas húmedas de balanza (`kg_m3` o `%`) y descuento de agua libre superficial | Agua neta a cargar en hormigonera ($W_{\text{neta}}$) |
| **3.7** | **Huella de Carbono Viva, Nube y Memoria Imprimible** | `POST /api/optimizacion/carbono` · `lab_records` | GWP A1–A3 (`IRAM 50000` / `UNE-EN 197-1` / `ASTM C150`) frente a `35.755 EPD`, guardado *in-place* / respaldo `.json` y Memoria de Cálculo de 6 secciones | Semáforo `P20/P50/P80`, enlace `?mixId=` y PDF sin exigir login |
| **3.8** | **Clima, Durabilidad Avanzada y HAC** *(solo `AR`)* | `cirsoc200_24_clima_hac.js` | Balance térmico Ecs. 5-1/5-2 (con/sin hielo), evaporación Ec. 5-4, cloruros Tabla 2.6, succión `IRAM 1871`, penetración `IRAM 1554`, consistencia y verificador `HAC` art. 9.2 | Temperatura fresca, riesgo de fisuración plástica y conformidad `HAC` |

---

## 3.1 Perfiles Normativos Aislados (`CIRSOC 200-24 / 201-25` vs. `Código Estructural 2021` vs. `ACI 318`) y Puente desde Geotecnia

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Dosificar un hormigón mirando únicamente la resistencia a los 28 días ("quiero un H-30") es uno de los errores más costosos de la construcción. Dos elementos con idéntica resistencia mecánica pueden envejecer de forma opuesta según dónde trabajen: una viga interior seca dura décadas con un cemento moderado y relación $a/c = 0{,}60$, mientras que una zapata en contacto con suelo sulfatado o un muelle expuesto a sales marinas se fisura en pocos años si no restringe su permeabilidad capilar ($a/c \le 0{,}45$), su contenido mínimo de ligante y el tipo de cemento.

En `3. Laboratorio de Hormigón`, la normativa se alinea automáticamente con el perfil activo en la barra superior (ocultando dinámicamente los bloques exclusivos de otros países):

- **`AR` — `CIRSOC 200-24 / CIRSOC 201-2025` (Resolución 11/2026 — tamices `IRAM / ASTM`):** adopta las clases resistentes `H-15` (hormigón simple) y `H-20` a `H-110` (Tabla 2.8), las **14 clases de exposición** de **Tabla 2.5** (`A1–A3`, `CL1–CL2`, `M1–M3`, `C1–C2`, `Q1–Q4`) diferenciadas por tipo estructural (`Simple / Armado / Pretensado`), cementos `IRAM 50000` + `LC3` y el módulo exclusivo de **Clima, Durabilidad Avanzada y HAC**.
- **`ES` — `Código Estructural 2021` (`CódE-21 / UNE-EN` — tamices `UNE / ISO`):** permite marcar **varias clases de exposición simultáneas** (`XC4 + XD3 + XF2`), aplica la envolvente más estricta y vigila límites adicionales (`500 kg/m³`, tope de aditivos/adiciones y merma de $2{,}5\%$ en fresco).
- **`US` — `ACI 211.1 / ACI 318` (tamices `ASTM`):** expresa las clases en `psi` y mapea los requisitos de durabilidad equivalente sobre familias de cemento `ASTM C150/C595` (`Type I/II`, `Type IL`, `Type IS`, etc.).

Además, si previamente cargaste un ensayo geotécnico en `1. Suelos y Geotecnia` que detectó **terreno salino o sulfatado agresivo**, al ingresar a Hormigón aparece un banner de alerta conectado en vivo con la pestaña geotécnica para trasladar los requisitos de durabilidad en un solo clic.

### 2. El motor matemático y normativo (Nivel Ingeniería)

El backend ([`backend/hormigon/normativa.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/hormigon/normativa.py)) impone **aislamiento estricto de perfiles** mediante `validar_clases_exposicion(norma, clases)` (rechazo `HTTP 422` si se mezclan criterios), mientras [`src/lib/cirsoc200_24.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/lib/cirsoc200_24.js) codifica todas las especificaciones vigentes del **`CIRSOC 200-24 / 201-25`**.

#### Perfil `AR` — Clases de Hormigón (`Tabla 2.8`), Exposición (`Tabla 2.5`) y Límites de Cementicio/Pulverulento

**Clases de hormigón normalizadas (Tabla 2.8):**  
- **Hormigón simple únicamente:** `H-15` ($f'_c = 15\text{ MPa}$).  
- **Hormigón armado y pretensado:** `H-20`, `H-25`, `H-30`, `H-35`, `H-40`, `H-45`, `H-50` y hormigones de alta resistencia `H-60`, `H-70`, `H-80`, `H-90`, `H-100` y `H-110`.

**Requisitos de durabilidad por clase de exposición (`CIRSOC 200-24 Tabla 2.5`, diferenciando Simple / Armado / Pretensado):**

| Clase | Mecanismo / Ambiente | Simple (`a/c` &#124; $f'_c$ &#124; $C_{\min}$) | Armado (`a/c` &#124; $f'_c$ &#124; $C_{\min}$) | Pretensado (`a/c` &#124; $f'_c$ &#124; $C_{\min}$) | Aire mín. (%) |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **`A1`** | Ambiente interior seco / sin agresividad | 0,60 &#124; 15 &#124; 220 | 0,60 &#124; 20 &#124; 280 | 0,60 &#124; 25 &#124; 280 | 1,0 |
| **`A2`** | Humedad media o exteriores protegidos | 0,60 &#124; 15 &#124; 220 | 0,60 &#124; 20 &#124; 280 | 0,60 &#124; 25 &#124; 280 | 1,0 |
| **`A3`** | Exposición severa / ciclos humedad-secado | 0,50 &#124; 20 &#124; 220 | 0,50 &#124; 25 &#124; 280 | 0,50 &#124; 30 &#124; 280 | 1,0 |
| **`CL1`** | Cloruros no marinos · exposición moderada | 0,50 &#124; 25 &#124; 250 | 0,50 &#124; 30 &#124; 280 | 0,50 &#124; 35 &#124; 280 | 1,0 |
| **`CL2`** | Cloruros severos o emanaciones de gas $\text{Cl}_2$ | 0,40 &#124; 35 &#124; 280 | 0,40 &#124; 40 &#124; 280 | 0,40 &#124; 45 &#124; 280 | 1,0 |
| **`M1`** | Marino aéreo / brisa marina | 0,50 &#124; 25 &#124; 250 | 0,50 &#124; 30 &#124; 280 | 0,50 &#124; 35 &#124; 280 | 1,0 |
| **`M2`** | Marino sumergido permanente | 0,45 &#124; 30 &#124; 280 | 0,45 &#124; 35 &#124; 280 | 0,45 &#124; 40 &#124; 280 | 1,0 |
| **`M3`** | Marino en carrera de mareas o salpicaduras | 0,40 &#124; 35 &#124; 280 | 0,40 &#124; 40 &#124; 280 | 0,40 &#124; 45 &#124; 280 | 1,0 |
| **`C1`** | Congelación y deshielo moderado | 0,45 &#124; 30 &#124; 280 | 0,45 &#124; 30 &#124; 280 | 0,45 &#124; 30 &#124; 280 | **5,0** |
| **`C2`** | Congelación severa con sales descongelantes | 0,40 &#124; 35 &#124; 280 | 0,40 &#124; 35 &#124; 280 | 0,40 &#124; 35 &#124; 280 | **6,0** |
| **`Q1`** | Ataque químico débil / sulfatos moderados | 0,50 &#124; 30 &#124; 280 | 0,50 &#124; 30 &#124; 280 | 0,50 &#124; 35 &#124; 280 | 1,0 |
| **`Q2`** | Ataque químico moderado / sulfatos fuertes | 0,45 &#124; 35 &#124; 280 | 0,45 &#124; 35 &#124; 280 | 0,45 &#124; 40 &#124; 280 | 1,0 |
| **`Q3`** | Ataque químico muy fuerte *(art. 2.2.9.3)* | 0,40 &#124; 40 &#124; **380** | 0,40 &#124; 40 &#124; **380** | 0,40 &#124; 45 &#124; **380** | 1,0 |
| **`Q4`** | **Ácido biogénico** en cloacas a pelo libre *(art. 2.2.10.2)* | 0,40 &#124; 40 &#124; **380** | 0,40 &#124; 40 &#124; **380** | 0,40 &#124; 45 &#124; **380** | 1,0 |

**Límites de material cementicio y pulverulento (`< 300 µm`):**
- **Mínimo general (hormigón armado/pretensado):** **`280 kg/m³`** (y **`380 kg/m³`** obligatorio en exposiciones **`Q3`** y **`Q4`**).
- **Techo térmico por fisuración (`art. 2.1.5`):** superar **`465 kg/m³`** de material cementicio total ($\text{cemento} + \text{adiciones}$) dispara una alerta por calor de hidratación y retracción térmica.
- **Tope de material pulverulento pasa tamiz `300 µm` (`Tabla 4.4`):** varía inversamente con el tamaño máximo nominal del agregado grueso:

| `TMN` agregado grueso (`mm`) | `13,2` | `19,0` | `26,5` | `37,5` | `53,0` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Pulverulento máx. `< 300 µm` (`kg/m³`)** | `480` | `440` | `410` | `380` | `350` |

#### Perfil `CODE_21_UNE` (`CODE_21_EXPOSURE_TABLE` y `CODE_21_LIMITS`)

Cuando el operador marca un conjunto $\mathcal{E} = \{e_1, \dots, e_m\}$ de clases del Código Estructural 2021, el algoritmo calcula la **envolvente gobernante**:

$$(a/c)_{\max} = \min_{e \in \mathcal{E}} (a/c)_{\max,e}, \qquad C_{\min} = \max_{e \in \mathcal{E}} C_{\min,e}, \qquad f_{ck,\min} = \max_{e \in \mathcal{E}} f_{ck,\min,e}, \qquad \text{Aire}_{\min} = \max_{e \in \mathcal{E}} \text{Aire}_{\min,e}$$

| Familia | Clases Disponibles | Rango $(a/c)_{\max}$ | Rango $f_{ck,\min}$ (MPa) | Rango $C_{\min}$ ($\text{kg/m}^3$) | Aire mín. (%) |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **`X0`** | Sin riesgo de corrosión ni ataque | `0,65` | `25` | `250` | `—` |
| **`XC1`–`XC4`** | Corrosión por carbonatación | `0,60` – `0,55` | `25` – `30` | `275` – `300` | `—` |
| **`XD1`–`XD3`** | Cloruros de origen no marino | `0,55` – `0,50` | `30` | `300` – `325` | `—` |
| **`XS1`–`XS3`** | Ambiente marino (aéreo, sumergido, mareas) | `0,50` – `0,45` | `30` – `35` | `300` – `350` | `—` |
| **`XF1`–`XF4`** | Hielo/deshielo (`XF2` y `XF4` con sales) | `0,55` – `0,50` | `30` | `300` – `325` | **`4,5`** (`XF2`, `XF4`) |
| **`XA1`–`XA3`** | Ataque químico (débil, medio, fuerte) | `0,50` – `0,45` | `30` – `35` | `325` – `350` | `—` |
| **`XM1`–`XM3`** | Erosión / abrasión (moderada, intensa, extrema) | `0,55` – `0,45` | `30` – `35` | `300` – `350` | `—` |

Además, `CODE_21_LIMITS` vigila cuatro topes normativos y genera alertas si se superan:
- **Cemento máximo recomendado:** `500 kg/m³`.
- **Aditivos químicos totales:** `<= 5,0 %` sobre masa de cemento.
- **Adiciones minerales totales:** `<= 20,0 %` (`humo de sílice <= 10,0 %`).
- **Compensación por merma de aire/compactación en fresco:** `volumenFrescoBaseDm3 = 1025,0 dm³/m³` por defecto en `CODE_21_UNE` (controlable desde `#chkCompensarMermaFresco`).

#### Puente automático desde `1. Suelos y Geotecnia`

El módulo [`aggressiveSoilBanner.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/suelos/aggressiveSoilBanner.js) escucha el evento `suelo:agresividad-cambio` y lee `localStorage["hormigonia_contexto_suelo"]`. Al pulsar **`🛡️ Aplicar criterios de durabilidad`**, aplica sobre la interfaz de Hormigón: exposición **`Q2`**, tope **`a/c <= 0,45`** y resistencia mínima **`H-30` (`30 MPa`)** *(envolvente histórica de referencia `CIRSOC 201-2005`)*, recordando seleccionar cemento `ARS` o `MRS`. Tené en cuenta que bajo el **CIRSOC 200-24 Tabla 2.5** vigente la clase `Q2` eleva la resistencia mínima a **`H-35` (`35 MPa`)** y `C_min = 280 kg/m³`.

### 3. Paso a paso en la app

1. Elegí el perfil normativo desde la barra superior (**`AR` · `CIRSOC 200-24 / 201-25`**, **`ES` · `Código Estructural 2021 / CódE-21`** o **`US` · `ACI 318 / ASTM`**), que sincroniza automáticamente el selector **`#selectNormaPerfil`** en `3. Laboratorio de Hormigón`.
2. Bajo **`AR`**, elegí la clase única `A1–Q4` (incl. `CL1`, `CL2`, `M3`, `Q4`) en `#selectExposureClass`; bajo **`ES` (`CódE-21`)**, tildá una o varias casillas combinables (`X0–XM3`) y decidí si activás **Compensar merma de aire/compactación (`1025 dm³/m³`)**; bajo **`US` (`ACI 318 / ASTM`)**, trabajá en diseño volumétrico `ACI 211.1 / 318` (unidades SI + equivalencia `psi`).
3. Si el banner geotécnico alerta sobre un suelo salino o agresivo detectado en la Pestaña 1, hacé clic en **`🛡️ Aplicar criterios de durabilidad`** antes de seguir con los áridos.

### 4. Caso práctico resuelto (Verificado en el backend)

Comparamos las exigencias devueltas por `evaluar_exigencias_normativas` frente a un diseño inicialmente poco exigente:

1. **Caso 3.1A — `CIRSOC_201` (`CIRSOC 200-24 / 201-25`, Tabla 2.5) con puente geotécnico (`clases_exposicion=["Q2"]`, `target_fck=30.0`):**
   - `maxWc = 0.45`, `minCementKgM3 = 280.0`, `minFckMpa = 35.0`, `minAirPct = 1.0`.
   - Si el operador intentó cargar `a/c = 0,55`, el motor recorta automáticamente `effectiveWC` a **`0.45`** y emite la advertencia normativa de ajuste por exposición `Q2`.
   - *Nota de consistencia `H-30 / Q2`:* aunque el banner geotécnico preajusta la interfaz a `H-30` (etiqueta histórica de la traza transversal `H-30 / Q2` de este libro bajo `CIRSOC 201-2005`), la **Tabla 2.5 vigente de CIRSOC 200-24** exige `f'_c >= 35 MPa` (`H-35`) y `280 kg/m³`. En la práctica, la receta resuelta con `a/c = 0,45` y `CPC40` (`Bolomey`) entrega $f'_{cm} = 43{,}98\text{ MPa}$ ($f'_c$ estimado $= 37{,}38\text{ MPa} \ge 35\text{ MPa}$) y $C \ge 406\text{ kg/m}^3 \ge 280\text{ kg/m}^3$, satisfaciendo ambos requisitos.
2. **Caso 3.1B — `CODE_21_UNE` multi-exposición (`clases_exposicion=["XC4", "XD3", "XF2"]`, `target_fck=35.0`):**
   - Entre `XC4` (`0,55 / 300`), `XD3` (`0,50 / 325`) y `XF2` (`0,55 / 300 / aire 4,5%`), la envolvente combinada impone:
     **`maxWc = 0.50`**, **`minCementKgM3 = 325.0`**, **`maxCementKgM3 = 500.0`**, **`minFckMpa = 30.0`**, **`minAirPct = 4.5 %`**.
   - Si el usuario deja el aire en `1,5 %`, el motor emite la alerta explícita: *"Contenido de aire (1.5%) inferior al mínimo normativo (4.5%) para XC4, XD3, XF2"*.

### 5. Errores frecuentes y buenas prácticas

- **Subir $f'_c$ sin revisar $(a/c)_{\max}$ por durabilidad:** aunque un cemento de alta resistencia inicial (`CPN50`) alcance `30 MPa` con `a/c = 0,60`, en un ambiente `Q2` o `M1` ese hormigón sigue siendo poroso frente a sulfatos o cloruros; el tope $(a/c)_{\max} = 0{,}45$ **manda siempre por durabilidad**.
- **Mezclar tamices `ASTM` con el perfil `CODE_21_UNE`:** al cambiar al perfil europeo conviene utilizar lotes ensayados bajo la serie `UNE/ISO` en `2. Laboratorio de Áridos` para que el Módulo de Finura y las curvas ideales utilicen aberturas coherentes.

---

## 3.2 Resistencia Estadística ($f'_{cm}$), Ley de Abrams y Penalización por Aire Incorporado

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

La **resistencia especificada ($f'_c$ o $f_{ck}$)** que figura en los planos estructurales es un cuantil bajo (usualmente el 5 % o 10 % inferior): casi todas las probetas deben superarla. Como las materias primas, la humedad y la balanza de planta oscilan todos los días, no podés diseñar la mezcla exactamente para `30 MPa` promedio; tenés que apuntar a una **resistencia media requerida ($f'_{cm}$)** más alta para absorber la dispersión estadística de obra.

Para transformar esa resistencia media objetivo en una relación agua/cemento ($a/c$), el motor aplica la **Ley de Abrams** parametrizada por el coeficiente $K$ de cada categoría resistente de cemento (`CPC30`, `CPC40`, `CPN50`, `LC3`), descontando además la pérdida de resistencia que produce el **aire incorporado** (necesario en climas de hielo-deshielo, pero mecánicamente equivalente a micro-poros sin capacidad portante).

### 2. El motor matemático y normativo (Nivel Ingeniería)

En [`backend/hormigon/normativa.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/hormigon/normativa.py), la función `calcular_resistencia_abrams(cement_category, wc, air_pct, std_dev_s=4.0)` implementa exactamente:

1. **Constantes de cemento de fábrica (`CEMENT_K_CIRSOC`):**
   - `CPC30`: $K = 75{,}0$
   - `CPC40`: $K = 96{,}0$
   - `CPN50`: $K = 120{,}0$
   - `LC3` (cemento ternario de arcilla calcinada y caliza): $K = 85{,}0$

2. **Margen estadístico de dosificación en el motor de dosificación ($S = 4{,}0\text{ MPa}$ por defecto) y criterio normativo `CIRSOC 200-24` ($f'_{cr}$, art. 4.2.2.2 y Tabla 4.5):**
   - En el balance estándar de Abrams del dosificador: $f'_{cm} = f'_c + 1{,}65 \cdot S = f'_c + 6{,}60\text{ MPa}$.
   - Para la determinación formal de la **resistencia media de diseño $f'_{cr}$ (`calcularResistenciaDisenoFcr`)** según **`CIRSOC 200-24`**:
     - **Cuando se conoce el desvío estándar muestral $s_n$ (art. 4.2.2.3):** rige siempre el piso mínimo **$s_n \ge 3{,}0\text{ MPa}$** y la mayor de dos ecuaciones según modo y clase:
       - **Modo 1 ($f'_c \le 35\text{ MPa}$):** $f'_{cr} = \max\!\bigl(f'_c + 1{,}34\,s_n,\; f'_c + 2{,}33\,s_n - 3{,}5\bigr)$.
       - **Modo 1 ($f'_c > 35\text{ MPa}$):** $f'_{cr} = \max\!\bigl(f'_c + 1{,}34\,s_n,\; 0{,}90\,f'_c + 2{,}33\,s_n\bigr)$.
       - **Modo 2:** $f'_{cr} = \max\!\bigl(f'_c + 5{,}0 + 1{,}34\,s_n,\; f'_c + 2{,}33\,s_n\bigr)$.
     - **Cuando no se dispone de registros suficientes para calcular $s_n$ (Tabla 4.5):** $f'_{cr} = f'_c + 7{,}0\text{ MPa}$ si $f'_c \le 20\text{ MPa}$; $f'_{cr} = f'_c + 8{,}5\text{ MPa}$ si $20 < f'_c \le 35\text{ MPa}$; y $f'_{cr} = f'_c + 10{,}0\text{ MPa}$ si $f'_c > 35\text{ MPa}$.

3. **Factor de penalización por aire ocluido/incorporado (`airCorrection`):**
   $$C_{\text{aire}} = \max\!\bigl(0{,}40,\; 1{,}0 - 0{,}05 \cdot \max(0,\; \text{Aire}\% - 1{,}5)\bigr)$$
   Hasta el `1,5 %` de aire natural atrapado no hay penalización ($C_{\text{aire}} = 1{,}00$). Por cada `1 %` adicional de aire incorporado se pierde aproximadamente un **`5 %`** de resistencia (con piso duro `0,40` ante contenidos extremos).

4. **Ley exponencial de Abrams invertida y resistencia característica estimada:**
   $$f'_{cm} = \frac{K}{8{,}5^{(a/c)}} \cdot 1{,}20 \cdot C_{\text{aire}}, \qquad f'_c = \max\!\bigl(0,\; f'_{cm} - 1{,}65 \cdot S\bigr)$$

**Cotas duras `HTTP 422` (`HormigonDosificarRequest`):**
- `targetWC` $\in [0{,}20,\, 1{,}20]$ *(evita desbordes exponenciales y relaciones absurdas)*.
- `airPct` $\in [0{,}0,\, 25{,}0]\;\%$.
- `targetStrengthMpa` $\in (0{,}0,\, 120{,}0]\;\text{MPa}$.

> [!TIP]
> **¿Por qué no hay un deslizador libre para "corregir $K$" dentro de la Pestaña 3?** Cambiar la constante $K$ del cemento a partir de un único ensayo aislado suele enmascarar errores de curado, humedad de áridos o dispersión de prensa. En HormigónIA, el Laboratorio de Hormigón usa los valores calibrados de fábrica (`75 / 96 / 120 / 85`), mientras que la **calibración estadística de planta por regresión OLS** (exigiendo un mínimo real de roturas y múltiples relaciones $a/c$) vive de forma separada en `5. Optimización y Carbono`.

![Curvas de la Ley de Abrams por cemento y penalización por aire incorporado](assets/cap03_ley_abrams_cementos_aire.png)

### 3. Paso a paso en la app

1. Seleccioná la categoría resistente de cemento en `#selectCementCategory` (`CPC30`, `CPC40`, `CPN50` o `LC3`) y la clase o resistencia especificada ($f'_c$) en MPa.
2. Verificá en el bloque de parámetros de diseño si la relación $a/c$ la fija automáticamente la tabla de Abrams/durabilidad o si ingresás un ajuste fino en `#inputCustomWC` dentro de `[0,20, 1,20]`.
3. Indicá el porcentaje de aire esperado en `#inputAirPct` (por ejemplo, `1,5 %` en hormigón convencional o `4,5`–`6,0 %` si hay ciclos de congelación).

### 4. Caso práctico resuelto (Verificado en el backend)

Evaluando `calcular_resistencia_abrams` a una relación fija de diseño **$a/c = 0{,}45$** (tope `Q2`) y desviación estándar $S = 4{,}0\text{ MPa}$:

| Escenario Evaluado | Cemento ($K$) | Aire (%) | Factor $C_{\text{aire}}$ | $f'_{cm}$ Teórica (MPa) | $f'_c$ Estimada (MPa) | ¿Alcanza H-30 (`>= 30 MPa`)? |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Base `CPC30`, aire natural | `CPC30` (`75`) | `1,5 %` | `1,000` | `34,36` | `27,76` | **No** (falta $2{,}24\text{ MPa}$) |
| **Caso Base `CPC40`, aire natural** | **`CPC40` (`96`)** | **`1,5 %`** | **`1,000`** | **`43,98`** | **`37,38`** | **Sí** (margen $+7{,}38\text{ MPa}$) |
| Alternativa ecológica `LC3` | `LC3` (`85`) | `1,5 %` | `1,000` | `38,94` | `32,34` | **Sí** (cumple `H-30`) |
| Alta resistencia `CPN50` | `CPN50` (`120`) | `1,5 %` | `1,000` | `54,97` | `48,37` | **Sí** (sobra para `H-45`) |
| `CPC40` con aire `XF2/XF4` | `CPC40` (`96`) | `4,5 %` | `0,850` | `37,38` | `30,78` | **Sí** (justo en el límite) |
| `CPC40` con aire `C1` | `CPC40` (`96`) | `5,0 %` | `0,825` | `36,28` | `29,68` | **No** (`-0,32 MPa`) |
| `CPC40` con aire `C2` | `CPC40` (`96`) | `6,0 %` | `0,775` | `34,08` | `27,48` | **No** (exige bajar $a/c$ o pasar a `CPN50`) |

### 5. Errores frecuentes y buenas prácticas

- **Incorporar aire sin compensar la relación $a/c$:** como muestra el Panel B del gráfico, llevar `CPC40` a `6,0 %` de aire manteniendo $a/c = 0{,}45$ hace caer $f'_c$ de `37,38 MPa` a `27,48 MPa`. Siempre que un ambiente `C1`, `C2`, `XF2` o `XF4` exija aire incorporado, reducí $a/c$ (apoyándote en un superplastificante) o subí la categoría de cemento.
- **Usar $a/c < 0{,}30$ sin verificar trabajabilidad real:** debajo de $a/c = 0{,}30$ la pasta no hidrata todo el grano de cemento de manera uniforme si no hay dispersión química de alto rango; la ley matemática sigue subiendo, pero en obra el pastón puede quedar seco e incompactable.

---

## 3.3 Elementos Estructurales Predefinidos y Auditoría Automática de $D_{\max}$

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una mezcla perfectamente resistente en probeta puede fracasar en el encofrado si las piedras más grandes quedan atascadas sobre la parrilla de acero superior, actuando como un filtro que deja pasar solo lechada y forma **nidos de abeja** (oquedades estructurales) en la parte inferior de columnas, tabiques o pilotes.

Para evitar ese riesgo humano, HormigónIA adopta dos reglas clave:
1. El campo **Tamaño Máximo Nominal $D_{\max}$ (`#inputMaxSieveSize`) es de solo lectura (`Auto`)**: no se inventa manualmente, sino que la app lo calcula al vuelo desde el tamizado real de los lotes de áridos activos cargados desde `2. Laboratorio de Áridos`.
2. Al seleccionar un **Elemento a Hormigonar** (`ELEMENT_SETTINGS` en [`public/app_v2.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/public/app_v2.js)), la app aplica automáticamente su resistencia mínima recomendada, sugiere los aditivos típicos de colocación (por ejemplo, superplastificante + humo de sílice en columnas de alta resistencia) y **audita en vivo si el $D_{\max}$ real de tus áridos excede el límite geométrico de la pieza**.

### 2. El motor matemático y normativo (Nivel Ingeniería)

En obra, el tamaño máximo nominal $D_{\max}$ debe cumplir simultáneamente tres restricciones geométricas reglamentarias (`CIRSOC 201` / `CódE-21`):
- $D_{\max} \le \frac{1}{5}$ de la menor dimensión entre caras internas del encofrado.
- $D_{\max} \le \frac{1}{3}$ del espesor de la losa.
- $D_{\max} \le \frac{3}{4}$ (o $\le 0{,}8$ según norma) de la separación horizontal libre entre barras de armadura o entre barras y encofrado.

#### Catálogo completo `ELEMENT_SETTINGS` en `public/app_v2.js`

| Perfil Seleccionable (`#selectConcreteElement`) | Clase Mínima (`minClass`) | Límite Geométrico $D_{\max}$ (`maxSieve`) | Aditivos Precargados (`additives`) |
| :--- | :---: | :---: | :--- |
| **`fund_pilotes`** (Fundaciones / Pilotes) | `H25` | `19,0 mm` | `protex_bombeo` (`0,50 %`) |
| **`fund_directas`** (Bases / Zapatas directas) | `H25` | `37,5 mm` | `protex_hidro` (`2,00 %`) |
| **`estructuras_elev`** (Vigas y losas convencionales) | `H21` | `25,0 mm` | `sikacrete_plus` (`0,65 %`) |
| **`tabiques`** (Muros y tabiques delgados) | `H25` | `19,0 mm` | `protex_2011` (`0,60 %`) |
| **`columnas_alta`** (Columnas densamente armadas) | `H30` | `19,0 mm` | `protex_2011` (`0,70 %`) + `sikafume_silice` (`8,00 %`) |
| **`pavimentos`** (Calzadas y pavimentos viales) | `H30` | `37,5 mm` | `protex_3` (`0,10 %`) + `protex_19_s` (`0,50 %`) |
| **`pisos_ind`** (Pisos industriales llaneados) | `H25` | `25,0 mm` | `protex_bombeo` (`0,50 %`) |
| **`proyectado`** (Hormigón proyectado / shotcrete) | `H25` | **`9,5 mm`** | `protex_rapid_30sc` (`1,50 %`) |
| **`clima_frio`** (Hormigonado invernal) | `H25` | `25,0 mm` | `protex_frio_10` (`2,00 %`) |
| **`clima_calido`** (Hormigonado estival) | `H25` | `25,0 mm` | `protex_retard` (`0,35 %`) |
| **`puentes`** (Puentes y obras de arte) | **`H35`** | `25,0 mm` | `sikafume_silice` (`8,00 %`) + `protex_2011` (`0,75 %`) |
| **`relleno`** (Rellenos / hormigón pobre) | `H8` | `37,5 mm` | *(sin aditivos por defecto)* |
| **`personalizado`** (Diseño libre sin restricción) | `H8` | `37,5 mm` | *(conserva o limpia sin imponer tope de elemento)* |

**Regla de auditoría automática:** cuando el $D_{\max}$ real calculado a partir de la curva granulométrica de tus áridos activos cumple:
$$D_{\max,\text{real}} > \text{maxSieve}_{\text{elemento}} + 0{,}1\text{ mm}$$
la interfaz mantiene visible el valor real en `#inputMaxSieveSize` y dispara una alerta de incompatibilidad física advirtiéndote sobre **atoramiento entre armaduras y nidos de abeja**, sin maquillar nunca el diámetro real hacia abajo.

![Viñeta: Bloqueo de árido grueso excesivo entre armaduras vs. tamaño máximo adecuado](assets/vineta_03_dmax_armaduras.png)

### 3. Paso a paso en la app

1. Antes de elegir el elemento, vinculá tus lotes de arena y piedra en la sección de áridos usando **`Abrir / Seleccionar Lotes Guardados`**. Observá cómo `#inputMaxSieveSize` se rellena automáticamente (`Auto`).
2. Elegí el tipo de pieza en **Elemento a Hormigonar**. La app ajusta la clase mínima (si estaba por debajo) y sugiere los aditivos base del catálogo.
3. Si necesitás libertad total (por ejemplo, una probeta de investigación o un diseño fuera de catálogo), seleccioná **`Personalizado`** para desactivar las restricciones automáticas del elemento.

### 4. Caso práctico resuelto (Verificado sobre las reglas de la app)

Supongamos que cargás desde `2. Laboratorio de Áridos` un juego de 3 fracciones cuya grava gruesa `12–20 mm` tiene `92 %` pasante en `19,0 mm` y `100 %` en `37,5 mm`, resultando un **$D_{\max} = 19{,}0\text{ mm}$**:
- Al elegir **`columnas_alta`** (`maxSieve = 19,0 mm`, clase mín. `H30`): $19{,}0 \le 19{,}0 + 0{,}1\text{ mm}$ $\implies$ **Compatible** (`0` alertas de $D_{\max}$).
- Si luego activás **4 áridos** sumando un canto rodado `grava2` con `D_max = 37,5 mm` manteniendo `columnas_alta`: el sistema detecta `37,5 > 19,1 mm` y enciende inmediatamente la alerta de incompatibilidad geométrica. Si cambiás a **`fund_directas`** o **`pavimentos`** (`maxSieve = 37,5 mm`), la alerta desaparece porque la geometría de la pieza admite ese tamaño.

### 5. Errores frecuentes y buenas prácticas

- **Forzar un hormigón proyectado (`shotcrete`) con grava de `19 mm`:** las boquillas y cañerías de proyección sufren rebote severo y obstrucción por encima de `9,5 mm`; por eso `proyectado` fija el umbral más estricto (`9,5 mm`).
- **Confundir clase mínima del elemento con clase por durabilidad:** si una zapata (`fund_directas`, mín. `H25`) está apoyada sobre un suelo con sulfatos `Q2` o `XA2`, siempre manda el **mayor requisito** (`H30` por exposición).

---

## 3.4 Diseño del Esqueleto Granular: Los 6 Métodos del Motor (2, 3 y 4 Áridos)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una vez definida la pasta (agua, cemento y aire), tenés que decidir **en qué proporción mezclar tus 2, 3 o 4 lotes de áridos** (`arena`, `gravilla`, `grava`, `grava2`) para lograr dos objetivos opuestos:
- Si falta arena (mezcla pedregosa), el hormigón queda áspero, segrega durante el vibrado y deja huecos.
- Si sobra arena (mezcla sobrearenada), la enorme superficie específica de los granos finos dispara la demanda de agua y exige más cemento para sostener la misma relación $a/c$.

`3. Laboratorio de Hormigón` implementa **6 métodos de cálculo en el backend** ([`backend/hormigon/mezcla.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/hormigon/mezcla.py)): tres basados en **curvas granulométricas ideales continuas** (`Bolomey`, `Fuller`, `De la Peña`), uno normativo clásico de **volumen aparente de grueso** (`ACI 211.1`), un modelo físico avanzado de **empaquetamiento de partículas** (`De Larrard LPDM / CPM`) y el modo **`Manual`** para reproducir fórmulas preexistentes de planta.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### Selección dinámica de la serie de Módulos de Finura (`FM_SIEVES`)

El motor determina automáticamente la serie (`resolve_sieve_family`) según `sieveStandard` o las aberturas enviadas, corrigiendo el viejo defecto que devolvía $MF = 0$ en series europeas:
- **`ASTM / IRAM / ACI`:** $[75{,}0,\; 37{,}5,\; 19{,}0,\; 9{,}5,\; 4{,}75,\; 2{,}36,\; 1{,}18,\; 0{,}60,\; 0{,}30,\; 0{,}15]\text{ mm}$.
- **`UNE / ISO`:** $[63{,}0,\; 31{,}5,\; 16{,}0,\; 8{,}0,\; 4{,}0,\; 2{,}0,\; 1{,}0,\; 0{,}50,\; 0{,}25,\; 0{,}125]\text{ mm}$.

En cualquiera de las dos series: $MF = \frac{1}{100}\sum_{k \in \text{FM\_SIEVES}} (100 - P_k)$.

#### A. Métodos por Curva Ideal (`bolomey`, `fuller`, `delapena`)

Todos calculan primero la curva pasante teórica $P_{\text{ideal}}(d)$ para cada tamiz $d \le D$ (`get_ideal_curve`):
- **Bolomey:** $P(d) = A + (100 - A)\sqrt{\frac{d}{D}}$, donde `bolomeyA` $\in [0,\, 50]$ (típicamente `10–12` para vibrado con árido rodado o triturado según consistencia, incorporando el aporte de finos/cemento en la curva).
- **Fuller:** $P(d) = 100\sqrt{\frac{d}{D}}$.
- **De la Peña:** $P(d) = A + (100 - A)\left(\frac{d}{D}\right)^{0{,}40}$ (curva más rica en finos, útil en bombeo o mezclas plásticas).

Luego igualan el $MF$ combinado al $MF$ de la curva ideal:
- **2 áridos:** $x_{\text{arena}} = \text{clip}_{[0,1]}\!\left(\frac{MF_{\text{ideal}}(D) - MF_{\text{g}}}{MF_{\text{a}} - MF_{\text{g}}}\right)$.
- **3 áridos (en cascada mediante tamiz de corte `splitSieveSize`):** primero separa la grava gruesa `G` contra la curva ideal en $D$ y $d_{\text{corte}}$, y luego reparte el resto entre arena `a` y gravilla `g` igualando $MF_{\text{ideal}}(d_{\text{corte}})$.
- **4 áridos:** combina primero las 3 fracciones gruesas según sus pesos relativos iniciales y optimiza $x_{\text{arena}}$ para igualar $MF_{\text{ideal}}(D)$.

#### B. Método `ACI 211.1` (`aci`)

Interpola bilinealmente el volumen aparente de agregado grueso seco compactado $v_{\text{grueso}} = f(D_{\max},\; MF_{\text{arena}})$ dentro de `get_aci_coarse_aggregate_volume` ($D \in [9{,}5..37{,}5]\text{ mm}$, $MF_{\text{arena}} \in [2{,}4..3{,}0]$) y obtiene su volumen absoluto real $V_{s,\text{grueso}} = v_{\text{grueso}} \cdot C_{a,\text{grueso\_eff}}$ (usando `coefGravilla` cuando `numAggregates == 2` o el promedio ponderado en 3–4 áridos). Luego ejecuta **4 iteraciones de punto fijo** acoplando $MF_{\text{comb}} \to \text{demanda de agua} \to \text{cemento} \to V_{s,\text{agg}} \to x_{\text{arena}} = \frac{V_{s,\text{agg}} - V_{s,\text{grueso}}}{V_{s,\text{agg}}}$.

#### C. Modelo de Empaquetamiento Compresible de De Larrard (`larrard` — LPDM / CPM)

A diferencia de las parábolas empíricas, el modelo de François de Larrard modela la física geométrica real de granos de distintos tamaños conviviendo en el mismo volumen:

1. **Diámetro representativo por clase granulométrica:** $d_i = \sqrt{d_{\text{sup},i} \cdot d_{\text{inf},i}}$ con compacidad intrínseca de referencia $\alpha = 0{,}58$.
2. **Efecto de aflojamiento (*loosening effect*):** los granos finos se meten entre los gruesos pero los separan si son demasiado grandes respecto al hueco:
   $$a(z) = 0{,}7(1 - z) + 0{,}3(1 - z)^{12}, \qquad z = \frac{d_i}{d_j} \in [0, 1]$$
3. **Efecto pared (*wall effect*):** los granos gruesos interrumpen el empaquetamiento compacto de los finos contra su superficie:
   $$b(z) = (1 - z)^{1{,}3}, \qquad z = \frac{d_j}{d_i} \in [0, 1]$$
4. **Compacidad virtual cuando la clase $i$ es dominante:**
   $$c_i = \frac{\alpha}{1 - \sum_{j < i} y_j\, a\!\left(\frac{d_i}{d_j}\right) - (1 - \alpha)\sum_{j > i} y_j\, b\!\left(\frac{d_j}{d_i}\right)}, \qquad \gamma = \min_i c_i$$

El algoritmo combina `gravilla`, `grava` y (si hay 4 áridos) **`grava2`**, barre la proporción de arena `x` de `0 %` a `100 %` en pasos de `2 %`, y elige la proporción de arena que **maximiza la compacidad virtual $\gamma$** (mínimo volumen de huecos intergranulares).

#### D. Indicadores Microestructurales (`MPT` y `MFP`) calculados en todos los métodos

Para cualquier mezcla diseñada (incluso en `Bolomey`, `ACI` o `Manual`), el backend calcula dos métricas físicas de De Larrard:
- **Espesor Máximo de Pasta (`MPT`, mm):** distancia promedio entre los granos más gruesos de árido; si `MPT` es demasiado pequeño hay riesgo de fisuración autógena o trabazón, y si es excesivo indica sobreconsumo de pasta:
  $$\text{MPT} = D_{\max}\left[\left(\frac{\gamma}{g}\right)^{1/3} - 1\right], \qquad g = \frac{V_{s,\text{agg}}}{V_{\text{m}^3}}$$
- **Porosidad Final de la Matriz (`MFP`, %):** fracción de poros capilares y aire respecto al volumen de pasta ($1 - g$):
  $$\text{MFP} = \frac{0{,}23 \cdot v_w + v_a}{1 - g} \times 100\;[\%]$$

#### E. Modo `manual` (`HTTP 422`)

Usa directamente las fracciones indicadas por el usuario; rechaza con `HTTP 422` si la suma de proporciones supera `1,0` (`100 %`) o es $\le 0$.

![Comparativa de curvas granulométricas y curva de compacidad CPM de De Larrard](assets/cap03_esqueleto_granular_cpm_bolomey.png)

### 3. Paso a paso en la app

1. Elegí **Cantidad de Áridos** (`2`, `3` o `4` fracciones) en el selector principal.
2. En **Método de Diseño**, seleccioná **`Bolomey`**, **`Fuller`**, **`De la Peña`**, **`ACI 211.1`**, **`De Larrard (CPM)`** o **`Manual`**.
3. Si elegís `Bolomey` o `De la Peña`, ajustá el parámetro de trabajabilidad $A$ (`bolomeyA` $\in [0, 50]$); con 3 áridos definí el tamiz de corte (`splitSieveSize`) entre gravilla y grava. Observá en vivo la **Curva Granulométrica Combinada** y la **Curva de Compacidad $\gamma$**.

### 4. Caso práctico resuelto (Verificado en el backend)

Comparación exacta sobre el mismo Caso Base (`CIRSOC 201`, `Q2`, `H-30`, `CPC40`, $a/c = 0{,}45$, Aire `1,5 %`, PCE `0,8 %`, asentamiento objetivo `10 cm`, 3 áridos `ASTM`, `splitSieveSize = 9,5 mm`, $D = 19\text{ mm}$):

| Método | Arena / Gravilla / Grava (%) | $MF_{\text{comb}}$ | Agua Diseño ($\text{L/m}^3$) | Cemento ($\text{kg/m}^3$) | `MPT` (mm) | `MFP` (%) | $\rho_{\text{teór}}$ ($\text{kg/m}^3$) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`bolomey` ($A=12$)** | `67,83 / 9,57 / 22,60` | `4,22` | `182,85` | `406,32` | `1,24` | `16,92` | `2.349,39` |
| **`fuller`** | `50,47 / 19,95 / 29,57` | `4,80` | `169,99` | `377,77` | `0,63` | `17,20` | `2.373,60` |
| **`delapena` ($A=12$)** | `80,79 / 0,00 / 19,21` | `3,81` | `193,44` | `429,87` | `1,67` | `16,71` | `2.329,76` |
| **`aci`** | `49,61 / 25,20 / 25,20` | `4,78` | `170,40` | `378,67` | `0,66` | `17,19` | `2.374,22` |
| **`larrard` (3 áridos)** | `76,00 / 12,00 / 12,00` | `3,88` | `191,41` | `425,35` | `1,53` | `16,75` | `2.335,86` |

**Caso adicional — `larrard` con 4 áridos** (sumando `grava2` $19\text{–}37{,}5\text{ mm}$ con $D_{\max} = 37{,}5\text{ mm}$):
- Proporciones óptimas: **Arena `74,00 %`** (`1.282,76 kg`) · **Gravilla `9,75 %`** (`172,70 kg`) · **Grava `9,75 %`** (`170,82 kg`) · **Grava 2 `6,50 %`** (`115,35 kg`).
- Compacidad máxima hallada: **$\gamma_{\max} = 0{,}8389$**, $MF_{\text{comb}} = 4{,}04$, Agua = `186,89 L/m³`, Cemento = `415,32 kg/m³`, **`MPT = 3,21 mm`**, **`MFP = 16,84 %`**, $\rho_{\text{teór}} = 2.343{,}85\text{ kg/m}^3$.

### 5. Errores frecuentes y buenas prácticas

- **Comparar cemento entre métodos sin mirar la consistencia:** `Fuller` y `ACI` bajan el consumo de cemento (`~378 kg/m³`) porque llevan la arena cerca de `50 %` ($MF \approx 4{,}8$), pero en hormigones bombeados o con baja energía de vibrado esa mezcla puede resultar pedregosa y exudante; `Bolomey` ($A=12$) o `Larrard` aportan mayor cohesión de mortero a cambio de unos `28–47 kg/m³` adicionales de cemento si no se optimiza el tamaño intermedio.
- **Usar `gravaRatio = 0` y `grava2Ratio = 0` con 4 áridos activos en Larrard:** las fracciones gruesas conservan entre sí la relación inicial de pesos antes de buscar la fracción óptima de arena; asegurate de asignar proporciones gruesas iniciales coherentes al activar un cuarto árido.

---

## 3.5 Demanda de Agua (`Ábaco 1`), Aditivos y Cierre por Volúmenes Absolutos ($1.000\text{ L/m}^3$ vs. $1.025\text{ dm}^3/\text{m}^3$)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una receta de hormigón es una ecuación de volumen cerrado: un metro cúbico real en el molde mide exactamente **$1.000\text{ litros}$** (o $1.025\text{ dm}^3$ si se prevé un $2{,}5\%$ de pérdida de volumen al expulsar aire durante el compactado, criterio admitido por `CódE-21`). Si subestimás el agua necesaria para mojar los granos, la mezcladora entrega una masa seca imposible de colocar; si te pasás de volumen de pasta sin recalcular los áridos, el camión trae $1{,}05\text{ m}^3$ por cada metro cúbico facturado o el encofrado queda corto.

El motor resuelve primero cuánta agua exige tu combinación granular para el asentamiento deseado, aplica los reductores de agua de los aditivos, deduce el cemento necesario según $a/c$ y reserva **exactamente el volumen sólido restante** para los áridos.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### 1. Demanda base de agua (`ABACO1_GRID`) y correcciones

`interpolate_water_demand(combined_fm, slump_ref)` interpola bilinealmente sobre la matriz `ABACO1_GRID` ($MF_{\text{comb}} \in [3{,}0,\; 6{,}5]$, Asentamiento $\in [2,\; 20]\text{ cm}$, valores base desde `127` hasta `250 L/m³`). Luego aplica sucesivamente:

$$W_{\text{pre}} = W_{\text{ábaco}} \cdot \underbrace{(1{,}07 \text{ si grueso triturado, } 1{,}00 \text{ si rodado})}_{\text{textura granular}} \cdot \underbrace{\bigl(1 - 0{,}025 \cdot \max(0,\, \text{Aire}\% - 1{,}0)\bigr)}_{\text{lubricación por microburbujas}}$$

$$W_{\text{diseño}} = W_{\text{pre}} \cdot \prod_{k} \bigl(1 - r_k\bigr), \qquad \text{con factor reductor total acotado en } [0{,}60,\, 1{,}00]$$

donde cada aditivo plastificante aplica su `waterReductionPct` explícito (`<= 45 %`) o interpola linealmente entre `8 %` y `20 %` dentro de su rango `[minDosage, maxDosage]`. La masa de cada aditivo $k$ se calcula sobre `cement_weight` (`dosageBasis="cement"`) o `water_weight` (`dosageBasis="water"`).

#### 2. Consumo de cemento por $1\text{ m}^3$

$$C_{\text{m}^3} = \max\!\left(C_{\min,\text{normativo}},\; \frac{W_{\text{diseño}}}{(a/c)_{\text{efectiva}}}\right)$$

Si el mínimo normativo (`300 kg/m³` en `CIRSOC 201`, `325–350 kg/m³` en `CódE-21`) eleva $C_{\text{m}^3}$, el motor **recalcula y baja** la relación $a/c_{\text{efectiva}} = W_{\text{diseño}} / C_{\text{m}^3}$ y emite una advertencia transparente.

#### 3. Cierre de Volúmenes Absolutos y Unidades Explícitas

Para un pastón de volumen $V_{\text{m}^3}$ (convertido de forma explícita mediante `batch_volume_unit: "L" | "m3"` para no confundir nunca `80 L` con `80 m³`), definimos el volumen fresco objetivo:

$$V_{\text{fresco}} = V_{\text{m}^3} \cdot \frac{V_{\text{base,L}}}{1000}, \qquad V_{\text{base,L}} = \begin{cases} 1.000{,}0\text{ L} & \text{estándar (CIRSOC 201)} \\ 1.025{,}0\text{ dm}^3 & \text{merma en fresco activada (CódE-21)} \end{cases}$$

Los volúmenes sólidos absolutos (recordando que $\rho_{\text{rel}} = \rho_{\text{ap}} / C_a$) son:

$$V_{s,\text{cto}} = \frac{M_{\text{cto}}}{\rho_{\text{ap,cto}}} \cdot C_{a,\text{cto}}, \qquad V_{s,\text{agua}} = \frac{M_{\text{agua}}}{1000}, \qquad V_{s,\text{aire}} = V_{\text{m}^3} \cdot \frac{\text{Aire}\%}{100}, \qquad V_{s,\text{adit}} = \sum_{k} \frac{M_{\text{ad},k} / \rho_{\text{ad},k}}{1000}$$

$$V_{s,\text{agg}} = V_{\text{fresco}} - V_{s,\text{cto}} - V_{s,\text{agua}} - V_{s,\text{adit}} - V_{s,\text{aire}}$$

Por último, cada árido $i$ recibe su masa seca en el pastón $M_{\text{seco},i} = \frac{x_i \cdot V_{s,\text{agg}}}{C_{a,i}} \cdot \rho_{\text{ap},i}$, y la **densidad teórica** se normaliza **siempre a $1\text{ m}^3$** (independientemente de si pediste `80 L` o `12 m³`):

$$\rho_{\text{teór}} = \frac{M_{\text{cto}} + \sum_{i} M_{\text{seco},i} + M_{\text{agua,diseño}}}{V_{\text{m}^3}}\;\left[\text{kg/m}^3\right]$$

**Guardas duras `HTTP 422` en `router.py` y `mezcla.py`:**
- `batchVolume` $\in (0,\, 100.000]$, `densCement` $\in [800,\, 2.500]$, `coefCement` $\in [0{,}25,\, 0{,}85]$, `dens*` de áridos $\in [100,\, 5.000]\text{ kg/m}^3$, `coef*` $\in [0{,}20,\, 1{,}0]$, `additives` `<= 25` ítems (`dosage <= 50`, `density in (0, 10]`, `waterReductionPct <= 45 %`).
- Rechazo `HTTP 422` si **$V_{s,\text{agg}} < 0{,}05 \cdot V_{\text{m}^3}$** (*menos de $50\text{ L/m}^3$ disponibles para los áridos*) o si **$\rho_{\text{teór}} \notin [500,\, 4.500]\text{ kg/m}^3$**.

![Balance exacto de volúmenes absolutos (1.000 L/m³) y conversión a pesos húmedos](assets/cap03_balance_volumen_absoluto_1000L.svg)

### 3. Paso a paso en la app

1. Configurá el **Asentamiento objetivo (cm)** y revisá el bloque de **Aditivos** (debajo de componentes); al modificar una dosis, el motor recalcula la reducción de agua, el nuevo cemento requerido y el asentamiento predicho.
2. En **Volumen del Pastón**, indicá la cantidad y verificá si estás pidiendo **Litros (`L`)** para un pastón piloto de laboratorio (ej. `80 L`) o **Metros Cúbicos (`m³`)** para un camión mixer (ej. `1 m³` o `8 m³`).
3. Bajo `CódE-21`, usá `#chkCompensarMermaFresco` según especificación de planta (`1.025 dm³/m³` vs. `1.000 L/m³`).

### 4. Casos prácticos resueltos (Verificados en el backend)

#### Caso 3.5A — Cierre volumétrico exacto a $1{,}00\text{ m}^3$ y escalado a pastón piloto de `80 L` (`Bolomey`, Caso Base)
- **Para `1,00 m³` (`CIRSOC_201`, $1.000,0\text{ L}$):**
  - $V_{s,\text{cto}} = \frac{406{,}3241}{1400}\cdot 0{,}47 \cdot 1000 = \mathbf{136{,}41\text{ L}}$ (`406,32 kg`)
  - $V_{s,\text{agua}} = \mathbf{182{,}85\text{ L}}$ (`182,85 L`)
  - $V_{s,\text{aire}} = \mathbf{15{,}00\text{ L}}$ (`1,5 %`)
  - $V_{s,\text{adit}} = \frac{3{,}2506}{1{,}08} = \mathbf{3{,}01\text{ L}}$ (`3,25 kg` de PCE al `0,8 %` del cemento)
  - $V_{s,\text{agg}} = 1000{,}00 - (136{,}41 + 182{,}85 + 15{,}00 + 3{,}01) = \mathbf{662{,}74\text{ L}}$: Arena `449,53 L` (`1.188,60 kg`), Gravilla `63,39 L` (`171,27 kg`), Grava `149,81 L` (`400,35 kg`).
  - Suma exacta: $136{,}41 + 182{,}85 + 15{,}00 + 3{,}01 + 449{,}53 + 63{,}39 + 149{,}81 = \mathbf{1.000{,}00\text{ L}}$.
  - $\rho_{\text{teór}} = 406{,}32 + 1188{,}60 + 171{,}27 + 400{,}35 + 182{,}85 = \mathbf{2.349{,}39\text{ kg/m}^3}$.
- **Escalado a `batchVolume = 80 L` (`batch_volume_unit = "L"`):**
  - Cemento = **`32,51 kg`**, Arena seca = **`95,09 kg`**, Gravilla seca = **`13,70 kg`**, Grava seca = **`32,03 kg`**, Aditivo = **`0,260 kg` (`0,241 L`)**, Agua teórica = **`14,63 L`**.
  - **Invariante verificado:** `theoreticalDensity` sigue siendo **`2.349,39 kg/m³`** (sin distorsionarse por escala).

#### Caso 3.5B — Perfil `CODE_21_UNE` (`XC4 + XD3 + XF2`, aire `4,5 %`, `compensar_merma_fresco = True`, `1.025,0 dm³/m³`)
- Con las mismas densidades y el aumento de aire a `4,5 %` (`XF2`): el aire reduce el agua de diseño a **`168,96 L/m³`** (`cementBaseM3 = 375,46 kg/m³`, `slumpPred = 14,04 cm`).
- El volumen fresco objetivo sube a **`1.025,0 dm³`** (`+25 L` de áridos totales respecto a `1.000 L`): Arena seca = **`1.223,46 kg`**, Gravilla seca = **`176,39 kg`**, Grava seca = **`412,12 kg`**, $\rho_{\text{teór}} = \mathbf{2.356{,}38\text{ kg/m}^3}$, $f'_c = \mathbf{30{,}78\text{ MPa}}$.

### 5. Errores frecuentes y buenas prácticas

- **Olvidar convertir la unidad al cambiar entre probetas (`80 L`) y mixer (`6 m³`):** en HormigónIA la unidad (`L` o `m3`) viaja explícita en cada request (`batch_volume_unit`), eliminando el viejo riesgo de dosificar `12 L` en lugar de `12 m³`.
- **Sumar aditivos sin revisar su `dosageBasis`:** un error habitual es ingresar una dosis pensada sobre peso de cemento (`0,8 %`) con la base seleccionada en `agua` (`water`); verificá siempre los gramos/kilogramos calculados en la tarjeta de salida del aditivo.

---

## 3.6 Corrección Higrométrica de Obra: De la Receta Seca a la Balanza y Agua Neta

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Las fórmulas teóricas se calculan siempre con áridos en estado **seco** (o **SSS**, saturado y superficie seca, según el equilibrio de absorción). Pero en el patio de obra **los acopios reales están húmedos** (sobre todo la arena, que retiene fácilmente entre un `4 %` y un `8 %` de agua por peso, equivalentes a `45–80 litros` de agua por cada metro cúbico aparente de arena).

Esa agua ya viene dentro de las tolvas:
1. Aumenta el peso que marca la balanza para alcanzar los mismos granos sólidos de roca (**peso húmedo de balanza**).
2. Se libera dentro del trompo de la mezcladora y pasa a formar parte del agua de amasado (**agua libre superficial**), mientras los poros internos secos de un árido por debajo de `SSS` absorben agua en sentido contrario.

Si cargás en la mezcladora los `183 L` teóricos sin restar el agua libre de los áridos, terminás metiendo `230 L` reales de agua y arruinando la mezcla.

### 2. El motor matemático y normativo (Nivel Ingeniería)

El motor soporta dos unidades explícitas (`moistUnit`):

- **Modo por defecto sincronizado desde Pestaña 2 (`moistUnit = "kg_m3"`):** usa directamente la **Humedad Equivalente en Masa ($H_{\text{eq},i}$, $\text{kg/m}^3$)** proveniente de `2. Laboratorio de Áridos` y la absorción $Ab_i\;(\%)$:
  $$W_{\text{total},i} = \left(\frac{V_{s,i}}{C_{a,i}}\right) H_{\text{eq},i}, \qquad W_{\text{libre},i} = \left(\frac{V_{s,i}}{C_{a,i}}\right)\left(H_{\text{eq},i} - \frac{\rho_{\text{ap},i} \cdot Ab_i}{100}\right)$$
- **Modo porcentual (`moistUnit = "pct"`):** calcula directamente sobre la masa seca $M_{\text{seco},i}$:
  $$W_{\text{total},i} = M_{\text{seco},i}\frac{H_i}{100}, \qquad W_{\text{libre},i} = M_{\text{seco},i}\frac{H_i - Ab_i}{100}$$

En ambos modos, el **peso húmedo de balanza** y el **agua neta a cargar en mezcladora** valen:

$$M_{\text{húm},i} = M_{\text{seco},i} + W_{\text{total},i}, \qquad W_{\text{neta}} = \max\!\left(0,\; M_{\text{agua,diseño}} - \sum_{i} W_{\text{libre},i}\right)$$

Si los áridos están tan empapados que $\sum W_{\text{libre},i} > M_{\text{agua,diseño}}$, el motor limita $W_{\text{neta}} = 0$ y dispara una alerta crítica advirtiendo que el agua libre supera el agua de diseño (lo que impediría cumplir el tope $a/c$).

![Viñeta: El error de no descontar el agua libre superficial de la arena húmeda](assets/vineta_03_agua_libre_aridos.png)

### 3. Paso a paso en la app

1. Mantené actualizados los ensayos diarios de humedad en **`2. Laboratorio de Áridos`** (*Registrar humedad de hoy*); la pestaña de Hormigón sincroniza `H_eq` y `Ab` de cada lote vinculado.
2. En la tabla de **Receta de Obra (Corregida por Humedad)**, leé los valores finales de **Balanza húmeda (kg)** para cada tolva y el valor destacado de **Agua Neta a Agregar (L)** — nunca cargues el agua teórica de diseño sin descontar este valor.
3. Si pesás áridos secos al horno en laboratorio piloto, asegurate de que la humedad de entrada esté en `0` para que $W_{\text{libre},i}$ reste únicamente la absorción ($-M_{\text{seco},i}\cdot Ab_i/100$), sumando el agua que chupan los poros del árido seco para alcanzar `SSS`.

### 4. Caso práctico resuelto (Verificado en el backend)

En el Caso Base `H-30 / Q2` (`Bolomey`, `1,00 m³`):
- **Agua teórica de diseño:** `182,85 L/m³` (para `406,32 kg` de cemento, $a/c = 0{,}45$).
- **Aporte real de los 3 acopios (`kg_m3`):**
  - Arena (`H_eq = 78,0 kg/m³`, `Ab = 1,2 %`): $M_{\text{húm}} = \mathbf{1.248{,}03\text{ kg}}$ (`+59,43 kg` agua total; `14,26 L` retenidos en poros $\implies$ **`+45,17 L` de agua libre**).
  - Gravilla (`H_eq = 23,1`, `Ab = 0,8 %`): $M_{\text{húm}} = \mathbf{173{,}84\text{ kg}}$ (**`+1,20 L` agua libre**).
  - Grava (`H_eq = 15,5`, `Ab = 0,7 %`): $M_{\text{húm}} = \mathbf{404{,}36\text{ kg}}$ (**`+1,20 L` agua libre**).
- **Agua Neta final en hormigonera (`netWaterFinal`):**
  $$W_{\text{neta}} = 182{,}85 - (45{,}17 + 1{,}20 + 1{,}20) = 182{,}85 - 47{,}57 = \mathbf{135{,}28\text{ L/m}^3} \quad (\mathbf{10{,}82\text{ L}}\text{ en pastón de } 80\text{ L})$$
- **Consecuencia verificada de olvidar el descuento:** si el operador carga los `182,85 L` enteros, el agua real sube a `182,85 + 47,57 = 230,41 L`, disparando $a/c$ de `0,45` a **`0,5671`** y derrumbando la resistencia según `calcular_resistencia_abrams` de **`37,38 MPa`** a **`27,63 MPa`** ($f'_{cm} = 34{,}23\text{ MPa}$): un `H-30` rechazado por defecto de obra.

### 5. Errores frecuentes y buenas prácticas

- **Descontar la humedad total sin restar la absorción $Ab$:** solo el agua **por encima de `SSS`** ($H - Ab$) queda libre para fluir en la pasta; restar también el agua atrapada dentro de los poros dejaría la mezcla artificialmente seca.
- **Usar áridos secos al sol con absorción alta ($Ab \ge 3\text{–}6\%$, como áridos reciclados `RCD`) sin humectar:** un árido seco y absorbente chupa agua de amasado durante el transporte (*pérdida rápida de asentamiento*) y exige aumentar el agua neta exactamente en $+W_{\text{abs}}$.

---

## 3.7 Huella de Carbono Viva (`GWP A1–A3`), Trazabilidad en la Nube y Memoria de Cálculo Imprimible

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Diseñar hormigón moderno no termina en los kilogramos de la balanza: cada tonelada de clínker Portland libera cerca de una tonelada de $\text{CO}_2$, y cerca del **80–90 % de la huella de carbono** de un metro cúbico de hormigón nace en la elección del tipo y la dosis de cemento.

En `3. Laboratorio de Hormigón` tenés tres herramientas integradas para cerrar el diseño con nivel profesional:
1. **Tarjeta viva de Huella de Carbono (`GWP A1–A3`):** calcula automáticamente en el servidor (`/api/optimizacion/carbono`) las emisiones en $\text{kg CO}_2\text{-eq/m}^3$ según el cemento `IRAM 50000` elegido y tu perfil de transporte, posicionando tu mezcla con un semáforo frente a **35.755 Declaraciones Ambientales de Producto (`EPD`)** reales a 28 días.
2. **Persistencia en la nube y respaldo `.json`:** guarda o actualiza mezclas *in-place* (sin romper los enlaces compartidos `?mixId=`) en Supabase (`projects` y `lab_records` con `disciplina = 'hormigon'`) con *fallback* automático a `localStorage` si estás sin conexión o sin sesión iniciada.
3. **Memoria de Cálculo imprimible de 6 secciones (`#btnExportPDF`):** genera un informe técnico limpio sin exigir inicio de sesión, apto para impresión en color o blanco y negro.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### Modelo de Huella de Carbono A1–A3 (`backend/optimizacion/carbono.py`)

El frontend ([`hormigonCarbonCard.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/optimizacion/hormigonCarbonCard.js)) aplica únicamente un *debounce* de **`250 ms`** con cancelación `AbortController` para no saturar la red, mostrando un estado de carga atenuado (`opacity: 0.45`) mientras el backend computa:

$$\text{GWP}_{A1\text{–}A3} = \underbrace{\bigl(C_{\text{kg}}\cdot f_{\text{cem}}\bigr)}_{A1_{\text{cemento}}} + \underbrace{\bigl(0{,}08\,E + 0{,}02\,FA + 0{,}03\,HS\bigr)}_{A1_{\text{adiciones}}} + \underbrace{\bigl(0{,}001\,W + 1{,}50\,SP + 0{,}008\,G + 0{,}005\,F\bigr)}_{A1_{\text{otros}}} + \text{GWP}_{A2\text{–}A3}$$

- **Factores de emisión por defecto (`IRAM 50000`, $\text{kg CO}_2\text{-eq/kg}$):** `CPN` (`0,83`), `CPF` (`0,70`), `CPC` (`0,62`), `CPE` (`0,58`), `CPP` (`0,56`), `LC3` (`0,50`), `CAH` (`0,42`) y `CUSTOM` (factor EPD directo del fabricante $> 0$).
- **Perfiles de acarreo y planta ($A2\text{–}A3$):** `cercano` (`< 50 km`: **`25,0`**), `medio` (`50–150 km`: **`35,0`**) y `lejano` (`> 150 km`: **`55,0 kg CO₂/m³`**).
- **Semáforo contra el benchmark EPD (`35.755` mezclas estructurales a 28 d):** compara el GWP total contra los percentiles `P20`, `P50` y `P80` de su clase resistente equivalente (`H-17` a `H-50+`):
  - `gwp <= P20`: **`Bajo carbono (<= P20)`** (`green`)
  - `P20 < gwp <= P50`: **`Mejor que la mediana (P20–P50)`** (`blue`)
  - `P50 < gwp <= P80`: **`Por encima de la mediana (P50–P80)`** (`amber`)
  - `gwp > P80`: **`Alto carbono (> P80)`** (`red`)

#### Persistencia Híbrida (`hormigonHistoryStore.js`) y Seguridad `.json`

- **Con sesión en Supabase:** guarda y edita **in-place** en `lab_records` (`disciplina = 'hormigon'`, `tipo_ensayo = 'dosificacion_hormigon'`, manteniendo compatibilidad con enlaces `?mixId=` y `saved_mixes`), preservando `selectedMixLots`, `sieveStandard`, `grava2`, el perfil `CIRSOC_201 / CODE_21_UNE` y el estado de `Pareto/SCM`.
- **Sin sesión o sin red:** persiste en `localStorage["hormigonmix_saved_mixes"]` y activa `#hormigonCloudSyncBar` para sincronizar lotes pendientes al iniciar sesión.
- **Respaldo `.json` blindado:** valida extensión `.json`, tamaño `<= 5 MB`, `schemaVersion === 1`, filtra claves peligrosas (`__proto__`, `constructor`, `prototype`) y fusiona sin sobrescribir mezclas duplicadas.

#### Estructura de la Memoria de Cálculo Imprimible (6 Secciones)

1. **Criterios, Normativa y Lotes de Áridos (1 y 1.B):** perfil activo, clase de exposición y trazabilidad de códigos (`#0001`…) de cada árido.
2. **Resistencia Estadística ($f'_{cm}$):** conversión de clase resistente a resistencia media requerida.
3. **Relación $a/c$ (Abrams vs. Durabilidad):** verificación de $K$, corrección por aire y límite por exposición.
4. **Cierre de Volúmenes Absolutos ($1.000\text{ L}$ o $1.025\text{ dm}^3$):** tabla volumétrica completa de cemento, agua, aditivos, aire y fracciones granulares.
5. **Receta Húmeda por Bachada:** cargas de balanza corregidas y agua neta real.
6. **Trazabilidad Ambiental GWP A1–A3:** desglose $A1/A2\text{–}A3$, intensidad $\text{kg CO}_2/\text{MPa}$, barra legible en escala de grises `P20/P50/P80` y `[AVISO DE TRAZABILIDAD ML]` explícito cuando se utiliza cemento `LC3` (fuera del dominio clásico Portland/escoria/ceniza del dataset de Yeh).

### 3. Paso a paso en la app

1. En la tarjeta **Huella de Carbono (GWP A1–A3)** dentro de `3. Laboratorio de Hormigón`, verificá o ajustá el **Tipo de Cemento `IRAM 50000`** y el **Perfil de Transporte (`A2–A3`)**; esperá `0,25 s` para ver el cálculo del servidor sin recargar la página.
2. Si querés buscar alternativas más económicas o con adiciones minerales (`escoria` / `ceniza volante`), hacé clic en **`🌿 Optimizar en Pestaña 5`** para llevar la mezcla activa a `5. Optimización y Carbono`.
3. Guardá la dosificación en **`Mis Mezclas Guardadas`** (o exportá tu respaldo `.json`) y pulsá **`🖨️ Generar Memoria de Cálculo (PDF)`** cuando necesites imprimir el legajo técnico de las 6 secciones.

### 4. Caso práctico resuelto (Verificado en el backend)

Manteniendo constante la receta `H-30 / Q2` del Caso Base `Bolomey` (`cemento = 406,32 kg/m³`, `agua = 182,85 kg`, `arena = 1.188,60 kg`, `gruesos = 571,62 kg`, `SP = 3,25 kg`, transporte `medio = 35,0 kg CO₂/m³`, clase EPD **`H-30`** con **`n = 10.686` mezclas**, `P20 = 279,0`, `P50 = 345,0`, `P80 = 421,0 kg CO₂/m³`), el cambio de cemento en `evaluar_huella_carbono` produce exactamente:

| Cemento `IRAM 50000` | Factor ($\text{kg CO}_2/\text{kg}$) | $A1_{\text{cto}}$ ($\text{kg/m}^3$) | $A1_{\text{otros}}$ ($\text{kg/m}^3$) | $A2\text{–}A3$ ($\text{kg/m}^3$) | **GWP Total ($\text{kg CO}_2/\text{m}^3$)** | Intensidad ($\text{kg CO}_2/\text{MPa}$) | vs. Mediana `P50` | Semáforo EPD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`CPN`** (`90–95 %` clínker) | `0,83` | `337,2` | `15,6` | `35,0` | **`387,8`** | `12,93` | **`+12,4 %`** | `Por encima de la mediana (P50–P80)` |
| **`CPF`** (`75–85 %` clínker) | `0,70` | `284,4` | `15,6` | `35,0` | **`335,0`** | `11,17` | **`-2,9 %`** | `Mejor que la mediana (P20–P50)` |
| **`CPC`** (`65–75 %` clínker) | `0,62` | `251,9` | `15,6` | `35,0` | **`302,5`** | `10,08` | **`-12,3 %`** | `Mejor que la mediana (P20–P50)` |
| **`CPE`** (`65–75 %` clínker) | `0,58` | `235,7` | `15,6` | `35,0` | **`286,2`** | `9,54` | **`-17,0 %`** | `Mejor que la mediana (P20–P50)` |
| **`CPP`** (`55–75 %` clínker) | `0,56` | `227,5` | `15,6` | `35,0` | **`278,1`** | `9,27` | **`-19,4 %`** | **`Bajo carbono (<= P20)`** |
| **`LC3`** (`45–55 %` clínker) | `0,50` | `203,2` | `15,6` | `35,0` | **`253,7`** | `8,46` | **`-26,5 %`** | **`Bajo carbono (<= P20)`** |
| **`CAH`** (`25–65 %` clínker) | `0,42` | `170,7` | `15,6` | `35,0` | **`221,2`** | `7,37` | **`-35,9 %`** | **`Bajo carbono (<= P20)`** |

Pasar de un `CPN` tradicional (`387,8 kg CO₂/m³`) a un `LC3` (`253,7 kg CO₂/m³`) con la misma dosis de cemento recorta **`134,1 kg de CO₂-eq por cada m³`** (`-34,6 %`), llevando el mismo hormigón `H-30` desde el cuarto superior hasta la franja de **bajo carbono (`<= P20`)**.

### 5. Errores frecuentes y buenas prácticas

- **Asumir que todos los cementos `CPC40` del mercado tienen el mismo GWP:** si el fabricante cuenta con su propia Declaración Ambiental de Producto verificada, elegí **`CUSTOM`** e ingresá el factor exacto de su ficha EPD para que tanto la tarjeta viva como la Sección 6 de la Memoria queden documentadas con el valor real de planta.
- **No validar la mezcla en laboratorio tras optimizar carbono:** reducir clínker (`CAH` o alto porcentaje de adiciones) modifica la velocidad de ganancia inicial de resistencia a 3 y 7 días y la sensibilidad al curado; verificá siempre los ensayos de control en `4. Producción y Curado` antes de liberar un cronograma de desencofrado temprano.

---

## 3.8 Clima, Durabilidad Avanzada y Hormigón Autocompactante (`HAC`) — `CIRSOC 200-24` (Cap. 2, 4, 5, 9 y Anexo A5-1)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Bajo el perfil **`AR`** (`CIRSOC 200-24`), la pestaña `3. Laboratorio de Hormigón` despliega al pie dos tarjetas colapsables específicas (ocultas dinámicamente en `ES` y `US`) para validar condiciones reales de colocación y hormigones especiales sin salir del dosificador:

1. **Clima (Tiempo Frío / Cálido) y Evaporación Superficial (Cap. 5 / Anexo A5-1):** estima la temperatura exacta de salida del pastón a partir de la temperatura de cemento, agregados, agua y hielo en escamas, verifica si cumple el umbral mínimo de tiempo frío (según espesor de la pieza) o el máximo de tiempo cálido (`32 / 35 °C`) y calcula la velocidad de evaporación superficial para prevenir **fisuración por retracción plástica**.
2. **Durabilidad Avanzada y Verificador `HAC` (Cap. 2, 4 y 9.2):** audita los topes de **ion cloruro soluble (`Tabla 2.6`)**, la **succión capilar (`IRAM 1871`)**, la **penetración de agua a presión (`IRAM 1554`)**, las tolerancias de consistencia (**Tablas 4.1–4.2**) y el conjunto completo de ensayos del **Hormigón Autocompactante (`HAC`)**.

### 2. El motor matemático y normativo (Nivel Ingeniería)

Implementado en el motor puro [`src/lib/cirsoc200_24_clima_hac.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/lib/cirsoc200_24_clima_hac.js):

#### A. Balance térmico del hormigón fresco (Ecs. 5-1 a 5-3) y límites (Tabla 5.1 / art. 5.2.2.1)

Dadas las masas por $\text{m}^3$ de cemento ($P_c$), agregado fino ($P_{af}$), agregado grueso ($P_{ag}$), agua libre superficial en áridos ($P_{afs}, P_{ags}$), agua líquida añadida ($P_a$) y hielo en escamas ($P_h$), con calor específico sólido $0{,}22$ y calor latente de fusión del hielo $80\text{ cal/g}$:

$$T_{\text{mezcla}} = \frac{0{,}22\,(P_c T_c + P_{af} T_{af} + P_{ag} T_{ag}) + P_a T_a + E_{afs} + E_{ags} - 80\,P_h}{0{,}22\,(P_c + P_{af} + P_{ag}) + P_a + P_{afs} + P_{ags} + P_h}$$

donde los dos términos de humedad superficial en el denominador representan masas de agua distintas: **$P_{afs}$** es el agua libre superficial del **agregado fino** (arena) y **$P_{ags}$** es el agua libre superficial del **agregado grueso** (piedra), ambos con calor específico $1{,}00$ en estado líquido. En el numerador, $E_{afs} = P_{afs} T_{af}$ si $T_{af} \ge 0^\circ\text{C}$, pero si la humedad superficial del agregado está **congelada ($T < 0^\circ\text{C}$, Ec. 5-2)** el motor aplica automáticamente la energía de fusión del hielo: $E_{afs} = P_{afs}(0{,}50\,T_{af} - 80)$ (y análogamente para $E_{ags}$).

| Criterio Térmico en Colocación | Condición / Menor Dimensión Lineal | Límite Normativo `CIRSOC 200-24` |
| :--- | :--- | :---: |
| **Tiempo Frío (`Tabla 5.1`)** | $< 30\text{ cm}$ | $T \ge 13^\circ\text{C}$ |
| **Tiempo Frío (`Tabla 5.1`)** | $30\text{ a }90\text{ cm}$ | $T \ge 10^\circ\text{C}$ |
| **Tiempo Frío (`Tabla 5.1`)** | $90\text{ a }180\text{ cm}$ | $T \ge 7^\circ\text{C}$ |
| **Tiempo Frío (`Tabla 5.1`)** | $> 180\text{ cm}$ | $T \ge 5^\circ\text{C}$ |
| **Tiempo Cálido (`art. 5.2.2.1`)** | General ($> 30\text{ cm}$) / Esbelto ($\le 30\text{ cm}$) | $T \le 32^\circ\text{C}$ / $T \le 35^\circ\text{C}$ |

#### B. Velocidad de evaporación superficial (`Ec. 5-4` y `C 5.2.6.2`)

Con temperatura del hormigón $T_h$ (`°C`), aire $T_a$ (`°C`), humedad relativa $HR$ (`%`) y viento $V$ (`km/h`):

$$E = 5\left[(T_h + 18)^{2{,}5} - \frac{HR}{100}\,(T_a + 18)^{2{,}5}\right](V + 4)\times 10^{-6}\quad[\text{kg/m}^2\cdot\text{h}]$$

- **$E < 0{,}5\text{ kg/m}^2\cdot\text{h}$:** condición normal (curado estándar).
- **$0{,}5 \le E < 1{,}0\text{ kg/m}^2\cdot\text{h}$:** **`PRECAUCIÓN`** (protección contra sol/viento e inicio inmediato de curado húmedo).
- **$E \ge 1{,}0\text{ kg/m}^2\cdot\text{h}$:** **`CRÍTICO`** (fisuración plástica muy probable; exigir cortavientos, neblina humectante o retardador de evaporación y enfriar mezcla).

#### C. Cloruros (`Tabla 2.6`), Succión Capilar (`IRAM 1871`), Penetración (`IRAM 1554`) y Consistencia (`Tablas 4.1–4.2`)

- **Cloruros solubles en agua (`Tabla 2.6`, `IRAM 1857`, `%` masa de cemento):** hormigón simple **`1,20 %`**; hormigón armado curado normal **`0,30 %`** (`A1–A3`, `C1`, `Q1–Q4` sin cloruros) o **`0,15 %`** (`CL1`, `CL2`, `M1–M3`, `C2`, o `Q` con cloruros); armado curado a vapor **`0,10 %`**; pretensado **`0,06 %`**.
- **Succión capilar (`art. 2.2.15.1`, `IRAM 1871`):**
  - $a/mc \le 0{,}45$: capacidad $S_{0,25} \le 120\text{ g/m}^2$ y velocidad $S_{0,5} \le 4{,}0\text{ g/m}^2\cdot\text{s}^{1/2}$.
  - $a/mc \le 0{,}50$: $S_{0,25} \le 160\text{ g/m}^2$ y $S_{0,5} \le 6{,}0\text{ g/m}^2\cdot\text{s}^{1/2}$.
  - $a/mc > 0{,}50$: $S_{0,25} \le 200\text{ g/m}^2$ y $S_{0,5} \le 8{,}0\text{ g/m}^2\cdot\text{s}^{1/2}$.
- **Penetración de agua a presión (`art. 2.2.15.2`, `IRAM 1554`):** penetración máxima **$\le 50\text{ mm}$** y media **$\le 30\text{ mm}$**.
- **Consistencia (`Tablas 4.1–4.2`):** `Seca (2–5 cm, ±1 cm)`, `Plástica (5–10 cm, ±2 cm)`, `Muy plástica (10–15 cm, ±2 cm)`, `Fluida (15–18 cm, ±3 cm)` y `Muy fluida (extendido 60–65 cm, ±2 cm)`.

#### D. Verificador de Hormigón Autocompactante — `HAC` (`art. 9.2`)

1. **Extendido libre (`IRAM 1890-1`):** horizontales comunes **`560 ± 50 mm`**, verticales comunes **`630 ± 50 mm`**, muy densamente armados / hormigón visto **`700 ± 50 mm`**.
2. **Viscosidad $T_{50}$:** recomendable **`2 a 5 s`** (obligatorio en hormigón visto) y **$\le 7\text{ s}$** si se realiza con cono invertido.
3. **Estabilidad visual (`IEV`):** únicamente admisible **`0` o `1`** (**`IEV ≥ 2` produce rechazo directo** por exudación o halo de segregación).
4. **Habilidad de paso por Anillo J (`IRAM 1890-2`):** $\Delta = \text{Extendido} - \text{Anillo J} \le \mathbf{50\text{ mm}}$ en elementos normales, o **$< 25\text{ mm}$** si hay alta congestión de armaduras.
5. **Segregación estática en columna (`ASTM C1610`):** **`< 10 %`** y **`TMN ≤ 19 mm`** (`> 19 mm` emite advertencia / riesgo de bloqueo entre barras).

### 3. Paso a paso en la app

1. Con perfil **`AR`** seleccionado arriba, abrí las tarjetas colapsables al pie de `3. Laboratorio de Hormigón`: **Clima y Evaporación** y **Durabilidad Avanzada y Verificador HAC**.
2. En **Clima**, tocá **`🔄 Traer pesos de la dosificación (1 m³)`**, completá las temperaturas de los materiales, menor dimensión del elemento y condiciones de viento/humedad ambiente para evaluar $T_{\text{mezcla}}$ y $E$.
3. En **Durabilidad / HAC**, cargá el contenido de cloruros medido, la succión capilar (`IRAM 1871`), la penetración `IRAM 1554` y los ensayos de autocompactabilidad (`Extendido`, `T50`, `IEV`, `Anillo J`, `Segregación` y `TMN`).

### 4. Casos prácticos resueltos (Verificados en `cirsoc200_24_clima_hac.js`)

- **Caso 3.8A — Balance térmico en día cálido con reemplazo por hielo en escamas y evaporación (`Cap. 5`):**
  - Mezcla de verano ($P_c=360\text{ kg}$ a $42^\circ\text{C}$, $P_{af}=760$ a $31^\circ\text{C}$, $P_{ag}=1040$ a $31^\circ\text{C}$, $P_{afs}=15$, $P_{ags}=5$, $P_a=165\text{ kg}$ a $28^\circ\text{C}$, espesor $40\text{ cm}$): sin hielo resulta $T_{\text{mezcla}} = \mathbf{31{,}57^\circ\text{C}}$ (al borde del techo de $32^\circ\text{C}$).
  - Reemplazando $45\text{ kg}$ de agua líquida por hielo en escamas ($P_a = 120\text{ kg}$, $P_h = 45\text{ kg}$): la temperatura cae **`7,36 °C`**, bajando a $T_{\text{mezcla}} = \mathbf{24{,}21^\circ\text{C}}$ (`CONFORME`).
  - Si la mezcla sin enfriar ($T_h = 31{,}57^\circ\text{C}$) se coloca con aire a $34^\circ\text{C}$, $HR = 25\%$ y viento de $28\text{ km/h}$, la Ec. 5-4 arroja $E = \mathbf{1{,}99\text{ kg/m}^2\cdot\text{h}}$ (**`RIESGO CRÍTICO`** $\ge 1{,}0$).
- **Caso 3.8B — Verificador `HAC` (`art. 9.2`) en tabique visto:**
  - Elemento `vertical_comun`, hormigón visto, extendido $= 640\text{ mm}$ (`[580–680]`), `IEV = 0`, $T_{50} = 3{,}2\text{ s}$, Anillo J $= 615\text{ mm}$ ($\Delta = \mathbf{25\text{ mm}} \le 50\text{ mm}$), segregación estática $= 6{,}5\% < 10\%$, `TMN = 19 mm` $\implies$ **`CONFORME`**. Si la muestra hubiera presentado halo severo (`IEV = 2`) o diferencia de Anillo J superior a `50 mm`, el verificador emite **`RECHAZADO`**.

### 5. Errores frecuentes y buenas prácticas

- **Descontar mal el agua del hielo en escamas:** el hielo aporta masa de agua al volumen total y al cálculo de $a/c$; cada kilogramo de hielo agregado debe restarse exactamente de $P_a$ (como en el Caso 3.8A: `165 = 120 agua + 45 hielo`).
- **Usar piedra de `TMN > 19 mm` o ignorar `IEV = 2` en `HAC`:** aun con un extendido de `650 mm`, si la columna presenta halo de pasta o `Δ Anillo J > 50 mm`, el hormigón bloqueará entre armaduras generando nidos de abeja ocultos.
