# Gastos (`expense`)

Las facturas y los tiques que el negocio recibe, su lectura con el asistente, que la persona revisa y confirma, y el
balance de ingresos y gastos.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Estado**: el servidor está hecho; faltan las pantallas, y la app queda fuera de la tienda (`listed = False`) hasta
  que lleguen.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:file-tray-outline`, categoría `sales`, gratuita (`premium = False`), fuera de la tienda (`listed = False`) |
| Necesita | `invoice` |
| Operaciones | 9 consultas (`queries/`) y 10 acciones (`services/`), todas con `ai=`; 15 rutas en `/api/expense/…` (sin ruta: `expense.reading.start`, `record`, `resume_due` y `next_resume`, que son del sistema) |
| Tarea programada | `resume_readings`, cada minuto solo mientras hay una lectura a medias |
| Carpeta en Archivos | `files_folder`, de solo lectura, con `expense.folder.list` |
