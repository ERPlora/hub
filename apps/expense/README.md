# Gastos (`expense`)

Las facturas y los tiques que el negocio recibe, su lectura con el asistente, que la persona revisa y confirma, y el
balance de ingresos y gastos.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Pantallas**: las pestañas de su menú, Panel (el informe de la app, con el balance), Gastos y Proveedores, y la
  revisión de un gasto, que se abre desde la lista.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:file-tray-outline`, categoría `sales`, gratuita (`premium = False`), en la tienda (`listed = True`) |
| Necesita | `invoice` |
| Operaciones | 11 consultas (`queries/`) y 20 acciones (`services/`), todas con `ai=`; 24 rutas en `/api/expense/…` (sin ruta: `expense.reading.start`, `record`, `resume_due`, `next_resume`, `expense.charge.match`, `expense.statement.read_start` y `expense.statement.record`, que son del sistema) |
| Tarea programada | `resume_readings`, cada minuto solo mientras hay una lectura a medias |
| Carpeta en Archivos | `files_folder`, de solo lectura, con `expense.folder.list` |
