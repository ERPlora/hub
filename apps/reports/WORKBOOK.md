# Workbook — Informes (app)
Prefijo: REPORTS
Alcance MVP: restaurante y peluquería (no viene en ninguna plantilla: la enciende desde la tienda quien quiere sacar
gráficos de sus datos)
Estado de la app: no hecha — descrita entera; se construye por pasos y todavía no se puede encender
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

- **Las cifras no las inventa nadie.** El asistente no calcula: escribe el cálculo y lo ejecuta un entorno aislado con
  los datos del negocio. Todo número que ves sale de ese cálculo, también los de la frase.
- **Cada petición gasta un mensaje** del asistente de tu plan, también si el cálculo falla la primera vez y se corrige
  solo. Abrir un informe, recalcularlo, cambiar el gráfico, ver los datos y exportar no gastan ninguno.
- **Cada uno ve lo suyo.** Los datos se leen con los permisos de quien pide o abre el informe: un informe guardado por
  el dueño, abierto por un responsable que no ve los totales del negocio, no le enseña esos totales.
- **Nada se guarda de las cifras.** Un informe guarda lo que se pidió y cómo se calcula; las cifras se calculan al
  abrirlo, al exportarlo y en su panel de Inicio.
- **Los gráficos de líneas, de barras y las listas con barras** los pinta la app y dicen el valor al pasar el dedo o el
  ratón. Cualquier otro gráfico (una tarta, una dispersión) llega como imagen.
- **Desde una lista**: en Ventas, Productos, Clientes, Facturas y Caja, **Analizar** abre un informe nuevo con esa lista
  y sus filtros ya puestos.
- **Se exporta**: el informe a PDF y a Excel, cada tabla a CSV, cada gráfico como imagen y el cuaderno entero para
  Jupyter.
- **Un bloque puede ir a Inicio** como un panel más.

### Quién la usa y qué hace cada uno

- El **propietario**, el **administrador** y el **responsable** piden bloques, guardan informes, los abren, los exportan
  y ponen bloques en Inicio, cada uno con los datos que su rol ve.
- El **empleado** no ve Informes; el propietario se lo puede dar en su rol.
- El **asistente** (por voz o por texto, con la sesión de quien habla) dice qué informes hay y los abre, renombra,
  duplica o elimina: «¿qué informes tengo?», «abre el de ventas por horas». Los gráficos se piden dentro del cuaderno.

## Referencia adoptada

**Square AI, Toast IQ y Shopify Sidekick** contestan en lenguaje llano sobre los datos del negocio, con frase, cifras y
gráfico, y con los permisos de quien pregunta (Toast IQ pide el permiso de informes de ventas; Square AI, ser
propietario o administrador). **Shopify** guarda la pregunta como exploración propia y la vuelve a calcular al abrirla,
como **Stripe Sigma**, que guarda la consulta con su gráfico de líneas o barras. **Square AI y Power BI** fijan un
gráfico en el panel de inicio. **El análisis de datos de ChatGPT** ejecuta Python en un entorno aislado, pinta
interactivos los gráficos de barras y líneas y el resto como imagen. Tabla y enlaces en «Decisiones de mercado».

## Antes de empezar

1. Enciende **Informes** desde la tienda. Usa el asistente: hace falta un plan que lo incluya, y cada petición gasta un
   mensaje de los del mes.
2. Ten datos: ventas cobradas, productos, clientes, facturas o turnos de caja. Informes lee las listas de las apps que
   tienes encendidas.

## Pantallas

El menú **Informes** tiene una pantalla con los informes guardados; cada informe se abre en su cuaderno.

### Informes
Aquí están los informes guardados del negocio, como tarjetas. Desde aquí empiezas uno nuevo o abres uno guardado.

#### Detalle
Menú **Informes**. Cada tarjeta dice el nombre del informe, cuántos bloques tiene y quién lo guardó por última vez y
cuándo (la hora si fue hoy, «Ayer», o la fecha, en el reloj del negocio), de la más reciente a la más antigua. Buscador
«Buscar informe…» por nombre. Al tocar una tarjeta se abre su cuaderno. En cada tarjeta, el «⋮» con **Renombrar**,
**Duplicar** y **Eliminar**. **Nuevo informe** es el botón con el «+».

### Cuaderno
Aquí pides lo que quieres ver y lo vas dejando en bloques, uno debajo de otro. Arriba, el nombre del informe; abajo, la
caja para pedir.

#### Detalle
Se abre con **Nuevo informe**, con **Analizar** desde una lista o al abrir un informe guardado. Arriba, el nombre del
informe («Informe sin nombre» hasta guardarlo) y, si vino de una lista, los datos con los que empieza («Ventas · Este
mes · Tarjeta»). En la barra: **Guardar**; **Recalcular** (el icono de las flechas en círculo), que calcula de nuevo
todos los bloques; y **Exportar** (el icono de descarga), con **PDF**, **Excel** y **Jupyter**.

Al pie, la caja «¿Qué quieres ver?», con el micrófono para pedirlo por voz. Con el cuaderno vacío, encima salen las
preguntas sugeridas de los datos que puedes ver; al tocar una, se pide.

Cada **bloque** lleva lo que se pidió (en pequeño), la frase, sus cifras en una fila de tarjetas de cifra y su gráfico,
su tabla o su imagen. Con un gráfico, el selector **Líneas**, **Barras**, **Lista** o **Tabla** cambia cómo se ve (solo
los que admiten sus datos). Bajo el bloque, **Pedir un cambio** (el icono del lápiz) abre la caja para cambiar ese
bloque. En su «⋮»: **Ver los datos**, **Repetir el cálculo**, **Duplicar**, **Subir**, **Bajar**, **Descargar CSV**,
**Descargar imagen**, **Poner en Inicio** (o **Quitar de Inicio**) y **Eliminar**.

#### El bloque como panel de Inicio
Un bloque puesto en Inicio es un panel más del tablero: su primera cifra, su gráfico o su lista con barras, con el
nombre del informe por título. Se calcula al abrir Inicio, con los permisos de quien mira, y al tocarlo abre el informe.

## Estados de cada pantalla

| Pantalla | Cargando | Vacío | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Informes | las tarjetas en carga | «Todavía no hay informes», con **Nuevo informe**; con búsqueda, «Sin resultados» | «No se han podido cargar los informes.» con **Reintentar** | «No tienes permiso» / «Esta app no está activa en este negocio» en lugar de las tarjetas |
| Cuaderno | al abrir un informe, cada bloque con «Calculando…»; al pedir, el bloque nuevo con sus pasos («Leyendo las ventas…», «Calculando…» y, si el primer intento falla, «Corrigiendo el cálculo…»); mientras guarda, **Guardar** espera | las preguntas sugeridas sobre la caja | el de cada bloque, en el bloque (ver abajo); el de guardar o exportar, en un aviso efímero con su motivo | igual que Informes |
| Bloque | «Calculando…» con sus pasos | «No hay datos en este periodo.», con lo que se pidió | «No se ha podido calcular este bloque.» con **Reintentar**; «El cálculo ha tardado demasiado.» y «Hay demasiados datos: acota el periodo o filtra.» con **Pedir un cambio**; «Ahora no se puede calcular.» con **Reintentar** si el entorno de cálculo no responde | «Este bloque usa datos que no puedes ver.» o «Este bloque usa una app que no está encendida.», sin cifras |
| Panel de Inicio | el de cualquier panel | «Sin datos» | «No se pudo cargar» con **Reintentar** | no sale |

Además, en el cuaderno: si se corrigió solo un error del cálculo, el bloque lo dice debajo («Se corrigió un error del
cálculo»); si lo pedido no se puede contestar con los datos del negocio, el asistente lo dice y ofrece las preguntas
sugeridas, sin bloque; con los mensajes del mes gastados, «Has usado los mensajes del asistente de tu plan este mes.» con
**Ver planes**, y lo que ya hay se sigue viendo, recalculando y exportando.

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| REPORTS-F01 | Calcular un bloque en el entorno aislado | no hecho | todas |
| REPORTS-F02 | Pedir un bloque en el cuaderno | no hecho | todas |
| REPORTS-F03 | Pedir un cambio sobre un bloque | no hecho | todas |
| REPORTS-F04 | Cambiar el tipo de gráfico y ver los datos | no hecho | todas |
| REPORTS-F05 | Repetir, duplicar, mover y eliminar un bloque | no hecho | todas |
| REPORTS-F06 | Guardar el cuaderno como informe | no hecho | todas |
| REPORTS-F07 | Ver, renombrar, duplicar y eliminar los informes | no hecho | todas |
| REPORTS-F08 | Abrir un informe guardado, calculado con los datos de ahora | no hecho | todas |
| REPORTS-F09 | Analizar una lista en un informe nuevo | no hecho | todas |
| REPORTS-F10 | Exportar el informe a PDF y a Excel | no hecho | todas |
| REPORTS-F11 | Descargar la tabla de un bloque en CSV y su gráfico como imagen | no hecho | todas |
| REPORTS-F12 | Descargar el cuaderno para Jupyter | no hecho | todas |
| REPORTS-F13 | Poner un bloque en Inicio como panel | no hecho | todas |

### REPORTS-F01 Calcular un bloque en el entorno aislado
Estado: no hecho — el cliente del Hub está; faltan el entorno aislado en AWS y su prueba de aislamiento en `pre`
Vertical: todas
Actor: sistema
Pantalla: ninguna (lo usan el cuaderno, los informes guardados, las exportaciones y los paneles de Inicio)
Pasos:
1. El Hub lee cada fuente del bloque con la consulta de lista de su app, con los permisos de quien pide o abre, hasta
   100.000 filas o 20 MB por fuente, y la prepara como un fichero.
2. Abre una sesión nueva del entorno aislado, solo para ese cálculo, le pasa los ficheros, la fecha de hoy y la zona
   horaria del negocio, y ejecuta el código del bloque durante un minuto como mucho.
3. Recoge las piezas del resultado (la frase, las cifras, la tabla, el gráfico de líneas, de barras o la lista con
   barras, la imagen o el fichero) y cierra la sesión, haya salido bien o mal.
Entra: el código del bloque, sus fuentes con sus filtros y la persona que pide o abre, con sus permisos.
Sale: las piezas del resultado, o el error del código con su traza. No se guarda nada: ni las cifras ni los ficheros.
Si falla: un código que falla devuelve su error (al asistente en REPORTS-F02 y REPORTS-F03, al bloque en lo demás); pasado
el minuto, «El cálculo ha tardado demasiado.»; una fuente por encima del tope, «Hay demasiados datos: acota el periodo o
filtra.»; con el entorno caído o sin configurar, «Ahora no se puede calcular.» con **Reintentar**. Una fuente que la
persona no puede leer, o de una app apagada, no se lee: el bloque dice cuál. El entorno no tiene salida a ninguna red
ni credenciales, y una sesión nunca se usa para otro cálculo, ni del mismo negocio.
Implicados: REPORTS-F02, REPORTS-F03, REPORTS-F05, REPORTS-F08, REPORTS-F10, REPORTS-F12, REPORTS-F13

### REPORTS-F02 Pedir un bloque en el cuaderno
Estado: no hecho — faltan el cuaderno y su herramienta del asistente
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Abre **Informes** y pulsa **Nuevo informe** (el «+»). Sale el cuaderno vacío con las preguntas sugeridas de los
   datos que puede ver: «¿Cuánto vendí este mes?», «¿Qué productos se venden más y cuáles menos?», «¿A qué horas vendo
   más?».
2. Escribe en «¿Qué quieres ver?» lo que quiere, con sus palabras o por voz, o toca una sugerida.
3. Aparece el bloque nuevo con sus pasos: qué datos lee, el cálculo y, si el primer intento falla, «Corrigiendo el
   cálculo…».
4. El bloque queda con la frase, sus cifras y un gráfico o una tabla, o una imagen si el gráfico no es de líneas, de
   barras ni una lista con barras. Al pasar el dedo o el ratón por el gráfico sale el valor de ese punto.
5. Si el cálculo se corrigió solo, el bloque lo dice debajo: «Se corrigió un error del cálculo».
6. Pide lo siguiente: cada petición añade un bloque debajo.
Entra: lo que pide la persona y los datos que ella puede ver.
Sale: un bloque en el cuaderno, sin guardar hasta REPORTS-F06; un mensaje del asistente del mes por petición, también si
el cálculo se corrige.
Si falla: sin datos en el periodo, el bloque dice «No hay datos en este periodo.» y conserva lo pedido. Si lo pedido no
se puede contestar con los datos del negocio (el tiempo de mañana, los datos de otro negocio), el asistente lo dice y
ofrece las preguntas sugeridas, sin bloque. Si el cálculo sigue fallando después de corregirse, «No se ha podido calcular
este bloque.» con **Reintentar**, que es otra petición. Con los mensajes del mes gastados, «Has usado los mensajes del
asistente de tu plan este mes.» con **Ver planes**. Sin conexión o con el asistente caído, su aviso de siempre con
**Reintentar**.
Implicados: REPORTS-F01, REPORTS-F03, REPORTS-F06, BASE-F93, BASE-F104, BASE-F106

### REPORTS-F03 Pedir un cambio sobre un bloque
Estado: no hecho — faltan el cuaderno y su herramienta del asistente
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Bajo el bloque, pulsa **Pedir un cambio** (el icono del lápiz).
2. Escribe el cambio: «ordénalo de menor a mayor», «solo los pagos con tarjeta», «por semanas en vez de por días».
3. El bloque se calcula de nuevo en su sitio, con sus pasos, y queda cambiado.
Entra: el bloque, lo que se pide cambiar y los datos que la persona puede ver.
Sale: el bloque cambiado en su sitio, sin guardar hasta REPORTS-F06; un mensaje del asistente del mes.
Si falla: como REPORTS-F02. Si el cambio no se puede hacer, el bloque se queda como estaba y el asistente dice por qué.
Para conservar las dos versiones, se duplica el bloque antes (REPORTS-F05).
Implicados: REPORTS-F01, REPORTS-F02, REPORTS-F05

### REPORTS-F04 Cambiar el tipo de gráfico y ver los datos
Estado: no hecho — falta el cuaderno
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En un bloque con gráfico, elige **Líneas**, **Barras**, **Lista** o **Tabla**: el bloque se pinta así al momento.
2. **Ver los datos** (en su «⋮») abre la tabla con los valores que pinta el gráfico.
Entra: el bloque ya calculado.
Sale: el tipo elegido, que se guarda con el informe. No llama al asistente, no gasta mensajes y no calcula otra vez.
Si falla: un bloque con imagen no cambia de tipo: se ve o se descarga. **Lista** solo sale con una serie de valores.
Implicados: REPORTS-F06, REPORTS-F11

### REPORTS-F05 Repetir, duplicar, mover y eliminar un bloque
Estado: no hecho — falta el cuaderno
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En el «⋮» del bloque, **Repetir el cálculo** lo calcula otra vez con los datos de ahora, sin el asistente.
2. **Duplicar** pone una copia justo debajo.
3. **Subir** y **Bajar** lo mueven un sitio.
4. **Eliminar** lo quita del cuaderno.
Entra: el bloque.
Sale: el cuaderno cambiado, sin guardar hasta REPORTS-F06. No gasta mensajes.
Si falla: repetir el cálculo falla como REPORTS-F01, en el bloque. Salir del cuaderno con cambios sin guardar pregunta si
se descartan.
Implicados: REPORTS-F01, REPORTS-F06

### REPORTS-F06 Guardar el cuaderno como informe
Estado: no hecho — faltan los informes guardados y su pantalla
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Pulsa **Guardar**. La primera vez pide el nombre y propone lo primero que se pidió.
2. El informe queda en **Informes**. Guardar otra vez un informe abierto guarda sus cambios.
Entra: el nombre y los bloques del cuaderno.
Sale: el informe con sus bloques: lo que se pidió en cada uno, su cálculo, sus fuentes con sus filtros y el tipo de
gráfico elegido, quién y cuándo; nunca sus cifras. Aviso `reports.report.created` o `reports.report.updated`.
Si falla: sin nombre no se guarda; «No se ha podido guardar el informe.» con su motivo, y el cuaderno sigue como estaba.
Implicados: REPORTS-F07, REPORTS-F08

### REPORTS-F07 Ver, renombrar, duplicar y eliminar los informes
Estado: no hecho — faltan los informes guardados y su pantalla
Vertical: todas
Actor: propietario, administrador, responsable; el asistente, con la sesión de quien habla
Pantalla: Informes
Pasos:
1. Abre **Informes**: las tarjetas de los informes guardados, la más reciente primero. Busca por nombre si hay muchos.
2. En el «⋮» de una tarjeta, **Renombrar** cambia el nombre.
3. **Duplicar** crea «Copia de …» con los mismos bloques.
4. **Eliminar** pide confirmación y lo borra; sus bloques salen de Inicio.
Entra: los informes del negocio.
Sale: el informe cambiado, copiado o borrado; avisos `reports.report.updated`, `reports.report.created` y
`reports.report.deleted`.
Si falla: «No se han podido cargar los informes.» con **Reintentar**; el de una acción, en un aviso efímero con su
motivo.
Implicados: REPORTS-F06, REPORTS-F08, REPORTS-F13

### REPORTS-F08 Abrir un informe guardado, calculado con los datos de ahora
Estado: no hecho — faltan los informes guardados y su pantalla
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Informes · Cuaderno
Pasos:
1. Toca la tarjeta del informe.
2. Cada bloque se calcula de nuevo con los datos de ese momento y los permisos de quien abre, cada uno con su
   «Calculando…»: un «este mes» es el mes de hoy.
3. **Recalcular** (en la barra) los calcula todos otra vez cuando quiera.
Entra: el informe guardado y los datos que la persona puede ver.
Sale: los bloques con las cifras de ahora. No llama al asistente ni gasta mensajes.
Si falla: cada bloque falla por su cuenta, como REPORTS-F01. Un bloque cuyos datos no puede ver quien abre dice «Este
bloque usa datos que no puedes ver.»; uno de una app apagada, «Este bloque usa una app que no está encendida.».
Implicados: REPORTS-F01, REPORTS-F06, REPORTS-F07

### REPORTS-F09 Analizar una lista en un informe nuevo
Estado: no hecho — faltan el botón en las cinco listas y el cuaderno con sus datos de partida
Vertical: todas
Actor: propietario, administrador, responsable, con permiso para ver esa lista
Pantalla: Ventas, Productos, Clientes, Facturas y Caja (su lista) · Cuaderno
Pasos:
1. En la lista, con los filtros que quiera puestos, pulsa **Analizar** (el icono del gráfico, junto a **Exportar** si la
   lista lo tiene).
2. Se abre un cuaderno nuevo con esa lista y sus filtros como datos de partida («Ventas · Este mes · Tarjeta») y las
   preguntas sugeridas para esos datos.
3. Pide lo que quiere ver, como en REPORTS-F02.
Entra: la lista y sus filtros.
Sale: el cuaderno nuevo, sin guardar. No gasta mensajes hasta que se pide algo.
Si falla: sin **Informes** encendida o sin permiso para pedir informes, el botón no sale.
Implicados: REPORTS-F02, SALE-F28, INVENTORY-F11, CUSTOMER-F02, INVOICE-F16, CASH_REGISTER-F11

### REPORTS-F10 Exportar el informe a PDF y a Excel
Estado: no hecho — faltan las exportaciones
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Pulsa **Exportar** (el icono de descarga) y elige **PDF** o **Excel**.
2. El informe se calcula con los datos de ahora y se descarga.
3. El PDF lleva el nombre del informe, cuándo se calculó y quién, y cada bloque con su frase, sus cifras, su gráfico y su
   tabla. El Excel lleva una hoja de resumen con las frases y las cifras, y una hoja por bloque con sus datos.
Entra: el informe y los datos que la persona puede ver.
Sale: el fichero descargado. No gasta mensajes.
Si falla: «No se ha podido exportar el informe.» con **Reintentar**. Un bloque que no se puede calcular sale en el
fichero con su motivo, y el resto sale igual.
Implicados: REPORTS-F01, REPORTS-F11

### REPORTS-F11 Descargar la tabla de un bloque en CSV y su gráfico como imagen
Estado: no hecho — faltan las exportaciones
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. En el «⋮» del bloque, **Descargar CSV** baja la tabla de sus datos.
2. **Descargar imagen** baja su gráfico, o su imagen, como PNG, tal como se ve.
Entra: el bloque ya calculado.
Sale: el fichero descargado. No calcula otra vez ni gasta mensajes.
Si falla: un bloque sin calcular no ofrece descargas; si la descarga no se puede hacer, un aviso efímero lo dice.
Implicados: REPORTS-F04, REPORTS-F10

### REPORTS-F12 Descargar el cuaderno para Jupyter
Estado: no hecho — faltan las exportaciones
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno
Pasos:
1. Pulsa **Exportar** y elige **Jupyter**.
2. Se descarga un `.zip` con el cuaderno (`.ipynb`: cada bloque con lo que se pidió y su cálculo), los datos que lee,
   tal como los ve hoy esa persona, y la pequeña pieza que da forma a los resultados, para abrirlo en Jupyter.
Entra: el informe y los datos que la persona puede ver.
Sale: el fichero descargado. No gasta mensajes.
Si falla: «No se ha podido exportar el informe.» con **Reintentar**.
Implicados: REPORTS-F01, REPORTS-F10

### REPORTS-F13 Poner un bloque en Inicio como panel
Estado: no hecho — falta el panel de Inicio de un bloque
Vertical: todas
Actor: propietario, administrador, responsable
Pantalla: Cuaderno · Inicio
Pasos:
1. En el «⋮» de un bloque de un informe guardado, pulsa **Poner en Inicio**. Solo lo ofrecen los bloques con una cifra,
   un gráfico o una lista con barras.
2. El bloque sale en el tablero de Inicio de este dispositivo como un panel más, y en «Personalizar panel» de los demás,
   entre los disponibles.
3. El panel se calcula al abrir Inicio, con los permisos de quien mira, y no cambia hasta volver a cargarlo. Al tocarlo
   se abre el informe.
4. **Quitar de Inicio**, en el mismo menú, lo quita de todos los tableros.
Entra: el bloque guardado y los datos de quien mira Inicio.
Sale: el bloque marcado para Inicio. No gasta mensajes.
Si falla: como cualquier panel de Inicio: «No se pudo cargar» con **Reintentar**. Quien no puede ver informes no ve el
panel; un bloque o un informe eliminado desaparece del tablero.
Implicados: REPORTS-F01, REPORTS-F07, BASE-F06, BASE-F07

## Servicios: lo que entra y lo que sale

Todo se puede pedir por la pantalla, la API y el asistente (por voz o por texto, con la sesión de quien habla), con las
mismas reglas y permisos, salvo pedir y calcular bloques, que se hace en el cuaderno: allí el asistente usa la herramienta
que el cuaderno le ofrece mientras está abierto.

### Lo que ofrece: consultas

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los informes guardados, el más reciente primero, con búsqueda por nombre, en páginas | ver los informes | F07 | `reports.report.list` |
| Un informe con sus bloques: lo pedido, el cálculo, sus fuentes, el tipo de gráfico y si está en Inicio; sin cifras | ver los informes | F08, F13 | `reports.report.get` |
| Los datos que la persona puede analizar: cada lista de las apps encendidas que puede leer, con sus columnas y sus filtros, y sus preguntas sugeridas | pedir informes | F02, F09 | `reports.source.list` |
| Calcula en el entorno aislado un cálculo nuevo o cambiado sobre sus fuentes y da sus piezas, o su error | pedir informes | F01, F02, F03 | `reports.block.run` |
| Calcula un bloque guardado con los permisos de quien pregunta | ver los informes | F01, F05, F08, F13 | `reports.block.recalculate` |
| El informe calculado en PDF, en Excel o para Jupyter | ver los informes | F10, F12 | `reports.report.export` |

### Lo que ofrece: acciones

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Guarda un informe nuevo con sus bloques | pedir informes | F06 | `reports.report.create` |
| Cambia un informe guardado: su nombre y sus bloques | pedir informes | F06, F07 | `reports.report.update` |
| Duplica un informe | pedir informes | F07 | `reports.report.duplicate` |
| Elimina un informe y sus paneles de Inicio | pedir informes | F07 | `reports.report.delete` |
| Pone un bloque en Inicio o lo quita | pedir informes | F13 | `reports.block.set_home` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `reports.report.created` | Se guarda un informe nuevo o una copia | El informe (`id`) y su nombre (`name`) |
| `reports.report.updated` | Se guarda un cambio de un informe, también ponerlo en Inicio o quitarlo | El informe (`id`) y su nombre (`name`) |
| `reports.report.deleted` | Se elimina un informe | El informe (`id`) y su nombre (`name`) |

### A qué reacciona

A nada: lee las listas de las otras apps cuando calcula.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver los informes, calcularlos, exportarlos y ver sus paneles en Inicio | sí | sí | sí | no | `reports.view_report` |
| Pedir informes: pedir y cambiar bloques, guardar, renombrar, duplicar y eliminar informes y ponerlos en Inicio | sí | sí | sí | no | `reports.change_report` |

Los datos de cada bloque se leen además con los permisos de quien pide o abre: los de cada lista y los de dato, como
«ver los totales del negocio» (BASE-F119).

## Para quien lo mantiene

### Modelo

- `Report` (en la BD de cada negocio): `name`, `sources` (los datos de partida que trajo **Analizar**: la operación de
  lista y sus filtros), quién lo creó y quién lo cambió por última vez, y cuándo.
- `Block`: el informe, `position`, `request` (lo que pidió la persona y sus cambios, en orden), `code` (el cálculo en
  Python), `sources` (cada una, `{operation, input}`: una consulta de lista y sus filtros), `view` (`line`, `bar`,
  `bar_list`, `table` o vacío, lo que dio el cálculo) y `on_home`, con quién y cuándo. Sin cifras ni resultados.
- Claves UUIDv7. Ninguna clave ajena a otra app: una fuente es el nombre de una operación.

### Reglas que no se rompen

- **El modelo no calcula ni escribe cifras.** Todo número sale del código ejecutado; también la frase del bloque, que
  escribe el propio código con sus valores, para que al calcular otra vez diga lo de ese momento.
- **El código del modelo nunca corre en el Hub.** Solo en Amazon Bedrock AgentCore Code Interpreter, un intérprete propio
  por entorno (prod y `pre`) en modo `VPC`, en una red propia sin ninguna ruta de salida y con un grupo de seguridad sin
  ninguna regla de salida, y sin rol de ejecución: sin red ni credenciales. El modo `SANDBOX` no vale, porque según AWS
  llega a S3. Tampoco resuelve nombres de fuera: un grupo de seguridad no filtra las consultas al servicio de nombres de
  la red, que es otro camino para sacar datos, así que la red del intérprete lo tiene apagado. El Hub lo encuentra por
  `REPORTS_CODE_INTERPRETER_ID`; sin ella no calcula nada, nunca con un intérprete por defecto. Una sesión nueva por
  cálculo, cerrada con `StopCodeInterpreterSession` también si falla, y que vive 120 segundos como mucho por si el cierre
  no llega. Ninguna llamada a AWS se repite sola: si el entorno no contesta, se reintenta a mano.
- **Ninguna transacción abierta mientras calcula.** El cálculo espera hasta un minuto a AWS y un negocio del plan Gratis
  tiene una sola transacción a la vez: el resto de su gente recibiría 503 `base.hub_busy` todo ese minuto. Por eso se
  pide desde una operación sin transacción propia (`database=False`), que lee antes sus fuentes con
  `base.outbound.apart`; dentro de una operación con transacción, el cliente se niega antes de abrir la sesión.
- **Los datos entran solo por las consultas de lista de las apps**, llamadas por su nombre con el contexto de quien pide
  o abre, como hace Automatizaciones: su permiso y sus datos ocultos según el rol se aplican solos. Sin `requires`: una
  fuente de una app apagada no se ofrece ni se lee. Las cinco listas de **Analizar** son las de Ventas, Productos,
  Clientes, Facturas y Caja; si una pregunta sugerida necesita una lista que su app aún no ofrece (las líneas de las
  ventas, para los productos más vendidos), esa lectura se añade en su app, con su permiso.
- **Nada del resultado se guarda.** Ni cifras, ni ficheros, ni imágenes: abrir, exportar y el panel de Inicio calculan
  otra vez. Así nada queda viejo y nadie ve lo que calculó otro con otros permisos.
- **La petición es un turno del asistente de la pestaña.** El cuaderno ofrece su herramienta de página mientras está
  abierto; la herramienta llama a `reports.block.run`, pinta el resultado entero en el bloque y devuelve al modelo la
  frase, las cifras y las primeras filas, dentro del tope de lo que oye de una herramienta, o el error con su traza para
  que lo corrija en el mismo turno, que no gasta otro mensaje. Calcular otra vez, cambiar el tipo, exportar y el panel de
  Inicio no llaman al modelo.
- **Hoy y la zona horaria del negocio** llegan al cálculo: «este mes» se mueve con el tiempo.
- **Topes**: un minuto por cálculo; 100.000 filas o 20 MB por fuente, comprobados antes de abrir la sesión; 20 MB de
  resultado; la tabla de un resultado enseña hasta 10.000 filas y dice que se recortó.
- **Piezas con tipo**: frase, cifra (`label`, `value`, `format`: importe, número o porcentaje), tabla, líneas, barras y
  lista con barras (las de `LineChart`, `BarChart` y `BarList` de `@erplora/ui`, y las cifras en `StatCard`), imagen PNG y
  fichero. Lo que no es una de ellas no se pinta. Los importes, en la moneda y el formato del negocio. El código las da
  con la pieza `report` (`sandbox/report.py`), que el Hub escribe junto a él en la sesión y que va también en el cuaderno
  para Jupyter: lee las filas de cada fuente, hoy y la zona horaria, y guarda cada pieza en JSON aunque se calcule con
  pandas o se dibuje con matplotlib. Un error del código, o unas piezas que no se pueden pintar, vuelven como su error,
  con su traza o diciendo qué pieza y por qué.
- **Sin dependencias nuevas en el Hub**: `boto3` ya está (el cliente `bedrock-agentcore`), el PDF con WeasyPrint y el
  Excel con xlsxwriter, como las facturas. Para el PDF, cada gráfico se dibuja como imagen con matplotlib dentro del
  entorno aislado; el CSV y la imagen de un bloque salen en el navegador de lo que ya está en pantalla.
- **El panel de Inicio es el de siempre**: un bloque en Inicio es un panel del tablero, pintado por la misma pieza que
  los paneles de las apps; el tablero de cada dispositivo sigue guardado en ese dispositivo.
- **Pruebas**: los tests del Hub usan un doble del cliente del entorno y ninguno sale a AWS; la prueba de aislamiento
  (`tests/test_isolation_pre.py`) corre a mano contra el intérprete de `pre` con sus credenciales y su id en
  `REPORTS_PRE_CODE_INTERPRETER_ID` (sin ella se salta, y así queda fuera de la CI): intenta salir a internet, llegar a
  S3 o a unas credenciales, resolver un nombre público y leer lo que dejó otro cálculo, y las cuatro cosas fallan.
- **Coste**: el entorno se paga por segundo de uso; sin cálculos no cuesta nada.

### Lo que queda fuera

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
| Amazon Bedrock AgentCore Code Interpreter | Sesiones aisladas por microVM, pandas y matplotlib instalados, modos de red `PUBLIC`, `SANDBOX` (llega a S3) y `VPC`, un minuto de cálculo cabe en sus 15 de petición, pago por segundo | https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/code-interpreter-resource-management.html · https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/bedrock-agentcore-limits.html · https://aws.amazon.com/bedrock/agentcore/pricing/ |

Gana preguntar en lenguaje llano y guardar la pregunta, no las cifras, para calcularla otra vez al abrirla (Shopify y
Stripe Sigma), con los permisos de quien pregunta (Toast IQ, Square AI) y fijar lo que interesa en el panel de inicio
(Square AI, Power BI). Calcular con Python en un entorno aislado es lo de ChatGPT; el entorno es el gestionado de AWS
porque el negocio ya tiene allí sus datos y no añade a nadie que los trate, y sirve igual con cualquier modelo del
asistente.

## Lo que NO hace, a propósito

- **No inventa cifras**: si el cálculo no sale, lo dice.
- **No guarda copias de los datos ni de los resultados.**
- **No deja que el cálculo vea internet, otro negocio u otro cálculo.**
- **No enseña a nadie datos que su rol no ve**, aunque el informe lo guardara otra persona.
- **No gasta mensajes al abrir, calcular otra vez, cambiar el gráfico ni exportar.**
