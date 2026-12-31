# Agente (`agent`)

El agente trabaja para el negocio cuando no hay nadie. Hoy existe su base: a qué apps está asignado, con qué identidad
llama a las operaciones, lo que el servidor no le deja hacer nunca y la pantalla donde se decide y se ve. No tiene
todavía motor.

- **Estado**: en construcción (`AGENT-F01` a `F04`, hechos; `F05`, parcial).
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `lucide:bot`, categoría `organization`, gratuita (`premium = False`), en la tienda |
| Verticales | ninguna |
| `requires` | ninguno: las apps que dan trabajo al agente lo dicen con `agent_work` en su `apps.py` |
| Permisos | `agent.view` y `agent.manage`, del propietario y el administrador |
| Modelos | `Assignment`: una fila por app asignada |
| Pantallas | una, `/agent` (`AgentPage.vue`), con entrada en el menú lateral |
| Operaciones | 3 consultas y 2 acciones; 5 rutas en `/api/agent/…` |
| Eventos | 2 (`events.py`): `agent.assignment.assigned` y `agent.assignment.unassigned` |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial` |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/agent
```
