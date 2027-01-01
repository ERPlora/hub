# Workbook — Caja (app)
Prefijo: CASH_REGISTER
Alcance MVP: núcleo
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `cash_register`. Se escribe **antes** que el código: no
> se programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en
> verde (servidor y páginas).

## Para qué sirve y para quién

Caja lleva el efectivo del cajón por turnos. Abres el turno con el dinero que hay en el cajón, los cobros de Ventas se
apuntan solos y, al cerrar, cuentas el cajón: Caja compara lo que debería haber con lo que has contado y guarda la
diferencia.

### En detalle

Caja controla el **efectivo del cajón por turnos**. Se abre una sesión con el fondo que hay en el
cajón; durante el turno, los cobros, las anulaciones y las devoluciones de Ventas aparecen solos, y
las entradas y salidas de efectivo (cambio traído de la caja fuerte, un pago a un proveedor, una
retirada al banco) se apuntan a mano; se cuenta el cajón por billetes y monedas, y al cerrar se
compara lo que debería haber (**esperado**) con lo que se ha contado: la **diferencia** queda guardada
para siempre. Sirve igual a la peluquería y al restaurante.

### Quién la usa y qué hace cada uno

- El **empleado** que hace de cajero: abre, apunta, cuenta y cierra. Ve sus turnos (los que abrió o cerró él) y el
  que está abierto, que es el cajón de todos los que cobran.
- El **responsable**: lo mismo y, además, ve el efectivo esperado aunque el arqueo sea ciego y los turnos de todos.
- El **propietario** y el **administrador**: todo, y además configuran la caja y dan de alta los
  cajones.

### Lo que no hace

Caja no cobra (es de Ventas), no abre el cajón físico (lo hará Impresión) y no factura.

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó.

- [Toast — revisión de turno](https://doc.toasttab.com/doc/platformguide/platformCompletingShiftReview.html):
  al cerrar se enseña lo que queda abierto y se avisa sin impedir el cierre; el cajón se cierra al
  corte del día de negocio (04:00 de fábrica) si nadie lo cerró; el cierre ciego, con un permiso que
  deja ver el esperado al supervisor.
- [Lightspeed — lista de comprobación del turno](https://resto-support.lightspeedhq.com/hc/en-us/article_attachments/360044738513):
  apertura con fondo, entradas y salidas, recuento ciego y cierre por turno.
- Square (gestión del cajón): «esperado en el cajón» visible durante el turno, entradas y salidas con
  motivo, informe del cajón por sesión con el desglose por forma de pago; informe parcial (X) y de
  cierre (Z).
- Odoo, Shopify POS, Loyverse y Lightspeed Retail: con el control de caja encendido, no se cobra en
  efectivo sin una sesión abierta; la pantalla de apertura se pone delante del TPV.
- Del mercado en general: el cajón es solo efectivo (la tarjeta no cuenta para el esperado), un turno
  cerrado no se reabre, y lo que se corrige después se corrige con otro movimiento en el turno abierto,
  nunca reescribiendo el cerrado.

## Antes de empezar

- **Ventas** se enciende con Caja y no se puede apagar mientras Caja esté encendida: los cobros, las
  anulaciones y las devoluciones del turno son los de Ventas.
- **Ajustes**: los de fábrica valen desde el primer día (recuento obligatorio al cerrar, sin saldo
  negativo, sin arqueo ciego, sin cierre automático). Se cambian en **Caja → Ajustes**.
- **Cajones**: opcionales. Si el negocio tiene varios (barra y terraza), se dan de alta en **Caja →
  Ajustes → Cajones**; al abrir la sesión se elige uno. Con uno solo se elige solo.
- **Moneda**: la del negocio, la de su país, con sus decimales: el euro en España, el esloti en Polonia. Todos los
  importes de Caja van en ella, y el arqueo enseña sus billetes y monedas.
- **Zona horaria**: la del negocio: de ella salen la hora del cierre automático, el día de negocio y el número de sesión.

Configuración inicial, paso a paso:

1. Como administrador, abre **Caja → Ajustes**, decide fondo obligatorio, recuento obligatorio, saldo
   negativo, arqueo ciego y cierre automático, y pulsa «Guardar» (CASH_REGISTER-F01).
2. Si tienes varios cajones, dalos de alta en la misma pantalla (CASH_REGISTER-F02).
3. En **Caja**, pulsa «Abrir sesión» y abre con el fondo real (CASH_REGISTER-F03).
4. Cobra una venta pequeña en efectivo en **Ventas → Vender** y comprueba en **Caja** que el esperado
   sube.

## Pantallas

El menú **Caja** tiene dos pestañas: **Caja** y **Ajustes**, esta solo para quien puede cambiar los ajustes; los
demás, por su dirección, ven «Sin acceso» (BASE-F118). Los botones que el perfil no puede usar no salen.

### Caja
Aquí abres y cierras los turnos de caja y repasas los anteriores. Arriba ves el efectivo que debería haber ahora en
el cajón y los últimos descuadres; debajo, la lista de sesiones, de la más reciente a la más antigua. El empleado ve
solo sus sesiones (las que abrió o cerró él) y la que está abierta; el responsable, el administrador y el propietario
ven las de todos. Pulsa **Abrir
sesión** para empezar el turno con el dinero que hay en el cajón. En la fila de la sesión abierta apuntas un
**Movimiento** (dinero que entra o sale a mano), haces el **Arqueo** contando billetes y monedas y la cierras con
**Cerrar** al acabar el turno. Tocar una fila abre el detalle de la sesión, con sus movimientos, sus arqueos y el informe para
imprimir.

#### Detalle
Menú **Caja**. Arriba, el título «Caja» y el botón «Abrir sesión» (con una sesión abierta, al pulsarlo
dice «Ya hay una sesión de caja abierta. Ciérrala antes de abrir otra.» y no abre la ventana). Debajo, las cifras de la
caja: «Sesión actual» y «Descuadres recientes» (CASH_REGISTER-F12; las mismas cifras salen también en
los paneles del **Inicio**). Después, la tabla de
sesiones, de la más reciente a la más antigua, 50 por página: Sesión, Abierta el, Estado («Abierta»,
«Cerrada»), Apertura, Esperado, Contado, Diferencia. Buscador «Buscar sesión…» (por número), filtros
(estado, número y los cuatro importes); si no cabe, lo que sale espera al abrir la fila: primero los importes y la
fecha, y lo último, la diferencia y el estado. Los importes «desde / hasta» se escriben
como en cualquier campo de importe del Hub y como en las demás listas (hub#1196: «1.000,50», «1,000.50»,
«2 500», «12,50 €»; solo la diferencia lleva signo, «-5»); uno que no se puede leer no filtra y lo dice bajo
su caja con las palabras del campo de importe («Esto no es un importe…», «Este importe no puede ser
negativo.» o, con «1.000» en euros, «Este importe se puede leer de dos maneras…»). Por fila: «Detalle» siempre y,
en la sesión abierta, «Movimiento», «Arqueo» y «Cerrar»; tocar la fila abre el detalle. Cada acción
abre su ventana:

- **Abrir sesión de caja**: «Cajón» (opcional; solo si hay cajones), «Fondo de apertura», «Notas»,
  «Abrir sesión» y «Cancelar».
- **Movimiento de caja · S-…**: «Tipo» («Entrada» o «Salida»), «Importe», «Concepto», «Registrar» y
  «Cancelar».
- **Arqueo de caja · S-…**: «Tipo de arqueo» («Cierre» de fábrica, o «Apertura»), «Notas», una casilla
  por billete y por moneda bajo «Billetes» y «Monedas» y «Total contado» en vivo; sin tabla para la
  moneda, un solo campo «Total contado». «Registrar arqueo» y «Cancelar».
- **Cerrar sesión · S-…**: la revisión del turno, «Esperado en el cajón» y «Diferencia» en vivo (si
  quien cierra puede verlos, y justo encima las líneas de propinas, si las hay: CASH_REGISTER-F18), «Efectivo
  contado», «Notas de cierre», «Cerrar sesión» y «Cancelar».

Los importes («Fondo de apertura», «Importe», el «Total contado» escrito a mano y «Efectivo contado») se escriben
en el mismo campo que un precio en el resto del Hub, y se leen igual (hub#1160): la etiqueta flota dentro del campo,
al salir lo escrito se reescribe en el formato de la página («12,555» queda «12555,00»: 12.555,00 €) y, si no es un
importe, lo dice debajo («0,515» o «abc»: «Esto no es un importe. Escribe una cifra, por ejemplo 12,50.»; «-5»: «Este
importe no puede ser negativo.»; «1.250»: «Este importe se puede leer de dos maneras…»).

El éxito sale como aviso verde («Sesión abierta», «Movimiento de entrada registrado (…)», «Arqueo
registrado · total contado …», «Sesión S-… cerrada · esperado … · contado … · diferencia …»); un
rechazo, dentro de la ventana, con las palabras del servidor y el campo marcado. Vacía: «Sin sesiones
de caja.». Cargando: «Cargando…». Error al cargar: el mensaje en la tabla con «Reintentar».

Encima de la tabla pueden salir dos avisos:

- «Cobros fuera de turno»: cuántas líneas de venta (cobros, anulaciones, devoluciones) y cuánto
  efectivo no entraron en ningún turno, con «Ver» para su lista (CASH_REGISTER-F17).
- «La sesión S-… debía cerrarse sola a las 4:00»: el cierre automático está encendido y la sesión
  sigue abierta de un día anterior; «Abrir sesión» abre la ventana y, al abrir, la vieja se cierra sola
  (CASH_REGISTER-F10). Esa sesión ya no admite movimientos, arqueos ni cierre: en su fila solo queda
  «Detalle».

#### Detalle de la sesión
Desde **Caja**, «Detalle» o tocar una fila: se abre como página, con su flecha de volver y su propia
dirección, que vuelve al recargar y se abre por su enlace, también en otra pestaña; arriba, **Copiar enlace**
(solo el icono) la copia y avisa «Enlace copiado». Título «Detalle de la sesión · S-…». Un resumen
en dos columnas: Estado, Cajón, Abierta (cuándo y quién), Cerrada (cuándo y quién, o «Cerrada sola»),
Movimientos (cuántos), Fondo de apertura, Ventas (todas las formas de pago) y, debajo, Ventas en
efectivo, Ventas con tarjeta y Ventas con otras formas de pago (esta solo si hubo), Devoluciones,
Entradas, Salidas, Invitaciones, Esperado, Contado y Diferencia, y las notas de apertura y de cierre. Las
invitaciones van a su coste: quien no ve los costes las ve «—». Con la app
Propinas encendida, además, «Propinas en efectivo», «Propinas con tarjeta» y «Pago de Propinas», justo antes
del Esperado (CASH_REGISTER-F18).
En una sesión abierta Contado y Diferencia salen «—». El resumen va en su tarjeta, «Resumen», y a su lado en el
ordenador (debajo en la tableta y el teléfono) la tarjeta **Arqueos**: los arqueos de la sesión, del primero al
último, sin buscador ni páginas, cada uno con su icono, su tipo («Apertura» o «Cierre»), cuándo, quién lo hizo y sus
notas, y el total contado al final de la fila. Vacía: «Sin arqueos en esta sesión.». Debajo, una sola tabla,
**Movimientos**, de lo más reciente a lo más antiguo, 50 por página, que se desplaza con la página; si no caben, se
quedan el cuándo y el importe, y lo demás espera al abrir la fila: Cuándo, Tipo, Importe con su signo, Método, Concepto
(el Tipo de una línea que apunta otra app es el nombre de esa app, «Propinas») y Quién la apuntó, o «Lo hizo la
plataforma» si no fue una persona.
Vacía: «Sin movimientos en esta sesión.». El botón «Imprimir» saca el informe en papel: «Informe parcial (X)» si la
sesión está abierta, «Cierre de caja (Z)» si está cerrada (CASH_REGISTER-F16).

### Ajustes
Aquí decides cómo funciona la caja en todo el negocio: si hace falta un turno abierto para cobrar en efectivo, si se
exige el fondo al abrir y el recuento al cerrar, si la caja puede quedar en negativo, si quien cuenta ve lo que
debería haber y si la caja se cierra sola cada día a una hora. Debajo das de alta los cajones, si tienes más de uno
(por ejemplo, la barra y la terraza). Cambia lo que necesites y pulsa **Guardar**.

#### Detalle
Menú **Caja → Ajustes**. Una tarjeta «Caja» con «Activar caja», «Exigir fondo de apertura», «Exigir
recuento al cierre», «Permitir saldo negativo», «Arqueo ciego», «Cierre automático diario» y «Hora del
cierre automático» (de 0:00 a 23:00, en horas en punto), y «Guardar». Debajo, la tarjeta «Cajones»:
la lista de cajones (nombre, activo) con «Añadir cajón», «Cambiar nombre» y «Desactivar»/«Activar».
Quien no puede cambiar los ajustes no los abre:
por su dirección, «Sin acceso» (BASE-F118). Cargando: «Cargando ajustes…». Error: «No se pudieron cargar los ajustes.» con
«Reintentar»; al guardar, «No se pudieron guardar los ajustes.». Guardado: «Ajustes guardados.».
«Guardar» se enciende al cambiar algo y, mientras los ajustes no se han guardado nunca, también sin
cambios: así el negocio se queda con los de fábrica.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» (o el texto de su pantalla: «Cargando ajustes…», «Cargando las cifras de la caja…») mientras llega el primer resultado. |
| Vacío | «Sin sesiones de caja.», «Sin movimientos en esta sesión.», «Sin arqueos en esta sesión.», «Todavía no hay sesiones cerradas.». |
| Error | El aviso con «Reintentar»; un rechazo de una acción sale dentro de su ventana, junto a su campo. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26) en lugar de la pantalla. |
| Sin permiso | No aparece lo que no puede hacer («Abrir sesión», «Movimiento», «Arqueo», «Cerrar», «Guardar»); si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En las ventanas de esta app (cajón, apertura, movimiento, arqueo y cierre de sesión), el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); el cajón que se elige solo y el efectivo que el cierre propone del último arqueo no cuentan como cambio.

## Flujos

| ID | Flujo | Vertical | Estado |
|---|---|---|---|
| CASH_REGISTER-F01 | Configurar cómo funciona la caja | común | hecho |
| CASH_REGISTER-F02 | Dar de alta, renombrar y desactivar un cajón | común | hecho |
| CASH_REGISTER-F03 | Abrir el turno de caja con el fondo inicial | común | hecho |
| CASH_REGISTER-F04 | Vender solo con la caja abierta | común | hecho |
| CASH_REGISTER-F05 | Registrar una entrada o una salida de efectivo | común | hecho |
| CASH_REGISTER-F06 | Contar el cajón por billetes y monedas | común | hecho |
| CASH_REGISTER-F07 | Contar a ciegas: quién ve el efectivo esperado | común | hecho |
| CASH_REGISTER-F08 | Revisar lo que queda pendiente antes de cerrar | común | hecho |
| CASH_REGISTER-F09 | Cerrar el turno: esperado, contado y diferencia | común | hecho |
| CASH_REGISTER-F10 | Cerrar sola la caja olvidada al final del día | común | hecho |
| CASH_REGISTER-F11 | Consultar una sesión y revisar un descuadre | común | hecho |
| CASH_REGISTER-F12 | Ver la caja en los paneles del inicio | común | hecho |
| CASH_REGISTER-F13 | Anotar en la caja cada cobro de una venta | común | hecho |
| CASH_REGISTER-F14 | Compensar en la caja una venta anulada | común | hecho |
| CASH_REGISTER-F15 | Anotar en la caja una devolución | común | hecho |
| CASH_REGISTER-F16 | Imprimir el informe de la sesión (X o Z) | común | hecho |
| CASH_REGISTER-F17 | Ver los cobros fuera de turno | común | hecho |
| CASH_REGISTER-F18 | Ver las propinas en la caja | común | hecho |

### CASH_REGISTER-F01 Configurar cómo funciona la caja
Estado: hecho
Vertical: común
Actor: administrador
Pantalla: Inicio: Termina de configurar tu negocio; Ajustes
Pasos:
1. Mientras los ajustes de caja no se han guardado nunca, en el **Inicio** la lista «Termina de
   configurar tu negocio» trae el paso «Tu caja» («Decide cómo se abre y se cierra la caja: el fondo
   inicial, el arqueo de cierre y si cobrar en efectivo exige una sesión abierta.»), marcado
   «Recomendado». Su «Configurar» lleva a **Caja → Ajustes**, que también se abre desde el menú.
2. Enciende o apaga «Activar caja», «Exigir fondo de apertura», «Exigir recuento al cierre», «Permitir
   saldo negativo», «Arqueo ciego» y «Cierre automático diario» con su hora.
3. Pulsa «Guardar». Se guarda lo que cambiaste; lo demás queda como estaba. La primera vez se puede
   guardar sin cambiar nada: el negocio se queda con los de fábrica.
4. Sale «Ajustes guardados.» y, desde ese momento, valen el fondo obligatorio al abrir, el recuento
   obligatorio al cerrar, el saldo negativo, el arqueo ciego y el cierre automático, venga la orden de la
   pantalla, del asistente o de la API. En el Inicio, «Tu caja» sale hecho
   sin recargar.
5. Por el asistente («quiero que al abrir me pida el fondo y que al cerrar tenga que contar el dinero»), la
   tarjeta dice cada ajuste que cambia por su nombre y su valor, como en **Caja → Ajustes**: «Cambiar en Caja:
   Exigir fondo de apertura: Sí · Exigir recuento al cierre: Sí».
6. Salir de **Caja → Ajustes** con un cambio sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando»
   lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, salen como están guardados.
Entra: las decisiones del administrador.
Sale: los ajustes de caja del negocio, una sola fila (avisa: `cash_register.settings.updated`, también
el primer guardado sin cambios). Sin guardar nunca, valen los de fábrica y «Tu caja» sigue pendiente;
abrir una sesión no lo cuenta como hecho.
Si falla: «No se pudieron guardar los ajustes.» con el motivo, y los ajustes quedan como estaban. Si
la lectura falla, la pantalla no enseña valores (nunca los de fábrica como si fueran los del negocio)
y ofrece «Reintentar». Sin el permiso de ajustes, la pantalla dice «Sin acceso» y el
Inicio no le enseña el paso «Tu caja».
Implicados: CASH_REGISTER-F03, F05, F07, F09, F10, BASE-F97

### CASH_REGISTER-F02 Dar de alta, renombrar y desactivar un cajón
Estado: hecho
Vertical: común
Actor: administrador, asistente
Pantalla: Ajustes
Pasos:
1. En **Caja → Ajustes → Cajones**, pulsa «Añadir cajón», escribe su nombre («Barra») y pulsa
   «Guardar»; o pídeselo al asistente («crea un cajón llamado Barra»).
2. Para cambiarle el nombre, pulsa «Cambiar nombre»; para dejar de usarlo, «Desactivar».
3. El cajón activo aparece en «Cajón» al abrir la caja.
Entra: el nombre del cajón.
Sale: el cajón (avisa: `cash_register.register.created` o `cash_register.register.updated`). Un cajón
nunca se borra: las sesiones lo nombran.
Si falla: sin nombre, «Escribe el nombre del cajón.»; con un nombre que ya tiene otro cajón (sin
distinguir mayúsculas), «Ya hay un cajón con ese nombre.». Los dos salen debajo del nombre y se quitan en
cuanto se escribe en él, sin volver a pulsar «Guardar».
Implicados: CASH_REGISTER-F03

### CASH_REGISTER-F03 Abrir el turno de caja con el fondo inicial
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, asistente
Pantalla: Caja
Pasos:
1. En **Caja**, pulsa «Abrir sesión». La misma ventana se abre en Ventas, encima del cobro, al pulsar
   «Abrir sesión de caja» cuando se cobra en efectivo con la caja cerrada.
2. Elige el «Cajón» si hay varios (con uno solo se elige solo), escribe el «Fondo de apertura» tal
   como se lee («150,50»; vacío es 0) y, si quieres, «Notas».
3. Pulsa «Abrir sesión».
4. Sale «Sesión abierta»; la sesión aparece arriba de la tabla como «Abierta», con su número (por
   ejemplo, S-261014-0001: el día de negocio y un correlativo, que pone el sistema). Mientras siga abierta,
   «Abrir sesión» se ve atenuado y un lector de pantalla lo anuncia como no disponible; al pulsarlo dice «Ya hay
   una sesión de caja abierta. Ciérrala antes de abrir otra.» en un aviso y no abre la ventana.
Entra: cajón, fondo y notas; los ajustes del negocio.
Sale: la sesión abierta, a nombre de quien la abre (avisa: `cash_register.session.opened`). El fondo
cuenta para el esperado desde ese momento.
Si falla: «Ya hay una sesión de caja abierta. Ciérrala antes de abrir otra.» (una por negocio, sea cual
sea el cajón; si dos dispositivos abren a la vez, solo uno abre y el otro recibe este aviso); con el
fondo obligatorio y el fondo vacío o a cero, «Este negocio exige fondo de apertura: indica el efectivo
con el que empieza la caja.» bajo el campo; un cajón desactivado o que no existe, «Ese cajón no está
disponible.»; un importe ilegible («Esto no es un importe. Escribe una cifra, por ejemplo 12,50.»),
negativo («Este importe no puede ser negativo.») o ambiguo («1.250») se dice debajo del campo al salir de él o al
pulsar «Abrir sesión», y no se envía; «12,555» no es ambiguo: son 12.555,00 €, como en un precio. El aviso que el
servidor pone debajo de un campo (el fondo obligatorio) se quita en cuanto se cambia ese campo, sin volver a pulsar
«Abrir sesión»; el de otro campo se queda hasta que se cambia el suyo. «Abrir sesión» está en gris mientras el negocio no
haya dicho todavía su moneda, porque el fondo se lee en ella (sin ella, «1500» yenes se guardaría como
150 000). Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Abrir sesión» se enciende.
Implicados: CASH_REGISTER-F04, F09, SALE-F08

### CASH_REGISTER-F04 Vender solo con la caja abierta
Estado: hecho — lo aplica Ventas al cobrar (SALE-F08): pregunta a Caja si la caja está abierta (ver
«Contrato con Ventas»). Lo que se cobra en efectivo sin turno porque Caja estaba apagada o no
respondió sale en «Cobros fuera de turno» (F17), sin perder nada.
Vertical: común
Actor: empleado, sistema
Pantalla: Vender (de Ventas)
Pasos:
1. Con «Activar caja» encendido y sin sesión abierta, el cajero intenta cobrar en efectivo.
2. Ventas lo rechaza con «La caja está cerrada: abre una sesión de caja para cobrar en efectivo.» (409
   `sale.cash_register_closed`); con tarjeta, transferencia u otro cobra. Una sesión abierta pasada su
   corte (F10) sigue dejando cobrar: lo cobrado sale en F17.
Entra: «Activar caja» y si hay sesión abierta (`cash_register.session.current`).
Sale: nada propio.
Si falla: si Caja no responde, Ventas cobra (el bloqueo cede antes que parar las ventas) y el cobro
aparece en F17.
Implicados: SALE-F08

### CASH_REGISTER-F05 Registrar una entrada o una salida de efectivo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, asistente
Pantalla: Caja
Pasos:
1. En la fila de la sesión abierta, pulsa «Movimiento».
2. Elige «Entrada» (cambio traído de la caja fuerte) o «Salida» (pago a un proveedor, retirada al
   banco), escribe el «Importe» en positivo y el «Concepto».
3. Pulsa «Registrar».
4. Sale «Movimiento de entrada registrado (…)» o «Movimiento de salida registrado (…)»; en el detalle
   aparece el movimiento (la salida en negativo) y el esperado sube o baja.
Entra: tipo, importe y concepto. Desde la pantalla el medio es siempre efectivo; el asistente o la API
pueden apuntar también tarjeta, transferencia u otro, que salen en la lista y en «Entradas» o
«Salidas» pero no cuentan para el esperado. Lo que otra app apunta como suyo (Propinas) sale en la lista, pero no
en «Entradas» ni en «Salidas»: tiene sus propias líneas (F18).
Sale: el movimiento, a nombre de quien lo apunta (avisa: `cash_register.movement.added`). El signo lo
pone el sistema según el tipo.
Si falla: «Esta salida dejaría la caja en negativo y el saldo negativo no está permitido.» si los
ajustes no lo permiten; un importe cero («Importe inválido»), ilegible, negativo o ambiguo se dice debajo del campo
y no se envía (se lee como el fondo al abrir la sesión); el aviso de un campo se quita en cuanto se cambia ese
campo, sin volver a pulsar «Registrar», y el de otro campo se queda hasta que se cambia el suyo; la sesión
cerrada en otro dispositivo: «Esa caja está cerrada: una caja cerrada no acepta movimientos nuevos.».
«Registrar» está en gris mientras el negocio no haya dicho todavía su moneda, porque el importe se lee
en ella (sin ella, «1500» yenes se guardaría como 150 000). Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Registrar» se enciende.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el movimiento se registró.
Si vuelves a registrarlo no se duplicará.», y la ventana se queda abierta con lo escrito; al volver a pulsar
«Registrar», si el movimiento ya se había apuntado, se queda ese y no se apunta otro. Si antes se cambia algo y ya se
había apuntado, no se apunta otro: «Este movimiento ya quedó registrado tal como estaba antes de tus últimos cambios:
está en el detalle de la sesión. Si vuelves a registrar, se apunta otro.».
Un movimiento equivocado no se edita ni se borra: se apunta el contrario con un concepto que diga por
qué.
Implicados: CASH_REGISTER-F01, TIP-F12

### CASH_REGISTER-F06 Contar el cajón por billetes y monedas
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador
Pantalla: Caja
Pasos:
1. En la fila de la sesión abierta, pulsa «Arqueo».
2. Deja «Cierre» (al final del turno) o elige «Apertura» (para comprobar el fondo); escribe cuántos
   hay de cada billete y moneda; «Total contado» se va sumando. Sin tabla para la moneda, escribe el
   total.
3. Pulsa «Registrar arqueo».
4. Sale «Arqueo registrado · total contado …» y el arqueo aparece en el detalle. Si era de «Cierre»,
   se abre directamente «Cerrar sesión» con «Efectivo contado» ya puesto; el arqueo no cierra
   nada por sí solo.
Entra: las cantidades por billete y moneda, o el total.
Sale: el arqueo con su desglose (avisa: `cash_register.count.added`). El total lo suma el sistema con
los decimales de la moneda; un total escrito a mano (o enviado por la API) se guarda tal cual y
prevalece sobre el desglose.
Si falla: una sesión cerrada, «Esa caja está cerrada: una caja cerrada no acepta movimientos
nuevos.»; un billete o moneda que no es de la moneda del negocio, bajo el desglose; sin desglose ni
total, «Cuenta el cajón: indica los billetes y monedas o el total.»; unas piezas que no son un número entero («1,5»),
«Escribe un número entero de piezas.» bajo su caja, y el arqueo no se registra; un total escrito a mano que no es un importe lo
dice debajo del campo al salir de él (se lee como el fondo al abrir la sesión) y «Registrar arqueo» no registra nada.
Si la respuesta del servidor no llega: «No hemos podido confirmar si el arqueo se registró. Si vuelves a registrarlo no
se duplicará.»; al volver a pulsar «Registrar arqueo», si ya se había registrado, se queda ese y no se registra otro. Si
antes se cambia algo y ya se había registrado: «Este arqueo ya quedó registrado tal como estaba antes de tus últimos
cambios: está en el detalle de la sesión. Si vuelves a registrar, se apunta otro.».
Implicados: CASH_REGISTER-F09

### CASH_REGISTER-F07 Contar a ciegas: quién ve el efectivo esperado
Estado: hecho
Vertical: común
Actor: administrador, responsable, empleado
Pantalla: Caja, Detalle de la sesión
Pasos:
1. El administrador enciende «Arqueo ciego» en **Caja → Ajustes** y guarda.
2. Durante el turno, en la sesión abierta, el empleado ve vacía la columna Esperado; en el detalle ve
   el fondo y «—» en Esperado, Ventas, Devoluciones, Entradas, Salidas e Invitaciones, y en la lista de
   movimientos solo las entradas y salidas apuntadas a mano: ni las ventas, ni las anulaciones, ni las
   devoluciones, ni lo que apunta otra app, como las propinas, así que no hay con qué sumar el esperado. En
   «Arqueos» ve solo los que ha hecho él: el de un compañero, que daría el esperado, no le sale hasta que se
   cierra la sesión. El responsable, el propietario y el administrador lo ven todo: la tabla, el
   detalle, las listas y la ventana de cierre. El asistente tampoco se lo dice a quien no puede verlo: el
   resumen del cierre y su confirmación le llegan sin esperado ni diferencia, y el asistente no los
   conoce. Si el ajuste se enciende con el detalle abierto, lo que ya no puede ver se va solo.
3. El cajero hace el arqueo y cierra la sesión sin ver el esperado.
4. Al cerrar aparecen esperado, contado y diferencia para todos, y los arqueos de todos.
Entra: el ajuste «Arqueo ciego» y el permiso de ver el esperado (responsable, propietario y
administrador).
Sale: nada nuevo; cambia lo que ve cada uno. La regla del saldo negativo sigue funcionando con el
esperado real.
Si falla: nada propio.
Implicados: CASH_REGISTER-F09

### CASH_REGISTER-F08 Revisar lo que queda pendiente antes de cerrar
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador
Pantalla: Caja
Pasos:
1. Al abrir «Cerrar sesión» sale «Comprobando lo que queda pendiente…».
2. Si queda algo, sale «Revisión del turno» con cada cosa pendiente: «Cuentas abiertas: N» y sus
   títulos (Ventas), «Comandas sin servir: N» y sus mesas o números (Cocina: por preparar, en
   preparación o listas para servir) e «Impresiones sin salir: N» y sus funciones («Recibos», «Cocina»,
   «Barra», «Etiquetas»; Impresión: lo que espera en la cola y lo que falló). El número las cuenta todas,
   por muchas que sean, y se nombran las 20 primeras; cambia solo mientras la ventana está abierta. Sin
   nada pendiente no sale nada.
3. El primer «Cerrar sesión» no cierra: avisa «El turno se cerrará igualmente. Pulsa otra vez para
   confirmar.» y el botón pasa a «Cerrar de todos modos».
4. El segundo clic cierra la sesión.
Entra: las cuentas abiertas de Ventas, las comandas en marcha de Cocina y la cola de Impresión. Si Cocina
o Impresión no están encendidas en el negocio, no tienen nada pendiente.
Sale: nada; avisa, nunca impide.
Si falla: si una lectura no se puede hacer, «No se ha podido comprobar lo que queda pendiente, así que
esta revisión puede estar incompleta.»; si las otras encontraron algo, sale dentro del aviso y se pide
igual la confirmación; si no, se cierra con un solo clic.
Implicados: SALE-F17, SALE-F18, KITCHEN-F31, PRINTING-F01

### CASH_REGISTER-F09 Cerrar el turno: esperado, contado y diferencia
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, asistente
Pantalla: Caja
Pasos:
1. En la fila de la sesión abierta, pulsa «Cerrar» (o llega desde un arqueo de «Cierre»); o
   pídeselo al asistente («cierra la caja con 250 € contados») y sigue en el paso 5.
2. Escribe o revisa el «Efectivo contado» (viene del último arqueo de cierre de esa sesión; nunca de
   uno de apertura); si puedes ver el esperado, «Esperado en el cajón» y «Diferencia» se ven mientras
   escribes. Añade «Notas de cierre» si quieres.
3. Pulsa «Cerrar sesión» (dos veces si la revisión del turno avisó de algo pendiente).
4. Sale «Sesión S-… cerrada · esperado … · contado … · diferencia …»; la fila pasa a «Cerrada» con los
   tres importes fijos para siempre y «Abrir sesión» vuelve a abrir la ventana.
5. Con el asistente, antes de cerrar nada te enseña el resumen del cierre: el número de la sesión, el
   efectivo contado y, si puedes ver el esperado, el esperado y la diferencia (con el arqueo ciego, a
   quien no lo ve no se lo dice: el asistente tampoco lo conoce), y lo que la revisión del turno
   encuentre pendiente.
6. En esa misma respuesta, sin que tengas que volver a pedírselo, sale «¿Ejecutar esta acción?» con
   «Cerrar en Caja. Revisa cada dato antes de seguir.», la
   sesión por su número (nunca por su código interno) y el efectivo contado y, en «Lo que va a pasar», lo que da el cierre: la «Sesión», el «Cajón»
   (si la sesión tiene uno), el «Esperado en el cajón» y la «Diferencia», con la moneda del negocio (con
   el arqueo ciego, a quien no ve el esperado no le salen esos dos). Escribe «CONFIRMAR» y pulsa
   «Ejecutar». Se cierra esa misma sesión, a tu nombre y con los tres importes, igual que desde la
   pantalla.
7. Si pulsas «Cancelar», no se cierra nada: la sesión sigue abierta y el asistente lo dice («No se hizo,
   cancelado: Cerrar en Caja»).
Entra: el efectivo contado y las notas, escritos en la ventana o dichos al asistente.
Sale: la sesión cerrada con esperado (fondo + ventas y entradas en efectivo − salidas, devoluciones y
anulaciones en efectivo; lo cobrado o apuntado con tarjeta, transferencia u otro no cuenta), contado y
diferencia (contado − esperado: positiva sobra, negativa falta), a nombre de quien cierra (avisa:
`cash_register.session.closed`). Las líneas de Ventas del turno quedan copiadas en la sesión: lo que
pase después (una anulación de ayer) va al turno abierto, nunca a este.
Si falla: «Escribe el efectivo contado para cerrar la sesión.» con el campo vacío (la pantalla siempre
lo pide; el ajuste de recuento obligatorio lo hace cumplir también al asistente y a la API); uno ilegible, negativo
o ambiguo se dice debajo del campo y no cierra nada (se lee como el fondo al abrir la sesión); el motivo que da el
servidor debajo del contado se quita en cuanto se vuelve a escribir. «Cerrar sesión» está en gris mientras el negocio no haya dicho todavía su moneda, y el último arqueo de cierre
no se escribe en el campo hasta entonces: el contado se escribe y se lee en ella (sin ella, «1500» yenes
se guardaría como 150 000 y el arqueo de 1500 yenes saldría como «15.00»). Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Cerrar sesión» se enciende. Si otro
dispositivo la cerró antes, «Esa caja está cerrada: una caja cerrada no acepta movimientos nuevos.»
(dos cierres a la vez: uno cierra, el otro recibe este aviso). Al asistente, si el recuento es
obligatorio y no dices cuánto has contado, te lo pide con ese mismo aviso y no sale la confirmación; si
la sesión del resumen se cierra en otro dispositivo antes de que confirmes, no se cierra ninguna otra:
sale el aviso de caja cerrada. No se reabre una sesión cerrada por error: se abre otra con el efectivo
real como fondo.
Implicados: CASH_REGISTER-F06, F07, F08

### CASH_REGISTER-F10 Cerrar sola la caja olvidada al final del día
Estado: hecho — el cierre se aplica al abrir la siguiente sesión, y a la hora del corte lo hace el Hub
por su cuenta
Vertical: común
Actor: sistema
Pantalla: ninguna
Pasos:
1. El administrador enciende «Cierre automático diario» y elige la hora (4:00 de fábrica).
2. Con una sesión abierta y el ajuste encendido, el Hub sabe cuándo llega el primer corte desde que se
   abrió (en la hora del negocio) y a esa hora cierra la sesión que siga abierta desde antes de ese
   corte; la abierta después del corte no se toca. Sin sesión abierta o con el ajuste apagado, el Hub
   no entra en el negocio para esto. Un Hub parado durante el corte la cierra en cuanto vuelve, y quien
   abre la caja por la mañana también: la vieja se cierra sola antes de abrir la nueva.
3. En Caja la sesión aparece «Cerrada», con «Cerrada sola» en el detalle, su esperado al corte y
   Contado y Diferencia vacíos.
Entra: el ajuste, la hora y la zona horaria del negocio.
Sale: la sesión cerrada a la hora del corte, sin recuento y sin persona (avisa:
`cash_register.session.closed` una vez por sesión). Mientras sigue abierta pasado el corte, sus cifras
se paran en el corte y lo cobrado después ya sale como «Cobros fuera de turno» (F17), también en la
ventana de abrir la siguiente, para contarlo en su fondo; nunca entra en la vieja ni en la nueva.
Si falla: con el ajuste apagado no cierra nada. Una sesión pasada su corte no admite movimientos,
arqueos ni cierre: «La sesión S-… debía cerrarse sola a las 4:00: abre una sesión nueva (esta se
cierra entonces).» (409 `cash_register.session_auto_close_due`).
Implicados: CASH_REGISTER-F17

### CASH_REGISTER-F11 Consultar una sesión y revisar un descuadre
Estado: hecho
Vertical: común
Actor: responsable, administrador, empleado
Pantalla: Detalle de la sesión
Pasos:
1. En Caja, pulsa «Detalle» o toca la fila de una sesión de la lista, abierta o cerrada. El empleado tiene en la
   lista sus sesiones (las que abrió o cerró él) y la que está abierta, aunque la abriera otro: es el cajón en el
   que cobra, cuenta y cierra. El responsable, el administrador y el propietario tienen las de todos.
2. Lee el resumen: quién abrió y cerró, el cajón, el fondo, las ventas por forma de pago, devoluciones,
   entradas, salidas, invitaciones aparte (son coste, no efectivo; quien no ve los costes las ve «—»),
   esperado, contado, diferencia y las notas. Las cifras son las de todo el cajón: también lo que cobró un
   compañero mientras la sesión estaba abierta. Quien abrió, cerró, contó o apuntó un movimiento sale por su
   nombre o, si no tiene ninguno, por lo que va antes de la @ de su correo, nunca el correo entero, también en
   las sesiones de antes. Lo que no hizo una persona (una venta pagada por internet, una automatización, una
   recuperación desde una copia aparte) dice «Lo hizo la plataforma», en los movimientos, en los arqueos y en quién
   abrió y cerró.
3. Repasa Movimientos: cada venta se nombra por su documento, con el número que le dio Facturación, el mismo
   de su papel («Tique TICKET-2026-000031», «Factura FACT-2026-000012») o, mientras no lo tiene, con el de la
   venta; una devolución, «Devolución de …», y una anulación, «Anulación de …», llevan el del documento de su
   venta; un movimiento a mano enseña su concepto. Un documento emitido después sale también en un turno ya
   cerrado. La forma de pago de cada línea se lee como en Ventas, en el idioma de quien la mira («Efectivo»,
   «Pago online»). Y repasa Arqueos.
4. Para mandársela a otra persona, pulsa **Copiar enlace**: quien abre ese enlace ve la misma sesión.
5. Pulsa «Volver»: vuelve a la lista como estaba o, si se abrió por un enlace, a la lista.
Entra: la sesión elegida; el número y el documento de cada venta, de Ventas.
Sale: nada; es de solo lectura.
Si falla: «No se pudo cargar el detalle de la sesión» o el error de cada tabla con «Reintentar». La sesión
de otro empleado no existe para quien no ve las de todos: por su enlace, su número o el asistente, «Esa sesión
de caja no existe.», como una que no existe, y lo mismo sus
movimientos, sus arqueos y su informe.
Implicados: SALE-F28, BASE-F119

### CASH_REGISTER-F12 Ver la caja en los paneles del inicio
Estado: hecho
Vertical: común
Actor: responsable, administrador, empleado
Pantalla: Inicio; Caja
Pasos:
1. En el **Inicio**, el panel «Caja (sesión actual)» sale de serie con el efectivo esperado en el cajón
   de la sesión abierta, en la moneda del negocio, y se mueve solo con cada cobro, cada movimiento, la
   apertura y el cierre; sin sesión abierta dice «Sin datos». Solo lo tiene quien puede ver el esperado
   con el arqueo ciego (el propietario, el administrador y el responsable); el empleado, que cuenta
   a ciegas, no.
2. «Descuadres recientes» se añade con ⋮ («Personalizar panel»), donde va agrupado bajo «Caja»: una
   línea por cada una de las ocho últimas sesiones cerradas, de la que se cerró más tarde a la más
   antigua, con su número y su diferencia con signo y céntimos. Lo tiene quien ve las sesiones, con las
   que ve: el empleado, las suyas.
3. Además, en **Caja**, encima de la tabla salen dos tarjetas. «Sesión actual» enseña el «Esperado en el
   cajón» de la sesión abierta y su número, y se mueve solo con cada cobro y cada movimiento; sin sesión
   abierta, «No hay ninguna sesión abierta.».
4. «Descuadres recientes» enseña la diferencia de las ocho últimas sesiones cerradas que ves, de la que se cerró
   más tarde a la más antigua, con su signo y sus céntimos y una barra tan larga como la diferencia:
   roja si faltó, verde si sobró. Una sesión cerrada sola, sin recuento, sale «—».
Entra: la sesión abierta, las sesiones cerradas y la moneda del negocio.
Sale: nada.
Si falla: «No se pudieron cargar las cifras de la caja.» con «Reintentar»; en el Inicio, un panel que no
se puede leer dice «No disponible». Con el arqueo ciego, quien no puede ver el esperado lo ve «—» en
**Caja** y no tiene el panel del esperado en el Inicio. Sin sesiones cerradas, «Todavía no hay
sesiones cerradas.» (en el Inicio, «Sin datos»).
Implicados: CASH_REGISTER-F07, F09

### CASH_REGISTER-F13 Anotar en la caja cada cobro de una venta
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: Caja, Detalle de la sesión
Pasos:
1. El cajero cobra en **Ventas → Vender**.
2. Sin que nadie teclee nada, la sesión abierta recibe una línea «Venta» por cada forma de pago del
   cobro: con pago mixto, una en efectivo y otra con tarjeta.
3. Cada línea lleva lo que esa forma de pago cubrió, no lo entregado: el cambio ya salió del cajón.
4. Solo las de efectivo suben el esperado; las de tarjeta, transferencia u otro salen en la lista y en
   «Ventas con tarjeta» o «Ventas con otras formas de pago». El coste de las invitaciones va aparte, una
   vez por venta, a «Invitaciones».
Entra: los cobros de Ventas (venta, sus formas de pago con su tipo e importe, y el coste de las
invitaciones).
Sale: la línea en la sesión abierta, al momento (la pantalla se refresca sola con el aviso
`sale.sale.completed`). Una venta de total cero sin invitaciones no deja nada; una toda invitación
deja una línea de importe cero con su coste.
Si falla: sin sesión abierta, el cobro no se pierde: sale en «Cobros fuera de turno».
Implicados: SALE-F01, SALE-F02, SALE-F03, SALE-F15

### CASH_REGISTER-F14 Compensar en la caja una venta anulada
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: Caja, Detalle de la sesión
Pasos:
1. Alguien anula en Ventas una venta ya cobrada.
2. La sesión abierta en ese momento recibe una «Anulación de …» por cada forma de pago de la venta; la
   de efectivo baja el esperado. La línea de la venta no se toca.
3. Va siempre al turno abierto al anular, aunque la venta sea de un turno ya cerrado: el cerrado no se
   mueve y, en el abierto, la anulación cuenta en «Devoluciones».
4. Anulada en el mismo turno, la venta y su anulación se compensan: no cuentan en «Ventas», en las ventas
   de su forma de pago, en «Devoluciones» ni en «Invitaciones», ni en el detalle ni en el informe impreso.
   «Movimientos» enseña las dos.
Entra: la venta anulada y cuándo se anuló (`sale.sale.voided`).
Sale: la línea de anulación. Cada anulación se anota una sola vez.
Si falla: sin sesión abierta, la anulación sale en «Cobros fuera de turno». Anular no corrige nada fiscal: el tique
sigue emitido.
Implicados: SALE-F30

### CASH_REGISTER-F15 Anotar en la caja una devolución
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: Caja, Detalle de la sesión
Pasos:
1. Alguien hace en Ventas una devolución, total o parcial, de una venta de hoy o de otro día.
2. La sesión abierta recibe una «Devolución de …» por cada forma de pago por la que vuelve el dinero.
3. Manda por dónde vuelve el dinero, no cómo se cobró: una venta con tarjeta devuelta en efectivo baja
   el esperado; una en efectivo devuelta a la tarjeta no lo toca.
Entra: la devolución con sus formas de pago e importes (`sale.sale.refunded`).
Sale: la línea de devolución. Cada forma de pago de cada devolución se anota una sola vez.
Si falla: sin sesión abierta, la devolución sale en «Cobros fuera de turno».
Implicados: SALE-F31

### CASH_REGISTER-F16 Imprimir el informe de la sesión (X o Z)
Estado: hecho
Vertical: común
Actor: responsable, administrador, empleado
Pantalla: Detalle de la sesión
Pasos:
1. En el detalle de una sesión, pulsa «Imprimir».
2. Con **Impresión** encendida y una impresora de recibos activa, el informe va a su cola y sale «Enviado a
   Caja.» (o «Enviado a imprimir.» si no tiene una impresora asignada); el dispositivo con esa impresora lo saca
   en papel. Si ahora ningún dispositivo la imprime, el aviso dice que el informe espera en su cola hasta que el
   que está junto a ella esté encendido y dado de alta en Impresión → Dispositivos («En la cola de Caja, pero ahora
   ningún dispositivo está imprimiendo: …»), nunca «Enviado a …». Con la sesión abierta es el «Informe parcial
   (X)»; cerrada, el «Cierre de caja (Z)».
3. El papel lleva el número de sesión con su X o su Z, quién la abrió (X) o la cerró (Z; «Cerrada sola» si
   se cerró sola), nombrado como en el detalle, el fondo, el esperado y, línea a línea, las ventas por forma de
   pago, devoluciones, entradas, salidas, invitaciones (solo si quien imprime ve los costes), las propinas, el esperado
   y, en el Z, el contado y el descuadre.
4. Sin Impresión encendida o sin ninguna impresora de recibos activa, sale el diálogo de impresión del
   dispositivo con el mismo informe (en la cola esperaría para siempre): el del navegador o, en la app
   instalada, su pantalla de impresión (el diálogo del sistema, con la impresora o «Guardar como PDF»),
   titulado con el informe y la sesión («Cierre de caja (Z) · S-…»).
Entra: el resumen de la sesión, el mismo que enseña la pantalla.
Sale: un trabajo en la cola de recibos de Impresión (o el papel del dispositivo). Cada «Imprimir» es un papel
nuevo.
Si falla: «No se pudo imprimir.» con el motivo de Impresión (por ejemplo, sin permiso de imprimir); si la app
instalada no abre su pantalla de impresión, con el suyo («…: esta versión de la app de ERPlora no puede
imprimir; actualízala», «…: el servicio de impresión del dispositivo no se abrió»…). Con el arqueo ciego,
quien no puede ver el esperado no ve «Imprimir» en una sesión abierta (el informe lleva el esperado); en una
cerrada sí. El informe de una sesión que no ve (la de otro empleado) no se imprime: «Esa sesión de caja no existe.»
Si se le pide al asistente («saca el informe X de cómo va la caja»), solo se hace si una impresora de recibos activa
lo recibe; si no, no se imprime nada y su recibo dice que no se hizo, con el motivo: «Ninguna impresora de recibos
recibe este informe: abre la sesión para imprimirlo en este dispositivo.». Si la impresora lo recibe pero ningún
dispositivo encendido la imprime, el asistente dice que queda en su cola, nunca que se ha impreso.
Implicados: CASH_REGISTER-F11, PRINTING-F17, BASE-F97

### CASH_REGISTER-F17 Ver los cobros fuera de turno
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador
Pantalla: Caja
Pasos:
1. En Caja sale «Cobros fuera de turno: N líneas de venta no entraron en ninguna sesión · … en
   efectivo» cuando alguna línea de Ventas no cayó en ningún turno:
   - con la caja cerrada: lo cobrado, anulado o devuelto desde el último turno sin sesión abierta;
   - con una sesión olvidada pasado su cierre automático: lo de después de esa hora;
   - con una sesión abierta: las rezagadas del turno anterior, confirmadas mientras se cerraba (su Z
     ya no las recoge).
2. Pulsa «Ver» para ver la lista (cuándo, tipo, importe, método, documento y quién), 50 por página; en el
   teléfono, las siguientes cargan al llegar al final de la ventana. Es solo de lectura: un único botón,
   **Cerrar**.
3. Al abrir la sesión, cuenta ese efectivo en el fondo: ya está en el cajón (la ventana de abrir lo
   recuerda).
Entra: los cobros, anulaciones y devoluciones de Ventas que no cayeron en ninguna sesión.
Sale: nada; avisa. Con «Activar caja» apagado no hay turnos que cumplir y no avisa.
Si falla: nada propio.
Implicados: CASH_REGISTER-F04, F10, F13

### CASH_REGISTER-F18 Ver las propinas en la caja
Estado: hecho
Vertical: común
Actor: sistema, empleado, responsable
Pantalla: Caja, Detalle de la sesión
Pasos:
1. Con la app Propinas encendida, alguien anota una propina, la ajusta o la anula.
2. Sin que nadie teclee nada, la sesión abierta recibe su línea: «Propina» en efectivo o con tarjeta, o
   «Pago de Propinas» lo que sale en efectivo, con el número de la venta en el concepto.
3. En el **Detalle de la sesión**, el resumen las enseña aparte de las ventas, de las entradas y de las salidas:
   «Propinas en efectivo», «Propinas con tarjeta» (y con otras formas de pago, si las hubo) y «Pago de Propinas».
   La propina con tarjeta o con otra forma de pago que se rebaja se resta de su línea; «Pago de Propinas» es lo que
   salió del cajón en efectivo. Con el arqueo ciego, quien no ve el esperado no las ve mientras la sesión está
   abierta, ni en el resumen ni en **Movimientos**, como las demás cifras.
   En **Movimientos**, cada una de esas líneas dice «Propinas» como su tipo, no «Entrada» ni «Salida».
4. Solo el efectivo toca el esperado: la propina en efectivo lo sube (está en el cajón) y la pagada en efectivo
   lo baja (salió del cajón); la de tarjeta no. Así el arqueo cuadra al cerrar.
5. El informe X o Z lleva las mismas líneas, justo antes del esperado, y la ventana «Cerrar sesión» las enseña
   justo encima del «Esperado en el cajón», que cuenta la propina en efectivo.
Entra: las entradas y salidas que Propinas apunta en la sesión abierta, marcadas como suyas
(`cash_register.movement.add`).
Sale: las líneas en la sesión (avisa: `cash_register.movement.added`), con el nombre de la app que las apunta.
Las cifras de ventas no cambian: la propina nunca es venta.
Si falla: con «Activar caja» encendido y sin sesión abierta, Propinas rechaza la propina en efectivo con su aviso;
con la caja apagada, o con tarjeta sin sesión abierta, la propina se guarda en Propinas y no entra en ninguna sesión. Una línea de propina no se corrige con un movimiento a
mano: se ajusta o se anula en Propinas, que apunta la diferencia en la sesión abierta; la cerrada no se
toca.
Implicados: TIP-F02, TIP-F03, TIP-F04, TIP-F05, TIP-F06, TIP-F12, CASH_REGISTER-F09, CASH_REGISTER-F16

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de la propia
persona) y la API, con las mismas reglas y los mismos permisos. Pensado para la voz: una sesión se
nombra por su número («S-261014-0001») y, si no se dice cuál, se entiende la abierta («cierra la
caja», «apunta una salida de 20 €»); un cajón, por su nombre. La confirmación del asistente los dice
igual: la sesión que cuenta, apunta, cierra o imprime, por su número, y el cajón que abre o cambia, por
su nombre, nunca por su código interno; los lee con los permisos de quien lo pide, así que a quien no
puede ver las sesiones no le nombra ninguna.

Por el asistente, la sesión y el cajón dichos con palabras se buscan como los buscará la acción, y la tarjeta enseña
lo que encuentra: «Cajón: Barra» cuando se dijo «barra». Un número que no es de ninguna sesión, o solo una parte del
de varias, una sesión ya cerrada para contar, apuntar o cerrar, y un nombre que no es el de ningún cajón (o solo una
parte del de varios, o el de uno desactivado al abrir) no sacan tarjeta: el asistente oye que no existe y pregunta
cuál. Lo mismo al contar, apuntar o cerrar sin decir la sesión cuando no hay ninguna abierta. El «sí» vale solo para
lo que enseñó la tarjeta: si antes de confirmar el cajón cambió de nombre y otro tomó el dicho, o el turno abierto ya
es otro, no se toca nada y sale la tarjeta nueva.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los ajustes de caja (los de fábrica si nunca se guardaron, sin fecha de guardado) | ver sesiones | F01 | `cash_register.settings.get` |
| Los cajones, con búsqueda por nombre, filtro de activos y páginas (hasta 100) | ver sesiones | F02, F03 | `cash_register.register.list` |
| Un cajón por su id, activo o no: su nombre (el que dice la confirmación del asistente) | ver sesiones | F02, F03 | `cash_register.register.get` |
| Las sesiones, de la más reciente a la más antigua (o por cuándo se cerraron), con búsqueda por número, filtros (estado, número, cajón, fechas e importes) y páginas | ver sesiones | F03, F09, F12 | `cash_register.session.list` |
| La sesión abierta con su esperado (si quien pregunta puede verlo), si la caja está activada y los cobros fuera de turno (cuántos y su efectivo) | ver sesiones | F04, F10, F12–F15, F17 | `cash_register.session.current` |
| Una sesión (por id o número) con su resumen: ventas por forma de pago, devoluciones, entradas, salidas, lo que apuntan otras apps (propinas), invitaciones, esperado, contado y diferencia | ver sesiones | F11, F13–F16, F18 | `cash_register.session.get` |
| Los movimientos de una sesión (o los cobros fuera de turno), cada venta con el número de su documento, con búsqueda (por concepto, documento o número de venta), filtros y páginas; con el arqueo ciego, a quien no puede ver el esperado, solo los apuntados a mano de la sesión abierta | ver movimientos | F07, F11, F13–F15, F17 | `cash_register.movement.list` |
| Los arqueos de una sesión, con páginas; con el arqueo ciego, a quien no puede ver el esperado, solo los suyos mientras la sesión está abierta | ver arqueos | F06, F07, F09, F11 | `cash_register.count.list` |
| El resumen del cierre de una sesión (la abierta si no se dice) con el efectivo contado: su número, el contado y, si quien pregunta puede verlo, el esperado y la diferencia, y lo que la revisión del turno encuentra abierto; no cierra nada | cerrar | F08, F09 | `cash_register.session.closing_summary` |
| La moneda del negocio, sus decimales y sus billetes y monedas | ver sesiones | F06, F12 | `cash_register.currency.get` |
| La sesión a la que va un recuento, una entrada o salida o un cierre, tal como la busca la acción: la dicha o, si no se dice, la abierta, siempre abierta y sin pasar su corte; lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API; pide lo mismo que esas acciones, cualquiera de sus tres permisos | contar, apuntar o cerrar | F05, F06, F09 | `cash_register.session.find` |
| El cajón en el que se abre un turno, igual: el dicho, entre los activos, o el único activo si no se dice; ninguno si hay varios y no se dice | abrir | F03 | `cash_register.session.drawer` |
| El cajón que se cambia, igual: por su id o su nombre, también uno desactivado | ajustes | F02 | `cash_register.register.find` |

Todas se pueden seguir en vivo.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Guarda los ajustes (solo lo que se manda) | ajustes | F01 | `cash_register.settings.update` |
| Da de alta un cajón | ajustes | F02 | `cash_register.register.create` |
| Cambia el nombre de un cajón o lo desactiva y reactiva | ajustes | F02 | `cash_register.register.update` |
| Abre una sesión con su fondo | abrir | F03, F10 | `cash_register.session.open` |
| Cierra una sesión con el efectivo contado | cerrar | F09 | `cash_register.session.close` |
| Cierra las sesiones olvidadas al corte del día | cerrar | F10 | `cash_register.session.auto_close` |
| Apunta una entrada o una salida (también la que apunta otra app, como Propinas, marcada como suya) | apuntar | F05, F18 | `cash_register.movement.add` |
| Registra un arqueo | contar | F06 | `cash_register.count.add` |
| Imprime el informe X o Z de una sesión en la impresora de recibos; sin una impresora de recibos activa, falla y dice por qué, y la pantalla lo imprime en el dispositivo | ver sesiones | F16 | `cash_register.session.print` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Ajustes guardados | Guardar los ajustes (también el primer guardado sin cambios) | Qué campos cambiaron (ninguno en ese primer guardado) | `cash_register.settings.updated` |
| Cajón nuevo | Dar de alta un cajón | Cuál | `cash_register.register.created` |
| Cajón cambiado | Renombrarlo, desactivarlo o activarlo | Cuál | `cash_register.register.updated` |
| Sesión abierta | Abrir | La sesión, su número, el fondo y quién | `cash_register.session.opened` |
| Sesión cerrada | Cerrar (a mano o sola) | La sesión, su número, esperado, contado, diferencia y si se cerró sola | `cash_register.session.closed` |
| Movimiento apuntado | Apuntar una entrada o una salida | La sesión, el tipo, el importe, el medio y la app que lo apunta (vacía si es a mano) | `cash_register.movement.added` |
| Arqueo registrado | Registrar un arqueo | La sesión, el tipo y el total | `cash_register.count.added` |

### A qué reacciona

A nada: no necesita avisos de nadie. Las líneas de Ventas las lee de Ventas, que es su requisito, en el
momento en que se miran; las pantallas se refrescan con `sale.sale.completed`, `sale.sale.voided` y
`sale.sale.refunded`, y los movimientos, además, con `sale.sale.invoiced` (el documento emitido después del cobro).
La revisión del turno se refresca con lo que cambia las cuentas abiertas de Ventas, las comandas de Cocina y la cola
de Impresión (`PENDING_EVENTS` de `events.py`).

### Lo que necesita de otras apps

- **Ventas** (requisito): los cobros, las anulaciones (la venta anulada y cuándo) y las devoluciones,
  leídos de Ventas; las cuentas abiertas para la revisión del turno.
- **Cocina** (sin requisito; solo si está encendida): las comandas en marcha para la revisión del turno
  (KITCHEN-F31), en la ventana de cierre y en el resumen del cierre del asistente.
- **Impresión** (sin requisito; solo si está encendida): lo que espera o falló en la cola, para la revisión
  del turno (PRINTING-F01), y la cola de recibos para el informe X o Z (PRINTING-F17).
- **Plataforma**: la moneda del negocio y sus decimales (`base.business.get`, la de su país), para los importes,
  el arqueo por billetes y monedas y el informe X o Z.
- **Índices de Ventas para estas lecturas** (hecho, `sale/0005_cash_register_indexes`): parciales en
  `sale_sale(voided_at)` y `sale_refund(created_at)`, para que las lecturas por ventana de tiempo de
  anulaciones y devoluciones no recorran la tabla entera.

### Contrato con Ventas (CASH_REGISTER-F04)

Caja no puede tocar Ventas, y Ventas no requiere Caja (sería un ciclo). El bloqueo de cobrar en
efectivo con la caja cerrada lo hace Ventas así (hecho; probado contra esta app con ventas reales):

1. Antes de cobrar con un medio de tipo efectivo, Ventas llama a la operación
   `cash_register.session.current` por su nombre (`live.operations.get`; CLAUDE.md «Apps»: operaciones
   de otra app por nombre, con su permiso y su app activa), con la sesión de quien cobra.
2. Si la respuesta trae `required: true` y `session: null`, rechaza el cobro con 409
   `sale.cash_register_closed` («La caja está cerrada: abre una sesión de caja para cobrar en
   efectivo.»). Solo el efectivo: tarjeta, transferencia y otros cobran siempre.
3. Si Caja está apagada en el Hub o la llamada falla, Ventas cobra igual (el bloqueo cede antes que
   parar las ventas).
4. La pantalla Vender no se sustituye: el rechazo se lee en el cobro, con un botón que abre encima la
   ventana de apertura de Caja (CASH_REGISTER-F03). Ventas la monta por su nombre, `OpenSessionModal`,
   sin importar Caja; si no llega a cargarse, el botón lleva a **Caja** a abrir la sesión allí.

Lo que dice Ventas de esto está en su WORKBOOK (SALE-F08). Lo que se cobra en efectivo sin turno porque
Caja estaba apagada o no respondió se ve en CASH_REGISTER-F17.

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| Ventas | Saber si puede cobrar en efectivo (F04) | `cash_register.session.current` |
| Propinas | Apuntar lo que entra y sale de propinas (F18) | `cash_register.movement.add` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver sesiones, ajustes, cajones y moneda | sí | sí | sí | sí | `cash_register.view_session` |
| Ver las sesiones de todos (sin él, solo las que abrió o cerró y la abierta) | sí | sí | sí | no | `cash_register.view_all_sessions` |
| Abrir sesión | sí | sí | sí | sí | `cash_register.add_session` |
| Cerrar sesión | sí | sí | sí | sí | `cash_register.close_session` |
| Ver movimientos | sí | sí | sí | sí | `cash_register.view_movement` |
| Apuntar entradas y salidas | sí | sí | sí | sí | `cash_register.add_movement` |
| Ver arqueos | sí | sí | sí | sí | `cash_register.view_count` |
| Registrar arqueos | sí | sí | sí | sí | `cash_register.add_count` |
| Ver el esperado con el arqueo ciego | sí | sí | sí | no | `cash_register.view_expected_totals` |
| Ajustes y cajones | sí | sí | no | no | `cash_register.manage_settings` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).

## Para quien lo mantiene

- Anatomía completa: `apps.py`, `models.py`, `migrations/`, `schemas/`, `queries/`, `services/`,
  `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y un `tests/test_<fichero>.py`
  por fichero, más `tests/test_integration_sale.py` (ventas reales de Ventas) y
  `tests/test_concurrency.py` (sesiones reales en hilos).
- **`requires = ["sale"]`**. Quién abre, cierra o apunta se guarda como el actor del contexto (texto,
  como Ventas), no como clave ajena a Personal: Caja no requiere Personal. La sesión guarda además el usuario de quien
  la abre y de quien la cierra (`opened_by_username`, `closed_by_username`; vacío si no fue una persona: el cierre
  solo, una llave de API), porque el nombre cambia y el usuario no. La migración `0003_session_people` rellena las
  sesiones de antes con la única persona del negocio cuyo nombre, email o usuario es su texto; si no hay ninguna o hay
  varias, se queda vacío y solo la ve quien ve las de todos.
- **Lo suyo o todo** (`queries/ownership.py`): `SESSIONS` declara de quién es una sesión con
  `base.queries.ownership.Owned`: de quien la abrió o la cerró, y la abierta de todos, porque hay una sola por negocio
  y es el cajón en el que se cobra (Ventas la pide con la sesión de quien cobra, F04), se cuenta y se cierra. Quien no
  tiene `cash_register.view_all_sessions` lee y escribe solo en esas (`find_session`, `named_or_open`,
  `session_to_close`, la lista y la sesión actual, con el mismo 404 `cash_register.session_not_found` que una que no
  existe); una llave de API lee como quien la creó (BASE-F125), y quien no tiene a nadie detrás (una automatización,
  la plataforma) alcanza las que le abre su permiso.
  Lo que suma una sesión es todo el cajón: `lines.sale_lines` lee las ventas de todos los que cobraron en ella, y
  `unassigned_window` y `unassigned_totals` miran la última sesión cerrada y cuentan lo de fuera de turno sin mirar de
  quién es; las tres están en la lista cerrada de `tests/test_guardrails_ownership.py` con su motivo.
- **Coste de las invitaciones**: `SessionSummary.total_gifts` y `MovementRow.gift_total` llevan la marca `COSTS`
  (`base.sensitive`): a quien no tiene `base.view_costs` le llegan vacíos por cualquier puerta, y el informe X/Z en papel
  deja fuera la línea de invitaciones (`figures(..., costs=…)`).
- **Modelos**: `Settings` (una fila; sin ella valen los de fábrica), `Register` (cajón; nunca se
  borra), `Session` (número `S-AAMMDD-NNNN`, día de negocio, fondo, esperado, contado y diferencia
  congelados al cerrar, cerrada sola), `SessionCounter` (uno por día de negocio), `Movement` (líneas:
  entradas y salidas a mano y, al cerrar, la copia de las líneas de Ventas del turno) y `Count`
  (arqueo con su desglose). Importes en céntimos, enteros y nunca negativos: el signo sale del tipo.
- **Las líneas de Ventas se leen, no se escuchan**. Las de la sesión abierta salen de los modelos de
  Ventas en el momento de mirar: cobros (`SalePayment` de las ventas cobradas desde la apertura),
  anulaciones (`SalePayment` de las ventas anuladas desde la apertura) y devoluciones
  (`RefundPayment` de las devoluciones desde la apertura). Al cerrar, esas líneas se copian en
  `Movement` (con su clave de origen, única por tipo: un pago de venta se copia una vez como venta y
  una como anulación; un pago de devolución, una vez) y la sesión cerrada solo lee sus copias: un
  turno cerrado nunca cambia. Así no depende del relay del outbox (que reparte el worker,
  `base/relay.py`: Caja no declara `REACTIONS`) y no pierde nada si un aviso no llega.
  Si una línea ya está copiada se mira por su origen (`sale_payment_id`,
  `refund_payment_id`, `sale_id`: los índices únicos parciales de `Movement`). Lo que no cayó en ninguna
  sesión (`queries.unassigned_window`: con la caja cerrada, lo de después del corte de una sesión
  olvidada, o las rezagadas confirmadas mientras se cerraba la anterior) sale en `session.current`,
  contado con agregados SQL (sin listar), y en `movement.list` con `unassigned`. Una sesión abierta
  pasada su corte lee y congela solo hasta el corte, y no admite escrituras (409
  `cash_register.session_auto_close_due`).
- **Esperado** = fondo + efectivo de ventas y entradas − efectivo de salidas, devoluciones y
  anulaciones. Solo el tipo `cash` del medio de pago cuenta, nunca su nombre traducido. Al cerrar se
  congela en `expected_balance` con `closing_balance` y `difference`; las lecturas de una sesión
  cerrada enseñan esas cifras y no recalculan.
- **Arqueo ciego**: con el ajuste encendido, a quien no tiene `cash_register.view_expected_totals` una
  sesión abierta no le enseña su esperado en ninguna lectura (lista, sesión abierta, detalle), ni
  ningún total que lo sume (ventas, devoluciones, entradas, salidas, invitaciones: vacíos), y su lista
  de movimientos solo trae los apuntados a mano. De los arqueos de esa sesión solo le llegan los suyos
  (`visible_counts` de `queries/counts.py`), ni contados en el total de la lista: el total o el desglose de otro es el
  esperado cuando el cajón cuadra. Son suyos por `counted_by_username`, el usuario de quien contó (el de quien creó la
  llave, si contó una llave de API), no por el nombre, que se repite y cambia; un arqueo de antes de guardarlo no es de
  nadie. `tests/test_blind_count.py` recorre todas las consultas de Caja: una nueva se añade a su lista y no puede dar
  el esperado ni el arqueo de otro. La regla del saldo negativo usa el esperado real.
- **Numeración**: `SessionCounter` por día de negocio (en su zona) con `UPDATE … RETURNING`
  en la transacción de la apertura: una apertura rechazada no gasta número y un cambio de zona sigue la cuenta de
  ese día, nunca repite número. Nunca secuencias.
- **Concurrencia**: una sola sesión abierta por negocio, con un índice único parcial
  (`status = 'open'`): dos aperturas a la vez abren una y la otra recibe 409
  `cash_register.session_already_open`. Cerrar, apuntar y contar bloquean la fila de la sesión
  (`select_for_update`): dos cierres a la vez cierran uno y el otro recibe 409
  `cash_register.session_not_open`; un movimiento no entra en una sesión que se está cerrando.
- **Un reintento no apunta dos veces** (F05, F06): la ventana manda con el movimiento o el arqueo la clave de su
  intento (`attempt_key`, `base/attempts.py`) y el reintento lleva la misma. El movimiento y el arqueo guardan la clave,
  única, y la huella de lo que se mandó; con la misma clave y lo mismo se contesta el que ya se apuntó, antes de mirar
  la sesión o el saldo, y con otra cosa, 409 `cash_register.attempt_key_reused`. Tres a la vez apuntan uno.
  `tests/test_attempts.py` recorre todas las escrituras de Caja: mandada dos veces, ninguna guarda nada nuevo, y una
  escritura nueva sin su sitio en esa prueba la hace fallar. El informe impreso es la excepción a propósito: pedirlo
  otra vez saca otra copia.
- **Cierre automático**: `cash_register.session.auto_close` cierra, si el ajuste está encendido, cada
  sesión abierta antes del último corte (hora del ajuste en la zona del negocio), con `closed_at` = el
  corte, sin recuento, `auto_closed` y sin persona; copia solo las líneas de antes del corte. Lo
  declara `apps.py` como tarea programada por demanda (`*/5 * * * *`, `collapse`), que corre el worker
  (`base/scheduler.py`): su `pending`, `cash_register.session.next_auto_close`
  (`queries/scheduled_pending.py`), dice el primer corte posterior a la apertura de la sesión abierta más antigua
  (`queries/auto_close.py::next_cut_off`), o nada sin sesión abierta o con el ajuste apagado; entonces la tarea no
  tiene próxima hora y el worker no entra en el negocio por ella. Lo que cambia esa hora graba su evento, cuyo aviso
  trae la visita que la rehace: abrir (`cash_register.session.opened`), cerrar (`cash_register.session.closed`) y
  los ajustes (`cash_register.settings.updated`). `session.open` lo aplica antes de abrir.
- **Importes escritos** (hub#1160): las cuatro ventanas que reciben un importe (abrir, movimiento, arqueo sin
  desglose y cierre) usan el `MoneyInput` de `@erplora/ui/components` y leen con su `parseMoney`, en la moneda del
  negocio (el arqueo, en la de `cash_register.currency.get`), como cada precio del Hub. Los filtros de importe de la
  lista (`lib/sessionFilters.ts`) leen con el lector común de las listas (hub#1196: `filterCents` y
  `amountFilterErrors` de `base/frontend/lib/money.ts`; solo la diferencia, `SIGNED`, admite el signo) y
  `pages/SessionsPage.test.ts` corre la tabla de textos de `base/frontend/__tests__/amount-filter.ts`. El lector
  propio de la Caja (`readMoney`) ya no existe: `frontend/money-fields.test.ts` impide que vuelva.
- **Millares**: los importes agrupan los millares también con cuatro cifras («1.234,56 €»; `formatMoney` de
  `@erplora/ui/components`, con `useGrouping: 'always'`, porque el CLDR del español espera a cinco: hub#653). Un
  billete o moneda (`formatFace`) se escribe con la misma regla y sin decimales si es entero («5.000 Ft»).
- **Monedas**: la del negocio es la de su país, que da `base.business.get` desde el registro de este hub,
  y en el hub propio de ERPlora (sin negocio en erplora.com: `create_platform_hub` le da su fila del registro y su BD,
  con todas las apps activas), la del
  país de su emisor (`PLATFORM_ISSUER_COUNTRY`). En el servidor, `business_currency` de Ventas (`apps.sale.queries.business`,
  la misma con la que nace cada venta; leída como la plataforma: una API key solo tiene el permiso de su operación);
  en pantalla, `useBusinessMoney()` de `base`. Los decimales, de `babel` (los del servidor, nunca los de Intl: Intl le
  da 0 al forinto y Babel 2). Cada venta guarda su moneda al nacer (`Sale.currency`, hub#286). Caja copia el `amount`
  de cada cobro, anulación y devolución sin leer `Sale.currency`, y lo suma y lo pinta en la del negocio, que es la de
  cada venta: el país, y con él la moneda, no cambia desde que el negocio puede vender (`hubs.country_locked` del
  SaaS). Solo una venta de antes de hub#286 en un negocio sin euro guarda `EUR` y
  sale con el símbolo del negocio. Los billetes y monedas de 18 monedas viven en `queries.DENOMINATIONS`.
  El total de un arqueo lo suma el servidor; un billete o moneda de otra moneda es 422.
- **Zona horaria**: el corte del cierre automático, la hora que dice su aviso, el día de negocio y el número de sesión
  son del reloj del negocio (`base.business.business_zone`, hub#771).
- **Inicio**: `setup` y `widgets` de `apps.py` (sin `bell`). El paso `cash_register.drawer` lee `updated_at` de
  `cash_register.settings.get` (orden 90, no `required`, permiso `cash_register.manage_settings`, refresco por
  `cash_register.settings.updated`): los de fábrica valen sin fila, así que lo que dice «el negocio ya decidió» es haberlos guardado una vez (Square,
  Shopify POS, Toast, Lightspeed, Odoo, Loyverse: la caja se configura encendiéndola y guardando; Business
  Central da por hecha una guía al ejecutarla). Por eso el primer guardado avisa aunque no cambie nada y la
  tarjeta deja «Guardar» encendido mientras `updated_at` está vacío. Los dos paneles leen
  `cash_register.session.list` con `events.SESSION_EVENTS`, las mismas que la re-ejecutan en `live.py`: el
  esperado (`kpi`, `status=open`, `limit` 1, `expected_balance`; `session.current` lo anida y un `kpi` lee
  campos de la primera fila) con `cash_register.view_expected_totals`, y los descuadres (`bar-list`, los
  mismos parámetros que la tarjeta de **Caja**, `number` y `difference`) con `cash_register.view_session`. Ningún panel fija moneda, escala, idioma ni categoría; el `kpi` no repite
  su nombre en `options.label` (gh:hub#1105).
- **Administrador de Django con CRUD completo** (PLAN §17), solo en `hubs.erplora.com`; ids
  y fechas de solo lectura. Lo que guarda no pasa por las operaciones ni deja aviso.
- **Quién actúa** (abre, cierra, cuenta, apunta un movimiento, da de alta un cajón o cambia los ajustes) se guarda
  como lo lee un compañero, no como el identificador interno del usuario: `actor` (`queries/people.py`) nombra con
  `actor_name` de `base.queries.people`, la misma pieza que Mesas y Cocina: el nombre de Mi perfil o
  el de la cuenta o, sin ninguno, lo que va antes de la @ de su correo, porque el correo de un compañero solo llega a
  quien ve el contacto del equipo (BASE-F119). Lo guardado antes con un correo lo limpió una vez la migración
  `0004_actors_without_address`, en la base de datos de cada negocio. Las líneas que escribe Ventas (cobro, anulación
  y devolución, también sus copias al cerrar la sesión) guardan el usuario de la cuenta, como Ventas: la lista de
  movimientos las nombra al leerlas con `team_names` de `base.queries.people`, como el equipo conoce hoy a esa persona,
  en la sesión abierta, en la cerrada y en «Cobros fuera de turno». Lo que no hizo una persona se guarda con la marca de
  quien lo hizo (`system`, `flow_run:<id>`, `copy_recovery:<id>`) y sale con ella en la API, acompañada de un booleano
  que lo dice (`by_platform`, `opened_by_platform`, `closed_by_platform`: `says_platform` de `base/who_acted.py`); la
  pantalla lo escribe con `whoDidIt` (`base/frontend/lib/who-acted.ts`) y el papel con `name_on_paper`.
- **Asistente**: cada operación declara `ai` (descripción; en las escrituras, `risk`: `high` en abrir,
  cerrar, cerrar sola, apuntar y contar; y sus `asks`, 2–3 frases en `en` y `es` como las diría quien
  la usa: Caja está en `LIVE_ASSISTANT_ASKS_REQUIRED`, `live.E020`, hub#1087) y cada campo de
  `schemas/` su `description`. `tests/test_assistant_asks.py` comprueba con las frases reales de la QA
  del asistente (hub#1087) que cada una llega a su herramienta y, si nombra «el turno abierto», también
  a `session.current`, que da su número; para el Hub, «arqueo», «recuento» y «conteo» son el arqueo
  (`count`), «moneda» o «divisa», la del negocio (`currency`), y «una entrada», «una salida» o «un
  movimiento» (también tras «otra» u «otro»), un movimiento de caja (`movement`, F05) (`assistant_synonyms`, en
  `apps.py`). Van como frase y no como palabra suelta: «entrada» suelta comparte raíz con «entre» y «entra», y
  «salida» suelta es también un fichaje o un plato que sale del pase. Varios movimientos dichos por su número
  antes del importe también lo son: de dos a cinco, en letra o en cifra, delante de «entradas de», «salidas de» o
  «movimientos de» («apúntame dos entradas de 20 € en el turno», «anota 2 salidas de 10 €») y, en inglés, de
  «entries of» («two entries of 20 €»). Siempre con su «de» u «of»: «vende dos entradas para el concierto», «apunta
  dos entradas en la lista de espera» o «add two entries to the waitlist» no son movimientos, y la prueba negativa
  `OTHER_COUNTED` cae si alguien mete la frase sin él o «entradas» o «entries» sueltas. «Las cajas de la» barra
  o tienda son sus cajas (`register`): Inventario lee «cajas de» como mercancía («5 cajas de leche») y, sin la frase de Caja, «¿qué cajas
  de la tienda hay dadas de alta?» dejaría la lista de cajas fuera de las 10 primeras. La tarjeta de
  confirmación nombra cada dato por el `title` de su esquema (`gettext_noop`, con su `es` en el catálogo:
  «Cajón» para `register_name`, «Efectivo contado», «Notas de cierre») o, si no lo tiene, por el
  `verbose_name` de su campo en el modelo; un dato sin ninguno sale con el nombre técnico y lo para
  `tests/test_integration_assistant.py` (`test_i18n.py` exige el `es` de cada `title`, también el de los
  datos que enseña una vista previa).
- **Lo que apunta otra app** (F18): `cash_register.movement.add` admite `app`, el nombre de registro de la app que
  apunta la línea como suya (Propinas, `tip`), que se guarda en `Movement.app`; Caja no la conoce ni la tiene en
  `requires`. `queries/app_lines.py` agrupa esas líneas por app y las nombra con el nombre de la app en el idioma de
  quien lee (`base.system.app_name`): lo que entra, por forma de pago; lo que sale con tarjeta u otra forma de pago,
  restado de su línea (ningún cajón paga con tarjeta); lo que sale en efectivo, «Pago de …». No cuentan en
  «Entradas» ni en «Salidas», y el esperado es el de siempre (solo el efectivo). Las pantallas no calculan nada:
  el resumen del detalle, su papel y la ventana de cierre pintan `summary.app_lines` tal como llegan
  (`appLineItems` de `frontend/lib/summary.ts`, con `FigureList.vue`), y cada fila de `cash_register.movement.list`
  trae `app_name`, el nombre de la app en el idioma de quien lee, que la tabla enseña como su tipo. Los tipos de
  `app`, `app_name` y `app_lines` están en `frontend/generated/operation-types/cash_register.ts`.
- **El cierre por el asistente** (F09; PLAN §30): la
  descripción de `session.close` le pide leer antes `session.closing_summary` con el mismo contado,
  decir su resumen y cerrar nombrando la sesión por el número que dio (así nunca cierra otra que se
  abriera entre medias). Esa consulta valida como el cierre (sesión abierta y sin pasar su corte;
  recuento obligatorio: 409 `cash_register.closing_balance_required`), aplica el arqueo ciego (esperado y
  diferencia vacíos) y lee la revisión del turno de Ventas (`sale.order.list`), Cocina
  (`kitchen.ticket.board`) e Impresión (`printing.job.summary`) por su nombre, con el permiso de quien
  pregunta: una app que no está encendida no tiene nada pendiente y una lectura rechazada deja la revisión
  incompleta. La ventana de cierre sigue en vivo esta misma consulta para su revisión del turno: nunca el tablero
  entero de Cocina, que con muchas comandas no cabe en una respuesta en vivo. Su nombre no lleva el verbo de una acción (`close_…`): la plataforma nombra la acción de cada
  recibo por su verbo y una lectura no puede decir «Hecho: Cerrar». La confirmación es la tarjeta de riesgo
  alto de la plataforma (escribir la palabra, que el servidor vuelve a comprobar), con su bloque «Lo que va
  a pasar» (BASE-F98): `session.close` declara en su `ai` el `preview` `session.closing_summary` con
  `number`, `register_name`, `expected_balance` y `difference`, que la plataforma lee como la persona
  (sus permisos, su negocio) con lo que el cierre envía. Lo que el arqueo ciego deja vacío no sale, y si la
  lectura no se puede hacer (recuento obligatorio sin contado: 409) no sale la tarjeta. Cada dato se
  nombra por el `title` de `ClosingSummaryOut` («Sesión», «Cajón», «Esperado en el cajón»; la diferencia,
  por el `verbose_name` del modelo) y los importes, que dicen «in cents», salen como dinero.
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): el número de una sesión
  (`session`) y el nombre de un cajón (`register_name`) llevan la marca que los lee como los buscará la escritura
  (los `A_*_SAID` de `schemas/fields.py`): la sesión de un recuento, una entrada o salida y un cierre, con
  `cash_register.session.find` (`session_to_close`); la de un informe, con `cash_register.session.get`
  (`find_session`); el cajón de una apertura, con `cash_register.session.drawer` (`register_to_open`), y el de un
  cambio, con `cash_register.register.find` (`find_register`). Las tres de `queries/said.py` son consultas
  internas, sin herramienta ni ruta, y cada una pide lo que piden las escrituras que comprueba, nunca «ver
  sesiones», que esas escrituras no piden: `session.find`, cualquiera de contar, apuntar o cerrar (`require_any` de
  `base/permissions.py`, comprobado dentro: sin un permiso fijo no sale en el catálogo de Automatizaciones);
  `session.drawer`, abrir, y `register.find`, ajustes, con su nombre en ese catálogo (`tests/test_said.py`). Cada
  escritura declara
  `check` con esa misma lectura: antes de la tarjeta, el turno busca lo dicho como lo hará la escritura, lo que
  no encuentra vuelve al modelo y la huella de la tarjeta lleva el id encontrado, también el del turno abierto
  cuando no se dice la sesión (`tests/test_assistant_said_records.py`). Junto al id por el que la escritura toma su
  registro, la tarjeta no lee ni enseña las palabras (`unless`). Los dos buscadores son exactos (el número entero;
  el nombre entero, sin distinguir mayúsculas) y nunca hay dos iguales, así que unas palabras no valen para varios.

### Lo que la ventana de ayuda no enseña

La ayuda del Hub publica el primer apartado, el resumen de cada pantalla (lo que va antes de su primer `####`) y, de
cada flujo hecho con pantalla, su título, sus pasos y «Si falla», sin nombres de código, incidencias ni ids de flujo
(`tests/test_help_workbooks.py`). Lo que esas partes dejaron de decir, y quien mantiene Caja necesita:

- El número de sesión es `S-AAMMDD-NNNN`: el día de negocio en la zona horaria del negocio y un correlativo de ese
  día.
- Los importes de la ventana (fondo, movimiento, total contado a mano y efectivo contado) se leen como un precio del
  resto del Hub (hub#1160): CASH_REGISTER-F03 lo describe y F05, F06 y F09 lo reutilizan.
- El aviso que el servidor pone bajo un campo se quita al cambiar ese campo, y el de otro campo se queda (hub#1470;
  CASH_REGISTER-F02, F03 y F05).
- Sin la moneda del negocio, los botones de abrir, apuntar y cerrar esperan en gris y la ventana ofrece «Reintentar»
  (hub#938; CASH_REGISTER-F03, F05 y F09).
- El arqueo ciego oculta el esperado como Square y Lightspeed en su cierre ciego (CASH_REGISTER-F07).
- Lo que la ayuda llama «Cobros fuera de turno» es CASH_REGISTER-F17, y el tique que sigue emitido tras anular una
  venta, SALE-F30.

### Lo que NO hace, a propósito

- No cobra ni factura: Ventas, Facturación y VeriFactu.
- No abre el cajón físico: Impresión. El informe X o Z lo imprime Impresión, en su cola de recibos (sin
  Impresión o sin impresora de recibos, el diálogo del navegador).
- No lleva varios cajones abiertos a la vez: una sesión por negocio, aunque haya varios cajones dados de
  alta (el índice único parcial de `Session`). Una sesión por cajón, para dos cajas cobrando a la vez, queda
  fuera de esta versión: el negocio del norte (una peluquería o un restaurante con una sola caja) no la
  necesita, y cambiarla toca a Ventas (F04 pregunta por «la» sesión abierta).
- No reabre turnos ni edita o borra movimientos o arqueos: se corrige con otro movimiento.
- No gestiona propinas: son de la app Propinas (`tip`), que apunta en la sesión abierta lo que entra y sale de
  ellas (F18). Tampoco gestiona banco ni caja fuerte más allá de una salida de efectivo.
- No pide aprobación ni nota obligatoria cuando la diferencia pasa de un umbral. Toast y Lightspeed lo
  ofrecen como opción, no de fábrica; si llega, será una política del dueño (ADR-0476: el número y la
  consecuencia los pone él) sobre el cierre de F09.
- No abre el cajón sin venta («no-sale»). El cajón físico lo abre Impresión (PRINTING-F13, al cobrar);
  abrirlo sin venta, con su permiso y su rastro en la sesión, queda fuera de esta versión.
