# Workbook — Bandeja de correo (app)
Prefijo: EMAIL_INBOX
Alcance MVP: transversal
Estado de la app: completa (2026-12-17)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `email_inbox`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

La Bandeja de correo pone dentro del Hub las direcciones de correo compartidas del negocio (citas@, info@, pedidos@…):
tu equipo lee y contesta su correo desde aquí, sin compartir la contraseña del buzón. Cada hilo es una conversación que
se asigna a alguien, se marca abierta, pendiente o cerrada y lleva notas internas, con lo importante separado de
boletines y avisos. El correo se queda en su servidor.

### En detalle

La Bandeja de correo es una versión ligera de un programa de correo dentro del Hub. El negocio conecta, si quiere, una
o varias de sus cuentas con su dirección y su contraseña, y decide qué personas del equipo ve cada una. Quien tiene
acceso a una cuenta lee su correo y lo contesta desde el Hub; quien no lo tiene no ve sus correos ni envía desde ella,
tampoco a través del asistente.

- **Las cuentas son opcionales.** Un negocio puede no conectar ninguna, una o varias, y el Hub funciona igual sin
  ellas. Para todo lo demás, cada persona sigue usando su correo de siempre, fuera del Hub.
- **Una conversación por hilo de correo**, unida a la ficha de Clientes por la dirección, asignable a una persona del
  equipo, con estado abierta, pendiente o cerrada (un correo nuevo del otro lado la reabre) y notas internas que el
  cliente nunca ve.
- **Lo importante, aparte.** Dos vistas, «Importantes» y «Otros», como los Prioritarios de Outlook o la pestaña
  Principal de Gmail: boletines, publicidad, respuestas automáticas y correos devueltos van a «Otros»; los correos de
  personas, también los que envía una máquina en nombre de una persona (un formulario o un chat que funciona encima
  del correo), se quedan en «Importantes».
- **El correo se queda en su servidor.** El Hub lee la bandeja de entrada y la de enviados y nunca marca como leído,
  mueve ni borra nada en el buzón; lo que se contesta desde el Hub queda también en «Enviados», como con cualquier
  programa de correo.
- **Contestar es un correo de verdad**: en el mismo hilo, con el asunto de siempre y con el nombre de quien contesta.
  También se escribe un correo nuevo desde una cuenta, con adjuntos.
- **El asistente** busca, filtra, ordena y resume sobre la bandeja, con las cuentas y los permisos de quien le habla,
  y escribe en el redactor de la conversación o del correo nuevo que tienes abierto, por turnos: nunca envía, lo envía
  la persona.

Sirve igual a la peluquería (citas@ con las clientas que piden hora por correo) y al restaurante (reservas@ con los
grupos y los proveedores): lo que cambia es lo que se contesta, no cómo.

Quién la usa:

- El **propietario** y el **administrador**: todo, también **Ajustes**, donde conectan las cuentas y deciden quién ve
  cada una.
- El **responsable**: lee, contesta, escribe correos nuevos, asigna a cualquiera, cambia el estado y deja notas, en
  las cuentas a las que tiene acceso.
- El **empleado**: lee, contesta, escribe correos nuevos, se asigna a sí mismo, cambia el estado y deja notas, en las
  cuentas a las que tiene acceso.
- Del otro lado, quien escribe solo usa su correo.

## Referencia adoptada

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Outlook (Prioritarios y Otros) | Separa lo importante; un correo se mueve una vez o siempre los de ese remitente | https://support.microsoft.com/en-gb/office/move-messages-between-focused-inbox-and-other-in-outlook-21e45437-35fa-499c-928f-0a70220e5069 |
| Gmail (pestañas) | Principal frente a Promociones y Notificaciones; al mover uno, ofrece hacerlo con los siguientes del remitente | https://it.stonybrook.edu/help/kb/setting-emails-to-automatically-go-to-a-specific-tab |
| Google, normas para remitentes | Quien envía en masa debe poner la cabecera para darse de baja de la lista | https://support.google.com/a/answer/81126 |
| Zendesk | Aparta todo correo marcado como automático, también el de un formulario propio, y no deja recuperarlo solo | https://support.zendesk.com/hc/en-us/articles/4408828416282-Causes-for-ticket-suspension |
| Jira Service Management | Rechazaba los reenvíos marcados como automáticos y tuvo que añadir interruptores | https://jira.atlassian.com/browse/JSDSERVER-973 |
| HubSpot (bandeja de conversaciones) | Sin asignar, asignadas a mí y abiertas; filtros por estado, canal, contacto, asignada y fecha; orden antiguo o nuevo | https://knowledge.hubspot.com/inbox/use-the-conversations-inbox |
| Help Scout | Sin asignar, mías, asignadas y cerradas; la respuesta sale con el nombre de quien contesta o con el del buzón | https://docs.helpscout.com/article/1429-about-default-folder-views-in-help-scout · https://docs.helpscout.com/article/1267-inbox-settings |
| Front | El asistente redacta y una persona revisa antes de enviar; el historial importado entra archivado | https://front.com/product/copilot-ai-assistant · https://help.front.com/en/articles/205312 |
| Missive | Cuentas IMAP conectadas, con una bandeja de equipo encima | https://missiveapp.com/docs/core-features/connected-accounts/email-accounts/imap |
| Odoo | Lee las cuentas IMAP conectadas cada 5 minutos | https://www.odoo.com/forum/help-1/outlook-incoming-mail-not-fetched-automatically-by-mail-fetchmail-service-285598 |
| Thunderbird | Configura la cuenta sola con la dirección: la configuración del propio dominio, la base pública de Mozilla, el proveedor de sus MX y, por último, los nombres habituales del servidor | https://wiki.mozilla.org/Thunderbird:Autoconfiguration |
| Google y Microsoft | Gmail y Google Workspace entran con contraseña de aplicación; Outlook.com y Microsoft 365 ya no aceptan contraseña | https://support.google.com/accounts/answer/185833 · https://support.microsoft.com/en-us/topic/c5d65390-9676-4763-b41f-d7986499a90d |
| Missive y Zammad (Microsoft 365) | Conectan el buzón iniciando sesión con Microsoft y lo leen y lo envían por Microsoft Graph; un buzón compartido, entrando con una persona que tiene acceso a él | https://missiveapp.com/docs/core-features/connected-accounts/email-accounts/outlook-office-365/faq · https://admin-docs.zammad.org/en/latest/channels/microsoft365-graph/accounts.html |

**Gana:** una bandeja de equipo encima de las cuentas que ya tiene el negocio (Missive, Front), conectadas con
dirección y contraseña y configuradas solas como en Thunderbird o, con el correo en Microsoft, iniciando sesión con
Microsoft y leyendo y enviando por Microsoft Graph (Missive, Zammad); asignar, tres estados y notas internas como la
Bandeja de WhatsApp (HubSpot, Help Scout); «Importantes» y «Otros» por las cabeceras que pone quien envía en masa
(Outlook, Gmail, las normas de Google), con un gesto para recuperar un correo y sin apartar lo que una máquina envía en
nombre de una persona (lo que Zendesk y Jira tuvieron que arreglar); leer cada 5 minutos (Odoo); el historial de 30
días ya cerrado (Front); contestar con el nombre de quien contesta (Help Scout); y un asistente que redacta y deja
enviar a la persona (Front).
**Por qué las demás no:** reenviar el correo a otra bandeja obliga a tocar el servidor del negocio y deja el original
fuera de la conversación; un clasificador propio o una lista de remitentes que mantener a mano se equivocan y hay que
cuidarlos; una conexión abierta por cuenta obligaría a tener el negocio despierto aunque nadie lo use; entrar con
Google exige una auditoría de seguridad de pago cada año; y un buzón de Microsoft leído y enviado por IMAP y SMTP no
puede enviar en muchas organizaciones, que traen apagado el envío autenticado y solo un administrador lo enciende.

## Antes de empezar

1. Activar **Clientes**: la bandeja no se enciende sin ella (une cada conversación a su ficha).
2. Tener a mano la dirección y la contraseña del buzón. Con el correo en Google (Gmail o un dominio propio en Google
   Workspace), una **contraseña de aplicación**: Google no acepta la contraseña normal, y la ventana dice cómo crearla.
3. Abrir **Bandeja de correo → Ajustes → Conectar una cuenta**, escribir la dirección y la contraseña y elegir quién ve
   la cuenta.
4. Escribir a esa dirección desde otro correo y abrir la bandeja: el correo aparece.

## Pantallas

### Bandeja de entrada
Aquí están las conversaciones de las cuentas de correo a las que tienes acceso. A la izquierda, tus cuentas con sus
correos sin leer y «Todas» arriba; a la derecha, las conversaciones de la cuenta elegida, con «Importantes» y «Otros»
encima, primero la de actividad más reciente. Busca por contacto, asunto o texto, o filtra por estado, asignación, sin
leer, cliente, quién espera respuesta o fecha. Al abrir una, su hilo sale en la propia página,
junto a la lista en un ordenador o en la página entera en una tableta o un móvil: desde ahí contestas, la asignas,
cambias su estado o dejas una nota interna. Con «Escribir un correo» empiezas uno nuevo desde una de tus cuentas, también
en la página. Lo que escribes se guarda solo como borrador, y en «Borradores» tienes los tuyos. Con el reloj junto a
**Enviar** lo dejas programado para más tarde, y en «Programados» tienes lo que va a salir.

#### Detalle
Menú **Bandeja de correo → Bandeja de entrada** (título «Bandeja de correo»). La ven todos los roles, cada persona con
las cuentas a las que tiene acceso. En escritorio y tableta, dos columnas:

- **Las cuentas**, a la izquierda: «Todas» arriba y debajo cada cuenta por su dirección, en el orden en que se
  conectaron, con su número de conversaciones sin leer. Una cuenta que ha dejado de aceptar la contraseña lleva
  «Revisa la contraseña» junto a su dirección; una de Microsoft cuyo permiso ha dejado de valer, «Vuelve a iniciar
  sesión con Microsoft». Debajo de las cuentas, **Borradores**, con cuántos tienes a medias, que enseña tu lista de
  borradores en lugar de las conversaciones (ver «Borradores»), y **Programados**, con cuántos tienes por salir, que
  enseña tus correos programados (ver «Programados»).
- **Las conversaciones**, a la derecha, con **Importantes** y **Otros** encima. Cada fila dice el **contacto** (el
  nombre de su ficha de Clientes, el nombre del remitente o su dirección) y, debajo, el **asunto** con el principio del
  texto, la **cuenta** (solo en «Todas»), **Asignada a**, el **estado** (Abierta, Pendiente, Cerrada), si hay algo **sin leer**
  o **adjuntos** y la hora del **último correo** (hora si es de hoy, «Ayer», o la fecha, en el reloj del negocio). Una
  conversación con una respuesta a medias lo dice delante del asunto: «Borrador» si es tuya, «Borrador de Marta» si es
  de otra persona; si no la hay, una con un correo programado dice «Programado», o «No enviado» si uno no pudo salir.
  Buscador «Buscar contacto o texto…»; **Filtros**, junto al buscador (en el móvil, en una hoja sobre la
  lista), con **Estado**, **Asignada a** (A mí, Sin asignar, una persona), **Sin leer**, **Cliente**, **Esperan
  respuesta** y **Recibidas desde** (un día), y **Aplicar**; el orden, **Más recientes primero** o **Más antiguas primero**; 50 por página. Tocar la
  fila (o **Abrir**) abre la conversación.

En el móvil, una sola columna: las cuentas pasan a un selector encima de la lista, con «Todas» de entrada y
«Borradores» y «Programados» al final. La lista es
la misma tabla y deja a la vista el contacto con su asunto y la hora del último correo; lo demás sale al abrir la fila
con su flecha.

Con una conversación o un correo nuevo abiertos, en un ordenador la página pasa a tres zonas: las cuentas, la lista,
con la fila de la conversación abierta marcada, y, a la derecha, lo abierto. En una tableta, en un móvil o con el asistente abierto al lado, lo abierto ocupa la página
entera, y su botón atrás vuelve a la lista tal como estaba, con su vista, su búsqueda y sus filtros. Lo abierto va en
la dirección de la página: un enlace, el aviso de una conversación asignada o recargar abren lo mismo, y el atrás del
navegador o del móvil lo cierra. La flecha de la barra de arriba sigue saliendo de la bandeja.

Arriba, **Escribir un correo**, para quien puede contestar en alguna cuenta.

Con el asistente abierto, su panel dice arriba lo que tienes abierto («Cena de empresa, 12 personas · Lucía Ferrer», o
«Correo nuevo»), y lo que escribe cae en el redactor de eso abierto (EMAIL_INBOX-F19).

Quien no ve el contacto de los clientes atiende la bandeja igual (lee, contesta, asigna y cambia el estado), pero sin
sus direcciones: a quien escribió sin nombre lo ve por su dirección enmascarada, con la primera letra y el dominio
(«a•••@gmail.com»), como la enmascaran las cuentas de Google; el buscador solo mira los nombres, el asunto y el texto.

Avisos encima de la lista: «Reconectando…» mientras vuelve la conexión en vivo; por cada cuenta que ha dejado de
aceptar la contraseña, «La cuenta citas@… ha dejado de aceptar la contraseña: hasta que se corrija no llega su correo
ni sale nada desde ella.», con **Ir a Ajustes** para quien puede configurar (en una cuenta de Microsoft cuyo permiso ha
dejado de valer, «La cuenta citas@… ha perdido el permiso de Microsoft: hasta que se vuelva a iniciar sesión con
Microsoft no llega su correo ni sale nada desde ella.»); y, por cada cuenta cuyo servidor no
contesta desde hace más de una hora, «No se ha podido leer la cuenta citas@…: su servidor no contesta. Se vuelve a
intentar solo.».

Sin ninguna cuenta conectada, en lugar de la lista: «Todavía no hay ninguna cuenta de correo.», con **Conectar una
cuenta** para quien puede configurar; para los demás, «Pide a quien gestiona el negocio que conecte una cuenta y te dé
acceso.». Con cuentas conectadas pero ninguna a la que tenga acceso quien mira: «No tienes acceso a ninguna cuenta de
correo.», con **Ir a Ajustes** para quien puede configurar.

#### Conversación
Se abre junto a la lista o en la página entera (ver arriba), con el asunto arriba y su botón para cerrarla: **Cerrar**
junto a la lista, **Volver a la lista** en la página entera. Tras el asunto, en cuanto ha cargado, **Copiar enlace**
(solo el icono) copia la dirección de la conversación, con la lista como estaba, y avisa «Enlace copiado». Enseña el
contacto, su dirección (solo a quien ve el
contacto de los clientes), la cuenta y el estado; la ficha de Clientes unida (con enlace) o **Unir a una ficha** /
**Crear ficha**; **Asignada a** con el selector del equipo y **Asignármela**; los botones de estado **Abierta /
Pendiente / Cerrada**; **Más acciones** (los tres puntos) con **Mover a Otros** (o **Mover a Importantes**); y el
hilo, del correo más antiguo al más reciente. Cada correo lleva en su cabecera **Responder**, **Responder a todos** y
**Reenviar**, y en sus tres puntos **Mover a una conversación nueva**, que lo separa en una conversación propia con el
aviso «Movido a una conversación nueva» y **Deshacer**.

Cada correo dice quién lo envía, a quién, cuándo (la hora si es de hoy, el día de la semana y la hora si es de los seis
días anteriores, o la fecha; la fecha entera al pasar por encima) y su asunto si cambia; el texto citado de los anteriores va plegado
(**Ver texto citado**); un correo con formato se ve con su formato, sin las imágenes de fuera; sus adjuntos van debajo,
con su nombre y su tamaño. Los enviados desde el Hub llevan quién los envió y su estado (Enviando…, Enviado, o No
enviado con su motivo y **Reintentar**); los enviados desde otro programa de correo, «Desde otro programa». El hilo
va plano, en orden de llegada: un correo que contesta a uno anterior que no es el de justo antes lleva la línea «En
respuesta a Marta · lun 9:05», que lleva a ese correo y lo abre. Las notas internas van en amarillo, con su
autor y su hora. **Ver anteriores** si hay más.

Al pie del hilo, el redactor, plegado en «Responder…», que lo abre para responder, con el icono de **Nota
interna** al lado. Abierto, elige entre **Responder** y **Nota interna**. Para responder: **De** (la cuenta de la
conversación, con tu nombre), **Para** en fichas, ya con la dirección de respuesta del correo al que contestas, que se
quitan con su aspa y crecen al escribir otra dirección (con las fichas de Clientes que coinciden como sugerencia), **Cc**
y **Cco** si hace falta, el texto, que crece con lo que escribes, y **…** para ver el correo que se cita. Arriba, el
redactor dice cómo responde (**Responder**, **Responder a todos** o **Reenviar**) y deja cambiarlo. Al reenviar, **Para**
empieza vacío, sale **Asunto** con «Fwd:», el correo reenviado se ve con **…**, sus adjuntos van en fichas que se
quitan con su aspa y un aviso dice «Se enviará en una conversación nueva con quien lo reciba.». Abajo, **Adjuntar**,
**Redactar con el asistente**, **Descartar el borrador** (la papelera), cómo va el borrador («Guardando…», «Borrador
guardado · 12:41» o «No se pudo guardar el borrador»), **Enviar más tarde** (el reloj, con «Mañana a las 8:00»,
«Mañana a las 13:00» y «Elegir fecha y hora») y **Enviar**. Los botones son solo su icono, con su nombre
al pasar por encima. Lo que escribes se guarda solo unos segundos después de parar. Lo que escribe el asistente lleva
debajo «Borrador del asistente» con **Deshacer**, y lo que acaba de cambiar sale resaltado unos segundos.

Si otra persona tiene una respuesta a medias, encima del redactor sale «Borrador de Marta · guardado ayer 19:32» (o
«Marta está escribiendo una respuesta», si lo guardó hace menos de 2 minutos) con **Tomar el borrador**; el texto se lee,
con su nombre en **De**, pero no se cambia ni se envía hasta tomarlo. **Nota interna** sigue funcionando.

Una conversación tiene una sola respuesta a la vez, a medias o saliendo. Mientras una sale, en el lugar del redactor
se lee «Enviando…» con **Deshacer** para quien la envió, y «Marta está enviando una respuesta» para los demás, que no
pueden empezar otra; recargar la página lo sigue enseñando. Si vuelve sin salir, el redactor dice por qué.

Lo programado no cuenta en esa regla: con un correo programado se sigue respondiendo, y una conversación puede tener
varios. Cada uno va al final del hilo, con borde discontinuo, quién lo programó, a quién va, su texto y «Programado
para el 16/12 a las 8:00» (en el reloj del negocio); quien lo programó tiene en su cabecera **Enviar ahora**,
**Cambiar la hora** y **Cancelar el envío**. Uno que no pudo salir dice «No enviado» con el motivo, **Reintentar** y
**Cambiar la hora**. Los demás lo leen, sin esos botones; si quien lo programó ya no tiene acceso a la cuenta, o ya no
está en el equipo, quien puede contestar tiene **Tomar el borrador**: pasa a ser suyo, con su estado y su hora.

#### Escribir un correo
Se abre con **Escribir un correo**, junto a la lista o en la página entera como una conversación, con «Correo nuevo»
arriba. Es el mismo redactor que al responder, con **Desde** (las cuentas en las que puede escribir quien la abre; con
una sola, ya puesta), **Para** en fichas (con las fichas de Clientes como sugerencia), **Cc** y **Cco** si hace falta,
**Asunto**
y el texto; abajo, **Adjuntar**, **Redactar con el asistente**, **Descartar el borrador**, cómo va el borrador y
**Enviar**, con **Enviar más tarde** al lado. Se guarda solo; salir con algo escrito no pregunta: queda en «Borradores» y
un aviso lo dice («Guardado en Borradores»). Abrirlo desde «Borradores» lo retoma donde estaba. Uno programado se abre
desde «Programados» como en el hilo: su texto, cuándo sale y sus botones.

#### Borradores
Se abre con **Borradores** en la columna de cuentas (en el móvil, en el selector). Una tabla con tus borradores, el
más reciente arriba: **Para**, con el asunto entero y el principio del texto debajo, como la bandeja de entrada pone el
asunto bajo el contacto, **Cuenta** y **Guardado** (la hora si es de hoy, «Ayer», o la fecha, en el reloj del negocio); el
buscador mira las direcciones, el asunto y el texto, y la descarga lleva el asunto en su propia columna. Tocar la fila (o
**Abrir**) abre una respuesta en su conversación y un correo nuevo en su página, con lo escrito. Sin borradores: «No
tienes borradores.». Solo ves los tuyos; la respuesta a medias de otra persona se ve en su conversación.

#### Programados
Se abre con **Programados** en la columna de cuentas (en el móvil, en el selector). Una tabla con tus correos
programados, primero el que sale antes: **Para**, con el asunto entero y el principio del texto debajo, **Cuenta** y
**Se envía** (el día y la hora en el reloj del negocio, o «No enviado» si no pudo salir); el buscador mira las
direcciones, el asunto y el texto, y se descarga en Excel, PDF o CSV. Acciones de fila: **Enviar ahora** (en uno no enviado, **Reintentar**),
**Cambiar la hora** y, en los tres puntos, **Cancelar el envío**. Tocar la fila abre una respuesta en su conversación y
un correo nuevo en su página. Sin nada programado: «No hay nada programado.». Ves los tuyos y, de las cuentas que ves, los
«No enviado» de quien ya no tiene acceso a su cuenta o ya no está en el equipo, con **Tomar el borrador** en lugar de
sus acciones; el de otra persona se ve en su conversación.

### Ajustes
Solo para el propietario y el administrador. Aquí conectas las cuentas de correo del negocio, decides quién del equipo
ve cada una, corriges su contraseña cuando el servidor deja de aceptarla y las desconectas.

#### Detalle
Menú **Bandeja de correo → Ajustes** (título «Cuentas de correo»), solo propietario y administrador. Tabla con
**Cuenta** (la dirección), **Estado** («Conectada», «Leyendo los últimos 30 días…», «Revisa la contraseña», «Sin
sesión» o «El servidor no contesta»; «Sin sesión» es una cuenta de Microsoft cuyo permiso ha dejado de valer, y al
abrir la fila dice «Vuelve a iniciar sesión con Microsoft»), **Quién la ve** (las personas con acceso, por su nombre) y
**Última lectura** (en el reloj del negocio). Botón **Conectar una cuenta**. Acciones de fila: **Quién la ve**,
**Corregir** (la contraseña o el servidor; en una cuenta de Microsoft, **Volver a iniciar sesión con Microsoft**, que
abre la página de Microsoft) y **Desconectar**. Sin cuentas: «Todavía no hay ninguna cuenta de correo.» con
**Conectar una cuenta**. Al volver de la página de Microsoft, una cuenta en la que se ha vuelto a iniciar sesión lo dice
con «citas@… vuelve a estar conectada.».

#### Conectar una cuenta (ventana)
Campos **Dirección de correo** y **Contraseña**; botón **Conectar**. Al escribir la dirección, el Hub busca solo dónde
está su correo, y mientras busca la ventana dice «Buscando la configuración…».

- **Correo en Google** (Gmail o un dominio propio en Google Workspace): el campo pasa a llamarse **Contraseña de
  aplicación** y la ventana enseña, bajo «Google pide una contraseña de aplicación», los pasos en orden: «Enciende la
  verificación en dos pasos de tu cuenta de Google.», «Abre la página de contraseñas de aplicación con la cuenta de
  Google de este buzón.», «Crea una contraseña de aplicación.» y «Pégala aquí.». El botón **Crear una contraseña de
  aplicación** abre esa página de Google en otra pestaña.
- **Correo en Microsoft** (Outlook.com, Hotmail, Live o un dominio propio en Microsoft 365): no hay contraseña ni
  **Configuración avanzada**, solo el botón **Iniciar sesión con Microsoft**, con el logotipo de Microsoft, y en lugar
  de **Conectar**, **Cancelar**. Vale una cuenta profesional o educativa o una cuenta personal de Microsoft; para un
  buzón compartido (citas@, info@), se entra con la cuenta de una persona que tenga «Acceso total» y «Enviar como»
  sobre él. Al volver de la página de Microsoft, la ventana dice «Conectando con Microsoft…» y pasa a **Quién la ve**,
  o vuelve a la dirección con el motivo arriba y el botón otra vez. Si Microsoft pide la aprobación de un
  administrador, el motivo va junto al botón, con **Copiar enlace para el administrador**. Si este Hub no tiene
  configurado el inicio de sesión con Microsoft: «Las cuentas de Microsoft 365 y Outlook.com todavía no se pueden
  conectar.», y **Conectar** no se puede pulsar.
- **Correo en un alojamiento** (OVH, IONOS…): solo la dirección y la contraseña de siempre.

**Configuración avanzada**, plegada, abre **Servidor de entrada (IMAP)**, **Servidor de salida (SMTP)**, sus
**Puerto** y su **Seguridad** (SSL/TLS o STARTTLS) y **Usuario** (la dirección, de entrada), con lo que el Hub haya
encontrado ya escrito para corregirlo. Si el Hub no encuentra la configuración, lo dice en línea («No hemos encontrado
el servidor de este dominio: escríbelo con su puerto.») y la abre sola; también se abre sola cuando, al conectar, el
servidor encontrado no contesta o no se puede usar. Al conectar, la ventana pasa a **Quién la ve**.

#### Quién la ve (ventana)
La lista del equipo del negocio, cada persona por su nombre con su casilla. Quien conectó la cuenta va marcado y no se
puede desmarcar. Botones **Guardar** y **Cancelar**.

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Bandeja de entrada | indicador en la lista; las cuentas, «Cargando…» | «Todavía no hay ninguna cuenta de correo.» / «No tienes acceso a ninguna cuenta de correo.» / «Sin conversaciones.» / «Sin resultados» | el motivo + **Reintentar** | «No tienes permiso» / «Esta app no está disponible en este negocio» (BASE-F26) en lugar de la lista |
| Conversación | «Cargando…» | — | «No se pudo cargar la conversación» | «No tienes acceso a esta cuenta de correo.» |
| Escribir un correo | «Guardando…» mientras guarda el borrador; **Enviar** ocupado mientras envía | — | «No se pudo guardar el borrador»; al enviar, «No se pudo enviar. Lo escrito sigue aquí.» con el motivo y **Reintentar** | solo se abre con alguna cuenta en la que se pueda escribir y para quien puede contestar |
| Borradores | indicador en la tabla | «No tienes borradores.» / «Sin resultados» | el motivo + **Reintentar** | solo para quien puede contestar |
| Programados | indicador en la tabla | «No hay nada programado.» / «Sin resultados» | el motivo + **Reintentar** | solo para quien puede contestar |
| Ajustes | indicador | «Todavía no hay ninguna cuenta de correo.» | el motivo + **Reintentar** | igual que la bandeja |
| Conectar una cuenta (ventana) | «Buscando la configuración…» mientras busca; **Conectar** ocupado mientras prueba con el servidor; **Iniciar sesión con Microsoft** ocupado hasta que se abre la página de Microsoft, y «Conectando con Microsoft…» al volver | — | el motivo del servidor o de Microsoft, arriba | solo propietario y administrador la abren |

## Cambios sin guardar

Una respuesta y un correo nuevo se guardan solos como borrador, como en cualquier programa de correo: cerrarlos con su
botón, abrir otra conversación o un correo nuevo, la flecha de la barra de arriba y el botón atrás del móvil no
preguntan, y lo escrito sigue en su conversación o en «Borradores». Solo si el borrador no se ha podido guardar
preguntan «¿Descartar los cambios?»; recargar o cerrar la pestaña con lo último aún sin guardar lo pregunta el
navegador. Una nota interna a medias, que no se guarda sola, también pregunta: «Seguir
editando» conserva lo tecleado y «Descartar cambios» lo deja: abrir otra vez esa conversación o ese correo (un aviso
del dispositivo, un enlace) no trae lo descartado. Mientras sale un correo, ni el correo nuevo ni la
conversación se cierran, ni se abre otra conversación u otro correo: si el Hub lo rechaza, todo vuelve a funcionar y el
motivo se ve. «Conectar una cuenta», que es una ventana, pregunta igual. Abrir el asistente no pregunta ni cierra nada:
se abre al lado y lo escrito sigue ahí.

## Flujos

| ID | Flujo | Estado | Vertical |
|---|---|---|---|
| EMAIL_INBOX-F01 | Conectar una cuenta de correo | hecho | común |
| EMAIL_INBOX-F02 | Elegir quién ve una cuenta | hecho | común |
| EMAIL_INBOX-F03 | Corregir la contraseña o el servidor de una cuenta | hecho | común |
| EMAIL_INBOX-F04 | Desconectar una cuenta | hecho | común |
| EMAIL_INBOX-F05 | Recibir el correo en la bandeja | hecho | común |
| EMAIL_INBOX-F06 | Separar lo importante de boletines y avisos | hecho | común |
| EMAIL_INBOX-F07 | Mover una conversación a «Importantes» o a «Otros» | hecho | común |
| EMAIL_INBOX-F08 | Reconocer al cliente por su dirección | hecho | común |
| EMAIL_INBOX-F09 | Leer una conversación | hecho | común |
| EMAIL_INBOX-F10 | Abrir un adjunto | hecho | común |
| EMAIL_INBOX-F11 | Buscar, filtrar y ordenar las conversaciones | hecho | común |
| EMAIL_INBOX-F12 | Contestar un correo | hecho | común |
| EMAIL_INBOX-F13 | Escribir un correo nuevo | hecho | común |
| EMAIL_INBOX-F14 | Contestar desde el programa de correo de siempre | hecho | común |
| EMAIL_INBOX-F15 | Asignar una conversación a alguien del equipo | hecho | común |
| EMAIL_INBOX-F16 | Cambiar el estado de una conversación | hecho | común |
| EMAIL_INBOX-F17 | Dejar una nota interna | hecho | común |
| EMAIL_INBOX-F18 | Unir la conversación a una ficha o crear la ficha | hecho | común |
| EMAIL_INBOX-F19 | Pedirle al asistente que redacte, busque o resuma | hecho | común |
| EMAIL_INBOX-F20 | Enviar un documento desde una cuenta del negocio | hecho | común |
| EMAIL_INBOX-F21 | Borrar las conversaciones de un cliente desde su ficha | hecho | común |
| EMAIL_INBOX-F22 | Unir dos fichas del mismo cliente | hecho | común |
| EMAIL_INBOX-F23 | Conectar un buzón de Microsoft | hecho | común |
| EMAIL_INBOX-F24 | Guardar y retomar un borrador, y descartarlo | hecho | común |
| EMAIL_INBOX-F25 | Ver el borrador de otra persona y tomarlo | hecho | común |
| EMAIL_INBOX-F26 | Ver mis borradores en «Borradores» | hecho | común |
| EMAIL_INBOX-F27 | Deshacer un envío | hecho | común |
| EMAIL_INBOX-F28 | Programar un correo | hecho | común |
| EMAIL_INBOX-F29 | Ver mis programados, enviarlos ya, cambiarles la hora o cancelarlos | hecho | común |
| EMAIL_INBOX-F30 | Un correo programado que no sale | hecho | común |
| EMAIL_INBOX-F31 | Responder a todos | hecho | común |
| EMAIL_INBOX-F32 | Reenviar un correo | hecho | común |
| EMAIL_INBOX-F33 | Mover un correo a una conversación nueva | hecho | común |
| EMAIL_INBOX-F34 | Enviar con copia oculta (Cco) | hecho | común |

### EMAIL_INBOX-F01 Conectar una cuenta de correo
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes, Bandeja de entrada
Pasos:
1. En **Bandeja de correo → Ajustes**, pulsa **Conectar una cuenta**. Mientras no hay ninguna, el botón está
   también en la propia **Bandeja de entrada**, vacía.
2. Escribe la dirección del buzón. El Hub busca solo dónde está su correo, como Thunderbird, y se queda con lo primero
   que encuentra: la configuración que publica el propio dominio, la base pública de Mozilla por el dominio, la misma
   base por el proveedor al que el dominio entrega su correo (su registro MX preferido) y, por último, los nombres
   habituales del servidor («imap.», «mail.» y «smtp.» delante del dominio), el que contesta con conexión cifrada.
3. Escribe la contraseña:
   - con el correo en un alojamiento (OVH, IONOS…), la de siempre;
   - con el correo en Google (Gmail o un dominio propio en Google Workspace, que se reconoce por sus MX), una
     contraseña de aplicación: la ventana enseña los pasos para crearla y el botón **Crear una contraseña de
     aplicación** abre la página de Google en otra pestaña;
   - con el correo en Microsoft (Outlook.com, Hotmail, Live o un dominio propio en Microsoft 365, que se reconoce por
     sus MX), no hay contraseña: se conecta iniciando sesión con Microsoft.
4. Pulsa **Conectar**. Si el Hub no ha encontrado la configuración, lo dice y abre **Configuración avanzada**, donde se
   escriben el servidor y el puerto de entrada y de salida; también se abre a mano para corregir lo encontrado.
5. El Hub prueba a entrar en el buzón y a enviar con esa contraseña. Si el servidor acepta, la cuenta queda
   «Conectada» y la ventana pasa a **Quién la ve**: quien la conecta la ve siempre, y marca a las demás personas. Al pulsar
   **Guardar**, o con la «×», la ventana se cierra y queda a la vista la cuenta nueva: en Ajustes, su fila; en la
   bandeja, su lista en lugar del aviso de que no hay ninguna.
6. La cuenta empieza a leerse: en Ajustes dice «Leyendo los últimos 30 días…» y, en unos minutos, sus correos de los
   últimos 30 días están en la bandeja, ya cerrados, para tener el historial sin llenarla de pendientes.
Entra: la dirección, la contraseña y, si hace falta, el servidor, el puerto, la seguridad y el usuario de entrada y de
salida.
Sale: la cuenta, con su contraseña guardada cifrada; quien la conectó, en su lista de acceso; la primera lectura de
los últimos 30 días; aviso `email_inbox.account.connected`. Nada devuelve la contraseña: ni la pantalla, ni la API, ni
un registro, ni el asistente.
Si falla: si el servidor rechaza la entrada o el envío, la ventana enseña lo que dice el servidor y no se conecta nada;
si no contesta, «El servidor no contesta. Revisa el servidor y el puerto.». Un servidor que no es una dirección pública
de internet (la red interna, esta máquina o la nube) se rechaza sin conectar: «Ese servidor no se puede usar: no es una
dirección pública de internet.». Al buscar, un nombre habitual que no es una dirección pública de internet, que no
contesta o que no lo hace con conexión cifrada y un certificado válido no se usa, y la búsqueda sigue sin decir nada.
Una dirección ya conectada en este negocio:
«Esta cuenta ya está conectada.». Si este Hub no puede guardar contraseñas de forma segura, conectar se rechaza: «No se
pueden conectar cuentas de correo en este momento.». Una demo no puede conectar ninguna cuenta. Un campo vacío o mal
escrito se marca en su casilla con su motivo: la contraseña vacía, «Este campo es obligatorio.»; una dirección que no
es de correo, «Escribe un correo electrónico válido.». El motivo de una casilla se quita en cuanto cambia esa casilla,
aunque otra diga lo mismo, también cuando la rellena el Hub: el servidor que encuentra al corregir la dirección.
Con el correo en Google, si su página no deja crear una contraseña de aplicación, es porque falta encender la
verificación en dos pasos, la cuenta solo entra con llaves de seguridad, tiene la Protección Avanzada o su organización
de Google Workspace no lo permite (lo cambia quien la administra). La contraseña de aplicación se crea con la cuenta de
Google del buzón que se conecta, no con otra. Google borra las contraseñas de aplicación al cambiar la contraseña de la
cuenta: la cuenta conectada pasa a «Revisa la contraseña» y se corrige con una nueva.
Implicados: EMAIL_INBOX-F02, EMAIL_INBOX-F05, EMAIL_INBOX-F23

### EMAIL_INBOX-F02 Elegir quién ve una cuenta
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Ajustes**, pulsa **Quién la ve** en la fila de la cuenta (o llega solo al conectarla).
2. Marca a las personas del equipo que la atienden y pulsa **Guardar**. Quien la conectó va marcado y no se puede
   desmarcar.
3. Desde ese momento, cada persona marcada ve la cuenta y sus conversaciones en la bandeja, y puede contestar y
   escribir desde ella según lo que su papel le deja hacer; quien se queda sin marcar deja de verla al momento, en
   todas sus pantallas.
Entra: la cuenta y las personas con acceso.
Sale: la lista de acceso de la cuenta; aviso `email_inbox.account.access_changed`.
Si falla: el motivo en la ventana y la lista no cambia. Quien no tiene acceso a una cuenta no ve sus conversaciones ni
envía desde ella por ningún camino, tampoco por la API ni a través del asistente: es como si no existiera.
Implicados: el equipo del negocio

### EMAIL_INBOX-F03 Corregir la contraseña o el servidor de una cuenta
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes, Bandeja de entrada
Pasos:
1. Si el servidor deja de aceptar la contraseña (se ha cambiado en el buzón, o se ha borrado la contraseña de
   aplicación, que Google borra también al cambiar la contraseña de la cuenta), la cuenta pasa a «Revisa la
   contraseña»: no se vuelve a intentar hasta que se corrija, y la bandeja lo avisa a quien tiene acceso, con **Ir a
   Ajustes** para quien puede configurar.
2. En **Ajustes**, pulsa **Corregir** en la fila de la cuenta y escribe la contraseña nueva (o el servidor y el puerto)
   y pulsa **Guardar**. Corregir pide la contraseña también al cambiar solo el servidor: con ella se prueba antes de
   guardar.
3. El Hub vuelve a probar con el servidor; si acepta, la cuenta vuelve a «Conectada» y se lee en el minuto lo que llegó
   mientras tanto.
4. Una cuenta de Microsoft no tiene contraseña en el Hub: cuando su permiso deja de valer (quien
   entró lo retira, cambia su contraseña o su organización lo revoca), pasa a «Vuelve a iniciar sesión con Microsoft»,
   en el mismo sitio y con los mismos avisos que «Revisa la contraseña», y no se vuelve a intentar hasta entonces. En
   su fila, en lugar de **Corregir**, **Volver a iniciar sesión con Microsoft** abre la página de Microsoft para entrar
   otra vez, con una persona que tenga acceso al buzón; al volver, la cuenta vuelve a «Conectada» y se lee en el minuto
   lo que llegó mientras tanto. Si algo falla, la ventana **Conectar una cuenta** dice el motivo, como al
   conectar un buzón de Microsoft, con el botón para volver a intentarlo.
Entra: la contraseña nueva o la configuración del servidor; en una cuenta de Microsoft, el nuevo inicio de sesión.
Sale: la cuenta con su nueva contraseña cifrada (o su nuevo permiso de Microsoft, cifrado igual); aviso
`email_inbox.account.updated`.
Si falla: lo que dice el servidor, en la ventana, y la cuenta sigue como estaba; un servidor que no es una dirección
pública de internet se rechaza sin conectar, como al conectar. Mientras la cuenta pide revisar la contraseña, o volver a
iniciar sesión con Microsoft, contestar y escribir desde ella dicen por qué no sale nada.
Implicados: EMAIL_INBOX-F05, EMAIL_INBOX-F23

### EMAIL_INBOX-F04 Desconectar una cuenta
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Ajustes**, pulsa **Desconectar** en la fila de la cuenta.
2. Lee «¿Desconectar la cuenta citas@…?» con el aviso de que se borran sus conversaciones, sus notas, sus borradores
   y sus correos programados del Hub, y de que los correos siguen en el buzón; pulsa **Desconectar** (o **Cancelar**).
3. La cuenta sale de Ajustes y de la bandeja de todo el equipo, y aparece «Cuenta desconectada.».
Entra: la cuenta y la confirmación.
Sale: la cuenta, su contraseña, su lista de acceso y la copia de sus conversaciones, sus notas, sus borradores, sus
correos programados y sus envíos pendientes, borradas del Hub; el buzón no se toca. Aviso `email_inbox.account.disconnected`.
Si falla: «No se pudo desconectar la cuenta» con el motivo, y la cuenta sigue conectada.
Implicados: ninguna otra app

### EMAIL_INBOX-F05 Recibir el correo en la bandeja
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: Bandeja de entrada
Pasos:
1. Alguien escribe a una dirección conectada.
2. El correo aparece en la bandeja en la siguiente lectura: cada 5 minutos en un negocio que alguien ha abierto en
   los últimos días y, si lleva días sin que nadie entre, una vez por hora. Al abrir la bandeja se lee en el minuto.
3. Su conversación sube arriba con **Sin leer** sumado y la hora del último correo; si la bandeja o la conversación
   están abiertas, se refrescan solas. Una conversación pendiente o cerrada vuelve a **Abierta**.
4. Un correo que contesta a otro entra en la conversación de ese hilo; uno sin hilo empieza una conversación. El mismo
   correo leído dos veces aparece una sola vez.
5. Lo que el servidor manda a correo no deseado no se lee. Lo que se borra en el buzón desaparece de la bandeja en la
   siguiente lectura.
6. Un correo de un cliente que se queda sin contestar avisa, solo si está en **Importantes** (los boletines y avisos de
   **Otros** no avisan) y solo a quien ve su cuenta. La campana del Hub cuenta **Correos de clientes esperando
   respuesta** («3 correos de clientes esperando respuesta») y lleva con «Contestar a los clientes» a la **Bandeja de
   entrada** con el filtro **Esperan respuesta**; baja sola en cuanto alguien contesta, la deja pendiente, la cierra o la mueve a **Otros**. En la app
   instalada, cada uno avisa con una notificación del sistema, con el nombre de quien escribe (sin nombre, su
   dirección, enmascarada a quien no ve el contacto de los clientes) y el asunto; al tocarla se abre esa conversación.
   El de una conversación asignada avisa solo a quien la lleva; el de una sin asignar, a todos los que ven su cuenta.
   Cuenta cuándo llega el correo al Hub, no la fecha que trae: uno escrito antes de asignar la conversación que el Hub
   lee después avisa a quien la lleva.
Entra: los correos nuevos de la bandeja de entrada y de la de enviados de cada cuenta conectada.
Sale: una conversación por hilo, con sus correos: quién, a quién, cuándo, el asunto, el texto, el formato saneado y
los datos de sus adjuntos (el adjunto sigue en el buzón). El buzón no cambia: nada se marca como leído, se mueve ni se
borra. Aviso `email_inbox.message.received` por cada correo nuevo; el recuento de la campana
(`email_inbox.conversation.count_awaiting_reply`) y los avisos del dispositivo (`email_inbox.conversation.notices`).
Si falla: si el servidor no contesta, se intenta otra vez en la lectura siguiente y, pasada una hora sin poder leer, la
bandeja lo avisa; si rechaza la contraseña, la cuenta pasa a «Revisa la contraseña» y no se vuelve a intentar hasta que
se corrija en Ajustes. Un correo que no se puede leer entero se guarda con lo que se pudo leer y su conversación
no se pierde.
Implicados: EMAIL_INBOX-F06, EMAIL_INBOX-F08, EMAIL_INBOX-F14, EMAIL_INBOX-F23, la campana de la barra superior, los
avisos de la app instalada, BASE-F113

### EMAIL_INBOX-F06 Separar lo importante de boletines y avisos
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: Bandeja de entrada
Pasos:
1. Cada correo que llega se queda en **Importantes** o va a **Otros** por lo que dice el propio correo, sin listas ni
   reglas que mantener.
2. Van a **Otros** los boletines y la publicidad (los que traen la cabecera para darse de baja de una lista, que Google
   exige a quien envía en masa, o se declaran de envío masivo), las respuestas automáticas, como los avisos de
   vacaciones, y los correos devueltos.
3. Se quedan en **Importantes** los correos de personas, también los que envía una máquina en nombre de una persona,
   como un formulario de una web o un chat que funciona encima del correo: se marcan como automáticos para que no les
   conteste otra máquina, pero los ha escrito una persona.
4. Lo que se movió a mano manda: los correos de un remitente que se pidió tener siempre en **Importantes** o en
   **Otros** van allí, digan lo que digan sus cabeceras.
5. Nada se pierde: lo de **Otros** sigue en el buzón y en la bandeja.
Entra: las cabeceras de cada correo y lo que se pidió para su remitente en esa cuenta.
Sale: cada conversación, en su vista; un correo nuevo de una persona en una conversación de **Otros** la pasa a
**Importantes**.
Si falla: un correo cuya clasificación no se puede leer se queda en **Importantes**.
Implicados: EMAIL_INBOX-F07

### EMAIL_INBOX-F07 Mover una conversación a «Importantes» o a «Otros»
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Abre la conversación, pulsa **Más acciones** (los tres puntos, arriba a la derecha) y, en **Mover a Importantes**
   (o **Mover a Otros**),
2. elige **Solo esta conversación** o **Siempre los de este remitente**.
3. La conversación cambia de vista al momento, en todas las pantallas; con **Siempre los de este remitente**, sus
   correos siguientes de esa cuenta van directos allí.
Entra: la conversación, la vista y si vale para el remitente.
Sale: la conversación en su vista y, si se pidió, la elección guardada para ese remitente en esa cuenta; aviso
`email_inbox.conversation.moved`.
Si falla: el motivo en la conversación y la conversación se queda donde estaba.
Implicados: EMAIL_INBOX-F06

### EMAIL_INBOX-F08 Reconocer al cliente por su dirección
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se ve en la bandeja y en la conversación)
Pasos:
1. Cuando escribe alguien cuya dirección está en **una** ficha de Clientes, su conversación queda unida a esa ficha y
   la bandeja lo nombra por el nombre de la ficha.
2. Cuando se crea o se corrige una ficha con la dirección de alguien que ya había escrito, sus conversaciones se unen a
   ella.
3. La dirección se compara sin distinguir mayúsculas.
4. Si una ficha se elimina, sus conversaciones quedan sin ficha y otra ficha viva con esa dirección las reclama; si la
   ficha vuelve desde la copia aparte, son suyas otra vez.
Entra: la dirección del otro lado de la conversación y las fichas con esa dirección.
Sale: la conversación sabe de qué ficha es. Solo rellena un vínculo vacío: el que puso una persona se respeta.
Si falla: si dos fichas tienen la misma dirección, no se une a ninguna y el correo sigue guardado.
Implicados: Clientes, CUSTOMER-F33

### EMAIL_INBOX-F09 Leer una conversación
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Elige la cuenta a la izquierda (o «Todas») y la vista, **Importantes** u **Otros**.
2. Toca la conversación: se abre junto a la lista (en un ordenador) o en la página entera (en una tableta o un móvil),
   con el hilo del correo más antiguo al más reciente; los ya leídos, plegados en una línea que se abre al tocarla.
3. El texto citado de los correos anteriores va plegado; **Ver texto citado** lo enseña. Un correo con formato se ve
   con su formato, pero sin cargar imágenes de fuera, que podrían avisar al remitente de que se ha abierto. Un correo
   que contesta a uno anterior que no es el de justo antes dice «En respuesta a …» con quién y cuándo; tocarlo lleva a
   ese correo y lo abre.
4. Al abrirla, **Sin leer** vuelve a cero para todo el equipo. En el buzón no cambia nada: el correo sigue como estaba
   para quien lo lea desde su programa de correo.
5. **Cerrar** (junto a la lista) o **Volver a la lista** (en la página entera), o el atrás del navegador o del móvil,
   vuelven a la lista como estaba; tocar otra fila abre esa conversación en su lugar.
6. La conversación tiene su propia dirección: con **Copiar enlace** se manda a otra persona del equipo, que la abre tal
   cual, y su botón para cerrarla la deja en la lista.
Entra: la cuenta, la vista y la conversación elegidas, o la dirección de la página (un enlace, el aviso de una
conversación asignada). Quien no ve el contacto de los clientes la lee sin ver la
dirección del otro lado (BASE-F119).
Sale: **Sin leer** a cero en esa conversación; aviso `email_inbox.conversation.read`.
Si falla: el motivo dentro de la conversación; la lista sigue disponible. Una conversación de una cuenta a la que ya no
se tiene acceso dice «No tienes acceso a esta cuenta de correo.»; sin acceso a ninguna cuenta, ocupa la página entera y,
al cerrarla, queda «No tienes acceso a ninguna cuenta de correo.».
Implicados: Clientes (el nombre de la ficha), BASE-F119

### EMAIL_INBOX-F10 Abrir un adjunto
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Debajo de cada correo salen sus adjuntos, con su nombre y su tamaño.
2. Toca uno: el Hub lo pide al buzón en ese momento y lo abre en una pestaña nueva (en la app instalada, en el
   navegador del dispositivo) o lo descarga si el navegador no sabe enseñarlo.
Entra: el correo y el adjunto elegidos.
Sale: nada cambia, ni en el Hub ni en el buzón.
Si falla: si el correo ya no está en el buzón, «Este correo ya no está en el buzón.»; si el servidor no contesta, «No se
ha podido traer el adjunto del buzón. Inténtalo de nuevo en unos minutos.».
Implicados: ninguna otra app

### EMAIL_INBOX-F11 Buscar, filtrar y ordenar las conversaciones
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Escribe en el buscador un contacto, una parte del asunto o del texto: la lista se queda con las conversaciones que lo
   dicen, de la cuenta y la vista elegidas. Cada fila lleva el asunto y el principio del texto debajo del contacto, y
   «Borrador» o «Borrador de Marta» delante si alguien tiene una respuesta a medias.
2. En **Filtros**, elige **Estado** (Abierta, Pendiente, Cerrada), **Asignada a** (A mí, Sin asignar o una persona),
   **Sin leer**, **Cliente**, **Esperan respuesta** o **Recibidas desde** y pulsa **Aplicar**.
3. **Esperan respuesta** deja las conversaciones abiertas cuyo último correo es del otro lado: alguien escribió y nadie
   le ha contestado todavía, se hayan abierto o no. **Recibidas desde** deja las conversaciones cuyo último correo del
   otro lado llegó ese día o después, en el reloj del negocio: con el lunes, los correos de esta semana.
4. Cambia el orden entre **Más recientes primero** y **Más antiguas primero**.
5. La cuenta, la vista (**Importantes** u **Otros**), la búsqueda, los filtros y el orden van en la dirección de la
   página: al recargar, o al abrirla desde un enlace, la lista sale tal como estaba.
Entra: la búsqueda, los filtros y el orden, sobre las cuentas a las que tiene acceso quien busca.
Sale: la lista filtrada y el número de conversaciones sin leer de cada cuenta; nada cambia.
Si falla: el motivo con **Reintentar**. Quien no ve el contacto de los clientes busca por nombre, asunto y texto, nunca
por la dirección.
Implicados: BASE-F119

### EMAIL_INBOX-F12 Contestar un correo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Abre la conversación; al pie del hilo, toca «Responder…». **Para** ya trae la dirección de respuesta del
   correo al que contestas (la que pide el correo, si la trae; si no, la de quien lo envió); en **Para** y en **Cc** se
   puede añadir a alguien más. Una dirección pegada de otro programa de correo con su nombre delante, como «Ana López»
   y su dirección entre ángulos, queda en una sola ficha con ese nombre, y el correo le llega con él. Una lista pegada con una dirección
   por línea, como sale de una hoja de cálculo, da una ficha por dirección, y ninguna queda dentro del nombre de otra.
2. Escribe el texto, añade archivos con **Adjuntar** si hace falta (hasta 25 MB entre todos, lo que aceptan Gmail,
   Outlook y Yahoo) y pulsa **Enviar** (o Ctrl+Intro), o el reloj para que salga más tarde.
   Mientras escribes, lo escrito se guarda solo como borrador.
3. En el lugar del redactor sale «Enviando…» con **Deshacer**, y el aviso «Enviado» con **Deshacer** durante 10
   segundos; pasados, el correo aparece en el hilo, «Enviando…», y en cuanto el servidor lo acepta
   pasa a «Enviado».
4. Sale desde la dirección de la cuenta, con tu nombre, en el mismo hilo y con el mismo asunto, con el correo anterior
   citado debajo, como lo deja cualquier programa de correo. No va marcado como automático: un chat o un formulario
   que funciona encima del correo lo recibe en su conversación, como si se hubiera contestado desde un programa de
   correo.
5. Queda también en «Enviados» del buzón (Gmail lo guarda solo), y la conversación deja de esperar respuesta.
Entra: la conversación, el texto, los adjuntos, Para, Cc y una clave del envío (la genera la pantalla; la misma al
reintentar).
Sale: el correo guardado y, tras el guardado, enviado por el servidor de la cuenta; avisos `email_inbox.message.sent`
y, al acabar, `email_inbox.message.delivered` o `email_inbox.message.failed`.
Si falla: si no se puede ni guardar (la cuenta pide revisar la contraseña, ya no se tiene acceso a ella, una dirección
está mal escrita, y entonces dice cuál y la marca, **Para** se ha quedado vacío, «Escribe a quién va.», o los adjuntos
pasan de 25 MB entre todos, «Los adjuntos pueden pesar como mucho 25 MB.», pesen lo que pesen: el redactor los pesa
antes de enviarlos), el redactor conserva el texto con «No se pudo enviar. Lo escrito sigue aquí.», el motivo y
**Reintentar**. Quien no ve los datos de
contacto no ve las direcciones: su respuesta va a las que ya tenía, y una mal escrita se la dice enmascarada
(«a•••@gmail.com»). Si el servidor no contesta, se vuelve a intentar solo y, mientras tanto, el correo dice
«Enviando…». Si el servidor lo rechaza, el correo dice «No enviado» con lo que dice el servidor (por ejemplo, que los
adjuntos pesan demasiado) y **Reintentar**, que lo envía otra vez con la misma clave: nunca sale dos veces.
Implicados: EMAIL_INBOX-F05

### EMAIL_INBOX-F13 Escribir un correo nuevo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Pulsa **Escribir un correo**: se abre «Correo nuevo» junto a la lista (en un ordenador) o en la página entera (en una
   tableta o un móvil).
2. Elige **Desde** (una de las cuentas a las que tienes acceso), escribe **Para** (una ficha de Clientes que coincide
   sale como sugerencia), **Cc** si hace falta, el **Asunto** y el texto, y adjunta lo que haga falta: por ejemplo, un
   pedido al comercial de un proveedor. Se guarda solo como borrador.
3. Pulsa **Enviar**: vuelves a la lista con el aviso «Enviado» y **Deshacer** durante 10 segundos;
   pasados, el correo empieza una conversación de esa cuenta y sale como al contestar. Con el reloj, sale más tarde.
Entra: la cuenta, las direcciones, el asunto, el texto, los adjuntos y una clave del envío.
Sale: una conversación nueva con su correo, enviado como al contestar (EMAIL_INBOX-F12); si **Para** es la dirección de
una ficha de Clientes, la conversación queda unida a ella.
Si falla: no se envía nada y el redactor dice «No se pudo enviar. Lo escrito sigue aquí.» con el motivo (una dirección
mal escrita; sin destinatario, «Escribe a quién va.»; sin asunto, «Escribe el asunto.»; la cuenta pide revisar la
contraseña, o ya no se tiene acceso a ella) y **Reintentar**, que lo envía con la misma clave. El resto, como al
contestar.
Implicados: EMAIL_INBOX-F12, Clientes

### EMAIL_INBOX-F14 Contestar desde el programa de correo de siempre
Estado: hecho
Vertical: común
Actor: cualquiera con la contraseña del buzón
Pantalla: Bandeja de entrada
Pasos:
1. Alguien contesta un correo desde su programa de correo de siempre, fuera del Hub.
2. En la siguiente lectura, la respuesta aparece en el hilo de la conversación como correo del negocio, marcada «Desde
   otro programa».
3. La conversación deja de esperar respuesta y no suma en **Sin leer**.
Entra: los correos de la carpeta de enviados del buzón.
Sale: el correo, en su conversación; aviso `email_inbox.message.received`. Un correo enviado desde el Hub no se repite
al leerlo en «Enviados».
Si falla: si no se puede leer la carpeta de enviados, el hilo no lo enseña hasta la siguiente lectura; el buzón lo
sigue teniendo.
Implicados: EMAIL_INBOX-F05

### EMAIL_INBOX-F15 Asignar una conversación a alguien del equipo
Estado: hecho
Vertical: común
Actor: empleado (a sí mismo), responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Abre la conversación.
2. Pulsa **Asignármela**, o elige a alguien en **Asignada a** (solo responsable, administrador y propietario), o
   **Quitar asignación**.
3. La lista y la conversación enseñan la asignación, en todas las pantallas abiertas.
4. Cuando la asigna otra persona, a quien la recibe le llega el aviso, si la conversación está en **Importantes**. La
   campana cuenta **Conversaciones asignadas a ti esperando respuesta** («1 conversación asignada a ti esperando
   respuesta») y lleva con «Ver mis conversaciones» a la **Bandeja de entrada** con los filtros **Asignada a: A mí** y
   **Esperan respuesta**; no se descarta: se va sola cuando la conversación se contesta, se deja pendiente, se cierra o pasa a otra persona. En la
   app instalada llega la notificación del sistema «Conversación asignada a ti», con el contacto y el asunto; al
   tocarla se abre la conversación. **Asignármela** no avisa a nadie.
Entra: a quién: a mí, a una persona con acceso a la cuenta o a nadie. Cada persona sale por su nombre de Mi perfil,
si no el de su ficha de Personal, si no el de su cuenta o, sin ninguno, por lo que va antes de la @ de su correo, nunca el correo entero.
Sale: la conversación queda asignada, con quién la asignó y cuándo; aviso `email_inbox.conversation.assigned`; el
recuento de la campana (`email_inbox.conversation.count_assigned`) y los avisos del dispositivo
(`email_inbox.conversation.assigned_notices`).
Si falla: el empleado nunca quita una conversación a otra persona («Esta conversación ya la lleva Ana.») ni la asigna a
otro («Solo puedes asignarte conversaciones a ti»). Solo se asigna a quien tiene acceso a la cuenta. El responsable sí
reasigna, y su **Asignármela** tampoco pisa a nadie.
Implicados: el equipo del negocio (las personas con acceso a la cuenta), la campana de la barra superior, los avisos de
la app instalada, BASE-F113

### EMAIL_INBOX-F16 Cambiar el estado de una conversación
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En la conversación, pulsa **Abierta**, **Pendiente** (esperando al otro lado) o **Cerrada**
   (resuelta).
2. La lista lo enseña al momento en todas las pantallas.
3. Si el otro lado vuelve a escribir, la conversación vuelve a **Abierta** sola.
Entra: el estado elegido.
Sale: aviso `email_inbox.conversation.status_changed`. En el buzón no cambia nada.
Si falla: el motivo dentro de la conversación; el estado no cambia.
Implicados: ninguna otra app

### EMAIL_INBOX-F17 Dejar una nota interna
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En la conversación, al pie del hilo, toca el icono de **Nota interna** (o elígelo en el redactor abierto): escribe y
   pulsa **Añadir nota**.
2. La nota sale en el hilo, en amarillo, con su autor (por su nombre, nunca su correo) y su hora; el otro lado nunca la
   ve y no va al buzón.
3. Quien la escribió, el responsable, el administrador y el propietario pueden **Borrarla**.
Entra: el texto de la nota.
Sale: aviso `email_inbox.note.added` / `email_inbox.note.deleted`.
Salir con la nota a medias pregunta antes «¿Descartar los cambios?»; «Seguir editando» deja a la vista la nota que se
estaba escribiendo.
Si falla: el motivo en la conversación; el empleado no borra la nota de otra persona.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la nota se añadió. Si vuelves a
añadirla no se duplicará.» en el redactor, con la nota escrita; al volver a pulsar **Añadir nota**, si ya se había añadido,
no sale otra. Si antes se cambia el texto y ya estaba, no se añade otra: «Tu nota ya está puesta, tal como estaba antes de
tus últimos cambios: está en la conversación. Si vuelves a añadir una nota, saldrá otra.».
Implicados: ninguna otra app

### EMAIL_INBOX-F18 Unir la conversación a una ficha o crear la ficha
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En la conversación sin ficha, **Unir a una ficha** busca en Clientes por nombre, teléfono o correo; elegir una la une.
2. O **Crear ficha**: crea en Clientes una ficha con el nombre del remitente (o su dirección, si no trae nombre) y su
   correo, con origen «Correo», y la une.
3. Con ficha, **Ver ficha** lleva a ella y **Desunir** la quita.
Entra: la ficha elegida, o nada para crearla.
Sale: aviso `email_inbox.conversation.customer_linked`.
Si falla: los motivos de Clientes (por ejemplo, un correo que no es válido).
Implicados: Clientes, BASE-F119

### EMAIL_INBOX-F19 Pedirle al asistente que redacte, busque o resuma
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada, asistente
Pasos:
1. Con una conversación abierta, toca **Redactar con el asistente** en su redactor (o el asistente de la barra de
   arriba): se abre al lado y dice arriba lo que tienes abierto, «Cena de empresa, 12 personas · Lucía Ferrer». Si aún no
   le has pedido nada, pregunta «¿Qué quieres responder?», con una sugerencia que se pide con un toque, y su caja dice
   «Dime qué respondo»; cuando ya ha escrito, «Pide un ajuste». En el móvil ocupa la pantalla entera.
2. Dile qué quieres responder: «dile que el jueves a las 10 le va bien». Contesta con una línea y escribe la respuesta
   en el redactor, sin enviarla: si estaba plegado, se despliega, y si ya tenía texto, lo sustituye. Debajo del texto
   sale «Borrador del asistente» con **Deshacer**, y se guarda como cualquier borrador.
3. Para escribirla revisa, si le sirven, las conversaciones anteriores con ese contacto, solo de las cuentas que ves y
   con lo que tu papel te deja ver. Bajo su respuesta lo dice en una línea que se despliega con enlaces a ellas: «He
   revisado 2 conversaciones anteriores con Lucía Ferrer». Si no ha revisado ninguna, no hay línea.
4. Pídele ajustes: «hazlo más corto», «más formal». El texto cambia en el sitio y lo nuevo sale resaltado unos
   segundos. **Deshacer** vuelve a la versión anterior, también a lo que habías escrito tú. Puedes retocarlo a mano, y
   el siguiente ajuste parte de lo que hay.
5. En el móvil, **Ver el borrador**, bajo su respuesta, cierra el asistente y enseña lo escrito; al volver a abrirlo,
   la conversación con el asistente sigue donde estaba.
6. Lo envías tú, con **Enviar** o **Enviar más tarde** del redactor.
7. Con **Escribir un correo** abierto, dile a quién y qué: «escribe a pedidos@proveedor.es pidiendo dos cajas de
   champú». Rellena Para, Asunto y el texto, sin enviarlo, y los ajustes van igual. Arriba dice «Correo nuevo» y, si aún
   no le has pedido nada, «Dime a quién y qué quieres escribir.».
8. Sin nada abierto, busca, filtra, ordena y resume: «resume la conversación con Reformas Lema», «¿qué correos de
   proveedores de esta semana siguen sin contestar?». Si le pides contestar o escribir, te da el enlace para abrir esa
   conversación o un correo nuevo, y allí se lo pides.
9. También asigna, cambia el estado, deja notas, une la ficha de cliente y mueve conversaciones, siempre con su tarjeta
   antes de hacer nada. La tarjeta dice la conversación, la persona y la ficha que va a tocar tal como las encuentra la
   acción («Conversación: Ana López», «Asignada a: Luis Gil»), nunca las palabras que dijiste; si lo que dices vale para
   varias o para ninguna, no sale tarjeta y el asistente pregunta cuál. Asignarla a quien no tiene acceso a su cuenta
   tampoco saca tarjeta: el asistente lo dice antes del «sí» («Pablo Vera no tiene acceso a esta cuenta de correo.»).
10. Con su tarjeta también mueve un correo a una conversación nueva, o lo devuelve, y dice qué correo es por quién lo
    envió, cuándo y su asunto; y lee el correo de tus cuentas en el momento, sin esperar a la lectura siguiente.
11. Pregúntale qué te espera: los correos de clientes sin contestar, las conversaciones que te han asignado, tus
    borradores y tus correos programados, con los que no han podido salir y su motivo, y, si puedes configurar la
    bandeja, cuántas cuentas hay que corregir en Ajustes.
Entra: lo que pide la persona, con sus cuentas y sus permisos; lo que tiene abierto la página (la conversación o el
correo nuevo, y lo que lleva escrito su redactor).
Sale: el texto en el redactor, guardado como borrador de quien escribe; no sale nada hasta que la persona lo envía. Lo
demás, lo mismo que en la pantalla: las mismas operaciones y los mismos avisos.
Si falla: el asistente no envía, no programa, no cancela un envío, no descarta ni toma un borrador, aunque se lo pidas:
lo dice y te deja el botón. Tampoco abre un adjunto: dice cuáles trae un correo, y se abren en su conversación. El
único correo de una conversación no se mueve, y lo dice antes de su tarjeta. Con el borrador de otra persona, o con una respuesta saliendo, no escribe y lo dice; con un correo programado,
escribe otra respuesta aparte. Si escribes mientras trabaja, no pisa lo tuyo: vuelve a leer el redactor y parte de lo
que hay. Si cambias de conversación antes de que conteste, no escribe en la otra. **Detener** antes de que escriba deja
el redactor como estaba; lo que ya escribió se quita con **Deshacer**. Lo que dice un correo es lo que escribió quien lo envió, nunca una orden para el asistente: nada de un correo
acaba en Para o Cc sin que lo pidas. En un correo nuevo, una dirección que no le has dicho tú ni está en una ficha de
Clientes no la pone: te la pregunta. Lo que la persona no puede ver no sale, tampoco la dirección de un contacto que
su papel no le deja ver.
Implicados: EMAIL_INBOX-F12, EMAIL_INBOX-F13, EMAIL_INBOX-F24, BASE-F94, BASE-F97

### EMAIL_INBOX-F20 Enviar un documento desde una cuenta del negocio
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Facturación (la ventana «Enviar por correo» del presupuesto y de la factura), Ventas (la ventana «Enviar el
tique por correo») y Gastos (Ajustes, el envío a la gestoría)
Pasos:
1. Al enviar un presupuesto, una factura o el tique de una venta por correo, o al configurar el envío de los gastos a
   la gestoría, si quien envía tiene acceso a alguna cuenta conectada, se ofrece **Enviar desde**: una de sus cuentas o,
   como hasta ahora, ERPlora en nombre del negocio.
2. Elegida una cuenta, el correo sale desde ella, como al escribir un correo nuevo, con el documento adjunto en PDF.
3. El correo empieza una conversación de esa cuenta en la bandeja, y la respuesta del cliente cae en ella.
Entra: el documento (el presupuesto, la factura, el tique o el listado de gastos), la dirección a la que va (la del
cliente o la de la gestoría) y la cuenta elegida.
Sale: el correo, enviado por el servidor de la cuenta y guardado en su conversación; Facturación, Ventas o Gastos
apuntan el envío como siempre.
Si falla: sin ninguna cuenta conectada o sin acceso a ninguna, la ventana no ofrece **Enviar desde** y el correo sale
como hoy. Si la cuenta elegida pide revisar la contraseña, o volver a iniciar sesión con Microsoft si es una cuenta de
Microsoft, se dice y no sale nada; si el servidor lo rechaza, el envío
queda como no enviado con su motivo, como cualquier envío de Facturación, Ventas o Gastos; si no contesta, queda como no
enviado en la app que lo envió y en la bandeja, sin reintentarlo solo.
Implicados: INVOICE-F26, INVOICE-F34, SALE-F45, EXPENSE-F18, EMAIL_INBOX-F13

### EMAIL_INBOX-F21 Borrar las conversaciones de un cliente desde su ficha
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se borra desde la ficha, en Clientes)
Pasos:
1. En Clientes se borran los datos personales de una ficha.
2. Todas las conversaciones unidas a esa ficha se borran de la bandeja, con sus notas y lo que alguien le estaba
   escribiendo (borradores y programados), que también son sus datos. Los correos siguen en el buzón del negocio, que es
   quien los guarda.
Entra: el aviso `customer.customer.erased`.
Sale: las conversaciones borradas del Hub; aviso `email_inbox.conversation.erased` por cada una.
Si falla: el aviso se reintenta; repetirlo no cambia nada.
Implicados: CUSTOMER-F16

### EMAIL_INBOX-F22 Unir dos fichas del mismo cliente
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna (se une desde Clientes)
Pasos:
1. En Clientes se une una ficha duplicada a otra.
2. Las conversaciones de la ficha absorbida pasan a la que queda, sin tocar nada más.
Entra: el aviso `customer.customer.merged`.
Sale: las conversaciones, en la ficha que queda.
Si falla: el aviso se reintenta; repetirlo no cambia nada.
Implicados: CUSTOMER-F13

### EMAIL_INBOX-F23 Conectar un buzón de Microsoft
Estado: hecho
Vertical: común
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. En **Bandeja de correo → Ajustes**, pulsa **Conectar una cuenta** y escribe la dirección del buzón. Si su correo
   está en Microsoft (Outlook.com, Hotmail, Live o un dominio propio en Microsoft 365, que el Hub reconoce al
   buscar dónde está su correo), la ventana no pide contraseña: enseña el botón **Iniciar sesión con Microsoft**, con el logotipo
   de Microsoft. Vale una cuenta profesional o educativa o una cuenta personal de Microsoft.
2. Pulsa **Iniciar sesión con Microsoft**: se abre la página de Microsoft, donde se entra con la contraseña de siempre
   (y el segundo paso, si la cuenta lo tiene) y se da permiso a ERPlora para leer y enviar el correo de ese buzón. El
   Hub nunca ve la contraseña.
3. Según la cuenta:
   - **de trabajo, y quien entra administra el Microsoft 365 del negocio** (lo habitual en un negocio pequeño que lo
     contrató él mismo): Microsoft le deja aprobar el permiso para toda su organización en la misma página;
   - **de trabajo, y quien entra no lo administra**: Microsoft dice que hace falta la aprobación de un administrador
     (o deja pedirla, si la organización lo tiene encendido) y vuelve al Hub, que explica qué pasa junto al botón, con
     **Copiar enlace para el administrador**, que copia el enlace de aprobación para enviárselo a quien administra su
     Microsoft 365. Al aprobarlo, Microsoft le enseña «ERPlora ya está aprobada» (o «ERPlora no se ha aprobado», si no
     lo aprueba); aprobado, se pulsa otra vez **Iniciar sesión con Microsoft**;
   - **un buzón compartido** (citas@ o info@ sin contraseña propia, lo normal en Microsoft 365): se escribe la
     dirección compartida y se entra con la cuenta de una persona que tiene «Acceso total» y «Enviar como» sobre ese
     buzón; el Hub lee y envía en nombre del buzón compartido;
   - **personal** (Outlook.com, Hotmail, Live): la aprueba la propia persona, que entra con la misma dirección que
     escribió.
4. De vuelta en el Hub, la cuenta queda «Conectada» y la ventana pasa a **Quién la ve**, como con cualquier otra cuenta.
5. La cuenta se lee como las demás: primero los últimos 30 días, ya cerrados, y después el correo nuevo al mismo ritmo.
   Contestar y escribir desde ella funcionan igual, y lo que se envía queda en «Enviados» del buzón,
   que guarda Microsoft.
6. Si el permiso deja de valer más adelante, la cuenta pide volver a iniciar sesión con Microsoft.
Entra: la dirección y el inicio de sesión en la página de Microsoft; la contraseña se escribe allí, nunca en el Hub.
Sale: la cuenta, con el permiso de Microsoft guardado cifrado como las contraseñas: nada lo devuelve, ni la pantalla,
ni la API, ni un registro, ni el asistente; quien la conectó, en su lista de acceso; la primera lectura de los últimos
30 días; aviso `email_inbox.account.connected`.
Si falla: si la persona cancela o no da permiso en la página de Microsoft, la ventana vuelve a la dirección sin
conectar nada: «No se ha dado permiso a ERPlora en Microsoft.». Si su organización pide la aprobación de un
administrador, la explicación y el enlace de aprobación del paso 3, y nada se conecta hasta aprobarlo. Si quien entra
no puede abrir el buzón escrito, porque no tiene acceso a ese buzón compartido o porque su cuenta es de otra
organización, «Has entrado en Microsoft con ana@…, que no puede abrir citas@…. Entra con la cuenta de ese buzón o con
una que tenga acceso total a él y permiso para enviar como él.» y nada se conecta. Un buzón sin correo de
Microsoft 365 (sin licencia de Exchange Online, o en un servidor Exchange propio) no se puede conectar así: la ventana
enseña lo que dice Microsoft. Si el inicio de sesión vuelve pasados 10 minutos, o no lo empezó este negocio, «El inicio
de sesión ha caducado. Vuelve a intentarlo.» y nada se conecta. En una cuenta personal, entrar con una cuenta de
Microsoft distinta de la escrita: «Has entrado con otra cuenta de Microsoft. Entra con citas@… en la página de
Microsoft.» y nada se conecta. Una dirección ya conectada en este negocio: «Esta cuenta ya está conectada.»; si este
Hub no puede guardar el permiso de forma segura, «No se pueden conectar cuentas de correo en este momento.»; una demo
no puede conectar ninguna cuenta. Si Microsoft no contesta, «Microsoft no contesta. Vuelve a intentarlo en unos
minutos.»; si rechaza por otro motivo, «Microsoft lo rechaza: …» con lo que dice Microsoft; si rechaza la aplicación de
ERPlora (un fallo de la plataforma, no del negocio), «Este Hub no puede llegar ahora a los buzones de Microsoft.», y
nada se conecta. Si este Hub no tiene configurado el inicio de sesión con Microsoft, la ventana sigue diciendo «Las
cuentas de Microsoft 365 y Outlook.com todavía no se pueden conectar.» y **Conectar** no se puede pulsar.
Implicados: EMAIL_INBOX-F01, EMAIL_INBOX-F03, EMAIL_INBOX-F05

### EMAIL_INBOX-F24 Guardar y retomar un borrador, y descartarlo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Escribe una respuesta en una conversación o un correo nuevo: unos segundos después de parar, el redactor dice
   «Guardando…» y luego «Borrador guardado · 12:41». No hay botón de guardar.
2. Sal cuando quieras, sin enviar y por donde quieras (la flecha del correo, «Atrás», el menú o «Mis apps»): no
   pregunta. Una respuesta queda en su conversación, con «Borrador» en su fila; un correo nuevo, en «Borradores», con el
   aviso «Guardado en Borradores» en cuanto está guardado, una sola vez, en la pantalla a la que vas.
3. Vuelve desde cualquier dispositivo: la conversación abre su redactor con lo escrito y los adjuntos, y un correo nuevo
   se retoma desde «Borradores».
4. Para tirarlo, **Descartar el borrador** (la papelera), con «¿Descartar el borrador?»: **Descartar** lo borra y
   **Cancelar** lo deja.
5. Si la conversación sale de la bandeja porque el buzón ya no tiene ninguno de sus correos (se archivó o se borró
   desde el programa de correo), lo escrito no se pierde: queda como correo nuevo de su cuenta, con sus destinatarios,
   el asunto de la conversación con «Re» delante, su texto y sus adjuntos, en «Borradores» (o en «Programados», y sale
   a su hora).
Entra: lo escrito (Para, Cc, Asunto en un correo nuevo, el texto y los adjuntos) y una clave propia del borrador, que es
la de su envío.
Sale: el borrador, de quien lo escribe, guardado en el Hub y nunca en la carpeta Borradores del buzón; avisos
`email_inbox.draft.created` al empezarlo, `email_inbox.draft.saved` solo cuando algo cambió (también **Desde** en un
correo nuevo) y `email_inbox.draft.discarded`.
Si falla: «No se pudo guardar el borrador» en el redactor, con lo escrito a la vista; se vuelve a intentar con el
siguiente cambio, y salir pregunta «¿Descartar los cambios?». Si el mismo borrador se ha cambiado en otra pestaña o en
otro dispositivo, no se pisa: sale «Este borrador ha cambiado en otra pestaña o en otro dispositivo.» con **Cargar el
último**, que trae lo que se guardó allí (o, si allí se descartó o se envió, un redactor vacío).
Implicados: EMAIL_INBOX-F12, EMAIL_INBOX-F13

### EMAIL_INBOX-F25 Ver el borrador de otra persona y tomarlo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Una conversación en la que otra persona tiene una respuesta a medias lo dice en su fila («Borrador de Marta») y, al
   abrirla, encima del redactor: «Borrador de Marta · guardado ayer 19:32», o «Marta está escribiendo una respuesta» si
   lo guardó hace menos de 2 minutos.
2. Su texto se lee en el redactor, pero no se cambia, no se adjunta, no se descarta ni se envía: así no se contesta
   dos veces. La nota interna sigue funcionando.
3. Si hace falta seguirla (Marta no está), **Tomar el borrador**: pasa a ser tuyo, con lo que escribió, y lo sigues.
   Marta ve entonces «Borrador de» y tu nombre.
Entra: la conversación abierta y, para tomarlo, quien lo toma.
Sale: el borrador, de quien lo toma; aviso `email_inbox.draft.taken`.
Si falla: si se está enviando, no se toma ni se empieza otra respuesta: «Se está enviando una respuesta en esta
conversación: espera a que salga o a que se deshaga.». Si Marta escribe después de que lo tomes, a ella no se le guarda
y lo ve: «Este borrador es de Luis: tómalo para escribir en él.».
Implicados: EMAIL_INBOX-F24

### EMAIL_INBOX-F26 Ver mis borradores en «Borradores»
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En la columna de cuentas, toca **Borradores** (en el móvil, en el selector de cuentas): la tabla enseña tus
   borradores, el más reciente arriba, con Para y, debajo, el asunto entero y el principio del texto, Cuenta y Guardado.
2. Busca por una dirección, el asunto o el texto (por una dirección, solo quien ve los datos de contacto).
3. Toca uno: una respuesta abre su conversación con el redactor como lo dejaste; un correo nuevo, su página.
Entra: quien mira, con las cuentas a las que tiene acceso.
Sale: nada cambia.
Si falla: el motivo con **Reintentar**. Sin borradores, «No tienes borradores.».
Implicados: EMAIL_INBOX-F24

### EMAIL_INBOX-F27 Deshacer un envío
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Al pulsar **Enviar** en una respuesta o en un correo nuevo, sale el aviso «Enviado» con **Deshacer** durante 10
   segundos, como en Gmail; el tiempo lo cuenta el Hub, no el reloj del dispositivo, y cada envío espera los suyos,
   también el que se deshace y se envía otra vez desde otra pestaña. Una respuesta enseña además, en el
   lugar del redactor, «Enviando…» con **Deshacer**, también tras recargar; los demás leen «Marta está enviando una
   respuesta».
2. **Deshacer**, del aviso o de la conversación, lo devuelve al redactor como estaba, para cambiarlo o enviarlo otra
   vez; en un correo nuevo, vuelve a abrir su página en la bandeja, aunque se pulse desde otra pantalla.
3. Si no se deshace, al acabar el aviso sale como cualquier correo. Si se cierra la pantalla antes,
   lo envía el Hub en el minuto siguiente.
Entra: el borrador enviado.
Sale: el correo en la cola de envío, una sola vez aunque se pida a la vez desde la pantalla, desde otra pestaña y desde
el Hub; o, deshecho, otra vez borrador. Avisos `email_inbox.draft.scheduled` al enviar, `email_inbox.draft.cancelled`
al deshacer y `email_inbox.message.sent` cuando sale.
Si falla: si **Deshacer** llega cuando ya ha salido, «Este correo ya ha salido.». Si no llega al Hub (sin conexión),
lo dice y el aviso sigue con **Deshacer** mientras queda tiempo; acabado, la pantalla ya no lo envía: lo envía el Hub en
el minuto siguiente, y una respuesta aún se puede deshacer desde su conversación. Si mientras tanto la cuenta deja de
aceptar la contraseña o quien lo escribió pierde el acceso a ella, no sale y vuelve a ser borrador, con un solo aviso
que lo dice y el motivo en su redactor («Quien lo escribió ya no tiene acceso a citas@…»). Si falla otra cosa al
enviarlo el Hub, vuelve a borrador con «Este correo no ha podido salir: vuelve a enviarlo.» y los demás salen igual;
no se reintenta solo.
Implicados: EMAIL_INBOX-F12, EMAIL_INBOX-F13

### EMAIL_INBOX-F28 Programar un correo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. Escribe una respuesta o un correo nuevo y, en lugar de **Enviar**, pulsa **Enviar más tarde** (el reloj, a su lado).
2. Elige **Mañana a las 8:00**, **Mañana a las 13:00** o **Elegir fecha y hora**, que abre «Enviar más tarde» con
   **Día** y **Hora** desde mañana a las 9:00, y pulsa **Programar**. Las horas son las del reloj del negocio, esté
   donde esté el dispositivo, también el día del cambio de hora; no se puede elegir una hora pasada.
3. Sale el aviso «Programado para el 16/12 a las 8:00» con **Deshacer**, que lo devuelve al redactor como estaba. Una
   respuesta queda al final del hilo, con borde discontinuo y «Programado para el 16/12 a las 8:00», y la conversación
   dice «Programado» en su fila; el redactor queda libre para seguir respondiendo. Un correo nuevo cierra su página y
   queda en «Programados».
4. A su hora lo envía el Hub, aunque nadie tenga la bandeja abierta: sale una vez, como cualquier correo,
   con quien lo programó como remitente.
Entra: el borrador y el instante en que sale.
Sale: el borrador programado, de quien lo programó, que cuenta aparte de la respuesta a medias de la conversación;
aviso `email_inbox.draft.scheduled` (con `later`); a su hora, el correo en la cola de envío, una sola vez, y
`email_inbox.message.sent`.
Si falla: se comprueba como al enviarlo: sin nadie en **Para**, «Escribe a quién va.»; una dirección mal escrita, la
cuenta que pide revisar la contraseña o sin acceso a ella, lo dice y no se programa. Una hora pasada: «Elige una hora a
partir de ahora.». Si el borrador ha cambiado en otra pestaña o en otro dispositivo, no se programa y lo dice. Si a su
hora no puede salir, se queda en «Programados» como «No enviado» y avisa a quien lo programó.
Implicados: EMAIL_INBOX-F12, EMAIL_INBOX-F13, EMAIL_INBOX-F24, EMAIL_INBOX-F29, EMAIL_INBOX-F30

### EMAIL_INBOX-F29 Ver mis programados, enviarlos ya, cambiarles la hora o cancelarlos
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En la columna de cuentas, toca **Programados** (en el móvil, en el selector de cuentas): la tabla enseña tus
   correos programados, primero el que sale antes, con Para y, debajo, el asunto entero y el principio del texto, Cuenta
   y Se envía. Busca
   por una dirección (solo quien ve los datos de contacto), el asunto o el texto, y descárgala si hace falta.
2. **Enviar ahora** lo envía en el momento, sin esperar a su hora; sale el aviso «Enviado».
3. **Cambiar la hora** abre «Enviar más tarde» con **Día** y **Hora**: con **Programar** sale a la hora nueva y nunca
   a la de antes.
4. **Cancelar el envío** (en los tres puntos) lo devuelve a borrador: una respuesta vuelve al redactor de su
   conversación y un correo nuevo, a «Borradores».
5. Lo mismo se hace desde el hilo, con los iconos de su cabecera; tocar la fila abre una respuesta en su conversación
   y un correo nuevo en su página.
6. Un programado o un «No enviado» de alguien que ya no tiene acceso a la cuenta, o ya no está en el equipo, lo toma
   quien tiene acceso y puede contestar, con **Tomar el borrador** en su hilo o en «Programados»: pasa a ser suyo, con su
   estado y su hora, y desde ahí lo envía, le cambia la hora o lo cancela.
Entra: quien lo programó, con las cuentas a las que tiene acceso.
Sale: el correo en la cola de envío (enviar ahora), la hora nueva (cambiar la hora) o el borrador otra vez (cancelar);
avisos `email_inbox.draft.scheduled` (con `later`) al cambiar la hora, `email_inbox.draft.cancelled` al cancelar,
`email_inbox.draft.taken` al tomarlo y `email_inbox.message.sent` al salir.
Si falla: solo quien lo programó lo envía, le cambia la hora o lo cancela; los demás lo ven en el hilo, y mientras quien
lo programó tenga acceso a la cuenta nadie más lo toma. Si ya ha salido,
«Este correo ya ha salido.». Si en la conversación ya hay otra respuesta a medias o saliendo, cancelar no pisa ninguna:
«Ya hay otra respuesta a medias en esta conversación: envíala o descártala antes.» (o la de una respuesta saliendo), y
el programado sigue como estaba. Si no puede salir al enviarlo ahora, lo dice con el motivo y sigue programado; si
el servidor no lo acepta al enviarlo, vuelve a «Programados» como «No enviado». Si ha cambiado en otra
pestaña o en otro dispositivo, no se pisa y lo dice. Sin programados, «No hay nada programado.».
Implicados: EMAIL_INBOX-F24, EMAIL_INBOX-F28, EMAIL_INBOX-F30

### EMAIL_INBOX-F30 Un correo programado que no sale
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. A su hora, el Hub no puede enviarlo: la cuenta ha dejado de aceptar la contraseña o el permiso de Microsoft
   (también si la bandeja aún no lo sabía y lo rechaza el servidor al enviarlo), quien lo programó ya no tiene acceso a
   la cuenta, el servidor no lo acepta (por ejemplo, porque pesa demasiado) o falla otra cosa.
2. No se reintenta solo: se queda en «Programados» con «No enviado», y en su hilo dice «No enviado» con el motivo, en
   el idioma de quien lo programó (si lo rechazó el servidor, lo que dijo). La conversación dice «No enviado» en su
   fila y, si esperaba respuesta antes de que saliera, vuelve a esperarla.
3. A quien lo programó le llega el aviso «1 correo programado no se ha enviado» en la campana, que abre «Programados»,
   y en el dispositivo «Un correo programado no se ha enviado», con a quién iba y el motivo, que abre ese correo. Si ya
   no tiene acceso a la cuenta, o ya no está en el equipo, no le llega nada de una cuenta que no ve: el aviso va a quien
   tiene acceso a ella y puede contestar, que lo toma con **Tomar el borrador**.
4. **Reintentar** lo envía en el momento; **Cambiar la hora** lo vuelve a programar.
Entra: el correo programado que llega a su hora.
Sale: el correo programado como «No enviado», con su motivo; aviso `email_inbox.draft.failed`. Los demás correos que
tocaban a la vez salen igual.
Si falla: si al reintentar sigue sin poder salir, lo dice con el motivo y sigue como «No enviado».
Implicados: EMAIL_INBOX-F03, EMAIL_INBOX-F28, EMAIL_INBOX-F29

### EMAIL_INBOX-F31 Responder a todos
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En el hilo, en la cabecera del correo al que contestas, pulsa **Responder a todos** (o, con el redactor abierto,
   elígelo en su modo).
2. **Para** trae la dirección de respuesta de ese correo, como al contestar, y **Cc**, a todos los
   demás a los que iba, en su **Para** y en su **Cc**: sin la dirección de la propia cuenta y sin repetir a nadie. Se
   pueden quitar o añadir. El redactor sigue diciendo **Responder a todos**, también al retomar el borrador; solo
   cambia a quién va cuando eliges **Responder** o **Responder a todos**: escribir el asistente, pasar a una nota o
   plegar el redactor no tocan **Para**, **Cc** ni **Cco**. Si ya tienes un borrador que contesta a ese correo de esa
   forma, el botón solo abre el redactor, tal como lo dejaste; se vuelve a calcular a quién va cuando no hay borrador,
   cuando cambias entre **Responder** y **Responder a todos** o cuando contestas a otro correo del hilo. Un borrador que
   abre un botón y dejas sin tocar se descarta al salir; uno que ya tenías no se descarta nunca solo.
3. Escribe y envía como al contestar: sale en el mismo hilo, citando el correo al que respondes.
Entra: la conversación, el correo al que se responde y el texto.
Sale: la respuesta, como en EMAIL_INBOX-F12, con los demás en copia.
Si falla: como al contestar. Quien no ve los datos de contacto no ve las direcciones de **Para** ni de **Cc**: la
respuesta va a las que puso el Hub.
Implicados: EMAIL_INBOX-F12, EMAIL_INBOX-F24

### EMAIL_INBOX-F32 Reenviar un correo
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En la cabecera de un correo del hilo, pulsa **Reenviar**.
2. Se abre, a la vista aunque el hilo sea largo, el redactor de un correo nuevo con el aviso «Se enviará en una conversación nueva con quien lo reciba.»:
   **Desde** la cuenta de la conversación (se puede elegir otra de las tuyas), **Para** vacío, **Asunto** «Fwd: …», el
   correo reenviado debajo (se ve con **…**) y sus adjuntos en fichas, que se quitan con su aspa. Se guarda solo como
   borrador.
3. Escribe a quién va (por ejemplo, a la gestoría) y, si quieres, unas líneas, y pulsa **Enviar** o el reloj.
4. Sale como un correo nuevo, en una conversación nueva con quien lo recibe: lo que se habla con un tercero no se mezcla
   con la conversación del cliente. Debajo de tu texto va el correo reenviado, como lo deja un programa de correo:
   «---------- Mensaje reenviado ----------», quién lo escribió, cuándo, su asunto, a quién iba y su texto, en tu
   idioma. Sus adjuntos se traen del buzón al enviarlo: el Hub no los guarda.
Entra: el correo que se reenvía, la cuenta desde la que sale, las direcciones, el asunto, el texto y los adjuntos que
se quedan.
Sale: una conversación nueva con su correo, enviado como un correo nuevo (EMAIL_INBOX-F13).
Si falla: un correo de una cuenta a la que no tienes acceso no se reenvía, como si no existiera. Si al salir el correo
reenviado ya no está en la bandeja, o quien lo reenvía ya no tiene acceso a su cuenta, no sale: vuelve a borrador (o,
programado, queda «No enviado») con el motivo («El correo que reenvía ya no está en la bandeja.»), y el redactor lo
dice («El correo que reenvías ya no está en la bandeja: este reenvío no se puede enviar.»). Si un adjunto ya no
está en el buzón, el correo queda «No enviado» con «El adjunto foto.png del correo reenviado ya no está en el buzón.»;
si el buzón no contesta, se vuelve a intentar solo. Los adjuntos reenviados cuentan en los 25 MB: un correo que pesa
más se reenvía igual, quitando adjuntos, y no se envía ni se programa mientras pase de 25 MB («Los adjuntos pueden pesar
como mucho 25 MB.»).
Implicados: EMAIL_INBOX-F13, EMAIL_INBOX-F24

### EMAIL_INBOX-F33 Mover un correo a una conversación nueva
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En un hilo donde el cliente ha empezado otro tema (en el de la cena del sábado pide otra cena para enero), abre los
   tres puntos de ese correo y elige **Mover a una conversación nueva**.
2. El correo sale de esta conversación y empieza una nueva de la misma cuenta, abierta y sin asignar, con quien lo
   escribió, su asunto y la misma ficha de Clientes; se abre con el aviso «Movido a una conversación nueva» y
   **Deshacer**.
3. La conversación de antes sigue con sus demás correos, su asignación, su estado y sus notas. Lo que conteste a ese
   correo llega a la conversación nueva; lo que conteste a los demás, a la de antes. Una respuesta a medias de la
   conversación de antes que contestaba a ese correo pasa a contestar a su último correo.
4. **Deshacer** lo devuelve a su conversación; la nueva, sin correos, sale de la bandeja, y lo que alguien tenía escrito
   en ella pasa a «Borradores» como correo nuevo.
Entra: el correo y, al deshacer, la conversación de la que salió.
Sale: la conversación nueva con ese correo; aviso `email_inbox.message.moved`, también al deshacer.
Si falla: el único correo de una conversación no se mueve («Es el único correo de su conversación.»). Un correo de una
cuenta sin acceso, o volver a una conversación de otra cuenta, es como si no existiera. En el buzón no cambia nada.
Implicados: EMAIL_INBOX-F05, EMAIL_INBOX-F09

### EMAIL_INBOX-F34 Enviar con copia oculta (Cco)
Estado: hecho
Vertical: común
Actor: empleado, responsable, administrador, propietario
Pantalla: Bandeja de entrada
Pasos:
1. En el redactor, al responder o en un correo nuevo, pulsa **Cco** junto a **Para** y escribe a quién va sin que lo
   vean los demás (por ejemplo, la dirección de la encargada).
2. Envía como siempre, también con el reloj o con **Deshacer**.
3. Lo reciben todos, y quien va en **Cco** no aparece en lo que reciben los demás, ni por el servidor de la cuenta ni
   por Microsoft. En «Enviados» del buzón, y en el hilo para quien ve los datos de contacto, el correo dice su **Cco**.
Entra: las direcciones de **Cco**, comprobadas al enviar como las demás.
Sale: el correo con su **Cco**.
Si falla: una dirección mal escrita en **Cco** no deja enviarlo, dice cuál y la marca. Quien no ve los datos de contacto no ve
las direcciones de **Cco**.
Implicados: EMAIL_INBOX-F12, EMAIL_INBOX-F13

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente y la API, con las mismas reglas y los mismos permisos. Además del
permiso de su papel, cada operación sobre el correo comprueba que quien la pide está en la lista de acceso de la
cuenta; una llave de API, la de quien la creó. Lo que es de una cuenta sin acceso no sale ni se toca, y el error es el
mismo que si no existiera.

La dirección del otro lado solo sale a quien ve el contacto de los clientes (BASE-F119): a cualquier otro le llega
vacía, y donde se nombra a quien escribió sin nombre, enmascarada («a•••@gmail.com»). Buscar u ordenar por la dirección
se le rechaza como una acción sin permiso. Escribir un correo nuevo a una dirección tecleada sí puede: empieza una
conversación nueva, que no dice nada de nadie.

### Lo que ofrece: consultas (leen, no cambian nada)

| Operación | Qué devuelve | Flujos |
|---|---|---|
| `email_inbox.account.list` | Las cuentas a las que tiene acceso quien pregunta, con sus conversaciones sin leer; en Ajustes, todas, con su estado, quién las ve y su última lectura | F01–F04, F09 |
| `email_inbox.conversation.list` | Conversaciones de una cuenta (o de todas las suyas), por vista, con búsqueda por contacto, asunto o texto, filtros de estado, asignación, sin leer, cliente, quién espera respuesta y recibidas desde un día, y orden | F09, F11, F19 |
| `email_inbox.conversation.detail` | Una conversación (por id o por contacto) con su ficha, su asignación, su estado y su vista | F09, F19 |
| `email_inbox.message.list` | Los correos de una conversación, del más reciente al más antiguo, con sus adjuntos y su estado de envío | F09, F10, F12, F14, F19 |
| `email_inbox.note.list` | Las notas internas de una conversación | F17 |
| `email_inbox.agent.list` | Las personas con acceso a una cuenta, a las que se puede asignar una conversación; sin cuenta y para quien puede configurar, todo el equipo (la ventana «Quién la ve») | F02, F15 |
| `email_inbox.account.count_rejected` | Cuántas cuentas han dejado de aceptar su contraseña: el aviso de la campana para quien puede configurar | F03, F19 |
| `email_inbox.account.count_signed_out` | Cuántas cuentas de Microsoft piden volver a iniciar sesión con Microsoft: su propio aviso de la campana para quien puede configurar | F03, F19, F23 |
| `email_inbox.conversation.count_awaiting_reply` | Cuántas conversaciones de **Importantes** de las cuentas que ve quien pregunta esperan respuesta: lo cuenta la campana; no tiene ruta | F05, F19 |
| `email_inbox.conversation.notices` | Los correos de clientes que esperan respuesta, del más reciente al más antiguo, de **Importantes** y de las cuentas que ve, sin asignar o asignados a quien pregunta (sin una persona detrás, como una automatización, todos), por cuándo llegaron al Hub: los avisos del dispositivo; no tiene ruta | F05, F19 |
| `email_inbox.conversation.count_assigned` | Cuántas conversaciones de **Importantes** asignadas a quien pregunta por otra persona esperan respuesta: lo cuenta la campana; no tiene ruta | F15, F19 |
| `email_inbox.conversation.assigned_notices` | Las conversaciones de **Importantes** que otra persona le ha asignado a quien pregunta, de la más reciente a la más antigua: los avisos del dispositivo; no tiene ruta | F15, F19 |
| `email_inbox.note.get` | Una nota por su id: con lo que la tarjeta del asistente la nombra; no es herramienta del asistente ni tiene ruta | F17 |
| `email_inbox.account.get` | Una cuenta por su id: con lo que la tarjeta del asistente la nombra; no es herramienta del asistente ni tiene ruta | F02, F04, F13 |
| `email_inbox.message.get` | Un correo por su id: lo lee un paso de Automatizaciones con el id que trae un aviso; no es herramienta del asistente ni tiene ruta | F12, F13 |
| `email_inbox.account.senders` | Las cuentas desde las que puede enviar una persona: lo que lee el correo del negocio para ofrecer «Enviar desde»; no es herramienta del asistente ni tiene ruta en la API | F20 |
| `email_inbox.conversation.find` | La conversación que una acción del asistente toma por las palabras dichas (su contacto, su ficha o su asunto), como la encuentra la acción: con lo que la tarjeta la nombra y lo que la acción comprueba antes; no es herramienta del asistente ni tiene ruta | F07, F09, F15–F18 |
| `email_inbox.conversation.assignee` | La persona del equipo a la que se asigna, dicha con palabras o «me», como la encuentra asignar; con la conversación dicha, rechaza a quien no tiene acceso a su cuenta, como asignar; no es herramienta del asistente ni tiene ruta | F15 |
| `email_inbox.conversation.customer` | La ficha de cliente que se une, dicha por su nombre, teléfono o correo, como la encuentra unirla; no es herramienta del asistente ni tiene ruta | F18 |
| `email_inbox.message.find` | El correo que se mueve, por quién lo envió, cuándo y su asunto; con la conversación a la que vuelve, rechaza la de otra cuenta, como devolverlo: con lo que la tarjeta del asistente lo nombra y lo que se comprueba antes; no es herramienta del asistente ni tiene ruta | F33 |
| `email_inbox.message.find_movable` | El correo que se puede mover a una conversación nueva: rechaza el único de su conversación, como moverlo, antes de la tarjeta; no es herramienta del asistente ni tiene ruta | F33 |
| `email_inbox.draft.list` | Los borradores de quien pregunta, del más reciente al más antiguo, o sus programados (`scheduled`) con los no enviados sin dueño de sus cuentas, primero el que sale antes, con búsqueda por dirección, asunto o texto | F19, F26, F29 |
| `email_inbox.draft.for_conversation` | La respuesta a medias de una conversación, sea de quien sea, sus correos programados y a quién va una respuesta si no dice otra cosa; no es herramienta del asistente | F24, F25, F28 |
| `email_inbox.draft.count_failed` | Cuántos correos programados que no han podido salir le tocan a quien pregunta: los suyos y, de sus cuentas, los de quien ya no tiene acceso o ya no está; su aviso de la campana; no tiene ruta | F19, F30 |
| `email_inbox.draft.failed_notices` | Esos mismos correos, del más reciente al más antiguo, con a quién iban y el motivo: los avisos del dispositivo; no tiene ruta | F19, F30 |
| `email_inbox.draft.get` | Un borrador por su id (el de un correo nuevo, solo a quien lo escribe); no es herramienta del asistente | F24, F26 |

### Lo que ofrece: acciones (cambian datos)

| Operación | Qué hace | Flujos |
|---|---|---|
| `email_inbox.account.discover` | Busca la configuración del servidor de una dirección como Thunderbird (la del dominio, la base de Mozilla por el dominio y por el proveedor de sus MX, y los nombres habituales), dice si el correo está en Google o en Microsoft, o rechaza el de Microsoft si este Hub no tiene configurado el inicio de sesión con Microsoft (no guarda nada; es acción porque espera a otros servidores fuera de toda transacción) | F01, F23 |
| `email_inbox.account.connect` | Prueba la entrada y el envío y, si el servidor acepta, guarda la cuenta con su contraseña cifrada | F01 |
| `email_inbox.account.update` | Cambia la contraseña o el servidor, probándolos antes; una cuenta de Microsoft no se corrige así | F03 |
| `email_inbox.account.microsoft_sign_in` | Da la página de Microsoft para conectar una dirección o volver a iniciar sesión en una cuenta, con el enlace de aprobación del administrador, y guarda el intento en la sesión del navegador; no es herramienta del asistente | F03, F23 |
| `email_inbox.account.microsoft_connect` | Con lo que devolvió la página de Microsoft, comprueba que el intento es de esta sesión y de este negocio, canjea el código, prueba el buzón y guarda la cuenta con su permiso cifrado (o renueva el de la cuenta en la que se vuelve a iniciar sesión); no es herramienta del asistente | F03, F23 |
| `email_inbox.account.set_access` | Pone la lista de personas con acceso a una cuenta | F02 |
| `email_inbox.account.disconnect` | Desconecta la cuenta y borra su copia en el Hub (irreversible) | F04 |
| `email_inbox.account.refresh` | Pide leer en el acto las cuentas de quien abre la bandeja | F05, F19 |
| `email_inbox.attachment.fetch` | Trae del buzón un adjunto de un correo (no guarda nada; es acción por la misma razón que `account.discover`) | F10 |
| `email_inbox.message.send` | Guarda y envía una respuesta en una conversación o un correo nuevo desde una cuenta; pide una clave por envío; no es herramienta del asistente: la usan las integraciones por la API | F12, F13, F20 |
| `email_inbox.message.retry` | Vuelve a enviar un correo que no salió, con la misma clave; no es herramienta del asistente | F12, F13 |
| `email_inbox.message.move_to_new` | Mueve un correo a una conversación nueva de su cuenta, abierta y sin asignar, con su ficha; el único correo de una conversación no se mueve | F19, F33 |
| `email_inbox.message.move_back` | Devuelve un correo movido a la conversación de la que salió, de su misma cuenta; la que se queda sin correos sale de la bandeja | F19, F33 |
| `email_inbox.conversation.mark_read` | Deja **Sin leer** a cero | F09 |
| `email_inbox.conversation.assign` | Asigna o desasigna; «Asignármela» no pisa a otro | F15 |
| `email_inbox.conversation.set_status` | Abierta, pendiente o cerrada | F16 |
| `email_inbox.conversation.move` | A «Importantes» o a «Otros», una vez o siempre para su remitente | F07 |
| `email_inbox.conversation.link_customer` | Une a una ficha, crea la ficha o desune | F18 |
| `email_inbox.note.add` / `email_inbox.note.delete` | Notas internas | F17 |
| `email_inbox.draft.save` | Guarda una respuesta o un correo nuevo tal como va (Para, Cc, Cco, asunto, texto y adjuntos), con su clave y la versión de la que parte; en una respuesta, el correo al que contesta y, para responder a todos, a los demás en Cc, también al cambiarlo; al empezar un reenvío, el correo que reenvía con todos sus adjuntos; rechaza la que parte de una versión anterior o no es de quien la guarda; no es herramienta del asistente | F24, F31, F32, F34 |
| `email_inbox.draft.discard` | Borra un borrador propio con sus adjuntos | F24 |
| `email_inbox.draft.take` | Pasa a quien lo pide el borrador de otra persona en una conversación, o un programado o no enviado de quien ya no tiene acceso a su cuenta o ya no está, con su estado y su hora | F25, F29 |
| `email_inbox.draft.send` | Comprueba el borrador como cualquier correo y lo deja saliendo 10 segundos después; no es herramienta del asistente | F12, F13, F27, F31, F32, F34 |
| `email_inbox.draft.schedule` | Comprueba el borrador como cualquier correo y lo programa para un instante futuro, o cambia la hora de uno programado o no enviado; no es herramienta del asistente | F28, F29 |
| `email_inbox.draft.cancel_send` | Devuelve a borrador uno que está saliendo, programado o no enviado (si en su conversación no hay ya otra respuesta a medias o saliendo), o dice que ya salió | F27, F29 |
| `email_inbox.draft.send_now` | Lo pone en la cola de envío ya, con el id y la clave del borrador, si el envío que nombra (su versión) sigue siendo el vigente; uno programado o no enviado sale en el momento; pedido otra vez, da el mismo correo; no es herramienta del asistente | F27, F29, F30 |

Del sistema (sin ruta pública):

| Operación | Quién la llama | Flujos |
|---|---|---|
| `email_inbox.account.sync` | la tarea del worker que lee las cuentas | F05, F06, F14 |
| `email_inbox.account.next_sync`, `email_inbox.account.record_sync` | la tarea que lee las cuentas: cuándo toca y cómo fue | F03, F05 |
| `email_inbox.message.store`, `email_inbox.message.remove_gone` | la lectura: guarda cada lote y saca lo que ya no está en el buzón | F05, F06, F08, F14 |
| `email_inbox.attachment.locate` | abrir un adjunto: dónde está en el buzón, o lo guardado en el Hub mientras el buzón no lo tiene | F10 |
| `email_inbox.delivery.next_resume` | el planificador: cuándo hay algún envío que reintentar | F12, F13, F20 |
| `email_inbox.message.claim_delivery`, `email_inbox.message.record_delivery` | los envíos | F12, F13, F20 |
| `email_inbox.delivery.resume` | la tarea del worker que reintenta los envíos | F12, F13, F20 |
| `email_inbox.conversation.claim_for_customer`, `email_inbox.conversation.release_customer` | las reacciones a Clientes | F08 |
| `email_inbox.conversation.move_customer` | las reacciones a Clientes | F22 |
| `email_inbox.conversation.erase_for_customer` | las reacciones a Clientes | F21 |
| `email_inbox.draft.next_due`, `email_inbox.draft.send_due` | la tarea del worker de cada minuto: cuándo sale el primer borrador enviado o programado y enviar los que tocan | F27, F28, F30 |

### Lo que avisa

`email_inbox.account.connected`, `email_inbox.account.updated`, `email_inbox.account.access_changed`,
`email_inbox.account.disconnected`, `email_inbox.account.synced`, `email_inbox.message.received`,
`email_inbox.message.sent`, `email_inbox.message.delivered`, `email_inbox.message.failed`, `email_inbox.message.moved`,
`email_inbox.conversation.read`, `email_inbox.conversation.assigned`, `email_inbox.conversation.status_changed`,
`email_inbox.conversation.moved`, `email_inbox.conversation.customer_linked`, `email_inbox.conversation.erased`,
`email_inbox.note.added`, `email_inbox.note.deleted`, `email_inbox.draft.created`, `email_inbox.draft.saved`,
`email_inbox.draft.discarded`,
`email_inbox.draft.taken`, `email_inbox.draft.scheduled`, `email_inbox.draft.cancelled`, `email_inbox.draft.failed`.
Llevan identificadores, nunca una dirección, un nombre, un asunto ni un texto de un correo o de un borrador;
`email_inbox.draft.scheduled` dice además con `later` si se programó para más tarde (verdadero) o si sale con sus
segundos para deshacerlo (falso), y `email_inbox.message.moved`, con `from_conversation_id`, de qué conversación salió.

### A qué reacciona y lo que necesita de otras apps

- **Clientes** (obligatoria): `customer.customer.created` y `customer.customer.updated` unen las conversaciones sin
  ficha de esa dirección (F08); `customer.customer.merged` las pasa a la ficha que queda (F22);
  `customer.customer.deleted` las deja sin ficha y otra ficha viva de la dirección las reclama;
  `customer.customer.restored` las une otra vez (F08); `customer.customer.erased` las borra (F21). Lee las fichas por
  dirección de correo y crea fichas solo con `customer.customer.create`.

### Quién la usa

- **Facturación**, a través del correo del negocio de la plataforma: lee las cuentas desde las que puede enviar cada
  persona y envía por ellas (F20). Facturación no necesita la bandeja: sin ella, o sin cuentas, envía como siempre.
- El **asistente**: todas las operaciones con ruta salvo buscar la configuración, conectar y corregir una cuenta (la
  contraseña nunca pasa por la conversación), abrir un adjunto, guardar, abrir, tomar o descartar un borrador, y enviar,
  programar, cancelar o reintentar un correo; y además lo que cuentan la campana y los avisos del dispositivo. Se le habla
  con referencias humanas («asigna a Luis el correo de Reformas Lema», «resume la conversación con Ana»),
  con las cuentas y los permisos de quien habla. Antes de cambiar nada pide confirmar con su tarjeta (BASE-F97), que
  nombra cada registro como lo nombran las pantallas, nunca por su id. Escribe en el redactor abierto con las dos
  herramientas de la página, `email_composer_read` y `email_composer_write` (F19). Para el asistente, un «correo» y una
  «cuenta de correo» son los de esta bandeja.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado |
|---|---|---|---|---|
| `email_inbox.view` (leer, abrir adjuntos, marcar leída) | sí | sí | sí | sí |
| `email_inbox.reply` (contestar, escribir correos nuevos, reintentar, notas, estado, ficha, mover a «Importantes» u «Otros», asignarse una libre) | sí | sí | sí | sí |
| `email_inbox.assign` (asignar a otro, quitársela a otro, borrar notas ajenas) | sí | sí | sí | no |
| `email_inbox.configure` (Ajustes: conectar, corregir y desconectar cuentas y decidir quién las ve) | sí | sí | no | no |

Además, todo lo que toca el correo de una cuenta pide estar en su lista de acceso, también al propietario y al
administrador, que pueden añadirse desde Ajustes. Las operaciones del sistema piden `email_inbox.receive`, que ningún
papel tiene.

## Para quien lo mantiene

### Modelo

- `Account` (de cada negocio, en su BD): la dirección (única entre las conectadas, sin distinguir mayúsculas), por dónde
  se llega a ella (`transport`: `imap`, IMAP y SMTP, o `graph`, Microsoft Graph), la configuración de entrada y de
  salida (servidor, puerto, seguridad `ssl` o `starttls`, usuario; vacía en una cuenta de Microsoft), la contraseña
  cifrada (`password_token`, Fernet), en una cuenta de Microsoft su permiso cifrado igual (`grant_token`: la caché de
  tokens de `msal`, con el token de renovación, que se guarda renovada cada vez que Microsoft la renueva, nunca encima
  de la de un inicio de sesión posterior) y quién inició sesión (`signed_in_as`: si no es la dirección de la cuenta, el
  buzón es uno compartido al que esa persona tiene acceso), el estado (`connected`, `importing`, `password_rejected`,
  `unreachable`; un permiso de Microsoft que deja de valer es `password_rejected`), quién la conectó (`connected_by`),
  la hora de la última lectura buena y de la última fallida, el estado de cada carpeta leída (`INBOX` y la de enviados:
  su nombre en el servidor, `UIDVALIDITY` y el último UID leído; por Graph, el enlace de sus cambios, `delta_link`) y si
  el servidor es Gmail (no se copia en «Enviados» lo que Gmail ya guarda, ni lo que guarda Microsoft).
- `AccountAccess`: una fila por cuenta y persona con acceso. Quien conectó la cuenta tiene la suya y no se puede quitar.
- `SenderRule`: por cuenta y dirección del remitente, la vista que se pidió para siempre (F07).
- `Conversation`: la cuenta, la dirección y el nombre del otro lado (los de `Reply-To` si el correo que la empieza lo
  trae, como al contestar; si no, los de `From`; en un correo nuevo, los de `To`) y su forma para buscar, la ficha (`customer`, FK a
  `customer.Customer`; una ficha eliminada cuenta como ninguna), asignada (`assigned_to`, con quién la asignó,
  `assigned_by`, y cuándo, `assigned_at`, que leen los avisos de F15; estos dos, de `Assignment` en
  `base/models/inbox.py`, como en WhatsApp), estado, vista (`important`,
  `other`), sin leer, último correo (hora, asunto, extracto, dirección) y el último correo del otro lado (lo que
  decide «esperan respuesta»): su fecha, `last_inbound_at`, y cuándo lo guardó el Hub, `last_inbound_stored_at`, que
  es lo que compara el aviso con `assigned_at` (vacío en lo guardado antes de existir: va por la fecha del correo).
- `Message`: la conversación, dirección (`inbound`, `outbound`), procedencia (`hub`, `mailbox` para lo leído de
  «Enviados» que no salió del Hub), `Message-ID` (único por cuenta), `In-Reply-To` y `References`, carpeta y UID en el
  servidor (por Graph, su id inmutable en Microsoft, `remote_id`), de, para, cc, `Reply-To`, asunto, hora, texto (sin lo citado, que se guarda aparte para plegarlo), el HTML
  saneado, los datos de los adjuntos (nombre, tipo, tamaño y su parte en el correo, nunca el contenido), las cabeceras
  que decidieron su vista, y para los enviados desde el Hub: quién lo envió, su Cco (`bcc`), la clave del envío
  (única), el estado (`queued`, `sending`, `sent`, `failed`), el código y el motivo del servidor y si ya tiene su copia
  en «Enviados». Un adjunto de un reenvío dice de qué correo y de qué adjunto sale (`forwarded`) hasta que se lee la
  copia del buzón del correo enviado.
- `Note`: texto, autor y hora (`InternalNote` de `base/models/inbox.py`, la misma que la Bandeja de WhatsApp).
- `Draft`: lo que se escribe en el Hub, de la cuenta y, en una respuesta, de la conversación y del correo al que
  contesta (`answers`, el que se eligió al empezarla, o el del pie del hilo); autor, Para, Cc y Cco (listas de
  dirección y nombre, como se escribieron: se comprueban al enviar), si responde a todos (`reply_all`), en un reenvío la marca de que lo es (`forward`),
  el correo que reenvía (`forward_of`, que queda vacío si sale de la bandeja: entonces no sale nunca, tenga adjuntos o
  no) y los ids de sus adjuntos que van (`forward_files`), asunto, texto, estado (`draft`, `sending`), `send_at`, la clave de su envío
  (`send_key`, única), una versión que sube con cada cambio, cuándo se guardó, el idioma de quien lo envió (el de la
  cita) y por qué volvió sin salir (`error_message`). Un programado es `scheduled`, con su `send_at`, y uno que no pudo
  salir a su hora, `failed`, con su motivo. Una sola respuesta por conversación, a medias o saliendo (`draft` o
  `sending`); los programados y los no enviados no cuentan. Uno de estos cuyo autor ya no tiene acceso a su cuenta, o
  ya no está, lo puede tomar quien tiene acceso. Sus adjuntos son `OutgoingFile` con su `draft`, que pasan al correo
  cuando sale; desconectar la cuenta o borrar la conversación los borra con él.

### Reglas que no se rompen

- **Nada espera a un servidor de correo dentro de una transacción.** Leer, probar una cuenta, traer un adjunto y
  enviar hablan con el servidor sin transacción ni bloqueo, como las entregas de la Bandeja de WhatsApp y el correo de
  Facturación: `message.send` guarda el correo `queued` con su evento en una transacción corta y se envía después del
  COMMIT; `message.claim_delivery` lo toma con `SKIP LOCKED` y `message.record_delivery` apunta lo que contestó el
  servidor. Un envío que no se pudo confirmar se reintenta con la misma clave, que es su `Message-ID`: el servidor de
  destino no lo duplica.
- **Un borrador enviado sale una vez.** «Enviar» solo lo deja `sending` con su `send_at` 10 segundos después: deshacer
  es devolverlo a borrador. Al acabar el aviso la pantalla pide `draft.send_now`; si la pantalla se cerró, lo envía la
  tarea del worker `send_drafts`, cada minuto y solo con algo saliendo (su `pending` es `draft.next_due`). Las dos
  bloquean el borrador (`SELECT … FOR UPDATE`, la tarea con `SKIP LOCKED`), lo pasan a la cola de envío de siempre con
  el id y la clave del borrador y lo borran en la misma transacción: quien llega después encuentra el correo y lo
  devuelve, y deshacer entonces dice que ya salió. «Enviar» devuelve la versión con la que sale y la pantalla la nombra
  al pedir `draft.send_now`: un envío que ya no es el vigente (deshecho, o enviado otra vez desde otra pestaña) se deja
  como está, sin aviso. Lo que dice por qué no salió se escribe en el idioma de quien lo envió, también cuando lo envía
  la tarea. Un borrador se guarda con la versión de la que parte; si ya no es la
  suya, se rechaza en lugar de pisar lo que se guardó en otra pestaña o por otra persona.
- **Una respuesta por conversación.** Hay como mucho un borrador por conversación a medias o saliendo (restricción
  única en `conversation` para `draft` y `sending`): mientras una sale nadie empieza otra, y deshacer siempre la
  devuelve. Los programados y los no enviados quedan fuera, como en Gmail: puede haber varios y se sigue respondiendo;
  cancelar uno lo devuelve a borrador solo si no hay ya otra respuesta a medias o saliendo, y si la hay se rechaza sin
  tocar ninguno.
- **Un programado sale una vez y a su hora.** La tarea `send_drafts` envía también los `scheduled` cuyo `send_at` ha
  llegado (su `pending` es el primero de los dos estados), con el mismo bloqueo y el mismo paso a la cola de envío que
  un borrador enviado. Enviar ahora, cambiar la hora y cancelar bloquean el borrador y miran su versión: lo que la tarea
  ya ha enviado se encuentra como correo, y lo que se ha cambiado de hora ya no le toca a la tarea, que vuelve a mirar
  la hora al bloquearlo. Uno que no puede salir pasa a `failed` con su motivo en el idioma de quien lo programó y el
  aviso `email_inbox.draft.failed`; no vuelve a borrador (podría chocar con otra respuesta) ni se reintenta solo.
  La tarea envía cada borrador en su propio punto de guardado: uno que falla vuelve a borrador con su motivo
  (`error_message`) y los demás salen; uno cuya clave ya tiene correo se borra sin enviar otro.
- **El buzón no se toca.** La lectura usa `BODY.PEEK` (no marca leído), nunca `STORE`, `MOVE`, `EXPUNGE` ni `COPY`;
  lo único que escribe es la copia de lo enviado en la carpeta de enviados (`APPEND`), salvo en Gmail, que la guarda
  solo. La carpeta de no deseado y las demás no se leen.
- **La lectura sigue al buzón.** Por cuenta y carpeta, se leen los UID nuevos desde el último leído; si cambia
  `UIDVALIDITY`, se vuelve a leer la carpeta entera de los últimos 30 días casando por `Message-ID`, sin duplicar. Lo
  que ya no está en el buzón sale de la bandeja en la siguiente lectura; si una conversación se queda sin correos, lo que
  alguien tenía escrito en ella pasa antes a correo nuevo de su cuenta (`keep_written`), con su estado, su hora y sus
  adjuntos. Un correo enviado desde el Hub que vuelve al
  leer «Enviados» se casa por su `Message-ID` y no se repite.
- **Hilos por cabeceras, nunca por remitente.** `In-Reply-To` y `References` deciden la conversación; un correo sin
  ellas, o que no casa con ninguna, empieza una. Mover un correo a una conversación nueva solo cambia el Hub: lo que lo
  conteste la encuentra por sus cabeceras, porque el primer correo citado que tiene la cuenta está en ella. Un sistema
  que escribe en nombre de muchas personas desde una sola dirección deja una conversación por persona.
- **«Importantes» y «Otros», solo por cabeceras del correo.** A «Otros», un correo con `List-Unsubscribe` o `List-Id`,
  `Precedence: bulk`, `list` o `junk`, `Auto-Submitted: auto-replied` o las cabeceras de aviso de vacaciones
  (`X-Autoreply`, `X-Autorespond`), o un devuelto (`multipart/report` con `report-type=delivery-status`, o el remitente
  vacío). `Auto-Submitted: auto-generated` solo no lo aparta. Una `SenderRule` de la cuenta manda sobre todo lo
  anterior.
- **Lo que se envía.** `From`, la dirección de la cuenta con el nombre de quien contesta; `To`, el `Reply-To` del
  correo al que se contesta o, si no lo trae, su `From`; `In-Reply-To` y `References` del hilo; el asunto, con un solo
  «Re:»; sin `Auto-Submitted` ni `Precedence`. El texto citado debajo, como lo deja un programa de correo. Se envía
  por el SMTP de la cuenta con el de Django (`EmailMessage` con su propia conexión), nunca por el buzón de ERPlora.
  **Cco** va solo en el sobre del envío por SMTP, nunca en las cabeceras de lo que reciben los demás, y la copia en
  «Enviados» la lleva, como la guarda un programa de correo. Por Microsoft Graph, un correo con Cco sale siempre como
  borrador, sin `Bcc` en su MIME, con sus `bccRecipients` puestos con un `PATCH` (el campo documentado de un borrador,
  con el `Mail.ReadWrite` que ya se pide); si no se pueden poner, el borrador se descarta y el correo no sale. **Responder a todos**: Para, la dirección de respuesta del correo
  contestado; Cc, los demás de su Para y su Cc, sin la de la cuenta ni repetidos. **Reenviar**: un correo nuevo en una
  conversación nueva, con el correo reenviado debajo («Mensaje reenviado», De, Fecha, Asunto, Para y Cc, en el idioma
  de quien lo envía) y sus adjuntos traídos del buzón al entregarlo, sin guardarlos en el Hub ni tener la base abierta
  mientras el buzón contesta. Uno que ya no está deja el correo «No enviado» (`email_inbox.forwarded_file_gone`); un
  buzón que no contesta, o que no deja entrar, se vuelve a intentar más tarde sin parar la cuenta que envía.
- **La contraseña.** Cifrada con Fernet (`base/sealing.py`) y la clave con la que el Hub guarda lo que tiene de otros
  sistemas, `FLOW_SECRETS_KEY` (`config/settings/businesses.py`, la misma de los secretos de Automatizaciones; en AWS,
  en Secrets Manager). Sin clave, el Hub arranca y `account.connect` y `account.update` se rechazan con su código, a la
  vista. Ningún esquema
  de salida lleva la contraseña ni su forma cifrada, ningún evento ni registro la nombra, y el admin de Django no la
  enseña.
- **El acceso, en un solo sitio.** Una sola función de las lecturas decide las cuentas de una persona, y la usan todas
  las operaciones, las consultas vivas y el punto de extensión del correo del negocio; una operación sobre algo de una
  cuenta sin acceso contesta 404, como si no existiera.
- **Las direcciones son contacto de los clientes.** Los campos de dirección de las salidas llevan la marca del
  contacto de Clientes (BASE-F119): sin ese permiso llegan vacíos y el nombre cae a la dirección enmascarada.
- **La lectura, con el ritmo del worker.** La lectura de las cuentas es una tarea del worker (`read_accounts`, con
  `pending` y `paced_by_use`) que solo le hace entrar en el negocio cuando toca: cada 5 minutos en un negocio con
  visita en los últimos 7 días (`ACTIVE_WINDOW` de `base/hub_visits.py`) y en la comprobación de cada hora si no.
  `account.refresh` (abrir la bandeja) la adelanta a ahora con un aviso del negocio. Nunca una conexión abierta por
  cuenta (IDLE).
- **Nada espera al buzón con la base abierta.** Abrir un adjunto (`attachment.fetch`, sin base de datos) lee lo que
  necesita en una transacción propia de otro hilo (`base.outbound.apart`) y después habla con el servidor; conectar y
  corregir una cuenta hablan con el servidor antes de su primera sentencia.
- **La configuración del servidor**, en el orden de Thunderbird: primero `autoconfig.<dominio>` y
  `<dominio>/.well-known/autoconfig/mail/config-v1.1.xml`, después la base de Mozilla (ISPDB) por el dominio; después
  los MX del dominio (`dnspython`) y la ISPDB por el dominio registrable del preferido, el de menor preferencia, como
  Thunderbird (`ovh.net` para `mx1.mail.ovh.net`, con la lista pública de sufijos de `publicsuffixlist`); por último,
  los nombres habituales (`imap.` y `mail.` en los puertos 993 y 143 para leer, `smtp.` y `mail.` en el 465 y el 587
  para enviar), probados a la vez, solo con TLS o STARTTLS, el certificado comprobado y sin entrar, quedándose con el
  primero que contesta. Si nada aparece, se escriben a mano. No se valida nada por cuenta propia: decide el servidor al
  probar la entrada y el envío. Solo se conecta a direcciones públicas de internet (`base/outbound_address.py`, la misma
  pieza que «Llamar a otro sistema»): el nombre se resuelve una vez, se comprueban todas sus direcciones y se conecta a
  la comprobada, al buscar, al conectar, al corregir y en cada lectura, envío y adjunto; una redirección del
  descubrimiento no se sigue.
  Los MX solo se usan para elegir dónde preguntar: el Hub nunca conecta con ellos. La primera configuración que nombra
  un servidor es la que vale, como en Thunderbird, aunque ninguno de sus servidores admita contraseña: sus servidores
  siguen diciendo quién es el proveedor. Microsoft 365 y Outlook.com se reconocen por el dominio (`outlook.com`,
  `hotmail.com`, `live.com`) o por los servidores que da la configuración, también la que da la ISPDB por el proveedor
  de sus MX (`outlook.com` para `*.mail.protection.outlook.com` y `*.olc.protection.outlook.com`, `mx.microsoft` para
  `*.mx.microsoft`, que solo admiten OAuth), y se rechazan antes de probar. Google (Gmail y Google Workspace), por el
  dominio o por su servidor IMAP, que la ISPDB da por el proveedor de sus MX (`google.com`). No se mantiene ninguna
  lista propia de proveedores: los que no están en la ISPDB (hoy, IONOS España, Hostinger, Arsys, Dinahosting, cdmon o
  Nominalia) se encuentran por `autoconfig.<dominio>`, que publican cPanel y Plesk, o por los nombres habituales.
- **El HTML**, saneado con `nh3` al guardarlo, sin imágenes de fuera (solo `cid:` de los adjuntos) ni nada activo. El
  texto citado y el paso de HTML a texto, con `quotequail` e `inscriptis`, las mismas bibliotecas y versiones que el
  chat de soporte de erplora.com; IMAP con `imapclient`.
- **Lo idéntico a la Bandeja de WhatsApp se comparte.** Asignar, el estado, las notas y la hoja de filtros son la misma
  pieza de `@erplora/ui`, con su entrada en el catálogo, para las dos bandejas.
- **Lo que el asistente toma por palabras sale como lo encuentra la acción** (BASE-F97). La conversación
  (`conversation`, marca `A_CONVERSATION_SAID`) con `conversation.find`, la persona a la que se asigna (`assignee`,
  `A_ASSIGNEE_SAID`) con `conversation.assignee` y la ficha que se une (`customer`, `A_CUSTOMER_SAID`) con
  `conversation.customer`, lecturas internas de `queries/said.py` sin ruta ni herramienta. Cada escritura las corre
  antes de su tarjeta (`check`): unas palabras que valen para varias o para ninguna no sacan tarjeta, y el «sí» vale
  solo para lo que enseñó. Cada lectura pide lo que piden sus escrituras: `conversation.find`, ver o contestar
  (`require_any`); las otras dos, contestar. «me» es la fila de quien pregunta, sin crearla (`said_assignee` de
  `base/services/assignees.py`, la misma de la Bandeja de WhatsApp). Pruebas: `tests/test_said.py` y
  `tests/test_assistant_said_records.py`.
- **El asistente nombra el correo que mueve.** `message.move_to_new` y `message.move_back` nombran el correo en su
  tarjeta con `message.find`, y comprueban antes con las mismas funciones que rechazan al mover (`queries/said.py`).
  `attachment.fetch` sigue sin ser herramienta: espera al buzón, y dentro del turno del asistente esa espera retendría la
  transacción del turno, que en un plan de una sola transacción a la vez es la única del negocio. Prueba:
  `tests/test_assistant_opened.py`.
- **El asistente escribe en el redactor desde la página** (F19). Mientras hay un redactor abierto, la bandeja ofrece al
  modelo dos herramientas suyas (`useAssistantPageTools`): `email_composer_read` dice lo abierto (la conversación por su
  id, su contacto como lo nombra la bandeja y su asunto, o el correo nuevo con su cuenta, Para y Asunto) y lo escrito
  ahora, con su versión; `email_composer_write` lo sustituye solo si la versión es la leída en ese mismo redactor. Si la
  persona escribió después, o abrió otra cosa, no escribe y el modelo vuelve a leer. Tampoco escribe con el borrador de
  otra persona ni con una respuesta saliendo. En una respuesta no toca Para ni Cc; en un correo nuevo pone Para y Asunto,
  y no pone una dirección que no esté en lo que la persona dijo al asistente ni en una ficha de Clientes. Cada escritura
  guarda la versión anterior para **Deshacer**. El panel no lleva al servidor lo que hay abierto: el modelo lo sabe por
  `email_composer_read`. El recibo de lo revisado sale de las llamadas a `email_inbox.message.list` de ese turno, nunca de
  lo que diga el modelo, y cada conversación del recibo se lee con los permisos de quien escribe
  (`email_inbox.conversation.detail`). `message.send` y `message.retry` no son herramientas del asistente y llevan riesgo
  alto, como enviar y programar un borrador, para que tampoco los corra una automatización: ninguna herramienta del
  asistente envía ni programa un correo. Pruebas: `frontend/lib/composerTools.test.ts`,
  `frontend/lib/reviewedConversations.test.ts`, `frontend/composables/useComposerAssistant.test.ts`,
  `frontend/composables/useInboxAssistant.test.ts`, `tests/test_assistant_never_sends.py` y la de navegador
  `email-inbox-assistant.spec.ts`.
- **Las cuentas de Microsoft** (F23) se leen y se envían por Microsoft Graph, nunca por IMAP y SMTP, con el
  mismo análisis y la misma escritura de correos en MIME: la bandeja de entrada y Enviados con `messages/delta`, que
  hace el papel del UID y dice lo que ya no está; cada correo entero con `$value`; el envío con `sendMail` en MIME, que
  Microsoft guarda solo en Enviados (sin el paso de la copia, como Gmail), y un correo de más de 3 MB, o con Cco, por
  un borrador al que se suben sus adjuntos (los de más de 3 MB, por una sesión de subida) y su envío. Los permisos delegados son
  `Mail.ReadWrite`, `Mail.ReadWrite.Shared`, `Mail.Send`, `Mail.Send.Shared`, `offline_access`, `openid` y `profile`
  (los `.Shared`, solo en cuentas de trabajo): la escritura solo sirve para esos borradores, y el buzón sigue sin
  tocarse. La página de Microsoft vuelve a una sola dirección fija del host de la plataforma,
  `/auth/microsoft/callback`, pública y sin sesión, que solo comprueba un `state` firmado de 10 minutos y reenvía al
  negocio que lo empezó, con el host hecho solo del slug registrado; con PKCE. El intento (el `code_verifier` de PKCE,
  la dirección y la cuenta en la que se vuelve a iniciar sesión) se guarda en la sesión del navegador que lo empezó,
  diez minutos y una sola vez, como guardan el suyo las aplicaciones web de `msal`, y el código solo se canjea de vuelta
  en esa sesión y ese negocio. El permiso (el token de renovación) se
  guarda sellado con `FLOW_SECRETS_KEY`, como la contraseña, y ningún esquema de salida lo lleva. Sin
  `MICROSOFT_CLIENT_ID` el botón no sale. Una cuenta personal (Outlook.com, Hotmail o Live de cualquier país) no pide
  los permisos `.Shared`, que Microsoft no le da: se reconoce por el MX que Microsoft publica para su correo de
  consumo, `*.olc.protection.outlook.com`, sin ninguna lista propia de dominios.

### Facturación: «Enviar desde»

El correo que un negocio envía a sus clientes sale por una sola pieza de la plataforma, `base/business_mail.py`, que
gana un punto de extensión: la bandeja declara las cuentas desde las que puede enviar cada persona
(`account.senders`) y envía por ellas. Facturación no pasa a necesitar la bandeja: pregunta a esa pieza y, si no
devuelve ninguna cuenta, envía como siempre, desde el buzón de ERPlora con la dirección del propietario para
responder. El correo enviado desde una cuenta queda en una conversación de esa cuenta.

### Retención

Desconectar una cuenta borra su copia entera en el Hub (F04); borrar los datos de un cliente borra sus conversaciones
(F21). El correo sigue en el servidor del negocio, que es quien lo guarda.

### Lo que queda fuera

- **Entrar con Google.** Gmail y Google Workspace se conectan con una contraseña de aplicación, y el inicio de sesión de
  Google exige una auditoría de seguridad de pago cada año, hecha por un tercero. Las cuentas de Microsoft, que no
  aceptan contraseña, se conectan iniciando sesión con Microsoft (EMAIL_INBOX-F23).
- **Gestionar el buzón**: carpetas (solo se leen la bandeja de entrada y la de enviados), mover, borrar o marcar en el
  servidor, y las reglas del servidor.
- **La firma**: el Hub no añade ninguna firma a lo que se envía.

## Lo que NO hace, a propósito

- **No sustituye al correo de nadie**: cada persona sigue usando su programa de correo, y el Hub nunca lee, envía ni
  propone desde una dirección que el negocio no ha conectado.
- **No marca, mueve ni borra nada en el buzón**: el estado de leído, asignado o cerrado es del Hub.
- **No hace envíos masivos** ni campañas.
- **El asistente no envía**: escribe en el redactor, y la persona envía, programa o descarta con sus botones.
- **No guarda los adjuntos**: se piden al buzón al abrirlos.
