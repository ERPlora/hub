# Workbook — Chat (app)
Prefijo: CHAT
Alcance MVP: transversal
Estado de la app: en construcción; ningún flujo está hecho todavía
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `chat`. Se escribe **antes** que el código: no se programa nada que no
> esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde (servidor y páginas).

## Para qué sirve y para quién

El Chat deja que tus clientes te escriban desde tu página web o escaneando un QR, sin cuenta: dan su correo y su
mensaje te llega al momento. Tu equipo contesta en la pantalla del Chat y se entera por la campana, un sonido y el aviso
de la app; si nadie lo lee en 5 minutos, le llega un correo. El cliente ve la respuesta en el chat o, si no la ha visto,
en su correo.

### En detalle

- **Una sola página de chat**, en la dirección de tu negocio, a la que llevan el botón de tu web y el QR que descargas
  en los ajustes y pones donde quieras: el mostrador, la mesa o el escaparate. El cliente escribe su mensaje y su
  correo, sin cuenta ni código, y el mensaje llega al momento; también puede mandar fotos o archivos. Se ve bien en el
  móvil y en el ordenador, en el idioma de su navegador.
- **Su dispositivo queda recordado.** Al volver desde el mismo móvil u ordenador ve sus conversaciones sin dar nada
  más. Ese dispositivo solo ve lo que se escribió desde él o lo que abrió con el enlace de un correo: escribir un correo
  no enseña las conversaciones de ese correo.
- **Un solo chat por negocio.** Todo el que tiene el permiso del Chat ve todas las conversaciones y las contesta, sin
  bandejas por persona, sin asignar y sin notas internas. Cada conversación lleva el correo del cliente y está abierta o
  cerrada; un mensaje nuevo del cliente la reabre. Abrirla la da por leída para todo el equipo.
- **Te enteras al momento.** La campana del Hub cuenta las conversaciones con algo sin leer, cada Hub abierto suena con
  el timbre de la pantalla de Cocina y la app de ERPlora instalada enseña un aviso mientras está abierta. Si un mensaje
  lleva 5 minutos sin que nadie lo lea, sale un correo a quienes contestan el chat.
- **El cliente se entera aunque haya cerrado la página.** Si su página del chat no ha enseñado una respuesta en 3
  minutos, le llega por correo, con el texto y el enlace para volver a esa conversación; varias respuestas de esos
  minutos van en un solo correo. Se contesta en el chat, no respondiendo al correo.
- **La conversación se une a la ficha del cliente** cuyo correo coincide, en Clientes; borrar los datos de un cliente
  borra también sus conversaciones.
- **Contra el abuso**, la comprobación de que escribe una persona, límites de mensajes seguidos y un campo oculto para
  robots, como en Reservas online. Los archivos del chat cuentan en el espacio de ficheros de tu plan.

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
| Intercom | El correo para empezar es opcional (exigirlo quita en torno a un 30 % de las conversaciones); al cliente que no ha visto la respuesta se la manda por correo, y al equipo lo avisa con la pantalla abierta y por correo | https://www.intercom.com/help/en/articles/2301967-require-leads-to-give-their-email-to-start-a-conversation · https://www.intercom.com/help/en/articles/250-push-email-chat-and-post-notifications-for-customers · https://www.intercom.com/help/en/articles/187-how-teammates-get-notifications |
| Crisp | Recuerda el dispositivo con una cookie de 6 meses, no une conversaciones por el correo y avisa al equipo por correo de lo que no ha visto | https://help.crisp.chat/en/article/crisp-chatbox-cookie-and-ip-policy-1147xor/ · https://help.crisp.chat/en/article/how-to-persist-a-single-chatbox-conversation-across-different-devices-browsers-and-apps-1oelweq/ · https://help.crisp.chat/en/article/how-do-email-notifications-work-q3gel4/ |
| LiveChat | Página de chat propia, con su enlace y un QR para descargar | https://www.livechat.com/help/direct-chat-link/ |
| Tidio | Una ventana de chat propia además del botón de la web, y correos de aviso al equipo | https://www.tidio.com/features/ · https://help.tidio.com/hc/en-us/articles/5464880720284-Send-emails-from-Tidio |
| tawk.to | Formulario previo con el correo, opcional y sin verificarlo | http://help.tawk.to/article/using-the-pre-chat-form |
| HubSpot | El correo que da el visitante crea o une un contacto, sin verificarlo | https://knowledge.hubspot.com/inbox/create-contacts-in-your-conversations-inbox |
| Smartsupp | Avisa de que el primer mensaje retenido tras un formulario se pierde si el visitante lo cierra | https://help.smartsupp.com/chatbox/contact-form |
| Shopify Inbox | Exige iniciar sesión para hablar con el personal, para confirmar que el correo es de quien escribe | https://help.shopify.com/en/manual/inbox/chat-settings-and-appearance/settings |

**Gana:** escribir y dar el correo sin confirmarlo, con el mensaje al momento (Intercom, tawk.to, HubSpot); recordar el
dispositivo con una cookie que pone el servidor (Crisp); una sola página de chat con su enlace y su QR (LiveChat), a la
que lleva también el botón de la web (Tidio); la respuesta por correo cuando el cliente no la ha visto, varias en un solo
correo (Intercom); y al equipo, el aviso con la pantalla abierta y un correo a los pocos minutos (Intercom, Crisp,
Tidio).
**Por qué las demás no:** confirmar el correo o iniciar sesión antes de escribir (Shopify Inbox) retiene el primer
mensaje, que se pierde si el visitante cierra (Smartsupp) o si la confirmación cae en el correo no deseado; llevar el
chat encima de un buzón conectado obliga a un negocio pequeño a conectar uno; recuperar las conversaciones escribiendo
solo el correo deja leer lo de otro a quien conoce su dirección.

## Antes de empezar

1. Encender el **Chat** en «Mis apps» (enciende también Clientes si no lo estaba): el chat queda abierto a los
   clientes.
2. Abrir **Chat → Ajustes** y copiar el enlace de la página del chat o descargar su QR.
3. Abrir el enlace en el móvil, escribir un mensaje con un correo y verlo llegar a **Chat → Conversaciones**.

## Pantallas

### Conversaciones
Para todo el equipo con el permiso del Chat. Aquí están las conversaciones con tus clientes, abiertas y cerradas, la del
mensaje más reciente arriba; busca por el correo o el nombre del cliente, o filtra por estado o por sin leer. Al abrir
una, su hilo sale en una ventana: desde ahí contestas, también con fotos o archivos, y la cierras o la reabres.

#### Detalle
Menú **Chat → Conversaciones** (título «Chat»). La lista es la tabla de los tres tamaños, 50 por página. Cada fila dice
el **cliente** (el nombre de su ficha de Clientes o, sin ficha, su correo), el principio del **último mensaje**, su
**hora** (hora si es de hoy, «Ayer», o la fecha, en el reloj del negocio), el **estado** (Abierta o Cerrada) y si hay
algo **sin leer**. Buscador por correo o nombre; **Filtros**, junto al buscador (en el móvil, en una hoja sobre la
lista), con **Estado** y **Sin leer**, y **Aplicar**. Tocar la fila abre la conversación. En el móvil la tabla deja a la
vista el cliente y la hora; lo demás sale al abrir la fila con su flecha.

Al llegar un mensaje, su conversación sube arriba sola, con la marca de sin leer, en todas las pantallas abiertas.

#### Conversación (ventana)
Se abre encima de la lista, que se queda debajo; la dirección de la pantalla lleva la conversación abierta. Arriba, el
cliente (el nombre de su ficha, con el enlace a ella, o su correo) y su correo, y los botones de estado **Abierta /
Cerrada**. Debajo, el hilo: los mensajes del cliente a la izquierda y los del equipo a la derecha, con el nombre de quien
contestó en el primero de cada tanda, la hora en cada uno y un separador por día («Hoy», «Ayer» o la fecha). Las fotos se
ven en su sitio; los demás archivos son un enlace con su nombre y su tamaño. **Ver anteriores** si hay más. Abajo,
«Escribe un mensaje…» con **Adjuntar** y **Enviar**, solo con su icono; hasta 5 archivos y 20 MB por mensaje. Es la
misma ventana de conversación que ve el cliente, desde el lado del equipo.

#### La campana, el sonido y el aviso de la app
La campana de la barra superior cuenta las conversaciones con algo sin leer («2 conversaciones del chat sin leer») y
lleva a **Chat → Conversaciones**. Cada Hub abierto por alguien con el permiso del Chat suena al llegar un mensaje de un
cliente, con el timbre de la pantalla de Cocina, en cuanto alguien ha tocado la página desde que se abrió. La app de
ERPlora instalada, en el ordenador y en Android, enseña un aviso del sistema mientras está abierta, con quién escribió y
lo que escribió; al tocarlo se abre esa conversación. El Chat no lleva un botón propio en la barra superior.

#### El correo al equipo
Cuando un mensaje de un cliente lleva 5 minutos sin que nadie haya abierto su conversación, cada persona con el permiso
del Chat que tiene correo recibe uno desde el correo de ERPlora (noreply@erplora.com), con quién escribió, lo que
escribió y el enlace a la conversación en el Hub, en el idioma del negocio.

### Ajustes
Solo para el propietario y el administrador. Aquí abres o cierras el chat a tus clientes, compartes el enlace y el QR de
su página y decides si tu web enseña el botón del chat.

#### Detalle
Menú **Chat → Ajustes** (título «Chat»), solo propietario y administrador. Dos tarjetas, una debajo de otra:

- **Página del chat**: el interruptor **Abierta a los clientes**, con su estado escrito debajo, «Abierta» o «Cerrada»;
  de entrada, abierta. Su dirección, con **Copiar enlace** junto a ella, y su QR, con **Imprimir** y **Descargar**
  debajo. Lo impreso es una hoja con el logo, el nombre del negocio, el QR y «Escanea para escribirnos».
- **Botón del chat en la web**: un interruptor, con su estado escrito debajo, «Visible» u «Oculto»; de entrada,
  visible. La web solo lo enseña si está publicada y el chat abierto.

Abajo, **Guardar**, que se puede pulsar en cuanto se cambia algo. Al guardar: «Ajustes guardados.».

#### Página del chat (el cliente, sin sesión)
Página `/p/<negocio>/chat` en la dirección del negocio, para cualquiera, sin iniciar sesión ni ver nada del equipo.
Arriba, el logo y el nombre del negocio y «Chat». En el idioma del navegador (inglés o español).

1. **La primera vez**, la conversación vacía, «¿En qué podemos ayudarte?», con **Correo electrónico** encima del cuadro
   para escribir. Debajo, quién usa sus datos: «Tus datos los usará <negocio> para contestarte, y ERPlora los tratará
   por encargo de <negocio>. Lee la política de privacidad.», con el enlace a la política. El correo y el primer
   mensaje salen juntos con **Enviar**, y el correo ya no se vuelve a pedir en esa conversación.
2. **La conversación**: la misma ventana que el chat de soporte de ERPlora. Los mensajes del cliente a la derecha y los
   del negocio a la izquierda, con el nombre de quien contesta en el primero de cada tanda, la hora en cada uno y un
   separador por día. Las fotos se ven en su sitio; los demás archivos son un enlace con su nombre y su tamaño. Abajo,
   «Escribe un mensaje…» con **Adjuntar** y **Enviar**, solo con su icono. Hasta 5 archivos y 20 MB por mensaje. Con la
   comprobación de reCAPTCHA encendida, abajo a la derecha se ve la insignia de Google mientras está la conversación,
   sin ningún texto nuestro.
3. Con la página abierta, lo que contesta el equipo aparece solo, en unos segundos.
4. **Al volver** desde el mismo dispositivo, se abre su conversación más reciente; **Tus conversaciones** enseña todas
   las de ese dispositivo con el negocio, la del mensaje más reciente arriba, y **Nueva conversación** empieza otra.

En el móvil ocupa la pantalla entera; en el ordenador, una columna de lectura centrada.

El enlace del correo con una respuesta abre la misma página con esa conversación.

Con el chat cerrado, debajo del logo y el nombre: «El chat de <negocio> no está disponible», con **Ir a la web** si el
negocio tiene su página web publicada.

#### El correo que recibe el cliente
Cuando su página no ha enseñado una respuesta del equipo en 3 minutos, le llega un correo desde el correo de ERPlora
(noreply@erplora.com), con el nombre del negocio, las respuestas que no ha visto (quién las escribió, cuándo y su
texto) y **Seguir en el chat**, que abre esa conversación. Al pie dice que se contesta en el chat: responder al correo
no llega a nadie. Va en el idioma de su conversación.

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Conversaciones | indicador | «Todavía no hay ninguna conversación.»; con búsqueda o filtros, «Ninguna conversación coincide.» | el motivo + **Reintentar**; en la ventana, el motivo dentro de ella; un mensaje que no sale, el motivo encima del cuadro con lo escrito y sus archivos conservados | «No tienes permiso» / «Esta app no está activa en este negocio» |
| Ajustes | indicador | — | el motivo + **Reintentar**; al guardar, el motivo encima de **Guardar** | «No tienes permiso» / «Esta app no está activa en este negocio» |
| Página del chat | un indicador mientras llega la conversación | «¿En qué podemos ayudarte?» | un mensaje que no sale: encima del cuadro, el motivo, con lo escrito y sus archivos conservados; la conversación que no carga: el motivo + **Reintentar** | chat cerrado: «El chat de <negocio> no está disponible»; con la app apagada, la página no existe |

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| CHAT-F01 | Encender el Chat y abrirlo o cerrarlo a los clientes | no hecho | común |
| CHAT-F02 | Ver las conversaciones | no hecho | común |
| CHAT-F03 | Abrir una conversación, que queda leída para todo el equipo | no hecho | común |
| CHAT-F04 | Compartir la página: el enlace y el QR | no hecho | común |
| CHAT-F05 | Enseñar u ocultar el botón en la web | no hecho | común |
| CHAT-F06 | Empezar a chatear con el correo, sin confirmarlo | no hecho | común |
| CHAT-F07 | Escribir y mandar fotos o archivos | no hecho | común |
| CHAT-F08 | Contestar desde el Hub | no hecho | común |
| CHAT-F09 | Cerrar y reabrir una conversación | no hecho | común |
| CHAT-F10 | El cliente recibe por correo la respuesta que no ha visto | no hecho | común |
| CHAT-F11 | Volver a las conversaciones desde el mismo dispositivo o con el enlace | no hecho | común |
| CHAT-F12 | Demasiados mensajes seguidos | no hecho | común |
| CHAT-F13 | El chat cerrado para los clientes | no hecho | común |
| CHAT-F14 | Enterarse: la campana, el sonido y el aviso de la app | no hecho | común |
| CHAT-F15 | El correo al equipo si nadie lee en 5 minutos | no hecho | común |
| CHAT-F16 | Unir la conversación a la ficha por el correo | no hecho | común |
| CHAT-F17 | Borrar los datos de un cliente borra sus conversaciones | no hecho | común |

### CHAT-F01 Encender el Chat y abrirlo o cerrarlo a los clientes
Estado: no hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En «Mis apps», enciende **Chat** (enciende también Clientes si no lo estaba). Desde ese momento el chat está abierto
   a los clientes, sin nada más que configurar.
2. Abre **Chat → Ajustes**: en **Página del chat**, el interruptor **Abierta a los clientes** está encendido, con el
   enlace y el QR de la página.
3. Para cerrarlo, apaga el interruptor y pulsa **Guardar**: «Ajustes guardados.». La página del chat deja de dejar
   escribir y la web deja de enseñar el botón del chat.
4. Para abrirlo otra vez, enciende el interruptor y pulsa **Guardar**.
Entra: el interruptor de la página del chat.
Sale: los ajustes guardados; aviso `chat.settings.updated`. Las conversaciones no cambian: el equipo las sigue viendo y
contestando con el chat cerrado.
Si falla: si no se puede guardar, el motivo encima de **Guardar**, con lo cambiado conservado.
Implicados: CHAT-F05, CHAT-F13

### CHAT-F02 Ver las conversaciones
Estado: no hecho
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
Entra: la búsqueda y los filtros. Quien no ve el contacto de los clientes ve la lista sin el correo de nadie
(BASE-F119).
Sale: nada cambia.
Si falla: el motivo con **Reintentar**.
Implicados: BASE-F119

### CHAT-F03 Abrir una conversación, que queda leída para todo el equipo
Estado: no hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. En la lista, toca una conversación: se abre su ventana encima de la lista, con el cliente, su correo, su ficha de
   Clientes (con el enlace a ella) si está unida, su estado y el hilo, del mensaje más antiguo al más nuevo.
2. Los mensajes del cliente van a la izquierda y los del equipo a la derecha, con el nombre de quien contestó; las fotos
   se ven en su sitio y los demás archivos son un enlace con su nombre y su tamaño, que se abre o se descarga al
   tocarlo. **Ver anteriores** trae los más antiguos.
3. Al abrirla, la marca de sin leer se va para todo el equipo, la campana baja en todas las pantallas y ya no sale el
   correo al equipo por esa conversación.
4. **Cerrar** la ventana vuelve a la lista.
Entra: la conversación elegida. Quien no ve el contacto de los clientes la lee sin ver el correo del cliente
(BASE-F119).
Sale: la conversación leída para todo el equipo; aviso `chat.conversation.read`.
Si falla: el motivo dentro de la ventana; la lista sigue disponible. Una conversación que ya no existe (se borraron los
datos del cliente) dice «Esta conversación ya no existe.».
Implicados: CHAT-F14, CHAT-F15, BASE-F119

### CHAT-F04 Compartir la página: el enlace y el QR
Estado: no hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Página del chat**, pulsa **Copiar enlace**: «Enlace copiado».
2. Pulsa **Imprimir**: se imprime la hoja con el logo, el nombre del negocio, el QR y «Escanea para escribirnos», para
   el mostrador, la mesa o el escaparate.
3. O pulsa **Descargar**: se guarda el QR como imagen PNG, para ponerlo donde quieras.
4. Quien escanea el QR o abre el enlace llega a la página del chat.
Entra: la dirección de la página del chat, que no cambia.
Sale: nada cambia en el Hub.
Si falla: si el QR no se puede dibujar, en su lugar «No se ha podido dibujar el QR.», y **Imprimir** y **Descargar** no
se pueden pulsar; si no se puede imprimir, un aviso con el motivo.
Implicados: CHAT-F06

### CHAT-F05 Enseñar u ocultar el botón en la web
Estado: no hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Botón del chat en la web**, mueve el interruptor («Visible» u «Oculto») y pulsa **Guardar**.
2. En la página web publicada del negocio, visible y con el chat abierto, sale abajo a la derecha un botón redondo con el
   icono del chat, sin texto (con el nombre del negocio en su etiqueta y su título), que abre la página del chat.
3. Oculto, con el chat cerrado o con el Chat apagado, la web no lo enseña.
Entra: la web publicada (Página web) y si el chat está abierto.
Sale: el ajuste guardado; aviso `chat.settings.updated`. La web lo enseña u oculta en menos de un minuto.
Si falla: sin web publicada no hay dónde enseñarlo: el interruptor se guarda igual y vale cuando se publique.
Implicados: WEBSITE-F10

### CHAT-F06 Empezar a chatear con el correo, sin confirmarlo
Estado: no hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. El cliente abre la página del chat: con el botón de la web o escaneando el QR.
2. Sin conversaciones en ese dispositivo, sale la conversación vacía, «¿En qué podemos ayudarte?», con
   **Correo electrónico** encima del cuadro para escribir y, debajo, el aviso de quién usa sus datos, con el enlace a la
   política de privacidad.
3. Escribe su correo y su mensaje (y, si quiere, adjunta fotos o archivos) y pulsa **Enviar**: su mensaje aparece a la
   derecha y llega al negocio al momento, sin confirmar el correo.
4. En **Chat → Conversaciones** aparece una conversación nueva, abierta y sin leer, con su correo, o con el nombre de
   su ficha de Clientes si ese correo es el de una sola ficha.
5. Su dispositivo queda recordado: al volver a la página ve esta conversación.
Entra: el correo, el texto y los archivos del cliente; el idioma de su navegador.
Sale: la conversación con su primer mensaje; el dispositivo recordado por la página del chat; avisos
`chat.conversation.started` y `chat.message.received`. La campana, el sonido y el aviso de la app (CHAT-F14).
Si falla: un correo vacío dice «Escribe tu correo.» y uno que no es una dirección, «Escribe una dirección de correo
válida.», debajo de su campo, con lo escrito conservado. Si el mensaje no sale, encima del cuadro «No se ha podido
enviar el mensaje. Lo que has escrito sigue aquí: inténtalo de nuevo.», con el texto y los archivos conservados;
repetir no lo duplica. Si la comprobación invisible de reCAPTCHA no ve a una persona, encima del cuadro «No hemos podido
comprobar que eres una persona. Vuelve a intentarlo.», con lo escrito conservado; si Google no contesta, el mensaje
sale igual. Demasiados mensajes seguidos o el chat cerrado lo dicen encima del cuadro.
Implicados: CHAT-F11, CHAT-F12, CHAT-F13, CHAT-F14, CHAT-F16

### CHAT-F07 Escribir y mandar fotos o archivos
Estado: no hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. En su conversación, el cliente escribe y, si quiere, pulsa **Adjuntar** y elige fotos o archivos (hasta 5 y 20 MB
   por mensaje): se ven antes de enviar y se quitan de uno en uno.
2. Pulsa **Enviar** (en el ordenador, también Intro): el mensaje aparece a la derecha, con sus fotos en su sitio y sus
   archivos como enlace con su nombre y su tamaño.
3. En **Chat → Conversaciones**, la conversación sube arriba con la marca de sin leer y, si estaba cerrada, vuelve a
   **Abierta**.
4. Al tocar una foto o un archivo, se abre o se descarga.
Entra: el texto y los archivos; el dispositivo del cliente.
Sale: el mensaje en la conversación, con sus archivos en el espacio de ficheros del negocio; aviso
`chat.message.received`.
Si falla: más de 5 archivos o de 20 MB lo dice al elegirlos. Si el plan del negocio no tiene espacio para más archivos,
encima del cuadro «No se pueden recibir archivos en este chat ahora mismo. Manda el mensaje sin ellos.», con lo escrito
conservado. Si el mensaje no sale, como al empezar a chatear.
Implicados: CHAT-F06, CHAT-F09, CHAT-F14

### CHAT-F08 Contestar desde el Hub
Estado: no hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones, Página del chat
Pasos:
1. En la ventana de la conversación, escribe en «Escribe un mensaje…» y, si quieres, pulsa **Adjuntar** y elige fotos
   o archivos (hasta 5 y 20 MB por mensaje).
2. Pulsa **Enviar** (en el ordenador, también Intro): la respuesta aparece a la derecha, con tu nombre.
3. Con la página del chat abierta, la respuesta le aparece al cliente a la izquierda en unos segundos, con el nombre de
   quien contesta.
4. Si su página no la enseña en 3 minutos, le llega por correo.
Entra: el texto y los archivos de la respuesta.
Sale: la respuesta en la conversación, firmada con el nombre de quien contesta, y sus archivos en el espacio de ficheros
del negocio; aviso `chat.message.sent`. El correo al cliente si no la ve (CHAT-F10).
Si falla: si no sale, el motivo encima del cuadro, con lo escrito y sus archivos conservados; repetir no la duplica. Sin
espacio en el plan para sus archivos, «No queda espacio para ese archivo: tu plan incluye …».
Implicados: CHAT-F10

### CHAT-F09 Cerrar y reabrir una conversación
Estado: no hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. En la ventana de la conversación, pulsa **Cerrada** (resuelta) o **Abierta**.
2. La lista lo enseña al momento en todas las pantallas.
3. Si el cliente vuelve a escribir, la conversación vuelve a **Abierta** sola.
Entra: el estado elegido.
Sale: aviso `chat.conversation.status_changed`. El cliente no ve el estado y puede seguir escribiendo.
Si falla: el motivo dentro de la ventana; el estado no cambia.
Implicados: CHAT-F07

### CHAT-F10 El cliente recibe por correo la respuesta que no ha visto
Estado: no hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se ve en el correo del cliente)
Pasos:
1. Alguien del equipo contesta y la página del chat del cliente no enseña esa respuesta en 3 minutos: la ha cerrado,
   está en otra pestaña o su dispositivo está apagado.
2. Le llega un correo desde el correo de ERPlora (noreply@erplora.com), con el nombre del negocio, las respuestas que no
   ha visto y **Seguir en el chat**, que abre esa conversación en la página del chat.
3. Varias respuestas de esos 3 minutos van en un solo correo, y una respuesta que ya fue por correo no se repite.
4. Si la página enseña la respuesta antes, a la vista, no sale ningún correo.
5. El correo dice que se contesta en el chat: responder a ese correo no llega a nadie.
Entra: las respuestas del equipo y lo que la página del cliente ha enseñado.
Sale: el correo, en el idioma de la conversación; la conversación no cambia.
Si falla: si el correo no sale, se vuelve a intentar al minuto siguiente, sin repetir lo que ya salió.
Implicados: CHAT-F08, CHAT-F11

### CHAT-F11 Volver a las conversaciones desde el mismo dispositivo o con el enlace
Estado: no hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. El cliente vuelve a la página del chat desde el mismo móvil u ordenador: se abre su conversación más reciente, con lo
   que el equipo contestó mientras tanto.
2. **Tus conversaciones** enseña todas las de ese dispositivo con el negocio, la del mensaje más reciente arriba; tocar
   una la abre, y **Nueva conversación** empieza otra, con su correo como la primera vez.
3. Desde otro dispositivo, toca **Seguir en el chat** en un correo con una respuesta: se abre esa conversación, y ese
   dispositivo la recuerda desde entonces.
4. Dar su correo en otro dispositivo empieza una conversación nueva, sin enseñar ninguna anterior.
Entra: el dispositivo recordado o el enlace del correo.
Sale: las conversaciones del dispositivo, para leer y seguir escribiendo. El dispositivo se recuerda 6 meses desde su
última visita.
Si falla: un enlace que ya no abre nada (se borraron los datos del cliente) dice «Este enlace ya no abre ninguna
conversación. Puedes empezar otra.», con lo necesario para empezar otra. Si las conversaciones no se pueden cargar, el
motivo con **Reintentar**, y se puede seguir escribiendo.
Implicados: CHAT-F06, CHAT-F10, CHAT-F17

### CHAT-F12 Demasiados mensajes seguidos
Estado: no hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. Un mismo dispositivo envía muchos mensajes seguidos, o empieza muchas conversaciones en una hora.
2. El siguiente no sale: encima del cuadro, «Has enviado muchos mensajes seguidos. Espera unos minutos y vuelve a
   intentarlo.», con lo escrito y sus archivos conservados.
3. Si el negocio recibe en una hora muchos más mensajes de los normales, de cualquier cliente, encima del cuadro sale
   el nombre del negocio con «… está recibiendo muchos mensajes ahora mismo. Inténtalo de nuevo en unos minutos.».
4. Pasados unos minutos, el mismo mensaje sale con **Enviar**.
Entra: el dispositivo del cliente (una huella de su dirección de red, nunca la dirección) y los mensajes del negocio.
Sale: nada entra en la conversación mientras dura el límite.
Si falla: —
Implicados: CHAT-F06, CHAT-F07

### CHAT-F13 El chat cerrado para los clientes
Estado: no hecho
Vertical: común
Actor: cliente; propietario, administrador
Pantalla: Página del chat, Ajustes
Pasos:
1. Con el chat cerrado en sus ajustes, la página del chat enseña el logo y el nombre del negocio y que su chat no está
   disponible, con **Ir a la web** si la página web está publicada; no enseña conversaciones ni deja escribir.
2. La web deja de enseñar el botón del chat.
3. El equipo sigue viendo y contestando las conversaciones que ya había; al cliente le llegan sus respuestas por correo.
4. Al abrirlo otra vez, la página vuelve a dejar escribir y el botón vuelve a la web.
Entra: el interruptor de la página del chat.
Sale: la página cerrada. Con la app apagada en «Mis apps», la página no existe, como las demás páginas públicas de una
app apagada.
Si falla: un mensaje que salía mientras se cerraba no se guarda, y la página pasa a decir que el chat no está
disponible.
Implicados: CHAT-F01, CHAT-F05, CHAT-F10

### CHAT-F14 Enterarse: la campana, el sonido y el aviso de la app
Estado: no hecho
Vertical: común
Actor: propietario, administrador, responsable, empleado
Pantalla: Conversaciones
Pasos:
1. Al llegar un mensaje de un cliente, la campana del Hub cuenta las conversaciones con algo sin leer («2 conversaciones
   del chat sin leer») y lleva a **Chat → Conversaciones**.
2. Cada Hub abierto suena con el timbre de la pantalla de Cocina. El navegador solo deja sonar a una página que alguien
   ha tocado desde que se abrió: hasta ese primer toque o tecla, el sonido espera.
3. En la app de ERPlora instalada, en el ordenador y en Android, sale un aviso del sistema mientras está abierta, con
   quién escribió y lo que escribió; al tocarlo se abre esa conversación.
4. En cuanto alguien abre la conversación, la campana baja en todas las pantallas.
Entra: los mensajes de los clientes.
Sale: el contador de la campana y los avisos del dispositivo; nada cambia.
Si falla: sin conexión, la campana y los avisos se ponen al día al volver; un sonido perdido mientras tanto no se repite.
Implicados: CHAT-F03, CHAT-F06, CHAT-F07, la campana de la barra superior, los avisos de la app instalada

### CHAT-F15 El correo al equipo si nadie lee en 5 minutos
Estado: no hecho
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
Sale: el correo, en el idioma del negocio; la conversación no cambia. Quien no ve el contacto de los clientes recibe el
correo sin el del cliente (BASE-F119).
Si falla: si el correo no sale, se vuelve a intentar al minuto siguiente; a quien ya le llegó no se le repite.
Implicados: CHAT-F03, CHAT-F14, BASE-F119

### CHAT-F16 Unir la conversación a la ficha por el correo
Estado: no hecho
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
Estado: no hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se borra desde la ficha, en Clientes)
Pasos:
1. En Clientes se borran los datos personales de una ficha.
2. Todas las conversaciones del chat unidas a esa ficha se borran, con sus mensajes y sus archivos, y salen de la lista.
3. Si el cliente vuelve a escribir, empieza una conversación nueva.
Entra: el aviso `customer.customer.erased`.
Sale: las conversaciones, sus mensajes y sus archivos, borrados; aviso `chat.conversation.erased` por cada una.
Si falla: el aviso se vuelve a intentar; repetirlo no cambia nada.
Implicados: CUSTOMER-F16

## Servicios: lo que entra y lo que sale

El asistente no tiene herramientas del Chat: cuando alguien le habla del «chat de Raúl» habla de una conversación de la
Bandeja de WhatsApp o de la de correo, que sí las tienen. La página del chat llama a sus propias operaciones por la
puerta pública del Hub, sin sesión, y solo a esas.

El correo del cliente solo sale a quien ve el contacto de los clientes (BASE-F119): a cualquier otro le llega vacío, la
lista nombra una conversación sin ficha por el correo enmascarado («a•••@gmail.com») y la búsqueda solo mira los
nombres de las fichas.

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué devuelve | Flujos |
|---|---|---|
| `chat.settings.get` | Si el chat está abierto a los clientes, la dirección de su página y si la web enseña el botón | F01, F04, F05 |
| `chat.conversation.list` | Las conversaciones, la del mensaje más reciente arriba, con búsqueda por correo o nombre de la ficha y filtros de estado y sin leer | F02 |
| `chat.conversation.get` | Una conversación: el cliente, su correo, la ficha unida, el estado y si tiene algo sin leer | F03, F09 |
| `chat.message.list` | Los mensajes de una conversación por páginas, del más nuevo hacia atrás, con quién los escribió y sus archivos | F03, F08 |
| `chat.attachment.get` | Un archivo de un mensaje, para abrirlo o descargarlo | F03 |
| `chat.conversation.count_unread` | Cuántas conversaciones tienen algo sin leer: lo cuenta la campana | F14 |
| `chat.conversation.notices` | Las conversaciones con algo sin leer, de la más reciente a la más antigua, con quién escribió, lo último que escribió y cuándo: el aviso del dispositivo y el sonido | F14 |
| `chat.public.page` | Para la página y para la web: el nombre y el logo del negocio, si está abierta, si la web enseña el botón, el enlace de la política de privacidad y la dirección de la web publicada | F05, F06, F13 |
| `chat.public.conversations` | Las conversaciones de este dispositivo, la del mensaje más reciente arriba, con su último mensaje; renueva el recuerdo del dispositivo | F11 |
| `chat.public.messages` | Los mensajes de una conversación de este dispositivo, por páginas, con sus archivos | F07, F08, F11 |
| `chat.public.attachment` | Un archivo de una conversación de este dispositivo | F07, F08 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Flujos |
|---|---|---|
| `chat.settings.update` | Abre o cierra el chat a los clientes y decide si la web enseña el botón | F01, F05, F13 |
| `chat.message.send` | Guarda una respuesta del equipo con su texto y sus archivos, firmada con el nombre de quien contesta; pide una clave por mensaje, y repetir no la duplica | F08 |
| `chat.conversation.read` | Da la conversación por leída para todo el equipo y deja sin salir el correo al equipo que esperaba | F03 |
| `chat.conversation.set_status` | Abierta o cerrada | F09 |
| `chat.public.send` | Guarda un mensaje del cliente con sus archivos; el primero, con su correo, empieza la conversación, la une a la ficha de ese correo y recuerda el dispositivo; uno nuevo reabre la conversación cerrada; pide una clave por mensaje, y repetir no lo duplica | F06, F07, F12, F16 |
| `chat.public.open` | Une al dispositivo la conversación del enlace de un correo | F11 |
| `chat.public.read` | Apunta hasta qué respuesta del equipo ha enseñado la página a la vista, para no mandarla por correo | F08, F10 |

Del sistema (sin ruta pública):

| Operación | Quién la llama | Flujos |
|---|---|---|
| `chat.reply_email.next_due` | el planificador: cuándo toca el siguiente correo al cliente | F10 |
| `chat.reply_email.run` | la tarea programada de cada minuto que manda los correos al cliente | F10 |
| `chat.reply_email.claim`, `chat.reply_email.record` | cada correo al cliente: lo toma y apunta hasta qué respuesta llevaba | F10 |
| `chat.team_alert.next_due` | el planificador: cuándo toca el siguiente correo al equipo | F15 |
| `chat.team_alert.run` | la tarea programada de cada minuto que manda los correos al equipo | F15 |
| `chat.team_alert.claim`, `chat.team_alert.record` | cada correo al equipo: lo toma y apunta que salió | F15 |
| `chat.conversation.claim_for_customer`, `chat.conversation.release_customer` | las reacciones a Clientes | F16 |
| `chat.conversation.move_customer` | las reacciones a Clientes | F16 |
| `chat.conversation.erase_for_customer` | las reacciones a Clientes | F17 |

### Lo que avisa

`chat.settings.updated`, `chat.conversation.started`, `chat.message.received`, `chat.message.sent`,
`chat.conversation.read`, `chat.conversation.status_changed`, `chat.conversation.customer_linked` y
`chat.conversation.erased`. Llevan identificadores, nunca un correo, un nombre ni un texto del cliente.

### A qué reacciona y lo que necesita de otras apps

- **Clientes** (obligatoria): `customer.customer.created`, `customer.customer.updated` y `customer.customer.restored`
  unen las conversaciones sin ficha de ese correo (F16); `customer.customer.merged` las pasa a la ficha que queda (F16);
  `customer.customer.deleted` las deja sin ficha y otra ficha viva del correo las reclama (F16);
  `customer.customer.erased` las borra con sus mensajes y sus archivos (F17). Lee las fichas por su correo y nunca crea
  una.
- **Página web**, solo si está activa: lee `chat.public.page` para saber si enseña el botón (F05). El Chat no la
  necesita.

### Quién la usa

- **Automatizaciones**: sus avisos pueden poner en marcha una automatización (FLOW-F21). Contestar a un cliente y
  cerrar o reabrir una conversación no son pasos de una automatización: los hace una persona.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado |
|---|---|---|---|---|
| `chat.reply` (ver las conversaciones, abrir sus archivos, contestarlas, cerrarlas y reabrirlas) | sí | sí | sí | sí |
| `chat.manage` (Ajustes: abrir o cerrar el chat, el enlace y el QR, el botón de la web) | sí | sí | no | no |
| `chat.public` (la página del chat, sin sesión) | sí | sí | no | no |

Las operaciones del sistema piden `chat.receive`, que ningún papel tiene.

## Para quien lo mantiene

### Modelo

Todas las claves son UUIDv7.

- `Settings` (una fila como mucho; sin ella, el chat abierto y el botón visible): `is_open` (abierto de entrada, también
  en la base), `website_button` (sí de entrada), `updated_at` y `updated_by`. La tabla `chat_settings` se conserva.
- `Conversation`: `email` (el que dio el cliente), `customer` (FK nula a la ficha, `SET_NULL`), `status` (abierta o
  cerrada), `language` (`en` o `es`, el de la página al empezar), `token_hash` (SHA-256 de la llave del enlace, única),
  `started_at`, `last_message_at` y `last_message_preview` (para la lista), `unread_since` (el primer mensaje del cliente
  sin leer; nulo, leída), `customer_seen_at` (hasta dónde enseñó la página las respuestas), `customer_emailed_until`
  (hasta dónde fueron por correo), `team_alerted_at`, los arriendos de las dos tareas, `email_claimed_until` y
  `alert_claimed_until`, y `updated_at`. La tabla `chat_conversation` se conserva.
- `Message`: `conversation`, `author` (cliente o equipo), `author_name` (la firma de quien contesta, al escribir),
  `text`, `client_key` (única: un reintento no duplica) y `created_at`.
- `Attachment`: `message`, `name`, `content_type`, `size` y `file_key` (`chat/<id>` en `storages["hub_files"]`, bajo el
  prefijo del negocio); sin deduplicar.
- `Device` (`key_hash`, el SHA-256 de la llave del dispositivo, única) y `DeviceConversation` (única por dispositivo y
  conversación): lo que empezó el dispositivo y lo que abrió con un enlace.
- La copia del negocio (`blueprint_stays`) deja fuera las conversaciones, sus mensajes, sus archivos y los
  dispositivos, que son historia.
- Las columnas que el Chat dejó de usar (`account` de `chat_settings` e `inbox_conversation` de `chat_conversation`)
  siguen en la base, sin uso, hasta que salgan en un despliegue posterior, como exige
  `base/tests/test_migration_safety.py`.

### Reglas que no se rompen

- **La puerta pública.** `public_pages = {"chat": "chat.public"}`: `GET /p/<slug>/chat` sirve la página, y sus
  operaciones (`chat.public.*`, permiso `chat.public`) entran por `POST /p/<slug>/api/<op>`. Los archivos viajan en
  base64 dentro del JSON, como en el chat de soporte: la puerta acepta en esas llamadas un cuerpo de hasta 28 MB (20 MB
  de archivos en base64). El primer mensaje lleva el campo trampa (`website`) de Reservas online.
- **El dispositivo**, con una cookie que pone el servidor, porque Safari borra a los 7 días sin uso lo que la página
  guarda por su cuenta. `chat_device`, `HttpOnly`, `SameSite=Lax`, `Secure` como la sesión
  (`SESSION_COOKIE_SECURE`), con la ruta `/p/<slug>/` y 183 días; su valor, `secrets.token_urlsafe(32)`, del que el Hub
  guarda solo el SHA-256. La pone `base/public_door.py` en su respuesta, solo si la llamada sale bien; se crea en
  `chat.public.send` y `chat.public.open`, se renueva en `chat.public.conversations` y se lee de la petición. Un
  dispositivo solo ve sus `DeviceConversation`: dar un correo nunca enseña las conversaciones de ese correo.
- **La llave del enlace.** HMAC de la clave del Hub sobre el id de la conversación, de la que se guarda el SHA-256.
  Va en el fragmento (`/p/<slug>/chat#<llave>`), que el navegador nunca manda al servidor con la página: no queda en los
  registros de acceso ni del balanceador. `chat.public.open` la canjea y une la conversación al dispositivo. Una llave
  que no casa contesta 404 `chat.conversation_not_found`, sin nada del negocio ni de nadie.
- **reCAPTCHA Enterprise**, invisible y por puntuación, con las claves de erplora.com (`RECAPTCHA_*`, apagado de
  fábrica): `chat.public.send` es un envío (`base.public_recaptcha.RecaptchaIn`), con el token de su acción
  (`chat_public_send`) en `recaptcha_token`, fuera del OpenAPI y de lo que recibe la operación, y está entre los que
  pasan si Google no contesta (`fail_open_on_unavailable`); siguen protegiendo el campo trampa y los límites. Las
  lecturas y `chat.public.open` y `chat.public.read` no lo llevan.
- **Un mensaje, una vez.** Cada mensaje lleva una clave que pone la página o la ventana del equipo (la misma al
  reintentar): `Message.client_key` es única.
- **Los límites**, con `base.throttle` (la caché, sin filas), por la huella del dispositivo (HMAC de su dirección de red
  con la clave del Hub, como Reservas online): 20 mensajes cada 10 minutos y 3 conversaciones nuevas por hora por
  dispositivo, y 300 mensajes por hora por negocio. 429 `chat.too_many_messages` y `chat.busy`, en el idioma del
  visitante.
- **Sin conexión viva para el cliente.** Un visitante no tiene sesión para las consultas vivas: la página vuelve a leer
  `chat.public.messages` cada 10 segundos mientras está a la vista. Cuando pinta respuestas nuevas del equipo con la
  pestaña a la vista llama a `chat.public.read` con hasta cuál llegó; el servidor sube `customer_seen_at`, nunca lo
  baja ni lo pone más allá de ahora (un reloj adelantado de la página no deja sin correo las respuestas siguientes).
- **Leída para todos.** `unread_since` se pone con el primer mensaje del cliente sin leer; `chat.conversation.read` lo
  vacía y deja `team_alerted_at` vacío, así que el siguiente mensaje sin leer vuelve a avisar.
- **Los correos** salen por `base.business_mail.send` con el mailer de la plataforma (`MAILERS["default"]`, desde
  `noreply@erplora.com`), sin `Reply-To` ni adjunto: `Letter` los lleva opcionales y `send` solo los pone si vienen. Se
  entregan tras el COMMIT (`base.outbound`) con el patrón de los correos de Facturación: tomar, soltar la transacción,
  enviar y apuntar.
  - Al cliente: un correo por conversación con todas las respuestas posteriores a `customer_seen_at` y a
    `customer_emailed_until`, en su `language`, con el enlace a su conversación (la dirección pública del negocio,
    `p/<slug>/chat#<llave>`); al apuntarlo sube `customer_emailed_until`.
  - Al equipo: uno por conversación y persona, a la gente del negocio con usuario, correo y el permiso `chat.reply`; al
    apuntarlo se pone `team_alerted_at`. Sin la dirección del cliente para quien no ve el contacto de los clientes.
- **Las tareas programadas**, cada minuto las dos, cada una con su consulta `pending` y tomando las conversaciones con
  `SKIP LOCKED` y su arriendo:
  - el correo al cliente (`chat.reply_email.run`): toca cuando la respuesta del equipo más antigua posterior a
    `customer_seen_at` y a `customer_emailed_until` cumple 3 minutos;
  - el correo al equipo (`chat.team_alert.run`): toca cuando `unread_since` cumple 5 minutos con `team_alerted_at`
    vacío.
- **Clientes.** `requires = ["customer"]`. «La única ficha viva con ese correo, sin distinguir mayúsculas» es una pieza
  de `apps/customer` que comparte con la Bandeja de correo. `events.py` declara `REACTIONS` y `react`, como la Bandeja
  de correo: `created`, `updated` y `restored` → `claim_for_customer`; `merged` → `move_customer`; `deleted` →
  `release_customer`; `erased` → `erase_for_customer`, que borra los ficheros del almacén tras el COMMIT.
- **La campana, el sonido y el aviso**, calcados de la Bandeja de WhatsApp: un `BellCounter` `unread` hacia
  `/chat/conversations`, con el permiso `chat.reply`, que se refresca con `chat.message.received`,
  `chat.conversation.read` y `chat.conversation.erased`, y un `DeviceNotice` `unread` hacia
  `/chat/conversations?conversation={id}`. El sonido, desde una ruta de fondo, `/chat/ring` (`meta.background`, como
  el anfitrión de impresión de Impresión), que sigue `chat.conversation.notices` con `limit: 1` y toca el timbre común
  de `@erplora/ui` cuando llega un `at` posterior; el primer resultado solo aprende. Nada nuevo en `ERPlora/live`.
- **La pantalla del equipo.** La lista es `DataTable`; la conversación se abre en su ventana sobre la lista con
  `?conversation=`, como en la Bandeja de correo. El hilo y el cuadro de contestar son `SupportChat` de `@erplora/ui`,
  el mismo de la página del cliente y del chat de soporte, con `side: 'agent'` en el Hub y `side: 'customer'` en la
  página; el enlace con su QR para imprimir y descargar, y la cabecera de la página con el logo y el nombre, son piezas de
  la plataforma que usan también Pedidos online y Reservas online. El servidor del chat de soporte de ERPlora no se
  comparte ni cambia.
- **Los archivos** pasan por `base.queries.files.refuse_past_the_plans_space` al guardarse, los del cliente y los del
  equipo, y los sirven solo las operaciones del Chat. A la página del cliente el rechazo le llega con su propio texto,
  no con el del plan del negocio.
- **Fuera del asistente.** Todas las operaciones llevan `ai=INTERNAL`; `chat.message.send` y
  `chat.conversation.set_status`, además, `risk: high` con una descripción «Not an assistant tool…», para que tampoco
  las haga sola una automatización.
- **Errores**: el sobre único en el idioma del visitante; 400 `recaptcha_failed` (reCAPTCHA no ve a una persona), 404
  `chat.conversation_not_found` (una conversación que el dispositivo no tiene o un enlace que no abre ninguna) y
  `chat.file_not_found`, 409 `chat.closed` (la página cerrada), 422 por campo (`email`, `text`, `attachments`), 429
  `chat.too_many_messages` y `chat.busy`, y 503 `chat.file_not_kept` y `chat.file_unavailable` cuando el almacén de
  ficheros no guarda o no da un archivo; en el Hub, 409 `base.file_no_space` sin espacio en el plan.
- **Pruebas por flujo**: en el navegador, en 390, 834 y 1440, con las capturas `chat-<pantalla>-<ancho>`.

### Lo que queda fuera

- **Después de este corte, cada una en su trabajo**: recuperar las conversaciones en otro dispositivo con un código de 6
  dígitos que llega al correo, bloquear a un visitante y borrar las conversaciones a los 365 días de su último mensaje.
- **Cuando un negocio lo pida**: los avisos del navegador con el Hub cerrado (Web Push), un aviso propio de la app de
  Android cuando está cerrada, que el asistente conteste solo en el chat y poner el chat en una web que no es la del Hub
  con un código para pegar.

## Lo que NO hace, a propósito

- **No pide confirmar el correo ni una cuenta al cliente**: escribe y su mensaje llega al momento.
- **No enseña conversaciones por saber un correo**: un dispositivo solo ve lo que se escribió desde él o lo que abrió con
  el enlace de un correo.
- **No es una bandeja por persona**: un solo chat por negocio, sin asignar ni notas internas.
- **No usa el correo del negocio**: los correos salen del correo de ERPlora, y nadie contesta respondiendo a ellos.
- **No crea fichas de Clientes**: une la conversación a la que ya existe.
- **No cambia el chat de soporte de ERPlora**, que es otra pieza, la de erplora.com.
