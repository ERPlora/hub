# Workbook — Pedidos online (app)
Prefijo: ONLINE_ORDER
Alcance MVP: restaurante (en la tienda; no viene en ninguna plantilla)
Estado de la app: completa (2026-12-04)

> Manual de usuario y especificación de la app `online_order`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor y
> páginas).

## Para qué sirve y para quién

Pedidos online es para el restaurante o el bar que quiere que sus clientes pidan desde su móvil, sin cuenta ni app. En
la mesa, escanean su QR, ven la carta y piden, y el pedido llega a la cuenta de la mesa y a cocina. Para recoger o a
domicilio, encargan de la misma carta desde la dirección del negocio, y el local acepta o rechaza cada encargo. El
cliente ve en su móvil cómo queda. Se paga en el TPV o, con Redsys, la mesa paga su cuenta desde el móvil.

### En detalle

- **Cada mesa tiene su propio QR**, con un código que nadie puede adivinar. El QR se imprime una vez y se deja en la
  mesa; no caduca ni cambia solo.
- **Regenerar el QR** de una mesa le da un código nuevo: el QR impreso deja de valer en ese momento y hay que imprimir
  el nuevo. Sirve cuando alguien se ha llevado una foto del QR y pide desde fuera, o cuando el papel se ha perdido.
- **El cliente pide sin cuenta ni app instalada**: abre la página de su mesa con la cámara del móvil, ve la carta
  (fotos, descripción, alérgenos, suplementos y menús) y manda su pedido.
- **Si la mesa ya tiene la cuenta abierta**, el pedido entra en ella y va a cocina. Si no, el primer pedido espera a
  que un empleado lo acepte o lo rechace en **Pedidos**, salvo que el negocio encienda «Aceptar los pedidos
  automáticamente»: entonces todo pedido entra solo y abre la cuenta de la mesa si no la hay. El centro de avisos no lo
  cuenta: cuenta solo los encargos para recoger y a domicilio.
- **La mesa del pedido que espera sale «Ocupada»** en el plano de sala y en «Elegir mesa» del TPV en cuanto llega,
  sin recargar, también si estaba Reservada, y sin abrir ninguna cuenta ni tocar su reserva. En «Elegir mesa» parpadea
  con la marca del QR y, al tocarla, el pedido se acepta o se rechaza ahí mismo, sin salir de Vender. Rechazado el
  pedido, la mesa vuelve a como estaba.
- **Si el negocio lo enciende, solo se pide dentro de su horario**, el de Horarios: fuera de él, la página de la mesa
  enseña la carta, pero no deja enviar el pedido.
- **Encargar para recoger**, si el negocio enciende **Encargos para recoger** en los ajustes y comparte su dirección o
  su QR: en la dirección para encargar del negocio, la misma sin el código de una mesa, el cliente arma su encargo con la misma carta, dice su nombre, su teléfono y a qué hora pasa hoy (dentro del horario de
  Horarios) y lo envía. Todo encargo espera a que un empleado lo acepte o lo rechace en **Pedidos**.
- **Encargar a domicilio**, si el negocio enciende **Encargos a domicilio** y crea sus zonas de reparto: en la misma
  dirección, el cliente dice además su dirección, su código postal y a qué hora se lo llevan hoy, y paga el envío de su
  zona, que puede pedir un mínimo.
- El cliente ve en su móvil si el local lo acepta o lo rechaza, en **Tus pedidos**, y la cuenta de su mesa, la misma que
  el TPV.
- **Mientras nadie ha aceptado ni rechazado el pedido de su mesa, el cliente lo cancela** desde **Tus pedidos**, y lo
  que pedía vuelve a su pedido para cambiarlo y enviarlo otra vez. Aceptado o rechazado, ya no.
- La cuenta se cobra en el TPV como cualquier otra; el encargo, al recogerlo o al entregarlo. Con **Redsys**
  encendida y su pago desde la mesa, el cliente también puede pagar la cuenta de su mesa con tarjeta desde su móvil.

### Quién la usa y qué hace cada uno

- El **propietario**, el **administrador** y el **responsable** ven el código de cada mesa y lo regeneran.
- Todos, también el **empleado**, ven los pedidos que esperan y los aceptan o los rechazan.
- El **empleado** no ve los códigos de las mesas.
- El **propietario** y el **administrador** cambian los ajustes.
- El **asistente** (por voz o por texto, con la sesión de quien habla) hace lo mismo: «¿qué mesas tienen ya su código
  QR para pedir?», «regenera el código QR de la mesa 4 de la terraza», «¿qué ha mandado la mesa 4 desde el móvil?», «da
  paso al pedido online de la mesa 4», «que lo que elijan los clientes con el QR de la mesa entre directo en la mesa». Antes de regenerar, aceptar o rechazar pide confirmar con su tarjeta, que nombra
  la mesa por su número y su zona, como la nombra el plano de sala.

## Referencia adoptada

**Odoo, Square, Toast, Lightspeed, Qamarero, Last.app, SumUp y GloriaFood** (tabla y enlaces en «Decisiones de
mercado»): un QR fijo por mesa con un identificador imposible de adivinar y que un empleado acepte el primer pedido de
una mesa sin cuenta abierta (el «open table» de Qamarero, la aceptación manual de Lightspeed y Toast), con un ajuste
para que todo pedido entre solo (la aceptación automática de Lightspeed y Toast) y otro para pedir solo dentro del
horario del negocio (Last.app). Nadie rota el QR impreso por tiempo ni usa la ubicación del móvil, que pide permiso y falla en
interiores; volver a generar el QR de una mesa es la salida cuando uno ya no se quiere que valga.

## Antes de empezar

1. Pedidos online no viene encendida con ningún tipo de negocio: se activa en **Apps**. Enciende con ella **Mesas**
   (y, por Mesas, **Ventas**), **Clientes**, **Inventario** y **Horarios**, y no se pueden apagar mientras esté
   encendida. Con **Suplementos** y **Menús** encendidas, la carta enseña también los
   suplementos de cada plato y los menús.
2. En **Mesas**, da de alta las zonas y las mesas del local: cada mesa tiene su QR.
3. Cada mesa recibe su código la primera vez que se genera su QR; desde entonces el mismo código vale hasta que se
   regenera.
4. En **Inventario**, la carta de la mesa enseña los productos a la venta que tienen encendido «Mostrar en la carta»,
   como la carta de la Página web, con su foto, su descripción, sus alérgenos y su categoría.
5. Antes de encender «Pedir solo dentro del horario», confirma en **Horarios** la semana del negocio: la que trae de
   fábrica (de lunes a viernes, de 9:00 a 18:00) es una propuesta. Los encargos la usan siempre: la hora de recogida o
   de entrega tiene que caer dentro de ella.

## Pantallas

El menú **Pedidos online** tiene tres pestañas: **Códigos QR**, que solo ven quienes pueden ver los QR de las mesas
(el propietario, el administrador y el responsable), con los botones para generar y regenerar solo para quienes pueden
regenerarlos; **Pedidos**, con los pedidos por aceptar, que ven todos los que pueden aceptar o rechazar los pedidos, también el
empleado; y **Ajustes**, que solo ven el propietario y el administrador. La **Página de la mesa** y la **Página para
encargar** no están en el menú: son las que abren, en el móvil del cliente y sin cuenta ni sesión, el QR de cada mesa y
la dirección para encargar del negocio.

### Códigos QR
Aquí tienes todas las mesas del local, en el orden del plano de sala, cada una con la dirección que abre su QR y
cuándo se generó. Desde aquí ves e imprimes la hoja con el QR de cada mesa para recortarlo y dejarlo en ella, la
descargas en un PDF con todas las mesas, las de una zona o las que marques, ves, imprimes o descargas el de una sola
mesa y, si un QR ya no debe valer, lo regeneras.

#### Detalle
Menú **Pedidos online → Códigos QR**. Lista: Mesa («Mesa 4»), Zona («Sin zona» si no tiene), Dirección y Generado («Sin
QR todavía» en una mesa sin código); en el teléfono se ven la mesa y su zona, y lo demás al abrir la fila. Arriba, dos
botones de solo icono, para las mesas tal como está la lista: las marcadas con su casilla o, sin ninguna marcada, las de
la zona elegida en el filtro **Zona** (el embudo), y todas sin filtro; las mesas sin QR no salen. **Descargar los QR en
PDF** baja sus tarjetas en un solo PDF en A4, «QR de las mesas.pdf»: en la app instalada va a Descargas y dice dónde; en
el navegador, a sus descargas. **Imprimir hoja** abre esas mismas tarjetas en la ventana de las tarjetas. Por fila,
**Ver QR** (el icono del QR) abre la ventana con la tarjeta de esa mesa sola, y **Regenerar QR** pide confirmación
(«¿Regenerar el QR de la mesa 4 (Terraza)?»), o **Generar QR** en una mesa que aún no tiene. Si hay mesas sin QR, un
aviso dice cuántas no salen en la hoja, con **Generar los QR que faltan**.

La ventana de las tarjetas es la de todos los QR del Hub, sin cabecera como la del tique, y enseña lo que hace el
servidor, lo mismo de lo que sale el PDF: la de una mesa, su tarjeta sola y centrada, en una ventana estrecha como la
del tique; la de **Imprimir hoja**, la hoja A4 con tres tarjetas por fila. Cada tarjeta lleva «Escanea para pedir», el
QR, «Mesa 4» y su zona, y su borde discontinuo para recortarla; en una pantalla estrecha la hoja se encoge a su ancho.
Se llama «QR de la mesa 4» o «Códigos QR de las mesas». Abajo, botones de solo icono: **Descargar PDF** baja el PDF de
esas mismas mesas e **Imprimir en A4** imprime la hoja A4 (también la de una mesa, con su tarjeta en su sitio de la
hoja; en la app instalada, por su pantalla de imprimir; en el navegador, por su diálogo); los dos esperan a que llegue
lo que enseña. **Imprimir en la impresora de tiques** saca cada tarjeta, una por papel, por la impresora con la función
Recibo de Impresión, también las de la hoja, y un aviso nombra la impresora («Enviado a Caja.») o dice que esperan en su
cola porque ningún dispositivo la imprime ahora. La ✕ cierra la ventana. El QR va dibujado dentro de la tarjeta: no pide
nada más a internet.

#### Página de la mesa (el cliente, sin sesión)
La que ve el cliente en su móvil al escanear el QR de su mesa: la carta del negocio, con la mesa en la que está
arriba. Desde aquí arma su pedido y lo envía al local.

Dirección `/p/<negocio>/order/<código>`, sin sesión, en el idioma del móvil (español o inglés). Arriba, el nombre del
negocio y «Mesa 4 · Terraza» (sin zona, solo «Mesa 4»). Debajo, **Menús** primero, con el precio cerrado de cada menú y
sus platos («Primeros · Segundos · Bebida»), y después cada categoría de Inventario en su orden, con sus platos
ordenados por nombre: la foto (si la tiene), el nombre, la descripción, «Alérgenos: Gluten, Leche» y el precio; el de
un producto que se vende al peso o por medida dice a qué se refiere («32,00 € / kg», como la línea del TPV). Los
platos sin categoría van al final, en «Otros platos». Tocar un plato abre su ficha con la foto en grande, lo mismo de la
fila y cada grupo de suplementos con cuántos se eligen («Opcional · hasta 2», «Elige 1») y cada opción con sus
alérgenos y lo que suma («+0,50 €»); tocar un menú abre sus platos, curso a curso, del mismo modo, y un plato elegido que
lleva suplementos los pregunta justo debajo de su curso, como la ficha del menú en el TPV. En la ficha se marca
lo que se quiere de cada grupo (en uno de un solo elegido, marcar otro cambia el elegido; uno lleno deja esperando los
demás; lo que se puede repetir lleva uno menos y uno más con su cuenta), cuántos (de un producto al peso, la cantidad en
su unidad, que se teclea como en el TPV: «0,5» kg) y una nota para cocina; **Añadir · 8,00 €** lo pone en el pedido, y espera mientras un grupo no tiene lo que pide. Abajo, **Ver pedido (3) · 25,50 €** abre el
pedido: cada línea con lo que lleva, su nota y su importe, uno menos y uno más (uno menos en una línea de uno la quita; en
una al peso, la cantidad con su unidad, que se puede teclear) y el total; **Enviar pedido** lo manda al local. Si el negocio solo deja pedir dentro de su horario y ahora está
cerrado, arriba dice «Ahora no se aceptan pedidos» con «Pregunta al personal.», y en el pedido **Enviar pedido** se
queda apagado con el mismo aviso. Los importes son los de la carta, con su IVA si el negocio vende con los precios sin
IVA (Ventas › Ajustes, «Precios con IVA incluido» apagado): entonces el total lo calcula el servidor como lo cobrará el
TPV, que suma el IVA una vez por tipo, y **Enviar pedido** espera mientras lo calcula. El local vuelve a ponerles precio al
recibir el pedido. Enviado, el pedido sale arriba, en **Tus pedidos**: cada pedido que ha enviado ese móvil, el más
nuevo primero, con lo que pide («2× Croquetas (Alioli) · 1× Menú del día (Lentejas, Merluza)»), su total, la hora del local y su
estado: **Pendiente** («El local lo confirmará enseguida.»), **Aceptado** («Ya está en la cuenta de la mesa y va a
cocina.»), **Rechazado** («El local no lo ha aceptado. Pide ayuda al personal.») o **Cancelado** («Lo has cancelado.»).
Uno **Pendiente** lleva **Cancelar pedido** (el icono de la equis), que pregunta antes («¿Cancelar este pedido?», con
**Cancelar pedido** y **Mantenerlo**); cancelado, lo que pedía vuelve al pedido, que se abre para cambiarlo y enviarlo
otra vez. Se pone al día sola mientras alguno está pendiente, y recargar la página los conserva. Con la cuenta de la mesa abierta, arriba sale **Ver la cuenta ·
25,50 €**, con su total, que abre **Tu cuenta**: todo lo que lleva la cuenta, lo pidiera ese móvil, otro móvil de la
mesa o el camarero en el TPV, cada línea con lo que lleva y su importe, el descuento si lo hay y el total, lo mismo que
el TPV; se pone al día sola. Con **Redsys** encendida y su pago desde la mesa, **Tu cuenta** se paga ahí con tarjeta,
como lo describe el manual de Redsys; si no, solo se lee, con **Cerrar**.

### Pedidos
Aquí esperan los pedidos de las mesas que aún no tenían la cuenta abierta y los encargos para recoger y a domicilio, del
más antiguo al más nuevo. Desde aquí aceptas cada uno, y entra en la cuenta de su mesa (un encargo, en una cuenta propia)
y va a cocina, o lo rechazas.

#### Detalle
Menú **Pedidos online → Pedidos**, o el aviso «2 pedidos por aceptar» del centro de avisos, que cuenta los encargos
para recoger y a domicilio (no los pedidos de las mesas) y lleva aquí mientras quede alguno. Lista: Dónde
(«Mesa 4 · Terraza»; «Mesa borrada» si ya no existe; «Para recoger · 13:30» en
un encargo para recoger y «A domicilio · 21:30» en uno a domicilio: la hora sola, porque es para el día en que se
envió, el de «Llegó»), Cliente (el nombre y el teléfono de
quien encarga, o «Cliente borrado» si su ficha ya no existe, y en uno a domicilio también su dirección y su código
postal: «Ana García · +34 600 111 222 · Calle Mayor 3, 2.º B · 28001», solo «Cliente borrado» si se borraron sus datos
(ONLINE_ORDER-F17); nada en el de una mesa), Pedido (cada línea con su
cantidad, lo que lleva y su nota, una debajo de otra: «2× Croquetas (Alioli)» y, debajo, «1× Menú del día (Lentejas,
Merluza)», y la de un producto al peso con su unidad, «0,5 kg Gambas»; en uno a domicilio
acaba en el envío, «Envío 2,50 €», o «Envío gratis» si su zona no lo cobra), Total y Llegó (la
hora). El pedido y el cliente se leen enteros antes de decidir, sin pasar el ratón ni tocar nada: lo que no cabe en una
línea sigue en la de debajo, nunca se corta con «…». En una pantalla estrecha, lo que no cabe se ve al abrir la fila
(primero se va quien encarga, después el total y después «Llegó», antes que cortar la hora de un encargo en «Dónde»).
Por fila, **Aceptar** (el icono de la marca) y **Rechazar** (el de la equis), que pide
confirmación («¿Rechazar el pedido de la mesa 4?»; el de una mesa borrada, «¿Rechazar el pedido de una mesa borrada?»;
el de un encargo, «¿Rechazar el encargo de Ana García?», o «¿Rechazar el encargo de un cliente borrado?») y dice lo que
pasa: en el de una mesa, «No entra nada de él en la cuenta de la mesa ni en cocina.»; en un encargo, que no tiene mesa,
«No se abre ninguna cuenta ni va nada a cocina. El cliente lo verá rechazado.». Aceptar
un encargo para recoger abre su cuenta para llevar en Ventas, «Ana García · 13:30», y la manda a cocina (ONLINE_ORDER-F10);
uno a domicilio, su cuenta con la línea «Envío» (ONLINE_ORDER-F15). Se actualiza sola: un pedido nuevo aparece al llegar y uno que decide otro empleado se va.

### Ajustes
Aquí decides si los pedidos de las mesas entran solos o el primero de cada mesa espera a que lo acepte alguien, si
las mesas solo pueden pedir dentro del horario del negocio y si el negocio acepta encargos para recoger y a domicilio;
das de alta las zonas de reparto y tienes la dirección para encargar con su QR para compartirla.

#### Detalle
Menú **Pedidos online → Ajustes**. Cuatro interruptores, cada uno con lo que hace debajo: **Aceptar los pedidos
automáticamente** («Todo pedido entra en la cuenta de la mesa y va a cocina sin que nadie lo acepte, también el primero
de una mesa sin cuenta abierta.»), **Pedir solo dentro del horario** («Fuera del horario de Horarios, la página de la
mesa enseña la carta, pero no deja enviar pedidos.»), **Encargos para recoger** («Los clientes encargan desde la
dirección para encargar y pasan a por su encargo. Apagado, esa dirección dice que el negocio no acepta encargos para
recoger ahora.») y **Encargos a domicilio** («Los clientes encargan desde la dirección para encargar y se lo llevas,
dentro de tus zonas de reparto. Apagado, esa página no ofrece llevarlo a domicilio.»). Los cuatro vienen apagados de
fábrica. Con la semana de Horarios sin confirmar, un aviso dice, en una sola frase, que la mesa solo podrá pedir (con el
segundo encendido), que los clientes solo podrán recoger (con el tercero) y que solo podrán recibir encargos a domicilio
(con el cuarto) en la semana de fábrica, de lunes a viernes de 9:00 a 18:00, con **Ir a Horarios** para quien puede
cambiar el horario. **Guardar**, apagado sin cambios. Debajo, **Zonas de reparto**: cada zona con su Nombre, sus
Códigos postales, su Pedido mínimo («Sin mínimo» si es 0) y su Envío («Gratis» si es 0), por nombre; en una pantalla
estrecha, lo que no cabe se ve al abrir la fila (primero se van los códigos postales; en el teléfono queda el nombre). Arriba, **Añadir zona** (el «+»); por fila, **Editar** (el icono del lápiz) y **Eliminar** (el de la papelera),
que pide confirmación («¿Eliminar la zona Centro?»). Las dos abren la misma ventana: **Nombre**, **Códigos postales**
(«Separados por comas: 28001, 28002, 28012»), **Pedido mínimo** y **Envío**, en la moneda del negocio (vacíos o 0, sin
mínimo y gratis), y **Guardar**, que espera hasta tener el nombre y algún código postal y dice qué falta. Con **Encargos
a domicilio** encendido y sin ninguna zona, en lugar de la lista vacía un aviso dice «Sin zonas de reparto, nadie puede
encargar a domicilio.» con **Añadir zona**. Debajo, **Dirección para encargar**: la dirección, con **Copiar enlace** (el
icono de copiar) al lado, y junto al título **Código QR de la dirección para encargar** (el icono del QR), que abre la
ventana de la tarjeta de un QR, la de todos los QR del Hub: la tarjeta «Escanea para pedir», el QR y «Para recoger», con **Descargar
PDF**, **Imprimir en A4** e **Imprimir en la impresora de tiques**, y **Copiar enlace** y el QR en **PNG** o **SVG** (para
la web, las redes o una imprenta). Es una sola para el negocio, para recoger y a domicilio, distinta de las de las mesas,
y no cambia. Se actualiza sola si otra persona cambia los ajustes o las zonas, o si se confirma el horario.

#### Página para encargar (el cliente, sin sesión)
La que ve el cliente en su móvil al abrir la dirección para encargar del negocio: la misma carta que la de una mesa, con
lo que ofrece el negocio arriba, «Para recoger», «A domicilio» o los dos. Desde aquí arma su encargo, dice su nombre, su
teléfono y a qué hora pasa o, a domicilio, adónde y a qué hora se lo llevan, y lo envía al local.

Dirección `/p/<negocio>/order`, sin sesión, en el idioma del móvil. Arriba, el nombre del negocio y lo que ofrece:
«Para recoger», «A domicilio» o «Para recoger o a domicilio». A domicilio solo se ofrece con **Encargos a domicilio**
encendido y alguna zona de reparto (ONLINE_ORDER-F13). La carta, la ficha de cada plato o menú y el pedido son los de
la **Página de la mesa**. En el pedido, si el negocio ofrece los dos, el cliente elige **Para recoger** (de entrada) o
**A domicilio**. Para recoger, encima de **Enviar pedido**, tres campos: **Nombre**, **Teléfono** y **Hora de recogida**
(de hoy, a la hora del negocio). A domicilio, cinco: **Nombre**, **Teléfono**, **Dirección** («Calle, número, piso y
puerta»), **Código postal** y **Hora de entrega**; con el código postal de una zona, el pedido suma la línea «Envío ·
2,50 €» («Envío · Gratis» si es 0) y el total con ella, y si los platos no llegan al mínimo de su zona, dice «El pedido
mínimo a domicilio en tu zona es de 15,00 €: añade algo más.» y **Enviar pedido** espera. Enviado, el encargo sale
arriba, en **Tus pedidos**, como **Pendiente** («El local lo confirmará enseguida.»), el de a domicilio también con
«A domicilio · 21:30»; cuando el local lo acepta, como **Aceptado** («Ya va a cocina. Se paga al recogerlo.» o, a
domicilio, «Ya va a cocina. Se paga al recibirlo.»), y si lo rechaza, como **Rechazado**. El horario de
«Pedir solo dentro del horario» es de las mesas: aquí manda la hora de recogida o de entrega. Si el negocio no ofrece ni
recoger ni llevar a domicilio, la página dice «Este negocio no acepta encargos para recoger ahora» (si solo llevaba a
domicilio, «Este negocio no acepta encargos a domicilio ahora») con «Vuelve a intentarlo más tarde o llama al local.»,
debajo del nombre del negocio, sin carta ni pedido; los encargos que ese móvil ya envió siguen en **Tus pedidos**.

## Estados de cada pantalla

| Pantalla | Cargando | Vacío | Error |
|---|---|---|---|
| Códigos QR | La lista en carga; **Imprimir hoja** y **Descargar los QR en PDF**, apagados hasta tener todas las mesas, y si ninguna mesa de las que deja la lista tiene QR; mientras se prepara el PDF, **Descargar los QR en PDF** espera; en la ventana de las tarjetas, la forma de una hoja mientras llega, y **Descargar PDF** e **Imprimir en A4** esperan; mientras van las tarjetas a la impresora de tiques, su botón espera | «Aún no hay mesas», con **Ir a Mesas** a quien puede añadirlas; con un filtro de zona que no deja ninguna mesa, «Ninguna mesa coincide con el filtro» | El de la lista con «Reintentar»; el de generar o regenerar, en un aviso efímero con su motivo; «No se han podido imprimir los QR.», con el motivo cuando el aparato lo da; el de descargar el PDF, en un aviso efímero con su motivo («No se han podido descargar los QR: …»); si la hoja no llega a la ventana, «No se pudo cargar el documento», con el motivo del servidor y «Reintentar»; el de la impresora de tiques, en un aviso efímero con su motivo (Impresión apagada, sin impresora de tiques) |
| Ajustes | «Cargando…»; las zonas, en carga; mientras se guarda, **Guardar** espera; en la ventana del QR de la dirección para encargar, la forma de la tarjeta mientras llega, y **Descargar PDF** e **Imprimir en A4** esperan | Los ajustes, no aplica: hasta guardarlos, los de fábrica. Sin zonas, «Aún no hay zonas de reparto» con «Añade una por cada zona a la que llevas los encargos, con sus códigos postales.»; con **Encargos a domicilio** encendido, en su lugar, «Sin zonas de reparto, nadie puede encargar a domicilio.» con **Añadir zona** | «No se han podido cargar los ajustes.»; el de guardar, en un aviso sobre **Guardar** con su motivo; «No se han podido cargar las zonas de reparto.» con «Reintentar»; el de guardar una zona, en su ventana y debajo de su campo; el de eliminarla, en un aviso efímero; «No se pudo copiar el enlace: selecciónalo y cópialo a mano.»; en la ventana del QR, «No se pudo copiar el enlace.», «No se ha podido descargar el QR.» y lo que falla al imprimir o al bajar el PDF, con su motivo, en un aviso efímero |
| Pedidos | La lista en carga; mientras se acepta o se rechaza un pedido, sus dos botones esperan | «No hay pedidos por aceptar», con «Los pedidos de las mesas sin cuenta abierta y los encargos aparecerán aquí.» | El de la lista con «Reintentar»; el de aceptar o rechazar, en un aviso efímero con su motivo |
| Página para encargar | Los de la Página de la mesa | Los de la Página de la mesa | Los de la Página de la mesa, salvo el del QR, que aquí no hay; sin recoger ni llevar a domicilio, «Este negocio no acepta encargos para recoger ahora» (o «… a domicilio ahora», si solo llevaba a domicilio) con «Vuelve a intentarlo más tarde o llama al local.», solo con el nombre del negocio; un campo vacío del encargo, debajo del campo; un teléfono que no es válido, su motivo de Clientes; «Esa hora ya ha pasado: elige una más tarde.»; «A esa hora no se recoge: elige una hora dentro del horario de hoy.» («A esa hora no se entrega…», a domicilio); «No llevamos pedidos a ese código postal.», debajo de **Código postal**; el pedido mínimo de su zona, encima de **Enviar pedido**; si el negocio apaga una de las dos mientras se encarga, su motivo en el pedido, que se queda con la otra para enviarlo |
| Página de la mesa | «Cargando la carta…»; en la ficha de un plato, «Cargando sus suplementos…»; mientras se envía, **Enviar pedido** espera; mientras se cancela un pedido, su **Cancelar pedido** espera; en **Tu cuenta**, «Cargando tu cuenta…» | «Aún no hay platos en la carta», con «Pregunta al personal qué puedes pedir.»; el pedido sin nada, «Tu pedido está vacío» con «Añade platos de la carta.» | «No se ha podido cargar la carta.» con «Reintentar»; en la ficha, «No se han podido cargar sus suplementos.» con «Reintentar»; un QR que ya no vale, «Este QR ya no está activo» con «Pide ayuda al personal.», sin nada del negocio; un pedido rechazado, su motivo en el pedido, que se queda para enviarlo otra vez; sin respuesta al enviarlo, «No hemos podido confirmar si tu pedido se ha enviado. Si vuelves a enviarlo, no se duplicará.»; fuera del horario, si el negocio solo deja pedir dentro de él, «Ahora no se aceptan pedidos» con «Pregunta al personal.»; si **Tus pedidos** o la cuenta no se pueden poner al día, «Reconectando…» y lo pintado se queda; la cuenta que no se puede leer, «No se ha podido cargar tu cuenta.» con «Reintentar»; el de cancelar un pedido, debajo de **Tus pedidos**: «Este pedido ya está decidido.» si el local lo decidió antes, con su estado de verdad en el pedido, y sin conexión, «Sin conexión. Compruébala y vuelve a intentarlo.» |

«Reconectando…» mientras se recupera la conexión en vivo (lo pintado se queda).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| ONLINE_ORDER-F01 | Generar o regenerar el QR de una mesa | hecho |
| ONLINE_ORDER-F02 | Ver, imprimir y descargar la hoja de QR de las mesas | hecho |
| ONLINE_ORDER-F03 | El cliente abre la carta desde el QR de su mesa | hecho |
| ONLINE_ORDER-F04 | El cliente pide desde su mesa | hecho |
| ONLINE_ORDER-F05 | Aceptar o rechazar el primer pedido de una mesa | hecho |
| ONLINE_ORDER-F06 | El cliente ve si su pedido se ha aceptado y la cuenta de su mesa | hecho |
| ONLINE_ORDER-F07 | Configurar los pedidos desde la mesa | hecho |
| ONLINE_ORDER-F08 | La cuenta dice que el pedido es online | hecho |
| ONLINE_ORDER-F09 | El cliente encarga para recoger | hecho |
| ONLINE_ORDER-F10 | Aceptar o rechazar un encargo para recoger | hecho |
| ONLINE_ORDER-F11 | El cliente ve si su encargo se ha aceptado | hecho |
| ONLINE_ORDER-F12 | Encender los encargos para recoger y compartir su dirección | hecho |
| ONLINE_ORDER-F13 | Encender los encargos a domicilio y sus zonas de reparto | hecho |
| ONLINE_ORDER-F14 | El cliente encarga a domicilio | hecho |
| ONLINE_ORDER-F15 | Aceptar o rechazar un encargo a domicilio | hecho |
| ONLINE_ORDER-F16 | El cliente ve si su encargo a domicilio se ha aceptado | hecho |
| ONLINE_ORDER-F17 | Borrar los datos personales de un cliente (RGPD) | hecho |
| ONLINE_ORDER-F18 | El cliente lee la carta en su idioma | no hecho — la carta enseña los platos como se escribieron (hub#2312) |
| ONLINE_ORDER-F19 | El cliente cancela su pedido pendiente y vuelve a su pedido para cambiarlo | hecho |

### ONLINE_ORDER-F01 Generar o regenerar el QR de una mesa
Estado: hecho
Actor: propietario, administrador o responsable; el asistente, con la sesión de quien habla
Pantalla: Códigos QR
Pasos:
1. Elige la mesa en **Códigos QR** o, hablando con el asistente, por su número y, si el número se repite, por
   su zona («la 4 de la terraza»).
2. Pulsa **Regenerar QR**: la confirmación nombra la mesa y avisa de que el QR impreso deja de valer en ese momento.
   El asistente enseña lo mismo en su tarjeta: busca la mesa dicha como la buscará la regeneración y nombra la que
   encuentra, con su número y su zona («4 (Terraza)» cuando se dijo «la 4 de la terr»). Si lo dicho vale para varias
   mesas o para ninguna, no sale tarjeta y el asistente pregunta cuál. El «sí» vale solo para la mesa que enseñó la
   tarjeta: si antes de confirmar otra encaja mejor con lo dicho, no se regenera nada y sale la tarjeta nueva.
3. Al confirmar, la mesa recibe un código nuevo: el anterior deja de abrir la página de la mesa en ese momento, y un
   aviso pide imprimir el nuevo (**Ver QR** en su fila, e **Imprimir en A4** en su ventana).
4. Una mesa que aún no tiene código recibe el primero con **Generar QR**, sin confirmación, porque no hay nada impreso
   que deje de valer; **Generar los QR que faltan** se lo da, una tras otra, a todas las que aún no tienen.
Entra: la mesa, de Mesas.
Sale: el código nuevo de la mesa, la dirección de su página y cuándo se generó; el aviso de que se ha regenerado.
Si falla: no cambia nada en esa mesa, y el aviso dice el motivo. La mesa no existe o está borrada («Esa mesa no existe
en este negocio.»); el número se repite en varias zonas y no se dice cuál (Mesas pide la zona); quien lo pide no puede
cambiar los QR de las mesas («No tienes permiso»; en pantalla no le salen los botones). **Generar los QR que faltan** se
para en la primera mesa que falla: las anteriores ya tienen su QR.
Implicados: ONLINE_ORDER-F02, TABLE-F02, TABLE-F04

### ONLINE_ORDER-F02 Ver, imprimir y descargar la hoja de QR de las mesas
Estado: hecho
Actor: propietario, administrador o responsable; el asistente, con la sesión de quien habla, da la lista y el PDF
Pantalla: Códigos QR
Pasos:
1. Abre **Pedidos online → Códigos QR**: cada mesa con su número, su zona y, si ya tiene código, la dirección de
   su página y cuándo se generó. Las mesas salen en el orden del plano de sala (la 2 antes que la 10).
2. Pulsa **Imprimir hoja**: se abre la ventana de las tarjetas con la hoja A4 de un QR por mesa, con su número y su
   zona, para recortar y dejar en cada mesa, de las mesas que deja la lista (las marcadas, las de la zona del filtro o
   todas). Las mesas que aún no tienen QR no salen, y la pantalla dice cuántas son. En la ventana, **Imprimir en A4** la
   imprime, **Descargar PDF** la baja en PDF e **Imprimir en la impresora de tiques** saca una tarjeta por mesa por la
   impresora de tiques del negocio (la de la función Recibo de Impresión): un aviso nombra la impresora.
3. Para una sola mesa (la del QR regenerado), **Ver QR** en su fila abre la ventana con su tarjeta sola, con los mismos
   tres botones. Hablando con el asistente («imprime el QR de la mesa 4 en la impresora de tiques»), la saca por la
   impresora de tiques.
4. Para tenerla como fichero, pulsa **Descargar los QR en PDF**: baja un solo PDF en A4 con las mismas tarjetas, de las
   mesas que deja la lista: las que marcas con su casilla o, sin marcar ninguna, las de la zona elegida en el filtro
   **Zona**, y todas si no hay filtro. Hablando con el asistente («dame en PDF los QR de las mesas de la terraza»),
   entrega el mismo fichero.
Entra: las mesas y sus zonas, de Mesas.
Sale: un trabajo en la cola de Impresión por cada tarjeta, cuando se sacan por la impresora de tiques; lo demás solo se
lee, se imprime en el aparato y se descarga.
Si falla: sin mesas dadas de alta, «Aún no hay mesas», con **Ir a Mesas**; si el aparato no imprime, «No se han podido
imprimir los QR.», con su motivo cuando lo da; si la hoja no llega a la ventana, «No se pudo cargar el documento», con
el motivo y «Reintentar»; si ninguna de las mesas elegidas tiene QR, **Imprimir hoja** y **Descargar los QR en PDF** se
quedan apagados (por la API, «Ninguna de esas mesas tiene QR todavía: genéralo primero.»); si el servidor no puede hacer el PDF, «No se han podido
descargar los QR: El PDF no se puede hacer ahora mismo. Inténtalo más tarde.»; por la impresora de tiques, con Impresión
apagada, «Impresión está apagada: actívala en Apps para imprimir en la impresora de tiques.», sin ninguna impresora con
la función Recibo, «No hay ninguna impresora de tiques: añade una en Impresión para imprimir el QR.», y una mesa sin QR,
«Esta mesa aún no tiene QR: genéralo primero.», sin imprimir nada; quien no puede imprimir en Impresión recibe su «No
tienes permiso»; quien no puede ver los QR de las mesas no
ve la pestaña («No tienes permiso» por la API).
Implicados: ONLINE_ORDER-F01, TABLE-F02, WEBSITE-F09, BASE-F141

### ONLINE_ORDER-F03 El cliente abre la carta desde el QR de su mesa
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página de la mesa
Pasos:
1. Escanea el QR de su mesa con la cámara del móvil y se abre la página de la mesa, con el nombre del negocio y su
   mesa con la zona («Mesa 4 · Terraza»).
2. Ve la carta completa: los menús y los productos a la venta que se muestran en la carta, por categoría, con su foto,
   su descripción, sus alérgenos y su precio. El de un producto que se vende al peso o por medida dice a qué se refiere
   («32,00 € / kg»). El de un menú «para llevar» con platos a distinto IVA, en un negocio que vende con los precios sin
   IVA, es el que se paga con la primera elección de cada curso; el pedido dice el importe exacto de lo elegido. Lo
   agotado no sale, ni lo que el negocio no muestra en la carta.
3. Toca un plato y ve sus suplementos, cuántos se eligen de cada grupo y lo que suma cada uno; toca un menú y ve sus
   platos, curso a curso, con sus alérgenos, y al elegir un plato que lleva suplementos los ve debajo de su curso.
4. Si la mesa tiene la cuenta abierta con algo por cobrar, arriba ve **Ver la cuenta** con su total y, con **Redsys**
   encendida y su pago desde la mesa, la puede pagar con tarjeta.
Entra: la carta (Inventario y, si están encendidas, Suplementos y Menús), la mesa (Mesas) y la cuenta abierta de la mesa
(Ventas).
Sale: nada; solo se lee. La página no enseña costes, existencias, impuestos ni nada del personal.
Si falla: un QR que ya no vale (regenerado, o de una mesa borrada) enseña «Este QR ya no está activo» con «Pide ayuda
al personal.», y nada del negocio; sin platos a la venta, «Aún no hay platos en la carta»; si la carta no carga, «No se
ha podido cargar la carta.» con «Reintentar»; un plato que se ha quitado mientras el cliente miraba la carta dice al
tocarlo «Este plato ya no está en la carta.» y sale de ella.
Implicados: ONLINE_ORDER-F01, INVENTORY-F26, INVENTORY-F36, COMBO-F14, REDSYS-F03, REDSYS-F04, ONLINE_ORDER-F18

### ONLINE_ORDER-F04 El cliente pide desde su mesa
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página de la mesa
Pasos:
1. En la carta de su mesa, toca un plato o un menú, marca sus suplementos o los platos de cada curso y los suplementos
   de cada plato elegido, elige cuántos, escribe si quiere una nota para cocina y pulsa **Añadir**, que espera a que
   cada grupo tenga lo que pide. De un producto que se vende al peso o por medida teclea la
   cantidad en su unidad, como en el TPV (0,5 kg), y **Añadir** dice lo que cuesta esa cantidad.
2. Pulsa **Ver pedido**: revisa cada línea y el total, cambia cuántos o quita alguna. El Atrás del teléfono, con un
   plato, el pedido o la cuenta abiertos, cierra solo esa hoja: sigue en la carta y su pedido no se pierde.
3. Pulsa **Enviar pedido**: el pedido queda guardado en el local, la hoja se cierra enseñando el pedido tal como se
   envió, la página dice «Pedido enviado», a la vista esté donde esté el cliente en la carta, y el pedido sale debajo, en **Tus pedidos**. Si la mesa tiene la cuenta
   abierta, o el negocio acepta los pedidos automáticamente, entra en ella; si no, espera a que lo acepten, con la mesa
   «Ocupada» mientras tanto.
Entra: la carta (Inventario y, si están encendidas, Suplementos y Menús) y la mesa (Mesas).
Sale: el pedido de la mesa, cada plato con sus suplementos y cada menú con sus platos y los suplementos de cada uno al
precio de la carta, con el total que cobrará el TPV (con los precios sin IVA, el IVA que suma el TPV), y su aviso. Un menú se valora con la misma regla que usa el TPV al añadirlo, así que lo que se envía
se puede aceptar. Un producto al peso va con su cantidad en su unidad y cuesta lo que cobraría su línea en el TPV (el precio por esa
cantidad, redondeado una vez al céntimo); al aceptarlo, entra así en la cuenta y en la comanda.
Si falla: no se guarda nada, el pedido se queda en el móvil para enviarlo otra vez y el motivo queda a la vista. El de un
plato sale debajo de su línea del pedido y se quita al cambiar esa línea, y la carta se pone al día. Un plato o un menú
que ya no está en la carta (agotado, oculto o quitado mientras pedía: «Esto ya no está en la carta: quítalo de tu pedido y vuelve a
enviarlo.»); un suplemento o un plato del menú que ya no se ofrece («“Leche de avena” ya no se ofrece con este plato:
quítalo de tu pedido y vuelve a añadirlo.»); un grupo de suplementos (también el de un plato del menú) o un curso del menú sin lo que pide, o un plato
del menú agotado (el motivo de Suplementos o de Menús); demasiados pedidos seguidos desde la misma mesa o en el negocio («Demasiados pedidos seguidos.
Inténtalo dentro de unos minutos o pide ayuda al personal.»); un QR que ya no vale («Este QR ya no está activo»); fuera
del horario, si el negocio solo deja pedir dentro de él («Ahora no se aceptan pedidos. Pregunta al personal.»). Sin
respuesta del local, porque la conexión se ha cortado al enviarlo: «No hemos podido confirmar si tu pedido se ha enviado.
Si vuelves a enviarlo, no se duplicará.»; al pulsar otra vez **Enviar pedido**, si el primero ya había llegado, la
página dice «Pedido enviado» con ese mismo pedido, que entra una sola vez en Pedidos, en la cuenta de la mesa y en
cocina; si entre tanto se ha cambiado el pedido, «Tu pedido ya se había enviado, tal como estaba antes de tus últimos
cambios. Si lo envías otra vez, llegará otro pedido.». Una cantidad que no encaja con el escalón de su
unidad no se guarda («La cantidad no encaja con el escalón del producto (1 g).»). Una cantidad escrita que se puede leer
de dos maneras («1.250», que tanto puede ser 1250 como 1,25) se queda escrita con las dos lecturas debajo, «Esta cifra se
puede leer de dos maneras: …», y ni **Añadir** ni **Enviar pedido** siguen hasta que se escribe una de las dos. Un precio que el negocio ha cambiado
mientras pedía (el de un plato, el de un suplemento, también dentro de un menú, o el de un menú), con el que el pedido ya
no cuesta el total que enseñaba: «Ha cambiado un precio mientras pedías: tu pedido ya lo muestra. Revísalo y vuelve a
enviarlo.». La carta se pone al día y el pedido enseña cada línea y el total con los precios de ahora; al pulsar otra vez
**Enviar pedido** sale con ese total.
Implicados: ONLINE_ORDER-F03, ONLINE_ORDER-F05, ONLINE_ORDER-F06, ONLINE_ORDER-F07, INVENTORY-F26, SALE-F10, SALE-F42

### ONLINE_ORDER-F05 Aceptar o rechazar el primer pedido de una mesa
Estado: hecho
Actor: empleado, responsable, administrador o propietario; el asistente, con la sesión de quien habla
Pantalla: Pedidos; Ventas › Vender, «Elegir mesa»
Pasos:
1. Si la mesa ya tiene la cuenta abierta, el pedido entra en ella sin esperar y se manda a cocina con todo lo que la
   cuenta tenía sin mandar, también lo que el camarero había apuntado en el TPV. Entra una sola vez, aunque el cliente
   lo vuelva a enviar porque no le llegó la respuesta.
2. Si no la tiene, el pedido espera. Mientras espera, su mesa sale «Ocupada» en el plano de sala y en «Elegir mesa» del
   TPV, al momento y sin recargar, también si estaba Reservada; no se abre ninguna cuenta ni se toca la reserva. Espera
   en **Pedidos**, con cada pedido pendiente: la mesa, lo que pide, su total y cuándo llegó. El centro de avisos no lo
   cuenta (su aviso «1 pedido por aceptar» es de los encargos). En Ventas › Vender, esa mesa parpadea en «Elegir mesa»
   con la marca del QR hasta que alguien la toca, el botón de mesa lleva la misma señal, y al tocarla se abre el pedido
   sin salir de Vender, con los mismos **Aceptar** y **Rechazar**. Con «Aceptar los pedidos automáticamente» encendido
   no espera: abre la cuenta de la mesa él solo, como al aceptarlo, sin camarero.
3. Pulsa **Aceptar**, en Pedidos o en la ventana de la mesa en Vender: se abre la cuenta de la mesa, como al sentar a alguien en Mesas, entran las líneas con los
   precios de Ventas y se mandan a cocina; el pedido sale de la lista. Desde Vender, esa cuenta queda además en el TPV,
   para seguir atendiendo la mesa. Si la mesa estaba Reservada, quien pide desde ella es el grupo de la reserva: la
   reserva pasa a Sentada con esa cuenta (en Reservas se ve en unos segundos) y, si la pintan dos, la de hora más
   cercana, mientras la otra sigue esperando; la cuenta lleva el cliente de esa reserva. Con «Aceptar los pedidos
   automáticamente», igual.
4. O pulsa **Rechazar** y confirma: el pedido sale de la lista, la cuenta de la mesa no cambia y la mesa vuelve a como
   estaba (Disponible o Reservada), si no espera otro pedido suyo.
5. Cobrada o anulada la cuenta, el siguiente pedido de esa mesa vuelve a esperar.
6. Si el cliente lo cancela desde su móvil mientras espera, sale de **Pedidos** y de la ventana de la
   mesa al momento, y la mesa vuelve a como estaba.
Entra: el pedido pendiente.
Sale: la cuenta de la mesa con sus líneas y la comanda, o el pedido rechazado, con quién lo decidió y cuándo, y su aviso.
Si falla: no cambia nada, el pedido sigue esperando y el aviso dice el motivo. Otro empleado ya lo ha decidido, o el
cliente lo ha cancelado («Este pedido ya está decidido.»); Mesas o Ventas no lo dejan entrar (la mesa está fuera de servicio o se ha borrado, un plato
ya no se vende: su motivo, con el plato; uno de sus suplementos ya no se ofrece: «“Leche de avena” ya no se ofrece con
“Café”.»), y entonces se rechaza; quien no puede aceptar pedidos o abrir la cuenta de una mesa («No
tienes permiso»).
Implicados: ONLINE_ORDER-F04, ONLINE_ORDER-F06, ONLINE_ORDER-F07, ONLINE_ORDER-F19, TABLE-F09, TABLE-F10, TABLE-F18, TABLE-F28, SALE-F19, SALE-F20, KITCHEN-F05

### ONLINE_ORDER-F06 El cliente ve si su pedido se ha aceptado y la cuenta de su mesa
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página de la mesa
Pasos:
1. Tras enviar su pedido, la página de la mesa sube hasta «Pedido enviado» y lo enseña debajo, en **Tus pedidos**, con lo que pide, su total, la hora
   y su estado: **Pendiente** mientras el local lo decide; **Aceptado** si la mesa tenía la cuenta abierta, si el
   negocio acepta los pedidos automáticamente o cuando un empleado lo acepta; **Rechazado** si un empleado lo rechaza,
   con «Pide ayuda al personal.»; **Cancelado** si lo canceló el propio cliente.
2. Mientras alguno está pendiente, la página se pone al día sola: cuando un empleado lo decide, su estado cambia sin
   tocar nada.
3. Al recargar la página siguen ahí los pedidos que ha enviado ese móvil; los de otro móvil de la mesa, no.
4. Con la cuenta de la mesa abierta, arriba sale **Ver la cuenta · 25,50 €**, con el total de la cuenta. Abre **Tu
   cuenta**: todo lo que lleva la cuenta de la mesa, lo pidiera ese móvil, otro móvil de la mesa o el camarero en el TPV,
   cada línea con su cantidad, lo que lleva y su importe, con el descuento propio de esa línea si lo tiene; lo que quita
   el descuento de la cuenta, si lo hay, y el total: lo mismo que ve el camarero en el TPV. Las líneas menos ese
   descuento dan el total, y los importes llevan el IVA aunque los precios del negocio no lo incluyan. Un pedido que aún espera no está en la cuenta: sigue en **Tus pedidos**. Con la cuenta dividida en dos en
   el TPV, enseña las dos juntas.
5. La cuenta se pone al día sola cada pocos segundos, también con **Tu cuenta** abierta: lo que apunta el camarero sale
   sin tocar nada. Si la cuenta se puede pagar desde la mesa, **Tu cuenta** lleva **Pagar con tarjeta**; si no (Redsys
   apagada o sin el pago desde la mesa, la cuenta dividida, el negocio exige un cliente en cada venta), solo se lee, con
   **Cerrar**.
Entra: los pedidos que ha enviado ese móvil desde el QR de su mesa y la cuenta abierta de la mesa (Ventas).
Sale: nada; solo se lee. La página no dice quién decidió un pedido ni quién apuntó cada línea, ni nada de otras mesas,
ni impuestos ni costes.
Si falla: un QR que ya no vale (regenerado, o de una mesa borrada) deja de enseñar los pedidos y la cuenta y dice «Este
QR ya no está activo» con «Pide ayuda al personal.»; sin conexión, «Reconectando…» y lo pintado se queda hasta que
vuelve; si la cuenta no se puede leer al abrir la página o **Tu cuenta**, «No se ha podido cargar tu cuenta.» con
«Reintentar». Una cuenta que Ventas no puede valorar (una línea a la que no se aplica ninguna regla de impuestos) no
sale en la página: la resuelve el personal en el TPV.
Implicados: ONLINE_ORDER-F04, ONLINE_ORDER-F05, ONLINE_ORDER-F19, SALE-F19, REDSYS-F03

### ONLINE_ORDER-F07 Configurar los pedidos desde la mesa
Estado: hecho
Actor: propietario o administrador; el asistente, con la sesión de quien habla
Pantalla: Ajustes
Pasos:
1. Abre **Pedidos online → Ajustes**.
2. Enciende o apaga **Aceptar los pedidos automáticamente** (apagado de fábrica). Apagado, el primer pedido de una mesa
   sin cuenta abierta espera a que lo acepte un empleado, con la mesa «Ocupada» mientras tanto. Encendido, todo pedido entra solo en la
   cuenta de la mesa y va a cocina; si la mesa no tiene cuenta, la abre con el origen «Pedido online» y sin camarero.
3. Enciende o apaga **Pedir solo dentro del horario** (apagado de fábrica). Encendido, fuera del horario de Horarios la
   página de la mesa sigue enseñando la carta, pero dice «Ahora no se aceptan pedidos» y no deja enviarlos; dentro del
   horario, se pide como siempre.
4. Pulsa **Guardar**: los cambios valen desde el pedido siguiente. Los pedidos que ya esperan siguen esperando a que
   alguien los decida.
5. Salir de **Pedidos online → Ajustes** con un cambio sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir
   editando» lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, salen como están guardados.
Entra: los ajustes de la app y el horario del negocio (Horarios), que dice si ahora está abierto y si su semana está
confirmada.
Sale: los ajustes guardados, con quién y cuándo, y su aviso.
Si falla: no se guarda nada y el aviso dice el motivo. Quien no puede cambiar los ajustes no ve la pestaña («No tienes
permiso» por la API). Con «Pedir solo dentro del horario» encendido y la semana de Horarios sin confirmar, los ajustes
avisan de que la mesa solo podrá pedir en la semana de fábrica (de lunes a viernes, de 9:00 a 18:00), con **Ir a
Horarios**.
Implicados: ONLINE_ORDER-F04, ONLINE_ORDER-F05, SCHEDULE-F03, SCHEDULE-F10

### ONLINE_ORDER-F08 La cuenta dice que el pedido es online
Estado: hecho
Actor: camarero o cocina
Pantalla: ninguna propia (se ve en la cuenta del TPV y en la comanda de Cocina)
Pasos:
1. La cuenta que abre un pedido desde la mesa, al aceptarlo (ONLINE_ORDER-F05), lleva el origen «Pedido online»: el TPV
   lo enseña en la cabecera de la cuenta, junto a su mesa (SALE-F19).
2. Una cuenta que ya estaba abierta en el TPV conserva su origen: el pedido entra en ella igual. El origen dice cómo se
   abrió la cuenta, no de dónde salió cada ronda.
3. Su comanda sale en cocina como un pedido para comer en el local («En sala»), también la de un pedido que entra en
   una cuenta ya abierta.
4. La comanda de una cuenta que abrió un pedido online, de mesa o encargado, dice «Pedido online» en la pantalla de
   Cocina y en el papel, en el idioma del negocio (KITCHEN-F08, KITCHEN-F10). La ronda que manda el propio pedido, sin
   que la toque nadie del equipo, no nombra camarero, salvo el que atiende la cuenta: nunca sale un nombre interno.
Entra: el pedido del cliente.
Sale: la cuenta de Ventas con su origen y la comanda con su tipo y su origen.
Si falla: no aplica; lo pone el propio pedido.
Implicados: ONLINE_ORDER-F05, ONLINE_ORDER-F07, SALE-F19, KITCHEN-F05, KITCHEN-F08, KITCHEN-F10

### ONLINE_ORDER-F09 El cliente encarga para recoger
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página para encargar
Pasos:
1. Abre la dirección para encargar del negocio, la que el negocio comparte: la misma carta que la de una mesa, con «Para
   recoger» arriba en lugar de la mesa.
2. Arma su encargo como en la mesa: platos y menús con sus suplementos, cuántos y una nota para cocina.
3. Pulsa **Ver pedido**, revisa las líneas y el total, y escribe su **Nombre**, su **Teléfono** y la **Hora de recogida**,
   de hoy y a la hora del negocio.
4. Pulsa **Enviar pedido**: el encargo queda guardado y espera en **Pedidos** del local a que lo acepten o lo rechacen;
   la hoja se cierra enseñando el encargo tal como se envió, y la página dice «Pedido enviado», a la vista, y lo enseña
   en **Tus pedidos** como **Pendiente**.
Entra: la carta (como en la mesa), el horario de hoy (Horarios) y Clientes: el cliente se busca por su teléfono (con su
mismo nombre, si varios lo comparten) y, si no está, se crea su ficha con el origen «Web».
Sale: el encargo, cada plato y cada menú al precio de la carta y su total como lo cobrará el TPV, con la ficha del cliente y la hora de recogida, pendiente
en **Pedidos**, y su aviso.
Si falla: no se guarda nada y el encargo se queda en el móvil para enviarlo otra vez. Falta el nombre, el teléfono o la
hora (su campo dice «Este campo es obligatorio.»); el teléfono no es un número válido (el motivo de Clientes); la hora ya ha pasado («Esa hora ya
ha pasado: elige una más tarde.»); a esa hora el negocio está cerrado según Horarios («A esa hora no se recoge: elige
una hora dentro del horario de hoy.»); demasiados encargos seguidos desde el mismo móvil o en el negocio («Demasiados
pedidos seguidos…»); un plato, un menú o un suplemento que ya no se ofrece (debajo de su línea, como en la mesa); una
cantidad que se puede leer de dos maneras (como en la mesa); un precio que ha cambiado mientras encargaba (como en la mesa); el negocio ha apagado los encargos para recoger
mientras encargaba («Este negocio no acepta encargos para recoger ahora»); sin respuesta del local (como en la mesa:
volver a enviarlo no lo duplica, aunque ya haya pasado su hora).
Implicados: ONLINE_ORDER-F03, ONLINE_ORDER-F04, ONLINE_ORDER-F10, ONLINE_ORDER-F11, ONLINE_ORDER-F12, ONLINE_ORDER-F14,
SCHEDULE-F10, CUSTOMER-F01

### ONLINE_ORDER-F10 Aceptar o rechazar un encargo para recoger
Estado: hecho
Actor: empleado, responsable, administrador o propietario; el asistente, con la sesión de quien habla
Pantalla: Pedidos
Pasos:
1. El encargo espera en **Pedidos** con «Para recoger · 13:30», el nombre y el teléfono del cliente, lo que pide y
   su total; el centro de avisos lo cuenta con los demás encargos («1 pedido por aceptar», que lleva a **Pedidos**), no
   con los pedidos de las mesas. Siempre espera: «Aceptar los pedidos automáticamente»
   es de las mesas.
2. Pulsa **Aceptar**: se abre una cuenta de Ventas para llevar titulada con el nombre del cliente y la hora de recogida
   («Ana García · 13:30»), con el origen «Pedido online» y el cliente de la ficha; entran las líneas con los precios de
   Ventas y se mandan a cocina como un pedido para llevar («Para llevar»), con ese título. El encargo sale de la lista y
   el cliente lo ve aceptado.
3. O pulsa **Rechazar** y confirma («¿Rechazar el encargo de Ana García?», con «No se abre ninguna cuenta ni va nada a
   cocina. El cliente lo verá rechazado.»): sale de la lista y el cliente lo ve rechazado.
4. Se cobra al recogerlo, en el TPV, como cualquier cuenta: el cobro ya trae al cliente.
5. Si la ficha del cliente se ha unido a otra en Clientes, el encargo pasa a la ficha que queda, y la cuenta se abre con
   ella. Si se ha borrado, el encargo se acepta igual: la cuenta se abre sin cliente y se titula «Para recoger · 13:30».
Entra: el encargo pendiente.
Sale: la cuenta para llevar con sus líneas y la comanda, o el encargo rechazado, con quién lo decidió y cuándo, y su
aviso.
Si falla: no cambia nada, el encargo sigue esperando y el aviso dice el motivo. Otro empleado ya lo ha decidido («Este
pedido ya está decidido.»); Ventas no lo deja entrar (un plato ya no se vende: su motivo); quien no puede aceptar
pedidos o apuntar en una cuenta de Ventas («No tienes permiso»).
Implicados: ONLINE_ORDER-F09, ONLINE_ORDER-F11, ONLINE_ORDER-F15, SALE-F19, SALE-F20, KITCHEN-F05, CUSTOMER-F13,
CUSTOMER-F19

### ONLINE_ORDER-F11 El cliente ve si su encargo se ha aceptado
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página para encargar
Pasos:
1. Tras enviar su encargo, la página lo enseña arriba, en **Tus pedidos**, como en la mesa: **Pendiente** mientras el
   local lo decide, **Aceptado** cuando un empleado lo acepta, con «Ya va a cocina. Se paga al recogerlo.», y
   **Rechazado** si lo rechaza, con «Pide ayuda al personal.».
2. Mientras está pendiente, la página se pone al día sola; al recargarla, sigue ahí.
Entra: los encargos que ha enviado ese móvil desde la dirección para encargar.
Sale: nada; solo se lee. La página no dice quién lo decidió ni nada de otros encargos.
Si falla: sin conexión, «Reconectando…» y lo pintado se queda hasta que vuelve.
Implicados: ONLINE_ORDER-F06, ONLINE_ORDER-F09, ONLINE_ORDER-F10, ONLINE_ORDER-F16

### ONLINE_ORDER-F12 Encender los encargos para recoger y compartir su dirección
Estado: hecho
Actor: propietario o administrador; el asistente, con la sesión de quien habla
Pantalla: Ajustes
Pasos:
1. Abre **Pedidos online → Ajustes** y enciende **Encargos para recoger** (apagado de fábrica). Apagado, la dirección
   para encargar dice «Este negocio no acepta encargos para recoger ahora», y nada del negocio más que su nombre: ni la
   carta ni enviar un encargo, tampoco por la API pública.
2. Pulsa **Guardar**: vale desde el encargo siguiente. Los que ya esperan siguen esperando a que alguien los decida, y
   el móvil que los envió los sigue viendo en **Tus pedidos**, también si se vuelve a apagar.
3. Debajo, en **Dirección para encargar**, **Copiar enlace** copia la dirección («Enlace copiado») para ponerla en la
   web del negocio o en las redes. Es una sola para el negocio, distinta de las de las mesas, y no caduca ni cambia.
   El aviso «Enlace copiado» no tapa **Código QR de la dirección para encargar**, junto al título: se puede pulsar
   enseguida.
4. **Código QR de la dirección para encargar** (el icono del QR, junto al título) abre la ventana de la tarjeta de un QR con
   la tarjeta «Escanea para pedir», el QR y «Para recoger»: **Descargar PDF** la baja («QR para encargar.pdf»),
   **Imprimir en A4** la imprime en la impresora del aparato e **Imprimir en la impresora de tiques** la saca por la
   impresora de tiques del negocio, para el escaparate o el mostrador. Al pie, además, **Copiar enlace** y el QR en
   **PNG** o **SVG**.
Entra: los ajustes de la app y el horario del negocio (Horarios), que dice si su semana está confirmada.
Sale: los ajustes guardados, con quién y cuándo, y su aviso; la dirección para encargar y la tarjeta de su QR, impresa o
en PDF, o su imagen («qr-encargos-<negocio>.png» o «.svg», «pickup-qr-…» en inglés).
Si falla: no se guarda nada y el aviso dice el motivo. Quien no puede cambiar los ajustes no ve la pestaña («No tienes
permiso» por la API). Con **Encargos para recoger** encendido y la semana de Horarios sin confirmar, avisa de que solo
se podrá recoger en la semana de fábrica (de lunes a viernes, de 9:00 a 18:00), con **Ir a Horarios**. Si el aparato no
deja copiar, «No se pudo copiar el enlace: selecciónalo y cópialo a mano.» (en la ventana, «No se pudo copiar el
enlace.»); si la imagen no llega, «No se ha podido descargar el QR.»; lo que falla al imprimir o al bajar el PDF lo dice la
ventana con su motivo.
Implicados: ONLINE_ORDER-F07, ONLINE_ORDER-F09, ONLINE_ORDER-F13, SCHEDULE-F03, BASE-F141

### ONLINE_ORDER-F13 Encender los encargos a domicilio y sus zonas de reparto
Estado: hecho
Actor: propietario o administrador; el asistente, con la sesión de quien habla
Pantalla: Ajustes
Pasos:
1. Abre **Pedidos online → Ajustes** y, en **Zonas de reparto**, pulsa **Añadir zona**: escribe su **Nombre**
   («Centro»), sus **Códigos postales** («28001, 28002, 28012»), el **Pedido mínimo** (lo que tienen que sumar los platos,
   sin el envío; vacío o 0, sin mínimo) y el **Envío** (lo que se cobra por llevarlo; vacío o 0, gratis), y guárdala.
   Cada zona sale en la lista con sus códigos, su mínimo («Sin mínimo») y su envío («Gratis»), con **Editar** (el icono
   del lápiz), que abre la misma ventana con la zona, y **Eliminar** (el de la papelera), que pide confirmación
   («¿Eliminar la zona Centro?»).
2. Enciende **Encargos a domicilio** (apagado de fábrica) y pulsa **Guardar**: vale desde el encargo siguiente. Apagado,
   la página no ofrece llevarlo a domicilio, tampoco por la API pública.
3. Los encargos a domicilio usan la misma dirección y el mismo QR que los de recoger: el bloque se
   llama **Dirección para encargar**, y la página que abre, **Página para encargar**, donde el cliente elige **Para
   recoger** o **A domicilio**.
4. Cambiar o eliminar una zona vale desde el encargo siguiente: los que ya esperan conservan el envío con el que se
   enviaron.
Entra: los ajustes de la app, sus zonas de reparto y el horario del negocio (Horarios), que dice si su semana está
confirmada.
Sale: las zonas de reparto, cada cambio con su aviso, y los ajustes guardados, con quién y cuándo, y su aviso.
Si falla: no se guarda nada y el aviso dice el motivo. Sin nombre o sin ningún código postal, **Guardar** de la zona
espera y dice qué falta («Escribe el nombre de la zona para continuar.», «Escribe al menos un código postal para
continuar.»; por la API, lo dice el campo); un importe que no lo es, debajo de su campo; un código postal que ya es de
otra zona, debajo de **Códigos postales** («El código postal 28001 ya está en la zona Centro.»); quien no puede cambiar los
ajustes no ve la pestaña («No tienes permiso» por la API). Con **Encargos a domicilio** encendido y sin ninguna zona, un
aviso dice «Sin zonas de reparto, nadie puede encargar a domicilio.» con **Añadir zona**, en lugar de la lista vacía, y la
página no lo ofrece. Con la semana de Horarios sin confirmar, avisa, como al recoger, de que los clientes solo podrán
recibir encargos a domicilio en la semana de fábrica (de lunes a viernes, de 9:00 a 18:00), con **Ir a Horarios**.
Implicados: ONLINE_ORDER-F12, ONLINE_ORDER-F14, SCHEDULE-F03

### ONLINE_ORDER-F14 El cliente encarga a domicilio
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página para encargar
Pasos:
1. Abre la dirección para encargar del negocio, la misma que la de recoger, y arma su encargo con la misma carta, como
   en la mesa.
2. Pulsa **Ver pedido** y, si el negocio también deja recoger, elige **A domicilio**. Escribe su **Nombre**, su
   **Teléfono**, su **Dirección** (calle, número, piso y puerta), su **Código postal** y la **Hora de entrega**, de hoy y
   a la hora del negocio.
3. Con el código postal de una zona de reparto, el pedido suma la línea **Envío** con lo que cuesta en su zona
   («Envío · 2,50 €»; «Envío · Gratis» si es 0) y el total con ella. Si los platos, como los ve el cliente, no llegan al
   mínimo de su zona, dice «El pedido mínimo a domicilio en tu zona es de 15,00 €: añade algo más.» justo encima de
   **Enviar pedido**, que espera: se lee sin desplazar la hoja, también en un teléfono bajo o con el teclado abierto.
4. Pulsa **Enviar pedido**: el encargo queda guardado y espera en **Pedidos** del local a que lo acepten o lo rechacen;
   la hoja se cierra enseñando el encargo tal como se envió, sin el aviso del mínimo, y en la página sale en **Tus
   pedidos** como **Pendiente**.
Entra: la carta (como en la mesa), las zonas de reparto (ONLINE_ORDER-F13), el horario de hoy (Horarios) y Clientes, como
al encargar para recoger: el cliente se busca por su teléfono (con su mismo nombre, si varios lo comparten) y, si no
está, se crea su ficha con el origen «Web».
Sale: el encargo, cada plato y cada menú al precio de la carta y su total como lo cobrará el TPV, con la ficha del cliente, la dirección, el código postal,
la hora de entrega y el envío de su zona, pendiente en **Pedidos**, y su aviso.
Si falla: no se guarda nada y el encargo se queda en el móvil para enviarlo otra vez. Los mismos motivos que al encargar
para recoger, con «A esa hora no se entrega: elige una hora dentro del horario de hoy.» en lugar del de recoger; falta
la dirección o el código postal (lo dice el campo); el código postal no es de ninguna zona («No llevamos pedidos a ese
código postal.»); los platos no llegan al pedido mínimo de su zona; el negocio ha apagado los encargos a domicilio
mientras encargaba («Este negocio no acepta encargos a domicilio ahora»). El motivo de un campo se quita en cuanto
se corrige ese campo, y cerrar la hoja para añadir algo y volver a abrirla no lo trae de vuelta.
Implicados: ONLINE_ORDER-F03, ONLINE_ORDER-F04, ONLINE_ORDER-F09, ONLINE_ORDER-F13, ONLINE_ORDER-F15, ONLINE_ORDER-F16,
SCHEDULE-F10, CUSTOMER-F01

### ONLINE_ORDER-F15 Aceptar o rechazar un encargo a domicilio
Estado: hecho
Actor: empleado, responsable, administrador o propietario; el asistente, con la sesión de quien habla
Pantalla: Pedidos
Pasos:
1. El encargo espera en **Pedidos** con «A domicilio · 21:30», el nombre y el teléfono del cliente con su
   dirección («Ana García · +34 600 111 222 · Calle Mayor 3, 2.º B · 28001»), lo que pide, que acaba en el envío
   («Envío 2,50 €»; «Envío gratis» si su zona no lo cobra), y su total con el envío; el centro de avisos lo cuenta con
   los demás encargos. Siempre espera, como el de recoger.
2. Pulsa **Aceptar**: se abre una cuenta de Ventas titulada como la de un encargo para recoger («Ana García · 21:30»),
   con el origen «Pedido online» y el cliente de la ficha. Entran las líneas con los precios de Ventas y la línea
   **Envío**, con el envío que vio el cliente, al impuesto «Restauración — reparto a domicilio» de Impuestos y con la
   dirección, el código postal y el teléfono en su nota («Calle Mayor 3, 2.º B · 28001 · +34 600 111 222»). Los platos van
   a cocina como un pedido a domicilio («A domicilio»); el envío es un servicio y no se cocina: no sale en la comanda
   ni en su papel, y la comanda pasa a «Lista» al terminar los platos. El encargo sale de la lista y el cliente lo ve
   aceptado.
   Quien acepta no necesita el permiso de vender a precio libre: el envío es el de la zona, no lo
   escribe nadie. Por eso tampoco sale en **Empleados › Aprobaciones** como una venta a precio libre suya,
   y para vender a precio libre en el TPV le sigue haciendo falta lo que diga su rol.
3. O pulsa **Rechazar** y confirma («¿Rechazar el encargo de Ana García?», con «No se abre ninguna cuenta ni va nada a
   cocina. El cliente lo verá rechazado.»): sale de la lista y el cliente lo ve rechazado.
4. Quien reparte se lleva la cuenta impresa (la precuenta), con la dirección y el teléfono en la nota del envío, y se
   cobra al entregarlo: de vuelta, en el TPV, como cualquier cuenta; el cobro ya trae al cliente.
5. Si la ficha del cliente se ha unido a otra en Clientes, el encargo pasa a la que queda, como al recoger. Si se ha
   borrado, el encargo se acepta igual: la cuenta se abre sin cliente y se titula «A domicilio · 21:30», y la nota del
   envío lleva la dirección y el código postal.
Entra: el encargo pendiente.
Sale: la cuenta a domicilio con sus líneas, el envío y la comanda, o el encargo rechazado, con quién lo decidió y cuándo,
y su aviso.
Si falla: no cambia nada, el encargo sigue esperando y el aviso dice el motivo. Otro empleado ya lo ha decidido («Este
pedido ya está decidido.»); Ventas no lo deja entrar (un plato ya no se vende: su motivo); se borraron los datos del
cliente y ya no hay adónde llevarlo («Este encargo ya no tiene dirección de entrega: recházalo.»);
quien no puede aceptar pedidos o apuntar en una cuenta de Ventas («No tienes permiso»).
Implicados: ONLINE_ORDER-F10, ONLINE_ORDER-F14, ONLINE_ORDER-F16, ONLINE_ORDER-F17, SALE-F20, SALE-F21, KITCHEN-F05,
CUSTOMER-F13, TAX-F16, BASE-F85

### ONLINE_ORDER-F16 El cliente ve si su encargo a domicilio se ha aceptado
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página para encargar
Pasos:
1. Tras enviar su encargo, la página lo enseña en **Tus pedidos** como uno para recoger, con «A domicilio · 21:30» y su
   total con el envío: **Pendiente** mientras el local lo decide, **Aceptado** cuando un empleado lo acepta, con «Ya va
   a cocina. Se paga al recibirlo.», y **Rechazado** si lo rechaza, con «Pide ayuda al personal.».
2. Mientras está pendiente, la página se pone al día sola; al recargarla, sigue ahí.
Entra: los encargos que ha enviado ese móvil desde la dirección para encargar.
Sale: nada; solo se lee. La página no dice quién lo decidió ni nada de otros encargos, ni vuelve a decir a nombre de
quién va ni adónde: igual si se borran los datos del cliente (ONLINE_ORDER-F17).
Si falla: sin conexión, «Reconectando…» y lo pintado se queda hasta que vuelve.
Implicados: ONLINE_ORDER-F11, ONLINE_ORDER-F14, ONLINE_ORDER-F15, ONLINE_ORDER-F17

### ONLINE_ORDER-F17 Borrar los datos personales de un cliente (RGPD)
Estado: hecho
Actor: sistema
Pantalla: Pedidos
Pasos:
1. En Clientes se borran los datos personales de una ficha.
2. Sus encargos a domicilio se quedan sin dirección ni código postal, también los ya aceptados o rechazados. El nombre y
   el teléfono no se copian aquí: salen de la ficha. **Pedidos** dice «Cliente borrado», sin dirección. Sus encargos,
   también los de recoger, dejan de guardar la huella de lo que envió el cliente (con su nombre, su teléfono y su
   dirección), con la que se reconoce un encargo reenviado.
3. Se conservan la hora de entrega, las líneas, el envío, el total y el estado. La cuenta de Ventas y su tique conservan
   su copia, que es un documento fiscal, como dice Clientes.
Entra: el aviso de datos borrados de Clientes, con el id de la ficha.
Sale: los encargos de esa ficha sin dirección ni huella de su envío. Repetido, no cambia nada.
Si falla: no aplica; lo hace el sistema solo, y un aviso que no se atiende se vuelve a intentar.
Implicados: ONLINE_ORDER-F15, ONLINE_ORDER-F16, CUSTOMER-F16

### ONLINE_ORDER-F18 El cliente lee la carta en su idioma
Estado: no hecho — la carta enseña los platos como se escribieron (hub#2312)
Actor: cliente (sin sesión)
Pantalla: Página de la mesa, Página para encargar
Pasos:
1. Un cliente con el móvil en inglés abre la carta de un restaurante español desde el QR de su mesa (ONLINE_ORDER-F03) o
   desde la dirección para encargar (ONLINE_ORDER-F09, ONLINE_ORDER-F14).
2. Cada plato que el negocio tradujo (INVENTORY-F38) sale con su nombre y su descripción en inglés, también al tocarlo y
   en **Ver pedido**, y cada categoría traducida, con su nombre en inglés. Lo que no está traducido sale como se escribió.
3. Pide como siempre.
Entra: la carta y las traducciones de Inventario.
Sale: la carta en el idioma en que ya sale la página (el del móvil, español o inglés). El pedido lleva el plato, no el
texto que leyó el cliente: la cuenta, la comanda de Cocina y el tique salen con el nombre que escribió el negocio. Los
suplementos y los menús salen como se escribieron.
Si falla: sin traducción, el texto que se escribió, nunca un hueco ni un error.
Implicados: INVENTORY-F38, ONLINE_ORDER-F03, ONLINE_ORDER-F04, ONLINE_ORDER-F09, ONLINE_ORDER-F14, WEBSITE-F13

### ONLINE_ORDER-F19 El cliente cancela su pedido pendiente y vuelve a su pedido para cambiarlo
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página de la mesa
Pasos:
1. En **Tus pedidos**, un pedido **Pendiente** lleva **Cancelar pedido** (el icono de la equis). Lo pulsa.
2. «¿Cancelar este pedido?» («Lo que pediste vuelve a tu pedido, para cambiarlo o enviarlo otra vez.»): lo confirma con
   **Cancelar pedido**, o lo deja como está con **Mantenerlo**.
3. Cancelado, sale como **Cancelado** («Lo has cancelado.») en **Tus pedidos**, y lo que pedía vuelve al pedido del
   móvil, con sus suplementos, sus cantidades y sus notas, junto a lo que ya tuviera, y el pedido se abre: lo cambia y
   lo envía otra vez con **Enviar pedido**, como cualquier pedido, o lo deja sin enviar.
4. En el local deja de esperar al momento, sin recargar: sale de **Pedidos** y de la ventana de la mesa en Vender, y la
   mesa vuelve a como estaba (Disponible o Reservada) si no le espera otro pedido. A cocina no había llegado nada.
Entra: un pedido pendiente que envió ese móvil desde el QR de su mesa.
Sale: el pedido cancelado, con cuándo, y su aviso; nada en la cuenta de la mesa ni en cocina.
Si falla: no cambia nada y el motivo sale debajo de **Tus pedidos**. Si el local lo ha aceptado o rechazado antes, gana
lo primero que llegó: «Este pedido ya está decidido.», y el pedido enseña su estado de verdad. Un QR que ya no vale
(«Este QR ya no está activo»); demasiadas cancelaciones seguidas desde la misma mesa o en el negocio («Demasiados
pedidos seguidos. Inténtalo dentro de unos minutos o pide ayuda al personal.»); sin conexión («Sin conexión. Compruébala
y vuelve a intentarlo.»). Un pedido aceptado (también el que entró solo en la cuenta abierta o porque el negocio acepta
los pedidos automáticamente) o rechazado no lleva **Cancelar pedido**: lo resuelve el personal. Los encargos para
recoger y a domicilio no se cancelan desde su página.
Implicados: ONLINE_ORDER-F04, ONLINE_ORDER-F05, ONLINE_ORDER-F06, SALE-F19

## Servicios: lo que entra y lo que sale

Todo se puede pedir por la pantalla, la API y el asistente (por voz o por texto, con la sesión de quien habla), con
las mismas reglas y permisos. Una mesa se nombra por su id o como la dice una persona: su número y, si se repite, su
zona.

### Lo que ofrece: consultas

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las mesas en el orden del plano de sala, cada una con su zona y, si ya lo tiene, su código, la dirección de su página y cuándo se generó, en páginas (hasta 100) | ver los QR de las mesas (+ ver mesas) | F02 | `online_order.qr_code.list` |
| Un solo PDF en A4 con la tarjeta del QR de cada mesa para imprimir y recortar («Escanea para pedir», el QR, la mesa y su zona), en el orden del plano de sala, hecho por la tarjeta de un QR de la plataforma: las mesas dichas por su id o, sin ellas, todas; las que aún no tienen QR no salen, y si no queda ninguna lo dice | ver los QR de las mesas (+ ver mesas) | F02 | `online_order.qr_code.pdf` |
| Las tarjetas de esas mismas mesas, de las que la ventana de la tarjeta de un QR hace su página, su PDF y lo que saca por la impresora de tiques; el mismo aviso si no queda ninguna; no es herramienta del asistente ni tiene ruta propia | ver los QR de las mesas (+ ver mesas) | F02 | `online_order.qr_code.cards` |
| Lo que queda por pagar de la cuenta abierta de la mesa de un código, línea a línea y lo apuntara quien lo apuntara, con su descuento y su total (las dos de una cuenta dividida, juntas), y si se puede pagar ahora con tarjeta o por qué no: Redsys apagada o sin el pago desde la mesa, la mesa sin cuenta abierta o con la cuenta dividida, el negocio exige un cliente en cada venta o no queda nada por cobrar; nada de otras mesas, ni impuestos ni costes | cualquiera con el QR de la mesa, sin sesión | F06, REDSYS-F02, REDSYS-F03 | `online_order.public.check` |
| Cómo va un pago con tarjeta que ha empezado un móvil desde la mesa de un código, por su id: su estado, su importe y cuándo se empezó; el de otra mesa, el de otro negocio o uno que no existe no sale, igual en los tres casos | cualquiera con el QR de la mesa, sin sesión, con Redsys encendida | REDSYS-F04 | `online_order.public.payment` |
| La carta de la mesa de un código, o sin código la de encargar: el nombre del negocio, el número y la zona de la mesa, si ahora se puede pedir, los platos a la venta que se muestran en la carta por categoría y los menús con sus platos, a los precios que paga el cliente (con su IVA si los precios del negocio no lo llevan, y entonces que el total se pide aparte); sin código, también si están apagados los encargos para recoger y los de a domicilio (apagados o sin zonas de reparto) y, con los de a domicilio encendidos, los códigos postales, el pedido mínimo y el envío de cada zona, sin su nombre; con los dos apagados, solo el nombre del negocio y que están apagados | cualquiera con el QR de la mesa o la dirección para encargar, sin sesión | F03, F07, F09, F12, F13, F14 | `online_order.public.menu` |
| Los grupos de suplementos de un plato de esa carta o de un plato de un menú a la venta, con sus opciones; sin código y con los encargos para recoger y los de a domicilio apagados, nada (409 `online_order.pickup_off`) | cualquiera con el QR de la mesa o la dirección para encargar, sin sesión | F03, F09, F12, F14 | `online_order.public.options` |
| Lo que vale el pedido que un cliente va a enviar, con las mismas líneas y la misma cuenta que el envío y sin guardar nada: sus platos y su total, con el envío de la zona de un código postal, como los cobrará el TPV; la página lo pide mientras el negocio vende con los precios sin IVA | cualquiera con el QR de la mesa o la dirección para encargar, sin sesión | F04, F09, F14 | `online_order.public.quote` |
| Los pedidos que ha enviado un móvil desde la mesa de un código, o sin código los encargos para recoger y a domicilio, por sus ids y del más nuevo al más antiguo, cada uno con lo que pide, su total (con el envío), cuándo llegó, su hora de recogida o de entrega y su estado (pendiente, aceptado, rechazado o cancelado por el cliente), sin el nombre, el teléfono ni la dirección de nadie; los de otra mesa no salen | cualquiera con el QR de la mesa o la dirección para encargar, sin sesión | F06, F11, F16, F19 | `online_order.public.orders` |
| Los pedidos que esperan, del más antiguo al más nuevo, cada uno con su mesa (o, si es un encargo, el nombre y el teléfono del cliente y la hora de recogida o de entrega; a domicilio, también la dirección, el código postal y el envío), sus líneas, su total (con el envío) y cuándo llegó, en páginas (hasta 100) | ver los pedidos de las mesas | F05, F10, F14, F15, SALE-F19 | `online_order.order.list` |
| Cuántos encargos para recoger y a domicilio esperan, sin los pedidos de las mesas (el aviso del centro de avisos) | ver los pedidos de las mesas | F10, F15 | `online_order.order.count_pending` |
| Las mesas con un pedido desde su QR que espera, cada una una vez: Mesas las pinta «Ocupadas» | ver los pedidos de las mesas (Mesas la lee como el negocio) | F05 | `online_order.order.waiting_tables` |
| Un pedido por su id, esté como esté, con su mesa como la nombra el plano de sala («Mesa borrada» si ya no existe) | ver los pedidos de las mesas | F05 | `online_order.order.get` |
| La mesa dicha al regenerar su QR o al sacar su tarjeta por la impresora de tiques, tal como la encuentran las dos: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; unas palabras que valen para varias mesas o para ninguna no sacan tarjeta | regenerar los QR de las mesas (+ ver mesas); para la tarjeta de quien la saca por la impresora de tiques, ver los QR de las mesas | F01, F02 | `online_order.qr_code.table` |
| Los ajustes: si los pedidos entran solos, si solo se pide dentro del horario, si se aceptan encargos para recoger, la dirección para encargar, si se aceptan encargos a domicilio y si la semana de Horarios está confirmada | cambiar los ajustes | F07, F12, F13 | `online_order.settings.get` |
| La tarjeta del QR de la dirección para encargar, de la que la ventana de la tarjeta de un QR hace su página, su PDF y lo que saca por la impresora de tiques; no es herramienta del asistente ni tiene ruta propia | cambiar los ajustes | F12 | `online_order.pickup.cards` |
| El QR de la dirección para encargar, en PNG o SVG (`format`), como el archivo que se descarga; no es herramienta del asistente | cambiar los ajustes | F12 | `online_order.pickup.qr` |
| Las zonas de reparto, por su nombre, cada una con sus códigos postales, su pedido mínimo y su envío, en páginas (hasta 100) | cambiar los ajustes | F13 | `online_order.delivery_zone.list` |
| Una zona de reparto por su id, con lo mismo que la lista | cambiar los ajustes | F13 | `online_order.delivery_zone.get` |

Las dos de la carta, la de los pedidos enviados, el envío del pedido, su cancelación y las tres del pago con tarjeta son de la página de la mesa: las llama su móvil por la puerta pública del Hub,
con el código en el cuerpo de la llamada, y no son herramientas del asistente. Tampoco lo son la cuenta de pedidos, que
es la del centro de avisos, ni la lectura de un pedido, con la que la tarjeta del asistente nombra el pedido que acepta o
rechaza; los pedidos que esperan los da la lista. Tampoco la de la mesa cuyo QR se regenera, que solo la nombra en esa
tarjeta. Igual con las zonas de reparto: la lectura de una zona solo la nombra
en la tarjeta de lo que la cambia o la elimina, y las zonas las da la lista.

### Lo que ofrece: acciones

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Da a una mesa un código nuevo; el anterior deja de valer al momento | regenerar los QR de las mesas (+ ver mesas) | F01 | `online_order.qr_code.regenerate` |
| Saca la tarjeta del QR de una mesa por la impresora de tiques, con la tarjeta de un QR de la plataforma: un trabajo de Impresión con el papel `qr_card` («Escanea para pedir», la mesa, su zona y la dirección de su página) para la función Recibo, y dice qué impresora lo imprime o que espera en su cola. Una mesa sin QR (409 `online_order.no_qr_code`), Impresión apagada (409 `base.printing_off`) o sin impresora con la función Recibo (409 `base.no_receipt_printer`) no dejan nada en la cola | ver los QR de las mesas (+ ver mesas, imprimir en Impresión) | F02 | `online_order.qr_code.print` |
| Guarda el pedido de la mesa de un código: cada plato con sus suplementos y cada menú con sus platos y los suplementos de cada uno, al precio de la carta y con el total que cobrará el TPV; si la mesa tiene la cuenta abierta entra en ella y va a cocina, si el negocio acepta los pedidos automáticamente también abre la cuenta, y si no, espera; fuera del horario, si el negocio solo deja pedir dentro de él, no guarda nada. Sin código, guarda un encargo para recoger con el nombre, el teléfono y la hora de recogida, o uno a domicilio con el nombre, el teléfono, la dirección, el código postal y la hora de entrega, que siempre espera; el de a domicilio suma a su total el envío de la zona de su código postal (sin zona, 409 `online_order.no_delivery_zone`) y sus platos, como los ve el cliente, tienen que llegar al pedido mínimo de la zona (409 `online_order.below_minimum`); con los encargos para recoger, o los de a domicilio, apagados, no guarda nada (409 `online_order.pickup_off` o `online_order.delivery_off`); con el total que enseñaba la página (`shown_total`) y otro ahora, tampoco (409 `online_order.shown_changed`); con la clave de un intento ya guardado (`attempt_key`), devuelve su pedido sin guardar otro, y con otro contenido, 409 `online_order.attempt_key_reused` | cualquiera con el QR de la mesa o la dirección para encargar, sin sesión | F04, F05, F07, F09, F12, F14 | `online_order.public.send` |
| Cancela un pedido de la mesa de un código que nadie ha aceptado ni rechazado todavía, por el id que devolvió su envío: deja de esperar y no entra en ninguna cuenta. Uno ya decidido, aceptado, rechazado o cancelado (409 `online_order.order_decided`), el de otra mesa o uno que no existe (404 `online_order.order_not_found`), un código que no abre ninguna mesa (404 `online_order.qr_not_active`) o demasiadas cancelaciones seguidas desde la mesa o en el negocio (429) no cambian nada | cualquiera con el QR de la mesa, sin sesión | F19 | `online_order.public.cancel` |
| Empieza el pago con tarjeta de la cuenta que el cliente tenía delante, si sigue siendo la única cuenta abierta de la mesa de un código: Redsys apunta el pago y da su página y el formulario firmado, que vuelve a la página de esa mesa; con la cuenta dividida (409 `online_order.check_split`), si ya no es la cuenta abierta de la mesa (409 `online_order.check_changed`), con Redsys apagada (409 `online_order.pay_with_staff`) o tras demasiados intentos seguidos desde la mesa o en el negocio (429), no empieza nada | cualquiera con el QR de la mesa, sin sesión, con Redsys encendida | REDSYS-F03 | `online_order.public.pay` |
| Acepta un pedido que espera: abre la cuenta de su mesa si no la tiene, le pone sus líneas y las manda a cocina; un encargo para recoger, en una cuenta para llevar nueva con su cliente y su hora de recogida; uno a domicilio, en una cuenta nueva con su cliente y su hora de entrega, con la línea «Envío» de su zona al impuesto del reparto a domicilio y la dirección, el código postal y el teléfono en su nota, y los platos a cocina como a domicilio, sin el envío, que es un servicio (sin dirección, porque se borraron los datos del cliente, 409 `online_order.no_delivery_address`) | aceptar o rechazar los pedidos de las mesas (+ abrir la cuenta de una mesa y apuntar en ella; en un encargo, apuntar en una cuenta y poner el cliente en ella) | F05, F10, F15, SALE-F19 | `online_order.order.accept` |
| Rechaza un pedido o un encargo que espera, sin tocar la cuenta de ninguna mesa | aceptar o rechazar los pedidos de las mesas | F05, F10, F15, SALE-F19 | `online_order.order.reject` |
| Cambia los ajustes: aceptar los pedidos automáticamente, pedir solo dentro del horario, aceptar encargos para recoger y aceptar encargos a domicilio; solo cambia lo que se manda | cambiar los ajustes | F07, F12, F13 | `online_order.settings.update` |
| Crea una zona de reparto con su nombre, sus códigos postales (sin espacios y en mayúsculas; si otra zona ya tiene uno, el 409 `online_order.postal_code_taken`, que la nombra), su pedido mínimo y su envío | cambiar los ajustes | F13 | `online_order.delivery_zone.create` |
| Cambia una zona de reparto: su nombre, sus códigos postales (todos, que sustituyen a los que tenía), su pedido mínimo o su envío; solo cambia lo que se manda | cambiar los ajustes | F13 | `online_order.delivery_zone.update` |
| Elimina una zona de reparto: sus códigos postales quedan libres para otra | cambiar los ajustes | F13 | `online_order.delivery_zone.delete` |

Regenerar es de **riesgo alto** para el asistente: el QR impreso deja de valer y no se puede volver atrás, así que su
tarjeta pide la confirmación antes de hacerlo.

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `online_order.qr_code.regenerated` | Se genera o se regenera el código de una mesa | La mesa (`table_id`); nunca el código |
| `online_order.order.sent` | Llega el pedido de una mesa o un encargo, para recoger o a domicilio | El pedido (`order_id`), la mesa (`table_id`; vacía en un encargo) y su total (`total`, con el envío) |
| `online_order.order.accepted` | Un pedido entra en la cuenta de su mesa, aceptado o porque la tenía abierta, o se acepta un encargo hacia su propia cuenta | El pedido (`order_id`), la mesa (`table_id`; vacía en un encargo), la cuenta de Ventas (`sale_order_id`) y su total (`total`) |
| `online_order.order.rejected` | Se rechaza un pedido | El pedido (`order_id`), la mesa (`table_id`; vacía en un encargo) y su total (`total`) |
| `online_order.order.cancelled` | El cliente cancela el pedido de su mesa mientras esperaba | El pedido (`order_id`), la mesa (`table_id`) y su total (`total`) |
| `online_order.settings.updated` | Se guardan los ajustes | Los ajustes que cambiaron (`fields`) |
| `online_order.customer.reassigned` | Los pedidos de una ficha unida a otra pasan a la que queda | La ficha que queda (`id`) y la unida (`absorbed_id`) |
| `online_order.customer.erased` | Los encargos a domicilio de una ficha se quedan sin dirección porque se borraron sus datos | La ficha (`id`) |
| `online_order.delivery_zone.created` | Se crea una zona de reparto | La zona (`id`) |
| `online_order.delivery_zone.updated` | Se cambia una zona de reparto | La zona (`id`) |
| `online_order.delivery_zone.deleted` | Se elimina una zona de reparto | La zona (`id`) |

### A qué reacciona

| Aviso | De | Qué hace | Flujos | Servicio |
|---|---|---|---|---|
| Fichas unidas (`customer.customer.merged`) | Clientes | Pasa los pedidos de la ficha unida a la que queda | F10, F15 | `online_order.customer.reassign` |
| Datos borrados (`customer.customer.erased`) | Clientes | Vacía la dirección y el código postal de los encargos a domicilio de la ficha | F17 | `online_order.customer.erase` |

Borrar una ficha no pide nada aquí: el pedido no copia el nombre ni el teléfono, los lee de la ficha.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver los QR de las mesas | sí | sí | sí | no | `online_order.view_qr_code` |
| Regenerar los QR de las mesas | sí | sí | sí | no | `online_order.change_qr_code` |
| Ver los pedidos de las mesas | sí | sí | sí | sí | `online_order.view_order` |
| Aceptar o rechazar los pedidos de las mesas | sí | sí | sí | sí | `online_order.change_order` |
| Cambiar los ajustes | sí | sí | no | no | `online_order.manage_settings` |
| Abrir la página de pedidos de una mesa | sí | sí | no | no | `online_order.public` |

Las mesas las lee Mesas con el permiso de quien pregunta: hace falta el de esta app **y** el de ver mesas. Aceptar
abre la cuenta y apunta las líneas con los permisos de quien acepta: hace falta también el de sentar a alguien en Mesas y
el de apuntar en una cuenta de Ventas, que el empleado ya tiene; en un encargo, el de apuntar en una cuenta y el de
Clientes de poner el cliente en ella, que también tiene. El envío de un encargo a domicilio entra sin el permiso de
vender a precio libre: es el de su zona, que se fija en los ajustes. El cliente
que abre la página de su mesa no tiene cuenta: la página la sirve la puerta pública con `online_order.public` y nada
más.

## Para quien lo mantiene

- **`requires = ["table", "customer", "inventory", "sale", "schedule"]`**: llama a las lecturas de Mesas (`table.table.list` y
  `table.table.get`) y a `table.session.open`, a las de la carta de Inventario (`inventory.product.list_for_sale`,
  `inventory.category.list` e `inventory.product_category.list`), a las de la cuenta de Ventas
  (`sale.order.open`, `sale.order.add_line`, `sale.order.add_combo_line` y `sale.order.fire`) y a las del horario de
  Horarios (`schedule.business.is_open` y `schedule.week.get`), y a las de Clientes (`customer.customer.by_phone`,
  `customer.customer.create`, `customer.customer.detail` y `customer.order.link`) por su nombre. Suplementos
  (`modifier.group.for_target`) y Menús (`combo.combo.for_customer`; `combo.combo.for_sale` al poner precio al pedido)
  se leen solo si están encendidas en el negocio (`base.apps_on.active_apps`): sin ellas, la carta va sin suplementos ni menús.
- Modelo (UUIDv7, sin `hub_id`): `TableCode`, una fila por mesa con código: el id de la mesa de Mesas (`table_id`,
  único, sin clave ajena, como `order_id` de Mesas hacia Ventas), el código (`secrets.token_urlsafe(16)`, guardado tal
  cual porque la hoja se vuelve a imprimir, único) y cuándo se generó. Regenerar escribe con un solo `INSERT … ON
  CONFLICT (table_id) DO UPDATE`: dos regeneraciones a la vez de una mesa sin código no chocan, gana la última.
- La dirección de la página de una mesa es `/p/<negocio>/order/<código>` sobre la dirección pública del negocio
  (`base.qr.public_url`, la misma que usa Página web para su QR). La sirve la puerta pública de `base`
  (`base/public_door.py`), porque la app declara `public_pages = {"order": "online_order.public"}`: el HTML es el mismo
  valga o no el código, y sus llamadas van por `POST /p/<negocio>/api/<operación>` con el código en el cuerpo, nunca en
  la dirección. La puerta solo corre las cuatro operaciones cuyo permiso es `online_order.public`.
- Las dos lecturas de la carta leen las otras apps con `menu_reader(ctx)` (`queries/`): el contexto del visitante más
  `MENU_READS`, los permisos de ver mesas, productos, categorías, suplementos y menús, y ninguno que escriba. Su salida
  es propia (`schemas/`): nunca el coste, el SKU, la categoría de impuesto, las existencias ni el nombre de cocina que
  dan las lecturas del TPV. Un código que no es de ninguna mesa, el viejo de una regenerada o el de una mesa borrada
  dan el mismo 404 `online_order.qr_not_active`, sin nada del negocio.
- La carta se agrupa por categoría con la misma pieza que la carta de Página web, `base/catalog_groups.py` (cada fila de
  una lista de otra app, página a página, y los productos bajo sus categorías en su orden). Los platos se leen ya
  filtrados por «Mostrar en la carta» (`show_on_website=True`), como en Página web, con el mismo tope de 200: los que
  el negocio no muestra no ocupan sitio. Los alérgenos de los platos de un menú los da `combo.combo.for_customer` con cada
  elección, también los de un plato que no se muestra suelto en la carta. Los suplementos de un plato se leen al
  abrirlo, y los de un plato de un menú al elegirlo (cada elección de `combo.combo.for_customer` dice su `product_id`), como
  hace el TPV; solo de un plato de la carta o de un menú a la venta (`online_order.not_on_menu` si no lo es). El envío
  valora un menú con la misma pieza de Ventas que su ficha en el TPV (`menu_with_dish_options`: Suplementos comprueba
  y valora los de cada plato, también uno sin ninguno, y Menús le vuelve a poner precio).
- Modelos del pedido (UUIDv7, sin `hub_id`): `Order`, el pedido de una mesa (`table_id`, como `TableCode`), su estado
  (`pending`, `accepted` o `rejected`), su total y, una vez decidido, quién (`decided_by`, el id de la persona; vacío
  cuando entró solo en una cuenta abierta) y cuándo (`decided_at`); y `OrderLine`, cada línea: un plato
  (`product_id`) o un menú (`combo_id`), nunca los dos, con su nombre, cuántos en su unidad (`quantity`, con hasta tres
  decimales, y `unit`: `ud` en raciones y menús, la del producto si se vende al peso o por medida), su precio por
  unidad, su nota y lo que lleva (`picks`: cada suplemento, o cada plato del menú con su curso y, si los tiene, sus
  suplementos en `options`, por su id y con lo que suma).
- La carta dice de cada plato a qué se refiere su precio (`price_quantity`, `pricing_unit`), en qué unidad se pide y su
  escalón (`unit`, `step`, de `inventory.unit.list`) y `price_ratio`: cuántas veces su cantidad de precio es una de su
  unidad, como fracción exacta. Con eso la página calcula lo mismo que el servidor, que pone precio a cada línea como
  Ventas (`apps.sale.pricing`: precio × cantidad × esa fracción, redondeado una vez al céntimo, mitad hacia arriba) y
  rechaza con `sale.quantity_off_grid` (`lines.<n>`) una cantidad fuera del escalón de su unidad, también media ración.
  Las raciones y los menús siguen hasta 20 por línea (422 si no); lo medido, hasta 9999 de su unidad.
- `online_order.public.send` lee las otras apps con `order_caller(ctx)` (`services/`): el contexto del visitante más
  `ORDER_READS`, los permisos de ver mesas, productos, suplementos y menús, y ninguno que escriba. El cliente solo manda
  ids: el precio de cada plato es el de `inventory.product.list_for_sale` (con «Mostrar en la carta»), Suplementos valora
  y comprueba los suplementos con `modifier.selection.resolve` y Menús los cursos y sus suplementos con
  `combo.combo.resolve`. Lo que no está en la carta da el 409 `online_order.not_on_menu` con la línea (`lines.<n>`).
- La página manda con el pedido el total que enseñaba su hoja (`shown_total`, con el envío de la zona; fuera del OpenAPI
  y de Automatizaciones, como el campo trampa, porque solo lo manda la página). Si el pedido
  valorado ahora da otro (un plato, un suplemento, un menú o el envío cambiaron con la página abierta), no se guarda nada:
  409 `online_order.shown_changed`, con la pieza común `base/as_shown.py`, la misma de la página de reservas. La página
  relee la carta y desde entonces pide el total al servidor (`online_order.public.quote`), como con los precios sin IVA,
  porque las líneas que ya tenía guardan los precios de antes. Sin `shown_total` (una página abierta antes de que lo
  mandara) no se compara.
- El envío bloquea la fila del código de la mesa hasta el COMMIT: una regeneración a la vez espera al pedido, y con
  una que llegó antes el código viejo ya no abre nada, así que nunca se guarda un pedido de un QR que ya no vale.
- Un pedido entra en la cuenta de su mesa por un solo camino (`into_check` de `services/`, que apunta las líneas y
  manda la ronda con `into_sale_check`), al enviarlo si
  `table.table.get` da una cuenta abierta (la más antigua, si se ha dividido) o al aceptarlo: si no hay cuenta, la
  abre `table.session.open` con `source = online`, que Mesas pasa a `sale.order.open` y la cuenta guarda como su origen
  (`Order.Source.ONLINE`, «Pedido online»). En una mesa Reservada lleva además el `reservation_id` de la reserva de
  hora más cercana de las `reservations` que da `table.table.get`: Mesas gasta solo su retención y Reservas la marca
  Sentada con esa cuenta al recibir `table.session.opened`; cada línea entra con `sale.order.add_line` (el plato y sus suplementos, por
  sus ids) o `sale.order.add_combo_line` (el menú y sus platos), que le ponen el precio de Ventas, y `sale.order.fire`
  manda a cocina todo lo pendiente de la cuenta con `channel = dine_in`; Cocina recibe la ronda por `sale.order.fired`.
  El canal se queda en la llamada y no en la cuenta: `dine_in` en una mesa, `takeaway` en un encargo. Al
  enviar, el pedido entra con `order_caller(ctx)` más `sale.add_sale`, lo justo para apuntar y mandar a cocina; al
  aceptar, con los permisos de quien acepta, que es quien abre la mesa. Si Mesas o Ventas lo rechazan, no se escribe
  nada: al enviar, el cliente ve el motivo y el pedido se queda en su móvil; al aceptar, sigue esperando con el motivo a
  la vista.
- Aceptar y rechazar bloquean primero la fila del código de la mesa y después la del pedido: dos empleados a la vez
  sobre el mismo pedido, uno lo decide y el otro recibe el 409 `online_order.order_decided`; y dos pedidos de una mesa
  sin cuenta aceptados a la vez, o uno aceptado mientras llega otro, abren una sola cuenta.
- Los ajustes son una fila (`Settings`, UUIDv7, a lo sumo una, como los de Mesas): sin guardar, valen los de fábrica,
  los cuatro apagados (`auto_accept`, `only_when_open`, `pickup_orders` y `delivery_orders`). `online_order.settings.update` solo cambia lo que se manda, bloquea la fila y deja su aviso
  `online_order.settings.updated` con los campos que cambiaron. `online_order.settings.get` añade si la semana de
  Horarios está confirmada (`schedule.week.get`), y se vuelve a leer en vivo con sus avisos y con los de la semana y los
  ajustes de Horarios.
- «Pedir solo dentro del horario» pregunta a Horarios con `schedule.business.is_open`, para ahora, con el contexto de
  quien pide más `schedule.view` (leer el horario no es de nadie del personal). Lo responde con sus propias reglas
  (días especiales, cambios temporales y la semana; un día sin nada es `no_hours`, cerrado), también la semana de
  fábrica sin confirmar: por eso el ajuste viene apagado, como hace Reservas con esa semana. La carta lo dice con
  `ordering_open`, y el envío lo vuelve a comprobar y, si está cerrado, da el 409 `online_order.closed` sin guardar nada.
- **La mesa del pedido que espera** la pinta Mesas, que no requiere esta app: al calcular el estado de cada mesa (al
  leer, sin guardar nada), mientras Pedidos online está activa en el negocio, lee `online_order.order.waiting_tables`
  por su nombre y como el negocio (lo mismo para quien mire), y da «Ocupada» la mesa con un pedido desde su QR que espera,
  sea cual sea su estado; el pedido no abre ninguna cuenta ni gasta la reserva, y cuando deja de esperar la mesa vuelve a
  lo que diga Mesas. El plano, las zonas y «Elegir mesa» se vuelven a leer en vivo con `online_order.order.sent`,
  `.accepted` y `.rejected`. En el plano, tocar una mesa así, sin cuenta, deja sentar a su grupo como una libre.
- **Decidir el pedido desde la mesa en Vender** es de Ventas, que tampoco requiere esta app: mientras está activa y la
  persona puede ver sus pedidos, «Elegir mesa» y el botón de mesa leen `online_order.order.list` por su nombre (los de
  canal `dine_in`), y la ventana de la mesa llama a `online_order.order.accept` y `.reject` con la sesión de quien
  atiende; al aceptar, el TPV pone en pantalla la cuenta que devuelve (`sale_order_id`). Que una mesa ya se ha tocado en ese dispositivo (deja de parpadear) vive en la pestaña, no en el servidor.
- Con «Aceptar los pedidos automáticamente» encendido, el envío mete el pedido en la cuenta de la mesa por el mismo
  `into_check`, y si no la hay la abre `table.session.open` con `order_caller(ctx)` más `table.add_session`,
  `sale.add_sale` y `customer.manage` (con este, Mesas pone en la cuenta el cliente de la reserva que sienta; los datos
  con que se abre los arma el servidor y la página no nombra a ningún cliente). La mesa se abre sin camarero (`actor` vacío solo para abrirla): nadie del personal la ha sentado, y
  el plano no diría «Atendida por online order». El pedido queda aceptado sin `decided_by`, como el que entra en una
  cuenta abierta. Dos pedidos a la vez de una mesa sin cuenta abren una sola, porque el envío bloquea la fila del código
  de la mesa antes de leerla.
- **El reenvío tras perder la respuesta** (ONLINE_ORDER-F04, F09, F14): la página manda en `online_order.public.send` la
  clave de su intento (`attempt_key`, `base/attempt_key.py`, con `attemptAt('order')` de `base/frontend/lib/attempt.ts`),
  la misma al reintentar y otra para el pedido siguiente. El pedido la guarda con la huella de lo enviado (`Attempted` de
  `base/attempts.py`, única en `attempt_key`), y un envío con una clave ya guardada devuelve ese pedido sin contar el
  límite ni mirar el horario, la hora ni los precios, y sin tocar la cuenta ni cocina; con otro contenido, el 409
  `online_order.attempt_key_reused`, y la página empieza otro intento. Se pregunta con la fila del código de la mesa
  bloqueada o, en un encargo, con la de los ajustes (`services/attempts.py`): el mismo intento enviado dos veces a la vez
  guarda un pedido y una ficha. Sin respuesta (sin conexión, un corte o un 5xx), la página dice que no ha podido
  confirmarlo. Borrar los datos del cliente vacía la clave y la huella de sus encargos.
- **Encargar para recoger** (ONLINE_ORDER-F09): las cuatro operaciones públicas llevan el código de una mesa o, sin
  él, son las de la dirección para encargar (`/p/<negocio>/order`, la misma página de la puerta pública sin código). El
  pedido gana para qué es (`channel`: `dine_in` o `takeaway`, como el tipo de pedido de Cocina), la ficha de Clientes
  (`customer_id`, por su id y sin clave ajena) y la hora de recogida (`pickup_at`); en un encargo `table_id` queda
  vacío, y una restricción exige la mesa en `dine_in` y la ficha y la hora en `takeaway`. El nombre y el teléfono no se
  copian al pedido: **Pedidos** los lee de la ficha (`customer.customer.detail`, con `customer.view` añadido), así que
  borrar los datos de un cliente en Clientes los borra también aquí.
- `online_order.public.send` sin código: la hora de recogida (`HH:MM`, de hoy en la zona del negocio) tiene que ser
  posterior a ahora (409 `online_order.pickup_past`) y caer dentro del horario (`schedule.business.is_open` para ese
  momento, con `schedule.view` añadido; 409 `online_order.pickup_closed`). Después cuenta el límite por móvil
  (`client_key`, 10 cada 10 minutos) y el del negocio, valora las líneas como en la mesa (los menús, con
  `channel = takeaway`), busca la ficha con `customer.customer.by_phone` (la de su mismo nombre si varias comparten el
  teléfono; si no, la primera) o la crea con `customer.customer.create` (origen `website`), con `customer.view` y
  `customer.manage` añadidos, y guarda el encargo pendiente. Nunca entra solo.
- Aceptar un encargo (ONLINE_ORDER-F10, `apps/online_order/pickup.py`) abre una cuenta nueva con `sale.order.open`
  (`source = online`), titulada en el idioma del negocio con el nombre de la ficha y la hora de recogida («Ana García ·
  13:30»; «Para recoger · 13:30» si Clientes ya no tiene la ficha), le pone el cliente con `customer.order.link`, como
  hace Citas con la cuenta de una cita (sin ficha, la cuenta se abre sin cliente), y le mete las líneas y
  manda la ronda a cocina por el mismo camino que la cuenta de una mesa (`into_sale_check` de
  `apps/online_order/sale_check.py`), con `channel = takeaway`. Todo con los permisos de quien acepta y en la misma
  transacción: si Ventas rechaza una línea, no queda cuenta ni nada escrito y el encargo sigue esperando. Cocina no
  tiene hora de recogida propia: la lee en el título de la cuenta.
- Unir dos fichas en Clientes (`customer.customer.merged`) pasa todos los pedidos de la ficha unida a la que queda con
  `online_order.customer.reassign`, que corre como el sistema y deja el aviso `online_order.customer.reassigned` si movió
  alguno: así **Pedidos** nombra al cliente con la ficha que queda y aceptar le pone esa. Repetido, no cambia nada.
- **Encargos para recoger** (`pickup_orders`, ONLINE_ORDER-F12) cierra la dirección para encargar: sin código,
  `online_order.public.menu` da solo el nombre del negocio con `pickup_off`, y `online_order.public.options` y
  `online_order.public.send` dan el 409 `online_order.pickup_off` antes de mirar nada más, así que no se crea ninguna
  ficha de cliente. `online_order.public.orders` sigue leyendo los encargos que el móvil ya envió. La página de una mesa
  no lo mira. `online_order.settings.get` da la dirección (`pickup_url`, `/p/<negocio>/order` sobre la dirección pública
  del negocio, la de `base.qr.public_url`, en `queries/addresses.py`), que no lleva código y no cambia. La pinta
  `components/PickupShare.vue`: la dirección se copia con `CopyField` de `@erplora/ui` y su QR se abre en la ventana
  común de la plataforma (`QrCardsWindow`, BASE-F141) con la fuente `online_order.pickup.cards` (`queries/pickup_qr.py`,
  `ai=INTERNAL`, sin ruta, con el permiso de los ajustes), que da su tarjeta en el idioma de quien la pide. Al pie,
  `QrShareActions` de la plataforma copia la dirección y baja la imagen de `online_order.pickup.qr`
  (`GET /api/online_order/pickup/qr?format=png|svg`, dibujada con `base.qr`).
- **Las zonas de reparto** (ONLINE_ORDER-F13) son un modelo propio (`models_delivery.py`): `DeliveryZone` (UUIDv7: el
  nombre, el pedido mínimo `min_order` y el envío `delivery_fee`, en céntimos) y `DeliveryPostalCode`, una fila por
  código postal de la zona, guardado sin espacios y en mayúsculas (`PostalCode` de `schemas/`, hasta 10 caracteres) y
  único: un código postal está en una sola zona también con dos guardados a la vez, porque lo comprueba la restricción
  única de Postgres, y el 409 `online_order.postal_code_taken` nombra la zona que lo tiene. Las gestionan
  `online_order.delivery_zone.list` y `.get`, la que nombra la zona en la tarjeta del asistente
  (`queries/delivery_zones.py`), `.create`, `.update` y `.delete`
  (`services/delivery_zones.py`) con `online_order.manage_settings`, con sus avisos (`online_order.delivery_zone.created`,
  `.updated` y `.deleted`, con el id de la zona), y la lista se vuelve a leer en vivo con ellos. Cambiar los códigos
  postales de una zona los sustituye todos. `Settings` gana `delivery_orders`, apagado de fábrica.
- **Encargar a domicilio** (ONLINE_ORDER-F14) reutiliza el camino de recoger. El pedido gana el canal `delivery` (el tipo
  de pedido de Cocina), la dirección (`address`) y el código postal (`postal_code`), copiados al pedido porque cada
  encargo puede ir a un sitio distinto, y el envío que vio el cliente (`delivery_fee`, en céntimos, fijado al enviar y
  sumado a `total`); la hora de entrega es `pickup_at`. La restricción del canal exige en `delivery`, como en
  `takeaway`, la ficha y la hora y ninguna mesa, pero no la dirección: borrar los datos del cliente la vacía
  (ONLINE_ORDER-F17). `online_order.public.menu` sin código dice qué ofrece la dirección para encargar
  (`pickup_off` y `delivery_off`; a domicilio está apagado también sin ninguna zona) y, con los encargos a domicilio
  encendidos, cada zona en `delivery_zones` (sus códigos postales, `min_order` y `delivery_fee`, sin el nombre), para que
  la página sume el envío y avise del mínimo antes de enviar; solo con los dos apagados da únicamente el nombre del
  negocio, y `online_order.public.options` el 409 `online_order.pickup_off` (`queries/ordering_ahead.py`).
  `online_order.public.send` sin código lleva los datos del encargo en `pickup` o en `delivery` (el nombre, el teléfono,
  la hora y, a domicilio, `address` y `postal_code`, que se guarda sin espacios y en mayúsculas, como las zonas, con
  `PostalCode`); los motivos van en el campo de su bloque (`delivery.time`, `delivery.postal_code`, `delivery.phone`).
  A domicilio comprueba el interruptor (409 `online_order.delivery_off`), la hora como al recoger (409
  `online_order.delivery_past` y `online_order.delivery_closed`), la zona del código postal (409
  `online_order.no_delivery_zone`) y que los platos a precio de la carta, sin el envío, lleguen a su mínimo (409
  `online_order.below_minimum`, con el importe en la moneda del negocio), con las líneas valoradas con
  `channel = delivery` (`apps/online_order/delivery_order.py`). No bloquea nada: el envío y el mínimo se leen en una
  sola consulta, y cambiar la zona después no cambia el encargo. **Pedidos** lo lee con `address`, `postal_code` y
  `delivery_fee` (vacíos en los demás pedidos). Aceptarlo abre la cuenta como un encargo para recoger
  (`apps/online_order/pickup.py`), añade el envío con `sale.order.add_open_line` (`tax_category_key =
  restaurant.delivery`, la categoría de fábrica de Impuestos; «Envío» en el idioma del negocio; la dirección, el código
  postal y el teléfono en su nota, hasta los 255 caracteres de la nota de Ventas) y manda la ronda entera, el envío
  también, con `channel = delivery`. El envío entra con `sale.sell_open_price` añadido solo para esa línea, porque su
  importe lo fija la zona y no quien acepta. Sin dirección, aceptar da el 409 `online_order.no_delivery_address` antes
  de abrir nada. `online_order.public.orders` sin código da también los encargos a domicilio
  (ONLINE_ORDER-F16). El aviso `customer.customer.erased` vacía la dirección y el código postal de los pedidos de esa
  ficha con `online_order.customer.erase` (`services/reactions.py`), que corre como el sistema, y deja
  `online_order.customer.erased` si cambió alguno, para que **Pedidos** se vuelva a leer. Un encargo que se está
  aceptando se acepta con su dirección o da el 409, según quién bloquee antes su fila.
- **Tus pedidos** guarda los ids que devuelve `online_order.public.send` en el `sessionStorage` del móvil, por código, y
  los lee con `online_order.public.orders`, con el código y los ids en el cuerpo: salen solo los de la mesa de ese
  código (sin código, los encargos), sin quién los decidió, quién los encargó ni adónde van, con su canal (`channel`) y
  la hora de recogida o de entrega en el reloj del negocio (`time`, `HH:MM`). La página no se suscribe a `/api/live`, que exige sesión y lleva sus suscripciones en
  la dirección, que los servidores guardan en sus registros: mientras algún pedido está pendiente, los vuelve a leer
  cada 10 segundos y al volver a la pestaña, y deja de hacerlo cuando todos están decididos. Un código que ya no vale
  da el 404 `online_order.qr_not_active`, y la página deja de enseñarlos.
- La cuenta de la mesa la da `online_order.public.check` (`queries/table_check.py`), una sola lectura para enseñarla y
  para pagarla: las cuentas abiertas de la mesa, de Mesas, y cada una valorada por Ventas (`sale.order.get` y
  `sale.checkout.preview`), por su nombre y con `VALUING` (`apps/sale/customer_check.py`, el mismo que usa Redsys)
  añadido solo a esas llamadas. Con Redsys encendida, si la mesa tiene una sola cuenta y Redsys dice que se puede pagar,
  la cuenta es su respuesta (`redsys.payment.offer`). Las dos la escriben con `customer_check`, del mismo módulo de
  Ventas: cada línea con lo que dice su fila de la cuenta impresa (`listed_amount`), antes del descuento de la cuenta, y
  con precios sin IVA, con el suyo encima, cerrado como cierra el TPV esa cuenta sin el descuento. La página la vuelve a leer cada 10 segundos mientras la mesa tiene
  algo que leer, también sin cuenta abierta (así sale la que abre el camarero), sin decir que carga; un fallo deja lo
  pintado y dice «Reconectando…».
- Límite de envíos con `base.throttle.allow`, como las lecturas públicas de Página web: 10 pedidos por mesa y 120 en el
  negocio cada 10 minutos, con el 429 `base.rate_limited`. Por mesa y no por móvil, porque los móviles que usan el wifi
  del local comparten una sola dirección. Las cancelaciones llevan el mismo límite con su propia cuenta, para que
  cambiar un pedido no gaste los envíos.
- Cancelar (`online_order.public.cancel`) bloquea la fila del código de la mesa y después la del pedido, en el mismo
  orden que aceptar y rechazar: si el personal y el cliente lo deciden a la vez, el segundo recibe el 409
  `online_order.order_decided`. **Tus pedidos** guarda en el `sessionStorage` del móvil lo que llevaba cada pedido de la
  mesa al enviarlo, por su id, y al cancelarlo lo devuelve al pedido; el servidor no lo vuelve a contar.
- Las fotos de los productos y las de los menús se sirven sin sesión (`public_media` de Inventario y de Menús), porque
  las enseña esta página.
- Las mesas borradas en Mesas no salen en la lista; su fila de `TableCode` se queda y no abre nada, porque la página
  de la mesa comprobará que la mesa sigue existiendo.
- El aviso `online_order.qr_code.regenerated` no lleva el código: los avisos llegan a Automatizaciones y al
  registro, y el código abre la página de la mesa.
- **Pedidos** lee la lista entera en ventanas de 100, como la de los QR, y se actualiza con los avisos del
  pedido y con los de Mesas (el número o la zona de una mesa). Una mesa borrada sale como «Mesa borrada», para poder
  rechazar su pedido. El aviso del centro de avisos (`BellCounter` de `apps.py`) es `online_order.order.count_pending`,
  para quien puede ver los pedidos, y cuenta solo los encargos: el pedido de una mesa lo enseña su mesa en el TPV.
- La pestaña se llama **Pedidos** y no «Pedidos por aceptar», y las palabras de la lista no dicen «pedido» ni «order»:
  el menú de una app y lo que dicen sus herramientas la nombran para el asistente, y «aceptar» o «pedido» traían estas
  herramientas antes que las de Citas («acepta lo que pidió Lola»), Ventas («¿aceptamos el cheque gourmet?», «cuentas
  aparcadas») y Personal («las ausencias que he pedido»).
- La pantalla de los QR lee todas las mesas de una vez, hasta 1000, en ventanas de 100
  (`useLiveAllRows` de `@erplora/ui/components`), porque la hoja las imprime todas. El QR se dibuja en el navegador con
  `qrcode` (como el QR de la factura del tique) desde la dirección que da `online_order.qr_code.list`, así que no hace
  falta otra lectura; la hoja se imprime con `base/frontend/lib/print.ts`, que en la app instalada la manda a su
  pantalla de imprimir. «Generar los QR que faltan» llama a `online_order.qr_code.regenerate` una vez por mesa, en
  orden.

## Lo que queda fuera

- A domicilio, para cuando un negocio lo pida: zonas por distancia o dibujadas en un mapa (piden un servicio de mapas
  que convierta cada dirección en coordenadas), el envío gratis a partir de un importe (hoy, una zona con envío 0),
  «lo antes posible» con la hora que pone el local al aceptar, el estado «En camino» y seguir al repartidor, avisar al
  cliente por SMS, WhatsApp o correo (la página se pone al día sola, como al recoger) y los repartidores de terceros.
- Encargar para otro día que hoy, una antelación mínima propia o un tope de encargos por franja: la hora de recogida es
  de hoy y dentro del horario de Horarios.
- **Pagar un encargo al pedirlo**: se paga al recogerlo o al recibirlo. La cuenta de la mesa sí se paga desde el
  móvil, con Redsys (`apps/redsys/WORKBOOK.md`).
- La verificación del teléfono por SMS, la rotación automática del QR y su caducidad por tiempo.
- La carta solo para mirar, con un QR para todo el local, es la de la Página web del negocio.

## Decisiones de mercado (2026-11-25)

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Odoo | QR fijo por mesa; solo con la sesión de caja abierta; entra solo a cocina; se paga en caja | https://www.odoo.com/documentation/17.0/applications/sales/point_of_sale/self_order.html |
| Square | QR fijo por mesa; la barrera es el cobro o una retención de tarjeta | https://squareup.com/help/us/en/article/8690-set-up-open-tabs-for-your-online-selling-profile |
| Toast | QR fijo por mesa; cuentas abiertas; domicilio con aprobación manual opcional | https://support.toasttab.com/en/article/Setting-Up-Toast-Mobile-Order-and-Pay |
| Lightspeed | QR por mesa; aceptación automática o manual en el TPV | https://resto-support.lightspeedhq.com/hc/articles/4411463548443 |
| Qamarero | Mesa abierta por defecto; opción de aceptar el primer pedido de cada mesa | https://intercom.help/qamarero-9e4c4f5026e3/es/articles/9711683-open-table-acepta-cada-primer-pedido-desde-el-qr |
| Last.app | QR por mesa; solo dentro del horario; QR aparte para llevar | https://desk.last.app/portal/en/kb/articles/lastqr-configuration |
| SumUp | Se paga al pedir; sin cuenta abierta | https://www.sumup.com/es-es/pedir-y-pagar/ |
| GloriaFood | Aceptar o rechazar cada pedido | https://gloriafood.com/order-taking-app-for-restaurants |

La ubicación del móvil se descarta: su precisión depende del dispositivo y del entorno y exige permiso
(https://developer.mozilla.org/en-US/docs/Web/API/GeolocationCoordinates/accuracy).

**Ajustes (2026-12-02).** Aceptar solo o a mano es un interruptor en Toast (aprobar a mano los pedidos online,
https://support.toasttab.com/en/article/Approving-Online-Orders-Manually-14928108550801), Lightspeed (aceptación
automática o manual), Qamarero (aceptar o no el primer pedido de cada mesa) y GloriaFood (aceptar cada pedido): aquí,
«Aceptar los pedidos automáticamente», apagado de fábrica para no cambiar lo que ya hacía la app (el primer pedido de
una mesa sin cuenta espera a un empleado). Pedir solo en horario: Last.app lo ata al horario de su QR y Odoo a la caja
abierta; aquí se reutiliza el horario de Horarios en vez de uno propio, con «Pedir solo dentro del horario», apagado de
fábrica porque la semana que Horarios trae sin confirmar (de lunes a viernes, de 9:00 a 18:00) cerraría las cenas y los
fines de semana de un restaurante, la misma razón por la que Reservas no la aplica.

**Encender y compartir la recogida (2026-12-02).** Qamarero enciende su módulo de pedidos para recoger desde el TPV y
Last.app da para llevar su propio QR, aparte de los de las mesas; Square y Toast dan su enlace de pedidos online con un
QR para descargar o imprimir, que no cambia. Aquí, **Encargos para recoger**, apagado de fábrica para que nadie reciba
encargos sin haberlo decidido, y la dirección para recoger con **Copiar enlace** y su QR en la ventana de todos los QR
(PDF, A4, impresora de tiques, imagen), uno solo para el negocio, sin regenerarlo: a diferencia del de una mesa, está
hecho para publicarse.

**Para recoger (2026-12-02).**

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Toast | El cliente elige el día y la hora de recogida entre las franjas de su horario de pedidos; la comanda sale a esa hora menos la preparación | https://support.toasttab.com/en/article/Scheduling-Future-Orders |
| Square | Se pide a cualquier hora y se recoge dentro del horario de recogida, que de fábrica es el del negocio; a una hora concreta o en una franja | https://squareup.com/help/us/en/article/8608-set-up-pickup-options-for-your-online-ordering-profile |
| Qamarero | Módulo de recogida que se enciende en el TPV: el cliente pide desde su QR y dice a qué hora pasa, con franjas y un tope por franja | https://intercom.help/qamarero-9e4c4f5026e3/es/articles/14315529-configurar-el-modulo-de-pedidos-para-recoger |
| Last.app | Para llevar, al momento o programado a una hora, con su propio QR | https://help.last.app/portal/en/kb/articles/take-away-standard-and-scheduled-pickup-orders |
| GloriaFood | Cada pedido se acepta o se rechaza; el programado para más tarde se acepta aunque se pidiera con el local cerrado | https://www.gloriafood.com/pre-order-food-with-online-ordering-system |
| Uber Eats | El pedido programado llega marcado y el local lo cancela si no puede atenderlo | https://www.uber.com/en-GB/newsroom/ubereats-scheduled-orders |
| Lightspeed | Pedidos online para recoger o en la mesa desde la misma carta | https://lightspeedhq.com/es/tpv/restaurant/order-anywhere |
| Deliveroo | El local gestiona en su tableta los pedidos que el cliente recoge | https://help.deliveroo.com/en/articles/3504824-how-to-manage-pickup-orders |

Gana la misma carta de la mesa con el nombre, el teléfono y una hora de recogida de hoy dentro del horario del negocio
(el de Horarios, como el de fábrica de Square), y que un empleado acepte o rechace cada encargo; se paga al recoger. La
antelación mínima, el tope por franja y los encargos para otro día (Toast, Square, Qamarero) son ajustes que se añaden
cuando un negocio los pida; sin ellos, el horario ya dice cuándo se recoge.

**A domicilio (2026-12-03).**

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Shopify | Reparto local por zonas de códigos postales (o por distancia), cada una con su pedido mínimo y su envío; 0, gratis | https://help.shopify.com/en/manual/fulfillment/setup/delivery-methods/local-delivery |
| Square | Reparto propio por códigos postales o por radio, con pedido mínimo y un envío fijo | https://squareup.com/help/us/en/article/6862-local-delivery-with-square-online-store |
| Toast | Pedido mínimo para el domicilio, envío con repartidores propios y pedir para ahora o para una hora | https://support.toasttab.com/en/article/How-to-set-a-minimum-amount-for-online-delivery-or-credit-card-orders y https://support.toasttab.com/en/article/Configuring-Delivery-Fees-1493053499602 |
| Odoo | Método de envío a precio fijo limitado por prefijos de código postal; el envío entra en el pedido como una línea con su impuesto | https://www.odoo.com/documentation/latest/applications/inventory_and_mrp/inventory/shipping_receiving/setup_configuration/delivery_method.html |
| WooCommerce | Zonas de envío por códigos postales, cada una con su tarifa | https://woocommerce.com/document/setting-up-shipping-zones/ |
| Qamarero | Reparto propio por zonas de código postal (o radio o polígono), cada una con su envío y su pedido mínimo | https://intercom.help/qamarero-9e4c4f5026e3/es/articles/12902208-como-configurar-delivery |
| Uber Eats (repartidores propios) | Zonas por radio o por código postal, cada una con su envío y su pedido mínimo | https://www.uber.com/en-GB/blog/manage-delivery-settings |
| GloriaFood | Zonas de reparto con su pedido mínimo y su envío; en el TPV, el envío entra como un artículo de precio libre | https://gloriafood.com/food-delivery-business y https://www.mobi-pos.com/web/guide/settings/gloriafood-delivery |
| Lightspeed | La zona de reparto, el pedido mínimo y el envío se fijan en sus pedidos online | https://lightspeedhq.com/pos/restaurant/order-anywhere/ |
| Revo (Cegid Revo Solo) | Tienda online propia para domicilio y para llevar; cada pedido entra en el TPV como uno de sala | https://www.cegid.com/ib/es/productos/tpv-hosteleria-software-restaurantes/gestion-de-pedidos/ |
| SumUp | Zonas de reparto local con su envío | https://help.sumup.com/hc/en-gb/articles/4403736226322 |
| Foro de Square | El tique impreso no lleva la dirección ni el teléfono del cliente; el arreglo es una línea de 0 € con la dirección en su nota | https://community.squareup.com/t5/Square-Point-of-Sale/Delivery-for-Pizzeria/m-p/783439 |

Gana la misma carta y el mismo encargo que para recoger, con la dirección, el código postal y una hora de entrega de hoy
dentro del horario de Horarios; zonas por código postal, cada una con su pedido mínimo (sobre los platos, sin el envío)
y su envío; que un empleado acepte o rechace cada encargo, y que se pague al recibirlo. El envío es una línea de la
cuenta, como en Odoo y en el TPV de GloriaFood, al impuesto que Impuestos ya trae para el reparto a domicilio, y su nota
lleva la dirección y el teléfono, para que salgan en la cuenta que se lleva el repartidor, lo que el foro de Square echa
en falta. El radio y el polígono no: piden convertir cada dirección en coordenadas con un servicio de mapas de pago, y el
código postal lo escribe cualquiera y lo traen Shopify, Square, Odoo, WooCommerce, Qamarero y Uber Eats. Un impuesto
propio para el envío en los ajustes (Square, Shopify, Toast) sobra: Impuestos ya tiene la categoría del reparto a
domicilio (10 % en España), y el negocio cambia su tipo allí. El envío gratis a partir de un importe (Shopify, Square,
Toast, Odoo) y «lo antes posible» con la hora del local (Toast, Uber Eats) se añaden cuando un negocio los pida; hasta
entonces, una zona con envío 0 y la hora que elige el cliente, como al recoger. Avisar por SMS o por correo (Toast,
Square) pide un proveedor de SMS o el correo del cliente: su página se pone al día sola, como al recoger.

**La mesa del pedido que espera (2026-12-10).** Square enseña cada pedido del QR como una cuenta abierta en el plano de
sala del TPV (https://squareup.com/help/us/en/article/8690-set-up-open-tabs-for-your-online-selling-profile), Odoo añade
el pedido a la lista de pedidos del TPV en cuanto se hace
(https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/self_order.html) y Lightspeed lo pasa al TPV
nada más hacerlo (https://k-series-support.lightspeedhq.com/hc/articles/23267765915547): ninguno deja la mesa libre
mientras su pedido espera. Aquí, la mesa sale «Ocupada» mientras su pedido espera, calculado al leer y sin abrir ninguna
cuenta, y la aceptación sigue siendo lo que manda los platos a la cuenta y a cocina.

**El cliente cancela su pedido mientras espera (2026-12-16).** En los pedidos online, el cliente cancela él mismo
mientras el local no ha aceptado su pedido y después ya no: Uber Eats
(https://www.uber.com/en-ZA/blog/cancelling-an-order), DoorDash
(https://help.doordash.com/en-us/consumers/article/how-do-i-cancel-my-order y, con el local ya decidido, no se cancela:
https://help.doordash.com/en-au/consumers/article/i-accidentally-placed-a-duplicate-order) y Deliveroo, mientras el
restaurante no ha empezado a prepararlo (https://deliveroo.co.uk/faq). Un pedido enviado no se edita: se cancela y se
vuelve a pedir (DoorDash; McDonald's,
https://mcdonalds.com/us/en-us/faq/i-want-to-change-my-order-or-add-items-to-my-order.html). Aquí, un solo botón en
**Tus pedidos** mientras el pedido espera, que pregunta antes y devuelve lo que pedía al pedido del móvil para
cambiarlo y enviarlo otra vez, sin una pantalla propia de editar. Aceptado o rechazado, lo resuelve el personal. Los
encargos para recoger y a domicilio quedan fuera hasta que un negocio lo pida: hoy los rechaza el local.
