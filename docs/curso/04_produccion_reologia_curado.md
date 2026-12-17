# Capítulo 4 — Producción, Reología, Curado y Control de Calidad en Obra

**Pestaña en la aplicación:** `4. Producción y Curado`  
**Normativa de referencia:** `CIRSOC 200-24 / CIRSOC 201-2025 (Resolución 11/2026)` (Argentina) · `Código Estructural 2021` (`CódE-21 / UNE-EN 206`) · `ASTM C39 / C94 / C138` (`US`) · `IRAM 1534 / 1536 / 1546 / 1551 / 1562 / 1602 / 1604 / 1666` · `ACI 305R / 306R (Fórmula de Menzel)` · `Modelo Reológico Bingham–Roussel + Arrhenius`

> [!NOTE]
> Un diseño perfecto en `3. Laboratorio de Hormigón` puede fracasar por completo en los 90 minutos que separan la planta dosificadora del encofrado o durante los primeros siete días de curado. La pestaña `4. Producción y Curado` cierra el puente entre la receta teórica y la obra real: escala pastones piloto o camiones mixer, audita el rendimiento volumétrico real (`IRAM 1562`), simula y corrige la reología del hormigón fresco sin destruir la relación $a/c$, estima la evaporación de Menzel hora a hora desde `Open-Meteo`, controla la recepción de remitos en pie de obra (`Piso 8`) y evalúa la conformidad estadística de probetas cilíndricas (`Piso 9`), todo ejecutado íntegramente en FastAPI (`backend/produccion/`) con validación `Pydantic` (`extra="forbid"`, `allow_inf_nan=False`).

---

## Mapa Operativo de `4. Producción y Curado`

| Sección | Bloque en la Interfaz | Motor en Servidor | Qué Resuelve | Salida / Trazabilidad |
| :-: | :--- | :--- | :--- | :--- |
| **4.1** | **Receta de Pastón (`Piso 6`) y Gravimetría (`Piso 7`)** | `corregir_reologia` · `recalcular_reologia` | Escalado de `80 L–12 m³`, densidad libre de aire $T$, rendimiento relativo $R_y$ y aire gravimétrico (`IRAM 1562`) | Cargas corregidas de balanza y alerta si $R_y \notin [0{,}98,\, 1{,}02]$ |
| **4.2** | **Simulación Reológica (`Slump Loss` 120 min)** | `POST /api/produccion/reologia/simular` | Temperatura calorimétrica $T_c$, ecuación Bingham–Roussel ($\tau_0 \leftrightarrow s$), Arrhenius $t_e$ y evaporación de Menzel | Curva de asentamiento $s(t)$ y fluencia $\tau_0(t)$ cada `10 min` |
| **4.3** | **Corrección del Pastón Piloto y Reformulación 7/28 d** | `POST /api/produccion/reologia/{corregir,recalcular}` | Ajuste seguro en mezcla **seca** (`+SP` o $+\Delta W+\Delta C$) o **fluida** ($+\Delta C+\Delta\text{Arena} \le 15\%$ mortero) y re-escalado a $1\text{ m}^3$ | Fórmula compensada sin violar $(a/c)_{\max}$ e historial iterativo |
| **4.4** | **Ubicación GPS, Clima 72 h y Plan de Curado** | `POST /api/produccion/clima` | Mapa `#curingMap` (`OSM` + `Esri Satélite`), `Open-Meteo`, tasa de Menzel $E$, frecuencia de riego y días de curado | Cronómetro activo, alertas de lluvia/helada y riego (`3–12 h`) |
| **4.5** | **Recepción de Hormigón Fresco (`Piso 8`)** | `POST /api/produccion/recepcion` | Tolerancias `IRAM 1666` (`±1/±2/±3 cm`) vs. clases `CódE-21`, ventana térmica, límite `90 min` y agua en mixer | Dictamen del remito, alerta por agua y calendario `+7/+14/+28 d` |
| **4.6** | **Control de Probetas y Conformidad (`Piso 9`)** | `POST /api/produccion/probetas` · `cirsoc200_24.js` | Tensión `kN -> MPa` (`100×200` factor `0,95` mín. 3 probetas, `150×300`, `h/d`), recorrido entre compañeras y conformidad `Modo 1` ($\le 35$ / $> 35\text{ MPa}$) / `Modo 2` vs. `Caso 3 / 100 %` | Amasadas válidas/anuladas y veredicto oficial del lote |
| **4.7** | **Persistencia, Respaldo `.json` y Reporte Imprimible** | `produccionHistoryStore.js` · `produccionReport.js` | Guardado híbrido (`lab_records` / `localStorage`), migración desde `geotecnia`, `.json <= 5 MB` e informe integral sin login | Legajo de obra e insumo directo de roturas para `5. Optimización y Carbono` |
| **4.8** | **Control de Planta, Obra y Vida Útil (`CIRSOC 200-24`, solo `AR`)** | `cirsoc200_24_produccion_obra.js` | Tolerancias pesaje Tabla 4.7, lotes, ajuste $s_n$, testigos ($0{,}75/0{,}85\,f'_c$), madurez Nurse-Saul, curado/desencofrado (Tablas 4.9, 7.1, 7.2) y recubrimientos 50–100 años + carbonatación (Tablas 8.3–8.5 y 2.7) | Dictámenes de planta, plazos de obra y $R_{nom}$ gobernante de proyecto |

---

## 4.1 Receta Operativa de Obra, Escalado de Bachadas y Control Gravimétrico (`IRAM 1562 / ASTM C138`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

En `4. Producción y Curado` el primer bloque (**Piso 6 — Receta de Dosificación**) recibe la fórmula viva de `3. Laboratorio de Hormigón` y la convierte en una orden directa para la mezcladora de obra o el camión mixer mediante botones rápidos (`80 L`, `110 L`, `200 L` para laboratorio o `6 m³`, `8 m³`, `12 m³` para planta).

Pero al pesar un balde calibrado lleno de hormigón fresco recién salido de la hormigonera (**Densidad Real medida $\rho_{\text{real}}$**), rara vez coincide al gramo con la densidad teórica calculada en escritorio ($\rho_{\text{teór}}$). Si entraron más microburbujas de aire de las previstas, o si la balanza de arena cargó menos de lo nominal, el camión trae un volumen distinto al facturado:

- Si el **Rendimiento Relativo ($R_y$)** es mayor que `1,00`, estás produciendo más litros por bachada de los diseñados (típicamente por exceso de aire atrapado o agua extra): cae la resistencia.
- Si $R_y < 1{,}00$, estás entregando menos volumen de hormigón que el cobrado, con sobrecosto de cemento por $\text{m}^3$.

La misma pesada en recipiente calibrado permite estimar en obra el **Aire Gravimétrico (`IRAM 1562 / ASTM C138`)** sin esperar un presurómetro de Washington.

### 2. El motor matemático y normativo (Nivel Ingeniería)

En [`backend/produccion/reologia.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/produccion/reologia.py), a partir de la receta por metro cúbico ($C$, $A_{\text{arena}}$, $A_{\text{gravilla}}$, $A_{\text{grava}}$, $A_{\text{grava2}}$, $W$) y del contenido de aire de diseño $A_{\text{dis}}\;(\%)$, el motor define:

1. **Densidad teórica del diseño con aire incluido ($\rho_{\text{teór}}$):**
   $$\rho_{\text{teór}} = C + A_{\text{arena}} + A_{\text{gravilla}} + A_{\text{grava}} + A_{\text{grava2}} + W\;\left[\text{kg/m}^3\right]$$

2. **Densidad teórica libre de aire ($T$, `t_air_free`):** como $\rho_{\text{teór}}$ corresponde a $1\text{ m}^3$ que ya contiene una fracción $f_{\text{aire}} = A_{\text{dis}} / 100$ de vacíos:
   $$T = \frac{\rho_{\text{teór}}}{1 - f_{\text{aire}}}$$

3. **Rendimiento Relativo ($R_y$):** cociente entre volumen real producido y volumen nominal teórico (equivalente a $\rho_{\text{teór}} / \rho_{\text{real}}$ sobre la masa nominal):
   $$R_y = \frac{\rho_{\text{teór}}}{\rho_{\text{real}}} = \frac{V_{\text{real}}}{V_{\text{piloto}}}$$
   Cuando **$R_y < 0{,}98$ o $R_y > 1{,}02$**, el servidor emite una advertencia normativa de rendimiento fuera del `±2 %`.

4. **Aire Gravimétrico (`IRAM 1562 / ASTM C138`, `_compute_air_gravimetric_pct`):**
   $$A_{\text{grav}} = \max\!\left(0,\; \frac{T - \rho_{\text{real}}}{T} \times 100\right)\;[\%]$$
   Si la densidad real medida supera $T$ ($\rho_{\text{real}} > T$), la función no devuelve valores negativos: fija $A_{\text{grav}} = 0{,}0\;\%$ y avisa al operador que revise la tara o las densidades de entrada.

**Cotas duras `HTTP 422` (`ReologiaSimularRequest` / `ReologiaCorregirRequest` en `router.py`):**
- `densityReal` $\in [500{,}0,\, 4.500{,}0]\;\text{kg/m}^3$; `airPct` $\in [0{,}0,\, 25{,}0)\;\%$; `pilotVolumeL` $\in [1{,}0,\, 50.000{,}0]\;\text{L}$.
- `cementBaseM3` $\in [50,\, 1.000]\;\text{kg/m}^3$, `waterTargetM3` $\in [60,\, 380]\;\text{L/m}^3$ y $a/c_{\text{base}} = W / C \in [0{,}15,\, 1{,}50]$.

![Circuito cerrado de control en obra de 4. Producción y Curado](assets/cap04_flujo_control_obra_produccion.svg)

### 3. Paso a paso en la app

1. Abrí **`4. Producción y Curado`**, verificá en el **Piso 6** el nombre del diseño activo y elegí el volumen del pastón con los botones rápidos (`80 L`, `110 L`, `200 L`, `6 m³`, `8 m³`, `12 m³`) o ingresá un volumen personalizado con su unidad explícita (`L` o `m³`).
2. Al preparar el pastón piloto de prueba (`#inputPilotBatchVolumeL`), pesá un recipiente de volumen conocido de hormigón fresco compactado para cargar **`Densidad Real (kg/m³)`** (`#inputDensityReal`).
3. Al ejecutar **`Calcular Ajuste Reológico`**, leé al pie de la tarjeta el **Rendimiento relativo ($R_y$)** y el **Aire gravimétrico (`IRAM 1562`)** calculados en el servidor.

### 4. Caso práctico resuelto (Verificado en el backend)

Retomamos exactamente la receta base `H-30 / Q2` del Capítulo 3 (`CPC40`, `Bolomey A=12`, $a/c = 0{,}45$, aire de diseño $A_{\text{dis}} = 1{,}5\;\%$):
- **Datos de entrada:** $C = 406{,}32\text{ kg/m}^3$, áridos secos $= 1.188{,}60 + 171{,}27 + 400{,}35 = 1.760{,}22\text{ kg/m}^3$, agua $= 182{,}85\text{ L/m}^3$.
- **Densidad teórica:** $\rho_{\text{teór}} = 406{,}32 + 1.760{,}22 + 182{,}85 = \mathbf{2.349{,}39\text{ kg/m}^3}$.
- **Densidad libre de aire:** $T = \frac{2.349{,}39}{1 - 0{,}015} = \mathbf{2.385{,}17\text{ kg/m}^3}$.
- **Medición de obra (`80 L` piloto):** $\rho_{\text{real}} = 2.320{,}0\text{ kg/m}^3$.
- **Salida exacta de `corregir_reologia`:**
  - **$R_y = \frac{2.349{,}39}{2.320{,}0} = \mathbf{1{,}0127}$** (exceso de `+1,27 %`, dentro de la banda `±2 %`, sin alarma).
  - **$A_{\text{grav}} = \frac{2.385{,}17 - 2.320{,}0}{2.385{,}17} \times 100 = \mathbf{2{,}73\;\%}$** (casi `1,23 %` más de aire atrapado que el `1,5 %` teórico).

### 5. Errores frecuentes y buenas prácticas

- **Medir la densidad real con el recipiente mal compactado:** dejar aire atrapado por falta de varillado o vibrado hace caer $\rho_{\text{real}}$ artificialmente y dispara un falso aire gravimétrico alto.
- **Ignorar un $R_y > 1{,}03$ porque "alcanzó para más losa":** rendir un `3 %` o `4 %` de más en un hormigón sin incorporador de aire significa menor contenido real de cemento por $\text{m}^3$ o exceso de agua no declarada en planta.

---

## 4.2 Reología en Estado Fresco: Modelo Bingham–Roussel, Arrhenius y Pérdida de Asentamiento (`Slump Loss`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

El hormigón fresco no es un líquido newtoniano como el agua: se comporta como un **fluido de Bingham** que exige superar una **tensión umbral de fluencia ($\tau_0$, en Pascales)** antes de empezar a deslizar por el molde o la canaleta. Cuanto mayor es $\tau_0$, más rígido queda el hormigón y menos desciende en el **Cono de Abrams** ($s$).

Entre que el camión sale de planta y llega a tu obra bajo sol y temperatura alta, ocurren dos fenómenos simultáneos que hacen caer el asentamiento minuto a minuto:
1. **Estructuración química temprana (hidratación):** se acelera exponencialmente con la temperatura interna de la mezcla ($T_c$).
2. **Pérdida de agua por evaporación superficial:** la pasta pierde fracción líquida libre, disparando drásticamente la rigidez del mortero.

El simulador `simular_reologia` proyecta esa curva completa de **0 a 120 minutos** para anticipar si la mezcla llegará todavía colocable antes del límite normativo de `90 min`.

### 2. El motor matemático y normativo (Nivel Ingeniería)

En [`backend/produccion/reologia.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/produccion/reologia.py) (`simular_reologia`), el cálculo sigue cinco pasos físicos encadenados:

1. **Temperatura inicial de la mezcla ($T_c$, balance calorimétrico ponderado por capacidad calorífica específica `0,22` para sólidos y `1,00` para agua):**
   $$T_c = \frac{0{,}22\bigl(C \cdot T_{\text{cem}} + M_{\text{agg}} \cdot T_a\bigr) + W \cdot T_w}{0{,}22\bigl(C + M_{\text{agg}}\bigr) + W}$$
   *(Admite anulación manual directa `tc` medida con termómetro en el pastón $\in [-40,\, 80]\;^\circ\text{C}$. Emite alerta si $T_c > 32\;^\circ\text{C}$ o $T_c < 10\;^\circ\text{C}$ según `CIRSOC 201`.)*

2. **Relación física de Roussel entre tensión umbral $\tau_0$ ($\text{Pa}$) y asentamiento $s$ ($\text{m}$, con altura del Cono de Abrams $H = 0{,}30\text{ m}$ y $g = 9{,}81\text{ m/s}^2$):**
   $$\tau_0 = \frac{\rho \cdot g \cdot \max(0,\; 0{,}30 - s)}{225}, \qquad s = \text{clip}_{[0,\; 0{,}30]}\!\left(0{,}30 - \frac{225 \cdot \tau_0}{\rho \cdot g}\right)$$

3. **Factor térmico de Arrhenius y edad equivalente ($t_e$, referencia $20\;^\circ\text{C} = 293{,}15\text{ K}$, $E_a/R = 4.000\text{ K}$):**
   $$f_{\text{Arr}}(T_c) = \exp\!\left(\text{clip}_{[-50, 50]}\!\left[-4000\left(\frac{1}{273{,}15 + T_c} - \frac{1}{293{,}15}\right)\right]\right), \qquad t_e(t) = t \cdot f_{\text{Arr}}(T_c)$$

4. **Evolución temporal `t = 0, 10, ..., 120 min` combinando hidratación ($k_{20}$) y pérdida evaporativa de Menzel ($E$):**
   $$W_{\text{evap}}(t) = E \cdot 0{,}5 \cdot \left(\frac{t}{60}\right), \qquad f_w(t) = \max\!\left(0{,}50,\; \frac{W - W_{\text{evap}}(t)}{W}\right)$$
   $$\tau(t) = \frac{\tau_{\text{obj}} + k_{20} \cdot t_e(t)^{1{,}2}}{f_w(t)^3}$$
   El exponente cúbico $f_w^3$ refleja la alta sensibilidad reológica de las suspensiones concentradas cuando disminuye la película de agua libre entre partículas.

**Cotas duras `HTTP 422` (`ReologiaSimularRequest`):** `sTarget` $\in [0,\, 300]\text{ mm}$, `tempAmbient` $\in [-60,\, 70]\;^\circ\text{C}$, `tempWater` $\in [0,\, 90]\;^\circ\text{C}$, `rh` $\in [0,\, 100]\%$, `wind` $\in [0,\, 200]\text{ km/h}$, `k20` $\in [0,\, 100]$.

### 3. Paso a paso en la app

1. En **`4. Producción y Curado` → `Piso 7` (`Ensayos del Pastón`)**, verificá el asentamiento objetivo heredado desde Pestaña 3 (`displaySlumpTargetCm`).
2. Cargá la temperatura de mezcla medida con termómetro (`#inputTempConcrete`) o consultá primero el clima en la sección superior para alimentar `tempAmbient`.
3. Pulsá **`Calcular Ajuste Reológico`** y desplegá la tabla **Proyección de Pérdida de Asentamiento (Slump Loss)** para revisar `Tiempo`, `Edad Eq. 20°C`, `Fluencia (Pa)` y `Asentamiento (mm)` hasta `120 min`.

### 4. Caso práctico resuelto (Verificado en el backend)

Evaluando `simular_reologia` sobre nuestra mezcla `H-30 / Q2` ($\rho_{\text{teór}} = 2.349{,}39\text{ kg/m}^3$, $W = 182{,}85\text{ L/m}^3$, $s_{\text{obj}} = 100\text{ mm}$) en un **día caluroso y ventoso** ($T_a = 32{,}0\;^\circ\text{C}$, $T_w = 20{,}0\;^\circ\text{C}$, $T_{\text{cem}} = 28{,}0\;^\circ\text{C}$, $HR = 30\;\%$, $V = 28{,}0\text{ km/h}$, $k_{20} = 0{,}015$):

- **Temperatura inicial de mezcla:** $T_c = \mathbf{28{,}13\;^\circ\text{C}}$ (cerca de `1,45×` más rápida la hidratación que a `20 °C`).
- **Tasa de evaporación:** $E = \mathbf{1{,}4640\text{ kg/m}^2/\text{h}}$ (dispara alerta crítica `> 1,0`).
- **Evolución verificada:**

| Tiempo real $t$ (min) | Edad Equivalente $t_e$ (min) | Tensión Umbral $\tau_0$ (Pa) | Asentamiento Proyectado $s(t)$ (mm) | Observación Operativa |
| :---: | :---: | :---: | :---: | :--- |
| **`0`** | `0,00` | `20,49` | **`100,00`** (`10,0 cm`) | Salida de planta en objetivo |
| **`30`** | `43,36` | `22,00` | **`85,22`** (`8,5 cm`) | Pérdida de `1,5 cm` en tránsito corto |
| **`60`** | `86,71` | `23,95` | **`66,20`** (`6,6 cm`) | Requiere vibrado más cuidadoso |
| **`90`** *(Tope normativo)* | `130,07` | `26,12` | **`45,01`** (`4,5 cm`) | Ya cayó `5,5 cm`: fuera de tolerancia `IRAM 1666` |
| **`120`** | `173,42` | `28,46` | **`22,16`** (`2,2 cm`) | Mezcla prácticamente seca / inbombeable |

### 5. Errores frecuentes y buenas prácticas

- **Enfriar solo el hormigón en invierno pero usar agua a `28 °C` sin enfriar en verano:** aunque el agua pesa ~180 kg frente a ~1.760 kg de áridos, su calor específico (`1,00` vs. `0,22`) le da casi el **`30 %`** del peso térmico de la ecuación de $T_c$; sombrear acopios y enfriar el agua de amasado es la palanca más eficaz en verano.
- **Esperar 90 minutos bajo sol con un hormigón de `10 cm` sin retardador ni plastificante:** como prueba la tabla anterior, la pérdida térmica no es lineal; en clima cálido conviene ajustar el asentamiento inicial de planta o usar retardador de fraguado.

---

## 4.3 Corrección Segura del Pastón Piloto (`Seco` vs. `Fluido`), Re-escalado a $1\text{ m}^3$ y Reformulación Iterativa

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando hacés el pastón piloto de `80 L` en obra o laboratorio y medís el Cono de Abrams a los $t_1$ minutos, si el asentamiento quedó por debajo o por encima del objetivo ($|s_{\text{fresco}} - s_{\text{obj}}| > 10\text{ mm}$), tenés que corregir la receta **sin cometer el pecado capital de echar agua sola**.

La pestaña `4. Producción y Curado` distingue automáticamente dos situaciones opuestas y te permite luego pulsar **`Validar y Re-escalar`** para recalcular las cantidades exactas por metro cúbico y enviar la nueva fórmula a `3. Laboratorio de Hormigón`:
- **Pastón Seco ($s_{\text{fresco}} < s_{\text{obj}}$):** ofrece dos caminos seguros: **Opción 1 (Recomendada)** adicionando únicamente aditivo superplastificante (`g`) sin tocar $a/c$, u **Opción 2** agregando agua + cemento compensatorio en proporción exacta $1 / (a/c)_{\max}$ para mantener intacta la resistencia.
- **Pastón Fluido ($s_{\text{fresco}} \ge s_{\text{obj}}$):** calcula un aporte acotado y proporcional de sólidos (**cemento + arena**) para rigidizar la pasta manteniendo $(a/c)_{\max}$, protegido contra alteraciones granulométricas bruscas.

Además, la segunda sub-pestaña (**`Reformulación de Resistencia`**) permite alimentar los resultados reales de rotura a `7` o `28 días` para recalibrar iterativamente agua y cemento según el desvío frente a $f'_{cm}$.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### A. Retroproyección al tiempo cero (`t = 0`) y criterio de validación (`corregir_reologia`)

A partir del asentamiento $s_1$ medido a los $t_1$ minutos y temperatura $T_c$:

$$\tau_1 = \frac{\rho_{\text{real}}\, g \cdot \max(0,\; 0{,}30 - s_1)}{225}, \qquad \tau_{\text{fresco}} = \max\!\left(0,\; \tau_1 - k_{20}\, t_{e1}^{1{,}2}\right)$$

$$s_{\text{fresco}} = \text{clip}_{[0,\, 0{,}30]}\!\left(0{,}30 - \frac{225\,\tau_{\text{fresco}}}{\rho_{\text{real}}\,g}\right), \qquad \text{validado} \iff |s_{\text{fresco}} - s_{\text{obj}}| \le 0{,}010\text{ m}\;(10\text{ mm})$$

#### B. Rama Seca (`type = "dry"`, $s_{\text{fresco}} < s_{\text{obj}}$)

1. **Opción 1 — Aditivo Superplastificante (no altera $a/c$):**
   $$\Delta \text{SP}\;[\text{g}] = \max\!\left(0,\; \frac{\tau_{\text{fresco}} - \tau_{\text{obj}}}{k_{\text{sp}}} \cdot \bigl(C_{1\text{m}^3} \cdot V_{\text{pastón}}\bigr)\right)$$
2. **Opción 2 — Agua + Cemento compensatorio (protege $a/c_{\max}$):**
   $$\Delta W_{\text{piloto}} = \min\!\left(0{,}20\, W_{1\text{m}^3}\, V_{\text{pastón}},\; \left|V_{\text{pastón}}\, W_{1\text{m}^3}\left[\left(\max\!\left(0{,}05,\frac{s_1}{s_{\text{obj}}}\right)\right)^{0{,}10} - 1\right]\right|\right), \qquad \Delta C_{\text{piloto}} = \frac{\Delta W_{\text{piloto}}}{(a/c)_{\max}}$$

#### C. Rama Fluida (`type = "wet"`, $s_{\text{fresco}} \ge s_{\text{obj}}$)

Cada centímetro de exceso de asentamiento ($\Delta s_{\text{exc}}$) equivale a `2,0 L/m³` de agua excedente en la mezcla. Para absorberla sin superar $(a/c)_{\max}$:

$$W_{\text{exc}} = 2{,}0 \cdot \Delta s_{\text{exc}}\,[\text{cm}] \cdot V_{\text{pastón}}, \qquad \Delta C_{\text{raw}} = \frac{W_{\text{exc}}}{(a/c)_{\max}}, \qquad r_{S/C} = \text{clip}_{[1{,}4]}\!\left(\frac{A_{\text{arena},1\text{m}^3}}{C_{1\text{m}^3}}\right), \qquad \Delta A_{\text{raw}} = \Delta C_{\text{raw}} \cdot r_{S/C}$$

**Guarda física de mortero:** si $\Delta C_{\text{raw}} + \Delta A_{\text{raw}} > 0{,}15 \cdot (C_{1\text{m}^3} + A_{\text{arena},1\text{m}^3})\, V_{\text{pastón}}$, el algoritmo recorta proporcionalmente ambas adiciones al **`15 %` del mortero del pastón** para no desbalancear el esqueleto granular ni emitir valores desproporcionados.

#### D. Re-escalado exacto a $1\text{ m}^3$ (`recalcular_reologia`, `/api/produccion/reologia/recalcular`)

Sumando las adiciones físicas ($\Delta W, \Delta C, \Delta\text{Arena}$) al pastón piloto de masa total $M_{\text{total}}$, divide por la densidad real para hallar el nuevo volumen efectivo producido $V_{\text{real}} = M_{\text{total}} / \rho_{\text{real}}$ y re-escala todos los componentes por `scale_factor = 1.0 / V_real`.

**Cotas duras `HTTP 422` (`ReologiaRecalcularRequest`):** rechaza inmediatamente adiciones físicamente absurdas: $\Delta W > 0{,}50\,V_{\text{pastón}}$ (`> 50 %` del volumen del pastón), $\Delta C > 1{,}50\,V_{\text{pastón}}$, $\Delta\text{Arena} > 2{,}50\,V_{\text{pastón}}$, o si $(a/c)_{\text{final}} \notin [0{,}15,\, 1{,}50]$.

#### E. Reformulación iterativa por resistencia (`reformulateMixForIdealPaston`)

Cuando se carga la resistencia a `7 d` sin tener la de `28 d`, estima $f'_{c,28} = f'_{c,7} / 0{,}70$; corrige el agua con $\Delta W = \text{clip}_{[-25, 25]}(2{,}0 \cdot (s_{\text{obj}} - s_{\text{med}}))$ y la relación $a/c$ con $\Delta(a/c) = \text{clip}_{[-0{,}10, 0{,}10]}(-0{,}05 \cdot (f'_{cm,\text{obj}} - f'_{28}) / 10)$, acotado siempre por $(a/c)_{\max}$ y cemento mínimo de la norma activa.

![Pérdida de asentamiento en 120 minutos e impacto en a/c según método de corrección](assets/cap04_reologia_paston_piloto.png)

### 3. Paso a paso en la app

1. Ingresá el `Asentamiento Medido (cm)`, `Tiempo t1 (min)` y `Pastón Piloto (L)` en el **Piso 7** y pulsá **`Calcular Ajuste Reológico`**.
2. Si aparece `⚠️ SE REQUIERE CORRECCIÓN`, revisá la opción recomendada (en mezcla seca: `SP` o `Agua + Cemento`) y hacé clic en **`Validar y Re-escalar`** para que el servidor recalcule la fórmula a $1\text{ m}^3$, la aplique en la receta activa y guarde el registro `REO-0001`.
3. Cuando recibas las roturas de probetas a 7 o 28 días, pasá a la sub-pestaña **`📈 Reformulación de Resistencia`**, ingresá `Resistencia 7d` / `28d` y ejecutá **`🧪 Reformular por Resistencia`**.

### 4. Casos prácticos resueltos (Verificados en el backend)

Partiendo de la mezcla `H-30 / Q2` (`C = 406,32`, `W = 182,85`, $(a/c)_{\max} = 0{,}45$) en un pastón piloto de **`80 L`**:

#### Caso 4.3A — Pastón piloto seco ($s_1 = 65\text{ mm}$ a `15 min`, $T_c = 26\;^\circ\text{C}$, $\rho_{\text{real}} = 2.320\text{ kg/m}^3$, $k_{20} = 0{,}015$)
- `corregir_reologia`: $\tau_1 = 23{,}77\text{ Pa} \to \tau_{\text{fresco}} = 23{,}23\text{ Pa}$ ($s_{\text{fresco}} = \mathbf{70{,}31\text{ mm}}$, desvío $> 10\text{ mm}$, `validated = false`).
  - **Opción 1 (`SP`):** añadir **`0,18 g`** de superplastificante ($a/c = 0{,}4500$ intacta).
  - **Opción 2 (`Agua + Cemento`):** añadir **`0,617 L` de agua** y **`1,371 kg` de cemento compensatorio**. *(Nota: agregar esos `0,617 L` de agua sola sin cemento subiría $a/c$ de `0,4500` a **`0,4690`**, violando `Q2`.)*
- Re-escalado exacto con `recalcular_reologia` aplicando la Opción 2:
  - Volumen real producido: **`81,87 L`** ($R_y = \mathbf{1{,}0234}$).
  - Nueva fórmula normalizada a $1\text{ m}^3$: **`413,784 kg/m³`** cemento · **`186,209 L/m³`** agua · **`1.161,446 kg/m³`** arena · **`167,357 kg/m³`** gravilla · **`391,204 kg/m³`** grava · **`wcFinal = 0,4500`** exacto.

#### Caso 4.3B — Pastón piloto demasiado fluido ($s_1 = 145\text{ mm}$ a `10 min`, $T_c = 22\;^\circ\text{C}$, $\rho_{\text{real}} = 2.340\text{ kg/m}^3$)
- `corregir_reologia`: $\tau_1 = 15{,}81\text{ Pa} \to \tau_{\text{fresco}} = 15{,}64\text{ Pa}$ ($s_{\text{fresco}} = \mathbf{146{,}74\text{ mm}}$).
- Sugerencia acotada (`type = "wet"`): incorporar **`6,523 kg` de sólidos** compuestos por **`1,662 kg` de cemento** + **`4,861 kg` de arena** seca para bajar los `~4,7 cm` de exceso de cono manteniendo $a/c = 0{,}45$.

### 5. Errores frecuentes y buenas prácticas

- **Rebajar un hormigón seco en el camión agregando agua sola sin aditivo ni cemento:** es la causa número uno de rechazos a 28 días. Si ya no estás en planta para compensar cemento, la única corrección admisible es redosificar superplastificante en obra respetando la ficha técnica.
- **Repetir la adición de sólidos más allá de la capacidad de mezcla de la hormigonera:** cuando un pastón llega con un exceso de asentamiento $> 5\text{ cm}$ (el backend emite advertencia explícita), suele ser más seguro rechazar el mixer o rediseñar la tanda siguiente antes que sobrellenar el trompo.

---

## 4.4 Clima en Obra, Evaporación de Menzel y Planificación Normativa de Curado

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando termina el llenado y el fratachado de una losa o pavimento, el hormigón queda expuesto al sol, al viento y a la sequedad del aire. Si la superficie pierde agua por evaporación más rápido de lo que sube el agua de exudación desde el interior, la capa superficial se contrae estando todavía plástica y se abre en **fisuras por retracción plástica** en cuestión de horas.

El bloque superior del **Piso 7** integra un mapa interactivo (`#curingMap` con capas `OpenStreetMap` y `Esri Satélite`) conectado al backend (`/api/produccion/clima`), el cual consulta el pronóstico horario de **`Open-Meteo` a 72 horas** (o acepta lecturas directas de obra), calcula la **tasa de evaporación de Menzel**, fija la **frecuencia de riego o barrera de vapor**, determina los **días mínimos de curado** según norma y tipo de cemento, y enciende un **cronómetro de producción** con recordatorios. Consultar la ubicación en el mapa está estrictamente desacoplado de la Pestaña 3: nunca modifica por detrás tu método de diseño.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### 1. Ecuación de Menzel (`menzel_evaporation_rate` en `validators.py`)

$$E = 5 \cdot \left[\max(0,\; T_c + 18)^{2{,}5} - \left(\frac{HR}{100}\right)\max(0,\; T_a + 18)^{2{,}5}\right] \cdot (V + 4) \cdot 10^{-6}\;\left[\text{kg/m}^2/\text{h}\right]$$

donde $T_c$ es la temperatura del hormigón ($^\circ\text{C}$), $T_a$ la temperatura ambiente ($^\circ\text{C}$), $HR \in [0, 100]\;\%$ la humedad relativa y $V \ge 0\;\text{km/h}$ la velocidad del viento. La función acota $\max(0, T + 18)$ para evitar potencias fraccionarias complejas bajo $-18\;^\circ\text{C}$ y garantiza $E \ge 0$.

#### 2. Escala de riesgo evaporativo y frecuencia de riego (`governing_evap = max(evap_now, max_evap_72h)`)

| Tasa de Evaporación $E_{\text{gob}}$ ($\text{kg/m}^2/\text{h}$) | Nivel de Riesgo | Frecuencia Sugerida | Acción Obligatoria en Obra |
| :---: | :--- | :---: | :--- |
| **`<= 0,20`** | Bajo | Cada **`12 h`** (`2` veces/día) | Riego húmedo estándar o lámina plástica |
| **`0,20 – 0,50`** | Moderado | Cada **`8 h`** (`3` veces/día) | Mantener superficie húmeda sin ciclos seco/mojado |
| **`0,50 – 1,00`** | **Precaución / Moderado-alto** | Cada **`6 h`** (`4` veces/día) | Proteger del viento y aplicar neblina húmeda continua |
| **`> 1,00`** | **Crítico (Fisuración plástica)** | Cada **`3 h`** | **Barrera de viento + membrana de curado o manta saturada inmediata** |

#### 3. Duración mínima de curado (`_compute_curing_days` en `clima.py`)

- **Cementos de hidratación lenta / adicionados (`SLOW_CEMENTS`):** `CPP`, `CPF`, `CPE`, `LC3`, puzolánicos y `CEM II-P / III / IV` parten de **`10 días`** base (frente a **`7 días`** para `CPC` / `CPN` en clima templado).
- **Exposición exigente en `CODE_21_UNE` (`XS`, `XD`, `XF`, `XA`):** eleva la base a **`10 días`**.
- **Ajustes térmicos e higrométricos acumulados sobre las 72 h pronosticadas:**
  - $T_{\text{prom}} < 10\;^\circ\text{C}$ (clima frío): $\max(\text{base} + 4,\; 14\text{ días})$.
  - $10 \le T_{\text{prom}} < 15\;^\circ\text{C}$, o $T_{\text{prom}} > 25\;^\circ\text{C}$, o $E_{\max} > 0{,}8\text{ kg/m}^2/\text{h}$: $\max(\text{base},\; 10\text{ días})$.
  - $HR_{\text{prom}} < 40\;\%$: suma **`+2 días`** adicionales.
- **Alertas automáticas:** congelamiento ($T < 0\;^\circ\text{C}$), helada temprana ($T < 3\;^\circ\text{C}$, mantas térmicas) y lluvia ($P > 0{,}2\text{ mm}$ y probabilidad $> 30\;\%$).

![Curvas de evaporación de Menzel y días mínimos de curado por cemento y clima](assets/cap04_evaporacion_menzel_curado.png)

![Viñeta: Fisuración por retracción plástica bajo sol y viento sin manta de curado](assets/vineta_04_evaporacion_menzel.png)

### 3. Paso a paso en la app

1. Arrastrá el marcador del mapa **`#curingMap`** sobre la ubicación exacta de tu obra (o ingresá `Lat, Lon`, `Fecha` y `Hora` de colado) y pulsá **`🔍 Consultar Coordenadas`**.
2. Leé en **Planificación de Curado** los **`Días sugeridos`**, la **`Frecuencia de riego`**, la **`Tasa de evaporación`** y cualquier alerta horaria de helada o lluvia para las próximas `72 h`.
3. Al iniciar el llenado, hacé clic en **`🚀 Iniciar Producción`** para activar la cuenta regresiva del curado y opcionalmente en **`🔔 Alertas Riego`**.

### 4. Casos prácticos resueltos (Verificados en el backend)

1. **Caso 4.4A — Losa en tarde de verano ventosa (`CIRSOC_201`, `Q2`, $T_a = 32\;^\circ\text{C}, T_c = 33\;^\circ\text{C}, HR = 28\;\%, V = 30\text{ km/h}$):**
   - `evapRate` = **`2,3163 kg/m²/h`** (`> 1,0`, alerta crítica de fisuración plástica).
   - Tanto con **`CPC40`** como con **`LC3`**: la combinación de calor/evaporación elevada (`>= 10 d`) y baja humedad (`HR < 40 %`, `+2 d`) extiende el plan a **`12 días`** con **`Riego crítico continuo (cada 3 horas) o barrera de vapor / membrana de curado`**. *(En clima templado $20\;^\circ\text{C}$, $HR=60\%$, $V=8\text{ km/h}$, `CPC40` pide `7 días` y `LC3` pide `10 días`.)*
2. **Caso 4.4B — Losa invernal en clima patagónico (`CODE_21_UNE`, cemento `LC3`, exposición `XF2`, $T_a = 2{,}0\;^\circ\text{C}, T_c = 11{,}0\;^\circ\text{C}, HR = 65\;\%, V = 12\text{ km/h}$):**
   - `evapRate` = **`0,2693 kg/m²/h`** (evaporación moderada, riego cada **`8 h`**).
   - Al sumar clima frío ($T_a < 10\;^\circ\text{C}$) con cemento `LC3` y exposición `XF2`, el curado mínimo sube a **`14 días`** y se dispara alerta de **helada temprana (`< 3 °C`: prever mantas térmicas)**.

### 5. Errores frecuentes y buenas prácticas

- **Creer que en días nublados o de media estación no hay retracción plástica:** una brisa de `30 km/h` combinada con hormigón tibio recién salido de planta (`33 °C`) y aire seco (`HR = 28 %`) duplica el umbral crítico aunque el cielo no queme.
- **Usar el mismo plazo de curado (`7 días`) para un cemento `LC3` o `CPP` que para un `CPC40`:** las reacciones puzolánicas y de arcilla calcinada consumen el hidróxido de calcio más lentamente; cortar el curado antes de `10–14 días` deja la capa superficial porosa frente a carbonatación y sulfatos.

---

## 4.5 Recepción de Hormigón Fresco en Obra (`Piso 8`: `IRAM 1666` vs. `CódE-21`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando llega el motohormigonero a la puerta de la obra, el jefe de obra debe tomar una decisión en minutos antes de autorizar la descarga en bomba o balde: aceptar o rechazar el remito. El **Piso 8 (`Control de Recepción de Hormigón Fresco en Obra`)**, ahora desacoplado en [`produccionRecepcionPanel.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/produccion/produccionRecepcionPanel.js) sobre `/api/produccion/recepcion`, evalúa objetivamente los cuatro parámetros de aceptación del hormigón fresco:

1. **Asentamiento (Cono de Abrams)** respecto al valor especificado y la norma activa.
2. **Temperatura del hormigón y ambiente.**
3. **Tiempo transcurrido desde la carga en planta hasta el fin de descarga (`<= 90 min`).**
4. **Adiciones no autorizadas en obra (`Agua Agregada > 0 L`),** dejando asentado además el calendario automático de rotura de probetas (`+7`, `+14` y `+28 días`).

### 2. El motor matemático y normativo (Nivel Ingeniería)

En [`backend/produccion/recepcion.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/produccion/recepcion.py) (`evaluar_recepcion_hormigon`), los criterios se bifurcan según el perfil normativo activo:

| Criterio de Recepción | Perfil `CIRSOC_201` (`IRAM 1666`) | Perfil `CODE_21_UNE` (`UNE-EN 206`) |
| :--- | :--- | :--- |
| **Asentamiento admisible** | Por tolerancia simétrica respecto a $s_{\text{nom}}$ (`get_iram1666_tolerance_cm`):<br>• $s_{\text{nom}} \le 5\text{ cm} \implies \mathbf{\pm 1{,}0\text{ cm}}$<br>• $5 < s_{\text{nom}} \le 10\text{ cm} \implies \mathbf{\pm 2{,}0\text{ cm}}$<br>• $s_{\text{nom}} > 10\text{ cm} \implies \mathbf{\pm 3{,}0\text{ cm}}$ | Por banda cerrada en milímetros según consistencia:<br>• **Seca:** `0–20 mm`<br>• **Plástica:** `20–60 mm`<br>• **Blanda:** `50–100 mm`<br>• **Fluida:** `90–160 mm`<br>• **Líquida:** `150–220 mm` |
| **Temperatura del hormigón ($T_h$)** | **`10,0 °C` a `32,0 °C`** (`T_amb < 5 °C` dispara alerta térmica) | **`5,0 °C` a `35,0 °C`** (`T_amb < 5 °C` dispara alerta térmica) |
| **Tiempo de descarga** | **`<= 90,0 min`** | **`<= 90,0 min`** |
| **Agua agregada en obra (`> 0 L`)** | Emite alerta de alteración de $a/c$; dicta **`CONFORME CON OBSERVACIONES`** si todo lo demás cumple | Ídem: alerta y **`CONFORME CON OBSERVACIONES`** |
| **Regla de Dictamen** | **`NO CONFORME`** si falla asentamiento, temperatura o tiempo; **`CONFORME CON OBSERVACIONES`** si hay agua agregada; **`CONFORME`** si todo cumple | Ídem |

**Cotas duras `HTTP 422` (`RecepcionRequest`):** `asentamiento_medido_cm` y `asentamiento_nominal_cm` $\in [0,\, 30]\text{ cm}$, `temp_ambiente_c` $\in [-40,\, 65]\;^\circ\text{C}$, `temp_hormigon_c` $\in [-20,\, 70]\;^\circ\text{C}$, `tiempo_descarga_min` $\in [0,\, 600]\text{ min}$, `agua_agregada_litros` $\in [0,\, 2.000]\text{ L}$, `probetas_moldeadas` entero $\in [0,\, 50]$.

![Viñeta: Detener el agregado de agua a ojo en el mixer y controlar con Cono de Abrams](assets/vineta_04_agua_mixer.png)

### 3. Paso a paso en la app

1. Al abrir el **Piso 8**, hacé clic en **`⚡ Sincronizar con Diseño Activo`** para precargar clase resistente, asentamiento nominal y fecha prevista de colado.
2. Completá el **N° de Remito**, el **Asentamiento Medido**, las **Temperaturas**, el **Tiempo de descarga**, el **Agua agregada (si hubo)** y la cantidad de **Probetas moldeadas**.
3. Pulsá **`📋 Evaluar Conformidad de Recepción`** para obtener el dictamen y las fechas exactas a `7`, `14` y `28 días`.
4. Si el asentamiento llegó desviado y necesitás calcular una corrección segura en el **Piso 7**, hacé clic en **`➡️ Enviar a Ajuste Reológico`**; para guardar trazabilidad del remito, pulsá **`💾 Registrar Remito en Historial`**.

### 4. Casos prácticos resueltos (Verificados en el backend)

Para una fecha de moldeo **`2026-12-16`**, todos los remitos programan automáticamente: **`7 días: 23/12/2026`**, **`14 días: 30/12/2026`** y **`28 días: 13/01/2027`**. Evaluando cuatro remitos reales sobre `evaluar_recepcion_hormigon`:

| Remito | Perfil / Clase | Asent. Medido vs. Esp. | $T_h$ (°C) | Tiempo (min) | Agua Obra (L) | **Dictamen Exacto** |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`REM-00412`** | `CIRSOC_201` / `H-30` | `11,5` vs. `10,0 ± 2,0 cm` | `28,5` | `55` | `0,0` | **`CONFORME`** (`0` alertas) |
| **`REM-00413`** | `CIRSOC_201` / `H-30` | `11,8` vs. `10,0 ± 2,0 cm` | `30,5` | `72` | **`25,0`** | **`CONFORME CON OBSERVACIONES`** *(alerta por alterar $a/c$)* |
| **`REM-00414`** | `CIRSOC_201` / `H-30` | **`14,0`** vs. `10,0 ± 2,0 cm` | **`34,0`** | **`105`** | **`40,0`** | **`NO CONFORME`** *(4 alertas simultáneas)* |
| **`ALB-8820`** | `CODE_21_UNE` / `HA-30` | `135 mm` (`Fluida: 90–160 mm`) | `26,0` | `50` | `0,0` | **`CONFORME`** (`0` alertas) |

### 5. Errores frecuentes y buenas prácticas

- **Permitir "un golpe de manguera" al chofer para facilitar la descarga en canaleta:** aunque el cono mida `11,8 cm` dentro de la tolerancia (`REM-00413`), esos `25 L` agregados en un mixer de `8 m³` suben $+3{,}1\text{ L/m}^3$ de agua efectiva sin cemento; por eso el sistema lo registra como `CONFORME CON OBSERVACIONES` para auditar luego si afectó la resistencia a 28 días.
- **Medir el Cono de Abrams sobre suelo absorbente o sin humedecer el molde:** el molde y la chapa base deben estar limpios y húmedos (sin agua empozada) y compactados en 3 capas iguales de 25 golpes; de lo contrario, el ensayo subestima el asentamiento real y induce correcciones falsas.

---

## 4.6 Control de Probetas Cilíndricas, Esbeltez, Recorrido y Conformidad de Lote (`Piso 9`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Los ensayos de compresión sobre probetas moldeadas durante el colado son la prueba legal de aceptación de la estructura. Pero recibir los certificados de rotura de la prensa hidráulica en kiloNewtons (`kN`) no alcanza: primero tenés que convertir la carga a MPa según la sección real del molde (`100×200 mm`, `150×300 mm` o un testigo calado con distinta relación altura/diámetro $h/d$), luego **descartar cualquier amasada cuyas probetas compañeras difieran demasiado entre sí** (señal de falla de moldeo, refrentado o prensa, no del hormigón), y finalmente aplicar el criterio estadístico del reglamento para decidir si el lote es **`CONFORME`** o **`NO CONFORME`**.

El **Piso 9 (`Control de Probetas y Conformidad de Lote`)** ([`produccionProbetasPanel.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/produccion/produccionProbetasPanel.js)) automatiza toda esa auditoría en [`backend/produccion/probetas.py`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/backend/produccion/probetas.py).

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### 1. Conversión de carga a tensión y factor de esbeltez ($h/d$)

Dada una probeta cilíndrica de diámetro $d$ ($\text{mm}$), altura $h$ ($\text{mm}$) y carga última $P$ ($\text{kN}$):

$$A_{\text{cil}} = \frac{\pi\, d^2}{4}\;[\text{mm}^2], \qquad \sigma_{\text{bruta}} = \frac{P \cdot 1000}{A_{\text{cil}}}\;[\text{MPa}], \qquad \sigma_{\text{corr}} = \sigma_{\text{bruta}} \cdot f_{\text{esb}}(h/d)$$

La función `slenderness_factor` implementa la interpolación reglamentaria por esbeltez (`IRAM 1551 / ASTM C39 / UNE`):
- Para probetas estándar con $1{,}80 \le h/d \le 2{,}20$ (`100×200` y `150×300`): **$f_{\text{esb}} = 1{,}00$**.
- Para testigos cortos con $1{,}00 \le h/d < 1{,}80$: interpola linealmente sobre la tabla $(1{,}00 \to 0{,}87),\; (1{,}25 \to 0{,}93),\; (1{,}50 \to 0{,}96),\; (1{,}75 \to 0{,}98),\; (2{,}00 \to 1{,}00)$.
- Si $h/d < 1{,}00$: rechaza con error explícito (`HTTP 422`). Si $h/d > 2{,}20$: adopta `1,00` con advertencia.

#### 2. Control de recorrido entre probetas compañeras de una misma amasada

Con $n_{\text{comp}} \ge 2$ probetas ensayadas en la amasada:

$$\text{Recorrido}\;(\%) = \frac{\sigma_{\max} - \sigma_{\min}}{\bar{\sigma}_{\text{amasada}}} \times 100$$

| Reglamento | Límite con `2` probetas | Límite con `>= 3` probetas | Efecto si supera el umbral |
| :--- | :---: | :---: | :--- |
| **`CIRSOC_201` (`IRAM 1546`)** | **`<= 15,0 %`** | **`<= 17,0 %`** | Amasada marcada `ANULADA_POR_RECORRIDO` (excluida del lote) |
| **`CODE_21_UNE` (`UNE-EN 12390-3`)** | **`<= 13,0 %`** | **`<= 20,0 %`** | Amasada marcada `ANULADA_POR_RECORRIDO` (excluida del lote) |

#### 3. Criterios de conformidad del lote (sobre las $n_{\text{válidas}}$ amasadas no anuladas)

- **Perfil `CIRSOC 200-24 / 201-25` (`AR`):**
  - **Probetas cilíndricas `10 × 20 cm` (`arts. 6.1.6.1 y 6.1.6.3`):** el módulo `cirsoc200_24.js` (`corregirProbeta10x20Cirsoc`) aplica el factor por **efecto tamaño `0,95`** ($f'_{c,15\times 30} = 0{,}95 \cdot f'_{c,10\times 20}$) y exige un **mínimo de `3` probetas compañeras** por amasada/ensayo (emitiendo alerta normativa si se ensayan menos de 3).
  - **`MODO_1` (`art. 6.2.3.7.c`, control con producción continua):** cada **media móvil de 3 amasadas consecutivas** $\ge f'_c$; y cada **amasada individual** $\ge f'_c - 3{,}5\text{ MPa}$ cuando **$f'_c \le 35\text{ MPa}$**, o bien **$f'_{ci} \ge 0{,}90\,f'_c$** cuando **$f'_c > 35\text{ MPa}$**. *(Por ejemplo, para un `H-50` el mínimo individual pasa a `0,90 × 50 = 45,0 MPa` en lugar de `46,5 MPa`.)*
  - **`MODO_2` (`art. 6.2.4`, control sin historial estadístico continuo):** cada **media móvil de 3** $\ge f'_c + 5{,}0\text{ MPa}$ y cada **amasada individual** $\ge f'_c$.
- **Perfil `CODE_21_UNE` (`ES`):**
  - **`ESTADISTICO_CASO_3`:** exige $n_{\text{válidas}} \ge 2$ y $f_{\text{est}} = K_N \cdot x_1 \ge f_{ck}$, donde $x_1 = \min(\bar{\sigma}_{\text{amasadas}})$ y la tabla `CODE_21_KN_TABLE` asigna: $N=2 \to 0{,}85$, $3 \to 0{,}88$, $4 \to 0{,}91$, $5 \to 0{,}93$, $6 \to 0{,}94$, $7 \to 0{,}95$, $8 \to 0{,}96$ (`> 8` $\to 0{,}97$, ajustable con `k_n_override` $\in [0{,}50,\, 1{,}20]$).
  - **`CONTROL_100`:** para $n_{\text{válidas}} \le 20$ exige $f_{\text{est}} = x_1 \ge f_{ck}$; para $n_{\text{válidas}} > 20$ toma el estadístico de orden $k = \lfloor 0{,}05\, n \rfloor$.

**Cotas duras `HTTP 422` (`ProbetasLoteRequest`):** `fc_especificada_mpa` $\in [5,\, 120]\text{ MPa}$, `amasadas` `1..100` (`probetas` `1..12`), `carga_kn` $\in (0,\, 10.000]\text{ kN}$, `tension_mpa` $\in (0,\, 250]\text{ MPa}$, y rechazo si `modo_control` no pertenece a la norma elegida.

![Control de probetas cilíndricas, recorrido entre compañeras y conformidad de lote](assets/cap04_control_probetas_conformidad.png)

### 3. Paso a paso en la app

1. Bajá hasta el **Piso 9 (`Control de Probetas y Conformidad de Lote`)**, elegí la **Norma**, el **Modo de Control** y verificá la **Resistencia especificada $f'_c / f_{ck}$ (MPa)**.
2. Cargá las amasadas (`AM-01`, `AM-02`, etc.) seleccionando para cada probeta su molde (`150x300`, `100x200` o `personalizado` con $d$ y $h$) e ingresando la carga de rotura en **`kN`** (admite coma decimal).
3. Pulsá **`Evaluar Conformidad del Lote`** para ver qué amasadas quedan `VÁLIDAS`, cuáles se anulan por dispersión excesiva y el dictamen final del lote; luego podés guardar el registro **`PR-0001`** en el historial.

### 4. Caso práctico resuelto (Verificado en el backend)

Evaluamos un lote real **`H-30` ($f'_c = 30{,}0\text{ MPa}$)** con 5 amasadas de control a 28 días:

| Amasada | Probetas (Molde y Cargas) | Tensiones Corregidas (MPa) | Media (MPa) | Recorrido (%) | Límite `CIRSOC` | Estado |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`AM-01`** | 2× `150×300`: `565,0` y `585,0 kN` | `31,97` y `33,10` | **`32,54`** | `3,48 %` | `<= 15,0 %` | **VÁLIDA** |
| **`AM-02`** | 2× `100×200`: `246,0` y `258,0 kN` | `31,32` y `32,85` | **`32,09`** | `4,76 %` | `<= 15,0 %` | **VÁLIDA** |
| **`AM-03`** | 2× `150×300`: `460,0` y `570,0 kN` | `26,03` y `32,26` | `29,14` | **`21,36 %`** | `<= 15,0 %` | **ANULADA** |
| **`AM-04`** | 2× `150×300`: `520,0` y `542,0 kN` | `29,43` y `30,67` | **`30,05`** | `4,14 %` | `<= 15,0 %` | **VÁLIDA** |
| **`AM-05`** | 2× testigo `100×150` ($h/d=1{,}50 \to f=0{,}96$): `265,0` y `275,0 kN` | `32,39` y `33,61` | **`33,00`** | `3,70 %` | `<= 15,0 %` | **VÁLIDA** |

Sobre las **`4` amasadas válidas** (`AM-01`, `AM-02`, `AM-04`, `AM-05`): `media_global = 31,92 MPa`, `minimo_individual = 30,05 MPa`, `medias_moviles_3 = [31,56, 31,71] MPa`. El contraste normativo es revelador:
- **`CIRSOC_201` — `MODO_1`:** **`CONFORME`** (`30,05 >= 26,50 MPa` y `31,56 >= 30,00 MPa`).
- **`CIRSOC_201` — `MODO_2`:** **`NO CONFORME`** (la mínima individual cumple `30,05 >= 30,00`, pero la media móvil `31,56 < 35,00 MPa`).
- **`CODE_21_UNE` — `ESTADISTICO_CASO_3`:** **`NO CONFORME`** ($K_4 \cdot x_1 = 0{,}91 \times 30{,}05 = \mathbf{27{,}34\text{ MPa}} < 30{,}00\text{ MPa}$).

### 5. Errores frecuentes y buenas prácticas

- **Incluir una amasada con `21 %` de recorrido dentro del promedio del lote:** cuando dos compañeras difieren tanto (`AM-03`), casi siempre una estuvo mal refrentada, fisurada al desmoldar o mal centrada en los platos de la prensa; el reglamento obliga a anular la amasada para no ensuciar la estadística real del hormigón.
- **Olvidar corregir la esbeltez de testigos cortos ($h/d = 1{,}50$ o $1{,}00$):** un testigo corto confina el cono de rotura contra los platos de acero y marca una tensión bruta artificialmente alta (`33,74 / 35,01 MPa` en `AM-05`); sin multiplicar por `0,96` se sobreestima falsamente la resistencia real de la estructura.

---

## 4.7 Persistencia Híbrida (`lab_records`), Respaldo `.json` y Reporte Imprimible de Control de Obra

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Los remitos de hormigón fresco, los ajustes reológicos, los planes de curado y los resultados de probetas no pueden quedar atrapados en una captura efímera de pantalla: son la documentación legal de calidad de la obra y, al mismo tiempo, la materia prima real que alimenta la calibración estadística en **`5. Optimización y Carbono`**.

Por eso [`produccionHistoryStore.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/produccion/produccionHistoryStore.js) y [`produccionReport.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/components/produccion/produccionReport.js) unifican los cuatro submódulos de producción bajo el mismo esquema auditado en nube, con respaldo portátil en JSON y salida imprimible sin barreras de inicio de sesión.

### 2. El motor matemático y normativo (Nivel Ingeniería)

1. **Esquema en nube y prefijos trazables (`produccionHistoryStore.js`):**
   - Persiste en Supabase (`projects` + `lab_records` con `disciplina = 'hormigon'`) usando cuatro valores dedicados de `tipo_ensayo`:
     - **`recepcion_hormigon_fresco`** $\to$ código `HF-0001`
     - **`control_probetas`** $\to$ código `PR-0001`
     - **`ajuste_reologico`** $\to$ código `REO-0001`
     - **`plan_curado`** $\to$ código `CUR-0001`
   - Si no hay sesión o falla la red, guarda localmente en `localStorage["hormigonmix_produccion_store_v1"]` y muestra `#produccionCloudSyncBar` para subir registros pendientes al iniciar sesión.
   - Migra automáticamente sin pérdidas los remitos históricos guardados anteriormente en `hormigonmix_geotecnia_store_v1.freshLogs`.

2. **Blindaje de respaldo `.json`:**
   - Acepta únicamente extensión `.json` y tamaño `<= 5 MB` (`5.242.880 bytes`), exige `schemaVersion === 1`, sanitiza recursivamente toda clave peligrosa (`__proto__`, `constructor`, `prototype`), reemplaza `NaN`/`Infinity` por `null` y fusiona registros **sin sobrescribir duplicados** existentes.

3. **Reporte Imprimible de Control de Obra (`produccionReport.js`):**
   - Construcción `100 %` DOM segura (`createElement` / `textContent`, cero `innerHTML`), disponible sin exigir inicio de sesión desde `#btnPrintProduccionReport`, consolidando:
     - Encabezado de obra, norma activa, clase resistente y volumen del pastón.
     - Tabla completa de **Recepción de Hormigón Fresco**.
     - Resumen y tabla de **Control de Probetas y Conformidad**.
     - **Plan de Curado / Evaporación de Menzel** y **Último Ajuste Reológico** (si existen).

### 3. Paso a paso en la app

1. Guardá cada ensayo relevante desde sus respectivos paneles (`Registrar Remito en Historial`, `Validar y Re-escalar` o `Guardar Lote de Probetas`).
2. Para compartir o archivar copias locales, usá **`⬇️ Exportar Respaldo (.json)`** y **`⬆️ Importar Respaldo (.json)`** en el historial del Piso 8.
3. Si trabajaste sin conexión y luego iniciaste sesión, pulsá **`Sincronizar registros de producción con mi cuenta`** en `#produccionCloudSyncBar`.
4. Para emitir el informe integral del frente de obra en PDF o papel, hacé clic en **`🖨️ Imprimir Reporte de Control de Obra`** arriba del todo en el **Piso 6**.

### 4. Caso práctico resuelto (Verificado sobre el store y el reporte)

Cuando un laboratorio registra en la misma jornada el remito `REM-00412` (`HF-0001`, `CONFORME`), el ajuste piloto re-escalado a `413,78 kg/m³` (`REO-0001`), el plan de curado de verano a `12 días` (`CUR-0001`) y las 5 amasadas a 28 días (`PR-0001`, `CONFORME MODO_1`):
- La exportación `.json` empaqueta los `4` tipos bajo `schemaVersion: 1` con trazabilidad por `code`, `pour_date`, `inputs`, `resultados` y `warnings`.
- Al pulsar **`🖨️ Imprimir Reporte de Control de Obra`**, `buildProduccionReportNode` arma un único documento consolidado con las 4 secciones y dictámenes oficiales sin alterar `localStorage` ni exigir autenticación previa.

### 5. Errores frecuentes y buenas prácticas

- **Guardar únicamente el remito fresco (`HF`) y olvidar archivar los ajustes reológicos (`REO`) y probetas (`PR`):** sin la cadena completa entre mezcla real despachada (`cementBaseM3`, `wcFinal`) y resistencia de rotura medida (`media_mpa`), la calibración estadística de planta por regresión OLS en **`5. Optimización y Carbono`** no puede distinguir si una baja de resistencia vino de fábrica o de agua añadida en obra.
- **Editar archivos `.json` de respaldo manualmente:** alterar manualmente claves o insertar texto no numérico puede provocar errores estructurales durante la validación estricta del importador; exportá e importá siempre desde los botones nativos de la aplicación.

---

## 4.8 Control de Planta, Obra y Vida Útil (`CIRSOC 200-24` Cap. 4, 6, 7 y 8)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Bajo perfil **`AR`** (`CIRSOC 200-24 / 201-25`), al final de `4. Producción y Curado` se habilitan dos tarjetas colapsables específicas (ocultas dinámicamente en `ES` y `US`) que cubren la gestión integral de planta elaboradora, obra y proyecto durable a `50` o `100 años`:

1. **Control de Planta, Lotes, Testigos y Madurez (`Cap. 4 y 6`):** audita la precisión de las balanzas de planta por pastón, verifica las dimensiones máximas del lote de aceptación, corrige el desvío estándar cuando tenés entre `15` y `29` ensayos previos, evalúa **testigos calados** si un lote dio no conforme y acumula la **madurez térmica** para habilitar desencofrados o tesados tempranos.
2. **Curado, Desencofrado y Recubrimientos / Vida Útil 50–100 años (`Cap. 4, 7 y 8`):** determina los días mínimos de curado húmedo continuo según cemento y categoría, las horas/días mínimos de remoción de encofrados laterales y puntales, los recubrimientos efectivos tabulares para `50` o `100 años` y el cálculo prestacional por **carbonatación** ($R_{nom} = R_{ef} + \Delta r$).

### 2. El motor matemático y normativo (Nivel Ingeniería)

Implementado en el motor puro [`src/lib/cirsoc200_24_produccion_obra.js`](file:///c:/Users/54113/.gemini/antigravity/scratch/hormigon-mix-calc/src/lib/cirsoc200_24_produccion_obra.js):

#### A. Tolerancias de pesaje por pastón (`Tabla 4.7`)

Para cada material dosificado con masa nominal $M_{\text{nom}} > 0$ y masa real pesada $M_{\text{med}}$:

$$\Delta\% = \frac{M_{\text{med}} - M_{\text{nom}}}{M_{\text{nom}}} \times 100, \qquad \text{CONFORME} \iff |\Delta\%| \le \text{Tol}\%$$

| Material / Componente del Pastón | Tolerancia `Tabla 4.7` | Observación de Planta |
| :--- | :---: | :--- |
| **Cemento y adiciones minerales** | **`± 1,0 %`** | Error mayor altera directamente $a/c$ y $f'_{cm}$ |
| **Cada fracción de agregado** (`arena`, `grava`, `grava 2`) | **`± 2,0 %`** | Verificar humedad previa antes de tarar balanza |
| **Agua de mezclado (incl. hielo)** | **`± 1,0 %`** | Incluye agua medida por caudalímetro o báscula |
| **Aditivos químicos (polvo/líquido), pigmentos y fibras** | **`± 3,0 %`** | Desvíos altos causan retardo excesivo o segregación |

#### B. Tamaño máximo de lotes (`Tabla 6.1`) y factor de corrección del desvío $s_n$ (`Tabla 4.6`)

**Dimensiones máximas de los lotes de aceptación (`Tabla 6.1`):**

| Modo / Tipo de Elemento | Volumen máx. | Pastones máx. | Tiempo máx. | Superficie máx. | Plantas máx. |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`Modo 1` — Comprimidos** *(col., tabiques)* | `200 m³` | `100` | `2 semanas` | `1.000 m²` | `2` |
| **`Modo 1` — Flexión** *(vigas, losas)* | `200 m³` | `100` | `2 semanas` | `2.000 m²` | `2` |
| **`Modo 1` — Grandes dimensiones** | `400 m³` | `200` | `2 semanas` | `—` | `—` |
| **`Modo 2` — Comprimidos** | `100 m³` | `50` | `1 día` | `500 m²` | `1` |
| **`Modo 2` — Flexión** | `100 m³` | `50` | `1 día` | `1.000 m²` | `1` |
| **`Modo 2` — Grandes dimensiones** | `200 m³` | `100` | `1 día` | `—` | `—` |

**Factor de ajuste del desvío estándar $s_n$ (`Tabla 4.6`, 15–29 ensayos):** cuando la muestra estadística tiene entre `15` y `29` ensayos consecutivos, $s_n$ debe multiplicarse por el factor $k$ con interpolación lineal entre los puntos tabulados (`n < 15`: no aplicable, debe usarse Tabla 4.5):

| Número de ensayos $n$ | `< 15` | `15` | `20` | `25` | `≥ 30` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Factor de ajuste $k$ de $s_n$ (`Tabla 4.6`)** | No aplicable | **`1,16`** | **`1,08`** | **`1,03`** | **`1,00`** |

#### C. Verificación por testigos (`art. 6.4.3`) y Madurez Nurse-Saul (`art. 6.3.3`)

- **Testigos calados ante lote no conforme:** el sector ensayado (recomendado mínimo 3 testigos) resulta **`CONFORME`** si y solo si cumple ambas condiciones simultáneamente:
  $$f'_{ci} \ge 0{,}75\,f'_c\quad (\forall\text{ testigo individual}) \qquad \text{y} \qquad \bar{f}'_{cm} \ge 0{,}85\,f'_c\quad (\text{media del sector})$$
- **Función de Madurez Nurse-Saul (`T₀ = -10 °C`):** integra la historia temperatura-tiempo real de la estructura en `°C·h` o `°C·día`:
  $$M(t) = \sum_{i} \max\!\bigl(0,\; T_i + 10\bigr)\,\Delta t_i$$
  *(Si algún tramo registra $T_i \le -10^\circ\text{C}$, la hidratación se asume detenida con aporte nulo y el motor emite alerta).*

#### D. Plazos mínimos de curado (`Tabla 4.9`), desencofrado lateral (`Tabla 7.1`) y apuntalamientos (`Tabla 7.2`)

- **Curado húmedo continuo (`Tabla 4.9`):**
  - Edad de diseño `7 días`, cemento **`ARI` categoría `50`**: **`3 días`**.
  - Edad de diseño `28 días`, cementos **`CPN / CPF / CPC / CPE / CPP`** categoría `40–50`: **`5 días`**; categoría `30`: **`8 días`**.
  - Edad de diseño `28 días`, cemento **`CAH`** (`30–50`): **`8 días`**.
- **Remoción de encofrados laterales con `CPN` (`Tabla 7.1`):**

| Elemento | $\ge 24^\circ\text{C}$ | $16^\circ\text{C}$ | $8^\circ\text{C}$ | $2^\circ\text{C}$ |
| :--- | :---: | :---: | :---: | :---: |
| **Tabiques, columnas y laterales de vigas** | `9 h` | `12 h` | `18 h` | `30 h` |
| **Casetonados interiores ancho $\le 75\text{ cm}$** | `2 d` (`48 h`) | `3 d` (`72 h`) | `5 d` (`120 h`) | `8 d` (`192 h`) |
| **Casetonados interiores ancho $> 75\text{ cm}$** | `3 d` (`72 h`) | `4 d` (`96 h`) | `6 d` (`144 h`) | `10 d` (`240 h`) |

- **Remoción de apuntalamientos con `CPN` (`Tabla 7.2`):**

| Elemento y Relación de Cargas | Luz $< 3\text{ m}$ | Luz $3\text{ a }6\text{ m}$ | Luz $> 6\text{ m}$ |
| :--- | :---: | :---: | :---: |
| **Losas 1 dirección** — Sobrecarga $<$ peso propio | `4 días` | `7 días` | `10 días` |
| **Losas 1 dirección** — Sobrecarga $>$ peso propio | `3 días` | `4 días` | `7 días` |
| **Vigas y nervios** — Sobrecarga $<$ peso propio | `7 días` | `14 días` | `21 días` |
| **Vigas y nervios** — Sobrecarga $>$ peso propio | `4 días` | `7 días` | `14 días` |

#### E. Recubrimientos efectivos (`Tablas 8.3–8.5`) y Carbonatación prestacional (`art. 2.2.13` y `Tabla 2.7`)

El motor determina el recubrimiento efectivo mínimo tabular $R_{ef,\text{tab}}$ (`mm`) diferenciando **In situ no pretensado (`Tabla 8.3`)**, **In situ pretensado (`Tabla 8.4`)** y **Prefabricado (`Tabla 8.5`)** para vida útil **`50`** o **`100 años`** (exigiendo además $R_{ef} \ge d_b$, diámetro de la armadura).

En paralelo, para el diseño prestacional frente a corrosión por carbonatación (**art. 2.2.13** y **Tabla 2.7**):

$$R_{ef,\text{carb}} = \Phi \cdot K_n \cdot t^{0{,}5}, \qquad R_{nom} = R_{ef} + \Delta r$$

donde $\Delta r = \mathbf{0\text{ mm}}$ (*prefabricado con control*), **`5 mm`** (*in situ con control de ejecución*) o **`10 mm`** (*in situ sin control específico / resto*), emitiendo alerta normativa si $K_n > 5{,}0\text{ mm/año}^{0{,}5}$. Los factores $\Phi$ de **Tabla 2.7** son:

| Exposición frente a Carbonatación (`Tabla 2.7`) | $< \text{H-25}$ | $\text{H-25}$ y $\text{H-30}$ | $> \text{H-30}$ |
| :--- | :---: | :---: | :---: |
| **Exterior `A2`** *(protegido de la lluvia)* | `1,50` | `1,00` | `0,80` |
| **Exterior `A3`** *(no protegido de la lluvia)* | `0,75` | `0,50` | `0,40` |
| **`A1`** *(sumergido o enterrado saturado)* | `0,45` | `0,40` | `0,30` |

### 3. Paso a paso en la app

1. Con perfil **`AR`** seleccionado en la barra superior, bajá en `4. Producción y Curado` hasta **`Control de Planta, Lotes, Testigos y Madurez`** y **`Curado, Desencofrado y Recubrimientos / Vida Útil 50–100 años`**.
2. Cargá nominal vs. medido de balanza para auditar **Tabla 4.7**, elegí modo/elemento y $n$ ensayos para interpolar $s_n$, o ingresá testigos e intervalos $(T_i, \Delta t_i)$ para obtener $M$.
3. Abrí la segunda tarjeta colapsable para consultar los plazos mínimos de curado y desencofrado, y verificá el $R_{nom}$ gobernante a `50` o `100 años` combinando **Tablas 8.3–8.5** y carbonatación prestacional.

### 4. Casos prácticos resueltos (Verificados en `cirsoc200_24_produccion_obra.js`)

- **Caso 4.8A — Ajuste de $s_n$, Testigos y Madurez (`Cap. 4 y 6`):**
  - **Desvío estándar con `n = 18` ensayos y $s_n = 3{,}50\text{ MPa}$:** interpolación entre `(15 → 1,16)` y `(20 → 1,08)` resulta $k = \mathbf{1{,}112} \implies s_{n,\text{ajustado}} = 1{,}112 \times 3{,}50 = \mathbf{3{,}892\text{ MPa}}$.
  - **Testigos en lote `H-30` (`[26,0; 27,0; 25,5] MPa`):** mínimo individual $= \mathbf{25{,}50\text{ MPa}} \ge 0{,}75 \times 30 = 22{,}50\text{ MPa}$ y media $= \mathbf{26{,}17\text{ MPa}} \ge 0{,}85 \times 30 = 25{,}50\text{ MPa} \implies$ **`CONFORME`**.
  - **Madurez Nurse-Saul en 3 jornadas (`22 °C`, `18 °C`, `20 °C` de `24 h` c/u):** $(32 + 28 + 30)\times 24 = \mathbf{2.160\text{ }^\circ\text{C}\cdot\text{h}}$ (**`90,0 °C·día`**).
- **Caso 4.8B — Recubrimiento efectivo y carbonatación a `100 años` (`Cap. 2 y 8`):**
  - **Viga/columna in situ no pretensada expuesta al suelo o intemperie**, $d_b = 16\text{ mm}$, vida útil $t = 100\text{ años}$: **Tabla 8.3** exige $R_{ef,\text{tab}} = \mathbf{50\text{ mm}}$.
  - **Verificación por carbonatación:** exposición `A2`, hormigón `H-30` ($\Phi = \mathbf{1{,}00}$), $K_n = 2{,}80\text{ mm/año}^{0{,}5}$, in situ con control ($\Delta r = \mathbf{5\text{ mm}}$):
    $$R_{ef,\text{carb}} = 1{,}00 \times 2{,}80 \times \sqrt{100} = \mathbf{28{,}0\text{ mm}}, \qquad R_{nom,\text{carb}} = 28{,}0 + 5 = \mathbf{33{,}0\text{ mm}}$$
    Gobierna la exigencia tabular ($50\text{ mm} > 28\text{ mm}$), definiendo un **recubrimiento nominal de plano $= 50 + 5 = \mathbf{55{,}0\text{ mm}}$**.

### 5. Errores frecuentes y buenas prácticas

- **Omitir los `± 1 %` de balanza en cemento o agua sobre mezclas de alta resistencia:** un exceso de `+3 %` de agua sin ajustar cemento equivale a subir $a/c$ en $+0{,}015$, suficiente para hacer caer $2\text{ MPa}$ la resistencia media del lote.
- **Indicar en planos únicamente el recubrimiento efectivo $R_{ef}$ sin sumar $\Delta r$:** en obra los separadores y el atado tienen tolerancias geométricas inevitables; olvidar los $+5\text{ mm}$ o $+10\text{ mm}$ de $\Delta r$ reduce el recubrimiento real por debajo de la vida útil proyectada.
