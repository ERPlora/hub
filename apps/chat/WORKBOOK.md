# Workbook — Chat (app)
Prefijo: CHAT
Alcance MVP: transversal
Estado de la app: completa (2026-12-04)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `chat`. Se escribe **antes** que el código: no se programa nada que no
> esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde (servidor y páginas).

## Para qué sirve y para quién

El Chat deja que tus clientes te escriban por un chat, desde tu página web, escaneando un QR en tu local o desde su
propio correo, y tu equipo lo contesta en la Bandeja de correo, como cualquier correo. El cliente lo ve como un chat y
recibe cada respuesta también en su correo. El Chat usa una de las cuentas que ya tienes conectadas en la bandeja: no
pide otra contraseña.

### En detalle

- **Una sola página de chat**, en la dirección de tu negocio, a la que llevan el botón de tu web y el QR que imprimes
  para el mostrador, la mesa o el escaparate. El cliente escribe su nombre y su correo, sin cuenta ni código, y ya puede
  escribir y mandar fotos o archivos. Se ve bien en el móvil y en el ordenador, en el idioma de su navegador.
- **Todo cae en la Bandeja de correo.** Cada conversación del chat entra en la cuenta que elegiste, con la marca
  «Chat», y se atiende como un correo más: asignarla, su estado, las notas internas, la ficha de Clientes y el
  asistente son los de la bandeja. Esa cuenta va la primera en la bandeja.
- **El cliente recibe la respuesta en el chat y en su correo.** Cada respuesta le llega también por correo, en el mismo
  hilo, con un enlace para seguir en el chat; si contesta desde su correo, lo que escribe aparece en el chat.
- **El mensaje del cliente queda también en tu buzón**, como lo deja un formulario de una web: puedes contestarlo desde
  tu programa de correo de siempre y la respuesta también llega al chat.
- **La conversación se queda en su navegador.** Al volver la tiene ahí; desde otro navegador la sigue con el enlace de
  cualquier respuesta. Escribir solo su correo en otro navegador nunca enseña nada: nadie lee lo de otro por saber su
  dirección.
- **Límites contra el abuso**, por cliente y por negocio, como los de Reservas online.

Sirve igual a la peluquería (la clienta pregunta si hay hueco el sábado y manda una foto del color que quiere) y al
restaurante (un grupo pregunta por un menú cerrado): lo que cambia es lo que se contesta, no cómo.

Quién la usa:

- El **propietario** y el **administrador**: los ajustes del Chat (la cuenta, el enlace y el QR, y el botón de la web).
- Quien tiene **acceso a la cuenta del chat** en la Bandeja de correo contesta sus conversaciones, sea cual sea su
  papel: el Chat no tiene otra pantalla para el equipo.
- Del otro lado, el **cliente**, que usa la página del chat o su correo, sin cuenta.

## Referencia adoptada

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Crisp | Enlace directo a una página de chat, que puede llevar el correo del visitante | https://help.crisp.chat/en/article/how-to-create-and-customize-a-direct-link-to-your-crisp-chatbox-174pche/ |
| LiveChat | Página de chat propia, con su enlace y un QR para descargar | https://www.livechat.com/help/direct-chat-link/ |
| REVE Chat | Página de chat directa, con su enlace y su QR | https://docs.revechat.com/reve-chat-docs/integrations/direct-chat-page |
| Help Scout (Beacon) | Pide el correo antes de chatear; la copia de la conversación llega por correo | https://docs.helpscout.com/article/1233-manage-contact-settings · https://docs.helpscout.com/article/1238-chat-with-customers |
| Intercom | Formulario que exige el correo para empezar la conversación | https://www.intercom.com/help/acquire-customers/capture-high-value-prospects/require-leads-to-give-their-email-to-start-a-conversation |
| HubSpot | El chat de la web cae en la misma bandeja que el correo del equipo | https://knowledge.hubspot.com/inbox/use-the-conversations-inbox |
| Brevo | Quien ya se fue de la web recibe por correo las respuestas del chat | https://help.brevo.com/hc/en-us/articles/360011213679 |
| Tidio | Una ventana de chat propia a la que se manda a los clientes, además del botón de la web | https://www.tidio.com/features/ |

**Gana:** una sola página de chat con su enlace y su QR (LiveChat, REVE Chat, Crisp), a la que lleva también el botón
de la web (Tidio); nombre y correo antes del primer mensaje, sin código (Help Scout, Intercom); la conversación en el
navegador y las respuestas por correo con su enlace (Crisp, Help Scout, Brevo); y todo en la misma bandeja que el
correo del equipo (HubSpot), con el chat funcionando encima del correo para que se conteste también desde un programa de
correo (Help Scout, Crisp, Freshdesk).
**Por qué las demás no:** un código por correo antes de escribir obliga al cliente a salir del chat para empezar; una
bandeja aparte para el chat parte el trabajo del equipo en dos sitios; recuperar la conversación escribiendo solo el
correo deja leer lo de otro a quien conoce su dirección.

## Antes de empezar

1. Activar la **Bandeja de correo** y conectar en ella la dirección que usará el chat (por ejemplo, citas@), o
   conectarla después desde los ajustes del Chat.
2. Encender el **Chat** en «Mis apps» y abrir **Chat → Ajustes**: elegir la cuenta y pulsar **Guardar**.
3. Abrir el enlace de la página del chat en el móvil, escribir un mensaje y verlo llegar a la Bandeja de correo.

## Pantallas

### Ajustes
Solo para el propietario y el administrador. Aquí eliges la cuenta de la Bandeja de correo que usa el chat, compartes
el enlace y el QR de su página y decides si tu web enseña el botón del chat.

#### Detalle
Menú **Chat → Ajustes** (título «Chat»), solo propietario y administrador. Tres tarjetas, una debajo de otra:

- **Cuenta del chat**: cada cuenta conectada en la Bandeja de correo, por su dirección, con su casilla redonda; la del
  chat va marcada. Sin ninguna cuenta en la bandeja, en su lugar «No hay ninguna cuenta en la Bandeja de correo» con
  **Conectar cuenta**, que abre la misma ventana «Conectar una cuenta» de la bandeja; al conectarla, la cuenta aparece
  ya elegida.
- **Página del chat**: su estado, **Abierta** (con una cuenta guardada) o **Cerrada**; su dirección, con **Copiar
  enlace** junto a ella; y su QR, con **Imprimir** y **Descargar** debajo. Lo impreso es una hoja con el logo, el
  nombre del negocio, el QR y «Escanea para escribirnos».
- **Botón del chat en la web**: un interruptor, con su estado escrito debajo, «Visible» u «Oculto»; de entrada,
  visible. La web solo lo enseña si está publicada y el chat abierto.

Sin ninguna cuenta en la bandeja solo sale la primera tarjeta. Abajo, **Guardar**, que se puede pulsar en cuanto se
cambia algo. Al guardar: «Ajustes guardados.».

Mientras el Chat está encendido sin cuenta, cerrado para los clientes, la campana del propietario y del administrador
lo recuerda: «El chat está cerrado para tus clientes», con **Ir a Ajustes**.

#### Página del chat (el cliente, sin sesión)
Página `/p/<negocio>/chat` en la dirección del negocio, para cualquiera, sin iniciar sesión ni ver nada del equipo.
Arriba, el logo y el nombre del negocio y «Chat». En el idioma del navegador (inglés o español).

1. **La primera vez**, «Escríbenos» con **Nombre**, **Correo electrónico** y **Empezar**. Debajo, quién usa sus datos:
   «Tus datos los usará <negocio> para contestarte, y ERPlora los tratará por encargo de <negocio>. Lee la política de
   privacidad.», con el enlace a la política.
2. **La conversación**: la misma ventana que el chat de soporte de ERPlora. Sin mensajes todavía, «¿En qué podemos
   ayudarte?». Los mensajes del cliente a la derecha y los del negocio a la izquierda, con el nombre de quien contesta en
   el primero de cada tanda, la hora en cada uno y un separador por día («Hoy», «Ayer» o la fecha). Las fotos se ven en
   su sitio; los demás archivos son un enlace con su nombre y su tamaño. Abajo, «Escribe un mensaje…» con **Adjuntar** y
   **Enviar**, solo con su icono. Hasta 5 archivos y 20 MB por mensaje. Con la comprobación de reCAPTCHA encendida, debajo
   del cuadro y en letra pequeña: «Este sitio está protegido por reCAPTCHA y se aplican la Política de Privacidad y las
   Condiciones del Servicio de Google», con los dos enlaces a Google.
3. Con la página abierta, lo que contesta el equipo aparece solo, en unos segundos.

En el móvil ocupa la pantalla entera; en el ordenador, una columna de lectura centrada.

El enlace personal de cada respuesta por correo abre la misma página con su conversación.

Con el chat cerrado, debajo del logo y el nombre: «El chat de <negocio> no está disponible», con **Ir a la web** si el
negocio tiene su página web publicada.

#### El correo que recibe el cliente
Cada respuesta del equipo le llega como un correo de verdad, desde la dirección del chat y con el nombre de quien
contesta, en el mismo hilo («Re: Chat con <negocio>»), y con **Seguir en el chat** al pie, que abre su conversación.

#### En la Bandeja de correo
La cuenta del chat va la primera en la columna de cuentas, con «Chat del negocio» debajo de su dirección. Las
conversaciones que llegan por la página llevan la marca «Chat» y sus mensajes «Por el chat»; se abren y se contestan
como cualquier otra conversación de la bandeja.

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Ajustes | indicador | «No hay ninguna cuenta en la Bandeja de correo» con **Conectar cuenta** | el motivo + **Reintentar**; al guardar, el motivo encima de **Guardar** | «No tienes permiso» / «Esta app no está activa en este negocio» |
| Página del chat | un indicador mientras llega la conversación | «¿En qué podemos ayudarte?» | un mensaje que no sale: encima del cuadro, el motivo, con lo escrito y sus archivos conservados; la conversación que no carga: el motivo + **Reintentar** | chat cerrado: «El chat de <negocio> no está disponible»; con la app apagada, la página no existe |

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| CHAT-F01 | Encender el Chat con una cuenta de la Bandeja de correo | hecho | común |
| CHAT-F02 | Conectar una cuenta desde los ajustes del Chat | hecho | común |
| CHAT-F03 | Cambiar la cuenta del chat | hecho | común |
| CHAT-F04 | Compartir la página del chat: el enlace y el QR | hecho | común |
| CHAT-F05 | Enseñar u ocultar el botón del chat en la web | hecho | común |
| CHAT-F06 | Empezar a chatear | hecho | común |
| CHAT-F07 | Escribir y mandar fotos o archivos | hecho | común |
| CHAT-F08 | Contestar desde la Bandeja de correo | hecho | común |
| CHAT-F09 | Contestar desde el programa de correo de siempre | hecho | común |
| CHAT-F10 | El cliente contesta desde su correo | hecho | común |
| CHAT-F11 | Volver a la conversación | hecho | común |
| CHAT-F12 | Demasiados mensajes seguidos | hecho | común |
| CHAT-F13 | El chat cerrado para los clientes | hecho | común |

### CHAT-F01 Encender el Chat con una cuenta de la Bandeja de correo
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En «Mis apps», enciende **Chat** (enciende también la Bandeja de correo y Clientes si no lo estaban).
2. Abre **Chat → Ajustes**: en **Cuenta del chat** salen las cuentas conectadas en la Bandeja de correo.
3. Elige la dirección del chat y pulsa **Guardar**: «Ajustes guardados.». La página del chat pasa a **Abierta** y
   aparecen su enlace y su QR.
4. En la Bandeja de correo, esa cuenta va la primera, con «Chat del negocio» debajo.
Entra: las cuentas conectadas en la Bandeja de correo.
Sale: la cuenta del chat (solo cuál es: ninguna dirección ni contraseña propias); la cuenta, la primera en la bandeja;
aviso `chat.settings.updated`. La campana deja de recordar que el chat está cerrado.
Si falla: si la cuenta se ha desconectado de la bandeja mientras tanto, «Esa cuenta ya no está conectada en la Bandeja
de correo.» y no se guarda nada.
Implicados: EMAIL_INBOX-F01, EMAIL_INBOX-F09

### CHAT-F02 Conectar una cuenta desde los ajustes del Chat
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Chat → Ajustes**, sin ninguna cuenta en la bandeja, la tarjeta **Cuenta del chat** dice «No hay ninguna cuenta
   en la Bandeja de correo»: pulsa **Conectar cuenta**.
2. Se abre la ventana «Conectar una cuenta» de la Bandeja de correo, la misma de sus ajustes: dirección, contraseña y,
   al conectar, quién la ve.
3. Al cerrarla, la cuenta aparece en **Cuenta del chat**, ya elegida. Pulsa **Guardar**.
Entra: la dirección y la contraseña del buzón, como en la bandeja.
Sale: la cuenta conectada en la bandeja (con su aviso de la bandeja) y, al guardar, la cuenta del chat, como en
CHAT-F01.
Si falla: lo que dice la ventana de la bandeja (el servidor rechaza la contraseña, no contesta, la dirección ya está
conectada); el Chat sigue cerrado hasta guardar una cuenta.
Implicados: EMAIL_INBOX-F01, EMAIL_INBOX-F02, CHAT-F01

### CHAT-F03 Cambiar la cuenta del chat
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Cuenta del chat**, elige otra dirección y pulsa **Guardar**.
2. Las conversaciones nuevas del chat entran en la cuenta nueva, que pasa a ser la primera de la bandeja.
3. Las conversaciones que ya había siguen en su cuenta: el cliente las sigue en el chat y el equipo las contesta allí.
Entra: la cuenta elegida y la que había.
Sale: la cuenta del chat cambiada; aviso `chat.settings.updated`.
Si falla: como en CHAT-F01.
Implicados: CHAT-F01, CHAT-F11

### CHAT-F04 Compartir la página del chat: el enlace y el QR
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Página del chat**, pulsa **Copiar enlace**: «Enlace copiado».
2. Pulsa **Imprimir**: se imprime la hoja con el logo, el nombre del negocio, el QR y «Escanea para escribirnos», para
   el mostrador, la mesa o el escaparate.
3. O pulsa **Descargar**: se guarda el QR como imagen PNG.
4. Quien escanea el QR o abre el enlace llega a la página del chat.
Entra: la dirección de la página del chat, que no cambia.
Sale: nada cambia en el Hub.
Si falla: si el QR no se puede dibujar, en su lugar «No se ha podido dibujar el QR.», y **Imprimir** y **Descargar** no
se pueden pulsar; si no se puede imprimir, un aviso con el motivo.
Implicados: CHAT-F06

### CHAT-F05 Enseñar u ocultar el botón del chat en la web
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Botón del chat en la web**, mueve el interruptor («Visible» u «Oculto») y pulsa **Guardar**.
2. En la página web publicada del negocio, visible, sale abajo a la derecha un botón redondo con el icono del chat, sin
   texto («Escribir a <negocio>» como etiqueta y título), que abre la página del chat.
3. Oculto, o con el chat cerrado o apagado, la web no lo enseña.
Entra: la web publicada (Página web) y si el chat está abierto.
Sale: el ajuste guardado; aviso `chat.settings.updated`. La web lo enseña u oculta en menos de un minuto.
Si falla: sin web publicada no hay dónde enseñarlo: el interruptor se guarda igual y vale cuando se publique.
Implicados: WEBSITE-F10

### CHAT-F06 Empezar a chatear
Estado: hecho
Vertical: común
Actor: cliente (sin cuenta)
Pantalla: Página del chat
Pasos:
1. El cliente abre la página del chat: con el botón de la web, escaneando el QR o con su enlace.
2. Escribe su **Nombre** y su **Correo electrónico** y pulsa **Empezar**: sale la conversación vacía, «¿En qué podemos
   ayudarte?».
3. Escribe el primer mensaje (y, si quiere, adjunta fotos o archivos) y pulsa **Enviar**: su mensaje aparece a la
   derecha.
4. En la Bandeja de correo, en la cuenta del chat, aparece una conversación nueva con su nombre, la marca «Chat» y el
   asunto «Chat con <negocio>», en «Importantes» y sin leer; si su correo es el de una ficha de Clientes, queda unida a
   ella.
5. El mensaje queda también en la bandeja de entrada del buzón, desde la dirección del chat con el nombre del cliente y
   con su correo para responder, como lo deja un formulario de una web.
Entra: el nombre, el correo, el texto y los archivos del cliente; el idioma de su navegador.
Sale: la conversación en la bandeja, con su primer mensaje; el mismo correo en el buzón; en el navegador del cliente, la
llave de su conversación; aviso `chat.conversation.started`.
Si falla: un nombre vacío o un correo que no es una dirección sale debajo de su campo, con lo escrito conservado. Si el
mensaje no sale, encima del cuadro «No se ha podido enviar el mensaje. Lo que has escrito sigue aquí: inténtalo de
nuevo.», con el texto y los archivos conservados; repetir no lo duplica. Si la comprobación invisible de reCAPTCHA no ve
a una persona, encima del cuadro «No hemos podido comprobar que eres una persona. Vuelve a intentarlo.», con lo escrito
conservado; si Google no contesta, el mensaje sale igual. Demasiados mensajes: CHAT-F12. Chat cerrado: CHAT-F13.
Implicados: EMAIL_INBOX-F05, EMAIL_INBOX-F06, EMAIL_INBOX-F08, CHAT-F12, CHAT-F13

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
3. En la bandeja, el mensaje entra en la misma conversación, que vuelve a estar abierta si estaba cerrada, y en el
   buzón, en el mismo hilo.
4. Al pulsar una foto o un archivo, se abre o se descarga.
Entra: el texto y los archivos; la llave de su conversación.
Sale: el mensaje en la conversación de la bandeja y en el buzón.
Si falla: más de 5 archivos o de 20 MB lo dice al elegirlos. Si el mensaje no sale, como en CHAT-F06. Un archivo que ya
no está en el buzón: «Este archivo ya no está disponible.». Traer una foto o un archivo pasa la misma comprobación de
reCAPTCHA que el mensaje: si no la pasa, la foto sale como un archivo y, al pulsarlo, «No hemos podido comprobar que eres
una persona. Vuelve a intentarlo.».
Implicados: CHAT-F06, EMAIL_INBOX-F05, EMAIL_INBOX-F10

### CHAT-F08 Contestar desde la Bandeja de correo
Estado: hecho
Vertical: común
Actor: quien tiene acceso a la cuenta del chat en la Bandeja de correo
Pantalla: Bandeja de entrada (Bandeja de correo), Página del chat
Pasos:
1. En la Bandeja de correo, abre la conversación con la marca «Chat» y contesta como a cualquier correo.
2. Con la página del chat abierta, la respuesta aparece al cliente a la izquierda en unos segundos, con el nombre de
   quien contesta.
3. Le llega también a su correo, desde la dirección del chat, en el mismo hilo y con **Seguir en el chat** al pie.
Entra: la respuesta de la bandeja.
Sale: la respuesta en el chat del cliente y en su correo. El Chat no guarda nada propio: lo lee de la bandeja.
Si falla: si el correo no sale (la bandeja dice «No enviado»), la respuesta se ve igual en el chat y la bandeja permite
reintentar el correo.
Implicados: EMAIL_INBOX-F12, CHAT-F11

### CHAT-F09 Contestar desde el programa de correo de siempre
Estado: hecho
Vertical: común
Actor: cualquiera con la contraseña del buzón del chat
Pantalla: Página del chat
Pasos:
1. Alguien contesta desde su programa de correo, fuera del Hub, al mensaje del cliente que quedó en el buzón: la
   respuesta va al correo del cliente.
2. En la siguiente lectura de la bandeja, la respuesta entra en la conversación.
3. En el chat del cliente aparece a la izquierda, con el nombre con el que se envió.
Entra: la respuesta leída de la carpeta de enviados del buzón.
Sale: la respuesta en el chat del cliente.
Si falla: hasta la siguiente lectura de la bandeja (unos minutos) el chat no la enseña.
Implicados: EMAIL_INBOX-F14, EMAIL_INBOX-F05

### CHAT-F10 El cliente contesta desde su correo
Estado: hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. El cliente contesta desde su correo a una respuesta del equipo.
2. En la siguiente lectura de la bandeja, su correo entra en la misma conversación, con la marca de sin leer.
3. En el chat aparece como un mensaje suyo, a la derecha, sin el texto citado de antes.
Entra: el correo del cliente, en el hilo de la conversación.
Sale: el mensaje en la conversación de la bandeja y en el chat.
Si falla: hasta la siguiente lectura de la bandeja el chat no lo enseña.
Implicados: EMAIL_INBOX-F05, CHAT-F08

### CHAT-F11 Volver a la conversación
Estado: hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. El cliente vuelve a la página del chat en el mismo navegador: su conversación sigue ahí, con lo que el equipo
   contestó mientras tanto, abierta por el último mensaje.
2. Desde otro navegador o dispositivo, pulsa **Seguir en el chat** en cualquier respuesta que recibió por correo: se abre
   su conversación, y ese navegador la guarda desde entonces.
3. Escribir su correo en la página desde otro navegador empieza una conversación nueva, sin enseñar ninguna anterior.
Entra: la llave guardada en el navegador o la del enlace.
Sale: la conversación, para leer y seguir escribiendo.
Si falla: un enlace que ya no abre nada (la conversación se borró de la bandeja, o se desconectó su cuenta) dice
«Este enlace ya no abre ninguna conversación. Puedes empezar otra.», con el primer paso para empezar otra. Si la
conversación no se puede cargar, el motivo con **Reintentar**, y se puede seguir escribiendo.
Implicados: CHAT-F06, CHAT-F08, EMAIL_INBOX-F04, EMAIL_INBOX-F21

### CHAT-F12 Demasiados mensajes seguidos
Estado: hecho
Vertical: común
Actor: cliente
Pantalla: Página del chat
Pasos:
1. Un mismo dispositivo envía muchos mensajes seguidos, o empieza muchas conversaciones en una hora.
2. El siguiente no sale: encima del cuadro, «Has enviado muchos mensajes seguidos. Espera unos minutos y vuelve a
   intentarlo.», con lo escrito y sus archivos conservados.
3. Si el negocio recibe en una hora muchos más mensajes de los normales, de cualquier cliente: «<negocio> está recibiendo
   muchos mensajes ahora mismo. Inténtalo de nuevo en unos minutos.».
4. Pasados unos minutos, el mismo mensaje sale con **Enviar**.
Entra: el dispositivo del cliente (una huella de su dirección de red, nunca la dirección) y los mensajes del negocio.
Sale: nada entra en la bandeja ni en el buzón mientras dura el límite.
Si falla: —
Implicados: CHAT-F06, CHAT-F07

### CHAT-F13 El chat cerrado para los clientes
Estado: hecho
Vertical: común
Actor: cliente; propietario, administrador
Pantalla: Página del chat, Ajustes
Pasos:
1. Con el Chat encendido sin cuenta (nunca se eligió, o su cuenta se desconectó de la Bandeja de correo), la página del
   chat enseña el logo y el nombre del negocio y «El chat de <negocio> no está disponible», con **Ir a la web** si la
   página web está publicada; no deja escribir.
2. La web deja de enseñar el botón del chat.
3. La campana del propietario y del administrador dice «El chat está cerrado para tus clientes», con **Ir a Ajustes**.
4. Al guardar una cuenta (CHAT-F01), la página vuelve a abrirse y el aviso se va.
Entra: la cuenta del chat, o que no la hay.
Sale: la página cerrada y el aviso de la campana. Con la app apagada en «Mis apps», la página no existe, como las demás
páginas públicas de una app apagada.
Si falla: —
Implicados: CHAT-F01, CHAT-F05, EMAIL_INBOX-F04

## Servicios: lo que entra y lo que sale

Los ajustes se piden por la pantalla y por la API, con las mismas reglas y los mismos permisos. El asistente no tiene
herramientas del Chat: cuando alguien le habla del «chat de Raúl» habla de una conversación de la bandeja de WhatsApp o
de la de correo, que sí las tienen. La página del chat llama a sus propias operaciones por la puerta pública del Hub, sin
sesión, y solo a esas.

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué devuelve | Flujos |
|---|---|---|
| `chat.settings.get` | La cuenta del chat (su id y su dirección), si la página está abierta, su dirección y si la web enseña el botón | F01–F05, F13 |
| `chat.page.closed_count` | 1 si el Chat está encendido sin cuenta, cerrado para los clientes (la campana); si no, 0 | F13 |
| `chat.public.page` | Para la página y para la web: el nombre y el logo del negocio, si está abierta, si la web enseña el botón, el enlace de la política de privacidad y la dirección de la web publicada | F05, F06, F13 |
| `chat.public.messages` | Los mensajes de la conversación de una llave, del más antiguo al más nuevo y por páginas, con sus archivos | F07–F11 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Flujos |
|---|---|---|
| `chat.settings.update` | Elige la cuenta del chat y si la web enseña el botón | F01–F03, F05 |
| `chat.public.send` | Guarda un mensaje del cliente en la bandeja y en el buzón; el primero, con su nombre y su correo, empieza la conversación y da su llave; pide una clave por mensaje, y repetir no lo duplica | F06, F07, F12 |
| `chat.public.attachment` | Trae del buzón un archivo de la conversación de una llave (no guarda nada; es acción porque espera al servidor de correo fuera de toda transacción) | F07 |

### Lo que avisa

`chat.settings.updated` y `chat.conversation.started`. Llevan identificadores, nunca un nombre, un correo ni un texto
del cliente. Los mensajes los avisa la Bandeja de correo, que es donde se guardan.

### A qué reacciona y lo que necesita de otras apps

- **Bandeja de correo** (obligatoria): sus cuentas conectadas, para elegir la del chat, y su ventana de conectar una
  cuenta (F01, F02); la conversación y sus mensajes, donde se guarda todo lo del chat (F06–F11); la cuenta del chat, la
  primera en su columna, y la marca «Chat» de sus conversaciones; el enlace «Seguir en el chat» al pie de cada respuesta.
  Cuando la bandeja desconecta la cuenta del chat, la cuenta deja de existir y el Chat queda sin ella (F13), sin
  reaccionar a ningún aviso; sus ajustes y la campana se refrescan con `email_inbox.account.disconnected`.
- **Clientes** (la necesita la bandeja): la conversación se une a la ficha por el correo del cliente, como cualquier
  correo de la bandeja.
- **Página web**, solo si está activa: lee `chat.public.page` para saber si enseña el botón (F05). El Chat no la necesita.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado |
|---|---|---|---|---|
| `chat.manage` (Ajustes: la cuenta, el enlace y el QR, el botón de la web) | sí | sí | no | no |
| `chat.public` (la página del chat, sin sesión) | sí | sí | no | no |

Contestar las conversaciones del chat es de la Bandeja de correo: sus permisos y su lista de quién ve cada cuenta.
Conectar una cuenta desde el Chat pide además poder configurar la bandeja, que también tienen solo el propietario y el
administrador.

## Para quien lo mantiene

### Modelo

- `Settings` (una fila como mucho; sin ella, el Chat sin cuenta y el botón visible): `account` (FK a
  `email_inbox.Account`, nula, `SET_NULL`), `website_button` (sí de entrada), `updated_at` y `updated_by`.
- `Conversation`: una por conversación del chat. `inbox_conversation` (FK única a `email_inbox.Conversation`,
  `CASCADE`: lo que la bandeja borra, al desconectar la cuenta o al borrar los datos de un cliente, se lleva su llave),
  `token_hash` (SHA-256 de la llave, única; la llave nunca se guarda), `language` (`en` o `es`, el de la página al
  empezar) y `started_at`. El nombre y el correo del cliente son los de la conversación de la bandeja: el Chat no los
  copia.

### Reglas que no se rompen

- **Sin credenciales propias.** El Chat guarda qué cuenta usa y nada más. Todo lo que toca el correo (guardar el
  mensaje, dejarlo en el buzón, leer la conversación y traer un archivo) lo hace la Bandeja de correo con sus
  operaciones de sistema, que el Chat llama con un contexto delegado que solo puede eso; nunca escribe en sus tablas.
- **La puerta pública.** `public_pages = {"chat": "chat.public"}`: `GET /p/<slug>/chat` sirve la página, y sus
  operaciones (`chat.public.*`, permiso `chat.public`) entran por `POST /p/<slug>/api/<op>`, con la llave en el cuerpo.
  Los archivos viajan en base64 dentro del JSON, como en el chat de soporte: la puerta acepta en esas llamadas un cuerpo
  de hasta 28 MB (20 MB de archivos en base64). La entrada del primer mensaje lleva el campo trampa de Reservas online.
- **reCAPTCHA Enterprise**, invisible y por puntuación, con las claves de erplora.com (`RECAPTCHA_*`, apagado de
  fábrica): `chat.public.send` y `chat.public.attachment` son envíos (`base.public_recaptcha.RecaptchaIn`), y la página
  manda con cada uno el token de Google de su acción (`chat_public_send`, `chat_public_attachment`) en
  `recaptcha_token`, fuera del OpenAPI y de lo que recibe la operación. La puerta lo evalúa antes de ejecutarla; las
  lecturas (`chat.public.page`, `chat.public.messages`, cada 10 segundos) no. Si Google no contesta, el envío pasa y
  siguen protegiendo el campo trampa y los límites. Encendido, la página recibe la clave de sitio en su bloque
  `public-door` y su política de contenido admite los scripts de Google; apagado, nada de Google.
- **La llave.** `secrets.token_urlsafe` al empezar; el navegador la guarda por negocio en su almacenamiento local. El
  enlace personal la lleva en el fragmento (`/p/<slug>/chat#<llave>`), que el navegador nunca manda al servidor: no
  queda en los registros de acceso ni del balanceador, al contrario que una ruta. La conversación de la bandeja guarda el
  pie de sus respuestas con ese enlace en el idioma del cliente. Una llave que no casa contesta 404
  `chat.conversation_not_found`, sin nada del negocio ni de nadie.
- **Un mensaje, una vez.** Cada mensaje lleva una clave que pone la página (la misma al reintentar), que la bandeja usa
  para no guardarlo ni dejarlo en el buzón dos veces.
- **Los límites**, con `base.throttle` (la caché, sin filas), por la huella del dispositivo (HMAC de su dirección de red
  con la clave del Hub, como Reservas online): 20 mensajes cada 10 minutos y 3 conversaciones nuevas por hora por
  dispositivo, y 300 mensajes por hora por negocio. 429 `chat.too_many_messages` y `chat.busy`, en el idioma del
  visitante.
- **Sin conexión viva para el cliente**: un visitante no tiene sesión para las consultas vivas, así que la página vuelve
  a leer `chat.public.messages` cada 10 segundos mientras está a la vista, como los encargos de Pedidos online.
- **El botón de la web** lo pinta Página web sin necesitar el Chat: pregunta `chat.public.page` por su nombre y, con el
  Chat apagado o sin él, no hay botón. Su respuesta entra en la clave con la que la web guarda la página, así que un
  cambio se ve en cuanto caduca lo guardado (un minuto en el navegador).
- **Lo que se comparte.** La ventana de la conversación es `SupportChat` de `@erplora/ui`, con sus textos para un
  negocio; el enlace con su QR para imprimir y descargar, y la cabecera de la página con el logo y el nombre, son piezas
  de la plataforma que usan también Pedidos online y Reservas online. El servidor del chat de soporte de ERPlora no se
  comparte ni cambia.
- **Errores**: el sobre único en el idioma del visitante; 400 `recaptcha_failed` (reCAPTCHA no ve a una persona), 404
  `chat.conversation_not_found`, 409 `chat.closed` (la página cerrada), 422 por campo (`name`, `email`, `attachments`),
  429 `chat.too_many_messages` y `chat.busy`; en los ajustes, 409 `chat.account_gone` si la cuenta ya no está conectada.
- **Pruebas por flujo**: en el navegador, contra los servidores de correo de mentira de la Bandeja de correo
  (`tests/e2e/chat-helpers.ts`), en 390, 834 y 1440, con las capturas `chat-<pantalla>-<ancho>`.
  `chat-settings.spec.ts` recorre CHAT-F01 a F04 (`chat-settings-*`, `chat-inbox-account-*`, `chat-connect-window-*`
  y la hoja impresa, `chat-qr-sheet`); `chat-website.spec.ts`, CHAT-F05 y F13 (`chat-website-button-*`, `chat-closed-*`,
  `chat-bell-closed-*`); `chat-customer.spec.ts`, CHAT-F06, F07, F11 y F12 (`chat-start-*`, `chat-empty-*`,
  `chat-first-message-*`, `chat-inbox-new-*`, `chat-draft-photo-*`, `chat-photo-sent-*`, `chat-back-*`, `chat-lost-*`,
  `chat-too-many-*`), y `chat-replies.spec.ts`, CHAT-F08 a F10 (`chat-reply-*`, `chat-link-*`, `chat-mail-program-*`,
  `chat-email-answer-*`, `chat-inbox-thread-*`). La spec juega la lectura del buzón, y da por pasados los minutos de los
  límites de la página y el minuto en que la web guarda la respuesta del chat borrándolos de la caché: todas las visitas
  de una pasada salen de la misma dirección. El límite de 300 mensajes por hora del negocio se prueba solo en el servidor.

### Lo que queda fuera

- **Que el asistente conteste solo en el chat**: contesta una persona desde la bandeja.
- **Recuperar la conversación en otro navegador escribiendo solo el correo**: se sigue con el enlace de cada respuesta.
- **Poner el chat en una web que no es la del Hub** con un código para pegar.

## Lo que NO hace, a propósito

- **No es otra bandeja**: el equipo atiende el chat en la Bandeja de correo, con todo lo que ella tiene.
- **No guarda direcciones ni contraseñas**: usa una cuenta de la bandeja.
- **No pide código ni cuenta al cliente**: nombre y correo bastan, y las respuestas le llegan a ese correo.
- **No cambia el chat de soporte de ERPlora**, que es otra pieza, la de erplora.com.
