# Informes (`reports`)

Contesta con cifras y gráficos lo que el negocio pregunta de sus datos con sus palabras. Cada respuesta es un bloque de
un cuaderno que se guarda como informe y se calcula otra vez cada vez que se abre.

- **Estado**: en construcción, fuera de la tienda y de las plantillas. Hoy existen la app con sus permisos y el cliente
  del entorno aislado donde corre el cálculo de un bloque, con la pieza que da forma a su resultado; sin modelos,
  operaciones ni pantallas, y ningún flujo está hecho (`REPORTS-F01` a `F13`).
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien lo
  mantiene»). Lo que se cambie de la app se cambia antes allí.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:bar-chart-outline`, categoría `organization`, gratuita (`premium = False`), fuera de la tienda (`listed = False`) hasta que se pueda pedir y guardar un informe |
| Verticales | ninguna: no viene en ninguna plantilla; la enciende desde la tienda quien quiere sacar gráficos de sus datos |
| `requires` | ninguno: lee las listas de las otras apps por el nombre de su consulta, y una fuente de una app apagada no se ofrece |
| Permisos | `reports.view_report` y `reports.change_report`, los dos para el propietario, el administrador y el responsable; el empleado, ninguno |
| Modelos | ninguno todavía |
| Pantallas | ninguna todavía |
| Operaciones | 0 consultas y 0 acciones; 0 rutas |
| Entorno aislado | `interpreter.py`: una sesión nueva del intérprete de código de Amazon Bedrock AgentCore por cálculo (`REPORTS_CODE_INTERPRETER_ID`, la pone Terraform), en la que escribe el código, la pieza `report` (`sandbox/report.py`), hoy y la zona horaria del negocio y cada fuente en JSON; ejecuta `sandbox/runner.py` un minuto como mucho, lee `result.json` y cierra la sesión pase lo que pase (vive 120 s como mucho si el cierre no llega). Topes: 100.000 filas o 20 MB por fuente y 20 MB de resultado. Sin la variable, no calcula y lo deja en el log |
| Resultado | `results.py`: frase, cifra (`money`, `number`, `percent`), tabla (hasta 10.000 filas, dice si se recortó), líneas, barras, lista con barras, imagen PNG y fichero; lo demás se rechaza diciendo qué y dónde, para que el código se corrija |
| Eventos | ninguno todavía |
| Tareas programadas | ninguna |
| Migraciones | ninguna |

El cálculo espera hasta un minuto a AWS: se llama desde una operación sin transacción propia (`database=False`) que lee
sus fuentes antes con `base.outbound.apart`. Dentro de una operación con transacción se rechaza antes de abrir sesión,
porque un negocio del plan Gratis tiene una sola transacción a la vez y el resto de su gente recibiría 503
`base.hub_busy` durante ese minuto.

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/reports
```

Todas usan el doble de AgentCore (`tests/doubles.py`): ninguna sale a AWS. La prueba de aislamiento contra el intérprete
real de `pre` (`tests/test_isolation_pre.py`: salir a internet, llegar a S3 o a unas credenciales, resolver un nombre
público y ver lo que dejó otra sesión, y las cuatro tienen que fallar) se corre a mano con credenciales de la cuenta de
ERPlora; sin `REPORTS_PRE_CODE_INTERPRETER_ID` se salta, y así queda fuera de la CI:

```bash
export REPORTS_PRE_CODE_INTERPRETER_ID=$(aws bedrock-agentcore-control list-code-interpreters \
    --query "codeInterpreterSummaries[?name=='erplora_pre_reports'].codeInterpreterId" --output text)
TEST_DB_NAME=test_hub_isolation uv run pytest -v -s apps/reports/tests/test_isolation_pre.py
```
