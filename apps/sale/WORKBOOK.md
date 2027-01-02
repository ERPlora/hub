# Workbook — Ventas / TPV (app)
Prefijo: SALE
Alcance MVP: núcleo
Estado de la app: completa (2026-10-31)
Lo que no entra todavía: ver «Lo que queda fuera». La propina (SALE-G06) es de la app Propinas (`tip`), que añade
su paso al cobro (SALE-F39).

> Manual de usuario y especificación de la app `sale`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas). Lo que no entra está en «Lo que queda fuera», con su issue.

## Para qué sirve y para quién

Ventas es la caja del negocio: tocas los artículos o los servicios para hacer la cuenta y la cobras
en efectivo, con tarjeta o entre varios medios. En un restaurante, la cuenta sigue abierta mientras
la mesa come. Cada cobro queda como una venta con su tique o su factura, que después puedes buscar,
reimprimir o devolver.

### En detalle

Ventas / TPV es la **caja registradora** del negocio: se monta la cuenta tocando artículos, se cobra
en efectivo, con tarjeta o repartido entre varios medios, y queda una **venta que ya no se puede
cambiar**, con su número del día, su IVA línea a línea y su tique o su factura. Sirve a los dos
negocios:

- En el **restaurante**, la cuenta vive abierta mientras la mesa come: se le añaden rondas, se manda a
  cocina, se imprime la cuenta para la mesa, se cobra entera o por partes, se divide o se junta.
- En la **peluquería**, cada servicio del tique lleva a la profesional que lo hizo y la cuenta se
  cobra al terminar, con la clienta puesta.

### Quién la usa y qué hace cada uno

- El **empleado** (camarero, recepcionista, cajero): monta la cuenta, pone notas, invita una línea,
  aplica descuentos hasta el máximo del negocio, aparca y recupera cuentas, cobra y consulta sus
  ventas y sus cifras: las que cobró y las que se le atribuyeron.
- El **responsable**: además vende a precio libre, aplica descuentos por encima del máximo, anula una
  cuenta abierta o una línea ya enviada a cocina, anula y devuelve ventas, ve las ventas de todos y las
  cifras de todo el negocio y prepara las
  notas rápidas, las secciones, los medios de pago y los ajustes del TPV.
- El **propietario** y el **administrador**: todo.

### Lo que no hace

Ventas no guarda mesas ni clientes en la cuenta (son de Mesas y de Clientes), no numera facturas ni
habla con la AEAT (se las pide a Facturación en el mismo cobro; la AEAT es de VeriFactu), no mueve el
stock (lo baja Inventario con cada venta) y no cuadra la caja (Caja lee las ventas; Ventas solo le
pregunta si la caja está abierta antes de cobrar en efectivo).

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó.

- **Cobrar por artículos y repartir el pago entre medios**, como
  [Square](https://squareup.com/help/gb/en/article/8421-new-order-and-pay-capabilities-with-square-for-restaurants)
  y [Lightspeed](https://resto-support.lightspeedhq.com/hc/en-us/articles/226405708-Splitting-a-bill).
  No se reparte por asiento.
- **Anular antes de que se mueva el dinero, devolver después**, con motivo y permiso, sin mezclar los
  dos caminos: [Toast — anulaciones](https://doc.toasttab.com/doc/platformguide/adminVoidingOrders.html)
  y [devoluciones frente a anulaciones](https://doc.toasttab.com/doc/platformguide/adminRefundsAndVoids.html),
  Lightspeed, Dynamics 365 Business Central, Square y Shopify trazan la misma línea.
- **La comanda nace al enviar, no al cobrar**, por rondas
  ([Toast — flujo de cocina](https://doc.toasttab.com/doc/platformguide/platformKDSWorkflowUsingCourses.html)).
- **Una cuenta abierta se cobra al precio con que se pidió** (Square Orders, Oracle Simphony, Odoo,
  Business Central): cambiar el precio del catálogo no reprecia una cuenta que ya está abierta.
- **Notas rápidas** preconfiguradas que se aplican de un toque (Lightspeed Restaurant K-Series).
- **Cada servicio lleva a quien lo hizo** y la cita se cobra sin volver a teclearla (Fresha, Vagaro).
- **Tique o factura** según la AEAT: tique (factura simplificada) hasta su límite, factura completa
  con nombre, NIF y domicilio por encima o a petición, copia marcada como duplicado
  ([AEAT — facturas simplificadas](https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/manual-iva-2025/capitulo-10-obligac-formales-suj-registro/obligaciones-materia-facturacion/facturas-simplificadas.html),
  art. 4 del Real Decreto 1619/2012: 3.000 € con IVA en hostelería, comercio al por menor y
  peluquería).
- **Nada en efectivo desde 1.000 €** en un negocio de España, también repartido entre medios (Ley
  7/2012, art. 7).
- **Los dos límites de España, solo en España**: el tique hasta 3.000 € y el efectivo hasta 1.000 € los
  lleva solo un negocio de España, como el TPV de Odoo, que los pone con su localización española
  ([l10n_es_pos](https://apps.odoo.com/apps/modules/13.0/l10n_es_pos)); fuera de España rige la ley de su
  país (en Polonia, por ejemplo, no hay tope de efectivo para quien compra como particular).

## Antes de empezar

- **Impuestos**, **Clientes** y **Facturación** se activan con Ventas y no se pueden apagar mientras Ventas
  esté encendida: sin las reglas de IVA no se cierra ninguna venta, la venta guarda la ficha de su cliente y
  cada cobro sale con su tique (factura simplificada) o su factura, numerados en su serie en el mismo cobro, y
  cada anulación o devolución con su rectificativa. Configura antes el **emisor** en Facturación: sin él se
  cobra igual y el documento queda pendiente, a la vista, hasta «Emitir ahora» (SALE-F29). Facturación no
  necesita Ventas: un negocio que solo factura a mano puede desactivar Ventas y seguir facturando.
- **Inventario** es opcional. Con él, el TPV vende su catálogo y la venta baja el stock; sin él, el
  TPV vende a precio libre por sección y lo dice en la rejilla.
- **Servicios** es opcional (peluquería). Con él, el TPV vende sus servicios (SALE-F38), al precio
  propio de la profesional si lo tiene, y una línea de servicio se puede pagar con un bono de la
  clienta (SALE-F27).
- **Caja** es opcional. Con «Activar caja» encendido, no se cobra en efectivo sin una sesión de caja
  abierta (SALE-F08); con tarjeta y otros medios, sí.
- Los artículos tienen que tener categoría de IVA: si no, salen marcados «Falta el IVA» y no se
  venden.
- **Canarias, Ceuta y Melilla**: si en **Impuestos → Ajustes** el negocio es de Canarias, Ventas dice
  «IGIC» donde dice «IVA» («Falta el IGIC», «Sección (IGIC)», «IGIC que cobra», «Precios con IGIC
  incluido»…); en Ceuta o Melilla, «IPSI». Cambiar el territorio lo renombra al momento, en todas las
  pantallas abiertas. La cifra del impuesto de **Ventas** es la excepción: dice el impuesto con que se
  declararon las ventas del periodo, no el territorio de hoy (SALE-F28).
- De fábrica hay dos medios de pago: **Efectivo** y **Tarjeta**. Bizum, transferencia u otro se
  añaden con el asistente diciendo su tipo (SALE-F37).
- Venta por peso: tecleando la cantidad (SALE-F10); no hay lector de báscula.
- **Moneda**: la del negocio, la de su país, con sus decimales: el euro en España, el esloti en Polonia, el
  yen (sin céntimos) en Japón. El TPV cobra, teclea y escribe en ella, y cada venta guarda la suya: una venta
  ya cobrada se ve, se reimprime y se devuelve en la moneda en que se cobró, aunque la del negocio cambie.
  Los ejemplos de este manual van en euros, como en España.

Configuración inicial, paso a paso:

1. **Ajustes** del TPV: medios permitidos, descuentos y descuento máximo, cliente obligatorio,
   documento por defecto, cabecera y pie del tique (SALE-F34).
2. **Secciones**, si se cobra a precio libre (frutería, varios) (SALE-F35).
3. **Notas rápidas**, si la cocina recibe instrucciones repetidas (SALE-F36).
4. Haz una venta de prueba con cada medio y comprueba el tique y su QR fiscal (SALE-F01, SALE-F02, SALE-F29).

## Pantallas

Ventas / TPV se abre desde el menú **Ventas / TPV** y tiene cinco entradas: **Vender**, **Ventas**,
**Notas rápidas**, **Secciones** y **Ajustes**; las tres últimas, solo para quien puede cambiar los ajustes de
Ventas. «Secciones» son los departamentos del TPV: la
palabra corta cabe en la barra de pestañas de un móvil con las cinco a la vista.

### Vender
Es la caja: aquí se hace la cuenta del cliente y se cobra. Toca los artículos o los servicios del
catálogo para añadirlos a la cuenta, cambia la cantidad o ponles una nota o un descuento si hace falta, y
pulsa **Cobrar** para elegir cómo paga. Si el cliente aún no se va, aparca la cuenta y retómala después
desde **Cuentas abiertas**; en un restaurante, desde aquí también se lleva la cuenta a una mesa y se
envía la comanda a cocina.

#### Detalle
Se abre a pantalla completa de la aplicación; el menú ⋮ de la tira de categorías tiene «Pantalla
completa» / «Salir de pantalla completa» (la del navegador, cuando el dispositivo la permite) y se
cierra tocando fuera, con Esc o con el botón atrás del móvil. Dos zonas:

- **Catálogo**: la tira de categorías de Inventario con su número de artículos, agotados incluidos
  («Todos» primero y, con Servicios, «Servicios» detrás; las demás, en la posición que les dio el negocio
  y, a igual posición, por nombre: INVENTORY-F08; cada una con su nombre entero, en dos líneas si es muy
  largo; si no caben todas, la tira se desliza y, desde que se abre, difumina el borde que esconde más),
  la lupa que abre el buscador («Buscar producto…», por nombre o SKU, cada artículo con su precio y, si no es
  por una unidad, la cantidad a la que se refiere, «32,00 € / kg»; con Servicios busca también sus
  servicios) y la rejilla: artículos con sus iniciales, su precio y, si no
  es por una unidad, la cantidad a la que se refiere («kg», «100 g») (lo agotado, en gris con «Agotado»), y al
  final la baldosa «Precio libre». En «Servicios», cada
  servicio con sus iniciales, su duración y su precio («Desde», «Por hora», «Variable» o «Gratis» si no es
  de precio fijo). Con muchos artículos, «Cargar más», al final de la rejilla, trae los siguientes.
- **Cuenta** (en el móvil, un cajón que abre el botón flotante con el total): arriba, el botón de
  pausa «Aparcar esta cuenta», el de cliente («Asignar cliente» o su nombre), «Cuentas abiertas» con
  su número, y «Cerrar» en el móvil; el título editable («Cuenta nueva») y los chips de cliente,
  «Atiende …» y «Falta el cliente». Cada línea: nombre, precio por unidad, marca de descuento o
  «Invitación», nota y profesional debajo; botones de descuento, nota, invitación y el selector de
  cantidad (una línea enviada a cocina solo enseña su cantidad, «Comanda N», el regalo y el botón ⊗
  «Anular este artículo»; una pagada con bono, «Ya pagado · <bono>», 0,00 € y solo el botón de quitarla). Pie:
  la fila «Descuento de la cuenta» si lo hay, «Total», el botón de descuento, la impresora («Imprimir
  cuenta»), todos de solo icono, y «Cobrar»: el icono del dinero con el importe, que se llama «Cobrar ·
  <importe>». En el cajón del móvil, la barra de arriba y el pie con «Cobrar» se
  quedan siempre a la vista, encima de la barra de pestañas, y lo de en medio (título, chips, pestañas y
  líneas) se desplaza. El nombre del botón de cliente ocupa dos líneas como mucho (uno más largo termina
  en «…»); en un teléfono muy estrecho, el botón se queda en su icono y el chip de cliente de la
  cabecera ya lo nombra.

Con el asistente abierto al lado en una tableta, el catálogo se queda solo y la cuenta pasa a ser el cajón
del botón flotante, como en el móvil.

**El botón atrás del móvil** (en la app instalada de Android) cierra primero lo que está abierto encima,
de uno en uno y empezando por lo último que se abrió (una hoja, «Cuentas abiertas», el cajón de la cuenta,
el buscador de productos, el menú ⋮), y la pantalla se queda en Vender; con nada abierto, lleva al Inicio.
**El Atrás del navegador** (Chrome en un móvil o en una tableta) cierra lo mismo y en el mismo orden; con nada
abierto, vuelve a la pantalla anterior.

Hojas que se abren encima: precio libre, importe de un servicio sin precio fijo, nota, descuento,
«Anular «<artículo>»», «Aparcar cuenta»,
«Quién atiende esta cuenta», «Tienes una cuenta a medias» y el buscador de clientes. Vacía: «Toca un
producto para añadirlo.» y, cuando la pestaña no enseña nada que vender (ni artículos ni, en «Todos», servicios o
menús), «Sin productos.» (o el motivo: Inventario no está activo).
Avisos arriba de la rejilla: artículos sin IVA («N artículos no se pueden vender…» con «Revisar el
catálogo», solo a quien puede arreglarlo). Error de carga: «Error cargando el TPV» con «Reintentar».

#### Cobro
Hoja que abre «Cobrar». Arriba, el importe grande, «Cobrando N líneas de <total>» si hay líneas
marcadas y «Restante» al repartir. A un lado, el resumen («Tique» / «Factura», cliente), con «Factura»
los datos del cliente y, con Servicios, «Líneas pagadas de otra forma»: cada línea de servicio del
cobro con su hueco para pagarla con un bono. Al otro, «Cobros tomados», los medios de pago (el
efectivo, en un negocio de España no disponible desde 1.000 €, con su motivo) y, en efectivo,
«Entregado», una fila con lo que le falta al importe («Marca en el teclado el importe entregado», «Lo
entregado no cubre el total») o, en su sitio, el «Cambio» en grande, y el teclado; con otro medio,
«Importe exacto» y «Cobra <importe> en el datáfono y confirma.»; «Repartir el cobro» y «Añadir este
cobro». Pie: el motivo si no se puede cobrar (los del importe entregado van encima del teclado) y
«Cobrar <importe>» («Cobrando…» mientras va); con la caja cerrada y efectivo, el rechazo y «Abrir
sesión de caja».

#### Cuentas abiertas
Desplegable del icono de tique de la cuenta: «Aparcar esta cuenta» con su explicación, «Cuentas
abiertas» y «Toca una cuenta para retomarla.», y una fila por cuenta abierta del negocio (título o
importe, hora e importe) con su papelera. El importe es el «Total» que enseña la cuenta al abrirla, ya con
su descuento de la cuenta. Vacía: «No hay cuentas abiertas». Un fallo se pinta encima de las filas. Se cierra
tocando fuera, con Esc o con el botón atrás del móvil.

#### Cuenta (precuenta)
Ventana «Cuenta» que abre la impresora del pie («Imprimir cuenta»): el papel que se lleva a la mesa, con el aviso «Cuenta
— no es una factura. El tique fiscal se entrega al cobrar.», y los botones de imprimir y cerrar.

### Ventas
Aquí están las ventas ya cobradas, con las cifras del día o del periodo que elijas. Busca una venta por
su número o por el cliente para ver su tique, reimprimirlo, anularla o devolverla. Si no tienes permiso
para anular o devolver, un responsable te lo aprueba con su PIN. Un empleado ve solo sus ventas, las que
cobró y las que se le atribuyeron; el responsable, el propietario y el administrador ven las de todos.

#### Detalle
Título «Ventas», periodo («Hoy», «7 días», «30 días», «Todo»), seis cifras («Tiques», «Ingresos»,
«Tique medio», «IVA», «Descuentos», «Anuladas») y la tabla (Fecha, Número, Cliente, Pago, Estado,
Total) con el buscador «Buscar número o cliente…», filtros y 50 por página; en una pantalla estrecha, lo que no cabe se
ve al abrir la fila con su flecha (se van primero el número, el pago y el cliente, y después el estado y el total; en el
teléfono queda la fecha).
Por fila: «Documento», «Reimprimir», «Anular» y «Devolver», cada una donde aplica; quien no tiene el
permiso de anular o de devolver también las ve, y un responsable se lo aprueba con su PIN. Vacía: «Aún
no hay ventas.»; cargando: «Cargando…»; error: el aviso con «Reintentar».

#### Documento de venta
Ventana del tique de una venta, que se abre al tocar su fila o «Documento» y, sola, al cobrar en
**Vender**: el papel tal como se imprime (título «Tique» o «Factura», el negocio con su NIF,
el número que le dio Facturación —«Factura FACT-2026-000012», «Tique TICKET-2026-000031»— o, sin
él, el de la venta, fecha, líneas, una fila de IVA por clave fiscal, total, forma de pago, entregado y
cambio, pie), la ✕ y la impresora y, con «Compartir el tique» encendido, **Compartir** (solo el icono, SALE-F44).
Toda impresión desde **Ventas** sale con «DUPLICADO». Error: «Error cargando el documento».
Abierta desde **Ventas**, la ventana tiene su propia dirección: al recargar o al abrir su enlace, también en otra
pestaña, vuelve abierta, también la de una venta de otro periodo. Junto a la ✕, **Copiar enlace** (solo el icono) copia
esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la cierra y deja la lista como estaba.
La que se abre sola al cobrar en **Vender** no tiene dirección propia.

#### Devolver
Ventana «Devolver la venta <número>», que abre «Devolver»: explicación, una tarjeta por forma de pago («Cobrado», «Ya
devuelto», «Devolvible», «Importe a devolver» y, si hace falta, «Devolver por»), «Devolver todo»,
«Qué se devuelve» (las líneas de la venta con una casilla cada una y, en una línea de varias
unidades, «Unidades que vuelven»; la pagada con bono dice «Ya pagado · <bono>» y, marcada, «La sesión
vuelve a <bono>.»), «Motivo» y «Devolver <importe>». Cargando: «Cargando lo que se
puede devolver…»; nada que devolver: «No queda nada por devolver en esta venta.».

#### Anular venta
Ventana «Anular la venta <número>», que abre «Anular»: la explicación, el «Motivo (obligatorio)» y
«Anular» / «Cancelar». Un rechazo se lee dentro de la ventana, que sigue abierta. Sin el permiso de
anular, «Anular» abre encima «Hace falta una aprobación», donde un responsable lo aprueba con su PIN.

### Notas rápidas
Aquí se preparan las notas que más se repiten en las líneas de una cuenta, como «sin sal». Luego, al
poner una nota a una línea en **Vender**, salen como botones y basta con tocarlas en vez de escribirlas.

#### Detalle
Explicación, tabla (Nota, Posición) con buscador, **+** para añadir y, por fila, «Editar» y
«Eliminar». Vacía: «Todavía no hay notas rápidas…»; cargando: «Cargando notas rápidas…». Quien no
tiene el permiso de ajustes no la abre: por su dirección, «Sin acceso» (BASE-F118).
Una nota se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

### Secciones
Las secciones son los departamentos de la caja para cobrar algo que no está en el catálogo, a precio
libre, como las frutas y verduras. Aquí se crean, cada una con el IVA que cobra y en el orden en que
salen. Al tocar **Precio libre** en **Vender**, eliges la sección y escribes el importe.

#### Detalle
Explicación, tabla (Nombre, IVA que cobra, Posición), **+** y, por fila, «Editar» y «Eliminar». Vacía:
«Todavía no hay secciones…»; cargando: «Cargando secciones…». Quien no tiene el permiso de
ajustes no la abre: por su dirección, «Sin acceso» (BASE-F118).
Una sección se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

### Ajustes
Aquí se decide cómo cobra la caja: qué formas de pago acepta, si exige cliente en cada venta, si deja
hacer descuentos y si da tique o factura por defecto. También se escribe lo que sale arriba y abajo del
recibo. Pulsa **Guardar** para que los cambios valgan.

#### Detalle
Cabecera «TPV»: un interruptor o campo por ajuste y «Guardar». Cargando: «Cargando
ajustes…»; error: «No se pudieron cargar los ajustes.» con «Reintentar»; sin permiso,
por su dirección, «Sin acceso» (BASE-F118).

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» (o el texto de su pantalla) mientras llega el primer resultado. |
| Vacío | El texto de su pantalla, con **+** si puede crear. |
| Error | El aviso con «Reintentar»; un rechazo de una acción sale dentro de su hoja o ventana, junto a su campo. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. Sale en cuanto el dispositivo se queda sin red o se corta la conexión en vivo; en **Vender**, encima de la rejilla de artículos. |
| Sin conexión (Vender) | Lo que se toca y no llega al servidor (un artículo, «Cobrar» con la comanda por enviar, un cambio de la cuenta) no hace nada y lo dice: «No se pudo conectar con el servidor. Revisa tu conexión y vuelve a intentarlo en unos segundos.». Al volver la conexión, la cuenta sigue como estaba. |
| App inactiva (`app_inactive`) | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer: sin permiso para cobrar, el pie de la cuenta no tiene «Cobrar» ni sus líneas se marcan para cobrarlas aparte, y la cuenta se monta, se envía a cocina y se aparca para que la cobre otra persona; si su rol cambia con **Vender** abierto, «Cobrar» se va al momento. Si llega por otra puerta, o la ventana de cobro ya estaba abierta cuando cambió su rol, el aviso nombra el permiso con lo que dice su interruptor en el rol, «No tienes permiso para «Cobrar».», sin «Reintentar», y se va en cuanto se lo devuelven. Lo que un responsable puede aprobar con su PIN (anular y devolver una venta, anular una línea enviada, eliminar una cuenta con algo pedido, el precio libre y los descuentos por encima del máximo) sí aparece y, al pulsarlo, pide «Hace falta una aprobación». |

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Vertical | Estado |
|---|---|---|---|
| SALE-F01 | Vender y cobrar en efectivo | común | hecho |
| SALE-F02 | Cobrar con tarjeta u otro medio sin cambio | común | hecho |
| SALE-F03 | Repartir el cobro entre varios medios de pago | común | hecho |
| SALE-F04 | Elegir tique o factura y los datos del cliente | común | hecho |
| SALE-F05 | Cobrar cuando el negocio exige cliente | común | hecho |
| SALE-F06 | Recuperar un cobro que se quedó sin respuesta | común | hecho |
| SALE-F07 | El TPV avisa de lo que hoy no se puede vender | común | hecho |
| SALE-F08 | Cobrar sin la caja abierta | común | hecho |
| SALE-F09 | Vender a precio libre por sección | común | hecho |
| SALE-F10 | Vender por peso, tecleando la cantidad | común | hecho |
| SALE-F11 | Elegir los suplementos de un artículo | común | hecho |
| SALE-F12 | Componer un menú | restaurante | hecho |
| SALE-F13 | Poner una nota en una línea | común | hecho |
| SALE-F14 | Aplicar un descuento a una línea o a la cuenta | común | hecho |
| SALE-F15 | Invitar una línea | común | hecho |
| SALE-F16 | Atribuir la cuenta o una línea a quien atiende | común | hecho |
| SALE-F17 | Aparcar una cuenta y recuperarla | común | hecho |
| SALE-F18 | Eliminar una cuenta abierta | común | hecho |
| SALE-F19 | Abrir la cuenta de una mesa y dejarla en la mesa | restaurante | hecho |
| SALE-F20 | Enviar la comanda a cocina y anular una línea enviada | restaurante | hecho |
| SALE-F21 | Imprimir la cuenta para la mesa (precuenta) | restaurante | hecho |
| SALE-F22 | Cobrar solo una parte de la cuenta | restaurante | hecho |
| SALE-F23 | Dividir la cuenta de una mesa | restaurante | hecho |
| SALE-F24 | Juntar las cuentas de dos mesas | restaurante | hecho |
| SALE-F25 | Pasar la cuenta a otra mesa | restaurante | hecho |
| SALE-F26 | Cobrar una cita desde la agenda | peluquería | hecho |
| SALE-F27 | Pagar una línea con un bono | peluquería | hecho |
| SALE-F28 | Consultar el historial y las cifras de ventas | común | hecho |
| SALE-F29 | Ver y reimprimir el documento de una venta | común | hecho |
| SALE-F30 | Anular una venta cobrada | común | hecho |
| SALE-F31 | Devolver una venta (toda, una parte o por otro medio) | común | hecho |
| SALE-F32 | Devolver la sesión de un bono | peluquería | hecho |
| SALE-F33 | Unir las ventas de dos fichas de cliente | común | hecho |
| SALE-F34 | Ajustar el TPV | común | hecho |
| SALE-F35 | Dar de alta y ordenar las secciones del precio libre | común | hecho |
| SALE-F36 | Preparar las notas rápidas | común | hecho |
| SALE-F37 | Añadir un medio de pago (Bizum, transferencia…) | común | hecho |
| SALE-F38 | Vender un servicio de Servicios | peluquería | hecho |
| SALE-F39 | Cobrar con lo que añade otra app (la propina) | común | hecho |
| SALE-F40 | Ver los alérgenos de un plato al pedirlo | común | hecho |
| SALE-F41 | Marcar la alergia del cliente en una línea | restaurante | hecho |
| SALE-F42 | Elegir los suplementos de un plato del menú | restaurante | hecho |
| SALE-F43 | Leer lo vendido línea a línea | común | hecho |
| SALE-F44 | Compartir el tique | común | hecho |
| SALE-F45 | Enviar el tique por correo | común | hecho |

### SALE-F01 Vender y cobrar en efectivo
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender, Cobro
Pasos:
1. En **Vender**, elige una categoría en la tira de arriba («Todos» enseña todo) o pulsa la lupa y
   busca por nombre o SKU.
2. Toca el artículo: entra como línea de la cuenta. Tocarlo otra vez (mismo profesional, sin nota ni
   descuento) sube la cantidad; el selector de la línea la sube o la baja, y a 0 la línea se quita.
3. Pulsa «Cobrar» al pie de la cuenta, el icono del dinero con «18,50 €» (en el móvil, abre antes la cuenta con el botón
   flotante, que enseña el total). Con el móvil tumbado, la cuenta ocupa toda la pantalla: su barra y
   su pie se quedan fijos, con «Cobrar» a la vista, y las líneas se desplazan entre ellos.
4. En la hoja **Cobro**, con efectivo elegido, marca en el teclado el importe entregado; el cambio
   sale en grande encima del teclado, en la fila que hasta entonces pide el importe. En un móvil bajo,
   el teclado entero queda a la vista en cuanto se abre la hoja, también con la fila de la propina: el
   importe sube junto al título y los botones de encima del teclado bajan a su alto mínimo.
5. Pulsa «Cobrar 18,50 €».
6. La hoja se cierra, la cuenta queda vacía y se abre el **Documento de venta** con el tique. Con
   **Impresión**, el tique sale solo por la impresora de tiques, según sus ajustes (y, si entró
   efectivo, se abre el cajón): se lee «Enviado a Barra.» y el papel en pantalla es ya una copia.
   Sin Impresión encendida, sin impresora de tiques o con el documento fiscal pendiente, el tique se
   imprime desde el Documento de venta. Un fallo de la impresora nunca deshace el cobro.
Entra: los artículos y precios de Inventario; los tipos de IVA de Impuestos; los ajustes del TPV; el
cliente de la cuenta, de Clientes: una cuenta cobrada sin decir el cliente (por el asistente o la API)
sale a nombre del que tiene la cuenta (CUSTOMER-F19), como en el TPV al recuperarla.
Sale: la venta cobrada e inmutable, con número `AAAAMMDD-NNNN` del día del negocio, sus líneas, su
pago y su desglose de IVA (una fila por clave fiscal, cerrada una sola vez: lo mismo que declara la
factura), y la cuenta cerrada. Con Facturación, su tique (F2) numerado en la serie del año en el mismo
cobro (INVOICE-F01): o los dos o ninguno. Ventas avisa de la venta cobrada: Inventario baja el stock
(INVENTORY-F21) y Clientes suma la compra a la ficha (CUSTOMER-F20). Cada línea guarda la categoría,
el tipo, el país, la región y la regla de Impuestos con que se cobró.
Si falla: mientras el negocio no haya dicho todavía su moneda, **Vender** no enseña cifras: el total, las
líneas, las baldosas, la búsqueda, las cuentas abiertas y el botón flotante dicen «—», como el importe de «Cobrar» del pie; la
hoja **Cobro** se queda en «Calculando el total…», sin teclado y con «Cobrar» en gris. En cuanto el negocio dice
su moneda, salen las cifras; si no se puede leer, la hoja lo dice con «Reintentar». Si la cuenta no se puede
valorar (por ejemplo, porque falta una regla de IVA), el pie dice el motivo en vez de «—»: nombra el artículo y su
categoría fiscal y termina en «Crea su regla en Impuestos › Reglas.»; la hoja **Cobro** dice lo mismo. En cuanto
se puede valorar, el aviso desaparece y vuelve el total. Sin importe entregado, el botón no cobra y encima del
teclado se lee «Marca en el teclado el importe entregado»; si no llega, «Lo entregado no cubre el total»
(también en el botón, que lo dice al tocarlo). Un
artículo sin IVA sale marcado «Falta el IVA» y al tocarlo dice «No se puede vender: sin categoría fiscal. Falta
configurar el IVA.»; uno agotado sale en gris con «Agotado» y al tocarlo dice «… está agotado.». Un rechazo al
cobrar se lee en la hoja con su frase (p. ej. «Un producto de la cuenta ya no está en el catálogo. Quita la línea y
vuelve a añadirla.») y la cuenta sigue intacta. Si otro dispositivo cambia la cuenta mientras cobras, también si solo
le cambia, le pone o le quita el cliente, no se cobra nada y la hoja dice «La cuenta ha cambiado mientras se
cobraba…»: enseña ya las líneas y los datos del cliente de ahora y conserva los pagos y la propina que llevabas;
revísala y vuelve a pulsar «Cobrar», que cobra lo que hay. El cliente que eliges en ese mismo TPV antes de cobrar no
da el aviso.
Implicados: INVENTORY-F21, CUSTOMER-F19, CUSTOMER-F20, TAX-F18

### SALE-F02 Cobrar con tarjeta u otro medio sin cambio
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. Con la cuenta lista, pulsa «Cobrar» (el icono del dinero con «18,50 €»).
2. En la hoja **Cobro**, toca **Tarjeta** (o el medio que sea; salen los medios activos que el TPV ofrece y
   que permiten los ajustes).
3. Se lee «Importe exacto» y «Cobra 18,50 € en el datáfono y confirma.»: cobra en el datáfono
   aparte.
4. Pulsa «Cobrar 18,50 € con tarjeta». El resultado es el mismo que al cobrar en efectivo: la cuenta
   queda vacía y se abre el tique.
Entra: los medios de pago del negocio.
Sale: la venta con un pago por el importe exacto y sin cambio; el aviso de venta cobrada lleva el
tipo de cada medio, para que Caja no lo sume al efectivo.
Si falla: el TPV no habla con el datáfono: si la tarjeta se rechaza, cierra la hoja sin confirmar.
Un medio que el negocio no permite o que ya no está activo se rechaza: «Esa forma de pago no está
disponible en este negocio.». «Pago online», con el que se cobra lo que el cliente paga por internet, es un medio
activo que el TPV no ofrece: no sale en la hoja, y cobrar con él por el asistente o por la API se rechaza igual.
Implicados: REDSYS-F05

### SALE-F03 Repartir el cobro entre varios medios de pago
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. En la hoja **Cobro**, pulsa «Repartir el cobro». Arriba aparece «Restante».
2. Elige un medio: el «Importe de este cobro» (en efectivo, «Entregado») sale ya con todo lo que falta.
   Para cobrar solo una parte, o si en efectivo entrega más, teclea otro importe, que sustituye al que
   sale. Pulsa «Añadir este cobro»: un doble toque toma un solo cobro.
   Si el cobro en efectivo lleva propina, sale de lo entregado y el resto paga la cuenta.
3. Los cobros tomados salen en «Cobros tomados»; la ✕ quita uno y, al tocar uno, vuelve al teclado para cambiarlo.
4. Cuando el restante llega a 0, la hoja deja solo los cobros tomados y, si el efectivo dio cambio, el «Cambio»: los
   medios de pago y el teclado vuelven en cuanto quitas o cambias un cobro. Pulsa «Cobrar 18,50 €».
5. Con cobros tomados, cerrar la hoja sin cobrar (la ✕, tocar fuera, Esc o el botón atrás del móvil) pregunta antes
   «¿Descartar los cambios?» con «Los cobros tomados no se guardan y la cuenta sigue sin cobrar.»: «Seguir editando»
   la deja como estaba, con sus cobros, y «Descartar cambios» la cierra sin cobrar nada.
Entra: los medios de pago y lo que entrega el cliente.
Sale: una venta con una fila por medio; el cambio sale siempre del efectivo y nunca se reparte.
Si falla: mientras falte dinero, el botón dice «Faltan 5,00 €»; si los cobros no suman el total, no
se cobra: «Los cobros no suman el total de la venta.». En un negocio de España, una venta de 1.000 € o
más no admite **ningún** cobro en efectivo, tampoco repartido: el efectivo sale desactivado con su
motivo («La ley no permite cobrar en efectivo ventas de 1.000,00 € o más. Cóbrala con tarjeta o
Bizum.»). Cobrar la cuenta por partes no lo salta: cuenta la cuenta entera (lo ya cobrado de ella y todo
lo que le queda), porque la ley suma los pagos en que se parte una venta: en una cuenta de 1.000 € o más
ningún cobro parcial puede llevar efectivo.
Implicados: SALE-F39, CASH_REGISTER-F13

### SALE-F04 Elegir tique o factura y los datos del cliente
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. En la hoja **Cobro**, toca «Tique» o «Factura». Arranca en «Documento por defecto», o en «Factura»
   si «Emitir factura si el cliente tiene NIF» está encendido y el cliente asignado tiene NIF.
2. Con «Factura», debajo se piden «Nombre o razón social», «País», «NIF» y «Domicilio», ya rellenos si
   hay cliente asignado. Fuera de España se pide además el «Tipo de documento» (NIF-IVA de la UE,
   Identificación fiscal de su país, Pasaporte, Otro documento). El «País» que se elige, también España, gana
   al de la ficha del cliente.
3. Si el importe pasa del límite de la factura simplificada (3.000 € en España), no hay botón «Tique»:
   sale «Esta venta no puede ser un tique» y los mismos datos.
4. Con los tres datos puestos se lee «Esta venta sale como factura completa» y se cobra como siempre.
Entra: el cliente asignado (Clientes).
Sale: la venta con su tipo de documento fijado al cobrar, que no se puede cambiar después y, con
Facturación, su factura completa (F1) numerada en la serie «FACT» en el mismo cobro (INVOICE-F02); el
nombre, NIF, dirección, país y tipo de documento del cliente viajan con ella y con el aviso de venta
cobrada, y la venta guarda su copia (lo que declara un documento emitido después, SALE-F29). El nombre
fiscal de una ficha con empresa es el de la **empresa** («Estudio Ana SL», la razón social que va con su
CIF), no el de la persona; el TPV sigue enseñando a la persona.
Si falla: sin los tres datos el botón dice «Faltan los datos del cliente», y una factura sin ellos no
se cobra: «Una factura necesita el nombre, el NIF y la dirección del cliente. Rellénalos o cóbrala como
tique.». Un NIF, NIE o CIF español que no cuadra sale bajo su casilla («Ese NIF no es válido.») y el
botón dice «Revisa el NIF»; fuera de España, sin tipo de documento, «Indica qué tipo de documento es un
NIF extranjero…». Un tique por encima del límite no se cobra: «Por encima de 3.000,00 € esta venta no
puede ser un tique: cóbrala como factura con los datos del cliente.». El país va con su código de dos
letras («GB», no «UK»); otro se rechaza con «Escribe el código ISO del país, p. ej. ES, FR o GB.»,
también el que traiga una ficha vieja. Si Facturación rechaza los datos del cliente, no se cobra nada:
se corrigen y se vuelve a cobrar.
Implicados: CUSTOMER-F17, INVOICE-F02

### SALE-F05 Cobrar cuando el negocio exige cliente
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con «Exigir cliente en cada venta» encendido y sin cliente, la cuenta enseña el chip «Falta el
   cliente» y «Cobrar» se ve bloqueado.
2. Al tocar «Cobrar» o el chip, sale «Este negocio exige un cliente en cada venta. Elige uno para seguir
   con el cobro.» y se abre el buscador de Clientes.
3. Elige o da de alta el cliente; el chip pasa a su nombre y «Cobrar» abre la hoja.
Entra: el cliente que elige el buscador de Clientes.
Sale: nada propio hasta cobrar; la venta lleva el cliente.
Si falla: sin cliente no se cobra, tampoco desde el asistente: «Este negocio exige un cliente en cada
venta.».
Implicados: CUSTOMER-F17, CUSTOMER-F18

### SALE-F06 Recuperar un cobro que se quedó sin respuesta
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. Pulsa «Cobrar…» y el hub no contesta (se reinicia, se cae la red).
2. El TPV pregunta él solo (hasta dos veces) si ese intento de cobro llegó a grabarse.
3. Si se grabó, se cierra como un cobro normal. Si no, sale «El servidor no responde (puede estar
   reiniciándose). Inténtalo de nuevo en unos segundos y, si persiste, avisa al encargado.» y volver
   a pulsar no duplica la venta.
4. Si no se pudo saber, sale «No hemos podido confirmar si el cobro se completó. Compruébalo en Ventas
   antes de volver a cobrar.» con el botón «Comprobar en Ventas».
5. Con la ventana de cobro abierta, cada vez que vuelve la conexión el TPV vuelve a preguntar él solo
   por ese intento: si se grabó, se cierra como un cobro normal; si no, sale el aviso del paso 3.
   Mientras no se sabe, la ventana no dice que la cuenta ha cambiado ni que no se ha cobrado nada.
Entra: nada de otras apps.
Sale: como mucho una venta por intento de cobro: la clave del intento nace al abrir la hoja y se
reutiliza en cada reintento; el mismo intento devuelve la misma venta, también si dos dispositivos lo
mandan a la vez (el segundo espera y recibe la venta del primero, nunca «no se ha cobrado»). Una clave
ya usada para otra cuenta, otras líneas u otra venta de mostrador se rechaza: «Esa clave de intento ya
se usó para otro cobro. Vuelve a abrir el cobro para cobrar este.». Si el documento fiscal de esa venta
había quedado pendiente, el reintento se lo vuelve a pedir a Facturación (sin cobrar otra vez); si sigue
sin poder, sigue pendiente, a la vista (SALE-F29).
Si falla: ver los pasos 3 a 5; nunca dice «no se ha cobrado» sin saberlo.
Implicados: ninguno

### SALE-F07 El TPV avisa de lo que hoy no se puede vender
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Al abrir **Vender**, si hay artículos sin categoría fiscal, sale arriba de la rejilla «3 artículos no se pueden
   vender: les falta configurar el IVA.» y, a quien puede arreglarlo, «Revisar el catálogo», que lleva a Inventario.
2. Esos artículos salen en la rejilla marcados «Falta el IVA» y no entran en la cuenta. Con **Vender**
   abierta, la marca y el aviso de arriba salen en cuanto Impuestos desactiva la categoría fiscal de un
   artículo o de un servicio, y se van en cuanto la reactiva, sin recargar.
3. Lo que Inventario tiene marcado como agotado sale en la rejilla y en el buscador en gris, con
   «Agotado»: tocarlo no lo añade y dice «… está agotado.» con su nombre. Pedirlo por el asistente
   tampoco lo añade. Lo que ya estaba en una cuenta antes de agotarse se divide, se junta, se
   imprime y se cobra igual. En cuanto vuelve a la venta, se puede pedir otra vez, y el aviso de
   agotado se va solo, sin tocar nada más (igual el de «sin categoría fiscal» en cuanto el artículo
   la tiene). Al salir de **Vender**, el aviso del último toque se va también.
4. Si Inventario no está activo, la rejilla lo explica y se vende a precio libre.
5. Con VeriFactu activa, si ahora mismo no deja emitir tiques ni facturas (el negocio ya factura en
   producción y sus registros no tendrían cómo llegar a Hacienda), sale arriba de la rejilla «Ahora no se
   pueden cobrar ventas.» con el motivo que da VeriFactu y, a quien puede configurarla, «Revisar VeriFactu».
   El aviso se va solo en cuanto se arregla.
Entra: el catálogo de venta de Inventario (con lo agotado) y la configuración de VeriFactu.
Sale: nada.
Si falla: si el catálogo no carga, «No se ha podido cargar el catálogo.» con «Reintentar»; el precio
libre sigue disponible. Si VeriFactu no se puede leer, no hay aviso: el propio cobro dice por qué no sale.
Si un artículo se agota con **Vender** abierto y se toca antes de que la rejilla lo ponga en gris, no
entra en la cuenta y sale el mismo «… está agotado.».
Implicados: INVENTORY-F04, INVENTORY-F29, TAX-F21, VERIFACTU-F08

### SALE-F08 Cobrar sin la caja abierta
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. Con «Activar caja» encendido en Caja y sin sesión de caja abierta, cobra en efectivo (también un
   cobro repartido con una parte en efectivo).
2. La hoja **Cobro** no cobra nada y dice «La caja está cerrada: abre una sesión de caja para cobrar en
   efectivo.», que se quita en cuanto se elige otra forma de pago; a quien puede abrirla le ofrece «Abrir sesión de caja», que abre encima del cobro la
   ventana de apertura de **Caja**, con «Cajón», «Fondo de apertura» y «Notas». La pantalla **Vender**
   no cambia: la cuenta sigue ahí.
3. Pulsa «Abrir sesión»: la ventana se cierra, sale «Sesión abierta» y el cobro sigue como estaba, ya
   sin el aviso; «Cobrar» cobra en efectivo. Con tarjeta, Bizum o transferencia se cobra siempre, con la
   caja abierta o cerrada.
Entra: si la caja está activada y si hay sesión abierta, que Ventas pregunta a Caja
(`cash_register.session.current`) con la sesión de quien cobra, solo cuando hay efectivo.
Sale: nada propio; el cobro rechazado no gasta número.
Si falla: si Caja no está activa en el negocio o no contesta, se cobra igual, para no parar las
ventas, y Caja enseña ese cobro entre los de fuera de turno. La ventana de apertura avisa como en Caja:
fondo obligatorio, una sesión ya abierta en otro dispositivo, un importe ilegible; «Cancelar» la cierra
y el cobro sigue con su aviso. Si la ventana no llega a cargarse, «Abrir sesión de caja» lleva a
**Caja** para abrirla allí, y la cuenta sigue en **Vender**.
Implicados: CASH_REGISTER-F03, CASH_REGISTER-F04, CASH_REGISTER-F17

### SALE-F09 Vender a precio libre por sección
Estado: hecho
Vertical: común
Actor: responsable (empleado con el permiso de precio libre); cajero, con la aprobación de un responsable
Pantalla: Vender, Hace falta una aprobación
Pasos:
1. Toca la baldosa «Precio libre», al final de la rejilla.
2. Marca el importe en el teclado y elige la sección en «Sección (IVA)»; cada botón enseña su
   tipo de IVA.
3. Pulsa «Añadir 12,50 €»: entra una línea con el nombre de la sección y ese importe. Nunca se
   suma a otra línea.
4. Si no tienes el permiso de precio libre, al pulsar «Añadir 12,50 €» sale encima «Hace falta una
   aprobación» con lo que se aprueba y el importe marcado («Se aprueba: Vender a precio libre por
   12,50 €»): un responsable la aprueba con su PIN (o su placa) en ese mismo dispositivo y la línea
   entra. Si aún no había cuenta, se abre vacía y la línea espera a la aprobación.
Entra: las secciones del negocio (SALE-F35) o, si no hay, las categorías de IVA de Impuestos.
Sale: una línea sin artículo de catálogo, con su importe y su categoría de IVA, que se cobra como
cualquier otra.
Si falla: sin sección, el botón dice «Elige la sección» y, al pulsarlo, marca las secciones y las trae a la
vista, como un suplemento o un menú a medias. «Añadir» no se puede pulsar sin importe (marca 0,00 €), ni mientras
el negocio no haya dicho todavía su moneda (lo tecleado se queda y se lee en cuanto llega). Si la moneda no se puede leer, la hoja lo dice
(«No se ha podido leer la moneda del negocio», con el motivo) y ofrece «Reintentar»; en cuanto llega,
«Añadir» se enciende. Sin secciones ni categorías, «No hay categorías de IVA que elegir. Configura antes
tus tipos de IVA, en Impuestos.». Si en «Hace falta una aprobación» se pulsa «Cancelar», la línea no
entra y la hoja dice «Esto necesita la aprobación de un encargado.». Una sección cuya categoría fiscal se
desactivó en Impuestos no añade la línea, como un artículo: ««Sección» no se puede vender: no tiene categoría
fiscal. Falta configurar su IVA.», hasta que se reactive o se le elija otra.
Si al añadir el importe a una cuenta ya abierta la respuesta del servidor no llega (la conexión se corta):
«No hemos podido confirmar si el importe se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.»; al volver a
pulsar «Añadir», si el importe ya había entrado, la cuenta se queda con esa línea y no entra otra. Si antes se cambia
el importe o la sección y ya había entrado, no entra nada más: «Frutas ya está en la cuenta, tal como estaba antes de
tus últimos cambios: si vuelves a añadirlo, se añadirá otro.». Cerrar la hoja y volver a abrirla es otro importe.
Implicados: TAX-F18, TAX-F21, BASE-F84

### SALE-F10 Vender por peso, tecleando la cantidad
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Toca un artículo cuya unidad es de masa, volumen o tiempo (kg, g, l, h…): entra como línea con su
   unidad.
2. Escribe la cantidad en el selector de la línea (p. ej. 0,532).
3. El importe se recalcula y la línea muestra la unidad («0,532 kg»).
Entra: la unidad del artículo, su escalón y la cantidad a la que se refiere su precio, de Inventario.
Sale: la línea con su cantidad y su unidad congeladas. Ya enviada a cocina, la línea dice «0,532 kg» donde una
por unidades dice «×2». El tique, en la pantalla y en papel, y la cuenta escriben la línea igual que el TPV, con
el precio de la cantidad a la que se refiere: «0,532 kg × 18,00 € / kg» (en papel, bajo el nombre y con «x»).
Si falla: una cantidad que no encaja con el escalón de la unidad se rechaza y la línea queda como estaba: la cifra se
queda escrita y bajo el selector se dice «La cantidad no encaja con el escalón del producto (…).», hasta que se
escribe otra o se toca − o +. Una que se puede leer de dos maneras («1.250», que tanto puede ser 1250 como 1,25) no
cambia la línea: se queda escrita y bajo el selector se dicen las dos lecturas, «Esta cifra se puede leer de dos
maneras: …», hasta que se escribe una de las dos o se toca − o +. Mientras una cantidad de la cuenta está así, sin
guardar, ni «Cobrar», ni «Enviar comanda», ni «Imprimir cuenta» ni aparcar la cuenta siguen,
también si se tocan nada más escribirla: sale arriba «Una cantidad de la cuenta no se ha guardado. Corrígela para
seguir.» y no se envía nada a cocina ni se abre el cobro, la cuenta ni «Aparcar cuenta». Con una cantidad que vale, un
solo toque en cualquiera de ellos la guarda y sigue. No hay lector de báscula.
Implicados: INVENTORY-F26

### SALE-F11 Elegir los suplementos de un artículo
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con Suplementos activa, toca un artículo que tiene grupos de suplementos (suyos o de su categoría): se
   abre una hoja con su nombre. Sin grupos, el artículo entra directo, como siempre.
2. Cada grupo dice su regla: «Elige N» si pide justo N, «Elige de N a M» si pide un mínimo y deja llegar a un
   techo, «Elige al menos N» si pide un mínimo sin techo, «Hasta N» si solo tiene techo, «Opcional» si no; cada
   opción lleva su suplemento con su signo («+1,00 €», «−2,00 €»; nada si es gratis) y las de fábrica ya
   salen marcadas.
3. Toca las opciones: en un grupo de una sola, tocar otra la cambia y tocar la misma la quita; en uno con
   techo, al llegar a él el siguiente toque dice ««Extras» está completo: quita una para elegir otra.»; una
   opción que se puede repetir lleva su contador («× 2») y su «−».
4. Pulsa «Añadir · 9,50 €»: la línea entra con sus suplementos debajo del nombre y su precio ya sumado.
   Mientras un grupo obligatorio no esté completo, el botón dice «Elige una opción para continuar» y
   tocarlo lleva la hoja hasta ese grupo y lo señala.
5. Cobra como siempre: la línea cobra lo que valía al pedirla aunque el suplemento cambie o se
   borre después. Un suplemento con otro tipo de IVA (el refresco del menú infantil, al 21 % junto a la
   hamburguesa al 10 %) sale en el tique como línea propia debajo del plato («+ Refresco»), por cada plato.
Entra: los grupos y opciones de Suplementos, que comprueba y valora lo elegido al añadir la línea.
Sale: la línea con sus suplementos congelados (avisa: cuenta cambiada); la comanda de cocina los lleva bajo el
plato («+QUESO, -CEBOLLA», avisa: comanda enviada); al cobrar, el tique los nombra bajo el plato y cada
suplemento de otro IVA es una línea propia con su base y su cuota; el stock lo baja solo el plato.
Si falla: los motivos de Suplementos salen dentro de la hoja («Elige al menos 1 en «Punto».», «Esta opción
no se ofrece con este producto.»…), y un grupo obligatorio sin elegir tampoco entra pedido por el
asistente. Si no se pueden leer los grupos, «No se han podido leer los suplementos de este producto.
Inténtalo de nuevo.» y no entra nada; sin conexión, si es la primera línea de la cuenta, «No se pudo conectar con el
servidor. Revisa tu conexión y vuelve a intentarlo en unos segundos.», y tampoco entra nada.
Si al añadir el artículo a una cuenta ya abierta la respuesta del servidor no llega (la conexión se corta):
«No hemos podido confirmar si el artículo se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.»; al volver a
pulsar «Añadir», si ya había entrado, la cuenta se queda con esa línea y no entra otra. Si antes se cambia un
suplemento y ya había entrado, no entra nada más: «Hamburguesa ya está en la cuenta, tal como estaba antes de tus
últimos cambios: si vuelves a añadirlo, se añadirá otro.». Cerrar la hoja y volver a abrirla es otro artículo.
Implicados: MODIFIER-F06, MODIFIER-F07, MODIFIER-F08

### SALE-F12 Componer un menú
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con Menús y combos activa, en «Todos» los menús a la venta salen primero, cada uno con la etiqueta «Menú» y
   su precio cerrado. Toca uno: se abre una hoja con su nombre y todos sus platos a la vez.
2. Cada plato dice su regla («Elige 1», «Elige de 1 a 4», «Hasta 2», «Opcional») y sus elecciones, con el suplemento con su signo
   si no es cero («+2,00 €»). Al abrir no hay nada elegido.
3. Elige: en un plato de una sola elección, tocar otra la cambia; en uno con techo, al llegar a él el
   siguiente toque dice ««Café» está completo: quita una para elegir otra.»; una elección que se puede repetir
   lleva su contador y su «−».
4. Mientras falte algo, el botón dice qué («Elige 1 en «Segundos»») y tocarlo lleva la hoja hasta ese plato
   y lo señala; cuando cada plato obligatorio está completo, dice «Añadir · 14,00 €» con el precio cerrado
   más los suplementos. Púlsalo: el menú entra en la cuenta como una línea, con sus platos debajo del
   nombre. Cada menú es una línea propia; su cantidad se cambia por unidades enteras.
5. Cobra como siempre: el menú cobra el importe que tenía al pedirlo aunque después suba de precio,
   se agote un plato, se quite del menú lo que se eligió o el menú se retire (también con Menús y combos apagada: cobra
   lo que congeló). «En el
   local» sale en una línea al IVA del menú; «Para llevar» con platos de distinto
   IVA sale en una línea por plato, con el importe repartido según el precio de catálogo de cada uno (6,00 €
   de bocadillo y caña: 4,15 € al 10 % y 1,85 € al 21 %), y sin línea del menú con dinero.
Entra: los menús de Menús y combos; Menús comprueba los platos elegidos y pone el precio al añadir la línea y
otra vez al cobrar, con el importe pedido.
Sale: la línea del menú con sus platos y su importe congelados (avisa: cuenta cambiada); la comanda de cocina la
lleva con su nombre de cocina y cada plato con su cantidad (avisa: comanda enviada); al cobrar, el tique pone el
nombre del menú y debajo cada plato en su propia línea, o, partido, una línea por plato con las unidades que se
llevó el cliente (las veces que se eligió por los menús: 2 menús de 2 cafés son 4 cafés), su importe y su IVA; el
tique de la pantalla pone el nombre del menú como cabecera de sus platos y el impreso y su PDF, que no tienen
cabecera, lo ponen tras cada plato («Té verde (Lote regalo)»); la factura de esa venta dice las mismas unidades; el
aviso de venta lleva cada plato por esas unidades, para que Inventario baje el stock de cada plato y nunca el del
menú (avisa: venta cobrada); una devolución devuelve cada plato por los menús devueltos o, partido, por las
unidades de su línea que vuelven (avisa: venta devuelta).
Si falla: los motivos de Menús salen dentro de la hoja («Al menú le falta elegir en «Segundos»: elige 1.»,
««Flan» está agotado.»…). Un menú a medias no entra en la cuenta, tampoco pedido por el asistente, así que nunca
llega a cocina sin sus platos. Una cantidad con decimales: «La cantidad no encaja con el escalón del producto
(1 ud).». Si no se pueden leer los menús, encima de la rejilla «No se han podido leer los menús. Inténtalo de
nuevo.» con «Reintentar», y los productos se venden igual. Sin Menús y combos activa, el TPV no ofrece menús.
Si al añadir un menú a una cuenta ya abierta la respuesta del servidor no llega (la conexión se corta): «No hemos podido
confirmar si el menú se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.»; al volver a pulsar «Añadir», si el
menú ya había entrado, la cuenta se queda con ese y no entra otro. Si antes se cambia un plato y ya había entrado, no
entra nada más: «Menú del día ya está en la cuenta, tal como estaba antes de tus últimos cambios: si vuelves a añadirlo,
se añadirá otro.». Cerrar la hoja y volver a abrirla es otro menú.
Implicados: COMBO-F07, COMBO-F08, COMBO-F09, COMBO-F10, COMBO-F11, INVENTORY-F22, SALE-F42

### SALE-F13 Poner una nota en una línea
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. En la línea, toca el botón «Nota».
2. Toca las notas rápidas que salen arriba (se suman separadas por coma; tocarlas otra vez las quita)
   o escribe en el cuadro (hasta 255 caracteres).
3. Pulsa «Guardar»: la nota sale debajo de la línea. «Quitar», o dejar el cuadro vacío, la borra.
Entra: las notas rápidas del negocio (SALE-F36).
Sale: la nota en la línea; viaja a la comanda de cocina, a la cuenta impresa y queda congelada en la
venta.
Si falla: si las notas rápidas no cargan, «No se han podido cargar las notas rápidas: escribe la nota
a mano.». Si no se guarda, «No se ha podido guardar ese cambio de la línea. La línea vuelve a estar
como estaba.». Una línea ya enviada a cocina no tiene botón de nota.
Implicados: KITCHEN-F07, SALE-F41

### SALE-F14 Aplicar un descuento a una línea o a la cuenta
Estado: hecho
Vertical: común
Actor: empleado, responsable; por encima del máximo, el cajero con la aprobación de un responsable
Pantalla: Vender, Hace falta una aprobación
Pasos:
1. Para una línea, toca su etiqueta de precio («Descuento en la línea»); para toda la cuenta, el botón
   de etiqueta del pie («Descuento de la cuenta»).
2. Marca el porcentaje; en la cuenta puedes cambiar a importe fijo con el botón de la moneda del negocio
   («€», «zł»…).
3. Pulsa «Aplicar −N %» (o «Aplicar −2,00 €»). «Quitar» lo borra. La línea enseña «−N %» y el pie
   la fila «Descuento de la cuenta −N %» con lo que el descuento de la cuenta quita, sea porcentaje o
   importe fijo: un 10 % sobre 8,50 € dice «−0,85 €», nunca «−0,00 €». El de la cuenta se calcula sobre
   las líneas ya con su propio descuento.
4. Si el descuento pasa del máximo que el negocio deja dar sin autorización, lo da un responsable: quien
   no puede darlo ve encima «Hace falta una aprobación» con lo que se aprueba y la cifra de ese mismo
   descuento («Se aprueba: Descontar una línea un 15 %», «Se aprueba: Descontar la cuenta un 15 %» o,
   con importe fijo, «Se aprueba: Descontar 5,00 € de la cuenta»), y un responsable lo aprueba con su
   PIN (o su placa) en ese mismo dispositivo. La cuenta guarda quién lo autorizó y al cobrar no se
   vuelve a pedir; si al cobrar el descuento pasa del máximo sin autorizar, se pregunta igual, con «Se
   aprueba: Cobrar con un descuento por encima del máximo». Empleados › Aprobaciones guarda con su cifra lo
   aprobado y también el que da por su cuenta quien puede darlo.
Entra: «Permitir descuentos» y el descuento máximo de los ajustes. El asistente solo lo pone en una cuenta de la
que se le habla (su mesa o su nombre): el descuento que un producto o una categoría lleva en todas las ventas es
una regla de Tarifas (PRICING-F11).
Sale: el descuento en la cuenta o en la línea; al cobrar se reparte entre las líneas, la base y el IVA
declarados ya lo llevan descontado, y la venta guarda el importe descontado.
Si falla: con «Permitir descuentos» apagado no hay botones de descuento, y el asistente tampoco puede
ponerlo: «Este negocio no permite descuentos.». Un importe fijo no se puede aplicar mientras el negocio no
haya dicho todavía su moneda; un porcentaje no la espera. Con un importe fijo, si la moneda no se puede
leer, la hoja lo dice («No se ha podido leer la moneda del negocio», con el motivo) y ofrece «Reintentar»;
en cuanto llega, «Aplicar» se enciende. Por encima del máximo, si en «Hace falta una aprobación» se pulsa
«Cancelar», la cuenta sigue como estaba y se lee «Esto necesita la aprobación de un encargado.». Un
importe mayor que la cuenta no se puede aplicar. Si otro dispositivo está cobrando esa cuenta, gana el
que llega primero, como en cualquier cobro.
Implicados: BASE-F84, BASE-F85

### SALE-F15 Invitar una línea
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. En la línea, toca el regalo («Invitar / quitar invitación»). También en una línea ya enviada a cocina,
   porque lo que se invita suele ser lo ya servido: el postre de la casa o el plato que salió mal.
2. La línea queda a 0 con la marca «Invitación», y su importe sale tachado: lo que costaría sin invitar, con
   su descuento de línea y sus opciones. Tocarlo otra vez la vuelve a cobrar. Una línea enviada sigue en la
   cuenta con su comanda, y a cocina no le llega nada nuevo.
Entra: nada de otras apps.
Sale: la línea invitada: no suma dinero ni IVA, pero el aviso de venta la lleva para que Inventario
baje el stock; la venta guarda el coste de lo invitado, que solo ve quien ve los costes: a los demás la
venta, su cobro y la previsión del cobro se lo dan vacío (BASE-F119).
Si falla: «No se ha podido guardar ese cambio de la línea. La línea vuelve a estar como estaba.».
Implicados: INVENTORY-F21, BASE-F119

### SALE-F16 Atribuir la cuenta o una línea a quien atiende
Estado: hecho
Vertical: común
Actor: empleado, responsable, asistente
Pantalla: Vender; asistente
Pasos:
1. En la cabecera de la cuenta, el chip «Atiende yo» dice a quién se atribuye. Quién atiende es un dato
   de la cuenta que guarda el Hub: al salir de ella y volver (desde el plano, desde «Cuentas abiertas» o
   en otro dispositivo), el chip sigue diciendo esa persona. Tócalo.
2. En «Quién atiende esta cuenta», elige a la persona del equipo de Personal o «Yo (quien tenga la
   sesión)». Si tu cuenta no tiene ficha en Personal, la hoja lo avisa: «Tu cuenta no tiene ficha en
   Personal: si lo dejas en «Yo», esta venta no contará para nadie.» Con la cuenta abierta queda guardado
   en ella al momento; sin cuenta todavía, la cuenta nace con esa persona al añadir lo primero, y la que
   abre Mesas al elegirle una mesa queda también con ella.
3. Las líneas que se añadan a partir de ahí quedan selladas con esa persona. Para corregir una línea
   ya puesta, toca el nombre que sale debajo de ella («De quién es esta línea») y elige otra persona o
   «El profesional de la cuenta». Una línea que llega con su profesional (la de una cita, la de una cuenta
   hecha en otro dispositivo o antes de recargar) dice también su nombre, el que le da Personal.
4. Cobra. Con el chip en «Yo», la venta se atribuye a tu ficha de Personal; una línea con su propio
   profesional (la de una cita, la que moviste) se queda con él. Después, el chip vuelve a «yo».
5. Con el asistente: «la cuenta de la mesa 6 la atiende Lucía». Queda guardado en la cuenta hasta cobrarla,
   también en la cuenta nueva si se divide: la comanda que se envíe lleva su nombre y la venta es
   suya, la cobre quien la cobre; las líneas ya puestas se quedan con quien tenían.
Entra: el equipo de Personal (fichas activas), la ficha de quien tiene la sesión y el nombre de la persona
de cada línea.
Sale: la venta y cada línea atribuidas a esa persona, para el cierre por profesional y las comisiones de
Personal (STAFF-F21). Con «Yo», la venta es de la ficha de quien cobra; sin ficha, no cuenta para nadie.
La comanda de cocina que se envíe lleva su nombre (KITCHEN-F18); con «Yo», el de quien la envía o, si no
tiene ningún nombre, lo que va antes de la @ de su correo, nunca el correo entero (BASE-F119). En
Mesas, la ventana de la mesa y el plano dicen que la atiende esa persona (TABLE-F09).
Si falla: «No se ha podido cargar el equipo. La venta se sigue atribuyendo a quien tenga la sesión.»;
«No se ha podido cambiar quién atiende la cuenta. Se queda con quien la atendía.»;
«No se ha podido mover la línea a otro profesional. Se queda con el que tenía.». Una línea enviada a
cocina no se reasigna. Si Personal no puede decir de quién es una línea (apagado, sin permiso o una ficha
que ya no está), la línea dice «el profesional asignado». Con el asistente, alguien que no está en el equipo:
«Ese miembro del personal no existe en este negocio.»; sin Personal activo: «Personal no está activo en
este negocio.».
Implicados: STAFF-F21, KITCHEN-F18, TABLE-F09

### SALE-F17 Aparcar una cuenta y recuperarla
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cuentas abiertas
Pasos:
1. Con una cuenta a medias, pulsa el botón de pausa («Aparcar esta cuenta») o, en **Cuentas
   abiertas**, «Aparcar esta cuenta».
2. En «Aparcar cuenta» viene el título que ya tiene la cuenta («Mesa 6», o el que se le puso) o, si no
   tiene, la hora; cámbialo si quieres («p. ej. Ana — terraza») y confirma: sale «Aparcada como «…»» y la
   pantalla queda vacía, también de cliente.
3. Para retomarla, abre **Cuentas abiertas** (icono de tique con el número de cuentas) y toca su fila;
   su cliente vuelve con ella.
4. Si delante hay otra cuenta con líneas y sin mesa, pregunta «Tienes una cuenta a medias»:
   «Aparcarla y abrir», «Eliminarla y abrir» o «Cancelar». La cuenta de una mesa no pregunta nada: sigue
   en su mesa y se abre la otra. Antes de preguntar vuelve a leer la de delante: si ya se cobró o se cerró
   (también con el asistente mientras Vender no estaba delante), no pregunta: avisa como en el paso 5 y abre la otra.
5. Al recargar la pantalla, cada dispositivo vuelve a la cuenta que tenía abierta. Mientras llegan sus líneas
   (también tras «Cambiar de usuario» o al tocar otra cuenta en **Cuentas abiertas**), la cuenta dice «Cargando la
   cuenta…» y el total «—», nunca que está vacía. Si mientras tanto se cobró o se cerró, en otro dispositivo
   o en este mismo (desde Mesas o con el asistente), avisa «Esa cuenta ya está cerrada: la pantalla empieza una nueva.»,
   sin decir dónde, y la nueva empieza vacía, también de cliente.
Entra: al retomar la cuenta, su cliente, de Clientes (CUSTOMER-F19); mientras está en pantalla, el cliente que
se le pone o se le quita desde otro sitio (la ventana de su mesa en el plano de sala, otro dispositivo) cambia
en ella al momento (TABLE-F32).
Sale: la cuenta sigue abierta con su título, el mismo en **Cuentas abiertas** y en la cuenta impresa
(SALE-F21); aparcar nunca la anula ni le cambia el título si nadie lo toca.
Si falla: «No se ha podido aparcar la cuenta. Sigue en pantalla.». Con una cantidad de la cuenta escrita sin guardar,
«Aparcar cuenta» no se abre y «Aparcarla y abrir» no aparca: dicen «Una cantidad de la cuenta no se ha guardado.
Corrígela para seguir.» y la cuenta sigue en pantalla con lo escrito. Con «Permitir aparcar cuentas»
apagado no hay botón de aparcar en ningún sitio. Si no se puede leer la ficha de su cliente, «No se ha podido
leer el cliente de la cuenta. Vuelve a elegirlo si la venta lo necesita.» y la cuenta sigue como estaba.
Implicados: CUSTOMER-F19, TABLE-F11, TABLE-F33

### SALE-F18 Eliminar una cuenta abierta
Estado: hecho
Vertical: común
Actor: responsable; una cuenta vacía, también el empleado; una con algo pedido, el cajero con la aprobación de un responsable
Pantalla: Cuentas abiertas, Hace falta una aprobación
Pasos:
1. En **Cuentas abiertas**, toca la papelera de la cuenta: cambia a «Toca otra vez para eliminar —
   anula la cuenta». Si no se toca en 3 segundos, se desarma.
2. Toca otra vez: la cuenta desaparece de la lista. También se elimina con «Eliminarla y abrir» al
   cambiar de cuenta.
3. Si la cuenta tiene algo pedido o cobrado y no tienes el permiso de anular, sale encima «Hace falta una
   aprobación» con «Se aprueba: Eliminar una cuenta abierta con algo pedido»: un responsable la aprueba
   con su PIN (o su placa) en ese mismo dispositivo y la cuenta se elimina.
Entra: la cuenta elegida.
Sale: la cuenta queda anulada, no borrada (avisa: cuenta anulada); lo ya cobrado de ella sigue en sus
ventas.
Si falla: «No se ha podido eliminar esa cuenta abierta. Sigue en la lista.». Una cuenta ya cobrada no
se puede anular: «Esa cuenta ya no está abierta.». Quien monta cuentas ve la papelera en todas: una
**cuenta vacía** (sin líneas ni cobros) la elimina él mismo, porque un grupo que se va sin pedir no
obliga a llamar a un responsable; con algo pedido o cobrado hace falta el permiso de anular o la
aprobación de un responsable. Si en «Hace falta una aprobación» se pulsa «Cancelar», la cuenta sigue en
la lista y encima se lee «Esto necesita la aprobación de un encargado.».
Por el asistente: «elimina la cuenta de la mesa 3» (o «bórrala», «anúlala») saca la tarjeta «Anular en Ventas / TPV»
con la cuenta por su mesa («3 (Comedor)»); al confirmar, la cuenta queda anulada como desde Cuentas abiertas y la mesa
queda libre (TABLE-F20). El asistente recibe con la anulación cómo queda esa mesa en el plano de sala en ese momento:
«Disponible», u «Ocupada» si le queda otra cuenta abierta o un pedido de su QR sin aceptar. Si la cuenta no tenía mesa, si
Mesas está apagada o si quien lo pide no puede ver las mesas, no recibe ninguna. Si la cuenta tiene algo pedido o cobrado y quien lo pide no tiene el permiso de anular, esa
tarjeta no sale: el asistente oye antes que hace falta ese permiso y ofrece la de anularla con la aprobación de un
responsable, que la aprueba con su PIN como en la pantalla (BASE-F100); si su rol no le deja anular, se lo dice.
Implicados: TABLE-F20, TABLE-F21, BASE-F84, BASE-F100

### SALE-F19 Abrir la cuenta de una mesa y dejarla en la mesa
Estado: hecho (sin preguntar los comensales en el TPV: ver «Lo que queda fuera»)
Vertical: restaurante
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con Mesas activa y permiso de sentar, la barra de la cuenta tiene, antes del cliente, el botón de
   mesa (rejilla, «Asignar mesa»). Tócalo: se abre «Elegir mesa». Con dos o más zonas con mesas en
   servicio, arriba van las pestañas de las zonas, en su orden y con el punto de su color, y debajo solo
   las mesas de la zona elegida: al abrir, la de la mesa de la cuenta o, si no tiene, la primera; otra
   pestaña enseña sus mesas al momento. Con una sola zona, o sin permiso de ver las zonas, no hay
   pestañas y salen todas. Debajo, un buscador («Buscar mesa…»; «Mesa 3» encuentra lo mismo que «3») que busca en todas las zonas: mientras
   busca no hay pestaña marcada, y tocar una borra la búsqueda. Las mesas son baldosas que dibujan cada
   mesa como el plano de sala, con su forma, sus sillas y los colores del plano (Disponible verde,
   Ocupada azul, Reservada amarilla, Bloqueada gris), con el número, la zona, las plazas («4 pax»), el
   estado y, si la tiene, la reserva que enseña el plano («Marta · 21:00»). Sin mesas: «Aún no hay mesas. Créalas en
   Mesas → Plano de sala.». Con Pedidos online activa y permiso de ver sus pedidos, la mesa donde espera
   un pedido que un cliente mandó desde su QR lleva la marca del QR en la esquina de su dibujo («Pedido
   por aceptar»), y el dibujo parpadea hasta que alguien la toca en ese dispositivo; el botón de mesa de
   la barra de la cuenta lleva la misma señal mientras alguna parpadee, y su nombre lo dice («Asignar
   mesa · Pedido por aceptar»). Con el movimiento reducido del dispositivo no parpadea nada: queda la
   marca, fija.
2. Toca una mesa Disponible o Reservada: la cuenta en pantalla se sienta allí y toma su nombre como
   título («Mesa 4», con su zona si otra mesa lleva ese número); sin cuenta aún, Mesas abre una con ese título y el TPV la pone en pantalla. Una
   cuenta a la que se quitó la mesa se vuelve a sentar igual. Las Ocupadas y Bloqueadas no se pueden
   tocar (su título dice por qué), salvo la que tiene un pedido del QR que espera.
   En una mesa que sus reservas pintan Reservada, antes se abre una ventana con la mesa y su zona
   («Mesa 4 · Terraza») que pregunta «¿De quién es el grupo?», con un botón por cada una de esas reservas
   (su nombre, su hora y sus comensales: «Marta · 21:00 · 4 pax») y otro «Sin reserva». Al elegir una
   reserva, la cuenta se sienta con sus comensales y esa reserva pasa a Sentada con la cuenta, que enseña al
   momento el cliente de la reserva si aún no tenía uno; las demás siguen esperando. Con «Sin reserva» se
   sienta sin tocar ninguna reserva, y la mesa vuelve a salir
   Reservada cuando el grupo se va. La ✕ de esa ventana vuelve a las mesas sin sentar nada. Una mesa
   apartada a mano, sin reserva, no pregunta nada.
3. Toca una mesa con un pedido del QR que espera: deja de parpadear y se abre, sin salir de Vender, una
   ventana con la mesa y su zona («Mesa 4 · Terraza») y cada pedido que espera, como una comanda: su
   total, cuándo llegó («Llegó a las 21:05») y sus platos con sus opciones y su nota. Con permiso de
   aceptar o rechazar los pedidos de las mesas, **Aceptar** abre la cuenta de la mesa, manda los platos
   a cocina, cierra las dos ventanas y deja en el TPV la cuenta de esa mesa, como al retomarla en
   **Cuentas abiertas**: si la que estaba en pantalla tiene líneas y no está en una mesa, antes pregunta
   qué hacer con ella. **Rechazar** pregunta antes, porque no se puede deshacer, y vuelve a
   «Elegir mesa». Hecho, «Pedido de la mesa 4 aceptado.» (o rechazado). Si en la mesa esperan varios
   pedidos, su ventana sigue abierta hasta decidir el último. Si otro dispositivo lo decide antes, la
   ventana se cierra sola. Nada se sienta al tocarla.
4. La cabecera de la cuenta enseña su mesa («Mesa 4») y el botón se pinta en color. La cuenta que abrió el
   pedido que un cliente mandó desde su móvil lleva además «Pedido online».
5. «Quitar de la mesa», en la misma ventana, suelta la mesa sin cobrar: la mesa queda libre y la cuenta
   sigue abierta en **Cuentas abiertas**, sin el título que le puso la mesa.
Entra: las mesas, su estado, las zonas y la mesa de la cuenta, de Mesas (`table.table.list`,
`table.zone.list`, `table.floor.status`, `table.session.by_order`), y los pedidos de las mesas que
esperan, de Pedidos online (`online_order.order.list`, por su nombre: Ventas no requiere Pedidos online),
seguidos en vivo.
Sale: nada propio; Mesas sienta (`table.session.open` con la cuenta, o `.restore`, y, en una mesa Reservada, de
quién es el grupo: `reservation_id` o `walk_in`) o suelta
(`table.session.park`) con la sesión de quien atiende, y retitula la cuenta (`sale.order.set_label`);
Pedidos online acepta o rechaza el pedido (`online_order.order.accept`, `.reject`), también con la
sesión de quien atiende.
Si falla: el rechazo de Mesas dentro de la ventana, con sus palabras («Ocupada: ya hay una cuenta en esta
mesa.», «Mesa fuera de servicio…», «Esa cuenta ya está en la mesa N.»…; tras «¿De quién es el grupo?», la pregunta se cierra y el
rechazo queda en «Elegir mesa» para tocar otra), y el de Pedidos online en la ventana del pedido
(«Este pedido ya está decidido.», la mesa fuera de servicio, un plato que ya no se vende); un fallo sin
palabras dice «No se pudo decidir el pedido.». Si no se pueden leer las mesas o las zonas,
«No se pudieron cargar las mesas.» con «Reintentar». Sin Mesas activa, o sin permiso de ver sus mesas y
sentar, no hay botón ni se pregunta nada a Mesas. Sin Pedidos online activa, o sin permiso de ver sus
pedidos, no hay señal ni se le pregunta nada, y una mesa Ocupada no se puede tocar; sin permiso de
aceptar o rechazar, la ventana enseña el pedido sin sus botones.
Implicados: TABLE-F10, TABLE-F12, TABLE-F13, TABLE-F24, TABLE-F28, TABLE-F33, RESERVATION-F11, ONLINE_ORDER-F05,
ONLINE_ORDER-F08

### SALE-F20 Enviar la comanda a cocina y anular una línea enviada
Estado: hecho
Vertical: restaurante
Actor: empleado (enviar), responsable (anular; el cajero, con la aprobación de un responsable)
Pantalla: Vender, Hace falta una aprobación
Pasos:
1. Con Cocina activa, la cuenta tiene dos pestañas: «Cuenta», con todas sus líneas, y «Comanda actual»,
   con lo que falta por enviar; la pestaña dice cuántos artículos esperan («Comanda actual, 2 artículos por
   enviar»). Sin nada pendiente, «Todo está enviado». Mientras algo espera, las dos pestañas llevan «Enviar
   comanda (N)» (el icono de enviar con el número de artículos) fija encima del total y de «Cobrar».
2. Revisa cantidades y quién atiende («Comanda actual» deja solo lo pendiente) y pulsa «Enviar comanda (N)»
   desde cualquiera de las dos pestañas. Para que salga urgente, arma antes la llama de su lado: el botón se
   pone rojo y pasa a llamarse «Enviar URGENTE (N)». Sale arriba de la pantalla «Comanda N enviada a cocina.», para poder pulsar
   «Cobrar» sin esperar a que se vaya; las líneas quedan marcadas con su ronda («Comanda N»), y la llama se
   desarma. La hora de envío de cada ronda se lee en «Comandas de la cuenta» (paso 8). Un doble envío
   no manda nada dos veces. En una pantalla baja, la cuenta se desplaza para que se lea al menos una línea entera.
3. Al pulsar «Cobrar» con algo pendiente, se envía primero a cocina y después se abre el cobro: nadie paga
   un plato que no se va a preparar. El aviso de la comanda también sale arriba, para poder tocar el teclado
   del cobro desde el primer momento. Si el envío falla, no se abre el cobro y se dice por qué. Un cobro
   por el asistente o por la API hace lo mismo: lo que la cuenta aún no ha enviado sale a cocina como una
   ronda nueva antes de cobrar, y si Cocina lo rechaza, no se cobra nada y se dice por qué.
4. Una línea enviada queda bloqueada: ni cantidad, ni nota, ni descuento. Sí se puede invitar con su
   regalo: se queda en la cuenta a 0 y a cocina no le llega nada nuevo.
5. Para quitar un plato ya enviado, pulsa ⊗ «Anular este artículo» en su línea. Si tu rol propio dice «No», sale «Tu
   rol no permite anular un artículo ya enviado. Pídeselo a un encargado.» y no se abre nada. Si no, se abre «Anular
   «Croquetas»» con «Ya se envió a cocina. Sale de la cuenta y se guarda el motivo.», los motivos de un toque («Error
   al pedir», «El cliente lo cambia», «Agotado», «Pedido dos veces») y «O escribe el motivo…». Si tu rol anula «Con
   aprobación», la hoja lo dice mientras está abierta: «Un encargado tendrá que aprobar esta anulación.». «Anular
   artículo» no se puede pulsar sin motivo.
6. Si tu rol anula «Con aprobación», al pulsar «Anular artículo» sale encima «Hace falta una aprobación» con «Se
   aprueba: Anular un artículo ya enviado a cocina»: un responsable la aprueba con su PIN (o su placa) en ese mismo
   dispositivo. Quien tiene el permiso no ve esta pregunta, y a quien su rol le dice «No» tampoco le sale: no hay PIN
   que lo deje anular. «Cancelar» deja la línea y la hoja dice «Esto necesita la aprobación de un encargado.».
7. La línea sale de la cuenta, el total baja y la línea guarda el motivo, quién lo autorizó y cuándo.
8. Para seguir lo enviado, en «Cuenta» pulsa «Comandas · N», junto a la cabecera de lo enviado: se abre
   «Comandas de la cuenta», una tarjeta por ronda (la más reciente arriba) con su hora de envío y su estado en
   cocina, y desde ella se marca urgente una ronda que se cocina.
Entra: las líneas pendientes de la cuenta.
Sale: las líneas con su ronda y la comanda abierta en Cocina, urgente si se armó la llama (avisa: comanda
enviada, con las líneas, sus notas, sus suplementos, los platos de cada menú y quién atiende); al anular una
línea enviada, avisa de la línea anulada con su motivo.
Si falla: sin nada pendiente, «No hay nada nuevo que enviar a cocina.»; con una cantidad de la cuenta escrita sin
guardar, ni se envía ni se abre el cobro, y sale arriba «Una cantidad de la cuenta no se ha guardado. Corrígela para
seguir.»; si Cocina no responde, sale arriba de la
pantalla «No se ha podido enviar la comanda a cocina. Inténtalo de nuevo.» (sin conexión, «No se pudo conectar con el
servidor. Revisa tu conexión y vuelve a intentarlo en unos segundos.») y no se cobra: puedes volver a pulsar
«Cobrar» o «Enviar comanda» sin esperar a que se vaya. Si la comanda se envía pero su hoja no se imprime, el TPV
avisa, también arriba, «Comanda N enviada a cocina, pero no se imprimió. Revisa la impresora de cocina en
Impresión.». Una línea ya enviada no se puede quitar: «Esa línea ya no se puede quitar: ya se envió a cocina
(anúlala con un motivo), ya está cobrada o ya no está en una cuenta abierta.». Anular una línea sin enviar, cobrada, ya anulada o sin motivo
se rechaza con «Esa línea no se puede anular…». Sin Cocina activa no hay pestañas ni envío: la cuenta se
cobra como siempre.
Por el asistente: su tarjeta de confirmación dice la cuenta (la de una mesa, por la mesa como la dice Mesas y en el idioma de quien lee, «4 (Comedor)»; otra, o sin poder ver Mesas, por su título o, sin título, por su importe y la hora a la que se abrió, como Cuentas abiertas, «0,00 € · 9:15»), la línea, el producto, el servicio, el menú y quién atiende por su nombre, el tipo de pedido con las palabras de Cocina, nunca por un identificador; lo que quien pregunta no puede ver, o lo que ya no está, no sale en la tarjeta (BASE-F97). Un producto pedido con palabras sale como el que se va a añadir: «dos cafés» con «Espresso» y «White coffee» en la carta dice «2 · White coffee · 4 (Comedor)»; si las palabras valen para varios productos o para ninguno («dos cafés con leche» con «White coffee» en la carta), no sale tarjeta: el asistente oye qué productos valen o que no hay ninguno con esas palabras, y lo busca en la carta o pregunta cuál. Si el rechazo llega al confirmar (la carta cambió entre la tarjeta y el sí, o por la API), no se añade nada y dice «No hay ningún producto «café con leche». Di cuál.». Al abrir una cuenta con líneas, al cobrar líneas sueltas o al añadir un menú, la tarjeta dice cada línea como la pinta la cuenta: el producto con sus suplementos, el menú con sus platos («2× Café (Leche de avena)»), si es una invitación y por qué, su nota, quién la atiende, su cantidad y su precio («Hamburguesa (Queso, Bacon) · 2», «Menú del día · Lentejas, 2× Café (Leche de avena)», «Tarta · Invitación: Cumpleaños»), nunca cuántas líneas lleva; si no puede leer uno de sus productos, suplementos o platos, las cuenta. Al abrir una cuenta sin título ni líneas («ábreme una cuenta nueva») dice que es nueva y que no lleva nada, «Abrir en Ventas / TPV: Cuenta nueva, vacía y sin mesa ni título», y detrás quién la atiende o su nota, si se dijeron.
Implicados: KITCHEN-F05, KITCHEN-F18, KITCHEN-F19, KITCHEN-F20, KITCHEN-F29, BASE-F84, BASE-F97

### SALE-F21 Imprimir la cuenta para la mesa (precuenta)
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable
Pantalla: Cuenta (precuenta)
Pasos:
1. Con la cuenta en pantalla, pulsa la impresora del pie («Imprimir cuenta»).
2. Se abre «Cuenta» con el negocio (nombre, domicilio y NIF del emisor, con el prefijo de su país si está
   inscrito en el ROI, y con la «Cabecera del recibo»
   debajo; sin emisor, la cabecera del recibo hace de nombre y domicilio), las líneas, notas,
   descuentos, el desglose de IVA, el total y el título, y el aviso «Cuenta — no es una factura. El tique
   fiscal se entrega al cobrar.». Con descuento en la cuenta, la fila «Descuento» dice lo que quita (el
   mismo importe que el pie de la cuenta): con precios con IVA, las líneas menos el descuento dan el total.
   Una línea con descuento propio lo dice debajo, como su fila de la cuenta («Descuento −20 %»). Una línea
   invitada lleva «(Invitación)» tras el nombre, como en el tique.
3. Pulsa la impresora de arriba: con **Impresión** y una impresora de tiques activa, la cuenta sale por
   ella, con las mismas líneas a su precio, el descuento propio de cada una y la fila «Descuento» de la cuenta,
   y con la nota de cada línea debajo, como en el tique (en un encargo a domicilio, la del envío: la dirección y
   el teléfono), y con el impuesto en una sola línea («IVA», «IGIC» o «IPSI»), y se lee «Enviado a Barra.»; si no, sale por
   el diálogo de impresión del dispositivo con la cuenta sola: el del navegador o, en la app instalada, su pantalla de impresión (el
   diálogo del sistema, con la impresora o «Guardar como PDF»). Con «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique»
   apagado en **Impresión → Ajustes**, en un dispositivo sin impresora de tiques propia no hay impresora que pulsar:
   la ventana dice «Este dispositivo no imprime la cuenta ni el tique: se imprimen en la caja principal.».
Entra: la cuenta abierta y su total calculado por el servidor.
Sale: un papel sin número fiscal; no consume numeración ni crea venta. Cada pulsación, una cuenta. Imprimirla
deja la cuenta marcada como pedida, salga por la impresora de tiques o por el diálogo del dispositivo, hasta que
se cobra entera o se elimina; volver a imprimirla, añadir líneas o cobrar una parte no la quita. Pedida al
asistente («imprime la cuenta de la mesa 4»), solo sale por la impresora de tiques: si ninguna la recibe, no se
imprime ni se marca, y su recibo dice que no se hizo, con el motivo: «Ninguna impresora de tiques recibe esta
cuenta: ábrela en Ventas para imprimirla en este dispositivo.». Si la recibe pero ningún dispositivo encendido imprime
su cola, el asistente dice que queda en la cola de esa impresora y que saldrá cuando un dispositivo dado de alta la
imprima, nunca que la ha impreso.
Si falla: con una cantidad de la cuenta escrita sin guardar, «Cuenta» no se abre: sale arriba «Una cantidad de la cuenta
no se ha guardado. Corrígela para seguir.». Mientras el negocio no haya dicho todavía su moneda, «Cuenta» sigue
cargando y la impresora en gris: el papel nunca sale con una cifra supuesta; si la moneda no se puede leer, lo dice con «Reintentar», como si falla
el cálculo de la cuenta. Si no se imprime, «No se pudo imprimir la cuenta»; si la app instalada no abre su
pantalla de impresión, el aviso dice por qué tras dos puntos: «…: esta versión de la app de ERPlora no puede imprimir; actualízala», «…: el
servicio de impresión del dispositivo no se abrió», «…: el documento está vacío o es demasiado grande para
imprimirlo» o «…: esta app está vinculada a otro negocio».
Implicados: PRINTING-F09, PRINTING-F26, TABLE-F34, INVOICE-F21, BASE-F97

### SALE-F22 Cobrar solo una parte de la cuenta
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con dos o más líneas, toca las líneas que paga esta persona (la línea, no sus botones): se marcan
   con un círculo.
2. Con líneas marcadas, el botón del pie enseña lo que va a cobrar, «1,80 €» o «7,00 €», y se llama
   «Cobrar 1 línea · 1,80 €» o «Cobrar 2 líneas · 7,00 €», con lo que el servidor calcula para esas
   líneas, el mismo importe que cobrará la hoja; mientras llega, una raya. La fila «Total» sigue siendo
   el de toda la cuenta. Sin nada marcado, el botón vuelve al total, «Cobrar · 12,00 €».
3. Pulsa «Cobrar»: la hoja dice «Cobrando 2 líneas de 12,00 €» y cobra solo esas.
4. Tras cobrar se abre el **Documento de venta** de ese cobro y, detrás, la cuenta sigue abierta con
   lo que falta; lo cobrado ya no vuelve a salir. Cobrar la última línea pendiente cierra la cuenta.
   Se cobran las líneas que estaban marcadas al abrir la hoja, aunque después se marque otra.
Entra: las líneas marcadas.
Sale: una venta con esas líneas (avisa: venta cobrada); las líneas quedan atadas a su venta. El
descuento en % de la cuenta se aplica a cada cobro; el de importe fijo se reparte entre los cobros en proporción
a lo que lleva cada uno, y cada cobro se lleva su parte redondeada al céntimo hacia arriba: cada cobro descuenta su
parte, la cuenta se queda con lo que falta para los cobros que vienen y lo que queda siempre se puede cobrar. Las
partes suman al céntimo el total de la cuenta. El descuento máximo que se da sin un responsable se mide sobre la
cuenta entera que queda, no sobre la parte que se cobra: con el importe fijo justo en el máximo, ninguna parte se
rechaza por el céntimo del reparto.
Si falla: si el servidor no puede calcular lo marcado, el pie lo dice con sus palabras y el botón enseña
una raya, nunca el total de la cuenta. Al cobrar, los mismos rechazos que un cobro normal, también el de
la cuenta que cambió mientras se cobraba: la hoja cobra lo que enseñaba al abrirse, nunca lo de después. Si con la hoja abierta otro
dispositivo cierra la cuenta, la pantalla la suelta al cerrar la hoja y avisa; no se queda en pantalla
una cuenta que ya no existe.
Implicados: TABLE-F33

### SALE-F23 Dividir la cuenta de una mesa
Estado: hecho — el botón «Dividir cuenta» es del control de mesa de Mesas (TABLE-F17)
Vertical: restaurante
Actor: empleado, responsable
Pantalla: ninguna propia (el control de mesa es de Mesas; también por el asistente o la API)
Pasos:
1. Se eligen las líneas que pasan a una cuenta nueva y se divide.
2. Las líneas pasan enteras a la cuenta nueva con su importe, su IVA y su ronda de cocina. Sin líneas,
   la cuenta nueva nace vacía.
Entra: la cuenta y las líneas que se mueven.
Sale: dos cuentas abiertas que suman lo mismo que la original al céntimo (avisa: cuenta abierta). La
nueva nace con el mismo porcentaje de «Descuento de la cuenta» que la original, también si nace vacía, y
las líneas pasan con el descuento que ya tenían; un importe fijo se reparte entre las dos en proporción
a lo que lleva cada una, y con el importe fijo justo en el descuento máximo, el céntimo del reparto no hace que
ninguna de las dos pida un responsable al cobrarla. Lo que autorizó un responsable no se vuelve a pedir al cobrar. Si la cuenta era de una
cita, lo que pasa a la nueva sigue siendo de esa cita, que queda cobrada al cobrar la última de las dos, y de la
clienta que lleva la cuenta: su compra suma en su ficha, el tique dice su nombre y un bono suyo la paga. En cualquier
otra cuenta (la de una mesa, la de quien no tiene cita o una que junta citas distintas) y si la nueva nace vacía, la
nueva nace sin cliente, como la de otro comensal, y el TPV ofrece «Asignar cliente».
Si falla: si otro dispositivo está cobrando esa cuenta, la división espera y, si la cobró, se rechaza
(«La cuenta ha cambiado…») sin mover nada.
Implicados: TABLE-F17

### SALE-F24 Juntar las cuentas de dos mesas
Estado: hecho — el botón «Fusionar» es del control de mesa de Mesas (TABLE-F16)
Vertical: restaurante
Actor: empleado, responsable
Pantalla: ninguna propia (el control de mesa es de Mesas; también por el asistente o la API)
Pasos:
1. Se elige la cuenta que se absorbe y la que queda.
2. Las líneas sin cobrar de una pasan a la otra y la vacía queda anulada.
Entra: las dos cuentas.
Sale: una sola cuenta; las líneas se mueven sin volver a crearlas, así que lo ya enviado a cocina no
se envía otra vez. Juntar no cambia lo que se debe: la que queda suma lo que debían las dos. Si las dos
tenían el mismo «Descuento de la cuenta», sigue en el pie de la que queda; si no, el porcentaje de cada una
pasa a sus propias líneas, sumado al que ya tuviera la línea (un 10 % sobre una línea con −10 % la deja
en −19 %), y el de una nunca rebaja las líneas de la otra. Los importes fijos se suman, y lo que
autorizó un responsable no se vuelve a pedir al cobrar. Una línea que así queda con más descuento que el
máximo del negocio sin que nadie lo autorizara pide la aprobación de un responsable al cobrar. La absorbida queda anulada y dice con cuál se juntó: el TPV que la tenía en
pantalla, en este dispositivo o en otro, pasa a la que queda con el aviso «Esa cuenta se ha juntado
con otra: la pantalla muestra la cuenta juntada.», nunca «ya está cerrada»; si en
ese momento guardaba un cambio en ella, primero termina ese cambio. Cada línea sigue siendo de la cita que tenía:
al cobrar la cuenta juntada quedan cobradas todas las citas que lleve. Repetirlo no cambia nada (avisa:
cuentas juntadas, con la absorbida y la que queda).
Si falla: si una de las dos ya no está abierta, se rechaza sin mover nada.
Implicados: TABLE-F16, KITCHEN-F28

### SALE-F25 Pasar la cuenta a otra mesa
Estado: hecho — en Mesas (TABLE-F15): la cuenta no cambia
Vertical: restaurante
Actor: empleado, responsable
Pantalla: ninguna
Pasos:
1. En el control de mesa (de Mesas), pulsa «Transferir».
2. Elige la mesa libre.
Entra: la mesa de destino, de Mesas.
Sale: nada en Ventas.
Si falla: lo dirá Mesas.
Implicados: TABLE-F15

### SALE-F26 Cobrar una cita desde la agenda
Estado: hecho (el botón «Cobrar» de la agenda es de Citas: APPOINTMENT-F17)
Vertical: peluquería
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. En la agenda de Citas, «Cobrar» abre la cuenta de la cita (con una línea por servicio, a su precio
   reservado y con la profesional), ya a nombre de la clienta de la cita, y lleva a **Vender** con esa
   cuenta en pantalla. Hasta que la cuenta está en pantalla con su clienta, **Vender** solo dice
   «Abriendo la cuenta…»: no enseña el catálogo ni ninguna otra cuenta, así que no se añade ni se cobra
   nada en otra.
2. Se cobra como siempre; si se aparca y se recupera, la cuenta sigue atada a la cita.
3. Pulsar «Cobrar» otra vez (o en otro dispositivo a la vez) vuelve a la misma cuenta abierta: una cita
   tiene una sola cuenta abierta, nunca dos. Si se cobra solo una parte, vuelve a lo que falta; la
   cita queda cobrada con la última línea. Si con una parte cobrada se quita todo lo que faltaba, la cuenta se
   cierra sola, sale de la pantalla y la cita queda cobrada con lo pagado.
4. Al cobrar la cuenta entera, el documento de la venta ofrece **Reservar la próxima cita**: cierra el documento
   y abre la agenda de Citas con «Nueva cita» ya rellenada con la clienta, los servicios y el profesional.
   Se puede cerrar sin reservar; si se cobra solo una parte, no se ofrece.
Entra: la cita, de Citas.
Sale: la venta con la cita, la clienta y la profesional, y la compra en la ficha de la clienta (avisa:
venta cobrada y venta nacida de una cita, con la cita, quién atendió y el total).
Si falla: si la cuenta de la cita ya no está abierta (se cobró o se anuló) o no existe, el TPV lo dice en
lugar del catálogo y la cuenta («Esa cuenta ya no está abierta: se cobró, se anuló o no existe.»); si no se
puede leer, dice por qué. Mientras lo dice no deja vender ni cobrar nada; «Continuar» devuelve el TPV como
estaba.
Implicados: APPOINTMENT-F17, CUSTOMER-F19

### SALE-F27 Pagar una línea con un bono
Estado: hecho
Vertical: peluquería
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. Con Servicios activa y la clienta asignada a la cuenta, pulsa «Cobrar»: aparece «Líneas pagadas de
   otra forma» con cada línea de un servicio del cobro y, en su hueco, «Pagar esta línea con un bono»:
   los bonos de la clienta que cubren ese servicio, el que se gasta primero y por qué.
2. Si la línea es de más de una unidad («Corte × 2»), pulsa «Separar en N líneas»: un bono paga una
   línea entera de una unidad, y cada una tiene su hueco.
3. Elige el bono (viene elegido el que se gasta primero) y pulsa «Gastar una sesión»: la línea pasa a
   0,00 € con «Ya pagado · Bono 5 cortes», el importe del cobro baja y el hueco dice «Bono 5 cortes: sesión gastada.
   Quedan 3.» con «Deshacer». Lo que no paga el bono se cobra con su medio; si el bono paga todo, se
   cobra 0,00 € sin medio de pago.
4. Cobra: la línea sale en el tique a 0,00 € con «Ya pagado · Bono 5 cortes» y la sesión queda gastada.
5. Cerrar la hoja, aparcar la cuenta, recargar o cobrarla en otro dispositivo no cambia nada: la
   línea de la cuenta guarda el bono que la paga.
Entra: los bonos de la clienta y su saldo, de Servicios.
Sale: la línea de la cuenta pagada con una sesión reservada de Servicios (avisa: cuenta cambiada);
al cobrar, la venta con la línea a 0,00 € y la sesión gastada en la misma operación (SERVICE-F24).
La línea de la venta guarda lo que vale esa sesión al cobrarla, para la producción de quien la hace
(SALE-F28): no entra en ningún total ni documento, y cambiar después el bono no lo mueve.
Quitar la línea, anularla o eliminar la cuenta suelta la sesión (SERVICE-F23); dividir o juntar
cuentas la lleva con su línea. Una línea pagada con bono no cambia de cantidad, invitación ni
descuento: se deshace el bono antes.
Si falla: los motivos de Servicios se leen en el hueco («Este bono ya no tiene sesiones
disponibles.», «Este bono ha caducado.»…). Una línea que no es de un servicio, una invitación o una de
varias unidades no se puede pagar con bono («Un bono paga una línea de una unidad: separa la línea
antes.»); un descuento de importe fijo de la cuenta mayor que lo que quedaría por pagar se rechaza
(«Ese descuento es mayor que el importe del que se descuenta.»). Al cobrar, nada se cobra si la sesión ya
no está reservada (pasó un día) o si la venta no es de la titular del bono: se lee el
motivo en la hoja y se deshace el bono. El motivo se quita en cuanto se deshace el bono, se gasta una
sesión, se separa una línea o cambia la clienta de la cuenta, como al elegir otra forma de pago, y no
vuelve al gastar de nuevo la sesión: si sigue sin valer, lo dice el siguiente «Cobrar». El descuento máximo sin responsable se mide sobre lo que queda
por pagar: una línea pagada con bono no cuenta. Sin permiso para gastar sesiones, el hueco no
aparece. Sin Servicios activa en el negocio el hueco tampoco aparece y, si se apaga con líneas pagadas
con bono, cobrarlas se rechaza («Servicios no está activa en este negocio…»).
Si la respuesta de «Deshacer» o de «Separar en N líneas» no llega pero el servidor lo hizo, el motivo de la
línea se quita en cuanto vuelve a salir sin bono o separada, al volver la conexión.
Implicados: SERVICE-F22, SERVICE-F23, SERVICE-F24, SERVICE-F25, SALE-F28, STAFF-F21

### SALE-F28 Consultar el historial y las cifras de ventas
Estado: hecho
Vertical: común
Actor: empleado (el historial y las cifras de sus ventas), responsable (los de todas)
Pantalla: Ventas
Pasos:
1. Abre **Ventas / TPV → Ventas**. Arriba, el periodo («Hoy» por defecto, «7 días», «30 días»,
   «Todo»), contado en el día del negocio, que pasa solo al día nuevo a medianoche, en la hora del negocio,
   aunque la pantalla siga abierta: las cifras y la tabla pasan con él. El periodo elegido va en la dirección,
   como la búsqueda y los filtros: al recargar, volver atrás o abrir el enlace sigue el mismo.
2. Las cifras del periodo: «Tiques», «Ingresos», «Tique medio», «IVA», «Descuentos» y «Anuladas».
   «Ingresos» e «IVA» ya restan lo devuelto, y también la base imponible que da el asistente: el
   impuesto y la base de una devolución son los que restó su factura rectificativa, los mismos que restan
   los ingresos del Inicio, así que las dos pantallas cuadran; una devolución cuya rectificativa aún no se
   ha emitido no resta su impuesto hasta que se emite. Como en los ingresos, cada devolución cuenta en el
   día de su venta. La cifra del impuesto lleva el nombre del impuesto con que se
   declararon las ventas del periodo: «IVA», «IGIC» si todas se cobraron con IGIC (Canarias) o «IPSI»
   (Ceuta y Melilla). Si en el periodo hay ventas de dos impuestos (porque el negocio cambió de
   territorio a mitad, por ejemplo), se llama «Impuestos». Sin ventas en el periodo, lleva el impuesto del
   territorio de **Impuestos → Ajustes**, y cambia al momento si se cambia el territorio. Con «7 días»,
   debajo de las cifras, lo vendido cada uno de esos días, de más antiguo a hoy («mié 14 · 120,50 €»).
   Son las cifras de todo el negocio para el responsable, el propietario y el administrador, que ven las
   ventas de todos y los totales del negocio; quien no tiene esos dos permisos, como el empleado, ve las de
   sus ventas, las mismas que le da la tabla. Si se le pregunta al asistente cuánto se ha vendido con cada forma
   de pago («¿cuánto he vendido con tarjeta y cuánto en efectivo este mes?»), da lo cobrado, lo devuelto y lo que
   queda de cada una, y lo que queda de todas suma los «Ingresos» del periodo. Una devolución resta de la forma de
   pago por la que salió el dinero, aunque la venta se cobrara con otra.
3. La tabla: Fecha, Número, Cliente, Pago, Estado (Completada, Anulada, Devuelta; con «Por devolver
   5,00 €» si se devolvió una parte) y Total. Una venta cobrada con varios medios dice en «Pago»
   todos, una vez cada uno y en el orden en que se cobraron: «Efectivo + Tarjeta». Busca con
   «Buscar número o cliente…», filtra por estado, pago, fecha o total, u ordena; el filtro de pago
   encuentra una venta por cualquiera de sus medios, también por uno que el TPV no ofrece («Pago
   online»), y por el nombre del medio como lo enseña la lista, en cualquier idioma y sin distinguir
   mayúsculas («Efectivo», «cash»): así lo encuentran también el asistente y un bloque de **Informes**
   que lo piden con las palabras de la persona. Un empleado solo ve sus ventas: las que cobró él y las
   que se atribuyeron a su ficha de Personal (el chip «Atiende»). El responsable, el propietario y el
   administrador ven las de todos.
4. Toca una fila para ver su documento. La tabla se recarga sola cuando se cobra, anula o
   devuelve una venta.
5. Las cifras de hoy también están en el **Inicio**, en el tablero: «Ventas
   hoy» y «Tiques hoy» salen de entrada; «Ventas últimos 7 días» (una barra por día, de más antiguo a
   hoy) y «Actividad reciente» (las ocho últimas ventas que la persona ve, la más nueva arriba, con su
   número y su cliente) se añaden con ⋮ («Personalizar panel»). Se ponen al día solos al cobrar, anular o devolver
   una venta, sin recargar. Los paneles cuentan con la misma regla que las cifras de la pantalla: todo el
   negocio o sus ventas.
Entra: de Facturación, la base y el impuesto que restó la rectificativa de cada devolución.
Sale: nada guardado. Lo vendido por cada profesional en el periodo (lo pide el asistente para la comisión)
cuenta con la misma regla: quien no ve todo el negocio recibe solo las líneas de sus ventas y, de las sesiones
de bono gastadas fuera del cobro, las de su ficha. Personal lo pide como la plataforma, para que la fila de cada
profesional cuente todo lo que hizo, y decide él qué filas ve cada persona (STAFF-F21). Ya resta lo devuelto: lo que vuelve, a quien lo vendió; el dinero que vuelve sin nada que
valga (solo dinero, una invitación o la sesión de un bono), a todos los de esa venta según lo que a cada
uno le queda por devolver tras las devoluciones anteriores, así que nadie baja de 0. Cada devolución
cuenta en el día de su venta y se reparte al céntimo: con lo que nadie atendió, suma los «Ingresos» del
periodo. Además, lo que valen las **sesiones de bono** que hizo cada profesional (SALE-F27, SERVICE-F24),
fijado al cobrar cada una; una sesión de un bono sin límite, que no tiene entre qué dividir, cuenta el
precio de su línea. También cuentan las que se gastan **fuera del cobro** diciendo quién las hizo
(SERVICE-F21): no tienen línea, así que Servicios se las dice a Ventas al gastarlas y Ventas guarda aparte lo que
valen, en el día del negocio del cobro (el de una venta cobrada en ese momento); una profesional que solo hizo
esas sesiones sale con 0 ventas y 0 € de dinero. Una sesión del cobro está en su línea y nunca aparte, así que
ninguna cuenta dos veces, y las dos siguen contando aunque Servicios se apague. No es dinero del periodo (el
bono se pagó al venderlo), así que no está en los «Ingresos». La sesión que vuelve, por devolución o anulando
la venta, deja de contar. Lo que una línea pagó
por un **bono vendido** (Servicios lo dice al concederlo, SERVICE-F14) sigue en «Ingresos», pero no es
producción de quien lo vendió, sin pasar nunca de lo que a esa línea le queda tras las devoluciones. La
**producción**, sobre la que va la comisión, es lo que queda sin esos bonos más las sesiones: un bono de
100,00 € en 3 sesiones, vendido por A y hecho por B, da 0 a A y 100,00 € a B, y suma los «Ingresos» del periodo.
Las ventas cobradas antes siguen como estaban: su línea cuenta para quien la vendió y las sesiones de esos
bonos no cuentan para nadie, así que nada cuenta dos veces.
Si falla: «Error cargando métricas» (las cifras salen como «—»); si no se pueden leer los últimos 7 días,
«No se han podido leer los últimos 7 días.». Vacía: «Aún no hay ventas.». El filtro de total se escribe como cualquier
importe del Hub («1.000,50», «1,000.50», «2 500» y «12,50 €» filtran); uno que no se puede leer lo dice
bajo su campo con las palabras del campo de importe («Esto no es un
importe. Escribe una cifra, por ejemplo 12,50.», «Este importe no puede ser negativo.» o, con «1.000» en
euros, «Este importe se puede leer de dos maneras…»), y una fecha final anterior a la inicial, «La fecha
final no puede ser anterior a la inicial.»; ninguno de los dos filtra y manda el periodo. En el Inicio, un panel
de un día sin ventas dice 0, y uno que no se puede leer, «No disponible».
Implicados: STAFF-F21, BASE-F06, BASE-F07, BASE-F08, BASE-F119, SALE-F27, SERVICE-F21, SERVICE-F24, INVOICE-F09,
INVOICE-F10, INVOICE-F44

### SALE-F29 Ver y reimprimir el documento de una venta
Estado: hecho
Vertical: común
Actor: empleado (de sus ventas), responsable (de todas)
Pantalla: Documento de venta
Pasos:
1. En **Ventas**, toca la fila o la acción «Documento»; también se abre solo tras cobrar, la cuenta
   entera o una parte. Abierta desde **Ventas**, esa ventana tiene su propia dirección: con **Copiar enlace** se manda
   a otra persona, que la abre tal cual, y el atrás la cierra. El enlace de una venta que no existe dice «Esa venta no
   existe.» y deja la lista.
2. Se ve el tique («Tique», o «Factura» si se cobró como factura). Arriba, el negocio: nombre, domicilio
   y NIF del emisor, con el prefijo de su país si está inscrito en el ROI (un duplicado dice lo mismo que
   el original, aunque el emisor cambie después), con la
   «Cabecera del recibo» debajo. Sin emisor configurado, la primera línea de la cabecera es el nombre y el
   resto el domicilio. En una factura, bajo «Cliente», su NIF y su domicilio. Luego, el número que le
   dio Facturación en el cobro («Factura FACT-2026-000012», «Tique TICKET-2026-000031»; sin
   Facturación, o mientras su documento está pendiente, el número de la venta), fecha, líneas, una fila
   por clave fiscal con el nombre del impuesto que se cobró («IVA 10 %», «IGIC 7 %», «IPSI 4 %»; un exento
   dice su causa: «Exento (E1)»), total, forma de pago (cobrada con
   varios medios, todos: «Efectivo + Tarjeta»), entregado, la propina si se cobró con ella y cambio, y
   el «Pie del recibo» que escribe el negocio en los ajustes del TPV, sin ninguna línea propia debajo: el mismo en la
   pantalla, en el papel y en el PDF, y sin pie si el negocio no lo ha escrito. Con **VeriFactu**, antes del pie va el QR fiscal: «QR tributario:» encima,
   «VERI*FACTU» debajo y «Escanéalo para cotejar este tique en la AEAT» («…esta factura…» si es una
   factura); cuando la AEAT ya respondió, su código («CSV: …») en lugar de esa frase. Mientras VeriFactu
   no tiene registro de ese documento, el papel sale sin QR. Un tique con su documento fiscal (emitido o
   pendiente) lleva después un segundo QR, el de la página donde el cliente pide la factura completa:
   «Escanea para pedir tu factura completa» encima y el código del tique debajo, para
   escribirlo si la cámara no lo lee; si no se pudo dibujar, debajo va la dirección entera. Una factura, o
   una venta sin Facturación, no lo lleva. Si su documento fiscal no se pudo emitir
   al cobrar, el papel lo dice bajo el número («Documento fiscal pendiente») y, encima del papel (fuera
   de lo que se imprime), el aviso
   «Documento fiscal pendiente — Facturación no pudo emitirlo al cobrar (falta el emisor, o un permiso).
   Cuando esté resuelto, emítelo ahora.» con «Emitir ahora».
3. Pulsa la impresora del pie para imprimirlo, o «Reimprimir» en la fila. Con **Impresión** y una
   impresora de tiques activa, el papel sale por ella y se lee «Enviado a Barra.»; si
   no (o con su documento fiscal pendiente), sale por el diálogo de impresión del dispositivo con el papel
   solo: el del navegador o, en la app instalada, su pantalla de impresión (el diálogo del sistema, con la
   impresora o «Guardar como PDF»). Con «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique»
   apagado en **Impresión → Ajustes**, en un dispositivo sin impresora de tiques propia ni el pie tiene impresora ni
   la fila ofrece «Reimprimir»: la ventana dice «Este dispositivo no imprime la cuenta ni el tique: se imprimen en la caja principal.»
   Toda
   impresión desde **Ventas** sale con «DUPLICADO», también con sus QR; solo el primer papel justo
   tras cobrar es el original (y es copia si ya salió por la impresora al cobrar).
4. **Documento pendiente**: en la lista, una venta con algún documento fiscal pendiente (el suyo, la
   rectificativa de su anulación o la de una devolución) lleva la pastilla «Documento pendiente» bajo
   su estado y la acción «Emitir ahora» (para quien cobra). «Emitir ahora» emite todo lo que espera, en
   orden (su tique o factura y luego las rectificativas), y sale «Documentos fiscales emitidos.». Antes,
   el Hub lo reintenta solo unos minutos: si la causa se arregla a tiempo, la pastilla se va sola.
Entra: la venta, con el número de su documento fiscal (que Facturación le dio en el mismo cobro), y el
emisor de Facturación, que se lee por nombre y como la plataforma: quien vende imprime esos datos aunque
no pueda leer Facturación. El papel no toca el documento ni su registro fiscal.
Sale: el papel; reimprimir no crea venta ni documento fiscal. «Emitir ahora» emite los documentos que
esperaban (avisa: venta con su documento, uno por documento).
Si falla: «Cargando documento…» y «Error cargando el documento» (también si no se puede leer el QR
fiscal: el papel nunca sale sin él). Si no se imprime, «No se pudo imprimir»; si la app instalada no
abre su pantalla de impresión, con el motivo tras dos puntos, como al imprimir la cuenta para la mesa.
«Emitir ahora» rechazado dice el motivo de Facturación («Configura el emisor…») y no cambia nada; sin
motivo, «No se han podido emitir los documentos. Inténtalo de nuevo.». Una venta que la persona no ve (la
de otro, para un empleado) no se abre, no se reimprime ni se emite: la ventana dice «Error cargando el
documento» y la API o el asistente, «Esa venta no existe.». Si se le pide al asistente («reimprime el último
tique»), solo se hace si una impresora de tiques recibe el papel; si no, no se imprime nada y su recibo dice que no se
hizo, con el motivo: «Ninguna impresora de tiques recibe el papel de esta venta: abre la venta para imprimirlo en este
dispositivo.»; con su documento fiscal pendiente, «Su documento fiscal sigue pendiente: abre la venta para
emitirlo.», y si no se puede leer su registro de VeriFactu, «No se pudo leer su registro de VeriFactu, y su papel
nunca se imprime sin su QR.». Si la impresora lo recibe pero ningún dispositivo encendido imprime su cola (ninguno dado
de alta con ella, o el que la tiene, apagado), el tique queda en esa cola: el asistente dice que queda en la cola de esa
impresora y que saldrá cuando un dispositivo dado de alta la imprima, nunca que lo ha reimpreso.
Implicados: INVOICE-F01, INVOICE-F02, INVOICE-F04, INVOICE-F06, INVOICE-F18, INVOICE-F21, PRINTING-F08, PRINTING-F26, VERIFACTU-F19, SALE-F21, SALE-F34, SALE-F44, SALE-F45, BASE-F97, REDSYS-F07

### SALE-F30 Anular una venta cobrada
Estado: hecho
Vertical: común
Actor: responsable; cajero, con la aprobación de un responsable
Pantalla: Ventas, Anular venta, Hace falta una aprobación
Pasos:
1. En **Ventas**, en una venta Completada sin devoluciones, pulsa «Anular». Si tu rol propio dice «No», sale «Tu rol no
   permite anular una venta. Pídeselo a un encargado.» y no se abre nada.
2. Se abre «Anular la venta 20261121-0007». Si tu rol anula «Con aprobación», la ventana lo dice mientras está abierta:
   «Un encargado tendrá que aprobar esta anulación.». Escribe el «Motivo (obligatorio)» y pulsa «Anular», o
   «Cancelar».
3. Si tu rol anula «Con aprobación», sale encima «Hace falta una aprobación» con «Se aprueba: Anular
   una venta»: un responsable toca su cara y teclea su PIN (o pasa su placa) en ese mismo dispositivo.
   Quien tiene el permiso no ve esta pregunta, y a quien su rol le dice «No» tampoco le sale: no hay PIN que lo
   deje anular.
4. Sale «Venta anulada», la ventana se cierra, la fila pasa a Anulada y la cifra «Anuladas» sube.
Entra: la venta elegida.
Sale: la venta marcada como anulada con hora, quién y motivo; no se borra (avisa: venta anulada).
Con Facturación, la rectificativa del tique entero (R5, serie «RECT») en la misma anulación
(INVOICE-F07); si el tique había quedado pendiente, se emite antes, en la misma anulación. Si Facturación
sigue sin poder, la anulación sigue adelante y los dos documentos quedan pendientes, a la vista
(SALE-F29, «Emitir ahora»). Inventario repone el stock (INVENTORY-F23) y Clientes resta la compra (CUSTOMER-F21).
Si falla: sin motivo, «Hace falta un motivo para anular una venta» bajo el motivo, que se quita en cuanto se escribe y
vuelve si se pulsa «Anular» otra vez sin él; una venta que la persona no ve (la de
otro, para un empleado), «Esa venta no existe.»; si se cobró como factura
completa, «Esta venta lleva factura completa: emite una factura rectificativa en vez de anularla.»;
con devoluciones, «Esta venta ya tiene devoluciones: devuelve el importe que queda en vez de
anularla.»; anulada desde otro dispositivo a la vez, «Esta venta ya está anulada.». Un rechazo se lee
dentro de la ventana, que sigue abierta. Si en «Hace falta una aprobación» se pulsa «Cancelar», no se
anula nada y la ventana dice «Esto necesita la aprobación de un encargado.». La anulación aprobada hace
lo mismo que la del responsable, una sola vez: la rectificativa en la misma anulación, las sesiones de
bono que vuelven, el stock y la ficha del cliente; quién la aprobó, o que la hizo por su cuenta quien puede, queda en
**Empleados › Aprobaciones**. Si el rol pasa a «No» con la ventana abierta, la anulación se rechaza y no se
anula nada, aunque un responsable ya la hubiera aprobado.
Implicados: INVENTORY-F23, CUSTOMER-F21, INVOICE-F07, BASE-F84, BASE-F85, REDSYS-F10

### SALE-F31 Devolver una venta (toda, una parte o por otro medio)
Estado: hecho
Vertical: común
Actor: responsable; cajero, con la aprobación de un responsable
Pantalla: Devolver, Hace falta una aprobación
Pasos:
1. En **Ventas**, en una venta Completada (también con factura), pulsa «Devolver». Si tu rol propio dice «No», sale «Tu
   rol no permite devolver una venta. Pídeselo a un encargado.» y no se abre nada.
2. Si tu rol devuelve «Con aprobación», la ventana lo dice mientras está abierta: «Un encargado tendrá que aprobar esta
   devolución.». «Devolver la venta 20261121-0007» enseña una tarjeta por cada forma en que se pagó: «Cobrado», «Ya
   devuelto» y «Devolvible», con una propuesta de devolución total ya repartida («Devolver todo» la
   repone).
3. Si el cliente devuelve artículos, márcalos en «Qué se devuelve»: el importe se propone solo (la
   parte de cada línea marcada, sin pasar de lo que queda). Con dos o más unidades por devolver, sale
   «Unidades que vuelven» para elegir cuántas (un número entero: con decimales, la caja dice «Escribe un
   número entero de unidades.», la línea sigue con las que tenía y «Devolver» espera a que se corrija). Una línea de la que ya volvió una parte dice «Ya
   devuelto: 1 de 2» («Ya devuelto: 1 kg de 3 kg» si se vende al peso); la que ya volvió entera sale como «Ya devuelta». Sin marcar nada solo se
   devuelve dinero.
4. Cambia el «Importe a devolver» de cada forma si solo vuelve una parte; se lee como en cualquier campo de importe del
   Hub, también con los miles, «1.234,50». Si el medio original ya no
   está disponible, elige otro en «Devolver por», entre los medios que ofrece el TPV. Si la devolución deja la
   venta devuelta del todo y la venta tiene propina, la propina vuelve con ella: «Se devuelve» y el botón
   la suman y debajo sale «1,50 € de la venta + 0,50 € de propina», con el botón «Devolver 2,00 €», lo mismo que
   sale de la caja. Una devolución de solo una parte no la toca y no la nombra.
5. Escribe el «Motivo» y pulsa «Devolver 12,00 €». Si tu rol devuelve «Con aprobación», sale encima
   «Hace falta una aprobación» con «Se aprueba: Devolver una venta»: un responsable la aprueba con su PIN
   (o su placa) en ese mismo dispositivo. Quien tiene el permiso no ve esta pregunta, y a quien su rol le dice «No»
   tampoco le sale: no hay PIN que lo deje devolver.
6. Sale «Devolución registrada.»; si ya no queda nada por devolver, la venta pasa a Devuelta; si
   queda, la fila dice «Por devolver 6,00 €».
Entra: lo cobrado y lo ya devuelto por cada forma de pago; las líneas de la venta y las que ya
volvieron. Lo cobrado con «Pago online» puede volver por «Pago online»; lo cobrado con otro medio, no. Lo que otra
app guarda con la venta y vuelve con ella devuelta entera (la propina de Propinas), que dice esa app.
Sale: el documento de devolución con una fila por forma de pago, las líneas que vuelven con sus
unidades, su motivo y quién la hizo (avisa: venta devuelta, con las líneas devueltas y si queda
devuelta del todo) y, con Facturación, su rectificativa en la misma devolución (R5 de un tique, R1 de
una factura; por diferencias, o lo que queda si cierra la venta: INVOICE-F09, F10).
Si falla: una venta que la persona no ve (la de otro, para un empleado), «Esa venta no existe.»;
«Tarjeta: 20,00 € es más que los 12,00 € que quedan por devolver.», «Tarjeta: elige por
dónde vuelve este dinero.», «Una devolución necesita un motivo.», «No queda dinero por devolver en
esta venta.». Si otra devolución se lleva a la vez lo último de una línea marcada: «Una de las líneas
marcadas ya se devolvió en otra devolución. Vuelve a abrir la devolución para ver lo que queda.». Si
el Hub no contesta, la ventana dice «No hemos podido confirmar si la devolución se registró. Si vuelves a pulsar
Devolver no se duplicará.», y volver a pulsar sin cambiar nada manda la misma devolución, con sus líneas, aunque la
ventana ya las enseñe devueltas o ya no quede nada por devolver: sale «Devolución registrada.» y se devuelve una sola
vez. Si antes se cambiaron las líneas y la primera ya se había registrado: «Esa devolución ya se registró con otras
líneas o en otra venta. Vuelve a abrir la devolución para ver lo que queda.». Si en «Hace falta una aprobación»
se pulsa «Cancelar», no se devuelve nada y la ventana dice «Esto necesita la aprobación de un
encargado.». La devolución aprobada es la misma, una sola vez, con su rectificativa y las sesiones de
bono que vuelven; quién la aprobó, o que la hizo por su cuenta quien puede, queda en **Empleados › Aprobaciones**.
Si el rol pasa a «No» con la ventana abierta, la devolución se rechaza y no se devuelve nada, aunque un
responsable ya la hubiera aprobado.
Implicados: INVENTORY-F24, CUSTOMER-F22, INVOICE-F09, INVOICE-F10, BASE-F84, BASE-F85, REDSYS-F10, TIP-F06,
CASH_REGISTER-F15
Clientes resta lo devuelto del gasto de la ficha al oír «venta devuelta» (CUSTOMER-F22) e Inventario
repone las unidades que vuelven (INVENTORY-F24), una vez por devolución.

### SALE-F32 Devolver la sesión de un bono
Estado: hecho
Vertical: peluquería
Actor: responsable
Pantalla: Devolver, Anular venta
Pasos:
1. En **Ventas**, pulsa «Devolver» en una venta con líneas pagadas con bono (sale también en una
   pagada entera con bono, a 0,00 €, mientras le quede una sesión por devolver).
2. En «Qué se devuelve», la línea pagada con bono dice «Ya pagado · Bono 5 cortes». Márcala: «La sesión
   vuelve a Bono 5 cortes.».
3. Escribe el «Motivo» y pulsa el botón: con dinero, «Devolver 15,00 €»; solo la sesión, «Devolver
   la sesión».
4. Anular la venta devuelve también todas sus sesiones.
Entra: las líneas de la venta pagadas con bono y lo que ya volvió de cada una.
Sale: la devolución (avisa: venta devuelta) y la sesión de vuelta en su bono en la misma operación
(SERVICE-F26, SERVICE-F27). La venta pasa a Devuelta cuando vuelven todo el dinero y todas sus
sesiones.
Si falla: «Una devolución tiene que devolver dinero o la sesión de un bono.»; una sesión ya devuelta,
«Una de las líneas marcadas ya se devolvió…». Si Servicios no está activa en el negocio, la devolución o
la anulación de una venta con sesiones se rechaza («Servicios no está activa en este negocio…»).
Implicados: SERVICE-F26, SERVICE-F27

### SALE-F33 Unir las ventas de dos fichas de cliente
Estado: hecho
Vertical: común
Actor: sistema
Pantalla: ninguna
Pasos:
1. En Clientes, alguien une dos fichas de la misma persona (CUSTOMER-F13).
2. Las ventas de la ficha absorbida pasan a la que queda, en cualquier estado.
Entra: la ficha absorbida y la que queda (avisa Clientes: fichas unidas).
Sale: el vínculo de las ventas con la ficha; el nombre impreso, el número y los importes no cambian.
Si falla: no hay pantalla; repetirlo no cambia nada.
Implicados: CUSTOMER-F13

### SALE-F34 Ajustar el TPV
Estado: hecho
Vertical: común
Actor: responsable, administrador
Pantalla: Ajustes
Pasos:
1. Abre **Ventas / TPV → Ajustes**; arriba se lee «TPV».
2. Cambia lo que necesites: «Permitir efectivo», «Permitir tarjeta», «Permitir transferencia»,
   «Mostrar productos en el TPV», «Mostrar servicios en el TPV», «Exigir cliente en cada venta»,
   «Permitir descuentos», «Descuento máximo que puede aplicar solo quien cobra, por descuento (%)»,
   «Permitir aparcar cuentas», «Precios con IVA incluido», «Emitir factura si el cliente tiene NIF»,
   «Documento por defecto» («Tique» o «Factura»), «Cabecera del recibo» (se añade bajo el nombre, el NIF
   y el domicilio del emisor; sin emisor todavía, la primera línea es el nombre y el resto la
   dirección), «Pie del recibo», «Imagen de pie (URL)», «URL del QR promocional», «Texto del QR
   promocional», «Enviar el tique por correo» y «Compartir el tique». Estos dos últimos están apagados de inicio:
   encendidos, la ventana del tique ofrece enviarlo por correo y compartirlo, los dos en PDF.
3. Pulsa **Guardar**: sale «Ajustes guardados.».
4. Salir de **Ventas / TPV → Ajustes** con un cambio sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir
   editando» lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, salen como están guardados.
Entra: nada de otras apps.
Sale: los ajustes del negocio (una fila). El servidor aplica al cobrar «Permitir efectivo / tarjeta /
transferencia», «Exigir cliente», «Permitir descuentos», el descuento máximo y los precios con IVA
incluido; el TPV lee el resto al abrirse, también «Enviar el tique por correo» y «Compartir el tique», que valen para
todo el negocio, no por dispositivo. Con «Precios con IVA incluido» apagado, cada línea del tique (en pantalla,
impreso y en PDF) y del papel de la cuenta dice su importe sin IVA, el que dan su cantidad y su precio, así que las
líneas suman el subtotal y el IVA va debajo; en Vender, encima de «Total», una fila dice el IVA que suma al total
(«IVA 18,56 €», o «Impuestos» si son varios).
Si falla: «No se pudieron guardar los ajustes.» y, si el rechazo es de un campo, su motivo debajo de él. Como
en las ventanas de formulario, el aviso se quita en cuanto se cambia algo y el motivo de un campo en cuanto se
corrige ese campo; los dos vuelven si el siguiente intento también se rechaza. Un rechazo sin campo se quita
con el primer cambio. Con el descuento máximo vacío, **Guardar** no guarda y lo marca («Rellena este campo.»).
Sin permiso, los campos se bloquean, no hay «Guardar» y sale «No tienes permiso
para cambiar estos ajustes. Pídeselo a un administrador si lo necesitas.». Si se apagan todos los medios de
pago que ofrece el TPV, vuelve a aceptarlos todos: «Pago online», que no es uno de ellos, no cuenta como un medio
encendido.
Implicados: REDSYS-F05, SALE-F44, SALE-F45

### SALE-F35 Dar de alta y ordenar las secciones del precio libre
Estado: hecho
Vertical: común
Actor: responsable
Pantalla: Secciones
Pasos:
1. Abre **Ventas / TPV → Secciones**.
2. Pulsa **+**, escribe el Nombre («p. ej. Frutas y verduras»), elige «IVA que cobra» y la Posición.
3. Pulsa «Añadir». Para cambiarlo, toca «Editar», corrige y pulsa «Guardar»; para quitarlo,
   «Eliminar» y confirma. La ventana de una sección tiene su propia dirección: con **Copiar enlace** se manda a otra
   persona, que la abre tal cual, y el atrás la cierra.
4. En **Vender**, la baldosa «Precio libre» ofrece estas secciones en ese orden, con su IVA al
   lado. Con la lista vacía ofrece las categorías de IVA tal cual.
Entra: las categorías de IVA de Impuestos.
Sale: la sección (nombre, categoría de IVA, posición). Lo ya vendido conserva el nombre y el IVA
con que se cobró.
Si falla: una categoría de IVA que no existe se rechaza junto a su campo. El motivo de un campo se quita
en cuanto se corrige ese campo («IVA que cobra», al elegir otra categoría). Una sección que otro ya
borró: «Esa sección ya no está en este negocio. Recarga la lista y vuelve a intentarlo.», también desde el enlace de
una sección que ya no está, que deja la lista.
Por el asistente: su tarjeta de confirmación dice la sección por su nombre, nunca por un identificador (una que ya no está
no sale en la tarjeta), y el IVA que cobra con su tipo de hoy, como la lista («Producto — general · 21 %») (BASE-F97).
Si al pulsar «Añadir» la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si
la sección se añadió. Si vuelves a añadirla no se duplicará.»; al volver a pulsar «Añadir», si ya se había añadido,
queda una sola. Si antes se cambia algo y ya se había añadido, no se añade otra: «La sección Frutas ya se añadió, tal
como estaba antes de tus últimos cambios: si vuelves a añadirla, se añadirá otra.»; si otro la borró entretanto, «Esa
sección ya no está en este negocio…». Cerrar la ventana y volver a abrirla es otra sección.
Implicados: TAX-F01, BASE-F97

### SALE-F36 Preparar las notas rápidas
Estado: hecho
Vertical: común
Actor: responsable
Pantalla: Notas rápidas
Pasos:
1. Abre **Ventas / TPV → Notas rápidas**.
2. Pulsa **+**, escribe la Nota (hasta 80 caracteres, p. ej. «sin sal») y la Posición.
3. Pulsa «Añadir». Para cambiarla, «Editar»; para quitarla, «Eliminar» y confirma. La ventana de una nota tiene su
   propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
4. En **Vender**, la hoja de la nota de una línea enseña estas notas como botones, en ese orden.
Entra: nada de otras apps.
Sale: la nota rápida. Borrarla deja de ofrecerla; las notas ya escritas conservan su texto.
Si falla: «No se ha podido guardar la nota rápida.»; una nota que ya no existe: «Esa nota rápida ya
no está en este negocio. Recarga la lista y vuelve a intentarlo.», también desde su enlace, que deja la lista. El rechazo de un campo sale bajo él y
se quita en cuanto se corrige ese campo.
Si al pulsar «Añadir» la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si
la nota rápida se añadió. Si vuelves a añadirla no se duplicará.»; al volver a pulsar «Añadir», si ya se había añadido,
queda una sola. Si antes se cambia la nota y ya se había añadido, no se añade otra: «La nota rápida «sin sal» ya se
añadió, tal como estaba antes de tus últimos cambios: si vuelves a añadirla, se añadirá otra.»; si otro la borró
entretanto, «Esa nota rápida ya no está en este negocio…». Cerrar la ventana y volver a abrirla es otra nota.
Implicados: ninguno

### SALE-F37 Añadir un medio de pago (Bizum, transferencia…)
Estado: hecho
Vertical: común
Actor: responsable, asistente
Pantalla: ninguna (asistente o API)
Pasos:
1. Pide al asistente que añada el medio y di de qué tipo es («añade Bizum como forma de pago, de tipo
   otro»): sin tipo se crea como efectivo.
2. El medio aparece en la hoja de cobro la próxima vez que se abre **Vender**.
Entra: el nombre del medio y su tipo (efectivo, tarjeta, transferencia u otro).
Sale: el medio de pago, activo. De fábrica el negocio tiene solo Efectivo y Tarjeta; «Permitir
transferencia» no ofrece nada mientras no exista un medio de tipo transferencia. «Pago online» no se añade así: lo
crea, una sola vez, la app que cobra por internet, y no se cambia ni se borra como un medio del negocio.
Si falla: un nombre repetido se rechaza: «Ya hay una forma de pago con ese nombre.».
Implicados: REDSYS-F05

### SALE-F38 Vender un servicio de Servicios
Estado: hecho
Vertical: peluquería
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con Servicios activa y «Mostrar servicios en el TPV» encendido, los servicios salen en «Todos», tras los
   menús y delante de los artículos (su número cuenta los dos: «13 artículos»), y solos en «Servicios». Toca
   el servicio en cualquiera de las dos, o búscalo por su nombre con la lupa; si la lupa no encuentra ni
   artículos ni servicios, dice «Ningún producto ni servicio coincide con la búsqueda.».
2. Toca el servicio: entra como línea con su precio. Si no es de precio fijo («Desde», «Por hora»,
   «Variable», «Gratis»), se abre «Importe de Mechas» con su precio como sugerencia: marca el
   importe y pulsa «Añadir 45,00 €».
3. Cobra como siempre; la línea lleva a la profesional como cualquier otra.
4. **Precio de la profesional**: un servicio de precio fijo hecho por una profesional que tiene su
   propio precio en Servicios entra a ese precio; sin precio propio, al del servicio. El precio se fija
   al añadir la línea: cambiar después de profesional no lo cambia.
5. **Precio reservado**: la cuenta de una cita cobrada desde la agenda cobra cada servicio al precio con
   que se reservó, aunque hoy el catálogo diga otro o el servicio se haya archivado. El precio reservado manda sobre el de la
   profesional.
Entra: los servicios en oferta, su tarifa, su mínimo y su máximo y su categoría fiscal, de Servicios;
el precio propio de la profesional (sus asignaciones, `service.assignment.list`); la cita y lo que
reservó, de Citas (`appointment.appointment.get`); el servicio rechazado, mientras su aviso está a la
vista (`service.service.get`).
Sale: una línea de servicio con el servicio, su precio congelado y la categoría fiscal del servicio;
no mueve stock.
Si falla: en «Importe de Mechas», los botones de añadir y de usar el precio esperan en gris mientras el
negocio no haya dicho todavía su moneda, y el precio no sale todavía: «Usar —», y en la baldosa «—» o
«Desde —». Si la moneda no se puede leer, la hoja lo dice («No se ha podido leer la moneda del negocio», con
el motivo) y ofrece «Reintentar»; en cuanto llega, esos dos botones se encienden. Un
servicio sin categoría fiscal sale «Falta el IVA» y no entra («No se puede vender: sin categoría fiscal.
Falta configurar el IVA.»); ese aviso se va solo en cuanto el servicio tiene categoría, sin tocar nada más,
y también al salir de **Vender**. Uno cuya categoría no tiene regla de IVA en el país del negocio entra, pero
la cuenta no se cobra: el pie dice el motivo, con el nombre de la categoría y dónde se crea su regla. Uno
archivado que no viene de una cita, «Ese servicio ya no se ofrece…»; un importe fuera del mínimo y el máximo del servicio, «Ese
importe está fuera de lo que admite el servicio (30,00 € – 80,00 €).». Un precio reservado que no casa con
la cita: «Ese no es el precio que reservó la cita para este servicio: está cancelada, es de otra clienta, no
reservó este servicio o lo reservó más barato.». Sin Servicios activa, «Servicios» no sale en la tira y «Todos»
enseña y cuenta solo los artículos de Inventario.
Si al añadir un servicio con su importe a una cuenta ya abierta la respuesta del servidor no llega (la conexión
se corta): «No hemos podido confirmar si el servicio se añadió a la cuenta. Si vuelves a añadirlo no se duplicará.»;
al volver a pulsar «Añadir», si ya había entrado, la cuenta se queda con esa línea y no entra otra. Si antes se cambia
el importe y ya había entrado, no entra nada más: «Mechas ya está en la cuenta, tal como estaba antes de tus últimos
cambios: si vuelves a añadirlo, se añadirá otro.». Cerrar la hoja y volver a abrirla es otro servicio. Tocar un
servicio de precio fijo suma uno más cada vez.
Implicados: SERVICE-F09, SERVICE-F03, SERVICE-F31, APPOINTMENT-F17

### SALE-F39 Cobrar con lo que añade otra app (la propina)
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro, Documento de venta
Pasos:
1. Con una app encendida que añade un paso al cobro (hoy solo Propinas, con «Pedir propina al cobrar»), la hoja
   **Cobro** pinta su fila entre el importe y los medios de pago (la fila «Propina» de **Propinas**). La fila llega con
   la hoja: los medios de pago y el teclado esperan a que el paso tenga lo que enseña y no se mueven cuando llega. Sin
   ninguna, o si el negocio no pide el paso (Propinas sin «Pedir propina al cobrar»), la hoja es la de siempre y la fila
   no sale en ningún momento.
2. Lo que el paso añade se cobra junto con la venta, pero fuera de ella: en una cuenta de 18,50 € con 1,85 € de
   propina, el importe grande dice «18,50 €» y, debajo, «+ 1,85 € de propina»; con tarjeta, «Cobra 20,35 € en el
   datáfono y confirma.» y el botón «Cobrar 20,35 €»; en efectivo, lo entregado tiene que cubrir las dos cosas y el
   cambio las descuenta.
   Con «Repartir el cobro», la fila es la del cobro que se está tomando: «Añadir este cobro» se lleva lo que añade y
   la fila vuelve a empezar para el siguiente. Cada cobro de «Cobros tomados» dice lo suyo junto a su importe («+ 0,75 €
   de propina»), «Restante» cuenta solo la venta, y el importe grande y el botón suman lo añadido en todos los cobros.
   En efectivo, lo añadido sale de lo entregado y el resto paga la venta: en una cuenta de 4,00 €, con 2,00 €
   entregados y 0,20 € de propina, el cobro dice «1,80 €» y «+ 0,20 € de propina» y quedan 2,20 €. Sin teclear nada,
   «Entregado» sale con todo lo que falta más lo añadido.
   Un cobro que se vuelve a editar vuelve al teclado sin lo suyo: se elige otra vez.
3. Cobra. Se abre el **Documento de venta**: el tique es el de siempre (líneas, IVA y total de la venta) y, en el
   bloque del pago, debajo de «Entregado», sale la línea de la propina antes del «Cambio»: con tarjeta, «Tarjeta
   20,35 €» y «Propina 1,85 €»; en efectivo, «Efectivo 25,00 €», «Propina 1,85 €» y «Cambio 4,65 €». El papel de la
   impresora de tiques dice lo mismo. Varios cobros con propina suman una sola línea «Propina».
4. La reimpresión desde **Ventas** es una copia: con «DUPLICADO», dice la misma propina que se cobró con la venta,
   aunque después **Propinas** la ajuste, la anule o anote otra sobre ella: esas cifras son de Propinas y no cambian
   lo que se entregó ni el cambio.
Entra: los pasos que declaran las apps activas y lo que cada uno añade a cada cobro.
Sale: la venta con su base, su IVA y su total **sin la propina**: el tique, la factura de Facturación y su
registro de VeriFactu son los mismos que sin ella (INVOICE-F01), porque la propina voluntaria no es precio y no
lleva IVA (ver «Por qué la propina no entra en el tique» en el manual de Propinas). La venta guarda aparte, en cada
cobro, lo cobrado de más y su nombre, para cuadrar lo entregado y el cambio y para el papel, y el aviso de venta
cobrada lo lleva aparte; las cifras de **Ventas** (SALE-F28) no lo suman. Lo suyo lo guarda la app del paso
(TIP-F02).
Si falla: sin ninguna app encendida que añada un paso al cobro de quien cobra, un cobro que trae un importe añadido
(por la API o el asistente) no cobra: «Este negocio no tiene ninguna app que añada algo al cobro, como una propina: cobra solo la
venta.»; si la app está encendida pero quien cobra no tiene permiso para su paso, «No tienes permiso para añadir nada
al cobro, como una propina: cobra solo la venta.». Si la app del paso se apaga con la hoja abierta, la fila desaparece y se cobra sin ella.
Tras una actualización de ERPlora, con el TPV aún en la versión anterior, la fila puede no llegar al pulsar «Cobrar»:
la página se vuelve a cargar sola, ya con la versión nueva, con la misma cuenta abierta, y al pulsar «Cobrar» otra vez
sale la fila. Si el servidor no responde, o si la fila sigue sin llegar tras esa recarga, la hoja dice «No se ha podido cargar lo que Propinas añade al cobro. Comprueba
la conexión e inténtalo de nuevo.» con «Reintentar», que vuelve a cargar la página en cuanto el servidor responde, y se
puede cobrar sin la fila; nunca la quita sin decirlo. Si la venta se
cobra y el paso no consigue guardar lo suyo, la venta queda cobrada, la cuenta de detrás queda vacía y la hoja dice
el aviso del paso con «Reintentar» y «Cerrar»: con cualquiera de los dos se abre el **Documento de venta** al
terminar; el reintento usa la misma clave del intento y no cobra dos veces, y esa misma
clave con otro importe añadido es otro cobro: «Esa clave de intento ya se usó para otro cobro. Vuelve a abrir el
cobro para cobrar este.». En efectivo, lo entregado que no cubre el total más lo añadido no cobra y lo dice encima del
teclado: «Lo entregado no cubre el total + 0,50 € de propina»; al repartir, no se añade un cobro en efectivo que llega
a lo que falta pero no a lo añadido, ni uno que no pasa de lo añadido.
Un importe añadido sin decir qué es no cobra: «Di qué es el importe añadido a este cobro (una propina, por
ejemplo).». El tope del tique (3.000 €) y el del efectivo (1.000 €) miran el total de la venta, como
siempre: la propina no es precio.
Implicados: SALE-F03, TIP-F02, TIP-F03, TIP-F04, CASH_REGISTER-F18, INVOICE-F01

### SALE-F40 Ver los alérgenos de un plato al pedirlo
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. En **Vender**, toca un artículo con alérgenos declarados en Inventario. La línea entra como
   siempre y, debajo del nombre, dice «Alérgenos: Gluten, Leche», en el orden de la lista de los catorce. Un
   artículo sin alérgenos no lleva esa fila.
2. Si el artículo abre su hoja de suplementos, la hoja dice sus alérgenos debajo de su nombre, antes
   de añadirlo. En la hoja de un menú, cada elección dice los suyos junto a su nombre, y en la cuenta
   cada plato del menú lleva los de su producto.
3. Si el cliente pregunta, el camarero los lee en la línea; si el plato no le vale, quita la línea como cualquier
   otra antes de enviarla.
4. Envía a cocina y cobra como siempre: los alérgenos no cambian el precio ni el cobro.
Entra: de Inventario, los alérgenos de cada producto, con el catálogo del TPV (INVENTORY-F27), y de Suplementos, los
de cada opción elegida (MODIFIER-F07).
Sale: la línea con los alérgenos de su producto y los de sus suplementos (MODIFIER-F12) congelados al pedirla, como
sus suplementos: si Inventario o Suplementos los cambian después, la línea conserva los que tenía (avisa: cuenta
cambiada). Viajan a Cocina con la línea al enviar la ronda, donde se cruzan con la alergia del cliente (SALE-F41,
KITCHEN-F32). No salen en el tique, en la factura ni en la cuenta impresa para la mesa.
Si falla: sin Inventario activo no hay alérgenos, y el precio libre y los servicios no los llevan. Un artículo sin
alérgenos marcados no dice nada, porque el TPV no distingue «no lleva ninguno» de «no se han declarado»: por eso la
ficha de Inventario dice «Sin alérgenos declarados». Un suplemento suma sus alérgenos a los del plato: «+Queso» añade
Leche a la línea; uno que quita algo («Sin queso») no le quita ninguno, y si el cliente tiene una alergia, se marca en
la línea como alergia del cliente y Cocina la ve igual.
Si la hoja de un menú no puede leer los alérgenos de sus platos, lo dice y ofrece «Reintentar»: así un plato sin
fila no se toma por un plato sin alérgenos.
Implicados: INVENTORY-F27, INVENTORY-F35, SALE-F11, SALE-F12, SALE-F41, KITCHEN-F32, MODIFIER-F12

### SALE-F41 Marcar la alergia del cliente en una línea
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con Cocina activa, el cliente avisa de una alergia. En la línea de su plato, toca «Nota»: la hoja lleva arriba
   el bloque «Alergia del cliente», con los catorce alérgenos por su nombre y ninguno marcado, y debajo las notas
   rápidas y el cuadro de siempre.
2. Toca los alérgenos del cliente, uno o varios, y pulsa «Guardar». La línea dice, debajo del nombre, resaltado
   y antes de la nota, «Alergia: Gluten».
3. Si el plato lleva alguno de esos alérgenos, al guardar la línea lo dice resaltado: «El plato lleva
   Gluten». No impide pedirlo, porque la cocina puede prepararlo sin él: el camarero lo habla con el cliente y, si
   hace falta, quita la línea y pide otro plato.
4. En un menú, la alergia se marca en la línea del menú y vale para cada uno de sus platos; el aviso del paso 3
   nombra el plato que lleva el alérgeno («La hamburguesa lleva Gluten»).
5. Envía la ronda: la alergia va con cada plato a su estación, resaltada. Hasta enviarla,
   se cambia volviendo a la hoja; desmarcarlos todos la quita.
Entra: los catorce alérgenos; los alérgenos congelados de la línea (SALE-F40).
Sale: la línea con la alergia del cliente (avisa: cuenta cambiada); al enviar la ronda, va a Cocina con la línea
(avisa: comanda enviada) y queda congelada en el plato. No sale en el tique, en la factura, en la cuenta impresa
para la mesa ni en la ficha del cliente.
Si falla: si no se guarda, «No se ha podido guardar ese cambio de la línea. La línea vuelve a estar como estaba.»,
como la nota. Una línea ya enviada no tiene botón de nota: si el cliente avisa después, se dice a cocina de viva voz
o se anula el plato con su motivo y se pide otra vez con la alergia. Sin Cocina activa la hoja no lleva
el bloque, porque no hay comanda que lo lleve, y la nota sigue sirviendo. Un alérgeno que no es de la lista se
rechaza, también por el asistente o la API.
Por el asistente: «la hamburguesa de la mesa 4 es para un alérgico al gluten» marca la alergia en esa línea tras la
tarjeta de confirmación, que dice la cuenta, el plato y los alérgenos por su nombre. Si no se dice qué plato, pregunta
cuál; de un celíaco marca el gluten. No es un dato de salud de la ficha del cliente y no pide su permiso
(CUSTOMER-F32): lo marca aunque la frase hable de la clienta. Al pedir un plato para alguien que «tiene alergia» sin
decir a qué, pregunta qué alérgenos y los marca en la línea antes de mandarla a cocina; nunca la escribe en la nota.
Implicados: SALE-F13, SALE-F20, SALE-F40, INVENTORY-F35, KITCHEN-F32, CUSTOMER-F32

### SALE-F42 Elegir los suplementos de un plato del menú
Estado: hecho
Vertical: restaurante
Actor: empleado, responsable
Pantalla: Vender
Pasos:
1. Con Menús y combos y Suplementos activas, abre un menú en el TPV y elige un plato que tiene grupos de
   suplementos, suyos o de su categoría, los mismos que pregunta cuando se vende suelto (el entrecot con «Punto de la
   carne»): sus grupos se abren allí mismo, debajo del plato, con las reglas, los suplementos con su signo, los
   alérgenos y las opciones por defecto de la hoja de un artículo suelto. Un plato sin grupos se elige como siempre.
2. Elige las opciones. Quitar el plato, o cambiarlo por otro en un plato del menú de una sola elección, quita sus
   opciones. Una elección que se repite (dos cafés) lleva las mismas opciones cada vez.
3. Mientras un grupo obligatorio de un plato elegido no esté completo, el botón dice qué falta («Elige 1 en «Punto de
   la carne»») y tocarlo lleva la hoja hasta ese grupo y lo señala. Con todo completo, «Añadir · 16,50 €» suma al
   precio cerrado los suplementos del menú y los de las opciones elegidas.
4. Púlsalo: el menú entra en la cuenta con sus platos debajo y, junto a cada plato, sus opciones («Entrecot (Poco
   hecho, Queso)»).
5. Envía a cocina: cada plato lleva sus opciones debajo, en la pantalla y en el papel, como un plato suelto. Cobra
   como siempre: el tique nombra las opciones junto a su plato, bajo el menú, y el menú cobra lo
   que valía al pedirlo, opciones incluidas, aunque después cambien o se borren.
Entra: los grupos y las opciones del producto de cada plato elegido, de Suplementos (MODIFIER-F06). Suplementos
comprueba y valora las opciones de cada plato (MODIFIER-F07) y Menús las suma al importe del menú al añadir la línea
y otra vez al cobrar, con el importe pedido (COMBO-F08).
Sale: la línea del menú con las opciones de cada plato, su texto de cocina y sus alérgenos, congelados al pedirla
(avisa: cuenta cambiada). «En el local», el menú sigue en una línea al IVA del menú, con las opciones dentro (art.
91.Uno.2.2º LIVA), también una opción de otra categoría fiscal. «Para llevar», cada opción entra en el reparto del
menú (COMBO-F09): una sin categoría fiscal propia, o con la de su plato, va con él, y el peso del plato es su precio de
catálogo más el de esas opciones; una con otra categoría fiscal va a la suya de para llevar, pesa su precio de
catálogo y sale en línea propia con su tipo bajo su plato, como en un plato suelto (MODIFIER-F07). Si con las
opciones todo va a la misma categoría, el menú sigue en una línea. Las opciones no mueven stock (COMBO-F10).
Si falla: los motivos de Suplementos salen dentro de la hoja, bajo el plato al que se refieren («Elige al menos 1 en
«Punto de la carne».»…), y un menú con un grupo obligatorio sin elegir no entra en la cuenta, tampoco pedido por el
asistente, la API o el QR de la mesa (que lo rechaza al enviarlo), así que nunca llega a cocina sin el punto de la carne. Si no se pueden leer los grupos de un
plato, la hoja lo dice bajo ese plato con «Reintentar» y el menú no se puede añadir. Sin Suplementos activa, los
platos se eligen sin opciones, como hoy.
Implicados: SALE-F11, SALE-F12, SALE-F40, COMBO-F07, COMBO-F08, COMBO-F09, COMBO-F10, COMBO-F11, MODIFIER-F06,
MODIFIER-F07, MODIFIER-F08, ONLINE_ORDER-F04

### SALE-F43 Leer lo vendido línea a línea
Estado: hecho
Vertical: común
Actor: empleado (las líneas de sus ventas), responsable (las de todas)
Pantalla: ninguna (la leen Informes, el asistente y la API)
Pasos:
1. Informes, para contestar «¿qué productos se venden más y cuáles menos?» (REPORTS-F01), o una integración por la
   API piden las líneas de las ventas con los mismos filtros que la lista de ventas: estado, pago, cliente, profesional,
   días del negocio (incluidos) y total de la venta. La búsqueda encuentra líneas, no ventas: por lo vendido (el nombre
   que imprime el tique), solo las líneas de ese producto o servicio, para contestar «¿cuántos cafés he vendido?»; por
   el número de la venta o por su cliente, todas las líneas de esa venta. La búsqueda de la lista de ventas llega aparte,
   como búsqueda de las ventas: un cuaderno abierto con **Analizar** desde Ventas buscando «Ana» lee las líneas de las
   ventas que enseñaba la lista, nunca un «Banana split» vendido a otro, y la búsqueda de las líneas busca lo vendido
   dentro de ellas. El asistente las lee para decir cuándo y en qué venta se vendió algo; qué se vende más se pregunta
   en el cuaderno de Informes, que calcula sobre todas las líneas y no sobre una página.
2. Cada línea dice su venta (número, día del negocio, hora del cobro y estado), lo vendido (el producto, el nombre con
   que lo imprime el tique y la categoría del producto; un servicio o un precio libre no tiene producto), la cantidad,
   el precio por unidad, el descuento de la línea en %, el total de la línea, lo que cuenta como vendido y quién
   atendió la venta. Lo vendido de una línea es lo que cuentan las cifras de Ventas: su total menos su parte de lo que
   devolvieron las devoluciones de su venta, también en parte, repartido como en lo vendido por profesional
   (SALE-F31), y nada si la venta se anuló; las líneas de todas las ventas suman lo vendido de Ventas. Lo mismo con la
   cantidad: lo vendido de una línea en unidades, o en kilos si se vende al peso, es su cantidad menos la que volvió con
   las devoluciones de su venta, y nada si la venta se anuló; un dinero devuelto sin líneas no devuelve ninguna unidad.
3. Llegan de 100 en 100 como mucho, ordenadas por la hora del cobro o por el número de su venta y, dentro de cada venta,
   por el orden del tique, en un sentido o en el contrario; sin decir nada, la venta más nueva primero.
Entra: nada de otras apps.
Sale: nada guardado. Cada persona recibe las líneas de las ventas que ve en la lista de ventas (SALE-F28): quien no ve
las ventas de todos, solo las de las suyas.
Si falla: sin el permiso de ver ventas, no se lee nada; un filtro que no se puede leer se rechaza en su campo, como en
la lista de ventas.
Implicados: SALE-F28, REPORTS-F01

### SALE-F44 Compartir el tique
Estado: hecho
Vertical: común
Actor: empleado (de sus ventas), responsable (de todas)
Pantalla: Documento de venta
Pasos:
1. Con «Compartir el tique» encendido en **Ajustes**, la ventana del tique (la que se abre sola tras cobrar y la que
   abre una venta en **Ventas**) lleva junto a la impresora un botón de solo icono, «Compartir»; apagado, el botón no
   sale. En un dispositivo que deja el tique a la caja principal, el botón sigue ahí, sobre su aviso.
2. Al pulsarlo, el botón espera mientras se hace el PDF y el tique en PDF se abre en el menú de compartir del
   dispositivo (WhatsApp, correo…), con el nombre de su número. Donde el navegador no comparte archivos o no abre ese
   menú, se descarga. En la app de ERPlora para Android y Windows se abre el menú de compartir del sistema, el mismo
   que el de cualquier otra app; con una versión de la app anterior a ese menú, o en un sistema que no lo tiene, se
   guarda en Descargas y sale «Guardado en» con su ruta.
3. El PDF es el papel de la impresora de tiques, con los mismos datos y en el mismo orden: el QR fiscal arriba («QR
   tributario:» y «VERI*FACTU»), el negocio, el número, la fecha, quien cobró, las líneas, los impuestos, el total, el
   pago y el pie; en una factura, el cliente con su NIF y su domicilio y la tabla de tipos. Va en una tira de 80 mm
   cortada bajo su última línea. En lugar del segundo QR, «Pide tu factura completa:» con la dirección como enlace y el
   código del tique debajo. Sale con «DUPLICADO» salvo el primer papel justo tras cobrar, como al imprimir.
4. Cerrar el menú de compartir sin elegir nada no es un error y no avisa de nada.
Entra: el tique en PDF.
Sale: nada guardado.
Si falla: «No se ha podido compartir el tique: » y el motivo. El PDF no se hace con su documento fiscal pendiente («Su
documento fiscal sigue pendiente: abre la venta para emitirlo.») ni sin poder leer su registro de VeriFactu («No se pudo
leer su registro de VeriFactu, y su papel nunca se imprime sin su QR.»); si el servidor no puede hacerlo, «El PDF no se
puede hacer ahora mismo. Inténtalo más tarde.». Dentro de la app, si el menú de compartir del sistema no se abre, «No
se ha podido compartir el tique: el menú de compartir del dispositivo no se abrió». Si la descarga de respaldo falla, el
mismo aviso con su motivo y, dentro de la app, el aviso de la app que dice por qué no lo guardó. El botón se puede volver
a pulsar.
Por el asistente: «dame en PDF el tique de la venta 20261014-0007» deja el PDF en el chat para descargarlo.
Implicados: SALE-F29, SALE-F34, BASE-F112, HUB_APP-F38 (ERPlora/app)

### SALE-F45 Enviar el tique por correo
Estado: hecho
Vertical: común
Actor: empleado (de sus ventas), responsable (de todas)
Pantalla: Documento de venta
Pasos:
1. Con «Enviar el tique por correo» encendido en **Ajustes**, la ventana del tique (la que se abre sola tras cobrar y
   la que abre una venta en **Ventas**) lleva junto a la impresora, en la misma fila, un botón de solo icono, «Enviar
   el tique por correo»; apagado, el botón no sale.
2. Al pulsarlo se abre la ventana «Enviar el tique por correo» con el desplegable «Enviar a»: las personas del negocio
   con correo («Nombre · correo»), quien cobra la primera y ya elegida (quien no ve los datos de contacto del equipo solo
   se ve a sí mismo). Esa persona lo recibe y se lo reenvía al cliente: desde la dirección de ERPlora el tique nunca sale
   a una dirección escrita a mano, para que nadie pueda mandar correo en nombre de ERPlora a desconocidos; para dárselo
   al cliente desde el propio móvil está «Compartir el tique». Mientras busca a la gente del negocio dice «Buscando a la
   gente del negocio…», y la persona elegida no la pisa la lista que llega después.
3. Si quien envía tiene acceso a alguna cuenta conectada de la Bandeja de correo, la ventana ofrece además **Enviar
   desde**: ERPlora en nombre del negocio, ya elegido, o una de esas cuentas. Elegida una cuenta, «Enviar a» pasa a ser
   «Correo del cliente», con el correo de la ficha del cliente de la venta, que se puede cambiar, y la ayuda dice «El
   tique va adjunto en PDF. Las respuestas llegan a citas@bar.example.»; sin correo en la ficha, «Enviar» espera
   («Escribe el correo al que enviarlo.»). Al volver a abrir la ventana, sale otra vez desde ERPlora.
4. Pulsa **Enviar**: la ventana dice «Enviando el tique a pablo@bar.example…» y, cuando el servidor de correo lo
   recibe, «Tique enviado a pablo@bar.example.», con un solo botón, «Cerrar». Desde ERPlora, el correo sale de
   noreply@erplora.com, con las respuestas al correo del propietario del negocio; desde una cuenta, sale de ella, con la
   identidad del negocio, la respuesta del cliente cae en su conversación de la bandeja y no gasta los correos de la hora
   de ERPlora. En los dos casos va en el idioma del negocio: el asunto «Tique 2026-T-000123 de Bar Ana», la fecha y el
   total, y el tique en PDF adjunto, el mismo que se comparte. Tras cobrar va como original; desde **Ventas**, con
   «DUPLICADO», como al reimprimirlo.
5. Si no se envió, la ventana dice por qué y **Enviar** lo manda otra vez, como un correo nuevo. Pulsar otra vez tras
   un corte de la red no lo manda dos veces.
Entra: el tique en PDF y la persona del negocio a la que va, con el correo del propietario del negocio, adonde van las
respuestas; o, desde una cuenta de la Bandeja, la cuenta elegida y el correo del cliente.
Sale: el envío, apuntado con cómo acabó y sin cambiar nada de la venta. Un envío que se quedó a medias (el proceso se
paró) lo retoma el servidor a los pocos minutos; uno que se paró mientras se enviaba acaba como no confirmado, nunca
se manda dos veces solo. Si se borran los datos personales de la ficha del cliente, sus envíos pierden la dirección.
Si falla: una dirección que no es de nadie del negocio (por la API) no se envía y lo dice bajo su campo: «Desde la
dirección de ERPlora el correo solo va a alguien del negocio, que lo reenvía.»; si nadie del negocio tiene correo, el
desplegable lo dice («Nadie del negocio tiene un correo al que enviarlo.») y «Enviar» espera («Elige a quién
enviarlo.»). El motivo encima del campo, sin apuntar nada: con los 50 correos de la hora gastados, «Este negocio ya ha
enviado todos los tiques que puede enviar por correo en una hora. Inténtalo más tarde.»; en una demo, «Una demo no
envía correos.»; sin correo del propietario, «La cuenta del propietario no tiene un correo para recibir las respuestas
del cliente. Añade uno en erplora.com para enviar los tiques.»; con su documento fiscal pendiente, «Su documento fiscal
sigue pendiente: abre la venta para emitirlo.»; sin red, «No se ha podido enviar el tique. Inténtalo de nuevo.». Si el
correo no sale, la ventana lo dice: «El tique no se ha enviado:» y el motivo (la dirección no acepta el correo, el
servidor de correo no responde, esa dirección ya no es de nadie del negocio, el PDF no se pudo hacer, el registro de
VeriFactu no se puede leer o no se pudo confirmar el envío). Si no se puede leer a la gente del negocio, el campo dice
«No se pudo leer la gente del negocio. Inténtalo de nuevo en un momento.» y no deja enviar. Desde una cuenta: una a la
que quien envía ya no tiene acceso, «No puedes enviar desde esa dirección.» bajo «Enviar desde»; si la cuenta pide
revisar la contraseña, o volver a iniciar sesión con Microsoft si es de Microsoft, se dice y no sale nada; si su
servidor lo rechaza o no contesta, el tique queda como no enviado con su motivo, como cualquier envío.
Por el asistente: «envía a Pablo por correo el tique de la venta 20261014-0007»; su tarjeta dice a qué dirección va, el
tique o la factura por su número, su cliente y su total, y pide escribir «CONFIRMAR», porque lo que sale no se puede
recoger. Lo que no se podría enviar no saca tarjeta: el asistente dice por qué.
Implicados: SALE-F29, SALE-F34, CUSTOMER-F16, EMAIL_INBOX-F20

## Qué comparten los verticales

| Pieza compartida | Flujos que la usan |
|---|---|
| El cobro: mismo precio del servidor, mismo IVA, mismos rechazos y el mismo aviso de venta cobrada que escuchan Inventario y Clientes | F01–F06, F22, F26 |
| La cuenta abierta y sus líneas: el precio se congela al añadir la línea; aparcar, recuperar y cita son la misma cuenta | F09–F18, F22–F24, F26 |
| La hoja **Cobro**: medios, teclado, tique o factura, datos del cliente y los pasos de otras apps | F01–F05, F22, F39 |
| La marca de líneas: sirve para cobrar una parte y para dividir la cuenta | F22, F23 |
| El chip «Atiende» y el sello de la línea | F16, F20, F26 |
| La anulación de una venta: un solo aviso, y cada app que reacciona decide su efecto | F30 |
| Los ajustes del TPV: los mismos para los dos negocios | F34 y todos los de cobro |

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (con la sesión de la propia persona) y la API, con
las mismas reglas y los mismos permisos. Pensado para pedirlo con palabras: un producto se
nombra por su id, su SKU o su nombre; un cliente por su id o su nombre y, quien ve el contacto de los
clientes, también por su teléfono o su email (a quien no lo ve, esas palabras solo le casan con un
nombre: 404 `customer.customer_unavailable`, BASE-F119); una venta por su id o su número; una sección
o una nota rápida por su id o su nombre; un medio de pago por su id, su nombre o su tipo («efectivo»,
«tarjeta»). Si un nombre casa con varios, se rechaza diciendo cuáles (409 `*_ambiguous`).

Por el asistente, lo dicho con palabras se busca como lo buscará la acción y la tarjeta enseña lo que encuentra,
entero: «Sección: Bollería» cuando se dijo «boll», «Servicio: Corte de pelo» cuando se dijo «corte», «Cliente: Luis
Gómez» cuando se dijo «Luis», el menú, la nota rápida y el medio de pago por su nombre, y la venta por su número. Al
cambiar o borrar una sección o una nota rápida, al añadir a una cuenta una línea a precio libre, un servicio o un menú,
al cobrar para un cliente dicho y al reimprimir, anular, devolver o emitir los documentos de una venta, unas palabras que valen para varios o para ninguno no sacan tarjeta: el
asistente oye cuáles encajan, o que no existe, y pregunta cuál. El «sí» vale solo para lo que enseñó la tarjeta: si
antes de confirmar otro encaja mejor con lo dicho, no se toca nada y sale la tarjeta nueva. Dentro de las líneas de
una cuenta nueva o de un cobro, una línea cuyas palabras valen para varios o para ninguno se dice con esas palabras,
y la acción la rechaza al confirmar.

Lo que lee o toca una venta ya cobrada (la lista, la venta, su documento y su papel, «Emitir ahora», anular y
devolver) solo alcanza las ventas que la persona ve: sin «Ver todas las ventas», las que cobró y las que se le
atribuyeron. Una que no ve no existe para ella (404 `sale.sale_not_found`).

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las ventas, con búsqueda por número o cliente, filtros (estado, pago, cliente, profesional, días, total), orden y páginas (hasta 100); cada una dice si tiene algún documento fiscal pendiente y lo que cuenta como vendido, como las cifras (`revenue`: su total menos lo devuelto, 0 si se anuló), con su base imponible y su IVA (`revenue_base` y `revenue_tax`: los suyos menos lo que quitaron las rectificativas de sus devoluciones, 0 si se anuló) | ver ventas | F28, F29 | `sale.sale.list` |
| Las líneas de las ventas, una por fila: su venta (número, día, hora y estado), lo vendido (producto, nombre y categoría), la cantidad, el precio, el descuento, el total, lo que cuenta como vendido, como las cifras (`revenue`: su total menos su parte de lo devuelto, 0 si se anuló), y en cantidad (`sold_quantity`: su cantidad menos la devuelta, 0 si se anuló), y quién atendió la venta; con los filtros de la lista de ventas, una búsqueda también por lo vendido, orden y páginas (hasta 100) | ver ventas | F43 | `sale.sale_line.list` |
| Una venta entera: cabecera, cliente con su NIF y domicilio (en una factura), líneas, cobros, desglose de IVA y lo devuelto | ver ventas | F29 | `sale.sale.get` |
| El negocio tal como lo nombra el papel: nombre, NIF y líneas (domicilio y cabecera del recibo); de una venta, los de su documento fiscal | ver ventas | F21, F29 | `sale.letterhead.get` |
| El tique o la factura de una venta en PDF: el papel de la impresora de tiques, con su QR fiscal, en una tira de 80 mm; con su documento fiscal pendiente o su registro de VeriFactu que no se lee, no se hace y dice por qué; lo piden la ventana del tique y el asistente, que lo deja en el chat para descargarlo | ver ventas | F29, F44, F45 | `sale.sale.pdf` |
| Los correos del tique de una venta, el último primero: a quién (solo para quien ve el contacto de los clientes), cuándo, si salió y, si no, por qué; y el correo de la ficha de su cliente, el que se propone | ver ventas | F45 | `sale.email.list` |
| Lo que saldría con el correo de un tique (el documento por su número, su cliente y su total), o por qué no puede salir: lo que enseña y comprueba la tarjeta del asistente; no es herramienta del asistente ni tiene ruta en la API | ver ventas | F45 | `sale.email.check` |
| La venta grabada con una clave de intento de cobro | ver ventas | F06 | `sale.sale.by_idempotency_key` |
| Las cifras de un periodo de días del negocio, con el impuesto con que se declararon sus ventas (vacío si mezclan impuestos) | ver ventas | F28 | `sale.sale.stats` |
| Lo vendido hoy y los tiques de hoy | ver ventas | F28 | `sale.sale.today` |
| Lo vendido cada uno de los últimos 7 días | ver ventas | F28 | `sale.sale.last_7_days` |
| Lo vendido por cada profesional en un periodo: bruto, base, impuesto, lo devuelto de sus líneas, lo que queda, lo que pagó bonos que vendió, lo que valen las sesiones de bono que hizo y su producción (sobre la que va la comisión) | ver ventas | F16, F28 | `sale.sale.by_staff` |
| Lo que cobraría una cuenta, o unas líneas, sin cobrar nada (total, base, IVA, descuentos, desglose y líneas) | ver ventas | F01, F21, F22 | `sale.checkout.preview` |
| Los pasos que añaden al cobro las apps encendidas, los que ve quien cobra y en su orden: de qué app es cada uno y qué parte suya lo pinta; sin ninguno, el cobro no acepta nada añadido | cobrar | F39 | `sale.checkout.steps` |
| Las cuentas abiertas (o de otro estado), con búsqueda por título y páginas | ver ventas | F17 | `sale.order.list` |
| Una cuenta con sus líneas sin cobrar y su origen (el TPV, una venta de mostrador o un pedido online) | ver ventas | F17, F19, F40 | `sale.order.get` |
| Los medios de pago activos que ofrece el TPV, con los que permite hoy el negocio | ver medios de pago | F02, F03 | `sale.payment_method.list` |
| Los medios por los que se filtran las ventas: todos los activos, también los que el TPV no ofrece; solo para el filtro de **Ventas** | ver medios de pago | F28 | `sale.sale.payment_methods` |
| Los ajustes del TPV (para editarlos) | ajustes | F34 | `sale.settings.get` |
| Los ajustes que el TPV necesita para vender | ver ventas | F01–F05 | `sale.pos_settings.get` |
| Las secciones, en su orden, con su IVA de hoy | ver ventas | F09, F35 | `sale.department.list` |
| Una sección, por su id o su nombre | ver ventas | F35 | `sale.department.get` |
| Las notas rápidas, en su orden | ver ventas | F13, F36 | `sale.quick_note.list` |
| Una nota rápida, por su id o su texto | ver ventas | F36 | `sale.quick_note.get` |
| El día del negocio de hoy | ver ventas | F28 | `sale.business_day.get` |
| Por cada cobro de una venta, lo devuelto y lo que queda, y por cada línea lo que ya volvió | ver ventas | F31 | `sale.refund.options` |
| Las devoluciones de una venta, con el estado y el número de su rectificativa | ver ventas | F31 | `sale.refund.list` |
| La devolución grabada con una clave | ver ventas | F31 | `sale.refund.by_idempotency_key` |
| El producto de una línea nueva tal como lo encuentra la acción que la añade, para comprobarlo antes de la tarjeta del asistente; unas palabras que no son ningún producto, o que valen para varios, no sacan tarjeta | montar la cuenta | F20 | `sale.order_line.check` |
| La sección dicha al cambiarla o borrarla: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | ver ventas | F35 | `sale.department.find` |
| La nota rápida dicha al cambiarla o borrarla, igual | ver ventas | F36 | `sale.quick_note.find` |
| La sección de una línea a precio libre, igual; ninguna si la línea va a una categoría de IVA | ver ventas | F09 | `sale.order_line.department` |
| El servicio de una línea, entre los que se ofrecen, igual | ver ventas | F38 | `sale.order_line.service` |
| El menú de una línea, como lo busca Menús y combos, igual | montar la cuenta, cobrar o descuento sin tope | F12 | `sale.order_line.menu` |
| Un plato elegido de un menú, dicho por su producto, dentro del menú de su línea y como lo busca Menús y combos al cobrarlo: lo que lee la tarjeta del asistente para nombrarlo | montar la cuenta, cobrar o descuento sin tope | F12 | `sale.order_line.dish` |
| El medio de pago de un cobro, por su nombre o su tipo, igual | ver ventas | F01, F02, F03 | `sale.payment_method.find` |
| El cliente de un cobro, por su nombre, su teléfono o su email, como lo busca Clientes, igual; ninguno si no se dice (la cuenta se cobra con el suyo); para decir uno hace falta además poder cobrar, en caja o con un descuento sobre el límite | ver ventas | F04, F05 | `sale.sale.customer` |
| El nombre de un registro que una escritura de Ventas toca, por su id, y el de una devolución, por su venta («Devolución de la venta 20261014-0007»), con el que Servicios nombra la que devuelve sesiones (SERVICE-F26); una cuenta ya cobrada, por su título y el número de su venta («Mesa 4 · 20261014-0007»; sin título, solo el número), y la categoría de Inventario de una línea vendida, con la que Informes agrupa las líneas por el nombre de su categoría (REPORTS-F01): solo para la tarjeta del asistente y los datos de un informe; lo que no existe o quien pregunta no puede leer no se nombra | ver ventas | F20, F32, F35 | `sale.record.get` |
| El nombre de varias cuentas a la vez, por sus ids (hasta 100), como las nombra `sale.record.get`, en las mismas consultas para una que para cien y con una sola pregunta a Mesas: con él Clientes nombra la página de pedidos enlazados de una ficha (CUSTOMER-F19); una cuenta que Ventas no tiene no sale | ver ventas | F20 | `sale.order.names` |
| La venta cuyo tique lleva un código, tecleado como lo escribe el cliente, y si el código ha caducado: con ella abre la página pública de Facturación la factura completa (INVOICE-F04); un código que no abre nada no da ninguna | solo el sistema | F29 | `sale.receipt_code.resolve` |
| Una devolución por su id, con la venta que devuelve, lo devuelto y el número de su rectificativa: con ella nombra Facturación la devolución que rectifica (INVOICE-F09, INVOICE-F10); no bloquea nada, y una que no existe no se encuentra | solo el sistema | F31 | `sale.refund.get` |

Las ventas, las cifras, las cuentas, la previsión del cobro, los medios de pago, los ajustes, las
secciones, las notas rápidas y lo devolvible se pueden seguir en vivo.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Cobra una cuenta (entera o unas líneas) o unas líneas sueltas, con uno o varios medios; gasta las sesiones de sus líneas pagadas con bono; pide a Facturación su tique o su factura en el mismo cobro; en efectivo, solo con la caja abierta | cobrar | F01–F06, F08, F22, F26, F27 | `sale.sale.complete` |
| El mismo cobro, con un descuento por encima del máximo | descuento sin tope | F14 | `sale.sale.complete_over_limit` |
| Anula una venta cobrada con motivo (y devuelve sus sesiones de bono); con su rectificativa en la misma anulación (y antes su tique, si estaba pendiente) | anular | F30, F32 | `sale.sale.void` |
| Emite ahora los documentos fiscales de una venta que esperan («Emitir ahora»): su tique o factura y las rectificativas de su anulación y de sus devoluciones | cobrar (y el permiso de Facturación de cada documento) | F29 | `sale.sale.issue_documents` |
| Da a Facturación, al emitir el tique o la factura de una venta o la rectificativa de su anulación, la venta tal como se cobró (y, si está anulada, cuándo y por qué) y lo que valía cada línea a su precio antes de descuentos (una invitación o una línea pagada con bono, nada). No cambia nada, pero deja la venta bloqueada hasta que acaba la emisión, como la bloquean su anulación y su devolución | solo el sistema | INVOICE-F01, INVOICE-F02, INVOICE-F06, INVOICE-F07 | `sale.sale.invoice_source` |
| Da a Facturación, al emitir la rectificativa de una devolución, la devolución con lo que vuelve (cada línea de la venta tal como se cobró) y lo que la venta llevaba devuelto hasta ella. No cambia nada, pero deja la venta bloqueada hasta que acaba la emisión, como la bloquea la propia devolución | solo el sistema | INVOICE-F06, INVOICE-F09, INVOICE-F10 | `sale.refund.invoice_source` |
| Vuelve a imprimir el tique o la factura de una venta, con «DUPLICADO», por la impresora de tiques; si ninguna lo recibe (o su documento fiscal está pendiente, o no se puede leer su QR), falla y dice por qué, y la pantalla lo imprime en el dispositivo | ver ventas | F29 | `sale.sale.print` |
| Envía por correo el tique o la factura de una venta, en PDF, como original o con «DUPLICADO», a una dirección: lo apunta y lo manda tras guardarlo, con las respuestas al correo del propietario del negocio; hasta 50 por hora por negocio; nunca en una demo ni sin el correo del propietario ni con su documento fiscal pendiente; repetido con la misma clave, no lo manda dos veces | ver ventas | F45 | `sale.email.send` |
| Devuelve dinero de una venta por cobro, y las líneas que vuelven (las pagadas con bono devuelven su sesión); con su rectificativa en la misma devolución | devolver | F31, F32 | `sale.sale.refund` |
| Abre una cuenta, con o sin líneas (artículos, servicios —a su precio reservado o al de la profesional— o precio libre) y con su origen (el TPV, o un pedido online que la abre); la de una cita que ya tiene una abierta devuelve esa (`already`) | montar la cuenta | F01, F17, F19, F26, F38 | `sale.order.open` |
| Añade un artículo del catálogo a una cuenta | montar la cuenta | F01, F10, F11, F40 | `sale.order.add_line` |
| Añade un servicio de Servicios a una cuenta | montar la cuenta | F38 | `sale.order.add_service_line` |
| Añade un menú de Menús y combos a una cuenta, con lo elegido en cada plato; Menús comprueba la elección y pone el precio | montar la cuenta | F12, F40, F42 | `sale.order.add_combo_line` |
| Paga una línea de servicio con un bono de la clienta (reserva la sesión) | montar la cuenta y gastar sesiones | F27 | `sale.order.apply_voucher` |
| Deshace el bono de una línea (suelta la sesión) | montar la cuenta y gastar sesiones | F27 | `sale.order.remove_voucher` |
| Añade una línea a precio libre; la que se marca como servicio, como el envío de un encargo a domicilio, se cobra igual pero no va a cocina | precio libre | F09 | `sale.order.add_open_line` |
| Cambia la cantidad, la invitación o la nota de una línea | montar la cuenta | F01, F10, F13, F15 | `sale.order.update_line` |
| Cambia de quién es una línea | montar la cuenta | F16 | `sale.order.set_line_staff` |
| Dice quién atiende una cuenta abierta (o «yo»): la comanda lleva su nombre y la venta es suya | montar la cuenta | F16 | `sale.order.set_staff` |
| Marca o quita la alergia del cliente en una línea sin enviar | montar la cuenta | F41 | `sale.order.set_line_allergy` |
| Separa una línea de N unidades en N líneas | montar la cuenta | F27 | `sale.order.split_line` |
| Quita una línea sin enviar | montar la cuenta | F01 | `sale.order.remove_line` |
| Anula una línea ya enviada a cocina, con motivo | anular | F20, KITCHEN-F29 | `sale.order.void_line` |
| Envía a cocina las líneas pendientes | montar la cuenta | F20 | `sale.order.fire` |
| Divide una cuenta | montar la cuenta | F23 | `sale.order.split` |
| Junta dos cuentas | montar la cuenta | F24 | `sale.order.merge` |
| Anula una cuenta abierta (una vacía, sin líneas vivas ni cobros, con solo montar la cuenta) | anular; vacía: montar la cuenta | F18, TABLE-F20 | `sale.order.void` |
| La misma anulación de una cuenta con algo pedido o cobrado, la que un responsable aprueba con su PIN | anular | F18, TABLE-F20 | `sale.order.void_ordered` |
| Pone el descuento de la cuenta (y su versión por encima del máximo) | montar la cuenta / descuento sin tope | F14 | `sale.order.set_discount`, `sale.order.set_discount_over_limit` |
| Pone el descuento de una línea (y su versión por encima del máximo) | montar la cuenta / descuento sin tope | F14 | `sale.order.set_line_discount`, `sale.order.set_line_discount_over_limit` |
| Pone el título de una cuenta (aparcar) | montar la cuenta | F17 | `sale.order.set_label` |
| Enlaza una cuenta a su cita | montar la cuenta | F26 | `sale.order.set_appointment` |
| Imprime la cuenta de una mesa (no es factura: sin número ni cobro) por la impresora de tiques; si ninguna la recibe, falla y dice por qué, y la pantalla la imprime en el dispositivo; la mesa queda «Cuenta pedida» hasta cobrarla entera | ver ventas | F21 | `sale.order.print_bill` |
| Apunta que el dispositivo imprimió la cuenta de una mesa porque ninguna impresora de tiques la recibió: la mesa queda «Cuenta pedida»; solo la pantalla (el asistente no imprime en el dispositivo) | ver ventas | F21 | `sale.order.note_bill` |
| Apunta en una cuenta abierta que Clientes le cambió el cliente: cuenta como un cambio más de la cuenta; una ya cobrada no cambia | solo Clientes, al enlazar o soltar el cliente | F01, CUSTOMER-F19 | `sale.order.note_customer` |
| Crea un medio de pago | crear medios de pago | F37 | `sale.payment_method.create` |
| Da el medio «Pago online», y lo crea la primera vez: tipo otro, activo y sin ofrecer en el TPV; dos llamadas a la vez dan el mismo | solo la app que cobra por internet | F02, F37, REDSYS-F05 | `sale.payment_method.ensure_online` |
| Guarda los ajustes del TPV | ajustes | F34 | `sale.settings.update` |
| Crea, cambia y elimina secciones | ajustes | F35 | `sale.department.create`, `.update`, `.delete` |
| Crea, cambia y elimina notas rápidas | ajustes | F36 | `sale.quick_note.create`, `.update`, `.delete` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Venta cobrada | Cobrar | La venta, su número, cuenta, documento, importes en céntimos, moneda, momento, cliente y su copia fiscal, quién atendió, cita, cobros (cada uno con lo que otra app le añadió aparte, y su nombre) y líneas (producto o servicio, cantidad, si es servicio, si la pagó un bono, importes) | `sale.sale.completed` |
| Venta nacida de una cita | Cobrar algo de una cita, un aviso por cita | La venta, la cita, quién atendió y el total | `sale.sale.created_from_appointment` |
| Venta anulada | Anular | La venta, su número, motivo, quién (por su nombre) y cuándo, total, cliente, cuenta, las citas que cobró y documento | `sale.sale.voided` |
| Venta devuelta | Devolver | La venta, la devolución, el importe, el motivo, quién (por su nombre) y cuándo, si queda devuelta del todo, los cobros y las líneas devueltas | `sale.sale.refunded` |
| Ventas re-apuntadas | Unir fichas | La ficha que queda y la absorbida | `sale.sale.reassigned` |
| Una línea pagó un bono, o ya no | Servicios concede o anula un bono diciendo su venta | La venta y la línea | `sale.sale.voucher_line_changed` |
| Una sesión de bono hecha fuera del cobro | Servicios gasta una sesión diciendo quién la hizo | La sesión y la profesional | `sale.voucher_session.recorded` |
| Venta con su documento | Un documento que no se pudo emitir en el cobro, la anulación o la devolución se emite después (reintento del cobro, «Emitir ahora» o la reacción de Facturación) | La venta, el documento, su número, la devolución (`refund_id`) o si es el de la anulación (`void`); uno por documento | `sale.sale.invoiced` |
| Cuenta abierta | Abrir o dividir | La cuenta | `sale.order.opened` |
| Cuenta cambiada | Cualquier cambio de líneas, descuentos, título o cliente, y su primera precuenta impresa | La cuenta | `sale.order.changed` |
| Comanda enviada | Enviar a cocina | La cuenta, su título, el nombre dicho para esa ronda si se dio uno, el canal, la ronda, quién atiende y las líneas con sus notas, los alérgenos de su producto y de sus suplementos (en un menú, los de cada plato) y la alergia del cliente | `sale.order.fired` |
| Cuenta cerrada | Cobrar lo último de una cuenta o, en la de una cita con una parte cobrada, quitar lo que faltaba | La cuenta y las citas que tenían algo en ella | `sale.order.completed` |
| Cuenta anulada | Anular una cuenta abierta | La cuenta | `sale.order.voided` |
| Cuentas juntadas | Juntar | La absorbida y la que queda | `sale.order.merged` |
| Cuenta con título nuevo | Cambiar el título de una cuenta abierta, también al pasarla a otra mesa, volver a sentarla o quitarle la mesa | La cuenta | `sale.order.relabeled` |
| Línea quitada | Quitar o anular una línea | La cuenta y la línea | `sale.order.line_removed` |
| Línea anulada | Anular una línea enviada | La cuenta, la línea y el motivo | `sale.order.line_voided` |
| Medio de pago, ajustes, sección, nota rápida | Crearlos o cambiarlos | Cuál | `sale.payment_method.created`, `sale.settings.updated`, `sale.department.*`, `sale.quick_note.*` |
| Correo del tique pedido, enviado o no enviado | Enviar el tique por correo, y cuando acaba | El correo, la venta y su número (nunca la dirección) | `sale.email.requested`, `sale.email.sent`, `sale.email.failed` |

### A qué reacciona

| Aviso | De | Qué hace | Servicio |
|---|---|---|---|
| Fichas unidas (`customer.customer.merged`) | Clientes | Pasa las ventas de la ficha absorbida a la que queda (F33) | `sale.customer.reassign` |
| Documento emitido (`invoice.invoice.issued`) | Facturación | Enlaza por su origen (`source = {type, sale_id, refund_id, void}`) un documento que quedó pendiente: la rectificativa de una devolución vuelve a esa devolución, la de una anulación a la venta, el tique o la factura del cobro a la venta; lo demás (factura manual, F3 que sustituye, rectificativa de una factura) es de Facturación (F29) | `sale.sale.record_invoice` |
| Datos personales borrados (`customer.customer.erased`) | Clientes | Quita la dirección de los correos con que se enviaron los tiques de sus ventas (F45); el resto del registro se queda | `sale.email.forget_customer` |

### Lo que necesita de otras apps

- **Impuestos** (requisito): la regla y el cálculo del IVA de cada línea al cobrar.
- **Clientes** (requisito): la ficha del cliente de la venta y su búsqueda por nombre o, para quien ve el
  contacto de los clientes, por teléfono o email; el enlace de la cuenta con su cliente lo guarda Clientes
  (`customer.order.link`), que avisa a Ventas de cada cambio (`sale.order.note_customer`).
- **Inventario** (opcional): el catálogo de venta, el precio, la unidad y la categoría fiscal de cada
  artículo, leídos con sus propias consultas al añadir la línea.
- **Personal** (opcional): el equipo para el chip «Atiende», la ficha de quien tiene la sesión
  (`staff.member.current`, sin permiso de Personal), a la que el cobro atribuye «Yo», y el nombre de la
  persona de una línea que no se eligió en esa pantalla (`staff.member.detail`).
- **Servicios** (opcional): sus servicios en oferta (`service.service.list_for_sale`, y
  `service.service.get` al añadir la línea y mientras dura el aviso de uno rechazado), los bonos de la
  clienta para un servicio
  (`service.grant.tender_options`) y las sesiones de bono: las reserva, las suelta, las gasta y las
  devuelve llamando a sus operaciones por nombre (`service.session.hold`, `.release`, `.settle`,
  `.return`), con la sesión de quien vende y en la misma transacción; el precio propio de una
  profesional (`service.assignment.list`).
- **Facturación** (requisito): el tique (F2) o la factura (F1) de cada cobro, la rectificativa de cada
  anulación (R5) y de cada devolución (R1/R5), emitidos por sus operaciones por nombre
  (`invoice.invoice.create_from_sale`, `.rectify_from_void`, `.rectify_from_refund`) con la sesión de
  quien cobra y en la misma transacción.
- **Caja** (opcional): si se puede cobrar en efectivo ahora (`cash_register.session.current`), solo
  cuando el cobro lleva efectivo.
- **Mesas** (opcional): «Elegir mesa» del TPV (F19) habla con Mesas solo por el nombre de sus
  operaciones, desde la pantalla y con la sesión de quien atiende: `table.table.list` y
  `table.floor.status` (las mesas), `table.session.by_order` (la mesa de la cuenta), `table.session.open`
  con la cuenta en pantalla, `.restore` y `.park`. Sin Mesas activa no hay botón. La tarjeta del asistente
  dice la cuenta de una mesa por su mesa con `table.session.by_order`, como quien pregunta; sin Mesas, o sin
  permiso de ver sus cuentas, por su título.
- **Citas** (opcional): la cita de una cuenta y lo que reservó, para cobrar su precio reservado
  (`appointment.appointment.get`).

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Inventario | Los artículos que se tocan o se buscan, con lo agotado, los que no tienen IVA y sus alérgenos | F07, F40 | `inventory.product.list` |
| Inventario | Los alérgenos de los platos de un menú | F40 | `inventory.product.get` |
| Suplementos | Los grupos y las opciones de un artículo, o de un plato de un menú | F11, F42 | `modifier.group.for_target` |
| Menús y combos | Los menús que se pueden vender, con sus platos y elecciones | F12, F42 | `combo.combo.for_sale` |
| VeriFactu | Si ahora se pueden emitir tiques y facturas, y si no, por qué | F07 | `verifactu.config.get` |

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| Inventario | Baja el stock al cobrarse una venta, lo repone al anularse y repone lo que vuelve en una devolución | `sale.sale.completed`, `sale.sale.voided`, `sale.sale.refunded` |
| Clientes | Suma la compra a la ficha, la resta al anularse y resta lo devuelto | `sale.sale.completed`, `sale.sale.voided`, `sale.sale.refunded` |
| Servicios | No reacciona a avisos: Ventas llama a sus operaciones de sesiones al montar, cobrar, anular y devolver; Servicios le dice qué línea pagó un bono y quién hizo una sesión gastada fuera del cobro, por sus operaciones internas | `service.session.*`, `sale.sale.voucher_sold`, `.voucher_unsold`, `sale.voucher_session.record` |
| Facturación | Ventas le pide el documento en el mismo cobro, anulación o devolución; sus reacciones a los avisos lo emiten si entonces no pudo (INVOICE-F06); para emitir el de una venta o la rectificativa de su anulación se la pide con sus líneas, y para la de una devolución le pide la devolución con lo que vuelve (Ventas requiere Facturación); su página pública le pide la venta del código de un tique (INVOICE-F04); para dar la factura de una venta le pide la venta tal como la ve quien pregunta (INVOICE-F20), y una devolución por su id para nombrarla (INVOICE-F09, INVOICE-F10) | `sale.sale.completed`, `sale.sale.voided`, `sale.sale.refunded`, `sale.receipt_code.resolve`, `sale.sale.invoice_source`, `sale.refund.invoice_source`, `sale.sale.get`, `sale.refund.get` |
| Caja | No reacciona a avisos: lee las ventas, anulaciones y devoluciones de cada turno (la requiere); Ventas le pregunta si la caja está abierta | `Sale`, `Refund`, `sale.order.list` |
| Citas | Marca cobrada la cita al cobrarse la última línea de su cuenta, o al cerrarse esta al quitar lo que faltaba, y lo deshace al anularse una venta suya; pregunta qué servicios de la cita están pagados (`sale.sale.of_appointment`); abre la cuenta de una cita (`sale.order.open`) y la lleva al TPV por su dirección; la sigue a la que queda cuando se junta con otra | `sale.sale.created_from_appointment`, `sale.order.completed`, `sale.sale.voided`, `sale.order.voided`, `sale.order.merged` |
| Mesas | Abre, retitula, divide y junta las cuentas de sus mesas y anula la vacía de una mesa que se cierra, por las operaciones de Ventas con la sesión de quien está en la sala; lee el estado de cada cuenta | `sale.order.open`, `.set_label`, `.split`, `.merge`, `.void` |
| Pedidos online | Pone en la cuenta de una mesa lo que el cliente pide desde su móvil y lo manda a cocina para comer en el local; la cuenta que abre su pedido, por Mesas, lleva el origen «Pedido online» (ONLINE_ORDER-F05, ONLINE_ORDER-F08). Un encargo para recoger o a domicilio abre su propia cuenta con ese origen y la manda a cocina para llevar o a domicilio; el de a domicilio suma la línea «Envío» de su zona a precio libre, como un servicio que no va a cocina (ONLINE_ORDER-F10, ONLINE_ORDER-F15) | `sale.order.open`, `.add_line`, `.add_combo_line`, `.add_open_line`, `.fire` |
| Cocina | Abre la comanda de cada ronda enviada y la pone al día cuando la cuenta se cobra entera, se anula o se anula una de sus líneas (KITCHEN-F05, KITCHEN-F27 a KITCHEN-F29) | `sale.order.fired`, `sale.order.completed`, `sale.order.voided`, `sale.order.line_voided` |
| Informes | Lee las ventas y sus líneas, con los permisos de quien pide, para calcular sus bloques (REPORTS-F01) | `sale.sale.list`, `sale.sale_line.list` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver ventas y sus cifras, cuentas, ajustes del TPV, secciones y notas rápidas | sí | sí | sí | sí | `sale.view_sale` |
| Montar la cuenta (abrir, añadir, cambiar, quitar, dividir, juntar, enviar a cocina, descuento hasta el máximo) | sí | sí | sí | sí | `sale.add_sale` |
| Cobrar | sí | sí | sí | sí | `sale.take_payment` |
| Vender a precio libre | sí | sí | sí | no | `sale.sell_open_price` |
| Descuentos por encima del máximo | sí | sí | sí | no | `sale.discount_over_limit` |
| Anular ventas, cuentas abiertas con algo pedido o cobrado y líneas enviadas (una cuenta vacía la anula quien monta la cuenta) | sí | sí | sí | no | `sale.void_sale` |
| Devolver | sí | sí | sí | no | `sale.refund_sale` |
| Ver los medios de pago | sí | sí | sí | sí | `sale.view_paymentmethod` |
| Crear medios de pago | sí | sí | sí | no | `sale.add_paymentmethod` |
| Cobrar con «Pago online» (lo añade a su propio cobro la app que cobra por internet; no lo tiene ninguna persona, ni una clave de API, ni el asistente, ni una automatización) | no | no | no | no | `sale.take_online_payment` |
| Ver las ventas de todos (sin él, solo las suyas: las que cobró y las que se le atribuyeron) y, con los totales del negocio (`base.view_business_totals`), las cifras de todo el negocio (sin los dos, las de sus ventas) | sí | sí | sí | no | `sale.view_all_sales` |
| Ajustes, secciones y notas rápidas | sí | sí | sí | no | `sale.manage_settings` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).

Dos permisos de dato de la plataforma (BASE-F119) recortan lo que se ve en Ventas: lo que costó lo invitado
(SALE-F15) solo lo ve quien ve los costes (propietario, administrador y responsable), y nombrar al cliente de un
cobro por su teléfono o su email solo lo puede quien ve el contacto de los clientes (también el empleado). Ventas no
enseña el email ni el teléfono del cliente: guarda su nombre y, en una factura, su NIF y su domicilio, que son datos
fiscales y los ve todo el que ve la venta.

Lo que el empleado no puede hacer en el TPV lo pide en su propio dispositivo y lo aprueba un responsable
con su PIN o su placa («Hace falta una aprobación», BASE-F84), una vez y para esa misma petición: anular
y devolver una venta, anular una línea enviada a cocina, eliminar una cuenta con algo pedido, vender a
precio libre y los descuentos por encima del máximo. La acción aprobada hace todo lo que hace la del
responsable (también lo que mueven Facturación y Servicios: la rectificativa y las sesiones de bono que
vuelven) y queda en **Empleados › Aprobaciones**, como la que el responsable hace por su cuenta (BASE-F85). Ver las
ventas de todos, las cifras de todo el negocio, los ajustes y crear medios de pago no se aprueban.

La gestoría (`hub_accountant`) solo lee: «Ver ventas, cuentas, ajustes del TPV, secciones y notas rápidas», «Ver
los medios de pago» y «Ver las ventas de todos». No monta cuentas, no cobra, no anula ni devuelve, nadie le aprueba
nada y no toca los ajustes.

Lo que toca la sesión de un bono pide además el permiso de Servicios, porque es Servicios quien la
mueve con la sesión de quien vende: pagar una línea con bono, deshacerlo, quitar, anular o cobrar una
línea pagada con bono, «Gastar sesiones» (`service.redeem_package`, lo tienen todos los papeles menos la gestoría); anular
o devolver una venta con sesiones, «Devolver sesiones de bono» (`service.return_session`: propietario,
administrador y responsable, los mismos que anulan y devuelven). Al revés, decir quién hizo una sesión gastada
fuera del cobro (SERVICE-F21) pide «Montar la cuenta» (`sale.add_sale`, todos los papeles menos la gestoría), como decir de quién
es una línea.

## Para quien lo mantiene

- Anatomía completa: `apps.py`, `models/`, `migrations/` (`0002` siembra Efectivo y Tarjeta, con
  reverso), `schemas/`, `pricing.py` (la valoración, sin ORM), `queries/`, `services/`,
  `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y un `tests/test_<fichero>.py`
  por fichero, más `tests/test_integration_*.py` con Impuestos, Clientes, Inventario, Servicios,
  Facturación, Caja y Citas reales.
- **Orden de las listas** (`base.ordering.list_order`): en Ventas, Secciones y Notas
  rápidas, la columna elegida y sus desempates van todos en la dirección de la lista, así que la descendente es la
  ascendente leída al revés, empates incluidos. Las secciones desempatan por nombre e `id`; las notas, por texto e
  `id`; las ventas, por `id`.
- **`requires = ["tax", "customer", "invoice"]`**. `Sale.customer` y `Department.tax_category` son claves
  ajenas. Facturación es requisito sin clave ajena (la venta guarda `invoice_id` como UUID opaco y le pide sus
  documentos por nombre): se requiere para que todo cobro, anulación y devolución salga con su documento fiscal.
  `FiscalRecordFollower.vue` lo importa de `apps/invoice/frontend/components/`. **Inventario no es requisito** (PLAN §20.5): la línea guarda una copia del producto (id como
  UUID sin clave ajena, nombre, SKU, unidad, precio, coste y categoría fiscal) y el producto se lee con
  las operaciones de Inventario (`inventory.product.get`, `inventory.unit.list`) al añadir la línea,
  con la sesión de quien vende, por la misma puerta `call_app`. El coste se lee con `base.sensitive.recording_costs`,
  porque quien vende puede no ver los costes y la línea lo guarda igual para valorar lo invitado; lo mismo con el
  servicio de Servicios (`service.service.get`). Inventario apagado → `sale.catalog_unavailable`;
  el precio libre sigue.
  El equipo de Personal y la cita son UUID opacos (`staff_id`, `appointment_id`).
- **El tique es un solo documento** (`queries/receipt_paper.py`): la impresora de tiques (`services/printouts.py`) y el
  PDF (`queries/receipt_pdf.py`, `sale.sale.pdf`) lo componen con la misma función, `receipt_paper`: el documento de
  `paper.receipt`, quién cobró, el código de la factura completa y el registro de VeriFactu, cuyo `qr_svg` pinta el PDF.
  El PDF lo pinta `templates/sale/receipt.html` con `pdf_of` y `file_name` de Facturación, en una página de 80 × 1000 mm
  que `cut` recorta con pypdfium2 bajo su última línea, porque WeasyPrint no admite un alto automático. Los ajustes
  `enable_receipt_email` y `enable_receipt_share` llegan al TPV con `sale.pos_settings.get`.
- **Compartir el tique** (`components/document/ReceiptShareButton.vue`) pide `sale.sale.pdf` y se lo da a `useFileShare`
  de base (`base/frontend/lib/share-file.ts`): `navigator.share` con el archivo si `navigator.canShare` lo acepta y, si
  no, `saveFile`. Dentro de la app se lo da a la orden `share_file` de la app (HUB_APP-F38 de ERPlora/app):
  `share_failed` es el aviso de error, y con cualquier otro rechazo (`share_unavailable`, una app anterior a la orden o
  vinculada a otro negocio) lo guarda con `saveFile`, que dice dónde o por qué no. Allí nunca usa `navigator.share`: el
  WebView de Android no lo tiene y el WebView2 de Windows lo tiene sin hacer nada antes de Windows 11 22H2.
- **El correo del tique** (`services/receipt_emails.py`, F45) sigue el camino del de una factura: la petición se guarda
  en `ReceiptEmail` en una transacción corta, con su evento; tras el COMMIT, `base.outbound` pinta el PDF con
  `sale.sale.pdf` y lo entrega con `base.business_mail.send`, y cómo acabó se guarda en otra (`sale.email.claim` y
  `sale.email.record`, solo el sistema). El asunto y el cuerpo son los de una factura (`invoice/email.txt`), y su tope
  por hora, del mismo tamaño (`EMAILS_PER_HOUR`), se cuenta aparte (`sale.email:<negocio>`). La tarea
  `resume_receipt_emails` (`sale.email.resume`, cada 5 minutos y solo cuando hay uno atascado, `sale.email.next_resume`)
  vuelve a entregar lo que nadie tomó en 2 minutos y da por no confirmado lo que lleva 10 enviándose. El asistente
  lo manda tras su tarjeta, que lee `sale.email.check` (lo que sale y por qué no puede salir, con la misma función que
  el envío, `sent_from`); una automatización sola, nunca (riesgo alto). La ventana (`ReceiptEmail.vue`,
  `ReceiptEmailDialog.vue`) se monta al primer toque y sigue el envío con `sale.email.list`.
- **Servicios no es requisito** (como Inventario): la línea de un servicio guarda una copia (id como
  UUID sin clave ajena, `service_id`, nombre, precio y categoría fiscal), leída con
  `service.service.get` al añadirla. Una línea pagada con bono guarda la sesión que la paga
  (`voucher_session_id`, `voucher_grant_id`, el nombre del bono y lo que le quedaba, y el plazo de la
  reserva), copiados a la línea de la venta. Servicios apagado o ausente (`UnknownOperation`,
  `app_inactive`) → `sale.services_unavailable`; quitar una línea o eliminar la cuenta sigue
  adelante y la sesión vuelve sola al cabo de un día.
- **Una línea pagada con bono vale 0** en la valoración (`pricing.LineIn.covered`): ni descuento ni
  invitación; su categoría fiscal cierra con base 0. Solo una línea de servicio, de una unidad y que no
  sea invitación (`sale.voucher_needs_one_unit`, `sale.line_not_coverable`); cambiar su cantidad, su
  invitación o su descuento se rechaza (`sale.line_covered_by_voucher`).
- **Devolver sin dinero**: una línea pagada con bono vuelve entera (`sale.refund_voucher_line_whole`: su
  sesión no se parte); una devolución puede no tener cobros si devuelve una línea pagada con bono
  (`Refund.total` ≥ 0, `sale.refund_nothing` si no devuelve nada); la venta pasa a Devuelta cuando ha
  vuelto todo el dinero y todas sus sesiones (`sessions_to_return` en la venta y en la lista).
- **Modelos**: `Order` (cuenta abierta: `open` → `completed` | `voided`, `version` que sube con cada
  cambio, descuento de la cuenta y quién lo autorizó) y `OrderLine` (fila de trabajo: precio
  congelado, unidad, ronda de cocina, venta que la cobró, anulación); `Sale` (cabecera fiscal:
  número, día del negocio, importes, documento, cliente, clave de intento), `SaleLine` (copia fiscal:
  categoría, tipo, país, región y regla de Impuestos), `SalePayment` (un cobro: su importe de la venta y, aparte, lo
  que otra app le añade, `extra` con su nombre `extra_label`; la base exige `change = tendered - amount - extra`),
  `SaleCounter` (uno por día del negocio); `Refund`, `RefundPayment`, `RefundLine`; `VoucherSession` (una sesión de bono hecha fuera del cobro,
  SERVICE-F21: la sesión de Servicios, única, la profesional, el día del negocio y lo que vale; como lo cobrado,
  nunca se edita ni se borra); `PaymentMethod`, `Settings` (una fila), `Department`, `QuickNote` (borrado lógico).
- **Un solo camino de cobro**: todo cobro sale de una cuenta. Una venta de mostrador (líneas sueltas
  por el asistente o la API) abre por dentro una cuenta con esas líneas, con las mismas reglas de
  precio, y la cobra en la misma transacción.
- **El precio lo decide el servidor**: el de un artículo sale de Inventario y se congela en la fila al
  añadirla; la cantidad tiene que encajar en el escalón de su unidad (`sale.quantity_off_grid`, nunca
  se redondea). El precio es por `price_quantity` de `pricing_unit`: importe = precio × (cantidad en la
  unidad del precio) ÷ `price_quantity`, una sola vez a mitad hacia arriba. Una línea libre lleva el
  importe que se teclea y la categoría de su sección (`Department`; o una categoría de Impuestos) y exige
  `sale.sell_open_price` por cualquier vía.
- **La valoración** (`pricing.py`, la misma para la previsión y el cobro):
  descuento efectivo de línea y de cuenta, `exacto = precio × (1 − ef) × cantidad`, importe a mitad
  hacia arriba; invitación a 0 (y su coste a `gift_total`); el importe fijo de la cuenta se reparte por
  peso (bruto con IVA incluido, base sin él) con resto mayor y empate a la línea anterior; y el cierre
  **una vez por clave fiscal**: cada categoría se resuelve a su regla con
  `apps.tax.queries.calculation.calculate_tax` (la vigente el día del negocio, en su país y su territorio fiscal de
  Impuestos → Ajustes, TAX-F11) y las líneas se
  agrupan por la clave de esa regla (impuesto, régimen, calificación, causa de exención y tipos de sus
  componentes: la `FiscalKey` de `apps/invoice/fiscal.py`); cada clave se cierra una sola vez sobre el
  dinero de todas sus líneas, sean de la categoría que sean, y se reparte entre ellas por peso **como
  lo hace Facturación** (`fiscal.close_charged`): con IVA incluido, la base de la clave por peso y la
  cuota de cada línea es su importe menos su base (con recargo, la cuota principal por peso y el último
  componente se lleva lo que queda); sin IVA incluido, la cuota de cada componente por peso sobre la
  base. Así cada línea de la venta declara la misma base y cuota que su línea de la factura
  (`SaleLine.net_amount == InvoiceLine.base_amount`). Cada línea guarda la regla de su propia categoría. Así cuadra cada fila (base +
  cuota = total) y cada entrada del desglose (`tax_breakdown`, una por clave y componente, con
  `tax_type`, `regime`, `qualification` y `exempt_reason`), y el tique y su factura declaran la misma
  base y cuota al céntimo (1,50 € de comida y 1,50 € de bebida al 10 %, IVA incluido: 2,73 + 0,27, no
  1,36 + 1,36). Sin regla: `sale.no_tax_rule`.
- **Concurrencia**: toda escritura sobre una cuenta bloquea antes su fila (`select_for_update`) y
  sube `version` (también cambiarle el cliente en Clientes, y pagar o deshacer un bono, que además bloquea la compra del bono en
  Servicios: dos cajas sobre la última sesión van en fila y la segunda recibe su motivo); el cobro bloquea la cuenta, comprueba que sigue abierta, que las líneas que cobra
  siguen vivas y sin cobrar y, si la pantalla manda `order_version`, que es la misma
  (`sale.order_changed`). Anular y devolver una venta bloquean su fila: gana el primero.
- **Borrar en el admin del Hub**: «Eliminar» de una cuenta abierta (su página y «Eliminar seleccionados»)
  bloquea antes las cuentas (`lock_orders`, por id), así que espera a la escritura en curso y se lleva lo
  que dejó (la línea añadida o partida, las líneas que trajo una unión) o responde «No se puede eliminar»
  si un cobro ya la cobró; las líneas que una división o una unión se llevó a otra cuenta siguen allí, y la
  escritura que llega después no la encuentra (`sale.order_not_found`). Unir dos cuentas las bloquea con
  el mismo `lock_orders`: nunca se esperan en círculo con «Eliminar seleccionados». «Eliminar» una sección o un
  método de pago bloquea antes sus filas (`lock_rows`, por id), y la escritura que los nombra (la línea de precio
  libre que se añade, abre una cuenta o va en un cobro de mostrador; el pago de un cobro; la devolución por otro
  método) los retiene con `FOR KEY SHARE` (`held`, también por id) antes de escribir lo que los apunta: el borrado
  espera y responde «No se puede eliminar», o la escritura que llega después recibe lo mismo que con una sección
  (422 en su campo) o un método (409) que no existen (`tests/test_concurrency.py`).
- **El día de una venta va en la zona del negocio** (`base.business.business_zone`): Facturación copia el día a la
  `operation_date` del registro de VeriFactu y el número a su descripción, y la fecha de emisión y el tipo del cobro
  van en ese mismo reloj; lo congela `tests/test_guardrails_fiscal_clock.py`.
- **Numeración**: `SaleCounter` por el día de la venta con `UPDATE … RETURNING`
  (asignar `F("last") + 1` y guardar: Django devuelve el valor con `RETURNING`), en la transacción del
  cobro: un rechazo no gasta número y nunca hay huecos. `AAAAMMDD-NNNN`, cuatro cifras como mínimo
  (la 10.000 es `AAAAMMDD-10000`). Sin secuencias de Postgres.
- **Idempotencia**: la clave del intento es única; repetirla devuelve la venta grabada (`already`)
  sin avisos, siempre que sea el mismo cobro (misma cuenta y mismas líneas, o venta de mostrador); si no,
  409 `sale.idempotency_key_reused`. Dos intentos a la vez con la misma clave: sobre una cuenta, el
  segundo espera al bloqueo de la cuenta y, tras él, vuelve a buscar la clave y devuelve la venta del
  primero; en una venta de mostrador, la cuenta interna se crea lo primero con la clave
  (`Order.attempt_key`, única), así que el segundo espera ahí y devuelve la misma venta, sin gastar
  número. Igual en las devoluciones (tras bloquear la venta).
- **La cadena fiscal en la misma transacción** (CLAUDE.md «Fiscal»): `sale.sale.complete` pide a
  Facturación por nombre (`call_app`) su tique o su factura tras numerar la venta, con el aviso de venta
  cobrada como entrada (el destinatario solo en una factura); `sale.sale.void` pide
  `invoice.invoice.rectify_from_void` y `sale.sale.refund`, `invoice.invoice.rectify_from_refund`. Se
  emite SIEMPRE: F2 para un tique, F1 para una factura (INVOICE-F01, F02). La respuesta y la fila dicen
  `invoice_status`: `issued` (con `invoice_id`, `invoice_number`, `invoice_type`), `none` (una devolución
  sin dinero: nada que rectificar), `unavailable` (Facturación no está en el negocio: tique sin
  documento) o `pending` (Facturación rechazó ahora —sin emisor, sin permiso de quien cobra, importes
  que no cuadran—: su savepoint se deshace, incluido el número que la serie ya hubiera subido
  (`invoice.number_taken`), la venta sigue y queda en el log). Un error de programación (`LiveMisuse`)
  o cualquier excepción inesperada dentro de Facturación nunca se traga: deshace la escritura entera. En
  una **factura**, un `InvalidPayload` de Facturación (los datos del destinatario, que son la entrada
  de quien cobra) sale como 422 y no se cobra: nunca queda pendiente una factura que no se podría
  emitir. Un negocio que presenta en real y no puede hacer llegar sus registros a la AEAT (VeriFactu en
  producción sin ruta: `verifactu.representation_not_approved`, `verifactu.own_certificate_missing`,
  `verifactu.own_certificate_unreadable`, `verifactu.gateway_unavailable` o `verifactu.production_closed`,
  que Facturación deja pasar tal cual: `NO_WAY_TO_THE_AEAT`, solo los que VeriFactu devuelve hoy, fijado por
  `test_sales_refuses_as_without_a_way_exactly_the_codes_verifactu_raises_today` y atado a la fuente de
  `route_problem` por `test_sales_refuses_every_problem_verifactu_can_find_on_the_route`) rechaza la escritura misma con
  ese 409 y sus palabras: no se cobra, ni se devuelve, ni se anula (reglas de trabajo §15; el
  `enforce_fiscal_road` del Hub antiguo, HUB-1935). La venta guarda el número de su documento y el de la rectificativa de su anulación; la
  devolución, el de la suya; y una venta cobrada como factura, la **copia del destinatario** comprobada
  (`customer_tax_id`, `customer_address`, `customer_country`, `customer_id_type`, migración `0008`, con
  `db_default` por expand/contract), lo que declara un documento emitido después.
- **Salida de `pending`**: (a) repetir el cobro con la misma clave vuelve a pedir
  el documento que espera (`_replay`, idempotente: Facturación emite uno por venta); (b) «Emitir ahora»
  (`sale.sale.issue_documents`, permiso de cobrar y, de cada documento, el de Facturación de quien lo
  pulsa) emite en orden todo lo que espera —el tique o factura, la R de la anulación, las R de las
  devoluciones— y un rechazo llega tal cual (nada se guarda); (c) anular o devolver una venta cuyo tique
  espera lo pide primero (la rectificativa lo necesita) y, si sigue sin poder, siguen las dos pendientes.
  La lista y la venta dicen `documents_pending`; cada devolución, su `invoice_status`. (d) La reacción de
  Facturación a cada aviso (el relay del worker, con sus reintentos; INVOICE-F06) los emite sola. Sea cual
  sea la puerta (también la API o el asistente de Facturación), Facturación llama en esa misma transacción
  a `sale.sale.record_invoice`, que los enlaza por su `source` (`refund_id` → la devolución, `void` → la
  anulación, `type = sale` → el cobro) y avisa `sale.sale.invoiced` una vez por documento: «Emitir ahora»
  relee la venta en vez de escribirla, y la reacción de Ventas al aviso `invoice.invoice.issued` ya no
  cambia nada (respaldo idempotente).
- **El nombre del destinatario** es el fiscal: el que se escribe en la hoja o, de la ficha, su empresa
  si la tiene (`company_name`), si no la persona, como lo lee Facturación. El país, ISO 3166-1 alpha-2
  con `apps.customer.tax_ids.normalize_country` (la lista de Facturación; sin alias «UK»/«EL»), en la
  entrada (`CompleteIn`) y en el de la ficha de una factura: 422 `customer_country`.
- **El NIF del destinatario de una factura** se lee con `apps.customer.tax_ids` (python-stdnum), el de
  Clientes y Facturación: NIF/NIE/CIF y NIF-IVA europeo comprobados (y compactos); fuera de España,
  tipo de documento 02–07 obligatorio. 422 `invalid_field` en `customer_tax_id` o `customer_id_type`.
  Un tique no comprueba un NIF que no declara.
- **Caja abierta para el efectivo** (CASH_REGISTER-F04): con algún cobro en efectivo, antes de numerar,
  `cash_register.session.current` por nombre con la sesión de quien cobra; `required` y sin sesión →
  409 `sale.cash_register_closed`. Caja ausente, apagada o fallando (`OperationError`, error de base de
  datos) → se cobra y queda en el log. Los tests de Ventas venden como un negocio sin Caja (fixture
  `without_cash_register`); el bloqueo se prueba en `test_integration_cash_register.py`.
- **Precio de un servicio**: `booked_price` (comprobado contra la cita por nombre,
  `appointment.appointment.get`, 409 `sale.booked_price_mismatch`; sin cita o sin Citas, precio libre:
  403 sin `sale.sell_open_price`) manda sobre el precio propio de la profesional (asignación activa con
  `custom_price`, `service.assignment.list`), que manda sobre el del servicio; solo en servicios de
  precio fijo, porque los demás se teclean. La duración propia no entra en la venta.
- **El origen de la cuenta** (`Order.source`) dice cómo se abrió y no cambia después: `pos` (el TPV, Mesas o
  Citas), `counter` (el cobro directo de mostrador, que la abre y la cierra en el mismo paso) u `online` (un pedido
  del cliente desde su móvil, que Pedidos online abre por `table.session.open`). `sale.order.open` acepta `pos` u
  `online`; `counter` solo lo pone el cobro de mostrador.
- **Una cuenta abierta por cita**: restricción única parcial `sale_order_one_open_per_appointment`
  (`appointment_id` con `status = open` y `source = pos`); `sale.order.open` devuelve la abierta
  (`already`), también con dos a la vez (la segunda espera al índice y la lee); `set_appointment` sobre
  una cita con otra cuenta abierta → 409 `sale.appointment_check_open`.
- **De qué cita es cada línea**: la de su cuenta (`Order.appointment_id`), salvo que la línea diga otra
  (`OrderLine.appointment_id`), que se apunta al dejar su cuenta en una división o una fusión. La cuenta de una cita
  que recibe líneas de otra, o de ninguna, deja de ser de esa cita y solo sus líneas dicen de quién son.
- **Índices que lee Caja**: `sale_sale_voided_idx` (parcial, `voided_at` no nulo) y
  `sale_refund_created_idx` (migración `0005`, reversible).
- **Límites legales en España** (país del negocio, el de Impuestos: hoy `ES` para todos): nada en efectivo
  desde 1.000 € (100.000 céntimos), también repartido y también en una cuenta cobrada por partes (la
  operación es la cuenta entera: lo ya cobrado más lo que le queda, `operation_total` de la previsión); tique hasta 3.000 € con IVA (300.000), por
  encima solo factura. Son de la ley española y van en euros (`LIMITS_CURRENCY` de Impuestos, también en sus
  avisos): `CASH_LIMIT` (de Ventas) y `TICKET_LIMIT` (de Impuestos, que lo comparte con Facturación) solo tienen
  `ES`, y un negocio de otro país no lleva ninguno. La vista previa
  (`PreviewOut`) lo dice a su lado, `limits_currency`, y marca los dos como dinero en esa moneda
  (`IN_LIMITS_CURRENCY`: `money` y `currency_in`), para que quien los lea (Automatizaciones, FLOW-F11) no los tome por
  la moneda del negocio (hub#926).
- **Moneda** (como Caja, Facturas e Inventario, hub#273): la del
  negocio la da `base.business.get` desde el registro de este hub (la de su país), nunca preguntando a
  erplora.com, y Ventas la pregunta a `base` como Inventario, Facturas y Tarifas:
  `base.operations.business_currency(ctx.scope)` (BASE-F50), que la lee como la plataforma (una API key solo trae
  los permisos de lo que cobra) y en el hub propio de ERPlora (sin negocio registrado en erplora.com) contesta la
  del país de su emisor (`PLATFORM_ISSUER_COUNTRY`), como sus facturas. Ventas no guarda copia propia de esa
  pregunta: `queries.business.business_currency(ctx)` es una línea que la
  devuelve, y queda como la respuesta de Ventas que usa Caja (`requires = ["sale"]`) para contar en la moneda con
  la que cobra una venta ahora. `Sale.currency` se guarda al cobrar y no tiene valor por
  defecto (migración `0011`, sin datos); lo cobrado se pinta, se avisa (`money_text(cents, currency)`) y se imprime
  con la suya. `SaleOut`, `SaleRow` y `sale.refund.options` llevan `currency` y `currency_decimals` (los de
  `babel`, nunca los de Intl, que le da 0 al forinto); el TPV, `useBusinessMoney()` de `base`, y mientras el
  negocio no contesta un importe es «—» (`formatMoney` sin moneda, y `signedMoney` para el que lleva signo),
  nunca en euros ni con dos decimales supuestos (hub#936). Los teclados (`PayKeypad`, `PosNumpad`)
  desactivan la coma en una moneda sin decimales.
- **El impuesto del territorio no es de Ventas** (TAX-F11): lo publica solo
  `tax.settings.get` (`tax_kind`). Las pantallas lo nombran con `useTaxName()` de Impuestos
  (`apps/tax/frontend/composables/useTaxName.ts`) y el 409 `sale.tax_category_missing` con
  `TAX_KIND_NAMES` de `apps/tax/schemas/jurisdiction.py`; Ventas no tiene operación propia que lo repita
  (`test_api.py` vigila que no haya una `sale.sale.tax_kind`). En los tests de la SPA, `mount-sale`
  carga el catálogo de Impuestos y `taxSettings(familia)` da la respuesta de `tax.settings.get`.
- **La cifra del impuesto de un periodo** (SALE-F28): `sale.sale.stats` devuelve `tax_kind`, de
  `declared_tax_kind()` en `queries.py`: los `tax_type` distintos de `Sale.tax_breakdown` de las ventas
  contadas (completadas y devueltas; las anuladas no), con `jsonb_array_elements` y `DISTINCT … LIMIT 2`.
  Una sola familia de territorio (`vat`, `igic`, `ipsi`) → esa; dos o más (cambio de territorio en el
  periodo, el recargo de equivalencia junto al IVA) o un impuesto que no es de territorio → `null`, y la
  cifra dice «Impuestos» (`sale.sales.kpis.taxes`); sin ventas → el del territorio (`business_tax_kind()`).
  Por eso la consulta viva sigue también a `tax.settings.updated`. `SalesKpis.vue` usa `useTaxName()` de
  Impuestos mientras las cifras no llegan, fallan o el periodo no tiene ventas.
- **Medios de pago**: los de fábrica (`cash`, `card`) guardan su nombre en inglés y se traducen al
  leerlos mientras no se renombren. Los ajustes «Permitir efectivo / tarjeta / transferencia» los
  aplica el servidor (si dejan sin ninguno, valen todos los que ofrece el TPV). Un nombre repetido de medio de pago se
  rechaza.
- **Un medio que el TPV no ofrece** (`available_in_pos` apagado, hoy solo «Pago online») sigue activo, porque devolver
  por él lo exige, y queda fuera de todo lo que usa una persona (`queries.payment_methods.offered_methods`): la lista,
  buscar un medio por su id, su nombre o su tipo, las sugerencias de Propinas, el destino de lo que se devuelve de otro
  cobro y la cuenta de los medios que permiten los ajustes (uno de tipo «otro» está siempre permitido, así que contarlo
  dejaría el TPV sin ninguno con todos apagados). Lo cobra solo `sale.sale.complete`, por su id y con
  `sale.take_online_payment` en el contexto: ninguna app declara ese permiso, así que no lo lleva ningún papel, y la app
  que cobra por internet lo añade a su propia llamada (`dataclasses.replace`). El id se lo da
  `sale.payment_method.ensure_online`, que bloquea la fila de los ajustes para crearlo una sola vez.
- **El filtro de pago de Ventas** lee `sale.sale.payment_methods` y no la lista de la hoja de cobro: una venta se
  encuentra por cualquier medio activo, lo ofrezca o no el TPV. Compara el nombre que guarda cada pago sin distinguir
  mayúsculas y, el de un medio de fábrica, que se guarda en inglés, también con su nombre en cada idioma del Hub
  (`factory_names`): el asistente e Informes lo piden con las palabras de la persona («Efectivo»), y un bloque guardado
  se vuelve a calcular igual lo lea quien lo lea.
- **Ajustes por campos**: `sale.settings.update` guarda solo lo que se manda; lo que no se manda no cambia.
- **Millares**: los importes agrupan los millares desde cuatro cifras (hub#1090): «1.234,56 €» en español,
  también en los avisos del servidor (el tope del efectivo y del tique, el margen de precio de un servicio, lo que
  queda por devolver con un medio). Lo que se teclea (cobro, cantidades, devolución) nunca se agrupa.
- **El tique dice «Descuento de <importe>, ya aplicado…»** con todos los descuentos de la venta (de línea y de
  cuenta), porque la venta guarda uno solo.
- **Avisos**: cada escritura anota su aviso en el outbox, en su transacción. El de venta cobrada lleva
  lo que esperan las reacciones de Inventario (`inventory.stock.apply_sale`: `sale_id`, `items[]` con
  `product_id`, `quantity`, `is_service`, `components`) y de Clientes (`customer.purchase.record`:
  `customer_id`, `sale_id`, `total`, `currency`, `purchased_at`); el de anulada, lo de
  `inventory.stock.restore_sale` y `customer.purchase.void` (`sale_id`, `reason`). Hay tests que dan
  el aviso real a esas reacciones reales.
- **Administrador de Django**, solo en `hubs.erplora.com` (PLAN §17–§18). CRUD completo en lo abierto
  (formas de pago, ajustes, departamentos, notas rápidas, cuentas abiertas y sus líneas). Lo cobrado es
  documento fiscal (PLAN-HUB §3.2): ventas, sus líneas y cobros, el contador del día,
  devoluciones y sus líneas y cobros se ven enteros, sin «Añadir» ni «Eliminar»; solo cambian las notas de
  la venta y de la devolución. Una venta se corrige con su anulación o sus devoluciones, como en caja
  (`tests/test_admin.py`). Lo que guarda no pasa por las operaciones ni deja aviso.
- **Asistente**: cada operación declara `ai` (descripción; en las escrituras, `risk`: `high` en cobrar,
  anular, devolver y descuentos) y cada campo de `schemas/` su `description`. La tarjeta de
  confirmación nombra cada dato por el `title` de su esquema (`gettext_noop`, con su `es` en el catálogo:
  «Importe a devolver» para `allocations`, «Línea», «Bono», «Cuenta de origen») o, si no lo tiene, por el
  `verbose_name` de su campo en el modelo; un dato sin ninguno sale con el nombre técnico y lo para
  `tests/test_integration_assistant.py` (`test_i18n.py` exige el `es` de cada `title`). Para el Hub,
  «para marcarlo rápido» o «para marcarla rápido» es una nota rápida (`quick`, F36) (`assistant_synonyms`, en
  `apps.py`): «deja preparado el aviso «Sin cilantro» para marcarlo rápido al apuntar platos» trae su alta entre
  las diez primeras a quien prepara la caja. Va solo tras «para»: «quiero marcarla rápido como pagada» es una
  factura, y «un aviso rápido» o «rápido» sueltos son también un mensaje a un cliente o cobrar deprisa;
  `tests/test_assistant_synonyms.py` falla si el grupo los nombra.
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): la sección, la nota rápida, el
  producto, el servicio, el menú y los platos de una línea, el medio de pago y el cliente de un cobro y la venta que una
  escritura toma por palabras llevan la marca que los lee como los buscará esa escritura (los `A_*_SAID` de
  `schemas/fields.py`): la venta, con `sale.sale.get`; el producto, con `sale.order_line.check`; el resto, con una
  consulta interna con los nombres de los datos de la escritura (`queries/said.py`: `sale.department.find`,
  `sale.quick_note.find`, `sale.order_line.department`, `sale.order_line.service`, `sale.order_line.menu`,
  `sale.order_line.dish`, `sale.payment_method.find`, `sale.sale.customer`), sin
  herramienta ni ruta, con su nombre en el catálogo de Automatizaciones (salvo el menú y los platos de una línea, sin
  permiso fijo). Cada una usa el mismo buscador que la
  escritura (`find_department`, `line_department`, `find_quick_note`, `offered_service`, `combo.combo.get`,
  `combo.option.get`, `find_method` y, del cliente, `said_customer` de Clientes, la misma pieza que usa Mesas). El
  plato de un menú se busca dentro del menú de su línea, con la misma búsqueda con que Menús lo cobra: su marca
  (`A_DISH_SAID`) no alcanza el menú, que es de la línea y no del plato, así que lo pasa `assistant_lines.py`; la
  tarjeta de añadir un menú dice sus platos con su resumen (`dishes_of_the_menu`). El menú y los platos de una línea
  piden lo que pide cualquiera de las escrituras de líneas (montar la cuenta, cobrar o descuento sin tope;
  `require_any`), nunca ver las ventas. Las escrituras que toman uno como dato propio declaran `check` con esa misma lectura: antes de la
  tarjeta, el turno busca lo dicho como lo hará la escritura, unas palabras que encajan con varios o con ninguno
  vuelven al modelo y la huella de la tarjeta lleva el id encontrado (`tests/test_assistant_said_records.py`). Las
  líneas de una cuenta nueva, de un cobro o de un menú las dice `assistant_lines.py` con la lectura de la marca de
  cada dato. Junto al id por el que la escritura toma su registro, la tarjeta no lee ni enseña las palabras
  (`unless`).
- **El TPV junto al asistente**: pasa a la disposición del móvil también cuando su propia caja mide menos de
  700 px (`NARROW_TILL` de `useTillLayout.ts`): el panel acoplado desde 768 px dejaba la columna del catálogo en
  unos 90 px en una tableta de 834. Tests: `PosPage.phone.test.ts`.
- **El atrás del sistema** (BASE-F05, hub#302): las hojas de Ionic
  (`ion-modal`, como `PosSheet`) las cierra la shell; las capas propias del TPV, que la shell no ve —el menú ⋮
  (`ScreenMenu.vue`), «Cuentas abiertas» (`OpenChecksPopover`, abierto desde `PosCart.vue`) y el cajón de la cuenta
  del móvil (`PosPage.vue`, solo con la disposición del móvil: en columna no es una capa)— contestan al contrato
  `erplora:back` de `base/frontend/lib/system-back.ts` con `useSystemBack` (`@erplora/ui/shell`): una pila de
  las capas abiertas (en el orden en que se abrieron, `flush: 'sync'`) y un solo escuchador en `window` mientras no
  está vacía; cada pulsación cierra la de arriba y llama a `preventDefault()`, y un atrás que otro ya tomó se deja.
  Solo cuentan las capas de la pantalla a la vista: otra app abierta desde ⠿ con el cajón o el ⋮ abiertos deja el TPV
  montado debajo (Ionic lo oculta con `ion-page-hidden`), y esa capa no se queda el atrás de la pantalla de encima.
  Una capa propia nueva del TPV se suma con `useSystemBack(abierta, cerrar)`. Tests: `system-back.test.ts` (de `@erplora/ui`),
  `ScreenMenu.test.ts`, `PosCart.test.ts`, `PosPage.phone.test.ts` y la e2e
  `tests/e2e/sale-pos-system-back.spec.ts` (el puente de la app simulado como en `shell-nav.spec.ts`).

### Lo que la ventana de ayuda no enseña

La ayuda del Hub (`base.help.get`) publica el primer apartado, el resumen de cada pantalla (lo que va antes de su
primer `####`; lo que cuelga de un `####` es detalle y no se publica) y, de cada flujo hecho con pantalla, su
título, sus pasos y «Si falla»: ahí no van nombres de código, incidencias, tamaños ni ids de flujo
(`tests/test_help_workbooks.py`). Lo que esas partes no dicen, y quien mantiene Ventas necesita:

- **Vender**: «Todos» pide los artículos de 100 en 100. Mientras los tiene todos, una categoría los filtra en el
  dispositivo, sin preguntar al servidor ni volver a pintar las baldosas: cada pregunta nueva reabre el flujo vivo de
  la pestaña y el servidor vuelve a correr todas las consultas de la pantalla, y en una tableta lenta eran segundos
  (hub#3487). Con más artículos de los que tiene, una categoría pide los suyos, también de 100 en 100. Lo que enseña
  otra pestaña de la tira (los menús y los servicios de «Todos», «Servicios») se queda en la misma rejilla, oculto.
  El buscador de productos y el de mesas buscan en el servidor; el total de la cuenta y el importe del cobro son los que calcula el servidor. El cajón del
  móvil deja la barra y el pie a la vista también en un teléfono de 320×568, y el botón de cliente se queda en su
  icono en uno de 320 px (hub#630).
- **Cobro**: la fila de «Entregado» tiene alto fijo y las teclas no se mueven bajo el dedo (hub#456). La fila que
  otra app añade al cobro (la propina, SALE-F39) la monta `CheckoutSteps.vue` por el nombre de su componente, con el
  contrato de `lib/checkout/steps.ts`; al repartir el cobro sigue montada para el cobro que se está tomando, y cada
  cobro tomado guarda lo que añadió cada paso, que este graba después con su posición.
- **SALE-F01**: con el móvil tumbado o una ventana de hasta 500 px de alto, el catálogo se desplaza con la página,
  con el botón flotante a la vista, y la cuenta tapa la barra de pestañas (hub#800); en un móvil de
  320×568 el importe del cobro sube junto al título (hub#630). No cuenta la ventana que baja el teclado del sistema
  (la app de Android encoge la ventana para él) con el mismo ancho y un campo de texto con el foco: en una tableta en
  horizontal la cuenta sigue en su columna mientras se escribe una cantidad (SALE-F10) o su título (hub#3499;
  `useTillLayout.ts`). El cobro pide el tique a la cola de Impresión en su
  misma transacción, y la orden de abrir el cajón si entró efectivo (PRINTING-F07, PRINTING-F13). Sin moneda no se
  pinta ninguna cifra porque no se sabe cuántos decimales tiene (en yenes, «Cobrar · 15,00» para 1.500 ¥, y
  «1500» entregados se cobrarían como 150 000; hub#936). El motivo de una cuenta sin valorar nombra la categoría
  fiscal con el nombre que le da Impuestos en el idioma de quien mira, nunca su clave (`service.generic`; hub#1123),
  y al aparcar la cuenta no se queda en el TPV vacío. Entre dos dispositivos gana el primero: si gana el cobro, el
  cambio que llegaba se rechaza con la misma frase; nunca entra en la venta una línea anulada o quitada ni se cobra
  otra cantidad u otro descuento del que guarda la cuenta.
- **SALE-F03**: el servidor rechaza los cobros que no suman el total al céntimo, y el efectivo en una venta de
  1.000 € o más con «Por ley, una venta de 1.000,00 € o más no se puede cobrar en efectivo, ni en parte. Cóbrala con
  tarjeta, Bizum o transferencia.». El límite mira la cuenta entera porque la ley suma los pagos en que se fracciona
  una operación (Ley 7/2012, art. 7.Uno.1, párrafo 2).
- **SALE-F04**: el servidor rechaza por cualquier vía la factura sin los tres datos y el tique por encima del
  límite. Un NIF extranjero sin tipo de documento es un 422 en su campo, y el NIF-IVA europeo lo comprueba el
  servidor. El país es un código ISO 3166-1, la misma lista que Facturación («UK» o «EL» no valen): otro es un 422
  en `customer_country`. Si Facturación rechaza el destinatario (422), el cobro no se graba, así que nunca queda una
  factura pendiente que no se podría emitir.
- **SALE-F08**: Caja se pregunta con `cash_register.session.current`; un rechazo o un fallo de Caja deja cobrar, y
  ese cobro sale entre los de fuera de turno (CASH_REGISTER-F17).
- **SALE-F09 y SALE-F14**: el importe del precio libre y el de un descuento fijo se leen en la moneda del negocio,
  así que esperan a que llegue (sin ella, «1500» yenes serían 150 000; hub#938). La frase de la aprobación sale de
  `approval_figures` con la cifra de la propia petición (BASE-F84); sin cifra (un cero), la de siempre
  («Descontar la cuenta por encima del máximo»), y la venta sin cuenta del asistente dice «Cobrar con un descuento
  del …» o «… de …». Lo aprobado queda en Empleados › Aprobaciones (BASE-F85). Sin el permiso ni la aprobación, el
  servidor rechaza la línea a precio libre por cualquier vía, también al cobrar directamente. Una petición de cobro
  de una cuenta que trae descuento se rechaza («El descuento de una cuenta abierta se pone en la propia cuenta, no
  al cobrar.») y la aprobación no dice esa cifra. El descuento de la cuenta es el `ticket_discount_amount` de la
  valoración del cobro.
- **SALE-F11 y SALE-F12**: el asistente y la API no pasan por la hoja, y Suplementos y Menús validan igual. Sin la
  app activa, un artículo con suplementos o un menú pedido por la API se rechaza («Suplementos no está activa en
  este negocio…», «Menús y combos no está activa en este negocio…»); uno sin suplementos entra como siempre.
- **SALE-F18**: anular dos veces una cuenta no hace nada la segunda; la cuenta vacía la elimina quien la monta, como
  Mesas al cerrar una mesa vacía (TABLE-F21).
- **SALE-F19**: sentar es TABLE-F12, abrir la cuenta de la mesa TABLE-F10, volver a sentar TABLE-F24 y soltar
  TABLE-F13.
- **SALE-F20**: «Enviar comanda (N)» se queda fija también en «Cuenta», la pestaña con la que se abre una cuenta (al
  tocar una mesa ocupada en Mesas, al cambiar de cuenta o al volver a abrir la app), en horizontal y en vertical
  (hub#1017). En el cajón del móvil, «Enviar comanda» y la llama se quedan fijos sobre el pie mientras dejan sitio a
  las pestañas y a una línea; en un móvil más bajo se desplazan con las líneas y «Cobrar» sigue a la vista, y lo
  mismo en la columna lateral de una pantalla igual de baja (hub#787). En la columna lateral, si la cabecera, las
  pestañas y «Enviar comanda» no dejan sitio a una línea entera (1024×600, 1024×700 o 1280×560), la columna se
  desplaza entera, en las dos pestañas, con «Enviar comanda» fija abajo; donde la línea cabe, la cabecera y las
  pestañas se quedan quietas y solo se desplazan las líneas (hub#820). Las dos pestañas se ven y se tocan enteras
  en cualquier tamaño (hub#1435). Seguir las rondas y marcar una urgente es KITCHEN-F19 y KITCHEN-F20.
- **SALE-F21 y SALE-F29**: el papel va a la cola de Impresión (PRINTING-F09 y PRINTING-F08). Sin moneda, la cuenta
  para la mesa nunca sale con una cifra supuesta (en yenes, 2.700 ¥ como «27,00»; hub#936). «Emitir ahora» pide a
  Facturación los documentos por nombre y con la sesión de quien lo pulsa; el reintento solo es INVOICE-F06. La
  cabecera del documento lleva el emisor del documento fiscal de la venta o, sin documento todavía, el que
  Facturación tenga hoy; la «Cabecera del recibo» se añade sin repetir lo que el emisor ya dice, y sin emisor ni
  cabecera sale el nombre con el que se dio de alta el negocio.
- **SALE-F22**: si un cobro es parcial o total lo dicen las líneas fijadas al abrir la hoja, no lo marcado al
  terminar. La cifra del botón con líneas marcadas es `sale.checkout.preview` de esas líneas, la misma petición
  que hace la hoja, nunca una suma de la pantalla: el descuento en % de la cuenta ya va dentro y el fijo solo
  cuando lo marcado cierra la cuenta.
- **SALE-F26**: «Cobrar» de la agenda lleva a `/sale/pos?order=<id>`. Enlazar una cita a una cuenta que ya no está
  abierta se rechaza, y a otra cuenta cuando ya tiene una abierta, con «Esa cita ya tiene una cuenta abierta: cobra
  esa (Cuentas abiertas).».
- **SALE-F27**: el bono que se gasta primero lo elige Servicios (SERVICE-F22); la sesión que deja de estar reservada
  al pasar un día es SERVICE-F25.
- **SALE-F28**: el filtro de total usa el lector de importes del Hub, como las demás listas (hub#1196).
- **SALE-F31**: el reintento lleva la misma clave del intento, que nace con la ventana, así que no devuelve dos
  veces.
- **SALE-F34**: un rechazo sin campo se quita con el primer cambio (hub#854); con todos los medios apagados,
  también el servidor acepta todos los que ofrece el TPV.
- **SALE-F35 y SALE-F36**: el motivo de un campo se quita al corregir ese campo aunque otro diga lo mismo
  (hub#888).
- **SALE-F38**: el precio propio de la profesional sigue a Fresha, Phorest y Timely. El precio reservado es el
  `booked_price` de la cita, y Ventas lo comprueba con Citas: la cita existe y la ve quien cobra, no está
  cancelada, no se presentó ni está cobrada, es de la clienta de la venta y reservó ese servicio a ese precio (uno
  menor, solo quien puede vender a precio libre); sin Citas en el negocio, un precio reservado es un precio libre,
  solo para quien tiene ese permiso. Ese rechazo es un 409 en su campo. Sin moneda, la baldosa nunca dice
  «Desde 65,00» para 6.500 ¥ (hub#936, hub#938); la categoría sin regla da el mismo motivo que SALE-F01 (hub#1123).

### Decisiones de plataforma

- **Lo suyo o todo** (`apps/sale/queries/ownership.py`): `SALES` declara de quién es una venta con
  `base.queries.ownership.Owned`. Es de la persona si la cobró (`created_by` es su usuario) o si se atribuyó a su ficha
  de Personal (`staff_id`; la ficha la dice Personal por su `own_records`, sin que Ventas la requiera). Quien no
  tiene `sale.view_all_sales` lee y toca solo esas (`SALES.visible(ctx)` y `visible_sale`, con el mismo 404
  `sale.sale_not_found` que una venta que no existe). Una llave de API lee como quien la creó
  (BASE-F125). Quien no tiene a nadie detrás (una automatización, la plataforma) no tiene «suyas»: alcanza las que
  le abre su permiso, como en Citas. Las cifras (`queries/figures.py`:
  el periodo, hoy, los 7 días y lo de cada profesional) suman `SALES.counted(ctx)`: el negocio entero solo con
  `sale.view_all_sales` y `base.view_business_totals`, y si no, las suyas, aunque abra las de todos una a una. Lo de
  cada profesional lee `SaleLine`, que no es de nadie: filtra sus líneas con `sale__in` sobre esas ventas, y las
  sesiones de bono fuera del cobro con `VOUCHER_SESSIONS` (las de su ficha). `tests/test_guardrails_ownership.py`
  prohíbe `Sale.objects` y `VoucherSession.objects` en los paquetes `queries` fuera de su lista cerrada, cada entrada
  con su motivo.
- **Permisos de dato** (BASE-F119, `live.sensitive`): `SaleOut.gift_total` y `PreviewOut.gift_total` llevan la marca
  `COSTS` y admiten nulo. live los da vacíos a quien no ve los costes en todas las puertas que los responden (la venta y
  su búsqueda por intento, el cobro, la anulación, «Emitir ahora» y la previsión del cobro), y el cobro los guarda igual
  porque lee el coste de cada línea con `recording_costs`. El aviso `sale.sale.completed` sigue llevando `gift_total`
  para las Automatizaciones, que solo abren el propietario y el administrador; Caja lee la venta y marca su propia
  copia. El cliente de un cobro nombrado por una referencia lo busca `find_customer` de Clientes, que solo casa el
  teléfono o el email con `base.view_customer_contact`; la lista de ventas busca en el número y en el nombre que guarda
  la venta, nunca en el contacto. `tests/test_guardrails_sensitive.py` cuenta `gift_total` y `total_gifts` como nombres
  de coste.
- **Ids sin clave ajena hacia apps fuera de `requires`** (precedente PLAN §20.5, `product_id`): la venta
  guarda `invoice_id` de Facturación y la línea `service_id`, `voucher_session_id`, `staff_id` y la
  cuenta `appointment_id`, como UUID opacos; Ventas requiere Facturación pero no Caja, Citas ni
  Servicios (Caja requiere Ventas: sería un ciclo). **Llamadas por nombre** a
  Facturación (`invoice.invoice.create_from_sale`, `.rectify_from_void`, `.rectify_from_refund`), Caja
  (`cash_register.session.current`), Servicios (`service.service.*`, `service.session.*`,
  `service.assignment.list`) y Citas (`appointment.appointment.get`, validación del precio reservado),
  con la sesión de quien vende, su permiso y su app activa, por la única puerta `call_app`: la de la plataforma
  (`base.operations.call`, BASE-F84) con el 409 propio de Ventas cuando esa app no está en el negocio
  (`sale.services_unavailable`, `sale.invoice_unavailable`…); lo que la otra app no acepta es el 422 de Ventas y,
  dentro de una escritura, corre en un savepoint. Lo que nombra el papel (`invoice.issuer.get`, `invoice.invoice.get`
  y `base.business.get`) se lee como la plataforma, porque quien vende lo imprime aunque no pueda leer Facturación; sin
  esa app, o apagada, el papel sale con la cabecera del recibo (SALE-F29). Ventas no lleva regla de permisos propia. Mesas (que
  requiere Ventas) solo desde la pantalla «Elegir mesa», también por el nombre de sus operaciones
  (`useLive`/`useCommand`), sin importar nada de `apps/table`.
- **Aprobación con el PIN de un responsable** (BASE-F84): `apps.py`
  `approvals` nombra toda orden del TPV cuyo permiso no tiene el empleado (`sale.sale.void`, `.refund`,
  `.complete_over_limit`, `sale.order.void_line`, `.void_ordered`, `.add_open_line`,
  `.set_discount_over_limit`, `.set_line_discount_over_limit`; mercado: Square, Toast, Lightspeed,
  Shopify «Approval required», Odoo, LS Central, Clover, StoreHub). `approval_figures`
  dice lo aprobado con la cifra de esa
  misma petición, como Square, Toast y Lightspeed («Discount 50% requires manager»): el porcentaje de
  `.set_line_discount_over_limit`; el porcentaje, el importe o los dos de `.set_discount_over_limit` y de
  `.complete_over_limit` (solo la venta sin cuenta los trae en la entrada: cobrar una cuenta dice la frase fija); el
  `unit_price` de `.add_open_line`. Gana la primera frase cuyos huecos se llenan todos (ni vacío ni cero); si ninguna,
  la de `approvals`. Anular, devolver, anular una línea y eliminar una cuenta no tienen cifra en el primer nivel de su
  entrada (el importe de una devolución va en sus medios de pago) y dicen la frase fija. Lo comprueba `base.E008` al
  arrancar; tests `apps/sale/tests/test_approvals.py::TestWhatIsApprovedWithItsFigure`. Eliminar una cuenta con algo pedido
  tiene su propia puerta, `sale.order.void_ordered` (permiso `sale.void_sale`): la de `sale.order.void`
  es `sale.add_sale`, porque la vacía la elimina quien monta cuentas (TABLE-F21), y la plataforma aprueba
  el permiso declarado de la orden. Lo que la orden aprobada pide a otras apps por `call_app` (la
  rectificativa de Facturación, las sesiones que devuelve Servicios) lleva el permiso de esa orden de la
  otra app, como cuando la hace el responsable, por la regla de la plataforma
  (`base.approvals.consequence_context`): solo mientras corre la orden aprobada y solo a lo que ella llama
  directamente; una consulta nunca, una orden de la propia Ventas nunca y otra orden del TPV con la misma
  marca de aprobación (la del turno del asistente) tampoco. Quien
  autorizó un descuento por encima del máximo o una línea anulada (`discount_approved_by`, `voided_by` de
  la línea) es el responsable que aprobó (`authoriser`, con `base.approvals.approval_of`); la venta anulada guarda quién la anuló y el
  registro de aprobaciones, quién la aprobó.
- **Dónde lee Ventas una sesión gastada fuera del cobro** (SALE-F28, SERVICE-F21, hub#770): Ventas la guarda en su
  propia tabla (`VoucherSession`) cuando Servicios se la dice (`sale.voucher_session.record`, sin ruta ni
  `requires` nuevo), igual que copia en la línea lo que vale la del cobro (`SaleLine.voucher_value`, hub#783). No la
  lee de Servicios al pedir las cifras: así la producción de un periodo no cambia si Servicios se apaga (como la del
  cobro, `test_a_session_keeps_counting_with_services_off`) y el informe no pide permisos de Servicios. El día es el
  del cobro (`apps.tax.queries.jurisdiction.business_today`), el mismo reloj que el de una venta, el del negocio. Una
  sesión nunca está en las dos: la del cobro no pasa por `service.grant.redeem`.

- **El código del tique para pedir la factura completa** (INVOICE-F04, hub#500): toda venta cobrada como tique
  tiene el suyo, `<número de la venta>-<firma>`, que calcula `apps.sale.queries.receipt_codes` (`receipt_code` y
  `sale_of_code`): la firma, doce caracteres en base32 de Crockford, es el HMAC-SHA256 del id de la venta con la
  clave secreta del servidor (y sus `SECRET_KEY_FALLBACKS` al leerlo). No se guarda: cada reimpresión da el mismo,
  también para las ventas de antes, y el cobro no escribe nada más. Vale cuatro años desde el cobro. Facturación
  lo resuelve en su página pública (`invoice.public.*`) pidiéndole a Ventas, por nombre, la consulta interna
  `sale.receipt_code.resolve` (solo el sistema, sin ruta): la venta del código, o ninguna, y si ha caducado. El papel del tique (SALE-F29) lo
  imprime solo si Facturación emitió su documento o lo va a emitir (`paper_code`, `receipt_code` de `SaleOut`): sin
  Facturación no hay página que abrir. La pantalla dibuja el QR de `<origen>/p/<primera etiqueta del host>/invoice/<código>`
  con `qrcode` (`composables/useReceiptClaim.ts`) y el papel espera a tenerlo antes de imprimirse; la impresora de
  tiques recibe la misma dirección del servidor (`receipt_url`: el host de la petición o, sin ella,
  `<negocio>.<HUB_BASE_DOMAIN>`) en `claim_qr_data`, con `claim_note` encima y el código en `claim_locator`, que la
  app del dispositivo ya pinta tras el pago. La decisión, con el mercado, en el WORKBOOK de Facturación
  («Decisiones», 22).

### Lo que NO hace, a propósito

- No guarda mesas ni clientes en la cuenta: el enlace cuenta–cliente es de Clientes y el de
  cuenta–mesa, de Mesas (`table.session.by_order`).
- No numera facturas ni habla con la AEAT: se las pide a Facturación en el mismo cobro; la AEAT es de
  VeriFactu.
- No mueve stock ni cuadra la caja: Inventario al oír la venta; Caja lee las ventas de cada turno.
- No habla con el datáfono ni con la báscula.
- No guarda propinas: son de la app Propinas (`tip`), que añade su paso al cobro (SALE-F39, TIP-F02). Tampoco
  tiene comensal por línea ni cursos con retención.
- No marca artículos como agotados («86»): es un dato del artículo, de Inventario; el TPV enseña en gris
  con «Agotado» lo que Inventario tiene agotado y no deja pedirlo (`sale.product_sold_out`), pero cobra lo
  que ya estaba pedido (SALE-F07, INVENTORY-F29).
- No reabre una venta cobrada ni cambia su tipo de documento.
- No reprecia una cuenta abierta: si el catálogo cambia, la cuenta conserva el precio con que se
  pidió.
- No edita, desactiva ni borra medios de pago.
- No marca la alergia en la cuenta entera ni la recuerda en la ficha del cliente (SALE-F41): va en el plato de quien
  la tiene, porque Cocina tiene que saber qué plato cuidar, y es un dato de salud, que guardado en la ficha pediría
  el consentimiento expreso del cliente.
- No obliga a preguntar por alergias antes de enviar la ronda: sería un paso más en cada comanda, también en las de
  quien no tiene ninguna.

### Lo que queda fuera

- **El plato de un menú dicho con palabras** (F12, hub#3364): la tarjeta lo dice con las palabras dichas («LEN»),
  no con el plato que encontrará Menús y combos, porque se busca dentro de su menú y la tarjeta aún no lee un dato
  con los de la línea que lo lleva. Un plato que no está en el menú, o que casa con varios, se rechaza al confirmar.
- **Marcar una cuenta «para llevar» en el TPV** (F12): la cuenta no tiene canal; un menú se cobra según
  su propio ajuste en Menús y combos («en el local» o «para llevar», COMBO-F09). Un menú «en el local»
  que el cliente se lleva no se parte por plato.
- **Enlazar a su venta un bono concedido sin decirla** (SERVICE-F14, hub#786): su línea sigue contando para quien
  lo vendió y sus sesiones, para nadie.
- **Vender un bono en el TPV** (SERVICE-F14) y, con ello, concederlo al cobrar y anularlo al anular o
  devolver su venta (el aviso «se vendió en esta venta y se anulará con ella»): toda línea necesita una categoría fiscal que
  un bono del catálogo no tiene. Mientras, se cobra a precio libre y
  se concede en Servicios.
- **El hueco de la devolución con el saldo del bono** («Quedan N sesiones · M tras esta devolución» y
  el aviso de bono caducado): la línea dice qué bono recibe la sesión; el saldo se
  ve en **Bonos vendidos** de Servicios.
- **«Elegir mesa» en el TPV, lo que no entra** (F19): preguntar los comensales al sentar (se sientan
  con los de la reserva o las plazas de la mesa y se corrigen en Mesas, TABLE-F14); trasladar, fusionar
  y dividir desde el TPV (están en el plano de Mesas, TABLE-F15–F17; tocar otra mesa con la cuenta ya
  sentada devuelve «Esa cuenta ya está en la mesa N.»); abrir la cuenta de una mesa ocupada tocándola
  (se abre desde el plano, TABLE-F11, o desde **Cuentas abiertas**); y el icono relleno `grid` del botón
  con mesa (no está registrado en `packages/ui`: se pinta `grid-outline` en color).
- **Cobrar con propina**: es la app Propinas (`tip`, su `WORKBOOK.md`), con el paso del cobro que pinta Ventas
  (SALE-F39, que lee los pasos de las apps encendidas con la consulta `sale.checkout.steps`), las
  dos parciales: falta lo añadido en cada cobro al repartir, y lo que queda va por las issues hijas de
  hub#562. Sin Propinas, la propina en efectivo se anota en Caja como «Entrada» (CASH_REGISTER-F05).
- **Los alérgenos de un suplemento**: la línea y las hojas del TPV ya enseñan los alérgenos del plato y la alergia
  del cliente (F40 y F41 hechos), y la tarjeta de Cocina resalta la alergia (KITCHEN-F32). La línea ya suma los de sus
  suplementos («+Queso» lleva leche) y los congela al pedirla; MODIFIER-F12 pasa a hecho con la hoja de suplementos
  del TPV, que enseña los de cada opción antes de añadirla: hub#1934.
