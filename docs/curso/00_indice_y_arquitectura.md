# Libro-Curso Técnico de HormigónIA

**De la Mecánica de Suelos al Hormigón Estructural, el Control de Calidad en Obra y la Huella de Carbono EPD**

> [!NOTE]
> Este libro-curso combina teoría física, criterio normativo comparado (**Argentina `CIRSOC 200-24 / 201-25` + `CIRSOC 401` + `IRAM`**, **España/Europa `Código Estructural E-21` + `UNE-EN` + `CTE DB-SE-C`** y **EE. UU./Internacional `ASTM` + `ACI 211.1 / 318` + `IBC 1806.2`**) y operación práctica sobre la plataforma **HormigónIA**. Todas las ecuaciones, tolerancias, límites de rechazo (`HTTP 422`) y casos resueltos reflejan exactamente el motor de cálculo vigente en producción.

---

## Mapa General de la Obra

| Capítulo | Pestaña en la App | Alcance Técnico y Normativo | Qué Vas a Dominar |
| :-: | :--- | :--- | :--- |
| [**Cap. 0**](00_indice_y_arquitectura.md) | Transversal (Todas) | Prólogo, guía dual de lectura, arquitectura tri-norma (AR / ES / US) con ocultamiento dinámico limpio, flujo físico entre módulos, roles y reportes B&N | Cómo se encadenan las 5 pestañas y cómo cambia la normativa sin mezclar criterios |
| [**Cap. 1**](01_suelos_y_geotecnia.md) | 1. Suelos y Geotecnia | CTE T1/T2/T3 (ES), CIRSOC 401 Terzaghi/SPT (AR), IBC 1806.2 (US), modelo trifásico, Atterberg, granulometría, campañas, SPT, Proctor tri-norma (IRAM / UNE / ASTM), DCP, AASHTO y Cono de Arena | Diagnosticar un terreno, calcular capacidad portante, detectar agresividad química y controlar compactación |
| [**Cap. 2**](02_aridos.md) | 2. Laboratorio de Áridos | Lotes individuales, iteraciones estadísticas, $\rho_{\text{conj}}, \rho_{\text{rel}}$, oquedad, esponjamiento, absorción, Los Ángeles, Lajas / $C_f$, finos, EA, química, mezcla Fuller (2–4 áridos) y verificador CIRSOC 200-24 Cap. 3 + RAS Anexo A2-2 (AR) | Auditar y combinar arenas y piedras con precisión y trazabilidad, verificando finos y reactividad RAS |
| [**Cap. 3**](03_laboratorio_hormigon.md) | 3. Laboratorio de Hormigón | Perfiles CIRSOC 200-24 / 201-25, CódE-21 y ACI 318, Abrams + aire, $D_{\max}$, 6 métodos (Bolomey, Fuller, De la Peña, ACI, De Larrard MPT/MFP, Manual), balance $1.000\text{ L/m}^3$, clima/durabilidad/HAC (AR) y tarjeta viva GWP | Diseñar una fórmula en kg/m³ por volumen absoluto y durabilidad |
| [**Cap. 4**](04_produccion_reologia_curado.md) | 4. Producción y Curado | Escalado de pastón/bolsas, reología y pastón piloto, densidad real y rendimiento $R_y$, mapa + Menzel, recepción, probetas y control de planta, lotes, testigos, madurez, curado y recubrimientos CIRSOC 200-24 (AR) | Ajustar un pastón en obra preservando la relación $a/c$ y validar lotes, curado y vida útil |
| [**Cap. 5**](05_optimizacion_carbono_ml.md) | 5. Optimización y Carbono (BETA) | Sección 5.0 (fuentes y límites), huella GWP A1–A3, benchmark 35.755 EPD (P20/P50/P80), Predictor Dual (Abrams vs. Gradient Boosting Yeh 1.005 mezclas), frente de Pareto + TOPSIS y calibración real OLS/Ridge con LOO-CV | Reducir costo y $\text{CO}_2$ con rigor estadístico y calibrar tu planta |
| [**Cap. 6**](06_apendices_y_glosario.md) | Referencia Rápida | Glosario A–Z, tabla maestra de cotas HTTP 422, diagnóstico rápido de alertas/errores, equivalencias, caso transversal y referencias APA 7 | Consulta inmediata en el mesón del laboratorio o en el obrador |

---

## 0.1 Prólogo — De la Calicata al Hormigón Endurecido: Cinco Laboratorios en un Mismo Flujo Físico

En la ingeniería y la construcción, geotecnia, laboratorio, planta elaboradora y oficina técnica generan todos los días información valiosa y especializada. Cuando cada disciplina trabaja en su propia planilla o documento, conectar el estudio de suelos con la humedad diaria de los acopios, los criterios de durabilidad frente a sulfatos y los resultados de rotura a 28 días suele demandar más tiempo y revisiones manuales. Integrar ese conocimiento compartido dentro de un mismo flujo trazable abre una gran oportunidad para ganar precisión, agilizar decisiones en obra y respaldar cada etapa con datos verificables.

El propósito de este libro-curso es potenciar esa integración. **HormigónIA** fue concebida como un **sistema continuo de ingeniería civil** que acompaña exactamente la cronología física de una obra real:

1. **Reconocer y caracterizar el terreno** que soportará la estructura y detectar tempranamente si el suelo o el agua freática requieren criterios especiales frente a ataques químicos.
2. **Caracterizar cada fracción de árido por separado** antes de mezclarla, midiendo sus huecos, humedad superficial, absorción, desempeño mecánico, limpieza y compatibilidad química.
3. **Diseñar la dosificación del hormigón por volúmenes absolutos ($1.000\text{ L/m}^3$)**, armonizando resistencia mecánica, durabilidad frente al ambiente de exposición y trabajabilidad geométrica según armaduras y encofrados.
4. **Acompañar la producción y la puesta en obra**, ajustando el pastón piloto preservando íntegra la relación agua/cemento, planificando el curado según el clima real de la ubicación, documentando remitos en recepción y validando estadísticamente la conformidad de las probetas cilíndricas.
5. **Medir y optimizar el desempeño técnico, económico y ambiental**, evaluando la huella de carbono (`GWP A1–A3`) frente a **`35.755` Declaraciones Ambientales de Producto (`EPD`)**, contrastando la ley física de Abrams con un modelo predictivo entrenado sobre **`1.005` mezclas experimentales reales**, buscando soluciones eficientes en el **Frente de Pareto** y calibrando los parámetros propios de la planta mediante regresión sobre roturas reales.

### Arquitectura tri-norma (`AR / ES / US`) y ocultamiento dinámico limpio

La plataforma separa de forma explícita **tres perfiles normativos independientes** para que nunca se mezclen criterios, series de tamices ni clases de exposición incompatibles entre países:

- **Perfil Argentina (`AR` — `CIRSOC 200-24 / 201-25` + `CIRSOC 401` + Normas `IRAM`):** capacidad portante analítica de Terzaghi y correlaciones `SPT` (`CIRSOC 401`); Proctor `IRAM 10511`; verificador Cap. 3 y `RAS` Anexo A2-2 en Áridos; clases de hormigón `H-15` a `H-110` y exposición `A1–A3`, `CL1–CL2`, `M1–M3`, `C1–C2`, `Q1–Q4` junto con cementos `IRAM 50000` (`CPN`, `CPF`, `CPC`, `CPE`, `CPP`, `CAH`) y `LC3`; calculadora de clima/evaporación/durabilidad/`HAC`; recepción `IRAM 1666`, compresión `IRAM 1546` y control de planta/lotes/testigos/madurez/curado/recubrimientos `CIRSOC 200-24`.
- **Perfil España / Europa (`ES` — `Código Estructural E-21` + `UNE-EN` + `CTE DB-SE-C`):** clasificación geotécnica `T1/T2/T3`, campaña de reconocimiento (`C0–C4`) y presiones del Código Técnico de la Edificación (`CTE DB-SE-C`); Proctor Normal/Modificado `UNE 103500 / 103501`; granulometrías en serie `UNE/ISO` (`63 mm` hasta `0,063 mm`); clases combinables de exposición (`X0`, `XC1–XC4`, `XD1–XD3`, `XS1–XS3`, `XF1–XF4`, `XA1–XA3`, `XM1–XM3`); cementos `UNE-EN 197-1`; consistencias `UNE-EN 206` y control estadístico `Caso 3` o `Control al 100 %`.
- **Perfil EE. UU. / Internacional (`US` — `ASTM` + `ACI 211.1 / 318` + `IBC Table 1806.2`):** valores presuntivos de carga portante `IBC 1806.2` en `psf`/`ksf`/`kPa` con verificación `SPT`; Proctor `ASTM D698 / D1557`; tamices `ASTM C33 / E11`; diseño `ACI 211.1 / 318` en `psi` y cementos `ASTM C150/C595` (`Type I/II`, `Type IL`, `Type IS`, etc.); recepción `ASTM C94 / ACI 301` y ensayos `ASTM C39 / ACI 318`.

**Ocultamiento dinámico limpio por norma:**  
En lugar de dejar visibles módulos, tablas o filas de tamices incompatibles bloqueados en gris, HormigónIA **oculta dinámicamente** todo bloque, sub-pestaña o tamiz exclusivo de otro país cuando cambiás de perfil normativo (por ejemplo: en Suelos, `CTE DB-SE-C` solo se muestra en `ES`, `CIRSOC 401` solo en `AR` e `IBC 1806.2` solo en `US`, redirigiendo automáticamente al módulo equivalente al cambiar de norma; en Áridos y Hormigón, los paneles `CIRSOC 200-24` se muestran solo en `AR` y las filas de tamices se filtran estrictamente por familia `IRAM/ASTM` vs. `UNE/ISO`, conservando en memoria los valores ya cargados si volvés atrás). Al mismo tiempo, el **selector de norma en la barra superior permanece siempre habilitado** para que puedas cambiar de reglamento en cualquier pestaña cuando necesites estudiar o comparar otro código.

> [!TIP]
> Aunque operes exclusivamente bajo reglamento argentino (`AR`), europeo (`ES`) o estadounidense (`US`), cambiar el selector superior para comparar cómo otro código aborda el mismo problema físico (por ejemplo, por qué cambia el tamiz de finos de `0,075 mm` a `0,063 mm` o `T1/T2/T3` frente a `Terzaghi/SPT` o `IBC 1806.2`) te dará criterio sólido para interpretar fichas técnicas internacionales y pliegos de ingeniería.

### Filosofía, Alcance y Validación Obligatoria en Laboratorio y Obra

HormigónIA nace como una plataforma abierta de ingeniería civil y docencia aplicada: busca acercar herramientas de cálculo riguroso a técnicos, estudiantes, jefes de planta e ingenieros sin sustituir en ningún caso el ensayo físico ni la responsabilidad profesional. El mismo principio se mantiene visible de forma permanente al pie de toda la interfaz web y en cada reporte técnico impreso.

> [!IMPORTANT]
> **Validación obligatoria antes de hormigonar:** *HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.*
>
> Asimismo, la pestaña **`5. Optimización y Carbono (BETA)`** reúne herramientas estadísticas y ambientales avanzadas cuyo alcance experimental requiere lectura crítica. En la **Sección 5.0** del [`Capítulo 5`](05_optimizacion_carbono_ml.md) se documentan explícitamente sus fuentes, dominios de validez y límites físicos: el benchmark de **`35.755 EPD`** a 28 días, el modelo `Gradient Boosting` entrenado sobre **`1.005`** mezclas del dataset de Yeh (sin arcilla calcinada `LC3`), el algoritmo determinístico de Pareto + `TOPSIS` y la exigencia mínima de roturas reales para ajustar `OLS / Ridge` con validación `LOO-CV`.

---

## 0.2 Cómo Leer Este Libro Según tu Perfil (Público Dual)

HormigónIA articula dos saberes que se complementan en cada etapa de la obra: la **experiencia práctica del laboratorio y el obrador** y el **análisis estructural y normativo de la oficina técnica**. Este libro está escrito para ambos perfiles en simultáneo, uniendo claridad operativa y rigor matemático en un lenguaje común.

### Ruta A — Técnicos de Laboratorio, Sobrestantes y Jefes de Obra

Si tu tarea principal es ejecutar ensayos físicos, preparar pastones de prueba, controlar camiones en obra o registrar probetas, seguí este recorrido dentro de cada capítulo:

1. Leé siempre el apartado **1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)** para comprender qué fenómeno físico mide el ensayo y cómo aporta precisión a la estructura y al trabajo del equipo.
2. Saltá luego al apartado **3. Paso a paso en la app** y al **4. Caso práctico resuelto** para ver en qué casillero va cada pesada o medición y qué valores son esperables.
3. Revisá el apartado **5. Claves operativas y buenas prácticas de mejora**, que reúne criterios prácticos de balanza, secado, enrase y consistencia de unidades para obtener resultados confiables desde la primera lectura.
4. Consultá el apartado **2. El motor matemático y normativo** cada vez que quieras profundizar en el criterio físico detrás de una alerta o una validación en pantalla.

### Ruta B — Ingenieros Civiles, Estructurales, Geotécnicos y de Materiales

Como ingeniero, dominás los fundamentos de tu especialidad principal, pero una obra real obliga a revisar información generada por otras áreas:

- Un **ingeniero estructural** necesita auditar si un estudio geotécnico clasificó bien un suelo como `T1/T2/T3`, si la curva de Casagrande o el `SPT` muestran arcillas blandas o expansivas, y cómo afecta la variabilidad de los áridos el desvío estándar $S$ adoptado para $f'_{cm}$.
- Un **ingeniero geotécnico o vial** puede necesitar comprobar que los sulfatos detectados en el suelo se tradujeron correctamente en una relación $(a/c)_{\max} = 0.45$ y una resistencia mínima `H-30` en los pilotes o zapatas.
- Un **jefe de planta o tecnólogo del hormigón** necesita revisar el fundamento matemático del empaquetamiento compresible (`De Larrard`), la estimación no lineal por `Gradient Boosting`, el algoritmo `TOPSIS` sobre el frente de Pareto y la validez estadística de calibrar su curva de Abrams mediante `OLS/Ridge` y `LOO-CV`.

Para vos, los apartados **2. El motor matemático y normativo** y **4. Caso práctico resuelto** presentan todas las ecuaciones constitutivas, hipótesis, restricciones físicas (`HTTP 422`) y referencias normativas sin "cajas negras".

### La plantilla pedagógica de 5 bloques

Todos los módulos técnicos de los capítulos `01` a `05` siguen invariablemente esta secuencia:

| Bloque | Nombre en cada módulo | Qué contiene |
| :-: | :--- | :--- |
| **1** | **¿Qué es y para qué sirve? (Nivel Técnico / Obra)** | Explicación directa del fenómeno físico, su ejecución en laboratorio/obra y su impacto económico o estructural. |
| **2** | **El motor matemático y normativo (Nivel Ingeniería)** | Ecuaciones exactas en LaTeX tal como las ejecuta el servidor, límites normativos (`CIRSOC`/`IRAM`/`CódE-21`/`CTE`/`EPD`) y cotas de rechazo (`HTTP 422`). |
| **3** | **Paso a paso en la app** | Campos exactos de entrada, unidades, selectores, gráficos interactivos (`Chart.js` / `Leaflet`), semáforos y reportes imprimibles. |
| **4** | **Caso práctico resuelto** | Ejercicio numérico completo verificado contra el código real del servidor, desde los datos crudos hasta el veredicto técnico. |
| **5** | **Claves operativas y buenas prácticas de mejora** | Protocolos de verificación rápida, consistencia de unidades (`%` vs. `kg/m³`, `L` vs. `m³`, coma decimal) y recomendaciones prácticas de mejora continua. |

---

## 0.3 Mapa de Conexión Física entre las 5 Pestañas de la Aplicación

Aunque en versiones preliminares la navegación agrupaba las pestañas en otro orden, hoy tanto la barra superior de HormigónIA como el **flujo físico de información** entre ellas siguen exactamente la cronología real de obra:

```mermaid
flowchart TD
    T1["1. Suelos y Geotecnia (CTE, SPT, Proctor, DCP)"]
    T2["2. Laboratorio de Aridos (Lotes individuales, Fisicas, Quimica, Fuller)"]
    T3["3. Laboratorio de Hormigon (Volumenes absolutos CIRSOC/CodE-21)"]
    T4["4. Produccion y Curado (Reologia, Clima/Menzel, Recepcion, Probetas)"]
    T5["5. Optimizacion y Carbono [BETA] (EPD A1-A3, Predictor Dual, Pareto, OLS)"]

    T1 -->|"Suelo salino o acido -> Banner Q2, fc >= 30 MPa, a/c <= 0.45"| T3
    T2 -->|"Lotes completos: densidades, humedad, absorcion y tamices -> Dmax"| T3
    T3 -->|"Receta 1 m3 (cemento, agua, aridos, f'c) -> Tarjeta viva GWP"| T5
    T3 -->|"Mezcla base -> Paston piloto, bolsas y asentamiento objetivo"| T4
    T4 -->|"Roturas a 28 d (Control de Probetas) -> Calibracion real OLS"| T5
    T5 -->|"Curva K_obra / b_obra calibrada y mezcla Pareto elegida"| T3
```

### Los 5 puentes operativos reales en HormigónIA

1. **Puente Suelos → Hormigón (Durabilidad Estructural):**
   Cuando en `1. Suelos y Geotecnia` (Módulo `Clasificación CTE & Presiones`) se marca presencia de sales solubles/sulfatos, tendencia ácida, suelo agresivo o un $\text{pH} \le 8.5$ (o se guarda un registro geotécnico con suelo agresivo), la aplicación emite el evento interno `suelo:agresividad-cambio` y guarda el contexto en el almacenamiento local (`hormigonia_contexto_suelo`). Al abrir `3. Laboratorio de Hormigón`, aparece el banner de advertencia geotécnica con un botón de acción explícita que eleva la exposición `CIRSOC 201` a `Q2`, fija la resistencia mínima en `H-30` ($30\text{ MPa}$), acota la relación $a/c$ máxima a `0.45` y recuerda especificar cemento resistente a los sulfatos (`ARS` o `MRS`).
2. **Puente Áridos → Hormigón (Trazabilidad por Lote Individual y $D_{\max}$ Real):**
   A diferencia de sistemas antiguos que mezclaban todos los áridos en una sola bolsa, `2. Laboratorio de Áridos` guarda **cada fracción por separado** (`arena`, `gravilla`, `grava`, `grava2`) con código incremental (`#0001`, `#0002`, etc.) y estado (`En curso`, `Completo`, `Archivado`). Si un técnico guarda un ensayo sin terminar porque terminó el turno de laboratorio, el lote queda *En curso* y **el dosificador impide seleccionarlo** hasta completar sus variables obligatorias. Además, la granulometría auditada determina automáticamente el Tamaño Máximo $D_{\max}$ informado en Hormigón —evitando que el usuario ingrese un $D$ manual inconsistente— y el historial diario de humedad registra nuevas lecturas (`moistureHistory`) sin sobreescribir las réplicas base del lote.
3. **Puente Hormigón → Carbono en Vivo y Producción:**
   Cada vez que `3. Laboratorio de Hormigón` resuelve el cierre en $1.000\text{ L/m}^3$, actualiza de inmediato dos destinos:
   - La **Tarjeta Viva de Huella de Carbono (`GWP A1–A3`)**, que consulta al servidor con la familia de cemento seleccionada (`CPN`, `CPF`, `CPC`, `CPE`, `CPP`, `LC3`, `CAH` o `CUSTOM`) y ubica la mezcla respecto a `P20`, `P50` y `P80` de su clase resistente en la base de `35.755` EPD.
   - La pestaña **`4. Producción y Curado`**, que recibe la receta seca/húmeda por $\text{m}^3$, el asentamiento objetivo y la densidad teórica para escalar pastones, calcular equivalencia en bolsas y evaluar correcciones reológicas en obra sin volver a cargar los materiales.
4. **Puente Producción → Optimización (Del Remito y la Prensa a la Curva Real de Planta):**
   En `4. Producción y Curado`, las roturas de probetas (`control_probetas`) validan la dispersión interna y la conformidad del lote. Esos mismos resultados a 28 días pueden importarse directamente en la subpestaña **`Calibración Real OLS`** de la Pestaña 5 (`5. Optimización y Carbono`) para ajustar la curva real $\ln(f'_{cm}) = \ln(K_{\text{obra}}) - b_{\text{obra}} \cdot (a/c)$ mediante regresión `OLS / Ridge` y validación cruzada `LOO-CV`.
5. **Puente Optimización → Hormigón (Retorno Unidireccional del Frente de Pareto):**
   Tras correr el optimizador determinístico de Pareto + `TOPSIS`, el botón **`Aplicar mezcla elegida en 3. Lab. Hormigón`** transfiere cemento, escoria/ceniza (cuando aplica), relación $a/c$ y dosificación de diseño hacia `3. Laboratorio de Hormigón`, recalculando toda la receta y la tarjeta de carbono en una sola ida y vuelta limpia contra el servidor.

---

## 0.4 Integridad de Cálculo, Trabajo Colaborativo y Reportes de Auditoría

> [!IMPORTANT]
> **Regla arquitectónica fundamental:** en HormigónIA, el navegador del usuario **no ejecuta fórmulas de diseño, geotecnia, reología, carbono ni predicción estadística**. La interfaz gráfica se limita a validar formato, tolerar tanto punto como coma decimal (`,` $\to$ `.`), enviar los datos al motor de cálculo centralizado en el servidor (`FastAPI` + esquemas estrictos `Pydantic`) y renderizar las respuestas verificadas.

### 0.4.1 Por qué ningún cálculo corre en el navegador y qué protege un rechazo físico (`HTTP 422`)

Delegar el 100 % del cálculo al motor del servidor responde a tres exigencias concretas de ingeniería:

1. **Fuente única de verdad:** garantiza que un técnico en un celular en obra, un ingeniero en oficina y un reporte impreso obtengan exactamente el mismo resultado al cuarto decimal, sin discrepancias de redondeo ni fórmulas desactualizadas en memoria caché.
2. **Cero valores corruptos en memoria o reportes:** ninguna función de los 25 servicios de evaluación del servidor puede emitir `NaN` (*Not a Number*), `Infinity` ni campos indefinidos; el servidor audita recursivamente cada respuesta antes de serializar el JSON final (`allow_nan=False`).
3. **Barrera física estricta (`HTTP 422`) vs. Advertencia técnica (`Warning`):** en la práctica profesional es vital distinguir entre un dato **físicamente imposible** (que debe bloquear el cálculo) y una condición **físicamente real pero riesgosa** (que debe alertar sin impedir el análisis).

| Nivel de Respuesta | Color / Estado | Qué significa físicamente | Ejemplos reales en el motor de HormigónIA |
| :--- | :--- | :--- | :--- |
| **Válido / Apto** | Verde (`ok: true`) | Respeta leyes de conservación y cumple las cotas normativas de la especificación elegida. | Suelo `T1`, arena con `EA = 82%`, mezcla `H-30` con $a/c = 0.45$, lote de probetas conforme. |
| **Advertencia no bloqueante (`warning`)** | Ámbar (`ok: true` con alertas) | El ensayo o diseño es físicamente coherente, pero exige precaución de obra, ensayo complementario o lectura criteriosa. | Finos de suelo $> 10\%$ (requiere hidrómetro); $EA \in [70, 75)\%$; evaporación de Menzel $\in (0.5, 1.0]\text{ kg/m}^2/\text{h}$; predictor ML en modo **`Solo referencial`** por uso de `LC3` o datos fuera del dominio `Yeh UCI`. |
| **Rechazo físico o de dominio (`HTTP 422`)** | Rojo (`ok: false`) | Los datos violan una ley geométrica, gravimétrica, termodinámica o normativa base; calcular con ellos produciría resultados absurdos o inseguros. | $\rho_{\text{conj}} > \rho_{\text{rel}}$ en áridos; densidad seca Proctor mayor a la curva de saturación `ZAV`; `LP > LL` en Atterberg; curva granulométrica donde un tamiz más fino tiene mayor `% pasante` que uno más grueso; suma de pesos `TOPSIS = 0`; adición de agua $\Delta W > 50\%$ del pastón piloto en reología. |

### 0.4.2 Trabajo autónomo en obra vs. Equipos Multidisciplinarios sincronizados

En un obrador alejado o en el subsuelo de una excavación suele no haber señal estable de internet o el laboratorista necesita guardar una carga parcial antes de cerrar el turno. Por eso cada una de las cinco áreas posee su propio almacén local persistente en el dispositivo y un modelo de sincronización opcional hacia la nube (`Supabase` con políticas de seguridad a nivel de fila `RLS`):

- **Modo autónomo (sin iniciar sesión o ante corte de red):** todos los ensayos, lotes de áridos, dosificaciones, remitos, probetas y evaluaciones de carbono pueden guardarse localmente y exportarse/imprimirse **sin ningún bloqueo de login**. Si ocurre una falla de red estando autenticado, el sistema resguarda el ensayo en el navegador y muestra un aviso discreto para sincronizarlo luego con un clic (`Sincronizar ... con mi cuenta`), evitando duplicados por identificador único.
- **Modo colaborativo por Obra (`projects` + `project_members` + `lab_records`):** cuando el usuario inicia sesión, cada registro queda vinculado a una **Obra / Proyecto** (por defecto `Obra Personal` si no se especificó nombre) y clasificado por disciplina (`suelos`, `aridos`, `hormigon`), tipo de ensayo y estado (`borrador` o `validado`).

La estructura multidisciplinaria distingue **5 roles explícitos** con permisos diferenciados sobre los registros de una misma obra:

| Rol en el Proyecto | Alcance Operativo | Permisos sobre Ensayos (`lab_records`) y Obra |
| :--- | :--- | :--- |
| **`admin`** | Dirección técnica / Jefatura de obra o laboratorio | Gestiona la obra, administra miembros/roles, crea, edita y puede eliminar cualquier registro de la obra. |
| **`geologo`** | Responsable geotécnico | Crea y actualiza campañas, clasificaciones `CTE`, `SPT`, Atterberg, Proctor y alertas de suelo agresivo. |
| **`estructural`** | Ingeniería estructural / Especificación | Crea y actualiza dosificaciones, perfiles de durabilidad, optimizaciones Pareto y calibraciones de planta. |
| **`laboratorista`** | Laboratorio de materiales / Control en obra | Crea y actualiza lotes de áridos, humedades diarias, recepciones de remitos, reología y rotura de probetas. |
| **`lector`** | Auditoría / Inspección externa / Cliente | Consulta e imprime todos los registros y reportes de la obra, sin capacidad de modificar ni borrar datos. |

Para mantener la trazabilidad inmediata entre planillas impresas y registros digitales, cada ensayo recibe un prefijo identificador único:

- **Suelos:** `CTE` (Clasificación CTE & Presiones), `FIS` (Modelo Trifásico), `ATT` (Atterberg/Casagrande), `GRA` (Granulometría), `REC` (Reconocimiento CTE), `SPT` (Ensayo SPT), `PRO` (Proctor & Control), además de los registros heredados `DCP` y `SUELO`.
- **Áridos:** lotes individuales `#0001`, `#0002`, ..., diferenciados por fracción (`arena`, `gravilla`, `grava`, `grava2`).
- **Producción:** `HF` (Recepción de Hormigón Fresco), `PR` (Control de Probetas), `REO` (Ajuste Reológico) y `CUR` (Plan de Curado).
- **Optimización y Carbono:** `GWP` (Evaluación de Carbono EPD), `PAR` (Optimización Pareto) y `CAL` (Calibración OLS de Planta).

### 0.4.3 Respaldos portables `.json` y auditoría externa

Cada historial (Suelos, Áridos, Hormigón, Producción y Optimización/Carbono) permite exportar e importar archivos de respaldo `.json` para compartir campañas entre oficinas o resguardar auditorías sin depender de una conexión activa:

- Extensión restringida a `.json` y tamaño máximo de **`5 MB`** (`5.242.880 bytes`).
- Validación estricta de estructura (`schemaVersion === 1` y campos obligatorios según módulo) con sanitización automática de propiedades maliciosas y conversión de valores numéricos no finitos a `null`.
- **Fusión segura sin sobreescritura:** al importar un respaldo sobre un historial que ya tiene datos, el sistema omite los códigos o IDs ya existentes para no pisar ensayos previos ni alterar lotes cerrados, informando cuántos registros se incorporaron y cuántos se omitieron por duplicidad.

### 0.4.4 Ingeniería de reportes imprimibles para carpeta de obra (Legibilidad 100 % en Blanco y Negro)

En la mayoría de los obradores, inspecciones municipales y carpetas técnicas conformes a obra, los informes se imprimen en impresoras láser monocromáticas o se escanean en blanco y negro. Si un tablero dependiera únicamente del color (verde, amarillo o rojo) para comunicar un resultado, al imprimirse en escala de grises perdería todo su valor técnico.

Por ese motivo, los generadores de reportes de HormigónIA (`suelosReportBuilder.js`, Memoria de Cálculo de Hormigón, `produccionReport.js` y `optimizacionReport.js`) aplican tres reglas estrictas:

1. **Gráficos pre-renderizados sin animación:** los canvas de curvas de fluidez, Casagrande, granulometrías, perfil SPT, Proctor, evolución por edad y Pareto se exportan a imágenes estáticas de alta nitidez antes de invocar la impresión, esperando su decodificación completa para evitar gráficos cortados o en blanco.
2. **Aislamiento de cortes de página:** las tarjetas de resultado, escalas comparativas y figuras usan reglas de impresión (`break-inside: avoid`) para no dividir una tabla o una curva entre dos hojas.
3. **Redundancia textual en Blanco y Negro:** cada semáforo imprime su etiqueta normativa completa y su desvío numérico explícito (por ejemplo, `Bajo carbono (<= P20) · -31,5 % vs. Mediana P50` o `ANULADA por recorrido > 15%`), junto con la trazabilidad explícita de la referencia (`35.755 EPD estructurales a 28 d`), el factor de cemento aplicado y el cartel destacado cuando una estimación de ML es **`SOLO REFERENCIAL`**.

---

## 0.5 Caso Integrador Resuelto de Punta a Punta (Números Verificados en el Motor)

Para comprobar cómo conversan entre sí las cinco pestañas antes de entrar al detalle de cada disciplina, sigamos el recorrido completo de un elemento real: **una zapata de fundación de hormigón armado en un predio con presencia de yesos y sales solubles**. Todos los resultados numéricos mostrados debajo fueron ejecutados directamente con el motor vigente del backend.

### Etapa 1 — `1. Suelos y Geotecnia`: Detección de terreno `T3` y agresividad química

El geotécnico carga los antecedentes preliminares del predio en `Clasificación CTE & Presiones`:
- Terreno kárstico en yesos/sales (`terrenoKarstico = true`), presencia de sales solubles (`presenciaSalesSolubles = true`) y $\text{pH}$ en solución saturada $= 6.2$ ($\le 8.5$).

**Salida real del motor (`clasificar_terreno_cte`):**
- **Grupo de Terreno:** `T3` (*"Desfavorable: requiere campaña geotécnica específica hasta estrato firme y evaluación de cimentaciones especiales o profundas."*).
- **`aplicaCuadroEstandarCte`:** `false` (no puede dimensionarse campaña mínima por tabla simplificada).
- **`suelo_salino_o_agresivo`:** `true` $\to$ dispara automáticamente la vinculación hacia `3. Laboratorio de Hormigón` exigiendo exposición `Q2`, resistencia mínima `H-30` ($f'_c \ge 30\text{ MPa}$), relación máxima $(a/c)_{\max} = 0.45$ y uso de cemento resistente a sulfatos.

### Etapa 2 — `2. Laboratorio de Áridos`: Auditoría física de la arena para la mezcla

En el laboratorio de materiales se ensaya el Lote `#0001` de arena natural (`masaSecaKg = 24.0 kg`, densidad de conjunto $\rho_{\text{conj}} = 1.50\text{ kg/dm}^3$, densidad relativa seca $\rho_{\text{rel}} = 2.50\text{ g/cm}^3$, humedad medida $H = 4.0\%$ y Módulo de Finura $MF = 2.65$).

**Cálculos verificados del motor (`evaluar_fisicas`):**
- **Densidad aparente a granel:** $1500.0\text{ kg/m}^3$.
- **Coeficiente de aporte:**
  $$C_a = \frac{\rho_{\text{conj}}}{\rho_{\text{rel}}} = \frac{1.50}{2.50} = 0.60$$
- **Porcentaje de oquedad:**
  $$O(\%) = \left(\frac{\rho_{\text{rel}} - \rho_{\text{conj}}}{\rho_{\text{rel}}}\right)\times 100 = \left(\frac{2.50 - 1.50}{2.50}\right)\times 100 = 40.0\%$$
- **Volumen de conjunto para $24\text{ kg}$ y demanda mínima de pasta teórica:**
  $$V_{\text{conj}} = \frac{24.0}{1.50} = 16.0\text{ L}, \qquad V_{\text{pasta}} = 0.40 \times 16.0 = 6.4\text{ L}$$
- **Esponjamiento y agua equivalente en acopio:** para arena media con $H = 4.0\%$, el factor resulta $K_{\text{ent}} = 1.2667$ (el volumen aparente crece un $26.67\%$) y el agua aportada por metro cúbico aparente es $H_{\text{eq}} = 60.0\text{ kg/m}^3$.

### Etapa 3 — `3. Laboratorio de Hormigón`: Dosificación `H-30` bajo exposición `Q2` (`CIRSOC 200-24 / 201-25`)

Con la alerta de suelo agresivo aplicada, se configura en la Pestaña 3 una dosificación bajo perfil **`CIRSOC_201`**, exposición **`Q2`**, hormigón **`H30`**, cemento **`CPC40` ($K = 96$)**, método granular **Bolomey** sobre serie `IRAM` (3 áridos disponibles con $D_{\max} = 19\text{ mm}$ detectado en tamices) y relación $a/c = 0.45$ para $1.0\text{ m}^3$:

**Exigencias y receta real del motor (`dosificar_hormigon`):**
- **Envolvente normativa aplicada (`Q2`, `CIRSOC 200-24 Tabla 2.5`):** $(a/c)_{\max} = 0.45$, cemento mínimo $= 280.0\text{ kg/m}^3$, $f'_{c,\min} = 35.0\text{ MPa}$ (`H-35`), aire mínimo $= 1.0\%$. *(Nota: la traza transversal conserva la etiqueta histórica `H-30 / Q2` preajustada por el banner geotécnico desde `CIRSOC 201-2005`, pero la mezcla con $a/c = 0.45$ supera holgadamente el piso vigente de `H-35` y `280 kg/m³`.)*
- **Resistencia teórica de Abrams ($a/c = 0.45$, $K = 96$, aire $1.5\%$):** $f'_{cm} = 43.98\text{ MPa}$ ($f'_c$ estimado $= 37.38\text{ MPa}$).
- **Dosificación seca para $1.0\text{ m}^3$:**
  - Cemento `CPC40`: **$453.4108\text{ kg/m}^3$** ($\ge 300\text{ kg/m}^3$, cumple).
  - Agua objetivo de diseño: **$204.03\text{ kg/m}^3$** ($\text{a/c efectiva} = 0.45$).
  - Árido fino (arena seca): **$1121.44\text{ kg/m}^3$**.
  - Árido grueso total (grava seca): **$629.21\text{ kg/m}^3$** (`gravillaDryM3 = 0.0` al optimizar el ajuste Bolomey sobre la curva cargada).
  - Módulo de Finura combinado: **$4.4541$**.
  - **Densidad teórica normalizada a $1\text{ m}^3$:** **$2408.1\text{ kg/m}^3$**.

### Etapa 4 — `5. Optimización y Carbono`: Impacto `GWP A1–A3` según la familia de cemento

Con exactamente esos insumos por metro cúbico ($453.4108\text{ kg}$ de cemento, $204.03\text{ L}$ de agua, $1121.44\text{ kg}$ de fino y $629.21\text{ kg}$ de grueso, transporte `medio` $= 35.0\text{ kg CO}_2\text{/m}^3$ y clase resistente **`H-30`** sobre `10.686` mezclas EPD comparables con percentiles `P20 = 279.0`, `P50 = 345.0` y `P80 = 421.0 kg CO₂-eq/m³`), la tarjeta en vivo evalúa distintas familias `IRAM 50000`:

| Cemento (`IRAM 50000`) | Factor Clínker A1 (`kg CO₂/kg`) | Cemento `A1` (`kg CO₂/m³`) | Áridos + Agua (`A1`) + `A2–A3` | **GWP Total (`kg CO₂/m³`)** | Intensidad (`kg CO₂/MPa`) | Desvío vs. Mediana `P50` | Semáforo EPD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`CPN`** (Portland Normal) | `0.83` | `376.3` | `10.8 + 35.0` | **`422.2`** | `14.07` | `+22.4 %` | Rojo — *Alto carbono (> P80)* |
| **`CPC`** (Compuesto) | `0.62` | `281.1` | `10.8 + 35.0` | **`327.0`** | `10.90` | `-5.2 %` | Azul — *Mejor que la mediana (P20–P50)* |
| **`CPE`** (con Escoria) | `0.58` | `263.0` | `10.8 + 35.0` | **`308.8`** | `10.29` | `-10.5 %` | Azul — *Mejor que la mediana (P20–P50)* |
| **`CAH`** (Alto Horno) | `0.42` | `190.4` | `10.8 + 35.0` | **`236.3`** | `7.88` | `-31.5 %` | Verde — *Bajo carbono (<= P20)* |

> [!TIP]
> Observá el valor ingenieril de cruzar las disciplinas: en un terreno sulfatado (`Q2`), pasar de un `CPN` a un cemento con escoria (`CPE`) o de alto horno (`CAH`) no solo mejora la resistencia química frente a los sulfatos, sino que además recorta la huella de carbono en **$-113.4\text{ a }-185.9\text{ kg CO}_2/\text{m}^3$** manteniendo idéntica relación $a/c = 0.45$. Si además reducimos el contenido unitario de cemento utilizando aditivos plastificantes o empaquetamiento optimizado en el Frente de Pareto, el ahorro se multiplica.

### Etapa 5 — `4. Producción y Curado`: Control estadístico de probetas a 28 días

Durante el hormigonado de las zapatas se moldean tres amasadas consecutivas (`A1`, `A2`, `A3`) con dos cilindros normalizados `150×300 mm` (área $= 17.671,46\text{ mm}^2$, factor de esbeltez $1.0$) ensayados a 28 días bajo `CIRSOC 201` (`MODO_1`, $f'_c = 30.0\text{ MPa}$):

**Resultados reales del motor (`evaluar_probetas_lote`):**
- **Amasada `A1`** ($610.0$ y $628.0\text{ kN}$): tensiones $34.52$ y $35.54\text{ MPa}$ $\to$ media **$35.03\text{ MPa}$**, recorrido **$2.91\% \le 15.0\%$** (`VALIDA`).
- **Amasada `A2`** ($595.0$ y $612.0\text{ kN}$): tensiones $33.67$ y $34.63\text{ MPa}$ $\to$ media **$34.15\text{ MPa}$**, recorrido **$2.82\% \le 15.0\%$** (`VALIDA`).
- **Amasada `A3`** ($620.0$ y $640.0\text{ kN}$): tensiones $35.08$ y $36.22\text{ MPa}$ $\to$ media **$35.65\text{ MPa}$**, recorrido **$3.17\% \le 15.0\%$** (`VALIDA`).
- **Conformidad del lote (`MODO_1`):** `3` amasadas válidas (`0` anuladas), mínimo individual $= 34.15\text{ MPa}$ (exige $\ge 26.50\text{ MPa}$), media móvil de 3 $= 34.94\text{ MPa}$ (exige $\ge 30.00\text{ MPa}$) $\to$ veredicto **`CONFORME`**.

---

## 0.6 Convenciones de Unidades, Notación y Marco Normativo del Libro

Para evitar ambigüedades entre planillas de laboratorio (expresadas en gramos y centímetros cúbicos) y planillas de planta u obra (expresadas en kilogramos, litros y metros cúbicos), el motor interno trabaja con unidades físicas explícitas en cada dominio y aplica conversiones exactas para la visualización.

### Tabla de unidades y factores de conversión exactos del motor

| Magnitud Física | Unidad Interna / Laboratorio | Equivalencia en Obra / Proyecto | Factor Exacto en HormigónIA |
| :--- | :---: | :---: | :--- |
| **Densidad / Peso específico** | $\text{g/cm}^3$ o $\text{kg/dm}^3$ | $\text{kg/m}^3$ | $1\text{ g/cm}^3 = 1.000\text{ kg/m}^3$ (`g_cm3_to_kg_m3`) |
| **Peso unitario geotécnico** | $\text{g/cm}^3$ | $\text{kN/m}^3$ | $1\text{ g/cm}^3 = 9.81\text{ kN/m}^3$ (`g_cm3_to_kn_m3`) |
| **Tensión / Resistencia / Presión** | $\text{MPa}$ ($\text{N/mm}^2$) | $\text{kg/cm}^2$ | $1\text{ MPa} = 10.0\text{ kg/cm}^2$ (`mpa_to_kg_cm2`) |
| **Presión de terreno** | $\text{MPa}$ | $\text{kN/m}^2$ ($\text{kPa}$) | $1\text{ MPa} = 1.000\text{ kN/m}^2$ (`mpa_to_kn_m2`) |
| **Fuerza en prensa / Volumen mezcla** | $\text{kN}$ / $\text{L}$ | $\text{N}$ / $\text{m}^3$ | $1\text{ kN} = 1.000\text{ N}$; $1\text{ m}^3 = 1.000\text{ L}$ |
| **Huella de carbono e intensidad** | $\text{kg CO}_2\text{-eq/m}^3$ | $\text{kg CO}_2\text{-eq/MPa}$ | $\text{Intensidad} = \text{GWP}_{A1\text{–}A3} / f'_{c\text{ o }f_{ck}}$ |

### Símbolos matemáticos recurrentes

- $f'_c$ / $f_{ck}$: resistencia característica o especificada a compresión a 28 días ($\text{MPa}$).
- $f'_{cm}$ / $f_{cm}$: resistencia media objetivo o de dosificación ($\text{MPa}$).
- $a/c$ (o $w/c$): relación masa de agua libre / masa de cemento ($\text{adimensional}$).
- $a/b$: relación agua / ligante total ($\text{cemento} + \text{escoria} + \text{ceniza} + \text{humo de sílice}$).
- $\gamma_d, \gamma_s, \gamma_{\text{sat}}$: peso unitario seco, específico de sólidos y saturado del suelo ($\text{g/cm}^3$ o $\text{kN/m}^3$).
- $\rho_{\text{conj}}, \rho_{\text{rel}}$: densidad de conjunto (aparente) y densidad relativa seca del árido ($\text{kg/dm}^3$ o $\text{g/cm}^3$).
- $MF, MG$: Módulo de Finura (`ASTM/IRAM` o `UNE/ISO`) y Módulo Granulométrico.
- $R_y$: Rendimiento relativo volumétrico en obra ($V_{\text{real}} / V_{\text{diseño}}$).

### Siguiente paso en tu formación

Con la arquitectura general y las convenciones claras, ya podés abrir el **[Capítulo 1 — Suelos y Geotecnia](01_suelos_y_geotecnia.md)** para dominar desde la inspección preliminar del terreno hasta el control de compactación con curva de saturación cero (`ZAV`).
