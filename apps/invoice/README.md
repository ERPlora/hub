# Facturación (`invoice`)

Convierte cada venta cobrada en un **documento fiscal numerado** y lo guarda para siempre: el tique (factura
simplificada, F2) de cada cobro, la factura completa (F1) cuando el cliente da su NIF, la factura completa que
sustituye a un tique (F3) y la rectificativa (R1–R5) de cada devolución, anulación o corrección. Es el eslabón
entre Ventas y VeriFactu en la cadena fiscal española: aquí nace el número de serie que luego viaja a la AEAT.
Sirve igual al restaurante y a la peluquería.

- **Estado**: completa: sus 34 flujos están `hecho`; lo que no entra, con su issue, en «Qué queda
  fuera».
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta
  «Para quien lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Peticiones a `@erplora/ui`** que siguen abiertas: [`UI-REQUESTS.md`](UI-REQUESTS.md).

## Qué hace hoy

- **Emitir al cobrar** (F01, F02, F06): Ventas pide el tique o la factura completa dentro del mismo cobro; si no
  se puede (sin emisor, sin permiso, importes que no cuadran), cobra igual y el documento queda «pendiente», con
  reintentos del hub y «Emitir ahora». Una factura por venta, nunca dos números.
- **Emitir a mano y sustituir** (F03, F05): la factura manual con su fecha (hoy o un día anterior), su vencimiento
  opcional y el impuesto del territorio fiscal del negocio (IVA, IGIC o IPSI), y la F3 que sustituye a un tique desde su ficha.
- **Rectificar** (F07–F10): la rectificativa de una anulación (R5 del tique entero), de una devolución entera o
  por diferencias de una parcial (una línea por clave fiscal), y la rectificación a mano (R1–R4) desde la ventana
  o el asistente, con vista previa y confirmación.
- **Numerar** (F11–F15): series por código y año (`TICKET`, `FACT`, `RECT`) que nacen solas, con prefijo, formato
  y siguiente número que se bloquean con el primer documento; numeración con `UPDATE … RETURNING` en la misma
  transacción, sin huecos, y el paso «Tu numeración de facturas» del Inicio.
- **Consultar, imprimir y cobrar** (F16–F20): lista paginada viva con búsqueda y filtros (también las vencidas), ficha con el
  «Justificante VeriFactu», A4 por la impresora del sistema o el diálogo del navegador (nunca sin su QR), «Marcar
  pagada» y la factura vigente de una venta para otras apps.
- **Descargar y enviar** (F24–F26): las facturas emitidas en Excel y cada una en PDF, el mismo A4 con su QR, que imprime el
  servidor; y cada una por correo, con ese PDF adjunto y las respuestas al propietario del negocio.
- **El emisor** (F21): la identidad fiscal del negocio, obligatoria para emitir; el paso «Los datos de tu negocio»
  del Inicio y el aviso «Todavía no puedes facturar» de la campana hasta que está.
- **Hub de plataforma** (F23, parte de Facturación): `invoice.invoice.issue_platform` y sus consultas emiten las
  facturas de ERPlora que manda el SaaS por `/internal/platform/invoices`, en la BD propia de ese hub
  (`manage.py create_platform_hub --execute`); en producción solo se declara listo con el envío real a la AEAT
  abierto. Cada línea trae su descuento (`discount_cents`, sin IVA; `net_cents` ya descontado): la factura
  guarda el precio del plan y el descuento aparte, y un mes gratis de un código promocional es una factura de
  0 € que se emite y se registra como cualquier otra.
- **Presupuestos** (F28–F35): un documento que no es fiscal, con su numeración propia por año (`PRE-<año>-<n>` de
  entrada, prefijo y formato configurables, `UPDATE … RETURNING`) aparte de las series de factura; pendiente, aceptado,
  rechazado o facturado, y caducado cuando pasa su validez sin respuesta. Su lista y su ficha, desde la que se descarga
  en PDF, se envía por correo y, aceptado, se convierte en factura (que se abre al emitirla), entero o por partes; cada
  partida guarda lo que tomó de ella cada factura y, si una se rectifica entera, lo devuelve. No entra en VeriFactu.
- **Modelos** (F39, parcial): el negocio guarda modelos de sus presupuestos y facturas (nombre, color, logo propio,
  bloques y nota al pie) y elige el de los documentos nuevos, por la API y el asistente; un presupuesto o una factura a
  mano hechos por ahí nacen de su modelo, y el A4 de todos sale con su logo y su color. La hoja aún no los usa.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:receipt-outline` (el del módulo actual, `document-text-outline`, está pedido en `UI-REQUESTS.md`), categoría `sales`, gratuita (`premium = False`) |
| Verticales | `hair_salon`, `invoicing` y `restaurant` |
| `requires` | `["tax", "customer"]` |
| Usa de otras apps | la venta que factura o cuya anulación rectifica, con sus líneas (`sale.sale.invoice_source`), la devolución que rectifica (`sale.refund.invoice_source`), `sale.sale.get` (la venta de una factura, como la ve quien pregunta), `sale.refund.get` (una devolución por su id), `sale.sale.record_invoice` y `sale.receipt_code.resolve`; la regla fiscal congelada y `resolve_tax`/`tax_kind_of` de Impuestos; la ficha del cliente de Clientes; la moneda del negocio (`base.business.get`); por nombre y sin requisito, `printing.job.create`, `verifactu.record.by_invoice` y, para las partidas del catálogo, `inventory.product.list`, `service.service.list` y `sale.settings.get`, e `inventory.product.get` y `service.service.get` (el producto o el servicio de una partida, por su nombre, en la tarjeta del asistente) |
| Quién la lee | VeriFactu (el aviso `invoice.invoice.issued` y la factura; `invoice.invoice.create` para su factura de prueba), Ventas (emite dentro de su cobro, anulación y devolución), Ventas e Impresión (`invoice.issuer.get`), la plataforma (los dos pasos del Inicio) |
| Pantallas | `/invoice/invoices` (y la ficha `/invoice/invoices/<id>`), `/invoice/quotes` (y la ficha `/invoice/quotes/<id>`), `/invoice/series` y `/invoice/issuer` |
| Inicio | los pasos «Los datos de tu negocio» (`invoice.issuer.get`, `required=True`) y «Tu numeración de facturas» (`invoice.numbering.status`, recomendado) |
| Operaciones | 53 consultas (`queries/`) y 34 acciones (`services/`), las que abre una pantalla son herramientas del asistente; 62 con ruta en `/api/invoice/…` (`invoice.invoice.owed`, lo que debe cada cliente, que Pedidos de venta lee por su nombre, no tiene ruta ni es herramienta del asistente; `invoice.invoice.downloaded`, las filas de los ficheros de la lista de Facturas, tampoco: la lee la descarga común de listas; sin ruta, pero herramientas del asistente, `invoice.invoice.totals`, lo que suma esa lista, que su franja de cifras lee en vivo, e `invoice.series.preview` e `invoice.quote_numbering.preview`, el siguiente número con lo escrito en la ventana de una serie y en «Numeración de presupuestos», que esas ventanas leen en vivo; `invoice.issuer.sync`, las cuatro del hub de plataforma y las cinco de la entrega de los correos no tienen ruta: solo el sistema; `invoice.customer.reassign`, que pasa los presupuestos y las facturas de una ficha fusionada a la que se queda, tampoco, ni es herramienta del asistente; `invoice.record.get`, que nombra en la tarjeta del asistente el producto o el servicio de una partida, e `invoice.invoice.create_preview`, que dice en la tarjeta de una factura a mano la que va a salir, tampoco, ni las cinco de `queries/said.py`, que buscan la factura, el presupuesto, la venta o el cliente que una acción toma por las palabras dichas, para la tarjeta del asistente y su comprobación; las dos de la página pública del tique, `invoice.public.ticket` e `invoice.public.substitute`, tampoco: se llaman por la puerta pública de `base`, sin sesión) |
| Eventos | 21, `invoice.invoice.{issued,rectified,paid}`, `invoice.series.{created,updated}`, `invoice.issuer.updated`, `invoice.email.{requested,sent,failed}`, `invoice.quote.{created,updated,sent,accepted,rejected,invoiced}`, `invoice.quote_email.{requested,sent,failed}`, `invoice.quote_numbering.updated` e `invoice.template.{saved,deleted}` (`events.py`); reacciona a `sale.sale.completed`, `sale.sale.refunded` y `sale.sale.voided` |
| Migraciones | `0001_initial` … `0026_quote_line_invoicings` |
| Admin | Django admin en `hubs.erplora.com`: series y emisor editables; facturas y líneas en solo lectura, sin alta ni borrado (solo las notas) |

Las decisiones de diseño (el número se gasta al cobrar, el libro de números es la propia factura, la factura de
una venta se construye leyendo la venta, la rectificativa por diferencias…) están en «Para quien lo mantiene» del
WORKBOOK; las de la migración, en la ronda de cierre de Facturación de `PLAN-HUB.md` (raíz de erplora-next).

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/invoice
pnpm test apps/invoice
CI=1 pnpm e2e tests/e2e/invoice-sale.spec.ts tests/e2e/invoice-manual.spec.ts tests/e2e/invoice-series.spec.ts
```

- `test_integration_sale.py`, `test_integration_customer.py`, `test_integration_verifactu.py` y
  `test_integration_printing.py` van contra las apps reales; `test_relay.py`, por el tick real del relay del
  outbox; la numeración y «una por venta», con hilos.
- Además de las tres de arriba: `invoice-pending`, `invoice-assistant`, `invoice-locale-es`,
  `invoice-manual-tax-region`, `invoice-withholding`, `fix-invoice-setup-hooks` y `sale-invoice-chain`.
- Nunca hay red real de la AEAT: VeriFactu solo en el entorno de pruebas (working-rules §15).

## Qué queda fuera

- **hub#500** — El cliente no puede pedir él mismo la factura completa de su tique.
- **hub#501** — El emisor de Facturación no se rellena con los datos fiscales de la cuenta de ERPlora;
  choca con «Dos identidades» de PLAN-SAAS (los datos fiscales del negocio viven en el Hub): contradicción señalada,
  sin elegir.
- Lo que no hace a propósito (enviar a la AEAT, cobrar, recordatorios de impago, el libro registro para la
  gestoría…): «Lo que NO hace, a propósito» del WORKBOOK.
- Los iconos y las piezas compartidas de [`UI-REQUESTS.md`](UI-REQUESTS.md).
