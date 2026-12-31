# Agente (`agent`)

El agente trabaja para el negocio cuando no hay nadie. Tiene su pantalla (a qué apps está asignado, cuántas respuestas lleva
este mes y lo que no hace nunca), su identidad y su motor: hace los pasos «Pedírselo al agente» de Automatizaciones.

- **Estado**: en construcción (`AGENT-F01` a `F06`, hechos; las respuestas de WhatsApp todavía pasan por Automatizaciones).
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `lucide:bot`, categoría `organization`, gratuita (`premium = False`), en la tienda |
| Verticales | ninguna |
| `requires` | ninguno: las apps que dan trabajo al agente lo dicen con `agent_work` en su `apps.py` |
| Permisos | `agent.view` y `agent.manage`, del propietario y el administrador |
| Modelos | `Assignment`: lo que el negocio eligió para una app; sin fila, el agente trabaja en ella |
| Pantallas | una, `/agent` (`AgentPage.vue`), con entrada en el menú lateral |
| Operaciones | 4 consultas y 2 acciones; 6 rutas en `/api/agent/…` |
| Motor | `turn.py` (la tarea), `tools.py` (sus herramientas), `acting.py` (la puerta de las operaciones), `answer.py`, `instructions.py` y `gateway.py` (erplora.com); como mucho `AGENT_THREADS` hilos del worker |
| Eventos | 2 (`events.py`): `agent.assignment.assigned` y `agent.assignment.unassigned` |
| Tareas programadas | ninguna |
| Migraciones | `0001_initial` y `0002_unassigned_is_what_is_kept` |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/agent
```
