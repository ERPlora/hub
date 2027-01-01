# Reservas (`reservation`)

El **libro de reservas del restaurante o del bar**: franjas horarias con su máximo de reservas y, si se quiere,
de comensales, dentro del horario del negocio; días u horas bloqueados; cada reserva con su cliente, su mesa y su
origen, de Pendiente a Completada; y una lista de espera para quien no cabe. Confirmar aparta la mesa en Mesas y
sentar abre su cuenta en Ventas. Las reservas que el cliente hace o cambia por WhatsApp entran con sus reglas.

- **Estado**: completa (2026-11-05): los 23 flujos `RESERVATION-F01` … `F23` están `hecho`. RESERVATION-F17 y
  F18 (reservar, cambiar y anular por WhatsApp) se cerraron al cerrar la app: la conversación es la respuesta
  «Reservar mesa» de la Bandeja de WhatsApp. RESERVATION-F13 (liberar solas las pendientes) volvió a `hecho` con
  hub#551: el worker libera en cada negocio y en su ámbito, y su pantalla de Reservas lo ve al momento.
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta
  «Para quien lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Peticiones a `@erplora/ui` y a Mesas** que siguen abiertas: [`UI-REQUESTS.md`](UI-REQUESTS.md).

## Qué hace hoy

- **Disponibilidad** (F01–F05): franjas por día de la semana sin solapes, con máximo de reservas y de comensales;
  bloquear un día entero o unas horas; las reglas del libro (comensales, antelación, días máximos, duración,
  teléfono y correo obligatorios, minutos para liberar); confirmar solas las reservas nuevas; y la ocupación de un
  día, con «Lleno» y «Fuera de horario».
- **Reservas** (F06–F12, F20, F23): tomarla a mano con la puerta en la transacción (horario del negocio, franja,
  bloqueo, mesa libre; el personal puede llenar una franja llena a sabiendas), confirmar (retiene la mesa),
  modificar, cancelar con motivo, no presentado, sentar (sienta la mesa y abre su cuenta), completar, borrar y
  elegir una mesa libre a esa hora.
- **Lista de espera** (F14–F16): apuntar, marcar contactado, quitar y convertir en reserva con un toque.
- **WhatsApp** (F17–F19): la reserva que pide el cliente, su cambio y su anulación, con sus reglas y solo sobre su
  propia reserva, tras el «Aprobar» del dueño en Automatizaciones; y el aviso por WhatsApp cuando se confirma.
- **Con Clientes** (F21, F22): unir dos fichas mueve sus reservas; borrar los datos de una ficha los borra de sus
  reservas y entradas, y de los avisos que dejaron.
- **Liberar las pendientes** (F13): la tarea del worker las cancela en el primer cuarto de hora desde que acaba su
  margen, solo en los negocios con alguna pendiente, y la pantalla de Reservas que ese negocio tiene abierta lo ve al
  momento.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:calendar-outline`, categoría `restaurant`, gratuita (`premium = False`) |
| Verticales | `restaurant` |
| `requires` | `["table", "customer", "schedule"]` (Mesas trae Ventas) |
| Usa de otras apps | la retención y la sesión de mesa de Mesas, y su búsqueda de una mesa por su número y su zona (`find_table`, `found_table`); la ficha de Clientes (buscar o crear por teléfono; la dicha con palabras, con `said_customer`), el horario de Horarios |
| Quién la usa | la Bandeja de WhatsApp (receta `reservation_from_whatsapp`, «Reservar mesa», y `reservation_confirmed`), Automatizaciones, Mesas (lo que retiene y suelta), el asistente |
| Pantallas | `/reservation/reservations`, `/reservation/waitlist`, `/reservation/availability` y `/reservation/settings` |
| Operaciones | 22 consultas (`queries/`) y 21 acciones (`services/`), todas con `ai=`; 29 rutas en `/api/reservation/…` (sin ruta: las tres de `queries/checks.py`, `reservation.reservation.check`, `reservation.reservation.check_change` y `reservation.waitlist.check_convert`, que comprueban antes de la tarjeta del asistente si el libro acepta la reserva, el cambio o la conversión, con las mismas reglas que la acción (`queries/judging.py`), y la primera, además, para quién es; las siete de `queries/said.py`, que buscan la reserva, la entrada de la lista de espera, la mesa y la ficha del cliente que una acción toma por las palabras dichas, para la tarjeta del asistente y su comprobación, cada una con el permiso de las acciones que comprueba; y `reservation.reservation.next_release`, solo del sistema, que dice cuándo tiene trabajo la liberación de las pendientes) |
| Eventos | 16 (`events.py`): `reservation.reservation.{created,updated,status_changed,deleted,unconfirmed_released}`, `reservation.waitlist.{created,updated,deleted,converted}`, `reservation.time_slot.{created,deleted}`, `reservation.blocked_date.{created,deleted}`, `reservation.settings.updated` y `reservation.customer.{reassigned,erased}`; reacciona a `customer.customer.merged`, `customer.customer.erased` y `table.session.opened` |
| Tarea programada | `release_unconfirmed_reservations` (`*/15 * * * *`, `collapse`), por demanda (`pending`: `reservation.reservation.next_release`), en cada negocio y con su ámbito (`base.hub_visits`) |
| Migraciones | `0001_initial` y `0002_guest_phone_e164` |
| Admin | Django admin en `hubs.erplora.com`, CRUD completo para soporte; ids y fechas, solo lectura; lo que guarda no pasa por las operaciones ni deja aviso |

Las decisiones de diseño (la puerta en la transacción, las reglas del cliente que reserva solo, una mesa por hora,
quién juzga un cambio…) están en «Para quien lo mantiene» del WORKBOOK; las de la migración, en la ronda de cierre
de Reservas de `PLAN-HUB.md` (raíz de erplora-next).

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/reservation
pnpm test apps/reservation
CI=1 pnpm e2e tests/e2e/reservation-book   # reservation-book.spec.ts y reservation-book.settings.spec.ts
CI=1 pnpm e2e tests/e2e/reservation-whatsapp.spec.ts   # pila con SaaS, proveedor del asistente y Graph de Meta (tests/e2e/README.md)
```

- `test_integration_table.py`, `test_integration_customer.py`, `test_integration_schedule.py` y
  `test_integration_assistant.py` van contra las apps reales; `test_relay.py` y `test_scheduled_release.py`, por el
  tick real del relay y del scheduler; `test_scheduled_release_per_hub.py`, por el recorrido real del worker sobre
  dos negocios con su BD (el aviso de la liberación llega a su negocio y no al otro); `test_concurrency.py`, con
  hilos (el último sitio de una franja).
- La parte de WhatsApp la prueban además `apps/whatsapp_inbox/tests/test_recipes.py`,
  `test_relay_auto_replies.py` y `test_relay_notify.py`, y las e2e `fix-whatsapp-inbox-recipes-assistant.spec.ts`,
  `fix-whatsapp-inbox-table-cancel.spec.ts` y `flow-send-message.spec.ts`.

## Qué queda fuera

- Ya no están fuera: hub#547 (una traducción «fuzzy» salía en inglés sin que su test la viera) se cerró el
  2026-11-04 y hub#548 (dos textos con las palabras de otra app), el 2026-11-05.
- Lo que no hace a propósito (depósitos, recordatorios, plano, calendarios externos…) y lo que espera a otras apps
  (asignación automática, mesas unidas, cola de la puerta con SMS): «Lo que NO hace, a propósito» y «Lo que queda
  fuera» del WORKBOOK.
- Las peticiones de [`UI-REQUESTS.md`](UI-REQUESTS.md).
