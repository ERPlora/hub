# Workbook — Chat (app)
Prefijo: CHAT
Alcance MVP: transversal
Estado de la app: completa (2026-12-16)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `chat`. Se escribe **antes** que el código: no se programa nada que no
> esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde (servidor y páginas).

## Para qué sirve y para quién

El Chat deja que tus clientes te escriban desde tu página web o escaneando un QR, sin cuenta: dan su correo y su
mensaje te llega al momento. Tu equipo contesta desde la pantalla del Chat y se entera por la campana, un sonido y el
aviso de la app; si nadie lo lee en 5 minutos, le llega un correo.
Con cada respuesta, el cliente recibe un correo con el enlace para seguir la conversación.

### En detalle

- **Una sola página de chat**, en la dirección de tu negocio, a la que llevan el QR que descargas en los ajustes y pones
  donde quieras (el mostrador, la mesa o el escaparate) y el enlace de cada correo; si enciendes su botón, tu página
  web la abre en una ventana encima de la web, sin salir de ella, desde el botón y desde «Chat» en su barra y en su pie. El cliente escribe su mensaje y su correo, sin cuenta ni código, y el mensaje llega al momento; también puede
  mandar fotos o archivos. Se ve bien en el móvil y en el ordenador, en el idioma de su navegador.
- **El navegador recuerda su conversación.** Al volver desde el mismo navegador la ve sin dar nada más. En otro
  dispositivo, o si su navegador la ha olvidado, la abre con el enlace de cualquier correo con una respuesta.
- **Un correo, una conversación.** Cada correo tiene una sola conversación con tu negocio, con un enlace que no
  cambia y que solo llega a ese correo. Quien la empieza chatea al momento desde su navegador, sin ir antes al correo;
  en cuanto alguien abre el enlace de ese correo, o escribe con él sin el enlace, ese navegador deja de verla y se le
  dice que el enlace para seguirla está en su correo. Escribir con un correo que ya la tiene, sin su enlace, deja el
  mensaje en ella sin enseñarla, y el enlace para seguirla le llega a ese correo.
- **Un solo chat por negocio.** Todo el que tiene el permiso del Chat ve todas las conversaciones y las contesta, sin
  bandejas por persona, sin asignar y sin notas internas. Cada conversación lleva el correo del cliente y está abierta o
  cerrada; un mensaje nuevo del cliente la reabre. Abrirla la da por leída para todo el equipo.
- **Contestas desde cualquier pantalla.** El botón del chat de la barra superior, la campana y el aviso de la app abren
  las conversaciones en una ventana encima de lo que estés haciendo (la caja, la agenda), y al cerrarla sigues donde
  estabas, con la cuenta a medias.
- **Se lo pides al asistente.** El asistente del Hub lee las conversaciones, te dice quién ha escrito y qué, y contesta,
  cierra o bloquea por ti: dile de quién es la conversación por el nombre del cliente o su correo («contesta a Raúl por
  el chat de la web que abrimos a las nueve»). Antes de cada cambio te enseña una tarjeta con a quién va y el texto
  entero, y no hace nada sin tu sí.
- **Te enteras al momento.** La campana del Hub cuenta las conversaciones con algo sin leer, cada Hub abierto suena con
  el timbre de la pantalla de Cocina y la app de ERPlora instalada enseña un aviso mientras está abierta. Si un mensaje
  lleva 5 minutos sin que nadie lo lea, sale un correo a quienes contestan el chat.
- **El cliente se entera.** Con el chat abierto, su navegador suena con cada respuesta de tu equipo. Además, cada
  respuesta le llega en un correo con el enlace para seguir la conversación, y con su texto desde que abre ese enlace
  desde su correo: hasta entonces el correo solo dice que le has contestado, porque cualquiera puede escribir cualquier
  correo en la página y ERPlora no manda lo que escribe tu equipo a un correo que nadie ha confirmado. Se contesta en el chat, no respondiendo al correo. Cada correo lleva un enlace para darse de
  baja: tras confirmarlo no le llega ninguno más de esa conversación, que sigue funcionando en la página, donde puede
  volver a pedirlos. El enlace de baja funciona también con el chat cerrado.
- **Contestas, no persigues.** Tu equipo puede mandar como mucho 3 mensajes seguidos mientras el cliente no conteste;
  cuando el cliente vuelve a escribir, la cuenta empieza de cero. La conversación dice cuántos quedan.
- **La conversación se une a la ficha del cliente** cuyo correo coincide, en Clientes. Borrar los datos de un cliente
  borra también sus conversaciones.
- **Contra el abuso**, la comprobación de que escribe una persona, límites de mensajes seguidos y un campo oculto para
  robots, como en Reservas online. Si alguien molesta, lo bloqueas desde su conversación: ni ella ni nadie que dé su
  correo puede volver a escribir, hasta que lo desbloqueas desde la misma conversación. La página solo manda un correo
  cuando alguien escribe sin el enlace con un correo que ya tiene conversación: el enlace para seguirla, a ese correo y
  como mucho uno por hora; los demás que recibe el cliente son las respuestas de tu equipo. Los archivos del chat
  cuentan en el espacio de ficheros de tu plan.

Sirve igual a la peluquería (la clienta pregunta si hay hueco el sábado y manda una foto del color que quiere) y al
restaurante (un grupo pregunta por un menú cerrado): lo que cambia es lo que se contesta, no cómo.

Quién la usa:

- Todo el equipo con el permiso del Chat (de entrada, el **propietario**, el **administrador**, el **responsable** y el
  **empleado**) ve las conversaciones y las contesta.
- El **propietario** y el **administrador**, además, los ajustes: abrir o cerrar el chat a los clientes, el enlace y el
  QR, y el botón de la web.
- Del otro lado, el **cliente**, que usa la página del chat sin cuenta.

## Referencia adoptada

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Intercom | El chat se abre en una ventana encima de la web; el correo para empezar es opcional (exigirlo quita en torno a un 30 % de las conversaciones); la respuesta le llega al cliente por correo, y al equipo lo avisa con la pantalla abierta y por correo | https://www.intercom.com/help/en/articles/2301967-require-leads-to-give-their-email-to-start-a-conversation · https://www.intercom.com/help/en/articles/250-push-email-chat-and-post-notifications-for-customers · https://www.intercom.com/help/en/articles/187-how-teammates-get-notifications |
| Crisp | El chat en una ventana encima de la web; recuerda el dispositivo con una cookie de 6 meses y avisa al equipo por correo de lo que no ha visto | https://help.crisp.chat/en/article/crisp-chatbox-cookie-and-ip-policy-1147xor/ · https://help.crisp.chat/en/article/how-do-email-notifications-work-q3gel4/ |
| LiveChat | Página de chat propia, con su enlace y un QR para descargar; bloquear a un visitante que molesta | https://www.livechat.com/help/direct-chat-link/ · https://www.livechat.com/help/dealing-with-confused-or-abusive-visitors/ |
| Tidio | Una ventana de chat encima de la web; bloquear a un visitante; correos de aviso al equipo | https://www.tidio.com/features/ · https://help.tidio.com/hc/en-us/articles/5463328751516-Banning-visitors · https://help.tidio.com/hc/en-us/articles/5464880720284-Send-emails-from-Tidio |
| tawk.to | Formulario previo con el correo, opcional y sin verificarlo | http://help.tawk.to/article/using-the-pre-chat-form |
| HubSpot | El correo que da el visitante crea o une un contacto, sin verificarlo | https://knowledge.hubspot.com/inbox/create-contacts-in-your-conversations-inbox |
| Smartsupp | Avisa de que el primer mensaje retenido tras un formulario se pierde si el visitante lo cierra | https://help.smartsupp.com/chatbox/contact-form |
| Shopify Inbox | Exige iniciar sesión para hablar con el personal, para confirmar que el correo es de quien escribe | https://help.shopify.com/en/manual/inbox/chat-settings-and-appearance/settings |
| Chatwoot | Un código de 6 dígitos por correo para recuperar la conversación en otro dispositivo | https://github.com/chatwoot/chatwoot/pull/16202 |
| Meta (WhatsApp Business Platform) | Solo deja escribir libremente a quien ha escrito en las últimas 24 horas | https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages |
| Google | Exige la baja de un clic en la cabecera a quien envía correos en masa | https://support.google.com/a/answer/81126 |

**Gana:** escribir y dar el correo sin confirmarlo, con el mensaje al momento (Intercom, tawk.to, HubSpot); el chat en
una ventana encima de la web (Intercom, Crisp, Tidio) y una página de chat con su enlace y su QR (LiveChat); la
respuesta por correo con el enlace para seguir (Intercom); al equipo, el aviso con la pantalla abierta y un correo a los
pocos minutos (Intercom, Crisp, Tidio); bloquear a un visitante (LiveChat, Tidio); y que el negocio conteste sin
perseguir, como la ventana de 24 horas de WhatsApp (Meta): como mucho 3 mensajes seguidos, porque a veces hace falta
mandar un catálogo o más información.
**Por qué las demás no:** confirmar el correo o iniciar sesión antes de escribir (Shopify Inbox) retiene el primer
mensaje, que se pierde si el visitante cierra (Smartsupp) o si la confirmación cae en el correo no deseado; recordar el
dispositivo con una cookie (Crisp) o un código por correo (Chatwoot) son piezas de más cuando el enlace de cada correo
ya abre la conversación; llevar el chat encima de un buzón conectado obliga a un negocio pequeño a conectar uno;
recuperar las conversaciones escribiendo solo el correo deja leer lo de otro a quien conoce su dirección; y la baja de
un clic en la cabecera es para los envíos en masa (Google), no para la respuesta de una conversación.

## Antes de empezar

1. Encender el **Chat** en **Apps → Añadir apps** (enciende también Clientes si no lo estaba): el chat queda abierto
   a los clientes.
2. Abrir **Chat → Ajustes** y copiar el enlace de la página del chat o descargar su QR. Para que tu página web lleve el
   botón del chat, encender **Botón del chat en la web**, que empieza apagado.
3. Abrir el enlace en el móvil, escribir un mensaje con un correo y verlo llegar a **Chat → Conversaciones**.

## Pantallas

### Conversaciones
Para todo el equipo con el permiso del Chat. Aquí están las conversaciones con tus clientes, abiertas y cerradas, la del
mensaje más reciente arriba; busca por el correo o el nombre del cliente, o filtra por estado o por sin leer. Al abrir
una, su hilo sale en una ventana: desde ahí contestas, también con fotos o archivos, y la cierras o la reabres. Desde
cualquier otra pantalla, el botón del chat de la barra superior, la campana y el aviso de la app abren las mismas
conversaciones en una ventana.

#### Detalle
Menú **Chat → Conversaciones** (título «Chat»). La lista es la tabla de los tres tamaños, 50 por página. Cada fila dice
el **cliente** (el nombre de su ficha de Clientes o, sin ficha, su correo), el principio del **último mensaje**, su
**hora** (hora si es de hoy, «Ayer», o la fecha, en el reloj del negocio), el **estado** (Abierta o Cerrada, y
«Bloqueado» si bloqueaste al cliente) y si hay algo **sin leer**. Buscador por correo o nombre; **Filtros**, junto al buscador (en el móvil, en una hoja sobre la
lista), con **Estado** y **Sin leer**, y **Aplicar**. Tocar la fila abre la conversación. En el móvil la tabla deja a la
vista el cliente y la hora; lo demás sale al abrir la fila con su flecha.

Al llegar un mensaje, su conversación sube arriba sola, con la marca de sin leer, en todas las pantallas abiertas.

#### Conversación (ventana)
Se abre encima de la lista, que se queda debajo; la dirección de la pantalla lleva la conversación abierta. Arriba, el
cliente (el nombre de su ficha, con el enlace a ella, o su correo) y su correo, los botones de estado **Abierta /
Cerrada** y el menú «⋮», con **Bloquear** o, si está bloqueado, **Desbloquear**. Si el cliente se ha dado de baja de
los correos, bajo su correo: «No recibe correos de esta conversación»; si lo bloqueaste, junto a su correo:
«Bloqueado». Debajo, el hilo: los mensajes del
cliente a la izquierda y los del equipo a la derecha, con el nombre de quien contestó en el primero de cada tanda, la
hora en cada uno y un separador por día («Hoy», «Ayer» o la fecha). Las fotos se ven en su sitio y, al tocar una, se
abre entera en un visor encima de la conversación; los demás archivos son un enlace con su nombre y su tamaño, y un PDF
o un texto se abre en el mismo visor. **Ver
anteriores** si hay más. Abajo, «Escribe un mensaje…» con **Adjuntar** y
**Enviar**, solo con su icono; hasta 5 archivos y 20 MB por mensaje. Encima del cuadro, cuántos mensajes puede mandar
todavía el equipo hasta que el cliente conteste; sin ninguno, **Enviar** no se puede pulsar. Es la misma ventana de
conversación que ve el cliente, desde el lado del equipo.

#### Desde la barra superior
Con el Chat encendido, la barra superior de cualquier pantalla lleva el botón del chat, solo con su icono, sin número
(el número está en la campana); en una pantalla estrecha está en el menú «⋮» de la barra, como **Chat**. Abre una
ventana encima de la pantalla con las conversaciones, la del mensaje más reciente arriba con su marca de sin leer; al
tocar una, su hilo, igual que en la ventana de la conversación, con **Atrás** a la lista. En el móvil ocupa la pantalla.
La campana y el aviso de la app abren esta misma ventana; el aviso, directamente en su conversación. Al cerrarla, o con
el Atrás del navegador, sigues en la pantalla en la que estabas, con lo que tenías a medias (la cuenta de la caja
incluida); la siguiente vez se abre en la lista.

#### La campana, el sonido y el aviso de la app
La campana de la barra superior cuenta las conversaciones con algo sin leer («2 conversaciones del chat sin leer»); su
botón **Leer las conversaciones**, en la campana y en la tarjeta del aviso que llega, abre la ventana del chat de la
barra superior encima de la pantalla en la que estás, sin salir de ella. Cada Hub abierto por alguien con el permiso del
Chat suena al llegar un mensaje de un cliente, con el timbre de la pantalla de Cocina, en cuanto alguien ha tocado la
página desde que se abrió. La app de ERPlora instalada, en el ordenador y en Android, enseña un aviso del sistema
mientras está abierta, con quién escribió y lo que escribió; al tocarlo se abre esa conversación en la misma ventana,
encima de la pantalla en la que estés.

#### El correo al equipo
Cuando un mensaje de un cliente lleva 5 minutos sin que nadie haya abierto su conversación, cada persona con el permiso
del Chat que tiene correo recibe uno desde el correo de ERPlora (noreply@erplora.com), con quién escribió, lo que
escribió y el enlace a la conversación en el Hub, en el idioma de cada persona.

### Ajustes
Solo para el propietario y el administrador. Aquí abres o cierras el chat a tus clientes, compartes el enlace y el QR de
su página y decides si tu web enseña el botón del chat.

#### Detalle
Menú **Chat → Ajustes** (título «Chat»), solo propietario y administrador. Dos tarjetas, una debajo de otra:

- **Página del chat**: el interruptor **Abierta a los clientes**, con su estado escrito debajo, «Abierta» o «Cerrada»;
  de entrada, abierta. Su dirección, `<negocio>.erplora.com/chat`, con **Copiar enlace** junto a ella, y, junto al
  título, **Código QR de la página del chat**, que abre la ventana de la tarjeta de su QR: «Escanea para escribirnos», el
  QR y el nombre del negocio.
- **Botón del chat en la web**: un interruptor, con su estado escrito debajo, «Visible» u «Oculto»; de entrada,
  oculto. La web solo lo enseña si está publicada y el chat abierto, y abre la página del chat en una ventana encima de
  la web; con él, la barra y el pie de la web llevan «Chat», que abre la misma ventana.

Abajo, **Guardar**, que se puede pulsar en cuanto se cambia algo. Al guardar: «Ajustes guardados.».

#### Página del chat (el cliente, sin sesión)
Página `/chat` en la dirección del negocio (`<negocio>.erplora.com/chat`), para cualquiera, sin iniciar sesión ni ver
nada del equipo; el enlace de un correo la abre en `<negocio>.erplora.com/chat/<enlace>`, y el botón de la web, en una
ventana encima de la web. Es una sola tarjeta con una sola cabecera: arriba, el logo y el nombre del negocio y «Chat». En
el idioma del navegador (inglés o español), y en español si no pide ninguno de los dos.

Si el negocio tiene su web publicada, la página lleva su aspecto, como la de sus menús: su diseño, su paleta (clara,
oscura o la del dispositivo, como la web), su fondo y sus letras, con la barra de la web arriba, que dice de quién es, y
su pie debajo, los de la propia web, con sus mismos enlaces, «Chat» marcado en la barra y en el pie, y «Entrar». La
cabecera de la tarjeta tiene una flecha, solo con su icono («Volver a la web» en su etiqueta), que lleva a la web (a su
dominio propio si la web lo usa), y «Chat». Sin web publicada, la tarjeta lleva el aspecto propio del navegador, claro u oscuro como el dispositivo.
La ventana de la web es la misma tarjeta, con los colores, las letras y las esquinas redondeadas de la web y un solo
fondo: en su cabecera, en una fila, el logo y el nombre de la barra de la web, «Chat» y el botón de cerrar, solo con su
icono («Cerrar» en su etiqueta), blanco o negro según el tema de la web; sin la barra, el pie ni la flecha. **Esc** también
la cierra, y al cerrarse se vuelve al botón que la abrió. En el teléfono ocupa la pantalla entera, sin borde; en el
ordenador, el botón redondo se queda donde estaba al abrirla y al cerrarla. Mientras la página del chat se carga, o si
no contesta, la ventana lleva su propio botón de cerrar en esa misma esquina.

1. **La primera vez**, la conversación vacía, «¿En qué podemos ayudarte?», con **Correo electrónico** encima del cuadro
   para escribir. Debajo, quién usa sus datos: «Tus datos los usará <negocio> para contestarte, y ERPlora los tratará
   por encargo de <negocio>. Lee la política de privacidad.», con el enlace a la política. El correo y el primer
   mensaje salen juntos con **Enviar**, y el correo ya no se vuelve a pedir en esa conversación.
2. **La conversación**: los mensajes del cliente a la derecha, en el color principal de la web, y los del negocio a la
   izquierda, con el nombre de quien contesta en el primero de cada tanda, la hora en cada uno y un separador por día.
   Las fotos se ven en su sitio; los demás archivos son un enlace con su nombre y su tamaño. Abajo, «Escribe un
   mensaje…» con **Adjuntar** y **Enviar**, solo con su icono. Hasta 5 archivos y 20 MB por mensaje. Con la comprobación
   de reCAPTCHA encendida, debajo del cuadro sale el aviso de Google, «Este sitio está protegido por reCAPTCHA y se
   aplican la Política de privacidad y las Condiciones del servicio de Google.», con sus dos enlaces, en lugar de su
   insignia.
3. Con la página abierta, lo que contesta el equipo aparece solo, en unos segundos, y suena una vez, también con la
   pestaña en segundo plano.
4. **Los correos**: abierta con el enlace de un correo, bajo la conversación, «Te mandamos cada respuesta a tu correo.»
   o, si se ha dado de baja, «No recibes correos de esta conversación.», con **Volver a recibirlos**. El navegador que
   la empezó sin el enlace no lo ve: darse de baja o volver a pedirlos solo se puede con el enlace del correo.
5. **Al volver** en el mismo navegador, se abre su conversación, con lo que el equipo contestó mientras tanto.

En el móvil ocupa la pantalla entera; en el ordenador, una columna de lectura centrada. Con la barra de la web, la
conversación ocupa la pantalla debajo de ella y el pie queda más abajo, al bajar por la página; en el teléfono, con el
menú de la barra abierto, la conversación conserva su alto debajo del menú y la página baja hasta el resto; al tocar
el cuadro para escribir, la página se queda con lo que el teclado deja a la vista y el cuadro sigue encima del teclado,
sin que nada lo tape; al cerrarse el teclado, la página sigue arriba, con la barra y la conversación a la vista.

Si el negocio bloqueó la conversación, encima del cuadro dice «No puedes escribir en este chat.» y **Enviar** no se
puede pulsar; lo escrito se queda en el cuadro. Al desbloquearla, vuelve a dejar escribir en unos segundos.

El enlace de un correo con una respuesta abre la misma página con esa conversación, en cualquier dispositivo; el de
darse de baja abre la conversación con la pregunta «¿Dejar de recibir correos de esta conversación?», **Dejar de
recibirlos** y **Cancelar**.

Si el correo ya tiene una conversación con el negocio y el navegador no tiene su enlace, el mensaje entra en ella, pero
la página no la enseña ni guarda su enlace: encima del correo dice «Mensaje enviado. Te hemos enviado a <correo> el
enlace para seguir esta conversación.», y el cuadro queda vacío para escribir otro.

El navegador que empezó la conversación la sigue sin el enlace hasta que alguien la abre con el enlace del correo o
escribe con ese correo desde un navegador sin ella. Desde entonces, a los pocos segundos, la página vuelve al principio,
sin nada de la conversación, y encima del correo dice «El enlace para seguir esta conversación está en tu correo.». Si
es el mismo navegador el que abre el enlace, sigue en la conversación sin notar nada. Quien la sigue en el móvil y en
el ordenador abre el enlace en los dos.

Con el chat cerrado, debajo del logo y el nombre: «El chat de <negocio> no está disponible», con **Ir a la web** si el
negocio tiene su página web publicada, sin conversaciones. Abierta con el enlace de darse de baja de un correo, debajo
sale la misma pregunta y, tras contestarla, si recibe o no los correos de esa conversación.

#### El correo que recibe el cliente
Con cada respuesta del equipo, al momento, un correo desde el correo de ERPlora (noreply@erplora.com), con el nombre
del negocio, la respuesta (quién la escribió, cuándo y su texto; sus archivos se abren en el chat) y **Seguir en el
chat**, que abre esa conversación en cualquier dispositivo (`<negocio>.erplora.com/chat/<enlace>`). Al pie dice que se contesta en el chat (responder al correo
no llega a nadie) y lleva «Dejar de recibir estos correos». Va en el idioma de su conversación.

Mientras el cliente no haya abierto nunca el enlace de su conversación desde uno de esos correos (su correo sin
confirmar), el correo de cada respuesta no lleva la respuesta: «<negocio> te ha contestado en el chat. Lee la respuesta y
sigue la conversación aquí:», con el enlace, «Si no has escrito en el chat de <negocio>, no tienes que hacer nada.» y
«Dejar de recibir estos correos». Desde que abre ese enlace, los correos llevan la respuesta, como arriba.

Si alguien escribe sin el enlace con un correo que ya tiene conversación, a ese correo le llega, como mucho uno por
hora, «Tu conversación con <negocio>»: «Has escrito en el chat de <negocio> con este correo. Sigue la conversación
aquí:», con el enlace de la conversación, «Si no has sido tú, no tienes que hacer nada.» y «Dejar de recibir estos
correos». Con la baja puesta no sale.

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Conversaciones | indicador | «Todavía no hay ninguna conversación.»; con búsqueda o filtros, «Ninguna conversación coincide.» | el motivo + **Reintentar**; en la ventana, el motivo dentro de ella; un mensaje que no sale, el motivo encima del cuadro con lo escrito y sus archivos conservados | «No tienes permiso» / «Esta app no está disponible en este negocio» (BASE-F26) |
| Ajustes | indicador | — | el motivo + **Reintentar**; al guardar, el motivo encima de **Guardar** | «No tienes permiso» / «Esta app no está disponible en este negocio» (BASE-F26) |
| Página del chat | un indicador mientras llega la conversación | «¿En qué podemos ayudarte?» | un mensaje que no sale: encima del cuadro, el motivo, con lo escrito y sus archivos conservados; la conversación que no carga: el motivo + **Reintentar**; una conversación bloqueada: «No puedes escribir en este chat.» encima del cuadro, sin poder enviar | chat cerrado: «El chat de <negocio> no está disponible»; con la app apagada, la página no existe |

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| CHAT-F01 | Encender el Chat y abrirlo o cerrarlo a los clientes | hecho | común |
| CHAT-F02 | Ver las conversaciones | hecho | común |
| CHAT-F03 | Abrir una conversación, que queda leída para todo el equipo | hecho | común |
| CHAT-F04 | Compartir la página: el enlace y el QR | hecho | común |
| CHAT-F05 | Enseñar u ocultar el botón en la web | hecho | común |
| CHAT-F06 | Empezar a chatear con el correo, sin confirmarlo | hecho | común |
| CHAT-F07 | Escribir y mandar fotos o archivos | hecho | común |
| CHAT-F08 | Contestar desde el Hub | hecho | común |
| CHAT-F09 | Cerrar y reabrir una conversación | hecho | común |
| CHAT-F10 | El cliente recibe por correo cada respuesta | hecho | común |
| CHAT-F11 | Volver a la conversación en el mismo navegador o con el enlace del correo | hecho | común |
| CHAT-F12 | Demasiados mensajes seguidos | hecho | común |
| CHAT-F13 | El chat cerrado para los clientes | hecho | común |
| CHAT-F14 | Enterarse: la campana, el sonido y el aviso de la app | hecho | común |
| CHAT-F15 | El correo al equipo si nadie lee en 5 minutos | hecho | común |
| CHAT-F16 | Unir la conversación a la ficha por el correo | hecho | común |
| CHAT-F17 | Borrar los datos de un cliente borra sus conversaciones | hecho | común |
| CHAT-F18 | Darse de baja de los correos y volver a pedirlos | hecho | común |
| CHAT-F19 | Como mucho 3 mensajes seguidos del negocio | hecho | común |
| CHAT-F20 | Abrir el chat en una ventana desde la web | hecho | común |
| CHAT-F21 | Abrir el chat desde la barra superior del Hub | hecho | común |
| CHAT-F22 | Bloquear y desbloquear a un visitante | hecho | común |
| CHAT-F23 | Las conversaciones se borran a los 365 días de su último mensaje | hecho | común |
| CHAT-F24 | El cliente oye cada respuesta con el chat abierto | hecho | común |

### CHAT-F01 Encender el Chat y abrirlo o cerrarlo a los clientes
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Apps → Añadir apps**, enciende **Chat** (enciende también Clientes si no lo estaba). Desde ese momento el chat
   está abierto a los clientes, sin nada más que configurar.
2. Abre **Chat → Ajustes**: en **Página del chat**, el interruptor **Abierta a los clientes** está encendido, con el
   enlace y el QR de la página.
3. Para cerrarlo, apaga el interruptor y pulsa **Guardar**: «Ajustes guardados.». La página del chat deja de dejar
   escribir y la web deja de enseñar el botón del chat.
4. Para abrirlo otra vez, enciende el interruptor y pulsa **Guardar**.
5. Por el asistente («cierra el chat de la web a los clientes»), la tarjeta dice si queda abierta a los clientes, y el
   cambio se guarda con tu sí.
Entra: el interruptor de la página del chat.
Sale: los ajustes guardados; aviso `chat.settings.updated`. Las conversaciones no cambian: el equipo las sigue viendo y
contestando con el chat cerrado.
Si falla: si no se puede guardar, el motivo encima de **Guardar**, con lo cambiado conservado.
Implicados: CHAT-F05, CHAT-F13

### CHAT-F02 Ver las conversaciones
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. Abre **Chat → Conversaciones**: la lista de las conversaciones con los clientes, la del mensaje más reciente arriba,
   con el cliente (el nombre de su ficha de Clientes o, sin ficha, su correo), el principio del último mensaje, su hora,
   si está abierta o cerrada y si tiene algo sin leer.
2. Busca por el correo o el nombre del cliente, o abre **Filtros**, elige **Estado** o **Sin leer** y pulsa
   **Aplicar**.
3. Al llegar un mensaje, su conversación sube arriba sola, con la marca de sin leer.
4. Por el asistente («enséñame las conversaciones del chat de la web»), la respuesta dice con quién es cada una, lo
   último que se escribió y cuáles están sin leer o cerradas.
Entra: la búsqueda y los filtros. Quien no ve el contacto de los clientes ve la lista sin el correo de nadie
(BASE-F119).
Sale: nada cambia.
Si falla: el motivo con **Reintentar**.
Implicados: BASE-F119

### CHAT-F03 Abrir una conversación, que queda leída para todo el equipo
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. En la lista, toca una conversación: se abre su ventana encima de la lista, con el cliente, su correo, su ficha de
   Clientes (con el enlace a ella) si está unida, su estado, si el cliente recibe los correos de las respuestas y el
   hilo, del mensaje más antiguo al más nuevo.
2. Los mensajes del cliente van a la izquierda y los del equipo a la derecha, con el nombre de quien contestó y la hora
   de cada uno, separados por días («Hoy», «Ayer» o la fecha), en el reloj del negocio como en la lista; las fotos
   se ven en su sitio y los demás archivos son un enlace con su nombre y su tamaño. **Ver anteriores** trae los más
   antiguos. Al tocar una foto, un PDF o un texto se abre en el visor de Archivos, encima de la conversación, con su
   nombre arriba, **Descargar**, que lo guarda con ese nombre, y **Cerrar**; cualquier otro archivo se descarga con su
   nombre. En la app instalada, el botón Atrás del dispositivo cierra el visor y deja la conversación.
3. Al abrirla, la marca de sin leer se va para todo el equipo, la campana baja en todas las pantallas y ya no sale el
   correo al equipo por esa conversación.
4. **Cerrar** la ventana vuelve a la lista.
5. Por el asistente, pide lo que ha escrito el cliente («¿qué ha escrito Raúl en el chat de la web?») o un archivo que
   mandó, que sale debajo de la respuesta para descargarlo. Que el asistente la lea no la da por leída: pídeselo
   («marca como leído el chat de la web de Raúl») y confirma su tarjeta.
Entra: la conversación elegida. Quien no ve el contacto de los clientes la lee sin ver el correo del cliente
(BASE-F119).
Sale: la conversación leída para todo el equipo; aviso `chat.conversation.read`.
Si falla: el motivo dentro de la ventana; la lista sigue disponible. Una conversación que ya no existe (se borraron los
datos del cliente) dice «Esta conversación ya no existe.». Una foto que no se puede descargar dice el motivo en un aviso.
Implicados: CHAT-F14, CHAT-F15, CHAT-F18, BASE-F74, BASE-F119

### CHAT-F04 Compartir la página: el enlace y el QR
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Página del chat**, pulsa **Copiar enlace**: «Enlace copiado».
2. **Código QR de la página del chat** (el icono del QR, junto al título) abre la ventana de la tarjeta de un QR con la
   tarjeta «Escanea para escribirnos», el QR y el nombre del negocio («Chat» si el negocio aún no
   tiene nombre): **Descargar PDF** la baja en PDF, **Imprimir en A4** la imprime en la
   impresora del aparato e **Imprimir en la impresora de tiques** la saca por la impresora de tiques del negocio, para
   el mostrador, la mesa o el escaparate.
3. Al pie de la ventana, además, **Copiar enlace** y el QR en **PNG** o **SVG**, para ponerlo donde quieras.
4. Quien escanea el QR o abre el enlace llega a la página del chat y escribe con su correo; si ese correo ya tiene
   conversación, la sigue con el enlace que le llega a ese correo.
5. Por el asistente («dame el código QR del chat de la web»), el QR sale debajo de la respuesta, en PNG o en SVG,
   para descargarlo; también te dice el enlace.
Entra: la dirección de la página del chat, que no cambia, y el nombre del negocio.
Sale: la tarjeta del QR, impresa o en PDF («QR de la página del chat.pdf»), o su imagen («qr-chat-<negocio>.png» o
«.svg», «chat-qr-…» en inglés). Nada más cambia en el Hub.
Si falla: si el aparato no deja copiar, «No se pudo copiar el enlace: selecciónalo y cópialo a mano.» (en la ventana,
«No se pudo copiar el enlace.»); si la imagen no llega, «No se ha podido descargar el QR.»; lo que falla al imprimir o
al bajar el PDF lo dice la ventana con su motivo.
Implicados: CHAT-F06, CHAT-F11, BASE-F141

### CHAT-F05 Enseñar u ocultar el botón en la web
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Botón del chat en la web**, mueve el interruptor («Visible» u «Oculto»; de entrada, oculto) y pulsa
   **Guardar**.
2. En la página web publicada del negocio, visible y con el chat abierto, sale abajo a la derecha un botón redondo con el
   icono del chat, sin texto (con el nombre del negocio en su etiqueta y su título), que abre la página del chat en una
   ventana encima de la web; la barra y el pie de la web llevan «Chat», que abre la misma ventana.
3. Oculto, con el chat cerrado o con el Chat apagado, la web no enseña ni el botón ni «Chat».
4. Por el asistente («pon el botón del chat en la web»), la tarjeta dice cómo queda el botón, y se guarda con tu sí.
Entra: la web publicada (Página web) y si el chat está abierto.
Sale: el ajuste guardado; aviso `chat.settings.updated`. La web lo enseña u oculta en menos de un minuto.
Si falla: sin web publicada no hay dónde enseñarlo: el interruptor se guarda igual y vale cuando se publique.
Implicados: CHAT-F20, WEBSITE-F10

### CHAT-F06 Empezar a chatear con el correo, sin confirmarlo
Estado: hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. El cliente abre la página del chat: con el botón de la web, escaneando el QR o con su enlace.
2. Sin ninguna conversación en ese navegador, sale la conversación vacía, «¿En qué podemos ayudarte?», con **Correo
   electrónico** encima del cuadro para escribir y, debajo, el aviso de quién usa sus datos, con el enlace a la
   política de privacidad.
3. Escribe su correo y su mensaje (y, si quiere, adjunta fotos o archivos) y pulsa **Enviar**: su mensaje aparece a la
   derecha y llega al negocio al momento, sin confirmar el correo.
4. En **Chat → Conversaciones** aparece una conversación nueva, abierta y sin leer, con su correo, o con el nombre de
   su ficha de Clientes si ese correo es el de una sola ficha.
5. El navegador recuerda la conversación: al volver a la página la ve, hasta que alguien la abre con el enlace del
   correo o escribe con ese correo sin el enlace.
6. Si ese correo ya tiene una conversación con el negocio, el mensaje entra en ella y le llega al negocio igual, pero la
   página no la enseña ni guarda su enlace: encima del correo dice «Mensaje enviado. Te hemos enviado a ana@ejemplo.com
   el enlace para seguir esta conversación.», con su correo, y el enlace le llega a ese correo.
Entra: el correo, el texto y los archivos del cliente; el idioma de su navegador.
Sale: la conversación con su primer mensaje y su llave provisional, que guarda el navegador (el enlace del correo solo
sale en los correos); avisos `chat.conversation.started` y `chat.message.received`. La campana, el sonido y el aviso de
la app (CHAT-F14). Con un correo que ya tenía conversación, el mensaje en ella, el aviso `chat.message.received` y el
correo con su enlace, sin llave para el navegador, y la llave provisional del navegador que la empezó ya no la abre.
Si falla: un correo vacío dice «Escribe tu correo.» y uno que no es una dirección, «Escribe una dirección de correo
válida.», debajo de su campo, con lo escrito conservado. Si el mensaje no sale, encima del cuadro «No se ha podido
enviar el mensaje. Lo que has escrito sigue aquí: inténtalo de nuevo.», con el texto y los archivos conservados;
repetir no lo duplica, y si antes cambias el texto o los archivos, sale como un mensaje nuevo. Si la comprobación
invisible de reCAPTCHA no ve a una persona, encima del cuadro «No hemos podido
comprobar que eres una persona. Vuelve a intentarlo.», con lo escrito conservado; si Google no contesta, el mensaje
sale igual. Demasiados mensajes seguidos o el chat cerrado lo dicen encima del cuadro.
Implicados: CHAT-F11, CHAT-F12, CHAT-F13, CHAT-F14, CHAT-F16

### CHAT-F07 Escribir y mandar fotos o archivos
Estado: hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. En su conversación, el cliente escribe y, si quiere, pulsa **Adjuntar** y elige fotos o archivos (hasta 5 y 20 MB
   por mensaje): se ven antes de enviar y se quitan de uno en uno.
2. Pulsa **Enviar** (en el ordenador, también Intro): el mensaje aparece a la derecha, con sus fotos en su sitio y sus
   archivos como enlace con su nombre y su tamaño.
3. En **Chat → Conversaciones**, la conversación sube arriba con la marca de sin leer y, si estaba cerrada, vuelve a
   **Abierta**; el equipo puede volver a mandar hasta 3 mensajes seguidos.
4. Al tocar una foto o un archivo, se abre o se descarga.
Entra: el texto y los archivos; la llave de su conversación.
Sale: el mensaje en la conversación, con sus archivos en el espacio de ficheros del negocio; aviso
`chat.message.received`.
Si falla: más de 5 archivos o de 20 MB lo dice al elegirlos. Si el plan del negocio no tiene espacio para más archivos,
encima del cuadro «No se pueden recibir archivos en este chat ahora mismo. Manda el mensaje sin ellos.», con lo escrito
conservado. Si el mensaje no sale, como al empezar a chatear.
Implicados: CHAT-F06, CHAT-F09, CHAT-F14, CHAT-F19

### CHAT-F08 Contestar desde el Hub
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones, Página del chat
Pasos:
1. En la ventana de la conversación, escribe en «Escribe un mensaje…» y, si quieres, pulsa **Adjuntar** y elige fotos
   o archivos (hasta 5 y 20 MB por mensaje).
2. Pulsa **Enviar** (en el ordenador, también Intro): la respuesta aparece a la derecha, con tu nombre.
3. Con la página del chat abierta, la respuesta le aparece al cliente a la izquierda en unos segundos, con el nombre de
   quien contesta, y su navegador suena.
4. Al momento le llega también por correo, con el enlace para seguir la conversación, salvo que se haya dado de baja de
   los correos de esa conversación.
5. Lo escrito y no enviado sigue en su conversación mientras estás en **Conversaciones**: cerrar la ventana (con su
   botón o con el Atrás del navegador) o abrir otra conversación no lo borra, y al volver está ahí, con sus archivos.
   Salir de **Conversaciones** con algo a medias, en la conversación que sea, pregunta «¿Descartar los cambios?», con
   **Seguir editando** y **Descartar cambios**; al recargar o cerrar la pestaña pregunta el navegador. El Hub no guarda
   borradores.
6. Por el asistente («contesta a Raúl por el chat de la web: abrimos a las nueve»), la tarjeta dice a quién va, el texto
   entero y el nombre de los archivos que le hayas adjuntado al asistente. Sale cuando escribes la palabra que pide y
   aceptas, firmada con tu nombre. Si el nombre vale para varias conversaciones o para ninguna, pregunta cuál.
Entra: el texto y los archivos de la respuesta.
Sale: la respuesta en la conversación, firmada con el nombre de quien contesta, y sus archivos en el espacio de ficheros
del negocio; aviso `chat.message.sent`. El correo al cliente (CHAT-F10).
Si falla: si no sale, el motivo encima del cuadro, con lo escrito y sus archivos conservados; repetir no la duplica,
tampoco tras cerrar la ventana y volver a abrirla, y si antes cambias el texto o los archivos, sale como una respuesta
nueva. Sin espacio en el plan para sus archivos, «No queda espacio para ese archivo: tu plan incluye …». Con 3 mensajes seguidos
del equipo sin que el cliente haya contestado, no sale hasta que el cliente vuelva a escribir, y el asistente te lo
dice sin enseñar la tarjeta.
Implicados: CHAT-F10, CHAT-F19, CHAT-F24

### CHAT-F09 Cerrar y reabrir una conversación
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. En la ventana de la conversación, pulsa **Cerrada** (resuelta) o **Abierta**.
2. La lista lo enseña al momento en todas las pantallas.
3. Si el cliente vuelve a escribir, la conversación vuelve a **Abierta** sola.
4. Por el asistente («cierra el chat de la web de Raúl»), la tarjeta dice de quién es y cómo queda; se hace cuando
   escribes la palabra que pide y aceptas.
Entra: el estado elegido.
Sale: aviso `chat.conversation.status_changed`. El cliente no ve el estado y puede seguir escribiendo.
Si falla: el motivo dentro de la ventana; el estado no cambia.
Implicados: CHAT-F07

### CHAT-F10 El cliente recibe por correo cada respuesta
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se ve en el correo del cliente)
Pasos:
1. Alguien del equipo contesta en una conversación.
2. Al momento le llega al cliente un correo desde el correo de ERPlora (noreply@erplora.com), con el nombre del
   negocio, la respuesta (quién la escribió, cuándo y su texto) y **Seguir en el chat**, que abre esa conversación en la
   página del chat, en cualquier dispositivo.
   Mientras el cliente no haya abierto nunca el enlace de su conversación desde uno de sus correos, el correo no lleva
   la respuesta: solo «<negocio> te ha contestado en el chat» y el enlace para leerla en el chat. Desde que lo abre, los
   correos llevan la respuesta. Ni el navegador que empezó la conversación ni escribir con el correo sin el enlace
   confirman nada: cualquiera puede escribir cualquier correo en la página.
3. Cada respuesta lleva su correo, aunque el cliente tenga la página abierta; como el equipo no manda más de 3
   mensajes seguidos, le llegan como mucho 3 correos seguidos.
4. El correo dice que se contesta en el chat: responder a ese correo no llega a nadie. Al pie lleva «Dejar de recibir
   estos correos».
5. Si el cliente se ha dado de baja de los correos de esa conversación, no sale ninguno.
6. Si alguien escribe sin el enlace con el correo de la conversación, a ese correo le llega su enlace (CHAT-F11), con
   «Dejar de recibir estos correos», como mucho uno por hora.
Entra: la respuesta del equipo, o el mensaje escrito sin el enlace, si el cliente quiere los correos de esa
conversación y si ya abrió su enlace.
Sale: el correo, en el idioma de la conversación; la conversación no cambia.
Si falla: si el correo no sale, se vuelve a intentar al minuto siguiente y después cada vez más espaciado (2, 4, 8…
minutos), hasta 8 intentos en unas dos horas, sin repetir lo que ya salió; a una dirección que no admite correo no se le
vuelve a intentar.
Implicados: CHAT-F06, CHAT-F08, CHAT-F11, CHAT-F18

### CHAT-F11 Volver a la conversación en el mismo navegador o con el enlace del correo
Estado: hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. El cliente vuelve a la página del chat en el mismo navegador: se abre su conversación, con lo que el equipo contestó
   mientras tanto.
2. Desde otro dispositivo, o si su navegador la ha olvidado, toca **Seguir en el chat** en cualquier correo con una
   respuesta: se abre esa conversación, y ese navegador la recuerda desde entonces.
3. Si en otro navegador, sin el enlace, escribe con su correo, el mensaje entra en su conversación, pero la página no la
   enseña: dice «Mensaje enviado. Te hemos enviado a ana@ejemplo.com el enlace para seguir esta conversación.», con su
   correo, y a ese correo le llega «Tu conversación con» y el nombre del negocio, con el enlace, como mucho uno por hora.
   Con ese enlace se abre la
   conversación entera, con ese mensaje. Quien escribe con un correo que no es el suyo no ve nada de la conversación.
4. Abrir el enlace del correo confirma ese correo: desde entonces los correos de las respuestas llevan su texto
   también si ese navegador ya recordaba la conversación. Abrirlo, o escribir con el correo sin el enlace
   (paso 3), hace que el navegador que empezó la conversación sin el enlace deje de verla en unos segundos, con lo que
   se escribió después, y su página vuelve al principio con «El enlace para seguir esta conversación está en tu
   correo.». Si es el mismo navegador el que abre el enlace, sigue en la conversación sin notar nada.
5. El enlace es siempre el mismo para ese correo, también si su conversación se borró y vuelve a escribir: entonces
   abre la nueva.
Entra: la llave que guarda el navegador o la del enlace; o su correo sin el enlace.
Sale: la conversación, para leer y seguir escribiendo; con su correo sin el enlace, el mensaje en ella y el correo con
el enlace. Con el enlace o con el correo sin él, la llave provisional del navegador que la empezó ya no la abre.
Si falla: un enlace que ya no abre nada (se borraron los datos del cliente) dice «Este enlace ya no abre ninguna
conversación. Puedes empezar otra.», con lo necesario para empezar otra, también en el navegador que ya seguía esa
conversación, que la olvida; el que tenía otra la sigue recordando. Si la conversación no se puede cargar, el motivo
con **Reintentar**, y se puede seguir escribiendo.
Implicados: CHAT-F06, CHAT-F10, CHAT-F17, CHAT-F23

### CHAT-F12 Demasiados mensajes seguidos
Estado: hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. Desde una misma conexión se envían muchos mensajes seguidos, o se empiezan muchas conversaciones en una hora.
2. El siguiente no sale: encima del cuadro, «Has enviado muchos mensajes seguidos. Espera unos minutos y vuelve a
   intentarlo.», con lo escrito y sus archivos conservados.
3. Si el negocio recibe en una hora muchos más mensajes de los normales, de cualquier cliente, encima del cuadro sale
   el nombre del negocio con «… está recibiendo muchos mensajes ahora mismo. Inténtalo de nuevo en unos minutos.».
4. Pasados unos minutos, el mismo mensaje sale con **Enviar**.
Entra: la conexión del cliente (una huella de su dirección de red, nunca la dirección) y los mensajes del negocio.
Sale: nada entra en la conversación mientras dura el límite.
Si falla: —
Implicados: CHAT-F06, CHAT-F07

### CHAT-F13 El chat cerrado para los clientes
Estado: hecho
Vertical: común
Actor: cliente; propietario, administrador
Pantalla: Página del chat, Ajustes
Pasos:
1. Con el chat cerrado en sus ajustes, la página del chat enseña el logo y el nombre del negocio y que su chat no está
   disponible, con **Ir a la web** si la página web está publicada; no enseña conversaciones ni deja escribir.
2. La web deja de enseñar el botón del chat.
3. El equipo sigue viendo y contestando las conversaciones que ya había; al cliente le llegan sus respuestas por correo.
4. El enlace «Dejar de recibir estos correos» de esos correos sigue funcionando: bajo el aviso del chat cerrado, la
   página pregunta y da de baja como con el chat abierto, sin enseñar la conversación.
5. Al abrirlo otra vez, la página vuelve a dejar escribir y el botón vuelve a la web.
Entra: el interruptor de la página del chat.
Sale: la página cerrada. Con la app desactivada en **Apps**, la página no existe, como las demás páginas públicas de una
app apagada.
Si falla: un mensaje que salía mientras se cerraba no se guarda, y la página pasa a decir que el chat no está
disponible. Un enlace de baja que ya no abre nada lo dice bajo el aviso; si su conversación no se puede leer, el motivo
con **Reintentar**.
Implicados: CHAT-F01, CHAT-F05, CHAT-F10, CHAT-F18

### CHAT-F14 Enterarse: la campana, el sonido y el aviso de la app
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. Al llegar un mensaje de un cliente, la campana del Hub cuenta las conversaciones con algo sin leer («2 conversaciones
   del chat sin leer») y llega una tarjeta con el aviso; su botón **Leer las conversaciones**, en la tarjeta y en la
   campana, abre la ventana del chat de la barra superior encima de la pantalla en la que estás.
2. Cada Hub abierto suena con el timbre de la pantalla de Cocina. El navegador solo deja sonar a una página que alguien
   ha tocado desde que se abrió: hasta ese primer toque o tecla, el sonido espera.
3. En la app de ERPlora instalada, en el ordenador y en Android, sale un aviso del sistema mientras está abierta, con
   quién escribió y lo que escribió; al tocarlo se abre esa conversación en la misma ventana, encima de la pantalla en la
   que estés.
4. En cuanto alguien abre la conversación, la campana baja en todas las pantallas. Al cerrar la ventana sigues en la
   pantalla en la que estabas, con lo que tenías a medias: en la caja, la cuenta y su total siguen ahí.
5. Por el asistente («¿tengo mensajes en el chat de la web?»), la respuesta dice cuántas conversaciones están sin leer,
   de quién son y lo último que han escrito.
Entra: los mensajes de los clientes.
Sale: el contador de la campana y los avisos del dispositivo; nada cambia.
Si falla: sin conexión, la campana y los avisos se ponen al día al volver; un sonido perdido mientras tanto no se repite.
Implicados: CHAT-F03, CHAT-F06, CHAT-F07, CHAT-F21, la campana de la barra superior, los avisos de la app instalada

### CHAT-F15 El correo al equipo si nadie lee en 5 minutos
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se ve en el correo de cada persona del equipo)
Pasos:
1. Un mensaje de un cliente lleva 5 minutos sin que nadie del equipo haya abierto su conversación.
2. A cada persona con el permiso del Chat que tiene correo le llega uno desde el correo de ERPlora (noreply@erplora.com),
   con quién escribió, lo que escribió y el enlace a la conversación en el Hub.
3. Sale uno por conversación y persona, y no se repite hasta que alguien la abre y llega otro mensaje sin leer.
4. Si alguien abre la conversación antes de los 5 minutos, no sale.
Entra: los mensajes sin leer y el equipo con el permiso del Chat.
Sale: el correo, en el idioma de cada persona; la conversación no cambia. Quien no ve el contacto de los clientes recibe
el correo sin el del cliente (BASE-F119).
Si falla: si el correo no sale, se vuelve a intentar al minuto siguiente; a quien ya le llegó no se le repite.
Implicados: CHAT-F03, CHAT-F14, BASE-F119

### CHAT-F16 Unir la conversación a la ficha por el correo
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se ve en Conversaciones)
Pasos:
1. Al empezar una conversación, se une a la ficha de Clientes con el correo que dio el cliente, sin distinguir
   mayúsculas, si hay una sola ficha viva con ese correo: la lista la nombra por la ficha y la ventana enlaza a ella.
2. Si no hay ninguna ficha con ese correo, o hay varias, la conversación queda sin ficha y no se crea ninguna.
3. Una ficha creada, corregida o recuperada después se une a las conversaciones de su correo que no tienen ficha.
4. Al unir dos fichas del mismo cliente, sus conversaciones pasan a la que se queda; al eliminar una ficha, sus
   conversaciones quedan sin ficha y otra ficha viva con ese correo las puede reclamar.
Entra: el correo de cada conversación y las fichas de Clientes, con sus avisos.
Sale: la conversación unida a su ficha, o sin ella; aviso `chat.conversation.customer_linked`.
Si falla: el aviso de Clientes se vuelve a intentar; repetirlo no cambia nada.
Implicados: CUSTOMER-F01, CUSTOMER-F04, CUSTOMER-F07, CUSTOMER-F13, CUSTOMER-F33

### CHAT-F17 Borrar los datos de un cliente borra sus conversaciones
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se borra desde la ficha, en Clientes)
Pasos:
1. En Clientes se borran los datos personales de una ficha.
2. Todas las conversaciones del chat unidas a esa ficha se borran, con sus mensajes y sus archivos, y salen de la lista.
   Si su correo estaba bloqueado, el bloqueo también se quita.
3. Si el cliente vuelve a escribir, empieza una conversación nueva, que abre el mismo enlace de sus correos.
Entra: el aviso `customer.customer.erased`.
Sale: las conversaciones, sus mensajes y sus archivos, borrados; aviso `chat.conversation.erased` por cada una.
Si falla: el aviso se vuelve a intentar; repetirlo no cambia nada.
Implicados: CUSTOMER-F16

### CHAT-F18 Darse de baja de los correos y volver a pedirlos
Estado: hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. En un correo con una respuesta, el cliente toca «Dejar de recibir estos correos»: se abre la página del chat con su
   conversación y la pregunta «¿Dejar de recibir correos de esta conversación?».
2. Pulsa **Dejar de recibirlos**: bajo la conversación, «No recibes correos de esta conversación.», con **Volver a
   recibirlos**. Desde entonces no le llega ningún correo de esa conversación, que sigue funcionando en la página.
3. Abrir el enlace no da de baja por sí solo: si pulsa **Cancelar** o cierra la página, todo sigue igual.
4. Solo se da de baja, o se vuelven a pedir, con el enlace de un correo: el navegador que empezó la conversación sin
   el enlace no ve ni puede cambiar si salen, así que nadie que escriba con un correo ajeno impide que a ese correo le
   lleguen el enlace y las respuestas.
5. En el Hub, la conversación dice «No recibe correos de esta conversación» bajo su correo.
6. Para volver a pedirlos, pulsa **Volver a recibirlos**: le llega el correo de la siguiente respuesta, no los de
   mientras tanto.
7. Con el chat cerrado el enlace funciona igual: la página dice que el chat no está disponible, no enseña la
   conversación y, debajo, pregunta y da de baja.
Entra: la llave del enlace de los correos de la conversación y lo que elige el cliente.
Sale: la conversación con sus correos o sin ellos; con la baja puesta tampoco sale el correo con su enlace (CHAT-F11).
Si falla: si no se puede guardar, el motivo encima de la pregunta o del estado, sin cambiar nada, y se puede repetir.
Un enlace que ya no abre nada, como al volver a la conversación.
Implicados: CHAT-F03, CHAT-F10, CHAT-F11, CHAT-F13

### CHAT-F19 Como mucho 3 mensajes seguidos del negocio
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. En la ventana de la conversación, encima del cuadro de escribir, sale cuántos mensajes puede mandar todavía el
   equipo hasta que el cliente conteste: 3 después de cada mensaje del cliente, y uno menos con cada respuesta, la
   mande quien la mande.
2. Con 3 mensajes seguidos del equipo, encima del cuadro: «El equipo ha mandado 3 mensajes seguidos. Podrás escribir de
   nuevo cuando el cliente conteste.», y **Enviar** no se puede pulsar.
3. Cuando el cliente vuelve a escribir, la cuenta empieza de cero y se puede contestar otra vez.
Entra: los mensajes de la conversación.
Sale: nada cambia mientras no queda ninguno: el cuarto mensaje no se guarda ni manda correo.
Si falla: si otra persona del equipo manda el tercero mientras tú escribes, el tuyo no sale: encima del cuadro, el
motivo, con lo escrito y sus archivos conservados.
Implicados: CHAT-F07, CHAT-F08, CHAT-F10

### CHAT-F20 Abrir el chat en una ventana desde la web
Estado: hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. En la página web publicada del negocio, en su dirección de erplora.com, con el botón del chat visible y el chat
   abierto, el visitante toca el botón redondo del chat de abajo a la derecha, o «Chat» en la barra o en el pie.
2. El chat se abre en una ventana encima de la web, sin salir de ella: una sola tarjeta, la misma página del chat, con
   los colores, las letras y las esquinas redondeadas de la web y sin su barra ni su pie; en su cabecera, en una fila,
   el nombre de la web, «Chat» y el botón de cerrar, sin la flecha para volver a la web. En el teléfono, la ventana
   ocupa la pantalla.
3. Escribe y sigue la conversación como en la página del chat; al cerrar la ventana, con su botón, con **Esc** o
   con el Atrás del navegador, sigue en la web, en el mismo sitio de la página y con el teclado en el botón que la abrió, y al abrirla otra vez, su
   conversación sigue ahí.
4. El chat se carga al acercar el puntero al botón o a «Chat», al tocarlos o al llegar a ellos con el teclado, para que
   esté listo al abrir la ventana; una visita que no se acerca no lo carga.
5. En el dominio propio del negocio no hay ventana: el botón y «Chat» llevan a la página del chat, en la dirección del
   negocio en erplora.com, con el aspecto de la web, cuya flecha vuelve a la web del
   dominio propio.
Entra: la web publicada, el botón visible y el chat abierto.
Sale: lo mismo que en la página del chat.
Si falla: dentro de la ventana, los mismos avisos que en la página del chat; si la página del chat tarda o no contesta,
la ventana lleva su propio botón de cerrar y **Esc** la cierra; con el botón oculto o el chat cerrado, la web no lleva
ni el botón ni «Chat».
Implicados: CHAT-F05, CHAT-F06, CHAT-F24, WEBSITE-F10

### CHAT-F21 Abrir el chat desde la barra superior del Hub
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones (desde el botón de la barra superior, la campana o el aviso de la app, en cualquier pantalla)
Pasos:
1. Con el Chat encendido, en cualquier pantalla del Hub, toca el botón del chat de la barra superior, solo con su icono;
   en una pantalla estrecha está en el menú «⋮» de la barra, como **Chat**. La campana y el aviso de la app abren la
   misma ventana.
2. Se abre una ventana con las conversaciones, la del mensaje más reciente arriba con su marca de sin leer.
3. Toca una: su hilo, con sus archivos y **Abierta / Cerrada**; contesta como en la pantalla del Chat, y **Atrás**
   vuelve a la lista. Lo escrito y no enviado sigue en su conversación mientras el Hub está abierto: **Atrás**, cerrar
   la ventana o ir a otra pantalla no lo borra, y al recargar o cerrar la pestaña con algo a medias pregunta el
   navegador.
4. Al cerrar la ventana, o con el Atrás del navegador, sigues en la pantalla en la que estabas, con lo que tenías a
   medias (la cuenta de la caja incluida).
Entra: el permiso del Chat.
Sale: lo mismo que en la pantalla del Chat: abrir una conversación la da por leída y contestar manda la respuesta.
Si falla: si las conversaciones no cargan, el motivo con **Reintentar** dentro de la ventana; un mensaje que no sale, el
motivo encima del cuadro, con lo escrito conservado. Sin el permiso del Chat o con la app apagada, el botón no sale.
Implicados: CHAT-F02, CHAT-F03, CHAT-F08, CHAT-F09

### CHAT-F22 Bloquear y desbloquear a un visitante
Estado: hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. En la ventana de la conversación, abre el menú «⋮», pulsa **Bloquear** y confírmalo en «¿Bloquear a este
   visitante?»: «Bloqueado» sale junto a su correo y en su fila de la lista.
2. Desde entonces, ni esa conversación ni nadie que dé ese correo, con mayúsculas o sin ellas, puede escribir: en la
   página del chat, **Enviar** no se puede pulsar y encima del cuadro dice «No puedes escribir en este chat.», con lo
   escrito conservado; quien escribe con ese correo desde otro navegador lo ve debajo del campo del correo.
3. La conversación sigue en la lista, con lo que se escribió, y el equipo puede seguir contestándola.
4. Para desbloquearlo, abre el menú «⋮» de la misma conversación y pulsa **Desbloquear**: vuelve a poder escribir.
5. Borrar los datos del cliente en Clientes quita también su bloqueo.
6. Por el asistente («bloquea a Raúl en el chat de la web», «desbloquea a Raúl en el chat de la web»), la tarjeta dice
   de quién es la conversación; se hace cuando escribes la palabra que pide y aceptas.
Entra: la conversación y su correo.
Sale: el correo bloqueado, con quién lo bloqueó y cuándo, o desbloqueado; aviso `chat.conversation.blocked` o
`chat.conversation.unblocked`. Bloquearlo otra vez no cambia nada.
Si falla: el motivo dentro de la ventana; nada cambia.
Implicados: CHAT-F06, CHAT-F07, CHAT-F17

### CHAT-F23 Las conversaciones se borran a los 365 días de su último mensaje
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se ve en Conversaciones)
Pasos:
1. Una vez al día se borran las conversaciones cuyo último mensaje cumplió 365 días, con sus mensajes y sus archivos,
   sin mandar la transcripción a nadie. Si su correo estaba bloqueado, el bloqueo también se quita.
2. Salen de la lista, y el enlace de sus correos ya no abre nada hasta que ese correo vuelve a escribir.
3. Si el cliente vuelve a escribir, empieza una conversación nueva.
Entra: la fecha del último mensaje de cada conversación.
Sale: las conversaciones, sus mensajes y sus archivos, borrados; aviso `chat.conversation.erased` por cada una.
Si falla: lo que no se pudo borrar se borra en la siguiente vuelta.
Implicados: CHAT-F11, CHAT-F22

### CHAT-F24 El cliente oye cada respuesta con el chat abierto
Estado: hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. Con la página del chat abierta, o la ventana del chat de la web, cada respuesta nueva del equipo suena una vez, con
   el timbre de la pantalla de Cocina, también con la pestaña en segundo plano.
2. No suenan sus propios mensajes, ni lo que ya había al abrir la conversación o al volver a ella, ni los que trae
   **Ver mensajes anteriores**.
3. Con la ventana del chat de la web cerrada no suena nada, y lo que llegó mientras tanto no suena al abrirla.
4. El navegador solo deja sonar a una página que la persona ha tocado desde que se abrió: hasta ese primer toque o
   tecla, el sonido espera. En la web, el toque que abre la ventana basta.
Entra: las respuestas del equipo.
Sale: el sonido; nada cambia.
Si falla: tras un corte de conexión, lo que llegó mientras tanto suena una sola vez al volver. En un navegador sin
sonido no suena nada, sin ningún aviso.
Implicados: CHAT-F08, CHAT-F14, CHAT-F20

## Servicios: lo que entra y lo que sale

El asistente hace lo mismo que el equipo en sus pantallas, con los permisos de quien se lo pide. Una conversación se dice
por el nombre de la ficha del cliente o por su correo, enteros o en parte: si vale para varias, dice cuáles y pregunta.
La página del chat llama a sus propias operaciones por la puerta pública del Hub, sin sesión, y solo a esas; ninguna es
del asistente.

El correo del cliente solo sale a quien ve el contacto de los clientes (BASE-F119): a cualquier otro le llega vacío, la
lista nombra una conversación sin ficha por el correo enmascarado («a•••@gmail.com») y la búsqueda solo mira los
nombres de las fichas. El asistente oye lo mismo que ve en pantalla quien le pregunta, y sus tarjetas nombran la
conversación como la lista.

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué devuelve | Flujos |
|---|---|---|
| `chat.settings.get` | Si el chat está abierto a los clientes, la dirección de su página y si la web enseña el botón | F01, F04, F05 |
| `chat.page.cards` | La tarjeta del QR de la página del chat, «Escanea para escribirnos» con el nombre del negocio y su dirección, que la ventana común del QR enseña, baja en PDF y saca por la impresora de tiques | BASE-F141 |
| `chat.page.qr` | El QR de la página del chat como imagen, PNG o SVG | F04 |
| `chat.conversation.list` | Las conversaciones, la del mensaje más reciente arriba, con búsqueda por correo o nombre de la ficha y filtros de estado y sin leer, y si el cliente de cada una está bloqueado | F02, F21, F22 |
| `chat.conversation.get` | Una conversación: el cliente, su correo, la ficha unida, el estado, si tiene algo sin leer, si el cliente recibe los correos, si está bloqueado, y cuántos mensajes le quedan al equipo hasta que el cliente conteste | F03, F09, F18, F19, F21, F22 |
| `chat.message.check` | Si la respuesta se puede mandar: que su conversación existe y que el equipo no lleva ya 3 seguidas. La usa la tarjeta del asistente antes de salir; no tiene ruta | F08, F19 |
| `chat.message.list` | Los mensajes de una conversación por páginas, del más nuevo hacia atrás, con quién los escribió y sus archivos | F03, F08, F21 |
| `chat.attachment.get` | Un archivo de un mensaje, para abrirlo o descargarlo | F03 |
| `chat.conversation.count_unread` | Cuántas conversaciones tienen algo sin leer: lo cuenta la campana | F14 |
| `chat.conversation.notices` | Las conversaciones con algo sin leer, de la más reciente a la más antigua, con quién escribió, lo último que escribió y cuándo: el aviso del dispositivo y el sonido | F14 |
| `chat.public.page` | Para la página y para la web: el nombre y el logo del negocio, si está abierta, si la web enseña el botón, el enlace de la política de privacidad y la dirección de la web publicada | F05, F06, F13, F20 |
| `chat.public.messages` | Los mensajes de la conversación de una llave, por páginas, con sus archivos, si el cliente recibe sus correos y si el negocio la bloqueó | F07, F08, F11, F13, F18, F20, F22, F24 |
| `chat.public.attachment` | Un archivo de la conversación de una llave | F07, F08 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Flujos |
|---|---|---|
| `chat.settings.update` | Abre o cierra el chat a los clientes y decide si la web enseña el botón | F01, F05, F13 |
| `chat.message.send` | Guarda una respuesta del equipo con su texto y sus archivos, firmada con el nombre de quien contesta, y tras guardarla manda su correo al cliente si lo quiere; rechaza la cuarta seguida sin que el cliente haya contestado; pide una clave por mensaje, y repetir no la duplica; rechaza la misma clave con otro texto u otros archivos | F08, F10, F19, F21 |
| `chat.conversation.read` | Da la conversación por leída para todo el equipo y deja sin salir el correo al equipo que esperaba | F03, F21 |
| `chat.conversation.set_status` | Abierta o cerrada | F09, F21 |
| `chat.conversation.block` | Bloquea el correo de la conversación, con quién y cuándo: ni sus conversaciones ni nadie que lo dé vuelve a escribir; repetir no cambia nada | F22 |
| `chat.conversation.unblock` | Desbloquea el correo de la conversación; repetir no cambia nada | F22 |
| `chat.public.send` | Guarda un mensaje del cliente con sus archivos; el primero de un correo empieza su conversación, la une a la ficha de ese correo y da la llave que guarda la página; uno sin llave con un correo que ya tiene conversación entra en ella sin dar nada de ella y manda a ese correo su enlace, como mucho uno por hora; uno nuevo reabre la conversación cerrada y deja al equipo otra vez 3 mensajes; pide una clave por mensaje, y repetir no lo duplica; rechaza la misma clave con otro texto u otros archivos; rechaza el de una conversación bloqueada y el que da un correo bloqueado | F06, F07, F11, F12, F16, F19, F20, F22 |
| `chat.public.confirm` | Con la llave del enlace de un correo, confirma ese correo: la llave provisional del navegador que empezó la conversación deja de abrirla y los correos de las respuestas llevan su texto; repetir no cambia nada; con la provisional no cambia nada | F10, F11 |
| `chat.public.set_emails` | Con la llave del enlace de los correos, nunca con la provisional, guarda si el cliente quiere o no los correos de sus respuestas, también con el chat cerrado | F13, F18 |

Del sistema (sin ruta pública):

| Operación | Quién la llama | Flujos |
|---|---|---|
| `chat.reply_email.claim`, `chat.reply_email.record` | el correo de cada respuesta al cliente, y el del enlace de su conversación: lo toma con su arriendo y apunta cómo acabó | F10, F11 |
| `chat.reply_email.next_due` | el planificador: cuándo hay que volver a intentar el correo de una respuesta que no salió | F10 |
| `chat.reply_email.run` | la tarea programada que vuelve a intentar los correos al cliente que no salieron | F10, F11 |
| `chat.team_alert.next_due` | el planificador: cuándo toca el siguiente correo al equipo | F15 |
| `chat.team_alert.run` | la tarea programada de cada minuto que manda los correos al equipo | F15 |
| `chat.team_alert.claim`, `chat.team_alert.record` | cada correo al equipo: lo toma y apunta a quién le salió | F15 |
| `chat.conversation.claim_for_customer`, `chat.conversation.release_customer` | las reacciones a Clientes | F16 |
| `chat.conversation.move_customer` | las reacciones a Clientes | F16 |
| `chat.conversation.erase_for_customer` | las reacciones a Clientes | F17 |
| `chat.conversation.next_expiry` | el planificador: cuándo cumple 365 días desde su último mensaje la conversación más antigua | F23 |
| `chat.conversation.expire` | la tarea programada de cada día que borra las conversaciones cuyo último mensaje cumplió 365 días | F23 |

### Lo que avisa

`chat.settings.updated`, `chat.conversation.started`, `chat.message.received`, `chat.message.sent`,
`chat.conversation.read`, `chat.conversation.status_changed`, `chat.conversation.customer_linked`,
`chat.conversation.emails_changed` (con `emails`, si el cliente quiere los correos), `chat.conversation.erased`,
`chat.conversation.blocked` y `chat.conversation.unblocked`. Llevan identificadores, nunca un correo, un nombre ni un
texto del cliente.

### A qué reacciona y lo que necesita de otras apps

- **Clientes** (obligatoria): `customer.customer.created`, `customer.customer.updated` y `customer.customer.restored`
  unen las conversaciones sin ficha de ese correo (F16); `customer.customer.merged` las pasa a la ficha que queda (F16);
  `customer.customer.deleted` las deja sin ficha y otra ficha viva del correo las reclama (F16);
  `customer.customer.erased` las borra con sus mensajes y sus archivos (F17). Lee las fichas por su correo y nunca crea
  una.
- **Página web**, solo si está activa: lee `chat.public.page` para saber si enseña el botón (F05), que lleva a la página
  del chat. El Chat no la necesita.

### Quién la usa

- **Automatizaciones**: sus avisos pueden poner en marcha una automatización (FLOW-F21). Contestar a un cliente, cerrar
  o reabrir una conversación y bloquear o desbloquear a un visitante no son pasos de una automatización: los hace una
  persona.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado |
|---|---|---|---|---|
| `chat.reply` (ver las conversaciones, abrir sus archivos, contestarlas, cerrarlas y reabrirlas, y bloquear y desbloquear a un visitante) | sí | sí | sí | sí |
| `chat.manage` (Ajustes: abrir o cerrar el chat, el enlace y el QR, el botón de la web) | sí | sí | no | no |
| `chat.public` (la página del chat, sin sesión) | sí | sí | no | no |

Las operaciones del sistema piden `chat.receive`, que ningún papel tiene.

## Para quien lo mantiene

### Modelo

Todas las claves son UUIDv7.

- `Settings` (una fila como mucho; sin ella, el chat abierto y el botón de la web oculto): `is_open` (abierto de
  entrada, también en la base), `website_button` (`False` de entrada), `updated_at` y `updated_by`. La tabla
  `chat_settings` se conserva. La migración que pasa `website_button` a `False` solo cambia el valor por defecto: una
  fila ya guardada conserva lo que eligió el negocio, y a ninguno le cambia la web por sorpresa. Antes, el chat solo
  estaba abierto a los clientes si sus ajustes tenían una cuenta de correo: los ajustes guardados sin cuenta pasan a
  `is_open` cerrado y los que la tenían, abierto. Un negocio con el Chat encendido que nunca guardó sus ajustes queda
  abierto, pero su web no enseña el botón hasta que lo encienda.
- `Conversation`: `email` (el que dio el cliente, guardado sin mayúsculas ni espacios a los lados, el mismo texto del
  que sale su llave; una conversación por correo, con la restricción única `chat_conversation_one_per_email` sobre
  `LOWER(TRIM(email))`), `customer` (FK
  nula a la ficha, `SET_NULL`), `status` (abierta o cerrada), `language` (`en` o `es`, el de la página al empezar),
  `token_hash` (SHA-256 de la llave del enlace, única), `provisional_hash` (SHA-256 de la llave provisional del
  navegador que la empezó, con índice; vacío desde que se abre con el enlace o se escribe con su correo sin llave),
  `link_emailed_at` (cuándo salió por última vez su enlace a su correo para alguien que escribió sin él),
  `email_confirmed_at` (cuándo una página abierta con el enlace de sus correos confirmó el correo por primera vez, con
  `chat.public.confirm`; nulo, sin confirmar: los correos de las respuestas no llevan su texto; la migración `0010` lo
  añade nulo, así que las conversaciones de antes empiezan sin confirmar, y hacia atrás lo quita),
  `started_at`, `last_message_at` y `last_message_preview` (para la lista), `unread_since` (el
  primer mensaje del cliente sin leer; nulo, leída), `replies_in_a_row` (las respuestas del equipo desde el último
  mensaje del cliente), `unsubscribed_at` (cuándo se dio de baja de los correos; nulo, los recibe), `team_alerted_at`,
  `team_alert_keys` (los correos al equipo de su primer mensaje sin leer que ya salieron, para no repetirlos),
  `alert_claimed_until` (el arriendo del correo al equipo) y `updated_at`. La tabla `chat_conversation` se conserva.
  La migración `0008` bloquea antes las tablas de conversaciones y de mensajes contra escrituras (`SHARE ROW
  EXCLUSIVE`: el código anterior sigue sirviendo durante el despliegue y espera) y junta las conversaciones de un mismo
  correo en la de su mensaje más reciente, con los mensajes y
  los archivos de las demás, la ficha si la elegida no tenía, su primer mensaje sin leer y la baja de los correos si
  alguna la tenía (y entonces deja sin salir los correos que esperaban), borra las demás, guarda cada correo sin
  mayúsculas ni espacios y vuelve a firmar la llave de todas. La llave de antes, firmada por el id de la conversación y
  que guardan los navegadores, queda como su llave provisional (`provisional_hash`), salvo en las que juntó, que tienen
  mensajes de otros navegadores: allí ninguna llave de antes abre nada y solo vale el enlace del correo. Hacia atrás no
  las separa, vuelve a firmar cada llave por el id de su conversación y quita `provisional_hash`. La `0008` añade esa
  columna antes de juntar (con `db_default` vacío, que el código anterior no escribe), y con
  `SET CONSTRAINTS ALL IMMEDIATE` deja hechas las comprobaciones de los mensajes movidos antes de crear su índice. La
  `0009` vuelve a bloquear, junta y firma otra vez, de la misma forma, lo que el código anterior haya empezado desde la
  `0008` y, en la misma transacción, pone la restricción.
- `Message`: `conversation`, `author` (cliente o equipo), `author_name` (la firma de quien contesta, al escribir),
  `text`, `client_key` (única: un reintento no duplica), `created_at` y, en una respuesta del equipo, su correo al
  cliente: `email_status` (ninguno, pendiente, enviándose, enviado o no enviado; ninguno en los del cliente, salvo el que
  se escribió sin la llave con un correo que ya tenía conversación, que lleva el correo con su enlace, y en los mensajes
  con la baja puesta o de una demo), `email_due_at` (cuándo toca su próximo intento o acaba el arriendo de
  quien lo envía; nulo, terminado, con su índice parcial) y `email_tries`.
- `Attachment`: `message`, `name`, `content_type`, `size` y `file_key` (`chat/<id>` en `storages["hub_files"]`, bajo el
  prefijo del negocio); sin deduplicar.
- `BlockedEmail`: `email` (el de la conversación desde la que se bloqueó; uno por correo sin
  distinguir mayúsculas, con la restricción única `chat_blocked_email_once` sobre `UPPER(email)`), `blocked_at` y
  `blocked_by` (quién lo bloqueó). Solo el correo: nada de la llave ni del dispositivo del visitante.
- La copia del negocio (`blueprint_stays`) deja fuera las conversaciones, sus mensajes, sus archivos y los correos
  bloqueados, que son historia.
- Las columnas que el Chat dejó de usar (`account` de `chat_settings` e `inbox_conversation` de `chat_conversation`)
  siguen en la base, sin uso, hasta que salgan en un despliegue posterior, como exige
  `base/tests/test_migration_safety.py`.

### Reglas que no se rompen

- **La puerta pública.** `public_pages = {"chat": "chat.public"}` y `public_root_pages = {"chat": "[A-Za-z0-9_-]{43}"}`:
  la página está en la raíz de la dirección del negocio, `GET /chat` y `GET /chat/<llave>` (`base.public_door`), y sus
  operaciones (`chat.public.*`, permiso `chat.public`) entran por `POST /p/<slug>/api/<op>`, con la llave de la
  conversación en el cuerpo; el HTML de la página dice el `slug` del negocio (`public-door`), que su dirección no
  lleva. La ruta de la llave solo acepta su forma exacta (43 caracteres de base64url), así que `/chat/conversations`,
  `/chat/settings`, `/chat/window`, `/chat/entry` y `/chat/bar` siguen siendo del equipo, en Django y en el router
  (`frontend/routes.ts`); `/chat` a secas es la página del cliente para todo el que la abra, también con sesión. Ya no
  existe `/p/<slug>/chat`. Las dos direcciones, con barra final o sin ella y solo en minúsculas (el router las toma
  igual: `sensitive`), dan el mismo HTML con o sin llave, responden `Referrer-Policy:
  no-referrer` (la web siguiente no sabe de dónde viene el visitante) y no se indexan (`X-Robots-Tag: noindex` y la
  etiqueta `robots`). Los archivos viajan en base64 dentro del JSON, como en el chat de soporte: la puerta acepta
  en esas llamadas un cuerpo de hasta 28 MB (20 MB de archivos en base64). El primer mensaje lleva el campo trampa
  (`website`) de Reservas online.
- **La llave de la conversación.** `key_for` (`keys.py`): HMAC-SHA256 de la clave del Hub sobre el negocio (su id,
  `base.operations.hub_id`, el mismo que guarda su base en `base_hub_identity`) y el correo sin mayúsculas ni espacios
  a los lados, en base64url sin relleno, de la que se guarda el SHA-256. Es siempre la misma para ese negocio y ese
  correo, también si su conversación se borró y se empieza otra. Solo sale en los correos: ninguna respuesta de la
  puerta pública la da a quien no la ha mandado. Cada mensaje del cliente y cada respuesta vuelven a guardar su hash
  (`seal`): una conversación que firmó el código anterior por su id, durante un despliegue, toma la de su correo con su
  siguiente mensaje, y la de su id queda como su llave provisional.
- **La llave provisional.** `provisional_key` (`keys.py`): HMAC-SHA256 de la clave del Hub sobre el id de la
  conversación, la que daba el código anterior y que guardan sus navegadores; de una sola conversación (otra
  conversación del mismo correo, también tras borrarse, tiene otra) y de un solo negocio. `chat.public.send` la da al
  navegador que empieza la conversación, y la conversación guarda su SHA-256 en `provisional_hash`; mientras está,
  `chat.public.messages`, `chat.public.send`, `chat.public.attachment` y `chat.public.confirm` la aceptan como al
  enlace (`opened_by` y `by_key` de `queries/public.py`); `chat.public.set_emails` no (`by_email_key`), y con ella
  `chat.public.messages` contesta `emails: null`, así que quien empieza con un correo ajeno no puede dar de baja los
  correos que le llevarían al dueño el enlace y las respuestas. Se vacía al abrirse la
  conversación con el enlace del correo, con `chat.public.confirm`, que la página llama antes de usar la llave de su
  dirección, una vez por visita y también si el navegador ya la guardaba (servir el HTML de `/chat/<llave>` no
  confirma nada, porque `chat.public.messages` es una lectura y no escribe), y al entrar un mensaje con su correo sin
  llave, en la misma transacción que lo guarda. Solo lo primero confirma el correo (`email_confirmed_at`). La lectura de los
  mensajes, y la de un archivo, llevan la condición de la llave en su propia consulta, así que una lectura que encontró
  la conversación justo antes del corte no ve lo que se escribió con él ni baja un archivo; la página, que lee cada pocos segundos (no hay consulta viva
  pública), falla en su siguiente vuelta. Una llave cortada contesta lo mismo que una que no abre nada, 404
  `chat.conversation_not_found`; la página que la tenía guardada, abierta sin un enlace, lo dice con «El enlace para
  seguir esta conversación está en tu correo.», y la de un enlace, con el texto del Hub, también si ese navegador ya
  guardaba su llave: la de un enlace es la del correo, que nada corta, así que si no abre nada es que su conversación
  se borró. La página guarda, por negocio, en el almacenamiento del
  navegador (`useConversationKey`), la llave que le da el primer mensaje o la de su dirección una vez abre su
  conversación. Los correos llevan la del enlace en la ruta (`/chat/<llave>`), que sobrevive a los programas de correo,
  y la dirección se queda como está. Los registros del Hub escriben `/chat/…` en su lugar (`base.link_keys`): el filtro
  del registro de Django (los avisos «Not Found», el informe de errores de la pantalla, las tareas) y el registro de
  acceso del servidor (`config.web_server`, Daphne con su propia línea de órdenes, que es lo que arranca la imagen). El
  registro de acceso del balanceador, fuera del Hub, sí guarda la dirección entera. La página la lee de su ruta, con el chat abierto o cerrado, y la guarda en lugar de la que tenía solo cuando abre su
  conversación: un enlace viejo no le hace olvidar la que ya tenía. Con el
  chat cerrado solo la usa el enlace de baja, que confirma su correo y pide a `chat.public.messages` un mensaje para saber si el cliente
  recibe los correos, sin enseñarlo; un enlace sin la marca no lee nada y su llave no se guarda. Una llave que no casa contesta 404
  `chat.conversation_not_found`, sin nada del negocio ni de nadie. Sin cookie ni código: si el navegador olvida la llave
  (Safari borra a los 7 días sin uso lo que guarda la página), la vuelve a traer el enlace de cualquier correo, o el
  cliente escribe otra vez.
- **reCAPTCHA Enterprise**, invisible y por puntuación, con las claves de erplora.com (`RECAPTCHA_*`, apagado de
  fábrica): `chat.public.send` es un envío (`base.public_recaptcha.RecaptchaIn`), con el token de su acción
  (`chat_public_send`) en `recaptcha_token`, fuera del OpenAPI y de lo que recibe la operación, y está entre los que
  pasan si Google no contesta (`fail_open_on_unavailable`); siguen protegiendo el campo trampa y los límites. Las
  lecturas y `chat.public.set_emails` no lo llevan: no envían nada a nadie.
- **Un mensaje, una vez.** Cada mensaje lleva una clave que pone la página o la ventana del equipo (la misma al
  reintentar): `Message.client_key` es única. La clave va con lo escrito (`base/frontend/lib/message-key.ts`, la
  misma pieza que la Bandeja de WhatsApp): el mismo mensaje otra vez lleva la misma, y otro texto u otros archivos
  escritos tras un envío que no se sabe si salió llevan una nueva. La misma clave con otro texto u otros archivos (por nombre, tipo y tamaño) la rechaza el servidor con 409
  `chat.attempt_key_reused` (`services/attempts.py`), en vez de devolver el mensaje anterior como si fuera el nuevo.
- **Un correo, una conversación.** Sin llave, `chat.public.send` busca la conversación del correo con la misma
  expresión que la restricción (`of_email` de `queries/public.py`) y la bloquea; sin ninguna, la empieza. Dos primeros
  mensajes de un mismo correo a la vez: el segundo choca con la restricción y entra en la conversación del primero. Con
  conversación, el mensaje entra en ella con todo lo de un mensaje del cliente (la reabre, queda sin leer, avisa y deja
  al equipo otra vez 3 mensajes), pero la respuesta no lleva ni la llave ni el mensaje (`key: ""`, `message: null`), y
  un reintento con su clave contesta lo mismo; además, la llave provisional de la conversación deja de abrirla. La
  llave solo la da el mensaje que empezó la conversación, la provisional (y su reintento sin llave durante los 10
  minutos siguientes, `RETRY_WINDOW`, lo que tarda en repetirse un envío cuya respuesta se perdió, mientras la
  provisional vale), o un mensaje o su reintento que traen una llave que abre esa misma conversación, la misma que
  traen. Si dos envíos de un
  mismo correo chocan, el segundo vuelve a buscar la conversación por su llave, si la trae, y si no por su correo. Ese mensaje deja pendiente el correo con el enlace por la misma cola que el de cada respuesta, salvo si salió
  otro hace menos de una hora (`link_emailed_at`), con la baja puesta o en una demo, y la respuesta a la página es la
  misma en todos los casos. La página lo dice encima del campo del correo (`chat-start-emailed`) y no guarda nada. Sin
  la llave no se lee nada de la conversación: ni sus mensajes, ni sus archivos, ni las consultas vivas, que son del
  equipo (el visitante solo tiene `chat.public`).
- **Los límites**, con `base.throttle` (la caché, sin filas), por la huella de la conexión (HMAC de su dirección de red
  con la clave del Hub, como Reservas online): 20 mensajes cada 10 minutos y 3 mensajes sin llave por hora (los que
  empiezan una conversación o escriben con un correo que ya la tiene) por conexión, y 300 mensajes por hora por
  negocio. 429 `chat.too_many_messages` y `chat.busy`, en el idioma del
  visitante.
- **Sin conexión viva para el cliente.** Un visitante no tiene sesión para las consultas vivas: la página vuelve a leer
  `chat.public.messages` cada 10 segundos mientras está abierta, también en segundo plano (el navegador espacia esas
  lecturas en una pestaña de fondo), y otra vez en cuanto vuelve a la vista.
- **El sonido del cliente.** La página del cliente toca el mismo `Chime` (`useAnswerRing`) cuando una lectura trae una
  respuesta del equipo posterior a la última oída; lo primero que pinta solo aprende. Dentro de la ventana de la web el
  `iframe` sigue vivo con la ventana cerrada: la página mira su `frameElement` (del mismo origen) y, mientras no se ve
  (`checkVisibility()`), aprende sin sonar. Un `iframe` del mismo origen puede sonar con el toque del visitante en la
  web que lo enmarca, sin `allow` propio.
- **Leída para todos.** `unread_since` se pone con el primer mensaje del cliente sin leer; `chat.conversation.read` lo
  vacía y deja `team_alerted_at` vacío, así que el siguiente mensaje sin leer vuelve a avisar.
- **Como mucho 3 seguidos.** `chat.message.send` bloquea la fila de la conversación (`select_for_update`), mira la
  cuenta de mensajes del equipo desde el último del cliente (`replies_in_a_row`, que sube con cada respuesta y vuelve a
  cero con cada mensaje del cliente) y rechaza el cuarto con 409 `chat.reply_limit`, sin guardar nada (ni el mensaje ni
  sus archivos en el almacén): dos personas que contestan a la vez no pasan de 3. Repetir la clave de una respuesta ya
  guardada la devuelve, no la rechaza. Vale para todo el que llame a la operación, también la API. La conversación del
  equipo (`chat.conversation.get` y cada fila de la lista) dice cuántos le quedan (`replies_left`).
- **Los correos** salen por `base.business_mail.send_notice` con el mailer de la plataforma (`MAILERS["default"]`, desde
  `noreply@erplora.com`), sin `Reply-To` ni adjunto: `Letter` los lleva opcionales y el envío solo los pone si vienen.
  Es el único envío desde esa dirección a alguien que no es del negocio, y la dirección la escribe quien abre la página
  del chat, que puede no ser su dueño: por eso el correo de una respuesta lleva lo que escribió el equipo solo cuando
  ese correo está confirmado (`email_confirmed_at`), y antes solo dice que el negocio contestó, con el enlace;
  `business_mail.send` solo entrega a las personas del negocio.
  Un negocio de demo no manda ninguno: cualquiera entra en una, y sus correos saldrían del buzón de la plataforma a
  cualquier dirección escrita en su página.
  - Al cliente: uno por respuesta, tras el COMMIT de `chat.message.send` (`outbound.after_commit`), con el patrón de
    los correos de Facturación: la respuesta deja su correo pendiente (`email_status`), `chat.reply_email.claim` lo
    toma con su arriendo, se suelta la transacción, se envía y `chat.reply_email.record` apunta cómo acabó. El correo
    lleva como `Message-ID` el id de la respuesta: un reintento es el mismo correo. En su `language`, con el nombre del
    negocio, quién contestó y cuándo (en la hora del negocio), el texto, cuántos archivos lleva (no van adjuntos), el
    enlace de la conversación (la dirección pública del negocio, `https://<slug>.erplora.com/chat/<llave>`) y el de baja,
    que es el mismo con `?emails=off` (`/chat/<llave>?emails=off`): la página lee la llave de la ruta y la marca de la
    consulta, y pregunta si se confirma. Con `unsubscribed_at` puesto no sale ninguno. Una dirección que el servidor de correo rechaza no
    se vuelve a intentar. Con `email_confirmed_at` nulo, `letter_of` escribe en su lugar `chat/reply_notice.txt`: el
    nombre del negocio, el enlace de la conversación, «Si no has escrito en el chat de <negocio>, no tienes que hacer
    nada.» y el de baja, sin quién contestó, ni el texto, ni los archivos. Lo decide al tomar el correo, así que un
    reintento tras la confirmación ya lleva el texto.
  - Al cliente, el enlace de su conversación, cuando alguien escribe sin la llave con su correo: lo lleva el mensaje
    del cliente que lo pidió, por la misma cola (`email_status`, `claim`, `record`, el reintento y el `Message-ID`), con
    `letter_of` de `queries/reply_emails.py` escribiendo «Tu conversación con <negocio>» (`chat/link_email.txt`) en
    lugar de la respuesta: el enlace, «Si no has sido tú, no tienes que hacer nada.» y el de baja.
  - Al equipo: uno por conversación y persona, a la gente del negocio con usuario, correo y el permiso `chat.reply`; al
    apuntarlo se pone `team_alerted_at`. Si a alguien no le salió, `team_alert_keys` guarda los que sí salieron y el
    reintento solo manda los que faltan. Sin la dirección del cliente para quien no ve el contacto de los clientes.
- **La baja.** `chat.public.set_emails`, con la llave del enlace de los correos y sin reCAPTCHA, pone o vacía `unsubscribed_at` y avisa con
  `chat.conversation.emails_changed`; repetir lo mismo no cambia nada ni avisa. Darse de baja deja sin salir los correos
  de respuestas que aún esperaban, y una respuesta escrita con la baja puesta no deja correo: al volver a pedirlos no
  salen las de mientras tanto. `chat.public.messages` dice si el cliente recibe los correos (`emails`) con la llave del
  enlace, y nada (`null`) con la provisional. Abrir el
  enlace de baja no cambia nada: solo hace que la página pregunte, así que un programa que revisa el correo y abre sus
  enlaces no da de baja a nadie. Sin cabecera `List-Unsubscribe`: su baja de un clic (RFC 8058) recibe una petición en
  una dirección que tendría que llevar la llave en la ruta o en la consulta, que los servidores guardan en sus
  registros, y Google solo la exige a quien envía en masa. El consentimiento de Clientes (`customer.consent`) no sirve
  aquí: es para la publicidad y va por ficha, y una conversación puede no tener ficha.
- **Las tareas programadas**, cada una con su consulta `pending` y tomando las conversaciones con `SKIP LOCKED` (las de
  los correos, también con su arriendo):
  - el reintento del correo al cliente (`chat.reply_email.run`), cada minuto: toca en el próximo intento de una
    respuesta o de un enlace (`email_due_at`): un minuto después de escrita si su entrega tras el COMMIT se perdió; tras un intento
    que el servidor de correo no aceptó, el doble de la espera anterior (1, 2, 4… minutos), hasta 8 intentos, unas dos
    horas, y después queda como no enviado; y, mientras una entrega lo tiene, cuando acaba su arriendo;
  - el correo al equipo (`chat.team_alert.run`), cada minuto: toca cuando `unread_since` cumple 5 minutos con
    `team_alerted_at` vacío;
  - el borrado al año (`chat.conversation.expire`), una vez al día, a las 03:41 UTC: toca cuando el último mensaje de
    la conversación más antigua (`last_message_at`, con su índice) cumple 365 días. Cada vuelta borra como mucho 500,
    las más antiguas primero, y las que quedan, la siguiente. Borra como el borrado con los datos del cliente
    (`services/erasure.py`): primero los ficheros del almacén (uno que ya no está no es un error) y después, en la misma
    transacción, un aviso por conversación, la conversación con sus mensajes y sus archivos y el bloqueo de su correo.
    Una conversación con un fichero que el almacén no pudo borrar se queda entera para la vuelta siguiente, y las demás
    se borran.
- **Clientes.** `requires = ["customer"]`. «La única ficha viva con ese correo, sin distinguir mayúsculas» es una pieza
  de `apps/customer` (`lock_card_with_email`). `events.py` declara `REACTIONS` y `react`, como la Bandeja de correo:
  `created`, `updated` y `restored` → `claim_for_customer`; `merged` → `move_customer`; `deleted` →
  `release_customer`; `erased` → `erase_for_customer`, que borra antes los ficheros del almacén: si uno no se puede
  borrar, la reacción falla sin borrar nada y el relevo del outbox la vuelve a intentar.
- **La campana, el sonido y el aviso**, calcados de la Bandeja de WhatsApp: un `BellCounter` `unread` hacia
  `/chat/window`, con el permiso `chat.reply`, que se refresca con `chat.message.received`,
  `chat.conversation.read` y `chat.conversation.erased`, y un `DeviceNotice` `unread` hacia
  `/chat/window?conversation={id}`: los dos abren la ventana de la barra superior encima de la pantalla a la vista. El sonido, desde la pieza de fondo del Chat (`meta.background`, como el
  anfitrión de impresión de Impresión), que sigue `chat.conversation.notices` con `limit: 1` y toca el timbre común
  (`Chime` de `@erplora/ui`, el de Cocina) cuando llega un `at` posterior; el primer resultado solo aprende. Nada nuevo
  en `ERPlora/live`.
- **La pantalla del equipo.** La lista es `DataTable`; la conversación se abre en su ventana sobre la lista con
  `?conversation=`, como en la Bandeja de correo. El hilo y el cuadro de contestar son `SupportChat` de `@erplora/ui`,
  el mismo del chat de soporte, con `side: 'agent'`; el QR de la página es una fuente de la pieza común del QR,
  `chat.page.cards` (`queries/page_qr.py`), que abre `QrCardsWindow` con su imagen, `chat.page.qr`, en `QrShareActions`. La página del cliente pinta su hilo y su cuadro con
  Bootstrap (más abajo) con las mismas reglas de `SupportChat` (días, tandas, enlaces, límites de archivos, desplazamiento).
  El servidor del chat de soporte de ERPlora no se comparte ni cambia. Lo escrito y no enviado de cada conversación es
  de quien muestra la ventana (`writing` de `SupportChat`, con la `client_key` del mensaje), en la pieza común
  `base/frontend/lib/unsent-writing.ts`, la misma de la Bandeja de WhatsApp: la pantalla la toma con `useUnsentScreen`
  (pregunta al salir y lo descarta al dejar de verse) y la ventana de la barra superior con `useUnsentWriting` y
  `useAskBeforeUnload`.
- **Los archivos** pasan por `base.queries.files.refuse_past_the_plans_space` al guardarse, los del cliente y los del
  equipo, y los sirven solo las operaciones del Chat. A la página del cliente el rechazo le llega con su propio texto,
  no con el del plan del negocio.
- **El bloqueo.** `chat.conversation.block` bloquea la fila de la conversación y guarda su correo en `BlockedEmail` con
  `get_or_create` sobre `email__iexact`, así que bloquearlo dos veces a la vez lo guarda una vez; `chat.conversation.unblock` borra la fila de ese correo. Solo avisan (`chat.conversation.blocked` y
  `chat.conversation.unblocked`) si algo cambió. `chat.public.send` rechaza con 403 `chat.blocked` el mensaje de una
  conversación cuyo correo está bloqueado, también el que llega sin la llave con ese correo (con el motivo en el campo
  `email`), antes de contar los límites y sin guardar nada, ni el mensaje ni sus archivos. `chat.public.messages`
  dice `blocked`, y la página no deja enviar y lo dice encima del cuadro; la conversación del equipo y cada fila de la
  lista dicen `blocked` (un `Exists` sobre el correo). En la ventana, el «⋮» de la conversación (`ConversationMenu`)
  ofrece una sola opción, con icono y texto, y la pide cuando el menú ya se ha ido; bloquear pregunta antes
  (`useConfirm`) y desbloquear no. El equipo sigue contestando, y sus correos salen salvo baja.
  Borrar los datos del cliente (F17) o el borrado al año (F23) quitan también el bloqueo de su correo, que no tiene
  otra conversación.
- **El asistente.** Son herramientas suyas las 14 operaciones con ruta del equipo, con sus frases en inglés y en español,
  que dicen «el chat de la web» para no chocar con WhatsApp ni con el correo; no lo son `chat.public.*`, las del sistema,
  `chat.page.cards` (la fuente de la tarjeta del QR) ni `chat.message.check`. `chat.message.send`,
  `chat.conversation.set_status`, `chat.conversation.block` y `chat.conversation.unblock` llevan `risk: high`: su
  tarjeta pide escribir una palabra, y una automatización no las hace sola. Las del equipo toman la conversación con
  `ConversationRefIn`, por su id o por el cliente (`conversation`), y `find_conversation` busca igual para la operación,
  para la tarjeta y para la comprobación previa: lo dicho entero gana a lo dicho en parte, varias dan 409
  `chat.conversation_ambiguous` con sus nombres y ninguna, 404. La foto o el archivo de un mensaje y el QR se entregan
  para descargar (`A_HANDED_FILE`), y los archivos de una respuesta son los que la persona adjuntó al asistente
  (`AN_ATTACHED_FILE`).
- **Errores**: el sobre único en el idioma del visitante; 400 `recaptcha_failed` (reCAPTCHA no ve a una persona), 403
  `chat.blocked` (una conversación o un correo bloqueados), 404 `chat.conversation_not_found` (una llave que no abre
  ninguna conversación) y
  `chat.file_not_found`, 409 `chat.closed` (la página cerrada), `chat.conversation_ambiguous` (un nombre de varias
  conversaciones), `chat.reply_limit` (el cuarto mensaje seguido del equipo) y `chat.attempt_key_reused` (la clave
  de un mensaje ya guardado con otro texto u otros archivos), 422 por campo (`email`, `text`, `attachments`), 429 `chat.too_many_messages` y `chat.busy`, y 503
  `chat.file_not_kept` y `chat.file_unavailable` cuando el almacén de ficheros no guarda o no da un archivo; en el Hub,
  409 `base.file_no_space` sin espacio en el plan.
- **La página del cliente, ligera.** No es una pantalla de la SPA: el Chat declara en `public_entries` su paquete
  propio de Vite, `frontend/chat-page.ts`, y la puerta (`base/public_page.py`) sirve un HTML suyo con ese paquete bajo
  el nonce de la CSP estricta, el bloque `spa-config`, el bloque `public-door` y la cookie de CSRF, sin caché. El
  paquete es Bootstrap 5.3 con `site.css` de la web, `apps/chat/frontend/public/chat-page.css` y Vue con las piezas del
  Chat de `apps/chat/frontend/public/` (`ChatPage`, `ChatConversation`, `ChatThread`, `ChatComposer`…), sin Ionic, sin
  el shell ni los componentes del Hub: la lógica son los mismos composables del Chat, y de `@erplora/ui` solo toma sus
  ficheros puros (`apps/chat/frontend/lib/ui-parts.ts`: el hilo por días, los límites de archivos, el `Chime`, las
  palabras de `supportChat`, la guarda del doble toque), porque las entradas del paquete arrastran Ionic y los estilos
  del Hub. Lo que el shell enciende en las demás pantallas lo enciende aquí `mountChatPage`: las Trusted Types y
  `stopGhostClicks`, que para el segundo toque de un doble toque cuando cae en lo que se movió bajo el dedo (la × de
  otro archivo elegido). La prueba
  `frontend/chat-page.test.ts` recorre lo que importa y falla con Ionic, el shell, los componentes o la SPA, y el
  propio `pnpm build` falla si lo que sale para la página lo trae, o trae `vue-router`, que va en un trozo propio
  (`hub:chat-page-light` y `hub:router-apart` de `vite.config.ts`). Baja unos 117 KB comprimidos (40 de ellos, Bootstrap
  y la hoja de la web, los mismos ficheros que la web ya bajó), frente a los unos 780 KB de la SPA entera que bajaba
  antes. Bootstrap y `site.css` salen en un trozo que comparte con la web y `chat-page.css` en el suyo; la página
  enlaza primero el compartido (`live.spa.ViteManifest`, en el orden de los `import`, como el servidor de desarrollo),
  así que las reglas de `chat-page.css` ganan sus empates con las de Bootstrap también en producción.
- **El aspecto de la web.** Con la web publicada, la web viste la página (`base.public_home.wear`,
  `apps/website/wear.py`): su propia plantilla (`website/wear.html`) con su barra y su pie, sus colores, sus letras y su
  modo, y en lugar de sus secciones el `<main data-ep-page>` vacío que llena el paquete; los enlaces de las secciones
  llevan a `/#<sección>` y «Chat» es esta página, marcada, sin botón redondo. La tarjeta ocupa la pantalla bajo la barra
  con el alto de la página, no con unidades de pantalla (`ws-screen` de `site.css`), y el pie queda debajo. El menú de
  la barra, abierto en el teléfono, crece dentro de la barra: mientras está abierto, la pantalla bajo la barra guarda
  el alto que tenía (`apps/website/frontend/public/screen.ts`, con los eventos `show.bs.collapse` y `hidden.bs.collapse`
  de Bootstrap) y la página baja hasta el resto. En el pie, «Chat» lleva el color del texto en seminegrita, donde los
  demás enlaces van en el secundario, porque Bootstrap no pinta `active` fuera de la barra. La vista
  pide `interactive-widget=resizes-content`, así que en Android el teclado deja a la página solo lo que hay encima y el
  cuadro sigue a la vista. Safari en el iPhone no lo admite: su teclado tapa la página y Safari la baja para enseñar el
  cuadro, así que, cuando el teclado se cierra (`visualViewport` recupera su alto), la página vuelve arriba
  (`useTopAfterKeyboard.ts`), sin mover la conversación de donde se estaba leyendo. Un `<main data-ep-page="fill">` (la
  página sola y la de la ventana) ocupa toda la página aunque un script añada algo al `body` después, como la insignia de
  Google. Sin web, la puerta sirve `base/public_page.html`, Bootstrap neutro que sigue el claro u oscuro del dispositivo.
- **La ventana en la web.** En la dirección del negocio en erplora.com, el botón de la web
  (`apps/website/templates/website/_chat_button.html`) es una ventana de Bootstrap (`modal`, a pantalla completa en el
  teléfono) que se abre por sus atributos `data-bs-*`, sin script en la página, con un `iframe` de `/chat?embed=1`
  que llena su caja, sin cabecera propia: la página enmarcada lleva la tarjeta entera (`website/wear_embed.html`: solo
  los colores y las letras de la web) y su cabecera, con el botón de cerrar (`btn-close` de Bootstrap, que se vuelve
  blanco con el tema oscuro). Cerrar o **Esc** dentro del marco mandan un `postMessage` a la web de su mismo origen
  (`base/frontend/lib/public-window.ts`), y la web (`apps/website/frontend/public/chat.ts`) cierra la ventana solo si
  el mensaje viene de su marco y de su origen, también si llega mientras se abre (Bootstrap lo ignoraría); Bootstrap
  devuelve el foco al botón y `chat.ts` deja la web donde estaba al abrirla, porque el teclado del iPhone la baja por
  debajo de la ventana. Hasta que la página dice que se ve (otro `postMessage`, al montarse), la ventana lleva su
  propio `btn-close` (`data-ep-chat-close`, sobre la esquina del marco) y el foco, donde Esc la cierra: una página que
  tarda, contesta 404 o 503 o no llega no deja atrapado a nadie; una carga del marco que no trae la página lo vuelve a
  enseñar. La web pone la dirección al marco al acercar el puntero, tocar o enfocar el botón o «Chat» (`pointerenter`,
  `pointerdown`, `focus`) o, como mucho, al abrirse (`show.bs.modal`), y le da el foco cuando la página ya se ve. Es un `iframe` y no un script porque la web es HTML guardado
  en la caché y compartido, sin cookie ni nonce, y las llamadas de la puerta piden la cookie de CSRF que deja la página
  del chat. El Chat declara su página en `public_framed`: la puerta deja que la enmarque solo su propio host
  (`frame-ancestors 'self'` y `X-Frame-Options: SAMEORIGIN`). La insignia de reCAPTCHA se esconde
  (`.grecaptcha-badge`) y en su lugar va el texto que Google pide, debajo del cuadro. En el dominio propio del negocio
  no hay ventana: la página del chat vive en su dirección de erplora.com, otro sitio, donde enmarcada no recibiría su
  cookie de CSRF (`SameSite=Lax`) y su almacenamiento quedaría partido; el botón es un enlace a ella,
  `https://<slug>.erplora.com/chat`, y su flecha vuelve a la web del dominio propio (`website_url` de
  `chat.public.page`: el dominio propio mientras la puerta abre la web en él, si no la raíz de la dirección del negocio;
  vacío sin web publicada). «Chat», en la barra y en el pie (`_chat_link.html`), abre la misma ventana con los mismos
  atributos, y en el dominio propio lleva a la misma página.
- **El botón de la barra superior.** Una ruta del Chat marcada `meta.topbar` (`/chat/bar`, `ChatBarButton`) es su
  pieza de la barra: un `TopbarButton` con `aria-haspopup="dialog"`, solo con el Chat encendido y `chat.reply`, que
  pide abrir la ventana. La ventana (`ChatBarWindow`) vive en la pieza de fondo del Chat (`ChatEntry`,
  `meta.background`), porque en una pantalla estrecha el botón solo existe mientras el «⋮» está abierto, y está abierta
  mientras la dirección de la pantalla a la vista lleva `?chat=` (la lista) o `?chat=<id>` (una conversación)
  (`lib/bar-window.ts`). El botón, la campana y el aviso de la app van a `/chat/window` (`?conversation=<id>` el aviso):
  una redirección de `routes.ts`, que vue-router resuelve antes de cualquier guarda, pone ese parámetro sobre la
  dirección de la pantalla a la vista como un paso más del historial. Así la pantalla no se deja (no pregunta si salir
  sin guardar), conserva lo que tenía (la cuenta de la caja) y sus propios parámetros, y el Atrás cierra la ventana.
  Elegir una conversación y **Atrás** a la lista sustituyen su paso, y también otra apertura con la ventana ya abierta
  (la tarjeta de otro mensaje, un aviso de la app): la redirección conserva el `push` con que se pidió, así que una
  guarda de `lib/bar-window.ts` la convierte en `replace`. Cerrarla vuelve atrás o, si se abrió desde un enlace, pone la
  pantalla sin la ventana en su lugar (`closeAddressWindow` de `base/frontend/lib/address-window.ts`, el mismo cierre
  que la conversación sobre la lista y el panel de la Bandeja de correo), y el Atrás no la vuelve a abrir. Es la misma ventana de la pantalla (`ConversationWindow`, con la conversación de `TeamConversation`) con la
  tabla de la pantalla (`ConversationsTable`) en su lugar mientras no hay ninguna elegida, sin buscador, filtros ni
  descarga; la tabla va en una caja con `ion-content-scroll-host`, donde el teléfono carga las filas siguientes al
  llegar al final. Al cambiar de pantalla (el enlace a la ficha) se cierra, y el Atrás la vuelve a abrir.
- **Pruebas por flujo**: en el navegador, en 390, 834 y 1440, con las capturas `chat-<pantalla>-<ancho>`.

### Lo que queda fuera

- **Cuando un negocio lo pida**, cada una en su trabajo: los avisos del navegador con el Hub cerrado (Web Push), un
  aviso propio de la app de Android cuando está cerrada, que el asistente conteste solo en el chat, una videollamada
  desde el chat (a la que se llegaría también por el enlace del correo) y poner el chat en una web que no es la del Hub
  con un código para pegar.

## Lo que NO hace, a propósito

- **No pide confirmar el correo ni una cuenta al cliente**: escribe y su mensaje llega al momento.
- **No recuerda el dispositivo con una cookie ni pide un código**: el navegador guarda la llave de su conversación, y
  el enlace de cada correo la abre en cualquier otro.
- **No enseña conversaciones por saber un correo**: solo las abre su llave, y escribir con un correo manda el enlace a
  ese correo.
- **No es una bandeja por persona**: un solo chat por negocio, sin asignar ni notas internas.
- **No usa el correo del negocio**: los correos salen del correo de ERPlora, y nadie contesta respondiendo a ellos.
- **No deja perseguir al cliente**: como mucho 3 mensajes seguidos del equipo sin que conteste.
- **No crea fichas de Clientes**: une la conversación a la que ya existe.
- **No cambia el chat de soporte de ERPlora**, que es otra pieza, la de erplora.com.
