# Informes (`reports`)

Un cuaderno de bloques donde el negocio pide con sus palabras cifras y gráficos de sus datos. El asistente escribe el
Python de cada bloque y lo ejecuta una función de AWS Lambda aislada, nunca el servidor del Hub; los datos los lee el
Hub con las listas de cada app y los permisos de quien pide.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien
  lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **No necesita** ninguna app: lee las ventas, los productos, los clientes, las facturas y la caja con sus operaciones
  de lista, por su nombre, solo si su app está encendida.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:bar-chart-outline`, categoría `organization`, gratuita (`premium = False`), listada (`listed = True`) |
| `requires` | ninguno |
| Permisos | `reports.view` y `reports.manage` (propietario, administrador y responsable) |
| Pantallas | `/reports/reports` y `/reports/reports/:id`; navegación con `reports.view` |
| Operaciones | 4 consultas (`queries.py`: `report.list`, `report.detail`, `source.list`, `tool.list`) y 13 acciones (`services/`: `report.create`, `save`, `rename`, `set_period`, `duplicate`, `delete`; `block.run`, `recalculate`, `record`, `set_chart`, `duplicate`, `move`, `delete`); 16 rutas en `/api/reports/…` (`block.record` no tiene ruta) |
| Frontend | Ionic Vue, `useLive` solo para la lista; el detalle se lee una vez y sus bloques se recalculan al abrir; `useAssistantPageTools` contesta `run_block` |
| Eventos | 7 (`events.py`); no reacciona a ningún aviso |
| La función | `REPORTS_RUNNER_FUNCTION` (vacía: no hay función y el bloque falla con «Reintentar»), invocada con `TenantId` = el id del negocio (`runner.py`) |
| Migraciones | `0001_initial` |
| Admin | de solo lectura |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/reports
pnpm test apps/reports/frontend
pnpm e2e reports-notebook.spec.ts
```

`tests/test_runs.py` escribe de verdad (el cálculo lee y guarda en hilos aparte) y sustituye la función; `tests/test_runner.py`
prueba el cliente de AWS con el `Stubber` de botocore.
