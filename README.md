# hub (`ERPlora/hub`)

## Desarrollo local

```bash
git submodule update --init          # packages/live y packages/ui (ERPlora/live, ERPlora/ui)
printf 'DEBUG=True\n' > .env         # sin DEBUG, el hub arranca como producción
uv sync && pnpm install
uv run python manage.py migrate && uv run python manage.py seed_local_hubs   # deja `a` y `b` en el registro
uv run python manage.py runserver    # Django en a.localhost:8000 y Vite (`pnpm run dev`)
uv run pytest -q                     # Postgres de compose.yaml (`docker compose up -d`)
uv run python manage.py export_operation_routes   # rutas de las operaciones para las pantallas, `frontend/generated/operations.json`, tras añadir o quitar una ruta (se commitea)
uv run pnpm gen:operation-types         # tipos de las operaciones para las pantallas, tras cambiar un esquema o una ruta (se commitean)
uv run lint-imports                  # cada app importa solo lo que requiere; contratos en pyproject.toml (la suite lo corre)
uv run complexipy                    # complejidad cognitiva ≤ 15; lo de antes, congelado en complexipy-snapshot.json (la suite lo corre)
```

`DEBUG` está apagado si no se define: sin `DEBUG=True` en `.env` (o en el entorno), los ajustes
exigen `SECRET_KEY`, `SAAS_URL` e `INTERNAL_SHARED_SECRET`, como en producción. Con `DEBUG=True`
el resto de variables toma los valores locales por defecto (lista completa en `.env.example`). `.env` nunca se
sube al repo.

`runserver` arranca Vite en el `VITE_DEV_PORT` que lee Django, del entorno o del `.env` (por defecto `5173`):
a un segundo checkout le basta `VITE_DEV_PORT=5203` en su `.env`. `pnpm run dev` o la e2e sueltos solo la leen
del entorno, y `uv run pytest` sigue en el `5173` aunque la defina (`config/settings_pytest.py`).

## Comprobaciones antes de subir

```bash
git config core.hooksPath .githooks   # una vez por clon, cuando su HEAD ya trae .githooks/
scripts/checks.sh fast                # lo mismo que corre el gancho, a mano, sobre el árbol de trabajo
```

`scripts/checks.sh fast` pasa primero, sin red ni base de datos y en cuatro procesos cuando son muchos, todos los tests de guardarraíles
de la carpeta `tests/` (`tests/test_guardrails*.py`, los que añade una rama incluidos), porque leen los ficheros del
repositorio como texto y ningún cambio les es ajeno: los del tamaño de cada fichero, de ruff, de los contratos de
import-linter y de la complejidad cognitiva, con sus listas de excepciones, que solo encogen (`.file-size-allow`, las
de `pyproject.toml` y `complexipy-snapshot.json`), y el que exige que cada módulo de Python que añade la rama traiga su
test con su nombre, el mismo que se corre cuando el módulo cambia (abajo); no cuentan los ficheros solo movidos ni un
`__init__.py` que solo importa. Con ellos pasa las pruebas que la CI elige para el cambio fuera de la app que cambia,
con su mismo selector (`scripts/affected_tests.py`) y sin lista propia: las que leen un fichero que toca el
cambio (los WORKBOOK, los specs del e2e, `.file-size-allow`), las que guardan una lista cerrada o una regla común de lo
que toca (`CONTRACTS` en `scripts/checks.py`: las de todos los catálogos si cambia un `.po`…) y, cuando toca una app o algo que la CI no sabe acotar, las
de la carpeta `tests/` que recorren todas las apps (la fila «Operaciones» de cada README, la ayuda publicada, las
traducciones de los WORKBOOK…). Ninguna de estas necesita una base de datos aquí
(`scripts/no_database.py` las salta antes de montar sus fixtures, por su marca o porque una fixture la abre, y el resumen dice cuántas): sin ella se paran en un error en
vez de en lo que comprueban, y las corre la CI. Con ese mismo cambio, las pruebas de las apps que recorren todas las
apps a través del código de una app (las palabras de cada acción y de cada dato del editor de Automatizaciones, los
nombres repetidos, las fuentes de Informes…) corren con la base de datos, junto a las de lo tocado (abajo): una
operación o un campo nuevo de cualquier app necesita su nombre en Automatizaciones. Las de `base/`, `config/` y
`control/` que recorren todas las apps, las del asistente, la API y la tenencia, quedan para la CI: tardan más que el
resto del comando. Después comprueba lo que toca el cambio: lo que difiere de donde la rama salió de `origin/develop` o de `origin/main`, el punto más cercano
(`scripts/branch_base.py`; en esas ramas, del commit anterior) o del commit que se le pase (`scripts/checks.sh fast <commit>`), con lo no commiteado y los ficheros nuevos.

- ESLint sobre sus ficheros TypeScript, JavaScript y Vue y, si toca alguno, la comprobación de tipos (`pnpm typecheck`)
  y las pruebas de Vitest relacionadas (`vitest related`). Un `.json` que no esté en la raíz (los textos, el mapa de
  rutas de `frontend/generated/`) pasa solo a `vitest related`: ESLint no lo lee, y los de la raíz configuran las
  herramientas (con `package.json`, Vitest correría su suite entera).
- Las pruebas de Vitest que recorren las carpetas del repositorio (`frontend/external-links.test.ts`, la de los iconos
  de cada `apps.py`, las de los textos, las de los formularios de ajustes…), que no importan el fichero cambiado y por
  eso `vitest related` no las encuentra. Corren con todo cambio salvo uno solo de los ficheros propios del servidor, la
  misma regla con la que la CI decide si corre el frontend (`scripts/affected_tests.py`).
- pytest sobre sus ficheros de prueba y sobre el `test_<módulo>.py` de cada módulo tocado (también
  `test_<paquete>_<módulo>.py`, para un módulo de un paquete como `services/`) en la carpeta `tests/` más cercana, y
  sobre las de las apps que recorren todas las apps cuando el cambio toca una (arriba), contra el Postgres de `compose.yaml` y en una base de pruebas propia de cada checkout (`TEST_DB_NAME` la cambia). Un
  `WORKBOOK.md` o su `WORKBOOK.en.md` corre el `test_workbook.py` de su app, si lo tiene. Las pruebas de una carpeta con su propio `pyproject.toml`, como
  `reports_runner/`, corren con `uv run --locked` en el entorno de esa carpeta, nunca en el del Hub.

Corren todas, y cualquier rojo hace fallar el comando; su salida dice qué fichero incumple y por qué. La pasada completa
(la suite entera, el build y el humo de navegador) la hace la CI.

El gancho `.githooks/pre-push` corre primero el `pre-push` global de la máquina, con los mismos argumentos y la misma
entrada, y después `scripts/checks.sh fast` sobre cada commit que se sube, sacado en un worktree temporal en la carpeta
de caché del usuario (`${XDG_CACHE_HOME:-~/.cache}/hub-pre-push`), nunca en `TMPDIR`: pnpm guarda un almacén por disco,
y en un `/tmp` de otro disco, como el tmpfs de Linux, usaría uno que el sistema limpia a medias; dentro de `.git` Vite
no carga los ficheros. Corre con el entorno de Python de este checkout (`.venv`, o el de `UV_PROJECT_ENVIRONMENT`),
que además le presta todo lo que tiene un checkout y git no sigue: cada submódulo en el commit que registra lo que se sube (un clon que lee los objetos del de
este checkout), su `node_modules` y el de los submódulos, y la librería de imágenes de al lado (`CATALOG_DIR`, si la
subida no nombra otra). `uv run` usa ese entorno tal cual, sin sincronizarlo con la copia. Se comprueba lo que se sube,
nunca el árbol de trabajo, y `tests/test_checks.py` comprueba en una copia como la del gancho que cada pieza está. Un
rojo para el push, y no hay variable para saltárselo; sin el entorno (`uv sync`) también se para, y si a ESLint, a los
tipos o a Vitest les falta `node_modules` o `packages/ui`, el comando lo dice (`pnpm install`, `git submodule update
--init`) y falla.
`commit-msg`, `pre-commit` y `applypatch-msg` pasan el turno a los ganchos globales del mismo nombre, que
`core.hooksPath` dejaría de correr. La suite de la CI vuelve a pasar estos tests al fusionar, así que un clon sin el
gancho no se salta nada. Sus tests: `tests/test_githooks.py` y `tests/test_checks.py`.

El ajuste vale para todos los worktrees del clon, y la ruta es relativa a cada uno: en un worktree cuya rama aún no
trae `.githooks/`, git no corre ningún gancho, tampoco los globales. Una rama que no trae `scripts/checks.sh` no se
puede subir hasta que se le mergea `origin/main`.

## Una operación se describe una vez, en Python

Lo que hace una operación, los datos que toma y los que devuelve se escriben en su función y en sus esquemas, en inglés.
De ahí salen el OpenAPI, con la documentación de la API y las rutas y los tipos de las pantallas, y lo que saben de cada
operación el asistente y el agente. No hay otro texto para el modelo ni tipos de operaciones escritos a mano.

```python
@operation(
    "demo.item.delete",
    kind="command",
    repeatable=True,
    permission="demo.manage",
    input=ItemRefIn,
    output=DeletedOut,
    confirm=Confirm(risk="high", check="demo.item.detail"),
)
def delete_item(ctx: OperationContext, data: ItemRefIn) -> dict:
    """Deletes a demo item, found by its id or its name, together with all its lines; it cannot be undone. …"""
```

**La descripción** es el docstring de la función o, si no tiene, el de su esquema de entrada
(`base/operation_description.py`). En una operación con ruta:

- la primera frase cabe en 160 caracteres: es lo que se ve al elegir entre muchas;
- cada dato dice qué es, su unidad o su formato y sus opciones (`Field(description=…)`), y la entrada trae un ejemplo
  (`examples=[…]`) que su esquema acepta;
- no lleva códigos de flujo, números de issue, nombres de módulos ni frases dirigidas al asistente («ask the person…»).

Lo comprueban `tests/test_guardrails_operations_told.py` y `tests/test_guardrails_api_descriptions.py`. Si el asistente o el
agente fallan porque les faltaba información, se corrige esta descripción, no sus instrucciones.

**Lo que la descripción no dice** va en dos argumentos de `@operation`:

- `confirm=Confirm(…)` (`live.confirm`), lo que se resuelve antes del sí de una persona:
  - `risk="high"`: hay que escribir una palabra para confirmar, y una automatización nunca lo hace sola;
  - `check`: la lectura que rechaza unos datos malos antes de sacar la tarjeta;
  - `preview`: la lectura que enseña lo que va a pasar;
  - `approved_as`: la operación que hace lo mismo con la aprobación de un responsable;
  - `summary` e `items`: cómo dice la tarjeta sus datos y las líneas de sus listas;
  - `in_person`: se hace cara a cara;
  - `yes_permission`: el permiso que pide dar el sí, si no es el de la operación.
- `not_for_models="<motivo>"`: no es una herramienta de un modelo. Los motivos son cinco: `secret`, `health`, `system`,
  `empties_business` e `identity_document`. Lo leen Informes, lo que se dice de un rol (`base.operation.reach`) y el chat que
  corre en el servidor. No cierra por sí solo el asistente del navegador ni el agente: a uno le faltan las operaciones de
  `NOT_FROM_CHAT` (`base/assistant/tools.py`) y manda el permiso de la persona; el otro tiene su lista,
  `apps/agent/prohibited.py`.

La etiqueta `ai=` ya no se escribe. Solo la llevan `base.assistant.find_tools` y `base.docs.search`, las dos
herramientas propias del chat que corre en el servidor.

**Los secretos** tienen una sola lista de operaciones, `base/secret_operations.py`: crear, cambiar, enseñar o borrar un PIN, una
llave de la API, un certificado o la conexión de una cuenta externa. El agente las tiene prohibidas y el asistente no las hace
desde el chat: da el enlace a su pantalla. Una operación nueva de ese tipo entra en la lista.

**El `WORKBOOK.md` es el manual de usuario** y dice lo que hace el código. Cada flujo cita sus operaciones, y de ahí sale, sin
escribirlo otra vez, en qué tareas participa cada una (`base/workbook_tasks.py`). `tests/test_guardrails_workbook_tasks.py` falla
si una operación con ruta no está en ninguna tarea o si un WORKBOOK cita una que no existe.

**Lo que leen el asistente y el agente** se calcula en memoria al arrancar el proceso (`base/operations_catalog.py`,
`base/operations_warmup.py`): no hay fichero que generar ni que subir. El asistente lo lee por `base.operation.index`,
`base.operation.describe` y `base.operation.find`, que busca por palabras en las operaciones y en las tareas de los WORKBOOK.

**Las pantallas** llaman a la operación por su nombre, y sus rutas y sus tipos se generan:

| Qué | Dónde | Se escribe con | Lo comprueba |
|---|---|---|---|
| Rutas | `frontend/generated/operations.json` | `uv run python manage.py export_operation_routes` | `base/tests/test_export_operation_routes.py` |
| Tipos, un fichero por app | `frontend/generated/operation-types/<app>.ts` | `uv run pnpm gen:operation-types` | `base/tests/test_operation_types.py` |

Los dos se commitean en el mismo cambio que toca el esquema o la ruta, y nunca se editan. Una página toma su tipo de la
operación (`InputOf<'demo.item.create'>`, de `@erplora/ui/sdk`) o del fichero generado, y lo que necesita de más lo deriva de
él (`Required<…>`, `Pick<…>`, `ItemOut['status']`). Si un tipo no cuadra, se corrige el esquema de Python. Solo los de la sesión
siguen a mano, en `frontend/sdk-types.ts`.

## El humo de navegador (`@smoke`)

```bash
bash .github/scripts/smoke-e2e.sh    # los tests @smoke del commit en el que estás; rojo si uno falla o si pasan del tope
bash .github/scripts/smoke-e2e.sh --spec tests/e2e/login-and-shell.spec.ts   # solo los @smoke de esas specs
```

Recorre en el navegador lo que no se puede romper: entrar, las sesiones y los permisos, la separación entre negocios, la
suspensión por impago, cobrar y la caja, la impresión, el ticket con QR, la factura, VeriFactu, la cocina y las mesas, las
citas, los servicios y los bonos, el alta de un negocio, activar y desactivar apps, la demo, la actualización en vivo
entre pestañas y que los textos de la agenda «Por profesional» se lean enteros. Usa la misma pila que la pasada nocturna (`tests/e2e/README.md`, «La pila de la pasada»): sus worktrees,
sus BD, los dos `runserver` y, pase lo que pase, la limpieza.

- **Qué tests**: los que llevan `@smoke` al final de su título; se marca el test concreto, nunca la spec entera.
  `pnpm e2e --list --grep @smoke` los lista.
- **Qué código**: el último commit del checkout desde el que se lanza, subido o no; lo que no está en un commit no entra.
  El SaaS va en su `origin/main`.
- **El tope**: 20 minutos para los tests (el tope global de Playwright), fijado con las pasadas medidas en el Mac
  cargado. Al llegar, Playwright corta y el humo sale en rojo. Subirlo es una decisión, no el arreglo de una pasada lenta.
  En GitHub los tests ya no cabían en un solo job y van repartidos en cuatro trozos, cada uno con este tope.
- **Dónde**: `~/.erplora/hub-smoke-e2e/` y el puerto `9780` (el SaaS en el `9781`, como en la noche), aparte de la
  pasada nocturna, así que ninguna espera a la otra. Un worker lo lleva a su carpeta y a sus puertos con `NIGHTLY_DIR` y
  `NIGHTLY_HUB_PORT`. Nunca escribe en GitHub; lo que deja está en `runs/<pasada>/` de esa carpeta (`night.log`, los
  registros de los dos `runserver` y `test-results/`).
- **`--spec`**: acota el humo a los tests `@smoke` de las specs que nombra, una o varias; nunca lo amplía.
- **`--shard <i>/<n>`**: corre solo esa parte de los tests, repartidos por spec (el `--shard` de Playwright).
- **Salida**: 0 en verde; 1 en rojo (un test, el tope o un paso previo, como las dependencias o una BD); 2 con un
  argumento que no sea `--spec tests/e2e/<nombre>.spec.ts` o `--shard <i>/<n>`; 3 si ya corre otro humo en esa carpeta.
- **Entrar en el humo**: un test se marca solo después de pasar 3 veces seguidas con este comando. Uno que falla sin
  nada roto frenaría todos los cambios: se queda fuera y, si es un fallo de verdad, va a su issue.
- **Frena la fusión**: el job `smoke` de `test.yml` corre este mismo comando en cuatro trozos a la vez (`--shard`),
  cada uno en su máquina de GitHub y con su propia pila, en la cola de fusión y en cada push que no es
  ligero («Ramas», abajo; tampoco en la rama que solo cambia ficheros propios del servidor; abajo, «Despliegue»), dentro del check `test / test` que exige `main`, con
  la pila montada en el runner (el SaaS de su `origin/main` en `../saas`, las imágenes en `../blueprints` y Postgres
  con `compose.yaml`). Un test `@smoke` en rojo, o un trozo que no llega a correr, deja el check en rojo
  y la PR no se fusiona.
  Los grupos entran de uno en uno, tras tres pasadas seguidas en verde del job, y el job los nombra con `--spec`: hoy,
  entrar, las sesiones, los permisos de un empleado, la separación entre negocios y la suspensión por impago; cobrar
  en el TPV, la caja y la impresión del ticket; el ticket con su QR, la factura y VeriFactu; la cocina y las mesas
  (mandar la ronda a cocina desde el TPV, seguirla y meterle prisa, sentar la cuenta del TPV en una mesa y
  quitársela, y servir una mesa desde el plano hasta cobrar su cuenta en el TPV y verla libre); las citas, los servicios y los bonos (reservar en la agenda, cobrar la cita en el TPV al precio del
  profesional, dar de alta un servicio con quien lo hace, crear un bono, venderlo y ajustarlo, y pagar con él un corte
  en el TPV); y el alta, las apps, la demo y lo vivo (dar de alta en erplora.com un negocio de España, que nace con
  Impuestos y sin VeriFactu; desactivar Reservas, que se lleva Mesas, y volver a activarlas; entrar en la demo desde
  la puerta del SaaS hasta que termina, y ver en otra pestaña, sin recargar, un elemento recién creado); y los textos
  enteros de la agenda «Por profesional», por día y por semana, en español y con nombres largos, y de una respuesta del
  asistente con una tabla, que cabe en su burbuja en español y en inglés, en su panel y en la conversación de un
  informe (`screens-text-fits.spec.ts`, en los tres tamaños y midiendo en Roboto, la fuente de las tabletas, que la
  propia prueba carga). El recorrido de todas las pantallas de todas las apps, el de las pantallas de un registro y el
  de las hojas de un registro, la bandeja de correo y el aviso de una subida, de la misma spec (sus tests `@screens`),
  no caben en el tope del humo: corren en su propio job, `screens`, sobre las apps cuya interfaz cambia la rama (abajo,
  «Despliegue»), y cada noche sobre todas. Cualquier texto cortado los hace caer, con una captura de dónde salió. En el
  mismo job, `numbers-in-language.spec.ts` recorre en español esas pantallas, sus pestañas y la ventana de cada «+», con
  cifras con decimales sembradas en cada app, y cae si alguna escribe un número con punto decimal («6.5» por «6,5»).
  Nada del grupo fiscal llega a la AEAT: el runner no tiene pasarela de envío ni certificados, y sus
  tests caen si un registro va al entorno de producción de la AEAT. Tampoco pide un PDF al servidor (la factura se
  imprime desde el navegador), así que el job no instala WeasyPrint. `.github/scripts/workflows.test.sh` lleva la
  lista de los grupos que ya están dentro y cae si el job pierde o añade una spec por su cuenta. Con este último grupo
  están todos dentro: el job corre los mismos tests `@smoke` que este comando sin `--spec`, y una spec que se marque
  después entra como un grupo, con sus tres pasadas. Cada trozo tiene un tope de 34 minutos, por encima de los 20 de
  sus tests y de lo que tarda en montar la pila; si los trozos se acercan a ese tope de 20, se añade otro. Lo que hace
  la pila sale en el registro del job y, si falla, el artefacto `smoke-<i>` de su trozo guarda además los registros de
  los dos `runserver` y las trazas de Playwright.

## Registro de hubs y `/internal`

El Hub sirve solo los hubs de su registro (`control.Hub`, antes `base.Hub`; plan `knowledge/raw/plans/2026-10-17-demo-hubs-fase-1.md`,
ERPlora/knowledge): `HubHostRequiredMiddleware` busca la fila del slug del `Host` y responde **404** si no hay fila (a un navegador, con
la página «Este negocio no existe» y la vuelta a ERPlora),
**410** si el hub terminó (cancelado, purgado o una demo pasada su `expires_at`; página con la vuelta a ERPlora) y
**503** con `Retry-After` si aún se prepara. La API, y toda llamada que no pide una página, recibe el sobre
(`base.hub_gone`, `base.hub_preparing`). En local, `seed_local_hubs` (solo con `DEBUG`, idempotente) deja `a` y `b`;
en los tests, la fixture autouse `local_hubs` de `conftest.py` hace lo mismo en todo test con BD (un test sin BD que
pide la página de un hub necesita `django_db`).

**El negocio propio de ERPlora** (`Hub.is_platform`), el que emite sus facturas, se llama `PLATFORM_HUB_SLUG` (`erp`):
el único nombre reservado que el Hub sirve como negocio (`base/platform_hub.py`), en su host, en `/admin/hub/erp/` y en el
salto del personal. Los demás reservados responden 404, también `erplora`, el que tuvo antes. Nadie lo crea ni lo reclama
(`base.hub.register`: 422 `base.slug_invalid` por su nombre, 409 `base.platform_hub_kept` por su id), lo da de baja, lo
restaura ni lo vacía (409 `base.platform_hub_kept` en `base.hub.cancel`, `base.hub.restore` y `base.hub.reset`). De la foto
de erplora.com solo entran sus personas y su número de WhatsApp, con su versión: la fila guarda `members` y `whatsapp` y
nada más, y el resto (estado, plan, apps, VeriFactu, dominio) se ignora sin error
(`base.services.platform_hub.people_and_whatsapp`), así que sus límites son los de plataforma (`limits.PLATFORM`). Esas
personas entran en su dirección con el salto normal y su rol (`base/tests/test_platform_hub_people.py`). Su fila nace con
`create_platform_hub --execute` y solo cambia de nombre con `create_platform_hub --rename --execute` (sin `--execute`, un
ensayo), como cualquier cambio de dirección («Cambio de dirección web», abajo): su id y su BD siguen, van con él sus
personas, quién entró y sus apps, y acaban las sesiones abiertas con el nombre anterior. Mientras la fila conserva el nombre anterior
(`PLATFORM_HUB_FORMER_SLUG`), el Hub la trata como el mismo negocio y sus facturas siguen entrando, pero ningún host lo
abre. El renombrado, en este orden:

1. Todas las tareas del entorno corren una release que conoce los dos nombres.
2. La pasarela fiscal de erplora.com acepta los dos a la vez: el Hub se presenta en ella con su nombre, y lo que la
   pasarela rechaza (`hub_unknown`) no se reenvía solo.
3. `python manage.py create_platform_hub --rename --execute`, como tarea puntual de la familia `worker`.

Para deshacerlo, la misma orden con `PLATFORM_HUB_SLUG=erplora`, siempre **antes** de volver a una release que solo
conoce `erplora`.

Lo escribe el SaaS por `/internal` (`base/internal.py`), firmado con HMAC v1 + v2 y dos secretos
(`base/signing.py`, el mismo esquema que `accounts/signing.py` del SaaS); cada ruta es una operación de `base`:

| Ruta | Operación | Respuesta |
|---|---|---|
| `PUT /internal/hubs/{id}` | `base.hub.register` | 202 `requested` si lo crea, con su BD propia por hacer (el worker la hace, «Alta» abajo, y el SaaS recibe `POST /internal/hubs/{id}/ready` cuando está lista); 202 también si lo actualiza mientras se prepara (uno `failed` se reintenta al momento), 200 si lo actualiza ya listo; 422 `base.slug_invalid`, 409 `base.slug_taken`, `base.hub_cancelled`, `hub_purged`, `base.platform_hub_kept` |
| `GET /internal/hubs/{id}` | `base.hub.get` | la fila: `status` `requested`, `creating`, `migrating`, `seeding` o `failed` mientras se prepara, `ready` (lo que espera el SaaS), `cancelled`…; `maintenance`, la congelación activa de la plataforma (`null` sin ella), y `move_scheduled_for`, cuándo empieza el traslado del negocio pedido para su madrugada (un instante en UTC; `null` sin traslado, una vez arrancado o cancelado); nunca dónde está su BD ni adónde se traslada; 404 |
| `DELETE /internal/hubs/{id}` | `base.hub.cancel` | 202 `cancelled` (con su BD propia terminada, el worker la copia: `offboarding`, «Copias de los datos» abajo); 404; 409 `hub_purged`, `base.platform_hub_kept` |
| `POST /internal/hubs/{id}/restore` | `base.hub.restore` | 200 `ready` (`requested` otra vez si su BD no llegó a terminarse); 404; 409 `hub_purged`, `base.platform_hub_kept` |
| `GET /internal/hubs/{id}/dumps` | `base.hub.dump_list` | 200 `{available, dumps: [{id, kind, created_at, bytes, url}]}`: las copias de sus datos de la más nueva a la más vieja (`id` = su clave en el bucket, `url` prefirmada de 15 min, descarga como fichero); `available: false` si nunca tendrá copia (sin BD propia, o dado de baja antes de terminarla); 200 también dado de baja; 404 desconocido o purgado; 503 `base.dumps_unavailable` sin bucket |
| `GET /internal/usage?day=AAAA-MM-DD[&cursor=]` | `base.usage.list` | 200 `{day, hubs: [{id, s3_bytes, db_bytes, active_users_1d, active_users_30d}], next_cursor}`: lo que usó ese día (UTC) cada negocio con BD propia, medido esa noche (`base/usage.py`), por páginas de 500; 409 `usage_not_ready` antes de medirlo; 422 `internal.payload_invalid` sin `day`, mal escrito o con un cursor ajeno |
| `PUT /internal/hubs/{id}/state` | `base.hub.state_apply` | 200 `{applied, version}`: guarda la foto si su versión es mayor y aplica el bloque VeriFactu y el estado del negocio y, con la app de WhatsApp activa en ese negocio, su clave `whatsapp` (el estado del número, con la versión de la foto, por `whatsapp_inbox.channel.sync`; apagada, la foto se aplica y la clave espera a la siguiente); del negocio propio de ERPlora, solo sus `members`; 404; 422 si un bloque no cumple el contrato (no se guarda nada) |

Sin firma válida, 401 `internal.unsigned`; un cuerpo que nombra otro hub que el de la ruta, 422
`internal.hub_mismatch`. `/internal` responde en cualquier host (el SaaS entra por `hub.erplora.internal`; el ALB
no lo publica).

**Cambio de dirección web** (`PUT /internal/hubs/{id}` con otro `slug`, HUBS-F16 de erplora.com): el negocio se abre en la
nueva como estaba (`base/services/address_change.py`). En la misma transacción se mudan sus personas (`Membership`) y quién
entró (`HubVisit`), acaban las sesiones abiertas en la dirección que deja, porque el navegador guarda cada una para su
dirección, y en la que coge no queda nada de quien la tuvo antes. Sus apps (`AppActivation`) se copian a la dirección nueva en
su propia base, que confirma antes que control: las de la anterior se quedan, así que un cambio que no llega a confirmarse
deja el negocio abierto donde estaba y erplora.com lo reintenta. Los eventos y los caídos no se leen por la dirección: la base
solo guarda los suyos. Tests: `base/tests/test_address_change.py`.

Las puertas de WhatsApp (contrato en `apps/whatsapp_inbox/WORKBOOK.md`, «Contrato con el SaaS», puertas 1–4) llevan
en el cuerpo el negocio, `hub` (su slug en la fase 1), y ejecutan la operación de la bandeja como el sistema en ese
negocio:

| Ruta | Operación | Respuesta |
|---|---|---|
| `POST /internal/whatsapp/inbound` | `whatsapp_inbox.message.receive` | 200 `{id, conversation_id, created}`; el mismo `wa_message_id` otra vez, 200 con `created: false` |
| `POST /internal/whatsapp/status` | `whatsapp_inbox.message.update_status` | 200 `{updated, status}`; un mensaje desconocido, `updated: false` |
| `PUT /internal/whatsapp/channel` | `whatsapp_inbox.channel.sync` | 200 `{applied, version}`; una versión igual o menor no se aplica |

En las tres, en este orden: sin `hub`, 422 `internal.payload_invalid`; el negocio responde como su host (404
`not_found` si el registro no lo conoce, 410 `base.hub_gone`, 503 `base.hub_preparing`, 402 `base.hub_suspended`);
la app apagada en él, 404 `app_inactive` (erplora.com guarda el mensaje y reintenta), leída en la BD del propio negocio
(ya dentro de su hub: el host por el que entra el SaaS no abre ninguno); si esa BD falla ahora, 503
`base.hub_unavailable`, con su línea en el log (`base.hub_unreachable`, o `base.hub_unavailable` si la BD dice ser de
otro hub), y erplora.com también reintenta; un corte de la base dentro de la operación, su 503 de `live.database_cut`
(`database_unavailable` o `database_outcome_unknown`) con `Retry-After` y sin esperar (BASE-F111), y erplora.com
reintenta igual; un cuerpo fuera de contrato, 422 con `fields`; y el sobre de cualquier otra negativa de la operación,
tal cual.

La puerta del chat de soporte (BASE-F135) entra en el negocio de la misma forma (`base/internal_business.py`), sin ninguna
app que mirar:

| Ruta | Operación | Respuesta |
|---|---|---|
| `POST /internal/support/message` `{hub, account, message_id, author_name, preview, created_at}` | `base.support.receive` | 200 `{created}`: soporte ha contestado a esa cuenta; el mismo `message_id` otra vez, `created: false`; 404 `support.unknown_person` si la cuenta no es de nadie de ese negocio |

## Un corte de la base de datos (BASE-F111)

Un reinicio del escritor, un mantenimiento de AWS o el cambio de Blue/Green cortan la base unos segundos (PLAN-DB, ronda
2026-11-04e, punto 5). El Hub enciende `live.database_cut` (`LIVE["database_cut"]` en `config/settings/modules.py`; qué es un
corte y qué se repite, en el README de `packages/live`):

- **Espera** hasta `DB_CUT_WAIT_SECONDS` (20 s por defecto, muy por debajo de los 120 s del balanceador) y repite sola una
  lectura, lo que no llegó a empezar (abrir la base del negocio, leer quién pregunta) y un comando `repeatable=True` cortado
  antes de su COMMIT. La espera es fuera de la transacción: no retiene la plaza del plan del negocio (`base.tenancy.limits`).
- **`repeatable=True`** solo lo lleva un comando que no toca nada más que su base: Demo y los comandos locales revisados
  de todas las apps. Nunca uno que cobra, numera, genera un QR, envía a la AEAT, manda un correo o un WhatsApp, llama a
  un tercero o escribe fuera de su transacción (caché, sesiones, control o el almacén de ficheros). La lista de
  exclusiones y una ruta real por app están en `base/tests/test_database_cut.py`, que además obliga a revisar cada
  comando nuevo expuesto por una ruta; otra prueba del mismo fichero recorre el código de cada comando repetible, y lo
  que llama, y falla si antes del COMMIT numera (también los tickets de Cocina al guardar las rondas pendientes),
  guarda un fichero con nombre nuevo, cuenta un intento en la caché o llama a otro sistema.
- **Pasado el tope, o si no se puede repetir:** 503 con `Retry-After`, nunca un 500 (`base.database_cut.server_error`, el
  `handler500`): el sobre para la API, y para el navegador `base/database_cut.html`, que se recarga sola. Al abrir la
  base del negocio, el 503 es el de siempre, `base.hub_unavailable`, pero después de esperar.
- **Páginas de puerta:** todas (preparando, de baja, en mudanza, suspendido, volver a entrar, demasiados intentos, el salto
  a la entrada y el corte) extienden un solo layout, `base/gate.html`, con la marca en `base/_gate_brand.html`; cada una
  dice solo su título, su cabecera y su texto (`base/tests/test_gate_pages.py` lo exige).
- **Sin espera:** `/internal/` (el SaaS reintenta por su cuenta) y `/readyz`. El pool de control lleva `check`: nunca
  entrega una conexión que el servidor cortó mientras esperaba en él.
- En la suite, el tope es 1 s (`config/settings_pytest.py`); `base/tests/test_database_cut.py` corta de verdad, con
  `pg_terminate_backend` y la base del negocio en solo lectura.

## Tenencia: una BD por hub (fase 1, tajadas S1–S5)

Plan `knowledge/raw/plans/2026-10-22-fase-2-tenencia.md` (ERPlora/knowledge); reglas en PLAN-DB y en `ARCHITECTURE.md` §3 «Tenencia
del Hub» de erplora-next.

- **Dos clases de BD.** La de control (`default`) guarda el registro (`control/`: `Hub`, `DemoCode`, `Cluster`,
  `HubDue`; `Hub` y `DemoCode` conservan sus tablas `base_hub` y `base_democode`), Django (admin, auth, contenttypes,
  sesiones) y, en esta fase, `base.Membership`. La de cada hub, todo lo demás (`base`, `live` y cada app de `apps/`).
  La lista explícita está en `base/tenancy/inventory.py`; un modelo sin clase falla. El outbox (`live.OutboxEvent`
  y sus entregas) sigue al contexto: las operaciones del registro (`base.hub.*`, `base.demo.*`) lo escriben en control.
- **Sin modo compartido (S5).** Todo negocio y toda demo nacen con `db_name` (`<control>_<hex>`,
  `<control>_demo_<hex>`; `base/tenancy/names.py`) y trabajan en su BD; un test
  (`base/tenancy/tests/test_provision_own_database.py`) impide crear un hub en `base/services/` sin ella, también
  `a`/`b`: `seed_local_hubs` les da su BD (clonada de
  `<control>_template`, con las tablas de todas las apps y todas encendidas) y se niega si alguna app no puede vivir en
  una (`migrator.app_sets.portable_apps`). Un negocio de la fase 1 que aún tiene `db_name` vacío no se sirve: su host da 503
  `base.hub_maintenance` y el worker lo nombra al arrancar (`ERROR base.worker.hub_without_database`) sin tocarlo, hasta
  que **`manage.py cut_shared_hubs`** le da su BD (`base/tenancy/cut.py`; ya se corrió en prod, PLAN-DB ronda
  2026-11-01c): `--copy-all <slug>` (una vez, un negocio:
  todas las filas de las tablas de hub que quedan en control), `--recreate <slug>` (de su plantilla y la foto del SaaS,
  nada copiado) o `--skip <slug>` (un cancelado, sin BD: si vuelve, `base.hub.restore` le hace una de cero);
  `--dry-run` dice el plan, y antes del primer corte copia control al bucket de volcados (`<control>/<hora>-cut.dump`;
  sin bucket, solo con `--no-dump`). Runbook: `knowledge/wiki/runbooks/cut-shared-hubs.md` (ERPlora/knowledge). `migrate` ya no crea
  tablas de hub en control (`TenantRouter.allow_migrate`); las que quedan allí de la fase 1 no se tocan.
- **Alta** (`base/tenancy/provision.py`, S2a). `PUT /internal/hubs/{id}` y `POST /internal/demos` dejan el hub
  `requested` y debido en `control.HubDue`; el worker (o `provision(hub)`) toma su arriendo (`SELECT … FOR UPDATE SKIP
  LOCKED`, 60 s, renovado en cada paso y entre app y app al migrar: dos altas a la vez hacen una sola BD) y lo lleva por `creating` (lo coloca en
  el `Cluster` abierto con menos hubs bajo su `max_hubs`, o en el servidor de los settings si no hay ninguna fila; sin
  sitio, `no_cluster_available`; y clona `<control>_template[_<vertical>]` de ese cluster con `CREATE DATABASE …
  TEMPLATE`, privada: nada a `PUBLIC`, `CONNECT, TEMPORARY` a `hub_app` y `hub_admin`), `migrating` (lleva a la hoja
  las apps que la plantilla ya tiene, más `base` y todas las portables, que las plantillas traen (también en S3): el
  alta es el clon y no migra nada; cada paso deja en el log `base.tenancy.provision.step` con sus segundos; una app que
  su plantilla no traía la crea su activación, S3), y anota `schema_apps = {app: su
  última migración}`), `seeding` (la foto del SaaS guardada en la fila: sus personas y los bloques de las apps
  encendidas; si llega otra mientras, se aplica también antes de `ready`) y `ready` (el SaaS lo oye tras el COMMIT).
  Una foto que llega a un negocio sin BD hecha (preparándose, o cancelado o fallido antes de estar listo) se guarda en
  la fila sin entrar en ella (`registry.database_is_made`). Cada paso escribe
  control en una transacción corta (`base/services/provisioning.py`) y se puede repetir. Un
  fallo deja `failed` con `attempts`, `last_error` (`<código>: <motivo>`: `no_cluster_available`, `template_missing`,
  `clone_failed`, `schema_failed`, `photo_moving`, `unexpected`) y `next_attempt_at` (1 min, 5 min, 15 min y luego cada hora). La
  puerta del host responde 503 en todos esos estados. `CREATE`/`DROP DATABASE` van por `base/tenancy/ops.py`: conexión
  directa del migrador a `postgres`, en autocommit, cerrada al salir.
- **Roles y clusters** (`base/tenancy/credentials.py`). El rol del migrador (`DB_MIGRATOR_USER/PASSWORD`; vacío, el de
  la conexión por defecto) solo lo tienen `worker` y `hub-migrate`; el web nunca. Un hub en un `Cluster` se alcanza por
  el PgBouncer de ese cluster (su escritor directo si la fila no nombra ninguno) y su `__ddl` y `ops` por su escritor;
  la fila manda en host y puertos. Con `secret_name`, las credenciales salen de dos secretos de Secrets Manager bajo
  ese prefijo, `…/app` (el único que puede leer el web) y `…/migrator`, leídos una vez cada 10 min; uno ilegible es un
  error con su nombre, nunca las credenciales del entorno. Sin `secret_name`, las del entorno.
- **Contexto** (`base/tenancy/context.py`): `use_hub(hub)` (un negocio sin BD propia da `HubWithoutDatabase`) y
  `use_control()` (el registro, las demos, el outbox de control, el admin sin negocio elegido y `manage.py shell` sin
  `--hub`). El hub de plataforma es una fila más con su BD (`create_platform_hub --execute` la hace). Sin contexto, un modelo o una operación de hub lanza
  `HubContextMissing`: nunca cae a `default`. Una operación de un hub dentro del contexto de otro,
  `HubContextMismatch`; también un objeto cargado de la BD de un hub y usado dentro del contexto de otro (guardarlo,
  borrarlo, refrescarlo o seguir sus relaciones), antes de mandar SQL: nunca escribe ni lee en la BD de su hub. Sin
  contexto (un `RunPython`) o en su propio hub, por su alias o por su `…__ddl` (la misma BD), va donde se cargó.
- **Enrutado** (`base/tenancy/router.py`, detrás de `SharedRouter`): control → `default`; hub → el alias del contexto.
  El alias de un hub con BD propia es `hub_<hex>`, registrado en caliente copiando `hub_template` (PgBouncer en modo
  transacción: sin pool, `CONN_MAX_AGE` 0, sin cursores de servidor ni sentencias preparadas) sin mutar
  `connections.settings`; su `base_hub_identity` se comprueba una vez por proceso (otra identidad → 503
  `base.hub_unavailable`, no se sirve nada). `migrate` solo acepta `default` (y `shared`); el esquema de un hub lo
  cambia solo el migrador (`base/tenancy/migrator/`, abajo).
- **El migrador.** `ensure_schema(hub, add=())` es la única función que cambia el esquema de un hub: abre su alias
  directo `<db_name>__ddl` (sin PgBouncer, como el migrador del servidor del hub: el del settings o el de su
  `Cluster`), con `lock_timeout` 5 s y `statement_timeout`/`idle_in_transaction_session_timeout` 5 min, toma en esa BD
  el lock de esquema `pg_try_advisory_lock(hashtext('erplora.schema'))` (otra pasada espera hasta 120 s y si no,
  `schema_locked`), lleva a la hoja del código la plataforma (`base`, `live`), las apps que esa BD ya tiene y las de
  `add` con sus `requires`, y escribe en control lo que tiene (`Hub.schema_apps`: manda el `django_migrations` de la BD
  del hub) y `schema_state = current`, solo en la fila que ya nombra esa BD: la de un corte no la nombra hasta su
  último paso (`base.hub.cut_finish`, que lo graba entonces), así que un corte que falla antes deja la ficha como
  estaba (hub#612); quien migre una BD que la fila aún no nombra graba el esquema él mismo. Un hub sin BD propia
  (`db_name=""`) da `HubWithoutDatabase`; nunca toca control. Nunca da un paso atrás ni borra una tabla. Toda app del hub cabe en la BD de un hub (tenencia W10: las
  personas del negocio son suyas, `base.HubUser`); si una volviera a enlazar un modelo de control, `add=` la rechazaría
  (`AppNotPortable`) y las plantillas la dejarían fuera, y el lint «(h)» de `tests/test_guardrails.py` lo impide antes.
- **Las plantillas**, en cada servidor donde viven hubs (`CREATE DATABASE … TEMPLATE` solo clona dentro de uno):
  `<control>_template`, con la plataforma y todas las apps portables (`migrator.hub_templates.templates`, PLAN-DB ronda 2026-11-01),
  y una `<control>_template_<vertical>` por vertical de `base/catalog/verticals.py`, clonada de la anterior (las apps de su
  vertical, `template_apps`, ya están en ella) y todo apagado (ninguna `AppActivation`). La de la plataforma la crea
  **solo** `bootstrap_databases` (roles, `vector`, privilegios por defecto, sin acceso para PUBLIC); si falta en un servidor, `migrate_hubs` para con `TemplateMissing` («run
  db-bootstrap there»). La de una vertical que falta se clona (reintenta mientras otro tenga abierta la de la
  plataforma, 55006) y recibe los mismos permisos de BD que su origen, porque el clon no copia los `GRANT`; en cada
  pasada se igualan otra vez. Una cuya lista cambió se pone al día, nunca se rehace ni pierde tablas. En local,
  `node tests/e2e/database.ts` crea la `<BD>_template` de cada BD de e2e (y `--drop` borra sus plantillas); para la
  `hub` de desarrollo, `createdb hub_template` en el Postgres de compose (o `bootstrap_databases`).
- **`manage.py migrate_hubs`** (la tarea `hub-migrate` de cada despliegue): 1) control, bajo su lock; 2) las
  plantillas de cada servidor (con todas las apps portables, también en S3, `migrator.hub_templates.templates`; nunca se reconstruyen:
  el primer despliegue que les añade las portables migra cada una en caliente, cerca de un minuto, y un alta en ese rato
  cae en `clone_failed` y se reintenta a los 60 s; `clusters_to_migrate`: sin
  filas de `Cluster`, el del settings; con ellas, los abiertos
  y los cerrados que aún tienen hubs, y el del settings mientras viva en él un hub sin cluster), como canarios: si una
  falla, no se toca ningún hub; 3) los hubs atrasados según `schema_apps` (un despliegue sin migraciones no abre
  ninguna BD de hub) con BD propia ya hecha (`registry.own_database_made`: lista o con `ready_at`; uno cancelado o
  caducado antes de estar listo no tiene BD y no para el despliegue) y estado `ready`, `cancelled` o `expired`, solo
  con las apps que ya tienen (nunca crea una app que el hub no encendió: eso es de la activación, S3): primero el de
  ERPlora y después 4 a la
  vez, cada uno en su servidor; un fallo de `lock_timeout` se reintenta hasta 3 veces, y el hub que falla queda
  `behind`, no para a los demás y hace salir al comando con código ≠ 0. Una BD por delante del código (tras un
  rollback) no cuenta como atrasada. `--check` no aplica nada: lista lo pendiente de control, de las plantillas (abre
  cada una) y los hubs atrasados (sin abrirlos), y sale 1 si hay algo. Cada alias `__ddl` se olvida tras usarlo. Las
  credenciales del migrador son `DB_MIGRATOR_USER`/`DB_MIGRATOR_PASSWORD`; sin ellas falla
  (`MigratorCredentialsMissing`), nunca usa las de `default` (`hub_app` en el web y el worker), salvo en local con
  `DEBUG` (un solo rol); los tests las fijan en `config/settings_pytest.py`. Las de cada cluster se enchufan en
  `migrator.servers.migrator_credentials`.
- **Quién abre el contexto**: `HubDatabaseMiddleware` (cada petición: el hub del host; en `hubs.localhost`, el hub
  elegido en el admin o control, donde el admin solo enseña los modelos de control, `base/admin_site.py`), `HubContextBuilder.enter` (cada re-ejecución viva, en el hilo del ejecutor),
  `/ws/print`, las puertas de `/internal`, el worker y los comandos. Una sesión vale solo en el host donde se abrió
  (`SessionHostMiddleware`): la de B en el host de A es anónima (401).
- **Tests**: la suite construye por sesión `<BD de test>_template_test` con el migrador y clona dos hubs con BD
  propia (`base/tenancy/tests/hubs.py`; fixtures `hub_a`, `hub_b`; marca `django_db(databases=hubs.HUB_DATABASES)`).
  La plantilla de test lleva todas las apps del hub (`migrator.app_sets.portable_apps()`, `base/tests/test_hub_user_links.py`).
  Todos los tests corren como producción: la BD de control de test tiene solo las tablas de control (los mismos routers
  que producción) y un modelo de hub sin contexto falla (`HubContextMissing`). Las pruebas del corte y de
  `control/0007`, que leen las tablas de las apps en control como estaban antes del corte, las crean ellas mismas
  (`base/tenancy/tests/before_the_cut.py`).


### Activar una app crea sus tablas (tajada S3)

Un negocio y una demo nacen con las tablas de su plantilla (`<control>_template[_<vertical>]`, que lleva la plataforma y
todas las apps portables, PLAN-DB ronda 2026-11-01) y todas las apps apagadas (PLAN §33); el alta es el clon. Las tablas
de una app que su plantilla no traía (una portada después) se crean **la primera vez que el negocio la enciende**
(PLAN-DB §7, spec 2026-10-11 «tablas al activar»), nunca en el alta ni en `migrate_hubs`, y nunca se borran:

- **Encender** (`base.app.enable`, Apps o un blueprint) en un hub con BD propia: si su BD ya tiene las tablas de la app
  y de lo que necesita (`Hub.schema_apps`, lo que confirmó el migrador), queda `on` al momento (200); si no, todo lo que
  enciende queda `creating` en un solo plan, la ruta responde **202** con `state: "creating"`, se anota
  `base.app.activation_requested` y, tras el COMMIT, se llama al worker (`HubDue.mark_due`). Cada fila guarda la última
  migración de la app en el código que la pidió (`AppActivation.target`).
- **El worker** (`_activations`, también con `--databases-only`) toma cada tick los hubs llamados (`hub_due` vencido y
  libre); en cada uno, lo debido (`creating`, o `failed` cuyo próximo intento llegó) se crea con
  `migrator.schema.ensure_schema(hub, add=…)` bajo el lock de esquema del hub y `base.app.activation_settle` lo enciende
  (`base.app.enabled`, aviso vivo: Apps y el menú de todos los dispositivos cambian sin recargar) o lo deja `failed` con
  `attempts`, `last_error` y `next_attempt_at` (1, 5, 15 min y después cada hora; `base.app.activation_failed`), y mueve
  la llamada del hub a lo siguiente que espera (o la quita). Esquema ocupado por otra ejecución: +30 s. Una petición de un
  código más nuevo que el del worker (o la app o lo que necesita ya en una migración que su código no conoce): se deja a
  un worker de ese código, +60 s, y a los 10 minutos queda `failed` con `code_behind` (tras un rollback no llega
  ninguno). El pase de `hub_due` no toca la llamada de un hub listo. Una llamada perdida la encuentra el pase por los
  hubs servidos: cada 10 minutos los que tuvieron una visita en 7 días y una vez al día el resto.
- **Apps** pinta «Activándose…» (y la pantalla de la app dice que se abre en un momento) y, si falló, «No se ha podido
  activar» con **«Reintentar»** (`base.app.retry`, 202); «Desactivar» en las tres. La sesión (`base.session.me`) da `activating`.
  Mientras no está `on` sus operaciones responden 404 `app_inactive`, el relevo no le entrega nada y sus tareas no
  corren. **Apagar** nunca borra tablas; apagada mientras se crean, queda `off` con ellas hechas. Un blueprint que
  enciende una app que aún se prepara no carga sus datos y su informe dice que se vuelva a cargar en un minuto
  («Reintentar» del informe trae lo que faltó).
- Un negocio sin BD propia no se sirve (su dirección responde 503 `base.hub_maintenance`), así que en él no se
  enciende ninguna app. `seed_local_hubs` da a `a` y `b` las tablas de todas las apps y todas encendidas
  (`provision(apps=…)`).


### Copias de los datos y uso nocturno (tajada S2b)

PLAN-DB, ronda 2026-10-30: decisión 2 y propuestas (a), (f), (j), (k), (l), (m).

- **Restablecer el negocio** (`base.hub.reset`, Ajustes › Datos; solo el propietario, `base.own_business`): sin
  `dry_run` ya no vacía en la petición; anota lo
  pedido en el registro (`Hub.reset_requested_at`, `Hub.reset_sections`), lo deja debido en `hub_due` y responde
  `status: "copying"`. El worker (`base/worker_data.py`, pase `_data`, bajo el arriendo del hub) copia la BD del negocio
  (`base/tenancy/dumps.py`) y, solo si la copia quedó guardada, vacía las secciones en su BD con
  `base.hub.reset_apply` (una transacción: todo o nada) y anota `base.hub.data_reset`; si la copia falla no vacía
  nada y deja `failed` con su motivo (`dumps_unavailable`, `dump_failed`, `emptying_failed`, `hub_not_ready`), y la
  pantalla ofrece «Volver a intentarlo». Cada paso llega en vivo (`base.hub.reset_progressed`, aviso tras el COMMIT en
  control) a `base.hub.dumps`. Sin bucket, 503 `base.dumps_unavailable`; con otro en marcha, 409
  `base.reset_in_progress`.
- **La baja**: `base.hub.cancel` de un negocio con su BD propia terminada lo deja debido y el worker lo copia una vez
  (`offboarding`); si falla, reintenta a 1 min, 5 min, 15 min y luego cada hora (`attempts`, `last_error`,
  `next_attempt_at`). La BD se conserva 90 días; pasados, el worker hace su copia final (otra si la que hay tiene más
  de un día: el bucket guarda cada una 90 días desde que se hizo), escribe después los documentos fiscales del negocio,
  si los tiene, en el archivo fiscal, y solo entonces la borra (`DROP DATABASE … WITH (FORCE)`,
  `base/tenancy/offboarding.py`, BASE-F109). Si esos documentos no se pueden archivar, no se borra nada y el negocio
  se queda `cancelled`, con su BD y el motivo en `last_error`, y se vuelve a mirar al día siguiente.
- **El archivo fiscal** (`base/tenancy/fiscal_archive.py`): con `FISCAL_ARCHIVE_BUCKET` (solo el worker lo tiene; aws
  `s3_fiscal_archive.tf`, Object Lock en `COMPLIANCE` 6 años), el worker sube una vez por baja, en
  `<hex>/<AAAAMMDDTHHMMSSZ>/` y siempre después de la copia final (uno anterior no cuenta, porque le faltaría lo
  escrito mientras se copiaba), un JSON Lines por modelo y parte con las filas de los modelos que cada app declara en
  `fiscal_archive_models` (leídas tal cual por `base/services/fiscal_archive.py`) y, al final, `manifest.json` con las
  filas, los bytes y el SHA-256 de cada fichero. Cada PUT lleva su SHA-256 e `If-None-Match: *`, ninguno pide
  retención (la pone el bucket); el manifiesto solo se sube cuando todos los ficheros se han releído iguales, y solo
  entonces se anota `fiscal_archived_at`. Mientras no se puede, `last_error` dice por qué: `fiscal_archive_missing`,
  `fiscal_archive_waiting` (un registro de VeriFactu sin respuesta de la AEAT) o `fiscal_archive_failed` (al día
  siguiente, en otra carpeta). En local y en los tests, `FISCAL_ARCHIVE_ENDPOINT_URL` apunta a
  otro S3 (moto, `base/tenancy/tests/s3.py`).
- **La copia** (`dump_hub`): `pg_dump -Fc --no-owner --no-acl` de esa BD como el migrador, por conexión directa al
  escritor de su cluster (`migrator_conninfo`, nunca PgBouncer), con la contraseña en `PGPASSWORD` y nunca en la orden
  ni en un error, acotado a 15 min (el arriendo se renueva mientras corre) y a un fichero temporal; solo si termina
  bien se sube a `HUB_DUMPS_BUCKET` en `<hex>/<AAAAMMDDTHHMMSSZ>-<tipo>.dump` y se guarda su `control.HubDump`. Cada
  copia caduca a los 90 días por la regla del bucket (aws `s3_dumps.tf`). Los enlaces (`presigned_url`) duran 15 min y
  descargan el fichero como `erplora-<slug>-<fecha>-<tipo>.dump`. En local y en los tests, `HUB_DUMPS_ENDPOINT_URL`
  apunta boto3 a otro S3 (los tests: el servidor de moto, `base/tenancy/tests/s3.py`); sin `HUB_DUMPS_BUCKET` no hay
  copias y el restablecimiento responde 503.
- **Ajustes › Datos › Restablecer › «Copias»** (`base.hub.dumps`, vivo; `base.hub.dump_link` en cada «Descargar»; solo
  el propietario, `base.own_business`): las copias del negocio y su último restablecimiento.
- **Uso nocturno** (`base/usage.py`, pase `_usage` del worker): a las 00:15 UTC mide el día que acabó (antes de que
  el SaaS lo pida a las 01:15 y fuera de la copia de Aurora de 02:00–03:00) para cada negocio con BD propia:
  `pg_database_size` desde el catálogo de su cluster (conexión de mantenimiento del migrador, sin abrir la BD del
  hub), sus ficheros (`files.used_bytes`) y las personas que entraron ese día y en los 30 que lo acaban
  (`control.HubVisit`, una por persona, hub y día en cada login). Los que comparten BD no se miden
  (`base.usage_shared_database`). La noche es un `control.UsageRun`: la mide el primer worker que la reclama, y otro la
  retoma si quedó a medias una hora. Sistema › Recursos enseña el tamaño (`base.plan.usage`, `database`).

## Demo

Una demo es un hub **vacío** del propio Hub (`demo-<8 hex>`, fila `is_demo` de `base.Hub`) que pide el `/demo/` del
SaaS, sin cuenta ni tarjeta, durante `DEMO_TTL_MINUTES` (60). Desde S2a (ronda 2026-10-30 de PLAN-DB) nace con su BD
propia, `<control>_demo_<hex>`, clonada de la plantilla de su vertical por el worker como un negocio («Tenencia»,
«Alta»); las demos de antes compartían las tablas de las apps con las demás y con `a`/`b`, y caducan solas.

| Ruta | Operación | Respuesta |
|---|---|---|
| `POST /internal/demos` `{session_key, vertical, language}` | `base.demo.create` | 202 `{id, slug, status: "requested", expires_at, created: true}` (el SaaS sondea `GET /internal/hubs/{id}` hasta `ready` antes de pedir el código); 200 con la demo viva de ese navegador, preparándose o lista (`created: false`); 503 `base.demo_full` + `Retry-After: 60` con `MAX_CONCURRENT_DEMOS` (50) vivas, contando las que se preparan (el recuento y el alta van bajo `pg_advisory_xact_lock`: dos altas a la vez nunca pasan el tope ni dan dos demos a un navegador); 422 `internal.payload_invalid` |
| `POST /internal/demos/{slug}/codes` `{session_key, language}` | `base.demo.code_create` | 201 `{code, expires_at}` (un uso, 60 s, solo se guarda su sha256); 404; 410 `base.hub_gone`; 403 `base.demo_not_owner`; 503 `base.hub_preparing` mientras se hace su BD |

`session_key` es el sha256 (hex) de un token aleatorio de la sesión del navegador en el SaaS: una demo viva por
navegador. Entrada: el SaaS salta a `/auth/login?next=/` de la demo, que (como un negocio, con la cookie
`hub_login_state`) vuelve a `{SAAS_URL}/demo/enter/?hub=<slug>&next=<next>&state=<state>`; el SaaS pide el código y
lo envía en un formulario a `/auth/callback`, que lo canjea **en local** (sin llamar al SaaS) y abre la sesión de
`demo:<slug>` («Demo», `hub_owner`, nunca staff). Un código gastado, caducado o de otra demo vuelve a
`{SAAS_URL}/demo/?state=failed`; salir de la demo, a `{SAAS_URL}/demo/`. `GET /api/me` lleva `demo: {expires_at}`
(`null` en un negocio).

Caducidad: desde `expires_at` el host responde **410** («This demo has ended», con enlace a `/demo/?state=expired` del
SaaS, que olvida la demo que su sesión aún daba por viva: una demo puede acabar antes de su hora). El
worker la purga en ≤ 60 s (`reap_demos`: la marca `expired` y debida, y bajo su arriendo la pasa a `dropping`, borra su
BD entera con `DROP DATABASE … WITH (FORCE)`, solo esa, y `base.demo.purge` borra sus códigos, su `Membership` y el
usuario `demo:<slug>`; una demo de antes de S2a no tiene BD que borrar) y la fila queda `purged` como lápida
`DEMO_TOMBSTONE_DAYS` (7) días; después, 404. Una demo que caduca mientras se prepara se borra sin terminarla. Para terminar una demo a mano: la acción «Expire
now» del admin (`hubs.localhost:8000/admin/control/hub/`, solo superusuarios) o, en cualquier entorno:

```bash
uv run python manage.py demo_expire demo-1a2b3c4d   # base.demo.expire + su borrado (espera al worker si se le adelantó) → «demo-1a2b3c4d: purged»
```

Probarla en local, con el SaaS en `:8001` (su `HUB_INTERNAL_URL` por defecto apunta a `http://localhost:8000` y el
secreto local `local-internal-shared-secret` es el mismo en los dos):

```bash
uv run python manage.py runserver                 # Hub en :8000 (con `migrate`, `migrate_hubs` y `seed_local_hubs` hechos)
uv run python manage.py run_worker                # hace la BD de la demo (sin worker se queda en «preparando»)
(cd ../saas && uv run python manage.py runserver 127.0.0.1:8001)
# http://localhost:8001/demo/ → «Try the demo» → http://demo-<hex>.localhost:8000/ con la sesión «Demo»
uv run python manage.py demo_expire demo-<hex>    # el host pasa a 410 y su enlace lleva a /demo/ del SaaS en «expired»
```

La e2e de punta a punta es `tests/e2e/demo.spec.ts` (cómo correrla: `tests/e2e/README.md`, «La demo»).

## Worker: tareas programadas y avisos entre apps

`uv run python manage.py run_worker` es la tarea `worker` (`base/worker.py`): registra los módulos en el SaaS y, cada
5 s, toma el outbox de control (los eventos del registro y de las demos, que no oye ninguna app; `base/relay.py`,
ronda 2026-10-20 de `PLAN-HUB.md`); después, en cada hub listo con BD propia (uno a uno, dentro de
`use_hub`, 3 s por tick como mucho y el siguiente tick sigue por el próximo hub), reparte su outbox, escribe una vez por
proceso el calendario de sus apps en su BD y corre las tareas que tocan de sus apps encendidas en su propio ámbito (su
aviso vivo sale por su canal); y al final hace las BD de los hubs debidos en `HubDue` y borra las de las demos que
acabaron (`base/tenancy/provision.py`, «Tenencia», «Alta»). Antes de eso crea las tablas de las apps que un hub con BD propia encendió (tajada S3, «Activar una app
crea sus tablas»). Con `--databases-only` solo hace estas dos cosas (las BD, las tablas de las apps encendidas y las
demos que acaban): es el worker del e2e, cuyas specs juegan ellas mismas el reparto y las tareas. El reparto lleva cada evento nuevo a las reacciones de las apps que lo escuchan (el
`REACTIONS` de su `events.py`; `"*"` = todo evento de las demás): la venta cobrada baja el stock y cuenta en la ficha
del cliente, la ronda enviada abre su comanda en cocina, etc. Un evento que no es de un hub (los del registro y las
demos, en el outbox de control) no lo oye ninguna app: no hay hub en el que correr su reacción. Cada app lo recibe **una vez** (`base.EventDelivery`, en
la misma transacción que su reacción), como el sistema y en el ámbito del hub que lo anotó, con la dirección que tiene al
entregarlo aunque la haya cambiado desde entonces (su aviso vivo sale por el canal de ese hub). Una reacción que falla se deshace y reintenta a los 2, 4, 8… s (una hora como mucho); al octavo
intento queda `dead` con su error, en el log y en la fila. Los eventos que una reacción anota se reparten un nivel
más abajo, y pasado el 16 no se entregan. Lo que una reacción o una tarea deja para después del COMMIT y espera a la
red (la llamada a otro sistema o el paso del asistente de Automatizaciones, y lo que la Bandeja de WhatsApp entrega a
erplora.com: mensajes, borrados y plantillas) va por `base/outbound.py`: 4 hilos del
worker, fuera del bucle, así que una respuesta lenta nunca retiene el reparto de los demás ni las tareas; lo que se
pierde (cola llena, parada del worker) lo vuelve a lanzar el plazo de su app. Un negocio nace con todas las apps apagadas (ronda 2026-10-27; los
hubs de antes las conservan encendidas, migración `base/0017`); una app que se enciende después no recibe lo anterior. Lo anotado antes de la migración `base/0006_event_delivery` (el atraso desde
el primer despliegue) se da por repartido sin aplicarse.

## `/ws/print`: el canal del dispositivo que imprime

El único WebSocket del Hub (PLAN-HUB §5). `config/asgi.py` manda el HTTP a Django, como siempre, y el WebSocket de
`/ws/print` a `base/ws_print/`, una aplicación ASGI propia, **sin Channels** (ronda 11: sin capa de canales); otra
ruta WebSocket se rechaza en el saludo (Daphne contesta 403). Lo sirve el mismo `daphne` del servicio `hub`, y el ALB
ya hace el *upgrade* por HTTP/1.1 (el latido de 30 s del dispositivo cabe en su `idle_timeout` de 120 s).

- **Quién entra**: el `Host` pasa por la misma puerta que el HTTP (`base.middleware`: sin hub 4404, terminado 4410,
  preparándose 4503); el `Origin` tiene que ser el del propio hub; la credencial es la cookie de sesión del Hub del
  saludo, comprobada en `hello` y en cada mensaje (un cierre de sesión corta el socket en el siguiente latido).
- **Protocolo**: el del Hub viejo (`print_ws.rs`), mismos mensajes y campos: `hello` (con `deviceId` y las
  `printers` a las que llega el dispositivo) → `ready`; `claim` → `job` o `idle`; `done`/`failed` → `ack`; `beat`;
  y del Hub, `wake` y `error` con su código. La tabla de códigos está en el docstring de `base/ws_print/`.
- **Quién imprime lo decide Impresión** (PRINTING-F18): en `hello` el canal lee el alta del dispositivo por su
  `deviceId` (`printing.device.get`) y sus impresoras son las activas de esa alta, como en el Hub viejo. Un
  dispositivo sin alta (o retirado) se rechaza ya en `hello` con `print.host_not_registered` (4403). Con la sesión de
  quien gestiona las impresoras, las `printers` que nombra se suman y su primer `claim` lo da de alta (o le añade la
  impresora); con cualquier otra sesión no cambian nada. Cada `beat` vuelve a leer el alta: retirado, `refreshed: 0`.
- **La cola es de Impresión**: el canal llama por nombre a `printing.device.get`, `printing.printer.get`,
  `printing.job.claim`, `printing.job.complete`, `printing.job.fail` y `printing.job.list`, con la sesión del
  dispositivo (mismos permisos, ámbito y comprobación de app que la API HTTP); no toca modelos.
- **El `wake`** no abre otro `LISTEN`: el socket tiene un stream del broker de `live` (el `LISTEN` único del proceso
  en la BD de control, el de `/api/live`) suscrito a los trabajos en cola más nuevos de cada función del dispositivo;
  tras el COMMIT de un trabajo nuevo, solo en el canal de su hub, llega el empujón, sin el documento. Empuja solo lo
  que entra en la cola (un trabajo nuevo, uno reintentado o uno que otro dispositivo devolvió), como el `wake` del Hub
  viejo: el `claim`, el `done` y el `failed` del propio dispositivo no lo despiertan.

Para verlo en local: `curl -i -H 'Host: a.localhost:8000' -H 'Origin: http://a.localhost:8000' -H 'Connection: Upgrade'
-H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ=='
http://127.0.0.1:8000/ws/print` contesta `101 Switching Protocols`. La e2e es `tests/e2e/ws-print.spec.ts`.

## Límites de intentos

Las puertas que comprueban una credencial cuentan los intentos que **rechazan** por quien llama
(`base.throttle.client_key`: la IP que vio el ALB según `TRUSTED_PROXY_HOPS`, o su /64 si es IPv6, porque un cliente
tiene la /64 entera) con `base.throttle.AttemptLimit`, en la caché de Django (Valkey en AWS; en
local, una carpeta del disco por BD de control, `base/cache.py`). La puerta comprueba **primero** la credencial: lo que acepta nunca cuenta ni se rechaza, así que un dispositivo
con sesión válida no queda fuera porque otro de la misma red (la tablet con la sesión caducada) haya fallado. Pasado
el tope, el siguiente intento **rechazado** de quien llama recibe la respuesta del límite hasta que acaba la ventana
que abrió su primer rechazo. El rechazo que llega al tope queda en el log de `base.throttle` con su clave
(`limit:<puerta>:<IP>`), nunca con la credencial.

| Puerta | Tope | Qué cuenta | Intento rechazado pasado el tope |
|---|---|---|---|
| `/auth/callback` (hub, demo y admin del Hub) | 10 en 5 min | código rechazado por el SaaS o vacío, `state` que no es de este navegador, código de demo que no abre nada | 429 con `Retry-After` y una página del Hub (`en` + `es`) que dice cuántos minutos esperar |
| `/internal/*` | 30 en 5 min | firma rechazada | 429 `base.rate_limited` con `Retry-After` |
| `/ws/print` | 10 en 5 min | sesión que no vale en este hub o que terminó | cierre 4429 `base.rate_limited` |
| web pública (`/api/website/public/*`) | 60 lecturas por hub e IP por minuto | todas | 429 `base.rate_limited` (`allow`, otra cuenta, sin credencial) |

No cuentan, porque nadie ha adivinado nada y contarlos bloquearía a la gente por un fallo de la plataforma: el SaaS
caído o con error, la firma del propio Hub rechazada por el SaaS, un código bueno cuyo usuario o papel no puede entrar
aquí y un `hello` de `/ws/print` sin sesión. El SaaS nunca firma mal: el tope de `/internal` es para lo demás que
llegue a la puerta. Las credenciales (código de un solo uso, firma HMAC, clave de sesión) no se pueden adivinar por
fuerza: el tope frena el ruido y lo deja en el log. Con Valkey caído, el límite se aparta y deja un error en el log: la
puerta sigue comprobando su credencial, porque la entrada, la impresión y las llamadas del SaaS no pueden pararse con
la caché, igual que `/readyz` (la web pública, en cambio, falla con ella). Las pruebas usan siempre la caché en memoria
(`config/settings_pytest.py`, aunque haya `VALKEY_URL`) y la vacían en cada test (`conftest.py`), porque todas llaman
desde la misma IP.

El PIN y la placa para entrar o cambiar de empleado y las API keys (`erpk_live`) también cuentan con `AttemptLimit`:
un PIN o una placa rechazados, 5 por persona o tarjeta en 5 min y 20 por dirección en 15 min; elegir el propio PIN, 30
por hora, también los aceptados (`base/access.py`); dar una placa, 30 por hora por quien la da (`base/people.py`); un
token que nadie emitió, 30 por dirección en 5 min (`base/api_keys.py`).

## Ramas: de una PR a producción

1. **Una PR va a `develop`** y entra con squash y su check `test / test` en verde. Antes de subir, el gancho corre
   `scripts/checks.sh fast` (arriba); las pruebas de lo tocado se pasan en el equipo de quien hace el cambio.
2. **Ese check es ligero** (`ci.yml`, `test.yml` con `light`): unos minutos y en máquinas `ubuntu-latest`, sin la
   suite entera y sin el recorrido de textos. Corre los lints, ESLint, los tipos, el build y Vitest si la rama toca algo
   que lee el frontend, y los tests de Python que elige `scripts/light_tests.py`: los guardarraíles, las apps tocadas, los
   módulos de prueba tocados, los que llevan el nombre de cada módulo tocado y, con la misma función que
   `scripts/checks.sh fast` (`swept`, en `scripts/checks.py`), los que recorren todas las apps y los que guardan una lista
   cerrada o una regla común de lo que la rama cambia (`CONTRACTS`): el que exige que el mapa de rutas
   `frontend/generated/operations.json` sea el que escribe `export_operation_routes` desde el OpenAPI
   (`base/tests/test_export_operation_routes.py`) si cambia ese mapa o las operaciones de una app o de la plataforma,
   el de las migraciones que aguanta el código de antes (`base/tests/test_migration_safety.py`) si trae o cambia una migración, el de las lecturas
   que hace la ficha de cada escritura del asistente (`base/tests/test_card_reads.py`) si cambia las operaciones de una
   app o de la plataforma (sus `services`, `queries` o `schemas`), y los de los textos de todos los catálogos
   (`base/tests/test_locale_*.py` y `base/tests/test_po.py`) si cambia un `.po`. Los que recorren todas las apps son los de
   `tests/` y los de las propias apps, como los de las palabras de Automatizaciones, y se encuentran leyendo su código,
   sin lista; los de `base/`, `config/` y `control/` tardan mucho más y quedan para la cola. Otra prueba entra en
   `CONTRACTS` cuando se la ve caer en la cola por un cambio que la rama no probó. Con ellos van las apps que dependen de
   las tocadas y las pruebas que nombran el frontend, mientras quepan en tres trozos. Si la rama cambia la pantalla de una
   app (su `frontend/`, sin sus pruebas), corre también, en un solo job de las máquinas de GitHub, el humo de navegador
   de esa app: las specs `@smoke` que llevan su nombre (`sale-pos.spec.ts` para `sale`), app a app mientras quepan nueve
   pruebas, lo que corre cada job del humo de la cola. Un cambio de lo que comparten todas las pantallas deja el humo a
   la cola. Lo que se deja fuera sale escrito en el registro del job `select`; si no puede leer el código para elegir,
   corre la suite entera.
3. **`develop` llega a producción en dos promociones**, y las hace solo `promote.yml` (`scripts/promote.py`): `develop` →
   `pre`, que despliega pre, y `pre` → `main`, que despliega producción cuando ese despliegue de pre ha acabado en verde,
   con su `/readyz`. Cada una es una PR desde una rama `release/<sha>`; la batería completa la corre una vez por etapa
   la cola de fusión de la rama a la que entra, y fusiona con merge commit, para que las tres ramas no se separen. A `pre`
   sale con seis cambios, o cuando el más antiguo lleva 30 minutos. Un push a `develop` no lanza pruebas.
   El flujo despierta al acabar cualquier pasada de `ci` o de `deploy`, también las de las ramas de trabajo, porque el
   reloj de GitHub se salta casi todos sus turnos. Si lo despierta una batería en rojo de la cola, espera hasta un minuto
   a que la cola saque la promoción.
4. **El despliegue no repite la batería de la cola** (`.github/scripts/queue-verdict.sh`): la cola deja en `pre` y en
   `main` el mismo commit que ha probado. Si ese commit no pasó por la cola, salió en rojo o algún trabajo pidió un
   runner propio (con `BIG_RUNNERS` distinta de `off`, los trozos de pytest), `deploy.yml` corre la batería entera antes
   de desplegar. El trabajo de desplegar nunca corre en un runner propio, y pytest y el humo que abren un despliegue,
   tampoco; los que piden `ubuntu-latest` (lints, frontend, Vitest) sí pueden, en la cola y en `deploy.yml`.
5. **Si un lote sale en rojo**, la rama a la que iba no cambia. Hacia `pre` se prueban mitades hasta dar con el cambio
   culpable, y se abre el Bug «Promoción a pre parada» con el run: se revierte en `develop` con una PR cuyo título empiece por
   «Revert». Como una mitad puede llevar un fallo que otro cambio de `develop` ya arregló, tras la primera mitad en rojo se
   prueba lo último de `develop`, y otra vez antes de culpar a nadie si `develop` ha avanzado: si pasa, entra todo. Hacia `main` se prueba una vez más y, si repite, espera al siguiente lote. El Bug se cierra solo al avanzar.
6. **Un arreglo urgente hace el mismo camino**, sin esperar a más cambios: `gh workflow run promote.yml -f now=pre`. Lo que
   haya entrado en `pre` o en `main` por otro lado se trae con una PR a `develop` fusionada con «Create a merge commit».

`promote.yml` actúa como una GitHub App propia, instalada solo en este repo, porque lo que hace el token de un job no lanza
otros workflows y no puede mover un commit que cambie uno. Su Client ID está en la variable `PROMOTE_APP_CLIENT_ID` del
environment `promotion`, que solo puede usar `main`; entra por OIDC, sin clave guardada. Solo toma por promoción una
PR abierta por esa App desde este repo: la de un fork con el mismo nombre de rama no cuenta.

```bash
gh variable set PROMOTE --body on -R ERPlora/hub            # enciende las promociones; borrarla las para
gh variable set PROMOTE_MAIN --body manual -R ERPlora/hub   # pre → main espera a `gh workflow run promote.yml -f now=main`
```

El push de una rama no dice a dónde irá su PR, así que lo dice la variable del repo `LIGHT_BRANCHES`: con `on`, toda rama
de trabajo pasa el check ligero, comparada con `origin/develop`; sin ella, las PRs van a `main` y su rama se prueba como
cuenta el punto 1 del apartado siguiente. Las `release/**` son ligeras siempre.

```bash
gh variable set LIGHT_BRANCHES --body on -R ERPlora/hub   # las ramas de trabajo entran en develop
gh variable delete LIGHT_BRANCHES -R ERPlora/hub          # vuelta atrás: vale para los push siguientes
```

## Despliegue: `main` → prod, `pre` → pre

`pre` es la preproducción del equipo (`hubs.pre.erplora.com`, `<slug>.pre.erplora.com`): misma Aurora
que prod, con su propio clúster de ECS (`erplora-pre`; prod corre en `erplora-prod`), sus propios
servicios (`hub-pre`, `worker-pre`), BD `pre_*` y repositorio de ECR (`erplora/hub-pre`). Se apaga
sola cada tarde (plan `knowledge/raw/plans/2026-10-14-entorno-pre.md`, ERPlora/knowledge).

1. Cada push a una rama de trabajo corre `test / test` (`ci.yml`), ligero con `LIGHT_BRANCHES` (arriba). Sin ella, si la rama solo cambia ficheros de
   `apps/<id>/`, su pytest corre solo los tests de esas apps y de las que dependen de ellas (las que las
   piden en `requires` o importan algo suyo) y las pruebas de fuera de las apps que las recorren todas a la vez
   (las que leen el registro de operaciones, el de Django, la API, las apps instaladas o la carpeta `apps/`,
   ellas mismas o con una función o una clase que importan de una carpeta de pruebas), en los mismos trozos que la
   suite entera (seis), o uno por fichero de prueba si elige menos. Un cambio del frontend de fuera de las apps (el de
   `base/`, el del shell salvo `frontend/generated/`, el puntero de `@erplora/ui` y los ficheros de ESLint), que
   pytest solo lee como ficheros, corre las pruebas que nombran el frontend en su código o en lo que importan de una
   carpeta de pruebas, con lo que eso llama y lo que su módulo ejecuta al importarlo (una carpeta `frontend`, un `.vue`
   o un `.ts`, `packages/ui`, ESLint o la lista de ficheros de git; dentro de una app, solo `@erplora/ui` o el frontend
   de `base/`), y un recorrido de QA
   (`qa/journeys/` y su orden), las que los leen. Cualquier otro cambio, o una
   rama cuyo cambio no se puede calcular, corre la suite entera (`scripts/affected_tests.py`, el job
   `select` de `test.yml`). El mismo job decide si corren el frontend (ESLint, tipos y el build en el job `frontend`,
   y Vitest repartido en tres trozos en el job `vitest`) y el humo de navegador, repartido en cuatro: no corren en una rama que solo cambia
   ficheros propios del servidor (su Python, los catálogos `.po` de Django y los `WORKBOOK`), salvo los que lee Vitest
   (los `apps.py`, el Python de `base/`, `config/` y los módulos que leen las claves del `.env` de la e2e). El check
   sale verde con ellos saltados solo si los saltó la selección. El mismo job elige qué pantallas mide el recorrido de
   textos (los tests `@screens`
   de `screens-text-fits.spec.ts` y `windows-text-fits.spec.ts`, y los de `numbers-in-language.spec.ts`, en el job `screens`; `scripts/affected_screens.py`): las de las apps cuya interfaz
   cambia la rama (su `frontend/`, sus plantillas y estáticos, su `apps.py`) y las de las apps cuyo frontend importa el
   suyo; las de todas si cambia lo que comparten todas las pantallas (el `frontend/`, las plantillas y los estáticos de
   `base/`, el shell, `@erplora/ui`, las dependencias y el build) o el propio recorrido; ninguna si la rama no cambia
   interfaz. Van en grupos de hasta 6 apps, un job por grupo, en paralelo con el humo y más cortos que él, así que
   no alargan la rama: una PR que corta un texto en un tamaño sale en rojo con la pantalla, el tamaño y el texto. La
   cola de fusión, `main` y `pre` corren siempre todo lo demás; el recorrido de textos ya corrió en la rama, y cada
   noche recorre todas las apps.
2. `pre` y `main` avanzan solo por su cola de fusión, con las promociones de arriba: nadie empuja a `pre` una rama de
   trabajo. Al avanzar, `deploy.yml` construye la imagen y la despliega; si pre estaba apagada, la enciende. La release
   `hub-v…` es solo de prod.
3. Si `pre` se separa de `main`, se iguala con el procedimiento de rescate de la wiki
   (`wiki/runbooks/pre-branch-resync.md`, ERPlora/knowledge).

Los push de una rama se despliegan de uno en uno: si entran varios seguidos, corre uno y espera solo el más nuevo,
que ya lleva a los demás. Los intermedios salen cancelados en Actions y la release siguiente incluye sus commits. Una
vuelta atrás o un relanzamiento a mano solo esperan a que acabe el paso de desplegar, nunca a las pruebas de un push.
Para volver a desplegar una rama se lanza a mano (abajo): relanzar una ejecución vieja de un push entra en esa fila y
descarta la que estuviera esperando.

La rama decide el entorno (`.github/scripts/deploy-env.sh`): `main` → prod, `pre` → pre; cualquier
otra no despliega. Relanzar o volver atrás, siempre desde la rama del entorno:

```bash
gh workflow run deploy.yml --repo ERPlora/hub --ref pre -f environment=pre
gh workflow run rollback.yml --repo ERPlora/hub --ref pre -f environment=pre -f confirm=ROLLBACK
gh workflow run deploy.yml --repo ERPlora/hub --ref main -f environment=prod -f release=hub-v2026.10.14.1
```

Variables del repo: `AWS_REGION`, `ALB_DNS_NAME`, `AWS_DEPLOY_ROLE_ARN` (prod, confía en `main`),
`AWS_DEPLOY_ROLE_ARN_PRE` (pre, confía en `pre`) y, opcional, `BUILD_RUNNER`. Con los mismos roles,
`reports-runner.yml` publica y despliega la función que ejecuta el Python de Informes (`reports_runner/README.md`). En las tareas,
`ERPLORA_ENVIRONMENT` (`prod` o `pre`: prefijo `hub`/`pre-hub` de la caché en Valkey) y
`HUB_BASE_DOMAIN` (`erplora.com` o `pre.erplora.com`; en local, `localhost`): un Hub solo sirve
`<slug>.<HUB_BASE_DOMAIN>` y `hubs.<HUB_BASE_DOMAIN>`.

### Ajustes de cada entorno (`deploy/app-env.json`)

Los ajustes del Hub que no son secretos y cambian de un entorno a otro viajan con el código, en
`deploy/app-env.json`: `PLATFORM_HUB_SLUG`, `VERIFACTU_PRODUCTION_ENABLED` y `VERIFACTU_ERPLORA_ROUTE_ENABLED`,
por entorno (`prod`, `pre`) y familia de tareas (`hub` y `worker`; `hub-migrate` no lleva ninguno), y
`RECAPTCHA_ENABLED`, solo en `hub`, la familia que sirve las páginas públicas cuyos envíos comprueba. Cambiar uno es
editar el fichero y desplegar. Los secretos y el resto de variables siguen en Terraform (ERPlora/aws, «Ajustes de la
app»), porque el repo es público.

- El despliegue lee el fichero **del commit que despliega**: volver a una release es volver también a sus ajustes.
  Una release anterior al fichero conserva los ajustes vigentes.
- Antes de registrar nada, `deploy/app_env.py` comprueba que solo lleva esas variables, cada una en sus familias, con
  valores de texto (`true`/`false`; el slug, en minúsculas), nada con forma de secreto ni ninguna que Terraform dé
  como secreto a esa familia (un solo dueño por variable: fuera de los secretos, Terraform no fija ninguno de estos
  ajustes, solo pasa a sus revisiones los del `app_env` vigente); que `VERIFACTU_PRODUCTION_ENABLED` es igual en `hub`
  y `worker`, `false` explícito en pre y, en prod, `true` mientras erplora.com cobre de verdad
  (`PLATFORM_INVOICING_ENABLED` en la última revisión de `erplora-prod-saas`). Si algo falla, el despliegue para y
  dice qué y dónde (`prod.hub.<VARIABLE>`).
- **El candado:** en prod, abrir o cerrar el envío real a Hacienda (cambiar `VERIFACTU_PRODUCTION_ENABLED` respecto
  al vigente) no sale con el push: el despliegue para sin registrar nada y se relanza a mano con la confirmación
  exacta de lo que cambia:

  ```bash
  gh workflow run deploy.yml --repo ERPlora/hub --ref main -f environment=prod -f release=<release del push> \
    -f confirm_protected=VERIFACTU_PRODUCTION_ENABLED=true
  ```

- Cada revisión nueva lleva exactamente los ajustes del fichero: uno que el fichero ya no trae sale de la revisión,
  también si el `app_env` vigente no lo nombra porque lo dejó una vuelta atrás o un despliegue que falló después de
  registrar. Ese despliegue fallido se repite tal cual.
- Al acabar bien, el despliegue escribe esos ajustes en `/erplora/<entorno>/hub/app_env`, junto a la imagen
  (`image_tag`), y Terraform los relee para las revisiones que registra.
- La vuelta atrás (`rollback.yml`) no registra revisiones: pasa las reglas de cada entorno y, en prod, el candado (con
  su `confirm_protected`) y la regla del cobro sobre los ajustes que corren las revisiones a las que vuelve, sin leer
  `deploy/app-env.json`, y al acabar bien los deja escritos en `app_env`.

### Las personas del negocio en su BD (`base.HubUser`)

Control guarda el usuario de la sesión (`auth.User`, la copia `saas:<id>` de la cuenta de erplora.com) y el rol
(`Membership`); la BD del hub guarda a la persona del negocio, `base.HubUser`: `username` (`saas:<id>`, `demo:<slug>`),
`account_id` (la cuenta de erplora.com; ninguna para el dueño de una demo), nombre, correo, `is_active` y su alta. Nunca
se borra: quien se va conserva su nombre en lo que firmó y deja de estar activo. Se crea o se pone al día en cada
entrada (código de erplora.com, demo, PIN o tarjeta: `base.services.sessions.ensure_hub_user`), en la primera escritura de quien
aún no la tiene (`acting_hub_user`) y desde la foto del SaaS (`base.hub_user.sync`, dentro de `hub.state_apply`; la de un negocio cuya BD aún se prepara, en
su siembra). Las
apps enlazan a ella, nunca a `settings.AUTH_USER_MODEL` (lint «(h)»): `staff` (registro y aprobación de ausencias),
`attendance`, `task` y `whatsapp_inbox`; leen la de quien llama con `base.queries.people.hub_user_of`, y la tarjeta del
asistente nombra a la persona por su id con `base.hub_user.get`. `base.session.me` da como `user.id` el de esa persona,
el mismo que guardan los registros, para que una pantalla sepa qué es «suyo».

El paso (expand) dejó las columnas viejas, a `auth_user`, fuera del estado, vacías y sin su clave (`*/migrations/*_hub_users`),
y escribió el contract en `base/tests/test_migration_safety.py` (`ACCEPTED`) para un despliegue posterior. Para que la
historia se pueda reproducir en una BD de hub, que no tiene `auth_user`, se editaron por excepción las `0001_initial` de esas
cuatro apps (`db_constraint=False`) y el `RunPython` de `attendance/0002`: donde ya corrieron, nada cambia.

### Migraciones que conviven con el código anterior

`scripts/ecs_deploy.py` corre `hub-migrate` (`migrate_hubs`: control, plantillas y hubs atrasados; espera hasta
`MIGRATE_TIMEOUT_SECONDS`, 3600 s por defecto) y, tras ella, `close_requires` en la misma familia con su orden cambiada
(enciende en cada negocio lo que una app encendida requiere ahora), las dos **antes** de cambiar los servicios; un
rollback devuelve el código anterior sobre el esquema ya migrado: durante un rato, el código anterior lee y escribe las
tablas del nuevo (expand/contract,
PLAN-DB §7). Por eso, en una migración:

- **Una columna nueva `NOT NULL`** lleva su valor por defecto **en la BD** (`db_default=…`, además del `default` de
  Python), o nace `null=True` y pasa a `NOT NULL` en un despliegue posterior. Con solo `default`, Django rellena las
  filas y luego quita el `DEFAULT` de la columna, y los `INSERT` del código anterior, que no la conoce, caen con
  `null value in column … violates not-null constraint` hasta que acaba el despliegue (pasó en `kitchen/0004`, hub#115).
- **Quitar o renombrar** una columna o una tabla (`RemoveField`, `DeleteModel`, `RenameField`, `RenameModel`,
  `AlterModelTable`) va en dos despliegues: primero sale solo del estado (`SeparateDatabaseAndState` con
  `state_operations`; si es una columna, antes `null=True` o `db_default`) y en uno posterior se borra de la BD con
  `RunSQL`. Un renombrado puede conservar el nombre en la BD (`db_column=…`, `db_table=…`) y no rompe nada.
- **Estrechar** una columna con `AlterField` (pasar a `NOT NULL`, acortar `max_length`, cambiar a otro tipo o añadirle
  un `CHECK`, como el de un entero positivo) va en un despliegue posterior al que deja de escribir esos valores. Un
  `db_default` no salva el paso a `NOT NULL`: el código anterior conoce la columna y manda el `NULL` en su `INSERT`.
  Ampliar (más `max_length`, `text`, `smallint` → `integer` → `bigint`, `null=True`) no rompe nada.
- **Una restricción nueva** sobre una tabla que ya se usa (`AddConstraint` con `UniqueConstraint` o `CheckConstraint`,
  `AlterUniqueTogether` con un conjunto nuevo, `AlterField` a `unique=True`) va en un despliegue posterior al que deja de
  escribir las filas que la incumplen: el `INSERT` o el `UPDATE` del código anterior que la incumple falla. `NOT VALID`
  (`AddConstraintNotValid` + `ValidateConstraint`) y el índice único `CONCURRENTLY` solo evitan el bloqueo de la tabla,
  no ese fallo, así que también cuentan. Quitar una restricción no rompe nada.

Lo comprueba `base/tests/test_migration_safety.py` sobre todas las migraciones que carga el proyecto (`base`, `live`,
las apps y las de Django: `hub-migrate` las aplica todas), cada una contra el estado anterior del `MigrationLoader`.
El paso del despliegue posterior (el contract), las migraciones ya desplegadas antes de la regla y las de Django van en
su lista `ACCEPTED`: una entrada nueva se justifica en su PR (la del contract, con la PR de su primer paso), y una que ya
no rompe nada hace caer el test.

**Una operación sin modelo** (`RunSQL`, o `RunPython` sin `hints`) de `base` o `live` cuenta como de hub: en control se
salta y la migración queda registrada igual (`base/0006`, hub#751). Si tiene que llegar a control, lleva
`hints={"model_name": "<modelo contextual o de control>"}`: `eventdelivery`, no `outboxevent`, que bajo `base` cuenta como
de hub. Lo comprueba `base/tests/test_outbox_pending_index.py`, con la configuración de producción: control y un hub
tienen los mismos índices en las tablas que comparten. Un índice sobre una tabla con tráfico se construye `CONCURRENTLY`
(`atomic = False`), y la migración retira antes el inválido que haya dejado una construcción cortada (`base/0023`).
