# Workbook — Facturación (app)
Prefijo: INVOICE
Alcance MVP: núcleo
Estado de la app: completa (2026-10-31)
Lo que no entra todavía: ver «Qué queda fuera».

> Manual de usuario y especificación de la app `invoice`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas). Las dudas de diseño se han decidido con el mercado (sección «Decisiones»).

## Para qué sirve y para quién

Facturación hace tus presupuestos y tus facturas, numeradas sin huecos y guardadas para siempre. Una factura se hace a
mano, desde un presupuesto aceptado o, si cobras con Ventas, de cada cobro: el tique, la factura completa cuando el
cliente da su NIF y la rectificativa cuando se devuelve dinero o un documento estaba mal. Aquí buscas y ves tus facturas, emites una a mano, preparas presupuestos, llevas tus series de numeración y
escribes los datos fiscales de tu negocio.

### En detalle

Facturación emite los **documentos fiscales numerados** del negocio y los guarda para siempre: la
**factura** que se hace a mano o desde un presupuesto aceptado y, si se cobra con Ventas, el **tique**
(factura simplificada, F2) de cada cobro, la **factura completa** (F1) cuando el cliente da su NIF, la
**factura completa que sustituye a un tique** (F3) que ya se llevó el cliente, y la **rectificativa**
(R1–R5) cuando se devuelve dinero, se anula una venta o un documento estaba mal. Es el eslabón antes de
VeriFactu en la cadena fiscal española (factura → registro VeriFactu → AEAT): aquí nace el número de
serie que luego viaja a Hacienda. Sirve igual al restaurante, a la peluquería y al negocio que solo
factura, sin TPV (el tipo de negocio «Facturación»): no hay nada propio de un vertical.

### Quién la usa y qué hace cada uno

- El **empleado** consulta sus facturas (las que emitió y las de sus ventas), las imprime, las descarga en PDF, las envía
  por correo, emite una factura a mano, pasa uno de sus tiques a factura completa y marca pagada una de sus facturas;
  también hace presupuestos en su hoja, los cambia, los marca como enviados y apunta si el cliente los acepta o los
  rechaza.
- El **responsable**, además, ve las facturas de todos, las descarga en Excel, rectifica y lleva las series de
  numeración y la de los presupuestos.
- El **propietario** y el **administrador**, además, configuran el **emisor** (la identidad fiscal del
  negocio que sale en cada factura) y los **datos de cobro** (cómo se paga una factura hecha a mano).
- La **gestoría** ve las facturas de todos y las descarga, en Excel o una a una en PDF, sin emitir ni cambiar nada.
- El **sistema**, sin nadie delante, factura cada cobro y rectifica cada devolución y cada anulación.

No cobra ni devuelve dinero (eso es Ventas) ni envía nada a la AEAT ni calcula la huella (eso es
VeriFactu). De una venta no guarda la forma de pago, que vive en Ventas; una factura hecha a mano dice cómo pagarla con
los datos de cobro del negocio.

## Referencia adoptada

Aquí manda la especificación oficial sobre el mercado:

- [RD 1619/2012 (Reglamento de facturación)](https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696):
  factura completa (art. 6: número y serie, fecha de expedición y de operación si es distinta, nombre,
  NIF y domicilio de emisor y destinatario, descripción, base, tipo y cuota por tipo), simplificada
  (art. 7), sustitución del tique por factura completa, y rectificativa con su serie propia, la
  referencia a la factura que corrige y la corrección hecha (art. 15). Series correlativas, una aparte
  para las rectificativas, como recuerda la
  [AEAT](https://sede.agenciatributaria.gob.es/Sede/ayuda/consultas-informaticas/presentacion-declaraciones-ayuda-tecnica/aplicacion-gratuita-verifactu-aeat/emision-facturas.html).
- [SIF / VERI*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu.html)
  (RD 1007/2023, Orden HAC/1177/2024): tipos F1, F2, F3 y R1–R5, rectificativa por diferencias
  (`TipoRectificativa` «I») con importes negativos, inmutabilidad del documento emitido.
- Numeración, contrastada con Odoo, Business Central, NetSuite, Sage 50, Holded, Lightspeed, Toast,
  Shopify, WooCommerce y Square: el número se asigna en la misma operación que guarda el documento,
  una serie por código y año que vuelve a 1 cada 1 de enero, plantilla de formato que se congela con el
  primer número, vista previa del siguiente número sin gastarlo, y la prueba de que no hay huecos.
- El tipo de rectificativa como en el `l10n_es_edi_verifactu` de Odoo: R5 para un tique, R1 («error
  fundado en derecho y art. 80 Uno, Dos y Seis LIVA», la devolución) por defecto en una factura
  completa, y R2–R4 a elegir al rectificar a mano.
- El número fiscal se gasta al **cobrar**, nunca al abrir la cuenta: la cuenta abierta y la precuenta
  no llevan número de serie.

## Antes de empezar

- Al activar Facturación se activan con ella **Impuestos** y **Clientes** (las requiere). **Ventas / TPV** no:
  un negocio que solo hace presupuestos y facturas a mano no carga con el TPV ni con la caja. Al revés, activar
  **Ventas** (o Mesas, Caja, Cocina, Propinas o Pedidos online, que la requieren) activa también Facturación,
  para que cada cobro salga con su tique o su factura.
  **VeriFactu** no se activa sola, pero en España hace falta para que cada factura llegue a la AEAT.
- **El emisor** (razón social, NIF y domicilio del negocio) es obligatorio: **sin él no se emite
  ningún documento** (Facturación → Emisor, INVOICE-F21); hasta entonces, el Inicio lo pide en «Termina de
  configurar tu negocio» con el paso «Los datos de tu negocio» y la píldora «Necesario para facturar», y
  la campana lleva el aviso «Todavía no puedes facturar» en cualquier pantalla, con «Configurar los datos del
  negocio». El emisor se escribe aquí, a mano: no llega de la cuenta de
  ERPlora.
- **«Hoy» es el día del negocio**, en su zona horaria (la de «Ajustes»), no el de Madrid: decide la fecha de
  cada documento y, con ella, el año de su serie; solo una factura hecha a mano puede llevar la de un día anterior
  (INVOICE-F03). Un cobro a las 00:30 del 1 de enero numera en la serie del
  año nuevo, y uno a las 23:30 del 31 de diciembre en Canarias, en la del año que acaba, aunque en Madrid ya
  sea 1 de enero. Una devolución o una anulación llevan como fecha de la operación el día del negocio en que
  se hicieron.
- Las series se crean solas la primera vez que se usan en el año: «TICKET» (tiques, F2), «FACT»
  (facturas completas y sustitutivas, F1 y F3) y «RECT» (rectificativas, R1–R5), con el código como
  prefijo (`TICKET-2026-000001`). La de un año nuevo hereda el nombre, el prefijo y el formato de la del
  año anterior con el mismo código, y la de un año anterior a la creación de la serie (una factura a mano de
  diciembre en una serie creada en enero), los de su primer año. La serie predeterminada lo sigue siendo en el año
  nuevo mientras el negocio no marque otra. La venta numera **siempre** en esas tres; una serie
  con otro código sirve para las facturas hechas a mano (INVOICE-F12). Mientras el negocio no tiene ninguna serie, el Inicio
  recomienda revisarlas con el paso «Tu numeración de facturas» (INVOICE-F14).

Configuración inicial, paso a paso:

1. En **Facturación → Emisor**, escribe la razón social, el NIF y el domicilio del negocio y guarda.
2. Si quieres otro prefijo, otro formato o continuar la numeración de otro sistema, crea **antes de la
   primera venta del año** las series `TICKET` (Tique F2), `FACT` (Factura F1) y `RECT` (Rectificativa
   R1) del año en curso con su «Siguiente número» (INVOICE-F12). Comprueba el «Siguiente número» al
   editarlas (INVOICE-F13).
3. Haz una venta de prueba y comprueba en **Facturación → Facturas** que aparece su tique con el número
   esperado (INVOICE-F01, INVOICE-F16).

## Pantallas

### Facturas
Todas las facturas del negocio: los tiques de cada cobro, las facturas completas y las rectificativas, lo último
emitido arriba. Búscalas por número, cliente o NIF, fíltralas por estado (también las vencidas sin cobrar), tipo, serie, fecha o total, y ábrelas para
verlas, imprimirlas o descargarlas en PDF. Desde cada una la marcas pagada, la rectificas o pasas un tique a factura
completa; con **+** emites una factura a mano. Un empleado ve solo las suyas: las que emitió, las de sus ventas
(las que cobró y las que se le atribuyeron) y lo que rectifica o sustituye a una de ellas; el responsable, el
propietario y el administrador ven las de todos.

#### Detalle
Menú **Facturación → Facturas**. Tabla paginada de 50 en 50 con «Número», «Cliente», «Total», «Estado», «Fecha» y
«Tipo»; cada columna se ordena. En una pantalla estrecha, lo que no cabe se ve al abrir la fila (primero se van el tipo,
la fecha y el cliente, y por último el estado y el total; en el teléfono queda el número, entero en una línea: si los
botones de la fila no le dejan sitio, pasan al «⋮»). Una emitida que no se ha cobrado y cuyo vencimiento ya pasó dice «Vencida» en lugar de «Emitida».
**Descargar**, en la barra de la tabla, guarda la lista tal como está filtrada en Excel, PDF o CSV; para quien ve las
facturas de todos, el Excel es el de la gestoría (INVOICE-F24).
Buscador «Buscar facturas…» (número, nombre o NIF del cliente) y filtros de «Estado»
(«Emitida», que son las no cobradas, vencidas o no; «Vencida», «Pagada» y «Cancelada»),
«Tipo», «Serie», «Origen», «Fecha» (entre dos días) y «Total» (entre dos importes, en la moneda del negocio). Sin ordenar, lo
último emitido sale arriba. Mientras el emisor no está configurado, lo dice una sola vez el aviso «Todavía no puedes
facturar» de la campana («No se podrá emitir ningún tique ni factura hasta que configures esto: Los datos de tu
negocio.» y «Configurar los datos del negocio», que abre **Emisor**; a quien no puede cambiar el emisor, sin botón,
«Esto lo tiene que configurar un administrador.»), sin otro aviso igual en la pantalla. Por fila: «Ver» (también al pulsar la fila), «Marcar pagada» (solo en las
que están «Emitida» o «Vencida» y no son rectificativas) y «Rectificar» (solo en las que no son rectificativas, no
están canceladas ni sustituidas). El botón **+** abre la hoja de una factura nueva (INVOICE-F03); sin permiso
de emitir no aparece, ni tampoco «Marcar pagada». La lista se pone al día sola cuando se emite, se
rectifica o se paga una factura en cualquier dispositivo.
Vacía: «Aún no hay facturas.». Cargando: «Cargando…». Error: el mensaje con «Reintentar». Un rechazo de
una acción de fila sale en un aviso que flota y se va solo, sin mover la tabla.

#### Ficha de factura
Se abre desde una fila de **Facturas** (`/invoice/invoices/<id>`) y es la propia factura: su A4, el que genera el
servidor, el mismo de su PDF: dice lo que dice la factura, con el logo y el color de su modelo de hoy (lo que recibió el
cliente en cada correo se descarga de su línea de «Correo»). Va centrado, en papel blanco con el tema claro y con el
oscuro, con el QR de VeriFactu arriba («QR tributario:» y «VERI*FACTU») si la factura tiene su registro; en una
pantalla más estrecha que la hoja, el A4 entero se encoge al ancho, sin cortarse. En la barra, Atrás, «Factura
{número}» y los botones de solo icono, que dicen su nombre al pasar el ratón: «Copiar enlace», que copia la dirección
de la ficha y avisa «Enlace copiado», «Imprimir / PDF», «Descargar PDF» y, para quien emite facturas, «Enviar por correo» y «Marcar pagada» (este, solo en las que están «Emitida» o «Vencida» y no
son rectificativas); para quien rectifica, «Rectificar» (solo en las que no son rectificativas, no están canceladas
ni sustituidas); y «Factura completa», con su texto, en un tique que no se ha sustituido. En una pantalla estrecha esas acciones
van al «⋮» de la barra.

Encima del A4, la etiqueta de su estado y lo que el A4 no dice: si es una factura completa o una rectificativa de una
factura completa sin NIF del cliente, el aviso «Esta factura no tiene el NIF del cliente: la impresora de tiques no
puede sacarla como factura completa.»; si el último correo no salió, «La factura no se ha enviado por correo» y por
qué; el rechazo de «Marcar pagada»; con **VeriFactu** activa y permiso para ver sus registros, el «Justificante
VeriFactu» en una línea: el estado del registro en la AEAT («Pendiente», «Enviado, sin respuesta», «Aceptado»,
«Aceptado con errores» o «Rechazado»; «Pruebas (AEAT de pruebas)» si es del entorno de pruebas), el «CSV» cuando la
AEAT ya contestó y «Validar en la Agencia Tributaria ↗»; y los documentos con los que se enlaza, cada uno abre el
suyo: «Presupuesto» (del que sale), «Rectifica a», «Sustituye a» / «Sustituida por» y «Rectificativas», con «Pagada
el» y «Correo»: a quién y cuándo se ha enviado cada vez («Enviada a … el …», «Enviando a …» o «No enviada a …»). Cada
envío que salió con su copia lleva el botón de solo icono «Descargar el PDF enviado», que baja el PDF que recibió el
cliente (INVOICE-F43); uno que salió sin ella dice debajo «No se guardó una copia del PDF.».
Cargando: la forma de la hoja con líneas grises. Con VeriFactu, el A4 espera a su registro para salir con su QR y, si
el registro llega después, se vuelve a cargar solo. Si no se puede leer el registro, en lugar del A4, «No se pudo leer
su registro de VeriFactu, y una factura nunca se enseña ni se imprime sin su QR.», y no se imprime. Error al abrir:
«Factura no encontrada» o «No se pudo cargar el detalle»; si el A4 no llega, «No se pudo cargar el documento», el
motivo del servidor si lo da, y «Reintentar».

#### Enviar por correo
Ventana que abre «Enviar por correo» en la ficha. Lleva el desplegable «Enviar a», con las personas del negocio que
tienen correo («Nombre · correo»), quien envía la primera y ya elegida, y la nota «La factura … va adjunta en PDF a la
persona del negocio que elijas, que se la reenvía al cliente.»; «Enviar» (sin nadie a quien, marca el campo y no envía) y «Cancelar».
Con alguna cuenta de la Bandeja de correo, arriba «Enviar desde»; elegida una cuenta, «Enviar a» pasa a ser el campo
«Correo del cliente», con el correo de la ficha del cliente ya puesto (vacío si no lo tiene), que se puede cambiar, y la
nota dice a qué dirección llegan las respuestas. Al enviar se cierra y un aviso dice «Enviando la factura a …».

#### Rectificar
Ventana que abre «Rectificar», desde la fila o desde la ficha. Título «Rectificar {número}», la nota
«Se emitirá una rectificativa (serie RECT) con los importes negados y la factura original quedará
cancelada. Esta operación no se puede deshacer.», el «Tipo de rectificativa» (R1 a R4; en un tique,
siempre R5, sin elegir), el campo «Motivo» (obligatorio), «Emitir rectificativa» (con una rueda que
gira mientras va) y «Cancelar». Tres finales dentro de la misma ventana: el rechazo traducido, el documento
que no se puede rectificar («Una rectificativa no se puede rectificar.», «La factura ya está
cancelada.») y el resultado «Rectificativa {número} emitida. {original} queda cancelada.», cada uno con
«Cerrar».

#### Factura completa (sustituir un tique)
Ventana que abre «Factura completa» en la ficha de un tique. Título «Factura completa del tique
{número}», el buscador de clientes de Clientes (rellena los datos) y «Nombre o razón social», «País»,
«Tipo de documento» (solo fuera de España), «NIF» y «Domicilio», todos obligatorios salvo el tipo.
«Emitir factura completa» y «Cancelar». Al emitir, la ventana se cierra y la ficha abre la F3 nueva.

#### Pedir la factura del tique (página pública)
La abre el cliente, sin cuenta, con el código de su tique (`/p/<negocio>/invoice/<código>`, INVOICE-F04). Título
«Solicita tu factura». Arriba, «Tique {número}» con «Negocio», «Fecha» y «Total». Debajo, «Escribe tus
datos fiscales para obtener la factura completa de este tique.», los mismos campos que en «Factura completa» sin el
buscador de clientes, y «Solicitar factura completa»; si falta el nombre, el NIF o el domicilio al pulsarlo, cada uno lo dice en su campo. Al
pedirla, «Tu factura está lista.» y «Factura {número}» con «Emisor», «Fecha de emisión», «Cliente» y «NIF
cliente», las líneas y los totales como en la ficha, y el botón de solo icono «Imprimir / PDF», que saca la factura en A4 con su QR de
VeriFactu; si ya la había pedido, al abrirla ve esa misma factura con «Ya pediste esta factura. Esta es la misma,
con los datos que diste entonces.». Un rechazo de un campo sale bajo él, y el del servidor encima del botón.
Cargando: «Cargando tu tique…». Error: el motivo del servidor (código que no abre nada, caducado, tique aún sin
registrar o demasiados intentos), con «Reintentar» salvo cuando el código no abre nada o ha caducado; sin respuesta
del servidor, «No se pudo cargar el tique. Inténtalo de nuevo.».

#### Hoja de la factura
La abre **+** en **Facturas** (`/invoice/invoices/new`): una página completa que es la propia factura, la misma hoja del
presupuesto, y lo que se ve es lo que sale en el papel, con el logo y el color de su modelo. El modelo se elige y se guarda
como en la hoja del presupuesto. Arriba, el negocio y «Factura» («Factura simplificada» en una serie
de tiques), «Nº» con «—» hasta que se emite, la «Serie» (cada serie que emite F1 o F2, una vez, mientras la fila de su
último año esté activa; de entrada, la predeterminada o FACT), la «Fecha» (hoy de entrada, y si la hoja sigue
abierta al cambiar de día pasa sola al nuevo mientras no se elija otra; el calendario no deja elegir un día posterior; es también la de la operación), el «Vencimiento» (vacío de entrada; no antes que la fecha), la
«Forma de pago» y el «IBAN» (de entrada, los datos de cobro del negocio; se cambian o se vacían). Debajo, el emisor y el
cliente: el buscador de clientes de Clientes, «Nombre o razón social», «País», «Tipo de documento» (solo fuera de España),
«NIF» y «Dirección», y «A la atención de». La tabla, como en el presupuesto: «Partida», «Sección», «Nota» y «Añadir del catálogo» añaden filas, y
cada partida lleva su descripción, «Cant.» (1 de entrada; admite decimales y el separador de los miles, «1.250,5»), «Precio» (sin impuesto, en la moneda del
negocio y con sus decimales; se lee como en cualquier campo de importe del Hub, también con el separador de los miles,
«1.234,50», y su símbolo o su código alrededor de la cifra no cuentan, como en 12,50 zł) y el tipo, cuya
columna lleva el nombre del impuesto del territorio fiscal del negocio: «IVA %» (21 de entrada), «IGIC %» en Canarias o
«IPSI %» en Ceuta y Melilla, que empiezan en el tipo general de su regla de Impuestos y vacíos si el territorio aún no
tiene regla de su impuesto. Los totales se calculan mientras se escribe; bajo ellos, la «Retención de IRPF» («Sin
retención» de entrada; 15 %, 7 %, 1 % o 19 %), que no sale en una serie de tiques ni en un negocio de fuera de España y,
elegida, añade a los totales lo retenido y el «Total a pagar». El **+** entre los bloques añade un texto con título, la
nota al pie o un anexo; la forma de pago no, porque es la de la factura. «Emitir factura» va en la barra y,
cuando sus botones van al «⋮» (en una pantalla estrecha, o si el título no cabe junto a ellos), abajo, junto al total; está en gris hasta que el negocio ha dicho su moneda. Con algo a medias, encima de la hoja sale
«Hay partes de la factura sin completar.» y cada falta bajo su sitio; un rechazo del servidor sale encima de la hoja, y
bajo su campo cuando es de un campo, y lo escrito se queda. Emitida, se abre su ficha.

### Presupuestos
Los presupuestos que preparas para un cliente antes de hacer el trabajo: su número, el cliente, el total y si está en
borrador, pendiente, aceptado, rechazado, facturado en parte o facturado. Búscalos por número o cliente, fíltralos por
estado o fecha y ábrelos en su hoja, que es el propio documento, para cambiarlos, descargarlos en PDF, enviarlos por
correo o apuntar lo que contestó el cliente; uno aceptado se convierte en factura, entero o por partes. Con **+** escribes
uno nuevo en su hoja. No son facturas: no gastan número de ninguna serie de facturas ni llegan a VeriFactu.

#### Detalle
Menú **Facturación → Presupuestos** (con permiso de ver presupuestos). Tabla paginada de 50 en 50 con «Número»,
«Cliente», «Total», «Estado», «Fecha» y «Válido hasta»; cada columna se ordena. En una pantalla estrecha, lo que no cabe
se ve al abrir la fila (en el teléfono, el total se queda junto al número). Sin ordenar, lo más reciente sale arriba. Buscador «Buscar presupuestos…»
(número o cliente) y filtros de «Estado» («Borrador», los que aún no se han dado al cliente; «Pendiente», que son todos
los que esperan respuesta, caducados o no; «Caducado», «Aceptado», «Rechazado», «Facturado en parte» y «Facturado») y
«Fecha» (entre dos días).
Uno pendiente cuya validez ya pasó dice «Caducado» en lugar de «Pendiente»; uno en borrador dice siempre «Borrador». Por
fila, «Ver» (también al pulsar la fila), que abre su hoja (`/invoice/quotes/<id>`). El botón **+**, para quien hace
presupuestos, abre la hoja de uno nuevo (`/invoice/quotes/new`, INVOICE-F36); el botón de solo icono «Numeración de
presupuestos» de la barra, para quien lleva las series, abre la ventana del mismo nombre (INVOICE-F32). La lista se pone
al día sola cuando se hace, se cambia, se envía o se contesta un presupuesto en cualquier dispositivo.
Vacía: «Aún no hay presupuestos.» con «Haz el primero con +.». Cargando: «Cargando…». Error: «No se pudieron cargar los
presupuestos» con «Reintentar».

#### Hoja del presupuesto
Una página completa que es el propio documento: lo que se ve es lo que sale en el PDF. La abre **+** en **Presupuestos**
para uno nuevo (`/invoice/quotes/new`) o una fila para uno guardado (`/invoice/quotes/<id>`). En la barra, Atrás, el
título («Nuevo presupuesto» o «Presupuesto {número}») y los botones de solo icono, que dicen su nombre al pasar el ratón:
con el presupuesto ya guardado, «Copiar enlace», que copia la dirección de su hoja y avisa «Enlace copiado»; «Descargar
PDF» y, para quien hace presupuestos, «Enviar por correo» (los dos, con el presupuesto ya guardado), «Marcar
como enviado» (solo en borrador), «Marcar como aceptado» y «Marcar como rechazado» (en borrador o pendiente) y «Guardar»,
con su texto, mientras se puede cambiar. Mientras se puede cambiar, también el modelo (INVOICE-F39): en escritorio, un
botón con su nombre, que abre la lista de los modelos guardados con el de la hoja marcado, y el «⋮» («Más opciones de la
hoja»), con «Guardar como modelo» para quien lleva las series; en la tableta, todo en ese «⋮». Sin modelos guardados no hay botón de modelo ni lista. Aceptado o
facturado en parte, para quien también emite facturas, «Convertir en factura», con su texto, que abre la hoja de su
factura. En una pantalla estrecha (el teléfono, o la tableta con el panel del asistente abierto), y en la tableta en
vertical cuando el título no cabe junto a los botones, esas acciones van al «⋮» de la barra, cada una con su icono y su
nombre, con «Modelo», que abre la lista desde abajo, y «Guardar como modelo»; abajo quedan el total y «Guardar» (o
«Convertir en factura»), siempre a la vista. Las
acciones que actúan sobre el presupuesto (el PDF, el correo, enviado, aceptado y rechazado) guardan antes lo escrito; si
no se puede guardar, no siguen y la hoja dice por qué.

Encima de la hoja, la etiqueta de su estado y sus avisos: lo que falta («Hay partes del presupuesto sin completar.», y
cada falta bajo su fila, su bloque o el cliente); el fallo al guardar («No se pudo guardar el presupuesto», el motivo y
«Tus cambios siguen en la hoja.», con «Reintentar»); uno contestado («Aceptado el {fecha}», «Rechazado el {fecha}»,
«Facturado en parte en {números}» o «Facturado en {números}», estos dos con un botón con el número de cada factura que
puedes ver, que la abre, y «Un presupuesto contestado ya no se puede cambiar.»); si el último correo no salió, «El
presupuesto no se ha enviado por correo» y por qué; y, si se ha
enviado alguna vez, «Correo»: a quién y cuándo se ha enviado cada vez («Enviado a … el …», «Enviando a …» o «No enviado
a …»), con el botón «Descargar el PDF enviado» en cada envío que guardó su copia y «No se guardó una copia del PDF.» bajo
el que salió sin ella, como en la ficha de factura.

La hoja es un papel blanco centrado; en el teléfono, a todo el ancho. Arriba, el logo de su modelo o, sin modelos, el del
negocio, si lo hay; el negocio, «Presupuesto», «Nº» («—»
mientras es nuevo), «Fecha» (hoy si no se elige, también si la hoja sigue abierta al cambiar de día) y «Válido hasta» (vacío, dice «30 días desde su fecha»; no antes que la
fecha). Debajo, «Emisor», con el nombre fiscal, el NIF y la dirección del negocio, y «Cliente», con su nombre escrito a
mano o elegido con el buscador de Clientes, cuya ficha pone el nombre, el NIF y la dirección, y «A la atención de». La
tabla lleva «Partida», «Cant.», «Precio», el tipo con el nombre del impuesto del territorio fiscal del negocio («IVA %»,
«IGIC %» o «IPSI %») e «Importe», y debajo los botones «Partida», «Sección» y «Nota», con icono y texto, y, si el negocio tiene
Inventario o Servicios y quien escribe puede ver sus productos o sus servicios, el de solo icono «Añadir del catálogo»,
que abre debajo el buscador «Producto o servicio» y lo cierra al pulsarlo otra vez (INVOICE-F47); cada sección
cierra con su «Subtotal». Bajo la tabla, «Base imponible», cada tipo con su base entre paréntesis y su cuota, y «Total»,
que se recalculan al escribir. Cada fila lleva su asa («Mover {nombre}») y su «⋮» («Más opciones de {nombre}»: «Subir»,
«Bajar», «Duplicar» y «Quitar»; quitar avisa «Fila quitada» con «Deshacer»). En el teléfono, cada partida se lee en tres
líneas, para que un precio y un importe largos se lean enteros: su descripción; debajo, la cantidad por el precio y
el tipo, y al final, a la derecha, el importe.

El **+** entre dos bloques («Añadir un bloque») ofrece «Texto con título», «Forma de pago» (con el título «Forma de pago»
y, de texto, la forma de pago del negocio y «Transferencia bancaria a {IBAN}», de sus datos de cobro), «Nota al pie» (solo
si aún no hay; va siempre bajo los totales, encima del primer anexo) y «Anexo», que enseña «Salto de página». Cada bloque
lleva su asa y su «⋮» («Subir», «Bajar», «Duplicar» y «Quitar», que avisa «Bloque quitado» con «Deshacer»); la nota al
pie, solo «Quitar» («Nota al pie quitada», con «Deshacer»). Arrastrar por el asa reordena lo que va encima de la tabla o
lo que va bajo los totales; para pasar al otro lado de la tabla, «⋮ › Subir» o «⋮ › Bajar», o el teclado: Espacio sobre
el asa lo levanta, las flechas lo mueven, Espacio lo suelta y Escape lo deja donde estaba. En una pantalla estrecha, los
menús salen desde abajo, con «Cancelar».

«Guardar como modelo» abre su ventana: «Guardar en» (solo si la hoja usa un modelo: «Un modelo nuevo», que es como se abre,
o ese modelo, con el botón de solo icono «Quitar el modelo» al lado), «Nombre», «Logo» (el propio del modelo, que se elige,
se cambia o se quita; mientras no lo tiene, debajo sale «El del negocio» con el logo de Ajustes, si lo hay), «Color» y «Usar
en los documentos nuevos». «Guardar» guarda los bloques y la nota al pie de la hoja en el modelo, dice «Modelo {nombre}
guardado» y la cierra; nada se guarda antes. «Quitar el modelo» pregunta «¿Quitar el modelo {nombre}?» («Los documentos que
lo usan pasan al de los documentos nuevos.») y dice «Modelo {nombre} quitado». Salir de la ventana con cambios pregunta
antes.

Guardar uno nuevo dice «Presupuesto {número} creado» y pasa a su página; uno guardado, «Presupuesto {número} guardado».
«Marcar como enviado» dice «Presupuesto {número} marcado como enviado». «Marcar como aceptado» y «Marcar como rechazado»
preguntan antes («¿Marcar {número} como aceptado?», «Un presupuesto contestado ya no se puede cambiar.», con «Marcar
aceptado» o «Marcar rechazado») y, al confirmar, dicen «Presupuesto {número} marcado como aceptado» (o «como
rechazado»). «Descargar PDF» guarda el A4 del presupuesto con su número de nombre (INVOICE-F33); «Enviar por correo» abre
la ventana de la factura (**Facturas** › «Enviar por correo») con la nota «El presupuesto … va adjunto en PDF a la
persona del negocio que elijas, que se lo reenvía al cliente.» y, al enviar, el aviso «Enviando el presupuesto a …»
(INVOICE-F34). Aceptado, rechazado o facturado (en parte o entero), y para quien no hace presupuestos, en lugar de la hoja
sale su A4, el que
genera el servidor, el mismo de su PDF, centrado y en papel blanco (en una pantalla estrecha, encogido al ancho), y no se
cambia. Mientras no hay cambios sin guardar, la hoja se pone al día sola; lo que llega del servidor nunca pisa lo
escrito. Lo que se escribe mientras se guarda se queda en la hoja como un cambio sin guardar, también en uno nuevo al
pasar a su página: lo manda el siguiente «Guardar», y Atrás pregunta antes.
Cargando: la forma de la hoja con líneas grises. Error al abrir: «Presupuesto no encontrado» o «No se pudo cargar el
presupuesto»; en uno nuevo, «No se pudieron leer los modelos», con «Reintentar».

#### Convertir en factura
«Convertir en factura», en la hoja de un presupuesto aceptado o facturado en parte, abre la hoja de su factura
(`/invoice/quotes/<id>/invoice`): la misma de la factura a mano (**Facturas** › «Hoja de la factura»), con el título
«Convertir {número} en factura» y lo que dice el presupuesto. Nada se ha emitido todavía: es un borrador que solo vive
en la hoja. El cliente es el del presupuesto, con el NIF y la dirección de su ficha de Clientes para quien ve las
fichas, y se puede cambiar o quitar (sin ficha, la factura va al cliente escrito y no queda enlazada a ninguna). Trae «A
la atención de», los bloques libres, la nota al pie y las filas del presupuesto: la primera vez, todas; después, lo que
queda por facturar: cada partida con la cantidad que le falta (las ya facturadas del todo no vienen) y cada sección
con sus notas solo si alguna partida suya trae algo; una sección que solo lleva texto viene siempre. Cada partida del
catálogo trae el tipo de IVA que tiene hoy su categoría fiscal, el que tomará la factura, y el total es el de la
factura; si el tipo cambió desde el presupuesto, un aviso encima de la hoja dice «El IVA ha cambiado desde el
presupuesto: el total es el de hoy, el que tendrá la factura, y no el que aceptó el cliente.». Todo se cambia
como en la factura a mano, salvo el modelo, que es el
del presupuesto (INVOICE-F39): el texto, la cantidad, el precio y el tipo de una partida, el título de una sección, una
nota, «A la atención de», la nota al pie y los bloques; se añaden, se mueven o se quitan filas y bloques; y la serie,
las fechas, la forma de pago, el IBAN y la retención. Para facturar solo una parte, se quitan las partidas que no van o
se baja su cantidad; también se puede facturar más de lo que queda, subiendo la cantidad de una partida o añadiendo
filas que no están en el presupuesto. «Emitir factura», el único paso que no tiene vuelta atrás, la emite, un aviso dice
«Factura {número} emitida» y se abre su ficha. Cada partida que viene del presupuesto le cuenta como facturada su
cantidad, aunque se le cambie el texto o el precio, también si se duplica o pasa de lo que le faltaba; una fila nueva no
cuenta en ninguna. El presupuesto queda «Facturado en parte» si a alguna partida le falta algo, y «Facturado» cuando no
le falta nada. Lo que falta y los rechazos se dicen como en la factura a mano, y lo escrito se queda. Atrás vuelve al
presupuesto y, con cambios, pregunta antes. Cargando: la forma de la hoja con líneas grises. Error al abrir:
«Presupuesto no encontrado» o «No se pudo cargar el presupuesto». Si no se puede leer la ficha del cliente, un aviso
dice «No se ha podido leer la ficha del cliente: escribe sus datos.».

#### Numeración de presupuestos
Ventana con el «Prefijo» y el «Formato del número» de los presupuestos de este año, que se elige de la misma lista que el
de una serie o se escribe en «Otro formato», con la ayuda del formato debajo, y «Siguiente número: PRE-2026-000001».
«Guardar» está en gris hasta que algo cambia; al guardar se cierra y un aviso dice «Numeración de presupuestos guardada:
el próximo presupuesto será {número}». Un rechazo sale bajo su campo.

### Series
Las series con las que se numeran tus documentos, cada una con su código, su tipo, su año, su prefijo y el número
por el que va. Se crean solas con tu primera venta: crea o cambia una solo si quieres otro prefijo u otro formato, o
seguir la numeración que traías de otro sistema. Solo la ve quien lleva las series.

#### Detalle
Menú **Facturación → Series** (solo con permiso de llevar las series). Una tabla con «Código» (con su año: «FACT · 2026»), «Nombre», «Tipo», «Prefijo», «Formato» (el primer número
que da, como en la lista al elegirlo: «FACT-2026-000001»), «Nº actual», «Activa» y «Predet.»; buscador «Buscar código, nombre…». En una tableta, el
prefijo y el formato se ven al abrir la fila; en el teléfono, también lo que va después del nombre. **+** abre «Nueva serie de numeración»; «Editar» (o pulsar la fila) abre «Editar serie
{código}» (INVOICE-F12, INVOICE-F13). Sin emisor, lo dice el mismo aviso «Todavía no puedes facturar» de la
campana que en **Facturas**, una sola vez, y ninguno en la pantalla.
«Editar serie {código}» se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la cierra y
deja la lista como estaba. «Nueva serie de numeración» no tiene dirección propia.
Vacía: «Aún no hay series. Se crean solas con tu primera venta; crea una solo para cambiar el prefijo o seguir
la numeración de otro sistema.». Cargando: «Cargando series…».
Error: «No se pudieron cargar las series» con «Reintentar».

### Emisor
Los datos fiscales de tu negocio que salen en cada factura: razón social, NIF y domicilio completo, y si está
inscrito en el ROI. Sin ellos no se emite ningún tique ni factura. Debajo, los datos de cobro: cómo te paga un cliente
una factura hecha a mano. Solo el propietario y el administrador ven esta pestaña y los cambian.

#### Detalle
Menú **Facturación → Emisor**. «Razón social», «NIF», «Domicilio», «Código postal», «Ciudad»,
«Provincia» y «País»; la casilla «Inscrito en el ROI (operaciones intracomunitarias)», apagada de entrada, con
«Tus facturas y tiques imprimirán tu NIF con el prefijo de tu país (ES…). VeriFactu lo sigue recibiendo sin
prefijo.» debajo; y «Guardar». Arriba, si aún no está completo, «Sin el emisor no se puede emitir
ninguna factura.»; si lo mandó la cuenta de ERPlora, «Datos recibidos de tu cuenta de ERPlora el
{fecha}.». Solo lo cambian el propietario y el administrador; al resto, su dirección le
dice «Sin acceso».

Debajo, «Datos de cobro», con la «Forma de pago» (un texto corto, como «Transferencia bancaria»), el «IBAN» y su
propio «Guardar», apagado mientras no hay cambios; al guardar, «Datos de cobro guardados.» (INVOICE-F27).

### Ingresos
Lo que ha entrado en el periodo, sin IVA: las facturas y los tiques emitidos, con las rectificativas restando. Una venta
cobrada en el TPV ya deja su tique o su factura, así que todo está aquí sin sumar las ventas aparte. La ve quien ve las
facturas de todos.

#### Detalle
Menú **Facturación → Ingresos** (también desde el panel «Ingresos de {mes}» del Inicio). Arriba, el periodo: «Este mes»,
«Mes pasado», «Trimestre» y «Año», que queda en la dirección (al recargar o al abrir su enlace sale el mismo), y debajo
los días que cuenta («1–18 de diciembre de 2026»). En la fila en color,
«Ingresos» (sin IVA, con «12 % frente a noviembre» y su flecha), «IVA repercutido» («Total con IVA …»), «Pendiente de
cobro» («3 facturas, con IVA») y «Documentos emitidos» («Tique medio …»). Debajo, «Ingresos por mes» de los últimos 12
meses con el del periodo resaltado, «Por tipo de IVA» (base imponible) y «Mejores clientes» (los cinco con más ingresos
sin IVA). En la barra, el botón de descarga («Descargar en Excel») baja los documentos del periodo como la de **Facturas**;
en el teléfono va al «⋮». Con IGIC o IPSI, cada «IVA» dice el impuesto del negocio.
Cargando: las cifras y los gráficos en gris. Error: cada cifra y cada gráfico con «Reintentar». Sin documentos con
cliente, «Mejores clientes» dice «Ningún documento con cliente en este periodo».

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» (o «Cargando series…») mientras llega el primer resultado; la hoja del presupuesto y la de la factura de un presupuesto, su forma con líneas grises. |
| Vacío | «Aún no hay facturas.» / «Aún no hay presupuestos.» / «Aún no hay series…» (o «Sin resultados» con búsqueda o filtro), con **+** si puede crear. |
| Error | El aviso de la tabla con «Reintentar»; un rechazo de una ventana sale dentro de ella, junto a su campo si es de un campo, y el de la hoja de un presupuesto o de una factura, encima de ella y bajo su fila, su bloque o su campo. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva (`app_inactive`) | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En «Rectificar», «Nueva serie de numeración», «Editar serie», «Factura completa del tique» y «Numeración de
presupuestos», el botón atrás del móvil pregunta «¿Descartar los cambios?» cuando hay algo escrito o elegido sin guardar:
«Seguir editando» conserva lo tecleado y «Descartar cambios» cierra la ventana sin guardarlo. Con la ventana como
se abrió, atrás la cierra sin preguntar; la serie que la ventana elige sola al abrirse y el tipo que llega del
territorio no cuentan como cambio, ni una rectificativa ya emitida: atrás cierra su resultado (BASE-F05).

La hoja del presupuesto pregunta lo mismo al salir con cambios sin guardar, por Atrás, por el menú o por el botón atrás
del móvil: «¿Descartar los cambios?», «Lo que has cambiado en esta pantalla no se ha guardado.», con «Seguir editando»,
que se queda en la hoja, y «Descartar cambios», que sale sin guardar. Sin cambios, o con el presupuesto ya contestado,
sale sin preguntar; el tipo que llega del territorio no cuenta como cambio. La hoja de una factura nueva pregunta lo
mismo; como se abrió, con la serie que elige sola y el tipo que llega del territorio, sale sin preguntar, y una vez
emitida, también. La hoja de la factura de un presupuesto, igual: como se
abrió, con lo del presupuesto y los datos de la ficha del cliente, sale sin preguntar y vuelve al presupuesto.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| INVOICE-F01 | El tique (factura simplificada) que nace al cobrar | hecho — Ventas lo pide dentro del mismo cobro |
| INVOICE-F02 | La factura completa al cobrar a un cliente con NIF | hecho — Ventas lo pide dentro del mismo cobro |
| INVOICE-F03 | Emitir una factura a mano | hecho |
| INVOICE-F04 | El cliente pide la factura completa de su tique | hecho |
| INVOICE-F05 | Pasar un tique a factura completa desde el mostrador | hecho |
| INVOICE-F06 | Una venta cobrada que no se ha podido facturar | hecho |
| INVOICE-F07 | Anular una venta cobrada que ya tiene su tique | hecho — Ventas la pide dentro de la misma anulación |
| INVOICE-F08 | Rectificar una factura a mano | hecho |
| INVOICE-F09 | La rectificativa al devolver una venta entera | hecho — Ventas la pide dentro de la misma devolución |
| INVOICE-F10 | La rectificativa por diferencias al devolver parte de una venta | hecho — Ventas la pide dentro de la misma devolución |
| INVOICE-F11 | Numerar cada documento en su serie y su año | hecho |
| INVOICE-F12 | Crear una serie de numeración | hecho |
| INVOICE-F13 | Cambiar una serie | hecho |
| INVOICE-F14 | Saber si la numeración del año está preparada | hecho |
| INVOICE-F15 | Comprobar que la numeración no tiene huecos | hecho |
| INVOICE-F16 | Buscar una factura | hecho |
| INVOICE-F17 | Ver una factura | hecho |
| INVOICE-F18 | Imprimir o guardar en PDF una factura | hecho |
| INVOICE-F19 | Marcar una factura como pagada | hecho |
| INVOICE-F20 | Dar a otras apps la factura de una venta | hecho |
| INVOICE-F21 | Configurar el emisor | hecho |
| INVOICE-F23 | Emitir las facturas de ERPlora (hub de plataforma) | hecho |
| INVOICE-F24 | Descargar en Excel las facturas emitidas | hecho |
| INVOICE-F25 | Descargar en PDF una factura | hecho |
| INVOICE-F26 | Enviar una factura por correo | hecho |
| INVOICE-F27 | Poner los datos de cobro del negocio | hecho |
| INVOICE-F28 | Hacer un presupuesto | hecho |
| INVOICE-F29 | Cambiar un presupuesto | hecho |
| INVOICE-F30 | Marcar un presupuesto como aceptado o rechazado | hecho |
| INVOICE-F31 | Buscar y ver los presupuestos | hecho |
| INVOICE-F32 | Cambiar la numeración de los presupuestos | hecho |
| INVOICE-F33 | Descargar en PDF un presupuesto | hecho |
| INVOICE-F34 | Enviar un presupuesto por correo | hecho |
| INVOICE-F35 | Convertir un presupuesto aceptado en factura | hecho |
| INVOICE-F36 | Escribir un presupuesto sobre su hoja | hecho |
| INVOICE-F37 | Pasar un presupuesto de borrador a pendiente | hecho |
| INVOICE-F38 | Emitir una factura a mano sobre su hoja | hecho |
| INVOICE-F39 | Guardar y elegir el modelo de los presupuestos y las facturas | hecho |
| INVOICE-F40 | Pedir al asistente partidas y bloques para la hoja abierta | hecho |
| INVOICE-F41 | Pasar a la hoja un presupuesto en PDF, Word o Excel con el asistente | hecho |
| INVOICE-F42 | Cambiar hablando lo que ya está en la hoja | no hecho — el asistente solo cambia lo que sigue propuesto (hub#3106) |
| INVOICE-F43 | Descargar el PDF que recibió el cliente en cada envío | hecho |
| INVOICE-F44 | Ver en el Inicio los ingresos del mes | hecho |
| INVOICE-F45 | Ver el informe de ingresos | hecho |
| INVOICE-F46 | Preguntar al asistente cuánto ha facturado el negocio | hecho |
| INVOICE-F47 | Añadir a un presupuesto o a una factura un producto o un servicio del catálogo | hecho |

### INVOICE-F01 El tique (factura simplificada) que nace al cobrar
Estado: hecho — Ventas lo pide dentro del mismo cobro
Actor: sistema
Pantalla: ninguna
Pasos:
1. El cajero cobra una venta en Ventas como tique, que es lo habitual en barra y en el salón.
2. Al cobrar, Ventas pide a Facturación su factura simplificada (F2), dentro del mismo cobro: sale en la
   serie «TICKET» del año, fechada el día del negocio, con la fecha de operación del cobro, las líneas de
   la venta y el cliente si la venta tenía uno. Cada línea guarda la unidad en que se vendió lo que se vende al
   peso o por medida («0,25 kg» de gambas); una por unidades, ninguna. La factura nace **«Pagada»** (el dinero ya está en la
   caja), con la hora del cobro, y el tique de Ventas ya lleva su número.
3. La factura aparece en **Facturación → Facturas** como «Tique», «Pagada», con «Origen» «Venta del
   TPV».
4. Se comprueba abriéndola: las líneas y el «Total» son los del tique de Ventas, al céntimo.
Entra: la venta cobrada de Ventas (`sale.sale.completed`), leída de la propia venta: sus líneas con
base y cuota ya calculadas, si los precios llevaban el IVA dentro, la regla fiscal congelada de cada
línea y el tipo de documento; el emisor configurado.
Sale: la F2 con su número, la descripción de la operación («Venta {número de la venta}», en español, la
lengua de la AEAT), sus líneas (cada una con su precio unitario sin IVA y antes de descuentos, y el
descuento aparte, sin IVA) y el desglose por clave fiscal (impuesto, régimen, calificación,
tipo y recargo), cerrado **una vez por clave**: lo cobrado no cambia ni un céntimo, pero con el IVA
incluido la base y la cuota de cada tipo se recalculan sobre el total cobrado de ese tipo (base por
división, cuota por diferencia) y se reparten a las líneas, que siguen sumando lo cobrado. Avisa
`invoice.invoice.issued`: VeriFactu crea su registro y Ventas podrá poner el número en su tique.
Si falla: pedir otra vez el documento de la misma venta no crea otro ni gasta número (una factura por
venta, también con dos peticiones a la vez): responde el que emitió el cobro. Si VeriFactu rechaza
su registro (no se podría declarar), no se emite el tique: el cobro queda con el documento «pendiente»,
el motivo a la vista y «Emitir ahora» en Ventas. Sin emisor
configurado, o si los importes no cuadran (una cuota que no corresponde a su tipo, una cuota en una
línea que no es sujeta), Facturación no escribe nada ni gasta número; Ventas cobra igualmente con el
documento «pendiente», a la vista, hasta «Emitir ahora» (INVOICE-F06). Una venta que
ya no existe no se factura. El techo de la simplificada (3.000 €) lo vigila Ventas al cobrar.
Implicados: SALE-F01, SALE-F04, TAX-F18, TAX-F19

### INVOICE-F02 La factura completa al cobrar a un cliente con NIF
Estado: hecho — Ventas lo pide dentro del mismo cobro
Actor: sistema
Pantalla: ninguna
Pasos:
1. El cajero cobra en Ventas eligiendo «Factura», con el nombre, el NIF y la dirección del cliente
   (Ventas no deja cobrar como factura sin los tres).
2. Al cobrar, Ventas pide la factura completa (F1), dentro del mismo cobro: sale en la serie «FACT» del
   año, con el nombre, el NIF, la dirección, el país y el tipo de documento del cliente copiados del
   cobro (o, si el cobro no los trae, de la ficha del cliente), y cada línea con su precio sin IVA y su
   descuento aparte (RD 1619/2012, art. 6.1.f) y, la de un producto al peso, con su unidad, como en INVOICE-F01.
3. Aparece en **Facturas** como «Factura», «Pagada», «Venta del TPV», y su A4, en la ficha, lleva el NIF y la
   dirección del cliente.
Entra: la venta cobrada como factura (`sale.sale.completed` con tipo de documento factura) y los datos
fiscales del cliente que viajan en el aviso.
Sale: la F1 (avisa `invoice.invoice.issued`). Es una copia: editar después la ficha del cliente no la
cambia. Un cliente de fuera de España se declara por su país y su tipo de documento.
Si falla: como en INVOICE-F01. Sin nombre, NIF y dirección del cliente, «Una factura completa necesita
el nombre, el NIF y la dirección del cliente.» y no se emite nada. El destinatario se lee igual que en
cualquier otro documento: un NIF español que no valida, o un NIF extranjero
sin su tipo de documento, se rechaza bajo su campo (422) y no se emite nada. En un **tique** (F2) el
destinatario es opcional: si el NIF de la ficha o del cobro no valida, el tique sale igualmente con el
nombre y sin NIF (queda en el registro de la aplicación), para que nunca quede «pendiente» por eso.
Implicados: SALE-F04, CUSTOMER-F17

### INVOICE-F03 Emitir una factura a mano
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Facturas, Hoja de la factura
Pasos:
1. En **Facturas**, pulsa **+**: se abre la hoja de una factura nueva, la propia factura tal como saldrá en el papel.
2. Arriba, bajo el número, elige la «Serie»: cada serie que emite facturas, F1, o tiques, F2, sale una vez, con el nombre
   de su último año y mientras esa fila esté activa, aunque el año nuevo aún no la haya abierto (se abre sola con su
   primera factura, con el nombre, el tipo y el formato de la del año anterior, o de la de su primer año si la fecha es de
   antes de que se creara); «FACT» y «TICKET» salen aunque el negocio
   aún no las tenga. Empieza en la predeterminada, también en enero, cuando el año nuevo aún no la ha abierto, o en
   «FACT» si no hay ninguna. La hoja se llama «Factura» en una serie de facturas
   y «Factura simplificada» en una de tiques.
3. Deja la «Fecha» en hoy o elige un día anterior (es también la fecha de la operación), y pon el «Vencimiento» si la
   factura se paga más adelante. La «Forma de pago» y el «IBAN» vienen con los datos de cobro del negocio: cámbialos o
   vacíalos si esta factura se cobra de otra manera.
4. Si quieres, busca al cliente en Clientes: rellena nombre, NIF, dirección y país. Escribe o corrige el nombre, el NIF y
   la dirección y, si la factura va dirigida a una persona, «A la atención de». La factura sale con lo que dice la hoja:
   lo que borras no vuelve de la ficha, y el «País» que eliges, también España, gana al de la ficha.
5. Rellena cada partida de la tabla: la descripción, «Cant.» (1 de entrada; hasta tres decimales), «Precio» sin impuesto
   y en la moneda del negocio, y el tipo, cuya columna lleva el nombre del impuesto del territorio fiscal del negocio:
   «IVA %» (21 de entrada), «IGIC %» en Canarias o «IPSI %» en Ceuta y Melilla. Empieza en el tipo general de su regla de
   Impuestos (en Canarias, el de la regla de Canarias); si el territorio aún no tiene regla de su impuesto, está vacío:
   escríbelo tú. «Partida» añade otra, con el mismo tipo de entrada, y «⋮ › Quitar» la quita. La base, el impuesto y el
   total se calculan mientras escribes.
6. Si el cliente te retiene IRPF, elige bajo los totales la «Retención de IRPF»: 15 %, 7 %, 1 % o 19 %. Se calcula sobre
   la base imponible de la factura entera y solo resta de lo que cobras: el IVA y el total no cambian, y la hoja añade lo
   retenido y el «Total a pagar».
7. Pulsa «Emitir factura»; está en gris hasta que el negocio ha dicho su moneda (cada precio se lee en ella). Se abre la
   ficha de la factura emitida, su A4 con su número y la etiqueta «Emitida», y la lista la enseña.
8. El vencimiento, la forma de pago y el IBAN se ven en su A4, el de la ficha, el que se imprime y el de su PDF, y van en
   su correo. Desde el día siguiente al vencimiento, si no se ha cobrado, la lista y la ficha dicen «Vencida», y al
   marcarla pagada, «Pagada».
9. La retención se ve en su A4, después del total: en una factura de 100 € más el 21 % de IVA con retención del 15 %,
   «TOTAL» 121,00 €, «Retención IRPF 15 %» -15,00 € y «Total a pagar» 106,00 €. La lista enseña el total de la
   factura.
10. Con el asistente («hazle una factura a Carpintería Lema por dos horas de trabajo a 50 €»), antes de emitir nada sale
   «¿Ejecutar esta acción?» con los datos de la factura y, en «Lo que va a pasar», la que va a salir: el «Siguiente
   número» de su serie (la dicha o, si no se dice, la misma en que empieza la hoja; no queda reservado), la «Fecha de
   emisión» (hoy si no se ha dicho otra), la «Base imponible», el «Impuesto» y el «Total», calculados como al emitirla,
   y, si lleva retención, la «Retención de IRPF» y el «Total a pagar». Escribe «CONFIRMAR» y pulsa «Ejecutar»: se emite
   esa misma factura. El número es una previsión: si otra factura lo toma antes, con el asistente del servidor no se
   emite nada y la tarjeta vuelve a salir con el siguiente, y con el del navegador la factura sale con el siguiente de
   su serie.
Entra: lo que escribe la persona; el emisor configurado. Por la API o el asistente, el nombre, el NIF, la dirección y el
país que no se dicen son los de la ficha del cliente; uno que llega vacío se queda vacío, y un país vacío es España. La fecha, el vencimiento y la retención se pueden decir
también al asistente («hazle una factura a Carpintería Lema con fecha de ayer y vencimiento a 30 días», «hazle una
factura a Carpintería Lema con retención del 15») y por la API; sin fecha, la factura es de hoy, y sin retención, se
cobra su total. Sin serie, sale en la misma en que empieza la hoja: la predeterminada, también en enero, cuando el año
nuevo aún no la ha abierto, o «FACT» si no hay ninguna o está inactiva. Sin forma de pago ni IBAN, lleva los
datos de cobro del negocio; uno vacío la deja sin él. Sin bloques
ni nota al pie, por la API o el asistente lleva los de su modelo (INVOICE-F39). Por la API o el asistente una línea puede
llevar además la categoría fiscal de Impuestos: entonces su tipo y su calificación son los de la regla
vigente el día de la factura, no el tipo escrito. El tipo escrito es del impuesto del territorio fiscal del negocio
(Impuestos → Ajustes, TAX-F11): en Canarias se declara como IGIC y en Ceuta y Melilla como IPSI. Los caracteres
invisibles que trae un texto copiado de un PDF se quitan solos: la factura se emite como si no estuvieran.
Sale: la factura (F1 en una serie de facturas, F2 en una de tiques), numerada en la serie del año de su fecha, con
esa misma fecha como fecha de operación y con el impuesto calculado encima del
precio, cerrado una vez por tipo y repartido entre las líneas por resto mayor (los conceptos suman el
total impreso), y como descripción de la operación sus conceptos («Curso de corte, Kit de tinte», hasta
500 caracteres); avisa `invoice.invoice.issued`. La forma de pago y el IBAN se guardan con la factura: cambiar después
los datos de cobro no cambia las ya emitidas. El vencimiento, la forma de pago, el IBAN y la retención no se declaran en
VeriFactu: el registro de la factura, su huella y su QR son los mismos con ellos que sin ellos. Hasta que se emite no se
guarda nada: no hay borradores de factura.
Si falla: antes de enviar nada, encima de la hoja, «Hay partes de la factura sin completar.», y cada falta bajo su sitio:
en una serie de facturas, sin el nombre del cliente «Escribe el nombre del cliente o elige su ficha.», sin su NIF «Una
factura necesita el NIF del cliente.» y sin su dirección «Una factura necesita la dirección del cliente.»; una partida a
medias, «Escribe su descripción, su cantidad, su precio y su tipo.»; una cantidad como «2.500», «Esta cantidad se puede
leer de dos maneras: «2.500» tanto puede ser 2500 como 2,5…»; y sin ninguna partida, «Añade al menos una
partida.» bajo la tabla. Una partida en blanco, sin descripción ni precio, no cuenta: al emitir se quita de la hoja.
Con más de 100 filas no se emite, y lo dice encima de la hoja y bajo la tabla: «Caben 100 filas como máximo entre partidas, secciones y notas, y hay 101.».
Lo que rechaza el servidor sale encima de la hoja y, cuando es de un campo, bajo ese campo:
«Ese NIF no es válido.», «Línea 2, precio: Esto no es un importe…», una línea con precio que sale a 0,00, una serie
inactiva, que no emite facturas o, pedida por su id en la API, de otro año que la fecha
(«Esa serie numera otro año…»), una serie que ese año daría los números de otra («La serie EVENTOS ya numera así…»),
una fecha posterior a hoy («La
fecha de una factura no puede ser posterior a hoy.») o anterior a la de la última factura de su serie («La fecha de una
factura no puede ser anterior a la de la última de su serie, que es del 24/11/2026.»), un vencimiento anterior a la fecha
(«El vencimiento no puede ser anterior a la fecha de la factura.»), un IBAN que no es válido («Ese IBAN no es válido.»),
una retención en un tique, pedida por la API o el asistente («Un tique no lleva retención de IRPF: emite una factura (F1)
con los datos del cliente.») o en un negocio de fuera de España («La retención de IRPF es un impuesto español: un negocio
de fuera de España no la practica.»), un tique por encima del límite de Ventas («Por encima de 3.000,00 € no se puede
emitir un tique…», RD 1619/2012 art. 4), o la falta de emisor. Una línea con categoría fiscal (por la API o el asistente)
sin regla vigente en el territorio del negocio se rechaza en el campo de esa línea, con la categoría por el nombre que le
da Impuestos en el idioma de quien mira (p. ej. «Producto — general») y «Crea su regla en Impuestos › Reglas.». Una cuya
categoría fiscal se desactivó en Impuestos se rechaza igual en su línea: ««Sala grande» no se puede vender: su
categoría fiscal «Alquiler» está desactivada. Reactívala en Impuestos › Categorías.». No se
emite nada ni se gasta número, y lo escrito se queda en la hoja. El mensaje de un campo se va en cuanto se corrige ese
campo (también si lo rellena la tarjeta de un cliente, y el del NIF si cambia el país o el tipo de documento), el aviso
que solo señala campos en cuanto se cambia algo, y los dos vuelven si el siguiente intento también se rechaza. Si la
respuesta del servidor no llega (la conexión se corta), encima de la hoja sale «No hemos podido confirmar si la factura
se emitió», «Si pulsas Reintentar no se duplicará.», que lo escrito sigue en la hoja y «Reintentar»: si la factura ya
había salido, se abre esa, sin emitir otra ni gastar número; si no, se emite. Si antes de volver a emitir se cambia algo
y la factura ya había salido, no se emite nada y la hoja dice cuál es: «La factura FACT-2026-000004 ya está emitida, tal
como estaba antes de tus últimos cambios. Ábrela en Facturas: si vuelves a emitir, saldrá otra factura.». Si no se puede
leer el territorio fiscal, la columna del tipo se llama «Imp. %», la partida sale sin tipo y encima de
la hoja se avisa «No se pudo leer el territorio fiscal del negocio: escribe el tipo de cada línea.»; la
factura se emite igual, con el impuesto del territorio. Si la moneda no se puede leer, la hoja lo dice («No se ha podido
leer la moneda del negocio», con el motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Emitir
factura» se enciende. Salir de la hoja con algo escrito pregunta antes «¿Descartar los cambios?». Pedida al asistente,
lo que la emisión rechazaría (una retención en un tique, una fecha posterior a hoy o anterior a la última factura de su
serie, una serie de rectificativas…) no saca la tarjeta: no se emite nada y el asistente dice por qué.
Implicados: TAX-F18, TAX-F21, CUSTOMER-F17, TAX-F11, INVOICE-F16, INVOICE-F17, INVOICE-F18, INVOICE-F23, INVOICE-F27, INVOICE-F38, INVOICE-F39

### INVOICE-F04 El cliente pide la factura completa de su tique
Estado: hecho
Actor: cliente, sin cuenta
Pantalla: Pedir la factura del tique (la página pública del negocio, `/p/<negocio>/invoice/<código>`)
Pasos:
1. El tique, en pantalla y en la impresora de tiques, lleva tras el QR fiscal un segundo QR, con «Escanea para pedir
   tu factura completa» encima y su código debajo, que es también el final de la dirección.
2. El cliente lo escanea con su móvil y, sin iniciar sesión, abre «Solicita tu factura»: ve el negocio, el número,
   la fecha y el total de su tique. Si ya la pidió, ve su factura completa sin volver a escribir sus datos.
3. Escribe su nombre o razón social, su país, el tipo de documento (solo fuera de España), su NIF y su domicilio,
   y pulsa «Solicitar factura completa».
4. Facturación emite la factura completa que sustituye al tique, igual que cuando se pide en el mostrador, y el
   cliente la ve en pantalla con «Tu factura está lista.»; con «Imprimir / PDF» la imprime o la guarda en PDF en A4, con
   el logo y el color con que el negocio saca sus facturas.
Entra: el código del tique y los datos fiscales que escribe el cliente.
Sale: la F3, emitida como el sistema y una sola por tique, como en INVOICE-F05 (avisa `invoice.invoice.issued`). El
código no se gasta: desde entonces abre esa misma F3, hasta que caduca a los cuatro años del cobro.
Si falla: un código que no existe, que está mal escrito o que es de otro negocio, «Este código no abre ningún
tique. Revísalo o pide la factura en el establecimiento.», sin datos de nadie; uno caducado, «Este código ha
caducado: pide la factura en el establecimiento.»; un tique que aún no tiene su documento fiscal, «Tu tique aún
se está registrando. Prueba otra vez en unos minutos.»; diez códigos que no abren nada en una hora desde la misma
conexión, «Demasiadas peticiones. Inténtalo de nuevo en un momento.» hasta que pasa la hora (un código bueno no
cuenta). Con Ventas desactivada en el negocio ningún código abre un tique: sale lo mismo que con uno que no existe, y
cuenta igual. Los datos del cliente se comprueban igual que en el mostrador, con cada rechazo bajo su campo (un NIF
español que no es válido, «Ese NIF no es válido.»), y un tique anulado o devuelto se rechaza igual.
Si el tique ya tiene su factura completa, la página enseña esa misma, sin emitir otra ni gastar número, aunque se
escriban otros datos.
Implicados: SALE-F29, INVOICE-F05, INVOICE-F18, INVOICE-F39

### INVOICE-F05 Pasar un tique a factura completa desde el mostrador
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Ficha de factura, Factura completa
Pasos:
1. El cliente vuelve con su tique y pide la factura a su nombre.
2. En **Facturas**, busca el tique (por su número) y ábrelo.
3. Pulsa «Factura completa», busca al cliente o escribe sus datos (nombre, país, NIF y domicilio) y
   pulsa «Emitir factura completa».
4. Se abre la F3 nueva: «Factura», «Origen» «Sustituye a una factura simplificada» y «Sustituye a» con
   el número del tique; el tique dice «Sustituida por» con el de la F3.
5. Al asistente se le pide la factura de una venta ya cobrada («el cliente del café con leche me pide factura»):
   va por aquí a la primera, sobre el tique de esa venta, y antes de sacar la tarjeta pregunta el nombre, el NIF o
   el domicilio que no traigan ni la frase ni la ficha del cliente.
Entra: el tique (F2) que se sustituye y los datos fiscales del cliente, tal como quedan en la ventana: la ficha solo
rellena lo que no se dice, como en INVOICE-F03.
Sale: la F3 en la serie «FACT» del año, con las líneas y los importes del tique copiados al céntimo
(misma operación) y la misma fecha de operación y, si los tenía, el mismo vencimiento y los mismos datos de cobro, la forma
de pago y el IBAN del tique, aunque el negocio los haya cambiado después (INVOICE-F27); el tique no se toca. Si el tique
estaba pagado, la F3 nace pagada. Avisa `invoice.invoice.issued`. Desde entonces, rectificar o devolver esa venta rectifica
la F3, no el tique.
Si falla: sin nombre, NIF o domicilio, rechazo; un NIF español que no es válido, «Ese NIF no es válido.»
bajo el campo y arriba «Revisa los datos marcados.», que se va en cuanto se cambia algo (y el mensaje del
campo, en cuanto se corrige ese campo, también si lo rellena la tarjeta de un cliente; el del NIF,
también si cambia el país o el tipo de documento) y vuelve si el siguiente intento también se rechaza; un
documento que no es un tique, «Solo un tique (factura simplificada) se puede sustituir por una factura
completa.». Si el tique ya tiene su F3, responde con ella sin emitir otra ni gastar número. Un empleado solo
encuentra sus tiques (los de sus ventas): el de otro no le sale en **Facturas** y la API o el asistente dicen
«Factura no encontrada.»; lo pasa el responsable o el propio cliente con el código de su tique.
Implicados: INVOICE-F04, INVOICE-F23, INVOICE-F27, VERIFACTU-F13

### INVOICE-F06 Una venta cobrada que no se ha podido facturar
Estado: hecho
Actor: sistema, empleado, responsable, administrador, asistente
Pantalla: ninguna
Pasos:
1. Una venta queda cobrada y Facturación no puede emitir su documento al cobrar: falta el emisor, quien
   cobra no puede emitir facturas o los importes no cuadran. Ventas cobra igualmente y deja su
   documento «pendiente»: en **Ventas** la venta lleva «Documento pendiente» y su documento avisa
   «Documento fiscal pendiente» encima del papel.
2. El hub lo vuelve a intentar solo, cada vez más espaciado (unos minutos en total, hasta 8 veces); un
   intento que falla no escribe nada ni gasta número. Si mientras tanto se arregla la causa (por ejemplo,
   se configura el emisor, INVOICE-F21), el siguiente intento emite el documento y la venta deja de estar
   pendiente.
3. Pasados los intentos, o sin esperar a ellos, quien arregla la causa pulsa «Emitir ahora» en esa venta:
   sale su documento y la venta deja de estar pendiente. Por la API o el asistente se pide igual, por el
   número de la venta, a Ventas o a Facturación: en los dos casos la venta lleva su documento en cuanto se
   emite.
4. Si el aviso de esa venta a Facturación ya estaba en Sistema › Eventos caídos, se va de ahí y de la
   campana en cuanto sale su documento, sin reenviarlo ni descartarlo a mano: el hub lo da por entregado y
   no emite otro documento. Lo mismo con el de su anulación o el de cada devolución cuando sale su
   rectificativa.
5. Si todavía no se puede, «Emitir ahora» dice por qué y no cambia nada.
Entra: la venta que espera su documento.
Sale: lo de INVOICE-F01 o INVOICE-F02, fechado el día en que por fin se emite (la fecha de operación
sigue siendo la del cobro); la venta lleva su número desde ese mismo momento (avisa
`invoice.invoice.issued`).
Si falla: anular o devolver una venta cuyo documento espera lo pide antes, en la misma operación; si
sigue sin poder, la anulación o la devolución sigue adelante y los dos documentos quedan «pendientes»: el
hub los reintenta y «Emitir ahora» los emite en orden (INVOICE-F07, INVOICE-F09). Pedir a Facturación la
rectificativa de esa anulación o de esa devolución la deja también en Ventas al momento. Pedir otra vez un
documento que ya salió no emite otro ni gasta número.
Implicados: SALE-F01, SALE-F29, BASE-F43

### INVOICE-F07 Anular una venta cobrada que ya tiene su tique
Estado: hecho — Ventas la pide dentro de la misma anulación
Actor: sistema
Pantalla: ninguna
Pasos:
1. Alguien anula en Ventas una venta cobrada como tique, con su motivo (Ventas no deja anular una venta
   cobrada como factura ni una con devoluciones).
2. Al anular, Ventas pide la rectificativa del tique entero, dentro de la anulación: R5 (rectificativa de simplificada) en la
   serie «RECT» del año, en negativo, con el motivo de la anulación. Si el tique ya se había sustituido
   por una F3, rectifica la F3 (R1).
3. El tique pasa a «Cancelada»; la rectificativa sale con «Origen» «Anulación de la venta».
Entra: la anulación de la venta (`sale.sale.voided`), resuelta desde la propia venta.
Sale: la rectificativa y la original cancelada (avisa `invoice.invoice.issued` y
`invoice.invoice.rectified`); VeriFactu la registra. El aviso repetido no emite otra.
Si falla: si el tique de la venta aún espera, Ventas lo pide antes, en la misma anulación; si sigue sin
poder, la anulación sigue adelante y los dos quedan «pendientes», a la vista, hasta «Emitir ahora»
(INVOICE-F06).
Implicados: SALE-F30

### INVOICE-F08 Rectificar una factura a mano
Estado: hecho
Actor: responsable, administrador, asistente
Pantalla: Rectificar
Pasos:
1. En **Facturas** (fila) o en la ficha, pulsa «Rectificar» en una factura que no sea rectificativa ni
   esté cancelada o sustituida; o pídeselo al asistente («rectifica la factura FACT-2026-000003 porque el
   precio estaba mal») y sigue en el paso 4.
2. Elige el «Tipo de rectificativa» (R1 de entrada: error fundado en derecho y art. 80 Uno, Dos y Seis
   LIVA; R2 concurso; R3 deudas incobrables; R4 resto; un tique siempre R5), escribe el «Motivo» y pulsa
   «Emitir rectificativa» (un segundo clic no emite otra).
3. La ventana dice, por ejemplo, «Rectificativa RECT-2026-000001 emitida. FACT-2026-000003 queda cancelada.». Al
   cerrarla, la original sale «Cancelada» y la lista tiene una «Rectificativa» nueva fechada hoy, con los importes
   y las líneas de la original en negativo y la nota «Rectifica la factura FACT-2026-000003. Motivo: el precio
   estaba mal».
4. Con el asistente, antes de emitir nada te enseña la rectificativa que va a nacer: la factura que
   rectifica (número, fecha y cliente), el tipo (R1 de entrada, R5 si es un tique), el motivo, el
   siguiente número de la serie «RECT» del año (no queda reservado: lo toma al emitirse), la fecha de
   hoy, sus líneas y la base, los impuestos y el total en negativo; si la factura llevaba retención, también lo que se
   deja de retener y lo que se devuelve, y si ya tenía rectificativas por diferencias, lo que queda por rectificar de
   ella.
5. En esa misma respuesta, sin que tengas que volver a pedírselo, sale «¿Ejecutar esta acción?» con el
   «Número» de la factura y el «Motivo» y, en «Lo que va a pasar», la rectificativa que va a nacer: el «Tipo de rectificativa» por su nombre, nunca solo
   por su código («Rectificativa: resto de causas (R4)»; también si el asistente lo pide al rectificar), el
   «Siguiente número» de la serie (tampoco queda reservado) y la «Base imponible», el «Impuesto» y el «Total»
   en negativo, con la moneda del negocio. Escribe «CONFIRMAR» y pulsa «Ejecutar». Se emite esa misma rectificativa,
   a tu nombre, igual que desde la ventana: en **Facturas** la original sale «Cancelada» y hay una
   «Rectificativa» nueva fechada hoy.
6. Si pulsas «Cancelar», no se emite nada: la factura sigue «Emitida» y el asistente dice que no se hizo.
Entra: la factura elegida, el tipo y el motivo, en la ventana o dichos al asistente. La fecha la pone el
servidor: el día del negocio.
Sale: la rectificativa numerada en la serie «RECT» del año, con el emisor y el cliente de la original,
su desglose en negativo y sus líneas en negativo (la cantidad lleva el signo; el precio no); si la original llevaba
retención, la misma en sentido contrario («Total a pagar» en negativo es lo que se cobró); la
original pasa a «Cancelada» (avisa `invoice.invoice.issued` y `invoice.invoice.rectified`). No mueve
dinero ni caja. Si la original ya tenía rectificativas por diferencias (devoluciones parciales), esta
rectifica exactamente lo que queda, con una línea por clave fiscal a su propio tipo. Si la original salió de un
presupuesto (o es la F3 que sustituyó a un tique que salió de uno), lo que facturó de cada partida vuelve a quedar por
facturar en él (INVOICE-F35).
Si falla: dentro de la ventana, traducido. Sin motivo, «Escribe el motivo de la rectificación.» bajo el motivo,
que se quita en cuanto se escribe y vuelve si se pulsa otra vez sin él. Una fecha que no es la de hoy (API o asistente): «Una
factura rectificativa lleva la fecha del día en que se emite…» y no se emite nada. Sobre una
rectificativa o una cancelada, la ventana solo dice por qué. Sobre un tique sustituido, «Este tique ya
se sustituyó por una factura completa: rectifica la factura completa.». Dos rectificaciones a la vez
de la misma factura: la segunda espera a la primera y se rechaza sin gastar número. Sin permiso no
aparece la acción. Al asistente, sobre una rectificativa, una cancelada o un tique sustituido te dice
por qué con esos mismos avisos y no sale la confirmación; si otra rectificativa se emite entre la vista
previa y tu confirmación, la tuya no se emite: sale otra vez la confirmación con el número siguiente, y
se emite con él cuando la confirmes; si otro dispositivo rectifica esa factura antes de que
confirmes, no se emite otra: sale «La factura ya está cancelada.».
Implicados: SALE-F31, INVOICE-F38, INVOICE-F35

### INVOICE-F09 La rectificativa al devolver una venta entera
Estado: hecho — Ventas la pide dentro de la misma devolución
Actor: sistema
Pantalla: ninguna
Pasos:
1. Alguien devuelve en Ventas una venta cobrada entera, de una vez.
2. Al devolver, Ventas pide la rectificativa, dentro de la devolución: la factura de esa venta entera en
   negativo, en la serie
   «RECT» del año, fechada el día del negocio, con las líneas de la original en negativo y el motivo de
   la devolución. R5 si la original es un tique; R1 si es una factura completa.
3. La original pasa a «Cancelada»; la rectificativa aparece en **Facturas** con «Origen» «Devolución de
   la venta» y «Rectifica a» la original.
Entra: la devolución de Ventas (`sale.sale.refunded`), leída del propio documento de devolución: la
venta, el importe y si cierra la venta. La factura original se busca por la venta (su F3 si el tique se
sustituyó), nunca por lo que diga el aviso.
Sale: la rectificativa y la original cancelada (avisa `invoice.invoice.issued` y
`invoice.invoice.rectified`).
Si falla: la misma devolución dos veces es un solo documento, un solo número. Si el documento de la
venta aún espera, Ventas lo pide antes, en la misma devolución; si sigue sin poder, la devolución sigue
adelante y los dos quedan «pendientes», a la vista, hasta «Emitir ahora» (INVOICE-F06).
Implicados: SALE-F31

### INVOICE-F10 La rectificativa por diferencias al devolver parte de una venta
Estado: hecho — Ventas la pide dentro de la misma devolución
Actor: sistema
Pantalla: ninguna
Pasos:
1. Alguien devuelve en Ventas una parte de una venta cobrada.
2. Al devolver, Ventas pide una rectificativa por diferencias por el importe devuelto: en negativo, en
   la serie «RECT» del año. Si volvieron artículos, el importe se reparte **solo entre sus claves
   fiscales** (devolver el champú al 21 % no toca el menú al 10 %); si solo volvió dinero, entre todas las
   claves en proporción. Lleva **una línea por clave**, a su propio tipo, con lo que volvió de esa clave
   («2 × Champú, 1 × Cera»; lo que se vende al peso, con su unidad: «0,25 kg × Gambas») o, sin artículos, el
   motivo. El A4 y el PDF escriben cada cantidad en el idioma en que se leen («0.25 kg» en inglés), también
   en las ya emitidas. La original sigue «Pagada» o «Emitida».
3. Cada devolución siguiente emite la suya sobre lo que queda; la que cierra la venta se lleva
   exactamente lo que queda, y entonces la original pasa a «Cancelada».
4. Con la venta devuelta entera, la original y sus rectificativas suman cero al céntimo, tipo a tipo.
Entra: la devolución de Ventas (`sale.sale.refunded`), como en INVOICE-F09.
Sale: una rectificativa por documento de devolución; la original se cancela solo cuando queda a cero. Ventas
resta de su cifra de impuesto y de su base lo que restó cada rectificativa (SALE-F28).
Si falla: la misma devolución dos veces es un solo documento, y nunca se rectifica más de lo que queda
de la original.
Implicados: SALE-F31, SALE-F28

### INVOICE-F11 Numerar cada documento en su serie y su año
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Cada vez que se emite un documento (tique, factura, sustitutiva o rectificativa), Facturación toma
   la serie de su código y del año de su fecha (el día del negocio o, en una factura manual, el que se haya elegido);
   si no existe, la crea en ese momento con el contador a 0, heredando nombre, prefijo y formato de la del año anterior
   con ese código, o de la del primer año de la serie si la fecha es de antes (o, la
   primera vez, con el código como prefijo). Si la del año anterior era la predeterminada, la del año nuevo también lo
   es, salvo que el negocio ya haya marcado otra.
2. Sube el contador de esa serie en uno y escribe el número con el formato de la serie (sin formato,
   `TICKET-2026-000001`) en la misma operación que guarda el documento. Una serie sin prefijo propio numera con su
   código: un número nunca empieza por el guion («-2026-000001»).
3. El 1 de enero, a la hora del negocio, el siguiente documento abre la serie del año nuevo y vuelve a 1
   (o al «Siguiente número» que se le haya fijado).
Entra: el código de serie que toca (TICKET para los tiques, FACT para las facturas completas y las
sustitutivas, RECT para las rectificativas; en el alta manual, la serie elegida) y la fecha del documento.
Sale: el número del documento. El número entra en la huella encadenada de VeriFactu.
Si falla: si la emisión se rechaza o falla, no se guarda nada y el contador no sube: no queda hueco.
Dos cobros a la vez en la misma serie esperan uno al otro y reciben números seguidos; dos documentos de
la misma serie no pueden llevar el mismo número («El número {número} ya existe en la serie {código}…»: pasa si una serie
de otro año usa un formato sin el año). Si la serie que tocaría abrir daría los números de otra ese año (OBRAS numera con
«O» y EVENTOS ya usa «O» en el año nuevo), no se abre ni se emite nada, y se dice cuál los da, como al crearla
(INVOICE-F12): «La serie EVENTOS ya numera así (O-2027-000001): elige otro prefijo u otro formato.». Crea la serie de ese
año con otro prefijo y vuelve a emitir. Lo que enseña el siguiente número antes de emitir dice lo mismo.
Implicados: INVOICE-F12, INVOICE-F35

### INVOICE-F12 Crear una serie de numeración
Estado: hecho
Actor: responsable, administrador
Pantalla: Series
Pasos:
1. En **Facturación → Series**, pulsa **+**: se abre «Nueva serie de numeración».
2. Escribe «Código» (mayúsculas, dígitos, guion o guion bajo), «Nombre», «Tipo de factura» (de F1 a R5),
   «Año» (de entrada, el del negocio), «Prefijo» (vacío = el código), si quieres «Formato del número» y
   «Siguiente número» (1 de entrada; otro para continuar la numeración de otro
   sistema). Elige «Activa» y «Serie predeterminada». El formato se elige de una lista que dice el número
   que saldría con el prefijo y el año: «FACT-2026-000001», el de entrada, «FACT-2026-0001», «FACT/2026/0001»
   o «FACT20260001». Todos llevan el año y el prefijo, para que no se repitan números entre años ni entre
   series. «Otro formato» abre un campo donde se escribe con los marcadores que salen debajo.
3. Pulsa «Crear serie». La ventana se cierra y la serie aparece con «Nº actual» uno menos que el
   siguiente número y, en «Formato», el primer número que da: el que decía la lista o, con «Otro formato», el suyo,
   nunca sus marcadores. Si se le pide al asistente, su tarjeta dice el «Formato del número» igual: «ZEV-2026-0001».
Entra: lo que escribe la persona.
Sale: la serie; si se marcó predeterminada, la que lo era ese año deja de serlo. Para que la usen las
ventas y las devoluciones, el código tiene que ser TICKET, FACT o RECT; con otro código, sirve para el
alta manual (si su tipo es F1 o F2).
Si falla: un código vacío o con otra forma, un formato sin el año o sin marcador de secuencia, con un
salto de línea, o un prefijo o formato con tildes, con símbolos como º o ª o con los signos " ' < > = (el prefijo
«L'ALZ»), salen bajo su campo (el número viaja a VeriFactu, que solo admite letras sin tilde, cifras y signos sencillos,
y ninguno de esos cinco); el código con otra forma, como con un signo de interrogación,
dice qué admite, «Usa solo letras sin tilde, números, guiones (-) y guiones bajos (_), empezando por una letra o un
número.», también al asistente, que no saca tarjeta; unos números que con la secuencia más ancha
pasarían de 60 caracteres, «Los números de esta serie no cabrían en 60 caracteres…» bajo el prefijo o el
formato; unos números que ya da otra serie ese año (el mismo prefijo con el mismo formato, aunque la secuencia lleve
otras cifras), «La serie TIENDA ya numera así (F-2026-000001): elige otro prefijo u otro formato.» bajo el prefijo o el
formato, también si esa serie aún no ha nacido ese año (TICKET, FACT y RECT nacen con su código de prefijo; otra, con
el de su año anterior o, en un año anterior a su creación, con el de su primer año); un código que ya existe ese año,
«Ya hay una serie con ese código ese año.». Cada campo
rechazado, también el tipo de factura, se marca en rojo con su mensaje debajo y arriba sale «Revisa los
datos marcados.»; el mensaje y la marca de un campo se van en cuanto se corrige ese campo (el de un
código o unos números repetidos, también al cambiar el código, el año, el prefijo o el formato), el aviso de
arriba en cuanto se cambia algo, y vuelven si el siguiente intento también se rechaza.
Implicados: INVOICE-F11, INVOICE-F23, INVOICE-F32

### INVOICE-F13 Cambiar una serie
Estado: hecho
Actor: responsable, administrador
Pantalla: Series
Pasos:
1. En **Series**, pulsa «Editar» en la fila (o la fila entera): se abre «Editar serie FACT». Esa ventana tiene su
   propia dirección: con **Copiar enlace** se manda a otra persona que lleve las series, que la abre tal cual, y el
   atrás la cierra.
2. Cambia «Nombre», «Activa», «Serie predeterminada» y, mientras la serie no haya emitido nada,
   «Prefijo» (si se deja vacío, vuelve a ser el código), «Formato del número» y «Siguiente número». «Código», «Tipo de
   factura» y «Año» están bloqueados y lo dice «El código, el tipo y el año no cambian una vez creada la serie.», bajo el
   tipo. Un formato de la lista sale elegido; otro sale en «Otro formato», escrito en su campo. «Nombre»
   dice lo mismo que la lista: una serie creada sola sale en el idioma de quien la mira («Facturas» en español,
   «Invoices» en inglés) y, si no se toca, guardar no lo cambia. Si se le pide al asistente, su tarjeta dice el formato
   nuevo por el primer número que da.
3. Mira «Siguiente número»: es exactamente el número que llevará el próximo documento con lo que hay escrito en la
   ventana, calculado por el servidor sin gastarlo. Cambia en cuanto cambias el prefijo, el formato o el siguiente
   número, antes de guardar; con algo que la serie rechazaría, dice «—».
4. Pulsa «Guardar»; la ventana se cierra y la tabla se pone al día.
Entra: la serie elegida y los cambios.
Sale: la serie cambiada; los números ya emitidos no cambian. La predeterminada lo sigue siendo los años siguientes,
hasta que se marque otra o se le quite. Una serie inactiva deja de ofrecerse (y se
rechaza) en el alta manual; las ventas siguen numerando en TICKET, FACT y RECT.
Si falla: con la serie ya usada, prefijo, formato y siguiente número están bloqueados y lo dice «Esta
serie ya ha emitido facturas, así que su prefijo, su formato y su siguiente número ya no se pueden
cambiar: el número forma parte de la cadena de VeriFactu. Crea una serie nueva si necesitas otros.». Un prefijo o un
formato con los que la serie daría los números de otra se rechazan bajo su campo, como al crearla. Dos
series que ya compartían números de antes siguen emitiendo y se pueden cambiar en lo demás. El enlace de una serie que
ya no existe dice «Esa serie de numeración no existe.» y deja la lista; a quien no lleva las series, su dirección le
dice «Sin acceso».
Implicados: INVOICE-F23

### INVOICE-F14 Saber si la numeración del año está preparada
Estado: hecho
Actor: propietario, responsable, administrador, asistente
Pantalla: Inicio, Series
Pasos:
1. En el Inicio, mientras el negocio no tiene ninguna serie, «Termina de configurar tu negocio» muestra el
   paso «Tu numeración de facturas» con la píldora «Recomendado»: «Antes de emitir tu primer tique o tu
   primera factura, revisa el prefijo con el que saldrán tus números de factura. Si vienes de otro sistema,
   continúa su numeración en vez de empezar otra vez por el 1.». Solo lo ve quien lleva las series.
2. «Configurar» abre **Facturación → Series**. Si quieres otro prefijo, otro formato o seguir la numeración de
   otro sistema, crea allí las series del año; si no, no hace falta hacer nada: las series se
   crean solas con el primer documento.
3. En cuanto el negocio tiene su primera serie, creada a mano o nacida con el primer documento, el paso queda
   «Hecho» sin recargar, y sigue hecho los años siguientes (la serie de un año nuevo hereda la del anterior).
4. El asistente o la API preguntan además si la numeración del año está preparada: la respuesta dice el año
   del negocio y cuántas series ordinarias (F1, F2, F3), de rectificativas (R1–R5) y predeterminadas tiene ese
   año, cuántas tiene en total, y si ese año ya tiene al menos una ordinaria y una de rectificativas. Sin
   series no falta nada: el asistente contesta lo mismo que **Series**, que se crean solas con la primera
   venta y que solo hace falta crear una para cambiar el prefijo o el formato, o para seguir la numeración
   de otro sistema.
Entra: las series del negocio.
Sale: nada; solo se lee (ni el Inicio ni la pregunta crean ninguna serie).
Si falla: nada que fallar; un negocio recién creado tiene el paso pendiente (recomendado) y, preguntado, el
asistente dice que aún no hay series y que se crearán solas con la primera venta.
Implicados: INVOICE-F23

### INVOICE-F15 Comprobar que la numeración no tiene huecos
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: ninguna (asistente o API)
Pasos:
1. Pide al asistente si la numeración tiene huecos, o el libro de números de una serie.
2. Sin huecos, la respuesta es que no falta ninguno; con huecos, dice la serie, el año, el último número
   que sí está y cuántos faltan seguidos.
3. El libro dice qué número se dio a qué documento y cuándo.
Entra: los documentos emitidos.
Sale: nada; solo se lee.
Si falla: el libro es la propia factura (el número se asigna en la misma transacción que la guarda, así
que un número sin documento no puede existir). El hueco que se ve es el de un «Siguiente número» que se
saltó números, o uno que nunca se usó; antes del primer número de una serie no cuenta como hueco.
Implicados: ninguno

### INVOICE-F16 Buscar una factura
Estado: hecho
Actor: empleado (sus facturas), responsable y administrador (las de todos)
Pantalla: Facturas
Pasos:
1. Abre **Facturación → Facturas**.
2. Escribe en «Buscar facturas…» un número, un nombre de cliente o un NIF; o filtra (estado, tipo,
   serie, origen, fecha, total); o pulsa una columna para ordenar. El estado «Pendiente de cobro» deja las emitidas que
   quedan por cobrar: no las rectificativas, ni un tique sustituido por su factura completa (lo que se debe es la
   factura), ni lo que ya cobró erplora.com. El estado «Vencida» deja las pendientes de cobro cuyo vencimiento ya pasó,
   en el día del negocio. Al ordenar por «Estado», las vencidas salen seguidas.
3. La tabla enseña las que casan, de 50 en 50; lo último emitido, arriba. Un empleado solo ve las suyas:
   las que emitió él y las de sus ventas (las que cobró y las que se atribuyeron a su ficha de Personal), y
   lo que sigue a una de ellas: la factura completa que sustituyó a un tique suyo y la rectificativa de
   cualquiera de ellas, aunque la emita el responsable. El responsable, el propietario y el administrador ven
   las de todos.
4. Encima de la tabla, tres cifras dicen lo que suma la lista con su búsqueda y sus filtros, menos el estado:
   «Facturado», el total con IVA de sus documentos (las rectificativas restan, y la factura completa que sustituye
   a un tique de la misma lista no se suma otra vez); «Pendiente de cobro», lo que queda por cobrar de ellos, sin lo
   que retiene el cliente; y «Vencido», la parte de eso cuyo vencimiento ya pasó. Cada cifra dice cuántas facturas
   son, las mismas que deja en la lista su estado. Tocar «Pendiente de cobro» deja en la lista las pendientes de cobro,
   y «Vencido», las vencidas; «Facturado», o tocar otra vez la cifra marcada, las enseña todas. Sale marcada la cifra
   de lo que enseña la lista. En el teléfono cada cifra va en su propia fila, con el importe entero. Quien no ve los
   totales del negocio (un empleado) suma solo las suyas.
5. Pulsa «Ver», o la fila, para abrirla. **Descargar** guarda la lista en Excel, PDF o CSV: en los tres, la
   columna «Total» suma lo que dice «Facturado», salvo que filtres por estado, que esa cifra no lo cuenta. En el PDF y
   el CSV, la columna «Estado» dice lo mismo que la tabla: una factura vencida es «Vencida» también allí.
Entra: las facturas del hub que la persona ve.
Sale: nada; solo se lee. Las cifras se mueven solas al emitir, cobrar o rectificar una factura.
Si falla: sin resultados, «Sin resultados»; con un error, el mensaje y «Reintentar»; si las cifras no se pueden leer,
cada una lo dice con «Reintentar», y la lista sigue. El total se lee como
en cualquier campo de importe del Hub y como en las demás listas («1.000,50», «1,000.50», «2 500» y
«12,50 €» filtran); uno que no se puede leer lo dice bajo su campo con las palabras del campo de importe
(«Esto no es un importe. Escribe una cifra, por ejemplo 12,50.», «Este importe no puede ser negativo.» o, con
«1.000» en euros, «Este importe se puede leer de dos maneras…»), y una fecha final anterior a la inicial,
«La fecha final no puede ser anterior a la inicial.»; ninguno de los dos filtra.
Implicados: INVOICE-F03, INVOICE-F19, INVOICE-F24, INVOICE-F45

### INVOICE-F17 Ver una factura
Estado: hecho
Actor: empleado (sus facturas), responsable y administrador (las de todos)
Pantalla: Ficha de factura
Pasos:
1. En **Facturas**, abre la factura. La que acabas de emitir a mano en su hoja se abre sola al emitirla.
2. Lee su A4, el mismo que sale en su PDF, con el logo y el color de su modelo de hoy: el emisor, la fecha y, los que
   tenga, el vencimiento, la forma de pago y el IBAN, a quién se factura (si es de fuera de España, con el nombre de
   su país, no su código) y a la atención de quién, las filas en el orden de su hoja (con su precio sin IVA y antes de
   descuentos y, si alguna lo tiene, el descuento sin IVA; la de un producto al peso, con la cantidad en su unidad y
   el precio de esa unidad: «0,25 kg» a «29,08 € / kg»), el desglose y los totales (y, si lleva retención, lo retenido
   y lo que se cobra), y con VeriFactu, arriba, el QR de su registro.
3. Con **VeriFactu**, lee encima el «Justificante VeriFactu»: el estado del registro en la AEAT, su «CSV» cuando la
   AEAT ya contestó y «Validar en la Agencia Tributaria ↗», que abre la página de la AEAT de ese registro (en la app
   instalada, en el navegador del dispositivo).
4. «Presupuesto», «Rectifica a», «Sustituye a», «Sustituida por» y las rectificativas abren el documento enlazado. Si no
   puedes abrirlo (el presupuesto, para la gestoría), lees su número sin enlace.
5. **Copiar enlace**, en la barra, copia la dirección de la ficha para mandarla a otra persona, que la abre tal cual si
   puede ver esa factura.
6. Atrás regresa a la lista.
Entra: la factura y su A4 y, con VeriFactu, su registro.
Sale: nada; solo se lee. La ficha se pone al día sola si mientras tanto se paga, se rectifica o la AEAT
contesta, y el A4 se vuelve a cargar solo si su registro llega después de abrirla.
Si falla: «Factura no encontrada» o el motivo del fallo; si el A4 no llega, «No se pudo cargar el documento», con
«Reintentar». Sin VeriFactu, sin registro todavía o sin permiso para verlo, la ficha sale sin el justificante. Si no se
puede leer el registro de una factura que lo tiene, no se enseña su A4: «No se pudo leer su registro de VeriFactu, y
una factura nunca se enseña ni se imprime sin su QR.». En la app instalada, si no puede abrir la página de la AEAT, «No
se ha podido abrir esa página. Inténtalo de nuevo.». Una factura que la persona no ve (la de otro, para un empleado) no
se abre, tampoco por su número: «Factura no encontrada», como una que no existe. Lo que rectifica o sustituye a una
suya es suyo, así que sus enlaces se abren.
Implicados: INVOICE-F03, INVOICE-F18, INVOICE-F25, VERIFACTU-F19, INVOICE-F38

### INVOICE-F18 Imprimir o guardar en PDF una factura
Estado: hecho
Actor: empleado (sus facturas), responsable y administrador (las de todos)
Pantalla: Ficha de factura
Pasos:
1. En la ficha, pulsa «Imprimir / PDF».
2. Con **Impresión** y una impresora del sistema activa con la función Recibo, la factura en A4 va a esa
   impresora, con el QR de VeriFactu si tiene su registro, y se lee, por ejemplo, «Enviado a
   Oficina.». Si ahora ningún dispositivo imprime esa impresora, el aviso dice que la factura espera en su cola hasta
   que el que está junto a ella esté encendido y dado de alta en Impresión → Dispositivos: «En la cola de Oficina, pero
   ahora ningún dispositivo está imprimiendo: …», nunca «Enviado a …».
3. Si no (sin Impresión encendida, sin impresora del sistema, o si no se pudo leer su registro de VeriFactu
   para esa impresora), el dispositivo imprime el A4 de la ficha, el que genera el servidor, el mismo de su PDF: se abre
   el diálogo de impresión del dispositivo (el del navegador o, en la app instalada, su pantalla de impresión: el
   diálogo del sistema, con la impresora o «Guardar como PDF», y el trabajo llamado, por ejemplo, «Factura
   FACT-2026-000003») con ese A4 solo, con sus márgenes, sin nada de la pantalla que lo rodea: con VeriFactu, arriba el
   QR del registro con «QR tributario:» y «VERI*FACTU»; el logo y el color de su modelo o, sin modelos, el logo del
   negocio y el color de siempre; el emisor, con su NIF-IVA si está inscrito en el ROI, la fecha
   y, los que tenga, el vencimiento, la forma de pago y el IBAN, a quién se factura y a la atención de quién, las filas en
   el orden de su hoja (las partidas, las secciones con su subtotal y las notas), los bloques libres antes de la tabla o
   después de los totales, el desglose por tipo, los totales, si lleva retención lo retenido y lo que se cobra, y la nota
   de lo que rectifica. Una fila no se parte entre dos páginas y el subtotal de una sección no empieza solo una página.
   «Imprimir / PDF» espera a que el A4 haya llegado: con VeriFactu, el A4 espera a su registro y nunca sale sin su QR.
4. En el idioma de quien imprime; en el dispositivo, como su A4 y su PDF, la que emitió la cuenta de ERPlora sale en el
   de su pagador. Un documento de una venta sale como «Copia» (el original fue el papel del cobro); uno emitido desde
   Facturación, como original.
5. En la impresora del sistema, en el diálogo del dispositivo y en el PDF, el QR de VeriFactu mide de 30 a 40 mm de
   lado sin contar su margen blanco, como pide la AEAT (Orden HAC/1177/2024, art. 21.1).
Entra: la factura y sus líneas.
Sale: el papel; la factura no cambia. Cada pulsación, un papel.
Si falla: «No se pudo imprimir la factura». Si no se puede leer el registro de VeriFactu de una factura que lo tiene, la
ficha no tiene A4 que imprimir y lo dice (no se imprime sin su QR). Si la app instalada no abre su pantalla de impresión, el
aviso dice por qué tras dos puntos («…: esta versión de la app de ERPlora no puede imprimir; actualízala»,
«…: el servicio de impresión del dispositivo no se abrió»…). La de otro, para un empleado, ni se imprime ni
se descarga: la API y el asistente dicen «Factura no encontrada.». Pedida al asistente, solo se hace si una impresora
del sistema la recibe; si no, su recibo dice «No se hizo, falló: Imprimir en Facturación.» con el motivo, «Ninguna
impresora del sistema recibe esta factura: ábrela para imprimirla o guardarla en PDF.» o, si no se puede leer su
registro, «No se pudo leer su registro de VeriFactu, y una factura nunca se imprime sin su QR.». Si la impresora la
recibe pero ningún dispositivo encendido imprime su cola, el asistente dice que queda en la cola de esa impresora y que
saldrá cuando un dispositivo dado de alta la imprima, nunca que la ha impreso.
Implicados: PRINTING-F08, VERIFACTU-F19, BASE-F97, BASE-F109 (el archivo fiscal de una baja guarda este A4 en PDF), INVOICE-F03, INVOICE-F21, INVOICE-F25, INVOICE-F27, INVOICE-F38, INVOICE-F39, PRINTING-F24, BASE-F134

### INVOICE-F19 Marcar una factura como pagada
Estado: hecho
Actor: empleado (sus facturas), responsable y administrador (las de todos), asistente
Pantalla: Facturas, Ficha de factura
Pasos:
1. En **Facturas** (fila) o en la ficha, pulsa «Marcar pagada» en una factura «Emitida» o «Vencida»; o pídeselo al
   asistente («marca como cobrada la FACT-2026-000001», «la factura de Carpintería Lema ya está pagada»)
   y sigue en el paso 4.
2. Confirma en «¿Marcar FACT-2026-000001 como pagada?» («El cobro se registra con la fecha y la hora de
   ahora.») con «Marcar pagada», o vuelve con «Cancelar».
3. La factura pasa a «Pagada» y la ficha enseña «Pagada el» con la fecha y la hora del negocio, en su zona horaria.
4. Con el asistente sale «¿Ejecutar esta acción?» con la factura por su número; pulsa «Ejecutar» y pasa a
   «Pagada» igual que desde la pantalla, o «Cancelar» y no cambia nada.
Entra: la factura elegida.
Sale: el estado «Pagada» y la fecha de pago (avisa `invoice.invoice.paid`). Ningún importe cambia y la
caja no se toca. Con retención, la factura se da por pagada con lo que dice «Total a pagar»: lo retenido lo ingresa el
cliente en Hacienda.
Si falla: si mientras tanto alguien la pagó o la rectificó, «Esta factura no se puede marcar como
pagada: solo se puede con una factura emitida que aún no esté pagada. No se ha cambiado nada.». La de
otro, para un empleado, «Factura no encontrada.», sin cambiar nada. Las
facturas que nacen de una venta ya nacen pagadas y una rectificativa no se paga: no ofrecen la acción.
Implicados: INVOICE-F23

### INVOICE-F20 Dar a otras apps la factura de una venta
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Otra app pregunta qué factura nació de una venta.
2. Facturación contesta con el documento vigente de la venta (su F3 si el tique se sustituyó): número,
   tipo, serie, fecha, emisor, cliente, total y estado.
Entra: la venta (su id o su número).
Sale: los datos de la factura; solo se lee.
Si falla: si la factura aún no existe, contesta que no hay. Con la sesión de una persona, solo contesta de una
venta que ve: la de otro, para un empleado, «Esa venta no existe.».
Implicados: SALE-F29

### INVOICE-F21 Configurar el emisor
Estado: hecho
Actor: propietario, administrador
Pantalla: Inicio, Facturas, Series, Emisor
Pasos:
1. Mientras no hay emisor, el Inicio muestra en «Termina de configurar tu negocio» el paso «Los datos de tu
   negocio» con la píldora «Necesario para facturar»: «Razón social, NIF y domicilio: sin ellos no puedes
   emitir una factura.». Lo ven todos; «Configurar» solo quien puede cambiar el emisor, y a los demás les dice
   «Esto lo tiene que configurar un administrador.».
2. Pulsa «Configurar» en ese paso, abre **Facturación → Emisor**, o pulsa «Configurar los datos del negocio» en el
   aviso «Todavía no puedes facturar» de la campana, que sale en cualquier pantalla mientras no hay emisor (a quien
   no puede cambiar el emisor, el aviso le dice «Esto lo tiene que configurar un administrador.», sin botón).
3. Escribe «Razón social», «NIF», «Domicilio», «Código postal», «Ciudad», «Provincia» y elige el «País»
   (España de entrada). Si el negocio está inscrito en el Registro de Operadores Intracomunitarios, enciende
   «Inscrito en el ROI (operaciones intracomunitarias)»; el NIF se sigue escribiendo sin prefijo.
4. Pulsa «Guardar», que se enciende al cambiar algo: encima sale «Emisor guardado.», el aviso desaparece de la
   campana y el paso del Inicio queda «Hecho», sin recargar y también en los demás dispositivos. Lo que se cambia
   mientras se guarda se queda como se escribió, sin guardar hasta el siguiente «Guardar».
5. También se le puede pedir al asistente («pon los datos fiscales de la empresa en las facturas: Bar Lema SL,
   B12345674, Calle Mayor 10, 28013 Madrid»). Antes de guardar, su tarjeta enseña cada dato con el nombre de su
   campo y el país por su nombre en el idioma de quien lo pide, como el selector de Emisor («País: España»,
   «Country: Spain»), nunca su código. Al escribir «CONFIRMAR», se guarda igual que con «Guardar».
Entra: lo que escribe la persona.
Sale: el emisor, que se copia en cada documento que se emita desde ahora (los ya emitidos no cambian);
avisa `invoice.issuer.updated`. Con «Inscrito en el ROI» encendido, la factura en pantalla, su A4 (PDF), el tique
y la cuenta imprimen el NIF con el prefijo del país del emisor («NIF: ESB12345674»), también en las ventas
nacionales, y la hoja de un presupuesto y la de una factura nueva lo enseñan igual en el emisor; apagado, el NIF
tal cual. Un documento ya emitido se reimprime como salió. El registro de VeriFactu y
el QR siguen siempre con el NIF sin prefijo.
Si falla: sin razón social, NIF o domicilio, «Este campo es obligatorio.» bajo su campo; un NIF español que no
es válido, «Ese NIF no es válido.». La página va al primer campo marcado, aunque quede lejos de «Guardar». El motivo de un campo se quita en cuanto se corrige ese campo y vuelve si el
siguiente intento también se rechaza; un rechazo sin campo sale encima de «Guardar» y se quita con el primer
cambio.
Implicados: INVOICE-F18, SALE-F21, SALE-F29, BASE-F97

### INVOICE-F23 Emitir las facturas de ERPlora (hub de plataforma)
Estado: hecho
Actor: sistema (la cuenta de ERPlora)
Pantalla: ninguna (la emite la cuenta; se ve en Facturas)
Pasos:
1. Antes de cobrar con dinero real, la cuenta pregunta al hub de plataforma si está listo: lo está con su emisor
   y VeriFactu y, en producción, solo mientras el envío real a la AEAT está abierto en el servidor
   (VERIFACTU-F08). Si no, contesta «no listo» con el motivo y la cuenta no cobra. En pre no cambia nada:
   registra en pruebas y cobra con claves de prueba.
2. Un cliente paga su suscripción; la cuenta de ERPlora numera su factura (`ERP-2026-00123`, abonos en
   `ERPR`) y la manda, firmada, al hub de plataforma de ERPlora.
3. Facturación la emite tal cual llega, con el número y la fecha de la cuenta (ninguna serie del hub
   cuenta para ella), con ERPlora como emisor y el pagador de ese día como destinatario, y VeriFactu sella
   su registro en la misma operación. Contesta «emitida» con su QR. Una línea con descuento (un código
   promocional) lleva el precio del plan y el descuento aparte; un mes gratis es una factura de 0 €, que se
   emite, se registra y se imprime como cualquier otra.
4. La cuenta pregunta después cómo va: «emitida» mientras el registro va a la AEAT, y «aceptada»,
   «aceptada con errores» o «rechazada» cuando contesta (con su código y su mensaje).
5. El PDF es el mismo A4 de INVOICE-F18 en el idioma del pagador, con el QR de VeriFactu («QR
   tributario:», «VERI*FACTU») desde que se emite, el mismo que contesta con «emitida»: la AEAT da la factura por
   emitida cuando existe su registro y lleva el QR, sin esperar a su respuesta. El correo con el PDF que la cuenta
   manda al pagador en cuanto la oye «emitida» ya lo lleva. Sin registro todavía («emitiéndose») no hay QR. El
   precio y la fecha que Stripe escribe dentro del texto de una línea salen como los escribe el idioma del documento
   («1 × ERPlora Hub - Starter (a 29,99 €/mes)», «Tiempo restante en ERPlora Hub - Starter después del 4 de
   diciembre de 2026» en español), aunque la línea guarda, y su registro de VeriFactu declara, el texto tal como
   llegó («(a €29.99/mes)», «después del 04 Dec 2026»).
6. En el negocio de ERPlora, `ERP` y `ERPR` son solo de la cuenta: nadie numera en ellas a mano, las crea ni las
   cambia (INVOICE-F12, INVOICE-F13), y no salen al hacer una factura (INVOICE-F03), en **Series** ni al preguntar
   por la numeración (INVOICE-F14). Las ventas y las facturas hechas a mano van en las series del negocio («TICKET»,
   «FACT», «RECT» o las que cree), en la misma cadena de VeriFactu. Una factura de la cuenta se corrige en la cuenta,
   con su abono: aquí no se ofrece «Rectificar» (INVOICE-F08) ni «Factura completa» (INVOICE-F05).
7. En **Facturas** (INVOICE-F16), una factura de la cuenta sale como lo que es: «Origen» «erplora.com» y «Pagada»,
   porque la cuenta solo la manda cuando el cliente ha pagado; abonada entera, «Cancelada». Su abono dice también
   «erplora.com» y, como toda rectificativa, «Emitida». Su ficha (INVOICE-F17) dice el mismo estado. Ninguna ofrece
   «Marcar pagada» (INVOICE-F19). La lista filtra y ordena por ese mismo estado, y el filtro «Origen» no las da por hechas a mano: se
   buscan por su serie.
8. Quién entra en ese negocio y cómo es HUBS-F39 (erplora.com); que no tiene plan ni compra nada, BASE-F11 y BASE-F40.
Entra: la factura de la cuenta: su número, su fecha, sus importes, cómo tributa, el pagador, sus líneas
(cada una con su descuento) y, en un abono, la factura que corrige.
Sale: la factura, con la referencia de la cuenta (avisa `invoice.invoice.issued`; un abono, además,
`invoice.invoice.rectified`), y su registro de VeriFactu.
Si falla: la misma factura otra vez (o dos entregas a la vez) contesta lo que ya hay, sin escribir nada;
un abono de una factura que no llegó se rechaza; por encima de 400 € sin el NIF del pagador se rechaza; una
factura que no sigue el contrato se rechaza con su motivo; un rechazo de VeriFactu deshace la factura
entera; en producción con el envío real a la AEAT cerrado, «no listo»: «El envío real a la AEAT está cerrado en
este servidor: las facturas de ERPlora no le llegarían.», y la cuenta no cobra. Por la ventana, la API, el
asistente o una automatización, elegir, crear o cambiar una de esas dos series, o dar a otra un prefijo o un formato
que imprima sus números (`ERP-2026-00123`), «Las series ERP y ERPR las numera erplora.com: usa otra serie.»;
rectificar o sustituir una factura de la cuenta, «Esta factura la emitió erplora.com y allí se corrige, en su serie
ERPR: aquí no se puede corregir a mano.»; marcar pagada una factura de la cuenta o su abono, el rechazo de INVOICE-F19.
No se escribe nada ni se gasta número.
Implicados: VERIFACTU-F13, INVOICE-F03, INVOICE-F05, INVOICE-F08, INVOICE-F12, INVOICE-F13, INVOICE-F14, INVOICE-F16,
INVOICE-F17, INVOICE-F19, HUBS-F39 (erplora.com), BASE-F11, BASE-F40

### INVOICE-F24 Descargar en Excel las facturas emitidas
Estado: hecho
Actor: propietario, administrador, responsable, gestoría, asistente
Pantalla: Facturas
Pasos:
1. En **Facturación → Facturas**, filtra la lista por lo que quieras: normalmente la fecha, entre el primer y el último
   día del mes o del trimestre; también vale por estado, tipo, serie, origen, total o una búsqueda.
2. Pulsa **Descargar** en la barra de la tabla y elige **Excel** (el PDF y el CSV llevan las columnas de la tabla, como los
   de toda lista).
3. Se descarga un fichero de Excel, por ejemplo «facturas-2026-10.xlsx», con las facturas que la lista deja (todas,
   no solo las de la página), de la más antigua a la más nueva. Una fila por factura y tipo de impuesto: «Número»,
   «Fecha», «Cliente», «NIF», «Base imponible», «Tipo %», «Cuota» y «Total». Una factura con tres tipos tiene tres
   filas, cada una con su parte; en la columna «Total», la suma de las filas de una factura es su total, y la suma de
   toda la columna es la cifra «Facturado» de la lista (con un estado elegido, la de lo descargado). Si alguna lleva recargo de equivalencia, salen también «Tipo de
   recargo %» y «Cuota de recargo»; si alguna lleva retención de IRPF, «Retención %», «Retención» (en negativo, repartida
   por la base entre las filas de la factura) y «Total a pagar», que en las demás es su total. La moneda es la del negocio y
   las cifras son números.
4. La rectificativa sale con su importe en negativo y la factura que corrige, con el suyo, tal como las cuenta la lista.
   La factura completa que sustituye a un tique del mismo fichero sale en una sola fila sin importes, con el número del
   tique en la columna «Sustituye a»: la venta se suma una vez, en el tique. Si la lista deja fuera el tique, la factura
   lleva sus importes, como en «Facturado». La columna solo sale si hay alguna. El CSV, el PDF y el Excel de quien solo ve
   sus facturas hacen lo mismo: la factura va sin importe y con el número de su tique en «Sustituye a», detrás de las
   columnas de la tabla, y su columna «Total» suma también «Facturado».
5. Lo mismo se puede pedir al asistente («descárgame en Excel las facturas de octubre para la gestoría»): el fichero
   queda bajo su respuesta, con «Descargar» y su nombre.
Entra: las facturas que la persona ve y que la lista filtra.
Sale: el fichero; nada cambia. Sin ninguna factura, sale el fichero solo con las cabeceras.
Si falla: a quien no ve las facturas de todos, el Excel de **Descargar** es el de toda lista, con las columnas de la
tabla, y la API de este fichero le responde que no tiene permiso; si el negocio está ocupado u otro fallo
lo impide, un aviso lo dice y se puede volver a pulsar.
Implicados: INVOICE-F16, INVOICE-F45, BASE-F112, BASE-F138

### INVOICE-F25 Descargar en PDF una factura
Estado: hecho
Actor: empleado (sus facturas), responsable, administrador, propietario y gestoría (las de todos), asistente
Pantalla: Ficha de factura
Pasos:
1. En **Facturas**, abre la factura y pulsa «Descargar PDF».
2. Se descarga un fichero que se llama como la factura, por ejemplo «FACT-2026-000003.pdf»; si el número lleva una barra
   u otro signo que un fichero no admite, en su lugar va un guion. En la app instalada queda en Descargas y un aviso
   dice dónde.
3. Es el A4 que enseña la ficha y que saca «Imprimir / PDF», con su logo y su color, y dice lo mismo: emisor, fecha y,
   los que tenga, «Vencimiento», «Forma de pago» e «IBAN», «Facturar a» con «A la atención de» y, si el cliente es de
   fuera de España, el nombre de su país en el idioma del documento, las filas en el orden de su hoja (las partidas
   con sus descuentos, las secciones con su subtotal y las notas), los bloques libres antes de la tabla o después de
   los totales, el desglose por tipo con su recargo, los totales, la retención y «Total a pagar» si la lleva, lo que
   rectifica y las notas. Con VeriFactu, arriba va el QR del registro, con «QR tributario:» y «VERI*FACTU», que se
   puede escanear. El texto se puede seleccionar y buscar. Una factura larga sigue en más páginas, con la cabecera de
   las líneas en cada una y los totales al final; una fila nunca se parte entre dos páginas y el subtotal de una
   sección va con su última partida, nunca solo al principio de una página.
4. Sale en el idioma de quien la descarga, como su A4 en la ficha; la que emitió la cuenta de ERPlora, en el de su
   pagador. Un documento de una venta sale como «Copia», igual que en la ficha y al imprimirla.
5. Lo mismo se puede pedir al asistente («descárgame el PDF de la FACT-2026-000003»): el fichero queda bajo su
   respuesta, con «Descargar» y su nombre.
Entra: la factura, sus líneas y, con VeriFactu, el QR de su registro.
Sale: el fichero; la factura no cambia y el fichero no se guarda en el Hub. Mientras se hace, el botón da vueltas y
se llama «Preparando…».
Si falla: un aviso dice «No se ha podido descargar el PDF» y por qué, y se puede volver a pulsar. Si no se puede leer el
registro de VeriFactu de una factura que lo tiene, «No se pudo leer su registro de VeriFactu, y una factura nunca se
imprime sin su QR.»; si el servidor no puede hacerlo, «El PDF no se puede hacer ahora mismo. Inténtalo más tarde.». La
de otro, para un empleado, no se descarga, tampoco por la API ni con el asistente: «Factura no encontrada.».
Implicados: INVOICE-F17, INVOICE-F18, INVOICE-F23, INVOICE-F27, VERIFACTU-F19, BASE-F112, INVOICE-F38, INVOICE-F39,
INVOICE-F43

### INVOICE-F26 Enviar una factura por correo
Estado: hecho
Actor: empleado (sus facturas), responsable, administrador y propietario (las de todos), asistente
Pantalla: Ficha de factura
Pasos:
1. En **Facturas**, abre la factura y pulsa «Enviar por correo».
2. En **Enviar a**, elige a una persona del negocio: la ventana ofrece las que tienen correo, empezando por quien envía,
   y propone a quien envía (quien no ve los datos de contacto del equipo solo se ve a sí mismo). Esa persona la recibe y
   se la reenvía al cliente: desde la dirección de ERPlora la factura nunca sale a una dirección escrita a mano, para que
   nadie pueda mandar correo en nombre de ERPlora a desconocidos. Si quien envía tiene acceso a alguna cuenta de la
   Bandeja de correo, la ventana ofrece antes **Enviar desde**: «ERPlora, en nombre del negocio», como hasta ahora, o una
   de sus cuentas; con una cuenta, la ventana propone el correo de la ficha del cliente (el que escribas vale para este
   envío y no cambia la ficha), la factura sale desde ella como un correo nuevo de la bandeja y la respuesta del cliente
   cae en su conversación.
3. Pulsa «Enviar». La ventana se cierra y la ficha dice «Enviando a …» hasta que sale; entonces dice «Enviada a …» con el
   día y la hora, sin que haya que hacer nada más.
4. A quien la recibe (la persona elegida o, desde una cuenta del negocio, el cliente) le llega un correo en el idioma del
   negocio (el de la factura, si lo tiene guardado) con el número, la fecha, el vencimiento, la forma de pago y el IBAN si
   los lleva, y el total, o el «Total a pagar» si lleva retención, y con la factura adjunta en PDF: el mismo fichero de
   «Descargar PDF», con el QR de su registro de VeriFactu.
5. Lo envía ERPlora (noreply@erplora.com) en nombre del negocio, salvo que se elija una cuenta. Si se contesta, la
   respuesta llega al correo de la cuenta del propietario.
6. Se puede volver a enviar las veces que haga falta, a la misma persona o a otra: la ficha guarda cada envío, con el
   último arriba, y el PDF que llevaba, que su botón «Descargar el PDF enviado» baja tal como salió.
7. Lo mismo se puede pedir al asistente («mándame por correo la FACT-2026-000003»), que la envía a quien se lo pide o a la
   persona del negocio que le digan y, antes de enviarla, enseña a qué dirección va y pide confirmación.
Entra: la factura y a quién va: desde la dirección de ERPlora, una persona del negocio (sin ella, quien envía); desde una
cuenta del negocio, una dirección (sin ella, la de la ficha del cliente).
Sale: un correo y su línea en la ficha. La factura, su registro de VeriFactu y su estado no cambian. Si se vuelve a
enviar la misma petición tras un fallo de la red, el cliente no lo recibe dos veces.
Si falla: una dirección mal escrita sale bajo su campo y no se envía nada. Desde la dirección de ERPlora, una dirección que
no es de nadie del negocio tampoco: «Desde la dirección de ERPlora el correo solo va a alguien del negocio, que lo
reenvía.», bajo su campo; si nadie del negocio tiene correo, la ventana lo dice («Nadie del negocio tiene un correo al que
enviarlo.») y no deja enviar. Si el correo no puede salir, la ficha no dice
que se ha enviado: dice «No enviada a …» y, arriba, «La factura no se ha enviado por correo» con el motivo: «El correo no
se ha podido enviar ahora mismo. Vuelve a intentarlo en unos minutos.», «Esa dirección no acepta el correo. Revísala y
vuelve a enviarlo.», «Esa dirección ya no es de nadie del negocio. Elige a otra persona y vuelve a enviarlo.» (dejó el
negocio antes de que saliera), que no se puede hacer su PDF o leer su registro de VeriFactu, o que no se ha podido
confirmar. Se
envía otra vez con el mismo botón; solo no se repite. Que el buzón del cliente lo devuelva después no se sabe aquí. Si la
cuenta del propietario no tiene correo, no se envía y lo dice; una demo no envía correos. Un negocio envía como mucho 50
correos por hora, porque todos comparten el buzón de envío de ERPlora; el siguiente no se envía y dice «Este negocio ya
ha enviado todos los correos que puede enviar en una hora. Vuelve a intentarlo más tarde.». La de otro, para un
empleado, no se envía: «Factura no encontrada.». La gestoría ve los envíos y no envía. Una cuenta de la bandeja que ha
dejado de aceptar su contraseña no envía: «La dirección desde la que se iba a enviar ha dejado de aceptar su contraseña.
Corrígela en los Ajustes de la Bandeja de correo y vuelve a enviarlo.»; una cuenta de Microsoft, que no tiene contraseña
en el Hub, que ha perdido su permiso tampoco: «La dirección desde la que se iba a enviar ha perdido el permiso de
Microsoft. Vuelve a iniciar sesión con Microsoft en los Ajustes de la Bandeja de correo y vuelve a enviarlo.»; una
dirección desde la que ya no se puede enviar sale bajo su campo: «No puedes enviar desde esa dirección.». Lo que sale desde una cuenta del negocio no cuenta en los 50
por hora ni pide el correo del propietario.
Implicados: INVOICE-F17, INVOICE-F25, INVOICE-F27, CUSTOMER-F16, VERIFACTU-F19, INVOICE-F38, INVOICE-F39,
EMAIL_INBOX-F20, INVOICE-F43

### INVOICE-F27 Poner los datos de cobro del negocio
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Emisor, Hoja de la factura
Pasos:
1. Abre **Facturación → Emisor** y baja a «Datos de cobro».
2. Escribe la «Forma de pago», un texto corto que lee el cliente («Transferencia bancaria», «Bizum al 600 000 000»), y el
   «IBAN» de la cuenta donde cobras. Los dos son opcionales: se puede poner uno, los dos o ninguno.
3. Pulsa su «Guardar»: sale «Datos de cobro guardados.». El IBAN se guarda sin espacios y en mayúsculas, y se enseña
   en grupos de cuatro, también en la factura («ES91 2100 0418 4502 0005 1332»).
4. Desde ahora, la hoja de cada factura nueva los trae puestos en su «Forma de pago» y su «IBAN», y en cada una se pueden
   cambiar o vaciar. Las facturas ya emitidas no cambian.
5. También se le puede pedir al asistente («pon en las facturas que se pagan por transferencia al ES91 2100 0418 4502 0005
   1332»): su tarjeta enseña lo que va a guardar y, al confirmar, se guarda igual que con «Guardar». Uno vacío quita el
   dato; lo que no se dice se queda como estaba.
Entra: lo que escribe la persona.
Sale: los datos de cobro del negocio, que copia cada factura hecha a mano desde ahora; avisa `invoice.issuer.updated`, y
la pantalla se pone al día sola, también en los demás dispositivos. La factura completa que sustituye a un tique lleva los
del tique (INVOICE-F05). Las facturas de una venta del TPV, que ya están pagadas, los tiques del cobro y las facturas que
emite erplora.com no los llevan. No se declaran en VeriFactu.
Si falla: un IBAN que no es válido (un país que no existe, una longitud que no es la de su país o los dígitos de control
que no cuadran) sale bajo su campo, «Ese IBAN no es válido.», y no se guarda nada; el motivo se quita en cuanto se cambia
ese campo. Quien no puede configurar el emisor no ve la pestaña, y por la API o el asistente se le dice que no tiene
permiso.
Implicados: INVOICE-F03, INVOICE-F05, INVOICE-F18, INVOICE-F21, INVOICE-F25, INVOICE-F26

### INVOICE-F28 Hacer un presupuesto
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, Hoja del presupuesto, asistente, API
Pasos:
1. En **Presupuestos**, pulsa **+**, que abre la hoja de un presupuesto nuevo, o pídeselo al asistente («hazle un
   presupuesto a Reformas Lema por 20 horas de trabajo a 40 €») o por la API.
2. El cliente: basta su nombre, o una ficha de Clientes (en la hoja, con el buscador; al asistente, por su nombre, su
   teléfono o su correo), que pone el suyo. Su NIF y su dirección no se piden: se piden al facturar.
3. Cada partida es texto libre: descripción, cantidad (hasta tres decimales), precio sin impuesto y el tipo (%) del
   impuesto del territorio fiscal del negocio, como en la factura a mano.
4. Sin fecha, el presupuesto es de hoy; sin validez, vale 30 días desde su fecha. La nota al pie es opcional.
5. En la hoja, «Guardar»; el asistente enseña la tarjeta con el cliente y las líneas y espera a que confirmes. El
   presupuesto queda «Borrador» con su número, PRE-2026-000001 de entrada, y sale en la lista.
Entra: lo que dice la persona; por la API o al asistente, los bloques y la nota al pie que no diga son los de su modelo
(INVOICE-F39). Los caracteres invisibles de un texto pegado se quitan, como en INVOICE-F03.
Sale: el presupuesto «Borrador», numerado en la numeración de presupuestos del año de su fecha (INVOICE-F32), con el
impuesto calculado encima del precio y cerrado una vez por tipo, como la factura a mano: su base, su impuesto y su
total; avisa `invoice.quote.created`. Pasa a «Pendiente» al enviarlo por correo o al marcarlo como enviado
(INVOICE-F37). No es una factura: no gasta número de ninguna serie de facturas, no lleva QR y no entra en VeriFactu.
Si falla: en la hoja, «Guardar» no envía nada mientras falta algo: arriba dice «Hay partes del presupuesto sin
completar.» y cada falta sale en su sitio: sin nombre ni ficha, «Escribe el nombre del cliente o elige su ficha.» bajo
«Cliente»; una partida a medias (sin descripción, con cantidad 0, sin precio o sin tipo), «Escribe su descripción, su
cantidad, su precio y su tipo.» bajo ella; una cantidad que solo lleva el separador de los miles de la página y tres cifras
detrás («2.500»), «Esta cantidad se puede leer de dos maneras: «2.500» tanto puede ser 2500 como 2,5…» bajo su partida;
sin ninguna partida, «Añade al menos una partida.». Una partida en blanco, sin
descripción ni precio, como la que trae la hoja nueva, no cuenta: «Guardar» la quita de la hoja y guarda lo demás. Un
precio que no se puede leer dice cuál y por qué, con las palabras del campo de importe («Línea 2, precio: Esto no es un
importe…» o, con «1.250» en euros, «Línea 2, precio: Este importe se puede leer de dos maneras…»). Una validez anterior a la fecha, «La validez no puede ser
anterior a la fecha del presupuesto.»; una ficha que no se encuentra, o un nombre que encaja con varias, lo dice Clientes
con su aviso. No se guarda nada ni se gasta número.
Implicados: INVOICE-F29, INVOICE-F30, INVOICE-F31, INVOICE-F32, INVOICE-F33, INVOICE-F34, INVOICE-F35, CUSTOMER-F17, INVOICE-F36, INVOICE-F37, INVOICE-F39, INVOICE-F40, INVOICE-F41

### INVOICE-F29 Cambiar un presupuesto
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Hoja del presupuesto, asistente, API
Pasos:
1. En **Presupuestos**, abre el presupuesto en borrador o pendiente y escribe sobre su hoja, o pídeselo al asistente
   («cambia la validez del presupuesto PRE-2026-000001 al 31 de diciembre») o por la API, con el presupuesto por su
   número.
2. La hoja abre con lo que dice el presupuesto, también la ficha de Clientes a la que está enlazado, y «Guardar» lo
   envía entero: si se quita la ficha, el presupuesto conserva el nombre y deja de estar enlazado a ella, y si se borra
   «Válido hasta», vale 30 días desde su fecha, también la que se le acaba de poner. Al asistente o
   por la API cambia solo lo que se dice: el cliente, «A la atención de», la fecha, la validez, la nota al pie, los
   bloques libres o las filas de la tabla (las filas van todas a la vez, como los bloques: las que se envían sustituyen
   a las que tenía); la ficha sigue igual si no se dice otra, y por la API una ficha vacía lo desenlaza y una validez
   vacía lo deja en 30 días desde su fecha.
3. Si la ficha se fusionó con otra en Clientes, el presupuesto sigue con la que se queda; si se eliminó, sigue con el
   nombre escrito y sin ficha, y se cambia igual.
4. Si el tipo de la categoría fiscal de una partida del catálogo cambió en Impuestos después de guardar el presupuesto (cuenta
   la regla de la fecha del presupuesto), la hoja abre con el tipo nuevo y con el total que tendrá al guardarlo, y lo dice
   encima: «El IVA ha cambiado desde que se guardó el presupuesto: el total que ves es el que tendrá al guardarlo.». Marcarlo
   como enviado, aceptado o rechazado, descargar su PDF y enviarlo por correo lo guardan antes así. Un tipo escrito a mano no
   cambia. Uno aceptado, rechazado o facturado enseña siempre lo que se guardó: su PDF se descarga y su correo se envía sin
   guardar nada.
5. Al cambiar la fecha, las partidas del catálogo toman el tipo de ese día y el total cambia a la vez, antes de guardar.
Entra: el presupuesto y lo que cambia; por la API o al asistente, también su modelo (INVOICE-F39). La
hoja pide el tipo y el recargo de cada categoría fiscal en la fecha del presupuesto (`invoice.quote.category_rates`).
Sale: el presupuesto con sus cambios y sus importes recalculados, en el mismo estado; su número no cambia, aunque la
fecha pase a otro año. Avisa `invoice.quote.updated` con los campos cambiados; si no cambia nada, no avisa.
Si falla: solo se cambia uno en borrador o pendiente (también si ya caducó: así se le alarga la validez). Uno aceptado,
rechazado o facturado se ve como su A4, sin poder cambiarlo, y al asistente o por la API, «Este presupuesto ya no se
puede cambiar: solo se cambia mientras está en borrador o pendiente.». Lo que falta o no vale, como al hacerlo. Uno que
no existe, «Presupuesto no encontrado.». No se cambia nada.
Implicados: INVOICE-F28, INVOICE-F30, INVOICE-F36, INVOICE-F39, INVOICE-F40, INVOICE-F43, INVOICE-F47, CUSTOMER-F07, CUSTOMER-F13

### INVOICE-F30 Marcar un presupuesto como aceptado o rechazado
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Hoja del presupuesto, asistente, API
Pasos:
1. Cuando el cliente contesta, en la hoja del presupuesto, «Marcar como aceptado» o «Marcar como rechazado», o pídeselo
   al asistente («Reformas Lema ha aceptado el presupuesto PRE-2026-000001», «el presupuesto PRE-2026-000002 lo han
   rechazado») o por la API.
2. La hoja pregunta antes, porque un presupuesto contestado ya no se cambia, y al confirmar guarda primero lo que haya
   escrito; el asistente enseña la tarjeta con el presupuesto por su número. Pasa a «Aceptado» o a «Rechazado» y la hoja
   dice cuándo se marcó, sin poder cambiarla ya.
Entra: el presupuesto.
Sale: el estado y cuándo y quién lo marcó; avisa `invoice.quote.accepted` o `invoice.quote.rejected`. Un presupuesto
aceptado o rechazado ya no se cambia. Los estados «Facturado en parte» y «Facturado» los pone convertirlo en factura, y
rectificar entera una de sus facturas lo devuelve a «Facturado en parte» o a «Aceptado» (INVOICE-F35).
Si falla: solo se marca uno en borrador o pendiente, también caducado (el cliente puede contestar tarde, y uno que se le
dio en mano, sin marcarlo como enviado). Uno que ya no lo está: «Este presupuesto ya no se puede contestar: solo se
acepta o se rechaza uno en borrador o pendiente. No se ha cambiado nada.». Si lo escrito no se puede guardar, no se marca
y la hoja dice por qué.
Implicados: INVOICE-F28, INVOICE-F29, INVOICE-F31, INVOICE-F35, INVOICE-F37

### INVOICE-F31 Buscar y ver los presupuestos
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, Hoja del presupuesto, asistente, API
Pasos:
1. Abre **Presupuestos** y pulsa uno para ver su hoja, o pide al asistente los presupuestos («¿qué presupuestos tenemos
   pendientes?», «enséñame el presupuesto PRE-2026-000001») o pídelos por la API. La hoja tiene su propia dirección:
   **Copiar enlace**, en la barra, la copia para mandarla a otra persona, que la abre tal cual.
2. La lista va de la fecha más reciente a la más antigua, busca por número o cliente, filtra por estado, ficha de cliente
   y fechas, se ordena por cualquier columna (por «Estado», los caducados salen seguidos) y va por páginas (hasta 100).
3. El presupuesto dice su número, su cliente y «A la atención de», su fecha y su validez, sus filas con sus importes, sus
   bloques y su nota al pie, su base, su impuesto y su total, su estado y, si ya se ha facturado, los números de sus
   facturas, con un botón que abre cada una que puedes ver (un empleado, las suyas); al asistente o por la API, también
   quién lo hizo y cuánto se ha facturado ya de cada partida.
Entra: la búsqueda y los filtros, o el presupuesto por su id o su número.
Sale: los presupuestos con su estado: «Borrador», «Pendiente», «Aceptado», «Rechazado», «Facturado en parte» o
«Facturado»; uno pendiente cuya
validez ya pasó (desde el día siguiente) sale además como caducado (`expired`), sin que se guarde nada; uno en borrador
nunca caduca. El filtro «borrador» trae los que aún no se han dado al cliente, «pendiente» los que esperan respuesta,
caducados o no, y «caducado», solo los caducados.
Si falla: uno que no existe, «Presupuesto no encontrado.».
Implicados: INVOICE-F28, INVOICE-F30, INVOICE-F33, INVOICE-F35, INVOICE-F36, INVOICE-F37

### INVOICE-F32 Cambiar la numeración de los presupuestos
Estado: hecho
Actor: responsable, administrador, asistente
Pantalla: Presupuestos (Numeración de presupuestos), asistente, API
Pasos:
1. En **Presupuestos**, el botón «Numeración de presupuestos», que dice el siguiente número; o pregunta al asistente con
   qué número saldrá el próximo presupuesto o pídele que cambie el prefijo («que los presupuestos empiecen por OF»), o
   hazlo por la API.
2. El prefijo es PRE de entrada y el formato, el de las series de facturas, con PRE-2026-000001 de primer número. El
   formato se elige como el de una serie, de la lista que dice el número que saldría con el prefijo, o se escribe en
   «Otro formato», con el año y la secuencia: la ayuda bajo el campo dice cómo. La tarjeta del asistente dice el formato
   por el primer número que da, con el prefijo nuevo o el que ya tienen: «OF-2026-0001».
3. En la ventana, «Siguiente número» dice el número que llevará el próximo presupuesto con el prefijo y el formato
   escritos, calculado por el servidor sin gastarlo, antes de guardar; con un prefijo vacío o un formato que se
   rechazaría, dice «—».
Entra: el prefijo, el formato o los dos.
Sale: la numeración del año, que usan los presupuestos que se hagan desde ahora; los ya hechos conservan su número. Cada
año empieza en 1 con el prefijo y el formato del último. Es aparte de las series de facturas: no cambia ninguna.
Avisa `invoice.quote_numbering.updated`.
Si falla: un formato sin año o sin secuencia, o un prefijo o un formato con tildes, con símbolos como º o ª o con los
signos " ' < > = («D'O»), se rechazan con el mensaje de las series;
unos números que no caben en 60 caracteres, «Los números no cabrían en 60 caracteres: acorta el prefijo o el formato.».
Si un número ya lo tiene otro presupuesto, no se hace el presupuesto: «El número PRE-2026-000001 ya existe: cambia el
formato de la numeración de los presupuestos.».
Implicados: INVOICE-F28, INVOICE-F12

### INVOICE-F33 Descargar en PDF un presupuesto
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Hoja del presupuesto, asistente, API
Pasos:
1. En **Presupuestos**, abre el presupuesto y, en su hoja, pulsa «Descargar PDF», o pídeselo al asistente («dame el PDF
   del presupuesto PRE-2026-000001») o por la API, con el presupuesto por su número. En la hoja, lo escrito sin guardar
   se guarda antes, para que el PDF diga lo mismo que la hoja.
2. Se descarga un fichero que se llama como el presupuesto, por ejemplo «PRE-2026-000001.pdf»; si el número lleva un signo
   que un fichero no admite, en su lugar va un guion. En la app instalada queda en Descargas y un aviso dice dónde; el
   asistente lo deja bajo su respuesta, con «Descargar» y su nombre.
3. Es un A4 con el diseño del PDF de una factura, con el logo y el color de su modelo o, sin modelos, el logo del negocio y
   el color de siempre: arriba, el logo y el negocio con el nombre, la dirección y el NIF de sus datos
   fiscales (sin ellos, el nombre del negocio); a la derecha, «Presupuesto», su número, su fecha y «Válido hasta»; debajo,
   «Cliente» con su nombre, «A la atención de» y, si el presupuesto está enlazado a una ficha que los tiene, su dirección
   y su NIF; los bloques y las filas en el orden de la hoja: las partidas con su
   cantidad, su precio sin impuesto, su tipo y su importe, las secciones con su subtotal y las notas; el desglose por
   tipo, la base imponible y el total; su nota al pie; y cada anexo en una página nueva. No lleva QR ni dice «Factura» en
   ningún sitio.
4. Sale en el idioma de quien lo descarga, y se descarga en cualquier estado.
Entra: el presupuesto, sus filas, sus bloques, la ficha de su cliente y el emisor.
Sale: el fichero; el presupuesto no cambia y el fichero no se guarda en el Hub. Mientras se hace, el botón se llama
«Preparando…».
Si falla: un aviso dice «No se ha podido descargar el PDF» y por qué, y se puede volver a pulsar. Si el servidor no puede
hacerlo, «El PDF no se puede hacer ahora mismo. Inténtalo más tarde.». Si lo escrito en la hoja no se puede guardar, no se
descarga nada y la hoja dice por qué. Uno que no existe, «Presupuesto no encontrado.».
Implicados: INVOICE-F25, INVOICE-F21, INVOICE-F31, INVOICE-F34, INVOICE-F36, INVOICE-F39, BASE-F134, INVOICE-F43

### INVOICE-F34 Enviar un presupuesto por correo
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Hoja del presupuesto, asistente, API
Pasos:
1. En **Presupuestos**, abre el presupuesto y, en su hoja, pulsa «Enviar por correo», o pídeselo al asistente («mándale a
   Reformas Lema el presupuesto PRE-2026-000001 por correo») o por la API. En la hoja, lo escrito sin guardar se guarda
   antes de abrir la ventana.
2. En **Enviar a**, elige a la persona del negocio que lo recibe y se lo reenvía al cliente, como con una factura: desde
   la dirección de ERPlora nunca sale a una dirección escrita a mano. El asistente enseña antes a qué dirección va y pide
   confirmación. Con alguna cuenta de la Bandeja de correo a la que tenga acceso quien envía, la ventana ofrece **Enviar
   desde**, como con una factura, y con una cuenta propone el correo de la ficha del cliente del presupuesto.
3. Pulsa «Enviar». La ventana se cierra y la hoja dice «Enviando a …» hasta que sale; entonces dice «Enviado a …» con el
   día y la hora del negocio, sin que haya que hacer nada más. Un presupuesto en borrador pasa a «Pendiente», como enviado.
4. A quien lo recibe le llega un correo en el idioma del negocio con «Presupuesto», su número, su fecha, «Válido hasta» y
   el total, y con el presupuesto adjunto en PDF: el mismo fichero de «Descargar PDF».
5. Lo envía ERPlora (noreply@erplora.com) en nombre del negocio, salvo que se elija una cuenta, y si se contesta, la
   respuesta llega al correo de la cuenta del propietario, como con una factura.
6. Se envía las veces que haga falta, a la misma persona o a otra, y en cualquier estado: la hoja enseña cada envío, con
   el último arriba, y el PDF que llevaba, que su botón «Descargar el PDF enviado» baja tal como salió, aunque después se
   haya cambiado el presupuesto. También se pregunta al asistente («¿le llegó a Reformas Lema el presupuesto PRE-2026-000001?»).
Entra: el presupuesto y a quién va, como con una factura: desde la dirección de ERPlora, una persona del negocio (sin
ella, quien envía); desde una cuenta del negocio, una dirección (sin ella, la de la ficha del cliente).
Sale: un correo y su línea en la hoja. Uno en borrador pasa a «Pendiente» al pedir el envío, también si después el
correo no sale, y avisa `invoice.quote.sent`; cualquier otro no cambia. Avisa `invoice.quote_email.requested` y, al
acabar, `invoice.quote_email.sent` o `invoice.quote_email.failed`. Si se vuelve a enviar la misma petición tras un fallo
de la red, el cliente no lo recibe dos veces.
Si falla: sin nadie a quien enviarlo, «Enviar» marca el campo y no envía nada; al asistente o por la API, «Escribe el correo al que enviar
el presupuesto.». Una dirección mal escrita sale bajo su campo y no se envía nada, y desde la dirección de ERPlora una que
no es de nadie del negocio tampoco, como con una factura. Si lo escrito en
la hoja no se puede guardar, la ventana no se abre y la hoja dice por qué. Si el correo no puede salir, la hoja no dice
que se ha enviado: dice «No enviado a …» y, arriba, «El presupuesto no se ha enviado por correo» con el motivo, como con
una factura. Se envía otra vez con el mismo botón. Una cuenta del propietario sin correo y una demo no envían, y los 50
correos por hora del negocio cuentan juntos los de facturas y los de presupuestos. Uno que no existe, «Presupuesto no
encontrado.». Desde una cuenta de la bandeja, lo mismo que con una factura.
Implicados: INVOICE-F26, INVOICE-F33, INVOICE-F31, CUSTOMER-F16, INVOICE-F36, INVOICE-F37, INVOICE-F39,
EMAIL_INBOX-F20, INVOICE-F43

### INVOICE-F35 Convertir un presupuesto aceptado en factura
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Hoja del presupuesto, Hoja de la factura, asistente, API
Pasos:
1. Cuando el cliente ha aceptado el presupuesto, en su hoja pulsa «Convertir en factura», o pídeselo al asistente
   («convierte en factura el presupuesto PRE-2026-000001») o por la API.
2. Se abre la hoja de la factura, sin emitir, con lo que dice el presupuesto: el cliente, «A la atención de», las
   partidas con sus secciones y sus notas, los bloques libres y la nota al pie. Cada partida que salió del catálogo lleva
   el tipo de IVA que tiene hoy su categoría fiscal, el que tomará la factura, y el total de la hoja es el de la factura;
   si el tipo cambió desde el presupuesto, la hoja lo dice, porque el cliente aceptó otro importe.
3. Cambia lo que haga falta antes de emitir, como en una factura a mano: el texto, la cantidad o el precio de una
   partida, el título de una sección, una nota, «A la atención de» o la nota al pie; quita con «⋮ › Quitar» la fila o el
   bloque que no deba ir a la factura, o añade otros. Elige la serie (de entrada, la predeterminada o «FACT»), la
   fecha (hoy de entrada), el vencimiento, la forma de pago y el IBAN (de entrada, los datos de cobro del negocio) y la
   retención de IRPF.
4. El cliente sale del presupuesto, con el NIF y la dirección de su ficha de Clientes; si no los tiene, escríbelos: una
   factura completa los necesita. Se puede elegir otra ficha o quitarla: sin ficha, la factura va al cliente escrito y no
   queda enlazada a ninguna ficha. Si la ficha se fusionó con otra en Clientes, salen los datos de la que se queda; si se
   eliminó, es como si se hubiera quitado: sale el nombre del presupuesto y se escriben el NIF y la dirección.
5. Pulsa «Emitir factura». La factura sale con su número de su serie, se abre su ficha, que dice de qué presupuesto sale, y
   el presupuesto pasa a «Facturado» con el número de su factura y un botón que la abre. Hasta entonces no se guarda
   nada, y salir de la hoja con cambios pregunta antes. El asistente enseña antes la tarjeta con el presupuesto y espera a que
   confirmes; a quien puede hacer presupuestos pero no emitir facturas no le saca tarjeta ni le nombra el cliente, y le
   dice que no tiene permiso.
6. Para facturar solo una parte (un trabajo por fases), quita en la hoja las partidas que aún no se facturan o baja su
   cantidad, y emite. El presupuesto pasa a «Facturado en parte», con el número de cada factura. Cuando se vuelve a pulsar
   «Convertir en factura», la hoja trae solo lo que queda: cada partida con la cantidad que le falta, con su sección y
   las notas de esa sección. Una sección ya facturada entera no vuelve, ni su título ni sus notas. Cuando ya no le falta
   nada a ninguna partida, el presupuesto pasa a «Facturado».
7. La factura también puede llevar más de lo que queda por facturar, como un trabajo que salió más largo o un
   imprevisto: sube la cantidad de una partida por encima de lo que le falta o añade una fila que no está en el
   presupuesto. La partida cuenta como facturada su cantidad entera y la fila nueva no cuenta en ninguna; cuando ya no le
   falta nada a ninguna partida, el presupuesto pasa a «Facturado».
8. Si después se rectifica entera una de sus facturas, o la factura completa que sustituyó a su tique, lo que esa
   factura facturó de cada partida vuelve a faltar: el presupuesto pasa a «Facturado en parte» y «Convertir en factura»
   vuelve a traerlo, o a «Aceptado» si ya no le queda ninguna factura sin cancelar. Sigue diciendo el número de cada una
   de sus facturas, también de la cancelada.
Entra: el presupuesto aceptado o facturado en parte y lo que la factura necesita y el presupuesto no lleva. Sin ficha de
cliente, la de su presupuesto; con `customer_id` vacío (lo que manda la hoja al quitarla), ninguna. Sin nombre
de cliente, el del presupuesto; con uno vacío, ninguno. Sin filas, lo que
queda por facturar del presupuesto; sin «A la atención de», nota al pie o bloques, los del presupuesto. La hoja manda
siempre lo suyo, y cada partida que sale de una del presupuesto lleva su posición en él (`quote_position`). La hoja lee
el presupuesto con `invoice.quote.get`, que dice de cada partida el tipo que le da hoy la regla de su categoría fiscal
(`invoice_tax_rate`; sin categoría o sin regla hoy, ninguno), y empieza con él.
Sale: la factura, emitida como en INVOICE-F03 (avisa `invoice.invoice.issued` y VeriFactu la registra), con las filas,
«A la atención de», la nota al pie y los bloques que manda la hoja y el modelo del presupuesto (INVOICE-F39), y sus
importes calculados como en una factura a mano; y el presupuesto enlazado con ella en los dos sentidos: el presupuesto
dice el número de cada factura que sale de él y cada factura, el del presupuesto del que sale. Cada partida de la
factura con `quote_position` suma su cantidad a lo ya facturado de esa partida del presupuesto, también si pasa de lo
que le faltaba; el presupuesto queda «Facturado en parte» si a alguna partida le falta algo, o «Facturado» si no. Avisa
`invoice.quote.invoiced` en cada factura. Cobrar la factura no cambia el presupuesto. Rectificarla entera (o la F3 que
sustituyó a su tique) resta de cada partida lo que esa factura le sumó: el presupuesto queda «Facturado en parte», o
«Aceptado» si ninguna de sus facturas sigue sin cancelar, y su lista y su hoja se refrescan con
`invoice.invoice.rectified`.
Si falla: solo se convierte uno «Aceptado» o «Facturado en parte»: uno en borrador, pendiente, rechazado o ya facturado,
«Solo se convierte en factura un presupuesto aceptado o facturado en parte. No se ha emitido nada.». Una fila que dice
salir de algo que no es una partida de ese presupuesto, «Esa fila no es una partida de este presupuesto.». Lo demás,
como al emitir una factura a mano: en una serie de facturas, sin el nombre, el NIF o la dirección del cliente, «Hay partes
de la factura sin completar.» y cada falta bajo su campo; una serie inactiva, una fecha posterior a hoy o la falta de los
datos del negocio se dicen en la hoja, bajo su campo cuando son de un campo, y lo escrito se queda. Si la categoría fiscal
de una partida se desactivó en Impuestos después de hacer el presupuesto, el motivo sale bajo su fila y dice cuál hay que
reactivar. Quien no puede emitir
facturas no ve el botón. No se emite nada, no se gasta número y el presupuesto sigue como estaba. Si la respuesta del
servidor no llega, «Reintentar» abre la factura que ya había salido, igual que en una factura a mano: esa
parte del presupuesto no se
factura dos veces.
Implicados: INVOICE-F03, INVOICE-F08, INVOICE-F30, INVOICE-F31, INVOICE-F11, INVOICE-F36, INVOICE-F38, INVOICE-F39, INVOICE-F47, CUSTOMER-F07, CUSTOMER-F13, TAX-F21

### INVOICE-F36 Escribir un presupuesto sobre su hoja
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, Hoja del presupuesto, asistente, API
Pasos:
1. En **Presupuestos**, **+** abre la hoja de un presupuesto nuevo: una página completa que es el propio documento, y lo
   que se ve es lo que sale en el PDF. Al pulsar un presupuesto de la lista se abre su hoja.
2. Arriba, lo que pone la app y no se quita: el emisor, con los datos fiscales del negocio, y el cliente. El cliente se
   escribe a mano o se busca en Clientes, y su ficha pone el nombre, el NIF y la dirección; «A la atención de» es la
   persona de contacto de este presupuesto («Directora técnica») y no cambia la ficha.
3. En la tabla, «Partida» añade una partida (descripción, cantidad, precio sin impuesto y tipo); «Sección», un título que
   agrupa las partidas de debajo hasta la sección siguiente («Migración de la tienda»); y «Nota», una línea de texto sin
   importe entre las partidas. Cada sección cierra con su «Subtotal», la suma de las bases de sus partidas. La base, el
   impuesto y el total los calcula la app mientras escribes; las secciones y las notas no suman nada.
4. El **+** entre dos bloques añade un bloque libre: «Texto con título» (el objeto, lo que no incluye, lo que se necesita
   del cliente, el alcance y las condiciones), «Forma de pago» (un texto con título que trae la forma de pago y el IBAN
   de los datos de cobro del negocio), «Nota al pie» (una sola: va siempre debajo de los totales, encima del primer
   anexo) o «Anexo» (un texto con título que en el PDF empieza en una página nueva). Los textos van sin formato: se
   respetan los saltos de línea, y una lista se escribe con un guion al principio de cada línea.
5. Cada bloque libre y cada fila se mueven arrastrando por su asa, con «⋮ › Subir» o «⋮ › Bajar», o con el teclado:
   Espacio sobre el asa lo levanta, las flechas lo mueven, Espacio lo suelta y Escape lo deja donde estaba. Un bloque va
   antes de la tabla o después de los totales: arrastrándolo se queda en su lado, y con el menú o el teclado pasa al otro.
   La nota al pie no se mueve. «⋮ › Duplicar» copia una fila o un bloque y «⋮ › Quitar» lo quita, con un aviso que deja
   deshacerlo.
6. Pulsa «Guardar». Un presupuesto nuevo queda «Borrador», con su número, y se sigue cambiando mientras está en borrador
   o pendiente; también al asistente («añade una sección de mantenimiento con 10 horas a 45 €») o por la API, con las
   filas y los bloques en su orden.
7. Aceptado, rechazado o facturado (en parte o entero), en lugar de la hoja sale su A4, el del servidor, el mismo de su
   PDF, y ya no se cambia; uno aceptado o facturado en parte lleva «Convertir en factura», que abre la hoja de su factura
   con lo del presupuesto que queda por facturar, donde todo se cambia antes de emitirla.
8. En una pantalla estrecha (el teléfono, o la tableta con el panel del asistente abierto), la hoja ocupa el ancho, cada
   partida se lee en tres líneas, las acciones de la barra van a su «⋮», el total y «Guardar» quedan abajo, sin que los
   tape ningún aviso (el de una fila quitada sale encima de ellos), y los menús salen desde abajo. En la tableta en
   vertical, si el título no cabe junto a los botones, las acciones van también al «⋮» y el total y «Guardar», abajo.
Entra: el cliente o su ficha, «A la atención de», las filas en su orden (por la API, cada una dice si es una partida, una
sección o una nota; una sección o una nota lleva solo su texto) y los bloques libres en su orden, cada uno con su título y
su texto.
Sale: el presupuesto con sus filas y sus bloques en el orden de la hoja, el mismo en su PDF (INVOICE-F33) y en su correo
(INVOICE-F34); avisa `invoice.quote.created` o `invoice.quote.updated`. Una sección o una nota no tiene cantidad, precio,
tipo ni importe.
Si falla: con algo a medias, «Guardar» no envía nada: encima de la hoja dice «Hay partes del presupuesto sin
completar.» y cada falta sale bajo su fila, su bloque o el cliente: una partida a medias, «Escribe su descripción, su
cantidad, su precio y su tipo.»; una sección sin título, «Escribe el título de la sección.»; una nota vacía, «Escribe el
texto de la nota.»; un bloque sin texto, «Escribe el texto del bloque.»; sin cliente, «Escribe el nombre del cliente o
elige su ficha.»; y sin ninguna partida, «Añade al menos una partida.» bajo la tabla. Una partida en blanco, sin descripción ni
precio (la que trae la hoja nueva o la que añade «Partida»), no cuenta: «Guardar» la quita de la hoja y guarda lo demás.
Con más de 100 filas no se guarda, y lo dice encima de la hoja y bajo la tabla: «Caben 100 filas como máximo entre partidas, secciones y notas, y hay 101.».
Cada falta se quita en cuanto se cambia lo que señala, sin volver a pulsar «Guardar»: la del cliente al escribirlo, la de
la tabla al escribir una partida, la de una fila o un bloque al cambiarlo; el aviso de encima se va con el primer cambio,
y un nuevo «Guardar» con algo a medias vuelve a decir lo que falte. Lo que rechaza el servidor sale y se quita igual.
Una partida cuya categoría fiscal se desactivó en Impuestos lo dice bajo su fila, con las dos salidas: ««Sala grande» no se
puede vender: su categoría fiscal «Alquiler» está desactivada. Reactívala en Impuestos › Categorías. También puedes volver a
escribir el % de impuesto de la partida.».
Lo demás, como al hacer un presupuesto. Si no se puede guardar, encima de la hoja sale «No se pudo guardar el presupuesto», el motivo y «Tus cambios
siguen en la hoja.», con «Reintentar», y lo escrito se queda. Si a un presupuesto nuevo no le llega la respuesta del
servidor (la conexión se corta), sale «No hemos podido confirmar si el presupuesto se guardó» y «Si pulsas Reintentar no
se duplicará.»: si ya se había guardado, se abre ese, sin gastar otro número. Si antes se cambia algo y ya se había
guardado, no se guarda otro y la hoja dice cuál es: «El presupuesto PRE-2026-000004 ya está guardado, tal como estaba
antes de tus últimos cambios. Ábrelo en Presupuestos: si vuelves a guardar, saldrá otro presupuesto.». Salir con cambios sin guardar pregunta «¿Descartar los
cambios?», y lo descartado no vuelve al abrir la hoja otra vez. Uno aceptado, rechazado o facturado no se cambia: «Este presupuesto ya no se puede cambiar: solo se cambia
mientras está en borrador o pendiente.».
Implicados: INVOICE-F28, INVOICE-F29, INVOICE-F31, INVOICE-F33, INVOICE-F34, INVOICE-F35, INVOICE-F37, INVOICE-F39, INVOICE-F40, CUSTOMER-F17, INVOICE-F47, TAX-F21

### INVOICE-F37 Pasar un presupuesto de borrador a pendiente
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, Hoja del presupuesto, asistente, API
Pasos:
1. Un presupuesto nuevo nace «Borrador», ya con su número: se puede dejar a medias y seguir otro día.
2. Cuando está listo, envíalo por correo desde su hoja, que lo pasa a «Pendiente». Si se lo has dado al cliente de otra
   forma, pulsa «Marcar como enviado» en su hoja (sale solo mientras está en borrador y guarda antes lo escrito), o
   díselo al asistente («ya le he dado el presupuesto PRE-2026-000003 a Reformas Lema») o hazlo por la API.
3. En **Presupuestos**, la lista dice «Borrador» en los que aún no se han enviado, y el filtro «Estado» tiene «Borrador».
Entra: el presupuesto en borrador.
Sale: el presupuesto «Pendiente», con su número de siempre; avisa `invoice.quote.sent`. Un borrador se cambia como uno
pendiente (INVOICE-F36) y se acepta o se rechaza igual (INVOICE-F30), porque el cliente puede contestar a un presupuesto
que se le dio en mano. «Caducado» solo lo dice uno pendiente cuya validez ya pasó.
Si falla: uno que ya no está en borrador no cambia: «Este presupuesto ya no es un borrador.». Si lo escrito en la hoja no
se puede guardar, no se marca y la hoja dice por qué. Uno que no existe, «Presupuesto no encontrado.».
Implicados: INVOICE-F28, INVOICE-F30, INVOICE-F31, INVOICE-F34, INVOICE-F36

### INVOICE-F38 Emitir una factura a mano sobre su hoja
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Facturas, Hoja de la factura, asistente, API
Pasos:
1. En **Facturas**, **+** abre la hoja de una factura nueva: la misma del presupuesto, con lo propio de una factura, como
   en la factura a mano: la serie, la fecha (la de expedición, que es también la de la operación), el
   vencimiento, la forma de pago y el IBAN (de entrada, los datos de cobro del negocio) y, bajo los totales, la retención
   de IRPF.
2. El cliente se busca en Clientes, y su ficha pone el nombre, el NIF y la dirección que una factura completa necesita;
   lo que se corrige o se borra en la hoja es lo que sale en la factura. «A la atención de» es opcional.
3. Las partidas, las secciones con su subtotal, las notas y los bloques libres (texto con título, nota al pie y anexo) se
   añaden, se mueven y se quitan como en el presupuesto. La forma de pago no es un bloque del «+»: es la de la factura.
4. Pulsa «Emitir factura»: se emite y se abre su ficha. Hasta entonces no se guarda nada, y salir con cambios pregunta
   «¿Descartar los cambios?»; lo descartado no vuelve al abrir la hoja otra vez.
5. Emitida, su ficha es su A4, el que genera el servidor, con sus filas y sus bloques en el orden de la hoja, su número
   de serie, el QR de VeriFactu y, encima, el justificante, y se imprime, se descarga en PDF y se envía como siempre.
   Corregirla es una rectificativa.
6. Al asistente o por la API, la factura a mano admite las mismas filas y los mismos bloques, en su orden.
Entra: lo de la factura a mano (INVOICE-F03), con las filas en su orden (cada una, una partida, una sección o una nota),
los bloques libres y «A la atención de».
Sale: la factura emitida como en INVOICE-F03, con sus filas y sus bloques en el orden de la hoja, en su ficha, su papel,
su PDF y su página pública. Una sección o una nota no tiene cantidad, precio, tipo ni importe: no cuenta en la base, el
impuesto ni el total, ni en el desglose ni en el cierre del impuesto por tipo. La descripción de la operación que va a
VeriFactu se hace solo con las partidas, y el registro, su huella y su QR son los mismos con secciones y notas que sin
ellas. La rectificativa de una factura con secciones lleva solo sus partidas.
Si falla: como al emitir una factura a mano; una sección o una nota vacías y una factura sin partidas, como en el
presupuesto. No se emite nada, no se gasta número y lo escrito se queda en la hoja.
Implicados: INVOICE-F03, INVOICE-F08, INVOICE-F17, INVOICE-F18, INVOICE-F25, INVOICE-F26, INVOICE-F35, INVOICE-F36, INVOICE-F39, INVOICE-F40, INVOICE-F47

### INVOICE-F39 Guardar y elegir el modelo de los presupuestos y las facturas
Estado: hecho
Actor: empleado, responsable, propietario, administrador, asistente
Pantalla: Hoja del presupuesto, Hoja de la factura, asistente, API
Pasos:
1. En la hoja de un presupuesto o de una factura, «⋮ › Guardar como modelo» abre la ventana del modelo: su «Nombre», su
   «Logo» (de entrada, el del negocio, el de Ajustes), su «Color» (de entrada, el de la hoja) y «Usar en los documentos
   nuevos», encendido si es el primer modelo. Si la hoja usa un modelo, «Guardar en» elige entre «Un modelo nuevo», que es
   como se abre, y ese modelo, para cambiarlo.
2. «Guardar» guarda en el modelo los bloques libres de la hoja con sus textos, la nota al pie, el logo y el color; el
   cliente y las partidas no se guardan. La hoja pasa a usar ese modelo, menos la de la factura de un presupuesto, que lleva
   siempre el del presupuesto.
3. Todo presupuesto y toda factura nuevos nacen del modelo que se usa en los documentos nuevos, con sus bloques ya
   escritos, su logo y su color, también después de guardar otro modelo desde una hoja que se descarta. Sin ningún modelo guardado, nacen como hasta ahora («Estándar»): sin bloques, con el logo
   del negocio y el color de siempre.
4. En escritorio, el modelo de la hoja se elige en la barra; en la tableta y en el teléfono, o si los botones no caben en la barra, en el «⋮». En una hoja nueva
   en la que aún no se ha escrito nada, trae los bloques y la nota al pie del modelo elegido; cambiar de modelo en un
   documento empezado cambia solo el logo y el color: los bloques escritos se quedan. Sin modelos guardados no hay nada que
   elegir.
5. La hoja enseña el logo de su modelo sobre el nombre del negocio y, en su color, el título y el total, como su A4.
6. En su ventana, con ese modelo elegido en «Guardar en», «Quitar el modelo» pregunta y lo borra; sus documentos pasan al
   que se usa en los documentos nuevos, o se quedan sin modelo si el borrado era ese.
7. Por la API y al asistente («haz que los presupuestos nuevos salgan del modelo Reformas», «borra el modelo Obras») se
   ven, se guardan, se eligen para los documentos nuevos y se borran los modelos; un cambio cambia solo lo que se dice.
   El logo propio de un modelo se sube con el fichero de la imagen, como el del negocio; al asistente se le adjunta en el
   chat («ponle este logo al modelo Reformas») y su tarjeta dice el modelo y la imagen. Quitarlo le devuelve el del
   negocio.
8. Un presupuesto o una factura a mano hechos por la API o por el asistente nacen del modelo de los documentos nuevos, o
   del que se diga («hazle un presupuesto a Bodas Mar con el modelo Obras: 10 horas a 40 €»): traen sus bloques y su nota
   al pie, salvo los que se envían, que se quedan como se escriben aunque vayan vacíos. Un presupuesto en borrador o
   pendiente pasa a otro modelo cambiándolo («pon el presupuesto PRE-2026-000007 con el modelo Obras»): cambian solo el
   logo y el color, nunca sus bloques ni sus textos. La factura de un presupuesto lleva el modelo del presupuesto y, si no
   tiene ninguno, el de los documentos nuevos, siempre con los textos del presupuesto.
9. El A4 de un presupuesto o de una factura lleva arriba, sobre el nombre del negocio, el logo de su modelo (a color, como
   mucho de 60 × 22 mm, entero y sin deformar) y, en su color, el título y el total: en su ficha, en el PDF, en el correo,
   en la impresora del sistema y en la página donde el cliente pide la factura de su tique. Sin logo propio,
   el modelo enseña el del negocio. Un documento sin modelo (la factura de una venta, la rectificativa, la que sustituye a
   un tique, los de antes de tener modelos) sale con el aspecto del modelo de los documentos nuevos y, si no hay ninguno,
   con el logo del negocio y el color de siempre.
Entra: el nombre, el logo, el color, los bloques y la nota al pie, y si es el de los documentos nuevos.
Sale: el modelo, uno de los del negocio; solo uno se usa en los documentos nuevos. Avisa `invoice.template.saved` o
`invoice.template.deleted`. Cada presupuesto y cada factura recuerdan su modelo: su A4 sale con el logo y el color que el
modelo tiene cuando se imprime, se descarga o se envía, también uno ya emitido, que cambia de aspecto pero no lo que
dice: ni cambiar ni borrar su modelo toca sus importes, su número ni su registro de VeriFactu, y el modelo con el que nace
tampoco. El tique de la impresora de tiques no cambia.
Si falla: si el fichero del logo no se puede leer, el A4 sale sin logo, con todo lo demás. Sin nombre, «Este campo es
obligatorio.» en el «Nombre»; otro modelo con el mismo nombre, aunque cambien las mayúsculas, «Ya hay un modelo con ese nombre.» (cambiar solo las mayúsculas del suyo se guarda); un color que no lo es,
«Ese color no es válido.» (en la ventana, «Escribe el color como #RRGGBB, por ejemplo #1A73E8.», y no guarda); un logo que
no es una imagen o es demasiado grande, el mismo aviso que el logo de Ajustes: en la ventana, cada uno bajo su campo, que
se quita en cuanto se corrige ese campo y no vuelve al pulsar «Guardar» con otro campo mal, y lo escrito se queda. Un modelo que no existe, «Ese modelo no existe.», sin hacer el documento ni gastar número; en la
ventana, bajo «Guardar en». Si no se pueden leer los modelos, la hoja nueva dice «No se pudieron leer los modelos», por
qué, y ofrece «Reintentar», en vez de abrirse sin sus textos. Un empleado elige el
modelo de su documento, pero «Guardar como modelo» solo lo ven el responsable, el propietario y el administrador; por la
API, a los demás les dice que no tienen permiso.
Implicados: INVOICE-F03, INVOICE-F04, INVOICE-F18, INVOICE-F25, INVOICE-F26, INVOICE-F28, INVOICE-F29, INVOICE-F33, INVOICE-F34, INVOICE-F35, INVOICE-F36, INVOICE-F38, BASE-F134

### INVOICE-F40 Pedir al asistente partidas y bloques para la hoja abierta
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, Facturas, asistente
Pasos:
1. Con la hoja de un presupuesto o de una factura a mano abierta, abre el asistente: su panel se acopla al lado y la hoja
   pasa a su vista estrecha, con márgenes estrechos para que ninguna cifra se corte; en el teléfono, el asistente ocupa la
   pantalla.
2. Pídele lo que quieres añadir: «añade una línea de 4 h de formación a 45 €», «añade una sección de mantenimiento con 10
   horas a 45 €», «añade un bloque de condiciones de pago», «pon una nota: precio por hora, 45 €». Va a la hoja aunque se
   llame como un servicio o un producto del catálogo («añade una partida de tratamiento de keratina de 45 €»): el
   asistente solo da de alta un servicio o un producto, o añade a una venta del TPV, si se lo pides de forma expresa («da
   de alta en Servicios el tratamiento de keratina a 45 €»), y entonces con su tarjeta, como siempre.
3. Lo que propone sale en la hoja resaltado, en su sitio, con «Aceptar» y «Deshacer», y el asistente dice qué ha añadido y
   dónde. Las filas van al final de la tabla o de la sección que digas; un bloque, encima de la tabla, bajo los totales o,
   si es un anexo, al final. Lo propuesto no cuenta en el total hasta aceptarlo.
4. Lo que sigue propuesto se cambia o se quita también hablando («mejor a 50 €», «quita esa nota»): cambia en su sitio y
   sigue esperando, y el asistente dice cómo ha quedado.
5. «Aceptar» lo deja en la hoja como lo demás; «Deshacer» lo quita. El asistente lo sabe en su respuesta siguiente: no da
   por pendiente lo que ya se aceptó o se deshizo. Nada se guarda hasta «Guardar» (o «Emitir factura»), y lo que sigue
   propuesto entonces no se guarda.
Entra: lo que pide la persona, con la hoja abierta.
Sale: las filas y los bloques propuestos en la hoja, con sus importes calculados por la app. El asistente no guarda nada
ni pide confirmación en su panel: lo propuesto se acepta en la hoja.
Si falla: sin la hoja abierta, el asistente hace o cambia un presupuesto guardado como siempre, con su tarjeta. En un
presupuesto aceptado, rechazado o facturado, para quien solo mira y en una factura emitida, la hoja no admite
propuestas. Si no entiende un precio, un tipo o la sección donde va, pregunta antes de proponer. Si lo que pide cambiar
no está propuesto, porque ya se aceptó o se escribió a mano, lo dice: eso se cambia a mano en la hoja.
Si pides varias cosas a la vez y una no se puede hacer, la hoja no hace ninguna y el asistente lo sabe: no da por hecha
ninguna de las otras hasta que la hoja las hace.
Implicados: INVOICE-F28, INVOICE-F29, INVOICE-F36, INVOICE-F38, INVOICE-F41, INVOICE-F42

### INVOICE-F41 Pasar a la hoja un presupuesto en PDF, Word o Excel con el asistente
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, asistente
Pasos:
1. Abre la hoja de un presupuesto nuevo y, en el asistente, adjunta el presupuesto que ya tienes en PDF, Word o Excel:
   «rellena la hoja con este presupuesto», «rellena la hoja con este PDF» o «pásame este presupuesto a la app».
2. El asistente lo lee y lo propone en la hoja, resaltado y con «Aceptar» y «Deshacer»: el cliente con su «A la atención
   de», las partidas por secciones con sus notas, los textos de antes de la tabla encima de ella, las condiciones y los
   textos del final bajo los totales y, como anexo, todo lo que va después de las condiciones. El cliente se busca en
   Clientes por su NIF y, si ninguna ficha lo tiene, por su nombre: si una sola ficha encaja, sale con su NIF y su
   domicilio y «Aceptar» la elige; si no, sale solo el nombre del documento, que es lo que guarda un presupuesto sin ficha.
3. Los importes, los subtotales y el total los calcula la app con las cantidades, los precios y los tipos del documento.
   Ajusta hablando lo que sigue propuesto («quita la nota del final», «sube el precio por hora a 45 €») y a mano lo que
   ya aceptaste.
4. «Aceptar» lo deja en la hoja, y «Guardar» lo guarda como un presupuesto en borrador: la partida en blanco con la que
   nace la hoja no cuenta y desaparece al guardar.
Entra: el fichero, en PDF, Word o Excel, y lo que pide la persona.
Sale: la hoja rellena con lo propuesto, que no se guarda hasta «Guardar».
Si falla: un fichero que no se puede abrir (protegido o dañado), el asistente lo dice y no propone nada. Lo que no entiende
(una línea sin precio, un tipo que no es del territorio fiscal del negocio) lo pregunta antes de proponerlo. Con dos fichas
que encajan, sin permiso para ver los clientes o sin poder leer Clientes, sale solo el nombre, y la ficha se elige con
«Asignar cliente». La hoja de una factura a mano no recibe el cliente del asistente: su destinatario va en su cabecera.
Lo ya aceptado no se cambia hablando: el asistente lo dice y se cambia a mano.
Si de varios ajustes pedidos a la vez uno no se puede hacer, la hoja no hace ninguno y el asistente lo sabe.
Implicados: INVOICE-F28, INVOICE-F36, INVOICE-F37, INVOICE-F40, INVOICE-F42

### INVOICE-F42 Cambiar hablando lo que ya está en la hoja
Estado: no hecho — el asistente solo cambia lo que sigue propuesto; lo aceptado o escrito a mano se cambia a mano (hub#3106)
Actor: empleado, responsable, administrador, asistente
Pantalla: Presupuestos, Facturas, asistente
Pasos:
1. Con la hoja de un presupuesto o de una factura a mano abierta, pide al asistente que cambie o quite algo que ya está en
   la hoja, aceptado o escrito a mano: «sube la hora a 45 €», «quita la sección del material».
2. El cambio sale en la hoja como una propuesta sobre lo que cambia, con «Aceptar» y «Deshacer»: lo que se quita, tachado,
   y lo nuevo, resaltado. Hasta aceptarlo, el total es el de la hoja sin el cambio.
3. «Aceptar» lo cambia en la hoja; «Deshacer» la deja como estaba. Nada se guarda hasta «Guardar».
Entra: lo que pide la persona, con la hoja abierta.
Sale: el cambio propuesto en la hoja, que no se guarda hasta «Guardar».
Si falla: si no sabe qué fila o qué bloque es, pregunta antes de proponer.
Implicados: INVOICE-F40, INVOICE-F41

### INVOICE-F43 Descargar el PDF que recibió el cliente en cada envío
Estado: hecho
Actor: empleado (los de sus facturas y los de todos los presupuestos), responsable, administrador y propietario (todos),
gestoría (los de las facturas), asistente
Pantalla: Ficha de factura, Hoja del presupuesto, asistente, API
Pasos:
1. En **Facturas**, abre la factura, o en **Presupuestos**, el presupuesto. En «Correo», cada envío que salió («Enviada a
   … el …» o «Enviado a … el …») lleva un botón con el icono de descargar: «Descargar el PDF enviado».
2. Púlsalo: se descarga el PDF que llevaba ese correo, el mismo fichero y con el mismo nombre con que le llegó al cliente,
   aunque después se haya cambiado el presupuesto, el emisor o el modelo de los documentos. Cada envío tiene el suyo: si
   se envió dos veces con un cambio entre medias, cada línea da lo que salió en ella. En la app instalada queda en
   Descargas y un aviso dice dónde.
3. «Descargar PDF» sigue dando el documento tal como es ahora; lo que se envió no cambia nunca.
4. Lo mismo se puede pedir al asistente («dame el PDF que le mandé a Reformas Lema con el presupuesto PRE-2026-000001»),
   que lo deja bajo su respuesta, o por la API.
Entra: el correo, de los de la factura o del presupuesto.
Sale: el fichero tal como salió. No cambia nada, no se ve en Archivos y no cuenta en el espacio para archivos del plan.
Si falla: un correo que no salió («No enviada a …», «Enviando a …») no tiene copia ni botón, y tampoco los enviados antes
de que se guardaran. Si al enviarlo no se pudo guardar su copia, el correo sale igual y su línea lo dice: «No se guardó
una copia del PDF.»; ese envío no tiene botón. Si la copia no se puede leer ahora, «No se ha podido descargar el PDF
enviado. Vuelve a intentarlo.». Un empleado solo descarga los de sus facturas; la de otro, «Factura no encontrada.». Uno
de un presupuesto que no existe, «Presupuesto no encontrado.». La gestoría descarga los de las facturas; los presupuestos
no son suyos.
Implicados: INVOICE-F26, INVOICE-F34, INVOICE-F25, INVOICE-F33, INVOICE-F29

### INVOICE-F44 Ver en el Inicio los ingresos del mes
Estado: hecho
Actor: propietario, administrador, responsable, gestoría
Pantalla: Inicio
Pasos:
1. En el Inicio, arriba del todo, el panel «Ingresos de diciembre» (el mes en curso del negocio, en su zona horaria) dice lo
   que ha entrado este mes sin IVA, «del 1 al 18», y debajo el total con IVA.
2. Si el mes anterior tuvo documentos, dice cuánto sube o baja frente a los mismos días de ese mes, con una flecha además
   del color («12 % frente a noviembre»), y dibuja la línea acumulada del mes sobre la del mes anterior, discontinua y en
   gris.
3. Al pie, lo que viene de facturas y lo que viene de tiques, y lo que queda por cobrar de los documentos del mes con
   cuántas facturas son («Pendiente de cobro 1.210,00 € · 3 facturas»), solo si queda algo.
4. Toda la tarjeta lleva al informe de ingresos.
5. En «Personalizar panel» está también la versión pequeña, «Ingresos del mes (pequeño)», con la cifra, la tendencia y una
   minilínea.
Entra: los documentos emitidos en el mes por su fecha de emisión.
Sale: nada cambia. La cifra se mueve sola al emitir, rectificar o cobrar un documento. Cuentan las facturas y los tiques;
una rectificativa resta en su mes; una venta anulada deja su tique y su rectificativa, que se compensan; la factura que
sustituye a un tique no se cuenta otra vez.
Si falla: mientras carga, sin nada emitido o con error, la tarjeta no abre el informe. Sin nada emitido dice «Aún no has
emitido nada este mes» y ofrece «Crear factura» a quien puede emitir; si no se pudo leer, «Reintentar».
Implicados: INVOICE-F45, INVOICE-F01, INVOICE-F03, INVOICE-F08, INVOICE-F19, BASE-F06

### INVOICE-F45 Ver el informe de ingresos
Estado: hecho
Actor: propietario, administrador, responsable, gestoría, asistente
Pantalla: Ingresos
Pasos:
1. En **Facturación → Ingresos**, o desde el panel del Inicio, elige el periodo: este mes (por defecto), el mes pasado, el
   trimestre o el año. El periodo va en la dirección: al recargar o al mandar el enlace sale el mismo.
2. Ve los días que cuenta, sus ingresos sin IVA con la comparación con el mismo tramo del periodo anterior, el IVA
   repercutido con el total con IVA, lo pendiente de cobro de sus documentos y cuántos documentos se emitieron, con el
   tique medio.
3. Debajo, los últimos 12 meses con el del periodo resaltado, la base imponible por tipo de IVA y los cinco mejores
   clientes, sin IVA. Cada cliente cuenta por su ficha y sale con el nombre de su último documento: dos clientes que se
   llaman igual salen por separado y el que cambia de nombre sale una sola vez; un documento sin ficha cuenta por su NIF
   y, si no lo lleva, por su nombre. Un tique pasado a factura completa cuenta, en el periodo del tique, para el cliente
   de esa factura, y la rectificativa de la factura se lo resta.
4. «Descargar en Excel» baja los documentos emitidos en esos días, como la descarga de la lista de facturas, y sus
   columnas suman las cifras de esta pantalla: la factura completa que sustituye a un tique sale sin importes, con el
   número del tique, aunque el tique sea de otro periodo, que es donde cuenta.
5. Lo mismo se le puede preguntar al asistente («¿cuánto hemos facturado este mes?», «¿a qué clientes hemos facturado
   más este año?»).
Entra: el periodo; los documentos emitidos en él por su fecha de emisión, contados como en el panel del Inicio.
Sale: nada cambia; todo se mueve solo al emitir, rectificar o cobrar un documento.
Si falla: cada cifra y cada gráfico dicen que no se pudieron cargar y ofrecen «Reintentar»; quien no ve las facturas de
todos no tiene la pestaña y la API le responde que no tiene permiso.
Implicados: INVOICE-F24, INVOICE-F44, INVOICE-F46, BASE-F119

### INVOICE-F46 Preguntar al asistente cuánto ha facturado el negocio
Estado: hecho
Actor: propietario, administrador, responsable, gestoría, asistente
Pantalla: asistente
Pasos:
1. Pregunta al asistente: «¿cuánto he facturado este mes?», «¿cuánto facturamos el mes pasado?», «¿cómo va el trimestre
   frente al anterior?», «¿quiénes son mis mejores clientes este año?».
2. Contesta con las cifras del periodo, las mismas del informe de ingresos: los ingresos sin IVA y cómo van frente al
   mismo tramo del periodo anterior, lo rectificado, el IVA y el total con IVA; y, si se le pide, el reparto por tipo de
   IVA o los mejores clientes.
3. Para un mes, un trimestre, un semestre o un año concretos («¿cuánto facturamos en octubre?», «¿y en el primer
   trimestre?», «¿y el año pasado?») contesta lo mismo de ese periodo, en el calendario del negocio, comparado con el
   anterior: octubre frente a septiembre, el primer trimestre frente al último del año anterior, el segundo semestre
   frente al primero, el año pasado frente al anterior. Un mes sin año es el último que ya ha empezado (octubre,
   preguntado en diciembre, es el de este año); el periodo en curso cuenta hasta hoy.
4. Para unas fechas cualesquiera («¿cuánto facturamos del 1 de julio de 2025 al 30 de junio de 2026?») contesta lo
   mismo de esos días, los dos incluidos, comparado con los mismos días justo antes. Es la misma cuenta que usa el
   Panel de Gastos con «Fechas» (EXPENSE-F12).
Entra: lo que pregunta la persona; los mismos documentos que cuenta el informe de ingresos.
Sale: la respuesta; nada guardado.
Si falla: si no entiende el periodo, pregunta cuál; si el periodo aún no ha empezado, lo dice; unas fechas que acaban
antes de empezar no son un periodo, y lo dice. A quien no ve las facturas de todos y los totales del negocio (un
empleado) le dice que no tiene permiso para ver los ingresos del negocio.
Implicados: INVOICE-F44, INVOICE-F45, BASE-F119, EXPENSE-F12

### INVOICE-F47 Añadir a un presupuesto o a una factura un producto o un servicio del catálogo
Estado: hecho
Actor: empleado, responsable, administrador, asistente
Pantalla: Hoja del presupuesto, Hoja de la factura, asistente, API
Pasos:
1. En la hoja de un presupuesto o de una factura, junto a «Partida», «Sección» y «Nota», el botón con el icono de buscar,
   «Añadir del catálogo», abre debajo de la tabla el buscador «Producto o servicio», con los primeros del catálogo a la
   vista; pulsarlo otra vez lo cierra. Sale solo si el negocio tiene encendida Inventario o Servicios y quien
   escribe puede ver sus productos o sus servicios.
2. Escribe parte del nombre o del SKU, sin preocuparte de mayúsculas ni tildes («cafe» encuentra «Café con leche»). La
   lista enseña los productos y los servicios que coinciden, cada uno con su precio sin impuesto y si es un producto o un
   servicio;
   con una sola de las dos apps, solo lo suyo. Salen los que están a la venta y tienen su categoría fiscal; un producto
   agotado también, porque un presupuesto o una factura no dependen de las existencias de hoy. Si a esa categoría no se
   le aplica todavía ninguna regla de Impuestos (en Canarias, Ceuta o Melilla, mientras no se crean las suyas), sale igual, con «Falta su
   regla de impuestos» en lugar del precio.
3. Elige uno: al final de la tabla se añade una partida con su nombre, cantidad 1, su precio sin impuesto y el tipo de su
   categoría fiscal. Si su precio es por una cantidad («100 g», «1 kg»), la descripción la dice. Si el precio de la
   ficha lleva el impuesto incluido (lo que digan los ajustes de Ventas en «Precios con IVA incluido»; sin Ventas, lo
   lleva, como en una caja), se le quita, y el importe de la partida puede quedarse a un céntimo del precio de la ficha.
   El buscador se queda abierto y vacío para añadir otro.
4. Esa partida se cambia, se mueve y se quita como cualquier otra: el texto, la cantidad, el precio y el tipo. Escribir una
   partida a mano sigue igual que siempre.
5. Al guardar el presupuesto o al emitir la factura, cada partida recuerda de qué producto o servicio salió, y al convertir
   el presupuesto en factura la partida de la factura lo conserva y empieza con el tipo que tiene hoy su categoría fiscal,
   el que tomará la factura; al volver a abrir el presupuesto, con el que tomará al guardarlo. Mientras no se le cambie el tipo, la partida lleva la
   categoría fiscal de su producto o su servicio, que es la que dice cómo tributa (por ejemplo, exenta); con el tipo
   cambiado, cuenta como un tipo escrito a mano.
6. El tipo de esas partidas es el de la fecha del documento: al cambiarla, cambian con ella y el total enseña lo que se
   guardará o se emitirá. Si la regla de la categoría lleva recargo de equivalencia, los totales lo suman en su propia
   fila, «Recargo de equivalencia 5,2 %», con su base.
7. Al asistente se le pregunta por lo mismo con palabras («¿hay algún producto llamado Lomo en este negocio?»). Si Inventario
   o Servicios no están activadas, no da el catálogo por vacío: dice qué app lleva los productos o los servicios y que
   está desactivada. A quien administra el negocio le ofrece activarla, con la tarjeta de siempre; a quien no puede
   activar apps le dice que la activa quien administra el negocio.
Entra: lo que se busca; los productos de Inventario y los servicios de Servicios, pedidos por su nombre
(`inventory.product.list`, `service.service.list`) solo si la app está encendida y con los permisos de quien escribe; y
«Precios con IVA incluido» de Ventas (`sale.settings.get`) si Ventas está encendida.
Sale: la partida en la hoja, sin guardar nada hasta «Guardar» o «Emitir factura»; guardada, la línea del presupuesto o de
la factura con su producto (`product_id`) o su servicio (`service_id`) y su categoría fiscal (`tax_category_key`). La
factura que sale de una venta lleva también el servicio de cada línea, como ya lleva su producto. No descuenta
existencias, no aplica los precios de Tarifas y no cambia el producto ni el servicio.
Si falla: sin Inventario ni Servicios encendidas, o sin permiso para ver sus productos ni sus servicios, el botón no sale y
la hoja queda como ahora; el asistente y la API dicen cuál de las dos no está activada, a quien podría ver lo suyo. Si nada coincide, «Sin coincidencias». Si el catálogo no contesta,
el buscador dice «No se han podido cargar las opciones», con «Reintentar», y la partida se sigue escribiendo a mano. Un producto o un
servicio sin categoría fiscal no sale: se completa en su ficha. Al elegir uno al que le falta su regla de impuestos no se
añade nada y el buscador dice por qué: «“Asesoría fiscal” no se puede añadir todavía: ninguna regla fiscal se aplica
aquí a su categoría fiscal “Producto — general”. Crea su regla en Impuestos › Reglas.»; el aviso se va al buscar otra cosa. Si después se borra o se archiva el producto o el
servicio, la partida sigue en el presupuesto y en la factura tal como se guardó.
Implicados: INVOICE-F29, INVOICE-F35, INVOICE-F36, INVOICE-F38, INVENTORY-F27, SERVICE-F10

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de la propia
persona) y la API, con las mismas reglas y los mismos permisos. Pensado para la voz: una factura se
nombra por su número (`FACT-2026-000012`), una venta por su número del día (`20261014-0003`), un
cliente por su nombre, su teléfono o su correo (como en Clientes) y una serie por su código.

Lo que lee o toca una factura ya emitida (la lista, la factura, su documento, su PDF, su papel y sus correos, pasarla a completa,
marcarla pagada y rectificarla) y la factura de una venta solo alcanzan las que la persona ve: sin «Ver todas
las facturas», las que emitió, las de sus ventas y lo que rectifica o sustituye a una de ellas. Una que no ve no
existe para ella (404 `invoice.not_found`;
la venta de otro, 404 `sale.sale_not_found`). Una llave de API o una automatización, que no son una persona,
alcanzan todas las que abre su permiso. La numeración (sus huecos y el libro de números) es la de la serie
entera.

Por el asistente, lo dicho con palabras se busca como lo buscará la acción y la tarjeta enseña lo que encuentra,
entero: «Cliente: Luis Gómez» cuando se dijo «Luis», un presupuesto con su número tal como está numerado aunque se
diga en minúsculas, y la factura y la venta por su número. Al enviar por correo, marcar pagada, imprimir, rectificar
o pasar a completa una factura, al emitir una a mano o la de una venta, y al hacer, cambiar, aceptar, rechazar, marcar
como enviado, enviar por correo o convertir en factura un presupuesto, unas palabras que valen para varios clientes, o
un número o unas palabras que no valen para ninguno, no sacan tarjeta: el asistente oye cuáles encajan, o que no
existe, y pregunta cuál. El «sí» vale solo para lo que enseñó la tarjeta: si antes de confirmar otro encaja mejor con
lo dicho, no se toca nada y sale la tarjeta nueva.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las facturas, con búsqueda, filtros (también las vencidas sin cobrar), orden y páginas (hasta 100) | ver | F16 | `invoice.invoice.list` |
| Una factura con sus líneas, desglose y enlaces, por su id o su número | ver | F17, SALES_ORDER-F09 | `invoice.invoice.get` |
| Las facturas que deja la búsqueda y los filtros de la lista, en un Excel (una fila por factura y tipo de impuesto) | ver las de todos | F24 | `invoice.invoice.export` |
| Lo que suman las facturas de una búsqueda y sus filtros, con IVA: lo facturado, lo que queda por cobrar y lo vencido, con cuántas son | ver (cada uno las suyas) | F16 | `invoice.invoice.totals` |
| Los ingresos de un periodo: base, IVA y total, facturas y tiques, documentos y su media, pendiente de cobro, el acumulado por día y la comparación con el periodo anterior | ver las de todos | F44, F45, F46 | `invoice.invoice.revenue` |
| El desglose de los ingresos de un periodo: los últimos 12 meses, la base por tipo de IVA y los cinco mejores clientes | ver las de todos | F45, F46 | `invoice.invoice.revenue_breakdown` |
| Lo que debe cada cliente: la suma de sus facturas emitidas sin cobrar (menos lo que retiene y lo que restaron sus rectificativas) y lo vencido de ella, de todas sus facturas sea quien sea quien las emitió | ver | SALES_ORDER-F01 | `invoice.invoice.owed` |
| El tique que abre su código (número, fecha y total) y, si ya la tiene, su factura completa con su QR de VeriFactu | la página pública | F04 | `invoice.public.ticket` |
| La factura vigente de una venta | ver | F20 | `invoice.invoice.by_source` |
| El documento imprimible (HTML A4) de una factura | ver | F18 | `invoice.invoice.document` |
| El A4 de una factura tal como lo enseña su ficha (la página de la que sale su PDF, con el QR de VeriFactu), servido como página para el marco de la pantalla | ver | F17 | `invoice.invoice.page` |
| El PDF de una factura, con el QR de VeriFactu, en un fichero | ver | F25 | `invoice.invoice.pdf` |
| Los correos en que se ha enviado una factura (a quién, cuándo, cómo acabó cada uno y si guarda el PDF que llevaba), el correo de la ficha del cliente y a quién del negocio puede ir | ver | F26, F43 | `invoice.email.list` |
| El PDF que llevaba un correo de una factura, el mismo fichero que recibió el cliente | ver | F43 | `invoice.email.copy` |
| La rectificativa que emitiría rectificar una factura, sin emitirla ni gastar número (lo que el asistente enseña antes de su confirmación y dentro de ella) | rectificar | F08 | `invoice.invoice.rectification_preview` |
| El tipo con que empieza una línea tecleada: el general del territorio, de su propia regla en Impuestos (vacío sin ella) | emitir | F03 | `invoice.invoice.line_defaults` |
| Los productos de Inventario y los servicios de Servicios que puede llevar una partida, con búsqueda y hasta 50: su descripción, su precio sin impuesto, el tipo y la categoría fiscal; de qué catálogos puede tomarlos quien escribe y cuál de las dos apps no está activada | emitir | F47 | `invoice.catalog_item.search` |
| El tipo con que empieza una línea tecleada en la hoja de un presupuesto, el mismo que en una factura a mano | hacer presupuestos | F36 | `invoice.quote.line_defaults` |
| Los productos y los servicios que puede llevar una partida de un presupuesto, los mismos que en una factura | hacer presupuestos | F47 | `invoice.quote.catalog` |
| El tipo y el recargo de equivalencia que da cada categoría fiscal a una partida en la fecha de la factura | emitir | F47 | `invoice.invoice.category_rates` |
| Lo mismo en la fecha de un presupuesto | hacer presupuestos | F29, F47 | `invoice.quote.category_rates` |
| Las series, con búsqueda, filtros y páginas | ver | F12, F13 | `invoice.series.list` |
| El siguiente número de una serie, sin gastarlo | ver | F13 | `invoice.series.peek_next` |
| El siguiente número de una serie con otro prefijo, formato y número, antes de guardarlos | llevar las series | F13 | `invoice.series.preview` |
| Una serie, por su id o su código, y cómo se nombra fuera de su pantalla: su código, su año y su nombre | ver | F13 | `invoice.series.get` |
| Una devolución de Ventas, por su id: la venta que devuelve, lo devuelto y el número de su rectificativa | ver | F09, F10 | `invoice.refund.get` |
| El nombre del producto o del servicio de una partida, por su id, tal como lo nombran Inventario o Servicios a quien escribe: solo para la tarjeta del asistente; lo que no existe, una app apagada o lo que esa persona no puede leer no se nombra | ver | F47 | `invoice.record.get` |
| La factura que una acción toma por su número dicho, entre las que ve la persona: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | emitir, ver o rectificar | F05, F08, F18, F19, F26 | `invoice.invoice.find` |
| El presupuesto que una acción toma por su número dicho, igual | hacer presupuestos | F29, F30, F34, F35, F37 | `invoice.quote.find` |
| La venta de la que sale una factura, por su número del día, como la da Ventas para emitir su documento (también una que cobró otra persona), igual | emitir | F06 | `invoice.invoice.sale` |
| El cliente al que va una factura, por su nombre, su teléfono o su email, como lo busca Clientes, igual; ninguno si no se dice | emitir | F03, F05, F35 | `invoice.invoice.customer` |
| El cliente de un presupuesto, igual; ninguno si no se dice o si se desenlaza su ficha | hacer presupuestos | F28, F29 | `invoice.quote.customer` |
| Si la numeración del año está preparada | ver | F14 | `invoice.numbering.status` |
| Los huecos de la numeración | ver | F15 | `invoice.numbering.gaps` |
| El libro de números entregados | ver | F15 | `invoice.numbering.allocations` |
| El emisor y los datos de cobro | ver | F21, F27 | `invoice.issuer.get` |
| El emisor y los datos de cobro que imprime la hoja de un presupuesto, los mismos | ver los presupuestos | F36 | `invoice.quote.issuer` |
| Los presupuestos, con búsqueda, filtros (también los caducados), orden y páginas (hasta 100) | ver los presupuestos | F31 | `invoice.quote.list` |
| Un presupuesto con sus filas, sus bloques y sus importes, por su id o su número | ver los presupuestos | F31, F36 | `invoice.quote.get` |
| La numeración de los presupuestos del año: prefijo, formato y el número que llevará el próximo, sin gastarlo | ver los presupuestos | F32 | `invoice.quote_numbering.get` |
| El número que llevaría el próximo presupuesto con otro prefijo y otro formato, antes de guardarlos | llevar las series | F32 | `invoice.quote_numbering.preview` |
| El PDF de un presupuesto, en un fichero | ver los presupuestos | F33 | `invoice.quote.pdf` |
| El A4 de un presupuesto que ya no se escribe tal como lo enseña su página (la de su PDF), servido como página para el marco de la pantalla | ver los presupuestos | F31 | `invoice.quote.page` |
| Los correos en que se ha enviado un presupuesto (a quién, cuándo, cómo acabó cada uno y si guarda el PDF que llevaba), el correo de la ficha de su cliente y a quién del negocio puede ir | ver los presupuestos | F34, F43 | `invoice.quote_email.list` |
| El PDF que llevaba un correo de un presupuesto, el mismo fichero que recibió el cliente | ver los presupuestos | F43 | `invoice.quote_email.copy` |
| Los modelos de los presupuestos y las facturas, por su nombre: cuál es el de los documentos nuevos, su color y el logo que enseñan (el suyo o, sin él, el del negocio) | hacer presupuestos | F39 | `invoice.template.list` |
| Un modelo, por su id, con los bloques y la nota al pie con que nacen los documentos | hacer presupuestos | F39 | `invoice.template.get` |
| Cómo va una factura de ERPlora (por el `id` del SaaS) | solo el sistema | F23 | `invoice.invoice.platform_status` |
| El A4 de una factura de ERPlora, en su idioma | solo el sistema | F23 | `invoice.invoice.platform_document` |
| Si el hub de plataforma puede emitir ahora (en producción, solo con el envío real a la AEAT abierto) | solo el sistema | F23 | `invoice.invoice.platform_health` |

Todas menos el Excel, los PDF, los A4 de la pantalla y la búsqueda en el catálogo se pueden seguir en vivo.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Emite una factura a mano, con su fecha y, si se quiere, su vencimiento, sus datos de cobro y su retención de IRPF; nace de su modelo | emitir | F03, F38, F39, F40 | `invoice.invoice.create` |
| Emite la factura de una venta cobrada (también la reacción a su cobro) | emitir | F01, F02, F06 | `invoice.invoice.create_from_sale` |
| Sustituye un tique por una factura completa | emitir | F04, F05 | `invoice.invoice.substitute` |
| Emite, con el código del tique y los datos del cliente, la factura completa que lo sustituye, y la devuelve con su QR de VeriFactu | la página pública | F04 | `invoice.public.substitute` |
| Marca pagada una factura emitida | emitir | F19 | `invoice.invoice.mark_paid` |
| Rectifica una factura | rectificar | F08 | `invoice.invoice.rectify` |
| Emite la rectificativa de una devolución (también la reacción a ella) | rectificar | F09, F10 | `invoice.invoice.rectify_from_refund` |
| Emite la rectificativa de una venta anulada (también la reacción a ella) | rectificar | F07 | `invoice.invoice.rectify_from_void` |
| Crea una serie | llevar las series | F12 | `invoice.series.create` |
| Cambia una serie | llevar las series | F13 | `invoice.series.update` |
| Guarda el emisor | configurar el emisor | F21 | `invoice.issuer.update` |
| Guarda los datos de cobro (solo lo que se envía) | configurar el emisor | F27 | `invoice.payment_details.update` |
| Hace un presupuesto en borrador, numerado en la numeración de presupuestos, con sus filas y sus bloques; nace de su modelo | hacer presupuestos | F28, F36, F39, F40, F41 | `invoice.quote.create` |
| Cambia un presupuesto en borrador o pendiente (solo lo que se envía; una ficha vacía lo desenlaza, y otro modelo solo cambia su logo y su color) | hacer presupuestos | F29, F36, F39, F40 | `invoice.quote.update` |
| Marca un presupuesto en borrador o pendiente como aceptado | hacer presupuestos | F30 | `invoice.quote.accept` |
| Marca un presupuesto en borrador o pendiente como rechazado | hacer presupuestos | F30 | `invoice.quote.reject` |
| Marca como enviado un presupuesto en borrador, que pasa a pendiente | hacer presupuestos | F37 | `invoice.quote.mark_sent` |
| Envía un presupuesto por correo con su PDF (una sola vez por clave de petición); uno en borrador pasa a pendiente | hacer presupuestos | F34, F37 | `invoice.quote_email.send` |
| Emite a mano una factura de un presupuesto aceptado o facturado en parte, con sus filas o las que se le manden y su modelo, y lo deja facturado en parte o facturado | hacer presupuestos y emitir | F35, F39, F40 | `invoice.quote.convert` |
| Cambia el prefijo y el formato de la numeración de los presupuestos | llevar las series | F32 | `invoice.quote_numbering.update` |
| Crea un modelo con su nombre y, si se dice, su color, sus bloques, su nota al pie y si es el de los documentos nuevos (solo uno lo es) | llevar las series | F39 | `invoice.template.create` |
| Cambia un modelo (solo lo que se envía), también si es el de los documentos nuevos (solo uno lo es) | llevar las series | F39 | `invoice.template.update` |
| Borra un modelo; sus documentos pasan al de los documentos nuevos | llevar las series | F39 | `invoice.template.delete` |
| Sube el logo propio de un modelo, o lo quita y le devuelve el del negocio | llevar las series | F39 | `invoice.template.logo_set`, `invoice.template.logo_remove` |
| Manda la página A4 de una factura a la cola de Impresión (sin una impresora que la reciba, falla y dice por qué) | ver | F18 | `invoice.invoice.print` |
| Envía una factura por correo con su PDF (una sola vez por clave de petición) | emitir | F26 | `invoice.email.send` |
| Toma un correo, de una factura o de un presupuesto, para enviarlo, guarda cómo acabó y la copia del PDF que llevaba y, solo cuando alguno se queda parado, retoma los que nadie tomó y da por no confirmados los que se quedaron a medias | solo el sistema | F26, F34 | `invoice.email.claim`, `invoice.email.record`, `invoice.email.resume` |
| Guarda el emisor como el sistema; hoy no la llama nadie | solo el sistema | — | `invoice.issuer.sync` |
| Emite una factura de ERPlora con su registro de VeriFactu | solo el sistema | F23 | `invoice.invoice.issue_platform` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Documento emitido | Toda F1, F2, F3 y R1–R5 nueva | `invoice_id`, `number`, `series`, `invoice_type`, `total`, `source_type`, `sale_id`, `source` (`{type, sale_id, refund_id, void}`: de qué cobro, devolución o anulación de Ventas sale), `rectifies_id`, `substitutes_id` | `invoice.invoice.issued` |
| Factura rectificada | Una rectificativa corrige una factura | `invoice_id` (la original), `number`, `status`, `rectification_id`, `rectification_number`, `remaining` | `invoice.invoice.rectified` |
| Factura pagada | Marcar pagada | `invoice_id`, `number`, `paid_at` | `invoice.invoice.paid` |
| Serie nueva | Crear una serie | `id`, `code`, `year` | `invoice.series.created` |
| Serie cambiada | Cambiar una serie | `id`, `code`, `year`, `fields` | `invoice.series.updated` |
| Emisor cambiado | Guardar o recibir el emisor, o guardar los datos de cobro | `source` | `invoice.issuer.updated` |
| Presupuesto hecho | Hacer un presupuesto | `quote_id`, `number`, `total` | `invoice.quote.created` |
| Presupuesto cambiado | Cambiar un presupuesto | `quote_id`, `number`, `fields` | `invoice.quote.updated` |
| Presupuesto enviado | Marcar como enviado uno en borrador, o pedir que se envíe por correo | `quote_id`, `number` | `invoice.quote.sent` |
| Presupuesto aceptado o rechazado | Marcarlo | `quote_id`, `number` | `invoice.quote.accepted`, `invoice.quote.rejected` |
| Presupuesto facturado, en parte o entero | Emitir una factura de él | `quote_id`, `number`, `invoice_id`, `invoice_number` | `invoice.quote.invoiced` |
| Numeración de presupuestos cambiada | Cambiar su prefijo o su formato | `year`, `fields` | `invoice.quote_numbering.updated` |
| Modelo guardado o borrado | Guardar un modelo nuevo, cambiarlo, subir o quitar su logo, o borrarlo | `template_id`, `name` | `invoice.template.saved`, `invoice.template.deleted` |
| Correo pedido, enviado o no enviado | Pedir que se envíe una factura, que el servidor de correo lo acepte o que no salga | `id` (del correo), `invoice_id`, `number`; nunca la dirección | `invoice.email.requested`, `invoice.email.sent`, `invoice.email.failed` |
| Correo de un presupuesto pedido, enviado o no enviado | Lo mismo, con un presupuesto | `id` (del correo), `quote_id`, `number`; nunca la dirección | `invoice.quote_email.requested`, `invoice.quote_email.sent`, `invoice.quote_email.failed` |

Contrato del origen con Ventas: `source.type` es el `source_type` del documento (`sale`, `manual`,
`substitution`, `rectification`, `refund`, `void`); `source.sale_id` la venta de la que sale (también en
su F3 y en sus rectificativas), `source.refund_id` la devolución de una rectificativa por devolución y
`source.void` es `true` en la de una anulación. Con él `sale.sale.record_invoice` enlaza con su cobro, su
devolución o su anulación un documento que quedó «pendiente» y se emitió después: Facturación se lo pide
por nombre en la misma operación que lo emite (también con «Emitir ahora», la API, el asistente o un
reintento del hub), así que la venta y su documento cuadran al terminar; la reacción de Ventas a este aviso,
cuando le llega después, ya no cambia nada.

Qué refresca cada aviso: la lista, la ficha, la factura de una venta y el documento, con «emitido»,
«rectificada» y «pagada»; las series, el siguiente número, el estado de la numeración, los huecos y el
libro, con «emitido» y los de series; los correos de una factura, con los tres avisos del correo y con los cambios de la ficha del
cliente; el emisor, con «emisor cambiado»; la lista y la hoja de los presupuestos, con sus seis avisos; los correos de un
presupuesto, con los tres avisos de su correo y con los cambios de la ficha del cliente; la numeración de los
presupuestos, con «presupuesto hecho» y «numeración de presupuestos cambiada»; y los modelos, con «modelo guardado»,
«modelo borrado» y el cambio del logo del negocio, el que enseña un modelo sin logo propio; con los tres, también el
documento, que lleva su logo y su color. La ficha de una factura y la hoja de un presupuesto, que dicen su modelo, también con «modelo guardado» y «modelo borrado».

### A qué reacciona

| Aviso | De | Qué hace | Servicio |
|---|---|---|---|
| Venta cobrada (`sale.sale.completed`) | Ventas | Emite su F2 o su F1 (F01, F02) | `invoice.invoice.create_from_sale` |
| Venta devuelta (`sale.sale.refunded`) | Ventas | Emite la rectificativa de la devolución (F09, F10) | `invoice.invoice.rectify_from_refund` |
| Venta anulada (`sale.sale.voided`) | Ventas | Emite la rectificativa del tique entero (F07) | `invoice.invoice.rectify_from_void` |
| Dos fichas de un cliente fusionadas (`customer.customer.merged`) | Clientes | Pasa los presupuestos y las facturas de la ficha que desaparece a la que se queda; el presupuesto que llevaba el nombre de la primera toma el de la segunda, y lo que dice una factura emitida no cambia (F29, F35) | `invoice.customer.reassign` |
| Datos de un cliente borrados (`customer.customer.erased`) | Clientes | Quita la dirección de los correos de sus facturas y de sus presupuestos; las facturas y los presupuestos se conservan (F26, F34) | `invoice.email.forget_customer` |

Cada reacción corre como el sistema, en su propia transacción, y es idempotente: una por venta, una
por devolución y una por anulación. El documento lo pide antes Ventas dentro de su cobro, su anulación o
su devolución; el reparto de avisos del hub le entrega después estos avisos y, si aquel quedó «pendiente»,
lo reintenta a los 2, 4, 8… segundos hasta 8 veces; pasado eso, sale con «Emitir ahora» (INVOICE-F06).

### Lo que necesita de otras apps

- **Ventas** (por nombre, sin requisito: es Ventas la que requiere Facturación, y un negocio puede facturar sin el
  TPV): `sale.sale.invoice_source`, por nombre y con el permiso de la plataforma, para emitir
  el documento de una venta o la rectificativa de su anulación: la venta tal como se cobró, con sus líneas y lo
  que valía cada una antes de descuentos y, si está anulada, cuándo y por qué, bloqueada hasta que acaba la
  emisión (INVOICE-F01, INVOICE-F02, INVOICE-F06, INVOICE-F07); `sale.refund.invoice_source`, igual, para
  emitir la rectificativa de una devolución: la devolución con lo que vuelve y lo que la venta llevaba devuelto
  hasta ella, con la venta bloqueada igual (INVOICE-F09, INVOICE-F10); `sale.sale.get`, por nombre, para
  encontrar la venta de la que se pide la factura tal como la ve quien pregunta (las suyas, sin «Ver las ventas
  de todos»): basta con poder ver facturas (INVOICE-F20); `sale.refund.get`, por nombre y con el permiso de la
  plataforma, para nombrar una devolución por su id (INVOICE-F09, INVOICE-F10); `sale.receipt_code.resolve`,
  igual, para saber qué venta abre el código de un tique y si ha caducado (INVOICE-F04); y
  `sale.sale.record_invoice`, igual, para dar a la venta, a su anulación o a su devolución el documento que
  esperaba (INVOICE-F06). Con Ventas desactivada no hay ventas de las que emitir; la página pública dice que el
  código no abre ningún tique (INVOICE-F04) y lo que se pregunta por una venta o una devolución contesta que Ventas
  no está activa. Para el precio de una partida del catálogo lee «Precios con IVA incluido» con `sale.settings.get`,
  igual (INVOICE-F47); sin Ventas, los precios lo llevan, como en una caja.
- **Impuestos** (requisito): la regla congelada en cada línea de la venta (impuesto, régimen,
  calificación, tipo y recargo) y, en el alta manual por categoría, la regla vigente el día de la factura
  (`resolve_tax`, en el territorio fiscal del negocio); el impuesto de un territorio (`tax_kind_of`,
  `business_tax_kind`) para lo que no tiene regla: la línea con tipo tecleado (el territorio del negocio) y la
  de una venta cuya regla ya no existe (el territorio que la línea congeló al cobrarse); el redondeo a mitad
  hacia arriba (`round_half_up`); y, para quitar el impuesto a un precio del catálogo que lo lleva, la regla de hoy
  de su categoría y su reparto (`split_amount`) (INVOICE-F47). El nombre del impuesto del tipo de una línea tecleada («IVA %», «IGIC %»,
  «IPSI %») lo lee la pantalla de `tax.settings.get` (`tax_kind`, con `useTaxKind()` de Impuestos), la única
  fuente: `invoice.invoice.line_defaults` solo da el tipo general y no repite el impuesto. Lo ya emitido se rotula por lo que
  declaró (el impuesto de su desglose; «Imp. %» si mezcla),
  nunca por el territorio de hoy: la misma regla que la cifra de impuestos de Ventas (SALE-F28), que dice el
  impuesto de las ventas del periodo, «Impuestos» si mezclan, y el del territorio solo sin ventas.
- **Clientes** (requisito): la ficha del cliente (nombre o empresa, NIF, domicilio y país) que rellena
  los datos fiscales en el alta manual, en la sustitución y en la F1 de una venta que no los trae; su correo, el que se
  propone al enviar una factura (F26); y, en la hoja de un presupuesto, `customer.customer.list` y
  `customer.customer.detail` para encontrar la ficha del cliente de un documento que se pasa con el asistente (F41).
- **Plataforma**: la moneda del negocio (`base.business.get`, la de su país), que guarda la factura que haces a mano; y su
  logo, el que enseña un modelo sin logo propio y el A4 de un documento sin modelo (INVOICE-F39).
- **Inventario y Servicios** (por nombre, sin requisito): `inventory.product.list` y `service.service.list`, con los
  permisos de quien escribe, para buscar los productos y los servicios que puede llevar una partida (INVOICE-F47); con
  la app apagada o sin permiso para ver lo suyo, ese catálogo no sale; de una apagada se dice su nombre y para qué sirve
  (`base.app.get`).
- **Impresión** (por nombre, sin requisito): `printing.job.create` con la página A4 de una factura para la
  impresora del sistema (F18), en un punto de guardado propio; sin Impresión encendida, sin impresora del
  sistema o si la rechaza, no se encola nada y la imprime el dispositivo.
- **VeriFactu** (por nombre, sin requisito): `verifactu.record.by_invoice`, el QR que lleva esa página A4.
- **Plataforma, el correo** (`base.business_mail`): el remitente de ERPlora, que solo entrega a las personas del negocio
  (`recipients`, `is_member`), el correo del propietario para las respuestas y el servidor de correo (F26).

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| VeriFactu | Registrar cada documento emitido y encadenar su huella | `invoice.invoice.issued` + la factura (requiere `invoice`) |
| VeriFactu | Su «Crear factura de prueba» | `invoice.invoice.create` |
| Ventas | Emitir el documento de su cobro, su anulación y su devolución, dentro de ellos (requiere `invoice`) | `invoice.invoice.create_from_sale`, `invoice.invoice.rectify_from_void`, `invoice.invoice.rectify_from_refund` |
| Ventas e Impresión | El emisor de sus papeles | `invoice.issuer.get` |
| Plataforma (Inicio) | Los pasos «Los datos de tu negocio» (F21) y «Tu numeración de facturas» (F14) de «Termina de configurar tu negocio» | `invoice.issuer.get`, `invoice.numbering.status` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver facturas, series, numeración y emisor; imprimir y descargar en PDF una factura | sí | sí | sí | sí | `invoice.view_invoice` |
| Ver las facturas de todos (sin él, solo las suyas: las que emitió, las de sus ventas y lo que las rectifica o sustituye) | sí | sí | sí | no | `invoice.view_all_invoices` |
| Descargar en Excel las facturas emitidas | sí | sí | sí | no | `invoice.view_all_invoices` |
| Emitir a mano, facturar una venta, sustituir un tique, marcar pagada, enviar una factura por correo | sí | sí | sí | sí | `invoice.add_invoice` |
| Rectificar (a mano, por devolución y por anulación) | sí | sí | sí | no | `invoice.rectify_invoice` |
| Crear y cambiar series, la numeración de los presupuestos y los modelos de los presupuestos y las facturas | sí | sí | sí | no | `invoice.manage_series` |
| Ver los presupuestos, descargarlos en PDF y ver sus correos | sí | sí | sí | sí | `invoice.view_quote` |
| Hacer, cambiar, marcar como enviados, aceptar, rechazar y enviar por correo presupuestos, y ver los modelos | sí | sí | sí | sí | `invoice.add_quote` |
| Configurar el emisor y los datos de cobro | sí | sí | no | no | `invoice.manage_issuer` |
| Pedir la factura completa de un tique con su código (la página pública, sin sesión) | sí | sí | no | no | `invoice.public` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
Recibir el emisor del SaaS (`invoice.sync_issuer`) no es de ningún papel: solo del sistema. `invoice.public` lo tiene
quien abre la página pública del tique, sin sesión y sin ningún otro permiso; ninguna automatización emite desde ella
sola (riesgo alto, como sustituir un tique en el mostrador).

La gestoría (`hub_accountant`) solo tiene «Ver facturas, series, numeración y emisor; imprimir y descargar en PDF una factura» y «Ver las facturas de
todos»: abre, imprime y descarga en PDF (INVOICE-F25) y en Excel (INVOICE-F24) las facturas emitidas de todos, sin emitir, rectificar ni
configurar nada. Los presupuestos no son de la gestoría: no los ve. Convertir un presupuesto en factura pide los dos
permisos, hacer presupuestos y emitir (`invoice.add_quote` e `invoice.add_invoice`).

## Para quien lo mantiene

- **El Inicio**: `InvoiceConfig.setup` declara dos pasos de «Termina de configurar tu negocio», sin paneles ni
  contadores de la campana:
  - `business_identity` («Los datos de tu negocio», orden 40, `BLOCKING_KEYS`):
    hecho con `configured` de `invoice.issuer.get`, la misma condición con la que `_configured_issuer` rechaza
    emitir, así que «bloquea ⇔ la emisión se rechaza». El ⛔ lo pone `base` (`base.home.setup_steps.LEGAL_STEPS`), nunca la app;
    pendiente, también se le dice a quien no tiene `invoice.manage_issuer` (`actionable: false`, gh:hub#435). El
    domicilio también es obligatorio y el texto lo dice. Lleva a `/invoice/issuer`, la pantalla con el NIF a la
    vista, y se refresca con `invoice.issuer.updated`.
  - **Un solo aviso de emisor**: sin emisor, Facturas y Series no enseñan aviso propio; lo dice el aviso
    `base.blocking` del centro de avisos (`useHubActionNotices` de `base/frontend/lib/action-notices.ts`, por
    `actionNotices` de `frontend/main.ts`, alimentado por este paso) a las mismas personas (también «Esto lo tiene
    que configurar un administrador.» con `actionable: false`, gh:hub#435), y se va solo con `invoice.issuer.updated`. `market-decision`: un aviso por causa — Material Design (m2.material.io/components/banners:
    «Only one banner should be shown at a time»), Primer de GitHub (primer.style/product/components/banner/guidelines:
    no más de un banner por página), Atlassian Forge (developer.atlassian.com/platform/forge/manifest-reference/modules/
    confluence-page-banner: uno a la vez), Shopify (shopify.dev/docs/api/pos-ui-extensions/2025-07/ui-components/
    feedback-and-status-indicators/banner: evitar varios banners a la vez y retirarlos al resolverse), Odoo (un único
    banner de puesta en marcha de Facturación con «Company Data» como primer paso: odoo.com/documentation/14.0/
    applications/finance/accounting/getting_started/initial_configuration/setup.html), Toast (una sola lista de
    configuración a mano en Toast Web: support.toasttab.com/article/Remote-Onsite-Onboarding-Guide), Square (un solo
    sitio para lo pendiente de la cuenta, la guía de configuración y sus avisos: squareup.com/help/ie/en/article/5123-
    square-get-started-guide) y, como contraejemplo, WooCommerce, cuyos avisos de administración amontonados tienen
    plugins solo para esconderlos (wordpress.org/plugins/hide-admin-notices/). Los tests de las páginas montan la
    pantalla como la pinta el hub (`mountInvoice(..., { platformNotice: true })`, con la fuente del centro de avisos
    al lado): cuentan los avisos rojos de la pantalla, que son cero, y el aviso del centro, que es uno.
  - `numbering` («Tu numeración de facturas», orden 50): hecho con `total_series` de
    `invoice.numbering.status`, `required = False` (recomendado), solo para quien tiene `invoice.manage_series`, y
    se refresca con `SERIES_EVENTS` (la serie que nace con el primer documento avisa con `invoice.invoice.issued`).
    Las series nacen solas: darlo por hecho con una ordinaria y una rectificativa del año dejaría el paso pendiente
    hasta la primera devolución y lo haría volver cada 1 de enero sin nada que hacer. Decisión de mercado: ningún TPV ni
    programa de facturación pone la numeración como tarea obligatoria del arranque; todos numeran solos con un
    formato de fábrica y dejan el prefijo y el número de inicio en los ajustes (el arranque de Facturación de Odoo
    pide los datos de la empresa, el diseño, el pago y una factura de prueba, y numera `INV/año/00001` solo,
    <https://www.odoo.com/documentation/19.0/applications/finance/accounting/customer_invoices/sequence.html>;
    Square numera solo y no deja cambiar el número de inicio,
    <https://community.squareup.com/t5/Questions-How-To/Is-there-a-way-to-change-the-invoice-number-so-I-m-not-starting/m-p/42451>;
    Shopify empieza en #1001 con prefijo y sufijo en los ajustes,
    <https://community.shopify.com/t/how-can-i-set-a-specific-starting-order-number-in-shopify/236203>; Business
    Central rellena el siguiente número de su serie y deja crear series aparte,
    <https://learn.microsoft.com/en-us/dynamics365/business-central/ui-create-number-series>; WooCommerce (sus
    plugins de facturas) toma el número de inicio de sus ajustes,
    <https://docs.wpovernight.com/woocommerce-pdf-invoices-packing-slips/invoice-numbers-explained/>; Lightspeed
    numera en secuencia con un prefijo editable,
    <https://resto-support.lightspeedhq.com/hc/en-us/articles/227759668>; Toast no deja tocar el número de cuenta,
    <https://support.toasttab.com/fr-CA/article/Can-a-customer-customize-their-check-numbers-on-POS>; Holded asigna
    los números solo, sin saltos, <https://www.holded.com/es/programa-facturacion>). Lo que sí duele en los foros
    (Square, Shopify) es no poder seguir la numeración de otro sistema una vez empezada: por eso el paso existe,
    recomendado, mientras se puede (antes del primer documento: luego la serie congela su prefijo y su formato), y
    queda hecho para siempre en cuanto el negocio tiene su numeración (la serie de un año nuevo hereda la del
    anterior). La respuesta de la API (`configured`: una ordinaria y una rectificativa del año) no cambia.
- **El correo de una factura** (INVOICE-F26): `InvoiceEmail` (`models_email.py`, migración `0010`) es el registro de cada
  envío (dirección, estado `queued` → `sending` → `sent` o `failed`, cuándo, el código del fallo y la clave de la
  petición, única); la factura no se toca. `invoice.email.send` lo guarda en una transacción corta y, tras el COMMIT,
  `base.outbound` lo entrega en un hilo: `invoice.email.claim` lo toma con `SKIP LOCKED`, el PDF se imprime sin
  transacción (`queries/emails.py::message_of`, con `printed`), el servidor de correo se espera sin conexión a la BD y
  `invoice.email.record` guarda cómo acabó, también ante un fallo que nadie previó. `invoice.email.resume` (tarea
  programada por demanda, `*/5 * * * *`) entrega los que llevan más de 2 minutos sin que nadie los tome
  (`QUEUED_AT_MOST`) y da por `invoice.email_unconfirmed` los que llevan más de 10 enviándose (`SENDING_AT_MOST`). Su
  `pending`, `invoice.email.next_resume` (`queries/scheduled_pending.py`), dice cuándo el primero de esos plazos se
  cumple, contado desde `status_at`, o nada sin correos en cola ni a medias: entonces el worker no entra en el negocio
  por ella. Pedir un correo graba su evento, y su aviso trae la visita que rehace la hora; tomarlo para enviarlo no
  graba ninguno, pero lo sigue siempre el que dice cómo acabó. Un documento de una venta va como «Copia», igual que al descargarlo. El remitente, el «Responder a» y
  los fallos del servidor de correo son de `base/business_mail.py`: hoy el SMTP de OVH, o SES si el despliegue lo vuelve a
  elegir (`config/settings/mail.py`). `Message-ID` sale del id del envío. El registro no está en el archivo fiscal.
- **La copia del PDF de cada correo** (INVOICE-F43): en cuanto el servidor de correo, o la cuenta de la Bandeja desde la
  que sale, toma el correo, `services/email_copies.py` guarda los mismos bytes que llevaba (`business_mail.Letter`) en
  `invoice/sent/<id del correo>.pdf`, bajo el prefijo del negocio en el almacén (`base.storage`), fuera de transacción y
  sin pasar por el límite de espacio; `invoice.email.record` guarda su nombre en `InvoiceEmail.copy_name` (migración
  `0022`). Si el almacén falla, el correo queda enviado igual, sin copia y con `copy_error` `invoice.email_copy_not_kept`,
  y el registro del servidor lo dice sin la dirección del cliente. Un correo que no sale no tiene copia. `apps.py` declara
  la carpeta en `uncounted_media`: no cuenta en el espacio del plan ni en el uso nocturno (`base.files.space`), y Archivos
  no la enseña. La dan `invoice.email.copy` e `invoice.quote_email.copy` (`queries/email_copies.py`), con la misma
  visibilidad que la lista de correos de su documento, leyendo solo bajo el prefijo del negocio que pregunta y solo un
  nombre dentro de `invoice/sent/` (en un almacén en disco, `../` llegaría a los ficheros de otro negocio): un correo
  sin copia, o que no es de ese documento, es 404 `invoice.email_copy_not_found`, y un almacén que no la lee, 503
  `invoice.email_copy_unavailable`. La lista de correos dice de cada uno `copied` y, si no se guardó, `copy_error`, ya
  en el idioma de quien lee. En pantalla, `useDocumentEmails` da cada correo como una línea de `DocumentFacts` con su
  botón de descarga (por `usePdfDownload`, que dice en un aviso el motivo del servidor) y, debajo, `copy_error` tal cual.
- **El modelo de un documento** (INVOICE-F39): `Quote` e `Invoice` heredan su `template` de `Templated`
  (`models_template.py`, migración `0020`), y solo lo ponen `invoice.quote.create`, `invoice.quote.update` e
  `invoice.invoice.create`, con `new_document` (`queries/document_templates.py`), que decide los bloques y la nota con que
  nace. Lo que emite un documento (`_issue`) no lo conoce. Borrar un modelo pasa antes sus documentos, también los
  emitidos, al de los documentos nuevos; los de ese quedan sin modelo (`SET_NULL`).
- **El modelo en la hoja** (INVOICE-F39): `useSheetTemplates.ts` lee los modelos (`invoice.template.list`), da el de la hoja y
  su aspecto con la regla de `document_look` (el elegido, el del documento o el de los documentos nuevos) y, en una hoja
  nueva, no la abre hasta traer los bloques y la nota de `invoice.template.get`: la hoja manda siempre `blocks` y `notes`, y
  vacíos no son los del modelo. Un documento guardado manda `template_id` solo si se ha elegido otro. La ventana
  (`TemplateFormModal.vue`) sube el logo después de guardar, con el id del modelo. El color y el logo del papel son los de
  `InvoicePaper.vue` (`--invoice-paper-color` y `document-paper.css`); con el tema oscuro, el color se aclara hacia el texto
  y el logo va sobre blanco.
- **El aspecto del A4** (INVOICE-F39): `document_look` (`queries/document_look.py`) da el color y el logo de un documento, los
  de su modelo o, sin él, los del de los documentos nuevos: una sola regla para todos, sin seguir la cadena de la
  rectificativa ni de la F3, como el diseño único de la empresa en Odoo (la plantilla que Holded deja elegir vale solo para
  ese documento). Lo piden `render_document`, `render_quote` y la página pública (`look`, que pinta `InvoicePaper.vue`). El
  logo va dentro de la página como `data:` (`base.page_images`): de 709 píxeles de lado como mucho (60 mm a 300 ppp), y
  vacío, con un aviso en el registro, si falta, está roto o pasa de 40 megapíxeles. El color es el `#rrggbb` que solo deja
  guardar la base de datos. El asistente lee `invoice.invoice.document` sin la imagen (`A_PAGE`,
  `base/assistant/read_pages.py`): con ella no le cabría el resto.
- **El PDF, el correo y la factura de un presupuesto** (INVOICE-F33 a INVOICE-F35): el A4 del presupuesto es la misma
  plantilla que el de una factura (`templates/invoice/invoice.html`), que solo pinta lo que le dan
  (`queries/documents.py::render_document` y `queries/quote_documents.py::render_quote`), y su correo es el mismo texto
  (`templates/invoice/email.txt`). El correo de un presupuesto es una fila más de `InvoiceEmail`, con `quote` en vez de
  `invoice` (una de las dos, nunca ambas: migración `0013`), y pasa por el mismo envío tras el COMMIT, `claim`, `record` y
  `resume`; sus avisos son los de `invoice.quote_email.*`. Convertir llama por su nombre a `invoice.invoice.create` en la
  misma transacción, con el presupuesto bloqueado: la factura no sabe de presupuestos y el enlace lo guarda el presupuesto
  (`Quote.invoices`, de uno a muchos por la factura por partes, migración `0020`, que dejó fuera del modelo la columna
  `invoice_id` de la `0013`), porque una factura emitida no se cambia. Lo facturado de cada partida es
  `QuoteLine.invoiced_quantity`, que suma cada partida de la factura con `quote_position`, y lo que tomó cada factura de
  cada partida, `QuoteLineInvoicing` (migración `0026`, que lo rellena solo en los presupuestos de una sola factura: uno
  facturado en varias antes de ella no sabe qué tomó cada una y esas facturas no devuelven nada). Rectificar a mano una
  factura entera (`services/rectifying.py::rectify`) bloquea el presupuesto antes de emitir la rectificativa
  (`quote_conversion.lock_quotes_of`), el mismo orden que convertir —el presupuesto antes que la cadena de VeriFactu—
  para que los dos no se esperen mutuamente, y `quote_conversion.give_back` resta lo que tomó esa factura (o el tique al
  que sustituye una F3) y recalcula el estado con el mismo `_settle` de convertir; la devolución o la anulación de una
  venta no llegan a una factura de presupuesto. Lo que queda por facturar lo
  dicen `quote_rows.py` en el servidor (lo que convierte sin filas) y `rowsToInvoice` de `lib/quoteInvoice.ts` en la hoja. En pantalla, la hoja del
  presupuesto (`pages/QuoteSheetPage.vue`) junta sus piezas `Sheet*`, `BlockInserter` y `DocumentBlock` con los
  composables `useQuoteSheet` (lo que se lee y si se puede escribir), `useQuoteDraft` (lo escrito, sus faltas y si hay
  cambios), `useQuoteSheetActions` (guardar y lo que guarda antes de actuar), `useSheetRows`, `useSheetBlocks` y
  `useKeyboardMove`; de la ficha de factura usa `SendEmailModal` (con `kind="quote"`), `useDocumentEmails`,
  `usePdfDownload` y, para el que ya no se escribe, `DocumentFrame` con su A4 (`invoice.quote.page`). La hoja de una factura nueva (`pages/InvoiceSheetPage.vue`, `/invoice/invoices/new`) es la misma
  hoja: comparte con la del presupuesto `SheetHead`, `SheetParties` (con el cliente entero de `RecipientFields` en su
  hueco `customer`), `SheetBody` (bloques, tabla y totales, con la retención), `SheetFailure`, `SheetFoot`, `SheetLoading`,
  `useSheetPaper` (el emisor, las cifras y el nombre del tipo), `useSheetChanges` (los cambios y Atrás) y
  `lib/sheetProblems.ts`; lo suyo son `InvoiceSheetTerms` (serie, fechas y cobro), `useInvoiceDraft` (lo escrito, sus
  faltas y el cuerpo de `invoice.invoice.create`), `useInvoiceIssue` (emitir y lo que se rechaza, con `useRefusal`) y
  `useInvoiceSheet`. Nada se guarda hasta emitir: no hay borradores de factura. Convertir un presupuesto abre esa misma
  página en `/invoice/quotes/<id>/invoice`: `useQuoteInvoice` lee el presupuesto una vez y llena la hoja con
  `useInvoiceDraft.load` y lo que queda por facturar (`lib/quoteInvoice.ts`; lo que el servidor diga después no la pisa),
  cada partida con la posición de la del presupuesto (`DraftLine.source`, que viaja como `quote_position`), y `useInvoiceIssue`
  emite con `invoice.quote.convert` en vez de `invoice.invoice.create`, con la hoja entera tal como se escribió y el
  cliente (su ficha siempre, vacía para ninguna). Marcar como enviado y el correo pasan el borrador a pendiente con la misma función
  (`services/quotes.py::mark_draft_sent`), que avisa `invoice.quote.sent`.
- **Moneda**: la factura hecha a mano guarda la moneda del negocio, que Facturas pregunta a
  `base.operations.business_currency` como toda app que cobra (BASE-F50), sin copia propia: la de su país, que contesta
  `base.business.get` leído como la plataforma (una API key solo tiene el permiso de su operación); la nacida de una
  venta, la de la venta; una rectificativa, la de su original; la de ERPlora (hub de plataforma), la que manda el SaaS
  en `currency` (EUR, su contrato), y una hecha a mano en ese hub, la que contesta `base` también allí: la del país de
  su emisor (`PLATFORM_ISSUER_COUNTRY`, hub#329). Decisión de mercado: un
  negocio no español emite y guarda su moneda (Odoo, Business Central, Shopify, WooCommerce, Square, Toast, Lightspeed,
  Holded y SumUp emiten en la moneda local del negocio; ninguno deja de emitir por el país). Un negocio español sigue
  en euros, y lo que se manda a la AEAT no cambia (las mismas cifras). El campo `currency` no tiene valor por
  defecto (`0005_currency_from_the_business`, sin migración de datos: lo emitido no se reescribe). Cada fila lleva
  `currency_decimals` (los de `babel`), con los que las pantallas dividen sus céntimos: nunca los de Intl, que le da 0
  al forinto. El documento A4 escribe los importes con esos decimales. Los importes y precios unitarios agrupan
  los millares desde cuatro cifras («1.234,56 €», hub#1090) en la lista, la ficha y el aviso del tope del tique.
- **Hub de plataforma** (INVOICE-F23; PLAN-SAAS §4): el hub propio de
  ERPlora, el slug `PLATFORM_HUB_SLUG` (`erp`, reservado en `live.slugs`: ningún negocio lo puede
  coger y el alta normal del SaaS no lo crea). Mientras su fila conserva el nombre que tuvo antes (`erplora`), es el
  mismo hub y sus facturas entran igual (`base/platform_hub.py`). Las cuatro puertas viven en `base/internal_platform.py`
  (`/internal/platform/invoices`, `/health`, `/{id}`, `/{id}/pdf`) y llaman como sistema a
  `invoice.invoice.issue_platform`, `platform_status`, `platform_document` y `platform_health` (permiso
  `invoice.issue_platform`, sin rol ni ruta ninja). Contrato: `POST /internal/platform/invoices` con el
  cuerpo de `platform_payload()` del SaaS (`id`, `kind`, `series`, `number`, `issued_on`, `rectification`,
  `currency`, `language`, céntimos, `tax_treatment`, `tax_country`, `tax_rate`, `recipient`, `lines`
  (cada una con su `discount_cents`), `rectifies`; esquemas en `schemas/platform.py`) →
  `201 {"status": "issued", "qr", "error": null}` (la misma otra vez, `200` con lo que ya
  hay); `GET …/{id}` → `issued`, `accepted`, `accepted_with_errors` o `rejected` (con su código y mensaje);
  `GET …/{id}/pdf`; un abono de una original que no llegó, 404 `invoice.platform_original_unknown`; más de
  400 € sin NIF, 409 `invoice.platform_recipient_required`; fuera de contrato, 422 con su código. La factura
  guarda `platform_ref` = el `id` del SaaS. `platform.py` traduce el cuerpo del SaaS (puro):
  - **Tipo**: F1 con NIF del pagador; sin NIF, F2 hasta 400 € (RD 1619/2012 art. 4) y 409 por encima
    (`fiscal/invoice_type.py` del SaaS antiguo). Un abono es rectificativa por diferencias (`I`) con el
    tipo del SaaS (R1–R4), o R5 si rectifica una F2.
  - **Desglose** (ADR-0183 del SaaS antiguo, `fiscal/desglose.py`, validado contra la AEAT): `domestic` →
    sujeta S1 a su tipo; `oss` (régimen 17), `reverse_charge` y `not_subject` → no sujeta por
    localización (N2), y `exempt` → E1; todas sin tipo ni cuota (error 1237 de la AEAT), con el importe
    entero de la línea como base. Por eso en una venta OSS la cabecera de Facturación es base = total y
    cuota 0 (el IVA de otro Estado no lo recauda la AEAT); la nota del documento dice «IVA 19 % (DE)». No
    lleva el aviso «VAT included — customer VAT number could not be verified» del PDF antiguo (queda fuera).
  - **Notas**: el aviso que imprimía la factura antigua (inversión del sujeto pasivo, OSS, no sujeta), en
    el idioma del pagador.
  - **Descuento** (los meses gratis de un código promocional): cada línea trae `discount_cents`, el descuento
    sin IVA, de 0 a 10^12 (uno negativo es 422; sin el campo, 0); `net_cents` ya viene descontado. El precio
    unitario es (|base| + descuento) / cantidad y `InvoiceLine.discount_amount` lleva el descuento con el signo
    de la línea (negativo en un abono), así que cantidad × precio − descuento es la base y el A4 lo enseña en
    su columna «Descuento». Sin IVA español la base es el importe entero de la línea, y en OSS ese importe
    lleva el IVA del otro Estado: el descuento lo lleva también (29,99 € al 19 % → 35,69 €). Un mes gratis
    es una factura de 0 € (base y cuota 0 en su clave, S1 al 21 % en una venta nacional; F1 con NIF, F2
    sin él) que se emite, se registra en VeriFactu (`ImporteTotal` 0.00) y se lee por todas las puertas
    como una de pago.
  - **Número**: el del SaaS tal cual; `sequence` = sus últimas cifras; la serie `ERP`/`ERPR` del año nace
    con el formato del SaaS (`{prefix}-{year}-{seq:05d}`) y su contador no se usa. Dos entregas a la vez
    se ponen en cola en el bloqueo de esa serie y la segunda contesta lo de la primera (test con hilos);
    `platform_ref` es único en la base de datos.
  - **Series cerradas a mano** (`platform_series.py`; solo en el negocio de plataforma, `is_platform_hub`): las
    rechaza cada operación que elige, crea o cambia una serie, con 409 `invoice.platform_series_closed`
    (`refuse_platform_series`); `refuse_platform_number` rechaza otra serie que imprimiría un número con la forma de
    los de la cuenta, porque llevaría el de una factura suya. `business_series` (`queries/series.py`) son las del
    negocio: la lista, el estado de la numeración y la predeterminada leen de ahí. Lo emitido por la cuenta
    (`platform_ref`) no se rectifica ni se sustituye a mano: 409 `invoice.platform_invoice_closed`, y `can_rectify` y
    `can_substitute` son falsos. TICKET, FACT y RECT no son códigos de la cuenta, así que el TPV, el canje de un tique y las
    devoluciones no cambian. La numeración y la emisión de la cuenta no se tocan. El admin de la plataforma no
    pasa por las operaciones: ahí `ERP` y `ERPR` se pueden editar, y lo emitido a mano no usa ninguna de las dos, pero sí
    usaría otra serie hecha ahí que imprima números como los de la cuenta.
  - **Cómo se leen** (`queries/platform_reading.py`): la emisión guarda `source_type` `manual` (`rectification` en un
    abono), `status` `issued` y sin `paid_at`, y ni eso cambia ni se migra. Al leer, `platform_ref` dice lo demás:
    `source_of` da `platform` y `status_of`, `paid`, salvo en un abono o en una abonada entera. De ahí salen la lista, la
    ficha, los enlaces, `can_mark_paid`, el rechazo de `invoice.invoice.mark_paid` (409 `invoice.cannot_mark_paid`), el
    filtro y el orden por estado y el filtro por origen, también en el Excel. `platform` solo sale en la respuesta: no es
    un valor del filtro `source_type`, que Automatizaciones enseña en cualquier negocio. El día del cobro lo tiene la
    cuenta, así que «Pagada el» no sale. El aviso `invoice.invoice.issued`, VeriFactu y el admin de la plataforma leen lo
    guardado. Test: `tests/test_platform_reading.py`.
  - **Entorno**: el registro va al entorno de la AEAT del despliegue (`ERPLORA_ENVIRONMENT=prod` →
    producción; `pre` → pruebas; `verifactu.queries.route.effective_environment`), y su interruptor está fijo
    (409 `verifactu.platform_fixed`).
  - **Salud** (`platform_health`, la puerta `/health`): «listo» solo con el emisor configurado, VeriFactu
    activo y, con `ERPLORA_ENVIRONMENT=prod`, el envío real abierto (`production_open` de
    `verifactu.config.get`, VERIFACTU-F08); si no, 503 `unconfigured` con su motivo. El SaaS solo cobra con
    clave live mientras contesta `ok` (`billing/services.py::invoicing_available` de `ERPlora/saas`), así
    que «cobro real ⇒ factura en la AEAT real» la cumple el código, no la infraestructura. En `pre` no mira
    el envío real.
  - **PDF**: `pdf.py` (WeasyPrint ≥ 66) imprime el A4 fuera de la transacción; solo lee `data:` (nada de
    red). La imagen lleva Pango, HarfBuzz y las fuentes (DejaVu con su cursiva, emojis y
    chino, japonés y coreano; lo comprueba `docker/image.test.sh`), y la caché de Fontconfig en `/tmp`.
- **Alta del hub de plataforma**: `manage.py create_platform_hub` (ensayo; con `--execute` escribe),
  idempotente como el `ensure_platform_hub` del SaaS antiguo. Desde S5 el hub de plataforma es una fila del
  registro (`is_platform`) con su propia BD, como cualquier negocio: si falta, la hace como un alta
  (`base.services.provisioning.platform_hub_register` y `base.tenancy.provision`); después, dentro de esa BD, le pone el emisor
  de ERPlora desde `PLATFORM_ISSUER_LEGAL_NAME`, `PLATFORM_ISSUER_TAX_ID`,
  `PLATFORM_ISSUER_ADDRESS`, `PLATFORM_ISSUER_POSTAL_CODE`, `PLATFORM_ISSUER_CITY`,
  `PLATFORM_ISSUER_PROVINCE` y `PLATFORM_ISSUER_COUNTRY` (por defecto, los datos de ERPLORA CLOUD SL del
  `seed_company_036` antiguo) y fija VeriFactu al entorno del despliegue
  (`verifactu.config.follow_deployment`). En su fila pone el idioma del negocio, `PLATFORM_HUB_LANGUAGE` (español por
  defecto), el de sus documentos y sus correos, porque erplora.com no se lo manda. Nunca escribe encima de otro emisor (otra cadena). En AWS se
  lanza una vez por entorno como tarea ECS puntual de la familia `worker`, que tiene las credenciales del
  migrador para hacer la BD, con el comando `python manage.py create_platform_hub --execute` (primero sin
  `--execute` para ver lo que hará). Su emisor es solo el de su BD: ningún otro negocio lo ve. Una fila que ya existe
  nunca se hace otra vez, se llame como se llame, y solo `--rename` le pone el nombre `PLATFORM_HUB_SLUG` (los pasos, en
  el `README.md` del Hub, «Registro de hubs y `/internal`»).
- **Las apps del hub de plataforma**: empieza con todas las de la tienda encendidas (las que llegaron después de hacerse
  su base, sin sus tablas, apagadas hasta que su propietario las enciende) y su propietario apaga en Apps las
  que no usa, como cualquier negocio; Facturación, VeriFactu y lo que necesitan siguen siempre encendidas y no se pueden desactivar, así
  que las facturas de ERPlora se emiten siempre (`base.activation.platform_states`; test
  `tests/test_platform_apps_chosen.py`).

- Anatomía completa: `apps.py`, `models.py` (`InvoiceSeries`, `Issuer`, `Invoice`, `InvoiceLine`),
  `migrations/`, `schemas/` (`platform.py`, el cuerpo que manda el SaaS al hub de plataforma;
  `document_issuer.py`, el emisor de `InvoiceOut`), `fiscal.py` (aritmética pura: cierre por clave fiscal,
  prorrateo, formato del número), `document_issuer.py` (puro: el emisor de un documento y el NIF que imprime),
  `queries/` (un módulo por tema: `invoices`, `documents`, `refunds`, `series`, `rectifying`, `numbering`,
  `issuer`, `platform_invoices`, `fiscal_archive` y `public`; cómo se lee un documento, en `rows`, y quién ve
  qué, en `ownership`), `services/` (un módulo por tema: `issuer`, `numbering`, `issuing`, `recipient`, `manual`,
  `from_sale`, `substitution`, `rectifying`, `paying`, `series`, `platform_invoices`, `paper` y `public`; lo que
  comparten todos, en `writes`), `events.py`, `live.py`, `api.py`, `admin.py`,
  `templates/invoice/invoice.html`, `locale/`, `frontend/` y un `tests/test_<fichero>.py` por fichero,
  más integración con Ventas y Clientes y concurrencia con hilos.
- **Un reintento no emite dos veces** (INVOICE-F03, F35): la hoja manda con la factura la clave de su intento
  (`attempt_key`, `base/attempts.py`) y el reintento lleva la misma. La factura guarda la clave, única, y la huella de lo
  que mandó; con la misma clave y lo mismo se contesta la factura ya emitida, y con otra cosa, 409
  `invoice.attempt_key_reused`. Se mira antes de nada y otra vez con la serie (o el presupuesto) bloqueada, por si el
  primer intento aún no había terminado. Un presupuesto nuevo (F36), la entrega de un pedido de venta y el alta de un
  cliente usan la misma pieza en su registro.
- **Numeración**: `InvoiceSeries.current_number` se sube con `UPDATE … RETURNING` (Django 6 refresca el
  campo asignado con `F()`) dentro de la transacción del documento: la fila queda bloqueada hasta el
  COMMIT, así que dos emisiones de la misma serie se ponen en cola y un rechazo deshace el número. Nunca
  secuencias de Postgres. Únicas en la base de datos: `(code, year)` de la serie, `(series, sequence)` y
  `(series_code, number)` del documento. Prefijo, formato y siguiente número se bloquean con el **primer
  documento** de la serie (`queries.series.series_started`), no con el contador: una serie que empieza en el 7
  para continuar otro sistema sigue editable hasta que numera (lo cazó el e2e de INVOICE-F12).
- **Una por**: una factura por venta (`sale` con origen `sale`), una rectificativa por devolución
  (`refund`), una por anulación (`sale` con origen `void`) y una F3 por tique (`substitutes`), todas
  como restricciones únicas. Además cada operación bloquea antes la fila que decide (la venta, o la
  factura original) para que la segunda entrega espere y conteste «ya estaba» sin gastar número.
- **La venta de la que sale**: al emitirse, el documento de una venta guarda el número de la venta (`origin`), quién la
  cobró (`sold_by`) y la ficha de Personal a la que se atribuyó (`staff_id`), que Ventas da en
  `sale.sale.invoice_source`; la rectificativa y la F3 que sustituye un tique heredan los de su original
  (`services/issuing.py::_origin_of`), y la factura a mano los deja vacíos. La migración `0016_sale_origin` los copió
  de su venta en los documentos ya emitidos, sin tocar nada más de ellos, y `0017_sale_origin_catch_up` repite la
  copia en los que el código anterior emitió mientras se desplegaba la 0016. De quién es un documento se lee de
  `sold_by` y `staff_id` (`queries/ownership.py`), sin preguntar a Ventas. No salen en la API ni en las pantallas.
- **Inmutable**: ninguna operación cambia importes, partes, número ni fechas de un documento emitido;
  solo `status` y `paid_at` (pagar, cancelar al rectificar entera). Se corrige con una rectificativa
  por diferencias (importes negativos, `rectification_kind = "I"`); nunca se borra.
- **Dinero**: céntimos enteros con signo (las R en negativo); `Decimal` y mitad hacia arriba
  (`apps.tax.queries.calculation.round_half_up`); cantidades con tres decimales, como Ventas.
- **El desglose** (`tax_breakdown`) es una lista, una entrada por clave fiscal, en orden estable:
  `{"tax", "regime", "qualification", "exempt_reason", "rate", "surcharge_rate", "base", "quota",
  "surcharge_quota"}` (sin recargo, `"surcharge_rate": "0.00"` y `"surcharge_quota": 0`); los tipos como
  texto con dos decimales. Lo que cobra una venta
  no se mueve: con el IVA incluido, la base de cada clave sale de dividir lo cobrado y la cuota por
  diferencia, y se reparte a las líneas por resto mayor; sin él, base y cuota son las de las líneas. En
  el alta manual la cuota se calcula una vez por clave sobre la suma de bases. La auditoría (cuota contra
  `base × tipo` con tolerancia de un céntimo por categoría de la clave; solo una clave sujeta lleva
  cuota; base + cuota = total; F nunca negativa) rechaza antes de numerar.
- **La rectificativa por diferencias** reparte el importe sobre lo que **queda** de cada clave (la
  original menos sus rectificativas vivas) por resto mayor, base por proporción y cuota por diferencia;
  si se lleva todo lo que queda de una clave, copia sus cifras tal cual. Entera, niega cabecera,
  desglose y líneas de la original.
- **Fechas**: `issue_date` es el día del negocio al emitir, en su zona horaria; `operation_date`, el
  del cobro (`Sale.business_day`), el de la devolución o el de la anulación; la F3 conserva el del tique. Una factura
  manual puede llevar un `issue_date` anterior, que es también su `operation_date`: la AEAT no admite una fecha de
  expedición futura ni anterior a la de operación. `issued_at` y el orden de la cadena de VeriFactu son siempre los
  del momento en que se emite. La última factura de la serie se lee con la fila de la serie bloqueada, que sigue
  bloqueada hasta que se toma el número: una que se está emitiendo a la vez cuenta.
- **Vencimiento** (`due_date`, opcional, solo el alta manual y la F3 que sustituye un tique que lo tenía): «vencida» no
  es un estado que se guarde. `queries/overdue.py` dice cuándo lo está una factura (emitida, sin sustituir y con el
  vencimiento antes del día del negocio) y da el filtro de la lista, que es también el del Excel.
- **Retención de IRPF** (`withholding_rate`, vacío sin ella, y `withholding_amount`, con el signo del documento; solo el
  alta manual de una F1 y su rectificativa): `withholding.py` da la lista cerrada de tipos y lo retenido, el tipo sobre
  `base_amount` entera, redondeado una vez. `payable_amount` es `total_amount` menos lo retenido y no se guarda. Ningún
  otro importe de la factura depende de ella: base, cuota, total y desglose se cierran antes, y VeriFactu lee solo esos
  (`tests/test_withholding_verifactu.py` emite la misma factura con ella y sin ella, en el mismo número y a la misma hora, y
  compara el registro entero: columnas, XML, huella y QR; igual con su rectificativa). Un tique no la lleva (409
  `invoice.withholding_on_ticket`), así que la F3 que lo sustituye tampoco.
- **El emisor** (`Issuer`, una fila) se copia en cada documento. `invoice.issuer.sync` lo guarda como sistema
  con `{legal_name, tax_id, address, postal_code, city, province, country, version}` (una `version` menor o igual
  que la guardada se ignora), pero nadie lo llama: la foto del SaaS (`PUT /internal/hubs/{id}/state`) no lleva un
  bloque `issuer` y la plataforma no lo entrega (hub#501, cerrada sin planificar): según «Dos identidades» de
  PLAN-SAAS §3.1 punto 2, los datos fiscales del negocio viven y se editan en el Hub y el SaaS solo guarda al
  pagador (`BillingProfile`). El emisor se escribe en el Hub (INVOICE-F21).
- **El NIF que imprime el papel** (`document_issuer.py`): `InvoiceOut` lleva, junto a `issuer_tax_id` (el NIF tal
  como se guarda, el que va a `IDEmisorFactura` y al `nif=` del QR, siempre sin prefijo: con «ES» la AEAT lo
  rechaza), `issuer_vat_number`, el que imprimen el A4 y la pantalla. Un emisor inscrito en el ROI imprime su
  NIF-IVA con el prefijo de su país (`ESB27593136`; Grecia, `EL`; un NIF que ya lo trae no lo duplica) en todas
  sus facturas, también las nacionales; cualquier otro, su NIF tal cual. La composición es una sola,
  `vat_number` de `apps/customer/tax_ids.py`, la misma que escribe el NIF-IVA de un destinatario. Un negocio dice
  que está inscrito con la casilla del emisor (`Issuer.intra_eu_operator`, INVOICE-F21) y cada documento guarda la
  marca con su copia del emisor (`Invoice.issuer_intra_eu_operator`; una rectificativa, la de su original), así que
  una copia se imprime como se emitió. ERPlora lo está siempre: se reconoce por el NIF del emisor de plataforma
  (`PLATFORM_ISSUER_TAX_ID`). `IssuerOut` lleva la marca y `vat_number`, el NIF tal como lo imprimen los
  documentos; el tique y la cuenta de Ventas (`sale.letterhead.get`) leen ese o el `issuer_vat_number` de su
  documento. La etiqueta sigue siendo «NIF» («Tax ID»). Se marca en el Hub y no llega de la cuenta de erplora.com
  porque los datos fiscales del negocio viven en el Hub y la cuenta solo guarda a quien paga ERPlora.
- **`requires = ["tax", "customer"]`**: Facturación no requiere Ventas ni importa nada suyo fuera de las pruebas (lo
  frena el contrato `app-invoice` de import-linter en `pyproject.toml`); lo que necesita de una venta se lo pide por
  nombre, y `source_sale_id` y `source_refund_id` son UUID sin clave ajena. Es Ventas la que requiere Facturación
  (`["tax", "customer", "invoice"]`). `FiscalRecordFollower.vue`, el registro de VeriFactu de un documento seguido en
  vivo, vive en `frontend/components/` y Ventas lo importa de aquí.
- **Contrato con VeriFactu** (`apps/verifactu`, `requires=["invoice"]`; su WORKBOOK, «Contrato con
  Facturación»): `_issue`, tras escribir el documento y su aviso y **dentro de la misma transacción**, llama
  por nombre a `verifactu.record.create` con `{"invoice_id": …}` y la misma sesión, en su savepoint. La
  respuesta de la operación que emitió dice `verifactu_status`: `sealed` (registro sellado en el mismo
  commit), `unavailable` (VeriFactu no está en este negocio: operación desconocida o `app_inactive`; el
  documento sale sin registro) o `pending` (solo un error transitorio de la base de datos: el savepoint no
  deja nada, la factura sigue y la reacción de VeriFactu a `invoice.invoice.issued` lo sella después).
  **Un rechazo de VeriFactu** (409 `verifactu.impossible_record`, `invalid_record`, `recipient_required`, o
  403) es determinista —fallaría igual al reintentar— y el registro de alta se genera al expedir (RD
  1007/2023): **deshace la emisión entera** y la serie devuelve su número; el 409 llega tal cual a quien
  emitía. En un cobro, Ventas lo convierte en su documento «pendiente» con «Emitir ahora» y el motivo a la
  vista (el cobro no se pierde). Un `LiveMisuse` tampoco se traga. Leer la factura después no trae
  `verifactu_status` (el estado vivo es `verifactu.record.by_invoice`). VeriFactu lee la `Invoice` por su id. Lo que necesita está en la fila:
  `number` (NumSerieFactura), `series_code`, `issue_date` (FechaExpedicionFactura),
  `operation_date` (FechaOperacion, si es otra), `issuer_tax_id` / `issuer_name` (IDEmisorFactura,
  NombreRazonEmisor), `customer_tax_id` / `customer_name` / `customer_country` / `customer_id_type`
  (Destinatarios: NIF, o IDOtro con país y tipo 02–07), `invoice_type` (TipoFactura F1, F2, F3, R1–R5),
  `rectification_kind` («I»), `rectifies` → su `number` e `issue_date` (FacturasRectificadas),
  `substitutes` → su `number` e `issue_date` (FacturasSustituidas), `tax_breakdown` (Desglose:
  Impuesto, ClaveRegimen, CalificacionOperacion / OperacionExenta, TipoImpositivo, BaseImponible,
  CuotaRepercutida, TipoRecargoEquivalencia, CuotaRecargoEquivalencia), `tax_amount` (CuotaTotal),
  `total_amount` (ImporteTotal) y `description` (DescripcionOperacion, en **todos** los documentos:
  «Venta {número}» en los de una venta y su F3, los conceptos en una manual y el motivo en una R). El
  número cabe siempre en `NumSerieFactura` (≤ 60 caracteres ASCII imprimibles sin `" ' < > =`: se comprueba al crear o
  cambiar la serie con su secuencia más ancha, y el formato exige el año). El QR, la huella y la
  remisión son suyos; Facturación no los guarda ni los simula.
- **Límites del registro de VeriFactu** (`SuministroInformacion.xsd`): el nombre del cliente y el del
  emisor, como mucho 120 caracteres (`NombreRazon`, `TextMax120Type`); su NIF o documento, 20 (`IDOtro/ID`,
  `TextMax20Type`; un NIF español tiene 9); el número, 60 (`NumSerieFactura`); la descripción, 500. Las
  columnas, los esquemas y los campos de las pantallas los aplican (migración `0003`, reversible); un
  nombre de ficha más largo (la ficha admite 200) se rechaza bajo «customer_name» en una factura y en un
  tique sale sin nombre. La dirección no viaja en el registro: no tiene tope de la AEAT.
- **Caracteres de control**: un XML no puede llevar U+0002 (el que deja un PDF donde partía una palabra) ni los demás.
  Los quita `base/printable_text.py` dos veces: en los esquemas, al entrar el texto, y al emitir cualquier documento
  (`services/issuing.py`), por lo que ya estaba guardado en un presupuesto, una ficha, el emisor u otro documento.
- **Precio unitario y descuento** (RD 1619/2012 art. 6.1.f): `InvoiceLine.unit_price` es el precio por
  unidad **sin IVA y antes de descuentos**, en céntimos con dos decimales (0,8264 €), y
  `discount_amount` el descuento sin IVA, con el signo de la línea; `quantity × unit_price −
  discount_amount` es la base, que es la cifra que cuenta. En las de una venta se calculan desde lo que
  la línea valía a su precio, que da Ventas (`sale.sale.invoice_source`), sin IVA en la misma proporción en
  que se cobró; sin descuento, el precio es la base entre la cantidad. Una rectificativa por diferencias
  lleva una línea por clave con su base como precio.
- **Unidad de la línea**: `InvoiceLine.unit` dice en qué se cuenta la cantidad y por qué va el precio («kg»), vacía en
  lo que se cuenta por unidades, y el A4 la escribe con `quantity_with_unit` y `per_unit_price` de
  `base/business.py`. La copian la factura de una venta, la que sustituye un tique y la rectificativa entera; en
  `invoice.invoice.create`, la línea que la dice (`unit`), como la de un producto al peso de Pedidos de venta. Se
  guarda al emitir: una factura emitida sin ella no la gana después.
- **Devoluciones con artículos**: el importe se reparte solo entre las claves de las líneas que vuelven
  (`sale_line` → su clave congelada, pesada por lo que se cobró de esa parte), sin pasar de lo que queda
  de cada clave; lo que sobre va a las demás. Sin artículos, a prorrata de lo que queda.
- **Destinatario**: una sola lectura para Ventas y Facturación en `apps/customer/tax_ids.py` (NIF, NIE,
  CIF y NIF-IVA de la UE con `python-stdnum`; un NIF extranjero exige su tipo 02–07, el `IDType` de
  `IDOtro`). `create_from_sale` la aplica igual que el alta manual (422 por campo).
- **Administrador de Django**: series y emisor con CRUD completo; una serie no cambia su código, año ni
  tipo una vez creada, ni su prefijo, formato y contador desde que numeró un documento; el NIF del
  emisor se valida como en la operación. Las facturas y sus líneas se ven enteras, con sus campos
  fiscales de solo lectura, sin alta ni borrado desde el admin (la ley obliga a conservarlas y el número
  solo lo da la operación); solo cambian las notas, y marcar pagada se hace con
  `invoice.invoice.mark_paid` (pantalla, API o asistente). Ids y fechas, siempre de solo lectura.
  La regla general del admin es CRUD completo (PLAN §17), pero en lo emitido la ley manda solo lectura.
- **Reacciones**: Ventas llama a las mismas operaciones dentro de su cobro, devolución o anulación (un
  rechazo deshace solo su parte y la venta queda «pendiente»); `events.react(scope, name, payload)` las
  ejecuta como sistema cuando el relay del outbox (`base/relay.py`, en el worker) entrega el
  aviso: si el documento ya existe, responde el mismo sin gastar número; si se rechaza (sin emisor), el
  relay reintenta a 2, 4, 8… s y al octavo intento lo deja (`dead`), y queda «Emitir ahora»
  (`sale.sale.issue_documents`). Los tests entregan el aviso real del outbox (`deliver`) y
  `tests/test_relay.py` lo hace por el tick real del worker.
- **La venta sabe su documento en la misma transacción** (INVOICE-F06): `create_from_sale`,
  `rectify_from_void` y `rectify_from_refund` llaman a `sale.sale.record_invoice` (`_tell_sales`, contexto
  de quien pide más el permiso `sale.record_invoice` de la plataforma, como `apps/reservation`) cuando la
  fila de Ventas ya está escrita sin él: su estado fiscal (`invoice_status`, `void_invoice_status` o el de
  la devolución) no está vacío. Dentro del propio cobro, anulación o devolución ese estado aún está vacío y
  lo escribe Ventas con la respuesta. También en la rama «ya estaba» (repara una venta que quedó
  «pendiente» con su factura emitida). `record_invoice` solo escribe lo que no está
  «emitido» y avisa `sale.sale.invoiced` una vez por documento; «Emitir ahora» no lo escribe dos veces.
- **Validación del NIF**: `python-stdnum` (NIF, NIE y CIF de España; NIF-IVA de la UE con el tipo 02).
- **Asistente**: cada operación declara `ai` (en las escrituras, `risk`: `high` al emitir, sustituir,
  rectificar y en el emisor) y cada campo su `description`. La tarjeta de confirmación nombra cada
  dato por el `title` de su esquema (`gettext_noop`, con su `es` en el catálogo: «Copia», «Líneas»,
  «Tipo de rectificativa», «Siguiente número», «Venta», «Devolución de la venta») o, si no lo tiene,
  por el `verbose_name` de su campo en el modelo, el que da la ficha; un dato sin ninguno sale con el
  nombre técnico y lo para `tests/test_integration_assistant.py`. Un dato que nombra un registro por su id
  lleva la marca `refers` (`base.schemas.assistant.names`) y la tarjeta lo dice por esa lectura, hecha como quien
  pregunta y nunca por el id: la factura y la venta por su número, la devolución por su venta y lo devuelto
  (`invoice.refund.get`), la serie por su código, su año y su nombre (`invoice.series.get`) y el cliente por
  el nombre de su ficha; sin persona detrás, sin permiso para leerlo o si no existe, el dato no sale. El
  producto de una línea a mano es de Inventario, que Facturación no requiere: no sale. El tipo de documento de
  un destinatario extranjero sale con las palabras del formulario (`ForeignIdType`, los `choices` del campo);
  el tipo de rectificativa aún sale con su código (R1–R4): `live` solo etiqueta por los `choices` de un campo
  del modelo con el mismo nombre, y ninguno se llama `rectification_type`.
  Rectificar y su vista previa (`invoice.invoice.rectify`, `invoice.invoice.rectification_preview`) dicen que la
  vista previa se cuenta en la misma respuesta que llama a rectificar, como el cierre de Caja: pedirle contar la
  vista previa y después rectificar hace que el asistente enseñe la vista previa y nunca la tarjeta (lo guarda
  `tests/test_guardrails_assistant.py` para todo el Hub).
  Cada herramienta dice además sus `asks`, las frases en `en` y `es` con que una persona la pide (`live.E020`:
  Facturación está en `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1102), con clientes y números de ejemplo que ninguna
  sonda usa (Carpintería Lema, Fontanería Ortega, `FACT-2025-000317`: «2026» sale en cientos de sondas y
  «Construcciones» comparte raíz con «conste»), las que nombran la factura por su número sin decir «factura» (cada
  palabra de las `asks` suma a toda frase que la diga, y con ella las 13 `invoice.invoice.*` empatan por delante de las
  de VeriFactu), y los `SYNONYMS` del Hub
  (`base/assistant/relevance.py`) leen «pagada», «pagado» y «como cobrada» como una factura pagada (`paid`; «cobrar» y «cobro»
  a secas siguen siendo el cobro de una venta). Así marcar cobrada, rectificar y el resto de las 25 herramientas
  llegan a su operación desde el chat: las frases reales de la QA del asistente
  (`tests/e2e/qa/probes/owner-es-invoice-2026-11-08.json`) quedan entre las 15 herramientas que ofrece el turno,
  «marca como cobrada la FACT-2026-000001» y «rectifícala con una R1» entre las 8 primeras, y una frase propia por
  herramienta solo llega con sus `asks` (`tests/test_assistant_asks.py`). La sonda «…sin tocar caja ni cambiar
  importes» sale 5.ª: live no lee como pedido el «cambiar» detrás de «ni» cuando
  hay un «sin» antes.
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): el número de una factura
  (`InvoiceRefIn`) y de un presupuesto (`QuoteRefIn`), la venta de la que sale una factura (`SaleRefIn`) y el cliente
  de una factura (`RecipientIn`) o de un presupuesto (`QuoteCustomerIn`) llevan la marca que los lee como los buscará
  la escritura (`AN_INVOICE_SAID`, `A_SALE_SAID` y `A_CUSTOMER_SAID` de `schemas/fields.py`; `A_QUOTE_SAID` y
  `A_QUOTE_CUSTOMER_SAID` de `schemas/quotes.py`), con una consulta interna que toma los datos con los nombres de la
  escritura (`queries/said.py`): `invoice.invoice.find` e `invoice.quote.find` buscan con `find_invoice` y
  `find_quote`; `invoice.invoice.sale`, con `sale.sale.get` de Ventas pedido para cualquier venta, como
  `sale.sale.invoice_source` la da para emitir; `invoice.invoice.customer` e `invoice.quote.customer`, con
  `said_customer` de Clientes. Sin herramienta ni ruta; las de permiso fijo llevan su nombre en el catálogo de
  Automatizaciones. Cada una pide el permiso de las escrituras que comprueba, nunca uno de ver que no piden:
  `invoice.invoice.find`, cualquiera de emitir, ver o rectificar, e `invoice.invoice.customer`, emitir (se declaran sin
  permiso y lo miran dentro con `require_any` de la plataforma: la tarjeta de una acción presta el permiso que declara
  una lectura de su app, nunca el que mira dentro, y convertir un presupuesto emite su factura); las de presupuestos,
  hacer presupuestos; las demás, emitir. Convertir un presupuesto emite
  su factura con `invoice.invoice.create`, así que su cliente se busca como el de una factura: con la ficha vacía, la
  emite al cliente que nombran las palabras; al cambiar un presupuesto, la ficha vacía lo desenlaza y no mira
  palabras. Las escrituras declaran `check` con esas lecturas: antes de la tarjeta el turno busca lo dicho como lo
  hará la escritura, lo que encaja con varios o con ninguno vuelve al modelo y la huella de la tarjeta lleva el id
  encontrado (`tests/test_assistant_said_records.py`). Junto al id por el que la escritura toma su registro, la
  tarjeta no lee ni enseña las palabras (`unless`).

### Lo que la ventana de ayuda no enseña

La ayuda del Hub publica el primer apartado hasta su primer `###`, el resumen de cada pestaña (lo que va antes de su
primer `####`) y, de cada flujo hecho en una pestaña o en una de sus ventanas, su título, sus pasos y «Si falla», sin
nombres de código, incidencias ni ids de flujo (`tests/test_help_workbooks.py`). Por eso la ficha, «Rectificar»,
«Factura completa», la página pública y la hoja de la factura son ventanas (`####`) de **Facturas**: así sus flujos
se publican en esa pestaña. Lo que esas partes dejaron de decir, y quien mantiene Facturación necesita:

- Los mensajes llevan el número real («Rectificativa {número} emitida. {original} queda cancelada.», «Rectifica la
  factura {número}. Motivo: {motivo}», «¿Marcar {número} como pagada?», «Editar serie {código}», «Línea {n}: …»,
  «Enviado a <impresora>.», el trabajo «Factura <número>»); la ayuda los enseña con un ejemplo (FACT-2026-000003,
  RECT-2026-000001, FACT, Oficina) o sin el hueco.
- Los marcadores del formato de una serie (`{prefix}`, `{code}`, `{year}`, `{seq}` y `{seq:01d}`…`{seq:09d}`; vacío,
  `PREFIJO-AAAA-NNNNNN`) los enseña la ventana bajo el campo de «Otro formato»; la lista de formatos habituales, con
  el año y el prefijo en todos, está en `frontend/lib/numberFormats.ts`; las tarjetas del asistente dicen el formato por
  su primer número en `numbering_cards.py`, con `fiscal.render_number`; el número es el `NumSerieFactura` de
  VeriFactu, solo ASCII imprimible sin `" ' < > =` (`fiscal.is_number_text`, hub#4270), y el código rechazado sin tarjeta
  del asistente es hub#872 (INVOICE-F12).
- En INVOICE-F03, la categoría fiscal se nombra por su nombre y nunca por su clave (`product.generic`, hub#1149) y el
  botón se enciende al llegar la moneda (hub#938); el filtro de total lee el importe como el resto del Hub
  (hub#1196, INVOICE-F16); un rechazo sin campo del emisor se quita con el primer cambio (hub#854,
  INVOICE-F21); la confirmación que se repite con el número siguiente es la del asistente (BASE-F97, INVOICE-F08).
- Abrir la ficha es INVOICE-F17, crear una serie INVOICE-F12, la impresión A4 PRINTING-F08 y abrir la página de
  la AEAT en la app instalada VERIFACTU-F18, que INVOICE-F14, F16, F17 y F18 ya no citan en sus pasos.
- La factura que pide el cliente es la F3 de INVOICE-F05 («igual que cuando se pide en el mostrador») y su
  impresión, INVOICE-F18; INVOICE-F04 ya no los cita en sus pasos ni en «Si falla», y su «Pantalla:» empieza por el
  título de la ventana de la página pública para que se publique en **Facturas**.

### Decisiones (resueltas con el mercado)

1. **La factura de una venta nace «Pagada»** (Square, Lightspeed, Toast, Odoo TPV): el dinero ya se
   cobró. «Marcar pagada» queda para las emitidas a mano.
2. **Tras sustituir un tique por su F3, se rectifica la F3** (devolución, anulación y a mano): es el
   documento vigente de la operación. El tique sustituido no ofrece «Rectificar».
3. **Anular una venta cobrada emite una rectificativa automática** (R5 del tique), como una devolución;
   el registro de anulación de VeriFactu es para un registro emitido por error y es de VeriFactu.
4. **Tipo de rectificativa**: R5 para un tique; R1 por defecto y R2–R4 a elegir a mano en una factura
   completa (Odoo `l10n_es_edi_verifactu`). Siempre por diferencias («I»): la sustitución «S» de
   VeriFactu no se emite; corregir datos de una factura es rectificarla entera y emitir otra.
5. **Serie por TPV o elegible para la venta**: no; la venta numera en TICKET y FACT.
6. **Continuar la numeración de otro sistema**: sí, con «Siguiente número» mientras la serie no se ha
   usado.
7. **La serie del año nuevo hereda** nombre, prefijo y formato de la del año anterior con su código; la de un año
   anterior a su creación, los de su primer año: la factura se numera en la serie del año de su fecha, como en Odoo,
   que empieza la numeración de ese año en el mismo diario, en vez de rechazarla. La predeterminada
   lo sigue siendo en el año nuevo, como el diario de Odoo, que no cambia con el año, salvo que ya haya otra marcada.
8. **«Activa» gobierna el alta manual** (una inactiva no se ofrece y se rechaza); «Predeterminada» es
   la serie que el alta manual propone.
9. **El empleado emite a mano y marca pagada**.
10. **«Rectificar», no «Devolución»**: en Facturación no se devuelve dinero; eso es Ventas.
11. **Prefijo vacío = el código**, al crear la serie y al cambiarla, y el prefijo se congela con el primer número, como
    el formato (cambiarlo cambiaría la forma de los números siguientes). Una serie que una versión anterior guardó sin
    prefijo numera con su código desde el documento siguiente; los que ya emitió conservan su número.
12. **Dos rectificaciones a la vez** de la misma factura: la segunda espera al bloqueo de la original y
    se rechaza sin gastar número (test con dos sesiones reales).
13. **Una devolución o anulación que llega antes que la factura** se rechaza para que se reintente; Ventas pide antes el documento que
    espera, en la misma operación.
14. **La factura completa (F1 y F3) exige nombre, NIF y domicilio** del cliente (art. 6 RD 1619/2012).
15. **El documento de una venta se emite al cobrar**, dentro de la transacción del cobro (Ventas llama a
    `invoice.invoice.create_from_sale`; igual la devolución y la anulación), y cuando no se pudo (sin
    emisor, importes que no cuadran) la venta queda «pendiente»: la reacción del outbox la reintenta sola
    unos minutos y después queda «Emitir ahora».
21. **La venta y su documento cuadran al terminar la operación que lo emite** (Odoo, Square, Shopify: el
    estado de facturación de un pedido cambia con la factura, no después): pedido a Facturación por la API
    o el asistente, el documento ya está en la venta al contestar; el aviso que llega después no cambia
    nada.
16. **Precio unitario sin IVA y descuento aparte** en cada línea (art. 6.1.f RD 1619/2012).
17. **Una rectificativa por diferencias no inventa un «tipo efectivo»**: una línea por clave fiscal, a su
    tipo; si la devolución trae artículos, solo sus claves.
18. **El formato de una serie exige el año** (si no, la serie del año siguiente, que nace de esta,
    repetiría sus números) y el número es ASCII imprimible de 60 caracteres como mucho, sin `" ' < > =`, que la AEAT
    rechaza en `NumSerieFactura`.
19. **Un tique manual respeta el límite de Ventas** (3.000 € en España, RD 1619/2012 art. 4) y una
    factura manual solo se numera en una serie del año de su fecha.
20. **Un rechazo de VeriFactu deshace la emisión** (revisión fiscal de VeriFactu, 2026-10-15): una
    factura sin su registro de alta no se emite ni se imprime; solo un error transitorio de la base de
    datos la deja «pendiente» de la reacción, y sin VeriFactu en el negocio sale sin registro.

22. **El código del tique para pedir la factura completa (INVOICE-F04)**:
    - **Qué es**: el número de la venta y doce caracteres más, `<venta>-<firma>` (`20261119-0012-K7Q2M9XD3FPA`).
      La firma son los primeros 60 bits, en base32 de Crockford (sin I, L, O ni U), del HMAC-SHA256 del id de la
      venta con la clave secreta del servidor. Nadie puede fabricarlo sin la clave, y uno de otro negocio no abre
      nada aquí: su venta tiene otro id. No se guarda en ningún sitio: lo calcula Ventas
      (`apps.sale.queries.receipt_codes`) para toda venta cobrada como tique, también las de antes, sin migración
      ni relleno, y lo vuelve a calcular igual en cada reimpresión. Al teclearlo se aceptan minúsculas, la O por
      el 0 y la I o la L por el 1. Si se cambia la clave secreta, los tiques impresos siguen valiendo mientras la
      vieja siga en `SECRET_KEY_FALLBACKS`.
    - **Cuánto dura**: cuatro años desde el cobro. Ninguna norma fija otro plazo para pedir la factura
      completa que el cliente puede exigir (art. 7.2 y 7.3 RD 1619/2012); cuatro años es el plazo de
      prescripción (art. 66 LGT) y el que el art. 15.3 da a la rectificativa.
    - **Si se gasta**: no. Emite la F3 una sola vez (lo garantiza `invoice.invoice.substitute`, que la página
      llama como el sistema) y después abre siempre esa misma F3, como el enlace del cliente a su factura.
    - **Una segunda petición**: la misma F3 (`issued: false`, `already: true`), sin gastar número, aunque traiga
      otros datos: corregirlos es rectificar en el mostrador (INVOICE-F08).
    - **Intentos**: diez códigos que no abren nada por conexión y hora (`base.throttle.AttemptLimit`, la del
      inicio de sesión); un código bueno, caducado o no, no cuenta.
    - **En el papel**: un segundo QR tras el del VeriFactu, que no lo sustituye (aquel es para cotejar el tique en la
      AEAT y este para pedir la factura), con una línea encima que dice para qué es y el código debajo, para
      teclearlo cuando la cámara no enfoca o el tique es una fotocopia (Ágora imprime «CREAR FACTURA»; Cuiner, el
      localizador y su QR). Solo en un tique con su documento fiscal emitido o por emitir.
    - **Mercado**: gana el QR del tique que abre una página sin cuenta, donde el cliente escribe sus datos y
      recibe la factura, con un enlace que no caduca a los pocos días y que, la segunda vez, lleva a la factura
      ya emitida (Odoo, Qamarero). Los portales de México cierran el plazo al mes porque allí lo no facturado
      entra en la factura global del SAT, que en España no existe; Square, Lightspeed y Toast no tienen
      autofactura (la hace el personal desde el tique).

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | Odoo TPV | QR en el tique, formulario de datos y «Get my invoice»; el enlace no caduca y la segunda visita va a la factura ya emitida | https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/receipts_invoices.html · https://github.com/odoo/odoo/blob/18.0/addons/point_of_sale/controllers/main.py |
    | Qamarero (hostelería) | QR en el tique: con la cuenta cerrada, pedir la factura | https://qamarero.com/novedades/2023-03-14/ |
    | IKEA España | la factura se pide después con el tique, sin plazo publicado | https://www.ikea.com/es/es/customer-service/facturas-y-tickets-pub45f94310/ |
    | Mercadona | «Solicitar factura» en su portal con el código del tique | https://www.cronista.com/espana/actualidad-es/mercadona-la-ultima-novedad-para-solicitar-las-facturas-de-la-compra |
    | Autofactura en México | el folio del tique, un plazo del comercio por la factura global y el control de tiques ya facturados | https://senhub.mx/blog/autofactura-portal-clientes |
    | Shopify (Sufio) | «Ver factura» en la página del pedido, sin caducidad | https://sufio.com/news/view-invoices-new-customer-accounts/ |
    | Square | sin autofactura: el vendedor guarda el NIF del cliente y emite | https://squareup.com/help/gb/en/article/7054 |
    | Lightspeed | el QR del tique es para pagar; la factura desde un tique la hace el personal | https://k-series-support.lightspeedhq.com/hc/en-us/articles/1260804607150 |
    | Toast | el enlace del recibo digital, sin autofactura | https://support.toasttab.com/en/article/Reprint-and-Resend-Receipt-from-Payment-Terminal |
    | RD 1619/2012 | art. 7.2 y 7.3 (el cliente la exige), 15.3 (cuatro años) y 15.6 (la sustitutiva no es rectificativa) | https://www.boe.es/buscar/act.php?id=BOE-A-2012-14696 |

23. **Cada empleado ve sus facturas; el responsable, las de todos** (Odoo «Facturación: solo mis documentos»,
    Square y Toast «ver las ventas propias / ver todas», como Ventas): las suyas son las que emitió y las de sus
    ventas (el tique, la F3 y las rectificativas de una devolución o una anulación de una venta suya), y un
    documento sigue a su original: la F3 que sustituye a un tique suyo y la rectificativa de una factura suya
    también son suyas, las emita quien las emita, como en Odoo, donde la rectificativa hereda el comercial de la
    original. Una que no ve es el mismo 404 que una que no existe, también al pasarla a completa, marcarla pagada
    o rectificarla. La numeración no se filtra: un hueco o el libro de números son de la serie entera y solo dan
    números, no clientes ni importes.

24. **El Excel de las facturas emitidas** (INVOICE-F24):
    - **El formato es `.xlsx`, con números**: la gestoría trabaja en hojas de cálculo y las cifras deben sumarse sin
      convertirlas. Se escribe con XlsxWriter (la única pieza que se añade; el fichero lo abre cualquier programa).
    - **Una fila por factura y tipo de impuesto, con su propio total** (la AEAT lo pide así: «una línea por cada tipo», y
      el «Total Factura» de cada línea es su base más su cuota más su recargo, en una operación exenta coincide con su
      base). Así la columna «Total» suma el total de lo descargado, sin contar dos veces una factura con varios tipos.
    - **Los mismos filtros que la lista**: se descarga lo que la lista deja (fecha, estado, tipo, serie, búsqueda…), como
      exportan Clientes, Inventario y Control horario. Los filtros de la lista no se vuelven a escribir en la descarga.
    - **Recargo**: sus dos columnas salen solo si alguna factura de lo descargado lo lleva.
    - **Un tique y su factura completa suman una vez**: las dos filas siguen en el fichero, pero la factura no repite los
      importes de su tique, con la misma regla que «Facturado» e Ingresos.
    - **Fuera de Automatizaciones**: lleva el nombre y el NIF de todos los clientes y es para que lo baje una persona, como
      el CSV de Clientes; ninguna automatización lo ejecuta sola.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | AEAT (libros registro) | una línea por cada tipo de IVA o recargo; «Total Factura» de cada línea es su subtotal (base + cuota + recargo); en una exenta, tipo y cuota son cero y el total es la base | https://sede.agenciatributaria.gob.es/Sede/iva/facturacion-registro/preguntas-frecuentes.html · https://sede.agenciatributaria.gob.es/Sede/iva/facturacion-registro/preguntas-frecuentes/libro-registro-facturas-expedidas-iva-irpf.html |
    | Copilot Gestoría | una factura con varios tipos ocupa una fila por tipo; CSV con base, tipo, cuota y total | https://copilotgestoria.com/tutoriales/informes-libro-iva-emitidas |
    | Holded | exporta el listado de facturas desde «Acciones» a Excel, PDF, Google Sheets o por líneas | https://intercom.help/holded/es/articles/6877413-gestionar-tus-facturas |
    | Business Central | «Open in Excel» respeta los filtros de la lista: las mismas filas y columnas que se ven | https://learn.microsoft.com/en-us/dynamics365/business-central/across-work-with-excel |
    | Shopify | los pedidos se filtran y después se exportan; cada impuesto va en sus columnas «Tax # Name» y «Tax # Value» | https://help.shopify.com/en/manual/orders/manage-orders/exporting-orders |
    | Loyverse | los recibos se exportan a CSV con los filtros de fecha y tipo de recibo | https://help.loyverse.com/help/receipts-section-reports-back |
    | Odoo | los informes contables se exportan a PDF o XLSX | https://www.odoo.com/documentation/16.0/applications/finance/accounting/reporting.html |
    | Sage 50 | cualquier documento e informe se exporta a Excel, y también a CSV, PDF, HTML, texto y XML | https://www.sage.com/es-es/blog/exportacion-excel-programa-contabilidad/ |

    Gana: un `.xlsx` sencillo, una fila por factura y tipo con su subtotal, con los filtros de la lista, para quien ve
    todas las facturas. Un CSV con decimales de texto (como exportan Clientes e Inventario) obligaría a la gestoría a
    convertir las cifras; un formato AEAT o varias hojas piden más de lo que ha pedido nadie.

25. **La fecha y el vencimiento de la factura manual** (INVOICE-F03, INVOICE-F16):
    - **La fecha es hoy si no se elige otra, y puede ser un día anterior** mientras no sea anterior a la de la última
      factura de su serie: los números de una serie van en el orden de sus fechas. Es lo que hace Holded: guarda la
      fecha pasada y rechaza la que va antes que facturas ya aprobadas con un número mayor. Nunca es futura: la AEAT
      no admite una fecha de expedición posterior a hoy.
    - **La fecha de operación es la misma**: la AEAT solo admite una fecha de expedición anterior a la de operación en
      los regímenes 14 y 15, que Facturación no emite. Preguntar una segunda fecha complicaría la factura para un caso
      que nadie ha pedido.
    - **El vencimiento es opcional** (ninguna norma lo exige) y nunca anterior a la fecha, como en QuickBooks y Clear
      Books. Sin condiciones de pago con nombre ni plazos: se elige el día.
    - **«Vencida» se ve y se filtra como un estado más**, pero no se guarda ni lo cambia nadie: depende del día.
      «Emitida» sigue trayendo todas las no cobradas, vencidas o no: en QuickBooks, donde son estados separados, se
      pide una vista que las junte.
    - **Sin columna de vencimiento en la lista**: casi todas sus filas son tiques pagados, que no lo tienen; está en la
      ficha y en el papel.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | Holded | conserva la fecha anterior a hoy y avisa con un error si hay facturas aprobadas con un número mayor y fecha posterior | https://intercom.help/holded/es/articles/6887128-configurar-las-preferencias-de-conformidad |
    | AEAT (validaciones de VERI*FACTU) | la fecha de expedición no puede ser futura ni, salvo en los regímenes 14 y 15, anterior a la de operación | https://www.agenciatributaria.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Validaciones_Errores_Veri-Factu.pdf |
    | Sage | el vencimiento no es obligatorio, pero se recomienda; su foro cuenta que una fecha de operación posterior a la de la factura no se valida | https://www.sage.com/es-es/blog/fecha-de-vencimiento-en-facturas/ · https://communityhub.sage.com/es/sage-50/f/discusion-general/259019/configuracion-factura-fechas-operacion-y-emision/619807 |
    | Quipu | el vencimiento es opcional y recomendable | https://getquipu.com/blog/fecha-vencimiento-factura/ |
    | Odoo | la lista de facturas de cliente se filtra por «Overdue» | https://www.odoo.com/documentation/19.0/applications/finance/accounting/payments/follow_up.html |
    | QuickBooks | «Overdue» es una opción del filtro de estado; sus usuarios echan en falta un «no cobradas» que junte las vencidas y las que no. No admite un vencimiento anterior a la fecha | https://quickbooks.intuit.com/learn-support/en-us/reports-and-accounting/is-there-a-way-to-filter-invoices-by-unpaid-status-and-not-just/00/1483510 · https://quickbooks.intuit.com/community/reports-and-accounting-5/please-enter-a-valid-due-date-2024-update-error-57096 |
    | Zoho Invoice | «Overdue» es uno de los filtros de la lista: pasado el vencimiento y sin cobrar | https://www.zoho.com/invoice/help/invoice/more-with-invoice.html |
    | Xero | las vencidas son una parte de las pendientes de cobro; avisa si el vencimiento va antes que la fecha | https://www.xero.com/id/resources/small-business-guides/invoicing/chasing-outstanding-invoices · https://productideas.xero.com/forums/967115-invoices-quotes/suggestions/50816498-invoices-able-to-enter-a-due-date-prior-to-the-i |
    | Square | lo pendiente junta lo no cobrado y lo vencido; «vencida» no se guarda, se calcula con el vencimiento | https://squareup.com/help/au/en/article/6105 · https://developer.squareup.com/forums/t/overdue-in-invoice-status/8143 |
    | Clear Books | el vencimiento tiene que ser posterior a la fecha | https://secure.clearbooks.co.uk/community/problems/17945/likes |

26. **La retención de IRPF de la factura manual** (INVOICE-F03, INVOICE-F08, INVOICE-F17, INVOICE-F18, INVOICE-F24):
    - **No entra en VeriFactu**: la AEAT lo dice sin dudas. La retención no afecta a la base, a la cuota ni al importe
      total, altera solo lo que se paga y no se incluye en el registro de facturación; recomienda que la factura enseñe los
      dos importes, el total y lo que se paga, bien diferenciados. Por eso «Total» sigue siendo el total de la factura y
      debajo van la retención y «Total a pagar», las palabras de su propio ejemplo y las de Quipu y Holded.
    - **Los tipos son los habituales de su cuadro vigente** (desde el 10 de septiembre de 2026): 15 % el general de los
      profesionales, 7 % los que empiezan, 1 % las actividades en módulos y 19 % los alquileres. El 2 % agrícola y forestal
      y los tipos reducidos un 60 % de Ceuta, Melilla y La Palma no los ha pedido nadie.
    - **Es una para toda la factura, sobre toda la base**: es como la llevan Sage 200, Sage 50, Quipu y Chift. Holded la
      deja poner por línea; es más que elegir una vez, y quien facture algo sin retención hace otra factura, como en
      Sage 200.
    - **El recargo de equivalencia no se retiene** (se calcula sobre la base) **y se cobra entero**; el descuento de una
      línea ya está restado de la base; se redondea una vez, sobre la base entera, y no por línea ni por tipo.
    - **Se elige en cada factura, «Sin retención» de entrada**: Sage 50 y Holded la recuerdan en la ficha del cliente y
      TeamSystem Facturas en los ajustes, pero depende de a quién y qué se factura, y recordarla pediría un dato nuevo en
      Clientes que nadie ha pedido.
    - **La rectificativa la lleva en sentido contrario**, como el ejemplo de TaxDown (base −100 €, IVA −21 €, retención
      +15 €, total a pagar −106 €).
    - **Se cobra el líquido**: «Marcar pagada» no guarda importes, así que la factura queda pagada con lo que dice «Total
      a pagar»; no hay un cobro pendiente por lo retenido.
    - **En el Excel, con su signo y por filas**: «Retención» en negativo y «Total a pagar», repartida por la base entre las filas
      de una factura con varios tipos, para que las columnas sumen; solo en un fichero que tenga alguna.
    - **Solo en un negocio español**, como en Teamleader: el IRPF no existe fuera. La ventana no la pregunta y el
      servidor la rechaza también si llega por la API o el asistente.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | AEAT (aclaraciones a los desarrolladores, apartado 20) | la retención no afecta a la base, la cuota ni el importe total, y no se incluye en el registro; recomienda «Total factura», las retenciones y «Total a pagar» | https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/FAQs-Desarrolladores.pdf |
    | AEAT (cuadro de tipos desde el 10 de septiembre de 2026) | 15 % general de los profesionales, 7 % de inicio, 1 % en estimación objetiva, 19 % del arrendamiento | https://sede.agenciatributaria.gob.es/static_files/Sede/Programas_ayuda/Retenciones/2026/CUADRO_TIPOS_RETENCION_IRPF_2026_10sept.pdf |
    | Holded | un porcentaje de retención, también por línea, que reduce el total; los impuestos se rellenan con los del contacto | https://www.holded.com/developers/api-reference/invoices/create-an-invoice · https://help.holded.com/en/articles/6834950-create-an-invoice |
    | Quipu | un apartado aparte para el IRPF; base, IVA, «IRPF (15 %)» y «Total a pagar» | https://getquipu.com/blog/factura-con-retencion/ |
    | Odoo | una retención se resta de lo que se paga | https://www.odoo.com/documentation/19.0/applications/finance/accounting/taxes/retention.html |
    | Sage 200 | en la cabecera, para todas las líneas; en el foro, quien necesita dos casos hace dos albaranes | https://communityhub.sage.com/es/sage-200/f/gestion-comercial/226584/factura-con-irpf-pero-solo-en-determinadas-lineas/552868 |
    | Sage 50 | el porcentaje está en la ficha del cliente y sale en el pie de la factura; en el foro, quien la ve calculada sobre la base más el IVA avisa de que va sobre la base | https://communityhub.sage.com/es/sage-50/f/discusion-general/257926/hacer-un-descuento-irpf-15 · https://communityhub.sage.com/es/sage-50/f/discusion-general/258605/factura-con-retencion |
    | Chift (API única de contabilidades) | en la cabecera, no por línea, y reduce lo que se paga | https://docs.chift.eu/unified-apis/accounting/concepts/spanish-withholding-taxes.md |
    | TeamSystem Facturas (Billin) | la misma retención, por defecto, en todas las facturas | https://www.billin.net/blog/ejemplo-factura-profesional-irpf |
    | SumUp | sobre la base imponible; nunca a un particular | https://www.sumup.com/es-es/facturas/esenciales-de-facturacion/facturas-con-retencion-de-irpf/ |
    | Teamleader | se ofrece si la empresa es de España o de Italia | https://support.focus.teamleader.eu/hc/en-150/articles/25691994541073-Can-I-add-IRPF-Withhold-taxes-on-my-invoice |
    | Zoho (foro) | una factura de alquiler con retención del 19 % vuelve de la AEAT con «El campo ImporteTotal tiene un valor incorrecto» | https://help.zoho.com/portal/en/community/topic/error-al-enviar-factura-verifactu-a-aeat-con-retenci%C3%B3n-del-19-en-factura-de-alquiler |
    | TaxDown | la rectificativa por diferencias lleva la retención en positivo y el total a cobrar en negativo | https://taxdown.es/informacion-autonomos/factura-rectificativa |

27. **El PDF de una factura** (INVOICE-F25):
    - **Un botón propio, «Descargar PDF», junto a «Imprimir / PDF»**: descargar e imprimir son dos acciones en Square,
      Wix y QuickBooks; Holded y TeamSystem Facturas también descargan desde la factura. El diálogo de impresión imprime
      ese mismo A4.
    - **La ficha es ese A4** (INVOICE-F17): de una factura hubo tres versiones (la ficha, el papel que pintaba el
      navegador y el PDF) y quien la emitía no veía lo que recibía su cliente. La ficha enseña el A4 del servidor en un
      marco aislado (`components/DocumentFrame.vue`, `sandbox` sin scripts) cargado de su propia ruta
      (`invoice.invoice.page`, con su CSP: nada que cargar ni ejecutar y solo el Hub lo enmarca), la misma cadena de la
      que sale el PDF (`invoice_page` de `queries/documents.py`): no puede decir otra cosa. No se incrusta el PDF, que
      Chrome de Android no pinta dentro de una página, ni se pinta con una librería; y una página propia pasa la CSP del
      Hub tal como está, cuando meter el HTML en la página (`srcdoc`) exigiría abrir Trusted Types.
    - **Imprimir en el dispositivo imprime ese A4** (`printFrame` de `base/frontend/lib/print.ts`): la ventana del marco
      lo imprime con sus propias reglas de página (A4 y sus márgenes), sin nada de la pantalla; en la app instalada, su
      documento entero va a `print_document`, que solo admite HTML. Imprimir los bytes del PDF exigiría el visor de PDF de
      Chrome en un marco, que el de Android no tiene, o una orden nueva en la app.
    - **Es el A4 que ya imprime el servidor**: la plantilla del papel (`templates/invoice/invoice.html`) pasada a PDF, la
      misma del archivo fiscal de una baja y de las facturas de ERPlora. Una segunda maqueta acabaría diciendo otra cosa.
      Por eso también tiene PDF un tique (Quipu no lo hace: sin cliente no genera PDF).
    - **Se llama como la factura**: `queries/pdf.py::file_name`; lo que Windows, macOS o Android no admiten en un nombre
      pasa a guion, como en Odoo, donde la barra del número se cambia.
    - **El idioma es el del papel**: el de quien lo pide; una factura de la cuenta de ERPlora guarda el de su pagador, y en
      Stripe el PDF va en el idioma del cliente. El cliente de un negocio no tiene idioma guardado.
    - **El QR es el del registro, tal cual** (`verifactu.record.by_invoice`): no se recalcula nada. Lo lleva aunque quien
      descarga no tenga permiso para ver los registros de VeriFactu: es parte de la factura. Un registro que no se puede
      leer no deja hacer el PDF (`qr_of` de `queries/documents.py`, la misma regla que el papel).
    - **Una función, dos puertas**: `printed(ctx, factura)` devuelve los bytes; la usan la descarga y el archivo fiscal, y
      es la que llama quien adjunte la factura a un correo.
    - **Con WeasyPrint, que ya estaba en la imagen** (0 MB más): fpdf2 (1,5 MB) y ReportLab (5 MB) obligan a escribir otra
      maqueta. Medido en la imagen arm64 con medio procesador: 0,2 s una factura de 10 líneas y 1,3 s una de 200 (con el
      equipo muy cargado, de 0,4 a 2,5 s y de 3,2 a 4,3 s); la primera de cada proceso carga la librería y tarda 1,6 s, con
      unos 60 MB de memoria que se quedan. Se hace en la petición, dentro de la lectura, como el Excel: mientras tanto
      ocupa una de las transacciones a la vez del plan. Quien imprima muchas, o antes de esperar un envío, lo hace fuera de
      la transacción (`live.pdf`).
    - **Fuera de Automatizaciones**: es un fichero con el nombre y el NIF de un cliente, para que lo baje una persona.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | Square | en la factura, «More»: imprimir y descargar el PDF son dos acciones | https://squareup.com/help/us/en/article/5137 |
    | Wix | «Más acciones» › «Descargar PDF», aparte de «Imprimir» | https://support.wix.com/es/article/wix-invoices-administrar-las-facturas |
    | QuickBooks | «Imprimir o descargar» › «Descargar» en la factura abierta | https://quickbooks.intuit.com/learn-support/es-global/help-article/customer-statements/descarga-guarda-extractos-formularios-de-ventas-en/L6pyi04NN_ROW_es |
    | Holded | menú de los tres puntos de la factura › «Descargar» | https://intercom.help/holded/es/articles/6877413-gestionar-tus-facturas |
    | TeamSystem Facturas (Billin) | se descarga en PDF desde la vista de cada factura | https://www.billin.net/crear-enviar-facturas/ |
    | Odoo | «Send» › «Download»; en su foro, el nombre del fichero es el número sin las barras | https://www.odoo.com/documentation/18.0/applications/finance/accounting/customer_invoices.html · https://www.odoo.com/forum/help-1/change-pdf-file-name-in-invoice-report-definition-odoo-10-121429 |
    | Cegedim | «Descargar» en la línea de la factura emitida | https://cegedim.helpjuice.com/es_ES/what-does-the-download-function-on-lines-in-sent-invoices-table-do |
    | Stripe | el PDF sale en el idioma preferido del cliente | https://docs.stripe.com/invoicing/customize |
    | Shopify | una vista previa de impresión desde la que se imprime o se guarda | https://help.shopify.com/en/manual/fulfillment/managing-orders/printing-orders/printing-documents |
    | Sage 200 | al imprimir se elige la salida «Fichero pdf» | https://communityhub.sage.com/es/sage-200/f/gestion-comercial/257513/generar-pdf |
    | Quipu | la factura simplificada no genera PDF | https://intercom.help/quipu/es/articles/7182269-crear-una-factura-o-ticket-de-ingreso |

    De Contasimple, Anfix y FacturaDirecta no hay documentación pública de este paso.

28. **El correo de una factura** (INVOICE-F26):
    - **Un botón en la factura y una ventana con la dirección propuesta, editable**: así en FacturaDirecta, Quipu y Holded;
      en Sage 50 el correo sale de la ficha del cliente. Un campo y un texto fijo: los demás dejan además asunto, texto, Cc
      y plantillas, que aquí no hacen falta para mandar una factura.
    - **Quien emite, envía** (`invoice.add_invoice`): en Odoo el botón «Send» es de quien factura. La Gestoría sigue siendo
      de solo lectura: ve los envíos.
    - **El remitente es de ERPlora y las respuestas van al negocio**: un remitente de la plataforma con «Responder a» del
      negocio es lo que hace FacturaDirecta por defecto. En Square, que las respuestas no lleguen al negocio es una queja
      repetida en su foro. El Hub no guarda un correo del negocio: se usa el de la cuenta del propietario, y sin él no se
      envía. El «Responder a» lo pone el servidor, nunca quien llama.
    - **Se reenvía cuanto haga falta y queda cada envío** con su fecha y su dirección (FacturaDirecta, Stripe, Square).
    - **Un fallo se dice y no se reintenta solo** (FacturaDirecta). Un correo no tiene clave que el servidor de correo
      entienda: repetir uno que quizá salió duplicaría el envío, así que el que se queda a medias se da por no confirmado
      (Odoo lo marca como fallido antes de enviarlo por lo mismo:
      https://github.com/odoo/odoo/blob/18.0/addons/mail/models/mail_mail.py). Lo que devuelva después el buzón del cliente no se lee:
      el de ERPlora descarta lo que recibe.
    - **Una demo no envía**: la lleva cualquiera y saldría con el remitente de todos los negocios.
    - **Fuera de Automatizaciones**: lo que sale no se puede recoger; cada correo lo pide una persona.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | FacturaDirecta | «Enviar» en la factura; correos del contacto propuestos y editables, PDF adjunto; se reenvía cuanto se quiera y cada envío queda en el registro; un rechazo se ve y no se reintenta | https://help.facturadirecta.com/es/articles/15121935-enviar-factura-por-email |
    | FacturaDirecta | el remitente es un dominio de la plataforma y «Responder a» es el correo de la empresa | https://www.facturadirecta.com/novedades/nuevo-modo-envio/ |
    | Holded | enviar el documento, revisar el destinatario y el mensaje, confirmar | https://help.holded.com/en/articles/6836216-send-your-invoices-by-email |
    | Quipu | «Enviar por correo» abre una ventana para la factura o el ticket | https://getquipu.com/Manual-de-usuario-de-Quipu-2-0.pdf |
    | Odoo | «Send» en la factura emitida, con el PDF; filtro de las no enviadas | https://www.odoo.com/documentation/18.0/applications/finance/accounting/customer_invoices.html |
    | Contasimple | se envía al cliente desde la factura guardada o la lista | https://www.contasimple.com/academia/como-crear-facturas/ |
    | TeamSystem Facturas (Billin) | se envía desde la lista y desde la vista de cada factura, y se ve el estado del envío | https://www.billin.net/crear-enviar-facturas/ |
    | Anfix | asunto y texto propuestos; dice qué pasó con el correo | https://www.anfix.com/facturacion/notificaciones-de-estado |
    | Sage 50 | el correo va a la dirección de la ficha del cliente, con el PDF | https://communityhub.sage.com/es/sage-50/f/discusion-general/266223/ya-se-puede-enviar-facturas-desde-el-programa |
    | Stripe | enviar y reenviar desde la factura, con registro de los correos | https://docs.stripe.com/invoicing/send-email |
    | Square | se reenvía desde la factura; las respuestas no llegan al negocio, y se quejan | https://community.squareup.com/t5/Questions-How-to/Reply-to-Invoice/m-p/133019 |

29. **Los datos de cobro de la factura manual** (INVOICE-F27, INVOICE-F03, INVOICE-F18, INVOICE-F25, INVOICE-F26):
    - **Guardados una vez en el negocio, puestos por defecto en cada factura y editables en ella**: lo común a Holded
      (formas de pago con su texto visible en el documento y su banco) y Odoo (el IBAN de la empresa se rellena solo y se
      quita en cada factura); es lo que menos trabajo deja a quien factura. Una lista de varias formas de pago (Holded)
      solo hace falta cuando un negocio cobra de varias maneras y se puede añadir después sin rehacer esto; el cobro en
      línea (Square, Toast, Shopify) es otra funcionalidad.
    - **Van en la pantalla del Emisor**: son los datos del negocio que salen en cada factura, como la cuenta bancaria va en
      la ficha de la empresa en Odoo. El mismo permiso, «Configurar el emisor», porque cambiar el IBAN al que pagan los
      clientes es tan delicado como cambiar la razón social (la «estafa del cambio de IBAN»): riesgo alto, ninguna
      automatización lo cambia sola.
    - **Se guardan con la factura**: como el emisor, se copian al emitirla y cambiarlos después no cambia las emitidas.
    - **El IBAN se comprueba**: Odoo rechaza el que no cuadra con su país y sus dígitos de control y Holded tiene un
      validador; un dígito mal tecleado en todas las facturas manda los pagos de los clientes a ninguna parte. Se comprueba
      con `python-stdnum`, que ya usa el Hub para el NIF (la longitud de cada país y los dígitos de control, ISO 13616), sin
      una lista propia. Se guarda sin espacios y en mayúsculas, como lo quiere un banco, y se imprime en grupos de cuatro.
      La forma de pago es texto libre: no hay nada que comprobar.
    - **Por la API y el asistente, lo que no se dice es lo del negocio**: una factura sin `payment_method` ni
      `payment_iban` lleva los datos de cobro, y uno vacío la deja sin él. Guardar los datos de cobro cambia solo lo que se
      envía, como los ajustes de las demás apps.
    - **No los llevan los documentos de una venta ni las facturas de erplora.com**: los primeros ya están pagados y las de
      erplora.com las cobra Stripe.
    - **Fuera de VeriFactu**: el registro no tiene sitio para ellos; la factura se declara igual con ellos que sin ellos.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | Holded | formas de pago guardadas, con un texto visible en el documento y un banco enlazado; una por defecto | https://intercom.help/holded/es/articles/6881253-incluir-formas-de-pago-en-tus-facturas |
    | Holded | la cuenta bancaria lleva su IBAN, y la cuenta por defecto es la que usa la factura; un validador de IBAN propio | https://intercom.help/holded/es/articles/6927398-anadir-y-configurar-un-banco-tarjeta-pasarela-de-pago-o-caja · https://www.holded.com/es/herramientas/validador-iban |
    | Odoo | campo «Banco destinatario» en la factura, que sale en el PDF junto a la referencia de pago | https://www.odoo.com/forum/help-1/change-default-recipient-bank-224462 |
    | Odoo (QR) | el IBAN del negocio se rellena solo en la factura y se puede quitar en cada una | https://www.odoo.com/documentation/17.0/applications/finance/accounting/customer_invoices/epc_qr_code.html |
    | Odoo (`base_iban`) | rechaza un IBAN que no cuadra con su país o sus dígitos de control | https://bugs.launchpad.net/openobject-addons/+bug/1062822 |
    | Sage 50 | los usuarios piden en el foro que la cuenta corriente salga en la forma de pago de la factura | https://communityhub.sage.com/es/sage-50/f/discusion-general/257482/formato-factura-venta/616717 |
    | Shopify | condiciones de pago con fecha de vencimiento en el pedido y su factura | https://help.shopify.com/en/manual/orders/payment-terms |
    | Business Central | la factura lleva sus condiciones de pago, tomadas de la configuración de ventas | https://learn.microsoft.com/en-gb/dynamics365/business-central/sales-how-sell-products |
    | Square | la factura se envía con el medio de cobro ya definido al crearla | https://squareup.com/help/us/en/article/7215-create-and-send-invoice-estimates |
    | Toast | la factura enviada al cliente incluye cómo pagarla (importe completo o anticipo) | https://support.toasttab.com/en/article/How-to-Send-an-Invoice |
    | AEAT (FACe) | el IBAN de una factura, en mayúsculas y sin espacios ni otros signos | https://www.pap.hacienda.gob.es/sitios/sorolla2/es-ES/soporte/Documents/GUÍA-FACTURAS-ELECTRÓNICAS-CON-ERRORES%20-%20v3.pdf |

30. **Los presupuestos** (INVOICE-F28 a INVOICE-F35):
    - **Dentro de Facturación, con numeración propia**: Holded, Quipu, Sage, Square y Stripe hacen el presupuesto en la
      misma facturación, con su propio número, y lo convierten en factura con un botón. El paso intermedio por un pedido
      (Odoo, Business Central, WooCommerce) es un documento que un negocio pequeño de servicios no usa.
    - **No es un documento fiscal**: su numeración es aparte de las series de factura (PRE y el formato de las series de
      entrada, configurable como el de una serie) y no entra en VeriFactu; la factura que sale de él toma su número de su
      serie, como en Holded, Quipu y Business Central.
    - **Los estados que pone una persona** (borrador, pendiente, aceptado y rechazado), los que pone facturarlo
      (facturado en parte y facturado, como «Partially Invoiced» e «Invoiced» de Zoho y «Parcialmente facturado» de
      Holded) y el caducado, que se
      deduce de la validez y no se guarda (Holded, Toast y Stripe). Se cambia mientras está en borrador o pendiente;
      aceptar o rechazar uno caducado se deja, porque el cliente puede contestar tarde, y uno en borrador, porque se le
      pudo dar en mano.
    - **Vale 30 días si no se dice otra cosa**: la validez por defecto de Odoo y la caducidad por defecto de Stripe.
    - **Cliente con el nombre y líneas de texto libre**: los datos fiscales se piden al facturar; las líneas son las de la
      factura a mano (descripción, cantidad, precio sin impuesto y tipo), con el impuesto cerrado una vez por tipo, para
      que el total del presupuesto sea el de su factura.
    - **Convertir abre un borrador que se cambia entero**: Odoo («Create Draft Invoice»), Zoho («Save as Draft»),
      Business Central (la factura sin registrar) y FreshBooks abren la factura del presupuesto para cambiarla antes de
      emitirla, y solo emitir no tiene vuelta atrás. Aquí ese borrador es la hoja de la factura a mano rellena con lo del
      presupuesto y no se guarda hasta «Emitir factura», como la factura a mano: no nace un estado de borrador de factura.
      Al emitirla se abre su ficha, como en Holded y Square.
    - **Factura por partes, por partida y cantidad**: como Odoo, cada partida del presupuesto recuerda la cantidad ya
      facturada y la siguiente factura propone lo que falta; una sección solo vuelve si alguna partida suya trae algo
      (`_get_invoiceable_lines` de Odoo). Una nota va con su sección, como en Business Central el texto unido a una línea
      va con ella: Odoo devuelve todas las notas siempre, y una sección ya facturada volvería vacía, con su nota y un
      subtotal de 0. Holded, QuickBooks y los presupuestos de Zoho
      facturan por porcentaje o importe, que es el anticipo y queda fuera. Se cuenta al emitir, no en un borrador, porque
      el borrador no se guarda. Una factura rectificada entera devuelve lo que facturó, como el abono hecho desde el pedido
      en Odoo y cancelar la factura en Business Central; como la rectificativa es por diferencias de importes por tipo y
      no dice partidas, cada factura guarda lo que tomó de cada una.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | Odoo | presupuesto que se envía por correo; al confirmarlo pasa a pedido y de ahí «Crear factura»; validez por defecto de 30 días | https://www.odoo.com/documentation/18.0/applications/sales/sales/sales_quotations/create_quotations.html |
    | Business Central | oferta de venta con su serie numérica propia; «Convertir en factura» crea la factura y guarda el número de la oferta | https://learn.microsoft.com/en-US/dynamics365/business-central/sales-how-make-offers |
    | Square | presupuesto enviado al cliente; aceptado, «Convertir en factura»; no cuenta como venta en los informes | https://squareup.com/help/us/en/article/7215-create-and-send-invoice-estimates |
    | Shopify | pedido en borrador con precios pactados que se envía al cliente como factura para pagar | https://help.shopify.com/en/manual/b2b/draft-orders |
    | Lightspeed | presupuesto hecho en la pantalla de venta, que después se convierte en venta | https://x-series-support.lightspeedhq.com/hc/articles/25534075147547 |
    | Toast | presupuestos de catering con estados: sin enviar, enviado y aprobado; aprobado, se envía la factura | https://support.toasttab.com/en/article/Getting-Started-Catering-and-Events |
    | WooCommerce | solo con extensión: el presupuesto aceptado se convierte en pedido con un clic | https://woocommerce.com/document/requestquote/ |
    | Holded | presupuesto con estados (borrador, enviado, aceptado, rechazado) y «Convertir › Factura»; la factura recibe su propio número | https://www.holded.com/es/programa-facturacion/presupuestos |
    | Quipu | del presupuesto a factura en un clic, con la numeración propia de la factura | https://getquipu.com/es/generador-de-presupuestos |
    | Sage | cualquier presupuesto se convierte en factura con un clic | https://www.sage.com/es-es/software-contabilidad/presupuestos/ |
    | Stripe | presupuesto con estados (borrador, abierto, aceptado) y «Convertir en factura»; caduca a los 30 días si no se dice otra cosa | https://docs.stripe.com/quotes/overview |
    | Odoo (facturar en parte) | «Create Draft Invoice» crea un borrador con lo que queda por facturar de cada línea (cantidad pedida menos facturada); el pedido sigue «A facturar» hasta «Completamente facturado»; una sección solo sale si le queda una línea por facturar y las notas salen siempre; el abono resta lo facturado | https://www.odoo.com/documentation/18.0/applications/sales/sales/invoicing/invoicing_policy.html |
    | Zoho Books | convertir abre la factura nueva con «Save as Draft»; el presupuesto pasa a «Partially Invoiced» y después a «Invoiced» | https://www.zoho.com/books/help/quote/progress-invoice.html |
    | Business Central (facturar en parte) | «Generar factura» deja una factura sin registrar que se cambia antes de registrarla; en el pedido, «Cantidad a facturar» y «Cantidad facturada» por línea; cancelar la factura devuelve las cantidades | https://learn.microsoft.com/en-us/dynamics365/business-central/sales-how-correct-cancel-sales-invoice |
    | Holded (facturar en parte) | «Previsión de facturación» por porcentaje o importe, también por partida; el presupuesto queda «Parcialmente facturado» y después «Facturado» | https://help.holded.com/es/articles/6987424 |
    | QuickBooks Online | «Progress invoicing»: todo, un porcentaje o un importe por línea, sin pasar del total del presupuesto | https://quickbooks.intuit.com/learn-support/en-us/help-article/invoicing/set-send-progress-invoices-quickbooks-online/L0Ymm6WjR_US_en_US |
    | FreshBooks | «Convert to Invoice» abre la factura para cambiarla y enviarla; no factura por partes | https://www.freshbooks.com/hub/estimates/create-an-invoice-from-an-estimate |

31. **La hoja del documento, sus bloques y el modelo del negocio** (INVOICE-F36 a INVOICE-F42):
    - **Una hoja que es el documento**, la misma para el presupuesto y para la factura a mano, en página completa: lo que
      se ve es lo que sale en el PDF, y los importes los calcula siempre la app. Bloques fijos (emisor, cliente con su «A
      la atención de», tabla de partidas, totales y, en la factura, su número y el QR de VeriFactu) y un juego cerrado de
      bloques libres: texto con título, nota al pie y anexo, que empieza en una página nueva. Una sola columna. No es un
      diseñador libre ni se sube un PDF como plantilla: un PDF no tiene huecos que la app pueda rellenar con fiabilidad.
    - **Secciones y notas dentro de la tabla, como Odoo**: cada fila lleva su clase (`kind`: partida, sección o nota), como
      el `display_type` de las líneas de Odoo; una sección o una nota guarda solo su texto, con los importes a cero, y cada
      sección cierra con el subtotal de las bases de sus partidas. No tocan lo fiscal: el cierre del impuesto por tipo, el
      desglose, la descripción de la operación de VeriFactu y su tolerancia leen solo las partidas, así que la misma
      factura con y sin secciones da el mismo desglose, el mismo registro y la misma huella.
    - **Bloques con «+», asa y plantillas guardadas**, como PandaDoc, Proposify y Notion; el arrastre se puede hacer con el
      teclado (Espacio, flechas, Espacio y Escape), como el de Atlassian y dnd-kit. Los textos van sin formato, con sus
      saltos de línea, como las notas y los términos de Zoho Invoice, FreshBooks y QuickBooks. Los bloques libres se guardan
      en una lista del documento (`blocks`) con una marca que dice dónde van la tabla y los totales; la nota al pie es el
      campo de notas de siempre, debajo de los totales, para que no cambie lo que dicen las facturas ya emitidas ni la API.
    - **El modelo del negocio**: bloques, logo y color, uno para los documentos nuevos y los demás para elegir, como las
      plantillas con logo y colores de Holded, Zoho Invoice y Odoo. Cambiar de modelo en un documento empezado solo cambia el
      logo y el color. El A4 no se guarda (decisión 27): uno ya emitido sale con el logo y el color de hoy de su modelo y sus
      datos de siempre.
    - **El borrador del presupuesto**, antes de «Pendiente», como Holded, Toast y Stripe (decisión 30). Se numera al
      crearse, como en Odoo y Zoho, porque un presupuesto no es fiscal; pasa a pendiente al enviarlo por correo o al
      marcarlo como enviado, como «Mark as sent» de Zoho y de Odoo.
    - **Al convertir pasan todos los bloques**: el cliente, el contacto, las filas con sus secciones y notas, la nota al pie
      y los bloques libres, y en la hoja de la factura se cambia o se quita lo que no deba ir, como el paso a factura de
      Holded, Zoho Invoice y Odoo (decisión 30).
    - **El asistente propone en la hoja**, como las sugerencias de Google Docs: lo propuesto sale resaltado, no cuenta en
      el total hasta aceptarlo y se acepta o se deshace en la hoja, no en la tarjeta del panel, porque nada se guarda hasta
      «Guardar». La hoja ofrece al asistente sus propias herramientas, como las herramientas de página de CopilotKit y las
      herramientas de cliente del AI SDK de Vercel; lo propuesto lo calcula la propia hoja, sin guardar nada.
    - **Lo propuesto se ajusta hablando antes de quedárselo**, como el borrador de Copilot en Word, que se pide cambiar
      con otra frase antes de «Conservarlo», y los cambios pendientes de Copilot Edits: el asistente cambia o quita lo que
      sigue esperando, nombrado por su texto o su título. Lo ya aceptado es el documento y se cambia a mano; proponer
      cambios sobre él, tachado lo viejo y resaltado lo nuevo, queda para INVOICE-F42.

    | Producto | Cómo lo resuelve | Fuente |
    |---|---|---|
    | Odoo | «Add a section» y «Add a note» en las líneas del presupuesto (`display_type` `line_section` y `line_note`); el diseño del documento con su logo y sus colores | https://www.odoo.com/documentation/18.0/applications/sales/sales/sales_quotations/quote_template.html · https://www.odoo.com/documentation/latest/applications/studio/pdf_reports.html |
    | PandaDoc | documento hecho de bloques que se arrastran por su asa, y contenido guardado para no rehacerlo cada vez | https://support.pandadoc.com/en/articles/9714573-content-builder-blocks · https://support.pandadoc.com/en/articles/9714631-content-library |
    | Proposify | documento por secciones que se arrastran, con «Subir» y «Bajar» en su menú, y plantillas reutilizables | https://support.proposify.com/hc/en-us/articles/37745153114651-Adding-and-managing-sections |
    | Notion | «+» para añadir un bloque y el asa `⋮⋮` para arrastrarlo | https://www.notion.com/help/writing-and-editing-basics |
    | Holded | plantillas con logo y colores corporativos; presupuesto en borrador que se convierte en factura | https://intercom.help/holded/es/articles/6883800-crear-y-asignar-las-plantillas-de-tus-documentos · https://www.holded.com/es/programa-facturacion/presupuestos |
    | Zoho Invoice | notas y términos de texto; plantillas; presupuesto en borrador (`draft`, `sent`, `accepted`…) que se marca como enviado con «Mark as Sent» | https://www.zoho.com/invoice/kb/estimates/customer-notes-terms-conditions.html · https://www.zoho.com/kw/invoice/help/quote/other-actions.html · https://www.zoho.com/invoice/api/v3/estimates/ |
    | Google Docs | sugerencias resaltadas que se aceptan o se rechazan en el propio documento | https://support.google.com/docs/answer/6033474 |
    | Microsoft Copilot en Word | el borrador que escribe se ajusta con otra frase y se conserva o se descarta | https://support.microsoft.com/en-us/office/draft-and-add-content-with-copilot-in-word-069c91f0-9e42-4c9a-bbce-fddf5d581541 |
    | GitHub Copilot Edits | los cambios propuestos esperan en el documento, se ajustan con otra petición y se conservan o se deshacen | https://code.visualstudio.com/docs/copilot/chat/copilot-edits |
    | Atlassian (Pragmatic drag and drop) | arrastre accesible, con una alternativa por menú y por teclado | https://atlassian.design/components/pragmatic-drag-and-drop/design-guidelines |
    | CopilotKit | herramientas que registra la página y que el asistente llama para cambiar lo que hay en pantalla | https://docs.copilotkit.ai/frontend-actions |

32. **El PDF de cada correo se guarda** (INVOICE-F43, INVOICE-F26, INVOICE-F34):
    - **Lo que recibió el cliente es la copia de cada envío**, como el PDF que Odoo deja en el historial del documento:
      el A4 de la ficha y «Descargar PDF» dicen lo que dice el documento hoy, con el logo y el color de su modelo de hoy
      (decisión 27), y un presupuesto se sigue cambiando tras enviarlo, como en 9 de los 11 productos mirados. Bloquear
      el presupuesto tras enviarlo (Stripe) o numerar sus versiones añade estados y una pantalla que mantener; la copia
      ya contesta «qué le envié».
    - **Los mismos bytes del adjunto**, guardados en cuanto el servidor de correo (o la cuenta de la Bandeja) aceptó el
      mensaje, nunca impresos otra vez. Un fallo al guardarla no frena el correo: su línea lo dice.
    - **Se baja desde la línea del envío**, con un botón de solo icono, como «Descargar» en la línea de la factura emitida
      de Cegedim; un envío que no salió, o que salió sin copia, no lo lleva.
    - **Fuera de Archivos y del espacio del plan**: es parte del documento, no un fichero del negocio, y se ve con los
      permisos de los correos del documento.

    | Producto | Al editar un presupuesto enviado | ¿Guarda copia de lo enviado? | Fuente |
    |---|---|---|---|
    | Odoo | Se sigue editando en «Presupuesto enviado» | Sí: el PDF del correo queda en el historial del documento | https://www.odoo.com/documentation/17.0/applications/sales/crm/acquire_leads/send_quotes.html |
    | Business Central | Editable mientras está abierto | Sí, si se activa: versión archivada al enviar | https://learn.microsoft.com/en-us/dynamics365/business-central/across-how-to-archive-documents |
    | Shopify (borradores) | Editable; el enlace muestra la versión actual | No consta | https://help.shopify.com/en/manual/fulfillment/managing-orders/create-orders/send-draft |
    | WooCommerce + YITH | Editable | No consta | https://docs.yithemes.com/yith-woocommerce-request-a-quote/category/premium-version-settings |
    | Lightspeed X-Series | Al editarlo vuelve a pendiente (beta) | Cambios en «Activity» | https://x-series-support.lightspeedhq.com/hc/articles/25534075147547 |
    | QuickBooks Online | Editable; solo se ve la versión nueva | No el PDF; historial de auditoría | https://quickbooks.intuit.com/learn-support/en-uk/help-article/audit-log/view-transaction-changes-audit-history-quickbooks/L7obVhic2_GB_en_GB |
    | Xero | Editable en cualquier estado | No; el historial solo dice «Edited» | https://central.xero.com/0/article/Edit-a-quote |
    | Zoho Books | Editable | Historial de cambios | https://www.zoho.com/books/kb/quotes/track-changes-on-quotes.html |
    | Stripe Quotes | Bloqueado; «Revise» crea una revisión | Sí: cada revisión con su PDF | https://docs.stripe.com/quotes/overview |
    | Jobber | Editable; quita la firma del cliente | Sí: la versión anterior en PDF como nota | https://help.getjobber.com/es/articles/quote-approvals/ |
    | Sage 200 | Editable mientras está vivo | No consta | https://desktophelp.sage.co.uk/sage200/professional/Content/SOP/AmendQuotation.htm |

### Lo que NO hace, a propósito

- No envía nada a la AEAT ni calcula la huella ni el QR: eso es VeriFactu.
- No cobra ni devuelve dinero: «Marcar pagada» no toca la caja y «Rectificar» no devuelve dinero.
- No guarda la forma de pago de una venta: vive en Ventas. Los datos de cobro son uno por negocio: no guarda varias formas
  de pago para elegir, no cobra la factura en línea y no imprime el código QR de transferencia.
- No envía facturas por WhatsApp, ni por correo sola: cada correo lo pide una persona (INVOICE-F26). No envía varias a la
  vez, no deja escribir el texto del correo y no sabe si el cliente lo abrió.
- No hace proformas, facturas en borrador ni albaranes. Los presupuestos (INVOICE-F28 a INVOICE-F37) no son documentos fiscales:
  no gastan número de las series de facturas, no llevan QR ni entran en VeriFactu.
- No deja subir un PDF, un Word ni un diseño propio como plantilla del A4, ni poner los bloques en columnas: la hoja tiene un
  juego cerrado de bloques, y el aspecto lo dan el logo y el color del modelo del negocio (INVOICE-F36, INVOICE-F39). Un
  anexo es un bloque de la hoja, no un fichero suelto en el correo.
- Un presupuesto no se acepta en línea desde un enlace, no se firma ni lleva anticipos (un porcentaje o un importe a
  cuenta): se factura por partidas y cantidades (INVOICE-F35).
- No lleva cobros parciales, plazos ni recordatorios de impago.
- No recuerda la retención de un cliente ni la pone sola: se elige en cada factura. Tampoco lleva las retenciones de las
  compras ni hace los modelos 111, 115, 180 y 190.
- No exporta el libro registro de facturas expedidas en el formato oficial de la AEAT; el Excel de las facturas emitidas
  es una hoja sencilla para la gestoría (INVOICE-F24).
- No vigila el techo de la factura simplificada: lo pide Ventas al cobrar.
- No borra ni anonimiza los datos de un cliente en sus facturas (la ley obliga a conservarlas); de sus correos sí quita la
  dirección.

### Qué queda fuera

Lo que no entra tiene su issue abierta:

- Las piezas compartidas que la app pide a `@erplora/ui` y aún no han llegado: [`UI-REQUESTS.md`](UI-REQUESTS.md).
- Cambiar hablando lo que ya está en la hoja de un presupuesto o de una factura, aceptado o escrito a mano (INVOICE-F42):
  hub#3106.
- Elegir de una lista el formato del número de una serie: hub#3007.
