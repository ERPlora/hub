# Redsys (`redsys`)

El cliente sentado a la mesa paga su cuenta con la tarjeta desde su móvil, con el TPV virtual del banco del negocio, y
pasa por caja a recoger su tique.

- **Estado**: en construcción, fuera de la tienda y de las plantillas. Hoy existen la app con sus permisos, sus modelos
  con su migración, su admin, las operaciones de los ajustes, las de la página de la mesa (ofrecer, empezar y seguir un
  pago), el aviso firmado de Redsys, que cobra la cuenta o deja el pago por devolver, las del personal sobre los pagos
  online (la lista, el detalle, el tique y dar por pagado o por no pagado) y la pantalla de Ajustes; ningún flujo está
  hecho (`REDSYS-F01` a `F11`).
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:card-outline`, categoría `sales`, gratuita (`premium = False`), fuera de la tienda (`listed = False`) hasta que un cliente pueda pagar |
| Verticales | ninguna: no viene en ninguna plantilla; la enciende el negocio que ya tiene un TPV virtual de su banco |
| `requires` | `sale` |
| Permisos | `redsys.view_payment` (también el empleado), `redsys.change_payment` (propietario, administrador y responsable) y `redsys.manage_settings` (propietario y administrador); `redsys.pay` y `redsys.notify`, que ningún rol nombra: el primero lo añade Pedidos online al visitante de la página de la mesa y el segundo llega con el aviso firmado de Redsys |
| Modelos | `Settings` (una fila como mucho; la clave, sellada), `Payment` (un intento de pago, con su número de pedido único), `Refund` (dinero por devolver; una devolución de Ventas, una sola vez) y `OrderCounter` (el último número de pedido, una fila como mucho). Lo de Ventas se guarda por su id, sin claves ajenas |
| Pantallas | Ajustes (`/redsys/settings`), solo para quien cambia los ajustes |
| Operaciones | 7 consultas (`queries/`) y 7 acciones (`services/`), todas con `ai=`; 3 rutas en `/api/redsys/…`, las de los ajustes. `redsys.settings.set_key`, la clave secreta, no es herramienta del asistente ni se abre a las API keys. `redsys.payment.offer`, `redsys.payment.start` y `redsys.payment.status`, las de la página de la mesa, son internas: sin ruta y fuera del asistente; `redsys.payment.notify`, el aviso firmado de Redsys, también, y entra por la puerta de avisos firmados (`POST /p/<negocio>/notify/redsys.payment.notify`, por `public_notifications`). Las del personal, aún sin ruta: `redsys.payment.list` y `redsys.payment.print_receipt` son herramientas del asistente, y `redsys.payment.mark_paid` y `redsys.payment.mark_not_paid`, de riesgo alto, cuya tarjeta nombra la cuenta, el importe y el pedido y que ninguna automatización hace; `redsys.payment.get`, `redsys.payment.receipt` (el documento que imprime el dispositivo) y `redsys.payment.count_to_print` (el contador del centro de avisos) son internas |
| Eventos | `redsys.settings.updated`, con los campos que cambiaron; `redsys.payment.started`, `redsys.payment.paid`, `redsys.payment.declined`, `redsys.payment.receipt_printed` y `redsys.refund.requested` |
| En vivo | `redsys.settings.get` |
| Entorno | `REDSYS_CREDENTIALS_KEY`, la clave Fernet con la que se sella la clave secreta (`signing_key.py`); sin ella, guardarla se rechaza |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial` (los cuatro modelos) |
| Admin | Django admin de solo lectura sobre los ajustes, sin la clave, los pagos y las devoluciones en `hubs.erplora.com` |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/redsys
```
