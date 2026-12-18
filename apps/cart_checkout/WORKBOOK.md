# Workbook — Carrito y pago (app)
Prefijo: CART_CHECKOUT
Alcance MVP: fuera del MVP (en la tienda; no viene en ninguna plantilla)
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `cart_checkout`. Se escribe **antes** que el código: no
> se programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Carrito y pago es una **libreta interna de carritos y pedidos**: guarda los carritos de un cliente o de
una visita anónima y los convierte en pedidos con su número y su estado. **No es el TPV y no cobra**:
«Pagado» lo marca una persona después de cobrar por otra vía, y nada de lo que hace es fiscal. Para
cobrar en el mostrador está **Ventas**.

### Qué guarda

Guarda **carritos** — de una persona (su email y su nombre) o de una visita anónima, que se distingue
por un **código de sesión** — con sus líneas (producto, cantidad y precio), y los convierte en
**pedidos** con número, direcciones, método de envío y de pago y un estado: **Iniciado**, **Pagado** o
**Fallido**, y **Completado**.

### Lo que no hace

Un pedido pagado y completado aquí **no** genera venta, ni factura, ni registro VeriFactu, ni
movimiento de caja, ni movimiento de stock, y nada de lo cobrado aquí llega a la AEAT. «Pagado» es un
estado que **una persona marca** después de cobrar por otra vía: la app no cobra, no habla con ninguna
pasarela y no pide importe ni justificante.

No tiene tienda ni página pública: solo la usa personal con sesión en el Hub.

### Quién la usa

- El **empleado**: solo mira los carritos y los pedidos.
- El **responsable**, el **administrador** y el **propietario**: además crean, abandonan y borran
  carritos, y marcan los pedidos como pagados, completados o fallidos.
- El **asistente**: hace lo mismo que la persona que le habla y, además, lo que la pantalla no ofrece:
  añadir y cambiar líneas, vaciar un carrito, iniciar un pedido y caducar los carritos vencidos.

## Referencia adoptada

El modelo de carrito y pedido de una tienda en línea (Shopify Checkout, WooCommerce, Odoo eCommerce):
carrito con código de sesión, pedido con número correlativo y estados iniciado → pagado o fallido →
completado. Se adopta **solo el modelo de estados**: la tienda pública, la pasarela de pago, los
impuestos, el envío y el stock de esas referencias **no existen aquí**.

## Antes de empezar

1. Carrito y pago no viene encendida con ningún tipo de negocio: se enciende desde la tienda de apps.
   No enciende ninguna otra app ni la necesita: se puede encender y apagar sola.
2. No tiene ajustes. La moneda de un carrito nuevo es la del negocio, la de su país (la que dice
   **Ajustes › Negocio**), salvo que quien lo crea por el asistente o la API diga otra.
3. Un carrito puede llevar fecha de caducidad; sin ella no caduca nunca.

## Pantallas

Carrito y pago se abre desde el menú y tiene dos pestañas, abajo: **Carritos** y **Pedidos**. La barra
de arriba dice «Carrito y pago» y la pestaña en la que estás. Lo que una persona no puede hacer no
aparece, y la app lo rechaza aunque lo intente por la API o por el asistente.

### Carritos

Una tabla con los carritos, el más reciente arriba: **Carrito** (el email de su cliente o, sin él, su
código de sesión), **Sesión**, **Estado** (Activo, Abandonado, Convertido, Expirado), **Ítems** y
**Total**, en la moneda de cada carrito. El buscador busca en la sesión, el email y el nombre, y el
embudo de la barra abre «Filtros», con una caja para la sesión, el estado, los ítems, el total y el
email. **Nuevo carrito** crea uno; cada fila ofrece **Abandonar** (solo un carrito activo) y
**Borrar**. Las líneas de un carrito no se ven ni se añaden en esta pantalla: eso lo hace el
asistente.

#### La tabla de carritos

Buscador «Buscar sesión o email…» (busca en el código de sesión, el email y el nombre), filtros por
columna tras el embudo de la barra, que abre «Filtros» — sesión y email por un trozo del texto, el
estado por lista, los ítems y el total «desde / hasta» —, orden por columna y 50 filas por página; en
una pantalla estrecha, lo que no cabe se ve al abrir la fila (primero se va la sesión, después los
ítems y por último el estado y el total; en el teléfono queda el carrito). Va ordenada por fecha de alta, el más reciente arriba. El total sale en la moneda del carrito
(uno creado en euros sigue en euros aunque el negocio cambie de país); el filtro de Total se escribe en
la moneda del negocio («12» son 12,00 zł en un negocio de Polonia y 12 ¥ en uno de Japón, donde no hay
céntimos) y compara el importe tal cual, sin convertir monedas. Se lee como en cualquier campo de importe
del Hub y como en las demás listas (hub#1196): se puede pegar con sus puntos de miles («1.250,50»,
«1,250.50», «2 500») o con el símbolo o el código de esa moneda («12,50 zł», «PLN 12,50»); uno que no se
puede leer no filtra y lo dice debajo de su caja con las palabras del campo de importe: «1.250», que puede
ser mil doscientos cincuenta o uno con veinticinco, «Este importe se puede leer de dos maneras…»; uno con el
símbolo de otra moneda o con letras, «Esto no es un importe. Escribe una cifra, por ejemplo 12,50.»; uno
negativo, «Este importe no puede ser negativo.». Mientras el negocio no ha contestado, un importe se lee
con dos decimales y no se avisa de nada; cuando contesta, el filtro se vuelve a leer en su moneda desde la
primera página.

#### Nuevo carrito

El botón **Nuevo carrito** abre el formulario «Nuevo carrito»: **Sesión** (obligatoria; «Guardar» no se
activa sin ella), **Email** y **Nombre**. Cada fila ofrece **Abandonar** (solo un carrito activo) y
**Borrar** (pide confirmación). **No hay pantalla de las líneas** de un carrito ni para añadirlas: eso
lo hace el asistente o la API.

### Pedidos

Una tabla con los pedidos, el más reciente arriba: **Pedido** (su número), **Email**, **Estado**
(Iniciado, Pagado, Fallido, Completado), **Pago** (el método de pago, como texto) y **Total**, en la
moneda del pedido. Un pedido fallido enseña su motivo debajo del estado. Cada fila ofrece la acción
que le toca: **Marcar pagado** (Iniciado, después de cobrar por otra vía), **Completar** (Pagado) y
**Fallar** (Iniciado o Pagado). Aquí no se crean pedidos: se inician desde un carrito con el
asistente.

#### La tabla de pedidos

Una tabla con **Pedido** (su número, siempre entero), **Email**, **Estado** (Iniciado, Pagado, Fallido,
Completado), **Pago** (el método de pago, texto) y **Total**, en la moneda del pedido. Buscador «Buscar
pedido o email…», filtros por columna tras el embudo de la barra (Pedido, Email, Estado, Pago y Total),
orden por columna y 50 filas por página, el más reciente arriba; en una pantalla estrecha, lo que no cabe se ve al abrir
la fila (primero se va el pago, después el email y por último el estado y el total; en el teléfono queda el número). Un pedido fallido
enseña su motivo entero debajo del estado.

Cada fila ofrece la acción que le toca: **Marcar pagado** (Iniciado), **Completar** (Pagado) y
**Fallar** (Iniciado o Pagado), que abre un formulario que pide el **motivo**. Mientras una acción de
fila trabaja, su botón gira y un segundo toque no hace nada. No hay botón para crear un pedido: nacen
del flujo CART_CHECKOUT-F08, desde un carrito, con el asistente o la API.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado. |
| Vacío | «Sin carritos.» o «Sin pedidos.»; con búsqueda o filtro, «Sin resultados». |
| Error | El aviso de la tabla con «Reintentar». Un rechazo de un formulario sale dentro del formulario, cada motivo debajo de su campo, sin perder lo tecleado, y cada campo rechazado pierde su motivo en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888); el de una acción de fila, en un aviso que flota y se va solo, sin mover la tabla. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está activa en este negocio». |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

Importes con el formato del idioma de quien mira y en la moneda de cada fila, con los decimales de esa
moneda (el yen no tiene céntimos); cantidades sin ceros de adorno («2», «0,5»).

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| CART_CHECKOUT-F01 | Crear un carrito | hecho |
| CART_CHECKOUT-F02 | Añadir una línea a un carrito | hecho |
| CART_CHECKOUT-F03 | Cambiar la cantidad de una línea o quitarla | hecho |
| CART_CHECKOUT-F04 | Vaciar un carrito | hecho |
| CART_CHECKOUT-F05 | Abandonar un carrito | hecho |
| CART_CHECKOUT-F06 | Borrar un carrito | hecho |
| CART_CHECKOUT-F07 | Caducar los carritos vencidos | hecho |
| CART_CHECKOUT-F08 | Iniciar el pedido desde un carrito | hecho |
| CART_CHECKOUT-F09 | Marcar un pedido como pagado | hecho |
| CART_CHECKOUT-F10 | Registrar que el pago falló | hecho |
| CART_CHECKOUT-F11 | Completar un pedido | hecho |
| CART_CHECKOUT-F12 | Consultar carritos, líneas y pedidos | hecho |
| CART_CHECKOUT-F13 | Avisar a otras apps de lo que ocurre | hecho |
| CART_CHECKOUT-F14 | Borrar los datos personales de un cliente | hecho |

Por el asistente, el carrito y el pedido dichos con palabras se buscan como los buscará la acción y la tarjeta enseña
el que encuentra: el carrito por su sesión, o por su cliente con el nombre completo que tiene el carrito («Cliente:
Ana García» cuando se dijo «ana»), y el pedido por su número. Al añadir una línea, vaciar, abandonar, borrar o iniciar
el pedido de un carrito, y al marcar un pedido pagado, fallido o completado, unas palabras que valen para varios
carritos o para ninguno, o un número que no es de ningún pedido, no sacan tarjeta: el asistente oye cuáles encajan, o
que no existe, y pregunta cuál. El cliente dicho junto a la sesión no sale en la tarjeta, porque la acción toma el
carrito por su sesión. El «sí» vale solo para lo que enseñó la tarjeta: si antes de confirmar lo dicho pasa a ser de
otro carrito o de varios, no se toca nada.

### CART_CHECKOUT-F01 Crear un carrito
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Carritos
Pasos:
1. En **Carritos** pulsa **Nuevo carrito**.
2. Escribe la **Sesión** (el código que distingue la visita, obligatorio) y, si quieres, **Email** y
   **Nombre**.
3. Pulsa **Guardar**: el formulario se cierra y el carrito sale en la lista como **Activo**, sin líneas
   y con total cero.
Entra: código de sesión (hasta 128 caracteres), email y nombre, de la persona; el asistente o la API
pueden dar además la moneda (código ISO 4217) y la fecha de caducidad.
Sale: un carrito activo en la moneda dicha o, si no se dice, la del negocio
(`cart_checkout.cart.created`).
Si falla: dentro del formulario, debajo de su campo: una sesión vacía; una sesión que ya usa otro
carrito no borrado («Ya hay un carrito con esa sesión.»); un email que no es un email; por el asistente
o la API, una moneda que no existe o una caducidad que ya pasó. Lo tecleado se conserva. Sin permiso, se
rechaza.
Implicados: BASE-F05

### CART_CHECKOUT-F02 Añadir una línea a un carrito
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: asistente
Pasos:
1. Pide al asistente añadir un producto a un carrito, diciendo el carrito (su sesión, o el email o el
   nombre del cliente), la referencia y el nombre del producto, la cantidad y el precio por unidad.
2. Confirma la tarjeta del asistente, que dice el carrito por su sesión (por ejemplo, sess_a1b2c3) o por
   su cliente con su nombre completo, nunca por su código interno; después, la línea (el producto, la
   cantidad como se escribe en el idioma de la persona y el precio por unidad en la moneda del carrito) y
   la referencia («Pedro García · Bravas (ración) · 4 · 6,00 € · BRAVAS»). Si lo dicho no es ningún carrito
   o vale para varios, no sale tarjeta: el asistente pregunta cuál.
3. La línea queda guardada y los totales del carrito (ítems e importe) se recalculan.
Entra: el carrito; referencia y nombre del producto (texto libre: no se comprueban contra el
catálogo), SKU y atributos de variante (talla, color…) opcionales, cantidad mayor que cero y como mucho
1 000 000 (hasta tres decimales: «0,5») y precio por unidad en céntimos, que **dice quien llama**.
Sale: la línea con su total (cantidad × precio, redondeado al céntimo, la mitad hacia arriba), los
totales del carrito y su última actividad (`cart_checkout.item.added`).
Si falla: carrito que no existe («Ese carrito no existe en este negocio.»); varios carritos para lo
dicho (los nombra y pide cuál); carrito que no está activo, también uno vencido («Este carrito ya no
admite cambios: está Abandonado.»); referencia o nombre vacíos, cantidad cero, negativa o de más de
1 000 000, precio negativo: cada uno en su campo; un total de la línea, o del carrito con ella, por encima
de lo que cabe en un carrito (casi cien mil millones en una moneda con céntimos), debajo de la cantidad.
No se guarda nada.
Implicados: ninguno

### CART_CHECKOUT-F03 Cambiar la cantidad de una línea o quitarla
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: asistente
Pasos:
1. Pide al asistente cambiar la cantidad de una línea, o quitarla.
2. Confirma la tarjeta, que dice la línea por su producto (por ejemplo, Champú), nunca por su código
   interno.
3. Con cantidad mayor que cero la línea cambia y su total se recalcula con el precio guardado en la
   línea; con cantidad cero la línea se quita. También existe la orden «quitar línea», que solo quita.
4. Los totales del carrito se recalculan en la misma operación.
Entra: la línea (su id) y la cantidad; el precio lo lee el Hub de la línea, nunca de quien llama.
Sale: la línea cambiada o quitada, los totales del carrito y su última actividad
(`cart_checkout.item.updated`, con `removed: true` cuando la cantidad es cero;
`cart_checkout.item.removed` sale de «quitar línea»).
Si falla: línea que no existe; carrito que ya no está activo; cantidad negativa o de más de 1 000 000; un
total por encima de lo que cabe en un carrito, debajo de la cantidad. No cambia nada.
Implicados: ninguno

### CART_CHECKOUT-F04 Vaciar un carrito
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: asistente
Pasos:
1. Pide al asistente vaciar un carrito.
2. Confirma la tarjeta, que dice el carrito por su sesión (por ejemplo, sess_a1b2c3) o por su cliente con
   su nombre completo, nunca por su código interno.
3. Se quitan todas sus líneas y los totales vuelven a cero; el carrito sigue **Activo**.
Entra: el carrito.
Sale: el carrito sin líneas, totales a cero (`cart_checkout.cart.cleared`). Vaciar uno que ya estaba
vacío no cambia nada ni avisa.
Si falla: carrito que no existe o que no está activo. No cambia nada.
Implicados: ninguno

### CART_CHECKOUT-F05 Abandonar un carrito
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Carritos
Pasos:
1. En **Carritos**, en la fila de un carrito activo, pulsa **Abandonar**.
2. El carrito pasa a **Abandonado** y conserva sus líneas. El asistente puede dar un motivo, que queda
   en el carrito.
Entra: el carrito y un motivo opcional (hasta 500 caracteres).
Sale: estado Abandonado (`cart_checkout.cart.abandoned`).
Si falla: solo se abandona un carrito activo; en otro estado se rechaza diciendo en cuál está, encima de
la tabla, y no cambia nada.
Implicados: ninguno

### CART_CHECKOUT-F06 Borrar un carrito
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Carritos
Pasos:
1. En **Carritos**, en la fila, pulsa **Borrar**.
2. Confirma «¿Borrar el carrito sess_a1b2c3?» con **Borrar**; **Cancelar** lo deja como estaba.
3. El carrito desaparece de la lista. El asistente pide confirmación reforzada (acción peligrosa)
   y dice el carrito por su sesión o por su cliente con su nombre completo.
Entra: el carrito.
Sale: el carrito borrado en cualquier estado, también Convertido (`cart_checkout.cart.deleted`). Sus
pedidos siguen existiendo y su sesión queda libre para otro carrito.
Si falla: un carrito que no existe (o ya borrado) se rechaza; no cambia nada.
Implicados: ninguno

### CART_CHECKOUT-F07 Caducar los carritos vencidos
Estado: hecho
Actor: sistema (tarea programada), administrador, asistente
Pantalla: Carritos (el estado)
Pasos:
1. Un carrito activo cuya fecha de caducidad ya pasó **se lee como Expirado** en la lista, en el
   filtro por estado y en lo que contesta el asistente, y ya no admite cambios ni pedidos.
2. En el primer cuarto de hora desde su caducidad, la tarea de la app lo deja guardado como Expirado;
   mientras ningún carrito activo tiene caducidad, no corre. También se puede pedir al asistente o a la API
   «caducar los carritos vencidos».
Entra: nada; la hora la pone el Hub.
Sale: los carritos vencidos pasan a Expirado y la orden dice cuántos
(`cart_checkout.cart.expired`, con el número; sin ninguno no avisa).
Si falla: sin carritos vencidos contesta «0» y no avisa. Un carrito sin caducidad no caduca nunca. Con la
lista ya abierta, un carrito que vence en ese momento sigue pintado «Activo» hasta que la lista se vuelve a
leer: con la pasada de la tarea que lo deja Expirado, con el siguiente cambio, al volver a abrirla o con la
relectura de seguridad del Hub (cada 5 minutos). Cuando la orden la da alguien del negocio, por el asistente o la API, la lista abierta se pone
al día en ese momento.
Implicados: ninguno

### CART_CHECKOUT-F08 Iniciar el pedido desde un carrito
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: asistente
Pasos:
1. Pide al asistente iniciar el pedido de un carrito y, si quieres, el email del cliente, las
   direcciones de envío y de facturación, el método de envío, el método de pago y unas notas.
2. Confirma la tarjeta, que dice el carrito por su sesión (por ejemplo, sess_a1b2c3) o por su cliente con
   su nombre completo, nunca por su código interno.
3. Aparece en **Pedidos** un pedido **Iniciado** con número `OS-AAAAMMDD-NNNN` (correlativo por día
   del negocio, sin huecos) y el total del carrito copiado en ese momento, en su moneda.
Entra: el carrito; el email del cliente (sin él, el del carrito); direcciones (si falta la de
facturación se copia la de envío); métodos de envío y de pago (texto) y notas.
Sale: un pedido Iniciado con el total del carrito en ese instante (`cart_checkout.checkout.initiated`).
El carrito sigue activo, así que se pueden cambiar sus líneas e iniciar otro pedido, con el número
siguiente; el total del pedido ya no cambia.
Si falla: carrito que no existe, que no está activo (también vencido) o sin líneas; email que falta o
que no es un email. No se crea pedido, **no se gasta número** y no avisa.
Implicados: ninguno

### CART_CHECKOUT-F09 Marcar un pedido como pagado
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pedidos
Pasos:
1. Cobra al cliente fuera de esta app.
2. En **Pedidos**, en la fila de un pedido Iniciado, pulsa **Marcar pagado**.
3. El pedido pasa a **Pagado** con la hora del pago.
Entra: el pedido (por su número o su id).
Sale: estado Pagado y hora del pago (`cart_checkout.order.paid`). No se cobra ni se pide importe, medio
ni justificante, y no se crea venta, factura, registro fiscal, movimiento de caja ni de stock. El
asistente pide confirmación reforzada y dice el pedido por su número (OS-AAAAMMDD-NNNN).
Si falla: solo se marca un pedido Iniciado; en otro estado se rechaza diciendo en cuál está. El
empleado no puede.
Implicados: ninguno

### CART_CHECKOUT-F10 Registrar que el pago falló
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pedidos
Pasos:
1. En **Pedidos**, en la fila de un pedido Iniciado o Pagado, pulsa **Fallar**.
2. Escribe el **motivo** (obligatorio; «Fallar pedido» no se activa sin él) y pulsa **Fallar pedido**;
   **Mantener** lo deja como estaba.
3. El pedido pasa a **Fallido** y enseña su motivo entero debajo del estado.
Entra: el pedido y el motivo (hasta 500 caracteres).
Sale: estado Fallido, el motivo y la hora (`cart_checkout.order.failed`). Un pedido ya Pagado también
puede fallar: **no deja rastro de devolución** (no hay devoluciones en esta app). El carrito
sigue como estaba. El asistente pide confirmación reforzada y dice el pedido por su número.
Si falla: un pedido Completado o ya Fallido se rechaza; un motivo vacío, debajo de su campo, sin perder
lo escrito.
Implicados: ninguno

### CART_CHECKOUT-F11 Completar un pedido
Estado: hecho
Actor: responsable, administrador, propietario, asistente
Pantalla: Pedidos
Pasos:
1. En **Pedidos**, en la fila de un pedido Pagado, pulsa **Completar**.
2. El pedido pasa a **Completado** y su carrito, a **Convertido**, en la misma operación.
Entra: el pedido.
Sale: pedido Completado con su hora y carrito Convertido (`cart_checkout.order.completed`). Nada
fiscal ni de stock. Si el carrito ya estaba borrado, el pedido se completa igual.
Si falla: solo se completa un pedido Pagado; en otro estado se rechaza diciendo en cuál está.
Implicados: ninguno

### CART_CHECKOUT-F12 Consultar carritos, líneas y pedidos
Estado: hecho
Actor: empleado, responsable, administrador, propietario, asistente
Pantalla: Carritos, Pedidos
Pasos:
1. Abre **Carritos** o **Pedidos**.
2. Busca por sesión, email o nombre (carritos) o por número de pedido o email (pedidos) y ordena. Para
   filtrar, toca el embudo de la barra: abre «Filtros» con una caja por dato (el Total,
   como se escribe o se pega: «12», «12,50», «1.250,50», «2 500»); **Aplicar** filtra y lo cierra, y el embudo
   cuenta los filtros en uso.
3. Las líneas de un carrito y el detalle de un pedido (direcciones, métodos, fechas, notas) se leen con
   el asistente o la API: un carrito por su sesión o por el email o el nombre de su cliente, un pedido
   por su número.
Entra: permiso «ver carritos» (el empleado lo tiene).
Sale: listas de 50 filas (hasta 100 por petición). Cantidades con sus decimales, importes en la unidad
menor de la moneda de la fila (los céntimos; el yen no tiene) con la moneda y sus decimales. Quien creó o
cambió por última vez un carrito o un pedido sale por su nombre o, si su cuenta no tiene, por lo que va antes de
la @ de su correo, nunca el correo entero, también en los de antes.
Si falla: error de carga con «Reintentar»; sin permiso, «No tienes permiso»; un importe de Total que no
se puede leer, lo que diría el campo de importe («Esto no es un importe. Escribe una cifra, por ejemplo
12,50.», o las dos lecturas de «1.250») debajo de su caja, sin filtrar.
Implicados: BASE-F119

### CART_CHECKOUT-F13 Avisar a otras apps de lo que ocurre
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Cada cambio de los flujos anteriores deja un aviso en el outbox del Hub en su misma transacción.
2. Las dos pantallas se actualizan solas con lo que cambió.
Entra: el cambio que lo provoca.
Sale: trece avisos (`cart.created`, `cart.abandoned`, `cart.deleted`, `cart.cleared`, `cart.expired`,
`item.added`, `item.updated`, `item.removed`, `checkout.initiated`, `order.paid`, `order.failed`,
`order.completed` y `customer.erased`), con el prefijo `cart_checkout.`.
Solo los escucha Automatizaciones, que puede arrancar una automatización con cualquiera de ellos; ninguna
otra app del Hub los escucha.
Si falla: un cambio rechazado no deja ni el cambio ni el aviso.
Implicados: FLOW-F21 (Automatizaciones arranca con cualquier aviso del negocio)

### CART_CHECKOUT-F14 Borrar los datos personales de un cliente
Estado: hecho
Actor: responsable, administrador, propietario, asistente; el personal de la plataforma desde el admin
Pantalla: asistente; admin del Hub (acción «Borrar los datos personales de sus clientes»)
Pasos:
1. Un cliente pide que se borren sus datos (derecho de supresión, RGPD).
2. Pide al asistente borrar los datos del cliente con su email exacto, o el personal de la plataforma
   marca sus carritos o pedidos en el admin y lanza la acción.
3. Confirma la tarjeta (acción peligrosa: no se deshace).
Entra: el email exacto del cliente (sin distinguir mayúsculas).
Sale: todos los carritos con ese email, también los borrados, se quedan sin email, nombre, notas ni
motivo de abandono; todos los pedidos con ese email o de esos carritos, sin email, direcciones, notas ni
motivo de fallo. Número, importes, estados y fechas se quedan. Dice cuántos carritos y pedidos cambió
(`cart_checkout.customer.erased`, con los dos números y nunca el email; si no había nada, no avisa).
Si falla: un email vacío o que no es un email, en su campo. Sin permiso «gestionar carritos», se rechaza.
En el admin, sin hub elegido no hace nada y lo dice.
Implicados: ninguno

## Carrito y pago: lo que entra y lo que sale

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué da | Flujos |
|---|---|---|
| `cart_checkout.cart.list` | Carritos, con búsqueda, filtros, orden y páginas de hasta 100. | F12 |
| `cart_checkout.cart.get` | Un carrito con sus líneas, por id, sesión o cliente (email o nombre). | F12 |
| `cart_checkout.item.list` | Las líneas de un carrito, con búsqueda, filtros y páginas. | F12 |
| `cart_checkout.item.get` | Una línea por su id. | F12 |
| `cart_checkout.order.list` | Pedidos, con búsqueda, filtros, orden y páginas de hasta 100. | F12 |
| `cart_checkout.order.get` | Un pedido con todo (direcciones, métodos, fechas, notas), por id o número. | F12 |
| `cart_checkout.cart.find` | El carrito que una acción toma por lo dicho (id, sesión o cliente), como lo busca ella: lo que lee la tarjeta del asistente para nombrarlo y lo que comprueba antes de sacarla. Pide gestionar carritos o cobrar; no es herramienta del asistente ni tiene ruta en la API. | F02, F04, F05, F06, F08 |
| `cart_checkout.order.find` | El pedido que una acción toma por su número, igual. Pide cobrar. | F09, F10, F11 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Permiso | Flujos |
|---|---|---|---|
| `cart_checkout.cart.create` | Crea un carrito | gestionar carritos | F01 |
| `cart_checkout.cart.mark_abandoned` | Abandona un carrito activo | gestionar carritos | F05 |
| `cart_checkout.cart.delete` | Borra un carrito (peligrosa) | gestionar carritos | F06 |
| `cart_checkout.cart.clear` | Vacía un carrito activo | gestionar carritos | F04 |
| `cart_checkout.cart.cleanup_expired` | Caduca los carritos vencidos (también la tarea) | gestionar carritos | F07 |
| `cart_checkout.item.add` | Añade una línea | gestionar carritos | F02 |
| `cart_checkout.item.update` | Cambia la cantidad (0 la quita) | gestionar carritos | F03 |
| `cart_checkout.item.remove` | Quita una línea | gestionar carritos | F03 |
| `cart_checkout.checkout.initiate` | Inicia un pedido desde un carrito | cobrar | F08 |
| `cart_checkout.order.mark_paid` | Marca un pedido pagado (peligrosa) | cobrar | F09 |
| `cart_checkout.order.fail` | Marca un pedido fallido con su motivo (peligrosa) | cobrar | F10 |
| `cart_checkout.order.complete` | Completa un pedido pagado y convierte su carrito | cobrar | F11 |
| `cart_checkout.customer.erase` | Borra los datos personales de un cliente por su email (peligrosa) | gestionar carritos | F14 |

### Lo que avisa

Los trece avisos de CART_CHECKOUT-F13. Solo salen cuando el cambio ocurrió.

### A qué reacciona y lo que necesita de otras apps

Nada. No lee ni escribe en otras apps: producto, referencia, SKU y precio son texto y números libres,
sin vínculo con Inventario, y el cliente es un email y un nombre sin vínculo con Clientes.

### Quién puede qué

| Permiso | Qué deja hacer | Quién lo tiene |
|---|---|---|
| `cart_checkout.view_cart` | Ver carritos, líneas y pedidos | todos, también el empleado |
| `cart_checkout.manage_cart` | Crear, abandonar, borrar, vaciar y caducar carritos; añadir, cambiar y quitar líneas; borrar los datos personales de un cliente | responsable, administrador, propietario |
| `cart_checkout.checkout` | Iniciar pedidos y marcarlos pagados, fallidos o completados | responsable, administrador, propietario |

## Para quien lo mantiene

### Decisión: una libreta interna, fuera de las plantillas

- Es una libreta interna sin tienda, fuera del MVP: `verticals = []` (ninguna plantilla la trae al darse
  de alta) y `listed = True` (en la tienda, desde donde la enciende quien la quiera), como `payment`.
- `requires = []`: guarda producto, SKU y precio como **texto libre** (`product_ref`, `product_name`,
  `sku`, sin `product_id`) y al cliente como **email y nombre** (sin `customer_id`): no hay FK hacia
  `inventory` ni hacia `customer`, y por eso tampoco reacciona a
  `customer.customer.merged/erased`. Enlazar el carrito con una ficha o las líneas con el catálogo es
  ampliar el alcance: queda fuera.
- La descripción del asistente dice expresamente que **no es el TPV** y que no cobra, para que nunca la
  elija ante «registra el cobro» en vez de Ventas.

### Decisiones de alcance

- **Varios pedidos por carrito, a propósito**: mientras el carrito
  está activo se puede iniciar otro pedido, con el número siguiente y el total de ese momento
  (CART_CHECKOUT-F08). Completar uno convierte el carrito (F11) y, desde entonces, ya no inicia más.
- **El canal online hacia Ventas está aplazado** (cart_checkout#12, el paraguas «el pedido desemboca
  en una venta»): sin tienda, sin pasarela y sin venta ni factura (ver «Lo que NO hace»). Si vuelve,
  es una ampliación con su propio flujo, no un arreglo de esta app.
- **En la Tienda** (`listed = True`), aunque «Pagado» es una marca a mano que deja el pedido fuera de la
  cadena fiscal: si debe seguir en ella está señalado en `PLAN-HUB.md`, para decidirlo aparte.

### Cómo está hecho

- Modelos (`models.py`, PK UUIDv7): `Cart`, `CartItem`, `Order` y `OrderCounter` (último número por
  día). Importes en céntimos (`BigIntegerField`); cantidades `Decimal` con tres decimales, como `sale` e `inventory`.
- **Quién actúa** (`created_by` y `updated_by` de carritos, líneas y pedidos) se guarda como lo lee un compañero:
  `_actor` (`services/carts.py`) nombra con `actor_name` de `base.queries.people`, la misma pieza que Caja, Mesas y Cocina:
  el nombre de Mi perfil o el de la cuenta o, sin ninguno, lo que va antes de la @ de su correo, porque el correo de
  un compañero solo llega a quien ve el contacto del equipo (BASE-F119). Lo guardado antes con un correo lo limpió una
  vez la migración `0004_actors_without_address`, en la base de datos de cada negocio.
- **Borrar un carrito es lógico** (`deleted_at`): sus pedidos siguen apuntándole. La sesión es única
  solo entre carritos no borrados (restricción parcial de la base). Las líneas quitadas se borran de
  verdad.
- **Caducidad**: el estado efectivo se calcula al leer (activo + `expires_at` pasado = `expired`), en
  las listas, el detalle, el filtro y las guardas de las acciones. `cart_checkout.cart.cleanup_expired`
  lo guarda; la tarea `expire_overdue_carts` (`*/15 * * * *`, en UTC, `catch_up: collapse`) la declara
  `apps.py` por demanda: su `pending`, `cart_checkout.cart.next_expiry` (`queries/scheduled_pending.py`, solo del
  sistema), dice la menor `expires_at` de los carritos activos sin borrar con caducidad (`expiring_carts`, el mismo
  filtro que usa `cleanup_expired`), o ninguna, y entonces el worker no entra en el negocio por ella; si la hay,
  corre en el primer cuarto de hora desde esa hora. La hora se rehace al terminar cada ejecución y al final de cada
  visita: crear un carrito graba su evento y su aviso trae la visita. La corre el worker del Hub (`base.scheduler`;
  `tests/test_scheduled_expiry.py` y `tests/test_scheduled_pending.py`), en
  cada negocio, en su BD y con su ámbito (`base.hub_visits`): su aviso llega a las listas abiertas en
  ese negocio y a ninguna de otro (`base/tests/test_scheduled_task_notice_channel.py`).
- **Numeración sin huecos**: `OS-AAAAMMDD-NNNN` con el día del negocio, en su zona (`base.business.business_zone`, hub#771; un cambio
  de zona sigue la cuenta de ese día, nunca repite número), del contador del día subido con `UPDATE … RETURNING` dentro de la transacción del pedido; nunca una secuencia. Todas las
  comprobaciones van antes, así que un rechazo no gasta número. Probado con hilos y sesiones reales.
- Cada acción sobre un carrito, una línea o un pedido **bloquea su fila** (`select_for_update`): dos
  personas a la vez van una detrás de otra y la segunda oye por qué.
- Totales: `line_total = cantidad × precio` redondeado al céntimo con `ROUND_HALF_UP`; los del carrito
  se recalculan con una suma en la base en la misma transacción.
- Rechazos con su código: 404 `cart_checkout.cart_not_found`, `item_not_found`, `order_not_found`;
  409 `cart_checkout.session_taken`, `cart_not_active`, `cart_empty`, `cart_ambiguous`,
  `invalid_transition`; 422 por campo.
- Referencias humanas para el asistente y la voz: un carrito por su sesión, o por el email exacto o un
  trozo del nombre de su cliente. Si encajan varios carritos de **un mismo cliente** (mismo email sin
  mayúsculas, o mismo nombre completo sin mayúsculas ni espacios de más) y solo uno está activo, es ese;
  si son de clientes distintos («ana» es un trozo de «Mariana») o hay varios activos, 409
  `cart_checkout.cart_ambiguous` con sus sesiones, aunque solo uno esté activo. Un pedido, por su número.
- Lo dicho con palabras, como lo encontrará la escritura (hub#3364, BASE-F97): la sesión y el cliente de
  `CartRefIn` y el número de `OrderRefIn` llevan la marca que los lee con `cart_checkout.cart.find` y
  `cart_checkout.order.find` (`queries/said.py`, sin herramienta ni ruta), que buscan con `find_cart` y
  `find_order`, los mismos que la escritura; el cliente, con `unless` de `cart_id` y `session_token`, porque la
  escritura no lo mira si llega uno de ellos. Las ocho escrituras que toman un carrito o un pedido declaran `check`
  con esa lectura: unas palabras que encajan con varios o con ninguno vuelven al modelo y la huella de la tarjeta
  lleva el id encontrado. Cada lectura pide lo que piden sus escrituras, nunca «ver carritos»: la del carrito,
  gestionar carritos o cobrar (con `require_any` de `base/permissions.py`, dentro de la propia lectura, entre las
  abiertas de `tests/test_guardrails_permissions.py`), y la del pedido, cobrar. Devuelven solo con qué se nombra lo encontrado
  (`schemas/said.py`). El carrito y el cliente no se cruzan con Clientes: aquí el cliente es el email y el nombre
  que guarda el carrito.
- Topes: una línea lleva como mucho 1 000 000 unidades (422 en el esquema) y ni su total ni el del
  carrito pasan de `MAX_AMOUNT` (9 999 999 999 999 unidades menores, 99 999 999 999,99 con dos decimales;
  422 bajo `quantity` antes de escribir): un producto
  mayor desbordaba el `bigint` de la base (un 500).
- Asistente: toda operación declara `ai` con `description` y `risk` (`high` en marcar pagado, fallar,
  borrar y borrar los datos de un cliente) y todo campo de entrada su `description`. `expose_api=True` en
  todas. Declaran también sus `asks`, lo que una persona escribe para pedir cada una, en `en` y `es`
  (hub#1100): `cart_checkout` está en `LIVE_ASSISTANT_ASKS_REQUIRED` y `base/tests/test_assistant_asks.py`
  exige que cada frase traiga su herramienta entre las diez primeras, por rol. Sin ellos, vaciar un
  carrito (F04) y añadir una línea (F02) quedaban fuera de las 40 herramientas que se ofrecen en un turno,
  y cambiar la cantidad de una línea (F03) salía por detrás de `inventory.product.update`, que fue lo que
  el modelo cambió. Sus palabras propias (`assistant_synonyms`, en `apps.py`) suman dos grupos: «cesta» y «carrito» son el carrito
  (`cart_checkout.cart`), y «unidades» o «cantidad» la cantidad que toma una línea (`quantity`; «cantidad»
  nunca es una unidad de medida de Inventario). «Línea» no lleva sinónimo hacia las líneas del carrito
  (`item`): es la de las cuentas del TPV (`sale.order.*_line`) y les robaría el puesto. Los asks en inglés
  de los pedidos no dicen «order», que el Hub lee como la cuenta del TPV («cuenta»), ni los de leer y
  quitar líneas «total»: empujaban asks de Ventas y Mesas fuera de las diez primeras. Tampoco nombran a
  las personas de las sondas de la QA («Ana», «Marta»): con ellas, cualquier frase de otra app sobre
  «Ana QA» subía las herramientas del carrito y una de Citas salía de las 40. Y la lectura de un pedido no
  dice «pedido» en español, que es también lo que «han pedido» en una mesa (`sale.order.get`). El Hub no
  conoce el verbo «vaciar»: vaciar llega por sus `asks` y por «cesta».
  `tests/test_assistant_asks.py` mide con las frases reales de la QA de la capa 2
  (`tests/e2e/qa/probes/owner-es-cart_checkout-2026-11-08.json`), nunca con los propios `asks`: cada una
  ofrece su herramienta, la de cambiar la cantidad antes que la ficha de producto, la de vaciar una cesta
  que sigue activa antes que borrarla o quitarle una línea y, con las que cambian o quitan una línea, una
  lectura del carrito que da su id (la de cambiar la cantidad, por la búsqueda de las líneas de un carrito); el empleado solo recibe las seis lecturas.
- Datos personales (CART_CHECKOUT-F14): `cart_checkout.customer.erase` vacía email, nombre, notas y
  motivo de abandono de los carritos con ese email (también los borrados) y email, direcciones, notas y
  motivo de fallo de sus pedidos, en una transacción con las filas bloqueadas; su aviso lleva los números,
  nunca el email. El email de un pedido admite quedar vacío (migración 0002).
- El admin de Django del Hub tiene **CRUD completo** sobre los cuatro modelos (PLAN §17); una
  escritura del admin no pasa por las reglas ni deja aviso. Su acción «Borrar los datos personales de sus
  clientes» (carritos y pedidos) sí es la operación, sobre el hub elegido en el admin.

### Cómo son las páginas

- `frontend/pages/CartsPage.vue` y `OrdersPage.vue`, con la barra de pestañas de `useAppTabs` (las entradas del
  menú que la persona puede abrir).
  Listas con `DataTable` de servidor (`useServerTable` + `useLiveList` comunes del Hub, en `base/frontend/lib/`),
  formularios en `FormModal` (`CartFormModal`, `FailOrderModal`), confirmación de borrar con
  `useConfirm`, importes y cantidades con `lib/format.ts`.
- La barra de arriba lleva el nombre de la app (`cart_checkout.title`); la pestaña la
  añade el shell.
- Los importes agrupan los millares también con cuatro cifras (`useGrouping: 'always'`: el CLDR del
  español deja `1234,56 €`; hub#1090). El filtro de Total es `{ type: 'range', amount: true }` y se lee con el
  lector común de las listas (hub#1196): `filterCents` y `amountFilterErrors` de `base/frontend/lib/money.ts`
  (sobre `parseMoney` de `@erplora/ui`) sobre `TOTAL_BOUNDS`; las dos páginas corren la tabla de textos de
  `base/frontend/__tests__/amount-filter.ts` (pm#521).
- Moneda (flujo `cart-checkout-business-currency`, BASE-F50): `business_currency(ctx)` (`queries/reads.py`) es
  `base.operations.business_currency(ctx.scope)` (la del país del negocio; en el hub propio de ERPlora, la del
  país de su emisor) y solo la usa el alta de un carrito sin `currency`; el modelo no tiene valor por defecto
  (migración 0003, solo de estado). Cada fila de carrito y de pedido lleva `currency_decimals`
  (`base.business.currency_decimals`, CLDR: 2 en HUF, que `Intl` da sin decimales) y la pantalla la pinta con
  `formatMoney(…, recordMoney(row))`. El filtro de Total se lee con `useBusinessMoney()` de
  `base/frontend/lib/money` («—» mientras no contesta); un `watch` de su moneda
  y sus decimales vuelve a leer un Total ya tecleado desde la primera página.
- La columna del número de pedido tiene ancho mínimo (`minWidth: '10.5rem'`) y el motivo de un pedido
  fallido parte en líneas dentro de su celda: cortados, dos pedidos del día se leían iguales.
- Lo que falta de `@erplora/ui` está en `UI-REQUESTS.md` (iconos y piezas copiadas).
- e2e: `tests/e2e/cart-checkout-flows.spec.ts` (las pantallas, en 390, 834 y 1440), `-api.spec.ts` (los
  flujos sin pantalla, por la API real) y `-employee.spec.ts` (el empleado solo mira), con
  `cart-checkout-helpers.ts`.

## Lo que queda fuera

- **Iconos propios** (`ion:bag-check-outline` y `ion:checkmark-done-outline`) y las
  **piezas compartidas** que la app lleva copiadas (tabla de servidor viva, lector de importes): pedidos
  en `UI-REQUESTS.md`, sin llegar a `@erplora/ui`.

## Lo que NO hace, a propósito

- No tiene tienda ni página pública: nadie sin sesión crea carritos ni pedidos.
- No cobra: «Pagado» es una marca manual; no hay pasarela, medio de pago ni importe cobrado.
- No genera venta, factura, registro VeriFactu, movimiento de caja ni de stock. Nada de lo cobrado aquí
  llega a la AEAT.
- No valida el precio ni el producto contra Inventario, ni calcula impuestos, envío o descuentos.
- No se enlaza con Clientes ni con Pagos.
- No avisa de carritos abandonados.
- No borra solo los datos personales al borrar un carrito (el borrado es lógico): para eso está
  CART_CHECKOUT-F14, que los vacía en carritos (también borrados) y pedidos cuando el cliente lo pide.
  El código de sesión, el número, los importes y las líneas (producto y precio) se quedan.
