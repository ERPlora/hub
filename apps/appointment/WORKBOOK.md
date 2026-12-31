# Workbook — Citas (app)
Prefijo: APPOINTMENT
Alcance MVP: peluquería
Estado de la app: completa (2026-11-03)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `appointment`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor
> y páginas).

## Para qué sirve y para quién

Citas es la agenda de un negocio que trabaja con cita previa, como una peluquería, un centro de estética o una
barbería. Cada cita une a una clienta, los servicios que se hace y el profesional que la atiende a una hora, sin
pisar el horario del negocio ni las ausencias del equipo, y guarda lo que le pasa hasta que se atiende y se cobra.

### En detalle

Citas es **la agenda de un negocio que trabaja con cita previa** (peluquería, estética, barbería).
Cada cita une una clienta de **Clientes**, uno o varios servicios de **Servicios** (corte + color) y
un profesional de **Personal** a una hora, sin pisar el horario del negocio (**Horarios**), el turno ni
las ausencias del profesional ni otra cita suya, y guarda todo lo que le pasa desde que se reserva
hasta que se atiende, se cobra o se anula.

### Quién la usa y qué hace cada uno

- El **empleado** ve **su propia agenda**: reserva citas para sí, las confirma, las empieza, las
  termina, las mueve, las anula y las cobra. Las citas de los compañeros no las ve.
- El **responsable** ve y gestiona la agenda de todo el equipo, y bloquea tiempo.
- El **propietario** y el **administrador**: además borran citas y cambian los ajustes de reserva.
- El **teléfono y el email de la clienta** de una cita solo los ve quien tiene el permiso de dato «Ver el
  contacto de los clientes» (BASE-F119), que hoy tienen los cuatro roles. Quien no lo tiene ve la cita y el
  nombre de la clienta, sin su teléfono ni su email, en ninguna pantalla, API, agenda en vivo ni respuesta del
  asistente, y no nombra a una clienta por su teléfono o su email: esas palabras solo le casan con un nombre.
- La **clienta** reserva, mueve y cancela sola cuando el negocio lo permite (por WhatsApp o por la
  reserva online, a través de la API), siempre con las reglas de antelación del negocio.
- El **asistente** (por voz o por texto, con la sesión de quien habla) hace todo lo anterior:
  «mañana a las 10 con Ana para corte a Lucía», «mueve la cita de Lucía al jueves», «cancela la de
  las 12». Antes de una acción pide confirmar con su tarjeta (BASE-F97), que nombra cada registro como
  lo nombran las pantallas, nunca por su identificador: el profesional por su nombre («Profesional: Ana
  López»), la cita por su clienta, día, hora y profesional («Cita: Lucía Pérez · lunes, 16 de noviembre
  de 2026 · 10:00 · Ana López»), y cada una al borrar varias de golpe («Citas: …»), la cita periódica
  como la titula la lista de periódicas («Cita periódica: Lucía Pérez · Cada semana · Lunes · 10:00») y
  el bloqueo por su título, su día, su hora y su profesional («Bloqueo: Formación · lunes, 16 de
  noviembre de 2026 · 14:00 · Ana López»). Lo que quien pregunta no puede ver, o lo que ya no existe, no
  sale.
  Por voz, un bloqueo se nombra por su título o su día («quita el bloqueo de la formación»: el asistente
  lo busca entre los bloqueos desde hoy, sin preguntar la fecha) y una serie por su clienta («la cita
  fija de Lucía», «la serie semanal de Lucía»).

## Referencia adoptada

- **Fresha, Vagaro, Mangomint, Square Appointments, Booksy y Phorest**: agenda del día por
  profesional, arrastrar la cita a otra hora o a otro profesional, vista de semana, varios servicios
  en una cita, estados reservada → confirmada → en curso → completada / cancelada / no presentada,
  cobro de la cita en el TPV sin volver a teclearla y política de cancelación que ata a la clienta,
  no al negocio.
- **Google Calendar / RFC 5545**: editar una serie «solo esta cita» o «esta y las siguientes», nunca
  todas, y la serie conserva su hora de pared al cambiar la hora oficial.
- **Mindbody/Booker**: el mostrador puede apuntar una cita que ya ha empezado.
- Decisiones que mandan aquí: el horario del negocio solo vive en Horarios, el
  cobro lo hace el TPV (Citas solo anota con qué venta se cobró), el reloj es siempre el del negocio y
  las series se editan con corte.

## Antes de empezar

1. Citas enciende con ella **Clientes**, **Servicios**, **Personal** y **Horarios**, y no se pueden
   apagar mientras Citas esté encendida.
2. En **Servicios**, da de alta los servicios reservables con su precio y su duración, y asigna a cada
   uno los profesionales que lo hacen. Un servicio sin nadie asignado lo puede hacer todo el equipo
   reservable (la regla es de Citas).
3. En **Personal**, da de alta a los profesionales y márcalos **Reservables**. Si quieres que la agenda
   respete su turno, crea su horario semanal; sin horario, solo sus ausencias aprobadas impiden
   reservarle.
4. En **Horarios**, confirma la semana del negocio y pon los festivos. Un día sin ninguna regla de
   horario (ni semana ni excepción) deja reservar a cualquier hora.
5. La agenda pinta siempre el **reloj del negocio**, en su zona horaria, nunca el del
   dispositivo: si el dispositivo está en otra zona, un aviso lo dice.
6. Revisa los **Ajustes** de Citas (antelaciones, solapes, cancelación de la clienta, ventana del
   calendario).
7. Para cobrar desde la agenda hace falta **Venta** encendida y poder vender en ella.

## Pantallas

Citas se abre desde el menú **Citas** y tiene dos pestañas: **Agenda** y **Ajustes** (esta solo para
quien puede cambiarlos). Lo que una persona no puede hacer sale en gris o no aparece, y la app lo
rechaza aunque lo intente por la API o por el asistente.

Además, Citas pone el bloque **Historial de visitas** al final de la ficha de una clienta en **Clientes**: sus 10
últimas citas, la más reciente primero, con servicios, profesional, estado y notas (la interna primero).

### Agenda
Aquí está la agenda del negocio, siempre en su reloj. Cambia de día con las flechas o con **Hoy** y elige cómo
verla: en **Lista**, **Por profesional** (una columna por profesional en el día, una fila en la semana) o las citas
**Periódicas**. Con **Añadir cita** eliges la clienta, los servicios, el profesional y una de las horas libres; en
la rejilla, tocar un hueco reserva a esa hora con ese profesional. Toca una cita para ver su ficha y, desde su
fila, confírmala, empiézala, complétala, cóbrala en el TPV, muévela o cancélala; también puedes arrastrarla a otra
hora o a otro profesional. El aviso **N por confirmar** te enseña todas las citas que han reservado las clientas y
esperan tu confirmación, sean del día que sean.

#### Detalle
Una barra con el día (‹ campo de fecha › y **Hoy**, siempre en el mismo sitio, y detrás la fecha en palabras, que en
el móvil no sale; el campo abre el calendario para saltar a una fecha), **Filtrar por estado**
(el elegido va en la dirección: al recargar o abrir el enlace sigue puesto), el aviso **N por confirmar** cuando hay
reservas de clientas pendientes, y el conmutador **Lista · Por profesional · Periódicas** (en el móvil, solo iconos).
En **Lista** y en **Por profesional**, además, **Día · Semana**. El día, la vista y **Día · Semana** también van en la
dirección.

- **Lista**: columnas Hora, Nº, Cliente, Servicio, Profesional y Estado, buscador «Buscar cliente,
  servicio…» (busca también el número y el profesional) y, por fila, **Cobrar, Editar, Confirmar, Iniciar, Completar, No-show, Cancelar,
  Historial y Borrar**. La que no aplica al estado de la cita sale en gris, no se esconde; **Cobrar**
  sale en gris si la cita ya está cobrada y se llama **Ir a la cuenta** mientras su cuenta sigue abierta
  en el TPV (entonces No-show, Cancelar y Borrar salen en gris). **No-show** se puede pulsar antes de la hora de la cita
  y entonces dice por qué todavía no (APPOINTMENT-F09). Las acciones nombran la cita por su hora y su
  cliente («Cobrar: 10:00 · Lucía Pérez»); lo que no cabe en el teléfono sale al abrir la fila, primero el cliente.
  Confirmar, Iniciar, Completar, No-show y Cancelar dicen en un aviso que se va solo de quién es la cita y cómo queda
  («Cita de …: ….»), porque en el teléfono el Estado no cabe en la fila.
- **Por profesional · Día**: como la vista de día de las agendas de peluquería, una columna por profesional
  reservable y una columna «Sin asignar» si hay citas sin profesional (dos citas que se pisan comparten la columna,
  una al lado de la otra, y la que no se pisa con ninguna la ocupa entera aunque a otra hora del día haya dos a la
  vez); las horas del calendario van hacia abajo (y, si ese día hay una cita antes o después de ellas, también las
  horas enteras que hacen falta para verla, sin huecos libres que tocar), a la escala de las agendas habituales, que la lupa
  de encima de la agenda cambia: **Alejar** enseña más horas y **Acercar**, más de cada cita (APPOINTMENT-F29). La agenda
  ocupa el alto que deja la pantalla y se desplaza por dentro, con los nombres de los profesionales arriba y las horas
  a la izquierda siempre a la vista (en el teléfono, o con muchos profesionales, también de lado); hoy se abre media
  hora antes de la hora del negocio y otro día, a la hora a la que abre. Lo que el negocio tiene cerrado o bloqueado
  sale sombreado (lo cerrado, según Horarios; ahí no se puede tocar para reservar). Cada columna es lo bastante ancha
  para el nombre de la clienta en una línea, y cada cita pone la clienta y, debajo, los servicios, en las líneas que
  caben en su duración (en el tamaño de siempre, tres en una de media hora, así que la clienta y su servicio se leen
  enteros). Lo que no cabe,
  en una cita más corta, termina en «…», y la cita entera (hora, clienta y servicios) sale en su ficha al tocarla y,
  con ratón, al pasar por encima. Un profesional que ya no admite citas (no reservable, inactivo, de baja) conserva su columna,
  detrás de los reservables, los días en que aún tiene citas, y encima de la agenda un aviso «Ana ya no admite citas
  nuevas: sus citas del día siguen en su columna para que puedas pasárselas a otra persona del equipo.». Encima de la
  agenda, junto a la lupa, **Bloquear tiempo** (para quien gestiona los bloqueos) y **Añadir cita**. Tocar un
  hueco abre el alta con ese profesional y esa hora; en «Sin asignar» y en la columna de quien ya no admite citas, solo
  con la hora, y el profesional se elige en el alta (quien además gestiona los bloqueos elige antes, en un menú junto
  al hueco, entre **Nueva cita** y **Bloquear este hueco**); tocar un bloqueo lo abre a quien gestiona los bloqueos y
  para los demás solo está pintado; tocar una cita abre su ficha; arrastrar una cita la mueve a otra
  hora, hacia arriba o hacia abajo, o a la columna de otro profesional, y el tirador de su borde inferior cambia su
  duración (con el ratón, al soltar; en una pantalla táctil, manteniendo pulsado antes de arrastrar).
- **Por profesional · Semana**: una fila por profesional y una columna por día de la semana, con las
  citas de cada día en orden. Tocar una cita abre su ficha; arrastrarla a otro día u otra fila la
  mueve conservando la hora. El **+** de cada día abre el alta en ese día con ese profesional; en «Sin asignar» y en la
  fila de quien ya no admite citas, el profesional se elige en el alta.
- **Periódicas**: ver la pantalla [Periódicas](#periódicas).
- **Por confirmar**: al pulsar **N por confirmar** (o «Confirmar las citas» en la campana), la lista enseña, en vez
  del día, todas las citas pendientes que aún no han empezado, sean del día que sean, la más próxima primero y cada
  una con su fecha y su hora, bajo el aviso «Estas son las citas que esperan tu confirmación, sean del día que sean.»
  con **Volver a la agenda**. Son las mismas que cuenta el aviso. El día, el filtro de estado y las vistas no
  aplican y se ocultan; volver a pulsar **N por confirmar** o **Volver a la agenda** devuelve el día. Sin ninguna:
  «No quedan citas por confirmar.».
- Botón **Añadir cita** → **Nueva cita**, un panel ancho a dos columnas (en el móvil, a pantalla completa y en una
  sola columna). A la izquierda, quién y qué: Cliente (buscador «Buscar por
  nombre, teléfono, email…»; si no está, **+ Nuevo cliente** la crea con nombre y teléfono sin salir), Servicios
  (uno o varios, en orden, con su **Total**), Profesional (solo los que hacen todos esos servicios) y, plegadas
  hasta que se piden, Notas para la clienta y Notas internas. A la derecha, cuándo: Día, «Duración (min)» y las
  **Horas libres**. «Duración (min)» son botones de un toque (15, 30, 45, 60, 90 y 120) y **Otra** para teclearla;
  por defecto marca la suma de las duraciones y, una vez cambiada, **Usar la suma** vuelve a ella. Las horas
  libres son botones grandes repartidos en una pestaña por tramo del turno del profesional ese día, cada una con
  cuántas horas libres le quedan, bajo la frase del turno («Pablo Serrano trabaja hoy de 10:00 a 14:00 y de 16:00
  a 20:00.»); debajo, **Introducir otra hora**. El pie resume lo elegido junto a los botones: «12:00 – 12:30 · 30
  min» y, debajo, el día y el profesional. «Duración (min)» y el **Total** salen con la duración y el precio propios del profesional
  elegido para cada servicio (Servicios, «Profesionales que lo hacen»), o los del catálogo si no tiene; es lo que
  la cita reserva. Un servicio con la tarifa «Gratis» se reserva a 0, aunque su ficha o la profesional guarden un precio. Los importes van en la moneda del negocio, la de su país, con sus decimales (BASE-F50: «65,00 zł» en un negocio de
  Polonia; «—» mientras el negocio no contesta, nunca en euros ni con decimales supuestos) y salen agrupados desde cuatro
  cifras («1.234,56 €»; en inglés, «€1,234.56»).
  Avisos: «Esta cita empieza en el pasado. Se guardará a esa hora.» y el profesional que no hace un servicio.
- **Editar** → **Editar la cita**: el mismo panel, con la clienta, el número y el estado de la cita arriba (la
  clienta no se cambia); Servicios, Profesional, Día, «Duración (min)», Hora y las notas (las que tienen texto
  salen abiertas) y **Guardar cambios**; debajo, plegado, el historial.
- Diálogos: **Cita solapada** (**Reservar igual** / **Elegir otra hora**), **Editar cita periódica**
  (**Solo esta cita** / **Esta y todas las siguientes**), **Cancelar la cita** (motivo opcional),
  **Borrar la cita** (confirmación), **Bloquear tiempo** y **Tiempo bloqueado** (con el icono de quitar), **Quitar
  bloqueo** (confirmación) y, de un bloqueo que se repite, **Cambiar bloqueo repetido** y **Quitar bloqueo repetido**
  (**Solo este** / **Este y los siguientes**).

#### Periódicas
Tercer segmento de la Agenda. Tabla: Cliente, Servicio, Profesional, Repetición (por ejemplo «Cada
semana · lunes · 11:00»), Empieza, Termina («Sin fin», «Tras {n} citas» o la fecha; con número y fecha, lo que
llegue antes, como la serie vieja al partirla) y **Activa** (interruptor). Por fila: **Editar serie**, **Reservar
citas** (también en una serie pausada, que entonces pide reactivarla: APPOINTMENT-F13) y **Borrar** (pide
confirmación), que nombran la serie
por su cliente y su repetición («Editar serie: Lucía Pérez · Cada semana · lunes · 11:00»); lo que no cabe en el
teléfono sale al abrir la fila, primero la repetición. El
botón de añadir abre **Nueva cita periódica** (Cliente, Servicios, Profesional, Repetición, Día de la
semana, Empieza el, Hora, «Duración (min)», «Termina el (opcional)», «Número de citas (opcional)») con **Crear
cita periódica**; editar abre **Editar cita periódica** con «Desde» y **Guardar de esta cita en
adelante**; el buscador es «Buscar cliente o servicio…» y los filtros, «Repetición» y «Activa» («Sí» o «No»).
Tras reservar sale solo lo que ha pasado: «{n}
citas reservadas» y, si alguna no cupo, «{n} no se han podido reservar» con cada fecha y su motivo (si ya
estaban todas, «Nada nuevo que reservar: sus {n} citas ya estaban reservadas»), y si quedan fechas, «Las
fechas desde el {date} aún no están reservadas: pulsa «Reservar citas» en la serie para reservarlas.».

#### Ficha de la cita
Al tocar una cita: número, estado, clienta, servicios con su precio, profesional, hora, notas, si está
cobrada y su **Historial**: cada cambio con su hora en el reloj del negocio, quién lo hizo («Lo pidió
la clienta» cuando fue ella) y qué cambió.

### Ajustes
Aquí decides las reglas de la agenda para todo el negocio: la duración por defecto de una cita, con cuánta
antelación pueden reservar las clientas y hasta cuántos días antes, si se permiten citas que se pisan, si la clienta puede
cancelar sola y con cuántas horas de margen, a qué hora empieza y termina el calendario, cada cuántos minutos hay
un hueco, si las citas que reservan las clientas se confirman solas y si, al cobrar una cita, el TPV
ofrece reservar la siguiente. Cambia lo que necesites y pulsa **Guardar**.

#### Detalle
Pestaña **Ajustes** (solo para quien puede cambiarlos): «Duración por defecto (minutos)», «Antelación
mínima para reservar (minutos)» (solo para las reservas de la clienta), «Antelación máxima para
reservar (días)» (debajo, «0 = sin límite»), «Permitir citas solapadas (el mostrador recibe un aviso antes)»,
«Permitir que la clienta cancele su cita», «Antelación mínima para cancelar (horas)», «El calendario empieza a las (hora)», «El calendario
termina a las (hora)», «Intervalo entre huecos (minutos)» y «Confirmar automáticamente las citas que
reserva la clienta» y «Ofrecer reservar la próxima cita al cobrar una»; botón **Guardar**.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado; al cambiar de día o de semana no se ve nada del día o la semana que se deja mientras llega lo del nuevo: **Lista** sale cargando y «Por profesional · Día» lleva una barra de carga en el borde de arriba de la agenda; bajo Servicios y Profesional, «Cargando servicios…» / «Cargando profesionales…»; en las horas libres del panel de la cita, «Buscando horas libres…» sobre los botones en gris. |
| Vacío | En **Lista**, «Sin citas para este día.» o, en **Semana**, «Sin citas esta semana.»; con una búsqueda o **Filtrar por estado** que no deja ninguna, «Ninguna cita coincide con la búsqueda o el filtro.»; «Todavía no hay citas periódicas.»; sin profesionales reservables, «Aún no hay profesionales reservables.»; en el alta, «Todavía no hay servicios reservables. Dalos de alta en Servicios.» y «Todavía no hay profesionales reservables. Dalos de alta en Personal.», que se quedan aunque se escriba algo; con servicios o profesionales que ofrecer, lo escrito en **Servicios** o en **Profesional** que no coincide con ninguno, «Sin coincidencias». En las horas libres: mientras falten servicios, profesional o día, «Elige los servicios, un profesional y un día para ver las horas libres.»; sin horas en ningún tramo, «No quedan horas libres ese día para este profesional. Puedes elegir una hora igualmente.», y sin horas solo en el tramo abierto, «No quedan horas libres de 9:00 a 13:00 para este profesional. Puedes elegir una hora igualmente.»; si el profesional no trabaja ese día, que no trabaja y «Elige otro día u otro profesional.». |
| Error | El aviso de la tabla, de la rejilla o de las horas libres con «Reintentar». Un rechazo de un formulario sale dentro del formulario, cada motivo bajo su campo, sin perder lo tecleado, y cada campo rechazado pierde su motivo en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888), también en los buscadores (**Servicios**, al añadir uno, y **Profesional**, al elegir otro). Un conflicto (409) sale encima del botón y en un aviso. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |
| Otra zona horaria | «Este dispositivo está en otra zona horaria. La agenda muestra siempre el reloj del negocio: {zona}.», con la zona por el nombre con que se elige en erplora.com («Canarias (hora de Europa occidental)»). |

Fechas, horas e importes salen con el formato del idioma de quien mira y en el reloj del negocio.

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| APPOINTMENT-F01 | Reservar una cita desde la agenda | hecho |
| APPOINTMENT-F02 | Ver qué horas quedan libres | hecho |
| APPOINTMENT-F03 | Confirmar una cita pendiente | hecho |
| APPOINTMENT-F04 | Mover una cita o cambiarle el profesional o los servicios | hecho |
| APPOINTMENT-F05 | Cancelar una cita desde la agenda | hecho |
| APPOINTMENT-F06 | La clienta cancela o mueve su propia cita | hecho |
| APPOINTMENT-F07 | Empezar el servicio | hecho |
| APPOINTMENT-F08 | Completar la cita | hecho |
| APPOINTMENT-F09 | Marcar que la clienta no se presentó | hecho |
| APPOINTMENT-F10 | Ver el historial de una cita | hecho |
| APPOINTMENT-F11 | Borrar una cita | hecho |
| APPOINTMENT-F12 | Crear una cita periódica | hecho |
| APPOINTMENT-F13 | Reservar las citas de una serie | hecho |
| APPOINTMENT-F14 | Editar una serie de esta cita en adelante | hecho |
| APPOINTMENT-F15 | Pausar, reactivar o borrar una serie | hecho |
| APPOINTMENT-F16 | Bloquear tiempo en la agenda | hecho |
| APPOINTMENT-F17 | Cobrar la cita en el TPV | hecho |
| APPOINTMENT-F18 | Cita que reserva la clienta | hecho |
| APPOINTMENT-F19 | Ajustar las reglas de reserva | hecho |
| APPOINTMENT-F20 | Ver las citas de una clienta en su ficha | hecho |
| APPOINTMENT-F21 | Reservar varias citas de golpe (bono o curso) | hecho |
| APPOINTMENT-F22 | Cambiar las notas o el contacto de una cita | hecho |
| APPOINTMENT-F23 | Unir las citas al fusionar dos fichas de clienta | hecho |
| APPOINTMENT-F24 | Vaciar los datos de una clienta al borrarla | hecho |
| APPOINTMENT-F25 | Un profesional se da de baja con citas futuras | hecho |
| APPOINTMENT-F26 | Un servicio se archiva con citas o series que lo usan | hecho |
| APPOINTMENT-F27 | Ver la agenda de la semana | hecho |
| APPOINTMENT-F28 | Recibir el aviso del sistema de una cita nueva o cancelada | hecho |
| APPOINTMENT-F29 | Cambiar el tamaño de la agenda por profesional | hecho |
| APPOINTMENT-F30 | La clienta recibe un recordatorio antes de su cita | no hecho |

Quien pide algo en nombre de la clienta sin ser una persona del equipo (un paso de una automatización, la
conversación de WhatsApp, la reserva online) se juzga y se contesta **como la clienta**: no tiene las
excepciones del mostrador (una hora ya pasada, dentro de la antelación mínima, **Reservar igual** sobre un
solape, cancelar fuera de la política) y no lee el contacto de la clienta, las notas ni el motivo de una
cancelación (APPOINTMENT-F01, F06, F18 y F20). Como no es nadie del equipo, no tiene citas «suyas»: lo que se le
permite sobre ellas (reservar, mover, confirmar o editar) vale para las de cualquier profesional, igual que la
clienta reserva con quien quiera; lo que no se le permite, no lo hace (APPOINTMENT-F01 y F04).

### APPOINTMENT-F01 Reservar una cita desde la agenda
Estado: hecho
Actor: empleado (para sí), responsable, asistente
Pantalla: Agenda
Pasos:
1. Pulsa **Añadir cita**, o en «Por profesional» toca un hueco libre (rellena profesional y hora; quien además
   puede bloquear tiempo elige antes **Nueva cita** en el menú del hueco); también llega ya rellenada desde el
   TPV, al cobrar una cita entera.
2. Elige la clienta (se busca por nombre, teléfono o email, y por teléfono o email solo quien ve el contacto de
   los clientes; si no está, **+ Nuevo cliente** la crea con nombre y teléfono), uno o varios servicios y el profesional. Con servicios elegidos solo salen los
   profesionales **Activos y Reservables que los hacen todos**; si un servicio no tiene a nadie
   asignado, para ese servicio vale todo el equipo reservable. «Duración (min)» marca la suma de las
   duraciones (la propia del profesional si la tiene, si no la del catálogo); se cambia con un toque o con **Otra**.
3. Elige el día y toca una de las **Horas libres**, en la pestaña del tramo del turno que quieras, o elige otra
   hora en **Introducir otra hora**.
4. Pulsa **Añadir cita**. Si el negocio permite solapes y esa hora choca con otra cita del
   profesional, responde a «Cita solapada».
5. Sale «Cita APT-20261116-0001 reservada: lunes, 16 de noviembre, 10:00.», también si la agenda enseña otro día, y la
   cita aparece en su día como **Confirmada** con su número.
6. Por el asistente, la tarjeta de confirmación pone delante la clienta, el día y la hora y el servicio; después,
   la profesional.
Entra: la ficha de la clienta (Clientes), los servicios con su precio y duración (Servicios), el
profesional y quién hace qué (Personal y Servicios), el horario del negocio (Horarios) y el turno y las
ausencias del profesional (Personal); si se llega desde el TPV tras cobrar una cita (APPOINTMENT-F17),
esa cita (`appointment.appointment.get`).
Sale: la cita con el nombre, el teléfono y el email de la clienta y el nombre, precio y duración de
cada servicio **congelados** (cambiar el catálogo después no cambia la cita), su línea «Reservada» en
el historial y el aviso de cita creada (`appointment.appointment.created`), el mismo para una cita
suelta, una del lote y una de la serie.
Si falla: el motivo sale dentro del panel, sin perder lo tecleado: fuera del horario del negocio, el
profesional no trabaja a esa hora, franja bloqueada, el profesional ya tiene una cita, demasiado lejos, la clienta, el servicio o el profesional no existen o no
se pueden reservar. El de la clienta, que sale debajo de su buscador, se quita en cuanto se elige otra, sin
volver a guardar. Desde el mostrador ni la antelación mínima ni una hora ya pasada rechazan (la
hora pasada solo avisa antes de guardar); una automatización no tiene esas excepciones. Un empleado
solo reserva para sí; una automatización a la que se permite reservar, con cualquier profesional. Dos personas
que reservan a la vez el mismo hueco del mismo profesional: entra una y la otra recibe el rechazo.
Implicados: CUSTOMER-F11, CUSTOMER-F25, CUSTOMER-F30, SERVICE-F10, SERVICE-F33, STAFF-F16, SCHEDULE-F11, BASE-F119,
BASE-F114 (el personal de ERPlora recupera desde una copia aparte las citas que el negocio ya no tiene, cada una por esta misma
reserva; una borrada vuelve la misma, APPOINTMENT-F11),
APPOINTMENT-F17 (al cobrar una cita, el TPV pide la próxima)

### APPOINTMENT-F02 Ver qué horas quedan libres
Estado: hecho
Actor: empleado, asistente, clienta
Pantalla: Agenda (alta y edición)
Pasos:
1. Con servicios, profesional y día elegidos aparecen las **Horas libres** como botones grandes, en una pestaña
   por tramo del día en que trabaja el profesional, cada una con cuántas horas libres le quedan (con un solo tramo
   no hay pestañas), bajo la frase del turno («Pablo Serrano trabaja hoy de 10:00 a 14:00 y de 16:00 a 20:00.»; otro
   día, con su fecha). Se abre la pestaña de la hora elegida o, si no, la primera con horas libres. Mientras falte
   algo, en su sitio: «Elige los servicios, un profesional y un día para ver las horas libres.».
2. Las horas candidatas salen cada «Intervalo entre huecos (minutos)» dentro de la ventana del calendario
   («El calendario empieza a las (hora)», «El calendario termina a las (hora)»). Solo sale la que cabe entera: dentro del horario del negocio
   (Horarios: el tramo de ese día o la madrugada del anterior), dentro del turno del profesional y fuera
   de sus ausencias (Personal), sin bloqueo y sin otra cita suya; con los solapes permitidos, una hora
   ocupada también sale. La cita puede terminar justo a la hora de cierre.
3. Cada cita deja libre después su **margen**: el mayor de sus servicios, una sola vez aunque lleve varios (el
   «Margen después (min)» de cada servicio, en su formulario de Servicios; uno nuevo que no lo dice toma el de
   «Tiempo de margen por defecto (min)» de Servicios → Ajustes). La hora que se ofrece
   deja también el suyo antes de la siguiente cita: con 15 minutos de margen, tras una cita de 10:00 a 10:30 la
   primera hora libre es las 10:45. El margen solo aparta otras citas: no tiene que caber en el horario, un bloqueo
   no lo corta y no se pinta en la agenda. Al reservar, mover o recuperar una cita se juzga igual.
4. Con las horas llegan los **tramos del día** en que trabaja el profesional, en orden: el horario del negocio
   cruzado con su turno y sin sus ausencias, dentro de la ventana del calendario (sin turno, el día menos sus
   ausencias). Los bloqueos y las citas no los parten (eso ya lo dicen las horas libres) y dos tramos seguidos
   son uno. Sin tramos, ese día no trabaja.
5. Desde el mostrador salen también las horas dentro de la antelación mínima (marcadas), nunca las ya
   pasadas; a la clienta, solo las que respetan la antelación mínima.
6. Sin profesional (el asistente: «¿qué horas hay mañana para corte?»), cada hora dice qué
   profesionales la tienen libre, y los tramos son los del horario del negocio: no hay un turno que enseñar.
7. Al preguntar si una hora concreta se puede reservar, se contesta por qué no; con qué citas choca se
   dice solo a quien puede ver esa agenda (a un empleado, de un compañero, solo «ya tiene una cita»).
Entra: el horario del negocio, el turno y las ausencias, los bloqueos, las citas, el margen de cada servicio y los
ajustes.
Sale: la lista de horas y los tramos del día en que trabaja el profesional; no guarda nada.
Si falla: «No se han podido cargar las horas libres. Puedes elegir una hora igualmente.» con
**Reintentar**; la hora elegida se juzga al guardar. Sin horas en ningún tramo del día: «No quedan horas libres ese día para este
profesional. Puedes elegir una hora igualmente.»; si solo faltan en el tramo abierto y otro las tiene, el aviso habla de
ese tramo: «No quedan horas libres de 9:00 a 13:00 para este profesional. Puedes elegir una hora igualmente.». Si ese día no trabaja: «Pablo no trabaja el jueves, 26 de noviembre.»
y «Elige otro día u otro profesional.», sin horas ni **Introducir otra hora**, porque cualquier hora de
ese día se rechazaría al guardar; si aún no hay hora, **Añadir cita** no guarda y marca **Día** con «Ese profesional
no trabaja ese día. Elige otro día u otro profesional.».
Implicados: SCHEDULE-F11, STAFF-F16, SERVICE-F33, SERVICE-F02, ONLINE_BOOKING-F13

### APPOINTMENT-F03 Confirmar una cita pendiente
Estado: hecho
Actor: empleado (las suyas), responsable, asistente
Pantalla: Agenda
Pasos:
1. Entra desde el aviso **N por confirmar** (lo pulsas y ves todas las citas por confirmar, sean del día que sean,
   cada una con su fecha: las mismas que cuenta el aviso), desde la campana de la barra de arriba (su aviso «N citas por
   confirmar», «Tus clientes esperan a que les confirmes las citas antes de que empiecen.», abre esa misma lista con
   «Confirmar las citas», y su plazo es el comienzo de la más próxima) o busca la cita **Pendiente**.
2. Pulsa **Confirmar** en su fila.
3. La cita pasa a **Confirmada**, un aviso lo dice, sale de la lista de las por confirmar, el historial dice «Confirmada» y el aviso
   **N por confirmar** baja; la campana también, al momento, y deja de contarla.
Entra: una cita pendiente (la que reservó la clienta con la confirmación automática apagada).
Sale: la cita confirmada, su línea de historial y el aviso `appointment.appointment.confirmed`.
Si falla: «Esta cita ya no se puede confirmar: ya no está pendiente.»; no se escribe nada.
Implicados: APPOINTMENT-F30

### APPOINTMENT-F04 Mover una cita o cambiarle el profesional o los servicios
Estado: hecho
Actor: empleado (las suyas), responsable, asistente
Pantalla: Agenda
Pasos:
1. Pulsa **Editar** (o toca la cita en «Por profesional»): se abre «Editar la cita», con las horas libres del
   profesional ese día (la de la propia cita cuenta como libre). Arriba, el nombre de la clienta cierra el panel y
   abre su ficha en Clientes (quien puede ver clientes); si hay cambios sin guardar, antes pregunta «¿Descartar los
   cambios?». Si tiene alergias apuntadas, el panel las avisa a la vista para que el equipo las lea antes de
   empezar.
2. Cambia Día, Hora, «Duración (min)», Servicios o Profesional y pulsa **Guardar cambios**. Si la cita es de una
   serie, elige **Solo esta cita** o **Esta y todas las siguientes**. Desde el
   mostrador se puede llevar a una hora ya pasada (para apuntar lo que ya ocurrió). Una cita reservada con otra
   duración que la suma de sus servicios abre con **Usar la suma**, que la lleva a esa suma. El **Total** y la
   duración del panel son los que se guardan: los reservados mientras no cambien los servicios, aunque cambie el
   profesional, y los del profesional (o los del catálogo) en cuanto cambian. La cita se abre siempre con el
   profesional con que se reservó, aunque en Servicios ya no la haga: quién hace los servicios se mira al
   cambiarlos o al elegir otro profesional.
3. Atajo: en «Por profesional» arrástrala a otra hora u otro profesional (en el día, a otra columna; en la semana, a
   otro día u otra fila). Arrastrando no se lleva a una hora ya pasada (eso, desde el panel). En el día, el tirador
   del borde inferior cambia la duración, en pasos del «Intervalo entre huecos (minutos)»: nunca menos de un hueco
   ni más allá del final de la agenda de ese día. Si la cita es de una serie, al soltarla sale la misma pregunta que
   en el panel (**Solo esta cita** o **Esta y todas las siguientes**); cerrarla sin elegir la deja en su sitio. Un aviso que flota y se va solo dice «Cita movida.» o
   «Duración cambiada.».
4. La cita conserva su número y el historial dice «Cambio de hora», «Cambio de duración», «Cambio de hora y
   duración», «Cambio de profesional» o «Cambio de servicio».
Entra: una cita **Pendiente** o **Confirmada**.
Sale: la cita movida (servicios nuevos traen su nombre y precio del catálogo y su duración, la propia
del profesional si la tiene; un profesional nuevo conserva el precio y la duración), su historial y el
aviso `appointment.appointment.rescheduled`.
Si falla: el motivo en el panel y en un aviso; un bloque arrastrado vuelve a su sitio y uno estirado, a su
tamaño. Una cita en curso, completada, cancelada o no presentada no se mueve (**Editar** sale en gris). Con su
cuenta abierta en el TPV se cambian el día, la hora, la duración y las notas, pero no los servicios ni el
profesional: «Esta cita tiene una cuenta abierta en el TPV: cóbrala o anúlala allí primero.» Un
empleado solo mueve las suyas; una automatización a la que se permite moverlas, las de cualquier profesional,
con las reglas de la clienta. Si no se pueden leer las alergias, el panel dice «No se pudieron cargar las
alergias de la clienta.» y se puede seguir editando la cita.
Implicados: SERVICE-F33, STAFF-F16, SCHEDULE-F11, CUSTOMER-F32

### APPOINTMENT-F05 Cancelar una cita desde la agenda
Estado: hecho
Actor: empleado (las suyas), responsable, asistente
Pantalla: Agenda
Pasos:
1. Pulsa **Cancelar** en una cita pendiente, confirmada o no presentada.
2. «¿Cancelar la cita de Lucía (martes 14, 10:00)? Su hora queda libre.» con el motivo opcional; pulsa
   **Cancelar la cita**.
3. La cita pasa a **Cancelada** (el hueco queda libre), un aviso lo dice y el historial dice «Cancelada», quién y el
   motivo.
Entra: una cita pendiente, confirmada o no presentada, sin su cuenta abierta en el TPV.
Sale: el aviso `appointment.appointment.cancelled`.
Si falla: «Esta cita ya no se puede cancelar en su estado actual.» (en curso, completada o ya
cancelada); con su cuenta abierta en el TPV, «Esta cita tiene una cuenta abierta en el TPV: cóbrala o
anúlala allí primero.».
Implicados: ONLINE_BOOKING-F05

### APPOINTMENT-F06 La clienta cancela o mueve su propia cita
Estado: hecho
Actor: clienta (a través de WhatsApp o la reserva online)
Pantalla: ninguna
Pasos:
1. La automatización pide cancelar o mover **en nombre de la clienta**, diciendo quién es.
2. La cita tiene que ser suya; si no lo es, se contesta igual que si no existiera (no se deja
   averiguar qué citas hay).
3. Para cancelar se aplica la política: «Permitir que la clienta cancele su cita» y «Antelación mínima
   para cancelar (horas)». Una cita cuya hora ya ha llegado ya no la cancela la clienta, tenga la antelación que
   tenga, y el motivo dice que ya ha empezado.
4. Para mover se aplican la antelación mínima y las mismas reglas que una reserva de la clienta.
5. En el historial queda «Lo pidió la clienta» con el motivo, y también quién del equipo lo anotó.
6. Hacerlo en nombre de la clienta no da más permisos: quien lo anota solo cambia las citas que ya
   podía cambiar (un empleado, las suyas, y no se las pasa a un compañero). Una persona del equipo
   puede cancelar fuera de la política; una automatización, nunca.
7. Una automatización solo cancela si pregunta antes: un paso **Pedírselo al asistente** con «Que me lo pregunte», al
   que se le permite, y tras el sí de quien puede cambiar las citas de cualquier profesional; entonces vale para la
   cita de cualquiera, con la misma política (FLOW-F28, FLOW-F38). Sin esa pregunta, no puede. La excepción es el
   botón **Anular** del recordatorio (APPOINTMENT-F30, WHATSAPP_INBOX-F39): no es una automatización que interpreta
   lo que la clienta escribe, sino la propia clienta que anula su cita con un toque, y se aplica al momento con su
   política, sin preguntar al equipo.
Entra: la cita de la clienta y los ajustes de cancelación y de antelación.
Sale: la cita cancelada o movida, su línea «Lo pidió la clienta» y el aviso
`appointment.appointment.cancelled` o `appointment.appointment.rescheduled`.
Si falla: `appointment.customer_cancellation_disabled`, `appointment.cancellation_notice_required`,
`appointment.too_soon`, `appointment.appointment_not_found` o `permission_denied`.
Implicados: FLOW-F28, FLOW-F38, APPOINTMENT-F30, WHATSAPP_INBOX-F39, ONLINE_BOOKING-F14

### APPOINTMENT-F07 Empezar el servicio
Estado: hecho
Actor: empleado (las suyas), responsable
Pantalla: Agenda
Pasos:
1. Cuando llega la clienta, pulsa **Iniciar** en su cita pendiente o confirmada.
2. La cita pasa a **En curso**, un aviso lo dice y el historial dice «Servicio iniciado».
Entra: una cita pendiente o confirmada.
Sale: el aviso `appointment.appointment.started`.
Si falla: «Esta cita no se puede iniciar en su estado actual.»
Implicados: ninguno

### APPOINTMENT-F08 Completar la cita
Estado: hecho
Actor: empleado (las suyas), responsable
Pantalla: Agenda
Pasos:
1. Al terminar, pulsa **Completar** en la cita en curso (o confirmada).
2. La cita pasa a **Completada** y un aviso lo dice. Cobrarla en el TPV también la completa.
Entra: una cita en curso o confirmada.
Sale: el aviso `appointment.appointment.completed`.
Si falla: «Esta cita no se puede completar en su estado actual.»
Implicados: ONLINE_BOOKING-F03

### APPOINTMENT-F09 Marcar que la clienta no se presentó
Estado: hecho
Actor: empleado (las suyas), responsable
Pantalla: Agenda
Pasos:
1. Pasada la hora de la cita, pulsa **No-show** en una cita pendiente o confirmada.
2. La cita pasa a **No-show**, un aviso lo dice, el hueco se libera y el historial dice «No se presentó».
Entra: una cita pendiente o confirmada cuya hora ya ha pasado.
Sale: el aviso `appointment.appointment.marked_no_show`.
Si falla: antes de su hora, «Todavía no es la hora de esta cita: no se puede marcar como no
presentada.»; en otro estado, «Esta cita no se puede marcar como no presentada en su estado actual.»;
con su cuenta abierta en el TPV, «Esta cita tiene una cuenta abierta en el TPV: cóbrala o anúlala allí primero.»
Implicados: ONLINE_BOOKING-F04

### APPOINTMENT-F10 Ver el historial de una cita
Estado: hecho
Actor: empleado (las suyas), responsable
Pantalla: Agenda
Pasos:
1. Pulsa **Historial** en la fila (en cualquier estado) o abre la ficha de la cita.
2. Cada cambio con su hora en el reloj del negocio, quién lo hizo (una persona del equipo, por su nombre, el de Mi
   perfil o, sin él, el de su cuenta, o, si no tiene ninguno, por lo que va antes de la @ de su correo, nunca el
   correo entero; «Lo pidió la clienta» si fue ella; «Lo hizo la plataforma» si no fue una persona: el sistema,
   una automatización o una recuperación desde una copia aparte; una API key, por su nombre) y qué cambió (de qué
   profesional o servicio a cuál, la nueva hora si cambió y, si cambió la duración, la de antes y la de ahora:
   «Duración: 30 min → 60 min»). Una cita borrada que el personal de ERPlora devolvió desde una
   copia aparte conserva sus líneas y suma «Borrada» y «Recuperada».
3. Es solo de lectura: un único botón, **Cerrar**.
Entra: una cita en cualquier estado.
Sale: nada (solo lee).
Si falla: «No se pudo cargar el historial de la cita.»
Implicados: APPOINTMENT-F11, BASE-F114, BASE-F119

### APPOINTMENT-F11 Borrar una cita
Estado: hecho
Actor: propietario, administrador
Pantalla: Agenda
Pasos:
1. Pulsa **Borrar** y confirma «¿Borrar la cita APT-…? En el día a día es mejor Cancelar, que conserva
   el registro.».
2. La cita desaparece de la agenda (queda archivada, no destruida).
3. Por el asistente, si la cita venía de una cita periódica, la respuesta sabe si esta sigue activa, está pausada, ha
   terminado o se borró: solo de una que sigue activa puede avisar de que aún puede reservar más citas.
Entra: una cita pendiente, confirmada, cancelada o no presentada que no esté cobrada.
Sale: el aviso `appointment.appointment.deleted`.
Si falla: «Esta cita no se puede borrar: está en curso, completada o cobrada.»; con su cuenta abierta
en el TPV, «Esta cita tiene una cuenta abierta en el TPV: cóbrala o anúlala allí primero.» Una cita borrada por error que aún no ha llegado la recupera el personal de
ERPlora desde una copia aparte del negocio: vuelve LA MISMA a la agenda, tal como estaba al borrarla, con su
número, su clienta, sus servicios, su profesional, su hora, sus notas, su serie y su historial, que suma la línea
«Recuperada». Nunca vuelve para una clienta que el negocio ya no
tiene. Si seguía reservada, solo vuelve si encaja como una reserva nueva desde la agenda: si su hora ya no está libre o ya
no cabe en el horario, o si uno de sus servicios o su profesional ya no se reservan, no vuelve y Recuperaciones dice por
qué; una cancelada vuelve cancelada. Una que el negocio volvió a reservar (la misma clienta a la misma hora, o su
serie en esa fecha) se queda como está. Solo la que el negocio ya no tiene vuelve como cita nueva, reservada como cualquier
otra (otro número y sin su historial; uno de sus servicios que el negocio volvió a crear, con su nombre en su
categoría, cuenta como el mismo), con las mismas condiciones.
Implicados: APPOINTMENT-F10, BASE-F114

### APPOINTMENT-F12 Crear una cita periódica
Estado: hecho
Actor: empleado (para sí), responsable, asistente
Pantalla: Periódicas
Pasos:
1. En **Periódicas**, pulsa **Nueva cita periódica**.
2. Elige la clienta, los servicios, el profesional (solo los que los hacen), la repetición (cada día,
   cada semana, cada dos semanas o cada mes), el día de la semana si aplica, el día de inicio, la hora,
   los minutos y, si quieres, «Termina el (opcional)» o «Número de citas (opcional)».
3. Pulsa **Crear cita periódica**: se crea la serie y se reservan sus citas hasta la antelación máxima de
   los ajustes.
4. Por el asistente, la tarjeta de confirmación pone delante la clienta, cuándo se repite (el primer día, la hora y
   cada cuánto) y el servicio; después, la profesional. Al confirmarla, contesta cuántas citas se han reservado y las
   fechas de la primera y la última: tres viernes desde el 8 de enero van «del 8 al 22 de enero», aunque la antelación
   máxima llegue más lejos.
Entra: la clienta, los servicios y el profesional (Clientes, Servicios y Personal) y los ajustes de
Citas.
Sale: la serie activa, sus citas y el aviso `appointment.recurring.created`.
Si falla: el motivo en el panel; si la serie se creó y alguna fecha no cupo, se listan con su motivo.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la cita periódica se creó. Si
vuelves a crearla no se duplicará.»; al volver a pulsar **Crear cita periódica**, si la serie ya se había creado, se queda
esa, no se reserva ninguna cita dos veces y el aviso dice lo que ya estaba («Nada nuevo que reservar: sus 3 citas ya
estaban reservadas»). Si antes se cambia algo y ya se había creado, no se crea nada más: «La cita periódica de Lucía
Pérez ya se creó, tal como estaba antes de tus últimos cambios. Búscala en Periódicas: si vuelves a crearla, se creará
otra.»; si entretanto se borró, «Esa cita periódica no existe en este negocio.».
Implicados: SERVICE-F33, BASE-F114 (el personal de ERPlora recupera desde una copia aparte la serie que el negocio ya no
tiene con esta misma creación, después de sus citas: no reserva ninguna fecha que ya tenga cita; una borrada vuelve la
misma, APPOINTMENT-F15)

### APPOINTMENT-F13 Reservar las citas de una serie
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Periódicas
Pasos:
1. Pulsa **Reservar citas** en la fila de la serie.
2. Se reservan las fechas de la ventana (de hoy a la antelación máxima; con 0, 90 días) que aún no
   estaban dadas, como mucho 50 por vuelta; la pantalla sigue sola con la siguiente vuelta.
3. Una fecha que no cabe (cerrado, el profesional no trabaja, bloqueo, otra cita, pasado, demasiado
   pronto) se salta y se lista con su motivo; las demás se reservan. Una fecha que se canceló a mano no
   se vuelve a reservar.
4. Un aviso que flota dice solo lo que ha pasado: cuántas citas se han reservado («8 citas reservadas») y, si alguna
   no cupo, cuántas no se han podido reservar, con cada fecha y su motivo; entonces se queda hasta que se cierra. Si ya estaban todas: «Nada nuevo
   que reservar: sus 8 citas ya estaban reservadas».
5. Si la serie aún no tiene ninguna fecha en la ventana, el aviso dice que todavía no hay nada que reservar
   porque su próxima fecha queda más lejos que la antelación máxima, y que pulses «Reservar citas» en la
   serie cuando se acerque.
6. Por el asistente, la respuesta dice cuántas citas se han reservado y las fechas de la primera y la última; si no
   había nada nuevo que reservar, lo dice sin dar fechas.
Entra: una serie activa y la antelación máxima de los ajustes.
Sale: las citas reservadas, cada una con su aviso `appointment.appointment.created`.
Si falla: una serie pausada pide reactivarla («Esa cita periódica está pausada: reactívala para reservar sus
citas.»); una sin fechas, «Esta cita periódica ya no tiene fechas que reservar.».
Implicados: SCHEDULE-F11, STAFF-F16

### APPOINTMENT-F14 Editar una serie de esta cita en adelante
Estado: hecho
Actor: empleado (las suyas), responsable, asistente
Pantalla: Periódicas, Agenda
Pasos:
1. Pulsa **Editar serie**, o cambia en la Agenda una cita de la serie (desde su panel o arrastrándola) y elige
   **Esta y todas las siguientes**.
2. Cambia la hora, los minutos, la repetición, el día de la semana, el profesional o los servicios. Con otros
   servicios, «Duración (min)» pasa a lo que tarda en hacerlos su profesional, salvo que hayas escrito otra; con
   solo cambiar de profesional se queda como estaba. El panel dice desde qué fecha se aplica, cuántas citas
   alcanza y, si las hay, cuántas no se tocarán y por qué:
   ya cobradas, con la cuenta abierta en el TPV, o ya empezadas o completadas. Son las mismas que cuenta el
   aviso al guardar.
3. Pulsa **Guardar de esta cita en adelante**.
4. Lo anterior a hoy, lo cancelado, lo en curso, lo completado y lo cobrado no se toca. Las citas que
   siguen cayendo en la pauta se mueven; las que ya no caen se cancelan; las que no caben se quedan como
   estaban y se listan; las fechas nuevas se reservan solas (si la serie está activa: editar una serie
   pausada la deja pausada; la que se pausó porque su profesional se dio de baja vuelve a reservar al
   darle otro). Una cita cancelada por no caer ya en la pauta deja libre su fecha: si la pauta vuelve,
   se reserva otra vez. Lo que tiene su cuenta abierta en el TPV tampoco se toca. Si en la Agenda llevas la cita a
   otro día, esa misma cita pasa a ese día y la serie se repite desde él.
5. Un aviso que flota dice solo lo que ha pasado: cuántas citas se mueven, con quién y con qué servicios van ahora,
   cuántas fechas nuevas se reservan, cuántas se cancelan, cuántas siguen sin tocar (cobradas, con la cuenta
   abierta en el TPV o ya empezadas, cada una por su nombre), cuáles se quedan a su hora y qué fechas nuevas no se han
   podido reservar, con su día y su motivo; si son más de las 50 que se reservan de una vez, dice desde qué fecha
   faltan y que se reservan con **Reservar citas** en la serie;
   si no ha hecho falta cambiar ninguna, «Guardado: no ha hecho falta cambiar ninguna cita.». Se va solo, salvo
   que alguna cita se quede a su hora o alguna fecha nueva no se haya podido reservar: entonces sigue hasta que se
   cierra.
6. Por el asistente, la tarjeta de confirmación pone delante la serie, desde cuándo y lo que cambia de cuándo se
   repite, y después la profesional y los servicios nuevos.
Entra: una serie y la fecha desde la que cambia.
Sale: la serie partida en dos (la vieja termina el día antes) o, si el cambio empieza en su primera
fecha, la misma serie editada; el aviso `appointment.recurring.updated`.
Si falla: «Termina el (opcional)» antes de la fecha del cambio o del inicio de la serie, en ese campo («El
final no puede ser anterior al inicio.»). Si la cita que llevas a otro día no cabe allí, o ya no se puede mover
(cobrada, con la cuenta abierta, empezada, cancelada o pasada), no cambia nada y la Agenda dice por qué.
Implicados: ninguno

### APPOINTMENT-F15 Pausar, reactivar o borrar una serie
Estado: hecho
Actor: empleado (las suyas), responsable, asistente
Pantalla: Periódicas
Pasos:
1. Apaga el interruptor **Activa** para que deje de reservar; enciéndelo para reactivarla.
2. **Borrar** pide confirmar que se borran las citas periódicas de esa clienta; las citas ya reservadas se
   conservan.
3. Por el asistente, cada cita ya reservada dice cómo está la cita periódica de la que viene: activa, en pausa,
   terminada (ya no le quedan fechas) o borrada.
Entra: una serie.
Sale: `appointment.recurring.updated` o `appointment.recurring.deleted`.
Si falla: «No se ha podido cambiar el estado de la cita periódica.» y la serie sigue como estaba. Una serie borrada por
error la recupera el personal de ERPlora desde una copia aparte del negocio si en la copia seguía
reservando (activa, con su profesional y sin terminar): vuelve LA MISMA a **Periódicas**, activa, con su clienta, sus
servicios, su profesional, su repetición y las citas que ya había reservado. No reserva
nada por sí sola: sus fechas siguientes se reservan con **Reservar citas**, que salta las que ya tienen cita. Solo
vuelve si hoy se podría crear: si su clienta
ya no está en el negocio, o su profesional o uno de sus servicios ya no se reservan, no vuelve y Recuperaciones dice por
qué. Una que el negocio volvió a crear (la misma clienta, que se repite igual el mismo día a la misma hora) se queda como
está. La que el negocio ya no tiene se crea de nuevo como una serie nueva.
Implicados: BASE-F114

### APPOINTMENT-F16 Bloquear tiempo en la agenda
Estado: hecho
Actor: responsable, asistente
Pantalla: Agenda (Por profesional), asistente
Pasos:
1. Pide al asistente un bloqueo con título, inicio y fin, tipo (festivo, vacaciones, descanso, comida,
   reunión, mantenimiento u otro), si es de día entero y, si es de un profesional, cuál.
2. O créalo desde la agenda «Por profesional»: **Bloquear tiempo**, encima de la agenda, abre el diálogo con el
   título (vacío, toma el nombre del tipo), el tipo (descanso, comida, reunión, mantenimiento u otro), **Para**
   (vacío, **Todo el negocio**; o un profesional), el día, **Empieza** y **Termina** o **Todo el día** (con su
   **Último día**, que también enseña uno con horas que acaba otro día; cambiar el día mueve los dos), y la
   **Repetición**: no se repite, cada día, cada semana, cada dos semanas o cada mes,
   **Hasta** un día (incluido). **Bloquear** se enciende cuando tiene sus horas y, si se repite, su último día; lo
   que falta lo dice encima del botón. En «Por profesional · Día», quien puede bloquear y toca un hueco libre
   elige, en un menú junto al hueco, entre **Nueva cita** y **Bloquear este hueco**, que abre el mismo diálogo con
   ese día, esa hora (una hora de bloqueo) y ese profesional puestos; quien bloquea pero no reserva va directo al
   diálogo. Un aviso que flota y se va solo dice «Tiempo bloqueado.».
3. Desde ese momento nadie puede reservar en esa franja; sin profesional, bloquea todo el negocio. Un
   bloqueo de día entero cubre esos días enteros, en la reserva y en las horas libres.
4. La agenda «Por profesional» del día lo pinta rayado en su columna (o en todas, si es del negocio). Dos bloqueos que
   coinciden en una columna (el del negocio y el de la profesional, por ejemplo) se la reparten, uno al lado del otro,
   como dos citas a la misma hora.
5. Tocar un bloqueo pintado lo abre en **Tiempo bloqueado** para cambiarlo (**Guardar cambios**) o quitarlo con
   su icono de quitar. Uno de una sola vez pide confirmación antes de quitarlo y no pasa a repetirse. Uno que se
   repite pregunta antes **Solo este** o **Este y los siguientes**: lo anterior a ese día se queda como estaba, y
   el bloqueo repetido se corta en dos; cambiar su repetición (cada cuánto o hasta cuándo) vale desde ese día y no
   pregunta. Una fecha que se cambió sola sigue perteneciendo a su repetición. Un aviso que
   flota y se va solo dice «Bloqueo cambiado.» o «Bloqueo quitado.».
6. Por el asistente, la tarjeta de confirmación pone delante de quién es el bloqueo (si es de una persona), su
   inicio y su fin como un periodo («26 nov 2026, 14:00–15:00») y qué es.
Entra: el profesional (Personal), si el bloqueo es suyo.
Sale: `appointment.blocked_time.created` / `appointment.blocked_time.updated` /
`appointment.blocked_time.deleted`.
Si falla: «El final no puede ser anterior al inicio.» bajo «Termina», que se quita al corregir «Empieza» o
«Termina»; una repetición que termina antes del primer día,
«Un bloqueo no puede dejar de repetirse antes de su primer día»; cambiar desde una fecha hacia atrás,
«Este cambio empieza antes de la fecha elegida: también cambiaría bloqueos anteriores»; quitar o cambiar
uno que ya no está, «Ese bloqueo no existe en este negocio.».
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el tiempo se bloqueó. Si
vuelves a bloquearlo no se duplicará.»; al volver a pulsar **Bloquear**, si el bloqueo ya se había hecho, se queda ese
(con todas sus fechas, si se repite) y no se hace otro. Si antes se cambia algo y ya se había hecho, no se hace nada
más: «El bloqueo Formación ya se hizo, tal como estaba antes de tus últimos cambios. Búscalo en la agenda: si vuelves a
bloquear el tiempo, se hará otro bloqueo.».
Implicados: ninguno

### APPOINTMENT-F17 Cobrar la cita en el TPV
Estado: hecho
Actor: responsable, empleado (sus propias citas), con permiso de vender en Venta
Pantalla: Agenda
Pasos:
1. Pulsa **Cobrar** en la fila de la cita.
2. Citas abre en el TPV una cuenta enlazada a la cita, titulada con la clienta y el número de la cita («Lucía · APT-20261116-0001»), con una
   línea **de servicio** por cada servicio de la cita (como si se tocara en «Servicios» del TPV),
   con el profesional que lo hizo y **al precio con que se reservó** (el propio de la
   profesional incluido; 0 si el servicio era «Gratis»), aunque el catálogo haya cambiado o el servicio se haya archivado desde
   entonces, y lleva a **Venta** con esa cuenta en pantalla. La cuenta ya lleva **asignada a la clienta** de la cita, como si se hubiera
   elegido en «Asignar cliente».
3. En el TPV se añaden productos o descuentos, un servicio se
   puede pagar con un **bono** de la clienta y se cobra como cualquier venta: la venta es de la clienta y
   la compra suma en su ficha. Si en el TPV se le quita o se cambia la clienta, volver con
   **Ir a la cuenta** la deja como la dejó el TPV.
4. Una cita tiene **una sola cuenta**: mientras sigue abierta, el botón se llama **Ir a la cuenta** y
   vuelve a ella (nunca abre otra, aunque se pulse a la vez en dos dispositivos); si se anula la cuenta
   en el TPV, **Cobrar** abre una nueva. Con la cuenta abierta, la cita no se cancela, ni se marca como
   no presentada, ni se borra, ni cambia de servicios ni de profesional: primero se cobra o se anula la
   cuenta. El día, la hora, la duración y las notas sí se cambian.
5. Al cobrar la última línea de su cuenta, la cita queda **cobrada** y, si no lo estaba, **Completada**;
   **Cobrar** sale en gris. Si en el TPV se cobra solo una parte, la cita sigue sin cobrar y **Ir a la
   cuenta** lleva a lo que falta; si lo que falta se quita de la cuenta en el TPV, la cuenta se cierra y la cita
   queda cobrada con lo pagado. Si la venta se anula, la cita deja de estar cobrada y **Cobrar** vuelve a
   estar activo; si se cobró en partes y se anula una, la cuenta nueva lleva solo los servicios de esa parte,
   nunca lo que ya está pagado ni lo que se quitó de la cuenta, tampoco si se quitó de la cuenta nueva. Si en el TPV
   la cuenta se **divide**, lo que pasa a la otra sigue siendo de la cita y de su clienta: **Ir a la cuenta** lleva a donde quede
   algo suyo por cobrar y la cita queda cobrada con la última parte. Si se **junta** con otra, la cita sigue a la
   cuenta que queda y se cobra con ella; si las dos eran de citas, quedan cobradas las dos. En su historial,
   «Cobrada», la «Completada» que trae el cobro y «Venta anulada» dicen quién cobró o anuló la venta en
   el TPV, como el resto de cambios.
6. Al cobrar la cita entera, el documento de la venta en el TPV ofrece **Reservar la próxima cita**: se abre
   la agenda con «Nueva cita» ya rellenada con la clienta, los servicios y el profesional
   de la cita cobrada, en el día de hoy; solo queda elegir día y hora y pulsar **Añadir cita**. Se puede
   cerrar sin reservar. No se ofrece si se cobra solo una parte de la cuenta, ni a quien no puede reservar
   citas, ni con **Ofrecer reservar la próxima cita al cobrar una** apagado en Ajustes.
Entra: una cita pendiente, confirmada, en curso o completada que no esté cobrada; para la próxima, la cita
recién cobrada (`appointment.appointment.get`) y los ajustes de Citas, que el TPV lee al abrir el documento
(`appointment.settings.get`).
Sale: la cuenta abierta en Venta (`sale.order.opened`) y aquí `appointment.appointment.check_opened`; al
cobrar, el aviso de Venta `sale.sale.created_from_appointment` (o `sale.order.completed`, si la cuenta se cierra al
quitar lo que faltaba) y aquí `appointment.appointment.charged`;
al anular la cuenta, `sale.order.voided` y aquí `appointment.appointment.check_closed`.
Si falla: «Una cita cancelada o no presentada no se cobra.»; ya cobrada, también si el TPV la acaba de
cobrar y el aviso aún no ha llegado, «Esta cita ya está cobrada.»; un servicio sin categoría fiscal, el aviso de que
hay que ponérsela en Servicios antes de cobrar; con Venta apagada, «El TPV (Venta) no está activo en este
negocio: la cita no se puede cobrar allí.»; un precio que no es el de la cita, la
frase de Venta; sin permiso de vender, el aviso de Venta. Si la ficha de la clienta ya no está disponible
(eliminada, unida a otra o con los datos borrados) o quien cobra no tiene permiso para asignar clientes, la
cuenta se abre igual, sin cliente, y el TPV sigue ofreciendo «Asignar cliente». Si la cita ya no se pudo
leer al pedir la próxima, «Esa cita ya no se pudo leer. Añade la próxima con «Añadir cita».».
Implicados: APPOINTMENT-F01, APPOINTMENT-F19, SALE-F26, SALE-F27, SALE-F30, SALE-F38, CUSTOMER-F19, CUSTOMER-F20

### APPOINTMENT-F18 Cita que reserva la clienta
Estado: hecho
Actor: clienta (WhatsApp, reserva online)
Pantalla: ninguna
Pasos:
1. La automatización ofrece las horas libres (APPOINTMENT-F02) y reserva con origen «WhatsApp» o
   «Reserva online».
2. Con **Confirmar automáticamente las citas que reserva la clienta** encendido (de fábrica), nace
   **Confirmada**; apagado, nace **Pendiente** y suma en **N por confirmar** y en la campana de la barra de
   arriba («Citas por confirmar»), en todos los dispositivos de quien ve esa agenda. Si un servicio de la cita
   tiene **Requiere confirmación** (Servicios), nace **Pendiente** aunque esté encendido.
3. Siempre con la antelación mínima, nunca en el pasado ni encima de otra cita del profesional.
4. La cita da su día y su hora listos para decírselos a la clienta («miércoles, 2 de diciembre de
   2026», «17:00»), en su idioma y en el reloj del negocio.
Entra: las horas libres, la ficha de la clienta (la conversación la reconoce por su teléfono) y los
ajustes de Citas.
Sale: la cita **Confirmada** o **Pendiente** con su origen y el aviso `appointment.appointment.created`.
Si falla: demasiado pronto (`appointment.too_soon`), en el pasado (`appointment.in_past`) o la hora ya
tomada (`appointment.slot_taken`); la automatización ofrece otra hora.
Implicados: CUSTOMER-F26, ONLINE_BOOKING-F01, ONLINE_BOOKING-F13

### APPOINTMENT-F19 Ajustar las reglas de reserva
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Ajustes
Pasos:
1. Abre la pestaña **Ajustes** de Citas.
2. Cambia los ajustes y pulsa **Guardar**: «Ajustes guardados.» Se guarda solo lo que cambia.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
   «El calendario empieza a las (hora)» y «El calendario termina a las (hora)» marcan las horas que se ofrecen y las
   que la agenda del día enseña siempre; una cita ya reservada fuera de ellas se sigue viendo.
   Con **Ofrecer reservar la próxima cita al cobrar una** (encendido de fábrica), al cobrar una cita entera
   el TPV ofrece reservar la siguiente.
3. Salir de **Citas → Ajustes** con un cambio sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando»
   lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, salen como están guardados.
Entra: los ajustes actuales de Citas.
Sale: `appointment.settings.updated`.
Si falla: cada motivo bajo su campo, una sola vez, sin perder lo escrito: el aviso «No se pudieron
guardar los ajustes.» de encima de «Guardar» no lo repite; un calendario que termina antes de empezar, «El calendario
tiene que terminar después de empezar.», bajo la hora de fin (bajo la de inicio si solo se cambió esa), que se
quita al corregir cualquiera de las dos. Como en
las ventanas de formulario, el aviso se quita en cuanto se cambia algo y el motivo de un campo en cuanto se
corrige ese campo; los dos vuelven si el siguiente intento también se rechaza. Un rechazo sin campo se quita
con el primer cambio.
Implicados: APPOINTMENT-F17, ONLINE_BOOKING-F13, ONLINE_BOOKING-F14

### APPOINTMENT-F20 Ver las citas de una clienta en su ficha
Estado: hecho
Actor: quien ve la agenda
Pantalla: Historial de visitas (ficha de Clientes)
Pasos:
1. Abre la ficha en **Clientes**.
2. Al final, el bloque **Historial de visitas** enseña sus 10 últimas citas, la más reciente primero,
   con el día y la hora, los servicios, el profesional, el estado y las notas (la interna primero).
Entra: las citas de la clienta que quien mira puede ver. Por la API o el asistente la clienta se nombra por su
nombre (entero o una parte, con tildes o sin ellas, como la encuentra la lista de Clientes: «Lucía», «Lucia
Fernandez»), su teléfono o su email; por teléfono o email, solo quien ve el contacto de los clientes (BASE-F119).
Si encajan varias clientas, la respuesta dice cuáles para elegir.
Sale: nada (solo lee). Una automatización lo lee sin notas ni motivos.
Si falla: «No se pudo cargar el historial de visitas.» · vacío: «Este cliente aún no tiene citas.»
Implicados: CUSTOMER-F24, BASE-F119

### APPOINTMENT-F21 Reservar varias citas de golpe (bono o curso)
Estado: hecho
Actor: responsable, asistente
Pantalla: ninguna
Pasos:
1. Pide al asistente varias citas para la misma clienta, servicios y profesional (hasta 50).
2. Se reservan todas o ninguna: si una no cabe, se dice cuál y por qué.
Entra: la clienta, los servicios, el profesional y las fechas con su hora.
Sale: las citas reservadas, cada una con su aviso `appointment.appointment.created`.
Si falla: «{hora}: {motivo}» de la primera que no cabe; no se reserva ninguna.
Implicados: ninguno

### APPOINTMENT-F22 Cambiar las notas o el contacto de una cita
Estado: hecho
Actor: empleado (las suyas), responsable, asistente
Pantalla: Agenda (Editar), asistente
Pasos:
1. En «Editar la cita» cambia las notas, o pide al asistente corregir el teléfono o el email. **Editar** solo
   está en una cita pendiente o confirmada sin cobrar; las notas de cualquier otra se cambian por el asistente.
2. Solo cambia lo que se envía. El teléfono se guarda en formato internacional, con el prefijo del país;
   uno que no es un número válido se rechaza y no se guarda nada.
3. Quien no ve el contacto de los clientes recibe la cita sin el teléfono ni el email de la clienta; cambiar las
   notas los deja como estaban.
Entra: una cita.
Sale: `appointment.appointment.updated` (sin línea de historial si solo cambian notas o contacto).
Si falla: el teléfono no válido se rechaza sin guardar nada («Ese teléfono no es un número válido del país del
negocio. Revísalo o escríbelo con su prefijo internacional (por ejemplo +44…).»); una cita que no existe, «Esa cita
no existe en este negocio.».
Implicados: CUSTOMER-F11, BASE-F119

### APPOINTMENT-F23 Unir las citas al fusionar dos fichas de clienta
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En **Clientes** se fusionan dos fichas (`customer.customer.merged`).
2. Todas las citas y series de la absorbida pasan a la que se queda; los nombres guardados en cada cita
   no cambian. Repetirlo no cambia nada más.
Entra: el aviso de Clientes con la ficha que queda y la absorbida.
Sale: `appointment.appointment.reassigned`.
Si falla: no se queda a medias (todo o nada) y se reintenta solo.
Implicados: CUSTOMER-F13, ONLINE_BOOKING-F09

### APPOINTMENT-F24 Vaciar los datos de una clienta al borrarla
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En **Clientes** se borran los datos personales de una ficha (`customer.customer.erased`).
2. Sus citas (en cualquier estado, también las borradas) se quedan sin nombre, teléfono, email, notas y
   motivo de cancelación; sus series sin nombre, y pausadas; su historial sin nombres ni motivos; y los
   avisos de cita creada que dejaron, sin su nombre.
3. Donde estaba el nombre, la agenda dice «Cliente borrado». Se quedan la cita, su número, los
   servicios, el precio, el profesional, la hora, el estado y la venta.
Entra: el aviso de Clientes con la ficha borrada.
Sale: las citas, las series, el historial y los avisos vaciados.
Si falla: no se queda a medias (todo o nada) y se reintenta solo.
Implicados: CUSTOMER-F16, ONLINE_BOOKING-F12

### APPOINTMENT-F25 Un profesional se da de baja con citas futuras
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En **Personal** se da de baja a alguien (`staff.member.terminated`).
2. Sus citas futuras pendientes o confirmadas pasan al carril **Sin asignar**, con «Profesional dado de
   baja: hay que reasignarla» en su historial, y la agenda avisa «{n} citas no tienen profesional:
   asígnalas editándolas o arrastrándolas a un profesional.». El aviso cuenta solo las que aún se pueden
   asignar (pendientes o confirmadas y sin cobrar): cancelada, completada o cobrada, ya no. Sus series se pausan.
3. Desactivar a alguien o marcarlo no reservable no toca sus citas: siguen en su columna con el aviso
   «… ya no admite citas nuevas».
Entra: el aviso de Personal con el profesional dado de baja.
Sale: `appointment.appointment.unassigned` por cada cita y las series pausadas.
Si falla: no se queda a medias (todo o nada) y se reintenta solo.
Implicados: STAFF-F06

### APPOINTMENT-F26 Un servicio se archiva con citas o series que lo usan
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En **Servicios** se archiva un servicio (`service.service.archived`).
2. Nada se cancela ni se cambia (el mercado: Fresha, Phorest, TimeTap): las citas ya reservadas lo
   conservan (nombre, precio y duración congelados) y se pueden cobrar y mover, con sus horas libres al
   editarlas; ya no se ofrece para reservar.
3. Una serie que lo usa salta sus fechas nuevas con el motivo «Un servicio de esta serie ya no se puede
   reservar.» (`service_unavailable`) hasta que se edita con otro servicio.
4. Antes de archivar, Servicios puede preguntar cuántas citas próximas lo usan
   (`appointment.appointment.count_active_for_service`).
Entra: el servicio archivado (Servicios).
Sale: nada cambia en Citas.
Si falla: una reserva nueva con ese servicio se rechaza (`appointment.service_not_bookable`).
Implicados: SERVICE-F04

### APPOINTMENT-F27 Ver la agenda de la semana
Estado: hecho
Actor: empleado (la suya), responsable
Pantalla: Agenda (Por profesional · Semana)
Pasos:
1. En «Por profesional», pulsa **Semana**: una columna por día, de lunes a domingo, y una fila por
   profesional; ‹ › avanza de semana en semana.
2. Las citas de cada día salen en orden, una debajo de otra. En «Lista», **Semana** enseña las citas de
   los siete días: cada fila dice el día, la hora y la clienta, como la lista del día, también en el teléfono,
   donde el día y la hora pasan a dos líneas.
Entra: las citas de la semana y los profesionales reservables.
Sale: nada (solo lee).
Si falla: «No se han podido cargar los profesionales.» con **Reintentar**, en lugar de la rejilla.
Implicados: ONLINE_BOOKING-F08

### APPOINTMENT-F28 Recibir el aviso del sistema de una cita nueva o cancelada
Estado: hecho
Actor: empleado (las de su agenda), responsable
Pantalla: Aviso del sistema, Agenda
Pasos:
1. Una clienta reserva o cancela ella misma (WhatsApp, reserva online).
2. Al momento, el dispositivo con la aplicación de ERPlora instalada lo avisa con un aviso del sistema,
   aunque nadie esté mirando la pantalla: «Nueva cita» o «Cita cancelada» con el nombre de la clienta y,
   debajo, los servicios, el día y la hora, y con quién.
3. Lo que hace el mostrador no se avisa (quien lo hace ya lo sabe), y un empleado solo oye lo de su
   agenda.
4. Al tocar el aviso se abre la Agenda en el día de esa cita.
5. En Android, la primera vez que hay algo que avisar, la aplicación lo pregunta antes con una frase suya,
   «Deja que te avisemos», con «Ahora no» y «Activar los avisos»; después pregunta Android. Tras
   «Ahora no» no se vuelve a preguntar sola.
Entra: las reservas y cancelaciones que hizo la clienta en las últimas 24 horas.
Sale: nada (solo lee).
Si falla: si se corta la conexión o se vuelve a abrir la aplicación, llegan otra vez las de las últimas 24
horas y el dispositivo no repite un aviso que ya dio; el primer día de un dispositivo solo aprende las que
ya había, sin avisarlas todas de golpe. En un navegador no hay aviso del sistema: lo que espera se ve en la
Agenda. En Android, con los avisos negados no sale ninguno. Una clienta cuyos datos se borraron sale sin
nombre («Nueva cita»).
Implicados: BASE-F113, BASE-F133

### APPOINTMENT-F29 Cambiar el tamaño de la agenda por profesional
Estado: hecho
Actor: empleado, responsable
Pantalla: Agenda (Por profesional · Día)
Operaciones: ninguna
Pasos:
1. En «Por profesional · Día», junto a la lupa de encima de la agenda, pulsa **Acercar** para ver más de cada cita
   (en una de media hora se leen enteros la clienta y su servicio aunque sean largos) o **Alejar** para ver más
   horas en la pantalla; a las que no caben se llega bajando por la agenda.
2. Hay cuatro tamaños; el botón que ya no puede ir más allá sale en gris. Las horas, las citas, lo bloqueado y lo
   cerrado cambian de tamaño juntos, y la hora que estaba arriba de la agenda sigue arriba.
3. Tocar un hueco, abrir una cita y arrastrarla funcionan igual en cualquier tamaño.
4. Este dispositivo recuerda el último tamaño y la agenda se abre así la próxima vez. Cada dispositivo guarda el
   suyo: la tableta del mostrador y el teléfono pueden ir distintos.
Entra: nada (solo cambia cómo se ve la agenda).
Sale: nada.
Si falla: un navegador que no guarda nada (el modo privado) cambia el tamaño igual, pero cada vez abre la agenda en
el tamaño de siempre.
Implicados: ninguno

### APPOINTMENT-F30 La clienta recibe un recordatorio antes de su cita
Estado: no hecho — falta la tarea programada que avisa cuando la cita entra en la ventana y la confirmación de la
clienta desde el mensaje (hub#2859)
Actor: la plataforma, clienta
Pantalla: ninguna (se ve en la Agenda y en el historial de la cita)
Pasos:
1. Una tarea programada de Citas revisa cada minuto las citas que entran en la ventana del recordatorio: las que
   empiezan dentro de 24 horas, siguen pendientes o confirmadas y no han recibido ya el recordatorio. Por cada una
   anota que ya lo tiene y lanza el aviso `appointment.appointment.reminder_due`, una sola vez por cita y hora.
2. No recibe recordatorio una cita reservada o movida a una hora que empieza dentro de menos de 24 horas, ni una
   anulada, completada o marcada como no presentada. Si el sistema estuvo parado, las citas que siguen pendientes o
   confirmadas y entraron en la ventana mientras tanto lo reciben al volver, una sola vez.
3. El aviso arranca la automatización de fábrica «Avisar por WhatsApp a la clienta antes de su cita» de la Bandeja de
   WhatsApp (WHATSAPP_INBOX-F39), que el negocio enciende en Automatizaciones. Citas no manda el mensaje: solo dice
   qué cita entra en la ventana. El recordatorio sale por WhatsApp; el correo queda para cuando Automatizaciones
   pueda mandar correos a clientes (hub#3254): la Bandeja de correo ya los envía, pero Automatizaciones todavía no.
4. La clienta recibe el WhatsApp con el día, la hora, el servicio y el profesional, y dos botones: **Confirmar** y
   **Anular**.
5. **Confirmar** no cambia el estado de la cita: deja la marca **«Confirmada por la clienta»** (se ve en la Agenda y
   en el historial) con su propio aviso `appointment.appointment.customer_confirmed`, nunca
   `appointment.appointment.confirmed`, para que no salga el aviso de la confirmación del equipo (WHATSAPP_INBOX-F23).
   Una Pendiente sigue Pendiente hasta que la confirme el equipo (APPOINTMENT-F03). Si la marca ya estaba, se le dice
   y el botón no cambia nada.
6. **Anular** anula su cita con la política de la clienta (APPOINTMENT-F06): «Permitir que la clienta cancele su
   cita» y «Antelación mínima para cancelar (horas)». Fuera de plazo, o con la cancelación apagada, se le explica y
   la cita sigue. En el historial queda que lo pidió la clienta, como en F06.
7. El botón actúa sobre la cita que nombraba el recordatorio, nunca sobre otra de la clienta aunque haya reservado
   otra después (WHATSAPP_INBOX-F38). El recordatorio sale una vez por cita y hora: el momento del cambio cuenta como
   el de la reserva, así que mover la cita a una hora que empieza dentro de menos de 24 horas no manda recordatorio,
   y a una más lejana manda uno para la hora nueva (el de la hora vieja no se repite).
Entra: las citas del negocio con su hora, su estado y la ficha de la clienta; los ajustes de cancelación de la
clienta.
Sale: el aviso `appointment.appointment.reminder_due` por cada cita y hora que entra en la ventana, una vez; la marca
«Confirmada por la clienta» (`appointment.appointment.customer_confirmed`) o la cita anulada
(`appointment.appointment.cancelled`) con su línea en el historial cuando la clienta toca el botón.
Si falla: una cita sin ficha o sin teléfono no recibe nada; el motivo de lo que no sale queda en el historial de la
automatización (WHATSAPP_INBOX-F39), nunca en la Agenda.
Implicados: APPOINTMENT-F03, APPOINTMENT-F06, WHATSAPP_INBOX-F23, WHATSAPP_INBOX-F38, WHATSAPP_INBOX-F39, FLOW-F33

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien
habla) y la API, con las mismas reglas y los mismos permisos. Una cita se nombra por su id o por su
número (`APT-…`); una clienta, por su id, su nombre, su teléfono o su email (por teléfono o email, solo
quien ve el contacto de los clientes); un servicio y un profesional, por su id o su nombre; una hora, como fecha
y hora de pared del negocio («2026-10-15 10:00»). Si un nombre vale para varios, se dice cuáles y se pide que
elija.

Por el asistente, una cita dicha por su número y un profesional, un servicio o una clienta dichos con palabras se
buscan como los buscará la acción, y la tarjeta enseña lo que encuentra, entero: «Profesional: Bea Ruiz» cuando se dijo
«Bea», «Corte de pelo» cuando se dijo «corte», «Cliente: Lucía Pérez» cuando se dijo «Lucía», y la cita por su clienta,
su día, su hora y su profesional. Al anular o mover una cita, la clienta dicha solo cuenta si la pide ella misma; si la
anula el equipo, la tarjeta no la nombra. Si lo dicho vale para varios o para ninguno, no sale ninguna tarjeta: el
asistente oye cuáles encajan, o que no existe, y pregunta cuál. El «sí» vale solo para lo que enseñó la tarjeta: si
antes de confirmar otro encaja mejor con lo dicho, no se toca nada y sale la tarjeta nueva. Esa búsqueda pide el mismo
permiso que la acción, nunca el de ver la agenda.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las citas de un rango de días, por profesional, estado, clienta o búsqueda, en páginas (hasta 100) | ver citas (todas o las suyas) | F01–F11, F27 | `appointment.appointment.list` |
| Una cita completa (el teléfono y el email de la clienta, solo a quien ve el contacto de los clientes) | ver citas | F04, F10, F22 | `appointment.appointment.get` |
| El historial de una cita | ver citas | F10 | `appointment.appointment.history` |
| Las últimas citas de una clienta, con notas, o solo las que siguen en pie | ver citas | F20 | `appointment.appointment.list_for_customer` |
| Cuántas citas próximas usan un servicio | ver citas | F26 | `appointment.appointment.count_active_for_service` |
| Cuántas reservas de clientas esperan confirmación | ver citas | F03, F18 | `appointment.appointment.count_to_confirm` |
| Lo que la clienta reservó o canceló ella misma en las últimas 24 horas, lo más nuevo primero | ver citas (todas o las suyas) | F28 | `appointment.appointment.notices` |
| Los profesionales de la agenda (los reservables y los que conservan citas) | ver citas | F01, F04, F25, F27 | `appointment.agenda.lanes` |
| Las horas libres de un día y los tramos en que trabaja el profesional | ver disponibilidad | F02, F18 | `appointment.availability.slots` |
| Si una hora concreta se puede reservar y por qué no | ver disponibilidad | F02 | `appointment.availability.check` |
| Los bloqueos de un rango | ver disponibilidad | F16 | `appointment.blocked_time.list` |
| Las series, con búsqueda y filtros | ver citas | F12–F15 | `appointment.recurring.list` |
| Una serie con lo que alcanza un cambio desde una fecha | ver citas | F14 | `appointment.recurring.get` |
| Los ajustes | ver citas | F19 | `appointment.settings.get` |
| La cita dicha por su número al cambiarla, cobrarla o borrarla: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | cambiar citas o borrar citas | F03–F05, F07–F09, F11, F17, F22 | `appointment.appointment.find` |
| El profesional dicho al reservar, al mover una cita, en una serie o en un bloqueo, igual | reservar, cambiar citas o gestionar bloqueos | F01, F04, F12, F14, F16, F21 | `appointment.staff.find` |
| Un servicio dicho de una cita o de una serie: lo que lee la tarjeta para nombrarlo, igual | reservar o cambiar citas | F01, F04, F12, F14, F21 | `appointment.service.find` |
| Los servicios dichos de una cita o de una serie: lo que comprueba antes de sacar la tarjeta, igual | reservar o cambiar citas | F01, F04, F12, F14, F21 | `appointment.service.find_all` |
| La clienta dicha al reservar una cita, varias o una serie, igual | reservar | F01, F12, F21 | `appointment.customer.find` |
| La clienta que pide ella misma anular o mover su cita, igual (si lo hace el equipo, ninguna) | cambiar citas | F06 | `appointment.customer.asking` |
| Lo que cuesta y dura cada servicio ofrecido reservado sin elegir profesional, como lo dice la página de reservas: lo de quien lo hace, «desde» lo más bajo si no todos cobran lo mismo, y la duración del servicio si no todos tardan lo mismo; lo lee el catálogo de la página web, no es herramienta del asistente ni tiene ruta en la API | ver disponibilidad | WEBSITE-F05 | `appointment.service.terms` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Reserva una cita | reservar (o reservarse) | F01, F18 | `appointment.appointment.create` |
| Reserva hasta 50 citas, todas o ninguna | reservar | F21 | `appointment.appointment.bulk_create` |
| Mueve una cita, le cambia profesional o servicios | cambiar citas (o las suyas) | F04, F06 | `appointment.appointment.reschedule` |
| Cambia notas, contacto (y, si se envía, la hora) | cambiar citas | F22 | `appointment.appointment.update` |
| Confirma / inicia / completa | cambiar citas | F03, F07, F08 | `appointment.appointment.confirm`, `.start`, `.complete` |
| Marca no presentada | cambiar citas | F09 | `appointment.appointment.mark_no_show` |
| Cancela (también en nombre de la clienta) | cambiar citas | F05, F06 | `appointment.appointment.cancel` |
| Borra una cita / varias | borrar citas | F11 | `appointment.appointment.delete`, `.bulk_delete` |
| Devuelve a la agenda una cita borrada, la misma | solo la plataforma (al recuperar desde una copia aparte) | F11 | `appointment.appointment.restore` |
| Abre la cuenta de la cita en el TPV | cambiar citas + vender | F17 | `appointment.appointment.charge` |
| Crea, cambia o quita un bloqueo | gestionar bloqueos | F16 | `appointment.blocked_time.create`, `.update`, `.delete` |
| Crea una serie y reserva su ventana | reservar | F12, F13 | `appointment.recurring.create` |
| Reserva las fechas de una serie | reservar | F13 | `appointment.recurring.materialize` |
| Edita una serie desde una fecha | cambiar citas | F14 | `appointment.recurring.update` |
| Pausa / reactiva / borra una serie | cambiar citas | F15 | `appointment.recurring.deactivate`, `.activate`, `.delete` |
| Guarda los ajustes (solo lo enviado) | ajustes | F19 | `appointment.settings.update` |

Cancelar, marcar no presentada, cobrar y borrar son de **riesgo alto** para el asistente: pide
confirmación antes de hacerlas.

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `appointment.appointment.created` | Reserva (una por cita del lote y de la serie) | La cita, su número, la clienta (con su nombre, que se vacía al borrar sus datos), el profesional y su hora |
| `appointment.appointment.confirmed`, `.started`, `.completed`, `.marked_no_show`, `.cancelled`, `.deleted` | Cada cambio de estado | La cita; `confirmed`, además `by_customer` cuando nace confirmada porque la reservó la clienta |
| `appointment.appointment.restored` | Una cita borrada vuelve a la agenda (recuperar desde una copia aparte) | La cita |
| `appointment.appointment.rescheduled` | Mover (hora, profesional o servicios) | La cita, la hora y el profesional nuevos |
| `appointment.appointment.updated` | Cambiar notas o contacto | La cita |
| `appointment.appointment.charged` / `.uncharged` | Venta cobrada / anulada | La cita y la venta |
| `appointment.appointment.check_opened` / `.check_closed` | **Cobrar** abre su cuenta / la cuenta se anula en el TPV, o se cierra con una parte anulada | La cita y la cuenta |
| `appointment.appointment.unassigned` | Baja de su profesional | La cita |
| `appointment.appointment.reassigned` | Fusión de fichas | La ficha que queda y la absorbida |
| `appointment.blocked_time.created`, `.updated`, `.deleted` | Bloqueos | El bloqueo |
| `appointment.recurring.created`, `.updated`, `.deleted` | Series | La serie |
| `appointment.recurring.restored` | Una serie borrada vuelve a Periódicas (recuperar desde una copia aparte) | La serie y su clienta |
| `appointment.settings.updated` | Guardar ajustes con algún cambio | Nada |

Los avisos llevan identificadores, nunca notas ni motivos (pueden llevar datos de salud).

### A qué reacciona

| Aviso de otra app | Qué hace Citas | Flujos |
|---|---|---|
| `customer.customer.merged` (Clientes) | Pasa citas y series de la ficha absorbida a la que queda | F23 |
| `customer.customer.erased` (Clientes) | Vacía los datos de la clienta en citas, series, historial y avisos | F24 |
| `staff.member.terminated` (Personal) | Sus citas futuras pasan a «Sin asignar»; sus series se pausan | F25 |
| `sale.sale.created_from_appointment` (Venta) | Con la última línea de su cuenta, anota la venta en la cita y la completa; con una parte, o ya cobrada, no cambia nada (409 si la cita está cancelada, no presentada o borrada) | F17 |
| `sale.order.completed` (Venta) | Si la cuenta se cerró al quitar lo que faltaba, con una parte ya cobrada, anota la venta en cada cita que tenía algo en ella y la completa; la de una cita ya cobrada, o la de ninguna cita, no cambia nada | F17 |
| `sale.sale.voided` (Venta) | A cada cita que cobró y deja con algún servicio sin pagar le quita la marca de cobrada y su cuenta | F17 |
| `sale.order.voided` (Venta) | Suelta la cuenta anulada: **Cobrar** abre una nueva, o va a la cuenta a la que se pasó una parte | F17 |
| `sale.order.merged` (Venta) | La cita cuya cuenta se juntó con otra pasa a la que queda | F17 |

### Contrato con Ventas

Venta no es requisito de Citas: Citas usa su operación `sale.order.open` por nombre, con la sesión de
quien cobra (su permiso de vender), y reacciona a sus avisos. La cuenta lleva `appointment_id`, el
título «{clienta} · {nº}» y una línea de servicio por servicio (`service_lines`, SALE-F38:
`service_id`, `staff_id` = el profesional y `booked_price` = el precio reservado, que Venta comprueba
contra `appointment.appointment.get`: `services[].service_id` y `services[].price`), para que un bono de
la clienta pueda pagarla (`sale.order.apply_voucher`, SALE-F27); nunca líneas de precio abierto. Cobrar la cuenta emite
`sale.sale.created_from_appointment` con `sale_id` y `appointment_id`, una vez por cada parte cobrada y por cada
cita que lleve algo en ella; anular la venta, `sale.sale.voided` con `sale_id` y `appointment_ids`. Juntar su cuenta
con otra emite `sale.order.merged` con `from_order_id`. Con cada aviso, y al abrir una cuenta, Citas pregunta a
Venta qué hay cobrado de la cita (`sale.sale.of_appointment`: qué cuenta abierta tiene algo suyo por cobrar, si alguna se cobró
hasta no quedar nada en ella, los servicios pagados y anulados, y los que se quitaron de una cuenta cobrada) y solo debe
lo que ninguna venta paga, sin lo quitado; quitar lo que faltaba de una cuenta con una parte cobrada la cierra y emite
`sale.order.completed` con `order_id` y `appointment_ids`; anular la cuenta abierta, `sale.order.voided` con `order_id`. La cita guarda su cuenta
(`order_id`) mientras está abierta: volver a cobrar la consulta con `sale.order.get` y, si sigue abierta,
la devuelve sin abrir otra (Venta, por su parte, devuelve la cuenta abierta de una cita con
`already = true`).

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver toda la agenda | sí | sí | sí | no | `appointment.view_appointment` |
| Ver su propia agenda | sí | sí | sí | sí | `appointment.view_own_appointment` |
| Reservar para cualquiera | sí | sí | sí | no | `appointment.add_appointment` |
| Reservarse citas | sí | sí | sí | sí | `appointment.add_own_appointment` |
| Cambiar cualquier cita (estados, mover, cancelar, cobrar, series) | sí | sí | sí | no | `appointment.change_appointment` |
| Cambiar sus propias citas | sí | sí | sí | sí | `appointment.change_own_appointment` |
| Borrar citas | sí | sí | no | no | `appointment.delete_appointment` |
| Ver disponibilidad y bloqueos | sí | sí | sí | sí | `appointment.view_schedule` |
| Bloquear tiempo | sí | sí | sí | no | `appointment.manage_schedule` |
| Ajustes | sí | sí | no | no | `appointment.manage_settings` |
| Ver el teléfono y el email de la clienta (permiso de dato de la plataforma, BASE-F119) | sí | sí | sí | sí | `base.view_customer_contact` |

«Sus propias» citas son las de la ficha de Personal vinculada a su cuenta; un empleado sin ficha
vinculada ve la agenda vacía con el aviso «Tu cuenta no está vinculada a ninguna ficha de Personal: no hay
agenda tuya que enseñar.».

## Para quien lo mantiene

- **Recuperar desde una copia aparte** (BASE-F114, hub#1284): `apps.py` responde a la plataforma
  (`recoverable_from_copy`, `base.tenancy.recovery`) con las citas de la copia que aún no han llegado y siguen
  reservadas (pendientes o confirmadas, ni borradas ni cobradas; `queries.recovery.appointments_in_copy`, por SQL sobre los
  nombres de los modelos: la copia no es un negocio y no tiene alias). La que el negocio aún guarda borrada vuelve la
  misma por `appointment.appointment.restore` (`queries.recovery.appointments_deleted_in_business`, por su id, salvo que se
  volviera a reservar: otra viva de su clienta a su hora, o de su serie en su fecha, según lo que el negocio guarda de
  ella y no lo que dice la copia; hub#1326). La restauración bloquea primero su serie (como toda escritura: una pasada
  de la serie no reserva esa fecha a la vez) y juzga, si sigue reservada, como una reserva: ficha viva, servicios y
  profesional reservables y la hora libre, con las reglas de una automatización. La que el negocio no tiene
  (`queries.recovery.appointments_not_in_business`: ni la misma, viva o borrada, ni otra de la misma clienta a la misma hora) se
  crea por `appointment.appointment.create`. La clienta se casa por la regla de
  Clientes (`customer.queries.card_in_business`: la misma ficha, aquella en la que se unió o la que se volvió a crear;
  la plataforma recupera las apps en el orden de sus `requires`, así que Clientes va antes). Cada servicio, por la regla
  de Servicios (hub#1341): `appointments_in_copy` lleva en cada cita la lista ENTERA de `service.queries.recovery.services_in_copy`
  (leída una vez, la misma en todas) y `appointments_not_in_business` la pasa a `service.queries.recovery.services_in_business`,
  nunca solo los servicios de las citas (los nombres no son únicos: un servicio que la copia también tenía nunca es el
  perdido hecho otra vez); el mismo, o el que se volvió a crear, a mano o recuperado antes por Servicios (que va antes,
  por los `requires`); sin pareja, el de la copia, que la reserva rechaza (`service.service_not_found`). El profesional,
  por su id. Lo demás lo juzga la propia reserva con las reglas de una automatización: una hora pasada, ocupada, fuera
  de horario o bloqueada, o una clienta que ya no está, no se crea y queda con su por qué. Lee desde `0001_initial`; una
  migración que quite o renombre una de sus columnas cambia también `appointments_in_copy` y su `reads_since`. Las
  series no se leen de la copia (hub#1327). Tests: `tests/test_recovery.py` (también de punta a punta, con la BD del
  negocio y su copia) y `base/tenancy/tests/test_recovery_appointments.py`.
- Anatomía completa (copia de `apps/tax` y `apps/service`): `apps.py`, `models/`, `migrations/`,
  `schemas/` (un módulo por tema), `engine.py` (reglas sin ORM: disponibilidad, horas libres y recurrencias), `queries/`
  (un módulo por tema), `services/` (un módulo por caso de uso), `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y un
  `tests/test_<fichero>.py` por fichero, más `test_integration_{customer,service,staff,schedule,sale,home}.py`
  (con las apps reales, sin dobles) y `test_concurrency.py` (hilos).
- **`requires = ["customer", "service", "staff", "schedule"]`** (choca con el ejemplo de la skill
  `erplora-apps`, que no incluye `schedule`: Citas lee el horario del negocio en cada reserva).
  `Appointment.customer` → `customer.Customer`; `Appointment.staff` y `Recurring.staff` →
  `staff.Member`; `AppointmentService.service` y `RecurringService.service` → `service.Service`. Los
  nombres se resuelven con `find_customer`, `find_service` y `resolve_member` de esas apps. La venta es
  un identificador opaco (`sale_id`): Venta no es requisito.
- **Disponibilidad = Horarios ∩ Personal ∩ citas**: `queries/agenda.py` lee `schedule.hours.for_range` y
  `staff.availability.for_member` (sus operaciones, con un contexto de lectura que añade `schedule.view`
  y `staff.view` a quien reserva: reservar no exige permisos de esas apps), los bloqueos y las citas, y
  `engine.py` decide. Orden de los motivos (el primero gana): `invalid_start`, `in_past`, `too_soon`,
  `too_far`, `outside_schedule`, `outside_staff_hours`, `blocked`, `overlap`. `in_past` y `too_soon` solo
  para la clienta y las series; el mostrador los salta. Un día con `source = none` en Horarios no
  restringe; un día sin horario de Personal solo restringe por ausencias.
- **Lo suyo o todo** (`queries/ownership.py`): `APPOINTMENTS` y `SERIES` declaran con `Owned` de base que una cita y
  una cita periódica son de su profesional (`staff_id` entre las fichas de quien llama, `base.queries.ownership.me`).
  Sin `appointment.view_appointment` una persona lee y toca solo esas: la lista, la ficha, su historial, las citas de
  una clienta, los avisos, la campana, los carriles, las series y Reservas online leen por `APPOINTMENTS.visible(ctx)`
  o `SERIES.visible(ctx)`, y las órdenes buscan la cita o la serie igual (`find_appointment`, `find_series`): la de
  otro profesional da el mismo 404 (`appointment.appointment_not_found`, `appointment.recurring_not_found`) que una
  que no existe. Una llave de API lee como quien la creó (BASE-F125). Quien no tiene a nadie detrás (una
  automatización, la plataforma) no tiene «suyas»: lee todas las que abre su permiso. Que una hora está ocupada no
  abre ninguna cita: a quien
  comprueba una hora se le dice de quién es solo si ve esa agenda, la suya o con `view_appointment`, y a quien no es
  una persona, solo con `view_appointment` (`sees_whose`). `tests/test_guardrails_ownership.py` prohíbe
  `Appointment.objects` y `Recurring.objects` en los paquetes `queries` fuera de su lista cerrada, cada una con su
  motivo (lo que una orden acaba de escribir, las reglas de la agenda, las cuentas y la recuperación desde una copia).
  Tests: `tests/test_queries_ownership.py`, por la ruta real.
- **El contacto de la clienta** (BASE-F119): `customer_phone` y `customer_email` de `AppointmentOut` son los
  campos `PHONE` y `EMAIL` de `apps/customer/schemas/contact.py`, con la marca `CUSTOMER_CONTACT`: live los da nulos a
  quien no tiene `base.view_customer_contact`, en todas las puertas y en toda orden que responde una cita (también las
  de un lote). La cita los sigue guardando: editar las notas no los toca. Nombrar a la clienta por su teléfono o su
  email lo resuelve `find_customer` de Clientes, que sin el permiso solo casa un nombre; la lista de citas no busca ni
  ordena por ellos. Quien no es una persona los recibe vacíos aunque tenga el permiso (`for_caller`). Tests:
  `tests/test_customer_contact.py`, por la ruta real y con una persona de verdad (la empleada, con su ficha).
- **«Las suyas» de quien no es una persona**:
  `may_book_for` y `may_change` piden `add_appointment`/`change_appointment`, o `add_own_appointment`/
  `change_own_appointment` sobre una cita de la ficha propia (`is_own`, con la misma regla que las lecturas). Quien no
  es una persona (el paso de una automatización, una API key, la plataforma) no tiene ficha, así que con el permiso
  «propio» toma las de todo el equipo, y `_judge` lo juzga siempre como la clienta: la que reserva sola elige cualquier
  profesional (la reserva online ya llama con los permisos de todo el equipo). Antes, un paso al que se concedía
  reservar o mover nunca podía («You may only book your own appointments.»), y una API key abierta sobre
  `appointment.appointment.create` tampoco. No presta nada: sin el permiso, `@operation` lo rechaza; una persona sigue
  con «las suyas». Lo usan los pasos de Automatizaciones (FLOW-F12) y desbloquea la cita por WhatsApp
  (WHATSAPP_INBOX-F21 y F22, hub#514). Tests: `test_services_writes.py` (`test_what_is_not_a_person_*`,
  `test_a_person_with_their_own_permission_*`) y `apps/flow/tests/test_services_appointment_steps.py`.
- **Cancelar desde una automatización** (hub#634): `appointment.appointment.cancel` sigue siendo `risk: "high"`, así que
  solo lo recibe un paso que pregunta antes (`ASK_FIRST` de Automatizaciones). Como `is_own` le da a la automatización
  las citas de todo el equipo, la operación declara `ai.yes_permission = change_appointment`: con «solo las suyas», un
  sí prestaría lo que esa persona no puede hacer. Sigue juzgada como la clienta (`cancel`: `not by_person`).
- **Cómo se nombra una cita en una tarjeta**: `AppointmentRefIn.id` lleva la marca `refers` a
  `appointment.appointment.get` y su `label` (clienta, día, hora y profesional, sin los que falten), y el título
  «Cita»; quien no puede leerla no ve el dato. Su `number`, cuando el modelo nombra la cita por su número, lleva
  `NUMBER_SAID`: la lectura interna `appointment.appointment.find`, con la que cada acción sobre una cita la comprueba
  antes de su tarjeta, el mismo `label` y el mismo título, y, si llega con el id, no se repite. Reservas online nombra
  la suya, dicha por su número o por la clienta, con su propia lectura (`online_booking.booking.find`), que la busca
  como sus acciones y le da el mismo `label`. Ventas (`sale.record.get`) y Servicios la nombran por el mismo `label`.
  Vale para la tarjeta del chat y para «Esperan tu respuesta».
- **Cómo se nombra cada dato en una tarjeta** (hub#637): un dato que ningún modelo de Citas nombra lleva su `title`
  en `schemas/`, con su `es` en `locale/`: «Reservar aunque se solape» (`confirm_overlap`), «Fechas y horas»
  (`starts`), «Lo pide la clienta» (`on_behalf_of_customer`), «Se aplica desde» (`from_date` al editar una serie),
  «Reservar desde» y «Reservar hasta» (al reservar sus citas) y «Ficha duplicada» (`absorbed_id`), nunca el título que
  pydantic inventa («Confirm Overlap»). `tests/test_integration_assistant.py` barre todas las escrituras, también las
  reacciones, y `tests/test_i18n.py` comprueba que la tarjeta dice estos nombres, cada uno con español propio de Citas
  y no el de otra app.
- **Cómo se nombra el resto en una tarjeta** (BASE-F97, hub#635): cada id de una escritura de Citas lleva su marca
  `refers` de `schemas/fields.py`, leída como quien pregunta y con su permiso; el trinquete de
  `base/tests/test_assistant_card_values_references.py` deja Citas a 0. El profesional (`staff_id` de reservar varias, editar,
  bloquear y crear o editar una serie; `A_MEMBER`) por su nombre con `staff.member.detail` (`staff.view`); cada cita
  de `bulk_delete` (`ids`, título «Citas») con `AN_APPOINTMENT`, y la tarjeta dice cuántas aunque no pueda nombrar
  ninguna; la serie (`SeriesId` de pausar, reactivar, borrar, reservar y editar; título «Cita periódica»;
  `A_SERIES`) con el `label` de `appointment.recurring.get` (`series_label`: clienta, repetición, día de la semana
  si es semanal o quincenal, y hora, en el idioma de quien lee), que solo ve quien ve esa serie (`visible`); y el
  bloqueo (`BlockedTimeRefIn.id`, título «Bloqueo», `A_BLOCK`) con `appointment.blocked_time.get`, una lectura
  interna (`ai=INTERNAL`, ni herramienta ni ruta; su nombre, en el catálogo de Automatizaciones) con el permiso de
  la lista (`view_schedule`), por su `label` (`block_label`: título, día, hora salvo de día entero, y profesional
  si es suyo). Tests: `tests/test_assistant_card_records.py`.
- **Solapes con bloqueo**: reservar, mover y editar bloquean antes la ficha del profesional
  (`resolve_member(lock=True)`, por id en orden fijo cuando son dos), así que dos reservas del mismo
  profesional a la vez se esperan y la segunda ve la primera (`tests/test_concurrency.py`). Con los
  solapes permitidos, el mostrador tiene que confirmar (`confirm_overlap`, 409
  `appointment.overlap_needs_confirmation` con las citas que pisa); la clienta nunca solapa.
- **Margen después de cada cita**: el motor (`engine.overlapping`) tiene por ocupada cada cita hasta su fin más su
  margen (`Period.margin`, el mayor `buffer_after` de sus servicios, leído hoy del catálogo al cargar la agenda) y la
  reserva que juzga hasta su fin más el suyo (`Agenda.margin`, `margin_of`). Lo comparten las horas libres, la
  comprobación de una hora, reservar (también en lote), mover, la serie y recuperar una cita; el margen choca solo
  con otras citas (`overlap`), nunca con el horario ni con un bloqueo.
- **Borrar en el admin del Hub**: «Eliminar» de una cita o de una serie (su página y «Eliminar
  seleccionados») bloquea antes las filas (`lock_appointments`, `lock_series`, por id), así que espera a la
  escritura en curso y se lleva lo que añadió (historial, líneas, la serie en que se parte) o responde «No
  se puede eliminar» si la serie ya tiene citas; la escritura que llega después no la encuentra. Toda
  escritura que bloquea varias (borrar varias citas, la baja de un profesional, editar una serie, borrar o
  fusionar los datos de una clienta) las toma igual, por id y las series antes que sus citas, y luego las
  lee en su orden: dos escrituras nunca se esperan en círculo (`tests/test_concurrency.py`).
- **Numeración** `APT-AAAAMMDD-NNNN` por día de creación del negocio, con `Counter` (una fila por día)
  bloqueada en la transacción de la reserva; nunca secuencias.
- **Reloj**: los instantes se guardan con zona (UTC) y salen en la del negocio; una hora sin zona que
  llega es de pared del negocio, y una que no existe por el cambio de hora se rechaza
  (`appointment.invalid_local_time`). La zona es la del hub (`base.business.business_zone`), como en
  Horarios. Las antelaciones mínimas, para reservar y para cancelar, se cuentan en **horas
  reales**, no en horas del reloj: el día del cambio de hora, 24 h de antelación acaban a otra hora de
  pared (a las 10:00 de la víspera del día de 23 h, la primera hora que las respeta son las 11:00; en la
  del día de 25 h, las 09:00), y `queries.business.now()` da el instante en UTC para que la suma sea de tiempo real.
  La **duración** de una cita también cuenta tiempo real (`engine.ends_at`, en crear, lote, mover, series, horas
  libres y `availability.check`): 60 minutos son 60 minutos también la noche del cambio de hora, y lo que cambia
  es la hora de pared en que acaba (el 25/10/2026, las 01:37 + 90 min acaban a las 02:07 de la segunda vuelta; el
  28/03/2027, a las 04:07). La hora de fin de `availability.slots` es la de pared real, y la ventana de la agenda
  (`calendar_end_hour`) se comprueba contra ella. La tarjeta de la agenda se pinta hasta esa hora de fin; una cita
  que acaba a una hora de pared igual o anterior a su inicio (dentro de la hora repetida) se pinta con su duración.
  La migración `0003_end_in_real_minutes` corrige las citas cuyo fin se guardó como suma de pared (fin =
  inicio + minutos reales; no toca las que ya están bien).
- **Recurrencias** con `python-dateutil` (`rrule`; mantenida, decenas de colaboradores, desde 2003):
  diaria, semanal, quincenal y mensual (mismo día del mes, el último en un mes corto), con fin por fecha
  o por número de citas contado desde el inicio de la serie.
- Modelos (UUIDv7, sin `hub_id`): `Settings` (una fila), `Counter`, `Appointment`,
  `AppointmentService` (líneas congeladas), `History`, `BlockedTime`, `Recurring` y
  `RecurringService`. Borrar una cita o una serie es lógico (`deleted_at`).
- **Avisos del dispositivo** (APPOINTMENT-F28): `apps.py` declara `notices` (dos `DeviceNotice`, la reserva y
  la cancelación, sobre `appointment.appointment.notices`, cuyas filas filtra su `when` por `kind`); `base`
  los rellena en `base.notice.list` en el idioma de quien mira y la shell de `@erplora/ui` los da una vez
  por dispositivo con `erplora_notify` de la app instalada. El toque lleva a `/appointment/agenda?date=…`,
  que la Agenda lee al abrir y al cambiar.
- **Campana del Inicio**: `apps.py` declara `bell` (un `BellCounter`,
  `appointment.to_confirm`, sobre `appointment.appointment.count_to_confirm`, con el permiso de esa consulta,
  `view_own_appointment`, y la ruta `/appointment/agenda`: no hay vista filtrada a la que llevar). Lo
  refrescan `TO_CONFIRM_EVENTS` de `events.py`, los que cambian ese número (el no-show solo llega pasada la
  hora, cuando ya no cuenta); `tests/test_integration_home.py` lo prueba evento a evento. Sin `setup` ni
  `widgets`.
- Las reacciones (`events.py`) las reparte el relay del outbox del worker (`base/relay.py`): `tests/test_relay.py` las prueba de punta a punta con el bucle real del worker y los avisos
  reales de Venta, Clientes y Personal; `test_integration_*.py`, cada reacción con su app.
- **Automatización de fábrica** (`recipes.py`, FLOW-F33 de Automatizaciones): «Cubrir el hueco cuando un
  cliente cancela», una tarea de prioridad alta sobre `appointment.appointment.cancelled` solo cuando lo pidió
  la clienta (`by_customer`). Citas no importa nada de Automatizaciones: solo declara los datos
  (`tests/test_recipes.py`).

### Lo que la ventana de ayuda no enseña

La ayuda del Hub publica el primer apartado, el resumen de cada pantalla (lo que va antes de su primer `####`) y, de
cada flujo hecho con pantalla, su título, sus pasos y «Si falla», sin nombres de código, incidencias ni ids de flujo
(`tests/test_help_workbooks.py`). Lo que esas partes dejaron de decir, y quien mantiene Citas necesita:

- El número de cita es `APT-AAAAMMDD-NNNN`.
- Los códigos de los rechazos que los flujos citan por su frase: `appointment.slot_taken` (APPOINTMENT-F01),
  `appointment.check_open` (F05, F09 y F11), `appointment.recurring_inactive` y `appointment.recurring_ended` (F13),
  `appointment.blocked_time_not_found` (F16), `appointment.cannot_charge`, `appointment.already_charged`,
  `appointment.service_needs_tax_setup`, `appointment.sale_unavailable`, `sale.service_not_available` y
  `sale.booked_price_mismatch` (F17), y `appointment.phone_invalid` y `appointment.appointment_not_found` (F22).
- El aviso bajo el buscador de la clienta se quita al elegir otra (hub#1448, APPOINTMENT-F01). En Ajustes, lo que
  se cambia mientras se guarda se queda por guardar (hub#914) y un rechazo sin campo se quita con el primer
  cambio (hub#854), los dos en APPOINTMENT-F19.
- La recuperación de una cita o de una serie borrada es BASE-F114: vuelve con `appointment.appointment.restored` o
  `appointment.recurring.restored`, si encaja como una reserva de APPOINTMENT-F01 o una serie de APPOINTMENT-F12.
- Mover una cita de una serie con «Esta y todas las siguientes» es APPOINTMENT-F14; reservar las citas de una serie,
  APPOINTMENT-F13; cobrar en el TPV, APPOINTMENT-F17 con SALE-F38 (la línea de servicio) y SALE-F27 (el bono).
- Que una cuenta abierta en el TPV frene cancelar, marcar como no presentada, borrar la cita y cambiarle los servicios
  o el profesional (APPOINTMENT-F17) es como lo hace el mercado. Los avisos de una serie llevan sus datos («{n} citas reservadas», «el {fecha}», «¿Borrar las
  citas periódicas de {nombre}?») y la cuenta del TPV se titula «{clienta} · {nº de cita}»: la ayuda los cuenta con
  un ejemplo o con palabras.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/pages/AgendaPage.vue` (Lista, Por profesional día/semana, Periódicas) y
  `SettingsPage.vue`; `frontend/customer-card/VisitHistory.vue` es el bloque de la ficha de Clientes.
- La rejilla del día y el tablero de la semana son componentes propios (`DayGrid.vue`,
  `WeekBoard.vue`) mientras `@erplora/ui` no tenga el `Scheduler` (port de `ok-scheduler`, pedido en
  `UI-REQUESTS.md`).
- El tamaño de la rejilla del día (APPOINTMENT-F29) son los píxeles de cada minuto: 1, 2, 3 o 4 (60 a 240 por hora,
  120 de fábrica). Lo lleva `composables/useGridZoom.ts`, que lo guarda en el `localStorage` del dispositivo con la
  clave `appointment.agenda.zoom` (como Cocina guarda su estación), y lo pintan los botones de `GridZoom.vue`;
  `useGridStart.ts` deja arriba la misma hora al cambiarlo. «Cambiar de negocio» borra lo que el Hub guardó en el
  dispositivo, también este tamaño.
- El cliente se elige con `CustomerSearch` de Clientes (por su ruta pública).
- El panel de la cita (`AppointmentFormModal.vue`) es un `FormModal` ancho (`size="xl"`, a pantalla completa en el
  móvil): `FreeSlots.vue` reparte las horas libres en pestañas por tramo (`lib/free-times.ts`), `DurationPicker.vue`
  son los botones de duración, `BookingNotes.vue` y `FoldedSection.vue` pliegan las notas y el historial,
  `BookingSummary.vue` es el resumen del pie y `lib/booking.ts` dice lo que se envía.
- Datos solo por `useLive`/`useCommand`; la agenda y las citas por confirmar se leen enteras, hasta 1000, en ventanas
  de 100 (`useLiveAllRows` de `@erplora/ui/components`, la lista entera común).

## Lo que queda fuera

Lo que queda abierto:

- Las peticiones de componentes de [`UI-REQUESTS.md`](UI-REQUESTS.md) (`Scheduler`, `DateField`/`TimeField`, tres
  iconos y el bloqueo de la baja en Personal): ninguna rompe un flujo.

Lo que no entra, a propósito o hasta otra fase:

- **Volver a activar los avisos negados** desde Sistema: hoy, negados en Android, se activan en los ajustes del sistema.
- **Recordatorios**: el aviso previo a la cita con Confirmar y Anular es APPOINTMENT-F30 (no hecho, hub#2859);
  Citas lanza el aviso y la Bandeja de WhatsApp lo manda (WHATSAPP_INBOX-F39). No hay un ajuste «Enviar
  recordatorios» en Citas: se enciende como automatización de fábrica en Automatizaciones. El recordatorio por
  correo queda fuera (hub#3254): la Bandeja de correo ya manda correos a clientes, pero Automatizaciones todavía no.
- **Depósitos o cargo por no presentarse** (hub#2866), **lista de espera** (hub#2865), **salas o equipos**
  (hub#2864), **reservas de grupo** y **calendario externo**: fuera del MVP.

## Lo que NO hace, a propósito

- No tiene la página pública donde la clienta reserva sola: es de **Reservas online** (ONLINE_BOOKING-F01), y
  cada reserva entra en la agenda como una cita de la clienta (APPOINTMENT-F18).
- No guarda el horario del negocio (Horarios) ni el turno del profesional (Personal).
- No cobra ni arma ventas: abre la cuenta en Venta y anota que se cobró.
- No envía mensajes por sí misma: el recordatorio previo (APPOINTMENT-F30) lo manda la Bandeja de WhatsApp
  (WHATSAPP_INBOX-F39); Citas solo dice qué cita entra en la ventana.
- No cambia todas las citas de una serie: solo **Solo esta cita** o **Esta y todas las siguientes**.
- No retiene un hueco mientras alguien decide.

## Decisiones de mercado (2026-10-14)

Las dudas de diseño, resueltas con la skill `market-decision` (al menos 8 referencias cada una; (F) página
leída, (S) solo el extracto del buscador).

| Duda | Gana | Referencias |
|---|---|---|
| ¿La cita del mostrador nace pendiente o reservada? | **Reservada en firme** (aquí, «Confirmada»); «Pendiente» solo para la reserva de la clienta que el negocio revisa | Fresha (F) fresha.com/help-center/knowledge-base/calendar/600-update-appointment-statuses · Square (F) developer.squareup.com/docs/bookings-api/use-webhooks · Vagaro (S) support.vagaro.com/hc/en-us/articles/28544779074971 · Mindbody (S) support.mindbodyonline.com/s/article/203258883 · Mangomint (F) mangomint.com/learn/automated-messages-appointment-booked · Timely (S) help.gettimely.com/hc/en-gb/articles/38566344340759 · Booksy (S) support.booksy.com/hc/en-us/articles/16463923827986 · Odoo (F) odoo.com/documentation/saas-19.1/es/applications/productivity/appointments.html |
| ¿Cobrar deja la cita completada? | **Sí**, y completada es final: para deshacerlo se anula la venta | Fresha (F) …/calendar/29-complete-appointments · Mindbody (S) support.mindbodyonline.com/s/article/218291727 · Vagaro (S) support.vagaro.com/hc/en-us/articles/360000550993 · Timely (S) help.gettimely.com/hc/en-gb/articles/27815030886551 · Phorest (S) phorest.helpjuice.com/333939 · Square (F, sin estado completada: queja en su comunidad) community.squareup.com/t5/Appointments-Bookings/Appointment-Status/m-p/821279 · MyTime (S) help.mytime.com/support/solutions/articles/31000175188 · Mangomint (F) mangomint.com/learn/calendar-color-key-icons |
| ¿Se cobra una cita cancelada o no presentada? | **No** (solo una tasa, fuera del MVP); una cobrada no se cancela ni se marca no-show sin anular la venta | Fresha (F) …/payments/617-charge-no-show-and-cancellation-fees · Square (S) squareup.com/help/au/article/5493 · Vagaro (S) support.vagaro.com/hc/en-us/articles/360003362734 · Mindbody (S) support.mindbodyonline.com/s/article/No-Shows-Overview-FAQs · Mangomint (F) mangomint.com/learn/how-can-i-enforce-my-cancellation-policy · Phorest (F) support.phorest.com/hc/en-us/articles/360021236480 · Timely (S) help.gettimely.com/hc/en-gb/articles/38728984673175 · MyTime (F) help.mytime.com/support/solutions/articles/31000174867 |
| ¿No-show antes de la hora? | **No**: solo pasada la hora | Fresha (F) …/617 · Mindbody (S) No-Shows-Overview-FAQs · MyTime (F) …/31000174867 · Zoho Bookings (S) help.zoho.com/portal/en/kb/bookings/view-bookings/articles/status-14-3-2023 · Phorest (S) phorest.helpjuice.com/44083 · Booksy (S) biz.booksy.com/blog/how-booksy-reviews-work · Mangomint (F) mangomint.com/learn/cancel-or-delete-an-appointment · Timely (S) help.gettimely.com/hc/en-gb/articles/1500002256522 |
| Baja de un profesional con citas futuras | El mercado **impide la baja** hasta reasignarlas o cancelarlas (Fresha, Square, Phorest, Mindbody, Timely, Shortcuts, Vagaro, SimplyBook, Microsoft Bookings); como la baja es de Personal, Citas las pasa a «Sin asignar» con aviso y pide a Personal el bloqueo (`UI-REQUESTS.md`) | Fresha (F) …/team/113-archive-and-suspend-team-members-from-your-workspace · Square (F) squareup.com/help/us/en/article/5350 · Phorest (F) support.phorest.com/hc/en-us/articles/360017831220 · Shortcuts (F) shortcuts.help/en/aire/remove-an-employee · Microsoft Bookings (F) uvm.edu/it/kb/article/msbookings-shared-pages · Timely (S) help.gettimely.com/hc/en-gb/articles/33946740720151 · Vagaro (S) support.vagaro.com/hc/en-us/articles/204981784 · Mindbody (S) support.mindbodyonline.com/s/article/Removing-Former-Employees |
| Archivar un servicio con citas o series | **Nada en cascada**: lo reservado lo conserva y se cobra; deja de ofrecerse | Fresha (F) …/catalog/77-archive-and-delete-items-in-your-service-menu · Phorest (F) support.phorest.com/hc/en-us/articles/360017513980 · Acuity (S) help.acuityscheduling.com/hc/en-us/articles/16676922487949 · Booksy (S) · Microsoft Bookings (S) · Square (S) community.squareup.com/t5/Appointments-Bookings/Archive-Services/td-p/807764 · TimeTap (S) support.timetap.com/hc/en-us/articles/24826811849879 · Healthie (S) help.gethealthie.com/article/1115-delete-an-appointment-type |
| ¿Cancelar pide motivo y confirmación? | **Confirmación con motivo opcional** | Fresha (F) …/calendar/545-manage-cancellation-reasons · Timely (S) …/27782511092759 · Phorest (S) support.phorest.com/hc/en-us/articles/360016486739 · Mangomint (F) …/cancel-or-delete-an-appointment · Vagaro (S) support.vagaro.com/hc/en-us/articles/360009686934 |
| Solape con otra cita del profesional | En el mostrador **avisa y deja «Reservar igual»** (ajuste encendido de fábrica; apagado, bloqueo); la reserva de la clienta **nunca** solapa | Fresha (S) fresha.com/for-business/features/scheduling · Vagaro (S) support.vagaro.com/hc/en-us/articles/204347690 · Mangomint (S) mangomint.com/learn/faq-calendar-and-appointments · Timely (S) help.gettimely.com/hc/en-gb/articles/360060705974 · Mindbody (S) Repeating-Appointments |
| Margen para limpiar o preparar entre citas | **Del servicio y después de la cita**, una sola vez: el mayor de sus servicios; la clienta no puede reservar en ese rato y no se pinta como cita | Treatwell (F) help.treatwell.co.uk/connect/1000343-how-do-i-add-or-amend-my-services · Square (F) community.squareup.com/t5/Questions-How-To/How-do-I-create-a-30-minute-gap-between-appointments-to-prepare/m-p/123304 · Fresha (F) fresha.com/help-center/knowledge-base/catalog/101630-add-extra-time-to-services-and-appointments-1 |
| ¿Se cancela, se marca no presentada o se borra una cita con su cuenta abierta (sin cobrar) en el TPV? ¿Y volver a pulsar Cobrar? | **Se rechaza** hasta cobrar o anular la cuenta en el TPV (8 de 11: cancelar no toca la caja a escondidas); volver a cobrar **va a la misma cuenta** | Timely (F) help.gettimely.com/hc/en-gb/articles/1500002197102 · Jane (F) jane.app/guide/cancel-or-delete-an-appointment-from-the-schedule · Mangomint (F) mangomint.com/learn/discard-an-existing-checkout/ y mangomint.com/learn/save-a-checkout-for-later/ · Fresha (F) fresha.com/help-center/knowledge-base/calendar/600-update-appointment-statuses · Vagaro (F) support.vagaro.com/hc/en-us/articles/360013133794 · Zenoti (F) help.zenoti.com/en/appointments/daily-tasks/faq-and-troubleshooting.html · ezyVet (S) docs.ezyvet.com (appointments troubleshooting) · Toast (F) doc.toasttab.com/doc/platformguide/adminVoidingOrders.html · Square (F, no deja una cita en dos tickets) community.squareup.com/t5/Appointments-Bookings/Can-t-save-appointments-to-open-ticket-now/m-p/752438 · en contra: Odoo y Rendezvous anulan solos un borrador que solo lleva esa cita |

## Decisiones de mercado (2026-12-07)

El recordatorio previo a la cita con Confirmar y Anular (APPOINTMENT-F30, WHATSAPP_INBOX-F39), resuelto con la
skill `market-decision` (10 referencias, todas con página leída).

| Duda | Gana | Referencias |
|---|---|---|
| ¿Cuándo sale el recordatorio y cuántas veces? | **24 horas antes, una sola vez por cita y hora**; no sale si se reservó con menos de 24 horas; el momento del cambio cuenta como el de la reserva: una cita movida a una hora que empieza dentro de menos de 24 horas tampoco lo recibe, y a una más lejana recibe uno para la hora nueva (el de la hora vieja no se repite) | Fresha (F) fresha.com/help-center/knowledge-base/calendar/130-send-appointment-updates («Rescheduled appointment message»: avisa a la clienta si cambia la hora de su cita) · Treatwell (F) help.treatwell.co.uk/connect/1000369-how-do-i-notify-my-clients-about-appointments (SMS 24 h, se omite si se reservó con <24 h; email se omite con <8 h) · Vagaro (F) support.vagaro.com/hc/en-us/articles/115000439594-Send-Notifications-and-Reminders-to-Your-Customers («one time») · Square (F) squareup.com/help/us/en/article/6729-customer-confirmations-with-square-appointments (reenvía la petición de confirmación con el recordatorio) · Booksy (F) biz.booksy.com/en-us/blog/appointment-confirmations-reminders (24–72 h, antes de la ventana de cancelación) · patio11 (F) kalzumeus.com/2011/04/15/appointment-reminder-update/ (cola no idempotente → 40 llamadas duplicadas; el mismo recordatorio no se duplica) |
| ¿Confirmar y Anular desde el mensaje esperan aprobación del equipo? | **No**: el toque de la clienta sobre su propia cita se aplica al momento. Confirmar no cambia el estado: deja la marca «Confirmada por la clienta» con su propio aviso (`customer_confirmed`), y una Pendiente sigue Pendiente hasta que la confirme el equipo (F03); Anular aplica la política de cancelación de la clienta (fuera de plazo se explica y la cita sigue). Lo que escribe libre sigue esperando «Aprobar» (WHATSAPP_INBOX-F22) | Square (F) squareup.com/help/us/en/article/6729-customer-confirmations-with-square-appointments («If an appointment has not been confirmed by a client, you can either resend a confirmation request or mark the appointment as confirmed»: la confirmación de la clienta es un dato aparte del estado) · Odoo (F) odoo.com/documentation/18.0/applications/productivity/appointments.html («Allow Cancelling» corta la anulación tardía de la clienta) · Ask HN (F) news.ycombinator.com/item?id=46512745 («the real problem is managing cancellations and reschedules, not the initial notification») |
| ¿Dónde vive la cuenta atrás «el día antes de la cita»? | **En Citas**: una tarea programada lanza el aviso cuando la cita entra en la ventana; Automatizaciones lo manda con su receta de fábrica (FLOW-F33). No se añade un disparador nuevo «contar desde una fecha» a Automatizaciones; FLOW-F22 no se toca | Odoo (F) odoo.com/documentation/18.0/applications/productivity/appointments.html (el recordatorio es del tipo de cita) · Treatwell (F) help.treatwell.co.uk/connect/1000369-how-do-i-notify-my-clients-about-appointments · Square (F) squareup.com/help/us/en/article/5351-manage-your-square-appointments-account-settings (confirmación 2 h–1 semana, recordatorio 1 h–3 días) |
| ¿El recordatorio abre conversación si la clienta nunca escribió? | **Sí, con plantilla aprobada**: el recordatorio sale unas 24 horas antes, casi siempre fuera de las 24 horas del último mensaje de la clienta; fuera de esa ventana —y para abrir una conversación— WhatsApp solo deja pasar una plantilla aprobada, así que sale siempre con plantilla (un solo envío vale dentro y fuera). Sale por el envío de plantilla de la bandeja (F33), que abre la conversación, no por el estrecho de las automatizaciones (`message.notify`, FLOW-F31); sin esto, la clienta que reservó por teléfono o web no recibiría nada. Número internacional exacto de la ficha, nunca otra conversación | Meta (F) developers.facebook.com/docs/whatsapp/business-management-api/message-templates (fuera de la ventana de servicio, solo plantilla APPROVED) · Meta (F) developers.facebook.com/docs/whatsapp/business-management-api/message-templates/components (el botón de respuesta rápida manda su texto al negocio al tocarlo; ≤10 botones) |
| ¿Correo además de WhatsApp? | **Más adelante (hub#3254)**: la Bandeja de correo ya manda correos a clientes; lo que falta es que los mande Automatizaciones. El recordatorio sale por WhatsApp y el correo llega cuando exista ese envío | flow WORKBOOK «Qué queda fuera» («Mandar un correo a un cliente desde una automatización»: FLOW-F31 lo manda por WhatsApp) · Treatwell (F) help.treatwell.co.uk/connect/1000369-how-do-i-notify-my-clients-about-appointments (SMS y email) · Square (F) squareup.com/help/us/en/article/5351-manage-your-square-appointments-account-settings (recordatorio por SMS y email) |
