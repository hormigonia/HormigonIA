# Capítulo 4 — Producción, Reología, Curado y Control de Calidad en Obra

**Módulo en la aplicación:** `Producción y Curado`  
**Normativa de referencia:** `CIRSOC 200-24 / CIRSOC 201-2025 (Resolución 11/2026)` (Argentina) · `Código Estructural 2021` (`CódE-21 / UNE-EN 206`) · `ASTM C39 / C94 / C138 / C1064 / C1074` (`US`) · `IRAM 1524 / 1534 / 1536 / 1546 / 1551 / 1562 / 1601 / 1602 / 1604 / 1663 / 1666 / 1887 / 1893` · `ACI 305R / 306R (Fórmula de Menzel)` · `Modelo Reológico Bingham–Roussel + Arrhenius`

> [!NOTE]
> Un diseño sólido en **`Laboratorio de Hormigón`** requiere continuidad técnica durante los 90 minutos que separan la planta dosificadora del encofrado y en los primeros días de curado. El módulo **`Producción y Curado`** organiza el trabajo en **4 subpestañas operativas** claras y sin mapas duplicados: **`Receta y Pastón Piloto`** (volumen de despacho separado del pastón piloto de laboratorio, rendimiento `IRAM 1562` y paneles de **Ensayos del Pastón** y **Ajuste Reológico** lado a lado), **`Obra, Clima y Curado`** (ficha en solo lectura de ubicación y origen/trayecto `A4` heredada de `Proyecto y Obra` sin coordenadas decimales `Lat, Lon`, sincronización automática del tiempo de tránsito y consulta meteorológica automática de Menzel), **`Recepción y Probetas`** (con interruptor explícito entre **Mezcla activa del proyecto** y **Hormigón externo / terceros**) y **`Planta, Testigos, Madurez y Vida Útil`** (`CIRSOC 200-24` Cap. 4, 6, 7 y 8, `ASTM C1074` e `IRAM 1887` en perfil `AR`).

---

## Mapa Operativo de `Producción y Curado`

| Sección | Subpestaña / Bloque en la Interfaz | Normativa / Método Aplicado | Qué Resuelve | Salida / Trazabilidad |
| :-: | :--- | :--- | :--- | :--- |
| **4.1** | **`Receta y Pastón Piloto` — Escalado y Gravimetría** | `IRAM 1562` · `ASTM C138` | Separación explícita entre volumen de despacho/colada (`m³`) y pastón piloto de laboratorio (`L`), densidad libre de aire $T$, rendimiento relativo $R_y$ y aire gravimétrico | Cargas corregidas de balanza y alerta si $R_y \notin [0{,}98,\, 1{,}02]$ |
| **4.2** | **`Receta y Pastón Piloto` — Simulación Reológica (`Slump Loss` 120 min)** | Bingham–Roussel · Arrhenius · Menzel | Temperatura calorimétrica $T_c$, relación $\tau_0 \leftrightarrow s$, edad equivalente $t_e$ y evaporación superficial | Curva de asentamiento $s(t)$ y fluencia $\tau_0(t)$ cada `10 min` |
| **4.3** | **`Receta y Pastón Piloto` — Corrección Piloto y Reformulación 7 / 14 / 28 d** | `IRAM 1601 / 1663` · Compensación sin alterar $a/c$ | Ajuste seguro lado a lado (`50 % / 50 %`) en mezcla **seca** (`+SP` o $+\Delta W+\Delta C$) o **fluida** ($+\Delta C+\Delta\text{Arena} \le 15\%$ mortero), re-escalado a $1\text{ m}^3$ y proyección temprana (`7 d` / `14 d`) | Fórmula compensada sin violar $(a/c)_{\max}$ e historial iterativo |
| **4.4** | **`Obra, Clima y Curado` — Ficha de Origen, Clima Automático y Menzel** | `ACI 305R / 306R` · Menzel · `EN 15804 (A4)` | Ficha en solo lectura de ubicación de obra y origen/trayecto `A4` (sin mapa duplicado ni coordenadas `Lat, Lon`; enlace a `Proyecto y Obra`), sincronización automática del tiempo de tránsito, consulta meteorológica automática a `72 h` con memoria temporal al abrir o cambiar fecha/hora (`↻ Actualizar pronóstico` solo para recarga manual) y plan de curado | Tiempo de viaje sincronizado, huella `A4`, alertas y riego (`3–12 h`) |
| **4.5** | **`Recepción y Probetas` — Recepción de Hormigón Fresco** | `IRAM 1666 / 1893` · `ASTM C1064` · `CódE-21` / `UNE-EN 206` | Interruptor **`Mezcla activa del proyecto`** (nominales en solo lectura) vs. **`Hormigón externo / terceros`** (edición libre), tolerancias de asentamiento, temperatura fresca, `90 min` y agua en mixer | Dictamen del remito, alerta por agua y calendario `+7/+14/+28 d` |
| **4.6** | **`Recepción y Probetas` — Control de Probetas y Conformidad** | `CIRSOC 200-24 / 201-25` · `CódE-21` | Tensión `kN -> MPa` (`100×200` factor `0,95` mín. 3 probetas, `150×300`, `h/d`), recorrido entre compañeras y conformidad `Modo 1` ($\le 35$ / $> 35\text{ MPa}$) / `Modo 2` vs. `Caso 3 / 100 %` | Amasadas válidas/anuladas y veredicto oficial del lote |
| **4.7** | **Historial de Obra, Archivo de Respaldo Local y Reporte Imprimible** | Trazabilidad por código | Autoguardado continuo, menú `Historial ▾`, archivo de respaldo local (`<= 5 MB`) e informe integral desde el botón contextual único de impresión A4 | Legajo de obra e insumo directo de roturas para **`Optimización y Carbono`** |
| **4.8** | **`Planta, Testigos, Madurez y Vida Útil`** *(`CIRSOC 200-24`, solo `AR`)* | Cap. 4, 6, 7 y 8 · `ASTM C1074` · `IRAM 1887` | Tolerancias de pesaje prealimentadas (Tabla 4.7), lotes sincronizados con modo de probetas (Tabla 6.1), ajuste $s_n$ (Tabla 4.6), testigos, madurez Nurse-Saul (`ASTM C1074`), curado/desencofrado y recubrimientos 50–100 años (`IRAM 1887`) | Dictámenes de planta, plazos de obra y $R_{nom}$ gobernante de proyecto |

---

## 4.1 Receta Operativa de Obra, Escalado de Bachadas y Control Gravimétrico (`IRAM 1562 / ASTM C138`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

En **`Producción y Curado`**, la subpestaña **`Receta y Pastón Piloto`** recibe la fórmula viva de **`Laboratorio de Hormigón`** y mantiene **separados con etiquetas explícitas** el **volumen de despacho / colada** (por ejemplo `6 m³`, `8 m³` o `12 m³` para camión mixer o llenado total) y el **volumen del pastón piloto de laboratorio** (`80 L`, `110 L`, `200 L` conforme a `IRAM 1562`).

Al pesar un recipiente calibrado lleno de hormigón fresco recién elaborado (**Densidad Real medida $\rho_{\text{real}}$**), las variaciones normales de aire incorporado, humedad o pesaje explican pequeñas diferencias respecto de la densidad teórica de diseño ($\rho_{\text{teór}}$). Comparar ambos valores permite verificar de forma inmediata el rendimiento volumétrico real producido:

- Si el **Rendimiento Relativo ($R_y$)** es mayor que `1,00`, estás produciendo más litros por bachada de los diseñados (típicamente por exceso de aire atrapado o agua extra): cae la resistencia.
- Si $R_y < 1{,}00$, estás entregando menos volumen de hormigón que el cobrado, con sobrecosto de cemento por $\text{m}^3$.

La misma pesada en recipiente calibrado permite estimar en obra el **Aire Gravimétrico (`IRAM 1562 / ASTM C138`)** sin esperar un presurómetro de Washington.

### 2. El motor matemático y normativo (Nivel Ingeniería)

A partir de la receta por metro cúbico ($C$, $A_{\text{arena}}$, $A_{\text{gravilla}}$, $A_{\text{grava}}$, $A_{\text{grava2}}$, $W$) y del contenido de aire de diseño $A_{\text{dis}}\;(\%)$, se define:

1. **Densidad teórica del diseño con aire incluido ($\rho_{\text{teór}}$):**
   $$\rho_{\text{teór}} = C + A_{\text{arena}} + A_{\text{gravilla}} + A_{\text{grava}} + A_{\text{grava2}} + W\;\left[\text{kg/m}^3\right]$$

2. **Densidad teórica libre de aire ($T$):** como $\rho_{\text{teór}}$ corresponde a $1\text{ m}^3$ que ya contiene una fracción $f_{\text{aire}} = A_{\text{dis}} / 100$ de vacíos:
   $$T = \frac{\rho_{\text{teór}}}{1 - f_{\text{aire}}}$$

3. **Rendimiento Relativo ($R_y$):** cociente entre volumen real producido y volumen nominal teórico (equivalente a $\rho_{\text{teór}} / \rho_{\text{real}}$ sobre la masa nominal):
   $$R_y = \frac{\rho_{\text{teór}}}{\rho_{\text{real}}} = \frac{V_{\text{real}}}{V_{\text{piloto}}}$$
   Cuando **$R_y < 0{,}98$ o $R_y > 1{,}02$**, se emite una advertencia técnica de rendimiento fuera del `±2 %`.

4. **Aire Gravimétrico (`IRAM 1562 / ASTM C138`):**
   $$A_{\text{grav}} = \max\!\left(0,\; \frac{T - \rho_{\text{real}}}{T} \times 100\right)\;[\%]$$
   Si la densidad real medida supera $T$ ($\rho_{\text{real}} > T$), la expresión no devuelve valores negativos: fija $A_{\text{grav}} = 0{,}0\;\%$ y avisa al operador que revise la tara o las densidades de entrada.

**Validación física automática (bloqueo por inconsistencia física):**
- Densidad real medida $\in [500{,}0,\, 4.500{,}0]\;\text{kg/m}^3$; aire de diseño $\in [0{,}0,\, 25{,}0)\;\%$; pastón piloto $\in [1{,}0,\, 50.000{,}0]\;\text{L}$.
- Cemento base $\in [50,\, 1.000]\;\text{kg/m}^3$, agua objetivo $\in [60,\, 380]\;\text{L/m}^3$ y $a/c_{\text{base}} = W / C \in [0{,}15,\, 1{,}50]$.

![Circuito cerrado de control en obra de Producción y Curado](assets/cap04_flujo_control_obra_produccion.svg)

### 3. Paso a paso en la app

1. Abrí **`Producción y Curado` → `Receta y Pastón Piloto`**, verificá el nombre del diseño activo y definí por separado el **volumen de despacho/colada** (`6 m³`, `8 m³`, `12 m³` o valor personalizado en `m³`/`L`) y el **volumen del pastón piloto de laboratorio** (`80 L`, `110 L`, `200 L`).
2. Al preparar el pastón piloto de prueba, pesá un recipiente de volumen conocido de hormigón fresco compactado para cargar **`Densidad Real (kg/m³)`**.
3. Al ejecutar **`Calcular Ajuste Reológico`**, leé al pie de la tarjeta el **Rendimiento relativo ($R_y$)** y el **Aire gravimétrico (`IRAM 1562`)**.

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

Retomamos exactamente la receta base `H-30 / Q2` del Capítulo 3 (`CPC40`, `Bolomey A=12`, $a/c = 0{,}45$, aire de diseño $A_{\text{dis}} = 1{,}5\;\%$):
- **Datos de entrada:** $C = 406{,}32\text{ kg/m}^3$, áridos secos $= 1.188{,}60 + 171{,}27 + 400{,}35 = 1.760{,}22\text{ kg/m}^3$, agua $= 182{,}85\text{ L/m}^3$.
- **Densidad teórica:** $\rho_{\text{teór}} = 406{,}32 + 1.760{,}22 + 182{,}85 = \mathbf{2.349{,}39\text{ kg/m}^3}$.
- **Densidad libre de aire:** $T = \frac{2.349{,}39}{1 - 0{,}015} = \mathbf{2.385{,}17\text{ kg/m}^3}$.
- **Medición de obra (`80 L` piloto):** $\rho_{\text{real}} = 2.320{,}0\text{ kg/m}^3$.
- **Resultado del ajuste:**
  - **$R_y = \frac{2.349{,}39}{2.320{,}0} = \mathbf{1{,}0127}$** (exceso de `+1,27 %`, dentro de la banda `±2 %`, sin alarma).
  - **$A_{\text{grav}} = \frac{2.385{,}17 - 2.320{,}0}{2.385{,}17} \times 100 = \mathbf{2{,}73\;\%}$** (casi `1,23 %` más de aire atrapado que el `1,5 %` teórico).

### 5. Claves operativas y buenas prácticas de mejora

- **Compactar de forma normalizada el recipiente de densidad real:** aplicar el varillado o vibrado reglamentario evita oquedades atrapadas y garantiza una lectura confiable de $\rho_{\text{real}}$ y del aire gravimétrico.
- **Revisar todo $R_y > 1{,}03$ como oportunidad de ajuste en planta:** contrastar el rendimiento real frente al nominal permite detectar aire adicional o variaciones de dosificación y sostener el contenido efectivo de cemento por $\text{m}^3$.

---

## 4.2 Reología en Estado Fresco: Modelo Bingham–Roussel, Arrhenius y Pérdida de Asentamiento (`Slump Loss`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

El hormigón fresco no es un líquido newtoniano como el agua: se comporta como un **fluido de Bingham** que exige superar una **tensión umbral de fluencia ($\tau_0$, en Pascales)** antes de empezar a deslizar por el molde o la canaleta. Cuanto mayor es $\tau_0$, más rígido queda el hormigón y menos desciende en el **Cono de Abrams** ($s$).

Entre que el camión sale de planta y llega a tu obra bajo sol y temperatura alta, ocurren dos fenómenos simultáneos que hacen caer el asentamiento minuto a minuto:
1. **Estructuración química temprana (hidratación):** se acelera exponencialmente con la temperatura interna de la mezcla ($T_c$).
2. **Pérdida de agua por evaporación superficial:** la pasta pierde fracción líquida libre, disparando drásticamente la rigidez del mortero.

El simulador reológico proyecta esa curva completa de **0 a 120 minutos** para anticipar si la mezcla llegará todavía colocable antes del límite normativo de `90 min`.

### 2. El motor matemático y normativo (Nivel Ingeniería)

La simulación encadena cinco pasos físicos:

1. **Temperatura inicial de la mezcla ($T_c$, balance calorimétrico ponderado por capacidad calorífica específica `0,22` para sólidos y `1,00` para agua):**
   $$T_c = \frac{0{,}22\bigl(C \cdot T_{\text{cem}} + M_{\text{agg}} \cdot T_a\bigr) + W \cdot T_w}{0{,}22\bigl(C + M_{\text{agg}}\bigr) + W}$$
   *(Admite anulación manual directa medida con termómetro en el pastón $\in [-40,\, 80]\;^\circ\text{C}$. Emite alerta si $T_c > 32\;^\circ\text{C}$ o $T_c < 10\;^\circ\text{C}$ según `CIRSOC 200-24 / 201-25`.)*

2. **Relación física de Roussel entre tensión umbral $\tau_0$ ($\text{Pa}$) y asentamiento $s$ ($\text{m}$, con altura del Cono de Abrams $H = 0{,}30\text{ m}$ y $g = 9{,}81\text{ m/s}^2$):**
   $$\tau_0 = \frac{\rho \cdot g \cdot \max(0,\; 0{,}30 - s)}{225}, \qquad s = \text{clip}_{[0,\; 0{,}30]}\!\left(0{,}30 - \frac{225 \cdot \tau_0}{\rho \cdot g}\right)$$

3. **Factor térmico de Arrhenius y edad equivalente ($t_e$, referencia $20\;^\circ\text{C} = 293{,}15\text{ K}$, $E_a/R = 4.000\text{ K}$):**
   $$f_{\text{Arr}}(T_c) = \exp\!\left(\text{clip}_{[-50, 50]}\!\left[-4000\left(\frac{1}{273{,}15 + T_c} - \frac{1}{293{,}15}\right)\right]\right), \qquad t_e(t) = t \cdot f_{\text{Arr}}(T_c)$$

4. **Evolución temporal `t = 0, 10, ..., 120 min` combinando hidratación ($k_{20}$) y pérdida evaporativa de Menzel ($E$):**
   $$W_{\text{evap}}(t) = E \cdot 0{,}5 \cdot \left(\frac{t}{60}\right), \qquad f_w(t) = \max\!\left(0{,}50,\; \frac{W - W_{\text{evap}}(t)}{W}\right)$$
   $$\tau(t) = \frac{\tau_{\text{obj}} + k_{20} \cdot t_e(t)^{1{,}2}}{f_w(t)^3}$$
   El exponente cúbico $f_w^3$ refleja la alta sensibilidad reológica de las suspensiones concentradas cuando disminuye la película de agua libre entre partículas.

**Validación física automática (bloqueo por inconsistencia física):** asentamiento objetivo $\in [0,\, 300]\text{ mm}$, temperatura ambiente $\in [-60,\, 70]\;^\circ\text{C}$, temperatura del agua $\in [0,\, 90]\;^\circ\text{C}$, humedad relativa $\in [0,\, 100]\%$, viento $\in [0,\, 200]\text{ km/h}$ y parámetro cinético $k_{20} \in [0,\, 100]$.

### 3. Paso a paso en la app

1. En **`Producción y Curado` → `Receta y Pastón Piloto`**, verificá el asentamiento objetivo heredado desde **`Laboratorio de Hormigón`**.
2. Cargá directamente la **temperatura medida del hormigón**, el asentamiento, la densidad real (`IRAM 1562`) y el volumen del pastón piloto (`80–200 L`). Este modo opera de forma totalmente independiente del pronóstico climático, permitiendo iterar y ajustar la receta en laboratorio sin disparar consultas meteorológicas.
3. Pulsá **`Calcular Ajuste Reológico`** y desplegá la tabla **Proyección de Pérdida de Asentamiento (Slump Loss)** para revisar `Tiempo`, `Edad Eq. 20°C`, `Fluencia (Pa)` y `Asentamiento (mm)` hasta `120 min`.

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

Evaluando la simulación reológica sobre nuestra mezcla `H-30 / Q2` ($\rho_{\text{teór}} = 2.349{,}39\text{ kg/m}^3$, $W = 182{,}85\text{ L/m}^3$, $s_{\text{obj}} = 100\text{ mm}$) en un **día caluroso y ventoso** ($T_a = 32{,}0\;^\circ\text{C}$, $T_w = 20{,}0\;^\circ\text{C}$, $T_{\text{cem}} = 28{,}0\;^\circ\text{C}$, $HR = 30\;\%$, $V = 28{,}0\text{ km/h}$, $k_{20} = 0{,}015$):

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

### 5. Claves operativas y buenas prácticas de mejora

- **Gestionar la temperatura del agua y el sombreado de acopios en verano:** dado su alto calor específico (`1,00` vs. `0,22`), el agua aporta cerca del **`30 %`** del peso térmico de la mezcla; enfriarla y proteger los acopios constituye una medida muy eficaz para sostener la trabajabilidad.
- **Planificar aditivos y asentamiento inicial acorde al tiempo de traslado:** frente a recorridos extensos en clima cálido, coordinar previamente con planta el uso de plastificante o retardador mantiene estable la consistencia en destino.

---

## 4.3 Corrección Segura del Pastón Piloto (`Seco` vs. `Fluido`), Re-escalado a $1\text{ m}^3$ y Reformulación Iterativa

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando hacés el pastón piloto de `80 L` en obra o laboratorio y medís el Cono de Abrams a los $t_1$ minutos, si el asentamiento quedó por debajo o por encima del objetivo ($|s_{\text{fresco}} - s_{\text{obj}}| > 10\text{ mm}$), podés ajustar la receta **preservando la relación agua/cemento sin recurrir al agregado libre de agua**.

**`Producción y Curado`** distingue automáticamente dos situaciones opuestas y te permite luego pulsar **`Validar y Re-escalar`** para recalcular las cantidades exactas por metro cúbico y enviar la nueva fórmula a **`Laboratorio de Hormigón`**:
- **Pastón Seco ($s_{\text{fresco}} < s_{\text{obj}}$):** ofrece dos caminos seguros: **Opción 1 (Recomendada)** adicionando únicamente aditivo superplastificante (`g`) sin tocar $a/c$, u **Opción 2** agregando agua + cemento compensatorio en proporción exacta $1 / (a/c)_{\max}$ para mantener intacta la resistencia.
- **Pastón Fluido ($s_{\text{fresco}} \ge s_{\text{obj}}$):** calcula un aporte acotado y proporcional de sólidos (**cemento + arena**) para rigidizar la pasta manteniendo $(a/c)_{\max}$, protegido contra alteraciones granulométricas bruscas.

Además, la segunda sub-pestaña (**`Reformulación de Resistencia`**) permite alimentar los resultados reales de rotura a `7` o `28 días` para recalibrar iterativamente agua y cemento según el desvío frente a $f'_{cm}$.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### A. Retroproyección al tiempo cero (`t = 0`) y criterio de validación

A partir del asentamiento $s_1$ medido a los $t_1$ minutos y temperatura $T_c$:

$$\tau_1 = \frac{\rho_{\text{real}}\, g \cdot \max(0,\; 0{,}30 - s_1)}{225}, \qquad \tau_{\text{fresco}} = \max\!\left(0,\; \tau_1 - k_{20}\, t_{e1}^{1{,}2}\right)$$

$$s_{\text{fresco}} = \text{clip}_{[0,\, 0{,}30]}\!\left(0{,}30 - \frac{225\,\tau_{\text{fresco}}}{\rho_{\text{real}}\,g}\right), \qquad \text{validado} \iff |s_{\text{fresco}} - s_{\text{obj}}| \le 0{,}010\text{ m}\;(10\text{ mm})$$

#### B. Rama Seca ($s_{\text{fresco}} < s_{\text{obj}}$)

1. **Opción 1 — Aditivo Superplastificante (no altera $a/c$):**
   $$\Delta \text{SP}\;[\text{g}] = \max\!\left(0,\; \frac{\tau_{\text{fresco}} - \tau_{\text{obj}}}{k_{\text{sp}}} \cdot \bigl(C_{1\text{m}^3} \cdot V_{\text{pastón}}\bigr)\right)$$
2. **Opción 2 — Agua + Cemento compensatorio (protege $a/c_{\max}$):**
   $$\Delta W_{\text{piloto}} = \min\!\left(0{,}20\, W_{1\text{m}^3}\, V_{\text{pastón}},\; \left|V_{\text{pastón}}\, W_{1\text{m}^3}\left[\left(\max\!\left(0{,}05,\frac{s_1}{s_{\text{obj}}}\right)\right)^{0{,}10} - 1\right]\right|\right), \qquad \Delta C_{\text{piloto}} = \frac{\Delta W_{\text{piloto}}}{(a/c)_{\max}}$$

#### C. Rama Fluida ($s_{\text{fresco}} \ge s_{\text{obj}}$)

Cada centímetro de exceso de asentamiento ($\Delta s_{\text{exc}}$) equivale a `2,0 L/m³` de agua excedente en la mezcla. Para absorberla sin superar $(a/c)_{\max}$:

$$W_{\text{exc}} = 2{,}0 \cdot \Delta s_{\text{exc}}\,[\text{cm}] \cdot V_{\text{pastón}}, \qquad \Delta C_{\text{raw}} = \frac{W_{\text{exc}}}{(a/c)_{\max}}, \qquad r_{S/C} = \text{clip}_{[1{,}4]}\!\left(\frac{A_{\text{arena},1\text{m}^3}}{C_{1\text{m}^3}}\right), \qquad \Delta A_{\text{raw}} = \Delta C_{\text{raw}} \cdot r_{S/C}$$

**Guarda física de mortero:** si $\Delta C_{\text{raw}} + \Delta A_{\text{raw}} > 0{,}15 \cdot (C_{1\text{m}^3} + A_{\text{arena},1\text{m}^3})\, V_{\text{pastón}}$, el cálculo recorta proporcionalmente ambas adiciones al **`15 %` del mortero del pastón** para no desbalancear el esqueleto granular ni emitir valores desproporcionados.

#### D. Re-escalado exacto a $1\text{ m}^3$

Sumando las adiciones físicas ($\Delta W, \Delta C, \Delta\text{Arena}$) al pastón piloto de masa total $M_{\text{total}}$, divide por la densidad real para hallar el nuevo volumen efectivo producido $V_{\text{real}} = M_{\text{total}} / \rho_{\text{real}}$ y re-escala todos los componentes por el factor $1{,}0 / V_{\text{real}}$.

**Validación física automática (bloqueo por inconsistencia física):** rechaza inmediatamente adiciones físicamente absurdas: $\Delta W > 0{,}50\,V_{\text{pastón}}$ (`> 50 %` del volumen del pastón), $\Delta C > 1{,}50\,V_{\text{pastón}}$, $\Delta\text{Arena} > 2{,}50\,V_{\text{pastón}}$, o si $(a/c)_{\text{final}} \notin [0{,}15,\, 1{,}50]$.

#### E. Reformulación iterativa por resistencia a edades tempranas (`7`, `14` y `28 días`)

Para evitar que la obra quede paralizada esperando los 28 días, cuando se carga una rotura temprana sin contar todavía con la de `28 d`, el módulo proyecta la resistencia equivalente mediante factores de madurez (`14 d`: $f'_{c,28} = f'_{c,14} / 0{,}88$; `7 d`: $f'_{c,28} = f'_{c,7} / 0{,}70$); corrige el agua con $\Delta W = \text{clip}_{[-25, 25]}(2{,}0 \cdot (s_{\text{obj}} - s_{\text{med}}))$ y la relación $a/c$ con $\Delta(a/c) = \text{clip}_{[-0{,}10, 0{,}10]}(-0{,}05 \cdot (f'_{cm,\text{obj}} - f'_{28}) / 10)$, acotado siempre por $(a/c)_{\max}$ y cemento mínimo de la norma activa.

![Pérdida de asentamiento en 120 minutos e impacto en a/c según método de corrección](assets/cap04_reologia_paston_piloto.png)

### 3. Paso a paso en la app

1. Dentro de la subpestaña **`Receta y Pastón Piloto`**, ingresá el `Asentamiento Medido (cm)`, `Tiempo t1 (min)` y `Pastón Piloto (L)` y pulsá **`Calcular Ajuste Reológico`**.
2. Si aparece `⚠️ SE REQUIERE CORRECCIÓN`, revisá la opción recomendada (en mezcla seca: `SP` o `Agua + Cemento`) y hacé clic en **`Validar y Re-escalar`** para recalcular la fórmula a $1\text{ m}^3$, aplicarla en la receta activa y guardar el registro `REO-0001`.
3. Cuando recibas las roturas de probetas a **7, 14 o 28 días**, pasá a la sub-pestaña **`📈 Reformulación de Resistencia`**, ingresá `Resistencia 7d`, `14d` o `28d` y ejecutá **`🧪 Reformular por Resistencia`**.

### 4. Casos prácticos resueltos (Verificados con el motor de cálculo)

Partiendo de la mezcla `H-30 / Q2` (`C = 406,32`, `W = 182,85`, $(a/c)_{\max} = 0{,}45$) en un pastón piloto de **`80 L`**:

#### Caso 4.3A — Pastón piloto seco ($s_1 = 65\text{ mm}$ a `15 min`, $T_c = 26\;^\circ\text{C}$, $\rho_{\text{real}} = 2.320\text{ kg/m}^3$, $k_{20} = 0{,}015$)
- **Retroproyección:** $\tau_1 = 23{,}77\text{ Pa} \to \tau_{\text{fresco}} = 23{,}23\text{ Pa}$ ($s_{\text{fresco}} = \mathbf{70{,}31\text{ mm}}$, desvío $> 10\text{ mm}$, requiere ajuste).
  - **Opción 1 (`SP`):** añadir **`0,18 g`** de superplastificante ($a/c = 0{,}4500$ intacta).
  - **Opción 2 (`Agua + Cemento`):** añadir **`0,617 L` de agua** y **`1,371 kg` de cemento compensatorio**. *(Nota: agregar esos `0,617 L` de agua sola sin cemento subiría $a/c$ de `0,4500` a **`0,4690`**, violando `Q2`.)*
- **Re-escalado exacto** aplicando la Opción 2:
  - Volumen real producido: **`81,87 L`** ($R_y = \mathbf{1{,}0234}$).
  - Nueva fórmula normalizada a $1\text{ m}^3$: **`413,784 kg/m³`** cemento · **`186,209 L/m³`** agua · **`1.161,446 kg/m³`** arena · **`167,357 kg/m³`** gravilla · **`391,204 kg/m³`** grava · **$a/c$ final $= 0{,}4500$** exacto.

#### Caso 4.3B — Pastón piloto demasiado fluido ($s_1 = 145\text{ mm}$ a `10 min`, $T_c = 22\;^\circ\text{C}$, $\rho_{\text{real}} = 2.340\text{ kg/m}^3$)
- **Retroproyección:** $\tau_1 = 15{,}81\text{ Pa} \to \tau_{\text{fresco}} = 15{,}64\text{ Pa}$ ($s_{\text{fresco}} = \mathbf{146{,}74\text{ mm}}$).
- **Sugerencia acotada (mezcla fluida):** incorporar **`6,523 kg` de sólidos** compuestos por **`1,662 kg` de cemento** + **`4,861 kg` de arena** seca para bajar los `~4,7 cm` de exceso de cono manteniendo $a/c = 0{,}45$.

### 5. Claves operativas y buenas prácticas de mejora

- **Recuperar trabajabilidad con superplastificante o compensación coordinada en planta:** cuando un pastón resulta más seco de lo previsto, dosificar aditivo conforme a ficha técnica (o compensar agua y cemento juntos en planta) sostiene la resistencia proyectada a 28 días.
- **Evaluar el rediseño de la tanda siguiente ante desvíos altos de fluidez ($> 5\text{ cm}$):** respetar la capacidad útil del tambor y coordinar una nueva formulación con planta prioriza la homogeneidad del material antes que sobrellenar la hormigonera.

---

## 4.4 Control de Obra, Clima Automático, Trayecto `Planta → Obra`, Evaporación de Menzel y Curado

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando termina el llenado y el fratachado de una losa o pavimento, el hormigón queda expuesto al sol, al viento y a la sequedad del aire. Si la superficie pierde agua por evaporación más rápido de lo que sube el agua de exudación desde el interior, la capa superficial se contrae estando todavía plástica y se abre en **fisuras por retracción plástica** en cuestión de horas.

En la subpestaña **`Obra, Clima y Curado`**, la plataforma reúne la planificación real de puesta en obra sobre la **ficha de solo lectura de Ubicación de Obra y Origen/Trayecto `A4`** sincronizada desde **`Proyecto y Obra`** (localidad o dirección de referencia y modalidad de origen, con enlace directo **`Modificar en Proyecto y Obra`**, **sin mapa duplicado ni coordenadas decimales `Lat, Lon` expuestas**):

1. **Consulta meteorológica automática por fecha y hora de colado:** al abrir **`Obra, Clima y Curado`** o modificar la **`Fecha`** u **`Hora`** previstas de colado, se consulta automáticamente el pronóstico horario a **`72 horas`**, la tasa de evaporación de Menzel y el plan de curado (reutilizando una memoria temporal por ubicación, fecha y hora para evitar recargas repetidas). El botón secundario **`↻ Actualizar pronóstico`** queda reservado exclusivamente para forzar una recarga manual.
2. **Sincronización automática del tiempo de tránsito (`Planta → Obra`):** el tiempo de traslado se aplica directamente en segundo plano hacia reología, recepción y optimización sin ningún botón manual (`0 min` en elaboración ***in situ*** con `Etapa A4` nula; o la duración estimada de ruta en **planta elaboradora externa** con capacidad útil del mixer entre `1` y `20 m³`, **`8 m³`** por defecto), emitiendo alertas preventivas si supera **`60 min`** (precaución) o **`90 min`** (límite normativo habitual de descarga).

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### 1. Ecuación de Menzel

$$E = 5 \cdot \left[\max(0,\; T_c + 18)^{2{,}5} - \left(\frac{HR}{100}\right)\max(0,\; T_a + 18)^{2{,}5}\right] \cdot (V + 4) \cdot 10^{-6}\;\left[\text{kg/m}^2/\text{h}\right]$$

donde $T_c$ es la temperatura del hormigón ($^\circ\text{C}$), $T_a$ la temperatura ambiente ($^\circ\text{C}$), $HR \in [0, 100]\;\%$ la humedad relativa y $V \ge 0\;\text{km/h}$ la velocidad del viento. La fórmula acota $\max(0, T + 18)$ bajo $-18\;^\circ\text{C}$ y garantiza siempre $E \ge 0$.

#### 2. Escala de riesgo evaporativo y frecuencia de riego

El nivel de riesgo se define a partir del máximo entre la evaporación actual y la máxima prevista en las próximas `72 h`:

| Tasa de Evaporación $E_{\text{gob}}$ ($\text{kg/m}^2/\text{h}$) | Nivel de Riesgo | Frecuencia Sugerida | Acción Obligatoria en Obra |
| :---: | :--- | :---: | :--- |
| **`<= 0,20`** | Bajo | Cada **`12 h`** (`2` veces/día) | Riego húmedo estándar o lámina plástica |
| **`0,20 – 0,50`** | Moderado | Cada **`8 h`** (`3` veces/día) | Mantener superficie húmeda sin ciclos seco/mojado |
| **`0,50 – 1,00`** | **Precaución / Moderado-alto** | Cada **`6 h`** (`4` veces/día) | Proteger del viento y aplicar neblina húmeda continua |
| **`> 1,00`** | **Crítico (Fisuración plástica)** | Cada **`3 h`** | **Barrera de viento + membrana de curado o manta saturada inmediata** |

#### 3. Duración mínima de curado

- **Cementos de hidratación lenta / adicionados:** `CPP`, `CPF`, `CPE`, `LC3`, puzolánicos y `CEM II-P / III / IV` parten de **`10 días`** base (frente a **`7 días`** para `CPC` / `CPN` en clima templado).
- **Exposición exigente en `CódE-21` (`XS`, `XD`, `XF`, `XA`):** eleva la base a **`10 días`**.
- **Ajustes térmicos e higrométricos acumulados sobre las 72 h pronosticadas:**
  - $T_{\text{prom}} < 10\;^\circ\text{C}$ (clima frío): $\max(\text{base} + 4,\; 14\text{ días})$.
  - $10 \le T_{\text{prom}} < 15\;^\circ\text{C}$, o $T_{\text{prom}} > 25\;^\circ\text{C}$, o $E_{\max} > 0{,}8\text{ kg/m}^2/\text{h}$: $\max(\text{base},\; 10\text{ días})$.
  - $HR_{\text{prom}} < 40\;\%$: suma **`+2 días`** adicionales.
- **Alertas automáticas:** congelamiento ($T < 0\;^\circ\text{C}$), helada temprana ($T < 3\;^\circ\text{C}$, mantas térmicas) y lluvia ($P > 0{,}2\text{ mm}$ y probabilidad $> 30\;\%$).

![Curvas de evaporación de Menzel y días mínimos de curado por cemento y clima](assets/cap04_evaporacion_menzel_curado.png)

![Viñeta: Protección contra la evaporación superficial y prevención de fisuración plástica](assets/vineta_04_evaporacion_menzel.png)

### 3. Paso a paso en la app

1. Abrí la subpestaña **`Obra, Clima y Curado`** y revisá la ficha de solo lectura con la **Ubicación de Obra** y el **Origen / Trayecto `A4`** (sin coordenadas decimales expuestas; el tiempo de tránsito se sincroniza automáticamente y, para cambiar ubicación, modalidad *in situ*/planta externa o capacidad del mixer, usá **`Modificar en Proyecto y Obra`**).
2. Al abrir la subpestaña o ajustar la **`Fecha`** u **`Hora`** previstas de colado, se actualiza automáticamente el pronóstico horario a **`72 h`**, la tasa de evaporación de Menzel y el plan de curado (aprovechando la memoria temporal por ubicación, fecha y hora). Usá **`↻ Actualizar pronóstico`** únicamente si deseás forzar una recarga manual.
3. Leé en **Planificación de Curado** los **`Días sugeridos`**, la **`Frecuencia de riego`**, la **`Tasa de evaporación`** y cualquier alerta horaria de helada, lluvia o tiempo de viaje (`> 60 min` / `> 90 min`).
4. Al iniciar el llenado, hacé clic en **`🚀 Iniciar Producción`** para activar la cuenta regresiva del curado y opcionalmente en **`🔔 Alertas Riego`**.

### 4. Casos prácticos resueltos (Verificados con el motor de cálculo)

1. **Caso 4.4A — Losa en tarde de verano ventosa (`CIRSOC 200-24 / 201-25`, `Q2`, $T_a = 32\;^\circ\text{C}, T_c = 33\;^\circ\text{C}, HR = 28\;\%, V = 30\text{ km/h}$):**
   - Tasa de evaporación $= \mathbf{2{,}3163\text{ kg/m}^2/\text{h}}$ (`> 1,0`, alerta crítica de fisuración plástica).
   - Tanto con **`CPC40`** como con **`LC3`**: la combinación de calor/evaporación elevada (`>= 10 d`) y baja humedad (`HR < 40 %`, `+2 d`) extiende el plan a **`12 días`** con **`Riego crítico continuo (cada 3 horas) o barrera de vapor / membrana de curado`**. *(En clima templado $20\;^\circ\text{C}$, $HR=60\%$, $V=8\text{ km/h}$, `CPC40` pide `7 días` y `LC3` pide `10 días`.)*
2. **Caso 4.4B — Losa invernal en clima patagónico (`CódE-21`, cemento `LC3`, exposición `XF2`, $T_a = 2{,}0\;^\circ\text{C}, T_c = 11{,}0\;^\circ\text{C}, HR = 65\;\%, V = 12\text{ km/h}$):**
   - Tasa de evaporación $= \mathbf{0{,}2693\text{ kg/m}^2/\text{h}}$ (evaporación moderada, riego cada **`8 h`**).
   - Al sumar clima frío ($T_a < 10\;^\circ\text{C}$) con cemento `LC3` y exposición `XF2`, el curado mínimo sube a **`14 días`** y se dispara alerta de **helada temprana (`< 3 °C`: prever mantas térmicas)**.

### 5. Claves operativas y buenas prácticas de mejora

- **Monitorear la evaporación de Menzel incluso en días nublados o templados:** una brisa sostenida (`30 km/h`) con hormigón tibio (`33 °C`) y aire seco (`HR = 28 %`) puede superar el umbral crítico aun sin sol directo; consultar el pronóstico horario permite anticipar mantas o neblina.
- **Extender el curado a `10–14 días` en cementos con adiciones (`LC3`, `CPP`):** acompañar la cinética puzolánica y de arcilla calcinada con mayor hidratación superficial desarrolla una piel más compacta frente a carbonatación y sulfatos.

---

## 4.5 Recepción de Hormigón Fresco en Obra (`IRAM 1666` vs. `CódE-21`)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando llega el motohormigonero a la puerta de la obra, el jefe de obra debe tomar una decisión en minutos antes de autorizar la descarga en bomba o balde: aceptar o rechazar el remito. La subpestaña **`Recepción y Probetas`** incorpora un **interruptor explícito de origen de datos** —**`Mezcla activa del proyecto`** (con clase resistente, asentamiento nominal y $f'_c$ especificada vinculados en solo lectura) frente a **`Hormigón externo / terceros`** (edición libre para auditar remitos o probetas de otra fórmula)— y evalúa objetivamente los cuatro parámetros de aceptación del hormigón fresco:

1. **Asentamiento (Cono de Abrams)** respecto al valor especificado y la norma activa.
2. **Temperatura del hormigón fresco (`IRAM 1893 / ASTM C1064`) y ambiente.**
3. **Tiempo transcurrido desde la carga en planta hasta el fin de descarga (`<= 90 min`).**
4. **Adiciones no autorizadas en obra (`Agua Agregada > 0 L`),** dejando asentado además el calendario automático de rotura de probetas (`+7`, `+14` y `+28 días`).

![Viñeta: Medición de la temperatura del hormigón fresco con sonda digital a pie de camión hormigonero (IRAM 1893 / ASTM C1064) y previsión de curado](assets/vineta_04_temperatura_fresco.jpg)

### 2. El motor matemático y normativo (Nivel Ingeniería)

Los criterios de recepción se bifurcan según el perfil normativo activo:

| Criterio de Recepción | Perfil `CIRSOC 200-24 / 201-25` (`IRAM 1666`) | Perfil `CódE-21` (`UNE-EN 206`) |
| :--- | :--- | :--- |
| **Asentamiento admisible** | Por tolerancia simétrica respecto a $s_{\text{nom}}$:<br>• $s_{\text{nom}} \le 5\text{ cm} \implies \mathbf{\pm 1{,}0\text{ cm}}$<br>• $5 < s_{\text{nom}} \le 10\text{ cm} \implies \mathbf{\pm 2{,}0\text{ cm}}$<br>• $s_{\text{nom}} > 10\text{ cm} \implies \mathbf{\pm 3{,}0\text{ cm}}$ | Por banda cerrada en milímetros según consistencia:<br>• **Seca:** `0–20 mm`<br>• **Plástica:** `20–60 mm`<br>• **Blanda:** `50–100 mm`<br>• **Fluida:** `90–160 mm`<br>• **Líquida:** `150–220 mm` |
| **Temperatura del hormigón ($T_h$)** | **`10,0 °C` a `32,0 °C`** (`T_amb < 5 °C` dispara alerta térmica) | **`5,0 °C` a `35,0 °C`** (`T_amb < 5 °C` dispara alerta térmica) |
| **Tiempo de descarga** | **`<= 90,0 min`** | **`<= 90,0 min`** |
| **Agua agregada en obra (`> 0 L`)** | Emite alerta de alteración de $a/c$; dicta **`CONFORME CON OBSERVACIONES`** si todo lo demás cumple | Ídem: alerta y **`CONFORME CON OBSERVACIONES`** |
| **Regla de Dictamen** | **`NO CONFORME`** si falla asentamiento, temperatura o tiempo; **`CONFORME CON OBSERVACIONES`** si hay agua agregada; **`CONFORME`** si todo cumple | Ídem |

**Validación física automática (bloqueo por inconsistencia física):** asentamiento medido y nominal $\in [0,\, 30]\text{ cm}$, temperatura ambiente $\in [-40,\, 65]\;^\circ\text{C}$, temperatura del hormigón $\in [-20,\, 70]\;^\circ\text{C}$, tiempo de descarga $\in [0,\, 600]\text{ min}$, agua agregada $\in [0,\, 2.000]\text{ L}$ y probetas moldeadas entero $\in [0,\, 50]$.

![Viñeta: Control de consistencia con Cono de Abrams y criterio técnico en recepción de obra](assets/vineta_04_agua_mixer.png)

![Figura 4.1 — Molde troncocónico acotado del Cono de Abrams (100 × 200 × 300 mm, IRAM 1536) y perfiles comparativos de asentamiento normal, cortante y colapsado](assets/cap04_cono_abrams_tipos_asentamiento.svg)

### 3. Paso a paso en la app

1. Al abrir la subpestaña **`Recepción y Probetas`**, elegí el **origen del hormigón**: **`Mezcla activa del proyecto`** (vincula en solo lectura clase resistente, asentamiento nominal y $f'_c$ especificada del diseño activo) o **`Hormigón externo / terceros`** (habilita edición libre de esos nominales).
2. Completá el **N° de Remito**, el **Asentamiento Medido**, las **Temperaturas**, el **Tiempo de descarga** (que puede precargarse desde el tiempo de viaje sugerido del trayecto `Planta → Obra` y editarse libremente con el dato real del remito), el **Agua agregada (si hubo)** y la cantidad de **Probetas moldeadas**.
3. Pulsá **`📋 Evaluar Conformidad de Recepción`** para obtener el dictamen y las fechas exactas a `7`, `14` y `28 días`.
4. Si el asentamiento llegó desviado y necesitás calcular una corrección segura en **`Receta y Pastón Piloto`**, hacé clic en **`➡️ Enviar a Ajuste Reológico`**; para guardar trazabilidad del remito, pulsá **`💾 Registrar Remito en Historial`**.

### 4. Casos prácticos resueltos (Verificados con el motor de cálculo)

Para una fecha de moldeo **`2026-12-16`**, todos los remitos programan automáticamente: **`7 días: 23/12/2026`**, **`14 días: 30/12/2026`** y **`28 días: 13/01/2027`**. Evaluando cuatro remitos reales:

| Remito | Perfil / Clase | Asent. Medido vs. Esp. | $T_h$ (°C) | Tiempo (min) | Agua Obra (L) | **Dictamen Exacto** |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`REM-00412`** | `CIRSOC` / `H-30` | `11,5` vs. `10,0 ± 2,0 cm` | `28,5` | `55` | `0,0` | **`CONFORME`** (`0` alertas) |
| **`REM-00413`** | `CIRSOC` / `H-30` | `11,8` vs. `10,0 ± 2,0 cm` | `30,5` | `72` | **`25,0`** | **`CONFORME CON OBSERVACIONES`** *(alerta por alterar $a/c$)* |
| **`REM-00414`** | `CIRSOC` / `H-30` | **`14,0`** vs. `10,0 ± 2,0 cm` | **`34,0`** | **`105`** | **`40,0`** | **`NO CONFORME`** *(4 alertas simultáneas)* |
| **`ALB-8820`** | `CódE-21` / `HA-30` | `135 mm` (`Fluida: 90–160 mm`) | `26,0` | `50` | `0,0` | **`CONFORME`** (`0` alertas) |

### 5. Claves operativas y buenas prácticas de mejora

- **Registrar de forma coordinada cualquier ajuste de trabajabilidad en recepción:** acordar entre obra, transporte y planta el uso de aditivo antes que agua adicional mantiene la relación $a/c$ estable; si excepcionalmente se adiciona agua (p. ej. `25 L` en `8 m³`, `+3,1 L/m³`), documentarla en el remito (`CONFORME CON OBSERVACIONES`) fortalece la trazabilidad hacia los resultados a 28 días.
- **Estandarizar la preparación del Cono de Abrams:** humedecer el molde y la placa base no absorbente y compactar en 3 capas iguales de 25 golpes asegura mediciones comparables entre planta y obra.

---

## 4.6 Control de Probetas Cilíndricas, Esbeltez, Recorrido y Conformidad de Lote

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Los ensayos de compresión sobre probetas moldeadas durante el colado son la prueba legal de aceptación de la estructura. Pero recibir los certificados de rotura de la prensa hidráulica en kiloNewtons (`kN`) no alcanza: primero tenés que convertir la carga a MPa según la sección real del molde (`100×200 mm`, `150×300 mm` o un testigo calado con distinta relación altura/diámetro $h/d$), luego **descartar cualquier amasada cuyas probetas compañeras difieran demasiado entre sí** (señal de falla de moldeo, refrentado o prensa, no del hormigón), y finalmente aplicar el criterio estadístico del reglamento para decidir si el lote es **`CONFORME`** o **`NO CONFORME`**.

La sección de **Control de Probetas y Conformidad de Lote** dentro de **`Recepción y Probetas`** automatiza toda esa auditoría conforme al marco reglamentario único del proyecto.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### 1. Conversión de carga a tensión y factor de esbeltez ($h/d$)

Dada una probeta cilíndrica de diámetro $d$ ($\text{mm}$), altura $h$ ($\text{mm}$) y carga última $P$ ($\text{kN}$):

$$A_{\text{cil}} = \frac{\pi\, d^2}{4}\;[\text{mm}^2], \qquad \sigma_{\text{bruta}} = \frac{P \cdot 1000}{A_{\text{cil}}}\;[\text{MPa}], \qquad \sigma_{\text{corr}} = \sigma_{\text{bruta}} \cdot f_{\text{esb}}(h/d)$$

La interpolación reglamentaria por esbeltez (`IRAM 1546 / 1551 · ASTM C39 / C42 · UNE-EN 12390-3 / 12504-1`) aplica:
- Para probetas estándar con $1{,}80 \le h/d \le 2{,}20$ (`100×200` y `150×300`): **$f_{\text{esb}} = 1{,}00$**.
- Para testigos cortos con $1{,}00 \le h/d < 1{,}80$: interpola linealmente sobre la tabla $(1{,}00 \to 0{,}87),\; (1{,}25 \to 0{,}93),\; (1{,}50 \to 0{,}96),\; (1{,}75 \to 0{,}98),\; (2{,}00 \to 1{,}00)$.
- Si $h/d < 1{,}00$: bloqueo por inconsistencia física. Si $h/d > 2{,}20$: adopta `1,00` con advertencia técnica.

#### 2. Control de recorrido entre probetas compañeras de una misma amasada

Con $n_{\text{comp}} \ge 2$ probetas ensayadas en la amasada:

$$\text{Recorrido}\;(\%) = \frac{\sigma_{\max} - \sigma_{\min}}{\bar{\sigma}_{\text{amasada}}} \times 100$$

| Reglamento | Límite con `2` probetas | Límite con `>= 3` probetas | Efecto si supera el umbral |
| :--- | :---: | :---: | :--- |
| **`CIRSOC 200-24 / 201-25` (`IRAM 1546`)** | **`<= 15,0 %`** | **`<= 17,0 %`** | Amasada anulada por recorrido (excluida del lote) |
| **`CódE-21` (`UNE-EN 12390-3`)** | **`<= 13,0 %`** | **`<= 20,0 %`** | Amasada anulada por recorrido (excluida del lote) |

#### 3. Criterios de conformidad del lote (sobre las $n_{\text{válidas}}$ amasadas no anuladas)

- **Perfil `CIRSOC 200-24 / 201-25` (`AR`):**
  - **Probetas cilíndricas `10 × 20 cm` (`arts. 6.1.6.1 y 6.1.6.3`):** aplica el factor por **efecto tamaño `0,95`** ($f'_{c,15\times 30} = 0{,}95 \cdot f'_{c,10\times 20}$) y exige un **mínimo de `3` probetas compañeras** por amasada/ensayo (emitiendo advertencia técnica si se ensayan menos de 3).
  - **`Modo 1` (`art. 6.2.3.7.c`, control con producción continua):** cada **media móvil de 3 amasadas consecutivas** $\ge f'_c$; y cada **amasada individual** $\ge f'_c - 3{,}5\text{ MPa}$ cuando **$f'_c \le 35\text{ MPa}$**, o bien **$f'_{ci} \ge 0{,}90\,f'_c$** cuando **$f'_c > 35\text{ MPa}$**. *(Por ejemplo, para un `H-50` el mínimo individual pasa a `0,90 × 50 = 45,0 MPa` en lugar de `46,5 MPa`.)*
  - **`Modo 2` (`art. 6.2.4`, control sin historial estadístico continuo):** cada **media móvil de 3** $\ge f'_c + 5{,}0\text{ MPa}$ y cada **amasada individual** $\ge f'_c$.
- **Perfil `CódE-21` (`ES`):**
  - **Estadístico Caso 3:** exige $n_{\text{válidas}} \ge 2$ y $f_{\text{est}} = K_N \cdot x_1 \ge f_{ck}$, donde $x_1 = \min(\bar{\sigma}_{\text{amasadas}})$ y la tabla normativa de $K_N$ asigna: $N=2 \to 0{,}85$, $3 \to 0{,}88$, $4 \to 0{,}91$, $5 \to 0{,}93$, $6 \to 0{,}94$, $7 \to 0{,}95$, $8 \to 0{,}96$ (`> 8` $\to 0{,}97$, con ajuste manual opcional $\in [0{,}50,\, 1{,}20]$).
  - **Control al 100 %:** para $n_{\text{válidas}} \le 20$ exige $f_{\text{est}} = x_1 \ge f_{ck}$; para $n_{\text{válidas}} > 20$ toma el estadístico de orden $k = \lfloor 0{,}05\, n \rfloor$.

**Validación física automática (bloqueo por inconsistencia física):** resistencia especificada $\in [5,\, 120]\text{ MPa}$, `1..100` amasadas (`1..12` probetas por amasada), carga última $\in (0,\, 10.000]\text{ kN}$, tensión $\in (0,\, 250]\text{ MPa}$ y coherencia entre modo de control y normativa activa.

![Control de probetas cilíndricas, recorrido entre compañeras y conformidad de lote](assets/cap04_control_probetas_conformidad.png)

### 3. Paso a paso en la app

1. En **`Recepción y Probetas`**, desplazate al bloque **`Control de Probetas y Conformidad de Lote`**, confirmá el **Modo de Control** y verificá la **Resistencia especificada $f'_c / f_{ck}$ (MPa)** (vinculada en solo lectura cuando rige **Mezcla activa del proyecto**, o editable en modo **Hormigón externo / terceros**).
2. Cargá las amasadas (`AM-01`, `AM-02`, etc.) seleccionando para cada probeta su molde (`150x300`, `100x200` o `personalizado` con $d$ y $h$) e ingresando la carga de rotura en **`kN`** (admite coma decimal).
3. Pulsá **`Evaluar Conformidad del Lote`** para ver qué amasadas quedan `VÁLIDAS`, cuáles se anulan por dispersión excesiva y el dictamen final del lote; luego podés guardar el registro **`PR-0001`** en el historial.

### 4. Caso práctico resuelto (Verificado con el motor de cálculo)

Evaluamos un lote real **`H-30` ($f'_c = 30{,}0\text{ MPa}$)** con 5 amasadas de control a 28 días:

| Amasada | Probetas (Molde y Cargas) | Tensiones Corregidas (MPa) | Media (MPa) | Recorrido (%) | Límite `CIRSOC` | Estado |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`AM-01`** | 2× `150×300`: `565,0` y `585,0 kN` | `31,97` y `33,10` | **`32,54`** | `3,48 %` | `<= 15,0 %` | **VÁLIDA** |
| **`AM-02`** | 2× `100×200`: `246,0` y `258,0 kN` | `31,32` y `32,85` | **`32,09`** | `4,76 %` | `<= 15,0 %` | **VÁLIDA** |
| **`AM-03`** | 2× `150×300`: `460,0` y `570,0 kN` | `26,03` y `32,26` | `29,14` | **`21,36 %`** | `<= 15,0 %` | **ANULADA** |
| **`AM-04`** | 2× `150×300`: `520,0` y `542,0 kN` | `29,43` y `30,67` | **`30,05`** | `4,14 %` | `<= 15,0 %` | **VÁLIDA** |
| **`AM-05`** | 2× testigo `100×150` ($h/d=1{,}50 \to f=0{,}96$): `265,0` y `275,0 kN` | `32,39` y `33,61` | **`33,00`** | `3,70 %` | `<= 15,0 %` | **VÁLIDA** |

Sobre las **`4` amasadas válidas** (`AM-01`, `AM-02`, `AM-04`, `AM-05`): media global $= 31{,}92\text{ MPa}$, mínimo individual $= 30{,}05\text{ MPa}$, medias móviles de 3 $= [31{,}56;\; 31{,}71]\text{ MPa}$. El contraste normativo es revelador:
- **`CIRSOC 200-24 / 201-25` — `Modo 1`:** **`CONFORME`** (`30,05 >= 26,50 MPa` y `31,56 >= 30,00 MPa`).
- **`CIRSOC 200-24 / 201-25` — `Modo 2`:** **`NO CONFORME`** (la mínima individual cumple `30,05 >= 30,00`, pero la media móvil `31,56 < 35,00 MPa`).
- **`CódE-21` — `Estadístico Caso 3`:** **`NO CONFORME`** ($K_4 \cdot x_1 = 0{,}91 \times 30{,}05 = \mathbf{27{,}34\text{ MPa}} < 30{,}00\text{ MPa}$).

### 5. Claves operativas y buenas prácticas de mejora

- **Aplicar el criterio de exclusión ante recorridos elevados entre probetas compañeras:** cuando una amasada supera la dispersión normativa (como `AM-03` con `21 %`), revisarla y apartarla conforme al reglamento preserva la representatividad estadística del lote e invita a verificar refrentado y centrado en prensa.
- **Aplicar el factor de corrección por esbeltez en testigos cortos ($h/d < 1{,}80$):** multiplicar la tensión bruta por el factor normativo (ej. `0,96` para $h/d = 1{,}50$ en `AM-05`) permite comparar testigos con cilindros estándar sobre una base rigurosa.

---

## 4.7 Historial de Obra, Archivo de Respaldo Local y Reporte Imprimible de Control de Obra

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Los remitos de hormigón fresco, los ajustes reológicos, los planes de curado y los resultados de probetas no pueden quedar atrapados en una captura efímera de pantalla: son la documentación legal de calidad de la obra y, al mismo tiempo, la materia prima real que alimenta la calibración estadística en **`Optimización y Carbono`**.

Todos los registros de producción se unifican dentro del mismo proyecto colaborativo, con respaldo portátil integrado en el historial y salida imprimible sin exigir registro previo.

### 2. Organización del historial y respaldo portátil

1. **Códigos trazables por tipo de ensayo:** cada registro recibe un prefijo identificador único dentro del proyecto:
   - **Recepción de hormigón fresco** $\to$ código `HF-0001`
   - **Control de probetas** $\to$ código `PR-0001`
   - **Ajuste reológico** $\to$ código `REO-0001`
   - **Plan de curado** $\to$ código `CUR-0001`
   - Funciona **sin conexión en tu equipo**, **sincroniza en la nube al iniciar sesión** y admite trabajo en equipo por roles (propietario, editor o lector). Los remitos de campañas previas se conservan trazables sin pérdidas.

2. **Archivo de respaldo local seguro:**
   - Admite un **archivo de respaldo local** de hasta **`5 MB`**, verifica la integridad del formato y fusiona los registros importados **sin sobrescribir duplicados** existentes.

3. **Reporte Imprimible de Control de Obra:**
   - Disponible sin exigir registro desde el **botón único y contextual de impresión A4** del encabezado, consolidando:
     - Encabezado de obra, norma activa, clase resistente y volumen del pastón.
     - Tabla completa de **Recepción de Hormigón Fresco**.
     - Resumen y tabla de **Control de Probetas y Conformidad**.
     - **Plan de Curado / Evaporación de Menzel** y **Último Ajuste Reológico** (si existen).

### 3. Paso a paso en la app

1. Guardá cada ensayo relevante desde sus respectivas subpestañas (`Registrar Remito en Historial`, `Validar y Re-escalar` o `Guardar Lote de Probetas`).
2. Para compartir o archivar copias locales, usá las opciones integradas de **exportar e importar archivo de respaldo local** dentro del historial.
3. Si trabajaste sin conexión y luego iniciaste sesión, pulsá **`Sincronizar registros de producción con mi cuenta`** en la barra superior de sincronización.
4. Para emitir el informe integral del frente de obra en PDF o papel, pulsá el **botón contextual de impresión A4** del encabezado.

### 4. Caso práctico resuelto (Trazabilidad completa de obra)

Cuando un laboratorio registra en la misma jornada el remito `REM-00412` (`HF-0001`, `CONFORME`), el ajuste piloto re-escalado a `413,78 kg/m³` (`REO-0001`), el plan de curado de verano a `12 días` (`CUR-0001`) y las 5 amasadas a 28 días (`PR-0001`, `CONFORME Modo 1`):
- El **archivo de respaldo local** empaqueta los `4` tipos de registro conservando sus códigos, fechas de colado, datos de entrada, resultados y advertencias técnicas.
- Al pulsar el **botón contextual de impresión A4**, se arma un único documento consolidado con las 4 secciones y dictámenes oficiales sin alterar tus registros guardados ni exigir inicio de sesión.

### 5. Claves operativas y buenas prácticas de mejora

- **Archivar de manera integrada remitos (`HF`), ajustes reológicos (`REO`) y probetas (`PR`):** vincular la fórmula real despachada (cemento y relación $a/c$ final) con las roturas obtenidas enriquece la calibración `OLS` en **`Optimización y Carbono`** y facilita la mejora continua de planta.
- **Gestionar los archivos de respaldo local exclusivamente desde los botones integrados en el historial:** exportar e importar mediante la interfaz mantiene intactos el formato y la verificación de integridad del archivo.

---

## 4.8 Control de Planta, Obra y Vida Útil (`CIRSOC 200-24` Cap. 4, 6, 7 y 8)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Bajo perfil **`AR`** (`CIRSOC 200-24 / 201-25`), la cuarta subpestaña **`Planta, Testigos, Madurez y Vida Útil`** (oculta dinámicamente en `ES` y `US`) agrupa dos bloques específicos para la gestión integral de planta elaboradora, obra y proyecto durable a `50` o `100 años`:

1. **Control de Planta, Lotes, Testigos y Madurez (`Cap. 4 y 6`):** audita la precisión de las balanzas de planta por pastón (**prealimentando los nominales desde la mezcla activa** cuando rige mezcla del proyecto), verifica las dimensiones máximas del lote (**sincronizadas por defecto con el modo de control elegido en probetas**, con edición independiente), corrige el desvío estándar cuando tenés entre `15` y `29` ensayos previos, evalúa **testigos calados** si un lote dio no conforme y acumula la **madurez térmica** para habilitar desencofrados o tesados tempranos.
2. **Curado, Desencofrado y Recubrimientos / Vida Útil 50–100 años (`Cap. 4, 7 y 8`):** determina los días mínimos de curado húmedo continuo según cemento y categoría, las horas/días mínimos de remoción de encofrados laterales y puntales, los recubrimientos efectivos tabulares para `50` o `100 años` y el cálculo prestacional por **carbonatación** ($R_{nom} = R_{ef} + \Delta r$).

### 2. El modelo matemático y normativo (Nivel Ingeniería)

De acuerdo con los capítulos 4, 6, 7 y 8 del **`CIRSOC 200-24`**:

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

#### C. Verificación por testigos (`art. 6.4.3`) y Madurez Nurse-Saul (`art. 6.3.3` · `ASTM C1074`)

- **Testigos calados ante lote no conforme:** el sector ensayado (recomendado mínimo 3 testigos) resulta **`CONFORME`** si y solo si cumple ambas condiciones simultáneamente:
  $$f'_{ci} \ge 0{,}75\,f'_c\quad (\forall\text{ testigo individual}) \qquad \text{y} \qquad \bar{f}'_{cm} \ge 0{,}85\,f'_c\quad (\text{media del sector})$$
- **Función de Madurez Nurse-Saul (`T₀ = -10 °C`):** integra la historia temperatura-tiempo real de la estructura en `°C·h` o `°C·día`:
  $$M(t) = \sum_{i} \max\!\bigl(0,\; T_i + 10\bigr)\,\Delta t_i$$
  *(Si algún tramo registra $T_i \le -10^\circ\text{C}$, la hidratación se asume detenida con aporte nulo y el motor emite alerta).*

![Figura 4.2 — Curva de evolución de resistencia a edades tempranas (7 d = 0,70; 14 d = 0,88; 28 d = 1,00), índice de madurez Nurse-Saul (ASTM C1074) y control de temperatura del hormigón fresco (IRAM 1893 / ASTM C1064)](assets/cap04_madurez_edades_tempranas.svg)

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

#### E. Recubrimientos efectivos (`Tablas 8.3–8.5`), Carbonatación (`art. 2.2.13` y `Tabla 2.7`) y Vida Útil (`IRAM 1887`)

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

1. En un proyecto bajo perfil **`AR`**, abrí la subpestaña **`Planta, Testigos, Madurez y Vida Útil`** dentro de **`Producción y Curado`**.
2. Verificá los nominales de balanza prealimentados desde la mezcla activa y cargá los valores medidos para auditar **Tabla 4.7**; elegí modo (sincronizado por defecto con probetas, editable de forma independiente), elemento y $n$ ensayos para interpolar $s_n$, o ingresá testigos e intervalos $(T_i, \Delta t_i)$ para obtener $M$.
3. Abrí la segunda tarjeta colapsable para consultar los plazos mínimos de curado y desencofrado, y verificá el $R_{nom}$ gobernante a `50` o `100 años` combinando **Tablas 8.3–8.5** y carbonatación prestacional.

### 4. Casos prácticos resueltos (Verificados según `CIRSOC 200-24`)

- **Caso 4.8A — Ajuste de $s_n$, Testigos y Madurez (`Cap. 4 y 6`):**
  - **Desvío estándar con `n = 18` ensayos y $s_n = 3{,}50\text{ MPa}$:** interpolación entre `(15 → 1,16)` y `(20 → 1,08)` resulta $k = \mathbf{1{,}112} \implies s_{n,\text{ajustado}} = 1{,}112 \times 3{,}50 = \mathbf{3{,}892\text{ MPa}}$.
  - **Testigos en lote `H-30` (`[26,0; 27,0; 25,5] MPa`):** mínimo individual $= \mathbf{25{,}50\text{ MPa}} \ge 0{,}75 \times 30 = 22{,}50\text{ MPa}$ y media $= \mathbf{26{,}17\text{ MPa}} \ge 0{,}85 \times 30 = 25{,}50\text{ MPa} \implies$ **`CONFORME`**.
  - **Madurez Nurse-Saul en 3 jornadas (`22 °C`, `18 °C`, `20 °C` de `24 h` c/u):** $(32 + 28 + 30)\times 24 = \mathbf{2.160\text{ }^\circ\text{C}\cdot\text{h}}$ (**`90,0 °C·día`**).
- **Caso 4.8B — Recubrimiento efectivo y carbonatación a `100 años` (`Cap. 2 y 8`):**
  - **Viga/columna in situ no pretensada expuesta al suelo o intemperie**, $d_b = 16\text{ mm}$, vida útil $t = 100\text{ años}$: **Tabla 8.3** exige $R_{ef,\text{tab}} = \mathbf{50\text{ mm}}$.
  - **Verificación por carbonatación:** exposición `A2`, hormigón `H-30` ($\Phi = \mathbf{1{,}00}$), $K_n = 2{,}80\text{ mm/año}^{0{,}5}$, in situ con control ($\Delta r = \mathbf{5\text{ mm}}$):
    $$R_{ef,\text{carb}} = 1{,}00 \times 2{,}80 \times \sqrt{100} = \mathbf{28{,}0\text{ mm}}, \qquad R_{nom,\text{carb}} = 28{,}0 + 5 = \mathbf{33{,}0\text{ mm}}$$
    Gobierna la exigencia tabular ($50\text{ mm} > 28\text{ mm}$), definiendo un **recubrimiento nominal de plano $= 50 + 5 = \mathbf{55{,}0\text{ mm}}$**.

### 5. Claves operativas y buenas prácticas de mejora

- **Auditar periódicamente las tolerancias `± 1 %` en balanzas de cemento y agua:** especialmente en hormigones de alta resistencia, un control fino de pesaje sostiene la estabilidad de $a/c$ y la uniformidad entre lotes.
- **Documentar en planos el recubrimiento nominal ($R_{nom} = R_{ef} + \Delta r$):** sumar explícitamente la tolerancia de ejecución (`+5` o `+10 mm`) al recubrimiento efectivo facilita la colocación de separadores en obra y resguarda la vida útil proyectada.
