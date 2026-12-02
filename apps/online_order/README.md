# Pedidos online (`online_order`)

El cliente sentado a la mesa pide desde su móvil con el QR de la mesa, y el pedido llega a la cuenta de la mesa y a
cocina; el cobro sigue en el TPV.

- **Estado**: en construcción. Hoy, cada mesa tiene su código, se genera y se regenera en pantalla, por la API y con
  el asistente, la hoja de QR se imprime, el QR de cada mesa abre su carta en el móvil del cliente, el cliente envía su
  pedido, y el local lo acepta o lo rechaza, o entra solo en la cuenta abierta de la mesa (`ONLINE_ORDER-F01` a `F05`,
  hechos); faltan que el cliente vea si se aceptó, los ajustes y el origen del pedido en la cuenta.
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta
  «Para quien lo mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:qr-code-outline`, categoría `restaurant`, gratuita (`premium = False`), fuera de la tienda (`listed = False`) hasta que el cliente pueda pedir: un QR impreso no puede abrir una página que aún no existe |
| Verticales | ninguna: no viene en ninguna plantilla; el negocio la enciende cuando quiere que sus clientes pidan solos |
| `requires` | `table`, `inventory` y `sale`; lee las mesas con `table.table.list` y `table.table.get` y abre la cuenta de una mesa con `table.session.open`, lee la carta con las lecturas de Inventario y, si están encendidas, de Suplementos y Menús, y pone el pedido en la cuenta con `sale.order.add_line`, `sale.order.add_combo_line` y `sale.order.fire` |
| Permisos | `online_order.view_qr_code` y `online_order.change_qr_code` (propietario, administrador y responsable); `online_order.view_order` y `online_order.change_order` (también el empleado); `online_order.public`, el de la página de la mesa, que la puerta pública da a quien la abre sin sesión |
| Pantallas | **Códigos QR** (`/online_order/qr-codes`, `frontend/pages/QrCodesPage.vue`): la lista, la hoja que se imprime (`frontend/components/QrSheet.vue`, con el QR dibujado en el navegador) y generar o regenerar por mesa. **Pedidos** (`/online_order/orders`, `frontend/pages/OrdersPage.vue`): los pedidos que esperan, con aceptar y rechazar, y su aviso en el centro de avisos (`bell` de `apps.py`). **Página de la mesa** (`/p/<negocio>/order/<código>`, `frontend/pages/TableMenuPage.vue` y `frontend/components/TableMenu.vue`), sin sesión: la carta con la mesa y su zona, y el pedido que se arma en ella (`DishSheet.vue`, `ChoicePicker.vue` y `BasketSheet.vue`) y se envía |
| Operaciones | 7 consultas (`queries.py`: `qr_code.list` y `order.list`, con `ai=` y abiertas a las claves de API; `order.count_pending`, la del centro de avisos, abierta a las claves de API y sin `ai=`; `order.get`, con la que la tarjeta del asistente nombra un pedido, sin `ai=` ni ruta; `public.menu`, `public.options` y `public.orders`, las de la página de la mesa, solo por la puerta pública y sin `ai=`) y 4 acciones (`services.py`: `qr_code.regenerate`, `risk = "high"`, con `ai=` y abierta a las claves de API; `order.accept` y `order.reject`, con `ai=` y abiertas a las claves de API; `public.send`, el pedido que envía la página de la mesa, solo por la puerta pública y sin `ai=`); 6 rutas en `/api/online_order/qr_codes…` y `/api/online_order/orders…` |
| Eventos | 4 (`events.py`): `online_order.qr_code.regenerated`, con el id de la mesa y nunca el código; `online_order.order.sent` y `online_order.order.rejected`, con el pedido, la mesa y su total, y `online_order.order.accepted`, además con la cuenta de Ventas; no escucha a nadie |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial` (los códigos de las mesas), `0002_order` (los pedidos y sus líneas) y `0003_order_decision` (quién decidió un pedido y cuándo) |
| Admin | Django admin de solo lectura sobre los códigos en `hubs.erplora.com`: un código solo cambia regenerándolo |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/online_order
```
