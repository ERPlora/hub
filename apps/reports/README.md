# Informes (`reports`)

Un cuaderno de bloques donde el negocio pide con sus palabras cifras y gráficos de sus datos. El Hub pide al asistente
el código de cada bloque en el servidor (nunca llega a la pantalla) y lo ejecuta una función de AWS Lambda aislada,
nunca el servidor del Hub; los datos los lee el Hub con las listas de cada app y los permisos de quien pide.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien
  lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **No necesita** ninguna app: lee las ventas, las líneas de venta, los productos, los clientes, las facturas y la caja
  con sus operaciones de lista, por su nombre, solo si su app está encendida.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:bar-chart-outline`, categoría `organization`, gratuita (`premium = False`), listada (`listed = True`) |
| `requires` | ninguno |
| Permisos | `reports.view` y `reports.manage` (propietario, administrador y responsable) |
| Pantallas | `/reports/reports` y `/reports/reports/:id`; navegación con `reports.view` |
| Operaciones | 10 consultas (`queries.py`: `report.list`, `report.detail`, `report.find` y `block.find` (los nombres que dice la tarjeta del asistente, sin ruta), `source.list`, `tool.list`, `block.pinned`; las exportaciones `report.pdf`, `report.excel` y `block.csv`, que escriben `pdf.py`, `excel.py` y `csv_file.py` con `exporting.py`; el código de un bloque lo escribe `writer.py`) y 15 acciones (`services/`: `report.create`, `save`, `rename`, `set_period`, `duplicate`, `delete`; `block.run`, `recalculate`, `record`, `set_chart`, `pin`, `unpin`, `duplicate`, `move`, `delete`); 22 rutas en `/api/reports/…` (`block.record` no tiene ruta); el asistente las usa todas menos las del cuaderno (`block.run`, `block.recalculate`, `block.set_chart`, `tool.list` y `source.list`) |
| Frontend | Ionic Vue, `useLiveList` (la lista viva común, de `@erplora/ui/components`) solo para la lista; el detalle se lee una vez y sus bloques se recalculan al abrir; `useAssistantPageTools` contesta `run_block` |
| Panel de Inicio | un panel por bloque puesto en Inicio: el panel `block` (`BlockPanel.vue`) con `widget_rows = {"block": "reports.block.pinned"}`, que `base/home/widgets.py` convierte en un panel por fila; se recalcula con `reports.block.recalculate` al abrir Inicio |
| Eventos | 7 (`events.py`); no reacciona a ningún aviso |
| La función | `REPORTS_RUNNER_FUNCTION` (vacía: no hay función y el bloque falla con «Reintentar»), invocada con `TenantId` = el id del negocio (`runner.py`) |
| Cifras | una cifra en porcentaje (`format="percent"`) vale 21 para el 21 %, como los porcentajes del resto del Hub: así la escriben el PDF y el Excel |
| Migraciones | `0001_initial`, `0002_block_pinned` |
| Admin | de solo lectura |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/reports
pnpm test apps/reports/frontend
pnpm e2e reports-notebook.spec.ts reports-states.spec.ts reports-home.spec.ts reports-analyze.spec.ts reports-polish.spec.ts
```

`tests/test_runs.py` escribe de verdad (el cálculo lee y guarda en hilos aparte) y sustituye la función; `tests/test_runner.py`
prueba el cliente de AWS con el `Stubber` de botocore.
