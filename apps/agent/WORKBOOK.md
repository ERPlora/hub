# Workbook — Agente (app)
Prefijo: AGENT
Alcance MVP: restaurante y peluquería
Estado de la app: en construcción, fuera de la tienda. Se decide dónde trabaja y el servidor impide lo prohibido; todavía
no tiene pantalla ni atiende a nadie.

## Para qué sirve y para quién

El agente trabaja para el negocio cuando no hay nadie: contesta a los clientes por WhatsApp, reserva sus citas y sus
mesas y hace los pasos de las automatizaciones en los que hay que pensar. El propietario decide en qué apps trabaja, y lo
que hace queda apuntado a su nombre.

### En detalle

- **No es el asistente.** El asistente ayuda a la persona que tiene la app abierta; el agente trabaja solo. Cada uno
  tiene su propio cupo en el plan y ninguno gasta el del otro.
- **Hay un agente por negocio.** Se asigna a una app o se quita de ella, y nada más: donde está asignado puede hacerlo
  todo menos lo que la plataforma le prohíbe.
- **Trabaja en las apps que le dan trabajo**, hoy la Bandeja de WhatsApp y Automatizaciones. Las citas y las mesas las
  reserva desde ellas: no hace falta asignarlo a Citas ni a Reservas.
- **Hay cosas que no hace nunca**: cobrar, devolver, anular ventas o facturas, facturar, enviar nada a Hacienda, tocar
  claves o permisos, ver datos de salud ni sacar una copia del negocio. La lista es la misma para todos los negocios y
  dice el motivo de cada una.

### Quién la usa y qué hace cada uno

- El **propietario** y el **administrador** ven dónde trabaja el agente, lo asignan a una app y lo quitan.
- El **responsable** y el **empleado** no lo deciden.

## Antes de empezar

1. Hace falta un plan que incluya el agente: los de pago lo traen con un número de respuestas al mes; el gratuito, no.
2. Ten encendida la app en la que va a trabajar.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| AGENT-F01 | Asignar el agente a una app | hecho |
| AGENT-F02 | Quitar el agente de una app | hecho |
| AGENT-F03 | Saber dónde trabaja y cuántas respuestas incluye el plan | hecho |
| AGENT-F04 | Saber qué no hace nunca y por qué | hecho |
| AGENT-F05 | Actuar en nombre de una app | parcial |

### AGENT-F01 Asignar el agente a una app
Estado: hecho
Actor: propietario, administrador
Pantalla: ninguna (se hace por la API)
Pasos:
1. Mira las apps en las que puede trabajar: cada una dice qué hace el agente en ella y si está encendida.
2. Asígnalo a una que esté encendida: desde ese momento trabaja ahí.
Entra: las apps encendidas del negocio que dan trabajo al agente.
Sale: el agente queda asignado a esa app. Repetirlo no cambia nada.
Si falla: una app apagada dice que está apagada en este negocio; una app que no le da trabajo, «El agente no tiene
trabajo en esta app.».
Implicados: AGENT-F02, AGENT-F03

### AGENT-F02 Quitar el agente de una app
Estado: hecho
Actor: propietario, administrador
Pantalla: ninguna (se hace por la API)
Pasos:
1. Mira en qué apps trabaja.
2. Quítalo de una, también si esa app está apagada: desde ese momento no hace nada ahí.
Entra: la app de la que se quita.
Sale: el agente deja de estar asignado. Lo que ya hizo se conserva. Repetirlo no cambia nada.
Si falla: una app que no le da trabajo dice «El agente no tiene trabajo en esta app.».
Implicados: AGENT-F01, AGENT-F03

### AGENT-F03 Saber dónde trabaja y cuántas respuestas incluye el plan
Estado: hecho
Actor: propietario, administrador
Pantalla: ninguna (se lee por la API)
Pasos:
1. Mira las apps en las que puede trabajar y en cuáles está asignado.
2. Mira si el plan incluye el agente y cuántas respuestas trae al mes. Si no lo incluye, dice si es por el plan o porque
   el negocio es una demo.
Entra: las apps del negocio y su plan, tal como lo manda erplora.com.
Sale: nada cambia.
Si falla: quien no es propietario ni administrador no lo ve.
Implicados: AGENT-F01, AGENT-F02

### AGENT-F04 Saber qué no hace nunca y por qué
Estado: hecho
Actor: propietario, administrador
Pantalla: ninguna (se lee por la API)
Pasos:
1. Abre la lista de lo que el agente no hace nunca, en cuatro grupos: dinero, facturas y Hacienda, claves y permisos, y
   datos protegidos.
2. Lee el motivo de cada una.
Entra: la lista de la plataforma, la misma para todos los negocios.
Sale: nada cambia: el negocio no puede quitar ni añadir nada.
Si falla: quien no es propietario ni administrador no la ve.
Implicados: AGENT-F05

### AGENT-F05 Actuar en nombre de una app
Estado: parcial — el servidor ya comprueba lo que puede hacer y lo apunta a su nombre; falta quien decide qué hacer con
cada mensaje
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
Implicados: AGENT-F01, AGENT-F04

## Servicios: lo que entra y lo que sale

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las apps en las que puede trabajar, qué hace en cada una, si está encendida y si está asignado | ver | F01, F02, F03 | `agent.assignment.list` |
| Lo que no hace nunca, por grupos, con su motivo y las operaciones que abarca | ver | F04 | `agent.prohibition.list` |
| Si el negocio tiene agente, cuántas respuestas al mes incluye su plan y, si no lo tiene, por qué | ver | F03 | `agent.plan.get` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Asigna el agente a una app encendida que le da trabajo | asignar | F01 | `agent.assignment.assign` |
| Quita el agente de una app | asignar | F02 | `agent.assignment.remove` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Agente asignado | Asignarlo a una app en la que no estaba | La app (`app`) | `agent.assignment.assigned` |
| Agente quitado | Quitarlo de una app en la que estaba | La app (`app`) | `agent.assignment.removed` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver dónde trabaja el agente y qué no hace nunca | sí | sí | no | no | `agent.view` |
| Asignar el agente a una app o quitarlo | sí | sí | no | no | `agent.manage` |

## Para quien lo mantiene

- **Una app da trabajo al agente** poniendo `agent_work` en su `apps.py`: una frase traducible con lo que hace en ella.
  No hay otra lista (`work.py`). La pone solo la app cuyos eventos hacen trabajar al agente.
- **La puerta es `acting.py`.** `call` ejecuta una operación en nombre de una app asignada, con la validación y los
  permisos de la ruta de la API. `context_for` da el contexto de **una** operación: otra puede estar prohibida y abrirse
  con el mismo permiso (la ficha de salud se lee con «ver clientes»), así que cada una pide el suyo. Códigos de rechazo:
  `agent.not_in_plan` (402), `agent.not_assigned` y `agent.prohibited` (403), `agent.operation_unknown` y `app_inactive`
  (404).
- **Los permisos** son los del paso de una automatización (`base/acting_alone.py`): el de la operación, las lecturas de
  su app y los de datos.
- **Lo prohibido se escribe a mano** en `prohibited.py`, por el nombre de la operación, sin mirar el riesgo que declara.
  Una prueba falla si un nombre deja de existir, y otras si aparece una operación nueva sobre datos de salud o que cambia
  facturas y no está en la lista. Al añadir una operación que cobra, factura o toca secretos, se añade ahí.
- **La firma** es `base.actors.AGENT`: ni una persona ni «la plataforma». Los historiales la dicen en el idioma de quien
  lee.
- **El cupo** (`base/agent_plan.py`) sale de `plan.agent_replies_per_month` de la foto de erplora.com. El consumo lo
  cuenta erplora.com. El negocio de ERPlora no tiene plan: tiene agente y su cifra no llega al Hub.

## Lo que NO hace, a propósito

- No deja elegir tareas ni operaciones sueltas: solo a qué apps está asignado.
- No cuenta las respuestas gastadas.
