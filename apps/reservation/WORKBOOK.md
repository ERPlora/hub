# Workbook — Reservas (app)
Prefijo: RESERVATION
Alcance MVP: restaurante
Estado de la app: completa (2026-10-31)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `reservation`. Se escribe **antes** que el código: no
> se programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Reservas es el libro de reservas de tu restaurante o tu bar: cuándo y para cuántos aceptas reservas, cada reserva con
su cliente y su mesa, desde que llama hasta que se va, y una lista de espera para quien no cabe. La mesa de cada
reserva confirmada queda apartada en el plano de Mesas.

### En detalle

Reservas es el **libro de reservas del restaurante o del bar**: decide cuándo y para cuántos se acepta
reservar (franjas horarias con un máximo de reservas y, si se quiere, de comensales, dentro del horario
del negocio; y días bloqueados), apunta cada reserva con su cliente y su mesa, la lleva de Pendiente a
Completada y guarda en una **lista de espera** a quien no cabe.

### Quién la usa y qué hace cada uno

- El **empleado** que coge el teléfono o atiende la puerta (el anfitrión o el camarero) apunta,
  confirma, sienta, cambia y cancela reservas y lleva la lista de espera.
- El **responsable** de sala, además, crea las franjas, bloquea días y cambia las reglas.
- El **administrador** y el **propietario**, además, borran reservas para siempre.

Reservas no pinta el plano (eso es **Mesas**: aparta la mesa de cada reserva confirmada), no cobra (eso
es **Ventas**) y no es la agenda de citas de una peluquería (eso es **Citas**).

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó (OpenTable, Resy, SevenRooms, Toast
Tables, Square, Lightspeed, TouchBistro, Tablein, TablesReady, CoverManager, TheFork Manager, Odoo). Las
dudas se resolvieron así; la investigación, con sus fuentes, está en
«Investigación de mercado», al final de este manual.

- **Libro por día y por servicio**, con los **cubiertos** del día y cuánto queda libre en la próxima
  franja; la franja agotada se ve **atenuada y marcada «Lleno»**, no se esconde (OpenTable, Resy).
- **Ciclo de la reserva**: pendiente → confirmada → sentada → completada, más cancelada y no
  presentada; no se vuelve atrás.
- **El anfitrión gestiona la reserva entera** (duda 1): el empleado de sala confirma, sienta, cambia,
  cancela y marca no presentados, y lleva la lista de espera; lo del responsable son las franjas, los
  bloqueos y las reglas.
- **El aforo de la franja se cuenta en reservas y, si se quiere, también en comensales** (duda 2): el
  máximo de reservas de siempre y un máximo de comensales opcional; la franja se cierra con el primero
  que se alcanza, como ResDiary, OpenTable y HostMe.
- **Sentar la reserva sienta la mesa** (duda 3): «Sentar» abre la cuenta de su mesa en Mesas y Ventas
  en el mismo paso. Una mesa ocupada se rechaza (hay que liberarla o pasar la reserva a otra mesa),
  salvo que ese mismo grupo ya se sentara en ella desde el plano: entonces solo se marca la reserva.
- **En la lista están todas las acciones** (duda 4): editar (también la mesa), confirmar, sentar,
  completar, cancelar con motivo, no presentado y borrar.
- **Una mesa no se reserva dos veces a la misma hora** (duda 5): al elegir mesa se ofrecen las libres
  a esa hora que caben al grupo; dos reservas a la vez sobre la misma mesa y hora dejan una. El
  mercado avisa y deja sobrevender la mesa al personal; aquí manda el encargo de Ioan (una sola
  reserva por mesa y hora), y queda señalado como contradicción. La asignación automática y juntar
  mesas no entran (ver «Lo que queda fuera»).
- **La lista de espera es para un día y una hora** (duda 6), hoy o más adelante, en el orden en que se
  apuntó; cuando hay sitio se convierte en reserva con un toque. El mercado separa la cola de la puerta
  (con espera estimada y SMS) de la lista para días llenos; sin mensajería, aquí es una lista para las
  dos cosas (ver «Lo que queda fuera»).
- **El teléfono es obligatorio de fábrica en la reserva** (duda 7), y siempre el mismo; el correo,
  no. La lista de espera no pide
  nada más que el nombre: el teléfono solo sirve para llamar.
- **Las reglas de reserva son del cliente que reserva solo** (duda 8): comensales mínimos y máximos,
  antelación mínima, días máximos y la franja llena atan a las reservas por internet o por WhatsApp. El
  personal reserva desde ya (nunca una hora pasada), cualquier grupo y cualquier fecha, y una franja
  llena la puede llenar a sabiendas: el sistema avisa y pide «Reservar igualmente».
- **Mesa reservada desde una hora antes** (duda 8, decidida por Mesas, TABLE-F25): antes la mesa sigue
  libre y enseña «Ana · 21:00».
- **La pendiente que nadie confirma se libera cuando pasa su plazo, sea del día que sea** (duda 9): el
  plazo se cuenta desde la hora de la reserva, así que la de las 23:55 se libera pasada la medianoche,
  aunque su día ya sea ayer.

## Antes de empezar

- Reservas necesita **Mesas** (la mesa de cada reserva y su retención en el plano), **Clientes** (la
  ficha de cada cliente) y **Horarios** (el horario del negocio). Se encienden con ella y no se apagan
  mientras Reservas esté encendida. Mesas trae con ella **Ventas**.
- Las horas son las del negocio, en su zona horaria. Una reserva guarda su día y su hora
  de pared («el jueves a las 21:00»), como se dicen por teléfono.
- **Franjas**: sin una franja para ese día de la semana no se puede reservar nada. Es la causa número
  uno de «no hay disponibilidad».
- **Horario del negocio**: una reserva tiene que empezar con el negocio abierto según Horarios: sus
  días especiales y cambios temporales siempre, y su semana habitual en cuanto el negocio la guarda o la
  confirma. La semana por defecto de Horarios (de lunes a viernes de 09:00 a 18:00), sin confirmar, no
  limita: si no, un restaurante que nunca abrió Horarios no podría reservar ninguna cena.
- **Reglas de fábrica**: la reserva dura 120 minutos, nace Pendiente, el teléfono es obligatorio, el
  correo no, y una pendiente se libera 15 minutos después de su hora. Para las reservas por internet o
  WhatsApp, además: grupos de 1 a 20, al menos 1 hora de antelación y hasta 30 días vista.

Configuración inicial, paso a paso:

1. En **Horarios**, pon el horario del negocio (si no lo tienes ya).
2. Abre **Reservas → Disponibilidad**, pestaña **Franjas**, y crea las franjas de cada día
   de servicio (RESERVATION-F01).
3. En la pestaña **Fechas bloqueadas**, añade los días o las horas en que no aceptas reservas (RESERVATION-F02).
4. Si quieres otras reglas, cámbialas en **Reservas → Ajustes** (RESERVATION-F03, F04).
5. En **Mesas**, dibuja la sala: las reservas se asignan a sus mesas.
6. Crea una reserva de prueba y comprueba en **Disponibilidad → Ocupación** que su franja baja en uno.

## Pantallas

El menú **Reservas** tiene tres entradas: **Reservas**, **Lista de espera** y **Disponibilidad**. Abajo,
las pestañas de las tres más **Ajustes**; **Disponibilidad** y **Ajustes**, solo para quien puede cambiarlas. Los botones que el
perfil no puede usar no salen.

### Reservas
Aquí está el libro del día: arriba, la fecha con sus flechas y tres cifras (cubiertos, reservas y cuánto queda en la
próxima franja); debajo, las reservas del día por hora, con su cliente, sus comensales, su mesa y su estado. Con
«Nueva reserva» apuntas una que llega por teléfono o en el local; en cada fila la confirmas, la sientas cuando llega
el grupo, la completas cuando se va o la cancelas. El buscador encuentra una reserva en todo el libro por nombre,
teléfono o correo; por el teléfono y el correo, solo a quien ve el contacto de los clientes.

#### Detalle
Menú **Reservas → Reservas**. Arriba, la **barra del día**: «Día anterior», la fecha, «Día siguiente» y
«Hoy» cuando se está en otro día; el día en letra; y tres cifras: **cubiertos** (personas que vienen,
sin canceladas ni no presentadas), **reservas** y **próxima franja** (la primera que no ha terminado,
con cuántas reservas quedan «libres» o «Lleno»; o «No queda servicio hoy», «Sin servicio este día»,
«Cerrado este día»). «Hoy» es el del reloj del negocio, no el del dispositivo. El día va en la dirección, como la
búsqueda y los filtros: al recargar, volver atrás o abrir el enlace sale el mismo.

Debajo, la tabla del día por hora: Cliente, Fecha, Hora, Teléfono (como en Clientes: el prefijo del país
y las cifras en grupos), Pax, Mesa, Estado (una cancelada dice al lado por qué: «Motivo: …» con lo que se
escribió, o «Liberada: nunca se confirmó»; uno largo, acortado con «…»); buscador «Buscar cliente o teléfono…» que busca en
**todo** el libro, también por las cifras del teléfono sin prefijo (resultados por día y hora);
filtros por hora, comensales, mesa y estado. En una pantalla estrecha es la misma tabla: el cliente y sus acciones
se quedan, las demás columnas salen una a una (primero el teléfono y la fecha; las últimas, la hora y el estado) y se
ven al abrir la fila con su flecha. Acción principal **«Nueva
reserva»** y, por fila, según su estado: «Confirmar», «Sentar», «Completar», «Cancelar», «No
presentado», «Editar» y «Borrar» (solo el administrador). Tocar una fila la abre para editarla. Quien no ve el
contacto de los clientes tiene la tabla sin «Teléfono» y el buscador «Buscar cliente…», que solo mira el
nombre. Nadie ordena la tabla por el teléfono: el orden diría el número a quien no lo ve.
Una reserva se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

Vacía: «No hay reservas este día», con explicación y «Nueva reserva». Buscando sin resultados:
«Ninguna reserva coincide con la búsqueda» y «Limpiar filtros». Cargando: «Cargando…» y las cifras en
gris. Error: el mensaje y «Reintentar»; un fallo de una acción de fila sale en un aviso que flota y se va solo, sin mover la tabla, y uno
del formulario, dentro del formulario.

**Formulario de reserva** («Nueva reserva» / «Editar reserva»): Cliente (el buscador de Clientes, por
nombre o teléfono, con «+ Nuevo cliente»), Nombre, Teléfono, Correo, Fecha, Hora, Comensales, Duración
(minutos), Mesa (las libres a esa hora, con su aforo y su zona; las que no caben al grupo, avisadas),
Origen (Teléfono, En el local), Notas del cliente y Notas internas. Una reserva ya sentada, completada,
cancelada o no presentada solo cambia sus notas, y lo dice arriba; la cancelada, además, con su motivo entero.
Quien no ve el contacto de los clientes no ve el Teléfono ni el Correo de la reserva que edita, y guardarla los
conserva; con una ficha elegida en «Nueva reserva», tampoco: la reserva lleva los de la ficha.

### Lista de espera
Aquí apuntas a quien quiere mesa y no cabe, en el orden en que llega, con el día y la hora que prefiere y sus
comensales. Cuando le llamas, lo marcas «Contactado»; si queda sitio, «Convertir» le hace la reserva con sus datos, y
«Quitar» lo saca de la lista.

#### Detalle
Menú **Reservas → Lista de espera**. Tabla, en el orden en que se apuntaron (por día y hora preferida):
Cliente, Fecha, Hora pref., Teléfono (como en Clientes, solo a quien ve el contacto de los clientes), Pax, Contactado,
Estado (En espera, Convertida); buscador y filtros (fecha, contactado, convertida), y en una pantalla estrecha lo que
no cabe al abrir la fila, como en Reservas. Acción principal **«Añadir cliente»** (Cliente,
Nombre, Teléfono, Fecha, Hora, Pax, Notas → «Añadir a la lista de espera»); por fila «Contactado»,
«Convertir» y «Quitar». Vacía: «Lista de espera vacía.»; buscando o filtrando sin resultados: «Nadie de la lista de
espera coincide con la búsqueda o los filtros.». Cargando: «Cargando…». Error: el mensaje
de la tabla con «Reintentar».

### Disponibilidad
Aquí decides cuándo y para cuántos se acepta reservar. «Ocupación» enseña, para un día, cuánto queda libre en cada
franja. En «Franjas» creas los turnos de cada día de la semana con su máximo de reservas y, si quieres, de
comensales: sin franjas, ese día no se puede reservar. En «Fechas bloqueadas» cierras un día entero o unas horas, por
ejemplo un festivo o un evento privado.

#### Detalle
Menú **Reservas → Disponibilidad**. Tres pestañas encima de la tabla, «Ocupación», «Franjas» y «Fechas bloqueadas»,
con una tabla cada una que llena la pantalla; abre en «Ocupación». La pestaña va en la dirección (`?view=slots`,
`?view=blocked`): al recargar o abrir el enlace sale la misma, y la flecha atrás sale de la pantalla sin recorrer las
pestañas. El menú de Reservas no cambia. Una franja o una fecha bloqueada nuevas empiezan en el día elegido en
«Ocupación».
- **Ocupación**: una fecha (hoy por defecto) y, por cada franja de ese día, Franja, Reservadas, Máx,
  Comensales y Disponibles; la franja sin hueco se ve atenuada con la marca «Lleno», y la que cae
  fuera del horario del negocio, marcada «Fuera de horario». Encima, el horario del negocio de ese día
  (un turno que pasa de la medianoche es del día en que abre) y, si el día está bloqueado, su motivo. Se
  refresca sola cuando entra, cambia o se cancela una reserva. Vacía: «Sin servicio ese día (sin
  franjas).».
- **Franjas**: Día (el día y la hora de inicio: «Jueves · 20:00»), Hasta, Máx (de reservas), Máx comensales; «Añadir franja» (Día,
  Desde, Hasta, Máx, Máx comensales —con «Opcional» debajo— → «Crear franja») y «Quitar» por fila.
  Vacía: «Sin franjas horarias.»; filtrando sin resultados: «Ninguna franja horaria coincide con los filtros.».
- **Fechas bloqueadas**: Fecha, Motivo, Horas (Todo el día, o desde–hasta); «Añadir fecha bloqueada»
  (Fecha, Motivo, Todo el día, Desde, Hasta → «Bloquear fecha») y «Quitar». Vacía: «Sin fechas
  bloqueadas.»; filtrando sin resultados: «Ninguna fecha bloqueada coincide con los filtros.».
Cada pestaña pinta su propio «Cargando…» y su error con reintento.

### Ajustes
Aquí cambias las reglas de las reservas: cuántos comensales, con cuánta antelación y hasta cuántos días vista se
reserva por internet o por WhatsApp, cuánto dura una reserva, si las nuevas se confirman solas, si el teléfono o el
correo son obligatorios y cuántos minutos después de su hora se libera una pendiente que nadie confirmó. Solo la ve
quien puede cambiarlas.

#### Detalle
Pestaña **Ajustes** (solo quien puede cambiarlos). Comensales mínimos y máximos, antelación mínima
(horas, para internet y WhatsApp), días máximos de antelación, duración por defecto, confirmar solas
las reservas nuevas, teléfono obligatorio, correo obligatorio y minutos tras la hora para liberar una
pendiente. «Guardar». En el móvil cabe entera, en español y en inglés: la frase larga de un interruptor parte
en dos líneas y «Guardar» se ve completo al final (hub#906).

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error | Sin permiso | App apagada |
|---|---|---|---|---|---|
| Reservas | «Cargando…», cifras en gris | «No hay reservas este día» + «Nueva reserva» | mensaje + «Reintentar» | aviso en lugar de la tabla | aviso en lugar de la tabla |
| Lista de espera | «Cargando…» | «Lista de espera vacía.»; buscando o filtrando sin resultados, «Nadie de la lista de espera coincide con la búsqueda o los filtros.» | mensaje + «Reintentar» | aviso | aviso |
| Disponibilidad | «Cargando…» por pestaña | un texto por pestaña | mensaje + «Reintentar» por pestaña | aviso | aviso |
| Ajustes | «Cargando…» | — | mensaje + «Reintentar» | aviso | aviso |

Mientras se recupera la conexión en vivo, «Reconectando…» encima, sin borrar lo pintado.

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| RESERVATION-F01 | Crear y quitar franjas horarias | hecho |
| RESERVATION-F02 | Bloquear un día o unas horas | hecho |
| RESERVATION-F03 | Ajustar las reglas de reserva | hecho |
| RESERVATION-F04 | Elegir si las reservas se confirman solas | hecho |
| RESERVATION-F05 | Consultar cuánto queda libre en un día | hecho |
| RESERVATION-F06 | Tomar una reserva a mano (teléfono o mostrador) | hecho |
| RESERVATION-F07 | Confirmar una reserva | hecho |
| RESERVATION-F08 | Modificar una reserva (día, hora, comensales, mesa) | hecho |
| RESERVATION-F09 | Cancelar una reserva | hecho |
| RESERVATION-F10 | Marcar que no se presentaron | hecho |
| RESERVATION-F11 | Sentar a la reserva | hecho |
| RESERVATION-F12 | Completar la reserva | hecho |
| RESERVATION-F13 | Liberar las reservas pendientes que nadie confirmó | hecho |
| RESERVATION-F14 | Apuntar en la lista de espera | hecho |
| RESERVATION-F15 | Marcar contactado o quitar de la lista de espera | hecho |
| RESERVATION-F16 | Convertir una entrada de la lista de espera en reserva | hecho |
| RESERVATION-F17 | Reserva que llega por WhatsApp | hecho |
| RESERVATION-F18 | Cambiar o anular la reserva por WhatsApp | hecho |
| RESERVATION-F19 | Avisar por WhatsApp cuando el restaurante confirma | hecho |
| RESERVATION-F20 | Borrar una reserva | hecho |
| RESERVATION-F21 | Unir las reservas de dos fichas de cliente | hecho |
| RESERVATION-F22 | Borrar los datos personales de un cliente (RGPD) | hecho |
| RESERVATION-F23 | Elegir una mesa libre para la reserva | hecho |

### RESERVATION-F01 Crear y quitar franjas horarias
Estado: hecho
Actor: responsable
Pantalla: Disponibilidad, pestaña Franjas
Pasos:
1. Pulsa «Añadir franja», elige el día de la semana, desde y hasta, el máximo de reservas y, si
   quieres, el máximo de comensales. «Crear franja».
2. Para quitarla, «Quitar» en su fila y confirma. Las reservas que ya tenía se quedan.
Entra: día, desde, hasta, máximo de reservas, máximo de comensales (opcional).
Sale: la franja (avisa: `reservation.time_slot.created`, `reservation.time_slot.deleted`).
Si falla: «Hasta» antes o igual que «Desde»: «La franja tiene que terminar después de empezar.»; una
franja que se pisa con otra del mismo día: «Esa franja se pisa con otra del mismo día (13:00–16:00).». El
motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo; el de una franja que se
pisa, también al cambiar el día o «Hasta».
Implicados: RESERVATION-F05, RESERVATION-F06

### RESERVATION-F02 Bloquear un día o unas horas
Estado: hecho
Actor: responsable, asistente
Pantalla: Disponibilidad, pestaña Fechas bloqueadas
Pasos:
1. Pulsa «Añadir fecha bloqueada», elige la fecha y escribe el motivo (festivo, cierre, evento privado).
2. Deja «Todo el día» marcado o, para unas horas, quítalo y pon desde y hasta.
3. Ese día (o esas horas) no se aceptan reservas nuevas; las que ya había se quedan.
4. Para levantar el bloqueo, «Quitar» en su fila y confirma.
Entra: fecha, motivo, todo el día o desde–hasta.
Sale: el bloqueo (avisa: `reservation.blocked_date.created`, `reservation.blocked_date.deleted`).
Si falla: sin horas cuando no es todo el día, o «hasta» antes que «desde»: lo dice el campo; ese día
ya bloqueado a esa hora: «Esa fecha ya está bloqueada a esa hora.». El motivo de un campo se quita en
cuanto se corrige ese campo, aunque otro diga lo mismo; el de una fecha ya bloqueada, también
al cambiar «Desde» o «Todo el día».
Implicados: RESERVATION-F05, RESERVATION-F06

### RESERVATION-F03 Ajustar las reglas de reserva
Estado: hecho
Actor: responsable
Pantalla: Ajustes
Pasos:
1. Cambia comensales mínimos y máximos, antelación, duración por defecto, teléfono o correo
   obligatorios y los minutos para liberar una pendiente. «Guardar».
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
2. Las reglas valen para las reservas nuevas y para los cambios; las ya hechas no se tocan.
Entra: las reglas.
Sale: las reglas guardadas (avisa: `reservation.settings.updated`).
Si falla: mínimo de comensales mayor que el máximo: lo dice el mínimo, y se quita al corregir el mínimo o el
máximo. Como en las ventanas de formulario, el
aviso se quita en cuanto se cambia algo y el motivo de un campo en cuanto se corrige ese campo; los dos vuelven
si el siguiente intento también se rechaza. Un rechazo sin campo se quita con el primer cambio.
Implicados: RESERVATION-F06, RESERVATION-F13, RESERVATION-F17

### RESERVATION-F04 Elegir si las reservas se confirman solas
Estado: hecho
Actor: responsable
Pantalla: Ajustes
Pasos:
1. Marca «Confirmar solas las reservas nuevas» y guarda.
2. Desde entonces toda reserva nueva (a mano, desde la lista de espera, por internet o por WhatsApp)
   nace Confirmada y retiene su mesa.
Entra: el interruptor.
Sale: el ajuste (avisa: `reservation.settings.updated`).
Si falla: sin permiso para cambiar los ajustes, la pestaña no sale; un fallo al guardar se dice encima
del botón («No se han podido guardar los ajustes» y el motivo) y el interruptor se queda como se puso, como
los demás campos, con «Guardar» encendido para volver a intentarlo.
Implicados: RESERVATION-F07, TABLE-F25

### RESERVATION-F05 Consultar cuánto queda libre en un día
Estado: hecho
Actor: empleado, responsable
Pantalla: Disponibilidad, pestaña Ocupación; Reservas (barra del día)
Pasos:
1. Elige la fecha (hoy por defecto). Encima sale el horario del negocio de ese día en Horarios. Un turno
   que pasa de la medianoche es del día en que abre: el viernes de 13:00 a 01:00 sale el viernes, no el
   sábado. Un día sin turnos propios dice «El negocio cierra este día (Horarios).».
2. Cada franja dice cuántas reservas lleva, su máximo, los comensales y las que quedan; la llena sale
   atenuada con «Lleno» y la que cae fuera del horario del negocio, con «Fuera de horario».
3. Se actualiza sola mientras entran, cambian o se cancelan reservas.
Entra: la fecha.
Sale: nada (consulta). Cuenta exactamente lo que cuenta la puerta del alta.
Si falla: sin franjas ese día: «Sin servicio ese día (sin franjas).»; un fallo al leer se dice en la
pestaña con «Reintentar».
Implicados: RESERVATION-F01, RESERVATION-F02, SCHEDULE-F02

### RESERVATION-F06 Tomar una reserva a mano (teléfono o mostrador)
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Reservas («Nueva reserva»)
Pasos:
1. Busca al cliente por nombre o teléfono; si no está, escribe su nombre y su teléfono (se crea su
   ficha en Clientes, o se usa la que ya tiene ese teléfono). Al elegir su ficha, la reserva va a nombre
   de la persona, aunque la ficha tenga empresa.
2. Pon la fecha, la hora, los comensales y, si quieres, la mesa (te ofrece las libres a esa hora), la
   duración, el origen y las notas. «Reservar».
3. La reserva nace Pendiente (o Confirmada, si se confirman solas: entonces retiene su mesa).
4. Por voz: «reserva para 4 mañana a las 21 a nombre de Ana, en la mesa 5». Antes de apuntarla, la
   tarjeta del asistente dice primero para quién, por el nombre de su ficha (también si se la nombró por su
   teléfono) o, sin ficha, por el nombre que se dijo, y una sola vez; después, el día y la hora, antes que el
   teléfono («Crear en Reservas: Ana García · Fecha: 15 oct 2026 · Hora: 21:00»). Lleva la mesa con su zona, como la nombra
   Mesas («5 (Terraza)»: el número se repite entre zonas), nunca por un código.
5. Por voz, con solo el teléfono de quien llama («me llama la del 600 111 222 para mañana a las dos, son
   cuatro»): la reserva es para el cliente que tiene ese número en su ficha, y la tarjeta lo dice por su
   nombre («Crear en Reservas: Lucía Gómez · Fecha: 15 oct 2026 · Hora: 14:00»). Si ninguna ficha tiene ese
   número, el asistente pregunta el nombre antes de sacar ninguna tarjeta, y no se crea ninguna ficha. Quien
   no ve el contacto de los clientes no nombra a nadie solo por su teléfono.
6. Por voz, sin teléfono («apúntame una mesa para seis mañana a las nueve a nombre de Carmen Ruiz»): si el
   negocio pide un teléfono en cada reserva (de fábrica, sí) y ni la frase ni la ficha elegida lo traen, el
   asistente lo pregunta antes de sacar la tarjeta; lo mismo con el correo cuando el negocio lo pide.
7. Por voz, a una hora a la que no se puede reservar (cerrado, sin franja, día bloqueado, franja llena o la mesa ya
   reservada: los motivos de «Si falla»): el asistente lo dice antes de sacar la tarjeta y propone otra hora. Con la
   franja llena pregunta si se reserva igualmente.
Entra: cliente (o nombre y teléfono), fecha, hora, comensales, mesa, duración, origen, notas. El
teléfono se guarda en formato internacional, como en Clientes (`+34` y las cifras seguidas, sin
espacios), también el que se teclea con la ficha ya elegida; uno escrito con el prefijo de otro país
conserva el suyo. Es el número con el que WhatsApp encuentra la conversación del cliente
(RESERVATION-F19). Quien no ve el contacto de los clientes (BASE-F119) busca al cliente solo por su nombre y, con la
ficha elegida, no ve su teléfono ni su correo: la reserva lleva los de la ficha, y la respuesta le llega sin ellos.
Sale: la reserva, ligada a la ficha del cliente (avisa: `reservation.reservation.created`).
Si falla: no se guarda nada y lo escrito se queda; el primer motivo que aplica, en este orden: un
teléfono que no es de su país (el motivo de Clientes, «No es un teléfono válido de su país: revisa las
cifras o escríbelo con su prefijo internacional (+44…).», en el campo Teléfono, antes que nada más: nunca
después de «¿Reservar igualmente?»; tampoco se crea la ficha); sin cliente ni nombre, un teléfono que
ninguna ficha tiene: «Di para quién es la reserva: un cliente, o el nombre de quien reserva.» (por internet o
WhatsApp, en cambio, la reserva entra a nombre de ese teléfono); sin teléfono (o sin correo) cuando son
obligatorios: «Este negocio pide un teléfono en cada reserva.»; una hora ya pasada: «Esa hora ya ha
pasado.»; solo por internet o WhatsApp, comensales fuera de los límites («Ese número de comensales está
fuera de los límites del negocio (1–20 comensales).»), menos antelación de la mínima («Hay que reservar
con al menos 1 h de antelación.») o más allá de los días máximos («Solo se reserva hasta 30 días
vista.»); día bloqueado: «Esa fecha está bloqueada (festivo o cierre): ese día no se aceptan reservas.»;
negocio cerrado a esa hora (Horarios): «A esa hora el negocio está cerrado.»; ninguna franja cubre esa
hora: «No hay servicio a esa hora: ninguna franja la cubre.»; franja llena: «Esa franja ya está completa
para ese día.» (al personal se le pregunta «¿Reservar igualmente?» y, si lo confirma, la reserva entra;
por internet o WhatsApp, nunca); mesa fuera de servicio: «La mesa 5 (Terraza) no se puede reservar: está bloqueada o
fuera de servicio.»; mesa ya reservada a esa hora: «La mesa 5 ya tiene una reserva de 21:00 a 23:00.».
Dos reservas a la vez sobre el último hueco o sobre la misma mesa y hora: entra una y la otra recibe su
motivo (en la franja llena, el personal puede después reservar igualmente; en la mesa, nunca). En la
ventana, el motivo de un campo (la Mesa incluida) sale debajo de él y se quita en cuanto se corrige ese
campo, aunque otro diga lo mismo.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la reserva se hizo. Si vuelves
a reservar no se duplicará.»; al volver a pulsar «Reservar», si la reserva ya se había hecho, la ventana se cierra con
ella: el día no cuenta dos veces sus comensales, su mesa no sale como ya reservada y, si se reservó igualmente en una
franja llena, no lo vuelve a preguntar. Si antes se cambia algo y ya se había hecho, no se reserva nada más: «La reserva
de Ana García ya se hizo, tal como estaba antes de tus últimos cambios. Búscala en Reservas: si vuelves a reservar, se
hará otra.».
Implicados: CUSTOMER-F10, CUSTOMER-F11, SCHEDULE-F02, RESERVATION-F23, TABLE-F25, BASE-F119

### RESERVATION-F07 Confirmar una reserva
Estado: hecho
Actor: empleado, responsable
Pantalla: Reservas (fila → «Confirmar»)
Pasos:
1. «Confirmar» en una reserva Pendiente.
2. Pasa a Confirmada y, si tiene mesa, Mesas la retiene: desde una hora antes la mesa sale Reservada
   en el plano con el nombre y la hora.
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «Ana García: Confirmada».
Entra: la reserva.
Sale: la reserva confirmada (avisa: `reservation.reservation.status_changed`).
Si falla: desde otro estado: «Esta reserva está confirmada: no se puede confirmar.»; con su mesa fuera
de servicio (bloqueada, desactivada, borrada o en una zona desactivada), que no se podría retener: «La
mesa 5 (Terraza) no se puede reservar: está bloqueada o fuera de servicio.», y sigue Pendiente.
Implicados: TABLE-F25, RESERVATION-F19

### RESERVATION-F08 Modificar una reserva (día, hora, comensales, mesa)
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Reservas (fila → «Editar», o tocar la fila)
Pasos:
1. Cambia el día, la hora, los comensales, la duración, la mesa (o quítala), el contacto o las notas.
   «Guardar». Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la abre
   tal cual, y el atrás la cierra.
2. El cambio pasa la misma puerta que el alta del personal (sin contar la propia reserva), aunque la
   reserva naciera por internet o por WhatsApp: el personal cambia cualquier grupo y llena una franja
   llena con «Reservar igualmente». Si estaba confirmada, Mesas mueve su retención a la mesa y la hora
   nuevas, o la suelta si se queda sin mesa.
3. Una reserva sentada, completada, cancelada o no presentada solo cambia sus notas.
4. Por voz: «pasa la reserva de Ana a la 7 de la terraza». Antes de cambiarla, la tarjeta del asistente
   dice la reserva por su cliente, su día y su hora y la mesa nueva con su zona, como la nombra Mesas
   («Cambiar en Reservas: Ana García · 15 oct 2026 · 21:00 · Mesa: 7 (Terraza)»), nunca por un código. Un cambio que
   no pasa la puerta («pásala a las 23:30», con el negocio cerrado) no saca tarjeta: el asistente dice el motivo.
Entra: los campos cambiados. El teléfono nuevo se guarda en formato internacional, como en el alta; el
mismo número escrito de otra forma (con espacios o sin el prefijo) no es un cambio. Quien no ve el contacto de los
clientes (BASE-F119) no ve el teléfono ni el correo y no los cambia: guardar los conserva.
Sale: la reserva cambiada (avisa: `reservation.reservation.updated`).
Si falla: los mismos motivos que al tomar una reserva a mano, y el primero, un teléfono que no es de su país: «No es un
teléfono válido de su país: revisa las cifras o escríbelo con su prefijo internacional (+44…).», en el
campo Teléfono, y no cambia nada; en otro estado: «Esta reserva ya no se puede cambiar: solo sus
notas.». El enlace de una reserva que ya no existe dice «Esa reserva no existe en este negocio.» y deja la lista;
quien no puede cambiar las reservas ve la lista, sin la ventana, y el aviso «No tienes permiso para abrir esto.».
Implicados: TABLE-F26, RESERVATION-F06, RESERVATION-F18, BASE-F119

### RESERVATION-F09 Cancelar una reserva
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Reservas (fila → «Cancelar»)
Pasos:
1. «Cancelar» en una reserva Pendiente o Confirmada; escribe el motivo si quieres y confirma.
2. Pasa a Cancelada, deja su hueco libre y Mesas suelta su mesa.
3. Junto a «Cancelada», la fila (también abierta en el móvil) y el formulario de la reserva dicen «Motivo: …» con lo
   que se escribió, tal cual (uno largo, acortado con «…» en la fila y entero en el formulario); sin motivo,
   solo «Cancelada».
4. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «Ana García: Cancelada».
Entra: la reserva y el motivo.
Sale: la reserva cancelada (avisa: `reservation.reservation.status_changed`).
Si falla: desde otro estado: «Esta reserva está sentada: no se puede cancelar.».
Implicados: TABLE-F27, RESERVATION-F18

### RESERVATION-F10 Marcar que no se presentaron
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Reservas (fila → «No presentado»)
Pasos:
1. «No presentado» en una reserva Pendiente o Confirmada y confirma.
2. Pasa a No presentada, deja su hueco libre y Mesas suelta su mesa.
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «Ana García: No presentada».
Entra: la reserva.
Sale: la reserva no presentada (avisa: `reservation.reservation.status_changed`).
Si falla: desde otro estado: «Esta reserva está sentada: no se puede marcar como no presentada.».
Implicados: TABLE-F27

### RESERVATION-F11 Sentar a la reserva
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Reservas (fila → «Sentar»)
Pasos:
1. Llega el grupo: «Sentar» en su reserva Pendiente o Confirmada.
2. Pasa a Sentada. Si tiene mesa, se sienta en Mesas con sus comensales y su cliente: se abre la
   cuenta de la mesa en Ventas y se gasta la retención de esta reserva, solo la suya: con
   Ana a las 19:00 y Bea a las 21:00 en la mesa 5, sentar a Ana a las 20:10 deja la mesa reservada para
   Bea, que vuelve a salir Reservada cuando Ana se va.
3. Si el grupo ya se sentó desde el plano de sala o desde «Elegir mesa» del TPV eligiendo esta reserva, o así
   se pasó o se volvió a sentar su cuenta en esa mesa, la reserva pasa sola a Sentada con la cuenta de la mesa, en unos segundos. Si antes se pulsa «Sentar», o el grupo llegó a esa
   mesa sin decir de qué reserva era (por el asistente o la API), solo se marca
   la reserva, con la cuenta que tuvo: no se abre otra, tampoco si ya pagó y se fue, si se pasó a otra mesa
   o si en la suya hay ahora otro grupo. Un grupo sentado «Sin reserva» no es el de la reserva: cuando llega
   el suyo, «Sentar» le abre su propia cuenta.
4. Lo dice un aviso que flota y se va solo, sin mover la tabla: «Reserva de Ana García sentada en la mesa 5
   (Terraza): su cuenta está abierta en Ventas.» o, sin mesa o si su cuenta ya no está abierta en ella,
   «Reserva de Ana García sentada.».
Entra: la reserva.
Sale: la reserva sentada y, si se pudo, la cuenta de la mesa (avisa:
`reservation.reservation.status_changed`; Mesas avisa `table.session.opened`).
Si falla: desde otro estado: «Esta reserva está completada: su estado ya no puede cambiar.»; la mesa
fuera de servicio: «La mesa 5 (Terraza) no se puede reservar: está bloqueada o fuera de servicio.»; la
mesa ocupada por otros (también por el grupo de otra reserva sentado antes, aunque al sentarlo desde el
plano se gastara la retención de esta): «La mesa 5 (Terraza) está ocupada ahora mismo: libérala, o pasa
la reserva a otra mesa antes de sentarla.»; si Mesas o Ventas rechazan sentar, su motivo. En todos, la
reserva no cambia. Sentar se hace en la puerta, con quien recibe al grupo: una automatización no puede
hacerlo (se le pueden autorizar confirmar, cambiar, completar y la lista de espera, nunca sentar).
Implicados: TABLE-F10, TABLE-F28, FLOW-F12

### RESERVATION-F12 Completar la reserva
Estado: hecho
Actor: empleado, responsable
Pantalla: Reservas (fila → «Completar»)
Pasos:
1. El grupo se va: «Completar» en su reserva Sentada.
2. Pasa a Completada; su cuenta de mesa sigue su curso en Mesas y Ventas (se cobra o se cierra allí).
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «Ana García: Completada».
Entra: la reserva.
Sale: la reserva completada (avisa: `reservation.reservation.status_changed`).
Si falla: sin sentar antes: «Esta reserva está confirmada: no se puede completar sin sentarla antes.».
Implicados: RESERVATION-F11

### RESERVATION-F13 Liberar las reservas pendientes que nadie confirmó
Estado: hecho
Actor: sistema
Pantalla: Reservas (la lista del día, abierta: la ve sin recargar)
Pasos:
1. Las reservas que siguen Pendientes pasados los minutos de los ajustes (15) desde su hora se cancelan, en el
   primer cuarto de hora desde entonces, con el motivo «Liberada: nunca se confirmó» y dejan su hueco libre.
   Mientras un negocio no tiene ninguna reserva pendiente, la tarea no corre en él.
2. Las confirmadas, las sentadas y las de días que aún no han llegado no se tocan. Una pendiente de un día
   anterior se libera igual: la de las 23:55 se libera a las 00:15, aunque su día ya sea ayer.
3. La pantalla de Reservas que ese negocio tiene abierta la pasa a Cancelada al momento, sin recargar; la de
   otro negocio no se entera.
Entra: la hora.
Sale: las reservas liberadas, que dicen «Liberada: nunca se confirmó» junto a «Cancelada» en la fila (también
abierta en el móvil) y el formulario (avisa: `reservation.reservation.unconfirmed_released`, solo si liberó
alguna).
Si falla: una pasada que falla no cambia nada y la siguiente lo vuelve a intentar.
Implicados: RESERVATION-F03

### RESERVATION-F14 Apuntar en la lista de espera
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Lista de espera («Añadir cliente»)
Pasos:
1. Busca al cliente o escribe su nombre y, si quieres, su teléfono (con teléfono se liga a su ficha como
   una reserva), la fecha, la hora que prefiere, los comensales y las notas. Al elegir su ficha, se apunta
   con el nombre de la persona, aunque la ficha tenga empresa.
2. «Añadir a la lista de espera»: sale en la lista, en el orden en que se apuntó, En espera.
3. Por voz: «apunta en la lista de espera a Antonio Pérez para mañana a las nueve, son dos». La tarjeta del
   asistente dice que apunta en la lista de espera, con las palabras del botón, y no «Crear», como una reserva;
   después, para quién, una sola vez aunque se diga también como nombre del cliente, y el día y la hora que
   prefiere («Añadir a la lista de espera en Reservas: Antonio Pérez · Fecha: 15 oct 2026 · Hora preferida: 21:00 ·
   Comensales: 2»).
Entra: cliente (o nombre y teléfono), fecha, hora preferida, comensales, notas. El teléfono se guarda en
formato internacional, como en una reserva (RESERVATION-F06), también con la ficha ya elegida.
Sale: la entrada (avisa: `reservation.waitlist.created`).
Si falla: el botón está siempre encendido; si al pulsarlo falta la hora, o el nombre y no hay cliente elegido, ese
campo sale marcado con «Rellena este campo.» y no se apunta a nadie; un teléfono que no es de su país: el motivo de
Clientes, «No es un teléfono válido de su país: revisa las cifras o escríbelo con su prefijo
internacional (+44…).», en el campo Teléfono, y no se apunta a nadie ni se crea la ficha. El motivo de
un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si se apuntó en la lista de
espera. Si vuelves a añadir, no se apuntará dos veces.»; al volver a pulsar «Añadir a la lista de espera», si ya se
había apuntado, la ventana se cierra y el cliente sale una sola vez en la lista. Si antes se cambia algo y ya se había
apuntado, no se apunta nada más: «Luis Pérez ya se apuntó en la lista de espera, tal como estaba antes de tus últimos
cambios. Busca su entrada en Lista de espera: si vuelves a añadirla, se apuntará dos veces.».
Implicados: RESERVATION-F16, CUSTOMER-F10

### RESERVATION-F15 Marcar contactado o quitar de la lista de espera
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Lista de espera (fila → «Contactado», «Quitar»)
Pasos:
1. «Contactado» cuando se le llama: la fila dice «Sí».
2. «Quitar» (y confirmar) cuando ya no espera: sale de la lista.
Entra: la entrada.
Sale: la entrada contactada o quitada (avisa: `reservation.waitlist.updated`,
`reservation.waitlist.deleted`).
Si falla: una entrada que ya no está: «Esa entrada de la lista de espera no existe en este negocio.».
Implicados: RESERVATION-F14

### RESERVATION-F16 Convertir una entrada de la lista de espera en reserva
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Lista de espera (fila → «Convertir»)
Pasos:
1. Hay sitio: «Convertir». Se crea la reserva con los datos de la propia entrada (cliente, su teléfono en
   formato internacional, fecha, hora preferida, comensales, notas), con la duración por defecto, y la
   entrada queda Convertida.
2. La conversión comprueba que la hora no haya pasado, el día bloqueado, el horario del negocio y la
   franja con sitio: es el personal quien la hace, a menudo para ahora mismo (sin antelación, días
   máximos ni límites de comensales). Con la franja llena, avisa «¿Reservar igualmente?» y ofrece
   «Convertir igualmente». Por voz, el asistente dice el motivo antes de sacar la tarjeta.
3. Lo dice un aviso que flota y se va solo, sin mover la tabla: «Ana García ya tiene reserva el jueves,
   15 de octubre · 21:00.».
Entra: la entrada.
Sale: la reserva (origen «Lista de espera») y la entrada convertida (avisa:
`reservation.reservation.created`, `reservation.waitlist.converted`).
Si falla: hora pasada, franja llena o día bloqueado: su motivo, y nada cambia; ya convertida: «Esta
entrada ya se convirtió en reserva.».
Implicados: RESERVATION-F06, RESERVATION-F14

### RESERVATION-F17 Reserva que llega por WhatsApp
Estado: hecho
Actor: cliente, propietario, asistente
Pantalla: Reservas; se activa en Bandeja de WhatsApp → Ajustes y se aprueba en Automatizaciones
Pasos:
1. En **Bandeja de WhatsApp → Ajustes → ¿Para qué lo usas?**, el dueño activa **Reservar mesa** y elige si
   las reservas se confirman solas o las revisa él antes.
2. El cliente escribe al WhatsApp del restaurante («mesa para 4 el sábado a las 21»). El asistente mira
   cuánto queda libre ese día y propone la reserva; el día, la hora y los comensales los dice el
   cliente, nunca el asistente.
3. La reserva espera en **Automatizaciones**, en «Esperan tu respuesta», con el teléfono de quien la
   pide. Con «Aprobar» entra en Reservas con las reglas del cliente que reserva solo (comensales,
   antelación, días máximos; una franja llena, nunca), ligada a la ficha que ya tiene ese teléfono o a
   una nueva de origen WhatsApp, y con el teléfono desde el que escribe, nunca otro; con el nombre que
   dé en el mensaje o el de su WhatsApp y, si no llega ninguno, a nombre de su teléfono.
4. La reserva sale en **Reservas**, en su día y a su hora, con su nombre, su teléfono y sus comensales,
   «Pendiente» para que la confirme el personal (o «Confirmada», si se confirman solas), y el cliente
   recibe por WhatsApp lo que se ha reservado.
Entra: el mensaje, el teléfono y la ficha del cliente.
Sale: la reserva, de origen WhatsApp (avisa: `reservation.reservation.created`).
Si falla: los motivos por los que no se acepta una reserva que hace el propio cliente (una hora ya pasada, los
comensales, la antelación o los días vista fuera de las reglas, el día bloqueado, el negocio cerrado, ninguna franja a
esa hora o la franja llena): se le cuentan y se le ofrecen otras horas
o la lista de espera. Con «No» en «Esperan tu respuesta», o si nadie contesta en 72 horas, no se
reserva nada.
Implicados: CUSTOMER-F10, RESERVATION-F04, RESERVATION-F19, WHATSAPP_INBOX-F15, WHATSAPP_INBOX-F16,
WHATSAPP_INBOX-F24

### RESERVATION-F18 Cambiar o anular la reserva por WhatsApp
Estado: hecho
Actor: cliente, propietario, asistente
Pantalla: Reservas; se aprueba en Automatizaciones
Pasos:
1. Con **Reservar mesa** activa en la Bandeja de WhatsApp, el cliente escribe «no vamos a poder ir» o
   «¿podemos ir a las nueve?».
2. Se busca por el número desde el que escribe su próxima reserva que sigue en pie (una cancelada no cuenta). El cambio o la anulación de esa misma
   reserva espera en **Automatizaciones**, en «Esperan tu respuesta», nombrada por su cliente, su día y
   su hora; una anulación solo la aprueba quien puede cancelar reservas.
3. Con «Aprobar», se comprueba que la reserva es de quien escribe (su ficha); si no, se rechaza sin
   contar nada de ella, ni siquiera si existe. Nombrada con palabras, se busca solo entre las suyas, y la tarjeta
   de «Esperan tu respuesta» la nombra solo si es suya. Se cambia con las reglas del cliente que reserva solo; la
   mesa, las notas internas y reservar igualmente siguen siendo cosa del restaurante.
4. En **Reservas** la reserva sale a su nueva hora, o «Cancelada»; la mesa retenida se mueve o se suelta,
   como al cambiar o cancelar a mano, y el cliente recibe por WhatsApp lo que ha pasado.
Entra: el mensaje y la ficha del cliente.
Sale: la reserva anulada o cambiada (avisa: `reservation.reservation.status_changed`,
`reservation.reservation.updated`).
Si falla: «Esa reserva es de otro comensal, así que no se puede gestionar en su nombre.»; «La mesa y
las notas internas las pone el restaurante: no se pueden cambiar desde la reserva del propio
cliente.»; o el motivo por el que no se acepta la reserva: se le explica por WhatsApp y la reserva sigue
como estaba. Con «No» en «Esperan tu respuesta», o si nadie contesta en 72 horas, no cambia nada.
Implicados: RESERVATION-F08, RESERVATION-F09, RESERVATION-F17, WHATSAPP_INBOX-F25

### RESERVATION-F19 Avisar por WhatsApp cuando el restaurante confirma
Estado: hecho
Actor: responsable, cliente
Pantalla: Reservas
Pasos:
1. Con la automatización «Avisar por WhatsApp al cliente cuando se confirma su reserva» encendida en
   Automatizaciones, el personal pulsa «Confirmar» en una reserva Pendiente, o la reserva
   nace ya confirmada porque «Confirmar solas las reservas nuevas» está encendido. La que se reserva en la
   conversación de WhatsApp y nace confirmada no avisa: ya se lo dice la respuesta automática.
2. La reserva da su día y su hora listos para decírselos al cliente («martes, 5 de marzo de 2030»,
   «21:30»), en su idioma y en el reloj del negocio, y sus comensales.
3. Si el teléfono de la reserva (el de su conversación, si llegó por WhatsApp) tiene
   conversación de WhatsApp con el negocio, el cliente recibe por ese mismo WhatsApp que su mesa está
   confirmada, con el día, la hora y los comensales.
Entra: la confirmación de la reserva y su teléfono.
Sale: el aviso de la confirmación (`reservation.reservation.status_changed`) y el mensaje al cliente, que se ve
en su conversación de la Bandeja de WhatsApp.
Si falla: sin teléfono o sin conversación de WhatsApp con ese número, no se manda nada y la reserva sigue
confirmada; el motivo queda en el historial de la automatización.
Implicados: RESERVATION-F07, RESERVATION-F17, WHATSAPP_INBOX-F26

### RESERVATION-F20 Borrar una reserva
Estado: hecho
Actor: administrador, propietario, asistente
Pantalla: Reservas (fila → «Borrar»)
Pasos:
1. «Borrar» y confirma. Mejor cancelar: guarda el motivo.
2. La reserva desaparece del libro y Mesas suelta su mesa.
Entra: la reserva.
Sale: nada (avisa: `reservation.reservation.deleted` y `reservation.reservation.status_changed`
con el estado `deleted`).
Si falla: sin permiso para borrar, «Borrar» no sale; una reserva que ya no está: «Esa reserva no existe
en este negocio.».
Implicados: TABLE-F27

### RESERVATION-F21 Unir las reservas de dos fichas de cliente
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En Clientes se unen dos fichas de la misma persona.
2. Sus reservas y sus entradas de espera pasan a la ficha que queda; el nombre con el que reservaron
   no cambia.
Entra: el aviso `customer.customer.merged` (`id` la que queda, `absorbed_id` la absorbida).
Sale: reservas y entradas re-apuntadas (avisa: `reservation.customer.reassigned`, solo si movió
alguna). Repetirlo no cambia nada.
Si falla: se reintenta solo; repetirlo no cambia nada.
Implicados: CUSTOMER-F13

### RESERVATION-F22 Borrar los datos personales de un cliente (RGPD)
Estado: hecho
Actor: sistema
Pantalla: Reservas, Lista de espera
Pasos:
1. En Clientes se borran los datos personales de una ficha.
2. Sus reservas se quedan sin nombre, teléfono, correo, notas, notas internas ni motivo de
   cancelación, y sus entradas de espera sin nombre, teléfono, correo ni notas (también las quitadas).
   La pantalla dice «Cliente borrado».
3. Se conservan el día, la hora, los comensales, la mesa, el estado y el enlace a la ficha. El nombre
   también se borra de los avisos que sus reservas dejaron en el registro de avisos. Mesas olvida el nombre de
   sus retenciones por su cuenta.
Entra: el aviso `customer.customer.erased` (`id` de la ficha).
Sale: reservas y entradas sin datos personales (avisa: `reservation.customer.erased`, solo si cambió
alguna). Repetirlo no cambia nada.
Si falla: se reintenta solo; repetirlo no cambia nada.
Implicados: CUSTOMER-F16, TABLE-F31

### RESERVATION-F23 Elegir una mesa libre para la reserva
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Reservas (campo Mesa del formulario de reserva)
Pasos:
1. Con la fecha, la hora y los comensales puestos, el campo Mesa ofrece las mesas en servicio que
   están libres a esa hora (sin otra reserva viva que se pise), primero las que caben al grupo, con su
   aforo y su zona; las que se quedan pequeñas salen avisadas, y se pueden elegir igual.
2. Buscar «Mesa 3», como se enseña, encuentra lo mismo que «3».
3. Por voz: «en la mesa 5» o «en la 4 de la terraza».
Entra: fecha, hora, duración, comensales.
Sale: nada (consulta).
Si falla: sin mesas libres a esa hora, el campo no ofrece ninguna y la reserva se puede tomar sin mesa;
una mesa que se ocupa mientras tanto se rechaza al guardar la reserva, con su motivo.
Implicados: RESERVATION-F06, TABLE-F25

## Reservas: lo que entra y lo que sale

Todo se puede pedir por las pantallas, por el asistente (por voz o por texto, con la sesión de la
propia persona) y por la API, con las mismas reglas y los mismos permisos. Pensado para la voz: una
reserva se nombra por su id o por el nombre o el teléfono del cliente con su fecha («la reserva de Ana
de mañana»); una mesa por su id o por su número («mesa 5»), con la zona si el número se repite; un
cliente por su id, su nombre o su teléfono; una entrada de la lista de espera, por el nombre o el teléfono
de quien espera; una fecha bloqueada, por su fecha o por su motivo («el cierre por vacaciones»), que el
asistente busca en la lista de bloqueos. A quien ya está en la lista de espera, el asistente le da la
reserva convirtiendo su entrada (F16), nunca con otra reserva aparte. Si una referencia casa con varias,
se rechaza diciendo cuáles (409 `*_ambiguous`). Cambiar y cancelar se pueden pedir además en nombre del propio cliente
(`on_behalf_of`, su ficha; hoy, desde WhatsApp): solo su reserva, con sus reglas de cliente y sin tocar la
mesa, las notas internas ni reservar igualmente (F18).

El teléfono y el correo del cliente de una reserva o de la lista de espera solo salen a quien ve el contacto de los
clientes (BASE-F119): a cualquier otro le llegan vacíos, la búsqueda y una referencia («la reserva del 600 111 222»)
solo le casan con el nombre, filtrar por el teléfono se le rechaza como una acción sin permiso (403
`permission_denied`) y ordenar por él no existe para nadie.

Antes de cambiar nada, el asistente pide confirmar con su tarjeta (BASE-F97), que nombra cada registro
como lo nombran las pantallas de Reservas, nunca por su código: una reserva, por su cliente, su día y su
hora («Ana García · 15 oct 2026 · 21:00»; sin nombre, por su teléfono a quien lo ve; con los datos del cliente borrados,
por el día y la hora); una entrada de la lista de espera, igual; una franja, por su día de la semana y sus
horas («Jueves · 20:00–23:30»); una fecha bloqueada, por su día y, si no es entera, sus horas; el cliente,
por el nombre de su ficha, y la mesa, con su zona («5 (Terraza)»), como la nombra Mesas.
En una acción peligrosa, la etiqueta dice qué es:
«Reserva», «Franja», «Fecha bloqueada» o «Entrada de la lista de espera», nunca «Registro». Un registro
que quien confirma no puede ver (por ejemplo, la ficha de un cliente sin permiso para ver clientes) no
sale en la tarjeta.

Una reserva, una entrada de la lista de espera, la ficha de un cliente o una mesa dichas con palabras se buscan
como las buscará la acción, y la tarjeta enseña lo que encuentra, entero: «Ana García · 15 oct 2026 · 21:00» cuando
se dijo «la reserva de Ana», «Ana García» cuando se apunta a «Ana» en la lista de espera, «Mesa: 5 (Terraza)» cuando
se dijo «la 5 de la terraza». Si lo dicho vale para varias o para ninguna, no sale ninguna tarjeta: el asistente oye
cuáles encajan, o que no existe, y pregunta cuál. El «sí»
vale solo para lo que enseñó la tarjeta: si antes de confirmar la reserva cambia de hora, no se toca nada y sale
la tarjeta nueva. En nombre del propio cliente (F18), la reserva dicha se busca solo entre las suyas.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las reservas de unos días (o de todo el libro buscando, o solo las que siguen en pie), con filtros, orden y páginas (hasta 100) | ver reservas | F05–F12, F17, F18 | `reservation.reservation.list` |
| Una reserva, con las palabras con que se nombra | ver reservas | F08, F19 | `reservation.reservation.get` |
| Un día: cubiertos, reservas, bloqueos, horario del negocio y ocupación de cada franja | ver reservas | F05, F17 | `reservation.availability.day` |
| Las mesas libres para una fecha, hora, duración y grupo | ver reservas | F17, F23 | `reservation.availability.tables` |
| Las franjas horarias, con filtros y páginas | ver franjas | F01 | `reservation.time_slot.list` |
| Una franja, por su id o por su día de la semana y su inicio, con las palabras con que se nombra | ver franjas | F01 | `reservation.time_slot.get` |
| Las fechas bloqueadas, con filtros y páginas | ver bloqueos | F02 | `reservation.blocked_date.list` |
| Una fecha bloqueada, por su id o por su fecha, con las palabras con que se nombra | ver bloqueos | F02 | `reservation.blocked_date.get` |
| La lista de espera, en orden de llegada, con búsqueda, filtros y páginas | ver lista de espera | F14–F16 | `reservation.waitlist.list` |
| Una entrada de la lista de espera, por su id o por su cliente, con las palabras con que se nombra | ver lista de espera | F14–F16 | `reservation.waitlist.get` |
| Las reglas (con la zona horaria del negocio) | ver ajustes | F03, F04 | `reservation.settings.get` |
| Para quién es una reserva antes de enseñar su tarjeta (la ficha elegida o la del teléfono que se dio solo; la rechaza si no hay ninguna) y si el libro la acepta: horario, días bloqueados, franja con sitio y mesa | apuntar reservas | F06 | `reservation.reservation.check` |
| Si el libro acepta el cambio de una reserva, antes de enseñar su tarjeta | cambiar reservas | F08 | `reservation.reservation.check_change` |
| Si una entrada de la lista de espera se puede convertir, antes de enseñar su tarjeta | cambiar la lista de espera | F16 | `reservation.waitlist.check_convert` |
| La reserva que se confirma, se sienta, se completa, se marca no presentada o se borra, dicha con palabras: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla | cambiar reservas o borrarlas | F07, F10–F12, F20 | `reservation.reservation.named` |
| La reserva que se cambia o se anula, igual; en nombre del cliente, solo entre las suyas | cambiar reservas | F08, F09, F18 | `reservation.reservation.find` |
| La entrada de la lista de espera que se marca, se cambia, se convierte o se quita, igual | cambiar la lista de espera | F15, F16 | `reservation.waitlist.find` |
| La mesa de una reserva que se apunta, dicha por su número y su zona, igual | apuntar reservas | F06 | `reservation.reservation.table` |
| La mesa a la que pasa una reserva que se cambia, igual | cambiar reservas | F08 | `reservation.reservation.new_table` |
| La ficha del cliente de una reserva que se apunta, dicha por su nombre, su teléfono o su correo, igual | apuntar reservas | F06 | `reservation.reservation.customer` |
| La ficha del cliente de quien se apunta en la lista de espera, igual | cambiar la lista de espera | F14 | `reservation.waitlist.customer` |

Se siguen en vivo todas menos una franja, una fecha bloqueada y una entrada de espera sueltas, que solo
leen la tarjeta del asistente y la API. Para quién es una reserva y lo que una acción toma por las palabras dichas
solo lo lee la tarjeta del asistente: no tienen ruta en la API ni son herramientas, y cada una pide el permiso de las
acciones que comprueba, no el de ver.

Cada reserva que dan (la lista, una reserva y la que devuelve cada acción) trae, además de su fecha y su
hora, el día y la hora listos para decir en el idioma de quien la pide («martes, 5 de marzo de 2030» o
«Tuesday, March 5, 2030», y «21:30»): es lo que usa un mensaje que no sabe dar formato a una fecha. Son
los de la reserva tal como se apuntó, en el reloj del negocio, sin correrse por la zona horaria.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Apunta una reserva (`overbook` llena a sabiendas una franja llena, solo el personal) | apuntar reservas | F06, F17 | `reservation.reservation.create` |
| Cambia una reserva | cambiar reservas | F08, F18 | `reservation.reservation.update` |
| Confirma, sienta, completa o marca no presentada | cambiar reservas | F07, F10–F12 | `reservation.reservation.confirm`, `.seat`, `.complete`, `.no_show` |
| Cancela una reserva | cambiar reservas | F09, F18 | `reservation.reservation.cancel` |
| Borra una reserva | borrar reservas | F20 | `reservation.reservation.delete` |
| Libera las pendientes vencidas | cambiar reservas | F13 | `reservation.reservation.release_unconfirmed` |
| Crea o quita una franja | cambiar franjas | F01 | `reservation.time_slot.create`, `.delete` |
| Bloquea o desbloquea una fecha | cambiar bloqueos | F02 | `reservation.blocked_date.create`, `.delete` |
| Apunta, marca contactada, convierte (también a sabiendas en una franja llena) o quita una entrada de espera | cambiar lista de espera | F14–F16 | `reservation.waitlist.create`, `.update`, `.convert`, `.delete` |
| Guarda las reglas | cambiar ajustes | F03, F04 | `reservation.settings.update` |

Solo para la plataforma (sin ruta en la API, como sistema): `reservation.customer.reassign` y
`reservation.customer.erase` (reacciones a Clientes) y `reservation.reservation.mark_seated` (reacción a
Mesas).

### Lo que avisa

| Aviso | Cuándo | Qué lleva |
|---|---|---|
| `reservation.reservation.created` | Alta (también desde la lista de espera) | `id`, `status`, `table_id`, `date`, `time`, `party_size` |
| `reservation.reservation.status_changed` | Confirmar, sentar, completar, cancelar, no presentado, borrar | `id`, `status` (`deleted` al borrar), `previous_status`, `table_id`, `date`, `time`, `duration_minutes`, `party_size`, `guest_name`, `customer_id` |
| `reservation.reservation.updated` | Cambiar | `id` y los campos que cambiaron (`table_id`, `date`, `time`, `duration_minutes`, `party_size`, `guest_name`); `table_id` vacío = sin mesa |
| `reservation.reservation.deleted` | Borrar | `id` |
| `reservation.reservation.unconfirmed_released` | Liberar pendientes | `count` |
| `reservation.time_slot.created`, `.deleted` | Franjas | `id` |
| `reservation.blocked_date.created`, `.deleted` | Bloqueos | `id`, `date` |
| `reservation.waitlist.created`, `.updated`, `.converted`, `.deleted` | Lista de espera | `id` (`reservation_id` al convertir) |
| `reservation.settings.updated` | Guardar las reglas | los campos cambiados |
| `reservation.customer.reassigned`, `reservation.customer.erased` | Reacciones a Clientes | `id` (y `absorbed_id`) |

`status_changed` y `updated` llevan además el nombre del cliente y su ficha; los demás, solo ids y
números. Mesas no escucha estos avisos: la retención la recibe por la llamada de Reservas en la misma
transacción (TABLE-F25–F28).

### A qué reacciona

| Aviso | De | Qué hace | Flujos | Servicio |
|---|---|---|---|---|
| `customer.customer.merged` | Clientes | Pasa sus reservas y entradas a la ficha que queda | F21 | `reservation.customer.reassign` |
| `customer.customer.erased` | Clientes | Borra sus datos personales de reservas y entradas | F22 | `reservation.customer.erase` |
| `table.session.opened`, `.transferred`, `.restored` | Mesas | Marca Sentada, con esa cuenta, la reserva cuyo grupo se sentó allí, o cuya cuenta se pasó o se volvió a sentar, gastando su retención; una ya sentada no cambia | F11 | `reservation.reservation.mark_seated` |

### Lo que necesita de otras apps

- **Mesas** (requisito): la mesa de cada reserva (sus mesas, para elegirla y comprobar que está en
  servicio) y, en la misma transacción de cada cambio, la retención de su mesa:
  `table.hold.sync_reservation` (confirmar, cancelar, no presentada, borrar),
  `table.hold.move_reservation` (quitar la mesa de una confirmada) y `table.hold.release` (sentar
  pronto); sentar llama a `table.session.open` con la sesión de quien sienta.
- **Clientes** (requisito): la ficha del cliente (`find_customer`), buscarla por teléfono
  (`customer.customer.by_phone`) y crearla (`customer.customer.create`), en nombre de quien reserva
  aunque no tenga permiso en Clientes (también una automatización a la que solo se le autorizó reservar).
- **Horarios** (requisito): el horario del negocio de cada día (`schedule.hours.for_range`), leído en
  nombre de quien reserva aunque no tenga permiso en Horarios, y la forma de decir un día
  (`day_label`), la misma que usa Citas.

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| Mesas | Retener, mover y soltar la mesa de cada reserva | ninguno de Reservas: es Reservas quien llama a sus acciones de plataforma, en la misma transacción |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver reservas | sí | sí | sí | sí | `reservation.view_reservation` |
| Apuntar reservas | sí | sí | sí | sí | `reservation.add_reservation` |
| Cambiar reservas (y su estado) | sí | sí | sí | sí | `reservation.change_reservation` |
| Borrar reservas | sí | sí | no | no | `reservation.delete_reservation` |
| Ver franjas | sí | sí | sí | sí | `reservation.view_timeslot` |
| Crear y quitar franjas | sí | sí | sí | no | `reservation.change_timeslot` |
| Ver bloqueos | sí | sí | sí | sí | `reservation.view_blockeddate` |
| Bloquear y desbloquear fechas | sí | sí | sí | no | `reservation.change_blockeddate` |
| Ver la lista de espera | sí | sí | sí | sí | `reservation.view_waitlistentry` |
| Cambiar la lista de espera | sí | sí | sí | sí | `reservation.change_waitlistentry` |
| Ver ajustes | sí | sí | sí | sí | `reservation.view_settings` |
| Cambiar ajustes | sí | sí | sí | no | `reservation.manage_settings` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
Sentar pide además «Sentar» de Mesas (`table.add_session`) y «Montar la cuenta» de Ventas
(`sale.add_sale`). Apuntar una reserva o a alguien en la lista de espera por su teléfono no pide nada
de Clientes: su ficha se busca o se crea en nombre de quien apunta, también si es una automatización a
la que solo se le autorizó reservar.

## Para quien lo mantiene

- **Orden de las listas** (`base.ordering.list_order_for`): reservas, turnos, días
  bloqueados y lista de espera van por la columna elegida y desempatan por `id`, todo en la dirección de la lista: la
  descendente es la ascendente leída al revés, empates incluidos. Lo fija `test_ties_go_by_id_in_the_lists_own_direction`,
  por lista.
- Anatomía completa: `apps.py`, `models.py`, `migrations/`, `schemas/`, `engine.py` (la puerta del
  alta sin base de datos), `queries/`, `services/`, `events.py`, `live.py`, `api.py`, `admin.py`,
  `locale/`, `frontend/` y un `tests/test_<fichero>.py` por fichero, más
  `tests/test_integration_table.py`, `tests/test_integration_customer.py`,
  `tests/test_integration_schedule.py` (las apps reales, sin dobles) y `tests/test_concurrency.py`
  (hilos y bloqueos de verdad). Por el bucle real del worker, `tests/test_relay.py` (F21, F22: el
  tick del relay con las operaciones de Clientes), `tests/test_scheduled_release.py` (F13: el tick del
  scheduler) y `tests/test_scheduled_release_per_hub.py` (F13 con dos BD de verdad: el recorrido del worker
  por los negocios libera en cada uno y su aviso llega a su canal y no al del otro). En el navegador, `tests/e2e/reservation-book.spec.ts` (oculto): reservar con mesa, confirmar
  y verla Reservada en el plano de Mesas, sentarla desde el libro (Ocupada, cuenta abierta en Ventas) y
  completarla; editar, cancelar con motivo, no presentado y borrar; sentar a un grupo y
  ver la mesa Reservada para la reserva siguiente cuando se va; la lista de espera; y, en
  `tests/e2e/reservation-book.settings.spec.ts`, Disponibilidad y Ajustes (confirmar solas incluido), en tres
  tamaños (capturas `APP-RESERVATION-<flujo>-{390,834,1440}`). Lo que falta de
  `@erplora/ui` y de Mesas está en `UI-REQUESTS.md`.
- **`requires = ["table", "customer", "schedule"]`**: la mesa es una clave ajena a `table.Table`; el
  cliente, a `customer.Customer` (`PROTECT`, como Citas); el horario se lee con la operación
  `schedule.hours.for_range`, con `schedule.view` añadido al contexto solo para esa lectura (como
  Citas); la ficha por teléfono (`card_for_phone`, al reservar y en la lista de espera) se busca y se
  crea con `customer.view`, `customer.manage` y `base.view_customer_contact` (el teléfono que da el invitado se busca
  entre el contacto de los clientes) añadidos solo para esas dos llamadas (`card_keeper`): un
  paso de una automatización, que solo lleva el permiso de su operación y las lecturas de Reservas
  (FLOW-F12), reserva por teléfono sin recibir permisos de Clientes. Sentar (`reservation.reservation.seat`)
  declara `ai.in_person`: Automatizaciones no lo ofrece ni lo concede (`flow.high_risk`), porque abre la
  cuenta de la mesa con la sesión de quien sienta (`table.add_session` y `sale.add_sale`); el asistente, con
  una persona delante, sienta sin pedir confirmación (`risk: normal`).
- **El contacto del invitado** (BASE-F119): `guest_phone` y `guest_email` de `ReservationOut` y `WaitlistOut` son los
  campos `PHONE` y `EMAIL` de `apps/customer/schemas/contact.py`, con la marca `CUSTOMER_CONTACT`, y el filtro
  `guest_phone` de las dos listas también la lleva. La búsqueda, `find_reservation`, `find_entry` (`_guest_matches`) y
  la etiqueta de un invitado sin nombre (`_who`) miran el teléfono y el correo solo con `sees_contact` de Clientes. En
  la interfaz, la columna «Teléfono» de las dos listas sale de `frontend/lib/guestContact.ts`, y el formulario de
  reserva no enseña ni manda lo que llegó vacío. Un paso de una automatización lleva los permisos de dato de base
  (FLOW-F12), así que las recetas de WhatsApp siguen leyendo y filtrando por el teléfono.
- **Modelos**: `Settings` (una fila), `TimeSlot` (día de la semana, desde, hasta, máximo de reservas y
  de comensales; borrado lógico; sin solapes en el mismo día), `BlockedDate` (todo el día o
  desde–hasta; único por fecha y hora de inicio entre los vivos), `Reservation` (cliente, nombre,
  teléfono, correo, día y hora de pared, duración, comensales, mesa, estado, origen, notas, notas
  internas, hora de cada paso, motivo de cancelación, cuenta de mesa abierta al sentar; borrado
  lógico) y `WaitlistEntry` (cliente, contacto, día, hora preferida, comensales, notas, contactada y la
  reserva en la que se convirtió; borrado lógico). PK UUIDv7.
- **La puerta** (`engine.py`, pura): contacto → comensales → hora pasada / antelación → días máximos →
  día bloqueado → horario del negocio → franja que la cubre → franja con sitio (reservas y comensales)
  → mesa en servicio → mesa libre. La primera que rechaza gana. Comensales, antelación, días máximos y
  la franja llena solo atan a internet y WhatsApp; el personal llena una franja llena con
  `overbook=true`: la negativa (409 `reservation.no_capacity`) lo dice en `fields.overbook`, que es lo
  que leen la pantalla, la API y el asistente para ofrecer «Reservar igualmente». Un cambio que no mueve el día ni la hora no vuelve a mirar el
  reloj. La franja cuenta las reservas no canceladas ni no presentadas de la franja (también sentadas y completadas); una mesa se
  pisa con las pendientes, confirmadas y sentadas.
- **Concurrencia**: toda escritura que reserva (alta, cambio, conversión) bloquea primero la fila de
  `Settings` (`select_for_update`): las reservas de un negocio van en fila, y la puerta se comprueba
  ya con el bloqueo puesto. Dos reservas a la vez sobre el último hueco o la misma mesa y hora dejan
  una (`tests/test_concurrency.py`, con la fila ya creada: crearla también pone en fila por su índice
  único y escondería si el bloqueo funciona; probado quitando el bloqueo, los tres casos fallan). Los
  cambios de estado bloquean su reserva.
- **Con Mesas, en la misma transacción** (la única vía): confirmar (o nacer confirmada),
  cancelar, no presentada y borrar llaman por nombre a `table.hold.sync_reservation`; cambiar una
  confirmada la llama con los datos nuevos (mueve la retención) o, si se queda sin mesa, a
  `table.hold.move_reservation` con `table_id` vacío; sentar llama a `table.session.open` con su
  `reservation_id` (con la sesión de quien sienta: abre la cuenta en Ventas y gasta solo la retención de
  esta reserva, si ya entró en su ventana) y suelta con `table.hold.release` la que aún no había entrado. Las acciones de plataforma
  de Mesas (`table.system`) se llaman con ese único permiso añadido al contexto de quien actúa. Si Mesas
  rechaza, se deshace todo. Los avisos `status_changed` y `updated` se graban, pero Mesas no reacciona a
  ellos: entregados después por el relay, re-aplicarían la reserva tal como era (un «confirmada» viejo
  volvería a retener la mesa de un grupo ya sentado).
- **Sentar a un grupo que ya se sentó desde el plano** solo marca la reserva (`already_seated` de
  `services/seating.py`), con la cuenta que gastó su retención (`Hold.spent_by`), esté abierta o no. Sentar
  sin decir de qué reserva es el grupo (el asistente o la API) gasta todas las retenciones de la mesa dentro de la hora, así que la retención gastada sola no prueba que sea este grupo. No lo es si otra reserva ya es
  dueña de esa cuenta (`table_session_id`) o si la reserva se cambió después a una mesa en la que ese grupo no
  estuvo. Con la cuenta aún abierta en la mesa de la reserva, basta con eso; si ya no, el grupo es el de la
  retención más temprana de las que gastó, sin contar las de reservas canceladas, no presentadas o borradas,
  y una reserva aplazada después aún está por venir. La salida de `reservation.reservation.seat` añade
  `check_open`: si su cuenta está abierta en su mesa.
- **RGPD en el registro de avisos**: la reacción a `customer.customer.erased` vacía también `guest_name`
  en los `status_changed` y `updated` de sus reservas (esos avisos llevan el nombre).
- **Clientes**: sin ficha elegida y con teléfono, se busca la ficha viva con ese número
  (`customer.customer.by_phone`; entre varias, la del mismo nombre sin mayúsculas ni acentos, si no la
  primera) y, si no hay, se crea (`customer.customer.create`, origen Teléfono, En el local, WhatsApp o
  Web), antes de la puerta. La reserva copia el nombre, el teléfono y el correo de la ficha elegida si no
  se escriben otros. **El teléfono tecleado** (alta, cambio y lista de espera) pasa siempre por
  `typed_phone` = `base.phones.to_e164(raw, business_country(ctx))`, lo primero de la operación,
  con la ficha elegida o sin ella (como Citas al editar el teléfono): E.164, el `+` de otro país se
  respeta, y uno inválido es `InvalidPayload` `reservation.phone_invalid` con el `PHONE_INVALID` de
  Clientes en `guest_phone` (texto prestado: vive en el catálogo de Clientes, `test_i18n.BORROWED`). La
  receta `reservation_confirmed` de WhatsApp busca la conversación por ese número exacto (F19). La
  migración `0002_guest_phone_e164` pasa a E.164 los teléfonos guardados (reglas de `to_e164` copiadas,
  país `ES`; lo que no es número válido se queda como estaba).
- **Hora del negocio**: la zona del hub (`base.business.business_zone`). El día y la hora se guardan de
  pared; «ahora» es la hora del negocio. Lo que dura cuenta tiempo real (`engine.Window.of` con la zona,
  instantes en UTC; en `queries/business.py`, `window_of` y `starts_at`): la estancia (la mesa que pisa la puerta,
  las mesas libres de F23, el motivo «La mesa 5 ya tiene una reserva de 21:00 a 23:00.» y el fin de cada
  reserva), la antelación mínima y la ventana de liberación de F13; y una hora pasada se juzga por el
  instante. La noche del cambio de hora el fin de pared se corre: 90 minutos desde las 01:37 del 25/10
  acaban a las 02:07 (la segunda) y desde las 01:30 del 29/03, a las 04:00. Una hora que se repite es la
  primera (aún en horario de verano) y una que no existe pasa a la de después del salto (02:30 → 03:30),
  como la retención de Mesas (TABLE-F25).
- **Asistente**: cada operación declara `ai` (descripción; `risk: "high"` en cancelar, no presentado y
  todo borrado; y `asks`, las frases en `en` y `es` con que una persona pide cada herramienta: Reservas está
  en `LIVE_ASSISTANT_ASKS_REQUIRED` y `base/tests/test_assistant_asks.py` exige que cada una traiga su
  herramienta entre las diez primeras, rol por rol) y cada campo de `schemas/` su `description`. Ninguna
  descripción le dice al modelo que pregunte antes: la tarjeta es la confirmación (BASE-F97), y un «Ask
  first.» hacía que contestara en el chat sin sacarla (hub#1105; lo vigila
  `tests/test_assistant_asks.py`). Cada id que nombra un registro en una
  escritura lleva su marca `refers` (`names` de `base/schemas/assistant.py`; `base.E009` la comprueba al arrancar):
  los de Reservas, la lectura por id de su registro (`reservation.reservation.get`, `.waitlist.get`,
  `.time_slot.get`, `.blocked_date.get`), que da su `label` en el idioma de quien la pide (`queries/`,
  `*_label`: día mediano y hora corta de CLDR, como dice la tarjeta una fecha); el cliente
  (`customer_id`, `on_behalf_of`), `customer.customer.detail` por su `name`; la mesa, `table.table.get`
  por su `label`, su número con su zona (`table_label` de Mesas, hub#550).
  El id de una reserva, franja, fecha bloqueada o entrada lleva además su `title`, con su
  español en `locale/`: la tarjeta peligrosa lo nombra por lo que es, nunca «Registro». El trinquete de
  `base/tests/test_assistant_card_values_references.py` no deja entrar uno sin marca ni una escritura peligrosa de la
  plataforma o Reservas sin título.
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): la reserva, la entrada de la lista
  de espera, la ficha del cliente y la mesa que una escritura toma por palabras llevan la marca que las lee como las
  buscará esa escritura (los `*_SAID` de `schemas/fields.py`), con una consulta interna de `queries/said.py`, sin
  herramienta ni ruta: la reserva al confirmar, sentar, completar, marcar no presentada y borrar, con
  `reservation.reservation.named`; al cambiar y al anular, con `reservation.reservation.find`, que lleva `on_behalf_of`
  y en nombre del cliente busca solo entre las suyas (`find_reservation`, la misma de la escritura); la entrada, con
  `reservation.waitlist.find`; la mesa y su zona al apuntar y al cambiar, con `reservation.reservation.table` y
  `.new_table` (`choose_table`, la misma de la escritura, y `found_table` de Mesas); la ficha del cliente al apuntar
  una reserva o una entrada, con `reservation.reservation.customer` y `reservation.waitlist.customer` (`said_customer`
  de Clientes, que la busca como la escritura). Cada una pide el permiso de las escrituras que comprueba y ninguno más:
  `named` comprueba dentro «cambiar o borrar reservas» (`OPEN_OPERATIONS` de `tests/test_guardrails_permissions.py`),
  y las demás declaran el suyo, con su nombre en el catálogo de Automatizaciones. Las doce escrituras declaran
  `check` con esas lecturas (`CHECKED` de `tests/test_apps.py`): unas palabras que encajan con varias o con ninguna
  vuelven al modelo (`reservation.reservation_ambiguous`, `reservation.entry_not_found`, `table.table_ambiguous`,
  `customer.customer_ambiguous`…) sin tarjeta, y la huella de la tarjeta lleva el id encontrado
  (`tests/test_assistant_said_records.py`, `tests/test_said_customer.py`). Junto al id por el que la escritura toma su
  registro, la tarjeta no lee ni enseña las palabras (`unless`).
- **Administrador de Django con CRUD completo** (PLAN §17): ajustes, franjas, bloqueos,
  reservas y lista de espera; ids y fechas en solo lectura. Lo que guarda no pasa por las operaciones
  ni deja aviso.
- **Tarea programada**: `release_unconfirmed_reservations` (`reservation.reservation.release_unconfirmed`,
  `*/15 * * * *`, en UTC, `collapse`), por demanda: su `pending`, `reservation.reservation.next_release`
  (`queries/scheduled_pending.py`, solo del sistema), dice cuándo acaba el margen de la primera pendiente sin borrar
  (`unconfirmed`, el mismo filtro que usa la liberación; su hora en el reloj del negocio, `starts_at`, más
  `no_show_window_minutes`), o ninguna, y entonces el worker no entra en el negocio por ella; si la hay, corre en el
  primer cuarto de hora desde esa hora. La hora se rehace al terminar cada ejecución y al final de cada visita:
  reservar, pasar de la lista de espera a reserva, cambiar una reserva y guardar los ajustes graban su evento, y su
  aviso trae la visita (lo que guarda el administrador de Django no deja aviso: lo recoge la siguiente visita de
  comprobación). La corre el worker como sistema en cada negocio con Reservas
  encendida, en su BD y en su ámbito (`host`, su slug: `base.hub_visits` → `base.scheduler.run_due`),
  así que su aviso vivo sale por el canal de ese negocio y no por el de otro (hub#551). Un ámbito que no
  es el del negocio activo no llega a liberar nada (`HubContextMismatch`).
- **WhatsApp** (F17, F18): la conversación es la receta `reservation_from_whatsapp` de `whatsapp_inbox`
  (`apps/whatsapp_inbox/recipes.py`, WHATSAPP_INBOX-F24, F25), un paso de asistente con «Que me lo pregunte»
  cuyas herramientas son `reservation.availability.day`, `.availability.tables`, `.reservation.create`,
  `.reservation.update`, `.reservation.cancel` y `.waitlist.create`. La receta fija (`pinned`) la ficha y el
  teléfono de quien escribe en el alta y la espera (`customer_id`, `guest_phone`) y la ficha en el cambio y la
  anulación (`on_behalf_of`), y el asistente no los ve; la próxima reserva en pie la lee `reservation.reservation.list`
  por `guest_phone` y `upcoming`. Reservas toma la ficha antes que cualquier nombre y aplica la puerta del cliente
  (`engine.GUEST_SOURCES`) a `source="whatsapp"` y a todo `on_behalf_of`. La e2e
  `tests/e2e/reservation-whatsapp.spec.ts` la sigue hasta la pantalla de Reservas.
- **Relay del outbox** (`base/relay.py`, en el worker): entrega `customer.customer.merged`
  y `customer.customer.erased` a `events.REACTIONS` (F21, F22), como sistema en el ámbito del hub que anotó
  el aviso; idempotentes.
- **Quién juzga un cambio** (F08, F18): `judged_as` pasa a la puerta el origen del personal (`phone`) en
  todo cambio del personal, aunque la reserva naciera por internet o WhatsApp (duda 8), y el de un cliente
  que reserva solo cuando llega `on_behalf_of`. Con `on_behalf_of`, `_named` rechaza con 409
  `reservation.customer_mismatch` toda reserva que no sea de esa ficha (también una inexistente o borrada,
  antes que su estado) y `update` rechaza la mesa, las notas internas y `overbook` con 409
  `reservation.staff_only_field`.
- **Fechas y horas** se eligen con `DateField` y `TimeField` de `@erplora/ui` (el calendario y la rueda de horas de
  la app, en su idioma y sus colores; nunca el selector del dispositivo), como en Citas.

### Lo que NO hace, a propósito

- No cobra depósitos, señales ni cargos por no presentarse.
- No envía correos, SMS ni recordatorios.
- No pinta ni ocupa el plano: eso es de Mesas.
- No es la agenda de citas por profesional (Citas) ni la reserva web.
- No sincroniza con calendarios externos.

### Lo que queda fuera

- **Asignación automática de mesa y juntar mesas para un grupo grande**: una reserva tiene una mesa
  (la retención de Mesas es una por reserva); juntar mesas espera a que Mesas tenga mesas unidas
  (su duda 3).
- **La cola de la puerta con espera estimada y aviso por SMS** (duda 6): necesita mensajería; la lista de
  espera sirve hoy para la puerta y para otros días, sin avisos.
- **Franjas que cruzan la medianoche**: una franja termina el mismo día (hasta las 23:59).

## Investigación de mercado

Hecha el 2026-10-15 con la skill `market-decision` (ayudas públicas de cada producto; los foros de
Reddit y de Toast no devolvieron hilos útiles; la ayuda de SevenRooms es privada y la de OpenTable solo
se lee por sus fragmentos indexados). Un producto por fila, su fuente al lado.

### Duda 1 — ¿Quién gestiona la reserva en sala?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Toast Tables | El host cambia cualquier estado, edita y lleva la espera; configurar es del gerente | https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist |
| ResDiary | Usuario general gestiona reservas; supervisor y gerente se saltan reglas | https://help-resdiary.theaccessgroup.com/en/articles/12107884-create-or-edit-your-users |
| Zenchef | El miembro trabaja; las acciones de gerente piden su PIN | https://help.zenchef.com/hc/en-gb/articles/39168951890973-Staff-PIN-give-every-team-member-their-own-identity-on-a-shared-device |
| Resy | Cancelar no está protegido; se protegen turnos, bloqueos y plano | https://helpdesk.resy.com/en_us/user-permissions-r1zCWDmU_ |
| Eat App | Staff crea y edita; borrar y bloquear franjas son permisos aparte | https://restaurant.eatapp.co/knowledge/setting-up-permissions-and-preferences |
| Tablein | Staff entra en calendario, plano y lista; manager, todo | https://help.tablein.com/user-accounts |
| easyTable | User gestiona reservas; ajustes, el super user | https://help.easytable.com/?p=410 |
| Oracle Simphony | El personal crea, edita y cancela desde la lista | https://docs.oracle.com/en/industries/food-beverage/simphony/19.7/sipou/c_reservations_list.htm |

**Gana:** el personal de sala hace el día a día (alta, cambio, estados, cancelar, no presentado, lista
de espera); al gerente le quedan configuración y bloqueos; borrar, al administrador.

### Duda 2 — ¿El aforo de la franja en reservas o en comensales?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Toast Tables | Comensales cada 15 min | https://intercom.help/toast-central/en/articles/14187736-toast-tables-faq |
| OpenTable | Tope de comensales o de grupos | https://support.opentable.com/s/article/flow-controls?language=en_US |
| Resy | Comensales por intervalo | https://helpdesk.resy.com/en_us/how-to-setup-flexible-seating-to-maximize-covers-BkL3bvQLO |
| Eat App | Comensales por franja y total del turno | https://restaurant.eatapp.co/knowledge/how-to-add-a-new-shift |
| ResDiary | Reservas, comensales o ambos; cierra el primero | https://help-resdiary.theaccessgroup.com/en/articles/12082778-limit-your-covers-or-bookings-per-time-slot |
| HostMe | Comensales y reservas por franja | https://help.hostmeapp.com/en/articles/4473275-understand-cover-pacing |
| Zenchef | Stock de comensales por servicio | https://help.zenchef.com/hc/en-gb/articles/4402475918865-How-to-activate-Table-Inventory |
| Odoo | Capacidad por participantes | https://www.odoo.com/documentation/19.0/applications/productivity/appointments.html |

**Gana:** los dos límites, cerrando con el primero que se alcanza; el de comensales es
opcional.

### Duda 3 — ¿Sentar la reserva sienta la mesa y abre la cuenta?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Toast Tables | Sentar abre el pedido; no deja sentar en una mesa ocupada | https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist |
| Lightspeed K-Series | Sentar abre el pedido; con un pedido abierto en la mesa, falla | https://k-series-support.lightspeedhq.com/hc/en-us/articles/38042219443483-Managing-reservations-at-the-POS |
| TheFork + Lightspeed | Llegado o sentado abre el pedido si la mesa está libre | https://k-series-support.lightspeedhq.com/hc/en-us/articles/26405089037467-Setting-up-TheFork-integration |
| Square + OpenTable | Sentar crea el ticket de la mesa | https://squareup.com/help/us/en/article/7878-opentable-and-square-for-restaurants |
| Zenchef + Lightspeed | Sentado en cualquiera de los dos; pagar termina la reserva | https://help.zenchef.com/hc/en-gb/articles/360016862217-Lightspeed-K-Series |
| Resy | Dos pasos emparejados por mesa y hora | https://helpdesk.resy.com/pos-integrations-HkUQN3s5u |
| Odoo PoS | Etapa de la reserva y abrir la mesa, por separado | https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/restaurant.html |
| TablesReady | Check-in y «Serve»; sin TPV | https://support.tablesready.com/article/155-how-to-use-table-management |

**Gana:** un gesto sienta la reserva, ocupa la mesa y abre la cuenta; una mesa ocupada se rechaza.

### Duda 4 — ¿Qué acciones hay en la lista del anfitrión?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Zenchef | Estado (confirmar, llegado, terminado, no-show, cancelar), mesa y editar | https://help.zenchef.com/hc/en-gb/articles/360016773958-How-to-configure-the-choice-of-actions-on-my-reservations |
| Toast Tables | Sentar, terminado, no-show, cancelar y editar | https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist |
| Resy | Cancelar o cambiar desde la fila | https://helpdesk.resy.com/en_us/how-to-cancel-or-change-a-reservation-SyPWGvX8_ |
| CoverManager | Estado, editar y asignar mesa desde la lista | https://apps.apple.com/es/app/covermanager/id1289393829 |
| Lightspeed | Asignar mesa, sentar y editar | https://k-series-support.lightspeedhq.com/hc/en-us/articles/38042219443483-Managing-reservations-at-the-POS |
| Oracle Simphony | Crear, editar y cancelar con motivo | https://docs.oracle.com/en/industries/food-beverage/simphony/19.7/sipou/t_reservations_cancel.htm |
| Odoo PoS | Etapas, editar y borrar | https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/restaurant.html |
| ResDiary | Asignar, mover o unir mesas desde la lista | https://help-resdiary.theaccessgroup.com/en/articles/12301575-manage-your-expected-arrival-list |

**Gana:** todo en la fila: estados, editar (con la mesa) y cancelar con motivo opcional.

### Duda 5 — ¿Dos reservas en la misma mesa? ¿Asignación automática?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| OpenTable | Asigna solo y solo usa mesas libres toda la estancia | https://support.opentable.com/s/article/Booking-Rules?language=en_US |
| Resy | Pre-asigna; un solape ofrece cambiar o sobrevender | https://helpdesk.resy.com/how-to-change-table-assignment-in-resyos-HJpGvQ8O |
| Toast Tables | Los solapes salen en rojo (aviso) | https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist |
| Zenchef | Asignación automática opcional, agrupaciones de mesas | https://help.zenchef.com/hc/en-gb/articles/4402475918865-How-to-activate-Table-Inventory |
| Eat App | Conflictos como error o aviso según el usuario | https://restaurant.eatapp.co/knowledge/setting-up-permissions-and-preferences |
| Odoo | Asignación automática y recursos enlazados | https://www.odoo.com/documentation/19.0/applications/productivity/appointments.html |
| ResDiary | Combinar varias mesas | https://help-resdiary.theaccessgroup.com/en/articles/12301575-manage-your-expected-arrival-list |
| Resmio | Solo ofrece las mesas libres por defecto | https://www.resmio.com/en/help/managing-reservations/ |

**Gana en el mercado:** asignación automática editable y aviso del solape al personal. **Aquí:** se
ofrecen las mesas libres (como Resmio) y el solape se rechaza siempre, por el encargo de Ioan («dos
reservas para la misma mesa y hora → una»): contradicción señalada. Asignación automática y mesas
unidas, fuera.

### Duda 6 — ¿Lista de espera de la puerta o para días llenos?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Resy | Cola de hoy y «Notify» para fechas futuras | https://helpdesk.resy.com/en_us/what-is-notify-and-how-does-it-work-BJrJzPQLu |
| OpenTable | Cola con SMS y «Notify me» | https://support.opentable.com/s/article/Direct-Messaging-Restaurant-FAQ?language=en_US |
| ResDiary | Lista del día y lista para franjas llenas | https://help-resdiary.theaccessgroup.com/en/articles/12304331-manage-your-waitlist |
| TheFork Manager | Lista de la puerta y lista virtual | https://www.theforkmanager.com/es/blog/lista-de-espera-restaurante-10-estrategias-clave-para-gestionarla-y-como-digitalizarla |
| CoverManager | Cola con posición y SMS; listas de reservas | https://www.covermanager.com/en/solution/virtual-waitlist |
| Toast Tables | Solo la cola de hoy | https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist |
| Zenchef | Solo para servicios futuros llenos | https://help.zenchef.com/hc/en-gb/articles/4404685613969-How-to-set-up-and-use-the-waiting-list |
| Tablein | Estados de espera y en cola | https://help.tablein.com/reservation-statuses |

**Gana en el mercado:** dos listas, con aviso por SMS. **Aquí:** una lista por día y hora, en orden de
llegada, sin avisos (no hay mensajería): la cola con espera estimada queda fuera.

### Duda 7 — ¿Teléfono y correo obligatorios?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Resy | Teléfono obligatorio, correo opcional | https://helpdesk.resy.com/how-to-book-a-reservation-in-resyos-app-rJxfGvXIu |
| Zenchef | Campos obligatorios configurables | https://help.zenchef.com/hc/en-gb/articles/360000079577-How-do-I-add-a-booking-to-my-booking-list |
| Resmio | El restaurante elige qué es obligatorio | https://www.resmio.com/en/help/managing-reservations/ |
| resOS | Teléfono, correo o ambos, por ajuste | https://resos.com/mailchimp-and-mandatory-fields/ |
| Square Appointments | El personal reserva con teléfono; en línea, correo y teléfono | https://community.squareup.com/t5/Appointments-Bookings/Email-required-for-appointment/m-p/670172 |
| Eat App | En línea, nombre, teléfono y correo | https://restaurant.eatapp.co/knowledge/creating-reservations |
| Oracle Simphony | Teléfono y correo opcionales | https://docs.oracle.com/en/industries/food-beverage/simphony/19.7/sipou/t_reservations_add.htm |
| Toast Tables | En la espera, nombre y teléfono opcionales | https://support.toasttab.com/en/article/Using-Toast-Tables-Waitlist |

**Gana:** reserva con nombre y teléfono (configurable), correo opcional; la espera, sin obligatorios.

### Duda 8 — ¿Las reglas de la reserva en línea atan al personal?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Toast Tables | El tope es duro solo en línea; el host recibe un aviso | https://support.toasttab.com/en/article/Getting-Started-Toast-Waitlist |
| Resy | Las reservas de la casa pueden superar el ritmo | https://helpdesk.resy.com/en_us/how-to-setup-flexible-seating-to-maximize-covers-BkL3bvQLO |
| ResDiary | Supervisor y gerente se saltan el límite | https://help-resdiary.theaccessgroup.com/en/articles/12082778-limit-your-covers-or-bookings-per-time-slot |
| Zenchef | Antelación y cierre previo son de la reserva en línea | https://help.zenchef.com/hc/en-gb/articles/12503790929821-How-to-close-the-booking-availability-as-the-shift-approaches |
| HostMe | El host supera el límite con aviso | https://help.hostmeapp.com/en/articles/4473275-understand-cover-pacing |
| OpenTable | El personal puede sobrevender con aviso | https://support.opentable.com/s/article/Resolving-table-conflicts-using-timeline-in-GuestCenter?language=en_US |
| Eat App | Sobrevender y saltar bloqueos, por tipo de usuario | https://restaurant.eatapp.co/knowledge/setting-up-permissions-and-preferences |
| TableCheck | Nadie reserva una hora pasada: es un walk-in | https://support-restaurants.tablecheck.com/hc/en-us/articles/900000845246-Creating-a-Walk-In |

**Gana:** las reglas en línea solo atan a la reserva en línea; el personal las pasa con un aviso
visible; nunca una hora pasada.

### Duda 9 — ¿La liberación de las pendientes alcanza a las de días anteriores?

Hecha el 2026-11-06 (hub#878). Ninguna ayuda pública dice qué pasa con la pendiente de ayer en concreto;
lo que dicen es cómo caduca una pendiente. La de TheFork Manager y la de Toast Tables no documentan una
liberación automática.

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| resOS | Cancela sola la que no se reconfirma en un plazo; la cancelada sigue a la vista | https://resos.com/feature/booking-confirmation/ |
| Resy | El local cancela la que no se confirma antes de una hora fijada desde la reserva | https://resy.com/cities/new-york-ny/venues/lartusi-ny |
| SevenRooms | Libera el hueco cuando el cliente no responde en un plazo (guía de terceros; la ayuda es privada) | https://theprimeads.com/sevenrooms-restaurant-guide/ |
| VikRestaurants | Toda pendiente caducada se da por quitada, sin mirar el día | https://extensionsforjoomla.com/help/knowledge-base/vik-restaurants/configuration/restaurant/reservations-are-not-removed-automatically |
| Mangomint | La cita no completada a tiempo se cancela sola y sale del calendario a las 24 h | https://www.mangomint.com/learn/what-happens-after-an-express-booking-link-is-sent |
| BMI Leisure | La reserva incompleta se borra pasado el tiempo que se configura | https://devblog.bmileisure.com/support/support-booking/pending-reservation-cancellation/amp/ |
| Airbnb | La solicitud sin respuesta caduca a las 24 horas | https://www.airbnb.com/help/article/315 |
| Square Appointments | La solicitud sigue pendiente hasta que se acepta o se rechaza; no caduca sola | https://squareup.com/help/us/en/article/8444-accept-or-decline-appointments |
| Tablein | La pendiente sigue así hasta que el local la acepta o la rechaza | https://help.tablein.com/reservation-confirmation |

**Gana:** una pendiente caduca por el tiempo, no por el día en que cae: siete de nueve la cancelan o la
liberan al vencer su plazo y ninguna deja fuera las de días anteriores; Square y Tablein no liberan
ninguna sola.
**Por qué no «solo las de hoy»:** la reserva de las 23:55 vence pasada la medianoche y se quedaría
Pendiente para siempre, igual que cualquiera que dejara una noche sin pasada; ningún producto lo hace.
