# El ejecutor de Informes (`reports_runner`)

El programa de la función de AWS Lambda que ejecuta el Python de un bloque de Informes, aislado del Hub: el código que
escribe el asistente nunca corre en el servidor del Hub. El Hub invoca la función con el código y los datos y recibe el
resultado en la misma llamada. No es una app de Django ni importa Django: es un proyecto de `uv` propio, con sus
librerías fijadas en `pyproject.toml` (pandas, numpy, matplotlib, scipy, openpyxl, XlsxWriter y Babel) y su imagen.

La red sin salida, el rol sin permisos y el aislamiento por negocio son configuración de la función, en `ERPlora/aws`.
Lo que hace este programa en cada invocación:

1. Crea una carpeta nueva en el directorio temporal (`/tmp` en Lambda) y escribe cada fuente de datos como un fichero.
2. Ejecuta el bloque en un proceso aparte, dentro de esa carpeta, con un entorno mínimo: `PATH`, `HOME` y
   `MPLCONFIGDIR` (los dos, la carpeta), `MPLBACKEND=Agg` y `PYTHONPATH` (dónde están el programa y sus librerías).
   Ninguna variable de la función llega al bloque, tampoco las credenciales del rol (`AWS_*`).
3. Le da el tiempo pedido, con un tope de 55 s; al pasarlo mata el proceso y todos los que haya lanzado.
4. Al acabar, bien, con error o por tiempo, borra la carpeta y todo lo que el bloque haya dejado en el directorio
   temporal: el bloque siguiente no ve nada del anterior.

## El contrato

Evento de entrada:

```json
{"code": "<python>", "sources": {"sales": {"format": "csv", "content": "<csv utf-8>"}},
 "params": {"date_from": "2026-11-01"}, "timeout_seconds": 30}
```

`params` es opcional (por defecto `{}`) y `timeout_seconds` también (por defecto 30; más de 55 se queda en 55). El
único formato de fuente es `csv`.

Respuesta correcta:

```json
{"ok": true, "outputs": [ ... ], "stdout": "<lo que imprimió el bloque, recortado>", "duration_ms": 1234}
```

Cada salida es un objeto con `type`:

| `type` | Campos |
|---|---|
| `text` | `text` |
| `figure` | `label`, `value` (número o `null`), `format`: `currency`, `number` o `percent` |
| `table` | `columns` (textos), `rows` (filas de valores JSON) |
| `chart` | `kind`: `line`, `bar` o `list`; `title`, `labels` (textos), `values` (números o `null`) |
| `image` | `media_type` (`image/png`), `data` (base64) |
| `file` | `name`, `media_type`, `data` (base64) |

Respuesta de error, con `kind` uno de `code_error`, `timeout`, `output_too_large` y `bad_request`:

```json
{"ok": false, "error": {"kind": "code_error", "message": "KeyError: 'amount'", "traceback": "..."},
 "stdout": "...", "duration_ms": 12}
```

- `code_error`: el código falló (el mensaje y la traza, desde la primera línea del bloque, sirven al modelo para
  corregirlo) o su proceso acabó sin resultado.
- `timeout`: pasó su tiempo; `stdout` trae lo que imprimió hasta entonces.
- `output_too_large`: la respuesta entera pasaría de 5,5 MB (Lambda contesta como mucho 6 MB).
- `bad_request`: el evento no tiene esta forma o una fuente no se puede leer como CSV.

`stdout` lleva lo que el bloque escribe en su salida y en su salida de errores (los avisos de pandas, por ejemplo),
hasta 10 000 bytes; si hay más, acaba en `[output truncated]`.

## Lo que ve el código de un bloque

- `data`: un `pandas.DataFrame` por fuente, con su nombre (`data["sales"]`). Una columna cuyos valores son todos fechas
  o fechas con hora en ISO 8601 (`2026-11-01`, `2026-11-01T10:15:00`) llega como fechas, para agrupar por día u hora;
  con desfases UTC distintos entre filas se queda en texto, así que conviene mandar la hora local del negocio sin
  desfase. Una columna cuyos valores son todos una lista o un objeto en JSON (`["Bebidas", "Postres"]`,
  `{"alergia": "gluten"}`) llega como listas o diccionarios de Python, para contar o agrupar por cada valor
  (`explode`); una celda vacía sigue vacía (`NaN`). Una fuente vacía es un `DataFrame` vacío.
- `params`: el diccionario del evento.
- `fmt`, que escribe en los textos una fecha o un número como los escribe el idioma del negocio (`params`), con la
  moneda del negocio: `fmt.date(fecha)` («1 de diciembre de 2026»; una fecha, una fecha con hora o su texto ISO),
  `fmt.date_range(primera, última)` («1–6 de diciembre de 2026»), `fmt.amount(importe)` («1.234,50 €»),
  `fmt.number(cantidad)` («1.234,5») y `fmt.percent(porcentaje)` («21,5 %», con 21,5 para 21,5 %); una cantidad y un
  porcentaje escriben tres decimales como mucho y ninguno que sobre, aunque el cálculo deje más («0,3» para 0,1 + 0,2).
- `show`, que devuelve las salidas en el orden en que se llama:
  - `show.text(text)`;
  - `show.figure(label, value, format="number")`, con `format` `currency`, `number` o `percent`;
  - `show.table(data, columns=None)`: un `DataFrame`, una `Series` o filas con sus `columns`; un índice que no sea el
    de números de fila (el que deja un `groupby`) sale como primeras columnas;
  - `show.chart(data, kind="bar", title="")`: una `Series` (sus etiquetas, el índice) o un diccionario de etiqueta a
    valor, con `kind` `line`, `bar` o `list`;
  - `show.image(figure=None)`: una figura de matplotlib, o la actual, como PNG;
  - `show.file(name, content=None, media_type=None)`: bytes o texto; sin `content`, el fichero `name` que escribió el
    bloque. El tipo sale del nombre si no se da.

Lo demás se importa como en cualquier programa (`import matplotlib.pyplot as plt`). Los valores de numpy y pandas
(enteros de 64 bits, `Decimal`, fechas, `NaN`) se convierten a JSON válido: `NaN` e infinito, `null`; una fecha, texto
ISO, y una medianoche sin zona, solo la fecha.

## Desarrollo

```bash
cd reports_runner
uv sync
uv run pytest -q
```

La CI corre estas pruebas en cada push, en el job `reports_runner` de `.github/workflows/test.yml`, detrás de
`test / test`, y `scripts/checks.sh fast` las corre con `uv` en este proyecto cuando el cambio las toca. El ruff y los
topes de tamaño y complejidad son los del Hub.

La imagen, desde la raíz del repo:

```bash
docker buildx build --platform linux/arm64 --provenance=false -t erplora/reports-runner:test --load reports_runner
python3 reports_runner/image.test.py erplora/reports-runner:test
```

`image.test.py` arranca la imagen como la arranca Lambda (sistema de ficheros de solo lectura con `/tmp` escribible,
un usuario que no es root y credenciales en el entorno) con el emulador que trae la imagen base, e invoca bloques de
verdad: pandas y una imagen de matplotlib, scipy y Excel, el entorno sin `AWS_*`, `/tmp` limpio entre bloques, el
tiempo máximo y los errores. Para probar a mano, el mismo emulador:

```bash
docker run --rm -p 9000:8080 erplora/reports-runner:test
curl -d '{"code": "show.text(1 + 1)", "sources": {}}' http://localhost:9000/2015-03-31/functions/function/invocations
```

La lista de fuentes de matplotlib se construye una vez al hacer la imagen (`matplotlib-fonts/`) y cada carpeta de
bloque empieza con una copia: sin ella, cada bloque que dibuja la volvería a construir.

## Publicación

`.github/workflows/reports-runner.yml`: un push a `main` o a `pre` que cambia esta carpeta construye la imagen para
`linux/arm64`, la prueba con `image.test.py` y la sube, con el commit como etiqueta, al repositorio de ECR del entorno
(`erplora/reports-runner` en prod, `erplora/reports-runner-pre` en `pre`). Después
`.github/scripts/reports-runner-deploy.sh` escribe la etiqueta en el parámetro `/erplora/<entorno>/reports-runner/image_tag`
y, si la función `erplora-<entorno>-reports-runner` ya existe, la apunta a la imagen y espera a que acabe la
actualización. Lambda comprueba la imagen al crear la función, así que antes de la primera imagen no existe: la crea
el siguiente despliegue de la infraestructura (`ERPlora/aws`) con la etiqueta apuntada. Las etiquetas de ECR no se
pueden reescribir: si la imagen del commit ya está, no se vuelve a subir, pero el despliegue sí se hace. Entra con el
rol de despliegue del Hub de ese entorno por OIDC, como la imagen del Hub. Se relanza a mano desde la rama del
entorno:

```bash
gh workflow run reports-runner.yml --repo ERPlora/hub --ref main -f environment=prod
```
