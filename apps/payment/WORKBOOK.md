# Workbook — Pagos (app)
Prefijo: PAYMENT
Alcance MVP: fuera del MVP (en la tienda; no viene en ninguna plantilla)
Estado de la app: completa (2026-10-23); sus avisos arrancan las automatizaciones (PAYMENT-F07)

> Manual de usuario y especificación de la app `payment`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Pagos apunta el dinero que sale del negocio: lo que se paga a un proveedor, una transferencia o un reembolso que no
es de una venta. Cada pago lleva su referencia y pasa de borrador a aprobado, enviado y completado, o se cancela con
su motivo, y guarda quién lo apuntó, quién lo aprobó y cuándo pasó cada paso. No mueve dinero ni habla con el banco:
cada paso lo marcas tú cuando ya ha pasado.

### En detalle

Pagos registra el **dinero que sale** del negocio: lo que se paga a un proveedor, una transferencia,
un reembolso que no es de una venta. Cada pago lleva su referencia propia (`PAY-AAAAMMDD-NNNN`) y
pasa por una escalera de estados — **Borrador**, **Aprobado**, **Enviado**, **Completado** — o se
**Cancela** —, y guarda quién lo apuntó, quién lo aprobó y cuándo pasó cada paso.

Es lo contrario del cobro del TPV. Un **método de pago** de esta app es **desde dónde paga el
negocio** (su cuenta del banco, su tarjeta de empresa, el efectivo del cajón), no cómo paga el
cliente: las formas de cobro del TPV (Efectivo, Tarjeta…) son de **Ventas** y no tienen nada que ver
con estas. **Pagos no mueve dinero**: no habla con ningún banco, no genera ficheros SEPA ni ejecuta
transferencias; «Enviado» y «Completado» los marca una persona cuando el banco ya lo ha hecho.

Quién la usa:

- El **empleado** no abre Pagos (por su dirección, «Sin acceso» (BASE-F118)).
- El **responsable**, el **administrador** y el **propietario**: además registran pagos, los marcan
  como enviados y completados, los aprueban y los cancelan, y gestionan los métodos de pago.
- El **asistente** (por voz o por texto, con la sesión de quien habla) hace lo mismo. Antes de una
  acción pide confirmar con su tarjeta (BASE-F97), que nombra cada registro como lo nombran las
  pantallas, nunca por su identificador: el pago por su referencia («Pago: PAY-20261014-0003»), como
  «Cancelar pago — PAY-20261014-0003», y el método por su nombre («Método: Cuenta BBVA»), como
  «Editando método — Cuenta BBVA». Lo que quien pregunta no puede ver, o lo que ya no existe, no sale.

## Referencia adoptada

- **Las formas de cobro del TPV son ajustes de la caja; pagar a proveedores es otra pieza** (cuentas a
  pagar): Odoo separa los métodos de pago del TPV (Point of Sale → Configuración) del registro de pagos
  a proveedor con su diario de banco o caja; Square, Lightspeed y WooCommerce configuran sus formas de
  cobro en los ajustes del cobro, y pagar facturas de proveedor es un producto aparte (Toast con
  xtraCHEF Bill Pay, Shopify con Shopify Bill Pay, Holded con su cuenta Wallet). Por eso Pagos no
  toca los métodos de cobro de Ventas y Ventas no depende de Pagos.
- **Aprobación por estados, con la separación por permisos** (Odoo, Business Central con su diario de
  pagos y sus flujos de aprobación; xtraCHEF solo deja pagar facturas aprobadas). Se copia la escalera y
  la separación de permisos (registrar ≠ aprobar); no hay conciliación bancaria ni remesas. **Quien
  tiene los dos permisos puede aprobar lo que registró**, como en QuickBooks (una factura que crea su
  propio aprobador queda aprobada:
  https://quickbooks.intuit.com/learn-support/en-us/help-article/manage-workflows/set-use-bill-approval-and-payment-release-workflows/L1IOLL9hv_US_en_US);
  Odoo no trae aprobación de pagos de serie (la dan módulos aparte, por grupos). Bloquearlo dejaría sin
  poder pagar al negocio de una sola persona. Lo que sí queda siempre es el rastro: quién registró,
  quién aprobó y cuándo pasó cada paso.
- **Un método o una forma de pago no se borra: se desactiva** (Lightspeed: las formas integradas no se
  borran, se desactivan; Square: se pasan a «desactivadas» y se recuperan). Los pagos que lo usaron lo
  conservan.

Investigación y enlaces en «Para quien lo mantiene · Decisión: Pagos no es Ventas».

## Antes de empezar

1. Pagos no viene encendida con ningún tipo de negocio: se enciende desde la tienda de apps. No
   enciende ninguna otra app ni la necesita: se puede encender y apagar sola.
2. Al encenderla **no hay ningún método de pago**. Entra en **Pagos → Métodos** y crea al menos uno
   (PAYMENT-F01), por ejemplo «Cuenta BBVA» (Transferencia) o «Caja» (Efectivo).
3. La moneda de los pagos es la del país del negocio, la que dice «Ajustes › Negocio» (en España, euros;
   en Polonia, złoty). Un pago ya registrado conserva la suya.

## Pantallas

Pagos se abre desde el menú **Pagos** y tiene dos pestañas: **Pagos** y **Métodos**. Lo que una
persona no puede hacer no aparece, y la app lo rechaza aunque lo intente por la API o por el
asistente.

### Pagos

Título «Pagos salientes». La tabla de los pagos, con su referencia, fecha, beneficiario, importe y estado, el más
reciente arriba; se busca por la referencia, el beneficiario o la factura del proveedor, y el embudo de la barra
filtra por fecha, importe y estado. Cada fila ofrece el paso que le toca: **Aprobar**, **Marcar como enviado** o
**Marcar como completado**, y **Cancelar pago** mientras no esté terminado. **Nuevo pago** abre el formulario para
registrar uno.

#### Tabla de pagos

Una tabla con las columnas **Referencia**, **Fecha**, **Beneficiario**,
**Importe** y **Estado** (y **Método**, que espera al abrir la fila hasta que se pone en la tabla con el selector de
columnas). Buscador
«Buscar referencia…» (busca también en la referencia de la factura del proveedor),
filtros por columna tras el embudo de la barra — referencia y beneficiario por un trozo del texto, la fecha
«desde / hasta», el importe «desde / hasta» en la moneda del negocio, el estado por lista; se aplican con «Aplicar» y el
embudo cuenta los que están en uso —, orden por columna y 50 filas por página. Es la misma tabla en el teléfono: si no
cabe, salen primero la fecha y el beneficiario, y lo último, el estado y el importe; lo que sale espera al abrir la fila. Va ordenada por la **fecha del pago**, la más reciente arriba (no por la de alta).

Cada fila ofrece la acción que le toca, con el nombre de lo que hace: **Aprobar** (Borrador),
**Marcar como enviado** (Aprobado) o **Marcar como completado** (Enviado), y **Cancelar pago**
mientras no esté completado ni cancelado. Un pago completado o cancelado no ofrece ninguna. Un pago
cancelado enseña su motivo debajo del estado; uno aprobado (y después enviado o completado), quién lo
aprobó («Aprobado por …»). Mientras una acción de fila trabaja, su botón gira y un segundo toque no
hace nada.

#### Nuevo pago

El botón **Nuevo pago** abre el formulario «Nuevo pago»: **Método**, **Fecha** (viene la de hoy),
**Importe** (dice la moneda del negocio: «Importe (EUR)», «Importe (PLN)»), **Beneficiario**,
**Concepto** y, si se quieren, **IBAN del beneficiario** y **Factura del proveedor** (su número).

### Métodos

Los métodos son desde dónde paga el negocio: su cuenta del banco, su tarjeta de empresa o el efectivo del cajón.
Una tabla con su nombre, su tipo, la cuenta (tapada salvo los últimos cuatro caracteres) y si está activo.
**Nuevo método** crea uno, una fila abre su ficha para cambiarlo y cada fila ofrece **Desactivar** o **Activar**.

#### Tabla de métodos

Una tabla con **Nombre**, **Tipo** (Efectivo, Transferencia, Tarjeta, SEPA, Cheque u Otro),
**Cuenta** (la referencia de la cuenta bancaria, tapada salvo los últimos cuatro caracteres: un IBAN
sale como `ES** **** **** **** **** 1332`; entera al editar el método) y **Estado** (Activo o
Desactivado). Buscador
«Buscar método…», filtros de tipo y estado, 50 filas por página, ordenada por nombre. **Nuevo
método** abre el formulario; una fila (o su **Editar**) abre «Editando método — {nombre}»; cada fila
ofrece **Desactivar** o **Activar**.
Un método se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono lo
cierra y deja la lista como estaba.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado. |
| Vacío | «Sin pagos.» o «Sin métodos de pago.»; con búsqueda o filtro, «Sin resultados». |
| Error | El aviso de la tabla con «Reintentar». Un rechazo del formulario sale dentro del formulario, cada motivo debajo de su campo, sin perder lo tecleado, y cada campo rechazado pierde su motivo en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888); el de una acción de fila, en un aviso que flota y se va solo, sin mover la tabla. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está activa en este negocio». |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

Importes y fechas salen con el formato del idioma de quien mira; el importe, en la moneda del pago.

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); la cuenta completa que se lee al editar un método no cuenta como cambio.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| PAYMENT-F01 | Crear un método de pago | hecho |
| PAYMENT-F02 | Registrar un pago | hecho |
| PAYMENT-F03 | Aprobar un pago | hecho |
| PAYMENT-F04 | Marcar un pago como enviado y como completado | hecho |
| PAYMENT-F05 | Cancelar un pago | hecho |
| PAYMENT-F06 | Buscar y revisar los pagos | hecho |
| PAYMENT-F07 | Avisar de un pago completado | hecho |
| PAYMENT-F08 | Editar, desactivar y reactivar un método de pago | hecho |

### PAYMENT-F01 Crear un método de pago
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Métodos
Pasos:
1. En **Métodos** pulsa **Nuevo método**.
2. Escribe el **Nombre**, elige el **Tipo** (viene **Transferencia**) y, si quiere, la **Cuenta** (la
   referencia de la cuenta del banco, por ejemplo los últimos dígitos del IBAN).
3. Pulsa **Crear método**: el formulario se cierra y el método sale en la tabla como **Activo**.
4. Desde ese momento se puede elegir en el **Método** de «Nuevo pago».
Entra: nombre, tipo y cuenta, de la persona.
Sale: un método activo (`payment.method.created`).
Si falla: dentro del formulario, debajo de su campo: un nombre vacío; un nombre que ya tiene otro
método, sin distinguir mayúsculas («Ya hay un método de pago con ese nombre. Elige otro nombre.»); un
tipo fuera de la lista. Lo tecleado se conserva. Sin ningún método activo, «Nuevo pago» avisa
«Todavía no hay métodos de pago activos. Crea uno en Métodos antes de registrar un pago.».
Implicados: FLOW-F11, FLOW-F21

### PAYMENT-F02 Registrar un pago
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pagos
Pasos:
1. En **Pagos** pulsa **Nuevo pago**.
2. Elige el **Método** (solo salen los activos), deja la **Fecha** de hoy o pon otra, escribe el
   **Importe** en la moneda del negocio, como lo escribiría a mano (12,50; 1.250,00; 12,50 €; en
   Polonia, 12,50 zł), el **Beneficiario** y, si quiere,
   el **Concepto**, el **IBAN del beneficiario** y la **Factura del proveedor**.
3. Pulsa **Registrar pago**.
4. El formulario se cierra y el pago sale en la lista como **Borrador**, con su referencia. La lista
   va por la fecha del pago: uno con una fecha antigua no sale arriba.
5. Si se corta la conexión y vuelves a pulsar **Registrar pago** en el mismo formulario, el pago se
   registra una sola vez.
Entra: los datos del formulario; la moneda del negocio, la de su país (un pago que no dice su moneda se
registra en ella, también por el asistente o la API). Mientras la app no sabe todavía la moneda del
negocio, el campo dice «Importe» y «Registrar pago» espera; salir del importe lo deja como se escribió,
sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella (hub#945). Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Registrar pago» se enciende (hub#938).
Por el asistente o la API, el método se dice
por su id o por su nombre, el importe va en la unidad menor de la moneda (céntimos en euros) y, si se
quiere, una clave del intento: repetir la misma llamada con la misma clave responde el pago ya registrado
en vez de registrar otro. La tarjeta del asistente dice en su línea a quién se paga, la factura del
proveedor y el importe, estos dos con su nombre («Crear en Pagos: Pescados QA · Factura del proveedor: F-2611 ·
Importe: 180,00 €»); sin factura, el método del que sale va detrás del importe («Pescados QA · Importe: 180,00 € ·
Método: Cuenta BBVA»), y los demás datos siguen, cada uno una vez.
El método sale tal como lo encuentra el pago, aunque se dijera con otras palabras («Cuenta BBVA» cuando se
dijo «el del BBVA»).
Sale: un pago en borrador con referencia `PAY-AAAAMMDD-NNNN` — la fecha es la del día del negocio en
que se registra, no la del pago; el número cuenta por día y nunca se repite — y el aviso
`payment.payment.created` (lleva la referencia, el beneficiario, el importe y la moneda).
Si falla: nada se guarda y no se gasta número. Dentro del formulario, debajo de su campo: un importe
vacío, 0 o negativo («El importe de un pago tiene que ser mayor que 0.»), uno que no es una cifra
(«Esto no es un importe. Escribe una cifra, por ejemplo 12,50.»; también un importe con el símbolo de
otra moneda, como 13,50 € en un negocio de Polonia) o que se lee de dos maneras («1.250»
puede ser 1.250 € o 1,25 €: hay que escribir los decimales); un beneficiario vacío; un IBAN que no es
válido («Ese IBAN no es válido: revisa el país, los dígitos de control y la longitud.»); un método
que no existe («Ese método de pago no existe en este negocio.») o desactivado («Ese método de pago
está desactivado: elige uno activo.»). Por el asistente, un nombre de método que encaja con varios
dice cuáles («“Caja” encaja con varios métodos de pago: …»); ese, uno que no existe o uno desactivado no
sacan tarjeta: el asistente lo oye y pregunta. Una clave de intento que ya registró
otro pago se rechaza («Esa clave de intento ya registró otro pago. Crea una clave nueva para cada
pago.») y no se guarda nada.
Implicados: FLOW-F11, FLOW-F21

### PAYMENT-F03 Aprobar un pago
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pagos
Pasos:
1. En la fila de un pago en **Borrador**, pulsa **Aprobar**.
2. La fila pasa a **Aprobado**.
Entra: el pago (por el asistente, por su referencia). Por el asistente, la tarjeta dice la referencia entera del pago
que encuentra, buscada como la busca la acción («PAY-20261014-0002» cuando se dijo «pay-20261014-0002»); una referencia
que no es la de ningún pago, o solo un trozo de ella («0002»), no saca tarjeta: el asistente lo oye y pregunta cuál. El
«sí» vale solo para el pago que enseñó la tarjeta. Quien aprueba pagos sin poder verlos también recibe la tarjeta.
Sale: el estado, quién lo aprobó y cuándo (la fila lo enseña: «Aprobado por …»); el aviso
`payment.payment.approved`.
Si falla: quien solo registra pagos (sin permiso de aprobar) no ve la acción y la app lo rechaza.
Aprobar un pago que ya no está en borrador no cambia nada, no avisa a nadie y dice por qué («Solo se
puede aprobar un pago en borrador; este está Aprobado.»), en un aviso que flota.
Implicados: FLOW-F21

### PAYMENT-F04 Marcar un pago como enviado y como completado
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pagos
Pasos:
1. En la fila de un pago **Aprobado**, pulsa **Marcar como enviado**: pasa a **Enviado**.
2. Cuando el banco o el proveedor ya lo ha recibido, pulsa **Marcar como completado**: pasa a
   **Completado**.
Entra: el pago (por el asistente, por su referencia: la tarjeta lo nombra como en PAYMENT-F03, también para quien
registra pagos sin poder verlos).
Sale: el estado; los avisos `payment.payment.sent` y `payment.payment.completed`. No se mueve dinero
ni se habla con ningún banco.
Si falla: cada paso exige el anterior; saltarse uno no cambia nada, no avisa y dice por qué («Solo se
puede marcar como enviado un pago aprobado; este está Borrador.», «Solo se puede marcar como
completado un pago enviado; …»). Un pago completado o cancelado no ofrece más acciones.
Implicados: FLOW-F21

### PAYMENT-F05 Cancelar un pago
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pagos
Pasos:
1. En la fila de un pago que no está completado ni cancelado, pulsa **Cancelar pago**.
2. Escribe el **Motivo de cancelación** en el formulario que sale y pulsa **Cancelar pago**.
3. La fila pasa a **Cancelado** y enseña el motivo debajo del estado.
Entra: el pago y el motivo (obligatorio). Por el asistente, el pago va por su referencia y la tarjeta lo nombra como
en PAYMENT-F03.
Sale: el estado cancelado y el motivo guardados en el pago (no se borra nada); el aviso
`payment.payment.cancelled`.
Si falla: sin motivo (o con solo espacios) no se puede pulsar; por el asistente, un motivo vacío se
rechaza («Di por qué se cancela este pago: el motivo se queda en el pago.»). Un pago completado o
cancelado no se puede cancelar («El pago ya no admite cancelación.»), dentro del formulario y con el
motivo escrito: no cambia nada y no avisa. Una aprobación no se deshace: se cancela el pago y se registra otro.
Implicados: FLOW-F21

### PAYMENT-F06 Buscar y revisar los pagos
Estado: hecho
Actor: responsable, administrador, propietario, asistente (un empleado no abre Pagos: por su dirección, «Sin acceso» (BASE-F118))
Pantalla: Pagos
Pasos:
1. Abre **Pagos**.
2. Escribe en el buscador un trozo de la referencia (los últimos dígitos, la fecha), del beneficiario
   o de la factura del proveedor, o abre los filtros con el embudo de la barra: la **Fecha** desde un día,
   hasta otro o entre los dos; el **Importe** desde / hasta en la moneda del negocio; el **Estado** de la
   lista; y pulsa
   «Aplicar».
3. Ordena por la columna que necesite.
Entra: lo que teclea la persona.
Sale: nada; solo lectura. La lista se pone al día sola cuando otra persona registra o cambia un pago.
Por el asistente, «el pago PAY-20261014-0003» se lee entero, con su método, concepto, IBAN y factura.
Quien registró, cambió, aprobó o canceló un pago sale por su nombre o, si no tiene ninguno, por lo que va
antes de la @ de su correo, nunca el correo entero, también en los pagos de antes.
Si falla: si la lista no carga, la tabla lo dice («No se han podido cargar los pagos.») con
«Reintentar», nunca «Sin pagos.». Un importe del filtro que no es una cifra no filtra (nunca «desde 0»).
Implicados: FLOW-F11, BASE-F119

### PAYMENT-F07 Avisar de un pago completado
Estado: hecho
Actor: sistema
Pantalla: ninguna (la automatización se crea en **Automatizaciones**)
Pasos:
1. En **Automatizaciones**, crea una automatización que arranque con «se completa un pago» (por
   ejemplo, para que te deje la tarea de archivar el justificante) y enciéndela.
2. Marca un pago como **Completado** (PAYMENT-F04).
3. En unos segundos la automatización corre, una sola vez, con los datos de ese pago.
Entra: el pago completado.
Sale: el aviso `payment.payment.completed`, con el id, la referencia, el estado, el importe y la
moneda. Cada automatización que lo espera corre una vez por pago, aunque el aviso le llegue dos veces.
Los demás pasos de un pago (registrar, aprobar, enviar, cancelar) y los cambios de un método también
se pueden elegir como disparador.
Si falla: solo sale cuando el pago cambia de verdad: un «completar» rechazado no avisa y no arranca
nada. Sin ninguna automatización que lo espere, no pasa nada. El aviso de un negocio nunca arranca
nada en otro. Esta app no escucha a ninguna otra.
Implicados: FLOW-F21

### PAYMENT-F08 Editar, desactivar y reactivar un método de pago
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Métodos
Pasos:
1. En **Métodos** pulsa una fila (o su **Editar**): se abre «Editando método — Cuenta BBVA» con lo
   que ya dice la fila; la **Cuenta** y **Guardar** esperan en gris mientras llega la ficha completa
   (la lista enmascara la cuenta). Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona,
   que la abre tal cual, y el atrás la cierra.
2. Cambia el nombre, el tipo o la cuenta y pulsa **Guardar**. El nombre y el tipo se pueden cambiar
   antes de que llegue la ficha: lo escrito se queda, y la ficha, al llegar, solo rellena lo que no se
   ha tocado.
3. Para dejar de usarlo, pulsa **Desactivar** en su fila: pasa a **Desactivado** y deja de salir en
   «Nuevo pago». **Activar** lo devuelve.
Entra: el método (por el asistente, por su nombre) y lo que cambia. La tarjeta del asistente dice el
método que va a cambiar tal como lo encuentra, aunque se dijera con otras palabras («Cambiar en Pagos:
Cuenta BBVA 4821 · Nombre: BBVA QA proveedores» cuando se dijo «el del BBVA»).
Sale: el método cambiado (`payment.method.updated`, `.deactivated`, `.activated`). Los pagos que ya
lo usaron lo conservan y enseñan su nombre nuevo.
Si falla: un nombre que ya tiene otro método se rechaza debajo de Nombre. Desactivar uno desactivado
o activar uno activo no cambia nada y dice por qué. Un método no se borra nunca. Por el asistente,
un nombre que encaja con varios métodos o con ninguno no saca tarjeta: el asistente dice cuáles encajan y
pregunta cuál. El enlace de un método que ya no existe dice «Ese método de pago no existe en este negocio.» y deja la
lista; quien no puede cambiar los métodos ve la lista, sin la ventana, y el aviso «No tienes permiso para abrir esto.».
Implicados: FLOW-F11, FLOW-F21

## Pagos: lo que entra y lo que sale

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué da | Permiso | Flujos |
|---|---|---|---|
| `payment.payment.list` | Los pagos, paginados (≤ 100), con búsqueda, filtros (referencia, beneficiario, concepto por trozo; método por id o nombre, estado, moneda, IBAN y factura exactos; fecha e importe por rango) y orden | `payment.view_payment` | F06 |
| `payment.payment.get` | Un pago entero, por su id o su referencia, con su IBAN completo | `payment.view_payment` | F06 |
| `payment.method.list` | Los métodos, paginados, con búsqueda (nombre o cuenta), tipo, estado y orden | `payment.view_payment` | F01, F02, F08 |
| `payment.method.get` | Un método, por su id o su nombre, con su cuenta completa | `payment.view_payment` | F08 |
| `payment.payment.check` | El método activo del que sale un pago nuevo, tal como lo encuentra al registrarlo: lo que el asistente comprueba antes de su tarjeta; no es herramienta del asistente ni tiene ruta en la API | `payment.add_payment` | F02 |
| `payment.payment.find` | El pago que se aprueba, se envía, se completa o se cancela, por su id o su referencia, tal como lo encuentra esa acción: lo que el asistente comprueba antes de su tarjeta; no es herramienta del asistente ni tiene ruta en la API | `payment.approve_payment` o `payment.add_payment` | F03, F04, F05 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Permiso | Flujos |
|---|---|---|---|
| `payment.method.create` | Crea un método activo | `payment.add_payment` | F01 |
| `payment.method.update` | Cambia nombre, tipo o cuenta (solo lo que se envía) | `payment.add_payment` | F08 |
| `payment.method.deactivate` / `.activate` | Lo saca de «Nuevo pago» / lo devuelve | `payment.add_payment` | F08 |
| `payment.payment.create` | Registra un pago en borrador con su referencia | `payment.add_payment` | F02 |
| `payment.payment.approve` | Borrador → Aprobado | `payment.approve_payment` | F03 |
| `payment.payment.mark_sent` | Aprobado → Enviado | `payment.add_payment` | F04 |
| `payment.payment.mark_completed` | Enviado → Completado | `payment.add_payment` | F04, F07 |
| `payment.payment.cancel` | Cualquiera no terminado → Cancelado, con motivo | `payment.approve_payment` | F05 |

### Lo que avisa

`payment.payment.created`, `.approved`, `.sent`, `.completed`, `.cancelled` y
`payment.method.created`, `.updated`, `.deactivated`, `.activated`; cada uno en la misma transacción
que su cambio y solo si el cambio ocurrió.

### A qué reacciona y lo que necesita de otras apps

A nada y de nadie: `requires = []`. Ninguna otra app lee Pagos salvo **Automatizaciones**, que
escucha todos sus avisos y los ofrece como disparadores (PAYMENT-F07, FLOW-F21). Sus pasos también
pueden consultar pagos y métodos y usar las acciones de Pagos que no piden confirmación (FLOW-F11):
registrar un pago y crear, cambiar, desactivar o activar un método. Aprobar, marcar como enviado o
completado y cancelar piden una persona: una automatización no los hace.

### Quién puede qué

| Papel | Ver | Registrar, enviar, completar y gestionar métodos | Aprobar y cancelar |
|---|---|---|---|
| Propietario | sí | sí | sí |
| Administrador | sí | sí | sí |
| Responsable | sí | sí | sí |
| Empleado | sí | no | no |

Quien tiene los dos permisos puede aprobar lo que registró (como QuickBooks; ver
«Referencia adoptada»); el pago guarda quién lo registró, quién lo aprobó (`approved_by`,
`approved_at`), cuándo se envió y se completó (`sent_at`, `completed_at`) y quién lo canceló y cuándo
(`cancelled_by`, `cancelled_at`).

## Para quien lo mantiene

### Decisión: Pagos no es Ventas

`payment` no es la pantalla de gestión de las formas de cobro del TPV (`sale.PaymentMethod`):
registra pagos **salientes** a proveedores y su «método» es la cuenta desde la que paga el negocio.
Comparado con lo que `apps/sale` ya tiene:

| Lo que hay | `apps/sale` | `apps/payment` |
|---|---|---|
| Formas de cobro del TPV (Efectivo, Tarjeta…; `sale.payment_method.*`) | sí | no |
| Cobros de una venta por forma de cobro, devoluciones | sí (`SalePayment`, `RefundPayment`) | no |
| Cuentas desde las que paga el negocio (banco, caja, tarjeta de empresa) | no | sí (`payment.PaymentMethod`) |
| Pagos a proveedores con referencia diaria y aprobación por estados | no | sí (`payment.Payment`) |
| Datáfonos, pasarelas, conciliación bancaria, SEPA | no | no (fuera de los dos) |

No hay solapamiento, así que **no se duplica nada y no se pide nada a Ventas**: Pagos modela lo suyo
y `requires = []` (una dependencia con Ventas sería falsa: obligaría a encender el TPV para pagar a
un proveedor). `tests/test_integration_sale.py` prueba con Ventas real que los dos catálogos no se
mezclan.

Mercado (8 referencias):

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Odoo (TPV) | Las formas de cobro son configuración del TPV, cada una con su diario | https://www.cybrosys.com/odoo/odoo-books/v17/pos/payments/ |
| Odoo (Contabilidad) | Pagar a proveedor: «Registrar pago» eligiendo el diario (banco o caja) desde el que sale | https://hibou.io/docs/accounting-3/register-vendor-payments-1465 |
| Business Central | Pagos a proveedor en el diario de pagos, con flujos de aprobación | https://learn.continia.com/module/payment-approval-workflows/create-and-set-up-approval-workflows-1 |
| Square | Formas de cobro en Ajustes → Cobro; se reordenan y se desactivan, no se borran | https://squareup.com/help/us/en/article/6389-manage-payment-types-with-the-square-app |
| Lightspeed | Formas de cobro en Ajustes; las integradas no se borran, se desactivan | https://o-series-support.lightspeedhq.com/hc/articles/31329343706907 |
| Toast | Pagar a proveedores es xtraCHEF Bill Pay, aparte del TPV; solo paga facturas aprobadas | https://intercom.help/toast-central/en/articles/14725514-xtrachef-pay-vendor-bills-with-toast-bill-pay |
| Shopify | Pagar facturas de proveedor es Shopify Bill Pay, aparte de los ajustes de cobro | https://help.shopify.com/ar/manual/finance/shopify-bill-pay |
| Holded | Pagar a proveedores desde la cuenta de empresa, vinculado a su factura | https://www.holded.com/es/cuenta-empresa-wallet |

**Gana:** cobro del TPV y pagos a proveedor como piezas separadas; métodos que se desactivan, nunca se
borran. **Por qué no lo otro:** fundir los dos catálogos confunde «cómo me pagan» con «desde dónde
pago» y ata Pagos a Ventas sin motivo.

### Cómo está hecho

- Anatomía completa (copia de `apps/service`): `apps.py`, `models.py`, `migrations/`, `schemas.py`,
  `queries.py`, `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/`
  y un `tests/test_<fichero>.py` por fichero, más `test_integration_sale.py` (con Ventas real),
  `test_concurrency.py` (hilos) y `test_relay.py` (el aviso por el relay real del worker hasta una
  automatización real de Automatizaciones, PAYMENT-F07).
- Modelos: `PaymentMethod` (nombre único sin distinguir mayúsculas, tipo, cuenta, activo),
  `Payment` (referencia única, método, fecha del pago, importe en la unidad menor de su moneda > 0,
  moneda ISO 4217, beneficiario, IBAN, concepto, estado, factura del proveedor, motivo de cancelación,
  quién lo creó y quién lo cambió por última vez) y `PaymentCounter` (último número por día). UUIDv7,
  sin `hub_id`.
- **Quién actúa** (`created_by`, `updated_by`, `approved_by` y `cancelled_by`) se guarda como lo lee un compañero:
  `_actor` (`services/actor.py`) nombra con `actor_name` de `base.queries.people`, la misma pieza que Caja, Mesas y
  Cocina: el nombre de Mi perfil o el de la cuenta o, sin ninguno, lo que va antes de la @ de su correo, porque el
  correo de un compañero solo llega a quien ve el contacto del equipo (BASE-F119). Lo guardado antes con un correo lo
  limpió una vez la migración `0005_actors_without_address`, en la base de datos de cada negocio.
- **Referencia** `PAY-AAAAMMDD-NNNN`: el día es el del negocio, en su zona (`base.business.business_zone`, hub#771), al
  registrarlo; un cambio de zona sigue la cuenta de ese día, nunca repite número; el contador sube con `UPDATE … RETURNING` en la transacción del alta (nunca una
  secuencia), así que dos altas a la vez no repiten número y un alta rechazada no gasta ninguno. Por
  encima de 9999 al día, el número sale entero (`PAY-20261014-10000`).
- **Un intento, un pago**: `payment.payment.create` acepta `idempotency_key` (UUID, opcional; columna
  única). El mismo intento otra vez responde el pago que registró, tal como está, sin gastar número ni
  avisar; dos a la vez: el segundo espera al primero (el bloqueo del método) y su alta choca con la
  columna única dentro de un savepoint, que devuelve el número, y responde el del primero. Con otros
  datos, 409 `payment.idempotency_key_reused`. «Nuevo pago» crea una clave al abrirse y la manda en cada
  envío (la idea de `sale.sale.complete`; payments#8).
- **Transiciones**: cada una bloquea la fila del pago (`select_for_update`) y comprueba el estado de
  origen; si no casa, 409 `payment.invalid_transition` (cancelar: `payment.not_cancellable`), sin
  cambio y sin aviso.
- **Importe**: la API y el asistente lo dan en la unidad menor de su moneda (céntimos en euros; entero
  > 0, ≤ 9.999.999.999.999); la pantalla lo lee como se escribe a mano, en la moneda del negocio y con sus
  decimales, y nunca adivina un «1.250». La moneda, si no se da, es la del negocio
  (`base.operations.business_currency(ctx.scope)`, la de su país: BASE-F50; nunca un euro fijo, payments#35 y #38); si se da, un código ISO 4217 que exista
  (pycountry). `Payment.currency` no tiene valor por defecto (migración 0004, sin datos). La salida de
  `payment.payment.list`/`get` lleva `currency_decimals` (los decimales que cuenta el servidor, CLDR/babel:
  2 en el forinto, que Intl deja en 0), con los que la pantalla pinta cada pago en su moneda; lo tecleado
  se lee con los de `useBusinessMoney()` y, mientras no contesta, un importe es «—», nunca un euro ni decimales
  supuestos.
- **IBAN**: opcional; si se da, se valida y se guarda compacto y en mayúsculas (`python-stdnum`).
- **Cuentas tapadas**: una lista y su flujo vivo nunca llevan un IBAN ni una cuenta enteros
  (`queries.mask_account`: el país y los últimos cuatro de un IBAN, en grupos de cuatro; de otro texto,
  sus últimos cuatro); las respuestas de las acciones, tampoco. Enteros, solo `payment.payment.get` y
  `payment.method.get` (el formulario de editar método lee este antes de rellenarse).
- **Rastro de la escalera**: cada paso escribe el suyo en la misma transacción — `approved_by` y
  `approved_at`, `sent_at`, `completed_at`, `cancelled_by` y `cancelled_at` —; `updated_by` es solo
  quien lo tocó por última vez.
- **Doble toque**: las acciones de fila (avanzar un pago, desactivar o activar un método) quedan
  ocupadas mientras su orden corre (`loading` de la fila); un segundo toque no manda otra.
- Referencias humanas para el asistente y la voz: un método por su nombre (exacto, si no el único
  que lo contiene; varios → 409 `payment.method_ambiguous` con sus nombres); un pago por su referencia.
- Asistente: toda operación declara `ai` con `description` y `risk` (`high` en aprobar, enviar,
  completar y cancelar) y todo campo de entrada su `description`. `expose_api=True` en todas.
- **Frases del asistente** (hub#1090): cada una de las 13 herramientas declara sus `asks`, 2–3 frases en `en`
  y `es` como las diría quien paga a un proveedor (Pagos está en `LIVE_ASSISTANT_ASKS_REQUIRED`, `live.E020`),
  con nombres que ninguna sonda dice (Makro, Sabadell, Santander, el electricista), sin «card» en inglés (live
  la lee como «ficha») y sin «pago» en las de los pagos, a los que ya nombra su entidad: repetido en 13
  herramientas, ponía Pagos por delante en cada frase que dice «pagar» (los bonos de Servicios). Para el Hub
  (`assistant_synonyms`, en `apps.py`), una «cuenta bancaria» o «cuenta del banco» es un método de Pagos (por sus
  frases: una «cuenta» sola es la de una mesa). `tests/test_assistant_asks.py` comprueba con las frases reales
  de la QA del asistente (hub#1090, dueño y empleado) que cada una trae su herramienta en la primera mitad de
  las que ofrece un turno (F01–F06, F08), que el empleado no recibe ninguna escritura, que listar o dar de alta
  un método va por delante de la forma de cobro del TPV con la misma acción y, al revés, que pedir una forma
  de cobro del TPV nunca pone un método de Pagos por delante de ella, que volver a activar un método va por
  delante de encender una app (`base.app.enable`; live lee «activar» y «habilitar» también como la acción
  `activate`, ERPlora/live#70); y una frase propia por herramienta y otra por el grupo de sinónimos que sin
  ellos no llegan.
- **Tarjeta de confirmación del asistente** (BASE-F97, hub#674): nombra el registro que una escritura
  señala por su id con las marcas `refers` de `schemas.py` (`A_METHOD`, `A_PAYMENT`), leídas como quien
  pregunta y con su permiso (`payment.view_payment`): el método (el `id` de `MethodRefIn`, en editar,
  desactivar y activar, y el `method_id` de un pago nuevo) por su nombre con `payment.method.get`; el pago
  (el `id` de `PaymentRefIn`, en aprobar, enviar, completar y cancelar) por su referencia con
  `payment.payment.get`. El id se titula con la palabra de su lista («Método», «Pago»). Sin ese permiso, o
  con el registro inexistente o de otro negocio, la tarjeta lo deja fuera. La única lista cerrada de una
  escritura, el tipo de método, sale con la etiqueta del formulario en cada idioma («Transferencia»).
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): el pago dicho por su referencia al
  aprobar, enviar, completar y cancelar lleva la marca `A_PAYMENT_SAID`, que lo lee con `payment.payment.find` (la
  búsqueda de esas acciones, `find_payment`), y las cuatro lo comprueban con ella antes de la tarjeta; el método de un
  pago nuevo dicho por su nombre lleva `A_METHOD_TO_PAY_FROM_SAID`, que lo lee con `payment.payment.check`, la
  comprobación que ya hacía el alta. Las dos consultas piden lo que piden sus acciones, nunca ver pagos:
  `payment.payment.find`, aprobar o registrar pagos (`require_any` de `base.permissions`). Junto al id, la tarjeta no
  lee ni enseña la referencia (`unless`), y la referencia lleva `name_of: id` para que Automatizaciones la ofrezca
  como un solo dato con su id (`tests/test_said.py`, `tests/test_assistant_said_records.py`).
- **La fecha del pago es un día** (`AAAA-MM-DD`): la API no acepta una hora.
- **Fuera de las plantillas**: ni la peluquería ni el restaurante la traen al darse de alta
  (`verticals = []`); está en la tienda (`listed`), desde donde la enciende quien la quiera.
- El admin de Django del Hub tiene **CRUD completo** sobre los tres modelos (PLAN §17); una
  escritura del admin no pasa por las reglas ni deja aviso.

### Cómo son las páginas

- `frontend/pages/PaymentsPage.vue` y `MethodsPage.vue`, con la barra de pestañas de `useAppTabs` (las entradas del
  menú que la persona puede abrir).
  La Fecha de Pagos filtra por rango (`daterange`: `payment_date_from` y `payment_date_to`, cada extremo
  por su lado).
  Listas con `DataTable` de servidor (`useServerTable` + `useLiveList` comunes del Hub, en `base/frontend/lib/`),
  formularios en `FormModal` (`PaymentFormModal`, `MethodFormModal`, `CancelPaymentModal`), importes
  con el `MoneyInput` de `@erplora/ui/components` y su `parseMoney` (hub#924).
- Los importes agrupan los millares también con cuatro cifras (`1.234,56 €`; `useGrouping: 'always'` en
  `lib/format.ts`, porque el CLDR del español espera a cinco: hub#1090, que salió de payments#20), como
  Carrito y Tarifas.
- Lo que falta de `@erplora/ui` está en `UI-REQUESTS.md`: los iconos y las piezas que viven copiadas en
  la app (tabla de servidor viva, `useT`, dinero y avisos de página).

## Lo que queda fuera

Nada de sus flujos: los ocho están hechos (hub#182; app completa el 2026-10-23). Lo que no hace a
propósito, abajo. Lo que aún espera de `@erplora/ui` (iconos y piezas compartidas) está en
`UI-REQUESTS.md`, con sustituto en uso y ningún flujo roto.

## Lo que NO hace, a propósito

- No mueve dinero ni habla con bancos; no genera SEPA ni concilia extractos.
- No registra cobros de clientes ni devoluciones de ventas: eso es Ventas. La caja no ve estos pagos:
  pagar a un proveedor en efectivo hay que anotarlo también como salida en Caja.
- No enlaza la «factura del proveedor» con ninguna factura: es texto.
- No hay pagos parciales de un pago ni edición del importe: se cancela y se registra otro.
- No hay datáfono ni pasarela: eso es del TPV.
