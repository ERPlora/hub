# Pedidos online (`online_order`)

El cliente pide desde su móvil: en la mesa, con el QR de la mesa, o desde la dirección del negocio, para recoger o a
domicilio. El pedido llega a una cuenta de Ventas y a cocina; el cobro sigue en el TPV.

- **Estado**: completa y en la tienda (`ONLINE_ORDER-F01` a `F17`, hechos): pedir desde la mesa (`F01` a `F08`), encargar
  para recoger (`F09` a `F12`) y encargar a domicilio (`F13` a `F17`).
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta
  «Para quien lo mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:qr-code-outline`, categoría `restaurant`, gratuita (`premium = False`), en la tienda y con su ayuda (`help`) |
| Verticales | ninguna: no viene en ninguna plantilla; el negocio la enciende cuando quiere que sus clientes pidan solos |
| `requires` | `table`, `customer`, `inventory`, `sale` y `schedule`; lee las mesas con `table.table.list` y `table.table.get` y abre la cuenta de una mesa con `table.session.open`, lee la carta con las lecturas de Inventario y, si están encendidas, de Suplementos y Menús, pone el pedido en la cuenta con `sale.order.add_line`, `sale.order.add_combo_line` y `sale.order.fire`, abre la cuenta para llevar de un encargo con `sale.order.open` y le pone su cliente con `customer.order.link`, y pregunta a Horarios si el negocio está abierto (`schedule.business.is_open`) y si su semana está confirmada (`schedule.week.get`) |
| Permisos | `online_order.view_qr_code` y `online_order.change_qr_code` (propietario, administrador y responsable); `online_order.view_order` y `online_order.change_order` (también el empleado); `online_order.manage_settings` (propietario y administrador); `online_order.public`, el de la página de la mesa, que la puerta pública da a quien la abre sin sesión |
| Pantallas | **Códigos QR** (`/online_order/qr-codes`, `frontend/pages/QrCodesPage.vue`): la lista, la hoja que se imprime (`QrSheet.vue` de la plataforma, en `base/frontend/components/`, con el QR dibujado en el navegador), el PDF de las tarjetas que hace el servidor (`queries/qr_cards.py`, con la plantilla `templates/online_order/qr_cards.html` y su hoja `qr_cards.css`, impreso con `live.pdf`) para las mesas que deja la lista, y generar o regenerar por mesa. **Pedidos** (`/online_order/orders`, `frontend/pages/OrdersPage.vue`): los pedidos que esperan, con aceptar y rechazar, y su aviso en el centro de avisos (`bell` de `apps.py`). **Ajustes** (`/online_order/settings`, `frontend/pages/SettingsPage.vue`): aceptar los pedidos automáticamente y pedir solo dentro del horario. **Página de la mesa** (`/p/<negocio>/order/<código>`, `frontend/pages/TableMenuPage.vue` y `frontend/components/TableMenu.vue`), sin sesión: la carta con la mesa y su zona, y el pedido que se arma en ella (`DishSheet.vue`, `ChoicePicker.vue` y `BasketSheet.vue`) y se envía |
| Operaciones | 15 consultas (`queries/`: `qr_code.list`, `order.list`, `settings.get` y `delivery_zone.list`, con `ai=` y abiertas a las claves de API; `qr_code.pdf`, el PDF A4 con las tarjetas de los QR de las mesas, con `ai=` y abierta a las claves de API; `order.count_pending`, la del centro de avisos, abierta a las claves de API y sin `ai=`; `order.get` y `delivery_zone.get`, con las que la tarjeta del asistente nombra un pedido o una zona, sin `ai=` ni ruta; `order.waiting_tables`, las mesas con un pedido que espera, que Mesas lee por su nombre para pintarlas Ocupadas, sin `ai=` ni ruta; `qr_code.table`, la mesa dicha con palabras tal como la encuentra la regeneración de su QR, con la que la tarjeta del asistente la nombra y la regeneración la comprueba antes de la tarjeta, sin `ai=` ni ruta; `public.menu`, `public.options` y `public.orders`, las de la página de la mesa, y `public.check` y `public.payment`, lo que queda por pagar de su cuenta y cómo va el pago con tarjeta que empezó un móvil (con Redsys encendida), solo por la puerta pública y sin `ai=`) y 12 acciones (`services/`: `qr_code.regenerate`, `risk = "high"`, con `ai=` y abierta a las claves de API; `order.accept`, `order.reject`, `settings.update` y `delivery_zone.create`, `.update` y `.delete`, con `ai=` y abiertas a las claves de API; `public.send`, el pedido que envía la página de la mesa, `public.cancel`, que lo cancela mientras nadie lo ha decidido, y `public.pay`, que empieza el pago con tarjeta de su cuenta por Redsys, solo por la puerta pública y sin `ai=`; `customer.reassign` y `customer.erase`, las reacciones a las fichas unidas y a los datos borrados de Clientes, solo del sistema y sin `ai=`); 13 rutas en `/api/online_order/qr_codes…`, `/api/online_order/orders…`, `/api/online_order/settings` y `/api/online_order/delivery_zones…` |
| Eventos | 11 (`events.py`): `online_order.qr_code.regenerated`, con el id de la mesa y nunca el código; `online_order.order.sent`, `online_order.order.rejected` y `online_order.order.cancelled` (lo cancela el cliente), con el pedido, la mesa y su total, y `online_order.order.accepted`, además con la cuenta de Ventas; `online_order.settings.updated`, con los ajustes que cambiaron; `online_order.customer.reassigned`, con la ficha que queda y la unida; `online_order.customer.erased`, con la ficha; `online_order.delivery_zone.created`, `.updated` y `.deleted`, con el id de la zona; escucha `customer.customer.merged` y `customer.customer.erased` de Clientes |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial` (los códigos de las mesas), `0002_order` (los pedidos y sus líneas) `0003_order_decision` (quién decidió un pedido y cuándo), `0004_settings` (los ajustes), `0005_order_pickup` (los encargos para recoger), `0006_settings_pickup_orders` (el interruptor de recoger), `0007_delivery_zones` (las zonas de reparto y el interruptor de domicilio) y `0008_order_delivery` (los encargos a domicilio) |
| Admin | Django admin de solo lectura sobre los códigos en `hubs.erplora.com`: un código solo cambia regenerándolo |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/online_order
```
