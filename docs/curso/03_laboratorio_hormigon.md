# Capítulo 3 — Laboratorio de Hormigón: Diseño de Mezclas, Volúmenes Absolutos y Huella de Carbono

**Módulo en la aplicación:** `Laboratorio de Hormigón`  
**Normativa de referencia:** `CIRSOC 200-24 / CIRSOC 201-2025 (Resolución 11/2026)` (Argentina) · `Código Estructural 2021` (`CódE-21 / UNE-EN 206`) · `ACI 211.1 / 318` (`US`) · `IRAM 1512 / 1536 / 1546 / 1554 / 1601 / 1622 / 1663 / 1666 / 1667 / 1668 / 1857 / 1871 / 1887 / 1890-1 / 1890-2 / 1893 / 50000 / 50001` · `ASTM C1064 / C1610` · `Modelo de Empaquetamiento Compresible (De Larrard LPDM / CPM)`

> [!NOTE]
> Todo lo definido en **`Proyecto y Obra`** (marco reglamentario único y trayecto/origen del hormigón), lo diagnosticado en **`Estudio de Suelos`** (agresividad química del terreno) y lo ensayado en **`Laboratorio de Áridos`** (densidades, coeficiente de aporte $C_a$, humedad equivalente, absorción $Ab$ y tamaño máximo real $D_{\max}$) converge en **`Laboratorio de Hormigón`**. La vista principal mantiene visibles únicamente los parámetros activos de diseño, cemento y el resumen compacto de los lotes vinculados, mientras agrupa en **paneles desplegables bajo demanda** las tablas completas de densidades y tamices (en solo lectura), el historial de mezclas guardadas, el asistente técnico de mezcla, la guía de aditivos y las verificaciones avanzadas `CIRSOC 200-24`.

---

## Mapa Operativo de `Laboratorio de Hormigón`

| Sección | Bloque en la Interfaz | Normativa / Método Aplicado | Qué Resuelve | Salida Principal / Trazabilidad |
| :-: | :--- | :--- | :--- | :--- |
| **3.1** | **Perfil Normativo y Exposición + Banner Geotécnico** | `CIRSOC 200-24 / 201-25` · `IRAM 50000 / 50001 / 1667 / 1668 / 1887` · `CódE-21` · `ACI 318` | Perfiles aislados `AR`, `ES` y `US`; clases `H-15` a `H-110`, Tabla 2.5 (`CL1`, `CL2`, `Q4`), techo térmico `465 kg/m³`, adiciones minerales y puente geotécnico (`Q2`) | Topes de $a/c_{\max}$, cementicio mín./máx., pulverulentos Tabla 4.4 y aire mínimo |
| **3.2** | **Cemento, Resistencia de Diseño ($f'_{cr}$), Abrams y Aire** | Ley de Abrams · `IRAM 50000 / 50001 / 1622` · art. 4.2.2.2 y Tabla 4.5 | Criterio $f'_{cr}$ (piso $s_n = 3{,}0\text{ MPa}$), Ley de Abrams por constante $K$ de cemento y penalización por aire | $a/c$ gobernante y resistencia estimada ($f'_{cm}$, $f'_c$) |
| **3.3** | **Elemento a Hormigonar y Auditoría de $D_{\max}$** | Catálogo estructural + auditoría geométrica | Perfil de clase mínima (`H8`–`H35`), aditivos sugeridos y lectura automática de $D_{\max}$ desde los áridos activos | Bloqueo preventivo contra atoramiento entre armaduras |
| **3.4** | **Esqueleto Granular (2, 3 o 4 Áridos)** | 6 métodos clásicos y de empaquetamiento · `IRAM 1512` | Proporcionamiento por **Bolomey**, **Fuller**, **De la Peña**, **ACI 211.1**, **De Larrard (CPM)** y **Manual**; serie dinámica `ASTM` / `UNE` | Fracciones óptimas, $MF_{\text{comb}}$, `MPT`, `MFP` y compacidad $\gamma$ |
| **3.5** | **Demanda de Agua, Aditivos y Cierre Volumétrico** | Ábaco de agua · `IRAM 1601 / 1663` · volúmenes absolutos | Interpolación en tabla base de agua, aditivos químicos a ancho completo (`100 %`) y cierre estricto en $1.000{,}0\text{ L/m}^3$ | Receta seca, $\rho_{\text{teór}}$ normalizada a $1\text{ m}^3$ y unidad explícita `L`/`m³` |
| **3.6** | **Corrección Higrométrica de Obra y Balanza** | Balance de humedad y absorción | Conversión de masas secas a cargas húmedas de balanza (`kg/m³` o `%`) y descuento de agua libre superficial | Agua neta a cargar en hormigonera ($W_{\text{neta}}$) |
| **3.7** | **Huella de Carbono Viva, Historial y Memoria Imprimible** | `IRAM 50000 / 50001` · `35.755 EPD` (A1–A3) | GWP A1–A3 coherente con el cemento de diseño frente a `35.755 EPD`, transporte `A4`, historial desplegable con archivo de respaldo local y Memoria de Cálculo mediante el botón contextual de impresión A4 | Semáforo `P20/P50/P80`, enlace directo y PDF sin exigir registro |
| **3.8** | **Clima, Durabilidad Avanzada y HAC** *(solo `AR`)* | `CIRSOC 200-24` Cap. 2, 4, 5, 9 · `IRAM 1893 / ASTM C1064` · `IRAM 1871 / 1554 / 1887 / 1890-1 / 1890-2` | Balance térmico Ecs. 5-1/5-2 (con/sin hielo), evaporación Ec. 5-4, cloruros Tabla 2.6, succión `IRAM 1871`, penetración `IRAM 1554`, consistencia y verificador `HAC` art. 9.2 | Temperatura fresca, riesgo de fisuración plástica y conformidad `HAC` |

---

## 3.1 Perfiles Normativos Aislados (`CIRSOC 200-24 / 201-25` vs. `Código Estructural 2021` vs. `ACI 318`) y Puente desde Geotecnia

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Dosificar un hormigón mirando únicamente la resistencia a los 28 días ("quiero un H-30") ofrece una visión incompleta del desempeño real en servicio. Dos elementos con idéntica resistencia mecánica pueden envejecer de forma opuesta según dónde trabajen: una viga interior seca dura décadas con un cemento moderado y relación $a/c = 0{,}60$, mientras que una zapata en contacto con suelo sulfatado o un muelle expuesto a sales marinas requiere restringir su permeabilidad capilar ($a/c \le 0{,}45$), su contenido mínimo de ligante y el tipo de cemento para conservar su durabilidad.

En **`Laboratorio de Hormigón`**, la normativa se hereda directamente del **marco reglamentario único** definido en **`Proyecto y Obra`** (visible en la tira superior compacta junto al estado de autoguardado continuo y al menú **`Historial ▾`**), ocultando automáticamente los bloques exclusivos de otras jurisdicciones:

- **`AR` — `CIRSOC 200-24 / CIRSOC 201-2025` (Resolución 11/2026 — tamices `IRAM / ASTM`):** adopta las clases resistentes `H-15` (hormigón simple) y `H-20` a `H-110` (Tabla 2.8), las **14 clases de exposición** de **Tabla 2.5** (`A1–A3`, `CL1–CL2`, `M1–M3`, `C1–C2`, `Q1–Q4`) diferenciadas por tipo estructural (`Simple / Armado / Pretensado`), cementos `IRAM 50000` (uso general), **`IRAM 50001`** (propiedades especiales: `ARI`, `ARS`, `MRS`, `BCH`, `RRAA`) y `LC3`, adiciones minerales (**`IRAM 1667`**: escoria granulada de alto horno; **`IRAM 1668`**: puzolanas y cenizas volantes), criterio de durabilidad y vida útil en ambiente agresivo (**`IRAM 1887`**), y el módulo exclusivo de **Clima, Durabilidad Avanzada y HAC**.
- **`ES` — `Código Estructural 2021` (`CódE-21 / UNE-EN` — tamices `UNE / ISO`):** permite marcar **varias clases de exposición simultáneas** (`XC4 + XD3 + XF2`), aplica la envolvente más estricta y vigila límites adicionales (`500 kg/m³`, tope de aditivos/adiciones y merma de $2{,}5\%$ en fresco).
- **`US` — `ACI 211.1 / ACI 318` (tamices `ASTM`):** expresa las clases en `psi` y mapea los requisitos de durabilidad equivalente sobre familias de cemento `ASTM C150/C595` (`Type I/II`, `Type IL`, `Type IS`, etc.).

Además, si previamente cargaste un ensayo geotécnico en **`Estudio de Suelos`** que detectó **terreno salino o sulfatado agresivo**, al ingresar a **`Laboratorio de Hormigón`** aparece un banner de alerta conectado en vivo con el diagnóstico geotécnico para trasladar los requisitos de durabilidad en un solo clic.

### 2. El motor matemático y normativo (Nivel Ingeniería)

La aplicación impone **aislamiento estricto de perfiles** (bloqueo automático por inconsistencia física si se mezclan criterios de distintos países) e integra todas las especificaciones vigentes del **`CIRSOC 200-24 / 201-25`**.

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

![Figura 3.1 — Mecanismos de ataque ambiental al hormigón (CIRSOC 201 / IRAM 1887: carbonatación, cloruros, sulfatos y hielo-deshielo) y control mediante relación a/c máxima, recubrimiento y aire incorporado](assets/cap03_exposicion_durabilidad_cirsoc201.svg)

#### Perfil `CódE-21` (Código Estructural 2021 — Clases de Exposición y Límites)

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

Además, el perfil `CódE-21` vigila tres topes normativos y el cierre volumétrico exacto:
- **Cemento máximo recomendado:** `500 kg/m³`.
- **Aditivos químicos totales:** `<= 5,0 %` sobre masa de cemento.
- **Adiciones minerales totales:** `<= 20,0 %` (`humo de sílice <= 10,0 %`).
- **Cierre volumétrico absoluto:** `1.000,0 L/m³` exacto con el volumen de aire descontado explícitamente en el balance de áridos.

#### Puente automático desde `Estudio de Suelos`

El banner de agresividad geotécnica se sincroniza automáticamente con el contexto guardado desde **`Estudio de Suelos`**. Al pulsar **`🛡️ Aplicar criterios de durabilidad`**, aplica sobre el módulo de Hormigón: exposición **`Q2`**, tope **`a/c <= 0,45`** y resistencia mínima **`H-35` (`35 MPa`)** según **`CIRSOC 200-24 Tabla 2.5`** *(con `C_min = 280 kg/m³`)*, recordando seleccionar cemento `ARS` o `MRS`.

### 3. Paso a paso en la app

1. Confirmá en la barra superior el **marco reglamentario único del proyecto** definido en **`Proyecto y Obra`** (**`AR` · `CIRSOC 200-24 / 201-25`**, **`ES` · `Código Estructural 2021 / CódE-21`** o **`US` · `ACI 318 / ASTM`**).
2. Bajo **`AR`**, elegí la clase única `A1–Q4` (incl. `CL1`, `CL2`, `M3`, `Q4`) en **Clase de exposición**; bajo **`ES` (`CódE-21`)**, tildá una o varias casillas combinables (`X0–XM3`) con cierre volumétrico exacto en `1.000,0 L/m³`; bajo **`US` (`ACI 318 / ASTM`)**, trabajá en diseño volumétrico `ACI 211.1 / 318` (unidades SI + equivalencia `psi`).
3. Si el banner geotécnico alerta sobre un suelo salino o agresivo detectado en **`Estudio de Suelos`**, hacé clic en **`🛡️ Aplicar criterios de durabilidad`** antes de seguir con los áridos.
4. En la vista principal permanecen a la vista el cemento, los parámetros activos de diseño y el resumen de cada lote de árido vinculado; desplegá bajo demanda los paneles de **tablas completas de densidades y tamices (solo lectura)**, **historial de mezclas guardadas**, **asistente técnico de mezcla**, **guía de aditivos** y **verificaciones avanzadas `CIRSOC 200-24`** cuando necesites inspeccionarlos.

### 4. Caso práctico resuelto (Verificado con el motor normativo)

Comparamos las exigencias normativas frente a un diseño inicialmente poco exigente:

1. **Caso 3.1A — `CIRSOC 200-24 / 201-25` (Tabla 2.5) con puente geotécnico (`Q2`, objetivo inicial `30,0 MPa`):**
   - $(a/c)_{\max} = 0{,}45$, $C_{\min} = 280{,}0\text{ kg/m}^3$, $f'_{c,\min} = 35{,}0\text{ MPa}$, aire mínimo $= 1{,}0\;\%$.
   - Si el operador intentó cargar `a/c = 0,55`, el cálculo recorta automáticamente la relación efectiva a **`0,45`** y emite la advertencia normativa de ajuste por exposición `Q2`.
   - *Nota de consistencia `H-30 / Q2`:* en la traza histórica de este libro aparece la etiqueta `H-30 / Q2`, aunque la **Tabla 2.5 vigente de CIRSOC 200-24** exige `f'_c >= 35 MPa` (`H-35`) y `280 kg/m³`. En la práctica, la receta resuelta con `a/c = 0,45` y `CPC40` (`Bolomey`) entrega $f'_{cm} = 43{,}98\text{ MPa}$ ($f'_c$ estimado $= 37{,}38\text{ MPa} \ge 35\text{ MPa}$) y $C \ge 406\text{ kg/m}^3 \ge 280\text{ kg/m}^3$, satisfaciendo ambos requisitos.
2. **Caso 3.1B — `CódE-21` multi-exposición (`XC4`, `XD3`, `XF2`, objetivo `35,0 MPa`):**
   - Entre `XC4` (`0,55 / 300`), `XD3` (`0,50 / 325`) y `XF2` (`0,55 / 300 / aire 4,5%`), la envolvente combinada impone:
     **$(a/c)_{\max} = 0{,}50$**, **$C_{\min} = 325{,}0\text{ kg/m}^3$**, **$C_{\max} = 500{,}0\text{ kg/m}^3$**, **$f_{ck,\min} = 30{,}0\text{ MPa}$**, **aire mínimo $= 4{,}5\;\%$**.
   - Si el usuario deja el aire en `1,5 %`, la aplicación emite la alerta explícita: *"Contenido de aire (1,5 %) inferior al mínimo normativo (4,5 %) para XC4, XD3, XF2"*.

### 5. Claves operativas y buenas prácticas de mejora

- **Priorizar siempre $(a/c)_{\max}$ por durabilidad junto con $f'_c$:** aun cuando un cemento de alta resistencia inicial (`CPN50`) alcance `30 MPa` con `a/c = 0,60`, en un ambiente `Q2` o `M1` conviene sostener el tope $(a/c)_{\max} = 0{,}45$ para reducir la porosidad frente a sulfatos o cloruros.
- **Usar lotes con la misma serie de tamices que el perfil activo:** al trabajar bajo `CódE-21` conviene vincular lotes ensayados en la serie `UNE/ISO` dentro de **`Laboratorio de Áridos`** para que el Módulo de Finura y las curvas de referencia compartan aberturas consistentes.

---

## 3.2 Resistencia Estadística ($f'_{cm}$), Ley de Abrams y Penalización por Aire Incorporado

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

La **resistencia especificada ($f'_c$ o $f_{ck}$)** que figura en los planos estructurales es un cuantil bajo (usualmente el 5 % o 10 % inferior): casi todas las probetas deben superarla. Como las materias primas, la humedad y la balanza de planta oscilan todos los días, no podés diseñar la mezcla exactamente para `30 MPa` promedio; tenés que apuntar a una **resistencia media requerida ($f'_{cm}$)** más alta para absorber la dispersión estadística de obra.

Para transformar esa resistencia media objetivo en una relación agua/cemento ($a/c$), el motor aplica la **Ley de Abrams** parametrizada por el coeficiente $K$ de cada categoría resistente de cemento (`CPC30`, `CPC40`, `CPN50`, `LC3`), descontando además la pérdida de resistencia que produce el **aire incorporado** (necesario en climas de hielo-deshielo, pero mecánicamente equivalente a micro-poros sin capacidad portante).

### 2. El motor matemático y normativo (Nivel Ingeniería)

El cálculo aplica exactamente los siguientes pasos a partir de la categoría de cemento, la relación $a/c$, el contenido de aire y el desvío estándar ($S = 4{,}0\text{ MPa}$ por defecto):

1. **Constantes de cemento de fábrica:**
   - `CPC30`: $K = 75{,}0$
   - `CPC40`: $K = 96{,}0$
   - `CPN50`: $K = 120{,}0$
   - `LC3` (cemento ternario de arcilla calcinada y caliza): $K = 85{,}0$

2. **Margen estadístico de dosificación ($S = 4{,}0\text{ MPa}$ por defecto) y criterio normativo `CIRSOC 200-24` ($f'_{cr}$, art. 4.2.2.2 y Tabla 4.5):**
   - En el balance estándar de Abrams del dosificador: $f'_{cm} = f'_c + 1{,}65 \cdot S = f'_c + 6{,}60\text{ MPa}$.
   - Para la determinación formal de la **resistencia media de diseño $f'_{cr}$** según **`CIRSOC 200-24`**:
     - **Cuando se conoce el desvío estándar muestral $s_n$ (art. 4.2.2.3):** rige siempre el piso mínimo **$s_n \ge 3{,}0\text{ MPa}$** y la mayor de dos ecuaciones según modo y clase:
       - **Modo 1 ($f'_c \le 35\text{ MPa}$):** $f'_{cr} = \max\!\bigl(f'_c + 1{,}34\,s_n,\; f'_c + 2{,}33\,s_n - 3{,}5\bigr)$.
       - **Modo 1 ($f'_c > 35\text{ MPa}$):** $f'_{cr} = \max\!\bigl(f'_c + 1{,}34\,s_n,\; 0{,}90\,f'_c + 2{,}33\,s_n\bigr)$.
       - **Modo 2:** $f'_{cr} = \max\!\bigl(f'_c + 5{,}0 + 1{,}34\,s_n,\; f'_c + 2{,}33\,s_n\bigr)$.
     - **Cuando no se dispone de registros suficientes para calcular $s_n$ (Tabla 4.5):** $f'_{cr} = f'_c + 7{,}0\text{ MPa}$ si $f'_c \le 20\text{ MPa}$; $f'_{cr} = f'_c + 8{,}5\text{ MPa}$ si $20 < f'_c \le 35\text{ MPa}$; y $f'_{cr} = f'_c + 10{,}0\text{ MPa}$ si $f'_c > 35\text{ MPa}$.

3. **Factor de penalización por aire ocluido/incorporado:**
   $$C_{\text{aire}} = \max\!\bigl(0{,}40,\; 1{,}0 - 0{,}05 \cdot \max(0,\; \text{Aire}\% - 1{,}5)\bigr)$$
   Hasta el `1,5 %` de aire natural atrapado no hay penalización ($C_{\text{aire}} = 1{,}00$). Por cada `1 %` adicional de aire incorporado se pierde aproximadamente un **`5 %`** de resistencia (con piso duro `0,40` ante contenidos extremos).

4. **Ley exponencial de Abrams invertida y resistencia característica estimada:**
   $$f'_{cm} = \frac{K}{8{,}5^{(a/c)}} \cdot 1{,}20 \cdot C_{\text{aire}}, \qquad f'_c = \max\!\bigl(0,\; f'_{cm} - 1{,}65 \cdot S\bigr)$$

**Validación física automática (bloqueo por inconsistencia física):**
- Relación $a/c$ objetivo $\in [0{,}20,\, 1{,}20]$ *(evita valores fuera de rango real)*.
- Aire incorporado $\in [0{,}0,\, 25{,}0]\;\%$.
- Resistencia especificada $f'_c \in (0{,}0,\, 120{,}0]\;\text{MPa}$.

> [!TIP]
> **¿Por qué no hay un deslizador libre para "corregir $K$" dentro de `Laboratorio de Hormigón`?** Cambiar la constante $K$ del cemento a partir de un único ensayo aislado suele enmascarar errores de curado, humedad de áridos o dispersión de prensa. En HormigónIA, el `Laboratorio de Hormigón` usa los valores calibrados de fábrica (`75 / 96 / 120 / 85`), mientras que la **calibración estadística de planta por regresión OLS** (exigiendo un mínimo real de roturas y múltiples relaciones $a/c$) vive de forma separada en **`Optimización y Carbono`**.

![Curvas de la Ley de Abrams por cemento y penalización por aire incorporado](assets/cap03_ley_abrams_cementos_aire.png)

### 3. Paso a paso en la app

1. Seleccioná la categoría resistente de cemento (`CPC30`, `CPC40`, `CPN50` o `LC3`) y la clase o resistencia especificada ($f'_c$) en MPa.
2. Verificá en el bloque de parámetros de diseño si la relación $a/c$ la fija automáticamente la tabla de Abrams/durabilidad o si ingresás un ajuste fino dentro de `[0,20, 1,20]`.
3. Indicá el porcentaje de aire esperado (por ejemplo, `1,5 %` en hormigón convencional o `4,5`–`6,0 %` si hay ciclos de congelación).

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

Evaluando la Ley de Abrams a una relación fija de diseño **$a/c = 0{,}45$** (tope `Q2`) y desviación estándar $S = 4{,}0\text{ MPa}$:

| Escenario Evaluado | Cemento ($K$) | Aire (%) | Factor $C_{\text{aire}}$ | $f'_{cm}$ Teórica (MPa) | $f'_c$ Estimada (MPa) | ¿Alcanza H-30 (`>= 30 MPa`)? |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Base `CPC30`, aire natural | `CPC30` (`75`) | `1,5 %` | `1,000` | `34,36` | `27,76` | **No** (falta $2{,}24\text{ MPa}$) |
| **Caso Base `CPC40`, aire natural** | **`CPC40` (`96`)** | **`1,5 %`** | **`1,000`** | **`43,98`** | **`37,38`** | **Sí** (margen $+7{,}38\text{ MPa}$) |
| Alternativa ecológica `LC3` | `LC3` (`85`) | `1,5 %` | `1,000` | `38,94` | `32,34` | **Sí** (cumple `H-30`) |
| Alta resistencia `CPN50` | `CPN50` (`120`) | `1,5 %` | `1,000` | `54,97` | `48,37` | **Sí** (sobra para `H-45`) |
| `CPC40` con aire `XF2/XF4` | `CPC40` (`96`) | `4,5 %` | `0,850` | `37,38` | `30,78` | **Sí** (justo en el límite) |
| `CPC40` con aire `C1` | `CPC40` (`96`) | `5,0 %` | `0,825` | `36,28` | `29,68` | **No** (`-0,32 MPa`) |
| `CPC40` con aire `C2` | `CPC40` (`96`) | `6,0 %` | `0,775` | `34,08` | `27,48` | **No** (exige bajar $a/c$ o pasar a `CPN50`) |

### 5. Claves operativas y buenas prácticas de mejora

- **Compensar la relación $a/c$ al incorporar aire:** como ilustra el Panel B del gráfico, llevar `CPC40` a `6,0 %` de aire manteniendo $a/c = 0{,}45$ reduce $f'_c$ de `37,38 MPa` a `27,48 MPa`. Cuando un ambiente `C1`, `C2`, `XF2` o `XF4` requiera aire incorporado, ajustar $a/c$ (apoyándose en un superplastificante) o elevar la categoría de cemento permite sostener la resistencia objetivo.
- **Asegurar dispersión química y trabajabilidad bajo $a/c = 0{,}30$:** en mezclas muy densas, verificar el aporte de un superplastificante de alto rango en pastón piloto garantiza una hidratación uniforme y una compactación adecuada en obra.

---

## 3.3 Elementos Estructurales Predefinidos y Auditoría Automática de $D_{\max}$

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una mezcla perfectamente resistente en probeta puede fracasar en el encofrado si las piedras más grandes quedan atascadas sobre la parrilla de acero superior, actuando como un filtro que deja pasar solo lechada y forma **nidos de abeja** (oquedades estructurales) en la parte inferior de columnas, tabiques o pilotes.

Para evitar ese riesgo humano, HormigónIA adopta dos reglas clave:
1. El campo **Tamaño Máximo Nominal $D_{\max}$** es de **solo lectura (`Auto`)**: no se inventa manualmente, sino que la app lo calcula al vuelo desde el tamizado real de los lotes de áridos activos cargados desde **`Laboratorio de Áridos`**.
2. Al seleccionar un **Elemento a Hormigonar**, la app aplica automáticamente su resistencia mínima recomendada, sugiere los aditivos típicos de colocación (por ejemplo, superplastificante + humo de sílice en columnas de alta resistencia) y **audita en vivo si el $D_{\max}$ real de tus áridos excede el límite geométrico de la pieza**.

### 2. El motor matemático y normativo (Nivel Ingeniería)

En obra, el tamaño máximo nominal $D_{\max}$ debe cumplir simultáneamente tres restricciones geométricas reglamentarias (`CIRSOC 200-24 / 201-25` / `CódE-21`):
- $D_{\max} \le \frac{1}{5}$ de la menor dimensión entre caras internas del encofrado.
- $D_{\max} \le \frac{1}{3}$ del espesor de la losa.
- $D_{\max} \le \frac{3}{4}$ (o $\le 0{,}8$ según norma) de la separación horizontal libre entre barras de armadura o entre barras y encofrado.

#### Catálogo completo de Elementos Estructurales

| Elemento Seleccionable | Clase Mínima | Límite Geométrico $D_{\max}$ | Aditivos Sugeridos |
| :--- | :---: | :---: | :--- |
| **Fundaciones / Pilotes** | `H25` | `19,0 mm` | Auxiliar de bombeo (`0,50 %`) |
| **Bases / Zapatas directas** | `H25` | `37,5 mm` | Hidrófugo (`2,00 %`) |
| **Vigas y losas convencionales** | `H21` | `25,0 mm` | Plastificante (`0,65 %`) |
| **Muros y tabiques delgados** | `H25` | `19,0 mm` | Superplastificante (`0,60 %`) |
| **Columnas densamente armadas** | `H30` | `19,0 mm` | Superplastificante (`0,70 %`) + Humo de sílice (`8,00 %`) |
| **Calzadas y pavimentos viales** | `H30` | `37,5 mm` | Incorporador de aire (`0,10 %`) + Plastificante (`0,50 %`) |
| **Pisos industriales llaneados** | `H25` | `25,0 mm` | Auxiliar de bombeo (`0,50 %`) |
| **Hormigón proyectado / shotcrete** | `H25` | **`9,5 mm`** | Acelerante de fragüe (`1,50 %`) |
| **Hormigonado invernal** | `H25` | `25,0 mm` | Acelerante de clima frío (`2,00 %`) |
| **Hormigonado estival** | `H25` | `25,0 mm` | Retardador de fragüe (`0,35 %`) |
| **Puentes y obras de arte** | **`H35`** | `25,0 mm` | Humo de sílice (`8,00 %`) + Superplastificante (`0,75 %`) |
| **Rellenos / hormigón pobre** | `H8` | `37,5 mm` | *(sin aditivos por defecto)* |
| **Diseño libre / Personalizado** | `H8` | `37,5 mm` | *(conserva o limpia sin imponer tope de elemento)* |

**Regla de auditoría automática:** cuando el $D_{\max}$ real calculado a partir de la curva granulométrica de tus áridos activos cumple:
$$D_{\max,\text{real}} > D_{\max,\text{límite}} + 0{,}1\text{ mm}$$
la interfaz mantiene visible el valor real y dispara una alerta de incompatibilidad física advirtiéndote sobre **atoramiento entre armaduras y nidos de abeja**, sin maquillar nunca el diámetro real hacia abajo.

![Viñeta: Selección del tamaño máximo nominal del árido grueso según el espaciamiento entre armaduras](assets/vineta_03_dmax_armaduras.png)

### 3. Paso a paso en la app

1. Antes de elegir el elemento, vinculá tus lotes de arena y piedra en la sección de áridos usando **`Abrir / Seleccionar Lotes Guardados`**. Observá cómo el **Tamaño Máximo Nominal ($D_{\max}$)** se rellena automáticamente (`Auto`).
2. Elegí el tipo de pieza en **Elemento a Hormigonar**. La app ajusta la clase mínima (si estaba por debajo) y sugiere los aditivos base del catálogo.
3. Si necesitás libertad total (por ejemplo, una probeta de investigación o un diseño fuera de catálogo), seleccioná **`Personalizado`** para desactivar las restricciones automáticas del elemento.

### 4. Caso práctico resuelto (Verificado sobre las reglas de la app)

Supongamos que cargás desde **`Laboratorio de Áridos`** un juego de 3 fracciones cuya grava gruesa `12–20 mm` tiene `92 %` pasante en `19,0 mm` y `100 %` en `37,5 mm`, resultando un **$D_{\max} = 19{,}0\text{ mm}$**:
- Al elegir **Columnas densamente armadas** (límite $D_{\max} = 19{,}0\text{ mm}$, clase mín. `H30`): $19{,}0 \le 19{,}0 + 0{,}1\text{ mm}$ $\implies$ **Compatible** (`0` alertas de $D_{\max}$).
- Si luego activás **4 áridos** sumando un canto rodado **Grava 2** con $D_{\max} = 37{,}5\text{ mm}$ manteniendo **Columnas densamente armadas**: el sistema detecta `37,5 > 19,1 mm` y enciende inmediatamente la alerta de incompatibilidad geométrica. Si cambiás a **Bases / Zapatas directas** o **Calzadas y pavimentos viales** (límite $D_{\max} = 37{,}5\text{ mm}$), la alerta desaparece porque la geometría de la pieza admite ese tamaño.

### 5. Claves operativas y buenas prácticas de mejora

- **Ajustar el `TMN` al equipo de proyección en hormigón proyectado (`shotcrete`):** trabajar con árido grueso hasta `9,5 mm` reduce el rebote y favorece una colocación fluida por boquillas y cañerías.
- **Adoptar siempre el mayor requisito entre elemento y exposición:** cuando una zapata (`fund_directas`, mín. `H25`) se apoya sobre un suelo con sulfatos `Q2` o `XA2`, aplicar la envolvente de exposición (`H30` / `H35`) garantiza simultáneamente desempeño estructural y durabilidad.

---

## 3.4 Diseño del Esqueleto Granular: Los 6 Métodos del Motor (2, 3 y 4 Áridos)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una vez definida la pasta (agua, cemento y aire), tenés que decidir **en qué proporción mezclar tus 2, 3 o 4 lotes de áridos** (`arena`, `gravilla`, `grava`, `grava2`) para lograr dos objetivos opuestos:
- Si falta arena (mezcla pedregosa), el hormigón queda áspero, segrega durante el vibrado y deja huecos.
- Si sobra arena (mezcla sobrearenada), la enorme superficie específica de los granos finos dispara la demanda de agua y exige más cemento para sostener la misma relación $a/c$.

**`Laboratorio de Hormigón`** implementa **6 métodos de cálculo**: tres basados en **curvas granulométricas ideales continuas** (`Bolomey`, `Fuller`, `De la Peña`), uno normativo clásico de **volumen aparente de grueso** (`ACI 211.1`), un modelo físico avanzado de **empaquetamiento de partículas** (`De Larrard LPDM / CPM`) y el modo **`Manual`** para reproducir fórmulas preexistentes de planta.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### Selección dinámica de la serie de Módulos de Finura

El cálculo determina automáticamente la serie de tamices según la normativa activa o las aberturas cargadas, evitando incompatibilidades al trabajar con series europeas:
- **`ASTM / IRAM / ACI`:** $[75{,}0,\; 37{,}5,\; 19{,}0,\; 9{,}5,\; 4{,}75,\; 2{,}36,\; 1{,}18,\; 0{,}60,\; 0{,}30,\; 0{,}15]\text{ mm}$.
- **`UNE / ISO`:** $[63{,}0,\; 31{,}5,\; 16{,}0,\; 8{,}0,\; 4{,}0,\; 2{,}0,\; 1{,}0,\; 0{,}50,\; 0{,}25,\; 0{,}125]\text{ mm}$.

En cualquiera de las dos series: $MF = \frac{1}{100}\sum_{k} (100 - P_k)$.

#### A. Métodos por Curva Ideal (`Bolomey`, `Fuller`, `De la Peña`)

Todos calculan primero la curva pasante teórica $P_{\text{ideal}}(d)$ para cada tamiz $d \le D$:
- **Bolomey:** $P(d) = A + (100 - A)\sqrt{\frac{d}{D}}$, donde el parámetro de trabajabilidad $A \in [0,\, 50]$ (típicamente `10–12` para vibrado con árido rodado o triturado según consistencia, incorporando el aporte de finos/cemento en la curva).
- **Fuller:** $P(d) = 100\sqrt{\frac{d}{D}}$.
- **De la Peña:** $P(d) = A + (100 - A)\left(\frac{d}{D}\right)^{0{,}40}$ (curva más rica en finos, útil en bombeo o mezclas plásticas).

Luego igualan el $MF$ combinado al $MF$ de la curva ideal:
- **2 áridos:** $x_{\text{arena}} = \text{clip}_{[0,1]}\!\left(\frac{MF_{\text{ideal}}(D) - MF_{\text{g}}}{MF_{\text{a}} - MF_{\text{g}}}\right)$.
- **3 áridos (en cascada mediante tamiz de corte $d_{\text{corte}}$):** primero separa la grava gruesa `G` contra la curva ideal en $D$ y $d_{\text{corte}}$, y luego reparte el resto entre arena `a` y gravilla `g` igualando $MF_{\text{ideal}}(d_{\text{corte}})$.
- **4 áridos:** combina primero las 3 fracciones gruesas según sus pesos relativos iniciales y optimiza $x_{\text{arena}}$ para igualar $MF_{\text{ideal}}(D)$.

#### B. Método `ACI 211.1`

Interpola bilinealmente el volumen aparente de agregado grueso seco compactado $v_{\text{grueso}} = f(D_{\max},\; MF_{\text{arena}})$ para $D \in [9{,}5..37{,}5]\text{ mm}$ y $MF_{\text{arena}} \in [2{,}4..3{,}0]$, y obtiene su volumen absoluto real $V_{s,\text{grueso}} = v_{\text{grueso}} \cdot C_{a,\text{grueso\_eff}}$ (usando el coeficiente de aporte de la gravilla en 2 áridos o el promedio ponderado en 3–4 áridos). Luego ejecuta **4 iteraciones de punto fijo** acoplando $MF_{\text{comb}} \to \text{demanda de agua} \to \text{cemento} \to V_{s,\text{agg}} \to x_{\text{arena}} = \frac{V_{s,\text{agg}} - V_{s,\text{grueso}}}{V_{s,\text{agg}}}$.

#### C. Modelo de Empaquetamiento Compresible de De Larrard (`LPDM / CPM`)

A diferencia de las parábolas empíricas, el modelo de François de Larrard modela la física geométrica real de granos de distintos tamaños conviviendo en el mismo volumen:

1. **Diámetro representativo por clase granulométrica:** $d_i = \sqrt{d_{\text{sup},i} \cdot d_{\text{inf},i}}$ con compacidad intrínseca de referencia $\alpha = 0{,}58$.
2. **Efecto de aflojamiento (*loosening effect*):** los granos finos se meten entre los gruesos pero los separan si son demasiado grandes respecto al hueco:
   $$a(z) = 0{,}7(1 - z) + 0{,}3(1 - z)^{12}, \qquad z = \frac{d_i}{d_j} \in [0, 1]$$
3. **Efecto pared (*wall effect*):** los granos gruesos interrumpen el empaquetamiento compacto de los finos contra su superficie:
   $$b(z) = (1 - z)^{1{,}3}, \qquad z = \frac{d_j}{d_i} \in [0, 1]$$
4. **Compacidad virtual cuando la clase $i$ es dominante:**
   $$c_i = \frac{\alpha}{1 - \sum_{j < i} y_j\, a\!\left(\frac{d_i}{d_j}\right) - (1 - \alpha)\sum_{j > i} y_j\, b\!\left(\frac{d_j}{d_i}\right)}, \qquad \gamma = \min_i c_i$$

El procedimiento combina `gravilla`, `grava` y (si hay 4 áridos) **`grava 2`**, barre la proporción de arena de `0 %` a `100 %` en pasos de `2 %`, y elige la proporción de arena que **maximiza la compacidad virtual $\gamma$** (mínimo volumen de huecos intergranulares).

#### D. Indicadores Microestructurales (`MPT` y `MFP`) calculados en todos los métodos

Para cualquier mezcla diseñada (incluso en `Bolomey`, `ACI` o `Manual`), la aplicación calcula dos métricas físicas de De Larrard:
- **Espesor Máximo de Pasta (`MPT`, mm):** distancia promedio entre los granos más gruesos de árido; si `MPT` es demasiado pequeño hay riesgo de fisuración autógena o trabazón, y si es excesivo indica sobreconsumo de pasta:
  $$\text{MPT} = D_{\max}\left[\left(\frac{\gamma}{g}\right)^{1/3} - 1\right], \qquad g = \frac{V_{s,\text{agg}}}{V_{\text{m}^3}}$$
- **Porosidad Final de la Matriz (`MFP`, %):** fracción de poros capilares y aire respecto al volumen de pasta ($1 - g$):
  $$\text{MFP} = \frac{0{,}23 \cdot v_w + v_a}{1 - g} \times 100\;[\%]$$

#### E. Modo `Manual` (validación física automática)

Usa directamente las fracciones indicadas por el usuario y aplica bloqueo por inconsistencia física si la suma de proporciones supera `1,0` (`100 %`) o es $\le 0$.

![Comparativa de curvas granulométricas y curva de compacidad CPM de De Larrard](assets/cap03_esqueleto_granular_cpm_bolomey.png)

### 3. Paso a paso en la app

1. Elegí **Cantidad de Áridos** (`2`, `3` o `4` fracciones) en el selector principal.
2. En **Método de Diseño**, seleccioná **`Bolomey`**, **`Fuller`**, **`De la Peña`**, **`ACI 211.1`**, **`De Larrard (CPM)`** o **`Manual`**.
3. Si elegís `Bolomey` o `De la Peña`, ajustá el parámetro de trabajabilidad $A \in [0, 50]$; con 3 áridos definí el **tamiz de corte** entre gravilla y grava. Observá en vivo la **Curva Granulométrica Combinada** y la **Curva de Compacidad $\gamma$**.

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

Comparación exacta sobre el mismo Caso Base (`CIRSOC 200-24 / 201-25`, `Q2`, `H-30`, `CPC40`, $a/c = 0{,}45$, Aire `1,5 %`, PCE `0,8 %`, asentamiento objetivo `10 cm`, 3 áridos `ASTM`, tamiz de corte `9,5 mm`, $D = 19\text{ mm}$):

| Método | Arena / Gravilla / Grava (%) | $MF_{\text{comb}}$ | Agua Diseño ($\text{L/m}^3$) | Cemento ($\text{kg/m}^3$) | `MPT` (mm) | `MFP` (%) | $\rho_{\text{teór}}$ ($\text{kg/m}^3$) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Bolomey ($A=12$)** | `67,83 / 9,57 / 22,60` | `4,22` | `182,85` | `406,32` | `1,24` | `16,92` | `2.349,39` |
| **Fuller** | `50,47 / 19,95 / 29,57` | `4,80` | `169,99` | `377,77` | `0,63` | `17,20` | `2.373,60` |
| **De la Peña ($A=12$)** | `80,79 / 0,00 / 19,21` | `3,81` | `193,44` | `429,87` | `1,67` | `16,71` | `2.329,76` |
| **ACI 211.1** | `49,61 / 25,20 / 25,20` | `4,78` | `170,40` | `378,67` | `0,66` | `17,19` | `2.374,22` |
| **De Larrard (3 áridos)** | `76,00 / 12,00 / 12,00` | `3,88` | `191,41` | `425,35` | `1,53` | `16,75` | `2.335,86` |

**Caso adicional — `De Larrard` con 4 áridos** (sumando `grava 2` $19\text{–}37{,}5\text{ mm}$ con $D_{\max} = 37{,}5\text{ mm}$):
- Proporciones óptimas: **Arena `74,00 %`** (`1.282,76 kg`) · **Gravilla `9,75 %`** (`172,70 kg`) · **Grava `9,75 %`** (`170,82 kg`) · **Grava 2 `6,50 %`** (`115,35 kg`).
- Compacidad máxima hallada: **$\gamma_{\max} = 0{,}8389$**, $MF_{\text{comb}} = 4{,}04$, Agua = `186,89 L/m³`, Cemento = `415,32 kg/m³`, **`MPT = 3,21 mm`**, **`MFP = 16,84 %`**, $\rho_{\text{teór}} = 2.343{,}85\text{ kg/m}^3$.

### 5. Claves operativas y buenas prácticas de mejora

- **Evaluar cohesión y bombeabilidad junto con el consumo de cemento:** `Fuller` y `ACI` optimizan el ligante (`~378 kg/m³`) acercando la arena a `50 %` ($MF \approx 4{,}8$), mientras que `Bolomey` ($A=12$) o `Larrard` aportan mayor cohesión de mortero con `28–47 kg/m³` adicionales; elegir el método según el sistema de colocación equilibra economía y terminación.
- **Definir proporciones gruesas iniciales coherentes con 4 áridos en Larrard:** dado que el método conserva la razón relativa entre fracciones gruesas al buscar el óptimo de arena, asignar valores positivos a las dos fracciones de grava permite converger en el primer cálculo.

---

## 3.5 Demanda de Agua (`Ábaco 1`), Aditivos y Cierre por Volúmenes Absolutos ($1.000{,}0\text{ L/m}^3$)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una receta de hormigón es una ecuación de volumen cerrado: un metro cúbico real en el molde mide exactamente **$1.000\text{ litros}$** (donde el volumen de aire incorporado o atrapado se descuenta explícitamente dentro de ese mismo balance en todos los perfiles normativos). Si subestimás el agua necesaria para mojar los granos, la mezcladora entrega una masa seca imposible de colocar; si te pasás de volumen de pasta sin recalcular los áridos, el camión trae $1{,}05\text{ m}^3$ por cada metro cúbico facturado o el encofrado queda corto.

El motor resuelve primero cuánta agua exige tu combinación granular para el asentamiento deseado, aplica los reductores de agua de los aditivos, deduce el cemento necesario según $a/c$ y reserva **exactamente el volumen sólido restante** para los áridos.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### 1. Demanda base de agua (Ábaco 1) y correcciones

La aplicación interpola bilinealmente sobre la tabla base de demanda de agua ($MF_{\text{comb}} \in [3{,}0,\; 6{,}5]$, Asentamiento $\in [2,\; 20]\text{ cm}$, valores base desde `127` hasta `250 L/m³`). Luego aplica sucesivamente:

$$W_{\text{pre}} = W_{\text{ábaco}} \cdot \underbrace{(1{,}07 \text{ si grueso triturado, } 1{,}00 \text{ si rodado})}_{\text{textura granular}} \cdot \underbrace{\bigl(1 - 0{,}025 \cdot \max(0,\, \text{Aire}\% - 1{,}0)\bigr)}_{\text{lubricación por microburbujas}}$$

$$W_{\text{diseño}} = W_{\text{pre}} \cdot \prod_{k} \bigl(1 - r_k\bigr), \qquad \text{con factor reductor total acotado en } [0{,}60,\, 1{,}00]$$

donde cada aditivo plastificante aplica su reducción porcentual explícita (`<= 45 %`) o interpola linealmente entre `8 %` y `20 %` dentro de su rango de dosificación recomendado. La masa de cada aditivo $k$ se calcula sobre la masa de cemento o de agua según su ficha técnica.

#### 2. Consumo de cemento por $1\text{ m}^3$

$$C_{\text{m}^3} = \max\!\left(C_{\min,\text{normativo}},\; \frac{W_{\text{diseño}}}{(a/c)_{\text{efectiva}}}\right)$$

Si el mínimo normativo (`280 kg/m³` general en `CIRSOC 200-24`, `380 kg/m³` en `Q3/Q4`, `325–350 kg/m³` en `CódE-21`) eleva $C_{\text{m}^3}$, el cálculo **recalcula y baja** la relación $a/c_{\text{efectiva}} = W_{\text{diseño}} / C_{\text{m}^3}$ y emite una advertencia transparente.

#### 3. Cierre de Volúmenes Absolutos y Unidades Explícitas

Para un pastón de volumen $V_{\text{m}^3}$ (expresado explícitamente en **Litros `L`** o **Metros Cúbicos `m³`** para no confundir nunca `80 L` con `80 m³`), definimos el volumen fresco objetivo:

$$V_{\text{fresco}} = V_{\text{m}^3} \cdot \frac{1.000{,}0\text{ L}}{1000} = V_{\text{m}^3} \quad \text{(cierre volumétrico absoluto exacto de } 1.000{,}0\text{ L/m}^3 \text{ en todas las normas)}$$

Los volúmenes sólidos absolutos (recordando que $\rho_{\text{rel}} = \rho_{\text{ap}} / C_a$) son:

$$V_{s,\text{cto}} = \frac{M_{\text{cto}}}{\rho_{\text{ap,cto}}} \cdot C_{a,\text{cto}}, \qquad V_{s,\text{agua}} = \frac{M_{\text{agua}}}{1000}, \qquad V_{s,\text{aire}} = V_{\text{m}^3} \cdot \frac{\text{Aire}\%}{100}, \qquad V_{s,\text{adit}} = \sum_{k} \frac{M_{\text{ad},k} / \rho_{\text{ad},k}}{1000}$$

$$V_{s,\text{agg}} = V_{\text{fresco}} - V_{s,\text{cto}} - V_{s,\text{agua}} - V_{s,\text{adit}} - V_{s,\text{aire}}$$

Por último, cada árido $i$ recibe su masa seca en el pastón $M_{\text{seco},i} = \frac{x_i \cdot V_{s,\text{agg}}}{C_{a,i}} \cdot \rho_{\text{ap},i}$, y la **densidad teórica** se normaliza **siempre a $1\text{ m}^3$** (independientemente de si pediste `80 L` o `12 m³`):

$$\rho_{\text{teór}} = \frac{M_{\text{cto}} + \sum_{i} M_{\text{seco},i} + M_{\text{agua,diseño}}}{V_{\text{m}^3}}\;\left[\text{kg/m}^3\right]$$

**Validación física automática (bloqueo por inconsistencia física):**
- Volumen del pastón $\in (0,\, 100.000]$ (en la unidad seleccionada), densidad aparente del cemento $\in [800,\, 2.500]\text{ kg/m}^3$, coeficiente de aporte del cemento $\in [0{,}25,\, 0{,}85]$, densidades aparentes de áridos $\in [100,\, 5.000]\text{ kg/m}^3$, coeficientes de aporte $\in [0{,}20,\, 1{,}0]$ y hasta `25` aditivos (dosis `<= 50`, densidad `(0, 10]`, reducción de agua `<= 45 %`).
- Bloqueo por inconsistencia física si **$V_{s,\text{agg}} < 0{,}05 \cdot V_{\text{m}^3}$** (*menos de $50\text{ L/m}^3$ disponibles para los áridos*) o si **$\rho_{\text{teór}} \notin [500,\, 4.500]\text{ kg/m}^3$**.

![Balance exacto de volúmenes absolutos (1.000 L/m³) y conversión a pesos húmedos](assets/cap03_balance_volumen_absoluto_1000L.svg)

### 3. Paso a paso en la app

1. Configurá el **Asentamiento objetivo (cm)** y revisá el bloque de **Aditivos** (debajo de componentes); al modificar una dosis, el cálculo actualiza la reducción de agua, el nuevo cemento requerido y el asentamiento predicho.
2. En **Volumen del Pastón**, indicá la cantidad y verificá si estás pidiendo **Litros (`L`)** para un pastón piloto de laboratorio (ej. `80 L`) o **Metros Cúbicos (`m³`)** para un camión mixer (ej. `1 m³` o `8 m³`).
3. Verificá en el balance final de volúmenes absolutos que la suma de pasta, aire, aditivos y áridos cierre exactamente en `1.000,0 L/m³` en cualquiera de los tres perfiles (`AR`, `ES` o `US`).

### 4. Casos prácticos resueltos (Verificados con el motor de cálculo)

#### Caso 3.5A — Cierre volumétrico exacto a $1{,}00\text{ m}^3$ y escalado a pastón piloto de `80 L` (`Bolomey`, Caso Base)
- **Para `1,00 m³` (`CIRSOC 200-24 / 201-25`, $1.000,0\text{ L}$):**
  - $V_{s,\text{cto}} = \frac{406{,}3241}{1400}\cdot 0{,}47 \cdot 1000 = \mathbf{136{,}41\text{ L}}$ (`406,32 kg`)
  - $V_{s,\text{agua}} = \mathbf{182{,}85\text{ L}}$ (`182,85 L`)
  - $V_{s,\text{aire}} = \mathbf{15{,}00\text{ L}}$ (`1,5 %`)
  - $V_{s,\text{adit}} = \frac{3{,}2506}{1{,}08} = \mathbf{3{,}01\text{ L}}$ (`3,25 kg` de PCE al `0,8 %` del cemento)
  - $V_{s,\text{agg}} = 1000{,}00 - (136{,}41 + 182{,}85 + 15{,}00 + 3{,}01) = \mathbf{662{,}74\text{ L}}$: Arena `449,53 L` (`1.188,60 kg`), Gravilla `63,39 L` (`171,27 kg`), Grava `149,81 L` (`400,35 kg`).
  - Suma exacta: $136{,}41 + 182{,}85 + 15{,}00 + 3{,}01 + 449{,}53 + 63{,}39 + 149{,}81 = \mathbf{1.000{,}00\text{ L}}$.
  - $\rho_{\text{teór}} = 406{,}32 + 1188{,}60 + 171{,}27 + 400{,}35 + 182{,}85 = \mathbf{2.349{,}39\text{ kg/m}^3}$.
- **Escalado a pastón de `80 L`:**
  - Cemento = **`32,51 kg`**, Arena seca = **`95,09 kg`**, Gravilla seca = **`13,70 kg`**, Grava seca = **`32,03 kg`**, Aditivo = **`0,260 kg` (`0,241 L`)**, Agua teórica = **`14,63 L`**.
  - **Invariante verificado:** la densidad teórica sigue siendo **`2.349,39 kg/m³`** (sin distorsionarse por escala).

#### Caso 3.5B — Perfil `CódE-21` (`XC4 + XD3 + XF2`, aire `4,5 %`, cierre volumétrico estricto `1.000,0 L/m³`)
- Con las mismas densidades y el aumento de aire a `4,5 %` (`XF2`): el aire reduce el agua de diseño a **`168,96 L/m³`** (cemento $= \mathbf{375{,}46\text{ kg/m}^3}$, $V_{s,\text{cto}} = \mathbf{126{,}05\text{ L}}$; aire $= \mathbf{45{,}00\text{ L}}$; aditivo PCE `0,8 %` $= 3{,}00\text{ kg}$, $V_{s,\text{adit}} = \mathbf{2{,}78\text{ L}}$; asentamiento predicho $= \mathbf{14{,}04\text{ cm}}$).
- Volumen sólido disponible para áridos: $V_{s,\text{agg}} = 1.000{,}00 - (126{,}05 + 168{,}96 + 45{,}00 + 2{,}78) = \mathbf{657{,}21\text{ L}}$: Arena `445,78 L` (**`1.178,66 kg`** seca · `1.237,59 kg` húmeda), Gravilla `62,87 L` (**`169,85 kg`** seca · `172,40 kg` húmeda), Grava `148,57 L` (**`397,04 kg`** seca · `401,01 kg` húmeda).
- **Cierre exacto de volúmenes absolutos:** $126{,}05 + 168{,}96 + 45{,}00 + 2{,}78 + 445{,}78 + 62{,}87 + 148{,}57 = \mathbf{1.000{,}0\text{ L/m}^3}$.
- **Agua neta en hormigonera** (con las mismas humedades de obra del Caso Base): **`121,79 L/m³`**; **densidad teórica** $\rho_{\text{teór}} = \mathbf{2.289{,}97\text{ kg/m}^3}$; $f'_{cm} = \mathbf{37{,}38\text{ MPa}}$ ($f'_c = \mathbf{30{,}78\text{ MPa}}$).

### 5. Claves operativas y buenas prácticas de mejora

- **Confirmar la unidad de volumen al pasar de pastón piloto (`80 L`) a mixer (`6 m³`):** HormigónIA distingue explícitamente entre `L` y `m³` en cada cálculo para mantener la escala clara y verificable en todos los reportes.
- **Verificar la base de dosificación de cada aditivo:** confirmar si la dosis se refiere a masa de cemento (p. ej. `0,8 %`) o de agua antes de aplicar el cálculo asegura que los kilogramos totales coincidan con la ficha técnica del fabricante.

---

## 3.6 Corrección Higrométrica de Obra: De la Receta Seca a la Balanza y Agua Neta

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Las fórmulas teóricas se calculan siempre con áridos en estado **seco** (o **SSS**, saturado y superficie seca, según el equilibrio de absorción). Pero en el patio de obra **los acopios reales están húmedos** (sobre todo la arena, que retiene fácilmente entre un `4 %` y un `8 %` de agua por peso, equivalentes a `45–80 litros` de agua por cada metro cúbico aparente de arena).

Esa agua ya viene dentro de las tolvas:
1. Aumenta el peso que marca la balanza para alcanzar los mismos granos sólidos de roca (**peso húmedo de balanza**).
2. Se libera dentro del trompo de la mezcladora y pasa a formar parte del agua de amasado (**agua libre superficial**), mientras los poros internos secos de un árido por debajo de `SSS` absorben agua en sentido contrario.

Si cargás en la mezcladora los `183 L` teóricos sin restar el agua libre de los áridos, terminás metiendo `230 L` reales de agua y arruinando la mezcla.

### 2. El motor matemático y normativo (Nivel Ingeniería)

El cálculo soporta dos unidades explícitas:

- **Modo por defecto sincronizado desde `Laboratorio de Áridos` (`kg/m³`):** usa directamente la **Humedad Equivalente en Masa ($H_{\text{eq},i}$, $\text{kg/m}^3$)** proveniente de **`Laboratorio de Áridos`** y la absorción $Ab_i\;(\%)$:
  $$W_{\text{total},i} = \left(\frac{V_{s,i}}{C_{a,i}}\right) H_{\text{eq},i}, \qquad W_{\text{libre},i} = \left(\frac{V_{s,i}}{C_{a,i}}\right)\left(H_{\text{eq},i} - \frac{\rho_{\text{ap},i} \cdot Ab_i}{100}\right)$$
- **Modo porcentual (`%`):** calcula directamente sobre la masa seca $M_{\text{seco},i}$:
  $$W_{\text{total},i} = M_{\text{seco},i}\frac{H_i}{100}, \qquad W_{\text{libre},i} = M_{\text{seco},i}\frac{H_i - Ab_i}{100}$$

En ambos modos, el **peso húmedo de balanza** y el **agua neta a cargar en mezcladora** valen:

$$M_{\text{húm},i} = M_{\text{seco},i} + W_{\text{total},i}, \qquad W_{\text{neta}} = \max\!\left(0,\; M_{\text{agua,diseño}} - \sum_{i} W_{\text{libre},i}\right)$$

Si los áridos están tan empapados que $\sum W_{\text{libre},i} > M_{\text{agua,diseño}}$, el motor limita $W_{\text{neta}} = 0$ y dispara una alerta crítica advirtiendo que el agua libre supera el agua de diseño (lo que impediría cumplir el tope $a/c$).

![Viñeta: Balance del agua libre superficial de la arena húmeda en la dosificación](assets/vineta_03_agua_libre_aridos.png)

### 3. Paso a paso en la app

1. Mantené al día los ensayos diarios de humedad en **`Laboratorio de Áridos`** (*Registrar humedad de hoy*); **`Laboratorio de Hormigón`** sincroniza `H_eq` y `Ab` de cada lote vinculado.
2. En la tabla de **Receta de Obra (Corregida por Humedad)**, leé los valores finales de **Balanza húmeda (kg)** para cada tolva y el valor destacado de **Agua Neta a Agregar (L)** — nunca cargues el agua teórica de diseño sin descontar este valor.
3. Si pesás áridos secos al horno en laboratorio piloto, asegurate de que la humedad de entrada esté en `0` para que $W_{\text{libre},i}$ reste únicamente la absorción ($-M_{\text{seco},i}\cdot Ab_i/100$), sumando el agua que chupan los poros del árido seco para alcanzar `SSS`.

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

En el Caso Base `H-30 / Q2` (`Bolomey`, `1,00 m³`):
- **Agua teórica de diseño:** `182,85 L/m³` (para `406,32 kg` de cemento, $a/c = 0{,}45$).
- **Aporte real de los 3 acopios (`kg/m³`):**
  - Arena (`H_eq = 78,0 kg/m³`, `Ab = 1,2 %`): $M_{\text{húm}} = \mathbf{1.248{,}03\text{ kg}}$ (`+59,43 kg` agua total; `14,26 L` retenidos en poros $\implies$ **`+45,17 L` de agua libre**).
  - Gravilla (`H_eq = 23,1`, `Ab = 0,8 %`): $M_{\text{húm}} = \mathbf{173{,}84\text{ kg}}$ (**`+1,20 L` agua libre**).
  - Grava (`H_eq = 15,5`, `Ab = 0,7 %`): $M_{\text{húm}} = \mathbf{404{,}36\text{ kg}}$ (**`+1,20 L` agua libre**).
- **Agua Neta final en hormigonera:**
  $$W_{\text{neta}} = 182{,}85 - (45{,}17 + 1{,}20 + 1{,}20) = 182{,}85 - 47{,}57 = \mathbf{135{,}28\text{ L/m}^3} \quad (\mathbf{10{,}82\text{ L}}\text{ en pastón de } 80\text{ L})$$
- **Consecuencia verificada de olvidar el descuento:** si el operador carga los `182,85 L` enteros, el agua real sube a `182,85 + 47,57 = 230,41 L`, disparando $a/c$ de `0,45` a **`0,5671`** y derrumbando la resistencia según la Ley de Abrams de **`37,38 MPa`** a **`27,63 MPa`** ($f'_{cm} = 34{,}23\text{ MPa}$): un `H-30` rechazado por defecto de obra.

### 5. Claves operativas y buenas prácticas de mejora

- **Descontar únicamente el agua libre superficial ($H - Ab$):** separar la humedad por encima de `SSS` del agua retenida en los poros internos mantiene intacta la consistencia proyectada en planta.
- **Pre-humectar áridos de alta absorción ($Ab \ge 3\text{–}6\%$, como `RCD`):** acondicionarlos antes de la mezcla o compensar el aporte $+W_{\text{abs}}$ estabiliza la pérdida de asentamiento durante el transporte.

---

## 3.7 Huella de Carbono Viva (`GWP A1–A3` y Transporte `Etapa A4`), Trazabilidad y Memoria de Cálculo Imprimible

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Diseñar hormigón moderno no termina en los kilogramos de la balanza: cada tonelada de clínker Portland libera cerca de una tonelada de $\text{CO}_2$, y cerca del **80–90 % de la huella de carbono** de un metro cúbico de hormigón nace en la elección del tipo y la dosis de cemento.

En **`Laboratorio de Hormigón`** tenés tres herramientas integradas para cerrar el diseño con nivel profesional:
1. **Tarjeta viva de Huella de Carbono (`GWP A1–A3` y transporte `Etapa A4`):** mantiene **coherencia automática entre la categoría resistente del cemento** seleccionada en diseño y su **familia química** (`IRAM 50000`, `UNE-EN 197-1` o `ASTM C150/C595`), calcula las emisiones *"de la cuna a la puerta"* (**`A1–A3`**) en $\text{kg CO}_2\text{-eq/m}^3$ y posiciona tu mezcla con un semáforo frente a **35.755 Declaraciones Ambientales de Producto (`EPD`)** reales a 28 días. Cuando en **`Proyecto y Obra`** está configurada una **planta elaboradora externa**, suma por separado el transporte en camión mixer hasta la obra (**`Etapa A4`**, `EN 15804`) y muestra la **Huella total en pie de obra (`A1–A4`)** con un enlace directo **`Editar en Proyecto y Obra`**. En obras con elaboración *in situ*, la `Etapa A4` es nula.
2. **Persistencia en proyecto y archivo de respaldo local:** el panel desplegable de historial guarda o actualiza tus mezclas conservando sus enlaces compartidos; funciona **sin conexión en tu dispositivo**, **sincroniza en la nube al iniciar sesión** y admite trabajo colaborativo por roles (propietario, editor o lector).
3. **Memoria de Cálculo imprimible de 6 secciones:** accesible desde el **botón único y contextual de impresión A4** del encabezado, genera un informe técnico limpio sin exigir registro, apto para impresión en color o blanco y negro.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### Modelo de Huella de Carbono A1–A3

Al cambiar cualquier componente o cemento, la tarjeta actualiza el resultado tras un breve instante sin bloquear el trabajo en pantalla, aplicando la suma ponderada por factor de emisión:

$$\text{GWP}_{A1\text{–}A3} = \underbrace{\bigl(C_{\text{kg}}\cdot f_{\text{cem}}\bigr)}_{A1_{\text{cemento}}} + \underbrace{\bigl(0{,}08\,E + 0{,}02\,FA + 0{,}03\,HS\bigr)}_{A1_{\text{adiciones}}} + \underbrace{\bigl(0{,}001\,W + 1{,}50\,SP + 0{,}008\,G + 0{,}005\,F\bigr)}_{A1_{\text{otros}}} + \text{GWP}_{A2\text{–}A3}$$

- **Factores de emisión por defecto (`IRAM 50000`, $\text{kg CO}_2\text{-eq/kg}$):** `CPN` (`0,83`), `CPF` (`0,70`), `CPC` (`0,62`), `CPE` (`0,58`), `CPP` (`0,56`), `LC3` (`0,50`), `CAH` (`0,42`) y `CUSTOM` (factor EPD directo del fabricante $> 0$).
- **Perfiles de acarreo y planta ($A2\text{–}A3$):** `cercano` (`< 50 km`: **`25,0`**), `medio` (`50–150 km`: **`35,0`**) y `lejano` (`> 150 km`: **`55,0 kg CO₂/m³`**).
- **Semáforo contra el benchmark EPD (`35.755` mezclas estructurales a 28 d):** compara el GWP total contra los percentiles `P20`, `P50` y `P80` de su clase resistente equivalente (`H-17` a `H-50+`):
  - `GWP <= P20`: **`Bajo carbono (<= P20)`** *(verde)*
  - `P20 < GWP <= P50`: **`Mejor que la mediana (P20–P50)`** *(azul)*
  - `P50 < GWP <= P80`: **`Por encima de la mediana (P50–P80)`** *(ámbar)*
  - `GWP > P80`: **`Alto carbono (> P80)`** *(rojo)*

#### Transporte a obra (`Etapa A4`, `EN 15804`) y Huella en Pie de Obra (`A1–A4`)

Cuando el proyecto declara **planta elaboradora externa** en **`Proyecto y Obra`** (con acceso directo `Editar en Proyecto y Obra`), la tarjeta viva agrega una línea independiente para el transporte en camión mixer hasta la obra —viaje ida cargado (`1,15 kg CO₂-eq/km`) más vuelta vacío (`0,85 kg CO₂-eq/km`), dividido por la capacidad útil del mixer $V_{\text{mixer}}$—:

$$\text{GWP}_{A4} = \frac{d_{\text{obra}} \cdot (1{,}15 + 0{,}85)}{V_{\text{mixer}}} = \frac{2{,}00 \cdot d_{\text{obra}}}{V_{\text{mixer}}}\;\left[\text{kg CO}_2\text{-eq/m}^3\right], \qquad \text{GWP}_{A1\text{–}A4} = \text{GWP}_{A1\text{–}A3} + \text{GWP}_{A4}$$

Para un mixer estándar de `8 m³`, la contribución equivale a **`0,25 kg CO₂-eq/(m³·km)`**. Esta etapa se informa por separado para mostrar la huella total entregada en pie de obra (`A1–A4`) sin alterar la posición del semáforo `A1–A3` frente al benchmark de `35.755 EPD`.

#### Guardado de Proyectos y Archivo de Respaldo Local

- **Trabajo en la nube o sin conexión:** al iniciar sesión, tus dosificaciones se actualizan sobre el mismo registro del proyecto conservando los lotes de áridos vinculados, la serie de tamices, las 4 fracciones granulares y el perfil normativo (`CIRSOC 200-24 / CódE-21 / ACI 318`). Sin conexión o sin cuenta iniciada, los datos permanecen guardados en tu equipo y pueden sincronizarse más adelante desde la barra superior de sincronización.
- **Respaldo portátil:** el panel desplegable de historial admite un **archivo de respaldo local** de hasta **`5 MB`**, verifica la integridad del formato y fusiona las mezclas importadas sin sobrescribir las existentes.

#### Estructura de la Memoria de Cálculo Imprimible (6 Secciones)

1. **Criterios, Normativa y Lotes de Áridos (1 y 1.B):** perfil activo, clase de exposición y trazabilidad de códigos (`#0001`…) de cada árido.
2. **Resistencia Estadística ($f'_{cm}$):** conversión de clase resistente a resistencia media requerida.
3. **Relación $a/c$ (Abrams vs. Durabilidad):** verificación de $K$, corrección por aire y límite por exposición.
4. **Cierre de Volúmenes Absolutos ($1.000{,}0\text{ L/m}^3$):** tabla volumétrica completa de cemento, agua, aditivos, aire y fracciones granulares.
5. **Receta Húmeda por Bachada:** cargas de balanza corregidas y agua neta real.
6. **Trazabilidad Ambiental GWP A1–A3:** desglose $A1/A2\text{–}A3$, intensidad $\text{kg CO}_2/\text{MPa}$, barra legible en escala de grises `P20/P50/P80` y `[AVISO DE TRAZABILIDAD ML]` explícito cuando se utiliza cemento `LC3` (fuera del dominio clásico Portland/escoria/ceniza del dataset de Yeh).

### 3. Paso a paso en la app

1. En la tarjeta **Huella de Carbono (GWP A1–A3)** dentro de **`Laboratorio de Hormigón`**, verificá la coherencia entre el cemento de diseño y su familia química, junto con el **Perfil de Transporte (`A2–A3`)**, para ver el cálculo al instante sin recargar la página.
2. Si el proyecto declara **planta elaboradora externa**, revisá en la misma tarjeta el desglose de **`Etapa A4`** y el total **`A1–A4` en pie de obra**, con acceso directo **`Editar en Proyecto y Obra`** para ajustar origen o capacidad del mixer.
3. Si querés buscar alternativas más económicas o con adiciones minerales (`escoria` / `ceniza volante`), hacé clic en **`🌿 Optimizar`** para llevar la mezcla activa a **`Optimización y Carbono`**. Cuando valides y habilites una alternativa allí, aparece el botón directo **`Aplicar mezcla optimizada al diseño activo`** para incorporarla sobre la receta vigente.
4. Guardá la dosificación en el panel desplegable **`Mis Mezclas Guardadas`** (o exportá un archivo de respaldo local) y pulsá el **botón contextual de impresión A4** del encabezado cuando necesites emitir la Memoria de Cálculo de 6 secciones.

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

Manteniendo constante la receta `H-30 / Q2` del Caso Base `Bolomey` (`cemento = 406,32 kg/m³`, `agua = 182,85 kg`, `arena = 1.188,60 kg`, `gruesos = 571,62 kg`, `SP = 3,25 kg`, transporte `medio = 35,0 kg CO₂/m³`, clase EPD **`H-30`** con **`n = 10.686` mezclas**, `P20 = 279,0`, `P50 = 345,0`, `P80 = 421,0 kg CO₂/m³`), el cambio de cemento produce exactamente:

| Cemento `IRAM 50000` | Factor ($\text{kg CO}_2/\text{kg}$) | $A1_{\text{cto}}$ ($\text{kg/m}^3$) | $A1_{\text{otros}}$ ($\text{kg/m}^3$) | $A2\text{–}A3$ ($\text{kg/m}^3$) | **GWP Total ($\text{kg CO}_2/\text{m}^3$)** | Intensidad ($\text{kg CO}_2/\text{MPa}$) | vs. Mediana `P50` | Semáforo EPD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`CPN`** (`90–95 %` clínker) | `0,83` | `337,2` | `15,6` | `35,0` | **`387,8`** | `12,93` | **`+12,4 %`** | `Por encima de la mediana (P50–P80)` |
| **`CPF`** (`75–85 %` clínker) | `0,70` | `284,4` | `15,6` | `35,0` | **`335,0`** | `11,17` | **`-2,9 %`** | `Mejor que la mediana (P20–P50)` |
| **`CPC`** (`65–75 %` clínker) | `0,62` | `251,9` | `15,6` | `35,0` | **`302,5`** | `10,08` | **`-12,3 %`** | `Mejor que la mediana (P20–P50)` |
| **`CPE`** (`65–75 %` clínker) | `0,58` | `235,7` | `15,6` | `35,0` | **`286,2`** | `9,54` | **`-17,0 %`** | `Mejor que la mediana (P20–P50)` |
| **`CPP`** (`55–75 %` clínker) | `0,56` | `227,5` | `15,6` | `35,0` | **`278,1`** | `9,27` | **`-19,4 %`** | **`Bajo carbono (<= P20)`** |
| **`LC3`** (`45–55 %` clínker) | `0,50` | `203,2` | `15,6` | `35,0` | **`253,7`** | `8,46` | **`-26,5 %`** | **`Bajo carbono (<= P20)`** |
| **`CAH`** (`25–65 %` clínker) | `0,42` | `170,7` | `15,6` | `35,0` | **`221,2`** | `7,37` | **`-35,9 %`** | **`Bajo carbono (<= P20)`** |

Pasar de un `CPN` tradicional (`387,8 kg CO₂/m³`) a un `LC3` (`253,7 kg CO₂/m³`) con la misma dosis de cemento logra una **reducción de `134,1 kg de CO₂-eq por cada m³`** (un ahorro del **`34,6 %`**), llevando el mismo hormigón `H-30` desde el cuarto superior hasta la franja de **bajo carbono (`<= P20`)**.

### 5. Claves operativas y buenas prácticas de mejora

- **Cargar el factor `CUSTOM` cuando el proveedor dispone de EPD propia:** ingresar la ficha verificada del fabricante permite que tanto la tarjeta viva como la Sección 6 de la Memoria documenten el valor exacto de planta.
- **Validar resistencias iniciales y curado al reducir clínker:** cementos como `CAH` o con alto porcentaje de adiciones presentan distinta evolución a 3 y 7 días; acompañar la optimización ambiental con ensayos en **`Producción y Curado`** respalda con seguridad los plazos de desencofrado.

---

## 3.8 Clima, Durabilidad Avanzada y Hormigón Autocompactante (`HAC`) — `CIRSOC 200-24` (Cap. 2, 4, 5, 9 y Anexo A5-1)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Bajo el perfil **`AR`** (`CIRSOC 200-24`), **`Laboratorio de Hormigón`** ofrece al pie dos **paneles desplegables bajo demanda** (ocultos dinámicamente en `ES` y `US`) para validar condiciones reales de colocación y hormigones especiales sin salir del dosificador:

1. **Clima (Tiempo Frío / Cálido) y Evaporación Superficial (Cap. 5 / Anexo A5-1):** se **prealimenta automáticamente** con las masas reales de cemento, agua y áridos y la humedad libre superficial proveniente de la mezcla activa —admitiendo sobreescritura manual ante casos puntuales como acopios expuestos a lluvia reciente—, verifica si cumple el umbral mínimo de tiempo frío (según espesor de la pieza) o el máximo de tiempo cálido (`32 / 35 °C`) y calcula la velocidad de evaporación superficial para prevenir **fisuración por retracción plástica**.
2. **Durabilidad Avanzada y Verificador `HAC` (Cap. 2, 4 y 9.2):** se prealimenta desde la dosificación activa e incorpora la opción de **curado acelerado a vapor** para aplicar el tope correspondiente de **ion cloruro soluble (`Tabla 2.6`)**, además de auditar la **succión capilar (`IRAM 1871`)**, la **penetración de agua a presión (`IRAM 1554`)**, las tolerancias de consistencia (**Tablas 4.1–4.2**) y el conjunto completo de ensayos del **Hormigón Autocompactante (`HAC`)**.

### 2. El modelo matemático y normativo (Nivel Ingeniería)

De acuerdo con los capítulos 2, 4, 5 y 9 y el Anexo A5-1 del **`CIRSOC 200-24`**:

#### A. Balance térmico y temperatura del hormigón fresco (`IRAM 1893 / ASTM C1064`, Ecs. 5-1 a 5-3 y Tabla 5.1 / art. 5.2.2.1)

Dadas las masas por $\text{m}^3$ de cemento ($P_c$), agregado fino ($P_{af}$), agregado grueso ($P_{ag}$), agua libre superficial en áridos ($P_{afs}, P_{ags}$), agua líquida añadida ($P_a$) y hielo en escamas ($P_h$), con calor específico sólido $0{,}22$ y calor latente de fusión del hielo $80\text{ cal/g}$:

$$T_{\text{mezcla}} = \frac{0{,}22\,(P_c T_c + P_{af} T_{af} + P_{ag} T_{ag}) + P_a T_a + E_{afs} + E_{ags} - 80\,P_h}{0{,}22\,(P_c + P_{af} + P_{ag}) + P_a + P_{afs} + P_{ags} + P_h}$$

donde los dos términos de humedad superficial en el denominador representan masas de agua distintas: **$P_{afs}$** es el agua libre superficial del **agregado fino** (arena) y **$P_{ags}$** es el agua libre superficial del **agregado grueso** (piedra), ambos con calor específico $1{,}00$ en estado líquido. En el numerador, $E_{afs} = P_{afs} T_{af}$ si $T_{af} \ge 0^\circ\text{C}$, pero si la humedad superficial del agregado está **congelada ($T < 0^\circ\text{C}$, Ec. 5-2)** el cálculo aplica automáticamente la energía de fusión del hielo: $E_{afs} = P_{afs}(0{,}50\,T_{af} - 80)$ (y análogamente para $E_{ags}$).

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

1. En un proyecto bajo perfil **`AR`**, desplegá al pie de **`Laboratorio de Hormigón`** los paneles de **Clima y Evaporación** y **Durabilidad Avanzada y Verificador HAC**.
2. En **Clima**, verificá las masas y la humedad libre prealimentadas desde la dosificación activa (ajustándolas manualmente si un acopio sufrió lluvia puntual), completá las temperaturas de los materiales, la menor dimensión del elemento y las condiciones de viento/humedad ambiente para evaluar $T_{\text{mezcla}}$ y $E$.
3. En **Durabilidad / HAC**, seleccioná si aplica **curado acelerado a vapor** (para ajustar el límite de cloruros de Tabla 2.6), cargá el contenido de cloruros medido, la succión capilar (`IRAM 1871`), la penetración `IRAM 1554` y los ensayos de autocompactabilidad (`Extendido`, `T50`, `IEV`, `Anillo J`, `Segregación` y `TMN`).

### 4. Casos prácticos resueltos (Verificados según `CIRSOC 200-24`)

- **Caso 3.8A — Balance térmico en día cálido con reemplazo por hielo en escamas y evaporación (`Cap. 5`):**
  - Mezcla de verano ($P_c=360\text{ kg}$ a $42^\circ\text{C}$, $P_{af}=760$ a $31^\circ\text{C}$, $P_{ag}=1040$ a $31^\circ\text{C}$, $P_{afs}=15$, $P_{ags}=5$, $P_a=165\text{ kg}$ a $28^\circ\text{C}$, espesor $40\text{ cm}$): sin hielo resulta $T_{\text{mezcla}} = \mathbf{31{,}57^\circ\text{C}}$ (al borde del techo de $32^\circ\text{C}$).
  - Reemplazando $45\text{ kg}$ de agua líquida por hielo en escamas ($P_a = 120\text{ kg}$, $P_h = 45\text{ kg}$): la temperatura cae **`7,36 °C`**, bajando a $T_{\text{mezcla}} = \mathbf{24{,}21^\circ\text{C}}$ (`CONFORME`).
  - Si la mezcla sin enfriar ($T_h = 31{,}57^\circ\text{C}$) se coloca con aire a $34^\circ\text{C}$, $HR = 25\%$ y viento de $28\text{ km/h}$, la Ec. 5-4 arroja $E = \mathbf{1{,}99\text{ kg/m}^2\cdot\text{h}}$ (**`RIESGO CRÍTICO`** $\ge 1{,}0$).
- **Caso 3.8B — Verificador `HAC` (`art. 9.2`) en tabique visto:**
  - Elemento **vertical común**, hormigón visto, extendido $= 640\text{ mm}$ (`[580–680]`), `IEV = 0`, $T_{50} = 3{,}2\text{ s}$, Anillo J $= 615\text{ mm}$ ($\Delta = \mathbf{25\text{ mm}} \le 50\text{ mm}$), segregación estática $= 6{,}5\% < 10\%$, `TMN = 19 mm` $\implies$ **`CONFORME`**. Si la muestra hubiera presentado halo severo (`IEV = 2`) o diferencia de Anillo J superior a `50 mm`, el verificador emite **`RECHAZADO`**.

### 5. Claves operativas y buenas prácticas de mejora

- **Balancear el reemplazo de agua por hielo en escamas ($P_a + P_h$):** descontar de `P_a` cada kilogramo de hielo incorporado conserva intacta la relación $a/c$ y el volumen absoluto de la mezcla (como en el Caso 3.8A: `165 = 120 agua + 45 hielo`).
- **Validar integralmente los ensayos de autocompactabilidad en `HAC`:** comprobar simultáneamente `TMN <= 19 mm`, `IEV <= 1` y `Δ Anillo J <= 50 mm` junto al extendido libre garantiza un paso homogéneo entre armaduras sin segregación.
