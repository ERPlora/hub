# Workbook — Control horario (app)
Prefijo: ATTENDANCE
Alcance MVP: transversal (lo necesitan la peluquería y el restaurante: todo negocio con empleados)
Estado de la app: completa (2026-10-31)

> Manual de usuario y especificación de la app `attendance`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor
> y páginas).

## Para qué sirve y para quién

Control horario es el registro de jornada de tu negocio: cada persona del equipo ficha con un toque la entrada al
llegar, sus pausas y la salida al irse. El responsable ve las jornadas de todos, corrige las que están mal con un
motivo que queda en su historial y saca el mes en CSV para la gestoría o la Inspección de Trabajo. Ninguna jornada se
borra.

### En detalle

Es el **registro de jornada** del negocio. Cada persona del equipo ficha la entrada al llegar y la
salida al irse, con sus pausas en medio, con un toque y sin elegir nada: quien ficha es la persona de
la sesión, por la ficha de Personal vinculada a su cuenta. El responsable ve las jornadas de todo el
equipo, corrige las que están mal (siempre con un motivo, que queda en el historial) y saca el mes en
CSV para la gestoría o la Inspección de Trabajo.

En España todo negocio con empleados tiene que registrar el inicio y el fin de cada jornada,
guardarlo cuatro años y tenerlo a disposición del trabajador, de sus representantes y de la
Inspección (art. 34.9 del Estatuto de los Trabajadores, Real Decreto-ley 8/2019). Por eso:

- **Ninguna jornada se borra**, y una jornada solo cambia con una **corrección con motivo**, que deja
  una fila nueva en su historial que tampoco se borra ni se edita.
- **El trabajador ve sus propias jornadas** y quién las corrigió, cuándo y por qué.

### Quién la usa y qué hace cada uno

- El **empleado** ficha la entrada, la salida y sus pausas, ve sus jornadas y su historial de
  correcciones, y exporta sus jornadas en CSV. Los ajustes no los abre: por su dirección, «Sin acceso» (BASE-F118).
- El **responsable**, el **administrador** y el **propietario** además ven las jornadas de todo el
  equipo y quién está dentro ahora, corrigen jornadas con motivo, fichan la entrada o la salida de
  otra persona (por el asistente o la API: «ficha la salida de Ana») y cambian los ajustes.

## Referencia adoptada

- **Odoo Asistencias, Square Team, Toast y Lightspeed**: una jornada es una entrada y una salida de una
  persona, con pausas dentro; una sola jornada abierta por persona.
- **Toast y Square**: el encargado edita una jornada con rastro (antes, después, quién y por qué).
- **Square, Factorial y Homebase**: el radio del lugar de trabajo se exige solo a los dispositivos
  personales; el TPV del mostrador nunca pide la ubicación, y la salida nunca se bloquea.
- **Homebase y Deputy**: el encargado puede fichar la entrada o la salida de alguien de su equipo, y
  queda quién lo hizo.
- El fichaje no calcula nóminas ni horas extra: eso, en el mercado, es otro producto.

## Antes de empezar

1. La app **Personal** encendida: el fichaje es de una **ficha de Personal** (Control horario la
   necesita y la enciende con ella).
2. Cada persona que vaya a fichar tiene su ficha en **Personal** **vinculada a su cuenta** («Usuario
   del Hub», STAFF-F03). Una cuenta sin ficha vinculada ve «Tu usuario no está vinculado a ninguna
   ficha de Personal» y no puede fichar.
3. Si se quiere exigir que el móvil esté en el local, un responsable lo activa en **Ajustes** y fija
   la ubicación del local (ATTENDANCE-F04), y un administrador elige «Personal — un dispositivo que solo
   usas tú» en el móvil de cada persona, desde ese mismo móvil, en **Ajustes › Este dispositivo**
   (BASE-F62). Por defecto no se pide ninguna ubicación.

## Pantallas

### Fichar
Aquí fichas tú. El botón grande cambia según el momento: «Fichar entrada» y, ya dentro, «Empezar pausa» o «Terminar
pausa» y «Fichar salida». Arriba ves si estás dentro o en pausa, desde qué hora y el tiempo que llevas, que corre solo;
al lado, lo trabajado hoy y tus últimas jornadas. Ficha siempre la persona que tiene la sesión abierta, por su ficha de
Personal.

#### Detalle
Se llega desde el menú de la app, «Fichar». Arriba, «Hola, Ana» y «Son las 9:00»; en el centro,
el estado («No has fichado la entrada», «Dentro desde las 9:00», «En pausa desde las 13:00»), el
tiempo que lleva desde la entrada, que corre solo, y el botón grande del momento: «Fichar entrada», o
«Empezar pausa» / «Terminar pausa» y «Fichar salida». A la derecha (debajo en el móvil), «Hoy»
(Trabajado y Pausas, que corren solos) y «Últimas jornadas» (las diez últimas, con su estado: «Abierta»,
«Cerrada» o «Por revisar», igual que en Registros). La puede abrir cualquier persona del equipo.

### Registros
Aquí están las jornadas del mes, con su entrada, su salida, sus pausas, lo trabajado y su estado: «Abierta», «Cerrada»
o «Por revisar» si nadie fichó la salida. Cada persona ve las suyas; el responsable ve las de todo el equipo y quién
está fichado ahora, y corrige una jornada mal fichada con su motivo. «Historial» enseña quién cambió una jornada y por
qué, y **Descargar**, en la barra de la tabla, baja el mes en Excel, PDF o CSV.

#### Detalle
Se llega desde el menú de la app, «Registros». Una tabla de las jornadas del mes elegido: Fecha, Persona,
Entrada, Salida, Pausas (min), Trabajado, Estado y Ubicación, con las acciones «Corregir» e «Historial» en
cada fila, que nombran el día y la persona («Corregir: lun, 5 oct · Ana López»). Un empleado ve solo las suyas
(sin la columna Persona, con «Historial»); el responsable ve las de todo el equipo, ordenables por fecha o por
persona, con los filtros «Persona» (con buscador), «Mes» y «Estado», que van en la dirección como la búsqueda (al
recargar, volver atrás o abrir el enlace siguen igual), y encima de la tabla «Fichados ahora»:
cuántas personas tienen la jornada abierta y quiénes, desde qué hora y si están en pausa. En la barra de la tabla,
**Descargar** (BASE-F138), cuyo CSV es el de la Inspección (ATTENDANCE-F10). En una pantalla estrecha las columnas
salen de la tabla una a una, primero «Pausas (min)» y «Ubicación», y esperan bajo la fila,
que se abre con su flecha; la fecha no sale nunca y la persona es la última en salir.
En el móvil, el responsable ve el día y la persona y abre la fila para lo demás; el empleado ve el día y su
estado.

#### Panel del Inicio
El **Inicio** del Hub enseña el panel «Fichados ahora» de serie, agrupado como «Control horario» en
**Personalizar panel**: el número de personas que tienen ahora la jornada abierta, el mismo que dice «Fichados
ahora» encima de Registros. Solo lo tiene quien ve las jornadas de todo el equipo; un empleado no.

### Ajustes
Aquí un responsable decide si se pide la ubicación a quien ficha desde su propio móvil, a qué distancia del local se
puede fichar y dónde está el local. También elige tras cuántas horas una jornada que nadie cerró pasa a «Por
revisar». Solo quien puede cambiarlos ve esta pestaña.

#### Detalle
La pestaña «Ajustes» de la app. «Pedir la ubicación al fichar desde un dispositivo personal» (debajo,
dónde se marca un dispositivo como personal), «Radio permitido», «Ubicación del lugar de trabajo»
(Latitud, Longitud y «Usar mi ubicación actual») y «Marcar a revisar tras (horas)». Solo un responsable o un administrador la abre y la guarda; un empleado,
por su dirección, «Sin acceso» (BASE-F118).

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error |
|---|---|---|---|
| Fichar | «Cargando…» | «Todavía no hay jornadas» en Últimas jornadas; sin ficha vinculada, «Tu usuario no está vinculado a ninguna ficha de Personal» | «No se ha podido cargar el control horario…» y «Reintentar» |
| Registros | «Cargando jornadas…» | «No hay jornadas en este mes.» (o «Nada coincide con la búsqueda o los filtros.») | «No se han podido cargar las jornadas.» y «Reintentar» |
| Historial | «Cargando historial…» | «Esta jornada no se ha corregido nunca.» | «No se ha podido cargar el historial.» |
| Ajustes | indicador de carga | — | el aviso y «Reintentar» |
| Panel «Fichados ahora» del Inicio | una barra gris en el sitio del número | «0» si no hay nadie dentro | «No disponible» en el panel; los demás siguen |

En las tres páginas: «Reconectando…» mientras el directo se recupera (lo pintado se queda), «Esta app
no está disponible en este negocio» (BASE-F26) si se apaga y «No tienes permiso» si el papel no llega. En
Registros, un mes o un filtro que aún no se había leído dice «Cargando jornadas…» hasta que vuelve la conexión,
nunca «No hay jornadas en este mes.» ni las jornadas del filtro de antes.

## Cambios sin guardar en Android

En la ventana «Corregir jornada», el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); una hora que se reescribe sola en la zona del negocio no cuenta como cambio.

## Flujos

| Flujo | Qué | Vertical | Estado |
|---|---|---|---|
| ATTENDANCE-F01 | Fichar la entrada al llegar y la salida al irse | común | hecho |
| ATTENDANCE-F02 | Hacer una pausa sin salir de la jornada | común | hecho |
| ATTENDANCE-F03 | Fichar desde el móvil cuando el negocio pide la ubicación | común | hecho |
| ATTENDANCE-F04 | Ajustar la ubicación del local y cuándo se revisa una jornada olvidada | común | hecho |
| ATTENDANCE-F05 | Marcar para revisar una jornada que nadie cerró | común | hecho |
| ATTENDANCE-F06 | Ver mis jornadas del mes y quién las corrigió | común | hecho |
| ATTENDANCE-F07 | Ver las jornadas de todo el equipo | común | hecho |
| ATTENDANCE-F08 | Corregir una jornada mal fichada, con su motivo | común | hecho |
| ATTENDANCE-F09 | Ver quién cambió una jornada, cuándo y por qué | común | hecho |
| ATTENDANCE-F10 | Sacar el mes en CSV para la gestoría o la Inspección | común | hecho |
| ATTENDANCE-F11 | Ver quién está fichado ahora | común | hecho (servidor, pantalla y panel del Inicio) |
| ATTENDANCE-F12 | Fichar la entrada o la salida de otra persona | común | hecho (asistente y API) |
| ATTENDANCE-F13 | Cerrar la jornada abierta de quien se da de baja | común | hecho (reacción por el relay del outbox) |

### ATTENDANCE-F01 Fichar la entrada al llegar y la salida al irse
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, empleado
Pantalla: Fichar
Pasos:
1. Abre Control horario, en la pestaña «Fichar». Ve «No has fichado la entrada» y el botón «Fichar entrada».
2. Pulsa «Fichar entrada». Ve «Entrada fichada a las 9:00.», «Dentro desde las 9:00» y el tiempo que
   lleva desde la entrada, que corre solo.
3. Al acabar, pulsa «Fichar salida». Ve «Salida fichada a las 17:00.» y vuelve el botón «Fichar
   entrada».
4. En «Hoy» sale el tiempo trabajado y en «Últimas jornadas» la jornada, «Cerrada».
5. Una jornada que cruza la medianoche (de 22:00 a 06:00) es una sola y cuenta entera en el día en que
   empezó (el día del negocio, no el del dispositivo).
Entra: la persona de la sesión y su ficha de Personal.
Sale: la jornada guardada con la hora del servidor, abierta al entrar y cerrada al salir; los avisos
de entrada y de salida; «Fichados ahora» sube y baja.
Si falla: fichar la entrada con una jornada ya abierta se rechaza con «Ya tienes una jornada abierta:
ficha la salida antes de volver a entrar.» y la pantalla enseña la jornada abierta (dos toques a la
vez dejan una sola jornada); sin ficha vinculada, «Tu usuario no está vinculado a ninguna
ficha de Personal: pide a un encargado que la vincule en Personal.»; con la ficha inactiva o de baja
temporal,
«Esa ficha de Personal no está activa (inactiva o de baja temporal): no puede fichar la entrada.» (la
salida sí se ficha); sin conexión, el error y «Reintentar».
Implicados: STAFF-F03, ATTENDANCE-F05, ATTENDANCE-F11

### ATTENDANCE-F02 Hacer una pausa sin salir de la jornada
Estado: hecho (servidor, pantalla y asistente)
Actor: propietario, administrador, responsable, empleado
Pantalla: Fichar (o el asistente)
Pasos:
1. Con la jornada abierta, pulsa «Empezar pausa». Ve «Pausa iniciada a las 13:00.» y «En pausa desde
   las 13:00»; el botón pasa a «Terminar pausa».
2. A la vuelta, pulsa «Terminar pausa». Ve «Pausa terminada a las 13:30.».
3. Puede hacer tantas pausas como quiera, una detrás de otra.
4. Si pulsa «Fichar salida» en plena pausa, la pausa se termina en ese mismo momento.
5. En «Hoy», «Pausas» suma el tiempo de pausa y «Trabajado» ya lo descuenta.
6. También se le puede pedir al asistente («pon que estoy en pausa», «ya he vuelto»): antes de hacerlo pide
   confirmación con «Empezar la pausa en Control horario» o «Terminar la pausa en Control horario», y el
   recibo repite lo mismo. Si se nombra a otra persona, la tarjeta dice cuál por su nombre.
Entra: la jornada abierta de la persona (ATTENDANCE-F01).
Sale: cada pausa guardada dentro de su jornada; los avisos de pausa empezada y terminada.
Si falla: sin jornada abierta, «No hay ninguna jornada abierta: ficha la entrada primero.»; con una
pausa ya en curso, «Ya hay una pausa en curso.»; terminar una pausa que no existe, «No hay ninguna
pausa en curso que terminar.»; en una jornada olvidada, abierta más horas de las fijadas en Ajustes, «Esta
jornada lleva abierta más de 12 horas y está por revisar…».
Implicados: ATTENDANCE-F01, ATTENDANCE-F05, ATTENDANCE-F12

### ATTENDANCE-F03 Fichar desde el móvil cuando el negocio pide la ubicación
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, empleado
Pantalla: Fichar
Pasos:
1. El negocio tiene activado, en la pestaña «Ajustes», «Pedir la ubicación al fichar desde un dispositivo
   personal» y la persona usa su propio móvil o portátil, en el que un administrador eligió «Personal — un
   dispositivo que solo usas tú» desde ese mismo dispositivo, en Ajustes › Este dispositivo. Si lo cambia con
   Fichar abierto, la pantalla lo sigue sin recargar.
2. Bajo el botón ve «Al fichar la entrada desde este dispositivo se comprueba tu ubicación.». Pulsa
   «Fichar entrada». Ve «Obteniendo tu ubicación…»; la primera vez el móvil pide permiso.
3. Dentro del radio, ficha como siempre y la jornada guarda la posición, la precisión y la distancia
   al local, que **calcula el Hub** (no se fía de la que diga el dispositivo). Bajo el botón ve «Estás a 33 m del
   lugar de trabajo.».
4. Fuera del radio no ficha y lo dice: «Estás a 850 m del lugar de trabajo, fuera de los 100 m
   permitidos. Acércate para fichar o ficha en el mostrador.».
5. La salida nunca se bloquea: se guarda la posición si se puede y, si no, se ficha igual. Con posición, ve la
   distancia de la salida; sin ella, ninguna (nunca la de la entrada).
6. En el TPV del mostrador (un dispositivo compartido) nunca se pide la ubicación, aunque el ajuste esté
   activado; tampoco en un navegador en el que nadie ha entrado con su cuenta, que ficha como el mostrador.
7. Que el dispositivo es personal lo sabe el Hub, nunca lo dice quien ficha: ni la pantalla, ni el
   asistente, ni la API.
Entra: los ajustes de ubicación (ATTENDANCE-F04) y el modo del dispositivo desde el que se ficha
(BASE-F62).
Sale: la jornada con la distancia, la precisión y si estaba dentro del radio, solo en el momento de
fichar; las coordenadas exactas, solo cuando el negocio pide la ubicación y el dispositivo es personal
(nunca se guardan si nadie las pidió). Se conservan lo que la jornada: cuatro años. En Registros, la
columna «Ubicación» enseña dentro o fuera.
Si falla: con el permiso denegado, «El acceso a la ubicación está denegado…»; sin la ubicación del
local fijada, «Aún no se ha fijado la ubicación del lugar de trabajo…»; sin posición, «Hace falta tu
ubicación para fichar desde este dispositivo…» (también si se pide al asistente desde un dispositivo
personal, que no manda la posición); si el GPS tarda más de 15 segundos, «Obtener tu posición ha
tardado demasiado. Vuelve a intentarlo.». En todos los casos no se ficha y se puede fichar en el
mostrador.
Implicados: ATTENDANCE-F04, ATTENDANCE-F12, BASE-F62

### ATTENDANCE-F04 Ajustar la ubicación del local y cuándo se revisa una jornada olvidada
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Ajustes
Pasos:
1. Abre Control horario, en la pestaña «Ajustes».
2. Activa «Pedir la ubicación al fichar desde un dispositivo personal» y elige el «Radio permitido»: 50,
   100, 250, 500 o 1000 m. Debajo lee «Solo se pide la ubicación a un dispositivo marcado como personal;
   al TPV del mostrador, nunca. Cada dispositivo se marca como compartido o personal desde él mismo, en
   Ajustes › Este dispositivo.».
3. Desde el propio local, pulsa «Usar mi ubicación actual»: se rellenan la latitud y la longitud y ve
   la precisión leída. También puede escribirlas a mano, con la coma o el punto como marca decimal
   («40,4168», «-3,7038»); se enseñan con la del idioma del Hub. El signo negativo se escribe con «-» o
   con el botón «±» al final de cada campo, porque el teclado decimal de un móvil no tiene signo menos.
4. En «Marcar a revisar tras (horas)» pone de 1 a 24 horas (12 si no lo toca).
5. Pulsa «Guardar» y ve «Ajustes guardados.». Solo se envía lo que cambió.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
Entra: nada de otras apps; sin ajustes guardados se ven los valores por defecto.
Sale: los ajustes que leen Fichar (ATTENDANCE-F03) y la revisión de jornadas (ATTENDANCE-F05); el
aviso de ajustes cambiados.
Si falla: una latitud o longitud fuera de rango, solo una de las dos o unas horas que no son un entero
de 1 a 24 se señalan en su campo; con la ubicación pedida y el local sin fijar, avisa «Fija la
ubicación del lugar de trabajo o nadie podrá fichar desde un dispositivo personal.»; con la ubicación
denegada, «Usar mi ubicación actual» deja lo escrito y avisa, debajo del botón, «El acceso a la
ubicación está denegado. Permite la ubicación en este navegador para leer la posición del lugar de
trabajo o escribe las coordenadas.» (en la app instalada, que no tiene navegador, «El acceso a la
ubicación está denegado. Permite la ubicación en los ajustes del dispositivo para leer la posición del
lugar de trabajo o escribe las coordenadas.»); un empleado no los abre: por su dirección, «Sin acceso». Como en
las ventanas de formulario, el aviso se quita en cuanto se cambia algo y el motivo de un campo en cuanto se
corrige ese campo (las coordenadas, como el par que son: corregir una quita el motivo de las dos); los dos
vuelven si el siguiente intento también se rechaza. Un rechazo sin campo se quita con el primer cambio.
Pulsar «Guardar» sin nada que enviar también es un intento: dice «Ajustes guardados.» y quita el aviso rojo y
los motivos de los campos del rechazo anterior, que no vuelven hasta el siguiente rechazo.
Implicados: ATTENDANCE-F03, ATTENDANCE-F05

### ATTENDANCE-F05 Marcar para revisar una jornada que nadie cerró
Estado: hecho (servidor, tarea del worker y pantalla)
Actor: sistema
Pantalla: ninguna (la insignia «Por revisar» sale en Fichar y en Registros)
Pasos:
1. Una jornada abierta más horas de las fijadas en Ajustes (12 por defecto) es una jornada olvidada: la
   persona olvidó fichar la salida. Desde ese momento se ve «Por revisar» en todas partes (Fichar,
   Registros, el CSV), sin tiempo trabajado, y no cuenta como «Fichados ahora». La tarea programada del
   worker la marca en la base de datos en el primer cuarto de hora desde ese momento (mientras no hay ninguna
   jornada abierta, no corre); el Hub la marca también cuando esa persona vuelve a fichar la entrada.
2. No se inventa ninguna hora de salida: ni «Fichar salida» ni las pausas la cierran (responde «Esta
   jornada lleva abierta más de 12 horas y está por revisar: la corrige un encargado. Ficha la entrada
   para empezar una jornada nueva.»); la pone un responsable con una corrección (ATTENDANCE-F08).
3. La persona puede volver a fichar la entrada sin esperar a esa corrección: Fichar le ofrece «Fichar
   entrada».
Entra: las horas de ATTENDANCE-F04.
Sale: la jornada en estado «Por revisar»; el aviso de jornada marcada (solo de las que se marcan).
Si falla: si la tarea no corre, la jornada se ve igual «Por revisar» y se marca cuando la persona
vuelve a fichar.
Implicados: ATTENDANCE-F04, ATTENDANCE-F08

### ATTENDANCE-F06 Ver mis jornadas del mes y quién las corrigió
Estado: hecho (servidor y pantalla)
Actor: empleado (y cualquiera, para las suyas)
Pantalla: Registros
Pasos:
1. Abre Control horario, en la pestaña «Registros»: ve sus jornadas del mes en curso, sin elegir persona.
2. En «Mes» puede elegir cualquiera de los últimos cuatro años.
3. La jornada abierta sale «Abierta», con el tiempo trabajado hasta ahora marcado «En curso»; la que
   falta por cerrar, «Por revisar».
4. Una jornada corregida sale con las horas nuevas; «Historial» enseña quién la corrigió, cuándo, el
   antes y el después y el motivo.
Entra: sus jornadas y sus pausas.
Sale: nada; solo lee.
Si falla: «No se han podido cargar las jornadas.» y «Reintentar».
Implicados: ATTENDANCE-F09, ATTENDANCE-F10

### ATTENDANCE-F07 Ver las jornadas de todo el equipo
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable
Pantalla: Registros
Pasos:
1. Abre Control horario, en la pestaña «Registros»: ve las jornadas del mes de todo el equipo, con el nombre entero
   de cada persona (también de quien ya se dio de baja: sus jornadas se guardan cuatro años).
2. Filtra por «Persona» (busca por nombre), «Mes» y «Estado» («Abierta», «Cerrada», «Por revisar»),
   y ordena por fecha, entrada, salida, persona o estado.
3. En «Ubicación» ve si la entrada y la salida se ficharon dentro del radio del local, o «Sin
   ubicación registrada».
Entra: las jornadas y pausas de todos; los nombres, de las fichas de Personal.
Sale: nada; solo lee.
Si falla: «No se han podido cargar las jornadas.» y «Reintentar».
Implicados: STAFF-F06, ATTENDANCE-F08, ATTENDANCE-F09, ATTENDANCE-F10, ATTENDANCE-F11

### ATTENDANCE-F08 Corregir una jornada mal fichada, con su motivo
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable
Pantalla: Registros
Pasos:
1. En «Registros», en la jornada mal fichada, pulsa «Corregir».
2. En «Corregir jornada» ve la entrada y la salida en la hora del negocio. Cambia la que está mal;
   dejar la «Salida» vacía reabre la jornada («Déjala vacía si la jornada sigue abierta.»).
3. Escribe el «Motivo» (obligatorio, al menos 3 caracteres) y pulsa «Guardar corrección».
4. Ve «Jornada corregida.» en un aviso que flota y se va solo, sin mover la tabla; la fila enseña las horas
   nuevas y el tiempo trabajado recalculado. De cada pausa solo se descuenta la parte que cae dentro de las horas
   nuevas, y la que queda entera fuera no cuenta como pausa de la jornada (las pausas guardan la hora a la que se
   ficharon).
5. Una jornada «Por revisar» se cierra así: se le pone la salida y queda «Cerrada». Una pausa que
   seguía en curso se termina en la nueva salida.
Entra: la jornada (ATTENDANCE-F07).
Sale: la jornada con las horas nuevas y una entrada nueva en su historial (ATTENDANCE-F09), que nunca
se borra; el aviso de jornada corregida; «Fichados ahora» se actualiza.
Si falla: «La salida tiene que ser posterior a la entrada.» bajo la salida; con solo el día o solo la hora de la
salida elegidos, «Elige el día y la hora de la salida, o bórralos para dejar la jornada abierta.» bajo ella, y no se
manda nada ni se reabre la jornada; «Estas horas se solapan con
otra jornada de esta persona.» (tocarse no es solaparse: una jornada puede empezar en el instante en
que acabó la anterior); «Esa persona ya tiene otra jornada abierta: no se puede reabrir esta.» bajo la salida;
una hora futura, «La hora no puede ser futura.»; sin motivo, «Escribe un motivo de al menos 3 caracteres.». Si no se
puede leer la zona horaria del negocio, «No se ha podido leer la zona horaria del negocio y esta corrección aún no
se puede guardar. Recarga la página para volver a intentarlo.», con el botón desactivado.
Cada motivo de un campo sale bajo él y se quita en cuanto se corrige ese campo, aunque otro diga lo mismo; si el
campo vuelve a estar mal, cada «Guardar corrección» lo vuelve a decir bajo él y no manda nada.
Una corrección rechazada no cambia nada ni deja rastro. «Corregir» solo aparece a quien puede
corregir.
Implicados: ATTENDANCE-F05, ATTENDANCE-F09, ATTENDANCE-F11

### ATTENDANCE-F09 Ver quién cambió una jornada, cuándo y por qué
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable; el empleado, de las suyas
Pantalla: Registros
Pasos:
1. En «Registros», en una jornada, pulsa «Historial».
2. En «Historial de correcciones» ve cada cambio, del más reciente al más antiguo: quién (por su nombre de Mi
   perfil, si no el de su ficha de Personal, si no el de su cuenta o, sin ninguno, por lo que va antes de la @ de su correo; o
   «Sistema»), cuándo, lo de «Antes», lo de «Después» y el «Motivo».
3. Si nadie la ha corregido, ve «Esta jornada no se ha corregido nunca.».
Entra: las correcciones de ATTENDANCE-F08 y ATTENDANCE-F13.
Sale: nada; el historial no se puede editar ni borrar.
Si falla: «No se ha podido cargar el historial.».
Implicados: ATTENDANCE-F08, ATTENDANCE-F13

### ATTENDANCE-F10 Sacar el mes en CSV para la gestoría o la Inspección
Estado: hecho (servidor y pantalla)
Actor: todos (el empleado, solo sus jornadas)
Pantalla: Registros
Pasos:
1. En «Registros», elige el mes (y, si es responsable, la persona y el estado).
2. Pulsa **Descargar** en la barra de la tabla y elige **CSV** (Excel y PDF son los de toda lista); mientras tanto
   el botón da vueltas.
3. Se descarga «control-horario-2026-10.csv» («attendance-2026-10.csv» en inglés) con una línea por jornada del
   filtro, todas, no solo las que caben en la pantalla, en el idioma de quien lo exporta: fecha, persona, entrada,
   salida, minutos de pausa, minutos trabajados, estado («Abierta», «Cerrada» o «Por revisar») y si la entrada y la
   salida fueron dentro del radio («Sí» o «No»; en blanco si no se registró la ubicación).
4. El fichero se abre con los acentos bien en una hoja de cálculo.
5. Pedido al asistente («Sácame en un fichero los fichajes de todo el equipo de este mes»), bajo su respuesta sale
   «Descargar control-horario-2026-11.csv», el mismo fichero que da el botón; el asistente no pega las jornadas en el
   chat.
Entra: las jornadas del filtro (ATTENDANCE-F06, ATTENDANCE-F07).
Sale: el fichero descargado en el dispositivo; nada se guarda en el Hub.
Si falla: un mes sin jornadas descarga solo la cabecera; si la descarga falla, un aviso lo dice y se puede volver a
pulsar.
Implicados: ATTENDANCE-F06, ATTENDANCE-F07, BASE-F112 (dentro de la app y desde el asistente), BASE-F138

### ATTENDANCE-F11 Ver quién está fichado ahora
Estado: hecho (servidor, pantalla y panel del Inicio)
Actor: propietario, administrador, responsable
Pantalla: Registros («Fichados ahora»), Inicio
Pasos:
1. Abre «Registros». Encima de la tabla, «Fichados ahora» dice cuántas personas tienen la jornada
   abierta y quiénes, desde qué hora y si están en pausa.
2. En el **Inicio**, el panel «Fichados ahora» sale de serie con el mismo número.
3. Los dos cambian solos en cuanto alguien ficha la entrada o la salida, empieza o termina una pausa, o
   se corrige una jornada.
4. Una jornada «Por revisar» (o ya olvidada) no cuenta: nadie sabe si esa persona sigue dentro. Una
   ficha dada de baja tampoco (su jornada abierta se cierra sola). Quien está en pausa sí cuenta.
Entra: las jornadas abiertas (ATTENDANCE-F01, ATTENDANCE-F08).
Sale: nada; solo lee.
Si falla: el aviso de error en su lugar, sin tapar la tabla; en el **Inicio**, el panel dice «No
disponible» y los demás siguen.
Implicados: ATTENDANCE-F01, ATTENDANCE-F02, ATTENDANCE-F08

### ATTENDANCE-F12 Fichar la entrada o la salida de otra persona
Estado: hecho (asistente y API)
Actor: propietario, administrador, responsable
Pantalla: ninguna (asistente y API)
Pasos:
1. El responsable le dice al asistente «ficha la entrada de Ana» o «ficha la salida de Ana» (o llama a
   la API con la persona por su id o su nombre).
2. Antes de fichar, el asistente pide confirmación y dice a quién, en «Persona», por su nombre (Ana López),
   nunca por un código; también si se dijo con otras palabras («Ana», «ana lópez»): sale la persona que
   encuentra la misma búsqueda que hará el fichaje, no las palabras dichas. El responsable confirma.
3. El Hub ficha a Ana con la hora del servidor, como si lo hiciera ella, y guarda quién lo hizo. Nunca
   pide la ubicación, aunque el negocio la pida y el responsable esté en su móvil personal: el
   responsable responde por ella, y su posición no se guarda en la jornada de Ana.
Entra: la ficha de Personal de esa persona.
Sale: lo mismo que ATTENDANCE-F01 y ATTENDANCE-F02.
Si falla: un empleado no puede fichar a otra persona («Solo puedes fichar tu propia entrada y
salida.»); si el nombre vale para
varias, se dice cuáles y se pide que elija; si no existe, «Esa persona no existe en Personal.». En el asistente,
ninguno de esos casos llega a la tarjeta: lo oye antes y pregunta.
Implicados: STAFF-F01, ATTENDANCE-F01, ATTENDANCE-F02

### ATTENDANCE-F13 Cerrar la jornada abierta de quien se da de baja
Estado: hecho (reacción por el relay del outbox)
Actor: sistema
Pantalla: ninguna
Pasos:
1. Un responsable da de baja a una persona en Personal (STAFF-F06) mientras tiene la jornada abierta.
2. En unos segundos, Control horario cierra esa jornada (y su pausa en curso) a esa hora, con una
   corrección del «Sistema» cuyo motivo es «Jornada cerrada al dar de baja a la persona en Personal.».
3. En «Registros» la jornada sale «Cerrada», con esa corrección en su «Historial», y la persona ya no
   cuenta en «Fichados ahora».
Entra: el aviso de Personal `staff.member.terminated`.
Sale: la jornada cerrada, con su entrada en el historial; el aviso de jornada corregida.
Si falla: si la persona no tenía jornada abierta, no se hace nada (y una segunda entrega del aviso
tampoco).
Implicados: STAFF-F06, ATTENDANCE-F08, ATTENDANCE-F09

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien habla)
y la API, con las mismas reglas y los mismos permisos. Una persona se nombra por su id o por su nombre
(«ficha la salida de Ana»); «mi jornada de hoy» es `attendance.record.current`. Las horas viajan en ISO
8601 con zona; las duraciones, en segundos.

### Lo que ofrece: consultas (leen, no cambian nada; todas menos la exportación se siguen en vivo)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Mi jornada de hoy: mi ficha, si estoy dentro o en pausa y desde cuándo, lo trabajado y las pausas de hoy y mis diez últimas jornadas | fichar | F01, F02 | `attendance.record.current` |
| Las jornadas, con búsqueda por persona, filtros (persona, mías, estado, fechas) y orden, en páginas (hasta 100); el empleado, solo las suyas | fichar | F06, F07 | `attendance.record.list` |
| Una jornada con sus pausas y la posición al fichar (la de otro, solo con ver el equipo o corregir); su nombre, la persona y el día (Ana López · 6 oct 2026) | fichar | F07, F08 | `attendance.record.detail` |
| El CSV de las jornadas del filtro (el empleado, solo las suyas) | fichar | F10 | `attendance.record.export` |
| El historial de correcciones de una jornada (o de todas), del más reciente al más antiguo; el empleado, de las suyas | fichar | F09 | `attendance.correction.list` |
| Quién está fichado ahora (cuántos y quiénes), con búsqueda | ver el equipo | F11 | `attendance.presence.list` |
| Cuántos están fichados ahora (el panel «Fichados ahora» del Inicio) | ver el equipo | F11 | `attendance.presence.count` |
| Las personas que se pueden filtrar (fichas de Personal, también las dadas de baja con jornadas), con búsqueda | ver el equipo | F07 | `attendance.person.list` |
| Una de esas personas por su id, con su nombre y el estado de su ficha: la propia para quien ficha; cualquiera para quien ve el equipo, ficha a otros o corrige | fichar | F01, F02, F12, F13 | `attendance.person.detail` |
| La persona a la que va un fichaje o una pausa (la propia, o la nombrada por su id o con palabras), tal como la encuentra el fichaje: lo que el asistente comprueba antes de su tarjeta y el nombre que dice; no es herramienta del asistente ni tiene ruta en la API | fichar | F01, F02, F12 | `attendance.person.check` |
| Los ajustes | fichar | F03, F04 | `attendance.settings.get` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Ficha la entrada (la mía, u otra persona con «fichar a otros») | fichar | F01, F03, F12 | `attendance.record.clock_in` |
| Ficha la salida (y termina la pausa en curso) | fichar | F01, F12 | `attendance.record.clock_out` |
| Empieza una pausa | fichar | F02, F12 | `attendance.break.start` |
| Termina la pausa en curso | fichar | F02, F12 | `attendance.break.end` |
| Corrige una jornada con motivo (riesgo alto) | corregir | F08 | `attendance.record.correct` |
| Guarda los ajustes (solo lo enviado) | ajustes | F04 | `attendance.settings.update` |
| Marca para revisar las jornadas olvidadas (tarea programada, sistema) | sistema | F05 | `attendance.record.review_stale` |
| Cierra la jornada abierta de una persona dada de baja (reacción, sistema) | sistema | F13 | `attendance.record.close_for_terminated` |

No hay acción de borrar una jornada, a propósito: la ley pide conservarlas cuatro años.

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Entrada fichada | Fichar la entrada | La jornada (`id`) y la persona (`member_id`) | `attendance.record.clocked_in` |
| Salida fichada | Fichar la salida | La jornada y la persona | `attendance.record.clocked_out` |
| Pausa empezada | Empezar una pausa | La pausa (`id`), la jornada (`record_id`) y la persona | `attendance.break.started` |
| Pausa terminada | Terminar una pausa (también al fichar la salida en pausa) | La pausa, la jornada y la persona | `attendance.break.ended` |
| Jornada corregida | Una corrección, del responsable o del sistema | La jornada, la persona y la corrección (`correction_id`) | `attendance.record.corrected` |
| Jornada marcada para revisar | Solo las que la revisión marca | La jornada y la persona | `attendance.record.flagged` |
| Ajustes cambiados | Guardar con algún cambio | Nada | `attendance.settings.updated` |

Los avisos nunca llevan la posición ni el motivo de una corrección (datos personales).

### A qué reacciona y lo que necesita de otras apps

- **Personal** (`requires = ["staff"]`): la jornada es de una ficha de Personal (`staff.Member`), y la
  persona de la sesión se encuentra por la ficha vinculada a su cuenta. Lee los nombres de las fichas
  (también las dadas de baja) para la tabla, el CSV y el filtro.
- `staff.member.terminated` → `attendance.record.close_for_terminated` (ATTENDANCE-F13), entregado por el
  relay del outbox del worker una sola vez por aviso.
- `staff.member.updated` y `staff.member.terminated` vuelven a pintar las listas (el nombre o el
  estado de una persona).
- De la plataforma: la sesión y la zona horaria del negocio.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Fichar, ver lo mío, mi historial, los ajustes y exportar lo mío | sí | sí | sí | sí | `attendance.clock` |
| Ver las jornadas de todo el equipo y quién está dentro | sí | sí | sí | no | `attendance.view_all` |
| Corregir jornadas | sí | sí | sí | no | `attendance.correct` |
| Fichar la entrada, la salida o las pausas de otra persona | sí | sí | sí | no | `attendance.clock_others` |
| Cambiar los ajustes | sí | sí | sí | no | `attendance.manage_settings` |

## Para quien lo mantiene

- Anatomía completa de una app (copia de `apps/demo`): `apps.py`, `models.py`, `schemas.py`,
  `queries/`, `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y
  un `tests/test_<fichero>.py` por fichero, más `test_integration_staff.py` (contra Personal real, sin
  dobles), `test_relay.py` (la baja en Personal entregada por el relay real del worker) y
  `test_concurrency.py` (hilos).
- **Orden de los registros y del CSV** (`scoped_records`, con `base.ordering.list_order`): la columna elegida (`columna`/`-columna`) y el desempate por `id`, en la dirección de la lista: la descendente
  es la ascendente leída al revés, empates incluidos. Las jornadas sin salida quedan donde las pone Postgres al ordenar
  por «salida»: al final en ascendente, al principio en descendente.
- Modelos: `Record` (la jornada), `Break` (la pausa), `Correction` (el rastro, solo se inserta) y
  `AttendanceSettings` (una fila, restricción `attendance_settings_singleton`). UUIDv7, sin `hub_id`.
  `Record.member` es una FK a `staff.Member` con `PROTECT`: una ficha con jornadas no se puede borrar
  (la baja de Personal es lógica). `Record.work_date` es el día del negocio de la entrada: se fija al
  fichar y al corregir, y es lo que filtran el mes y el CSV.
- **Una sola jornada abierta por persona**: índice único parcial `attendance_record_one_open`; **una
  sola pausa en curso por jornada**: `attendance_break_one_running`. Cada acción sobre las jornadas de
  una persona bloquea antes su ficha (`select_for_update(no_key=True)`, que no frena a Personal): dos
  «Fichar entrada» a la vez esperan uno al otro y el segundo ve la jornada abierta (409); si aun así
  llegara a chocar el índice, se traduce al mismo 409. Hay tests con hilos.
- Coherencia en la base de datos: abierta o por revisar ⇒ sin salida; cerrada ⇒ con salida; la salida
  después de la entrada; la pausa termina después de empezar.
- **Rechazos con su motivo**: cada uno lleva su código (`attendance.already_clocked_in`,
  `attendance.outside_radius`, `attendance.location_required`, `attendance.workplace_not_set`,
  `attendance.overlap`, `attendance.second_open_day`…) y la salida antes de la entrada es un 422 en su
  campo.
- La distancia al local la calcula el servidor con `geopy` (`geodesic`, WGS-84) a partir de la
  posición que manda el dispositivo; el dispositivo nunca dice si está dentro ni si es personal: eso
  sale de `services.location.device_source(ctx)`, que lee el modo del dispositivo de la sesión
  (`base.queries.devices.device_of(ctx.request)`, el de la cookie `hub_device`; BASE-F62): `personal` solo si
  `base` lo conoce y así está marcado; un navegador desconocido o una llamada sin navegador (API key,
  sistema), compartido. La pantalla lo sigue en vivo con `base.device.current`. El radio y las
  coordenadas exactas solo valen para quien ficha lo suyo (`mine` de `_target`): fichar a otra persona
  (F12) nunca los pide ni guarda los del responsable. La salida mide con el dispositivo que ficha la
  salida, no con el de la entrada. Las coordenadas se guardan solo si el negocio pide la ubicación y el
  dispositivo es personal; si no, solo distancia, dentro/fuera y precisión.
- **Jornada olvidada** (`queries.days.is_stale`): abierta y con más horas que las de Ajustes. Se lee como
  «Por revisar» al momento (estado efectivo, sin tiempo trabajado y con su pausa parada), aunque la
  tarea aún no la haya marcado; `clock_out` y las pausas la rechazan con 409
  `attendance.day_needs_review`, y `clock_in` la marca.
- Una corrección guarda `is_system` y el nombre de quien la hizo (`created_by_name`): si su usuario se
  borra, sigue siendo suya y no del «Sistema».
- `close_for_terminated` solo actúa sobre una ficha dada de baja.
- El «hoy», el día de una jornada y toda hora que se dice o se teclea son los del negocio (hub#779): en el servidor,
  `base.business.business_zone` (`business_date`, el CSV, `Instant` sin desfase); en la pantalla, `useBusinessZone`, que
  `lib/time.ts` pide en cada función. Las horas se guardan en UTC (`timestamptz`). «Corregir jornada» no se puede
  guardar hasta que el negocio dice su zona, porque lo tecleado se lee en su reloj; si no se puede leer, el diálogo lo
  dice (`useBusinessClock`).
- Las duraciones se calculan en el servidor en segundos «a fecha de» (`as_of`); la pantalla las hace
  correr sola a partir de ahí, sin preguntar cada segundo. Una jornada «Por revisar» sin salida no tiene
  tiempo trabajado (vacío): contar «hasta ahora» sumaría días que nadie trabajó.
- La revisión de jornadas olvidadas es la tarea programada `review_stale` (`*/15 * * * *`, `collapse`,
  en UTC), por demanda: su `pending`, `attendance.record.next_review` (`queries/scheduled_pending.py`, solo del
  sistema), dice la primera hora a la que una jornada abierta pasa a olvidada (el menor `clock_in_at` de las `open`
  más las horas de Ajustes), o ninguna si no hay jornadas abiertas, y entonces el worker no entra en el negocio por
  ella; si la hay, corre en el primer cuarto de hora desde esa hora (`base.scheduler`). La hora se rehace al terminar
  cada ejecución y al final de cada visita: fichar la entrada, corregir una jornada y guardar los ajustes graban su
  evento, y su aviso trae la visita. La corre el worker como sistema, en cada negocio y con su ámbito
  (`base.hub_visits`; `tests/test_scheduled_review.py` y `tests/test_scheduled_pending.py` la pasan por
  `base.scheduler`) y la aplica también `clock_in` a la persona que ficha, para no depender del worker.
- La reacción a `staff.member.terminated` (ATTENDANCE-F13) se la entrega el relay del outbox del worker
  (`base.relay`), una sola vez por aviso, como las de `task` o `service`:
  `tests/test_relay.py` la pasa por un tick del bucle real (`base.worker.run`), con la pausa en curso,
  la segunda entrega que no cambia nada y dos negocios (el aviso de la corrección solo se oye en el
  suyo); `tests/test_integration_staff.py` la prueba contra Personal real llamándola directamente.
- **Panel del Inicio**: `widgets` de `apps.py` (`attendance.clocked_in_now`, KPI, `sm`, de serie, con
  `attendance.view_all`; sin `setup` ni `bell`), sobre `attendance.presence.count` (`map` `value` → `count`). El recuento y la lista de
  Registros comparten la regla (`queries.presence.present_records`: abierta, dentro de las horas de revisión y de una
  ficha no dada de baja) y los eventos (`events.WHO_IS_IN`, el `refresh_on` del panel y el `live()` de las dos).
  `tests/test_integration_home.py` lo pasa por `base.widget.list` real, con dos negocios, y la e2e
  `tests/e2e/fix-attendance-setup-hooks.spec.ts`, por el Inicio del dueño en 390, 834 y 1440.
- Asistente: toda operación declara `ai={"asks", "description", "risk"}` (`risk` solo en las acciones; `high`
  en corregir) y todo campo de entrada lleva `description`. Las `asks` son tres frases en `en` y tres en `es`
  de lo que dice una persona para pedirla: Control horario está en `LIVE_ASSISTANT_ASKS_REQUIRED`, así que
  `base/tests/test_assistant_asks.py` comprueba que cada una trae su herramienta entre las diez primeras para
  cada rol, y `tests/test_assistant_asks.py`, que las frases reales de la QA del dueño
  (`tests/e2e/qa/probes/owner-es-attendance-*.json`) llegan a la suya sin ser una de sus `asks` (hub#1099).
  Para el Hub, «mi salida» y «mi entrada» (en inglés, «my departure», «my exit» y «my arrival») son fichar
  (`clock`, F01) (`assistant_synonyms`, en `apps.py`): «registra mi salida» o «apunta mi entrada» traen su
  herramienta entre las diez primeras para cada papel. Van solo detrás de «mi»: «la salida de», «su entrada» o
  «una salida» dicen también el dinero del cajón, la mercancía que entra, una entrada de la lista de espera o lo
  que sale del pase, y `tests/test_assistant_asks.py` falla si el grupo las nombra.
  Ninguna descripción manda confirmar antes: la tarjeta de `attendance.record.correct` es la confirmación, y
  pedirlo en la descripción hace que el asistente pregunte en el chat sin sacarla (lo guarda
  `tests/test_guardrails_assistant.py` para todo el Hub).
- **Admin de Django** (PLAN §17): ajustes con CRUD completo; jornadas, pausas y correcciones
  en **solo lectura** (salvo la nota interna de la jornada), sin alta ni borrado: una hora solo cambia
  con `attendance.record.correct`, que deja rastro. Contradice el «CRUD completo sobre todas sus
  tablas» del admin; lo impone el art. 34.9 ET, como en `invoice` lo impone el RD 1619/2012.
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD: los datos de `a` no se ven en `b`.
  El PIN y el modo de cada dispositivo
  (compartido o personal) son de `base` (BASE-F55, BASE-F62): Control horario solo lee el modo.

## Lo que queda fuera

- **Suprimir las jornadas pasados los cuatro años** (y con ellas su posición): se conservan; la
  supresión automática no está.
- **Iconos propios** (café, play, ubicación, localizar, guardar): pedidos en `UI-REQUESTS.md`; mientras, iconos
  registrados equivalentes.
- **Varios locales con su propia ubicación** (ATTENDANCE-F04): un Hub es
  un negocio con una ubicación; varios locales por negocio no existen en la plataforma.
- **Botón de fichar en la cabecera del TPV** (ATTENDANCE-F01): es de la
  pantalla de venta; hoy se ficha desde Control horario.
- **Informe mensual en PDF por persona** (attendance#3) y **la exportación oficial para la Inspección**
  que traerá el nuevo real decreto (attendance#5), ATTENDANCE-F10: capacidades nuevas y la segunda, sin formato publicado; el CSV cumple el art. 34.9 ET.
- **Cruzar las horas con la tarifa por hora de Personal** (attendance#6, ATTENDANCE-F07): es nómina, y
  el fichaje no la calcula (ver «Lo que NO hace»).

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/attendance/clock`, `/attendance/records` y `/attendance/settings`; la barra
  de pestañas son las entradas del menú que la persona puede abrir (`useAppTabs`, en
  `base/frontend/lib/app-tabs.ts`): «Ajustes», solo para quien puede cambiarlos.
- Fichar se suscribe a `attendance.record.current`, `attendance.settings.get` y `base.device.current`
  (el modo de este dispositivo, que decide si se lee la posición); el reloj, el tiempo
  desde la entrada y los totales de hoy corren con un temporizador de un segundo sobre el `as_of` del
  servidor.
- Registros: `useLiveList` + `useServerTable` de `@erplora/ui/components` (ventanas de hasta 100 filas,
  orden `columna`/`-columna`),
  la persona con `Combo` (busca en `attendance.person.list`), el mes y el estado como filtros; las
  escrituras con `useCommand`. Anchos mínimos de la lista: «Persona» `10rem` y «Estado» `7.5rem`
  (`minWidth`), para que un nombre y «Por revisar» se lean enteros; «Ubicación» y «Pausas (min)» llevan la
  prioridad más baja (`priority` 5 y 6): en una caja estrecha son las primeras que pasan bajo la fila. Lo
  prueba `tests/e2e/attendance-flows.spec.ts` a 834 y 1440.
- Ajustes envía solo los campos que la persona tocó y cambió; lo que la pantalla juzga mal antes de
  enviar va bajo su campo, como el 422 del servidor, y la etiqueta larga del interruptor parte línea
  para que el formulario quepa en un móvil. Lo que falla al leer la ubicación sale bajo «Usar mi ubicación
  actual» (`attendance-settings-location-error`), no junto a «Guardar», que en un móvil queda fuera de la
  vista desde el botón; el error al guardar y «Ajustes guardados.» van encima de «Guardar», en el pie común
  de Ajustes (`SettingsFormFooter` de `@erplora/ui`, hub#897). Con la ubicación denegada, `nativeBridge()` de
  `@erplora/ui/shell` elige el aviso: en la app instalada, `attendance.settings.locationDeniedInApp` (los
  ajustes del dispositivo). Tests: `SettingsPage.test.ts` y la
  e2e `tests/e2e/attendance-settings-location.spec.ts` (la ubicación sin conceder, en un fichero propio:
  `attendance-flows.spec.ts` la concede para F04).

## Lo que NO hace, a propósito

- No calcula nóminas, horas extra ni horas contra contrato.
- No gestiona turnos ni cuadrantes: el horario de cada persona es de Personal, el del negocio de
  Horarios.
- No sigue la posición durante la jornada: solo al fichar (criterio de la AEPD).
- No cierra sola una jornada olvidada ni inventa su salida (salvo la baja en Personal, que la cierra
  con rastro del sistema).
- No borra jornadas.
