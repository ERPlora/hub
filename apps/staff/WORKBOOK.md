# Workbook — Personal (app)
Prefijo: STAFF
Alcance MVP: transversal (lo usa sobre todo la peluquería; el restaurante lee su directorio)
Estado de la app: completa (2026-10-22)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `staff`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Personal es tu equipo: quién trabaja, con qué rol, en qué horario cada semana, cuándo falta y cuánto cobra por hora y
de comisión. El responsable da de alta las fichas, aprueba las ausencias y ve en Comisiones lo que ha ganado cada
profesional; cada empleado ve su ficha, lo que ha ganado él en Comisiones y pide sus ausencias. Citas, Servicios, Control horario, Tareas y el TPV leen de
aquí quién trabaja y quién atiende.

### En detalle

Personal es la **plantilla del negocio como recurso de trabajo**: quién trabaja, qué rol de catálogo
tiene («estilista», «camarero»), en qué horario trabaja cada semana, cuándo falta, cuánto cobra por hora
y qué comisión lleva. Responde a «**quién trabaja y atiende**», no a «quién entra»:

- Las **cuentas de acceso**, su papel de permisos (propietario, administrador, responsable,
  empleado) y el PIN son de la plataforma, no de Personal. Personal no crea cuentas ni da permisos.
- La **ficha** de un profesional puede **colgar** de una cuenta del negocio («Usuario del Hub»), y
  esa unión es opcional en los dos sentidos: un profesional sin cuenta aparece solo en la agenda, y una
  cuenta sin ficha no atiende. Desactivar una cuenta no toca la ficha.
- El **rol de Personal** es una etiqueta de catálogo y **no concede permisos**: los da el papel de la
  cuenta.

Quién la usa:

- El **propietario** y el **administrador** lo hacen todo, también desactivar y dar de baja.
- El **responsable** da de alta y edita fichas, roles, horarios y ajustes, ve la tarifa, la comisión,
  las notas de RRHH y lo que ha ganado cada profesional en **Comisiones**, registra ausencias y las
  aprueba, rechaza o cancela.
- El **empleado** ve el directorio, los horarios y quién falta (nunca la tarifa ni el motivo de una
  ausencia ajena), ve su propia ficha y sus ausencias, **pide sus ausencias** y retira las que aún
  están pendientes. En **Comisiones** ve solo su propia fila: lo que ha hecho y lo que le corresponde.

Citas (y con ella Reservas online) lee de aquí quién es reservable, su horario y sus ausencias
aprobadas; Servicios, quién puede hacer cada servicio; Control horario, de quién es cada fichaje; Tareas, a
quién se asigna cada tarea; y el TPV lee el directorio para nombrar a quien atiende (y con él, la comanda
de cocina). Al cerrar el día, **Comisiones** da lo que ha vendido y ganado cada profesional.

## Referencia adoptada

- **Salón (Fresha, Vagaro, Mangomint, Square Appointments)**: el profesional como recurso de la
  agenda con su horario semanal y sus ausencias, reservable o no, y su comisión.
- **Odoo Empleados y Dynamics 365 Business Central**: la baja guarda fecha y motivo en la ficha; el
  puesto de trabajo («Job Position») es una etiqueta que se crea, se renombra, se retira y no se
  repite.
- **Factorial, Personio, BambooHR, Deputy, Homebase y Square Team**: el empleado **pide** su
  ausencia y el responsable la aprueba o la rechaza; pendiente → aprobada o rechazada, pendiente o
  aprobada → cancelada; rechazada y cancelada no vuelven atrás. Media jornada de mañana y otra de
  tarde el mismo día son compatibles.
- **Qué horario manda un día** (Fresha «regular shifts» + excepciones): el horario con fechas gana
  al habitual, y un horario de un solo día es la forma de dar una excepción.

## Antes de empezar

1. Las cuentas de quien vaya a entrar al TPV se crean en el SaaS (miembros del negocio); solo hacen
   falta si quieres vincular su ficha.
2. En **Personal → Roles**, crea los roles de catálogo del negocio (STAFF-F04). Un rol no es un
   permiso.
3. En **Personal → Personal**, da de alta a cada profesional (STAFF-F01), márcalo **Reservable** si
   va a recibir citas y vincula su cuenta si la tiene (STAFF-F03). Para muchos a la vez, el asistente
   los da de alta de golpe (STAFF-F07).
4. En **Personal → Horarios**, crea el horario semanal de cada profesional (STAFF-F13). Sin horario,
   Citas no restringe por horario: solo una ausencia aprobada impide la reserva (STAFF-F16).
5. Las ausencias se piden o se registran en **Ausencias** (STAFF-F17, STAFF-F24) y solo cuentan
   para la agenda cuando están **Aprobadas** (STAFF-F18).
6. La zona horaria del negocio decide qué es «hoy» para «Ausentes hoy», para el bloqueo de
   Desactivar y para el último día de una baja.
7. En **Personal → Ajustes**, la **jornada por defecto** (inicio, fin y descanso) es la que propone un
   horario nuevo (STAFF-F22 y STAFF-F13); sin tocarla, de 09:00 a 18:00 con una hora de descanso.

## Pantallas

Personal tiene cinco pestañas: **Personal**, **Roles**, **Ausencias**, **Horarios** y **Comisiones**
(esta, solo para quien ve la compensación), más **Ajustes**; **Roles** y **Ajustes**, solo para quien puede
guardar los ajustes. Lo que una persona no puede hacer no aparece, y la app lo rechaza aunque lo
intente por la API o por el asistente.

### Personal
Aquí está tu equipo: una fila por persona con su nombre, su rol, su email (para quien ve el contacto del equipo) y su
estado (**Activo**, **Inactivo** o **De baja**) y, para quien ve la compensación, su tarifa por hora. Encima, tres cifras: **Plantilla activa**, **Ausentes
hoy** y **Ausencias pendientes**. **+** da de alta a una persona y una fila abre su ficha para editarla; el propietario
y el administrador también la desactivan o la dan de baja desde la fila. Quien tiene su cuenta vinculada a una ficha la
ve en **Mi ficha**.

#### Detalle
Encima de la tabla, tres cifras: **Plantilla activa**, **Ausentes hoy** y **Ausencias pendientes**
(STAFF-F23). Debajo, la tabla con buscador «Buscar miembro…» (nombre, apellidos, nº de empleado o rol, y email y
teléfono para quien ve el contacto del equipo), columnas **Nombre, Rol, Email, Estado** y, solo para quien puede ver
la compensación, **Tarifa/h**; **Teléfono** existe pero sale oculto. **Email** y **Teléfono** solo salen a quien ve el
contacto del equipo (el propietario, el administrador y el responsable; BASE-F119): un empleado ve la tabla sin esas dos
columnas, sin huecos. Se ordena por cualquier columna salvo Email, Teléfono y Tarifa/h, y se filtra por Nombre,
Apellidos, Email y Teléfono (quien ve el contacto del equipo), Rol, Estado (**Activo**, **De baja**, **Inactivo**),
Reservable, fecha de alta, color y usuario; 50 por página. Las fichas dadas de baja no salen. La lista descargada
(BASE-F138) lleva **Tarifa/h** solo a quien la ve en la tabla.

El botón **+** abre **Nuevo**; una fila abre **Editar · {nombre}**. Formulario: **Nombre, Apellidos,
Email, Teléfono, Nº de empleado, Rol** («Sin rol»), **Usuario del Hub** («Sin acceso al Hub»),
**Estado** (solo al editar: Activo, Inactivo, De baja), **Reservable**,
**Fecha de alta**, **Color**, **Especialidades**, **Bio** y, para quien puede ver la compensación,
**Tarifa por hora** y **Comisión (%)**; al final, los campos propios del negocio (STAFF-F25). Acciones de fila para el propietario y el administrador:
**Desactivar** y **Dar de baja**, las dos con confirmación. La tarifa (en la columna, en el formulario y en
«Mi ficha») va en la moneda del negocio, la de su país en Ajustes → Negocio (euros en España, złoty en
Polonia), con sus decimales (el yen no tiene) y su símbolo al final del campo; mientras el negocio no
contesta, un importe es «—», nunca euros ni decimales supuestos.
La ficha de una persona se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su
enlace, también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar,
**Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono
la cierra y deja la lista como estaba.

#### Paneles del Inicio
El **Inicio** del Hub enseña los cinco paneles de Personal, agrupados como «Personal» en **Personalizar
panel**. De serie salen «Plantilla activa» (cuántas personas están **Activas**), «Ausentes hoy» (personas
distintas con una ausencia aprobada que cubre hoy) y «Ausencias de hoy» (quién falta hoy, de día entero
primero y luego por nombre, con el tipo de ausencia debajo de cada nombre); «Ausencias pendientes» (cuántas
solicitudes esperan respuesta) y «Empleados por rol» (una barra por rol con sus personas **Activas**, el rol
con más primero y diez como mucho; cada barra lleva el color de su rol, y la de un rol sin color, el del panel)
se añaden desde **Personalizar panel**. Quien no ve las ausencias no
tiene los tres de ausencias, y quien no ve el equipo, ni «Plantilla activa» ni «Empleados por rol». Cambian
solos, sin recargar. Las mismas cifras siguen dentro de Personal: las tres encima de la tabla de Personal,
«Ausencias de hoy» encima de la de Ausencias y la columna «Miembros» de Roles (STAFF-F20 y STAFF-F23).

### Roles
Tabla con buscador «Buscar rol…» y columnas **Rol, Descripción, Miembros** (cuántas personas
**Activas** lo llevan). **+** abre **Nuevo** (**Nombre del rol, Descripción, Color**); una fila abre
**Editar**, donde además se **retira** el rol (deja de ofrecerse) o se vuelve a activar. Un rol se abre en una ventana
sobre la lista, con su propia dirección: al recargar o al abrir su enlace, también en otra pestaña, vuelve abierta, y
en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y
avisa «Enlace copiado». El atrás del navegador o del teléfono la cierra y deja la lista como estaba.

### Ausencias
Encima de la tabla, **Ausencias de hoy**: quién falta hoy, con el tipo y, si es solo una parte del día,
sus horas. Debajo, la tabla con buscador por nombre y columnas **Miembro, Tipo, Desde, Hasta, Estado**, con filtros por
miembro, tipo, estado y fechas. Acciones de fila: **Aprobar**, **Rechazar** y **Cancelar**, donde
valen. **+** abre el formulario: **Miembro** (solo para quien gestiona ausencias; el empleado la pide
para sí), **Tipo** (Vacaciones, Baja por enfermedad, Asuntos propios, Formación u Otros), **Desde,
Hasta, Día completo** (si se apaga, **Desde (hora)** y **Hasta (hora)**) y **Motivo**. El motivo y las
notas solo los ven quien tiene permiso y la propia persona: el empleado entra en **Mis ausencias**, las suyas con su
motivo, y una ausencia se abre con su motivo y sus notas.

#### Detalle
Una ausencia se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace, también
en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar enlace**
(solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la cierra y deja la
lista como estaba.

Una ausencia de un solo día con horas las lleva junto al día («10/11/2026 9:00»); una de varios días con horas enseña
solo los días en **Desde** y **Hasta** y, debajo del primero, las horas que falta cada uno («11:00–14:00 cada día»); en
su ventana van en **Cada día**. Al descargar la lista, si es de día completo va en **Día completo** («Sí» o «No») y las
horas, en dos columnas, **Cada día desde** y **Cada día hasta**.

### Horarios
Selector **Miembro** y la tabla de sus horarios: **Horario, Por defecto, Desde, Hasta, Activo,
Horas** (la semana resumida, con cada hora escrita como la enseñan los campos de la ventana, en el reloj
del idioma, y los días seguidos con las mismas horas juntos, como se escribe un horario de apertura: «Lun–Vie
9:00–18:00 (13:00–14:00) · Sáb 10:00–14:00»; se lee entera en cualquier tamaño, sin abrir el horario: un tramo que no
cabe al lado del anterior pasa debajo, nunca se corta con «…»). Acciones de fila: **Editar**, **Activar / desactivar** y **Eliminar**
(con confirmación). **+** abre **Nuevo**: **Horario** (nombre; vacío, «Horario habitual»), **Vigente
desde, Vigente hasta, Por defecto** y una fila por día de la semana con **Inicio, Fin, Inicio
descanso, Fin descanso** (o «No trabaja»), con la jornada por defecto de **Ajustes** ya puesta.

#### Detalle
La persona elegida va en la dirección: al recargar o al abrir el enlace sale la misma, y sin elegir a nadie sale la
primera por nombre. Un horario se abre en una ventana sobre la tabla, con su propia dirección, que nombra también a su
persona: al recargar o al abrir su enlace, también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la
pantalla. Arriba, junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El
atrás del navegador o del teléfono la cierra y deja la tabla como estaba. **Nuevo** no tiene dirección propia.

### Comisiones
Aquí ves lo que ha vendido cada profesional en un periodo y lo que le corresponde de comisión: «Hoy» al entrar, o
«Ayer», «Esta semana», «Este mes» o «Personalizado», con sus fechas «Desde» y «Hasta». Arriba, el total de
**Producción** y de **Comisiones**; debajo, una fila por persona con su rol, lo que ha vendido, su «Comisión %» y su
«Comisión», en la moneda del negocio. El propietario, el administrador y el responsable ven una fila por persona del
equipo; un empleado ve solo la suya, con todo lo que hizo. Se pone al día sola al cobrar, anular o devolver una venta.

#### Detalle
Arriba, el periodo: «Hoy» (al entrar), «Ayer», «Esta semana» (desde el lunes), «Este mes» (desde el
día 1) o «Personalizado», que abre «Desde» y «Hasta» con los días que había en pantalla; al lado, los
días que cuenta. En el móvil, el periodo se elige en el desplegable «Periodo», con las mismas opciones.
Debajo, dos cifras: **Producción** y **Comisiones** del periodo, en la moneda del negocio, como cada importe
de la lista. Después, la lista con
buscador «Buscar profesional…» y columnas **Nombre, Rol, Producción, Comisión %** y **Comisión**: cada
persona que puede cobrar comisión (Activa o De baja), también sin ventas y con comisión 0, y quien vendió
en el periodo aunque ya no esté («Ya no trabaja aquí» o «Inactivo» junto al nombre). Se ordena por
nombre, rol, producción o comisión. En el móvil es la misma tabla, con el nombre y la comisión; lo demás se ve al
abrir la fila con su flecha. Se pone al día sola al cobrar, anular
o devolver una venta y al cambiar una ficha.

### Ajustes
«Jornada por defecto», la que propone un horario nuevo de lunes a viernes, con el descanso en mitad del día:
«Inicio de jornada», «Fin de jornada»,
«Duración del descanso (minutos)» y **Guardar**. Mientras el negocio no ha guardado nunca, salen los
valores propuestos.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado; cada cifra enseña «…». |
| Vacío | «Sin miembros del staff.», «Sin roles definidos.», «Sin solicitudes de ausencia.» o «Este miembro aún no tiene horarios.»; con búsqueda o filtro, «Sin resultados». «Ausencias de hoy» sin nadie: «Nadie falta hoy.»; en el **Inicio**, un panel sin nada que enseñar dice «Sin datos». Comisiones sin nadie que pueda cobrarla: «Nadie del equipo puede cobrar comisión todavía.»; con una búsqueda que no encuentra a nadie, «Sin resultados» y «Nada coincide con tu búsqueda o tus filtros.»; sin Ventas en el negocio, «Las comisiones salen de las ventas» y «Activa Ventas para ver lo que ha ganado cada profesional.», sin lista. |
| Error | El aviso de la tabla con «Reintentar»; en Ajustes, «No se pudieron cargar los ajustes» con «Reintentar» y sin formulario. Las cifras dicen «No se pudieron cargar las cifras» y «Ausencias de hoy», «No se pudo cargar quién falta hoy», y la tabla sigue funcionando; en el **Inicio**, el panel que no se puede leer dice «No disponible» y los demás siguen. Un rechazo de un formulario sale dentro del formulario, sin perder lo tecleado, y cada campo rechazado dice su motivo debajo y lo pierde en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888), también en los buscadores (**Rol**, **Usuario del Hub** y el **Miembro** de una ausencia), en cuanto se elige otro. El rechazo de una acción de fila sale en un aviso que flota y se va solo, sin mover la tabla. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| STAFF-F01 | Dar de alta a un profesional | hecho (servidor y pantalla) |
| STAFF-F02 | Editar la ficha de un profesional | hecho (servidor y pantalla) |
| STAFF-F03 | Vincular la ficha con una cuenta del negocio | hecho (servidor y pantalla) |
| STAFF-F04 | Crear, editar y retirar un rol | hecho (servidor y pantalla) |
| STAFF-F05 | Desactivar a un profesional | hecho (servidor y pantalla) |
| STAFF-F06 | Dar de baja a un profesional | hecho (servidor y pantalla) |
| STAFF-F07 | Dar de alta a varios profesionales de golpe | hecho (asistente y API) |
| STAFF-F08 | Ver mi propia ficha y mis ausencias | hecho (servidor y pantalla) |
| STAFF-F09 | Dar el equipo a otras apps | hecho (lo leen las otras apps) |
| STAFF-F13 | Crear el horario semanal de un profesional | hecho (servidor y pantalla) |
| STAFF-F14 | Editar un horario | hecho (servidor y pantalla) |
| STAFF-F15 | Activar, desactivar o eliminar un horario | hecho (servidor y pantalla) |
| STAFF-F16 | Saber cuándo puede trabajar un profesional | hecho (lo lee Citas) |
| STAFF-F17 | Registrar una ausencia | hecho (servidor y pantalla) |
| STAFF-F18 | Aprobar o rechazar una ausencia | hecho (servidor y pantalla) |
| STAFF-F19 | Cancelar una ausencia | hecho (servidor y pantalla) |
| STAFF-F20 | Ver quién falta hoy | hecho (servidor y pantalla) |
| STAFF-F21 | Dar la tarifa y la comisión de cada profesional | hecho (servidor y pantalla) |
| STAFF-F22 | Cambiar los ajustes de Personal | hecho (servidor y pantalla) |
| STAFF-F23 | Ver las cifras de la plantilla y por rol | hecho (servidor y pantalla) |
| STAFF-F24 | Pedir mi propia ausencia | hecho (servidor y pantalla) |
| STAFF-F25 | Rellenar los campos propios del negocio en una ficha y buscar por ellos | hecho (servidor y pantalla) |

Los servicios que hace cada profesional están en la app Servicios (SERVICE-F31, F32 y F33).

### STAFF-F01 Dar de alta a un profesional
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Personal
Pasos:
1. En **Personal**, pulsa **+**: se abre **Nuevo** (sin Estado: la persona nace **Activa**).
2. Escribe Nombre y Apellidos (obligatorios, hasta 100 caracteres). Si quieres, Email, Teléfono,
   Nº de empleado, Rol, Usuario del Hub, Fecha de alta, Color (#RRGGBB),
   Especialidades, Bio y, con permiso de compensación, Tarifa por hora y Comisión (%). **Reservable** viene encendido.
3. Pulsa Guardar: la persona sale en la tabla como **Activa**, con su email y su teléfono para quien ve el contacto
   del equipo.
Entra: el formulario; los roles activos (STAFF-F04), por id o por su nombre. La tarifa se escribe en la
moneda del negocio y se guarda en su unidad más pequeña (céntimos en euros; en yenes, yenes enteros); la
comisión es un porcentaje de 0 a 100 con dos decimales. Por la API o el
asistente también se pueden dar el estado inicial y las notas de RRHH.
Sale: la ficha; Personal avisa de que hay una ficha nueva (`staff.member.created`).
Si falla: debajo de cada campo y sin guardar nada: nombre o apellidos vacíos, un email que no lo es,
un color que no es #RRGGBB («Escribe el color como #RRGGBB (por ejemplo #6366f1).»), una tarifa negativa, una comisión fuera de 0–100, «Ese rol no está
disponible: no existe en este negocio, o se ha eliminado o retirado.», «Ese usuario del Hub no tiene
acceso a este negocio.» o la cuenta ya vinculada a otra ficha. Quien no puede ver la
compensación no puede enviarla: el aviso dice qué permiso le falta. Dos fichas con el mismo
nombre, email o nº de empleado se aceptan. Desde el asistente, un rol que el negocio no tiene (o que se
ha retirado) y una cuenta sin acceso a este negocio se comprueban antes de la tarjeta de confirmación: no sale
tarjeta, el asistente dice que ese rol no está disponible y cuáles hay, o que esa cuenta no tiene acceso, y no se
crea nada. Guardar (también al editar) está en gris
mientras el negocio no haya dicho todavía su moneda, porque la tarifa por hora se lee en ella (sin ella,
«1500» yenes se guardaría como 150 000). Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, Guardar se enciende.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la ficha se creó. Si vuelves
a guardar no se duplicará.»; al volver a pulsar Guardar, si la ficha ya se había creado, se queda esa y no se crea otra,
también si lleva su cuenta vinculada. Si antes se cambia algo y ya se había creado, no se crea nada más: «La ficha de Bea
Ruiz ya se creó, tal como estaba antes de tus últimos cambios. Búscala en Personal: si vuelves a guardar se creará otra.».
Implicados: BASE-F97, BASE-F119

### STAFF-F02 Editar la ficha de un profesional
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Personal
Pasos:
1. Pulsa la fila: se abre **Editar · Ana García** (el asistente la nombra por su nombre) con lo que ya
   dice la fila, y «Cargando…» mientras llega la ficha completa; Guardar espera en gris hasta entonces. Esa ventana
   tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Cambia lo que haga falta, también antes de que llegue la ficha: lo escrito o elegido se queda, y la
   ficha, al llegar, solo rellena lo que no se ha tocado. **Estado** ofrece Activo, Inactivo y
   De baja (la baja definitiva se da con **Dar de baja**, en la fila). «Sin rol» quita el rol, «Sin acceso al Hub» desvincula la
   cuenta, y la Fecha de alta se puede **borrar**.
3. Guarda: solo cambia lo enviado. Pedido al asistente, su tarjeta dice el color de la agenda con su código y su
   muestra al lado, como este formulario («Color: #800080 ●»).
Entra: la ficha (su email y su teléfono, a quien ve el contacto del equipo; con permiso, su tarifa, comisión y notas).
Sale: la ficha cambiada (`staff.member.updated`). Guardar sin cambiar nada no avisa. Poner Inactivo
aquí no apaga Reservable; volver a Activo tampoco lo enciende.
Si falla: los mismos rechazos que al dar de alta; «Ese miembro del personal no existe en este
negocio.» si ya no está (también si se dio de baja); poner **Inactivo** con ausencias pendientes o
aprobadas sin terminar: «Ese miembro tiene ausencias pendientes o aprobadas que aún no han terminado.
Resuélvelas primero.». El enlace de una ficha que ya no está (también una dada de baja) dice «Ese miembro del personal
no existe en este negocio.» y deja la lista; quien no puede editar fichas ve la lista, sin la ventana, y el aviso
«No tienes permiso para abrir esto.».
Implicados: BASE-F119

### STAFF-F03 Vincular la ficha con una cuenta del negocio
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Personal
Pasos:
1. En el formulario, abre «Usuario del Hub»: salen «Sin acceso al Hub» y las cuentas con acceso a
   este negocio, las mismas personas que **Empleados › Personal**. También la de quien ya aceptó la
   invitación y aún no ha entrado: su ficha se deja lista antes de su primer día.
2. Elige la cuenta de esa persona, o «Sin acceso al Hub» para desvincular, y guarda.
Entra: las cuentas activas con acceso a este negocio, solo su identificador y su nombre, el mismo con que la
nombra el resto del Hub: el de Mi perfil o, sin él, el de la ficha ya vinculada a esa cuenta, si no el de su cuenta, o,
si no tiene ninguno, lo que va antes de la @ de su correo, nunca el correo entero; por ese nombre se ordenan y se buscan (`staff.account.list`; las lee quien puede
dar de alta o editar fichas). Al asistente («La ficha de Ana engánchala a
su usuario») le valen las mismas: busca la cuenta en esa lista, y su tarjeta de confirmación dice la ficha y el nombre
de la cuenta que se vincula. Una cuenta sin acceso a este negocio se comprueba antes de la tarjeta: no sale tarjeta,
el asistente dice que esa cuenta no tiene acceso y no se cambia nada.
Sale: el vínculo; el de quien aún no ha entrado le vale desde que entra por primera vez. Con él, la persona ve su propia ficha (STAFF-F08) y pide sus ausencias (STAFF-F24), y si no
tiene nombre en su perfil, la llaman por el de la ficha las caras de la caja, la tarjeta del menú de usuario (BASE-F55),
**Empleados › Personal** (BASE-F81), «Sin acceso» (BASE-F118), el desplegable «Enviar a» de un documento o de los gastos y lo que firma,
como el camarero de una mesa (TABLE-F10). No cambia ningún permiso ni la comisión: una venta cuenta para quien se eligió al cobrarla (STAFF-F21).
Dar de baja la ficha libera la cuenta.
Si falla: «Ese usuario del Hub ya está vinculado a Ana García. Un usuario del Hub solo puede
pertenecer a un miembro del equipo: desvincúlalo allí primero o elige otro usuario.», debajo de «Usuario del Hub» hasta que se elige otro, también si dos
personas lo vinculan a la vez; «Ese usuario del Hub no
tiene acceso a este negocio.».
Implicados: ATTENDANCE-F01, TASK-F03, BASE-F55

### STAFF-F04 Crear, editar y retirar un rol
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Roles
Pasos:
1. En **Roles**, pulsa **+**, escribe el Nombre (obligatorio, hasta 100) y, si quieres, Descripción y
   Color, y guarda: el rol sale con 0 miembros y ya se puede elegir en una ficha.
2. Para cambiarlo, pulsa su fila, cambia el nombre, la descripción, el color o el orden, o apaga
   **Activo** para retirarlo, y guarda. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra
   persona, que la abre tal cual, y el atrás la cierra.
Entra: lo tecleado.
Sale: el rol (`staff.role.created` o `staff.role.updated`). Un rol retirado deja de ofrecerse en las
fichas; las que ya lo llevan lo conservan. «Miembros» cuenta solo personas **Activas**. Un rol no
concede permisos.
Si falla: «Ya existe un rol con ese nombre.» (sin distinguir mayúsculas), debajo del nombre, que se quita en
cuanto se corrige el nombre y vuelve si el siguiente intento también se rechaza; «Ese rol no existe en este negocio.»,
también desde el enlace de un rol que ya no existe, que deja la lista; a quien no puede gestionar los roles, su
dirección le dice «Sin acceso». Un color que no es #RRGGBB dice cómo se escribe, debajo de su campo.
Implicados: TIP-F08

### STAFF-F05 Desactivar a un profesional
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Personal
Pasos:
1. En la fila, pulsa **Desactivar** y confirma «¿Sacar a Ana García de la agenda? Deja de ser
   reservable; no se borra nada.».
2. La fila pasa a **Inactivo** y deja de ser reservable.
Entra: la ficha y sus ausencias pendientes o aprobadas que no han terminado (con el «hoy» del
negocio).
Sale: estado Inactivo y Reservable apagado (`staff.member.deactivated`). No toca horarios, ausencias,
cuenta ni citas. Para volver: STAFF-F02.
Si falla: «Ese miembro tiene ausencias pendientes o aprobadas que aún no han terminado. Resuélvelas
primero.» (se rechazan o se cancelan en **Ausencias**); «Ese
miembro del personal ya está inactivo.»; «Ese miembro del personal no existe en este negocio.».
Implicados: ninguno

### STAFF-F06 Dar de baja a un profesional
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Personal
Pasos:
1. En la fila, pulsa **Dar de baja**: el diálogo avisa de que la persona sale del equipo en el acto y
   pide «Último día (hoy si se deja vacío)», que es hoy o un día anterior (el calendario no ofrece días
   posteriores a hoy en el día del negocio), y «Motivo (opcional)», hasta 500 caracteres.
2. Confirma: la persona desaparece de la tabla y del directorio.
Entra: la fecha (vacía, hoy en el día del negocio; nunca posterior) y el motivo.
Sale: la ficha **Dada de baja**, sin Reservable, con su fecha y su motivo, y su cuenta liberada
(`staff.member.terminated`; el aviso no lleva el motivo). Es definitiva y en el acto: no se edita ni se
reabre, y no se programa para más adelante (a quien se va dentro de unos días se le da de baja en su
último día).
Sus horarios dejan de contar y sus ausencias dejan de salir en las listas y en las cifras. Se puede
dar de baja a quien está Inactivo o tiene ausencias. En unos segundos, las apps que dependen de
Personal hacen su parte con ese aviso: Citas pasa sus citas futuras a «Sin asignar», Servicios la quita
de los servicios que hacía, Control horario cierra su jornada abierta y Tareas deja sin asignar sus
tareas abiertas (sus flujos, en «Implicados»).
Si falla: «Ese miembro del personal no existe en este negocio.» si ya estaba dado de baja; «El último
día no puede ser posterior a hoy: dar de baja saca a la persona del equipo en el acto, así que hazlo en
su último día.» bajo el último día si es posterior a hoy (también al asistente, antes de su tarjeta), y la
persona sigue en el equipo.
Implicados: APPOINTMENT-F25, SERVICE-F32, ATTENDANCE-F13, TASK-F15

### STAFF-F07 Dar de alta a varios profesionales de golpe
Estado: hecho (asistente y API)
Actor: asistente, API
Pantalla: asistente
Pasos:
1. Quien puede dar de alta pide al asistente que dé de alta a varias personas (hasta 100 de una vez)
   con su nombre y, si quiere, email, teléfono, rol, fecha de alta, tarifa, reservable, bio y
   especialidades.
2. Antes de crearlas, la tarjeta de confirmación dice cada persona por su nombre y apellidos («Crear en Personal:
   Carla Ruiz, Diego Martín, Elena Sanz»), todas, aunque sean más de cuatro. Una fila sin nombre o sin apellidos
   cuenta entre las «más».
3. Se crea una ficha **Activa** por cada fila válida.
4. La respuesta dice qué fichas se crearon y qué filas se omitieron con su motivo.
Entra: las filas del lote; los roles activos del negocio.
Sale: una ficha por fila válida y un aviso `staff.member.created` por cada una (ninguno si no entra
ninguna).
Si falla: una fila con el nombre en blanco, un email que no lo es, una fecha mal escrita, una tarifa
negativa o un rol que no es del negocio se omite con su motivo (`name_required`, `invalid_email`,
`invalid_hire_date`, `negative_hourly_rate`, `role_not_found`) y las demás entran. Más de 100 filas se
rechaza entero.
Implicados: ninguno

### STAFF-F08 Ver mi propia ficha y mis ausencias
Estado: hecho (servidor y pantalla)
Actor: empleado (y cualquier persona con ficha vinculada), asistente
Pantalla: Personal (vista propia), Ausencias
Pasos:
1. Una persona con su cuenta vinculada a su ficha pulsa **Mi ficha** en **Personal**, o abre **Ausencias**, que se
   abre en **Mis ausencias** si no puede ver el motivo de las del resto del equipo. «Todas» o «Mis ausencias» va en la
   dirección: al recargar, volver atrás o abrir el enlace sigue la misma.
2. En **Mi ficha** ve su ficha con **su propia** tarifa y comisión (sin las notas de RRHH) y su propio email y
   teléfono, aunque no vea el contacto del resto del equipo; en **Mis ausencias**, sus ausencias con su motivo, y al
   tocar una, la ausencia con su motivo, sus notas y quién la aprobó, en una ventana con su propia dirección: con
   **Copiar enlace** se guarda o se manda, y quien la abre la ve tal cual si puede verla.
3. La ficha y la ausencia son solo de lectura: un único botón, **Cerrar**.
Entra: la cuenta con la que entra (no se puede falsear).
Sale: nada cambia. Sin ficha vinculada, la respuesta viene vacía.
Si falla: sin ficha o sin ausencias, vacío. La ausencia de otra persona, para quien solo ve las suyas (por la API, el
asistente o un enlace, que deja la lista): «Esa solicitud de ausencia no existe en este negocio.», como una que no
existe.
Implicados: ninguno

### STAFF-F09 Dar el equipo a otras apps
Estado: hecho (lo leen las otras apps)
Actor: sistema
Pantalla: ninguna
Pasos:
1. Una app que necesita nombrar al equipo (el TPV en «Quién atiende esta cuenta», y con él la comanda
   de cocina; Citas, Servicios, Tareas) pide el directorio, con su permiso de ver el equipo.
2. Recibe, por persona: nombre, email y teléfono (vacíos si quien pide no ve el contacto del equipo), nº de empleado,
   rol, cuenta, estado, reservable, fecha de alta y color; **nunca** la tarifa ni la comisión. Hasta 100 por página; se filtra, entre
   otros, por usuario (para pasar de una cuenta a su ficha).
Entra: nada; es una lectura.
Sale: el directorio de fichas que no están dadas de baja (también las Inactivas y De baja).
Si falla: cada app lo trata a su manera.
Implicados: SALE-F16, APPOINTMENT-F01, SERVICE-F33, TASK-F07

### STAFF-F13 Crear el horario semanal de un profesional
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Horarios
Pasos:
1. Elige a la persona y pulsa **+**: se abre **Nuevo** con una semana propuesta: de lunes a viernes, la
   jornada por defecto de **Ajustes**, con el descanso en mitad del día y su inicio en el
   cuarto de hora anterior; sin tocar los ajustes, de 09:00 a 18:00 con descanso de 13:00 a 14:00. Un
   día que no trabaja propone las mismas horas si se marca.
2. Pon el nombre (vacío, «Horario habitual»), la vigencia si solo vale en unas fechas, «Por defecto»
   si es el habitual y, día a día, Inicio, Fin y, si hay pausa, Inicio y Fin de descanso.
3. Pulsa **Crear horario**.
Entra: la persona (por id o por nombre) y la semana. Un día es un tramo con un descanso opcional. Un día
que llega sin sus horas (al asistente no se le han dicho) toma la jornada por defecto de **Ajustes**
(STAFF-F22) con el descanso en mitad del día, como la propone **Nuevo**; uno que dice solo una de las dos
toma la otra de esa jornada, sin descanso. Nunca lleva unas horas que nadie ha dicho.
Desde el asistente, la tarjeta dice primero de quién es y su semana: cada tramo de días seguidos con las
mismas horas, en una línea con esas horas, las que se van a guardar («Martes – Sábado · 10:00–14:00,
15:00–19:00»).
Sale: el horario (`staff.schedule.created`). Si es «Por defecto», los demás de esa persona dejan de
serlo. **Qué horario manda un día**: de los activos y vigentes ese día gana el que **no** es «Por
defecto»; entre varios, el de «Vigente desde» más reciente y luego el más nuevo; si ninguno vale,
ese día no tiene horario y Citas no restringe por horario.
Si falla: debajo de cada campo: «Un horario necesita al menos un día de trabajo con horas.», «La
hora de inicio tiene que ser anterior a la de fin.», «El descanso necesita inicio y fin (o ninguno).»,
«El descanso debe caer dentro del intervalo de trabajo.», «Cada día de la semana solo puede aparecer
una vez.», «La vigencia del horario termina antes de empezar.»; «Ese miembro del personal no existe
en este negocio.». Un turno que cruza la medianoche no se admite, tampoco cuando una de sus horas la pone la
jornada por defecto (una entrada a las 20:00 con la jornada acabando a las 19:00). «Un horario necesita al menos un día de
trabajo con horas.» sale encima de la semana y se quita en cuanto se cambia cualquier día (se marca o se
desmarca, o se elige una hora), sin volver a guardar. El motivo de un día sale debajo de ese día y
se quita en cuanto se cambia ese día (se marca o se desmarca, o se elige una de sus horas), sin volver a
guardar; los de los demás días se quedan hasta que se cambian.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el horario se creó. Si vuelves
a crearlo no se duplicará.»; al volver a pulsar **Crear horario**, si el horario ya se había creado, se queda ese, sigue
siendo el horario por defecto si lo era y no se crea otro. Si antes se cambia algo y ya se había creado, no se crea nada
más: «El horario Invierno ya se creó, tal como estaba antes de tus últimos cambios: si vuelves a crearlo, se creará
otro.».
Implicados: ninguno

### STAFF-F14 Editar un horario
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Horarios
Pasos:
1. Pulsa la fila del horario: se abre **Editar · Horario habitual** con su semana. Esa ventana tiene su propia
   dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Cambia el nombre, la vigencia, «Por defecto» o los días; un día que desmarcas queda «No
   trabaja». Guarda: **se sustituye la semana entera**; lo demás que no envíes se queda como estaba y
   una fecha vacía quita esa vigencia.
Entra: el horario y su semana completa; un día sin sus horas toma las de la jornada por defecto, como al
crearlo, y la tarjeta del asistente dice la semana igual.
Sale: el horario cambiado (`staff.schedule.updated`), con la misma regla de «Por defecto» y de qué
horario manda que al crearlo.
Si falla: los mismos rechazos que al crear, que se quitan igual al cambiar lo rechazado, o «Ese horario no
existe en este negocio.», también desde el enlace de un horario que ya no existe, que deja la tabla. El enlace de una
persona que ya no está dice «Ese miembro del personal no existe en este negocio.» y enseña a la primera por nombre;
quien no gestiona los horarios ve la tabla, sin la ventana.
Implicados: ninguno

### STAFF-F15 Activar, desactivar o eliminar un horario
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable
Pantalla: Horarios
Pasos:
1. **Activar / desactivar** cambia al momento: un horario inactivo no manda ningún día.
2. **Eliminar** pide confirmar «¿Eliminar el horario «Horario habitual»? Sus horas dejan de contar para la
   disponibilidad.» y lo borra con sus horas.
Entra: el horario.
Sale: `staff.schedule.updated` o `staff.schedule.deleted`. Eliminar el «Por defecto» no hace «Por
defecto» a otro.
Si falla: «Ese horario no existe en este negocio.».
Implicados: ninguno

### STAFF-F16 Saber cuándo puede trabajar un profesional
Estado: hecho (lo lee Citas)
Actor: sistema (Citas), asistente
Pantalla: ninguna
Pasos:
1. Quien reserva pregunta por una persona (por id o por nombre) y un rango de días (hasta 731; un
   solo día vale).
2. Personal elige, para cada día, el horario que manda (STAFF-F13) y lo parte por el descanso.
3. Contesta, por día: qué horario manda (ninguno = «sin horario»), sus tramos, las ausencias
   **aprobadas** que lo cubren (de día entero o con sus horas, sin el tipo ni el motivo) y lo que
   queda libre: los tramos menos esas ausencias.
Entra: la persona y las fechas, en días del negocio.
Sale: solo lectura. Una ausencia pendiente, rechazada o cancelada no cuenta.
Si falla: «Ese miembro del personal no existe en este negocio.» (también si se dio de baja); un rango
al revés o de más de 731 días se rechaza en el campo.
Implicados: APPOINTMENT-F01, APPOINTMENT-F02, APPOINTMENT-F04, APPOINTMENT-F13

### STAFF-F17 Registrar una ausencia
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Ausencias
Pasos:
1. En **Ausencias**, pulsa **+**, elige el Miembro, el Tipo (viene Vacaciones), Desde y Hasta,
   «Día completo» (o sus horas) y, si quieres, el Motivo. Con más de un día, bajo las horas dice «Las mismas
   horas cada día».
2. Pulsa Guardar: la ausencia sale como **Pendiente**.
3. Por el asistente, la tarjeta de confirmación pone delante de quién es, el tipo y sus días como un periodo
   («21–31 dic 2026»; con sus horas si es una parte del día).
Entra: la persona (cualquier ficha no dada de baja, también una Inactiva; por id o por nombre) y la
ausencia, con motivo y notas opcionales. Con horas, valen las mismas cada día del rango.
Sale: la ausencia Pendiente (`staff.time_off.created`; el aviso no lleva el motivo). Todavía no
cambia la agenda: solo cuenta al aprobarla (STAFF-F18). No avisa a la persona.
Si falla: debajo de cada campo: «La fecha de fin no puede ser anterior a la de inicio.», «Una
ausencia de medio día necesita hora de inicio y de fin.», «La hora de inicio tiene que ser anterior a
la de fin.»; «Ese miembro ya tiene una ausencia pendiente o aprobada en esas fechas.»: se solapan si comparten algún día y, cuando las dos son de horas,
también alguna hora (una de mañana y otra de tarde del mismo día **no** chocan); las rechazadas y
canceladas no cuentan. «Ese miembro del personal no existe en este negocio.».
Implicados: ninguno

### STAFF-F18 Aprobar o rechazar una ausencia
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Ausencias
Pasos:
1. Localiza la ausencia **Pendiente** (el filtro de Estado ayuda); al tocarla, se abre con su motivo y sus notas, en
   una ventana con su propia dirección: con **Copiar enlace** se manda a otra persona, y el atrás la cierra. Si es de
   varios días con horas, la fila, la ventana y la tarjeta del asistente dicen los días y, aparte, las horas de cada día;
   de la de un solo día con horas, la tarjeta dice el día y sus horas.
2. Pulsa **Aprobar** o **Rechazar**: la fila pasa a **Aprobada** o **Rechazada**.
Entra: la ausencia y las otras aprobadas de la misma persona.
Sale: el estado nuevo y, al aprobar, quién aprobó (por su nombre de Mi perfil, si no el de su ficha, si no el de su cuenta o,
sin ninguno, por lo que va antes de la @ de su correo) y cuándo (`staff.time_off.approved` o
`staff.time_off.rejected`). **Aprobada** resta esas horas de la disponibilidad (STAFF-F16) y cuenta
en «Ausentes hoy»; Rechazada no cambia nada. No avisa a la persona ni mira sus citas. Quien gestiona
ausencias puede aprobar también una suya.
Si falla: «Ese miembro ya tiene una ausencia aprobada en esas fechas.» (al aprobar); «Esa solicitud
de ausencia no puede pasar a ese estado desde el actual.»; «Esa
solicitud de ausencia no existe en este negocio.». Pedido al asistente, no sale su tarjeta: lo dice antes del «sí».
Implicados: ninguno

### STAFF-F19 Cancelar una ausencia
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable; el empleado, solo la suya pendiente
Pantalla: Ausencias
Pasos:
1. En la fila de una ausencia **Pendiente** o **Aprobada**, pulsa **Cancelar** y confirma.
2. La fila pasa a **Cancelada**; si estaba aprobada, sus horas vuelven a estar disponibles.
Entra: la ausencia.
Sale: el estado Cancelada (`staff.time_off.cancelled`), que es final; conserva quién la aprobó.
Si falla: «Esa solicitud de ausencia no puede pasar a ese estado desde el actual.»; un empleado que
intenta cancelar una ajena o una suya que ya no está pendiente (también si se la aprueban mientras la
cancela): «Solo puedes cancelar tus propias solicitudes pendientes.». Pedido al asistente, no sale su tarjeta:
lo dice antes del «sí».
Implicados: ninguno

### STAFF-F20 Ver quién falta hoy
Estado: hecho (servidor y pantalla)
Actor: todos
Pantalla: Ausencias, Personal, Inicio
Pasos:
1. Abre **Ausencias**: encima de la tabla, «Ausencias de hoy» lista a quien tiene una ausencia
   **aprobada** que cubre hoy (en el día del negocio), de día entero primero y luego por nombre, con el
   tipo y, si es solo una parte del día, sus horas, y dice cuántas son.
2. En **Personal**, la cifra «Ausentes hoy» cuenta las personas distintas que faltan hoy.
3. En el **Inicio**, los paneles «Ausencias de hoy» y «Ausentes hoy» salen de serie: la misma lista, con
   el tipo de ausencia debajo de cada nombre, y la misma cifra.
4. Para el detalle, la tabla de **Ausencias** con sus filtros.
Entra: las ausencias aprobadas y las fichas.
Sale: solo lectura; sin el motivo. Cambia sola cuando se aprueba o se cancela una ausencia.
Si falla: sin ausencias, «Nadie falta hoy.» (en el **Inicio**, «Sin datos»); si no se puede leer, «No se
pudo cargar quién falta hoy» en su sitio (en el **Inicio**, «No disponible»), y la tabla sigue funcionando.
Implicados: ninguno

### STAFF-F21 Dar la tarifa y la comisión de cada profesional
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable (todo el equipo); empleado (su propia fila de Comisiones)
Pantalla: Personal (columna Tarifa/h y formulario), Comisiones
Pasos:
1. Quien puede ver la compensación ve la tarifa, la comisión y las notas de RRHH de cada ficha.
2. En **Comisiones** sale cada persona que puede cobrar comisión (Activa o De baja) con su nombre, su rol
   y su comisión, también sin ventas o con comisión 0, y quien vendió en el periodo aunque ya no esté
   («Ya no trabaja aquí» o «Inactivo» junto al nombre). Esa es la lista de quien ve la compensación y los totales
   del negocio (el propietario, el administrador y el responsable); quien no tiene los dos, como el empleado, ve
   solo su propia fila, también sin ventas, y sin ficha en Personal no ve ninguna.
3. Para saber lo que ha ganado cada profesional, abre la pestaña **Comisiones**. Sale «Hoy»: lo que ha
   vendido cada persona en el día del negocio, con lo devuelto ya restado, sin los bonos que vendió y
   sumado lo que valen las sesiones de bono que hizo, su comisión y lo que le
   corresponde (vendido × comisión ÷ 100, redondeado a la unidad más pequeña de la moneda del negocio, el
   céntimo en euros, una sola vez por persona; media unidad sube). Arriba, el total vendido y el total de
   comisiones.
4. Para otro periodo, elige «Ayer», «Esta semana», «Este mes» o «Personalizado» y pon «Desde» y
   «Hasta», que empiezan con los días que había en pantalla; los dos son obligatorios, así que su calendario no
   tiene «Borrar». El periodo, con sus días, va en la dirección: al recargar, volver atrás o abrir el enlace sigue
   el mismo.
5. Cuenta lo que se atribuyó a cada persona en Ventas: la línea que hizo ella (la de una cita, a la
   profesional de la cita) o, si la línea no dice quién, quien atendió la cuenta. Con «Yo» en el TPV, es
   quien tenía la sesión, si su cuenta tiene ficha en Personal; si no, esa venta no cuenta para nadie. La fila
   de cada persona cuenta todo lo que hizo, también en una venta que cobró otra persona o que se atribuyó a un
   compañero, aunque no pueda abrir esa venta: el empleado ve en la suya lo mismo que el responsable ve de él.
Entra: la tarifa y la comisión de cada ficha y, de Ventas, la producción de cada profesional en el periodo
(ya resta lo devuelto: lo que vuelve, a quien lo vendió; deja fuera los bonos que vendió y suma el valor de
sus sesiones de bono). Ventas es opcional.
Sale: solo lectura.
Si falla: sin permiso para ver el equipo, su dirección dice «Sin acceso»; sin Ventas, «Las comisiones salen de las ventas»; con «Hasta» antes que «Desde»,
«La fecha de fin no puede ser anterior a la de inicio.» bajo «Hasta»; con un solo día (un enlace que solo
trae uno), «Un periodo personalizado necesita su primer y su último día.» bajo «Hasta», falte el que falte; con más de dos años, «Pide como mucho 731 días de
una vez.». Con el periodo rechazado sigue a la vista lo que había; si aún no había nada (un enlace), solo el motivo,
sin totales ni lista.
Implicados: SALE-F16, SALE-F27, SALE-F28

### STAFF-F22 Cambiar los ajustes de Personal
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable
Pantalla: Ajustes
Pasos:
1. Abre **Ajustes**: sale la jornada por defecto guardada o, si nunca se guardó, la propuesta (de 09:00
   a 18:00 con 60 minutos de descanso).
2. Elige la hora de inicio y la de fin (el fin, después del inicio: un día de horario no cruza la
   medianoche) y cambia el descanso, de 0 (sin descanso) a 480 minutos y más corto que la jornada.
3. Pulsa **Guardar**.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
Entra: lo enviado; lo demás se queda como estaba.
Sale: los ajustes del negocio (`staff.settings.updated`), con las horas siempre en HH:MM. Desde ese
momento, un horario nuevo propone esa jornada de lunes a viernes, con el descanso en mitad del día
(STAFF-F13), y es la que toma un día que se le pide al asistente sin decir sus horas.
Si falla: un valor fuera de su rango sale debajo de su campo y no se guarda nada. Una jornada que
acaba antes de empezar dice «La hora de inicio tiene que ser anterior a la de fin.» debajo de «Fin de
jornada» (debajo de «Inicio de jornada» si solo se cambió el inicio), que se quita al
corregir cualquiera de las dos horas, y un descanso
que no cabe en la jornada, «El descanso debe caer dentro del intervalo de trabajo.» debajo del
descanso; no se guarda nada. Como en las ventanas de formulario, el aviso se quita en cuanto se cambia algo y
el motivo de un campo en cuanto se corrige ese campo; los dos vuelven si el siguiente intento también se
rechaza. Un rechazo sin campo se quita con el primer cambio. Si los ajustes no se pueden leer,
«No se pudieron cargar los ajustes» con «Reintentar», sin formulario: nunca se ofrecen para guardar unos valores
que no son los del negocio.
Implicados: ninguno

### STAFF-F23 Ver las cifras de la plantilla y por rol
Estado: hecho (servidor y pantalla)
Actor: todos
Pantalla: Personal, Roles, Inicio
Pasos:
1. Abre **Personal**: encima de la tabla salen tres cifras: «Plantilla activa» (cuántas personas
   están **Activas**), «Ausentes hoy» (personas distintas con una ausencia aprobada que cubre hoy) y
   «Ausencias pendientes» (cuántas solicitudes esperan respuesta). En el móvil van en una sola línea,
   para que la tabla se siga viendo debajo.
2. Las cifras cambian solas, sin recargar, cuando alguien da de alta, desactiva o da de baja una ficha
   o pide, aprueba, rechaza o cancela una ausencia.
3. «Miembros» de **Roles** da cuántas personas **Activas** lleva cada rol.
4. En el **Inicio**, «Plantilla activa» y «Ausentes hoy» salen de serie, y «Ausencias pendientes» y
   «Empleados por rol» (una barra por rol, el que tiene más personas **Activas** primero y diez como
   mucho) se añaden desde **Personalizar panel**; dan las mismas cifras y cambian igual, sin recargar.
Entra: las fichas, los roles y las ausencias. Por el asistente o la API, las cifras dan además
cuántas fichas hay y cuántas están **De baja** e **Inactivas**.
Sale: solo lectura. Las fichas dadas de baja y sus ausencias no cuentan.
Si falla: sin datos, ceros; si no se pueden leer, «No se pudieron cargar las cifras» en su sitio, y la
tabla sigue funcionando. Mientras llegan, cada cifra enseña «…».
Implicados: ninguno

### STAFF-F24 Pedir mi propia ausencia
Estado: hecho (servidor y pantalla)
Actor: empleado (y cualquier persona con ficha vinculada), asistente
Pantalla: Ausencias
Pasos:
1. En **Ausencias**, pulsa **+**: el formulario no pide Miembro, la ausencia es tuya.
2. Elige el Tipo, las fechas, «Día completo» (o sus horas, las mismas cada día) y, si quieres, el Motivo, y guarda.
3. Sale como **Pendiente** hasta que un responsable la apruebe o la rechace; mientras
   esté pendiente puedes retirarla con **Cancelar**.
Entra: tu ficha, por tu cuenta vinculada (STAFF-F03).
Sale: la ausencia Pendiente, con el mismo aviso que STAFF-F17 (`staff.time_off.created`).
Si falla: los mismos rechazos que al registrar una ausencia; sin ficha vinculada: «Tu usuario no está vinculado a
ningún miembro del personal: pide a un encargado que lo vincule.».
Implicados: ninguno

### STAFF-F25 Rellenar los campos propios del negocio en una ficha y buscar por ellos
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable
Pantalla: Personal
Pasos:
1. El negocio crea sus campos en Ajustes · Campos, en «Campos de» «Personal»: la taquilla, la talla del uniforme…
2. **Nuevo** y la ventana de cada ficha los enseñan al final, en «Campos personalizados», cada uno con su forma. Se rellenan
   y se guardan con el resto de la ficha.
3. El buscador de la tabla encuentra también lo que dicen los de texto. Los de selección y los de sí o no son filtros;
   «No» incluye las fichas que no lo tienen dicho.
4. **Descargar** los lleva, cada uno en su columna; en la tabla no son columna.
Entra: los campos del negocio, de la plataforma.
Sale: la ficha con sus valores (`staff.member.created`, `staff.member.updated`). Son datos de una persona: solo los ve quien edita las
fichas. Un empleado no los ve en la ficha, ni en la lista, ni los encuentra buscando, y tampoco salen en «Mi ficha». Como
las personas, sus valores no viajan en una copia de seguridad ni en una plantilla; los campos, sí.
Si falla: el motivo sale debajo de su campo y no se guarda nada de la ficha: «Este campo es obligatorio.», «Introduce un
número.», «Introduce una fecha válida.». Un campo obligatorio se pide al guardar el formulario; no lo piden **Desactivar**
ni **Dar de baja**, ni un alta del asistente o de la API que no diga ninguno.
Implicados: BASE-F145, STAFF-F01, STAFF-F02

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien
habla) y la API, con las mismas reglas y los mismos permisos. Una persona se nombra por su id o por
su nombre; si el nombre vale para varias, se dice cuáles y se pide que elija
(`staff.ambiguous_member`). Antes de cambiar nada, el asistente pide confirmar con su tarjeta (BASE-F97), que nombra
cada registro como lo nombran las pantallas, nunca por su id: una persona y un rol por su nombre, un horario por de
quién es y cómo se llama («Ana López · Horario habitual») y una ausencia por de quién es, su tipo y sus días («Ana
López · Vacaciones · 2 nov 2026 – 5 nov 2026»). Lo que quien pregunta no puede ver no sale.

Una persona o un rol dichos con palabras se buscan como los buscará la acción, y la tarjeta enseña lo que encuentra,
entero: «Miembro del personal: Luis Gómez» cuando se dijo «Luis», «Rol: Estilista» cuando se dijo «estilista». Si lo
dicho vale para varias personas o para ninguna, o el rol no existe, no sale ninguna tarjeta: el asistente oye cuáles
encajan, o que no existe, y pregunta cuál. Tampoco sale tarjeta para lo que la acción va a rechazar, como que quien
solo puede retirar sus ausencias pendientes cancele la de un compañero, o aprobar o rechazar una ausencia que ya no está
pendiente: el asistente dice por qué antes del «sí». El
«sí» vale solo para lo que enseñó la tarjeta: si antes de confirmar otra
persona encaja mejor con lo dicho, no se toca nada y sale la tarjeta nueva. Al cambiar una ficha, un rol dicho por su
nombre manda sobre el que llega por su id, y la tarjeta enseña ese.

### Lo que ofrece: consultas (leen, no cambian nada; todas menos las cuentas y la ficha de la sesión se pueden seguir en vivo)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| El directorio, con búsqueda, filtros y orden por cualquier columna salvo el email y el teléfono, en páginas (hasta 100); el email y el teléfono, vacíos para quien no ve el contacto del equipo, que tampoco busca ni filtra por ellos; la tarifa por hora, vacía para quien no ve la compensación (la columna Tarifa/h y su descarga) | ver | F01, F02, F09 | `staff.member.list` |
| La ficha de una persona (sin compensación; el email y el teléfono, vacíos para quien no ve el contacto del equipo) | ver | F02, F25 | `staff.member.detail` |
| Mi ficha, con mi tarifa, mi comisión, mi email y mi teléfono | ver | F08 | `staff.member.mine` |
| La ficha de quien tiene la sesión, solo su id y su nombre: a ella atribuye Ventas «Yo» | cualquiera con sesión | SALE-F16 | `staff.member.current` |
| Tarifa, comisión y notas de RRHH, con los filtros, el orden y las páginas del directorio | ver la compensación | F21 | `staff.member.compensation` |
| La hoja de comisiones: quien puede cobrar comisión, con su ficha, su cuenta y su comisión | ver la compensación | F21 | `staff.commission.summary` |
| Lo que ha ganado cada profesional en un periodo (hoy, ayer, esta semana, este mes o dos días): vendido con lo devuelto restado, comisión y totales; dice si el negocio no tiene Ventas | ver: la fila propia; con ver la compensación y los totales del negocio, las de todo el equipo | F21 | `staff.commission.report` |
| Las cifras: fichas, activos, de baja, inactivos, ausentes hoy y solicitudes pendientes | ver | F23 | `staff.member.stats` |
| Los roles con sus miembros activos, con filtros y orden | ver | F04, F23 | `staff.role.list` |
| Un rol por su id, también retirado: lo que lee la tarjeta del asistente para nombrarlo (BASE-F97) y el rol que abre un enlace a su ventana | ver | F01, F02, F04, F07 | `staff.role.detail` |
| Los horarios de una persona con su semana | ver | F13–F15 | `staff.schedule.list` |
| Un horario con su semana y la `label` con la que lo nombra la tarjeta del asistente (BASE-F97) | ver | F14, F15 | `staff.schedule.detail` |
| La disponibilidad de una persona por días | ver | F16 | `staff.availability.for_member` |
| Las ausencias, sin motivo, con filtros y orden | ver ausencias | F17–F19 | `staff.time_off.list` |
| Una ausencia con su motivo, sus notas y quién la aprobó | ver ausencias: las propias; con ver el detalle de ausencias, cualquiera | F08, F18 | `staff.time_off.detail` |
| Una ausencia sin su motivo y con la `label` con la que la nombra la tarjeta del asistente (BASE-F97) | ver ausencias | F18, F19 | `staff.time_off.get` |
| La ausencia que el asistente va a aprobar, comprobada antes de su tarjeta como la comprueba la acción (no es herramienta del asistente) | gestionar ausencias | F18 | `staff.time_off.approvable` |
| La ausencia que el asistente va a rechazar, igual | gestionar ausencias | F18 | `staff.time_off.rejectable` |
| La ausencia que el asistente va a cancelar, igual | pedir ausencias | F19 | `staff.time_off.cancellable` |
| Quién falta hoy, con el tipo de cada ausencia en el idioma de quien pregunta | ver ausencias | F20 | `staff.time_off.today` |
| Mis ausencias, con su motivo y sus notas | ver ausencias | F08 | `staff.time_off.mine` |
| Los ajustes | ver | F22 | `staff.settings.get` |
| Las cuentas activas con acceso al negocio, también las de quien aún no ha entrado, para «Usuario del Hub» y para el asistente (id y nombre, con búsqueda o por usuario: la cuenta de una ficha que ya no tiene acceso no sale y la pantalla dice «Sin acceso a este negocio») | ver el equipo y dar de alta o editar | F03 | `staff.account.list` |
| La cuenta que el asistente va a vincular a una ficha, comprobada antes de su tarjeta como la comprueba la ficha al guardarse (no es herramienta del asistente) | dar de alta o editar | F01, F03 | `staff.account.check` |
| La persona que el asistente va a cambiar, desactivar o dar de baja, por su id o por lo dicho, buscada como la busca la acción y comprobada antes de su tarjeta (no es herramienta del asistente) | editar, o desactivar y dar de baja | F02, F05, F06 | `staff.member.find` |
| La persona de un horario o de una ausencia nuevos, por su id o por lo dicho, buscada igual (no es herramienta del asistente) | gestionar horarios, o ausencias | F13, F17 | `staff.member.holder` |
| El rol que da un cambio de ficha dicho por su nombre, comprobado antes de su tarjeta (no es herramienta del asistente) | editar | F02 | `staff.role.find` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Da de alta una ficha | dar de alta | F01, F03, F25 | `staff.member.create` |
| Da de alta hasta 100 fichas de golpe | dar de alta | F07 | `staff.member.bulk_create` |
| Cambia una ficha (solo lo enviado) | editar | F02, F03, F25 | `staff.member.update` |
| Desactiva una ficha | desactivar y dar de baja | F05 | `staff.member.deactivate` |
| Da de baja una ficha, con fecha y motivo | desactivar y dar de baja | F06 | `staff.member.terminate` |
| Crea un rol | ajustes | F04 | `staff.role.create` |
| Cambia o retira un rol | ajustes | F04 | `staff.role.update` |
| Crea un horario con su semana | ajustes | F13 | `staff.schedule.create` |
| Cambia un horario y sustituye su semana | ajustes | F14 | `staff.schedule.update` |
| Activa o desactiva un horario | ajustes | F15 | `staff.schedule.set_active` |
| Elimina un horario | ajustes | F15 | `staff.schedule.delete` |
| Registra una ausencia de cualquiera | gestionar ausencias | F17 | `staff.time_off.create` |
| Pide una ausencia propia | pedir ausencias | F24 | `staff.time_off.request` |
| Aprueba una ausencia | gestionar ausencias | F18 | `staff.time_off.approve` |
| Rechaza una ausencia | gestionar ausencias | F18 | `staff.time_off.reject` |
| Cancela una ausencia (la propia pendiente, o cualquiera con gestionar ausencias) | pedir ausencias | F19 | `staff.time_off.cancel` |
| Guarda los ajustes (solo lo enviado) | ajustes | F22 | `staff.settings.update` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Ficha nueva | Alta (una por ficha en el alta de golpe) | Cuál (`id`) | `staff.member.created` |
| Ficha cambiada | Edición con algún cambio | Cuál (`id`) | `staff.member.updated` |
| Ficha desactivada | Desactivar | Cuál (`id`) | `staff.member.deactivated` |
| Ficha dada de baja | Dar de baja | Cuál (`id`), sin el motivo | `staff.member.terminated` |
| Rol nuevo | Crear un rol | Cuál (`id`) | `staff.role.created` |
| Rol cambiado | Editar o retirar un rol con algún cambio | Cuál (`id`) | `staff.role.updated` |
| Horario nuevo | Crear un horario | El horario (`id`) y la persona (`member_id`) | `staff.schedule.created` |
| Horario cambiado | Editarlo, o activarlo o desactivarlo con cambio | El horario y la persona | `staff.schedule.updated` |
| Horario eliminado | Eliminarlo | El horario y la persona | `staff.schedule.deleted` |
| Ausencia nueva | Registrarla o pedirla | La ausencia (`id`) y la persona (`member_id`), sin el motivo | `staff.time_off.created` |
| Ausencia aprobada | Aprobar | La ausencia y la persona | `staff.time_off.approved` |
| Ausencia rechazada | Rechazar | La ausencia y la persona | `staff.time_off.rejected` |
| Ausencia cancelada | Cancelar | La ausencia y la persona | `staff.time_off.cancelled` |
| Ajustes cambiados | Guardar con algún cambio (o el primer guardado) | Nada | `staff.settings.updated` |

### A qué reacciona y lo que necesita de otras apps
No reacciona a ningún aviso y no requiere ninguna app. Para **Comisiones** pide a **Ventas**, si el
negocio la tiene, lo vendido por cada profesional en el periodo, con lo devuelto ya restado
(`sale.sale.by_staff`, leído como la plataforma: qué filas ve cada persona lo decide Personal), y se pone al día con sus avisos
de venta cobrada, anulada o devuelta (`sale.sale.completed`, `sale.sale.voided`, `sale.sale.refunded`).
Sin Ventas, Comisiones lo dice y no lista a nadie. De la plataforma usa las cuentas del negocio (para
vincular una ficha) y la zona horaria del negocio (para el «hoy»).

Quién la usa: Citas, Servicios, Control horario, Tareas y Reservas online la necesitan (encender una
enciende Personal, y Personal no se apaga mientras una de ellas siga encendida). Citas, Servicios, Control
horario y Tareas reaccionan a la baja de una persona (`staff.member.terminated`, STAFF-F06); las cuatro
se ponen al día con los cambios de las fichas, y Citas también con los de horarios y ausencias. El TPV
de Ventas lee el directorio para «Quién atiende esta cuenta» sin necesitar Personal, y Automatizaciones
ofrece la plantilla «La lista de bienvenida de alguien nuevo en el equipo» sobre el alta de una ficha
(`staff.member.created`).

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver el equipo, roles, horarios, disponibilidad, cifras, ajustes y su propia fila de Comisiones | sí | sí | sí | sí | `staff.view` |
| Ver el email y el teléfono del equipo (permiso de dato de la plataforma) | sí | sí | sí | no | `base.view_team_contact` |
| Ver tarifa, comisión y notas de RRHH, y en Comisiones las filas de todo el equipo (con los totales del negocio) | sí | sí | sí | no | `staff.view_compensation` |
| Dar de alta fichas | sí | sí | sí | no | `staff.add_member` |
| Editar fichas | sí | sí | sí | no | `staff.change_member` |
| Desactivar y dar de baja | sí | sí | no | no | `staff.delete_member` |
| Ver ausencias (sin motivo, salvo el de las propias) | sí | sí | sí | sí | `staff.view_time_off` |
| Ver el motivo y las notas de cualquier ausencia | sí | sí | sí | no | `staff.view_time_off_detail` |
| Registrar ausencias de cualquiera, aprobarlas, rechazarlas y cancelarlas | sí | sí | sí | no | `staff.manage_time_off` |
| Roles, horarios y ajustes | sí | sí | sí | no | `staff.manage_settings` |
| Pedir ausencias propias y retirar las propias pendientes | sí | sí | sí | sí | `staff.request_time_off` |

## Para quien lo mantiene

- **Orden de las listas** (`base.ordering.list_order_for`): fichas, sueldos, roles y
  ausencias van por la columna elegida y desempatan por `id`, todo en la dirección de la lista y con los vacíos al final
  en las dos: la descendente es la ascendente leída al revés, empates incluidos. Lo fija
  `test_ties_go_by_id_in_the_lists_own_direction`, por lista.
- Anatomía completa de una app (copia de `apps/demo`): `apps.py`, `models.py`, `schemas/`,
  `queries/`, `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/` y un
  `tests/test_<fichero>.py` por fichero (los de las lecturas, `test_queries_<módulo>.py`, y los de las escrituras,
  `test_services_<módulo>.py`). Las páginas viven en `frontend/` («Cómo son las páginas», abajo), `UI-REQUESTS.md`
  lista lo que se pide a `@erplora/ui` y `README.md` es la ficha de la app.
- Modelos: `Role` (el rol de catálogo), `Member` (la ficha), `Schedule` y `ScheduleDay` (el horario y
  sus días, lunes = 0; un día que no está es libre), `TimeOff` (la ausencia) y `StaffSettings` (una
  sola fila, restricción `staff_settings_singleton`). UUIDv7, sin `hub_id`.
- De `StaffSettings` solo viven tres columnas, la jornada por defecto (`default_work_start`,
  `default_work_end`, `default_break_duration`); sus reglas (`StaffSettings.workday_errors`) las aplican
  `staff.settings.update` y el admin. Las otras ocho son los ajustes retirados:
  ni el esquema ni el admin las exponen, `SettingsIn` rechaza su nombre
  (`extra="forbid"`, 422 «This field is not allowed.») y se quedan en la tabla hasta el paso de
  contract que las borre (expand/contract, PLAN-DB).
- La ficha cuelga de la persona del negocio en su propia BD, `base.HubUser` (tenencia W10), con una FK
  `SET_NULL` (columna `hub_user_id`); igual `TimeOff.approved_by` (`approved_by_hub_user_id`). Nunca de
  `settings.AUTH_USER_MODEL`, que vive en control: una FK entre dos BD no existe (lint «(h)» de
  `tests/test_guardrails.py`). «Con acceso a este negocio» es que la persona siga activa y tenga
  `Membership` en el ámbito (control). Las columnas viejas `user_id` y `approved_by_id` quedan vacías
  hasta el paso de contract que las borre (`migrations/0004_hub_users`).
- **Una cuenta, una ficha viva**: restricción parcial `staff_member_hub_user_unique` (sin las dadas de
  baja); el servicio lo comprueba antes para nombrar a quien la tiene y traduce la violación de la
  restricción (dos guardados a la vez) al mismo 409.
- **Un solo «Por defecto» por persona**: restricción parcial `staff_schedule_one_default`; el
  servicio desmarca los demás en la misma transacción.
- Dar de baja = estado `terminated`, que funciona como borrado lógico: ninguna consulta devuelve una
  ficha dada de baja, ni sus horarios ni sus ausencias.
- Las escrituras sobre una persona bloquean primero su fila (`select_for_update`): dos ausencias
  pedidas a la vez, dos aprobaciones que se solapan o una cancelación contra una aprobación esperan a la
  primera y deciden sobre lo que dejó. Aprobar, rechazar, cancelar y tocar un horario bloquean la ficha
  y luego la fila; una ficha dada de baja mientras tanto da «no existe». Hay tests con hilos de cada
  carrera.
- El «hoy» es el del reloj del negocio (`business_today()` de `queries/reads.py`, por `base.business.business_zone`,
  hub#771). Las comisiones piden las ventas por su día, que va en el mismo reloj.
- **Millares**: los importes agrupan los millares también con cuatro cifras («1.234,56 €»; `formatMoney` de
  `@erplora/ui/components`, con `useGrouping: 'always'`, porque el CLDR del español espera a cinco: hub#494).
- Dinero en unidades menores enteras de la moneda del negocio (`hourly_rate`; céntimos en euros); la
  comisión es `Decimal(5, 2)` de 0 a 100. La pantalla pinta y lee los importes con `useBusinessMoney` de
  `base` (`base.business.get`: la moneda del país y los decimales que cuenta el servidor, nunca los de
  `Intl`) desde `frontend/lib/format.ts`; si el negocio contesta con el formulario abierto, la tarifa sin
  tocar se reescribe en sus decimales. Las descripciones de los campos dicen «in cents» a propósito: es como
  `base.assistant` reconoce un importe para pintarlo como dinero en la tarjeta del asistente
  (`test_integration_assistant.py`). El importe
  de la comisión (`staff.commission.report`) es `vendido × comisión ÷ 100` en `Decimal`, redondeado a
  unidades menores enteras con `ROUND_HALF_UP` una sola vez por persona, sobre lo que Ventas le atribuye
  (`total_revenue`, que ya resta lo devuelto). Las filas pasan por `COMMISSION_LINES`
  (`queries/commissions.py`, con `Owned.counted`), y la producción se pide a Ventas como la plataforma: así la
  fila propia no pierde lo que la persona hizo en una venta que no puede abrir. Una venta nombra a su profesional por el id de su ficha
  (UUID); la cuenta (`user_id`, un entero) nunca llega a una venta, así que no hay dos identidades que
  sumar.
- Los avisos solo llevan identificadores: nunca el motivo de una baja ni de una ausencia (datos
  personales, y la baja por enfermedad es un dato de salud).
- El motivo y las notas de una ausencia son de su persona: `staff.time_off.detail` lee por `TIME_OFF_DETAILS`
  (`Owned`, declarado en `queries/time_off.py` y no en `ownership.py`, porque la ausencia la ve todo el equipo en la
  lista), que da a cada uno las suyas y todas con `staff.view_time_off_detail`; la de otra persona es el mismo 404
  que una que no existe.
- Asistente: toda operación declara `ai={"description", "risk", "asks"}` (`risk` solo en las acciones; `high`
  en editar una ficha, que puede cambiar la compensación, desactivar, dar de baja y eliminar un
  horario) y todo campo de entrada lleva `description`; las mismas descripciones salen en el OpenAPI.
  Los `asks` son 3 frases en `en` y `es` por herramienta, como las diría quien la usa (`live.E020`: Personal está
  en `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1103), con personas inventadas y nunca un dato de la QA.
  `tests/test_assistant_asks.py` comprueba que las frases reales de la QA del asistente
  (`tests/e2e/qa/probes/*-es-staff-*.json`) llegan a su herramienta entre las que ofrece un turno sin ser sus
  `asks`, y sus palabras propias (`assistant_synonyms`, en `apps.py`) leen «desactiva» como la desactivación y «pido» o «una solicitud» como la
  solicitud de una ausencia, acciones que ningún verbo del asistente nombra.
  La tarjeta de confirmación nombra cada dato por el `title` de su esquema (`gettext_noop`, con su
  `es` en el catálogo: «Semana», «Miembros del personal») o, si no lo tiene, por el `verbose_name`
  de su campo en el modelo, el que da la ficha; un dato sin ninguno sale con el nombre técnico y lo
  para `tests/test_integration_assistant.py`.
  La descripción de `staff.member.create` no manda preguntar antes: un rol que el negocio no tiene lo rechaza
  su `check` antes de la tarjeta (hub#538) y el asistente dice cuáles hay; el «ask the person before creating
  it» que llevaba hacía que preguntara en el chat (hub#1175; lo guarda `tests/test_guardrails_assistant.py`).
- La tarjeta de confirmación del asistente (BASE-F97) nombra cada registro que una escritura señala por su id con las
  marcas `refers` de `schemas/` (`A_MEMBER`, `A_ROLE`, `A_SCHEDULE`, `A_TIME_OFF`), leídas como quien pregunta.
  `staff.role.detail` y `staff.time_off.get` son lecturas internas (`ai=INTERNAL`), porque el modelo encuentra
  esos registros en sus listas. `staff.role.detail` tiene además su ruta, con la que **Roles** lee el rol que abre un
  enlace a su ventana; `staff.time_off.get` no tiene API, y existe porque la tarjeta nombra la ausencia sin su motivo
  ni sus notas, y `staff.time_off.detail` solo da la de otra persona a quien ve el detalle de todas, mientras que un empleado también
  anula su propia solicitud (STAFF-F19). Lo que no se puede leer se deja fuera:
  `tests/test_assistant_card_records.py`, y el trinquete `UNNAMED_REFERENCES` de `base/tests/test_assistant_card_values_references.py`
  impide que entre un dato sin marca.
- El admin de Django del Hub tiene **CRUD completo** sobre todos los modelos (PLAN §17),
  para el staff de la plataforma; una escritura cruda del admin no deja aviso.
- Borrar una ficha en el admin (`MemberAdmin.delete_model`, `delete_queryset` y, en POST,
  `get_deleted_objects`) bloquea antes las fichas en orden de id con `lock_members` de `services/locks.py` y
  después deja correr la cascada, y las acciones del listado van en una transacción (`response_action`):
  el mismo orden que las escrituras (la ficha primero, luego la fila hija), así que no se interbloquea
  con una escritura en curso, y lo protegido (fichajes y citas, `PROTECT`) responde como Django, «No se
  puede eliminar {nombre}» con la lista de lo protegido, en vez de un 500 (hub#66;
  `tests/test_concurrency.py` y `tests/test_admin.py`).
- Quién importa qué: Citas, Servicios, Tareas y Reservas online importan `Member` y `resolve_member` (Citas,
  además, `member_availability` y `own_member`; Tareas, `own_member` y `actor_user_id`), Control horario
  importa `Member` y los nombres de `events.py`. Lo permiten sus `requires`; ninguna escribe en Personal si
  no es por sus operaciones.
- Los avisos llegan a las apps que reaccionan por el relay del outbox del worker (`base.relay`): lo
  prueban de punta a punta `apps/task/tests/test_relay.py` (TASK-F15, hub#124), `apps/service/tests/test_relay.py`
  y `apps/appointment/tests/test_relay.py`.
- Tenencia: cada negocio tiene su propia BD, así que cada uno tiene su equipo: fichas, horarios y ausencias.
- La resta de intervalos de la disponibilidad está hecha a mano: la única librería de intervalos de
  tamaño razonable (`portion`) es un proyecto de una sola persona, y las que cumplen los criterios
  (`sympy`, `pandas`) son desproporcionadas para eso.

## Lo que queda fuera

- **Alta en lote (STAFF-F07)**: es del asistente y de la API; no tiene pantalla. Importar el equipo desde
  un fichero CSV no está: el alta a mano o por el asistente cubre a un equipo de peluquería o de sala.
- **Borrar los ocho ajustes retirados** (STAFF-F22, hub#177): sus columnas (`min_advance_booking`, `max_daily_hours`,
  `overtime_threshold`, `show_staff_photos`, `show_staff_bio`, `allow_staff_selection`, `notify_new_appointment`,
  `notify_cancellation`) y el CHECK `staff_settings_ranges` siguen en `staff_staffsettings` hasta el paso contract
  (expand/contract, PLAN-DB), con su migración reversible, una vez desplegado hub#177. Al borrarlas,
  `apps/flow/tests/test_i18n.py` (recorre las columnas de cada modelo) dirá qué entradas del catálogo de
  Automatizaciones sobran.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/staff/members`, `/staff/roles`, `/staff/time-off`, `/staff/schedules`,
  `/staff/commissions` y `/staff/settings`. El menú de `apps.py` lleva las seis, cada una con el permiso que la abre:
  Personal, Horarios y Comisiones, `staff.view`; Ausencias, `staff.view_time_off`; Roles y
  Ajustes, `staff.manage_settings`. La barra de pestañas son las entradas que la persona puede abrir
  (`useAppTabs`).
- Comisiones (`frontend/pages/CommissionsPage.vue`) sigue `staff.commission.report`: el periodo lo
  resuelve el servidor en días del negocio, y «Personalizado» envía `date_from` y `date_to`. Su 422 sale
  bajo «Hasta». Hasta 575 px el periodo es un `ion-select` (popover, `mode="md"`) con las mismas opciones
  y el mismo manejador: la fila de botones desplazable dejaba «Personalizado» fuera de pantalla a 375 y
  390 px sin que nada asomara (la ilusión de que la fila acaba ahí, la misma trampa de la barra de pestañas). Solo se suscribe quien ve la compensación. La consulta pide `sale.sale.by_staff` por su
  nombre (`live.operations.get`): Ventas ausente o apagada da `sales_available: false`.
- Listas en vivo con `useLiveList` (ventanas de 100 filas como suscripciones aparte: el servidor no da
  más de 100) y `useServerTable` (orden `columna`/`-columna`), los de `@erplora/ui/components`;
  escrituras con `useCommand`.
- Un horario nuevo solo nace «Por defecto» si la persona no tiene ya uno: un segundo (el de verano)
  no le quita la marca al habitual sin que nadie lo pida.
- Ajustes envía solo los campos que la persona tocó y cambió; lo que otra persona guarde mientras
  tanto entra en los demás campos sin pisar lo tecleado.
- El formulario de horario (`frontend/components/ScheduleFormModal.vue`) sigue `staff.settings.get` y,
  al abrir **Nuevo**, propone su jornada (`frontend/lib/scheduleForm.ts`: `defaultWeek`,
  `proposedBreak`); hasta que llega la primera lectura, los valores propuestos de Ajustes
  (`DEFAULT_WORKDAY`). Un día libre de un horario que se edita propone esa misma jornada al marcarlo.
- «Mi ficha» (STAFF-F08) es un botón de la barra de Personal para quien tiene ficha vinculada; «Mis
  ausencias» es el selector «Todas» / «Mis ausencias» de Ausencias (con el motivo), donde entra quien tiene ficha y no
  ve el motivo de todas, hasta que elige otra vista. Una fila abre `TimeOffDetailModal` (`staff.time_off.detail`, en
  vivo): en «Mis ausencias», siempre; en «Todas», solo con `staff.view_time_off_detail`. «Mi ficha» y la ausencia
  pintan sus campos con `RecordFields`.
- Los selectores de listas largas (miembro, rol, usuario del Hub) son el `Combo` de
  `@erplora/ui/components` y buscan en el servidor (`frontend/lib/pickers.ts`; «Sin rol» y «Sin acceso
  al Hub» van primero mientras no se teclea, con `asCombo`).
- Los días y las horas de los formularios y de Comisiones son `DateField` y `TimeField` de
  `@erplora/ui/components`: se eligen en el calendario o la rueda de horas de la app, en su idioma, nunca en
  el selector del dispositivo.
- Las cifras de Personal (`frontend/components/StaffFigures.vue`, `staff.member.stats`) y «Ausencias de
  hoy» (`frontend/components/AwayToday.vue`, `staff.time_off.today`) dan dentro de la app lo mismo que los
  paneles del Inicio (STAFF-G01…G05), como las cifras de Clientes y el panel de quién está fichado de
  Control horario (ATTENDANCE-F11);
  sus tarjetas rehacen el `ok-kpi` hasta que `@erplora/ui` tenga una (`UI-REQUESTS.md`).
- Los paneles del Inicio son los `widgets` de `apps.py` (`base` los sirve en `base.widget.list`): `headcount` (`kpi`), `on_leave_today` (`stat`) y `pending_time_off` (`kpi`) sobre
  `staff.member.stats`, `time_off_today` (`timeline`) sobre `staff.time_off.today` y `by_role` (`bar-list`)
  sobre `staff.role.list` (`sort=-member_count`, `limit=10`). Cada `refresh_on` es el `on=` de su consulta en
  `live.py`, y cada campo de su `map` es uno que da la consulta (`tests/test_apps.py`): un `map` que no casa
  no falla, deja el panel en blanco. El tipo de la ausencia viaja ya traducido en `leave_type_label` de
  `TimeOffOut` (propiedad `TimeOff.leave_type_label`, en el idioma activo: el de la petición o el del stream).
  Las cifras no cuentan las ausencias pendientes de una ficha dada de baja. Sin `setup` ni `bell`.
- El formulario de la ficha retira la lectura de una apertura anterior: cerrarlo mientras carga no
  deja el siguiente en «Cargando…».

## Lo que NO hace, a propósito

- **No es el acceso**: no crea cuentas, no da permisos, no guarda PIN.
- **No ficha** (entradas, salidas, horas trabajadas, horas extra) ni calcula nóminas: Comisiones da lo
  ganado en un periodo, pero ni lo paga ni lo guarda.
- **No reserva** ni mira las citas (la agenda es de Citas): al desactivar o aprobar una ausencia, las
  citas ya reservadas siguen en su fila; al dar de baja, Citas las pasa a «Sin asignar» con el aviso de
  la baja (APPOINTMENT-F25).
- **No guarda el horario del negocio** (abrir, cerrar, festivos: es de Horarios).
- **No guarda saldos** de vacaciones ni días acumulados.
- **No avisa de duplicados** de nombre, email o nº de empleado.
- **No borra ni anonimiza** una ficha: la baja la conserva.
