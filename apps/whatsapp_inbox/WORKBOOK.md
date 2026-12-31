# Workbook — Bandeja de WhatsApp (app)
Prefijo: WHATSAPP_INBOX
Alcance MVP: transversal
Estado de la app: completa (2026-11-01)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `whatsapp_inbox`. Se escribe **antes** que el código:
> no se programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en
> verde (servidor y páginas).

## Para qué sirve y para quién

La Bandeja de WhatsApp pone dentro del Hub el WhatsApp del negocio: cada cliente que escribe a tu número tiene una
conversación, y tu equipo la lee y contesta desde aquí, sin coger el móvil. La une a su ficha de Clientes, deja
asignarla a alguien, marcarla abierta, pendiente o cerrada y dejar notas internas. Pasadas 24 horas desde el último
mensaje del cliente, solo se le puede escribir con una plantilla aprobada por Meta.

### En detalle

La Bandeja de WhatsApp pone dentro del Hub el WhatsApp del negocio: cada cliente que escribe al
número del negocio tiene **una conversación**, con todos sus mensajes, y el equipo la lee y **contesta
desde el Hub**, sin coger el móvil. Reconoce a la persona por su número y une la conversación a su
ficha de Clientes; deja **asignar** cada conversación a alguien del equipo, marcarla **abierta,
pendiente o cerrada** y dejar **notas internas** que el cliente nunca ve. Pasadas 24 horas desde el
último mensaje del cliente, WhatsApp solo deja escribir con una **plantilla aprobada por Meta**: la
bandeja lo sabe y ofrece las plantillas del negocio, que se crean, editan y borran en sus Ajustes.

Sirve igual a la peluquería (la clienta que pide hora) y al restaurante (el comensal que pregunta por
una mesa): lo que cambia es lo que se contesta, no cómo.

Quién la usa:

- El **propietario** y el **administrador**: todo, también ver el estado del número, gestionar las
  plantillas (Ajustes) y borrar los datos de un número.
- El **responsable**: lee, contesta, asigna a cualquiera, cambia el estado y deja notas.
- El **empleado**: lee, contesta, se asigna a sí mismo, cambia el estado y deja notas.
- Del otro lado, el **cliente** solo usa su WhatsApp.

El dueño puede seguir contestando desde la app WhatsApp Business de su móvil: lo que escribe allí
aparece en la conversación como mensaje del negocio (coexistencia de Meta).

## Referencia adoptada

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Square Messages | Bandeja en el panel y en el TPV: se elige la conversación y se contesta; pide consentimiento antes de escribir primero a un móvil | https://squareup.com/help/us/en/article/8415-reply-to-customers-with-square-messages |
| Shopify Inbox | Conversaciones abiertas/cerradas, se cierran y reabren a mano; se asignan solo a quien tiene permiso de chat | https://help.shopify.com/en/manual/inbox/conversations |
| Fresha (Client Connect) | Bandeja de clientes: contestar, abierta/cerrada, sin leer y notas internas para el equipo | https://www.fresha.com/help-center/knowledge-base/messaging/102320-manage-client-messages-in-client-connect |
| Vagaro Connect | Mensajes de ida y vuelta con clientes desde el panel | https://www.vagaro.com/en-au/pro/updates/vagaro-connect |
| Odoo (WhatsApp) | Contesta libre dentro de 24 h del último mensaje del cliente; después, solo plantilla aprobada. Las plantillas se escriben en Odoo y se mandan a Meta con «Submit for Approval» | https://odoo.com/pt_BR/forum/ajuda-1/v183-how-can-i-send-a-whatsapp-message-to-my-customer-after-24-hours-285255 |
| Zendesk | Abierta / pendiente (esperando al cliente) / resuelta; cuando el cliente contesta, vuelve a abierta | https://www.eesel.ai/blog/zendesk-ticket-status-lifecycle |
| Intercom | Notas internas en la conversación que no cambian su estado; abrir, posponer, cerrar | https://community.intercom.com/inbox-9/snoozed-conversations-reopen-when-adding-a-note-8095 |
| Front | Comentarios internos en línea con la conversación, solo para el equipo | https://www.getmacha.com/blog/front-comments-and-mentions-explained |
| Meta (WhatsApp Business Platform) | Ventana de 24 h desde el último mensaje del cliente; fuera, solo plantillas | https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages |
| SleekFlow / Chakra (bandejas de WhatsApp) | Opt-in obligatorio antes de escribir; «me la quedo» con aviso de choque entre agentes | https://help.sleekflow.io/whatsapp/whatsapp-message-opt-in · https://chakrahq.com/article/whatsapp-shared-inbox-for-customer-support-teams/ |
| ManyChat, Intercom, Zendesk, Gorgias, Callbell, Chat Data, Jelou, Moveo (respuesta automática y persona) | Callan la respuesta automática cuando contesta una persona, también desde el móvil en Chat Data, Jelou y Moveo; vuelve pasado un rato (de 30 minutos a 24 horas en ManyChat, de 15 minutos a 4 horas en Jelou), al cerrar la conversación (Zendesk, Callbell) o con un botón (ManyChat) | https://docs.jelou.ai/en/connect/settings/coexistence · https://community.manychat.com/general-q-a-43/ai-stop-when-manager-5828 · https://www.eesel.ai/blog/ai-support-agent-human-takeover |
| WATI, Respond.io, Twilio, Gupshup, AiSensy, Interakt, Zoko (plantillas) | Crear, editar y borrar la plantilla en su propio panel, con ejemplos de las variables, y ver el veredicto de Meta en la lista | https://support.wati.io/en/articles/11463217-how-to-create-a-whatsapp-template-message |

**Gana:** una bandeja desde la que se contesta (Square, Shopify, Fresha, Vagaro, Odoo), con tres
estados (abierta, pendiente, cerrada) donde un mensaje nuevo del cliente reabre la conversación
(Zendesk), asignación a quien puede leer la bandeja con «Asignármela» que no pisa a otro (Shopify,
Chakra), notas internas en el hilo (Fresha, Intercom, Front), la regla de Meta de las 24 horas
hecha cumplir en el servidor y las plantillas gestionadas en la propia app (Odoo, WATI y Respond.io).
**Por qué las demás no:** contestar solo desde el móvil obliga a coger el
teléfono y deja la bandeja en solo lectura; dos estados (Shopify) no distinguen «espero al cliente»
de «está hecho»; asignar tecleando un identificador no lo usa nadie; mandar a
WhatsApp Manager a crear las plantillas saca al dueño de la app para lo que hace a diario.

## Antes de empezar

1. Activar **Clientes**: la bandeja no se enciende sin ella (une cada conversación a su ficha).
2. Conectar el número de WhatsApp Business del negocio en **Bandeja de WhatsApp → Ajustes → Conectar
   WhatsApp**: se abre la ventana de Meta, se entra con Facebook y se elige el número (la cuenta de
   WhatsApp y el enlace con Meta los guarda erplora.com).
3. Crear las plantillas en **Ajustes → Plantillas de Meta → Añadir plantilla** (o en WhatsApp Manager) y
   esperar a que Meta las apruebe: las de WhatsApp Manager aparecen solas en la misma lista.
4. Escribir al número desde otro móvil y comprobar que la conversación aparece en la bandeja.

## Pantallas

### Bandeja de entrada
Aquí están las conversaciones con tus clientes, primero la de actividad más reciente, con su estado, a quién está
asignada y cuántos mensajes quedan sin leer. Busca por contacto o teléfono (por teléfono, solo quien ve el contacto
de los clientes), o filtra por estado, asignación o sin leer. Al abrir una, su hilo sale en un panel encima de la lista: desde ahí contestas, envías una plantilla, la
asignas, cambias su estado o dejas una nota interna. Encima de la lista, los avisos del número.

#### Detalle
Menú **Bandeja de WhatsApp → Bandeja de entrada** (título «Bandeja de WhatsApp»). La ven todos los
roles. Tabla con **Contacto** (el nombre de la ficha, o el de WhatsApp, o el número), **Teléfono** (escrito como en Clientes, «+34 611 222 333»),
**Estado** (Abierta, Pendiente, Cerrada), **Asignada a**, **Sin leer** y **Último mensaje** (hora si es
de hoy, «Ayer», o la fecha, en el reloj del negocio); buscador «Filtrar contacto o teléfono…»; filtros
**Estado**, **Asignada a** (A mí, Sin asignar), **Sin leer** y **Esperan respuesta** detrás de **Filtros**,
junto al buscador (en el móvil se abren en una hoja sobre la lista) y con **Aplicar**; 50 por página; primero la
actividad más reciente. En el móvil la tabla deja a la vista el contacto y la hora del último mensaje; lo demás sale al
abrir la fila con su flecha. Acción de fila **Abrir** (o tocar la fila): la conversación se abre en un panel encima
de la lista, que se queda debajo. La conversación abierta tiene su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta; en el panel, **Copiar enlace** (solo el icono) copia esa dirección y avisa
«Enlace copiado», y el atrás del navegador o del teléfono la cierra y deja la lista como estaba. Quien no ve el contacto de los clientes atiende la bandeja igual (lee, contesta,
asigna y cambia el estado), pero sin el número: la tabla no tiene «Teléfono», el buscador dice «Filtrar contacto…» y
solo mira los nombres, el panel no enseña el número y a quien escribió sin nombre lo ve por su número enmascarado, con
las tres primeras cifras y las cuatro últimas («+346••••2333»), como lo enmascaran las bandejas compartidas. Nadie
ordena la lista por el teléfono: el orden diría el número a quien no lo ve.

El panel enseña: el contacto, su número y su estado; la ficha de Clientes unida (con enlace) o
**Unir a una ficha** / **Crear ficha**; **Asignada a** con el selector del equipo y **Asignármela**;
los botones de estado **Abierta / Pendiente / Cerrada**; si la respuesta automática está en pausa en ella, el aviso con
**Reanudar la respuesta automática** (F41); el hilo, del mensaje más antiguo al más
reciente (los del cliente a la izquierda, los del negocio a la derecha con su estado —Enviando…,
Enviado, Entregado, Leído, No entregado, o No enviado con **Reintentar**—, las fotos y las notas de voz dentro
de su bocadillo, los vídeos y documentos con **Abrir el adjunto**, las notas internas en amarillo con su autor); **Ver anteriores** si
hay más; y debajo el redactor con dos pestañas: **Responder** (el texto, que
crece al escribir, hasta cuándo deja WhatsApp escribir libremente y una barra con **Plantilla**, **Descartar** y
**Enviar**, estos dos solo con su icono) y **Nota interna** (**Cancelar** y **Añadir nota**). No lleva adjuntos,
borradores ni asistente: por WhatsApp el Hub solo envía texto o plantillas. **Descartar** y **Cancelar** lo pliegan en
la línea «Escribe un mensaje…», con el icono de la nota interna al lado, que lo vuelven a abrir. Con la ventana de 24
horas cerrada, el redactor lo dice encima («Han pasado más de 24 horas desde el último mensaje del cliente: WhatsApp
solo deja escribirle con una plantilla aprobada.») o, si el cliente no ha escrito nunca porque el negocio le escribió
primero, desde el móvil o con una plantilla, «Este cliente todavía no te ha escrito: WhatsApp solo deja escribirle
primero con una plantilla aprobada. Cuando conteste podrás escribirle libremente durante 24 horas.». En los dos casos
solo envía **Plantilla**: la respuesta queda en solo lectura, sin
nada que invite a escribir, y lo que ya estaba escrito cuando la ventana se cerró sigue a la vista. Con el número sin
conectar o por reconectar o sin erplora.com, lo mismo, y **Plantilla** también se
apaga. La **Nota interna** se puede dejar siempre. Solo el propietario y el administrador ven **Borrar datos de este
número**.

Avisos encima de la lista: «Reconectando…» mientras vuelve la conexión en vivo; el número sin
conectar («WhatsApp no está conectado. Conecta el número del negocio en Ajustes para recibir y enviar
mensajes.») o por reconectar («WhatsApp pide volver a conectar el número en Ajustes: hasta entonces no se
puede enviar nada.»), los dos con **Ir a Ajustes** para quien puede configurar.
Vacía: «Sin conversaciones.», a la vista bajo el buscador también en el móvil; con búsqueda o filtro:
«Sin resultados»; cargando: indicador; error de lista: el motivo con **Reintentar**; error del panel: el
motivo que da el Hub o «No se pudo cargar la conversación»; una foto o una nota de voz que no carga: «No se ha
podido cargar la imagen.» o «No se ha podido cargar la nota de voz.», con **Abrir el adjunto**.

### Ajustes
Solo para el propietario y el administrador. En **Tu número** conectas, vuelves a conectar o desconectas el
WhatsApp del negocio y ves que los mensajes te los cobra Meta; en **Tus mensajes** decides si cada mensaje que escribe
una persona del equipo empieza por su nombre, para que el cliente sepa quién le contesta; en **¿Para qué lo usas?**
enciendes la respuesta automática que reserva citas, que reserva mesas o que solo contesta preguntas; y en **Plantillas de Meta**
creas, editas y borras las plantillas y ves qué dice Meta de cada una.

#### Detalle
Menú **Bandeja de WhatsApp → Ajustes** (título «Ajustes del canal»), solo propietario y
administrador. Cuatro bloques: **Tu número** («Conectado» con el número y el nombre del negocio, «Sin
conectar» o «Hay que reconectar»; debajo, siempre, «Meta cobra a tu negocio sus mensajes de WhatsApp: para enviar
plantillas, tu cuenta de Meta necesita un método de pago.»; sin conectar o por reconectar, «Comprobando con
erplora.com…» y luego **Conectar WhatsApp** o **Volver a conectar**, o el motivo por el que todavía no se puede;
conectado o por reconectar, **Desconectar**, que pregunta antes); **Tus mensajes**, con el interruptor **Firmar los
mensajes con el nombre de quien escribe**, apagado de fábrica (F40); **¿Para qué lo usas?**, una tarjeta por respuesta
automática (**Reservar citas**, con Citas; **Reservar mesa**, con Reservas; **Contestar preguntas**, siempre); y
**Plantillas de Meta**: tabla con **Nombre**,
**Idioma**, **Categoría** (Utilidad, Marketing, Autenticación), **Estado en Meta** (Sin enviar a Meta,
Aprobada, En revisión, Rechazada, Pausada por Meta, Desactivada por Meta, Borrada en WhatsApp Manager;
debajo, cuando toca, «Enviándose a Meta…», «No aceptada: …», «Cambios sin enviar: …» o «Borrándose en
Meta») y **Texto**, con buscador «Buscar plantilla…», el motivo de Meta en las rechazadas y el botón
**Añadir plantilla**. Acciones de fila: **Editar** (o tocar la fila; solo las que el Hub sabe escribir),
**Volver a enviar a Meta** (la que no llegó o no se aceptó) y **Borrar**. Vacía: «Sin plantillas.» con
«Crea una con «Añadir plantilla»: Meta la revisa. Las que se hacen en WhatsApp Manager también salen
aquí.».

#### Plantilla (hoja)
Se abre con **Añadir plantilla** («Nueva plantilla») o **Editar** («Editar plantilla — nombre»), encima
de Ajustes. La que se edita tiene su propia dirección: al recargar o al abrir su enlace vuelve abierta, en el teléfono
ocupa toda la pantalla y, junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace
copiado»; el atrás la cierra. Campos: **Nombre** («Minúsculas, números y guiones bajos. No se puede cambiar después.»),
**Idioma** y **Categoría** (Utilidad o Marketing), **Tipo de cabecera** (Texto, Foto, Vídeo o Documento) con
**Cabecera (opcional)** si es de texto o, si lleva archivo, **Elegir archivo** (su nube; «Ningún archivo elegido»;
elegido, su nombre y su peso con **Cambiar archivo**, la misma nube), lo que admite, p. ej. «JPEG o PNG, hasta 5 MB.», y «Meta revisa la
plantilla con este archivo.»), **Texto** («Donde va una
variable, escribe su número entre dobles llaves, empezando por el 1.»), un **Ejemplo de la variable n**
por cada variable («Meta revisa la plantilla con estos ejemplos.»), **Pie (opcional)** y **Botones**
(**Añadir botón**, su +: Respuesta rápida, Enlace o Llamada, con su texto y su dirección o su número;
**Quitar botón**). Botón final **Enviar a revisión de Meta** (nueva) o **Guardar y enviar a Meta**
(editar). Al editar una aprobada avisa: «Hasta que Meta apruebe los cambios, se sigue enviando la
aprobada.»; la categoría de una que Meta no ha rechazado no se puede tocar («Meta solo deja cambiar la
categoría de una plantilla que ha rechazado.»).

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Bandeja | indicador en la tabla; el panel, «Cargando…» | «Sin conversaciones.» / «Sin resultados» | el motivo + **Reintentar**; el panel, su motivo | «No tienes permiso» / «Esta app no está disponible en este negocio» (BASE-F26) en lugar de la lista |
| Panel de la conversación | «Cargando…» | «Todavía no hay mensajes.» | «No se pudo cargar la conversación» | — |
| Ajustes | indicador | «Sin plantillas.» | el motivo + **Reintentar** | igual que la bandeja |
| Plantilla (hoja) | el botón final ocupado mientras guarda | — | el motivo debajo de su campo, o arriba el que da el Hub | solo propietario y administrador la abren |

## Cambios sin guardar en Android

En «Nueva plantilla», «Editar plantilla» y «Enviar una plantilla», el botón atrás del móvil pregunta «¿Descartar
los cambios?» cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar
cambios» cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| WHATSAPP_INBOX-F01 | Conectar el número de WhatsApp del negocio | hecho | comun |
| WHATSAPP_INBOX-F02 | Desconectar o volver a conectar el número | hecho | comun |
| WHATSAPP_INBOX-F03 | Recibir un mensaje en la bandeja | hecho | comun |
| WHATSAPP_INBOX-F04 | Reconocer a la clienta por su número | hecho | comun |
| WHATSAPP_INBOX-F05 | Leer una conversación | hecho | comun |
| WHATSAPP_INBOX-F06 | Ver una foto, una nota de voz o un documento | hecho | comun |
| WHATSAPP_INBOX-F07 | Asignar una conversación a alguien del equipo | hecho | comun |
| WHATSAPP_INBOX-F08 | Contestar desde la app de WhatsApp Business del móvil | hecho | comun |
| WHATSAPP_INBOX-F09 | Ver quién espera respuesta | hecho | comun |
| WHATSAPP_INBOX-F10 | Borrar los datos de un número sin ficha | hecho | comun |
| WHATSAPP_INBOX-F11 | Borrar los datos de una clienta desde su ficha | hecho | comun |
| WHATSAPP_INBOX-F12 | Unir dos fichas de la misma clienta | hecho | comun |
| WHATSAPP_INBOX-F14 | Activar «Reservar citas» | hecho | peluqueria |
| WHATSAPP_INBOX-F15 | Activar «Reservar mesa» | hecho | restaurante |
| WHATSAPP_INBOX-F16 | Decidir si las reservas por WhatsApp se confirman solas | hecho | comun |
| WHATSAPP_INBOX-F17 | Desactivar una respuesta automática | hecho | comun |
| WHATSAPP_INBOX-F18 | Actualizar una respuesta automática a su versión mejorada | hecho | comun |
| WHATSAPP_INBOX-F19 | Elegir el hueco escribiendo en vez de tocando | hecho | comun |
| WHATSAPP_INBOX-F20 | Cuando el asistente no puede contestar | hecho | comun |
| WHATSAPP_INBOX-F21 | La clienta pide cita por WhatsApp | hecho | peluqueria |
| WHATSAPP_INBOX-F22 | La clienta anula o mueve su cita por WhatsApp | hecho | peluqueria |
| WHATSAPP_INBOX-F23 | La clienta recibe el aviso cuando el salón confirma | hecho | peluqueria |
| WHATSAPP_INBOX-F24 | El cliente pide mesa por WhatsApp | hecho | restaurante |
| WHATSAPP_INBOX-F25 | El cliente anula o cambia su mesa por WhatsApp | hecho | restaurante |
| WHATSAPP_INBOX-F26 | El cliente recibe el aviso cuando el restaurante confirma | hecho | restaurante |
| WHATSAPP_INBOX-F27 | Ver las plantillas y lo que dice Meta de cada una | hecho | comun |
| WHATSAPP_INBOX-F28 | Traer las plantillas creadas en WhatsApp Manager | hecho | comun |
| WHATSAPP_INBOX-F29 | Crear una plantilla y mandarla a revisión | hecho | comun |
| WHATSAPP_INBOX-F30 | Editar una plantilla | hecho | comun |
| WHATSAPP_INBOX-F31 | Borrar una plantilla | hecho | comun |
| WHATSAPP_INBOX-F32 | Contestar desde la bandeja | hecho | comun |
| WHATSAPP_INBOX-F33 | Enviar una plantilla | hecho | comun |
| WHATSAPP_INBOX-F34 | Saber si un mensaje llegó y se leyó | hecho | comun |
| WHATSAPP_INBOX-F35 | Cambiar el estado de una conversación | hecho | comun |
| WHATSAPP_INBOX-F36 | Dejar una nota interna | hecho | comun |
| WHATSAPP_INBOX-F37 | Unir la conversación a una ficha o crear la ficha | hecho | comun |
| WHATSAPP_INBOX-F38 | Saber a qué pregunta contesta lo que toca la clienta | hecho | comun |
| WHATSAPP_INBOX-F39 | El recordatorio de la cita sale por WhatsApp con Confirmar y Anular | no hecho | peluqueria |
| WHATSAPP_INBOX-F40 | Firmar los mensajes con el nombre de quien escribe | hecho | comun |
| WHATSAPP_INBOX-F41 | La respuesta automática se calla cuando contesta una persona | hecho | comun |
| WHATSAPP_INBOX-F42 | Activar «Contestar preguntas» | hecho | comun |
| WHATSAPP_INBOX-F43 | El cliente pregunta por el negocio por WhatsApp | hecho | comun |
| WHATSAPP_INBOX-F44 | El cliente pide la carta o los precios por WhatsApp | hecho | comun |

### WHATSAPP_INBOX-F01 Conectar el número de WhatsApp del negocio
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. Abrir **Bandeja de WhatsApp → Ajustes**: **Tu número** dice «Sin conectar» y, tras «Comprobando con
   erplora.com…», ofrece **Conectar WhatsApp**.
2. Pulsar **Conectar WhatsApp**: se abre la ventana de Meta («Termina en la ventana de Meta…»); se entra
   con Facebook y se elige o se añade el número del negocio. Si ya se usa en la app WhatsApp Business del
   móvil, se escanea el código con ese móvil y se sigue usando WhatsApp en él como siempre.
3. Al terminar en la ventana, **Tu número** dice «Conectando…» y enseguida «Conectado» con el número y el
   nombre del negocio, sin recargar. Si el número venía de la app del móvil, avisa de que sus contactos y
   chats llegan a la bandeja en unos minutos.
Entra: el código de un solo uso que devuelve la ventana de Meta y la respuesta de erplora.com, que pregunta a
Meta qué cuenta de WhatsApp Business y qué número se eligieron.
Sale: el número conectado de este negocio, sin tocar el de ningún otro; aviso
`whatsapp_inbox.channel.connected`.
Si falla: si erplora.com no contesta, **Tu número** lo dice con **Reintentar**; si WhatsApp todavía no está
disponible en ERPlora, lo dice y no ofrece conectar. Si el navegador no deja abrir la ventana, pide permitir
las ventanas emergentes; si la ventana se cierra antes de terminar o Meta no termina, no se conecta nada y
se dice por qué. Si Meta rechaza el código (caduca a los 30 segundos) o no ha compartido ninguna cuenta con
un número, se dice y no se conecta nada. Una demo no puede conectar ningún número, y lo dice; a un negocio que
erplora.com no reconoce se le pide que contacte con el soporte de ERPlora. Si erplora.com no confirma, en un momento
**Tu número** dice si quedó conectado y, si lo está, el aviso se quita solo.
Implicados: erplora.com (la cuenta de WhatsApp Business del negocio), Meta

### WHATSAPP_INBOX-F02 Desconectar o volver a conectar el número
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes, Bandeja de entrada
Pasos:
1. Si WhatsApp retiró el permiso, **Tu número** dice «Hay que reconectar» y la bandeja avisa de que no se
   puede enviar, con **Ir a Ajustes** para quien puede configurar.
2. **Volver a conectar** abre la ventana de Meta, como al conectar.
3. **Desconectar** pregunta antes («¿Desconectar el número de WhatsApp?»: deja de recibir y enviar hasta que
   se vuelva a conectar; las conversaciones guardadas no se tocan). Al confirmar, **Tu número** dice «Sin
   conectar» y «WhatsApp desconectado.».
4. Con el número de vuelta, los avisos se van solos, sin recargar.
Entra: el estado del número que erplora.com manda al Hub y su respuesta al desconectar.
Sale: las conversaciones guardadas no se tocan; aviso `whatsapp_inbox.channel.disconnected`.
Si falla: si erplora.com no contesta o no confirma, el diálogo lo dice y el número sigue como estaba (en un
momento **Tu número** dice cómo quedó); si erplora.com no tenía ningún número conectado para este negocio,
lo dice y **Tu número** queda «Sin conectar». Mientras siga «Hay que reconectar», **Enviar** dice por qué no
sale («Hay que reconectar el número en Ajustes para enviar.») y un mensaje que no se entregó por eso dice
«Hay que reconectar» con **Volver a conectar**; lo guardado se sigue leyendo.
Implicados: erplora.com

### WHATSAPP_INBOX-F03 Recibir un mensaje en la bandeja
Estado: hecho
Actor: cliente, sistema
Pantalla: Bandeja de entrada
Pasos:
1. La clienta escribe al número del negocio.
2. En pocos segundos su conversación sale arriba en la bandeja con **Sin leer** sumado y la hora en
   **Último mensaje**; si la bandeja o su conversación están abiertas, se refrescan solas.
3. Un mensaje que llega dos veces aparece una sola vez y suma una sola vez.
4. Los mensajes del historial que trae la conexión aparecen con la hora en que se dijeron y no suman
   en **Sin leer**; si uno llegó vacío (foto del historial anunciada antes de tiempo) y después llega
   completo, se completa en su sitio.
5. Si la conversación estaba pendiente o cerrada, vuelve a **Abierta**.
Entra: cada mensaje que erplora.com recibe de Meta para este negocio.
Sale: una conversación por número y el mensaje guardado; aviso `whatsapp_inbox.message.received`.
Si falla: si el Hub no contesta, erplora.com guarda el mensaje y lo vuelve a entregar; un número que no
es un número no se guarda.
Implicados: erplora.com, Clientes (reconoce a la clienta, F04)

### WHATSAPP_INBOX-F04 Reconocer a la clienta por su número
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Cuando escribe alguien cuyo número está en **una** ficha de Clientes, su conversación queda unida a
   esa ficha.
2. Cuando se crea o se corrige una ficha con el número de alguien que ya había escrito, su
   conversación se une a ella.
3. El número se compara como número: escrito con espacios, con el prefijo del país o con «00» delante
   es la misma persona en un negocio de España, y un número extranjero que conserva su cero (un fijo de
   Italia) también; los mismos dígitos con el prefijo de otro país son otra persona.
4. Cuando el personal de ERPlora recupera desde la copia aparte una ficha que el negocio eliminó (vuelve la
   misma ficha, CUSTOMER-F33), las conversaciones de su número que siguen sin ficha se unen otra vez a ella en
   unos segundos, sin esperar a que la clienta vuelva a escribir.
Entra: el número de la conversación y las fichas con ese número.
Sale: la conversación sabe de qué ficha es. Solo rellena un vínculo vacío: el que puso una persona se
respeta. Una ficha eliminada cuenta como vacío: su conversación queda sin ficha y otra ficha viva del
mismo número la reclama; si la ficha vuelve desde la copia aparte y ninguna otra la reclamó, es suya otra vez.
Si falla: si dos fichas tienen el mismo número, no se une a ninguna y el mensaje sigue guardado.
Implicados: Clientes, CUSTOMER-F33

### WHATSAPP_INBOX-F05 Leer una conversación
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Buscar por contacto o teléfono (el teléfono escrito de cualquier forma, también solo una parte) o,
   en **Filtros**, filtrar por estado, asignación o sin leer. El asistente la nombra como se dice: «Ana Lopez», «ana
   lópez» o «Zoé 🌸» llevan a la misma conversación si solo una coincide.
2. Pulsar **Abrir** en la fila (o tocar la fila).
3. El hilo aparece encima de la lista, del más antiguo al más reciente; un mensaje sin texto ni
   adjunto enseña su tipo en el idioma de quien lo lee («Ubicación», «Respuesta de botón»…), uno de un
   tipo que la pantalla no conoce dice «Un mensaje que WhatsApp no deja ver aquí», también en la lista, una
   reacción (👍) aparece sobre el mensaje al que responde, sin sumar en **Sin leer**, y lo que contesta a un mensaje del
   negocio lo cita encima, en tres líneas como mucho, como WhatsApp. Se abra desde la lista o por su
   enlace, se ve el último mensaje, también mientras terminan de cargar las fotos; quien sube a leer no se mueve de
   donde está al llegar otro, y lo que se envía o se anota se ve al final.
4. Al abrirla, **Sin leer** vuelve a «—»; un mensaje que llega con el hilo abierto también queda leído, aunque lleguen
   varios seguidos.
5. **Cerrar**, o el atrás, vuelve a la lista. La conversación tiene su propia dirección: con **Copiar enlace**, en el
   panel, se manda a otra persona del equipo, que la abre tal cual.
Entra: la búsqueda, los filtros y la conversación elegida. Quien no ve el contacto de los clientes (BASE-F119) busca y
nombra la conversación solo por el nombre del contacto o de su ficha, y la lee y la contesta sin ver el número: a quien
escribió sin nombre lo ve por su número enmascarado («+346••••2333»).
Sale: **Sin leer** a cero en esa conversación; nada más cambia.
Si falla: el motivo dentro del panel; la lista sigue disponible. Mientras la lista carga, la tabla lo
dice (nunca «0 conversaciones»).
Implicados: Clientes (el nombre de la ficha), BASE-F119

### WHATSAPP_INBOX-F06 Ver una foto, una nota de voz o un documento
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Un mensaje con adjunto enseña su tipo (Foto, Nota de voz, Vídeo, Documento, Sticker), el nombre del
   archivo y su texto.
2. Una foto o un sticker se ven dentro de su bocadillo, sin salirse de él; tocarlos los abre a tamaño
   completo en una pestaña nueva (en la app instalada, en el navegador del dispositivo).
3. Una nota de voz se escucha con su reproductor, en el mismo bocadillo.
4. Un vídeo o un documento: pulsar **Abrir el adjunto** lo abre en una pestaña nueva (en la app instalada, en el
   navegador del dispositivo).
5. Solo se enseñan y se abren adjuntos de erplora.com, por https.
Entra: el adjunto que guarda erplora.com: su enlace, su tipo, su nombre y su pie.
Sale: nada cambia en el Hub.
Si falla: si erplora.com no entrega la foto o la nota de voz (también cuando el navegador no tiene la
sesión de erplora.com de quien entró en el dispositivo: erplora.com solo las sirve a quien la tiene), el
bocadillo dice «No se ha podido cargar la imagen.» o «No se ha podido cargar la nota de voz.» y deja **Abrir
el adjunto**; si erplora.com ya no lo guarda, la pestaña lo dice.
Implicados: erplora.com (guarda los adjuntos)

### WHATSAPP_INBOX-F07 Asignar una conversación a alguien del equipo
Estado: hecho
Actor: empleado (a sí mismo), responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Abrir la conversación.
2. Pulsar **Asignármela**, o elegir a alguien del equipo en **Asignada a** (solo responsable,
   administrador y propietario), o **Quitar asignación**.
3. La lista y el panel enseñan la asignación, en todas las pantallas abiertas. La respuesta automática deja de contestar
   en ella.
4. Cuando la asigna otra persona, a quien la recibe le llega el aviso. La campana cuenta **Conversaciones de WhatsApp
   asignadas a ti esperando respuesta** («1 conversación de WhatsApp asignada a ti esperando respuesta») y lleva con
   «Ver mis conversaciones» a la **Bandeja de entrada** con los filtros **Asignada a: A mí** y **Esperan respuesta**;
   no se descarta: se va sola
   cuando la conversación se contesta, se deja pendiente, se cierra o pasa a otra persona. En la app instalada llega la
   notificación del sistema «Conversación de WhatsApp asignada a ti», con el contacto y lo último que escribió el
   cliente; al tocarla se abre la conversación. **Asignármela** no avisa a nadie.
Entra: a quién: a mí, a una persona del equipo o a nadie. Cada persona sale por su nombre de Mi perfil, si no el de su
ficha de Personal, si no el de su cuenta o, sin ninguno, por lo que va antes de la @ de su correo, nunca el correo entero; por ese nombre
se ordena, se busca y se le asigna, también desde el asistente.
Sale: la conversación queda asignada, con quién la asignó y cuándo; aviso `whatsapp_inbox.conversation.assigned`; el
recuento de la campana (`whatsapp_inbox.conversation.count_assigned`) y los avisos del dispositivo
(`whatsapp_inbox.conversation.assigned_notices`).
Si falla: quien no puede asignar a otros (el empleado) nunca quita una conversación a otra persona:
«Esta conversación ya la lleva Ana.», también si se la asignaron un instante antes; tampoco puede
asignarla a otro («Solo puedes asignarte conversaciones a ti»). El responsable sí reasigna, y su
**Asignármela** tampoco pisa a nadie.
Implicados: el equipo del negocio (las personas con acceso a la bandeja), la campana de la barra superior, los avisos
de la app instalada, BASE-F113, WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F08 Contestar desde la app de WhatsApp Business del móvil
Estado: hecho
Actor: propietario
Pantalla: Bandeja de entrada
Pasos:
1. Contestar como siempre desde la app WhatsApp Business del móvil.
2. La respuesta aparece en el hilo como mensaje del negocio, marcada «Desde el móvil».
3. No suma en **Sin leer**, y la respuesta automática deja de contestar en esa conversación.
   El mensaje de ausencia o de bienvenida que manda sola la app también sale en el hilo, pero no es una respuesta: el
   cliente sigue esperando y la respuesta automática sigue contestando.
4. Al escribir desde el móvil a alguien que nunca ha escrito al negocio, su conversación aparece igual, y el redactor
   dice «Este cliente todavía no te ha escrito…»: desde el Hub solo sale **Plantilla** hasta que conteste.
Entra: el eco de lo que el dueño escribe en el móvil, que manda erplora.com.
Sale: el mensaje guardado en su conversación; aviso `whatsapp_inbox.message.received`.
Si falla: si no llega, el hilo no lo enseña; el móvil lo sigue teniendo.
Implicados: erplora.com, la app WhatsApp Business del móvil, WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F09 Ver quién espera respuesta
Estado: hecho
Actor: todos
Pantalla: Bandeja de entrada
Pasos:
1. En **Filtros**, elegir **Esperan respuesta: Sí** y pulsar **Aplicar**: quedan los mismos clientes que cuenta la
   campana, las conversaciones abiertas cuyo último mensaje es del cliente o marcadas «Necesita atención», se hayan
   abierto o no. **Sin leer** es otra cosa: abrir una conversación la deja leída, pero el cliente sigue esperando
   hasta que alguien le contesta.
2. La campana del Hub cuenta **Clientes de WhatsApp esperando respuesta** («3 clientes de WhatsApp esperando
   respuesta», con «Contesta antes de 24 horas desde su último mensaje: después, WhatsApp solo deja mandar una
   plantilla aprobada.») y lleva con «Contestar a los clientes» a la **Bandeja de entrada** con el filtro **Esperan
   respuesta**;
   cuenta también las conversaciones que una respuesta automática no pudo contestar, marcadas «Necesita atención»
   junto al nombre. Baja sola en cuanto alguien contesta (desde el Hub o desde el móvil), la deja pendiente o
   la cierra, y no sale cuando no espera nadie. El mensaje de ausencia o de bienvenida del móvil no cuenta como
   respuesta.
3. En la app instalada, cada mensaje de un cliente que se queda sin contestar avisa con una notificación del
   sistema, con su nombre y lo que escribió (sin nombre, su número, enmascarado a quien no ve el contacto de los
   clientes); al tocarla se abre esa conversación en la **Bandeja de entrada**. El de una conversación asignada avisa
   solo a quien la lleva (lo que el cliente escribió antes de asignársela ya lo dice el aviso de la asignación);
   el de una sin asignar, a todos los que ven la bandeja. La campana sigue contando a todos los que esperan.
4. Al ordenar por cualquier columna, las filas sin ese dato van al final, en los dos sentidos.
Entra: los filtros y el orden; los mensajes de los clientes.
Sale: la lista filtrada y los recuentos (`whatsapp_inbox.conversation.summary`,
`whatsapp_inbox.conversation.count_awaiting_reply`) y los avisos (`whatsapp_inbox.conversation.notices`); nada cambia.
Si falla: el motivo con **Reintentar**.
Implicados: la campana de la barra superior, los avisos de la app instalada, BASE-F119, BASE-F113, WHATSAPP_INBOX-F07

### WHATSAPP_INBOX-F10 Borrar los datos de un número sin ficha
Estado: hecho
Actor: propietario, administrador
Pantalla: Bandeja de entrada
Pasos:
1. Abrir la conversación de la persona que pide borrar sus datos.
2. Pulsar **Borrar datos de este número**; leer «¿Borrar los datos de este número?» con el número y el
   aviso de que no se puede deshacer; pulsar **Borrar datos** (o **Cancelar**).
3. El panel se cierra, la conversación sale de la lista y un aviso que flota y se va solo, sin mover la
   lista, dice «Se han borrado los datos de este número.».
Entra: la conversación y la confirmación.
Sale: número, nombre, textos, adjuntos y notas vaciados en el Hub al momento; conversación cerrada y
borrada. Las respuestas automáticas a medias, también las que esperan en **Esperan tu respuesta**, se cancelan y
olvidan lo que se dijo (FLOW-F16). Si vuelve a escribir, empieza una conversación nueva. Aviso
`whatsapp_inbox.conversation.erased` con el identificador (ningún aviso de la app lleva el número, el
nombre ni lo que se dijo, así que el historial interno no guarda nada suyo). Después del guardado, el
Hub pide a erplora.com que olvide ese número y sus mensajes (adjuntos incluidos, que viven allí); hasta
que lo confirma, el número se guarda aparte solo para pedírselo.
Si falla: «No se pudieron borrar los datos de este número» (o el motivo). Si erplora.com no confirma,
se le vuelve a pedir, siempre para el negocio que lo borró: al pulsarlo otra vez (desde el negocio que sea) y
sola, cada 5 minutos mientras no lo confirme; pulsarlo dos veces no borra nada más.
Implicados: erplora.com

### WHATSAPP_INBOX-F11 Borrar los datos de una clienta desde su ficha
Estado: hecho
Actor: sistema
Pantalla: ninguna (se borra desde la ficha, en Clientes)
Pasos:
1. En Clientes se borran los datos de una ficha.
2. Todas las conversaciones unidas a esa ficha quedan vaciadas y cerradas como en F10.
Entra: el aviso `customer.customer.erased`.
Sale: las conversaciones vaciadas y cerradas; aviso `whatsapp_inbox.conversation.erased` por cada una.
Si falla: el aviso se reintenta; repetirlo no cambia nada.
Implicados: Clientes, erplora.com

### WHATSAPP_INBOX-F12 Unir dos fichas de la misma clienta
Estado: hecho
Actor: sistema
Pantalla: ninguna (se une desde Clientes)
Pasos:
1. En Clientes se une una ficha duplicada a otra.
2. Las conversaciones de la ficha absorbida pasan a la que queda, sin tocar nada más.
Entra: el aviso `customer.customer.merged`.
Sale: las conversaciones, en la ficha que queda.
Si falla: el aviso se reintenta; repetirlo no cambia nada.
Implicados: Clientes

### WHATSAPP_INBOX-F14 Activar «Reservar citas»
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Ajustes → ¿Para qué lo usas?**, la tarjeta **Reservar citas** explica qué hace: «WhatsApp contesta solo: mira
   los huecos libres, reserva, mueve o anula la cita de la clienta que escribe cuando tú dices que sí y le contesta.
   También responde a sus preguntas sobre tu negocio.».
2. Pulsa **Activar**: sale «WhatsApp contestará solo: mira los huecos libres, reserva, mueve o anula la cita de la
   clienta que escribe cuando tú digas que sí y le contesta. También responde a sus preguntas sobre tu negocio. ¿Lo
   activas?» con **Activar** y **Ahora no**. Si hay otra encendida, «Reservar mesa» por ejemplo, debajo dice «Solo una respuesta automática puede contestar en tu número: al activar esta se
   apaga «Reservar mesa».».
3. Pulsa **Activar**: primero se apaga la que estuviera encendida con su aviso, si lo tiene, y
   después la tarjeta pasa a «Activa» con **Desactivar** y dice «Listo. Escríbete desde otro móvil: “quiero cita
   mañana”.».
4. Aparece debajo el interruptor que decide si las citas se confirman solas.
5. Si dos llegan a estar encendidas desde Automatizaciones, cada tarjeta encendida avisa: «“Reservar mesa” también
   está encendida: cada mensaje recibe dos respuestas automáticas. Desactiva la que no uses.» (o nombrando «Reservar
   citas»); desactivar una quita el aviso.
Entra: que Citas, Clientes y Automatizaciones estén activas en el negocio; el asistente lo pone erplora.com.
Sale: las automatizaciones «WhatsApp → cita reservada» y «Avisar por WhatsApp a la clienta cuando se confirma su cita»
encendidas (la primera vez, con exactamente los permisos que piden) y, si estaba encendida, la otra respuesta
en pausa: una sola respuesta automática contesta en el número. Salen en Automatizaciones, en **Viene con «Bandeja de
WhatsApp»**, y ponerlas en pausa allí deja esta tarjeta apagada. «WhatsApp → cita reservada» le pide al asistente con
«Que me lo pregunte»: solo puede mirar los huecos libres y reservar, mover o anular la cita de quien escribe; lo que
quiera hacer te espera antes en **Esperan tu respuesta** (F21, F22).
Si falla: la tarjeta dice el motivo, pone en pausa lo que llegó a encender y vuelve a encender la respuesta que había
apagado, para que el número nunca se quede sin contestar; sin permiso, «Solo un dueño o un administrador puede
activarlo.»; sin Automatizaciones o sin Clientes, la tarjeta dice «“Reservar citas” necesita la aplicación
Automatizaciones.» (o «Clientes») con **Ver aplicaciones** y no ofrece **Activar**; sin Citas, la tarjeta no aparece.
Implicados: APPOINTMENT-F18, APPOINTMENT-F19, CUSTOMER-F26, FLOW-F33, FLOW-F34, FLOW-F35, FLOW-F37, FLOW-F38,
WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F22, WHATSAPP_INBOX-F23

### WHATSAPP_INBOX-F15 Activar «Reservar mesa»
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Ajustes → ¿Para qué lo usas?**, la tarjeta **Reservar mesa** explica qué hace: «WhatsApp contesta solo: mira
   las mesas libres, reserva la mesa de quien escribe cuando tú dices que sí y le contesta. También responde a sus
   preguntas sobre tu negocio.».
2. Pulsa **Activar**: sale «WhatsApp contestará solo: mira las mesas libres, reserva la mesa de quien escribe cuando
   tú digas que sí y le contesta. También responde a sus preguntas sobre tu negocio. ¿Lo activas?» con **Activar** y
   **Ahora no**. Si hay otra encendida, «Reservar citas» por ejemplo, debajo dice «Solo una respuesta automática puede contestar en tu número: al activar esta se apaga «Reservar
   citas».».
3. Pulsa **Activar**: primero se apaga la que estuviera encendida con su aviso, si lo tiene, y después
   la tarjeta pasa a «Activa» con **Desactivar** y dice «Listo. Escríbete desde otro móvil: “quiero mesa para dos
   mañana”.».
4. Aparece debajo el interruptor que decide si las reservas se confirman solas.
5. Si dos llegan a estar encendidas desde Automatizaciones, cada tarjeta encendida avisa de que cada mensaje
   recibe dos respuestas automáticas; desactivar una quita el aviso.
Entra: que Reservas, Clientes y Automatizaciones estén activas en el negocio; el asistente lo pone erplora.com.
Sale: las automatizaciones «WhatsApp → mesa reservada» y «Avisar por WhatsApp al cliente cuando se confirma su
reserva» encendidas (la primera vez, con exactamente los permisos que piden) y, si estaba encendida, la otra respuesta en pausa: una sola respuesta automática contesta en el número. Salen en Automatizaciones, en **Viene
con «Bandeja de WhatsApp»**, y ponerlas en pausa allí deja esta tarjeta apagada. «WhatsApp → mesa reservada» le
pide al asistente con «Que me lo pregunte»: solo puede mirar cómo va el día y las mesas libres, y reservar, cambiar
la reserva o apuntar en la lista de espera a quien escribe; lo que quiera hacer te espera antes en **Esperan tu
respuesta** (F24).
Si falla: la tarjeta dice el motivo, pone en pausa lo que llegó a encender y vuelve a encender la respuesta
que había apagado; sin permiso, «Solo un dueño o un administrador puede activarlo.»; sin Automatizaciones o sin
Clientes, la tarjeta dice «“Reservar mesa” necesita la aplicación Automatizaciones.» (o «Clientes») con **Ver
aplicaciones** y no ofrece **Activar**; sin Reservas, la tarjeta no aparece.
Implicados: RESERVATION-F17, CUSTOMER-F26, FLOW-F33, FLOW-F34, FLOW-F35, FLOW-F37, FLOW-F38, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F24,
WHATSAPP_INBOX-F26

### WHATSAPP_INBOX-F16 Decidir si las reservas por WhatsApp se confirman solas
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. Con la tarjeta en «Activa», elige debajo **Las citas se confirman solas** (o **Las reservas se confirman solas**) o
   **Las reviso yo antes**; cada opción ocupa su fila entera y su texto pasa a la línea siguiente en el móvil, nunca
   cortado.
2. Con «Las reviso yo antes» sale dónde esperan: «Cada cita nueva te espera en la Agenda con “Confirmar”.» o «Cada
   reserva nueva te espera en Reservas con “Confirmar”.».
3. El cambio se guarda al momento en Citas o en Reservas, no en esta app.
4. El interruptor no abarca lo mismo en los dos negocios: en Citas decide solo las citas que reserva la propia clienta;
   en Reservas decide toda reserva nueva, también la que se toma a mano.
Entra: cómo confirma hoy la app que lleva la agenda. Sin cambiarlo, Citas confirma sola y Reservas revisa.
Sale: la regla cambiada en Citas o en Reservas; la respuesta automática la lee antes de cada reserva y se la cuenta al
asistente, que le dice a quien escribe si queda confirmada o si el negocio se la confirma. Con «Las citas se confirman
solas» (o «Las reservas se confirman solas»), lo que reserva la respuesta automática nace confirmado y quien escribe
recibe una sola confirmación, esa respuesta: el aviso de F23 (o de F26) sale cuando el negocio confirma después, o
cuando nace confirmada por otro camino.
Si falla: «No se pudo guardar cómo se confirman las citas. Inténtalo otra vez.» (o «No se pudo guardar cómo se confirman
las reservas. Inténtalo otra vez.»), y el interruptor vuelve a como estaba.
Implicados: APPOINTMENT-F18, APPOINTMENT-F19, RESERVATION-F04, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F23,
WHATSAPP_INBOX-F26

### WHATSAPP_INBOX-F17 Desactivar una respuesta automática
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En la tarjeta «Activa», pulsa **Desactivar**.
2. La tarjeta pasa a «Desactivada» con **Activar**; WhatsApp deja de contestar solo.
Entra: la tarjeta elegida.
Sale: se ponen en pausa primero los avisos que la acompañan y la respuesta automática la última, para que nunca
quede una respuesta encendida detrás de una tarjeta apagada. Desactivar es poner en pausa, nunca borrar: en
Automatizaciones sigue en su lista como «En pausa», con sus permisos y su historial, y ponerla en pausa desde allí
deja esta tarjeta apagada igual.
Si falla: la tarjeta dice el motivo y se vuelve a pintar con lo que de verdad sigue encendido.
Implicados: FLOW-F34, WHATSAPP_INBOX-F15

### WHATSAPP_INBOX-F18 Actualizar una respuesta automática a su versión mejorada
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. Si la app trae una versión mejor que la que se encendió, la tarjeta dice «Hay una versión mejorada de
   esta respuesta automática.» con **Actualizar**.
2. Pulsa **Actualizar**: sale «La nueva sustituye a la actual, también los cambios hechos a mano, y seguirá
   encendida o en pausa como esté.».
3. Confirma con **Actualizar**: «Hecho: esta respuesta automática ya funciona con la última versión.».
Entra: qué automatizaciones de la tarjeta tienen una versión nueva.
Sale: solo esas automatizaciones vuelven a la versión que trae la app hoy, conservando su encendido y su historial:
es lo mismo que «Restaurar la de fábrica» en Automatizaciones.
Si falla: «Esta respuesta automática ya no existe aquí: vuelve a activarla.» o «No se pudo actualizar.
Inténtalo otra vez.»; el aviso sigue mientras quede algo sin actualizar.
Implicados: FLOW-F35, WHATSAPP_INBOX-F15

### WHATSAPP_INBOX-F19 Elegir el hueco escribiendo en vez de tocando
Estado: hecho
Actor: cliente
Pantalla: WhatsApp: chat del cliente
Pasos:
1. La respuesta automática le ofrece una lista corta y numerada de horas (F21, F24).
2. Ella escribe `el 2`, `la segunda` o `21:30`: la lista va escrita en el mensaje, sin opciones para tocar.
3. Si lo escrito señala una sola de las opciones ofrecidas, se comprueba que sigue libre y se le propone como si
   la hubiera escrito entera: te espera en **Esperan tu respuesta** y, con tu **Aprobar**, se reserva. Si no está
   claro cuál, se le vuelve a ofrecer la lista.
Entra: su mensaje y lo que se ha dicho antes en la conversación (F24), que es donde va la lista: vale la última que se
le ofreció.
Sale: la reserva de la opción que señala, como en F24. La lista se olvida pasadas 24 horas.
Si falla: sin lista de las últimas 24 horas, o si lo escrito no señala una sola opción, se le vuelve a ofrecer.
Implicados: APPOINTMENT-F02, RESERVATION-F05, WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F38

### WHATSAPP_INBOX-F20 Cuando el asistente no puede contestar
Estado: hecho
Actor: sistema
Pantalla: WhatsApp: chat del cliente; Bandeja de entrada
Pasos:
1. Si el asistente falla, no dice nada o no llega a entregar su mensaje (también con la reserva ya aprobada y hecha),
   el cliente recibe un texto fijo: «Perdona, ahora mismo no puedo contestarte. Alguien del equipo te escribirá por aquí
   en cuanto pueda.».
2. Su conversación queda marcada «Necesita atención», que se ve junto a su nombre en la bandeja, y la campana la
   cuenta entre los clientes que esperan respuesta.
3. No se le manda nada más en ese turno.
4. La marca se pone en ese caso (también cuando el asistente no contesta porque se gastaron sus mensajes del plan de
   este mes), cuando la respuesta automática no contesta porque el número no está conectado, cuando se le dijo que
   esperase y nadie aprueba lo que pidió y cuando el asistente contesta que algo no lo sabe y que alguien del equipo le
   responderá lo antes posible.
5. La marca se quita en cuanto alguien del negocio le contesta (desde la bandeja o desde el móvil) o la deja
   pendiente o cerrada.
Entra: lo que contestó el asistente en ese turno.
Sale: una disculpa (o lo que el asistente sí sabe) y la marca de atención (`whatsapp_inbox.conversation.flagged`).
Si falla: si la marca no se puede poner, la disculpa sale igual y el mensaje sigue sin leer en la bandeja.
Implicados: WHATSAPP_INBOX-F09, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F43, BASE-F104

### WHATSAPP_INBOX-F21 La clienta pide cita por WhatsApp
Estado: hecho
Actor: cliente, propietario
Pantalla: WhatsApp: chat del cliente; Automatizaciones
Pasos:
1. La clienta escribe, por ejemplo, `¿Tenéis hueco mañana por la tarde para un corte?`, o lo dice en varios mensajes
   (`Quiero cita`, `Para un corte`, `Mañana a las 17`).
2. Si con ese mensaje empieza la conversación (nadie ha escrito en las 24 horas anteriores), recibe al momento un acuse
   fijo: que se mira y se le contesta ahora mismo. Con la conversación en marcha no se repite.
3. Si no tiene ficha, se le crea una con origen WhatsApp.
4. El asistente sigue la conversación: junta lo que ha dicho en este mensaje y en los anteriores, pregunta solo lo que
   falta y mira los huecos libres de verdad. Con servicio, día y hora dichos y esa hora libre, propone reservarla con la
   profesional que trabaja a esa hora; si no, le contesta con una lista corta y numerada de huecos (F19). El asistente
   nunca elige la hora por ella ni propone dos veces lo que ya pidió (F24).
5. La cita que quiere reservar te espera en Automatizaciones, en **Esperan tu respuesta**, con para quién es, con
   quién y qué servicios, por su nombre («Servicios: Corte de pelo»). Mientras tanto ella recibe un mensaje de espera, uno
   por propuesta y en el idioma en que escribe, del tipo «Lo consulto con el salón y te confirmo enseguida.»; con
   **Aprobar** se reserva y ella recibe la respuesta: que la cita está reservada (día, hora y profesional) si el
   salón confirma solo, o que se la ha apuntado y el salón se la confirma, según F16. La cita está en la Agenda.
6. Con **No**, o si nadie contesta en 72 horas, no se reserva nada y su conversación queda marcada «Necesita atención»:
   contéstale desde la bandeja. No se marca si alguien del equipo ya le ha escrito después del mensaje de espera.
Entra: el mensaje escrito y lo que se ha dicho antes en la conversación, como en F24.
Sale: ficha nueva si hacía falta (Clientes), conversación unida a la ficha, la propuesta en **Esperan tu respuesta**
y, tras el sí, cita confirmada o pendiente (Citas, `appointment.appointment.created`) con origen WhatsApp y respuesta
por WhatsApp; nunca en la ficha de otra persona aunque el mensaje la nombre: la ficha la pone la automatización y el
asistente no puede cambiarla. Los servicios y su duración salen del catálogo de Servicios; las horas libres, de Citas,
las de una clienta (la antelación mínima cuenta y nada se solapa).
Si falla: F20; sin hueco, se le dice por qué y se le ofrecen otros.
Implicados: APPOINTMENT-F02, APPOINTMENT-F18, CUSTOMER-F10, CUSTOMER-F26, FLOW-F37, FLOW-F38, WHATSAPP_INBOX-F16,
WHATSAPP_INBOX-F19, WHATSAPP_INBOX-F20

### WHATSAPP_INBOX-F22 La clienta anula o mueve su cita por WhatsApp
Estado: hecho
Actor: cliente, propietario
Pantalla: WhatsApp: chat del cliente; Automatizaciones
Pasos:
1. La clienta escribe `no puedo ir` o `¿me la cambias al jueves?`.
2. Se busca por su número su próxima cita que sigue en pie: pendiente o confirmada y sin terminar. Una anulada no cuenta,
   aunque sea del mismo día y hora. Si no tiene ninguna, o habla de otra de otro día u hora, no se cambia nada: se le
   dice cuál se ve, si la hay, y que le contestará alguien del equipo, y su conversación queda marcada «Necesita atención».
3. Anular: la anulación te espera en **Esperan tu respuesta**; con **Aprobar** de quien puede cambiar las citas de
   cualquier profesional, se anula con las reglas del salón (si se permite y con qué antelación); fuera de plazo se
   le dice y la cita sigue.
4. Mover: se le ofrecen huecos y el cambio de la misma cita, con la misma profesional y el mismo servicio, te espera
   en **Esperan tu respuesta**; con **Aprobar** se mueve.
5. Mientras te espera, recibe el mensaje de espera (F21); después, la respuesta con lo que ha pasado. Sin tu **Aprobar**,
   su conversación queda marcada «Necesita atención», como al pedir cita (F21).
Entra: el mensaje, lo que se ha dicho antes en la conversación (F24) y la próxima cita de esa clienta: `quiero cambiar
la cita` y, después, `al jueves a las 12` la mueve igual.
Sale: la cita anulada o movida en Citas como si la anulara o moviera ella misma
(`appointment.appointment.cancelled`, `appointment.appointment.rescheduled`); nunca la de otra persona.
Si falla: F20; si Citas lo rechaza, se le explica.
Implicados: APPOINTMENT-F04, APPOINTMENT-F06, FLOW-F28, FLOW-F38, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F20

### WHATSAPP_INBOX-F23 La clienta recibe el aviso cuando el salón confirma
Estado: hecho
Actor: propietario, responsable, cliente
Pantalla: Automatizaciones; WhatsApp: chat del cliente
Pasos:
1. En Automatizaciones, debajo de la galería, en **Viene con «Bandeja de WhatsApp»**, enciende «Avisar por
   WhatsApp a la clienta cuando se confirma su cita» (FLOW-F33). Para avisar pasadas las 24 horas, crea en
   **Ajustes** la plantilla de Utilidad `appointment_confirmed` con cuatro datos (el día, la hora, el servicio
   y el profesional) y espera a que Meta la apruebe (F29).
2. Con «Las reviso yo antes», la encargada pulsa **Confirmar** en la Agenda.
3. Si la clienta tiene conversación de WhatsApp con el negocio, recibe «¡Confirmada! Te esperamos el {día} a
   las {hora} para tu {servicio} con {profesional}.», con el día y la hora en el idioma y el reloj del
   negocio.
4. La conversación se busca con el teléfono de la ficha de la clienta, y solo vale el número internacional
   exacto de una conversación de este negocio: un teléfono incompleto no avisa a nadie, y el aviso nunca sale
   a la conversación de otra persona.
5. Fuera de las 24 horas desde el último mensaje de la clienta, el aviso sale con la plantilla de Utilidad
   aprobada, porque WhatsApp no deja mandar texto libre.
6. El aviso sale con cualquier confirmación de una cita con conversación, también la de una cita que nace ya
   confirmada porque **Confirmar automáticamente las citas que reserva la clienta** está encendido en Citas
   (APPOINTMENT-F18), salvo la que se reserva en la propia conversación de WhatsApp: a esa ya le contesta la respuesta
   automática (F21) y la clienta recibe una sola confirmación.
Entra: la cita confirmada (Citas), la ficha de la clienta (Clientes) y la conversación cuyo número es
exactamente el de su ficha.
Sale: un WhatsApp a la clienta, que se ve en su conversación de la bandeja (`whatsapp_inbox.message.sent`);
el mismo aviso nunca sale dos veces.
Si falla: el motivo queda en el historial de la automatización y nada se ve en la Agenda. Sin teléfono en la
ficha o sin conversación con ese número, la automatización se para en su paso, sin error; fuera de las 24
horas sin la plantilla aprobada o con el número sin conectar, se para con
el motivo. Lo que Meta rechace después se ve en la conversación («No entregado»).
Implicados: APPOINTMENT-F03, APPOINTMENT-F18, CUSTOMER-F11, FLOW-F31, FLOW-F33, WHATSAPP_INBOX-F14,
WHATSAPP_INBOX-F29, WHATSAPP_INBOX-F33

### WHATSAPP_INBOX-F24 El cliente pide mesa por WhatsApp
Estado: hecho
Actor: cliente, propietario
Pantalla: WhatsApp: chat del cliente; Automatizaciones
Pasos:
1. El cliente escribe, por ejemplo, `Mesa para 4 el sábado a las 21`, o lo dice en varios mensajes (`Quiero reservar una
   mesa`, `El sábado a las 21`, `Somos 4`).
2. Si con ese mensaje empieza la conversación (nadie ha escrito en las 24 horas anteriores), recibe al momento un acuse
   fijo: «¡Gracias por escribirnos! Lo miro y te contesto ahora mismo.». Con la conversación en marcha
   no se repite.
3. Si no tiene ficha, se le crea una con origen WhatsApp.
4. El asistente sigue la conversación: junta lo que ha dicho en este mensaje y en los anteriores y pregunta solo lo que
   falta. Se mira si ese día abre, los turnos y las mesas libres; la hora y cuántos son los dice el cliente, nunca el
   asistente. Lo que ya pidió no se propone dos veces porque después dé las gracias o pregunte: el asistente sabe cómo
   está cada cosa que propuso en esa conversación (te espera, dijiste que no, nadie contestó a tiempo o ya está hecha),
   contesta a lo que se le pregunta y solo habla de ello si le preguntan. Tras un **No** no lo propone otra vez, salvo que
   el cliente lo pida de nuevo.
5. Si hay sitio, el asistente propone reservarla; si no, le ofrece otras horas en una lista corta y numerada
   (F19) o apuntarle en la lista de espera.
6. La reserva (o la entrada en la lista de espera) te espera en Automatizaciones, en **Esperan tu respuesta**, y él
   recibe un mensaje de espera, uno por propuesta y en el idioma en que escribe, del tipo «Lo consulto con el
   restaurante y te confirmo enseguida.»; con
   **Aprobar** se hace y él recibe la respuesta: que la mesa está reservada, o que se la ha apuntado y el
   restaurante se la confirma, según F16. Con **No**, o si nadie contesta en 72 horas, no se reserva nada y su
   conversación queda marcada «Necesita atención»: contéstale desde la bandeja. No se marca si alguien del equipo ya le
   ha escrito después del mensaje de espera. Le llega solo el mensaje escrito para él, nunca lo que el asistente
   se dice a sí mismo (FLOW-F38).
Entra: el mensaje escrito, la ficha de su teléfono si ya la tiene y lo que se ha dicho antes en esa conversación, de los
dos lados: los últimos 20 turnos escritos de las 24 horas anteriores (lo que el negocio escribe seguido, como una carta, cuenta
como uno), también lo que le contestaste desde la bandeja o
desde el móvil. No entran las fotos y notas de voz sin texto, las reacciones, lo que no le llegó ni los chats antiguos
que trajo conectar el número.
Sale: reserva de origen WhatsApp, confirmada o pendiente, o entrada en la lista de espera (Reservas,
`reservation.reservation.created`), con el teléfono desde el que escribe y el nombre que dé en el mensaje (si no da ninguno, el de su WhatsApp), ligada a
su ficha o, si su teléfono no tiene, a una nueva de origen WhatsApp (Clientes), y respuesta por WhatsApp; nunca a la
ficha de otra persona aunque el mensaje la nombre, ni con otro teléfono aunque el mensaje lo dé: la ficha y el
teléfono los pone la automatización y el asistente no puede cambiarlos.
Si falla: F20; sin plazas o con demasiados comensales, se le explica.
Implicados: RESERVATION-F05, RESERVATION-F14, RESERVATION-F17, CUSTOMER-F10, FLOW-F37, FLOW-F38,
WHATSAPP_INBOX-F16, WHATSAPP_INBOX-F19, WHATSAPP_INBOX-F20

### WHATSAPP_INBOX-F25 El cliente anula o cambia su mesa por WhatsApp
Estado: hecho
Actor: cliente, propietario
Pantalla: WhatsApp: chat del cliente; Automatizaciones
Pasos:
1. El cliente escribe `no podemos ir` o `¿podemos pasarla a las 22?`.
2. Se le contesta como al pedir mesa (F24), con el acuse solo si empieza la conversación, y se busca por su
   número su próxima reserva que sigue en pie: pendiente o confirmada, y sin que haya pasado su hora en más de lo que el
   restaurante espera a una reserva (RESERVATION-F03). Una anulada no cuenta, aunque sea del mismo día y hora. Si no
   tiene ninguna, o habla de otra de otro día u hora, no se cambia nada: se le dice cuál se ve, si la hay, y que le
   contestará alguien del equipo, y su conversación queda marcada «Necesita atención».
3. El cambio o la anulación de esa misma reserva te espera en Automatizaciones, en **Esperan tu respuesta**, con la
   reserva nombrada por su cliente, su día y su hora, y él recibe el mensaje de espera (F24). Una anulación solo la puede aprobar quien puede anular
   reservas.
4. Con **Aprobar** se hace con las reglas del restaurante y se le contesta con lo que ha pasado. Con **No**, o si
   nadie contesta en 72 horas, no se cambia ni se anula nada y su conversación queda marcada «Necesita
   atención», como al pedir mesa (F24).
Entra: el mensaje, lo que se ha dicho antes en la conversación (F24) y la próxima reserva de ese cliente: `quiero cambiar
la reserva` y, después, `a las 22` la cambia igual.
Sale: la reserva cambiada (`reservation.reservation.updated`) o anulada (`reservation.reservation.status_changed`)
en Reservas, y la respuesta por WhatsApp; nunca la de otra persona: el cambio y la anulación van siempre a nombre de
la ficha de su número, que pone la automatización y el asistente no puede cambiar ni quitar, así que Reservas rechaza
la de una reserva que no es suya aunque se apruebe, y la tarjeta de **Esperan tu respuesta** dice de quién es la
reserva antes de tu **Aprobar**.
Si falla: F20; si Reservas lo rechaza, se le explica.
Implicados: RESERVATION-F09, RESERVATION-F18, FLOW-F28, FLOW-F38, WHATSAPP_INBOX-F20, WHATSAPP_INBOX-F24

### WHATSAPP_INBOX-F26 El cliente recibe el aviso cuando el restaurante confirma
Estado: hecho
Actor: propietario, responsable, cliente
Pantalla: Automatizaciones; Reservas; WhatsApp: chat del cliente
Pasos:
1. En Automatizaciones, debajo de la galería, en **Viene con «Bandeja de WhatsApp»**, enciende «Avisar por
   WhatsApp al cliente cuando se confirma su reserva» (FLOW-F33). Para avisar pasadas las 24 horas, crea en
   **Ajustes** la plantilla de Utilidad `reservation_confirmed` con tres datos (el día, la hora y los
   comensales) y espera a que Meta la apruebe (F29).
2. Con «Confirmar solas las reservas nuevas» apagado, el encargado pulsa «Confirmar» en la reserva Pendiente,
   en Reservas.
3. Si el cliente tiene conversación de WhatsApp con el negocio, recibe «¡Confirmada! Te esperamos el {día} a
   las {hora}, mesa para {comensales}.», con el día y la hora en el idioma y el reloj del negocio.
4. La conversación se busca con el teléfono de la reserva (el de su conversación, si la reserva llegó por
   WhatsApp), y solo vale el número internacional exacto de una conversación de este negocio: un teléfono
   incompleto no avisa a nadie, y el aviso nunca sale a la conversación de otra persona.
5. Fuera de las 24 horas desde el último mensaje del cliente, el aviso sale con la plantilla de Utilidad
   aprobada, porque WhatsApp no deja mandar texto libre.
6. El aviso sale con cualquier confirmación de una reserva con conversación, también la de una reserva que
   nace ya confirmada porque «Confirmar solas las reservas nuevas» está encendido, salvo la que se reserva en la
   propia conversación de WhatsApp: a esa ya le contesta la respuesta automática (F24) y el cliente recibe una sola
   confirmación. Sentarla, completarla, cancelarla o marcar que no se presentó no avisan.
Entra: la reserva confirmada (Reservas) y la conversación cuyo número es exactamente el de la reserva.
Sale: un WhatsApp al cliente, que se ve en su conversación de la bandeja (`whatsapp_inbox.message.sent`);
el mismo aviso nunca sale dos veces.
Si falla: el motivo queda en el historial de la automatización y nada se ve en Reservas. Sin teléfono en la
reserva o sin conversación con ese número, la automatización se para en su paso, sin error; fuera de las 24
horas sin la plantilla aprobada o con el número sin conectar, se para con
el motivo. Lo que Meta rechace después se ve en la conversación («No entregado»). Un negocio sin Reservas no
ve esta automatización.
Implicados: RESERVATION-F07, RESERVATION-F19, FLOW-F31, FLOW-F33, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F29,
WHATSAPP_INBOX-F33

### WHATSAPP_INBOX-F27 Ver las plantillas y lo que dice Meta de cada una
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. **Ajustes → Plantillas de Meta** lista las plantillas con su estado en Meta; una rechazada enseña
   «Motivo de Meta: …» en el idioma de quien lo lee: su formato no es válido, su contenido no corresponde a
   su categoría o incumple las políticas de WhatsApp; con un motivo que el Hub no conoce, «consúltalo en
   WhatsApp Manager».
2. Cuando Meta cambia el veredicto, la tabla cambia sola.
Entra: la lista que erplora.com manda al Hub cada vez que cambia.
Sale: nada; una plantilla que Meta ya no lista queda «Borrada en WhatsApp Manager» y no se puede enviar.
Si falla: si la tabla no carga, el motivo con **Reintentar**; si erplora.com no manda la lista, se queda
la última que mandó.
Implicados: erplora.com, Meta

### WHATSAPP_INBOX-F28 Traer las plantillas creadas en WhatsApp Manager
Estado: hecho
Actor: sistema
Pantalla: Ajustes
Pasos:
1. El negocio crea una plantilla en WhatsApp Manager.
2. Aparece en **Ajustes → Plantillas de Meta** en cuanto erplora.com la manda, con su texto, sus
   variables, sus botones y su estado.
3. Las que el Hub no sabe rellenar al enviar (cabecera con ubicación o con una variable; variables con
   nombre en vez de número; códigos de verificación) se ven con su estado y «No se puede enviar ni editar
   aquí: se gestiona en WhatsApp Manager.», pero no se ofrecen para enviar ni se editan aquí; sí se pueden
   borrar.
4. Las que llevan una foto, un vídeo o un documento en la cabecera se envían desde la bandeja eligiendo el
   archivo, pero se editan allí: dicen «Se edita en WhatsApp Manager.».
Entra: la lista de plantillas que erplora.com trae de Meta.
Sale: cada plantilla guardada como la tiene Meta.
Si falla: nunca pisa una plantilla del Hub que todavía va hacia Meta ni trae de vuelta una borrada aquí.
Implicados: erplora.com, WhatsApp Manager

### WHATSAPP_INBOX-F29 Crear una plantilla y mandarla a revisión
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes, Plantilla (hoja)
Pasos:
1. En **Ajustes → Plantillas de Meta**, pulsar **Añadir plantilla**.
2. Escribir el nombre, elegir idioma y categoría (Utilidad o Marketing) y escribir el texto con el número
   de cada variable entre dobles llaves donde va, empezando por el 1, con un ejemplo de cada una; si se quiere, cabecera, pie y botones
   (respuestas rápidas juntas, hasta dos enlaces y una llamada; diez como mucho).
3. Para una cabecera con foto, vídeo o documento, elegir «Foto», «Vídeo» o «Documento» en **Tipo de
   cabecera** y pulsar **Elegir archivo** (una foto JPEG o PNG hasta 5 MB, un vídeo MP4 hasta 16 MB o un
   PDF hasta 25 MB): se guarda al momento en los archivos del negocio y la hoja enseña su miniatura (la
   foto, o el primer fotograma del vídeo con el signo de reproducir; un documento, su icono) junto a su
   nombre y su peso. Meta revisa la plantilla con ese archivo; sin él no se envía a revisión.
4. Pulsar **Enviar a revisión de Meta**: la plantilla sale en la lista «Sin enviar a Meta» con
   «Enviándose a Meta…» y pasa a «En revisión» en cuanto Meta la recibe. La de una cabecera con archivo
   nombra el suyo («Foto: …»).
5. Cuando Meta decide, pasa sola a «Aprobada» (ya se puede enviar desde la bandeja) o a «Rechazada» con su motivo.
Entra: nombre, idioma, categoría, cabecera (un texto, o una foto, un vídeo o un documento), texto,
ejemplos, pie, botones y una clave del guardado (la misma al reintentar).
Sale: el archivo de la cabecera guardado en los archivos del negocio al elegirlo (aviso
`whatsapp_inbox.template_sample.uploaded`); la plantilla guardada y, tras el guardado, entregada a
erplora.com con su archivo para que la registre en Meta; aviso `whatsapp_inbox.template.created`.
Si falla: lo que falta al pulsar **Enviar a revisión de Meta** se marca en su campo («Rellena este campo.») o se dice arriba («Elige el archivo del encabezado.»), y no se envía nada; lo que Meta no aceptaría se dice debajo de su campo (un nombre con mayúsculas o espacios,
variables sin numerar en orden o con nombre, una variable sin ejemplo, una variable en la cabecera o
el pie, más de 60 caracteres en la cabecera o el pie, botones mezclados o de más); el mismo nombre en el
mismo idioma: «Ya hay una plantilla «…» en ese idioma.», que se quita al cambiar el nombre o el idioma. Un archivo que no es del tipo elegido se dice
debajo y no se guarda («Elige una foto JPEG o PNG.», «Elige un vídeo MP4.», «Elige un documento PDF.»), y
uno que pesa de más también («Este archivo pesa más de 5 MB: elige uno más ligero.»); uno que no cabe en el
espacio para archivos del plan (lo cuentan juntos los archivos del negocio y los de las cabeceras), como
en Archivos: «No queda espacio para ese archivo…» con el espacio que incluye tu plan; si no se pudo subir: «No se pudo
subir el archivo. Inténtalo de nuevo.». Si la foto o el vídeo no se pueden enseñar, la hoja lo dice bajo
su nombre («No se ha podido mostrar la foto.», «No se ha podido mostrar el vídeo.») y se sigue pudiendo
enviar. Si al entregarla el archivo ya no está en los
archivos del negocio, la lista dice «No aceptada: El archivo de la cabecera ya no está en los archivos del
negocio: vuelve a elegirlo con Editar.». Si Meta no la acepta o pide esperar, la lista
dice «No aceptada: …» con el motivo de Meta («Meta no ha contestado. Inténtalo de nuevo en unos
minutos.» cuando Meta no contesta: nunca culpa a ERPlora) y se corrige con **Editar** o se repite con
**Volver a enviar a Meta**. Si erplora.com no contesta, la lista lo dice y **Volver a enviar a Meta** la
entrega otra vez con la misma clave (también sola, a los pocos minutos, mientras erplora.com no conteste): nunca se registra dos veces.
Al pulsarlo, un aviso dice cómo queda: «recordatorio: Aprobada · Enviándose a Meta…».
Implicados: erplora.com, Meta

### WHATSAPP_INBOX-F30 Editar una plantilla
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes, Plantilla (hoja)
Pasos:
1. En **Ajustes → Plantillas de Meta**, pulsar **Editar** en la fila (o tocarla). La hoja tiene su propia dirección:
   con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Cambiar el texto, los ejemplos, la cabecera (también su archivo, que la hoja enseña con su miniatura, con
   **Cambiar archivo**), el pie o los botones (la categoría, solo si Meta la rechazó; el nombre y el idioma no cambian) y pulsar **Guardar y
   enviar a Meta**.
3. Una plantilla aprobada se sigue enviando tal como Meta la aprobó mientras el cambio va de camino
   («Hasta que Meta apruebe los cambios, se sigue enviando la aprobada.»); en cuanto Meta lo recibe, pasa
   a «En revisión» con el texto nuevo.
Entra: el cambio y una clave del guardado (la misma al reintentar).
Sale: el cambio guardado aparte hasta que Meta lo recibe, para que su veredicto nunca caiga sobre un
texto cambiado después; aviso `whatsapp_inbox.template.updated`.
Si falla: una plantilla en revisión no se cambia («Meta está revisando esta plantilla: espera a su
veredicto para cambiarla.»), ni una que va de camino («Esta plantilla se está enviando a Meta: espera
un momento.»); la que tiene algo que el Hub no sabe escribir, o está desactivada o borrada en WhatsApp
Manager, se cambia allí («Esta plantilla se cambia en WhatsApp Manager: el Hub no puede cambiarla.»);
la categoría de una aprobada: «Meta solo deja cambiar la categoría de una plantilla que ha rechazado.».
Si el cambio no llega a Meta, la fila dice «Cambios sin enviar: …» con **Volver a enviar a Meta**; lo
demás, como al crearla. El enlace de una plantilla que ya no se puede editar (en revisión, de WhatsApp Manager o
borrándose) no abre la hoja y avisa «Esta plantilla no se puede editar ahora.»; el de una que ya no existe, «Esa
plantilla ya no existe.».
Implicados: erplora.com, Meta

### WHATSAPP_INBOX-F31 Borrar una plantilla
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Ajustes → Plantillas de Meta**, pulsar **Borrar** en la fila.
2. Leer «¿Borrar esta plantilla?» con su nombre y su idioma y el aviso «Una plantilla aprobada tarda
   días en volver a aprobarse.»; pulsar **Borrar plantilla** (o **Cancelar**).
3. Ya no se puede enviar. Sale de la lista en cuanto Meta confirma; mientras tanto la fila dice
   «Borrándose en Meta».
Entra: la plantilla.
Sale: la plantilla borrada aquí y, tras el guardado, el borrado de esa plantilla en ese idioma pedido a
erplora.com (una que Meta nunca tuvo se borra sin preguntar); aviso `whatsapp_inbox.template.deleted`.
Si falla: si Meta ya no la tenía, cuenta como borrada; si erplora.com o Meta no contestan, la fila dice
«Borrándose en Meta» con el motivo y **Volver a enviar a Meta** lo pide otra vez. La lista que manda
Meta nunca la trae de vuelta, aunque la siga listando hasta borrarla; una nueva con el mismo nombre sí
se puede crear.
Implicados: erplora.com, Meta

### WHATSAPP_INBOX-F32 Contestar desde la bandeja
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Abrir la conversación, pestaña **Responder**.
2. Escribir y pulsar **Enviar** (o Ctrl+Intro).
3. El mensaje aparece en el hilo, a la derecha, «Enviando…»; **Sin leer** queda a cero y la respuesta automática deja de
   contestar en esa conversación. En cuanto
   erplora.com lo acepta pasa a «Enviado».
4. **Descartar** (la papelera) borra lo escrito y pliega el redactor; con algo escrito pregunta antes («¿Descartar el
   borrador?», con **Cancelar** y **Descartar**).
5. Lo escrito y no enviado sigue en su conversación mientras la persona está en la bandeja: abrir otra conversación
   o pulsar **Cerrar** no lo borra, y al volver está ahí. Salir de la bandeja con algo a medias, en la conversación
   que sea, pregunta «¿Descartar los cambios?», con **Seguir editando** y **Descartar cambios**; al recargar o cerrar
   la pestaña pregunta el navegador. El Hub no guarda borradores.
Entra: el texto (hasta 4096 caracteres) y una clave del mensaje (la pantalla y el asistente la generan;
la misma al reintentar el mismo mensaje, otra para otro).
Sale: el mensaje guardado en cola y, tras el guardado, entregado a erplora.com; avisos
`whatsapp_inbox.message.sent` y, al contestar erplora.com, `whatsapp_inbox.message.status_changed`.
Un texto con las marcas de Markdown sale con las de WhatsApp, también el que escribe el asistente o una
respuesta automática (F21, F22, F24, F25): la negrita `**así**` como `*así*`, el tachado con una virgulilla a cada lado
en vez de dos y un título como una línea en negrita. La burbuja enseña el texto tal como le llega al cliente, con la
firma de quien escribe si está encendida (F40).
Si falla: si no se puede ni guardar, el redactor conserva el texto con «No se pudo enviar. Lo escrito sigue aquí.»,
el motivo y **Reintentar**, que lo envía con la misma clave: han pasado más de 24 horas desde el último mensaje del
cliente («Han pasado más de 24 horas…»), el cliente no ha escrito todavía («Este cliente todavía no te ha
escrito…»), o el número no está conectado o el Hub no llega a
erplora.com (el redactor lo dice antes de escribir). Si se corta la conexión justo después de **Enviar**, el
mensaje puede haberse guardado: el mismo texto enviado otra vez lleva la misma clave y no sale dos veces, y otro
texto escrito encima es otro mensaje, con su propia clave, y sale también. La misma clave con otro texto, otra
plantilla u otros valores se rechaza («Con la clave de este mensaje ya se envió otro distinto. Envía este con una
clave propia.», `whatsapp_inbox.attempt_key_reused`), nunca devuelve el mensaje anterior como si fuera el nuevo.
Si erplora.com lo rechaza (número bloqueado…), la burbuja dice «No entregado» y su motivo; si
erplora.com no tiene conectado el número del negocio, lo dice el Hub con sus palabras («WhatsApp no está
conectado: conecta el número en Ajustes para enviar.»), nunca como motivo de Meta.
Si erplora.com no contesta, no confirma o pide ir más despacio, la burbuja dice «No enviado» con
**Reintentar**, que lo entrega otra vez con la misma clave: nunca sale dos veces. Sale siempre por el número
del negocio, lo reintente quien lo reintente.
Implicados: erplora.com, Meta, WHATSAPP_INBOX-F40, WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F33 Enviar una plantilla
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En **Responder**, pulsar **Plantilla**: se abre «Enviar una plantilla» con las plantillas
   **aprobadas** que el Hub sabe rellenar (nombre, idioma, categoría y texto).
2. Elegir una y rellenar sus variables (la 1, la 2…); la vista previa enseña el texto final.
3. Si su cabecera lleva una foto, un vídeo o un documento, la hecha aquí trae ya el suyo (su miniatura, su
   nombre y su peso, con **Cambiar archivo**) y la hecha en WhatsApp Manager pide **Elegir archivo** («Ningún
   archivo elegido»): se guarda al momento en los archivos del negocio y se ve su miniatura, con lo que admite
   («JPEG o PNG, hasta 5 MB.») y «El cliente recibe la plantilla con este archivo.»; la foto o el vídeo que
   no se pueden enseñar lo dicen bajo su nombre, como al crear la plantilla.
4. Pulsar **Enviar**: el mensaje aparece en el hilo como una respuesta; el de una cabecera con archivo lo nombra
   («Foto · carta.jpg»).
También por el asistente o la API a un número que aún no ha escrito («envía la plantilla de
recordatorio a este número»): se crea su conversación. Una automatización no usa este envío sino uno más
estrecho, que nunca crea una conversación: solo escribe a la que ya existe con el número internacional exacto.
La excepción es el recordatorio de la cita: sale por este envío de plantilla, con su plantilla
aprobada y solo al número internacional exacto de la ficha, y abre la conversación si ese número no tiene ninguna.
Un número escrito a mano es del país del negocio
salvo que lleve su prefijo.
Entra: la plantilla (nombre e idioma), sus variables, el archivo de su cabecera (si lleva foto, vídeo o
documento: el suyo o el elegido), una clave del mensaje y la conversación o el número. Una automatización
envía las mismas que la bandeja sabe rellenar: la de cabecera con archivo sale con el que eligió su paso **Enviar
un mensaje** (FLOW-F32) o, si no eligió ninguno, con el suyo; sin ninguno de los dos no sale.
Sale: el mensaje guardado y entregado como en F32; aviso `whatsapp_inbox.message.sent`.
Si falla: una plantilla de **Marketing** solo se envía a una clienta con ficha y con el consentimiento
de marketing por WhatsApp dado en Clientes («Esta clienta no ha dado su consentimiento para recibir
publicidad por WhatsApp.»); una plantilla no aprobada, borrada o que el Hub no sabe rellenar no se
puede elegir; faltan variables: «Rellena todas las variables de la plantilla.»; un número incompleto:
«Esto no es un número de teléfono.» y no se guarda nada; sin el archivo de su cabecera: «Elige el archivo de
la cabecera: la plantilla se envía con él.»; un archivo que no es del tipo o pesa de más se dice debajo
(«Elige una foto JPEG o PNG.») y no se guarda, igual que uno que no cabe en el espacio del plan. Si al
entregarlo el archivo ya no está en los archivos del
negocio, el mensaje dice «El archivo de la cabecera ya no está en los archivos del negocio: vuelve a enviar
la plantilla eligiendo su archivo.»; si Meta no toma el archivo o no contesta, «Meta no ha contestado.
Inténtalo de nuevo en unos minutos.» y se vuelve a entregar con la misma clave (nunca culpa a ERPlora). Enviada
otra vez tras un corte, la misma plantilla con los mismos valores y el mismo archivo lleva la misma clave; otra
plantilla, otros valores u otro archivo, otra. El resto, como al contestar desde la bandeja.
Implicados: Clientes (el consentimiento de marketing), erplora.com, Meta, FLOW-F32, WHATSAPP_INBOX-F39

### WHATSAPP_INBOX-F34 Saber si un mensaje llegó y se leyó
Estado: hecho
Actor: todos
Pantalla: Bandeja de entrada
Pasos:
1. Cada mensaje enviado lleva su estado: **Enviando…**, **Enviado**, **Entregado**, **Leído**, **No
   entregado** (con el motivo de Meta o de erplora.com dicho en palabras del Hub, en el idioma de quien lo lee:
   «El número del cliente no puede recibir mensajes de WhatsApp…», que han pasado más de 24 horas desde su último
   mensaje, que Meta no lo entrega para que el cliente no reciba demasiados mensajes de marketing y, para un motivo
   sin nombre, «Meta no ha entregado el mensaje. Si vuelve a pasar, contacta con el soporte.»; nunca el texto de
   Meta en inglés) o **No enviado** (con **Reintentar**). Si no se
   entregó porque WhatsApp retiró el permiso del número, dice «Hay que reconectar» con **Volver a conectar**,
   que lleva a **Tu número** en **Ajustes** (solo quien puede configurar; sin **Reintentar**, que volvería a
   fallar); con el número de vuelta, el mensaje queda con «El permiso de WhatsApp para tu número había
   caducado.».
2. Cambia solo, sin recargar, cuando erplora.com lo cuenta.
Entra: cada estado que erplora.com recibe de Meta para un mensaje del Hub.
Sale: el estado solo avanza (un «Entregado» que llega tarde no deshace un «Leído»); un estado que llega
antes que la respuesta de erplora.com se casa con el mensaje por su clave y no se pierde; aviso
`whatsapp_inbox.message.status_changed`.
Si falla: un estado de un mensaje que el Hub no conoce se ignora sin error.
Implicados: erplora.com, Meta

### WHATSAPP_INBOX-F35 Cambiar el estado de una conversación
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En el panel, pulsar **Abierta**, **Pendiente** (esperando al cliente) o **Cerrada** (resuelta).
2. La lista lo enseña al momento en todas las pantallas.
3. Si el cliente vuelve a escribir, la conversación vuelve a **Abierta** sola.
4. Al dejarla **Cerrada**, la respuesta automática vuelve a contestar en ella.
Entra: el estado elegido.
Sale: aviso `whatsapp_inbox.conversation.status_changed`.
Si falla: el motivo dentro del panel; el estado no cambia.
Implicados: WHATSAPP_INBOX-F41

### WHATSAPP_INBOX-F36 Dejar una nota interna
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En el panel, pestaña **Nota interna**, también cuando no se puede enviar nada: escribir y pulsar **Añadir nota**
   (**Cancelar** pliega el redactor). Una nota a medias sigue en su conversación y pregunta al salir de la bandeja,
   igual que una respuesta.
2. La nota sale en el hilo, en amarillo, con su autor (por el nombre con que lo nombra el resto del Hub, nunca su
   correo) y su hora; el cliente nunca la ve.
3. Quien la escribió, el responsable, el administrador y el propietario pueden **Borrarla**.
Entra: el texto de la nota.
Sale: aviso `whatsapp_inbox.note.added` / `whatsapp_inbox.note.deleted`.
Si falla: el motivo en el panel; el empleado no borra la nota de otra persona.
Si al añadirla no llega la respuesta del servidor (la conexión se corta): «No hemos podido confirmar si la nota se añadió.
Si vuelves a añadirla no se duplicará.», con el texto en su sitio; al volver a pulsar **Añadir nota**, si la nota ya se
había añadido, se queda esa y no sale otra.
Implicados: ninguna otra app

### WHATSAPP_INBOX-F37 Unir la conversación a una ficha o crear la ficha
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En el panel sin ficha, **Unir a una ficha** busca en Clientes por nombre, teléfono o email; elegir
   una la une.
2. O **Crear ficha**: crea en Clientes una ficha con el nombre de WhatsApp (o el número) y el número,
   con origen «WhatsApp», y la une. Si no hay nombre de WhatsApp y quien la crea no ve el contacto de los clientes,
   la ficha se llama por el número enmascarado («+346••••2333») y guarda el número en su teléfono.
3. Con ficha, **Ver ficha** lleva a ella y **Desunir** la quita.
Entra: la ficha elegida, o nada para crearla.
Sale: aviso `whatsapp_inbox.conversation.customer_linked`.
Si falla: los motivos de Clientes (por ejemplo, un número que no es válido).
Implicados: Clientes, BASE-F119

### WHATSAPP_INBOX-F38 Saber a qué pregunta contesta lo que toca la clienta
Estado: hecho
Actor: cliente, sistema
Pantalla: Bandeja de entrada
Pasos:
1. El negocio envía una plantilla con respuestas rápidas («Sí», «No») o un mensaje con botones.
2. La clienta toca una opción: en el hilo sale con el texto de la opción, marcada «Respuesta de botón» («Respuesta a un
   menú» si la eligió de una lista) y, encima, el mensaje del negocio al que contesta, en tres líneas como mucho, como
   cita WhatsApp una respuesta: con dos preguntas abiertas se ve cuál es de cuál. Si el hilo no tiene ese mensaje (no lo
   envió este Hub, o es anterior a lo cargado hasta pulsar **Ver anteriores**), lleva solo la marca.
3. La app que espera esa respuesta (un recordatorio de cita) sabe a cuál de sus mensajes contesta,
   aunque haya dos preguntas abiertas.
Entra: la opción tocada (su identificador y su texto) y el mensaje al que contesta, que manda
erplora.com o que el Hub lee de lo que mandó Meta.
Sale: la opción guardada con el mensaje; aviso `whatsapp_inbox.message.received` con el mensaje del Hub
al que contesta y la opción, vacíos (nunca ausentes) cuando no contesta a nada que enviara este Hub.
Si falla: si contesta a un mensaje que no envió este Hub (o cita uno suyo propio), el aviso no apunta a
ninguno.
Implicados: erplora.com; la cita que nombra el recordatorio (APPOINTMENT-F30), el recordatorio con Confirmar y Anular (WHATSAPP_INBOX-F39)

### WHATSAPP_INBOX-F39 El recordatorio de la cita sale por WhatsApp con Confirmar y Anular
Estado: no hecho — falta la receta de fábrica, la plantilla con botones que abre conversación y la respuesta a los
botones (hub#2859)
Actor: propietario, responsable, cliente
Pantalla: Automatizaciones; WhatsApp: chat del cliente
Pasos:
1. En Automatizaciones, debajo de la galería, en **Viene con «Bandeja de WhatsApp»**, enciende «Avisar por WhatsApp a
   la clienta antes de su cita» (FLOW-F33). El aviso lo pide Citas cuando la cita entra en la ventana de 24 horas
   (APPOINTMENT-F30). Para que salga, crea en **Ajustes** la plantilla de Utilidad `appointment_reminder` con cuatro
   datos (el día, la hora, el servicio y el profesional) y dos botones de respuesta rápida, «Confirmar» y «Anular», y
   espera a que Meta la apruebe (F29).
2. El recordatorio sale siempre con la plantilla aprobada, también dentro de las 24 horas del último mensaje de la
   clienta: sale unas 24 horas antes de la cita, casi siempre fuera de esa ventana, y fuera de ella —y para abrir una
   conversación— WhatsApp solo deja pasar una plantilla aprobada; un solo envío vale dentro y fuera. Sale por el
   envío de plantilla de la bandeja (WHATSAPP_INBOX-F33), el que abre la conversación si el número no tiene ninguna,
   no por el envío estrecho de las automatizaciones (`whatsapp_inbox.message.notify`, FLOW-F31), que solo escribe a
   la conversación viva. Sale al número internacional exacto de la ficha de la clienta y nunca a la conversación de
   otra persona.
3. La clienta toca **Confirmar**: queda la marca **«Confirmada por la clienta»** en su cita (APPOINTMENT-F30), con
   su propio aviso `appointment.appointment.customer_confirmed`; el estado no cambia (una Pendiente la confirma el
   equipo, APPOINTMENT-F03) y recibe la respuesta con lo que ha pasado. Toca **Anular**: se anula con la política de
   la clienta (APPOINTMENT-F06); fuera de plazo, o con la cancelación apagada, se le explica y la cita sigue. Lo hace
   el toque de la clienta sobre su propia cita: no pasa por el asistente ni espera en **Esperan tu respuesta**, a
   diferencia de lo que escribe libre (F22).
4. El botón actúa sobre la cita que nombraba el recordatorio (F38), nunca sobre otra de la clienta. Si la marca de
   confirmada por la clienta ya estaba, o la cita ya estaba anulada o completada, se le dice y el botón no cambia nada.
5. La respuesta sale en el idioma del negocio, con el día y la hora en su reloj, como los demás avisos (F23).
Entra: el aviso `appointment.appointment.reminder_due` de Citas, la cita, la ficha de la clienta (Clientes) y la
plantilla aprobada con sus botones.
Sale: un WhatsApp a la clienta, que se ve en su conversación de la bandeja (`whatsapp_inbox.message.sent`); el mismo
recordatorio nunca sale dos veces; la marca «Confirmada por la clienta» (`appointment.appointment.customer_confirmed`)
o la anulación de la clienta (`appointment.appointment.cancelled`) (APPOINTMENT-F30) y la respuesta en su conversación.
Si falla: el motivo queda en el historial de la automatización y nada se ve en la Agenda. Sin teléfono en la ficha,
sin la plantilla aprobada o con el número sin conectar, se para con el
motivo. Lo que Meta rechace después se ve en la conversación («No entregado»).
Implicados: APPOINTMENT-F03, APPOINTMENT-F06, APPOINTMENT-F30, CUSTOMER-F11, FLOW-F31, FLOW-F33,
WHATSAPP_INBOX-F22, WHATSAPP_INBOX-F23, WHATSAPP_INBOX-F29, WHATSAPP_INBOX-F33,
WHATSAPP_INBOX-F38

### WHATSAPP_INBOX-F40 Firmar los mensajes con el nombre de quien escribe
Estado: hecho
Actor: propietario, administrador; empleado, responsable (al contestar); cliente
Pantalla: Ajustes; Bandeja de entrada
Pasos:
1. En **Ajustes → Tus mensajes**, enciende **Firmar los mensajes con el nombre de quien escribe**. Viene apagado, se
   guarda al momento y vale para todo el negocio.
2. Desde entonces, cada texto que una persona envía desde la bandeja le llega al cliente con su nombre en negrita
   en la primera línea y el mensaje debajo. El nombre es el que el Hub enseña de ella: el de «Mi perfil»; si no, el de su
   ficha de Personal; si no, el de su cuenta. La burbuja lo enseña igual que le llega al cliente.
3. Lo que no escribe una persona en la bandeja sale sin firma: las respuestas automáticas y los avisos, lo que envía el
   asistente, lo que envía una llave de API y las plantillas, cuyo texto aprueba Meta.
4. Al apagarlo, los mensajes siguientes salen sin nombre; los ya enviados no cambian.
Entra: el interruptor, encendido o apagado.
Sale: el ajuste guardado; aviso `whatsapp_inbox.settings.updated`. El mensaje se guarda ya firmado, así que un
**Reintentar** entrega el mismo texto, con una sola firma.
Si falla: «No se pudo guardar el ajuste. Inténtalo otra vez.», y el interruptor vuelve a como estaba. La firma cuenta en
los 4096 caracteres que admite WhatsApp: si con ella el mensaje se pasa, no sale nada, el redactor conserva el texto y
dice cuántos caracteres caben.
Implicados: WHATSAPP_INBOX-F32, STAFF-F01

### WHATSAPP_INBOX-F41 La respuesta automática se calla cuando contesta una persona
Estado: hecho
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada; WhatsApp: chat del cliente
Pasos:
1. Con una respuesta automática activada, alguien del equipo entra en una conversación: escribe al cliente
   desde la bandeja o desde el móvil, se la asigna o se la asigna a otra persona.
2. Desde ese momento la respuesta automática no contesta en esa conversación, tampoco lo que el asistente tuviera a
   medias. En las demás sigue contestando. Lo que mandan la propia respuesta automática, otra automatización, el
   asistente o una llave de API no la pone en pausa.
   Tampoco el mensaje de ausencia o de bienvenida que manda sola la app WhatsApp Business del móvil. WhatsApp no dice
   cuál es automático, así que se toma por automático el que sale del móvil en los 15 segundos siguientes a un mensaje
   del cliente: a una persona no le da tiempo a leerlo y contestar. Si alguien del equipo ya lleva la conversación, ese
   mensaje tan rápido cuenta como su respuesta, pero no alarga la pausa.
3. Al abrir la conversación se ve encima del hilo «La respuesta automática está en pausa en esta conversación. Fin de la
   pausa: 18:30.» (con el día, si no es hoy), con **Reanudar la respuesta automática** (solo el icono).
4. Vuelve sola a las 4 horas de lo último que hizo el equipo en ella (cada mensaje vuelve a contar desde cero) o al
   dejar la conversación **Cerrada**. Con **Reanudar la respuesta automática** vuelve en el acto.
5. Al volver, contesta desde el siguiente mensaje del cliente, con lo que se ha dicho antes, también lo que le escribió
   el equipo: lo que llegó durante la pausa no lo contesta después.
Entra: quién escribe o asigna. Para quedarse una conversación sin escribir todavía, basta **Asignármela**.
Sale: la pausa de esa conversación y su hora de fin; al reanudarla, el aviso
`whatsapp_inbox.conversation.auto_reply_resumed`. Mientras dura, el cliente que escribe cuenta entre los que esperan
respuesta (F09).
Si falla: el motivo dentro del panel y la pausa sigue. Una propuesta que ya esperaba en **Esperan tu respuesta** sigue
ahí: con **Aprobar** se hace y al cliente se le contesta, aunque la conversación esté en pausa.
Implicados: WHATSAPP_INBOX-F07, WHATSAPP_INBOX-F08, WHATSAPP_INBOX-F09, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15,
WHATSAPP_INBOX-F21, WHATSAPP_INBOX-F22, WHATSAPP_INBOX-F24, WHATSAPP_INBOX-F25, WHATSAPP_INBOX-F32, WHATSAPP_INBOX-F33,
WHATSAPP_INBOX-F35, FLOW-F36

### WHATSAPP_INBOX-F42 Activar «Contestar preguntas»
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Ajustes → ¿Para qué lo usas?**, la tarjeta **Contestar preguntas** explica qué hace: «WhatsApp contesta por sí solo a
   las preguntas sobre tu negocio (horario, dirección, carta o servicios y precios). No reserva: lo que no sabe te lo
   deja a ti.». Es para el negocio que no quiere reservas por WhatsApp; «Reservar citas» y «Reservar mesa» ya contestan
   estas preguntas.
2. Pulsa **Activar**, lee qué hará y confirma con **Activar** (o **Ahora no**). Si hay otra respuesta encendida, avisa de
   que se apaga.
3. La tarjeta pasa a «Activa» con **Desactivar** y dice «Listo. Escríbete desde otro móvil: “¿a qué hora abrís?”.».
Entra: que Automatizaciones esté activa; el asistente lo pone erplora.com.
Sale: la automatización «WhatsApp → preguntas contestadas» encendida y la que hubiera, en pausa con su aviso: una sola
respuesta automática contesta en el número. Se desactiva y se actualiza como las otras (F17, F18).
Si falla: la tarjeta dice el motivo y vuelve a encender la respuesta que había apagado; sin Automatizaciones, dice
«“Contestar preguntas” necesita la aplicación Automatizaciones.».
Implicados: FLOW-F33, FLOW-F34, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F17, WHATSAPP_INBOX-F18,
WHATSAPP_INBOX-F43, WHATSAPP_INBOX-F44

### WHATSAPP_INBOX-F43 El cliente pregunta por el negocio por WhatsApp
Estado: hecho
Actor: cliente
Pantalla: WhatsApp: chat del cliente
Pasos:
1. Con cualquiera de las tres respuestas automáticas activada, el cliente pregunta, por ejemplo, `¿Abrís el lunes?`,
   `¿Dónde estáis?`, `¿Cuánto cuesta un corte?` o `¿Las croquetas llevan gluten?`.
2. El asistente le contesta en su idioma, corto, solo con lo que tu negocio ya enseña a sus clientes: el horario de los
   próximos 14 días (Horarios, con los festivos y los cambios) o, sin él, el de tu página web; la dirección, el mapa, el
   teléfono, el correo, las redes y el «Sobre nosotros» de tu página web publicada; y los productos o servicios con su
   precio, su descripción y sus alérgenos.
3. Lo que no está ahí (`¿Tenéis terraza?`) no lo inventa: le dice que no lo sabe y que alguien del equipo le contestará lo
   antes posible, sin decir cuándo, y la conversación queda «Necesita atención» (F20).
4. Con «Reservar citas» o «Reservar mesa» puede preguntar y reservar en la misma conversación. Con «Contestar preguntas»,
   quien pide una reserva recibe que el equipo le contestará, y la conversación queda «Necesita atención».
Entra: su mensaje, lo que se ha dicho antes en la conversación (F24) y lo público del negocio, leído en ese momento. De la
carta, lo que enseña tu página web publicada, y nada si la página no enseña nada o la esconde; sin página publicada, los servicios que ofreces y los productos a la venta
que no has quitado de la web.
Sale: la respuesta por WhatsApp. Nunca sale por aquí la agenda, las reservas ni los datos de otros clientes, las ventas ni
nada interno: el asistente no los recibe.
Si falla: F20. Un dato que falta en tu página web o en Horarios, el asistente no lo sabe: apúntalo allí.
Implicados: SCHEDULE-F11, WEBSITE-F05, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F20, WHATSAPP_INBOX-F41,
WHATSAPP_INBOX-F42, WHATSAPP_INBOX-F44

### WHATSAPP_INBOX-F44 El cliente pide la carta o los precios por WhatsApp
Estado: hecho
Actor: cliente
Pantalla: WhatsApp: chat del cliente
Pasos:
1. El cliente pide `¿Me mandas la carta?`, `¿Qué servicios tenéis?` o solo una parte (`¿Qué postres hay?`).
2. Recibe la respuesta del asistente y, detrás, la carta en mensajes sueltos, uno por categoría y en el orden de tu
   catálogo: el nombre de la categoría en negrita y cada producto o servicio con su precio. Si pidió una parte, solo esa.
3. Si no cabe en 10 mensajes, recibe la lista de categorías, con el enlace de tu página web si está publicada, y se le
   pregunta cuál quiere; al contestar, le llega esa.
4. Si la vuelve a pedir antes de una hora y ya la tiene en la conversación, en vez de repetir los mensajes se le dice que
   está un poco más arriba. Una parte suelta que cabe en un mensaje sí se repite, y también la carta si ha cambiado algo.
Entra: lo que pide y el catálogo del negocio, como en F43. Los nombres y los precios los escribe el Hub desde tu catálogo,
nunca el asistente; sin precios si tu página web los esconde.
Sale: los mensajes, en orden: si uno se queda sin respuesta de WhatsApp, los siguientes esperan a que salga. Una categoría que no cabe en un mensaje de WhatsApp (4096 caracteres) sigue en el siguiente.
Si falla: sin catálogo que enseñar, se le dice que no se tiene y la conversación queda «Necesita atención» (F20). Si una
persona lleva la conversación, no sale ninguno (F41).
Implicados: WEBSITE-F05, INVENTORY-F27, SERVICE-F10, WHATSAPP_INBOX-F20, WHATSAPP_INBOX-F41, WHATSAPP_INBOX-F43

## Servicios: lo que entra y lo que sale

El número del cliente solo sale a quien ve el contacto de los clientes (BASE-F119): a cualquier otro le llega vacío en
las conversaciones y en un mensaje, y donde se nombra a quien escribió sin nombre, enmascarado («+346••••2333»). La
búsqueda y una referencia («la conversación del 600 111 222») solo le casan con los nombres; preguntar de quién es la
conversación de un número (`whatsapp_inbox.conversation.by_phone`) se le rechaza como una acción sin permiso (403
`permission_denied`), igual que escribir a un número tecleado (`to` de `message.send` y `message.notify`): la respuesta
diría de quién es. Contesta eligiendo la conversación. Ordenar por el teléfono no existe para nadie. Una automatización lleva los permisos de dato
(FLOW-F12), así que sus avisos y respuestas por WhatsApp siguen leyendo el número.

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué devuelve | Flujos |
|---|---|---|
| `whatsapp_inbox.conversation.list` | Conversaciones, con búsqueda por contacto o teléfono y filtros de estado, asignación, sin leer, quién espera respuesta y ficha | F05, F09 |
| `whatsapp_inbox.conversation.detail` | Una conversación (por id, número o nombre) con su ficha, su asignación, si la ventana de 24 h está abierta y hasta cuándo está en pausa en ella la respuesta automática | F05, F41 |
| `whatsapp_inbox.conversation.by_phone` | La conversación de un número exacto (formato internacional), o ninguna: para avisar desde otra app | F23, F26 |
| `whatsapp_inbox.conversation.summary` | Abiertas, sin leer y esperando respuesta | F09 |
| `whatsapp_inbox.conversation.count_awaiting_reply` | Cuántos clientes esperan respuesta (abiertas con el último mensaje del cliente o marcadas «Necesita atención»): lo cuenta la campana | F09 |
| `whatsapp_inbox.conversation.notices` | Los clientes que esperan respuesta en una conversación sin asignar o asignada a quien pregunta (sin una persona detrás, como una llave de API o una automatización, todos), del más reciente al más antiguo, con quién, lo último que escribió y cuándo: los avisos del dispositivo | F09 |
| `whatsapp_inbox.conversation.count_assigned` | Cuántas conversaciones asignadas a quien pregunta por otra persona esperan respuesta: lo cuenta la campana; no es herramienta del asistente ni tiene ruta | F07 |
| `whatsapp_inbox.conversation.assigned_notices` | Las conversaciones que otra persona le ha asignado a quien pregunta, de la más reciente a la más antigua, con quién y lo último que escribió: los avisos del dispositivo; no es herramienta del asistente ni tiene ruta | F07 |
| `whatsapp_inbox.message.list` | Los mensajes de una conversación, del más reciente al más antiguo | F05, F06, F34 |
| `whatsapp_inbox.message.get` | Un mensaje por su id (el que puso en marcha una automatización): qué dice, quién y cuándo, el número internacional exacto de su conversación, cómo llamar al cliente, si ahora se le puede escribir y lo último que el negocio le escribió desde el Hub en las 24 horas anteriores (la lista que puede estar contestando, F19) | F19–F22, F24, F25 |
| `whatsapp_inbox.note.list` | Las notas internas de una conversación | F36 |
| `whatsapp_inbox.template.list` | Las plantillas (filtros de estado, categoría, idioma, nombre y si se pueden enviar), con su camino a Meta | F27, F28, F33 |
| `whatsapp_inbox.template_sample.detail` | El archivo de una cabecera por su id, como lo devolvió al guardarlo (nombre, foto, vídeo o documento y tamaño); solo el del negocio que pregunta | F29, F30 |
| `whatsapp_inbox.note.get` | Una nota interna por su id, con su texto: lo que lee la tarjeta del asistente para nombrarla (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | F36 |
| `whatsapp_inbox.template.get` | Una plantilla del negocio por su id con su nombre y su idioma («recordatorio (es)»), también una borrada aquí que Meta aún tiene: lo que lee la tarjeta del asistente para nombrarla (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | F30, F31 |
| `whatsapp_inbox.channel.get` | El estado del número, el número y su nombre | F01, F02 |
| `whatsapp_inbox.channel.health` | Si el número está conectado (`ok`), WhatsApp pide volver a conectarlo (`no_signal`) o no hay número (`not_configured`): lo que lee la fila de cómo está funcionando el negocio del Inicio, con «Conectar WhatsApp» hacia los ajustes (`WhatsappInboxConfig.health`); no es herramienta del asistente ni tiene ruta en la API | BASE-F02 |
| `whatsapp_inbox.public_info.get` | Lo que el negocio enseña a sus clientes, en texto: quién es, dónde está, cuándo abre y su carta o sus servicios con precios. Es lo único del negocio que lee la respuesta automática; no es herramienta del asistente ni tiene ruta en la API | F43, F44 |
| `whatsapp_inbox.agent.list` | Las personas del negocio a las que se puede asignar una conversación | F07 |
| `whatsapp_inbox.settings.get` | Si los mensajes salen firmados con el nombre de quien escribe | F40 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Flujos |
|---|---|---|
| `whatsapp_inbox.message.send` | Guarda y entrega un texto (dentro de 24 h) o una plantilla aprobada, a una conversación o a un número; pide una clave por mensaje | F32, F33 |
| `whatsapp_inbox.message.retry` | Vuelve a entregar un mensaje que no salió, con la misma clave | F32, F33 |
| `whatsapp_inbox.message.notify` | El envío que puede tener una automatización (FLOW-F31): solo a la conversación viva del número internacional exacto, nunca una nueva; texto dentro de 24 h y la plantilla aprobada fuera; mismo camino de salida que `message.send`. La excepción es el recordatorio de la cita (F39), que sale por el envío de plantilla de la bandeja (F33) y abre la conversación si el número no tiene ninguna | F19–F26, F39 |
| `whatsapp_inbox.message.auto_reply` | Lo que manda una respuesta automática: el envío de `message.notify`, solo texto y, detrás, la carta por categorías si se le pide (`catalog`), en orden, salvo que la conversación esté en pausa porque la lleva una persona (entonces no manda nada y lo dice), o que conteste a un **Aprobar**; no es herramienta del asistente ni tiene ruta en la API | F19–F22, F24, F25, F41 |
| `whatsapp_inbox.conversation.flag_unanswered` | Marca «Necesita atención» la conversación de quien recibió el mensaje de espera y no tuvo tu **Aprobar**, salvo que lo último que le escribió el negocio sea de una persona; solo la usan las respuestas automáticas: no es herramienta del asistente ni tiene ruta en la API | F20–F22, F24, F25 |
| `whatsapp_inbox.conversation.resume_auto_reply` | La respuesta automática vuelve a contestar en una conversación en pausa | F41 |
| `whatsapp_inbox.conversation.mark_read` | Deja **Sin leer** a cero | F05 |
| `whatsapp_inbox.conversation.assign` | Asigna o desasigna; «Asignármela» no pisa a otro | F07 |
| `whatsapp_inbox.conversation.set_status` | Abierta, pendiente o cerrada | F35 |
| `whatsapp_inbox.conversation.link_customer` | Une a una ficha, crea la ficha o desune | F37 |
| `whatsapp_inbox.conversation.erase` | Borra los datos de un número (irreversible) | F10 |
| `whatsapp_inbox.conversation.flag` | Marca una conversación abierta «Necesita atención» (la respuesta automática no pudo contestar, F20); se quita sola al contestar, dejarla pendiente o cerrarla | F20 |
| `whatsapp_inbox.note.add` / `whatsapp_inbox.note.delete` | Notas internas | F36 |
| `whatsapp_inbox.template_sample.upload` | Guarda el archivo de una cabecera con foto, vídeo o documento en los archivos del negocio y devuelve su id | F29, F30 |
| `whatsapp_inbox.template.create` | Crea una plantilla y la entrega a erplora.com para Meta; pide una clave por guardado | F29 |
| `whatsapp_inbox.template.update` | Cambia una plantilla; la aprobada sigue enviándose hasta que Meta recibe el cambio | F30 |
| `whatsapp_inbox.template.retry` | Vuelve a entregar la plantilla (o su borrado) que no llegó a Meta; un rechazo va con clave nueva | F29, F30, F31 |
| `whatsapp_inbox.template.delete` | Borra una plantilla aquí y en Meta (irreversible) | F31 |
| `whatsapp_inbox.channel.prepare` | Pregunta a erplora.com con qué abrir la ventana de Meta y dice si se puede abrir ya (no guarda nada; es acción porque espera a erplora.com fuera de toda transacción) | F01 |
| `whatsapp_inbox.channel.connect` | Conecta el número que eligió la ventana de Meta, con su código de un solo uso tal cual llegó | F01, F02 |
| `whatsapp_inbox.channel.disconnect` | Desconecta el número del negocio; las conversaciones se quedan | F02 |
| `whatsapp_inbox.settings.update` | Enciende o apaga la firma de los mensajes | F40 |

Del sistema (sin ruta pública):

| Operación | Quién la llama | Flujos |
|---|---|---|
| `whatsapp_inbox.message.receive` | erplora.com, por `/internal` | F03, F04, F08, F38 |
| `whatsapp_inbox.message.update_status` | erplora.com, por `/internal` | — |
| `whatsapp_inbox.channel.sync` | erplora.com, por `/internal` | F01, F02, F28 |
| `whatsapp_inbox.message.claim_delivery`, `whatsapp_inbox.message.record_delivery` | las entregas | F32, F33 |
| `whatsapp_inbox.conversation.claim_erasure`, `whatsapp_inbox.conversation.record_erasure` | las entregas | F10, F11 |
| `whatsapp_inbox.template.claim_submit`, `whatsapp_inbox.template.record_submit` | las entregas | F29, F30 |
| `whatsapp_inbox.template.claim_delete`, `whatsapp_inbox.template.record_delete` | las entregas | F31 |
| `whatsapp_inbox.delivery.resume` | la tarea del worker | F10, F11, F29–F33 |
| `whatsapp_inbox.conversation.claim_for_customer`, `whatsapp_inbox.conversation.release_customer` | las reacciones a Clientes | F04 |
| `whatsapp_inbox.conversation.move_customer` | las reacciones a Clientes | F12 |
| `whatsapp_inbox.conversation.erase_for_customer` | las reacciones a Clientes | F11 |

### Lo que avisa

`whatsapp_inbox.message.received` (con el mensaje del Hub al que contesta y la opción tocada, F38, y si la respuesta
automática está en pausa en su conversación, F41),
`whatsapp_inbox.message.sent`, `whatsapp_inbox.message.status_changed`, `whatsapp_inbox.conversation.read`,
`whatsapp_inbox.conversation.assigned`, `whatsapp_inbox.conversation.status_changed`,
`whatsapp_inbox.conversation.customer_linked`, `whatsapp_inbox.conversation.flagged`,
`whatsapp_inbox.conversation.auto_reply_resumed`, `whatsapp_inbox.conversation.erased`,
`whatsapp_inbox.note.added`, `whatsapp_inbox.note.deleted`, `whatsapp_inbox.channel.synced`,
`whatsapp_inbox.channel.connected`, `whatsapp_inbox.channel.disconnected`, `whatsapp_inbox.template.created`, `whatsapp_inbox.template.updated`, `whatsapp_inbox.template.deleted`,
`whatsapp_inbox.template_sample.uploaded`, `whatsapp_inbox.settings.updated`.
Llevan identificadores, nunca un número, un nombre ni un texto de la conversación.

### A qué reacciona y lo que necesita de otras apps

- **Clientes** (obligatoria): `customer.customer.created` y `customer.customer.updated` unen las
  conversaciones sin ficha de ese número (F04); `customer.customer.merged` las pasa a la ficha que
  queda (F12); `customer.customer.deleted` las deja sin ficha y otra ficha viva del número las reclama;
  `customer.customer.restored` (la ficha eliminada que vuelve desde la copia aparte, CUSTOMER-F33) las une otra
  vez, como una ficha nueva (F04); `customer.customer.erased` las borra (F11). Lee las fichas por número y el consentimiento de
  marketing por WhatsApp; crea fichas solo con `customer.customer.create`.

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Automatizaciones | Si una respuesta automática está encendida y si trae una versión mejor | F14, F15, F17, F18, F42 | `flow.recipe.list` |
| Automatizaciones | Si la respuesta automática está encendida, para decir que está en pausa en una conversación | F41 | `flow.recipe.automation` |
| Automatizaciones | Encender una respuesta automática | F14, F15, F42 | `flow.recipe.enable` |
| Automatizaciones | Ponerla en pausa, también al encender la otra | F14, F15, F17, F42 | `flow.recipe.disable` |
| Automatizaciones | Volverla a la versión que trae la app | F18 | `flow.recipe.restore` |
| Página web | Lo que enseña publicada: contacto, dirección, horario y catálogo | F43, F44 | `website.public.site`, `website.public.catalog` |
| Horarios | Cuándo abre cada día | F43 | `schedule.week.get`, `schedule.hours.for_range` |
| Inventario y Servicios | La carta o los servicios, sin página web publicada | F43, F44 | `inventory.product.list_for_sale`, `service.service.list_for_sale` |
| Citas | Si las citas se confirman solas | F16 | `appointment.settings.get`, `.update` |
| Reservas | Si las reservas se confirman solas | F16 | `reservation.settings.get`, `.update` |

### Quién la usa

- **Automatizaciones**: la receta de esta app «Avisar por WhatsApp a la clienta cuando se confirma su cita»
  (F23) lee la ficha, busca la conversación con `conversation.by_phone` y avisa con `message.notify`; las
  automatizaciones del negocio usan el mismo `message.notify` (FLOW-F31). Para saber qué contestó la clienta,
  el aviso `message.received` (F38). La respuesta automática «WhatsApp → mesa reservada» (F24) empieza en
  `message.received`, lee el mensaje con `message.get` y marca la conversación con `conversation.flag` (F20).
- El **asistente**: todas las operaciones, con referencias humanas («responde a Ana», «asigna la
  conversación de Ana a Luis», «envía la plantilla recordatorio al número que te dicto», «crea una
  plantilla de recordatorio»), salvo las dos lecturas de su tarjeta (`note.get`, `template.get`). Antes de
  cambiar nada pide confirmar con su tarjeta (BASE-F97), que nombra cada registro como lo nombran las
  pantallas, nunca por su id: la conversación como la llama la bandeja («Conversación: Ana López»), la ficha
  que se le une, el mensaje que se reintenta y la nota que se borra por su texto, y la plantilla por su
  nombre y su idioma («Plantilla: recordatorio (es)»). Lo que quien pregunta no puede ver no sale. Cada
  herramienta sabe cómo se la pide una persona, en inglés y en español: «abre el último mensaje de Ana», «reintenta
  la plantilla que no llegó a Meta» o «¿a qué personas puedo asignar este WhatsApp?» llegan a su operación (antes, abrir
  un mensaje concreto, reintentar un mensaje o una plantilla, enviar, cambiar una plantilla y ver a quién se asigna
  una conversación no le llegaban y decía que no podía). Para el asistente, una «plantilla» y un «mensaje» son los
  de esta bandeja.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado |
|---|---|---|---|---|
| `whatsapp_inbox.view` (leer, marcar leída) | sí | sí | sí | sí |
| `whatsapp_inbox.reply` (enviar, también eligiendo el archivo de la cabecera de una plantilla; avisar a un número exacto, reanudar la respuesta automática, reintentar, notas, estado, ficha, asignarse una libre) | sí | sí | sí | sí |
| `whatsapp_inbox.assign` (asignar a otro, quitársela a otro, borrar notas ajenas) | sí | sí | sí | no |
| `whatsapp_inbox.configure` (Ajustes; conectar, volver a conectar y desconectar el número; firmar los mensajes; crear, editar, reenviar y borrar plantillas) | sí | sí | no | no |
| `whatsapp_inbox.erase` (borrar datos de un número) | sí | sí | no | no |

Las operaciones del sistema piden `whatsapp_inbox.receive`, que ningún rol tiene.

## Para quien lo mantiene

### Modelo

- `Channel` (una fila por negocio): estado del número (`not_connected`, `connected`, `reconnect_needed`),
  número y nombre y la
  `version` de la última foto de erplora.com **de ese negocio** (una igual o más vieja se ignora). Cada negocio
  tiene su BD (desde el corte S5, hub#602) y una sola fila en ella: dos primeras fotos a la vez crean una y la otra
  la encuentra. Solo la escribe lo que dice erplora.com: su foto y su respuesta al conectar o desconectar desde
  Ajustes.
- `Settings` (una fila por negocio como mucho; sin ella, los valores de fábrica): si los mensajes salen firmados
  (`sign_messages`, F40; migración `0018`). La firma la pone `message.send` al guardar el mensaje, solo en un texto y solo
  si quien llama es una persona y no el asistente en su nombre (`base.assistant.on_behalf`).
- `Conversation`: número E.164 (`phone`, único entre las no borradas), nombre de WhatsApp y su forma
  para buscar (`contact_search`: sin mayúsculas, tildes, emojis ni espacios de más), ficha
  (`customer`, FK a `customer.Customer`; una ficha eliminada cuenta como ninguna), asignada
  (`assigned_to`, FK al usuario, con quién la asignó, `assigned_by`, y cuándo, `assigned_at`, que leen los avisos
  de F07; estos dos, de `Assignment` en `base/models/inbox.py`, como en el correo), estado, sin leer, último mensaje (hora, extracto, tipo, dirección),
  último mensaje del cliente (`last_inbound_at`: la ventana de 24 h), `erased_at`, y el borrado en
  erplora.com (`erase_status`: vacío, `pending`, `done`; `erase_phone`: el número que erplora.com tiene
  que olvidar, solo hasta que lo confirma) y la
  marca «Necesita atención» (`needs_attention`, migración `0009`): la pone `conversation.flag` y la quitan una
  respuesta de una persona (`message.send` o el eco del móvil) y `conversation.set_status`, nunca `message.notify`.
  Hasta cuándo se calla la respuesta automática (`auto_reply_paused_until`, migración `0017`, F41) es de
  `AutoReplyPause` (`base/models/inbox.py`), la pieza común de las bandejas: la ponen `base/services/auto_reply.py`
  cuando una persona escribe o asigna (lo que envía el asistente por ella, no: `base.assistant.on_behalf`; 4 horas desde lo último, nunca la acorta un eco que llega tarde) y la quitan
  cerrar la conversación y `conversation.resume_auto_reply`. La bandeja que tenga respuesta automática la hereda y llama
  a esas funciones; hoy, solo esta.
- `Message`: dirección (`inbound`, `outbound`), origen (`customer`, `phone_app`, `hub`), procedencia
  (`live`, `history`), tipo de Meta (salvo un botón tocado en un mensaje con botones: Meta lo manda como
  `interactive`, igual que una opción elegida de una lista, y se guarda como `button`, igual que la respuesta rápida de
  una plantilla, para que el hilo y la lista lo marquen «Respuesta de botón», F38), texto, adjunto por URL de
  erplora.com (`media_url`, solo https y de
  su origen; tipo MIME, nombre, pie), estado (`received`; los del Hub: `queued` → `sending` → `sent` →
  `delivered` → `read`, o `failed`) con el código del último intento o de Meta (`error_code`) y, solo en un
  rechazo que el Hub no nombra, el motivo tal como llegó (`error_message`; ver «Un motivo se dice…»),
  `wa_message_id` (único; vacío mientras no ha salido), `client_message_id` (la clave del envío, única,
  obligatoria), plantilla usada y sus variables, quién lo envió, hora en que
  se dijo, objeto de Meta (`payload`), `reply_to` (el `wa_message_id` al que contesta o reacciona) y `reply_id`
  (la opción tocada: el identificador que el negocio puso en el botón, F38). Una reacción es un mensaje de tipo
  `reaction` cuyo `reply_to` es el mensaje al que responde: no suma en «Sin leer» ni pasa a último
  mensaje.
- `Note`: texto, autor y hora (`InternalNote` de `base/models/inbox.py`, la misma que la Bandeja de correo).
- `Template` (de cada negocio, en su BD): nombre + idioma (únicos entre las no borradas), categoría, estado en Meta
  (`DRAFT` mientras
  Meta nunca la tuvo, `APPROVED`, `PENDING`, `REJECTED`, `PAUSED`, `DISABLED`, `DELETED`), cabecera
  (`header_format`: vacío, `TEXT`, `IMAGE`, `VIDEO`, `DOCUMENT` o `LOCATION`; `header`; `header_sample`, el
  archivo elegido aquí, que se queda vacío si la lista de Meta trae otro tipo de cabecera), cuerpo,
  ejemplos (`body_examples`), pie, botones, número de variables, motivo de rechazo, `meta_id`,
  `synced_at`; el cambio que espera llegar a Meta (`draft`); la entrega a erplora.com (`submit_state`:
  vacío, `queued`, `sending`, `failed`; `submit_key`, la clave del guardado, única; `submit_error_code` y,
  solo en un rechazo de Meta que el Hub no nombra, su motivo tal como llegó en `submit_error`; `submit_at`); el borrado (`deleted_at`, que conserva la fila, y `delete_state`:
  `pending` hasta que Meta lo confirma, `done`); y `supported` (si el Hub la sabe rellenar al enviar: ni
  código de verificación, ni cabecera con ubicación o con variable, ni variables con nombre, solo respuestas
  rápidas, enlaces fijos y llamadas; una cabecera con archivo se envía con el archivo elegido, F33). La
  migración 0008 marca `supported` las de cabecera con archivo que ya cumplían el resto. El Hub escribe
  (`models.templates.hub_writes`) las `supported`, y las de cabecera con archivo solo con su archivo elegido aquí: las
  de WhatsApp Manager se editan allí. En la lista, `sendable` es «se envía tal cual», sin elegir
  nada (la de cabecera con archivo, solo con el suyo), y `fillable` «la bandeja la envía» (pidiendo el archivo si no
  tiene); el paso «Enviar un mensaje» de una automatización (FLOW-F31, F32) ofrece las `fillable`, no solo las
  `sendable`, y la de cabecera con archivo sale con el elegido en el paso o con el suyo (`message.notify` toma
  `template.header_sample` como `message.send`; sin ninguno, 422 en `header_sample`).
- `TemplateSample` (de cada negocio, en su BD): el archivo de una cabecera (`header_format` `IMAGE`, `VIDEO` o
  `DOCUMENT`, por sus primeros bytes, nunca por el nombre), su clave en el almacén del hub
  (`hub-<hex>/whatsapp_inbox/samples/<16 hex del sha256>.<ext>`: el mismo archivo dos veces es un objeto),
  `sha256`, tipo, tamaño y nombre. `/p/media/` lo sirve solo a una sesión del hub (`members_media` de `apps.py`; un
  visitante recibe 404) en la `url` que lleva su salida (`samples.sample_url`, vacía para una clave fuera de esa
  carpeta), de donde la hoja y «Enviar una plantilla» pintan su miniatura (`HeaderFilePreview.vue`: `<img>`, o
  `<video preload="metadata">` con el primer fotograma; `'self'` en la CSP); una plantilla lo referencia con
  `PROTECT`.
  Topes: los de Meta para foto (5 MB) y vídeo (16 MB) y el del Hub para un PDF (`base.files.create.MAX_FILE_BYTES`,
  25 MB; Meta admite 100). Un archivo nuevo cabe en el espacio del plan: lo comprueba el ayudante único de
  `base` (`base.queries.files.refuse_past_the_plans_space`, el mismo de Archivos y de la web), sin copia en la app ni
  en su catálogo: el `plan.max_storage_bytes` de la foto del SaaS frente a `base.files.space.used_bytes`, que ya
  cuenta `whatsapp_inbox/`; fuera de él, 409 `base.file_no_space` con el texto de Archivos (catálogo de `base`)
  en el idioma de quien llama. El mismo archivo otra vez no ocupa más y no se mide. Si el almacén no contesta al
  medir, el 503 de Archivos (`base.file_store_unavailable`) y no se guarda nada.

Mensajes recibidos y enviados: el admin los enseña en **solo lectura** (son lo que llevó WhatsApp; se
corrigen borrando los datos de la conversación, nunca editando), con borrado para el staff.

- **El número del cliente** (BASE-F119): `phone` de `ConversationOut` (el campo `PHONE` de
  `apps/customer/schemas/contact.py`), de `MessageGetOut`, de `ByPhoneOut` y de `ClaimErasureOut` lleva la marca
  `CUSTOMER_CONTACT`, y también la entrada de `conversation.by_phone`, `to` de `message.send` y `phone` de
  `message.notify`. El nombre de la ficha creada desde la conversación sale de `profile_name`. `display_name` (lista, ficha, mensaje, avisos y
  la tarjeta del asistente) cae al número solo con `sees_contact` de Clientes; si no, a `masked` (tres primeras cifras
  y cuatro últimas, como Wati). La búsqueda (`_searched`, con `holds` de Clientes sobre la ficha unida), la referencia
  (`_matching_ids`) y el orden «Contacto» solo miran el número con el permiso; el orden por teléfono no existe. La
  columna «Teléfono» y el número del panel solo se pintan con el permiso (`InboxPage.vue`, `ConversationPanel.vue`).
- **Columnas `host` que quedan en la BD**: los modelos no las tienen (migraciones `0011` y `0012`), pero las columnas,
  sus datos y las dos guardas únicas que las nombran (`whatsapp_inbox_channel_one_per_host` y
  `whatsapp_inbox_template_live_host_name_language_unique`) siguen en la BD; el código las deja vacías, así que siguen
  guardando una fila de canal y una plantilla viva por nombre e idioma. Rehacer esas guardas sin `host` y borrar las
  columnas es hub#1132.

### Reglas que no se rompen

- **Nada espera a erplora.com dentro de una transacción.** `message.send` valida y guarda el mensaje
  `queued` con su clave en una transacción corta (con su evento) y lo entrega **después del COMMIT**
  (`base.outbound.after_commit`, nunca tras un rollback): `message.claim_delivery` lo toma con `SKIP LOCKED`
  y lo pone `sending` (transacción corta), la llamada HTTP a erplora.com va sin transacción, sin bloqueo y
  sin conexión a la BD (`outbound.release()` entre el claim y la llamada), y `message.record_delivery`
  guarda la respuesta en otra transacción corta. Lo mismo al borrar
  (`conversation.claim_erasure` → HTTP → `conversation.record_erasure`) y con las plantillas
  (`template.claim_submit` → HTTP → `template.record_submit`; `template.claim_delete` → HTTP →
  `template.record_delete`). Un erplora.com lento nunca bloquea la conversación (`receive`, `mark_read`,
  `assign`) ni, con el plan Gratis, el hub. `channel.prepare`, `channel.connect` y `channel.disconnect`
  son acciones aunque `prepare` no guarde nada (una consulta abre su transacción `READ ONLY` antes de su
  primera línea): las tres preguntan a erplora.com **antes** de leer o escribir nada, y solo después
  `connect` y `disconnect` guardan su respuesta en la fila del negocio, en una transacción corta con su
  evento. La foto que erplora.com empuja entretanto dice lo mismo con una versión mayor, y la siguiente
  sigue ganando.
- **Cada entrega corre en un hilo propio del proceso** (`base.outbound`: 4 a la vez, hasta 1000 en cola),
  en el contexto de BD de la operación que la pidió (su `use_hub`), nunca en
  el bucle que hizo el COMMIT: ni la petición, ni el relay del outbox de todos los hubs, ni las tareas
  programadas del worker esperan a erplora.com (hasta 20 s por llamada) (`tests/test_outbound.py`). Un trabajo que se pierde (cola llena, el worker que se para en un despliegue)
  lo recupera el barrido, que lo entrega con la misma clave. La tarea del worker `whatsapp_inbox.delivery.resume` (`*/5 * * * *`, `catch_up: collapse`, declarada en
  `apps.py`) retoma con `SKIP LOCKED`, de 50 en 50, los mensajes `queued`/`sending`, las plantillas
  `queued`/`sending` y los borrados `pending` (de números y de plantillas) con más de 2 minutos (`STUCK_AFTER`). Es
  por demanda: su `pending`, `whatsapp_inbox.delivery.next_resume` (`queries/scheduled_pending.py`), dice cuándo lo
  primero de eso cumple los 2 minutos (`status_at`, `erased_at`, `submit_at` o `deleted_at`), o nada si no queda
  ninguna entrega a medias; entonces el worker no entra en el negocio por ella. Lo que deja una entrega a medias graba
  su evento (enviar, borrar un número, guardar o borrar una plantilla, y la respuesta de erplora.com que deja un envío
  `sending` para reintentar), y su aviso trae la visita que rehace la hora; tomarla para entregarla no graba ninguno,
  pero ya la contaba la hora del paso anterior. El
  worker la corre en cada negocio que sirve, en su BD y con su ámbito (`base.hub_visits`): retoma lo de ese
  negocio y lo entrega a erplora.com como ese negocio, con su contenido. «Reintentar» (`message.retry`) y volver a
  borrar un número ya borrado (`conversation.erase` por su id) entregan igual, como el negocio de quien lo pide. El
  hilo de la entrega trabaja en el contexto de BD de la operación que la pidió (`base.outbound`): una BD de hub solo
  guarda lo suyo, y una operación de otro negocio allí se rechaza (`HubContextMismatch`), así que ningún trabajo llega
  a la BD de otro hub. El barrido pasa por el mismo camino, dentro del `use_hub` de cada negocio
  (`tests/test_resume_per_business.py`).
- **Un mensaje nunca es «enviado» sin el id de Meta.** Respuestas de erplora.com: 200 con
  `wa_message_id` → `sent`; 409 → `failed` con su motivo (`whatsapp.reconnect_needed`, el 190 de Meta, como
  `whatsapp_inbox.reconnect_needed` con el texto del Hub (`RECONNECT_NEEDED`), nunca el de Meta, y la burbuja
  lo dice como **Tu número** mientras el canal siga `reconnect_needed`; `whatsapp.not_connected`, erplora.com sin
  número del negocio, como `whatsapp_inbox.channel_not_connected` con el texto del Hub (`NOT_CONNECTED`; la burbuja,
  el de la caja de respuesta), nunca como motivo de Meta; cualquier otro como
  `whatsapp_inbox.send_refused`, con el motivo de Meta); conexión fallida o un
  4xx que no es 409 (también un 429, ir más despacio) → no ha salido (`sending`,
  `whatsapp_inbox.saas_unreachable`); 5xx, tiempo de lectura agotado o 200 sin id → no se sabe
  (`sending`, `whatsapp_inbox.send_unknown`). Los dos últimos se reintentan **con la misma clave** («No
  enviado · Reintentar», `message.retry`): erplora.com nunca envía dos veces la misma clave. Un error de
  `httpx` que no es `HTTPError` (una URL que no entiende, una cabecera que no puede codificar) cuenta como
  «no ha salido», nunca como excepción.
- **Una plantilla nunca se registra dos veces.** Cada guardado lleva su `submit_key` (la pantalla genera
  una por guardado; el asistente, una por intención); el mismo guardado repetido es la misma fila y la
  misma entrega. 200 `{meta_id, status}` → la plantilla (o su `draft`) pasa a lo que Meta dice; 409 →
  `failed` con el motivo de Meta (`whatsapp.meta_unreachable`, `whatsapp.meta_rate_limited`,
  `whatsapp.not_connected` y `whatsapp.reconnect_needed` se dicen con palabras del Hub, sin culpar a ERPlora);
  sin respuesta →
  `sending`, y `template.retry` la entrega con la misma clave; un `failed` reintentado va con clave nueva
  (la misma daría el mismo rechazo).
- **Un motivo se dice en el idioma de quien lo lee, nunca en el de quien lo escribió.** La fila de un mensaje o
  de una plantilla guarda el código del Hub (`error_code`, `submit_error_code`) y, solo en un rechazo que el Hub
  no nombra (`whatsapp_inbox.send_refused`, `whatsapp_inbox.template_refused`), las palabras de Meta o de
  erplora.com tal como llegaron (`error_message`, `submit_error`). Las palabras del Hub para sus códigos
  (`reconnect_needed`, `saas_unreachable`, `send_unknown`, `conversation_erased`,
  `meta_unreachable`, `meta_rate_limited`, `channel_not_connected`; con `saas_unreachable` y `send_unknown`,
  las del borrado mientras la plantilla se está borrando) y para el 131042 de Meta, que llega como estado `failed`
  cuando la cuenta de Meta del negocio no tiene método de pago y Meta no envía la plantilla
  (`META_PAYMENT_MISSING`, que la burbuja enseña tal cual, sin «Motivo de Meta»), se ponen al leer
  (`message.list`, `template.list` y las respuestas de sus escrituras), en el idioma de quien mira. Así el reintento del worker, que escribe en
  inglés, no cambia el idioma de lo que ve la persona, y una fila de antes, con el texto ya guardado, se lee
  igual por su código. Un código del Hub que ya no nombra, guardado sin palabras, se lee como el rechazo de
  erplora.com («erplora.com no ha enviado el mensaje.»).
- **La lista de Meta nunca pisa al Hub**: una plantilla `DRAFT` que va de camino conserva lo escrito, un
  cambio pendiente espera en `draft` (el veredicto de Meta nunca cae sobre un texto cambiado después) y
  una borrada aquí no vuelve (ni por nombre mientras su borrado está `pending`, ni por su `meta_id`).
- Solo se envían plantillas `supported` y `APPROVED` (409 `whatsapp_inbox.template_not_sendable` /
  `whatsapp_inbox.template_not_approved`); solo se editan las `supported` no desactivadas ni borradas en
  Meta (409 `whatsapp_inbox.template_read_only`), ni en revisión (`whatsapp_inbox.template_in_review`)
  ni de camino (`whatsapp_inbox.template_submitting`); la categoría, solo de una `DRAFT` o `REJECTED`
  (`whatsapp_inbox.template_category_fixed`). El formulario aplica las reglas de Meta en el servidor
  (422 bajo su campo): nombre `[a-z0-9_]`, variables `{{1}}…{{n}}` sin huecos ni con nombre, un ejemplo
  por variable, sin variables en cabecera ni pie, 60 caracteres en cabecera y pie, 1024 en el cuerpo,
  hasta 10 botones con las respuestas rápidas juntas, 2 enlaces https sin variables y 1 llamada E.164.
- **La clave es obligatoria y una por mensaje** (`client_message_id`): la pantalla la guarda hasta que el
  Hub acepta el mensaje mientras se reintente lo mismo, y la cambia si se escribe otro texto o se elige otra
  plantilla, otros valores u otro archivo (`base/frontend/lib/message-key.ts`, la misma pieza que el Chat); el
  asistente genera una por intención. La misma clave dos veces con el mismo mensaje, también a la vez, es un solo
  mensaje y una sola entrega (restricción única; el segundo recibe la fila del primero). Con otro contenido
  (otro texto, otra plantilla, otros valores, otro idioma u otro archivo de cabecera), `message.send` y
  `message.notify` contestan 409 `whatsapp_inbox.attempt_key_reused` (`services/attempts.py`), como Stripe con sus
  claves de idempotencia: se compara lo que el mensaje ya guarda, sin columna nueva.
- **La tarjeta de confirmación del asistente** (BASE-F97) calla `client_message_id` (`message.send`,
  `message.notify`) y `submit_key` (`template.create`, `template.update`) por su marca `attempt_key`
  (PLAN-HUB §47), aunque lleguen vacías o sin forma de UUID, y nombra el archivo de la cabecera
  (`header_sample`) por el nombre con que se eligió, con la lectura `template_sample.detail` (marca `refers`
  de `A_SAMPLE` en `schemas/fields.py`) hecha como quien pregunta; uno de otro negocio, o la tarjeta de una
  automatización sin persona delante, lo deja fuera, nunca por su id
  (`tests/test_integration_assistant.py`).
- **La misma tarjeta nombra el registro que toca cada escritura** (hub#571) con las marcas `refers` de
  `schemas/fields.py`, leídas como quien pregunta: la conversación (`A_CONVERSATION`, el `id` de
  `ConversationRefIn` y de `SendIn`) por su `display_name` con `conversation.detail`; la ficha que se une
  (`A_CUSTOMER`) con `customer.customer.detail` de Clientes, que es requisito; el mensaje que se reintenta
  (`A_MESSAGE`) con `message.get`, por su texto, si no su pie, su archivo o su plantilla; la nota que se
  borra (`A_NOTE`) con `note.get`, y la plantilla que se cambia, se borra o se reintenta (`A_TEMPLATE`) con
  `template.get`, como la lista Ajustes (también una borrada aquí que Meta aún tiene). `note.get` y
  `template.get` son lecturas internas (`ai=INTERNAL`, sin API): el modelo encuentra notas y plantillas en
  sus listas. Cada `id` lleva su título (Conversación, Mensaje, Nota, Plantilla). Lo que no existe, es de
  una conversación borrada, de otro negocio, o lo que quien pregunta no puede leer se queda fuera, nunca por
  su id (`tests/test_assistant_card_records.py`). Lo que se dice con palabras (BASE-F97, hub#3364) sale como lo
  encuentra la escritura, nunca como se dijo: la conversación (`conversation`, marca `A_CONVERSATION_SAID`) con
  `conversation.find`, la persona a la que se asigna (`assignee`, `A_ASSIGNEE_SAID`) con `conversation.assignee` y la
  ficha que se une (`customer`, `A_CUSTOMER_SAID`) con `conversation.customer`, lecturas internas de
  `queries/said.py` sin ruta ni herramienta; la escritura las corre antes de su tarjeta (`check`), así que unas
  palabras que valen para varias o para ninguna no sacan tarjeta y el asistente pregunta cuál, y el «sí» solo vale
  para lo que enseñó la tarjeta. Cada una pide lo que piden sus escrituras: `conversation.find`, ver, contestar o
  borrar datos (leer, contestar, notas, asignar, estado, atención, ficha y borrar); las otras dos, contestar. Por su
  id, `conversation.find` encuentra también una conversación borrada, como borrar otra vez; «me» es la fila de quien
  pregunta, sin crearla (`tests/test_said.py`, `tests/test_assistant_said_records.py`). El tipo de un botón de
  plantilla (`buttons[].type`) no tiene etiqueta: vive en el JSON de `Template.buttons`, sin campo de modelo que
  la dé, y la tarjeta dice los botones por cuántos son, nunca por su código.
- La ventana de 24 h se cuenta desde el último mensaje **del cliente** (`last_inbound_at`), en el
  servidor; fuera de ella, `message.send` con texto da 409 `whatsapp_inbox.window_closed`, con el mismo código y otras
  palabras si el cliente no ha escrito nunca (`last_inbound_at` vacío), que es también lo que mira el redactor. Sin
  `SAAS_INTERNAL_URL` o sin número conectado no se guarda nada (409
  `whatsapp_inbox.saas_unconfigured`, `whatsapp_inbox.channel_not_connected`). Ningún tope cuenta los mensajes:
  los cobra Meta al negocio.
- Una plantilla `MARKETING` exige la ficha viva de la conversación o, si no hay conversación, la única
  ficha viva de ese número, con el consentimiento `marketing` por `whatsapp` en vigor (el último hecho
  de Clientes); 409 `whatsapp_inbox.marketing_consent_missing`.
- Cada `wa_message_id`, una fila; el mismo mensaje entregado dos veces a la vez, una fila y un solo
  «Sin leer» (bloqueo de la conversación + restricción única). Una conversación por número entre las no
  borradas (restricción única parcial).
- Sin `whatsapp_inbox.assign` nadie quita una conversación a otra persona: si la lleva otro, 409
  `whatsapp_inbox.already_assigned`, pida «asignármela» o «quitar asignación»; solo se asigna a sí mismo.
  Con el permiso, «Asignármela» (`only_if_unassigned`) tampoco la quita.
- El estado de un mensaje solo avanza: `queued`/`sending` < `sent` < `delivered` < `read`; `failed`
  sustituye a todo menos a `read`. Un estado que llega antes que la respuesta de erplora.com se casa
  por la clave y el `sent` posterior no lo hace retroceder.
- Las referencias por voz o texto («Ana Lopez», «zoe») se comparan sin mayúsculas, tildes, emojis ni
  espacios de más, contra el nombre de WhatsApp y el de la ficha viva; solo valen si señalan
  exactamente una conversación (si no, 409 `whatsapp_inbox.conversation_ambiguous`).
- Números: el que llega de erplora.com tiene que ser internacional (`+?[1-9]` y 7–15 cifras) o es un
  422, y sus cifras sueltas son internacionales; el que escribe una persona (`to` de `message.send`) es
  del país del negocio salvo que lleve su prefijo (`600222333` es de España, nunca +60; gh:whatsapp_inbox#279).
  El número del negocio, E.164 o vacío.
- `message.received` dice a qué mensaje **del Hub** contesta (`reply_to_message_id`: solo uno con
  `origin=hub` de esa conversación) y la opción (`reply_id`), los dos siempre presentes. Ningún evento
  lleva el número, el nombre ni el texto: el outbox se guarda días después de un borrado.
- Zona horaria: las horas de la bandeja, en la del negocio (`useBusinessZone`, hub#779).
- **Las 32 herramientas del asistente dicen sus `asks`** en `en` y `es` (hub#1108): `whatsapp_inbox` está en
  `LIVE_ASSISTANT_ASKS_REQUIRED`, y `base/tests/test_assistant_asks.py` exige que cada frase traiga su herramienta entre
  las diez primeras, rol a rol. `tests/test_assistant_asks.py` mide con las frases reales de la QA de la capa 2
  (`tests/e2e/qa/probes/owner-es-whatsapp_inbox-2026-11-08.json`), nunca con los propios `asks`: cada una entre las 15
  que ofrece un turno antes de la búsqueda. Además, cada herramienta tiene una frase propia (`OWN_WORDS`, ni ask ni sonda) que
  solo entra entre las diez primeras con sus `asks`: neutralizarlos en una sola herramienta hace caer su caso, y los
  asks que esta app obligó a reescribir (las plantillas de negocio de `base` y la carga de Personal) guardan dos puestos
  de margen. Su `assistant_synonyms` (en `apps.py`) lleva «plantilla» = template y «mensaje» = message (en inglés ya se leían así):
  sin ellos, `template.retry` quedaba el 81.º y una petición de plantilla nueva perdía frente a cualquier alta del Hub.
  Trampas al escribir `asks`: «contesta» comparte raíz con «conteo» (recuento de Caja), «listo» se leía como `list`,
  «recordatorio» suma a los `record` de VeriFactu y Control horario, y un nombre de persona suma en cada sonda que lo
  diga (por eso Nuria, Jorge, Elena y Raúl, que no dice ninguna).

### Retención (RGPD)

Las conversaciones se guardan mientras el negocio usa la app. Se borran: a mano (F10), al borrar la
ficha en Clientes (F11) y con la base de datos del negocio cuando se da de baja. Borrar vacía en el Hub,
al momento, el número, el nombre, los textos, los adjuntos, las variables de plantilla, la opción tocada,
el objeto de Meta y las notas; y pide a erplora.com que olvide el número y los mensajes (los adjuntos
viven allí). Quedan el identificador de cada mensaje (para no volver a crearlo si erplora.com lo
entregara otra vez), las fechas y, solo hasta que erplora.com confirma, el número a olvidar
(`erase_phone`). Los avisos del outbox solo llevan identificadores. No hay purga automática por
antigüedad en la fase 1: si se decide un plazo, será un ajuste con su tarea.

### Contrato con el SaaS

**Firma** de toda llamada, en los dos sentidos (la de todo `/internal`, `base.auth.sign`): cabeceras
`X-Erplora-Timestamp` (segundos Unix) y `X-Erplora-Signature` = HMAC-SHA256 en hexadecimal de
`f"{timestamp}.{cuerpo}"` con `INTERNAL_SHARED_SECRET`; quien recibe rechaza (401) una firma mala o una
marca de tiempo a más de 300 s. Cuerpo JSON UTF-8. `hub` = el slug del negocio (el Hub lo busca en su registro,
`base.registry.hub_by_slug`). Ejemplo de cabeceras:

```http
POST /internal/whatsapp/inbound HTTP/1.1
Content-Type: application/json
X-Erplora-Timestamp: 1760518800
X-Erplora-Signature: 5f0c…e91a   # hex(HMAC_SHA256(secret, "1760518800." + cuerpo))
```

**Cuatro puertas que monta `base`** (erplora.com → Hub; cada una ejecuta una operación de sistema). Están
montadas en `base/internal_whatsapp.py`, probadas en `base/tests/test_internal_whatsapp.py` y, por HTTP firmado con la
bandeja abierta, en `tests/e2e/whatsapp-internal.spec.ts`; erplora.com las llama, probado de punta a punta con su
número de pruebas en `tests/e2e/whatsapp-inbox-erplora.spec.ts`:

1. `POST /internal/whatsapp/inbound` → `whatsapp_inbox.message.receive`. Un mensaje del cliente o el eco
   de lo que el dueño escribió en el móvil, en vivo o del historial:

   ```json
   {"hub": "a", "wa_message_id": "wamid.HBgL…", "from": "34600111222", "contact_name": "Ana",
    "direction": "inbound", "source": "live", "type": "image", "text": "",
    "media": {"url": "https://erplora.com/whatsapp/media/7f3c…", "mime_type": "image/jpeg",
              "filename": "", "caption": "Mi pelo"},
    "reply_to": "", "reply": null, "sent_at": "2026-10-15T10:00:00Z", "payload": {"…": "objeto de Meta"}}
   ```

   `from`: el número internacional del cliente, con o sin `+`. `direction`: `inbound` (cliente) u
   `outbound` (eco del móvil; `from` sigue siendo el cliente). `source`: `live` o `history`.
   `media.url`: del origen de erplora.com y por https; el navegador la abre con la sesión del negocio.
   Una reacción llega con `type: "reaction"`, el emoji en `text` y el mensaje que responde en
   `reply_to`. Una opción tocada (F38) llega con `type: "button"` o `"interactive"`, `reply_to` = el
   `wa_message_id` del mensaje que la ofrecía y `reply: {"id": "<payload o id de la opción>", "title":
   "<su texto>"}`; sin `reply`, el Hub la lee de `payload` (`button.payload`/`button.text`,
   `interactive.button_reply` o `interactive.list_reply`, y `context.id`). Respuesta 200
   `{"id", "conversation_id", "created"}`; repetir el mismo `wa_message_id` es 200 con `created: false`
   (o completa un `media_placeholder` del historial). 422 con el sobre de errores si el cuerpo no vale
   (no reintentar); 404 `app_inactive` si la app no está activa en ese negocio, 5xx o sin respuesta:
   erplora.com guarda el mensaje y reintenta con espera creciente.
2. `POST /internal/whatsapp/status` → `whatsapp_inbox.message.update_status`:

   ```json
   {"hub": "a", "wa_message_id": "wamid.HBgM…", "client_message_id": "0199e7c2-…",
    "status": "failed", "error": {"code": "131047", "message": "Re-engagement message"},
    "status_at": "2026-10-15T10:00:05Z"}
   ```

   `status`: `sent`, `delivered`, `read` o `failed`. **`client_message_id` es la clave con la que el Hub
   envió el mensaje (su `Idempotency-Key`)**: erplora.com la manda siempre, porque un estado puede llegar
   antes que su respuesta al envío y solo la clave lo casa. Respuesta 200
   `{"updated": true|false, "status": "…"}`; un mensaje desconocido es 200 con `updated: false`.
3. `PUT /internal/whatsapp/channel` → `whatsapp_inbox.channel.sync`, cada vez que cambia el número o una
   plantilla (también cuando Meta cambia un veredicto: erplora.com escucha su aviso):

   ```json
   {"hub": "a", "version": 42, "status": "connected", "phone_number": "+34910000000",
    "display_name": "Peluquería Ana",
    "templates": [{"name": "recordatorio", "language": "es", "category": "UTILITY", "status": "APPROVED",
                   "header_format": "TEXT", "header": "Tu cita", "body": "Hola {{1}}, te esperamos el {{2}}.",
                   "body_examples": ["Ana", "viernes"], "footer": "",
                   "buttons": [{"type": "QUICK_REPLY", "text": "Sí"}],
                   "variables": 2, "rejected_reason": "", "meta_id": "1234567890"}]}
   ```

   → 200 `{"applied": true|false, "version": 42}`. `templates: null` deja las plantillas como están;
   una lista las sustituye (las que faltan quedan `DELETED`), sin pisar lo que el Hub tiene de camino ni
   traer de vuelta lo borrado aquí. `header_format`: vacío, `TEXT`, `IMAGE`, `VIDEO`, `DOCUMENT` o
   `LOCATION`. Una `version` igual o menor que la guardada no se aplica. Un campo que el Hub no conoce se
   ignora.
4. La clave `whatsapp` de la **foto de estado** (`PUT /internal/hubs/{id}/state`): el mismo cuerpo que la
   puerta 3 (sin `hub`), con la `version` de la foto; `base` se la pasa a `whatsapp_inbox.channel.sync`.

**Las puertas que sirve el SaaS** (el Hub → erplora.com; `apps/whatsapp_inbox/gateway.py`, `httpx`, 5 s
para conectar y 15 s para leer, 90 s en la puerta 11, que antes da los pasos de Meta; siempre después del
COMMIT, nunca dentro de una transacción). Existen en
erplora.com, con su webhook de Meta (`saas/whatsapp/internal.py`; su WORKBOOK,
«Contrato con el Hub», añade las 10–12):

5. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/send`, con `Idempotency-Key: <client_message_id>`:

   ```json
   {"hub": "a", "to": "+34600111222", "type": "text", "text": "Sí, mañana a las 10"}
   {"hub": "a", "to": "+34600111222", "type": "template",
    "template": {"name": "recordatorio", "language": "es", "variables": ["Ana", "viernes"]}}
   {"hub": "a", "to": "+34600111222", "type": "template",
    "template": {"name": "oferta_otono", "language": "es", "variables": ["Ana"], "header_format": "IMAGE",
                 "header_sample": {"name": "carta.jpg", "content_base64": "…"}}}
   ```

   Una plantilla con foto, vídeo o documento en la cabecera lleva su archivo (el que nombra el mensaje,
   `Message.header_sample`, de su negocio), leído del almacén tras el COMMIT y sin conexión abierta, y la
   puerta se espera hasta 90 s; erplora.com lo sube al número y envía la plantilla con él. Si el archivo ya no
   está, no sale nada y el mensaje queda `failed` con `whatsapp_inbox.header_sample_missing`; si el almacén no
   contesta, sigue en camino. Un 503 `whatsapp.meta_unreachable` (Meta no tomó el archivo: no salió nada) deja
   el mensaje en camino con `whatsapp_inbox.meta_unreachable`, dicho como de Meta.

   Respuestas: 200 `{"wa_message_id": "wamid…"}` (aceptado por Meta); 409
   `{"error": {"code": "whatsapp.not_connected" | "whatsapp.reconnect_needed" |
   "whatsapp.window_closed" | "whatsapp.template_not_approved" | "whatsapp.recipient_blocked" |
   "whatsapp.meta_rejected", "message": "…"}}` = no ha salido (`reconnect_needed`: el permiso caducó o se
   retiró, el 190 de Meta, y erplora.com marca el número «Hay que reconectar» con foto nueva; `meta_rejected`:
   otro rechazo de Meta, con su motivo);
   un 4xx que no es 409 (también 429) = no ha salido; 5xx o sin respuesta = no se sabe. erplora.com
   **nunca envía dos veces la misma clave** (devuelve el `wa_message_id` que ya tenía). No cuenta los mensajes ni
   los frena: los cobra Meta al negocio.
6. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/erase`:

   ```json
   {"hub": "a", "phone": "+34600111222", "wa_message_ids": ["wamid.HBgL…", "wamid.HBgM…"]}
   ```

   erplora.com borra lo que guarda de ese número para ese negocio (mensajes aparcados, adjuntos, el
   cliente en sus colas) y contesta 200 `{"erased": true}`. Cualquier otra respuesta deja el borrado
   `pending` y el Hub lo vuelve a pedir.
7. El **envío de estados** de la puerta 2 es obligación del SaaS: cada estado de Meta de un mensaje del
   Hub, con su `wa_message_id` y su `client_message_id`, hasta 200.
8. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/templates`, con `Idempotency-Key: <submit_key>` (F29,
   F30): registra en Meta una plantilla nueva o, con `meta_id`, el cambio de una que Meta ya tiene:

   ```json
   {"hub": "a", "name": "recordatorio", "language": "es", "category": "UTILITY", "header": "Tu cita",
    "body": "Hola {{1}}, te esperamos el {{2}}.", "body_examples": ["Ana", "viernes"],
    "footer": "Peluquería Ana", "buttons": [{"type": "QUICK_REPLY", "text": "Confirmar"}], "meta_id": ""}
   ```

   Una cabecera con archivo va con `"header_format": "IMAGE" | "VIDEO" | "DOCUMENT"`, `"header": ""` y
   `"header_sample": {"name": "carta.jpg", "content_base64": "…"}`: el archivo se lee del almacén tras el
   COMMIT, sin conexión abierta, y la puerta se espera hasta 90 s (dentro de `STUCK_AFTER`); erplora.com lo
   sube a Meta como muestra (*Resumable Upload API*) antes de registrarla, con la misma clave. Si el archivo
   ya no está, no sale nada y la plantilla queda `failed` con `whatsapp_inbox.header_sample_missing` (se
   corrige con Editar); si el almacén no contesta, sigue en camino y se vuelve a entregar.

   Respuestas: 200 `{"meta_id": "…", "status": "PENDING" | "APPROVED" | "REJECTED" | …}` (Meta la
   recibió); 409 `{"error": {"code": "whatsapp.template_invalid" | "whatsapp.meta_unreachable" |
   "whatsapp.meta_rate_limited" | "whatsapp.not_connected" | "whatsapp.reconnect_needed", "message": "<motivo
   de Meta>"}}` = no aceptada (`reconnect_needed`: el permiso caducó o se retiró, el 190 de Meta, y erplora.com
   marca el número «Hay que reconectar» con foto nueva, como en la puerta 5; el Hub deja la plantilla `failed`
   con `whatsapp_inbox.reconnect_needed` y su propio texto (`RECONNECT_NEEDED`), nunca el de Meta: la fila dice
   «No aceptada: El permiso de WhatsApp para tu número caducó: vuelve a conectarlo.»); el resto como en la
   puerta 5. erplora.com **nunca registra dos veces la misma clave**.
9. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/templates/delete` (F31):

   ```json
   {"hub": "a", "name": "recordatorio", "language": "es", "meta_id": "1234567890"}
   ```

   Borra en Meta esa plantilla en ese idioma (no las demás del mismo nombre). 200 `{"deleted": true}` o
   404 `{"error": {"code": "whatsapp.template_not_found", …}}` (Meta ya no la tiene) = borrada; cualquier
   otro 404 (una puerta que no existe, una dirección mal puesta: gh:whatsapp_inbox#296), 409 con su
   motivo (`whatsapp.meta_unreachable`, `whatsapp.meta_rate_limited`, `whatsapp.not_connected`,
   `whatsapp.reconnect_needed` o `whatsapp.meta_rejected`), otro 4xx, 5xx o sin respuesta = sigue `pending` y
   el Hub lo vuelve a pedir. Los cuatro primeros se dicen con palabras del Hub, como en la puerta 8:
   con `reconnect_needed` (el mismo 190, y erplora.com marca el número) la fila dice «Borrándose en Meta» con
   el texto `RECONNECT_NEEDED`, y el borrado solo sale bien cuando el número se vuelve a conectar.

Las tres de **conectar el número desde Ajustes** (F01, F02; `whatsapp_inbox.channel.prepare`, `.connect` y
`.disconnect`, en la petición de la persona y sin transacción abierta). En las tres, el sobre de errores de
erplora.com con cualquier estado es un rechazo: no se hizo nada y se dice su motivo (`hub_unknown` → 409
`whatsapp_inbox.hub_unknown`, «ERPlora no reconoce este negocio»; `whatsapp.meta_rejected` → 409
`whatsapp_inbox.meta_rejected` con las palabras de Meta; `whatsapp.number_not_in_account` → 409 con el suyo
(Meta no compartió ninguna cuenta con un número); `whatsapp.meta_rate_limited` → 409; `whatsapp.meta_unreachable`
y `whatsapp.meta_no_token` → 503 `whatsapp_inbox.meta_unreachable`; `whatsapp.not_configured` → 409
`whatsapp_inbox.whatsapp_unavailable`; otro código → 503 `whatsapp_inbox.saas_refused`, con log de error). Un
4xx sin sobre o sin conexión → 503 `whatsapp_inbox.saas_unreachable` (no salió nada); un 5xx sin sobre, sin
respuesta o un 200 que no es el de la puerta → 503 `whatsapp_inbox.connect_unknown` /
`whatsapp_inbox.disconnect_unknown` (no se sabe: la foto lo dirá). Sin `SAAS_INTERNAL_URL`, 409
`whatsapp_inbox.saas_unconfigured`. Una demo se rechaza antes de llamar: 409 `whatsapp_inbox.demo`. El negocio propio de
ERPlora (`erp`) conecta como cualquier otro, y de su foto entra la clave `whatsapp`
(`base.services.platform_hub.people_and_whatsapp`).

10. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/config` `{"hub": "a"}` → 200 `{"configured": true, "app_id":
    "1234567890", "config_id": "9876543210", "graph_version": "v25.0", "redirect_uri":
    "https://erplora.com/whatsapp/return"}` (solo identificadores públicos). `configured: false` → «WhatsApp
    todavía no está disponible en ERPlora.» y no se ofrece conectar. Ids que no son cifras o una versión que
    no es `vNN.N` → 503 `whatsapp_inbox.saas_unreachable`. `redirect_uri` es la página de erplora.com a la que
    Meta devuelve el código (`GET /whatsapp/return`, saas#71), y la misma con la que la puerta 11 lo canjea. El
    Hub solo la acepta del origen exacto de `SAAS_URL` (esquema, host y puerto) y sin fragmento: https, y http
    solo en desarrollo (`DEBUG`) con un `SAAS_URL` http, la misma regla que erplora.com
    (`whatsapp.meta.redirect_uri`). Sin ella, o si las páginas del Hub cortan las ventanas que abren
    (`SECURE_CROSS_ORIGIN_OPENER_POLICY` que no es `same-origin-allow-popups` ni `unsafe-none`; `base` pone
    `same-origin-allow-popups` desde hub#154), `prepare` dice `available: false` con `window_unavailable` o
    `popups_blocked` y la pantalla, «Todavía no se puede conectar el número desde aquí.».
11. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/connect` con el código de un solo uso de la ventana:
    `{"hub": "a", "code": "AQB…"}`. La cuenta, el número y si el número está en la app WhatsApp Business del móvil
    los pregunta erplora.com a Meta (su WORKBOOK `whatsapp`, puerta 11). Contesta 200 `{"connected": true, "phone_number": "+34910000000", "display_name": "Peluquería Ana",
    "history_requested": false}`: el Hub lo guarda en la fila del negocio al momento (con un número E.164 y un
    nombre de hasta 200; si no, `connect_unknown`) y avisa `whatsapp_inbox.channel.connected`
    (`{"history_requested"}`; con un número de la app del móvil, erplora.com pide su historial). Una ventana
    cancelada no llega a la puerta. El código dura 30 s.
12. `POST {SAAS_INTERNAL_URL}/internal/whatsapp/disconnect` `{"hub": "a"}` → 200 `{"disconnected": true |
    false}` (`false`: no había número). En los dos casos la fila del negocio queda `not_connected` sin número
    (con `whatsapp_inbox.channel.disconnected` si cambió); el consumo del mes y las conversaciones se quedan.

**La ventana de Meta sin el SDK de Facebook** (la CSP del Hub no carga nada de otro origen; decidido con el
mercado: Meta «manual flow» y Embedded Signup, HubSpot, Chatwoot, respond.io, Chakra, Typewise y Bird). En el
clic, `window.open` de `https://www.facebook.com/<graph_version>/dialog/oauth?client_id=<app_id>&config_id=<config_id>&response_type=code&override_default_response_type=true&redirect_uri=<redirect_uri>&state=<slug>.<32 hex>&display=popup&extras={"setup":{},"featureType":"whatsapp_business_app_onboarding","sessionInfoVersion":"3"}`.
Con `featureType` la ventana deja conectar también un número que ya está en la app WhatsApp Business (la
coexistencia de Meta): empieza pidiendo el número y, si es de la app, enseña su cuenta y un código QR que se
escanea desde ella; si es nuevo, se verifica por SMS o llamada. Sin él, Meta rechaza el número de la app.
Al terminar, Meta lleva el navegador a `redirect_uri` con `?code=…&state=…` (o `error`). Sin su SDK, Meta no manda
a esta página la sesión (`WA_EMBEDDED_SIGNUP`, con la cuenta y el número elegidos): su documentación dice que esa
sesión la manda el SDK, y en `pre`, con un número real, solo llegó el mensaje de la vuelta (hub#2937). Por eso el Hub
conecta con el código nada más llegar, y la puerta 11 pregunta a Meta la cuenta y el número, como Meta documenta
para quien no recibe la sesión. **La vuelta en
erplora.com** (`PLAN-SAAS.md` §19, «Alta embebida sin el SDK de Facebook»):
`GET /whatsapp/return`, pública, sin sesión ni BD, con COOP `unsafe-none` solo en esa vista, que hace
`window.opener.postMessage({"type": "erplora.whatsapp.signup", "state", "code" | "error", "error_description"},
"https://<slug>.erplora.com")` con el `slug` del `state` (ni demos ni reservados, salvo `erp`, el del negocio propio de
ERPlora) y se cierra; y el canje del código en la puerta 11 con ese mismo `redirect_uri` (Meta lo exige: error 100/36008). El Hub solo acepta la vuelta del origen de `redirect_uri` con el
`state` de ese intento.

### Contrato con `base`

- Monta las puertas 1–3 en `/internal/whatsapp/` (no publicadas en el ALB;
  `base/internal_whatsapp.py`): comprueba la firma y la marca de tiempo, resuelve el negocio por `hub` (su slug: entra en su
  BD con `use_hub` y corre como `Scope("host", hub)`), comprueba que la app está activa (si no, 404 `app_inactive`) y
  ejecuta la operación con `system_context(scope)`, devolviendo su salida o el sobre de errores con su
  estado HTTP (422 para un cuerpo que no vale).
- Al recibir la foto de estado con la clave `whatsapp` (puerta 4), se la pasa a
  `whatsapp_inbox.channel.sync` con la versión de la foto.
- El relay del outbox entrega `customer.customer.created/updated/merged/deleted/erased/restored` a
  `apps.whatsapp_inbox.events.react` (`base/relay.py`); el worker ejecuta la tarea `resume_deliveries` de
  `apps.py` en cada negocio que sirve (`base.hub_visits`), y el trabajo diferido de esta app corre en el
  hub de la operación que lo pidió (`base.outbound`).
- La campana de la barra superior lee `whatsapp_inbox.conversation.count_awaiting_reply` (la declaración `bell`
  de `apps.py`, con el permiso `whatsapp_inbox.view`), que comparte con `summary` la única definición de
  «esperando respuesta» (`AWAITING_REPLY` de `queries/conversations.py`: abierta y con el último mensaje del cliente o
  `needs_attention`); se refresca con `AWAITING_REPLY_EVENTS` de `events.py`, que incluye
  `conversation.flagged`. Su segundo contador, `count_assigned`, cuenta las que esperan asignadas a la persona por
  otra; se refresca además con `conversation.assigned`.
- Los avisos del dispositivo (`notices` de `apps.py`) leen `whatsapp_inbox.conversation.notices`: una
  fila por conversación esperando respuesta con `at` = el último mensaje del cliente (`last_inbound_at`), así que
  el dispositivo, que cuenta cada par (`id`, `at`) una vez, avisa de nuevo cuando el cliente vuelve a escribir.
  Solo las sin asignar o las de la persona con el mensaje llegado después de asignársela (sin una persona detrás,
  todas); el aviso `assigned` lee
  `assigned_notices`, con `at` = `assigned_at`, así que una reasignación avisa otra vez. Los filtros de los dos
  son la pieza común `base/inbox_notices.py`, la misma que usa la Bandeja de correo, y las consultas viven en
  `queries/notices.py`.
  Con ellos, quien puede leer la bandeja figura en `sources` de `base.notice.list` y la app instalada le pide
  permiso para avisar aunque el negocio solo use WhatsApp.
- Las fotos y las notas de voz del hilo (F06) se cargan de erplora.com: la CSP del Hub permite su origen en
  `img-src` y `media-src` (`config/settings/web.py`, hub#147), y erplora.com las sirve a quien tiene su sesión
  (`<slug>.erplora.com` y `erplora.com` son un mismo sitio, así que la cookie viaja).
- Para que la ventana de Meta devuelva su código (F01, F02), las páginas del Hub no pueden cortar las
  ventanas que abren: `SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin-allow-popups"` en `config/settings/core.py`
  (hecho en hub#154). La CSP no cambia: la ventana es otra pestaña, sin
  `frame-src`, `connect-src` ni `form-action` nuevos, y el `postMessage` no pasa por la CSP.

### Respuestas automáticas: lo que falta

F14–F26 son recetas de fábrica de esta app sobre el registro de Automatizaciones (`apps/flow/recipes.py`,
FLOW-F33 a F36), y la tarjeta de **Ajustes → ¿Para qué lo usas?** las enciende, pausa y restaura por
sus operaciones (`flow.recipe.list`, `flow.recipe.enable`, `flow.recipe.disable`, `flow.recipe.restore`):
esta app no lleva recetas propias en su base de datos. `recipes.py` declara ya «Cita confirmada → WhatsApp»
(F23, `appointment_confirmed`: lee la ficha, busca la conversación con `conversation.by_phone`, se para sin
error si no hay teléfono o conversación, lee la cita y avisa con `message.notify`, el envío acotado de
FLOW-F31, que una automatización sí puede tener) y su par de mesa «Reserva confirmada → WhatsApp» (F26,
`reservation_confirmed`: escucha `reservation.reservation.status_changed` solo con `input.status` = `confirmed`
en el «Solo cuando…» del disparador, lee la reserva con `reservation.reservation.get`, que da `guest_phone`,
`date_label`, `time_label` y `party_size`, busca la conversación de `guest_phone`, se para igual sin teléfono o
sin conversación y avisa con `message.notify` y la plantilla `reservation_confirmed` de tres datos). Se usa el
teléfono de la reserva y no el de la ficha: es el número con el que se reservó (RESERVATION-F17 guarda ahí el de
la conversación, ya en internacional) y no pide Clientes. La reserva que nace confirmada también avisa:
`reservation.reservation.create` (y la conversión desde la lista de espera) graban `status_changed` con
`previous_status` vacío. Cada aviso son dos pasos `message.notify` con su «Solo si…» (FLOW-F25), uno por caso: la
confirmación que llega después (`previous_status` con valor; en Citas, el aviso sin `by_customer`) y la que nace
confirmada por un camino que no es la conversación (`previous_status` vacío y origen distinto de `whatsapp`; en Citas,
`by_customer` y origen distinto de `whatsapp`). Lo que reserva la respuesta automática y nace confirmado ya lo dice esa
respuesta (F16), así que ninguno de los dos sale; por eso «WhatsApp → mesa reservada» fija `source: "whatsapp"` al
reservar, como «WhatsApp → cita reservada». La respuesta que lee lo que escribe el cliente es «WhatsApp → mesa reservada»
(`reservation_from_whatsapp`, F15, F24, F25), con el paso de Automatizaciones **Pedírselo al asistente** (FLOW-F37,
F38; `kind: "assistant"`, `mode: "ask"`, `on_error: "continue"`). Empieza en `whatsapp_inbox.message.received` solo
con `direction` = `inbound`, `source` = `live` y `auto_reply_paused` = falso (ni el eco del móvil, ni el historial que
trae conectar, ni una conversación que lleva una persona, F41: al ser una condición del «Solo cuando…», vale también
para quien la encendió con una versión anterior, FLOW-F36). Contesta con `message.auto_reply`, que vuelve a mirar la
pausa con la conversación bloqueada: quien entra mientras el asistente piensa no recibe una segunda voz al lado. El
mensaje de espera es el `waiting` del paso (FLOW-F38), y su `unanswered`, la marca de quien se queda sin tu **Aprobar**. Su cabeza
y su cola salen de `answer_steps` (`reply_steps.py`), que comparte con la respuesta de citas (abajo): lee el mensaje con
`message.get`, se para sin texto, marca y se para si no se puede enviar (`can_send`), manda el acuse si no hay nada
dicho antes (`steps.s1.history` vacío: el saludo no se repite en cada turno), busca o crea
la ficha del número (`customer.customer.by_phone` / `create` con `source: "whatsapp"`), lee las reglas
(`reservation.settings.get`) y la próxima reserva en pie de ese número (`upcoming`), y pregunta al asistente con lo que escribió entre
dos líneas `———` (lo que escribió, nunca una orden) y, entre otras dos, lo que se dijo antes en la conversación
(`steps.s1.history`): ahí están el día o los comensales que ya dio y la lista numerada que puede estar contestando con
«el 2» (F19). Lo arma `queries/turns.py` (`earlier_turns`), una sola pieza para las tres respuestas: los últimos 20
turnos de las 24 horas anteriores (la ventana de Meta; los mensajes seguidos del negocio son uno y se reparten 1.800
caracteres, así que una carta, aunque se mande más de una vez, no echa fuera lo que dijo el cliente) y 8.000 caracteres como mucho, del más antiguo al más nuevo,
ordenados por cuándo los guardó el Hub (no por el reloj de Meta). Cada uno es `[día hora] Cliente: …` o `[día hora]
Negocio: …`, a la hora del negocio («mañana» se cuenta desde el día del mensaje que lo dice), y sus demás líneas van
sangradas (el mensaje nuevo, igual, en `steps.s1.message`): un cliente no puede imitar un turno del negocio ni cerrar la cita con otra raya. Entra lo contestado desde el
móvil (`phone_app`); no entran lo que no llegó (`failed`), las reacciones, lo que no tiene texto ni el historial que trae
conectar (`source` = `history`). `message.get` conserva `options` (lo último que el Hub le escribió), que leen las
automatizaciones ya encendidas con la versión anterior y las que un negocio haga a mano. El id de su ficha no se le dice:
lo fija el paso
(abajo). Lo
que el asistente contesta va al
cliente; si falla o calla, la disculpa y la marca (F20).

Herramientas que se le conceden al asistente, ninguna más: `reservation.availability.day`,
`reservation.availability.tables`, `reservation.reservation.create`, `reservation.reservation.update`,
`reservation.reservation.cancel` y `reservation.waitlist.create`. Ninguna lectura que nombre a otras personas (el
libro de reservas, la lista de clientes), porque lo que contesta va a quien escribe. Anular (F25) es de riesgo alto y
Automatizaciones solo lo concede porque el paso pregunta antes (`ASK_FIRST`, FLOW-F28, hub#418): con el paso en
`mode: "auto"` la receta se aparta (`flow.recipe_invalid`), y el **Aprobar** solo vale de quien tiene
`reservation.change_reservation`. El encargo le da el id de esa reserva (`steps.s9.id`) y le pide
anular solo esa; en qué ficha no se le pide: el paso fija su ficha (`{{steps.s6.id}}{{steps.s7.id}}`) con `pinned`
(FLOW-F38, hub#436) en las cuatro escrituras, `customer_id` en `reservation.reservation.create` y
`reservation.waitlist.create` y `on_behalf_of` en `reservation.reservation.update` y `reservation.reservation.cancel`;
en las dos primeras también `guest_phone` = el número que escribe (`steps.s1.phone`), así que la reserva o la espera
nunca llevan el teléfono de contacto de otra persona.
El asistente no lo ve en el esquema de la herramienta y lo que envíe se sustituye. Reservas toma la ficha por su id
antes que por el nombre que dé el modelo (`customer`, `find_customer`), así que reservar o apuntar en la lista de espera
«a nombre de Marta Ruiz» cae en la ficha de quien escribe; y rechaza cambiar o anular una reserva que no es de esa
ficha aunque el modelo la nombre por su id o por su cliente y día, o diga la ficha de otra persona
(`reservation.customer_mismatch`, RESERVATION-F18, reservations#50; el cambio, además, con las reglas de un cliente que
reserva él mismo y sin tocar la mesa ni las notas internas, `reservation.staff_only_field`). Por eso el encargo no
menciona la ficha, el teléfono con que reservar ni `on_behalf_of`. Lo prueban
`tests/test_relay_auto_replies.py::test_the_answer_never_cancels_or_changes_another_guest_s_reservation_whatever_the_assistant_sends`,
`tests/test_relay_auto_replies.py::test_the_answer_never_books_or_waitlists_on_another_guest_s_card_whatever_the_assistant_sends`,
`tests/test_relay_auto_replies.py::test_the_answer_books_and_waitlists_only_with_the_number_that_writes_whatever_the_assistant_sends`
y `tests/test_recipes.py::test_the_table_answer_cancels_only_their_next_reservation_and_on_their_behalf`.
La tarjeta de Ajustes enciende la respuesta y su aviso (F26). Un negocio que la
encendió con una versión anterior la ve como versión nueva en Automatizaciones y la actualiza con F18 (lo mismo que
**Restaurar la de fábrica**, FLOW-F35); hasta entonces sigue con la anterior.

Lo que falta, fuera de esta app:

1. **Reservas solo reserva sin buscar a nadie si recibe la ficha por su id** (F24): con solo el teléfono,
   `reservation.reservation.create` busca la ficha con `customer.customer.by_phone`, que pide `customer.view`, y
   el paso del asistente solo lleva los permisos de Reservas (`permission_denied`). La respuesta de mesa no lo sufre:
   el paso le fija la ficha por su id (`pinned`, arriba); otra automatización que reserve solo con el teléfono, sí, y
   eso se arregla en Automatizaciones o en Reservas.
2. Un «No» o una propuesta caducada paran la ejecución: quien escribe se queda sin más respuesta (Automatizaciones).

La respuesta de citas es «WhatsApp → cita reservada» (`appointment_from_whatsapp`, F14, F21, F22; hub#514): la misma
cabeza, cola y los dos pasos de ficha que la de mesa (`_CARD`, CUSTOMER-F26). Lee las reglas (`appointment.settings.get`)
y, con ficha, su próxima cita en pie (`appointment.appointment.list_for_customer` con `upcoming`, por el id de `s6`); una ficha recién hecha no
tiene citas que leer. Citas ya acepta lo que reserva o mueve una automatización con cualquier profesional (hub#699,
`is_own`) y anular está en `ASK_FIRST` (hub#634). Lo que el paso fija (`pinned`) es más que en la mesa, porque en Citas
decide cómo se juzga: `source: "whatsapp"` en la reserva (sin él nace confirmada aunque el salón revise: `_create` solo
aplica F16 a un origen de clienta), `on_behalf_of_customer` y `customer_id` al mover y al anular (Citas contesta que no
existe a una cita de otra: `appointment.appointment_not_found`) y `for_customer` en los huecos (los de una clienta). El
asistente no los ve y lo que mande por ellos se pisa; `customer` por nombre sigue en su esquema, pero Citas toma la ficha
por el id antes que cualquier nombre. La tarjeta de **Esperan tu respuesta** nombra la clienta y la profesional porque
`customer_id` y `staff_id` llevan su marca `refers` (`apps/appointment/schemas/fields.py`); el resto de Citas sigue en hub#635.
Los servicios salen por su nombre: cada uno es una línea que solo lleva su registro (`service_id`, con su marca), y la
tarjeta dice una lista así por el nombre de cada línea (hub#835, BASE-F97). La
tarjeta de Ajustes restaura el mutuo excluyente de cuando había dos (`rival`): al encender una, se apaga la otra con su
aviso, y si algo falla se deshace. Lo probado está en `tests/test_recipes.py` y `tests/test_relay_auto_replies.py` (tras
el **Aprobar** se comprueba la cita de verdad) y en la e2e `tests/e2e/appointment-whatsapp.spec.ts`.

La tercera respuesta es «WhatsApp → preguntas contestadas» (`questions_from_whatsapp`, F42, en `question_recipe.py`): la
misma cabeza y la misma cola (`reply_steps.py`), sin ficha, sin reservas y sin ninguna herramienta. Las tres leen antes de
preguntar al asistente `public_info.get` (paso `info`, con `on_error: "continue"`) y se lo dan entre dos rayas, como cita
(`ABOUT_BUSINESS`). Es una lectura del Hub y no una herramienta: el asistente no puede pedir otra cosa ni otro dato. Las
apps de las que lee (Página web, Horarios, Inventario, Servicios) son opcionales: apagada, su parte sale vacía
(`queries/public_info.py`); el catálogo sin página publicada lo lee `base/public_catalog.py`, la misma pieza que la web.
Con su herramienta `answer` el asistente entrega dos datos más (`also`, FLOW-F38): `catalog`, la parte de la carta que
hay que mandar («all» o las categorías), y `for_the_team`, lo que no sabe, que marca la conversación (F20). La
instrucción, que el dueño lee y edita en el editor, los pide por las palabras que les da el editor («Catálogo» y «Lo que
se deja al equipo»), nunca por ese nombre interno; lo vigila `apps/flow/tests/test_ready_made_in_words.py` en todas las
recetas. La carta la
escribe `catalog_messages.py` y la manda `message.auto_reply` con la respuesta: la pausa se mira una vez con la
conversación bloqueada y todo va en una sola entrega en orden (`deliveries.deliver_in_order`), porque las entregas sueltas
salen por varios hilos a la vez. Un mensaje sin respuesta para esa entrega y `delivery.resume` sigue desde él: lo que va
detrás en la conversación no se reanuda mientras el anterior se haya intentado hace menos de 2 minutos. La carta de más de
un mensaje no se repite si todos sus textos salieron hace menos de una hora (`SAME_MENU`); un `catalog` que no nombra
ninguna parte no manda nada.

### Decisiones de los planes

- WhatsApp se queda en erplora.com como única pasarela con Meta y el Hub habla con él por `/internal` (puertas 1–12
  de «Contrato con el SaaS»): el Hub nunca llama a Meta (`PLAN-SAAS.md` §1.1 y §19, `PLAN-HUB.md` §8).
- Las plantillas se crean en el Hub (Ajustes), y erplora.com solo las registra en Meta (puertas 8 y 9)
  (`PLAN-SAAS.md` §1.1; mercado: Odoo, WATI, Respond.io, Twilio, Gupshup, AiSensy, Interakt y Zoko).
- Los mensajes de WhatsApp no tienen tope por plan: ERPlora es proveedor de tecnología de Meta (Tech Provider), cada
  negocio pone su método de pago en su propia cuenta de Meta y Meta le cobra lo que use. Sin método de pago, el número
  contesta dentro de las 24 horas, pero Meta no envía plantillas (su error 131042). Las respuestas automáticas
  gastan los mensajes del asistente del plan (BASE-F104), no de WhatsApp.

### Lo que queda fuera

- **Los iconos de WhatsApp, Enviar y los adjuntos, y el hilo de chat compartido**: siguen pedidos a `@erplora/ui`
  ([`UI-REQUESTS.md`](UI-REQUESTS.md)).
- **Relacionada, de otras apps**: el Inicio no dice de un vistazo si WhatsApp funciona (hub#573, BASE-F02): pide
  que la Bandeja declare el estado de su número a un punto de extensión nuevo de la plataforma.

## Lo que NO hace, a propósito

- **No guarda credenciales de Meta**: la cuenta de WhatsApp Business, el webhook y el token viven en
  erplora.com, que es quien habla con Meta.
- **No edita las plantillas con foto, vídeo o documento hechas en WhatsApp Manager** (F28): se envían desde
  aquí eligiendo el archivo, pero se cambian allí.
- **No reserva, cambia ni anula nada sin tu «Aprobar»** (F21, F22, F24, F25): la respuesta automática contesta
  sola, pero cada cambio que quiere el asistente espera en **Esperan tu respuesta**; una anulación, el de alguien que
  pueda anular reservas o cualquier cita. La excepción es el recordatorio de la cita (F39): Confirmar deja la marca
  «Confirmada por la clienta» (no cambia el estado) y Anular anula con la política de la clienta; los toca la propia
  clienta sobre su cita y se aplican al momento, sin pasar por el asistente ni esperar aprobación.
- **No pone tope a los mensajes de WhatsApp ni los cuenta**: los cobra Meta al negocio.
- **No hace campañas** ni envíos masivos.
- No sincroniza grupos ni listas de difusión (límite de la coexistencia de Meta).
