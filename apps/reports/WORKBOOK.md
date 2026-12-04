# Workbook — Informes (app)
Prefijo: REPORTS
Alcance MVP: el TPV de restaurante y peluquería (cifras y gráficos de sus ventas, productos, clientes, facturas y caja)
Estado de la app: en construcción (el servidor está hecho; faltan las pantallas, «Analizar», exportar y el panel de Inicio)

> Manual de usuario y especificación de la app `reports`. Se escribe antes que el código: no se programa nada que no
> esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus pruebas de servidor y de pantalla están en verde.

## Para qué sirve y para quién

Informes es un **cuaderno** donde el negocio pide lo que quiere ver de sus datos con sus palabras («¿cuánto vendí este
mes?», «¿qué productos se venden más y cuáles menos?», «¿a qué horas vendo más?») y cada respuesta queda como un
**bloque**: una frase, sus cifras y un gráfico o una tabla. Los bloques se cambian, se repiten, se ordenan y se guardan
juntos como un **informe**, que vuelve a calcularse con los datos del momento cada vez que se abre.

- La IA no calcula ni se inventa cifras: escribe un pequeño programa (Python) sobre los datos del negocio, y ese
  programa lo ejecuta un entorno aislado, fuera del servidor del Hub, sin internet y sin acceso a ninguna base de
  datos. Cada cifra que se ve sale de ese cálculo.
- Los datos los lee el Hub con los permisos de quien pide: nadie ve en un bloque lo que no vería en su pantalla.
- Abrir un informe guardado, repetir un bloque o cambiar el periodo no gasta mensajes del asistente: se vuelve a
  ejecutar el programa guardado. Solo pedir un bloque o un cambio cuenta como un mensaje, uno por petición.

Quién la usa:

- El **propietario**, el **administrador** y el **responsable** piden bloques, guardan, renombran, duplican y eliminan
  informes, y abren los que hay.
- El **empleado** no ve Informes.

## Referencia adoptada

Es la respuesta del mercado a «pregúntale a tus datos»: Shopify Sidekick, Square AI, Toast IQ, Lightspeed AI, Stripe
Sigma y Power BI contestan a una pregunta en lenguaje llano con una frase, un gráfico y su tabla, ofrecen preguntas
sugeridas, entran desde los datos que se están viendo y dejan guardar y exportar. El trabajo en bloques que la IA
rellena con Python ejecutado aparte es el de las herramientas de datos (el análisis de datos de ChatGPT, Hex,
Deepnote): los gráficos comunes se pintan en la pantalla y los demás llegan como imagen. Los periodos («Hoy», «Este
mes», «El mes pasado»…) son los relativos de Shopify y Square: un informe de «Este mes» abierto el mes que viene
enseña el mes nuevo.

## Antes de empezar

- La app Informes tiene que estar encendida en **Apps**, y las de los datos que se quieren ver también: Ventas,
  Inventario (productos), Clientes, Facturación o Caja. Los datos de una app apagada no se ofrecen.
- Pedir un bloque usa el asistente del negocio: hace falta que el plan tenga mensajes disponibles. Lo demás no los
  gasta.

## Pantallas

Informes tiene dos pantallas: la página **Informes**, con los informes guardados, y el **cuaderno**, donde se piden y
se ven los bloques.

### Informes
Una tarjeta por informe guardado, con su título, un adelanto de su primer bloque, cuántos bloques tiene y cuándo se
calculó. «Nuevo informe» pregunta «¿Con qué datos?» (Ventas, Productos, Clientes, Facturas o Caja) y abre el cuaderno
con ellos. «Más acciones» (⋮) de cada tarjeta: «Renombrar», «Poner un bloque en Inicio», «Duplicar» y «Eliminar».

### Cuaderno
Arriba, el título del informe, «Guardar en Informes», «Exportar» y los datos que usa, con su periodo («Este mes»…). En
medio, los bloques, en orden. Abajo, la caja «Qué quieres ver» con «Pedir» y las preguntas sugeridas. Cada bloque
lleva su petición como título, la frase con la respuesta, sus cifras y su gráfico o su tabla, y sus botones: los tipos
de gráfico que admite («Gráfico de líneas», «Gráfico de barras», «Lista de barras»), «Ver la tabla de datos», «Ver el
código» y «Repetir el cálculo»; en «Más acciones» (⋮), «Pedir un cambio», «Duplicar», «Subir», «Bajar», «Exportar» y
«Eliminar». En el escritorio la conversación con el asistente queda a un lado; en la tableta y el teléfono solo se ven
los bloques.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | Una rueda mientras llegan los informes o el cuaderno. |
| Vacío | En Informes, «Todavía no hay informes» con «Nuevo informe»; en el cuaderno, «¿Qué quieres ver?» con las preguntas sugeridas. |
| Calculando | El bloque enseña sus pasos: «Leyendo ventas», «Escribiendo el cálculo», «Calculando» y, si hace falta, «Corrigiendo un error del cálculo». |
| Corregido solo | El bloque sale con su resultado y la nota «El primer cálculo dio un error y se corrigió solo». |
| Sin datos | «No hay ventas en ese periodo» (con el nombre de los datos que se pidieron). |
| Sin respuesta | «Eso no lo puedo sacar de los datos del negocio. Prueba con algo así:» y las preguntas sugeridas. |
| Demasiados datos | «Hay demasiados datos en las ventas para calcularlos de una vez: acorta el periodo o filtra más.» No se calcula nada sobre datos a medias. |
| Sin permiso de unos datos | «No puedes ver las ventas: pide ese permiso a quien lleva el negocio.» El resto del informe se calcula. |
| Error | «No se ha podido calcular» con «Reintentar». |
| Mensajes agotados | «Has usado los mensajes de este mes. Los informes guardados se siguen recalculando.» con «Ver planes». |
| App inactiva | «Esta app no está activa en este negocio». |
| Sin permiso | Informes no sale en el menú; si se llega por otra puerta, «No tienes permiso». |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| REPORTS-F01 | Pedir un bloque | parcial |
| REPORTS-F02 | Pedir un cambio en un bloque | parcial |
| REPORTS-F03 | Cambiar el tipo de gráfico | parcial |
| REPORTS-F04 | Ver la tabla de datos y el código | parcial |
| REPORTS-F05 | Repetir el cálculo de un bloque | parcial |
| REPORTS-F06 | Duplicar un bloque | parcial |
| REPORTS-F07 | Mover un bloque | parcial |
| REPORTS-F08 | Eliminar un bloque | parcial |
| REPORTS-F09 | Guardar el informe | parcial |
| REPORTS-F10 | Abrir un informe guardado, recalculado | parcial |
| REPORTS-F11 | Cambiar el periodo del informe | parcial |
| REPORTS-F12 | Renombrar un informe | parcial |
| REPORTS-F13 | Duplicar un informe | parcial |
| REPORTS-F14 | Eliminar un informe | parcial |
| REPORTS-F15 | Exportar el informe, una tabla o un gráfico | no hecho |
| REPORTS-F16 | Analizar una lista | parcial |
| REPORTS-F17 | Poner un bloque en Inicio | no hecho |

### REPORTS-F01 Pedir un bloque
Estado: parcial — el cálculo, el bloque guardado, el error que vuelve al asistente y los topes están hechos; falta la
pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En el cuaderno, escribe lo que quieres ver en «Qué quieres ver» y pulsa «Pedir», o toca una pregunta sugerida.
2. Sale un bloque nuevo al final con sus pasos: «Leyendo ventas», «Escribiendo el cálculo», «Calculando».
3. El asistente elige los datos que hacen falta y escribe el cálculo; el Hub lee esos datos con tus permisos y los
   pasa al entorno aislado, que ejecuta el cálculo.
4. El bloque enseña la frase con la respuesta, sus cifras y su gráfico o su tabla. Si el primer cálculo falla, el
   asistente lo corrige una vez por su cuenta y el bloque lo dice: «El primer cálculo dio un error y se corrigió solo».
Entra: la petición y los datos del negocio que pide, leídos con las consultas de cada app (ventas, productos, clientes,
facturas o caja), filtrados por el periodo del informe.
Sale: el bloque guardado en el cuaderno, con la petición, el cálculo, los datos que usa y su resultado; Informes avisa
(`reports.block.calculated`). Cuenta un mensaje del asistente.
Si falla: sin datos en el periodo, «No hay ventas en ese periodo», sin calcular nada; una petición que los datos del
negocio no contestan («¿qué tiempo hará el sábado?»), «Eso no lo puedo sacar de los datos del negocio» con las
preguntas sugeridas; más de 50.000 filas o más de 5 MB en unos datos (o más de 6 MB en total), «Hay demasiados datos en
las ventas para calcularlos de una vez: acorta el periodo o filtra más»; unos datos que no puedes ver, «No puedes ver
las ventas: pide ese permiso a quien lleva el negocio»; la app de esos datos apagada, «Las ventas no están disponibles:
su app está apagada»; un cálculo de más de 30 segundos o que sigue fallando tras la corrección, o el entorno aislado sin
responder, «No se ha podido calcular» con «Reintentar»; sin mensajes en el plan, «Has usado los mensajes de este mes»
con «Ver planes».
Implicados: BASE-F93, BASE-F104

### REPORTS-F02 Pedir un cambio en un bloque
Estado: parcial — el servidor está hecho; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En «Más acciones» (⋮) del bloque, pulsa «Pedir un cambio»: salen cambios sugeridos («De menor a mayor», «Solo los
   5 primeros») y una caja «Qué cambio quieres».
2. Toca un cambio o escríbelo y pulsa «Aplicar el cambio».
3. El asistente reescribe el cálculo de ese bloque y el bloque se vuelve a calcular en su sitio, con la petición
   cambiada como título.
Entra: el bloque con su petición, su cálculo y sus datos.
Sale: el mismo bloque con el cálculo nuevo y su resultado (`reports.block.calculated`). Cuenta un mensaje.
Si falla: un cambio que no se puede aplicar deja el bloque como estaba y lo dice: «No he podido aplicar ese cambio.
Prueba con una de las sugerencias»; los demás fallos, como en REPORTS-F01.
Implicados: BASE-F93

### REPORTS-F03 Cambiar el tipo de gráfico
Estado: parcial — se guarda el tipo elegido; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En un bloque con gráfico, toca otro tipo de los que admite: «Gráfico de líneas», «Gráfico de barras» o «Lista de
   barras».
2. El gráfico cambia en el acto, con las mismas cifras: no se vuelve a calcular ni gasta mensajes.
Entra: el resultado del bloque.
Sale: el tipo elegido, guardado con el bloque, para la próxima vez que se abra (`reports.block.updated`).
Si falla: si el bloque ya no existe, «Este bloque ya no existe».
Implicados: ninguno

### REPORTS-F04 Ver la tabla de datos y el código
Estado: parcial — el bloque guarda sus cifras y su código; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Pulsa «Ver la tabla de datos»: debajo del gráfico sale la tabla con sus cifras, que se puede exportar a CSV.
2. Pulsa «Ver el código»: sale el Python del bloque, de solo lectura, con «Copiar el código».
3. Pulsa otra vez cualquiera de los dos para cerrarlo.
Entra: el bloque guardado.
Sale: nada cambia.
Si falla: un bloque sin calcular todavía no enseña tabla.
Implicados: ninguno

### REPORTS-F05 Repetir el cálculo de un bloque
Estado: parcial — el recálculo está hecho; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Pulsa «Repetir el cálculo» en el bloque (o «Reintentar» en un bloque que falló).
2. El bloque enseña «Calculando» y sale con los datos de este momento.
Entra: el cálculo guardado del bloque y los datos de ahora, leídos con tus permisos.
Sale: el resultado nuevo (`reports.block.calculated`). No llama al asistente ni gasta mensajes.
Si falla: como en REPORTS-F01, salvo que no hay corrección: un cálculo que falla se queda con «No se ha podido
calcular» y «Reintentar».
Implicados: ninguno

### REPORTS-F06 Duplicar un bloque
Estado: parcial — el servidor está hecho; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En «Más acciones» (⋮) del bloque, pulsa «Duplicar».
2. La copia sale justo debajo, con la misma petición, el mismo cálculo y el mismo resultado.
Entra: el bloque.
Sale: el bloque nuevo (`reports.block.created`), listo para pedirle un cambio sin tocar el original.
Si falla: si el bloque ya no existe, «Este bloque ya no existe».
Implicados: ninguno

### REPORTS-F07 Mover un bloque
Estado: parcial — el servidor está hecho; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En «Más acciones» (⋮) del bloque, pulsa «Subir» o «Bajar».
2. El bloque cambia de sitio con el de al lado; el primero no sube y el último no baja.
Entra: el orden de los bloques.
Sale: el orden nuevo (`reports.block.updated`).
Si falla: si el bloque ya no existe, «Este bloque ya no existe».
Implicados: ninguno

### REPORTS-F08 Eliminar un bloque
Estado: parcial — el servidor está hecho; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En «Más acciones» (⋮) del bloque, pulsa «Eliminar».
2. El bloque desaparece y los de debajo suben.
Entra: el bloque.
Sale: el bloque borrado (`reports.block.deleted`).
Si falla: si ya no existe, «Este bloque ya no existe».
Implicados: ninguno

### REPORTS-F09 Guardar el informe
Estado: parcial — el servidor está hecho; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Escribe el título del informe arriba del cuaderno.
2. Pulsa «Guardar en Informes»: el icono se rellena y el informe sale en la página Informes.
Entra: el cuaderno con sus bloques.
Sale: el informe guardado con su título (`reports.report.updated`), que ven todas las personas que pueden ver
Informes. Un cuaderno sin guardar es solo de quien lo abrió y se descarta al empezar otro.
Si falla: un título vacío o de más de 120 caracteres sale junto al título y no se guarda nada.
Implicados: ninguno

### REPORTS-F10 Abrir un informe guardado, recalculado
Estado: parcial — el recálculo y el último resultado de cada persona están hechos; falta la pantalla
Actor: propietario, administrador, responsable
Pantalla: Informes, Cuaderno
Pasos:
1. En Informes, toca la tarjeta del informe.
2. El cuaderno se abre con sus bloques y cada uno se vuelve a calcular con los datos de este momento y del periodo
   del informe.
Entra: los bloques guardados con su cálculo, y los datos leídos con los permisos de quien abre.
Sale: los resultados nuevos (`reports.block.calculated`). No llama al asistente ni gasta mensajes. Cada persona ve el
último resultado que calculó ella, nunca el de otra, que pudo ver datos que ella no ve.
Si falla: un bloque con datos que quien abre no puede ver dice «No puedes ver las ventas» y los demás se calculan; los
demás fallos, como en REPORTS-F05.
Implicados: ninguno

### REPORTS-F11 Cambiar el periodo del informe
Estado: parcial — el periodo y el recálculo están hechos; falta la pantalla del cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Toca el periodo, arriba del cuaderno, y elige otro: «Hoy», «Ayer», «Últimos 7 días», «Últimos 30 días», «Esta
   semana», «La semana pasada», «Este mes», «El mes pasado», «Este año», «El año pasado», «Personalizado» (desde y
   hasta) o «Todo».
2. Todos los bloques se vuelven a calcular con ese periodo.
Entra: el periodo nuevo; los días se cuentan con el reloj del negocio y la semana empieza el lunes.
Sale: el periodo guardado con el informe (`reports.report.updated`) y los resultados nuevos. No gasta mensajes. Los
datos sin fecha (productos, clientes) no cambian con el periodo.
Si falla: un «Personalizado» con el «Hasta» antes del «Desde» sale junto a las fechas y no cambia nada.
Implicados: ninguno

### REPORTS-F12 Renombrar un informe
Estado: parcial — el servidor está hecho; falta la página Informes
Actor: propietario, administrador, responsable
Pantalla: Informes
Pasos:
1. En «Más acciones» (⋮) de la tarjeta, pulsa «Renombrar».
2. Escribe el título nuevo y confirma.
Entra: el informe.
Sale: el título nuevo (`reports.report.updated`).
Si falla: un título vacío o de más de 120 caracteres sale junto al campo y no se cambia nada.
Implicados: ninguno

### REPORTS-F13 Duplicar un informe
Estado: parcial — el servidor está hecho; falta la página Informes
Actor: propietario, administrador, responsable
Pantalla: Informes
Pasos:
1. En «Más acciones» (⋮) de la tarjeta, pulsa «Duplicar».
2. Sale una tarjeta nueva con el título seguido de «(copia)» y los mismos bloques.
Entra: el informe y sus bloques.
Sale: el informe nuevo, ya guardado (`reports.report.created`).
Si falla: si el informe ya no existe, «Este informe ya no existe».
Implicados: ninguno

### REPORTS-F14 Eliminar un informe
Estado: parcial — el servidor está hecho; falta la página Informes
Actor: propietario, administrador, responsable
Pantalla: Informes
Pasos:
1. En «Más acciones» (⋮) de la tarjeta, pulsa «Eliminar».
2. Confirma en «¿Eliminar este informe y sus bloques?». La tarjeta desaparece.
Entra: el informe.
Sale: el informe y sus bloques, borrados (`reports.report.deleted`). No se puede deshacer.
Si falla: si ya no existe, «Este informe ya no existe».
Implicados: ninguno

### REPORTS-F15 Exportar el informe, una tabla o un gráfico
Estado: no hecho
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En «Exportar», arriba del cuaderno, elige «Informe en PDF», «Informe en Excel» o «Cuaderno de Jupyter (.ipynb)».
2. En un bloque, «Exportar la tabla a CSV» o «Exportar» del menú saca su tabla en CSV o su gráfico como imagen.
3. El fichero se descarga en el dispositivo.
Entra: los bloques con su último resultado.
Sale: el fichero. No gasta mensajes.
Si falla: un bloque sin calcular no se exporta hasta que se calcula.
Implicados: BASE-F112

### REPORTS-F16 Analizar una lista
Estado: parcial — un informe nuevo ya admite los datos y los filtros de una lista; faltan el botón «Analizar» y el
cuaderno
Actor: propietario, administrador, responsable
Pantalla: Cuaderno (se entra desde las listas de Ventas, Productos, Clientes, Facturas y Caja)
Pasos:
1. En la lista, con los filtros que quieras, pulsa el botón «Analizar», junto a «Exportar».
2. Se abre un cuaderno nuevo con esa lista y sus filtros como datos, listo para pedir el primer bloque.
Entra: la lista y sus filtros.
Sale: el cuaderno nuevo, sin guardar (`reports.report.created`).
Si falla: sin el permiso de pedir bloques, el botón no sale.
Implicados: ninguno

### REPORTS-F17 Poner un bloque en Inicio
Estado: no hecho
Actor: propietario, administrador, responsable
Pantalla: Informes
Pasos:
1. En «Más acciones» (⋮) de la tarjeta, pulsa «Poner un bloque en Inicio» y elige el bloque.
2. El bloque sale en Inicio como panel y se recalcula como en el cuaderno.
Entra: el bloque.
Sale: el panel en Inicio de quien lo puso.
Si falla: si el bloque se elimina, el panel desaparece.
Implicados: ninguno

## Servicios: lo que entra y lo que sale

Las pantallas, el asistente y la API usan las mismas operaciones, con las mismas reglas y los mismos permisos. Al
asistente de siempre se le puede preguntar qué informes hay guardados («¿qué informes tengo guardados?»); los bloques
se piden en el cuaderno, y los informes se renombran, duplican y eliminan desde su tarjeta.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los informes guardados, con su título, cuántos bloques tienen y cuándo se calcularon; búsqueda por el título y páginas (hasta 100 por página); se sigue en vivo | ver | F09, F10, F12–F14 | `reports.report.list` |
| Un informe con sus bloques; cada bloque, con el último resultado que calculó quien pregunta | ver | F01–F11 | `reports.report.detail` |
| Los datos que puede usar quien pregunta, con sus columnas | ver | F01, F16 | `reports.source.list` |
| Las herramientas que el cuaderno ofrece al asistente | gestionar | F01, F02 | `reports.tool.list` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Abre un cuaderno nuevo, sin guardar, con sus datos y su periodo | gestionar | F01, F16 | `reports.report.create` |
| Guarda el cuaderno con su título | gestionar | F09 | `reports.report.save` |
| Cambia el título | gestionar | F12 | `reports.report.rename` |
| Cambia el periodo | gestionar | F11 | `reports.report.set_period` |
| Duplica un informe con sus bloques | gestionar | F13 | `reports.report.duplicate` |
| Elimina un informe con sus bloques | gestionar | F14 | `reports.report.delete` |
| Calcula un bloque nuevo o cambiado con el cálculo que escribe el asistente | gestionar | F01, F02 | `reports.block.run` |
| Vuelve a calcular un bloque con su cálculo guardado | ver | F05, F10, F11 | `reports.block.recalculate` |
| Guarda el tipo de gráfico elegido | gestionar | F03 | `reports.block.set_chart` |
| Duplica un bloque justo debajo | gestionar | F06 | `reports.block.duplicate` |
| Mueve un bloque | gestionar | F07 | `reports.block.move` |
| Elimina un bloque | gestionar | F08 | `reports.block.delete` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Informe nuevo | Abrir un cuaderno o duplicar un informe | Cuál (`id`) | `reports.report.created` |
| Informe cambiado | Guardar, renombrar o cambiar el periodo | Cuál (`id`) | `reports.report.updated` |
| Informe eliminado | Eliminar | Cuál (`id`) | `reports.report.deleted` |
| Bloque calculado | Pedir, cambiar, repetir o recalcular un bloque | El bloque (`id`) y su informe (`report_id`) | `reports.block.calculated` |
| Bloque nuevo | Duplicar un bloque | El bloque (`id`) y su informe (`report_id`) | `reports.block.created` |
| Bloque cambiado | Mover o cambiar su tipo de gráfico | El bloque (`id`) y su informe (`report_id`) | `reports.block.updated` |
| Bloque eliminado | Eliminar un bloque | El bloque (`id`) y su informe (`report_id`) | `reports.block.deleted` |

La lista de informes se refresca con todos ellos.

### A qué reacciona y lo que necesita de otras apps

Informes no reacciona a avisos de otras apps. Lee sus datos con las consultas de lista de cada una, por su nombre y con
los permisos de quien pide o recalcula; si la app está apagada, esos datos no se ofrecen.

| Datos | App | Consulta |
|---|---|---|
| Ventas | Ventas | `sale.sale.list` |
| Productos | Inventario | `inventory.product.list` |
| Clientes | Clientes | `customer.customer.list` |
| Facturas | Facturación | `invoice.invoice.list` |
| Caja (las sesiones de caja) | Caja | `cash_register.session.list` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver y recalcular informes | sí | sí | sí | no | `reports.view` |
| Pedir bloques y gestionar informes | sí | sí | sí | no | `reports.manage` |

Además, cada bloque necesita el permiso de ver los datos que usa (por ejemplo, ver las ventas).

## Para quien lo mantiene

### Modelo

- `Report`: título, `saved_at` (vacío = cuaderno sin guardar, solo de quien lo abrió: `created_by`, un `HubUser`), sus
  datos de partida (`sources`, lo que trae «Analizar» o «¿Con qué datos?») y su periodo (`period`, y `period_from` y
  `period_to` para «Personalizado»; vacío = «Todo»). Al abrir un cuaderno nuevo se borran los que esa persona tenía
  sin guardar: nunca hay más de uno por persona.
- `Block`: su informe, su posición, la petición, el código, sus datos (`sources`: `[{key, params}]`), el tipo de
  gráfico elegido (`chart`) y el último resultado: `status` (`done`, `empty`, `failed`), `outputs`, `stdout`,
  `error_code`, `error_message`, `traceback`, `duration_ms`, `corrected`, `calculated_at` y `calculated_by`. El
  resultado solo se enseña a quien lo calculó (`reports.report.detail`): otra persona pudo ver columnas que esta no
  ve, así que lo recalcula con las suyas.

### El cálculo

- `reports.block.run` y `reports.block.recalculate` esperan a la red sin base de datos propia (`database=False`): leen
  lo que necesitan aparte (`base.outbound.apart`), invocan la función aislada sin ninguna transacción abierta y
  guardan el resultado aparte con `reports.block.record` (interna, sin ruta). Así ningún cálculo retiene el hueco del
  negocio mientras espera.
- Los datos (`apps/reports/sources.py`): cada fuente es la consulta de lista de su app, llamada por su nombre con el
  contexto de quien pide, de 100 en 100 y en orden de creación, hasta el conjunto filtrado entero; el primer `total`
  por encima de 50.000 filas (`MAX_ROWS`) para sin leer más. Las columnas que esa persona no ve no salen
  (`base.exports.visible_columns`); los importes van en unidades de su moneda (no en céntimos) y las fechas y horas en
  el reloj del negocio, sin desfase (con desfases de verano e invierno mezclados, pandas deja la columna como texto y
  el bloque no agrupa por día ni por hora). Más de 5 MB por fuente (`MAX_SOURCE_BYTES`) o de 6 MB en la llamada
  (`MAX_PAYLOAD_BYTES`) da `source_too_large` sin calcular. Hasta 4 fuentes por bloque. El periodo del informe pisa los
  filtros de fecha de cada fuente que tiene (`date_filters`).
- La función (`apps/reports/runner.py`): `lambda.invoke` síncrono de `boto3` con `TenantId` = el id del negocio, a la
  función de `REPORTS_RUNNER_FUNCTION` (vacía: no hay función y el bloque queda en `runner_unavailable`), con los
  reintentos estándar de botocore para lo pasajero (una función que despierta tras mucho tiempo sin uso). No hay modo de
  cálculo dentro del Hub ni `exec` en ningún sitio. Contrato del evento: `{code, sources: {<fuente>: {format: "csv",
  content}}, params, timeout_seconds: 30}`; de la respuesta, `ok`, `outputs`, `stdout`, `duration_ms` y `error`
  (`code_error`, `timeout`, `output_too_large`, `bad_request`). Las salidas: `text`, `figure`, `table`, `chart` (`line`,
  `bar`, `list`), `image` y `file`.
- Los códigos de error de un bloque: los de la función y `source_forbidden`, `source_unavailable`, `source_too_large`
  y `runner_unavailable`. Unos datos vacíos en todas las fuentes dejan el bloque `empty` sin llamar a la función.
- `corrected`: un `run` que acierta sobre un bloque cuyo último cálculo falló con la misma petición. Recalcular lo
  apaga.

### El asistente

- Pedir un bloque es un turno normal del asistente (`base.assistant.turn`) en el que el cuaderno ofrece sus
  herramientas de página (`page_tools`): `reports.tool.list` las da, `run_block` (la descripción explica `data`,
  `params` y `show.*`, y los parámetros dicen las columnas y los filtros de cada fuente) y `cannot_answer`. La pantalla
  hace cada llamada de `run_block` con `reports.block.run` y le pasa al modelo lo que esta devuelve en `told`: el
  resultado resumido o el error con su traza, para que corrija dentro del mismo turno. Así ni la escritura pide tarjeta
  ni el turno retiene el negocio mientras se calcula.
- En el catálogo del asistente de siempre solo está `reports.report.list`, con sus `asks` (Informes está en
  `LIVE_ASSISTANT_ASKS_REQUIRED`). Lo demás lo llaman el cuaderno y la página Informes: dice «Not an assistant tool»
  con `risk: high`, así que no es herramienta ni lo ofrece Automatizaciones (que ofrece todo lo que no pide una persona
  delante; `reports.block.record` guarda resultados y nunca debe correrlo una automatización). Renombrar,
  duplicar y eliminar no son herramientas: cuatro herramientas con «report» en el nombre sacaban de las diez primeras
  las de otras apps que también lo llevan (el informe de una importación, el de comisiones o el de propinas), y desde
  la tarjeta del informe ya se hacen.
- Errores: 404 `not_found` («Este informe ya no existe», «Este bloque ya no existe», también para el cuaderno sin
  guardar de otra persona); 422 `invalid_payload` por campo (`title`, `period_to` con `invalid_period`, y
  `sources.<n>.params.<filtro>` con `invalid_filter` para un filtro que su lista no tiene, la paginación o el orden, o
  con el error de la propia lista); 403 `permission_denied`; 401 `unauthorized`; 404 `app_inactive`. Lo que falla al
  calcular no es un error de la operación: queda en el bloque con su código.

### Lo que queda fuera

- Las pantallas (la página Informes y el cuaderno), sus rutas y su menú: hasta que lleguen, la app no está en la
  tienda (`listed = False`) ni tiene `navigation`.
- «Analizar» en las listas (una pieza de `base`, hermana de `ExportButton`), exportar (PDF con WeasyPrint, Excel con
  XlsxWriter, CSV, imagen y `.ipynb`) y el panel de Inicio.
- Los informes programados y su envío por correo.

## Lo que NO hace, a propósito

- No ejecuta el código de un bloque en el Hub: si la función no está, el bloque falla con «Reintentar».
- No calcula sobre datos a medias: con demasiados datos lo dice y no calcula.
- No enseña a una persona el resultado que calculó otra.
