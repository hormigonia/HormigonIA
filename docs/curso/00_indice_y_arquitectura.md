# Libro-Curso Técnico de HormigónIA

**De la Mecánica de Suelos al Hormigón Estructural, el Control de Calidad en Obra y la Huella de Carbono EPD**

> [!NOTE]
> Este libro-curso combina teoría física, criterio normativo comparado en **tres marcos regulatorios internacionales** (Argentina, España/Europa y EE. UU./Internacional) y operación práctica sobre la plataforma **HormigónIA**. Los códigos exactos y requisitos específicos de cada norma se detallan dentro de sus respectivos capítulos de ensayo y diseño, así como en las tablas comparativas del Capítulo 6.

---

## Mapa General de la Obra

| Capítulo | Pestaña en la App | Alcance Técnico y Normativo | Qué Vas a Dominar |
| :-: | :--- | :--- | :--- |
| [**Cap. 0**](00_indice_y_arquitectura.md) | `Proyecto y Obra` y transversal | Prólogo, guía dual de lectura, diseño a ancho completo, creación y configuración de obra con autoguardado continuo e `Historial ▾` transversal, marco reglamentario único (`AR / ES / US`), localización reactiva en el mapa único con `Compartir ubicación` (sin coordenadas decimales expuestas), `Origen del Hormigón y Traslado a Obra (Carbono A4)` (`in situ` vs. `planta externa`), flujo físico entre módulos, roles y reportes B&N | Cómo se configura el proyecto una sola vez y cómo se encadenan los seis módulos bajo una misma normativa |
| [**Cap. 1**](01_suelos_y_geotecnia.md) | `Estudio de Suelos` | Ficha de obra en solo lectura y **9 áreas en marco AR/US (10 áreas en marco ES)**: `Pre-diagnóstico del Terreno` (Copernicus DEM 30 m, hidrografía 1.000 m, ERA5-Land 10 años, napa somera, SoilGrids 2.0 y Macrostrat en español técnico), capacidad portante superficial ampliada y fundaciones profundas (`CIRSOC 401`, `CTE DB-SE-C`, `IBC 1806.2`) con `FS` bloqueado por norma, propiedades físicas, Atterberg, granulometría y clasificación, SPT, Proctor y Cono de Arena integrados, DCP e historial/reportes (más `Reconocimiento CTE` en `ES`) | Pre-diagnosticar un predio, calcular fundaciones superficiales y profundas, detectar agresividad química y controlar compactación |
| [**Cap. 2**](02_aridos.md) | `Laboratorio de Áridos` | Lotes individuales, serie de tamices heredada del proyecto, origen natural/reciclado derivado de la clasificación, iteraciones estadísticas, $\rho_{\text{conj}}, \rho_{\text{rel}}$, oquedad, esponjamiento, absorción a ancho completo, Los Ángeles, Lajas / $C_f$, finos, EA, química, mezcla Fuller (2–4 áridos) y verificador `CIRSOC 200-24` Cap. 3 + evaluador `RAS` Anexo A2-2 reactivo al instante (`AR`) | Auditar y combinar arenas y piedras con precisión y trazabilidad, verificando finos y reactividad RAS |
| [**Cap. 3**](03_laboratorio_hormigon.md) | `Laboratorio de Hormigón` | Perfiles `CIRSOC 200-24 / 201-25`, `CódE-21` y `ACI 318`, vista principal despejada con paneles desplegables bajo demanda, Abrams + aire, $D_{\max}$, 6 métodos (Bolomey, Fuller, De la Peña, ACI, De Larrard MPT/MFP, Manual), balance $1.000\text{ L/m}^3$, clima/durabilidad/HAC (`AR`) y huella de carbono coherente (`GWP A1–A3` y transporte `A4`) | Diseñar una fórmula en kg/m³ por volumen absoluto y durabilidad |
| [**Cap. 4**](04_produccion_reologia_curado.md) | `Producción y Curado` | 4 subpestañas operativas: `Receta y Pastón Piloto` (despacho vs. pastón piloto y paneles de ensayo/ajuste lado a lado), `Obra, Clima y Curado` (ficha de ubicación/origen en solo lectura, sincronización automática del tiempo de tránsito y consulta meteorológica automática de Menzel), `Recepción y Probetas` (mezcla activa vs. hormigón externo) y `Planta, Testigos, Madurez y Vida Útil` (`CIRSOC 200-24` en `AR`) | Ajustar un pastón en obra preservando la relación $a/c$ y validar lotes, curado y vida útil |
| [**Cap. 5**](05_optimizacion_carbono_ml.md) | `Optimización y Carbono (BETA)` | Alcance y fuentes, resumen sincronizado de mezcla activa y trayecto, modo de simulación independiente (*What-If*), huella de carbono ambiental (`A1–A3` y transporte `A4`), referencias internacionales por clase de resistencia, predicción dual, optimización multicriterio y calibración con ensayos propios | Reducir costo y $\text{CO}_2$ con rigor técnico y calibrar tu planta |
| [**Cap. 6**](06_apendices_y_glosario.md) | Referencia Rápida | Glosario A–Z, tabla maestra de cotas físicas y validación automática, diagnóstico rápido de alertas, equivalencias tri-norma, caso transversal y referencias APA 7 | Consulta inmediata en el mesón del laboratorio o en el obrador |

---

## 0.1 Prólogo — De la Calicata al Hormigón Endurecido: Seis Módulos en un Mismo Flujo Físico

En la ingeniería y la construcción, geotecnia, laboratorio, planta elaboradora y oficina técnica generan todos los días información valiosa y especializada. Cuando cada disciplina trabaja en su propia planilla o documento, conectar el estudio de suelos con la humedad diaria de los acopios, los criterios de durabilidad frente a sulfatos y los resultados de rotura a 28 días suele demandar más tiempo y revisiones manuales. Integrar ese conocimiento compartido dentro de un mismo flujo trazable abre una gran oportunidad para ganar precisión, agilizar decisiones en obra y respaldar cada etapa con datos verificables.

El propósito de este libro-curso es potenciar esa integración. **HormigónIA** está concebida como una **herramienta continua de ingeniería civil** que acompaña paso a paso la cronología física de una obra real a través de **seis módulos integrados**:

1. **Configurar la obra en `Proyecto y Obra`:** mediante un diseño apilado a ancho completo (`100 %` en una columna), registrar el nombre de la obra, el responsable técnico, el **marco reglamentario único del proyecto**, la localización reactiva sobre el único mapa interactivo de toda la plataforma con botón **`Compartir ubicación`** (sin coordenadas decimales `Lat, Lon` expuestas al usuario) y la sección **`Origen del Hormigón y Traslado a Obra (Carbono A4)`** (**elaboración *in situ* en la misma obra**, con traslado nulo de hormigón fresco, o **planta elaboradora externa**, con evaluación de trayecto y transporte `Etapa A4`), todo respaldado por **autoguardado continuo** (sin botón manual de guardado) y menú transversal **`Historial ▾`** con deshacer/rehacer.
2. **Pre-diagnosticar y estudiar el terreno en `Estudio de Suelos`:** abrir con la primera subpestaña dedicada **`Pre-diagnóstico del Terreno`** (orientativa previa a campaña), calcular fundaciones superficiales y profundas con `FS` normativo bloqueado, ejecutar ensayos de laboratorio y campo, controlar compactación y detectar tempranamente si el suelo o el agua freática requieren criterios especiales frente a ataques químicos.
3. **Caracterizar cada fracción de árido por separado en `Laboratorio de Áridos`:** medir sus huecos, humedad superficial, absorción, desempeño mecánico, limpieza y compatibilidad química antes de combinar las fracciones.
4. **Diseñar la dosificación en `Laboratorio de Hormigón`:** calcular la fórmula por volúmenes absolutos ($1.000\text{ L/m}^3$), armonizando resistencia mecánica, durabilidad frente al ambiente de exposición y trabajabilidad geométrica según armaduras y encofrados.
5. **Acompañar la ejecución en `Producción y Curado`:** escalar el pastón piloto preservando íntegra la relación agua/cemento, planificar el curado según el clima real de la ubicación, documentar remitos en recepción y validar estadísticamente la conformidad de las probetas cilíndricas.
6. **Evaluar alternativas en `Optimización y Carbono (BETA)`:** comparar soluciones más eficientes en costo, resistencia y huella ambiental con referencias reales del sector y ajustar las curvas de dosificación a partir de los ensayos propios de cada planta u obra *(desarrollado en detalle en el Capítulo 5)*.

### Un Proyecto = Un Único Marco Reglamentario Coherente (`AR / ES / US`)

La plataforma separa de forma estricta **tres marcos regulatorios internacionales** para que nunca se mezclen criterios, series de tamices ni clases de exposición incompatibles dentro de una misma obra:

- **Perfil Argentina (`AR`):** orientado a la práctica y reglamentación nacional vigente para estudios geotécnicos, áridos, tecnología y estructuras de hormigón, y control en obra.
- **Perfil España / Europa (`ES`):** alineado con la normativa europea e ibérica de geotecnia, edificación, áridos y hormigón estructural.
- **Perfil EE. UU. / Internacional (`US`):** basado en los estándares internacionales y estadounidenses de mecánica de suelos, agregados, diseño volumétrico y control de calidad.

*(El detalle exacto de cada código normativo, tabla y ensayo se desarrolla en el capítulo correspondiente y se consolida en el [`Capítulo 6`](06_apendices_y_glosario.md).)*

**Definición centralizada e indicador permanente:**  
Cada proyecto opera de punta a punta bajo un **único marco reglamentario** definido al crear la obra o en la tarjeta **`Proyecto y Normativa`** dentro de **`Proyecto y Obra`** (con sugerencia orientativa según el país donde se ubica el predio: `Argentina → AR`, `España / Unión Europea → ES`, `EE. UU. / Internacional → US`). Las demás pestañas exhiben ese marco en su tira superior compacta junto al estado de autoguardado continuo y al menú transversal **`Historial ▾`**, garantizando coherencia total entre suelos, tamices, dosificación, recepción y probetas. Para evaluar o ejecutar un proyecto bajo otra jurisdicción internacional se crea un **Nuevo Proyecto**.

**Ocultamiento dinámico limpio por norma:**  
Según el perfil reglamentario del proyecto, HormigónIA **muestra únicamente** los módulos, tablas y filas de tamices correspondientes a esa jurisdicción (por ejemplo: en `Estudio de Suelos`, `CTE DB-SE-C` en `ES`, `CIRSOC 401` en `AR` e `IBC 1806.2` en `US`; en `Laboratorio de Áridos` y `Laboratorio de Hormigón`, las verificaciones `CIRSOC 200-24` en `AR` y la serie de tamices `IRAM/ASTM` frente a `UNE/ISO`).

> [!TIP]
> Si necesitás contrastar cómo aborda otro reglamento un mismo problema físico (por ejemplo, el tamiz de finos de `0,075 mm` frente a `0,063 mm`, o `T1/T2/T3` frente a `Terzaghi/SPT` o `IBC 1806.2`), creá un proyecto comparativo bajo ese marco normativo y mantené aisladas las memorias técnicas de cada jurisdicción.

### Filosofía, Alcance y Validación Obligatoria en Laboratorio y Obra

HormigónIA nace como una plataforma abierta de ingeniería civil y docencia aplicada: busca acercar herramientas de cálculo riguroso a técnicos, estudiantes, jefes de planta e ingenieros sin sustituir en ningún caso el ensayo físico ni la responsabilidad profesional. El mismo principio se mantiene visible de forma permanente al pie de toda la aplicación y en cada reporte técnico impreso.

> [!IMPORTANT]
> **Validación obligatoria antes de hormigonar:** *HormigónIA es una herramienta gratuita de apoyo técnico, pre-diseño y cálculo. Todos los resultados, dosificaciones, predicciones y optimizaciones son orientativos y deben validarse obligatoriamente mediante pastones piloto, ensayos físicos de laboratorio y aprobación de un profesional responsable antes de su uso en obra.*
>
> Asimismo, el módulo **`Optimización y Carbono (BETA)`** reúne herramientas estadísticas y ambientales avanzadas cuyo alcance experimental requiere lectura crítica. En la **Sección 5.0** del [`Capítulo 5`](05_optimizacion_carbono_ml.md) se explican en detalle sus fuentes de referencia, dominios de validez y límites físicos.

---

## 0.2 Cómo Leer Este Libro Según tu Perfil (Público Dual)

HormigónIA articula dos saberes que se complementan en cada etapa de la obra: la **experiencia práctica del laboratorio y el obrador** y el **análisis estructural y normativo de la oficina técnica**. Este libro está escrito para ambos perfiles en simultáneo, uniendo claridad operativa y rigor matemático en un lenguaje común.

### Ruta A — Técnicos de Laboratorio, Sobrestantes y Jefes de Obra

Si tu tarea principal es ejecutar ensayos físicos, preparar pastones de prueba, controlar camiones en obra o registrar probetas, seguí este recorrido dentro de cada capítulo:

1. Leé siempre el apartado **1. ¿Qué es y para qué sirve? (Nivel Técnico / Obra)** para comprender qué fenómeno físico mide el ensayo y cómo aporta precisión a la estructura y al trabajo del equipo.
2. Saltá luego al apartado **3. Paso a paso en la app** y al **4. Caso práctico resuelto** para ver en qué casillero va cada pesada o medición y qué valores son esperables.
3. Revisá el apartado **5. Claves operativas y buenas prácticas de mejora**, que reúne criterios prácticos de balanza, secado, enrase y consistencia de unidades para obtener resultados confiables desde la primera lectura.
4. Consultá el apartado **2. Fundamento físico y normativo** cada vez que quieras profundizar en el criterio técnico detrás de una alerta o de una validación automática en pantalla.

### Ruta B — Ingenieros Civiles, Estructurales, Geotécnicos y de Materiales

Como ingeniero, dominás los fundamentos de tu especialidad principal, pero una obra real obliga a revisar información generada por otras áreas:

- Un **ingeniero estructural** necesita revisar si un estudio geotécnico clasificó adecuadamente un suelo como `T1/T2/T3`, si la curva de Casagrande o el `SPT` muestran arcillas blandas o expansivas, y cómo afecta la variabilidad de los áridos el desvío estándar $S$ adoptado para $f'_{cm}$.
- Un **ingeniero geotécnico o vial** puede necesitar comprobar que los sulfatos detectados en el suelo se tradujeron correctamente en una relación $(a/c)_{\max} = 0.45$ y en la resistencia mínima exigida en pilotes o zapatas.
- Un **jefe de planta o tecnólogo del hormigón** necesita revisar el fundamento del empaquetamiento granular (`De Larrard`), la comparación ambiental y económica entre alternativas de mezcla y la validez de calibrar su curva de resistencia con roturas propias de planta.

Para vos, los apartados **2. Fundamento físico y normativo** y **4. Caso práctico resuelto** presentan todas las ecuaciones constitutivas, hipótesis, cotas físicas de validación y referencias normativas sin "cajas negras".

### La plantilla pedagógica de 5 bloques

Todos los módulos técnicos de los capítulos `01` a `05` siguen invariablemente esta secuencia:

| Bloque | Nombre en cada módulo | Qué contiene |
| :-: | :--- | :--- |
| **1** | **¿Qué es y para qué sirve? (Nivel Técnico / Obra)** | Explicación directa del fenómeno físico, su ejecución en laboratorio/obra y su impacto económico o estructural. |
| **2** | **Fundamento físico y normativo (Nivel Ingeniería)** | Ecuaciones exactas en LaTeX, límites normativos (`CIRSOC`/`IRAM`/`CódE-21`/`CTE`/`ACI`/`ASTM`) y criterios de validación física automática. |
| **3** | **Paso a paso en la app** | Campos exactos de entrada, unidades, selectores, gráficos y mapas interactivos, semáforos y reportes imprimibles. |
| **4** | **Caso práctico resuelto** | Ejercicio numérico completo verificado contra el motor de cálculo de la plataforma, desde los datos crudos hasta el veredicto técnico. |
| **5** | **Claves operativas y buenas prácticas de mejora** | Protocolos de verificación rápida, consistencia de unidades (`%` vs. `kg/m³`, `L` vs. `m³`, coma decimal) y recomendaciones prácticas de mejora continua. |

---

## 0.3 Mapa de Conexión Física entre los Seis Módulos de la Aplicación

Tanto la barra superior de HormigónIA como el **flujo físico de información** entre los seis módulos siguen exactamente la cronología real de obra:

```mermaid
flowchart TD
    T0["Proyecto y Obra (Datos, Norma unica, Mapa unico, Origen A4, Autoguardado e Historial)"]
    T1["Estudio de Suelos (Pre-diagnostico, CTE/CIRSOC 401/IBC, SPT, Proctor y Cono, DCP)"]
    T2["Laboratorio de Aridos (Lotes individuales, Fisicas, Quimica, Fuller)"]
    T3["Laboratorio de Hormigon (Volumenes absolutos CIRSOC/CodE-21/ACI)"]
    T4["Produccion y Curado (4 subpestanas: Piloto, Clima, Recepcion/Probetas, Planta)"]
    T5["Optimizacion y Carbono [BETA] (Carbono, Prediccion, Alternativas, Calibracion)"]

    T0 -->|"Normativa unica, obra, coordenadas y origen"| T1
    T0 -->|"Serie de tamices y marco normativo"| T2
    T0 -->|"Marco normativo y trayecto A4"| T3
    T0 -->|"Ubicacion de obra y origen/trayecto A4"| T4
    T0 -->|"Resumen de origen y trayecto A4"| T5
    T1 -->|"Suelo salino o acido -> Aviso Q2, a/c <= 0.45"| T3
    T2 -->|"Lotes completos: densidades, humedad, absorcion y tamices -> Dmax"| T3
    T3 -->|"Receta 1 m3 (cemento, agua, aridos, f'c) -> Huella de carbono"| T5
    T3 -->|"Mezcla base (kg/m3, L/m3) -> Paston piloto y asentamiento"| T4
    T4 -->|"Roturas a 7, 14 y 28 d -> Calibracion temprana de planta"| T5
    T5 -->|"Validar mezcla -> Aplicar en Laboratorio de Hormigon"| T3
```

### Los 6 puentes operativos reales en HormigónIA

1. **Puente `Proyecto y Obra` (Contexto Único → Todos los Módulos):**
   Los datos de la obra, el responsable técnico, el **marco reglamentario único** (`AR / ES / US`), la ubicación de obra y planta fijada de forma reactiva en el **único mapa interactivo** de la plataforma (con botón **`Compartir ubicación`** y sin exponer coordenadas decimales `Lat, Lon`) y la sección **`Origen del Hormigón y Traslado a Obra (Carbono A4)`** (*elaboración in situ* con traslado nulo de hormigón fresco o *planta elaboradora externa*) se comparten en solo lectura hacia los demás módulos. Esto alimenta la subpestaña **`Pre-diagnóstico del Terreno`** en `Estudio de Suelos`, las series de tamices, la **consulta meteorológica automática** de curado y la **sincronización automática del tiempo de tránsito** (`Planta → Obra`) en `Producción y Curado`, así como las emisiones de transporte `Etapa A4` (`EN 15804`) en `Laboratorio de Hormigón` y `Optimización y Carbono`.
2. **Puente `Estudio de Suelos` → `Laboratorio de Hormigón` (Durabilidad Estructural):**
   Cuando en `Estudio de Suelos` se registra presencia de sales solubles/sulfatos, tendencia ácida, suelo agresivo o un $\text{pH} \le 8.5$, la plataforma traslada ese aviso automáticamente hacia `Laboratorio de Hormigón`. Allí aparece un banner de advertencia geotécnica con un botón para aplicar criterios de durabilidad frente a sulfatos: eleva la exposición a `Q2`, acota la relación $a/c$ máxima a `0.45`, ajusta la resistencia mínima de diseño y recuerda especificar cemento resistente a los sulfatos (`ARS` o `MRS`).
3. **Puente `Laboratorio de Áridos` → `Laboratorio de Hormigón` (Trazabilidad por Lote Individual y $D_{\max}$ Real):**
   `Laboratorio de Áridos` guarda **cada fracción por separado** (`arena`, `gravilla`, `grava`, `grava2`) con código incremental (`#0001`, `#0002`, etc.) y estado (`En curso`, `Completo`, `Archivado`). Si un técnico guarda un ensayo sin terminar al finalizar el turno, el lote queda *En curso* y **el dosificador impide seleccionarlo** hasta completar sus variables obligatorias. Además, la granulometría verificada determina automáticamente el Tamaño Máximo $D_{\max}$ informado en `Laboratorio de Hormigón` —manteniendo coherencia entre laboratorio y diseño— y el registro diario de humedad permite mantener al día las lecturas sin sobreescribir los ensayos base del lote.
4. **Puente `Laboratorio de Hormigón` → Carbono en Vivo y `Producción y Curado`:**
   Cada vez que `Laboratorio de Hormigón` resuelve el cierre en $1.000\text{ L/m}^3$, actualiza de inmediato dos destinos:
   - La **Tarjeta Viva de Huella de Carbono**, que mantiene coherencia entre la categoría resistente del cemento de diseño y su familia química (`CPN`, `CPF`, `CPC`, `CPE`, `CPP`, `LC3`, `CAH` o `CUSTOM`), ubica la mezcla frente a las referencias ambientales de su clase resistente y suma la `Etapa A4` cuando rige planta elaboradora externa.
   - El módulo **`Producción y Curado`**, que recibe la receta seca/húmeda en peso y volumen por $\text{m}^3$ ($\text{kg/m}^3$, $\text{L/m}^3$), el asentamiento objetivo y la densidad teórica para escalar pastones por volumen (`L` o $\text{m}^3$), separar despacho de pastón piloto y evaluar ajustes reológicos en obra sin volver a cargar los materiales.
5. **Puente `Producción y Curado` → `Optimización y Carbono` (Iteración Temprana a 7 y 14 días y Curva de Planta):**
   En `Producción y Curado`, las roturas de probetas validan la dispersión interna y la conformidad del lote. Los resultados a **7, 14 y 28 días** pueden trasladarse directamente a la sección de **Calibración de Planta** de `Optimización y Carbono`, proyectando las edades tempranas mediante factores de madurez para evaluar tendencias y ajustar la curva real $\ln(f'_{cm}) = \ln(K_{\text{obra}}) - b_{\text{obra}} \cdot (a/c)$ sin paralizar la obra esperando los 28 días.
6. **Puente Simétrico `Optimización y Carbono` ↔ `Laboratorio de Hormigón` (Validación y Aplicación Directa):**
   El traspaso funciona de manera explícita en ambos sentidos: en **`Optimización y Carbono`** se pulsa **`Validar y habilitar para Diseño`** para revisar y dejar lista la alternativa elegida, y en **`Laboratorio de Hormigón`** aparece el botón directo **`Aplicar mezcla optimizada al diseño activo`**, que incorpora esos parámetros (cemento, adiciones cuando aplica, relación $a/c$ y aire) al diseño activo y refresca su huella de carbono.

---

## 0.4 Integridad de Cálculo, Trabajo Colaborativo y Reportes de Auditoría

> [!IMPORTANT]
> **Validación física automática en toda la plataforma:** al cargar un ensayo o calcular una dosificación, HormigónIA admite indistintamente punto o coma decimal (`,` o `.`) y verifica automáticamente la coherencia física y normativa de cada valor antes de mostrar el resultado.

### 0.4.1 Cálculo centralizado y validación física automática

Todos los cálculos de la plataforma se procesan de forma centralizada para garantizar que cualquier dispositivo —ya sea un celular en obra, una tablet en laboratorio o una PC en oficina— obtenga exactamente el mismo resultado al decimal y evitar datos incoherentes o fórmulas inconsistentes.

Además, el sistema distingue con claridad entre una **advertencia técnica** (un valor físicamente posible que merece atención) y un **bloqueo por inconsistencia física** (una lectura imposible según las leyes de la física):

| Nivel de Respuesta | Color / Estado | Qué significa físicamente | Ejemplos reales en laboratorio y obra |
| :--- | :--- | :--- | :--- |
| **Validación física aprobada** | Verde | Respeta las leyes de conservación y cumple las cotas normativas del perfil elegido. | Suelo `T1`, arena con `EA = 82%`, mezcla con $a/c = 0.45$, lote de probetas conforme. |
| **Advertencia técnica / orientativa** | Ámbar | El ensayo o diseño continúa disponible, pero presenta un umbral de precaución o una anomalía de ensayo que el operador decide revisar o conservar. | Finos de suelo $> 10\%$; `LP > LL` en Atterberg; curva granulométrica donde un tamiz más fino presenta mayor `% pasante` que uno más grueso; $EA \in [70, 75)\%$; evaporación de Menzel $\in (0.5, 1.0]\text{ kg/m}^2/\text{h}$; estimación referencial al usar cemento `LC3`. |
| **Bloqueo por inconsistencia física** | Rojo | Los datos contradicen una relación de conservación o rango numérico básico; el cálculo se detiene para que puedas revisar la lectura. | $\rho_{\text{conj}} > \rho_{\text{rel}}$ en áridos; densidad seca Proctor mayor a la curva de saturación `ZAV`; adición de agua $\Delta W > 50\%$ del pastón piloto en reología. |

### 0.4.2 Trabajo sin conexión y equipos multidisciplinarios sincronizados

En un obrador alejado o en el subsuelo de una excavación suele no haber señal estable de internet, o el laboratorista necesita guardar una carga parcial antes de cerrar el turno. Por eso la plataforma permite trabajar tanto sin conexión como en equipo en la nube:

- **Autoguardado continuo y trabajo sin conexión (en el dispositivo):** cada edición realizada en cualquiera de las seis pestañas se guarda automáticamente sin necesidad de pulsar ningún botón manual `"Guardar"`, resguardándose en el propio dispositivo y quedando trazada con **deshacer/rehacer** y el menú transversal **`Historial ▾`** (instantáneas del estado integral del proyecto). Todos los ensayos, lotes de áridos, dosificaciones, remitos, probetas y evaluaciones ambientales pueden exportarse e imprimirse **sin necesidad de iniciar sesión**. Si en algún momento se pierde la señal estando con sesión iniciada, los cambios permanecen resguardados localmente y se sincronizan en la nube al recuperar conectividad, sin generar duplicados.
- **Trabajo colaborativo en la nube (por Obra):** al iniciar sesión, cada registro queda vinculado a una **Obra / Proyecto** (por defecto `Obra Personal`) y organizado por disciplina (`suelos`, `aridos`, `hormigon`), tipo de ensayo y estado (`borrador` o `validado`).

La estructura de equipo distingue **5 roles explícitos** con permisos diferenciados sobre una misma obra:

| Rol en el Proyecto | Alcance Operativo | Permisos sobre Ensayos y Obra |
| :--- | :--- | :--- |
| **`admin`** | Dirección técnica / Jefatura de obra o laboratorio | Gestiona la obra, administra miembros y roles, crea, edita y puede eliminar cualquier registro de la obra. |
| **`geologo`** | Responsable geotécnico | Crea y actualiza campañas, clasificaciones `CTE`, `SPT`, Atterberg, Proctor y alertas de suelo agresivo. |
| **`tecnología del hormigón`** | Tecnología del Hormigón | Crea y actualiza dosificaciones, perfiles de durabilidad, optimizaciones y calibraciones de planta. |
| **`laboratorista`** | Laboratorio de materiales / Control en obra | Crea y actualiza lotes de áridos, humedades diarias, recepciones de remitos, reología y rotura de probetas. |
| **`lector`** | Auditoría / Inspección externa / Cliente | Consulta e imprime todos los registros y reportes de la obra, sin capacidad de modificar ni borrar datos. |

Para mantener la trazabilidad inmediata entre planillas impresas y registros digitales, cada ensayo recibe un prefijo identificador único:

- **Suelos:** `CTE` (Clasificación CTE & Presiones), `FIS` (Modelo Trifásico), `ATT` (Atterberg/Casagrande), `GRA` (Granulometría), `REC` (Reconocimiento CTE), `SPT` (Ensayo SPT), `PRO` (Proctor & Control), además de los registros heredados `DCP` y `SUELO`.
- **Áridos:** lotes individuales `#0001`, `#0002`, ..., diferenciados por fracción (`arena`, `gravilla`, `grava`, `grava2`).
- **Producción:** `HF` (Recepción de Hormigón Fresco), `PR` (Control de Probetas), `REO` (Ajuste Reológico) y `CUR` (Plan de Curado).
- **Optimización y Carbono:** `GWP` (Evaluación de Carbono), `PAR` (Optimización de Alternativas) y `CAL` (Calibración de Planta).

### 0.4.3 Respaldos portables y auditoría externa

Cada historial (`Estudio de Suelos`, `Laboratorio de Áridos`, `Laboratorio de Hormigón`, `Producción y Curado` y `Optimización y Carbono`) integra la exportación e importación de un **archivo de respaldo local** portátil (de hasta **`5 MB`**) para compartir campañas entre oficinas o resguardar auditorías sin depender de una conexión activa:

- El sistema verifica automáticamente el formato y la integridad del archivo antes de incorporarlo.
- **Fusión segura sin sobreescritura:** al importar un respaldo sobre un historial que ya tiene datos, se omiten los códigos o identificadores ya existentes para no pisar ensayos previos ni alterar lotes cerrados, informando cuántos registros se incorporaron y cuántos ya estaban presentes.

### 0.4.4 Reportes imprimibles para carpeta de obra (Legibilidad 100 % en Blanco y Negro)

En la mayoría de los obradores, inspecciones municipales y carpetas técnicas conformes a obra, los informes se imprimen en impresoras láser monocromáticas o se escanean en blanco y negro. Si un tablero dependiera únicamente del color (verde, amarillo o rojo) para comunicar un resultado, al imprimirse en escala de grises perdería claridad técnica.

Por ese motivo, el **botón único y contextual de impresión A4** del encabezado —que imprime la **Ficha de Proyecto** desde `Proyecto y Obra` o el informe técnico del módulo activo en las demás vistas— aplica tres criterios editoriales:

1. **Gráficos estáticos de alta nitidez:** las curvas de fluidez, Casagrande, granulometrías, perfil SPT, Proctor, evolución por edad y dispersión se preparan en alta resolución antes de imprimir para que salgan completas y sin cortes.
2. **Aislamiento de cortes de página:** las tarjetas de resultado, escalas comparativas y figuras se mantienen íntegras en la misma hoja, evitando partir tablas o gráficos por la mitad.
3. **Etiquetas completas en Blanco y Negro:** cada semáforo imprime su categoría y su desvío numérico explícito (por ejemplo, `Bajo carbono (<= P20) · -31,5 % vs. Mediana P50` o `ANULADA por recorrido > 15%`), junto con la referencia normativa, el factor de cemento aplicado y el aviso destacado cuando una estimación es **`SOLO REFERENCIAL`**.

---

## 0.5 Caso Integrador Resuelto de Punta a Punta (Números Verificados en el Motor)

Para comprobar cómo conversan entre sí los módulos bajo una misma obra desde la caracterización inicial hasta el control final, sigamos el recorrido completo de un elemento real: **una zapata de fundación de hormigón armado en un predio con presencia de yesos y sales solubles**. Todos los resultados numéricos mostrados debajo están verificados directamente con el motor de cálculo vigente de la plataforma.

### Etapa 1 — `Estudio de Suelos`: Detección de terreno `T3` y agresividad química

El geotécnico carga los antecedentes preliminares del predio en `Clasificación CTE & Presiones`:
- Terreno kárstico en yesos/sales, presencia de sales solubles y $\text{pH}$ en solución saturada $= 6.2$ ($\le 8.5$).

**Resultado obtenido:**
- **Grupo de Terreno:** `T3` (*"Desfavorable: requiere campaña geotécnica específica hasta estrato firme y evaluación de cimentaciones especiales o profundas."*).
- **Cuadro estándar de campaña:** no aplicable (requiere estudio específico).
- **Suelo salino o agresivo detectado:** sí $\to$ activa automáticamente la recomendación hacia `Laboratorio de Hormigón` para especificar exposición `Q2`, relación máxima $(a/c)_{\max} = 0.45$, resistencia mínima de diseño y cemento resistente a sulfatos.

### Etapa 2 — `Laboratorio de Áridos`: Auditoría física de la arena para la mezcla

En el laboratorio de materiales se ensaya el Lote `#0001` de arena natural (masa seca $= 24.0\text{ kg}$, densidad de conjunto $\rho_{\text{conj}} = 1.50\text{ kg/dm}^3$, densidad relativa seca $\rho_{\text{rel}} = 2.50\text{ g/cm}^3$, humedad medida $H = 4.0\%$ y Módulo de Finura $MF = 2.65$).

**Cálculos verificados:**
- **Densidad aparente a granel:** $1500.0\text{ kg/m}^3$.
- **Coeficiente de aporte:**
  $$C_a = \frac{\rho_{\text{conj}}}{\rho_{\text{rel}}} = \frac{1.50}{2.50} = 0.60$$
- **Porcentaje de oquedad:**
  $$O(\%) = \left(\frac{\rho_{\text{rel}} - \rho_{\text{conj}}}{\rho_{\text{rel}}}\right)\times 100 = \left(\frac{2.50 - 1.50}{2.50}\right)\times 100 = 40.0\%$$
- **Volumen de conjunto para $24\text{ kg}$ y demanda mínima de pasta teórica:**
  $$V_{\text{conj}} = \frac{24.0}{1.50} = 16.0\text{ L}, \qquad V_{\text{pasta}} = 0.40 \times 16.0 = 6.4\text{ L}$$
- **Esponjamiento y agua equivalente en acopio:** para arena media con $H = 4.0\%$, el factor resulta $K_{\text{ent}} = 1.2667$ (el volumen aparente crece un $26.67\%$) y el agua aportada por metro cúbico aparente es $H_{\text{eq}} = 60.0\text{ kg/m}^3$.

### Etapa 3 — `Laboratorio de Hormigón`: Dosificación `H-30` bajo exposición `Q2` (`CIRSOC 200-24 / 201-25`)

Con la alerta de suelo agresivo aplicada, se configura en `Laboratorio de Hormigón` una dosificación bajo perfil **`CIRSOC 200-24 / 201-25`**, exposición **`Q2`**, hormigón **`H-30`**, cemento **`CPC40` ($K = 96$)**, método granular **Bolomey** sobre serie `IRAM` (3 áridos disponibles con $D_{\max} = 19\text{ mm}$ detectado en tamices) y relación $a/c = 0.45$ para $1.0\text{ m}^3$:

**Exigencias y receta verificada:**
- **Envolvente normativa aplicada (`Q2`, `CIRSOC 200-24 Tabla 2.5`):** $(a/c)_{\max} = 0.45$, cemento mínimo $= 280.0\text{ kg/m}^3$, $f'_{c,\min} = 35.0\text{ MPa}$ (`H-35`), aire mínimo $= 1.0\%$. *(Nota: la traza transversal conserva la etiqueta de referencia `H-30 / Q2` para trazabilidad del ejemplo completo; la mezcla con $a/c = 0.45$ supera holgadamente el piso vigente de `H-35` y `280 kg/m³`.)*
- **Resistencia teórica de Abrams ($a/c = 0.45$, $K = 96$, aire $1.5\%$):** $f'_{cm} = 43.98\text{ MPa}$ ($f'_c$ estimado $= 37.38\text{ MPa}$).
- **Dosificación seca para $1.0\text{ m}^3$:**
  - Cemento `CPC40`: **$453.4108\text{ kg/m}^3$** ($\ge 280\text{ kg/m}^3$, cumple).
  - Agua objetivo de diseño: **$204.03\text{ kg/m}^3$** ($a/c\text{ efectiva} = 0.45$).
  - Árido fino (arena seca): **$1121.44\text{ kg/m}^3$**.
  - Árido grueso total (grava seca): **$629.21\text{ kg/m}^3$** (sin fracción gravilla al optimizar el ajuste Bolomey sobre la curva cargada).
  - Módulo de Finura combinado: **$4.4541$**.
  - **Densidad teórica normalizada a $1\text{ m}^3$:** **$2408.1\text{ kg/m}^3$**.

### Etapa 4 — `Optimización y Carbono`: Impacto `GWP A1–A3` según la familia de cemento

Con exactamente esos insumos por metro cúbico ($453.4108\text{ kg}$ de cemento, $204.03\text{ L}$ de agua, $1121.44\text{ kg}$ de fino y $629.21\text{ kg}$ de grueso, transporte `medio` $= 35.0\text{ kg CO}_2\text{/m}^3$ y clase resistente **`H-30`** sobre `10.686` mezclas EPD comparables con percentiles `P20 = 279.0`, `P50 = 345.0` y `P80 = 421.0 kg CO₂-eq/m³`), el comparador evalúa distintas familias `IRAM 50000`:

| Cemento (`IRAM 50000`) | Factor Clínker A1 (`kg CO₂/kg`) | Cemento `A1` (`kg CO₂/m³`) | Áridos + Agua (`A1`) + `A2–A3` | **GWP Total (`kg CO₂/m³`)** | Intensidad (`kg CO₂/MPa`) | Desvío vs. Mediana `P50` | Semáforo EPD |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`CPN`** (Portland Normal) | `0.83` | `376.3` | `10.8 + 35.0` | **`422.2`** | `14.07` | `+22.4 %` | Rojo — *Alto carbono (> P80)* |
| **`CPC`** (Compuesto) | `0.62` | `281.1` | `10.8 + 35.0` | **`327.0`** | `10.90` | `-5.2 %` | Azul — *Mejor que la mediana (P20–P50)* |
| **`CPE`** (con Escoria) | `0.58` | `263.0` | `10.8 + 35.0` | **`308.8`** | `10.29` | `-10.5 %` | Azul — *Mejor que la mediana (P20–P50)* |
| **`CAH`** (Alto Horno) | `0.42` | `190.4` | `10.8 + 35.0` | **`236.3`** | `7.88` | `-31.5 %` | Verde — *Bajo carbono (<= P20)* |

> [!TIP]
> Observá el valor ingenieril de cruzar las disciplinas: en un terreno sulfatado (`Q2`), pasar de un `CPN` a un cemento con escoria (`CPE`) o de alto horno (`CAH`) no solo mejora la resistencia química frente a los sulfatos, sino que además logra una **reducción de entre $113{,}4$ y $185{,}9\text{ kg CO}_2/\text{m}^3$** (un ahorro de hasta $185{,}9\text{ kg CO}_2/\text{m}^3$) manteniendo idéntica relación $a/c = 0.45$. Si además reducimos el contenido unitario de cemento utilizando aditivos plastificantes o empaquetamiento optimizado en el Capítulo 5, el ahorro se multiplica.

### Etapa 5 — `Producción y Curado`: Control estadístico de probetas a 28 días

Durante el hormigonado de las zapatas se moldean tres amasadas consecutivas (`A1`, `A2`, `A3`) con dos cilindros normalizados `150×300 mm` (área $= 17.671,46\text{ mm}^2$, factor de esbeltez $1.0$) ensayados a 28 días bajo `CIRSOC 200-24 / 201-25` (`Modo 1`, $f'_c = 30.0\text{ MPa}$):

**Resultados verificados:**
- **Amasada `A1`** ($610.0$ y $628.0\text{ kN}$): tensiones $34.52$ y $35.54\text{ MPa}$ $\to$ media **$35.03\text{ MPa}$**, recorrido **$2.91\% \le 15.0\%$** (`VÁLIDA`).
- **Amasada `A2`** ($595.0$ y $612.0\text{ kN}$): tensiones $33.67$ y $34.63\text{ MPa}$ $\to$ media **$34.15\text{ MPa}$**, recorrido **$2.82\% \le 15.0\%$** (`VÁLIDA`).
- **Amasada `A3`** ($620.0$ y $640.0\text{ kN}$): tensiones $35.08$ y $36.22\text{ MPa}$ $\to$ media **$35.65\text{ MPa}$**, recorrido **$3.17\% \le 15.0\%$** (`VÁLIDA`).
- **Conformidad del lote (`Modo 1`):** `3` amasadas válidas (`0` anuladas), mínimo individual $= 34.15\text{ MPa}$ (exige $\ge 26.50\text{ MPa}$), media móvil de 3 $= 34.94\text{ MPa}$ (exige $\ge 30.00\text{ MPa}$) $\to$ veredicto **`CONFORME`**.

---

## 0.6 Convenciones de Unidades, Notación y Marco Normativo del Libro

Para evitar ambigüedades entre planillas de laboratorio (expresadas en gramos y centímetros cúbicos) y planillas de planta u obra (expresadas en kilogramos, litros y metros cúbicos), HormigónIA trabaja con unidades físicas explícitas en cada dominio y aplica conversiones exactas en pantalla y en los reportes.

### Tabla de unidades y factores de conversión exactos

| Magnitud Física | Unidad de Laboratorio | Equivalencia en Obra / Proyecto | Factor Exacto |
| :--- | :---: | :---: | :--- |
| **Densidad / Peso específico** | $\text{g/cm}^3$ o $\text{kg/dm}^3$ | $\text{kg/m}^3$ | $1\text{ g/cm}^3 = 1.000\text{ kg/m}^3$ |
| **Peso unitario geotécnico** | $\text{g/cm}^3$ | $\text{kN/m}^3$ | $1\text{ g/cm}^3 = 9.81\text{ kN/m}^3$ |
| **Tensión / Resistencia / Presión** | $\text{MPa}$ ($\text{N/mm}^2$) | $\text{kg/cm}^2$ | $1\text{ MPa} = 10.0\text{ kg/cm}^2$ |
| **Presión de terreno** | $\text{MPa}$ | $\text{kN/m}^2$ ($\text{kPa}$) | $1\text{ MPa} = 1.000\text{ kN/m}^2$ |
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

Con el panorama general y las convenciones claras, ya podés abrir el **[Capítulo 1 — Estudio de Suelos](01_suelos_y_geotecnia.md)** para dominar desde la inspección preliminar del terreno hasta el control de compactación con curva de saturación cero (`ZAV`).
