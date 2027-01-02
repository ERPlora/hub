# Workbook — Agente (app)
Prefijo: AGENT
Alcance MVP: restaurante y peluquería
Estado de la app: en construcción. Se decide en su pantalla dónde trabaja, el servidor impide lo prohibido y contesta a
los clientes en la Bandeja de WhatsApp y hace los pasos de las automatizaciones; faltan el chat de la web y el correo.

## Para qué sirve y para quién

El agente trabaja para el negocio cuando no hay nadie: contesta a los clientes por WhatsApp, reserva sus citas y sus
mesas, repite sus pedidos y hace los pasos de las automatizaciones en los que hay que pensar. El propietario decide en qué apps trabaja, y lo
que hace queda apuntado a su nombre.

### En detalle

- **No es el asistente.** El asistente ayuda a la persona que tiene la app abierta; el agente trabaja solo, y así
  lo dice su resumen en Apps. Cada uno tiene su propio cupo en el plan y ninguno gasta el del otro.
- **Hay un agente por negocio.** Con un plan que lo incluye, trabaja desde el primer día en todas las apps que le dan
  trabajo: solo se quita de una o se vuelve a poner. Donde trabaja puede hacerlo todo menos lo que la plataforma le
  prohíbe.
- **Trabaja en las apps que le dan trabajo**, hoy la Bandeja de WhatsApp y Automatizaciones. Las citas y las mesas las
  reserva desde ellas, y los pedidos los toma igual: no hace falta asignarlo a Citas, a Reservas ni a Pedidos de venta. Quitarlo de
  una no lo quita de la otra.
- **Siempre piensa antes de contestar**, y el negocio elige cuánto: Normal o Profundo, que piensa más cada respuesta y
  gasta el doble. Vale para todas las apps en las que trabaja.
- **Con un cliente solo conoce lo público del negocio y lo de ese cliente**: nunca lo de otro ni las cifras de dentro.
- **Hay cosas que no hace nunca**: cobrar, devolver, anular ventas o facturas, facturar, enviar nada a Hacienda, mandar
  correos, tocar claves o permisos, ver datos de salud ni sacar una copia del negocio. La lista es la misma para todos los negocios y
  dice el motivo de cada una.

### Quién la usa y qué hace cada uno

- El **propietario** y el **administrador** ven dónde trabaja el agente, lo quitan de una app, lo vuelven a poner y eligen
  cuánto piensa.
- El **responsable** y el **empleado** no lo deciden.

## Antes de empezar

1. Hace falta un plan que incluya el agente: los de pago lo traen con un número de respuestas al mes; el gratuito, no.
2. Ten encendidas en Apps el Agente y la app en la que va a trabajar.

## Pantallas

### Agente
Aquí dices en qué apps trabaja el agente, ves cuántas respuestas al mes incluye tu plan, eliges cuánto piensa y lees lo que no
hace nunca.

#### Detalle
Desde «Agente» en el menú lateral, debajo de «Empleados», o desde su icono en «Mis apps». Cuatro partes:

- **Dónde trabaja**: una fila por app que le da trabajo, con su icono, su nombre, lo que hace en ella y un interruptor,
  que se guarda al tocarlo. Una app que el negocio no tiene encendida dice «App sin activar» y su interruptor no se puede
  tocar.
- **Respuestas este mes**: las usadas y las que hay, «340 / 1000», tal como las cuenta erplora.com. Sin ninguna libre
  dice «Agotadas»; en Profundo, con una sola, «Solo queda una normal».
- **Cuánto piensa**: **Normal** o **Profundo**, que se guarda al tocarlo, y lo que supone: «En Profundo piensa más cada
  respuesta, y cada una cuenta como dos.».
- **Lo que no hace nunca**: cinco grupos con un candado en cada cosa y su motivo. Es para leer: no hay nada que tocar.

Sin el agente en el plan, en lugar de las cuatro partes: «Tu plan no incluye el agente», qué hace y, para el propietario en
el navegador, **Ver planes**, que abre los planes en erplora.com. En una demo: «Las demos no tienen agente», sin planes.

## Estados de cada pantalla

| Parte | Cargando | Vacío | Error | Sin permiso / app apagada |
|---|---|---|---|---|
| Agente | «Cargando el agente…» | — | — | «Sin acceso» (BASE-F118) / «Esta app no está disponible en este negocio» (BASE-F26) |
| Dónde trabaja | la forma de las filas | «Todavía no hay ninguna app que le dé trabajo.» | «No se han podido cargar las apps.» con **Reintentar**; si no se guarda un cambio, «No se ha podido guardar el cambio.» con su motivo, y el interruptor vuelve a como estaba | quien puede verlo y no asignarlo ve los interruptores sin poder tocarlos |
| Respuestas este mes | la forma de la cifra | — | el aviso de la tarjeta, con **Reintentar** | — |
| Cuánto piensa | la forma de los botones | — | «No se ha podido leer cuánto piensa.» con **Reintentar**; si no se guarda un cambio, «No se ha podido guardar el cambio.» con su motivo, y vuelve a lo que estaba | quien puede verlo y no asignarlo ve lo elegido sin poder tocarlo |
| Lo que no hace nunca | la forma de la lista | «No hay nada en esta lista.» | «No se ha podido cargar esta lista.» con **Reintentar** | — |

Sin conexión, «Reconectando…» arriba, y lo que ya hay se sigue viendo.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| AGENT-F01 | Volver a poner el agente en una app | hecho |
| AGENT-F02 | Quitar el agente de una app | hecho |
| AGENT-F03 | Saber dónde trabaja y cuántas respuestas quedan | hecho |
| AGENT-F04 | Saber qué no hace nunca y por qué | hecho |
| AGENT-F05 | Actuar en nombre de una app | hecho |
| AGENT-F06 | Hacer la tarea que le da una app | hecho |
| AGENT-F07 | Elegir cuánto piensa | hecho |

### AGENT-F01 Volver a poner el agente en una app
Estado: hecho
Actor: propietario, administrador
Pantalla: Agente · Dónde trabaja
Pasos:
1. Abre «Agente» en el menú lateral.
2. Mira las apps en las que puede trabajar: cada una dice qué hace el agente en ella y si está encendida.
3. Enciende el interruptor de una de la que se quitó: desde ese momento vuelve a trabajar ahí.
Entra: las apps encendidas del negocio que dan trabajo al agente. De fábrica trabaja en todas.
Sale: el agente queda asignado a esa app. Repetirlo no cambia nada.
Si falla: una app apagada dice que está apagada en este negocio; una app que no le da trabajo, «El agente no tiene
trabajo en esta app.».
Implicados: AGENT-F02, AGENT-F03

### AGENT-F02 Quitar el agente de una app
Estado: hecho
Actor: propietario, administrador
Pantalla: Agente · Dónde trabaja
Pasos:
1. Abre «Agente» en el menú lateral y mira en qué apps trabaja.
2. Apaga el interruptor de una: desde ese momento ni trabaja ni gasta respuestas ahí. En una app apagada tampoco trabaja: su interruptor no
   se puede tocar hasta encenderla, y por la API sí se le puede quitar.
Entra: la app de la que se quita.
Sale: el agente deja de estar asignado. Lo que ya hizo se conserva. Repetirlo no cambia nada.
Si falla: una app que no le da trabajo dice «El agente no tiene trabajo en esta app.».
Implicados: AGENT-F01, AGENT-F03

### AGENT-F03 Saber dónde trabaja y cuántas respuestas quedan
Estado: hecho
Actor: propietario, administrador
Pantalla: Agente
Pasos:
1. Abre «Agente» en el menú lateral y mira las apps en las que puede trabajar y en cuáles está asignado.
2. Mira cuántas respuestas ha usado este mes y cuántas hay. Si el plan no incluye el agente, dice si es por el plan o
   porque el negocio es una demo.
Entra: las apps del negocio, su plan y las respuestas usadas, tal como los da erplora.com.
Sale: nada cambia.
Si falla: quien no es propietario ni administrador no lo ve. Si erplora.com no contesta, la tarjeta lo dice con
**Reintentar**, sin ninguna cifra.
Implicados: AGENT-F01, AGENT-F02, AGENT-F07

### AGENT-F04 Saber qué no hace nunca y por qué
Estado: hecho
Actor: propietario, administrador
Pantalla: Agente · Lo que no hace nunca
Pasos:
1. Abre «Agente» en el menú lateral y baja a lo que no hace nunca, en cinco grupos: dinero, facturas y Hacienda, claves y permisos,
   correos y datos protegidos.
2. Lee el motivo de cada una.
Entra: la lista de la plataforma, la misma para todos los negocios.
Sale: nada cambia: el negocio no puede quitar ni añadir nada.
Si falla: quien no es propietario ni administrador no la ve.
Implicados: AGENT-F05

### AGENT-F05 Actuar en nombre de una app
Estado: hecho
Actor: sistema
Pantalla: ninguna (se ve en el historial de lo que cambia)
Pasos:
1. Una app en la que está asignado le da trabajo.
2. El agente hace lo que haría una persona en la pantalla, con las mismas comprobaciones.
3. Lo que hace queda apuntado como «Agente de ERPlora».
Entra: la app que le da trabajo y lo que tiene que hacer.
Sale: el cambio hecho, con el nombre del agente.
Si falla: se niega, con su motivo, si el plan no incluye el agente, si no está asignado a esa app, si la app está apagada
o si es algo que no hace nunca.
Implicados: AGENT-F01, AGENT-F04, AGENT-F06

### AGENT-F06 Hacer la tarea que le da una app
Estado: hecho
Actor: sistema
Pantalla: ninguna (se ve en la app que le da la tarea)
Pasos:
1. Una app en la que está asignado le da una tarea: qué se le pide, con qué datos y qué puede usar.
2. El agente mira qué operaciones hay y qué pide cada una, consulta lo que necesita y hace los cambios (AGENT-F05). Lo que
   no se puede hacer se le dice con su motivo, y sigue con lo demás.
3. Entrega su respuesta a la app, aparte de lo que se dice a sí mismo mientras trabaja, que no lo lee nadie.
Entra: la tarea y la conversación que lleva.
Sale: la respuesta, para la app. Cada tarea gasta una respuesta del mes, o dos en Profundo, consulte lo que consulte; si espera a alguien más
de 15 minutos, o contesta sin entregar la respuesta y hay que volver a pedírsela, gasta lo mismo otra vez.
Si falla: sin el agente en el plan, sin asignar a esa app o con las respuestas del mes agotadas, no empieza; en Profundo,
tampoco cuando solo queda una: nunca la da en Normal por su cuenta. Si erplora.com
no contesta, lo intenta tres veces sin repetir nada del negocio; si no termina en 12 vueltas, se para. La app que le dio la
tarea dice por qué: en Automatizaciones, en su Historial (FLOW-F38); en WhatsApp, en los ajustes de la bandeja, y el
cliente recibe una disculpa, salvo que no haya agente: entonces no recibe nada (WHATSAPP_INBOX-F20).
Implicados: AGENT-F01, AGENT-F05, AGENT-F07, FLOW-F38, WHATSAPP_INBOX-F14, WHATSAPP_INBOX-F20

### AGENT-F07 Elegir cuánto piensa
Estado: hecho
Actor: propietario, administrador
Pantalla: Agente · Cuánto piensa
Pasos:
1. Abre «Agente» en el menú lateral y mira cuánto piensa: de fábrica, **Normal**.
2. Toca **Profundo**: desde la siguiente tarea piensa más cada respuesta en todas las apps en las que trabaja, y cada una
   cuenta como dos en las respuestas del mes.
3. Toca **Normal** para volver.
Entra: lo que elige el negocio.
Sale: queda guardado. Repetirlo no cambia nada.
Si falla: si no se guarda, lo dice con su motivo y vuelve a lo que estaba. Con una sola respuesta libre, en Profundo no
contesta, y la tarjeta de las respuestas dice «Solo queda una normal».
Implicados: AGENT-F03, AGENT-F06

## Servicios: lo que entra y lo que sale

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las apps en las que puede trabajar, qué hace en cada una, si está encendida y si trabaja en ella | ver | F01, F02, F03 | `agent.assignment.list` |
| Lo que no hace nunca, por grupos y con su motivo | ver | F04 | `agent.prohibition.list` |
| Si el negocio tiene agente, cuántas respuestas al mes incluye su plan y, si no lo tiene, por qué | ver | F03 | `agent.plan.get` |
| Las respuestas usadas este mes, las que hay, cuándo vuelven y si no cabe otra | ver | F03 | `agent.usage.get` |
| Cuánto piensa cada respuesta | ver | F07 | `agent.settings.get` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Vuelve a poner el agente en una app encendida que le da trabajo | asignar | F01 | `agent.assignment.assign` |
| Quita el agente de una app | asignar | F02 | `agent.assignment.unassign` |
| Elige cuánto piensa cada respuesta | asignar | F07 | `agent.settings.update` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Agente asignado | Volver a ponerlo en una app de la que se había quitado | La app (`app`) | `agent.assignment.assigned` |
| Agente quitado | Quitarlo de una app en la que estaba | La app (`app`) | `agent.assignment.unassigned` |
| Cuánto piensa, cambiado | Elegir otro nivel | El nivel (`level`) | `agent.settings.updated` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver dónde trabaja el agente y qué no hace nunca | sí | sí | no | no | `agent.view` |
| Asignar el agente a una app o quitarlo, y elegir cuánto piensa | sí | sí | no | no | `agent.manage` |

## Para quien lo mantiene

- **La pantalla** es `frontend/pages/AgentPage.vue` (`/agent`), con una pieza por parte en `frontend/components/`. Es la
  única app con entrada propia en el menú lateral (`base/frontend/lib/sidebar.ts`), porque trabaja en las demás.
- **Una app da trabajo al agente** poniendo `agent_work` en su `apps.py`: una frase traducible con lo que hace en ella.
  No hay otra lista (`work.py`). La pone solo la app cuyos eventos hacen trabajar al agente.
- **Cada app que da trabajo al agente declara su lista de operaciones**: el agente no puede usar ninguna que no esté en la
  lista de su tarea y, sin lista, solo contesta. Lo prohibido se sigue negando aunque una lista lo lleve.
- **Dar una tarea al agente es llamar a `turn.run`** con un `Task` (`task.py`: la app, el idioma, el encargo, las
  operaciones que puede usar, lo que entrega junto a la respuesta y el actor de la cadena) y la
  conversación. Corre en un hilo del worker (`turn.after_commit`), sin transacción ni conexión mientras espera al modelo, y
  devuelve la respuesta o lanza `turn.Failed` con su código. Con `work`, la app hace ella misma las llamadas de cada vuelta
  y puede dejar una esperando el sí de una persona, como Automatizaciones (`apps/flow/services/assistant_steps.py`), o
  fijar para quién trabaja, como la Bandeja de WhatsApp (`apps/whatsapp_inbox/services/agent_turns.py`).
- **Tiene tres herramientas** (`tools.py`): `describe`, `read` y `write`, sobre las operaciones de la tarea,
  más `answer` (`answer.py`), con la que entrega la respuesta. Ninguna sabe nada de una app.
- **Los hilos**: sus tareas ocupan como mucho `AGENT_THREADS` (2) de los hilos del trabajo lento del worker, y nunca el
  último: los demás envíos siempre tienen uno (`base/outbound.py`, `Lane`).
- **La puerta de las operaciones es `acting.py`.** `run` ejecuta la que pide el modelo y dice lo que oye: el resultado como lo
  escriben las pantallas o el motivo del rechazo. `call` la ejecuta para el código. Las dos, en nombre de una app asignada,
  con la validación y los permisos de la ruta de la API. `context_for` da el contexto de **una** operación: otra puede estar prohibida y abrirse
  con el mismo permiso (la ficha de salud se lee con «ver clientes»), así que cada una pide el suyo. Códigos de rechazo:
  `agent.not_in_plan` (402), `agent.not_assigned` y `agent.prohibited` (403), `agent.operation_unknown` y `app_inactive`
  (404).
- **Los permisos** son los del paso de una automatización (`base/acting_alone.py`: el de la operación, las lecturas de su
  app y los de datos) y, además, las lecturas de las apps que la suya requiere: un pedido lee el cliente, sus productos y su
  IVA.
- **Lo prohibido se escribe a mano** en `prohibited.py`, por el nombre de la operación, sin mirar el riesgo que declara.
  Lo que crea, cambia, enseña o borra un secreto lo lee de la lista de la plataforma, `base/secret_operations.py`, la
  misma que aparta esas operaciones del chat del asistente. Una prueba falla si un nombre deja de existir, y otras si
  aparece una operación nueva sobre datos de salud, que cambia facturas o que toca un secreto y no está en la lista. Al
  añadir una operación que cobra o factura, se añade ahí; una que toca un secreto, en `base/secret_operations.py`.
- **La asignación es lo normal**: `Assignment` guarda lo que eligió el negocio para una app, y sin fila el agente está
  asignado (`is_assigned`). Una app nueva con `agent_work` le da trabajo desde el despliegue.
- **La firma** es `base.actors.AGENT`: ni una persona ni «la plataforma». Los historiales la dicen en el idioma de quien
  lee. En el outbox, el evento de una tarea con `cause` lleva el actor de la cadena que la empezó
  (`base/caused_by.py`): así Automatizaciones sigue sabiendo qué ejecución causó cada cosa y corta sus bucles.
- **Cuánto piensa** es `Settings.level` (sin fila, `normal`). `turn.run` lo lee al empezar una tarea y viaja en cada turno
  como `level`; erplora.com decide el esfuerzo del modelo y cobra 2 respuestas por una profunda. El Hub solo usa ese 2 para
  saber si cabe otra (`spent` de `agent.usage.get`).
- **El cupo** (`base/agent_plan.py`) sale de `plan.agent_replies_per_month` de la foto de erplora.com. El consumo lo cuenta erplora.com en cada turno (`gateway.py`, `/internal/agent/turn`) y lo dice en
  `/internal/agent/usage` (`agent.usage.get`). El negocio de ERPlora no tiene plan: tiene agente y su tope lo pone erplora.com.

## Lo que NO hace, a propósito

- No deja elegir tareas ni operaciones sueltas: solo a qué apps está asignado.
- No busca en la web ni conoce el cambio entre monedas: solo trabaja con las operaciones del Hub.
- No sabe por sí mismo que habla con un cliente: la app que le da la tarea limita lo que puede usar, con qué datos y qué
  oye (`apps/whatsapp_inbox/customer_rules.py`).
