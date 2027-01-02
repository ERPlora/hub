# Agente (`agent`)

El agente trabaja para el negocio cuando no hay nadie. Tiene su pantalla (a qué apps está asignado, cuántas respuestas lleva
este mes, cuánto piensa y lo que no hace nunca), su identidad y su motor: hace los pasos «Pedírselo al agente» de Automatizaciones.

- **Estado**: en construcción (`AGENT-F01` a `F07`, hechos; faltan el chat de la web y el correo).
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `lucide:bot`, categoría `organization`, gratuita (`premium = False`), en la tienda |
| Verticales | ninguna |
| `requires` | ninguno: las apps que dan trabajo al agente lo dicen con `agent_work` en su `apps.py` |
| Permisos | `agent.view` y `agent.manage`, del propietario y el administrador |
| Modelos | `Assignment`: lo que el negocio eligió para una app; sin fila, el agente trabaja en ella. `Settings`: cuánto piensa (una fila) |
| Pantallas | una, `/agent` (`AgentPage.vue`), con entrada en el menú lateral |
| Operaciones | 5 consultas y 3 acciones; 8 rutas en `/api/agent/…` |
| Operaciones que puede usar | cada app que da trabajo al agente declara su lista de operaciones en la tarea; sin lista, el agente solo contesta |
| Motor | `turn.py` (la tarea), `tools.py` (sus herramientas), `acting.py` (la puerta de las operaciones), `answer.py`, `instructions.py` y `gateway.py` (erplora.com); como mucho `AGENT_THREADS` hilos del worker |
| Eventos | 3 (`events.py`): `agent.assignment.assigned`, `agent.assignment.unassigned` y `agent.settings.updated` |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial`, `0002_unassigned_is_what_is_kept` y `0003_settings` |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/agent
```
