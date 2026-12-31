# Capítulo 6 — Apéndices de Consulta Rápida, Cotas Físicas, Equivalencias Normativas y Glosario Técnico

**Alcance en la aplicación:** Transversal a los seis módulos (`Proyecto y Obra`, `Estudio de Suelos`, `Laboratorio de Áridos`, `Laboratorio de Hormigón`, `Producción y Curado` y `Optimización y Carbono BETA`)  
**Propósito editorial:** Manual de consulta rápida para mesón de laboratorio, planta elaboradora, dirección de obra y auditoría técnica de memorias de cálculo.

> [!NOTE]
> Este capítulo condensa en tablas verificadas contra los procedimientos vigentes de **HormigónIA** todos los criterios de **validación física automática** y **bloqueo por inconsistencia física**, las diferencias normativas entre **Argentina (`CIRSOC 200-24 / 201-25` + `CIRSOC 401` + `IRAM`)**, **España/Europa (`Código Estructural E-21` + `UNE-EN` + `CTE`)** y **EE. UU./Internacional (`ACI 318` + `ASTM` + `IBC 1806.2`)**, la trazabilidad numérica completa del caso transversal `H-30 / Q2` y el glosario unificado de variables del curso.

---

## Criterios de Validación Física y Alertas Técnicas

Todos los cálculos de HormigónIA verifican automáticamente que las magnitudes ingresadas sean numéricas, coherentes y estén dentro de rangos físicos reales antes de emitir un resultado, devolviendo siempre uno de tres estados claros:

| Estado Visual | Categoría | Significado en Laboratorio / Obra | Acción esperada del Operador |
| :-: | :--- | :--- | :--- |
| **Verde** | **Validación física aprobada** | Los datos respetan las leyes físicas de conservación y las exigencias del perfil normativo elegido. | Continuar flujo, guardar en historial o imprimir reporte. |
| **Ámbar** | **Advertencia técnica** | El ensayo o cálculo es **físicamente válido**, pero alcanza un umbral de precaución, rango referencial o ajuste automático de exposición. | Leer el aviso en ámbar; evaluar ensayo adicional, ajuste de obra o validación piloto (p. ej. estimación referencial con `LC3`, `EA 70–75 %`, Menzel `> 0,5`). |
| **Rojo** | **Bloqueo por inconsistencia física** | Los datos contradicen una relación física, geométrica, termodinámica o normativa base. El cálculo se detiene por seguridad. | Revisar tara, unidades (`kg/m³` vs. `%`, `L` vs. `m³`), pesadas, o separar clases normativas incompatibles. |

---

## 6.1 Tabla Maestra de Cotas Físicas y Validación Automática

Las tablas siguientes resumen las cotas numéricas y bloqueos físicos aplicados por HormigónIA (incluyendo la validación de coordenadas geográficas y capacidad de mixer definidas en **`Proyecto y Obra`**) para resguardar la consistencia técnica de cada cálculo y ofrecer alertas claras en pantalla.

### 6.1.1 Módulo `Estudio de Suelos`

| Módulo / Ensayo | Invariante o Variable | Condición de Bloqueo por Inconsistencia Física | Motivo Físico, Geotécnico o Numérico |
| :--- | :--- | :--- | :--- |
| Clasificación CTE | Espesor de relleno antrópico | `< 0` o `> 1.000 m` | No existen espesores negativos; cota superior acota confusiones de unidad (`mm` por `m`). |
| Clasificación CTE | Pendiente y pH | Pendiente $\notin [0,\, 90]^\circ$; $\text{pH} \notin [0,\, 14]$ | Rango trigonométrico de talud y escala química ácido-base. |
| Propiedades físicas | Geometría y volumen total | $D \le 0$ o $h \le 0$; $V_t \notin (0{,}1;\, 10^6]\text{ cm}^3$ | Un cuerpo de ensayo sin volumen positivo anula $\gamma_d$ y $n$. |
| Propiedades físicas | Densidad de partículas ($\gamma_s$) | $\gamma_s \notin [1{,}0;\, 5{,}5]\text{ g/cm}^3$ | Fuera del espectro mineralógico realista (emite advertencia técnica si $\notin [2{,}65;\, 2{,}90]$). |
| Propiedades físicas | Volumen de sólidos vs. total | **$V_s > V_t$** | Los sólidos nunca pueden ocupar más volumen que la probeta entera ($n < 0\%$). |
| Propiedades físicas | Masa total húmeda vs. seca | **$P_t < P_s$** | Un suelo con agua ($w \ge 0$) nunca pesa menos que sus sólidos secos. |
| Propiedades físicas | Grado de saturación ($S_r$) | **$S_r > 100\%$** ($V_w > V_p$) | El volumen de agua en poros no puede exceder el volumen total de vacíos disponibles. |
| Atterberg | Golpes y humedades | $N \notin [1,\, 500]$; $w_{\text{nat}}, LL, LP \notin (0,\, 500]\%$ | Mantiene la regresión logarítmica dentro de un dominio numérico estable y de escala física real. |
| Atterberg | Coherencia de consistencia (`LP > LL`) | **Advertencia orientativa** (no bloqueo) | Se informa al operador para revisar los ensayos o decidir si conservar la carga; adopta $IP = 0\,\%$ (no plástico) de forma orientativa. |
| Granulometría | Aberturas y curva pasante | Abertura $\notin (0,\, 500]\text{ mm}$; `% pasante` $\notin [0,\, 100]\%$; **advertencia orientativa** ante curva no monotónica o $D_{10} > D_{30} > D_{60}$ | Permite que el operador evalúe la validez del tamizado y decida si conservar la carga; bloquea únicamente valores fuera de rango físico. |
| Granulometría | Balance gravimétrico | $\sum M_{\text{retenidos}} > M_{\text{total}}$ | La suma de fracciones retenidas en tamices no puede superar la muestra seca inicial. |
| Reconocimiento CTE | Categorías CTE y superficie | Grupo $\notin \{T1, T2, T3\}$; tipo $\notin \{C0..C4\}$; área $\notin (0,\, 10^6]\text{ m}^2$; prof. $\notin (0,\, 200]\text{ m}$ | Garantiza correspondencia exacta con el Cuadro 3.1–3.4 del `CTE DB-SE-C`. |
| SPT | Profundidad y tramos | $z \notin [0,\, 300]\text{ m}$; $N_{0\text{-}15}, N_{15\text{-}30}, N_{30\text{-}45} \notin [0,\, 200]$ golpes (`1..200` lecturas) | Evita lecturas negativas o desmedidas de hinca en campo. |
| Proctor | Molde, puntos y ramas | Molde $\notin [100,\, 20.000]\text{ cm}^3$; $\gamma_s \notin [1{,}2;\, 5{,}5]$; $w \notin [0,\, 150]\%$; `< 3` puntos o falta de concavidad ($a \ge 0$ sin rama seca/húmeda) | Una parábola convexa o con `< 3` puntos no define un máximo $\gamma_{d,\max}$ físico. |
| Proctor | **Barrera termodinámica `ZAV`** | **$\gamma_d > \frac{\gamma_s}{1 + (w/100)\,\gamma_s}$** (tanto en puntos como en $\gamma_{d,\max}$) | Ningún suelo compactado supera la curva de saturación $100\%$ ($S_r > 100\%$ indica revisar la tara, el descuento del collarín o la calibración del molde). |

### 6.1.2 Módulo `Laboratorio de Áridos`

| Módulo / Ensayo | Invariante o Variable | Condición de Bloqueo por Inconsistencia Física | Motivo Físico, Mecánico o Matemático |
| :--- | :--- | :--- | :--- |
| Densidades | Rangos de densidad | $\rho_{\text{conj}} \notin [0{,}05;\, 6{,}0]\text{ kg/dm}^3$; $\rho_{\text{rel}} \notin [0{,}10;\, 6{,}5]\text{ g/cm}^3$ | Cubre desde áridos ultralivianos (EPS/pómez) hasta baritina/magnetita pesada. |
| Densidades | Pesadas y picnómetro | $M_{\text{lleno}} \le M_{\text{rec}}$; $V_{\text{fin}} \le V_{\text{ini}}$ | El recipiente lleno debe pesar más que su tara y el árido debe desplazar agua positiva. |
| Densidades | **Invariante de empaquetamiento** | **$\rho_{\text{conj}} > \rho_{\text{rel}}$** o oquedad $\ge 99{,}5\%$ | La densidad aparente con huecos nunca supera la densidad real de la roca maciza ($O < 0\%$). |
| Humedad / SSS | Secado en estufa | $M_{\text{secado}} \le M_{\text{tara}}$; **$M_{\text{húmedo}} < M_{\text{secado}}$**; **$M_{\text{SSS}} < M_{\text{seco,estufa}}$** | Secar en estufa elimina agua, nunca agrega masa; un árido `SSS` tiene poros llenos. |
| Mecánica | Los Ángeles, Lajas y Forma | `LA`: $M_{\text{fin}} > M_{\text{ini}}$; `Lajas`: $M_{\text{pasa barras}} > M_{\text{total}}$; Pie de Rey: lista vacía o $L_i \le 0$; Sanidad: $> 100\%$ | El desgaste y el tamizado de ranuras solo conservan fracción $\le 100\%$ de la masa inicial. |
| Química | Finos, `EA` y `RAS` | Finos: $M_{\text{olla}} > M_{\text{muestra}}$; **`EA`**: **$h_{\text{arena}} > h_{\text{arcilla}}$** ($h_{\text{arcilla}} \notin (0,\, 1000]\text{ mm}$); mineralogía `RAS` no válida | El floculante suspende arcilla por encima de la arena sedimentada ($h_{\text{arcilla}} \ge h_{\text{arena}}$). |
| Combinación Fuller | Combinación 2–4 áridos | `< 2` o `> 4` áridos; $D_{\text{Fuller}} \notin [1,\, 500]\text{ mm}$; masa total $= 0\text{ g}$; **`MG` idénticos** entre fracciones | Con dos áridos de igual Módulo Granulométrico no existe combinación única diferenciada. |
| Iteraciones | Réplicas estadísticas | `1..50` iteraciones; estimador fuera de *Media, Mediana, Recortada, Conservador, Último* | Garantiza consolidación estadística reproducible por lote. |

### 6.1.3 Módulo `Laboratorio de Hormigón`

| Módulo / Ensayo | Invariante o Variable | Condición de Bloqueo por Inconsistencia Física | Motivo Normativo o de Cierre Volumétrico |
| :--- | :--- | :--- | :--- |
| Dosificación | **Aislamiento normativo** | Mezcla de clases `CIRSOC 200-24 / 201-25` con `CódE-21 / UNE` (o viceversa) | Impide mezclar requisitos de durabilidad, cementos y recubrimientos incompatibles. |
| Dosificación | Series granulométricas | Cantidad de áridos $\notin \{2,3,4\}$; aberturas $\le 0$; porcentajes $\notin [0, 100]$; curva incompleta respecto de la serie | Evita desalineaciones de tamiz y errores de `MF` al cambiar entre `ASTM/IRAM` y `UNE/ISO`. |
| Dosificación | Relación $a/c$ y aire | $a/c \notin [0{,}20;\, 1{,}20]$; aire $\notin [0,\, 25]\%$; parámetro $A$ de Bolomey $\notin [0,\, 50]$ | Protege el cierre de volúmenes absolutos y la ley de Abrams. |
| Dosificación | Densidades y aporte | Cemento: densidad $\notin [800,\, 2500]\text{ kg/m}^3$, aporte $\notin [0{,}25;\, 0{,}85]$; áridos: densidad $\notin [100,\, 5000]\text{ kg/m}^3$, aporte $\notin [0{,}20;\, 1{,}00]$ | Evita valores nulos o irreales y admite desde livianos (EPS/pómez) hasta pesados. |
| Dosificación | Volumen y unidad explícita | Volumen $\notin (0,\, 100.000]$; unidad distinta de **`L`** o **`m³`** | Elimina ambigüedad entre pastón de laboratorio (`80 L`) y mixer de obra (`12 m³`). |
| Dosificación | Aditivos químicos | Más de `25` aditivos; dosis $\notin [0,\, 50]$; densidad $\notin (0,\, 10]$; reducción de agua $\notin [0,\, 45]\%$ | Asegura un cálculo exacto del volumen absoluto de aditivos. |

### 6.1.4 Módulo `Producción y Curado`

| Módulo / Ensayo | Invariante o Variable | Condición de Bloqueo por Inconsistencia Física | Motivo Reológico, Térmico o Estadístico |
| :--- | :--- | :--- | :--- |
| Reología | Dosaje base y $a/c$ | Cemento $\notin [50,\, 1000]\text{ kg/m}^3$; agua $\notin [60,\, 380]\text{ L/m}^3$; **$a/c$** $\notin [0{,}15;\, 1{,}50]$ | Mantiene la curva reológica dentro del rango físico del hormigón fresco. |
| Reología | Pastón, densidad y aire | Volumen de pastón $\notin [1,\, 50.000]\text{ L}$; densidad real $\notin [500,\, 4500]\text{ kg/m}^3$; aire $\notin [0,\, 25)\%$; $T_c \le -273{,}15\;^\circ\text{C}$ | Protege el cálculo de densidad libre de aire $T = \rho_{\text{teór}}/(1 - f_{\text{aire}})$ y la ley de Arrhenius. |
| Ajuste piloto | **Guardas de corrección piloto** | **$\Delta W > 0{,}50 \cdot V_{\text{piloto}}$**, $\Delta C$ o $\Delta\text{Arena}$ desproporcionados, o **$a/c_{\text{final}} \notin [0{,}15;\, 1{,}50]$** | Detiene correcciones físicamente inviables o que transformen la mezcla en agua libre. |
| Clima, trayecto y curado | Ubicación, mixer y meteorología | Latitud $\notin [-90,\, 90]$; longitud $\notin [-180,\, 180]$; capacidad de mixer $\notin [1,\, 20]\text{ m}^3$; $HR \notin [0,\, 100]\%$; viento $\notin [0,\, 200]\text{ km/h}$; fecha/hora mal formateada | Valida las coordenadas de obra/planta y la fecha y hora previstas de colado antes de calcular Menzel, ruta de viaje y pronóstico horario. |
| Recepción | Remito en pie de obra | Asentamiento $\notin [0,\, 30]\text{ cm}$; tiempo de descarga $\notin [0,\, 600]\text{ min}$; agua añadida $\notin [0,\, 2000]\text{ L}$; probetas $\notin [0,\, 50]$ | Garantiza un registro trazable compatible con `IRAM 1666` y `CódE-21`. |
| Probetas | **Esbeltez y modo de control** | **$h / d < 1{,}00$**; $f'_c$ especificada $\notin [5,\, 120]\text{ MPa}$; factor $K_N$ manual $\notin [0{,}50;\, 1{,}20]$; **cruce de modo de control con norma** | Probetas chatas ($h/d < 1{,}00$) no poseen tabla normativa de corrección; evita mezclar `Modo 1` con `CódE-21`. |

### 6.1.5 Módulo `Optimización y Carbono (BETA)`

| Módulo / Ensayo | Invariante o Variable | Condición de Bloqueo o Advertencia Técnica | Motivo Ambiental, Estadístico o de Dominio |
| :--- | :--- | :--- | :--- |
| Huella de carbono | Cemento, resistencia y `CUSTOM` | Cemento $\notin [50,\, 1000]\text{ kg/m}^3$; resistencia $\notin [5,\, 150]\text{ MPa}$; cemento personalizado sin factor $\in (0,\, 2{,}5]$; huella real de planta $\notin (0,\, 1500]$ | Impide asignar emisión cero cuando se elige cemento personalizado sin declarar su ficha. |
| Predictor | Dominio físico y Abrams | Agua $\notin [60,\, 380]\text{ kg/m}^3$; edad $\notin [1,\, 365]\text{ d}$; **$(a/b)_{\text{ef}} \notin [0{,}15;\, 1{,}50]$**; **$f'_{cm,28} > 180\text{ MPa}$**; $K_{\text{obra}} \notin [20,\, 500]$; $b_{\text{obra}} \notin [0{,}5;\, 6{,}0]$ | Mantiene la ley exponencial y las predicciones dentro del hormigón estructural real. |
| Predictor | **Dominio experimental ML (Yeh / UCI)** | **Advertencia técnica:** uso de `LC3` o humo de sílice $> 0$ activa modo **`Solo referencial`**; valores fuera del rango observado reducen la confiabilidad hasta `0,05` | Evita extrapolar sin aviso un modelo que no fue entrenado con arcilla calcinada ni microsílice. |
| Optimización Pareto | Objetivo y pesos `TOPSIS` | Resistencia objetivo $\notin [5,\, 100]\text{ MPa}$; adición máx. $\notin [0,\, 60]\%$ (tope `20 %` en `CódE-21`); **suma de pesos `TOPSIS` $\le 10^{-6}$** | Sin al menos un peso positivo no es posible ordenar el frente óptimo de soluciones. |
| Calibración | Rangos y **anti-sobreajuste** | `1..500` muestras, $a/c \in (0,\, 1{,}5]$, $f'_{cm,28} \in (0,\, 150]\text{ MPa}$, regularización $\lambda \in [0,\, 10]$. **No calibra si:** **$n < 5$**, **$< 2$ valores de $a/c$**, **$\Delta(a/c) < 0{,}01$**, o **$\hat{b}_{\text{obra}} \le 0$** | Impide ajustar rectas ficticias sobre `1–4` puntos o con pendiente invertida ($a/c$ mayor dando mayor resistencia). |

---

## 6.2 Cuadro Comparativo Normativo Tri-Norma (`AR`: `CIRSOC 200-24 / 201-25` · `ES`: `CódE-21 / CTE` · `US`: `ACI 318 / ASTM / IBC`)

Bajo el principio **Un Proyecto = Un Único Marco Reglamentario Coherente**, cada obra opera de punta a punta bajo un único perfil (`AR`, `ES` o `US`) definido en **`Proyecto y Obra`**, manteniendo estrictamente aisladas sus tablas, series de tamices y verificaciones. Las tablas siguientes resumen sus parámetros exactos tal como los aplica la plataforma.

### 6.2.1 Matriz General de Diseño, Granulometría, Producción y Control

| Criterio Técnico | Perfil Argentina (`CIRSOC 200-24 / 201-25` · `CIRSOC 401` · `IRAM`) | Perfil España / Europa (`CódE-21 / UNE-EN / CTE`) | Perfil EE. UU. / Int. (`ACI 318 / ASTM / IBC 1806.2`) |
| :--- | :--- | :--- | :--- |
| **Volumen base de diseño por $1\text{ m}^3$** | **`1.000,0 L/m³`** (volumen absoluto exacto) | **`1.000,0 L/m³`** (volumen absoluto exacto, con aire descontado explícitamente) | **`1.000,0 L/m³`** (`ACI 211.1`, SI + equivalencia `psi`) |
| **Tamiz de corte de finos (Áridos / Suelos)** | **`N° 200` (`0,075 mm`)** (`IRAM 1501 / ASTM E11`) | **`0,063 mm`** en Áridos (`UNE-EN 933-2`); **`0,080 mm`** en clasificación de Suelos (`UNE 103101` clásica / `CTE`), admitiendo además el tamiz **`0,063 mm`** (`UNE-EN ISO 17892-4`) | **`N° 200` (`0,075 mm`)** (`ASTM C33 / E11`) |
| **Serie de tamices para Módulo de Finura (`MF`)** | `75 · 37,5 · 19 · 9,5 · 4,75 · 2,36 · 1,18 · 0,6 · 0,3 · 0,15 mm` | `63 · 31,5 · 16 · 8 · 4 · 2 · 1 · 0,5 · 0,25 · 0,125 mm` | `75 · 37,5 · 19 · 9,5 · 4,75 · 2,36 · 1,18 · 0,6 · 0,3 · 0,15 mm` |
| **Cementos y topes de ligante / finos** | `IRAM 50000` (`CPN, CPF, CPC, CPE, CPP, CAH`) + `LC3`; mín. **`280 kg/m³`** armado/pretensado (**`380 kg/m³`** en `Q3/Q4`); techo térmico **`465 kg/m³`** (`art. 2.1.5`); pulverulentos `< 300 µm` Tabla 4.4 (`350–480 kg/m³`) | `UNE-EN 197-1` (`CEM I–V`); **cemento máx. `500 kg/m³`**; **aditivos $\le 5\%$**; **adiciones $\le 20\%$**; **humo de sílice $\le 10\%$** | `ASTM C150 / C595` (`Type I/II, IL, IS, IP`); sin mínimo global único en tabla general (control por durabilidad `ACI 318` cap. 19 y trabajabilidad `ACI 211.1`) |
| **Ventana térmica de recepción** | **`10,0 °C` a `32,0 °C`** (`35 °C` si menor dim. $\le 30\text{ cm}$, `art. 5.2.2.1`) | **`5,0 °C` a `35,0 °C`** (`UNE-EN 206` / `CódE-21`) | **`10,0 °C` a `32,0 °C`** ref. (`ASTM C94` / `ACI 305R–306R`) |
| **Tiempo límite de descarga** | **`90 min`** (alerta por fraguado inicial si $> 90\text{ min}$) | **`90 min`** (idéntico límite normativo máximo) | **`90 min`** o `300` rev. de tambor (`ASTM C94`) |
| **Evaluación de asentamiento en remito** | **`IRAM 1666`** / Tablas 4.1–4.2 por tolerancia centrada:<br/>• $s_{\text{nom}} \le 5\text{ cm}$: **`±1,0 cm`**<br/>• $5 < s_{\text{nom}} \le 10\text{ cm}$: **`±2,0 cm`**<br/>• $s_{\text{nom}} > 10\text{ cm}$: **`±3,0 cm`** | **Clases de consistencia (`UNE-EN 206`):**<br/>• `Seca`: **`0–20 mm`**<br/>• `Plástica`: **`20–60 mm`**<br/>• `Blanda`: **`50–100 mm`**<br/>• `Fluida`: **`90–160 mm`**<br/>• `Líquida`: **`150–220 mm`** | **`ASTM C94 / C143`:** tolerancia **`±25 mm`** ($s \le 50\text{ mm}$), **`±38 mm`** ($50 < s \le 100\text{ mm}$), **`±63 mm`** ($s > 100\text{ mm}$) |
| **Probetas y recorrido entre compañeras** | **`IRAM 1546`:** **`<= 15,0 %`** (2 prob.) · **`<= 17,0 %`** (3 prob.). Probetas **`10×20 cm`: factor `0,95`** y mín. **`3`** compañeras (`arts. 6.1.6.1 / 6.1.6.3`) | **`UNE-EN 12390-3`:** **`<= 13,0 %`** (2 prob.) · **`<= 20,0 %`** (3 prob.) | **`ASTM C39`:** cilindros `150×300` o `100×200 mm` (mín. 3 para `100×200` / 2 para `150×300`); rango típico `<= 8,0–9,5 %` entre 2/3 compañeras |
| **Conformidad estadística de lote y testigos** | **`MODO_1` (`art. 6.2.3.7.c`):** $\bar{x}_3 \ge f'_c$ y $x_{\min} \ge f'_c - 3{,}5$ ($f'_c \le 35\text{ MPa}$) o **`>= 0,90 f'c`** ($f'_c > 35\text{ MPa}$)<br/>**`MODO_2` (`art. 6.2.4`):** $\bar{x}_3 \ge f'_c + 5{,}0$ y $x_{\min} \ge f'_c$<br/>**Testigos (`art. 6.4.3`):** $\ge 0{,}75\,f'_c$ ind. y $\ge 0{,}85\,f'_c$ media | **`ESTADISTICO_CASO_3`:** $K_N \cdot x_{(1)} \ge f_{ck}$ (`K_N` de `0,85` para $N=2$ a `0,97` para $N \ge 9$)<br/>**`CONTROL_100`:** $x_{(1)} \ge f_{ck}$ ($N \le 20$) o $x_{(\lfloor 0{,}05 N \rfloor)} \ge f_{ck}$ | **`ACI 318 §26.12.3`:** media de 3 consecutivas $\ge f'_c$; individual $\ge f'_c - 3{,}5\text{ MPa}$ ($f'_c \le 35$) o **`>= 0,90 f'c`** ($f'_c > 35$). Testigos: `0,75 / 0,85 f'c` |
| **Días mínimos de curado** | **Tabla `4.9`:** `3 d` (`ARI 50`), `5 d` (`CPN/CPF/CPC/CPE/CPP 40–50`), `8 d` (cat. `30` / `CAH`); más clima Menzel (`7–14 d`) | Base **`7 días`** (`10 d` con cemento lento **o** exposición agresiva `XS / XD / XF / XA`); extensiones por clima frío/caluroso/baja $HR$ | **`ACI 308R / ASTM C309`:** mín. **`7 d`** (`Type I/II`), `3 d` (`Type III`), **`10–14 d`** con adiciones minerales lentas o clima extremo |
| **Geotecnia, capacidad portante y Proctor** | **`CIRSOC 401`:** Superficiales Cap. 3 (Terzaghi + rectangular `B/L` + platea bruta/neta + `SPT`) y Profundas Cap. 4 (estático + Décourt-Quaresma) con `FS` normativo bloqueado; Proctor **`IRAM 10511 / 10522`**; Cono de Arena **`IRAM 10526`**; puente `Q2` hacia Hormigón | **`CTE DB-SE-C`:** terrenos `T1 / T2 / T3`, campañas `C0–C4` (`C2+T1`: `d_max = 30 m`, `z_min = 12 m`); Proctor **`UNE 103500 / 103501`**; Cono de Arena **`UNE 103503`** | **`IBC Table 1806.2`:** 5 clases presuntivas en `psf / ksf / kPa` + verificación `SPT`; Proctor **`ASTM D698 / D1557`**; Cono de Arena **`ASTM D1556`** |

### 6.2.2 Equivalencia de Clases de Exposición Ambiental (Hormigón Armado)

En **`AR` (`CIRSOC 200-24 Tabla 2.5`)** se elige una clase integral dominante (valores indicados para **hormigón armado**; en pretensado sube $f'_{c,\min}$ en `+5 MPa` en casi todas las clases y en simple admite `H-15 / 220 kg/m³` en `A1–A2`). En **`ES` (`CódE-21 / UNE`)** y **`US` (`ACI 318`)** pueden combinarse varias categorías simultáneamente adoptando la envolvente más estricta:

| Ambiente / Riesgo Físico | `AR` · `CIRSOC 200-24 Tabla 2.5` (`f'c_min / a/c_max / C_min / Aire`) | `ES` · `CódE-21 / UNE-EN 206` (`fck_min / a/c_max / C_min / Aire`) | `US` · `ACI 318` (Equivalente funcional) |
| :--- | :--- | :--- | :--- |
| **Interior seco sin riesgo de corrosión** | **`A1`** (`20 / 0,60 / 280 / 1,0 %`) | **`X0`** (`25 / 0,65 / 250 / —`) · **`XC1`** (`25 / 0,60 / 275 / —`) | **`F0 · S0 · W0 · C0`** |
| **Humedad moderada / exterior protegido** | **`A2`** (`20 / 0,60 / 280 / 1,0 %`) | **`XC2`** (`25 / 0,60 / 275 / —`) · **`XC3`** (`30 / 0,55 / 300 / —`) | **`W0 · C1`** *(seco o protegido)* |
| **Intemperie, lluvia o humedad cíclica** | **`A3`** (`25 / 0,50 / 280 / 1,0 %`) | **`XC4`** (`30 / 0,55 / 300 / —`) | **`W1 · C1`** *(ciclos humedad-secado)* |
| **Hielo–deshielo moderado (sin sales)** | **`C1`** (`30 / 0,45 / 280 / 5,0 %`) | **`XF1`** (`30 / 0,55 / 300 / —`) · **`XF3`** (`30 / 0,50 / 325 / —`) | **`F1 / F2`** *(aire incorporado según TMN)* |
| **Hielo–deshielo severo con sales descongelantes** | **`C2`** (`35 / 0,40 / 280 / 6,0 %`) | **`XF2`** (`30 / 0,55 / 300 / 4,5 %`) · **`XF4`** (`30 / 0,50 / 325 / 4,5 %`) | **`F3`** (`a/c <= 0,45`, aire `4,5–7,5 %`) |
| **Ambiente marino aéreo / sumergido** | **`M1`** (`30 / 0,50 / 280`) · **`M2`** (`35 / 0,45 / 280`) | **`XS1`** (`30 / 0,50 / 300`) · **`XS2`** (`30 / 0,50 / 325`) | **`C2`** *(exposición a cloruros)* |
| **Ambiente marino en mareas y salpicaduras** | **`M3`** (`40 / 0,40 / 280`) | **`XS3`** (`35 / 0,45 / 350`) | **`C2`** *(máxima severidad cloruros)* |
| **Cloruros no marinos / emanaciones gas $\text{Cl}_2$** | **`CL1`** (`30 / 0,50 / 280`) · **`CL2`** (`40 / 0,40 / 280`, gas $\text{Cl}_2$) | **`XD1`** (`30 / 0,55 / 300`) · **`XD2 / XD3`** (`30 / 0,50 / 325`) | **`C2`** (`a/c <= 0,40`, `>= 35 MPa`) |
| **Ataque químico débil / moderado (sulfatos)** | **`Q1`** (`30 / 0,50 / 280`) · **`Q2`** (`35 / 0,45 / 280`) | **`XA1`** (`30 / 0,50 / 325`) · **`XA2`** (`30 / 0,50 / 350`) | **`S1`** (`0,50 / 28 MPa`) · **`S2`** (`0,45 / 31 MPa`) |
| **Ataque químico muy fuerte / ácido biogénico** | **`Q3`** (`40 / 0,40 / 380`) · **`Q4`** (`40 / 0,40 / 380`, cloacas a pelo libre) | **`XA3`** (`35 / 0,45 / 350`) | **`S3`** (`0,45 / 31 MPa` + puzolana/escoria) |
| **Erosión / abrasión mecánica (pavimentos)** | Evaluado por $f'_c$, $a/c$ y `LA` (`<= 30%` en `IRAM 1532`) | **`XM1`** (`30 / 0,55 / 300`) · **`XM2`** (`30 / 0,50 / 325`) · **`XM3`** (`35 / 0,45 / 350`) | Evaluado por $f'_c$, $a/c$ y `LA` (`ASTM C131`) |

---

## 6.3 Trazabilidad Completa del Caso Transversal (`H-30 / Q2` de Punta a Punta)

La tabla siguiente condensa en una sola lectura la cadena completa de datos verificados en el motor del curso desde la exploración geotécnica del terreno hasta la descarbonización y calibración estadística de planta.

| Etapa / Módulo | Caso Verificado en el Curso | Entradas Clave | Salidas Exactas del Motor | Impacto en el Eslabón Siguiente |
| :--- | :--- | :--- | :--- | :--- |
| **`Proyecto y Obra`**<br/>*(Cap. 0)* | Obra georreferenciada con planta externa | Datos de obra, marco reglamentario único `AR`, ubicación en el mapa único y modalidad de origen | Perfil `AR` fijado en barra de contexto, ruta `Planta → Obra` y huella `A4` habilitada (nula si es *in situ*) | Abastece en solo lectura ficha de obra, serie de tamices, clima y trayecto a los demás módulos |
| **`Estudio de Suelos`**<br/>*(Caps. 0 y 1)* | Suelo desfavorable expansivo y salino | Suelos expansivos + sales solubles + $\text{pH} = 6{,}1$ ($\le 8{,}5$), pendiente $8^\circ$ | **`Grupo T3`** (sin cuadro estándar simplificado), **suelo salino o agresivo detectado** | Traslada aviso a `Laboratorio de Hormigón`: exposición **`Q2`**, **`H-30`** ($f'_c \ge 30\text{ MPa}$) y **$(a/c)_{\max} = 0{,}45$** |
| **`Laboratorio de Áridos`**<br/>*(Cap. 2)* | Arena natural + Grava granítica (`#0001` / `#0002`) | Arena `MF = 3,04`, $H = 5{,}56\%$, $Ab = 1{,}0\%$, `Finos = 2,25%`, `EA = 78,0%`; Grava `LA = 24,0%`, `Lajas = 25,0%`, $C_f = 0{,}191$ | $K_{\text{ent}} = \mathbf{1{,}2984}$ ($400\text{ L}\to 519{,}34\text{ L}$); $\text{Cl}^- = 0{,}02\%$, $\Delta S = 0{,}13\%$ (**Aptos**); $D_{\max} = \mathbf{19{,}0\text{ mm}}$ | Lotes *Completos* habilitados para dosificación; $D_{\max} = 19\text{ mm}$ compatible con columnas de alta resistencia |
| **`Laboratorio de Hormigón`**<br/>*(Cap. 3)* | Diseño `CIRSOC` (`H-30 / Q2`, `Bolomey A=12`) | `CPC40` ($K=96$), $a/c = 0{,}45$, aire `1,5 %`, PCE `0,8 %`, $s_{\text{obj}} = 10\text{ cm}$, 3 áridos húmedos | $f'_{cm} = \mathbf{43{,}98\text{ MPa}}$; `C = 406,32`, `W_dis = 182,85 L`, `Arena = 1.188,60`, `Gravilla = 171,27`, `Grava = 400,35 kg`, $\rho_{\text{teór}} = \mathbf{2.349{,}39\text{ kg/m}^3}$; **`W_neta = 135,28 L/m³`** (`10,82 L` en `80 L`) | Transfiere receta seca/húmeda a `Producción y Curado` y dispara `GWP` vivo **`302,5 kg CO₂/m³`** (`-12,3%` vs. `H-30 P50`) |
| **`Producción y Curado`**<br/>*(Cap. 4)* | Pastón `80 L` + Clima verano + Remito + Probetas | $\rho_{\text{real}} = 2.320\text{ kg/m}^3$; $T_a = 32^\circ\text{C}, HR = 30\%, V = 28\text{ km/h}$; $s_1 = 65\text{ mm}$ a `15 min`; 5 amasadas `150×300` / `100×200` | $R_y = \mathbf{1{,}0127}$, $A_{\text{grav}} = \mathbf{2{,}73\%}$; $E_{\text{Menzel}} = \mathbf{1{,}4640\text{ kg/m}^2/\text{h}}$ (`curado 12 d, riego 3 h`); ajuste seco **`+0,18 g SP`** ó **`+0,617 L + 1,371 kg cto`**; `AM-03` **ANULADA** (`21,36% > 15%`), lote **`CONFORME` (`Modo 1`)** | Probetas válidas a `7`, `14` y `28 días` alimentan la **Calibración Real OLS** en `Optimización y Carbono` |
| **`Optimización y Carbono (BETA)`**<br/>*(Cap. 5)* | `Predictor Dual`, `Pareto H-30/Q2` y `Calibración OLS` | Predictor (`320 CPC + 80 escoria`); barrido Pareto `Q2` (`35%` adición máx.); `8` roturas `PR-01..PR-08` ($a/c \in [0{,}38;\, 0{,}60]$) | Predictor: Físico **`46,04 MPa`** / ML Yeh **`49,99 MPa`** (`GWP = 256,7`); Pareto: **`531`** factibles $\to$ **`71`** óptimas $\to$ **`TOPSIS Equilibrado`**: `208 CPC + 112 esc + 134,4 W + 5,08 SP` (**`194,0 kg CO₂/m³`**, **`114.363,4 ARS/m³`**); `OLS`: **$K_{\text{obra}} = 133{,}865$**, **$b_{\text{obra}} = 2{,}6089$**, $S_{\text{planta}} = \mathbf{1{,}559\text{ MPa}}$, `LOO-CV RMSE = 1,724 MPa` | Flujo simétrico: validar y habilitar en `Optimización y Carbono` y aplicar directamente en `Laboratorio de Hormigón` para pastón piloto |

> [!NOTE]
> **Convivencia `H-30 / Q2` vs. Tabla 2.5 vigente (`CIRSOC 200-24`):** la traza transversal conserva la etiqueta histórica `H-30 / Q2` preajustada por el banner geotécnico (referencia `CIRSOC 201-2005`). Bajo la **Tabla 2.5 vigente de CIRSOC 200-24**, la clase `Q2` eleva el mínimo a **`H-35` (`35 MPa`)** y **`280 kg/m³`**; la receta resuelta con $a/c = 0{,}45$ satisface holgadamente ambos pisos ($f'_c$ estimado $= 37{,}38\text{ MPa}$ y $C = 406{,}32\text{ kg/m}^3$).

---

## 6.4 Glosario Técnico y de Símbolos Unificado (A–Z)

* **$a/c$ (o $w/c$):** Relación en masa entre agua libre de amasado y cemento ($\text{adimensional}$). Gobierna la porosidad capilar de la pasta y la resistencia mecánica (Ley de Abrams).
* **$(a/b)_{\text{ef}}$:** Relación agua / ligante efectivo $W / B_{\text{ef}}$, ponderando las adiciones minerales por su eficiencia cementicia ($k$).
* **$Ab$ (Coeficiente de Absorción):** Porcentaje en masa de agua que absorbe un árido desde condición seca en estufa hasta Saturado y Superficie Seca (`SSS`), usado para descontar el agua que los poros retienen en mezcla.
* **$A_{\text{grav}}$ (Aire Gravimétrico):** Contenido de aire estimado en obra a partir de la densidad real medida $\rho_{\text{real}}$ y la densidad teórica libre de aire $T$ mediante $A_{\text{grav}} = \max(0,\, (T - \rho_{\text{real}})/T \times 100)$ (`IRAM 1562 / ASTM C138`).
* **Arrhenius ($t_e$, Edad Equivalente):** Modelo cinético que acelera o retarda la pérdida reológica y la hidratación respecto a la temperatura de referencia de $20\;^\circ\text{C}$ mediante energía de activación aparente.
* **$B_{\text{ef}}$ (Ligante Efectivo):** Masa equivalente de ligante en $\text{kg/m}^3$ calculada en el predictor como $C + 0{,}90\,E + 0{,}60\,FA + 2{,}00\,HS$.
* **Bingham–Roussel (Modelo Reológico):** Relación física entre la tensión umbral de fluencia $\tau_0$ ($\text{Pa}$) y el asentamiento en el Cono de Abrams $s$ ($\text{mm}$).
* **Bolomey (Parábola Granulométrica):** Curva ideal continua $P(d) = A + (100 - A)\sqrt{d/D}$ que reserva un porcentaje de finos $A \in [8,\, 16]$ (según consistencia y forma del árido) para mejorar trabajabilidad y cohesión.
* **$C_a$ (Coeficiente de Aporte):** Relación volumétrica $\rho_{\text{conj}} / \rho_{\text{rel}} \in (0,\, 1)$ que indica qué fracción del volumen aparente ocupado por un árido en acopio corresponde realmente a material sólido sin huecos.
* **$C_{\text{aire}}$ (Corrección por Aire):** Factor penalizador de resistencia empleado en Abrams y calibración: $C_{\text{aire}} = \max(0{,}40;\; 1 - 0{,}05\max(0,\, A\% - 1{,}5))$.
* **$C_c$ y $C_u$ (Curvatura y Uniformidad):** Coeficientes geotécnicos definidos a partir de los diámetros efectivos $D_{10}, D_{30}, D_{60}$ para distinguir suelos bien gradados (`GW`/`SW`) de mal gradados (`GP`/`SP`).
* **$C_f$ (Coeficiente de Forma por Pie de Rey):** Índice geométrico de partículas gruesas $C_f = \frac{6\,V_{\text{granos}}}{\pi\,\sum L_i^3}$ (valores $\ge 0{,}20$ indican partículas cúbicas óptimas; $< 0{,}15$ indican exceso de formas aciculares/lajosas).
* **CPM (*Compressible Packing Model*):** Modelo de Empaquetamiento Compresible de De Larrard que evalúa compacidad máxima y métricas geométricas `MPT` y `MFP` en mezclas de hasta 4 áridos.
* **$D_{10}, D_{30}, D_{60}$:** Aberturas en milímetros por las cuales pasa el `10 %`, `30 %` y `60 %` de la masa de un suelo o árido, obtenidas por interpolación logarítmica sobre la curva granulométrica.
* **$D_{\max}$:** Tamaño máximo nominal del árido grueso deducido automáticamente de los tamices de **`Laboratorio de Áridos`** y auditado contra la separación entre armaduras y el espesor de pieza en **`Laboratorio de Hormigón`**.
* **DCP (*Dynamic Cone Penetrometer*):** Ensayo de penetración dinámica portátil para estimar el índice `CBR` y resistencia superficial en suelos de apoyo o subrasantes (`ASTM D6951`).
* **$\Delta S$ (Piritas corregidas):** Azufre no sulfático disponible para oxidación expansiva, calculado estequiométricamente como $\Delta S = \max(0,\; S_{\text{total}} - 0{,}4\cdot\text{SO}_3)$ (alerta/rechazo si $> 0{,}25\%$).
* **$E$ (Tasa de Evaporación de Menzel):** Pérdida de humedad superficial en $\text{kg/m}^2/\text{h}$ calculada a partir de $T_c$, $T_a$, humedad relativa $HR$ y viento $V$; valores $> 0{,}5$ exigen precaución y $> 1{,}0\text{ kg/m}^2/\text{h}$ disparan riesgo crítico de fisuración plástica.
* **$e$ (Índice de Poros):** Relación adimensional $V_p / V_s = n / (1 - n)$ entre el volumen de vacíos y el volumen de sólidos de un suelo.
* **EA (Equivalente de Arena):** Ensayo de limpieza exclusivo de áridos finos ($EA = (h_{\text{arena}} / h_{\text{arcilla}})\times 100$); rechaza por debajo de `70 %`, advierte entre `70–75 %` y aprueba desde `75 %`.
* **EPD (*Environmental Product Declaration*):** Declaración Ambiental de Producto verificada conforme a `ISO 14040 / EN 15804`. En HormigónIA respalda los percentiles `P20 / P50 / P80` con `35.755` mezclas estructurales reales a 28 días.
* **Etapa A4 (Transporte a obra, `EN 15804`):** Emisión asociada al traslado del hormigón elaborado en camión mixer desde planta elaboradora externa hasta pie de obra (definida en **`Proyecto y Obra`**; es nula cuando la obra elabora *in situ*), calculada como viaje redondo (`1,15 kg CO₂-eq/km` ida cargado + `0,85 kg CO₂-eq/km` vuelta vacío = `2,00 kg CO₂-eq/km` de distancia simple) dividido por la capacidad útil del mixer en $\text{m}^3$. Se reporta separada de **`A1–A3`** para mantener limpia la comparación contra el benchmark de `35.755 EPD` y mostrar el total en pie de obra (`A1–A4`).
* **$f'_c$ / $f_{ck}$ (Resistencia Característica o Especificada):** Resistencia nominal a compresión a 28 días ($\text{MPa}$) usada como base de cálculo estructural (`H-30` $\to 30\text{ MPa}$).
* **$f'_{cm}$ (Resistencia Media de Dosificación):** Resistencia media objetivo en laboratorio ($\text{MPa}$), superior a $f'_c$ según el desvío típico de planta $S$ ($f'_{cm} = f'_c + 1{,}65\,S$).
* **Fuller (Parábola de):** Curva granulométrica de máxima compacidad teórica $P(d) = 100\sqrt{d/D}$ (sin término constante de mortero fino, usada tanto para combinar 2–4 áridos en **`Laboratorio de Áridos`** como método de dosificación en **`Laboratorio de Hormigón`**).
* **$\gamma_d, \gamma_s, \gamma_{\text{sat}}$:** Peso unitario seco ($\gamma_d = P_s / V_t$), densidad real de partículas sólidas ($\gamma_s = P_s / V_s$) y peso unitario saturado en mecánica de suelos ($\text{g/cm}^3$ o $\text{kN/m}^3$).
* **Gradient Boosting (Ensamble ML de Yeh):** Algoritmo de `300` árboles de regresión aditivos entrenado sobre `1.005` mezclas únicas del Prof. I-Cheng Yeh para estimar resistencia a compresión como referencia experimental.
* **GWP A1–A3:** Potencial de Calentamiento Global ($\text{kg CO}_2\text{-eq/m}^3$) desde la extracción de materias primas (`A1`, `~88,8 %` del total) y acarreo (`A2`, `~8,6 %`) hasta la fabricación en planta (`A3`, `~2,2 %`).
* **$H$ y $H_{\text{eq}}$:** Humedad total del árido sobre masa seca (%) y agua equivalente aportada por metro cúbico aparente de acopio ($\text{kg/m}^3$).
* **HAC (Hormigón Autocompactante):** Hormigón de alta fluidez capaz de consolidarse por peso propio sin vibrado; evaluado bajo `CIRSOC 200-24 art. 9.2` mediante extendido libre (`IRAM 1890-1`: `560/630/700 ± 50 mm`), $T_{50}$ (`2–5 s`), índice `IEV`, Anillo J (`IRAM 1890-2`), segregación estática (`ASTM C1610 < 10 %`) y `TMN ≤ 19 mm`.
* **$I_P, I_c, I_L$:** Índices de Atterberg en suelos finos: Plasticidad ($I_P = LL - LP$), Consistencia ($I_c = (LL - w)/I_P$) y Liquidez ($I_L = 1 - I_c$).
* **IBC 1806.2 (*International Building Code* — Tabla 1806.2):** Tabla normativa de referencia del perfil **`US`** con valores presuntivos de capacidad portante admisible (en `psf`, `ksf` y `kPa`) para 5 clases de roca/suelo, contrastada en la app con verificación orientativa `SPT` $N_{60}$.
* **IEV (Índice de Estabilidad Visual):** Evaluación visual de exudación y segregación en el ensayo de extendido del `HAC` (`CIRSOC 200-24 art. 9.2`); solo se admiten valores **`0`** o **`1`** (**`IEV ≥ 2`** produce rechazo directo).
* **$K, K_{\text{obra}}, b_{\text{obra}}$:** Coeficientes de la curva exponencial de resistencia de Abrams $f'_{cm} = K\,e^{-b\,(a/c)}\,C_{\text{aire}}$ (valores de fábrica por tipo de cemento o ajustados por regresión real en planta).
* **$K_{\text{ent}}$ (Factor de Esponjamiento):** Cociente $> 1$ que mide cuánto aumenta el volumen aparente de una arena al incorporar humedad superficial por meniscos capilares.
* **$K_N$:** Factor estadístico por número de amasadas válidas aplicado en el `Caso 3` del Código Estructural 2021 ($K_N \cdot x_{(1)} \ge f_{ck}$).
* **LA (Desgaste de Los Ángeles):** Porcentaje de masa fragmentada por abrasión e impacto en tambor de acero con bolas normalizadas (`<= 25 %` óptimo, `> 40 %` rechazo estructural habitual).
* **LC3 (*Limestone Calcined Clay Cement*):** Cemento ternario de bajo clínker (`45–55 %`) con arcilla calcinada y caliza; cuenta con perfil propio `K = 85` y factor `0,50 kg CO₂/kg`, marcando como solo referencial la estimación del modelo ML de Yeh.
* **LFAG (Límite de Finos en Agregado Grueso):** Compensación reglamentaria del `CIRSOC 200-24 art. 3.2.4.3.c` para el material pasa tamiz `N° 200` (`0,075 mm`): $LFAG = 1 + \frac{PFAF\,(LFAF - CFAF)}{100 - PFAF}$ (anulada si el fino ya supera `LFAF` de Tabla 3.4).
* **LL / LP (Límite Líquido y Límite Plástico):** Humedades frontera (%) obtenidas mediante Cuchara de Casagrande (`N = 25` golpes) y rollitos de `3 mm`, base para clasificar finos en la Carta de Casagrande.
* **LOO-CV (*Leave-One-Out Cross-Validation*):** Validación cruzada exhaustiva que excluye una muestra por vez, ajusta la recta sobre las $n - 1$ restantes y mide el error predictivo real (`RMSE` y `MAE`) fuera de muestra.
* **Madurez ($M$, Nurse–Saul):** Integral temperatura–tiempo del hormigón endureciendo ($M(t) = \sum \max(0,\, T_i + 10)\,\Delta t_i$, con $T_0 = -10\;^\circ\text{C}$, en `°C·h` o `°C·día`) empleada según `CIRSOC 200-24 art. 6.3.3` y **`ASTM C1074`** para estimar resistencia temprana y habilitar desencofrados.
* **MF y MG (Módulo de Finura y Módulo Granulométrico):** Sumatoria dividida por `100` de los porcentajes retenidos acumulados en la serie normalizada de tamices (`ASTM/IRAM` o `UNE/ISO`); cuantifica la finura media de una fracción o mezcla.
* **MFP y MPT:** *Máxima Fracción de Pasta* (%) y *Máximo Tamaño de Pasta* (`mm`, espesor medio de pasta entre granos de grava) calculados en el análisis granular del modelo `CPM` de De Larrard.
* **$n$ (Porosidad):** Relación porcentual $V_p / V_t \times 100$ entre el volumen de huecos y el volumen total de una muestra de suelo.
* **$N_{\text{SPT}}$:** Número de golpes necesarios para hincar los `30 cm` finales ($N_{15\text{-}30} + N_{30\text{-}45}$) del tomamuestras partido en el ensayo `SPT`, descartando los `15 cm` iniciales de asiento.
* **$O$ (Porcentaje de Oquedad):** Volumen porcentual de vacíos entre partículas de un árido acopiado sin compactar: $O = (1 - \rho_{\text{conj}}/\rho_{\text{rel}})\times 100$.
* **OLS y Ridge:** Regresión lineal por Mínimos Cuadrados Ordinarios y su variante regularizada con penalización $L_2$ ($\lambda$) para estabilizar pendientes ante datos colineales o ruidosos.
* **Pareto (Frente No Dominado):** Conjunto de dosificaciones factibles donde ninguna otra mezcla logra simultáneamente menor costo, menor huella `GWP` y mayor resistencia $f'_{cm}$.
* **Pre-diagnóstico Integral del Terreno:** Primera subpestaña dedicada de **`Estudio de Suelos`**, previa a la campaña de campo, que combina topografía satelital `Copernicus DEM 30 m` (cota, pendiente, rumbo de escurrimiento e índice `TPI`), hidrografía en radio de `1.000 m`, climatología decenal `ERA5-Land` (`10 años`), susceptibilidad a napa freática somera, perfiles de suelo `ISRIC SoilGrids 2.0` (`0–200 cm`, resolución `250 m`, banda `P05–P95`) y geología regional `Macrostrat` traducida al español técnico. Es estrictamente orientativo: nunca sustituye calicatas, sondeos, freatímetro *in situ* ni ensayos de laboratorio y no modifica ningún cálculo estructural, geotécnico ni de durabilidad.
* **RAS (Reactividad Álcali–Sílice):** Riesgo de expansión destructiva por sílice amorfa o deformada (`opalo`, `deformado`, `dolomitico`) reaccionando con los álcalis del cemento en presencia de humedad.
* **Recorrido (%):** Dispersión relativa $(x_{\max} - x_{\min})/\bar{x} \times 100$ entre probetas compañeras de una misma amasada; si supera el tope normativo (`15/17 %` o `13/20 %`), anula la amasada para el control del lote.
* **$R_{ef}$ / $R_{nom}$ (Recubrimiento Efectivo y Nominal):** En `CIRSOC 200-24 Cap. 2 y 8`, $R_{ef}$ es el recubrimiento mínimo de durabilidad (Tablas 8.3–8.5 o carbonatación prestacional $\Phi K_n t^{0{,}5}$, siempre $\ge d_b$), mientras que $R_{nom} = R_{ef} + \Delta r$ suma la tolerancia de ejecución en planos ($\Delta r = 0,\, 5\text{ o }10\text{ mm}$).
* **$R_y$ (Rendimiento Relativo Volumétrico):** Cociente $\rho_{\text{teór}} / \rho_{\text{real}}$ que compara el volumen real producido en planta/obra frente al volumen nominal dosificado (banda saludable `0,98` a `1,02`).
* **$S$ y $S_{\text{planta}}$:** Desviación estándar de resistencia a 28 días ($\text{MPa}$); $S_{\text{planta}}$ se estima directamente desde los residuos del ajuste `OLS` con $n - 2$ grados de libertad.
* **$S_r$ (Grado de Saturación):** Porcentaje de huecos del suelo ocupados por agua ($V_w / V_p \times 100 \le 100\%$).
* **SSS (Saturado y Superficie Seca):** Estado higrométrico de referencia donde los poros permeables del árido están llenos de agua sin película libre externa ($Ab = \text{humedad en SSS}$).
* **$T$ (Densidad Libre de Aire):** Masa por volumen de los componentes sólidos y líquidos sin contabilizar vacíos de aire: $T = \rho_{\text{teór}} / (1 - A_{\text{dis}}/100)$.
* **Terzaghi (Ecuación de Capacidad Portante):** Modelo analítico de falla por corte general empleado en el perfil **`AR` (`CIRSOC 401 Cap. 3`)** para zapatas corridas, cuadradas, rectangulares (interpolación `B/L`), circulares y plateas (tensión bruta y neta compensada) con `FS = 3,0` reglamentario bloqueado; complementado en el módulo por **fundaciones profundas (`Cap. 4`)**: pilotín, pilote perforado, pilote hincado y pozo romano por método estático y Décourt-Quaresma con `FS` bloqueados por norma.
* **TOPSIS:** Método de decisión multicriterio (*Technique for Order of Preference by Similarity to Ideal Solution*) que ordena el Frente de Pareto por cercanía geométrica relativa $C_i^* \in [0,\, 1]$ al punto ideal ponderado.
* **USCS (*Unified Soil Classification System*):** Sistema unificado de clasificación de suelos basado en porcentajes de grava/arena/finos, $C_u$, $C_c$ y Carta de Plasticidad (`GW`, `GP`, `SW`, `SM`, `CL`, `CH`, `ML`, `MH`, etc.).
* **ZAV (*Zero Air Voids*):** Curva límite teórica de compactación a saturación completa ($S_r = 100\%$): $\gamma_{d,\text{ZAV}} = \frac{\gamma_s}{1 + (w/100)\gamma_s}$, infranqueable físicamente en el ensayo Proctor.

---

## 6.5 Referencias Normativas, Bibliográficas y Fuentes de Datos

Todas las referencias de normativa, literatura técnica consultada en el proyecto y conjuntos de datos científicos se presentan conforme a las **Normas APA (7.ª edición)**, ordenadas alfabéticamente dentro de cada categoría.

### 6.5.1 Normativa y Reglamentos Técnicos

American Concrete Institute. (s. f.). *Standard practice for selecting proportions for normal, heavyweight, and mass concrete* (ACI 211.1); *Guide to hot weather concreting* (ACI 305R); *Guide to cold weather concreting* (ACI 306R). American Concrete Institute.

Asociación Española de Normalización. (s. f.-a). *Ensayos de geotécnica en laboratorio: Contenido de agua, densidad de partículas, granulometría, límites de Atterberg y compactación Próctor* (UNE-EN ISO 17892-1 / -3 / -4 / -12; UNE 103500, UNE 103501, UNE 103503); *Reconocimiento e investigación geotécnica: Ensayo de penetración estándar (SPT)* (UNE-EN ISO 22476-3; UNE-EN 1997-2). AENOR / UNE.

Asociación Española de Normalización. (s. f.-b). *Hormigón: Especificación, prestaciones, producción y conformidad* (UNE-EN 206); *Ensayos para determinar propiedades geométricas de los áridos* (UNE-EN 933-1 / -2 / -3 / -4 / -8; referencia histórica volumétrica UNE 7238); *Propiedades mecánicas y físicas de los áridos* (UNE-EN 1097); *Ensayos de hormigón fresco y endurecido* (UNE-EN 12350; UNE-EN 12390-3; UNE-EN 12504-1); *Sostenibilidad en la construcción: Declaraciones ambientales de producto* (UNE-EN 15804). AENOR / UNE.

ASTM International. (s. f.-a). *Standard specifications and test methods for concrete aggregates, fresh/hardened concrete, temperature, and maturity* (ASTM C29, C33, C39, C42, C87, C117, C127, C128, C131, C136, C138, C143, C566, C1064, C1074, C1610). ASTM International.

ASTM International. (s. f.-b). *Standard test methods for laboratory compaction, specific gravity, sand-cone density, SPT, water content, grain-size analysis, soil classification, Atterberg limits, and dynamic cone penetrometer* (ASTM D698, D854, D1556, D1557, D1586, D2216, D2487, D4318, D6913, D6951). ASTM International.

Instituto Argentino de Normalización y Certificación. (s. f.-a). *Agregados para hormigones: Tamices, granulometría, agregado fino para hormigón de cemento portland, densidades, absorción, humedad total, finos por lavado, desgaste Los Ángeles, durabilidad al sulfato de sodio, equivalente de arena, forma/lajas/elongación, reactividad álcali-sílice y ensayos químicos* (Normas IRAM 1501, 1505, 1512, 1520, 1525, 1531, 1532, 1533, 1540, 1548, 1627, 1647, 1674, 1682, 1687-1, 1687-2, 1700); *Geotecnia y mecánica de suelos: Límites de Atterberg, gravedad específica de sólidos, granulometría, ensayo SPT, contenido de humedad, compactación Proctor estándar y modificado, y densidad in situ por método del cono de arena* (Normas IRAM 10501 [ex 10502], 10504, 10507, 10509, 10511, 10517, 10519, 10522, 10526). IRAM.

Instituto Argentino de Normalización y Certificación. (s. f.-b). *Cementos para uso general, cementos con propiedades especiales (ARI, ARS, MRS, BCH, RRAA) y determinación de resistencias mecánicas de cementos* (IRAM 50000; IRAM 50001; IRAM 1622); *Agua de amasado, aditivos químicos y adiciones minerales para hormigones: Agua para morteros y hormigones de cemento portland, aditivos químicos, escoria granulada de alto horno y puzolanas y cenizas volantes* (IRAM 1601, 1663, 1667, 1668); *Hormigón fresco, endurecido, durabilidad y autocompactante: Moldeo y curado en obra y laboratorio, asentamiento, compresión, esbeltez, penetración de agua, masa unitaria y aire gravimétrico, hormigones de obra, cloruros, hormigón elaborado, succión capilar, durabilidad y vida útil estructural en ambiente agresivo, extendido libre y paso por Anillo J en hormigón autocompactante, y temperatura del hormigón fresco* (IRAM 1524, 1534, 1536, 1546, 1551, 1554, 1562, 1602, 1604, 1666, 1857, 1871, 1887, 1890-1, 1890-2, 1893). IRAM.

Instituto Nacional de Tecnología Industrial – Centro de Investigación de los Reglamentos Nacionales de Seguridad para las Obras Civiles. (2024). *Reglamento argentino de tecnología del hormigón* (CIRSOC 200-24). INTI–CIRSOC.

Instituto Nacional de Tecnología Industrial – Centro de Investigación de los Reglamentos Nacionales de Seguridad para las Obras Civiles. (2025). *Reglamento argentino de estructuras de hormigón* (CIRSOC 201-2025, Resolución 11/2026). INTI–CIRSOC.

Instituto Nacional de Tecnología Industrial – Centro de Investigación de los Reglamentos Nacionales de Seguridad para las Obras Civiles. (s. f.). *Reglamento argentino de estudios geotécnicos* (CIRSOC 401); *Reglamento argentino de estructuras de hormigón* (CIRSOC 201-2005). INTI–CIRSOC.

International Code Council. (s. f.). *International Building Code: Soils and foundations — Presumptive load-bearing values* (IBC Table 1806.2). International Code Council.

International Organization for Standardization. (s. f.). *Environmental management: Life cycle assessment — Principles and framework / Requirements and guidelines* (ISO 14040; ISO 14044). ISO.

Ministerio de Fomento. (s. f.). *Código Técnico de la Edificación: Documento Básico SE-C Seguridad Estructural — Cimientos* (CTE DB-SE-C). Gobierno de España.

Ministerio de Transportes, Movilidad y Agenda Urbana. (2021). *Código Estructural* (Real Decreto 470/2021). Boletín Oficial del Estado, España.

### 6.5.2 Bibliografía Técnica, Manuales y Libros de Consulta (APA 7.ª edición)

Abbas, B. A., Abubakar, J., Sulaimon, N. A., Abdul, M. T., Okafor, A., & Ndaiji, A. U. (2024). Experimental study on workability of natural aggregate concrete incorporated with crumb rubber. *Engineering and Technology Journal*, *9*(2), 3552–3557. https://doi.org/10.47191/etj/v9i02.17

Abrams, D. A. (1918). Ley exponencial de resistencia a compresión en función de la relación agua/cemento [Modelo físico constitutivo de referencia].

Asociación Argentina de Tecnología del Hormigón. (2026). *Revista Hormigón* (N.º 69). Asociación Argentina de Tecnología del Hormigón. *(ISSN-e 2718-9058).*

Benítez, A. (2026, 17 de junio). *Cómo especificar un hormigón arquitectónico. Cómo recibirlo. Propuesta de normalización* [Presentación de seminario, Sesión 1]. Seminario Hormigón Arquitectónico, Asociación Argentina de Tecnología del Hormigón (AATH); Instituto Nacional de Tecnología Industrial (INTI).

Bolomey, J. (1935). Ley de gradación granular continua con término de finos [Modelo granulométrico de referencia].

Casagrande, A. (1948). Clasificación de suelos finos y Carta de Plasticidad (Línea A) [Modelo geotécnico de referencia].

Cementos Avellaneda S. A. (2022, 20 de mayo). *¿El cemento tiene fecha de vencimiento?* [Nota técnica]. Cementos Avellaneda S. A.

Cementos Avellaneda S. A. (s. f.-a). *Cemento Avellaneda Compuesto (Bolsa) Olavarría: Cemento Pórtland Compuesto CPC40 — Contribución a la certificación LEED v3* [Folleto técnico]. Cementos Avellaneda S. A.

Cementos Avellaneda S. A. (s. f.-b). *Cemento Avellaneda Compuesto (Bolsa) Olavarría: Cemento Pórtland Compuesto CPC40 — Ficha técnica* [Folleto técnico]. Cementos Avellaneda S. A.

Cementos Avellaneda S. A. (s. f.-c). *Cemento Avellaneda Compuesto (Bolsa) San Luis: Cemento Pórtland Compuesto CPC40 — Ficha técnica* [Folleto técnico]. Cementos Avellaneda S. A.

Cementos Avellaneda S. A. (s. f.-d). *¿Es posible elaborar un hormigón de alta resistencia (HAR) con un cemento en bolsa?* [Publicación técnica]. Cementos Avellaneda S. A.

Daza, L., Gómez, R., Díaz-Noriega, R., Gómez-Espina, R., Skrzypkowski, K., & Jerez, O. (2025). Thermal conductivity in mortar samples with copper mine tailings. *Materials*, *18*(13), 3157. https://doi.org/10.3390/ma18133157

de Larrard, F. (1999). *Concrete mixture proportioning: A scientific approach* [Obra de referencia del Modelo de Empaquetamiento Compresible, CPM, MPT y MFP].

de Larrard, F., & Sedran, T. (1994). Optimization of ultra-high-performance concrete by the use of a packing model. *Cement and Concrete Research*, *24*(6), 997–1009. https://doi.org/10.1016/0008-8846(94)90022-1

Fuller, W. B., & Thompson, S. E. (1907). Curva parabólica de gradación continua de máxima compacidad [Modelo granulométrico de referencia].

Giordani, C., & Leone, D. (s. f.). *Morteros y hormigones* [Apunte de cátedra, Ingeniería Civil I]. Universidad Tecnológica Nacional (UTN).

Hoerl, A. E., & Kennard, R. W. (1970). Regresión lineal con regularización L2 (Ridge) [Modelo estadístico de referencia].

Hwang, C. L., & Yoon, K. (1981). Método de decisión multicriterio TOPSIS (*Technique for Order of Preference by Similarity to Ideal Solution*) [Modelo de decisión de referencia].

Instituto del Cemento Portland Argentino. (s. f.). *Diseño racional de mezclas de hormigón – Método ICPA* [Manual técnico]. Instituto del Cemento Portland Argentino.

Ivanauskas, E., Lazauskas, M., & Grigaliūnas, P. (2016). Influence of recycled concrete dust on the properties of self-compacting concrete (SCC). *Journal of Sustainable Architecture and Civil Engineering*, *17*(4), 84–92. http://dx.doi.org/10.5755/j01.sace.17.4.16456

Jabbarova, N., Najafova, E., & Gahramanli, Y. (2025). Brick waste as concrete filler. *Danish Scientific Journal*, (94), 7–13. https://doi.org/10.5281/zenodo.15115096

Kim, Y., Oh, G., Youm, K., & Yu, Y. (2026). *SlumpGuard: An AI-powered real-time system for automated concrete slump prediction via video analysis*. arXiv. https://arxiv.org/abs/2507.10171

Leonovich, S. N., Sviridov, D. V., Belanovich, A. L., Karpushenkova, L. S., Karpushenkov, S. A., & Kim, L. V. (2018). Features of the formation of the heat-resistant foam concrete [Osobennosti formirovaniya zharostoykogo penobetona]. *Vestnik Inzhenernoy Shkoly DVFU / FEFU: School of Engineering Bulletin*, (1/34), 56–64. https://doi.org/10.5281/zenodo.1196703

Maciel, L. D., Coelho, A. R., & Pereira, H. R. S. (2020). Estudo das propriedades do concreto convencional com aditivo ou adição de água para correção de consistência. *Revista Matéria*, *25*(4), e-12911. https://doi.org/10.1590/S1517-707620200004.1211

Mamytov, A. S. (2019). Modified solutions and concrete of the increased durability from local raw materials [Modifitsirovannye rastvory i betony povyshennoy prochnosti iz mestnogo syr'ya]. *Byulleten' nauki i praktiki / Bulletin of Science and Practice*, *5*(7), 162–167. https://doi.org/10.33619/2414-2948/44/21

Menzel, C. A. (1954). Tasa de evaporación superficial de agua en hormigón fresco [Modelo físico de referencia].

Pocius, R., Daukšys, M., Venčkauskas, L., Augonis, M., & Kelpša, Š. (2015). Influence of the concrete mixture compaction time on density and compressive strength of hardened concrete samples. *Journal of Sustainable Architecture and Civil Engineering*, *2*(11), 79–87. https://doi.org/10.5755/j01.sace.11.2.12660

Proctor, R. R. (1933). Principios fundamentales de compactación de suelos y curva de saturación total (`ZAV`) [Modelo geotécnico de referencia].

Roussel, N. (2006). Correlación entre asentamiento en Cono de Abrams y tensión umbral de fluencia de Bingham ($\tau_0$) [Modelo reológico de referencia].

Saavedra, J. M. (2026, junio). *Hormigón arquitectónico: De los render a la realidad… el camino del H° arquitectónico* [Presentación de seminario, Sesión 2]. Seminario Hormigón Arquitectónico, Asociación Argentina de Tecnología del Hormigón (AATH); Cementos Avellaneda S. A.

Segerer, M. (s. f.-a). *Ingeniería de dosificación de hormigones aplicada — Unidad 1: Materias primas locales: Criterios de elección* [Material de curso]. Asociación Argentina de Tecnología del Hormigón (AATH).

Segerer, M. (s. f.-b). *Ingeniería de dosificación de hormigones aplicada — Unidad 2: Diseño por performance: No solo durabilidad y resistencia* [Material de curso]. Asociación Argentina de Tecnología del Hormigón (AATH).

Segerer, M. (s. f.-c). *Ingeniería de dosificación de hormigones aplicada — Unidad 3: Métodos de dosificación: Teóricos y prácticos simplificados* [Material de curso]. Asociación Argentina de Tecnología del Hormigón (AATH).

Segerer, M. (s. f.-d). *Ingeniería de dosificación de hormigones aplicada — Unidad 4: Verificación, validación, ajustes y seguimiento: Laboratorio, planta y obra* [Material de curso]. Asociación Argentina de Tecnología del Hormigón (AATH).

Sika Argentina S. A. I. C. (2019, octubre). *Sikacrete® PLUS: Aditivo reductor de agua y acelerante de endurecimiento para hormigones estructurales* (Versión 01.01) [Hoja técnica]. Sika Argentina S. A. I. C.

Sika Perú S. A. C. (2022, marzo). *SikaFume®: Adición mineral — Microsílice* (Versión 01.03) [Hoja de datos del producto]. Sika Perú.

Tosheva, D. F. (2022). Complex-modified concretes with micro fillers based on metallurgical industry waste. *Eurasian Journal of Academic Research*, *2*(11), 858–863. https://doi.org/10.5281/zenodo.7233012

Universidad Tecnológica Nacional, Facultad Regional Rosario. (s. f.). *Trabajo práctico N.º 1: Determinación del peso específico real y aparente de un agregado fino y un agregado grueso (s/IRAM 1548) y sus coeficientes de aporte* [Guía de cátedra, Tecnología de los Materiales]. Departamento de Ingeniería Civil, Universidad Tecnológica Nacional.

Yeh, I.-C. (1998). Modeling of strength of high performance concrete using artificial neural networks. *Cement and Concrete Research*, *28*(12), 1797–1808.

Yeh, I.-C. (2008a). Modeling slump of concrete with fly ash and superplasticizer. *Computers and Concrete*, *5*(6), 559–572.

Yeh, I.-C. (2008b). Prediction of workability of concrete using design of experiments for mixtures. *Computers and Concrete*, *5*(1), 1–20.

Yeh, I.-C. (2009). Simulation of concrete slump using neural networks. *Construction Materials*, *162*(1), 11–18.

Zagazig University, Faculty of Engineering. (s. f.). *Fresh concrete properties and tests* [Presentación de cátedra, Concrete Technology]. Zagazig University.

### 6.5.3 Bases de Datos y Datasets Científicos (APA 7.ª edición)

Broyles, J. M. (2023). *Compiled dataset of concrete mixture environmental product declarations in the U.S.A.* (Versión revisada el 6 de noviembre de 2023) [Conjunto de datos]. *(Compilado de 39.213 declaraciones ambientales; base limpia de referencia en HormigónIA: 35.755 EPD estructurales a 28 días).*

ISRIC — World Soil Information. (s. f.). *SoilGrids 2.0: Global gridded soil information (250 m resolution)* [Base de datos cartográfica]. ISRIC.

Macrostrat. (s. f.). *Macrostrat geologic map database* [Base de datos geológica regional]. University of Wisconsin–Madison.

Yeh, I.-C. (2007). *Concrete compressive strength* [Conjunto de datos]. UCI Machine Learning Repository. *(1.030 ensayos experimentales depurados a 1.005 mezclas únicas empleadas en el modelo de referencia Gradient Boosting).*

Yeh, I.-C. (2009). *Concrete slump test* [Conjunto de datos]. UCI Machine Learning Repository. *(103 mezclas experimentales de asentamiento, flujo y resistencia a 28 días).*

> [!IMPORTANT]
> **Recordatorio final de responsabilidad profesional:** *HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.*
