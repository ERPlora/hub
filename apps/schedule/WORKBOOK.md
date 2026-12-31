# Workbook — Horarios (app)
Prefijo: SCHEDULE
Alcance MVP: peluquería y restaurante (la agenda de Citas lo lee para no reservar con el negocio cerrado)
Estado de la app: completa (2026-10-22)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `schedule`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor
> y páginas).

## Para qué sirve y para quién

Horarios dice cuándo está abierto tu negocio: el horario de cada día de la semana, los festivos y los días con otro
horario, y unas fechas seguidas con otro horario o cerradas, como las vacaciones. Citas y Reservas lo leen para no dar
hora ni mesa con el negocio cerrado. Es el horario del local; el de cada profesional se lleva en Personal.

### En detalle

Horarios dice **cuándo está abierto el negocio**:

- la **semana habitual**: por cada día, cerrado, abierto 24 horas o uno o varios tramos (turno partido,
  o un tramo que pasa de medianoche, como 22:00–02:00);
- los **días especiales**: un festivo cerrado o un día con otro horario, que puede repetirse cada año
  (Navidad);
- los **cambios temporales**: unas fechas seguidas con otro horario o cerradas (vacaciones, horario de
  verano, obras).

Es el horario **del negocio**. No es el turno de cada profesional ni sus ausencias (eso es de
**Personal**), ni las horas que se pueden reservar (eso lo decide **Citas** cruzando las dos cosas).

### Quién la usa y qué hace cada uno

- El **propietario**, el **administrador** y el **responsable** fijan la semana, añaden, corrigen y borran
  días especiales y cambios temporales, y cambian los ajustes.
- El **empleado** no abre Horarios (por su dirección, «Sin acceso» (BASE-F118)); las citas y las reservas siguen su horario.

Citas lo lee para ofrecer horas libres y rechazar una cita con el negocio cerrado (también las que llegan por
Reservas online); Reservas, para no dar mesa con el negocio cerrado; el asistente contesta con él «¿estáis
abiertos el sábado a las seis?».

## Referencia adoptada

**Qué es de Horarios y qué de Personal** (skill `market-decision`, 2026-10-14). Todos los productos de
la tabla guardan dos cosas distintas: el horario del local (lo que ve el cliente y lo que cierra el
negocio un festivo) y el turno de cada profesional (cuándo se le puede reservar). La agenda reserva
dentro del turno del profesional y, con el local cerrado (festivo, vacaciones), no ofrece nada.

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Fresha | Horario de apertura del local aparte de los turnos del equipo; se reserva dentro del turno; al cambiar el horario se ofrece llevarlo a los turnos | https://www.fresha.com/help-center/knowledge-base/workspace-settings/588-update-your-business-opening-hours · https://www.fresha.com/help-center/knowledge-base/calendar/252-schedule-and-update-team-shifts |
| Square Appointments | «Business hours» del local y «Staff hours» por persona, independientes; se reserva por las del profesional | https://community.squareup.com/t5/Payments-Troubleshooting/How-can-I-adjust-my-Square-Appointments-open-hours/m-p/144439 |
| Vagaro | Horario del negocio fijo en el perfil, aparte del horario de cada empleado | https://www.vagaro.com/pro/updates/business-hours |
| Google Business Profile | Horario semanal con varios tramos por día, «abierto 24 horas» y horario especial por fecha (festivos, cierres) | https://support.google.com/business/answer/6303076?hl=en |
| Odoo | Horario de trabajo de la empresa con sus festivos («Public holidays») que heredan los empleados; cada empleado, su horario | https://www.odoo.com/documentation/19.0/applications/hr/time_off/public_holidays.html |
| Business Central | Calendario base con días no laborables, también recurrentes cada año, asignado a la empresa o al almacén | https://learn.microsoft.com/bg-bg/dynamics365/business-central/across-how-to-assign-base-calendars |
| Toast | Horario del restaurante y sus servicios (desayuno, comida, cena) por días de la semana, sin huecos ni solapes | https://support.toasttab.com/article/Setup-Restaurant-Hours-and-Services |
| Shopify | No tiene horario de tienda en el TPV; el foro se queja de que la recogida en tienda ignora el cierre del fin de semana | https://community.shopify.com/t/feedback-bug-pickup-from-store-availability-does-not-account-for-store-hours-or-weekend-closures/553038 |

**Gana:** dos horarios en dos apps. Horarios guarda el del negocio (semana, días especiales, cambios
temporales); Personal, el de cada profesional y sus ausencias. Citas reserva solo si la cita cabe
**entera** en un tramo abierto del negocio **y** en la disponibilidad del profesional. Es lo que hacen
todos los de salón y los ERP, y el caso de Shopify enseña lo que pasa si falta el horario del local.
**Por qué las demás no:** que el horario del negocio sea la unión de los turnos (una opción de Vagaro)
deja sin forma de cerrar un festivo; meter el turno del profesional en Horarios duplica lo que Personal
ya hace.

Por eso, de lo que el encargo pedía mirar, **todo lo «por persona» queda cubierto por Personal**:
horario semanal de cada profesional (STAFF-F13 a F15), sus ausencias (STAFF-F17 a F20, F24) y su
disponibilidad (`staff.availability.for_member`, STAFF-F16). Horarios no conoce a nadie
del equipo y no depende de Personal.

Se adopta del mercado:

- **Google Business Profile**: varios tramos por día, «abierto 24 horas» como 00:00–00:00 y horario
  especial por fecha.
- **Square, Fresha y Google Business Profile**: siete filas fijas; un día se edita, nunca se «añade».
- **Odoo, Google Calendar, Microsoft Bookings, Business Central y Lightspeed Reservations**: la semana
  por defecto, de lunes a viernes de 09:00 a 18:00 sin pausa y el fin de semana cerrado.
- Sin regla para un día, el negocio **no** se da por abierto (código `no_hours`).

Y se decide aquí (mismo contraste):

- **Un tramo pertenece al día en que abre** (Google Business Profile): un 22:00–02:00 del sábado sigue
  abierto el domingo a la 01:00, venga de la semana, de un día especial o de un cambio temporal, aunque
  el domingo sea un día cerrado.
- **Un día especial y un cambio temporal se corrigen** (Google, Fresha, Square los editan).

## Antes de empezar

1. Activa **Horarios** (viene con la peluquería y el restaurante). Ya tiene una semana por defecto
   (SCHEDULE-F12): de lunes a viernes de 09:00 a 18:00, sábado y domingo cerrados.
2. La zona horaria del negocio es la del Hub (SCHEDULE-F09): con ese reloj se lee todo el horario.
3. En **Horarios → Horario**, pulsa **Sí, este es mi horario** si la semana por defecto es la tuya
   (SCHEDULE-F03), o edita los días que cambian (SCHEDULE-F02). Hasta que lo hagas, el Inicio te lo
   recuerda con «Confirma tu horario».
4. En **Días especiales**, añade los festivos y cierres (SCHEDULE-F04) y, para varios días seguidos, un
   cambio temporal (SCHEDULE-F05).
5. Si quieres que la semana empiece en domingo, cámbialo en **Ajustes** (SCHEDULE-F08).

## Pantallas

Horarios se abre desde el menú **Horarios** y tiene tres pestañas: **Horario**, **Días especiales** y
**Ajustes**. Lo que una persona no puede hacer no aparece, y la app lo rechaza aunque lo intente por la
API o por el asistente.

### Horario
Aquí está tu semana: una fila por día con su horario (por ejemplo «10:00–14:00 · 17:00–20:00», «Abierto 24 horas» o
«Cerrado») y si ese día abres. Toca un día para cambiarlo: ciérralo, ábrelo las 24 horas o ponle uno o varios tramos,
como un turno partido o un tramo que pasa de medianoche. Mientras la semana sea la que pusimos por defecto, un aviso
amarillo te pide que la compruebes y la confirmes con «Sí, este es mi horario».

#### Detalle
Tabla de **siete filas fijas**, una por día de la semana, con las columnas **Día**, **Horario** y
**Estado**; no hay botón de añadir: un día se edita. **Horario** dice, por ejemplo, «10:00–14:00 ·
17:00–20:00», «Abierto 24 horas», «Cerrado» o «Sin definir»; **Estado** dice «Abierto», «Cerrado» o «—»
(sin definir); encima, **Columnas**. Las horas salen en el reloj del
idioma (24 horas en español, AM/PM en inglés). La acción
de fila **Editar** (o tocar la fila) abre «Editar horario — {día}» con: **Día**, **Cerrado**, **Abierto
24 horas**, una línea por tramo (**Abre**, **Cierra** y **Quitar tramo**), **+ Añadir tramo**, la pista
«Jornada partida: una línea por tramo (10:00–14:00 y 17:00–20:00). Un cierre anterior a la apertura pasa
de medianoche (22:00–02:00).» y **Guardar día**. Mientras nadie haya guardado ni confirmado la semana,
encima de la tabla sale el aviso amarillo «Este es un horario por defecto que hemos puesto por ti.
Comprueba que coincide con el de tu negocio: las reservas fuera de tu horario se rechazan.» con el botón **Sí,
este es mi horario** (el botón, solo para quien puede cambiar el horario). En
el móvil es la misma tabla, con el día y su estado; **Horario** se ve al abrir la fila con su flecha.
Un día se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono lo
cierra y deja la lista como estaba.

### Días especiales
Aquí van las excepciones a tu semana, en dos pestañas. En **Días especiales** apuntas un día suelto, cerrado o con
otro horario, como un festivo, que puede repetirse cada año, como Navidad. En **Cambios temporales** apuntas unas
fechas seguidas con otro horario o cerradas, como las vacaciones o el horario de verano. Un día especial manda sobre
un cambio temporal, y los dos sobre la semana. Toca una fila para corregirla, o pulsa **Eliminar** en ella para
borrarla.

#### Detalle
Encima de la tabla, las pestañas **Días especiales** (la que se abre) y **Cambios temporales**, con una sola tabla
cada una, que llena la pantalla. Un enlace o una recarga abren la misma pestaña, y al cambiar de pestaña la tabla
que se deja olvida su búsqueda, sus filtros y su página.

- **Días especiales**: columnas **Fecha**, **Nombre**, **Estado** («Cerrado» o sus horas, tramo a tramo) y
  **Anual** («Sí»/«No»); buscador «Buscar día especial…», el embudo «Filtros de días especiales» con fecha
  (desde–hasta), nombre, estado y anual, orden por columna y 50 por página. En el móvil enseña la fecha y el
  nombre; lo demás se ve al abrir la fila con su flecha. **+** abre **Nuevo día especial**: **Fecha**, **Nombre**
  («Nombre (p. ej. Navidad)»), **Estado** («Cerrado» o «Abierto (con horario)»; empieza en Cerrado), el mismo
  editor de tramos, **Se repite cada año**, **Notas** y **Añadir día**. Acciones de fila: **Editar** (o tocar la
  fila; el mismo formulario, «Editar · {nombre}», con **Guardar**) y **Eliminar**.
- **Cambios temporales**: columnas **Desde**, **Hasta**, **Motivo** y **Estado**; buscador «Buscar cambio
  temporal…», el embudo «Filtros de cambios temporales» con fechas, motivo y estado, orden por columna y 50 por
  página. En el móvil enseña la fecha de inicio y el motivo; lo demás se ve al abrir la fila con su flecha. **+**
  abre **Nuevo cambio temporal**: **Desde**, **Hasta**, **Motivo**, **Estado**, el editor de tramos y **Añadir
  cambio temporal**. Acciones de fila: **Editar** (o tocar la fila; «Editar · {motivo}», con **Guardar**) y
  **Eliminar**.
- Eliminar pide confirmar: «Eliminar» · «Se eliminará «{nombre}». No se puede deshacer.» con
  **Cancelar** y **Eliminar**.

Un día especial y un cambio temporal se abren en una ventana sobre su tabla, con su propia dirección, que guarda
también la pestaña: al recargar o al abrir su enlace, también en otra pestaña del navegador, vuelven abiertos, y en el
teléfono ocupan toda la pantalla. Arriba, junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y
avisa «Enlace copiado». El atrás del navegador o del teléfono cierra la ventana y deja la tabla como estaba.

### Ajustes
Aquí eliges si la semana empieza en lunes o en domingo, que solo cambia el orden de los días en Horario. Arriba ves la
zona horaria del negocio, la del Hub, con la que se lee todo el horario. A quien no puede cambiar los
ajustes, su dirección le dice «Sin acceso».

#### Detalle
Arriba, solo lectura, **Zona horaria del negocio** con el nombre con que se elige en erplora.com (por ejemplo,
«Madrid (hora de Europa central)») y la nota
«Es la del Hub y el único reloj con el que se lee el horario.». Debajo, **Semana empieza** (Lunes o
Domingo) y **Guardar**, que confirma con «Guardado». A quien no puede cambiar los ajustes,
su dirección le dice «Sin acceso».

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado; la semana no se pinta hasta tener también los ajustes (si no, se ordenaría mal). |
| Vacío | «Sin días especiales.» o «Sin cambios temporales.»; con búsqueda o filtro, «Sin resultados». La semana siempre tiene siete filas. |
| Error | El aviso de la tabla con «Reintentar», que dice cuál no cargó («No se ha podido cargar el horario.», «No se han podido cargar los días especiales.», «No se han podido cargar los cambios temporales.» o «No se han podido cargar los ajustes.») y después la causa. Un rechazo de un formulario sale dentro del formulario, sin perder lo tecleado, y cada campo rechazado (fecha, nombre, motivo, notas) dice su motivo debajo y lo pierde en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888); el de eliminar o confirmar la semana, en un aviso que flota y se va solo, sin mover la tabla; el de guardar los ajustes, bajo **Semana empieza** o, si no nombra el campo, encima de **Guardar**. Con los ajustes sin leer no se enseña **Semana empieza**, para no guardar un valor que no se ha leído. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En «Editar horario» de un día, «Nuevo día especial», «Nuevo cambio temporal» y su corrección («Editar · …»), el
botón atrás del móvil pregunta «¿Descartar los cambios?» cuando hay algo escrito o elegido sin guardar: «Seguir
editando» conserva lo tecleado y «Descartar cambios» cierra la ventana sin guardarlo. Con la ventana como se abrió,
atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| SCHEDULE-F01 | Ver el horario de la semana | hecho (servidor y pantalla) |
| SCHEDULE-F02 | Fijar el horario de un día | hecho (servidor y pantalla) |
| SCHEDULE-F03 | Confirmar la semana por defecto | hecho (servidor y pantalla) |
| SCHEDULE-F04 | Añadir un día especial | hecho (servidor y pantalla) |
| SCHEDULE-F05 | Añadir un cambio temporal | hecho (servidor y pantalla) |
| SCHEDULE-F06 | Borrar un día especial o un cambio temporal | hecho (servidor y pantalla) |
| SCHEDULE-F07 | Cargar varios días especiales de golpe | hecho (asistente y API) |
| SCHEDULE-F08 | Elegir con qué día empieza la semana | hecho (servidor y pantalla) |
| SCHEDULE-F09 | Ver la zona horaria con la que se lee el horario | hecho (servidor y pantalla) |
| SCHEDULE-F10 | Preguntar si el negocio está abierto en un momento | hecho (asistente y API) |
| SCHEDULE-F11 | Dar el horario de unos días a Citas | hecho (lo leen Citas y Reservas) |
| SCHEDULE-F12 | Partir de una semana por defecto al activar | hecho (al crear las tablas) |
| SCHEDULE-F13 | Corregir un día especial o un cambio temporal | hecho (servidor y pantalla) |
| SCHEDULE-F14 | Fijar el horario de varios días a la vez | hecho (asistente y API) |

### SCHEDULE-F01 Ver el horario de la semana
Estado: hecho (servidor y pantalla)
Actor: todos
Pantalla: Horario
Pasos:
1. Abre **Horarios**; la pestaña **Horario** muestra los siete días.
2. Lee de cada día sus tramos, «Abierto 24 horas», «Cerrado» o «Sin definir».
3. Si la semana empieza en domingo (lo eliges en **Ajustes**), la tabla abre por el domingo; solo cambia el orden.
Entra: la semana del negocio y el ajuste «Semana empieza».
Sale: nada; solo lectura.
Si falla: la tabla dice «No se ha podido cargar el horario.» con **Reintentar**; hasta tener la semana y
los ajustes no se pinta ni una fila, para no enseñar siete «Sin definir» que parecerían un negocio sin
horario.
Implicados: ninguno

### SCHEDULE-F02 Fijar el horario de un día
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Horario
Pasos:
1. En **Horario**, pulsa **Editar** en el día (o toca la fila): se abre «Editar horario — Lunes» (con el día que
   tocaste). El selector **Día** cambia de día sin cerrar y se lleva lo que hay en la ventana, que se guarda en el día
   elegido (así se copia el horario de un día a otro). Esa ventana tiene su propia dirección, que pasa al día elegido
   sin añadir un paso al atrás: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la
   cierra. Cerrarla sin guardar pregunta «¿Descartar los cambios?» solo si guardar cambiaría el horario de ese día.
2. Elige una de tres cosas: **Cerrado**; **Abierto 24 horas**; o una línea por tramo con su apertura y
   su cierre (10:00–14:00 y 17:00–20:00 para un turno partido; 22:00–02:00 pasa de medianoche).
3. Pulsa **Guardar día**: el formulario se cierra y la fila enseña el resumen nuevo.
Entra: el día (lunes a domingo; el asistente también entiende «el lunes») y sus tramos, hasta 12. El
orden da igual: se guardan ordenados. 00:00–00:00 es «abierto 24 horas»; cualquier otro tramo con la
misma apertura y cierre no vale.
Sale: los tramos del día, que **sustituyen** a los anteriores (no se acumulan), y el aviso
`schedule.week.updated`. La semana queda confirmada (SCHEDULE-F03): quien guarda un día ya la ha visto.
Si falla: debajo de los tramos y sin guardar nada: «Un día abierto necesita al menos un tramo horario.»,
«Un tramo no puede empezar y acabar a la misma hora; 00:00–00:00 es abierto 24 horas.», «Dos tramos se
solapan (o uno cruza la medianoche sobre otro); ajusta las horas para que no se pisen.», «Como mucho 12
tramos por día.». El motivo se quita en cuanto se cambia una hora de los tramos o se añade o se quita una
línea, sin volver a pulsar «Guardar día», y vuelve si el siguiente intento también se rechaza. Una línea a
medias no se envía: «Indica la hora de apertura y cierre, o márcalo como cerrado».
A quien no puede cambiar el horario, su dirección le dice «Sin acceso», también desde un enlace.
Implicados: Citas y Reservas (leen el horario en la reserva siguiente)

### SCHEDULE-F03 Confirmar la semana por defecto
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Inicio, Horario
Pasos:
1. En el **Inicio**, mientras la semana sea la de por defecto, «Termina de configurar tu negocio» trae
   «Confirma tu horario» («Revisa que el horario de la semana es el de tu negocio: si lo es, confírmalo
   de un toque; si no, edita los días que cambien: las reservas fuera de tu horario se rechazan.»),
   «Recomendado», a quien puede cambiar el horario. «Configurar» lleva a **Horario**.
2. Con el aviso amarillo «Este es un horario por defecto…» a la vista, comprueba que los días son los de
   tu negocio.
3. Pulsa **Sí, este es mi horario**; el botón se desactiva mientras trabaja.
4. El aviso desaparece.
Entra: la semana que ya está guardada; no se manda ninguna hora, así que nadie confirma un horario que no
se le ha enseñado.
Sale: la semana marcada como confirmada, sin cambiar ni una hora, y un aviso `schedule.week.updated`. Desde
entonces la semana rige también las reservas de mesa (SCHEDULE-F12). Confirmar dos veces no cambia nada ni
avisa. «Confirma tu horario» queda «Hecho» en el Inicio sin recargar; también si en vez de confirmar se
guarda un día (SCHEDULE-F02) o varios a la vez (SCHEDULE-F14), aunque sea como cerrado. Cambiar «Semana
empieza», un día especial o un cambio temporal no confirma la semana. El paso hecho sigue en la lista con la misma línea, que no nombra
ningún día ni ninguna hora: el asistente dice que está hecho y, si se le pregunta qué horario hay, lo lee
en Horarios (SCHEDULE-F01), nunca del paso (BASE-F12).
Si falla: en un aviso que flota: «No hay horario semanal que confirmar.» si no hay ningún día guardado (no se llega
desde la pantalla: el aviso solo sale cuando hay semana).
Implicados: BASE-F01, BASE-F12

### SCHEDULE-F04 Añadir un día especial
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Días especiales
Pasos:
1. En **Días especiales**, pulsa **+** (Nuevo día especial).
2. Elige la **Fecha** en el calendario y escribe el **Nombre** (los dos obligatorios).
3. Deja **Cerrado** (lo que viene) o elige «Abierto (con horario)» y elige las horas de uno o más tramos,
   igual que al editar un día en **Horario**.
4. Marca **Se repite cada año** si cae el mismo día y mes todos los años (Navidad); si quieres, **Notas**.
5. Pulsa **Añadir día**: el formulario se cierra y el día aparece en la lista.
Entra: fecha (real: el 31 de febrero no vale), nombre (hasta 200), cerrado o tramos, anual y notas (hasta
1000). Por el asistente, la tarjeta dice en su línea el nombre, la fecha y sus horas, o que cierra («Crear en
Horarios: Nochebuena · Fecha: 24 dic 2027 · Tramos horarios: 10:00 · 14:00»; cerrado, «Cerrado: Sí»): unos tramos
de un día que queda cerrado no se guardan, y la tarjeta no los dice.
Sale: el día especial (`schedule.special_day.created`). Gana a todo lo demás ese día (SCHEDULE-F10,
F11). Un día anual vale **todos los años**, también los anteriores a su fecha; el del 29 de febrero solo
existe los años bisiestos.
Si falla: «Ya existe un día especial en esa fecha.» bajo la fecha (también si dos personas la crean a la vez);
unos tramos que no valen, con los mismos motivos que al editar un día en **Horario**; un nombre vacío o de solo
espacios, bajo el nombre. Una fecha que tuvo un día especial borrado se puede volver a usar.
Implicados: Citas, Reservas

### SCHEDULE-F05 Añadir un cambio temporal
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Días especiales
Pasos:
1. En la pestaña **Cambios temporales**, pulsa **+** (Nuevo cambio temporal).
2. Elige **Desde** y **Hasta** en el calendario y escribe el **Motivo** (los tres obligatorios).
3. Deja **Cerrado** (vacaciones del negocio) o elige «Abierto (con horario)» y elige las horas de los
   tramos que valen esas fechas (horario de verano).
4. Pulsa **Añadir cambio temporal**.
Entra: las dos fechas (ambas incluidas), el motivo (hasta 200) y cerrado o tramos: el cambio vale todos
los días del rango con las mismas horas. Por el asistente, la tarjeta dice en su línea el motivo, sus fechas
juntas y sus horas, o que cierra («Crear en Horarios: Horario de verano · Cuándo: 1 jul – 31 ago 2027 · Tramos
horarios: 8:00 · 15:00»).
Sale: el cambio temporal (`schedule.override.created`). Gana a la semana, pero pierde contra un día
especial de esa fecha (no se avisa de que lo pisa: la precedencia lo resuelve).
Si falla: «La fecha de fin no puede ser anterior a la de inicio.» bajo Hasta; «Esas fechas se solapan con
el cambio temporal «Vacaciones» (01/08/2026 – 15/08/2026).» bajo Desde: dos cambios no cubren el mismo día,
para que la respuesta no dependa de cuál se lea primero; unos tramos que no valen, con los mismos motivos que
al editar un día en **Horario**. Los dos motivos de las fechas se quitan en cuanto se corrige Desde o Hasta.
Implicados: Citas, Reservas

### SCHEDULE-F06 Borrar un día especial o un cambio temporal
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Días especiales
Pasos:
1. En la fila, pulsa **Eliminar**.
2. En «Se eliminará «Navidad». No se puede deshacer.» (con su nombre) pulsa **Eliminar** (o **Cancelar**).
3. La fila desaparece; vuelve a regir la semana (o el cambio temporal) en esas fechas.
Entra: el día especial (por id, por su nombre o por su fecha; uno anual responde por su día y mes de
cualquier año) o el cambio temporal (por id, por su motivo o por una fecha que cubra). El asistente: «borra
el festivo de Navidad».
Sale: la fila y sus tramos borrados en la misma operación (`schedule.special_day.deleted`,
`schedule.override.deleted`). Su fecha queda libre.
Si falla: si otra persona ya lo borró, «Ese día especial no existe en este negocio.» o «Ese cambio temporal no
existe en este negocio.», sin borrar nada más. Si se lo pides al asistente con un nombre o una fecha que valen para
varios, no sale la tarjeta: te dice cuáles son y te pide que elijas uno; con uno que no vale para ninguno, te dice que no
existe; si no dices cuál, te pregunta su nombre o su fecha.
Implicados: Citas, Reservas

### SCHEDULE-F07 Cargar varios días especiales de golpe
Estado: hecho (asistente y API)
Actor: asistente, API
Pantalla: asistente
Pasos:
1. Pide al asistente que cargue una lista de festivos con su fecha y su nombre (hasta 366).
2. Cada uno es cerrado salvo que diga `is_closed: false` con sus tramos; puede marcarse anual.
3. La respuesta dice qué días se crearon y cuáles no, con su motivo.
Entra: la lista. Cada día lleva fecha y nombre y, si abre, sus tramos con las reglas de SCHEDULE-F02.
Sale: un día especial y un aviso `schedule.special_day.created` por cada día válido (ninguno si no entra
ninguno).
Si falla: un día con la fecha ya ocupada o repetida dentro de la lista (`already_exists`), o abierto sin
tramos o con tramos que no valen (`invalid_hours`), se salta con su motivo y los demás entran. Una lista
vacía, de más de 366 días, o con un día sin fecha real o sin nombre, se rechaza entera (422) antes de
crear nada.
Implicados: ninguno

### SCHEDULE-F08 Elegir con qué día empieza la semana
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Ajustes
Pasos:
1. En **Ajustes**, elige en **Semana empieza** Lunes o Domingo.
2. Pulsa **Guardar**, que se enciende al cambiar algo. Si se elige otro día mientras se guarda, se queda elegido, sin
   guardar hasta el siguiente **Guardar**.
3. La tabla de **Horario** abre por el día elegido.
4. Pedido al asistente, su tarjeta dice el día por su nombre («La semana empieza: Lunes»), nunca su número.
Entra: el día de inicio (la pantalla ofrece lunes o domingo; el servidor acepta de 1, lunes, a 7,
domingo, y la tabla gira con cualquiera).
Sale: el ajuste (`schedule.settings.updated`, solo si cambia). Solo mueve el orden de las filas: no
cambia ninguna hora ni lo que contesta SCHEDULE-F10.
Si falla: si no se puede guardar, el motivo sale debajo del campo y no cambia nada.
Implicados: ninguno

### SCHEDULE-F09 Ver la zona horaria con la que se lee el horario
Estado: hecho (servidor y pantalla)
Actor: todos
Pantalla: Ajustes
Pasos:
1. Abre **Ajustes**; arriba aparece «Zona horaria del negocio» con el nombre con que se elige en erplora.com
   («Madrid (hora de Europa central)»).
2. Lee la nota «Es la del Hub y el único reloj con el que se lee el horario.»: con ese reloj se leen la
   semana, los días especiales, los cambios temporales y lo que contesta el asistente si le preguntas si el
   negocio está abierto.
Entra: la zona del Hub.
Sale: nada; solo lectura. Horarios no guarda zona propia: las horas son de pared (las 10:00 son las 10:00
antes y después del cambio de hora, sin tocar nada).
Si falla: nada que fallar; la zona siempre la da el servidor.
Implicados: ninguno

### SCHEDULE-F10 Preguntar si el negocio está abierto en un momento
Estado: hecho (asistente y API)
Actor: asistente, API
Pantalla: ninguna
Pasos:
1. Se pregunta por un momento: con zona (`2026-08-18T08:00:00Z`) se pasa al reloj del negocio; sin zona
   (`2026-08-18T10:00`, «mañana a las diez» que el asistente escribe así) se lee tal cual; sin nada,
   contesta para ahora.
2. Contesta: abierto o cerrado, la regla que decidió, la zona usada, el día y la hora locales y un código
   estable del motivo.
Entra: solo el momento; el horario lo lee el servidor de este negocio, nunca lo manda quien pregunta.
Sale: nada guardado. `is_open`, `code` (`exception_closed`, `exception_hours`, `open_interval`,
`closed_today`, `overnight_open`, `outside_hours` o `no_hours`), `source` (`special_day`, `override`,
`weekly` o `none`), `rule_id`, todos los tramos de ese día según la regla que decidió, no solo el que está
en marcha (un día de 13:00–16:30 y 20:00–23:30 cierra a las 23:30; con `overnight_open`, el tramo de la
víspera que sigue abierto), `timezone`, `today`, `current_time` y, si lo hay, `reason` (el nombre del día
especial o el motivo del cambio que ganó). Orden: día especial de la
fecha exacta, día especial anual del mismo día y mes, cambio temporal que cubre la fecha, semana, nada.
Se está abierto desde la apertura y se deja de estar justo al cierre (a las 18:00 en punto ya está
cerrado). La madrugada de un tramo que pasó de medianoche la víspera cuenta como abierta
(`overnight_open`), venga de la regla que venga. Un día sin regla contesta `no_hours`: no está abierto.
Si falla: un momento que no es una fecha y hora reales: «Esa fecha y hora no son válidas.»; uno fuera de
1900–2200: «Elige una fecha entre 1900 y 2200.» (los dos, 422 bajo `when`).
Implicados: ONLINE_ORDER-F07, ONLINE_ORDER-F09, ONLINE_ORDER-F14

### SCHEDULE-F11 Dar el horario de unos días a Citas
Estado: hecho (lo leen Citas y Reservas)
Actor: sistema (Citas y Reservas), asistente
Pantalla: ninguna
Pasos:
1. Citas (o Reservas) pide el horario de un rango de días (hasta 366; un solo día vale).
2. Horarios elige para cada día la regla que manda (la misma precedencia que SCHEDULE-F10) y lo
   contesta.
3. Citas reserva solo si la cita cabe **entera** en un tramo abierto (el de ese día o la cola de
   medianoche de la víspera) y en la disponibilidad del profesional que da Personal
   (`staff.availability.for_member`, STAFF-F16).
Entra: las fechas, en días del negocio.
Sale: solo lectura (contrato en «Para quien lo mantiene»). El final de la cita puede coincidir con el
cierre.
Si falla: bajo su campo (422): «La fecha de fin no puede ser anterior a la de inicio.», «Como mucho 366
días de una vez.» o, con una fecha fuera de 1900–2200, «Elige una fecha entre 1900 y 2200.».
Implicados: Citas, Reservas

### SCHEDULE-F12 Partir de una semana por defecto al activar
Estado: hecho (al crear las tablas)
Actor: sistema
Pantalla: ninguna
Pasos:
1. Al crear las tablas de Horarios en un negocio, se planta de lunes a viernes de 09:00 a 18:00 y sábado
   y domingo cerrados.
2. La semana sale como **sin confirmar**: el aviso amarillo de Horario (SCHEDULE-F03).
Entra: nada de la persona; la semana es la del mercado, no la del negocio.
Sale: siete días. Solo una vez: una actualización nunca devuelve días que el negocio cambió. Mientras siga
sin confirmar, la semana rige las citas (también las de Reservas online), pero no las reservas de mesa, que
solo la aplican cuando el negocio la guarda o la confirma; los días especiales y los cambios temporales rigen
siempre.
Si falla: no hay pantalla; si no hubiera semana, Citas vería `no_hours`.
Implicados: ninguno

### SCHEDULE-F13 Corregir un día especial o un cambio temporal
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Días especiales
Pasos:
1. Pulsa la fila (o **Editar**): se abre «Editar · Navidad» (con su nombre, o el motivo de un cambio temporal)
   con lo guardado. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona,
   que la abre tal cual, y el atrás la cierra.
2. Cambia la fecha, el nombre o el motivo, el estado, los tramos, «Se repite cada año» o las notas.
3. Pulsa **Guardar**.
Entra: el día especial o el cambio temporal (por id o por nombre) y lo enviado; lo que no se envía se
queda como estaba, y si se envían los tramos se **sustituyen** todos.
Sale: el día o el cambio corregido (`schedule.special_day.updated`, `schedule.override.updated`).
Guardar sin cambiar nada no avisa.
Si falla: los mismos rechazos que al crearlo (la fecha de otro día especial, el rango de otro cambio) y, si
otra persona lo borró mientras tanto, «Ese día especial no existe en este negocio.» o «Ese cambio temporal no
existe en este negocio.», que dice también el enlace de uno que ya no existe, y deja la lista; a quien no puede
cambiar el horario, su dirección le dice «Sin acceso».
Por el asistente, un nombre o una fecha que valen para varios o para ninguno no sacan la
tarjeta: te dice cuáles encajan, o que no existe, y te pregunta cuál.
Implicados: Citas, Reservas

### SCHEDULE-F14 Fijar el horario de varios días a la vez
Estado: hecho (asistente y API)
Actor: propietario, administrador, responsable, asistente, API
Pantalla: asistente
Pasos:
1. Dile al asistente el horario de varios días, o de la semana entera, en una frase («abrimos de martes a domingo de
   12:00 a 23:30 y cerramos los lunes»).
2. Sale una sola tarjeta para todos esos días, como se repasa la semana en Google Business Profile o en Square: cada
   tanda de días seguidos con el mismo horario va en una línea, con sus días por su nombre y sus horas («Lunes ·
   Cerrado», «Martes – Domingo · 12:00–23:30»); un día abierto 24 horas dice «Abierto 24 horas».
3. Acepta la tarjeta: todos los días se guardan a la vez.
Entra: de uno a siete días, cada uno una sola vez (el asistente también entiende «el lunes»), cada uno con lo mismo
que un día de SCHEDULE-F02: cerrado, abierto 24 horas o sus tramos, hasta 12.
Sale: los tramos de cada día enviado, que **sustituyen** a los anteriores; los días que no se envían se quedan como
estaban. Un aviso `schedule.week.updated` por cada día, como si se guardaran uno a uno, y la semana queda confirmada
(SCHEDULE-F03).
Si falla: no se guarda ningún día. Un día con tramos que no valen se rechaza con los mensajes de SCHEDULE-F02, debajo
de ese día (`days.<n>.intervals`); un día repetido (también «lunes» y «monday»), con «Cada día de la semana solo puede
aparecer una vez.»; una lista vacía o de más de siete días, también se rechaza.
Implicados: SCHEDULE-F02, SCHEDULE-F03, BASE-F97, BASE-F101

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien habla) y
la API, con las mismas reglas y los mismos permisos. Un día de la semana se nombra por su número (0 =
lunes) o por su nombre («lunes», «monday»); un día especial, por su id, su nombre o su fecha; un cambio
temporal, por su id, su motivo o una fecha que cubra. Si un nombre vale para varios, se dice cuáles y se
pide que elija (`schedule.ambiguous_reference`). Antes de corregir o borrar un día especial o un cambio temporal, el
asistente pide confirmar con su tarjeta (BASE-F97), que nombra el registro como lo nombran las pantallas, nunca por su
id: el día especial por su nombre («Día especial: Navidad») y el cambio temporal por su motivo («Cambio temporal: Horario
de verano»). Lo que quien pregunta no puede ver no sale. Dicho con palabras (su nombre, su motivo o una fecha), se busca
como lo buscará la acción y la tarjeta enseña el que encuentra, entero: «Día especial: Navidad» cuando se dijo «el 25 de
diciembre», «Cambio temporal: Horario de verano» cuando se dijo «el de verano». Si lo dicho vale para varios o para
ninguno, no sale ninguna tarjeta: el asistente oye cuáles encajan, o que no existe, y pregunta cuál. El «sí» vale solo
para lo que enseñó la tarjeta: si antes de confirmar otro encaja mejor con lo dicho, no se toca nada y sale la tarjeta
nueva.

### Lo que ofrece: consultas (leen, no cambian nada; todas, salvo las cuatro de la tarjeta del asistente, se pueden seguir en vivo)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| La semana: los siete días en el orden de «Semana empieza», cada uno cerrado, sin definir o con sus tramos, y si está confirmada | ver | F01, F03 | `schedule.week.get` |
| Los días especiales con sus tramos, con búsqueda, filtros, orden y páginas (hasta 100) | ver | F04, F06, F13 | `schedule.special_day.list` |
| Los cambios temporales con sus tramos, con búsqueda, filtros, orden y páginas (hasta 100) | ver | F05, F06, F13 | `schedule.override.list` |
| Los ajustes y la zona horaria del negocio, y si la semana está confirmada (el paso «Confirma tu horario» del Inicio) | ver | F03, F08, F09 | `schedule.settings.get` |
| ¿Está abierto en un momento? | ver | F10 | `schedule.business.is_open` |
| El horario de cada día de un rango | ver | F11 | `schedule.hours.for_range` |
| Un día especial por su id, con sus tramos: lo que lee la tarjeta del asistente para nombrarlo (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver | F06, F13 | `schedule.special_day.get` |
| Un cambio temporal por su id, con sus tramos: lo que lee la tarjeta del asistente para nombrarlo (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver | F06, F13 | `schedule.override.get` |
| El día especial dicho con palabras (su nombre o su fecha) al corregirlo o borrarlo: lo que lee la tarjeta del asistente para nombrarlo y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | cambiar el horario o borrar | F06, F13 | `schedule.special_day.find` |
| El cambio temporal dicho con palabras (su motivo o una fecha que cubra), igual | cambiar el horario o borrar | F06, F13 | `schedule.override.find` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Fija los tramos de un día de la semana | cambiar el horario | F02 | `schedule.week.set_day` |
| Fija los tramos de varios días de la semana a la vez | cambiar el horario | F14 | `schedule.week.set_days` |
| Confirma la semana guardada | cambiar el horario | F03 | `schedule.week.confirm` |
| Crea un día especial | añadir | F04 | `schedule.special_day.create` |
| Crea hasta 366 días especiales de golpe | añadir | F07 | `schedule.special_day.bulk_create` |
| Corrige un día especial | cambiar el horario | F13 | `schedule.special_day.update` |
| Borra un día especial | borrar | F06 | `schedule.special_day.delete` |
| Crea un cambio temporal | añadir | F05 | `schedule.override.create` |
| Corrige un cambio temporal | cambiar el horario | F13 | `schedule.override.update` |
| Borra un cambio temporal | borrar | F06 | `schedule.override.delete` |
| Guarda los ajustes (solo lo enviado) | ajustes | F08 | `schedule.settings.update` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Semana cambiada | Guardar un día (uno por día al guardar varios a la vez); confirmar la semana | El día (`weekday`) o nada al confirmar | `schedule.week.updated` |
| Día especial nuevo | Crearlo (uno por día en la carga de golpe) | Cuál (`id`) y su fecha | `schedule.special_day.created` |
| Día especial corregido | Corregirlo con algún cambio | Cuál (`id`) y su fecha | `schedule.special_day.updated` |
| Día especial borrado | Borrarlo | Cuál (`id`) | `schedule.special_day.deleted` |
| Cambio temporal nuevo | Crearlo | Cuál (`id`) y sus fechas | `schedule.override.created` |
| Cambio temporal corregido | Corregirlo con algún cambio | Cuál (`id`) y sus fechas | `schedule.override.updated` |
| Cambio temporal borrado | Borrarlo | Cuál (`id`) | `schedule.override.deleted` |
| Ajustes cambiados | Guardarlos con algún cambio | Nada | `schedule.settings.updated` |

Los avisos no llevan el nombre de un día especial ni el motivo de un cambio: son texto libre donde el
negocio puede escribir nombres de personas.

### A qué reacciona y lo que necesita de otras apps
Nada: Horarios no depende de ninguna app (`requires = []`) ni escucha avisos. De la plataforma usa la
zona horaria del negocio.

Quién la usa: **Citas** (la agenda y cada cita, también las de Reservas online) y **Reservas** (cada
reserva de mesa) leen el horario de un rango de días (SCHEDULE-F11) y se ponen al día con cada aviso de
Horarios. Reservas cuenta siempre con los días especiales y los cambios temporales, pero con la semana
solo cuando el negocio la guarda o la confirma (SCHEDULE-F03): la semana por defecto, sin confirmar, no le
limita. Las dos dicen sus días con la misma forma que da Horarios («martes, 5 de marzo de 2030»). Horarios
no sabe de ellas. La plataforma (el Inicio) lee si la semana está confirmada para el paso «Confirma tu
horario» de «Termina de configurar tu negocio» (SCHEDULE-F03).

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver la semana, los días especiales, los cambios, los ajustes y si está abierto | sí | sí | sí | sí | `schedule.view` |
| Añadir días especiales y cambios temporales | sí | sí | sí | no | `schedule.add` |
| Fijar la semana, confirmarla y corregir días especiales y cambios | sí | sí | sí | no | `schedule.change` |
| Borrar días especiales y cambios temporales | sí | sí | sí | no | `schedule.delete` |
| Cambiar los ajustes | sí | sí | sí | no | `schedule.manage_settings` |

## Para quien lo mantiene

- Anatomía completa de una app: `apps.py`, `models.py`, `engine.py` (las reglas, sin base de datos),
  `schemas/`, `queries/`, `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/` y un
  `tests/test_<fichero>.py` por fichero; las páginas en `frontend/`. `UI-REQUESTS.md` lista lo que se pide
  a `@erplora/ui`.
- Modelos (UUIDv7, sin `hub_id`): `WeekDay` (un día de la semana, lunes = 0, cerrado o no; un día sin
  fila está «sin definir») con sus `WeekDayInterval`; `SpecialDay` (fecha única) con sus
  `SpecialDayInterval`; `Override` (rango de fechas) con sus `OverrideInterval`; `ScheduleSettings` (una
  sola fila: «Semana empieza» y si la semana está confirmada). Un tramo es `open_time`–`close_time` con
  `position`; `close_time` ≤ `open_time` pasa de medianoche y 00:00–00:00 es 24 horas.
- **Borrado de verdad**, no lógico: un día especial borrado libera su fecha (la restricción única cuenta
  solo lo que existe).
- Las reglas viven en `engine.py` (validar y ordenar tramos, precedencia, ¿abierto?, tramos de un día),
  sin ORM: las usan `queries/` y `services/`, y Citas puede llamar a `schedule.hours.for_range`.
- **Dos cambios temporales no se pisan**: las escrituras de cambios temporales bloquean antes la fila de
  ajustes (`select_for_update`), así que dos altas a la vez se esperan y la segunda ve la primera. Un día
  especial repetido lo para la restricción única, traducida al mismo 409.
- **Zona horaria**: `base.business.business_zone()`, el único sitio que la lee (hub#687): la zona del hub en el que se
  trabaja (`base.Hub.timezone`, en la BD de control, la manda el SaaS), o la del despliegue si no tiene una que Python
  conozca. Las horas son de pared; un instante con zona se convierte con `zoneinfo` (cambio de hora incluido).
- **Librerías**: ninguna nueva. La zona y el cambio de hora son `zoneinfo` y `datetime` de la biblioteca
  estándar (Python 3.14 lee RFC 3339 con `datetime.fromisoformat`). No hay calendario de festivos
  precargado, así que `holidays` no hace falta.
- **Contrato para Citas** (`schedule.hours.for_range`, `date_from`, `date_to`, hasta 366 días): por día,
  `date`, `source` (`special_day`, `override`, `weekly` o `none`), `rule_id`, `name` (nombre del día
  especial o motivo del cambio, si lo hay), `is_closed`, `intervals` (los tramos tal como se guardaron,
  `open_time`/`close_time`) y `spans` (los mismos como fecha y hora de pared del negocio, `start` y `end`
  sin zona; `end` es del día siguiente si el tramo pasa de medianoche y 00:00–00:00 va de 00:00 a 00:00
  del día siguiente); y arriba `timezone`. Una cita de `start` a `end` cabe si existe un `span` (de su día
  o de la víspera) con `span.start ≤ start` y `end ≤ span.end`. Citas lo cruza con
  `staff.availability.for_member` (Personal) y decide qué hace con `source = none`. El aviso de cualquier cambio de Horarios
  re-ejecuta la consulta en vivo.
- **Quién llama a qué**: Citas y Reservas (las dos con `schedule` en sus `requires`) importan
  `hours_for_range` de `queries/hours.py` y `day_label` de `queries/outputs.py`, y Reservas también `get_week`, de
  `queries/week.py` (solo obedece la semana
  confirmada); las dos prestan `schedule.view` a quien reserva (`reader`), así que reservar no exige permiso
  en Horarios, y sus consultas vivas se re-ejecutan con los siete avisos de la semana, los días especiales y
  los cambios temporales (`SCHEDULE_EVENTS` de cada una; el de los ajustes no cambia ninguna hora). La agenda de Citas sigue en vivo
  `schedule.hours.for_range`; Reservas online lo lee a través de Citas.
- **`day_label(day, language)`** (hub#169): el día listo para decir en el idioma de quien pide, con el día
  de la semana delante («martes, 5 de marzo de 2030»; `translation.override` + `formats.date_format`).
  Vive aquí porque Citas y Reservas lo necesitan y Horarios es requisito de las dos; no es una operación ni
  tiene ruta.
- **Listas**: `base.ordering.list_order` ordena por la columna y desempata por `id` en la misma dirección (`desc` → `-id`),
  así que la fila tocada no salta y las páginas no repiten ni pierden
  filas.
- **«¿Abierto?» sin `when` depende del reloj**: es «ahora» en el momento de ejecutarse. Seguida en vivo,
  se re-ejecuta con un aviso de Horarios o en la pasada de seguridad de cada 300 s, así que puede llegar
  hasta 5 minutos tarde a una apertura o un cierre. Hoy ninguna pantalla la enseña (la usan el asistente
  y la API, que preguntan una vez). La pantalla que enseñe «abierto ahora» se suscribe con un `when`
  explícito (el minuto actual) y lo cambia cada minuto; nunca la versión sin `when`.
- **Fechas acotadas**: «¿abierto?» y el horario de un rango solo contestan entre 1900 y 2200 (422 «Elige
  una fecha entre 1900 y 2200.»); en los extremos del calendario de Python (año 1, año 9999) un día más
  o una hora de desfase desbordan.
- **La carga de golpe** salta un día con más de 12 tramos (`invalid_hours`) o cuya fecha ocupa otra
  persona a la vez (`already_exists`) y sigue con el resto; solo rechaza entera la lista vacía, de más
  de 366 días, con un día sin fecha real o sin nombre, o con más de 100 tramos en un día.
- Asistente: toda operación declara `ai={"description", "risk"}` (`risk` solo en las acciones; `high` en
  borrar un día especial o un cambio temporal, que no se deshace) y todo campo de entrada lleva
  `description`; las mismas descripciones salen en el OpenAPI. Las dos excepciones son `schedule.special_day.get` y
  `schedule.override.get`, lecturas internas (`ai=INTERNAL`, sin API): el modelo encuentra los días especiales y los
  cambios temporales en sus listas. Cada una de las 16 herramientas dice además sus `asks`, las frases en `en` y `es`
  con que una persona la pide (`live.E020`: Horarios está en `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1096), con palabras
  propias de Horarios (festivo, fiesta local, vacaciones, obras, horario de verano, zona horaria) y sin las de cualquier
  app («día», «hora», «semana» solo donde son la cosa pedida), para no quitar puesto a las herramientas de otras apps.
  Así cerrar por obras, cargar festivos de una vez o corregir un cambio temporal o un día especial desde el chat
  (SCHEDULE-F05, F07 y F13) llegan a su operación y no a los bloqueos de Citas: las frases reales de la QA del asistente
  (`tests/e2e/qa/probes/owner-es-schedule-2026-11-08.json`) quedan entre las 15 herramientas que ofrece el turno y por
  delante de todo `appointment.blocked_time.*`, y una frase propia por herramienta solo llega entre las 10 primeras con
  sus `asks` (`tests/test_assistant_asks.py`).
- La tarjeta de confirmación del asistente (BASE-F97, hub#675) nombra el registro que una escritura señala por su id
  con las marcas `refers` de `schemas/fields.py` (`A_SPECIAL_DAY`, `A_OVERRIDE`, en el `id` de `SpecialDayRefIn` y de
  `OverrideRefIn`), leídas como quien pregunta: el día especial por su `name` con `schedule.special_day.get` y el
  cambio temporal por su `reason` con `schedule.override.get`, como el diálogo «Eliminar» de las pantallas. Ese `id`
  lleva su título («Día especial», «Cambio temporal»), nunca «Registro». Sin persona detrás, sin `schedule.view`, con
  un id de otro negocio o de algo que ya no está, el registro queda fuera, nunca su id
  (`tests/test_assistant_card_records.py`); el trinquete `UNNAMED_REFERENCES` de
  `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca. Horarios no tiene listas cerradas en
  sus escrituras.
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): el `special_day` y el `override` de
  `SpecialDayRefIn` y `OverrideRefIn` llevan la marca que los lee como los buscará la escritura (`A_SPECIAL_DAY_SAID` y
  `A_OVERRIDE_SAID` de `schemas/fields.py`), con las consultas internas `schedule.special_day.find` y
  `schedule.override.find` (`queries/said.py`): la misma `resolve_special_day` y `resolve_override` que corregir y
  borrar, el id primero cuando llega. Corregir y borrar declaran `check` con ellas (`CHECKED` de `tests/test_apps.py`):
  antes de la tarjeta, el turno busca lo dicho, unas palabras que encajan con varios o con ninguno vuelven al modelo
  (`schedule.ambiguous_reference`, `not_found`) y la huella de la tarjeta lleva el id encontrado, así que el «sí» vale
  solo para él (`tests/test_assistant_said_records.py`). Junto al `id`, la tarjeta no lee ni enseña las palabras
  (`unless`). Las dos consultas piden lo que piden esas escrituras, cambiar el horario o borrar, cualquiera de los dos,
  y lo comprueban dentro (`permission=None`, en `OPEN_OPERATIONS` de `tests/test_guardrails_permissions.py`): quien
  corrige o borra sin ver el horario recibe su tarjeta, y sin permiso fijo no salen en el catálogo de Automatizaciones
  (`tests/test_said.py`).
- El admin de Django del Hub tiene **CRUD completo** sobre todos los modelos (PLAN §17), con
  los tramos como líneas de su día; ids y fechas de auditoría, de solo lectura. Una escritura cruda del
  admin no deja aviso.
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD: los datos de `a` no se ven en `b`.
- La semana por defecto la planta la migración `0002_default_week` (con su vuelta atrás, que solo quita
  la semana si sigue sin confirmar).
- **El paso del Inicio**: `ScheduleConfig.setup` declara el `setup`: clave `schedule.hours`, sobre
  `schedule.settings.get`, hecho con `hours_confirmed`, orden 101, sin `required` (nivel «Recomendado»),
  permiso `schedule.change`, ruta `/schedule/hours` y `refresh_on` `schedule.week.updated`, el único aviso de las
  escrituras que ponen la marca (guardar uno o varios días y confirmar). La marca no se quita nunca (no hay operación que
  borre un día de la semana), así que el paso no vuelve a pendiente. Sin paneles ni campana. Pruebas: `tests/test_apps.py` y `tests/test_integration_home.py` (con `base` real y dos hubs).

## Lo que queda fuera

- **La semana de la peluquería** (lunes a viernes 09:30–20:00 con descanso de 14:00 a 16:00, sábado
  09:30–14:00): es de los catálogos de arranque, que no la plantan.
- **Calendario de festivos del país precargado**: cada día especial lo escribe el negocio o el asistente (SCHEDULE-F07).
- **Fechas y horas escritas a mano** (`dd/mm/aaaa`, «2:30 pm», «1430»): se eligen en el calendario y la
  rueda de horas de la app (`DateField` y `TimeField` de `@erplora/ui`), que las enseñan en el idioma del Hub.
- **«Abrir ajustes del hub»** desde Ajustes: el Hub aún no tiene ajustes de zona horaria a los que ir (la
  zona la manda el SaaS al dar de alta el hub; ver «Zona horaria» en «Para quien lo mantiene»).
- **El icono de estrella** de la pestaña **Días especiales**: `ion:star-outline` está registrado en `@erplora/ui`
  (lo usa Servicios), pero la pestaña y el menú siguen con el de calendario hasta que la app lo use
  (`UI-REQUESTS.md`).

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/schedule/hours`, `/schedule/special-days` y `/schedule/settings`; la barra de
  pestañas son las entradas del `navigation` de `apps.py` que la persona puede abrir (`useAppTabs`).
- Horario lee `schedule.week.get` (la semana ya plegada y girada por el servidor) y edita con
  `schedule.week.set_day`; Días especiales, `schedule.special_day.list` y `schedule.override.list` con
  `useLiveList` (ventanas de 100) y `useServerTable`, los de `@erplora/ui/components`; las escrituras, con
  `useCommand`.
- Cada vista enseña una sola tabla con `fill`, que llega hasta la barra de pestañas. Días especiales separa sus dos
  listas con `ViewTabs` de `@erplora/ui` y la pestaña en la dirección (`useViewQuery`, `?view=overrides`), no con
  una entrada más en el menú de la app: cada palabra del menú nombra también la app para el asistente. Cada lista
  es su componente (`SpecialDaysList.vue`, `OverridesList.vue`), con la raíz `.page-fill` y la tabla `fill`;
  la de días especiales guarda su estado en la dirección sin prefijo y la de cambios temporales con el prefijo
  `overrides.` (`route-query`). Las dos comparten lo que hacen con sus filas (permisos, acciones, formulario y
  borrado con pregunta) en `frontend/composables/useRowEditing.ts`.
- Los filtros van en el embudo del `DataTable` (hub#27), y cada lista nombra el suyo (`filters`,
  `filtersActiveOne`, `filtersActiveMany`).
- Un mismo editor de tramos (`frontend/components/IntervalsEditor.vue`) en los tres formularios.
- Las horas se pintan con `Intl` en el reloj del idioma (`frontend/lib/format.ts`); las fechas, en UTC
  para que nunca se muevan un día.

## Lo que NO hace, a propósito

- No guarda turnos de profesionales ni ausencias (Personal) ni decide las horas reservables (Citas).
- No cierra la caja ni impide vender fuera de horario: solo Citas lo lee.
- No avisa a nadie de que el negocio abre o cierra, ni cierra nada solo.
- No tiene zona horaria propia ni duración de hueco: la zona es del Hub y la duración, del servicio.
- No tiene varias plantillas de horario ni horario por sede: un Hub es un negocio.
- No pinta la web pública: la web del negocio (`website`) lleva su propio horario y no lo importa de
  Horarios (su WORKBOOK, «Lo que NO hace, a propósito»), así que hoy el horario se escribe en dos sitios
  (contradicción señalada en `PLAN-HUB.md`).
