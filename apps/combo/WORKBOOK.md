# Workbook — Menús y combos (app)
Prefijo: COMBO
Alcance MVP: restaurante
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `combo`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Menús y combos vende a un precio cerrado el menú del día, el menú infantil o el bocadillo con bebida para llevar. Cada
menú tiene sus platos (Primero, Segundo, Bebida…) y cada plato, las elecciones entre tus productos, con un suplemento
si una cuesta más. El TPV lo cobra con el IVA que toca y cocina recibe cada plato en su estación.

### En detalle

Menús y combos guarda los artículos compuestos que se venden a **precio cerrado**: el menú del día
(«primero + segundo + postre + bebida por 13,50 €»), el menú infantil o el «bocadillo + bebida» para
llevar. Cada menú tiene **platos** (Primero, Segundo, Bebida…), cada uno con cuántas elecciones pide
como mínimo y como máximo, y cada plato ofrece **elecciones**: productos reales del catálogo de
Inventario, con un **suplemento** si sustituir cuesta más (o menos).

Quién la usa:

- El **propietario**, el **administrador** y el **responsable** montan los menús: precio, cómo se
  vende, platos, elecciones, suplementos, orden y qué está agotado hoy.
- El **empleado** no abre sus pantallas (por su dirección, «Sin acceso» (BASE-F118)); los vende en el TPV (la hoja del TPV es de Ventas).
- El **asistente**, por voz o por texto y con la sesión de quien habla: «crea el menú del día a 13,50
  para tomar en el local», «añade al menú del día un plato Primeros», «pon las lentejas en Primeros»,
  «la merluza lleva 2 euros de suplemento», «hoy no hay flan».

Este módulo guarda el menú y dice lo que vale y cómo se factura; **Ventas** lo ofrece en el TPV y lo
cobra, **Inventario** baja el stock de cada plato y **Cocina** recibe cada plato en su estación. No es
un descuento ni una variante, ni los extras de un plato (eso es Suplementos).

Un menú también se puede **publicar en internet**: sale en la página de los menús del negocio, que cualquiera abre
desde el móvil sin iniciar sesión y que enseña el menú tal como está en ese momento, sin depender de tener página web.

## Referencia adoptada

Se adopta lo que hace el mercado:

- [Square — combos](https://squareup.com/help/us/en/article/8558-create-and-sell-combos): el combo es
  un artículo del catálogo, con «elecciones requeridas» por grupo y un cargo por opción; un artículo
  agotado no se ofrece.
- [Lightspeed K-Series — combos](https://k-series-support.lightspeedhq.com/hc/en-us/articles/1260804656529-About-combos):
  grupos con cuántos artículos hay que elegir, a precio fijo; se añaden varios artículos de golpe.
- [Odoo — combos](https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/combos.html):
  precio extra por opción y el precio cerrado repartido en una línea por componente, en proporción a
  su precio de catálogo ([foro: cómo calcula el reparto](https://www.odoo.com/forum/help-1/how-does-odoo-calculate-the-price-split-on-combo-products-on-pos-250869)).
- Shopify Bundles, WooCommerce Product Bundles, NetSuite (kit), Holded (pack): el stock lo mueven
  los componentes, nunca el menú.
- Toast y Clover lo hacen como un descuento, y por eso **no** se siguen: un descuento no se manda a
  cocina, no se desglosa ni mueve stock.
- Ley del IVA: **art. 91.Uno.2.2º** (el menú servido en el local es una prestación única de
  restauración al 10 %, la bebida incluida, también la alcohólica) y **art. 79.Dos** (el pack de
  bienes a precio único reparte la base en proporción al valor de mercado de cada bien, que HMRC
  concreta como el precio de venta individual: [VATVAL03800](https://www.gov.uk/hmrc-internal-manuals/vat-valuation/vatval03800)).
- Confirmar antes de borrar (Square, Odoo, Shopify): un menú, un plato o una elección se quitan con
  una pregunta antes.
- La carta en el móvil del cliente, sin pedir desde ella: [Odoo — modo «QR menu»](https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/self_order.html)
  enseña la carta a quien escanea el código, y [Square — QR code menu](https://squareup.com/us/en/point-of-sale/restaurants/features/qr-code-menu)
  enseña platos, precios y fotos, y lo que se cambia en el panel se ve sin reimprimir el código. Se adopta una
  dirección propia de los menús, que el negocio enciende menú a menú y que lee los menús al abrirse.

## Antes de empezar

- Menús necesita **Inventario** (sus elecciones son productos del catálogo) e **Impuestos** (el tipo
  de IVA de un menú «en el local»). Al activar Menús se activan los dos.
- Solo un producto que se vende y se cobra **por unidades** puede ser una elección (un menú lleva «una
  ración», no «un kilo» ni «el precio de 100»); los buscadores solo ofrecen esos. Un producto desactivado
  o eliminado en Inventario no se puede añadir.
- El precio cerrado y los suplementos van en **la moneda del negocio**, la de su país, la que dice
  **Ajustes → Negocio** (euros en España, złoty en Polonia), con sus decimales (el yen no tiene), escritos
  con coma o punto. Los ejemplos de este documento son de un negocio de España, en euros.

Configuración inicial, paso a paso:

1. Abre **Menús** y pulsa **+** (COMBO-F02): nombre, precio cerrado, cómo se vende y, si es «en el
   local», el tipo de IVA.
2. Toca el menú para abrir su **constructor** y añade sus platos con el mínimo y el máximo de cada uno
   (COMBO-F05).
3. En cada plato, añade las elecciones, con su suplemento si lo hay (COMBO-F06).
4. Mira el aviso de arriba del constructor: dice si el menú ya sale en el TPV o qué le falta.

## Pantallas

### Menús
Aquí están tus menús, con su foto, su precio cerrado, si se toman en el local o se venden para llevar y si están a la
venta. Con **+** creas uno; en su fila, «Editar datos» lo cambia y «Retirar» lo quita de la venta con sus platos. Toca
un menú para abrir su constructor: ahí añades sus platos, en cada plato las elecciones con su suplemento, y marcas lo
que hoy está agotado y lo que está siempre en el menú. Arriba del constructor, un aviso dice si el menú ya sale en el TPV o qué le falta, y con
«Publicar en internet» el menú sale en la página de los menús del negocio, que el cliente abre desde su móvil sin
iniciar sesión.

#### Detalle
Menú **Menús**. Tabla de menús con el buscador «Buscar un menú…» (busca por nombre y por nombre de
cocina) y columnas: Nombre, con la miniatura de su foto delante (o, sin foto, el icono de Menús; se
ordena y se filtra), «Precio cerrado» (en la
moneda del negocio; se ordena), «Cómo se vende» («En el local» o «Para llevar»; se ordena y se filtra), «A la venta» (Sí o No;
se ordena y se filtra) y Orden (se ordena). En una pantalla estrecha, lo que no cabe se ve al abrir la fila (primero
se van el orden y cómo se vende, y por último si está a la venta y el precio; en el teléfono queda el nombre). Páginas de 50, por orden y
nombre. Con permiso de gestión
hay botón **+** y, por fila, «Editar datos» y «Retirar»; sin él, solo se ve la lista. Tocar una fila
abre el constructor.

El formulario de alta y de edición (título «Menú nuevo» o «Menú · {nombre}») lleva: Nombre, «Nombre
de cocina» («Déjalo vacío y la comanda usa el nombre comercial.»), «Precio cerrado (<moneda>)» (la del
negocio: «Precio cerrado (PLN)» en Polonia; «Lo que paga el cliente por el menú entero, elija lo que
elija.»), «¿Cómo se vende?» («Se consume en el local
(servicio de restauración)» o «Se vende como producto / para llevar», con la explicación de las dos
siempre a la vista y la elegida resaltada), «Tipo de IVA» (solo si es «en el local»), «Orden en la
lista de menús» y la casilla «A la venta» (marcada de partida), con «Guardar» y «Cancelar».

#### Constructor del menú
Se abre al tocar un menú (`/combo/menus/<id>`). La flecha atrás de la barra de arriba vuelve a Menús. Es la dirección
propia del menú: en la barra, **Copiar enlace** (solo el icono; en el teléfono, dentro del «⋮»), también para quien
solo ve los menús, la copia y avisa «Enlace copiado». Un menú retirado no la ofrece.
Arriba de la página, el nombre y el precio del menú (en la moneda del negocio), y un aviso con lo que hará ese menú en el tique: «Este menú se factura como un
único servicio: una sola línea a su tipo de IVA, tributen como tributen sus componentes.» o «Este menú
se factura como entrega de bienes: si todos los platos tributan igual, una línea a ese tipo; si no, una
línea por plato, cada una a su tipo, con el precio repartido.». Debajo, si el menú todavía no sale en el TPV, otro aviso, «Todavía no sale en el TPV»,
dice por qué, un motivo por línea.

Debajo de los avisos, el interruptor «Publicar en internet» (COMBO-F16), que se guarda al tocarlo: encendido, dice
debajo la dirección de la página de los menús, que se abre en otra pestaña, con el botón del código QR al lado,
«Compartir y QR» (COMBO-F18), y, si el menú no sale en el TPV, «No se ve en la página mientras no salga en el TPV.». Sin
permiso de gestión se ve, pero no se puede mover; «Compartir y QR» lo puede usar todo el que ve los menús.

Después, la sección «Platos», los pasos del menú (primero, segundo, postre, bebida) en el orden en que se
preguntan, con una tarjeta por plato, en orden: nombre, su regla
(«Obligatorio · elige 1 · hasta 1 · sin repetir») y, con permiso de gestión, el asa de arrastre,
«Subir», «Bajar», «Editar datos» y «Retirar». Dentro, «Elecciones»: una fila por producto con su
suplemento con su signo («+2,00 €» en España, «+2,00 zł» en Polonia), una marca «Agotado» si no está disponible hoy, «Agotado en Inventario» si su producto está agotado
para todo el negocio y, si el producto ya no se puede vender, «Desactivado en Inventario», «Ya no está en el
catálogo», «No se vende por unidades en Inventario» o, en un menú «para llevar», «Sin tipo de IVA para
llevar», y «Siempre en el menú», con una chincheta delante, si es de las que no cambian de un día a otro (COMBO-F19);
por fila, el asa, subir, bajar, «Agotado / Disponible», la chincheta «Siempre en el menú», que la pone y la quita y
sale en azul mientras está puesta, editar y quitar. Debajo, el buscador
«Busca un producto…» (cada producto con su SKU y su precio), «Suplemento (<moneda>)», «Añadir elección» y
«Añadir varios» (ventana con buscador y
casillas, y el campo «Categoría» con «Marcar todos los de «{categoría}» (N)»: «Añadir N seleccionados»
(«Añadir 1 seleccionado» con uno); lo que ya está en el plato sale marcado «Ya está en este plato»).
Al final, el formulario «Añadir un plato» (Nombre del plato, «Elecciones mínimas», «Elecciones
máximas», la casilla «Se puede elegir la misma opción más de una vez» y «Guardar»), que pasa a
«Plato · {nombre}» al editar uno.

#### Página de los menús (el cliente, sin sesión)
La que ve el cliente en su móvil, sin iniciar sesión, en `/p/<negocio>/menu` de la dirección del negocio
(`https://bar-pepe.erplora.com/p/bar-pepe/menu`): «Nuestros menús» y, debajo, cada menú publicado que el TPV ofrece
ahora, con su foto, su nombre, su precio cerrado y sus platos con lo que se puede elegir hoy (COMBO-F17). Con más de un
menú, una pestaña por menú, con su nombre, enseña uno cada vez; con uno solo, no hay pestañas. Si el negocio tiene
publicada su página web, la página lleva su aspecto: su diseño, su paleta, su fondo y sus letras, y la barra y el pie
de la web de borde a borde, con sus enlaces (también los de sus secciones, que llevan a la web), «Nuestros menús»
marcado y «Entrar». Sin web publicada, el logo y el nombre del negocio encabezan la página. No tiene menú lateral ni
barra de la app: solo los menús.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» en el hueco de la tabla; «Cargando los platos…» en el constructor. |
| Vacío | «Aún no hay menús. Crea el primero con el botón +.»; con búsqueda o filtro, «Sin resultados». En el constructor, «Aún no hay platos. Añade el primero: un menú sin platos no tiene nada que elegir.» y, en un plato, «Aún no hay elecciones: nadie puede resolver este plato.». |
| Error | El aviso de la tabla con «Reintentar»; «No se han podido cargar los platos de este menú.» en el constructor. El rechazo de un formulario sale dentro del formulario, sin perder lo tecleado; el de una elección, dentro de su plato. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| Ya no existe | Si el menú se retira mientras su constructor está abierto (aquí o en otro dispositivo), el constructor se vacía y dice «Este menú ya no existe» («Se ha retirado, quizá desde otro dispositivo.»); la flecha atrás de la barra vuelve a Menús. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |
| Página de los menús | Cargando: «Cargando los menús…». Sin ningún menú publicado: «Esta página no existe», como una dirección que el negocio no tiene. Con menús publicados pero ninguno a la venta ahora: «Ahora mismo no hay ningún menú a la venta.». Si no se pueden leer: «No se han podido cargar los menús.», con el motivo y «Reintentar». |

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); el precio que se reescribe solo en la moneda del negocio no cuenta como cambio.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| COMBO-F01 | Consultar y buscar los menús | hecho |
| COMBO-F02 | Crear un menú a precio cerrado | hecho |
| COMBO-F03 | Cambiar los datos de un menú, ponerlo o quitarlo de la venta | hecho |
| COMBO-F04 | Retirar un menú | hecho |
| COMBO-F05 | Montar los platos de un menú | hecho |
| COMBO-F06 | Elegir los productos de cada plato y su suplemento | hecho |
| COMBO-F07 | Elegir un menú al vender | hecho |
| COMBO-F08 | Cobrar el menú: precio cerrado y suplementos | hecho |
| COMBO-F09 | Repartir el IVA de un menú | hecho |
| COMBO-F10 | Bajar el stock de cada plato al cobrar | hecho |
| COMBO-F11 | Mandar el menú a cocina | hecho |
| COMBO-F12 | Marcar una elección como agotada | hecho |
| COMBO-F13 | Cuando un producto deja el catálogo | hecho |
| COMBO-F14 | La foto del menú | hecho |
| COMBO-F15 | Recuperar los menús, sus platos y sus elecciones desde una copia aparte | hecho |
| COMBO-F16 | Publicar un menú en internet | hecho |
| COMBO-F17 | Ver los menús publicados desde el móvil, sin sesión | hecho |
| COMBO-F18 | Compartir la página de los menús: su enlace y su código QR | hecho |
| COMBO-F19 | Marcar una elección como siempre en el menú | hecho |
| COMBO-F20 | Cambiar los platos del menú del día con una foto | hecho |

### COMBO-F01 Consultar y buscar los menús
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Menús
Pasos:
1. Abre **Menús**.
2. Lee la tabla: nombre, precio cerrado, cómo se vende, si está a la venta y orden.
3. Para encontrar uno, escribe en «Buscar un menú…» (sin distinguir mayúsculas ni tildes: «menu del dia»
   encuentra «Menú del día»), ordena por una columna o filtra por nombre, por cómo se vende o por «A la venta».
4. Toca una fila para abrir su constructor.
Entra: los menús del negocio (permiso de consulta).
Sale: nada; solo lee.
Si falla: el error de carga sale en la tabla con «Reintentar»; sin menús, «Aún no hay menús. Crea el
primero con el botón +.».
Implicados: ninguno

### COMBO-F02 Crear un menú a precio cerrado
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Menús
Pasos:
1. En Menús, pulsa **+**.
2. Escribe el Nombre; si la comanda debe decir otra cosa, el «Nombre de cocina».
3. Escribe el «Precio cerrado» (en España, «Precio cerrado (EUR)»): lo que paga el cliente por el menú entero, en la moneda del
   negocio y con sus decimales (el yen no tiene). Vacío es 0. Por el asistente, un menú pedido sin decir
   su precio («crea el menú del día») no saca la tarjeta: antes pregunta cuánto cuesta, y solo es gratis
   si la persona lo dice.
4. Elige «¿Cómo se vende?»: «Se consume en el local» factura UNA línea al tipo del menú, la bebida
   incluida (el menú del día); «Se vende como producto / para llevar»: si todas las elecciones tributan
   igual, UNA línea a ese tipo; si no, UNA línea por plato, cada una a su tipo, con el precio repartido.
5. Si es «en el local», elige el «Tipo de IVA» del menú entero (en un restaurante, «Restauración —
   comida», al 10 %).
6. Deja marcada «A la venta» si ya se puede vender y pulsa «Guardar».
7. El formulario se cierra y el menú aparece en la lista. Todavía no sale en el TPV: le faltan los
   platos y las elecciones, que se añaden tocando el menú para abrir su constructor.
Entra: nombre, nombre de cocina, precio, forma de venta, tipo de IVA, orden y «A la venta»; las
categorías de IVA las lee de Impuestos.
Sale: el menú (avisa: menú nuevo).
Si falla: si falta el nombre al pulsar «Guardar», el campo lo dice («Rellena este campo.») y no se guarda nada. «Guardar» está en gris mientras el negocio no haya dicho todavía su
moneda, porque el precio se lee en ella (sin ella, «1500» yenes se guardaría como 150 000); hasta entonces, salir del precio
lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella. Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, «Guardar» se enciende. Junto al
campo: «El menú necesita un nombre.», «Un menú que se consume en el local
necesita su propio tipo de IVA: sin él no se puede facturar.», «Este importe no puede ser
negativo.» (para abaratar una opción, se le pone un suplemento negativo en el constructor), «Esto no es un importe. Escribe
una cifra, por ejemplo 12,50.» (también con el símbolo de otra moneda: «13,50 €» en un negocio de
Polonia) y el de las dos lecturas posibles de un importe («1.250»), que cita lo escrito. Un tipo de IVA que no existe en Impuestos: «Ese tipo de IVA no existe en Impuestos.». El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo. Sin
permiso de gestión no hay botón +.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el menú se creó. Si vuelves a
guardar no se duplicará.»; al volver a pulsar «Guardar», si el menú ya se había creado, se queda ese y no se crea otro con
el mismo nombre. Si antes se cambia algo y ya se había creado, no se crea nada más: «El menú Menú del día ya se creó, tal
como estaba antes de tus últimos cambios. Búscalo en Menús: si vuelves a guardar se creará otro.».
Implicados: TAX-F01

### COMBO-F03 Cambiar los datos de un menú, ponerlo o quitarlo de la venta
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Menús
Pasos:
1. En la fila del menú, pulsa «Editar datos».
2. Cambia lo que haga falta: nombre, precio, forma de venta, tipo de IVA, orden o «A la venta».
3. Pulsa «Guardar». La lista muestra el cambio al momento.
4. Un menú con «A la venta» desmarcada sigue en la lista, pero el TPV deja de ofrecerlo.
5. Por el asistente, «quita el menú del día de la venta» o «vuelve a ponerlo a la venta» sale en una tarjeta de un
   solo toque, como el interruptor: «Cambiar en Menús y combos» con el menú y cómo queda «A la venta», y se confirma
   con «Ejecutar», sin escribir nada.
   Cambiar el nombre, el precio, la forma de venta, el tipo de IVA o el orden, solo o junto a «A la venta», pide
   escribir CONFIRMAR, porque puede cambiar cómo se cobra.
Entra: los mismos campos que el alta; solo cambia lo que se envía (por el asistente o la API, lo que no
se nombra se queda como estaba).
Sale: el menú cambiado (avisa: menú cambiado). Lo ya cobrado no cambia: cada línea de venta lleva su
copia del menú. Una cuenta abierta cobra el importe con que se pidió, aunque el menú suba de precio o
se quite de la venta; la forma de venta y el tipo de IVA se leen al cobrar (COMBO-F08, F09).
Si falla: los mismos avisos que el alta. Pasar a «en el local» sin tipo de IVA se rechaza.
Implicados: SALE-F12, BASE-F98

### COMBO-F04 Retirar un menú
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Menús
Pasos:
1. En la fila del menú, pulsa «Retirar».
2. Confirma en «¿Retirar este menú?» («Menú del día» deja de estar a la venta, junto con sus platos y sus
   elecciones. Los tiques ya emitidos se siguen leyendo.).
3. El menú desaparece de la lista, con sus platos y sus elecciones, y el TPV deja de ofrecerlo. Quien
   lo tenga abierto en su constructor ve «Este menú ya no existe».
Entra: el menú elegido (por id o por nombre).
Sale: el menú, sus platos y sus elecciones borrados en una sola operación (avisa: menú retirado, con
su nombre). Los tiques emitidos llevan su copia y se siguen leyendo.
Si falla: el diálogo dice por qué y sigue abierto; un menú que ya no existe, «Ese menú no existe en
este negocio.». Una cuenta abierta que ya lo llevaba lo cobra como se pidió. Por el asistente, un nombre
que vale para varios menús o para ninguno no saca tarjeta, y si antes del «sí» otro menú encaja mejor con lo dicho no
se retira nada y sale la tarjeta nueva.
Implicados: SALE-F12, COMBO-F15

### COMBO-F05 Montar los platos de un menú
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Constructor del menú
Pasos:
1. Abre el menú (toca su fila) y baja a «Añadir un plato». El menú tiene su propia dirección: con **Copiar enlace**, en
   la barra, se manda a otra persona, que lo abre tal cual.
2. Escribe el «Nombre del plato» (Primeros, Segundos, Postre, Bebida), las «Elecciones mínimas» (1 o
   más hace el plato obligatorio; 0, opcional) y las «Elecciones máximas» (0 es sin límite). De partida
   salen 1 y 1.
3. Marca «Se puede elegir la misma opción más de una vez» solo si hace falta (dos cafés en el mismo
   menú).
4. Pulsa «Guardar»: el plato entra el último, que es el último que se pregunta.
5. Para cambiar el orden en que se preguntan los platos, arrastra el asa o usa «Subir» y «Bajar»: el orden
   nuevo se guarda entero de una vez. «Editar datos» abre el plato en el formulario, que la pantalla lleva a la vista con el cursor en el nombre, y conserva su sitio. «Retirar» lo quita con
   sus elecciones, tras confirmarlo.
6. Salir del constructor con un plato a medio escribir, o con uno abierto en «Editar datos» y cambiado, pregunta antes
   «¿Descartar los cambios?»: «Seguir editando» lo conserva y «Descartar cambios» sale sin él, y el menú, abierto otra
   vez, sale como está guardado, con «Añadir un plato» en blanco. Abrir otro menú encima no pregunta: lo escrito se
   queda para cuando se vuelva a este.
Entra: nombre, mínimo, máximo y repetición.
Sale: el plato (avisa: plato nuevo, cambiado, reordenado o retirado).
Si falla: junto al campo: «El plato necesita un nombre.», «El máximo (1) queda por debajo del
mínimo (2): nadie podría satisfacer nunca este plato.» y «Ese menú ya tiene un plato «Primeros».», cada uno
hasta que se corrige su campo.
Un mínimo o un máximo por encima de 50 se rechaza, igual que más de 20 platos en un menú («Un menú
admite como mucho 20 platos.»). Si el servidor rechaza, el formulario lo dice y no pierde lo escrito. Por el
asistente, al cambiar o retirar un plato dicho por su nombre, un nombre que vale para varios platos o para ninguno no
saca tarjeta, y si antes del «sí» otro plato u otro menú encaja mejor con lo dicho no se toca nada y sale la tarjeta
nueva. Al añadir un plato, un menú dicho por un nombre que vale para varios menús o para ninguno tampoco saca
tarjeta: el asistente pregunta cuál. Al añadir u ordenar platos de un menú dicho por su nombre, el «sí» vale solo para
el menú que enseñó la tarjeta. La tarjeta que cambia o retira un plato dice siempre de qué menú es, sacado del propio
plato, porque dos menús pueden tener cada uno un plato «Bebida»: «Retirar en Menús y combos: Bebida · Menú: Merienda».
Implicados: COMBO-F15

### COMBO-F06 Elegir los productos de cada plato y su suplemento
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Constructor del menú
Pasos:
1. En la tarjeta del plato, escribe en «Busca un producto…» y elige el producto del catálogo de
   Inventario (busca por nombre y por SKU).
2. Escribe el «Suplemento» (en España, «Suplemento (EUR)»), en la moneda del negocio, si sustituir cuesta más (o menos, con
   signo negativo: «-» o el botón «±» al final del campo, porque el teclado decimal de un móvil no tiene
   signo menos) que el precio cerrado; vacío es sin suplemento.
3. Pulsa «Añadir elección»: entra la última. Para varios de golpe, «Añadir varios»: marca las casillas
   y pulsa «Añadir 3 seleccionados» («Añadir 1 seleccionado» con uno; todos entran sin suplemento y en
   el orden en que se marcaron). Para
   una categoría entera, elígela en «Categoría»: la lista enseña sus productos y «Marcar todos los de
   «Postres» (6)» marca los que el plato aún no ofrece.
4. Para cambiar el producto o el suplemento de una elección, pulsa su lápiz: el formulario, que la pantalla lleva a la
   vista, dice «Editando «Flan». Conserva su posición en el plato.». Con el asa, subir o bajar se reordena;
   la papelera la quita, tras confirmarlo.
5. Salir del constructor con un producto elegido o un suplemento escrito sin añadir pregunta antes «¿Descartar los
   cambios?», como un plato a medio escribir, y el menú, abierto otra vez, sale sin ellos.
Entra: los productos de Inventario (los activos, que se venden por unidades; también los agotados hoy,
que se pueden poner en un menú aunque el TPV no los ofrezca hasta que vuelvan).
Sale: la elección (avisa: elección nueva, cambiada, reordenada o quitada). El suplemento se suma al
precio cerrado, nunca al precio del producto.
Si falla: «Elige antes un producto del catálogo.», «Este plato ya ofrece ese producto. Para que se
pueda elegir dos veces, activa «se puede elegir la misma opción más de una vez».», ««Flan» está
desactivado en Inventario: actívalo antes de ponerlo en un menú.», «Solo un producto que se vende y se
cobra por unidades puede ser una elección de menú; «Queso curado» se vende por kg.», «Un plato admite
como mucho 40 elecciones.» (el motivo del producto o del suplemento se quita en cuanto se cambia ese campo) y los
avisos de
importe («Esto no es un importe. Escribe una cifra, por ejemplo 1,50, o -0,50 para descontar.» y el de las dos
lecturas de «1.250»). «Añadir elección» (y «Guardar» al editar) está apagado mientras el negocio no haya dicho todavía
su moneda: el suplemento se lee en ella, y sin ella «1500» yenes se guardaría como 150 000; hasta entonces, salir
del suplemento lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥150» o «-0,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella. Si la moneda no
se puede leer, el constructor lo dice una vez, encima de los platos («No se ha podido leer la moneda del
negocio», con el motivo), y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, el botón se
enciende. «Añadir varios» sin nada marcado: «Marca al menos un producto.»; una búsqueda o una categoría
sin productos: «Ningún producto coincide.». Si el catálogo no carga, el buscador lo dice con
«Reintentar». Un producto que aún no existe se crea antes en Inventario: el buscador lo encuentra en
cuanto se guarda. Por el asistente, al cambiar o quitar una elección dicha por su producto, un nombre que vale para
varias elecciones o para ninguna no saca tarjeta, y si antes del «sí» otra elección u otro menú encaja mejor con lo
dicho no se toca nada y sale la tarjeta nueva. Al añadir u ordenar elecciones, o al cambiar el producto de una elección,
un menú, un plato o un producto que el negocio no tiene, o un nombre que vale para varios, tampoco saca tarjeta: el
asistente lo busca con otro nombre o pregunta cuál es.
Al añadir u ordenar elecciones, el «sí» vale solo para el menú, el plato y el producto que enseñó la tarjeta. La
tarjeta que añade u ordena las elecciones de un plato dice siempre de qué menú es, y la que cambia o quita una
elección, su plato y su menú, sacados del propio plato o de la propia elección: «Crear en Menús y combos: Bebida ·
Menú: Merienda · Productos: Mosto, Agua mineral».
Tras cada plato o elección que añade, cambia o quita, el asistente recibe si el menú sale ya en el TPV y, si no, qué le
falta: al terminar de montar un menú, lo cuenta como queda y no como estaba vacío.
Implicados: INVENTORY-F27

### COMBO-F07 Elegir un menú al vender
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender
Pasos:
1. En el TPV, en «Todos», los menús a la venta salen primero, cada uno con la etiqueta «Menú» y su
   precio cerrado. Toca uno: se abre una hoja con su nombre y todos sus platos a la vez.
2. Cada plato dice su regla: «Elige N» si pide justo N, «Elige de N a M» si pide un mínimo y deja llegar a
   un techo, «Elige al menos N» si pide un mínimo sin techo, «Hasta N» si solo tiene techo, «Opcional» si
   no; y sus elecciones disponibles, con el suplemento con su signo si no es cero («+2,00 €» en España). Al abrir no
   hay nada elegido.
3. Elige: en un plato de una sola elección, tocar otra la cambia; en uno con techo, al llegar a él el
   siguiente toque dice ««Café» está completo: quita una para elegir otra.»; una elección que se puede
   repetir lleva su contador y su «−».
4. Mientras falte algo, el botón dice qué («Elige 1 en «Segundos»») y tocarlo lleva la hoja hasta ese
   plato y lo señala; cuando cada plato obligatorio está completo, dice «Añadir · <total>» con el
   precio cerrado más los suplementos. Púlsalo: el menú entra en la cuenta como una línea, con sus
   platos debajo del nombre.
Entra: los menús a la venta que se pueden completar, con sus platos y sus elecciones disponibles.
Sale: la línea del menú con lo elegido, que Menús comprueba y pone precio al añadirla (COMBO-F08).
Si falla: un menú no sale en el TPV si no está a la venta, si no tiene ningún plato con elecciones o
si un plato obligatorio no tiene bastantes elecciones disponibles (agotadas aquí o en Inventario,
desactivadas o eliminadas en Inventario). Una elección agotada no sale en la hoja, y un plato opcional
sin elecciones disponibles tampoco. Si Menús rechaza la línea, la hoja dice por qué sin cerrarse
(COMBO-F08). Si no se pueden leer los menús, encima de la rejilla «No se han podido leer los menús.
Inténtalo de nuevo.» con «Reintentar», y los productos se venden igual. Con el perfil de empleado
también se ven y se venden.
Implicados: SALE-F12, SALE-F42, MODIFIER-F06

### COMBO-F08 Cobrar el menú: precio cerrado y suplementos
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender
Pasos:
1. Añade el menú con sus platos en el TPV (COMBO-F07): la línea entra con el precio cerrado más el
   suplemento de cada elección, también el de una repetida (dos cafés, dos suplementos); un suplemento
   negativo lo abarata.
2. Cobra como siempre: el tique pone el nombre del menú con su importe y, debajo, cada plato elegido.
3. En una cuenta abierta, el menú cobra el importe que tenía al pedirlo aunque después suba de precio,
   se agote un plato (el último flan servido), se quite de la venta o se retire: al cobrar, Menús solo
   vuelve a comprobar las raciones y cómo se factura (COMBO-F09). Si al menú se le ha quitado o cambiado una
   elección o un plato entero (a mano, con una foto o porque su producto se eliminó en Inventario), o un plato
   tiene otras reglas, la cuenta se cobra con el importe, los platos y el IVA que guardó al pedirlo. Pedir hoy lo que
   el menú ya no ofrece se rechaza, también en esa misma cuenta.
Entra: el menú (por id o por nombre) y las elecciones (por id, o por el nombre o el SKU del producto,
con el plato si hace falta), con cuántas de cada una y las opciones de Suplementos de cada una, ya valoradas por
Suplementos (SALE-F42), que suman su precio al importe; al cobrar una cuenta abierta, el importe pedido.
Sale: la línea del menú con su importe, su nombre de cocina y sus platos, en el orden de los platos y
de la elección, y cómo se factura (COMBO-F09). Menús no guarda nada; la venta es de Ventas.
Si falla: la línea no entra en la cuenta y la hoja (o el asistente, o la API) dice por qué: «Ese menú
no existe en este negocio.», «Ese menú ya no está a la venta.», «Elige algo del menú antes de
añadirlo.», «Al menú le falta elegir en «{plato}»: elige {min}.», «El plato «{plato}» admite como
mucho {max}.», «El plato «{plato}» no admite elegir dos veces lo mismo.», ««{producto}» no es una
elección de este menú.», ««{producto}» está agotado.», ««{producto}» ya no se puede vender: está
desactivado o eliminado en Inventario.», ««{producto}» ya no se vende por unidades en Inventario, así
que no se puede cobrar como elección de menú.» y «El importe del menú no puede quedar en negativo.».
Sin Menús activa, el TPV no ofrece menús y uno pedido por la API se rechaza.
Implicados: SALE-F12

### COMBO-F09 Repartir el IVA de un menú
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender
Pasos:
1. Cobra un menú «en el local»: el tique lo pone en UNA línea, con su importe y el tipo de IVA del menú,
   aunque una bebida de dentro tenga otro tipo en el catálogo (art. 91.Uno.2.2º LIVA: la bebida,
   también la alcohólica, es accesoria del servicio de restauración).
2. Cobra un menú «para llevar»: cada plato va a la categoría fiscal de su producto, salvo lo que en el
   local es servicio y para llevar es venta de bienes: la cerveza o el vino del restaurante (10 % en la
   mesa) van al 21 % (art. 90 LIVA). Si todos van a la misma categoría, sale en UNA línea con el importe
   y esa categoría.
3. Si los platos de un menú «para llevar» van a categorías distintas, el tique pone el nombre del menú
   como cabecera y UNA línea por plato elegido, cada una con su IVA y el importe repartido en proporción
   al precio de catálogo de cada producto (art. 79.Dos LIVA), con el céntimo sobrante al resto mayor (a
   igualdad, al plato que va antes); la suma es exactamente el importe. Ejemplo: 6,00 € sobre un
   bocadillo de 4,50 € (10 %) y una cerveza de 2,00 € (21 %): 4,15 € + 1,85 €. No hay línea del menú con
   dinero.
4. La cuenta que se enseña antes de cobrar reparte igual que el cobro.
Entra: forma de venta y tipo de IVA del menú y las elecciones; precio de catálogo y categoría fiscal de
cada producto, de Inventario; las opciones de Suplementos de cada plato, que entran en el reparto como dice SALE-F42.
Sale: el reparto, con la categoría fiscal de cada línea; Ventas calcula base y cuota con Impuestos.
En el TPV manda el ajuste del menú: una cuenta no se marca «para llevar». Por el asistente o la API se
puede pedir un menú «en el local» para llevar o a domicilio, y entonces se reparte como uno «para
llevar»; un menú «para llevar» sin tipo de IVA propio que se toma en el local va por plato a las
categorías de sus productos (las del local).
Si falla: «En el local» sin tipo de IVA no se puede guardar (COMBO-F02). Para llevar, un plato cuya
categoría no tiene equivalente activo en Impuestos: ««{producto}» se factura en {categoría}, que no
tiene equivalente para llevar en Impuestos, así que este menú no se puede vender para llevar.»; en un
menú «para llevar» ese plato no se ofrece y el constructor lo marca «Sin tipo de IVA para llevar».
«Para llevar» con un producto sin categoría fiscal: ««{producto}» no tiene categoría fiscal en
Inventario, así que este menú no se puede cobrar.» (y no se ofrece). Partido con todos los productos a
precio 0 en el catálogo: «Los productos de este menú no tienen precio de catálogo, así que no se puede
repartir su IVA.»; si todas las elecciones ofrecidas de un menú «para llevar» valen 0 y van a
categorías distintas, el menú no sale en el TPV.
Implicados: SALE-F12, TAX-F19

### COMBO-F10 Bajar el stock de cada plato al cobrar
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Cobra en el TPV una cuenta con menús (COMBO-F08). En Menús no se hace nada a mano.
2. En unos segundos, Inventario baja el stock de cada producto elegido: tantas raciones como menús y
   como veces se eligió (tres menús con dos cafés cada uno, seis cafés). El menú no tiene stock propio,
   y un producto de tipo servicio o sin control de stock no mueve nada.
3. Si se anula la venta, Inventario devuelve todo lo que salió.
4. Si se devuelve una parte (uno de tres menús), Inventario repone una ración de cada plato de ese menú.
Entra: los platos de la línea del menú tal como se cobraron: cada producto elegido, cuántas veces y si
es un servicio (COMBO-F08).
Sale: un movimiento «Venta» por plato en Inventario (INVENTORY-F22), y su reposición al anular
(INVENTORY-F23) o al devolver (INVENTORY-F24); nada de este módulo. Si el aviso de la venta llega dos
veces, el stock baja una sola.
Si falla: la venta ya está cobrada; si Inventario no puede bajar el stock en ese momento, lo reintenta
solo (INVENTORY-F21).
Implicados: INVENTORY-F22, INVENTORY-F23, INVENTORY-F24, SALE-F12

### COMBO-F11 Mandar el menú a cocina
Estado: hecho
Actor: empleado, responsable
Pantalla: ninguna (la comanda la pinta Cocina)
Pasos:
1. En el TPV, añade un menú a la cuenta de la mesa eligiendo sus platos (COMBO-F07) y pulsa «Enviar
   comanda».
2. Cocina recibe la comanda: cada plato elegido en la estación de su producto (o en la
   que recibe cualquiera de sus categorías), bajo la cabecera del menú con su nombre de cocina (o su nombre, si no tiene), con la
   cantidad por los menús pedidos y la nota del menú en cada plato (KITCHEN-F06).
3. En el papel de cada estación sale la misma cabecera del menú con sus platos debajo.
Entra: la línea del menú de la cuenta abierta, con lo que dio Menús al pedirla (COMBO-F08): su nombre
de cocina y cada plato con su producto, su categoría, cuántas veces se eligió y sus opciones de Suplementos, que
Cocina pone debajo del plato (SALE-F42).
Sale: nada de este módulo; la comanda es de Cocina (avisa: comanda enviada).
Si falla: un menú al que le falta un plato obligatorio no entra en la cuenta (Menús lo rechaza al
pedirlo), así que nunca llega a cocina a medias. Un plato que es un servicio no se cocina.
Implicados: KITCHEN-F06, KITCHEN-F08, SALE-F12, SALE-F20

### COMBO-F12 Marcar una elección como agotada
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Constructor del menú
Pasos:
1. En la fila de la elección, pulsa «Agotado» (o di «hoy no hay flan en el menú del día»).
2. La fila se marca «Agotado» y el TPV deja de ofrecerla; el resto del menú se sigue vendiendo.
3. Cuando vuelva a haber, pulsa «Disponible».
4. Si el producto se marca agotado en Inventario, todas sus elecciones, en todos los
   menús, salen «Agotado en Inventario» y el TPV deja de ofrecerlas al momento, sin tocar el menú;
   vuelven solas cuando Inventario lo pone otra vez a la venta.
Entra: la elección, o el producto agotado en Inventario.
Sale: la elección cambiada (avisa: elección cambiada).
Si falla: si al agotarla un plato obligatorio se queda sin bastantes elecciones, el menú deja de salir
en el TPV y el aviso del constructor lo dice. Una cuenta abierta con un plato ya pedido se cobra igual.
Implicados: COMBO-F07, INVENTORY-F29

### COMBO-F13 Cuando un producto deja el catálogo
Estado: hecho
Actor: sistema, propietario, administrador, responsable, asistente
Pantalla: Constructor del menú
Pasos:
1. Alguien desactiva un producto en Inventario: sus elecciones siguen en los menús, marcadas
   «Desactivado en Inventario», y el TPV no las ofrece hasta que se reactive.
2. Alguien elimina un producto en Inventario: en unos segundos sus elecciones salen solas de todos los
   menús que lo ofrecían, y el constructor abierto lo enseña al momento. Mientras tanto salen marcadas
   «Ya no está en el catálogo» y el TPV no las ofrece ni entran en una cuenta (desde sus pantallas un producto
   eliminado no vuelve; si el personal de ERPlora lo recupera desde una copia aparte, sus elecciones vuelven
   con él). Una cuenta abierta que ya lo llevaba se cobra como se pidió.
3. Mira el aviso de arriba del constructor: si un plato obligatorio se ha quedado sin bastantes
   elecciones, dice por qué el menú ya no sale en el TPV; añade otra elección a ese plato.
Entra: el producto desactivado o eliminado en Inventario.
Sale: las elecciones del producto eliminado, fuera de todos los menús (avisa: elección quitada, con el
motivo «producto eliminado»). Si el aviso de Inventario llega dos veces, la segunda no cambia nada; lo
que se elimina en un negocio no toca los menús de otro.
Si falla: si un plato obligatorio se queda sin bastantes elecciones que ofrecer, el menú deja de salir
en el TPV y el aviso del constructor dice por qué. Si quitar las elecciones falla, Menús lo reintenta
solo; mientras, siguen marcadas y nadie las vende.
Implicados: INVENTORY-F04, INVENTORY-F34, COMBO-F06, COMBO-F15

### COMBO-F14 La foto del menú
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Menús
Pasos:
1. En «Editar datos» del menú, en «Foto», pulsa «Elegir de la librería» (se abre la librería de
   imágenes con el nombre del menú ya buscado) o «Subir foto» (un JPG, PNG o WebP
   de hasta 2 MB).
2. Pulsa «Guardar»: el menú queda con su foto. «Quitar foto» lo deja con sus iniciales.
3. Por el asistente: «ponle foto al menú del día». El asistente propone hasta cinco imágenes de la
   librería solo por su título, sin su código interno, y pregunta cuál; nunca pone una por su cuenta.
Entra: el menú y la imagen elegida o la foto subida.
Sale: el menú con su foto (avisa: menú cambiado); el TPV la enseña en su baldosa sin recargar
(INVENTORY-F32), y la lista de menús, en su fila. La foto propia se guarda en la carpeta del negocio,
la ve cualquiera, porque la carta de una mesa la enseña al cliente que escanea su QR (ONLINE_ORDER-F03), y cuenta en
el espacio de su plan; subir otra, elegir una de la
librería, «Quitar foto» o retirar el menú (COMBO-F04) la borra.
Si falla: junto a «Foto», al elegirla, y no se sube nada: «La
foto pesa más de 2 MB. Elige una más ligera.» y «Ese archivo no es una foto. Sube una imagen JPG, PNG o
WebP.». Si el menú se guardó y la foto no, la ventana lo dice («El menú se ha guardado, pero la foto no:», seguido del motivo) con «Reintentar», y el menú se queda con la foto que tenía;
el motivo es «Esa imagen ya no está en la librería. Elige otra.», «No queda espacio para ese archivo: tu
plan incluye 1 GB.» (con el espacio de tu plan) o «No se pudo guardar la foto. Inténtalo de nuevo.». La ventana sigue
abierta sobre el menú ya guardado y «Guardar» se puede pulsar: «Reintentar» o «Guardar» guardan lo que se haya cambiado
después en ese mismo menú (uno nuevo no se crea dos veces) y vuelven a mandar la foto, y la ventana se cierra cuando
todo queda guardado. Elegir otra foto quita el aviso de la anterior. Un menú sin foto, o cuya
foto no carga, enseña sus iniciales en su baldosa del TPV y el icono de Menús en su fila de la lista.
Implicados: COMBO-F03, COMBO-F04, COMBO-F07, INVENTORY-F30, INVENTORY-F31, INVENTORY-F32

### COMBO-F15 Recuperar los menús, sus platos y sus elecciones desde una copia aparte
Estado: hecho
Actor: el personal de ERPlora que administra la plataforma, cuando un negocio lo pide (BASE-F114)
Pantalla: ninguna de Menús: en el admin de Hubs, Copias aparte › «Recuperar en el negocio…», con **Menús, Platos de
menú, Elecciones de menú de productos** marcado (lo está, como todo lo que se puede traer)
Pasos:
1. El personal recupera desde una copia aparte con **Menús, Platos de menú, Elecciones de menú de productos** marcado.
   Menús va siempre después de Inventario, se pida en el orden que se pida: un producto eliminado que vuelve ya está vivo
   cuando se le devuelven sus elecciones.
2. Primero, cada menú que la copia tiene y el negocio ya no (lo retiró con sus platos y sus elecciones, COMBO-F04)
   vuelve como uno nuevo, creado como lo crea la pantalla de Menús (COMBO-F02): con su nombre, su nombre de cocina, su
   precio cerrado, cómo se vende (en el local o para llevar), su categoría fiscal, su orden y a la venta o no, como
   estaba, y con la imagen de la librería que tenía (COMBO-F14). Su foto propia no vuelve: se borró al retirarlo, y la
   copia es de la base de datos, no de los ficheros. Vuelve sin publicar en internet, como nace un menú nuevo
   (COMBO-F16): enseñarlo otra vez a los clientes lo decide el negocio.
3. Después, cada plato que la copia tiene y su menú ya no (el menú acaba de volver, o el negocio retiró el plato,
   COMBO-F05) se vuelve a añadir a su menú como lo añade el constructor: con su nombre, sus elecciones mínimas y máximas
   y si se puede repetir la misma, al final del menú y en el orden que tenía en la copia.
4. Al final, cada elección que en la copia ofrecía un producto vivo en ella y que el negocio ya no tiene se vuelve a
   añadir a su plato, el mismo o el que acaba de volver por él, como la añade el constructor del menú (COMBO-F06): con
   su suplemento y, si en la copia estaba agotada, agotada (COMBO-F12). Entra al final del plato, en el orden que tenía
   en la copia. Un producto que el negocio ya no tenía en absoluto vuelve como uno nuevo, con otro identificador
   (INVENTORY-F01): sus elecciones se añaden a ese, el que la recuperación hizo con su SKU.
5. Recuperaciones lo cuenta aparte: «Menús: se creó 1; Platos de menú: se crearon 2; Elecciones de menú de productos:
   se crearon 3».
Entra: la copia aparte y lo que el negocio tiene hoy.
Sale: un menú por cada uno que faltaba, con su aviso de menú nuevo (`combo.combo.created`, y el de menú cambiado,
`combo.combo.updated`, si vuelve con su imagen), un plato por cada uno que faltaba, con su aviso de plato nuevo
(`combo.group.created`), y una elección por cada una que faltaba, con su aviso de elección nueva (`combo.option.created`),
todos hechos por la recuperación, así que no arranca ninguna automatización (FLOW-F21); nada más. El menú y el plato que
vuelven recuerdan por cuál de la copia se hicieron. El constructor del menú y el catálogo de menús del TPV abiertos ven al
momento lo que vuelve, y el TPV vuelve a ofrecer el menú en cuanto tiene algo que ofrecer (COMBO-F07).
Si falla: lo que el negocio aún tiene se queda como está: un menú o un plato que conserva, aunque lo renombrara, y una
elección que aún tiene, aunque después le cambiara el producto. No se repite un menú que el negocio volvió a crear a mano
con su nombre (sin distinguir mayúsculas ni espacios; dos menús se pueden llamar igual, así que cada uno hecho a mano vale
por uno de la copia), ni un plato con su nombre en su menú (sin distinguir mayúsculas), ni una elección cuyo producto el
negocio ya volvió a ofrecer en ese plato: se quedan los suyos, tal como los dejó. Lo que vuelve se reconoce después
aunque se renombre, así que pedirlo otra vez no añade nada dos veces. Lo que en la copia colgaba de un menú o de un plato
que el negocio volvió a crear a mano no se le añade, y Recuperaciones dice por qué, por su identificador en la copia
(«not_found: Ese menú no existe en este negocio.», «not_found: Ese plato no existe en este menú.»). Una elección que el
negocio quitó a mano después de la copia también vuelve, como todo lo que el negocio ya no tiene (BASE-F114). Lo que la
pantalla de Menús o el constructor no aceptan hoy no vuelve y Recuperaciones dice por qué: un menú cuya categoría fiscal
ya no está activa en Impuestos («invalid_field: …»; sus platos y sus elecciones, «not_found: …»), un menú que ya tiene 20
platos (`combo.too_many_groups`), un producto que sigue eliminado o que el negocio ya no tiene (no se recuperó Productos,
o el negocio ya hizo otro a mano con su SKU, que se queda con las elecciones que él le dio) («invalid_field: …»),
desactivado o que ya no se vende por unidades (`combo.product_inactive`, `combo.product_not_by_unit`) o un plato lleno
(`combo.too_many_options`). El producto que hizo una recuperación se reconoce por su SKU la hiciera esta u otra anterior:
pedida otra vez desde una copia anterior, le vuelve a ofrecer en sus platos las elecciones que el negocio le quitó
después, como todo lo que ya no tiene.
Implicados: BASE-F114, INVENTORY-F01, INVENTORY-F34, COMBO-F02, COMBO-F04, COMBO-F05, COMBO-F06, COMBO-F12, COMBO-F13, COMBO-F14, COMBO-F16

### COMBO-F16 Publicar un menú en internet
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Constructor del menú
Pasos:
1. Abre el menú (toca su fila en Menús).
2. Activa «Publicar en internet». Se guarda al momento, sin pulsar «Guardar».
3. Debajo del interruptor sale la dirección de la página de los menús del negocio; tócala para ver en otra pestaña lo
   que ve el cliente. Es la misma para todos los menús: cada menú publicado sale en ella.
4. Para dejar de enseñarlo, desactiva el interruptor: deja de salir en la página en cuanto se vuelve a abrir. Sin
   ningún menú publicado, la dirección responde como una página que no existe.
5. Por el asistente, «publica el menú del día en la web» o «que el menú infantil deje de salir en internet» sale en una
   tarjeta de un solo toque, como el interruptor: «Publicar» o «Despublicar» en Menús y combos, con el menú, y se
   confirma con «Ejecutar», sin escribir nada.
Entra: el menú (por id o por nombre); publicarlo o quitarlo de la página son dos acciones.
Sale: el menú cambiado (avisa: menú cambiado). Un menú nuevo nace sin publicar.
Si falla: el interruptor vuelve a como estaba y el motivo sale debajo («Ese menú no existe en este negocio.» si otro lo
retiró). Un menú publicado que el TPV no ofrece (no está a la venta, o el aviso «Todavía no sale en el TPV» dice qué le
falta) tampoco sale en la página, y debajo del interruptor se lee «No se ve en la página mientras no salga en el
TPV.». Sin permiso de gestión, el interruptor se ve pero no se puede mover, y por el asistente no se ofrece. Por el
asistente, un nombre que vale para varios menús o para ninguno no saca tarjeta.
Implicados: COMBO-F03, COMBO-F04, COMBO-F17, COMBO-F18

### COMBO-F17 Ver los menús publicados desde el móvil, sin sesión
Estado: hecho
Actor: cliente (sin sesión)
Pantalla: Página de los menús (`/p/<negocio>/menu`, en la dirección del negocio)
Pasos:
1. El cliente abre la dirección de los menús del negocio desde un enlace, sin iniciar sesión.
2. Arriba, «Nuestros menús». Si el negocio tiene publicada su página web, la página lleva el aspecto de la web: su
   diseño, su paleta y su fondo (claro u oscuro como la web; en «Automático», como el móvil) y sus letras, con la barra
   y el pie de la web de borde a borde y con el carácter de su diseño (en Llamativa, oscuros y en mayúsculas; en
   Minimalista, el nombre en mayúsculas espaciadas y el pie sin banda). La barra lleva el logo y el nombre del negocio,
   que llevan a la web, sus enlaces («Nuestros menús», marcado, «Reservar» si el negocio reserva por internet, «Chat»
   si la web lo lleva, que abre la página del chat, y las secciones de la web, que llevan a cada una) y «Entrar»; en un
   móvil o en una tableta en vertical, los enlaces se pliegan tras «Menú». El pie lleva el nombre, su línea, «Nuestros
   menús», «Chat» si la web lo lleva, las secciones, «Entrar» y el crédito. Sin
   web publicada, encabezan la página el logo y el nombre del negocio.
3. Con más de un menú publicado, debajo hay una pestaña por menú, con su nombre y en el orden de la lista de menús, y se
   ve solo el elegido: al abrir, el primero. La dirección recuerda el menú abierto: al recargarla, al compartirla o
   desde un QR hecho con ella se abre ese mismo menú, y una que nombra un menú que ya no está publicado
   abre el primero. Con un solo menú publicado no hay pestañas. Si las pestañas no caben a lo ancho (en un móvil, con
   varios menús), la fila empieza en la primera y se desliza de lado entera, y la del menú abierto se ve al abrir.
4. Del menú que se ve: su foto, su nombre y su precio cerrado en la moneda del negocio («13,90 €»); y cada plato
   («Primeros», «Segundos»…) con lo que hoy se puede elegir, cada elección con su suplemento con su signo si lo tiene
   («+2,00 €») y sus alérgenos («Alérgenos: Gluten, Leche»). Los precios son los que se cobran: con su IVA si el negocio
   vende con los precios sin IVA (Ventas › Ajustes, «Precios con IVA incluido» apagado). El de un menú «para llevar» con
   platos a tipos distintos es el que cobra el TPV con la primera elección de cada plato: un «Pack bocadillo»
   de 6,00 € sale a 6,81 € con el bocadillo y la cerveza; con otra elección, el importe exacto lo dice la cuenta.
5. La página lee los menús al abrirse: un plato que se agota, un precio que cambia o un menú que se quita de la venta
   se ve al volver a abrirla, sin publicar nada otra vez; igual el aspecto de la web, que es el de su última
   publicación.
6. Los textos de la página salen en el idioma del cliente (español o inglés); los nombres de los menús, de los platos y
   de los productos, como los escribió el negocio.
Entra: los menús publicados, tal como el TPV los ofrece (COMBO-F07): a la venta, que se pueden completar y con sus
elecciones disponibles; el nombre y el logo del negocio; y, con la web publicada, su aspecto (WEBSITE-F02, WEBSITE-F07).
Sale: nada; solo lee.
Si falla: sin ningún menú publicado, o con Menús y combos apagada, la dirección responde como una página que no
existe («Esta página no existe»). Con menús publicados pero ninguno a la venta ahora: «Ahora mismo no hay ningún menú
a la venta.». Si no se pueden leer los menús: «No se han podido cargar los menús.», con el motivo y «Reintentar». Lo
que es del equipo no sale nunca: el nombre de cocina, el tipo de IVA, cómo se factura, las elecciones agotadas o que
ya no se venden y los menús sin publicar. La dirección de otro negocio no enseña nada de este.
Implicados: COMBO-F07, COMBO-F12, COMBO-F14, COMBO-F16, WEBSITE-F02, WEBSITE-F07, WEBSITE-F10

### COMBO-F18 Compartir la página de los menús: su enlace y su código QR
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Constructor del menú
Pasos:
1. Abre un menú publicado: debajo del interruptor «Publicar en internet» sale la dirección de la página de
   los menús y, a su lado, el botón del código QR, «Compartir y QR».
2. Tócalo: se abre la ventana de la tarjeta de un QR, la de todos los QR del Hub, con la tarjeta de la página
   de los menús: «Escanea para ver nuestros menús», su QR y «Menús».
3. Al pie, **Descargar PDF** baja la tarjeta («QR de la página de los menús.pdf»), **Imprimir en A4** la imprime en la
   impresora del aparato e **Imprimir en la impresora de tiques** la saca por la impresora de tiques del negocio, para
   ponerla en la puerta o en las mesas. **Copiar enlace** copia la dirección («Enlace copiado»), y **PNG** (para imprimir)
   o **SVG** (para que no pierda calidad a cualquier tamaño) bajan la imagen del QR.
4. Cierra la ventana con la X o tocando fuera.
Entra: nada; la dirección es la misma para todos los menús del negocio.
Sale: la tarjeta impresa o en PDF, el enlace copiado o el archivo del QR, «qr-menus-<negocio>.png» o «.svg» («menu-qr-…»
en inglés), en las descargas del navegador o, en la app instalada, en sus Descargas, que dice dónde lo ha guardado.
Si falla: si el navegador no deja copiar, «No se pudo copiar el enlace.»; si el QR no llega, «No se ha podido descargar el
QR.»; lo que falla al imprimir o al bajar el PDF lo dice la ventana con su motivo. Un menú sin publicar no tiene «Compartir y QR». El QR abre la página de los menús, que
enseña solo lo publicado y a la venta. El asistente no da el archivo del QR, como no lo da el de Página web:
dice la dirección de la página cuando publica un menú y el QR se descarga desde la pantalla.
Implicados: COMBO-F16, COMBO-F17, BASE-F141

### COMBO-F19 Marcar una elección como siempre en el menú
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Constructor del menú
Pasos:
1. En la fila de la elección que no cambia de un día a otro (el filete de ternera, la ensalada), pulsa la chincheta
   «Siempre en el menú», entre «Agotado» y el lápiz (o di «el filete de ternera está siempre en el menú del día»).
2. La fila se marca «Siempre en el menú» y la chincheta se rellena en azul; la marca se conserva al recargar y se ve al
   momento en los demás dispositivos.
3. Para quitarla, vuelve a pulsar la chincheta (o di «el filete ya no está siempre en el menú del día»).
Entra: la elección.
Sale: la elección cambiada (avisa: elección cambiada).
Si falla: el rechazo sale dentro de su plato, como el de cualquier elección; si se ha quitado mientras tanto, desde
otro dispositivo, la fila desaparece. La marca no cambia lo que ofrece el TPV ni la página de los menús: una elección
«Siempre en el menú» se agota y se quita como cualquier otra. Viaja al exportar el negocio y vuelve al cargarlo; al
recuperar una elección desde una copia aparte no vuelve: se pone otra vez con su chincheta. Sin permiso de gestión
se ve la marca, pero no la chincheta, y el asistente no lo ofrece. Por el asistente, una elección dicha por su producto
que vale para varias o para ninguna no saca tarjeta, como al cambiarla.
Implicados: COMBO-F06, COMBO-F12, COMBO-F15, COMBO-F20

### COMBO-F20 Cambiar los platos del menú del día con una foto
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Asistente
Pasos:
1. En el asistente, adjunta la foto de la pizarra o de la hoja con el menú de hoy (BASE-F94) y pide «cambia los platos
   del menú del día por los de esta foto».
2. El asistente lee en la foto los productos de cada plato (Primeros, Segundos, Postre…) y saca una sola tarjeta: por
   cada plato que sale en la foto, lo que entra, lo que sale y lo que se queda, y el precio nuevo si la foto trae otro.
   Se quedan las elecciones marcadas «Siempre en el menú» (COMBO-F19), aunque no salgan en la foto, y las que salen en
   ella y el plato ya ofrecía. Un producto de la foto se busca en Inventario sin distinguir mayúsculas ni tildes; uno que
   no está entra igual, y la tarjeta lo dice: «Entra: Pisto (nuevo en Inventario)».
3. Revisa la tarjeta, escribe CONFIRMAR (quita elecciones y puede cambiar el precio, como al quitar una elección o
   cambiar el precio a mano) y pulsa «Ejecutar»: el menú queda así de una vez y el constructor lo enseña al momento en
   todos los dispositivos; si está publicado, su página lo enseña al recargarla (COMBO-F17).
Entra: el menú, los platos que salen en la foto con los productos de cada uno y, si la foto lo trae, el precio
cerrado.
Sale: el menú cambiado (avisa: elección nueva y elección quitada por cada una; menú cambiado si cambia el precio). Las
elecciones nuevas entran las últimas de su plato, en el orden de la foto y sin suplemento; las que se quedan conservan
su sitio, su suplemento y si están agotadas. Un plato que no estaba en Inventario se da de alta allí con el nombre de la
foto, una sola vez aunque salga en dos platos, igual que al darlo de alta a mano (INVENTORY-F01; avisa: producto nuevo):
sin precio propio, porque se cobra dentro del menú, al precio cerrado; con el tipo de IVA del menú; y sin salir en la
página web, donde saldría a 0,00 €. Si también se vende suelto, se le pone el precio en Inventario.
Si falla: no cambia nada y el asistente lo dice: un producto de la foto que no está en Inventario y se parece a uno que
sí está («Estos platos no están en Inventario: Chuleta de lomo. Dalos de alta antes o di cómo se llaman allí. Nombres
parecidos allí: Cinta de lomo.»), porque la letra de la pizarra se pudo leer mal: no se da de alta; el asistente saca
la tarjeta con el parecido, y la persona lo ve antes de confirmar, o le pregunta; si es otro plato, lo da de alta en
Inventario como cuando el menú se monta por texto (COMBO-F06) y vuelve a sacar la tarjeta. Quien no puede dar de alta
productos, o un menú para llevar sin tipo de IVA propio, no da de alta ninguno: el asistente dice todos los que faltan y
pregunta cómo se llaman allí u ofrece darlos de alta antes; un nombre que vale para varios productos, que pregunta
cuál; un plato que el menú no tiene (Postres), que pregunta si se crea antes (COMBO-F05); y un plato que pasaría de 40
elecciones. Con varios menús, si la frase no dice cuál, pregunta cuál. Un plato que no se lee bien se pregunta, no se
inventa. Una foto que no se lee o sin ningún plato reconocible: lo dice y no saca tarjeta. Los platos que no salen en la foto
no cambian. Un producto desactivado o que no se vende por unidades se rechaza como al añadirlo a mano (COMBO-F06).
Implicados: COMBO-F05, COMBO-F06, COMBO-F17, COMBO-F19, INVENTORY-F01, BASE-F94, BASE-F97

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien
habla) y la API, con las mismas reglas y permisos. Un menú se nombra por su id o por su nombre; un plato
por su id o por su nombre dentro del menú; un producto por su id, su SKU o su nombre. Si un nombre vale
para varios, se dice cuáles y se pide que elija (`combo.combo_ambiguous`, `combo.group_ambiguous`,
`combo.option_ambiguous`, `inventory.product_ambiguous`). Antes de una acción, el asistente pide confirmar con su
tarjeta (BASE-F97), que nombra cada registro como lo nombran las pantallas, nunca por su identificador: el menú por su
nombre («Menú: Menú del día»), el plato por su nombre («Plato: Primeros»), la elección por el nombre de su producto
(«Elección: Lentejas»), el producto por su nombre («Producto nuevo: Sopa») y, al ordenar platos o elecciones o al
añadir varios productos, cada uno por su nombre y en el orden enviado («Platos: Segundos, Primeros»). Lo que quien
pregunta no puede ver, o lo que ya no existe, no sale; lo que se dijo con palabras y no se puede leer sale tal como se
dijo. Un menú dicho por su nombre al cambiarlo, ponerlo o quitarlo de la venta, retirarlo, ponerle foto
u ordenar sus platos se busca como lo buscará la acción (el mismo nombre antes que uno que lo contenga), y la tarjeta
enseña el menú que se va a tocar, con su nombre entero («Menú: Menú vegano» cuando se dijo «vegano»). Si lo dicho vale
para varios menús o para ninguno, no sale ninguna tarjeta: el asistente oye «Hay varios menús que se llaman
«vegano»: Menú vegano, Menú vegano sin gluten. Di cuál.» y pregunta cuál, o «Ese menú no existe en este negocio.». El
«sí» vale solo para el menú que enseñó la tarjeta: si antes de confirmar alguien crea uno que encaja mejor con lo dicho
(«Menú» cuando la tarjeta decía «Menú vegano»), no se toca nada y sale la tarjeta nueva. Un plato o una elección
dichos por su nombre al cambiarlos o retirarlos se buscan igual, dentro de su menú: si lo dicho vale para varios o para
ninguno, o su menú para varios, no sale ninguna tarjeta y el asistente pregunta cuál; la tarjeta enseña el menú al que
pertenecen con su nombre entero, y el «sí» vale solo para el plato o la elección que encontró: si antes de confirmar
alguien añade uno que encaja mejor con lo dicho («Postres» cuando se encontró «Postres caseros») o un menú que encaja
mejor, no se toca nada y sale la tarjeta nueva (hub#1231). La tarjeta enseña el plato y la elección que encontró
(«Plato: Postres caseros» cuando se dijo «postres», «Elección: Flan de la casa» cuando se dijo «flan»). Al añadir un
plato, al añadir u ordenar elecciones, al cambiar el producto de una elección y al cambiar los platos de una foto, la
tarjeta enseña también el menú, el plato y el producto de Inventario que encontró («Producto nuevo: Natillas caseras»
cuando se dijo «natillas»), y el «sí» vale solo para ellos: si antes de confirmar alguien crea uno que encaja mejor con
lo dicho, no se toca nada y sale la tarjeta nueva; si lo dicho vale para varios o para ninguno, no sale tarjeta y el
asistente pregunta cuál (hub#2213, hub#3364). Quien puede gestionar los menús sin poder verlos recibe igual la tarjeta
con lo que encontró; quien solo puede verlos no recibe la tarjeta de una acción que no es suya ni oye ningún nombre. Si el menú, el plato o la elección llegan por su identificador
junto a un nombre que la acción no usa (el de otro menú, otro plato u otro producto), la tarjeta no lee ni enseña ese
nombre: dice el registro del identificador, igual que cuando llega solo (hub#1250). Lo mismo con el identificador de
otro menú o de otro plato que llegue junto al del plato o la elección, o junto al del plato en que se añade, se ordena
o se busca una elección: la acción no lo usa y la tarjeta no lo enseña (hub#1278).

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los menús, con búsqueda, filtros y orden, en páginas de hasta 100 (en vivo) | ver | F01 | `combo.combo.list` |
| Un menú con sus platos y sus elecciones, si sale en el TPV y por qué no, y la dirección de la página de los menús (en vivo) | ver | F05, F06, F12, F13, F16, F19 | `combo.combo.get` |
| Una elección de un menú, por su id o por su producto dentro del menú, con la misma búsqueda con que se cobra: lo que lee la tarjeta del asistente para nombrar un plato por su id, con su plato y su menú, y Ventas para nombrar el plato de una línea de menú y tomar sus modificadores (SALE-F12, SALE-F20, BASE-F97) | ver | F06, F08, F19 | `combo.option.get` |
| Un plato de un menú con sus elecciones, por su id: lo que lee la tarjeta del asistente para nombrarlo con su menú (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver | F05, F06 | `combo.group.get` |
| El menú, el plato, la elección o el producto de Inventario que una acción toma por lo dicho, buscado como lo buscará la acción: lo que lee la tarjeta del asistente para nombrarlo y lo que la acción comprueba antes de ella; si lo dicho vale para varios o para ninguno, no sale tarjeta (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | gestionar | F05, F06, F19, F20 | `combo.combo.find`, `combo.group.find`, `combo.option.course`, `combo.option.find`, `combo.option.product`, `combo.option.new_product` |
| Lo que nombran varias elecciones nuevas a la vez: el plato y cada producto, antes de la tarjeta que las añade (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | gestionar | F06 | `combo.option.bulk_check` |
| Lo mismo con los platos de una foto: cada plato del menú y cada producto, antes de la tarjeta que los cambia (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | gestionar | F20 | `combo.combo.renew_check` |
| El catálogo de menús del TPV: los que se pueden vender, con sus platos y sus elecciones disponibles (en vivo) | ver | F07 | `combo.combo.for_sale` |
| Los menús que ofrece el TPV, al precio que paga un cliente: lo que lee la carta de Pedidos online; no es herramienta del asistente ni tiene ruta en la API | ver | F07, F17 | `combo.combo.for_customer` |
| La línea de un menú con lo elegido: importe, componentes y reparto fiscal | ver | F08, F09, F10, F11 | `combo.combo.resolve` |
| Hasta cinco imágenes de la librería para la foto de un menú, por su nombre; no pone ninguna | ver | F14 | `combo.combo.suggest_image` |
| La página de los menús: el nombre y el logo del negocio y los menús publicados que el TPV ofrece, con sus platos y sus elecciones disponibles; sin ningún menú publicado, 404 como una página que no existe. No es herramienta del asistente ni tiene ruta en la API: la pide la página, por la puerta pública | cualquiera, sin sesión | F17 | `combo.public.menu` |
| El código QR de la página de los menús, en PNG o SVG (`format`), como el archivo que se descarga; no es herramienta del asistente | ver | F18 | `combo.qr.get` |
| La tarjeta del QR de la página de los menús, de la que la ventana de la tarjeta de un QR hace su página, su PDF y lo que saca por la impresora de tiques; no es herramienta del asistente ni tiene ruta propia | ver | F18 | `combo.qr.cards` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea un menú | gestionar | F02 | `combo.combo.create` |
| Cambia un menú (solo lo enviado) | gestionar | F03 | `combo.combo.update` |
| Pone un menú a la venta o lo quita del TPV, sin cambiar nada más | gestionar | F03 | `combo.combo.set_active` |
| Publica un menú en la página de los menús, sin cambiar nada más | gestionar | F16 | `combo.combo.publish` |
| Quita un menú de la página de los menús, sin cambiar nada más | gestionar | F16 | `combo.combo.unpublish` |
| Retira un menú con sus platos y elecciones | gestionar | F04 | `combo.combo.delete` |
| Añade un plato (al final) | gestionar | F05 | `combo.group.create` |
| Cambia un plato (solo lo enviado) | gestionar | F05 | `combo.group.update` |
| Retira un plato con sus elecciones | gestionar | F05 | `combo.group.delete` |
| Ordena los platos de un menú, todos a la vez | gestionar | F05 | `combo.group.reorder` |
| Añade una elección (al final) | gestionar | F06, F13, F15 | `combo.option.create` |
| Añade varias elecciones de golpe | gestionar | F06 | `combo.option.bulk_create` |
| Cambia una elección: producto, suplemento, disponible o siempre en el menú (solo lo enviado) | gestionar | F06, F12, F19 | `combo.option.update` |
| Quita una elección | gestionar | F06 | `combo.option.delete` |
| Cambia los platos de un menú por los de una foto: quita las elecciones no marcadas que no salen y añade las nuevas, dando de alta en Inventario las que no están | gestionar | F20 | `combo.combo.renew` |
| Ordena las elecciones de un plato, todas a la vez | gestionar | F06 | `combo.option.reorder` |
| Quita las elecciones de un producto eliminado | solo la plataforma | F13 | `combo.option.drop_product` |
| Pone o quita la foto de un menú, de la librería | gestionar | F14 | `combo.combo.set_image` |
| Sube la foto propia de un menú | gestionar | F14 | `combo.combo.upload_image` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Menú nuevo | Crear un menú (o al recuperarlo desde una copia aparte) | `id`, `name` | `combo.combo.created` |
| Menú cambiado | Guardar con algún cambio, también publicarlo o dejar de publicarlo | `id`, `name` | `combo.combo.updated` |
| Menú retirado | Retirar | `id`, `name` | `combo.combo.deleted` |
| Plato nuevo, cambiado o retirado | Crear (o recuperarlo desde una copia aparte), guardar con cambios o retirar un plato | `id`, `combo_id` | `combo.group.created`, `.updated`, `.deleted` |
| Platos reordenados | Cambiar el orden | `combo_id` | `combo.group.reordered` |
| Elección nueva, cambiada o quitada | Añadir (una o varias, o al recuperarla desde una copia aparte), guardar con cambios, agotar, marcarla siempre en el menú, quitar o cambiar los platos con una foto; quitar por producto eliminado lleva `reason: "product_deleted"` | `id`, `group_id`, `combo_id`, `product_id` | `combo.option.created`, `.updated`, `.deleted` |
| Elecciones reordenadas | Cambiar el orden | `group_id`, `combo_id` | `combo.option.reordered` |

### A qué reacciona

| Aviso de | Qué hace Menús | Flujos | Servicio que escucha |
|---|---|---|---|
| Inventario: producto eliminado | Quita sus elecciones de todos los menús, en unos segundos (el reparto de avisos del worker; repetirlo no cambia nada) | F13 | `inventory.product.deleted` → `combo.option.drop_product` |

Además, los cambios de producto de Inventario (`inventory.product.updated`, `.deleted`, y `.restored`
cuando el personal de ERPlora lo recupera desde una copia aparte) vuelven a leer en vivo el constructor y
el catálogo del TPV: el nombre, el precio, si está activo y si está agotado son de Inventario. A un
producto recuperado no reacciona: sus elecciones vuelven desde la copia (F15).

### Lo que necesita de otras apps

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Inventario (`requires`) | Los productos que pueden ser elección, con su nombre, SKU, precio, categoría fiscal, si están activos y si están agotados (lectura directa: es una app requerida) | F06, F07, F08, F09, F12 | modelo `inventory.Product`; el buscador de la pantalla usa `inventory.product.list` (los activos, agotados o no) |
| Impuestos (`requires`) | Las categorías fiscales del selector y la del menú «en el local» | F02, F03, F09 | modelo `tax.TaxCategory`; el selector usa `tax.category.list` |
| Plataforma | La librería de imágenes: buscarla y nombrar por su título la imagen que se pone a un menú | F14 | `base.catalog_image.search`, `base.catalog_image.get` |
| Plataforma | La recuperación desde una copia aparte (BASE-F114), a la que Menús dice qué menús, platos y elecciones devuelve | F15 | lo que declara su módulo de app (recoverable_from_copy) |

### Contrato con Ventas

Ventas no requiere Menús: lo llama por el nombre de la operación (`call_app`), con la sesión de quien
vende, y si Menús no está activo el TPV no ofrece menús.

- **Catálogo del TPV**: `useLive('combo.combo.for_sale', {limit: 50})`. Cada fila: `id`, `name`,
  `kitchen_name`, `price` (céntimos), `supply_kind`, `sort_order`, `image` e `image_url` (su foto, COMBO-F14) y
  `groups[]` (`id`, `name`,
  `min_choices`, `max_choices` —0 sin límite—, `allow_repeat`, `options[]` con `id`, `product_id`,
  `product_name`, `sku`, `price_delta` y `allergens`, los del plato en Inventario). Solo menús a la venta que se
  pueden completar y elecciones disponibles.
- **Carta de Pedidos online**: `combo.combo.for_customer`, los mismos menús con su precio y sus suplementos como los paga
  el cliente, los alérgenos de cada elección y la categoría a la que se cobran sus suplementos. Con los precios sin IVA,
  un menú que se reparte se anuncia con la primera elección disponible de cada plato, tantas como pide: su precio se
  reparte como al cobrarlo y el IVA se cierra una vez por tipo.
- **Al pedir y al cobrar**: `combo.combo.resolve` con `{id | combo, choices: [{option_id |
  product (+ group), quantity}], amount?, channel?}`; `channel` (`dine_in`, `takeaway`, `delivery`)
  decide «en el local» o «para llevar», y sin él vale el ajuste del menú. Devuelve `combo_id`, `name`, `kitchen_name`,
  `supply_kind`, `price`, `supplements`, `amount`, `split` y `tax_category_key` (la de la línea única,
  o `null` si se parte) y `components[]` en orden: `option_id`, `group_id`, `group_name`,
  `product_id`, `product_name`, `sku`, `category_id`, `is_service`, `quantity` (por menú),
  `price_delta`, `catalog_price`, `tax_category_key` y `amount` (su parte, solo si `split`). Un plato dicho por su
  producto se busca como lo busca `combo.option.get` (el SKU o el nombre entero antes que uno que lo contenga, sin
  mayúsculas ni tildes, y su plato por su nombre o parte de él): la misma búsqueda con que la tarjeta del asistente lo
  nombra y con que Ventas le pone sus modificadores.
- **Qué hace Ventas con eso** (SALE-F12, hecho; probado con Ventas real): congela la respuesta en la línea al pedir (y su `amount` como el
  importe pedido); al cobrar vuelve a llamar con ese `amount` y materializa UNA línea (`split = false`, a
  `tax_category_key`) o UNA línea por componente (`split = true`, cada una a su `tax_category_key` y por
  su `amount`), sin línea padre con dinero; su vista previa (`sale.checkout.preview`) reparte igual;
  multiplica las cantidades por la de la línea; propaga los 409 de Menús tal cual, así que un menú con
  un plato obligatorio sin elegir nunca entra en la cuenta ni llega a cocina; en una devolución manda
  los componentes × la cantidad devuelta como líneas de `sale.sale.refunded`. Un menú que Menús ya no
  conoce al cobrar (retirado, o Menús apagada), o que ya no es el que se pidió (una elección o un plato quitados o
  cambiados), se cobra con lo que congeló. El TPV no manda `channel`:
  la cuenta no tiene canal («Lo que queda fuera» de Ventas), así que manda el ajuste del menú.

### Contrato con Inventario

- En el aviso `sale.sale.completed`, Ventas pone en la línea del menú `components[]` con `product_id`,
  `quantity` (la de cada plato por la de la línea) e `is_service` de cada componente de COMBO-F08; la
  línea del menú no mueve stock por sí misma (INVENTORY-F22, `inventory.stock.apply_sale`).
- La anulación (`sale.sale.voided`) la repone Inventario de su libro de movimientos (INVENTORY-F23), y
  la devolución (`sale.sale.refunded`) con los componentes × los menús devueltos, una línea por producto
  (INVENTORY-F24, `inventory.stock.restore_refund`).
- Probado de punta a punta con el reparto real de avisos del worker.

### Contrato con Cocina

- Cocina no lee Menús. Recibe de Ventas, en `sale.order.fired`, la línea del menú con `name`,
  `kitchen_name` y sus componentes (`product_id`, `product_name`, `category_id`, `quantity` × menús), y
  pone cada plato en su estación bajo el nombre de cocina del menú, en la tarjeta y en el papel
  (KITCHEN-F06, KITCHEN-F08). Probado de punta a punta con el reparto real de avisos del worker.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver los menús, el catálogo del TPV y calcular una línea de menú | sí | sí | sí | sí | `combo.view` |
| Crear, cambiar, ordenar y retirar menús, platos y elecciones, la foto de un menú y publicarlo en internet | sí | sí | sí | no | `combo.manage` |
| Abrir la página de los menús: la tiene cualquiera que la abra, sin sesión, y nada más | sí | sí | sí | no | `combo.public` |

## Para quien lo mantiene

- **Platos con una foto (F20)**: la foto la lee el modelo del chat en el propio turno (el adjunto viaja como en
  BASE-F94; el Hub no la procesa) y llama a `combo.combo.renew` con los platos de cada plato de la foto.
  `queries/renewal.py` calcula el cambio (`planned`: lo que entra, sale y se queda; un plato que no está en Inventario
  entra por su nombre, y la escritura lo da de alta con `inventory.product.create`, la operación de Inventario, con la
  sesión de quien confirma) para la comprobación previa
  (`combo.combo.renew_check`), para la tarjeta (`summary`, que con datos que la comprobación rechaza deja los del modelo,
  porque la tarjeta se dibuja antes de comprobar) y para la escritura (`services/renew.py`, que bloquea el menú y sus
  platos). Solo se da de alta un plato que no se parece a ningún producto a la venta, si quien confirma tiene
  `inventory.add_product` y el menú tiene tipo de IVA propio; si no, se rechaza (`_check_new`), y el rechazo dice el más
  parecido de los que están a la venta (con `difflib`): sin él, el modelo lo buscaba con `base.assistant.find_tools`,
  el turno dejaba de ofrecerle `combo.combo.renew` y seguía elección por elección. Pruebas: `tests/test_renew.py` y `tests/test_renewal.py`.
- **Orden de la lista de menús** (`base.ordering.list_order`): la columna elegida,
  después el nombre y al final el `id`, todo en la dirección de la lista: la descendente es la ascendente leída al revés,
  empates incluidos. Lo fija `test_ties_read_backwards_in_a_descending_list`.
- Anatomía completa: `apps.py`, `models.py`, `migrations/`, `schemas/`, `queries/`,
  `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `frontend/` y un
  `tests/test_<fichero>.py` por fichero (los que comparten nombre con otra puerta, `test_queries_<módulo>.py` y
  `test_services_<módulo>.py`), más
  `test_integration_inventory.py`,
  `test_integration_tax.py`, `test_integration_sale.py` (Ventas real: precio, rechazos, cuenta abierta y
  reparto al céntimo), `test_relay.py` (el tick real del worker: stock por plato, comanda por plato y
  producto eliminado) y `test_concurrency.py`.
- `requires = ["inventory", "tax"]`: `ChoiceOption.product` es FK a `inventory.Product` (`CASCADE`;
  Inventario borra lógicamente, así que la quita la reacción de F13 cuando el relay del outbox del worker,
  `base/relay.py`, le entrega `inventory.product.deleted`; probado por su tick real en
  `tests/test_relay.py`) y
  `Combo.tax_category` FK a `tax.TaxCategory` (`PROTECT`; Impuestos nunca borra una categoría). La
  migración depende de `inventory 0001` y `tax 0005`.
- **Desde una copia aparte** (BASE-F114, F15): `recoverable_from_copy` de `apps.py` declara tres cosas, en este orden,
  cada una con su cuenta: «Menus», «Menu courses» y «Menu choices of products». Cada lectura de la copia va con su propio
  SQL sobre los nombres del modelo (`queries.recovery.combos_in_copy` y `queries.recovery.groups_in_copy`, por `_rows_in_copy`;
  `queries.recovery.options_in_copy`, con el SKU del producto allí). `reads_since` de los menús es `0002_combo_image` (leen la
  imagen); los otros dos, `0001_initial`. El menú y el plato que se rehacen guardan por cuál de la copia se hicieron
  (`Combo.stands_for` y `ChoiceGroup.stands_for`, migración `0003_stands_for`), y `queries.recovery._standing_for` da el del
  negocio que hace de cada uno de la copia: el mismo mientras lo tiene; si no, el que una recuperación hizo por él (el
  más antiguo); uno hecho a mano no hace de ninguno. `queries.recovery.combos_not_in_business` deja fuera el menú que el negocio
  tiene o que una recuperación rehízo, y uno con su nombre hecho a mano (sin mayúsculas ni espacios; cada uno vale por
  uno de la copia, el más antiguo primero); los crea `combo.combo.recover` (solo sistema, `INTERNAL`, sin ruta):
  `combo.combo.create` y, con la imagen que deja `base.images.from_copy`, `_change_image`. `queries.recovery.groups_not_in_business`
  pone cada plato en el menú que hace del suyo (el id de la copia si no hay ninguno, y `create` lo rechaza como
  `not_found`) y deja fuera el que el negocio tiene, el que una recuperación rehízo y uno con su nombre en ese menú; los
  añade `combo.group.recover` (solo sistema): `combo.group.create`, que bloquea el menú. `queries.recovery.options_not_in_business`
  pone cada elección en el plato que hace del suyo y en el producto que hace del suyo
  (`apps.inventory.queries.recovery.products_standing_for`, la misma pareja que Tarifas y Suplementos: el mismo mientras vive; si
  no, el vivo con su SKU que hizo una recuperación, `base.recovery.brought_back`; uno hecho a mano con su SKU no recibe
  nada) y deja las que el negocio no tiene ni por id (una elección puede cambiar de producto, nunca de plato) ni por
  sitio (plato y producto, el índice único `combo_option_product_unique`); la plataforma las crea con
  `combo.option.create`. Todo corre como la recuperación (`copy_recovery:<id>`), y lo que `create` rechaza sale «sin
  crear» con su motivo. A `inventory.product.restored` no reacciona: `live.py` solo repinta con él. Pruebas:
  `tests/test_recovery.py` (y `tests/test_concurrency.py` para las dos operaciones nuevas).
- Modelos: `Combo` (precio en céntimos ≥ 0; `supply_kind` `service` | `goods`; restricción: `service`
  ⇒ categoría fiscal), `ChoiceGroup` (`min_choices`, `max_choices` con 0 = sin límite y restricción
  `max = 0 o max ≥ min`, ambos ≤ 50; nombre único por menú, sin distinguir mayúsculas) y `ChoiceOption`
  (`price_delta` con signo, `is_available`, `always_on_menu`; producto único por plato). UUIDv7, sin `hub_id`. Borrado
  físico en cascada: las ventas llevan su copia. `Combo.stands_for` y `ChoiceGroup.stands_for` solo los pone una
  recuperación desde una copia aparte (F15).
- **Orden**: un plato o una elección nuevos entran los últimos (`max + 1`); `reorder` recibe la lista
  entera de ids y la guarda en una transacción (rechaza una lista que no sea exactamente la del menú o
  el plato: `combo.reorder_mismatch`).
- **Concurrencia**: crear o cambiar un plato bloquea su menú; crear, cambiar o reordenar una elección
  bloquea su plato; retirar un menú bloquea el menú y sus platos (`select_for_update`). Así dos escrituras
  a la vez del mismo nombre o del mismo producto dan una y un 409 (`combo.group_exists`,
  `combo.option_exists`), los topes (20 platos, 40 elecciones) no se rebasan y retirar un menú mientras se
  le añade una elección no deja nada colgado. Las restricciones únicas de la base son la última red: un
  `IntegrityError` se convierte en su 409 dentro de un savepoint, nunca un 500. Crear o cambiar una
  elección retiene su producto, y crear o cambiar un menú su categoría fiscal, hasta el COMMIT (`held` de
  Inventario, `FOR KEY SHARE`): un borrado a la vez (el «Eliminar» de Inventario o el del admin del Hub)
  espera a la escritura, y uno ya en curso se lee terminado, como uno borrado antes (422 `invalid_field` en
  el campo que lo nombra), nunca un 500 ni un menú que ofrece un producto borrado. Probado con hilos.
- **Sale en el TPV** (`for_sale`, y el aviso del constructor): a la venta ∧ al menos una elección
  ofrecida ∧ cada plato obligatorio con elecciones ofrecidas suficientes (`min`, o una si se puede
  repetir) ∧ (partido) algún precio de catálogo que pesar. Ofrecida = disponible ∧ producto activo,
  no eliminado y por unidades ∧ (menú «para llevar») con categoría para llevar.
- **Reparto** (`queries.lines.split_amount`): proporcional al `precio de catálogo × cantidad`, resto mayor,
  empate al primero; partir solo si `goods` y hay más de una categoría fiscal. Sin redondeos de más:
  enteros en céntimos.
- **Cómo queda el menú** (`queries.rows.menu_left`): crear, cambiar o quitar un plato o una elección, y añadir varias,
  responden además `menu_left` (`id`, `name`, `groups`, `sellable` y `blockers`), con la misma cuenta que
  `combo.combo.get`; `groups` son sus platos en su orden, cada uno con `id`, `name` y `choices_on_offer` (las elecciones
  que el TPV ofrece ahora). Quien monta un menú paso a paso, como el asistente tarjeta a tarjeta, sabe por la última
  respuesta si ya se vende y qué platos tiene: si cancela la tarjeta de las elecciones, la respuesta del plato ya dice
  que el plato está en el menú, sin elecciones (`tests/test_offer_after_writes.py`). Ordenar no lo cambia y no lo dice.
- Asistente: toda operación declara `ai={"description"…}` (`risk` en las acciones; `high` al retirar
  un menú, un plato o una elección, y al cambiar un menú, porque puede cambiar cómo se factura: el riesgo
  es por operación, no por campo; ponerlo a la venta o quitarlo del TPV es su propia acción, `combo.combo.set_active`,
  de riesgo normal, un toque como el interruptor del formulario, `inventory.product.set_sold_out` y
  `staff.schedule.set_active`: reutiliza `combo.combo.update` con ese dato solo, así que sus reglas y su aviso son los
  mismos) y todo campo de entrada lleva `description`. Salvo las lecturas internas
  (`ai=INTERNAL`, sin API): dos que nombran un registro por su id en la tarjeta del asistente, `combo.option.get`
  (hub#561; también la de Ventas para el plato de una línea de menú) y `combo.group.get` (hub#669), las de lo dicho de
  `queries/said.py` (abajo) y dos que comprueban antes de su tarjeta lo que nombran varias elecciones nuevas o los
  platos de una foto, `combo.option.bulk_check` (hub#2213) y `combo.combo.renew_check`; el modelo lee los platos y las
  elecciones con su menú.
- **Asks del asistente** (hub#1091): las 21 herramientas dicen lo que una persona escribe para pedir cada una, en `en`
  y `es` (`combo` está en `LIVE_ASSISTANT_ASKS_REQUIRED` y `base/tests/test_assistant_asks.py` exige que cada frase
  traiga su herramienta entre las diez primeras, por rol). Sin ellos, «ordena las opciones de…» ofrecía antes cambiar el
  menú, la elección o una impresora que reordenar, y el modelo borraba las elecciones y las creaba de nuevo.
  Sus palabras propias (`assistant_synonyms`, en `apps.py`) leen «opción» y «elección» como la elección de un plato (`combo.option`, también
  `modifier.option`). `tests/test_assistant_asks.py` mide con las frases reales de la QA de la capa 2
  (`tests/e2e/qa/probes/*-es-combo-*.json` y las de preparar la venta), nunca con los propios `asks`, y con una frase
  propia por herramienta que solo la trae con sus asks; el empleado no recibe ninguna escritura. Trampas medidas:
  «ejecutivo» tiene la raíz de «ejecución» (Automatizaciones), «paso» es la palabra de los pasos de una automatización
  y «del día», «euros» o «café» en los asks suben las herramientas de Menús en las peticiones de Ventas e Inventario
  que lo dicen. «ordena» y «orden» ya no nombran los dispositivos: «ordenador» tiene raíz propia en `live`.
- **Tarjeta de confirmación del asistente** (BASE-F97, hub#669): nombra el registro que una escritura señala por su
  id con las marcas `refers` de `schemas/fields.py`, leídas como quien pregunta: el menú por su `name` con
  `combo.combo.get` (`A_MENU`: el `id` de `ComboRefIn` y el `combo_id` de `_ComboOfIn`), el plato por su `name` con
  `combo.group.get` (`A_COURSE`: el `id` de `GroupRefIn`, el `group_id` de `_GroupOfIn` y de `OptionRefIn` y cada
  elemento de `group_ids`), la elección por el `product_name` de `combo.option.get` (`A_CHOICE`: el `id` de
  `OptionRefIn` y cada elemento de `option_ids`) y el producto por su `name` con `inventory.product.get`
  (`A_PRODUCT`: `product_id`, `new_product_id` y cada elemento de `product_ids`). El `id` lleva el título con la
  palabra de las pantallas («Menú», «Plato», «Elección»; `T_MENU`, `T_COURSE`, `T_CHOICE`, con su español en el
  catálogo de la app), nunca «Registro»; `combo_id`, `group_id` y `product_id` ya salen así por el `verbose_name`
  de la clave del modelo. El plato y la elección que llegan por su id van seguidos de lo que los contiene
  (`base.schemas.assistant.held_in`, que dibuja `base/assistant/card_holders.py`): el plato, del `combo_name` que da
  `combo.group.get` («Menú»); la elección, del `group_name` y el `combo_name` de `combo.option.get` («Plato» y
  «Menú»). En una lista (`group_ids`, `option_ids`) no, porque se juntaría con el siguiente. Sin persona detrás, sin `combo.view` o `inventory.view_product`, con un id de otro negocio
  o de algo retirado, el registro queda fuera, nunca su id (`tests/test_assistant_card_records.py`); el trinquete
  `UNNAMED_REFERENCES` de `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca. Dicho por
  su nombre, el `combo` de `ComboRefIn` lleva la misma marca leída por ese nombre (`A_MENU_BY_NAME`), y las cuatro
  herramientas cuya entrada es `ComboRefIn` (`combo.combo.update`, `combo.combo.delete`, `combo.combo.set_image` y
  `combo.group.reorder`; `combo.combo.upload_image` no es herramienta) declaran `check: combo.combo.get`
  (`base.assistant.cards.checked`): antes de dibujar la tarjeta, el turno busca el menú como lo hará la escritura, un nombre
  que encaja con varios o con ninguno vuelve al modelo, y la huella de la tarjeta lleva el id del menú encontrado, así
  que el «sí» vale solo para él (hub#1208, hub#1217; `tests/test_assistant_yes_for_its_card.py`). Las demás escrituras
  leen y comprueban lo que se dice de ellas con las lecturas de `queries/said.py` (hub#3364), cada una con los nombres
  de los datos de sus escrituras y el permiso de gestionar, el de todas ellas, nunca el de ver (`test_apps.py`,
  `CHECKING`): `combo.combo.find` (el menú al que va un plato nuevo o los platos de una foto, `_ComboOfIn`),
  `combo.group.find` (el plato que se cambia o se retira, `GroupRefIn`), `combo.option.course` (el plato al que van
  elecciones nuevas o cuyas elecciones se ordenan, `_GroupOfIn`), `combo.option.find` (la elección que se cambia o se
  quita, `OptionRefIn`) y `combo.option.product` y `combo.option.new_product` (el producto de Inventario de una elección
  nueva o el que la cambia, con `product_said`, el buscador de la escritura). Cada escritura declara su `check` con las
  lecturas que nombran sus datos (`CHECKS` de `test_apps.py`; el del menú leería el id del plato como el de un menú;
  hub#1231) y cada dato dicho por su nombre lleva la marca de esa lectura, con `as_said`
  (`base.schemas.assistant.names`, hub#1245; `A_MENU_SAID`, `A_COURSE_SAID`, `A_COURSE_FOR_CHOICES`, `A_CHOICE_SAID`,
  `A_COURSE_OF_CHOICE`, `A_PRODUCT_SAID` y `A_NEW_PRODUCT_SAID`), nunca con el `id` de la escritura, que es su propio
  registro. El menú en que se dice un plato o una elección se nombra leyéndolos a ellos (`A_MENU_OF_COURSE`,
  `A_MENU_FOR_CHOICES`, `A_MENU_OF_CHOICE`: el `combo_name` de su respuesta), así que la tarjeta dice el menú en que la
  escritura los encuentra. Lo que no se puede leer (vale para varios, para ninguno, sin persona) sale como se dijo en
  la tarjeta, pero la comprobación no la deja salir: su huella lleva lo que encontró y el «sí» vale solo para ello
  (trinquetes
  `test_every_write_that_takes_a_menu_or_a_course_by_its_name_reads_it_and_says_it_as_said_when_it_cannot` y
  `test_a_choice_is_read_by_its_product_with_its_menu_and_its_course_and_a_product_of_inventory_by_its_name`). Cada
  dato dicho por su nombre se deja sin leer junto al id con que la escritura toma su registro en su lugar
  (`base.schemas.assistant.unless_given`, hub#1250): el suyo y el del registro que lo contiene (el menú de un plato es el del
  plato). La lista exacta de cada escritura, en `UNLESS` de `tests/test_assistant_yes_for_its_card.py`. Igual con los
  ids que la escritura no mira porque llega el de su registro (hub#1278): el `combo_id` de `GroupRefIn` junto al `id`
  del plato, el de `_GroupOfIn` junto a `group_id`, y en `OptionRefIn` el `combo_id` junto a `id` o `group_id` y el
  `group_id` junto a `id` (`find_group` y `find_option` no miran el menú ni el plato cuando llega el id del registro).
  Su lista, en `UNLESS_BY_ID`, que recorre todo dato leído por id (`unless_marked` de
  `base/tests/test_assistant_yes_for_its_card.py`). Las listas
  cerradas de sus escrituras (cómo se vende el menú) ya llevan su etiqueta en `en` + `es` por los `choices` del
  modelo.
- **La página de los menús** (F16, F17): `Combo.is_published` (migración `0004_combo_is_published`, falso de partida y
  con `db_default`, para que un proceso con el código anterior siga creando menús) lo cambian `combo.combo.publish` y
  `combo.combo.unpublish`, una pareja como la de Página web (`website.site.publish` y `unpublish`); cada una es
  `combo.combo.update` con ese dato solo, como `set_active`: mismas reglas y mismo aviso, riesgo normal y tarjeta de un
  toque. No es un `set_*`: «pon … en el menú» es poner otra vez una app en el menú lateral (`base.app.enable`), y una
  acción `set` de un menú se ponía delante. Su respuesta dice cómo queda el menú (a la venta, publicado y si sale en el TPV) y la dirección de la
  página, sin sus platos (`ComboPublishedOut`). La página la da la puerta pública de `base` (`base/public_door.py`): `public_pages = {"menu":
  "combo.public"}` en `apps.py`, y quien la abre tiene `combo.public` y nada más. La puerta sirve siempre el mismo HTML
  y su lectura, `combo.public.menu` (`queries/public.py`, `ai=INTERNAL`, sin ruta), responde 404 `not_found` sin ningún
  menú publicado: la página pinta entonces «Esta página no existe». Los menús salen con la misma regla que el catálogo
  del TPV (`queries.till.sale_row` y `offers.blockers`): a la venta, que se pueden completar y solo las elecciones
  ofrecidas. `combo.combo.get` añade `page_url`, la dirección de la página con el host por el que llegó la petición
  (`base.qr.public_url`, como Chat y Pedidos online). La publicación no viaja en una exportación del negocio
  (`blueprint.MENU_FIELDS`) ni vuelve desde una copia aparte (`queries.recovery.COMBO_FIELDS`): esos menús nacen sin
  publicar. Pruebas: `tests/test_publishing.py`, `tests/test_queries_page.py`, `tests/test_queries_public.py`,
  `tests/test_schemas_public.py` y, en el navegador,
  `tests/e2e/combo-public-menu.spec.ts`.
- **Compartir y QR** (F18): `combo.qr.cards` (`queries/qr.py`, `ai=INTERNAL`, sin ruta) es la fuente de la ventana común
  del QR (BASE-F141): la tarjeta de `page_url` en el idioma de quien la pide. `combo.qr.get` dibuja el QR de `page_url`
  con `base.qr` (`qr_file`, el mismo dibujo que el de Página web) y su ruta, `/api/combo/qr`, lo sirve como la imagen que
  es (`base.qr.served`; JSON solo a quien pide solo JSON). Pruebas: `tests/test_queries_qr.py` y `tests/test_api.py`.
- El admin de Django del Hub tiene **CRUD completo** sobre los tres modelos (PLAN §17); una
  escritura cruda del admin no deja aviso.
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD: los datos de `a` no se ven en `b`.
- En el navegador: `tests/e2e/combo-menus.spec.ts` (oculto, con Inventario e Impuestos de verdad), que
  borra lo suyo (`E2E Combo …`, `E2E-CMB-…`) antes y después, y `tests/e2e/combo-till.spec.ts` (el TPV de
  Ventas, Cocina e Inventario de verdad y un paso del relay: COMBO-F07–F11), que borra `e2e Combo …` y
  `E2E-CMT-…`; y `tests/e2e/combo-assistant-card.spec.ts` (la tarjeta del asistente en español e inglés, en tres
  tamaños), que borra lo suyo (`E2E …`) antes y después.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/combo/menus` (lista) y `/combo/menus/:id` (constructor). Una sola entrada de
  menú, sin pestañas. La página de los menús, `/p/:slug/menu` (`pages/PublicMenuPage.vue`, sin sesión ni marco de la
  app), llama por la puerta pública (`base/frontend/lib/public-door.ts`) y escribe los importes con la moneda que trae
  su HTML; cada menú es `components/PublicMenuCard.vue`, con `AllergenRow` de `@erplora/ui`. El interruptor del
  constructor es `components/PublishSwitch.vue`, con «Compartir y QR» (`combo-share`), que abre `QrCardsWindow` de la
  plataforma con la fuente `combo.qr.cards` y, al pie, `QrShareActions` con la dirección y las URLs de su imagen.
- Lista en vivo con `useLiveList` + `useServerTable` de `@erplora/ui/components` (orden `sort` + `dir`),
  filtros de columna de
  `DataTable`; el constructor sigue `combo.combo.get` en vivo; escrituras con `useCommand`.
- Formularios: `FormModal` para el menú; el plato y la elección se editan dentro del constructor.
  Confirmaciones con `ConfirmDialog`. Buscador de producto con `Combo`
  (`inventory.product.list`, activos), de categoría fiscal con `Combo` (`tax.category.list`).
- Reordenar: `ion-reorder-group` (asa) y los botones subir/bajar, que acaban en la misma operación
  (`reorder`). WCAG 2.5.7: todo lo que se arrastra se puede hacer sin arrastrar.
- **Millares**: los importes agrupan los millares también con cuatro cifras (`1.234,56 €`; `formatMoney` de
  `@erplora/ui/components`, con `useGrouping: 'always'`, porque el CLDR del español espera a cinco: hub#654).
- Los importes se escriben en el `MoneyInput` de `@erplora/ui/components` (el suplemento, con `signed` y su botón
  ±) y se leen con su `parseMoney` (coma o punto, el `1.250` ambiguo se pregunta, el suplemento admite signo) y se pintan con `lib/format.ts`, en la moneda del negocio (`useBusinessMoney` de `base`,
  `base.business.get`): sus decimales, los del servidor, nunca los del navegador; su código o su símbolo es
  ruido al leer, el de otra moneda no. Mientras el negocio no contesta, un importe es «—» (nunca un
  euro ni decimales supuestos), el campo dice solo «Precio cerrado» o «Suplemento» y salir de él no lo reformatea. Si contesta (o
  cambia) con el formulario del menú o la edición de una elección abiertos, el importe que nadie ha tocado
  se reescribe desde lo guardado con los decimales de su moneda; lo tecleado se queda y se lee en ella al
  guardar (si no se puede, lo dice el campo).
- La foto del menú (COMBO-F14): el campo común `base/frontend/components/ImageField.vue` al
  final de `MenuFormModal.vue` (tras guardar el menú, `combo.combo.set_image` o `combo.combo.upload_image`; un
  fallo se queda en la ventana con el aviso común `base/frontend/components/ImageNotSaved.vue`, cuyo «Reintentar» hace
  lo mismo que «Guardar»), la identidad de la
  columna del nombre del `DataTable` (`identity.image`) en `MenusPage.vue` y la baldosa del TPV en `apps/sale/frontend/components/pos/ComboTiles.vue`.
  Tests: `frontend/components/MenuFormModal.test.ts` (`MenuFormModal: photo`), `frontend/pages/MenusPage.test.ts`,
  `apps/sale/frontend/components/pos/ComboTiles.test.ts` y en Chrome `tests/e2e/combo-photo.spec.ts`. Las cuatro
  imágenes `menu_*` de la librería son hoy el mismo archivo (una bandeja de desayuno) y su manifiesto las titula
  así: buscar `menú del día` no las encuentra.
- Iconos registrados en la shell; `restaurant-outline` y `arrow-up-outline` esperan en `UI-REQUESTS.md` con su sustituto (`layers-outline`, `chevron-up-outline`); el asa la pinta
  `ion-reorder` con su icono propio.

## Lo que NO hace, a propósito

- **No cobra, no factura ni calcula cuotas**: lo hace Ventas con lo que lee de aquí.
- **No tiene stock propio**: el menú no se cuenta; se cuentan sus productos.
- **No tiene horario** (menú solo a mediodía): se pone y se quita de la venta a mano.
- **No tiene elección por defecto** ni suplementos propios dentro de un plato: los de cada plato son los de su
  producto en Suplementos (SALE-F42).
- **No admite servicios de la app Servicios** como elección: los packs de peluquería son los bonos y
  paquetes de Servicios (SERVICE-F12).
- **No manda nada a cocina** por sí mismo.
- **No enseña en el constructor el reparto con importes** de un menú «para llevar»: el aviso de arriba dice que
  el precio se reparte entre los platos, y el reparto se ve en la cuenta antes de cobrar, igual que se
  cobra (COMBO-F09).
- **No crea productos desde el menú**: se crean en Inventario y el buscador del constructor los encuentra en
  cuanto se guardan (Square, Shopify Bundles, Revel, Lightspeed L-Series y WooCommerce Composite).

## Contradicciones señaladas

- El encargo dice «en hostelería el menú se factura al 10 % salvo bebidas alcohólicas». Eso vale
  **para llevar** (`retail.alcohol`, 21 %, art. 90 LIVA). **En el local** la bebida alcohólica del menú
  también va al 10 %: es accesoria del servicio de restauración (art. 91.Uno.2.2º LIVA), como dice la
  categoría `restaurant.alcohol` de Impuestos. Por eso «en el local» es una línea y «para llevar» se
  parte por categoría.
- «Para llevar» se decide en dos sitios: por menú en Menús y por `channel` en `resolve`. En el TPV manda
  el ajuste del menú, porque una cuenta de Ventas no tiene canal (su «Lo que queda fuera»: marcar una
  cuenta «para llevar»); el `channel` lo usan el asistente y la API. Cuando Ventas añada el canal a la
  cuenta, bastará con que lo pase a `resolve`.
- Una bebida refrescante con azúcar añadido va al 21 % para llevar y al 10 % en el local, pero Impuestos
  no tiene una categoría de fábrica que lo distinga (`restaurant.drink` va igual en los dos): no se mapea.
  Si hace falta, Impuestos tendrá que crear la pareja y añadirse aquí a `TAKEAWAY_CATEGORY`.
- `useT` está copiado en cada app; ya pedido en `UI-REQUESTS.md` que suba a `@erplora/ui`.
