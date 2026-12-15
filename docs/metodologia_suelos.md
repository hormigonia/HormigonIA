# Especificación Técnica Integral: Geotecnia y Laboratorio de Suelos (Lecciones 1 a 10)

Fuentes: Serie "TERRENOS" (Lecciones 1 a 10) – Canal *MATERIALES DE CONSTRUCCIÓN*.
Unidad base interna de laboratorio: gramos (`g`), centímetros cúbicos (`cm³`), milímetros (`mm`) y humedad en decimal o porcentaje (`%`) claramente tipado. Convertir a `kg/m³` (`× 1000`) o `kN/m³` (`× 9.81`) únicamente al renderizar en UI.

---

## Módulo 0: Clasificación Base de Terrenos (`T1` / `T2` / `T3`) y Presiones Admisibles (Lecciones 1 y 2)

### 0.1. Clasificador de Grupo de Terreno (CTE DB-SE-C)
Alimenta directamente al selector de terreno del Módulo 4 (Reconocimiento del Terreno):
- **Grupo `T1` (Favorable):** Poca variabilidad litológica; práctica habitual de cimentación directa con zapatas aisladas.
- **Grupo `T2` (Intermedio):** Cierta variabilidad/heterogeneidad, soluciones de cimentación variadas en la zona, o rellenos antrópicos de espesor **<= 3.0 m**.
- **Grupo `T3` (Desfavorable):** Se activa automáticamente si se marca **cualquiera** de estas condiciones:
  - Suelos expansivos (arcillas con hinchamiento/retracción por humedad)
  - Suelos colapsables (limo-yesíferos, limo-arenosos metaestables, rellenos flojos)
  - Suelos blandos o sueltos
  - Terrenos kársticos en yesos, sales o calizas (riesgo de cavidades/simas)
  - Terrenos muy variables en composición y estado
  - Rellenos antrópicos incontrolados o vertederos con espesor **> 3.0 m**
  - Zonas susceptibles de sufrir deslizamientos
  - Rocas volcánicas en coladas delgadas o con cavidades
  - Terrenos con pendiente / desnivel **> 15°**
  - Suelos residuales o terrenos de marismas

**Alertas automáticas:**
- Si es **`T3`**: el cuadro estándar del CTE no aplica; requiere campaña geotécnica específica hasta estrato firme y cimentaciones especiales/profundas.
- Si es **suelo expansivo**: sugerir ensayos *Lambe*, *Presión de hinchamiento en edómetro* e *Hinchamiento libre*.
- **Flag `suelo_salino_o_agresivo`:** presencia de sales solubles o pH en solución saturada <= 8.5 / tendencia ácida. Si está activo, emitir alerta vinculada al módulo de hormigón para especificar cementos/hormigones resistentes a agresividad química.

### 0.2. Presiones Admisibles Orientativas (Pre-dimensionado)
> **Aviso obligatorio en UI:** *"Valores orientativos para anteproyecto; no reemplazan ensayos in situ ni de laboratorio."* (`1 MPa = 1 N/mm² ≈ 10 kg/cm² = 1000 kN/m²`).

| Categoría | Tipo / Compacidad / Consistencia | Presión admisible (`MPa`) | Condiciones / Notas |
|---|---|---|---|
| **Rocas sanas** | Ígneas y metamórficas sanas (granito, basalto, gneis) | hasta `10.0` | No meteorizadas |
| **Rocas sanas** | Metamórficas sanas (esquistos, pizarras) | hasta `3.0` | No meteorizadas |
| **Rocas sanas** | Sedimentarias sanas (limolitas, areniscas, calizas) | `1.0` – `4.0` | No meteorizadas |
| **Rocas sanas** | Arcillosas sanas | `0.5` – `1.0` | No meteorizadas |
| **Rocas** | Diaclasadas (espaciamiento > 0.30 m, salvo arcillosas) | hasta `1.0` | — |
| **Granulares** | Gravas / grava-arena (predominio grava) – Muy densa | `> 0.60` | Requiere `B >= 1.0 m` y N.F. a profundidad `> B` bajo base |
| **Granulares** | Gravas / grava-arena (predominio grava) – Med. densa | `0.20` – `0.60` | Requiere `B >= 1.0 m` y N.F. a profundidad `> B` bajo base |
| **Granulares** | Gravas / grava-arena (predominio grava) – Suelta | `< 0.20` | Requiere `B >= 1.0 m` y N.F. a profundidad `> B` bajo base |
| **Granulares** | Arenas – Muy densa | `> 0.30` | Requiere `B >= 1.0 m` y N.F. a profundidad `> B` bajo base |
| **Granulares** | Arenas – Medianamente densa | `0.10` – `0.30` | Requiere `B >= 1.0 m` y N.F. a profundidad `> B` bajo base |
| **Granulares** | Arenas – Suelta | `< 0.10` | Requiere `B >= 1.0 m` y N.F. a profundidad `> B` bajo base |
| **Cohesivos** | Arcillas duras | `0.30` – `0.60` | — |
| **Cohesivos** | Arcillas muy firmes | `0.15` – `0.30` | — |
| **Cohesivos** | Arcillas firmes | `0.075` – `0.15` | — |
| **Cohesivos** | Arcillas y limos muy blandos (alta humedad) | `< 0.075` | Estudio especial de asientos/consolidación |

---

## Módulo 1: Propiedades Físicas y Modelo Trifásico (Lección 3)

### 1.1. Variables Base
- **Volúmenes (`cm³`):** `Vs` (sólidos), `Vw` (agua), `Vg` (aire/gas), `Vp = Vw + Vg` (poros), `Vt = Vs + Vp` (total).
- **Pesos (`g`):** `Ps` (sólidos secos), `Pw = Pt - Ps` (agua), `Pg = 0` (gas), `Pt = Ps + Pw` (peso total natural).
- **Constante:** `gamma_w = 1.0 g/cm³`.

### 1.2. Fórmulas
- **Densidad real (partículas):** `gamma_s = Ps / Vs`
- **Densidad aparente seca:** `gamma_d = Ps / Vt`
- **Densidad aparente natural:** `gamma_nat = Pt / Vt = (Ps + Pw) / (Vs + Vp)`
- **Peso específico sumergido (Arquímedes):** `gamma_sum = (Ps - (Vs * gamma_w)) / Vt`
- **Porosidad (`n`):** `n = Vp / Vt = 1 - (gamma_d / gamma_s) = e / (1 + e)` *(decimal `0..1`, mostrar en `%`)*
- **Índice de poros (`e`):** `e = Vp / Vs = (gamma_s / gamma_d) - 1 = n / (1 - n)`
- **Humedad (`w`):** `w = Pw / Ps = (Pt - Ps) / Ps` *(mostrar en `%` multiplicando por `100`)*
- **Grado de saturación (`Sr`):** `Sr = Vw / Vp = (w * gamma_s) / (e * gamma_w) = (w * gamma_s * (1 - n)) / (n * gamma_w)` *(rango físico: `0%` a `100%`)*

### 1.3. Rangos Típicos (Alertas No Bloqueantes en UI)
- `gamma_s`: `2.65` – `2.90 g/cm³`
- `gamma_d`: `1.30` – `1.90 g/cm³` *(volcánicos/eólicos: `0.60` – `1.20 g/cm³`)*
- `gamma_nat`: `1.50` – `2.10 g/cm³`
- `n`: Arenas `30%` – `50%`; Arcillas naturales hasta `89%` (recién sedimentadas hasta `96%`)
- `e`: `0.30` – `1.30` *(suelos muy flojos/orgánicos pueden superar `3.0`)*
- `w`: Granulares `5%` – `8%`; Cohesivos `60%` – `70%` (arcillas expansivas > 70%)

### 1.4. Caso de Prueba Obligatorio (Unit Test)
- **Entradas:** Probeta cilíndrica `D = 5 cm`, `h = 10 cm`, `Ps = 365.75 g`, `gamma_s = 2.7 g/cm³`.
- **Esperados (con `Math.PI`, tolerancia `±0.2%`):** `Vt ≈ 196.35 cm³`, `Vs = 135.46 cm³`, `Vp ≈ 60.89 cm³`, `n ≈ 31.01%`, `e ≈ 0.4495` (`44.95%`).

---

## Módulo 2: Límites de Atterberg, Casagrande e Índice de Consistencia (Lecciones 4 y 5)
*(Aplica exclusivamente a suelos cohesivos / grano fino)*

### 2.1. Límite Plástico (`LP`) y Límite Líquido (`LL`)
- **`LP`:** 3 a 5 determinaciones (cilindros de 3 mm). Por recipiente `i`: `Pw_i = P_rec_hum_i - P_rec_sec_i`, `Ps_i = P_rec_sec_i - P_rec_i`, `w_i (%) = (Pw_i / Ps_i) * 100`. `LP = promedio(w_i)`.
- **`LL` (Cuchara de Casagrande):** Humedad a `N = 25` golpes (cierre de surco >= 13 mm, caída 10 mm). Con 3 a 5 pares `(N_i, w_i)` por encima y por debajo de 25 golpes, calcular por regresión logarítmica sobre `(log10(N_i), log10(w_i))` (UNE) o `(log10(N_i), w_i)` (ASTM) y evaluar en `N = 25`. Mostrar gráfico interactivo.
- **Índice de Plasticidad (`IP`):** `IP = LL - LP`.
  - `IP = 0`: no plástico | `0 < IP < 4`: poco arcilloso | `10 <= IP <= 20`: arcilloso | `IP > 20`: muy arcilloso.

### 2.2. Carta de Plasticidad de Casagrande
- Línea A: `IP_A = 0.73 * (LL - 20)` | Vertical divisoria: `LL = 50`.
  - `LL < 50` y `IP >= IP_A`: **`CL`** (Arcilla baja plasticidad; franja `4 <= IP <= 7`: zona `CL-ML`)
  - `LL >= 50` y `IP >= IP_A`: **`CH`** (Arcilla alta plasticidad)
  - `LL < 50` y `IP < IP_A`: **`ML` / `OL`** (Limo/orgánico baja plasticidad)
  - `LL >= 50` y `IP < IP_A`: **`MH` / `OH`** (Limo/orgánico alta plasticidad)

### 2.3. Índice de Consistencia (`IC`)
- `IC = (LL - w_nat) / IP`
  - `> 1.00`: Dura (`> 100 kN/m²`) | `≈ 1.00`: Semidura (`~100 kN/m²`) | `0.75 – 1.00`: Firme (`~100 kN/m²`) | `0.50 – 0.75`: Blanda (`~40 kN/m²`) | `0.25 – 0.50`: Pastosa (nula) | `0.00 – 0.25`: Semifluida (nula) | `< 0.00`: Fluida (nula).

### 2.4. Casos de Prueba (Unit Tests)
- **Caso L4:** Puntos LL `(37, 15%), (28, 22%), (19, 26%), (13, 33%)` -> `LL ≈ 23.90%`, `LP = 5.42%`, `IP ≈ 18.48%` -> **`CL`**.
- **Caso L5:** Puntos clave LL `(30, 30%)` y `(17, 45%)` -> `LL ≈ 35.77%` (lineal) / `36.05%` (doble log), `LP = 17.29%`, `IP ≈ 18.48%–18.76%` -> **`CL`**.

---

## Módulo 3: Granulometría de Suelos y Clasificación USCS (Lecciones 6 y 7)

### 3.1. Selector de Normativa (Tamices de Corte)
- **ASTM / USCS:** Grava retenida en Nº 4 (`4.75/4.76 mm`), Arena entre Nº 4 y Nº 200 (`0.074/0.075 mm`), Finos pasan Nº 200.
- **UNE / CTE:** Grava retenida en `2.0 mm`, Arena entre `2.0 mm` y `0.08 mm`, Finos pasan `0.08 mm`.

### 3.2. Fracciones, `D10`/`D30`/`D60` y Coeficientes
- `%Finos = %Pasa(tamiz_finos)` | `%Fraccion_Gruesa = 100 - %Finos`
- `%Grava_total = %Ret_acum(tamiz_corte_grava)` | `%Arena_total = %Pasa(tamiz_corte_grava) - %Finos`
- Sobre fracción gruesa (criterio formal USCS): `%Grava_fg = (%Grava_total / %Fraccion_Gruesa) * 100` y `%Arena_fg = (%Arena_total / %Fraccion_Gruesa) * 100`.
- **Interpolación logarítmica para `T` en `{10, 30, 60}`:**
  - `log10(D_T) = log10(d_inf) + ((T - p_inf) / (p_sup - p_inf)) * (log10(d_sup) - log10(d_inf))`
- **Coeficientes:** `Cu = D60 / D10` | `Cc = (D30 ^ 2) / (D10 * D60)`.

### 3.3. Reglas de Clasificación Rápida
- `%Finos > 50%`: **Suelo fino** -> enlazar a Módulo 2 (Atterberg/Casagrande).
- `%Finos <= 50%`: **Suelo grueso** -> **`G`** si `%Grava_fg > 50%`, **`S`** si `%Arena_fg >= 50%`.
  - **Bien graduado (`W`):** `(1 <= Cc <= 3)` Y (`Cu > 4` para `G`, o `Cu > 6` para `S`).
  - **Pobremente graduado (`P`):** en caso contrario.

### 3.4. Casos de Prueba (Unit Tests)
- **Caso L6:** `D60 = 6.3`, `D30 = 1.25`, `D10 = 0.16` -> `Cu = 39.38`, `Cc = 1.55`. Con 54% grava (UNE) -> **`GW`**; con 41.5% grava y 56.5% arena (ASTM) -> **`SW`**.
- **Caso L7 (UNE):** `D10 = 0.367`, `D30 = 5.495`, `D60 = 19.851` -> `Cu = 54.16`, `Cc = 4.15` -> **`GP`**.

---

## Módulo 4: Planificación de Reconocimiento del Terreno (Lección 8)

- **Tipo de construcción:** `C0` (`< 4` plantas y `< 300 m²`), `C1` (`< 4` plantas y `>= 300 m²`), `C2` (`4–10` plantas), `C3` (`11–20` plantas), `C4` (`> 20` plantas o singulares).
- **Reglas base:** Mínimo absoluto **3 puntos** (perímetro de la planta edificada + centro; nunca en patios sin carga). Referencia del video: `C2` + `T1` -> distancia máx. `30 m`, profundidad mín. `12 m` bajo nivel final de excavación/cimentación.
- **Selector Calicata vs. Sondeo:**
  - **Calicata / Pozo:** solo si `profundidad < 4 m` AND `nivel_freatico == false` AND `terreno_excavable == true` AND `requiere_SPT == false` *(alerta: entibar si supera `1.5–2.0 m`)*.
  - **Sondeo Mecánico:** en cualquier otro caso (gran profundidad, bajo nivel freático, roca, SPT o muestras inalteradas).

---

## Módulo 5: Ensayo de Penetración Estándar – SPT (Lección 9)

- Norma: UNE-EN ISO 22476-3 (maza `63.5 kg`, caída `76.2 cm`, 3 tramos de `15 cm`).
- Entradas por profundidad `z (m)`: `N0_15` (asiento, **nunca** se suma), `N15_30`, `N30_45`.
- **Regla de rechazo:** Si `N0_15 >= 50` OR `N15_30 >= 50` OR `N30_45 >= 50` -> resultado = **`"R"`** (graficar como `100`). Si no: `N_SPT = N15_30 + N30_45`.
- **Gráfico:** Eje X = `N_SPT`, Eje Y invertido = Profundidad `z (m)`.
- **Casos de prueba:** `z = 5.0 m (10/13/16) -> 29` | `z = 12.5 m (20/45/51) -> "R"` (`100` en gráfico).

---

## Módulo 6: Compactación – Ensayo Proctor y Control en Obra (Lección 10)

- **Presets (permitir editar volumen y golpes para soportar ASTM/IRAM además de UNE):**
  - *Proctor Normal (UNE):* `V_molde = 1000 cm³`, maza `2.5 kg`, caída `305 mm`, `3` capas, `26` golpes/capa.
  - *Proctor Modificado (UNE):* `V_molde = 2320 cm³`, maza `4.54 kg`, caída `457 mm`, `5` capas, `60` golpes/capa.
- **Cálculo por punto (5–6 determinaciones):**
  1. Humedad `w (%)` desde submuestra (~120 g): `P_suelo_sub = P_tara_sec - P_tara`, `P_agua_sub = P_tara_hum - P_tara_sec`, `w (%) = (P_agua_sub / P_suelo_sub) * 100`.
  2. Densidad seca molde: `P_humedo = P_molde_suelo_agua - P_molde`, `P_seco = (P_humedo * 100) / (100 + w)`, `gamma_d = P_seco / V_molde`.
- **Curva Proctor:** Ajustar polinomio suave sobre `(w, gamma_d)` para obtener `gamma_d_max` y `w_opt`.
- **Control en obra:** `gamma_d_obra = P_sec / V` | `GC (%) = (gamma_d_obra / gamma_d_max) * 100`. **`APROBADO`** si `GC >= exigencia` (default `95%`); **`RECHAZADO`** si es menor.
- **Casos de prueba:**
  - Punto 1: `P_molde_suelo_agua = 6925 g`, `P_molde = 5230 g`, `V = 1000 cm³`, `w = 10.96%` -> `gamma_d = 1.53 g/cm³`.
  - Control de obra: `gamma_d_max = 1.75 g/cm³`, testigo `D = 6 cm, h = 10 cm`, `P_nat = 534.94 g`, pérdida `63 g` (`P_sec = 471.94 g`) -> `gamma_d_obra ≈ 1.67 g/cm³` -> `GC ≈ 95.4%` -> **`APROBADO`**.

---

## Validaciones Globales Obligatorias (Reglas del Juez)
1. Cero salidas `NaN`, `Infinity` o `undefined` ante campos vacíos, ceros o negativos.
2. En Modelo Trifásico: `Vt >= Vs > 0`, `Pt >= Ps > 0`, `Sr <= 100%` (marcar error físico si `Sr > 100%`).
3. En Atterberg: alertar si `LP > LL` (`IP` no puede ser negativo).
4. En Granulometría: no inventar `D10/D30/D60` fuera de rango si `%Pasa` no cruza el valor; indicar que requiere sedimentación si `%Finos > 10%`.
5. En Proctor: exigir al menos 3 puntos con datos a ambos lados del pico para estimar `gamma_d_max` y `w_opt`.
