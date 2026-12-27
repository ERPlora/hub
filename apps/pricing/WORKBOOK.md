# Workbook — Tarifas (app)
Prefijo: PRICING
Alcance MVP: transversal (peluquería y restaurante: precios por grupo de clientes y descuentos automáticos)
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `pricing`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde (servidor
> y páginas). Una entrada de menú, **Tarifas**, con dos pestañas: las listas de precios y los descuentos.

## Para qué sirve y para quién

Tarifas guarda otros precios para tus productos y servicios, y los descuentos automáticos. Una tarifa es un precio
distinto del de la ficha: para un grupo de clientes, entre unas fechas o a partir de una cantidad. Una regla de
descuento baja el importe de una línea, como un 10 % o «compra 2 y llévate 1». Con ellas, Tarifas calcula el precio
que toca: el más bajo, con el mejor descuento. Pedidos de venta lo aplica y el asistente y la API lo consultan; el
TPV todavía cobra el precio de la ficha.

### En detalle

Tarifas guarda **otros precios** para tus artículos y servicios y los **descuentos automáticos**:

- una **tarifa** (lista de precios) es un precio distinto del de la ficha para algunos artículos o
  servicios: «Mayoristas», «Socios VIP», «Temporada de verano». Se le puede dar un **grupo de
  clientes** (solo vale para quien está en ese grupo), unas **fechas** (solo vale entre ellas) y
  **tramos por cantidad** («a partir de 10 unidades, 0,80 €»). Una de ellas puede ser la **tarifa
  general**, la que vale para todo el mundo;
- una **regla de descuento** baja el importe de una línea sola: un porcentaje, un importe por unidad,
  «compra 2 y llévate 1» o un descuento por tramos de cantidad. Se limita a todo, a los productos, a los
  servicios, a una categoría, a un producto o a un servicio; y, si quieres, a un grupo de clientes, a
  una cantidad mínima y a unas fechas.

Tarifas **calcula el precio** de una línea: con el artículo o el servicio, el cliente, la cantidad y el
día, dice qué precio le toca, de qué tarifa sale, qué regla le quita cuánto y cuánto queda. Lo usan las
apps que venden (Pedidos de venta; Ventas, cuando lo pida: ver «Contrato con Ventas»), el asistente («¿cuánto le cuesta
un corte a un cliente del grupo VIP?») y la API.

Quién la usa:

- El **propietario**, el **administrador** y el **responsable** crean y cambian tarifas, precios y
  reglas, eligen la tarifa general y desactivan lo que ya no vale.
- El **empleado** no abre sus pantallas (por su dirección, «Sin acceso» (BASE-F118)); Pedidos de venta y el asistente le dicen los precios.

## Referencia adoptada

**Qué tarifa gana, cuántos descuentos automáticos se suman y cuándo se fija el precio** (skill
`market-decision`, 2026-10-15).

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Business Central | Listas por cliente, grupo de precios de cliente o todos, con fechas, cantidad mínima y divisa; gana el **mejor precio** (el más bajo) en la fecha; sin acuerdo, el precio de la ficha; se calcula al insertar la línea | https://learn.microsoft.com/en-us/dynamics365/business-central/sales-how-record-sales-price-discount-payment-agreements |
| Shopify | Catálogos B2B por empresa o mercado, precio fijo o % y tramos por volumen; gana el **precio más bajo**; los descuentos automáticos no se combinan: se aplica **el mejor para el cliente**; un descuento manual del TPV siempre se aplica | https://help.shopify.com/en/manual/b2b/catalogs · https://help.shopify.com/manual/discounts/discount-combinations · https://help.shopify.com/en/manual/sell-in-person/shopify-pos/discount-management/combining-discounts |
| Lightspeed X-Series | Libros de precios por grupo de clientes, tienda, fechas y unidades mín./máx. (tramos repitiendo el producto); el libro general es la base; entre promociones gana **la mejor para el cliente**; libro y promoción se apilan | https://x-series-support.lightspeedhq.com/hc/en-us/articles/25534056400411-Running-sales-using-price-books · https://x-series-support.lightspeedhq.com/hc/en-us/articles/25534113032859-Setting-up-multi-save-and-conditional-promotions |
| Odoo 18 | Tarifa en la ficha del cliente o la por defecto del TPV; reglas con fechas, cantidad mínima y ámbito (producto, categoría, todo); sin regla, el precio base; al cambiar de cliente o de cantidad se recalculan las líneas que no tienen precio manual | https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/pricing/pricelists.html <!-- código: https://github.com/odoo/odoo/blob/18.0/addons/product/models/product_pricelist_item.py --> |
| Square | El precio por cliente es un descuento automático ligado a un grupo de clientes; reglas por cantidad, 2x1, fechas y horas; **un solo descuento automático por artículo, el más favorable** | https://squareup.com/help/us/en/article/6603 · https://developer.squareup.com/blog/discounting-at-square/ |
| Toast | Precios por menú, horario o nivel; descuentos automáticos 2x1, volumen, fijo o %; **uno por artículo**; los manuales nunca se quitan al recalcular | https://doc.toasttab.com/doc/platformguide/adminAutoApplyDiscounts.html · https://doc.toasttab.com/doc/platformguide/adminToastPosPricingFeatures.html |
| WooCommerce | Cupones (%, fijo por carrito o por producto, gasto mínimo, categorías, caducidad) y Dynamic Pricing por rol, tramos por producto o categoría; en categorías gana el mayor descuento | https://woocommerce.com/document/coupon-management/ · https://woocommerce.com/document/woocommerce-dynamic-pricing/ |
| Holded | Tarifas extra por producto junto al precio principal, con una tarifa por defecto en la ficha del contacto | https://help.holded.com/en/articles/6865131 |
| Fresha | Descuento manual (fijo o %) por artículo o al total en el cobro; ofertas con duración en la reserva online | https://www.fresha.com/help-center/knowledge-base/sales/518-apply-a-discount-at-checkout |
| Foro de Square | Un 10 % automático se suma a un 35 % de empleado y el personal lo quita a mano: piden no acumular | https://community.squareup.com/t5/Square-for-Retail/Stacking-Discounts-MUST-GO/td-p/363325 |
| Foro de Shopify | Descuentos marcados como combinables no se combinan: «only the largest discounts apply» por artículo | https://community.shopify.com/t/why-arent-my-automatic-discount-codes-combining-at-checkout/227952 |
| Foro de Odoo | La tarifa del cliente no se aplica sola en el TPV y hay que elegirla a mano | https://www.odoo.com/forum/help-1/pos-and-customer-pricelist-131813 |

**Gana:**

1. **Una tarifa vale para un grupo de clientes o para todos** (la general), entre sus fechas, como en
   Business Central, Shopify y Lightspeed. Si varias tarifas tienen precio para la línea, gana **el más
   bajo** (el «mejor precio» de Business Central, Shopify y Lightspeed). Dentro de una tarifa, el tramo
   de cantidad mínima más alto que alcanza la línea. Sin precio en ninguna, **el de la ficha**.
2. **Un solo descuento automático por línea: el mejor para el cliente** (Square, Shopify, Toast,
   promociones de Lightspeed); a igual descuento, la regla de menor prioridad y después la de código
   menor. La regla se aplica sobre el precio de la tarifa (Lightspeed: libro y promoción se apilan).
3. **El precio se resuelve en el servidor al añadir la línea** y se congela en ella (Business Central,
   Toast). Solo se vuelve a pedir si cambian la cantidad o el cliente de la cuenta, y nunca sobre un
   precio puesto a mano (Odoo).
4. **Un descuento manual va encima** del precio ya resuelto y no se quita al recalcular (Shopify, Toast,
   Odoo). Lo decide y lo limita Ventas (`max_discount_percent`), no esta app.

**Por qué las demás no:** «la regla más específica gana» (Odoo) obliga a entender un orden que el dueño
no ve y en el foro se queja de que la tarifa del cliente no se aplica; sumar todas las reglas en cadena
(Square, con la queja del foro) cobra de menos sin que nadie lo note; los descuentos
por importe del tique (gasto mínimo) necesitan el tique entero, que esta app no tiene: se quedan fuera
(«Lo que NO hace»).

**Las cantidades de una regla en un artículo que se vende al peso** (skill `market-decision`,
2026-10-15): un «0,50 € por unidad», un «compra 2, llévate 1», un tramo o un mínimo, ¿cuentan gramos,
kilos o líneas?

| Producto | Cómo lo resuelve | Fuente |
|---|---|---|
| Odoo 18 | La cantidad mínima va en la unidad de medida del producto; la fidelización suma las cantidades en esa unidad y redondea hacia abajo las unidades gratis | Código fuente de Odoo 18: tarifas y fidelización <!-- código: https://github.com/odoo/odoo/blob/18.0/addons/product/models/product_pricelist_item.py · https://github.com/odoo/odoo/blob/18.0/addons/sale_loyalty/models/sale_order.py --> |
| Business Central | Precio y descuento de línea por unidad de medida y cantidad mínima en esa unidad | https://learn.microsoft.com/en-us/dynamics365/business-central/sales-how-record-sales-price-discount-payment-agreements |
| Dynamics 365 Commerce | Descuentos por cantidad y combinados con unidad de medida en cada línea; no convierte unidades | https://learn.microsoft.com/en-us/dynamics365/commerce/retail-discounts-overview |
| Square | Las reglas cuentan «artículos» enteros; con unidad de medida no dice cómo cuenta 0,25 lb | https://developer.squareup.com/reference/square/objects/CatalogProductSet |
| Lightspeed X-Series | Al peso, cantidad = peso; las promociones cuentan artículos sin decir qué hace con decimales | https://x-series-api.lightspeedhq.com/docs/promotions |
| Toast | Al peso, cantidad decimal; el 2x1 cuenta artículos y no menciona el peso | https://intercom.help/toast-central/en/articles/9307949-configure-items-priced-by-weight |
| Loyverse | Sin reglas por cantidad: a lo pesado solo le llega el porcentaje | https://help.loyverse.com/help/how-create-and-configure-discounts |
| Foro de Toast | El descuento en dólares solo cubre la primera libra; por debajo de 1 lb no hay descuento | https://community.toasttab.com/t5/restaurant-operations/discounting-of-weighed-items-under-a-lb/m-p/14871 |
| Foro de Reckon | Una promoción de 2 $/kg redondea el peso a unidades (0,5 kg sin descuento); piden que vaya «relative to the weight» | https://community.reckon.com/discussion/5944939/why-isnt-the-promotional-prices-applied-to-weighted-items-in-pos |

**Gana:** contar **en la unidad del precio** (kg en un café a 20 €/kg vendido en gramos), como Odoo,
Business Central y Dynamics 365 Commerce, con las unidades gratis redondeadas hacia abajo (Odoo).
**Por qué las demás no:** contar gramos regala el café (250 × 0,50 €) y cumple un mínimo de 3 con 3 g;
contar cada línea como una unidad es el fallo del que se quejan los foros; excluir lo pesado no lo hace
nadie a propósito y deja sin promociones a una charcutería.

## Antes de empezar

1. Tarifas necesita **Inventario** (los productos y sus categorías) y **Clientes** (los grupos): al
   encenderla se encienden las dos. **Servicios** no hace falta: si está, también se ponen precios a
   servicios y reglas para servicios.
2. Si una tarifa es para un grupo («VIP», «Mayoristas»), crea antes el grupo en **Clientes → Grupos**
   y mete en él a sus clientes.
3. Sin ninguna tarifa ni regla, todo se cobra al precio de la ficha: instalar Tarifas no cambia nada
   hasta que creas la primera.
4. «Hoy» y las fechas de las tarifas y las reglas son el día del negocio, en su zona horaria. La divisa del negocio es la de su país, la que dice **Ajustes → Negocio**
   (el euro en España, el esloti en Polonia).

## Pantallas

Tarifas se abre desde el menú **Tarifas** (icono de etiquetas), su única entrada. Lo que una persona no puede hacer no
aparece, y la app lo rechaza aunque lo intente por la API o por el asistente.

### Tarifas
Dos pestañas encima de la tabla, **Tarifas** y **Descuentos**, con una sola tabla cada una, que ocupa la pantalla;
abre en **Tarifas**. En **Tarifas**, las **Listas de precios**, con su código, nombre, divisa, grupo de clientes,
vigencia, cuántos precios tienen y si están activas; en **Descuentos**, las **Reglas de descuento**, con su tipo, su
valor, a qué se aplican y su prioridad. Al abrir salen las activas, y el embudo de la barra enseña también las
inactivas. **+** crea una tarifa o una regla, según la pestaña, y pulsar una tarifa abre su detalle con sus precios.
La pestaña queda en la dirección: una recarga o un enlace abre la misma, y la flecha atrás sale de la pantalla sin
recorrer las pestañas. Al cambiar de pestaña, la tabla que se deja olvida su búsqueda, sus filtros y su página.

#### Listas de precios

**Listas de precios**: buscador «Buscar código o nombre…», columnas **Nombre** (con la etiqueta
**General** si es la tarifa general), **Código**, **Divisa**, **Grupo de clientes** («Todos» si es
la general, «—» si no tiene), **Impuesto** («Según el negocio», «Impuesto incluido», «Impuesto no
incluido»), **Vigencia** («Siempre», «Desde 1 jul 2026», «Hasta…» o las dos fechas), **Precios**
(cuántos tiene) y **Estado** (Activa o Inactiva). Se ordena por Código, Nombre, Divisa, Grupo e Impuesto
(por defecto, por nombre) y se filtra, con el embudo de la barra, por Código, Nombre y Divisa (por el
texto que contienen), Grupo de clientes, Impuesto y Estado (al abrir, **Activas** ya elegido;
**Inactivas**, o **Todos** para las dos); 50 por página. Si no cabe, lo que sale espera al abrir la fila, cada dato con
su nombre delante («Código QA-TERRAZA», «Divisa EUR», «Precios 1»): primero el código y la divisa, y lo último, el grupo
de clientes y la vigencia.

- **+** abre **Nueva tarifa**: **Código** y **Nombre** (obligatorios), **Divisa** (la del negocio),
  **Impuesto** (Según el negocio por defecto), **Grupo de clientes** (buscador; vacío = ninguno), **Desde** y
  **Hasta**, y **Tarifa general** (un interruptor; no se puede con grupo ni en otra divisa que la del negocio, y debajo
  dice cuál de las dos lo impide: «Una tarifa con grupo de clientes no puede ser la general.» o «La tarifa general va
  en la moneda del negocio (EUR).»).
- Acciones de fila: **Abrir** (también pulsando la fila), **Editar**, **Hacer general** (en el menú «⋮»;
  solo en una activa, sin grupo, en la divisa del negocio y que no lo sea; pide confirmación),
  **Desactivar** (en el menú «⋮»; pide confirmación; no en la general), **Activar** (en las inactivas) y **Borrar** (en
  el menú «⋮»; pide confirmación; no en la general).

#### Reglas de descuento

**Reglas de descuento**: buscador «Buscar código o nombre…», columnas **Nombre**, **Código**, **Tipo**
(Porcentaje, Importe por unidad, Compra X, llévate Y, Por tramos), **Valor** («10 %», «0,50 € por
unidad», «Compra 2, llévate 1», «3+: 10 % · 6+: 15 %»), **Se aplica a** («Todo», «Todos los
productos», «Todos los servicios», la categoría, el producto o el servicio, con «(borrado)» si
Inventario lo borró; con el grupo de clientes detrás si lo tiene, o «Grupo borrado»), **Vigencia**, **Prioridad** y **Estado**. Se ordena por Código, Nombre, Tipo y
Prioridad (Valor no se ordena ni se filtra: sus unidades son distintas); se filtra, con el embudo, por
Código, Nombre, Tipo, Se aplica a y Estado (como en las tarifas: **Activas** al abrir); 50 por página. Si no cabe,
lo último en salir son el valor y a qué se aplica.

- **+** abre **Nueva regla de descuento** (PRICING-F10).
- Acciones de fila: **Editar** (también pulsando la fila), **Desactivar** (pide confirmación) o
  **Activar** (en las inactivas), y **Borrar** (en el menú «⋮»; pide confirmación).

Una regla se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

#### Tarifa (detalle)
Se abre desde la fila y la flecha atrás de la barra vuelve a **Tarifas**; su título es el nombre de la tarifa. Arriba, la tarifa:
**Código** con la etiqueta **General**, **Grupo de clientes** («Todos» en la general), **Divisa**,
**Impuesto**, **Vigencia** y **Estado**, y en la barra **Editar**, el lápiz, **Hacer general** y **Desactivar /
Activar**, con su icono y su texto, y **Borrar**, la papelera (lo que corresponda; con las mismas confirmaciones que en
la tabla). Cuando no dejan sitio al nombre (en un teléfono o en una tableta en vertical), van al «⋮», cada una con su
icono y su texto, y el nombre se lee entero. Al borrarla se vuelve a **Tarifas**. La tarifa tiene su propia dirección: en la barra, **Copiar enlace** (solo el icono; en el
teléfono, dentro del «⋮»), también para quien solo ve las tarifas, la copia y avisa «Enlace copiado».

Debajo, **Precios**: buscador «Buscar producto o servicio…», columnas **Artículo** (nombre),
**Tipo** (Producto o Servicio), **SKU**, **Desde** (la cantidad mínima, con su unidad), **Precio** y
**Precio de ficha** (el de Inventario; «—» en un servicio). Los precios, en la divisa de la tarifa; el de
ficha, en la del negocio; los dos, con la cantidad a la que se refieren si no es por una unidad («30,00 € / kg»).
Orden
por Artículo, Desde y Precio; filtro por Tipo, con el embudo; 50 por página. Si no cabe, lo último en salir son el
precio y desde cuántos.

- **+** abre **Nuevo precio**: **Tipo** (Producto o Servicio), el buscador del artículo (un producto por
  nombre o SKU; un servicio por nombre), **Desde la cantidad** (cantidad mínima, 1 por defecto) y
  **Precio**.
- Acciones de fila: **Editar** (precio y cantidad mínima; también pulsando la fila) y **Quitar** (pide
  confirmación).

Un precio se abre en una ventana sobre la tabla, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la tabla como estaba.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado. |
| Vacío | «Sin listas de precios.», «Sin reglas de descuento.» o «Esta tarifa aún no tiene precios.»; con búsqueda o filtro, «Sin resultados». |
| Error | El aviso de la tabla con «Reintentar». El rechazo de un formulario sale dentro del formulario y debajo de su campo, sin perder lo tecleado, y cada campo rechazado pierde su motivo en cuanto se corrige ese campo, aunque otro diga lo mismo (hub#888), también en los buscadores (el **Producto** o **Servicio** de un precio, a qué se aplica una regla y el **Grupo de clientes**), en cuanto se elige otro. El de una confirmación, dentro de la confirmación. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |
| Tarifa que no existe | El detalle dice «Esta tarifa no existe»; la flecha atrás de la barra vuelve a **Tarifas**. |

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); la moneda que se propone sola y el importe que se reescribe en la del negocio no cuentan como cambio.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| PRICING-F01 | Ver las tarifas | hecho |
| PRICING-F02 | Crear una tarifa | hecho |
| PRICING-F03 | Editar una tarifa | hecho |
| PRICING-F04 | Elegir la tarifa general | hecho |
| PRICING-F05 | Desactivar o reactivar una tarifa | hecho |
| PRICING-F06 | Ver los precios de una tarifa | hecho |
| PRICING-F07 | Poner el precio de un producto o un servicio en una tarifa | hecho |
| PRICING-F08 | Cambiar o quitar un precio | hecho |
| PRICING-F09 | Ver las reglas de descuento | hecho |
| PRICING-F10 | Crear una regla de descuento | hecho |
| PRICING-F11 | Editar una regla | hecho |
| PRICING-F12 | Desactivar o reactivar una regla | hecho |
| PRICING-F13 | Consultar el precio de una línea | hecho |
| PRICING-F14 | Cuando se borra o vuelve un producto, se borra una categoría o un grupo, o cambia un servicio | hecho |
| PRICING-F15 | Recuperar los precios de tarifa desde una copia aparte | hecho |
| PRICING-F16 | Borrar una tarifa | hecho |
| PRICING-F17 | Borrar una regla de descuento | hecho |

### PRICING-F01 Ver las tarifas
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas
Pasos:
1. Abre **Tarifas** en el menú: en la pestaña **Tarifas**, las listas de precios activas.
2. Busca por código o nombre, ordena o filtra (Estado **Inactivas** enseña las desactivadas).
Entra: las tarifas del negocio.
Sale: nada; la tabla se mantiene al día sola cuando alguien cambia una tarifa o un precio.
Si falla: el aviso de la tabla con «Reintentar».
Implicados: Clientes (el nombre del grupo)

### PRICING-F02 Crear una tarifa
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas
Pasos:
1. Pulsa **+** en «Listas de precios»: se abre **Nueva tarifa**.
2. Escribe el **Código** (hasta 50 caracteres; único, sin distinguir mayúsculas: «VIP» y «vip» son el
   mismo) y el **Nombre** (hasta 200).
3. Si quieres: la **Divisa** (la del negocio, ya puesta; otra, por su código ISO de tres letras con dos
   decimales: EUR, USD, GBP…; si la dejas vacía, la del negocio), el
   **Impuesto** (Según el negocio, Impuesto incluido, Impuesto no incluido), el **Grupo de clientes**,
   **Desde** y **Hasta** (las dos incluidas), y **Tarifa general**.
4. Pulsa **Crear**: la tarifa sale en la tabla, activa y sin precios.
Entra: el formulario. El asistente nombra el grupo por su nombre.
Sale: la tarifa y el aviso `pricing.price_list.created`. Si se marca como general, la que lo era deja
de serlo en la misma operación: nunca hay dos.
Si falla: debajo de su campo y sin crear nada: «Ya existe una tarifa con ese código. Elige otro.»
(también si la que lo tiene está desactivada), una divisa que no existe o que no tiene dos decimales,
«Hasta» antes que «Desde», un grupo que no existe, «La tarifa general vale para todos: quítale el
grupo.» o «La tarifa general va en la divisa del negocio (EUR), la que cobra la caja.» (el interruptor
se apaga solo con un grupo o con otra divisa).
Implicados: Clientes

### PRICING-F03 Editar una tarifa
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas, Tarifa (detalle)
Pasos:
1. **Editar** en la fila o en el detalle: **Editar tarifa — Socios VIP** con lo que tiene.
2. Cambia lo que quieras (código, nombre, divisa, impuesto, grupo, fechas) y pulsa **Guardar**.
Entra: solo lo cambiado. Quitar el grupo deja la tarifa sin grupo.
Sale: la tarifa y `pricing.price_list.updated` (sin cambios, nada).
Si falla: los mismos rechazos que al crear; a la general no se le puede poner grupo ni otra divisa. Si
Clientes borró su grupo, la columna y el formulario dicen «Grupo borrado» y la tarifa no vale para nadie
hasta que se le quite o se le elija otro.
Implicados: Clientes

### PRICING-F04 Elegir la tarifa general
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas, Tarifa (detalle)
Pasos:
1. **Hacer general** en una tarifa activa, sin grupo y en la divisa del negocio (en otra no se ofrece).
2. Confirma «Socios VIP pasa a ser la tarifa general: valdrá para todos los clientes y la actual dejará de
   serlo.». Un aviso dice «Socios VIP: General».
Entra: la tarifa. Por el asistente o la API también se puede **quitar** la marca (ninguna general).
Sale: la tarifa general nueva y `pricing.price_list.default_changed` (con la anterior). Si dos personas
eligen a la vez, queda una sola: la última.
Si falla: «Una tarifa desactivada no puede ser la general.», «La tarifa general vale para todos: quítale
el grupo.», «La tarifa general va en la divisa del negocio (EUR)…» y, si otras elecciones ganan la carrera
tres veces seguidas, «Otra persona está cambiando la tarifa general en este momento. Vuelve a intentarlo
en un instante.», nunca un error del servidor.
Implicados: ninguno

### PRICING-F05 Desactivar o reactivar una tarifa
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas, Tarifa (detalle)
Pasos:
1. **Desactivar** y confirma «Socios VIP dejará de aplicarse a las ventas nuevas. Sus precios se
   guardan.».
2. Para volver a usarla, filtra por **Inactivas** y pulsa **Activar**.
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «Socios VIP: Inactiva» o «Socios VIP: Activa».
Entra: la tarifa.
Sale: la tarifa y `pricing.price_list.deactivated` o `…activated`. Las ventas ya hechas no cambian.
Si falla: «Esta es la tarifa general: elige otra como general o quítale la marca antes de
desactivarla.», «Esa tarifa ya está desactivada.», «Esa tarifa ya está activa.».
Implicados: ninguno

### PRICING-F06 Ver los precios de una tarifa
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifa (detalle)
Pasos:
1. Pulsa una tarifa en la tabla: se abre su detalle.
2. Busca por nombre o SKU, filtra por Tipo u ordena.
3. La tarifa tiene su propia dirección: con **Copiar enlace**, en la barra, se manda a otra persona, que la abre tal
   cual.
Entra: los precios de la tarifa; de un producto, su nombre, SKU, unidad, precio de ficha y la cantidad a la que se
refieren sus precios, de Inventario, al día; de un servicio, su nombre.
Sale: nada. Por la API y el asistente, también los precios de un producto o un servicio en todas las
tarifas.
Si falla: «Esta tarifa no existe».
Implicados: Inventario, Servicios

### PRICING-F07 Poner el precio de un producto o un servicio en una tarifa
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifa (detalle)
Pasos:
1. **+** en «Precios»: **Nuevo precio**.
2. En **Tipo**, elige **Producto** (búscalo por nombre o SKU) o **Servicio** (búscalo por nombre). **Tipo** solo
   sale mientras Servicios esté activa en el negocio y la persona pueda ver sus servicios; si no, la ventana pide
   directamente el producto.
3. **Desde la cantidad**: la cantidad mínima a partir de la que vale (1 por defecto; en la unidad del
   producto, «0,5» kg, y en su escalón; se puede escribir con sus miles, «1.250,5»). Para precios por volumen, repite el producto con otra cantidad
   mínima.
4. **Precio**: en la divisa de la tarifa, como lo escribe una persona («12,50»; también con su símbolo o su
   código, «12,50 zł» en una tarifa en eslotis, nunca con el de otra divisa). Es el precio por la misma
   cantidad que el de la ficha (si la ficha dice «0,37 € por 100 ud», el de la tarifa también es por 100 ud).
5. Pulsa **Añadir**.
Entra: la tarifa (activa), el artículo y su precio. El asistente nombra la tarifa por su código o su
nombre y el artículo por su nombre o su SKU, y toma lo que se cobra por algo en una tarifa como su precio en
ella («En la terraza la caña la cobro a 2,50», con la tarifa Terraza), no como cobrar una cuenta.
Sale: el precio y `pricing.price_item.added`.
Si falla: debajo de su campo y sin guardar nada: «Esa tarifa no está disponible: no existe en este
negocio o está desactivada.», «Ese artículo ya tiene precio en esta tarifa desde esa cantidad.», un
producto que no existe o está borrado, una cantidad que no encaja en la unidad del producto o que no es
mayor que 0, una que se puede leer de dos maneras, como «1.250» («Esta cifra se puede leer de dos
maneras…»), un precio negativo. Sin Servicios en el negocio: «Servicios no está activa en este
negocio.». El motivo que compara el artículo y la cantidad se quita al cambiar cualquiera de los dos.
Implicados: Inventario, Servicios

### PRICING-F08 Cambiar o quitar un precio
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifa (detalle)
Pasos:
1. **Editar** en la fila: cambia **Precio** o **Desde la cantidad** y **Guardar**. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el
   atrás la cierra.
2. **Quitar** en la fila y confirma «Se quitará el precio de Café molido desde 1 kg. Se cobrará el de
   otra tarifa o el de la ficha.».
Entra: el precio, por su fila; el asistente, por la tarifa, el artículo y la cantidad mínima (1 si no la
dice).
Sale: `pricing.price_item.updated` o `pricing.price_item.removed`. Al quitar uno, el asistente dice lo que
cuesta ahora el artículo en esa tarifa desde esa cantidad, leído después de quitarlo: el precio de la tarifa
para menos cantidad, en la tarifa de un grupo de clientes el de la general, o si no el de la ficha; nunca el
que acaba de quitar.
Si falla: «Ese artículo ya tiene precio en esta tarifa desde esa cantidad.», «Ese precio ya no
existe.». Los precios de una tarifa **desactivada** no se cambian (como no se añaden: «Esa tarifa no
está disponible…»): el detalle no ofrece **+** ni **Editar**, solo **Quitar**, y el enlace de uno de sus precios no
abre la ventana. El enlace de un precio que ya no existe dice «Ese precio ya no existe.» y deja la tabla.
Implicados: ninguno

### PRICING-F09 Ver las reglas de descuento
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas (pestaña Descuentos)
Pasos:
1. En **Tarifas**, pulsa la pestaña **Descuentos**: las reglas de descuento activas.
2. Busca, ordena o filtra (Estado **Inactivas** enseña las desactivadas).
Entra: las reglas del negocio; el nombre de la categoría, el producto o el grupo, al día.
Sale: nada.
Si falla: el aviso de la tabla con «Reintentar».
Implicados: Inventario, Clientes

### PRICING-F10 Crear una regla de descuento
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas (pestaña Descuentos)
Pasos:
1. **+** en la pestaña **Descuentos**: **Nueva regla de descuento**.
2. **Código** y **Nombre** (obligatorios; el código, único).
3. **Tipo** y su valor (las unidades son las del precio de cada artículo: kg en un café a 20 €/kg
   vendido en gramos; una unidad en lo que se vende por unidades y en los servicios):
   - **Porcentaje**: el % que se quita a la línea (hasta 100, dos decimales).
   - **Importe por unidad**: lo que se quita, en la divisa del negocio, por cada unidad del precio vendida.
   - **Compra X, llévate Y**: «Compra» y «Gratis» (2 y 1 = cada 3 unidades, 1 gratis, hacia abajo).
   - **Por tramos**: hasta 10 tramos, cada uno con **Desde la cantidad** y **Porcentaje (%)** («Añadir
     tramo», «Quitar tramo»).
4. **Se aplica a**: Todo, Todos los productos, Todos los servicios, Una categoría, Un producto o Un
   servicio (con su buscador). «Un servicio» solo sale mientras Servicios esté activa en el negocio y la persona
   pueda ver sus servicios (o si la regla que se edita ya es de un servicio).
5. Si quieres: **Grupo de clientes** (solo para ellos; sin elegir, «Todos los clientes»), **Cantidad
   mínima**, **Desde**, **Hasta** y **Prioridad** (100 por defecto; a igual descuento, gana la de número
   menor).
6. **Crear**.
7. Pedida al asistente, su tarjeta dice cada tramo como esta tabla pinta el valor de la regla («Tramos: 10+: 5 %,
   20+: 7,5 %»), nunca cuántos tramos lleva.
Entra: el formulario.
Sale: la regla activa y `pricing.rule.created`.
Si falla: debajo de su campo: «Ya existe una regla con ese código. Elige otro.», un valor que falta o
fuera de rango para su tipo, una cantidad que se puede leer de dos maneras, como «1.250» («Esta cifra se puede
leer de dos maneras…»), tramos repetidos o desordenados, una categoría, un producto o un servicio
que no existe, «Hasta» antes que «Desde». El de los tramos, que sale debajo de todos ellos, se quita en
cuanto se cambia cualquier tramo (se escribe en él, se añade o se quita uno), sin volver a guardar.
**Crear** (y **Guardar** al editarla) está en gris
mientras el negocio no haya dicho todavía su moneda, porque el importe por unidad se lee en ella (sin
ella, «1500» yenes se guardaría como 150 000); hasta entonces, salir del importe lo deja como se
escribió, sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un
importe», y en cuanto llega la moneda se leen en ella. Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, **Crear** (o **Guardar**) se enciende.
Implicados: Inventario, Servicios, Clientes

### PRICING-F11 Editar una regla
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas (pestaña Descuentos)
Pasos:
1. **Editar** en la fila: **Editar regla — Happy hour**. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el
   atrás la cierra.
2. Cambia lo que quieras y **Guardar**.
Entra: solo lo cambiado; el asistente nombra la regla por su código o su nombre, o la busca por lo que descuenta
(«el descuento de los cafés») y propone cambiarla, sin crear otra ni descontar una línea de una cuenta; si cambia los
tramos, su tarjeta dice cada tramo nuevo como al crearla (PRICING-F10).
Sale: la regla y `pricing.rule.updated` (sin cambios, nada).
Si falla: los mismos rechazos que al crear. El enlace de una regla que ya no existe dice «Esta regla de descuento no
existe.» y deja la lista; a quien no gestiona las tarifas, su dirección le dice «Sin acceso».
Implicados: Inventario, Servicios, Clientes, Ventas

### PRICING-F12 Desactivar o reactivar una regla
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas (pestaña Descuentos)
Pasos:
1. **Desactivar** y confirma «Happy hour dejará de aplicarse a las ventas nuevas.».
2. Para volver a usarla, filtra por **Inactivas** y pulsa **Activar**.
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «Happy hour: Inactiva» o «Happy hour: Activa».
Entra: la regla.
Sale: `pricing.rule.deactivated` o `pricing.rule.activated`. Las ventas ya hechas no cambian.
Si falla: «Esa regla de descuento ya está desactivada.», «Esa regla de descuento ya está activa.» y, si
Clientes borró su grupo, «El grupo de clientes de esta regla ya no existe: elige otro grupo o quítaselo
antes de activarla.»: sin grupo valdría para todos.
Implicados: Clientes

### PRICING-F13 Consultar el precio de una línea
Estado: hecho (no tiene pantalla propia: lo piden Pedidos de venta y el asistente; Ventas aún no lo pide, ver «Contrato con Ventas»)
Actor: sistema (Pedidos de venta), asistente, empleado por la API
Pantalla: ninguna
Pasos:
1. Quien pregunta da el **producto** o el **servicio** (por id, nombre o SKU), y si quiere el
   **cliente**, la **cantidad** (1 por defecto), el **momento** (ahora por defecto) o una **tarifa**
   concreta.
2. Las tarifas candidatas son las activas, vigentes ese día, en la divisa del negocio y **de la base
   fiscal de la venta** (`tax_included`; con impuesto incluido si no lo dice, como en una caja) o que siguen al negocio, que
   valen para ese cliente: la general y las de sus grupos activos. Nunca se comparan precios de bases
   distintas (una general a 10,00 € con IVA no pierde contra una de empresa a 9,00 € sin IVA, 10,89 € con
   él). Con una tarifa concreta, solo esa (tiene que estar activa y vigente).
3. En cada candidata, el precio del tramo de cantidad mínima más alto que alcanza la cantidad. Gana
   **el precio más bajo**; sin ninguno, el de la ficha.
4. Las reglas candidatas son las activas, vigentes ese día, de ese artículo (por su alcance), sin grupo
   o de un grupo del cliente, y con la cantidad mínima alcanzada. Sus cantidades (importe por unidad,
   compra y gratis, tramos y mínimo) cuentan **en la unidad del precio**: en un café a 20 €/kg vendido
   en gramos, «0,50 € por unidad» es por kg, «compra 2, llévate 1» regala 1 kg de cada 3 kg (las unidades
   gratis se redondean hacia abajo) y un mínimo de 3 pide 3 kg. Se calcula el descuento de cada una
   sobre el importe de la línea y gana **el mayor** (a igual descuento, la de prioridad menor y después
   la de código menor). Solo una.
Entra: lo anterior; de Inventario, el producto (precio, unidad y escalón); de Servicios, el servicio
(por su consulta, con el permiso de quien pregunta); de Clientes, la ficha y sus grupos.
Sale: el precio de ficha, el precio de la línea y la tarifa de la que sale (o ninguna), si sus precios
llevan el impuesto, la divisa, el importe de la línea, el descuento y la regla que lo da (con su porcentaje tal
como se escribió, si es un porcentaje o va por tramos), y el total.
No escribe nada ni avisa.
Si falla: un producto o un cliente que no existe (404), un nombre que vale para varios (409 con la
lista), una tarifa concreta que no existe, está desactivada o no está vigente ese día (409
`pricing.price_list_unavailable`), Servicios apagada (409 `pricing.services_unavailable`), una
cantidad que no es mayor que 0.
Implicados: Inventario, Servicios, Clientes, Pedidos de venta, Ventas

### PRICING-F14 Cuando se borra o vuelve un producto, se borra una categoría o un grupo, o cambia un servicio
Estado: hecho (no tiene pantalla: lo hace la app sola, unos segundos después del cambio de la otra)
Actor: sistema
Pantalla: ninguna
Pasos:
1. Inventario borra un producto (`inventory.product.deleted`): Tarifas quita sus precios de todas las
   tarifas y desactiva las reglas de ese producto.
2. Inventario borra una categoría (`inventory.category.deleted`): Tarifas desactiva sus reglas.
3. Clientes borra un grupo (`customer.group.deleted`): sus tarifas se quedan sin grupo y sus reglas se
   desactivan (nunca pasa a valer para todos un descuento de un grupo).
4. Servicios cambia un servicio (`service.service.updated`): Tarifas copia su nombre nuevo en sus
   precios y sus reglas.
5. El personal de ERPlora recupera desde una copia aparte un producto que el negocio eliminó y aún guarda
   (`inventory.product.restored`, INVENTORY-F34): Tarifas vuelve a activar las reglas de ese producto que
   desactivó al borrarlo. Sus precios se borraron: vuelven con la recuperación de Tarifas (PRICING-F15).
Entra: el aviso.
Sale: `pricing.price_item.removed`, `pricing.rule.deactivated`, `pricing.price_list.updated` o
`pricing.price_item.updated` y `pricing.rule.updated`; con un producto que vuelve, `pricing.rule.activated`.
Repetir el aviso no cambia nada.
Si falla: se reintenta solo, cada vez más espaciado (hasta una hora entre intentos), y tras ocho intentos se
da por perdido y queda anotado. Mientras tanto, un producto o una categoría borrados ya no salen en los precios
y un grupo borrado no vale para nadie (se mira al leer). Con un producto que vuelve, una regla que el negocio
desactivó o cambió a mano mientras estaba borrado, o cuyo grupo ya no existe, se queda como está; si el producto se
volvió a borrar antes de que llegue el aviso, no se activa ninguna.
Implicados: Inventario, Clientes, Servicios, INVENTORY-F34, PRICING-F15

### PRICING-F15 Recuperar los precios de tarifa desde una copia aparte
Estado: hecho
Actor: el personal de ERPlora que administra la plataforma, cuando un negocio lo pide (BASE-F114)
Pantalla: ninguna de Tarifas: en el admin de Hubs, Copias aparte › «Recuperar en el negocio…», con **Precios de
tarifa** marcado (lo está, como todo lo que se puede traer)
Pasos:
1. El personal recupera desde una copia aparte con **Precios de tarifa** marcado. Tarifas va siempre después de
   Inventario, se pida en el orden que se pida: un producto eliminado que vuelve ya está vivo cuando se ponen sus
   precios.
2. Cada precio de la copia (de un producto vivo en ella o de un servicio) que el negocio ya no tiene vuelve a su
   tarifa, con su precio y su «desde cantidad», puesto como lo pone el detalle de la tarifa (PRICING-F07). Un producto
   que el negocio ya no tenía en absoluto vuelve como uno nuevo, con otro identificador (INVENTORY-F01): sus precios
   van a ese, el que la recuperación hizo con su SKU. Lo mismo un servicio: si vuelve como uno nuevo (SERVICE-F01), sus
   precios van al que la recuperación hizo por él. Si se piden juntos, Servicios va antes que Tarifas, como en la lista
   de «Qué recuperar».
3. Recuperaciones lo cuenta aparte: «Precios de tarifa: se crearon 2».
Entra: la copia aparte y lo que el negocio tiene hoy.
Sale: un precio por cada uno que faltaba, con su aviso de precio puesto (`pricing.price_item.added`) hecho por la
recuperación, así que no arranca ninguna automatización (FLOW-F21); nada más.
Si falla: un precio que el negocio aún tiene, aunque le cambiara el importe o la «desde cantidad», se queda como está, y
no se repite uno cuyo sitio (la misma tarifa, el mismo producto o servicio y la misma «desde cantidad») el negocio ya
volvió a ocupar, al precio que sea: se queda el suyo, y pedirlo otra vez no pone nada dos veces. Un precio que el negocio quitó a mano después de la copia también vuelve, como todo lo que el negocio ya no
tiene (BASE-F114). Lo que el detalle de la tarifa no acepta hoy no vuelve y Recuperaciones dice por qué: una tarifa
desactivada («pricing.price_list_unavailable: …»), un producto que sigue eliminado o que el negocio ya no tiene (no se
recuperó Productos, o el negocio ya hizo otro a mano con su SKU, que se queda con los precios que él le puso:
«not_found: …»), un servicio que ya no está o Servicios apagada. El producto que hizo una recuperación se reconoce por
su SKU la hiciera esta u otra anterior: pedida otra vez desde una copia anterior, le vuelve a poner los precios que el
negocio le quitó después, como a todo lo que ya no tiene. El servicio que hizo una recuperación se reconoce porque
Servicios guarda por cuál de la copia lo hizo; uno que el negocio volvió a crear a mano con su nombre no recibe ninguno
(se queda con los precios que él le puso) y el precio dice por qué («service.service_not_found: …»), igual que si se
pide Tarifas sin Servicios, o antes, y el servicio aún no ha vuelto: pedirlo otra vez lo pone. Un servicio que
recuperó una recuperación anterior a esta regla no lo guarda, y sus precios tampoco vuelven.
Implicados: BASE-F114, INVENTORY-F01, INVENTORY-F34, PRICING-F07, PRICING-F14, SERVICE-F01

### PRICING-F16 Borrar una tarifa
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas, Tarifa (detalle)
Pasos:
1. **Borrar** en el menú «⋮» de la fila de la tarifa o en la barra de su detalle (la papelera), en una activa o en una
   desactivada. En la tarifa general no se ofrece.
2. Confirma «Socios VIP desaparece con todos sus precios. Las ventas ya hechas no cambian.».
3. Desde el detalle, al borrarla se vuelve a **Tarifas** tal como se dejó, con su búsqueda y sus filtros, sin que el
   detalle llegue a decir «Esta tarifa no existe».
Entra: la tarifa, por su id, su código o su nombre.
Sale: la tarifa borrada con todos sus precios, en una sola operación, y `pricing.price_list.deleted` (con `id` y
`code`). Su código queda libre para una tarifa nueva. Las ventas ya hechas no cambian: Ventas guarda el precio en su
línea y ninguna otra app apunta a una tarifa. Para dejar de aplicarla y guardarla, se desactiva (PRICING-F05).
Si falla: «Esta es la tarifa general: elige otra como general o quítale la marca antes de borrarla.» (también por el
asistente y por la API); una que ya no está, porque otra persona la borró antes, «Esta tarifa no existe.». El rechazo
sale dentro de la confirmación.
Implicados: ninguno

### PRICING-F17 Borrar una regla de descuento
Estado: hecho (servidor y pantalla)
Actor: propietario, administrador, responsable, asistente
Pantalla: Tarifas (pestaña Descuentos)
Pasos:
1. **Borrar** en el menú «⋮» de la fila de la regla, activa o desactivada.
2. Confirma «Happy hour desaparece y deja de aplicarse a las ventas nuevas. Las ventas ya hechas no cambian.».
Entra: la regla, por su id, su código o su nombre.
Sale: la regla borrada y `pricing.rule.deleted` (con `id` y `code`). Su código queda libre para una regla nueva. Las
ventas ya hechas no cambian: el descuento se guarda en su línea. Para pararla un tiempo, se desactiva (PRICING-F12).
Si falla: una que ya no está, porque otra persona la borró antes, «Esta regla de descuento no existe.». El rechazo
sale dentro de la confirmación.
Implicados: ninguno

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien habla)
y la API, con las mismas reglas y los mismos permisos. Una tarifa se nombra por su id, su código o su
nombre («lista mayoristas»); una regla por su id, su código o su nombre; un producto por su id, su SKU
o su nombre; un servicio por su id o su nombre; un grupo por su id o su nombre («grupo VIP»); un cliente
por su id, su nombre, su teléfono o su correo. Si un nombre vale para varios, se dice cuáles
(`pricing.ambiguous_price_list`, `pricing.ambiguous_rule` o el de la app dueña).

Una tarifa, un precio, una regla, un producto, un servicio, una categoría o un grupo de clientes dichos con
palabras se buscan como los buscará la acción, y la tarjeta del asistente enseña lo que encuentra, entero:
«Tarifa: Hoteles» cuando se dijo «la de hoteles», «Producto: Champú anticaspa» cuando se dijo «el anticaspa». Si
lo dicho vale para varios o para ninguno, no sale ninguna tarjeta: el asistente oye cuáles encajan, o que no
existe, y pregunta cuál. El «sí» vale solo para lo que enseñó la tarjeta: si antes de confirmar otro encaja mejor
con lo dicho, no se toca nada y sale la tarjeta nueva.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio | En vivo |
|---|---|---|---|---|
| Las tarifas, con búsqueda, filtros y orden, en páginas de hasta 100 | ver | F01 | `pricing.price_list.list` | sí |
| Una tarifa | ver | F03, F06 | `pricing.price_list.get` | sí |
| Los precios de una tarifa, o los de un producto o un servicio en todas | ver | F06 | `pricing.price_item.list` | sí |
| Un precio, con lo que muestra de él su tarifa, cómo se nombra fuera de ella (su artículo, su tarifa y, desde una cantidad, esa cantidad) y la moneda de esa tarifa, la de su precio | ver | F06, F08 | `pricing.price_item.get` | no |
| Las reglas de descuento | ver | F09 | `pricing.rule.list` | sí |
| Una regla, activa o no, por su id, su código o su nombre | ver | F11, F12 | `pricing.rule.get` | no |
| El precio de una línea (tarifa, regla, descuento y total) | ver | F13 | `pricing.price.resolve` | no |
| El nombre del servicio, la categoría o el grupo de clientes al que apunta una tarifa, un precio o una regla, por su id (el de un servicio, con el permiso en Servicios de quien pregunta) | ver | F02, F03, F07, F08, F10, F11 | `pricing.catalog.get` | no |
| La tarifa dicha al poner un precio: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | ver | F07 | `pricing.price_list.find` | no |
| El precio dicho al quitarlo, por su tarifa, su artículo y su cantidad mínima, igual | ver | F08 | `pricing.price_item.find` | no |
| El producto de un precio o de una regla, igual | ver | F07, F10, F11 | `pricing.catalog.product` | no |
| El servicio de un precio o de una regla, con el permiso en Servicios de quien pregunta, igual | ver | F07, F10, F11 | `pricing.catalog.service` | no |
| La categoría de una regla, igual | ver | F10, F11 | `pricing.catalog.category` | no |
| El grupo de clientes de una tarifa o de una regla, igual | ver | F02, F03, F10, F11 | `pricing.catalog.group` | no |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea una tarifa | gestionar | F02 | `pricing.price_list.create` |
| Cambia una tarifa (solo lo enviado) | gestionar | F03 | `pricing.price_list.update` |
| Elige o quita la tarifa general | gestionar | F04 | `pricing.price_list.set_default` |
| Desactiva una tarifa | gestionar | F05 | `pricing.price_list.deactivate` |
| Reactiva una tarifa | gestionar | F05 | `pricing.price_list.activate` |
| Borra una tarifa con todos sus precios (no la general) | gestionar | F16 | `pricing.price_list.delete` |
| Pone el precio de un producto o un servicio en una tarifa | gestionar | F07, F15 | `pricing.price_item.add` |
| Cambia un precio | gestionar | F08 | `pricing.price_item.update` |
| Quita un precio | gestionar | F08 | `pricing.price_item.remove` |
| Crea una regla | gestionar | F10 | `pricing.rule.create` |
| Cambia una regla | gestionar | F11 | `pricing.rule.update` |
| Desactiva una regla | gestionar | F12 | `pricing.rule.deactivate` |
| Reactiva una regla | gestionar | F12 | `pricing.rule.activate` |
| Borra una regla | gestionar | F17 | `pricing.rule.delete` |
| Olvida un producto borrado | solo la plataforma | F14 | `pricing.catalog.forget_product` |
| Vuelve a activar las reglas de un producto recuperado | solo la plataforma | F14 | `pricing.catalog.recall_product` |
| Olvida una categoría borrada | solo la plataforma | F14 | `pricing.catalog.forget_category` |
| Olvida un grupo de clientes borrado | solo la plataforma | F14 | `pricing.catalog.forget_group` |
| Copia el nombre nuevo de un servicio | solo la plataforma | F14 | `pricing.catalog.refresh_service` |

Las API keys del Hub (`erpk_live`) llegan a las consultas, a crear y cambiar tarifas y a
poner, cambiar y quitar precios (para sincronizar precios desde otro sistema); elegir la general,
desactivar, borrar y las reglas, solo desde el Hub o el asistente.

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Tarifa nueva | Crear | `id`, `code`, `is_default` | `pricing.price_list.created` |
| Tarifa cambiada | Editar con algún cambio, o su grupo borrado | `id` | `pricing.price_list.updated` |
| Tarifa general cambiada | Elegirla o quitarla | `id`, `is_default`, `previous_id` | `pricing.price_list.default_changed` |
| Tarifa desactivada / reactivada | Desactivar / activar | `id` | `pricing.price_list.deactivated`, `…activated` |
| Tarifa borrada | Borrar, con todos sus precios | `id`, `code` | `pricing.price_list.deleted` |
| Precio puesto | Añadir, o recuperarlo desde una copia aparte | `id`, `price_list_id`, `product_id` o `service_id`, `min_quantity`, `price`, `currency` (la de su tarifa) | `pricing.price_item.added` |
| Precio cambiado | Editar, o el nombre nuevo de un servicio | `id` (o `service_id`) | `pricing.price_item.updated` |
| Precio quitado | Quitar, o el producto borrado | `id`, `price_list_id` | `pricing.price_item.removed` |
| Regla nueva | Crear | `id`, `code` | `pricing.rule.created` |
| Regla cambiada | Editar, o el nombre nuevo de un servicio | `id` | `pricing.rule.updated` |
| Regla desactivada / reactivada | Desactivar / activar, o su producto, categoría o grupo borrados (reactivada: su producto recuperado) | `id` | `pricing.rule.deactivated`, `…activated` |
| Regla borrada | Borrar | `id`, `code` | `pricing.rule.deleted` |

Ninguna app los escucha salvo **Automatizaciones**, que puede arrancar una automatización con cualquiera
de ellos (FLOW-F21). Sus pasos también pueden consultar tarifas, precios, reglas y el precio de una
línea, y usar las acciones de Tarifas que no piden confirmación (FLOW-F11): crear o cambiar una tarifa,
poner o cambiar un precio y crear, cambiar o reactivar una regla.

### A qué reacciona y lo que necesita de otras apps
- **Inventario** (`requires`): los precios y las reglas apuntan a sus productos y categorías; Tarifas lee
  su nombre, SKU, unidad, escalón y precio de ficha. Reacciona a `inventory.product.deleted`,
  `inventory.product.restored` y `inventory.category.deleted` (F14).
- **Clientes** (`requires`): una tarifa o una regla puede ser de un grupo; el precio de una línea lee los
  grupos activos del cliente (un grupo desactivado deja de dar sus precios y sus reglas). Si Clientes
  **borra** un grupo (`customer.group.deleted`), sus tarifas se quedan sin grupo y sus reglas se
  desactivan (F14); mientras tanto, un grupo que ya no existe no vale para nadie.
- **Servicios** (no es requisito): un precio o una regla de un servicio guarda su id y una copia de su
  nombre; el servicio se comprueba y su precio de ficha se lee con `service.service.get`, con la sesión
  de quien pide. Reacciona a `service.service.updated` (F14).
- De la plataforma: la zona horaria del negocio (el «hoy» de las fechas) y la recuperación desde una copia aparte
  (BASE-F114), a la que Tarifas dice qué precios devuelve (F15).

### Contrato con Ventas
Ventas **no** requiere Tarifas y Tarifas no toca Ventas. Lo que se pide a Ventas (no lo hace esta app):

1. En `sale.order.add_line` y `sale.order.add_service_line`, si Tarifas está activa, llamar **por
   nombre** (`call_app`, como hace con Facturación o Servicios) a `pricing.price.resolve` con el
   producto o el servicio, el cliente de la cuenta, la cantidad, el momento y **`tax_included` de la
   venta** (solo compiten las tarifas de esa base o que siguen al negocio); Tarifas apagada o ausente
   = el precio de la ficha, como hoy.
2. Congelar en la línea `unit_price` (el precio de la tarifa, en la misma unidad de precio que el de la
   ficha) y guardar `price_list_id`/`price_list_code` y el descuento automático (`discount`, en céntimos
   de esa línea, con `rule_id`/`rule_code`) aparte del descuento manual, para el tique.
3. Volver a pedirlo solo cuando cambien la cantidad de esa línea o el cliente de la cuenta, y nunca en
   una línea de precio libre, con `booked_price` de una cita o con un precio puesto a mano (Odoo).
4. El descuento manual de línea y el de la cuenta van **encima** (Shopify, Toast, Odoo), con el límite
   `max_discount_percent` de Ventas.
5. Las tarifas automáticas ya llegan de la base de la venta y en la divisa del negocio. Solo una tarifa
   pedida por su nombre puede venir en otra base o divisa: si `tax_included` de la respuesta no es `null` y no
   coincide con el de la venta, o la divisa no es la de la venta, no usar ese precio (409 propio de
   Ventas): Tarifas no convierte bases ni divisas.
6. En un servicio, el precio de la tarifa vale solo si el servicio es de precio fijo (los demás se
   teclean, como hoy) y por debajo de `booked_price` y del precio propio de la profesional, que siguen
   mandando.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver tarifas, precios y reglas, y consultar el precio de una línea | sí | sí | sí | sí | `pricing.view` |
| Crear, cambiar, elegir la general, desactivar, reactivar y borrar | sí | sí | sí | no | `pricing.manage` |

## Para quien lo mantiene

- Anatomía completa: `apps.py`, `models.py`, `migrations/`, `schemas/`, `queries/`,
  `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y un
  `tests/test_<fichero>.py` por fichero (un `tests/test_services_<módulo>.py` por módulo de `services/`),
  más `tests/test_integration_*.py` con Inventario, Clientes y Servicios de verdad, `tests/test_concurrency.py`
  con hilos y `tests/test_relay.py` (PRICING-F14 de punta
  a punta: la operación real de la otra app, un tick real del worker y su relay, la reacción una sola vez y
  el hub B sin tocar al A). En Chrome, `tests/e2e/pricing-flows.spec.ts` (un test por flujo con pantalla,
  PRICING-F01 a F12, con sus capturas en tres tamaños), `tests/e2e/pricing-delete.spec.ts` (PRICING-F16 y F17, también
  desde el «⋮» de la barra en el teléfono) y `tests/e2e/pricing-lists.spec.ts` (de la tarifa al
  precio de una línea, PRICING-F13).
- **`requires = ["inventory", "customer"]`**: las claves ajenas a `inventory.Product` e
  `inventory.Category` las justifica leer el nombre, el SKU, la unidad y el precio al día; de Clientes se
  leen sus modelos (la ficha, sus grupos y el nombre de un grupo). **Servicios no es requisito**: un
  restaurante que enciende Tarifas no tiene por qué encender Servicios y Personal; el servicio es un
  UUID opaco con copia del nombre (precedente PLAN §20.5, el de Ventas).
- **El grupo es un UUID, no una clave ajena**: Clientes borra los grupos de verdad
  (`customer.group.delete`), y con una clave ajena su borrado leería las tablas de Tarifas, que en un
  hub sin Tarifas no existen. Las variantes de base de datos de Django 6.1 (`DB_SET_NULL`) no
  sirven: `fields.E323` exige la misma variante en toda la cadena y los modelos de Inventario usan las
  de Python. Productos y categorías solo se borran de verdad desde el admin (Inventario los borra
  lógicamente): sus claves ajenas son `CASCADE`.
- Modelos: `PriceList` (código único sin distinguir mayúsculas, `tax_included` a tres valores,
  `customer_group_id`, fechas, `is_default`, `is_active`), `PriceItem` (tarifa, producto **o** servicio, `min_quantity`
  decimal de tres cifras como Inventario, precio en céntimos) y `DiscountRule` (tipo, valor por tipo,
  alcance, grupo, cantidad mínima, fechas, prioridad). UUIDv7, sin `hub_id`.
- **Una sola tarifa general**: índice único parcial (`is_default` verdadero) y restricción «la general
  no tiene grupo ni está inactiva». Elegirla baja la anterior y sube la nueva en un punto de guardado;
  si otra elección gana la carrera (el índice lo dice), se repite: queda la última.
- **Códigos únicos** con índice sobre `Lower(code)`; dos altas a la vez con el mismo código → una 409
  `pricing.duplicate_code`.
- **Lo que una escritura nombra lo retiene** (`held` de Inventario, `FOR KEY SHARE`, hasta el COMMIT):
  la categoría o el producto de una regla al crearla o editarla, el producto de un precio al ponerlo y el
  grupo de una tarifa o de una regla al crearlas, editarlas o activar la regla. Su borrado (el «Eliminar»
  de Inventario o de Clientes, o el del admin) espera a la escritura; uno que ya estaba en curso al leerla
  la deja como no encontrada, igual que una borrada antes (422 `invalid_field` en su campo; un precio,
  404; activar, 409 `pricing.rule_group_deleted`). Nunca el `IntegrityError` crudo ni una regla, un precio
  o una tarifa colgados de algo borrado (`tests/test_concurrency.py`).
- **Dinero en céntimos**, mitad hacia arriba, una vez por magnitud; el importe de la línea es
  `precio × (cantidad en la unidad del precio) ÷ price_quantity` con las fracciones exactas de
  `apps.inventory.models.UNIT_SPECS`, como Ventas. Divisa ISO 4217 de dos decimales (`pycountry` y
  `babel`, ya dependencias).
- **La divisa del negocio** es la de su país, y Tarifas la pregunta a `base` como Inventario y Facturas:
  `base.operations.business_currency(ctx.scope)` (BASE-F50), que lee `base.business.get` como la plataforma
  (el registro de este hub, nunca una llamada a erplora.com) y en el hub propio de ERPlora, sin negocio en
  erplora.com, contesta la del país de su emisor (`PLATFORM_ISSUER_COUNTRY`). Tarifas no guarda copia propia
  de esa pregunta. Una tarifa
  sin divisa se guarda en la del negocio; el `default="EUR"` de la columna se queda (una columna no sabe el
  negocio) y nada guardado se reescribe. La pantalla la lee con `useBusinessMoney` de `base` (los decimales
  del servidor, nunca los de `Intl`; mientras no contesta, un importe es «—» y no se puede «Hacer general»).
- El «hoy» es el del reloj del negocio (`base.business.business_zone`, hub#771), también el día de un `when`;
  `pricing.price.resolve` toma `when` y los tests nunca leen el reloj real.
- Asistente: toda operación declara `ai={"description"…}` (`risk` solo en las acciones: `high` en
  elegir o quitar la general, desactivar o activar una tarifa, quitar un precio y desactivar una regla) y
  todo campo de entrada lleva `description`. Declaran también sus `asks`, lo que una persona escribe para
  pedir cada una, en `en` y `es` (hub#1101): `pricing` está en `LIVE_ASSISTANT_ASKS_REQUIRED` y
  `base/tests/test_assistant_asks.py` exige que cada frase traiga su herramienta entre las diez primeras, por
  rol. Sin ellos, volver a activar una tarifa o una regla (PRICING-F05, F12) quedaba fuera de las 40
  herramientas que se ofrecen en un turno, y añadir un precio (F07) y desactivar una regla, en los últimos
  puestos: el Hub leía «activar» solo como encender (una app, un ajuste; hasta ERPlora/live#70), «regla» no nombra
  la regla y «descuento» es el de una cuenta del TPV. Los `asks` no dicen «tarifa», «precio» ni «price»: el
  nombre de las herramientas ya las trae con esas palabras, y en sus frases subían las 20 de Tarifas en
  toda pregunta de precios de Ventas y Carrito. Tampoco «lista»/«listas», «members» (es el personal),
  «importe» (se lee como Importar), «artículo», «euros», «impuesto»/«IVA», «automáticas» (Automatizaciones),
  «desactiva» (sube las de Personal), «configurado» (live lee su raíz «confi» también como «confirma» y la
  ponía detrás de los `*.confirm` de Citas y Reservas online; ERPlora/live#68) ni nombres de las sondas de
  la QA («Mayorista», «Café», «Ana»): nombran las tarifas por su nombre («la de Hostelería») y cada
  herramienta tiene el suyo. Medido sobre todos los
  `asks` del Hub y las 857 sondas de la capa 2: ningún ask de otra app pierde puesto.
  `tests/test_assistant_asks.py` mide con las frases reales de la QA
  (`tests/e2e/qa/probes/owner-es-pricing-2026-11-08.json`), nunca con los propios `asks`: cada una ofrece su
  herramienta entre las 15 que ofrece un turno antes de la búsqueda, y
  una frase propia por herramienta (ni `ask` ni sonda, con `assert_its_asks_bring` de la plataforma) la trae
  entre las diez primeras solo con sus `asks`; el empleado no recibe ninguna escritura. Reactivar una
  tarifa o una regla sale antes que `base.app.enable`: live lee «activar» también como la acción `activate`
  (ERPlora/live#70).
- Lo que el negocio cobra por algo a un importe es su precio: `apps.py` declara «cobro a» y «cobramos a»
  seguidos de un importe junto a «precio», y añadir un precio se describe como lo que la tarifa cobra. Sin
  ellas, «En la terraza la caña la cobro a 2,50 y el refresco a 3 euros.» solo se leía como cobrar una venta y
  el turno no ofrecía Tarifas. Una frase casa palabras seguidas, sin comodines, y un importe se lee por su parte
  entera («2,50» como «2»): por eso cada importe hasta 999 es una frase. Sin el importe, «se la cobro a la mesa
  4» contiene «la cobro a» y sacaba del turno la vista previa del cobro y las herramientas de Mesas. «I charge»
  no se declara: también es cobrar una cuenta («should I charge again?», «can I charge table 4 now?»); en
  inglés, la búsqueda encuentra dónde añadir el precio. Medido sobre todos los `asks` del Hub y las sondas de
  la capa 2: ninguno pierde puesto (`tests/test_assistant_list_price.py`).
- La tarjeta de confirmación del asistente (BASE-F97) nombra cada registro que una escritura señala por su id
  con las marcas `refers` de `schemas/` (`A_LIST`, `A_PRICE`, `A_RULE`, `A_PRODUCT`, `A_SERVICE`, `A_CATEGORY`,
  `A_GROUP`), leídas como quien pregunta: la tarifa y la regla por su nombre, el precio por su `label` («Champú ·
  Mayoristas · desde 10»), el producto con `inventory.product.get` y el servicio, la categoría o el grupo con
  `pricing.catalog.get` (Servicios no es requisito: su nombre, por `call_service`; apagada o ausente, la tarjeta lo
  deja fuera). El id de una tarifa, un precio o una regla lleva su título («Tarifa», «Precio», «Regla de
  descuento»), nunca «Registro». Sin persona detrás, sin permiso o con un id de otro negocio, el registro queda
  fuera, nunca su id. Lo dicho con palabras lleva su marca `*_SAID` (o `*_OF_A_PRICE`, al quitar un precio), que lo
  lee con la lectura que lo busca como la escritura (`pricing.price_list.get`, `pricing.rule.get` o las de
  `queries/said.py`), y cada escritura lo comprueba con esas mismas lecturas antes de la tarjeta (`check`): varios o
  ninguno, sin tarjeta. Esas lecturas piden ver tarifas, como las demás consultas: ninguna escritura de Tarifas
  espera una aprobación, así que su tarjeta solo la ve quien puede cambiar precios, y el servicio se lee por
  Servicios como quien pregunta, igual que lo toma la escritura.
- El admin de Django del Hub tiene **CRUD completo** sobre los tres modelos (PLAN §17); una
  escritura cruda del admin no deja aviso ni comprueba reglas, salvo los tramos de una regla, que lee
  como la API (`schemas.Tier`, hasta 10, cantidad creciente) porque el precio de una línea los lee así.
- La marca de la general la toma `_take_default_mark` en un punto de guardado; tras 3 carreras perdidas,
  409 `pricing.default_busy` (nunca el `IntegrityError` crudo).
- Cantidades de las reglas: `Article.measure` (la cantidad en `pricing_unit`, con las fracciones exactas
  de `UNIT_SPECS`); el importe de la línea usa además `price_quantity` (`Article.ratio`). Los tramos de
  una tarifa siguen en la unidad propia del producto, que la tabla pinta junto a la cantidad («500 g»).
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD: los datos de `a` no se ven en `b`.
- `PriceItem.product`, `DiscountRule.product` y `DiscountRule.category` van en `CASCADE` hacia Inventario: el
  borrado físico de un producto o de una categoría (el admin del Hub) en un hub donde Tarifas nunca se creó pasa
  por alto la relación con sus tablas, que no existen (`base/tenancy/deletion.py`). El grupo de clientes es un
  UUID por eso mismo.
- **Desde una copia aparte** (BASE-F114, F15): `recoverable_from_copy` de `apps.py` declara una sola cosa, «Price
  list prices». `queries.recovery.prices_in_copy` lee con su propio SQL los `PriceItem` de la copia que cuentan allí (de un
  servicio o de un producto no borrado, como `live_items`) y `queries.recovery.prices_not_in_business` deja los que el negocio no
  tiene ni por id ni por sitio (tarifa, producto o servicio y `min_quantity`, el índice único); la plataforma los crea
  con `pricing.price_item.add` como la recuperación (`copy_recovery:<id>`). Cada precio va al artículo que hace del de
  la copia: el producto por `inventory.queries.recovery.products_standing_for` (su SKU) y el servicio por
  `service.service.standing_for`, la operación de Servicios (no es requisito), preguntada como la plataforma en el
  negocio en curso (`base.operations.current_business_scope`); con Servicios apagada o ausente, el de la copia, que el
  alta rechaza con su motivo (hub#1459). Las reglas no van por la copia: el borrado
  solo las apaga, y `pricing.catalog.recall_product` (la reacción a `inventory.product.restored`) enciende las del
  producto que siguen apagadas con el `updated_by` de la plataforma, el mismo con el que `forget_product` las apagó.
  Las lee con `select_for_update`: un cambio a mano a la vez espera a que acabe (`tests/test_concurrency.py`).
- **En la copia de seguridad y en las plantillas** (BASE-F35): `blueprint.py` declara dos partes, `pricing.price_list`
  (las tarifas activas, cada una con sus precios) y `pricing.rule` (las reglas activas), leídas con
  `pricing.price_list.list`, `pricing.price_item.list` y `pricing.rule.list` y escritas con `pricing.price_list.create`,
  `pricing.price_item.add` y `pricing.rule.create`. Una tarifa y una regla se reconocen por su código, activas o no; el
  producto viaja por su SKU (su nombre si no tiene), la categoría y el grupo de clientes por su nombre y el servicio por
  su nombre y su categoría (`service_category`), con la que la carga elige entre dos que se llaman igual: lo
  que nombra un grupo que el negocio que carga no tiene lo rechaza la propia alta, así que el precio o el descuento de un
  grupo nunca pasa a todos; por lo mismo, una regla cuyo grupo Clientes acaba de borrar, y que Tarifas aún no ha
  apagado, no entra en el archivo. La general del archivo solo se lleva la marca en un negocio sin la suya. Deshacer la carga y
  restablecer borran con `pricing.price_list.delete` y `pricing.rule.delete`; a la general le quitan antes la marca
  (`pricing.price_list.set_default` con `is_default` false), porque Tarifas no la borra.
- **Orden de las tablas** (`base.ordering.list_order`, como Ventas, Caja, Inventario y Tareas): la columna elegida y después el desempate, todo en la dirección de la lista y
  con los vacíos al final en las dos; `desc` es `asc` leído al revés, empates incluidos. Tarifas y reglas
  desempatan por código e `id`; los precios, por cantidad mínima e `id`. Lo fijan los tres
  `test_tied_*` de `tests/test_queries.py`.

## Contradicciones señaladas (no se resuelven aquí)

- **Ventas no llama a Tarifas** (pricing#9 sigue abierto): la única app que llama a `pricing.price.resolve` es
  Pedidos de venta (`apps/sales_order/prices.py`); el `pricing` de Ventas es su propia valoración (`apps/sale/pricing.py`). El
  TPV cobra el precio de la ficha. PRICING-F13 es `hecho` como consulta (su test y `pricing-lists.spec.ts`);
  engancharla es de Ventas, con «Contrato con Ventas» como encargo.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/pricing/lists` (`ListsPage`) y `/pricing/lists/:id` (el detalle, `ListDetailPage`, con el id
  como prop). `ListsPage` pinta las pestañas con `ViewTabs` y `useViewQuery` de `@erplora/ui`: `PriceListsTable` en la
  vista por defecto, sin parámetro, y `RulesTable` en `?view=rules`, con el prefijo `rules.` en sus parámetros. Cada
  tabla usa `fill` y la página `content-layout="fill"`. El menú de `apps.py` sigue con una entrada: el asistente toma
  las palabras de cada entrada como nombres de la app, y una entrada «Descuentos» le haría proponer encender una app
  en vez de reactivar una regla.
- Las confirmaciones de la tarifa (hacer general, desactivar, borrar) viven en `ListConfirm`, que comparten la
  tabla y el detalle; al borrar, el detalle vuelve a la lista. Las de la regla (desactivar, borrar), en `RulesTable`.
- Las tres tablas llevan sus filtros detrás del embudo (el `filter` de cada columna), y
  las de tarifas y reglas abren con «Activas» elegido: su opción vacía («Todos») pide todas.
- Listas en vivo con `useLiveList` (ventanas de 100 filas, cada una su suscripción) y `useServerTable`, los de
  `@erplora/ui/components`;
  escrituras con `useCommand`; formularios con `FormModal`, confirmaciones con `ConfirmDialog` y
  buscadores con `Combo` (productos y categorías de Inventario, servicios de Servicios, grupos de
  Clientes, por sus consultas).
- Importes con el `MoneyInput` de `@erplora/ui`, el campo de importe común a todas las apps (lo que teclea
  una persona, en céntimos de la moneda que recibe: la de la tarifa o la del negocio; hub#924), y el formato del idioma (`Intl`),
  con los millares agrupados desde cuatro cifras también en español (`1.234,56 €`; el CLDR espera a cinco:
  hub#1090), como Cobro en línea.
- Icono: `ion:pricetag`.

## Lo que NO hace, a propósito

- **No cambia lo que cobra Ventas** hasta que Ventas lo pida (ver «Contrato con Ventas»).
- **No hace descuentos por importe del tique** («gasta 50 € y llévate un 10 %»): necesita el tique
  entero; el descuento de la cuenta es de Ventas.
- **No hace horarios** (happy hour por días u horas): solo fechas.
- **No convierte divisas ni bases fiscales**: lo dice en la respuesta y decide quien vende.
- **No tiene reglas por categoría de servicio**: por servicio, por todos los servicios o por todo.
