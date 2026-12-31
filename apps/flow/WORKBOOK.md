# Workbook — Automatizaciones (app)
Prefijo: FLOW
Alcance MVP: transversal (peluquería y restaurante: reglas «cuando pase esto, haz aquello»)
Estado de la app: completa (2026-11-01)

> Manual de usuario y especificación de la app `flow`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor
> y páginas). La app es las dos cosas: la pantalla **y** el motor. Lo que no hace está en «Lo que NO
> hace, a propósito» y «Qué queda fuera», al final.

## Para qué sirve y para quién

Automatizaciones es donde el negocio deja escritas reglas que se cumplen solas: «cuando alguien no
venga a su cita, déjame la tarea de llamarle», «cada mañana a las 9, déjame la tarea de repasar la
agenda». Se elige una hecha de la galería o se monta desde cero, se le conceden los permisos que
necesita, se prueba sin efectos, se enciende y se lee lo que hizo cada vez.

### Cómo es una automatización

Una automatización es **una columna**: arriba, **cuándo arranca** (algo que pasa en el negocio, un
horario, una fecha o solo a mano); debajo, sus **pasos**, que se hacen en orden: **Hacer algo** (una
acción de otra app, por ejemplo crear una tarea), **Consultar algo** (leer un dato de otra app),
**Solo sigue si…** (una condición: si no se cumple, la automatización termina ahí sin error) y
**Esperar** (minutos, horas o días). Arrancan solas cuando pasa lo que esperan en el negocio, a su hora o
en su fecha (FLOW-F21, F22), y también con **Ejecutar ahora**.

### Quién la usa

Solo el **propietario** y el **administrador** ven, montan y cambian las automatizaciones: una
automatización actúa en nombre del negocio sin nadie delante. El **responsable** y el **empleado** solo
contestan lo que una automatización les pregunta, en **Esperan tu respuesta** (FLOW-F29): es lo único que
ven de la app. La campana y la app instalada les avisan cuando hay algo que contestar (FLOW-F40).

### Con el asistente

Con el asistente del Hub se usa por voz o por texto, con la sesión de quien habla: «crea un flujo que al
completar una venta de más de 100 € me cree una tarea» (lo deja como **borrador**, apagado, para que lo revises,
FLOW-F17), «activa la automatización de bienvenida», «pausa la de la caja», «¿qué automatizaciones tengo?»,
«ejecuta ahora la revisión semanal», «¿por qué falló la de bienvenida?». Y una automatización también le puede
encargar un paso, sin nadie delante: **Pedírselo al asistente**, que lo hace el agente del negocio (FLOW-F37 a F39).

## Referencia adoptada

**Con qué permisos actúa una automatización y si se puede ejecutar a mano estando en pausa** (skill
`market-decision`, 2026-10-15).

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Salesforce Flow | Las automatizaciones que arrancan solas (por un registro) corren en **contexto de sistema**, sin mirar los permisos de quien las hizo | https://trailhead.salesforce.com/content/learn/modules/flow-implementation-2/grant-flow-permissions-and-context |
| HubSpot Workflows | Solo se inscribe a mano un registro si el flujo **está encendido**; apagado, no entra nada nuevo | https://knowledge.hubspot.com/workflows/manually-enroll-objects-into-workflows |
| HubSpot Workflows | Apagar para lo nuevo; lo que estaba esperando no ejecuta sus acciones | https://knowledge.hubspot.com/workflows/turn-off-workflows |
| Power Automate | Un flujo automático o programado corre con las conexiones **de su dueño**; si el dueño se va, hay que cambiarlo | https://learn.microsoft.com/power-automate/change-cloud-flow-owner |
| Power Automate (foro) | Al desactivar la cuenta del dueño, los flujos automáticos se rompieron; solo siguieron los manuales | https://powerusers.microsoft.com/t5/General-Power-Automate/Need-to-use-another-User-s-connections-on-a-Flow/m-p/1507107 |
| Power Automate | Un flujo en «Desactivado» no corre: hay que volver a activarlo | https://learn.microsoft.com/power-automate/fix-connection-failures |
| Zapier | Cada Zap usa las conexiones privadas de su dueño; el dueño tiene que tenerlas para encenderlo | https://help.zapier.com/hc/en-us/articles/8496326497037 |
| Zapier (foro de consultoría) | Un Zap hecho con la cuenta de quien se fue sigue corriendo con sus credenciales | https://alltomate.com/blogs/is-zapier-safe/ |
| Business Central | Las tareas en cola corren con la sesión de quien las dejó listas y necesitan sus permisos | https://learn.microsoft.com/en-us/dynamics365/release-plan/2023wave1/smb/dynamics365-business-central/delegated-admins-job-queue-entries-are-run-user |
| Odoo | Las acciones automáticas corren con acceso elevado (`sudo`); se recomienda no esconder con ello permisos que faltan | https://deploymonkey.com/blog/odoo-sudo-superuser-security |

**Gana:** las herramientas **dentro del producto** (Salesforce, HubSpot, Odoo)
hacen correr la automatización **como el negocio**, no como la persona que la creó; las de
integración (Zapier, Power Automate, Business Central) usan la cuenta del dueño, y sus foros cuentan
lo que pasa cuando esa persona se va. Nuestro usuario es un negocio pequeño cuyo personal cambia, así
que la automatización actúa **como el negocio**, pero **solo con las acciones que el dueño le ha
autorizado una a una**: sin permiso concedido, el paso se rechaza y el historial lo dice. Y
**ejecutar a mano exige que esté encendida** (HubSpot y Power Automate): para ver qué haría estando
apagada está **Probar**, que no ejecuta nada.
**Por qué las demás no:** con los permisos de quien la creó, la automatización deja de funcionar el
día que esa persona se va o cambia de rol, que es la queja repetida de los foros; con todos los
permisos del sistema y sin lista, una automatización mal escrita podría hacer cualquier cosa.

Frente a Zapier, Make, Power Automate, Shopify Flow, Odoo y Business Central, se queda con **una
columna** de pasos de arriba abajo y
no un lienzo de nodos (en la tablet del mostrador una columna se usa con el dedo); **sin
bifurcaciones**: un «Solo sigue si…» que no se cumple termina la automatización (eso es funcionar, no
fallar), y dos desenlaces son dos automatizaciones; **empezar por una plantilla** de la galería; y lo
que escribe el asistente nace **borrador**.

## Antes de empezar

1. Solo el **propietario** o un **administrador** abren Automatizaciones (menú **Automatizaciones**).
2. Las automatizaciones usan **avisos y acciones de otras apps**: la galería y los desplegables solo
   ofrecen los de las apps activas en el negocio. Nueve de las diez tarjetas de la galería crean una
   **tarea**, así que necesitan la app **Tareas**; sin ella la galería las esconde y dice qué falta.
3. Los horarios se leen en la hora del negocio, en su zona horaria.
4. El paso **Pedírselo al asistente** lo hace el **agente**: hace falta un plan que lo incluya y tenerlo asignado a
   Automatizaciones en la pantalla **Agente** (AGENT-F01). La app Agente se enciende sola con Automatizaciones.

Configuración inicial, paso a paso:

1. Abre **Automatizaciones** (FLOW-F01).
2. En la galería, abre una tarjeta, lee qué hará y pulsa **Usar esta** (FLOW-F04).
3. En la pestaña **Permisos** pulsa **Autorizar todo lo que necesita** (FLOW-F12).
4. Abre **Probar** y revisa lo que haría con lo último que pasó en el negocio (FLOW-F13).
5. Enciende el interruptor y pulsa **Guardar** (FLOW-F14).
6. Cuando se dispare, revísala en **Historial** (FLOW-F16).

## Pantallas

### Automatizaciones
Una sola pantalla, de arriba abajo: **Esperan tu respuesta**, con lo que te pregunta una automatización
(un responsable o un empleado solo ven esto); **Propuestas por el asistente**, con los borradores que
te escribió; **Tus automatizaciones**, con su buscador, sus filtros y el interruptor de cada una; y **la
galería**, con automatizaciones hechas para empezar y las que traen otras apps. **Nueva automatización**
y cada fila abren el editor, y **¿Cómo funciona esto?** abre la guía.

#### Lo que enseña, de arriba abajo
Menú **Automatizaciones**, una sola entrada. De arriba abajo:

- El botón **Nueva automatización**, arriba a la derecha: solo su **+**, con su nombre al pasar el ratón. En el
  teléfono va en el «⋮» de la barra, como una fila con su **+** y su nombre.
- **Esperan tu respuesta** — solo si hay alguna pregunta que puedas contestar: cada tarjeta, de qué
  automatización viene, la pregunta y sus detalles (en un cambio del asistente, además, justo debajo de la
  pregunta, lo que quiere hacer —«Anular una reserva»— y cada dato que mandaría, en palabras), a quién se le hizo, qué pasa si nadie contesta y qué hace un no, **Añadir una nota
  (opcional)**, **Aprobar** y **No** (FLOW-F29). Un responsable o un empleado,
  que solo contestan, ven solo esto: «No hay nada esperando tu respuesta.» cuando no hay nada.
- **Propuestas por el asistente** — solo si hay borradores, los que escribió el asistente cuando le
  pediste una automatización, que no hacen nada hasta que los revises y los actives; por cada uno, su
  nombre, la etiqueta «Borrador», **Revisar** y una × («Descartar») (FLOW-F18, FLOW-F19).
- **Tus automatizaciones** — solo si hay alguna. Bajo el título, el recuento («Se ven 1 de 3»). En la barra
  de la lista, como en las demás listas: el buscador «Buscar automatización…», el orden (tocadas al final,
  nombre) y el botón de filtros, que abre **Ver** (encendidas, en pausa) y **Arranca con** (algo que pasa,
  un horario, una fecha, a mano). Cada fila: casilla
  para elegirla, el nombre, cuándo arranca en palabras («Cuando se cobra una venta», «Todos los días a
  las 9:00», «Solo cuando pulses Ejecutar»), la última ejecución, la etiqueta «Activa» o «En pausa»,
  el interruptor, **Hacer una copia** y **Borrar**. Con varias elegidas, **Encenderlas** y **Ponerlas en
  pausa** (FLOW-F02, FLOW-F03).
- **La galería**, siempre debajo: elige una y pasa a ser tuya, apagada, para que la mires antes de que
  haga nada. Lleva el botón **¿Cómo funciona esto?** y las tarjetas en «Cualquier negocio», «Peluquería y
  estética» y «Bares y restaurantes»; debajo, una sección **Viene con …** por cada app que trae
  automatizaciones hechas (hoy, «Citas», «Reservas online» y «Bandeja de WhatsApp»), con sus tarjetas, su estado («Activa»,
  «En pausa», «Versión nueva», cada etiqueta en una sola línea en los tres tamaños: lo que cede el sitio es el texto
  de la tarjeta) y **Encenderla**, **Ponerla en pausa**, **Verla** y **Restaurar la de
  fábrica** (FLOW-F33 a F35); al final, la línea de lo que falta («Hay automatizaciones ocultas: necesitan
  Tareas.») (FLOW-F04).

#### Editor de automatización
Se abre al tocar una fila, al pulsar **Nueva automatización**, al usar una tarjeta o al revisar un
borrador. La flecha atrás de la barra vuelve a la lista; si hay cambios sin guardar, pregunta antes. Una
automatización guardada tiene su propia dirección: en la barra, **Copiar enlace** (solo el icono; en el teléfono, dentro
del «⋮») la copia y avisa «Enlace copiado»; una nueva no la tiene hasta que se guarda. Cabecera: el
nombre (vacío: «Automatización sin nombre»), la etiqueta «Activa»/«En pausa», el interruptor, **Probar**,
**Ejecutar ahora** y **Guardar** («Guardando…»; se puede pulsar en cuanto ha cargado lo que hace cada paso). Cuatro
pestañas:

- **Pasos**: la tarjeta del disparador («Cuando pase esto…»), los pasos en columna, cada uno con su asa
  para arrastrar y × (las esperas y los «Solo sigue si…» son tiras estrechas; el resto, tarjetas que se
  despliegan al tocarlas; dentro, **Más opciones**: «Solo si…» y «Si falla, sigue», FLOW-F25), y los
  botones para añadir: **Hacer algo**, **Consultar algo**, **Solo sigue
  si…**, **Esperar**, **Enviar un mensaje** (FLOW-F31 y F32, con la Bandeja de WhatsApp), **Llamar a otro sistema**
  (FLOW-F27), **Preguntar antes a alguien** (FLOW-F28) y **Pedírselo al asistente** (FLOW-F37). Sin pasos: «Todavía no hay pasos. Añade lo primero que debe hacer esta
  automatización.»
- **Probar**: lo que haría con lo último que pasó, sin hacer nada (FLOW-F13).
- **Permisos**: una automatización se ejecuta con sus propios permisos, nunca con los tuyos, y nada de
  lo que pide ocurre hasta que lo autorices. Las filas «Falta tu permiso» o «Autorizado» y
  **Autorizar todo lo que necesita** (FLOW-F12).
- **Historial**: las ejecuciones, las más recientes primero y las paradas por error arriba (FLOW-F16);
  una parada por un error en un paso lleva **Reanudar desde el paso que falló** (FLOW-F24).

#### Guía
Botón **¿Cómo funciona esto?** de la galería. «Cómo funcionan las automatizaciones», con cinco
apartados: «Qué es una automatización», «Tu primera automatización, paso a paso», «Los permisos: por
qué hay que decir que sí», «Cómo saber si funcionó» y «Lo que todavía no puede hacer». La flecha atrás de
la barra vuelve a las automatizaciones (FLOW-F08).

## Estados de cada pantalla

| Estado | Qué se ve |
|---|---|
| Cargando | «Cargando…» encima de la galería hasta que llegan las preguntas, los borradores y la lista; la lista, con su indicador; el editor, «Cargando…»; «¿Qué dato?», «Cargando…» hasta que llegan las acciones de las apps, y entonces los datos de los pasos anteriores, sin cerrarla |
| Vacío | Sin automatizaciones, solo la galería; sin pasos, «Todavía no hay pasos…»; sin ejecuciones, «Todavía no se ha ejecutado.» |
| Sin resultados | «Aquí no hay nada que encaje con eso.» y **Volver a verlas todas** |
| Error | El mensaje en rojo encima, con **Reintentar** en la lista; un fallo al guardar, encender, copiar o borrar dice qué no encaja y no cambia nada (desde la lista, en un aviso que flota, sin moverla); si no se puede leer lo que pueden usar las automatizaciones (avisos y acciones), «No se ha podido leer lo que pueden usar aquí las automatizaciones.» con **Reintentar**, también dentro de «¿Qué dato?» |
| Reconectando | «Reconectando…» mientras vuelve el directo; lo pintado se queda |
| Sin permiso | «No tienes permiso» en lugar de la pantalla |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26) |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| FLOW-F01 | Entrar en Automatizaciones | hecho |
| FLOW-F02 | Ver, buscar y ordenar las automatizaciones | hecho |
| FLOW-F03 | Encender o pausar desde la lista, una o varias | hecho |
| FLOW-F04 | Crear una automatización desde una tarjeta de la galería | hecho |
| FLOW-F05 | Llegar a una tarjeta desde otro sitio | hecho |
| FLOW-F06 | Hacer una copia | hecho |
| FLOW-F07 | Borrar una automatización | hecho |
| FLOW-F08 | Leer la guía | hecho |
| FLOW-F09 | Crear una automatización desde cero | hecho |
| FLOW-F10 | Elegir cuándo arranca | hecho |
| FLOW-F11 | Añadir, ordenar y rellenar los pasos | hecho |
| FLOW-F12 | Conceder y retirar los permisos | hecho |
| FLOW-F13 | Probar sin que haga nada | hecho |
| FLOW-F14 | Guardar y encender desde el editor | hecho |
| FLOW-F15 | Ejecutar a mano | hecho |
| FLOW-F16 | Ver qué hizo y por qué falló | hecho |
| FLOW-F17 | Pedirle al asistente una automatización | hecho |
| FLOW-F18 | Revisar un borrador del asistente y crearlo | hecho |
| FLOW-F19 | Descartar un borrador del asistente | hecho |
| FLOW-F20 | Otra app pregunta si una automatización ya está montada | hecho |
| FLOW-F21 | Cuando pasa algo en el negocio, la automatización arranca | hecho |
| FLOW-F22 | Cuando llega la hora, la automatización arranca | hecho |
| FLOW-F23 | Cuando acaba una espera, la automatización sigue | hecho |
| FLOW-F24 | Reanudar una ejecución desde el paso que falló | hecho |
| FLOW-F25 | «Solo si…» y «Si falla, sigue» en cada paso | hecho |
| FLOW-F26 | Guardar secretos que no se pueden volver a leer | hecho |
| FLOW-F27 | Llamar a otro sistema | hecho |
| FLOW-F28 | Preguntar antes a alguien | hecho |
| FLOW-F29 | Contestar lo que pregunta una automatización | hecho |
| FLOW-F30 | Cerrar lo que nadie contestó a tiempo | hecho |
| FLOW-F31 | Mandar un mensaje a un cliente | hecho |
| FLOW-F32 | Poner una foto, un vídeo o un PDF en la cabecera de un WhatsApp | hecho |
| FLOW-F33 | Encender una automatización que trae otra app | hecho |
| FLOW-F34 | Poner en pausa una automatización que trae otra app, sin borrarla | hecho |
| FLOW-F35 | Restaurar la versión de fábrica de una automatización que trae otra app | hecho |
| FLOW-F36 | Reparar una automatización montada con un fallo que su app ya corrigió | hecho |
| FLOW-F37 | Paso «Pedírselo al asistente» | hecho |
| FLOW-F38 | El asistente hace el paso que le toca dentro de una automatización | hecho |
| FLOW-F39 | El SaaS atiende el paso de IA de una automatización | hecho |
| FLOW-F40 | Enterarse de que una automatización espera tu respuesta | hecho |

### FLOW-F01 Entrar en Automatizaciones
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Automatizaciones
Pasos:
1. Abre **Automatizaciones** en el menú.
2. Salen los borradores del asistente (si hay), tus automatizaciones (si hay) y la galería. Mientras se
   leen, «Cargando…» encima de la galería, nunca la galería sola como si no hubiera nada.
Entra: la sesión.
Sale: nada guardado.
Si falla: sin permiso, «No tienes permiso»; con la app apagada, «Esta app no está disponible en este
negocio»; cualquier otro fallo, en rojo con **Reintentar**. Un responsable o un empleado solo ven
**Esperan tu respuesta**, con lo que una automatización les pregunta.
Implicados: FLOW-F02, FLOW-F04, FLOW-F18

### FLOW-F02 Ver, buscar y ordenar las automatizaciones
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. En **Tus automatizaciones** cada fila dice el nombre, cuándo arranca en palabras, cuándo se ejecutó
   por última vez y cómo acabó, y si está «Activa» o «En pausa». Un nombre largo se lee entero, nunca
   partido a media palabra: en los tres tamaños ocupa en su fila las líneas que necesita, cortadas entre
   palabras, y sale también al dejar el puntero encima.
2. Escribe en el buscador (nombre, el aviso que la arranca o las acciones que hace) o, con el botón de
   filtros, filtra por **Ver** y **Arranca con**; ordena por **Últimas tocadas primero** o **Nombre**, o
   toca la cabecera **Nombre**, que ordena de la A a la Z y, otra vez, al revés. En el escritorio el
   buscador, el orden y el botón de filtros caben en una línea; en el teléfono el buscador va en su propia
   línea y lo demás debajo. Lo buscado, filtrado y ordenado va en la dirección: al recargar, al volver atrás
   o al abrir el enlace, la lista sale igual.
3. Sin resultados: «Aquí no hay nada que encaje con eso.» y **Volver a verlas todas**.
4. Toca una fila para abrirla en el editor. La automatización tiene su propia dirección: con **Copiar enlace**, en la
   barra, se manda a otra persona, que la abre tal cual.
5. Con **Descargar** de la barra de la tabla baja la lista tal como está buscada, filtrada y ordenada, en Excel, PDF o
   CSV: el nombre, cuándo arranca, cuándo se ejecutó por última vez, cómo acabó y su estado, con las palabras de su
   fila: «Terminó bien», «Se paró por un error»…, y «Activa», «En pausa» o «Sin terminar».
Entra: las automatizaciones del negocio, en páginas de hasta 100.
Sale: nada guardado. La lista se actualiza sola cuando alguien cambia una o termina una ejecución.
Si falla: si no se puede leer la lista, el mensaje en rojo arriba con **Reintentar**; lo que ya estaba
pintado se queda.
Implicados: FLOW-F01, FLOW-F03, FLOW-F06, FLOW-F07, BASE-F138

### FLOW-F03 Encender o pausar desde la lista, una o varias
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. Mueve el interruptor de una fila: se guarda al momento y la etiqueta pasa a «Activa» o «En pausa».
2. Para varias: marca sus casillas y pulsa **Encenderlas** o **Ponerlas en pausa**. Una marcada que se borra o
   deja de estar en la lista sale también de la selección.
3. Encender una a la que le faltan permisos avisa: «Encendida, pero aún no tiene los permisos que pide:
   no hará nada hasta que se los concedas en la pestaña Permisos.»
Entra: la automatización (por voz, por su nombre: «activa la automatización de bienvenida»). Antes de
encenderla o pausarla, la tarjeta del asistente la nombra «Automatización: Bienvenida», por su nombre y
nunca por su código.
Sale: encendida o en pausa (`flow.flow.enabled`, `flow.flow.paused`). Al pausarla deja de arrancar;
una ejecución que espera se cancela al despertar si sigue en pausa (si se vuelve a encender antes,
sigue). Un horario que se enciende cuenta desde ese momento: no recupera lo que pasó mientras estaba
en pausa.
Si falla: el mensaje en rojo arriba; la fila sigue como estaba.
Implicados: FLOW-F12, FLOW-F14, FLOW-F22, FLOW-F23

### FLOW-F04 Crear una automatización desde una tarjeta de la galería
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Automatizaciones
Pasos:
1. En la galería, toca una tarjeta: se despliega (una a la vez) con la frase de lo que hará, «Lo que
   decides tú» y «Lo que te va a pedir permiso para hacer», cada permiso con su explicación.
2. Si ya hay una automatización encendida que arranca con el mismo aviso, avisa: «Ojo: «…» ya se
   dispara con lo mismo.»
3. Pulsa **Usar esta** («Se crea en pausa. No pasa nada hasta que la enciendas.»). Mientras se crea y hasta
   que se abre su editor, el botón espera con una rueda y otro toque no hace nada: un doble toque crea una.
4. Se abre el editor de la nueva, en pausa, en la pestaña **Permisos**. Después, concede sus permisos,
   pruébala y enciéndela.
5. Si ya hay una automatización creada con esa tarjeta, la tarjeta lleva su estado, «Activa», «En pausa»
   o «Sin terminar» (sin permisos), y el primer botón es **Verla**, que abre esa; **Usar esta** sigue
   disponible y crea una segunda. La tarjeta solo reconoce la que se creó con ella, aunque después se le
   cambie el nombre, el horario o lo que hace. Otra que arranca con el mismo aviso y hace lo mismo no es la
   suya (si está encendida, la nombra el aviso del paso 2), y una copia tampoco.
Entra: las diez tarjetas: siete de «Cualquier negocio», dos de «Peluquería y estética» y una de «Bares
y restaurantes». Una tarjeta se esconde si falta una app de las que usa, y debajo de la galería se dice
cuál.
Sale: una automatización nueva, **en pausa y sin permisos**, con el nombre y los valores de la tarjeta
(esperar un día, 100,00 €, seis personas…).
Si falla: el mensaje en rojo dentro de la tarjeta; no se crea nada. Si la respuesta del servidor no llega (la conexión
se corta), dentro de la tarjeta: «No hemos podido confirmar si la automatización se creó. Si vuelves a usarla no se
duplicará.»; al volver a pulsar **Usar esta** en esa tarjeta, si ya se había creado, se abre esa y no se crea otra.
Implicados: FLOW-F05, FLOW-F08, FLOW-F12, FLOW-F13, FLOW-F14

Las diez tarjetas de la galería, con su sector, cuándo arrancan y qué hacen.

| Tarjeta | Sector | Arranca | Hace |
|---|---|---|---|
| Dar la bienvenida a un cliente nuevo | cualquiera | Se crea una ficha de cliente | Espera un día y deja la tarea de darle la bienvenida |
| Apuntar las ventas grandes en la ficha | cualquiera | Se cobra una venta | Solo si tiene cliente y pasa de 100,00 €: apunta una nota en su ficha |
| La lista de bienvenida de alguien nuevo en el equipo | cualquiera | Se da de alta a alguien en Personal | Deja la tarea de preparar su primer día |
| Revisar la caja al cerrarla | cualquiera | Se cierra una caja | Deja la tarea de revisar el cierre |
| Enterarte cuando Hacienda rechaza un registro | cualquiera | VeriFactu marca un registro como rechazado | Deja una tarea urgente |
| Repasar la semana el viernes | cualquiera | Los viernes a las 18:00 | Deja la tarea de repasar la semana |
| Revisar la agenda cada mañana | peluquería | Todos los días a las 9:00 | Deja la tarea de repasar la agenda |
| Llamar a quien no vino | peluquería | Una cita se marca como «no vino» | Deja una tarea urgente de llamarle |
| Preparar las mesas de grupos grandes | restaurante | Entra una reserva | Solo si son seis o más: deja la tarea de prepararla |
| Avisar de una venta grande | cualquiera | Se cobra una venta | Solo si pasa de 100,00 €: deja una tarea |

### FLOW-F05 Llegar a una tarjeta desde otro sitio
Estado: hecho (pantalla)
Actor: propietario, administrador
Pantalla: Automatizaciones
Pasos:
1. Abre un atajo a una automatización de la galería (un enlace guardado o el que ofrezca otra app; hoy
   ninguna app del Hub lo ofrece todavía): se abre **Automatizaciones** con esa tarjeta desplegada y a
   la vista, y ahí sigue mientras termina de cargar lo que tiene encima, hasta que tocas la pantalla.
2. Si vuelve a tocar un atajo con la pantalla ya abierta, se despliega la tarjeta nueva.
3. Un atajo a una tarjeta que no existe o está escondida enseña la galería sin abrir nada.
Entra: la tarjeta que nombra el atajo.
Sale: nada guardado.
Si falla: sin permiso, «No tienes permiso»; con la app apagada, «Esta app no está disponible en este
negocio»; una tarjeta que no se puede usar aquí no se abre.
Implicados: FLOW-F04, FLOW-F20

### FLOW-F06 Hacer una copia
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. En la fila, pulsa **Hacer una copia**. Mientras se copia, el botón espera con una rueda y otro toque no hace
   otra copia.
2. Sale «Copia de …» (o «Copia de … (2)») en la lista, en pausa, y el aviso «Copiada, y la copia está en
   pausa. No lleva ninguno de los permisos de la original: concédele lo que necesite antes de
   encenderla.».
Entra: la automatización que se copia (por voz, por su nombre; la tarjeta del asistente la nombra como
«Automatización: …», por su nombre y nunca por su código).
Sale: una automatización nueva con los mismos pasos, en pausa, sin permisos y sin historial
(`flow.flow.created`).
Si falla: el mensaje en rojo arriba; no se crea nada. Si la respuesta del servidor no llega (la conexión se corta):
«No hemos podido confirmar si la copia se hizo. Si vuelves a copiarla no se duplicará.»; al volver a pulsar **Hacer una
copia** en esa fila, si ya se había hecho, se queda esa y no sale otra «Copia de … (2)».
Implicados: FLOW-F02, FLOW-F12

### FLOW-F07 Borrar una automatización
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. En la fila, pulsa **Borrar**.
2. Confirma: «¿Borrar «…»? Esto no se puede deshacer.» con **Sí, bórrala** o **Déjala**.
Entra: la automatización que se borra (por voz, por su nombre, y siempre con la confirmación: la tarjeta del
asistente la nombra como «Automatización: …», por su nombre y nunca por su código).
Sale: la automatización deja de arrancar al momento y sale de la lista; lo que esperaba se cancela al
momento; su historial se conserva (`flow.flow.deleted`).
Si falla: el mensaje en rojo arriba; la fila sigue.
Implicados: FLOW-F02, FLOW-F16, FLOW-F23

### FLOW-F08 Leer la guía
Estado: hecho (pantalla)
Actor: propietario, administrador
Pantalla: Guía
Operaciones: ninguna
Pasos:
1. En la galería, pulsa **¿Cómo funciona esto?**.
2. Lee los cinco apartados. «Lo que todavía no puede hacer» dice lo que de verdad falta: bifurcaciones,
   contar hacia atrás desde una fecha del aviso, que los mensajes a un cliente salen solo por WhatsApp (no por
   correo), y que el asistente solo escribe borradores.
3. La flecha atrás de la barra vuelve a las automatizaciones.
Entra: nada; los textos van dentro de la app.
Sale: nada guardado.
Si falla: no lee nada del negocio; sin permiso, «No tienes permiso».
Implicados: FLOW-F04, FLOW-F21

### FLOW-F09 Crear una automatización desde cero
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. En **Automatizaciones** pulsa **Nueva automatización**.
2. Se abre el editor vacío: «Automatización sin nombre», «En pausa», el disparador «Solo cuando pulses
   Ejecutar» y «Todavía no hay pasos…». También al volver tras salir a otra pantalla con una automatización nueva a
   medias: lo que tenía se descartó al salir.
3. Escribe el nombre, elige cuándo arranca y añade los pasos.
4. Pulsa **Guardar**: sale «Guardada.» y el editor sigue abierto sobre ella; ya se le pueden conceder
   permisos.
Entra: lo que escribe en el editor y lo que pueden usar las automatizaciones del negocio (avisos y
acciones de sus apps activas).
Sale: una automatización nueva, en pausa salvo que se haya encendido el interruptor antes de guardar, y
sin permisos (`flow.flow.created`). Sin nombre se guarda como «Automatización sin nombre».
Si falla: lo que no encaja, en rojo y junto al paso que lo tiene («Elige qué tiene que hacer este
paso.», «Eso no pasa en este negocio: «…».», «Esa fecha y hora ya ha pasado.»…); no se guarda nada. Cada
motivo se quita en cuanto se corrige, aunque otro paso diga lo mismo, y el aviso de arriba con el primer cambio; al quitar o mover un paso, los de los pasos.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la automatización se creó. Si
vuelves a guardar no se duplicará.»; al volver a pulsar **Guardar**, si ya se había creado, el editor sigue sobre esa y no
se crea otra igual. Si antes se cambia algo y ya se había creado, no se crea nada más: «La automatización Pedido semanal
ya se creó, tal como estaba antes de tus últimos cambios. Búscala en Automatizaciones: si vuelves a guardar se creará
otra.».
Implicados: FLOW-F10, FLOW-F11, FLOW-F12, FLOW-F14

### FLOW-F10 Elegir cuándo arranca
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Toca la tarjeta «Cuando pase esto…», en cualquier punto (como la de un paso), y elige:
   - **Pasa algo**: en «Elige qué pasa», los avisos de las apps activas del negocio, dichos en palabras
     («se cobra una venta», «se crea una ficha de cliente», «una cita se marca como no vino»…), con la
     palabra de la app que los tiene («se crea un cambio temporal», como en Horarios), por lo que pasa de verdad
     («las citas de un cliente pasan a otra ficha, al unir dos», no «una cita cambia de profesional»), con el
     nombre de esa app debajo de cada uno y nunca su código, y con buscador. No salen los que solo anota la
     plataforma, que no arrancan nada: la limpieza de las impresiones antiguas y lo que devuelve una
     recuperación desde una copia aparte («se recupera una cita»). Debajo, **Solo cuando…**: condiciones
     sobre los datos del aviso («el total es mayor que 10000»); sin ellas arranca sola con cada aviso. Un dato
     que solo toma los valores de una lista que su app declara (la dirección y el origen de un mensaje de
     WhatsApp, el estado de una reserva, el tipo de documento y la forma de pago de una venta) se compara eligiendo
     en esa lista por sus nombres («Del cliente», «En vivo», «Confirmada», «Factura», «Tarjeta»), uno o varios con
     «uno de», nunca escribiendo el valor como lo guarda la app. Un valor ya guardado que no está en la lista (lo que
     alguien escribió a mano antes de que hubiera lista) se conserva: se ve en su fila y en la línea de la condición
     como «Tarjeta (no está en la lista)», para no confundirlo con la «Tarjeta» de la lista; nada lo cambia solo, y
     desaparece al elegir otro o, con «uno de», al desmarcarlo. Si el aviso elegido aún no ha pasado nunca en el
     negocio, no hay datos suyos que elegir: junto a la condición se lee «Lo que arranca esta automatización aún no
     ha pasado en tu negocio. Cuando pase, podrás elegir aquí sus datos.» y «Dato» no se abre vacía. Los valores de la lista salen con esas mismas
     palabras en «Probar», en la línea de un paso de condición, en el ejemplo de «¿Qué dato?», en el Historial y en la
     tarjeta del asistente.
   - **Según un horario**: «Cada cuánto» (todos los días, todas las semanas, todos los meses), el día de
     la semana o del mes si toca, y la hora, en la hora del negocio. Un día del mes que no existe (el 31
     en abril) se salta ese mes.
   - **Una vez, en una fecha y hora**.
   - **Solo a mano**: no arranca sola; se ejecuta con **Ejecutar ahora**.
2. La tarjeta resume lo elegido («Cuando se cobra una venta», «Todos los viernes a las 18:00»…).
Entra: los avisos de las apps activas.
Sale: el disparador, al **Guardar**.
Si falla: un aviso que no existe en el negocio, un horario sin hora, una fecha pasada o una condición de
«Solo cuando…» sin su «Dato» los rechaza el servidor al guardar, junto al campo. Una condición sobre un dato que no
trajo la última vez que pasó ese aviso en el negocio queda marcada debajo («La última vez que pasó «se crea una ficha de
cliente» no trajo «Nombre de la forma de pago». Si no lo trae nunca, elige otro dato o quítalo.»), y al cambiar lo que
la arranca se abre la tarjeta o el primer paso que lee un dato así; lo que traen los dos avisos no se marca. Se guarda
igual, porque un aviso no trae siempre lo mismo («cambia una reserva» solo trae lo que cambió); si ese aviso aún no ha
pasado en el negocio, no se marca nada. Al cambiar el «Dato» de una fila, el valor elegido en la lista del dato anterior
se quita («Total igual a» se queda sin valor, nunca «Card»); lo escrito a mano se conserva. El valor de una condición escrito
como cifra se lee como los importes del Hub: «1.000,50» es mil con cincuenta. «1.000», que en español se puede leer de
dos maneras, no se guarda: al pulsar **Guardar** se lee «Revisa los datos marcados.» y, bajo la condición, «Esta cifra
se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.»,
hasta que se escribe de una sola manera («1000» o «1»). Lo mismo en un paso «Solo sigue si…» y en «Solo si…» de un
paso. La fecha solo se mira si
cambia: una automatización «Una vez» que ya se disparó se puede renombrar o pausar. Si la app de un aviso ya guardado se apaga después, la
automatización se conserva como estaba; mientras esté apagada no empieza con avisos nuevos de esa app. Al
volver a encenderla, sus avisos vuelven a poder arrancarla. Mientras tanto, el editor lo dice junto al aviso
(«Su app, Tareas, está apagada en este negocio: enciéndela en Apps o elige otro aviso.») y guardar desde él lo
rechaza con ese mismo motivo, nunca con «no existe».
Implicados: FLOW-F21, FLOW-F22, FLOW-F15

### FLOW-F11 Añadir, ordenar y rellenar los pasos
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Pulsa un botón de añadir; el paso sale al final, abierto. Arrastra el asa para cambiar el orden; ×
   lo quita.
2. Rellena su formulario. Un dato que solo admite unos valores (la prioridad de una tarea, el estado que busca una
   consulta) se elige en una lista por sus nombres («Baja», «Media», «Alta», «Urgente»), y uno de sí o no entre
   «Sí» y «No», nunca escribiendo el valor como lo guarda la acción («true»); **Insertar un dato** pone en su lugar
   un dato de la automatización. Un día, una hora o las dos cosas («Vence» de «Crear una tarea») se eligen con el
   calendario y la rueda de horas de los demás formularios. Un dato que es un número admite los decimales con coma o con punto («2,5» o «2.5»)
   y se lee como los importes del Hub: «1.000,50» es mil con cincuenta. En uno que es un número entero (los comensales de
   una mesa, unos minutos), «1.000» es mil, como en los demás campos de número entero del Hub. Un dato que es un texto
   («1.000» en el título de una tarea) se guarda tal como se escribe.
   - **Hacer algo**: «Qué hacer» (una acción de las apps activas, elegida de una lista con buscador:
     «Crear una tarea», «Apuntar una nota en un cliente»…, con el nombre de su app debajo de cada una y
     nunca su código) y «Con esta información»: un campo por cada dato que la acción pide (los
     obligatorios marcados) y **Añadir información** para los opcionales, cada uno una sola vez. La clave
     con la que una acción evita guardar dos veces lo mismo tras un corte no sale nunca: la pone quien
     escribe, una por vez, y fija haría que solo la primera ejecución creara algo. Un registro
     que la acción toma por su id o por las palabras con que se dice (el proyecto, la tarea superior y la
     persona que la hace de «Crear una tarea», la tarea de «Completar una tarea», el cliente de una cita, la
     factura por su número, la sesión de caja) es un solo campo con el nombre de sus palabras («Proyecto»,
     «Quién la hace», «Tarea», nunca «Id»): lo que se escribe («Marketing») vale como su nombre, su código o
     su número, y un dato insertado solo que es un id (el cliente del aviso, el que encontró un paso anterior)
     vale como el registro por su id, sin que el campo cambie de nombre. Un dato que admite varios valores (las
     etiquetas de una tarea, los servicios de una cita, los alérgenos de un producto) se rellena uno a uno, cada
     valor en su caja, con **Añadir otro valor** y × para quitarlo; si se inserta un dato que ya es una lista, cuentan
     todos sus valores. Lo que lleva filas con varios datos dentro (las líneas de un presupuesto) no se escribe: no
     sale en **Añadir información** y, si la acción lo pide, solo admite un dato insertado («Aquí solo cabe un dato
     de la automatización.»).
   - **Consultar algo**: «Qué consultar» (una consulta de las apps activas, elegida igual: «Buscar
     conversaciones de WhatsApp», con «Bandeja de WhatsApp» debajo), sus datos y «Qué guardar»
     («La primera fila que encuentre, campo a campo» o «Solo cuántas hay»). Si no encuentra nada, la
     automatización sigue; para pararla, se añade después un «Solo sigue si…» sobre «Encontró algo».
   - **Solo sigue si…**: una o varias filas «Dato», «Es» («igual a», «distinto de», «uno de», «está
     presente», «contiene», «mayor que», «mayor o igual que», «menor que», «menor o igual que») y
     «Valor», con **Añadir una condición**. El «Valor» se escribe o, con **Insertar un dato**, es otro
     dato de la automatización (el total del aviso frente al mínimo que leyó una consulta), y entonces
     sale como pastilla con «Quitar este dato». Un número con decimales se escribe con coma o con punto («2,5» y
     «2.5» son dos y medio) y se vuelve a ver con la marca del idioma; en «uno de», los valores se separan con comas o,
     si alguno lleva decimales, con punto y coma («2,5; 3»); «contiene» busca el texto tal como se escribe. Un dato que es un sí o un no (lo que deja un paso, como
     «Falló» o el «Activo» del cliente que encontró una consulta, o uno del aviso que llega así, como «Por cliente») se
     compara con «Sí» o «No», elegido, o con los dos en «uno de»; uno guardado antes con «Sí» o «No» escritos a mano
     se cumple igual y se abre ya elegido. Y uno que deja
     un paso y solo toma los valores de una lista (la prioridad y el estado de una tarea), eligiendo en ella por sus
     nombres («Prioridad igual a Alta»), como los del aviso; las
     condiciones del «Solo cuando…» del disparador son las mismas filas. Si no se cumplen todas, la
     automatización termina ahí sin error. Cerrado, el paso dice sus condiciones en una línea («Solo sigue si
     Total mayor que 10000»), como el «Solo si:» de un paso y la tarjeta del asistente, con cada valor en
     palabras: un sí o un no como «sí» o «no», un número con decimales con la marca del idioma («Stock menor que
     2,5») y un texto vacío como «vacío» («Texto distinto de vacío»), nunca un hueco.
   - **Esperar**: «Cuánto» y la unidad (minutos, horas o días), contado desde el paso anterior; de un
     minuto a 30 días.
3. En cada valor, el **+** de **Insertar un dato** (solo su icono, con su nombre al pasar el ratón) abre
   «¿Qué dato?», con los datos del aviso y un ejemplo real del
   negocio al lado (el último aviso de ese tipo; un sí o un no como «Sí» o «No», una fecha y una hora a la hora del
   negocio, un día sin hora como en la pregunta («Día de trabajo p. ej. 26 dic 2026»), quien hizo algo por su nombre
   («Anulado por p. ej. Irene Propietaria», nunca el código de su cuenta), un importe en la moneda que trae el aviso o, si no trae ninguna, en la del negocio, como en una pregunta o un
   WhatsApp («Total p. ej. 1,50 €», nunca en céntimos), un valor de una lista por el nombre que le da su app («Tipo de
   documento p. ej. Factura», «Nombre de la forma de pago p. ej. Tarjeta»), nunca como lo guarda, y un dato vacío
   o que es la referencia de un registro («Producto») sin ejemplo), y los datos que dejan los pasos anteriores: los de primer nivel
   y también los que un paso deja dentro de otro dato, justo debajo de ese dato y con su nombre delante («1. Buscar
   una venta por su clave › Venta › Total», el número y el total de la factura de una venta), nunca los que van dentro de una lista; se elige, no se escribe. Cada dato sale una sola vez y
   con un nombre suyo, distinto del de los demás que deja ese paso o trae ese aviso: en un mensaje de WhatsApp, «Quién lo
   escribió» y «Origen»; en un gasto, «Proveedor» y «Nombre del proveedor»; en un paso que deja una lista y
   cuántos hay en ella, «Líneas» y «Número de líneas». Con ese mismo nombre sale el dato donde se enseñe después.
   Lo que deja «Preguntar antes a
   alguien» o «Pedírselo al asistente» lleva delante el número y el tipo del paso («10. Pedírselo al asistente › Texto»),
   nunca su pregunta ni lo que se le pide, también en un «Solo sigue si…», en el «Solo si:» de un paso y en la tarjeta del
   asistente. Un dato elegido se ve como una pastilla; el resto del valor es texto, que se lee entero en las líneas
   que necesite, sin entrar en el campo. En lo que lee una
   persona —la pregunta de «Preguntar antes a alguien» y el mensaje a un cliente— cada
   dato sale en palabras, en el idioma de quien guardó la automatización: un sí o un no como «Sí» o «No», un valor de
   una lista del aviso por su nombre («Factura», «Tarjeta»), una
   fecha y una hora como se escriben en ese idioma y a la hora del negocio («2 nov 2026, 10:00»), y un importe
   que deja un paso anterior (el total de una venta o de una factura, el
   precio de un servicio o de un menú, el total provisional de una cuenta, el importe de un bono, un movimiento
   de caja, un precio de una tarifa, el descuento fijo de una
   regla de tarifa), también el que el paso deja dentro de otro dato (el total de la venta que encuentra, el total
   de la factura de una venta que lee una
   consulta, las cifras de una sesión de caja), en la moneda en que lo da ese paso: un importe en dólares, en
   dólares («12,50 US$»); un importe dentro de otro dato, en la que
   da ese mismo dato (la venta, la factura: una factura en dólares de un negocio que cobra en yenes
   sale en dólares) y, si no da ninguna, en la del paso; un precio de una tarifa, en la de su tarifa; el
   descuento fijo de una regla, que no es de ninguna tarifa, en la del negocio; el límite de pago en efectivo o
   de tique de la vista previa de un cobro, en euros, la moneda en que la ley los fija, también en un negocio
   que cobra en otra («1.000,00 €»); si no da ninguna, en la del negocio («120,50 €»). Un importe que trae el
   aviso sale igual, en la moneda que trae el aviso y, si no trae ninguna, en la del negocio: el total y las demás
   cifras de una venta cobrada, el total de una venta anulada o devuelta, el total de una factura emitida, las
   cifras de una sesión, un movimiento o un arqueo de caja, el precio y el coste de un producto, lo
   que suma o resta una opción de un modificador y un precio puesto en una tarifa (en la de su tarifa). Otro número que trae el aviso (el número de un tique,
   cuántos artículos lleva) sale tal cual, y si lleva decimales, con la marca del idioma («9,75»), también en el
   ejemplo de «¿Qué dato?». En el texto de otra acción (el título o los detalles de una tarea, una nota), un importe
   sale igual, como dinero («Descuadre de 5,00 €»), nunca en céntimos; los demás datos de ese texto, y lo que va a otro
   dato de la acción, a otro sistema o a un «Solo sigue si…», van tal cual.
Entra: las acciones y consultas de las apps activas, el último aviso real de ese tipo y lo que dejan los
pasos anteriores. Los datos se nombran en el idioma de la pantalla («Número de venta», «Teléfono del
cliente») y con la palabra de la app que los tiene («Sección», como en Ventas / TPV; «Cambio temporal», como
en Horarios), nunca con su nombre interno; las acciones y las consultas, también («Crear un cambio temporal»,
nunca una «excepción»). Un dato cuyo nombre significa otra cosa en otra app se llama con la palabra de la suya,
también lo que deja un paso: a quién se envió un correo es «Para», como en cualquier programa de correo, y no el
«Hasta» de unas fechas; el orden de la lista de conversaciones del correo y el de una categoría o de un rol es
«Orden», y no un «Pedido» de Ventas.
Sale: los pasos, al **Guardar**. Cada acción o consulta que se nombra pasa a pedir su permiso (FLOW-F12).
Si falla: el servidor rechaza al guardar una acción o una consulta que no existe en el negocio, un dato
de un paso que no va antes, un día o una hora escritos de otra forma («15/01/2027», guardado antes de que se
eligieran: «Introduce una fecha válida.»), un texto donde va una lista («Añade sus valores uno a uno.») o donde van filas,
una condición vacía o una espera fuera de rango, junto al paso. Un dato insertado que no trajo la última vez que pasó lo
que la arranca se marca en su pastilla y debajo del valor, con el mismo aviso que una condición de «Solo cuando…», y
se guarda igual. Una fila de
condición sin su «Dato» queda marcada, con lo escrito («Elige el «Dato» de esta condición.»), y un paso sin ninguna
fila dice «Añade al menos una condición.». Lo de la espera sale debajo de
«Cuánto» («Una espera va de un minuto a 30 días.»), que sigue diciendo lo escrito y en su unidad. En un dato que es un
número con decimales (las existencias de «Contar el stock de un producto», una cantidad), «1.000», que en español se
puede leer de dos maneras, no se guarda, ni en **Hacer algo** ni en **Consultar algo**: al pulsar **Guardar** se lee
«Revisa los datos marcados.» y, bajo el dato, «Esta cifra se puede leer de dos maneras: «1.000» tanto puede ser 1000
como 1. Escribe una de las dos para que no haya duda.», hasta que se escribe de una sola manera («1000» o «1»), como
en «Solo cuando…».
Nada más entrar en el editor, hasta que llegan las acciones de las apps, los datos de un paso se ven pero no se
escriben, porque aún no se sabe qué admite cada uno; insertar un dato sí se puede. Si «¿Qué dato?» se
abre antes de que lleguen, dice «Cargando…» y, en cuanto
llegan, enseña los datos de los pasos anteriores sin cerrarla; nunca «Todavía no hay datos que insertar aquí» con un
paso delante. Si no se pueden leer, lo dice dentro, en rojo, con **Reintentar**. Lo mismo mientras se lee el último
aviso de ese tipo y si no se puede leer. Si ese aviso aún no ha pasado en el negocio, «¿Qué dato?» y las condiciones
dicen «Lo que arranca esta automatización aún no ha pasado en tu negocio. Cuando pase, podrás elegir aquí sus datos.»,
junto a los datos de los pasos anteriores si los hay; pedir que se elija qué pasa queda para cuando no se ha elegido. Si una ejecución llega a
una acción o consulta cuya app se apagó después de guardar la automatización, se para y Historial dice que
esa acción ya no está disponible; la automatización y lo que hicieron los pasos anteriores se conservan.
Mientras esté apagada, el editor lo dice junto al paso («Su app, Tareas, está apagada en este negocio:
enciéndela en Apps o elige otra acción.») y guardar desde él lo rechaza con ese mismo motivo. Tras volver a
encender la app, **Reanudar desde el paso que falló** la continúa desde ahí.
Implicados: FLOW-F12, FLOW-F13, FLOW-F16, FLOW-F24

### FLOW-F12 Conceder y retirar los permisos
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Editor de automatización
Pasos:
1. Abre **Permisos** (se abre sola al crear desde la galería): una automatización se ejecuta con sus propios
   permisos, nunca con los tuyos, y nada de lo que pide ocurre hasta que lo autorices.
2. Lee la lista, sacada de los pasos **guardados**: cada acción y cada consulta, dichas en palabras. Lo
   que falta sale como «Falta tu permiso»; lo concedido, «Autorizado» con **Retirar**. Con cambios
   sin guardar avisa: «Guárdala primero: lo que autorices es lo guardado.».
3. Pulsa **Autorizar todo lo que necesita**: sale «Permisos actualizados.».
Entra: los pasos guardados y los permisos que tiene (por voz, la tarjeta del asistente nombra la
automatización como «Automatización: …», por su nombre y nunca por su código).
Sale: la lista completa de permisos de la automatización (`flow.flow.granted`). Antes del primer
guardado no hay nada que autorizar: la pestaña lo dice y pide guardar.
Si falla: si la lista nombra algo que no existe en el negocio, o algo que necesita a una persona delante
(anular, devolver, borrar datos, enviar a Hacienda, sentar a un grupo que llega…), se rechaza entera y se
dice qué. Las únicas excepciones son «Anular una reserva» y «Anular una cita»: se autorizan cuando un paso **Pedírselo
al asistente** con «Que me lo pregunte» las usa, y solo así. Nadie concede lo
que no puede hacer él mismo: «No puedes permitir lo que tú no puedes hacer: «…».» (tampoco una
integración con su clave). Cada paso actúa solo con el permiso que se le concedió, nunca con todos los
de quien la montó. Reservar con solo el nombre y el teléfono de quien reserva busca o crea su ficha de
cliente sin autorizar nada de Clientes. Lo autorizado sobre las citas (reservar, mover, confirmar o editar)
vale para las de cualquier profesional, también tras el **Aprobar** de «Que me lo pregunte»: una automatización
no es nadie del equipo, así que Citas la trata como a la clienta, que reserva con quien quiera, y la juzga con
sus reglas (la antelación mínima, el horario y nunca una hora pasada). Lo autorizado sobre las tareas (comentar,
editar, cambiar el estado, completar o asignar) vale para cualquier tarea del negocio, y solo lo concede quien
puede cambiarlas todas.
Implicados: FLOW-F04, FLOW-F06, FLOW-F11, FLOW-F16, FLOW-F37, APPOINTMENT-F01, APPOINTMENT-F04, TASK-F05,
TASK-F06, TASK-F07, TASK-F08, TASK-F10

### FLOW-F13 Probar sin que haga nada
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Pulsa **Probar** (cabecera) o la pestaña **Probar**.
2. Arriba: «Nada de esto es real. No se envía nada, no se cobra nada y no se apunta nada: esto es solo
   lo que HARÍA tu automatización.» y con qué datos prueba («Con lo que pasó de verdad la última vez
   que …») o «Esto no ha pasado en tu negocio últimamente…».
3. Paso a paso dice qué haría y con qué valores (uno de una lista cerrada, por su nombre: «Prioridad: Alta»; un sí
   o un no, como «Sí» o «No», igual que en el editor: «Activo: Sí», nunca «true»; un día o una hora, como
   los escribe su idioma; varios valores, uno tras otro («Etiquetas: urgente, fiscal»); un número con decimales, con la
   marca del idioma, salvo en lo que va a otro sistema; un dato con varias partes, cada una con su nombre y su
   valor («Hora de inicio: 09:00 · Hora de fin: 14:00»); una plantilla de WhatsApp, con el texto que leería el
   cliente y sus datos puestos, nunca como la guarda la acción; la referencia de
   un registro, que solo es su identificador, no se enseña), y señala: si ni siquiera
   arrancaría por su «Solo cuando…», lo que saldría vacío, lo que la acción rechazaría («Se lo rechazarían:
   …»), una condición que la pararía («Se pararía aquí, y eso es la automatización funcionando»), lo que no se
   puede saber porque sale de un paso que no ha corrido (por el campo del paso, como lo nombra el editor: «Qué
   envía», «La pregunta», «Qué le pides»), sin enseñar ese texto a medias, una espera
   y un paso sin permiso («Todavía no le has permitido …»).
4. En un paso **Pedírselo al asistente**, debajo de «Se lo pediría al asistente: …», cada dato fijo del paso
   con el valor que tendría, dicho como lo dice la tarjeta de «Esperan tu respuesta», leído como
   quien prueba: una ficha por su nombre («Anular una reserva › En nombre del cliente» · «Lucía Pérez»), un día
   como lo escribe su idioma, un importe en la moneda del negocio, un sí o un no; nunca un id. Una ficha que no
   puede ver (sin permiso, o que ya no está) se queda fuera, como en la tarjeta. Si uno saldría vacío, la
   consulta o acción que no se usaría («No se usaría «…»: «…», que fija este paso, estaría vacío en esta
   ejecución.»), y si sale de un paso que no ha corrido, «Sale de un paso anterior que no ha corrido: …».
Entra: lo que hay en el editor, aunque no esté guardado, y el último aviso real de ese tipo.
Sale: nada: no ejecuta, no guarda.
Si falla: lo que no encaja en el documento se dice junto al paso; sin permiso para leer los avisos
reales, «No tienes permiso».
Implicados: FLOW-F10, FLOW-F11, FLOW-F12, FLOW-F14

### FLOW-F14 Guardar y encender desde el editor
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Mueve el interruptor de la cabecera: la etiqueta pasa a «Activa». Si le faltan permisos avisa de que no
   hará nada hasta que se los concedas en la pestaña Permisos; si no se ha ejecutado nunca y no se ha abierto
   **Probar** en esta visita, «Todavía no la has probado…». En cuanto su Historial tiene una ejecución, por su
   disparador o con **Ejecutar ahora**, ese aviso ya no sale, tampoco al volver a abrirla. Si lee datos que no trajo
   la última vez que pasó lo que la arranca, «La última vez que pasó «…» no trajo datos que lee esta automatización:
   revisa los marcados.» No impide encenderla.
2. Pulsa **Guardar** («Guardando…» y después «Guardada.»): se guarda el documento y, si el interruptor
   cambió, después se enciende o se pausa. Lo que se cambia mientras se guarda se queda en el editor, sin guardar
   hasta el siguiente **Guardar**, también en una automatización recién creada.
3. Salir de la automatización con cambios sin guardar, también un secreto a medio escribir en **Secretos**, pregunta
   antes «¿Descartar los cambios?»: «Seguir editando» los conserva y «Descartar cambios» sale sin ellos, y la
   automatización, abierta otra vez, sale como está guardada. Abrir otra automatización desde esta no pregunta nada, y
   al volver los cambios siguen como se dejaron.
Entra: lo que hay en el editor y sus cambios sin guardar.
Sale: la automatización guardada (`flow.flow.updated`; `flow.flow.enabled` o `flow.flow.paused` si
cambió el interruptor). Cambiar el disparador o los pasos sube su versión: lo que ya estaba en marcha
sigue con la versión con la que empezó.
Si falla: el mensaje en rojo, junto al paso que no encaja; no se guarda nada. Un fallo que el Hub no
explica (sin conexión) dice «No se ha podido hacer ahora. Vuelve a intentarlo en un momento.», nunca un
texto técnico; lo escrito sigue en el editor.
Implicados: FLOW-F03, FLOW-F12, FLOW-F13, FLOW-F15, FLOW-F26

### FLOW-F15 Ejecutar a mano
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Editor de automatización
Pasos:
1. Con la automatización guardada y encendida, pulsa **Ejecutar ahora**.
2. Confirma: «¿Ejecutarla ahora? Hará de verdad lo que dicen sus pasos.» con **Sí, ejecútala** o
   **Cancelar**.
3. Sale «Ejecutada. Mírala en Historial.»; si se paró por un error, «Se ejecutó y se paró por un error:
   …» en rojo; si quedó esperando, «Se ejecutó y está esperando…».
Entra: la automatización (por voz: «ejecuta ahora la revisión semanal»; la tarjeta del asistente la nombra
como «Automatización: …», por su nombre y nunca por su código).
Sale: una ejecución real, con todos sus efectos (`flow.run.started`, `flow.run.finished`). Sin datos de
un aviso, lo que lee del aviso sale vacío.
Si falla: en pausa, «Esta automatización está en pausa: enciéndela para ejecutarla.»; sin guardar,
el botón no sale; con cambios sin guardar está desactivado: «Guárdala primero: «Ejecutar ahora» ejecuta lo
guardado.». Si la respuesta del servidor no llega (la conexión se corta), no dice que no se pudo: «No hemos podido
confirmar si la automatización se ejecutó. Si vuelves a ejecutarla no se ejecutará dos veces.»; al volver a pulsar
**Ejecutar ahora** › **Sí, ejecútala**, si ya se había ejecutado, sale lo de esa ejecución y sus pasos no se repiten. Si
entre medias se guardó un cambio, no se ejecuta: «Pedido semanal ya se ejecutó, tal como estaba antes de tus últimos
cambios: si vuelves a ejecutarla se ejecutará otra vez.».
Implicados: FLOW-F14, FLOW-F16, FLOW-F21

### FLOW-F16 Ver qué hizo y por qué falló
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Editor de automatización
Pasos:
1. Abre la pestaña **Historial**: las ejecuciones, las más recientes primero, de 20 en 20 con **Ver
   más**; se actualiza sola.
2. Si alguna se paró por un error, arriba sale «Necesita a alguien» con cuántas, por ejemplo «2
   ejecuciones se pararon por un problema».
3. Cada ejecución: su estado («Terminó bien», «Terminó: no se cumplía la condición», «Se paró por un
   error», «Esperando», «Cancelada»), el día y la hora, **Copiar la referencia** y ▾ para ver sus
   pasos en palabras («Hizo: Crear una tarea», «Encontró 3», «No encontró nada, y siguió», «Esperó 1
   hora», «Se paró aquí porque no se cumplió esto: Total mayor que 10000»), cada uno por lo que hace y nunca
   por su código («Llamar a api.example.com: No ha podido llegar…»). Una llamada a otro sistema o una petición
   al asistente dice «Llamando a…» mientras sigue y, en cuanto acaba, solo cómo fue. Lo que contestó el asistente se
   lee con su formato, como en su panel: tablas, listas y citas.
4. Una parada por error dice qué pasó y, debajo y una sola vez, qué hacer, en tu idioma aunque la
   automatización se guardara en otro («Ha intentado hacer algo que no le has permitido («Crear una
   tarea»).» y «Abre Permisos y concédele lo que necesita.»), con la acción nombrada
   como en Permisos y en Probar; si el error es de la app que hizo la acción, sale su frase tal cual, en el
   idioma de la automatización, con el texto técnico plegado.
Entra: las ejecuciones de esa automatización de los últimos 90 días, y todas las que siguen esperando.
Sale: nada. El historial guarda cada ejecución terminada **90 días** y después la olvida; una que
espera o está en marcha no se borra nunca. Lo que leyeron sus pasos (la ficha de un cliente) no se
guarda al terminar: solo lo que traía el aviso que la arrancó y los ids de lo que leyeron, nunca sus
datos; una parada por un error lo guarda 7 días, para poder reanudarla (FLOW-F24). Si se borran los datos
personales de un cliente (CUSTOMER-F16), toda ejecución que nombra su ficha (lo que la arrancó o lo que leyeron
sus pasos, también una lanzada a mano o por horario o cuyo asistente leyó la ficha), también una ya terminada,
olvida en ese momento los nombres que traía lo que la arrancó y los textos libres de su historial que pueden
llevar su nombre: la nota de
una respuesta, lo que contestó el asistente o la app que hizo la acción (también de cada campo, y su texto
técnico) y el título de la pregunta en un «no» o en un silencio. Cada uno dice «[borrado con los datos personales del cliente]»; lo que pasó
se queda (cómo terminó, quién contestó y qué). Las de los demás clientes no cambian. Igual con las que nombran una
conversación de WhatsApp cuando se borran sus datos (WHATSAPP_INBOX-F10).
Si falla: si no se puede leer el historial, el mensaje en rojo con **Reintentar**; sin ejecuciones,
«Todavía no se ha ejecutado.».
Implicados: FLOW-F13, FLOW-F15, FLOW-F21, FLOW-F22, FLOW-F23, CUSTOMER-F16

### FLOW-F17 Pedirle al asistente una automatización
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: asistente
Pasos:
1. Abre el asistente del Hub y pídele algo que pase solo, hablando o escribiendo («crea un flujo que al completar
   una venta de más de 100 € me cree una tarea»).
2. Antes de escribir nada, mira las automatizaciones que traen tus apps (las de **Viene con …**). Si una ya hace lo
   que pides, te ofrece encenderla en vez de montar otra (FLOW-F33), aunque no la nombres («quiero que cuando
   confirme una reserva, al cliente le llegue un WhatsApp avisándole»); solo si le dices que quieres la tuya, sigue.
3. El asistente escribe un **borrador**: nombre, cuándo arranca, de uno a ocho pasos de «hacer algo»,
   «solo sigue si» o «esperar», y las notas de lo que no supo decidir. Para escribirlo mira primero los nombres
   de los avisos y las acciones de las apps del caso, y después lee enteros, con los datos que pide cada acción,
   solo los que va a usar: también en un negocio con muchas apps llega a cualquier acción y usa los nombres y los
   datos reales, sin avisarte de que no los pudo comprobar. Los datos que trae un aviso los sabe por la última vez que
   pasó en tu negocio, cada uno con lo que es (un importe, una fecha, un sí o un no, un valor de una lista); los de uno que aún no ha pasado, o uno que esa vez no vino, los supone, y esa duda te la cuenta
   con el nombre que el dato tiene en las pantallas («Diferencia»), nunca con el interno. Antes de dejarlo te enseña su tarjeta y espera tu
   sí, como cualquier cambio que te pide. La tarjeta dice el nombre, cuándo arranca y cada paso con las mismas
   frases que la lista y el editor («Cuando se cierra una caja», «Todos los días a las 10:00», «Crear una
   tarea», «Esperar 1 hora»), nunca los códigos de su definición; igual si le pides que cree la automatización
   directamente, y si le pides que cambie cuándo arranca una que ya tienes («Cambiar en Automatizaciones: Felicitar
   cumpleaños · Arranca con: Todos los días a las 10:00») o sus pasos («Cambiar en Automatizaciones: Avisar de las
   ventas grandes · Pasos: Total mayor o igual que 10000, Crear una tarea»), nunca cuántos pasos lleva. Una que se
   crea sin decir nada de ella sale por el nombre que tendrá: «Crear en Automatizaciones: Automatización sin nombre».
4. Te dice que lo ha dejado esperando en Automatizaciones y repite sus dudas; lo revisas en **Propuestas por el
   asistente** (FLOW-F18). Si la automatización necesita un permiso que aún no tiene, lo nombra como la pestaña
   **Permisos** («Crear una tarea»), nunca por su nombre interno.
Entra: lo que se pide, en palabras, y lo que pueden usar las automatizaciones del negocio.
Sale: un borrador pendiente (`flow.draft.proposed`). **No** crea ninguna automatización, no concede
permisos y no ejecuta nada. Solo quien puede gestionar las automatizaciones (propietario y administrador) se lo
puede pedir.
Si falla: un borrador que no sigue la forma pedida, o con un paso que lee lo que no deja ningún paso
anterior, se rechaza antes de guardarlo y el asistente lo dice.
Implicados: FLOW-F18, FLOW-F19, FLOW-F33

### FLOW-F18 Revisar un borrador del asistente y crearlo
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Automatizaciones
Pasos:
1. En **Propuestas por el asistente**, pulsa **Revisar**: se abre en el editor como una automatización
   que todavía no existe, con el recuadro «Esto es un borrador que escribió el asistente. Está apagado,
   no tiene permisos y no pasa nada hasta que lo actives tú.» y «Lo que el asistente no ha podido
   decidir».
2. Corrige y completa cuándo arranca y los pasos.
3. Pulsa **Guardar**: se crea la automatización (en pausa si no se ha tocado el interruptor) y el
   borrador sale de la bandeja como usado, **en la misma operación**: no se puede crear dos veces.
Entra: el borrador pendiente, tal como lo dejó el asistente, con sus notas. Si se lo pides al asistente, su
tarjeta nombra el borrador por su nombre, nunca por su código.
Sale: una automatización nueva sin permisos y el borrador usado, con el enlace a ella
(`flow.flow.created`, `flow.draft.used`). Salir sin guardar deja el borrador en la bandeja, y al revisarlo otra vez
sale como lo escribió el asistente, sin lo que se cambió antes de salir.
Si falla: si no encaja (una acción que no existe aquí), el mensaje junto al paso y no se crea nada; un
borrador ya decidido, «Ese borrador ya se decidió.». Si se crea pero no se puede encender, se abre la
automatización con el motivo y el interruptor sin guardar: sigue en pausa hasta que **Guardar** la encienda, sin
crear otra.
Implicados: FLOW-F17, FLOW-F19, FLOW-F12

### FLOW-F19 Descartar un borrador del asistente
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador
Pantalla: Automatizaciones
Pasos:
1. En **Propuestas por el asistente**, pulsa × («Descartar») en el borrador que no quiere.
2. Sale «Descartado.» y el borrador desaparece de la bandeja; los demás siguen.
Entra: el borrador pendiente (también pidiéndoselo al asistente: su tarjeta lo nombra por su nombre, nunca por
su código).
Sale: el borrador descartado (`flow.draft.dismissed`), que se conserva como registro.
Si falla: uno ya decidido no se puede volver a decidir: «Ese borrador ya se decidió.».
Implicados: FLOW-F17, FLOW-F18

### FLOW-F20 Otra app pregunta si una automatización ya está montada
Estado: hecho
Actor: otra app, asistente
Pantalla: ninguna
Pasos:
1. Una app que ofrece un atajo hacia Automatizaciones pregunta con un aviso y una acción.
2. Recibe tres números: cuántas automatizaciones arrancan con ese aviso y pueden hacer esa acción,
   cuántas de ellas están encendidas y cuántas escuchan ese aviso pero todavía no tienen ningún permiso
   (a medio montar).
Entra: el aviso y la acción por los que pregunta; pide el permiso de ver automatizaciones.
Sale: tres números; ningún nombre ni contenido. Hoy ninguna app la usa todavía; el asistente también
puede preguntarla.
Si falla: sin el permiso de ver automatizaciones, se rechaza.
Implicados: FLOW-F05

### FLOW-F21 Cuando pasa algo en el negocio, la automatización arranca
Estado: hecho
Actor: la plataforma
Pantalla: ninguna (se ve en Historial)
Pasos:
1. Otra app deja un aviso (por ejemplo, «se cobra una venta»).
2. Cada automatización **encendida** que arranca con ese aviso y cuyo «Solo cuando…» se cumple empieza
   una ejecución con los datos del aviso, y hace sus pasos en orden.
3. Si su «Solo cuando…» ya no se puede leer (porque se escribió a mano en la administración o con una
   versión anterior), no se queda callada: empieza una ejecución que se para con «Ya no se puede leer
   su «Solo cuando…»…», visible en Historial, y las demás automatizaciones de ese aviso siguen.
Entra: el aviso de otra app, con sus datos (ids, importes y estados, y quien lo hizo por su nombre, nunca por el
código de su cuenta; el de una cita creada o una reserva de mesa, también el nombre de quien viene, que se vacía al
borrar sus datos; nunca notas ni motivos), que la
plataforma le entrega a los pocos segundos de pasar, fuera de la petición que lo dejó. Una automatización en
pausa no recibe lo que pasó mientras lo estaba. Lo que el personal de ERPlora recupera desde una copia aparte del
negocio (BASE-F114) no arranca ninguna: sus avisos («cliente creado», «cliente recuperado», «cita creada»…) dicen que
los hizo la recuperación, y lo que vuelve no es nada nuevo para el negocio, así que a nadie se le da otra vez la
bienvenida ni se le avisa de una cita que ya tenía; tampoco lo que otra app hace con ello (la Bandeja de WhatsApp que
enlaza otra vez a la ficha su conversación). Lo que el negocio crea después las arranca como siempre.
Sale: una ejecución (`flow.run.started`, `flow.run.finished` o `flow.run.parked` si espera), en el negocio
donde pasó el aviso. Un mismo aviso entregado dos veces arranca **una sola** ejecución por automatización.
Si falla: cada paso que falla para la ejecución con su motivo, visible en Historial; los pasos
anteriores se quedan hechos. Una automatización que se dispararía a sí misma en cadena se para (ver
«Para quien lo mantiene»), también cuando la cadena pasa por otra app: la Bandeja de WhatsApp que enlaza la
conversación de su número a la ficha que creó una automatización no hace que la siguiente empiece de cero. Un
«Solo sigue si…» que ya no se puede leer para la ejecución con «Ya no se puede leer este «Solo sigue si…»…».
Implicados: FLOW-F10, FLOW-F11, FLOW-F15, FLOW-F16, BASE-F114, WHATSAPP_INBOX-F04

### FLOW-F22 Cuando llega la hora, la automatización arranca
Estado: hecho
Actor: la plataforma
Pantalla: ninguna (se ve en Historial)
Pasos:
1. La plataforma sabe a qué hora le toca a la primera automatización encendida con horario o fecha, y entra
   en el negocio en ese minuto; mientras ninguna espera su hora, no entra por ellas.
2. Las que han llegado a su hora (en la hora del negocio) arrancan una vez y hacen sus pasos.
3. La siguiente hora del horario se cuenta desde ahora; una fecha arranca una sola vez.
Entra: los horarios y las fechas de las automatizaciones encendidas.
Sale: una ejecución (`flow.run.started`, `flow.run.finished`); la siguiente hora del horario. Si el
sistema estuvo parado y se perdieron varias horas, arranca **una vez** y sigue desde ahora. Una pasada
sin nada que hacer no deja ningún aviso.
Si falla: un paso que falla para esa ejecución con su motivo, visible en Historial; la siguiente hora
del horario sigue en pie.
Implicados: FLOW-F03, FLOW-F10, FLOW-F16

### FLOW-F23 Cuando acaba una espera, la automatización sigue
Estado: hecho
Actor: la plataforma
Pantalla: ninguna (se ve en Historial)
Pasos:
1. La plataforma sabe cuándo acaba la primera espera («Esperar») y entra en el negocio en ese minuto;
   mientras ninguna ejecución espera, no entra por ellas.
2. Las que han terminado su espera siguen por el paso siguiente, con la versión de la automatización
   con la que empezaron.
Entra: las ejecuciones que esperan y la hora a la que despiertan.
Sale: la ejecución sigue (`flow.run.resumed`) y termina o vuelve a esperar. Una pasada sin nada que
hacer no deja ningún aviso.
Si falla: si la automatización está en pausa al despertar, la ejecución se cancela («Cancelada: la
automatización se puso en pausa mientras esperaba.»); si está borrada, también («Cancelada: la
automatización se borró.»). Si mientras espera se borran los datos personales del cliente del que guarda algo
(CUSTOMER-F16: lo que la arrancó o lo que leyeron sus pasos nombra su ficha), se cancela en ese momento, sin
esperar a despertar, y olvida lo que leyeron sus pasos y los textos libres de su historial (FLOW-F16):
«Cancelada: se borraron los datos personales del cliente.». No le manda nada ni le crea nada; lo mismo una que
llama a otro sistema o que pregunta a alguien (su pregunta se cierra y se queda sin sus textos). Las ejecuciones
de los demás clientes siguen.
Implicados: FLOW-F03, FLOW-F07, FLOW-F11, FLOW-F16, CUSTOMER-F16

### FLOW-F24 Reanudar una ejecución desde el paso que falló
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Editor de automatización
Pasos:
1. En **Historial**, una ejecución que se paró por un error en uno de sus pasos lleva **Reanudar desde el
   paso que falló**. Antes, arregla la causa: concede el permiso que faltaba, vuelve a encender la app o
   espera a que el otro sistema responda.
2. Pulsa el botón y confirma: «¿Reanudarla desde el paso que falló?» con **Sí, reanúdala** o **Cancelar**.
3. El aviso dice lo que hace la ejecución en ese momento, como el de **Ejecutar ahora**: «Reanudada: terminó
   bien.», «…terminó, no se cumplía la condición.», «…está esperando», «…está llamando a otro sistema», «…espera
   una respuesta en «Esperan tu respuesta».» o «…el asistente está en ello»; nunca «terminó bien» de una que
   sigue en marcha. Si vuelve a fallar, en el acto o cuando el otro sistema no responde, «Se reanudó y volvió a
   pararse por un error: …» junto a la ejecución, que se puede reanudar otra vez. En sus pasos queda
   «Reanudada aquí, desde el paso que había fallado». Si se ejecutó con **Ejecutar ahora** y el editor decía arriba
   «Se ejecutó y se paró por un error: …», ese aviso se quita en cuanto se reanuda: lo que hace después lo dice el
   Historial.
Entra: la ejecución parada por un error (por voz, por su referencia: «reanuda la de bienvenida que falló»). La
tarjeta del asistente la nombra «Ejecución: Bienvenida · 15 oct 2026, 21:00», como el Historial y con su
automatización delante, nunca por su código.
Sale: la misma ejecución sigue en el paso que falló, sin repetir los que ya hicieron efecto y con los
pasos con los que empezó, aunque la automatización haya cambiado después (`flow.run.resumed`,
`flow.run.finished`). Una ejecución parada por un error guarda lo que dejaron sus pasos **7 días** para
poder reanudarse; después lo olvida y ya no se reanuda.
Si falla: con la automatización en pausa, «Esta automatización está en pausa: enciéndela para
ejecutarla.»; borrada, «Esa automatización no existe en este negocio.»; una que se paró antes de hacer
ningún paso (una cadena, un «Solo cuando…» ilegible), en algo que necesita a una persona delante o en una
llamada a una dirección privada o mal escrita (los mismos pasos volverían a fallar), «Esta ejecución no se
puede reanudar…: ejecútala de nuevo entera»; pasados 7 días, «…ya no se puede reanudar…»;
una ya reanudada, «Solo se puede reanudar una ejecución que se paró por un error…»: nunca se reanuda dos
veces. Ninguna se reanuda sola. Si se borran los datos personales del cliente del que guarda algo,
la que aún se podía reanudar se cancela («Cancelada: se borraron los datos personales del cliente.»), olvida lo
que leyeron sus pasos y ya no se reanuda; en sus pasos sigue el que había fallado. Una que ya no se podía reanudar
solo olvida lo que leyeron sus pasos. Las dos olvidan los textos libres de su historial.
Implicados: FLOW-F12, FLOW-F15, FLOW-F16, CUSTOMER-F16

### FLOW-F25 «Solo si…» y «Si falla, sigue» en cada paso
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Abre un paso de **Hacer algo**, **Consultar algo** o **Esperar** y pulsa **Más opciones**.
2. Marca **Solo si…** y escribe sus condiciones, como en un «Solo sigue si…» («Total mayor que 10000»):
   «Si no se cumple, este paso se salta y la automatización sigue.».
3. En **Hacer algo** y **Consultar algo**, marca **Si falla, sigue con los pasos siguientes**: «El fallo queda
   escrito en este paso y los siguientes pueden mirar si falló.». Desmarcar cualquiera de las dos la quita del paso,
   con sus condiciones, también al guardar.
4. Cerrado, el paso lo dice debajo de su título («Solo si: Total mayor que 10000 · Si falla, sigue»). Un paso
   posterior puede mirar, con **Insertar un dato**, si ese paso «Se saltó» o «Falló» y su «Código del fallo».
5. Pulsa **Guardar**.
Entra: las condiciones y la casilla de cada paso.
Sale: el paso con sus opciones, al **Guardar**. Al ejecutarse, un paso cuyo «Solo si…» no se cumple no se
hace y el historial dice «Se saltó: no se cumplía su «Solo si…» (…)»; uno que falla con «Si falla, sigue»
deja «…: el motivo. Siguió con los pasos siguientes.» («Llamar a api.example.com: «api.example.com» respondió 403.
Siguió con los pasos siguientes.») y la ejecución termina bien si el resto va bien. El motivo dice solo qué falló, nunca
si la ejecución se paró o siguió: eso lo dicen su estado y esa frase.
**Probar** dice «Se saltaría: no se cumple su «Solo si…»». Sin opciones, un paso que falla para la
ejecución, como siempre.
Si falla: un «Solo si…» marcado sin ninguna condición o con una fila sin su «Dato», que lee un dato que
no deja ningún paso anterior, con una comparación que no existe, o un «Si falla» en una espera o en un «Solo
sigue si…», no se guarda. Un «Solo si…» que ya no se puede leer (escrito en crudo en la administración) para la ejecución con «Ya no se puede leer el «Solo
si…» de este paso…», y esa ejecución no se reanuda: hay que corregir el paso.
Implicados: FLOW-F11, FLOW-F13, FLOW-F16, FLOW-F24

### FLOW-F26 Guardar secretos que no se pueden volver a leer
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Abre un paso de **Llamar a otro sistema**. Debajo está **Secretos**, las claves y contraseñas de otros
   sistemas, que se insertan por su nombre: una vez guardado, nadie puede volver a leer un valor, ni siquiera tú.
2. Escribe un **Nombre** (en mayúsculas, como «STRIPE_KEY») y su **Valor**, que se escribe tapado, y pulsa
   **Guardar secreto** (o Intro). Mientras se guarda, el botón espera con una rueda y otro toque u otro Intro no lo
   vuelve a mandar. Sale «STRIPE_KEY guardado. Su valor ya no se puede mostrar.» y los dos campos se
   vacían. Guardar otra vez el mismo nombre cambia su valor.
3. La lista enseña solo los nombres. Para usar uno, en un valor del paso pulsa **Insertar un dato** y elige
   «Secreto «STRIPE_KEY»» en **Secretos**.
4. Para borrarlo, pulsa su **×** y confirma «¿Borrar STRIPE_KEY?» con **Sí, borrarlo** o **Conservarlo**.
Entra: el nombre y el valor de cada secreto, tecleados en esta pantalla. El asistente no guarda secretos: un
valor dicho en una conversación ya habría salido al historial. Si le dictas una clave para una llamada, tampoco la
escribe en el paso, donde la leería quien abra la automatización: te pide que la guardes aquí y la pone por su
nombre (`Bearer {{secret.NOMBRE}}`), o te pregunta cuál de los secretos guardados usar.
Sale: el secreto sellado con la clave del servidor (`flow.secret.saved`, `flow.secret.deleted`). Su valor
solo se abre en el momento de llamar y nunca sale: ni en la lista, ni en **Probar** (que enseña «••••»), ni
en el historial, ni en un fallo; lo que el otro sistema responda con el secreto dentro también sale tapado.
Si falla: un nombre con minúsculas, cifras primero o símbolos no se guarda, y debajo pide
mayúsculas, cifras y guiones bajos, empezando por una letra, como STRIPE_KEY, hasta que se vuelve a escribir el
nombre; lo escrito se queda; sin la clave de cifrado del servidor, la caja
dice «Este servidor todavía no puede guardar secretos: le falta su clave de cifrado.» en cuanto se abre, en
lugar de los campos, y no deja guardar.
Guardar un paso que nombra un secreto que no existe: «No hay ningún secreto llamado «STRIPE_KEY».» junto al
campo.
Una ejecución cuyo secreto se borró o ya no se puede abrir se para antes de llamar, con el motivo y qué hacer.
Un secreto solo se puede insertar en **Llamar a otro sistema**: en cualquier otro paso no se guarda.
Implicados: FLOW-F11, FLOW-F13, FLOW-F16, FLOW-F27

### FLOW-F27 Llamar a otro sistema
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. En **Pasos**, pulsa **Llamar a otro sistema**. Se abre su tarjeta.
2. Elige el **Método** y escribe la **Dirección** a mano, empezando por «https» y el nombre del servidor:
   «Este paso te pedirá permiso para llamar a» y ese nombre. Después del nombre se pueden insertar datos.
3. Añade las **Cabeceras** que pida el otro sistema (**Añadir una cabecera**: **Nombre** y **Valor**) y **Qué
   envía**. En cualquier valor, **Insertar un dato** ofrece lo que trajo el aviso, lo que dejaron los pasos
   anteriores, los **Secretos** y la «Clave de no repetición» de esta llamada.
4. Ajusta los **Segundos de espera** (de 1 a 30) y, si quieres, **Más opciones**.
5. **Guardar** y, en **Permisos**, concede «Llamar a» ese servidor.
Entra: el método, la dirección, las cabeceras, el texto que envía y la espera.
Sale: **Ejecutar ahora** responde al momento, sin esperar al otro sistema: la ejecución queda en «Llamando
a…» con el nombre del servidor y el Hub hace la llamada por detrás, en unos segundos; luego el historial dice
«Llamó a…: respondió 201», y los pasos siguientes
pueden leer su «Estado» y su «Texto» (hasta 1 MiB). Si el proceso se cae a mitad, la llamada se repite a los
5 minutos con la **misma** «Clave de no repetición», para que el otro sistema no la haga dos veces.
**Probar** dice «Llamaría a… con esto» con lo que enviaría y los secretos tapados, sin llamar.
Si falla: una dirección que no empieza por «https» y su servidor, con usuario o contraseña, o con datos
antes del nombre, no se guarda («Escribe la dirección a mano…», debajo de la dirección hasta que se vuelve a
escribir); tampoco las cabeceras que pone el sistema
(Host, Content-Length…) ni una con espacios o tildes en su nombre, que dice debajo cómo se escribe. Al llamar: una cabecera con algo que no se puede enviar (una tilde, una «ñ», un salto
de línea, un espacio al principio o al final) para la ejecución con el motivo y el nombre de la cabecera, sin llamar
(«La cabecera «X-Negocio» lleva algo que no se puede enviar…»), y no se reanuda, salvo si lo que lleva es un secreto,
que se puede volver a guardar; una dirección de una red privada, del propio servidor o de los datos
internos de la nube no se llama («…está dentro de una red privada, así que no se llamó.»); sin permiso, «…no
le has dejado hacer…»; si responde un error, no contesta a tiempo o no se puede llegar, la ejecución se para
con el motivo y qué hacer, y se puede reanudar o seguir con «Si falla, sigue»; una dirección
privada no se reanuda: hay que cambiar el paso y ejecutarla de nuevo. Mientras el servidor no pueda guardar
secretos, una llamada que no usa ninguno se guarda, se prueba y sale igual; la que usa uno se
para antes de llamar («Este servidor no puede usar secretos…»). No sigue
redirecciones. Una ejecución cuya automatización se borra mientras llama se cancela. Unos **Segundos de espera**
fuera de 1 a 30 no se guardan: el motivo sale debajo del campo, que sigue diciendo lo escrito.
Implicados: FLOW-F12, FLOW-F13, FLOW-F16, FLOW-F24, FLOW-F25, FLOW-F26

### FLOW-F28 Preguntar antes a alguien
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. En **Pasos**, pulsa **Preguntar antes a alguien**. Se abre su tarjeta.
2. Escribe **La pregunta** y, si quieres, **Detalles (opcional)**, con datos insertados: se rellenan en el
   momento de preguntar.
3. En **Quién tiene que contestar** elige «Quien lleva el negocio» (de fábrica), «Un responsable» o «Un
   empleado»: «Los responsables la contestan en Automatizaciones, en «Esperan tu respuesta»; quien lleva el
   negocio también puede.».
4. Ajusta **Cuánto esperar la respuesta** (de 1 a 720 horas; de fábrica, 72).
5. En **Si dicen que no**, «Parar la automatización aquí» o «Seguir con los pasos siguientes»; en **Si nadie
   contesta a tiempo**, «Contarlo como un no», «Parar la automatización aquí» o «Seguir con los pasos
   siguientes». Con «Seguir», el aviso explica cómo poner después un «Solo sigue si…» sobre «Aprobada».
6. Pulsa **Guardar**. Este paso no pide permiso.
Entra: la pregunta, sus detalles, a quién, cuánto esperar y qué hacer con un no y con el silencio.
Sale: el paso. Al ejecutarse, la pregunta espera en «Esperan tu respuesta» (FLOW-F29) con su texto ya rellenado,
cada dato insertado en palabras (FLOW-F11: «Sí», «2 nov 2026, 10:00»), y la ejecución se para ahí (`flow.question.asked`); el historial dice «Preguntó a los responsables; espera una
respuesta hasta el …». Cambiar después la automatización no cambia una pregunta ya hecha. **Probar** dice
«Preguntaría a … y esperaría hasta … horas» con la pregunta rellenada como saldrá, sin preguntar; si
la pregunta o los detalles llevan un dato de un paso que no ha corrido, lo señala en su lugar (FLOW-F13). Un sí a esta
pregunta no abre la puerta a lo que necesita a una persona delante: los pasos de después siguen sin poder anular,
devolver ni borrar. Para anular una reserva o una cita cuando alguien dice que sí, pídeselo al asistente con «Que me
lo pregunte» (FLOW-F37, F38).
Si falla: una pregunta vacía, o una espera de menos de una hora o de más de 30 días («1.000» son mil horas, no
una), no se guarda, con el motivo en rojo debajo de su campo, que sigue diciendo lo escrito; una pregunta que nombra
un secreto tampoco.
Implicados: FLOW-F13, FLOW-F16, FLOW-F25, FLOW-F29, FLOW-F30, FLOW-F37, FLOW-F38, FLOW-F40

### FLOW-F29 Contestar lo que pregunta una automatización
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Automatizaciones
Pasos:
1. En **Automatizaciones**, **Esperan tu respuesta** enseña cada pregunta que puedes contestar, la que caduca
   antes primero: de qué automatización viene, la pregunta y sus detalles (con sus datos en palabras),
   «Preguntado a los responsables.
   Quien lleva el negocio también puede contestar.», qué pasa si nadie contesta («Si nadie contesta antes
   del …, cuenta como un no.») y qué hace un no. Si es un cambio que quiere hacer el asistente, la
   tarjeta dice primero qué quiere hacer: justo debajo de la pregunta («El asistente quiere cambiar algo en
   «Reservas»»), la acción con el nombre que le da el historial («Anular una reserva», «Reservar una cita»),
   las dos en tu idioma aunque la automatización esté escrita en otro, también en una pregunta que ya esperaba.
   Sus detalles son lo que dijo y, debajo, cada dato que mandaría, uno por línea, como lo dice su tarjeta en el
   chat: una fecha y una hora en tu idioma y a la hora del negocio («Empieza a las: 2 nov 2026,
   10:00»), un valor de una lista cerrada con el nombre que le da su app («Reservada por: Mostrador»), un
   importe en la moneda del negocio, un sí o un no como «Sí» o «No», una lista por sus elementos en palabras,
   como los servicios de una cita («Servicios: Corte de pelo, Tinte»), o, si no se pueden decir (las líneas de
   una venta, una lista de códigos), por cuántos elementos lleva, y un registro por su nombre solo si tú puedes
   verlo; si no, no sale, y nunca por su código. Los datos fijos del paso salen ya puestos, como los
   mandará («En nombre del
   cliente: Lucía Pérez»), aunque el asistente pidiera otro. Un dato vacío no sale. Se lee al abrir la bandeja,
   con lo que cada persona puede ver.
2. Si quieres, escribe en **Añadir una nota (opcional)**.
3. Pulsa **Aprobar** o **No**. Sale «Aprobada: la automatización sigue.» o «Contestada que no.» y la tarjeta
   sale de la bandeja.
Entra: la decisión y la nota (por voz: «aprueba la devolución de Ana»), con quién contesta de su sesión. La
tarjeta del asistente nombra la pregunta como «Pregunta: …», por lo que pregunta y nunca por su código.
Sale: la respuesta con quién, cuándo y la nota (`flow.question.answered`). Un sí sigue con los pasos
siguientes, que pueden leer «Aprobada», «Nota» y «Contestada por»; un no hace lo que dice el paso: para la
ejecución («Cancelada: Marta contestó que no a «…».»; en un cambio del asistente, «…» es su acción, «Anular una
reserva», en el idioma de quien lee el historial) o sigue. El historial dice «Marta contestó que sí:
«…»». Quien lleva el negocio ve todas; un responsable, las de los responsables y los empleados; un
empleado, las de los empleados.
Si falla: la tarjeta se queda con el motivo: «Alguien ya contestó a esta. No se ha hecho nada dos veces.»
(dos personas a la vez: gana una sola), «Demasiado tarde: nadie la contestó a tiempo y se cerró. No se ha
hecho nada.», «Esta pregunta se le hizo a otra persona: tú no puedes contestarla.»; con la automatización
en pausa, un sí (o un no que sigue) se niega en tu idioma con «Esta automatización está en pausa:
enciéndela para ejecutarla.» y la pregunta espera; un no que para la ejecución sí se acepta. Borrar la
automatización cancela sus preguntas.
Implicados: FLOW-F16, FLOW-F28, FLOW-F30, FLOW-F40

### FLOW-F30 Cerrar lo que nadie contestó a tiempo
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. El Hub sabe cuándo vence el plazo de la primera pregunta sin contestar y, en ese minuto, repasa las
   que han vencido; mientras ninguna espera respuesta, no hace nada.
2. Las cierra como caducadas y hace lo que dice su paso: contarlo como un no (lo que haga un no), parar o
   seguir con los pasos siguientes.
Entra: las preguntas que esperan, con su plazo.
Sale: la pregunta caducada (`flow.question.expired`) y su ejecución cancelada («Cancelada: nadie contestó a
tiempo «…».»; en un cambio del asistente, FLOW-F38, «…» es su acción, «Reservar una cita», en el idioma de quien
lee el historial) o seguida, con «Caducado» para un «Solo sigue si…» posterior; el historial dice «Nadie contestó
a tiempo». Un segundo repaso no vuelve a cerrar nada.
Si falla: una pregunta vencida que aún no ha cerrado el repaso ya no se puede contestar; si la automatización
está en pausa y tocaba seguir, la ejecución se cancela («Cancelada: la automatización se puso en pausa
mientras esperaba.»). Si alguien contesta justo cuando la cierra el repaso, gana uno solo.
Implicados: FLOW-F16, FLOW-F28, FLOW-F29, FLOW-F40

### FLOW-F31 Mandar un mensaje a un cliente
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. Con la Bandeja de WhatsApp en el negocio, pulsa **Enviar un mensaje** entre los botones para añadir de
   **Pasos**: el paso sale al final, abierto, con el título «Enviar un WhatsApp a un cliente».
2. En «A quién (su teléfono)» inserta el teléfono del cliente con **Insertar un dato** (el de su ficha, que ya
   está en formato internacional): solo lo recibe la conversación de WhatsApp de justo ese número
   internacional, nunca una nueva. Un número escrito a mano incompleto no le llega a nadie. La excepción es el
   recordatorio de la cita, que sale por el envío de plantilla de la bandeja y abre la conversación si ese número
   no tiene ninguna, con su plantilla aprobada y solo al número internacional exacto de la ficha.
3. Escribe el «Mensaje», con datos insertados: sale tal cual si el cliente te escribió en las últimas 24 horas,
   con cada dato en palabras (un sí o un no, una fecha y una hora, un importe del aviso o de un paso anterior),
   también en los huecos de la plantilla.
4. Elige la «Plantilla» entre tus plantillas aprobadas por Meta (debajo se ve su texto) y rellena un dato por
   cada hueco: pasadas las 24 horas, WhatsApp solo deja pasar una plantilla aprobada. Sin plantillas
   aprobadas lo dice: «Todavía no tienes plantillas aprobadas: crea una en WhatsApp › Ajustes.». Si la que
   eliges lleva arriba una foto, un vídeo o un documento, se manda con su archivo.
5. **Guardar** y, en **Permisos**, autoriza «Enviar un WhatsApp a un cliente».
Entra: el teléfono del cliente (de un aviso o de un paso anterior), las plantillas aprobadas de la Bandeja de
WhatsApp y la conversación de ese número.
Sale: al ejecutarse, el WhatsApp queda en la conversación del cliente en la bandeja, como uno enviado desde
ella, y sale por el número del negocio (`whatsapp_inbox.message.sent`); el mismo aviso nunca lo manda dos
veces.
Si falla: no sale nada y el motivo queda en el historial de la automatización: un número que no
está en formato internacional, con «+» y el prefijo del país (no se envía nada, para que nunca le llegue a
otra persona), un número sin conversación en este negocio («No hay ninguna
conversación de WhatsApp con el … en este negocio: no se ha enviado nada.»), salvo el recordatorio de la cita,
que abre la conversación con su plantilla aprobada, más de 24 horas sin plantilla,
el número de WhatsApp sin conectar o los mensajes del plan de este mes gastados. Una plantilla de publicidad
solo le llega a un cliente que lo haya aceptado en Clientes. Lo que Meta rechace después se ve en la
conversación de la bandeja («No entregado»). Sin la Bandeja de WhatsApp el botón no aparece; por correo
todavía no se puede.
Implicados: FLOW-F11, FLOW-F12, FLOW-F16, FLOW-F32, WHATSAPP_INBOX-F23, WHATSAPP_INBOX-F33, WHATSAPP_INBOX-F39

### FLOW-F32 Poner una foto, un vídeo o un PDF en la cabecera de un WhatsApp
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. En un paso **Enviar un mensaje**, elige en «Plantilla» una que lleve arriba una foto, un vídeo o un
   documento: debajo sale el archivo que se manda con ella y lo que acepta WhatsApp («JPEG o PNG, hasta 5 MB.»,
   «MP4, hasta 16 MB.» o «PDF, hasta 25 MB.»).
2. Si la plantilla ya tiene su archivo (la hiciste en WhatsApp › Ajustes), sale su nombre y su tamaño («Foto:
   carta.jpg · 6,2 KB») y se manda ese; para mandar otro, pulsa **Cambiar archivo**.
3. Si no lo tiene (la hiciste en WhatsApp Manager), sale «Ningún archivo elegido» y el aviso «Esta plantilla lleva
   una foto arriba: elígela o WhatsApp no la enviará.»: pulsa **Elegir archivo** y elige uno del tipo que pide.
4. El archivo se guarda en el acto en los archivos del negocio y el paso lo nombra. **Guardar**: al volver a abrir
   la automatización, el paso sigue nombrando su archivo.
Entra: la plantilla aprobada que eliges y el archivo, de este negocio.
Sale: al ejecutarse, el WhatsApp le llega al cliente con ese archivo arriba y queda en su conversación de la
bandeja, nombrando el archivo con el que salió (WHATSAPP_INBOX-F33). Si cambias de plantilla, el paso suelta el
archivo elegido.
Si falla: un archivo de otro tipo o más pesado de lo que acepta WhatsApp se dice debajo y no se sube («Elige una
foto JPEG o PNG.», «Este archivo pesa más de 5 MB: elige uno más ligero.»); si no se puede guardar, «No se pudo
subir el archivo. Inténtalo de nuevo.». Si el archivo que eligió el paso ya no está guardado, lo dice («El archivo
que había elegido este paso ya no está guardado: elígelo de nuevo.»); si no se puede leer ahora, «No se ha podido
leer el archivo de este paso.» con **Reintentar**. Sin archivo, al ejecutarse no sale nada y el motivo queda en el
historial de la automatización; un archivo de otro negocio nunca se manda.
Implicados: FLOW-F11, FLOW-F16, FLOW-F31, WHATSAPP_INBOX-F29, WHATSAPP_INBOX-F33

### FLOW-F33 Encender una automatización que trae otra app
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. Debajo de la galería, en **Viene con «Citas»** (una sección por cada app que trae automatizaciones hechas),
   toca una tarjeta: «Esta automatización viene con Citas.», qué hace y «Lo que podrá hacer, y por qué», cada
   permiso con la frase que escribió esa app.
2. Pulsa **Encenderla** («Empieza a funcionar ya, solo con estos permisos.»).
3. Sale ««…» está encendida.» y la tarjeta pasa a «Activa», con **Ponerla en pausa**, **Verla** (abre la
   automatización en el editor) y **Restaurar la de fábrica**.
4. Si ya se encendió antes, **Encenderla** solo la vuelve a encender tal como la dejaste: con tu nombre, tus
   pasos y tus permisos. Solo si se quedó sin ningún permiso vuelve a recibir los de su app.
5. También se la puedes pedir al asistente, por su nombre o diciendo lo que quieres que pase solo: te ofrece
   encenderla con una tarjeta que dice su nombre, qué hace y «Lo que podrá hacer, y por qué», cada permiso con su
   frase como en esta pantalla (todos, aunque sean más de cuatro), nunca solo cuántos son, y con
   tu sí queda encendida igual que con **Encenderla**. Nunca monta en su lugar una copia en pausa
   y sin permisos.
Entra: las automatizaciones que traen las apps activas del negocio, en el idioma de quien la enciende. Hoy:
«Cubrir el hueco cuando un cliente cancela» (Citas: cuando un cliente cancela su cita, una tarea de prioridad
alta para cubrir el hueco; las cancelaciones que hace el equipo no la arrancan) y «Revisar cada cita reservada
por internet» (Reservas online: cuando un cliente reserva en la página de reservas, una tarea para
revisar la cita), «Avisar por WhatsApp a la clienta cuando se confirma su cita» (Bandeja de WhatsApp: cuando se
confirma una cita, un WhatsApp a la clienta con el día, la hora, el servicio y el profesional, solo a la
conversación del número exacto de su ficha; WHATSAPP_INBOX-F23) y «Avisar por WhatsApp al cliente cuando se
confirma su reserva» (Bandeja de WhatsApp: cuando se confirma una reserva, un WhatsApp al cliente con el día, la
hora y los comensales, solo si ese número exacto tiene conversación; WHATSAPP_INBOX-F26).
Sale: la primera vez, una automatización nueva, encendida, con **exactamente** los permisos que pide su app
(ni uno más, aunque quien la enciende pueda hacer más cosas), en la misma operación (`flow.flow.created`,
`flow.flow.granted`, `flow.flow.enabled`): nunca queda encendida a medias. Pulsar dos veces, o dos personas a
la vez, es una sola automatización.
Si falla: si quien la enciende no puede hacer él mismo algo de lo que pide («No puedes permitir lo que tú no
puedes hacer: «…».»), no se crea nada; una que pide una app que el negocio no tiene (aunque solo la use el
asistente de un paso **Pedírselo al asistente**) no sale en su sección y la línea de abajo dice cuál falta; el
mensaje en rojo dentro de la tarjeta.
Implicados: FLOW-F04, FLOW-F12, FLOW-F17, FLOW-F21, FLOW-F34, FLOW-F35

### FLOW-F34 Poner en pausa una automatización que trae otra app, sin borrarla
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. En su tarjeta de **Viene con …**, pulsa **Ponerla en pausa**.
2. Sale ««…» está en pausa. No se ha borrado nada.» y la tarjeta pasa a «En pausa», con **Encenderla**.
3. En **Tus automatizaciones** se ve igual, «En pausa»: pausarla desde allí es lo mismo.
Entra: la automatización que se montó desde esa tarjeta.
Sale: en pausa (`flow.flow.paused`), con sus permisos y su historial; deja de arrancar como cualquier otra en
pausa (FLOW-F03).
Si falla: una que nunca se encendió, o que se borró: «Este negocio no ha encendido esa automatización: no hay
nada que cambiar.».
Implicados: FLOW-F03, FLOW-F33

### FLOW-F35 Restaurar la versión de fábrica de una automatización que trae otra app
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. Si su app trae ahora una versión distinta de la que se encendió, la tarjeta lleva «Versión nueva» y, al
   abrirla, «Hay una versión nueva de esta automatización.».
2. Pulsa **Restaurar la de fábrica** (sirve también para deshacer tus retoques).
3. Confirma con **Restaurar** («Se sustituirán tus cambios en esta automatización por la versión que trae hoy
   su app. Seguirá encendida o en pausa como esté ahora.») o **Dejar la mía**.
4. Sale «Hecho: esta automatización ya es la versión de fábrica.» y desaparece «Versión nueva».
Entra: la automatización que se montó desde esa tarjeta y la versión que trae hoy su app.
Sale: la misma automatización, con su historial, con el nombre, el arranque, los pasos y **exactamente** los
permisos de hoy (`flow.flow.updated`, `flow.flow.granted`); encendida o en pausa como estaba. Tus retoques no
la marcan como «Versión nueva»: solo un cambio de su app.
Si falla: una que nunca se encendió, o que se borró, «Este negocio no ha encendido esa automatización: no hay
nada que cambiar.»; si quien restaura no puede hacer él mismo algo de lo que pide, no cambia nada.
Implicados: FLOW-F33, FLOW-F36

### FLOW-F36 Reparar una automatización montada con un fallo que su app ya corrigió
Estado: hecho (servidor y pantalla)
Actor: la plataforma, propietario, administrador, asistente
Pantalla: Automatizaciones
Pasos:
1. No tienes que hacer nada: lo que su app corrigió después de que la montaras llega solo a tu automatización,
   aunque la hayas retocado, y sin ningún aviso encima de **Tus automatizaciones**. La tarjeta de **Viene con …**
   sigue diciendo «Versión nueva», como con cualquier otro cambio de su app.
2. Si su app estrechó cuándo arranca, ya no arranca en los casos que su app dejó fuera: la respuesta por WhatsApp
   montada antes de que su app dejara fuera los mensajes antiguos que trae la bandeja ya no contesta a ninguno. Al
   abrirla, su «Solo cuando…» ya lo dice.
3. Si su app fijó un dato de su paso **Pedírselo al asistente**, ese paso ya lo lleva: al abrirla sale en
   sus **Datos fijos**, y el asistente no lo ve ni puede cambiarlo. Así, la respuesta por WhatsApp
   montada antes de que su app fijara la ficha de quien escribe tampoco anula ni cambia la reserva de otra persona,
   ni siquiera tras el **Aprobar**.
4. Lo que su app pone no se quita desde tu automatización: en el editor, esa condición del «Solo cuando…» («Por
   cliente · igual a · Sí») y ese dato fijo («Reservar una cita › Origen»: «WhatsApp») dicen «Lo fija …: puedes
   cambiarlo, pero no quitarlo.», sin × y sin poder elegir otro dato. Tus salidas: darle otro valor (vale el tuyo),
   quitar esa consulta o acción de **Qué puede usar**, hacer que arranque con otro aviso, o hacer una copia, que es
   tuya entera.
5. Si le preguntas al asistente si a una de ellas le falta algo de lo que trae hoy su app, lo mira en lo que dice
   su app de ella, nunca lo supone: te dice qué añadiría la reparación, o que no le falta nada, sin proponerte
   otros permisos ni otros pasos.
Entra: las automatizaciones montadas desde una tarjeta de **Viene con …**, cuando se montaran, cuyo «Solo cuando…»
no tiene lo que su app le pone hoy mientras arrancan con el mismo aviso, o que dejan al asistente un dato que su
app fija hoy en ese paso.
Sale: lo que su app pone hoy, desde el primer momento y también en lo que ya estaba en marcha: cuenta al decidir si
arranca, va en lo que el asistente pida desde entonces y en un cambio que ya esperaba tu sí, cuya tarjeta en
**Esperan tu respuesta** dice en nombre de quién lo hará el sí. Solo lo que no pusiste tú: una condición que pusiste
sobre el mismo dato y un dato que fijaste tú se quedan con lo tuyo, y nada más de la automatización cambia; una que
hiciste arrancar con otro aviso no recibe ninguna condición de su app. Si un dato fijo queda vacío en una
ejecución, esa consulta o acción no se hace (FLOW-F38). Se lee así al abrirla y en **Probar**, y queda escrito
cuando la guardas o haces una copia (FLOW-F06). Una versión nueva que solo cambia palabras no cambia nada.
Si falla: si su app ya no está activa, su automatización tampoco puede arrancar con sus avisos. Un cambio que deja
fuera lo que su app pone, o deja vacío un dato que fija (pidiéndoselo al asistente o desde otro programa), no se
guarda, y nada cambia: junto a «Solo cuando…», ««…» pone una condición en «…»: dale otro valor, haz que empiece
con otra cosa o haz una copia.»; junto a **Datos fijos**, ««…» fija «…» de «…»: dale otro valor, quita «…» de lo
que puede usar o haz una copia.». Cada aviso nombra la app, el dato y la consulta o acción como los pinta el editor
(««Bandeja de WhatsApp» fija «Cliente» de «Reservar una cita»…»), igual que el resto de avisos al guardar una
automatización, nunca con sus nombres internos.
Implicados: FLOW-F06, FLOW-F13, FLOW-F21, FLOW-F29, FLOW-F33, FLOW-F35, FLOW-F37, FLOW-F38

### FLOW-F37 Paso «Pedírselo al asistente»
Estado: hecho
Actor: propietario, administrador
Pantalla: Editor de automatización
Pasos:
1. En **Pasos**, pulsa **Pedírselo al asistente**. Se abre su tarjeta.
2. En **Qué le pides**, escribe el encargo («Busca un hueco libre mañana para» y, con **Insertar un dato**, el
   «Nombre del cliente» del aviso). Los datos que insertas, del aviso o de los pasos anteriores, se rellenan en el
   momento de pedírselo. Cerrado, el paso se llama «Pedírselo al asistente» y enseña debajo el comienzo del encargo,
   en dos líneas como mucho y cortado con «…», para que los pasos de después se vean sin desplazarse; el encargo
   entero se lee y se cambia al abrirlo.
3. En **Qué puede usar**, elige con **Añadir una consulta o una acción** lo que el asistente podrá consultar o
   hacer (solo salen las que usan las pantallas del Hub, menos lo que el agente no hace nunca); × quita una. Sin ninguna, solo puede contestar con
   palabras: «Nada todavía: solo puede contestar con palabras.». «Anular una reserva» y «Anular una cita» solo salen
   con «Que me lo pregunte», y la tarjeta avisa: «Solo tras el sí de alguien que también puede hacerlo: «Anular una
   reserva».».
4. Si quieres que una consulta o una acción reciba siempre un dato que no decide el asistente, en **Datos fijos**
   elige con **Fijar un dato** cuál («En nombre del cliente», de «Anular una reserva») y rellénalo, con
   **Insertar un dato** si quieres (la «Ficha» que leyó un paso anterior). Cada dato sale una sola vez y con su
   nombre, con la consulta o la acción debajo: un registro que se toma por su id o por sus palabras (el «Cliente»
   y la «Profesional» de una cita, los «Servicios» de «Buscar horas libres») es un solo dato, como en **Añadir
   información**, y un dato insertado solo que es un id vale como el registro por su id, sin que cambie
   de nombre; la clave que evita guardar dos veces lo mismo tampoco se fija. Uno de sí o no se elige entre «Sí» y «No», y uno de lista cerrada por sus nombres («Origen»:
   «WhatsApp»). Sale como «Anular una reserva › En nombre del cliente», y uno por el id de su registro, con el
   nombre de este («Anular una cita › Cliente»); × lo quita, y quitar algo de **Qué puede usar** quita también sus datos fijos. Uno que fija la
   app de la receta desde la que la montaste no tiene ×: dice «Lo fija …: puedes cambiarlo, pero no quitarlo.».
   Sin ninguno: «Ninguno: el asistente rellena todos los datos.». La tarjeta lo explica: «El asistente no los ve ni
   puede cambiarlos: se rellenan al pedírselo, y una herramienta con un dato fijo vacío no se usa.».
5. En **Cambios**, elige «Que me lo pregunte» (de fábrica) o «Que lo haga por su cuenta». La tarjeta lo explica:
   «Lo que quiera cambiar espera un sí en Automatizaciones, en «Esperan tu respuesta». Lo que solo consulta nunca
   espera.» o «Hace los cambios por su cuenta, como esta automatización, con los permisos que le has dado.».
6. Ajusta **Vueltas como mucho** (de 1 a 10; de fábrica, 6) y, si quieres, **Más opciones**.
7. Pulsa **Guardar** y, en **Permisos**, concede cada consulta o acción que puede usar.
Entra: el encargo, lo que puede usar, sus datos fijos, cómo hace los cambios y las vueltas.
Sale: el paso. Los pasos de después pueden insertar «Texto», lo que ha contestado, sin las marcas de formato
del chat (negritas, cursivas, tachados ni almohadillas de título), y, si un cambio esperó tu
respuesta, «Aprobada», «Nota» y «Contestada por». **Probar** dice «Se lo pediría al asistente: …» con el encargo
rellenado, sin pedírselo, y cada dato fijo con el valor que tendría, o qué no se usaría por quedar vacío
(FLOW-F13). Cada consulta o acción que nombra pasa a pedir su permiso.
Si falla: un encargo vacío, unas vueltas fuera de 1 a 10 (con el motivo debajo de **Vueltas como mucho**, que sigue
diciendo lo escrito) o un encargo con un secreto no se guardan; tampoco algo que el
negocio no tiene, que necesita a una persona delante o que el asistente no puede usar («El asistente no puede
usar «…».»), junto a **Qué puede usar**. Con «Anular una reserva» o «Anular una cita» puesta y «Que lo haga por su
cuenta», tampoco:
««…» necesita antes el sí de una persona: elige «Que me lo pregunte».». Junto a **Datos fijos**, no se guarda un
dato fijo de algo que no puede usar (««…» tiene datos fijos, pero el asistente no puede usarla: añádela a lo que
puede usar o quita sus datos fijos.»), uno que esa consulta o acción no tiene (««…» no es un dato de «…».»), uno
sin valor («Dale un valor a «…» de «…», o quítalo.»), una cifra con decimales que se puede leer de dos maneras
(«1.000»: 1000 o 1), que dice sus dos lecturas, ni uno que lee un secreto o un paso de después, como el encargo. Uno
que fija su app, sin valor o quitado, tampoco.
Implicados: FLOW-F11, FLOW-F12, FLOW-F13, FLOW-F17, FLOW-F25, FLOW-F29, FLOW-F38, FLOW-F39

### FLOW-F38 El asistente hace el paso que le toca dentro de una automatización
Estado: hecho
Actor: la plataforma, asistente
Pantalla: ninguna (se ve en Historial)
Pasos:
1. Una ejecución llega a un paso **Pedírselo al asistente**. **Ejecutar ahora** responde al momento: «Se ha
   ejecutado y el asistente está en ello: míralo en Historial.»; el historial dice «Se lo ha pedido al
   asistente; contesta en un momento.».
2. El Hub se lo da por detrás al agente del negocio, sin nadie delante (AGENT-F06), con el encargo ya rellenado y solo lo que
   el paso nombra **y** la automatización tiene concedido; nunca con los permisos de una persona. Quien trabaja en el paso,
   al que esta pantalla llama «el asistente», es el agente: lo que cambia queda apuntado como «Agente de ERPlora». Los datos fijos del paso
   (FLOW-F37) no se le enseñan: se rellenan con los datos de la ejecución, como el encargo, y van en cada consulta o
   acción que los lleva, por encima de lo que el asistente mande para ellos o aunque no los mande. Así, la
   respuesta por WhatsApp solo anula o cambia la reserva de quien escribe, aunque le pidan la de otra persona. En
   una automatización que trae otra app, también los que su app fijó después de montarla (FLOW-F36).
   Aquí no busca en la web ni conoce el tipo de cambio entre monedas, aunque en el chat el asistente pueda. Sí tiene la
   fecha y la hora del negocio con los siete días siguientes por su nombre (BASE-F93).
3. Lo que el asistente consulta se hace en el acto y no se le pregunta a nadie; el historial dice «El asistente
   ha usado «…».». Lo que consulta o cambia le llega como en el chat: las horas en la del negocio y los importes en
   su moneda, como los enseñan las pantallas (BASE-F93).
4. Lo que quiere cambiar:
   - con «Que me lo pregunte», no se hace: espera en **Esperan tu respuesta** como «El asistente quiere cambiar
     algo en «…»», con lo que quiere hacer justo debajo («Anular una reserva»), lo que dijo, sin marcas de formato, y los datos que
     mandaría, dichos en palabras y en el idioma de quien la abre como en la tarjeta del chat (FLOW-F29), y la ejecución se para ahí («El asistente quiere «…»: espera un
     sí hasta el ….»). Espera un cambio cada vez: si pide varios a la vez, los de detrás del primero no se hacen.
     Un sí lo hace en ese momento, como la automatización, y el paso vuelve al asistente con lo que ha pasado (el
     cambio hecho, o lo que la acción no aceptó, y que los demás no se han hecho), para que lo cuente o pida el
     siguiente, que vuelve a esperar su sí; la ejecución no sigue hasta que contesta sin pedir nada. Esa vuelta no
     gasta otra respuesta si el sí llega en 15 minutos; más tarde cuenta como una primera vuelta (una respuesta del mes,
     FLOW-F39). Un no, o nadie contesta en 72 horas, cancela la ejecución sin hacer nada, y el historial dice la
     acción que no se hizo («Cancelada: Marta contestó que no a «Anular una reserva».», FLOW-F29, F30).
     «Anular una reserva» solo la aprueba quien también puede anular reservas, y «Anular una cita», quien puede cambiar
     las citas de cualquier profesional (no vale quien solo puede con las suyas): a cualquier otro se le dice «Solo
     puede decir que sí a «Anular una reserva» quien también puede hacerlo.» y la pregunta sigue esperando. La tarjeta
     dice qué cita es (de quién, cuándo y con quién) a quien puede verla; la cita se anula como la anularía la clienta:
     fuera de la política del negocio no se anula, y el asistente lo oye y lo puede decir (APPOINTMENT-F06).
     Una automatización que trae una app puede llevar además un aviso de espera: en cuanto el cambio queda esperando se
     manda, una vez por cambio, con las palabras del asistente en el idioma de quien espera (o, si no las da, con las que
     trae la app). Es otro de sus permisos, el historial lo dice («El asistente ha usado «…».») y, si no se puede mandar,
     el cambio espera igual (WHATSAPP_INBOX-F24). Con un no, o si nadie contesta a tiempo, la automatización puede hacer
     además otra acción suya para que quien fue avisado no quede olvidado, como marcar su conversación.
     Cuando cada mensaje de una conversación arranca una ejecución (WHATSAPP_INBOX-F24), el asistente oye además qué
     cambios pidió ya en ella en las últimas 72 horas y cómo está cada uno: espera un sí, alguien dijo que no, nadie
     contestó a tiempo, está hecho o no se pudo hacer. Uno que haría lo mismo que otro que aún espera, aunque cambien
     el motivo o las notas que escribe al lado, no se propone dos veces: el asistente oye que ya espera y el historial dice que lo ha intentado y no se ha aceptado;
   - con «Que lo haga por su cuenta», se hace en el acto, como la automatización, con las mismas comprobaciones
     que su botón en la pantalla; si pide varios a la vez, se hacen todos y se le devuelve lo que pasó con cada uno.
     Anular una reserva o una cita nunca se le ofrece así.
5. Cuando contesta sin pedir nada más, el historial dice «El asistente ha contestado:» y, debajo, lo que contestó,
   con el mismo formato que en su panel: tablas, listas, citas y enlaces a pantallas del negocio (BASE-F95). La
   ejecución sigue con los pasos de después. Lo que contesta lo entrega aparte de lo que se dice a sí mismo mientras
   trabaja, que ni se guarda ni se manda a nadie. En una automatización que trae una app puede entregar con ello otros
   datos que la app le pide (qué parte de la carta mandar, qué no sabe), que leen los pasos de después
   (WHATSAPP_INBOX-F43, F44).
Entra: el encargo, lo que el paso nombra y la automatización tiene concedido, y los datos de la ejecución.
Sale: lo que contestó al final, después de los cambios, para los pasos de después y en el historial; con «Que me
lo pregunte», además, la última respuesta de la persona. Lo que consulta o cambia avisa como si lo hiciera la
automatización: la que arranca con lo que hizo su propio paso no vuelve a empezar (FLOW-F21).
Si falla: sin agente, el paso no corre y el historial dice por qué: «Este negocio no tiene agente, que es quien hace este
paso: su plan no lo incluye. Sube de plan para tenerlo.», «El agente, que es quien hace este paso, no está asignado a
Automatizaciones. Asígnalo en «Agente».», la app Agente apagada, o una demo, que no tiene agente. Lo que no le has concedido no se le ofrece y, si lo pide, no se hace; lo que la acción rechaza
(«El asistente ha intentado «…», que no lo ha aceptado.») se lo dice al asistente para que lo cuente. Lo que el
agente no hace nunca (AGENT-F04) no se le ofrece aunque lo tengas concedido. Si un dato
fijo queda vacío en esa ejecución (no se encontró la ficha), esa consulta o acción no se hace ni espera un sí: el
asistente lo sabe, para contarlo, y el historial dice «El asistente ha intentado «…», pero «…», que fija este paso,
estaba vacío: no se ha hecho.». Si llega
al tope de vueltas sin terminar, se para: «El asistente ha usado sus … vueltas sin terminar.».
Si erplora.com no contesta o falla, lo intenta tres veces en total (al segundo y a los tres segundos) sin
repetir nada del negocio y, si sigue igual, se para con el motivo («El asistente no ha podido contestar ahora.»,
«No ha podido llegar al asistente de erplora.com.») y, debajo, «Reanúdala dentro de un rato.»; las respuestas del mes acabadas, o un negocio que no
funciona, no se reintentan («Las respuestas del agente de este mes se han acabado…»). Todas se pueden reanudar
(FLOW-F24) o seguir con «Si falla, sigue» (FLOW-F25). Si el proceso se cae mientras piensa, se lo vuelve a pedir a
los 5 minutos, desde lo que ya había hecho. Si alguien dice que sí cuando la acción ya no está concedida, no se
hace, y el aviso la nombra como el historial: ««…» ya no está permitida o disponible, así que el cambio del
asistente no se ha hecho.»; si la acción ya no existe, «Esa acción ya no está permitida o disponible, así que el
cambio del asistente no se ha hecho.».
Implicados: AGENT-F01, AGENT-F06, APPOINTMENT-F06, FLOW-F16, FLOW-F21, FLOW-F24, FLOW-F25, FLOW-F29, FLOW-F30, FLOW-F37,
FLOW-F39, FLOW-F40

### FLOW-F39 El SaaS atiende el paso de IA de una automatización
Estado: hecho
Actor: la plataforma
Pantalla: ninguna
Pasos:
1. Cada vez que el paso necesita al modelo, el Hub llama con la llave del negocio, sin persona delante, a la puerta del
   agente de erplora.com, que tiene su propio modelo y su propio cupo, aparte del asistente. No busca en la web.
2. erplora.com gasta las respuestas del mes del agente, nunca los mensajes del asistente: la primera vuelta de cada paso,
   una; las vueltas que le devuelven lo que consultó o hizo en los 15 minutos siguientes, ninguna (pasado ese tiempo, por
   ejemplo tras esperar el sí de una persona, la vuelta cuenta una).
3. Contesta lo que dice el agente y lo que quiere consultar o hacer, y no guarda nada de la conversación.
Entra: el encargo, lo que el paso puede usar y, en las vueltas siguientes, lo ya hablado.
Sale: la respuesta para el Hub y el gasto del mes, que se ve en la pantalla Agente (AGENT-F03).
Si falla: dice si vale la pena repetir: el proveedor caído o un fallo interno, sí; las respuestas del mes acabadas, un
negocio sin agente o que no funciona o una petición que no cuadra, no.
Implicados: AGENT-F03, FLOW-F37, FLOW-F38

### FLOW-F40 Enterarse de que una automatización espera tu respuesta
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Automatizaciones
Pasos:
1. Una automatización se para a preguntar, o el asistente quiere hacer un cambio con «Que me lo pregunte». La campana
   del Hub cuenta las preguntas que puedes contestar tú, las mismas que enseña **Esperan tu respuesta**: «1 automatización espera tu respuesta» («2 automatizaciones esperan tu respuesta»), con
   «Nada sigue adelante hasta que digas que sí o que no.»; el aro de la campana enseña lo que queda para que caduque
   la primera.
2. «Contestar ahora» abre **Automatizaciones**, con **Esperan tu respuesta** arriba del todo.
3. En la app instalada avisa además una notificación del sistema, una por pregunta: «Una automatización espera tu
   respuesta», con la automatización y lo que pregunta («Contestar por WhatsApp · Reservar una mesa»; en un cambio
   del asistente, su acción en tu idioma). Al tocarla se abre **Automatizaciones**.
4. Al contestarla alguien, al caducar o al borrar la automatización, la campana deja de contarla sola; sin
   ninguna, no sale.
Entra: las preguntas que esperan y lo que la persona puede contestar.
Sale: el recuento (`flow.question.count_pending`) y los avisos (`flow.question.notices`); nada cambia.
Si falla: la campana conserva lo último que leyó y lo dice con **Reintentar**; la pregunta sigue en **Esperan tu
respuesta**. Con las notificaciones negadas en el dispositivo, avisa solo la campana.
Implicados: la campana de la barra superior, los avisos de la app instalada, BASE-F113, FLOW-F28, FLOW-F29, FLOW-F30,
FLOW-F38

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien
habla) y la API, con las mismas reglas y los mismos permisos, salvo guardar un secreto, que el asistente no
hace (su valor se teclea en la pantalla), y lo que hace solo la plataforma, que nadie pide. Una automatización
se nombra por su id o por su nombre (o parte de él); si un nombre vale para varias, se dice cuáles
(`flow.ambiguous_flow`).

Antes de cambiar nada, el asistente pide confirmar con su tarjeta (BASE-F97), que nombra cada registro como lo
nombran las pantallas de Automatizaciones, nunca por su código: una automatización y un borrador, por su nombre;
una ejecución, por su automatización y cuándo empezó, como el Historial («Bienvenida · 15 oct 2026, 21:00»); una
pregunta, por lo que pregunta. Un registro que quien confirma no puede ver (una ejecución, para quien solo contesta
preguntas; una pregunta hecha a otro rol) no sale en la tarjeta.

Una automatización dicha con palabras se busca como la buscará la acción, y la tarjeta dice la que encuentra, con
su nombre entero: «Automatización: Felicitar el cumpleaños» cuando se dijo «la del cumpleaños». Si lo dicho vale para
varias o para ninguna, no sale tarjeta: el asistente oye cuáles encajan, o que no existe, y pregunta cuál. Con una de
las que traen otras apps, encenderla la nombra como su tarjeta de **Viene con …**; pausarla, restaurarla o repararla
nombran la automatización que se montó desde ella, como **Tus automatizaciones**, y si este negocio no la ha
encendido no sale tarjeta. El sí vale solo para lo que enseñó la tarjeta: si antes de confirmar otra encaja mejor con
lo dicho, no se toca nada y sale la tarjeta nueva.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las automatizaciones, con búsqueda, filtros, orden y su última ejecución, en páginas de hasta 100 (en vivo) | ver | F01, F02, F05 | `flow.flow.list` |
| Una automatización, con los permisos que necesita y los que le faltan (en vivo) | ver | F09–F16, F25, F27, F28, F31, F32, F37 | `flow.flow.detail` |
| Las ejecuciones de una automatización, de 20 en 20, y cuántas fallaron (en vivo) | ver | F16 | `flow.run.list` |
| Una ejecución, con las palabras con que se nombra (su automatización y cuándo empezó) | ver | F24 | `flow.run.get` |
| Los borradores pendientes del asistente (en vivo) | ver | F01, F18, F19 | `flow.draft.list` |
| Un borrador del asistente, esté pendiente, usado o descartado | ver | F18, F19 | `flow.draft.get` |
| Los avisos y las acciones de las apps activas, con los datos que pide cada acción y los que deja (también los de dentro de un objeto); todos, o solo los de unas apps o unos nombres, enteros o solo sus nombres | ver | F01, F05, F10, F11, F17, F25, F27, F28, F31, F37 | `flow.catalog.read` |
| El último aviso real de un tipo, con sus datos | gestionar | F11, F13 | `flow.event.sample` |
| Lo que haría una automatización con el último aviso real, sin ejecutar nada | gestionar | F13 | `flow.flow.test` |
| Cuántas automatizaciones de un aviso pueden hacer una acción, cuántas encendidas y cuántas a medias | ver | F20 | `flow.flow.status` |
| Los nombres de los secretos del negocio, nunca su valor, y si el servidor puede guardarlos (en vivo) | gestionar | F26, F27 | `flow.secret.list` |
| Las preguntas que espera contestar esta persona, las que caducan antes primero, hasta 100, y de cada cambio del asistente su acción y sus datos en palabras, leídos como esa persona y en su idioma (en vivo) | contestar | F01, F29, F38 | `flow.question.list` |
| Una pregunta que espera respuesta, como sale en «Esperan tu respuesta», solo para quien puede contestarla | contestar (su rol) | F29 | `flow.question.get` |
| Cuántas preguntas esperan la respuesta de esta persona y cuándo caduca la primera: lo cuenta la campana; no es herramienta del asistente (en vivo) | contestar | F40 | `flow.question.count_pending` |
| Las preguntas que esperan su respuesta hechas hace poco, de la más nueva a la más antigua, con su automatización y qué preguntan: los avisos del dispositivo; no es herramienta del asistente (en vivo) | contestar | F40 | `flow.question.notices` |
| Las automatizaciones hechas que traen las apps activas, con lo que hacen, sus permisos y por qué, y la que se montó de cada una (encendida, «Versión nueva», qué repararía); y las que el negocio no puede usar, con su motivo (en vivo; el asistente sigue leyendo con `offset` donde se cortó una respuesta que no le cabía de una vez) | ver | F01, F33–F36 | `flow.recipe.list` |
| La automatización que se montó desde una que trae otra app: lo que lee la tarjeta del asistente para nombrarla al pausarla, restaurarla o repararla, y lo que esas acciones comprueban antes de enseñarla; no es una herramienta del asistente ni tiene ruta en la API | ver | F34–F36 | `flow.recipe.automation` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea una automatización (de cero, de una tarjeta o de un borrador), en pausa y sin permisos | gestionar | F04, F09, F18 | `flow.flow.create` |
| Cambia el nombre, el disparador o los pasos (el interruptor es `set_enabled`); no deja quitar lo que fija la app de su receta (`flow.recipe_fixed`) | gestionar | F10, F11, F14, F25, F27, F28, F31, F32, F36, F37 | `flow.flow.update` |
| Enciende o pausa | gestionar | F03, F14 | `flow.flow.set_enabled` |
| Hace una copia en pausa y sin permisos | gestionar | F06 | `flow.flow.duplicate` |
| Borra (su historial se queda) | gestionar | F07 | `flow.flow.delete` |
| Fija la lista entera de acciones y consultas que puede hacer | gestionar | F12, F27, F31, F37 | `flow.flow.grant` |
| La ejecuta ahora | gestionar | F15 | `flow.flow.run` |
| Deja un borrador del asistente | gestionar | F17 | `flow.draft.propose` |
| Descarta un borrador | gestionar | F19 | `flow.draft.dismiss` |
| Arranca las automatizaciones de un aviso | solo la plataforma | F21 | `flow.run.react` |
| Al borrar los datos de un cliente, cancela las ejecuciones que aún podían seguir con lo suyo y hace olvidar lo que leyeron y los textos libres de su historial a toda ejecución que nombra su ficha, o la conversación de WhatsApp borrada, también a las terminadas (CUSTOMER-F16, WHATSAPP_INBOX-F10) | solo la plataforma | F23 | `flow.customer.erase` |
| Arranca las de horario o fecha que toca | solo la plataforma | F22 | `flow.schedule.fire_due` |
| Sigue las ejecuciones cuya espera terminó | solo la plataforma | F23 | `flow.run.resume_due` |
| Reanuda una ejecución parada por un error en el paso que falló | gestionar | F24 | `flow.run.retry` |
| Guarda (o cambia) un secreto, sellado | gestionar (nunca el asistente) | F26 | `flow.secret.set` |
| Borra un secreto | gestionar | F26 | `flow.secret.delete` |
| Hace, por detrás, la llamada de una ejecución que la espera | solo la plataforma | — | `flow.run.call` |
| Toma la llamada de una ejecución para hacerla | solo la plataforma | — | `flow.run.claim_call` |
| Apunta cómo acabó la llamada y sigue la ejecución | solo la plataforma | — | `flow.run.record_call` |
| Contesta sí o no, con una nota, a una pregunta de una automatización | contestar (su rol) | F29 | `flow.question.answer` |
| Cierra las preguntas que nadie contestó a tiempo | solo la plataforma | F30 | `flow.question.expire_due` |
| Enciende una automatización que trae otra app: la primera vez la crea encendida con exactamente sus permisos; después solo la enciende | gestionar | F33 | `flow.recipe.enable` |
| La pone en pausa, sin borrarla | gestionar | F34 | `flow.recipe.disable` |
| Le devuelve la versión que trae hoy su app, con sus permisos, encendida o en pausa como esté | gestionar | F35 | `flow.recipe.restore` |
| Deja escrito lo que su app le corrigió y ya cuenta: lo que le falta a su «Solo cuando…» y los datos fijos de su paso del asistente (sin pantalla: no hay nada que esperar del dueño) | gestionar | F36 | `flow.recipe.repair` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Automatización nueva | Crear o copiar | `id` | `flow.flow.created` |
| Automatización cambiada | Guardar nombre, disparador o pasos | `id`, `version` | `flow.flow.updated` |
| Encendida | Encenderla | `id` | `flow.flow.enabled` |
| En pausa | Pausarla | `id` | `flow.flow.paused` |
| Permisos cambiados | Conceder o retirar | `id` | `flow.flow.granted` |
| Borrada | Borrarla | `id` | `flow.flow.deleted` |
| Ejecución empezada | Arranca una ejecución | `id`, `flow_id` | `flow.run.started` |
| Ejecución en espera | Llega a un «Esperar», a «Llamar a otro sistema» o a «Preguntar antes a alguien» | `id`, `flow_id`, `resume_at` | `flow.run.parked` |
| Ejecución reanudada | Termina la espera o se reanuda desde el paso que falló | `id`, `flow_id` | `flow.run.resumed` |
| Ejecución terminada | Termina bien, por una condición, por un error o cancelada | `id`, `flow_id`, `status` | `flow.run.finished` |
| Borrador propuesto | El asistente deja un borrador | `id` | `flow.draft.proposed` |
| Borrador usado | Se crea la automatización desde él | `id`, `flow_id` | `flow.draft.used` |
| Borrador descartado | Se descarta | `id` | `flow.draft.dismissed` |
| Secreto guardado | Guardar o cambiar un secreto | `id` | `flow.secret.saved` |
| Secreto borrado | Borrarlo | `id` | `flow.secret.deleted` |
| Pregunta hecha | Una ejecución llega a «Preguntar antes a alguien» | `id`, `run_id`, `flow_id` | `flow.question.asked` |
| Pregunta contestada | Alguien contesta sí o no | `id`, `run_id` | `flow.question.answered` |
| Pregunta caducada | Nadie la contestó a tiempo | `id`, `run_id` | `flow.question.expired` |

Los avisos llevan ids, nunca nombres ni contenidos.

### A qué reacciona y lo que necesita de otras apps
- **A todos los avisos de las apps activas** (FLOW-F21), salvo los suyos: es la única app que escucha
  cualquier aviso. Hace las acciones y consultas de otras apps **por su nombre** (`task.task.create`),
  con sus reglas y sus mensajes, nunca tocando sus datos; por eso no necesita ninguna app
  (`requires` vacío): una automatización que nombra una app apagada falla con su motivo, visible.
- **«Enviar un mensaje»** (FLOW-F31) es una acción de la Bandeja de WhatsApp, `whatsapp_inbox.message.notify`,
  la única de enviar que una automatización puede tener: solo a la conversación viva del número internacional
  exacto, texto dentro de las 24 horas y plantilla aprobada fuera, con el tope del mes; sale por el mismo camino
  que lo enviado desde la bandeja. El envío de la bandeja (`whatsapp_inbox.message.send`, a cualquier número)
  sigue necesitando a una persona delante. La «Plantilla» ofrece las que la bandeja sabe rellenar
  (`whatsapp_inbox.template.list` con `fillable`); el archivo de una cabecera con foto, vídeo o documento
  (FLOW-F32) lo guarda la bandeja en los archivos del negocio (`whatsapp_inbox.template_sample.upload`, con el
  permiso de responder de quien edita) y el paso guarda solo su id (`template.header_sample`), que lee al abrirse
  (`whatsapp_inbox.template_sample.detail`); al ejecutarse, la bandeja manda solo un archivo de este negocio.
- **A su propio `flow.run.parked`**: cuando una ejecución espera a «Llamar a otro sistema», el worker hace la
  llamada (`flow.run.call`, FLOW-F27); nunca la petición que la dejó esperando.
- **Al borrado de los datos de un cliente** (`customer.customer.erased`, CUSTOMER-F16) **y de una
  conversación de WhatsApp** (`whatsapp_inbox.conversation.erased`, WHATSAPP_INBOX-F10): antes de arrancar lo que
  espera ese aviso, y en la misma entrega, cancela las ejecuciones que esperan, llaman, preguntan o se pueden
  reanudar y cuyo dato guardado nombra esa ficha (`flow.customer.erase`, FLOW-F23 y F24); lo que leyeron sus pasos y
  los textos de sus preguntas se vacían. En la misma pasada, toda ejecución que nombra la ficha, también una ya
  terminada, olvida los textos libres de su historial (FLOW-F16). La busca por el id de la ficha (en lo que la
  arrancó, en lo que leyeron sus pasos o entre los ids de lo que leyeron y ya olvidó), nunca por un nombre o un
  teléfono. Repetir el aviso no cambia nada.
- De la plataforma: la zona horaria del negocio (los horarios) y los avisos del outbox (el último de un
  tipo, para Probar y los ejemplos).

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Bandeja de WhatsApp | Las plantillas que sabe rellenar, para elegir una en el paso | F31, F32 | `whatsapp_inbox.template.list` |
| Bandeja de WhatsApp | Guardar el archivo de la cabecera y leerlo al abrir el paso | F32 | `whatsapp_inbox.template_sample.upload`, `.detail` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver las automatizaciones, sus ejecuciones y los borradores | sí | sí | no | no | `flow.view` |
| Crear, cambiar, encender, conceder, ejecutar, borrar; probar; decidir borradores; contestar lo que se pregunta a quien lleva el negocio | sí | sí | no | no | `flow.manage` |
| Ver «Esperan tu respuesta» y contestar lo que se pregunta a los empleados | sí | sí | sí | sí | `flow.answer` |
| Contestar lo que se pregunta a los responsables | sí | sí | sí | no | `flow.answer_manager` |

## Para quien lo mantiene

- **Orden de la lista** (`base.ordering.list_order_for`): «Últimas tocadas primero» o
  «Nombre», y el `id` para desempatar, todo en la dirección de la lista: la descendente es la ascendente leída al revés,
  empates incluidos. Lo fija `test_ties_go_by_id_in_the_lists_own_direction`.
- **Anatomía**: `apps.py`, `models.py`, `document.py` (el documento de una automatización: rutas de
  datos, plantillas `{{…}}`, condiciones, horarios y permisos que pide; puro, sin base de datos),
  `schemas/`, `queries/`, `services/` (con el motor), `events.py`, `live.py`, `api.py`, `admin.py`,
  `locale/`, `frontend/` y un `tests/test_<fichero>.py` por fichero, más
  `tests/test_integration_apps.py` (Clientes, Ventas y Tareas de verdad) y `tests/test_concurrency.py`.
- **Modelos**: `Flow` (nombre, encendida, disparador aplanado —`trigger_kind`, `trigger_event`,
  `trigger_filter`, `schedule`, `run_at`, `next_fire_at`—, `steps`, `grants`, `version`, `language`,
  borrado lógico `deleted_at`), `FlowRun` (versión y copia de los pasos con que empezó,
  `trigger_key` único por automatización, `input`, `status`, `step_index`, `log`, `outputs`, `read_ids`,
  error, `resume_at`, `chain`), `Draft`, `Secret` (nombre único y valor sellado, FLOW-F26) y `Question` (FLOW-F28:
  ejecución y paso únicos, texto ya rellenado, `role`, `on_no`, `on_timeout`, `expires_at`, `status`, quién
  y cuándo contestó y la nota). UUIDv7, sin `hub_id`. `Flow.recipe` (`<app>/<id>`, vacío en las del negocio) y
  `Flow.recipe_digest` dicen de qué receta y de qué versión salió (FLOW-F33); una restricción única parcial
  (`flow_flow_one_per_recipe`, solo entre las no borradas) deja una por receta.
- **El documento**: `trigger` = `{kind: event, event, filter}` · `{kind: schedule, every: day|week|month,
  weekday 0–6 (lunes 0), day 1–31, time "HH:MM"}` · `{kind: at, at}` · `{kind: manual}`; `steps` = lista
  de `{id, kind: command|query|condition|delay|http, …}`; `http` = `{method, url, headers, body, timeout}`
  (FLOW-F27), cuyos textos pueden leer además `secret.<NOMBRE>` y `run.idempotency_key` (ningún otro paso). Un valor es un literal, una **ruta**
  (`input.total`, `steps.s1.id`: conserva el tipo) o un texto con `{{ruta}}` (siempre texto). Raíces:
  `input` (lo que trajo el aviso o la ejecución a mano) y `steps.<id>` de un paso anterior. Sin índices
  de lista. Condición: `{ruta: {eq|neq|in|exists|contains|gt|gte|lt|lte: valor}}`, todas a la vez; un
  dato que no está nunca cumple salvo `exists: false`. Todo paso salvo `condition` admite `run_if` (una
  condición: si no se cumple, se salta, queda `skipped` en el log y, en una acción o consulta,
  `steps.<id>.skipped`), y `command`/`query` admiten `on_error: continue` (el fallo queda en el log con
  `continued`, deja `steps.<id>.failed` y `error_code`/`error_message`, este en el idioma de la automatización,
  y la ejecución sigue). Sin ellos el
  paso se guarda sin esas claves (`exclude_none`); un `run_if` ilegible para con `flow.run_if_unreadable`, que no
  se reanuda (FLOW-F25).
- **Una consulta trae como mucho 100 filas**, el tope de toda lista del Hub.
- **Catálogo sin inventar nombres**: los avisos son los `events.ALL` de las apps activas (todas declaran
  el suyo), menos los de su `events.SYSTEM_ONLY`, que solo anota la plataforma y no arrancan nada (la limpieza
  programada de Impresión y lo que trae de vuelta una recuperación, que nunca arranca una automatización); cada
  aviso ofrecido tiene su frase `flow.events.*` en `en` y en `es` (`test_event_words.py`); las acciones y consultas, las operaciones registradas de las apps activas cuyo permiso
  declara su app (las de «solo la plataforma» quedan fuera) **y que no necesitan a una persona delante**:
  toda operación con `ai.risk == "high"` (anular, devolver, borrar, enviar a Hacienda, `go_live`…) o que
  se hace en persona (`ai.in_person`: sentar a una reserva en la puerta, `reservation.reservation.seat`;
  ningún sistema del mercado sienta por una automatización) queda fuera y se rechaza
  al guardar, al conceder y al ejecutar con el código `flow.high_risk`. «Activas» son las
  que `base.apps_on.active_apps(ctx.scope)` resuelve con los derechos del SaaS y `base.activation.off_apps`, la
  misma lectura que usa el relay y la guarda de operaciones; `queries.catalog.active_apps` solo descarta `flow` y
  devuelve sus configuraciones. Una acción de una app apagada después de guardarla deja la ejecución en
  `flow.action_unavailable`, sin borrar la automatización; se reanuda tras encenderla (hub#1054). El catálogo
  dice también las apps apagadas (`off_apps`), para que el editor explique un paso o un aviso que falta, y al
  guardar el motivo es `OFF_ACTION`/`OFF_EVENT`, no «no existe». Lo que una receta fija (`fixed_filter`,
  `fixed_by_app`, `fixed_data`) se lee de todas las apps instaladas, encendidas o no (`recipes.declarations()`
  sin negocio): una ejecución en curso que se reanuda con herramientas de otra app encendida nunca pierde lo que
  su app fijó (hub#447). El motor programado corre en el negocio de cada hub: el worker pasa
  `Scope("host", <slug>)` a `scheduler.run_due` (`base.hub_visits`).
- **La excepción «Que me lo pregunte»**:
  `queries.catalog.ASK_FIRST` (`reservation.reservation.cancel` y `appointment.appointment.cancel`, hub#634; nunca lo
  que se hace en persona, `asks_first`)
  entra en `ask_first_catalog`, sale en `flow.catalog.read` con `ask_first: true` (el editor no lo ofrece a
  «Hacer algo» ni a «Que lo haga por su cuenta»), se guarda solo como herramienta de un paso `assistant` con
  `mode: ask` (`operation_problem(…, asking=True)`), se concede solo si un paso así lo nombra (`asked_first`) y
  `_offered` no lo da en `auto`; un paso `command` sigue con `flow.high_risk` al guardar y al ejecutar. El sí lo
  valida `_may_say_yes`: quien contesta tiene el permiso de la operación (`queries.catalog.yes_permission`: el que su app
  declara en `ai.yes_permission` cuando el de la operación solo alcanza a «lo suyo»; Citas nombra
  `appointment.change_appointment`, porque el cambio de la automatización alcanza a las de todos, `is_own`) o
  `PermissionDenied` `flow.approval_beyond_you`, y la pregunta sigue pendiente; el cambio corre como `flow_run:<id>`,
  como cualquier sí, sin más permisos que los suyos. Mercado: Zapier (Human in the Loop antes del paso que no se deshace), n8n (revisión humana de las
  herramientas del agente: borrar, enviar, comprar), Odoo (reglas de aprobación con grupo permitido), Microsoft
  Copilot (confirmación antes de una acción con consecuencias), Fresha (su AI Concierge anula según la política
  del negocio), Square, Vagaro y Booksy (el cliente anula él mismo, con enlace y dentro de la política) y
  OpenTable/SevenRooms (anula el cliente o el equipo; la respuesta por SMS la atiende una persona). Devoluciones,
  borrados, VeriFactu y envíos a Hacienda no entran: mueven dinero o dejan un registro que no se deshace.
- **Datos fijos de un paso `assistant`**: `AssistantStep.pinned`
  (`{herramienta: {entrada: valor}}`, opcional; sin él el paso se guarda sin esa clave, `exclude_none`). Al guardar,
  `queries.pinned.pinned_problem` exige que la herramienta esté en `tools` y que la entrada sea de su `action_fields`, con
  valor (`steps.<n>.pinned`, `invalid_payload`); `_reads`/`_call_only` leen sus `{{…}}` como los del encargo. Al
  correr, `services.assistant_steps._spec` los quita de `parameters` (`properties` y `required`) de lo que se ofrece al modelo,
  `_pinned` los resuelve con `document.resolve` sobre `{"input", "steps"}` y `_with_pinned` los pone encima de los
  argumentos del modelo, antes de `_propose` (la propuesta guardada, y su tarjeta, ya los llevan) o de `run_tool`;
  vacío (`queries.pinned.fixed_value`: `None` o texto en blanco, la misma regla en «Probar») → `flow.pinned_empty` al
  modelo y `assistant_pinned_empty` en el log, sin proponer ni ejecutar. «Probar» devuelve `pinned` por paso
  (`PinnedOut`: `filled`, `empty` o `unknown` si lee un paso que no corre en la prueba), cada `filled` con `said`,
  el dato de `base.assistant.cards.card` (la tarjeta de FLOW-F29) leído con el `ctx` de quien prueba: `null` si la tarjeta
  lo deja fuera (`_LEFT_OUT`), y entonces `TestPanel.vue` no lo pinta; los demás, con `fieldText` de base. Un importe
  lleva la moneda del negocio en su `money` (la pone el servidor), para que abrir la pestaña no abra una lectura viva
  más (reabriría el flujo de la página). Otro nombre o un dato anidado los rechaza `extra="forbid"` de la entrada. Mercado: Zapier
  («Set a specific value»: la IA ignora el campo), n8n (parámetros sin `$fromAI()`), Copilot Studio («Set as a
  value»), LangChain (`InjectedToolArg`: fuera del esquema del modelo, puesto antes de la llamada), Intercom Fin
  (conectores sobre un atributo protegido), Salesforce Agentforce (input bindings), Merge (tool input overrides),
  Yeeflow y Beam («Custom value»/«static» frente a «fill with AI»): se oculta y se sobrescribe, nunca se rechaza.
- **Los datos insertados en lo que lee una persona**:
  `document.fill`/`resolve` meten cada dato tal cual (`true`, ISO, céntimos) salvo con un `say`; `queries.values.says_of`
  dice, por dato de la acción, con cuál: en los demás textos que guarda una acción (`string` de un `command`, sin lista ni
  clave de intento) solo los importes salen como dinero, y lo demás va tal cual; `queries.values.words_for`
  es el de lo que lee una persona — el título y los detalles de un paso `ask` (`_ask` y «Probar») y los datos de
  `PERSON_PARAMS` (`whatsapp_inbox.message.notify`: `text` y `template`, en `map_params`) —: un `bool` como «Sí»/«No»
  (`pgettext "datum"`), un día, una hora con segundos o un instante ISO (`base.home.device_notices.moment`, a la hora del negocio)
  como CLDR en `flow.language` (en «Probar», el de quien prueba), y un `int` de una ruta `steps.<id>.<campo>` cuyo
  esquema de salida (`step_fields`: el de la acción, la primera fila de una consulta) lo marca como dinero
  (`json_schema_extra={"money": True}`, `live.assistant.MONEY`, la marca de la tarjeta de base) con
  `base.business.money_text` en la moneda que responde ese paso (su `currency`, `_answered_currency`, como la vista
  previa de BASE-F98) o, si no responde ninguna, en la del negocio. Ni un nombre en `_cents` ni las palabras de la
  descripción («in cents») hacen un importe (hub#498): toda salida de un paso que es un importe lleva la marca, también
  las que no lo dicen (precios de Servicios y de Menús, los totales de una factura, el total provisional de una cuenta,
  el importe de un bono, el `signed_amount` de un movimiento de caja, con `signed`; hub#923), y la de una regla de
  tarifa (`amount`), que responde su `currency` al lado —la del negocio, porque una regla no es de ninguna tarifa—,
  como un precio de
  tarifa responde la de su tarifa (`PriceItemOut.currency`, también en `add`, `update` y `list`; hub#915). Un importe
  en una moneda propia, distinta de la que responde su paso, lleva en su marca el nombre del dato de al lado que la da
  (`queries.values.CURRENCY_IN`, `json_schema_extra={"money": True, "currency_in": "<dato>"}`) y sale solo en esa moneda;
  sin ese dato (una ejecución guardada antes de que su paso lo diera), con su cifra, nunca en la del negocio: los
  límites de la vista previa de un cobro (`sale.checkout.preview`: `cash_limit` y `ticket_limit`), en los euros de la
  ley que da `limits_currency` (hub#926). El trinquete
  `UNMARKED_STEP_AMOUNTS` de `test_step_amounts.py` (solo baja; hoy en cero) caza una salida entera sin marca que dice céntimos en
  su nombre o su descripción, que se llama como un dato que su app ya marca como dinero en una entrada o una salida
  (también en la rama de un `Cents | None`) o que nombra `AMOUNTS_BY_NAME` (los importes sin gemelo marcado). Una
  hora sin segundos («21:00») ya la escribió su app para una
  persona y se deja. Un importe que trae un aviso (`{{input.<dato>}}`) sale como dinero cuando la app del aviso lo
  declara en su `events.AMOUNTS` (los nombres de los datos de sus avisos que son importes en la unidad menor de su
  moneda; un nombre es el mismo importe en todos los avisos de la app), que lee `queries.catalog.event_amounts`:
  `words_for` recibe el aviso que arrancó la ejecución (`FlowRun.event_name`; en «Probar», el del disparador), en la
  moneda que trae el aviso a su lado (`input.currency`) o, si no trae ninguna, en la del negocio. Lo declaran Ventas,
  Caja, Inventario, Facturación, Tarifas y Modificadores; los de una tarifa traen su `currency`. Ni un nombre ni una descripción hacen un importe: un número que nadie declara sale tal
  cual (`test_person_texts.py`). La red `test_every_amount_an_event_brings_is_declared_by_its_app` de
  `test_event_amounts.py` (trinquete `UNDECLARED_EVENT_AMOUNTS`, solo baja; hoy vacío) lee los avisos de cada app con
  el lector de sus datos de `test_field_words.py` (`PayloadReader`, que falla ante uno que no sabe seguir) y caza uno
  sin declarar que su app marca como dinero en una operación, que acaba en `_cents` o que nombra `AMOUNTS_BY_NAME`;
  otra caza un nombre declarado que ningún aviso de su app trae. Lo que va a una
  máquina — un dato de otra acción que no es texto, «Llamar a otro sistema», condiciones, el encargo al asistente — no cambia. Mercado: HubSpot
  (los tokens salen con el formato de su tipo: fecha y moneda de la cuenta) y Mailchimp (formato de fecha de la
  audiencia en las etiquetas) dan el dato ya en palabras; Shopify Flow y Klaviyo (filtros `money`/`date` de Liquid),
  Zapier (paso Formatter), Make (`formatDate`, `formatNumber`) y n8n (expresiones) lo dejan crudo y piden un
  formateador. Gana lo más sencillo para quien escribe: en lo que lee una persona sale ya en palabras, sin sintaxis.
- **Qué es cada dato de un aviso**:
  `flow.catalog.read` (por nombre) y `flow.event.sample` dan el `kind` de cada dato (`queries.event_data.kinds`): `amount` y
  `choice` cuando la app del aviso lo declara (`events.AMOUNTS`, `events.choices()`); si no, lo que es el valor que trajo.
- **Los datos del cambio que espera un sí**:
  `_propose` guarda en `Question.details` solo lo que dijo el asistente; `flow.question.list` añade `fields` con
  `queries.questions.question_row`, que lee con `queries.questions.proposal_of` la propuesta que el paso `assistant` guarda en `run.outputs["_turn"]` (una a
  la vez, la misma que hace `_make_proposal` tras el sí) y la pasa por `base.assistant.cards.card` con el `ctx` de quien
  lee: fechas en su idioma y a la hora del negocio, listas cerradas por su etiqueta y registros por la lectura de
  su marca `refers`, ejecutada como esa persona (si no puede leerlo, el dato no sale). La pantalla los pinta con
  `fieldLines` del chat compartido (`@erplora/ui/components`), como la tarjeta del chat, sin los vacíos y con la
  moneda de `base.business.get`. Una pregunta de «Preguntar antes a alguien» no trae `fields`.
- **La acción del cambio que espera un sí**: `queries.questions.question_row` calcula al leer, con `ctx.language` de quien lee, el título
  (`ASSISTANT_WANTS`, que vive en `queries/questions.py` y `_propose` sigue guardando en `Question.title` para los avisos) y
  `action`, con `queries.reasons.action_label` (el nombre del historial: `flow.actions.<op>` de `frontend/locale`; sin él,
  su verbo, su app y su cosa, nunca vacío ni el nombre de la operación); así lo dice también una pregunta guardada
  antes, sin migración. Una pregunta de «Preguntar antes a alguien», o cuya acción ya no existe, lleva `action`
  vacío y su título tal cual. `QuestionInbox.vue` la pinta justo debajo del título. Un no o el silencio a ese
  cambio guardan en el motivo de la ejecución (`flow.question_rejected`, `flow.question_expired`) también su
  `operation` (`services.questions._asked_for`, con `queries.questions.proposal_held`), y `queries.reasons.say` dice entonces su acción en lugar
  del título (`NAMED_BY_ITS_ACTION`), en el idioma de quien lee el historial; sin la acción, el título guardado. Mercado: la tarjeta de
  confirmación del chat de `base` («¿Ejecutar esta acción?» y debajo la acción), Intercom Fin (título fijo «Fin
  requires your decision» y debajo la pregunta), Copilot Studio, Square Managerbot y Shopify Sidekick (lo que va a
  hacer antes de aprobar), el diálogo de herramientas de VS Code (el nombre de la herramienta) y Toast (la
  anulación pide al encargado su código): gana un título que dice quién pide y dónde, y la acción en la primera
  línea, que además no rompe los filtros de las specs de WhatsApp que leen ese título.
- **Cada registro de la tarjeta del asistente, por su nombre**: cada id que nombra un registro en una escritura lleva su
  marca `refers` (`names` de `base/schemas/assistant.py`; `base.E009` la comprueba al arrancar), a una lectura por id de
  flow ejecutada como quien confirma: la automatización (`FlowRefIn.id`, seis escrituras), `flow.flow.detail` por
  su `name`; el borrador (`DraftRefIn.id`, `CreateIn.draft_id`), `flow.draft.get` por su `name`; la ejecución
  (`RunRefIn.id`), `flow.run.get` por su `label` (`queries.runs.run_label`: el nombre de su automatización y su
  `started_at` con `_moment_words`, CLDR a la hora del negocio, como el Historial); la pregunta
  (`QuestionRefIn.id`, `AnswerIn`), `flow.question.get` por su `title`, que pide `flow.answer` y además
  `can_answer` de su rol (`flow.question_not_yours`) y solo da una que espera (`flow.question_closed`), como la
  bandeja. Un registro que la persona no puede leer, o de otro negocio, no sale. El trinquete de
  `base/tests/test_assistant_card_values_references.py` no deja entrar uno sin marca. Además (hub#499), los ids de las
  escrituras peligrosas llevan `title`: «Automation», «Automation run» y «Question», con «Automatización»,
  «Ejecución» y «Pregunta» en el catálogo `es`; el mismo trinquete, extendido a `flow`, no deja una sin título.
- **Con qué actúa**: el motor solo llama a las operaciones de la lista `grants`, que fija un propietario
  o administrador, que se valida entera contra el catálogo y que solo contiene lo que quien la concede
  puede hacer él mismo. Cada paso corre con el contexto `flow_run:<id>` (el actor queda en el outbox de
  lo que haga), **solo con el permiso de su propia operación y los de lectura de su app**
  (`<app>.view…`, para contestar con lo que hizo), nunca con todos: los controles internos de la
  operación siguen valiendo, sin elevar nada. Lleva además los permisos de dato de base (`DATA_PERMISSIONS`: el
  teléfono de un cliente para escribirle), porque solo el propietario o un administrador guardan una automatización y
  los tienen todos; esos permisos no abren ninguna operación; en el idioma de quien la guardó, que es el de
  lo que escriben sus pasos y el del motivo que leen los pasos siguientes (`steps.<id>.error_message`).
  Lo que una operación pide a otra app para hacer su propio trabajo lo añade esa operación solo para esa
  llamada, nunca el paso (`reservation.reservation.create` busca o crea la ficha por teléfono con
  `card_keeper`, como lee Horarios con `reader`): `_step_context` no gana permisos de otras apps
  (`test_services_safety.py`).
- **Una automatización y las citas «suyas»**:
  reservar, mover, confirmar y editar una cita piden «las suyas» (`appointment.add_own_appointment`,
  `appointment.change_own_appointment`), y el paso, que no es nadie del equipo, no tiene ficha. La regla vive en Citas
  (`apps.appointment.queries.ownership.is_own`), la única app con permisos «propios», no aquí: quien no es una persona
  (`base.queries.ownership.me`) toma lo concedido sobre «las suyas» para todo el equipo y se juzga como la clienta. `_step_context`
  no cambia: el techo sigue siendo `grants` (sin ellos no hay cita) y nada se eleva a «todos los permisos». Vale igual
  para el paso de operación, el asistente que actúa solo y el cambio que hace tras el **Aprobar**, que corren con el
  mismo contexto (`test_services_appointment_steps.py`). Es como separa Square el permiso de comprador del de
  vendedor en su API de citas.
- **El motivo de una parada, en el idioma de quien lo lee** (FLOW-F16; mismo patrón que `message_reason` de
  whatsapp_inbox, hub#384): la ejecución (`error_reason`) y la entrada del paso que falló (`error.reason`)
  guardan el **nombre** del motivo propio del motor y sus datos (`queries.reasons.REASONS`: el código, salvo donde un
  código dice cosas distintas, `flow.loop`/`flow.chain_too_long` y `flow.assistant_gone`), y `queries.reasons.say` lo
  dice al leer (`flow.run.list`, y lo que devuelven `flow.flow.run` y `flow.run.retry`) en el idioma de quien
  pregunta; `error_message` se guarda dicho en el de la automatización y es lo que se enseña de lo que no
  tiene nombre: lo que contestó la acción de otra app, tal cual. Una ejecución guardada antes de que hubiera
  nombre se dice por su código si su motivo no lleva datos y, si los lleva, tal cual se guardó (sin migración
  de datos). Decisión de mercado del 2026-10-29: la plataforma dice lo suyo en el idioma de quien mira
  (Business Central, Shopify, WordPress/WooCommerce, Square, Odoo, HubSpot) y enseña tal cual lo que
  contestó la app conectada (Zapier, Make, Power Automate, n8n).
- **Transacciones**: arrancar una ejecución es **una** operación (`flow.run.react`, `fire_due`,
  `resume_due`, `flow.flow.run`); cada paso es una operación anidada (un *savepoint*): un paso que falla
  no deja nada suyo y los anteriores se quedan. La ejecución, su historial y sus avisos se guardan en la
  misma transacción. Un error inesperado de un paso se registra (`flow.step_crashed`) y queda en el log.
- **Una sola ejecución por aviso**: se bloquea la fila de la automatización (`select_for_update`), se
  mira si ya hay ejecución con ese `trigger_key` (el id del aviso del outbox) y la restricción única
  `(flow, trigger_key)` lo respalda; dos entregas a la vez dan una ejecución.
- **Una automatización borrada mientras se busca**: `resolve_flow` la lee **una** vez por su
  id, siempre entre las no borradas: bloqueada en las escrituras y con su última ejecución en el detalle.
  Un borrado confirmado a la vez (el «Borrar» del negocio o el del admin) da lo que se leyó o «no existe»
  (404), nunca un 500 ni un cambio, una copia o una ejecución sobre la ya borrada; buscada por su nombre y
  borrada entre el nombre y la lectura, «no existe». Lo prueban los casos de borrado a mitad de
  `tests/test_concurrency.py`.
- **Sin cadenas infinitas**: un aviso hecho por un paso lleva el actor `flow_run:<id>`; la ejecución que
  arranca hereda su cadena. Si la automatización ya está en la cadena (se dispararía a sí misma) o la
  cadena pasa de **8** automatizaciones (`MAX_CHAIN`), no se ejecuta ningún paso y queda una ejecución
  fallida con `flow.loop_stopped`, visible en Historial. La cadena sigue también a través de otra app (hub#1378):
  la app declara `carried_actors = [RUN_ACTOR]` en su `LiveAppConfig` (`apps.py`, donde vive `RUN_ACTOR`), y el relay
  de la plataforma (`base.relay.carried`) le da `flow_run:<id>` a lo que la reacción de otra app graba como el sistema
  al contestar un aviso de la ejecución, de primera y de segunda mano (la Bandeja enlaza la conversación a la ficha que
  creó un paso: su `whatsapp_inbox.conversation.customer_linked` lleva la marca de esa ejecución). Lo que graba un paso
  de otra ejecución conserva su propio actor, así que la cadena crece de una automatización en una. Lo prueba
  `tests/test_chain_through_other_apps.py`, con las apps y el relay de verdad.
- **Lo que trae una recuperación no arranca nada** (hub#1307, BASE-F114): la recuperación desde una copia aparte
  (`base/tenancy/recovery.py`) ejecuta las operaciones de cada app con el actor `copy_recovery:<id>`
  (`base.recovery.actor_of`), y `flow.run.react` no arranca ninguna automatización con un aviso cuyo actor lo es
  (`base.recovery.brought_back`): la cuenta va a `skipped`, sin ejecución ni Historial. El criterio vive en `base/`, no
  en esta app. Lo que graba la reacción de otra app a uno de esos avisos lleva el mismo actor, y lo que se reacciona a
  eso también: se lo da el relay (`relay_deliver_next` de `base/services/relay_runs.py`, hub#1365), así que tampoco arranca nada de
  segunda mano. Lo prueban `tests/test_recovery.py` y `base/tests/test_relay_carried.py`.
- **Lo que leyeron los pasos** (`outputs`: la ficha de un cliente…) solo se guarda mientras la ejecución
  puede seguir: esperando, o parada por un error durante `RESUME_DAYS` (7) para reanudarla (FLOW-F24);
  al terminar bien, por una condición o cancelada se vacía, y la poda programada vacía la de un fallo de
  más de 7 días, así que un historial terminado no guarda copias de datos de otras apps. Lo que trajo el
  aviso (`input`) sí se queda con la ejecución. Antes de olvidarlo (al terminar, al acabar cada turno del
  asistente, cuya conversación guarda lo que leyeron sus herramientas, y en la poda) se guardan en `read_ids` los
  ids que había en él, sin sus datos: así `flow.customer.erase` encuentra también una ejecución terminada que
  leyó la ficha sin que la arrancara un aviso suyo (hub#1240). Una que terminó antes de que existiera
  `read_ids` no los guardó.
- **Reanudar** (`flow.run.retry`, FLOW-F24): bloquea la automatización y después la ejecución (el mismo
  orden que toda escritura) y solo sigue si está `failed` en un paso (su última entrada del log es
  `failed` en `step_index`), guarda lo que dejó cada paso anterior que deja algo, tiene menos de 7 días y la
  automatización está encendida; nunca tras `flow.loop_stopped`, `flow.filter_unreadable`,
  `flow.condition_unreadable` ni `flow.high_risk`. Sigue con su `definition` (la versión con la que
  empezó) y deja en el log `resumed` con quién. Dos a la vez: la segunda espera el bloqueo y ve que ya no
  está `failed`.
- **Secretos** (`vault.py`, FLOW-F26): se cifran con la pieza común (`base/sealing.py`, Fernet) y la clave
  `FLOW_SECRETS_KEY` del entorno (nunca en el código): en AWS la genera Terraform (`ERPlora/aws`) en `erplora/prod/flow/secrets-key`
  y, en pre, en `erplora/pre/flow`, y solo la reciben `hub` y `worker`; no se rota, porque con otra clave todo
  secreto guardado queda ilegible (`flow.secret_unreadable`). Sin ella, `flow.secret.list` dice `available: false`
  y guardar da `flow.secrets_key_missing`. El valor entra como `SecretStr` (un 422 nunca lo repite), solo se
  abre al hacer la llamada y se tapa (`vault.mask`) en todo lo que se guarda o se enseña de ella: log,
  errores, lo que respondió y **Probar**. Ni la API, ni `live.py`, ni el admin (solo ver el nombre y borrar)
  lo devuelven. Como toda tabla de `flow`, los secretos están en la BD del negocio (hub#602):
  ningún otro negocio los ve.
- **Llamadas** (`http.py`, FLOW-F27): solo `https` con el nombre del servidor escrito a mano (es el permiso,
  `http:https://host`); el nombre se resuelve **una** vez, se rechaza toda dirección que no sea pública
  (privada, del propio equipo, de enlace local —metadatos de la nube—, multicast o reservada) y se conecta
  a esa misma IP con su nombre en TLS (sin cambio de DNS entre medias); sin redirecciones ni proxies del
  entorno, con tiempo total y como mucho 1 MiB de respuesta. El paso deja la ejecución en `calling` y la
  petición responde: la llamada **nunca** sale de la petición que la aparcó («Ejecutar ahora», reanudar o
  contestar «Sí» esperarían hasta 30 s ocupando un hilo web). La hace el worker: su relay entrega a `flow` el
  `flow.run.parked` (`REACTIONS`), `flow.run.call` la programa tras el COMMIT de esa entrega
  (`dispatch_call`, sin transacción ni bloqueo alrededor), `flow.run.claim_call` la toma con un plazo de `CALL_LEASE_MINUTES` (5) en `resume_at` y
  `flow.run.record_call` apunta cómo acabó y sigue. Si el proceso se cae, `resume_due` la vuelve a lanzar
  al vencer el plazo con la misma `Idempotency-Key` (uuid5 de ejecución y paso). Los tests llaman a un
  servidor HTTPS local de verdad (`tests/local_https.py`), nunca a un `patch` del cliente.
- **Preguntas** (FLOW-F28 a F30): el paso `ask` deja una `Question` con su texto rellenado con `document.fill`
  y pone la ejecución en `asking` con `resume_at` = el plazo. Contestar (`flow.question.answer`) bloquea la
  automatización, después la ejecución y después la pregunta (el mismo orden que toda escritura) y solo
  decide una `pending` dentro de plazo de una ejecución `asking`; quién contesta lo dice su permiso
  (`ROLE_PERMISSION`: '' → `flow.manage`, `manager` → `flow.answer_manager`, `employee` → `flow.answer`, y
  `flow.manage` siempre). El rechazo de una automatización en pausa sale en el idioma de quien contesta
  (flows#166). `flow.question.expire_due` (por demanda, ver «Dónde corre») toma las ejecuciones `asking` vencidas con `SKIP
  LOCKED` y luego su pregunta; nunca coge la automatización, así que no se cruza con quien contesta. Un paso
  posterior lee `steps.<id>.approved`, `.expired`, `.note` y `.answered_by`. Borrar la automatización cancela
  sus ejecuciones `asking` y sus preguntas. Este paso no pide permiso: no hace nada fuera de la app.
- **Quién se entera** (FLOW-F40): la campana (`bell` de `apps.py`) lee `flow.question.count_pending` y los avisos del
  dispositivo (`notices`), `flow.question.notices`, con `at` = cuándo se preguntó. Las dos (`queries/notices.py`)
  comparten con `flow.question.list` la única definición de lo que una persona puede contestar (`pending_for`) y se
  refrescan con `WAITING_EVENTS` de `events.py`: las preguntas y `flow.run.finished`, porque cancelar una ejecución
  cierra la suya.
- **Retención** (hub#699: 90 días fijos, sin ajuste por hub): la tarea programada
  `flow.run.prune` (`17 * * * *`, como mucho una vez por hora y solo cuando hay algo que olvidar) borra como
  mucho `PRUNE_BATCH` (500) ejecuciones terminadas (`succeeded`, `stopped`, `failed`, `cancelled`) cuya hora de
  fin —o de inicio, si no la tienen— pasa de `HISTORY_DAYS` (90), las más viejas primero, y deja en el log cuántas
  borró; en la misma pasada vacía lo que leyeron los pasos de las paradas por un error de más de `RESUME_DAYS` (7).
  Las dos listas, `finished_runs` y `failures_keeping_reads`, y los dos plazos viven en `queries/runs.py`. Una
  ejecución que espera o está en marcha no caduca. No deja aviso: borrar historial no es un hecho del
  negocio, y la red de seguridad de 300 s de las consultas vivas pone la lista al día.
- **Horarios**: `python-dateutil` (`rrule`, ya dependencia del Hub), en la zona del negocio; `fire_due`
  barre con `SKIP LOCKED`, arranca una vez aunque se hayan perdido varias horas y avanza
  `next_fire_at` desde ahora en la misma transacción.
- **Reintentos**: una ejecución fallida no se reintenta sola (se reanuda a mano, FLOW-F24); el relay del
  outbox reintenta la **entrega** de un aviso cuya reacción falló (2, 4, 8… s, hasta 8 intentos) y la
  idempotencia por `trigger_key` hace que un reintento no ejecute dos veces. FLOW-F21 se prueba por el relay
  real (`tests/test_relay.py`: una pasada del worker entrega el aviso de Clientes, la segunda no repite nada, y
  un aviso del negocio B arranca su ejecución en B y solo B lo oye).
- **Dónde corre** (hub#602): el worker (`run_worker`) entra en cada negocio que sirve,
  en su BD y en su propio ámbito (`base.hub_visits`: `use_hub` y `Scope("host", slug)`), y allí corre las cuatro
  tareas programadas por demanda (`fire_due`, `resume_due`, `expire_questions` y `prune`) como el sistema: solo ve las
  automatizaciones de ese negocio (FLOW-F16, F22, F23 y F30). Cada una declara en `apps.py` su `pending`, una lectura de
  `queries/scheduled_pending.py` que dice la primera hora a la que tiene trabajo, sacada de las mismas filas que toma
  la tarea: `flow.schedule.next_fire` (el menor `next_fire_at` de las automatizaciones encendidas, sin borrar, con
  horario o fecha; el mismo filtro, `scheduled_flows`, que usa `fire_due`), `flow.run.next_resume` (el menor
  `resume_at` de las ejecuciones `waiting` y `calling`: el fin de una espera o del plazo de una llamada) y
  `flow.question.next_expiry` (el menor `resume_at` de las `asking`, que es el plazo de su pregunta) y
  `flow.run.next_prune` (la primera entre la ejecución terminada más vieja más `HISTORY_DAYS` y la parada por un error
  más vieja que aún guarda lo que leyeron sus pasos más `RESUME_DAYS`). Sin nada, ninguna tiene próxima hora y el
  worker no entra por ellas; con algo, corren en el primer minuto de su cron desde esa hora (`prune`, en el primer
  minuto 17) (`base.scheduler`). La hora se rehace al terminar cada ejecución y al final de cada visita: lo que deja
  trabajo (guardar o encender una automatización con horario, aparcar una ejecución, hacer una pregunta, terminar una
  ejecución) graba su evento, y su aviso trae la visita. `WORKER_SCOPE_SLUG` solo queda para `base.scheduler.run_due` sin ámbito, el de los tests que
  llaman a una tarea directamente; una operación con el ámbito de otro negocio dentro de `use_hub` se rechaza (`HubContextMismatch`). El worker
  reparte además el outbox de cada negocio en cada tick (5 s, `base/relay.py`):
  entrega a `flow` los avisos de las demás apps y sus propios `flow.run.parked`
  (`REACTIONS = {"*": "flow.run.react", "flow.run.parked": "flow.run.call"}`), con su id y su actor. El motor se prueba
  entregando a `events.react` (o `events.deliver`) avisos **reales** del outbox, hechos por las operaciones reales de
  otras apps, y las llamadas con una pasada real del relay.
- **Una ejecución recién aparcada** (FLOW-F27, F37 y F38): sus pasos la dejan en `calling` con `resume_at` = ahora, sin
  que nadie la tenga aún, y la alcanzan dos caminos: el relay (`flow.run.parked` → `flow.run.call`) y el barrido de
  `resume_due`, que también es el que reenvía un paso cuyo proceso murió al vencer su plazo. Los dos despachan con el
  ámbito del negocio, y `claim_assistant` y `claim_call` dejan que solo uno lo haga: ni dos turnos ni dos llamadas, caiga
  el tick en el minuto que caiga. Lo prueba `tests/test_worker_parked_runs.py` por el camino real del worker, con dos
  negocios con BD propia.
- **El paso «Pedírselo al asistente» es una tarea del agente** (`requires = ["agent"]`): `services/agent_task.py` dice qué puede
  usar y qué se le cuenta (los contratos del catálogo, sin los datos fijos y con el aviso de espera), y
  `services/assistant_steps.py` la da a `apps.agent.turn.run` haciendo él las llamadas de cada vuelta
  (`flow.run.assistant_round`), para guardar la conversación y dejar un cambio esperando un sí. Lo que consulta o cambia va
  por `apps.agent.acting.run`. En el outbox su evento lleva `flow_run:<id>`, como el de cualquier paso, y de ahí leen el
  freno de bucles y la cadena (`_parent_chain`); en los registros firma el agente. Lo prueba
  `tests/test_services_agent_task.py`.
- **La respuesta se entrega con su propia herramienta** (`apps/agent/answer.py`, FLOW-F38): el `text` de `answer` es lo único que
  leen los pasos siguientes. Si contesta con texto suelto, se le pide otra vez con esa sola herramienta (cuesta una
  respuesta del mes); ese texto no sale nunca: si tampoco la entrega, falla el paso.
- **Lo que ya no se puede leer** (hub#1766): un «Solo cuando…» o un «Solo sigue si…» guardado con una
  forma que el motor no entiende (escrito en crudo desde el admin o por una versión anterior) nunca se
  evalúa como «no se cumple»: la ejecución se para con `flow.filter_unreadable` o
  `flow.condition_unreadable` y las demás automatizaciones del aviso siguen (`document.readable`).
- **Recetas de fábrica** (`recipes.py`, FLOW-F33 a F36): cada app declara
  las suyas como datos en **su propio** `recipes.py` (`RECIPES`: `id`, `name`, `summary`, `description`,
  `trigger`, `steps` y `grants` = `{operación: por qué}`, con textos `gettext_lazy`; no importa nada de esta
  app). `recipes.shelf()` lee las de las apps activas y aparta, con su motivo y sin romper las demás, la que
  nombra una app que el negocio puede activar y no tiene, en su disparador, en un paso o entre los `tools` de un
  paso `assistant` (`flow.recipe_needs_apps`, con esa app; lo de la plataforma, `base.…`, lo de esta app,
  `flow.…`, o un nombre de ninguna app no es una app que activar y se aparta como `flow.recipe_invalid`
  diciendo qué no existe) o la que no se lee como automatización,
  repite id o pide **otros** permisos que los que usan sus pasos, ni más ni menos, o uno que necesita a una
  persona (`flow.recipe_invalid`); un test (`test_every_recipe_the_apps_bring_is_offered`) exige que todas las
  del código se ofrezcan. Su **huella** (`digest`) es un sha256 de su documento en cada idioma y de sus
  permisos, nunca de sus frases: una huella distinta de la guardada es «Versión nueva». Encender
  (`flow.recipe.enable`, `risk: high`) crea, concede y enciende en **una** transacción, y quien la enciende
  debe poder hacer lo que pide (la regla de `grant`); dos a la vez dan una (la restricción única y un
  *savepoint*: la segunda lee la de la primera). Reencender conserva lo del dueño; sin ningún permiso, recibe
  los de la receta. La tarjeta del asistente de las cuatro escrituras de recetas nombra la receta por
  `flow.recipe.get` (lectura interna, sin ruta ni herramienta), y la de encender dice además qué hace y cada
  permiso con su por qué; encender declara que también crea (`does`), para que pedirle al asistente que cree una
  automatización la ofrezca junto a crear una propia. Restaurar (`risk: high`) sobrescribe nombre, disparador, pasos, permisos y huella y no toca
  el interruptor. Reparar (`missing_clauses`, `flow.recipe.repair`, sin pantalla): una montada que sigue en el
  aviso de la receta y a cuyo «Solo cuando…» le faltan **claves** del de hoy, se montara cuando se montara, recibe
  escritas solo esas (una clave que el dueño cambió se respeta) y los datos fijos de abajo. Las apps de este carril
  que traen recetas hoy: `appointment` y `online_booking`.
- **El arreglo de seguridad de una receta llega solo**: `recipes.fixed_data(flow, steps)` suma a cada paso
  `assistant` de una automatización con `recipe` el `pinned` que el paso del **mismo id** de la receta de hoy declara
  (`recipes._declared`: lo que declara la app activa, apartada o no; sin validar ni huella, así que vale también
  para una montada desde la versión de hoy), solo para las herramientas que ese paso sigue ofreciendo y solo las
  entradas que el paso no fija (lo que fijó el dueño gana). No escribe nada: se aplica donde se lee el paso —
  `services.assistant_steps._step_of` (al ofrecer las herramientas en `claim_assistant`, en `assistant_round` y en el sí de
  `answer_question`, que además vuelve a poner los datos fijos sobre la propuesta guardada en `_make_proposal`, o no
  la hace si quedan vacíos), `queries.questions.proposal_of` (la tarjeta de «Esperan tu respuesta»: un dato vacío no se pinta)
  y `queries.flows.flow_row` (el editor y la API los enseñan, y guardar los escribe) — y se escribe al hacer una copia
  (`duplicate_flow`, que no lleva `recipe`) y con `flow.recipe.repair`. Lo mismo con el «Solo cuando…»:
  `recipes.fixed_filter(flow)` le suma las claves que el de la receta de hoy tiene y él no, mientras arranque con el
  mismo aviso (`_missing`, sin huella: también una montada desde la versión de hoy a la que el dueño quitó la
  cláusula); cuenta en `flow.run.react`, se lee en `queries.flows.trigger_of` (editor, «Probar» y API) y se escribe al
  copiar y con `flow.recipe.repair`. No hay aviso ni pausa: no hay caso en que aplicarlo pise al dueño, y un dato
  fijo que su paso ya no rellena queda vacío y su herramienta no se usa.
- **Lo que fija su app no se quita desde la automatización** (hub#476): como el filtro y los datos fijos de la
  receta cuentan siempre, quitarlos desde la copia se guardaría y volvería en silencio al leerla.
  `recipes.fixed_by_app(flow)` dice qué fija la app activa de su receta (las rutas del filtro de la receta mientras
  arranque con su `event`, y por id de paso y herramienta los campos de su `pinned`) y sale en `FlowOut.fixed_by_app`
  (`None` sin receta, y en una copia). `services.flow_document._taken_off`, antes de `_check` en `flow.flow.update`, rechaza con
  `flow.recipe_fixed` (422, por campo: `trigger.filter`, `steps.<n>.pinned`) un cambio que deja fuera una de esas
  rutas mientras arranca con ese aviso, o un campo (o lo deja vacío) mientras el paso de ese id ofrece su
  herramienta. En el editor, `TriggerCard` pasa a `ConditionRows` las rutas (`lockedBy`: sin quitar ni cambiar de
  dato) y `StepNode` a `AssistantStepPanel` el `fixedByApp` (sin ×); los dos con «Lo fija …» (`flow.recipes.setByApp`).
  Ese aviso y el resto de los que rechazan guardar una automatización o concederle un permiso nombran la acción, el
  aviso, el paso y el dato con `phrasing` (las palabras de la pantalla, en el idioma de la petición), nunca con sus
  nombres internos; un dato de un paso que ya no está, por su dato. `tests/test_refusal_words.py` recorre lo que fija
  cada receta y todo texto con hueco de la app (cada módulo de `apps.flow`): cada uno tiene su caso o su motivo para
  quedar fuera, con el detector común `tests/internal_codes.py` (el gemelo del de las pantallas).
- **Asistente**: toda operación declara `ai={"description"…}` (`risk` solo en las acciones; `high` al
  encender o pausar, conceder, ejecutar y borrar) y todo campo de entrada lleva `description`. Las escrituras de
  `flow.system` (solo la plataforma) empiezan por «System only» y `flow.secret.set` por «Not an assistant tool»:
  el asistente no las ofrece a nadie, ni al superusuario (`tests/test_integration_assistant.py`). Las 30 que sí son
  herramienta declaran además sus `asks`: lo que una persona escribe para pedir cada una, en `en` y `es` (hub#1106;
  `flow` está en `LIVE_ASSISTANT_ASKS_REQUIRED` y `base/tests/test_assistant_asks.py` exige que cada frase traiga su
  herramienta entre las diez primeras, por rol: el propietario y el administrador las 30, el encargado y el empleado
  solo las tres de las preguntas). Sin ellos, abrir un borrador o descartarlo, el detalle, las ejecuciones, conceder
  permisos, activar, ejecutar y renombrar quedaban fuera de las 40 herramientas que se ofrecen en un turno (FLOW-F03,
  F09, F12, F14 a F19 y F34) y el asistente decía que no podía o buscaba cuentas del TPV. `assistant_synonyms`
  (en `apps.py`) lee «la automatización» como una automatización, «la ejecución» como una ejecución, «los pasos»
  como sus pasos, «la pregunta» como la de una automatización, «el borrador» como un borrador y «la receta» o «la
  prefabricada» como una receta. La automatización, los pasos y la pregunta se nombran por frase y nunca por la palabra
  suelta: «automatización» comparte raíz con «automático» («la respuesta automática» subía Automatizaciones en la
  Bandeja de WhatsApp), «pasos» es «pasó» sin tilde («¿qué pasó con…?») y «pregunta» también es verbo («se les
  pregunta»); «borra» y «bórralo» tienen otra raíz que «borrador». `tests/test_assistant_asks.py` mide con las 30 frases
  reales de la QA de la capa 2 (`tests/e2e/qa/probes/owner-es-flow-2026-11-08.json`), nunca con los propios `asks`: cada
  una se ofrece (o, las del último evento real, el recuento por evento y los permisos, las encuentra la búsqueda de
  su tarea), y con ella la lectura que encuentra su registro cuando la herramienta solo toma un id (el borrador, la
  ejecución, la receta; sin ella el modelo pedía el id). También cuando la automatización se nombra solo por su
  nombre propio: `live` da el peso del verbo pedido a la acción que lo hace dicho de otra forma, «activa X» a
  `flow.flow.set_enabled`, «renombra X» a `flow.flow.update` (recibe `name`) y «permite a X…» a `flow.flow.grant`.
  Ninguna descripción manda confirmar antes: la tarjeta es la confirmación, y una descripción que lo pidiera haría
  que el asistente preguntara en el chat sin sacarla (hub#1175; lo guarda `tests/test_guardrails_assistant.py` para todo
  el Hub). La respuesta a una pregunta es la que dio la persona, nunca la del asistente.
- El admin de Django del Hub tiene **CRUD completo** sobre `Flow`, `FlowRun`, `Draft` y `Question`; de `Secret`, solo
  ver el nombre y borrar (un valor no se escribe ni se lee desde el admin). Una escritura cruda del admin no
  deja aviso.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/flow/automations` (lista, borradores y galería; `?template=` abre una
  tarjeta), `/flow/automations/new` (`?draft=` carga un borrador), `/flow/automations/:id` (`?tab=`) y
  `/flow/automations/guide` (la guía cuelga de la entrada del menú, como toda pantalla de una app).
- La lista es `DataTable` en servidor con `useLiveList`/`useServerTable` de `@erplora/ui/components`, casillas
  y acciones de fila;
  `AutomationsPage` la monta siempre y la oculta (`v-show`) sin automatizaciones, para que su suscripción vaya
  en el único flujo vivo de la página: montada al llegar el recuento, el SDK cerraría el flujo y abriría otro
  (`net::ERR_ABORTED` en cada visita). El editor es una columna en CSS propio (sin librería de lienzos: no hay nodos), con `ion-reorder-group` para ordenar con el dedo.
- Las palabras de avisos y acciones salen de `frontend/lib/phrasing.ts`: frases escritas a mano para
  las conocidas y compuestas (app + palabras) para las demás, en `en` y `es`. Un dato se nombra por
  `flow.fields.<nombre>`, salvo que en un paso de su app y entidad signifique otra cosa:
  `flow.fieldsOf.<app>__<entidad>.<nombre>` (el `to` de un correo, el `order` de una categoría), como los estados
  de `flow.statuses.<app>__<entidad>`; `tests/test_fields_of.py` comprueba que cada uno nombra un dato que esa
  entidad pide o deja.
- Los iconos son los registrados en la shell; los deseados esperan en `UI-REQUESTS.md`.

## Lo que NO hace, a propósito

- **No tiene bifurcaciones ni bucles**: una automatización es una columna; un «Solo sigue si…» que no
  se cumple la termina. Dos desenlaces son dos automatizaciones.
- **No es un lienzo de nodos**.
- **No cuenta hacia atrás desde una fecha del aviso** («el día antes de la cita»): una espera cuenta
  desde el paso anterior.
- **El asistente no enciende ni concede sin confirmarlo**: deja borradores, y encender, pausar, conceder,
  ejecutar y borrar son acciones `risk: "high"` que el asistente confirma con la persona antes.
- **No automatiza lo que necesita a una persona delante**: anular o devolver una venta, borrar los datos
  de un cliente, enviar o anular registros en Hacienda… no salen en la lista de acciones. Las únicas excepciones son
  anular una reserva y anular una cita con «Que me lo pregunte», tras el sí de quien puede anularla (FLOW-F37, F38).
- **El paso del asistente no busca en la web**, aunque el chat pueda: lo que contesta se guarda en la ejecución
  y en el historial, y los términos del buscador no dejan guardar sus resultados (FLOW-F38, F39).
- **No ejecuta en pausa**: para eso está Probar.
- **No reintenta sola** una ejecución que falló: se reanuda a mano desde el paso que falló (FLOW-F24).

## Qué queda fuera

- **Mandar un correo a un cliente desde una automatización** (FLOW-F31 lo manda por WhatsApp): el Hub todavía
  no manda correos a clientes.
- **«Necesita tu atención»** (eventos que no se entregaron): el reparto del worker ya entrega los avisos a esta
  app y, tras 8 intentos fallidos, da uno por perdido y lo deja anotado; la pantalla que los enseña y los vuelve a
  intentar es la administración de los avisos (PLAN-HUB bloque 7), de la plataforma, y todavía no existe.
- **La tarjeta «Contestar los WhatsApp»** vuelve cuando la Bandeja declare su aviso. Las recetas de la Bandeja las
  declara esa app en su `recipes.py` sobre este registro: el aviso de cita confirmada (WHATSAPP_INBOX-F23) y el de
  reserva confirmada (F26), y las respuestas que piden cita y mesa (F14, F15), con el paso «Pedírselo al asistente»
  (FLOW-F37): un paso ya pide cita para cualquier profesional (FLOW-F12, hub#699), y «WhatsApp → cita reservada» sale en
  la galería (hub#514).
- **Encender una receta desde la pantalla de su propia app**: hoy se enciende desde la galería de Automatizaciones; la pantalla de cada app puede llamar a `flow.recipe.enable`
  cuando la tenga.
- **Límites en un permiso** («solo con este cliente»): se concede la acción entera.
