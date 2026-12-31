# Capítulo 2 — Laboratorio de Áridos: Caracterización, Homogeneidad y Mezclas de Fuller

**Módulo en la aplicación:** `Laboratorio de Áridos`  
**Normativa de referencia:** `CIRSOC 200-24 (Cap. 3 y Anexo A2-2)` · `IRAM 1505 / 1512 / 1520 / 1525 / 1531 / 1532 / 1533 / 1540 / 1548 / 1622 / 1627 / 1647 / 1674 / 1682 / 1687-1 / 1687-2 / 1700` · `ASTM C29 / C33 / C87 / C117 / C127 / C128 / C131 / C136 / C566 / D2419` · `UNE-EN 933 (933-1 / 933-2 / 933-3 / 933-4 / 933-8) / 1097 / 12620 / 1744-1` · `UNE 7238`

> [!NOTE]
> Entre el **65 % y el 80 % del volumen absoluto** de un hormigón estructural está ocupado por áridos (arenas y gravas). En consecuencia, casi cualquier error de dosificación en obra nace en el acopio: medir arena esponjada por volumen sin corregir la humedad del día, ignorar el polvo adherido que impide pegar a la pasta, o combinar fracciones sin conocer sus huecos y su granulometría real. Este capítulo recorre de punta a punta las **8 áreas técnicas** de **`Laboratorio de Áridos`**, que hereda automáticamente la **serie de tamices del marco reglamentario del proyecto** (`IRAM/ASTM` en `AR`/`US` y `UNE-EN/ISO` en `ES`), deriva el **origen natural o reciclado** directamente de la clasificación del lote sin campos duplicados, y agrupa la **biblioteca de lotes** y la **verificación física del Capítulo 3 de `CIRSOC 200-24`** en paneles desplegables bajo demanda para mantener despejada la vista principal de carga.

---

## Mapa Operativo de `Laboratorio de Áridos`

| Sección | Bloque en la Interfaz | Normativa / Alcance | Qué Resuelve | Qué Sincroniza con Hormigón |
| :-: | :--- | :--- | :--- | :--- |
| **2.1** | **Árido Activo, Registro de Lotes e Iteraciones** | Gestión de Calidad | Trazabilidad por lote individual (`#0001`), estados (*En curso / Activo / Archivado*), 5 estimadores estadísticos y semáforo de homogeneidad (`CV`, $s(MF)$) | Bloqueo de lotes incompletos y selección independiente por columna (`arena`, `gravilla`, `grava`, `grava2`) |
| **2.2** | **Física → Módulos 1 y 2** | `IRAM 1520 / 1533 / 1548` · `ASTM C29 / C127 / C128` | $\rho_{\text{conj}}$, $\rho_{\text{rel}}$, oquedad $O(\%)$, coeficiente de aporte $C_a$, $V_{\text{conj}}$ y demanda mínima de pasta $V_{\text{pasta}}$ | Densidad aparente (`kg/m³`) y coeficiente de aporte $C_a$ (incluidos áridos livianos y pesados) |
| **2.3** | **Física → Módulo 3** | `IRAM 1520 / 1533` · `ASTM C566 / C128` · `UNE-EN 1097-5` | Humedad superficial $H(\%)$, parábola de esponjamiento $K_{\text{ent}}$, volumen corregido $V_{\text{obra}}$, $H_{\text{eq}}$ e historial diario de humedad | Humedad equivalente en masa (`kg/m³`) para corregir el agua y los pesos de pastón |
| **2.4** | **Física → Módulo 5** | `IRAM 1520 / 1533 / ASTM C127–128` | Ensayo Saturado y Superficie Seca (`SSS`), coeficiente de absorción $Ab(\%)$ y dictamen diferenciador *Natural vs. Reciclado (`RCD`)* | Porcentaje de absorción $Ab(\%)$ en la tabla de componentes para el balance neto de agua |
| **2.5** | **Mecánica / Geométrica → Módulos 4 y 6** | `IRAM 1532 / 1687-1 / 1687-2 / 1525 / 1512 / 1622` · `UNE-EN 933-3 / 933-4` | Desgaste Los Ángeles (`LA`), Índice de Lajas ($I_{\text{lajas}}$), Coeficiente de Forma ($C_f$) con Asistente Pie de Rey, Sanidad (`IRAM 1525`) y Mortero (`IRAM 1512 / 1622`) | Verificación de aptitud mecánica y advertencias reológicas en *Asesor Técnico de Materiales* |
| **2.6** | **Química / Calidad → Módulos 4 y 7** | `IRAM 1540 / 1647 / 1674 / 1682` · `ASTM D2419 / C117` · `UNE-EN 933-1 / 933-8` | Finos por lavado (`IRAM 1540`, $< 0.063/0.075\text{ mm}$), efecto camisa, Equivalente de Arena (`EA`, `IRAM 1682`), $\text{Cl}^-$, $\text{SO}_3$ (`IRAM 1647`), `RAS` (`IRAM 1674`) y Piritas ($\Delta S$) | Reglas del *Asesor Técnico de Materiales* y compatibilidad según hormigón en masa, armado o pretensado |
| **2.7** | **Granulometría y Mezclador de Fuller** | `IRAM 1505 / ASTM C136 / UNE-EN 933-2` | Curva pasante (`ASTM/IRAM` vs. `UNE/ISO`), $MF$, $MG$, fracción $d/D$, huso de arena y dosificación óptima de 2, 3 o 4 áridos contra $100\sqrt{d/D}$ | Pesos retenidos por tamiz, determinación automática de $D_{\max}$ y cálculo de compacidad |
| **2.8** | **Verificador `CIRSOC 200-24` y `RAS` (panel desplegable)** *(solo `AR`)* | `CIRSOC 200-24 Cap. 3 / Anexo A2-2` | Compensación de finos `LFAG` (art. 3.2.4.3.c), husos Tablas 3.3 y 3.5, no monogranularidad ($\le 45\%$), forma/abrasión (Tabla 3.7) y evaluador único `RAS` Anexo A2-2 ($R0$–$R3$, $S1$–$S4$, $V$–$ZZ$) | Auditoría de pliego argentino `CIRSOC 200-24` y prescripción de tope de $\text{Na}_2\text{O}_{\text{eq}}$ / adiciones minerales |

---

## 2.1 Trazabilidad por Lote Individual, Ciclo de Vida y Consolidación Estadística de Iteraciones

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Un error histórico de las planillas tradicionales consistía en guardar "una mezcla de ensayo" con tres o cuatro áridos metidos juntos dentro de un mismo registro. Si el jefe de planta quería cambiar únicamente la arena manteniendo la piedra partida anterior, o combinar una gravilla de una cantera con una grava de otra, el sistema rígido no lo dejaba.

En HormigónIA cada lote representa **un único árido individual** identificado con un código permanente e irrepetible (`#0001`, `#0002`, etc.) y su propio historial de réplicas. Esto aporta tres ventajas concretas al laboratorio:

1. **Combinación libre en Dosificación:** en **`Laboratorio de Hormigón`** podés elegir diseñar con 2, 3 o 4 áridos seleccionando cualquier lote completo de la biblioteca para cada fracción, mientras la app impide por seguridad asignar el mismo código de lote en dos columnas distintas.
2. **Carga progresiva sin perder ensayos:** si un técnico termina al mediodía la granulometría y las densidades pero deja la absorción en remojo 24 horas para el día siguiente, puede guardar el lote igual: queda marcado como **`En curso`** (*borrador*) para retomarlo luego, pero **bloqueado en Dosificación** para que nadie arme una fórmula estructural con datos faltantes.
3. **Control estadístico de acopios variables:** cuando un camión trae una partida algo más húmeda o más fina que la de ayer, en lugar de pisar el ensayo original podés sumar una **nueva iteración (réplica)** dentro del mismo lote y dejar que la plataforma calcule el promedio, la mediana o un valor conservador, encendiendo un semáforo de homogeneidad si el acopio se dispersa demasiado.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### Ciclo de vida del lote y los 5 ensayos básicos obligatorios

La verificación de completitud exige exactamente **5 bloques básicos válidos** para habilitar un lote como **`Activo`** dentro de **`Laboratorio de Hormigón`**:

1. **Densidad Aparente / de Conjunto** ($\rho_{\text{conj}}$ válida).
2. **Densidad Relativa Seca** ($\rho_{\text{rel}}$ válida).
3. **Humedad Superficial** ($H$ calculada).
4. **Absorción de Agua** ($Ab$ calculada).
5. **Granulometría** (peso total tamizado $> 0\text{ g}$).

Si falta cualquiera de esos 5 bloques, `status` permanece en **`draft` (`En curso`)**. Los ensayos mecánicos y químicos (`Los Ángeles`, `Lajas`, `C_f`, `EA`, `Cl⁻`, `SO₃`, `RAS`, `Piritas`) se auditan por bloque (*completo / parcial / vacío*) y alimentan las alertas del asesor sin impedir el guardado parcial ni exigir datos en blanco inventados. Los lotes nunca se destruyen físicamente: pueden pasar a estado **`Archivado`** para mantener trazabilidad en mezclas históricas ya dosificadas.

#### Edición inteligente: completar, corregir o sumar iteración

Cuando se edita un lote guardado y se presiona **`Guardar cambios en Lote`**:

- Si únicamente se completaron casilleros que estaban vacíos (sin alterar ensayos previos), la app actualiza la réplica activa directamente sin interrumpir al operador.
- Si se modificó el resultado de algún ensayo ya cargado, el sistema compara campo por campo y abre el diálogo comparativo (`Anterior` vs. `Nuevo`), ofreciendo dos caminos explícitos:
  1. **Reemplazar valores actuales:** corrige un error de tipeo o pesada en la réplica cargada.
  2. **Sumar como Nueva Iteración (`Réplica #N`):** conserva intactas las lecturas anteriores y agrega una nueva réplica cronológica al historial estadístico del lote.

#### Consolidación estadística y semáforo de homogeneidad

Dada una lista de $n \ge 1$ iteraciones activas ($1 \le n \le 50$), la plataforma re-evalúa cada réplica en sus propiedades físicas, mecánicas, granulométricas y químicas, y consolida cada valor mediante el estimador seleccionado ($s$ denota el desvío estándar muestral con $n - 1$ grados de libertad):

| Estimador Estadístico | Definición Matemática | Criterio Técnico de Uso |
| :--- | :--- | :--- |
| **`mean`** | $\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i$ | Estándar para acopios estables y homogéneos. |
| **`median`** | $P_{50}$ (valor central o promedio de los dos centrales) | Robusto frente a un ensayo aislado mal muestreado. |
| **`trimmed`** | Si $n \ge 4$: media descartando el mínimo y el máximo. Si $n = 3$: media de $\{x_i : \|x_i - \bar{x}\| \le 1.35 s\}$. | Depura valores atípicos extremos en campañas con $\ge 3$ réplicas. |
| **`conservative`** | $\bar{x} + 1.28 s$ si la variable perjudica al crecer ($H, Ab, LA, I_{\text{lajas}}$, sanidad, finos, $\text{Cl}^-, \text{SO}_3, \Delta S$); $\max(0, \bar{x} - 1.28 s)$ si perjudica al bajar ($C_f$, mortero, $EA$). | Cuantil ~90 % / ~10 % del lado de la seguridad para acopios heterogéneos. |
| **`latest`** | $x_n$ (última iteración activa registrada) | Cuando cambió la veta o la entrega y las réplicas viejas quedaron solo como historial. |

Las propiedades derivadas acopladas ($\text{Coeficiente de Aporte } C_a$, $\text{Oquedad } O$ y $\text{Humedad Equivalente } H_{\text{eq}}$) se recalculan a partir de las magnitudes consolidadas ($\rho_{\text{conj}}, \rho_{\text{rel}}, H$) para conservar consistencia termodinámica exacta.

Para el **semáforo de homogeneidad**, cuando existen $n \ge 2$ réplicas activas, la plataforma calcula el coeficiente de variación $\text{CV} = \frac{s}{\bar{x}} \times 100$ en seis propiedades clave ($\rho_{\text{conj}}, \rho_{\text{rel}}, Ab, LA, EA, \text{Finos}$) siempre que $\bar{x} > 0.05$ (evitando divisiones inestables cerca de cero), junto con el desvío del Módulo de Finura $s(MF)$:

- **Verde (`ok` — Homogéneo):** $\text{CV}_{\max} \le 8.0\%$ **y** $s(MF) \le 0.15$.
- **Ámbar (`warn` — Variabilidad moderada):** $\text{CV}_{\max} \le 18.0\%$ **y** $s(MF) \le 0.30$.
- **Rojo (`bad` — Heterogéneo):** $\text{CV}_{\max} > 18.0\%$ **o** $s(MF) > 0.30$ (emite advertencia obligatoria para revisar muestreo y acopio).

**Cotas de validación física automática:** se admiten entre `1` y `50` iteraciones activas por lote, utilizando uno de los cinco estimadores disponibles (*Media*, *Mediana*, *Recortada*, *Conservador* o *Último*), y cada réplica debe respetar las cotas físicas individuales.

#### Guardado en el dispositivo, nube y respaldo portable

Los lotes se guardan en el propio dispositivo cuando trabajás sin conexión (o sin iniciar sesión) y, al iniciar sesión en HormigónIA, se sincronizan en la nube bajo la obra correspondiente (o *"Obra Personal"* por defecto). La exportación e importación integrada en la biblioteca desplegable admite un **archivo de respaldo local** (de hasta **`5 MB`**) y aplica **fusión segura sin sobreescritura**: omite códigos ya existentes para preservar intacta la trazabilidad previa.

### 3. Paso a paso en la app

1. En **`Laboratorio de Áridos`**, elegí **Árido a Ensayar** (`Arena`, `Gravilla`, `Grava` o `Grava 2`) y su **Clasificación / Origen del Árido** (natural o reciclado; este dato alimenta de forma directa los criterios de absorción sin duplicarse). La **serie de tamices** se hereda automáticamente del marco reglamentario único definido en **`Proyecto y Obra`** (`IRAM/ASTM` en `AR`/`US` o `UNE-EN/ISO` en `ES`).
2. Escribí un **Nombre / Referencia del Lote** descriptivo (por ejemplo, `Arena Paraná Corralón Norte`) y cargá los ensayos disponibles en las sub-pestañas **Física**, **Mecánica / Geométrica** y **Química / Calidad**.
3. Pulsá **`Guardar como Nuevo Lote (#0001)`**. Si completaste los 5 básicos, el panel desplegable **Registro de Lotes Individuales de Áridos** (biblioteca de lotes) lo mostrará como **`Activo`**; si quedó incompleto, aparecerá **`En curso`**.
4. Para agregar una nueva toma de muestras al mismo material, abrí el lote desde **`Abrir lote guardado...`**, modificá las pesadas de la nueva muestra, elegí **`Sumar como Nueva Iteración`** en el diálogo y seleccioná el **Modelo estadístico** deseado en el panel **Iteraciones y Estadística de Homogeneidad**.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Una planta ensaya **4 réplicas reales** de un mismo acopio de arena rodada (`ASTM`, hormigón `armado`):

| Réplica | $\rho_{\text{conj}}$ ($\text{kg/dm}^3$) | $\rho_{\text{rel}}$ ($\text{g/cm}^3$) | $H$ (%) | $Ab$ (%) | Finos (%) | $EA$ (%) | $MF$ |
| :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **#1** | `1.62` | `2.63` | `4.80` | `0.60` | `2.10` | `79.0` | `2.99` |
| **#2** | `1.65` | `2.65` | `5.40` | `0.65` | `2.30` | `77.0` | `3.04` |
| **#3** | `1.64` | `2.64` | `5.10` | `0.62` | `2.20` | `78.0` | `3.08` |
| **#4** | `1.69` | `2.66` | `6.30` | `0.73` | `2.60` | `74.0` | `3.12` |

Al consolidar las cuatro réplicas, la plataforma devuelve el diagnóstico de homogeneidad en todos los estimadores (`4` activas, `CV máx. = 9.4 %`, `s(MF) = 0.05` $\to$ nivel **Ámbar — "Variabilidad moderada"** por dispersión entre humedades/absorciones) y los siguientes valores consolidados:

| Modelo Estadístico | $\rho_{\text{conj}}$ ($\text{kg/dm}^3$) | $\rho_{\text{rel}}$ ($\text{g/cm}^3$) | $O$ (%) | $C_a$ | $H$ (%) | $H_{\text{eq}}$ ($\text{kg/m}^3$) | $Ab$ (%) | $MF$ | Finos (%) | $EA$ (%) |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **`mean`** | `1.65` | `2.645` | `37.62` | `0.6238` | `5.40` | `89.10` | `0.65` | `3.06` | `2.30` | `77.00` |
| **`median`** | `1.645` | `2.645` | `37.81` | `0.6219` | `5.25` | `86.36` | `0.64` | `3.05` | `2.25` | `77.50` |
| **`trimmed`** | `1.645` | `2.645` | `37.81` | `0.6219` | `5.25` | `86.36` | `0.64` | `3.05` | `2.25` | `77.50` |
| **`conservative`** | `1.65` | `2.645` | `37.62` | `0.6238` | `6.23` | `102.79` | `0.72` | `3.06` | `2.58` | `74.23` |
| **`latest`** | `1.69` | `2.66` | `36.47` | `0.6353` | `6.30` | `106.47` | `0.73` | `3.12` | `2.60` | `74.00` |

Observá el criterio físico del modo **`conservative`**: mientras $H$ y $Ab$ suben al cuantil superior ($\bar{x} + 1.28 s$, pasando $H$ de `5.40%` a `6.23%` y $H_{\text{eq}}$ de `89.10` a `102.79 kg/m³`), el Equivalente de Arena $EA$ **baja** al cuantil inferior ($\bar{x} - 1.28 s = 74.23\%$), advirtiendo que una fracción del acopio entra en la zona límite `70–75%`.

### 5. Claves operativas y buenas prácticas de mejora

- **Guardar cada lote al finalizar la edición para sincronizar Dosificación:** confirmar el guardado tras actualizar tamices o densidades asegura que **`Laboratorio de Hormigón`** consuma inmediatamente los parámetros más recientes (apoyándote en el indicador de cambios pendientes).
- **Asignar un código independiente a cada cantera o granulometría:** abrir un lote nuevo (`➕ Nuevo lote en blanco`) por proveedor mantiene la trazabilidad limpia y reserva las iteraciones estadísticas para re-muestreos del **mismo material**.

---

## 2.2 Densidades ($\rho_{\text{conj}}, \rho_{\text{rel}}$), Oquedad ($O$), Coeficiente de Aporte ($C_a$) y Demanda de Pasta

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Un metro cúbico aparente de arena o piedra partida en el acopio **no es roca sólida de punta a punta**: entre grano y grano queda aire. Para diseñar un hormigón que cierre exactamente en $1.000\text{ litros}$ dentro de la hormigonera necesitamos distinguir dos densidades que suenan parecidas pero miden cosas completamente distintas:

- **Densidad de conjunto o aparente ($\rho_{\text{conj}}$):** cuánto pesa $1\text{ litro}$ del recipiente lleno con arena o grava *tal como se acomoda* en el balde de ensayo (granos + huecos de aire entre ellos). Sirve para convertir volúmenes de obra en kilos y estimar cuánto vacío deja el esqueleto pétreo.
- **Densidad relativa seca ($\rho_{\text{rel}}$):** cuánto pesa $1\text{ cm}^3$ de la **roca maciza sola**, sin ningún aire entre partículas, medida sumergiendo la muestra seca en una probeta con agua y leyendo el volumen desplazado.

La relación entre ambas revela el **porcentaje de oquedad ($O$)**, es decir, qué fracción del balde es aire puro que la **pasta de cemento** (cemento + agua + aditivos) tendrá que rellenar como mínimo para no dejar nidos de abeja.

### 2. El motor matemático y normativo (Nivel Ingeniería)

Relaciones físicas aplicadas para densidades, aporte y vacíos:

$$\rho_{\text{conj}} = \frac{M_{\text{lleno}} - M_{\text{rec}}}{1000 \cdot V_{\text{rec}}}\;\left[\text{kg/dm}^3\right], \qquad \rho_{\text{rel}} = \frac{M_{\text{seco}}}{V_{\text{fin}} - V_{\text{ini}}}\;\left[\text{g/cm}^3\right]$$

La densidad aparente en unidades de planta es $\text{densBulk} = 1000 \cdot \rho_{\text{conj}}\;[\text{kg/m}^3]$. A partir de ambas densidades (cuando $\rho_{\text{rel}} \ge \rho_{\text{conj}} > 0$), el porcentaje de huecos (**oquedad**) y el **coeficiente de aporte ($C_a$)** —que indica cuántos litros reales de sólido aporta cada litro aparente medido en recipiente— valen:

$$O(\%) = \frac{\rho_{\text{rel}} - \rho_{\text{conj}}}{\rho_{\text{rel}}} \times 100, \qquad C_a = \frac{\rho_{\text{conj}}}{\rho_{\text{rel}}} = 1 - \frac{O}{100}$$

Para un volumen de conjunto dado $V_{\text{conj}}\;[\text{L}]$ o una masa seca dada $M_{\text{seca,kg}}\;[\text{kg}]$, el volumen aparente ocupado y el **volumen mínimo teórico de pasta** requerido para colmatar los vacíos resultan:

$$V_{\text{conj}} = \frac{M_{\text{seca,kg}}}{\rho_{\text{conj}}}\;[\text{L}], \qquad V_{\text{pasta}} = \frac{O}{100} \cdot V_{\text{conj}}\;[\text{L}]$$

#### Cotas de validación física automática y soporte de áridos especiales

El sistema aplica **bloqueo por inconsistencia física** si no se cumplen estas condiciones:

- En ensayo de conjunto: $M_{\text{rec}} \ge 0$, $M_{\text{lleno}} > M_{\text{rec}}$ y $V_{\text{rec}} > 0$; además $\rho_{\text{conj}} \in [0.05, 6.0]\text{ kg/dm}^3$ (emite advertencia técnica fuera del rango habitual $[0.4, 4.5]$).
- En densidad relativa: $M_{\text{seco}} > 0$, $V_{\text{ini}} \ge 0$ y $V_{\text{fin}} > V_{\text{ini}}$ (desplazamiento positivo); $\rho_{\text{rel}} \in [0.10, 6.5]\text{ g/cm}^3$ (advertencia técnica fuera de $[0.8, 5.0]$).
- **Invariante físico cruzado obligatorio:** ningún empaquetamiento granular puede ser más denso que su propio sólido constitutivo ni alcanzar $99.5\%$ de vacío; por ello se rechaza todo par con $\rho_{\text{conj}} > \rho_{\text{rel}}$ o $O \ge 99.5\%$.

> [!TIP]
> Gracias a estas cotas amplias (`0.05` a `6.5`) y a la ampliación de las guardas de sincronización en **`Laboratorio de Hormigón`** (`100` a `5000 kg/m³` y $C_a \in [0.20, 1.00]$), podés auditar y dosificar tanto **áridos livianos** (perlita, pómez, arcilla expandida, `EPS`) como **áridos pesados** de blindaje radiológico (baritina, magnetita) sin que la app los descarte.

### 3. Paso a paso en la app

1. Entrá a **`Laboratorio de Áridos` → sub-pestaña `Física` → tarjeta `Módulo 1 & 2: Densidades, Oquedad y Demanda de Pasta`**.
2. En **A. Densidad de Conjunto**, ingresá `Masa Recipiente (M_rec)` en gramos (`0` si taraste el balde en la balanza), `Masa Lleno (M_lleno)` en gramos y `Volumen Recipiente (V_rec)` en litros.
3. En **B. Densidad Relativa**, ingresá `Masa Seca (M_seco)` (`g`), `Vol. Agua Inicial (V_ini)` (`ml`) y `Vol. Agua Final (V_fin)` (`ml`) tras sumergir y desairear la muestra.
4. Opcionalmente ingresá `Vol. de Conjunto en Mezcla (V_conj)` (`L`, por defecto `600 L`) para estimar la demanda de pasta $V_{\text{pasta}}$ en ese volumen granular.

### 4. Caso práctico resuelto (Verificado en la plataforma)

**Caso A — Verificación directa con $24\text{ kg}$ de arena (`fisicasLeccion2`):**  
- **Inputs:** `tipoArido = "arena"`, $\rho_{\text{conj}} = 1.50\text{ kg/dm}^3$, $\rho_{\text{rel}} = 2.50\text{ g/cm}^3$, $M_{\text{seca}} = 24.0\text{ kg}$.
- **Resultados obtenidos:**
  - `densBulkKgM3` = **`1500.0 kg/m³`**
  - `oquedadPct` = **`40.0 %`** ($\frac{2.5 - 1.5}{2.5} \times 100$)
  - `coefAporte` = **`0.60`**
  - `vConjL` = **`16.0 L`** ($24.0 / 1.5$)
  - `vPastaL` = **`6.4 L`** ($0.40 \times 16.0$)

**Caso B — Ensayo de balanza completo (`evaluacionArena`):**  
- **Inputs:** $M_{\text{rec}} = 3200\text{ g}$, $M_{\text{lleno}} = 19700\text{ g}$, $V_{\text{rec}} = 10.0\text{ L}$; $M_{\text{seco}} = 1000\text{ g}$, $V_{\text{ini}} = 500\text{ ml}$, $V_{\text{fin}} = 880\text{ ml}$, $V_{\text{conj}} = 600\text{ L}$.
- **Resultados obtenidos:**
  - $\rho_{\text{conj}} = \frac{19700 - 3200}{1000 \times 10.0} =$ **`1.65 kg/dm³`** (`1650.0 kg/m³`)
  - $\rho_{\text{rel}} = \frac{1000}{880 - 500} =$ **`2.6316 g/cm³`**
  - **Oquedad ($O$):** **`37.3 %`** | **Coeficiente de aporte ($C_a$):** **`0.627`**
  - **Volumen mínimo de pasta ($V_{\text{pasta}}$ en `600 L`):** **`223.8 L`**

### 5. Claves operativas y buenas prácticas de mejora

- **Verificar el orden de lectura inicial y final en el picnómetro (`V_fin > V_ini`):** cargar primero el volumen inicial y luego el desplazado agiliza la validación del motor y asegura un cálculo inmediato del volumen sólido.
- **Utilizar muestra seca para la densidad de conjunto de referencia:** secar el material antes de determinar $\rho_{\text{conj}}$ evita el efecto del esponjamiento superficial y permite comparar lotes sobre una misma base reproducible.
- **Desairear suavemente la probeta antes de leer `V_fin`:** liberar las burbujas adheridas a los granos afina la medición de $\rho_{\text{rel}}$ y mejora la precisión del balance por volúmenes absolutos.

---

## 2.3 Humedad Superficial, Parábola de Esponjamiento ($K_{\text{ent}}$) e Historial Diario

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

De todas las propiedades del hormigón, la humedad del acopio es la única que **cambia todos los días**: basta un chaparrón nocturno o una tarde de viento seco para alterar la cantidad de agua que arrastran 10 toneladas de arena. Y esa humedad provoca en la **arena** un fenómeno físico engañoso llamado **esponjamiento** (o entumecimiento): cuando los granos están apenas húmedos (entre un 4 % y un 8 % de agua), se forman pequeños puentes o meniscos líquidos por tensión superficial que **separan los granos entre sí** y aumentan el volumen aparente del montón hasta en un **40 %** respecto de la arena seca.

![Viñeta: Corrección volumétrica por esponjamiento en arena húmeda durante la medición en acopio](assets/vineta_02_esponjamiento_arena.png)

Si una obra dosifica por volumen (cargando carretillas o baldes al ras) sin corregir el esponjamiento, ocurre un doble desastre: mete mucha menos masa sólida de arena de la diseñada (dejando el hormigón pedregoso y con falta de mortero) y, al mismo tiempo, ignora los litros de agua libre que trae esa arena, disparando la relación agua/cemento real.

### 2. El motor matemático y normativo (Nivel Ingeniería)

En el módulo de propiedades físicas, la humedad porcentual referida a masa seca se obtiene descontando la tara del recipiente:

$$H(\%) = \frac{M_{\text{húmedo}} - M_{\text{secado}}}{M_{\text{secado}} - M_{\text{tara}}} \times 100$$

Su conversión a **humedad equivalente en masa por metro cúbico aparente** ($H_{\text{eq}}$), que es el dato que ingresa en la tabla de dosificación de **`Laboratorio de Hormigón`**, se calcula como:

$$H_{\text{eq}} = \rho_{\text{conj}} \cdot 1000 \cdot \frac{H}{100}\;\left[\text{kg/m}^3\right]$$

#### Parábola de esponjamiento ($K_{\text{ent}}$ — exclusivo de arena)

El entumecimiento capilar es insignificante en gravillas y piedras gruesas (por su baja superficie específica y mayor peso por partícula), por lo que cuando el árido no es arena este parámetro no aplica ($K_{\text{ent}}$ y $V_{\text{obra}}$ quedan sin valor). Para arenas, en modo automático, el módulo la clasifica según su **Módulo de Finura ($MF$)** y aplica el modelo parabólico de dos parámetros $(s_p, h_p)$:

| Tipo de Arena | Criterio por $MF$ | Sobreesponjamiento Pico ($s_p$) | Humedad de Pico ($h_p$) | Factor Máximo ($1 + s_p$) | Humedad donde colapsa ($2 h_p$) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`fina`** | $MF < 2.30$ | `0.40` (`+40 %`) | `8.5 %` | `1.40` | `17.0 %` |
| **`media`** | $2.30 \le MF \le 3.10$ | `0.30` (`+30 %`) | `6.0 %` | `1.30` | `12.0 %` |
| **`gruesa`** | $MF > 3.10$ | `0.25` (`+25 %`) | `5.0 %` | `1.25` | `10.0 %` |

La ecuación parabólica implementada es:

$$\text{swell}(H) = \max\!\left(0,\ -\frac{s_p}{h_p^2} H^2 + \frac{2 s_p}{h_p} H\right), \qquad K_{\text{ent}} = 1 + \text{swell}(H), \qquad V_{\text{obra}} = V_{\text{design,seco}} \cdot K_{\text{ent}}$$

![Curvas de esponjamiento de la arena según humedad y módulo de finura](assets/cap02_esponjamiento_arena.png)

Observá la forma parabólica en la figura: al superar $2 h_p$, el exceso de agua inunda los poros, desaparecen los meniscos capilares aire-agua y el volumen vuelve a colapsar hasta $K_{\text{ent}} = 1.00$ (*arena saturada por inmersión*).

**Cotas de validación física automática:** $M_{\text{tara}} \ge 0$, $M_{\text{secado}} > M_{\text{tara}}$ (masa seca neta positiva), $M_{\text{húmedo}} \ge M_{\text{secado}}$ (imposible perder menos agua que cero), y $H \in [0, 200]\%$ (emite advertencia técnica si $H > 35\%$).

#### Serie diaria de humedad sin sobreescribir réplicas

En obra no hace falta rehacer toda la caracterización del acopio para actualizar la lluvia de la mañana. El botón **`✓ Registrar humedad de hoy`** agrega un punto con fecha, $H\,(\%)$ y $H_{\text{eq}}\,(\text{kg/m}^3)$ al historial diario de humedad del lote activo, manteniendo intactas las pesadas base y sincronizando el valor vigente en Dosificación.

### 3. Paso a paso en la app

1. En **`Laboratorio de Áridos` → `Física` → `Módulo 3: Humedad y Esponjamiento`**, pesá la **tara vacía** (`0` si taraste previamente), la **tara con muestra húmeda** y la **tara con muestra seca en estufa**.
2. Si el árido activo es `Arena`, dejá **Tipo de Arena** en `Auto (Tamices / Módulo Finura)` para que tome el $MF$ real de tu granulometría, e ingresá `Volumen Seco Diseño [L]` (ej. `400 L`).
3. Verificá los cuatro resultados (`H %`, `MF`, `K_ent`, `V_obra [L]` y `H_eq [kg/m³]`) y hacé clic en **`✓ Registrar humedad de hoy`** antes de comenzar el hormigonado del día.

### 4. Caso práctico resuelto (Verificado en la plataforma)

Tomamos la arena del ejemplo oficial `evaluacionArena` (`MF = 3.04`, $\rho_{\text{conj}} = 1.65\text{ kg/dm}^3$):

- **Inputs:** $M_{\text{húmedo}} = 1050\text{ g}$, $M_{\text{secado}} = 1000\text{ g}$, $M_{\text{tara}} = 100\text{ g}$, $V_{\text{design,seco}} = 400.0\text{ L}$.
- **Resultados obtenidos:**
  - **Humedad ($H$):** $\frac{1050 - 1000}{1000 - 100} \times 100 =$ **`5.56 %`** (`5.5556%`)
  - **Tipo efectivo:** **`media`** (porque $2.30 \le 3.04 \le 3.10$, con $s_p = 0.30, h_p = 6.0\%$)
  - **Factor de esponjamiento ($K_{\text{ent}}$):** $1 + \left(-\frac{0.30}{36}(5.5556)^2 + \frac{0.60}{6.0}(5.5556)\right) =$ **`1.2984`**
  - **Volumen en obra corregido ($V_{\text{obra}}$):** $400.0 \times 1.29835 =$ **`519.34 L`** (casi `+120 litros` más de volumen aparente respecto de la arena seca)
  - **Humedad equivalente en masa ($H_{\text{eq}}$):** $1.65 \times 1000 \times 0.055556 =$ **`91.67 kg/m³`**

### 5. Claves operativas y buenas prácticas de mejora

- **Distinguir `H (%)` y `H_eq (kg/m³)` al trasladar datos a la Memoria:** `H = 5.56 %` expresa humedad sobre masa seca de laboratorio, mientras que `H_eq = 91.67 kg/m³` indica los kilos de agua aportados por metro cúbico aparente; Dosificación recibe **`kg/m³`** en `Hum. (kg/m³)`.
- **Registrar `M_tara` siempre que se pese con recipiente:** mantener `M_tara = 0` únicamente cuando la balanza ya fue tarada previamente permite determinar con exactitud la masa seca y la humedad real del acopio.

---

## 2.4 Estado Saturado y Superficie Seca (`SSS`) y Coeficiente de Absorción ($Ab$)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Un grano de piedra o arena tiene poros microscópicos abiertos hacia el exterior. Cuando ese árido se mezcla con cemento y agua, puede comportarse de tres maneras completamente opuestas frente al agua de amasado: si está reseco por dentro, **chupa agua** como una esponja y endurece el pastón antes de tiempo; si tiene sus poros internos llenos pero la cáscara seca, **no roba ni entrega agua**; y si además está mojado por fuera, **entrega agua libre** y diluye la mezcla.

Ese punto de equilibrio neutro se llama estado **Saturado y Superficie Seca (`SSS`)** y se cuantifica con el **coeficiente de absorción ($Ab$)**. Además, un árido muy poroso absorbe mucha agua que luego, en zonas frías, se congela dentro de los poros y hace estallar el hormigón por presión interna (*ciclos hielo-deshielo*).

![Esquema de los cuatro estados de humedad de un grano de árido](assets/cap02_estados_humedad_arido.svg)

### 2. El motor matemático y normativo (Nivel Ingeniería)

En el ensayo de absorción, la muestra se sumerge 24 horas en agua, se seca superficialmente hasta alcanzar `SSS` (desaparición del brillo húmedo en gruesos o prueba del cono de arena `ASTM C128` en finos), se pesa $M_{\text{SSS}}$ y se lleva a estufa a $105\text{–}110^\circ\text{C}$ hasta peso constante $M_{\text{seco,estufa}}$:

$$Ab(\%) = \frac{M_{\text{SSS}} - M_{\text{seco,estufa}}}{M_{\text{seco,estufa}}} \times 100$$

Los criterios normativos se bifurcan automáticamente según la **clasificación u origen del árido** definida en el lote (`natural` vs. `reciclado`), sin requerir volver a seleccionarlo:

| Origen del Árido | Umbral $Ab$ (%) | Dictamen de la Plataforma | Interpretación Técnica |
| :--- | :---: | :--- | :--- |
| **`natural`** | $\le 1.0\%$ | **`apto`** | Baja porosidad abierta; buena resistencia frente a hielo-deshielo. |
| **`natural`** | $> 1.0\%$ | **`advertencia`** | Porosidad moderada/alta: evaluar exposición a congelamiento y deshielo (`XF`). |
| **`reciclado`** (`RCD`) | $\le 7.0\%$ | **`apto`** | Dentro del umbral máximo admisible para árido de hormigón reciclado. |
| **`reciclado`** (`RCD`) | $> 7.0\%$ | **`rechazo`** | Mortero adherido excesivamente poroso: alta pérdida de docilidad y retracción. |

**Cotas de validación física automática:** $M_{\text{seco,estufa}} > 0$, $M_{\text{SSS}} \ge M_{\text{seco,estufa}}$ y $Ab \in [0, 100]\%$.

En **`Laboratorio de Hormigón`**, el balance de agua efectiva aportada o absorbida por cada árido depende directamente del signo de $(H - Ab)$: cuando el árido está más seco que su estado `SSS` ($H < Ab$), demanda agua adicional al amasado para compensar lo que secuestrarán sus poros abiertos.

### 3. Paso a paso en la app

1. En **`Laboratorio de Áridos` → `Física`**, ubicá la tarjeta **`Módulo 5: Coeficiente de Absorción de Agua`**, dispuesta a **ancho completo horizontal (`100 %`)** debajo de los bloques de Densidades y Humedad (con las pesadas `SSS`/estufa a la izquierda y el dictamen automático a la derecha). Verificá que la clasificación del lote (**Árido Natural** o **Árido Reciclado**) sea la correcta; el criterio normativo se aplica automáticamente a partir de esa ficha.
2. Ingresá `Masa SSS (M_SSS)` en gramos y `Masa Seca (M_seco)` tras estufa en gramos.
3. Revisá el valor de `Ab (%)` y su badge (`Apto`, `Advertencia` o `Rechazo`).

### 4. Caso práctico resuelto (Verificado en la plataforma)

Comparemos el mismo ensayo de arena natural frente a una grava reciclada por trituración de demolición (`RCD`):

1. **Árido natural (`evaluacionArena` / `evaluacionGrava`):**
   - **Inputs:** `origenAbsorcion = "natural"`, $M_{\text{SSS}} = 1010\text{ g}$, $M_{\text{seco,estufa}} = 1000\text{ g}$.
   - **Resultado:** $Ab = \frac{1010 - 1000}{1000} \times 100 =$ **`1.0 %`** $\to$ dictamen **`apto`**.
2. **Grava reciclada con exceso de mortero viejo (`RCD`):**
   - **Inputs:** `origenAbsorcion = "reciclado"`, $M_{\text{SSS}} = 1082\text{ g}$, $M_{\text{seco,estufa}} = 1000\text{ g}$.
   - **Resultado:** $Ab = \frac{1082 - 1000}{1000} \times 100 =$ **`8.2 %`** $\to$ dictamen **`rechazo`** por superar el techo de `7.0 %`. Además, el *Asesor Técnico de Materiales* recomienda limitar la sustitución de árido reciclado a $\le 20\%$ y pre-humedecer antes del amasado si se utiliza en obras no críticas.

### 5. Claves operativas y buenas prácticas de mejora

- **Secar superficialmente las piedras hasta brillo mate para determinar `M_SSS`:** utilizar paño absorbente antes de pesar asegura una medición precisa de $Ab$ y un descuento fiel del agua de amasado en planta.
- **Pre-humectar áridos reciclados de alta absorción ($3\text{–}6\%$):** acondicionarlos antes de ingresar a la hormigonera estabiliza la demanda de agua inicial y ayuda a sostener la trabajabilidad durante el transporte.

---

## 2.5 Aptitud Mecánica y Geométrica: Los Ángeles, Lajas, Coeficiente de Forma por Pie de Rey, Sanidad y Mortero

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Un esqueleto de piedra puede tener una granulometría perfecta y aún así hacer fracasar el hormigón si las partículas son **blandas**, se **rompen** durante el mezclado, o tienen forma de **laja o aguja**:

- En **áridos gruesos (`gravilla`, `grava`, `grava2`)**, el **Desgaste de Los Ángeles** golpea la piedra dentro de un tambor de acero con bolas metálicas para simular abrasión y trituración; el **Índice de Lajas** y el **Coeficiente de Forma ($C_f$)** miden cuántas piedras chatas o alargadas hay, ya que las partículas planas se orientan horizontalmente, atrapan agua de exudación debajo, traban las bombas de hormigón y se quiebran bajo carga.
- En **árido fino (`arena`)**, la sub-pestaña cambia dinámicamente para mostrar los dos ensayos específicos de finos: **Sanidad por Sulfatos (`IRAM 1525`)** (simula cristales expansivos dentro del grano) y **Resistencia en Mortero (`IRAM 1512 / IRAM 1622`, equiv. `ASTM C87`)** (verifica que la arena ensayada no debilite el mortero frente a una arena patrón normalizada).

### 2. El motor matemático y normativo (Nivel Ingeniería)

Relaciones aplicadas en el bloque mecánico y geométrico:

#### A. Desgaste Los Ángeles (`LA`) — Áridos gruesos

Tras girar el tambor con la carga normalizada de esferas y tamizar sobre la malla de `1.6 mm` (`N° 12`):

$$LA(\%) = \frac{M_{\text{ini}} - M_{\text{fin}}}{M_{\text{ini}}} \times 100$$

- **Dictamen:** $LA \le 25.0\% \to$ **`apto`**; $25.0\% < LA \le 40.0\% \to$ **`advertencia`** (*no apto para hormigones de alta resistencia o desgaste superficial severo*); $LA > 40.0\% \to$ **`rechazo`** (*no apto para hormigón estructural ordinario*).
- **Validación física:** $M_{\text{ini}} > 0$ y $0 \le M_{\text{fin}} \le M_{\text{ini}}$.

#### B. Índice de Lajas ($I_{\text{lajas}}$) — Áridos gruesos

Cada fracción granulométrica se hace pasar por tamices de ranura paralela de ancho normalizado (`barras`):

$$I_{\text{lajas}}(\%) = \frac{M_{\text{pasa barras}}}{M_{\text{total mallas}}} \times 100$$

- **Dictamen:** $I_{\text{lajas}} \le 35.0\% \to$ **`apto`**; $I_{\text{lajas}} > 35.0\% \to$ **`rechazo`**.
- **Validación física:** $M_{\text{total mallas}} > 0$ y $0 \le M_{\text{pasa barras}} \le M_{\text{total mallas}}$.

#### C. Coeficiente de Forma ($C_f$, `UNE-EN 933-4` / método volumétrico `UNE 7238`) y Asistente Digital Pie de Rey

El coeficiente de forma compara el volumen real de 20 partículas frente a la suma de los cubos de sus longitudes máximas $L_i$ medidas en centímetros (una esfera perfecta tendría $C_f = 1.0$, porque $\frac{6}{\pi} \cdot \frac{\pi d^3 / 6}{d^3} = 1$). Esta expresión volumétrica proviene del método clásico **`UNE 7238`** (integrada en el marco europeo vigente de caracterización geométrica **`UNE-EN 933-4`**, complementario a **`UNE-EN 933-3`** para índice de lajas):

$$C_f = \frac{6 \cdot V_{\text{granos},20}}{\pi \sum_{i=1}^{20} L_{i,\text{cm}}^3}$$

Cuando se utiliza el **Asistente Digital Pie de Rey** midiendo una muestra de $N \in [1, 100]$ granos (selectores rápidos de `5`, `10`, `15` o `20` granos) con longitudes individuales $L_{i,\text{mm}}$ y volumen sumergido $V_{\text{muestra}}$ (`cm³`), la plataforma escala automáticamente ambas magnitudes a la base normalizada de $20$ granos mediante $\text{escala} = \frac{20}{N}$:

$$L_{i,\text{cm}} = \frac{L_{i,\text{mm}}}{10}, \qquad V_{\text{granos},20} = V_{\text{muestra}} \cdot \frac{20}{N}, \qquad \sum L_{20}^3 = \left(\sum_{i=1}^{N} L_{i,\text{cm}}^3\right) \cdot \frac{20}{N}$$

- **Dictamen:** $C_f \ge 0.20 \to$ **`apto`** (*forma excelente / cúbica*); $0.15 \le C_f < 0.20 \to$ **`advertencia`** (*forma aceptable normativa*); $C_f < 0.15 \to$ **`rechazo`** (*inadecuado / acicular*: el *Asesor Técnico* sugiere aumentar plastificante `+0.15 %` o recalibrar el cono/mandíbula de trituración).
- **Validación física:** $N \in [1, 100]$, cada $L_{i,\text{mm}} > 0$, $V_{\text{muestra}} > 0$ y $\sum L^3 > 0$.

#### D. Ensayos Mecánicos de Arena (`IRAM 1525` e `IRAM 1512 / IRAM 1622`)

- **Sanidad en sulfato de sodio (`IRAM 1525`):** pérdida por desintegración $\in [0, 100]\%$; $\le 10.0\% \to$ **`apto`**, $> 10.0\% \to$ **`rechazo`**.
- **Resistencia en mortero a 28 d (`IRAM 1512 / IRAM 1622`, equiv. `ASTM C87`):** relación compresiva frente a arena patrón $> 0$ ($\le 300\%$); $\ge 95.0\% \to$ **`apto`**, $< 95.0\% \to$ **`rechazo`**.

### 3. Paso a paso en la app

1. Pasá a la sub-pestaña **`Mecánica / Geométrica`**: el tablero adapta sus tarjetas según hayas elegido `Arena` o un árido grueso en la cabecera.
2. Si ensayás grava o gravilla, cargá `M_ini` y `M_fin` en **Los Ángeles**, `Masa Total Mallas` y `Masa Pasa Barras` en **Índice de Lajas**, y en **Coeficiente de Forma** ingresá directamente $V_{20}$ y $\sum L_i^3$ o desplegá el **`Asistente Pie de Rey`**, elegí `Muestra N` (`5, 10, 15 o 20`), ingresá cada calibre $L_i$ en `mm` + `Vol. Muestra [cm³]` y tocá **`⚡ Inyectar Resultados al Laboratorio`**.
3. Si ensayás `Arena`, cargá la pérdida por sulfatos (`IRAM 1525`) y la resistencia relativa del mortero (`IRAM 1512 / IRAM 1622`).

### 4. Caso práctico resuelto (Verificado en la plataforma)

**Grava Granítica Triturada (`evaluacionGrava` + verificación Pie de Rey $N = 5$):**

- **Los Ángeles:** $M_{\text{ini}} = 5000\text{ g}$, $M_{\text{fin}} = 3800\text{ g} \implies LA = \frac{5000 - 3800}{5000} \times 100 =$ **`24.0 %`** $\to$ **`apto`** ($\le 25\%$).
- **Índice de Lajas:** $M_{\text{total}} = 1000\text{ g}$, $M_{\text{pasa barras}} = 250\text{ g} \implies I_{\text{lajas}} =$ **`25.0 %`** $\to$ **`apto`** ($\le 35\%$).
- **Coeficiente de Forma (carga directa `evaluacionGrava`):** $V_{\text{granos},20} = 35.0\text{ cm}^3$, $\sum L^3 = 350.0\text{ cm}^3 \implies C_f = \frac{6 \times 35.0}{\pi \times 350.0} =$ **`0.191`** $\to$ **`advertencia`** (*"Forma aceptable normativa"*).
- **Coeficiente de Forma vía Asistente Pie de Rey ($N = 5$ granos):** longitudes medidas $[24.0, 26.0, 25.0, 28.0, 27.0]\text{ mm}$ y $V_{\text{muestra}} = 8.75\text{ cm}^3$. El motor escala $\times 4$: `caliperAvgLMm` = **`26.0 mm`**, `vGranos20Cm3` = **`35.0 cm³`**, `sumL3Cm3` = **`354.64 cm³`**, $C_f =$ **`0.1885`** $\to$ **`advertencia`** (*aceptable*).
- **Arena (`evaluacionArena`):** pérdida `IRAM 1525` = **`4.5 %`** (`apto`) y resistencia `IRAM 1512 / IRAM 1622` = **`98.0 %`** (`apto`).

### 5. Claves operativas y buenas prácticas de mejora

- **Confirmar las unidades en Pie de Rey (`mm` vs. `cm³`):** ingresar cada dimensión individual en **milímetros** (ej. `26 mm`) mientras la sumatoria $\sum L_i^3$ se expresa en **$\text{cm}^3$** mantiene $C_f$ dentro de su rango geométrico correcto.
- **Identificar `M_fin` como la fracción retenida en `1.6 mm` tras el lavado:** registrar la piedra sana retenida y seca luego de las 500 o 1000 revoluciones entrega el porcentaje exacto de desgaste Los Ángeles.

---

## 2.6 Finos, Efecto Camisa, Equivalente de Arena (`EA`), Durabilidad Química y Motor del Asesor Técnico

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Un árido puede pasar la granulometría y los ensayos mecánicos y aún así arruinar una estructura si viene contaminado con arcilla, sales solubles o minerales reactivos:

- **Finos vs. Arcilla vs. Efecto Camisa:** no todo material menor a `0.063 / 0.075 mm` actúa igual. En una **arena de trituración caliza limpia**, un `6–16 %` de polvo mineral inerte actúa como *microfiller* que mejora cohesión y bombeabilidad. En cambio, en una **piedra partida sucia**, el polvo pegado forma una cáscara aislante llamada **"efecto camisa"** que impide que la pasta toque la roca madre y parte el hormigón por adherencia. Y si los finos de una arena son **arcillas activas**, hinchan con el agua y demandan mucha más agua que un polvo silíceo: para distinguirlos existe el **Equivalente de Arena (`EA`)**.
- **Cloruros, Sulfatos, `RAS` y Piritas:** atacan lentamente desde adentro años después del desencofrado —los cloruros destruyen la película pasiva del acero y corroen las armaduras; los sulfatos y las piritas oxidadas generan etringita expansiva y manchas férricas; y la sílice reactiva (`RAS`) forma geles expansivos con los álcalis del cemento.

![Viñeta: Lavado sobre tamiz para evaluar el polvo adherido (efecto camisa) en piedra partida](assets/vineta_02_efecto_camisa.png)

### 2. El motor matemático y normativo (Nivel Ingeniería)

Criterios aplicados en el bloque químico, de limpieza y del asesor técnico:

#### A. Contenido de Finos por Lavado (`< 0.063 / 0.075 mm`) y cruce automático $\pm 2\%$

$$\text{Finos}(\%) = \frac{M_{\text{olla}}}{M_{\text{muestra}}} \times 100$$

- **Validación física:** $M_{\text{muestra}} > 0$ y $0 \le M_{\text{olla}} \le M_{\text{muestra}}$.
- **Límites normativos:** `rodado <= 6.0 %` (`> 6.0 %` $\to$ `advertencia`); `machaqueo <= 16.0 %` (`> 16.0 %` $\to$ `rechazo`).
- **Alerta de consistencia cruzada:** si en Granulometría ya se ensayó la curva y existe un `% pasante` en `0.075 mm` (`ASTM/IRAM`) o `0.063 mm` (`UNE/ISO`), el sistema compara ambos valores y emite una **advertencia técnica** si $|\text{Finos}_{\text{lavado}} - \text{Pasante}_{\text{tamiz}}| > 2.0\%$.

#### B. Equivalente de Arena (`EA`) — Exclusivo de Arena

Mide en probeta con solución floculante la relación de altura entre el sedimento granular limpio ($h_{\text{arena}}$) y el techo de suspensión arcillosa ($h_{\text{arcilla}}$):

$$EA(\%) = \frac{h_{\text{arena}}}{h_{\text{arcilla}}} \times 100$$

- **Validación física:** $h_{\text{arcilla}} \in (0, 1000]\text{ mm}$ y $0 \le h_{\text{arena}} \le h_{\text{arcilla}}$ (la tarjeta de Equivalente de Arena se oculta automáticamente cuando el árido activo es grueso).
- **Dictamen:** $EA \ge 75.0\% \to$ **`apto`** (*cualquier clase de exposición*); $70.0\% \le EA < 75.0\% \to$ **`advertencia`** (*restringido a ambiente no agresivo*); $EA < 70.0\% \to$ **`rechazo`** (*exceso de arcilla coloidal: requiere lavado*).

![Figura 2.1 — Ensayo de Equivalente de Arena (IRAM 1682 / ASTM D2419): probeta graduada acotada con lectura de arena sedimentada (ha), lectura de arcilla floculada (hc) y cálculo EA = (ha / hc) × 100](assets/cap02_equivalente_arena_iram1682.svg)

#### C. Durabilidad Química: Cloruros, Sulfatos, `RAS` y Corrección Estequiométrica de Piritas

| Ensayo | Umbral / Regla de Evaluación | Dictamen y Riesgo Estructural |
| :--- | :--- | :--- |
| **Cloruros ($\text{Cl}^-$)** | Masa: $\le 0.15\%$ · Armado: $\le 0.05\%$ · Pretensado: $\le 0.03\%$ | `rechazo` si supera el límite; en `rodado_mar` exige siempre lavado con agua dulce. |
| **Sulfatos ($\text{SO}_3$)** | $\le 0.8\%$ en masa seca (`[0, 100]%`) | `> 0.8%` $\to$ **`rechazo`** por formación expansiva interna de etringita. |
| **Reactividad `RAS` / `RAC`** | `sano` (`apto`), `deformado` (`advertencia`, $\ge 10$ años), `dolomitico` (`advertencia`, álcali-carbonato), `opalo` (`rechazo`, $\ge 5$ años) | Recomienda cementos con adiciones puzolánicas o escoria (`CPP`, `CPE`, `LC3`) o control de álcalis. |
| **Sulfuros / Piritas ($\Delta S$)** | $\Delta S = \max\!\left(0,\ S_{\text{total}} - 0.4 \cdot \text{SO}_3\right)$ | `<= 0.25%` $\to$ **`apto`**; `> 0.25%` $\to$ **`rechazo`** (expansiones tardías y óxido superficial). |

**¿Por qué aparece el factor `0.4` en $\Delta S = S_{\text{total}} - 0.4 \cdot \text{SO}_3$?**  
Porque el ensayo químico elemental reporta **azufre total** ($S_{\text{total}}$, masa atómica del azufre $= 32\text{ g/mol}$), que suma tanto el azufre inofensivo que ya está oxidado como sulfato ($\text{SO}_3$, masa molar $= 32 + 3\times 16 = 80\text{ g/mol}$) como el azufre peligroso en forma de pirita ($\text{FeS}_2$). Como $\frac{32}{80} = 0.40$, multiplicar el porcentaje de $\text{SO}_3$ por `0.4` descuenta exactamente el azufre que ya es sulfato inocuo sin pedirle al usuario volver a ingresar el mismo dato dos veces.

#### D. Reglas del Asesor Técnico de Materiales

El panel inferior **Asesor Técnico de Materiales** unifica todas las lecturas de `fisicas`, `mecanica`, `granulometria` y `quimica` (sin emitir nada mientras no haya al menos un dato medido) y genera tarjetas con exactamente los mismos umbrales de los badges: distingue reología natural de rodados frente al **efecto camisa** de triturados, evalúa el tope del 20 % en reciclados (`RCD`), advierte sobre `Ab > 1.0 %` (hielo-deshielo), `LA > 25% / > 40%`, `Lajas > 35%`, `Cf < 0.15`, `EA`, origen marino y curvas discontinuas.

### 3. Paso a paso en la app

1. Abrí **`Química / Calidad`** y en **Módulo 4** ingresá `Masa Total Seca` y `Masa en Olla Fondo` junto con el origen (`Rodado` o `Machaqueo`). Si ensayás `Arena`, completá también `Lectura Arcilla` y `Lectura Arena` en **Equivalente de Arena**.
2. En **Módulo 7**, seleccioná el **Tipo de Hormigón a Fabricar** (`Masa`, `Armado` o `Pretensado`), cargá `Cl⁻`, `SO₃` (que se refleja solo en el campo de lectura de Piritas), `Mineralogía RAS` y `Azufre Total (S_total)`.
3. Revisá al pie de la pestaña el panel **`Asesor Técnico de Materiales`** para leer el diagnóstico integrado.

![Viñeta: Lectura en laboratorio de la capa inferior de arena limpia y la suspensión superior de arcilla floculada en Equivalente de Arena (IRAM 1682)](assets/vineta_02_equivalente_arena.jpg)

### 4. Caso práctico resuelto (Verificado en la plataforma)

Con los ensayos químicos y de limpieza de **`evaluacionArena`** (arena rodada natural, hormigón `armado`, pasante en tamiz `0.075 mm` $= 1.0\%$):

- **Finos por lavado:** $M_{\text{muestra}} = 2000\text{ g}$, $M_{\text{olla}} = 45\text{ g} \implies \text{Finos} = \frac{45}{2000} \times 100 =$ **`2.25 %`** $\to$ **`apto`** ($\le 6.0\%$). Como $|2.25 - 1.0| = 1.25\% \le 2.0\%$, no dispara alerta cruzada.
- **Equivalente de Arena:** $h_{\text{arcilla}} = 100.0\text{ mm}$, $h_{\text{arena}} = 78.0\text{ mm} \implies EA =$ **`78.0 %`** $\to$ **`apto`** ($\ge 75\%$).
- **Cloruros ($\text{Cl}^-$):** **`0.02 %`** $\to$ **`apto`** ($\le 0.05\%$ para hormigón armado; habría sido también apto para pretensado $\le 0.03\%$).
- **Sulfatos ($\text{SO}_3$):** **`0.05 %`** $\to$ **`apto`** ($\le 0.8\%$).
- **Mineralogía `RAS`:** **`sano`** $\to$ **`apto`**.
- **Piritas ($\Delta S$):** $S_{\text{total}} = 0.15\%$, $\text{SO}_3 = 0.05\% \implies \Delta S = 0.15 - 0.4 \times 0.05 =$ **`0.13 %`** $\to$ **`apto`** ($\le 0.25\%$).
- **Asesor Técnico:** devuelve la recomendación informativa **`Reología Natural`** (partículas redondeadas que minimizan fricción interna y demanda de pasta).

En el caso de grava granítica triturada ($S_{\text{total}} = 0.08\%$, $\text{SO}_3 = 0.04\%$, $\text{Finos} = 1.0\%$), el resultado es $\Delta S =$ **`0.064 %`** (apto), oculta `EA`, y el asesor enciende la advertencia **`Fricción de Triturados y Efecto Camisa`** recordando verificar limpieza superficial y `+5–10 %` de demanda de agua frente a canto rodado.

### 5. Claves operativas y buenas prácticas de mejora

- **Confirmar el orden físico de alturas en Equivalente de Arena ($h_{\text{arena}} \le h_{\text{arcilla}}$):** dado que la suspensión arcillosa siempre se ubica por encima de la arena sedimentada, verificar ambas lecturas en la probeta permite una validación física inmediata.
- **Complementar el ensayo de `Finos` con `EA` en arenas naturales:** medir simultáneamente la proporción y la calidad del fino distingue con claridad el polvo de roca inerte de las arcillas plásticas activas, optimizando el diseño de la mezcla.

---

## 2.7 Granulometría (`ASTM/IRAM` vs. `UNE/ISO`), Husos de Arena y Mezclador de 2, 3 y 4 Áridos por Método de Fuller

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Si metiéramos solo pelotas de fútbol iguales dentro de una caja, quedaría un 40 % de huecos vacíos entre ellas. Si rellenamos esos huecos con pelotas de tenis, los intersticios restantes con canicas y estos últimos con arena fina, los vacíos caen drásticamente y **necesitamos mucha menos pasta de cemento** para llenar el volumen. Eso es exactamente lo que hace la **granulometría** y el **Método de Fuller**:

- Primero audita **cada árido por separado** en una torre de tamices normalizada (`ASTM/IRAM/ACI` o `UNE/ISO`), calculando cuán fino o grueso es (**Módulo de Finura $MF$** y **Módulo Granulométrico $MG$**), cuál es su fracción comercial real ($d/D$) y si su curva es continua, discontinua o unimodular.
- Luego, en el **Mezclador de Fuller**, combina **2, 3 o 4 lotes guardados** para encontrar qué porcentaje de cada acopio logra acercar la curva total del esqueleto pétreo lo más posible a la **parábola ideal de compacidad máxima de Fuller**.

### 2. El motor matemático y normativo (Nivel Ingeniería)

#### A. Series de Tamices, Módulos $MF/MG$, Fracción $d/D$ y Morfología

El motor soporta explícitamente dos familias de mallas normalizadas (evitando mezclar aberturas incompatibles):

| Familia | Normas Asociadas | Tamices de $MF$ ($\text{mm}$) | Tamiz Adicional de $MG$ (Finos) |
| :--- | :--- | :--- | :---: |
| **`ASTM`** | `ASTM`, `IRAM`, `ACI` | `75, 37.5, 19, 9.5, 4.75, 2.36, 1.18, 0.6, 0.3, 0.15` | `0.075 mm` (`N° 200`) |
| **`UNE`** | `UNE`, `ISO` | `63, 31.5, 16, 8, 4, 2, 1, 0.5, 0.25, 0.125` | `0.063 mm` |

Para cada tamiz $i$ con masa retenida parcial $r_i$ y masa total $M_T = \sum r_i > 0$:

$$R_{\text{acum},i}(\%) = \sum_{k \le i} \frac{r_k}{M_T} \times 100, \qquad P_{\text{acum},i}(\%) = 100 - R_{\text{acum},i}$$

$$MF = \frac{1}{100} \sum_{d_i \in \text{MF\_SET}} R_{\text{acum}}(d_i), \qquad MG = \frac{1}{100} \sum_{d_i \in \text{MG\_SET}} R_{\text{acum}}(d_i)$$

En arenas, $MF < 2.30$ define **Arena Fina**, $2.30 \le MF \le 3.10$ **Arena Media** y $MF > 3.10$ **Arena Gruesa**. La designación comercial **$d/D$** se determina automáticamente sin intervención manual: $D$ es el tamiz de **menor abertura con $R_{\text{acum}} < 15\%$** (por donde pasa al menos el 85 %), y $d$ es el tamiz de **mayor abertura con $R_{\text{acum}} \ge 85\%$** (o `0` si pasa por debajo). La morfología clasifica la curva en:

- **`unimodular`:** un único tamiz retiene $\ge 70\%$, o los dos principales suman $\ge 85\%$ dejando menos de $5\%$ en el resto (*alta demanda de pasta*).
- **`discontinua`:** un tamiz intermedio retiene $< 2\%$ estando flanqueado arriba y abajo por tamices con $\ge 5\%$ (*riesgo de segregación*).
- **`continua`:** resto de distribuciones graduadas suavemente.

Para arenas, el sistema evalúa además el **Huso Normativo `0/4`** (desde `4.0 mm` hasta `0.063 mm`) y verifica los tres techos posibles de finos: `6%` (rodado), `10%` (machaqueo no calizo) y `16%` (machaqueo calizo).

![Curva granulométrica de arena y huso normativo](assets/cap02_huso_arena_granulometria.png)

#### B. Parábola de Fuller y Mezclador de 2, 3 y 4 Áridos

La parábola ideal de máxima compacidad y su Módulo Granulométrico teórico sobre la serie geométrica $[0.063, 0.125, \dots, 64.0]\text{ mm}$ valen:

$$P_{\text{Fuller}}(d) = 100 \sqrt{\frac{d}{D_{\text{Fuller}}}}, \qquad MG_{\text{Fuller}}(D) = \sum_{d_j < D} \left(1 - \sqrt{\frac{d_j}{D}}\right)$$

(Por ejemplo, $MG_{\text{Fuller}}(16) = 5.74$ y $MG_{\text{Fuller}}(32) = 6.69$). El Mezclador resuelve el sistema por tres vías complementarias:

1. **Modo Analítico Exacto para 2 Áridos ($MG_1 < MG_2$):** iguala el módulo combinado al módulo ideal de Fuller:
   $$p_1 = \frac{MG_2 - MG_{\text{Fuller}}}{MG_2 - MG_1}, \qquad p_2 = 1 - p_1$$
2. **Modo Analítico Exacto para 3 Áridos ($MG_A < MG_g < MG_G$):** acopla en dos etapas con tamaño máximo intermedio $D_{\text{int}}$ (cuyo módulo teórico es $MG_1 = MG_{\text{Fuller}}(D_{\text{int}})$) y tamaño máximo total $D_{\text{Fuller}}$ ($MG_2 = MG_{\text{Fuller}}(D_{\text{Fuller}})$):
   $$\alpha = \frac{MG_g - MG_1}{MG_g - MG_A}, \qquad \beta = \frac{MG_G - MG_2}{MG_G - MG_1}, \qquad p_A = \beta \alpha, \quad p_g = \beta (1 - \alpha), \quad p_G = 1 - \beta$$
   Si alguna proporción analítica resultara negativa ($< 0\%$), el motor advierte y conmuta automáticamente al solver restringido para evitar soluciones físicamente imposibles.
3. **Optimización Restringida en el Símplex para 2, 3 o 4 Áridos:** minimiza el error cuadrático frente a toda la parábola ideal:
   $$\min_{\mathbf{w}} \sum_{j=1}^{m} \left(\sum_{i=1}^{k} w_i P_i(d_j) - P_{\text{Fuller}}(d_j)\right)^2 \quad \text{sujeto a } w_i \ge 0,\; \sum_{i=1}^{k} w_i = 1$$
   mediante **optimización restringida con multiplicadores de Lagrange (`KKT`)**, garantizando proporciones no negativas que suman `100 %`, y devolviendo como métrica de ajuste global:
   $$\text{RMSE}(\%) = \sqrt{\frac{1}{m}\sum_{j=1}^{m} \left(P_{\text{mezcla}}(d_j) - P_{\text{Fuller}}(d_j)\right)^2}$$

**Bloqueo por inconsistencia física:** cantidad de áridos fuera de `[2, 4]`, $D_{\text{Fuller}}$ o $D_{\text{intermedio}}$ fuera de `[1.0, 500.0] mm`, curvas vacías o pesos negativos, o **dos áridos con idéntico Módulo Granulométrico** ($|\Delta MG| < 10^{-4}$). En pantalla tampoco se permite elegir dos veces el mismo lote guardado.

![Combinación de 3 y 4 áridos ajustada contra la parábola ideal de Fuller](assets/cap02_fuller_combinacion.png)

### 3. Paso a paso en la app

1. En **`Mecánica / Geométrica` → `Granulometría del Árido Activo`**, cargá los **pesos retenidos parciales (`g`)** en cada tamiz desde arriba hacia el fondo. Debajo de la tabla se grafican en vivo la curva semilogarítmica, el huso (si es `Arena`) y los badges de morfología y fracción $d/D$.
2. Desplazate hacia abajo hasta el panel **`Mezclador de Áridos por Método de Fuller (2, 3 o 4 Áridos)`**.
3. Elegí **Cantidad de Áridos** (`2`, `3` o `4`), **Modo de Cálculo** (`Automático`, `Analítico exacto` o `Optimización restringida`), **Norma** y opcionalmente `D Fuller (mm)`.
4. Seleccioná tus lotes guardados con tamizado en cada posición (o hacé clic en **`🧪 Cargar ejemplo Fuller`**) y pulsá **`⚙️ Calcular Mezcla Fuller`** para ver porcentajes óptimos, `RMSE (%)` y el gráfico comparativo.

### 4. Casos prácticos resueltos (Verificados en la plataforma)

#### Caso 1 — Granulometría individual (`evaluacionArena`, norma `ASTM`)
Con muestra total de `1000.0 g` (`4.75`: `25 g`, `2.36`: `115 g`, `1.18`: `240 g`, `0.6`: `280 g`, `0.3`: `200 g`, `0.15`: `110 g`, `0.075`: `20 g`, `Fondo`: `10 g`):
- **$MF$:** **`3.04`** (`Arena Media`) · **$MG$:** **`4.03`** · **Fracción $d/D$:** **`0.3/2.36 mm`** · **Curva:** **`continua`**.
- **Pasante en `0.075 mm`:** **`1.0 %`** · **Huso de arena:** **`cumpleGeneral = true`** (`0` tamices fuera de banda).

#### Caso 2 — Mezcla de 2 áridos por método analítico (`fuller2AridosLeccion5`, $D = 32\text{ mm}$)
- **Inputs:** `Arena (A)` con $MG_A = 3.33$ y `Grava (G)` con $MG_G = 8.79$; $MG_{\text{Fuller}}(32) = 6.69$.
- **Resultados obtenidos:**
  - `metodoUsado` = **`analitico_2_aridos`**
  - **Arena (A):** $\frac{8.79 - 6.69}{8.79 - 3.33} = 0.3846 \implies$ **`38.46 %`** | **Grava (G):** **`61.54 %`**
  - $MG_{\text{mezcla}} =$ **`6.69`**, `rmsePct` = **`10.342 %`** (alto porque con solo dos fracciones falta la granulometría intermedia en torno a `4–16 mm`).

#### Caso 3 — Mezcla analítica de 3 áridos (`fuller3AridosLeccion7`, $D = 32\text{ mm}$, $D_{\text{int}} = 16\text{ mm}$)
- **Inputs:** `Arena (A)` $MG = 4.56$, `Gravilla (g)` $MG = 7.65$ ($D = 16\text{ mm} \to MG_1 = 5.74$), `Grava (G)` $MG = 9.09$ ($D = 32\text{ mm} \to MG_2 = 6.69$).
- **Resultados obtenidos:**
  - `metodoUsado` = **`analitico_3_aridos`**
  - **Proporciones:** Arena **`44.28 %`** (`0.4428`) · Gravilla **`27.36 %`** (`0.2736`) · Grava **`28.36 %`** (`0.2836`) (suman `100.00 %` exacto).
  - $MG_{\text{mezcla}} =$ **`6.69`** (coincide con el teórico de Fuller), **`rmsePct` = `8.166 %`**.

#### Caso 4 — Mezcla de 4 áridos reales por optimización restringida KKT ($D = 32\text{ mm}$)
- **Inputs (curvas completas reales de cantera, Panel B de la figura):** `Arena Fina 0/1` ($MG = 2.10$), `Arena Gruesa 1/4` ($MG = 4.71$), `Gravilla 4/16` ($MG = 7.44$) y `Grava 16/32` ($MG = 8.86$).
- **Resultados obtenidos:**
  - `metodoUsado` = **`optimizacion_restringida`**
  - **Proporciones óptimas no negativas:** `Arena Fina 0/1` = **`11.48 %`** · `Arena Gruesa 1/4` = **`19.84 %`** · `Gravilla 4/16` = **`37.68 %`** · `Grava 16/32` = **`31.00 %`**.
  - $MG_{\text{mezcla}} =$ **`6.72`** frente a $MG_{\text{Fuller}} = 6.69$, logrando bajar el desvío hasta **`rmsePct = 1.263 %`** (ajuste casi perfecto punto a punto sobre la parábola).  
  *(Nota técnica: en el ejemplo sintético `fuller4Aridos` generado solo a partir de 4 escalares $MG = [3.4, 5.2, 7.7, 9.3]$, el solver KKT detecta que dos fracciones bastan sobre curvas sigmoides sintéticas —`20.39%` Arena Fina + `79.61%` Gravilla 6-16, `RMSE = 4.231%`— y asigna `0.00%` limpio a las redundantes sin generar jamás pesos negativos).*

### 5. Claves operativas y buenas prácticas de mejora

- **Ingresar el peso retenido parcial en gramos en cada tamiz:** cargar las pesadas directas de balanza permite que el motor calcule con precisión tanto los acumulados como el $MF$ y el $D_{\max}$ efectivo para Dosificación.
- **Alinear la norma del tamizador con la especificación del proyecto:** utilizar la misma familia (`ASTM/IRAM` o `UNE/ISO`) en el ensayo y en el selector **Norma de Tamices** mantiene homogéneos los valores de $MF$ y las curvas de referencia.
- **Incorporar una fracción intermedia (`gravilla`) para $D_{\max} = 32\text{ mm}$ en bombeo:** como refleja el contraste entre el Caso 2 (`RMSE = 10.34%`) y el Caso 4 (`RMSE = 1.26%`), combinar 3 o 4 fracciones mejora la continuidad granular, la cohesión y la eficiencia de pasta.

---

## 2.8 Verificación Normativa `CIRSOC 200-24` (Cap. 3) y Evaluador Integral de Reacción Álcali-Sílice (`RAS`, Anexo A2-2)

### 1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)

Cuando el proyecto está configurado en perfil **`AR` (`CIRSOC 200-24 / 201-25`)**, se habilita al pie de **`Laboratorio de Áridos`** un **panel desplegable bajo demanda** (oculto dinámicamente en `ES` y `US`) que responde dos problemas críticos de planta y obra en Argentina:

1. **¿Puedo aceptar una piedra partida con algo más de polvo si mi arena viene muy limpia? ¿Cumple mi mezcla con los husos argentinos, el desgaste Los Ángeles y la no monogranularidad?** El Capítulo 3 del **`CIRSOC 200-24`** permite compensar numéricamente el fino pasante por tamiz `N° 200` (`0,075 mm`) entre arena y agregado grueso (`LFAG`) y fija límites precisos de forma (`IRAM 1687-1 / 1687-2`), abrasión (`IRAM 1532`) y continuidad granulométrica.
2. **¿Puede explotar internamente mi hormigón en 5 o 15 años por Reacción Álcali-Sílice (`RAS`)?** Si una grava volcánica patagónica o cuyana, o un granito deformado bonaerense, entra en contacto con humedad y álcalis del cemento sin prevención, el gel expansivo fisura toda la estructura. El **Anexo A2-2** actúa como **vía única de evaluación `RAS` bajo reglamento argentino**, sistematizando el nivel de reactividad ($R0$–$R3$), el riesgo (`1`–`5`), la importancia de la obra ($S1$–$S4$) y el nivel de prevención exacto ($V$–$ZZ$) con el tope de $\text{Na}_2\text{O}_{\text{eq}}$ o el porcentaje mínimo de adición mineral activa.

### 2. El motor matemático y normativo (Nivel Ingeniería)

Criterios aplicados según `CIRSOC 200-24 (Cap. 3 y Anexo A2-2)`:

#### A. Compensación de finos pasa Nº 200 en agregado grueso (`LFAG`, art. 3.2.4.3.c) y Tablas 3.4 / 3.6

Si el agregado fino cumple con su límite máximo admisible de material que pasa el tamiz `IRAM 75 µm` (`N° 200`), el reglamento permite trasladar el margen remanente hacia el agregado grueso mediante la fórmula de compensación:

$$LFAG = 1 + \frac{PFAF \cdot (LFAF - CFAF)}{100 - PFAF}$$

donde:
- **$PFAF$ (`%`):** porcentaje en masa del agregado fino respecto al total de áridos ($0 \le PFAF < 100$).
- **$LFAF$ (`%`, Tabla 3.4):** límite máximo de finos pasa `N° 200` admitido para el fino: **`3,0 %`** en hormigones expuestos a desgaste superficial y **`5,0 %`** en otros hormigones, incrementados en **`+2,0 %`** (`5,0 %` y `7,0 %`) si la arena es de trituración (polvo calizo/silíceo no arcilloso).
- **$CFAF$ (`%`):** contenido real ensayado de finos pasa `N° 200` en el agregado fino.
- **Tope base de grueso (Tabla 3.6):** **`1,0 %`** para grava natural y **`1,5 %`** para piedra partida.

El motor impone una regla de seguridad estricta: si $CFAF > LFAF$, la arena ya excede Tabla 3.4, **se anula toda compensación** (`lfagAdmisible = baseGrueso`) y se emite advertencia normativa. Si la arena cumple, se adopta $\max(\text{baseGrueso},\, LFAG)$ y se contrasta contra el fino real del grueso ($CFAG$).

#### B. Granulometría del fino (art. 3.2.3.2 y Tabla 3.3), no monogranularidad y husos de grueso (Tabla 3.5)

Para agregado fino, el **`CIRSOC 200-24`** fija tres curvas de referencia (**A, B y C**, Tabla 3.3, pasantes en `%`):

| Tamiz (`mm`) | Curva A (`% pasa`) | Curva B (`% pasa`) | Curva C (`% pasa`) |
| :--- | :---: | :---: | :---: |
| **`9,5`** ($3/8''$) | `100` | `100` | `100` |
| **`4,75`** (`N° 4`) | `95 – 100` | `95 – 100` | `85 – 100` |
| **`2,36`** (`N° 8`) | `80 – 100` | `95 – 100` | `65 – 85` |
| **`1,18`** (`N° 16`) | `50 – 85` | `85 – 100` | `40 – 65` |
| **`0,60`** (`N° 30`) | `25 – 60` | `60 – 85` | `20 – 45` |
| **`0,30`** (`N° 50`) | `10 – 30` | `25 – 60` | `5 – 25` |
| **`0,15`** (`N° 100`) | `2 – 10` | `5 – 15` | `0 – 10` |

Complementariamente, `verificarGranulometriaFinoCirsoc` verifica tres controles críticos:
1. **Rango de Módulo de Finura (art. 3.2.3.2):** $2{,}30 \le MF \le 3{,}10$.
2. **Estabilidad respecto a dosificación:** $|\Delta MF| = |MF - MF_{\text{dosif}}| \le 0{,}20$ (superar `±0,20` exige reajuste de dosificación).
3. **Regla de no monogranularidad:** el material retenido entre **dos tamices consecutivos** no debe superar el **`45 %`** para evitar mezclas ásperas y segregables.

Para agregado grueso, **Tabla 3.5** codifica **7 husos oficiales (`%` pasa acumulado)**:

| Huso | Designación (`mm`) | `63,0` | `53,0` | `37,5` | `26,5` | `19,0` | `13,2` | `9,5` | `4,75` | `2,36` |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1** | `53,0 – 4,75` | `100` | `95–100` | — | `35–70` | — | `10–30` | — | `0–5` | — |
| **2** | `37,5 – 4,75` | — | `100` | `95–100` | — | `35–70` | — | `10–30` | `0–5` | — |
| **3** | `26,5 – 4,75` | — | — | `100` | `95–100` | — | `25–60` | — | `0–10` | `0–5` |
| **4** | `19,0 – 4,75` | — | — | — | `100` | `90–100` | — | `20–55` | `0–10` | `0–5` |
| **5** | `13,2 – 4,75` | — | — | — | — | `100` | `90–100` | `40–70` | `0–15` | `0–5` |
| **6** | `53,0 – 26,5` | `100` | `90–100` | `35–70` | `0–15` | — | `0–5` | — | — | — |
| **7** | `37,5 – 19,0` | — | `100` | `90–100` | `20–55` | `0–15` | — | `0–5` | — | — |

#### C. Forma y Abrasión del Agregado Grueso (Tabla 3.7 y art. 3.2.4.5)

| Propiedad y Norma | Hormigón de Uso General (`< H-50`) | Exposición Severa / Alta Resistencia |
| :--- | :---: | :---: |
| **Desgaste Los Ángeles (`IRAM 1532`)** | $\le 50{,}0\%$ | $\le 30{,}0\%$ (expuesto a abrasión superficial) |
| **Índice de Lajosidad (`IRAM 1687-1`)** | $\le 30{,}0\%$ | $\le 25{,}0\%$ ($f'_c \ge 50\text{ MPa}$) |
| **Índice de Elongación (`IRAM 1687-2`)** | $\le 45{,}0\%$ | $\le 40{,}0\%$ ($f'_c \ge 50\text{ MPa}$) |

#### D. Evaluador Integral de Reacción Álcali-Sílice (`RAS`, Anexo A2-2)

El algoritmo encadena las cuatro matrices oficiales del **Anexo A2-2**:

1. **Grado de reactividad potencial ($R0$–$R3$):**
   - **Por ensayo acelerado (Tabla A2-2.1):**
     - `IRAM 1674` (barra de mortero 16 d): $< 0{,}10\% \to R0$; $[0{,}10,\, 0{,}30)\% \to R1$; $[0{,}30,\, 0{,}45)\% \to R2$; $\ge 0{,}45\% \to R3$.
     - `IRAM 1700` (prismas $60^\circ\text{C}$ / $38^\circ\text{C}$): $< 0{,}04\% \to R0$; $[0{,}04,\, 0{,}12)\% \to R1$; $[0{,}12,\, 0{,}24)\% \to R2$; $\ge 0{,}24\% \to R3$.
   - **Por origen / cantera argentina (Tabla A2-2.2):** Tandil, Córdoba, San Luis y Chaco $\to R1$; Olavarría, cuenca del Río Uruguay (Entre Ríos), Misiones, Corrientes, Tucumán y Salta $\to R2$; Bahía Blanca / Sierras Australes, Mendoza, Río Negro, Patagonia Austral o *sin datos petrográficos* $\to R3$ por defecto.

2. **Nivel de riesgo (Tabla A2-2.3, escala `1` a `5`):**

| Condición de Exposición y Dimensión del Elemento | $R0$ | $R1$ | $R2$ | $R3$ |
| :--- | :---: | :---: | :---: | :---: |
| **Ambiente seco, menor dimensión $< 0{,}90\text{ m}$** | `1` | `1` | `2` | `3` |
| **Ambiente seco, dimensión $\ge 0{,}90\text{ m}$** | `1` | `2` | `3` | `4` |
| **Ambiente húmedo o sumergido** | `1` | `3` | `4` | `5` |
| **Húmedo con aporte de álcalis externos** *(deshielo, marino, suelo salino)* | `1` | `4` | `5` | `5` |

3. **Clase de estructura ($S1$–$S4$, Tabla A2-2.4) y Nivel de Prevención (Tabla A2-2.5):**

| Riesgo | $S1$ *(no críticas / temporarias)* | $S2$ *(edificios comunes)* | $S3$ *(infraestructura / vivienda crítica)* | $S4$ *(presas, puentes, vida útil larga)* |
| :-: | :-: | :-: | :-: | :-: |
| **1** | `V` | `V` | `V` | `V` |
| **2** | `V` | `V` | `W` | `X` |
| **3** | `V` | `W` | `X` | `Y` |
| **4** | `W` | `X` | `Y` | `Z` |
| **5** | `X` | `Y` | `Z` | `ZZ` |

4. **Medidas prescriptivas (Tablas A2-2.6 a A2-2.8):** para cemento con álcalis medios (`0,70–1,00%` $\text{Na}_2\text{O}_{\text{eq}}$):

| Nivel | Tope Máximo de Álcalis ($\text{kg Na}_2\text{O}_{\text{eq}}/\text{m}^3$) | Ceniza Volante mín. (`%`) | Escoria Granulada mín. (`%`) | Humo de Sílice mín. (`%`) | Criterio de Cumplimiento |
| :-: | :---: | :---: | :---: | :---: | :--- |
| **`V`** | Sin límite específico | `0 %` | `0 %` | `0 %` | No requiere medidas preventivas adicionales |
| **`W`** | $\le 3{,}0$ | `15 %` | `25 %` | `5 %` | Cumplir tope de álcalis **o** adición mineral |
| **`X`** | $\le 2{,}4$ | `20 %` | `35 %` | `7 %` | Cumplir tope de álcalis **o** adición mineral |
| **`Y`** | $\le 1{,}8$ | `25 %` | `50 %` | `10 %` | Cumplir tope de álcalis **o** adición mineral |
| **`Z`** | $\le 1{,}8$ *(+ adición)* | `25 %` | `50 %` | `10 %` | **Tope $\le 1{,}8\text{ kg/m}^3$ + adición mineral obligatoria** |
| **`ZZ`** | $\le 1{,}8$ *(+ adición)* | `30 %` | `60 %` | `12 %` | **Doble barrera o reemplazo de agregado reactivo obligatorio** |

Cuando el cemento tiene bajos álcalis (`< 0,70%`), las dosis mínimas de ceniza, escoria y humo de sílice se reducen en `5% / 5% / 2%` (pisos `10% / 20% / 4%`); si posee altos álcalis (`1,00–1,25%`), se incrementan en `5% / 10% / 2%`.

![Figura 2.2 — Mecanismo de la Reacción Álcali-Sílice (Anexo A2-2): interfaz árido reactivo–pasta alcalina, expansión del gel RAS con microfisuración y barreras de mitigación (bajo álcali, escoria IRAM 1667 y puzolanas IRAM 1668)](assets/cap02_mecanismo_ras_anexo_a22.svg)

### 3. Paso a paso en la app

1. En un proyecto bajo perfil **`AR`**, desplegá al pie de **`Laboratorio de Áridos`** el panel **`Verificador CIRSOC 200-24 (Cap. 3)`** y **`Evaluador de Reactividad RAS (Anexo A2-2)`**.
2. En **Compensación `LFAG` y Calidad Física**, ingresá $PFAF$, $CFAF$, $CFAG$, tildá si aplica desgaste superficial o arena de trituración, elegí el huso de Tabla 3.5 y cargá Los Ángeles (`IRAM 1532`), Lajosidad y Elongación.
3. En **Evaluador `RAS` (100 % reactivo al instante)**, elegí entre **Región / Cantera** o **Ensayo (`IRAM 1674` / `IRAM 1700`)**, ingresá la expansión (con coma o punto decimal) y ajustá condición de humedad, clase estructural ($S1$–$S4$) o tenor de álcalis del cemento: el grado de reactividad ($R0$–$R3$), el riesgo (`1`–`5`), el nivel de prevención (`V`–`ZZ`) y las dosis exigidas **se recalculan inmediatamente sin ningún botón manual de cálculo**.

### 4. Casos prácticos resueltos (Verificados en la plataforma)

- **Caso 1 — Compensación de finos `LFAG` (art. 3.2.4.3.c):** mezcla con $PFAF = 40\%$ de arena natural ($CFAF = 2{,}0\%$) y piedra partida (límite base `1,5%`, ensayo $CFAG = 2{,}5\%$) en obra sin desgaste superficial ($LFAF = 5{,}0\%$):
  $$LFAG = 1 + \frac{40 \cdot (5{,}0 - 2{,}0)}{100 - 40} = \mathbf{3{,}00 \%} \implies \text{Admisible} = \mathbf{3{,}00 \%} \ge CFAG\,(2{,}50\%)\ (\textbf{CONFORME}).$$
- **Caso 2 — Evaluación `RAS` por región:** piedra partida de **Olavarría (`R2`)** en elemento **húmedo/sumergido**, estructura **`S3`** y cemento de álcalis medios (`0,70–1,00%`):
  - Riesgo **Tabla A2-2.3:** **`4`** $\to$ Nivel de prevención **Tabla A2-2.5:** **`Y`**.
  - Prescripción: limitar álcalis del hormigón a **$\le 1{,}8\text{ kg Na}_2\text{O}_{\text{eq}}/\text{m}^3$** o incorporar **`25 %`** de ceniza volante, **`50 %`** de escoria granulada o **`10 %`** de humo de sílice.
- **Caso 3 — Evaluación `RAS` por ensayo acelerado:** expansión **`IRAM 1674` = `0,480 %`** en obra **húmeda con álcalis externos** y estructura **`S4`**:
  - Reactividad: **`R3`** ($\ge 0{,}45\%$) $\to$ Riesgo: **`5`** $\to$ Nivel máximo **`ZZ`**.
  - Prescripción: **doble barrera obligatoria** ($\le 1{,}8\text{ kg/m}^3$ de álcalis + **`30 %`** de ceniza volante / **`60 %`** de escoria / **`12 %`** de humo de sílice) o reemplazo del agregado.

### 5. Claves operativas y buenas prácticas de mejora

- **Verificar el cumplimiento previo de arena ($CFAF \le LFAF$) antes de compensar `LFAG`:** cuando la arena se mantiene por debajo del límite de Tabla 3.4, la compensación amplía de forma segura el margen del agregado grueso; si supera ese umbral, conviene lavar el fino o aplicar el tope base de Tabla 3.6.
- **Adoptar la clasificación preventiva `R3` cuando no existen antecedentes de cantera:** el criterio cauteloso del Anexo A2-2 protege la durabilidad de la obra mientras se completan los ensayos petrográficos y de expansión correspondientes.
