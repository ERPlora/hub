# Workbook — Inventario (app)
Prefijo: INVENTORY
Alcance MVP: transversal
Estado de la app: completa (2026-10-31)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `inventory`. Se escribe **antes** que el código: no
> se programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en
> verde. Lo que el producto todavía no ha decidido está en [Dudas abiertas](#dudas-abiertas).

## Para qué sirve y para quién

Inventario es el catálogo de lo que vendes con existencias: cada producto con su precio, su coste, su
categoría fiscal, su unidad de medida y cuántas unidades quedan. En el restaurante es la carta que
enseña el TPV; en la peluquería, los productos de venta. El stock baja solo al cobrar en Ventas, y cada
entrada o salida deja un movimiento que no se edita ni se borra.

### En detalle

Cada producto lleva su nombre, su SKU, su precio, su coste, su categoría fiscal, su unidad de medida y
cuántas unidades quedan.

- En el **restaurante** es **la carta**: los platos y las bebidas que el TPV enseña agrupados por
  categoría y que Cocina envía a su estación.
- En la **peluquería** son **los productos de venta** (champú, cera, tinte de reventa). Los
  servicios de la peluquería no viven aquí: viven en Servicios.

Cada cambio de stock (stock inicial, recepción, venta, anulación, recuento, baja) deja un
**movimiento** que no se puede editar ni borrar, y el saldo de cada producto se explica por ellos.

Quién la usa:

- El **administrador** y el **responsable** dan de alta y cambian productos y categorías, importan
  y exportan el catálogo, reciben mercancía, cuentan stock y guardan los ajustes.
- El **empleado** y el **cajero** solo consultan productos, categorías y movimientos.

Las ventas no se hacen aquí: el stock baja solo cuando Ventas cobra. Inventario **no es
obligatorio para vender**: sin él, el TPV cobra servicios y líneas a precio libre.

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó. De la referencia del restaurante se
adopta la carta por categorías, el control de stock por artículo y el recuento con motivo
([Lightspeed — Practice run checklist](https://resto-support.lightspeedhq.com/hc/en-us/article_attachments/360044738513))
y el «agotado» del artículo
([Square — disponibilidad](https://squareup.com/help/us/en/article/8495-beta-item-availability)),
pero no la cantidad restante en el TPV, que aquí no existe. Además:

- **Agotado («86») aparte de activo**: el artículo sigue en la carta con su interruptor encendido, el
  TPV deja de ofrecerlo y vuelve con un toque cuando hay otra vez: Square «Sold out», Toast «86»,
  Lightspeed «Unavailable», TouchBistro y Revel. Lo pone y lo quita una persona; ninguno lo quita solo
  al recibir mercancía.
- **La cifra de una categoría cuenta lo que se ve, agotados incluidos**: el TPV enseña lo agotado en
  gris y sin poder pedirlo ([Square](https://squareup.com/help/us/en/article/8430),
  [Toast](https://support.toasttab.com/en/article/86-an-Item),
  [Lightspeed](https://o-series-support.lightspeedhq.com/hc/articles/31329314792987),
  [SumUp](https://help.sumup.com/en-US/articles/WcT1PpyBZHREhzgn7Wstl)), y donde hay cifras siguen a lo
  que se enseña: WooCommerce solo deja fuera lo agotado de su cifra cuando lo oculta
  ([wc_recount_after_stock_change](https://wp-kama.com/plugin/woocommerce/function/_wc_term_recount)),
  y la queja de los foros es siempre una cifra que no cuadra con lo que se ve ([GeneratePress](https://generatepress.com/forums/topic/product-count-wrong-on-category-view/),
  [WoodMart](https://xtemos.com/forums/topic/out-of-stock-query-and-products-issue/),
  [Shopify](https://community.shopify.com/t/some-products-only-visible-when-customising-collection-page-not-front-end/373545)).

- **Control de stock por artículo, con un valor por defecto del negocio**: Square «Track stock»,
  Odoo «Track Inventory», Business Central, Shopify «Track quantity», WooCommerce «Manage stock».
- **Importar con mapeo de columnas, ensayo e informe antes de crear nada**: el «Test import» de
  Odoo, el mapeo con columnas obligatorias de WooCommerce y Lightspeed, y el resumen de Shopify.
- **Borrar una categoría desvincula sus artículos; no los borra ni lo impide**: Shopify,
  WooCommerce, Square, Lightspeed, Toast y Vagaro.
- **El orden de las categorías del TPV se cambia en una vista aparte con la lista entera, arrastrando cada una a su
  sitio, y se guarda de una vez** (F37): Square, con «Rearrange» en Categorías
  ([comunidad de Square](https://community.squareup.com/t5/Online-Store/How-to-manually-reorder-categories-in-Square-Online-after-UI/td-p/823489)),
  Toast, con «Set menu display order» y el asa de seis puntos
  ([Toast](https://support.toasttab.com/en/article/Creating-Menus-Groups-and-Items-in-the-Menu-Builder)), Clover,
  arrastrando en Inventario › Categorías
  ([Menufy sobre Clover](https://support.menufy.com/hc/en-us/articles/10368801455629-Sorting-Categories-Items-and-Modifiers-in-the-Clover-Inventory)),
  que en su API guarda el orden de todas de una vez
  ([Clover](https://docs.clover.com/reference/categoryupdatecategorysortorders)), Odoo, arrastrando las categorías
  del TPV en su configuración
  ([foro de Odoo](https://odoo.com/forum/help-1/change-sequence-of-the-products-listed-in-pos-frontend-266208)),
  SumUp, que sube y baja cada categoría en su lista
  ([SumUp](https://help.sumup.com/en-GB/pos/articles/75000046280-products-how-to-change-the-order-of-a-category-in-the-product-list-)),
  Zettle, que ordena sus páginas donde las crea
  ([Zettle](https://paypal.com/uk/cshelp/article/what-is-zettle-pos-HELP1056)), y Shopify, que solo deja arrastrar
  con el orden manual elegido, nunca sobre una lista ordenada por otra cosa
  ([Shopify](https://help.shopify.com/en/manual/products/collections/collection-layout)). Arrastrar lleva al lado
  «Subir» y «Bajar», como en Menús: WCAG 2.5.7 pide poder hacerlo sin arrastrar
  ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)).
- **Un menú o un pack mueve el stock de sus componentes, nunca el suyo**: el kit de Odoo, Shopify
  Bundles, WooCommerce Product Bundles y Square.
- **Libro de movimientos que no se edita y recuento absoluto con motivo**; **cantidades exactas
  con un escalón por unidad** (fracciones exactas, como SAP).
- **La categoría fiscal se elige por su tipo** («Producto — general · 21 %»), como Square,
  Lightspeed, Odoo y Holded.
- **La unidad de un producto con stock no se cambia**: Odoo lo impide en cuanto el producto tiene
  movimientos; aquí basta con que su stock sea cero.
- **La foto del artículo en la baldosa del TPV y, sin foto, sus iniciales sobre un color**: Square (la
  imagen del artículo o, sin ella, su color y su abreviatura), Loyverse (imagen, o color y forma) y
  Shopify POS (la imagen del producto en la rejilla). La foto se elige de la librería de ERPlora o se
  sube desde la ficha, y viaja en la copia del negocio.

## Antes de empezar

- **Impuestos** es imprescindible: cada producto apunta a una categoría fiscal suya. Para activar
  Inventario hace falta Impuestos, y no se puede desactivar Impuestos mientras Inventario esté
  activo. De fábrica, Impuestos trae las categorías de España.
- **Ventas** no depende de Inventario. Con las dos activas, el TPV vende desde este catálogo y la
  venta baja el stock (INVENTORY-F21). **Cocina** sí necesita Inventario: decide qué va a cada
  estación por producto y por categoría.
- **Impresión**, solo para la etiqueta del código de barras: una impresora con la función
  «Etiqueta» (INVENTORY-F25).
- Al activar Inventario, el negocio recibe las unidades de medida (unidad, kilo, gramo, tonelada,
  litro, mililitro, minuto y hora), y la lista «Termina de configurar tu negocio» pide el primer
  producto (INVENTORY-F28).

Configuración inicial, paso a paso:

1. En **Inventario → Ajustes** decide «Controlar stock» y «Permitir vender sin stock»
   (INVENTORY-F19). Lee antes lo que hace de verdad cada uno.
2. Carga la carta o el catálogo: con la plantilla de tu sector (INVENTORY-F12), con un CSV
   (INVENTORY-F09) o a mano (INVENTORY-F01).
3. Crea las categorías que agrupan la carta en el TPV (INVENTORY-F06) y asígnalas
   (INVENTORY-F08).
4. Comprueba que ningún producto sale «Sin configurar» (INVENTORY-F05).
5. Da el stock de partida con «Contar stock» (INVENTORY-F14) o con el «Stock inicial» del alta: los
   dos dejan su movimiento.
6. Haz una venta de prueba y comprueba en **Movimientos** que el stock bajó (INVENTORY-F21).

## Pantallas

Inventario tiene cinco pestañas, en la barra de abajo: **Panel**, **Productos**, **Movimientos**,
**Categorías** y **Ajustes**. El lanzador de apps y «Mis apps» abren el Panel. Todas se ven con solo poder ver productos, salvo Ajustes (abajo); lo que una persona no puede hacer no
aparece en pantalla, y además la app lo rechaza aunque alguien lo intente por otra puerta (el asistente
o la API).

### Panel
Las cifras del stock de un vistazo: «Productos seguidos» (los que llevan control de stock), «En stock»,
«Agotados», «Stock bajo» y «Valor de existencias», a coste, que solo sale a quien ve los costes (el propietario,
el administrador y el encargado). Toca una de las cuatro primeras para ir a
Productos. Debajo, la tabla «Productos con stock bajo», del que menos tiene al que más, con el umbral de
cada uno. Se pone al día sola con cada venta y cada movimiento.

#### Detalle
Cifras de arriba: «Productos seguidos», «En stock», «Agotados», «Stock bajo» y «Valor de
existencias» («a coste»). Las cuatro primeras llevan a Productos, y «Agotados» y «Stock bajo» llevan la marca «Por
reponer» si no son cero. Si hay artículos con control de stock sin coste, la nota «N producto(s) sin coste registrado: el valor mostrado es parcial». Quien no ve los
costes no tiene ni el valor ni la nota.
Debajo, la tabla «Productos con stock bajo» (Nombre, SKU, Stock, Umbral), 5 por página.
Vacía: «Sin productos en stock bajo.». Cargando: «Cargando…». Error: «No se pudieron cargar las
métricas del inventario.» y el aviso de la tabla con «Reintentar».

### Productos
Tu catálogo: cada producto con su foto, su nombre, su SKU, su precio, su stock y si está a la venta.
Búscalo por nombre o SKU y fíltralo por precio, stock o estado. Con **+** das de alta un producto y con
«Editar» lo cambias; desde cada fila recibes mercancía, cuentas el stock, das de baja lo que se rompe o
se pierde, lo marcas agotado o lo eliminas. Tocar la fila abre su ficha, con el código de barras para
imprimir su etiqueta. La barra de la tabla importa el catálogo desde un CSV o un Excel y lo descarga en Excel, PDF
o CSV.

#### Detalle
Tabla con Nombre, SKU, Precio (con la cantidad a la que se refiere si no es por una unidad: «32,00 € / kg»,
«6,50 € / 100 g»), Stock («—» en un artículo sin control de stock) y Estado: un
interruptor activo/inactivo, «Sí»/«No» para quien no puede cambiar productos, o la marca «Sin
configurar · Falta la categoría fiscal», con su icono y «Sin configurar» siempre a la vista y el motivo acabado en
«…», con el texto entero al pasar el ratón; a su lado, la insignia roja «Agotado» si el artículo está agotado. Buscador «Buscar
producto…» por nombre o SKU, sin distinguir mayúsculas ni tildes («cafe» encuentra «Café con leche»); orden por columna; filtros por nombre, SKU, precio desde/hasta, stock
desde/hasta y estado («Sí», «No», «Sin configurar», «Agotado»): un extremo que no se puede leer lo dice debajo
de su campo, con las mismas palabras que el precio del producto («Esto no es un importe…», «Este importe no
puede ser negativo.», «Esto no es una cantidad…» o las dos lecturas de «1.250», también en el stock), y no filtra; 50 por página.
Es la misma tabla en el teléfono: el nombre se ve siempre y las columnas que no caben salen de la tabla (primero el
SKU; el stock, la última) y se ven al abrir la fila con su flecha, cada dato con su nombre delante («SKU QA-AGUA-01»,
«Precio 1,50 €»).

Botones de la tabla: **+** (dar de alta), **Importar** (un CSV o un Excel) y **Descargar** (Excel, PDF o CSV),
cada uno solo para quien tiene ese permiso. Por fila, a la vista: «Recibir stock» y «Contar stock» (con permiso de stock y
solo en productos físicos) y «Editar». En el menú «⋮»: «Detalles» (la misma ficha que abre tocar la
fila), «Dar de baja stock» (además, solo en artículos con control de stock), «Marcar agotado» o, si
ya lo está, «Volver a poner a la venta», «Ocultar de la página web» o, si ya lo está, «Mostrar en la página web»
(estos dos pares, para quien puede cambiar productos) y «Eliminar». Tocar la
fila abre la ficha. Si la fila no tiene sitio, salen columnas de la tabla, nunca sus botones.

El **+** y «Editar» abren el panel lateral del formulario: Nombre, SKU (al crear, con la nota «Déjalo vacío
para numerarlo solo (10000, 10001…).»; bloqueado al editar: «El SKU es la identidad del producto: no se edita»), Precio, «Coste (<moneda>)», «Stock inicial» (solo al
crear), «Umbral stock bajo», «EAN-13», «Descripción», «Tipo» («Físico» o «Servicio», solo al
crear), el interruptor «Controlar stock de este artículo» con su nota, «Unidad de medida», «Peso aproximado
por caja (kg)» (solo con una unidad de peso), «Categoría fiscal» («Elige una categoría fiscal»), «Categorías» (si hay alguna), el interruptor «Mostrar en la página web»
(encendido en un alta) y los campos propios del negocio (INVENTORY-F40), y «Guardar» / «Guardar cambios» («Guardando…»). Si al pulsarlo falta el nombre o la categoría
fiscal, cada uno sale marcado («Rellena este campo.»).

La foto del artículo (INVENTORY-F30 a F32): la tabla lleva delante del nombre, en su misma celda, la
miniatura de la foto o, sin foto, el icono de Inventario; la ficha la enseña arriba, más grande. Para quien puede cambiar productos, el formulario lleva al final «Foto»: la foto (o
las iniciales y «Sin foto: se ven sus iniciales»), «Elegir de la librería» y «Subir foto» si no tiene, o
«Cambiar» y «Quitar foto» si la tiene, y la nota «JPG, PNG o WebP de hasta 2 MB». La ventana «Librería de
imágenes» enseña «Cargando imágenes…» mientras busca, «Ninguna imagen coincide con tu búsqueda. Prueba con
otra palabra o sube una foto.» si no encuentra nada y «No se pudo cargar la librería de imágenes.» con
«Reintentar» si falla; abajo, «Subir foto». Mientras sube la foto, el botón dice «Subiendo foto…».

Vacía: «Sin productos». Cargando: «Cargando…». Error: el aviso de la tabla con «Reintentar». Un
rechazo del formulario sale dentro del panel; el de una acción de fila, en un aviso que flota y se va solo, sin mover la tabla.

#### Ficha del producto
Ventana con el nombre del producto: SKU, Precio (con la cantidad a la que se refiere si no es por una unidad:
«32,00 € / kg»), Stock, Estado («Sí · Agotado» si está agotado) y «Página web»
(«Visible» u «Oculto»), los campos propios del negocio; el
código de barras del SKU en una placa blanca con el SKU debajo; «Imprimir código de barras» y, con
permiso de stock y en un producto físico, «Recibir stock» y «Contar stock», y «Dar de baja stock» si
el artículo controla su stock; con permiso para cambiar productos, «Marcar agotado» o «Volver a poner
a la venta». Un fallo al imprimir o al marcar sale dentro de la ventana.
La ficha se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.
Un enlace a un producto que ya no existe dice «Este producto no existe en este hub.» y deja la lista.

#### Recepción
Ventana «Recepción — <producto>»: «Stock actual», «Cantidad recibida», «Coste unitario (<moneda>)» y
«Registrar recepción». Un rechazo sale dentro de la ventana.

#### Recuento
Ventana «Recuento — <producto>»: «Stock actual», «Diferencia» (en cuanto hay cifra), «Stock
contado», «Motivo (obligatorio)» y «Aplicar recuento», que marca lo que falta («Rellena este campo.»). Un rechazo
sale dentro de la ventana.

#### Baja
Ventana «Baja — <producto>»: «Stock actual», «Cantidad que se da de baja», «Motivo (obligatorio)»,
con la ayuda «Merma, rotura, consumo propio…», y «Dar de baja», que marca lo que falta. Un rechazo sale dentro
de la ventana.

#### Importar productos
Tres ventanas seguidas:

1. «Revisa la importación»: un desplegable por columna del fichero («No importar» o el campo;
   Nombre y SKU llevan asterisco), «Primeras {n} filas de {total}», el resumen «{ready} filas
   listas · {failed} con problemas» con hasta 10 motivos, e «Importar {n} productos» y
   «Cancelar»; con una sola fila o un solo producto, en singular («Primera fila de {total}», «1 fila
   lista», «Importar 1 producto»).
2. Si hace falta, «Categorías fiscales del CSV»: un bloque por texto fiscal no reconocido (o
   «Filas sin categoría fiscal») con «Elegir» / «Crear» / «Omitir», y «Confirmar e importar».
3. Mientras crea, encima de la tabla: «Importando {done}/{total}…» con «Parar». Al final,
   «Resultado de la importación»: «Filas», «Creadas», «Omitidas (ya existían)», «Fallidas», una
   línea por fila fallida («Línea N · SKU — motivo») y «Copiar informe».

### Movimientos
El historial de cada entrada y salida de stock, la más reciente primero: la fecha, el producto, el tipo
(una recepción, una venta, un recuento, una baja…), la cantidad con su signo, el saldo que quedó, el
motivo y la referencia, que en una venta es el número de su tique o de su factura. Es solo de lectura:
un movimiento no se edita ni se borra. Busca por producto, SKU o número de tique y filtra por tipo.

#### Detalle
Tabla de solo lectura: Fecha, Nombre, SKU, Tipo («Inicial», «Recepción», «Venta», «Anulación»,
«Recuento», «Baja», «Devolución»), Cantidad (con signo), Saldo, Motivo y Referencia (en una venta, el número
de su tique, su factura o la propia venta). Buscador por producto, SKU, referencia o número de
tique; filtros por Tipo y por Referencia; más recientes primero; 50 por página.

Vacía: «Todavía no hay movimientos. Aparecen al usar Recibir stock o Contar stock en un producto de
Productos, y con cada venta.». Sin coincidencias: «Ningún movimiento coincide con la búsqueda o los
filtros. Una venta se encuentra por el número de su tique, factura o venta.». Error: el aviso de la
tabla con «Reintentar».

### Categorías
Las categorías que agrupan los productos en el TPV, cada una con cuántos productos activos tiene (los
agotados también cuentan). Con **+** creas una, tocando la fila la editas y «Eliminar» la borra sin
borrar sus productos: solo dejan de estar en ella. La barra de la tabla importa las categorías desde un CSV o un
Excel y las descarga en Excel, PDF o CSV.

#### Detalle
Tabla con Nombre, Slug y Productos (cuántos activos tiene, agotados incluidos: la misma cifra que la
tira de categorías del TPV, que también los enseña); buscador «Buscar categoría…»; 25 por página; **Importar** (CSV o
Excel) y **Descargar**. Abre en el orden del TPV: la posición de cada categoría y, a igual posición, el nombre. El
botón «Ordenar categorías» (solo el icono, con su nombre como etiqueta y título) abre la ventana que ordena
la tira entera (F37): sale a quien puede cambiar categorías y cuando hay dos o más. El **+** y la fila (o «Editar») abren el panel: Nombre, «Slug»
(«opcional»), «Tipo de IVA / Impuesto» («— (por defecto)» o una categoría fiscal), «Cancelar
edición» y «Guardar» / «Guardar cambios». «Eliminar» abre «Eliminar categoría» con lo que va a
pasar y «Eliminar y desvincular» / «Cancelar». Vacía: «Sin categorías.». Cargando: «Cargando…».
Una categoría se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

### Ajustes
Cómo lleva el stock tu negocio: «Controlar stock», si los artículos llevan su stock salvo los que decidan
otra cosa; «Permitir vender sin stock», si una venta puede dejar el stock en negativo; y el «Umbral de
stock bajo» que toma un producto creado sin el suyo. Solo la ve quien puede gestionar los ajustes del
inventario: de fábrica, el administrador y el responsable.

#### Detalle
Cabecera «Inventario» con «Permitir vender sin stock», «Umbral de stock bajo» (con su explicación)
y «Controlar stock», y «Guardar». La ve y la guarda quien puede gestionar los ajustes del
inventario: de fábrica, el administrador y el responsable. Al empleado y al cajero no se les enseña
la pestaña; si escriben su dirección, ven «Sin acceso» (BASE-F118). Cargando: «Cargando ajustes…».
Error: «No se pudieron cargar los ajustes.» con «Reintentar», nunca los valores de fábrica como si
fueran los del negocio.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» (en Ajustes, «Cargando ajustes…») mientras llega el primer resultado. |
| Vacío | Productos: «Sin productos»; Movimientos: «Todavía no hay movimientos. Aparecen al usar Recibir stock o Contar stock en un producto de Productos, y con cada venta.»; Categorías: «Sin categorías.»; Panel: «Sin productos en stock bajo.». Con búsqueda o filtros sin resultado, la tabla dice que nada coincide. |
| Error | Panel: «No se pudieron cargar las métricas del inventario.»; Ajustes: «No se pudieron cargar los ajustes.»; las tablas, su aviso con «Reintentar». Un rechazo de una acción sale en su ventana, junto a su campo, o en un aviso que flota, sin mover la tabla. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26) en lugar de la pantalla. |
| Sin permiso | No aparece lo que no puede hacer (ni **+**, ni importar o exportar, ni las acciones de stock, ni el interruptor: «Sí»/«No»); Ajustes no sale y su dirección dice «Sin acceso» (BASE-F118); si pierde el permiso con Ajustes abierto, los campos se bloquean con «No tienes permiso para cambiar estos ajustes. Pídeselo a un administrador si lo necesitas.». |

## Cambios sin guardar en Android

En las ventanas de categoría y de movimientos de stock (recibir, recuento y merma), el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); el alta y la edición de producto preguntan igual (INVENTORY-F01, INVENTORY-F02).
En el alta y la edición de producto preguntan lo mismo, también en el navegador, «Cancelar» («Cancelar edición»), la «×» del panel,
Escape y tocar fuera del panel (hub#1023).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| | **Catálogo** | |
| INVENTORY-F01 | Dar de alta un producto | hecho |
| INVENTORY-F02 | Editar un producto | hecho |
| INVENTORY-F03 | Activar y desactivar un producto | hecho |
| INVENTORY-F04 | Eliminar un producto | hecho |
| INVENTORY-F05 | Revisar los productos que no se pueden vender por falta de IVA | hecho |
| INVENTORY-F06 | Crear y editar una categoría | hecho |
| INVENTORY-F07 | Eliminar una categoría | hecho |
| INVENTORY-F08 | Agrupar productos en categorías para el TPV | hecho |
| INVENTORY-F29 | Marcar un artículo como agotado | hecho |
| INVENTORY-F34 | Recuperar un producto eliminado | hecho |
| INVENTORY-F35 | Declarar los alérgenos de un producto | hecho |
| INVENTORY-F36 | Mostrar u ocultar un producto en la página web | hecho |
| INVENTORY-F37 | Ordenar las categorías del TPV | hecho |
| INVENTORY-F38 | Traducir un producto o una categoría para la carta pública | no hecho — el nombre y la descripción se guardan en un solo idioma (hub#2312) |
| INVENTORY-F39 | Bajar el stock al entregar un pedido de venta | hecho |
| INVENTORY-F40 | Rellenar los campos propios del negocio en un producto y buscar por ellos | hecho |
| | **Importar y exportar** | |
| INVENTORY-F09 | Importar productos desde un CSV o un Excel | hecho |
| INVENTORY-F10 | Importar categorías desde un CSV o un Excel | hecho |
| INVENTORY-F11 | Descargar el catálogo en CSV para volver a importarlo | hecho |
| INVENTORY-F12 | Cargar la carta de una plantilla del sector | hecho |
| | **Stock** | |
| INVENTORY-F13 | Recibir mercancía | hecho |
| INVENTORY-F14 | Contar el stock de un producto | hecho |
| INVENTORY-F15 | Dar de baja stock sin venta (merma, rotura, consumo propio) | hecho |
| INVENTORY-F16 | Consultar el historial de movimientos | hecho |
| INVENTORY-F17 | Ver el panel y los productos con stock bajo | hecho |
| INVENTORY-F18 | Avisar cuando un artículo cruza su mínimo | hecho |
| INVENTORY-F19 | Ajustar el inventario | hecho |
| INVENTORY-F20 | Decidir qué artículos llevan control de stock | hecho |
| | **Con otras apps** | |
| INVENTORY-F21 | Bajar el stock al cobrarse una venta | hecho |
| INVENTORY-F22 | Bajar el stock de los componentes de un menú o un pack | hecho |
| INVENTORY-F23 | Reponer el stock al anularse una venta | hecho |
| INVENTORY-F24 | Reponer el stock de una devolución | hecho |
| INVENTORY-F25 | Imprimir la etiqueta del código de barras | hecho |
| INVENTORY-F26 | Vender al peso o por medida: unidades y escalón | hecho |
| INVENTORY-F27 | Entregar el catálogo al TPV, a Cocina y a Menús | hecho |
| INVENTORY-F28 | Completar el primer paso «Tu catálogo» | hecho |
| | **Foto del artículo** | |
| INVENTORY-F30 | Elegir la imagen de un artículo desde la librería | hecho |
| INVENTORY-F31 | Subir una foto propia del artículo | hecho |
| INVENTORY-F32 | La foto en la ficha del TPV | hecho |
| INVENTORY-F33 | Las fotos viajan en el blueprint | hecho |

Todos los flujos son comunes a los dos verticales (restaurante y peluquería).

### INVENTORY-F01 Dar de alta un producto
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En **Productos**, pulsa **+**: se abre el panel del formulario, con el cursor en Nombre; si mientras
   se abre ya has entrado en otro campo, el cursor se queda donde estás y lo que escribes va ahí.
2. Escribe Nombre y Precio. El SKU es opcional («Déjalo vacío para numerarlo solo (10000, 10001…).»): vacío,
   el producto recibe el siguiente número propio del catálogo, a partir de 10000 (uno más que el mayor de 5 a 9
   cifras que ya tenga un producto, también uno eliminado; un código de barras usado como SKU no cuenta), y ese
   número es su SKU para siempre, como uno escrito. Lo hace también el asistente o la API si no lo dicen. El
   precio admite «2,20», «1.234,56» o lo que se pegue de la
   pantalla; al salir del campo se reescribe en el formato del negocio. Son opcionales «Coste
   (EUR)» (en la moneda del negocio: «Coste (PLN)» en Polonia), «Stock inicial», «Umbral stock bajo» (vacío, el de los ajustes de Inventario), «EAN-13» y «Descripción».
3. Elige «Tipo» («Físico» o «Servicio»), la «Unidad de medida» («Unidad (ud)» de entrada) y la
   «Categoría fiscal». Cada categoría fiscal dice su tipo («Producto — general · 21 %», «… ·
   exento») y no hay ninguna elegida de antemano.
4. En un producto físico, el interruptor «Controlar stock de este artículo» sale encendido o no según el
   ajuste del negocio, con la nota «Sigue el ajuste del hub». Tocarlo fija la decisión para este
   artículo.
5. Si hay categorías, busca en «Categorías» las que agrupan el producto en el TPV y elígelas una a
   una: cada una sale debajo del campo, con su botón para quitarla.
6. Pulsa «Guardar» («Guardando…»). El panel se cierra y el producto sale en la tabla con Estado
   «Sí».
7. Con algo escrito o elegido sin guardar (la foto también), ni «Cancelar», ni la «×» del panel, ni Escape, ni
   tocar fuera del panel, ni en la aplicación de Android el botón atrás del móvil, lo cierran: preguntan
   «¿Descartar los cambios?» («Lo que has escrito en esta ventana no se ha guardado.»). «Seguir editando»,
   o atrás otra vez, deja el panel con lo escrito; «Descartar cambios» lo cierra sin guardar nada y sin
   volver a preguntar. Con el panel como se abrió, cualquiera de ellos lo cierra sin preguntar.
Entra: las categorías fiscales y su tipo, de Impuestos; las unidades de medida y las categorías de
producto, de Inventario.
Sale: el producto, activo y enlazado a las categorías marcadas, en un solo paso: o se guarda
entero o no se guarda nada. Si se dio stock inicial, queda en **Movimientos** como «Inicial».
Inventario avisa a las demás apps de que hay un producto nuevo: Ventas lo ofrece en la rejilla del
TPV y el paso «Tu catálogo» de la puesta en marcha queda hecho (INVENTORY-F28). Por el asistente o la API
se puede dar de alta ya desactivado, fuera del TPV hasta que se active (INVENTORY-F03), como vuelve uno
que estaba desactivado al recuperarse desde una copia aparte (BASE-F114). Una copia de seguridad o una plantilla de
«Datos y copias» (BASE-F35) guarda qué productos son «Servicio», y al cargarla (BASE-F31) lo siguen siendo.
Si falla: si falta el Nombre o la categoría fiscal al pulsar «Guardar», cada uno lo dice en su campo («Rellena este
campo.») y no se guarda nada. «Guardar» está apagado mientras el negocio no
haya dicho todavía su moneda: el precio y el coste se leen en ella, y sin ella «1500» yenes se guardaría
como 150 000; hasta entonces, salir del precio o del coste lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella. Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Guardar» se enciende. Sin categorías
fiscales sale «Todavía no hay categorías fiscales. Créalas en Impuestos: un producto no se puede
vender sin saber cómo tributa.». Un importe ilegible: «Esto no es un importe. Escribe una cifra,
por ejemplo 12,50.» o «Este importe se puede leer de dos maneras…»; uno negativo: «Este importe no puede ser
negativo.». Una cantidad que no encaja en
la unidad: «La cantidad no respeta el incremento permitido para esta unidad: usa múltiplos de …». Un SKU que ya tiene
otro producto vivo: «Ese SKU ya existe en el catálogo»; un EAN-13 repetido: «Ese EAN-13 ya lo tiene
otro producto del catálogo». Una categoría fiscal que ya no está en Impuestos se rechaza, también si
llega por el asistente o la API. Todo rechazo sale dentro del panel y no se guarda nada. Si al pulsar «Guardar» el primer campo marcado ha quedado fuera de la vista (el panel bajado hasta el final), el panel sube hasta él, también cuando lo marca el propio panel sin enviar nada (un precio negativo). El motivo de un campo se quita en cuanto se corrige ese campo, y vuelve si el siguiente intento también se rechaza. El coste solo lo escribe
quien ve los costes: un alta con coste de quien no los ve, por el asistente o la API, se rechaza como una operación
sin permiso y no se guarda nada; sin coste, el producto se da de alta con coste 0.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el producto se creó. Si
vuelves a guardar no se duplicará.»; al volver a pulsar «Guardar», si ya se había creado, se queda ese, con su SKU y su
stock inicial, y sigue con la foto si la hay. Si antes se cambia algo y ya se había creado, no se crea otro: «El producto
Cuaderno ya está creado, tal como estaba antes de tus últimos cambios. Búscalo en Productos: si vuelves a guardar, saldrá
otro.».
Implicados: SALE-F01, TAX-F01, TAX-F19, BASE-F05, BASE-F31, BASE-F35, BASE-F119, BASE-F114 (el personal de ERPlora recupera desde una copia aparte
los productos que el negocio ya no tiene en absoluto, cada uno por esta misma alta; uno eliminado vuelve el mismo,
INVENTORY-F34)

### INVENTORY-F02 Editar un producto
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En **Productos**, pulsa «Editar» en la fila (o toca la marca «Sin configurar»): se abre el panel
   «Editando producto — Café con leche» con los datos actuales.
2. Cambia lo que haga falta. El SKU está bloqueado («El SKU es la identidad del producto: no se
   edita»). El stock no se edita aquí: se recibe con «Recibir stock» o se cuenta con «Contar stock».
   El «Tipo» y el «Stock inicial» no salen.
3. Pulsa «Guardar cambios». Con un cambio sin guardar, «Cancelar edición», la «×», Escape, tocar fuera del panel
   y, en la aplicación de Android, el botón atrás preguntan antes, como en el alta, y
   «Descartar cambios» lo deja como estaba; sin cambios, cierran el panel.
4. La fila enseña los datos nuevos.
Entra: el producto tal como está guardado; las categorías fiscales, de Impuestos; las unidades y
las categorías de producto.
Sale: el producto cambiado, con sus categorías, en un solo paso. Inventario avisa del cambio y de
cada categoría añadida o quitada. El precio nuevo vale para lo que se añada a una cuenta desde
ahora: una cuenta abierta conserva el precio de cuando se pidió (lo decide Ventas).
Si falla: los mismos rechazos que el alta, dentro del panel, y no se guarda nada. Con el nombre borrado, o con
la categoría fiscal que Impuestos desactivó todavía puesta, «Guardar cambios» marca ese campo,
como en el alta.
Pedido al asistente, un producto que el negocio no tiene, o un nombre que vale para varios, no saca tarjeta: el
asistente dice cuál no está o pregunta cuál es (como en toda acción de Inventario, ver «Servicios»).
La categoría fiscal no se puede vaciar: el campo no tiene opción vacía. La unidad de un producto con stock no se cambia: «No se puede cambiar la unidad de
un producto con stock. Cuenta su stock a cero y cámbiala después.». Cambiar el coste es de quien ve los costes: a
quien no los ve se le rechaza como una operación sin permiso, y el resto de un cambio sin coste se guarda.
Si al abrir el panel no se pueden leer la moneda del negocio, las categorías fiscales o las categorías, cada campo lo
dice con el motivo, también mientras la conexión se recupera sola; la moneda, además, con «Reintentar». Lo guardado del
producto no se pierde: al guardar solo se envía lo que se ha cambiado.
Implicados: SALE-F01, TAX-F01, TAX-F19, BASE-F05, BASE-F119, INVENTORY-F38

### INVENTORY-F03 Activar y desactivar un producto
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En **Productos**, toca el interruptor de la columna Estado de la fila.
2. Apagado, el producto pasa a «No»; encendido, a «Sí». Un producto «Sin configurar» no tiene
   interruptor hasta que tenga categoría fiscal.
Entra: el producto.
Sale: el producto activo o inactivo; Inventario avisa del cambio. Inactivo, deja de salir en el TPV
y en el catálogo de venta, en las cifras del Panel, en la lista de stock bajo y en el número de
productos de cada categoría. Sigue en Productos y en sus movimientos.
Si falla: el motivo sale en un aviso que flota («No se pudo actualizar el producto» o el que dé la
app). Sin permiso de cambio se ve «Sí»/«No» sin interruptor.
Implicados: SALE-F01

### INVENTORY-F04 Eliminar un producto
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En **Productos**, pulsa «Eliminar» en la fila.
2. La ventana «Eliminar producto» dice, por ejemplo, «Café con leche (CAF-01) — sale del catálogo y
   del TPV. Sus movimientos de stock y sus ventas se conservan».
3. Pulsa «Eliminar» (o «Cancelar»). La fila desaparece.
Entra: el producto elegido.
Sale: el producto queda eliminado e inactivo, fuera de todas las listas y del TPV. Su SKU y su
EAN-13 quedan libres para otro producto. Sus movimientos siguen en **Movimientos** con su nombre.
Inventario avisa de que el producto ya no está. No mira si tiene stock ni si está en una cuenta
abierta: Ventas rechaza al cobrar la línea de un producto que ya no está en el catálogo.
Si falla: «No se pudo eliminar el producto» (o el motivo) en un aviso que flota.
Implicados: SALE-F01, BASE-F114, INVENTORY-F34 (desde una copia aparte, el personal de ERPlora devuelve el producto
eliminado: el mismo, con su stock y sus movimientos)

### INVENTORY-F05 Revisar los productos que no se pueden vender por falta de IVA
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En el TPV, el aviso «3 artículos no se pueden vender: les falta configurar el IVA.» trae
   «Revisar el catálogo» (solo para quien puede cambiar productos): abre **Productos** filtrado
   por «Sin configurar». También se llega filtrando Estado por «Sin configurar».
2. Cada fila lleva la marca «Sin configurar · Falta la categoría fiscal»: tocarla abre el
   formulario de edición. Se lee al menos hasta «Sin configurar» también en la tableta, junto a un
   nombre largo: mientras alguna fila lleva la marca, su columna se ensancha para leerlo. Lo que no quepa
   detrás acaba en «…». En el teléfono, la marca está al abrir la fila con su flecha.
3. Elige la «Categoría fiscal» y pulsa «Guardar cambios». El producto pasa a «Sí».
Entra: los productos cuya categoría fiscal ya no está en Impuestos. No se les inventa ninguna.
Sale: el producto con su categoría fiscal; Inventario avisa del cambio y el TPV deja de marcarlo
«Falta el IVA».
Si falla: los rechazos del formulario de edición del producto.
Implicados: SALE-F01, TAX-F01

### INVENTORY-F06 Crear y editar una categoría
Estado: hecho
Actor: administrador, responsable
Pantalla: Categorías
Pasos:
1. En **Categorías**, pulsa **+** (o toca una fila para editarla: «Editando categoría —
   Bebidas»).
2. Escribe el Nombre. Si dejas vacío «Slug» (dice «opcional»), se rellena solo con el nombre en
   minúsculas y con guiones. Al editar, dejarlo vacío conserva el que tenía; por el asistente o la
   API, un slug vacío se rehace con el nombre (nunca queda una categoría sin slug). Elige, si
   quieres, «Tipo de IVA / Impuesto» («— (por defecto)» lo deja vacío).
3. Pulsa «Guardar» o «Guardar cambios». La categoría sale en la tabla con su número de productos.
4. La ventana de una categoría que ya existe tiene su propia dirección: con **Copiar enlace** se manda a otra
   persona, que la abre tal cual, y el atrás la cierra.
Entra: las categorías fiscales y su tipo, de Impuestos.
Sale: la categoría guardada. Una nueva sale la última en el TPV, detrás de las que ya había; la que
se crea con su posición (por el asistente o la API) la conserva. Editarla desde la pantalla no toca lo
que la pantalla no enseña: la descripción, el icono, el color y el orden que se pusieron por el
asistente o la API se conservan.
Ventas la lee para la tira de categorías del TPV, y Cocina para elegir qué envía a cada estación.
Una categoría no se desactiva: se crea, se edita o se elimina.
Si falla: sin Nombre, «Guardar» marca el campo y no guarda nada. Un slug con otra forma dice debajo de su campo «Usa solo
minúsculas sin tilde y números, con un solo guion (-) entre palabras (por ejemplo, vinos-y-cervezas).». Un rechazo sale dentro del panel, con su
motivo. El motivo de un campo se quita en cuanto se corrige ese campo, y vuelve si el siguiente intento también se rechaza.
El enlace de una categoría que ya no existe dice «Esta categoría ya no existe.» y deja la lista; quien no puede cambiar
categorías ve la lista, sin la ventana, y el aviso «No tienes permiso para abrir esto.».
Si al crear una categoría la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la
categoría se creó. Si vuelves a guardar no se duplicará.»; al volver a pulsar «Guardar», si ya se había creado, se queda
esa. Si antes se cambia algo y ya se había creado, no se crea otra: «La categoría Vinos ya está creada, tal como estaba
antes de tus últimos cambios. Búscala en Categorías: si vuelves a guardar, saldrá otra.».
Implicados: KITCHEN-F04, SALE-F01, TAX-F01, INVENTORY-F37, INVENTORY-F38

### INVENTORY-F07 Eliminar una categoría
Estado: hecho
Actor: administrador, responsable
Pantalla: Categorías
Pasos:
1. En **Categorías**, pulsa «Eliminar» en la fila.
2. La ventana «Eliminar categoría» dice, por ejemplo, «Bebidas — 12 productos quedarán sin esta
   categoría (se desvinculan; los productos no se borran)»; con uno, «Postres — 1 producto quedará sin
   esta categoría (se desvincula; el producto no se borra)». La cifra cuenta los productos activos.
3. Pulsa «Eliminar y desvincular» (o «Cancelar»).
Entra: la categoría elegida.
Sale: la categoría queda eliminada y todos sus productos, activos o no, desvinculados en el mismo
paso; los productos siguen. El TPV deja de agruparlos bajo ella.
Una categoría eliminada por error la recupera el personal de ERPlora desde una copia aparte (BASE-F114): vuelve como
una nueva, con su nombre, slug, descripción, icono, color, orden y categoría fiscal, antes que los productos, y con lo
que tenía dentro en la copia: los productos que el negocio eliminó y aún guarda (los mismos, INVENTORY-F34), los que ya
no tiene (creados de nuevo) y, al final, los que el negocio conserva vivos, que vuelven a ella sin perder ninguna otra
categoría. Recuperaciones cuenta aparte esos enlaces («Enlaces de productos a categorías»). Una categoría que el negocio
conserva, aunque la haya renombrado o le haya quitado productos, es la misma: no se repite ni se rellena; tampoco una
que volvió a crear con su nombre (sin distinguir mayúsculas ni espacios): se usa la suya, tal como está, y solo entran
en ella los productos que se crean de nuevo. Un producto eliminado que vuelve (INVENTORY-F34) no entra en la que el
negocio rehízo a mano. La categoría que vuelve recupera también sus grupos de suplementos, si se recupera también
Suplementos (MODIFIER-F10); la que el negocio rehízo a mano se queda con los que él le enganchó.
Si la recuperación se pide otra vez desde una copia anterior a la categoría que trajo, esa categoría sigue contando
como traída: los productos vivos que el negocio le quitó después vuelven a ella.
Si falla: «No se pudo eliminar la categoría» (o el motivo) en un aviso que flota.
Implicados: KITCHEN-F04, SALE-F01, BASE-F114, INVENTORY-F34, MODIFIER-F10

### INVENTORY-F08 Agrupar productos en categorías para el TPV
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. Crea antes la categoría en **Categorías**.
2. En el formulario del producto (alta o edición), busca en «Categorías» y elige una o varias: cada
   una sale debajo del campo, con su botón para quitarla, y ya no se ofrece de nuevo. El campo solo
   sale si hay alguna categoría.
3. Guarda. En **Categorías**, la columna Productos sube; en el TPV, el artículo sale bajo esa
   categoría.
Entra: las categorías del negocio.
Sale: el enlace entre producto y categoría, guardado junto con el producto; Inventario avisa de
cada categoría añadida o quitada. Un producto puede estar en varias. Ventas filtra la rejilla del
TPV con estos enlaces (solo de productos activos) y Cocina los usa para su reparto. El TPV enseña
las categorías en la posición que les dio el negocio (por el asistente o la API, y la que trae la
plantilla del sector) y, a igual posición, por nombre; una categoría creada sin posición toma la
siguiente a la última (INVENTORY-F06, F10). Los productos, por nombre.
Si falla: los rechazos del formulario; si algo falla no se guarda ni el producto ni sus
categorías. Un producto sin categoría se vende igual: sale en «Todos».
Implicados: KITCHEN-F04, SALE-F01, INVENTORY-F37

### INVENTORY-F09 Importar productos desde un CSV o un Excel
Estado: hecho
Actor: administrador, responsable
Pantalla: Importar productos
Pasos:
1. En **Productos**, pulsa **Importar** en la barra de la tabla (el icono de subir; en el teléfono, en su menú «⋮») y
   elige el fichero: un CSV (separado por comas o por punto y coma, como lo guarda Excel en español) o un Excel
   (se lee su primera hoja), con la cabecera en la primera línea. No se crea nada todavía.
2. En «Revisa la importación», cada columna trae su campo adivinado por la cabecera, en español o
   inglés y con o sin tildes («Nombre», «Código», «Precio», «IVA»…). Cámbialo o pon «No importar».
   Se pueden importar Nombre, SKU, Precio, Coste, Stock, Umbral, EAN-13, Descripción, Alérgenos,
   Unidad y Categoría fiscal, y los campos propios del negocio, cada uno por su nombre; Nombre y SKU
   son obligatorias.
3. Mira las primeras filas («Primeras 5 filas de 120») y el ensayo de todo el fichero: «118 filas
   listas · 2 con problemas» («1 fila lista» con una), con la línea y el motivo de las diez primeras.
   Los precios, los costes y el stock de esas filas salen como se escriben en el idioma del Hub («6,5» en español),
   también los de un Excel, que por dentro los guarda con punto. El stock y el umbral se leen con los miles del idioma
   del Hub («1.250,5» en español); uno que se puede leer de dos maneras («1.000»: 1000 o 1) sale entre las filas con
   problemas, con sus dos lecturas, y esa fila no se importa hasta que el fichero escriba una.
4. Pulsa «Importar 118 productos» («Importar 1 producto» con uno; o «Cancelar», que no deja rastro).
5. Si algún texto fiscal no se reconoce, o hay filas sin columna fiscal («Filas sin categoría
   fiscal»), sale «Categorías fiscales del CSV». Para cada uno: «Elegir» una categoría, «Crear» una
   (Clave y Nombre) u «Omitir». Pulsa «Confirmar e importar». Lo que se elige para un texto se guarda
   en Impuestos y la próxima importación ya lo reconoce; lo de «Filas sin categoría fiscal» no se
   guarda y se pregunta cada vez.
6. Mientras crea, encima de la tabla se lee cuántos lleva («Importando 40/118…») con «Parar».
7. Al acabar, «Resultado de la importación»: «Filas», «Creadas», «Omitidas (ya existían)»,
   «Fallidas», una línea por fallo y «Copiar informe».
Entra: el fichero; las categorías fiscales, sus nombres (también los traducidos) y los textos
aprendidos, de Impuestos; las unidades, por su código (`kg`) o por el nombre que enseña la app en español o en
inglés, con o sin tildes («Kilogramo (kg)»).
Sale: un producto activo y «Físico» por fila lista, que sigue el control de stock del negocio y no
lleva categorías de TPV; Inventario avisa de cada producto nuevo. Por el asistente o la API, una fila puede decir
además que es un «Servicio» y a qué cantidad y unidad se refiere su precio (INVENTORY-F26). El stock que trae cada
fila queda en **Movimientos** como «Inicial», también uno por debajo de cero (-3, el de un negocio que
vende sin stock), tal como viene. En Impuestos, los textos aprendidos y las categorías creadas
desde la ventana fiscal. Una fila con un SKU que ya tiene un producto vivo se cuenta como omitida y
ese producto no se toca, digan lo que digan sus otras celdas (así el propio export se vuelve a importar
sin fallos, también con un stock negativo); un SKU de un producto eliminado crea uno nuevo.
Un campo propio de número, de fecha o de sí o no se lee como se escribe en el idioma del Hub («1,5», «2/1/2027», «Sí»);
ninguno obligatorio se pide.
Si falla: motivos de fila: «Faltan nombre o SKU», «Precio no numérico» (también para el coste),
«Precio o coste demasiado alto», «SKU duplicado en el fichero», «Cantidad no numérica», una cantidad que se puede leer de dos
maneras (con sus dos lecturas), «Cantidad demasiado grande», «La cantidad no respeta el incremento permitido para esta unidad», «Unidad de
medida no reconocida», «Un texto es más largo de lo que admite su columna», «Ese EAN-13 ya lo tiene
otro producto del catálogo» y «Falta la categoría fiscal» o «Categoría fiscal no reconocida»; y, con el
nombre de un campo propio delante, por qué no vale su celda («Introduce un número.»); por el asistente o la API, también «Tipo de producto no reconocido», «Un servicio no lleva stock.» y «El precio tiene que referirse a una
unidad del mismo tipo que la del producto.». Si Impuestos no puede guardar un texto aprendido o una categoría
creada, se dice en el informe y sus filas quedan como fallidas con ese motivo. «Cancelar» en la
ventana fiscal no importa nada. «Parar» deja lo ya creado y el informe dice «La importación se
paró a medias. Lo que ya se había creado está contado abajo; el resto del fichero se quedó como
estaba.». Los costes solo los importa quien ve los costes: un fichero con costes de quien no los ve se rechaza
entero como una operación sin permiso y no se crea nada.
Implicados: TAX-F02, TAX-F14, TAX-F15, BASE-F119, INVENTORY-F26, INVENTORY-F40

### INVENTORY-F10 Importar categorías desde un CSV o un Excel
Estado: hecho
Actor: administrador, responsable
Pantalla: Categorías
Pasos:
1. En **Categorías**, pulsa **Importar** en la barra de la tabla y elige el fichero: un CSV (separado por comas o por
   punto y coma) o un Excel (se lee su primera hoja).
2. Se reconocen las columnas Nombre (obligatoria), Slug y Categoría fiscal por su cabecera, en
   español o inglés («Nombre»/«name», «IVA»/«tax»…).
3. Se crea una categoría por fila con nombre, en el orden del fichero y detrás de las que ya había
   (en el TPV salen las últimas); el slug, si no viene, se saca del nombre.
4. Al acabar, «Resultado de la importación»: «Filas», «Creadas», «Omitidas (ya existían)»,
   «Fallidas», una línea por fallo y «Copiar informe». La tabla se recarga.
Entra: el fichero; las categorías fiscales y los textos aprendidos, de Impuestos.
Sale: las categorías creadas. Una fila con el nombre de una categoría que ya existe se omite, así
que repetir el fichero no duplica nada.
Si falla: cada fila que no entra sale en el informe con su motivo: «Falta el nombre» o «Categoría
fiscal no reconocida:» seguido del texto del fichero. Un fichero que no se puede leer (un Excel dañado) dice «No se
pudo leer el fichero» y no importa nada.
Implicados: TAX-F15

### INVENTORY-F11 Descargar el catálogo en CSV para volver a importarlo
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos, Categorías
Pasos:
1. En **Productos** (con la búsqueda y los filtros que quieras), pulsa **Descargar** en la barra de la tabla y elige
   **CSV** (Excel y PDF son los de toda lista).
2. Se descarga «inventario-productos.csv» con **todos** los productos que cumplen la búsqueda y los
   filtros, no solo la página que se ve.
3. En **Categorías**, el CSV de **Descargar** es «inventario-categorias.csv» (Nombre, Slug y número de
   productos).
4. Pedido al asistente («Sácame la carta entera en un CSV»), bajo su respuesta sale «Descargar
   inventario-productos.csv», el mismo fichero que da el botón; el asistente no pega su contenido en el
   chat.
Entra: los productos o las categorías que cumplen la búsqueda y los filtros.
Sale: el fichero, con las mismas cabeceras que reconoce la importación (Nombre, SKU, Precio, Coste,
Stock, Umbral, EAN-13, Descripción, Alérgenos, Unidad, Categoría fiscal, Activo), una columna por campo propio del negocio y las cifras como se leen en
pantalla (2,20 €, 3 unidades), de modo que se puede volver a importar sin cambiar nada. La columna «Coste» solo
la lleva el fichero de quien ve los costes; el de quien no los ve sale sin ella. No guarda ni avisa nada.
Si falla: sin productos, el fichero lleva solo la cabecera. Sin permiso de exportar, el CSV de **Descargar** es el de
toda lista, con las columnas de la tabla, y este fichero no lo entrega ninguna otra puerta. Un texto que una hoja de cálculo ejecutaría como
fórmula (empieza por =, +, -, @…) sale con un apóstrofo delante, que la importación quita.
Implicados: BASE-F112 (dentro de la app y desde el asistente), BASE-F119

### INVENTORY-F12 Cargar la carta de una plantilla del sector
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias › Importar
Pasos:
1. Abre «Ajustes» › «Datos y copias»: en «Importar» salen las plantillas del Hub, una por sector e
   idioma (hoy restaurante y peluquería, en español y en inglés), con lo que «Trae» cada una. Pulsa
   «Usar plantilla» en la de tu sector (BASE-F29). En un negocio todavía vacío, Inicio ofrece lo mismo
   arriba, en «Empieza con un negocio como el tuyo», con «Usar esta» (BASE-F38).
2. En «Revisa lo que trae», deja marcada Inventario, que dice cuántas categorías y productos trae (si
   está desactivada, «Está desactivada en tu negocio: se activará al cargarla.»); desmarca lo que no
   quieras y pulsa «Importar» (BASE-F31).
3. El informe dice «Todo ha entrado.» y, en Inventario, «Aplicado», con las categorías y los
   productos creados (BASE-F32).
4. En **Productos** está la carta: cada producto con su precio, su categoría fiscal (ninguno sale
   «Sin configurar», INVENTORY-F05), su foto de la librería (INVENTORY-F33) y su categoría; en
   **Categorías**, las de la plantilla, y el stock que trae, en **Movimientos** como «Inicial».
Entra: la plantilla y las apps marcadas.
Sale: los productos de la plantilla, dados de alta como en la importación de un CSV (INVENTORY-F09),
con su categoría fiscal, su categoría, su foto, su stock y su umbral, y las categorías de la plantilla (la carta del
restaurante trae 16 productos en 6 categorías, con stock solo en las bebidas embotelladas; la de la
peluquería, 5 productos de venta con su stock). Inventario avisa de cada producto nuevo. Si se vuelve a
cargar sobre un catálogo con los mismos SKU, esos productos se saltan: no cambian ni su precio ni su
stock, y el informe dice «Ya lo tenías»; una categoría con el mismo nombre tampoco se duplica.
Si falla: cada producto entra o falla por separado: el que Inventario rechaza sale en el informe con su
nombre y su motivo («No todo entró.») y el resto se carga. Una foto que la librería ya no tiene deja su
producto sin foto, con «Esa imagen ya no está en la librería. Elige otra.» en el informe. Si Inventario
no se puede activar (el tope de apps del plan), no se carga nada suyo y el informe dice por qué. Lo
cargado se puede deshacer entero (BASE-F34).
Implicados: BASE-F29, BASE-F31, BASE-F32, BASE-F34, BASE-F38, INVENTORY-F05, INVENTORY-F09, INVENTORY-F33

### INVENTORY-F13 Recibir mercancía
Estado: hecho
Actor: administrador, responsable
Pantalla: Recepción
Pasos:
1. En **Productos**, pulsa «Recibir stock» en la fila o en la ficha del producto.
2. En la ventana de la recepción («Recepción — Agua mineral») se ve el «Stock actual». Escribe la
   «Cantidad recibida» y, si quieres, el «Coste unitario (EUR)», en la moneda del negocio.
3. Pulsa «Registrar recepción». La ventana se cierra y la fila enseña el stock nuevo.
4. En **Movimientos** sale una línea «Recepción» con la cantidad en positivo y el saldo.
Entra: el producto y el escalón de su unidad. Por el asistente o la API, una recepción puede llevar
varios productos y el número del albarán.
Sale: el stock sube y queda el movimiento «Recepción» con cantidad, saldo, coste y, si lo hay, el
albarán. Si se escribió coste, pasa a ser el coste del producto. Se aplica aunque el artículo no
lleve control de stock. Si un artículo con control sube por encima de su umbral, avisa del cruce
(INVENTORY-F18). Inventario avisa de que el stock cambió.
Si falla: sin cantidad, «Registrar recepción» marca el campo («Rellena este campo.») y no registra nada. Está apagado mientras el negocio no haya dicho todavía su
moneda: el coste se lee en ella, y sin ella «1500» yenes se guardaría como 150 000; hasta entonces, salir del
coste lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella. Si la moneda no se
puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el motivo) y ofrece
«Reintentar», que la vuelve a pedir; en cuanto llega, «Registrar recepción» se enciende. El
recuento y la baja no leen importes: no la esperan. «La cantidad no respeta el incremento
permitido para esta unidad: usa múltiplos de …», un coste ilegible («Esto no es un importe…») o el motivo de
cualquier otro rechazo salen dentro de la ventana. El motivo de un campo se quita en cuanto se corrige ese campo, y vuelve si el siguiente intento también se rechaza. Un servicio no se recibe: no tiene el botón, y por el
asistente o la API se rechaza con «Un servicio no lleva stock.». Una recepción con una línea sin
producto, con un producto que no existe o con cantidad cero se rechaza entera, diciendo qué línea
falla: no entra ninguna. El coste unitario solo lo escribe quien ve los costes: una recepción con coste de quien no
los ve se rechaza como una operación sin permiso, y sin coste se registra y el producto conserva el que tenía.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la mercancía se recibió. Si
vuelves a registrarla no entrará dos veces.»; al volver a pulsar «Registrar recepción», si ya se había recibido, el stock
no sube otra vez ni sale otro movimiento. Si antes se cambia algo y ya se había recibido, no entra nada más: «Esta
mercancía ya se recibió tal como estaba antes de tus últimos cambios: está en Movimientos. Si vuelves a registrarla, entra
más.».
Implicados: BASE-F119

### INVENTORY-F14 Contar el stock de un producto
Estado: hecho
Actor: administrador, responsable
Pantalla: Recuento
Pasos:
1. En **Productos**, pulsa «Contar stock» en la fila o en la ficha.
2. En la ventana del recuento («Recuento — Agua mineral»), escribe en «Stock contado» lo que hay de
   verdad (el total, no la diferencia): si el sistema dice 5 y cuentas 7, escribe 7. Aparece «Diferencia» (+2).
3. Escribe el «Motivo (obligatorio)».
4. Pulsa «Aplicar recuento». La fila enseña el saldo contado; en **Movimientos** sale «Recuento» con
   la diferencia y el motivo.
Entra: el producto y su saldo.
Sale: el saldo pasa a ser lo contado y queda el movimiento «Recuento» con la diferencia (si no hay
diferencia, no se apunta nada). Inventario avisa de que el stock cambió. Se aplica aunque el
artículo no lleve control de stock. Si cruza el umbral de un artículo con control, en cualquier
sentido, avisa del cruce (INVENTORY-F18).
Si falla: sin el stock contado o sin el motivo, «Aplicar recuento» marca el campo que falta («Rellena este
campo.») y no apunta nada. Una cantidad negativa: «Esto no es una
cantidad. Escribe una cifra con hasta tres decimales, por ejemplo 2,5.»; una que no encaja en la unidad: «La
cantidad no respeta el incremento permitido para esta unidad: usa múltiplos de …». Un motivo de
menos de 3 caracteres: «Debe tener al menos 3 caracteres.». Un servicio no se cuenta: no tiene el
botón, y por el asistente o la API se rechaza con «Un servicio no lleva stock.». Todo sale dentro
de la ventana, también el motivo de cualquier otro rechazo. El motivo de un campo se quita en cuanto se corrige ese campo, y vuelve si el siguiente intento también se rechaza.
Implicados: ninguno

### INVENTORY-F15 Dar de baja stock sin venta (merma, rotura, consumo propio)
Estado: hecho
Actor: administrador, responsable (pantalla); asistente
Pantalla: Productos (ventana «Baja», desde la fila o la ficha); asistente
Pasos:
1. En **Productos**, pulsa «Dar de baja stock» en la fila (menú ⋮) o en la ficha del producto: solo
   sale en productos físicos con control de stock y con permiso de mover stock.
2. En la ventana de la baja («Baja — Vino tinto») escribe la cantidad y el motivo (merma, rotura, consumo propio…) y pulsa
   «Dar de baja». Por el asistente: «da de baja 2 botellas de vino tinto por rotura»; enseña la
   tarjeta de confirmación con el producto, la cantidad y el motivo. Contada en el mismo mensaje que un
   recuento («se han roto tres botellas de agua y he contado los refrescos: quedan 40»), la rotura se da
   de baja igual y el recuento es solo de lo contado: un recuento nunca apunta una rotura.
3. En **Movimientos** sale «Baja» con la cantidad en negativo y el motivo.
Entra: el producto, la cantidad (en el escalón de su unidad) y el motivo. También se puede pedir
por la API.
Sale: el stock baja y queda el movimiento «Baja»; Inventario avisa de que el stock cambió y,
si cruza el umbral, del cruce (INVENTORY-F18). Lo pueden pedir el responsable y el administrador.
Si falla: si no hay bastante y «Permitir vender sin stock» está apagado, «No hay stock suficiente
para completar la operación.». Un producto que no existe: «Este producto no existe en este hub.».
Una cantidad fuera del escalón: «La cantidad no respeta el incremento permitido para esta
unidad: usa múltiplos de …» (no se redondea). Un servicio se rechaza con «Un servicio no lleva stock.», y un artículo sin control de
stock con «Este artículo no controla su stock: no hay nada que dar de baja.»: ni éxito en silencio ni
movimiento. Todo sale dentro de la ventana. El motivo de un campo se quita en cuanto se corrige ese campo, y vuelve si el siguiente intento también se rechaza.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el stock se dio de baja. Si
vuelves a darlo de baja no se restará dos veces.»; al volver a pulsar «Dar de baja», si la baja ya se había hecho (también
la de las últimas unidades), el stock no baja otra vez. Si antes se cambia algo y ya se había hecho, no se quita nada más:
«Este stock ya se dio de baja tal como estaba antes de tus últimos cambios: está en Movimientos. Si vuelves a darlo de
baja, se quita más.».
Implicados: ninguno

### INVENTORY-F16 Consultar el historial de movimientos
Estado: hecho
Actor: administrador, responsable, empleado, cajero
Pantalla: Movimientos
Pasos:
1. Abre la pestaña **Movimientos** de Inventario: los más recientes primero, cada uno con su Fecha en la hora
   del negocio (la zona horaria de «Ajustes»), aunque el aparato esté en otra zona.
2. Busca por producto, SKU o referencia, o escribe el número de un tique, una factura o una venta:
   salen esa venta y, si se anuló, su anulación. El número de un pedido de venta saca sus salidas.
3. Filtra por Tipo o por Referencia; ordena por Fecha, Cantidad o Saldo.
4. En una venta, la Referencia es el número de su tique o factura (o, sin Facturación, el número de
   la venta). En un pedido de venta entregado, el número del pedido y el de su factura: «P-2026-0001 ·
   FACT-2026-000004». En tableta, tocar una referencia cortada la despliega.
Entra: el libro de movimientos; el número de cada venta y el de su tique o factura, que Inventario
apunta de Ventas cuando la venta baja el stock, solo para pintarlos y buscarlos.
Sale: nada: es solo lectura y ningún movimiento se edita ni se borra. Cada movimiento guarda
también quién lo hizo y lo que costaba la unidad del producto en ese momento, aunque esta pantalla no lo enseña: con
ese coste contesta Informes cuánto ha costado la merma, y no cambia si después cambia el del producto. El movimiento
de un producto sin coste se queda sin él.
Si falla: una venta cuyo número Inventario no llegó a apuntar deja vacía la celda Referencia. Un tique
que Facturación numera más tarde (por ejemplo, sin los datos del negocio al cobrar) se lee y se busca
por el número de la venta. Error de carga: el aviso de la tabla con «Reintentar».
Implicados: INVOICE-F20, SALE-F28, INVENTORY-F34 (los movimientos de un producto eliminado que se recupera siguen
siendo suyos: el historial no se parte en dos)

### INVENTORY-F17 Ver el panel y los productos con stock bajo
Estado: hecho
Actor: administrador, responsable, empleado, cajero
Pantalla: Panel
Pasos:
1. Abre la pestaña **Panel** de Inventario: «Productos seguidos», «En stock», «Agotados» (saldo 0 o menos),
   «Stock bajo» (saldo igual o menor que su umbral) y «Valor de existencias» a coste, este solo para quien ve los
   costes. Tocar una de las cuatro primeras lleva a **Productos**.
2. Debajo, «Productos con stock bajo», del que menos tiene al que más, con su umbral.
3. En el **Inicio**, los paneles de Inventario: «Productos con stock bajo» (la cifra de «Stock
   bajo»), «Valor de existencias (a coste)» y «Productos con menos stock» (los cinco con control
   de stock que menos tienen, el primero el que menos, estén o no bajo su umbral; «Sin datos» solo si
   ningún producto lleva control de stock) salen de serie; «Productos en stock» se añade con ⋮
   («Personalizar panel»), donde van agrupados bajo «Inventario». El valor sale en la moneda del
   negocio.
4. Al asistente («¿qué me queda poco?»), la misma lista, y de cada producto si está marcado como
   agotado. Quedarse a 0 o por debajo no lo quita del TPV, que lo sigue ofreciendo: solo deja de
   ofrecer lo marcado con «Marcar agotado», y así lo dice el asistente.
Entra: los productos activos, físicos y con control de stock. El valor es la suma de coste por
saldo de los que tienen saldo positivo; un saldo negativo no resta.
Sale: nada.
Si falla: «No se pudieron cargar las métricas del inventario.» y el aviso de la tabla con
«Reintentar»; en el Inicio, un panel que no se puede leer dice «No disponible». El panel y los
paneles del Inicio se refrescan solos con cualquier movimiento de stock (venta, anulación,
recepción, recuento, baja), con cualquier alta, cambio o eliminación de un producto y al guardar los
ajustes. Los paneles del Inicio los ve quien puede ver los productos, y el del valor, solo quien además ve los
costes: el empleado no lo tiene en el tablero ni entre los que puede añadir.
Implicados: BASE-F119

### INVENTORY-F18 Avisar cuando un artículo cruza su mínimo
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Una venta, una baja o un recuento lleva un artículo con control de stock de estar por encima de
   su umbral a estar en él o por debajo: Inventario avisa del cruce «por debajo».
2. Mientras siga por debajo, no se repite. Cuando una recepción, un recuento o una anulación lo sube
   otra vez por encima, avisa de «recuperado», y eso rearma el siguiente.
3. Si el mismo artículo va en varias líneas de una venta (suelto y dentro de un menú), se decide
   una vez sobre el total.
4. Para que alguien se entere, el responsable monta en **Flujos** una automatización que arranque
   con este aviso (por ejemplo, avisar para reponer), como con cualquier otro aviso del negocio
   (FLOW-F21).
Entra: el saldo de antes y el de después del movimiento, y el umbral del producto.
Sale: el aviso con el producto (SKU y nombre), la cantidad de antes y la de después, el umbral, el
tipo de movimiento y la venta o el albarán.
Si falla: solo se avisa de lo que de verdad se movió: una venta que no bajó el stock (INVENTORY-F21)
no avisa. Dos movimientos a la vez sobre el mismo producto se aplican uno detrás de otro, así que el
aviso ni se pierde ni sale dos veces. Si el movimiento no llega a guardarse, tampoco sale el aviso.
Implicados: FLOW-F21

### INVENTORY-F19 Ajustar el inventario
Estado: hecho
Actor: administrador, responsable
Pantalla: Ajustes
Pasos:
1. Abre la pestaña **Ajustes** de Inventario. La ven y la guardan el administrador y el responsable, igual
   desde la pestaña que por el asistente.
2. «Controlar stock» (de fábrica, encendido): es lo que hacen los artículos que no han decidido por
   sí mismos en su ficha.
3. «Permitir vender sin stock» (de fábrica, apagado): encendido, una venta baja el stock aunque
   quede en negativo; apagado, si una venta pide más de lo que queda, ese artículo no baja nada (la
   venta se cobra igual) y una baja sin venta se rechaza.
4. «Umbral de stock bajo» (de fábrica, 10, en unidades enteras): el umbral con el que nace un
   producto creado sin el suyo (solo pasa por el asistente o la API: el formulario y el CSV siempre
   mandan uno). Cambiarlo no toca los productos que ya existen.
5. Pulsa «Guardar» (apagado hasta que cambias algo): se envía solo lo que cambiaste y sale «Ajustes
   guardados.» encima del botón.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
6. Al asistente («¿cómo tengo puesto el inventario?», «que me avise de stock bajo cuando queden menos de 12»), la
   respuesta dice los ajustes como han quedado; el de «Controlar stock» lo recibe ya por su nombre, en el idioma de
   la persona: «Control de stock: activado» o «Control de stock: desactivado». Lo mismo con el de cada producto que
   lee, crea o cambia.
Entra: los ajustes guardados del negocio (uno por negocio); si nunca se guardaron, valen los de
fábrica.
Sale: los ajustes, que se aplican desde el siguiente movimiento. Solo avisan a las pantallas abiertas
(el Panel y las listas se refrescan); ninguna otra app reacciona.
Si falla: «No se pudieron guardar los ajustes.» y el motivo debajo del campo (un umbral vacío o con
decimales: «Introduce un número entero.»). Como en las ventanas de formulario, el aviso se quita en
cuanto se cambia algo y el motivo de un campo en cuanto se corrige ese campo; los dos vuelven si el
siguiente intento también se rechaza. Un rechazo sin campo se quita con el primer cambio.
Si con la pestaña abierta entra otra persona sin
el permiso (relevo de turno), los campos se bloquean, desaparece «Guardar» y sale «No tienes
permiso para cambiar estos ajustes. Pídeselo a un administrador si lo necesitas.».
Implicados: SALE-F01

### INVENTORY-F20 Decidir qué artículos llevan control de stock
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En el formulario de un producto físico, mira «Controlar stock de este artículo»: encendido o no
   según lo que vale hoy para él; debajo, «Sigue el ajuste del hub» mientras no se toque.
2. Apágalo para que sea solo de catálogo («Solo catálogo: las ventas no mueven su stock») o
   enciéndelo para que lleve stock aunque el negocio no lo haga.
3. Guarda. En **Productos**, la columna Stock de un artículo sin control enseña «—».
Entra: el ajuste «Controlar stock» del negocio, para enseñar lo que vale antes de decidir.
Sale: la decisión del artículo; Inventario avisa del cambio. Vale la del artículo; si no tiene, la
del negocio; si el negocio nunca guardó ajustes, sí. Un servicio nunca lleva control. Sin control,
la venta no lo mueve, no sale en stock bajo ni en las cifras del Panel y no cruza su mínimo; recibir
y contar sí lo mueven.
Si falla: los rechazos del formulario del producto. Una vez decidido, el artículo no vuelve a
«Sigue el ajuste del hub».
Implicados: SALE-F01

### INVENTORY-F21 Bajar el stock al cobrarse una venta
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Ventas cobra un tique y avisa de la venta cobrada (SALE-F01). En Inventario no se hace nada a
   mano.
2. Por cada línea con un artículo del catálogo, Inventario baja la cantidad vendida, también si la
   línea va invitada. No mueven nada una línea de servicio, una de precio libre, un suplemento ni un
   artículo sin control de stock.
3. Si el mismo artículo va en varias líneas, cada una deja su movimiento.
4. Se comprueba en **Movimientos**: una línea «Venta» por línea del tique, con su número como
   referencia, y el saldo que quedó.
Entra: la venta cobrada, de Ventas: cada línea con su artículo, su cantidad (exacta, ya comprobada
contra el escalón al cobrar), si es servicio y, si es un menú, sus componentes (INVENTORY-F22).
Sale: el stock baja y queda el movimiento «Venta» con la venta como referencia, en el mismo paso.
Con «Permitir vender sin stock» encendido, el saldo puede quedar en negativo; apagado, un artículo
que no alcanza no baja nada. Inventario avisa de que el stock cambió y, si cruza el mínimo, del
cruce (INVENTORY-F18). Si ninguna línea mueve stock, deja anotado que esa venta no movió nada, para
que su anulación no reponga nada.
Si falla: la venta ya está cobrada. Si Inventario no puede aplicarla en ese momento, se reintenta
sola y, si sigue fallando, queda en la lista de avisos fallidos del negocio para reintentarla a
mano. Dos ventas a la vez sobre la última unidad: con el ajuste apagado, la segunda no baja nada;
encendido, queda en negativo.
Implicados: SALE-F01, SALE-F11, SALE-F15

### INVENTORY-F22 Bajar el stock de los componentes de un menú o un pack
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Ventas cobra un menú (o un pack) con las elecciones del cliente (SALE-F12).
2. Inventario baja cada componente elegido con la cantidad de la línea: tres menús, tres raciones de
   cada plato. El menú no tiene stock y nunca sale en **Movimientos**.
3. Un componente que es un servicio (lo normal en un pack de peluquería) o que no lleva control de
   stock no mueve nada, y no es un error.
4. Si un artículo va suelto y dentro de un menú en el mismo tique, el cruce de mínimo se decide una
   vez sobre el total.
Entra: los componentes de la línea, que Ventas fija del menú de Menús al cobrar.
Sale: un movimiento «Venta» por componente; la anulación los repone igual (INVENTORY-F23).
Si falla: como INVENTORY-F21.
Implicados: COMBO-F10, SALE-F12

### INVENTORY-F23 Reponer el stock al anularse una venta
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. El responsable anula una venta en Ventas (SALE-F30).
2. Inventario devuelve a cada artículo exactamente lo que esa venta le quitó, según su propio libro
   de movimientos: los menús, por sus componentes, y nada de lo que no llegó a bajar (sin control de
   stock, sin saldo, servicios).
3. En **Movimientos** sale una línea «Anulación» por artículo, con la misma referencia que la venta.
Entra: la venta anulada, de Ventas (solo cuál es).
Sale: el stock sube y queda el movimiento «Anulación». Devuelve lo que salió aunque el artículo haya
dejado de controlar stock entre medias. Inventario avisa de que el stock cambió y, si un artículo
vuelve por encima de su umbral, de «recuperado» (INVENTORY-F18).
Si falla: la anulación repone una sola vez, aunque el aviso llegue dos veces. El resultado es el
mismo llegue antes la venta o la anulación: si la anulación llega primero, la venta que llegue
después ya no baja nada. Un artículo eliminado después de la venta no recupera nada.
Implicados: SALE-F30

### INVENTORY-F24 Reponer el stock de una devolución
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. El responsable devuelve una venta en Ventas (SALE-F31) y marca qué líneas y cuántas unidades
   vuelven (como el «devolver al stock» de Square y Toast).
2. Inventario repone esas unidades a cada artículo, una sola vez por devolución.
3. En **Movimientos** sale una línea «Devolución» por artículo, con la venta como referencia y el
   motivo de la devolución.
Entra: la devolución, de Ventas: su venta, su identificador, su motivo y las líneas que vuelven
(producto y cantidad). Una devolución solo de dinero no trae líneas.
Sale: el stock sube y queda el movimiento «Devolución»; Inventario avisa de que el stock cambió y, si
un artículo vuelve por encima de su umbral, de «recuperado» (INVENTORY-F18). Nunca repone más de lo
que la venta bajó y las devoluciones anteriores no repusieron (lo dice el libro), así que no vuelve
nada que la venta no bajó: un servicio, una línea de precio libre, un artículo que no alcanzaba o
sin control de stock. Un artículo que dejó de controlar su stock se deja como está. Una anulación
posterior repone solo lo que aún falta.
Si falla: la misma devolución entregada dos veces repone una vez. La devolución de una venta anulada
(o que Inventario no llegó a ver) no repone nada. Una línea de menú no repone sus componentes: el
aviso de la devolución no los trae; si vuelven a la estantería, se cuentan (INVENTORY-F14).
Implicados: SALE-F31

### INVENTORY-F25 Imprimir la etiqueta del código de barras
Estado: hecho
Actor: administrador, responsable, empleado, cajero
Pantalla: Ficha del producto
Pasos:
1. Abre la ficha del producto (toca la fila o, en su «⋮», «Detalles»): se ve el código de barras de su SKU
   en una placa blanca, con el SKU debajo, que se lee también con el tema oscuro. La ficha tiene su propia
   dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Pulsa «Imprimir código de barras».
3. La etiqueta (nombre, código de barras y precio) va a la cola de Impresión, a la impresora con la
   función «Etiqueta», y la ficha dice a cuál ha ido («Enviado a Mostrador.»), con el aviso a la vista aunque se haya
   bajado hasta el código. La saca el equipo que recoge los
   trabajos de esa impresora; si ahora ningún dispositivo la imprime, la ficha dice que la etiqueta espera en su cola
   hasta que el que está junto a ella esté encendido y dado de alta en Impresión → Dispositivos («En la cola de
   Mostrador, pero ahora ningún dispositivo está imprimiendo: …»), nunca «Enviado a …». Cada pulsación saca una
   etiqueta.
4. Si ninguna impresora tiene la función «Etiqueta», la etiqueta espera en la cola y la ficha lo
   dice: «La etiqueta espera en la cola de impresión: ninguna impresora tiene la función «Etiqueta».
   Asígnasela a una en Impresión.».
Entra: el SKU, el nombre y el precio del producto; la impresora con la función «Etiqueta», de
Impresión. También se pide por el asistente («imprime la etiqueta del champú») o por la API. Si ningún dispositivo
encendido imprime esa cola, el asistente dice que la etiqueta queda en la cola y que saldrá cuando un dispositivo dado
de alta la imprima, nunca que la ha impreso.
Sale: un trabajo de etiqueta en la cola de Impresión, con el precio en la moneda del negocio y, si no es por una
unidad, la cantidad a la que se refiere: la etiqueta de unas gambas a 32 € el kilo dice «32,00 € / kg».
Si falla: quien no llega a la cola de impresión (Impresión no está activa, o no puede imprimir) ve el
diálogo de imprimir del dispositivo con el código, el SKU y el nombre, sin precio: el del navegador o, en
la app instalada, su pantalla de impresión (el diálogo del sistema, con la impresora o «Guardar como PDF»).
Si la app no lo abre, la ficha dice por qué: «No se pudo imprimir la etiqueta del código de barras: esta
versión de la app de ERPlora no puede imprimir; actualízala» (o el motivo que toque). Un SKU con letras que
un código de barras no lleva (tildes, eñes) no se dibuja ni se imprime: «Este SKU no se puede pasar a
código de barras: usa letras sin tilde, números y signos.». Cualquier otro rechazo sale dentro de la
ficha: «No se pudo imprimir la etiqueta del código de barras:» seguido del motivo.
Implicados: PRINTING-F04, PRINTING-F12

### INVENTORY-F26 Vender al peso o por medida: unidades y escalón
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En el formulario del producto, elige la «Unidad de medida»: «Unidad (ud)», «Kilogramo (kg)»,
   «Gramo (g)», «Tonelada (t)», «Litro (l)», «Mililitro (ml)», «Minuto (min)» u «Hora (h)».
2. Cada una tiene su escalón: el gramo dentro del kilo, el mililitro dentro del litro, el kilo
   dentro de la tonelada, el cuarto de hora en la hora y la unidad entera en las demás.
3. El stock inicial, el umbral, la recepción, el recuento y la baja solo admiten cantidades de ese
   escalón. Se escriben con coma o con punto («2,5») y también con sus miles («1.250,5»).
4. En el TPV el artículo se vende tecleando la cantidad (0,532 kg) y la venta baja esa cantidad
   exacta, sin redondear.
5. Con una unidad de peso («Kilogramo (kg)», «Gramo (g)» o «Tonelada (t)»), el artículo se vende al peso y el
   formulario pide además el «Peso aproximado por caja (kg)», opcional: lo que pesa más o menos una caja de ese
   artículo (una caja de lomo, unos 5 kg). Al pasar a otra unidad, el campo se vacía. Pedidos de venta lo pide por
   cajas, enseña el importe estimado con ese peso y lo factura por los kilos reales al entregarlo.
Entra: las unidades del negocio, que llegan al activar Inventario.
Sale: el producto con su unidad y, si se vende al peso, su peso aproximado por caja. Ventas la lee para la línea;
el precio es por 1 de la unidad.
Por el asistente o la API, el precio se puede referir a otra cantidad (por 100 g, o por kilo con
el stock en gramos). Una copia de seguridad o una plantilla de «Datos y copias» (BASE-F35) guarda a qué cantidad y
unidad se refiere, y el producto que entra al cargarla (BASE-F31) se cobra al mismo precio.
Si falla: «La cantidad no respeta el incremento permitido para esta unidad: usa múltiplos de …», igual en
pantalla, por el asistente y por la API. La unidad de un producto
con stock no se cambia. Una cantidad que se puede leer de dos maneras, como «1.250», dice las dos bajo su campo («Esta
cifra se puede leer de dos maneras…») y no se guarda hasta que quede clara. Un peso por caja de cero o con más de tres decimales sale debajo de su campo y no se guarda.
Implicados: SALE-F10, INVENTORY-F09, BASE-F31, BASE-F35, SALES_ORDER-F02, SALES_ORDER-F07

### INVENTORY-F27 Entregar el catálogo al TPV, a Cocina y a Menús
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Al abrir el TPV, Ventas pide a Inventario los productos activos (los agotados, para enseñarlos en
   gris), las categorías, qué categorías tiene cada producto y las unidades. Al cobrar, pide el
   catálogo de venta entero: precio, coste, categoría fiscal, unidad, alérgenos y si cada artículo lleva
   control de stock.
2. Cocina pide los productos y las categorías para elegir qué envía a cada estación. La Página web pide el
   mismo catálogo de venta para su carta, con la descripción, la foto y los alérgenos de cada producto, y solo
   los que el negocio enseña en ella (INVENTORY-F36, WEBSITE-F05).
3. Menús pide los productos que se pueden poner como componente: los activos, también los agotados
   hoy (un menú se monta con ellos); al vender, no ofrece una elección cuyo producto está agotado.
4. Sin Inventario activo, el TPV lo dice en la rejilla («Inventario no está activa, así que no hay
   rejilla de productos. Puedes cobrar ventas a precio libre; …») y vende servicios y precio libre.
Entra: nada: lo piden las demás apps (ver [Servicios](#servicios-lo-que-entra-y-lo-que-sale)).
Sale: las lecturas. En el catálogo de venta solo salen los productos a la venta: activos, no agotados
(INVENTORY-F29) y no eliminados; el mapa de categorías lleva los activos. La rejilla y el buscador del
TPV enseñan también lo agotado, en gris con «Agotado», y las cifras de su tira («Todos» y cada
categoría) cuentan lo que enseña la rejilla: los activos, agotados incluidos. No lo dejan pedir: tocarlo no añade nada y dice «… está agotado.», y una línea nueva de un agotado que llega
por el asistente o la API se rechaza sin escribir nada (SALE-F07). Un artículo que se marca agotado
con el TPV abierto pasa a gris al momento, sin recargar, y vuelve igual; el menú que no se puede
completar sin ese artículo sale del TPV (COMBO-F12). El catálogo de venta no lleva stock: el TPV no
enseña ni comprueba cuántas unidades quedan.
Si falla: lo decide quien pide. Ventas rechaza una línea de catálogo si no puede leer el catálogo de
venta y avisa en el TPV si Inventario está activo y no contesta; Cocina se queda sin opciones de
reparto.
Implicados: COMBO-F06, KITCHEN-F04, SALE-F01, INVENTORY-F29, INVENTORY-F36, WEBSITE-F05, INVOICE-F47

### INVENTORY-F28 Completar el primer paso «Tu catálogo»
Estado: hecho
Actor: administrador, responsable
Pantalla: Inicio: Termina de configurar tu negocio
Pasos:
1. En la lista «Termina de configurar tu negocio» sale el paso obligatorio «Tu catálogo» («Añade al
   menos un producto para que haya algo que vender.»), marcado «Importante».
2. «Configurar» lleva a **Inventario → Productos**.
3. En cuanto hay un producto activo (físico o de tipo servicio), el paso sale hecho, sin recargar.
4. Preguntado por este paso, el asistente dice que está hecho porque ya hay productos o, si se le pregunta
   cuántos, los productos activos que hay, leídos en Inventario; nunca una cifra sacada del texto del paso.
Entra: el número de productos activos.
Sale: el paso hecho o pendiente. Lo ve quien puede dar de alta productos.
Si falla: si se desactivan o eliminan todos los productos, el paso vuelve a pendiente, también sin
recargar.
Implicados: BASE-F12

### INVENTORY-F29 Marcar un artículo como agotado
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos; Ficha del producto
Pasos:
1. Se acaba un plato o un artículo a media jornada: en la pestaña **Productos**, búscalo y, en el
   menú «⋮» de su fila, toca «Marcar agotado». También desde su ficha, con «Marcar agotado», o
   diciéndoselo al asistente («las croquetas se han acabado»).
2. La fila enseña la insignia «Agotado» junto a su interruptor, que sigue encendido: el artículo no
   se desactiva ni pierde nada. El TPV deja de venderlo al momento: en la rejilla y en el buscador sale
   en gris con «Agotado» y no se puede pedir, también en los TPV que ya estaban abiertos, y en los
   menús sale «Agotado en Inventario»: el menú que solo se completaba con él deja de ofrecerse.
3. Para ver todo lo agotado, filtra Estado por «Agotado».
4. Cuando vuelve a haber, toca «Volver a poner a la venta» en el menú «⋮» o en la ficha: la insignia
   desaparece y el TPV lo vuelve a vender.
Entra: el artículo (por la pantalla, o por su SKU o su nombre desde el asistente o la API) y si está
agotado o vuelve a la venta. La tarjeta del asistente dice el artículo que va a cambiar tal como lo
encuentra, aunque se dijera con otras palabras («Cambiar en Inventario: Tarta de queso QA · Agotado: Sí»
cuando se dijo «la tarta de queso»).
Sale: el artículo marcado o desmarcado; Inventario avisa del cambio (`inventory.product.updated`).
Marcarlo dos veces no cambia nada. Desactivarlo, activarlo o editarlo no le quita la marca. Un
artículo agotado sigue contando en su categoría, porque el TPV lo sigue enseñando en gris
(INVENTORY-F27), y no sale en el catálogo de venta.
Si falla: el motivo sale en un aviso que flota, sin mover la tabla, o dentro de la ficha («No se pudo cambiar si el producto
está agotado» o el que dé la app). Quien no puede cambiar productos ve la insignia, pero no las
acciones. Un artículo que ya no existe da «Este producto no existe en este hub». Por el asistente,
unas palabras que valen para varios artículos o para ninguno no sacan tarjeta: el asistente dice
cuáles encajan y pregunta cuál.
Implicados: SALE-F01, INVENTORY-F27, COMBO-F12

### INVENTORY-F30 Elegir la imagen de un artículo desde la librería
Estado: hecho
Actor: administrador, responsable, asistente
Pantalla: Productos
Pasos:
1. En el formulario del producto (el **+** o «Editar»), en «Foto», pulsa «Elegir de la librería»: se
   abre la ventana «Librería de imágenes» con el buscador «Buscar imagen…» ya escrito con el nombre del
   producto.
2. Busca en español o en inglés («café con leche», «latte», «champú»): el buscador mira el título y los
   sinónimos de cada imagen, nunca el nombre de su archivo. Cada imagen sale con su título en el idioma
   de quien la mira, el de «Mi perfil» (en inglés si no es el español). Las pestañas «Todas», «Hostelería», «Peluquería»,
   «Estética», «Comercio», «Deporte» y «Spa y bienestar» acotan por sector; salen de 60 en 60 con
   «Cargar más».
3. Toca una imagen: la ventana se cierra y el formulario la enseña en «Foto», con «Cambiar» y «Quitar
   foto».
4. Pulsa «Guardar» o «Guardar cambios»: la foto queda en el artículo. «Cancelar edición» o cerrar el
   panel pregunta antes «¿Descartar los cambios?» y, con «Descartar cambios», la descarta.
5. Por el asistente: «ponle foto al café con leche». El asistente busca por el nombre del artículo,
   enseña hasta cinco imágenes candidatas solo por su título, sin su código interno, y pregunta cuál;
   nunca pone una por su cuenta.
   Al elegir una, pide la tarjeta de confirmación de un clic y la pone.
Entra: el artículo y la librería de imágenes de ERPlora, la misma para todos los negocios, con el título
y los sinónimos de cada imagen en español y en inglés.
Sale: el artículo con su imagen de la librería. El negocio no guarda una copia de la imagen, solo cuál
es, así que no gasta espacio de su plan. Inventario avisa del cambio (`inventory.product.updated`) y el
TPV la enseña sin recargar (INVENTORY-F32). Elegir otra la sustituye; si la anterior era una foto
propia (INVENTORY-F31), se borra de la carpeta del negocio. «Quitar foto» deja el artículo con sus
iniciales. Eliminar el artículo le deja la imagen de la librería (solo la foto propia se borra), y si el personal de
ERPlora lo recupera desde una copia aparte vuelve con la que tenía (INVENTORY-F34, BASE-F114). Las candidatas las da
`inventory.product.suggest_image`, el buscador es `base.catalog_image.search` y la foto la pone o la quita
`inventory.product.set_image`.
Si falla: si la librería no contesta, «No se pudo cargar la librería de imágenes.» con «Reintentar», y
el producto se sigue pudiendo guardar sin foto. Sin resultados: «Ninguna imagen coincide con tu
búsqueda. Prueba con otra palabra o sube una foto.». El asistente que no encuentra candidatas lo dice y
propone subir una foto desde la ficha. Una imagen que la librería ya no tiene se rechaza al guardar
la foto: el panel dice «El producto se ha guardado, pero la foto no: Esa imagen ya no está en la librería.
Elige otra.» con «Reintentar», y el artículo se queda con la foto que tenía (por el asistente o la API no
se guarda nada). Quien no puede cambiar productos no ve «Foto», y la app lo rechaza también por el
asistente o la API.
Implicados: INVENTORY-F01, INVENTORY-F02, INVENTORY-F32, INVENTORY-F34, BASE-F93, BASE-F114

### INVENTORY-F31 Subir una foto propia del artículo
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. En el formulario del producto (el **+** o «Editar»), en «Foto», pulsa «Subir foto» y elige una
   imagen del dispositivo (en el móvil o la tableta, también con la cámara): JPG, PNG o WebP de hasta
   2 MB.
2. El formulario la enseña en «Foto», recortada en cuadrado, con «Cambiar» y «Quitar foto».
3. Pulsa «Guardar» o «Guardar cambios»: se guarda el artículo y después su foto («Subiendo foto…»).
   «Cancelar edición» o cerrar el panel la descarta.
Entra: la imagen elegida y el artículo.
Sale: la foto, convertida a WebP de 512 × 512 (recortada al centro), en la carpeta del negocio, que solo
ven las personas del negocio y que cuenta en el espacio de su plan, como sus archivos. El artículo
apunta a ella y Inventario avisa del cambio (`inventory.product.updated`); el TPV la enseña sin recargar
(INVENTORY-F32). Subir otra, elegir una de la librería o «Quitar foto» borra la anterior de la carpeta;
eliminar el artículo (INVENTORY-F04), también. La subida es `inventory.product.upload_image`, también
por la API.
Si falla: junto a «Foto», al elegirla, y no se sube nada: una imagen de más de 2 MB, «La foto pesa más
de 2 MB. Elige una más ligera.»; un archivo que no es una imagen, «Ese archivo no es una foto. Sube una
imagen JPG, PNG o WebP.». Si el artículo se guardó y la foto no, el panel lo dice («El producto se ha
guardado, pero la foto no:» seguido del motivo) con «Reintentar», y el artículo se queda con la foto que tenía; el
motivo es, sin espacio en el plan, «No queda espacio para ese archivo: tu plan incluye 1 GB.» (el espacio de tu plan) y,
si el almacén no contesta, «No se pudo guardar la foto. Inténtalo de nuevo.». El panel sigue abierto sobre el artículo
ya guardado y «Guardar cambios» se puede pulsar: «Reintentar» o «Guardar cambios» guardan lo que se haya cambiado
después en ese mismo artículo (uno nuevo no se crea dos veces) y vuelven a subir la foto, y el panel se cierra cuando
todo queda guardado. Elegir otra foto quita el aviso de la anterior.
Implicados: INVENTORY-F01, INVENTORY-F02, INVENTORY-F04, INVENTORY-F32, BASE-F40

### INVENTORY-F32 La foto en la ficha del TPV
Estado: hecho
Actor: empleado, cajero
Pantalla: Ventas: Vender; Productos; Ficha del producto
Pasos:
1. En el TPV (Ventas), la baldosa de cada artículo enseña su foto encima del nombre, la unidad y el
   precio; lo agotado sale en gris con «Agotado», también con foto. El buscador del TPV es una
   lista sin fotos: el nombre, el SKU (o «Agotado», o por qué no se puede vender) y el precio de cada artículo.
2. Un artículo sin foto, o cuya foto no se puede cargar, enseña sus iniciales sobre su color, como hasta
   ahora: nunca un hueco ni una imagen rota.
3. Las baldosas de los menús (Menús) siguen la misma regla: su foto si la tienen y, si no, sus
   iniciales.
4. En la pestaña **Productos** de Inventario, cada fila lleva delante del nombre, en su misma celda, la miniatura
   de la foto (sin foto, o si no carga, el icono de Inventario); la ficha del producto la enseña arriba, más grande.
Entra: la foto de cada artículo, de la librería o propia.
Sale: nada: solo se enseña. Las imágenes de la librería se guardan en el dispositivo y no se vuelven a
pedir. Las propias, como las de la librería, las puede abrir cualquiera que tenga su dirección, porque la
página web del negocio las enseña en su carta (WEBSITE-F05), como hacen las tiendas en línea.
Si falla: una foto que no carga (sin conexión, borrada o que la librería ya no tiene) deja las iniciales,
sin aviso; el TPV vende igual.
Implicados: SALE-F01, SALE-F07, COMBO-F07, INVENTORY-F27, INVENTORY-F29, WEBSITE-F05

### INVENTORY-F33 Las fotos viajan en el blueprint
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias
Pasos:
1. Exporta una copia de seguridad o una plantilla con Inventario y sus datos (BASE-F35): el archivo
   lleva dentro las fotos propias de los artículos; las de la librería no van dentro, solo cuál es cada
   una, porque la librería es la misma en todos los negocios.
2. Impórtalo en otro negocio (BASE-F31): cada foto propia se copia a la carpeta del negocio que importa,
   con un nombre nuevo, y su artículo apunta a la copia; los artículos con imagen de la librería la
   enseñan igual.
3. Las plantillas del Hub (restaurante y peluquería, INVENTORY-F12) traen cada artículo con su imagen de
   la librería; el que la librería aún no tiene (las patatas bravas, la lubina a la plancha y el zumo de
   naranja natural del restaurante) se carga sin foto, nunca con la de otro producto, aunque se le parezca
   (otro pescado, el brick de zumo de una tienda).
Entra: el archivo exportado (.blueprint.zip) con sus fotos.
Sale: los artículos con su foto en el negocio que importa. Importar dos veces el mismo archivo no
duplica ni los artículos ni sus fotos: el artículo que ya está (el mismo SKU) se salta, y con él su
foto. Deshacer la importación (BASE-F34) borra también las fotos que copió, y restablecer Inventario
(BASE-F37) borra sus artículos y sus fotos propias.
Si falla: una foto que falta en el archivo, o una imagen que la librería ya no tiene, no impide importar
el artículo: entra sin foto (con sus iniciales) y el informe de la importación lo dice. Una foto que no
cabe en el espacio del plan del negocio que importa deja su artículo sin foto, con el motivo en el
informe. El archivo pesa 20 MB como mucho, 100 MB descomprimido, con 1 000 entradas como mucho (antes 5 MB,
50 MB y 200): caben 300 fotos de 60 KB. Una foto de dentro que no es un WebP de hasta 2 MB hace que el archivo no
se pueda leer («El fichero trae una foto que no es una imagen WebP de hasta 2 MB, así que no se puede leer.»).
Implicados: BASE-F31, BASE-F34, BASE-F35, BASE-F36, BASE-F37, INVENTORY-F12

### INVENTORY-F34 Recuperar un producto eliminado
Estado: hecho
Actor: el personal de ERPlora, cuando el negocio lo pide (en el negocio ninguna pantalla deshace una eliminación)
Pantalla: ninguna del negocio; el admin de Hubs › Copias aparte › «Recuperar en el negocio…» (BASE-F114)
Pasos:
1. El negocio eliminó por error uno o varios productos (INVENTORY-F04) y pide recuperarlos.
2. El personal de ERPlora hace una copia aparte del negocio de un momento anterior y recupera desde ella los
   productos (BASE-F114, pasos 6 a 11).
3. Cada producto que el negocio eliminó y aún guarda vuelve a **Productos**, al TPV y al catálogo de venta: EL MISMO
   producto, con su SKU, su EAN-13, sus categorías que siguen vivas y la que vuelve con la recuperación si el negocio
   la eliminó después (INVENTORY-F07), su categoría fiscal, su stock y su imagen de la librería, y en
   **Movimientos** su historial entero (inicial, recepciones, ventas, recuentos y bajas) sigue siendo suyo.
   Vuelve activo y a la venta, como al desarchivar en Odoo o Square: si estaba desactivado o marcado como agotado
   antes de eliminarse, se vuelve a hacer a mano (INVENTORY-F03, INVENTORY-F29). Recuperaciones lo cuenta entre los
   restaurados de Productos.
Entra: el producto eliminado, por su identificador, y la imagen que tenía en la copia.
Sale: el producto vivo otra vez, activo y a la venta, sin cambiar ninguno de sus demás datos (salvo la imagen de la
librería que recupera si no tenía ninguna), y el aviso de producto recuperado (`inventory.product.restored`), con el
producto tal como vuelve.
Si falla: no vuelve si el negocio ya hizo otro producto con su SKU o su EAN-13 desde que lo eliminó: se queda el que
hizo, y la recuperación no lo cuenta ni lo crea. Un producto que el negocio ya no tiene en absoluto se crea de nuevo
(INVENTORY-F01), sin stock, con la imagen de la librería y los alérgenos que tenía en la copia; el de una copia de
antes de que los productos tuvieran alérgenos vuelve sin ninguno (INVENTORY-F35). Sobre un producto vivo no falla:
responde bien y vuelve a avisar. Su foto propia no vuelve: se borró al eliminarlo (INVENTORY-F31). La imagen de la
librería sí, porque eliminar se la deja; uno eliminado antes de que se la dejara, que se quedó sin ninguna, recupera
la que tenía en la copia, salvo una que la librería ya no tiene. Sus reglas de descuento de Tarifas se vuelven a activar solas (PRICING-F14) y sus precios en las tarifas vuelven si se
recupera también Tarifas (PRICING-F15), sus grupos de suplementos, si se recupera también Suplementos
(MODIFIER-F10), y sus elecciones en los menús, si se recupera también Menús (COMBO-F15).
Implicados: BASE-F114, INVENTORY-F01, INVENTORY-F03, INVENTORY-F04, INVENTORY-F07, INVENTORY-F16, INVENTORY-F29, INVENTORY-F30,
INVENTORY-F35, PRICING-F14, PRICING-F15, MODIFIER-F09, MODIFIER-F10, COMBO-F13, COMBO-F15

### INVENTORY-F35 Declarar los alérgenos de un producto
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos, Ficha del producto, Importar productos
Pasos:
1. En **Productos**, abre el formulario con **+** o con «Editar». Debajo de «Descripción» sale el bloque
   «Alérgenos», con la nota «Marca los que lleva, también dentro de una salsa, un rebozado o una guarnición.»
   y los catorce alérgenos de declaración obligatoria, cada uno por su nombre y siempre en este orden: Gluten,
   Crustáceos, Huevo, Pescado, Cacahuete, Soja, Leche, Frutos de cáscara, Apio, Mostaza, Sésamo, Sulfitos,
   Altramuces y Moluscos. En el alta no sale ninguno marcado.
2. Toca los que lleva el producto: cada toque marca o desmarca uno. No hay otros: es la lista del reglamento
   europeo y no se amplía.
3. Pulsa «Guardar» o «Guardar cambios», como en el alta y en la edición. Un
   alérgeno marcado sin guardar pregunta antes de cerrar el panel, como cualquier otro campo.
4. La **ficha del producto** dice «Alérgenos: Gluten, Leche», en el orden de la lista, o «Sin alérgenos
   declarados» si no tiene ninguno marcado.
5. Para tener la carta entera por escrito, exporta el catálogo con el botón de exportar CSV: el fichero lleva la columna
   «Alérgenos», con sus nombres separados por comas («Gluten, Leche») y vacía si no tiene ninguno. La
   importación de un CSV reconoce esa columna en los productos que crea, con los nombres en español o en
   inglés, con o sin tildes y en mayúsculas o minúsculas; un SKU que ya existe se omite como siempre y sus
   alérgenos no cambian.
Entra: el producto; la lista de los catorce alérgenos.
Sale: el producto con sus alérgenos, en el mismo paso que el resto del formulario: o se guarda todo o nada.
Inventario avisa del cambio como de cualquier otro, y el catálogo que leen el TPV y Cocina (INVENTORY-F27) lleva
los alérgenos de cada producto. Lo mismo se hace por el asistente o la API, con los mismos permisos («marca gluten
y leche en la hamburguesa» pide antes la tarjeta de confirmación). Un cambio vale para lo que se pida desde ese
momento: una línea ya pedida conserva los alérgenos que tenía al pedirla (SALE-F40).
Si falla: un alérgeno que no es de la lista se rechaza, también por el asistente o la API, y no se guarda nada
(«Ese alérgeno no es uno de los catorce de declaración obligatoria.»). En la importación, una celda con un nombre
que no se reconoce deja la fila como fallida con el motivo «Alérgeno no reconocido:» seguido del nombre que trae el fichero. Quien solo puede ver
productos lee la línea de la ficha, pero no tiene el formulario. Todo rechazo sale dentro del panel, como los del
resto del formulario.
Implicados: INVENTORY-F01, INVENTORY-F02, INVENTORY-F09, INVENTORY-F11, INVENTORY-F27, INVENTORY-F34, SALE-F40, SALE-F41,
KITCHEN-F32

### INVENTORY-F36 Mostrar u ocultar un producto en la página web
Estado: hecho
Actor: administrador, responsable, asistente, API
Pantalla: Productos, Ficha del producto
Pasos:
1. Un producto se vende en el TPV pero no tiene que salir en la carta de la página web del negocio (la comida del
   personal, un plato que solo se ofrece en la barra). En **Productos**, en el menú «⋮» de su fila, toca «Ocultar de
   la página web», o abre «Editar» y apaga el interruptor «Mostrar en la página web»: debajo sale la nota «El
   catálogo de tu página web no lo enseña; el TPV lo sigue vendiendo.». Pulsa «Guardar cambios».
2. Al dar de alta un producto el interruptor sale encendido: se ve en la página web salvo que lo apagues.
3. La ficha del producto dice «Página web: Visible» u «Oculto».
4. Para que vuelva a salir, toca «Mostrar en la página web» en el «⋮» de su fila o enciende otra vez el interruptor.
Entra: el producto (por la pantalla, o por su SKU o su nombre desde el asistente o la API, que lo hacen con el mismo
cambio del producto, INVENTORY-F02, y los mismos permisos: «oculta el producto Café de la página web» pide antes la
tarjeta de confirmación) y si se muestra o no.
Sale: el producto con la marca; Inventario avisa del cambio (`inventory.product.updated`, con `show_on_website`). La
carta de la página web (WEBSITE-F05) deja fuera los productos ocultos, también en la vista previa, y no ocupan sitio
en sus 200 elementos; la página publicada lo refleja en la siguiente visita, como mucho al minuto. El TPV, Cocina y
Menús no cambian: un producto oculto se sigue vendiendo, y agotarlo o desactivarlo no le quita la marca. Los productos
que ya existían salen en la página web, como hasta ahora. Recuperar el negocio desde una copia aparte (BASE-F114)
devuelve cada producto con su marca. Una copia de seguridad o una plantilla de «Datos y copias» (BASE-F35) dice qué
productos están ocultos y, al cargarla (BASE-F31), los que entran siguen ocultos; el producto que el negocio ya tenía
se queda como estaba, y un archivo que no lo dice trae sus productos visibles.
Si falla: el motivo sale en un aviso que flota, sin mover la tabla, o dentro del formulario («No se pudo actualizar el producto» o el que dé
la app). Quien no puede cambiar productos ve la línea de la ficha, pero no las acciones ni el formulario.
Implicados: INVENTORY-F02, INVENTORY-F27, WEBSITE-F05, WEBSITE-F10, BASE-F31, BASE-F35, BASE-F114

### INVENTORY-F37 Ordenar las categorías del TPV
Estado: hecho
Actor: administrador, responsable, asistente, API
Pantalla: Categorías
Pasos:
1. Al abrir **Categorías**, la tabla sale en el orden del TPV: por la posición de cada categoría y, a igual posición,
   por nombre. Tocar la cabecera de una columna la ordena por esa columna, como en las demás tablas.
2. El botón con el icono de ordenar, «Ordenar categorías» (sin texto: su nombre va como etiqueta y como título), abre la
   ventana «Ordenar categorías»: todas las categorías en el orden del TPV, una por fila, cada una con su asa para
   arrastrarla y sus botones «Subir» y «Bajar» (la primera no sube y la última no baja). El botón sale a quien puede
   cambiar categorías y cuando hay dos o más.
3. Arrastra cada categoría por su asa hasta su sitio, o muévela con «Subir» y «Bajar», que hacen lo mismo con un toque o
   con el teclado, sin arrastrar.
4. Pulsa «Guardar»: el orden se guarda entero de una vez y la tabla y la tira de categorías del TPV lo enseñan sin
   recargar. «Cancelar», la «×», Escape o el botón atrás del móvil cierran la ventana sin cambiar nada cuando no hay
   nada movido; con algo movido preguntan antes «¿Descartar los cambios?», como en la ventana de la categoría.
Entra: todas las categorías del negocio en el orden nuevo (`inventory.category.reorder`, con el permiso de cambiar
categorías). El asistente y la API ordenan con la misma acción, nombrando cada categoría por su nombre o su
identificador, y la tarjeta de confirmación las enseña en el orden nuevo («Orden: Entrantes, Principales, Postres,
Bebidas»). Mover una sola sigue siendo cambiar su posición (INVENTORY-F06).
Sale: cada categoría con la posición de su sitio en la lista, todas en el mismo paso: se guardan todas o ninguna.
Inventario avisa una vez (`inventory.category.reordered`), y las pantallas abiertas y el TPV lo recogen. Una categoría
nueva sigue entrando la última (INVENTORY-F06), y las que llegan al importar (INVENTORY-F10) o con la plantilla del
sector (INVENTORY-F12) entran como hasta ahora y se ordenan aquí después; los productos y su orden no cambian.
Si falla: si mientras la ventana estaba abierta alguien crea o elimina una categoría, no se guarda nada y la ventana
dice «Las categorías han cambiado mientras las ordenabas: revisa el orden y vuelve a guardar.» con la lista de ahora.
Otro rechazo sale dentro de la ventana con su motivo y el orden movido se queda para guardarlo otra vez. Quien no puede
cambiar categorías no ve el botón, y la acción se lo niega también por el asistente y la API.
Implicados: INVENTORY-F06, INVENTORY-F08, INVENTORY-F10, INVENTORY-F12, SALE-F01

### INVENTORY-F38 Traducir un producto o una categoría para la carta pública
Estado: no hecho — el nombre y la descripción se guardan en un solo idioma (hub#2312)
Actor: administrador, responsable, asistente, API
Pantalla: Productos, Ficha del producto, Categorías
Pasos:
1. Un restaurante recibe clientes extranjeros y quiere que lean sus platos en su idioma. En **Productos**, abre el alta
   con **+** o «Editar». Debajo de «Descripción» sale el bloque «En inglés» (en un negocio en inglés, «En español»), con
   su «Nombre» y su «Descripción», vacíos hasta que se escriben, y la nota «Lo ven los clientes con el móvil en ese
   idioma, en tu página web y en la carta para pedir.».
2. Escribe el nombre y, si quieres, la descripción en ese idioma y pulsa «Guardar» o «Guardar cambios». Lo que se deja
   vacío sale como se escribió.
3. En **Categorías**, el formulario lleva igual el «Nombre» en el otro idioma, debajo del Nombre.
4. La ficha del producto dice «En inglés: Galician-style octopus», o «Sin traducir al inglés» si no tiene nombre en ese
   idioma.
Entra: el producto o la categoría y su texto en el otro idioma de los dos que hablan el Hub y sus páginas públicas
(español e inglés): el que no es el idioma del negocio.
Sale: el producto o la categoría con su traducción, en el mismo paso que el resto del formulario: o se guarda todo o
nada; Inventario avisa del cambio como de cualquier otro. La carta de la página web (WEBSITE-F13) y la carta para pedir
(ONLINE_ORDER-F18) la enseñan a quien tiene el móvil en ese idioma. El TPV, Cocina, las comandas, los tiques y las
facturas siguen con el nombre que se escribió: la traducción es solo para el cliente que lee la carta. Cambiar el nombre
no borra la traducción. Lo mismo se hace por el asistente o la API, con los mismos permisos: «pon en inglés el nombre del
pulpo» pide antes la tarjeta de confirmación con el texto que va a guardar. Una copia de seguridad o una plantilla de
«Datos y copias» (BASE-F35) lleva las traducciones, y al cargarla (BASE-F31) vuelven con su producto o su categoría.
Si falla: un nombre traducido más largo que el del producto (200 caracteres) o el de la categoría (100) se rechaza
dentro del panel con su motivo, y no se guarda nada. Quien solo puede ver productos lee la línea de la ficha, pero no
tiene el formulario.
Implicados: INVENTORY-F02, INVENTORY-F06, WEBSITE-F13, ONLINE_ORDER-F18

### INVENTORY-F39 Bajar el stock al entregar un pedido de venta
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Pedidos de venta entrega y factura un pedido (SALES_ORDER-F06). En Inventario no se hace nada a mano.
2. Por cada línea, Inventario baja lo entregado: las cajas de un producto por unidades o los kilos reales de uno que se
   vende al peso, en la unidad del producto.
3. Se comprueba en **Movimientos**: una línea «Venta» por línea del pedido, con el número del pedido y el de su factura
   como referencia, y el saldo que quedó.
Entra: el pedido entregado, de Pedidos de venta: su número, el de su factura y cada línea con su producto y la cantidad
entregada.
Sale: el stock baja y queda el movimiento «Venta», como en una venta del TPV (INVENTORY-F21): sin control de stock no
mueve nada, un servicio tampoco, y con «Permitir vender sin stock» apagado un artículo que no alcanza no baja. Inventario
avisa de que el stock cambió y, si cruza el mínimo, del cruce (INVENTORY-F18).
Si falla: el pedido ya está facturado. Si Inventario no puede aplicarlo en ese momento, se reintenta solo; el mismo
pedido entregado dos veces baja una sola vez.
Implicados: SALES_ORDER-F06, SALES_ORDER-F07

### INVENTORY-F40 Rellenar los campos propios del negocio en un producto y buscar por ellos
Estado: hecho
Actor: administrador, responsable
Pantalla: Productos
Pasos:
1. El negocio crea sus campos en Ajustes · Campos, en «Campos de» «Productos».
2. En **Productos**, el formulario de **+** y el de «Editar» los enseñan al final, en «Campos personalizados», cada uno
   con su forma. Se rellenan y se guardan con el resto del producto.
3. La ficha del producto los enseña con su valor, o «—» sin él.
4. El buscador de la tabla encuentra también lo que dicen los de texto. Los de selección y los de sí o no son filtros;
   «No» incluye los productos que no lo tienen dicho.
5. **Descargar** los lleva, cada uno en su columna; en la tabla no son columna. El CSV se vuelve a importar con ellos.
Entra: los campos del negocio, de la plataforma.
Sale: el producto con sus valores; Inventario avisa del cambio como en cualquier edición. Son datos internos: no salen en
el TPV, en la etiqueta, en un tique ni en la página web. En una copia de seguridad o una plantilla viajan los campos y
sus valores, cada uno en el producto con ese SKU.
Si falla: el motivo sale debajo de su campo y no se guarda nada del producto: «Este campo es obligatorio.», «Introduce un
número.», «Introduce una fecha válida.». Un campo obligatorio se pide al guardar el formulario; no lo piden la
importación, el interruptor de la tabla ni un alta del asistente o de la API que no diga ninguno.
Implicados: BASE-F145, INVENTORY-F01, INVENTORY-F02

## Qué comparten los verticales

El restaurante usa Inventario para la carta y la peluquería para los productos de venta, con las
mismas pantallas, los mismos ajustes y la misma reacción a la venta. No hay ningún ajuste por
vertical: tocar una pieza de esta tabla afecta a los dos negocios.

| Pieza compartida | Flujos que la usan |
|---|---|
| El formulario del producto (mismo panel para alta y edición; categoría fiscal obligatoria, sin opción por defecto) | F01, F02, F05, F08, F20, F26 |
| El selector de categoría fiscal con nombre y tipo («· 21 %», «exento»), leído de Impuestos | F01, F02, F06, F09 |
| El control de stock que vale para un artículo: el suyo, o el del negocio si no lo fijó; un servicio nunca | F17, F18, F19, F20, F21, F22 |
| La regla de bajar stock: saldo y movimiento en el mismo paso; con «Permitir vender sin stock» apagado, no baja si no alcanza | F15, F21, F22 |
| El libro de movimientos (no se edita; el saldo se explica por él; la anulación devuelve lo que él dice) | F01, F09, F12, F13, F14, F15, F16, F21, F22, F23 |
| El umbral de stock bajo de cada producto y el aviso de cruce | F13, F14, F15, F17, F18, F21, F23 |
| La unidad de medida y su escalón | F01, F02, F09, F13, F14, F15, F26 |
| El catálogo de venta que leen Ventas, Cocina y Menús (solo productos activos y no eliminados) | F03, F04, F08, F27 |
| Los textos fiscales aprendidos en Impuestos al importar | F09, F10 |
| La foto del artículo: de la librería común o propia, con las iniciales si no hay | F30, F31, F32, F33 |

## Servicios: lo que entra y lo que sale

Todo lo que Inventario hace se puede pedir por tres puertas, siempre con las mismas reglas y los
mismos permisos: sus **pantallas**, el **asistente** y la **API**. Esta sección es la lista
completa. Las consultas se ejecutan sin preguntar; las acciones, desde el asistente, piden antes la
tarjeta de confirmación («un clic» o «escribe para confirmar», según el riesgo).

Por el asistente (también por voz) y por la API, un producto se nombra por su SKU o por su nombre, y una
categoría por su nombre, además de por su identificador: «da de baja 2 botellas de vino tinto» basta. Si
el nombre casa con varios, Inventario no elige: dice cuáles son y pregunta cuál. Toda lista se puede
buscar y va por páginas de hasta 100. Antes de una acción, el asistente pide confirmar con su tarjeta (BASE-F97), que
nombra cada registro como lo nombran las pantallas, nunca por su identificador: el producto por su nombre
(«Producto: Vino tinto»), la categoría por su nombre («Categoría: Bebidas»), las categorías de un producto una a una
(«Categorías: Bebidas, Vinos») y cada línea de una recepción con su producto y su cantidad («Recibir en Inventario:
Vino tinto · 6; Cerveza · 2,5»). Lo que quien pregunta no
puede ver, o lo que ya no existe, no sale. Una acción que nombra un producto o una categoría que el negocio no tiene, o
un nombre que casa con varios, no saca tarjeta: antes de pedir el sí, Inventario lo busca como lo buscará la acción, y
el asistente dice cuál no está (en una recepción, en qué línea) o pregunta cuál es.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los productos con su stock y si están agotados, con búsqueda, filtros (nombre, SKU, precio, stock, estado, agotado) y páginas; «a la venta» da lo que ofrece el TPV | ver productos | F03, F05, F27, F29, F32, F33, F36, F40 | `inventory.product.list` |
| La ficha completa de un producto (por su id, su SKU o su nombre) | ver productos | F02, F25, F40 | `inventory.product.get` |
| El catálogo de venta entero: productos a la venta (activos y no agotados) con precio, coste (vacío para quien no ve los costes), categoría fiscal, unidad, alérgenos, descripción, foto y si llevan control de stock | ver productos | F27 | `inventory.product.list_for_sale` |
| Los productos en su umbral o por debajo, del que menos tiene al que más | ver productos | F17 | `inventory.product.list_low_stock` |
| Qué categorías tiene cada producto activo | ver productos | F08, F27 | `inventory.product_category.list` |
| Las categorías, con cuántos productos activos tiene cada una (agotados incluidos, lo que enseña el TPV) | ver categorías | F06, F27 | `inventory.category.list` |
| Una categoría por su id o su nombre: lo que lee la tarjeta del asistente para nombrarla (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver categorías | F06, F07, F08 | `inventory.category.get` |
| El producto que nombra un recuento, una baja de stock o poner o quitar un producto de una categoría, como lo encontrará la acción: lo que el asistente comprueba antes de su tarjeta y lo que la tarjeta dice; no es herramienta del asistente ni tiene ruta en la API | mover stock o cambiar productos | F08, F14, F15 | `inventory.product.check` |
| Los productos de cada línea de una recepción, todas o ninguna: lo que el asistente comprueba antes de su tarjeta; no es herramienta del asistente ni tiene ruta en la API | mover stock | F13 | `inventory.product.bulk_check` |
| La categoría en la que se pone o de la que se quita un producto, como la encontrará la acción: lo que el asistente comprueba antes de su tarjeta y lo que la tarjeta dice; no es herramienta del asistente ni tiene ruta en la API | cambiar productos | F08 | `inventory.category.check` |
| El libro de movimientos: fecha, producto, tipo, cantidad, lo que costaba la unidad entonces (vacío para quien no ve los costes), saldo, motivo, referencia y quién lo hizo | ver stock | F16 | `inventory.movement.list` |
| Las cifras del panel: productos seguidos, en stock, agotados, en stock bajo, valor a coste (vacío para quien no ve los costes) y número de productos activos | ver productos | F17, F28 | `inventory.stock.get_summary` |
| Las unidades de medida con su escalón | ver productos | F26 | `inventory.unit.list` |
| Los ajustes del inventario | gestionar ajustes | F19 | `inventory.config.get` |
| Hasta cinco imágenes de la librería para la foto de un producto, por su nombre y tituladas en el idioma de quien pregunta; no pone ninguna | ver productos | F30 | `inventory.product.suggest_image` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Confirmación en el asistente | Flujos | Servicio |
|---|---|---|---|---|
| Da de alta un producto, con sus categorías, sus alérgenos y su stock inicial | dar de alta productos | un clic | F01, F20, F26, F35, F36, F40 | `inventory.product.create` |
| Da de alta muchos productos de una vez y dice qué fila entró, cuál se omitió y cuál falló | importar productos | un clic | F09, F12, F26, F33, F35 | `inventory.product.bulk_create` |
| Cambia un producto: datos, alérgenos, activo o inactivo, control de stock y categorías | cambiar productos | un clic | F02, F03, F05, F08, F12, F20, F35, F36, F40 | `inventory.product.update` |
| Elimina un producto | eliminar productos | escribir para confirmar | F04 | `inventory.product.delete` |
| Devuelve al catálogo un producto eliminado, tal como era (solo el sistema, al recuperar desde una copia aparte) | sistema | no es del asistente: solo lo hace la plataforma | F34 | `inventory.product.restore` |
| Marca un producto como agotado o lo vuelve a poner a la venta | cambiar productos | un clic | F29 | `inventory.product.set_sold_out` |
| Pone la foto de un producto, de la librería, o se la quita | cambiar productos | un clic | F12, F30, F33 | `inventory.product.set_image` |
| Sube la foto propia de un producto (JPG, PNG o WebP de hasta 2 MB; se guarda en WebP de 512 × 512) | cambiar productos | no es del asistente: el archivo se elige en la ficha | F31, F33 | `inventory.product.upload_image` |
| Añade un producto a una categoría (también la plataforma, al recuperar desde una copia aparte una categoría eliminada con los productos que el negocio conserva) | cambiar productos | un clic | F08, F07 | `inventory.product_category.add` |
| Quita un producto de una categoría | cambiar productos | un clic | F08 | `inventory.product_category.remove` |
| Crea una categoría | crear categorías | un clic | F06, F12 | `inventory.category.create` |
| Crea muchas categorías de una vez, con informe por fila | crear categorías | un clic | F10 | `inventory.category.bulk_create` |
| Cambia una categoría | cambiar categorías | un clic | F06 | `inventory.category.update` |
| Elimina una categoría y desvincula sus productos | eliminar categorías | escribir para confirmar | F07 | `inventory.category.delete` |
| Devuelve una categoría eliminada, como una nueva, con los productos eliminados que tenía (solo el sistema, al recuperar desde una copia aparte) | sistema | no es del asistente: solo lo hace la plataforma | F07, F34 | `inventory.category.recover` |
| Ordena las categorías del TPV, todas de una vez | cambiar categorías | un clic | F37 | `inventory.category.reorder` |
| Exporta productos o categorías a CSV | exportar productos | un clic | F11, F35 | `inventory.product.export`, `inventory.category.export` |
| Registra una recepción de mercancía (uno o varios productos, coste y albarán) | mover stock | un clic | F13 | `inventory.stock.receive` |
| Aplica un recuento: el saldo pasa a ser lo contado, con motivo | mover stock | un clic | F14 | `inventory.stock.count` |
| Da de baja una cantidad sin venta (merma, rotura, consumo propio), con motivo | mover stock | un clic | F15 | `inventory.stock.write_off` |
| Manda a imprimir la etiqueta del código de barras | ver productos | un clic | F25 | `inventory.product.print_label` |
| Guarda los ajustes | gestionar ajustes | un clic | F19 | `inventory.config.update` |

### Lo que avisa (para las apps que quieran reaccionar)

| Aviso | Cuándo | Qué lleva | Quién lo usa | Servicio |
|---|---|---|---|---|
| Producto nuevo | Alta por pantalla, importación, plantilla, asistente o API | El producto y sus categorías | Flujos; paneles del Inicio | `inventory.product.created` |
| Producto cambiado | Cambio, activar o desactivar, marcar agotado o volver a la venta, mostrar u ocultar en la página web | El producto como queda, también si está agotado y si la página web lo enseña | Flujos; paneles del Inicio; el TPV, Cocina y Menús | `inventory.product.updated` |
| Producto eliminado | Eliminar | Cuál era (SKU y nombre) | Flujos; paneles del Inicio | `inventory.product.deleted` |
| Producto recuperado | Recuperar un producto eliminado (también la repetición) | El producto como vuelve | Flujos; paneles del Inicio | `inventory.product.restored` |
| Producto añadido a una categoría | Alta, cambio o enlace suelto | Producto y categoría | Flujos | `inventory.product.categorized` |
| Producto quitado de una categoría | Cambio, enlace suelto o categoría eliminada | Producto y categoría | Flujos | `inventory.product.uncategorized` |
| Stock cambiado | Cualquier movimiento: inicial, recepción, recuento, baja, venta, anulación | Producto, cantidad, saldo y tipo de movimiento | Panel y paneles del Inicio | `inventory.stock.changed` |
| Cruce del mínimo | Un artículo con control cruza su umbral, hacia abajo o «recuperado» | Producto (SKU y nombre), cantidad antes y después, umbral, tipo de movimiento, venta o albarán | Flujos (avisar para reponer) | `inventory.stock.threshold_crossed` |
| Categoría nueva, cambiada o eliminada | Crear, cambiar o eliminar una categoría | Cuál (id y nombre) | Las pantallas abiertas | `inventory.category.created`, `.updated`, `.deleted` |
| Categorías reordenadas | Guardar el orden nuevo de la tira del TPV | Nada | Las pantallas abiertas y el TPV | `inventory.category.reordered` |
| Ajustes cambiados | Guardar los ajustes con algún cambio | Nada | El Panel y las listas abiertas | `inventory.config.updated` |

Los avisos llevan solo lo que dice la columna «Qué lleva»: ni la identidad fiscal del negocio ni
datos de quien lo provocó.

### A qué reacciona (avisos de otras apps)

| Aviso de | Qué hace Inventario | Flujos | Servicio que escucha |
|---|---|---|---|
| Ventas: venta cobrada | Baja el stock de cada línea y de los componentes de los menús | F21, F22 | `sale.sale.completed` |
| Ventas: venta anulada | Repone exactamente lo que esa venta bajó | F23 | `sale.sale.voided` |
| Ventas: venta devuelta | Repone las unidades de las líneas que vuelven, una vez por devolución | F24 | `sale.sale.refunded` |
| Pedidos de venta: pedido entregado | Baja el stock de lo que entregó, por las cajas o por los kilos reales | F39 | `sales_order.order.delivered` |

### Lo que necesita de otras apps

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Impuestos | Las categorías fiscales con su tipo, para el selector (también para nombrar la elegida cuando no está entre las primeras) y para importar productos | F01, F02, F06, F09 | `tax.category.list` |
| Impuestos | Comprobar al guardar o importar que la categoría fiscal elegida existe y sigue activa, y saber qué productos no la tienen (lectura directa: es una app requerida) | F01, F02, F05, F06, F09, F10 | modelo `tax.TaxCategory` |
| Impuestos | Reconocer el texto de la columna fiscal de un CSV: la clave, el nombre en cualquier idioma o un texto aprendido | F09, F10 | `tax.alias.resolve` |
| Impuestos | Crear una categoría fiscal o aprender un texto desde la importación | F09 | `tax.category.create`, `tax.alias.create` |
| Ventas | El número del tique o la factura de una venta, para la Referencia de un movimiento | F16 | `sale.sale.get` |
| Impresión | Mandar la etiqueta a la impresora con la función «Etiqueta» | F25 | `printing.job.create` |
| Plataforma | La moneda del negocio (la de su país; en el hub propio de ERPlora, la del país de su emisor), para escribir los precios y costes del CSV, leerlos al importar y ponerla en la etiqueta | F09, F11, F25 | `base.business.get` |
| Plataforma | El título de la imagen de la librería que se pone a un artículo, para que la tarjeta del asistente la nombre por su título y no por su referencia | F30 | `base.catalog_image.get` |

Inventario no usa nada más de otras apps: el número de una venta le llega en su aviso, y el de su tique o
factura se lo da Ventas, no Facturación.

### Quién puede qué

| Permiso | Administrador | Responsable | Empleado | Cajero | Servicio |
|---|---|---|---|---|---|
| Ver productos | sí | sí | sí | sí | `inventory.view_product` |
| Ver categorías | sí | sí | sí | sí | `inventory.view_category` |
| Ver stock y movimientos | sí | sí | sí | sí | `inventory.view_stock` |
| Dar de alta productos | sí | sí | no | no | `inventory.add_product` |
| Cambiar productos | sí | sí | no | no | `inventory.change_product` |
| Eliminar productos | sí | sí | no | no | `inventory.delete_product` |
| Crear categorías | sí | sí | no | no | `inventory.add_category` |
| Cambiar categorías | sí | sí | no | no | `inventory.change_category` |
| Eliminar categorías | sí | sí | no | no | `inventory.delete_category` |
| Importar productos | sí | sí | no | no | `inventory.import_product` |
| Exportar productos | sí | sí | no | no | `inventory.export_product` |
| Mover stock (recibir, contar, dar de baja) | sí | sí | no | no | `inventory.adjust_stock` |
| Gestionar ajustes | sí | sí | no | no | `inventory.manage_settings` |

Son los permisos de fábrica de cada perfil; el administrador los puede cambiar en Roles. El
administrador lo puede todo. Ningún perfil devuelve al catálogo un producto ni una categoría eliminados: lo hace el sistema
cuando el personal de ERPlora recupera desde una copia aparte (INVENTORY-F07, INVENTORY-F34, `inventory.system`, que
tampoco tiene ningún rol). La app los comprueba en todas las puertas (pantalla, asistente y
API), no solo en la pantalla.

## Para quien lo mantiene
Lo que sigue es para quien cambia la app; quien la usa puede parar aquí.

- **Orden de las listas** (`base.ordering.list_order_for`): productos, los de poco
  stock, categorías y movimientos van por la columna elegida y desempatan por `id`, todo en la dirección de la lista: la
  descendente es la ascendente leída al revés, empates incluidos, y los CSV salen en el mismo orden. Lo fijan
  `test_ties_go_by_id_in_the_lists_own_direction` y `test_an_export_settles_its_ties_the_way_the_list_does`, por lista.

- **Palabras del asistente** (`assistant_synonyms`, en `apps.py`): para el Hub, «unidades» son las unidades de medida
  (`inventory.unit`), y «albarán», «mercancía» o lo que «entran», la mercancía que recibe `inventory.stock.receive`
  (F13). También lo es una cantidad con su unidad («20 kilos de», «5 cajas de», «10 litros de», «3 sacos de», «500
  gramos de», y en inglés «kilos of», «boxes of»…), que además es el stock del producto (`inventory.stock`, F14 y F15):
  «registra una entrada de 20 kilos de harina» ofrece recibir la mercancía aunque Caja lea «una entrada» como un
  movimiento del cajón. No entran las botellas, las latas ni las unidades, que cuentan también una línea de venta o un
  carrito, ni «kilo de» suelto, de lo que se vende a peso; y como «cajas de» lo dice también quien nombra sus cajas
  («las cajas de la tienda»), Caja lee «cajas de la» como sus cajas. Lo que se apunta como llegado es también
  mercancía y stock: «apunta que han llegado 12 unidades de tarta» (que se lee «apunta que llegan…»), y lo mismo con
  «apúntame», «anota» y «registra que…». Nunca «llegan» ni «llegado» sueltos, que dice también la gente que llega («han
  llegado dos más para la mesa 7», «ya llegan los de la reserva», «ha llegado la clienta de la cita»), ni «arrived» en
  inglés. Quien apunta que ha llegado gente («apunta que han llegado los de la reserva de Luis») ve también la
  recepción entre las herramientas que se le ofrecen. Un pedido que llega sí es mercancía, porque «pedido» y «order»
  solos son la cuenta de una mesa: «ha llegado el pedido de bebidas», «acaba de llegar el pedido», «el pedido ha
  llegado», «the drinks order just came in», «the order has arrived». El pedido de un cliente se toma, se manda a cocina
  o se sirve, pero no llega: «pon el pedido de bebidas en la mesa 4» no ofrece la recepción. Con un pedido de bebidas que
  llega, el turno ofrece la recepción y, por si al final era de una mesa, añadir la línea a su cuenta: en inglés se ofrece
  también y en español la encuentra la búsqueda de su tarea. Lo comprueba `tests/test_assistant_asks.py`.

- **Recuperar desde una copia aparte** (BASE-F114): `apps.py` responde a la plataforma (`recoverable_from_copy`,
  `base.recovery.Recoverable`) con tres declaraciones, por este orden, leídas de la copia por SQL sobre los nombres de los
  modelos (la copia no es un negocio y no tiene alias). Primero las categorías vivas de la copia
  (`queries.recovery.categories_in_copy`, con sus productos vivos en `product_ids`): cada una que el negocio no tiene
  (`queries.recovery.categories_not_in_business`) se crea por `inventory.category.recover` (permiso `inventory.system`, sin
  ruta; el alta de la pantalla más, en el mismo paso, el enlace de los productos de la copia que el negocio guarda
  eliminados y se pueden restaurar, para que vuelvan dentro). Una categoría
  de la copia es la del negocio por su id mientras siga viva (aunque se renombrara); si no, una viva con su nombre
  (`_same_name`) que no sea ninguna de la copia, cada una por una sola, la más antigua por la más antigua
  (`_categories_held`). Después los productos vivos de la copia (`queries.recovery.products_in_copy`, con todas las categorías
  vivas de la copia en `copy_categories`, la misma en cada uno): los que el negocio aún guarda eliminados vuelven
  primero, los mismos, por `inventory.product.restore` (`queries.recovery.products_deleted_in_business` y `_restorable`: nunca
  uno cuyo SKU o EAN-13 tiene ya otro vivo; INVENTORY-F34, avisa `inventory.product.restored`, que está en
  `events.PRODUCT_EVENTS`); y los que ya no tiene en absoluto (`queries.recovery.products_not_in_business`: ni guardado, vivo o
  eliminado, ni otro vivo con su SKU o su EAN-13) se crean, cada uno por `inventory.product.create` con la clave de su
  categoría fiscal y sus categorías aquí por la misma regla (`_categories_held`: la misma, o la que acaba de volver o
  el negocio volvió a crear con su nombre), activo o no como estaba (`ProductIn.is_active`), sin stock (el saldo de la
  copia es de otro día). No es `inventory.product.create` sino `inventory.product.recover` (permiso `inventory.system`,
  sin ruta, `ProductRecoverIn`): el alta de la pantalla y, en el mismo paso, la imagen que tenía en la copia, como la
  pone la pantalla con `set_image` (`base.images.from_copy`, la misma regla que Servicios: la de la librería, salvo una
  que la librería dice que ya no tiene; nunca una foto propia; con la librería sin leer, tal como estaba, para no dejar
  el producto fuera). El
  eliminado vuelve con la suya porque `inventory.product.delete` no le quita la de la librería, solo la foto propia;
  al que se eliminó antes de eso, sin ninguna, `inventory.product.restore` le devuelve la de la copia en el mismo paso
  y con la misma regla (`ProductRestoreIn`: el `id` y la `image` del registro leído, que es lo que la plataforma le
  da de la copia, `base.tenancy.recovery._restore_input`). Uno que el negocio tiene vivo no cambia.
  Al final, los enlaces vivos de la copia (`queries.recovery.product_links_in_copy`:
  producto y categoría vivos allí, con el id del enlace y `copy_categories`): cada uno que le falta a una categoría que
  trajo una recuperación (`queries.recovery.product_links_not_in_business`: la de la copia ya no está viva aquí y la que ocupa su
  sitio por `_categories_held` la creó una recuperación, `created_by` según `base.recovery.brought_back`; el producto
  sigue vivo aquí y fuera de ella) se crea por la operación de la pantalla, `inventory.product_category.add`, que añade
  sin quitar ninguna otra categoría. Va aparte, con su propia cuenta, porque toca lo que el negocio tiene. Una categoría
  rehecha a mano (`created_by` de una persona) o conservada no se rellena. Las categorías y los enlaces se leen desde `0001_initial` y los
  productos desde `0005_product_image`, la que les dio la imagen (a una copia anterior se le niegan los productos con
  `recover_copy_behind`). Sus alérgenos, de `0006_product_allergens`, y si la página web los enseña, de
  `0007_product_show_on_website`, no suben esa migración: están en `copy_columns.LATER_PRODUCT_FIELDS` y se leen solo
  si la tabla de la copia tiene su columna (`pg_attribute`), así que una copia anterior devuelve sus productos sin
  ellos (visibles en la página web). Una migración que añada, quite o renombre una columna que
  se lee cambia también la lectura y su `reads_since`, salvo una columna nueva que pueda faltar en la copia, que va a
  `copy_columns`. Tests: `tests/test_recovery.py`, de punta a punta incluido, `tests/test_copy_columns.py` y el
  contrato de `base/tenancy/tests/test_recovery.py`.
  Las apps cuyos registros de la copia cuelgan de un producto (Tarifas, Suplementos, Menús) no emparejan a su manera:
  piden a `queries.recovery.products_standing_for` (`{id allí: SKU allí}`) el producto del negocio que hace de cada uno que ya
  no está vivo aquí: el vivo con su SKU que hizo una recuperación (`base.recovery.brought_back`), la de esta pasada u
  otra anterior. Uno vivo es él mismo y no sale; uno hecho a mano con su SKU es del negocio y no hace de ninguno.

## El servidor

- **Anatomía**: `apps.py`, `models.py`, `migrations/`, `schemas/`, `queries/`, `services/`,
  `events.py`, `live.py`, `api.py`, `admin.py`, `locale/` y un `tests/test_<fichero>.py` por fichero.
  Las páginas (`frontend/`): Panel, Productos, Movimientos, Categorías y Ajustes.
- **31 operaciones** (12 consultas y 19 acciones), todas con `ai` (descripción y, en las acciones,
  riesgo: `high` para eliminar e importar) y con `expose_api` salvo las tres reacciones a Ventas. Las
  rutas no llevan parámetros: el producto o la categoría viajan en la entrada. Después llegaron las tres de la
  foto (F30, F31) y `inventory.category.get`, lectura interna (`ai=INTERNAL`, sin API): solo nombra la categoría en
  la tarjeta del asistente; el modelo encuentra las categorías en su lista. Toda escritura que el asistente ofrece y
  nombra un producto o una categoría declara su comprobación previa (`ai={"check": …}`, base.E012): `inventory.product.get`
  o `inventory.category.get` si la nombra como su `id`, y si no una de las lecturas internas de `queries/write_checks.py`
  (`inventory.product.check`, `inventory.product.bulk_check` e `inventory.category.check`), que buscan como la
  acción; la recepción y su comprobación comparten `line_products` (`tests/test_write_checks.py`). Poner o quitar un
  producto de una categoría comprueba las dos, el producto y la categoría, y el «sí» queda atado a los dos.
  El producto o la categoría dichos con palabras junto a `product_id` o `category_id` (`_ProductLineRef`,
  `CategoryLinkRefIn`) los lee la tarjeta con esa misma comprobación (`A_PRODUCT_CHECKED`, `A_CATEGORY_CHECKED`): dice
  el que encontró, y unas palabras que valen para varios o para ninguno no sacan tarjeta. Cada comprobación pide lo
  que piden sus escrituras, nunca «ver productos»: `inventory.product.bulk_check`, mover stock;
  `inventory.category.check`, cambiar productos; `inventory.product.check`, cualquiera de los dos (`require_any` de
  `base/permissions.py`, sin permiso declarado, así que no sale en Automatizaciones). Las tres leen la fila con
  `product_of` y `category_of`, no por la puerta de `inventory.product.get`, que pediría verlos.
- **Tarjeta de confirmación del asistente** (BASE-F97, hub#526): nombra el registro que una escritura señala por su
  id con las marcas `refers` de `schemas/fields.py`, leídas como quien pregunta: el producto por su `name` con
  `inventory.product.get` (`A_PRODUCT`: el `id` de `ProductRefIn` y el `product_id` de `_ProductLineRef`, también en
  cada línea de una recepción) y la categoría por su `name` con `inventory.category.get` (`A_CATEGORY`: el `id` de
  `CategoryRefIn`, el `category_id` de `ProductCategoryIn` y cada elemento de `category_ids`). El `id` lleva el título
  con la palabra de las pantallas («Producto», «Categoría»; `T_PRODUCT`, `T_CATEGORY`, con su español en el catálogo
  de la app), nunca «Registro»; `product_id` y `category_id` ya salen así por el `verbose_name` de la clave del modelo
  (`StockMovement.product`, `ProductCategory.category`). Sin persona detrás, sin `inventory.view_product` o `inventory.view_category`, con un
  id de otro negocio o de algo eliminado, el registro queda fuera, nunca su id (`tests/test_assistant_card_records.py`);
  el trinquete `UNNAMED_REFERENCES` de `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca.
  Las listas cerradas de sus escrituras (unidad, tipo de producto) ya llevan su etiqueta en `en` + `es` por los
  `choices` de sus modelos.
- **Requiere `tax`**: producto y categoría tienen FK a `tax.TaxCategory` (`PROTECT`, sin acceso inverso).
  «Sin configurar» (`needs_tax_setup`) = sin categoría fiscal o con una que Impuestos desactivó. Toda
  puerta rechaza una clave inexistente o inactiva. La importación de categorías lee el texto fiscal con
  `tax.alias.resolve` (clave, nombre en cualquier idioma o alias aprendido).
- **Cantidades**: `Decimal` exacto con tres decimales (el escalón más fino, el gramo en el kilo). Las
  ocho unidades son un registro en código (`models.UNIT_SPECS`: tipo, factor como fracción exacta y
  escalón), no una tabla: el negocio nunca crea unidades. Una cantidad fuera del escalón es 409
  `inventory.off_grid_quantity` con su campo; nunca se redondea. Dinero en céntimos enteros. El peso aproximado
  por caja (`box_weight`, en kilos, opcional y mayor que cero) es un dato del producto que solo leen los Pedidos de
  venta: Inventario no lo usa para nada y no viaja en el CSV, como el precio por otra cantidad; una copia o una
  plantilla de «Datos y copias» sí lo lleva.
- **Millares**: los importes agrupan los millares también con cuatro cifras («1.234,56 €»; `formatMoney` de
  `@erplora/ui/components`, con `useGrouping: 'always'`, porque el CLDR del español espera a cinco: hub#525).
- **Campos de importe** (precio, coste, coste unitario; F01, F02, F13): se escriben y se leen con los decimales de
  la moneda del negocio (`useBusinessMoney`, los del servidor, nunca los del navegador). Si el panel se abre antes de
  que `base.business.get` conteste, el precio y el coste que la persona no ha tocado se reescriben desde lo guardado
  en cuanto llega la moneda (o cambia), y con ellos lo que el editar compara para mandar solo lo cambiado; lo ya
  escrito se queda tal cual y se lee en esa moneda al guardar (si no se puede, lo dice el campo), y salir del campo
  no lo reformatea mientras la moneda no se sabe.
- **Referencias de persona**: `find_product` busca por SKU (sin mayúsculas), luego por nombre exacto y
  luego por el único nombre que lo contiene; varios → 409 `inventory.product_ambiguous` con los
  candidatos. Igual `find_category` por nombre o slug.
- **Libro de movimientos**: `_move` escribe saldo y movimiento juntos con la fila del producto
  bloqueada; varios productos se bloquean por orden de id. El cruce del mínimo se decide una vez por
  operación sobre el total (también suelto + dentro de un menú).
- **Inicio**: `setup` y `widgets` de `apps.py` (sin `bell`). El paso `inventory.catalog` lee `active_products` de `inventory.stock.get_summary` (orden 30,
  `required`, permiso `inventory.add_product`, `events.PRODUCT_EVENTS`); las tres cifras leen
  `inventory.stock.get_summary`, y «Productos con menos stock», `inventory.product.list` (los activos con
  control de stock, agotados incluidos, por `stock`, `limit` 5), con permiso `inventory.view_product` y
  `events.FIGURE_EVENTS`, que re-ejecutan las dos consultas (`live.py`). Ningún
  panel fija moneda, idioma ni categoría; un KPI no repite su nombre en
  `options.label` (gh:hub#1105).
- **Ventas**: `events.REACTIONS` lleva `sale.sale.completed` → `inventory.stock.apply_sale`,
  `sale.sale.voided` → `inventory.stock.restore_sale` y `sale.sale.refunded` →
  `inventory.stock.restore_refund`; `events.react` los ejecuta como sistema, cada uno en su transacción.
  La nota por devolución (`RefundStock`, única por `refund_id`) hace que cada una reponga una vez; lo
  que repone sale del libro (venta menos devoluciones anteriores), y la anulación descuenta lo ya
  devuelto. Los tests usan el evento real de Ventas, importando `apps.sale` solo en los tests. Su permiso, `inventory.system`, no lo tiene ningún rol. La nota por venta
  (`SaleStock`: `moved`, `unmoved`, `voided`) hace que la venta baje una vez, que la anulación reponga
  una vez lo que dice el libro y que una anulación que llega antes deje la venta sin efecto. Los entrega
  el relay del outbox del worker (`base/relay.py`): `tests/test_relay.py` cobra, anula y
  devuelve con las operaciones reales de Ventas (y Menús) y pasa un tick real del worker. La forma del evento de Ventas (`sale_id`, `items[]` con `product_id`, `quantity`,
  `is_service` y `components[]`) la fija el WORKBOOK de Ventas.
- **Importar**: el servidor es la autoridad: recibe las celdas como texto ya mapeadas a nuestros
  campos, lee importes y cantidades en formato español o inglés (con los dos separadores manda el de
  la derecha; con solo comas, la coma es el decimal) y devuelve el informe por fila; `dry_run` es el
  ensayo. Hasta 100 filas por llamada: el cliente parte el fichero (y con ello «Parar») y detecta los
  SKU repetidos entre trozos. La adivinanza de cabeceras y la ventana fiscal son de la página.
- **Exportar**: CSV con los formatos CLDR del idioma de la petición (librería `babel`), `;` donde la
  coma es el decimal (Excel en español) y BOM UTF-8. Los importes van en la moneda del negocio y con sus
  decimales; exportar, importar y la etiqueta (F25) la preguntan a `base.operations.business_currency` como toda
  app que cobra (BASE-F50), sin copia propia: la de su país que contesta `base.business.get`, leída como la
  plataforma (una API key solo lleva el permiso de la operación), y en el hub propio de ERPlora, sin negocio en
  erplora.com (su fila del registro y su BD las hace `create_platform_hub`), la del país de su emisor
  (`PLATFORM_ISSUER_COUNTRY`), como Ventas y Tarifas (`tests/test_business_currency.py`);
  la importación acepta su código y su símbolo alrededor de la cifra («PLN12.50», «12,50 zł»), no los de otra.
- **Agotado (INVENTORY-F29, 2026-10-21)**: `Product.is_sold_out` con `db_default=False` (la 0003 solo
  añade la columna: un proceso con el código anterior sigue insertando). «A la venta» = activo y no
  agotado (`queries.products.ON_SALE`): es lo que da el filtro `is_active` de `inventory.product.list` (`false` da
  el resto, inactivos o agotados) y `list_for_sale`; la cifra de cada categoría cuenta los activos,
  agotados incluidos (lo que enseña el TPV); `include_sold_out=true`
  hace que `is_active` sea solo el interruptor (la rejilla, el buscador y el «Todos» del TPV, que enseñan
  lo agotado en gris (SALE-F07), y los selectores de Menús, que configuran y no venden); `status=sold_out` filtra la marca y la fila lleva `is_sold_out`. Menús lee
  `Product.is_sold_out` directamente (`requires`): estado `product_sold_out` y 409 `combo.option_sold_out`. `inventory.product.set_sold_out`
  (permiso de cambiar productos) reutiliza `inventory.product.updated`, con `is_sold_out` en la carga:
  el TPV, Cocina y Menús re-ejecutan sus consultas sin tocar `live.py`. La ficha (`inventory.product.get`)
  sigue dando el artículo, marcado: es lo que lee Ventas al congelar una línea.
- **Mostrar en la página web (INVENTORY-F36)**: `Product.show_on_website` (encendido por defecto, también en la base,
  `db_default`) se cambia con `inventory.product.create` y `inventory.product.update`, sin operación propia, y viaja en
  `inventory.product.updated`. `list_for_sale` lo devuelve y admite `show_on_website=true|false`: la Página web pide
  `true`, así que lo oculto no ocupa sitio en su tope de elementos; el TPV no lo pide. Las acciones de la fila, con las
  de agotado, salen de `frontend/composables/useFlagActions.ts`. No entra en el CSV de importación y exportación, que no
  lleva ninguna otra marca del producto salvo «Activo» en la exportación. En el fichero de «Datos y copias», la fila de
  un producto oculto lleva `show_on_website: false` y la de uno visible no lleva nada (`base/blueprint_products.py`); al
  cargarla se aplica con `inventory.product.update`, tras la importación.
- **Tipo y precio por otra cantidad en la importación (INVENTORY-F01, F09, F26)**: las filas de
  `inventory.product.bulk_create` admiten `product_type`, `price_quantity` y `pricing_unit`, opcionales (vacías:
  `physical`, 1 y la unidad del producto), con las reglas de `inventory.product.create`. La pantalla del CSV no los
  manda y la exportación CSV no los lleva. En el fichero de «Datos y copias», la fila los lleva solo cuando no son esos
  (`base/blueprint_products.py`) y entran al crear el producto, no con un cambio posterior: nunca hay un producto a otro
  precio.
- **Referencia de una venta (INVENTORY-F16, 2026-10-21)**: la nota por venta (`SaleStock`) guarda
  `sale_number` (del aviso `sale.sale.completed`) y `document_number` (el `invoice_number` que da
  `sale.sale.get`, leído como sistema al bajar el stock; vacío si Ventas no lo sabe). `inventory.movement.list`
  devuelve `reference_label` (tique o factura, si no el número de la venta, para venta, anulación y
  devolución; el número del pedido y el de su factura para un pedido de venta entregado, que la nota marca con
  `is_order`; la propia referencia para el resto) y su búsqueda y su filtro de Referencia encuentran una
  venta por cualquiera de los dos números. Migración `0004` solo añade columnas con `db_default` (expand).
- **Etiqueta (INVENTORY-F25, 2026-10-21)**: `inventory.product.print_label` (permiso de ver productos) pide
  a Impresión `printing.job.create` por su nombre (sin `requires`): un `barcode_label` con `product_name`,
  `barcode` (el SKU) y `price` en unidades de la moneda del negocio (`currency`, con la que Impresión le pone
  los decimales y el símbolo; en el hub propio de ERPlora, la del país de su emisor, como al exportar). Sin la cola
  (Impresión no instalada, apagada o sin `printing.print`) responde 409 `inventory.label_queue_unavailable` y la
  ficha imprime desde el navegador; un SKU fuera del ASCII imprimible, 409 `inventory.sku_not_barcode`. La placa
  dibuja el Code 128 con JsBarcode (renderizador a objeto: las barras las pinta Vue, sin HTML) y la impresión del
  navegador es una hoja solo para papel (`@media print`), hecha con el DOM.
- **Avisos añadidos** a la lista del producto: `inventory.category.*` e `inventory.config.updated`, solo
  para refrescar las consultas vivas.
- **Administrador de Django**: CRUD completo de todas las tablas para soporte (PLAN §17), el
  libro incluido: es un segundo camino de escritura que avisa y no impide; ids y fechas automáticas se
  ven pero no se editan. Las pantallas, el asistente y la API siguen sin editar el libro.
- **Pruebas que bloquean**: dos ventas de la última unidad, la misma venta dos veces, una venta y su
  anulación, y dos bajas del saldo entero, a la vez y en dos hilos (`test_services.py`). Con Impuestos
  real, sin dobles (`test_integration_tax.py`): categoría de fábrica y su tipo calculado, categoría
  desactivada rechazada por toda puerta, y textos fiscales leídos por sus alias.
- **Categorías**: nacen con el icono `ion:cube-outline` y el color `#3880ff`.
- **La foto del artículo (INVENTORY-F30 a F33)**:
  - `Product.image`: texto validado con una referencia lógica, nunca una URL (un `.blueprint.zip` es inmutable
    y una URL horneada se pudre si cambia el dominio, el bucket o la CDN): `catalog:<carpeta>/<nombre>` (la
    librería compartida, repo `ERPlora/blueprints`, `img/<carpeta>/<nombre>.webp`, con el manifiesto bilingüe
    `img/catalog.json`: `title` y `tags` en `en` y `es`) o `file:inventory/products/<uuid>.webp` (la foto
    propia, en `hub_files` bajo `hub-<id>/inventory/products/<uuid>.webp`, `base/storage.py::hub_prefix`).
    Vacío = sin foto. Migración que solo añade la columna con `db_default` (expand, reversible).
  - Operaciones, todas con `ai=` (los nombres son de tres partes: `NAME_RE` de `live/operations.py` rechaza
    `inventory.product.image.set`): `inventory.product.suggest_image` (consulta, ver productos: candidatas por
    el nombre del artículo, nunca la fija), `inventory.product.set_image` (acción, cambiar productos, un clic:
    pone un `catalog:` que exista en el manifiesto o vacía; un `file:` solo lo escribe la subida, así nadie
    apunta un artículo a otro archivo del negocio), `inventory.product.upload_image` (acción, cambiar
    productos: ≤ 2 MB, Pillow a WebP 512×512 recortada al centro, el espacio del plan con
    `base.files.space.refuse_past_the_space` → 409 `base.file_no_space` con su frase; borra el `file:` anterior) y,
    en `base`, `base.catalog_image.search` (consulta: título y `tags` del manifiesto en `es` y `en`; título en
    el idioma de quien pregunta, el de la petición). Reutilizan `inventory.product.updated`.
  - Servir: `/p/catalog/<carpeta>/<nombre>.webp` comprueba que el manifiesto la nombra y redirige a su enlace
    firmado en el prefijo compartido del bucket de hubs (`shared/catalog/…`, de solo lectura para los hubs), que
    la da con caché inmutable: el proceso web no lee la foto (`base.media.to_the_bucket`, como `/p/media/`); en
    local sin bucket, la sirve el Hub desde `blueprints/img/` (ruta configurable). Las propias, por
    `/p/media/<hub>/inventory/products/…`: inventory declara esa carpeta en `public_media`, porque la carta de la
    página web las enseña a sus visitantes, sin sesión (WEBSITE-F05).
  - TPV: `apps/sale/frontend/components/pos/ProductTile.vue`, `ServiceTile.vue` y `ComboTiles.vue` pintan la foto con
    `ItemImage` de base (`base/frontend/components/ItemImage.vue`): `image_url` entera (`fit="contain"`: las fotos de
    la librería son recortes sobre blanco y una baldosa ancha solo enseñaría una franja), cargada en diferido, con
    `alt` el nombre; sin foto, o en el `error` de la imagen, las iniciales sobre su color (`initials()` y
    `tileGradient()` viven en `base/frontend/lib/item-image.ts` y `till.ts` los reexporta). El menú lleva foto, de
    la librería o propia, como el artículo: lo decidió Menús con `market-decision` (COMBO-F14, 2026-10-30).
  - Pantallas: un solo campo para artículo, servicio y menú, `base/frontend/components/ImageField.vue` (el borrador
    `ImageDraft` de `base/frontend/lib/item-image.ts`: referencia de la librería, foto propia leída en el
    dispositivo en base64 tras comprobar tipo y 2 MB, o ninguna), con la ventana
    `base/frontend/components/ImageLibraryModal.vue` (`base.catalog_image.search`, 60 por página, pestañas por
    carpeta, la respuesta vieja se descarta). Nada se manda al elegir: `useImageSave` manda, tras guardar el
    artículo, `set_image` (librería o vacío) o `upload_image` (foto propia), y un fallo se queda en el panel con el
    aviso común `base/frontend/components/ImageNotSaved.vue`, cuyo «Reintentar» hace lo mismo que «Guardar
    cambios»: el panel edita desde entonces el registro guardado (`record` de `useImageSave`) y la foto se compara con
    la que tenía al abrirse. La pantalla no usa `suggest_image`: buscar el nombre del
    artículo da las mismas candidatas, paginadas; `suggest_image` es la herramienta del asistente. Lista:
    la identidad de la columna del nombre del `DataTable` (`identity.image`) en `ProductsPage.vue`; ficha: 128 px arriba en
    `ProductDetailModal.vue`. Tests: `base/frontend/lib/item-image.test.ts`, `base/frontend/components/ItemImage.test.ts`,
    `ImageLibraryModal.test.ts`, `ImageField.test.ts`, `frontend/components/ProductFormModal.photo.test.ts`
    («ProductFormModal: photo»), `ProductDetailModal.test.ts`, `frontend/pages/ProductsPage.test.ts`, las baldosas
    en `apps/sale/frontend/components/pos/*Tile*.test.ts`, y en Chrome `tests/e2e/inventory-photo.spec.ts` (F30, F31
    y F32 a 390, 834 y 1440). F33: `base/tests/test_blueprint_images.py`.
  - Blueprint (`base/blueprint/`): los `file:` viajan en `media/…` dentro del zip y al importar se copian con un `<uuid>` nuevo; los `catalog:` viajan tal cual. Importar dos veces
    no duplica (el SKU se salta); `undo` y `reset` borran las copias. Límites
    (`base/tests/test_blueprint_images.py`): `MAX_FILE_BYTES` 20 MB, `MAX_INFLATED_BYTES` 100 MB, `MAX_ENTRIES` 1 000
    y cada `media/` un WebP de `MAX_PHOTO_BYTES` 2 MB (motivo `bad_photo`).
  - La librería es una sola copia para todos los hubs.

## Cobertura contra la referencia

| Elemento de la referencia | Qué hará la app | Flujo |
|---|---|---|
| Ficha con nombre, SKU, precio, coste, categoría fiscal, código de barras y unidad | sí | F01, F02 |
| Foto del artículo en la ficha, la lista y el TPV | sí: de la librería común o propia, con las iniciales si no hay (duda 6) | F30, F31, F32 |
| Fotos de los artículos en la copia o la plantilla exportada | sí: las propias dentro del archivo, las de la librería como referencia | F33 |
| Precio por una cantidad distinta de la unidad (por 100 g, por kg con stock en g) | parcial: solo por el asistente o la API (duda 12) | F01, F26 |
| Categoría fiscal obligatoria y existente al guardar | sí | F01, F02 |
| Activar y desactivar sin borrar | sí | F03 |
| Borrado que conserva el historial y libera el código | sí | F04 |
| Categorías con orden, color e icono para la carta | parcial: se guardan por el asistente o la API; el TPV las enseña por su posición, sin color ni icono (duda 6) | F06, F08 |
| Borrar una categoría desvincula | sí | F07 |
| Importar CSV o Excel con mapeo, ensayo e informe | sí | F09, F10 |
| CSV con punto y coma (el de Excel en español) | sí | F09, F10 |
| Actualizar precios de productos existentes por CSV | no: un SKU que ya existe se omite (duda 9) | F09 |
| Exportar el catálogo entero | sí | F11 |
| Control de stock por artículo con valor por defecto del negocio | sí | F20 |
| Recepción de mercancía con coste | parcial: en pantalla, un producto cada vez y sin albarán (duda 10) | F13 |
| Recuento absoluto con motivo | sí | F14 |
| Merma, rotura o consumo propio con motivo | sí: ventana «Baja» en la fila y la ficha, el asistente y la API | F15 |
| Historial de movimientos con quién y cuándo | parcial: se guarda quién, la pantalla no lo enseña ni filtra por fecha o producto (duda 11) | F16 |
| Alerta de stock bajo | parcial: panel, paneles del Inicio y aviso para Flujos, sin notificación (duda 13) | F17, F18 |
| No vender lo que no hay, o vender en negativo, según el ajuste | parcial: el TPV no lo impide; apagado, la venta no baja nada (duda 1) | F19, F21 |
| Agotado («86»): el TPV lo enseña en gris y no lo vende | sí: «Marcar agotado» en Productos y en la ficha, el asistente y la API | F29, F27 |
| Cantidad restante en el TPV («quedan 3») | no, a propósito por ahora | F27 |
| La venta baja el stock, una sola vez | sí | F21 |
| Menú o pack baja sus componentes | sí | F22 |
| La anulación repone exactamente lo que salió | sí | F23 |
| La devolución repone el stock | sí: las unidades de las líneas que vuelven, una vez | F24 |
| Etiqueta de código de barras con nombre y precio | sí | F25 |
| Lectura del código de barras en el TPV | no: la etiqueta lleva el SKU y el TPV no busca por EAN-13 (duda 7) | F25, F27 |
| Venta al peso con báscula | no: falta leer la báscula | F26 |
| Varios almacenes y traspasos | no, a propósito (futura app de almacenes) | — |
| Recetas o escandallos que bajan ingredientes | no, a propósito (fuera del MVP) | — |
| Variantes (talla, tamaño) con stock propio | no, a propósito por ahora | — |

## Datos: de quién es cada dato

- **Propios**: los productos (con su unidad, su umbral, su control de stock y su categoría fiscal,
  guardada como referencia a Impuestos), las categorías de producto y sus enlaces con los
  productos, el libro de movimientos, las unidades de medida, los ajustes (uno por negocio) y la
  marca de «venta ya repuesta» o «venta sin movimientos», y la de «devolución ya repuesta». Con F30 a
  F33, también la foto de cada producto: cuál es de la librería común o su foto propia, guardada en la
  carpeta del negocio.
- **Lee de otros**: las categorías fiscales, sus tipos y los textos aprendidos, de Impuestos; al
  importar también crea en Impuestos categorías y textos aprendidos, siempre por sus servicios. En
  Movimientos, el número de la venta (Ventas) y el de su tique o factura (Facturación), solo para
  pintarlo. De Ventas recibe la venta cobrada (líneas, cantidades, componentes) y la venta anulada
  (cuál es).
- **Lo leen otros**, siempre por los servicios de la sección anterior: Ventas (catálogo de venta,
  rejilla, categorías, enlaces y unidades), Cocina (productos y categorías para su reparto), Menús
  (los productos que pueden ser componente) y el núcleo (las cifras de los paneles del Inicio y el
  primer paso de la puesta en marcha). Ninguna app toca sus datos directamente.
- **Datos personales**: no guarda clientes. Sí guarda quién creó y quién cambió cada producto y
  cada categoría, quién hizo cada movimiento, y textos libres que pueden llevar un nombre: el
  **motivo** de recuentos y bajas y la **descripción** de productos y categorías. La referencia de
  un movimiento de venta es la venta. Al eliminar un negocio se borra todo lo suyo.

## Reglas que no se rompen

Las hace cumplir la app por cualquier puerta (pantalla, asistente, API).

- **Aislamiento**: nada de un negocio se ve ni se toca desde otro; un producto solo se enlaza con
  una categoría del mismo negocio.
- **SKU y EAN-13 únicos entre los productos vivos** del negocio; un producto eliminado libera los
  dos.
- **Un producto no se guarda sin una categoría fiscal que exista en Impuestos**, al crear, editar o
  importar.
- **Dinero**: precio y coste en céntimos, enteros y nunca negativos.
- **Cantidades exactas**, sin redondear, siempre en el escalón de su unidad (como mucho, un gramo
  dentro del kilo).
- **El stock no se edita en la ficha**: solo lo mueven el stock inicial, la recepción, el recuento,
  la baja, la venta y la anulación. El SKU tampoco se edita. La unidad no se cambia con stock.
- **Recuento**: valor absoluto, nunca negativo, con un motivo de 3 a 500 caracteres.
- **El libro no se edita ni se borra.** Cada cambio de saldo y su movimiento se escriben en el
  mismo paso: no hay movimiento sin cambio de saldo ni cambio de saldo sin movimiento.
- **Sin «Permitir vender sin stock», el saldo nunca queda en negativo** por una venta o una baja: si
  no alcanza, no baja nada (y la baja se rechaza).
- **Un servicio no tiene stock**: no se recibe, no se cuenta y no baja. Un artículo sin control de
  stock no baja por una venta.
- **La anulación repone una sola vez y solo lo que salió**, leído del propio libro, llegue antes o
  después que la venta. **Una devolución repone una sola vez y nunca más de lo que su venta bajó**
  menos lo ya devuelto.
- **Permisos**: los de «Quién puede qué», en todas las puertas.
- **Borrado lógico**: un producto o una categoría eliminados no desaparecen de la base de datos y
  sus movimientos se conservan.
- **Fotos** (F30 a F33): la foto propia de un negocio solo la ven las personas de ese negocio y nunca la
  usa otro; la librería es la misma para todos y ningún negocio la cambia.

## Lo que queda fuera

- Las peticiones a `@erplora/ui` de `UI-REQUESTS.md` (iconos, `KpiCard`, `Combo` múltiple, importar y
  exportar CSV y panel lateral del `DataTable`, formateadores, `useI18n` y ayudas de test): ninguna rompe
  un flujo y cada una tiene su sustituto en uso.
- **Los alérgenos de un suplemento**: son de Suplementos (hub#1739).

## Lo que NO hace, a propósito

- No gestiona almacenes, ubicaciones, traspasos, lotes, caducidades ni valoración FIFO o media: es
  de una futura app de almacenes. El coste de una recepción sustituye el del producto.
- No hace recetas ni escandallos: un plato no baja sus ingredientes; un suplemento nunca mueve
  stock.
- No calcula impuestos: solo guarda la categoría fiscal (eso es Impuestos).
- No pone el precio de una venta ni cobra: lo hace Ventas con el precio de este catálogo.
- No vende servicios con agenda: los servicios de la peluquería viven en Servicios.
- No gestiona variantes (talla, tamaño).
- No crea unidades de medida: usa las ocho de fábrica.
- No cambia el tipo de un producto (físico o servicio) después de crearlo.
- No imprime por sí misma: entrega la etiqueta a Impresión.
- No busca fotos en internet ni las genera: se eligen de la librería de ERPlora o se suben (F30, F31).
- No enseña en el TPV cuántas unidades quedan, ni marca un artículo agotado sola cuando su stock llega
  a cero, ni lo vuelve a poner a la venta al recibir mercancía: la marca «Agotado» la pone y la quita
  una persona (F29).
- No declara más alérgenos que los catorce de declaración obligatoria (anexo II del Reglamento (UE)
  1169/2011), ni guarda «puede contener trazas» (F35): ese aviso es voluntario y ninguno de los TPV de
  referencia lo guarda; lo que no es de la lista se escribe en la descripción.
- No deduce los alérgenos de unos ingredientes (no hace recetas) ni los trae la plantilla del sector (F12):
  dependen de la receta de cada cocina, y los declara el negocio producto a producto.

## Dudas abiertas

Se resuelven mirando cómo lo hace el mercado (skill `market-decision`) **antes** de escribir el
código del flujo; mientras tanto, el flujo hace lo que dice arriba.

1. Con «Permitir vender sin stock» apagado (el de fábrica), una venta que supera el saldo se cobra y
   el stock no baja nada, sin aviso (F21). ¿Debe el TPV avisar o impedir la venta, o la venta debe
   bajar a negativo igualmente y el ajuste solo gobernar el aviso?
4. El «Tipo de IVA / Impuesto» de una categoría no lo usa nadie (F06): ¿se quita, o los productos de
   la categoría deben heredarlo?
5. El «Umbral de stock bajo» de Ajustes solo lo hereda un producto creado por el asistente o la API
   sin umbral (F19): ¿debe el formulario dejar el campo vacío para heredarlo, y debe un cambio del
   ajuste alcanzar a los productos que lo heredaron?
6. ¿Entran el color, el icono y la imagen de las categorías en el TPV (F06)? El orden ya entra (F08).
7. ¿Debe la etiqueta llevar el EAN-13 cuando lo hay, y el TPV buscar por código de barras (F25,
   F27)?
8. ¿Debe un artículo poder volver a «Sigue el ajuste del hub» después de haber decidido (F20)?
9. ¿Debe la importación actualizar el precio y los datos de un SKU que ya existe, como Shopify, en
   vez de omitirlo (F09)?
10. ¿Hace falta en pantalla la recepción de un albarán con varios productos y su número (F13)?
11. ¿Debe Movimientos enseñar quién hizo cada movimiento y filtrar por fecha y por producto (F16)?
    Cambia el aspecto de la pantalla.
12. ¿Debe el formulario dejar referir el precio a otra cantidad (por 100 g, por kilo con el stock en
    gramos) (F01, F26)?
13. ¿Debe haber una notificación visible de stock bajo, además del aviso para Flujos (F18)?
