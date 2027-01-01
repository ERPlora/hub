# Workbook — Redsys (app)
Prefijo: REDSYS
Alcance MVP: restaurante (en la tienda; no viene en ninguna plantilla: la enciende el negocio que ya tiene un TPV virtual de su banco)
Estado de la app: completa (2026-12-05)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `redsys`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Redsys deja que el cliente sentado a la mesa pague su cuenta con la tarjeta desde su móvil: escanea el QR de su mesa,
ve lo que ha consumido, paga en la página segura de su banco y pasa por caja a recoger su tique. En el TPV la cuenta
queda cobrada y la mesa libre. Es para el negocio que ya tiene un TPV virtual de su banco: el dinero va directo a su
cuenta y ERPlora no cobra nada por cada pago.

### En detalle

- **Se paga la cuenta entera**, lo que está sin cobrar en la cuenta de la mesa. Dividirla o pagar una parte se hace con
  el personal, en el TPV.
- **La tarjeta nunca pasa por el Hub.** El cliente la escribe en la página de Redsys, que también hace la comprobación
  del banco (el código del móvil o la app del banco). Si el banco del negocio tiene Bizum activo en ese TPV virtual, la
  misma página lo ofrece.
- **Solo vale la confirmación de Redsys**, firmada con la clave del negocio. Que el móvil del cliente vuelva o no a la
  página de la mesa no cuenta: puede cerrarla antes.
- **Se cobra como cualquier cuenta**: la venta, su tique con su documento fiscal, lo que se manda a cocina y la mesa que
  queda libre salen por el cobro de siempre, con la forma de pago «Pago online».
- **Nadie paga dos veces.** La cuenta no se bloquea en el TPV mientras el cliente paga; si el camarero la cobra o la
  cambia antes de que llegue la confirmación, el pago del cliente se devuelve entero, solo.
- **El tique se recoge en caja.** Sale por la impresora de tiques al confirmarse el pago; si no salió, el centro de
  avisos lo pide y se imprime desde **Pagos online**.
- **Devolver o anular la venta en el TPV** devuelve el dinero a la misma tarjeta.
- **Los encargos** para recoger y a domicilio se pagan al recogerlos o al recibirlos, con esta app o sin ella.
- **En pruebas no se cobra nada**: un pago hecho con el TPV virtual de pruebas enseña que los datos están bien y la
  cuenta de la mesa sigue abierta.
- El Hub no guarda nada del cliente ni de su tarjeta: solo el importe, el número de pedido y el código de autorización
  del banco.

### Quién la usa y qué hace cada uno

- El **propietario** y el **administrador** ponen los datos del TPV virtual y encienden el pago desde la mesa.
- El **responsable** decide qué se hace con un pago sin confirmar y con una devolución que Redsys no ha hecho; el
  propietario y el administrador, también.
- El **empleado** ve los pagos online e imprime el tique del cliente que pasa por caja.
- El **asistente** (por voz o por texto, con la sesión de quien habla) hace lo mismo, menos cambiar los ajustes (los
  datos del TPV virtual, su clave y el pago desde la mesa), de los que da el enlace a **Ajustes**: «¿qué pagos de las
  mesas están sin confirmar?», «sácame el tique de lo que ha pagado la mesa 4 con el móvil».
- Del otro lado, el **cliente** solo usa su móvil, sin cuenta ni app instalada.

## Referencia adoptada

**Odoo, WooCommerce, GloriaFood y Qamarero** dejan que el negocio traiga su propia pasarela, que es lo que pide quien ya
tiene un TPV virtual de su banco; **Toast, Lightspeed, Square y Sunday** dejan pagar la cuenta entera desde el móvil y la
cierran solos en el TPV (tabla y enlaces en «Decisiones de mercado»). Los datos del TPV virtual son los que piden Odoo y
WooCommerce para Redsys. Contra el doble cobro, Lightspeed no deja pagar por encima de lo pendiente: aquí lo comprueba el
cobro y, si no cuadra, el pago se devuelve. Un pago sin confirmar lo decide una persona, como un pedido pendiente de
WooCommerce, y una devolución que la pasarela no hace se puede dar por hecha a mano, como su devolución manual. En
pruebas no se cobra a nadie, como en Odoo, que no enseña a los clientes un método en modo de pruebas.

## Antes de empezar

1. Contrata con tu banco un TPV virtual de Redsys y ten a mano el **código de comercio**, el **terminal** y la **clave
   secreta** de firma, que se ve en el portal de Redsys. Pide al banco que deje hacer devoluciones desde fuera del portal
   (por REST).
2. En el portal de Redsys, en los datos de tu comercio, activa la notificación online **por HTTP** y **síncrona**.
3. Enciende **Redsys**. Necesita **Ventas**, que enciende con ella. Para que las mesas paguen hace falta además
   **Pedidos online**, con el QR de cada mesa ya impreso.
4. En **Redsys → Ajustes**, pon los datos con el entorno **Pruebas**, enciende **Pagar la cuenta desde la mesa** y haz un
   pago desde el QR de una mesa con una tarjeta de prueba de Redsys: en **Pagos online** sale «Pago de prueba».
5. Cambia los datos a los del entorno **Real**. Desde ese momento los clientes pagan de verdad.

## Pantallas

El menú **Redsys** tiene dos pestañas: **Pagos online**, que ven todos los que cobran, también el empleado, y
**Ajustes**, que solo ven el propietario y el administrador. Lo que ve el cliente no está en el menú: es la página que
abre en su móvil el QR de su mesa, la de Pedidos online.

### Pagos online
Aquí están los pagos que los clientes han hecho o empezado desde el QR de su mesa, del más reciente al más antiguo, cada
uno con su estado; la fecha, la cuenta, el importe, el pedido y el estado los ordenan al tocar su cabecera. Desde aquí imprimes el tique de quien pasa por caja, decides qué ha pasado con un pago que Redsys no
ha confirmado y resuelves una devolución que no ha salido. Mientras queda un tique por imprimir o una devolución por
resolver, el centro de avisos lo dice y te trae aquí.

#### Detalle
Menú **Redsys → Pagos online**. Lista: Cuándo (hora si es de hoy, «Ayer», o la fecha, en el reloj del negocio), Cuenta
(el título de la cuenta de Ventas, «Mesa 4»), Importe (con «Devuelto 5,00 €» debajo si se ha devuelto una parte; si su columna es estrecha, eso es lo que sale y se
lee al pasar por encima o en el detalle),
Pedido (el número con el que el pago sale en el portal de Redsys), Estado y Tique («Impreso», «Por imprimir» o «—» sin
venta); si no cabe, lo que sale espera al abrir la fila: primero el pedido y el tique, y lo último, el importe y el estado.
Los estados:

- **Sin confirmar**: el cliente fue a la página de Redsys y aún no ha llegado la confirmación. Puede estar pagando,
  haberlo dejado a medias o haberse perdido el aviso.
- **Pagado**: la cuenta está cobrada. Su venta se abre desde el detalle.
- **No pagado**: el banco no lo autorizó, el cliente lo canceló o una persona lo dio por no pagado.
- **Devolución pendiente**: hay dinero por devolver que Redsys aún no ha devuelto, con su motivo.
- **Devuelto** y **Devuelto en parte**: Redsys ha devuelto el dinero, todo o una parte.
- **Pago de prueba**: se hizo con el TPV virtual de pruebas y no cobró nada.

Buscador «Buscar cuenta o pedido…» y filtro de **Estado**; 50 por página; en la barra de la tabla, **Descargar** (BASE-F138). Por fila, según su estado: **Imprimir tique**
(el icono del tique) en un pago con venta; **Dar por pagado** (el de la marca) y **Dar por no pagado** (el de la
equis) en uno sin confirmar; **Reintentar** y **Dar por devuelta** (el de la marca) en uno con una devolución pendiente
(con más de una por resolver, abren su detalle para elegirla). Quien no puede decidir pagos solo ve **Imprimir tique**. Se actualiza sola. En un negocio con Pedidos online apagada, un aviso
dice «Enciende Pedidos online para que las mesas puedan pagar.» a quien puede encender apps.

#### Detalle del pago (ventana)
Se abre al tocar la fila: la cuenta y lo que se pagó, línea a línea con su importe y, debajo, lo que quitó el
descuento de la cuenta, si lo había; el importe, el número de pedido y el
código de autorización del banco; el entorno si es de pruebas; la venta, con su número, que abre su documento en Ventas a
quien puede verlo; cada devolución con su importe, cuándo y cómo quedó, con **Reintentar** y **Dar por devuelta** en la
que está por resolver; y, si lo decidió una persona, quién y cuándo. Tiene su propia dirección: al recargar o al abrir
su enlace, también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar,
**Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

### Ajustes
Aquí pones los datos del TPV virtual que te dio tu banco, eliges si se usa el de pruebas o el real y enciendes o apagas
que los clientes paguen su cuenta desde la mesa.

#### Detalle
Menú **Redsys → Ajustes**. **Código de comercio (FUC)**, **Terminal** y **Clave secreta**; debajo de la clave,
«La clave de firma del portal de Redsys. Activa allí la notificación online por HTTP y síncrona.». Guardada, la clave no
se vuelve a enseñar: el campo dice «Guardada» y solo se escribe para cambiarla. **Entorno**: **Pruebas** (de fábrica) o
**Real**. **Pagar la cuenta desde la mesa**, apagado de fábrica, con «El cliente ve su cuenta en la página de su mesa y
la paga con tarjeta.» debajo; sin los datos completos no se puede encender. **Guardar**, apagado sin cambios. Con el
entorno **Pruebas** y el pago desde la mesa encendido, un aviso dice «Estás en pruebas: los clientes ven el pago, pero no
se cobra nada.». Se actualiza sola si otra persona cambia los ajustes.

#### Página de la mesa (el cliente, sin sesión)
Es la **Página de la mesa** de Pedidos online, la que abre el QR de su mesa y desde la que pide, en el idioma del móvil
(español o inglés). Con la cuenta de la mesa abierta con algo por cobrar, arriba sale **Ver la cuenta · 25,50 €**, que
abre **Tu cuenta**: cada línea con su cantidad, lo que lleva y su importe, el descuento si lo hay y el total, también lo
que apuntó el camarero y lo que pidió otro móvil de la mesa. Con el pago desde la mesa encendido, abajo, **Pagar con
tarjeta · 25,50 €**. Un pedido enviado que el local aún no ha aceptado no está en la cuenta. De vuelta del banco, arriba, **Tu
pago** con el importe y su estado:

- **Estamos confirmando tu pago**, mientras llega la confirmación; se pone al día sola. Pasados dos minutos, «Aún no
  tenemos la confirmación de tu banco. Compruébalo con el personal antes de volver a pagar.».
- **Pago confirmado**, con «Pasa por caja a recoger tu tique.».
- **El pago no se ha hecho**, con «Vuelve a intentarlo o paga con el personal.».
- **Vamos a devolverte el pago** y, cuando Redsys lo ha devuelto, **Te hemos devuelto el pago**, con «La cuenta había
  cambiado mientras pagabas. Pregunta al personal.».
- **Pago de prueba**, con «No se ha cobrado nada y la cuenta sigue abierta. Paga con el personal.».

## Estados de cada pantalla

| Pantalla | Cargando | Vacío | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Pagos online | la lista en carga; mientras se decide, se imprime o se reintenta, los botones de esa fila esperan | «Todavía no hay pagos online», con «Aparecerán aquí cuando un cliente pague desde el QR de su mesa.»; con búsqueda o filtro, «Sin resultados» | el de la lista con **Reintentar**; el de una acción, en un aviso efímero con su motivo | «No tienes permiso» / «Esta app no está disponible en este negocio» (BASE-F26) en lugar de la lista |
| Detalle del pago (ventana) | «Cargando…» | no aplica | «No se ha podido cargar el pago.» con **Reintentar** | la abre quien ve la lista |
| Ajustes | «Cargando…»; mientras se guarda, **Guardar** espera | no aplica: sin guardar, los de fábrica | «No se han podido cargar los ajustes.» con **Reintentar**; el de guardar, debajo de su campo o en un aviso sobre **Guardar** | quien no puede cambiar los ajustes no ve la pestaña |
| Página de la mesa (la cuenta y el pago) | «Cargando tu cuenta…»; al pagar, **Pagar con tarjeta** espera hasta que se abre la página del banco | sin cuenta abierta o sin nada por cobrar, no sale la cuenta | «No se ha podido cargar tu cuenta.» con **Reintentar**; el de pagar, encima del botón, con su motivo; si el estado del pago no se puede poner al día, «Reconectando…» y lo pintado se queda | con la app o el pago desde la mesa apagados, la página es la de siempre |

«Reconectando…» mientras se recupera la conexión en vivo (lo pintado se queda).

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| REDSYS-F01 | Poner los datos del TPV virtual del banco | hecho | restaurante |
| REDSYS-F02 | Encender el pago de la cuenta desde la mesa | hecho | restaurante |
| REDSYS-F03 | El cliente paga la cuenta de su mesa con la tarjeta | hecho | restaurante |
| REDSYS-F04 | El cliente ve si su pago se ha hecho | hecho | restaurante |
| REDSYS-F05 | Cobrar la cuenta al confirmarse el pago | hecho | restaurante |
| REDSYS-F06 | Devolver solo un pago que ya no se puede cobrar | hecho | restaurante |
| REDSYS-F07 | Dar en caja el tique de un pago online | hecho | restaurante |
| REDSYS-F08 | Consultar los pagos online | hecho | restaurante |
| REDSYS-F09 | Decidir un pago sin confirmar | hecho | restaurante |
| REDSYS-F10 | Devolver a la tarjeta una venta devuelta o anulada | hecho | restaurante |
| REDSYS-F11 | Resolver una devolución que Redsys no ha hecho | hecho | restaurante |

### REDSYS-F01 Poner los datos del TPV virtual del banco
Estado: hecho
Vertical: restaurante
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. Abre **Redsys → Ajustes** y escribe el **Código de comercio (FUC)**, el **Terminal** y la **Clave secreta** que te dio
   tu banco.
2. Elige el **Entorno**: **Pruebas**, con los datos del TPV virtual de pruebas, o **Real**. En un Hub que no es el de
   producción, **Real** sale apagada y debajo dice «El entorno Real solo se puede elegir en el Hub de producción.».
3. Pulsa **Guardar**. La clave deja de verse: el campo dice «Guardada» y, para cambiarla, se escribe otra encima.
4. Haz un pago de prueba desde el QR de una mesa: si algún dato no es el bueno, la página de Redsys lo dice y en
   **Pagos online** no llega ningún «Pago de prueba».
5. Cuando tengas los datos reales, escríbelos, elige **Real** y guarda. Vale desde el pago siguiente.
Entra: el código de comercio, el terminal, la clave y el entorno que teclea la persona.
Sale: los ajustes guardados, con la clave cifrada, quién y cuándo; aviso `redsys.settings.updated`, que dice qué campos
cambiaron y nunca la clave. Nada devuelve la clave: ni la pantalla, ni la API, ni un registro, ni el asistente.
Si falla: no se guarda nada y el aviso dice el motivo. Si este Hub no puede guardar claves de forma segura, «No se puede
guardar la clave secreta en este momento.». El entorno **Real** solo se puede elegir en el Hub de producción. El Hub no
comprueba los datos por su cuenta: un dato mal puesto lo dice Redsys en el primer pago. Si se le pide al asistente que
guarde la clave o cambie estos datos, contesta que se hace en **Ajustes** y da el enlace.
Implicados: REDSYS-F02, REDSYS-F05, REDSYS-F10

### REDSYS-F02 Encender el pago de la cuenta desde la mesa
Estado: hecho
Vertical: restaurante
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Redsys → Ajustes**, con los datos del TPV virtual guardados, enciende **Pagar la cuenta desde la mesa** y pulsa
   **Guardar**.
2. Desde ese momento, la página de cada mesa con la cuenta abierta enseña la cuenta y deja pagarla con tarjeta.
3. Para dejar de ofrecerlo, apágalo y guarda. Un pago que ya estaba en la página del banco se confirma igual.
4. Pedido al asistente («deja que las mesas paguen con tarjeta desde su QR»), contesta que se hace en **Ajustes** y da
   el enlace.
Entra: los ajustes y, si está encendida, Pedidos online.
Sale: el ajuste guardado, con quién y cuándo; aviso `redsys.settings.updated`.
Si falla: no se guarda nada y el aviso dice el motivo. Sin el código de comercio, el terminal o la clave, «Pon primero
los datos de tu TPV virtual.»; con el pago encendido, tampoco se pueden dejar vacíos. Con Pedidos online apagada se
guarda, pero ninguna mesa puede pagar hasta encenderla.
Implicados: REDSYS-F01, REDSYS-F03, ONLINE_ORDER-F03

### REDSYS-F03 El cliente paga la cuenta de su mesa con la tarjeta
Estado: hecho
Vertical: restaurante
Actor: cliente (sin sesión)
Pantalla: Página de la mesa
Pasos:
1. En su móvil, en la página que abre el QR de su mesa, pulsa **Ver la cuenta · 25,50 €** y revisa **Tu cuenta**: todo lo
   que la mesa ha consumido y está sin cobrar, con su total.
2. Pulsa **Pagar con tarjeta · 25,50 €**: se abre la página segura de Redsys, en su idioma, con el nombre del negocio y
   el importe.
3. Paga con su tarjeta o, si el banco del negocio lo tiene, con Bizum. Los datos de la tarjeta y la comprobación del banco
   se quedan en esa página.
4. Al terminar vuelve a la página de su mesa, que dice cómo ha quedado el pago.
Entra: la cuenta abierta de la mesa en Ventas, con lo que está sin cobrar y su total, y los datos del TPV virtual.
Sale: el intento de pago, con la cuenta, las líneas que el cliente tenía delante, el importe y un número de pedido que no
se repite, sin confirmar; aviso `redsys.payment.started`. La cuenta sigue abierta y sin bloquear en el TPV.
Si falla: no se crea ningún pago y la página dice el motivo. La cuenta cambió desde que se abrió («La cuenta ha cambiado.
Revísala y vuelve a pagar.»); ya está cobrada o no queda nada por pagar («Esta cuenta ya está pagada.»); la cuenta de la
mesa está dividida («La cuenta de esta mesa está dividida: págala con el personal.»); el negocio exige un cliente en cada
venta y la cuenta no lo tiene («Esta cuenta se paga con el personal.»); demasiados intentos seguidos («Demasiados intentos
seguidos. Espera unos minutos o paga con el personal.»); un QR que ya no vale («Este QR ya no está activo»); sin conexión
(«Sin conexión. Compruébala y vuelve a pagar.»). Si los datos del TPV virtual no son buenos, la página de Redsys lo dice
y no se paga nada. Cada vez que se vuelve a pulsar es un pago nuevo.
Implicados: REDSYS-F02, REDSYS-F04, REDSYS-F05, ONLINE_ORDER-F03, ONLINE_ORDER-F05, SALE-F05, SALE-F22, TABLE-F17

### REDSYS-F04 El cliente ve si su pago se ha hecho
Estado: hecho
Vertical: restaurante
Actor: cliente (sin sesión)
Pantalla: Página de la mesa
Pasos:
1. Al volver de la página de Redsys, la página de la mesa enseña arriba **Tu pago**, con el importe y «Estamos confirmando
   tu pago» hasta que llega la confirmación. Se pone al día sola y sigue ahí al recargar la página en el mismo móvil.
2. Con el pago confirmado dice «Pago confirmado» y «Pasa por caja a recoger tu tique.». Si el banco no lo autorizó o el
   cliente lo canceló, «El pago no se ha hecho» y puede volver a intentarlo.
3. Si la cuenta se había cobrado o cambiado en el TPV mientras pagaba, dice «Vamos a devolverte el pago» y, cuando el
   dinero ya está devuelto, «Te hemos devuelto el pago».
4. Con el TPV virtual de pruebas dice «Pago de prueba» y que no se ha cobrado nada.
Entra: los pagos que ha empezado ese móvil desde el QR de su mesa.
Sale: nada; solo se lee. La página no dice nada de los pagos de otro móvil ni de otras mesas.
Si falla: pasados dos minutos sin confirmación, «Aún no tenemos la confirmación de tu banco. Compruébalo con el personal
antes de volver a pagar.»; la vuelta del banco no da nada por pagado por sí sola. Si el cliente vuelve en otro navegador
no sale **Tu pago**: ve la mesa sin cuenta si ya está pagada, o con su cuenta si no. Sin conexión, «Reconectando…» y lo
pintado se queda.
Implicados: REDSYS-F03, REDSYS-F05, REDSYS-F06, REDSYS-F09, ONLINE_ORDER-F06

### REDSYS-F05 Cobrar la cuenta al confirmarse el pago
Estado: hecho
Vertical: restaurante
Actor: sistema
Pantalla: Pagos online
Pasos:
1. Redsys avisa al Hub de cómo ha quedado el pago, con un aviso firmado con la clave del negocio.
2. Si está autorizado y es del importe, la moneda, el comercio, el terminal y el pedido de ese pago, el Hub cobra en
   Ventas las líneas que el cliente pagó, como tique y con la forma de pago «Pago online», con el número de pedido y el
   código de autorización como referencia. Lo que faltaba por mandar a cocina sale antes, como en cualquier cobro.
3. La venta, su documento fiscal y su tique salen como en cualquier cobro; la cuenta queda cobrada y la mesa, libre. En
   **Pagos online** el pago pasa a **Pagado**.
4. Si mientras el cliente pagaba se añadió algo a la cuenta, se cobra lo que pagó y la cuenta sigue abierta con lo nuevo.
5. Si el banco no lo autorizó o el cliente lo canceló, el pago pasa a **No pagado** y la cuenta sigue como estaba.
6. Con el entorno **Pruebas**, el pago pasa a **Pago de prueba** y no se cobra nada: cualquiera puede pagar con una
   tarjeta de prueba.
Entra: el aviso firmado de Redsys y la cuenta de Ventas.
Sale: la venta con su cobro «Pago online», que no se mezcla con lo del datáfono en el cierre de caja; su documento fiscal
y su tique; la mesa libre; avisos `redsys.payment.paid`, `redsys.payment.declined` o, en un **Pago de prueba**,
`redsys.payment.tested`, además de los de Ventas. El mismo
aviso otra vez no hace nada. «Pago online» solo la usa este cobro: no sale en la hoja de cobro del TPV ni se puede elegir
para otra venta, y no cuenta como una forma de pago encendida del negocio.
Si falla: un aviso sin la firma del negocio, o de otro importe o pedido, no cambia nada. Si Ventas no deja cobrar esas
líneas, el pago se devuelve. Si el aviso no llega nunca, el pago se queda **Sin confirmar** y lo decide una persona; con
la app apagada mientras el cliente paga, también.
Implicados: REDSYS-F03, REDSYS-F06, REDSYS-F07, REDSYS-F09, SALE-F02, SALE-F22, SALE-F34, SALE-F37, INVOICE-F01,
INVOICE-F06, TABLE-F18, CASH_REGISTER-F13, CASH_REGISTER-F17

### REDSYS-F06 Devolver solo un pago que ya no se puede cobrar
Estado: hecho
Vertical: restaurante
Actor: sistema
Pantalla: Pagos online
Pasos:
1. Mientras el cliente paga, el camarero cobra la cuenta, quita o cambia alguna de sus líneas, la une a otra o la elimina.
2. Al llegar la confirmación, Ventas no deja cobrar esas líneas: no hay venta ni tique, y el pago pasa a **Devolución
   pendiente** con el motivo.
3. El Hub pide a Redsys que devuelva el importe entero a la misma tarjeta. Cuando Redsys lo confirma, el pago pasa a
   **Devuelto** y el móvil del cliente lo dice.
4. Dos móviles de la misma mesa que pagan a la vez: cobra el primero que se confirma y el otro se devuelve.
Entra: el pago autorizado y el rechazo de Ventas (la cuenta cambió, el total no cuadra, o cualquier otro motivo por el que
hoy no se puede cobrar).
Sale: el dinero devuelto a la tarjeta del cliente; avisos `redsys.refund.requested` y `redsys.refund.done`. En Ventas, en
Caja y en Facturación no queda nada de ese pago.
Si falla: si Redsys rechaza la devolución o no contesta, se queda en **Devolución pendiente** y el centro de avisos lo
pide a una persona; no se vuelve a pedir sola.
Implicados: REDSYS-F04, REDSYS-F05, REDSYS-F11, SALE-F02, SALE-F22, SALE-F24

### REDSYS-F07 Dar en caja el tique de un pago online
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable, administrador, propietario; el asistente, con la sesión de quien habla
Pantalla: Pagos online
Pasos:
1. Al cobrarse la cuenta, el tique sale solo por la impresora de tiques del negocio si «Imprimir tique al cobrar» está
   encendido, y el empleado se lo da al cliente cuando pasa por caja. En **Pagos online**, su Tique dice «Impreso».
2. Si no salió, dice «Por imprimir», y el centro de avisos dice «1 tique de un pago online por imprimir» y lleva a
   **Pagos online**.
3. En su fila, pulsa **Imprimir tique**: sale por la impresora de tiques, se lee, por ejemplo, «Enviado a Caja.», y el
   pago deja de contar en el aviso. Como el cobro no lo había impreso, sale como original; las veces siguientes, como
   «DUPLICADO». Si ahora ningún dispositivo imprime esa impresora, el aviso dice que el tique espera en su cola hasta
   que el que está junto a ella esté encendido y dado de alta en Impresión → Dispositivos («En la cola de Caja, pero
   ahora ningún dispositivo está imprimiendo: …»), nunca «Enviado a …».
4. Sin una impresora de tiques, sale por el diálogo de impresión del dispositivo, igual que el documento de la venta en
   **Ventas** y que por la impresora: con VeriFactu, con su «QR tributario», «VERI*FACTU» y su CSV cuando la AEAT ya lo
   aceptó; en un tique, el QR para pedir la factura completa con su código debajo; y el pie del tique de los ajustes de
   Ventas.
Entra: el pago cobrado, con su venta de Ventas, y lo que dijo el cobro sobre su tique.
Sale: el papel y el pago con su tique impreso; aviso `redsys.payment.receipt_printed`. Lo puede imprimir quien ve los
pagos online, aunque la venta no sea suya ni pueda ver sus facturas, los registros de VeriFactu ni los ajustes de
Ventas: su papel lleva igual sus QR y su pie. No crea venta ni documento fiscal.
Si falla: no se imprime nada, el pago sigue por imprimir y el aviso dice el motivo. Con el documento fiscal de la venta
todavía pendiente, «Su documento fiscal sigue pendiente: abre la venta para emitirlo.»; si no se puede leer su registro de
VeriFactu, «No se pudo leer su registro de VeriFactu, y su papel nunca se imprime sin su QR.»; si el dispositivo no
imprime, «No se pudo imprimir».
Implicados: REDSYS-F05, REDSYS-F08, SALE-F29, PRINTING-F07, PRINTING-F08, PRINTING-F22, INVOICE-F04, INVOICE-F06,
VERIFACTU-F19

### REDSYS-F08 Consultar los pagos online
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable, administrador, propietario; el asistente, con la sesión de quien habla
Pantalla: Pagos online
Pasos:
1. Abre **Redsys → Pagos online**: cada pago con cuándo, su cuenta, su importe, su número de pedido, su estado y su
   tique, del más reciente al más antiguo.
2. Busca por la cuenta («mesa 4») o por el número de pedido que sale en el portal de Redsys, o filtra por estado.
3. Toca un pago para ver su detalle: lo que se pagó, la autorización del banco, la venta, sus devoluciones y quién
   decidió, si lo decidió una persona. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra
   persona, que la abre tal cual, y el atrás la cierra.
4. La venta también sale en Ventas, con «Pago online» como forma de pago.
Entra: los pagos online y sus ventas.
Sale: nada; solo se lee.
Si falla: «No se han podido cargar los pagos online.» con **Reintentar**. El enlace de un pago que no existe dice «Ese
pago no existe.» y deja la lista.
Implicados: REDSYS-F05, REDSYS-F07, SALE-F28

### REDSYS-F09 Decidir un pago sin confirmar
Estado: hecho
Vertical: restaurante
Actor: responsable, administrador, propietario; el asistente, con la sesión de quien habla
Pantalla: Pagos online
Pasos:
1. Un cliente dice que ha pagado y su pago sigue **Sin confirmar**. Busca su número de pedido en el portal de Redsys.
2. Si allí está autorizado, pulsa **Dar por pagado** y confirma: la cuenta se cobra igual que con la confirmación de
   Redsys, una sola vez, y su tique sale o queda por imprimir.
3. Si allí no está o está denegado, pulsa **Dar por no pagado** y confirma: el pago pasa a **No pagado** y la cuenta
   sigue como estaba.
4. Si la confirmación de Redsys llega después, manda: un pago ya cobrado no se cobra otra vez, y uno dado por no pagado
   se cobra o, si la cuenta ya se cobró de otra forma, se devuelve.
Entra: el pago sin confirmar.
Sale: la venta y su tique, o el pago como no pagado, con quién lo decidió («Lo hizo la plataforma» si no fue una persona) y cuándo; avisos `redsys.payment.paid`,
`redsys.payment.declined` o, en un **Pago de prueba**, `redsys.payment.tested`.
Si falla: no cambia nada y el aviso dice el motivo. Ya se confirmó o lo decidió otra persona («Este pago ya está
decidido.»). Si Ventas no deja cobrar la cuenta, el pago pasa a **Devolución pendiente** y se devuelve, como con la
confirmación. Un pago sin confirmar que nadie reclama se puede dejar: no cuenta en ningún aviso.
Implicados: REDSYS-F05, REDSYS-F06, REDSYS-F08

### REDSYS-F10 Devolver a la tarjeta una venta devuelta o anulada
Estado: hecho
Vertical: restaurante
Actor: sistema
Pantalla: Pagos online
Pasos:
1. En Ventas, un responsable devuelve una venta pagada online, entera o una parte, o la anula, como cualquier otra.
2. Con la devolución o la anulación ya guardada, el Hub pide a Redsys que devuelva a la misma tarjeta lo que vuelve por
   «Pago online»: lo que diga la devolución o, al anular, el pago entero. Lo que la devolución manda por otro medio, como
   efectivo, no se pide a Redsys.
3. Cuando Redsys lo confirma, el pago pasa a **Devuelto en parte** o a **Devuelto**.
Entra: el aviso de venta devuelta, con lo que vuelve por cada forma de pago, o el de venta anulada, de Ventas.
Sale: el dinero en la tarjeta del cliente; avisos `redsys.refund.requested` y `redsys.refund.done`. La rectificativa y la
línea de Caja son las de la devolución o la anulación de Ventas.
Si falla: la devolución de Ventas no se deshace. Si Redsys la rechaza o no contesta, se queda en **Devolución pendiente**
y el centro de avisos lo pide a una persona. El mismo aviso de Ventas otra vez no devuelve dos veces.
Implicados: REDSYS-F05, REDSYS-F11, SALE-F30, SALE-F31, CASH_REGISTER-F14, CASH_REGISTER-F15

### REDSYS-F11 Resolver una devolución que Redsys no ha hecho
Estado: hecho
Vertical: restaurante
Actor: responsable, administrador, propietario; el asistente, con la sesión de quien habla
Pantalla: Pagos online
Pasos:
1. El centro de avisos dice «1 devolución de un pago online por resolver» y lleva a **Pagos online**. El pago dice por
   qué: lo que contestó Redsys, o que no contestó.
2. Mira en el portal de Redsys si la devolución está hecha. Un pago puede tener más de una, y cada una se resuelve por
   separado. Si no lo está, pulsa **Reintentar** en ella y se vuelve a pedir esa devolución, solo ella.
3. Si ya está hecha allí, o la haces tú desde el portal, pulsa **Dar por devuelta** en ella y confirma: cuando no le queda
   ninguna por resolver, el pago pasa a **Devuelto** (o **Devuelto en parte**) y el aviso se va.
Entra: la devolución pendiente.
Sale: la devolución hecha, con quién la resolvió («Resuelta por la plataforma» si no fue una persona) y cuándo; aviso `redsys.refund.done`.
Si falla: si Redsys vuelve a rechazarla o no contesta, sigue pendiente con el motivo nuevo. Redsys no deja devolver más
de lo cobrado. Si otra persona la resolvió a la vez, «Esta devolución ya está resuelta.».
Implicados: REDSYS-F06, REDSYS-F10

## Servicios: lo que entra y lo que sale

Todo se puede pedir por la pantalla, la API y el asistente (por voz o por texto, con la sesión de quien habla), con las
mismas reglas y permisos, salvo los ajustes, que el asistente no cambia (la clave secreta solo se escribe en **Ajustes**
o se manda por la API), y lo que usan
el móvil del cliente y Redsys, que entra por la puerta pública del Hub.

### Lo que ofrece: consultas

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los ajustes: el código de comercio, el terminal, si hay clave guardada, el entorno, si se puede elegir el real, si aquí un pago de prueba cobra, si se paga desde la mesa, si los datos están completos para cobrar y si el servidor puede guardar claves; nunca la clave | cambiar los ajustes | F01, F02 | `redsys.settings.get` |
| Los pagos online, del más reciente al más antiguo o por la columna que se pida, con búsqueda por cuenta o pedido y filtro de estado, en páginas (hasta 100) | ver los pagos online | F06, F07, F08, F10, F11 | `redsys.payment.list` |
| Un pago por su id, con sus líneas, su venta y sus devoluciones | ver los pagos online | F08, F09 | `redsys.payment.get` |
| El documento de la venta de un pago, para imprimirlo en este dispositivo | ver los pagos online | F07 | `redsys.payment.receipt` |
| Cuántos tiques de pagos online quedan por imprimir (el aviso del centro de avisos) | ver los pagos online | F07 | `redsys.payment.count_to_print` |
| Una devolución por su id, con su importe, la cuenta y el pedido (lo que nombra la tarjeta del asistente) | ver los pagos online | F11 | `redsys.refund.get` |
| Cuántas devoluciones quedan por resolver (el aviso del centro de avisos) | decidir los pagos online | F11 | `redsys.refund.count_pending` |
| Si la cuenta de una mesa se puede pagar ahora y, si no, por qué | Pedidos online, para la página de la mesa | F02, F03 | `redsys.payment.offer` |
| Cómo está un pago que empezó un móvil, por su id | Pedidos online, para la página de la mesa | F04 | `redsys.payment.status` |

### Lo que ofrece: acciones

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Cambia los ajustes menos la clave; solo cambia lo que se manda | cambiar los ajustes (nunca el asistente) | F01, F02 | `redsys.settings.update` |
| Guarda la clave secreta, cifrada | cambiar los ajustes (nunca el asistente) | F01 | `redsys.settings.set_key` |
| Empieza un pago: el intento con su número de pedido y los tres campos firmados que el navegador envía a Redsys | Pedidos online, para la página de la mesa | F03 | `redsys.payment.start` |
| Recibe el aviso firmado de Redsys: cobra, da por no pagado o deja por devolver | Redsys, con la firma del negocio | F05, F06 | `redsys.payment.notify` |
| Da por pagado un pago sin confirmar: el mismo cobro | decidir los pagos online | F09 | `redsys.payment.mark_paid` |
| Da por no pagado un pago sin confirmar | decidir los pagos online | F09 | `redsys.payment.mark_not_paid` |
| Imprime el tique de un pago y apunta que ya salió | ver los pagos online | F07 | `redsys.payment.print_receipt` |
| Vuelve a pedir a Redsys una devolución pendiente | decidir los pagos online | F11 | `redsys.refund.retry` |
| Da por hecha una devolución pendiente | decidir los pagos online | F11 | `redsys.refund.mark_done` |

Dar por pagado es de **riesgo alto** para el asistente (cobra la cuenta y emite su documento fiscal); dar por no pagado,
también (no se deshace: después solo lo cambia la confirmación de Redsys); dar por devuelta y reintentar, también (mueven
dinero o dicen que se ha movido). Su tarjeta nombra la cuenta, el importe y el pedido, y ninguna automatización las hace;
la de dar por devuelta y reintentar nombra la devolución, con su importe, porque un pago puede tener más de una, y la de
reintentar avisa de que una devolución sin respuesta pudo llegar a Redsys y devolverse dos veces.

Del sistema (sin ruta pública):

| Qué hace | Quién la llama | Flujos | Servicio |
|---|---|---|---|
| Apunta la devolución de una venta devuelta o anulada | las reacciones a Ventas | F10 | `redsys.refund.request` |
| Toma una devolución por pedir, y apunta lo que contestó Redsys | el envío de las devoluciones | F06, F10, F11 | `redsys.refund.claim`, `redsys.refund.record` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `redsys.settings.updated` | Se guardan los ajustes o la clave | Los campos que cambiaron (`fields`; `key`, si se guardó una clave); nunca la clave |
| `redsys.payment.started` | Un cliente va a pagar | El pago (`id`), la cuenta (`order_id`) y el importe (`amount`) |
| `redsys.payment.paid` | El pago cobra la cuenta | El pago (`id`), la venta (`sale_id`), la cuenta (`order_id`) y el importe (`amount`) |
| `redsys.payment.declined` | El pago no se hace | El pago (`id`) y la cuenta (`order_id`) |
| `redsys.payment.tested` | Un **Pago de prueba** se hace sin cobrar la cuenta | El pago (`id`), la cuenta (`order_id`) y el importe (`amount`) |
| `redsys.payment.receipt_printed` | Se imprime el tique de un pago | El pago (`id`) y la venta (`sale_id`) |
| `redsys.refund.requested` | Hay dinero por devolver | La devolución (`id`), el pago (`payment_id`) y el importe (`amount`) |
| `redsys.refund.done` | Redsys lo ha devuelto, o una persona lo da por devuelto | La devolución (`id`), el pago (`payment_id`) y el importe (`amount`) |
| `redsys.refund.failed` | Redsys la rechaza o no contesta | La devolución (`id`), el pago (`payment_id`) y el importe (`amount`) |

### A qué reacciona

| Aviso | De | Qué hace | Servicio |
|---|---|---|---|
| Venta devuelta (`sale.sale.refunded`) | Ventas | Pide a Redsys lo que vuelve por «Pago online» (F10) | `redsys.refund.request` |
| Venta anulada (`sale.sale.voided`) | Ventas | Pide a Redsys el pago entero (F10) | `redsys.refund.request` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver los pagos online e imprimir su tique | sí | sí | sí | sí | `redsys.view_payment` |
| Decidir los pagos online y sus devoluciones | sí | sí | sí | no | `redsys.change_payment` |
| Cambiar los ajustes | sí | sí | no | no | `redsys.manage_settings` |
| Empezar un pago desde la página de una mesa y ver cómo va | sí | sí | no | no | `redsys.pay` |
| Recibir el aviso firmado de Redsys | sí | sí | no | no | `redsys.notify` |

Los dos últimos no los usa ninguna persona, aunque el propietario y el administrador los tengan, como todos: Pedidos
online añade el primero al del visitante de la página de la mesa, y la puerta pública del Hub entrega el segundo a quien
manda el aviso, que no vale nada sin la firma del negocio.

## Para quien lo mantiene

### Modelo

- `Settings` (de cada negocio, en su BD, a lo sumo una fila): `merchant_code`, `terminal`, `key_token` (la clave sellada
  con Fernet), `environment` (`test`, de fábrica, o `live`), `table_payments` (apagado de fábrica), quién y cuándo.
- `Payment`, un intento: la cuenta (`order_id` de Ventas, sin clave ajena) y su título, las líneas (`lines`, cada una con
  su id de Ventas, los `line_ids` del cobro, y lo que enseñó la página), el importe en céntimos, el número de pedido
  (`order_number`, único), el entorno, el comercio y el terminal con los que se empezó, el estado, el código de respuesta
  y de autorización, la venta (`sale_id`), si su tique está por imprimir y, si lo decidió una persona, quién y cuándo. Su
  `id` (UUIDv7) es la `idempotency_key` del cobro. Nada del cliente ni de su tarjeta: del aviso solo se guardan la
  respuesta, la autorización y cuándo llegó (`answered_at`).
- `Refund`: el pago, el importe, por qué (`rejected`, `refunded` o `voided`), la devolución de Ventas (`sale_refund_id`,
  única: el mismo aviso no devuelve dos veces), el estado (`pending`, `sending`, `done`, `failed`), lo que contestó
  Redsys, cuándo se apuntó, cuándo se le pidió (`sent_at`) y, resuelta, quién y cuándo.
- `OrderCounter` (a lo sumo una fila): el último número de pedido, con `UPDATE … RETURNING`. El pedido son 12 cifras: las
  dos del año, las dos del mes y ocho del contador, porque Redsys pide de 4 a 12 caracteres con los 4 primeros numéricos
  y rechaza uno repetido (`SIS0051`), y el TPV virtual puede ser el mismo de una tienda que numera desde 1.
- Los estados de `Payment` son los de la lista: `unconfirmed`, `paid`, `not_paid`, `refund_pending`, `refunded`,
  `partly_refunded` y `test`.

### Reglas que no se rompen

- **Sin firma propia.** `python-redsys` (Apache 2.0, 2.2.1 o posterior) construye la petición de redirección, comprueba
  el aviso y firma y lee la devolución, con `HMAC_SHA512_V2`, la versión de la documentación vigente. El HTTP de la
  devolución lo hace `httpx`, que el Hub ya tiene.
- **El pago, por redirección.** El navegador envía un formulario con `Ds_SignatureVersion`, `Ds_MerchantParameters` y
  `Ds_Signature` a `realizarPago`, en `https://sis.redsys.es` (real) o `https://sis-t.redsys.es:25443` (pruebas); la CSP
  los admite en `form-action`, que filtra toda la cadena de redirecciones. `Ds_Merchant_MerchantURL` es la entrada del
  aviso y `Ds_Merchant_UrlOK` y `Ds_Merchant_UrlKO`, la página de la mesa. Moneda 978: sin euros, la app no ofrece el
  pago.
- **El aviso entra por la puerta pública de `base`** (`POST /p/<negocio>/notify/<operación>`), con los campos del
  formulario y sin CSRF, solo para las operaciones cuyo permiso declara la app en `public_notifications`. La app no abre
  ninguna ruta suya. Lo autentica la firma, que se comprueba antes de leer nada: un aviso que no la pasa contesta un
  rechazo sin decir si el pedido existe.
- **La vuelta del navegador no valida nada**: Redsys pide no usar `UrlOK` ni `UrlKO` para dar por bueno un pago. La
  página de la mesa guarda el id del pago en el `sessionStorage` del móvil, como **Tus pedidos**, y pregunta por él cada
  pocos segundos.
- **Cobra `sale.sale.complete`**, con `order_id`, las `line_ids` que el cliente pagó, `document_type = ticket`, un cobro
  de «Pago online» por el importe con el pedido y la autorización en `reference` y el id del pago como
  `idempotency_key`. Corre en un punto de guardado: si lo rechaza, no queda nada de él y el intento apunta la devolución en
  la misma transacción. Cualquier rechazo de Ventas es devolución, también el de un negocio que declara de verdad y hoy no
  tiene cómo llegar a la AEAT.
- **Los permisos del cobro se añaden al contexto del aviso**, y solo para esa llamada: cobrar, emitir el documento,
  imprimir, mandar a cocina, gastar la sesión del bono que paga una línea y leer la cuenta como la lee su página. Sin el
  de emitir, el documento quedaría pendiente en todos los pagos.
- **La cuenta se lee con ver las ventas y ver los menús**, añadidos al visitante de la página de la mesa solo para leerla
  y para empezar el pago, y también al cobro: Ventas vuelve a poner precio con Menús a cada menú de la cuenta al
  valorarla. Lo que el TPV mete en una cuenta (un menú, un suplemento, un precio libre, un servicio o una línea que paga
  un bono) se ofrece y se cobra igual que un plato.
- **«Pago online» no es un medio del TPV.** Ventas gana en `PaymentMethod` una marca de que no se ofrece en la hoja de
  cobro: queda fuera de `sale.payment_method.list`, de los medios a los que se puede devolver otra venta, del cobro por
  cualquier otro camino y de la cuenta que hace aceptar todos los medios cuando los ajustes los apagan todos. Sigue
  siendo un medio activo, porque devolver por él lo exige.
- **Redsys, nunca dentro de una transacción.** La devolución se apunta con su evento, se toma tras el COMMIT y se envía
  sin transacción ni bloqueo, como los envíos de la Bandeja de WhatsApp. Una respuesta `0900` la da por hecha. Sin
  respuesta no se repite sola: la primera pudo llegar, y una parcial repetida devolvería dos veces. Una petición que no
  salió o no volvió en dos minutos (un worker que se paró) cuenta como sin respuesta: queda por resolver. Tomarla pasa
  de `pending` a `sending` en una sola sentencia, así que la misma devolución, también dos veces a la vez, sale una vez.
  «Reintentar» y «Dar por devuelta» van sobre una devolución, no sobre el pago, como en el portal de Redsys: con dos por
  resolver, una puede estar hecha allí y la otra no.
- **Lo que se devuelve por Redsys** de un `sale.sale.refunded` son sus cobros con `payment_id` del «Pago online» de la
  venta y `method_id` también de «Pago online»; lo que vuelve por otro medio, no. De un `sale.sale.voided`, el pago entero.
- **Imprimir el tique y leer su documento** llaman a Ventas con «ver las ventas de todos» añadido: la venta no es de
  ningún empleado (o es de quien atendía la mesa), y quien está en caja tiene que poder darlo. `duplicate` es falso solo
  mientras el pago está por imprimir. Sin una impresora de tiques, el dispositivo imprime el documento de
  `redsys.payment.receipt` y lo apunta con `redsys.payment.print_receipt` y `on_device`, sin pasar por la cola.
- **Lo que no se ofrece antes de mandar a nadie a pagar**: la cuenta que no está abierta, la que no tiene nada por cobrar,
  la de una mesa con más de una cuenta abierta (no se sabe cuál es la de ese móvil) y, con «Exigir cliente en cada venta»,
  la que no lo tiene. El resto lo decide el cobro.
- **Entornos.** El real, solo con `ERPLORA_ENVIRONMENT = prod` y sin `DEBUG`; en `pre`, en desarrollo y en los tests,
  solo el de pruebas, y allí el pago de prueba sí cobra, porque todo es de pruebas. En producción, un pago con el entorno
  de pruebas no cobra (`Pago de prueba`): las tarjetas de prueba de Redsys son públicas. `redsys.settings.get` dice si
  aquí un pago de prueba cobra, y el aviso de Ajustes y «Pago de prueba» salen según eso, no según el entorno elegido. El
  comercio, el terminal, la clave y el entorno se cambian cuando se quiera, también con pagos a medias: cada pago guarda
  aquellos con los que se empezó, salvo la clave. Nada se simula: los tests firman y comprueban con el comercio de
  pruebas que publica Redsys (`999008881`, terminal `001`), y el recorrido completo va, desde `pre`, contra los entornos
  de pruebas de Redsys y de la AEAT. Nunca contra el real.
- **La clave.** Cifrada con Fernet y `REDSYS_CREDENTIALS_KEY` (en `config/settings/businesses.py`; en AWS, en Secrets
  Manager con el mismo trato que `FLOW_SECRETS_KEY`, para `hub` y `worker`), con la pieza común de `base` que también usa
  Automatizaciones: ninguna app nueva copia el cifrado. Entra como `SecretStr`; ningún esquema de salida, evento, registro
  ni admin la lleva, y un error de validación no repite lo que se mandó. No la guarda el asistente ni una API key. Sin la
  clave del servidor, el Hub arranca y guardar se rechaza a la vista. Una clave que la del servidor ya no abre cuenta como
  no guardada: se escribe otra vez.
- **`requires = ["sale"]`**, `verticals = []`, categoría Ventas. Pedidos online llama a `redsys.payment.offer`,
  `redsys.payment.start` y `redsys.payment.status` por su nombre solo si la app está encendida, como hace con Suplementos
  y Menús: sin ella, la página de la mesa no cambia.
- **Límite de intentos** con `base.throttle.allow`, como los pedidos: por mesa y por negocio.
- **Sin validaciones propias** de la tarjeta, de los datos del comercio ni de importes: las hacen Redsys y el banco.

### Lo que queda fuera

- Dividir la cuenta o pagar una parte: el mercado no lo hace igual. Si un día entra, Ventas ya cobra una parte por líneas.
- La propina en el pago online: llega con Propinas, por su paso en el cobro.
- Pagar los encargos al pedirlos.
- Guardar la tarjeta, los pagos recurrentes, las preautorizaciones, el pago dentro de nuestra página y otras pasarelas.
- Los datáfonos: en el local, cada negocio cobra con el suyo.
- Enviar el tique por correo o descargarlo desde el teléfono.

### Decisiones de mercado (2026-12-04)

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Odoo | QR de mesa con pago online; Redsys es uno de sus proveedores (código de comercio, terminal y clave; notificación HTTP síncrona); en modo de pruebas no se enseña a los clientes | https://www.odoo.com/documentation/19.0/applications/finance/payment_providers/redsys.html y https://www.odoo.com/documentation/19.0/applications/finance/payment_providers.html |
| WooCommerce | Su TPV virtual de Redsys; devolución por la pasarela o manual, que solo la apunta; un pedido sin confirmar espera a una persona | https://woocommerce.com/products/redsys-gateway/ y https://woocommerce.com/document/woocommerce-refunds/ |
| Toast | Cuenta entera desde el QR; la cuenta se divide en el TPV y cada parte lleva su propio QR | https://support.toasttab.com/en/article/Setting-up-mobile-payments-and-digital-menus |
| Square | El TPV divide la cuenta y cada tique impreso lleva su QR; uno solo no divide el pago | https://squareup.com/help/ca/en/article/8421-new-order-and-pay-capabilities-with-square-for-restaurants |
| Lightspeed | Cuenta entera o por partes; un pago a la vez y nada por encima de lo pendiente; la mesa se cierra sola | https://k-series-support.lightspeedhq.com/hc/articles/53456536595611 |
| Qamarero | Paga la cuenta abierta desde el móvil con la pasarela propia de cada restaurante | https://intercom.help/qamarero-9e4c4f5026e3/es/articles/9734527-pagar-desde-la-mesa |
| Last.app | QR por mesa para pedir y pagar | https://www.last.app/en/product/qr-order-and-pay |
| Sunday | QR por mesa: el total, un importe o a partes iguales | https://sundayapp.com/ |
| GloriaFood | El restaurante trae su pasarela; el dinero va a su cuenta | https://www.gloriafood.com/online-ordering-system-with-online-payments |
| Revo (Cegid) | El cobro desde el móvil entra en el TPV como una venta de sala | https://www.cegid.com/ib/es/productos/tpv-hosteleria-software-restaurantes/gestion-de-pedidos/ |
| Redsys | Firma con `HMAC_SHA512_V2`; solo la notificación valida el pago; devolución total o parcial con el mismo pedido; comercio y tarjetas de prueba públicos | https://pagosonline.redsys.es/desarrolladores-inicio/documentacion-operativa/firmar-una-operacion/ · https://pagosonline.redsys.es/desarrolladores-inicio/documentacion-operativa/autorizacion/ · https://pagosonline.redsys.es/desarrolladores-inicio/documentacion-operativa/devolver-o-anular-un-pago/ · https://pagosonline.redsys.es/desarrolladores-inicio/integrate-con-nosotros/tarjetas-y-entornos-de-prueba/ |

Gana pagar la cuenta entera desde el QR de la mesa con la pasarela del negocio. La mesa con la cuenta dividida se paga con
el personal: Toast y Square dan a cada parte su propio QR, y aquí el QR es de la mesa, así que el Hub no sabe cuál es la de
ese móvil. En pruebas no se cobra a nadie, como en Odoo, pero el dueño lo puede probar entero desde el QR de una mesa.
Una devolución que la pasarela no hace se puede dar por hecha a mano, como en WooCommerce; sin esa salida, el aviso se
quedaría para siempre.

## Lo que NO hace, a propósito

- **No ve ni guarda tarjetas**: las pide y las comprueba Redsys.
- **No da nada por pagado sin la confirmación de Redsys** o sin que una persona lo decida.
- **No bloquea la cuenta en el TPV** mientras el cliente paga: un bloqueo colgado dejaría al camarero sin poder cobrar.
- **No crea ventas ni documentos fiscales por su cuenta**: los crea el cobro de Ventas.
- **No repite sola una devolución sin respuesta.**
