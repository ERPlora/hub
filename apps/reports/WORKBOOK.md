# Workbook — Informes (app)
Prefijo: REPORTS
Alcance MVP: restaurante y peluquería (no viene en ninguna plantilla: la enciende desde la tienda quien quiere sacar
gráficos de sus datos)
Estado de la app: el cuaderno, sus pantallas, «Analizar», las exportaciones y el panel de Inicio están hechos
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `reports`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Informes contesta con cifras y gráficos lo que preguntas de tu negocio con tus palabras: «¿cuánto vendí este mes?»,
«¿qué productos se venden más y cuáles menos?», «¿a qué horas vendo más?». Cada respuesta queda como un bloque de un
cuaderno, con su frase, sus cifras y su gráfico o su tabla. El cuaderno se guarda como informe y, cada vez que lo abres,
se calcula otra vez con los datos de ese momento, sin volver a preguntar. Es para el dueño y para quien lleva el negocio.

### En detalle

- **Las cifras no las inventa nadie.** El asistente no calcula: cada bloque se calcula con los datos del negocio, y
  todo número que ves sale de ese cálculo, también los de la frase. Cómo se calcula por dentro no se enseña.
- **Cada petición gasta un mensaje** del asistente de tu plan, también si el cálculo se ajusta solo la primera vez.
  Abrir un informe, recalcularlo, cambiar el periodo o el gráfico, ver los datos y exportar no gastan ninguno.
- **Cada uno ve lo suyo.** Los datos se leen con los permisos de quien pide o abre el informe: un informe guardado por
  el dueño, abierto por un responsable que no ve los costes, no le enseña esos costes. Cada bloque guarda el último
  resultado que calculó cada persona y solo se lo enseña a ella; al abrir el informe se calcula otra vez.
- **Los gráficos de líneas, de barras y las listas con barras** los pinta la app y dicen el valor al pasar el dedo o el
  ratón. Cualquier otro gráfico (una tarta, un mapa de calor) llega como imagen.
- **El periodo** del informe («Este mes», «Mes pasado», «Últimos 30 días»…) se mueve con el tiempo: un informe de
  «Este mes» abierto el mes que viene enseña el mes nuevo.
- **Desde una lista**: en la barra de toda lista que se puede descargar, **Analizar** abre un informe nuevo con esa
  lista y sus filtros ya puestos.
- **Se exporta**: el informe a PDF y a Excel, cada tabla a CSV y cada gráfico como imagen.
- **Un bloque puede ir a Inicio** como un panel más.

### Quién la usa y qué hace cada uno

- El **propietario**, el **administrador** y el **responsable** piden bloques, guardan informes, los abren, los exportan
  y ponen bloques en Inicio, cada uno con los datos que su rol ve.
- El **empleado** no ve Informes; el propietario se lo puede dar en su rol.
- El **asistente** (con la sesión de quien pregunta) dice qué informes hay guardados («¿qué informes tengo?») y qué
  dice cada uno con lo último que calculaste, los da en PDF, en Excel o en CSV y, con una tarjeta que confirma la
  persona, los abre, los guarda, los renombra, les cambia el periodo, los duplica, los elimina, ordena sus bloques y los
  pone en Inicio. Los bloques nuevos, sus cambios, su tipo de gráfico y calcularlos otra vez se hacen dentro del
  cuaderno.

## Referencia adoptada

**Square AI, Toast IQ y Shopify Sidekick** contestan en lenguaje llano sobre los datos del negocio, con frase, cifras y
gráfico, y con los permisos de quien pregunta (Toast IQ pide el permiso de informes de ventas; Square AI, ser
propietario o administrador). **Shopify** guarda la pregunta como exploración propia y la vuelve a calcular al abrirla,
como **Stripe Sigma**, que guarda la consulta con su gráfico de líneas o barras. **Square AI y Power BI** fijan un
gráfico en el panel de inicio. **El análisis de datos de ChatGPT** calcula cada respuesta aparte, pinta interactivos
los gráficos de barras y líneas y el resto como imagen. Los periodos relativos son los de **Shopify** y
**Square**. Tabla y enlaces en «Decisiones de mercado».

## Antes de empezar

1. Enciende **Informes** desde la tienda. Usa el asistente: hace falta un plan que lo incluya, y cada petición gasta un
   mensaje de los del mes.
2. Ten datos en las apps que tienes encendidas: ventas cobradas, productos, clientes, facturas, turnos de caja, gastos,
   citas… Informes lee todas las listas de esas apps que tú puedes ver.

## Pantallas

El menú **Informes** tiene una pantalla con los informes guardados; cada informe se abre en su cuaderno.

### Informes
Aquí están los informes guardados del negocio, en una tabla. Desde aquí empiezas uno nuevo o abres uno guardado, y
cada uno se abre en su cuaderno: allí pides lo que quieres ver y lo vas dejando en bloques, uno debajo de otro, con el
nombre del informe arriba y la caja para pedir abajo.

#### Detalle
Menú **Informes**. Una tabla por páginas con Informe (su nombre), Cambiado (cuándo cambió por última vez), Guardado por
(quién lo guardó por última vez), Bloques (cuántos tiene) y Calculado (cuándo lo calculó por última vez quien mira, o
«Todavía no se ha calculado»); las fechas, la hora si fue hoy, «Ayer» o la fecha, en el reloj del negocio. Del cambiado
más recientemente al más antiguo; se ordena también por nombre. Lo que no cabe espera bajo la fila, que se abre con su
flecha. Buscador «Buscar informe…» por nombre. Al tocar una fila se abre su cuaderno. En cada fila, **Renombrar**,
**Duplicar** y **Eliminar**. **Nuevo informe** es el botón con el «+».

#### Cuaderno
Aquí pides lo que quieres ver y lo vas dejando en bloques, uno debajo de otro. Arriba, el nombre del informe; abajo, la
caja para pedir.

Se abre con **Nuevo informe**, con **Analizar** desde una lista o al abrir un informe guardado. Arriba, el nombre del
informe («Informe sin nombre» hasta guardarlo), los datos con los que empieza si vino de una lista, con sus filtros como
los enseña la lista («Ventas · Pago: Tarjeta»), y el periodo («Este mes»; si vino de una lista, sus fechas,
«1–5 dic 2026», o «Todo»), que se cambia tocándolo. En la barra: **Guardar**; y en su «⋮», **Recalcular**, que calcula
de nuevo todos los bloques, **Exportar como PDF** y **Exportar como Excel**. Un informe guardado tiene su propia
dirección: en la barra, **Copiar enlace** (solo el icono; en el teléfono, dentro del «⋮») la copia y avisa «Enlace
copiado»; un cuaderno sin guardar, que es solo de quien lo abrió, no lo lleva.

Al pie, la caja «¿Qué quieres ver?». Con el cuaderno vacío, encima salen hasta
tres preguntas sugeridas: las de los datos de partida si vino de una lista («Resume estos datos» si esa lista no tiene
preguntas propias, como la de Gastos) y, si no, las de todos los datos que puedes ver; al tocar una, se pide.

En una pantalla ancha, a un lado de los bloques, la **conversación** de este informe: lo que se pidió en este cuaderno y
lo que contestó el asistente. Es solo de este informe: no sale en otro informe ni en el panel del asistente, y un
cuaderno nuevo empieza sin ella. Como la del asistente (BASE-F102), vive en esa pestaña del navegador: recargar la
recupera, cerrar la pestaña la pierde y se borra al cerrar sesión o al cambiar de usuario; los bloques, con lo que se
pidió, se quedan en el informe.

Cada **bloque** lleva lo que se pidió (en pequeño), la frase, sus cifras en una fila de tarjetas de cifra y su gráfico,
su tabla o su imagen. En su fila, con un gráfico, el selector **Líneas**, **Barras** o **Lista** cambia cómo se ve
(solo los que admiten sus datos); al lado, **Ver los datos** (el icono de la tabla) y **Repetir el cálculo**. En su «⋮»: **Pedir un cambio** (el icono del lápiz), que abre la caja para cambiar ese bloque, **Duplicar**,
**Subir**, **Bajar**, **Descargar CSV**, **Descargar imagen**, **Poner en Inicio** (o **Quitar de Inicio**) y
**Eliminar**. En una pantalla estrecha, el selector y **Ver los datos** pasan al «⋮». Una tabla más ancha que el bloque
se desliza a los lados; con el dedo encima, arriba y abajo se mueve el informe, como en el resto del cuaderno.

#### El bloque como panel de Inicio
Un bloque puesto en Inicio es un panel más del tablero: su primera cifra y su gráfico o su lista con barras, como se ven
en el cuaderno, con el nombre del informe por título y lo que se pidió debajo; sin gráfico, la tarjeta de su primera
cifra. Se calcula al abrir Inicio, con los permisos de quien mira, y al tocarlo abre el informe.

## Estados de cada pantalla

| Pantalla | Cargando | Vacío | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Informes | la tabla en carga | «Todavía no hay informes», con **Nuevo informe**; con búsqueda, «Sin resultados» | «No se han podido cargar los informes.» con **Reintentar** | «No tienes permiso» / «Esta app no está disponible en este negocio» (BASE-F26) en lugar de la tabla |
| Cuaderno | al abrir un informe, cada bloque con sus pasos; al pedir, la espera del asistente mientras decide y, en cuanto empieza el cálculo, el bloque nuevo con sus pasos («Consultando tus datos…», «Analizando los datos…», «Preparando el resultado…»); mientras guarda, **Guardar** espera | las preguntas sugeridas sobre la caja | el de cada bloque, en el bloque (ver abajo); el de guardar o exportar, en un aviso efímero con su motivo | igual que Informes |
| Bloque | sus pasos («Consultando tus datos…», «Analizando los datos…», «Preparando el resultado…») | «No hay datos en este periodo.», con lo que se pidió | «No se ha podido calcular este bloque.» con **Reintentar**; «El cálculo ha tardado demasiado.» con **Pedir un cambio**; «Hay demasiados datos en las ventas para calcularlos de una vez: acorta el periodo o filtra más.» con **Pedir un cambio**; «No se ha podido calcular ahora: inténtalo de nuevo en un momento.» con **Reintentar** si el cálculo no está disponible; «Has usado los mensajes del asistente de tu plan este mes.» sin **Reintentar** | «No puedes ver las ventas: pide ese permiso a quien lleva el negocio.» o «Las ventas no están disponibles: su app está apagada.», sin cifras |
| Panel de Inicio | el de cualquier panel | «Sin datos» | «No se pudo cargar» con **Reintentar** | no sale |

Además, en el cuaderno: si el cálculo se ajustó solo, el bloque lo dice debajo («Se ajustó el análisis para obtener
este resultado.»); si lo pedido no se puede contestar con los datos del negocio, el asistente lo dice y ofrece las preguntas
sugeridas, sin bloque; con los mensajes del mes gastados, «Has usado los mensajes del asistente de tu plan este mes.» con
**Ver planes**, y lo que ya hay se sigue viendo, recalculando y exportando.

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| REPORTS-F01 | Calcular un bloque | hecho | todas |
| REPORTS-F02 | Pedir un bloque en el cuaderno | hecho | todas |
| REPORTS-F03 | Pedir un cambio sobre un bloque | hecho | todas |
| REPORTS-F04 | Cambiar el tipo de gráfico y ver los datos | hecho | todas |
| REPORTS-F05 | Repetir, duplicar, mover y eliminar un bloque | hecho | todas |
| REPORTS-F06 | Guardar el cuaderno como informe | hecho | todas |
| REPORTS-F07 | Ver, renombrar, duplicar y eliminar los informes | hecho | todas |
| REPORTS-F08 | Abrir un informe guardado, calculado con los datos de ahora | hecho | todas |
| REPORTS-F09 | Analizar una lista en un informe nuevo | hecho | todas |
| REPORTS-F10 | Exportar el informe a PDF y a Excel | hecho | todas |
| REPORTS-F11 | Descargar la tabla de un bloque en CSV y su gráfico como imagen | parcial | todas |
| REPORTS-F13 | Poner un bloque en Inicio como panel | hecho | todas |
| REPORTS-F14 | Cambiar el periodo del informe | hecho | todas |

### REPORTS-F01 Calcular un bloque
Estado: hecho
Vertical: todas
Actor: sistema
Pantalla: ninguna (lo usan el cuaderno, los informes guardados, las exportaciones y los paneles de Inicio)
Pasos:
1. El Hub lee cada fuente del bloque con la consulta de lista de su app, entera, con los permisos de quien pide o abre,
   hasta 50.000 filas y 5 MB por fuente, y la prepara como un CSV: los importes en unidades de su moneda, las fechas y
   horas en el reloj del negocio y, junto a cada dato que señala otro registro (las categorías de un producto, la de
   una línea, quién atendió una venta, su tipo de IVA), el nombre de ese registro tal como lo ve quien pide, para que
   el bloque agrupe y enseñe por nombre y nunca por un identificador. El periodo del informe pone las fechas de las
   fuentes que las tienen.
2. Calcula el bloque aparte, con sus datos (hasta 6 MB en total), el periodo y la fecha de hoy, en 30 segundos como
   mucho. Al pedir o cambiar un bloque, el cálculo lo prepara el asistente en el Hub, a partir de lo que se pidió, y se
   ajusta solo una vez si no sale a la primera.
3. Recoge las piezas del resultado (la frase, las cifras, la tabla, el gráfico de líneas, de barras o la lista con
   barras, la imagen o el fichero) y las guarda con el bloque, firmadas por quien lo calculó. La frase escribe sus
   fechas y sus importes como el resto de la app, en el idioma del negocio («1 de diciembre de 2026», «1.234,50 €»).
Entra: lo que se pidió del bloque, sus fuentes con sus filtros, el periodo del informe y la persona que pide o abre,
con sus permisos.
Sale: el último resultado del bloque, o por qué no se pudo calcular, dicho en llano; aviso `reports.block.calculated`.
Cómo se calcula por dentro no sale nunca a la pantalla. Mientras se calcula no queda abierta ninguna transacción del
negocio.
Si falla: un cálculo que no sale ni ajustado, o que no enseña nada, «No se ha podido calcular este bloque.» con
**Reintentar**, que vuelve a pedir el bloque desde lo pedido y con los mismos datos, y gasta un mensaje del asistente
(quien solo ve los informes no lo tiene); pasado el tiempo, «El cálculo ha
tardado demasiado.»; una fuente por encima del tope, «Hay demasiados datos en las ventas para
calcularlos de una vez: acorta el periodo o filtra más.», sin calcular nada sobre datos a medias; si el cálculo no
está disponible, «No se ha podido calcular ahora: inténtalo de nuevo en un momento.» con **Reintentar**. Una fuente que la
persona no puede leer, o de una app apagada, no se lee: el bloque dice cuál. Si ninguna fuente tiene filas en el
periodo, no se calcula y el bloque dice «No hay datos en este periodo.». El cálculo no tiene salida a internet y nunca
ve los datos de otro negocio.
Implicados: REPORTS-F02, REPORTS-F03, REPORTS-F05, REPORTS-F08, REPORTS-F10, REPORTS-F13, REPORTS-F14

### REPORTS-F02 Pedir un bloque en el cuaderno
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Abre **Informes** y pulsa **Nuevo informe** (el «+»). Sale enseguida el cuaderno vacío, sin conversación, sin datos
   de partida ni nada que elegir antes, con tres preguntas sugeridas de todos los datos que puede ver: «¿Cuánto vendí
   este mes?», «¿Qué productos se venden más y cuáles menos?», «¿A qué horas vendo más?»; sin permiso para ver las
   ventas, las de lo que sí ve.
2. Escribe en «¿Qué quieres ver?» lo que quiere, con sus palabras, o toca una sugerida. Para hablar en lugar de
   escribir, el micrófono del teclado del dispositivo escribe en la caja; no se pide sola: la persona la revisa y
   pulsa **Pedir**.
3. Mientras el asistente decide qué calcular, se ve su espera: tres puntos que parpadean donde va a salir el
   bloque, sin pasos. En cuanto empieza el cálculo, aparece el bloque nuevo con sus pasos: «Consultando tus
   datos…», «Analizando los datos…» y «Preparando el resultado…». En la conversación, la respuesta del asistente sale
   cuando la tiene, sin repetir lo pedido. La conversación es la de este informe: lo pedido en otro no sale aquí.
4. El bloque queda con la frase, sus cifras y un gráfico o una tabla, o una imagen si el gráfico no es de líneas, de
   barras ni una lista con barras. Su título dice lo que contesta, sin el periodo («Ventas», no «Ventas de este mes»):
   el periodo es el del informe, arriba, y vale para todos sus bloques. Si la pregunta nombra un periodo («¿cuánto
   vendimos en diciembre?», «el año pasado», «ayer»), ese pasa a ser el del informe antes de calcular, y el bloque lo
   cuenta: un mes o un año por su nombre queda como «Personalizado» con sus días, y «el mes pasado», como «Mes pasado».
   Si el informe ya tenía otros bloques, se calculan de nuevo con él y un aviso lo dice: «El periodo del informe es
   ahora “Mes pasado”: sus demás bloques se calculan de nuevo.». Al pasar el dedo o el ratón por el gráfico sale
   el valor de ese punto. En la tabla
   y en los valores de un gráfico, los importes llevan la moneda del negocio y sus decimales y los porcentajes su
   signo, como las cifras, y un valor de una lista se nombra como en su pantalla: la etapa de un cliente es
   «Contacto» o «1ª compra», como en Clientes, nunca «lead» ni otra palabra.
5. Si el cálculo se ajustó solo, el bloque lo dice debajo: «Se ajustó el análisis para obtener este resultado.».
6. Pide lo siguiente: cada petición añade un bloque debajo.
Entra: lo que pide la persona y los datos que ella puede ver, de cualquier app encendida: «Compara las facturas con los
gastos de este mes» da un bloque con las dos.
Sale: un bloque al final del cuaderno, guardado ya con él (un cuaderno sin guardar es solo de quien lo abrió);
`reports.block.calculated`, y con un periodo nombrado, el periodo guardado con el informe (`reports.report.updated`). Un mensaje del asistente del mes por petición, también si el cálculo se ajusta solo.
Si falla: sin datos en el periodo, el bloque dice «No hay datos en este periodo.» y conserva lo pedido. Si lo pedido no
se puede contestar con los datos del negocio (el tiempo de mañana, los datos de otro negocio), el asistente lo dice y
ofrece las preguntas sugeridas, sin bloque. Si el asistente contesta solo con palabras, sin bloque, el cuaderno lo dice
bajo lo pedido, «Esa pregunta no ha dado ningún bloque. Pregúntala de otra forma o prueba con una de estas:», con las
preguntas sugeridas y **Reintentar**, que lo pide otra vez y gasta otro mensaje. Si el cálculo no
sale ni ajustado, «No se ha podido calcular este bloque.» con **Reintentar**, que vuelve a pedir el bloque y gasta otro
mensaje. Si lo pedido necesita unos datos que el
bloque no lee, el bloque calcula con los que lee y su frase dice cuáles no lee. Si a algunas filas les falta un dato (el
coste de un producto que no lo tiene puesto), el bloque calcula con las que lo tienen y su frase dice qué deja fuera; si
no lo tiene ninguna, dice que no se puede calcular, nunca cero. Con los mensajes del mes gastados,
«Has usado los mensajes del asistente de tu plan este mes.» con **Ver planes**. Sin conexión o con el asistente caído,
su aviso de siempre con **Reintentar**.
Implicados: REPORTS-F01, REPORTS-F03, REPORTS-F06, REPORTS-F14, BASE-F93, BASE-F104, BASE-F106

### REPORTS-F03 Pedir un cambio sobre un bloque
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En el «⋮» del bloque, pulsa **Pedir un cambio** (el icono del lápiz): el campo sale al pie del bloque, a la vista y
   con el cursor puesto.
2. Escribe el cambio: «ordénalo de menor a mayor», «solo los pagos con tarjeta», «por semanas en vez de por días».
3. Mientras el asistente decide cómo cambiar el bloque, el bloque se queda como estaba, con su último resultado, y
   la espera del asistente (tres puntos que parpadean) sale al final del cuaderno, debajo del último bloque. En
   cuanto empieza el cálculo, el bloque se calcula de nuevo en su sitio, con sus pasos, con el cambio y conservando
   lo que no se pide cambiar (lo que calcula, sus datos, la agrupación, las cifras, el gráfico o la tabla), y queda
   cambiado con su título. El título solo cambia si se pide («llámalo Ventas por producto»).
4. Si el cambio pide unos datos que el bloque no lee («compáralo con los gastos»), el bloque los lee desde entonces junto
   a los suyos, sin perder ninguno ni cambiar sus filtros, hasta cuatro por bloque: así se arregla un bloque que no se
   pudo calcular porque le faltaban datos.
5. Si el cambio nombra un periodo («ahora del año pasado»), ese pasa a ser el del informe, como al pedir un bloque, y los
   demás bloques se calculan de nuevo con él.
Entra: el bloque, lo que se pide cambiar y los datos que la persona puede ver.
Sale: el bloque cambiado en su sitio (`reports.block.calculated`); un mensaje del asistente del mes.
Si falla: como al pedir un bloque en el cuaderno. Si el cambio no se puede hacer, el bloque se queda como estaba y el asistente dice por qué.
Para conservar las dos versiones, se duplica el bloque antes.
Implicados: REPORTS-F01, REPORTS-F02, REPORTS-F05, REPORTS-F14

### REPORTS-F04 Cambiar el tipo de gráfico y ver los datos
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En un bloque con gráfico, elige **Líneas**, **Barras** o **Lista**: el bloque se pinta así al momento.
2. **Ver los datos** (el icono de la tabla) abre bajo el gráfico la tabla con los valores que pinta. En una pantalla
   estrecha, el selector y **Ver los datos** están en su «⋮».
Entra: el bloque ya calculado.
Sale: el tipo elegido, que se guarda con el bloque (`reports.block.updated`). No llama al asistente, no gasta mensajes y
no calcula otra vez.
Si falla: un bloque con imagen no cambia de tipo: se ve o se descarga. **Lista** solo sale con una serie de valores. Si el
bloque ya no existe, «Este bloque ya no existe.».
Implicados: REPORTS-F06, REPORTS-F11

### REPORTS-F05 Repetir, duplicar, mover y eliminar un bloque
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Cuaderno
Pasos:
1. En el «⋮» del bloque, **Repetir el cálculo** lo calcula otra vez con los datos de ahora, sin el asistente.
2. **Duplicar** pone una copia justo debajo, con el mismo resultado.
3. **Subir** y **Bajar** lo mueven un sitio.
4. **Eliminar** lo quita del cuaderno, y los de debajo suben.
5. Por el asistente, duplicarlo, moverlo y eliminarlo sale en una tarjeta con lo que pidió el bloque y el nombre de su informe;
   para eliminarlo pide escribir CONFIRMAR. Un cuaderno abierto enseña el cambio al volver a abrirlo.
Entra: el bloque.
Sale: el cuaderno cambiado (`reports.block.calculated`, `reports.block.created`, `reports.block.updated` o
`reports.block.deleted`). No gasta mensajes.
Si falla: repetir el cálculo falla como al calcular un bloque, en el propio bloque. Si el bloque ya no existe, «Este bloque ya no
existe.».
Si al duplicar no llega la respuesta del servidor (la conexión se corta): «No hemos podido confirmar si el bloque se duplicó.
Si vuelves a duplicarlo no se hará otra copia.» en un aviso efímero; al volver a pulsar **Duplicar** en ese bloque sale la
copia que ya se había hecho, una sola vez.
Implicados: REPORTS-F01, REPORTS-F06

### REPORTS-F06 Guardar el cuaderno como informe
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Cuaderno
Pasos:
1. Pulsa **Guardar**. La primera vez pide el nombre y propone lo primero que se pidió.
2. El informe queda en **Informes**. Guardar otra vez un informe abierto cambia su nombre si se cambió y dice quién lo
   guardó por última vez.
Entra: el nombre y el cuaderno con sus bloques.
Sale: el informe en **Informes**, con quién lo guardó (por su nombre de Mi perfil, si no el de su ficha de Personal, si
no el de su cuenta) y cuándo (`reports.report.updated`); lo ven todas las personas que
pueden ver Informes. Un cuaderno sin guardar es solo de quien lo abrió y se descarta cuando esa persona empieza otro.
Si falla: sin nombre, o con más de 120 caracteres, no se guarda y el campo lo dice; si el cuaderno ya no existe, «Este
informe ya no existe.».
Implicados: REPORTS-F07, REPORTS-F08

### REPORTS-F07 Ver, renombrar, duplicar y eliminar los informes
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Informes
Pasos:
1. Abre **Informes**: la tabla de los informes guardados, el cambiado más recientemente primero, por páginas. Busca por
   nombre si hay muchos.
2. En la fila de un informe, **Renombrar** cambia el nombre.
3. **Duplicar** crea «Copia de …» con los mismos bloques, ya guardada.
4. **Eliminar** pide confirmación y lo borra con sus bloques.
5. Por el asistente, «renombra el informe de noviembre», «duplícalo» o «bórralo» sale en una tarjeta con el nombre del
   informe; para borrarlo pide escribir CONFIRMAR.
Entra: los informes del negocio.
Sale: el informe cambiado, copiado o borrado; avisos `reports.report.updated`, `reports.report.created` y
`reports.report.deleted`.
Si falla: «No se han podido cargar los informes.» con **Reintentar**; el de una acción, en un aviso efímero con su
motivo («Este informe ya no existe.»).
Si al duplicar no llega la respuesta del servidor (la conexión se corta): «No hemos podido confirmar si el informe se
duplicó. Si vuelves a duplicarlo no se hará otra copia.» en un aviso efímero; al volver a pulsar **Duplicar** en ese informe
queda una sola copia.
Implicados: REPORTS-F06, REPORTS-F08, REPORTS-F13

### REPORTS-F08 Abrir un informe guardado, calculado con los datos de ahora
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Informes, Cuaderno
Pasos:
1. Toca la fila del informe.
2. Cada bloque se calcula de nuevo con los datos de ese momento, el periodo del informe y los permisos de quien abre,
   cada uno con sus pasos: un «este mes» es el mes de hoy.
3. **Recalcular** (en la barra) los calcula todos otra vez cuando quiera.
4. El informe tiene su propia dirección: con **Copiar enlace**, en la barra, se manda a otra persona que ve Informes,
   que lo abre tal cual, calculado con lo que ella puede ver.
Entra: el informe guardado y los datos que la persona puede ver.
Sale: los bloques con las cifras de ahora (`reports.block.calculated`). No llama al asistente ni gasta mensajes. Cada
persona ve el último resultado que calculó ella, nunca el de otra, que pudo ver datos que ella no ve.
Si falla: cada bloque falla por su cuenta, como al calcular un bloque. Un bloque cuyos datos no puede ver quien abre dice «No
puedes ver las ventas: pide ese permiso a quien lleva el negocio.»; uno de una app apagada, «Las ventas no están
disponibles: su app está apagada.».
Implicados: REPORTS-F01, REPORTS-F06, REPORTS-F07

### REPORTS-F09 Analizar una lista en un informe nuevo
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable, con permiso para ver esa lista
Pantalla: Cuaderno; toda lista que se puede descargar (BASE-F138), en la barra de su tabla
Pasos:
1. En la lista, con los filtros que quiera puestos, pulsa **Analizar** (el icono del gráfico, en la barra de la tabla,
   junto a **Descargar**; en el teléfono, en el menú «⋮» de la barra, con su icono y su nombre).
2. Se abre un cuaderno nuevo con esa lista y sus filtros como datos de partida, que la cabecera dice con el nombre de la
   lista y sus filtros como los enseña la lista («Ventas · Estado: Anulada»), también los que se eligen fuera de su
   tabla («Agenda · Estado: Confirmada»), con las fechas de la lista como periodo
   (sus días, «1–5 dic 2026», o «Todo» si no tiene fechas puestas; una lista sin fechas deja «Este mes») y las preguntas
   sugeridas para esos datos, sin conversación: lo hablado en otro informe no sale en este.
3. Pide lo que quiere ver, como al pedir un bloque en el cuaderno.
Entra: la lista, sus filtros y sus fechas.
Sale: el cuaderno nuevo, sin guardar (`reports.report.created`). Cada bloque que lee esos datos, o las líneas de esas
ventas, se calcula solo con las filas que enseñaba la lista, también al calcularlo otra vez, al duplicar el informe y al
abrirlo; un filtro de los datos de partida pisa el mismo filtro de un bloque. Las líneas se leen con la búsqueda de la
lista de Ventas tal como la hace la lista (por número o cliente), y un bloque de las líneas puede buscar además lo
vendido dentro de ellas. No gasta mensajes hasta que se pide algo.
Si falla: sin **Informes** encendida o sin permiso para pedir informes, el botón no sale. Si no se puede abrir el
informe: «No se ha podido abrir el informe:» seguido del motivo, y la lista sigue como estaba. Si después se elige un periodo que
la lista no admite (las citas de la Agenda se leen de 62 días en 62 días como mucho, nunca en «Todo»), el bloque dice
«Agenda no se puede calcular para este periodo: elige uno más corto.».
Implicados: REPORTS-F02, BASE-F138, SALE-F28, INVENTORY-F11, CUSTOMER-F02, INVOICE-F16, CASH_REGISTER-F11

### REPORTS-F10 Exportar el informe a PDF y a Excel
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Cuaderno
Pasos:
1. En el «⋮» de la cabecera, elige **Exportar como PDF** o **Exportar como Excel**.
2. Se descarga el informe tal como lo tienes en pantalla: de cada bloque, el último resultado que calculaste tú. No se
   calcula nada otra vez.
3. El PDF lleva el nombre del informe, su periodo, quién lo calculó y cuándo, y cada bloque con lo que se pidió, su
   frase, sus cifras, su tabla y su imagen. Un gráfico de líneas, de barras o de lista sale como la tabla de sus datos:
   una columna con las categorías y otra con los valores.
4. El Excel lleva una hoja de resumen con lo mismo que el PDF arriba (el nombre, el periodo, quién y cuándo) y, de cada
   bloque, lo que se pidió, sus frases y sus cifras; y una hoja por cada tabla, gráfico o imagen de un bloque, que se
   llama con el número del bloque y lo que se pidió.
5. En el PDF, las cifras, los importes en la moneda del negocio (también los de las tablas y los valores de un
   gráfico) y las fechas van como se escriben en el idioma de quien exporta; en el Excel van como números y fechas,
   que la hoja de cálculo enseña en su idioma, y los importes y los porcentajes de una tabla o de los valores de un
   gráfico con el formato de su moneda o de porcentaje, como las cifras.
Entra: el informe y, de cada bloque, el último resultado que calculó quien exporta.
Sale: el fichero descargado, con el nombre del informe («Informe sin nombre» si no se ha guardado). No gasta mensajes ni
calcula nada.
Si falla: «No se ha podido completar la acción: …» con el motivo; se vuelve a elegir en el «⋮». Un bloque sin resultado
sale en el fichero con lo que se pidió y su motivo («Este bloque no se ha calculado.», «No hay datos en este
periodo.», «El cálculo ha tardado demasiado.», «No se ha podido calcular este bloque.» o el de sus datos, como «No
puedes ver las ventas…»), y el resto sale igual. Un fichero que haya preparado el cálculo no va dentro: se descarga
desde su bloque.
Implicados: REPORTS-F01, REPORTS-F08, REPORTS-F11

### REPORTS-F11 Descargar la tabla de un bloque en CSV y su gráfico como imagen
Estado: parcial — el CSV ya se descarga desde el menú del bloque; falta la imagen, que la hace la pantalla
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Cuaderno
Pasos:
1. En el «⋮» del bloque, **Descargar CSV** baja su tabla; si el bloque no tiene tabla, los datos de su gráfico: una
   columna con las categorías y otra con los valores.
2. **Descargar imagen** baja su gráfico, o su imagen, como PNG, tal como se ve: la hace la pantalla con lo que ya pinta.
Entra: el último resultado del bloque que calculó quien descarga.
Sale: el fichero descargado, con lo que se pidió por nombre. El CSV lleva las cifras con punto decimal y las fechas como
`2026-11-30`, como las da el cálculo, para que cualquier hoja de cálculo las lea. No calcula otra vez ni gasta mensajes.
Si falla: un bloque sin tabla ni gráfico calculados por quien mira no ofrece **Descargar CSV**; si la descarga no se
puede hacer, un aviso en el bloque lo dice.
Implicados: REPORTS-F04, REPORTS-F10

### REPORTS-F13 Poner un bloque en Inicio como panel
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Cuaderno, Inicio
Pasos:
1. En el «⋮» de un bloque de un informe guardado, pulsa **Poner en Inicio**. Solo lo ofrecen los bloques con una cifra,
   un gráfico o una lista con barras.
2. Un aviso dice «Puesto en Inicio». El bloque sale al final del tablero de Inicio de este dispositivo como un panel
   más, y en «Personalizar panel» de los demás, entre los disponibles.
3. El panel se calcula al abrir Inicio, con los permisos de quien mira, y no cambia hasta volver a cargarlo. Al tocarlo
   se abre el informe.
4. **Quitar de Inicio**, en el mismo menú, lo quita de todos los tableros («Quitado de Inicio»).
Entra: el bloque guardado y los datos de quien mira Inicio.
Sale: el bloque marcado para Inicio (`reports.block.updated`). No gasta mensajes.
Si falla: como cualquier panel de Inicio: «No se pudo cargar» con **Reintentar**. Quien no puede ver informes no ve el
panel; un bloque o un informe eliminado desaparece del tablero.
Implicados: REPORTS-F01, REPORTS-F07, BASE-F06, BASE-F07

### REPORTS-F14 Cambiar el periodo del informe
Estado: hecho
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Cuaderno
Pasos:
1. Toca el periodo, arriba del cuaderno, y elige otro: «Hoy», «Ayer», «Últimos 7 días», «Últimos 30 días», «Esta
   semana», «Semana pasada», «Este mes», «Mes pasado», «Este año», «Año pasado», «Personalizado» (desde y hasta) o
   «Todo».
2. Todos los bloques se calculan otra vez con ese periodo, y la frase de cada uno nombra el periodo nuevo con sus
   fechas, como se dice dentro de una frase, también la de un bloque pedido para un solo día: con «Hoy», «el 24 de
   diciembre de 2026», y con «Este año», «entre el 1 de enero y el 24 de diciembre de 2026». Un título o una etiqueta
   lo escriben como fechas sueltas: «1 de enero – 24 de diciembre de 2026». El título de cada bloque se queda como
   estaba y sigue valiendo, porque no nombra el periodo; el que la persona pidió con uno («llámalo Ventas
   de diciembre») se queda como lo pidió.
Entra: el periodo nuevo; los días se cuentan con el reloj del negocio, la semana empieza el lunes y «Este …» llega hasta
hoy.
Sale: el periodo guardado con el informe (`reports.report.updated`) y los resultados nuevos. No gasta mensajes. Los datos
sin fecha (productos, clientes) no cambian con el periodo.
Si falla: un «Personalizado» sin las dos fechas, o con «Hasta» antes de «Desde», sale junto a las fechas y no cambia
nada.
Implicados: REPORTS-F01, REPORTS-F02, REPORTS-F03, REPORTS-F08

## Servicios: lo que entra y lo que sale

Todo se puede pedir por la pantalla y la API, con las mismas reglas y permisos. El asistente de siempre (con la sesión
de quien pregunta) hace con los informes y sus bloques lo mismo que la pantalla, cada cambio con su tarjeta. Pedir un
bloque nuevo o un cambio en uno se hace en el cuaderno, donde el asistente usa las herramientas que el cuaderno le
ofrece mientras está abierto, y allí se calcula otra vez y se elige su tipo de gráfico; por eso `reports.block.run`,
`reports.block.recalculate`, `reports.block.set_chart`, `reports.tool.list` y `reports.source.list` solo los usan el
cuaderno y el panel de Inicio.

### Lo que ofrece: consultas

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los informes guardados, el cambiado más recientemente primero, con quién los guardó y cuándo, cuántos bloques tienen y cuándo los calculó quien pregunta; búsqueda por nombre, en páginas; se sigue en vivo | ver los informes | F07 | `reports.report.list` |
| Un informe con sus bloques: lo pedido, el cálculo, sus fuentes, el tipo de gráfico y el último resultado que calculó quien pregunta | ver los informes | F08, F14 | `reports.report.detail` |
| Los datos que la persona puede analizar: cada lista de las apps encendidas que puede leer, con sus columnas | ver los informes | F02, F09 | `reports.source.list` |
| Las herramientas que el cuaderno ofrece al asistente, con las columnas y los filtros de cada lista que la persona puede usar | pedir informes | F02, F03 | `reports.tool.list` |
| El informe en PDF, con el último resultado de cada bloque que calculó quien lo pide | ver los informes | F10 | `reports.report.pdf` |
| El informe en Excel, con el último resultado de cada bloque que calculó quien lo pide | ver los informes | F10 | `reports.report.excel` |
| La tabla de un bloque, o los datos de su gráfico, en CSV, del último resultado que calculó quien la pide | ver los informes | F11 | `reports.block.csv` |
| Los bloques puestos en Inicio de los informes guardados, cada uno con el nombre de su informe y lo que se pidió: un panel de Inicio cada uno | ver los informes | F13 | `reports.block.pinned` |

### Lo que ofrece: acciones

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Abre un cuaderno nuevo, sin guardar, con sus datos de partida y su periodo | pedir informes | F02, F09 | `reports.report.create` |
| Guarda el cuaderno con su nombre | pedir informes | F06 | `reports.report.save` |
| Cambia el nombre de un informe | pedir informes | F07 | `reports.report.rename` |
| Cambia el periodo de un informe | pedir informes | F14 | `reports.report.set_period` |
| Duplica un informe con sus bloques | pedir informes | F07 | `reports.report.duplicate` |
| Elimina un informe con sus bloques | pedir informes | F07 | `reports.report.delete` |
| Calcula un bloque nuevo o cambiado a partir de lo que se pidió, y dice al asistente su resultado o por qué no se pudo calcular | pedir informes | F01, F02, F03 | `reports.block.run` |
| Calcula otra vez un bloque guardado con los permisos de quien pide | ver los informes | F01, F05, F08, F14 | `reports.block.recalculate` |
| Guarda el tipo de gráfico elegido | pedir informes | F04 | `reports.block.set_chart` |
| Duplica un bloque justo debajo | pedir informes | F05 | `reports.block.duplicate` |
| Mueve un bloque | pedir informes | F05 | `reports.block.move` |
| Elimina un bloque | pedir informes | F05 | `reports.block.delete` |
| Pone un bloque en Inicio | pedir informes | F13 | `reports.block.pin` |
| Quita un bloque de Inicio | pedir informes | F13 | `reports.block.unpin` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `reports.report.created` | Se abre un cuaderno o se duplica un informe | El informe (`id`) |
| `reports.report.updated` | Se guarda, se renombra o se cambia el periodo de un informe | El informe (`id`) |
| `reports.report.deleted` | Se elimina un informe | El informe (`id`) |
| `reports.block.calculated` | Se pide, se cambia o se calcula otra vez un bloque | El bloque (`id`) y su informe (`report_id`) |
| `reports.block.created` | Se duplica un bloque | El bloque (`id`) y su informe (`report_id`) |
| `reports.block.updated` | Se mueve un bloque, cambia su tipo de gráfico o se pone en Inicio o se quita | El bloque (`id`) y su informe (`report_id`) |
| `reports.block.deleted` | Se elimina un bloque | El bloque (`id`) y su informe (`report_id`) |

### A qué reacciona

A nada: lee las listas de las otras apps cuando calcula.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver los informes, calcularlos otra vez y exportarlos | sí | sí | sí | no | `reports.view` |
| Pedir informes: pedir y cambiar bloques, guardar, renombrar, duplicar y eliminar informes | sí | sí | sí | no | `reports.manage` |

Los datos de cada bloque se leen además con los permisos de quien pide o abre: los de cada lista y los de dato, como
«ver los costes» (BASE-F119).

## Para quien lo mantiene

### Modelo

- `Report` (en la BD de cada negocio): `title`, `saved_at` y `saved_by` (vacío = cuaderno sin guardar, solo de quien lo
  abrió, `created_by`), `sources` (los datos de partida que trajo **Analizar**: `[{key, params, shown, name, dates}]`, con
  `shown` los filtros como los enseñaba la lista, `name` el nombre que le dio su tabla y `dates` sus dos filtros de
  días), `period` con `period_from` y `period_to` para «Personalizado» (vacío = «Todo»), `created_at` y `updated_at`. Al abrir un cuaderno
  nuevo se borran los que esa persona tenía sin guardar: nunca hay más de uno por persona.
- `Block`: el informe, `position`, `request` (lo que se pidió, con el cambio), `code` (el cálculo en Python), `sources`
  (`[{key, params}]`: una lista y sus filtros), `chart` (`line`, `bar`, `list`, `table` o vacío, lo que dio el cálculo),
  `pinned` (puesto en Inicio) y el último resultado: `status` (`done`, `empty`, `failed`), `outputs`, `stdout`,
  `error_code`, `error_message`, `traceback`, `duration_ms`, `corrected`, `calculated_at` y `calculated_by`.
- Claves UUIDv7. Las personas son `base.HubUser`. Ninguna clave ajena a otra app: una fuente es una clave de
  `apps/reports/sources.py`, que dice la operación de lista de su app, o el nombre de la operación de cualquier otra
  lista (`expense.expense.list`). Los datos de partida de un cuaderno (`Report.sources`) guardan además, de una lista
  que no es de las seis, el nombre (`name`) que le dio su tabla y los dos filtros de sus días
  (`dates`).

- «Analizar» es `frontend/components/AnalyzeButton.vue`, la pieza que Informes pone en la barra de toda tabla con su
  consulta de lista (`table_tools` de `apps.py`, `base/table_tools.py`): la carcasa la monta donde Informes está
  encendida y para quien tiene `reports.manage`, con la consulta, el título y los filtros de la tabla; manda la lectura
  de la lista como `key` y sus filtros tal como los tiene la lista. Al abrir el informe, el servidor hace periodo los
  días de la lista, vengan de un filtro de la tabla o de un selector de fuera (`opening.py`): la propia lista dice cuáles
  de sus filtros son su primer y su último día.

### Reglas que no se rompen

- **El modelo no calcula ni escribe cifras.** Todo número sale del código ejecutado; también la frase del bloque, que
  escribe el propio código con sus valores, para que al calcular otra vez diga lo de ese momento.
- **El código del modelo nunca corre en el Hub.** Lo ejecuta una función de AWS Lambda propia por entorno (prod y
  `pre`), con su imagen de Python y librerías de datos: en subredes privadas sin salida y con un grupo de seguridad sin
  reglas de salida, con un rol que solo escribe sus registros y con el aislamiento por inquilino de Lambda, así que un
  entorno de ejecución nunca sirve a dos negocios. Su programa ejecuta cada bloque en un proceso aparte, sin las
  credenciales del rol, y borra lo que deja. La infraestructura vive en `ERPlora/aws` y el programa en
  `reports_runner/`. No hay modo de cálculo dentro del Hub ni `exec` en ningún sitio.
- **El cliente** (`apps/reports/runner.py`): `lambda.invoke` síncrono de `boto3` con `TenantId` = el id del negocio, a la
  función de `REPORTS_RUNNER_FUNCTION` (solo la tienen `hub` y `worker`; vacía, no hay función y el bloque queda en
  `runner_unavailable`), con los reintentos estándar de botocore para lo pasajero (una función que despierta tras mucho
  tiempo sin uso). Una función que no existe es el mismo error visible. Contrato del evento: `{code, sources:
  {<fuente>: {format: "csv", content}}, params, timeout_seconds: 30}`; de la respuesta, `ok`, `outputs`, `stdout`,
  `duration_ms` y `error` (`code_error`, `timeout`, `output_too_large`, `bad_request`).
- **El código lo escribe el Hub, y nunca sale de él.** El chat solo pide el bloque con palabras (`run_block` lleva
  `request`, `sources` y, para un cambio, `block_id`). `reports.block.run` pide el código al modelo en el servidor
  (`writer.py`), por la puerta de erplora.com de un turno que se contesta de una vez (`base.ai.once`, la misma
  del paso «Pedírselo al asistente» de Automatizaciones): le da las instrucciones de cómo se escribe (`data`, `params`,
  `show.*`, sin red, un porcentaje es 21 para el 21 %, las columnas de importes y de porcentajes de una tabla
  marcadas en `formats` y los valores de un gráfico en `format`, los textos, las cabeceras y los importes en el
  idioma del negocio), lo pedido, las fuentes
  con sus columnas y sus filtros y, para un cambio, lo que el bloque calcula, su código y el cambio aparte, para que
  parta de ese código, conserve las fuentes, lo que calcula y el tipo de resultado, y aplique solo lo pedido. Un
  cambio lee siempre las fuentes del bloque, no las que mande el chat, y el bloque conserva su título salvo que la
  persona pida otro (`title` de `run_block`). El modelo contesta con la herramienta `run_code`; si el código falla en
  sí mismo o termina sin enseñar nada, oye su error, su traza y lo que imprimió, que la persona nunca ve, y escribe
  otro en el mismo turno, hasta tres códigos, con su `continuation`, que no gasta otro mensaje: un código que solo mira
  los datos no le quita la corrección al siguiente. Lo que enseña el bloque es la respuesta, nunca una comprobación de
  los datos. El primer turno de ese cálculo tampoco gasta: la página pasa a `reports.block.run` el `continuation` del
  turno del chat y el `call_id` de su llamada a `run_block` (`for_call`), y ese turno los manda a erplora.com, que lo
  cuenta en el mensaje que ya gastó el chat; así una petición gasta un mensaje. Sin esa marca (lo pide algo que no es el
  chat, o erplora.com no la acepta: usada, caducada o de otro negocio), el cálculo gasta uno propio, como el paso
  «Pedírselo al asistente» de Automatizaciones, que nunca nace de una llamada del chat. El código se guarda en `Block.code`, solo para calcular otra vez: ninguna respuesta de `reports.*` lleva el
  código, lo que imprimió (`stdout`) ni la traza de un error (`tests/test_schemas.py` recorre sus esquemas), y no
  queda en la conversación del navegador.
- **Nada espera al modelo ni a la función con la base abierta.** `reports.block.run` y `reports.block.recalculate` no
  tienen base propia (`database=False`): leen los datos aparte (`base.outbound.apart`), piden el código y invocan la
  función sin ninguna transacción abierta y guardan el resultado aparte con `reports.block.record` (interna, sin ruta).
- **Los datos entran solo por las consultas de lista de las apps**, llamadas por su nombre con el contexto de quien pide
  o abre (`base.operations.call`): su permiso y sus datos ocultos según el rol se aplican solos, y las columnas que la
  persona no ve no salen (`base.exports.visible_columns`). Sin `requires`: una fuente de una app apagada no se ofrece
  ni se lee. **El asistente ofrece toda lista de las apps encendidas que la persona puede leer**, sin que Informes
  nombre ninguna app: las que se ofrecen a un modelo (`base.usable_operations.offered_to_a_model`; su descripción dice lo que guardan) de una app (`kind = "app"`, no las de la
  plataforma) de 100 en 100 (`limit`, `offset` y `total`), que descubre `sources.listed()` en el registro de
  operaciones. Una app nueva trae sus listas sin tocar Informes. Las seis fuentes propias son las de Ventas (las ventas
  y sus líneas, `sale.sale_line.list`), Productos, Clientes, Facturas y Caja (sus sesiones): van primero, se leen en
  orden de creación hasta el conjunto entero y el asistente las conoce por sus columnas y sus filtros. Una lista con la
  que se abrió el cuaderno («Analizar») va después, con el nombre que le dio su tabla, sus columnas y sus filtros. Las
  demás, por su nombre de operación y con lo que su operación dice que guardan y los filtros sin los que no se leen
  (`It needs in params: …`): contadas enteras, las de todas las apps pesarían varios turnos del asistente; el código
  se escribe igual con todas sus columnas. Cualquier otra lista se lee en el orden de la propia lista. La lectura de una lista entera es la de
  `base/list_reading.py`, la misma que la descarga de una lista (BASE-F138). Las líneas de las ventas son las que
  contestan qué se vende más o menos, por producto o por categoría, y la herramienta del asistente lo dice de esa
  fuente. Lo vendido es lo mismo que en Ventas y en Inicio: cada venta trae `revenue`, lo que cuenta como vendido según
  las cifras de Ventas (su total menos lo devuelto, también en parte, y 0 si se anuló), y la fuente de las ventas le
  dice al modelo que lo vendido es su suma y que lo devuelto es la suma de `refunded_total`, también de las ventas
  devueltas solo en parte, que siguen completadas. Lo mismo con las líneas: cada una trae `revenue`, su total menos
  su parte de lo devuelto de su venta (repartido como en lo vendido por profesional de Ventas) y 0 si se anuló, y la
  fuente de las líneas dice que lo vendido de un producto o de una categoría es su suma: las líneas de todas las ventas
  suman lo vendido de Ventas. Las unidades, igual: cada línea trae `sold_quantity`, su cantidad menos la que volvió con
  las devoluciones de su venta (en kilos lo que se vende al peso) y 0 si se anuló, y la fuente dice que lo vendido de un
  producto en unidades es su suma y nunca la de `quantity`, que es lo cobrado. La base imponible y el IVA, igual: cada
  venta trae `revenue_base` y `revenue_tax`, los suyos menos lo que quitaron las rectificativas de sus devoluciones (como
  las cifras de Ventas) y 0 si se anuló, y la fuente dice que la base y el IVA de lo vendido son su suma y nunca la de
  `tax_total`, que es el IVA cobrado sin quitar lo devuelto.
- **Los nombres de los registros**: una columna de una lista que guarda el id o la clave de otro registro lleva la
  marca con la que la tarjeta del asistente lo nombra (`refers`, `base.schemas.assistant.names`), y la fuente lleva a
  su lado `<dato>_name` (`<dato>_names` para una lista de ellos; el dato sin `_id`, `_ids` ni `_key`) con su nombre,
  leído por esa misma lectura como quien pide y una sola vez por registro (`apps/reports/record_names.py`). El id se
  queda, porque es lo que une una fuente con otra. Una fila que ya trae ese nombre (`customer_name`) se queda con el
  suyo, y lo que la persona no puede leer va sin nombre. El modelo que escribe el código sabe qué columna lleva los
  nombres. `tests/test_record_names.py` exige que toda relación de las seis fuentes propias llegue con su nombre;
  cualquier otra lista lo lleva en las columnas que marque. Ventas nombra la categoría de una línea por su lectura de
  nombres (`sale.record.get` con `category_id`), porque no requiere Inventario.
- **Las horas, en el reloj del negocio y sin desfase**: con desfases de verano e invierno mezclados, pandas dejaría la
  columna como texto y el bloque no agruparía por día ni por hora. Los importes, en unidades de su moneda.
- **El periodo** del informe pisa los filtros de fecha de las fuentes que los tienen (ventas y sus líneas, facturas,
  caja y una lista abierta con «Analizar» con sus días) y llega al código en `params` (`period`, `date_from`, `date_to`
  y `today`): «este mes» se mueve con el tiempo. Una fuente sin días del periodo llega entera, y el código se queda con
  las filas del periodo, porque lo pedido es del periodo del informe aunque no lo nombre (el título de un bloque no lo
  nombra): «los gastos» son los del periodo, y solo lo que habla de todos los días («cuántos clientes hay») las lee
  todas. Al asistente se le pide el título sin el periodo y, como a veces lo nombra igual («Ventas del mes»), el Hub
  quita del título con el que nace un bloque el periodo que nombra, en español y en inglés (`titles.py`): el código se
  sigue escribiendo con lo pedido entero. Lo que agrupa por una unidad de tiempo («por hora del día», «por día de la
  semana») no es un periodo y se queda; un título con dos periodos (una comparación), o el que la persona pide para el
  bloque, se queda como se pidió.
  Con él llegan el idioma y la moneda del negocio (`language`, `currency`), con los que el código escribe sus textos,
  sus cabeceras y los importes de la frase.
- **Los datos de partida** del informe (`Report.sources`) filtran cada bloque que lee esa fuente, o una cuya lista
  encuentra sus filas con los mismos filtros (las líneas de las ventas, `rows_of`), al leer, sobre los filtros del bloque:
  un bloque nunca calcula sobre filas que la lista no enseñaba.
- **El último resultado** se guarda con el bloque, firmado por quien lo calculó, y `reports.report.detail` solo se lo
  enseña a esa persona: otra pudo ver columnas que esta no ve, así que lo calcula otra vez con las suyas.
- **Topes**: 30 segundos de código por cálculo; 50.000 filas (`MAX_ROWS`, que dice el primer `total` sin leer más) y
  5 MB por fuente (`MAX_SOURCE_BYTES`); 6 MB por llamada (`MAX_PAYLOAD_BYTES`, el tope de Lambda); hasta 4 fuentes por
  bloque. Pasado un tope, el bloque falla con `source_too_large` sin calcular nada.
- **Piezas con tipo**: frase, cifra (`label`, `value`, `format`: importe, número o porcentaje), tabla, líneas, barras y
  lista con barras (las de `LineChart`, `BarChart` y `BarList` de `@erplora/ui`, y las cifras en `StatCard`), imagen PNG y
  fichero. Lo que no es una de ellas no se pinta. Una cifra en porcentaje vale 21 para el 21 %, como los porcentajes
  del resto del Hub. Una tabla dice en `formats` qué columnas son importes o porcentajes, con los formatos de una
  cifra (`show.table(tabla, formats={"Importe": "currency"})`), y la pantalla, el PDF y el Excel las escriben como
  esas cifras; el CSV deja el número tal cual. Un gráfico dice en `format` qué son sus valores, con los formatos de
  una cifra (`show.chart(serie, format="currency")`), y la pantalla, el PDF y el Excel los escriben como esas cifras.
  Una tabla deja fuera los números de fila que pandas deja al filtrar u
  ordenar (un índice sin nombre
  de números enteros); otro índice, como el que deja una agrupación o las etiquetas de una serie, son sus primeras
  columnas.
- **Exportar no calcula ni llama al modelo**: `reports.report.pdf`, `reports.report.excel` y `reports.block.csv` salen
  del último resultado que calculó quien exporta (el mismo que le da `reports.report.detail`), sin el código de
  ningún bloque. Las piezas que escriben cada fichero no tocan el ORM
  (`queries` les da el informe): `exporting.py` dice el nombre, el periodo, el motivo de un bloque sin resultado y las
  cifras y las fechas en el idioma de quien exporta; `pdf.py` imprime una página HTML (`reports/report.html`) con
  su hoja (`reports/report.css`) por `live.pdf` (WeasyPrint); `excel.py` escribe con XlsxWriter; `csv_file.py`, con `csv` (un texto que empieza como una
  fórmula lleva un apóstrofo delante, `live.list_files.text_cell`). Las tres devuelven `{filename, content_type,
  content_base64}`. Un gráfico sale como su tabla de datos: el servidor no
  pinta gráficos, y la imagen de un gráfico la hace la pantalla.
- **Por qué falla un bloque** (`error.reason`): los de la función (`code_error`, `timeout`, `output_too_large`,
  `bad_request`, `runner_unavailable`), los de sus datos (`source_forbidden`, `source_unavailable`, `source_too_large`)
  y los del modelo que escribe el código (`assistant.quota_exceeded`, `assistant.unavailable`). La persona lee un
  mensaje en llano (`error.message`, `PLAIN` de `services/runs.py`); el error propio del código queda en
  `Block.traceback`, en el Hub. Unos datos vacíos en todas las fuentes, o una fuente que no se puede leer, dejan el
  bloque sin pedir código ni llamar a la función. `corrected`: el primer código falló y el segundo acertó; calcular otra
  vez lo apaga.

### El asistente

- **La petición es una ronda del asistente de la pestaña.** El cuaderno ofrece sus herramientas de página
  (`page_tools` de `base.assistant.browser_turn`) mientras corre una petición hecha en él: `reports.tool.list` las da.
  Informes las declara solas (`assistant_page_tools_alone` de su `AppConfig`), así que esa ronda no ofrece ninguna otra
  herramienta y el modelo no puede contestar con otra, como la de las estadísticas de ventas; lo que se pide en el panel
  del asistente, también con el cuaderno abierto, sigue con las de siempre. `run_block` (sus
  parámetros dicen las columnas y los filtros de cada fuente que la persona puede usar) la contesta la pantalla con
  `reports.block.run`, que escribe el código en el servidor, guarda el bloque y devuelve en `told` lo que oye el
  modelo: la frase, las cifras y las primeras filas, dentro del tope de lo que oye de una herramienta, o por qué no se
  pudo calcular, en llano. Su descripción pide que toda petición del cuaderno sea un bloque, aunque otra herramienta
  del asistente pudiera contestarla, y que nunca enseñe, cite ni describa código, lenguajes, librerías ni cómo se
  calcula por dentro, aunque se lo pidan. Para un cambio, la pantalla añade a su descripción qué bloque se cambia y
  manda su `block_id`: el código lo pone el servidor. `cannot_answer` es para lo que ningún dato
  contesta: la pantalla lo dice y ofrece las sugeridas, sin bloque. Una petición nueva que el modelo contesta solo con
  palabras no deja bloque: la pantalla lo dice igual, con las sugeridas y **Reintentar**. Así la escritura no pide tarjeta ni el
  turno retiene el negocio mientras se calcula. Calcular otra vez, cambiar el tipo, exportar y el panel de Inicio no llaman al modelo.
- En el catálogo del asistente de siempre están todas las operaciones con ruta menos las del cuaderno
  (`reports.block.run`, `reports.block.set_chart`, `reports.tool.list` y `reports.source.list`) y `reports.block.recalculate`, que con
  `reports.block.record` dicen «Not an assistant tool» con `risk: high`: ni son herramienta ni las ofrece
  Automatizaciones. Calcular espera a la función hasta 30 segundos y el turno del asistente tiene abierta la transacción
  del negocio, que Aurora corta a los 30 segundos sin uso. Eliminar es de riesgo alto. La
  tarjeta nombra el informe con `reports.report.find` y el bloque con `reports.block.find`, dos lecturas internas, y
  dice con las palabras de la pantalla el periodo vacío («Todo») y las listas con las que se abre un informe
  (`assistant_cards.py`). El PDF, el Excel y el CSV se entregan para descargar: el CSV viaja como texto (`csv`) y los
  otros dos en base64. `reports.report.detail` toma `offset`, los bloques que se saltan, para que el asistente lea
  entero un informe que no le cabe de una vez (una imagen pesa más que todo lo que oye); la pantalla lo lee sin él.
- Errores: 404 `not_found` («Este informe ya no existe.», «Este bloque ya no existe.», también para el cuaderno sin
  guardar de otra persona); 422 `invalid_payload` por campo (`title`, `period_to` con `invalid_period`, y
  `sources.<n>.params.<filtro>` con `invalid_filter` para un filtro que su lista no tiene, la paginación o el orden, o
  con el error de la propia lista); 403 `permission_denied`; 401 `unauthorized`; 404 `app_inactive`. Lo que falla al
  calcular no es un error de la operación: queda en el bloque con su código.
- **Pruebas**: `tests/test_runner.py` prueba el cliente con el `Stubber` de botocore; `tests/test_writer.py`, el modelo
  que escribe el código, con la puerta sustituida; `tests/test_runs.py` escribe de verdad (el cálculo lee y guarda en
  hilos aparte) y sustituye la puerta y la función. La prueba de aislamiento de la función
  (sin internet ni servicios de la cuenta, un negocio no ve lo de otro y el arranque en frío) corre en `pre`, con la
  infraestructura.
- **Coste**: la función se paga por invocación y por segundo de memoria; sin cálculos no cuesta nada.

### Lo que queda fuera

- La imagen de un gráfico.
- Nada de Informes viaja en la copia del negocio (`blueprint_stays`).
- Mandar un informe por correo cada cierto tiempo.
- Compartir un informe fuera del negocio o con un enlace.
- Editar el cálculo a mano: se cambia pidiéndolo.
- Subir datos de fuera del negocio (un Excel propio) para cruzarlos.
- Gráficos interactivos de tarta, dispersión o mapas: llegan como imagen.
- Que el panel de Inicio de un bloque se actualice en vivo.

### Decisiones de mercado (2026-12-04)

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Square AI | Preguntas en lenguaje llano sobre ventas, clientes, personal y transacciones; se refina con otra pregunta; solo propietarios y administradores; los gráficos se fijan en el panel | https://squareup.com/help/gb/en/article/8516-use-ask-ai-to-get-insights-about-your-business · https://squareup.com/us/en/press/square-ai-open-beta |
| Toast IQ | Pide el permiso de informes de ventas o de personal, y contesta solo con lo que permiten los permisos de quien pregunta | https://support.toasttab.com/en/article/Toast-IQ-Overview |
| Shopify Sidekick | Describe lo que quieres ver en una exploración nueva; la consulta se guarda como exploración propia; gráficos de líneas, barras y donut; exporta a CSV | https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/shopifyql-editor/generate-shopifyql-queries · https://changelog.shopify.com/posts/sidekick-data-visualization-and-export-updates |
| Stripe Sigma | El asistente escribe la consulta desde la pregunta y la cambia con otra; el gráfico de líneas o barras se guarda con la consulta y sale cada vez que se ejecuta | https://docs.stripe.com/stripe-data/write-queries |
| Power BI | Fijar en el panel la respuesta a una pregunta en lenguaje llano | https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboard-pin-tile-from-q-and-a |
| ChatGPT (análisis de datos) | Ejecuta Python en un entorno aislado; gráficos de barras, líneas, tarta y dispersión interactivos y el resto como imagen | https://help.openai.com/en/articles/8437071-data-analysis-with-chatgpt |

Gana preguntar en lenguaje llano y guardar la pregunta y su cálculo para calcularla otra vez al abrirla (Shopify y Stripe
Sigma), con los permisos de quien pregunta (Toast IQ, Square AI) y fijar lo que interesa en el panel de inicio (Square
AI, Power BI). Calcular con Python en un entorno aislado es lo de ChatGPT; el entorno es una función de Lambda propia
porque arranca al pedirla y se apaga sola, sin uso no cuesta nada, su aislamiento (sin red, rol sin permisos, un entorno
por negocio) es configuración nuestra y sirve igual con cualquier modelo del asistente.

## Lo que NO hace, a propósito

- **No inventa cifras**: si el cálculo no sale, lo dice.
- **No ejecuta código en el Hub**: sin la función, el bloque falla con **Reintentar**.
- **No enseña cómo se calcula**: ni el código, ni lo que imprimió, ni la traza de un error llegan a la pantalla, a la
  conversación ni a los ficheros exportados.
- **No calcula sobre datos a medias**: con demasiados datos lo dice y no calcula.
- **No deja que el cálculo vea internet ni otro negocio.**
- **No enseña a nadie datos que su rol no ve**, ni el resultado que calculó otra persona.
- **No gasta mensajes al abrir, calcular otra vez, cambiar el periodo o el gráfico, ni exportar.**
