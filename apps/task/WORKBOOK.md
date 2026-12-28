# Workbook — Tareas (app)
Prefijo: TASK
Alcance MVP: transversal (peluquería y restaurante: la lista de cosas por hacer del equipo)
Estado de la app: completa (2026-10-21)
Lo que no entra todavía: ver «Lo que NO hace, a propósito».

> Manual de usuario y especificación de la app `task`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor
> y páginas).

## Para qué sirve y para quién

Tareas es la lista de cosas por hacer del equipo, como «limpiar el almacén» o «pedir tinte rubio». Cada tarea tiene
una persona que se encarga, una prioridad y, si quieres, una fecha límite; se agrupan en proyectos, se parten en
subtareas y llevan comentarios. Cada empleado ve las suyas y el responsable, todas.

### En detalle

Tareas es la **lista de cosas por hacer del equipo**: «limpiar el almacén», «pedir tinte rubio»,
«revisar la cámara frigorífica». Cada tarea tiene un título, una prioridad, una fecha límite y una
persona del equipo que se encarga; se agrupan en **proyectos** («Apertura del local», «Reforma de
verano»), se parten en **subtareas** y llevan un hilo de **comentarios**.

Es para el personal, no para los clientes: una incidencia de un cliente no es una tarea.

### Quién la usa y qué hace cada uno

- El **propietario**, el **administrador** y el **responsable** ven y cambian **todas** las tareas,
  las asignan, las borran y llevan los proyectos.
- El **empleado** ve y cambia **las suyas**: las que tiene asignadas y las que ha creado él. Puede
  crear tareas (también para un compañero), empezarlas, completarlas, comentarlas y añadirles
  subtareas.
- **Automatizaciones** crea tareas cuando el negocio se lo permite: por ejemplo, las automatizaciones
  que traen **Citas** (una clienta cancela y queda una tarea para llenar el hueco) y **Reservas online**
  (entra una reserva y queda una tarea para revisarla). Con el permiso de comentar, editar, cambiar el
  estado, completar o asignar, lo hace en cualquier tarea del negocio, no solo en las que creó ella.

El asistente lo usa por voz o por texto con la sesión de quien habla: «crea una tarea limpiar el
almacén para mañana y asígnala a Ana», «¿qué tareas tengo?», «completa la tarea limpiar almacén»,
«¿qué falta del proyecto apertura?».

## Referencia adoptada

**A quién se asigna una tarea y qué ve el empleado** (skill `market-decision`, 2026-10-14).

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Homebase | El responsable asigna tareas a personas, roles o al equipo, con fecha límite; cada empleado ve las suyas en la app | https://www.joinhomebase.com/industry/restaurant-task-management-app |
| 7shifts (7tasks) | Una tarea va a **un** empleado; si deja el turno, la tarea se desasigna y vuelve al equipo; solo el responsable crea y edita listas | https://kb.7shifts.com/hc/en-us/articles/32167431828243 |
| Deputy | «Tarea para otra persona»: título, miembro del equipo, fecha límite opcional; los grupos de tareas solo los crea el responsable | https://help.deputy.com/hc/en-au/articles/4689381399823 |
| Connecteam | Tareas a uno o varios empleados; el responsable gestiona las de su equipo y recibe aviso al verlas y completarlas | https://connecteam.com/task-management-app/ |
| Todoist | Un solo responsable por tarea, elegido entre los miembros del proyecto | https://todoist.com/help/articles/how-to-collaborate-with-others |
| Jira | El responsable es un usuario; se puede limitar que cada uno vea solo lo asignado o lo que reportó | https://support.atlassian.com/jira/kb/limit-users-to-only-browse-issues-assigned-to-reported-by-them-in-jira-cloud/ |
| Odoo Proyecto | Por defecto un usuario ve todas las tareas del proyecto; limitarlo a «las mías» lo piden en el foro y lo resuelven módulos de terceros | https://odoo.com/es/forum/ayuda-1/show-task-to-assigned-user-only-in-odoo-v15-199206 · https://apps.odoo.com/apps/modules/17.0/project_task_own_access |
| Business Central | El trabajo de un proyecto se asigna a recursos (personas) en las líneas de planificación | https://docs.staedean.com/business-central/docs/bc-create-resource-tasks |
| Square (foro) | Una lista «de todos» no la cumple nadie: hace falta un responsable por tarea | https://community.squareup.com/t5/Food-and-Beverage/What-is-everyone-using-for-managing-team-tasks/m-p/636031 |
| Asana (foro) | Borrar una tarea madre borra sus subtareas | https://forum.asana.com/t/automatically-deleting-subtasks-when-a-parent-task-is-deleted/627538 |

**Gana:** una tarea tiene **un** responsable, que es **una persona del equipo** (su ficha de Personal),
como en Homebase, 7shifts, Deputy, Todoist y Business Central; quien deja el equipo deja sus tareas
abiertas sin responsable (7shifts). El **empleado ve y cambia las suyas** (asignadas o creadas por
él) y el **responsable, todas**, que es lo que hacen las apps de equipos de sala y salón (Homebase,
7shifts, Deputy, Connecteam) y lo que en Odoo y Jira se acaba configurando a mano.
**Por qué las demás no:** el usuario de la cuenta no sirve, porque un profesional sin cuenta (el
caso normal en un salón) no podría tener tareas; «todos ven todo» no deja a nadie como dueño de la
tarea (foro de Square); varios responsables por tarea complica la lista sin que lo pida ningún
producto de este tamaño.

## Antes de empezar

1. Tareas necesita **Personal**: se asigna a fichas del equipo. Da de alta a las personas en
   **Personal** y, si van a entrar al Hub, vincula su ficha con su cuenta: así cada una ve «Mis
   tareas».
2. Si quieres agrupar, crea los **proyectos** en **Tareas → Proyectos** (TASK-F12).
3. «Hoy» (vencida, vence hoy, el número del día) es el día del negocio, en su zona horaria.

## Pantallas

Tareas se abre desde el menú **Tareas** y tiene dos pestañas: **Tareas** y **Proyectos**. Lo que una
persona no puede hacer no aparece, y la app lo rechaza aunque lo intente por la API o por el
asistente.

### Tareas
Aquí está la lista de tareas del equipo. En **Todas**, la tabla con su número, título, estado, prioridad, fecha
límite y responsable, que puedes buscar y filtrar; en **Mis tareas**, las abiertas que tienes asignadas, primero las
que vencen antes. Con **+** creas una tarea; desde su fila la inicias o la completas, y al tocarla se abre con sus
subtareas y sus comentarios, donde también la asignas, la editas o la borras. Si eres empleado, ves solo las tuyas.

#### Detalle
Arriba, las pestañas **Todas / Mis tareas** («Mis tareas» solo sale a quien tiene ficha vinculada). La pestaña
elegida va en la dirección: al recargar o al abrir su enlace vuelve la misma.

**Todas**: tabla con buscador «Buscar nº o título…» (nº, título, descripción, responsable, proyecto o
etiqueta), columnas **Título, Nº, Estado, Prioridad, Vence** y **Responsable**; **Proyecto** existe
pero sale al abrir la fila. Es la misma tabla en el teléfono: se ve el título y, si caben, el estado y el
vencimiento; lo demás sale al abrir la fila con su flecha. Se ordena por cualquier columna (por defecto, las más nuevas primero) y se filtra
por Nº, Título, Estado, Prioridad (las dos eligiendo de su lista), Vence (un día), Responsable y
Proyecto: los filtros esperan tras el embudo de la barra, que se pone en color con el número de
filtros puestos; 50 por página. El empleado solo ve las suyas.

- La **prioridad** sale como etiqueta de color con su nombre: Baja (gris), Media (azul), Alta
  (ámbar), Urgente (rojo).
- **Vence** sale con el formato de fecha del Hub en el idioma de la persona (`1 sept 2026`; en inglés,
  `Sep 1, 2026`): en rojo y con el texto «Vencida» si ya
  pasó, en ámbar con «Vence hoy» si es hoy; una tarea hecha o cancelada nunca sale como vencida. Sin
  fecha, un guion.
- Acciones de fila: **Detalle**, **Iniciar** (solo si está por hacer o bloqueada) y **Completar**
  (solo si sigue abierta). Iniciar y completar confirman con un aviso breve. Pulsar la fila abre la
  tarea.
- **+** abre **Nueva tarea**: **Título** (obligatorio), **Descripción**, **Prioridad** (Media por
  defecto), **Vence**, **Asignada a**, **Proyecto** y **Etiquetas**.

**Mis tareas**: las tareas **abiertas** asignadas a mí, primero las que tienen fecha (la más próxima
arriba) y después las que no, las más nuevas primero. Iniciar, asignar o comentar no mueve la
fila. La que completo desde su fila se queda en su sitio, como hecha y sin acciones, hasta que
cambio de pestaña.

#### Tarea (hoja)
Se abre sobre la lista con: **TSK-AAAAMMDD-NNNN — Título**, entero en las líneas que necesite; su estado, su
prioridad y sus etiquetas, una a una (si tiene); la descripción;
**Vence**, **Completada**, **Asignada a** («Sin asignar»), **Proyecto**, **Creada** y **Creada por**.

- **Estado**: selector con Por hacer, En curso, Bloqueada, Hecha y Cancelada; **Completar**.
- **Asignar a**: el buscador de personas activas del equipo, por nombre, y **Asignar**; **Asignármela**
  (si tengo ficha y no es mía) y **Desasignar** (si tiene responsable).
- **Editar** abre el formulario de la tarea; **Borrar** pide confirmación (solo quien puede borrar).
- **Subtareas ({n})**, cada una con su nº, título, estado y **Abrir**, que entra en ella con **Volver**
  y la ruta de números arriba; debajo, «Nueva subtarea…» y **Añadir subtarea**.
- **Comentarios ({n})**, los más nuevos arriba, cada uno con su autor y su fecha; debajo, «Añadir
  comentario…» y **Comentar**. La caja se vacía en cuanto el comentario se acepta; si se rechaza, el
  texto se queda junto al motivo.

La hoja tiene su propia dirección, también la que se abre desde **Mis tareas**: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a **Cerrar**, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado»; dentro de una subtarea no sale, porque la
dirección es la de la tarea abierta desde la lista. El atrás del navegador o del teléfono la cierra y deja la lista
como estaba.

### Proyectos
Aquí están los proyectos que agrupan las tareas, como «Apertura del local», con su código, su nombre, su color y si
están activos. Con **+** creas uno; al tocarlo se abre con sus tareas, donde cambias su nombre o su color, lo
desactivas o lo borras (sus tareas siguen, sin proyecto). Crearlos, cambiarlos y borrarlos es del responsable; el
empleado ve la lista.

#### Detalle
Tabla con buscador «Buscar código o nombre…», columnas **Nombre, Código, Color** y **Activo** (Sí /
No, filtro de lista; Código, Nombre y Color se filtran por «contiene»; los filtros, tras el embudo de la
barra); orden por cualquier columna, 50 por página. Los contadores de tareas de un proyecto cuentan solo las que quien mira puede ver. **+** abre **Nuevo proyecto**:
**Código** (obligatorio, único: «q3-audit»), **Nombre** (obligatorio) y **Color**
(opcional, #RRGGBB). Acción de fila **Abrir**; pulsar la fila hace lo mismo. Crear, editar y borrar es del
responsable; el empleado ve la lista.

#### Proyecto (hoja)
**Nombre** con su color, **Activo / Inactivo** y el **Código**; **Nombre** y **Color** editables con
**Guardar** (el código no cambia: es la clave del proyecto); **Desactivar / Activar** (no envía lo
tecleado sin guardar); **Borrar** con confirmación; **Tareas de este proyecto** con cuántas hay, una tabla por páginas
con Título, Estado y Nº, la más reciente primero y ordenable por cualquiera de las tres; «Nueva tarea…» y
**Añadir tarea**, que la crea dentro del proyecto.

La hoja tiene su propia dirección: al recargar o al abrir su enlace, también en otra pestaña, vuelve abierta, y en el
teléfono ocupa toda la pantalla. Arriba, junto a **Cerrar**, **Copiar enlace** (solo el icono) copia esa dirección y
avisa «Enlace copiado». El atrás del navegador o del teléfono la cierra y deja la lista como estaba.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado. |
| Vacío | «Sin tareas.», «Sin tareas abiertas asignadas a ti.», «Sin subtareas.», «Sin comentarios.», «Sin proyectos.» o «Este proyecto aún no tiene tareas.»; con búsqueda o filtro, «Sin resultados». |
| Error | El aviso de la tabla con «Reintentar». El rechazo de un formulario sale dentro del formulario, sin perder lo tecleado, y cada campo rechazado dice su motivo debajo y lo pierde en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888), también en los buscadores (**Asignada a** y **Proyecto**), en cuanto se elige otro. El de una acción de fila y el de la hoja salen en un aviso que flota y se va solo, sin mover la tabla. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En «Nueva tarea», «Editando tarea» y «Nuevo proyecto», el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios» cierra
la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| TASK-F01 | Crear una tarea | hecho |
| TASK-F02 | Ver y buscar las tareas | hecho |
| TASK-F03 | Ver mis tareas | hecho |
| TASK-F04 | Abrir una tarea | hecho |
| TASK-F05 | Iniciar o cambiar el estado | hecho |
| TASK-F06 | Completar una tarea | hecho |
| TASK-F07 | Asignar, reasignar o desasignar | hecho |
| TASK-F08 | Editar una tarea | hecho |
| TASK-F09 | Añadir una subtarea | hecho |
| TASK-F10 | Comentar una tarea | hecho |
| TASK-F11 | Borrar una tarea | hecho |
| TASK-F12 | Crear un proyecto | hecho |
| TASK-F13 | Abrir y cambiar un proyecto | hecho |
| TASK-F14 | Borrar un proyecto | hecho |
| TASK-F15 | Cuando alguien deja el equipo | hecho |

### TASK-F01 Crear una tarea
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, empleado, asistente, una automatización con permiso
Pantalla: Tareas
Pasos:
1. En **Tareas**, pulsa **+**: se abre **Nueva tarea**.
2. Escribe el **Título** (obligatorio, hasta 255 caracteres). Si quieres: Descripción (hasta 5000),
   Prioridad (Baja, Media, Alta, Urgente; Media por defecto), Vence (un día), Asignada a (una
   persona activa del equipo), Proyecto (el selector ofrece los activos) y Etiquetas (hasta 20, de
   hasta 50 caracteres, separadas por comas).
3. Pulsa **Crear tarea**: la tarea sale en la lista **Por hacer**, sin fecha de completada y con su número, como
   TSK-20260901-0001 (el día del negocio y un contador del día que no deja huecos).
Entra: el formulario. El asistente nombra el proyecto por su código o su nombre, la tarea madre por su
número o su título y al responsable por su nombre. Una fecha con hora se toma como su día en la zona
del negocio. Creador: quien la crea, siempre de la sesión.
Sale: la tarea; Tareas avisa de que hay una nueva (`task.task.created`).
Si falla: debajo de cada campo y sin crear nada ni gastar número: título vacío, una prioridad que no
existe, una fecha que no lo es, «Ese proyecto no existe en este negocio.», «Esa tarea no existe en
este negocio.» (la madre), «Ese miembro del personal no existe en este negocio.», «Esa persona no
está activa en el equipo.» o, por nombre, varias personas o proyectos que encajan (se dicen cuáles).
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la tarea se creó. Si vuelves a
crearla no se duplicará.»; al volver a pulsar **Crear tarea**, si ya se había creado, se queda esa, con su número. Si antes
se cambia algo y ya se había creado, no se crea otra: «La tarea TSK-20260901-0001 ya está creada, tal como estaba antes de
tus últimos cambios. Búscala en Tareas: si vuelves a crearla, saldrá otra.».
Implicados: Personal (la ficha del responsable)

### TASK-F02 Ver y buscar las tareas
Estado: hecho (servidor y pantalla)
Actor: todos; el empleado ve solo las suyas
Pantalla: Tareas (Todas)
Pasos:
1. Abre **Tareas**: la tabla sale con las más nuevas primero.
2. Busca, ordena por cualquier columna o pulsa el embudo, elige los filtros y pulsa **Aplicar**.
Entra: búsqueda (nº, título, descripción, responsable, proyecto o etiqueta) y filtros: nº, título, estado,
prioridad, abiertas o cerradas, vencidas, proyecto (id, código o nombre), responsable (id o nombre), sin responsable,
tarea madre, solo las de primer nivel, etiqueta, y rangos de vencimiento, de completada y de creación. Hasta 100 por
página.
Sale: las tareas con su proyecto, su madre, su responsable, su creador (por su nombre de Mi perfil, si no el de su
ficha de Personal, si no el de su cuenta o, sin ninguno, por lo que va antes de la @ de su correo, nunca el correo entero), cuántas
subtareas y comentarios tienen y si quien mira puede cambiarlas.
Si falla: «No se han podido cargar las tareas.» con **Reintentar**; por la API, un filtro que no existe se rechaza.
Implicados: Personal (el nombre del responsable)

### TASK-F03 Ver mis tareas
Estado: hecho (servidor y pantalla)
Actor: quien tiene ficha vinculada a su cuenta, asistente
Pantalla: Tareas (Mis tareas)
Pasos:
1. Pulsa **Mis tareas**: la pestaña va en la dirección, y su enlace la abre tal cual.
2. Salen mis tareas **abiertas** (por hacer, en curso y bloqueadas): con fecha primero, la más
   próxima arriba; luego sin fecha, las más nuevas primero.
3. La que completo desde su fila se queda en su sitio como hecha hasta que cambio de pestaña.
Entra: una búsqueda por nº, título o etiqueta y, opcionalmente, «las que vencen en los próximos N días» (solo las que
tienen fecha).
Sale: las tareas, como en TASK-F02. Sin ficha vinculada, la lista está vacía.
Si falla: nada propio.
Implicados: Personal (mi ficha)

### TASK-F04 Abrir una tarea
Estado: hecho (servidor y pantalla)
Actor: quien la ve
Pantalla: Tarea (hoja)
Pasos:
1. Pulsa la fila (o **Detalle**): se abre la hoja con la cabecera (su estado, su prioridad y sus etiquetas), la
   descripción y los datos. La hoja tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la
   abre tal cual, y el atrás la cierra.
2. Debajo, sus subtareas y sus comentarios. **Abrir** en una subtarea entra en ella; **Volver** sale.
Entra: la tarea, por id o, desde el asistente, por su número o su título.
Sale: la tarea, sus subtareas y sus comentarios; todo se sigue en vivo.
Si falla: «Esa tarea no existe en este negocio.» (también si es de otra persona y el empleado no la
ve, y desde un enlace, que deja la lista); varias tareas que encajan con el título: se dicen cuáles.
Implicados: ninguno

### TASK-F05 Iniciar o cambiar el estado
Estado: hecho (servidor y pantalla)
Actor: quien puede cambiarla (el empleado, las suyas; una automatización con permiso, cualquiera)
Pantalla: Tareas (acción **Iniciar**), Tarea (selector **Estado**)
Pasos:
1. **Iniciar** la pone **En curso**; el selector la lleva a cualquiera de los cinco estados.
2. Pasar a **Hecha** sella la fecha de completada; salir de **Hecha** la borra; los demás cambios no
   la tocan.
Entra: la tarea y el estado nuevo.
Sale: la tarea (`task.task.status_changed`; al llegar a Hecha, también `task.task.completed`).
Elegir el estado que ya tiene no cambia nada ni avisa.
Si falla: «Esa tarea no existe en este negocio.» (también la de otra persona, que el empleado no ve);
quien ve todas las tareas pero solo puede cambiar las suyas, «Solo puedes cambiar tus propias tareas.».
Implicados: FLOW-F12

### TASK-F06 Completar una tarea
Estado: hecho (servidor y pantalla)
Actor: quien puede cambiarla
Pantalla: Tareas (acción **Completar**), Tarea (botón **Completar**)
Pasos:
1. En la fila de la tarea, o en su hoja, pulsa **Completar**.
2. La tarea pasa a **Hecha** con la fecha de ahora: la lista lo dice al momento y ya no sale como
   vencida.
Entra: la tarea.
Sale: la tarea (`task.task.status_changed` y `task.task.completed`).
Si falla: si ya estaba hecha o cancelada, «Esa tarea ya está cerrada, así que se ha dejado como
estaba.»: una cancelada no se «termina» por error; para reabrirla,
se cambia el estado.
Implicados: FLOW-F12

### TASK-F07 Asignar, reasignar o desasignar
Estado: hecho (servidor y pantalla)
Actor: quien puede cambiarla
Pantalla: Tarea
Pasos:
1. Abre la tarea, busca a la persona por su nombre en **Asignar a** y pulsa **Asignar**; o pulsa
   **Asignármela**.
2. Para dejarla sin responsable, pulsa **Desasignar**: la hoja dice «Sin asignar».
Entra: la tarea y la persona (id, nombre o «a mí»); sin persona, se desasigna. Solo personas
activas o de baja temporal; nunca una ficha dada de baja o inactiva.
Sale: la tarea (`task.task.assigned`, con el responsable nuevo o vacío). Asignar a quien ya la tiene
no cambia nada ni avisa.
Si falla: «Ese miembro del personal no existe en este negocio.», «Esa persona no está activa en el
equipo.», «No tienes ficha en Personal: no se te puede asignar.» (asignármela sin ficha).
Implicados: Personal, FLOW-F12

### TASK-F08 Editar una tarea
Estado: hecho (servidor y pantalla)
Actor: quien puede cambiarla
Pantalla: Tarea (**Editar**)
Pasos:
1. Abre la tarea y pulsa **Editar**: se abre «Editando tarea — TSK-…» con sus datos.
2. Cambia el título, la descripción, la prioridad, la fecha límite, el proyecto o las etiquetas y
   pulsa **Guardar**: se envía solo lo que cambió.
Entra: lo enviado; vacío en Vence o Proyecto los quita.
Sale: la tarea (`task.task.updated`). Guardar sin cambios no avisa.
Si falla: los mismos rechazos que al crear.
Implicados: FLOW-F12

### TASK-F09 Añadir una subtarea
Estado: hecho (servidor y pantalla)
Actor: quien puede crear tareas y ve la madre
Pantalla: Tarea
Pasos:
1. Abre la tarea, escribe el título en «Nueva subtarea…» y pulsa **Añadir subtarea**: sale en la
   lista al momento, con su número, en el proyecto de la madre. Mientras se añade, el botón espera con una
   rueda y otro toque no añade otra.
2. **Abrir** en la subtarea entra en ella, con la ruta de números arriba; **Volver** sale a la madre.
Entra: el título y la madre.
Sale: la subtarea (`task.task.created`).
Si falla: el motivo dentro de la hoja; el título tecleado se queda.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la subtarea se añadió. Si
vuelves a añadirla no se duplicará.»; al volver a pulsar **Añadir subtarea**, si ya se había añadido, se queda esa.
Implicados: BASE-F05

### TASK-F10 Comentar una tarea
Estado: hecho (servidor y pantalla)
Actor: quien puede cambiarla
Pantalla: Tarea
Pasos:
1. Abre la tarea y escribe en «Añadir comentario…».
2. Pulsa **Comentar**: el comentario entra arriba del hilo con mi nombre y la hora; la caja se vacía
   (lo que tecleé mientras se enviaba se queda). Mientras se envía, el botón espera con una rueda y otro
   toque no manda otro.
Entra: la tarea y el texto (obligatorio, hasta 5000). El autor sale siempre de la sesión, y el hilo lo nombra
como al creador de la tarea (TASK-F02). El de una automatización con permiso, que comenta cualquier tarea del
negocio, sale como «anónimo».
Sale: el comentario (`task.comment.added`). El hilo es un registro: no se edita ni se borra.
Si falla: texto vacío; «Esa tarea no existe en este negocio.».
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el comentario se añadió. Si
vuelves a comentar no se duplicará.»; al volver a pulsar **Comentar**, si ya estaba en el hilo, no sale otro. Si antes se
cambia el texto y ya estaba, no se añade otro: «Tu comentario ya está puesto, tal como estaba antes de tus últimos cambios:
está en la tarea. Si vuelves a comentar, saldrá otro.».
Implicados: BASE-F05, FLOW-F12

### TASK-F11 Borrar una tarea
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente (con confirmación reforzada)
Pantalla: Tarea (**Borrar**)
Pasos:
1. Abre la tarea y pulsa **Borrar**: se pide confirmación.
2. Pulsa **Borrar** en el aviso: la tarea desaparece **con sus subtareas y sus comentarios**, y la hoja se cierra (o
   vuelve a la tarea madre, si era una subtarea abierta en ella) sin llegar a decir que la tarea ya no existe.
Entra: la tarea.
Sale: `task.task.deleted`.
Si falla: «Esa tarea no existe en este negocio.». Por el asistente, un nombre que vale para varias tareas o para
ninguna no saca tarjeta, y si antes del «sí» otra tarea encaja mejor con lo dicho no se borra nada y sale la tarjeta
nueva.
Implicados: ninguno

### TASK-F12 Crear un proyecto
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Proyectos
Pasos:
1. Pulsa **+**, escribe **Código** (hasta 40, único sin distinguir mayúsculas) y **Nombre** (hasta
   200); si quieres, **Color** (#RRGGBB). Por la API o el asistente, también un dueño (una persona
   del equipo).
2. Pulsa **Crear proyecto**: el proyecto sale **Activo**.
Entra: el código, el nombre y, si quieres, el color; por la API o el asistente, también el dueño.
Sale: el proyecto (`task.project.created`).
Si falla: «Ya hay un proyecto con ese código.» bajo el campo; un color que no es #RRGGBB dice
cómo se escribe, debajo del suyo.
Implicados: Personal (el dueño)

### TASK-F13 Abrir y cambiar un proyecto
Estado: hecho (servidor y pantalla)
Actor: todos lo abren; lo cambian el propietario, el administrador y el responsable
Pantalla: Proyecto (hoja)
Pasos:
1. Pulsa la fila (o **Abrir**): la hoja sale con su nombre, su estado, su código y sus tareas. La hoja tiene su
   propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Cambia nombre o color y **Guardar**; **Desactivar** lo saca de uso (deja de ofrecerse al crear
   tareas, sus tareas siguen); **Activar** lo devuelve.
3. **Añadir tarea** crea una tarea dentro del proyecto.
Entra: el proyecto, por id o, desde el asistente, por su código o su nombre.
Sale: el proyecto (`task.project.updated`). Guardar sin cambios no avisa.
Si falla: «Ese proyecto no existe en este negocio.» dentro de la hoja, que sigue abierta; desde el enlace de un
proyecto que ya no existe, en un aviso, y se queda la lista; con el nombre vacío, **Guardar** no envía nada y lo marca («Rellena este campo.»).
Si al añadir una tarea la respuesta del servidor no llega (la conexión se corta), un aviso dice «No hemos podido confirmar
si la tarea se creó. Si vuelves a crearla no se duplicará.» y el título se queda; al volver a pulsar **Añadir tarea**, si
ya se había creado, se queda esa.
Implicados: BASE-F05

### TASK-F14 Borrar un proyecto
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente (con confirmación reforzada)
Pantalla: Proyecto (**Borrar**)
Pasos:
1. Abre el proyecto y pulsa **Borrar**: se pide confirmación.
2. Pulsa **Borrar** en el aviso: el proyecto desaparece; **sus tareas siguen**, sin proyecto. La hoja se cierra sin
   llegar a decir que el proyecto ya no existe.
Entra: el proyecto.
Sale: `task.project.deleted`.
Si falla: «Ese proyecto no existe en este negocio.». Por el asistente, un nombre que vale para varios proyectos o para
ninguno no saca tarjeta, y si antes del «sí» otro proyecto encaja mejor con lo dicho no se borra nada y sale la tarjeta
nueva.
Implicados: ninguno

### TASK-F15 Cuando alguien deja el equipo
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Un responsable da de baja en **Personal** a una persona que tiene tareas abiertas (STAFF-F06).
2. En unos segundos, sus tareas **abiertas** (por hacer, en curso o bloqueadas) se quedan **sin
   asignar**; las hechas y las canceladas conservan su nombre.
3. En **Tareas** salen como «Sin asignar», y el responsable las reparte (TASK-F07).
Entra: la baja de la persona en Personal.
Sale: un `task.task.assigned` (responsable vacío) por tarea.
Si falla: si la persona no tenía tareas abiertas, no se hace nada; una segunda entrega del mismo aviso
tampoco cambia nada.
Implicados: Personal (STAFF-F06), TASK-F07

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien
habla) y la API, con las mismas reglas y los mismos permisos. Una tarea se nombra por su id, su número
o su título; un proyecto por su id, su código o su nombre; una persona por su id o su nombre. Si un
nombre vale para varias, se dice cuáles y se pide que elija (`task.ambiguous_task`,
`task.ambiguous_project`, `staff.ambiguous_member`). Antes de una escritura, el asistente pide confirmar con su
tarjeta (BASE-F97), que nombra cada registro como lo nombran las pantallas, nunca por su id: la tarea por su título
(«Tarea: Limpiar el almacén»), el proyecto por su nombre («Proyecto: Apertura del local») y la persona por su nombre
completo («Asignada a: Ana López»). Lo que quien pregunta no puede ver no sale: el empleado no ve nombrada una tarea
ajena, como no la ve en su lista. Una tarea dicha por su número o su título al cambiarla, cambiar su estado,
completarla, asignarla o borrarla, y un proyecto dicho por su código o su nombre al cambiarlo o borrarlo, se buscan
como los buscará la acción (el mismo título antes que uno que lo contenga, y una tarea abierta antes que una cerrada),
y la tarjeta enseña lo que se va a tocar, con su título o su nombre entero («Tarea: Llamar al proveedor» cuando se dijo
«llamar»). Si lo dicho vale para varias o para ninguna, no sale ninguna tarjeta: el asistente oye «Hay varias tareas
que se llaman «llamar»: …», con el número y el título de cada una, y pregunta cuál, o «Esa tarea no existe en este
negocio.». El «sí» vale solo para
lo que enseñó la tarjeta: si antes de confirmar alguien crea una tarea que encaja mejor con lo dicho («Llamar» cuando la
tarjeta decía «Llamar al proveedor»), no se toca nada y sale la tarjeta nueva. La tarea de un comentario, la tarea
madre, el proyecto y el responsable de una tarea nueva, el proyecto al que se pasa una tarea, la persona a la que se
asigna y el dueño de un proyecto, dichos con palabras, se buscan igual, como los buscará la acción, y la tarjeta enseña
lo que encontró, entero («Asignada a: Ana López» cuando se dijo «Ana»); si lo dicho vale para varios o para ninguno, o
la persona no está activa en el equipo, no sale tarjeta y el asistente pregunta cuál. Si la tarea o el proyecto llegan
por su identificador junto al nombre de otra u otro, la tarjeta no lee ni enseña ese nombre, que la acción no usa; y al
pasar una tarea a un proyecto dicho por su nombre, o al dar un proyecto a un dueño dicho por su nombre, que ganan a un
identificador que llegue a su lado, la tarjeta solo enseña ese proyecto o esa persona (hub#1250).

### Lo que ofrece: consultas (leen, no cambian nada; todas se pueden seguir en vivo)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las tareas, con búsqueda, filtros y orden, en páginas de hasta 100 (el empleado, las suyas) | ver | F02 | `task.task.list` |
| Mis tareas abiertas, por vencimiento | ver | F03 | `task.task.mine` |
| Una tarea | ver | F04 | `task.task.detail` |
| Las subtareas de una tarea, en orden de alta | ver | F04, F09 | `task.task.subtasks` |
| Los comentarios de una tarea, los más nuevos primero | ver | F04, F10 | `task.comment.list` |
| Los proyectos, con búsqueda, filtros, orden y cuántas tareas tienen | ver | F12, F13 | `task.project.list` |
| Un proyecto | ver | F13 | `task.project.detail` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea una tarea o una subtarea | crear | F01, F09, F13 | `task.task.create` |
| Cambia una tarea (solo lo enviado) | cambiar | F08 | `task.task.update` |
| Cambia el estado | cambiar | F05 | `task.task.set_status` |
| Completa una tarea abierta | cambiar | F06 | `task.task.complete` |
| Asigna, reasigna o desasigna | cambiar | F07 | `task.task.assign` |
| Borra una tarea con sus subtareas y comentarios | borrar | F11 | `task.task.delete` |
| Comenta una tarea | cambiar | F10 | `task.comment.add` |
| Crea un proyecto | proyectos | F12 | `task.project.create` |
| Cambia un proyecto (nombre, color, activo, dueño) | proyectos | F13 | `task.project.update` |
| Borra un proyecto (sus tareas siguen) | proyectos | F14 | `task.project.delete` |
| Desasigna las tareas abiertas de quien deja el equipo | solo la plataforma | F15 | `task.task.release_member` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Tarea nueva | Crear una tarea o una subtarea | `id`, `number`, `project_id`, `parent_id`, `assigned_to_id` | `task.task.created` |
| Tarea cambiada | Editar con algún cambio | `id` | `task.task.updated` |
| Estado cambiado | Cambiar el estado o completar | `id`, `from`, `to` | `task.task.status_changed` |
| Tarea completada | Llegar a Hecha por cualquier camino | `id` | `task.task.completed` |
| Responsable cambiado | Asignar, reasignar, desasignar o la baja de la persona | `id`, `assigned_to_id` (o vacío) | `task.task.assigned` |
| Tarea borrada | Borrar | `id`, `number` | `task.task.deleted` |
| Comentario nuevo | Comentar | `id`, `task_id` | `task.comment.added` |
| Proyecto nuevo | Crear un proyecto | `id`, `code` | `task.project.created` |
| Proyecto cambiado | Guardar, activar o desactivar con algún cambio | `id` | `task.project.updated` |
| Proyecto borrado | Borrar un proyecto | `id`, `code` | `task.project.deleted` |

Los avisos no llevan títulos, descripciones ni comentarios (texto libre que puede nombrar a un
cliente o a un compañero).

### A qué reacciona y lo que necesita de otras apps
- **Personal** (`requires = ["staff"]`): el responsable y el dueño de un proyecto son fichas de
  Personal; Tareas lee sus nombres y, al dar de baja a alguien (`staff.member.terminated`), desasigna
  sus tareas abiertas (TASK-F15: el aviso se lo entrega el relay del outbox del worker, una sola vez por
  baja). Las pantallas buscan a las personas con `staff.member.list` y
  «Asignármela» lee la ficha propia con `staff.member.mine`.
- De la plataforma: la cuenta de quien actúa (creador y autor de los comentarios) y la zona horaria
  del negocio (el «hoy»).
- Quién más la usa: **Automatizaciones** llama por su nombre a `task.task.create` y a las acciones que cambian una
  tarea, con el permiso que el negocio le concede; sus automatizaciones de fábrica de Citas y de Reservas online dejan una tarea
  (FLOW-F33). Tareas no sabe de ellas.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver las tareas propias (asignadas o creadas) y los proyectos | sí | sí | sí | sí | `task.view` |
| Ver todas las tareas | sí | sí | sí | no | `task.view_all` |
| Crear tareas y subtareas | sí | sí | sí | sí | `task.add` |
| Cambiar, asignar, completar y comentar las propias | sí | sí | sí | sí | `task.change` |
| Cambiar, asignar, completar y comentar cualquiera | sí | sí | sí | no | `task.change_all` |
| Borrar tareas | sí | sí | sí | no | `task.delete` |
| Crear, cambiar y borrar proyectos | sí | sí | sí | no | `task.manage_project` |

## Para quien lo mantiene

- Anatomía completa de una app: `apps.py`, `models.py`, `schemas/`, `queries/`, `services/`,
  `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y un `tests/test_<fichero>.py`
  por fichero, más `tests/test_integration_staff.py` con Personal de verdad y `tests/test_relay.py`, la baja
  en Personal entregada por el relay real del worker (TASK-F15, con dos negocios).
- Modelos: `Project`, `Task` (con `parent` a sí misma, `CASCADE`; `project` y `assigned_to`,
  `SET_NULL`), `Comment` (`CASCADE` con su tarea) y `TaskCounter` (un contador por día del negocio).
  UUIDv7, sin `hub_id`. `created_by` y `Comment.author` cuelgan de la persona del negocio en su BD,
  `base.HubUser` (`SET_NULL`; columnas `*_hub_user_id`, tenencia W10), como `staff.TimeOff.approved_by`;
  nunca de `settings.AUTH_USER_MODEL`, que vive en control.
- **Hecha ⇔ fecha de completada**: restricción `task_task_completed_iff_done`.
- **Número sin huecos**: `TSK-AAAAMMDD-NNNN` con el día del negocio; el contador del día se crea si
  falta (`INSERT … ON CONFLICT DO NOTHING`) y se sube con un `UPDATE` que bloquea su fila hasta el
  COMMIT de la tarea, así que dos altas a la vez esperan y un alta rechazada no gasta número.
- **Lo propio**: una tarea es de alguien si la tiene asignada (su ficha de Personal, la vinculada a su
  cuenta) o la creó él. `task.view_all` y `task.change_all` quitan el filtro. Quien no tiene a nadie detrás (una
  automatización) no tiene tareas propias: con `task.change` cambia cualquiera (`acts_for_the_business`), y
  concedérselo pide `task.change_all` (`yes_permission`). Una tarea que el
  empleado no ve da «no existe», no «no tienes permiso», por cualquier puerta (id, número o título).
  Nada de ella se cuela por otra fila: ni el número ni el título de una tarea madre ajena, ni las
  subtareas ajenas en el contador, ni las tareas ajenas en los contadores de un proyecto.
- Las escrituras sobre una tarea bloquean su fila (`select_for_update`) antes de mirar su estado.
  La que nombra a una persona (responsable de una tarea o de un proyecto) bloquea antes su ficha de
  Personal (`resolve_member(…, lock=True)`) y después la tarea o el proyecto: es el orden del «Delete»
  del admin del Hub (`lock_members` de Personal y luego lo que la nombra), así que uno espera al otro y
  nunca en círculo. Si la persona ya se borró, la escritura responde «no existe» en su campo, nunca 500.
- Las listas ordenan por su columna con los vacíos al final y desempatan por `id` en la misma dirección
  (`base.ordering.list_order_for`, como Ventas, Caja e Inventario): la fila tocada no salta
  y las páginas no repiten ni pierden filas.
- El «hoy» es `business_today` (`base.business.business_zone`, hub#779); las páginas calculan «vencida» y «vence hoy»
  en esa misma zona (`useBusinessZone`), para que la pantalla y el filtro «Vencidas» no se contradigan.
- Asistente: toda operación declara `ai={"description"…}` (`risk` solo en las acciones; `high` al
  borrar una tarea o un proyecto) y todo campo de entrada lleva `description`. Cada herramienta dice
  además sus `asks`, las frases en `en` y `es` con que una persona la pide (`live.E020`: Tareas está en
  `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1098), y los `SYNONYMS` del Hub (`base/assistant/relevance.py`) leen «tarea»
  como `task`, «proyecto» como `project` y «comenta en…» o «un comentario» como `comment` (por sus frases,
  no por la palabra: «comentario» comparte raíz con los «comensales» de Mesas). Así comentar, cambiar el
  estado, completar o cambiar un proyecto desde el chat (TASK-F05, F06, F10 y F13) llegan a su operación: las
  frases reales de la QA del asistente (`tests/e2e/qa/probes/owner-es-task-2026-11-08.json`) quedan entre las
  15 herramientas que ofrece el turno (`tests/test_assistant_asks.py`).
- La tarjeta de confirmación del asistente (BASE-F97, hub#677) nombra el registro que una escritura señala por su id
  con las marcas `refers` de `schemas/marks.py`, leídas como quien pregunta con las lecturas por id que ya existen: la
  tarea por su `title` con `task.task.detail` (`A_TASK`: el `id` de `TaskRefIn`, `parent_id` y el `task_id` de un
  comentario), el proyecto por su `name` con `task.project.detail` (`A_PROJECT`: el `id` de `ProjectRefIn` y
  `project_id`) y la persona por su `full_name` con `staff.member.detail` de Personal, que es de sus `requires`
  (`A_MEMBER`: `assigned_to_id`, `member_id` y `owner_id`). El `id` de una tarea o de un proyecto lleva el título
  con la palabra de su lista («Tarea», «Proyecto»), nunca «Registro». Sin persona detrás, sin `task.view` (o sin
  `staff.view` para una persona), una tarea que el empleado no ve, un id de otro negocio o algo que ya no está: el
  registro queda fuera, nunca su id (`tests/test_assistant_card_records.py`); el trinquete `UNNAMED_REFERENCES` de
  `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca. Dicho con palabras, cada
  dato lleva la marca de la lectura que lo busca como lo buscará su escritura, y la escritura declara esa misma
  lectura en su `check` (`base.assistant.cards.checked`): antes de dibujar la tarjeta, el turno lo busca, un nombre que
  encaja con varios o con ninguno vuelve al modelo, y la huella de la tarjeta lleva el id de lo encontrado, así que el
  «sí» vale solo para ello (hub#1208, hub#1219, hub#3364). El `task` de `TaskRefIn` y el `project` de `ProjectRefIn`
  se buscan con `task.task.detail` y `task.project.detail`; lo demás, con las ocho lecturas internas de
  `queries/said.py`, sin herramienta ni ruta, que toman sus datos con los nombres que les da su escritura (`base.E012`
  solo deja comprobar con lecturas de la propia app): `task.comment.task` (la tarea de un comentario),
  `task.task.project`, `task.task.parent` y `task.task.assignee` (el proyecto, la tarea madre y el responsable de una
  tarea nueva), `task.task.new_project` (el proyecto al que se pasa una tarea), `task.task.member` (a quién se asigna)
  y `task.project.owner` y `task.project.new_owner` (el dueño de un proyecto nuevo y el de uno que cambia). Las de una
  persona usan `active_member` de `queries/reads.py`, la misma que la escritura (una ficha viva y no inactiva de
  Personal). Cada una pide el permiso de su escritura (`task.add`, `task.change`, `task.manage_project`), nunca el de
  ver las tareas: un rol propio que puede hacer la escritura sin `task.view` tiene su tarjeta. El trinquete de los `check` está en
  `tests/test_assistant_yes_for_its_card.py` (`DECLARED_CHECKS`, que `tests/test_apps.py` exige) y la tabla de qué lee
  cada dato, en `tests/test_marks.py`. Junto al id con que la escritura toma su registro en su lugar, la tarjeta deja
  sin leer el nombre (`unless`, hub#1250), y al pasar una tarea a otro proyecto o dar un proyecto a otro dueño, al
  revés: el `project_id` junto a un `project` y el `owner_id` junto a un `owner`.
  Tareas no tiene listas cerradas sin etiqueta en sus escrituras: el estado y la prioridad salen con las de sus
  modelos.
- El admin de Django del Hub tiene **CRUD completo** sobre los cuatro modelos (PLAN §17); una
  escritura cruda del admin no deja aviso. En español nombra la tarea en femenino, como la hoja: **Creada por**,
  **Creada el** y **Actualizada el** llevan el contexto `task` (`pgettext_lazy`), porque sin él saldrían el
  «creado por» de Inventario y el masculino del proyecto; el proyecto y el comentario siguen en masculino
  (`tests/test_admin.py`, `tests/test_i18n.py`).
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD (desde el corte S5,
  hub#602): los datos de `a` no se ven en `b`.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/task/tasks` y `/task/projects`; las pestañas son las dos entradas del menú, las que la
  persona puede abrir (`useAppTabs`).
- Listas en vivo con `useLiveList` (ventanas de 100 filas, cada una su suscripción) y `useServerTable`
  (orden `columna`/`-columna`), los de `@erplora/ui/components`; escrituras con `useCommand`.
- La hoja de la tarea y la del proyecto son `ion-modal` con sus consultas en vivo; la ruta de
  subtareas abiertas (**Volver**) vive en la hoja.
- Los selectores de persona y de proyecto buscan en el servidor (`Combo` de `@erplora/ui`).
- Los iconos son los registrados en la shell: Proyectos lleva la carpeta
  (`ion:folder-outline`); los otros cuatro (`checkbox-outline` del módulo y de la pestaña Tareas,
  `open-outline`, `play-circle-outline` y `checkmark-done-outline` de las acciones de fila) esperan en
  `UI-REQUESTS.md` con su sustituto.
- Las hojas no cambian la URL (como las de Servicios y Personal): no hay enlace directo a una tarea ni a un proyecto.

## Lo que NO hace, a propósito

- **No avisa a nadie**: ni correo, ni push, ni recordatorio de vencimiento.
- **No registra tiempo**, estimaciones ni informes.
- **No corre nada programado** ni persigue tareas vencidas.
- **No adjunta ficheros**.
- **No gestiona incidencias de clientes**.
- **No edita ni borra comentarios**: el hilo es un registro.
