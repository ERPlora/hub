# Gastos (`expense`)

Las facturas y los tiques que el negocio recibe, su lectura con el asistente, que la persona revisa y confirma, y el
balance de ingresos y gastos.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Pantallas**: las pestañas de su menú, Gastos (la lista, donde se abre la app), Proveedores, Extractos, Panel (el
  informe de la app, con el balance) y Ajustes (el envío a la gestoría y los avisos de pago), y la revisión de un
  gasto, que se abre desde la lista.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:file-tray-outline`, categoría `sales`, gratuita (`premium = False`), en la tienda (`listed = True`) |
| Necesita | `invoice` |
| Operaciones | 23 consultas (`queries/`) y 25 acciones (`services/`); las que tienen pantalla son herramientas del asistente; 30 rutas en `/api/expense/…` (sin ruta: `expense.reading.start`, `record`, `resume_due` y `next_resume`, `expense.charge.match`, `expense.statement.read_start` y `expense.statement.record`, los envíos a la gestoría `expense.period_email.*`, que son del sistema, `expense.charge.get`, `expense.charge.link_check`, `expense.statement.get` y `expense.reading.retry_check`, que leen las tarjetas del asistente, `expense.expense.count_due`, que lee la campana, `expense.expense.totals`, lo que suma la lista de Gastos, que lee en vivo la franja de cifras de esa lista, y `expense.expense.statuses`, en qué punto de la lectura están los ficheros que la lista acaba de subir, que sigue en vivo mientras se leen) |
| Tareas programadas | `resume_readings`, cada minuto solo mientras hay una lectura a medias, de un gasto o de un extracto; `send_period_emails`, cada 5 minutos solo cuando toca mandar a la gestoría el listado de un periodo o recoger un envío a medias |
| Campana | `payments_due`, los gastos por pagar que vencen en el plazo del aviso o ya vencieron |
| Carpeta en Archivos | `files_folder`, de solo lectura, con `expense.folder.list` |
