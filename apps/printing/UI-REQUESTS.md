# Peticiones de UI de la app `printing`

Lo que las páginas de Impresión necesitan de `@erplora/ui` o de la app nativa y todavía no está. Mientras
tanto usan lo más parecido que ya existe; se cambia en cuanto llegue. Revisado el 2026-10-31 (CLOSE-PRINTING)
contra `@erplora/ui` `origin/main` `667b7fb` y `ERPlora/app` `origin/main` `da472ca`.

## Iconos

- `ion:print-outline` — icono del módulo (`apps.py`: `icon`), entrada de menú y pestaña **Impresoras**,
  acción «Probar» de la tabla, cabecera de los ajustes y, en el Inicio, el paso
  «Configura la impresora» y las filas «Nadie está imprimiendo «…»» de la campana (`apps.py`: `setup` y
  `bell`; el viejo pintaba ahí `print-outline`). Es el icono del producto actual (`print`; Caja, Facturación
  y Ventas lo piden también). Hoy: `lucide:receipt`. Sigue sin estar en `packages/ui/src/shell/icons.ts`
  (solo `finger-print-outline`).

Al registrarlo, cambiar a la vez `apps.py` (`icon`, `navigation`, `setup` y `bell`), la
acción `test` de `frontend/pages/PrintersPage.vue`, `frontend/components/SettingsCard.vue`, sus tests
(`tests/test_apps.py`, `tests/test_integration_home.py`) y regenerar `pnpm gen:app-icons`.

## Ventana de la impresora

- **El perfil de impresión** (PRINTING-F03): «Nueva impresora» y «Editar impresora»
  (`frontend/components/PrinterModal.vue`) aún no enseñan el «Corte automático»; el «Modo de impresión», la «Orden
  gráfica», el «Juego de caracteres» y la «Tabla de caracteres» no van a la vista, sino en «Avanzado» (abajo). Las
  operaciones ya los aceptan y los devuelven (`printing.printer.create`, `update`, `get` y `list`), y sus etiquetas y
  las de cada opción están en `frontend/locale/` (`printing.modal.*`, `printing.printMode.*`,
  `printing.graphicCommand.*`, `printing.encoding.*`). Con ellos se cambia la nota bajo «Ancho de papel»
  (`printing.modal.paperHint`), que aún dice que la app imprime 32 caracteres por línea sea cual sea el papel.

- **Avanzado y la prueba por letras** (PRINTING-F05): toda impresora imprime como imagen de fábrica, así que la
  ventana no enseña ningún ajuste de modo ni de juego de caracteres a la vista. Una sección «Avanzado»
  (`printing.modal.advanced`, plegada, con `printing.modal.advancedHint`) guarda el modo texto: el botón
  `printing.modal.probe.run` llama a `printing.printer.test` con `printer_id` y `encoding_probe: true` (al encolarse,
  `printing.modal.probe.sent` con `{name}`; si falla, `printing.modal.probe.failed` con el motivo del servidor; la
  impresora del sistema no la ofrece y el servidor la rechaza con `printing.printer_no_encoding_probe`). La respuesta
  trae `encoding_probe`, las líneas en orden (`label`, `encoding`, `code_table`): se pregunta
  `printing.modal.probe.question` con una opción `printing.modal.probe.line` (`{label}`) por línea y
  `printing.modal.probe.none` (con `printing.modal.probe.noneHint`). La línea elegida llama a `printing.printer.update`
  con `print_mode: "text"`, su `encoding` y su `code_table`, y dice `printing.modal.probe.chosen`; «Ninguna» no cambia
  nada y la impresora sigue en imagen. Debajo, también plegados, los campos tal cual: «Juego de caracteres»
  (`printing.modal.encoding`), «Tabla de caracteres» (`printing.modal.codeTable`) y «Orden gráfica»
  (`printing.modal.graphicCommand`).

## Desconocido y prueba del cajón

Lo del servidor ya está (PRINTING-F01, F14, F18, F23); falta en las pantallas:

- **Cola** (`frontend/pages/JobsPage.vue`): el filtro de estado (`STATUSES`) aún no ofrece `unknown`. La fila ya pinta
  «Desconocido: revisa el papel» (`printing.status.unknown`, tono de `JOB_TONE`) con «Reintentar» y «Cancelar»
  (`jobFlags` de `frontend/lib/format.ts`) y su último error (`printing.deviceErrors.outcomeUnknown` para
  `print_outcome_unknown`). Para explicar qué hacer con uno desconocido está `printing.jobs.unknownHint`.
- **Tarjetas de función** (`frontend/components/QueueSummary.vue`): `unknown` de cada fila de `printing.job.summary`
  con `printing.summary.unknown` («Desconocidos: N»); la tarjeta tiene que salir también con solo desconocidos, y
  «Todo al día» (`allClear`) no puede salir mientras `unknown` del resumen pase de 0: hoy sale.
- **Fila de la impresora** (`frontend/pages/PrintersPage.vue`): «Probar el cajón» (`printing.printers.actions.testDrawer`,
  botón de icono con su etiqueta como `aria-label` y título), junto a «Probar», que llama a
  `printing.printer.test_drawer` con `printer_id`; no en la impresora del sistema (`kind = "system"`, el servidor la
  rechaza con `printing.printer_no_drawer`) ni en una inactiva (`printing.printer_inactive`). Al encolarse,
  `printing.printers.drawerTested` con `{name}`; si falla, `printing.printers.testDrawerFailed` con el motivo del
  servidor. La respuesta trae `waits_for_device`, como «Probar». Con el botón, PRINTING-F23 pasa a «hecho» y entra en
  el recorrido `qa/journeys/printing-setup.md`, junto a PRINTING-F05.

## Ya resuelto (fuera de la lista)

- **El ancho del papel en la app nativa**: el trabajo lleva el perfil de su impresora, con su ancho de papel
  (`profile` en la respuesta de `printing.job.claim`), y el dispositivo se lo pasa a `erplora_print` y a
  `erplora_test_print` (`device-printer.ts` de `@erplora/ui`), y la app compone el papel con él. Una versión de
  la app anterior al perfil lo ignora.
- **Buscar en una red sin salida a internet** (PRINTING-F02): desde la 1.1.34 la app barre también la red de cada
  dirección privada del dispositivo (app#17, cerrada por ERPlora/app#19); falta probarlo en un dispositivo.
- **El cliente de `/ws/print`** que recoge y confirma los trabajos: `print-channel.ts` del SDK y
  `device-printer.ts` y `print-host.ts` del shell de `@erplora/ui`, montados por `frontend/components/PrintHost.vue`
  (PRINTING-F18; WORKBOOK, «Contrato con la plataforma», punto 7).
- **La entrada de las apps por erplora.com** que vincula la app nativa al negocio: el SaaS abre el negocio desde
  la app con `?shell=1` (`/shell/`, saas#66) y la app lo vincula (`hub_link.rs`); otro negocio sigue recibiendo
  `not_the_linked_hub`, y la ventana de «Buscar impresoras» lo dice.
- **El puente de la app en `@erplora/ui`** (`nativeBridge` de `@erplora/ui/shell`): `frontend/lib/discovery.ts`
  conserva su `nativeInvoke`, que lee el mismo `window.__TAURI__.core.invoke` y solo necesita eso; no hace falta
  cambio.
- **Nombre del negocio en la hoja de prueba**: no hace falta cambio. `render_test_page` ya pinta
  `business_name` cuando viene en `data` (si no, «ERPlora»); Impresión lo manda desde Facturación
  (`invoice.issuer.get`; la hoja A4 de la impresora del equipo la firma el servidor, con su test). Verlo con
  papel real es del QA en el dispositivo.
