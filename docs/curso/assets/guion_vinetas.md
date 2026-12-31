# Guion de Estilo y Catálogo de Viñetas Editoriales (`docs/curso/assets/`)

## Guía Maestra de Estilo Unificado

Todas las viñetas del Libro-Curso Técnico de **HormigónIA** comparten exactamente la misma dirección de arte para mantener continuidad editorial de principio a fin:

- **Estilo:** Ilustración técnica editorial de **"línea clara"** (*ligne claire*), contorno de tinta oscura bien definido, sombreado plano y limpio.
- **Paleta:** Azul pizarra, ocre arena/terracota, gris acero, verde apagado y detalles de seguridad en amarillo, siempre sobre **fondo blanco sólido puro** (apto para impresión en color y blanco y negro).
- **Regla tipográfica:** **cero texto, letras, números ni globos de diálogo incrustados dentro de la imagen** (toda explicación o pie de figura vive en el Markdown para evitar artefactos tipográficos).
- **Personajes recurrentes:**
  1. **Técnico joven:** cabello castaño corto, casco amarillo de seguridad, camisa de trabajo verde-celeste arremangada, pantalón azul de trabajo y botines marrones.
  2. **Ingeniero sénior:** cabello canoso corto, casco amarillo de seguridad, campera/chaqueta azul de trabajo con bolsillos frontales sobre camisa clara, pantalón gris y botines marrones.
- **Control anatómico:** exactamente **2 brazos y 2 manos** bien articuladas por personaje y herramientas físicamente coherentes.
- **Tono:** humor sutil y realista de laboratorio de materiales u obra civil.

---

## Portada Oficial

- **`portada_curso_tecnico.jpg`** *(Página 1 a página completa, formato vertical A4)*
  - **Escena:** El ingeniero sénior (con plano enrollado) y el técnico joven (con planilla y lápiz) junto a una mesa de ensayo con Cono de Abrams y dos probetas cilíndricas grises de hormigón, frente a una silueta estructural de puente en construcción y apoyados sobre un corte estratigráfico de suelo y grava. El tercio superior permanece despejado y claro para superponer el título vectorial, subtítulo y pie editorial.

---

## Catálogo de Viñetas Generadas

### Capítulo 1 — `01_suelos_y_geotecnia.md`

1. **`vineta_01_fundaciones_napa.jpg`** *(Sección 1.1b — Capacidad Portante y Fundaciones Profundas)*
   - **Concepto pedagógico:** Frente a un estrato superior blando saturado por napa freática somera, una zapata superficial puede sufrir asentamiento e inclinación, mientras que una fundación profunda alcanza el estrato firme competente.
   - **Escena:** Corte de terreno con banda celeste de napa freática somera y estrato profundo denso de grava; comparación entre zapata superficial levemente inclinada y pilote profundo empotrado en el firme, con el ingeniero sénior señalando el pilote y el técnico joven anotando en su planilla.

2. **`vineta_01_spt_asiento.png`** *(Sección 1.6 — Ensayo SPT)*
   - **Concepto pedagógico:** El tramo inicial ($0\text{–}15\text{ cm}$) solo asienta el tomamuestras partido en el fondo alterado de la perforación; sumar $N_{0\text{-}15}$ al $N_{\text{SPT}}$ o confundir suelo removido con estrato natural distorsiona el cálculo de capacidad portante.
   - **Escena:** Perforación geotécnica con trípode de percusión. El técnico joven sostiene su planilla con una mano y anota con la otra mientras el tomamuestras penetra barro suelto superficial; a su lado, el ingeniero sénior señala las tres marcas horizontales en el varillaje indicando descartar el primer tramo de asiento.

3. **`vineta_01_proctor_zav.png`** *(Sección 1.7 — Compactación Proctor y Curva ZAV)*
   - **Concepto pedagógico:** Ninguna combinación real de humedad $w$ y densidad seca $\gamma_d$ puede superar físicamente la curva teórica de saturación 100 % (`ZAV`). Cuando un punto cae a la derecha de la `ZAV`, casi siempre hubo un error de pesada (por ejemplo, olvidar retirar el collarín de extensión o descontar mal la tara del molde).
   - **Escena:** En laboratorio, un técnico pesa un molde Proctor metálico sobre balanza digital habiendo olvidado desmontar el collarín superior de enrase, y observa desconcertado un gráfico en pizarra donde el punto choca contra la barrera diagonal `ZAV`. A su lado, una ingeniera sénior señala sonriendo el collarín aún montado sobre el cilindro.

4. **`vineta_01_cono_arena_dcp.jpg`** *(Sección 1.8 — Ensayos de Campo: Cono de Arena y DCP)*
   - **Concepto pedagógico:** En control de compactación y subrasantes, el Cono de Arena (`IRAM 10526`) verifica la densidad *in situ* de la capa ejecutada y el penetrómetro dinámico DCP (`ASTM D6951`) evalúa rápidamente la resistencia por estrato.
   - **Escena:** Sobre un terraplén compactado en corte, el técnico joven opera la válvula del Cono de Arena con frasco invertido sobre placa base metálica, mientras el ingeniero sénior sostiene verticalmente el penetrómetro dinámico DCP.

### Capítulo 2 — `02_aridos.md`

1. **`vineta_02_esponjamiento_arena.png`** *(Sección 2.3 — Humedad Superficial y Parábola de Esponjamiento)*
   - **Concepto pedagógico:** Medir arena húmeda por volumen (baldes o carretillas al ras) sin corregir el factor de esponjamiento $K_{\text{ent}}$ introduce hasta un 25–40 % menos de masa seca real de arena en la hormigonera y descalibra el agua libre aportada al pastón.
   - **Escena:** En un obrador tras una lluvia reciente (acopio de arena húmeda con un charco al pie), un operario llena al ras una carretilla con arena esponjada usando un balde hacia la hormigonera. A su lado, en una mesa de control, una ingeniera de laboratorio le muestra dos probetas transparentes graduadas sin números: la izquierda con arena seca compacta y la derecha con la misma masa de arena húmeda ocupando alrededor de un 30 % más de altura por los meniscos de agua entre granos.

2. **`vineta_02_efecto_camisa.png`** *(Sección 2.6 — Finos, Efecto Camisa y Lavado)*
   - **Concepto pedagógico:** En áridos de trituración (machaqueo), el polvo adherido a las caras fracturadas forma una película aislante ("efecto camisa") que impide que la pasta de cemento se adhiera a la roca madre; lavar el árido elimina ese film débil y restituye la resistencia de la interfaz pasta-árido.
   - **Escena:** Mesón de laboratorio partido en dos mitades sobre fondo blanco: a la izquierda, un técnico perplejo observa cómo la cáscara de pasta gris se despega intacta de la piedra partida dejando al descubierto la capa polvorienta ocre; a la derecha, un ingeniero sénior lava la grava enérgicamente con agua limpia sobre un tamiz metálico circular sobre bandeja, dejando los granos oscuros limpios y rugosos.

3. **`vineta_02_equivalente_arena.jpg`** *(Sección 2.6 — Equivalente de Arena `IRAM 1682`)*
   - **Concepto pedagógico:** El Equivalente de Arena evalúa la limpieza de los finos separando la columna inferior de arena limpia de la suspensión superior de arcilla floculada para determinar $EA = (h_a / h_c) \times 100$.
   - **Escena:** En mesa de laboratorio, el técnico joven levanta a trasluz una probeta graduada sin números donde se distinguen nitidamente arena limpia, arcilla floculada y solución transparente; el ingeniero sénior señala la interfaz de lectura junto al pisón metálico.

### Capítulo 3 — `03_laboratorio_hormigon.md`

1. **`vineta_03_dmax_armaduras.png`** *(Sección 3.3 — Elementos Estructurales y Auditoría Automática de Tamaño Máximo $D_{\max}$)*
   - **Concepto pedagógico:** Cuando el tamaño máximo real $D_{\max}$ de la grava excede la tolerancia geométrica de la pieza (separación libre entre barras o espesor de recubrimiento), las piedras se traban encima de la malla formando un puente ("efecto filtro") que deja pasar solo lechada y genera nidos de abeja debajo. Por eso HormigónIA deduce $D_{\max}$ automáticamente del tamizado de `2. Laboratorio de Áridos` y bloquea con alerta cualquier incompatibilidad.
   - **Escena:** Corte transversal dividido en dos columnas transparentes de encofrado sobre fondo blanco puro: a la izquierda, piedras partidas angulosas sobredimensionadas quedan atascadas encima de una densa parrilla de armaduras dejando grandes oquedades vacías debajo; a la derecha, grava de granulometría controlada y mortero envuelven uniformemente barras con igual separación mientras un ingeniero verifica el paso libre con un calibre metálico sin números.

2. **`vineta_03_agua_libre_aridos.png`** *(Sección 3.6 — Corrección Higrométrica de Obra y Agua Neta)*
   - **Concepto pedagógico:** Cargar en la mezcladora toda el agua teórica de diseño ($W_{\text{diseño}}$) sin descontar el agua libre superficial que ya traen la arena y las gravas húmedas ($W_{\text{libre}}$) dispara la relación $a/c$ efectiva en obra, derrumba la resistencia a compresión y favorece la segregación.
   - **Escena:** Obrador sobre fondo blanco puro: junto a un acopio de arena húmeda que escurre agua por la base, un operario vuelca confiado un balde completo de agua adicional en la boca de la hormigonera provocando el desborde de una mezcla excesivamente fluida; a su lado, una ingeniera con casco amarillo señala una balanza de mesón con arena mojada escurriendo hacia un vaso graduado sin marcas numéricas.

### Capítulo 4 — `04_produccion_reologia_curado.md`

1. **`vineta_04_evaporacion_menzel.png`** *(Sección 4.4 — Clima en Obra, Evaporación de Menzel y Curado)*
   - **Concepto pedagógico:** Cuando la combinación de temperatura del hormigón, temperatura ambiente, baja humedad relativa y viento eleva la tasa de evaporación de Menzel por encima de $0{,}5\text{–}1{,}0\text{ kg/m}^2/\text{h}$, el agua superficial se evapora más rápido de lo que tarda en exudar el hormigón, generando fisuras por retracción plástica en las primeras horas si no se aplican barreras de viento, mantas húmedas o membranas de curado de inmediato.
   - **Escena:** Losa de hormigón recién colada sobre fondo blanco puro bajo un sol intenso y ráfagas visibles de viento; de la superficie descubierta ascienden líneas de vapor y aparecen grietas tempranas de retracción plástica, mientras a un costado descansan olvidadas una manta de curado enrollada y una regadera, y un ingeniero con casco amarillo corre señalando cubrir la losa de urgencia.

2. **`vineta_04_agua_mixer.png`** *(Sección 4.5 — Recepción de Hormigón Fresco en Obra)*
   - **Concepto pedagógico:** Añadir agua libre "a ojo" en el camión motohormigonero a pie de obra para ablandar una mezcla que perdió asentamiento destruye la relación $a/c$ de diseño, reduce drásticamente la resistencia a compresión y dispara alertas de no conformidad en el remito. Si el pastón llegó seco dentro de la ventana temporal, debe medirse con Cono de Abrams y corregirse únicamente mediante dosis calculadas de superplastificante o aporte compensado de agua + cemento.
   - **Escena:** Junto a la tolva trasera de un camión motohormigonero sobre fondo blanco puro, el chofer sostiene una manguera abierta echando agua al tambor mientras una jefa de obra con casco amarillo levanta la mano deteniéndolo y señala sobre una chapa metálica el molde troncocónico del Cono de Abrams, el montículo de hormigón fresco y la varilla compactadora.

3. **`vineta_04_temperatura_fresco.jpg`** *(Sección 4.5 — Temperatura del Hormigón Fresco `IRAM 1893` / `ASTM C1064`)*
   - **Concepto pedagógico:** Controlar la temperatura del hormigón fresco antes de colocarlo permite detectar a tiempo desvíos térmicos en clima cálido o frío y activar medidas de protección y curado inmediato.
   - **Escena:** Junto a la canaleta de descarga de un camión motohormigonero bajo sol intenso, el técnico joven introduce la sonda de un termómetro digital sin dígitos en la muestra contenida en carretilla, mientras el ingeniero sénior sostiene una manta húmeda de curado enrollada.

### Capítulo 5 — `05_optimizacion_carbono_ml.md`

1. **`vineta_05_carbono_a4_traslado.jpg`** *(Sección 5.1 — Huella de Carbono Etapa A4: Planta Externa vs. In Situ)*
   - **Concepto pedagógico:** El traslado del hormigón fresco desde planta elaboradora externa incorpora emisiones adicionales de transporte en camión motohormigonero (`Etapa A4`), mientras que la elaboración directa *in situ* en la misma obra anula dicho trayecto.
   - **Escena:** Composición comparativa dividida en dos mitades: a la izquierda un camión hormigonero recorre una ruta larga desde una planta distante con humo de escape; a la derecha el ingeniero sénior y el técnico joven trabajan junto a una hormigonera de obra al pie del encofrado con aire limpio y un brote verde.

2. **`vineta_05_lc3_referencial.png`** *(Sección 5.2 — Predictor Dual de Resistencia y Límites del Dominio ML)*
   - **Concepto pedagógico:** Un modelo predictivo entrenado sobre mezclas históricas tradicionales (cemento Portland, escoria y ceniza volante) pierde validez cuando se le presentan ligantes modernos fuera de su matriz de entrenamiento, como cementos ternarios de arcilla calcinada y caliza (`LC3`) o humo de sílice. En esos casos la estimación es solo referencial y se prioriza la rama física de Abrams o la curva calibrada de planta.
   - **Escena:** En un laboratorio luminoso sobre fondo blanco puro, una ingeniera con gafas de seguridad y un laboratorista sostienen una bolsa de cemento ternario color terracota decorada únicamente con un ícono geométrico de arcilla y caliza (sin texto), junto a un antiguo archivador metálico abierto repleto de carpetas históricas de ensayos y un monitor que muestra una curva con un triángulo ámbar de advertencia sin palabras.

3. **`vineta_05_pareto_equilibrio.png`** *(Sección 5.3 — Optimización Multiobjetivo de Pareto y Selección TOPSIS)*
   - **Concepto pedagógico:** En dosificación multiobjetivo no existe una única mezcla milagrosa que sea simultáneamente la más barata, la de menor huella de carbono y la de máxima resistencia. El Frente No Dominado de Pareto reúne las soluciones donde es imposible mejorar un objetivo sin ceder parcialmente en otro, y `TOPSIS` formaliza el punto de equilibrio según las prioridades de la obra.
   - **Escena:** Ingeniero civil con casco amarillo y camisa azul haciendo equilibrio cuidadoso sobre fondo blanco puro con tres platos giratorios sostenidos por varillas delgadas: el plato izquierdo sostiene una probeta cilíndrica gris de hormigón, el central una pila de monedas doradas sin inscripciones y el derecho un brote vegetal verde.
