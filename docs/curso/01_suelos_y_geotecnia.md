# Capítulo 1 — Suelos, Geotecnia y Control de Compactación

**Módulo en la aplicación:** `Estudio de Suelos`  
**Normativa de referencia:** `CIRSOC 401` · `CTE DB-SE-C` · `IBC Table 1806.2` · `IRAM 10501 (ex 10502) / 10504 / 10507 / 10509 / 10511 / 10517 / 10519 / 10522 / 10526` · `ASTM D698 / D1556 / D1557 / D1586 / D2216 / D2487 / D4318 / D6913 / D6951 / D854` · `AASHTO M 145` · `UNE 103500 / 103501 / 103503` · `UNE-EN ISO 17892-1 / -3 / -4 / -12` · `UNE-EN ISO 22476-3`

> [!NOTE]
> Todo proyecto estructural empieza bajo la cota cero. En la parte superior de **`Estudio de Suelos`** aparece siempre una **ficha de obra compacta en solo lectura** (con proyecto, localidad o dirección de referencia, marco reglamentario único y modalidad de origen definidos en **`Proyecto y Obra`**, sin exponer coordenadas decimales `Lat, Lon`, junto a un enlace directo para editarlos allí). El módulo organiza el trabajo geotécnico en **9 áreas en marco AR/US** y **10 áreas en marco ES**, comenzando por la subpestaña dedicada **`Pre-diagnóstico del Terreno`** y aplicando **ocultamiento dinámico limpio** según la jurisdicción del proyecto.

---

## Mapa Operativo de `Estudio de Suelos`

| Área | Sub-pestaña en la Interfaz | Prefijo de Historial | Normativa / Alcance | Qué Resuelve |
| :-: | :--- | :---: | :--- | :--- |
| **1** | **Pre-diagnóstico del Terreno** | — *(orientativo)* | `Copernicus DEM 30 m` · `ERA5-Land (10 años)` · `ISRIC SoilGrids 2.0` · `Macrostrat` | Topografía, pendiente, rumbo de escurrimiento y `TPI`, hidrografía (`1.000 m`), climatología decenal, susceptibilidad a napa somera, perfil edáfico `0–200 cm` y geología regional en español técnico |
| **2** | **Capacidad Portante / Clasificación CTE** *(`AR`: `CIRSOC 401` · `ES`: `CTE DB-SE-C` · `US`: `IBC 1806.2`)* | `CTE` *(en `ES`)* | `CIRSOC 401` (Cap. 3 y Cap. 4) · `CTE DB-SE-C` (Cap. 3 y Tabla D.25) · `IBC Table 1806.2` | Geometría y seguridad compartida de fundaciones superficiales (corrida, cuadrada, rectangular `B/L`, circular, platea bruta/neta) y profundas (pilotín, pilote perforado/hincado, pozo romano por método estático y Décourt-Quaresma) con `FS` bloqueado por norma, grupo `T1/T2/T3` y alerta química hacia `Laboratorio de Hormigón` |
| **3** | **Propiedades Físicas** | `FIS` | `IRAM 10519 / 10504` · `ASTM D2216 / D854` · `UNE-EN ISO 17892-1 / -3` | Modelo trifásico completo ($\gamma_d, \gamma, \gamma_{\text{sat}}, \gamma', n, e, w, S_r$) |
| **4** | **Atterberg & Casagrande** | `ATT` | `IRAM 10501` (ex `10502`) · `ASTM D4318` · `UNE-EN ISO 17892-12` | Límite Líquido (`ASTM/UNE/Lineal`), `LP`, `IP`, Índice de Consistencia `IC` y Carta de Casagrande |
| **5** | **Granulometría y Clasificación** *(laboratorio completo + modo vial rápido)* | `GRA` / `SUELO` | `IRAM 10507 / 10509 / 1501` · `ASTM D6913 / D2487 / D3282` · `AASHTO M 145` · `UNE-EN ISO 17892-4` | Curva pasante, $D_{10}, D_{30}, D_{60}$, $C_u, C_c$, corte de finos (`ASTM/IRAM` vs. `UNE`) y clasificación vial rápida `USCS / AASHTO` con `GI` |
| **6** | **Ensayo SPT** | `SPT` | `IRAM 10517` · `ASTM D1586` · `UNE-EN ISO 22476-3` | Cómputo de $N_{\text{SPT}}$, descarte del tramo de asiento, regla de rechazo `"R"` y perfil geotécnico |
| **7** | **Proctor & Cono de Arena** *(`AR/ES/US`)* | `PRO` / `CONO` | `IRAM 10511 / 10522 / 10526` · `ASTM D698 / D1557 / D1556` · `UNE 103500 / 103501 / 103503` | Vista unificada: curva Proctor (`ZAV`, $\gamma_{d,\max}$, $w_{\text{opt}}$) y control *in situ* por Cono de Arena (sincronizado o con certificado externo) |
| **8** | **Sondeo Dinámico (DCP)** | `DCP` | `ASTM D6951` | Penetrómetro dinámico, $\text{DPI}$, $\text{CBR}\%$, $k_{30}$, $\sigma_{\text{adm}}$ y estratos |
| **9** | **Historial & Reportes** | Todos | Trazabilidad de obra y respaldo portátil | Archivo unificado con metadatos de obra en solo lectura, archivo de respaldo local y memoria geotécnica imprimible |

*(En perfil **`ES`**, se suma como **10.ª área** la planificación de campaña **`Reconocimiento CTE`** conforme a los Cuadros 3.1–3.4 del `CTE DB-SE-C`.)*

---

## 1.0 Ubicación Unificada en `Proyecto y Obra` y Subpestaña `Pre-diagnóstico del Terreno`

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Antes de movilizar una perforadora o abrir la primera calicata, el equipo técnico ubica el predio una sola vez dentro de **`Proyecto y Obra`** (con diseño apilado a ancho completo en una sola columna). La tarjeta **`Proyecto y Normativa`** centraliza los datos generales, el **marco reglamentario único** (`AR`, `ES` o `US`), el **autoguardado continuo** (sin botón manual `"Guardar"`) y el menú transversal **`Historial ▾`**. El **único mapa interactivo** de toda la plataforma responde de forma reactiva al buscar dirección, usar GPS o tocar/arrastrar el pin (sin botones de confirmación intermedios) e incluye **`Compartir ubicación`** (sin coordenadas decimales `Lat, Lon` expuestas al usuario). En la tarjeta **`Origen del Hormigón y Traslado a Obra (Carbono A4)`** se define la **elaboración *in situ*** (traslado nulo) o **planta elaboradora externa**.

Esa ubicación se comparte en solo lectura con **`Estudio de Suelos`**, donde **`Pre-diagnóstico del Terreno`** funciona como **primera subpestaña dedicada** (manteniendo `Capacidad Portante` como vista inicial de cálculo para no disparar consultas externas cuando el usuario ingresa a cargar un ensayo de laboratorio).

### 2. Fuentes globales integradas y alertas tempranas de campaña (Nivel Ingeniería)

Al abrir **`Pre-diagnóstico del Terreno`**, la plataforma integra **seis capas científicas complementarias** expresadas en **español técnico geotécnico**:

1. **Topografía satelital (`Copernicus DEM` a `30 m`):** cota (`m s.n.m.`), pendiente media (`%`), rumbo cardinal hacia donde escurre el agua superficial e **Índice de Posición Topográfica (`TPI`)**, clasificando el entorno en *lomada / zona alta*, *media ladera / planicie* o *bajo / cubeta de acumulación*.
2. **Hidrografía cercana (radio de `1.000 m`):** detección de cursos de agua permanentes o intermitentes, canales y humedales próximos con distancia mínima al predio.
3. **Climatología decenal (`ERA5-Land`, serie de `10 años`):** precipitación media anual, mes más lluvioso y régimen hídrico regional para planificar ventanas secas de excavación.
4. **Susceptibilidad orientativa a napa freática somera:** cruce de `TPI`, pendiente, cercanía hidrográfica, balance pluviométrico y textura fina para anticipar la necesidad de freatímetro o achique.
5. **Perfil edafológico `ISRIC SoilGrids 2.0` (`0–200 cm`, `250 m`):** valores medios y **banda estadística `P05–P95`** en **6 horizontes (`0–5` a `100–200 cm`)** para arena, limo, arcilla, densidad aparente ($\text{g/cm}^3$), $\text{pH}$ en agua y `CEC` ($\text{cmol(c)/kg}$).
6. **Geología regional `Macrostrat` traducida al español técnico:** unidad/formación geológica, edad y litología dominante alrededor del sitio.

![Figura 1.1 — Arquitectura multicapa del pre-diagnóstico integral del terreno: topografía Copernicus DEM (30 m), hidrografía (1.000 m), climatología ERA5-Land (10 años), susceptibilidad a napa somera, perfil SoilGrids 2.0 y geología Macrostrat](assets/cap01_prediagnostico_terreno_capas.svg)

| Alerta Orientativa | Condición Regional Detectada | Recomendación para Planificar la Campaña |
| :--- | :--- | :--- |
| **Sulfatos o acidez** | Evaporitas/yesos regionales o $\text{pH} < 5{,}5$ | Incluir análisis químico de suelo y agua freática (sulfatos solubles, $\text{pH}$, cloruros) |
| **Karst o carbonatos solubles** | Calizas o dolomías regionales | Prever sondeos de mayor profundidad y técnicas para detectar posibles oquedades |
| **Posible expansividad de arcillas** | `CEC` $\ge 25\text{ cmol(c)/kg}$ con arcilla $\ge 25\;\%$, o `CEC` $\ge 30\text{ cmol(c)/kg}$ | Solicitar límites de Atterberg, ensayo Lambe e hinchamiento en edómetro |
| **Posible colapsabilidad (loess / limos)** | Depósitos eólicos/loess o limo $\ge 45\;\%$ con densidad aparente $\le 1{,}35\text{ g/cm}^3$ | Incluir ensayos de colapso por saturación en edómetro sobre muestras inalteradas |

> [!IMPORTANT]
> **Carácter estrictamente orientativo:** el pre-diagnóstico ofrece **información cartográfica y satelital de referencia regional**. **Nunca reemplaza calicatas, sondeos SPT/CPT, freatímetro *in situ* ni ensayos físicos de laboratorio**, y **no altera ni sustituye ningún cálculo** de capacidad portante, presiones admisibles o durabilidad del hormigón dentro de la aplicación.

### 3. Paso a paso en la app

1. En **`Proyecto y Obra`** (ancho completo), completá `Proyecto y Normativa`, fijá el predio en el mapa único (buscador, GPS o clic/arrastre reactivo, con opción **`Compartir ubicación`**) y elegí la modalidad en **`Origen del Hormigón y Traslado a Obra (Carbono A4)`**.
2. Abrí **`Estudio de Suelos`** y seleccioná la primera subpestaña dedicada **`Pre-diagnóstico del Terreno`**.
3. Revisá en una sola lectura la topografía `Copernicus DEM 30 m`, la hidrografía en `1.000 m`, la climatología `ERA5-Land` de `10 años`, la susceptibilidad a napa somera, el perfil `SoilGrids 2.0` (`0–200 cm`, `P05–P95`) y la geología `Macrostrat` en español técnico.
4. Utilizá las alertas orientativas para definir qué ensayos físicos y químicos encargar en campo y laboratorio antes de dimensionar.

### 4. Lectura práctica de un pre-diagnóstico regional

En un predio de llanura cuyo entorno regional registra **limos predominantes ($\ge 45\;\%$) con baja densidad aparente ($\le 1{,}35\text{ g/cm}^3$)**, o bien litología con presencia de **yesos/evaporitas y $\text{pH} < 5{,}5$**, el pre-diagnóstico enciende de forma anticipada las alertas de *posible colapsabilidad* y/o *sulfatos o acidez*.

La traducción correcta en ingeniería de obra consiste en incorporar esos ítems desde el primer presupuesto geotécnico —por ejemplo, calicatas con extracción de muestras inalteradas para edómetro, sondeos `SPT` y determinaciones químicas de sulfatos y $\text{pH}$ sobre suelo y napa—. Recién cuando vuelven los resultados físicos reales del laboratorio y del campo se cargan en las áreas de ensayo de **`Estudio de Suelos`** para calcular presiones admisibles, clasificar el suelo o activar el puente químico hacia **`Laboratorio de Hormigón`**.

### 5. Claves operativas y buenas prácticas de mejora

- **Leer el ancho de la banda `P05–P95` como medida de incertidumbre espacial:** una banda estrecha sugiere mayor homogeneidad regional; una banda amplia refuerza la conveniencia de aumentar la densidad de puntos de exploración en el predio.
- **Tener presente el alcance de `2,0 m` del perfil edáfico:** `SoilGrids 2.0` cubre los dos primeros metros del terreno; para plateas cargadas, pilotes o sótanos profundos, la investigación debe profundizar hasta los estratos realmente solicitados por el bulbo de presiones.
- **Mantener un único marco reglamentario por proyecto:** si deseás contrastar el mismo predio bajo otra jurisdicción internacional (`AR`, `ES` o `US`), creá un **Nuevo Proyecto** para conservar aisladas las memorias técnicas y normativas de cada análisis.

---

## 1.1 Clasificación Preliminar del Terreno CTE (`T1 / T2 / T3`), Presiones Admisibles y Agresividad Química

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Antes de perforar el primer metro, la oficina técnica necesita saber a qué clase de terreno se enfrenta para dimensionar cuánta exploración hace falta y detectar peligros ocultos. Un predio plano de arena homogénea donde todos los vecinos fundan con zapatas aisladas no exige el mismo presupuesto ni la misma profundidad de estudio que una ladera escarpada, un antiguo relleno sanitario o una arcilla que se hincha al llover y se agrieta en verano.

Además, el suelo no solo **soporta** el peso de la obra: también puede **atacar químicamente** a las zapatas, pilotes y plateas enterradas. Si el agua subterránea contiene sulfatos (típicos de terrenos yesíferos), sales solubles o un pH ácido, puede corroer las armaduras o disgregar la pasta del hormigón común en pocos años. Este módulo inicial clasifica la complejidad del terreno en **`T1`**, **`T2`** o **`T3`**, consulta tensiones de anteproyecto y enciende el puente de alerta hacia **`Laboratorio de Hormigón`**.

### 2. El motor matemático y normativo (Nivel Ingeniería)

El módulo implementa la tipificación del terreno del **Código Técnico de la Edificación (`CTE DB-SE-C`)**:

- **Grupo `T3` (Terreno Desfavorable):** basta que concurra **una sola** condición crítica para asignar `T3` y dejar sin efecto el cuadro simplificado de campaña:
  - Suelos expansivos, suelos colapsables (limo-yesíferos o metaestables), suelos blandos o sueltos, terrenos kársticos en yesos/sales/calizas, alta variabilidad litológica (`variabilidad == "alta"`), rellenos antrópicos incontrolados con espesor $e_{\text{rell}} > 3.0\text{ m}$, zonas susceptibles a deslizamientos, rocas volcánicas en coladas delgadas, pendientes $> 15^\circ$ o suelos residuales/marismas.
  - Cuando se marcan suelos expansivos, el motor sugiere obligatoriamente **Ensayo Lambe**, **presión de hinchamiento en edómetro** e **hinchamiento libre**.
- **Grupo `T2` (Terreno Intermedio):** si no hay causas `T3`, aplica cuando existe variabilidad media (`variabilidad == "media"` o heterogeneidad), soluciones de cimentación variadas en la zona o rellenos antrópicos controlados de espesor $0 < e_{\text{rell}} \le 3.0\text{ m}$.
- **Grupo `T1` (Terreno Favorable):** ausencia de condiciones `T2` y `T3`; baja variabilidad litológica y práctica habitual de cimentación directa.

**Regla de disparo de Agresividad Química hacia Dosificación:**  
El aviso de **suelo salino o químicamente agresivo** se activa automáticamente cuando se marca presencia de sales solubles, tendencia ácida, suelo salino/agresivo o se ingresa un $\text{pH}$ en solución saturada $\le 8.5$. Al pasar a **`Laboratorio de Hormigón`**, se muestra un banner de recomendación para adecuar la mezcla a exposición química `CIRSOC 200-24 / 201-25` (**`Q2`**, $(a/c)_{\max} = 0.45$, $f'_c \ge 35\text{ MPa}$).

**Catálogo de Presiones Admisibles y Validación Física Automática:**  
La plataforma incluye el cuadro orientativo `CTE` en $\text{MPa}$ con conversión automática a $\text{kg/cm}^2$ ($\times 10.0$) y $\text{kN/m}^2$ ($\times 1000.0$) —desde rocas ígneas sanas (`hasta 10.0 MPa`) y rocas sedimentarias sanas (`1.0 – 4.0 MPa`) hasta arcillas muy blandas (`< 0.075 MPa`)— acompañado siempre del aviso obligatorio de anteproyecto.  
El sistema aplica un **bloqueo por inconsistencia física** ante cualquier espesor de relleno negativo ($< 0$), espesor $> 1.000\text{ m}$, pendiente fuera de $[0^\circ, 90^\circ]$ o $\text{pH}$ fuera de la escala física $[0, 14]$.

### 3. Paso a paso en la app

1. Entrá a **`Estudio de Suelos` → `Clasificación CTE & Presiones`**.
2. Definí la **Variabilidad litológica**, la **Cimentación habitual** en la zona, el espesor de relleno antrópico (`m`), la pendiente (`°`) y tildá únicamente las casillas `T3` presentes en el predio.
3. Si disponés de análisis químico de suelo o agua, ingresá el **$\text{pH}$ en solución saturada** y tildá **Presencia de sales solubles / sulfatos** o **Tendencia ácida** si corresponde.
4. Opcionalmente elegí un litotipo en el selector de **Presión admisible orientativa** y presioná **Evaluar Clasificación CTE**.
5. Si el terreno resulta agresivo, pasá luego a **`Laboratorio de Hormigón`** y verificá el banner geotécnico superior.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Cargando el caso de ejemplo para **suelo desfavorable expansivo y salino** (`Cargar ejemplo del ensayo`):
- **Datos ingresados:** suelos expansivos = Sí, presencia de sales solubles = Sí, $\text{pH}$ en solución saturada $= 6.1$, pendiente $= 8^\circ$. Además, consultamos como estrato firme profundo *roca sedimentaria sana*.
- **Resultados obtenidos:**
  - **Grupo de Terreno:** **`T3`** (*"Desfavorable: requiere campaña geotécnica específica hasta estrato firme y evaluación de cimentaciones especiales o profundas."*).
  - **Aplica cuadro estándar CTE:** **No**.
  - **Ensayos sugeridos:** `Ensayo Lambe`, `Presión de hinchamiento en edómetro`, `Hinchamiento libre`.
  - **Agresividad química (suelo salino o agresivo):** **Sí** (por $\text{pH} = 6.1 \le 8.5$ y sales solubles). Dispara la alerta de vinculación hacia **`Laboratorio de Hormigón`** para cementos resistentes a sulfatos/ácidos y baja relación $a/c$.
- **Presión orientativa de anteproyecto (roca sedimentaria sana):** **`1.0 – 4.0 MPa`** equivalentes a **`10.0 – 40.0 kg/cm²`** (`1000.0 – 4000.0 kN/m²`) para roca sedimentaria no meteorizada.

### 5. Claves operativas y buenas prácticas de mejora

- **Complementar la tabla orientativa con ensayos de campo y laboratorio:** utilizar la tabla de presiones admisibles como referencia ágil de anteproyecto y respaldar el dimensionamiento definitivo de zapatas con ensayos de campo (`SPT`, `DCP`) y laboratorio (*edómetro, corte directo, triaxial*).
- **Activar la alerta química ante pH levemente ácido o presencia de sales:** en excavaciones con yeso o napa salina, habilitar la señal en **`Estudio de Suelos`** le brinda al equipo estructural la información necesaria para especificar cementos resistentes a sulfatos, relaciones $a/c$ acordes y mayor vida útil en las fundaciones.

---

## 1.1b Capacidad Portante y Presiones Admisibles en `AR` (`CIRSOC 401`) y `US` (`IBC Table 1806.2`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando el proyecto opera bajo perfil **`AR`** o **`US`**, la sub-pestaña de `Clasificación CTE & Presiones` (propia de España) se oculta automáticamente y deja lugar al módulo de capacidad portante específico de cada reglamento:

- En **`AR` (`CIRSOC 401`)**, en lugar de depender de una tabla cerrada de rocas y suelos, se estima la **presión admisible por falla al corte general de Terzaghi** a partir de la cohesión $c$, el ángulo de fricción interna $\phi$, el peso unitario $\gamma$ y la geometría de la zapata ($D_f, B$), junto con una correlación rápida a partir del número de golpes corregido **`SPT` ($N_{60}$)**.
- En **`US` (`IBC Table 1806.2`)**, se consultan directamente las **5 clases presuntivas oficiales** del *International Building Code* en libras por pie cuadrado (`psf`), `ksf` y `kPa`, contrastables con el ensayo de campo **`SPT` ($N_{60}$)**.

Cada proyecto exhibe exclusivamente el módulo de capacidad portante que corresponde al **marco reglamentario único** definido en **`Proyecto y Obra`** (`CTE` en `ES`, `CIRSOC 401` en `AR` o `IBC 1806.2` en `US`), manteniendo aislados los criterios de cada jurisdicción.

![Viñeta: Fundación profunda apoyada en estrato firme frente a zapata superficial sobre suelo blando con napa freática somera](assets/vineta_01_fundaciones_napa.jpg)

### 2. El motor matemático y normativo (Nivel Ingeniería)

Formulación analítica y correlaciones aplicadas en el módulo:

#### A. Perfil `AR` — Capacidad Portante Analítica `CIRSOC 401` (Superficiales Cap. 3 y Profundas Cap. 4)

El selector **`Tipología de Fundación`** agrupa las dos familias reglamentarias de **`CIRSOC 401`** con **factores de seguridad (`FS`) bloqueados según la norma vigente** (no editables libremente para prevenir subdimensionamientos):

**1. Fundaciones Superficiales (`CIRSOC 401 Cap. 3`, `FS = 3,0` bloqueado):**

$$q_{\text{ult}} = s_c \cdot c \cdot N_c + \gamma \cdot D_f \cdot N_q + s_\gamma \cdot \gamma \cdot B_{\text{ef}} \cdot N_\gamma, \qquad q_{\text{adm}} = \frac{q_{\text{ult}}}{FS}$$

| Tipología Superficial | $s_c$ | $s_\gamma$ | Criterio Geométrico / Tensión Reportada |
| :--- | :---: | :---: | :--- |
| **Cimiento / Zapata corrida** | `1,0` | `0,5` | Ancho $B$, profundidad $D_f$ |
| **Zapata aislada cuadrada** | `1,3` | `0,4` | Lado $B$, profundidad $D_f$ |
| **Zapata rectangular / Viga de fundación** | $1{,}0 + 0{,}3\,(B/L)$ | $0{,}5 - 0{,}1\,(B/L)$ | Interpolación continua por esbeltez $B_{\min}/L_{\max}$ |
| **Base circular** | `1,3` | `0,3` | Diámetro $D$, profundidad $D_f$ |
| **Platea de fundación (*radier*)** | $1{,}0 + 0{,}3\,(B/L)$ | $0{,}5 - 0{,}1\,(B/L)$ | Reporta $q_{\text{adm,neta}} = \max(0, q_{\text{ult}} - \gamma D_f)/FS$ y $q_{\text{adm,bruta}} = q_{\text{adm,neta}} + \gamma D_f$ |

Para $\phi = 0^\circ$ (suelo puramente cohesivo no drenado), el motor adopta $N_c = 5{,}7$, $N_q = 1{,}0$ y $N_\gamma = 0{,}0$. Para $\phi \in (0^\circ, 50^\circ]$, con $\phi_r = \frac{\pi \phi}{180}$:

$$a_\theta = \exp\!\left[\left(\frac{3\pi}{4} - \frac{\phi_r}{2}\right)\tan\phi_r\right], \qquad N_q = \frac{a_\theta^2}{2\cos^2\!\left(\frac{\pi}{4} + \frac{\phi_r}{2}\right)}, \qquad N_c = \frac{N_q - 1}{\tan\phi_r}, \qquad N_\gamma = \frac{2\,(N_q + 1)\tan\phi_r}{1 + 0{,}4\sin(4\phi_r)}$$

**Correlación `SPT` ($N_{60}$) para superficiales:**
- **Zapatas en suelo granular** (Meyerhof / Bowles, $s \le 25\text{ mm}$, con $F_d = \min(1 + 0{,}33\,D_f/B,\ 1{,}33)$): $q_{\text{adm}} = 19{,}16\,N_{60}\,F_d$ si $B \le 1{,}22\text{ m}$; o $11{,}98\,N_{60}\left(\frac{3{,}28\,B+1}{3{,}28\,B}\right)^2 F_d$ si $B > 1{,}22\text{ m}$ ($\text{kPa}$).
- **Plateas en suelo granular:** $q_{\text{adm,neta}} = 8{,}0\,N_{60}\,F_d$ ($s \le 25\text{ mm}$), informando como referencia $16{,}0\,N_{60}\,F_d$ ($s \le 50\text{ mm}$).
- **Suelo cohesivo** (Terzaghi & Peck): $q_u = 12{,}5\,N_{60}$, $c_u = q_u/2$ y $q_{\text{adm}} = 5{,}14\,c_u / FS$ (`kPa`).

**2. Fundaciones Profundas (`CIRSOC 401 Cap. 4`):** *pilotín perforado in situ*, *pilote perforado / excavado*, *pilote hincado prefabricado* y *pozo romano / cilindro de fundación* (geometría por diámetro $D$ y longitud empotrada $L$), resueltas en paralelo por:
- **Método estático (Punta + Fuste):** $Q_{\text{ult}} = A_p q_p + (\pi D L) f_s$, diferenciando profundidad crítica ($15\,D$ hincado / $20\,D$ perforado), adherencia cohesiva $\alpha c$ y fricción lateral $K \sigma'_v \tan\delta$. El **`FS` permanece bloqueado en `3,0`** (sin ensayo de carga) o **`2,0`** (con ensayo de carga certificado en obra).
- **Correlación `SPT` de Décourt-Quaresma:** $q_p = \alpha_{\text{DQ}}\,C\,N_p$ y $q_s = \beta_{\text{DQ}}\cdot 10\,(N_{\text{fuste}}/3 + 1)$ ($N_{\text{fuste}}$ acotado a $[3,\, 50]$), con **factores parciales reglamentarios fijos bloqueados `FS_punta = 4,0` y `FS_fuste = 1,3`**: $Q_{\text{adm}} = Q_p / 4{,}0 + Q_s / 1{,}3$ (`kN` y `t`).

**Validaciones (`CIRSOC 401`):** exige $c \in [0, 5000]\text{ kPa}$, $\phi \in [0^\circ, 50^\circ]$, $\gamma \in (0, 35]\text{ kN/m}^3$, $D_f \in [0, 30]\text{ m}$, $B/D > 0$, $N_{60} \in (0, 100]$ y alerta si $N_{60} < 5$ golpes o $L/D < 3$ en pilotes.

![Figura 1.2 — Corte comparativo de fundaciones superficiales (CIRSOC 401 Cap. 3: corrida, rectangular B/L y platea) y profundas (Cap. 4: pilotín, pilote perforado/hincado y pozo romano) con bulbo de presiones, punta/fuste y FS bloqueado por norma](assets/cap01_fundaciones_superficiales_profundas.svg)

#### B. Perfil `US` — `IBC Table 1806.2` (*Presumptive Load-Bearing Values*)

El motor convierte exactamente `psf` $\to$ `kPa` mediante el factor $0{,}04788025898\text{ kPa/psf}$ (`1 ksf = 1.000 psf`):

| Clase en `IBC Table 1806.2` | Presión (`psf`) | Equivalente (`ksf`) | Equivalente (`kPa`) |
| :--- | :---: | :---: | :---: |
| *Crystalline bedrock* | `12.000` | `12,0` | `574,6` |
| *Sedimentary and foliated rock* | `4.000` | `4,0` | `191,5` |
| *Sandy gravel and/or gravel (`GW`, `GP`)* | `3.000` | `3,0` | `143,6` |
| *Sand, silty/clayey sand, silty/clayey gravel (`SW, SP, SM, SC, GM, GC`)* | `2.000` | `2,0` | `95,8` |
| *Clay, sandy/silty clay, silt (`CL, ML, MH, CH`)* | `1.500` | `1,5` | `71,8` |

La sub-pestaña incluye además la verificación orientativa por `SPT` $N_{60}$ reportando simultáneamente `psf`, `ksf`, `kPa` y `kg/cm²`.

### 3. Paso a paso en la app

1. En un proyecto bajo perfil **`AR`** o **`US`**, abrí la sub-pestaña **`Capacidad Portante (CIRSOC 401)`** o **`Load-Bearing Values (IBC 1806.2)`** dentro de **`Estudio de Suelos`**.
2. En **`AR` (`CIRSOC 401`)**: elegí en la tarjeta superior compartida **`Geometría y Seguridad de la Fundación`** la **`Tipología de Fundación`** (superficial Cap. 3 o profunda Cap. 4), completá sus dimensiones ($B$, $L$ en rectangulares/plateas, $D_f$ o bien $D$ y $L$ empotrada en profundas) y verificá el **`FS` bloqueado por norma** (con casilla de ensayo de carga en profundas). Ese bloque único alimenta en simultáneo el cálculo analítico y la correlación **`SPT` ($N_{60}$ / Décourt-Quaresma)** sin duplicar entradas.
3. En **`US` (`IBC 1806.2`)**: elegí la clase de roca o suelo de la Tabla 1806.2 para obtener la presión presuntiva en `psf / ksf / kPa` y, debajo, verificá la correlación orientativa por $N_{60}$.

### 4. Casos prácticos resueltos (Verificados en la plataforma)

- **Caso 1 (`AR`, Terzaghi — zapata cuadrada):** $c = 15\text{ kPa}$, $\phi = 28^\circ$, $\gamma = 18{,}5\text{ kN/m}^3$, $D_f = 1{,}5\text{ m}$, $B = 2{,}0\text{ m}$, $FS = 3{,}0$:
  - Factores de Terzaghi: $N_c = \mathbf{31{,}61}$, $N_q = \mathbf{17{,}81}$, $N_\gamma = \mathbf{14{,}59}$.
  - Presión última: $q_{\text{ult}} = \mathbf{1.326{,}54\text{ kPa}}$ (**`13,53 kg/cm²`**).
  - Presión admisible: $q_{\text{adm}} = \mathbf{442{,}18\text{ kPa}}$ (**`4,51 kg/cm²`**).
- **Caso 2 (`AR`, SPT $N_{60}$):**
  - Suelo **granular** ($N_{60} = 18$, $B = 2{,}0\text{ m}$, $D_f = 1{,}5\text{ m}$): $F_d = 1{,}2475 \implies q_{\text{adm}} = \mathbf{357{,}28\text{ kPa}}$ (**`3,64 kg/cm²`** / `7.461,9 psf`).
  - Suelo **cohesivo** ($N_{60} = 12$, $FS = 3{,}0$): $q_u = 150{,}0\text{ kPa}$, $c_u = 75{,}0\text{ kPa} \implies q_{\text{adm}} = \mathbf{128{,}50\text{ kPa}}$ (**`1,31 kg/cm²`** / `2.683,8 psf`).
- **Caso 3 (`US`, `IBC Table 1806.2`):** clase **`Sandy gravel and/or gravel (GW, GP)`** $\implies$ presión presuntiva **`3.000 psf`** (**`3,0 ksf`** / **`143,6 kPa`**).

### 5. Claves operativas y buenas prácticas de mejora

- **Contrastar Terzaghi con verificación de asentamientos en arenas sueltas o arcillas blandas:** dado que la falla por corte puede arrojar valores holgados mientras la deformación admisible gobierna el comportamiento en servicio, acompañar el cálculo analítico con `SPT` $N_{60}$ o estimación de asentamientos elásticos/edómetricos aporta un diseño más equilibrado.
- **Complementar `IBC 1806.2` con estudio geotécnico específico ante suelos singulares:** frente a arcillas expansivas, rellenos heterogéneos o napa freática alta, la propia sección 1806 recomienda profundizar la caracterización mediante ensayos dedicados acorde a la envergadura estructural.

---

## 1.2 Modelo Trifásico del Suelo y Propiedades Físicas Volumétrico-Gravimétricas

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Un terrón de suelo natural nunca es un bloque macizo: es una esponja mineral donde conviven **tres fases**: granos sólidos minerales, agua alojada en los huecos y aire atrapado en el resto de los poros. Cuando se pesa un cilindro inalterado sacado de obra y se lo seca en estufa hasta peso constante ($105\text{–}110^\circ\text{C}$), la diferencia de peso es el agua evaporada. Conociendo además la densidad propia del grano mineral (normalmente cercana a $2.65\text{–}2.70\text{ g/cm}^3$ como el cuarzo o la calcita), el modelo trifásico permite conocer si el suelo está flojo o denso, cuántos huecos tiene para filtrar o comprimirse y qué tan cerca está de saturarse por completo.

![Esquema del modelo trifásico del suelo: sólidos, agua y aire](assets/cap01_modelo_trifasico.svg)

### 2. El motor matemático y normativo (Nivel Ingeniería)

El motor interno trabaja en $\text{g}$, $\text{cm}^3$ y porcentajes explícitos, tomando $\gamma_w = 1.0\text{ g/cm}^3$ para el agua.

**Determinación de volúmenes y masas:**
- **Volumen total ($V_t$):** ingresado directo en $\text{cm}^3$ o calculado por geometría cilíndrica ($V_t = \pi \left(\frac{D}{2}\right)^2 h$).
- **Fase sólida ($V_s, \gamma_s$):** si se informa $\gamma_s$, $V_s = \frac{P_s}{\gamma_s}$; si se informa $V_s$, $\gamma_s = \frac{P_s}{V_s}$.
- **Agua intersticial ($P_w, V_w$):** si se informa el peso húmedo total $P_t$, entonces $P_w = P_t - P_s$; si se informa la humedad gravimétrica $w\%$, entonces $P_w = P_s \cdot \frac{w\%}{100}$ y $P_t = P_s + P_w$. Con ello $V_w = \frac{P_w}{\gamma_w}$.
- **Poros y fase gaseosa:** $V_p = V_t - V_s$ y $V_g = V_p - V_w$.

**Densidades, pesos unitarios y relaciones de fase:**

$$\gamma_d = \frac{P_s}{V_t}, \qquad \gamma = \frac{P_t}{V_t}, \qquad \gamma' = \frac{P_s - V_s \cdot \gamma_w}{V_t}$$

$$n = \frac{V_p}{V_t} \times 100\ (\%), \qquad e = \frac{V_p}{V_s} = \frac{n}{1 - n}, \qquad w = \frac{P_w}{P_s} \times 100\ (\%), \qquad S_r = \frac{V_w}{V_p} \times 100\ (\%)$$

**Cotas de validación física automática y advertencias técnicas:**
- **Bloqueos por inconsistencia física:** el sistema detiene el cálculo si $\gamma_s \notin [1.0, 5.5]\text{ g/cm}^3$, si el volumen de los granos supera al volumen del molde ($V_s > V_t$), si el peso húmedo es menor al peso seco ($P_t < P_s$), si el agua supera el volumen disponible de huecos ($V_w > V_p \iff S_r > 100\%$), o si $\gamma_d < 0.05\text{ g/cm}^3$ / $n \ge 99\%$.
- **Alertas orientativas:** emite advertencia sin bloquear si $\gamma_s \notin [2.65, 2.90]\text{ g/cm}^3$ (típico de materia orgánica o minerales pesados), o si $\gamma_d < 1.20\text{ g/cm}^3$ (suelo muy suelto/orgánico).

### 3. Paso a paso en la app

1. En **`Estudio de Suelos` → `Propiedades Físicas`**, elegí el modo geométrico (**Cilindro $D, h$** o **Volumen total directo $V_t$**) y el selector de **Unidad de densidad** para visualizar resultados (`g/cm³`, `kg/m³` o `kN/m³`).
2. Cargá el peso seco en estufa **$P_s$ (`g`)** y la densidad de partículas **$\gamma_s$ (`g/cm³`)** (o el volumen de sólidos $V_s$).
3. Para el estado húmedo natural, ingresá **Peso total $P_t$ (`g`)** o **Humedad $w$ (`%`)** (si ambos se omiten, calcula las propiedades en estado seco).
4. Presioná **Calcular Propiedades Físicas**, revisá el diagrama de barras de fases ($V_s, V_w, V_g$) y verificá el porcentaje de saturación $S_r\%$.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Partimos de una probeta cilíndrica de ensayo ($D = 5.0\text{ cm}$, $h = 10.0\text{ cm}$, $P_s = 365.75\text{ g}$, $\gamma_s = 2.70\text{ g/cm}^3$) evaluada primero seca y luego con un peso total húmedo de obra $P_t = 410.0\text{ g}$:

- **Geometría y fase sólida (común a ambos estados):**
  - $V_t = \pi \times 2.5^2 \times 10.0 =$ **`196.3495 cm³`**
  - $V_s = \frac{365.75}{2.70} =$ **`135.463 cm³`** $\implies V_p = 196.3495 - 135.463 =$ **`60.8866 cm³`**
  - **Porosidad ($n$):** $\frac{60.8866}{196.3495} \times 100 =$ **`31.01%`** (`nDecimal = 0.310093`)
  - **Índice de poros ($e$):** $\frac{60.8866}{135.463} =$ **`0.44947`** (`44.95%`)
  - **Densidad seca ($\gamma_d$):** $\frac{365.75}{196.3495} =$ **`1.8627 g/cm³`** (`1862.7 kg/m³` / `18.273 kN/m³`)
  - **Densidad sumergida ($\gamma'$):** $\frac{365.75 - 135.463}{196.3495} =$ **`1.1728 g/cm³`** (`11.505 kN/m³`)
- **En estado húmedo con $P_t = 410.0\text{ g}$:**
  - $P_w = 410.0 - 365.75 =$ **`44.25 g`** $\implies V_w =$ **`44.25 cm³`** y aire restante $V_g = 60.8866 - 44.25 =$ **`16.6366 cm³`**.
  - **Densidad natural ($\gamma$):** $\frac{410.0}{196.3495} =$ **`2.0881 g/cm³`** (`2088.1 kg/m³` / `20.484 kN/m³`).
  - **Humedad natural ($w$):** $\frac{44.25}{365.75} \times 100 =$ **`12.1%`** (redondeado a 2 decimales).
  - **Grado de saturación ($S_r$):** $\frac{44.25}{60.8866} \times 100 =$ **`72.68%`**.

### 5. Claves operativas y buenas prácticas de mejora

- **Diferenciar con claridad $V_s$ y $V_t$:** $V_t$ representa el volumen externo total de la probeta (incluyendo vacíos) y $V_s$ únicamente el volumen mineral compacto medido con picnómetro; verificar las dimensiones del anillo tallador asegura el cumplimiento físico $V_s \le V_t$ desde el primer cálculo.
- **Mantener consistencia de balanza y taras en $P_t$ y $P_s$:** pesar el recipiente vacío en la misma balanza antes y después del secado garantiza lecturas coherentes ($P_t \ge P_s$) y agiliza el registro en el sistema.

---

## 1.3 Consistencia de Suelos Finos: Límites de Atterberg y Carta de Plasticidad de Casagrande

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Dos suelos pueden tener granos microscópicos casi del mismo tamaño, pero comportarse de forma completamente opuesta frente al agua: un **limo** pierde resistencia de golpe al humedecerse y se vuelve barro líquido, mientras que una **arcilla** absorbe agua en sus láminas microscópicas, se vuelve moldeable (*plástica*) y cambia de volumen al secarse.

Los **Límites de Atterberg** miden exactamente las fronteras de humedad entre esos estados en la fracción fina que pasa el tamiz Nº 40 (`0.425 mm` / `0.40 mm`):
- **Límite Líquido ($LL$):** humedad a la que el suelo deja de comportarse como sólido plástico y empieza a fluir como un líquido viscoso (se define en la cuchara de Casagrande al cerrarse la ranura de $12.7\text{ mm}$ de altura de caída tras exactamente **$25$ golpes**).
- **Límite Plástico ($LP$):** humedad mínima con la que se puede amasar un rollito de suelo de $3\text{ mm}$ de diámetro antes de que se resquebraje.
- **Índice de Plasticidad ($IP = LL - LP$):** amplitud del rango de humedades donde el suelo es moldeable y cohesivo.

### 2. El motor matemático y normativo (Nivel Ingeniería)

La plataforma calcula el **Límite Líquido** simultáneamente por las tres formulaciones y utiliza como principal la seleccionada (`ASTM`, `UNE` o `Lineal`):

1. **Método `ASTM` (semilogarítmico estándar, por defecto):** ajusta una recta por mínimos cuadrados sobre $w_i$ en función de $\log_{10}(N_i)$ y evalúa en $N = 25$:

   $$LL_{\text{ASTM}} = a + b \cdot \log_{10}(25)$$

2. **Método `UNE` (log-log):** ajusta $\log_{10}(w_i) = a + b \cdot \log_{10}(N_i)$ y evalúa $LL_{\text{UNE}} = 10^{a + b\cdot \log_{10}(25)}$.
3. **Método `Lineal`:** ajusta $w_i = a + b \cdot N_i$ directo y evalúa en $N = 25$.

Para el **Límite Plástico (`LP`)**, promedia las determinaciones válidas (por peso directo en `%` o desde pesadas de recipiente húmedo/seco/tara) y calcula $IP = \max(0,\, LL - LP)$. Si resulta **$LP > LL$**, el sistema **emite una advertencia orientativa** (sin bloquear la carga) para que el operador verifique el ensayo o decida si conservar el registro, adoptando $IP = 0\,\%$ (no plástico) para la clasificación orientativa.

**Carta de Plasticidad de Casagrande:**
- **Línea A:** $\text{IP}_{\text{A}} = 0.73\,(LL - 20)$. Separa arcillas inorgánicas (por encima) de limos y suelos orgánicos (por debajo).
- **Frontera de compresibilidad:** $LL < 50\%$ (baja plasticidad, sufijo `L`) vs. $LL \ge 50\%$ (alta plasticidad, sufijo `H`).
- **Zona de transición:** si $LL < 50\%$, $\text{IP} \ge \text{IP}_{\text{A}}$ y $4 \le IP \le 7$, el suelo clasifica como **`CL-ML`** (arcilla limosa); si $IP = 0$, como **`ML / NP`** (no plástico).

**Índice de Consistencia ($I_C$):** relaciona la humedad natural $w_{\text{nat}}$ con la resistencia cualitativa del estrato *in situ*:

$$I_C = \frac{LL - w_{\text{nat}}}{IP}$$

- $I_C > 1.0$: **Dura** ($> 100\text{ kN/m}^2$) · $|I_C - 1.0| \le 0.02$: **Semidura** ($\sim 100\text{ kN/m}^2$) · $0.75 \le I_C$: **Firme** ($\sim 100\text{ kN/m}^2$) · $0.50 \le I_C < 0.75$: **Blanda** ($\sim 40\text{ kN/m}^2$) · $0.25 \le I_C < 0.50$: **Pastosa** · $0 \le I_C < 0.25$: **Semifluida** · $I_C < 0$: **Fluida**.

**Cotas de validación física automática:** se requieren al menos 2 puntos en cuchara con distinto número de golpes; $1 \le N \le 500$ golpes y $0 < w \le 500\%$ (acotando valores fuera de escala física); $0 < LL \le 500\%$ y $LP \le LL$.

### 3. Paso a paso en la app

1. Entrá a **`Estudio de Suelos` → `Atterberg & Casagrande`**.
2. Seleccioná el **Método LL** (`ASTM` recomendado). Agregá entre 3 y 5 filas de golpes y humedad (idealmente rodeando $N = 25$, por ejemplo entre `12` y `38` golpes), pudiendo ingresar `%` directo o tara/húmedo/seco.
3. Ingresá el **Límite Plástico ($LP$)** (directo o por cápsulas) y la **Humedad natural ($w_{\text{nat}}$)** si deseás calcular $I_C$.
4. Ejecutá **Calcular Atterberg & Casagrande** para visualizar ambos gráficos interactivos: la recta de fluidez con $N = 25$ y el punto sobre la Carta de Casagrande.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Ensayo de referencia con método `ASTM`, $LP = 5.42\%$ y $w_{\text{nat}} = 8.0\%$:

| Punto Cuchara | Golpes $N$ | Humedad $w$ (%) |
| :---: | :---: | :---: |
| 1 | `37` | `15.0%` |
| 2 | `28` | `22.0%` |
| 3 | `19` | `26.0%` |
| 4 | `13` | `33.0%` |

- **Ajuste semilogarítmico (`ASTM`):** pendiente $= -37.553892$, intercepto $= 74.773394$, coeficiente $R^2 = \mathbf{0.977535}$.
- **Límite Líquido (`ASTM`):** **`22.2753%`** (comparativa devuelta por el motor: `UNE = 21.4079%`, `Lineal = 23.4694%`).
- **Índice de Plasticidad ($IP$):** $22.2753 - 5.42 =$ **`16.8553%`** $\to$ descripción: **`Arcilloso (10 <= IP <= 20)`**.
- **Carta de Casagrande:** Línea A en $LL = 22.2753\%$ vale $\text{IP}_{\text{A}} = 0.73(22.2753 - 20) =$ **`1.661%`**. Como $16.8553 \ge 1.661$ (`sobreLineaA = True`), $LL < 50\%$ y $IP > 7$, clasifica como **`CL` — Arcilla de baja plasticidad**.
- **Índice de Consistencia ($I_C$):** $\frac{22.2753 - 8.0}{16.8553} =$ **`0.8469`** $\to$ estado **`Firme`** ($\sim 100\text{ kN/m}^2$).

![Curva de fluidez ASTM y Carta de Plasticidad de Casagrande del caso L4](assets/cap01_atterberg_casagrande.png)

### 5. Claves operativas y buenas prácticas de mejora

- **Distribuir las determinaciones de cuchara a ambos lados de los 25 golpes:** tomar puntos por encima y por debajo de 25 golpes permite interpolar dentro del rango ensayado y mejorar la precisión de la regresión logarítmica de $LL$.
- **Verificar la altura de caída de $10\text{ mm}$ y el tamizado previo por malla Nº 40:** preparar la pasta fina con la graduación normalizada favorece un cierre uniforme del surco y asegura consistencia física entre $LL$ y $LP$ ($LL \ge LP$).

---

## 1.4 Análisis Granulométrico de Suelos por Tamizado (`ASTM / USCS` vs. `UNE / CTE`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

La granulometría separa un suelo en familias de tamaño haciendo pasar una muestra seca por una torre de tamices metálicos ordenados desde el más abierto arriba hasta el más fino abajo. En obra es esencial para saber si el suelo es **permeable y drenante** (gravas y arenas limpias, aptas para rellenos estructurales o subbases) o si la matriz está dominada por **finos** (limos y arcillas que retienen humedad y pierden capacidad portante). Además, permite distinguir si un suelo granular está **bien graduado** (tiene tamaños variados que encajan unos dentro de otros formando un esqueleto denso) o **uniforme / mal graduado** (todos los granos iguales, dejando muchos huecos).

### 2. El motor matemático y normativo (Nivel Ingeniería)

La plataforma soporta dos series normativas independientes:
- **Serie `ASTM / USCS`:** corte Grava/Arena en **Nº 4 (`4.75 mm`)** y corte Arena/Finos en **Nº 200 (`0.075 mm`)**.
- **Serie `UNE / CTE`:** corte Grava/Arena en **`2,0 mm`** y corte Arena/Finos en **`0,08 mm`** (criterio clásico `UNE 103101 / CTE` aplicado por el motor de clasificación; la tabla oficial de tamices incluye además el tamiz vigente `0,063 mm` de `UNE-EN ISO 17892-4 / ISO 14688-1`).

**Fracciones y diámetros característicos:**  
A partir de los porcentajes pasantes en la curva, el cálculo interpola en escala **logarítmica** los diámetros $D_{10}$ (diámetro efectivo de Hazen), $D_{30}$ y $D_{60}$ (siempre dentro del rango medido, sin extrapolar):

$$\log_{10}(D_T) = \log_{10}(d_{\text{inf}}) + \frac{T - P_{\text{inf}}}{P_{\text{sup}} - P_{\text{inf}}} \left(\log_{10}(d_{\text{sup}}) - \log_{10}(d_{\text{inf}})\right)$$

Con ellos calcula los dos coeficientes geométricos de forma de curva:

$$C_u = \frac{D_{60}}{D_{10}}, \qquad C_c = \frac{D_{30}^2}{D_{10} \cdot D_{60}}$$

**Reglas de clasificación:**
- Si **$\text{finos} > 10\%$**: alerta que se requiere ensayo de sedimentación (hidrómetro) para caracterizar la fracción fina.
- Si **$\text{finos} > 50\%$**: clasifica como **`FINO (Ir a Atterberg)`** y deriva el suelo al Módulo 2 (`CL / CH / ML / MH`).
- Si **$\text{finos} \le 50\%$**: evalúa cuál fracción domina en el esqueleto grueso (`gravaFraccionGruesaPct > 50%` $\implies$ Grava `G`; caso contrario Arena `S`):
  - **Grava bien graduada (`GW`):** $C_u > 4.0$ y $1.0 \le C_c \le 3.0$; de lo contrario **`GP`** (*pobremente graduada*).
  - **Arena bien graduada (`SW`):** $C_u > 6.0$ y $1.0 \le C_c \le 3.0$; de lo contrario **`SP`**.

**Validación física y advertencias orientativas:** el sistema detiene el cálculo ante tamices con abertura duplicada, pesos retenidos negativos o suma de retenidos superior a la masa total. En cambio, ante curvas donde un tamiz más fino presenta mayor `% pasante` que el tamiz superior inmediato (curva no monotónica) o relaciones $D_{10} > D_{30} > D_{60}$, emite una **advertencia orientativa** permitiendo que el operador revise el tamizado y decida si conservar la carga.

### 3. Paso a paso en la app

1. Entrá a **`Estudio de Suelos` → `Granulometría y Clasificación`**.
2. Elegí el **modo de trabajo** dentro de la misma vista: **Laboratorio completo** (curva de tamices pasantes o retenidos, $D_{10}, D_{30}, D_{60}$, $C_u, C_c$, `USCS / IRAM` o `UNE / CTE`) o **Carga rápida vial** (`USCS / AASHTO M 145` desde tamices clave y límites de Atterberg, con cálculo del Índice de Grupo `GI`).
3. En el modo de laboratorio completo, la serie de tamices sigue el marco normativo del proyecto (`ASTM/IRAM` o `UNE/CTE`); cargá los tamices de mayor a menor abertura (tolerando coma o punto decimal) o usá **Cargar ejemplo del ensayo** (`L6` por parámetros directos o `L7` por tabla `UNE`).
4. Presioná **Analizar Granulometría** para inspeccionar el gráfico semilogarítmico con $D_{10}, D_{30}, D_{60}$ marcados y la tabla de retenidos parciales/acumulados.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Ensayo de referencia en serie `UNE` (8 tamices cargados por `% pasante` desde `40 mm` = `100%` hasta `0.08 mm` = `3.0%`):

- **Fracciones sobre la muestra total:**
  - Grava ($> 2.0\text{ mm}$): $100 - 20.0 =$ **`80.0%`** (`82.47%` de la fracción gruesa).
  - Finos ($\le 0.08\text{ mm}$): **`3.0%`** ($\le 10\%$, no requiere hidrómetro).
  - Arena ($0.08\text{ a }2.0\text{ mm}$): $100 - 80.0 - 3.0 =$ **`17.0%`** (`17.53%` de la fracción gruesa).
- **Diámetros efectivos por interpolación logarítmica:**
  - $D_{10} =$ **`0.3667 mm`** · $D_{30} =$ **`5.4963 mm`** · $D_{60} =$ **`19.8525 mm`**.
- **Coeficientes de gradación:**
  - $C_u = \frac{19.8525}{0.3667} =$ **`54.14`** (cumple $> 4.0$).
  - $C_c = \frac{5.4963^2}{0.3667 \times 19.8525} =$ **`4.15`** (excede el techo $[1.0, 3.0]$ por falta de fracción intermedia suficiente entre $6.3\text{ mm}$ y $2.0\text{ mm}$).
- **Clasificación exacta del motor:** aunque $C_u$ es alto, al fallar $C_c \in [1.0, 3.0]$ el algoritmo asigna **`GP` — Grava pobremente graduada**.

![Curva granulométrica semilogarítmica y diámetros característicos UNE L7](assets/cap01_granulometria_suelo.png)

### 5. Claves operativas y buenas prácticas de mejora

- **Alinear la serie de tamices con el pliego del proyecto:** elegir `ASTM/IRAM` (`Nº 200 = 0.075 mm`, corte grava/arena en `4.75 mm`) o `UNE` (`0.08 mm`, corte en `2.0 mm`) según la especificación de referencia asegura porcentajes comparables entre el laboratorio y la memoria técnica.
- **Lavar la muestra sobre el tamiz de finos antes de secar y tamizar:** este paso sencillo desprende los grumos arcillosos adheridos y permite medir con exactitud la fracción real de grava, arena y finos.

---

## 1.5 Planificación de Campañas de Reconocimiento Geotécnico (`CTE DB-SE-C`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Una vez estimado el grupo del terreno (`T1`, `T2` o `T3`) y conocida la envergadura del edificio proyectado, llega la pregunta crítica de presupuesto y seguridad: **¿cuántos puntos hay que explorar, hasta qué profundidad y con qué máquina?** Perforar de menos deja sin detectar un lente de arcilla blanda bajo una esquina; usar calicata (excavación a cielo abierto con retroexcavadora) donde hay napa freática o se necesitan $12\text{ m}$ de profundidad resulta técnicamente inútil y peligroso por derrumbe.

### 2. El motor matemático y normativo (Nivel Ingeniería)

El módulo codifica las tipologías constructivas **`C0` a `C4`** del `CTE DB-SE-C`:
- **`C0`:** $< 4$ plantas y superficie en planta $< 300\text{ m}^2$.
- **`C1`:** $< 4$ plantas y superficie $\ge 300\text{ m}^2$.
- **`C2`:** $4$ a $10$ plantas · **`C3`:** $11$ a $20$ plantas · **`C4`:** $> 20$ plantas o construcciones singulares/monumentales.

**Tabla normativa `CTE DB-SE-C` (distancia máxima $d_{\max}$ y profundidad mínima bajo rasante de cimentación):**

| Tipo de Edificación | Terreno `T1` ($d_{\max}$ / Prof. mín.) | Terreno `T2` ($d_{\max}$ / Prof. mín.) | Terreno `T3` |
| :--- | :---: | :---: | :--- |
| **`C0`** ($< 4$ pl., $< 300\text{ m}^2$) | `35 m` / `6 m` | `30 m` / `18 m` | No aplica cuadro estándar (`campaña específica`) |
| **`C1`** ($< 4$ pl., $\ge 300\text{ m}^2$) | `35 m` / `6 m` | `30 m` / `18 m` | No aplica cuadro estándar |
| **`C2`** ($4\text{–}10$ plantas) | `30 m` / `12 m` | `25 m` / `25 m` | No aplica cuadro estándar |
| **`C3`** ($11\text{–}20$ plantas) | `25 m` / `14 m` | `20 m` / `30 m` | No aplica cuadro estándar |
| **`C4`** ($> 20$ pl. / singular) | `20 m` / `16 m` | `17 m` / `35 m` | No aplica cuadro estándar |

- **Regla de cantidad mínima de puntos:** mínimo absoluto **`3 puntos`** distribuidos en perímetro de la planta edificada y centro (nunca en patios o sectores sin carga). Cuando se informa superficie $S_{\text{planta}}$, el motor calcula:

  $$N_{\text{puntos}} = \max\!\left(3,\ \left\lceil \frac{S_{\text{planta}}}{d_{\max}^2} \right\rceil\right)$$

- **Árbol de decisión Calicata / Pozo vs. Sondeo Mecánico:**

```mermaid
flowchart TD
    IN["Evaluacion de tecnica de reconocimiento"] --> P{"Profundidad < 4.0 m?"}
    P -->|"No (>= 4.0 m)"| SON["Sondeo Mecanico obligatorio"]
    P -->|"Si (< 4.0 m)"| NF{"Sin nivel freatico?"}
    NF -->|"Hay napa"| SON
    NF -->|"Seco"| EX{"Terreno excavable?"}
    EX -->|"No (roca/duro)"| SON
    EX -->|"Si"| SP{"Sin SPT ni muestras inalteradas profundas?"}
    SP -->|"Requiere SPT o inalteradas"| SON
    SP -->|"No requiere"| CAL["Calicata / Pozo admitido"]
    CAL --> ENT{"Profundidad > 1.5 m?"}
    ENT -->|"Si"| WARN["Alerta: Entibar paredes (1.5 a 2.0 m)"]
```

**Cotas de validación física automática:** número de plantas en $[0, 250]$, superficie en planta en $(0, 1.000.000]\text{ m}^2$ y profundidad prevista en $(0, 200]\text{ m}$.

### 3. Paso a paso en la app

1. Abrí **`Estudio de Suelos` → `Reconocimiento CTE`** *(exclusivo de proyectos en perfil `ES`)*.
2. Elegí el **Grupo de Terreno (`T1/T2/T3`)** y el **Tipo de Construcción (`C0–C4`)** o dejá que el motor lo deduzca ingresando **Plantas** y **Superficie en planta ($\text{m}^2$)**.
3. Indicá si existe **Nivel freático**, si el terreno es **Excavable mecánicamente** y si el estudio requiere **Ensayos SPT** o **Muestras inalteradas profundas**.
4. Presioná **Planificar Reconocimiento** para obtener puntos recomendados, distancia máxima, profundidad mínima y técnica autorizada.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Caso de ejemplo para edificio residencial de 4–10 plantas (`C2`) sobre terreno favorable (`T1`) con planta edificada de $450\text{ m}^2$, sin nivel freático, terreno excavable, pero con requerimiento de ensayos `SPT` y muestras inalteradas:

- **Parámetros normativos (`T1` / `C2`):** $d_{\max} = \mathbf{30\text{ m}}$, profundidad mínima $= \mathbf{12\text{ m}}$ bajo cota de cimentación.
- **Puntos por área:** $\lceil 450 / 30^2 \rceil = \lceil 0.5 \rceil = 1 \implies \max(3, 1) =$ **`3 puntos`** recomendados (perímetro + centro).
- **Selector de técnica (`metodoReconocimiento`):** **`Sondeo Mecánico`** (`esCalicata = false`), debido a tres motivos simultáneos: profundidad de $12.0\text{ m} \ge 4.0\text{ m}$, requerimiento de ensayos `SPT` y extracción de muestras inalteradas profundas.

### 5. Claves operativas y buenas prácticas de mejora

- **Distribuir los puntos de reconocimiento cubriendo la huella cargada:** ubicar las exploraciones en perímetro y centro del área proyectada representa fielmente el bulbo de presiones bajo la estructura.
- **Planificar la seguridad en excavaciones a cielo abierto:** cuando el módulo habilita `Calicata / Pozo` ($< 4\text{ m}$), incorporar la entibación de paredes a partir de **$1.5\text{ m}$** de profundidad protege al equipo de campo, en línea con la alerta automática del sistema.

---

## 1.6 Ensayo de Penetración Estándar (`SPT` — `UNE-EN ISO 22476-3`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Dentro de un sondeo mecánico, el **Ensayo de Penetración Estándar (`SPT`)** es el termómetro universal de la resistencia natural del terreno en profundidad. Consiste en hincar un tomamuestras partido normalizado golpeando el varillaje desde superficie con una maza normalizada de **$63.5\text{ kg}$** que cae libremente desde **$76.2\text{ cm}$** de altura.

El operario registra cuántos golpes hacen falta para hacer avanzar el tomamuestras en **tres tramos consecutivos de $15\text{ cm}$** ($45\text{ cm}$ en total). El primer tramo ($0\text{–}15\text{ cm}$) atraviesa material perturbado por la propia perforación, por lo que sirve solo para **"asentar"** la cuchara y **nunca se suma al resultado resistente**. La resistencia real del estrato virgen ($N_{\text{SPT}}$) surge de los últimos $30\text{ cm}$.

![Viñeta: Criterio de cómputo en SPT — tramo de asiento (0–15 cm) frente a tramos resistentes (15–45 cm)](assets/vineta_01_spt_asiento.png)

### 2. El motor matemático y normativo (Nivel Ingeniería)

El módulo implementa `UNE-EN ISO 22476-3`:

- **Regla de cómputo estándar:**

  $$N_{\text{SPT}} = N_{15\text{-}30} + N_{30\text{-}45}$$

- **Regla de Rechazo (`"R"`):** si cualquiera de los tres tramos alcanza o supera los **`50 golpes`** ($N_{0\text{-}15} \ge 50$, $N_{15\text{-}30} \ge 50$ o $N_{30\text{-}45} \ge 50$), el ensayo se detiene por rechazo mecánico, el resultado se informa como **`"R"`** (`nSpt = null`) y en el perfil gráfico se representa en abscisa **`100`**.
- **Clasificación orientativa de compacidad:**
  - $N < 4$: *Muy suelta* · $4 \le N < 10$: *Suelta* · $10 \le N < 30$: *Medianamente densa* · $30 \le N < 50$: *Densa* · $N \ge 50$: *Muy densa* · Rechazo: *Estrato muy denso / roca*.

**Cotas de validación física automática:** profundidad $z \in [0, 300]\text{ m}$ y cada tramo de golpeo acotado a $[0, 200]$ golpes.

### 3. Paso a paso en la app

1. Entrá a **`Estudio de Suelos` → `Ensayo SPT`**.
2. Agregá filas por cada cota ensayada ingresando la **Profundidad $z$ (`m`)** y los tres valores de golpeo: **$N_{0\text{-}15}$**, **$N_{15\text{-}30}$** y **$N_{30\text{-}45}$**.
3. Presioná **Evaluar Perfil SPT**. La app ordena automáticamente por profundidad, computa $N_{\text{SPT}}$, detecta rechazos y dibuja el perfil geotécnico con eje vertical invertido.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Sondeo de referencia con 4 cotas ensayadas desde $2.0\text{ m}$ hasta $12.5\text{ m}$:

| Profundidad $z$ (m) | Asiento $N_{0\text{-}15}$ | Tramo $N_{15\text{-}30}$ | Tramo $N_{30\text{-}45}$ | Cálculo en Motor | Resultado | Compacidad Orientativa |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`2.0`** | `3` | `5` | `6` | $5 + 6$ | **`11`** | Medianamente densa ($10 \le N < 30$) |
| **`5.0`** | `10` | `13` | `16` | $13 + 16$ | **`29`** | Medianamente densa ($10 \le N < 30$) |
| **`8.5`** | `12` | `18` | `21` | $18 + 21$ | **`39`** | Densa ($30 \le N < 50$) |
| **`12.5`** | `20` | `45` | `51` | $N_{30\text{-}45} = 51 \ge 50$ | **`R`** (`graf. 100`) | Rechazo (estrato muy denso / roca) |

- **Resumen del perfil (`procesar_perfil_spt`):** `4` ensayos evaluados, `1` rechazo a $12.5\text{ m}$ (emite advertencia gráfica `"R" (100)`), y promedio de golpes en cotas válidas: **`nPromedioValidos = 26.3`**.

![Perfil estratigráfico SPT con golpes por cota y umbral de rechazo](assets/cap01_spt_perfil.png)

### 5. Claves operativas y buenas prácticas de mejora

- **Computar exclusivamente los últimos 30 cm ($N_{15\text{-}30} + N_{30\text{-}45}$):** reservar el primer tramo ($0\text{–}15\text{ cm}$) como asiento del tomamuestras entrega una estimación confiable de la resistencia del estrato virgen.
- **Registrar rechazo (`R`) al alcanzar 50 golpes en un tramo:** detener la hinca en ese límite cuida la integridad de la zapata del tomamuestras y documenta con precisión el techo del estrato resistente o la presencia de un obstáculo.

---

## 1.7 Compactación Proctor, Curva de Saturación 100 % (`ZAV`) y Control de Compactación en Obra

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando se construye un terraplén vial, un relleno bajo platea o una base estabilizada, compactar suelo totalmente seco es imposible porque los granos rozan entre sí; compactar suelo encharcado tampoco funciona porque el agua atrapada no se comprime y rebota bajo el rodillo ("colchoneo"). Existe una **humedad justa llamada Humedad Óptima ($w_{\text{opt}}$)** con la que una misma energía de pisón o rodillo logra la **Densidad Seca Máxima ($\gamma_{d,\max}$)** posible.

El ensayo **Proctor** compacta de 4 a 6 moldes del mismo suelo aumentando el agua paso a paso para encontrar ese pico y traza la frontera física inviolable llamada **Curva de Cero Vacíos de Aire (`ZAV`, saturación 100 %)**. Luego, el módulo verifica testigos sacados de la obra para dictaminar si alcanzaron el porcentaje de compactación exigido por el pliego (típicamente $\ge 95\%$ o $98\%$).

![Viñeta: Verificación de tara y collarín en el ensayo Proctor frente a la curva límite ZAV](assets/vineta_01_proctor_zav.png)

### 2. El motor matemático y normativo (Nivel Ingeniería)

El área **`Proctor & Cono de Arena`** está habilitada en **las tres normas (`AR`, `ES` y `US`)** y adapta automáticamente el título y los presets visibles según el marco reglamentario único del proyecto (**`IRAM 10511 / IRAM 10522`** en `AR`, **`UNE 103500 / UNE 103501`** en `ES` y **`ASTM D698 / ASTM D1557`** en `US`), integrando en la misma vista dos secciones complementarias: el **ensayo Proctor de laboratorio** (curva de compactación y barrera `ZAV` para obtener $\gamma_{d,\max}$ y $w_{\text{opt}}$) y el **control de compactación *in situ* por Cono de Arena** (**`IRAM 10526` / `ASTM D1556` / `UNE 103503`**), que sincroniza automáticamente los valores de referencia Proctor recién calculados o admite cargar una **referencia de certificado externo**. Soporta las 4 configuraciones predefinidas con parámetros editables:
- **`UNE_NORMAL` (`UNE 103500`, perfil `ES`):** molde $1000\text{ cm}^3$, maza $2.5\text{ kg}$, caída $305\text{ mm}$, $3$ capas, $26$ golpes/capa.
- **`UNE_MODIFICADO` (`UNE 103501`, perfil `ES`):** molde $2320\text{ cm}^3$, maza $4.54\text{ kg}$, caída $457\text{ mm}$, $5$ capas, $60$ golpes/capa.
- **`ASTM_ESTANDAR` (`IRAM 10511` en `AR` / `ASTM D698` en `US`):** molde $944\text{ cm}^3$, $2.5\text{ kg}$, $305\text{ mm}$, $3$ capas, $25$ golpes/capa.
- **`ASTM_MODIFICADO` (`IRAM 10522` en `AR` / `ASTM D1557` en `US`):** molde $2124\text{ cm}^3$, $4.54\text{ kg}$, $457\text{ mm}$, $5$ capas, $56$ golpes/capa.

**Cálculo de cada punto y ajuste parabólico:**
Para cada molde con peso total $P_{\text{molde+suelo}}$ y tara $P_{\text{molde}}$:

$$\gamma_h = \frac{P_{\text{molde+suelo}} - P_{\text{molde}}}{V_{\text{molde}}}, \qquad \gamma_d = \frac{\gamma_h}{1 + \frac{w\%}{100}}$$

Sobre los $m \ge 3$ puntos (recomendado $5\text{–}6$ puntos), el motor resuelve el sistema normal $3\times 3$ para la parábola $\gamma_d(w) = a w^2 + b w + c$ y halla el vértice:

$$w_{\text{opt}} = -\frac{b}{2a}, \qquad \gamma_{d,\max} = a\,w_{\text{opt}}^2 + b\,w_{\text{opt}} + c$$

**Frontera física de Cero Vacíos de Aire (`ZAV`, $S_r = 100\%$):**

$$\gamma_{d,\text{ZAV}}(w) = \frac{\gamma_s}{1 + \left(\frac{w}{100}\right)\gamma_s}$$

**Control de obra:** a partir del testigo (cilindro $D, h$ o volumen directo) y masa seca $P_{\text{sec}}$ (directa o desde pérdida de agua / humedad de obra), calcula el Grado de Compactación $GC\% = \frac{\gamma_{d,\text{obra}}}{\gamma_{d,\max}} \times 100$ y compara contra la exigencia (`95%` por defecto).

**Bloqueos por inconsistencia física:**
1. **Exigencia de ambas ramas:** el máximo muestreado no puede estar en los extremos; deben existir puntos en **rama seca** y **rama húmeda** rodeando el pico, y la parábola debe tener concavidad descendente ($a < 0$).
2. **Inviolabilidad de la `ZAV`:** ningún punto medido ni el pico ajustado pueden superar $\gamma_s$ ni exceder $\gamma_{d,\text{ZAV}}(w) + 0.05\text{ g/cm}^3$.
3. Molde en $[100, 20.000]\text{ cm}^3$, $\gamma_s \in [1.2, 5.5]\text{ g/cm}^3$, $\gamma_d \in [0.40, 3.50]\text{ g/cm}^3$ y exigencia en obra $\le 105\%$.

### 3. Paso a paso en la app

1. Abrí **`Estudio de Suelos` → `Proctor & Cono de Arena`**.
2. En la **Sección A — Ensayo Proctor en Laboratorio**, elegí el tipo de ensayo (**Proctor Normal o Modificado `UNE` / `ASTM-IRAM`**) e ingresá $\gamma_s$ (por defecto `2.65 g/cm³`).
3. Cargá de 4 a 6 puntos de ensayo ingresando $(P_{\text{molde+suelo}}, P_{\text{molde}})$ o $\gamma_d$ directo, junto con su humedad $w\%$ (o cápsulas de secado) y presioná **Calcular Curva Proctor & Control**.
4. En la **Sección B — Control *in situ* por Cono de Arena** (integrada debajo en la misma vista) o en el panel de testigo cilíndrico, utilizá automáticamente el par $(\gamma_{d,\max}, w_{\text{opt}})$ recién obtenido en laboratorio —o elegí ingresar una **referencia de certificado de laboratorio externo**— junto con las mediciones de campo y el porcentaje mínimo exigido (`95%`).

### 4. Caso práctico resuelto (Verificado en la plataforma)

Conjunto de ensayo de referencia (Proctor Normal `UNE`, $V_{\text{molde}} = 1000\text{ cm}^3$, $P_{\text{molde}} = 5230\text{ g}$, $\gamma_s = 2.65\text{ g/cm}^3$):

| Molde | $P_{\text{molde+suelo}}$ (g) | Peso Húmedo $P_h$ (g) | Humedad $w$ (%) | Peso Seco $P_s$ (g) | $\gamma_d$ (`g/cm³`) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 1 *(rama seca)* | `6925` | `1695.0` | `10.96%` | `1527.58` | **`1.5276`** |
| 2 *(rama seca)* | `7060` | `1830.0` | `12.50%` | `1626.67` | **`1.6267`** |
| 3 *(pico)* | `7215` | `1985.0` | `14.50%` | `1733.62` | **`1.7336`** |
| 4 *(rama húmeda)* | `7205` | `1975.0` | `16.50%` | `1695.28` | **`1.6953`** |
| 5 *(rama húmeda)* | `7130` | `1900.0` | `18.50%` | `1603.38` | **`1.6034`** |

- **Ajuste parabólico de laboratorio:**
  - **Humedad Óptima ($w_{\text{opt}}$):** **`15.20%`**.
  - **Densidad Seca Máxima ($\gamma_{d,\max}$):** **`1.723 g/cm³`** (`1723.0 kg/m³` / `16.903 kN/m³`).
- **Control en Obra** con testigo cilíndrico $D = 6\text{ cm}$, $h = 10\text{ cm}$ ($V = \mathbf{282.74\text{ cm}^3}$), $P_{\text{nat}} = 534.94\text{ g}$, pérdida de agua por estufa $= 63.0\text{ g}$ y exigencia $= 95\%$:
  - $P_{\text{sec}} = 534.94 - 63.0 =$ **`471.94 g`** $\implies w_{\text{obra}} = \frac{63.0}{471.94} \times 100 =$ **`13.35%`**.
  - $\gamma_{d,\text{obra}} = \frac{471.94}{282.74} =$ **`1.6691 g/cm³`**.
  - Frente a $\gamma_{d,\max} = 1.723\text{ g/cm}^3$: $GC = \frac{1.6691}{1.723} \times 100 =$ **`96.87%`** ($\ge 95\% \implies$ **`APROBADO`**). *(Nota: si en el formulario se usa la referencia redondeada de catálogo `1.75 g/cm³`, resulta $GC = 95.38\%$, también `APROBADO`).*

![Curva Proctor Normal ajustada, barrera ZAV de saturación 100% y testigo de obra](assets/cap01_proctor_zav.png)

### 5. Claves operativas y buenas prácticas de mejora

- **Descontar siempre el collarín y verificar la tara y el volumen calibrado del molde:** estas comprobaciones mantienen los puntos experimentales dentro de la zona físicamente válida ($S_r \le 100\%$) respecto de la curva `ZAV` y aseguran una determinación exacta de $\gamma_{d,\max}$.
- **Incluir determinaciones tanto en rama seca como en rama húmeda:** abarcar ambos lados del contenido óptimo de humedad permite ajustar una parábola cóncava bien definida y obtener un vértice estable en el ensayo.

---

## 1.8 Ensayos Viales e *In Situ* Complementarios (`DCP`, `USCS / AASHTO` y `Cono de Arena`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Los ensayos viales e *in situ* complementarios de **`Estudio de Suelos`** cubren la evaluación rápida de subrasantes y el control superficial de terraplenes, integrados dentro de las vistas correspondientes:
- **Sondeo Dinámico `DCP` (`ASTM D6951`):** un penetrómetro portátil manual con maza de $8.0\text{ kg}$ que mide penetración continua en milímetros cada pocos golpes para detectar rápidamente estratos blandos, subrasantes y estimar $\text{CBR}\%$.
- **Clasificación Vial `USCS / AASHTO` (`M 145`):** integrada como modo de carga rápida dentro de **`Granulometría y Clasificación`**, cruza los tamices clave con los límites de Atterberg para entregar tanto el símbolo geomecánico `USCS` como la categoría vial `AASHTO` (`A-1-a` hasta `A-7-6`) con su **Índice de Grupo (`GI`)**.
- **Cono de Arena (`IRAM 10526` / `ASTM D1556` / `UNE 103503`):** integrado como sección *in situ* dentro de **`Proctor & Cono de Arena`**, mide el volumen exacto de un hoyo excavado en suelos granulares o gravosos mediante arena patrón calibrada seca y fluida, vinculándose directo a la curva Proctor del laboratorio o a un certificado externo.

![Viñeta: Control de compactación en campo mediante Cono de Arena (IRAM 10526) y verificación con penetrómetro dinámico DCP (ASTM D6951)](assets/vineta_01_cono_arena_dcp.jpg)

### 2. El motor matemático y normativo (Nivel Ingeniería)

- **Correlaciones `DCP` (`ASTM D6951`):** para cada intervalo de penetración $\Delta p$ (mm) en $\Delta N$ golpes, el índice es $\text{DPI} = \frac{\Delta p}{\Delta N}\text{ [mm/golpe]}$ (con $\text{DPI}_{\text{ef}} = \text{DPI}/2$ si se usa maza liviana de $4.6\text{ kg}$):
  - Suelos estándar: $\text{CBR} = \frac{292}{\text{DPI}_{\text{ef}}^{1.12}}$ · Arenas: $\text{CBR} = \frac{245}{\text{DPI}_{\text{ef}}^{1.12}}$ · Arcillas plásticas: $\text{CBR} = \frac{1}{(0.017019 \cdot \text{DPI}_{\text{ef}})^2}$ (acotado a $[0.5, 100]\%$).
  - Tensión admisible preliminar: $\sigma_{\text{adm}} = \text{clip}(0.075 \cdot \text{CBR},\ 0.3,\ 3.5)\text{ [kg/cm}^2]$; módulo de balasto $k_{30} = 1.2 \cdot \text{CBR}^{0.77}\text{ [kg/cm}^3]$.
- **Clasificación `AASHTO` e Índice de Grupo ($GI$):** para suelos finos con pasante Nº 200 $F > 35\%$:

  $$GI = (F - 35)\bigl[0.2 + 0.005(LL - 40)\bigr] + 0.01(F - 15)(IP - 10)$$

  El grupo se clasifica según frontera $LL \le 40\%$ vs. $> 40\%$ y la relación $IP$ frente a $10$ y $(LL - 30)$ (`A-4`, `A-5`, `A-6`, `A-7-5`, `A-7-6`).
- **Cono de Arena (`IRAM 10526`):** descontando de la arena total gastada la constante del cono metálico ($M_{\text{cono}}$):

  $$M_{\text{hoyo}} = (M_{\text{ini}} - M_{\text{sob}}) - M_{\text{cono}}, \qquad V_{\text{hoyo}} = \frac{M_{\text{hoyo}}}{\rho_{\text{arena patrón}}}, \qquad \gamma_{d,\text{sitio}} = \frac{M_{\text{húmedo}} / V_{\text{hoyo}}}{1 + w_{\text{sitio}}/100}$$

![Figura 1.3 — Esquema acotado de ensayos de campo: densidad in situ por Cono de Arena (IRAM 10526 / ASTM D1556) y Penetrómetro Dinámico de Cono DCP (ASTM D6951, maza 8,0 kg, caída 575 mm, cono 60°)](assets/cap01_cono_arena_y_dcp.svg)

### 3. Paso a paso en la app

1. **En `Sondeo Dinámico (DCP)`:** cargá la masa del martillo (`8.0` o `4.6 kg`), el tipo de suelo y las lecturas acumuladas crecientes `(Golpes, Penetración mm)`; presioná **Procesar Sondeo DCP**.
2. **En `Granulometría y Clasificación` (modo vial rápido `USCS / AASHTO`):** ingresá los porcentajes pasantes en tamices clave o las masas retenidas junto con la masa seca total y las cápsulas de Atterberg (`LL/LP`) para obtener la clasificación vial dual y el `GI`.
3. **En `Proctor & Cono de Arena` (sección *in situ*):** ingresá la densidad calibrada de la arena patrón, la constante del cono, el peso inicial y sobrante del frasco, la masa extraída del hoyo, su humedad y confirmá la $\gamma_{d,\max}$ Proctor (tomada automáticamente de la curva de laboratorio o cargada desde un certificado externo).

### 4. Casos prácticos resueltos (Verificados en la plataforma)

- **Caso `DCP` (maza `8.0 kg`, suelo estándar):** lecturas acumuladas `(0 golpes, 0 mm)`, `(8 golpes, 160 mm)` y `(24 golpes, 320 mm)`:
  - Tramo `0–0.16 m`: $\text{DPI} = 160 / 8 =$ **`20.0 mm/golpe`** $\implies \text{CBR} =$ **`10.2%`**, $\sigma_{\text{adm}} =$ **`0.76 kg/cm²`** (`75.0 kPa`), $k_{30} =$ **`7.17 kg/cm³`** (*Estrato firme / compactado*).
  - Tramo `0.16–0.32 m`: $\text{DPI} = 160 / 16 =$ **`10.0 mm/golpe`** $\implies \text{CBR} =$ **`22.2%`**, $\sigma_{\text{adm}} =$ **`1.66 kg/cm²`** (`162.9 kPa`), $k_{30} =$ **`13.04 kg/cm³`** (*Estrato denso / muy firme*).
  - Resumen global ($320\text{ mm} / 24\text{ golpes} = 13.33\text{ mm/golpe}$): $\text{CBR medio} =$ **`16.0%`**, $\sigma_{\text{adm}} =$ **`1.2 kg/cm²`**.
- **Caso `USCS / AASHTO` Vial ($500\text{ g}$ secos totales):** retenidos `40 g` en Nº 4 (`92%` pasa), `35 g` en Nº 10 (`85%` pasa), `85 g` en Nº 40 (`68%` pasa) y `110 g` en Nº 200 (`46%` pasa, luego $46\%$ finos); Atterberg con $LL = \mathbf{38.7\%}$, $LP = \mathbf{19.87\%}$, $IP = \mathbf{18.83\%}$:
  - Como $F = 46\% < 50\%$ con arena $> $ grava y $IP > 7$ sobre Línea A ($\text{IP}_{\text{A}} = 13.65\%$), en **`USCS`** clasifica como **`SC` (Arena arcillosa)**.
  - Como $F = 46\% > 35\%$, $LL = 38.7 \le 40\%$ e $IP = 18.83 > 10$: $GI = (46 - 35)[0.2 + 0.005(38.7 - 40)] + 0.01(46 - 15)(18.83 - 10) = 4.86 \approx \mathbf{5} \implies$ **`A-6 (5)`**.
- **Caso `Cono de Arena` (`IRAM 10526`):** $\rho_{\text{arena}} = 1.42\text{ g/cm}^3$, $M_{\text{cono}} = 1650\text{ g}$, $M_{\text{ini}} = 6500\text{ g}$, $M_{\text{sob}} = 2120\text{ g}$, suelo extraído $= 3600.0\text{ g}$, $w_{\text{sitio}} = 11.5\%$, referencia Proctor $\gamma_{d,\max} = 1.723\text{ g/cm}^3$:
  - $M_{\text{hoyo}} = (6500 - 2120) - 1650 = 2730\text{ g} \implies V_{\text{hoyo}} = \frac{2730}{1.42} =$ **`1922.5 cm³`**.
  - $\gamma_{h} = \frac{3600}{1922.5} =$ **`1.873 g/cm³`** $\implies \gamma_{d,\text{sitio}} = \frac{1.873}{1.115} =$ **`1.679 g/cm³`**.
  - $GC = \frac{1.679}{1.723} \times 100 =$ **`97.5%`** ($\ge 95\% \implies$ **`APROBADO`**).

### 5. Claves operativas y buenas prácticas de mejora

- **Recalibrar periódicamente la constante del cono y la densidad de la arena patrón:** actualizar estos parámetros frente a cambios de humedad ambiente o tamizado garantiza la exactitud del volumen medido en cada hoyo de control.
- **Asegurar un apoyo plano y continuo de la placa metálica base:** nivelar brevemente la superficie antes de excavar evita filtraciones de arena por el borde y mejora la repetibilidad de la densidad seca en sitio.

---

## 1.9 Trazabilidad Geotécnica: Historial Unificado y Emisión de Reportes

Todos los campos de trabajo de **`Estudio de Suelos`** cuentan con **autoguardado continuo** e integración en el menú transversal **`Historial ▾`** del proyecto (conservando los valores al alternar entre módulos). Adicionalmente, cada submódulo geotécnico dispone de una barra de trazabilidad inferior que muestra **Proyecto** y **Responsable técnico** en **solo lectura** (heredados de **`Proyecto y Obra`** con enlace directo para editarlos allí), dejando editables los metadatos de campaña (**ID Muestra / Sondeo**, **Profundidad** y **Observaciones**) y el botón **`Guardar en Historial`** para archivar cada ficha cerrada y validada en el legajo geotécnico.

Desde la vista **`Historial & Reportes`**:
- Podés filtrar todos los ensayos de una obra (`CTE`, `FIS`, `ATT`, `GRA`, `REC`, `SPT`, `PRO`, `DCP`, `SUELO`, `CONO`), editar metadatos de campaña o abrir de nuevo cualquier ensayo para recalcularlo.
- Podés **exportar e importar un archivo de respaldo local** validado (`<= 5 MB`, sin pisar ensayos previos por identificador duplicado) y, si iniciaste sesión después de trabajar en campo sin red, pulsar **`Sincronizar ensayos locales con mi cuenta`**.
- Al seleccionar los ensayos deseados y pulsar el **botón contextual de impresión A4** del encabezado (o la emisión del reporte geotécnico unificado), el generador reconstruye automáticamente los gráficos estáticos en alta resolución sin animaciones y formatea una memoria limpia lista para imprimir o guardar en PDF.

> [!TIP]
> Con el terreno diagnosticado y la alerta de agresividad química evaluada, el paso siguiente es caracterizar los materiales pétreos con los que vas a fabricar la estructura. Continuá en el **[Capítulo 2 — Laboratorio de Áridos](02_aridos.md)**.
