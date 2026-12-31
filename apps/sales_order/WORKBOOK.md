# Workbook — Pedidos de venta (app)
Prefijo: SALES_ORDER
Alcance MVP: distribución (viene en la plantilla «Distribución»; en la tienda para cualquier negocio)
Estado de la app: completa (2026-12-11)

> Manual de usuario y especificación de la app `sales_order`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor y
> páginas).

## Para qué sirve y para quién

Pedidos de venta es para el negocio que vende a otros negocios con comerciales, como un distribuidor de bebidas o de
alimentación. El comercial entra en un bar, elige al cliente y apunta lo que le pide, en cajas, desde una lista con
cantidades. Sale un pedido, que se entrega y se factura después, o se entrega y se factura en el momento. La factura la
emite Facturación, la de siempre, con su numeración y su envío a VeriFactu, y el stock baja en Inventario al entregar.

### En detalle

- **Siempre hay un cliente** y se elige primero: con él llega el precio de la tarifa de su grupo (Tarifas) y lo que
  tiene pendiente de pago, que es la suma de sus facturas sin cobrar; si alguna está vencida, el pedido lo avisa.
- **Lo habitual del cliente**: los productos que ya ha pedido, con la cantidad de la última vez, y «Repetir el último
  pedido», que pone esas cantidades con los precios de hoy. Un cliente nuevo empieza por el catálogo.
- **El producto es la caja**: la cantidad son cajas, con − y + o tecleada. El catálogo va por categorías y la lupa
  busca en todo.
- **Los productos que se venden al peso** (carne, pescado, fruta: los que en Inventario tienen una unidad de peso) se
  piden igual, en cajas. Su fila enseña el peso aproximado de la caja y el precio por kilo, y su importe sale con «≈»:
  el total del pedido es estimado hasta que se pesa. Al entregar y facturar se apuntan los kilos reales de esas líneas,
  y la factura y el stock van por los kilos reales.
- **Guardar pedido** lo deja pendiente de entrega. **Entregar y facturar** pregunta cómo se cobra: a crédito, con el
  vencimiento que se elige ahí (15, 30 o 60 días), o en el momento, en efectivo o por transferencia. La factura sale
  emitida y, a crédito, sin cobrar.
- **La lista de pedidos** enseña cada pedido con su estado: pendiente de entrega, facturado o cancelado. Desde ella se
  ve, se entrega y factura, se cambia, se repite o se cancela un pedido.

### Quién la usa y qué hace cada uno

- Todos, también el **empleado** (el comercial), ven los pedidos, toman uno nuevo, lo cambian o lo cancelan mientras
  está pendiente, y lo entregan y facturan.
- Lo que debe un cliente lo ve quien ve facturas en Facturación; quien no, toma el pedido igual, sin esa cifra.
- Facturar pide además el permiso de crear facturas de Facturación, que el empleado ya tiene; a quien no lo tiene (un
  rol propio que toma pedidos y no factura) no le sale «Entregar y facturar».
- El **asistente** (por voz o por texto, con la sesión de quien habla) toma un pedido, busca los que hay y dice lo que
  llevan, lo que suele pedir un cliente y a qué precio, cambia un pedido pendiente, lo entrega y factura o lo cancela:
  «apúntale a Bar La Plaza 10 cajas de cerveza rubia para el jueves», «¿qué pedidos quedan por entregar?», «cambia el
  pedido P-2026-0142: 12 cajas de cerveza en vez de 10», «entrega y factura el pedido P-2026-0142 a 30 días», «cancela
  el pedido P-2026-0141». Antes de guardar, cambiar, facturar o cancelar pide confirmar con su tarjeta.

## Referencia adoptada

El pedido de venta vive fuera del punto de venta en los programas de gestión (**Odoo, Business Central, Holded, Sage,
Factusol**), y los fabricantes de TPV lo separan (**Square, Shopify, Toast, Clover**). Las apps de comerciales repiten
el mismo recorrido, que es el que sigue esta app (**TeamSystem Preventa, GotelGest, Pepperi, Choco**): cliente primero,
lo habitual o repetir el último pedido, cantidades en cajas, revisar y cerrar. El peso variable de los productos de
alimentación es el «catch weight» de los programas de distribución: se pide por cajas con un peso nominal y se factura
por el peso real.

## Antes de empezar

- La app enciende con ella **Clientes**, **Inventario**, **Tarifas** y **Facturación** (e **Impuestos**, que llega con
  ellas).
- Los clientes se dan de alta en **Clientes**, con su grupo si tienen tarifa; para facturarles hacen falta su NIF y su
  dirección. Los productos, en **Inventario**, con su categoría fiscal; los que se venden al peso, con una unidad de
  peso y, si se quiere, su peso aproximado por caja.
- Para facturar, **Facturación** tiene que poder emitir: los datos del emisor completos y, en España, VeriFactu
  encendida (el paso obligatorio del Inicio).

## Pantallas

Pedidos de venta tiene su enlace en la barra lateral y dos pestañas, **Nuevo pedido** y **Pedidos**.

### Nuevo pedido
Se elige el cliente y se toma su pedido: lo habitual o el catálogo, las cajas de cada producto y el pedido con su
desglose, que se guarda o se entrega y factura.

#### Elegir el cliente
Arriba, el buscador «Buscar cliente o NIF…». Debajo, «Recientes»: los tres clientes con el pedido más reciente, de un
toque. Después, «Clientes»: una tabla con Cliente (su nombre y su población), «Último pedido» y «Pendiente» (lo que
debe; si tiene facturas vencidas, «Vencido» con su importe, en rojo). Tocar un cliente empieza su pedido.

#### Tomar el pedido
La cabecera dice el cliente, su NIF, su tarifa («Tarifa Hostelería») si tiene una, que sigue a la vista aunque una
búsqueda no encuentre nada, y «Pendiente» con lo que debe; si
tiene facturas vencidas, un aviso rojo dice cuántas y cuánto suman. El botón de las dos flechas («Cambiar de cliente»)
vuelve a elegirlo y conserva lo apuntado, con los precios del cliente nuevo; al cambiar un pedido pendiente no sale.
Debajo, «Habitual» («Repetir el último pedido», con la fecha y las líneas de
ese pedido, y lo que el cliente ha pedido, lo más pedido primero, con «Última vez: N»), «Catálogo» (las categorías de
Inventario) y la lupa («Buscar en todo»). Cada fila dice el producto, su precio sin IVA para ese cliente (en uno al
peso, «≈ 5 kg/caja · 8,10 €/kg»; en uno con el precio puesto para varias unidades, lo que cubre,
«3,50 € / 100 ud»; con cajas puestas, el de esas cajas, que cambia al llegar a un precio por volumen de
su tarifa), «Quedan N» si está en su mínimo o por debajo, «Sin stock» si no queda, y la cantidad
con − y + (se puede teclear) con el importe de la línea. Un producto sin stock se puede pedir.

#### El pedido
En el escritorio queda a la derecha; en la tableta y el teléfono, la barra de abajo dice cuántas líneas lleva (y
cuántas sin pesar) y cuánto suma sin IVA, y «Revisar pedido» lo abre. Cada línea lleva su cantidad, su descuento
(«−28,57 % · Compra 2, llévate 1» si es el de una regla de Tarifas; la fila del catálogo lo dice igual), la etiqueta
(«Descuento») que abre «Descuento (%)» y la papelera («Quitar»). Debajo, «Entrega» (el siguiente día laborable de
entrada) y «Nota del pedido»; abajo, el desglose por tipo de IVA y el total, «Guardar pedido» y «Entregar y facturar».

#### Entregar y facturar
Primero, solo si el pedido lleva productos al peso, «Pesar»: cada uno con sus cajas, su precio por kilo y «Kilos
reales» (acepta coma, con el teclado de números y la ayuda «Aprox. 10 kg»), «Resto del pedido», el desglose y
«Continuar». Después, el cobro: el cliente y el total, «¿Cómo se cobra?» con «A crédito», «Efectivo» y «Transferencia»
y, a crédito, «Vencimiento» con «15 días», «30 días» y «60 días» y «Vence el …»; «Emitir factura». Con productos al
peso, «Volver a pesar» vuelve al paso anterior.

### Pedidos
Una tabla en los tres tamaños, con «Buscar pedido o cliente…» y el filtro «Estado» («Pendiente de entrega»,
«Facturado», «Cancelado»). Columnas: Número, Fecha, Cliente, Comercial, Entrega, Total y Estado; las que no caben se ven
al abrir la fila con su flecha. 50 pedidos por página (otro tamaño se elige al pie); en el móvil los siguientes llegan
al llegar al final de la lista. Un pedido pendiente con líneas sin pesar enseña su total con «≈». Por fila, el ojo
(«Ver»), el recibo («Entregar y facturar», en uno pendiente) y el «⋮» con «Repetir», «Cambiar» y «Cancelar» (estos dos,
solo en uno pendiente). La lista se descarga en Excel, PDF o CSV tal como está filtrada.

#### Pedido
La ventana de un pedido: su número y su estado; Cliente, Fecha, Entrega, Comercial y, si está facturado, Factura y
Cobro, como está hoy su factura en Facturación («Vence el …», «Vencida el …», «Cobrada», o «Cancelada» si se rectificó
entera; quien no ve esa factura no ve el Cobro), y la Nota si la tiene. Las líneas (Producto, Cajas e Importe; en uno
al peso, sus kilos y el precio por kilo; en uno con el precio puesto para varias unidades, ese precio, «3,50 € / 100 ud»)
y el desglose. En uno pendiente, «Entregar y facturar». Tiene su propia dirección: al
recargar o al abrir su enlace, también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba,
junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o
del teléfono la cierra y deja la lista como estaba.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | Las filas en gris mientras llegan los clientes, los productos o los pedidos. |
| Sin cliente | La app empieza por elegirlo. |
| Cliente nuevo | «Aún no ha pedido nada», con «Ver el catálogo». |
| Sin resultados | «Ningún cliente coincide con «…»»; «Nada coincide con «…»» con «Borrar la búsqueda»; «Ningún pedido coincide». |
| Vacío | «Todavía no hay pedidos» en la lista; «Sin líneas todavía» en el pedido. |
| Sin stock | «Sin stock» en la fila; se puede pedir igual. |
| Sin regla de impuestos | La fila del producto, sin precio ni cantidad, dice que aún no se puede pedir y que su regla se crea en Impuestos › Reglas. |
| Facturas vencidas | Un aviso rojo en la cabecera del pedido: «2 facturas vencidas · 290,63 €». |
| Falta pesar | «Falta pesar N líneas» y cada campo sin kilos dice «Escribe los kilos»: la factura espera. |
| Error al guardar | «No se pudo guardar el pedido» con el motivo y «Reintentar»; el pedido sigue en pantalla. |
| Error al cargar | «No se pudieron cargar los clientes», «los productos» o «los pedidos», con «Reintentar». |
| IVA cambiado | En un pedido pendiente cuyo IVA cambió desde que se tomó, su ventana y la de «Entregar y facturar» dicen «El IVA ha cambiado desde que se tomó el pedido: el total es el de hoy, el que tendrá su factura.». |
| Error en los precios | «No se pudieron cargar los precios de este cliente» con «Reintentar» al cambiar de cliente, al cambiar las cajas de una línea o al abrir un pedido pendiente; hasta tenerlos, el pedido no se guarda. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| SALES_ORDER-F01 | Elegir el cliente y ver lo que debe | hecho |
| SALES_ORDER-F02 | Tomar el pedido desde lo habitual o el catálogo | hecho |
| SALES_ORDER-F03 | Repetir el último pedido con los precios de hoy | hecho |
| SALES_ORDER-F04 | Revisar el pedido: descuento, entrega y nota | hecho |
| SALES_ORDER-F05 | Guardar el pedido para entregarlo después | hecho |
| SALES_ORDER-F06 | Entregar y facturar un pedido | hecho |
| SALES_ORDER-F07 | Pesar los productos al peso antes de facturar | hecho |
| SALES_ORDER-F08 | Ver los pedidos y su estado | hecho |
| SALES_ORDER-F09 | Ver un pedido | hecho |
| SALES_ORDER-F10 | Cambiar un pedido pendiente | hecho |
| SALES_ORDER-F11 | Cancelar un pedido pendiente | hecho |
| SALES_ORDER-F12 | Repetir un pedido de la lista | hecho |
| SALES_ORDER-F13 | Unir dos fichas del mismo cliente | hecho |
| SALES_ORDER-F14 | Borrar los datos personales de un cliente (RGPD) | hecho |

### SALES_ORDER-F01 Elegir el cliente y ver lo que debe
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. Abre **Nuevo pedido**: sale «Recientes» y la tabla «Clientes», ordenada por nombre. También al volver tras salir a
   otra pantalla con un pedido a medias: lo que tenía se descartó al salir.
2. Busca por nombre, NIF o empresa en «Buscar cliente o NIF…», o toca uno de los recientes.
3. Cada cliente dice su último pedido y lo que tiene pendiente de pago; si tiene facturas vencidas, su importe sale en
   rojo como «Vencido».
4. Toca el cliente: empieza su pedido, con su tarifa, lo que debe y, si tiene facturas vencidas, el aviso de cuántas y
   cuánto suman.
Entra: las fichas de Clientes; de Facturación, la suma de las facturas emitidas sin cobrar de cada cliente y de
las vencidas; de los propios pedidos, el último de cada cliente.
Sale: el cliente elegido. No se guarda nada hasta guardar el pedido.
Si falla: «No se pudieron cargar los clientes» con «Reintentar». Quien no ve facturas ve los clientes sin lo que deben.
Implicados: CUSTOMER-F02, CUSTOMER-F06, INVOICE-F16

### SALES_ORDER-F02 Tomar el pedido desde lo habitual o el catálogo
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. Con el cliente elegido, **Habitual** enseña lo que suele pedir con la cantidad de la última vez; un cliente nuevo
   dice «Aún no ha pedido nada» con «Ver el catálogo».
2. En **Catálogo**, elige una categoría o «Todo»; con la lupa, busca en todo el catálogo. Cada una enseña lo suyo:
   «Catálogo», la categoría marcada, también después de buscar con la lupa, y la lupa, lo que se escribió en ella. Con
   cada cliente, el catálogo empieza en «Todo».
3. Pon la cantidad de cajas de cada producto con − y + o tecleándola, también con el punto de los miles («1.000» son
   mil cajas): la línea sale en el pedido con su importe. Su precio es el de la tarifa para esas cajas: con un precio
   por volumen («desde 10»), la línea pasa a él al llegar a esa cantidad y vuelve al de antes si se baja de ella. Un
   producto al peso cuenta sus cajas por su peso aproximado; si no llegan a un kilo, su precio es el de un kilo. Un
   producto con su precio puesto para varias unidades (tornillos a 3,50 € las 100) se pide por unidades; su fila y su
   línea dicen el precio con lo que cubre, «3,50 € / 100 ud», y la línea sale de ese precio por la parte que se pide,
   redondeada al céntimo una sola vez: 250 tornillos, 8,75 €.
4. Un producto al peso enseña el peso aproximado de la caja y el precio por kilo, y su importe sale con «≈».
5. En la tableta y el teléfono, la barra de abajo va sumando; «Revisar pedido» abre el pedido.
6. Con líneas apuntadas, «Cambiar de cliente» y elige otro: cada línea pasa al precio del cliente nuevo, el que dice su
   fila, y la barra, el desglose y el total lo siguen. Es el precio con el que se guarda.
Entra: los productos activos de Inventario con su categoría fiscal, su stock, su unidad y su peso por caja; el precio
de cada uno para ese cliente y esas cajas, de Tarifas (la tarifa de su grupo o, sin ella, el del catálogo), sin IVA, y
el descuento de la regla de Tarifas que vale para esas cajas («Compra 2, llévate 1», 10 % desde 5), que la línea lleva
como su descuento; el tipo de IVA de cada producto, de Impuestos.
Sale: las líneas en pantalla, sin guardar todavía. Un producto sin stock se puede pedir, con su aviso.
Si falla: «No se pudieron cargar los productos» con «Reintentar». Un producto sin categoría fiscal, o con una que se
desactivó en Impuestos, no sale: no se podría facturar. Uno cuya categoría fiscal aún no tiene regla aquí (un negocio de
Canarias, Ceuta o Melilla que no ha creado las suyas) sale en el catálogo y en «Habitual» sin precio ni cantidad, con el
aviso «… no se puede pedir todavía: ninguna regla fiscal se aplica aquí a su categoría fiscal «…». Crea su regla en
Impuestos › Reglas.». Si no se cargan los precios del cliente nuevo o de las cajas
cambiadas, el pedido dice «No se pudieron cargar los precios de este cliente» con «Reintentar», y hasta tenerlos no se
guarda ni se entrega.
Implicados: INVENTORY-F26, PRICING-F07, PRICING-F13, TAX-F18, TAX-F21

### SALES_ORDER-F03 Repetir el último pedido con los precios de hoy
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. En **Habitual**, pulsa «Repetir el último pedido» (dice su fecha y cuántas líneas tenía).
2. Las cantidades de ese pedido pasan al pedido nuevo, con los precios de hoy y sin los descuentos escritos a mano: cada
   línea lleva el de la regla de Tarifas que vale hoy, si la hay. Sale «Líneas del 3 dic, con los precios de hoy».
3. Cambia lo que haga falta y sigue.
Entra: el último pedido del cliente que no está cancelado.
Sale: las líneas en pantalla.
Si falla: un producto que ya no se vende, o que aún no tiene su regla de impuestos, no entra en el pedido.
Implicados: SALES_ORDER-F02

### SALES_ORDER-F04 Revisar el pedido: descuento, entrega y nota
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Operaciones: ninguna
Pasos:
1. En el pedido, cambia la cantidad de una línea o quítala con la papelera.
2. Una línea con una regla de descuento de Tarifas para sus cajas ya lleva su descuento, con el nombre de la regla
   («−28,57 % · Compra 2, llévate 1»), y sigue a sus cajas: «Compra 2, llévate 1» es un 33,33 % con 6 cajas y un
   28,57 % con 7. La etiqueta abre «Descuento (%)» de esa línea, vacío y con la regla debajo («Regla de descuento:
   Compra 2, llévate 1»). Lo que se escribe manda sobre la regla, también un 0: la línea baja o
   sube y la etiqueta se rellena; vaciar el campo le devuelve el de la regla.
3. Elige el día de «Entrega» (de entrada, el siguiente a hoy de lunes a viernes; no antes de hoy) y escribe la «Nota del pedido» si hace falta.
4. El desglose dice la base de cada tipo de IVA, el total sin IVA, el IVA de cada tipo y el total. Un producto con
   recargo de equivalencia lleva su recargo en una línea propia, debajo de su IVA («IVA 21 %» y «Recargo de equivalencia
   5,2 %»), cada uno redondeado al céntimo sobre la misma base, como en la factura. Con productos al peso sin pesar,
   las cifras que dependen de ellos salen con «≈» y abajo «Estimado: N líneas sin pesar».
Entra: las líneas en pantalla; de Tarifas, la regla de descuento de cada una para sus cajas.
Sale: el pedido revisado, en pantalla.
Si falla: un descuento fuera de 0 a 100 o con más de dos decimales dice debajo de su campo «Escribe un descuento de 0 a
100, con dos decimales como mucho», y el campo sigue abierto con lo escrito hasta corregirlo o quitar la línea. Mientras
lo diga, «Guardar pedido» y «Entregar y facturar» no siguen: llevan a ese campo.
Implicados: SALES_ORDER-F02, PRICING-F10, PRICING-F13

### SALES_ORDER-F05 Guardar el pedido para entregarlo después
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. Pulsa «Guardar pedido».
2. El pedido se guarda **pendiente de entrega**, con su número (P-2026-0142: el año y el siguiente del año), quien lo
   tomó como comercial y el precio de hoy de cada línea para sus cajas, con su descuento: el escrito a mano o, sin él, el
   de su regla de Tarifas, que la línea guarda con el nombre de la regla. Con productos al peso, se guarda con el total
   estimado, sin pedir nada más.
3. Sale «Pedido P-2026-0142 guardado» y la pantalla vuelve a elegir cliente.
4. El agente también guarda así el pedido que un cliente repite por WhatsApp, con el sí del cliente:
   su comercial es «Agente de ERPlora».
Entra: el cliente, las líneas, la entrega y la nota.
Sale: el pedido pendiente. Pedidos de venta avisa de un pedido nuevo (`sales_order.order.created`).
Si falla: «No se pudo guardar el pedido» con el motivo y «Reintentar»; el pedido sigue en pantalla. Dos pedidos
guardados a la vez nunca comparten número. Con un descuento mal escrito no se guarda nada: el botón
lleva a ese descuento. Con un producto cuya categoría fiscal se quedó sin regla, no se guarda y su línea dice qué regla
falta.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el pedido se guardó. Si vuelves
a guardarlo no se duplicará.», sin decir que no se pudo guardar, y el pedido sigue en pantalla; al volver a pulsar «Guardar
pedido» o «Reintentar», si ya se había guardado, se queda ese, con su número. Si antes se cambia el pedido y ya se había
guardado, no se guarda otro: «El pedido P-2026-0142 ya está guardado, tal como estaba antes de tus últimos cambios. Búscalo
en Pedidos: si vuelves a guardarlo, saldrá otro.».
Implicados: SALES_ORDER-F08, WHATSAPP_INBOX-F45

### SALES_ORDER-F06 Entregar y facturar un pedido
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. En el pedido, pulsa «Entregar y facturar»; en **Pedidos**, el recibo de un pedido pendiente o «Entregar y facturar»
   en su ventana.
2. Si lleva productos al peso, primero se pesan.
3. Elige cómo se cobra: «A crédito», con el vencimiento a 15, 30 (de entrada) o 60 días, que dice «Vence el …», o
   «Efectivo» o «Transferencia», cobrada en el momento. El total es el de la factura, con el IVA de hoy: si cambió desde
   que se tomó el pedido, la ventana lo dice.
4. Pulsa «Emitir factura». Sale «Factura FACT-2026-000871 emitida» y el pedido queda **facturado**.
Entra: el pedido (el de pantalla, que se guarda a la vez, o uno pendiente de la lista) y la ficha del cliente, que
Facturación lee para la factura.
Sale: en un solo paso, la factura de Facturación con una línea por línea del pedido (por las cajas, o por los kilos
reales en una al peso, al precio del pedido con su descuento; la de un producto al peso dice en su A4 y en su PDF los
kilos y el precio por kilo: «10,35 kg» a «8,10 € / kg»; la de un producto con el precio puesto para varias unidades va
como sale del catálogo de Facturación, por esas unidades: «Tornillo (100 ud)», 2,5 a 3,50 €), sin cobrar y con su vencimiento a crédito, o cobrada;
el pedido facturado con su factura; y el aviso de la entrega (`sales_order.order.delivered`, con las líneas y sus
cantidades entregadas), con el que Inventario baja el stock (INVENTORY-F39).
Si falla: lo que Facturación rechace (un cliente sin NIF o sin dirección, el emisor sin configurar) sale en la ventana
y no se guarda nada de la entrega: el pedido sigue como estaba. Un pedido que ya no está pendiente: «Este pedido ya no
está pendiente de entrega». Un producto cuya categoría fiscal se quedó sin regla no se factura: la ventana dice qué
regla falta. Uno cuya categoría fiscal se desactivó en Impuestos tampoco: la ventana dice qué producto es y qué categoría
hay que reactivar. Con un producto que ya no se vende, desactivado o borrado en Inventario, no se factura, tampoco desde la
lista: ««Caja de miel» ya no se vende: quítalo del pedido.», y se quita al cambiar el pedido. Si otra persona cambia el pedido mientras su ventana está abierta, no se factura nada: la ventana pone el
total de ahora y dice «Este pedido ha cambiado mientras se entregaba. No se ha facturado nada: revisa el total y vuelve a
emitir la factura.». Si la respuesta del servidor no llega (la conexión se corta) en **Nuevo pedido**: «No hemos
podido confirmar si la factura se emitió. Si vuelves a pulsar Emitir factura no se duplicará.»; si ya había salido, da el
mismo pedido con su factura, sin otro pedido ni otra factura. Si antes se cambia algo del pedido, dice qué factura es:
«Este pedido ya se entregó con la factura FACT-2026-000871, tal como estaba antes de tus últimos cambios. Ábrelo en
Pedidos: si vuelves a facturar, saldrá otro pedido.».
Por el asistente, un pedido pendiente por su número o uno nuevo por su cliente y sus líneas: «entrega y factura el
pedido P-2026-0142 a 30 días», «apúntale a Bar La Plaza 2 cajas de cerveza y factúraselas ya, en efectivo». Su tarjeta
sale antes de que se guarde o se facture nada; un número que no es de ningún pedido no saca tarjeta: «Este pedido ya no
existe».
Implicados: INVOICE-F03, INVENTORY-F39, TAX-F21

### SALES_ORDER-F07 Pesar los productos al peso antes de facturar
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. «Entregar y facturar» de un pedido con productos al peso abre primero **Pesar**, con solo esas líneas.
2. Escribe los «Kilos reales» de cada una (con coma: 10,35); el importe de la línea y el desglose se recalculan al
   momento, y «Resto del pedido» dice las demás líneas.
3. Pulsa «Continuar». Si falta alguno, sale «Falta pesar N líneas» y el campo vacío dice «Escribe los kilos»; la
   factura espera hasta tenerlos todos.
4. En el cobro, «Volver a pesar» vuelve a este paso con lo escrito.
5. Si se cierra la ventana y se cambian las cajas de una línea ya pesada, la línea vuelve a estar sin pesar: su importe
   sale con «≈» y en **Pesar** sus «Kilos reales» están vacíos, porque los escritos eran de las otras cajas. Si sus cajas
   no cambian, los kilos escritos se quedan.
Entra: las líneas al peso del pedido.
Sale: los kilos reales de cada línea, que van a la factura y al stock; el desglose y el total ya son exactos.
Si falla: unos kilos de cero o con más de tres decimales salen debajo de su campo y no se factura.
Implicados: SALES_ORDER-F06, INVENTORY-F26

### SALES_ORDER-F08 Ver los pedidos y su estado
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Pedidos
Pasos:
1. Abre **Pedidos**: los pedidos, los más recientes primero, con su número, fecha, cliente, comercial, entrega, total
   y estado.
2. Busca por número o cliente en «Buscar pedido o cliente…» y filtra por «Estado».
3. Ordena por una columna tocando su cabecera; los pedidos nuevos o cambiados en otra tableta salen sin recargar.
4. Descarga la lista en Excel, PDF o CSV, tal como está.
Entra: los pedidos del negocio.
Sale: nada cambia.
Si falla: «No se pudieron cargar los pedidos» con «Reintentar».
Implicados: SALES_ORDER-F05, SALES_ORDER-F06

### SALES_ORDER-F09 Ver un pedido
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Pedidos
Pasos:
1. En **Pedidos**, pulsa el ojo («Ver») de un pedido.
2. La ventana dice su número, su estado, el cliente, las fechas, el comercial, la factura y su cobro si está
   facturado, la nota, las líneas y el desglose. El cobro es el de hoy de su factura en Facturación: cobrada, vencida o
   cancelada al rectificarla entera, también cuando se cobró o se rectificó después de entregar el pedido. En uno
   pendiente, el desglose y el total van con el IVA de hoy, el que tendrá su factura, y si cambió desde que se tomó el
   pedido, lo dice; la lista sigue con el total con el que se tomó hasta entregarlo.
3. En uno pendiente, «Entregar y facturar» lo factura desde ahí.
4. La ventana tiene su propia dirección: al recargar vuelve abierta, y con **Copiar enlace** se manda a otra persona, que
   la abre tal cual.
Entra: el pedido.
Sale: nada cambia.
Si falla: «Este pedido ya no existe» si se borró la app o el pedido no es de este negocio.
Implicados: SALES_ORDER-F06, INVOICE-F08, INVOICE-F19

### SALES_ORDER-F10 Cambiar un pedido pendiente
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Nuevo pedido
Pasos:
1. En **Pedidos**, «⋮» → «Cambiar» de un pedido pendiente: se abre la toma del pedido con «Cambiar P-2026-0142», su
   cliente, sus líneas con sus descuentos, su entrega y su nota. Cada línea sale con el precio de hoy, el que se
   guarda, aunque el pedido se tomara con otro; el descuento escrito a mano se queda y el de una regla de Tarifas es el
   de la regla que vale hoy. El cliente no se cambia: para otro, se cancela y se toma un pedido
   nuevo. El pedido va en la dirección de la pantalla: al recargar vuelve a abrirse, como estaba guardado, y también
   al volver a ella tras salir a otra pantalla descartando los cambios.
2. Cambia lo que haga falta y pulsa «Guardar pedido»: sale «Pedido P-2026-0142 actualizado». O «Entregar y facturar»
   lo guarda y lo factura a la vez.
Entra: el pedido pendiente.
Sale: el pedido con sus líneas nuevas, cada una con el precio de hoy; Pedidos de venta avisa del cambio
(`sales_order.order.updated`).
Si falla: un pedido que ya no está pendiente no se cambia: «Este pedido ya no está pendiente de entrega». Si no se
cargan los precios de hoy, el pedido dice «No se pudieron cargar los precios de este cliente» con «Reintentar», y hasta
tenerlos no se guarda ni se entrega. Con un producto que ya no se vende, desactivado o borrado en Inventario, no se guarda
y dice cuál, con el nombre que guarda su línea: ««Caja de miel» ya no se vende: quítalo del pedido.». El enlace de un
pedido que ya no existe lo dice, «Este pedido ya no existe», y deja la pantalla en un pedido nuevo. Si su cliente ya
no está (se eliminó su ficha o se borraron sus datos), no se cambia: dice «Este cliente ya no está disponible.» y vuelve a
**Pedidos**, donde se puede cancelar.
Por el asistente: «cambia el pedido P-2026-0142: 12 cajas de cerveza y entrega el lunes»; su tarjeta dice el pedido por
su número, todas las líneas con las que se queda, cada una con su producto y sus cajas, la entrega y la nota que cambian.
Un pedido que ya no está pendiente no saca tarjeta: dice por qué.
Implicados: SALES_ORDER-F05

### SALES_ORDER-F11 Cancelar un pedido pendiente
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Pedidos
Pasos:
1. En **Pedidos**, «⋮» → «Cancelar» de un pedido pendiente.
2. Sale «¿Cancelar P-2026-0142?» con su cliente y su total: «Volver» o «Cancelar pedido».
3. El pedido queda **cancelado** y sale «Pedido P-2026-0142 cancelado».
Entra: el pedido pendiente.
Sale: el pedido cancelado, que se queda en la lista; Pedidos de venta avisa (`sales_order.order.cancelled`). No mueve
stock ni factura nada.
Si falla: un pedido facturado no se cancela: «Este pedido ya no está pendiente de entrega»; la factura se corrige en
Facturación.
Implicados: SALES_ORDER-F08

### SALES_ORDER-F12 Repetir un pedido de la lista
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Pedidos
Pasos:
1. En **Pedidos**, «⋮» → «Repetir» de cualquier pedido.
2. Se abre **Nuevo pedido** con su cliente y sus cantidades, con los precios de hoy y sin los descuentos escritos a mano: «Líneas de
   P-2026-0137, con los precios de hoy».
3. Sigue como en un pedido nuevo.
Entra: el pedido que se repite.
Sale: las líneas en pantalla de un pedido nuevo.
Si falla: un producto que ya no se vende no entra. Si su cliente ya no está, no se repite: dice «Este cliente ya no está
disponible.» y sigue en **Pedidos**.
Implicados: SALES_ORDER-F02, SALES_ORDER-F03

### SALES_ORDER-F13 Unir dos fichas del mismo cliente
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En Clientes se unen dos fichas del mismo cliente.
2. Los pedidos de la ficha unida pasan a la que queda, con su nombre.
Entra: el aviso de fichas unidas de Clientes.
Sale: los pedidos de la ficha que queda. Repetido, no cambia nada.
Si falla: no aplica; lo hace el sistema solo, y un aviso que no se atiende se vuelve a intentar.
Implicados: CUSTOMER-F13

### SALES_ORDER-F14 Borrar los datos personales de un cliente (RGPD)
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En Clientes se borran los datos personales de una ficha.
2. Sus pedidos dejan de guardar su nombre: la lista, el pedido y la lista descargada en Excel, PDF o CSV dicen «Cliente
   borrado». Las líneas, las fechas, los importes y el estado se conservan; la factura conserva su copia, que es un
   documento fiscal.
Entra: el aviso de datos borrados de Clientes.
Sale: los pedidos de esa ficha sin su nombre. Repetido, no cambia nada.
Si falla: no aplica; lo hace el sistema solo, y un aviso que no se atiende se vuelve a intentar.
Implicados: CUSTOMER-F16

## Servicios: lo que entra y lo que sale

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los pedidos, con búsqueda por número o cliente, filtro de estado, orden y páginas (hasta 100) | ver | F08 | `sales_order.order.list` |
| Un pedido con sus líneas y su desglose y, si está facturado, cómo está hoy su factura, por su id o su número | ver | F06, F09, F10, F12 | `sales_order.order.get` |
| El pedido que se va a cambiar o a cancelar, rechazado si ya no está pendiente: lo que comprueba el asistente antes de su tarjeta; no es herramienta del asistente ni tiene ruta en la API | gestionar | F10, F11 | `sales_order.order.check_pending` |
| Los clientes para elegir, con su último pedido y lo que deben, y los tres recientes | ver | F01 | `sales_order.order.customers` |
| Lo habitual de un cliente (lo que ha pedido, con la cantidad de la última vez) y su último pedido, con los precios de hoy | ver | F02, F03 | `sales_order.order.usual` |
| El catálogo para un cliente: productos por categoría o búsqueda, con su precio sin IVA, su IVA y su stock | ver | F02 | `sales_order.order.catalog` |
| Unos productos con el precio de un cliente para sus cajas y el descuento de su regla de Tarifas, como el catálogo, para las líneas ya apuntadas al cambiar de cliente o de cajas | ver | F02 | `sales_order.order.prices` |
| El pedido que nombra una entrega, por su id o su número, o ninguno si es nuevo: lo que comprueba el asistente antes de la tarjeta de entregar y facturar; no es herramienta del asistente ni tiene ruta en la API | ver | F06 | `sales_order.order.find` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Guarda un pedido nuevo, pendiente de entrega | gestionar | F05 | `sales_order.order.create` |
| Cambia las líneas, la entrega y la nota de un pedido pendiente | gestionar | F10 | `sales_order.order.update` |
| Cancela un pedido pendiente | gestionar | F11 | `sales_order.order.cancel` |
| Entrega y factura un pedido (el que se guarda a la vez o uno pendiente), con los kilos reales y la forma de cobro | gestionar | F06, F07 | `sales_order.order.deliver` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Pedido nuevo | Guardar un pedido nuevo (también al entregar uno que no estaba guardado) | El pedido (`id`, `number`), el cliente (`customer_id`) y su total | `sales_order.order.created` |
| Pedido cambiado | Cambiar un pedido pendiente; también pasar sus pedidos a otra ficha o borrar el nombre de su cliente | El pedido (`id`, `number`) | `sales_order.order.updated` |
| Pedido cancelado | Cancelar | El pedido (`id`, `number`) | `sales_order.order.cancelled` |
| Pedido entregado | Entregar y facturar | El pedido (`id`, `number`), la factura (`invoice_id`, `invoice_number`), el cliente, el total y las líneas, cada una con su producto (`product_id`) y la cantidad entregada en la unidad del producto (`quantity`: cajas, o los kilos reales de uno al peso) | `sales_order.order.delivered` |

### A qué reacciona

| Aviso | De | Qué hace | Flujos | Servicio |
|---|---|---|---|---|
| Fichas unidas (`customer.customer.merged`) | Clientes | Pasa los pedidos de la ficha unida a la que queda | F13 | `sales_order.order.reassign` |
| Datos borrados (`customer.customer.erased`) | Clientes | Borra el nombre copiado en los pedidos de la ficha | F14 | `sales_order.order.forget_customer` |

### Lo que necesita de otras apps

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Clientes | Los clientes para elegir y la ficha del cliente | F01, F02 | `customer.customer.list`, `customer.customer.detail` |
| Inventario | Los productos activos, con su categoría, su stock, su unidad y su peso por caja; las categorías | F02 | `inventory.product.list`, `inventory.category.list` |
| Tarifas | El precio de cada producto para el cliente y sus cajas, y el descuento de su regla | F02, F05 | `pricing.price.resolve` |
| Impuestos | El tipo de IVA y el recargo de equivalencia de cada producto y, si su precio lleva IVA, el precio sin él | F02, F05 | `tax.rate.calculate` |
| Ventas | Si los precios del negocio llevan IVA («Los precios incluyen el IVA»); sin Ventas, sí | F02 | `sale.settings.get` |
| Facturación | Lo que debe cada cliente y lo que tiene vencido | F01 | `invoice.invoice.owed` |
| Facturación | Emitir la factura y, si se cobra en el momento, marcarla cobrada | F06 | `invoice.invoice.create`, `invoice.invoice.mark_paid` |
| Facturación | Cómo está hoy la factura de un pedido: por cobrar, vencida, cobrada o cancelada | F09 | `invoice.invoice.get` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver los pedidos de venta | sí | sí | sí | sí | `sales_order.view` |
| Tomar, cambiar, cancelar, entregar y facturar pedidos | sí | sí | sí | sí | `sales_order.manage` |

Los clientes, los productos, los precios y las facturas se leen y se escriben con el permiso de quien pide: el empleado
ya tiene los de ver clientes, productos y tarifas y los de ver y crear facturas.

## Para quien lo mantiene

- **Patrón**: el de Pedidos online. La app guarda su pedido (`SalesOrder`) y sus líneas (`SalesOrderLine`) y llama a
  las demás por sus operaciones con `base.operations.call`, sin importar sus modelos. `requires = ["customer",
  "inventory", "pricing", "invoice"]`; Impuestos llega con ellas y se llama por su nombre. Ventas no se requiere: si
  está, se lee su ajuste de IVA con `answer_if_on` como la plataforma.
- **Precio**: el de `pricing.price.resolve` con el cliente y la cantidad de la línea, con `tax_included=false` y, si el
  negocio tiene alguna tarifa activa con el impuesto incluido, también con `tax_included=true`, porque Tarifas solo compara
  precios de la misma base: gana el más bajo sin IVA, como compara Business Central, y a igual precio el de las tarifas
  sin IVA. La cantidad: sus cajas o,
  en uno al peso, sus kilos por el peso aproximado de la caja, en la unidad del producto, nunca menos de una caja o de un
  kilo. Así vale el precio por volumen de la tarifa desde su cantidad. El precio de una caja (o un kilo) es el
  `line_amount` de una sola; si las cajas llegan a otro precio, el `line_amount` de todas repartido entre ellas,
  redondeado al céntimo. Si ese precio lleva el IVA (su tarifa lo dice o, si sigue al negocio, el negocio vende con IVA
  incluido), se le quita con `tax.rate.calculate`. Las líneas van sin IVA, como en todo programa de venta a negocios.
  Importe de una línea = la cantidad × el precio con su descuento, redondeado al céntimo; el IVA, una vez por tipo sobre
  la base de ese tipo, y el recargo de equivalencia de ese tipo, aparte y redondeado por su lado sobre la misma base: lo
  mismo que cierra la factura. La línea guarda el IVA (`tax_rate`, el de la regla raíz de Impuestos) y el recargo
  (`surcharge_rate`, lo que suman sus componentes), nunca el tipo sumado (21 y 5,2, no 26,2). La pantalla vuelve a pedir el precio de las líneas
  (`sales_order.order.prices`, con sus cajas) al cambiar de cliente o las cajas de una línea.
- **Descuento de una regla**: el porcentaje escrito en la regla, o en su tramo (`rule_percent` de
  `pricing.price.resolve`), para las cajas de la línea; en una regla que no es un porcentaje («Compra 2, llévate 1», un
  importe por unidad), su `discount` pasado a porcentaje de su `line_amount` con dos decimales. Nunca se saca de los
  céntimos el de una regla que es un porcentaje: vienen redondeados, y un 5 % saldría 5,01 %. Es el descuento de la
  línea mientras no se escriba otro (`discount` de la línea en `null`, o sin él); la línea guarda el nombre de la regla en
  `rule` (vacío si el descuento se escribió o no hay regla). Como el importe es la cantidad por el precio de una caja ya descontado y redondeado al
  céntimo, igual que en la factura, «Compra 2, llévate 1» puede quedar a un céntimo por caja de pagar justo las que no
  son gratis (7 cajas a 3,18 €: 15,89 €, no 15,90 €). La línea guarda si su descuento se escribió (`discount_typed`,
  también un 0): al cambiar un pedido, la escrita lo conserva y las demás siguen a la regla que vale hoy.
- **Al peso**: un producto con unidad de peso (kg, g o t) cuyo precio va por una unidad de peso. La línea guarda las
  cajas, el peso aproximado por caja (el de Inventario, o un kilo si no dice ninguno) y, al entregar, los kilos reales.
  Mientras falte el peso, su importe y el total son estimados (`estimated`).
- **Versión**: el pedido sube su `version` con cada cambio de sus líneas, su entrega o su nota; la ventana de entrega
  manda la que leyó (`order_version`) y, si ya hay otra, `sales_order.order_changed` y nada se factura, como el cobro
  del TPV con su `order_version`.
- **IVA de hoy**: un pedido pendiente se lee (`sales_order.order.get`) con el tipo de IVA y el recargo de hoy en cada línea y su
  desglose y total con él, y `tax_changed` dice si alguno cambió desde que se tomó; no se guarda hasta entregarlo. Quien ve los pedidos y no
  Impuestos (`tax.view`) lo lee como se tomó.
- **Numeración**: `P-<año>-<NNNN>`, con un contador por año (`OrderCounter`) que sube con `UPDATE … RETURNING` en la
  transacción del pedido, nunca con una secuencia.
- **Entregar y facturar** (`sales_order.order.deliver`) es una sola operación: guarda el pedido si viene de pantalla,
  da a cada línea el tipo de IVA y el recargo de hoy de su categoría fiscal (`tax.rate.calculate`, los que toma la factura; sin regla,
  `sales_order.no_tax_rule` en su línea), emite la factura con `invoice.invoice.create` (una línea por línea del pedido, por las cajas o los kilos, con el precio
  ya descontado y la categoría fiscal del producto; a crédito, `due_date`), la marca cobrada con
  `invoice.invoice.mark_paid` si se cobra en el momento (en efectivo, la factura dice «Efectivo» como forma de pago),
  deja el pedido facturado con las cifras de la factura y graba `sales_order.order.delivered` en la misma transacción.
  Inventario lo escucha en su `events.py` y baja el stock, sin requerir esta app.
- **El nombre del cliente** se copia en el pedido para buscarlo y listarlo; Clientes avisa al unir y al borrar datos, y
  la copia sigue a la ficha.
- **Errores**: 422 `invalid_payload` por campo; 404 `not_found` («Este pedido ya no existe»); 409
  `sales_order.order_not_pending` («Este pedido ya no está pendiente de entrega»); 409 `sales_order.unweighed` («Falta
  pesar N líneas», con el campo de cada línea); 409 `sales_order.product_gone` (un producto que ya no se vende, por su nombre: el de
  Inventario o, si se borró, el que guarda la línea); lo que
  rechace Facturación llega tal cual; 403 `permission_denied`; 404 `app_inactive`.
- **Pruebas por flujo**: `tests/e2e/sales-order-*.spec.ts` recorre F01 a F12 en 390, 834 y 1440 (capturas
  `SALES-ORDER-<flujo>-<ancho>`).

## Lo que NO hace, a propósito

- No hace albaranes ni la factura que agrupa varios albaranes: un pedido se factura entero al entregarlo.
- No trabaja sin conexión.
- No mezcla cajas y unidades sueltas en la misma línea: la caja es el producto.
- No recoge la firma del cliente ni lleva rutas ni el stock de la furgoneta.
- No guarda condiciones de pago en la ficha del cliente: el vencimiento se elige al facturar.
