# Workbook — Reservas online (app)
Prefijo: ONLINE_BOOKING
Alcance MVP: peluquería
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `online_booking`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor y
> páginas).

## Para qué sirve y para quién

Reservas online es la página en la que tus clientas piden cita solas, sin llamar: eligen el servicio, el
profesional, el día y una hora libre, y la cita entra en la agenda de Citas. Aquí ves y atiendes esas reservas y
preparas la página y sus reglas.

### En detalle

Reservas online es **la puerta por la que una clienta pide cita sola, desde fuera, sin llamar**: elige el
servicio, el profesional (o «sin preferencia»), el día y una hora libre, deja su nombre y su teléfono, y la
cita entra **en la agenda de Citas**, como cualquier otra, con el origen «Reserva online». Si el negocio
confirma a mano, nace **Pendiente** y espera en la **bandeja de Reservas**; si confirma solo, nace
**Confirmada**. La clienta recibe un número de cita y un enlace personal con el que ve su reserva y la
cancela dentro de la política del negocio.

### Quién la usa y qué hace cada uno

- La **clienta**, en la página de reservas del negocio (sin cuenta ni contraseña).
- El **empleado** ve en la bandeja las reservas online de **su propia agenda**.
- El **responsable** ve todas las reservas online y las confirma, completa, marca como no presentadas o
  cancela.
- El **propietario** y el **administrador**: además las borran y configuran la página de reservas.
- El **teléfono y el email de la clienta** de una reserva solo los ve quien tiene el permiso de dato «Ver el
  contacto de los clientes» (BASE-F119), que hoy tienen los cuatro roles. Quien no lo tiene ve la reserva y el
  nombre de la clienta, sin su teléfono ni su email, en ninguna pantalla, API, bandeja en vivo ni respuesta del
  asistente, y no encuentra una reserva por ellos. La página de reservas de la clienta no cambia.
- El **asistente** (por voz o por texto, con la sesión de quien habla) hace lo mismo: «confirma la reserva
  de Ana de mañana», «¿qué reservas online hay pendientes?», «cancela la reserva APT-20261016-0003».
  Antes de una acción pide confirmar con su tarjeta (BASE-F97), que nombra cada registro como lo nombra la
  agenda, nunca por su identificador: la reserva por su clienta, su día, su hora y su profesional («Reserva:
  Lucía Pérez · martes, 5 de marzo de 2030 · 10:00 · Ana López»), como la bandeja en «¿Cancelar la reserva
  de …?»; los servicios y el profesional de una reserva de la página, por su nombre. Lo que quien pregunta
  no puede ver, o lo que ya no existe, no sale.

## Referencia adoptada

**Fresha, Treatwell, Booksy, Square Appointments, Vagaro, Mindbody, Odoo Appointments y SimplyBook.me**
(tabla y enlaces en «Decisiones de mercado»): la reserva online **es una cita de la agenda** desde el primer
momento (ocupa el hueco), con un ajuste de confirmación automática o manual; la página pide nombre y móvil;
la clienta gestiona su reserva con el enlace de la confirmación, y cancelar desde ahí respeta la antelación
del negocio.

## Antes de empezar

1. Reservas online enciende con ella **Citas**, **Clientes**, **Servicios** y **Personal** (y, por Citas,
   **Horarios**), y no se pueden apagar mientras esté encendida.
2. En **Servicios**, deja marcada **Reserva online** en los servicios que la clienta puede reservar (también
   desde los Ajustes de esta app). Un servicio archivado o que no se puede reservar en la agenda no sale.
3. En **Personal** y **Horarios**, lo mismo que pide la agenda: profesionales reservables, su horario y el
   del negocio. La página ofrece solo las horas que la agenda daría a la clienta.
4. Abre **Reservas online → Ajustes**, enciende **Página pública activada** y pulsa **Guardar**. Mientras
   está apagada, la página dice que el negocio no acepta reservas online. La dirección que se da a las clientas
   es `https://<negocio>.erplora.com/p/<negocio>/book`.
5. Todas las horas son las del **reloj del negocio**, en su zona horaria.

## Pantallas

Reservas online se abre desde el menú **Reservas online** y tiene dos pestañas: **Reservas** y **Ajustes**
(esta, solo para quien puede cambiarlos). Lo que una persona no puede hacer sale en gris o no aparece, y la
app lo rechaza aunque lo intente por la API o por el asistente.

### Reservas
Aquí están las citas que tus clientas han reservado desde la página, las más recientes primero: el número, la
clienta con su teléfono, el servicio, el profesional, el día, la hora y el estado. Busca o filtra para encontrar una
y, desde su fila, confírmala, complétala, márcala como no-show, cancélala o bórrala. Si eres empleado, ves solo las
de tu agenda.

#### Detalle
Tabla de 50 filas por página con buscador («Buscar cliente o teléfono…»; a quien no ve el contacto
de los clientes, «Buscar cliente, servicio…», que no mira el teléfono ni el email) y filtros por columna
detrás del botón de filtros de la barra: Nº, Cliente, Servicio, Profesional, Fecha
(un día) y Estado. Columnas: **Cliente** (con su teléfono, escrito como en Clientes, «+34 611 222 333», si quien mira ve el contacto de los clientes),
**Nº** (`APT-…`), **Servicio**, **Profesional**, **Fecha**, **Hora**, **Estado** y **Reservada** (cuándo la pidió).
Las más recientes primero; se ordena por columna. Es la misma tabla en el teléfono: se ven la clienta y, si caben, la
fecha y la hora; lo demás sale al abrir la fila con su flecha. Las acciones de una fila la nombran por su número y su
clienta («Confirmar: APT-20300305-0001 · Lucía Pérez»).

Por fila: **Confirmar**, **Completar**, **No-show**, **Cancelar** y **Borrar** (Borrar solo para quien puede
borrar). La que no aplica al estado sale en gris, no se esconde; **No-show** se puede pulsar antes de la hora de la
reserva y entonces dice por qué todavía no (ONLINE_BOOKING-F04). **Cancelar** pide confirmación con un motivo
opcional; **Borrar** pide confirmación. Vacía: «Aún no hay reservas online.» (con filtros: «Ninguna reserva
coincide con la búsqueda.»). Se refresca sola cuando cambia una cita online en la agenda. Confirmar, Completar, No-show
y Cancelar dicen en un aviso que se va solo de quién es la cita y cómo queda («Cita de …: ….»), porque en el teléfono
el Estado no cabe en la fila.

### Ajustes
Aquí preparas la página de reservas que abren tus clientas: si está activada, su título, su mensaje de bienvenida,
su color y qué datos pide, y las reglas de reserva que comparte con Citas y con WhatsApp (antelación, intervalo entre
huecos, si las reservas se confirman solas y si la clienta puede cancelar). Abajo eliges qué servicios se reservan
online. Tus clientas la abren en la dirección de tu negocio terminada en /book, por ejemplo
aurora.erplora.com/p/aurora/book.

#### Detalle
Título «Configuración de la página de reservas». Tres bloques y un botón **Guardar**:

- **Página pública**: «Página pública activada», «Título de la página», «Mensaje de bienvenida», «Color
  primario» (`#RRGGBB`), «Email obligatorio», «Reservas próximas por móvil» (1 a 50), «Permitir elegir
  profesional», «Permitir notas», «Mensaje de confirmación» y «Política de cancelación» (el texto que lee la
  clienta).
- **Reglas de reserva** (son las de Citas, compartidas con WhatsApp): «Antelación mínima para reservar
  (minutos)», «Antelación máxima para reservar (días)» (0 = sin límite), «Intervalo entre huecos
  (minutos)», «Confirmar automáticamente las reservas de la clienta», «Permitir que la clienta cancele su
  cita» y «Antelación mínima para cancelar (horas)».
- **Servicios reservables online**: los servicios en oferta, cada uno con un interruptor con su nombre
  (encendido, se reserva online; se guarda al tocarlo, en Servicios); el que no se puede reservar en la
  agenda lo dice («No se puede reservar en la agenda»).

Al guardar: «Configuración guardada.»; un rechazo sale debajo de su campo («No se pudo guardar»).

#### Página de reservas (la clienta, sin sesión)
Página `/p/<negocio>/book` en la dirección del negocio: la abre cualquiera, sin iniciar sesión ni ver nada del equipo
(sin su menú). Arriba, el nombre del negocio, su logo (el del negocio, que se sube en Ajustes › Negocio, servido desde la
dirección del propio negocio; sin logo, solo el nombre) y su color. También «Reserva online» y «Elige tus servicios, un día y una hora
libre, y deja tu nombre y tu móvil.»; debajo, el título y el mensaje de bienvenida de los Ajustes y el recorrido:
servicios con su precio (con su tarifa, como en el TPV: «Desde 65,00 €») y su duración, profesional o «Sin
preferencia», día, horas libres, nombre, móvil, email, nota y **Reservar**. Junto a **Reservar**, el aviso de quién usa sus datos y el enlace a la política de privacidad. Con la comprobación de reCAPTCHA encendida, abajo a la derecha se ve la insignia de Google mientras está **Reservar**, sin ningún texto nuestro.
Si no hay nada que reservar online, solo sale el aviso, sin la invitación ni el formulario. Al reservar, el número
de la cita, el mensaje de confirmación, **Ver mi reserva**, **Cancelar la reserva** y **Reservar otra**. Con la
dirección de otro negocio, o la de este en la de otro, no hay página. La confirmación da como enlace la dirección
completa de su reserva, con el origen del negocio (`https://<negocio>.erplora.com/p/<negocio>/book/<enlace>`). Al abrirla ve la cabecera del negocio —su nombre y su logo si lo tiene— y solo su reserva: número, servicios, día, hora,
profesional y estado, y puede cancelarla con confirmación si la política todavía lo permite, o cambiarla de hora entre
las horas libres de sus mismos servicios y profesional, también con confirmación y con la misma política que
cancelar; una ya cancelada, completada, cobrada o fuera del plazo de cancelar no ofrece esas acciones. Un enlace
que no existe da un aviso claro, sin datos ni formulario.

#### Vista previa de la reserva (solo en desarrollo)
Página `/online_booking/preview`, solo en el servidor de desarrollo: el mismo recorrido que la página de reservas
(servicio → profesional → día y hora → datos → reservar → ver y cancelar con el enlace), con las mismas operaciones,
por la sesión del equipo. No forma parte de la versión de producción. Como en las ventanas de formulario, el aviso
de un rechazo se quita en cuanto se cambia algo y el motivo de un campo en cuanto se corrige ese campo; los dos
vuelven si el siguiente intento también se rechaza. Un rechazo sin campo se quita con el primer cambio. La
política de cancelación de Citas vale igual cuando el equipo prueba aquí el enlace de una reserva.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» en la tabla; «Cargando la configuración…» en Ajustes; «Cargando la página…» en la página de reservas; «Cargando tu reserva…» en el enlace personal. |
| Vacío | «Aún no hay reservas online.»; con filtros, «Ninguna reserva coincide con la búsqueda.»; en Ajustes sin servicios, «Todavía no hay servicios. Dalos de alta en Servicios.»; en la página de reservas sin nada que reservar online, solo «Este negocio no tiene nada para reservar online ahora mismo.», sin formulario. |
| Error | El aviso de la tabla con «Reintentar»; el rechazo de una acción de fila, en su confirmación o en un aviso que flota, sin mover la tabla; un rechazo de Ajustes, debajo de su campo, sin perder lo tecleado; en la página de reservas, «No se pudo cargar la página» con el motivo («Este negocio no acepta reservas online ahora mismo.»), y el rechazo de una reserva encima de **Reservar** y debajo de su campo. En el enlace personal, el motivo de la carga con «Reintentar» si puede repetirse, y el de anular o cambiar la hora dentro de su confirmación. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

Fechas y horas salen en el reloj del negocio y con el formato del idioma de quien mira.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| ONLINE_BOOKING-F01 | La clienta reserva desde la página de reservas | hecho |
| ONLINE_BOOKING-F02 | Confirmar una reserva | hecho |
| ONLINE_BOOKING-F03 | Completar una reserva | hecho |
| ONLINE_BOOKING-F04 | Marcar que no se presentó | hecho |
| ONLINE_BOOKING-F05 | Cancelar una reserva | hecho |
| ONLINE_BOOKING-F06 | Borrar una reserva | hecho |
| ONLINE_BOOKING-F07 | Configurar la página de reservas | hecho |
| ONLINE_BOOKING-F08 | Ver y buscar las reservas | hecho |
| ONLINE_BOOKING-F09 | Seguir a la clienta cuando se fusionan dos fichas | hecho (lo hace Citas; la bandeja lo refleja) |
| ONLINE_BOOKING-F10 | La clienta ve su reserva con su enlace | hecho |
| ONLINE_BOOKING-F11 | La clienta cancela su reserva con su enlace | hecho |
| ONLINE_BOOKING-F12 | Borrar los datos de una clienta (RGPD) | hecho |
| ONLINE_BOOKING-F13 | Ofrecer solo horas pegadas a otras citas | no hecho — falta el ajuste y el filtro de horas para la clienta (hub#2868) |
| ONLINE_BOOKING-F14 | La clienta cambia la hora de su reserva con su enlace | no hecho — falta la puerta pública del enlace y el bloque «Cambiar la hora» de la página (hub#2867) |

### ONLINE_BOOKING-F01 La clienta reserva desde la página de reservas
Estado: hecho
Actor: clienta (sin sesión); propietario o administrador, con la vista previa o con el asistente
Pantalla: Página de reservas (`/p/<negocio>/book`; en desarrollo, también la vista previa)
Pasos:
1. Abre la página del negocio, con su enlace o con **Reservar** de la página web del negocio: su nombre, su logo
   (el del negocio, desde la dirección del propio negocio; sin logo, solo el nombre), título, mensaje de bienvenida
   y color.
2. Elige uno o varios servicios (hasta 5) de los **reservables online**, con su precio (en la moneda del negocio,
   la de su país: «20,00 zł» en Polonia; agrupado desde cuatro cifras: «1.234,56 €»), con su tarifa como en el
   TPV («Desde 65,00 €», «65,00 € / hora», «Variable · 65,00 €» o «Gratis»), y su duración si Servicios los
   enseña («Mostrar precios», «Mostrar duración»; sin precios, tampoco la tarifa). El precio es el que se cobra: con su
   IVA si el negocio vende con los precios sin IVA (Ventas › Ajustes, «Precios con IVA incluido» apagado). Un servicio
   «Gratis» se reserva a 0, y a 0 llega a su cuenta en el TPV. Si no todos los profesionales cobran lo mismo, sale
   «Desde» con el precio más bajo.
3. Si el negocio lo permite, elige profesional entre los que hacen todos esos servicios, o «Sin
   preferencia». Con uno elegido, cada servicio que hace enseña el precio y la duración que tiene con esa persona, que son
   los que se reservan y se cobran.
4. Toca el día en el calendario, que se abre entero en el centro de la pantalla, y queda elegido sin pulsar más:
   salen las **horas libres** que la agenda daría a la clienta (horario del negocio, turno y ausencias del
   profesional, bloqueos, otras citas y el margen de sus servicios después de cada una; nunca dentro de la
   antelación mínima, más allá de la máxima, en el pasado ni encima de otra cita).
5. Escribe su nombre, su **móvil** (obligatorio), su email (si el negocio lo pide) y, si se permite, una nota.
6. Pulsa **Reservar**: la cita entra en la agenda con el origen «Reserva online», **Confirmada** o
   **Pendiente** según «Confirmar automáticamente las reservas de la clienta» (y siempre Pendiente si un
   servicio tiene «Requiere confirmación» en Servicios), y la clienta ve su número de cita (como APT-20261016-0003), el
   mensaje de confirmación, sus servicios con el precio al que quedan reservados, con su IVA como en la página, y su **enlace personal**.
Entra: los servicios reservables online (Servicios), los profesionales que los hacen (Servicios y Personal),
las horas libres y las reglas de reserva (Citas), las fichas de Clientes.
Sale: la cita (`appointment.appointment.created` y, si nace confirmada, `appointment.appointment.confirmed`),
la ficha de la clienta **enlazada por su teléfono** o creada si no existe (`customer.customer.created`, con
origen «web»), y el aviso `online_booking.booking.created`. Si la ficha no tiene email, el que escribió
queda como contacto de la cita (la ficha no se toca). Con «Sin preferencia», la cita es del primer
profesional (por orden de nombre) que tiene libre esa hora. Nada de lo que responde la página dice el nombre
de la ficha de ese móvil. Quien reserva desde dentro (propietario o administrador), con la vista previa o
pidiéndoselo al asistente («resérvale por internet, como lo haría la clienta…»: su tarjeta es la
confirmación), reserva con las mismas reglas que la clienta: nunca con las excepciones del mostrador.
Si falla: no se escribe nada. Lo que falta al pulsar **Reservar** (el servicio, la hora, el nombre, el móvil o el email) se dice en su sitio; la página apagada («Este negocio no acepta reservas online ahora mismo.»); un
servicio que no se reserva online; elegir profesional cuando el negocio no lo permite; la hora ya no está
libre o no cumple las reglas (el motivo de Citas); el móvil que no es un número válido; falta el email
obligatorio; una nota cuando el negocio no las admite; **límites anti-abuso**: más de 5 reservas en una hora
desde el mismo dispositivo («…Inténtalo más tarde o llama al negocio.») o más de 100 en una hora en el
negocio («…Inténtalo dentro de unos minutos.»), o más
reservas online próximas con el mismo móvil de las que permiten los Ajustes (3 de fábrica: «Este móvil ya
tiene reservas próximas…», sin decir cuántas); el campo oculto del formulario relleno, que solo rellena un robot
(«No hemos podido hacer esta reserva. Inténtalo de nuevo o llama al negocio.», sin decir por qué); la comprobación
invisible de reCAPTCHA, que no ve a una persona («No hemos podido comprobar que eres una persona. Vuelve a
intentarlo.»; si Google no contesta, la reserva entra igual). Dos clientas que reservan a la vez la misma hora del mismo
profesional: entra una y la otra recibe «Esa hora ya no está libre. Elige otra.». Con ese aviso a la vista, la
página vuelve a leer las horas libres del día: la ocupada desaparece y se queda lo que ya había escrito (nombre,
móvil, email y nota). Tocar otra vez el mismo día en el calendario también las vuelve a leer.
Si la respuesta del servidor no llega (la cobertura del teléfono va y viene): «No hemos podido confirmar si tu reserva se
hizo. Si vuelves a reservar no se duplicará.», con todo lo elegido y escrito; al volver a pulsar **Reservar**, si la
reserva ya se había hecho, sale esa, con su número y un enlace que la abre (el de la respuesta perdida deja de valer), con
«Sin preferencia» o con su profesional, y cuenta una sola vez para los límites. Si antes se cambia algo y ya se había
hecho, no se hace otra: «Tu reserva APT-… ya está hecha, tal como estaba antes de tus últimos cambios. Si vuelves a
reservar, tendrás otra; para cambiar esa, llama al negocio.».
Si el negocio ha cambiado el precio, la tarifa o la duración de un servicio elegido mientras reservaba, no se reserva: «Ha
cambiado el precio o la duración de un servicio mientras reservabas: la página ya lo muestra. Revísalo y vuelve a
reservar.». La página vuelve a leer los servicios y las horas libres, con lo que ya había elegido y escrito, y al pulsar
otra vez **Reservar** reserva con lo que enseña ahora. Lo que Servicios no enseña («Mostrar precios», «Mostrar duración»
apagados) no se compara.
Implicados: APPOINTMENT-F02, APPOINTMENT-F18, APPOINTMENT-F19, CUSTOMER-F10, CUSTOMER-F11, SERVICE-F10, ONLINE_BOOKING-F13,
WEBSITE-F10

### ONLINE_BOOKING-F02 Confirmar una reserva
Estado: hecho
Actor: responsable, propietario, administrador, asistente
Pantalla: Reservas
Pasos:
1. En una reserva **Pendiente**, pulsa **Confirmar** (o di «confirma la reserva de Ana de mañana»).
2. La cita pasa a **Confirmada** en la agenda, un aviso lo dice y su historial dice «Confirmada».
Entra: una reserva online pendiente (la página con la confirmación automática apagada, o un servicio que
requiere confirmación).
Sale: `appointment.appointment.confirmed`.
Si falla: «Esta cita ya no se puede confirmar: ya no está pendiente.»; si el nombre vale para varias
reservas, se dicen cuáles y se pide el número.
Implicados: APPOINTMENT-F03

### ONLINE_BOOKING-F03 Completar una reserva
Estado: hecho
Actor: responsable, propietario, administrador, asistente
Pantalla: Reservas
Pasos:
1. En una reserva **Confirmada** o **En curso**, pulsa **Completar**.
2. La cita pasa a **Completada** y un aviso lo dice. No cobra: el cobro es el de la agenda en el TPV.
Entra: una reserva online confirmada o en curso.
Sale: `appointment.appointment.completed`.
Si falla: «Esta cita no se puede completar en su estado actual.»
Implicados: APPOINTMENT-F08, APPOINTMENT-F17

### ONLINE_BOOKING-F04 Marcar que no se presentó
Estado: hecho
Actor: responsable, propietario, administrador, asistente
Pantalla: Reservas
Pasos:
1. Pasada la hora de la reserva, en una **Pendiente** o **Confirmada**, pulsa **No-show**.
2. La cita pasa a **No-show**, un aviso lo dice y el hueco queda libre.
Entra: una reserva online pendiente o confirmada cuya hora ya pasó.
Sale: `appointment.appointment.marked_no_show`.
Si falla: antes de su hora, «Todavía no es la hora de esta cita…»; en otro estado, «Esta cita no se puede
marcar como no presentada en su estado actual.»
Implicados: APPOINTMENT-F09

### ONLINE_BOOKING-F05 Cancelar una reserva
Estado: hecho
Actor: responsable, propietario, administrador, asistente
Pantalla: Reservas
Pasos:
1. Pulsa **Cancelar** en una reserva pendiente, confirmada o no presentada.
2. «¿Cancelar la reserva de Lucía (martes 14, 10:00)?» con el motivo opcional; pulsa **Cancelar la reserva**.
3. La cita pasa a **Cancelada** y un aviso lo dice, el hueco queda libre y el historial guarda quién y el motivo.
Entra: una reserva online pendiente, confirmada o no presentada, sin cobrar.
Sale: `appointment.appointment.cancelled`. Rechazar una reserva pendiente es cancelarla (el mercado: el
«rechazar» de una solicitud libera el hueco igual).
Si falla: «Esta cita ya no se puede cancelar en su estado actual.»; dentro del diálogo.
Implicados: APPOINTMENT-F05

### ONLINE_BOOKING-F06 Borrar una reserva
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Reservas
Pasos:
1. Pulsa **Borrar** y confirma «¿Borrar la reserva APT-…? Es mejor cancelarla, que conserva su historial.»
   (o pídeselo al asistente: su tarjeta es la confirmación).
2. La reserva desaparece de la bandeja y de la agenda (borrado lógico: el dato no se pierde).
Entra: una reserva online que no está en curso, completada ni cobrada.
Sale: `appointment.appointment.deleted`.
Si falla: una cita en curso, completada o cobrada no se borra («Esta cita no se puede borrar…»).
Implicados: APPOINTMENT-F11

### ONLINE_BOOKING-F07 Configurar la página de reservas
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Ajustes
Pasos:
1. Cambia los campos de **Página pública** y de **Reglas de reserva** y pulsa **Guardar**: «Configuración
   guardada.». Se guarda solo lo que cambia, todo junto o nada.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
2. El logo de la página es el del negocio: la nota «El logo de la página es el de tu negocio.» lleva con
   «Cambiar el logo» a **Ajustes › Negocio**, donde se sube.
3. En **Servicios reservables online**, toca el interruptor de un servicio: se guarda al momento en
   Servicios.
Entra: los ajustes guardados (o los de fábrica: página apagada, email no obligatorio, 3 reservas próximas por
móvil, elegir profesional y notas permitidos) y las reglas de Citas.
Sale: `online_booking.settings.updated` (si cambia algo de la página) y `appointment.settings.updated` (si
cambia una regla); el interruptor de un servicio, `service.service.updated`.
Si falla: un color que no es un código como #1A73E8, un número fuera de rango o un texto demasiado largo, debajo de su
campo; no se guarda nada. Como en las ventanas de formulario, el aviso se quita
en cuanto se cambia algo y el motivo de un campo en cuanto se corrige ese campo; los dos vuelven si el
siguiente intento también se rechaza. Un rechazo sin campo se quita con el primer cambio.
Implicados: APPOINTMENT-F19, SERVICE-F02, BASE-F134, ONLINE_BOOKING-F13, WEBSITE-F10

### ONLINE_BOOKING-F08 Ver y buscar las reservas
Estado: hecho
Actor: empleado (las de su agenda), responsable, propietario, administrador, asistente
Pantalla: Reservas
Pasos:
1. Abre **Reservas**: las citas con origen «Reserva online», las más recientes primero.
2. Busca por número, nombre, teléfono, email, servicio o profesional; filtra por columna desde el botón de
   filtros de la barra; ordena. Un nombre largo baja de línea entre palabras dentro de su columna; el día de la cita y cuándo se
   reservó se leen enteros, y si no caben sale antes la columna menos importante, que se lee al abrir la fila.
   Quien no ve el contacto de los clientes busca y filtra sin el teléfono ni el email: no le encuentran a nadie.
3. Una reserva concreta la da el asistente o la API por su número, o por la clienta y el día (por su teléfono
   o su email, solo a quien ve el contacto de los clientes).
Entra: las citas de Citas con origen «Reserva online» que la persona puede ver.
Sale: nada se escribe. La fila no abre nada por sí sola: lo que se hace con una reserva son sus acciones.
Si falla: «No se pudieron cargar las reservas» con **Reintentar**.
Implicados: APPOINTMENT-F27, BASE-F119

### ONLINE_BOOKING-F09 Seguir a la clienta cuando se fusionan dos fichas
Estado: hecho (lo hace Citas; la bandeja lo refleja)
Actor: sistema
Pantalla: ninguna (se ve en Reservas)
Pasos:
1. En **Clientes** se fusionan dos fichas.
2. Citas pasa las citas de la absorbida a la que queda (APPOINTMENT-F23); la bandeja enseña la reserva con
   la ficha que queda y el nombre que la clienta escribió al reservar. Esta app no guarda la ficha de la
   clienta: nada más que hacer, y su enlace sigue funcionando.
Entra: el aviso de Clientes con la ficha que queda y la absorbida, que entrega el relay del worker.
Sale: nada propio (el aviso de Citas, `appointment.appointment.reassigned`).
Si falla: Citas no se queda a medias y el relay lo reintenta solo.
Implicados: APPOINTMENT-F23, CUSTOMER-F13

### ONLINE_BOOKING-F10 La clienta ve su reserva con su enlace
Estado: hecho
Actor: clienta (sin sesión)
Pantalla: Página de reservas (la de su enlace, `/p/<negocio>/book/<enlace>`, en la dirección del negocio; tras
reservar, la propia página; en desarrollo, la vista previa)
Pasos:
1. Abre el enlace de su confirmación.
2. Ve de qué negocio es, con su nombre y su logo si lo tiene, como en la página de reservas; y el número, el estado,
   el día y la hora, los servicios con el precio al que se reservaron, con su IVA (si el negocio enseña los precios), el profesional, la política de cancelación y si todavía puede cancelar y hasta
   cuándo. Nunca el nombre de la ficha: quien tenga el enlace no averigua a quién pertenece un móvil.
3. Tras reservar, con **Ver mi reserva** en la propia página, el mensaje de confirmación se queda solo mientras la
   reserva sigue como nació: si el negocio ya la ha confirmado, ya no dice «El negocio la confirmará en breve» y
   basta su estado, **Confirmada**; si ya está cancelada, dice «Esta reserva está cancelada.».
Entra: el enlace que recibió al reservar; las reglas de cancelación de Citas.
Sale: nada se escribe. El enlace sigue valiendo, y diciendo de qué negocio es, aunque el negocio apague la página.
Si falla: un enlace que no existe, revocado, de una reserva borrada o de otro negocio: «Esa reserva no existe o su
enlace ya no es válido.», sin el nombre ni el logo de ningún negocio. La dirección del enlace con el nombre de otro
negocio, o en la dirección de otro, no abre ninguna página.
Implicados: APPOINTMENT-F06

### ONLINE_BOOKING-F11 La clienta cancela su reserva con su enlace
Estado: hecho
Actor: clienta (sin sesión)
Pantalla: Página de reservas (la de su enlace, `/p/<negocio>/book/<enlace>`, en la dirección del negocio; tras
reservar, la propia página; en desarrollo, la vista previa)
Pasos:
1. Desde su enlace pulsa **Cancelar la reserva**, confirma el número y el momento de la cita y puede escribir un motivo.
2. Pulsa de nuevo **Cancelar la reserva** en la confirmación. Se aplica la política de Citas: «Permitir que la clienta
   cancele su cita» y «Antelación mínima para cancelar». La cita queda **Cancelada**, la página dice «Esta reserva está
   cancelada.», deja de decir que está confirmada o recibida y no vuelve a ofrecer la acción; el historial guarda «Lo
   pidió la clienta».
Entra: el enlace de una reserva pendiente o confirmada, sin cobrar.
Sale: `appointment.appointment.cancelled`.
Si falla: «La cancelación online no está disponible. Ponte en contacto con el negocio.»; «Esta cita solo se
puede cancelar online con 24 horas de antelación…»; si su hora ya ha llegado, tenga la antelación que tenga, «Esta
cita ya ha empezado y no se puede cancelar online…»; una ya cancelada o completada, el motivo de Citas.
Implicados: APPOINTMENT-F06, APPOINTMENT-F19, ONLINE_BOOKING-F14

### ONLINE_BOOKING-F12 Borrar los datos de una clienta (RGPD)
Estado: hecho
Actor: sistema
Pantalla: ninguna (se ve en Reservas)
Pasos:
1. En **Clientes** se borran los datos personales de una ficha.
2. Citas vacía sus citas (APPOINTMENT-F24); esta app **revoca sus enlaces** (dejan de funcionar) y olvida el
   rastro del dispositivo con el que reservó. Repetirlo no cambia nada más.
Entra: el aviso de Clientes con la ficha borrada, que entrega el relay del worker.
Sale: nada propio: la reserva queda sin nombre en la bandeja y su enlace ya no abre nada.
Si falla: el relay reintenta la reacción sola; no se queda a medias.
Implicados: APPOINTMENT-F24, CUSTOMER-F16

### ONLINE_BOOKING-F13 Ofrecer solo horas pegadas a otras citas
Estado: no hecho — falta el ajuste en las reglas de reserva y el filtro de horas para la clienta (hub#2868)
Actor: propietario, administrador, asistente (lo activan); clienta (lo nota en la página y por WhatsApp)
Pantalla: Ajustes, Página de reservas
Pasos:
1. El interruptor «Ofrecer solo horas pegadas a otras citas» está apagado de fábrica y se guarda con **Guardar**,
   como las demás reglas de reserva: desde **Ajustes › Reglas de reserva** de Reservas online (ONLINE_BOOKING-F07)
   y desde **Ajustes** de Citas (APPOINTMENT-F19), que es donde vive la regla, compartida con WhatsApp. Su ayuda
   avisa de que puede reducir las horas libres que ven las clientas, y de que las horas solo salen cada «Intervalo
   entre huecos»: si una cita termina fuera de esa cuadrícula, detrás de ella no queda ninguna hora pegada, y un
   intervalo más pequeño (por ejemplo, 5 minutos) encaja mejor.
2. Encendido, en un día con citas o bloqueos del profesional, la clienta solo ve las horas pegadas a ellos: las que
   empiezan justo al acabar una cita (con su margen) o un bloqueo, o al principio de un tramo en que trabaja el
   profesional; y las que terminan justo antes de una cita (dejando el margen de la nueva) o un bloqueo, o al final
   de un tramo. Las horas sueltas entre dos citas, que dejan un hueco que no se puede vender, no se ofrecen. El
   filtro solo conserva las horas candidatas del «Intervalo entre huecos»; no añade horas fuera de esa cuadrícula:
   si una cita termina a una hora que no es candidata (con 15 minutos, una cita de 10:00 a 10:45 con 5 minutos de
   margen deja libre a las 10:50, que no sale), detrás de ella no se ofrece ninguna hora pegada. Con «Sin
   preferencia», la hora se ofrece si se le ofrecería a algún profesional eligiéndolo a él (con las reglas de este
   paso y del paso 3), y la reserva va al primero de esos por orden de nombre; no al primero que la tiene libre,
   como hace ONLINE_BOOKING-F01 con el interruptor apagado, porque caería en quien la tiene suelta y dejaría el
   hueco que el ajuste quiere evitar. Igual por WhatsApp.
3. En un día sin citas ni bloqueos del profesional se ofrecen todas las horas libres, como con el interruptor apagado.
4. Vale para la página de reservas y para la automatización de WhatsApp (APPOINTMENT-F18); la agenda del mostrador
   sigue viendo todas las horas (APPOINTMENT-F02).
Entra: las horas libres, las citas, los bloqueos y los márgenes de Citas (APPOINTMENT-F02) y el ajuste.
Sale: nada propio: el ajuste viaja en el guardado de ONLINE_BOOKING-F07 y de APPOINTMENT-F19 (`appointment.settings.updated`).
Si falla: si ninguna hora cabe pegada, la página enseña el estado de día sin horas que ya tiene; el mostrador no
cambia. Un rechazo al guardar el ajuste, debajo de su campo, como en ONLINE_BOOKING-F07 y APPOINTMENT-F19.
Implicados: ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, APPOINTMENT-F02, APPOINTMENT-F18, APPOINTMENT-F19

### ONLINE_BOOKING-F14 La clienta cambia la hora de su reserva con su enlace
Estado: no hecho — falta la puerta pública del enlace y el bloque «Cambiar la hora» de la página (hub#2867); el movimiento con sus reglas ya existe (APPOINTMENT-F06)
Actor: clienta (sin sesión)
Pantalla: Página de reservas (la de su enlace, `/p/<negocio>/book/<enlace>`, en la dirección del negocio; tras
reservar, la propia página; en desarrollo, la vista previa)
Pasos:
1. Desde su enlace pulsa **Cambiar la hora** y elige un día y una hora libre de sus mismos servicios y profesional,
   como al reservar; la página enseña si todavía puede cambiar la hora y hasta cuándo, el mismo plazo que para
   cancelar.
2. Confirma el cambio con el número y el nuevo día y hora. Se aplica la misma política que para cancelar
   (ONLINE_BOOKING-F11): «Permitir que la clienta cancele su cita» y «Antelación mínima para cancelar»; la hora
   nueva sigue además las reglas de mover de Citas (APPOINTMENT-F06), las mismas que una reserva de la clienta.
   La cita conserva su número, sus servicios y su estado, y el historial guarda «Lo pidió la clienta».
Entra: el enlace de una reserva pendiente o confirmada, sin cobrar, que todavía puede cancelarse (ONLINE_BOOKING-F11).
Sale: `appointment.appointment.rescheduled`.
Si falla: una ya cancelada, completada, cobrada o fuera del plazo de cancelar no ofrece la acción; si el plazo
vence con la página abierta, o Citas rechaza la hora nueva, el rechazo sale dentro de su confirmación; un enlace
que no existe, el aviso de F10.
Implicados: ONLINE_BOOKING-F11, APPOINTMENT-F06, APPOINTMENT-F19

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien habla) y la
API, con las mismas reglas y permisos. Una reserva se nombra por su id, su número (`APT-…`) o **como lo dice
una persona**: la clienta (nombre, teléfono o email; el teléfono y el email, solo quien ve el contacto de los
clientes) y el día («la de Ana de mañana»); sin día, su próxima
reserva online. Si vale para varias, se dicen cuáles y se pide el número. Por voz, las de la página se piden
como «la reserva de internet de Olga» o «lo que tengo en la bandeja». Dicha con palabras, la tarjeta del asistente
enseña la reserva que encuentra, como la nombra la agenda («Lucía Pérez · martes, 5 de marzo de 2030 · 10:00 · Ana
López»), nunca las palabras dichas; si lo dicho vale para varias o para ninguna, no sale tarjeta y el asistente pregunta
cuál. El «sí» vale solo para la reserva que enseñó la tarjeta: si antes de confirmar las palabras pasan a nombrar otra,
no se toca ninguna y sale la tarjeta nueva.

### Lo que ofrece: consultas

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las reservas online, con búsqueda, filtros y orden, en páginas (hasta 100) | ver reservas | F08 | `online_booking.booking.list` |
| Una reserva (el teléfono y el email de la clienta, solo a quien ve el contacto de los clientes) | ver reservas | F08 | `online_booking.booking.get` |
| La reserva que se confirma, se completa, se marca no presentada, se cancela o se borra, dicha por su número o por la clienta y el día: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla (no es herramienta del asistente) | confirmar, cambiar o borrar reservas | F02–F06 | `online_booking.booking.find` |
| La configuración de la página y las reglas de reserva | ver reservas | F07 | `online_booking.settings.get` |
| Página, servicios, horas libres y reserva por enlace (públicas) | `online_booking.public` | F01, F10 | `online_booking.public.page`, `.services`, `.slots`, `.booking` |

### Lo que ofrece: acciones

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Confirma | confirmar reservas (+ cambiar citas) | F02 | `online_booking.booking.confirm` |
| Completa | cambiar reservas (+ cambiar citas) | F03 | `online_booking.booking.complete` |
| Marca no presentada | cambiar reservas (+ cambiar citas) | F04 | `online_booking.booking.no_show` |
| Cancela, con motivo | cambiar reservas (+ cambiar citas) | F05 | `online_booking.booking.cancel` |
| Borra | borrar reservas (+ borrar citas) | F06 | `online_booking.booking.delete` |
| Guarda la configuración (y las reglas de Citas) | ajustes (+ ajustes de Citas para las reglas) | F07 | `online_booking.settings.update` |
| Reserva y cancela desde la página (públicas) | `online_booking.public` | F01, F11 | `online_booking.public.book`, `.cancel` |

No-show, cancelar y borrar son de **riesgo alto** para el asistente: su tarjeta pide la confirmación antes de
hacerlo, sin preguntarlo antes en el chat (BASE-F97). Las acciones de
la bandeja las hace Citas con el permiso de quien actúa: hace falta el de esta app **y** el de Citas.

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `online_booking.booking.created` | Una clienta reserva desde la página | La cita (`appointment_id`), su número, la clienta y la hora; nunca notas |
| `online_booking.settings.updated` | Guardar la configuración con algún cambio de la página | Nada |

El resto de hechos (confirmada, cancelada, completada, no presentada, borrada) son los avisos de Citas.

### A qué reacciona

| Aviso de otra app | Qué hace | Flujos |
|---|---|---|
| `customer.customer.erased` (Clientes) | Revoca los enlaces de las reservas de esa ficha y olvida la huella del dispositivo | F12 |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver reservas (las de su agenda, si solo ve la suya en Citas) | sí | sí | sí | sí | `online_booking.view_booking` |
| Cambiar reservas (completar, no-show, cancelar) | sí | sí | sí | no | `online_booking.change_booking` |
| Confirmar reservas | sí | sí | sí | no | `online_booking.confirm_booking` |
| Borrar reservas | sí | sí | no | no | `online_booking.delete_booking` |
| Configurar la página | sí | sí | no | no | `online_booking.manage_settings` |
| Probar la página pública (vista previa) | sí | sí | no | no | `online_booking.public` |
| Ver el teléfono y el email de la clienta (permiso de dato de la plataforma, BASE-F119) | sí | sí | sí | sí | `base.view_customer_contact` |

La página de reservas no pide sesión: quien la abre tiene `online_booking.public` y nada más, también si es alguien
del equipo con su sesión abierta.

## Para quien lo mantiene

- **El contacto de la clienta** (BASE-F119): `customer_phone` y `customer_email` de `BookingRow` (y de `BookingOut`,
  que la hereda) son los campos `PHONE` y `EMAIL` de `apps/customer/schemas/contact.py`, con la marca
  `CUSTOMER_CONTACT`: live los da nulos a quien no tiene `base.view_customer_contact`, en todas las puertas. La cita
  los sigue guardando. La búsqueda de la bandeja, su filtro por clienta y la clienta de `BookingRefIn` (las seis
  órdenes y lecturas que nombran una reserva) miran el teléfono, el email y el texto de búsqueda de la ficha con
  contacto solo si quien llama ve el contacto (`sees_contact` de Clientes); si no, el nombre de la cita y el texto
  de la ficha sin contacto. Las operaciones públicas buscan la ficha por el ORM y no responden contacto: no
  cambian. Tests: `tests/test_queries_contact.py`, por la ruta real y con una persona de verdad.
- **Decisión de diseño** (ver «Decisiones de mercado»): Reservas online **no guarda reservas propias**. Una
  reserva online es una cita de Citas con `source = "online"`; esta app es la configuración de la página, la
  bandeja sobre esas citas, las operaciones públicas y el enlace de la clienta. Nada duplicado: estados,
  numeración, horas libres, antelaciones, confirmación automática y política de cancelación son de Citas;
  qué servicio se reserva online, de Servicios (`Service.allow_online_booking`); la ficha, de Clientes.
- **`requires = ["appointment", "customer", "service", "staff"]`**: lee las citas, busca y crea fichas, lee
  el catálogo y los profesionales de un servicio (`appointment.queries.booking.bookable_members`, que devuelve
  fichas de Personal). Escribe en ellas solo por sus operaciones: `appointment.appointment.create`,
  `.confirm`, `.complete`, `.mark_no_show`, `.cancel`, `.delete`, `.update` (solo el email que tecleó la
  clienta como contacto de la cita, si su ficha no tiene), `appointment.settings.update`,
  `appointment.availability.slots` y `customer.customer.create`. El interruptor de un servicio en Ajustes
  lo guarda la página con `service.service.update`, con el permiso de quien lo toca.
- Modelos (UUIDv7, sin `hub_id`): `Settings` (una fila; sin ella, los de fábrica) y `Booking` (una por cita
  reservada desde la página: la cita, el hash del enlace y la huella del visitante). Cada negocio tiene su propia
  BD, así que la fila única de `Settings` (y las `Booking`) es la de ese negocio.
- **El logo** es el del negocio (BASE-F134): la app no guarda ninguno. `logo_url` de `public.page`,
  `public.booking` y `public.cancel` es la dirección que da `base.queries.business_logo.logo_url`, servida desde la
  dirección del negocio, la única de la que la CSP de la página carga imágenes. El logo que un negocio había subido
  aquí no se copia: una migración de esquema no lee ni escribe ficheros del negocio, así que se vuelve a subir una vez
  en los datos del negocio. `Settings.logo` salió del modelo (`0003_settings_without_logo`) y su columna sigue en la
  base, con su valor por defecto en la base, para el código del despliegue anterior: se borra en un despliegue
  posterior, como la de `logo_url`, que ya no lee nadie.
- **Operaciones públicas**: permiso `online_booking.public` (contrato arriba). Para lo que piden a otras
  apps usan `delegated(ctx)`: el mismo contexto con los permisos justos de Citas, Clientes, Servicios,
  Horarios y Personal (como `appointment.queries.agenda.reader`), y como actor «online booking» cuando no hay
  persona. La reserva va con `source = "online"`: Citas aplica la antelación, la ventana y que la clienta
  nunca solapa, y decide Pendiente o Confirmada.
- **Ficha por teléfono**: el móvil se normaliza a E.164 (`base.phones`); entre las fichas vivas con
  ese número gana la de nombre igual (sin acentos ni mayúsculas) y, si no, la primera por nombre; sin
  ninguna, se crea con `customer.customer.create` (origen `website`). La página nunca cambia una ficha que
  ya existe.
- **«Sin preferencia»**: se prueba con cada profesional que hace los servicios, por orden de nombre, cada
  intento en su punto de guardado; gana el primero que Citas acepta. Si ninguno, el motivo común o «Esa hora
  ya no está libre» (`online_booking.time_taken`).
- **Concurrencia**: `public.book` bloquea primero la fila de `Settings` (`page_settings(lock=True)`): las
  reservas públicas del hub van una tras otra, así que los límites por dispositivo, por negocio y por móvil
  y la ficha de un móvil nuevo se deciden sobre lo que escribió la anterior (sin fichas duplicadas). Además,
  Citas bloquea la ficha del profesional antes de juzgar el hueco. Las fichas vivas con el móvil se bloquean
  en la misma lectura que las encuentra y por id, en el orden en que las bloquea una fusión: una fusión en
  Clientes que llega a mitad de la reserva la espera y después mueve la cita a la ficha que se queda (antes,
  la que caía entre leer y bloquear dejaba la reserva en 404 `customer.customer_unavailable`). Guardar los
  Ajustes bloquea su fila: dos guardados a la vez conservan lo de cada uno. Cancelar con el enlace no bloquea
  nada propio: Citas bloquea la cita al anularla, y de dos cancelaciones a la vez entra una y la otra recibe
  409 `appointment.cannot_cancel` (`tests/test_concurrency.py`, con hilos y sesiones reales).
- **Límites**: 5 por visitante y hora y 100 por negocio y hora (429; constantes de `services/public_booking.py`), y las
  próximas por móvil de los Ajustes (409; 3 de fábrica); se cuentan sobre `Booking` y las citas, en la
  transacción de la reserva.
- **Reloj**: el de Citas (`apps.appointment.queries.business.now`, `base.business.business_zone`); los tests lo fijan.
- Las reacciones (`events.py`) las entrega el relay del outbox del worker (`base/relay.py`);
  `tests/test_relay.py` las prueba de punta a punta con el bucle real del worker y el aviso real de Clientes.
  Sus dos avisos no los escucha ninguna app salvo Automatizaciones, que se apunta a todos (`"*"` en
  `apps/flow/events.py`); lo que hace con ellos es de FLOW-F21, que sigue `parcial`.
- **Tarjeta de confirmación del asistente** (BASE-F97, hub#673): nombra el registro que una escritura señala
  por su id con las marcas `refers` de Citas (`AN_APPOINTMENT`, `A_SERVICE`, `A_MEMBER` de
  `apps/appointment/schemas/fields.py`), leídas como quien pregunta: la reserva (el `id` de `BookingRefIn`, en
  confirmar, completar, no presentada, cancelar y borrar) por su `label` con `appointment.appointment.get`,
  titulada «Reserva» como la lista; cada servicio de `service_ids` por su nombre con `service.service.get`, y
  el profesional (`staff_id`) por su nombre completo con `staff.member.detail`, en `public.book`. Sin el
  permiso de ver la agenda, o con la reserva borrada o de otro negocio, la tarjeta la deja fuera. Ninguna
  escritura lleva listas cerradas.
- **La reserva dicha con palabras, como la encontrará la escritura** (hub#3364, BASE-F97): el número (`number`) y la
  clienta (`customer`, con su día `date`) de `BookingRefIn` llevan la marca que los lee con
  `online_booking.booking.find` (`queries/said.py`, sin herramienta ni ruta), que busca con `find_booking`, la misma
  función de las cinco escrituras, y nombra la reserva con la etiqueta de la agenda (`appointment_label` de Citas). Las
  cinco escrituras la declaran como `check`: unas palabras que valen para varias reservas o para ninguna vuelven al
  modelo (`online_booking.booking_ambiguous`, `online_booking.booking_not_found`) sin tarjeta, y la huella de la tarjeta
  lleva el id encontrado. La lectura pide uno de los permisos de las escrituras que comprueba (confirmar, cambiar o
  borrar reservas) y no el de ver la bandeja, comprobado dentro (`OPEN_OPERATIONS` de
  `tests/test_guardrails_permissions.py`); quien solo ve su agenda en Citas no encuentra la de otro profesional. Junto
  al id no se leen ni se enseñan las palabras, ni la clienta junto al número, porque la escritura toma la reserva por
  ellos (`unless`). Pruebas: `tests/test_said.py` y `tests/test_assistant_said_records.py`.

### Contrato con la página pública (para `base`)

La página sin sesión (`/p/<slug>/book` en el host del hub) la sirve la puerta pública de `base`
(`base/public_door.py`), que la app pide en su `LiveAppConfig` con `public_pages = {"book": "online_booking.public"}`:
`GET /p/<slug>/book` es el HTML del shell, que pinta `PublicBookingPage.vue` (la ruta `/p/:slug/book` de esta app), y
sus llamadas van a `POST /p/<slug>/api/<operación>`. Esta app le da las operaciones:

| Qué | Operación | Entrada → salida |
|---|---|---|
| Textos y reglas de la página | `online_booking.public.page` | nada → nombre del negocio, enlace de privacidad, título, bienvenida, color, logo, email obligatorio, elegir profesional, notas, política de cancelación, antelaciones, si la clienta puede cancelar, zona horaria |
| Servicios reservables online | `online_booking.public.services` | búsqueda, página (≤ 100) → servicios con categoría, precio y su tarifa (`pricing_type`) y duración (o `null` si Servicios no los enseña), los de «Sin preferencia» (`from` con el más bajo si no todos cobran igual), y sus profesionales, cada uno con su precio y su duración (vacío si no se elige) |
| Horas libres | `online_booking.public.slots` | servicios, día, profesional opcional → horas (con los profesionales libres si se elige) |
| Reservar | `online_booking.public.book` | servicios, profesional opcional, hora de pared, nombre, móvil, email, nota, campo trampa vacío y lo que la página enseñó de cada servicio (`shown_terms`: precio, tarifa y duración, con el profesional elegido o «Sin preferencia»; si ya no es así, 409 `online_booking.shown_changed`, con la pieza común `base/as_shown.py`; fuera del OpenAPI y de las herramientas del asistente, como el campo trampa: el asistente no lo manda y no se compara, y lee en su respuesta el precio y la duración reservados) → número, estado, hora, servicios con el precio reservado, profesional, mensaje y **`token`** (se enseña una vez) |
| Ver la reserva | `online_booking.public.booking` | `token` → nombre y logo del negocio, número, estado, hora, servicios con el precio reservado, profesional, si puede cancelar y hasta cuándo (nunca el nombre de la ficha) |
| Cancelar | `online_booking.public.cancel` | `token`, motivo → la reserva cancelada, con lo mismo que da `public.booking` |

Cómo las expone la plataforma (la puerta pública `/p/` de `base`):

- **Contexto**: `base` llama a la operación en el propio proceso, sin ruta ninja anónima, con
  `OperationContext(scope=<hub del Host>, actor=None, permissions={"online_booking.public"}, request=<la
  petición>)`, también si quien la abre tiene sesión. Solo corre las operaciones de esta app que piden justo ese
  permiso; cualquier otra, un `<slug>` que no es el del Host o la app apagada en el negocio, 404. El hub lo da el
  Host y el visitante, la petición; del cuerpo JSON sale solo la entrada de la operación. Las llamadas llevan el
  token CSRF que deja el HTML de la página. El HTML lleva además el dinero del negocio (bloque `public-door`): la
  clienta no tiene sesión para leer `base.business.get`.
- **Permiso**: `online_booking.public` no lo tiene ningún rol salvo propietario y administrador (para la
  vista previa); el empleado y el responsable no. La operación pública se apoya, para lo que pide a Citas,
  Clientes y Servicios, en un contexto delegado con solo lo que necesita (reservar, ver horas, crear o
  buscar la ficha, cancelar), nunca en el de un rol.
- **Visitante**: los límites por dispositivo se cuentan con una huella del visitante (HMAC con la
  `SECRET_KEY` de la última IP de `X-Forwarded-For`, la que añade el ALB, o de `REMOTE_ADDR` sin proxy). La
  IP no se guarda.
- **Antispam de la página**: el campo trampa (honeypot) es `website` de `online_booking.public.book`, fuera del
  OpenAPI y de las herramientas del asistente: la página lo lleva fuera de la vista, vacío y fuera del alcance del
  teclado y de los lectores de pantalla; relleno, la reserva entera se rechaza (422 `invalid_payload`, sin campo y sin
  decir por qué) antes de leer ni escribir nada. Con `RECAPTCHA_ENABLED` (apagado de fábrica; las claves de
  erplora.com), la reserva lleva además el token de reCAPTCHA Enterprise de la acción `online_booking_public_book` en
  `recaptcha_token` (`base.public_recaptcha.RecaptchaIn`, fuera del OpenAPI y de las herramientas del asistente), y la
  puerta pública lo evalúa antes de reservar: 400 `recaptcha_failed` si Google no ve a una persona; si Google no
  contesta, la reserva entra. Solo en la puerta: la vista previa y el asistente reservan sin token, y las lecturas de la
  página nunca lo piden. La página espera además tres segundos desde que se abre antes de
  enviar una reserva; los límites de esta app no dependen de ninguna de estas medidas.
- **Enlace personal**: `token` de 43 caracteres (`secrets.token_urlsafe(32)`); se guarda solo su hash
  (SHA-256). Su dirección es `/p/<slug>/book/<token>`: la puerta sirve en ella el mismo HTML que en `/p/<slug>/book`
  (`GET /p/<slug>/<página>/<clave>`, con la clave en un solo segmento de letras, cifras, `-` y `_`), sin leer la clave
  ni decir si abre algo, y la ruta `/p/:slug/book/:token` de esta app pinta `PublicBookingPage.vue`, que pasa el token
  a `public.booking`/`public.cancel` en el cuerpo, nunca en una query string. La dirección, con el token, queda como
  cualquier otra en el registro de acceso del servidor y del balanceador, y en el aviso «Not Found» de Django si da 404.
  El token de otro negocio no existe en la base de este: da lo mismo que uno inventado.
  Las rutas de sesión de esta app (`/api/online_booking/public/booking?token=…`, solo dueño y administrador,
  para la vista previa) lo llevan en la query: aceptado, porque no son la puerta pública.
- **Enlace con la página apagada**: ver y cancelar con el enlace siguen funcionando aunque el negocio apague
  la página (la reserva sigue siendo de la clienta); reservar, no.
- **Errores**: el sobre único `{"error": {"code", "message", "fields"?}}` en el idioma del visitante; 404
  `online_booking.page_disabled` y `online_booking.booking_not_found`, 409 con el código de Citas o de esta
  app, 422 por campo y 429 `online_booking.too_many_bookings` / `online_booking.busy`.
- **Privacidad**: `online_booking.public.page` da el nombre del negocio (`business_name`, el que registró en
  erplora.com, leído de `base.business.get` como la plataforma; vacío en una demo), que decide sobre los datos de la
  clienta, y el enlace del aviso (`privacy_policy_url`, la política de privacidad de ERPlora en
  `<SAAS_URL>/legal/privacy/`, que trata esos datos por encargo del negocio). La página pinta junto a **Reservar** el
  aviso con el nombre del negocio y ese enlace. De lo demás del negocio no da nada.
- **De quién es el enlace**: `public.booking` y `public.cancel` dan el mismo nombre del negocio (`business_name`) y la
  dirección de su logo (`logo_url`, vacía sin logo) que `public.page`, de la misma pieza (`LinkOwnerOut` de
  `public_page.py`); el logo es el del negocio y sale aunque la página esté apagada. Un enlace que no existe da
  el 404 `online_booking.booking_not_found` sin nada del negocio.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/pages/BookingsPage.vue` (bandeja), `SettingsPage.vue`, `PublicBookingPage.vue` (la página de reservas,
  sin sesión) y `PreviewPage.vue`: el recorrido de la clienta, que es la vista previa del equipo (solo en desarrollo)
  y, con la puerta de `PublicBookingPage.vue` (`PUBLIC_DOOR`, `frontend/lib/door.ts`: llamadas, dinero y textos de la
  clienta), la página de reservas. `PersonalBooking.vue` carga y anula la reserva del enlace personal;
  `PublicHeader.vue` de la plataforma (`base/frontend/components/`) pinta la identidad del negocio, `PublicBookingSubmit.vue` el aviso de privacidad, el campo
  trampa y el envío, `BookingResult.vue` la confirmación y los datos de la reserva, y `CancelDialog.vue` la
  confirmación de anular, tanto en la bandeja como en el enlace. La de la clienta la abre `BookingResult.vue`, la
  misma justo después de reservar y desde su enlace, y la anulación por el enlace es `composables/useCancelByLink.ts`
  en las dos páginas.
- Los estados permitidos y el reloj se leen de `apps/appointment/frontend/lib/states.ts` y `clock.ts`: las
  mismas reglas que la agenda, sin copiarlas.
- Datos solo por `useLive`/`useCommand` (el recorrido de la clienta, por el cliente de la API o el de la puerta: lo
  público no se sigue en vivo); listas en ventanas de 100.

## Lo que queda fuera

- **Verificar el móvil con un código (SMS o WhatsApp)**: falta un canal de envío; hasta entonces, cualquiera
  que sepa un teléfono puede reservar a su nombre (la cita sale con el nombre de esa ficha). Los límites
  frenan el abuso, no la suplantación.
- **Bloquear a una clienta** para que no reserve online (Fresha, Timely): el bloqueo es una marca de la ficha
  y le toca a Clientes; la confirmación manual es hoy la válvula.
- **Elección de profesional obligatoria** (el tercer modo de Timely) y el reparto por turnos o la
  reasignación dinámica de Fresha: hoy, elegir o «sin preferencia» (el primero libre por orden de nombre), o
  que asigne el negocio.
- **Avisos a la clienta** (confirmación, recordatorio, cancelación por email o WhatsApp), **depósito o cargo
  por no presentarse**, **lista de espera** y **calendario externo**: fuera del MVP.

## Lo que NO hace, a propósito

- No guarda reservas ni estados propios: la reserva es la cita.
- No reserva para la clienta desde dentro: eso es «Añadir cita» de la agenda (APPOINTMENT-F01).
- No retiene un hueco mientras la clienta decide.
- No cambia una ficha de Clientes que ya existe desde la página.
- No guarda la ficha de la clienta: al unir dos fichas, Citas pasa sus citas a la que queda (APPOINTMENT-F23).

## Decisiones de mercado (2026-10-15)

Las dudas de diseño, resueltas con la skill `market-decision` (al menos 8 referencias cada una; (F) página
leída, (S) solo el extracto del buscador).

| Duda | Gana | Referencias |
|---|---|---|
| ¿La reserva online es una cita de la agenda (que ocupa el hueco) o una solicitud aparte que se convierte al aceptarla? | **Una cita de la agenda desde el primer momento**, Pendiente si el negocio confirma a mano, Confirmada si no (ajuste, automática de fábrica); la bandeja lista las pendientes; rechazar = cancelar (libera el hueco). Una solicitud aparte duplica la lógica de huecos y abre la doble reserva | Square (F) squareup.com/help/us/en/article/8444-accept-or-decline-appointments · Odoo (F) odoo.com/documentation/18.0/applications/productivity/appointments.html · SimplyBook.me (F) help.simplybook.me/wiki/Approve_Bookings_custom_feature · Cal.com (F) cal.com/docs/how-to-guides/how-to-set-up-requires-confirmation · Wix Bookings (S) support.wix.com/en/article/wix-bookings-requiring-approval-for-appointments · Vagaro (F) vagaro.com/learn/the-quickstart-guide-to-vagaro · MyTime (S) help.mytime.com/support/solutions/articles/31000175045 · Booksy (F) biz.booksy.com/blog/don-t-overpay-for-your-booking-system · foro: Calendly (F) community.calendly.com/how-do-i-40/approve-bookings-5906, Square (F) community.squareup.com/t5/Questions-How-To/Is-there-a-way-to-make-it-so-that-I-have-to-accept-an/m-p/123405 |
| ¿Qué pide el formulario y cómo se reconoce a la clienta? | **Nombre y móvil obligatorios, email opcional** (ajuste); la ficha se reconoce por el **móvil en E.164**, se enlaza o se crea, y la página nunca cambia una ficha que existe; sin código SMS en la v1 | Fresha (F) fresha.com/help-center/knowledge-base/online-presence/102398-learn-how-clients-book-appointments-online · Square (S) community.squareup.com/t5/Questions-How-To/Appointments-Client-Code-needed-to-book-online/m-p/130880 · Mangomint (F) mangomint.com/learn/online-booking-from-the-clients-perspective · Timely (S) help.gettimely.com/article/827-client-login-faq · Acuity (F) acuityscheduling.com/learn/how-clients-book-with-acuity · Microsoft Bookings (F) learn.microsoft.com/en-us/microsoft-365/bookings/define-service-offerings · Google Calendar (F) support.google.com/calendar/answer/10729749 · SimplyBook.me (S) tech-support.simplybook.me/t/719-cant-book-using-new-simplybook-account-client-phone-value-is-wrong/725 · foro: Square, fichas duplicadas (S) community.squareup.com/t5/Appointments-Bookings/Customer-Profile-Duplication/td-p/829070 |
| ¿Qué antiabuso lleva la página pública? | **Límite de reservas próximas por móvil (ajuste), límite por dispositivo y hora, límite por negocio y hora, y la confirmación manual como válvula**; campo trampa en la plantilla, y reCAPTCHA Enterprise invisible al reservar, el mismo de erplora.com (si Google no contesta, la reserva entra). Sin SMS por reserva (coste). Bloquear clienta, a Clientes | SimplyBook.me (F) help.simplybook.me/wiki/Anti-Fraud/Spam_Protection_Custom_Feature · Cal.com (F) cal.com/help/event-types/booker-active-booking-limit · Fresha (F) fresha.com/help-center/knowledge-base/clients/346-block-clients-from-booking · Timely (S) help.gettimely.com/hc/en-gb/articles/4410438923031-How-to-block-a-client · Calendly (F) calendly.com/help/abuse-prevention · Google Calendar (F) support.google.com/calendar/answer/11902347 · Square (F) squareup.com/help/us/en/article/5351-manage-your-square-appointments-account-settings · Vagaro (F) vagaro.com/pro/updates/limit-customer-booking · Microsoft Bookings (F) learn.microsoft.com/en-us/microsoft-365/bookings/define-service-offerings |
| ¿A qué política de privacidad enlaza el formulario de reserva? (2026-11-19) | **A la de ERPlora en erplora.com, junto al nombre del negocio**: el negocio decide sobre los datos de su clienta y ERPlora los trata por su encargo, como dice esa política. Es lo de las herramientas en las que el responsable es el negocio (Square, Calendly, SimplyBook.me; Microsoft Bookings, sin enlace propio, nombra al negocio); los marketplaces (Fresha, Booksy, Treatwell) enlazan la suya porque el responsable son ellos. Un enlace propio del negocio (Microsoft Bookings, Appointedd) sería un ajuste nuevo: no entra en esta versión | Square (S) squareup.com/legal/privacy-no-account-archive · foro Square (S) community.squareup.com/t5/Using-Square/Privacy-Policy-Link-when-booking-appointment/td-p/304895 · Calendly (S) calendly.com/privacy · SimplyBook.me (S) ovhi.simplybook.me/en/gdpr-compliance · Microsoft Bookings (S) github.com/microsoftgraph/microsoft-graph-docs-contrib/blob/main/api-reference/beta/resources/bookingpagesettings.md · Appointedd (F) support.appointedd.com/en/articles/1856059-how-to-link-your-privacy-policy-in-your-online-booking-tools · Setmore (S) support.setmore.com/en/articles/490929-add-booking-policy-terms-conditions · Fresha (S) terms.fresha.com/partner-terms · Booksy (S) booksy.com/en-ie/p/information-obligation · Treatwell (S) treatwell.es/en/info/privacy-policy |
| ¿El logo de la página es una dirección o una imagen que se sube? ¿Y las direcciones ya guardadas? (2026-11-19) | **Una imagen que se sube**, con **Cambiar** y **Quitar**, servida desde la dirección del negocio, la única que deja cargar la CSP de la página; hoy es la del logo del negocio, que se sube una vez en sus datos y usan la página y el papel (BASE-F134). Las direcciones guardadas **no se copian ni se siguen leyendo**: nunca se vieron (la CSP las bloqueaba) y descargarlas desde el servidor abriría la puerta a pedir cualquier dirección; el negocio sube su logo. Discourse cambió sus campos de logo por dirección a subida y su respaldo a la dirección antigua cuando el logo nuevo estaba vacío le dio fallos: aquí no hay respaldo | Square (S) squareup.com/help/us/en/article/8425-promote-your-brand-and-services-on-your-booking-site · Acuity (S) help.acuityscheduling.com/hc/articles/31039924251661 · Calendly (S) calendly.com/help/account-settings-overview · Setmore (S) support.setmore.com/en/articles/9756019-your-brand · Fresha (S) fresha.com/help-center/knowledge-base/online-presence/266-create-your-online-profile · Shopify (S) help.shopify.com/en/manual/online-store/images/theme-images · Odoo (S) hibou.io/docs/website-ecommerce-72/websites-1445 · Salonist (S) help.salonist.io/en/articles/9158245-how-to-add-logo-on-the-online-booking-page · foro: Discourse (S) meta.discourse.org/t/logo-upload-is-not-working-in-wizard-or-site-settings/102119 |
| ¿Cómo gestiona su reserva la clienta sin cuenta? | **Enlace secreto en la confirmación** que enseña la cita y la cancela; el corte en horas lo aplica el servidor y, pasado, «contacta con el negocio» | Square (F) community.squareup.com/t5/Using-Square/How-do-clients-cancel-their-own-appointments/m-p/21338 y squareup.com/gb/en/appointments/features/cancellation-policy · Treatwell (F) treatwell.es/en/info/booking-terms-and-conditions · SimplyBook.me (F) help.simplybook.me/wiki/Cancellation_Policy_custom_feature · Acuity (F) acuityscheduling.com/learn/how-clients-book-with-acuity · Odoo (F) odoo.com/documentation/19.0/applications/productivity/appointments.html · Microsoft Bookings (F) learn.microsoft.com/en-us/microsoft-365/bookings/set-scheduling-policies · Fresha (S) fresha.com/help-center/knowledge-base/calendar/102184-manage-online-bookings-settings · Calendly (F, sin corte: queja en su foro) calendly.com/help/how-to-add-a-cancellation-policy |
| ¿Puede la clienta cambiar la hora de su reserva desde su enlace, y con qué plazo? (2026-12-07) | **Sí, desde el mismo enlace**: elige un día y una hora libre para los servicios de su reserva y su profesional, como al reservar, y confirma; la cita conserva su número, sus servicios y su estado. Va con la misma política y plazo que cancelar (ONLINE_BOOKING-F11), sin ajuste nuevo, y la hora nueva con las reglas de mover de Citas (APPOINTMENT-F06). Cambiar los servicios o el profesional queda fuera | Treatwell (F) help.treatwell.co.uk/connect/1000237-how-do-i-reschedule-an-appointment y help.treatwell.co.uk/connect/1000499-what-s-my-reschedule-policy-and-how-can-i-change-it · Fresha (F) fresha.com/help-center/knowledge-base/calendar/263-reschedule-appointments y fresha.com/help-center/knowledge-base/calendar/101218-manage-online-bookings-settings · Square (F) squareup.com/help/article/5493 · SimplyBook.me (F) help.simplybook.me/wiki/Special:MyLanguage/Client_Rescheduling_custom_feature · Acuity (F) acuityscheduling.com/features/client-management y acuityscheduling.com/learn/how-to-create-a-cancellation-policy · Phorest (F) phorest.com/features/online-booking · Booksy (F) biz.booksy.com/features/online-booking · Odoo (F, solo cancelar) odoo.com/documentation/18.0/applications/productivity/appointments.html · Setmore (F, solo cancelar) support.setmore.com/en/articles/6206490 |
| «Sin preferencia» de profesional | **Estándar**; se asigna al **primer profesional libre por un orden fijo del equipo** (determinista, se puede probar); el negocio puede ocultar la elección | Fresha (F) fresha.com/help-center/knowledge-base/calendar/102178-set-up-new-appointment-assignment · Square (F) squareup.com/help/us/en/article/5351-manage-your-square-appointments-account-settings · Mangomint (F) mangomint.com/learn/adjusting-staff-selection-options-in-online-booking · SimplyBook.me (F) help.simplybook.me/wiki/Any_Employee_Selector_custom_feature · Timely (S) help.gettimely.com/hc/en-gb/articles/1500002268342 · Acuity (S) help.acuityscheduling.com/hc/articles/16676903042829 · Microsoft Bookings (F) learn.microsoft.com/en-us/microsoft-365/bookings/define-service-offerings · Odoo (F) odoo.com/documentation/18.0/applications/productivity/appointments.html · Calendly (S) help.calendly.com/hc/en-us/articles/4402432846999 |
| ¿Dónde viven antelaciones, intervalo y confirmación automática? | **En los ajustes de reserva online del negocio, un solo bloque**, que solo ata al canal de la clienta (la agenda interna no). Aquí son las reglas de Citas (que ya solo atan a la clienta y valen también para WhatsApp) y se editan desde los Ajustes de esta app | Square (F) squareup.com/help/us/en/article/5351-manage-your-square-appointments-account-settings · Fresha (S) fresha.com/help-center/knowledge-base/calendar/102184-manage-online-bookings-settings · Phorest (S) phorest.helpjuice.com/305579-your-checklist-for-going-live-with-online-bookings-gb · Vagaro (F) vagaro.com/learn/the-quickstart-guide-to-vagaro · Timely (S) help.gettimely.com/hc/en-gb/articles/33525019868183 · Microsoft Bookings (F) learn.microsoft.com/en-us/microsoft-365/bookings/set-scheduling-policies · Odoo (F) odoo.com/documentation/19.0/applications/productivity/appointments.html · Google Calendar (F) support.google.com/calendar/answer/10729749 · Calendly (S) help.calendly.com/hc/en-us/articles/1500004754122 |
| ¿Cómo se evitan los huecos sueltos entre citas en la reserva online? (2026-12-07) | **Un interruptor opt-in en las reglas de reserva, «Ofrecer solo horas pegadas a otras citas», apagado de fábrica**: encendido, en un día con citas o bloqueos del profesional solo se ofrecen a la clienta las horas pegadas a ellos (justo al acabar una cita, con su margen, o un bloqueo, o al principio del tramo; y justo antes de una cita, dejando el margen de la nueva, o un bloqueo, o al final del tramo); en un día vacío, todas. Solo el canal de la clienta (página y WhatsApp); el mostrador, sin cambios. Es el «Eliminate calendar gaps» de Fresha y el «Avoid any gaps» de Acuity: lo más simple y lo que menos mantenimiento deja. El umbral de Vagaro/Fresha-Reduce/Acuity-small-gaps (más ajustes) y el alcance al planner interno de Phorest (el mostrador necesita la agenda entera) se descartan; look-busy/lista de espera (Square Fake-it, SimplyBook) no evitan la fragmentación. La ayuda avisa de que puede reducir las horas ofrecidas (Fresha) | Fresha (F) fresha.com/help-center/knowledge-base/calendar/496-optimize-online-schedule-availability · Vagaro (F) support.vagaro.com/hc/en-us/articles/41075820738843-Minimize-Gaps-in-Your-Schedule · Timely (F) help.gettimely.com/hc/en-gb/articles/360062490973-How-to-minimise-time-gaps-between-appointments · Acuity (F) help.acuityscheduling.com/hc/en-us/articles/16676902843661-Hiding-your-availability-using-the-look-busy-or-minimize-gaps-settings · Phorest (F) support.phorest.com/hc/en-us/articles/29392945980178 · Square (F) squareup.com/help/us/en/article/5351-manage-your-square-appointments-account-settings · Odoo (F) odoo.com/documentation/18.0/applications/productivity/appointments.html · SimplyBook.me (F) help.simplybook.me/wiki/Custom_Features |
