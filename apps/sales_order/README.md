# Pedidos de venta (`sales_order`)

El pedido que el comercial toma a un cliente, por cajas y al precio de su tarifa, que se entrega y se factura después o
en el momento. La factura la emite Facturación y el stock lo baja Inventario al entregar.

- **Estado**: completa y en la tienda (`SALES_ORDER-F01` a `F14`, hechos); viene en la plantilla «Distribución».
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta
  «Para quien lo mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:document-text-outline`, categoría `sales`, gratuita (`premium = False`), en la tienda y con su ayuda (`help`) |
| Verticales | `distribution` |
| `requires` | `customer`, `inventory`, `pricing` e `invoice` (Impuestos llega con ellas); lee los clientes con `customer.customer.list` y `customer.customer.detail`, los productos con `inventory.product.list`, `inventory.product.get` e `inventory.category.list`, el precio con `pricing.price.resolve`, el IVA con `tax.rate.calculate`, lo que debe cada cliente con `invoice.invoice.owed`, y emite la factura con `invoice.invoice.create` e `invoice.invoice.mark_paid` |
| Permisos | `sales_order.view` y `sales_order.manage`, de todos los papeles |
| Pantallas | **Nuevo pedido** (`/sales_order/new`, `frontend/pages/NewOrderPage.vue`): elegir el cliente, tomar el pedido y entregarlo y facturarlo; con `?change=<id>` cambia uno pendiente y con `?repeat=<id>` repite uno. **Pedidos** (`/sales_order/orders`, `frontend/pages/OrderListPage.vue`): la lista con su estado, ver, entregar y facturar, repetir, cambiar y cancelar |
| Operaciones | 7 consultas (`queries/`: `order.get`, herramienta del asistente; `order.list`, `order.customers`, `order.usual`, `order.catalog` y `order.prices`, lecturas de la pantalla con `ai=INTERNAL`; `order.find`, lo que comprueba el asistente antes de la tarjeta de entregar y facturar, con `ai=INTERNAL`) y 6 acciones (`services/`: `order.create`, `order.cancel` y `order.deliver`, herramientas del asistente; `order.update`, que cambia las líneas enteras desde la pantalla, con `ai=INTERNAL`; `order.reassign` y `order.forget_customer`, las reacciones a las fichas unidas y a los datos borrados de Clientes, solo del sistema); 10 rutas en `/api/sales_order/…` |
| Eventos | 4 (`events.py`): `sales_order.order.created`, `.updated`, `.cancelled` y `.delivered` (con las líneas entregadas, que escucha Inventario); escucha `customer.customer.merged` y `customer.customer.erased` de Clientes |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial` (los pedidos, sus líneas y el contador de números por año) |
| Admin | Django admin de solo lectura sobre los pedidos y sus líneas en `hubs.erplora.com` |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/sales_order
```
