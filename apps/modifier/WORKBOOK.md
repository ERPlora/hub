# Workbook — Suplementos (app)
Prefijo: MODIFIER
Alcance MVP: restaurante
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `modifier`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Suplementos guarda las elecciones que acompañan a un plato: el punto de la carne, un extra de queso, el tamaño o «sin
cebolla». Se ordenan en grupos que dicen cuántas opciones hay que elegir, y cada opción lleva su suplemento (más, menos
o gratis) y sus alérgenos. Un grupo se aplica a productos o a categorías enteras: el TPV lo pregunta al vender, cobra el
suplemento y lo manda a cocina.

### En detalle

Suplementos es el catálogo de las elecciones que acompañan a un plato: el «punto de la carne», el
«extra de queso», el tamaño, «sin cebolla». Se ordena en **grupos**:

- cada grupo dice **cuántas opciones hay que elegir**: un mínimo (1 o más lo hace **obligatorio**) y un
  máximo (0 es sin techo), y si **una misma opción se puede repetir** («doble de queso»);
- cada **opción** lleva su **suplemento de precio**: más, menos o gratis; puede salir **elegida por
  defecto** y, si tributa a otro IVA que el plato (un refresco dentro de un menú), su **categoría
  fiscal propia**;
- un grupo se **engancha a productos o a categorías** de Inventario, y **se comparte**: el mismo grupo
  «Salsas» sirve a todas las hamburguesas y a toda la categoría «Carnes».

Es **Ventas** quien pregunta los grupos en el TPV, cobra el suplemento y lo manda a cocina: esta app
guarda el catálogo, dice qué grupos lleva cada artículo y es **la única fuente del precio** del
suplemento: lo que mande el navegador no cuenta.

Quién la usa:

- El **propietario**, el **administrador** y el **responsable** crean, cambian y borran grupos y
  opciones, y los enganchan o sueltan.
- El **empleado** (camarero, cajero) no abre los grupos (por su dirección, «Sin acceso» (BASE-F118)): los vive cada día en el TPV.

No es una variante de producto (una opción no lleva stock ni coste y no descuenta existencias) ni un
menú a precio cerrado (eso es Menús).

## Referencia adoptada

Contrastada con el barrido de mercado del módulo actual (20/08/2026) y con la ronda de este porte
(15/10/2026, skill `market-decision`); se adopta esto, no más:

- **Square** (modificadores): el grupo es un objeto propio y reutilizable, con mínimo y máximo de
  selecciones; una opción puede venir **preseleccionada**; se asigna a muchos artículos.
- **Toast** (grupos de modificadores): nombre de cocina distinto del comercial; el suplemento puede ser
  recargo o descuento; opciones **por defecto**; un pedido al que le falta un grupo obligatorio no se
  envía.
- **Clover** (grupos): no hay casilla «obligatorio»: obligatorio es «mínimo 1 o más».
- **Lightspeed Restaurant**: el grupo se cuelga de un artículo **o de una categoría**; un modificador no
  es una variante y no mueve stock; permite cantidades de la misma opción.
- **LS Central** (infocodes): el suplemento con otro tipo de IVA es su propia línea de venta.
- **Revo XEF** y **Ágora** (TPV de hostelería en España): grupos de «modificadores»/«suplementos» con
  mínimo, máximo y opción por defecto, editados en la misma ficha del grupo con sus artículos.
- **Loyverse** y **Odoo PdV**: las opciones y los artículos a los que se aplican se editan en pantalla,
  no por otra vía; el precio extra lo pone el catálogo.

## Antes de empezar

- Suplementos necesita **Inventario** (los productos y categorías a los que se engancha un grupo) e
  **Impuestos** (la categoría fiscal propia de una opción). Encender Suplementos enciende las dos.
- Sin **Ventas** nadie pregunta los grupos en el TPV; sin **Cocina** la comanda no los lleva. Las dos
  hablan con Suplementos por sus servicios, nunca por sus tablas.
- Los suplementos van en **la moneda del negocio**, la de su país, la que dice **Ajustes → Negocio** (euros
  en España, złoty en Polonia), con sus decimales y agrupados desde cuatro cifras en pantalla («+1.234,56 €»)
  y en **céntimos enteros** (la unidad más pequeña de esa moneda) por la API; pueden ser negativos (un
  descuento) o cero (gratis).

Configuración inicial, paso a paso:

1. Abre **Suplementos** y pulsa «Nuevo grupo»: nombre, y si hace falta nombre en la comanda, mínimo,
   máximo y si se repite (MODIFIER-F02).
2. Abre el grupo (toca su fila) y añade sus opciones con su suplemento (MODIFIER-F04).
3. En su formulario (al crearlo, o con «Editar» en su fila), en «Se aplica a», elige las categorías y los productos
   que lo llevan (MODIFIER-F05).
4. En el TPV, toca uno de esos artículos: sale la hoja con el grupo, su regla y el precio de cada opción
   (MODIFIER-F06).

## Pantallas

### Suplementos
Aquí están los grupos de suplementos, cada uno con su regla de elección (opcional u obligatorio, cuántas opciones como
mucho y si una se puede repetir), cuántas opciones tiene y a cuántos productos y categorías se aplica. Con «Nuevo grupo»
creas uno y, en su fila, lo cambias o lo borras; en su formulario, en «Se aplica a», eliges las categorías y los
productos que lo llevan. Toca un grupo para abrir su hoja: ahí añades sus opciones, con su suplemento y sus alérgenos.
Un grupo sin opciones o que no se aplica a nada no sale en el TPV.

#### Detalle
Menú **Suplementos** (una sola entrada). Arriba, el título «Suplementos». Debajo, la tabla de grupos
con el buscador «Buscar…» (busca por nombre y por nombre de comanda): **Nombre** (se ordena y se
filtra), **En la comanda** (el nombre de cocina; vacío, el comercial), **Elección** (se ordena por el
mínimo y se filtra por Obligatorio u Opcional), **Opciones** (cuántas tiene), **Se aplica a** (a
cuántos productos y categorías) y **Orden**; las tres últimas también se ordenan. La columna Elección
dice la regla: «Opcional» u «Obligatorio (mín. N)», con « · máx. N» si hay techo y « · se repite» si
una opción puede repetirse. Por orden y nombre; páginas de 50.

Quien puede gestionar ve **«Nuevo grupo»** y, en cada fila, **Editar** y **Borrar**. Tocar una fila abre
la hoja del grupo, a todos.

#### Hoja del grupo
Título «Grupo — {nombre}» y su regla. Debajo, una sola tabla por páginas, **Opciones**, como las de las pantallas: lo
que no cabe espera bajo la fila, que se abre con su flecha. Va en el orden del TPV y se ordena por Opción o Suplemento:
Opción (su nombre y, debajo, sus alérgenos si tiene, «Alérgenos: Leche»), Suplemento en la moneda del negocio
(«+1,00 €» o «−0,50 €» en España, «+1,00 zł» en Polonia; o «Gratis»), Por defecto (la marca «Por defecto»), Nombre en
cocina (si es otro) e Impuesto propio (su categoría fiscal si la tiene). Quien gestiona ve el «+» de «Añadir opción» y,
en cada fila, Editar y Borrar. Vacía: «Este grupo todavía no tiene opciones.». Si tiene menos opciones de las que pide
el mínimo (y no se repiten), un aviso lo dice: el TPV no podría completarlo. A qué se aplica el grupo no está en la
hoja: se elige en su formulario.
La hoja tiene su propia dirección: al recargar o al abrir su enlace, también en otra pestaña, vuelve abierta. Arriba,
junto a «Cerrar», **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del
navegador o del teléfono la cierra y deja la lista como estaba. Un enlace a un grupo que ya no existe dice «Este grupo
no existe.» y deja la lista.

#### Formularios
- **Grupo** («Nuevo grupo» / «Editando grupo — {nombre}»): Nombre, «Nombre en la comanda», «Mínimo» (debajo,
  «0, opcional; 1 o más, obligatorio.»), «Máximo» (debajo, «0, sin techo.»), «Se puede repetir una opción», Orden y,
  debajo, «Se aplica a»:
  «Categorías» y «Productos», dos listas donde se marcan varias, con las categorías y los productos de Inventario
  (cada producto con su SKU, «Hamburguesa (HAM-01)», porque dos pueden llamarse igual); al abrirlo salen marcados los
  que ya lo llevan. Mientras se leen, las dos listas esperan; si no se pueden leer, lo
  dice debajo y el resto del grupo se guarda igual, sin tocar a qué se aplica.
- **Opción** («Nueva opción» / «Editando opción — {nombre}»): Nombre, «Nombre en la comanda»,
  «Suplemento (<moneda>)» (la del negocio: «Suplemento (PLN)» en Polonia; negativo descuenta; vacío o 0,
  gratis), «Categoría fiscal propia» (se busca; vacía = la del plato), Orden, «Elegida por defecto» y, debajo,
  «Alérgenos» (los catorce: se marcan los que la opción añade al plato).
- **Borrar** grupo u opción: pide confirmación diciendo qué se va con ello.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado. |
| Vacío | «Todavía no hay grupos de suplementos.» (o «Sin resultados» con búsqueda o filtro), con «Nuevo grupo» si puede crear; en la hoja, el de sus opciones. |
| Error | El aviso de la tabla con «Reintentar»; un rechazo de un formulario sale dentro de él, junto a su campo; si el formulario del grupo no puede leer las categorías y los productos, lo dice bajo «Se aplica a». |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| App inactiva (`app_inactive`) | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05); el suplemento que se reescribe solo en la moneda del negocio no cuenta como cambio.

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| MODIFIER-F01 | Consultar y buscar los grupos | hecho |
| MODIFIER-F02 | Crear un grupo | hecho |
| MODIFIER-F03 | Cambiar o borrar un grupo | hecho |
| MODIFIER-F04 | Añadir, cambiar o quitar las opciones de un grupo | hecho |
| MODIFIER-F05 | Enganchar un grupo a productos o categorías, y soltarlo | hecho |
| MODIFIER-F06 | Elegir las opciones al vender un artículo | hecho |
| MODIFIER-F07 | Cobrar el suplemento: precio y IVA | hecho |
| MODIFIER-F08 | Que el suplemento salga en la comanda de cocina | hecho |
| MODIFIER-F09 | Soltar los grupos de un producto o una categoría que se borra | hecho |
| MODIFIER-F10 | Recuperar los grupos de suplementos, y los de un producto o de una categoría, desde una copia aparte | hecho |
| MODIFIER-F11 | Declarar los alérgenos de una opción | hecho |
| MODIFIER-F12 | Sumar los alérgenos de las opciones a los del plato | hecho |

### MODIFIER-F01 Consultar y buscar los grupos
Estado: hecho
Actor: propietario, administrador, responsable (un empleado no abre Suplementos: por su dirección, «Sin acceso» (BASE-F118))
Pantalla: Suplementos
Pasos:
1. Abre **Suplementos**.
2. Lee la tabla: nombre, nombre de comanda, regla de elección, cuántas opciones, a cuántos productos y
   categorías se aplica y orden.
3. Para encontrar uno, escribe en «Buscar…» (nombre o nombre de comanda), ordena por una columna o
   filtra por nombre o por si es obligatorio u opcional.
Entra: los grupos del negocio.
Sale: nada; solo lee.
Si falla: el aviso de la tabla con «Reintentar»; sin grupos, «Todavía no hay grupos de suplementos.».
Implicados: ninguno

### MODIFIER-F02 Crear un grupo
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Suplementos
Pasos:
1. Pulsa «Nuevo grupo».
2. Escribe el Nombre (obligatorio, único en el negocio sin mirar mayúsculas: «Salsas» y «salsas» son
   el mismo grupo).
3. Si la comanda debe decir otra cosa, escribe «Nombre en la comanda»; vacío, cocina lee el nombre.
4. Pon el Mínimo (1 o más lo hace obligatorio; 0, opcional), el Máximo (0 es sin techo; si no es 0, no
   puede ser menor que el mínimo), si una opción se puede repetir y el Orden en que sale en el TPV.
5. Si ya sabes dónde va, elige en «Se aplica a» sus categorías y sus productos.
6. Pulsa «Crear»: el formulario se cierra y el grupo sale en la tabla. Todavía no sale en el TPV: faltan
   sus opciones, que se añaden en su hoja, y, si no lo elegiste, dónde se aplica. Si lo crea el asistente,
   lo dice así y se ofrece a añadirle las opciones y a aplicarlo él a los platos o las categorías; en
   pantalla, las opciones se añaden en la hoja del grupo y dónde se aplica se elige en su formulario, en
   Suplementos, nunca en la ficha de un producto de Inventario.
Entra: lo que escribe la persona.
Sale: el grupo (avisa: grupo creado). No crea opciones; lo elegido en «Se aplica a» lo engancha MODIFIER-F05.
Si falla: un nombre vacío o de más de 255 caracteres, un mínimo o máximo fuera de 0–50 o un máximo por
debajo del mínimo salen debajo de su campo; un nombre que ya tiene otro grupo, «Ya hay un grupo con ese
nombre.» debajo del Nombre. El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo
mismo; el de un máximo por debajo del mínimo, en cuanto se corrige cualquiera de los dos. Lo escrito se queda.
Implicados: BASE-F05, BASE-F114

### MODIFIER-F03 Cambiar o borrar un grupo
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Suplementos
Pasos:
1. En la fila del grupo pulsa **Editar**, cambia lo que haga falta y pulsa «Guardar». Lo que no se toca
   se queda como estaba.
2. Para borrarlo, pulsa **Borrar**: la confirmación dice cuántas opciones y cuántos enganches se van
   con él. Confirma.
Entra: el grupo (por su id o su nombre) y los campos nuevos.
Sale: el grupo cambiado (avisa: grupo cambiado) o borrado con sus opciones y sus enganches, en una sola
operación (avisa: grupo borrado). Lo ya pedido o vendido no cambia: Ventas congela el suplemento en la
línea.
Si falla: los mismos rechazos que al crear; bajar el máximo por debajo de las opciones que ya salen por
defecto, «Este grupo tiene más opciones por defecto que su máximo.». Un grupo que no existe, «Este
grupo no existe.». Por el asistente, un nombre que vale para varios grupos o para ninguno no saca tarjeta, y si
antes del «sí» otro grupo encaja mejor con lo dicho no se cambia ni se borra nada y sale la tarjeta nueva.
Implicados: SALE-F11, BASE-F97

### MODIFIER-F04 Añadir, cambiar o quitar las opciones de un grupo
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Suplementos (hoja del grupo)
Pasos:
1. Abre el grupo (toca su fila) y, en Opciones, pulsa «Añadir opción». Su hoja tiene su propia dirección: con
   **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Escribe el Nombre (único dentro del grupo) y, si hace falta, el nombre de comanda.
3. Escribe el Suplemento en la moneda del negocio, la de su país, con sus decimales (el yen no tiene):
   positivo cobra de más, negativo descuenta, vacío o 0 es gratis. Por el asistente, una opción pedida sin
   decir su suplemento («en Extras quiero un Extra de queso») no saca la tarjeta: antes pregunta cuánto se
   cobra, y solo es gratis si la persona lo dice.
4. Solo si la opción tributa distinto del plato, elige su categoría fiscal propia; vacía, hereda la del
   plato.
5. Marca «Elegida por defecto» si el TPV debe traerla ya marcada. En un grupo de máximo 1, marcar otra
   desmarca la anterior; con otro máximo, no puede haber más opciones por defecto que el máximo.
6. Pulsa «Crear». Para cambiarla, **Editar**; para quitarla, **Borrar** (pide confirmación).
Entra: el grupo, nombre, nombre de comanda, suplemento, categoría fiscal propia, orden y si es por
defecto.
Sale: la opción (avisa: opción creada, cambiada o borrada). Borrarla la retira del catálogo: lo ya
pedido conserva su copia congelada, también en la comanda.
Si falla: si falta el nombre al pulsar «Crear» o «Guardar», el campo lo dice («Rellena este campo.»). Los dos están en gris mientras el negocio no haya dicho
todavía su moneda, porque el suplemento se lee en ella (sin ella, «150» yenes se guardaría como 15 000); hasta
entonces, salir del suplemento lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥150» o «-0,50 zł» no
salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella. Si la moneda no se puede
leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el motivo) y ofrece «Reintentar», que la
vuelve a pedir; en cuanto llega, el botón se enciende. Un
nombre vacío o repetido en el grupo, un suplemento que no es un importe, una categoría
fiscal que no existe en Impuestos o más opciones por defecto que el máximo salen junto a su campo; el del nombre,
el nombre de comanda, el suplemento, la categoría fiscal o el orden se quita en cuanto se corrige ese campo, aunque
otro diga lo mismo, y el de «Elegida por defecto», en cuanto se cambia ese interruptor, sin volver a guardar. Una
opción con categoría fiscal propia se cobra en una línea aparte, que no puede valer cero ni menos: «Una
opción con su propia categoría fiscal se cobra en una línea aparte: su suplemento tiene que ser mayor
que cero.». Un grupo admite hasta 100 opciones. Por el asistente, al añadir, cambiar o quitar una opción, un grupo
dicho por su nombre que vale para varios o para ninguno no saca tarjeta, y si antes del «sí» otro grupo encaja mejor con
lo dicho no se toca nada y sale la tarjeta nueva.
Implicados: SALE-F11, BASE-F97

### MODIFIER-F05 Enganchar un grupo a productos o categorías, y soltarlo
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Suplementos
Pasos:
1. Pulsa «Nuevo grupo» o, en la fila del grupo, **Editar**.
2. En «Se aplica a», marca en «Categorías» y en «Productos» los que lo llevan; para soltarlo de uno,
   desmárcalo. El mismo grupo puede colgar de muchos productos y categorías, y un producto puede llevar
   varios grupos: salen en el TPV por su Orden y su nombre.
3. Pulsa «Crear» o «Guardar»: primero se guarda el grupo y después a qué se aplica, que queda exactamente
   como lo marcaste, todo de una vez. Si eso falla tras crear el grupo, el formulario pasa a editar el grupo
   ya creado y dice por qué, con lo marcado tal cual para volver a guardar.
Entra: el grupo y las categorías y los productos de Inventario (por su id); por el asistente, también un solo
producto o una sola categoría, por su id, su nombre o su SKU.
Sale: los enganches hechos y soltados (avisa: enganche hecho o soltado, uno por cada uno). En el TPV, el
artículo pregunta sus grupos y los de **todas** sus categorías, cada grupo una sola vez.
Si falla: un producto o una categoría que no existe o está borrado, «Este producto no existe en este
hub.» o «Esta categoría ya no existe.», y no se engancha ni se suelta nada; si no se pueden leer las
categorías y los productos, el formulario lo dice bajo «Se aplica a» y el grupo se guarda sin tocar a qué se
aplica; por el asistente, un enganche que ya existe, «Este grupo ya se aplica ahí.». Por el
asistente, al aplicar o soltar un grupo, un grupo, un producto o una categoría dichos por su nombre que valen para
varios o para ninguno no sacan tarjeta, y si antes del «sí» otro encaja mejor con lo dicho no se aplica ni se suelta
nada y sale la tarjeta nueva. Un enganche a un producto o una
categoría ya borrados tampoco saca tarjeta («Este grupo no se aplica ahí.»): se suelta solo a los pocos segundos de
borrarse.
Implicados: INVENTORY-F01, INVENTORY-F06, MODIFIER-F09, BASE-F97

### MODIFIER-F06 Elegir las opciones al vender un artículo
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender
Pasos:
1. En el TPV, toca un artículo que tiene grupos (suyos o de cualquiera de sus categorías): se abre una
   hoja con su nombre. Sin grupos, el artículo entra directo.
2. Cada grupo dice su regla: «Elige N» si pide justo N, «Elige de N a M» si pide un mínimo y deja llegar a
   un techo, «Elige al menos N» si pide un mínimo sin techo, «Hasta N» si solo tiene techo, «Opcional» si
   no; cada opción lleva su suplemento con su signo, en la moneda del negocio, si no es cero («+1,00 €» en
   España) y las opciones por defecto ya salen marcadas.
3. Toca las opciones: en un grupo de una sola, tocar otra la cambia y tocar la misma la quita; en un grupo
   que se repite, cada opción va en su renglón, con su nombre entero, y cada toque suma uno al contador
   («× 2») que «−» resta; al llegar al techo, el siguiente toque avisa de que el grupo está completo.
4. Mientras un grupo obligatorio no esté completo, el botón dice «Elige una opción para continuar» y
   tocarlo lleva la hoja hasta ese grupo y lo señala. Con todo elegido, dice «Añadir · <precio>» con
   los suplementos ya sumados.
5. Pulsa «Añadir»: la línea entra con las opciones en el orden en que se tocaron y su precio.
Entra: los grupos y opciones de este artículo (servicio «grupos de un producto»).
Sale: la línea con las opciones elegidas; del TPV solo viajan las opciones, nunca su precio.
Si falla: un grupo sin opciones no se pregunta. Un grupo enganchado al producto y a su categoría sale
una sola vez. Si no se pueden leer los grupos, «No se han podido leer los suplementos de este producto.
Inténtalo de nuevo.» y no entra nada.
Implicados: SALE-F11, SALE-F42

### MODIFIER-F07 Cobrar el suplemento: precio y IVA
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Al añadir la línea (a una cuenta o a una venta directa), Ventas pide a Suplementos que **compruebe y
   valore** las opciones elegidas para ese artículo, con la sesión de quien vende.
2. Suplementos comprueba que cada opción es de un grupo de ese artículo, que cada grupo tiene entre su
   mínimo y su máximo y que nada se repite donde no se puede; devuelve cada opción con su precio de
   catálogo, sus nombres y su categoría fiscal.
3. Una opción sin categoría fiscal propia, o con la del plato, se suma al precio de la línea; una con
   otra categoría se cobra en una línea propia, hija de la del plato, con su tipo.
4. Ventas congela esa copia en la línea: cambiar o borrar la opción después no cambia lo que paga esa
   mesa.
5. Al cobrar, el tique nombra las opciones bajo el plato y cada opción con otra categoría fiscal sale como
   línea propia («+ Refresco»), por cada plato, con su base y su cuota: lo que dice la cuenta es lo que paga
   la tarjeta.
Entra: el artículo y las opciones elegidas, en orden.
Sale: las opciones con su precio, el total que se suma a la línea y cuáles van en línea propia; una opción
elegida dos veces cuenta dos; ninguna mueve stock.
Si falla: una opción que no es de ese artículo, «Esta opción no se ofrece con este producto.»; un grupo
por debajo de su mínimo, «Elige al menos N en «Grupo».»; por encima de su máximo, «Elige como mucho N en
«Grupo».»; una opción repetida donde no se puede, ««Opción» no se puede repetir.»; unos descuentos que
dejarían el plato por debajo de cero, «Estas opciones dejan el precio de «Plato» por debajo de cero.»; una
opción con suplemento en un artículo que se vende a peso o por medida, ««Artículo» se vende a peso o por
medida: no admite una opción con suplemento.»; una opción con categoría fiscal propia que se desactivó en
Impuestos, ««Opción» no se puede vender: su categoría fiscal no está activa en Impuestos.», hasta que se
reactive o se le elija otra. La línea no entra.
Implicados: SALE-F11, TAX-F21

### MODIFIER-F08 Que el suplemento salga en la comanda de cocina
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Al valorar las opciones (F07), Suplementos da también el **texto de cocina**: el nombre de comanda
   de cada opción (o el nombre, si no tiene), en el orden elegido, separados por «, ».
2. Ventas lo congela en la línea y lo manda con la comanda; Cocina lo pinta debajo del plato, en la
   pantalla de cocina («+QUESO, -CEBOLLA») y en el papel, una opción por renglón.
3. Renombrar o borrar la opción, o su grupo, después de pedirla no cambia lo que ya tiene cocina.
Entra: las opciones elegidas.
Sale: el texto de cocina («+QUESO, -CEBOLLA»).
Si falla: nada que no sea F07: si la valoración falla, la línea no entra.
Implicados: KITCHEN-F07, SALE-F20

### MODIFIER-F09 Soltar los grupos de un producto o una categoría que se borra
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Alguien borra un producto o una categoría en Inventario.
2. A los pocos segundos, Suplementos suelta los grupos que colgaban de él (avisa: enganche soltado, uno
   por grupo); los demás enganches del grupo se quedan.
Entra: el aviso de Inventario (producto borrado, categoría borrada).
Sale: los enganches soltados. Mientras el aviso llega, un enganche a algo borrado ya no sale en el formulario
del grupo ni se pregunta en el TPV.
Si falla: repetir el aviso no cambia nada; el borrado de un negocio nunca suelta los enganches de otro. Si el personal
de ERPlora recupera después el producto desde una copia aparte, sus grupos vuelven con él (MODIFIER-F10).
Implicados: INVENTORY-F04, INVENTORY-F07, INVENTORY-F34, MODIFIER-F10

### MODIFIER-F10 Recuperar los grupos de suplementos, y los de un producto o de una categoría, desde una copia aparte
Estado: hecho
Actor: el personal de ERPlora que administra la plataforma, cuando un negocio lo pide (BASE-F114)
Pantalla: ninguna de Suplementos: en el admin de Hubs, Copias aparte › «Recuperar en el negocio…», con **Grupos de
suplementos, Opciones de suplementos, Grupos de suplementos de categorías, Grupos de suplementos de productos** marcado
(lo está, como todo lo que se puede traer)
Pasos:
1. El personal recupera desde una copia aparte con **Grupos de suplementos, Opciones de suplementos, Grupos de
   suplementos de categorías, Grupos de suplementos de productos** marcado. Suplementos va siempre después de
   Inventario, se pida en el orden que se pida: una categoría o un producto eliminados que vuelven ya están vivos cuando
   se les enganchan sus grupos.
2. Primero, cada grupo de la copia que el negocio ya no tiene (lo borró, y borrarlo se lleva sus opciones y sus
   enganches, F03) se vuelve a crear como lo crea la pantalla de Suplementos (F02), con su nombre, su nombre en la
   comanda, su mínimo y su máximo, si una opción se puede repetir y su orden, y con sus opciones como las añade la hoja
   del grupo (F04), cada una con su nombre, su nombre en la comanda, su suplemento, su categoría fiscal propia, si sale
   elegida por defecto, su orden y sus alérgenos (F11). Vuelve como un grupo nuevo, con otro identificador, y en los pasos siguientes sus
   enganches de la copia se le hacen a ese: el que la recuperación trajo con su nombre.
3. Después, cada opción que en la copia tenía un grupo que el negocio conserva (el mismo, aunque lo renombrara, o el
   que trajo una recuperación anterior con su nombre) y que ese grupo ya no tiene, porque el negocio se la quitó (F04),
   se vuelve a añadir como la añade la hoja del grupo (F04), con su nombre, su nombre en la comanda, su suplemento, su
   categoría fiscal propia, su orden y sus alérgenos. Si en la copia salía elegida por defecto, vuelve elegida solo si el grupo tiene
   hueco: nunca se la quita a las que el negocio eligió. En un grupo de «elige una» que ya trae otra por defecto, o en
   uno que ya trae tantas como su máximo, vuelve sin elegir y su nota lo dice.
4. Cada grupo que en la copia colgaba de un producto vivo en ella y que el negocio ya no tiene enganchado a ese producto
   se vuelve a enganchar, como lo engancha la hoja del grupo (MODIFIER-F05): el producto vuelve a preguntar en el TPV
   sus salsas, su punto o sus extras. Un producto que el negocio ya no tenía en absoluto vuelve como uno nuevo, con
   otro identificador (INVENTORY-F01): sus grupos se enganchan a ese, el que la recuperación hizo con su SKU.
5. Antes, igual, cada grupo que en la copia colgaba de una categoría viva en ella y que el negocio ya no tiene
   enganchado a esa categoría: todos los productos de la categoría vuelven a preguntarlo. Una categoría eliminada
   vuelve siempre como una nueva, con otro identificador (INVENTORY-F07): sus grupos se enganchan a esa, la que la
   recuperación trajo con su nombre.
6. Recuperaciones cuenta aparte cada cosa: «Grupos de suplementos: se creó 1», «Opciones de suplementos: se creó 1»,
   «Grupos de suplementos de categorías: se crearon 2» y «Grupos de suplementos de productos: se crearon 2».
Entra: la copia aparte y lo que el negocio tiene hoy.
Sale: un grupo por cada uno que faltaba, con su aviso de grupo creado (`modifier.group.created`) y el de cada una de sus
opciones (`modifier.option.created`), una opción por cada una que le faltaba a un grupo que el negocio conserva, con su
aviso de opción creada (`modifier.option.created`), y un enganche por cada uno que faltaba, con su aviso de enganche
hecho (`modifier.link.attached`), todos hechos por la recuperación, así que no arranca ninguna automatización
(FLOW-F21); nada más. Las pantallas abiertas de Suplementos, el TPV y el reparto de Cocina ven al momento el producto
que vuelve, como vieron que se eliminaba; las de Suplementos y el TPV, también cada grupo que vuelve a colgar de una
categoría o de un producto.
Si falla: un enganche que el negocio aún tiene se queda como está, y no se repite uno cuyo grupo el negocio ya volvió a
enganchar a ese producto o a esa categoría: se queda el suyo, y pedirlo otra vez no engancha nada dos veces. Un grupo
que el negocio soltó a mano de un producto después de la copia también vuelve, como todo lo que el negocio ya no tiene
(BASE-F114). Lo que la hoja del grupo no acepta hoy no vuelve y Recuperaciones dice por qué, por el identificador del
enganche en la copia: un producto que sigue eliminado o que el negocio ya no tiene (no se recuperó Productos, o el
negocio ya hizo otro a mano con su SKU, que se queda con los grupos que él le enganchó) o un grupo que el negocio borró
y ya volvió a crear a mano con su nombre («not_found: …»). Ese grupo hecho a mano se queda como el negocio lo dejó, con
sus opciones y sus enganches: no se crea otro con su nombre ni se le añade ni engancha nada. Un grupo que el negocio
conserva, aunque lo renombrara, se queda con las opciones que tenga, cambiadas o no, y solo recupera las que le quitó;
no se repite una que el negocio ya volvió a crear con su nombre en ese grupo, sin importar mayúsculas: se queda la suya.
Una opción elegida por defecto que no cabe vuelve sin elegir, las del negocio siguen elegidas, y su cuenta lo dice
(«Opciones de suplementos: se creó 1, 1 con notas»), con la nota «volvió sin venir elegida por defecto: su grupo ya
viene con «Ketchup»» por el identificador de la opción en la copia. Una opción que la hoja del grupo no acepta hoy (su
categoría fiscal propia ya no está activa en Impuestos, o el grupo ya tiene 100 opciones) no vuelve y su motivo lo dice,
y tampoco vuelve ninguna a un grupo que el negocio borró y volvió a crear a mano («not_found: …»). Las opciones de un
grupo que vuelve entero en esa misma recuperación vuelven con él y no se cuentan dos veces: de esas, una que la hoja del
grupo no acepta hoy (su categoría fiscal propia ya no está activa en Impuestos) no vuelve: el grupo vuelve sin ella, su
cuenta lo dice («Grupos de suplementos: se creó 1, 1 con notas») y su ficha dice en «notas» qué opción y por qué, por el
identificador del grupo en la copia. Pedirlo otra vez no crea ningún grupo dos veces: el que trajo la recuperación ya es
del negocio. El producto que hizo una recuperación se reconoce por su SKU la hiciera esta u otra anterior: pedida otra
vez desde una copia anterior, le vuelve a enganchar los grupos que el negocio le soltó después, como a todo lo que ya no
tiene. Con las categorías es igual: una que sigue eliminada (no se recuperó Productos) o que el negocio ya volvió a
crear a mano con su nombre, que se queda con los grupos que él le enganchó, no recibe ninguno y Recuperaciones dice por
qué («not_found: …»); la que trajo una recuperación se reconoce por su nombre, la trajera esta u otra anterior.
Implicados: BASE-F114, INVENTORY-F01, INVENTORY-F07, INVENTORY-F34, MODIFIER-F05, MODIFIER-F09

### MODIFIER-F11 Declarar los alérgenos de una opción
Estado: hecho
Actor: propietario, administrador, responsable, asistente
Pantalla: Suplementos (hoja del grupo)
Pasos:
1. Abre el grupo y, en Opciones, pulsa «Añadir opción» o **Editar** en una. Debajo de «Elegida por defecto»
   sale el bloque «Alérgenos», con la nota «Marca los que añade esta opción al plato.» y los catorce alérgenos de
   declaración obligatoria, los mismos y en el mismo orden que en el formulario de un producto: Gluten, Crustáceos,
   Huevo, Pescado, Cacahuete, Soja, Leche, Frutos de cáscara, Apio, Mostaza, Sésamo, Sulfitos, Altramuces y
   Moluscos. En el alta no sale ninguno marcado.
2. Toca los que lleva la opción: «+Queso», Leche; «Salsa de mostaza», Mostaza. Cada toque marca o desmarca uno.
   Una opción que solo quita algo («Sin cebolla») o que no añade ningún ingrediente («Poco hecha») se deja sin
   marcar.
3. Pulsa «Crear» o «Guardar», como el resto de la opción. Un alérgeno marcado sin guardar pregunta antes de cerrar
   la ventana, como cualquier otro campo.
4. En la hoja del grupo, cada opción con alérgenos los dice debajo de su nombre: «Alérgenos: Leche», en el orden de
   la lista. Una opción sin alérgenos no lleva esa fila.
Entra: la opción; la lista de los catorce alérgenos.
Sale: la opción con sus alérgenos, en el mismo paso que el resto del formulario: o se guarda todo o nada (avisa:
opción creada o cambiada). Lo mismo se hace por el asistente o la API, con los mismos permisos: «marca leche en el
queso de Extras» pide antes la tarjeta de confirmación, que dice la opción con su grupo y los alérgenos por su
nombre. Un cambio vale para lo que se pida desde ese momento: una línea ya pedida conserva los alérgenos que tenía
(F12). Una opción que vuelve desde una copia aparte vuelve con sus alérgenos (F10).
Si falla: un alérgeno que no es de la lista se rechaza, también por el asistente o la API, y no se guarda nada
(«Ese alérgeno no es uno de los catorce de declaración obligatoria.»); en la ventana sale junto a su campo, como los
demás rechazos de la opción. Quien solo puede ver lee los alérgenos en la hoja del grupo, pero no tiene el
formulario.
Implicados: MODIFIER-F04, MODIFIER-F10, MODIFIER-F12, INVENTORY-F35

### MODIFIER-F12 Sumar los alérgenos de las opciones a los del plato
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender
Pasos:
1. En el TPV, toca un artículo que tiene grupos. En su hoja, debajo del nombre del artículo salen sus alérgenos
   y, debajo de cada opción que los tiene, los suyos: «+Queso» dice «Alérgenos: Leche». Una opción sin alérgenos no
   lleva esa fila.
2. Elige las opciones y pulsa «Añadir». La línea dice, debajo del nombre, «Alérgenos: …» con los del plato y
   los de cada opción elegida, juntos, sin repetir y en el orden de la lista de los catorce: una hamburguesa con
   Gluten y «+Queso» dice «Alérgenos: Gluten, Leche». Cuentan todas las opciones elegidas, también las que se cobran
   en una línea aparte. Un plato sin alérgenos con una opción que los tiene también lleva la fila.
3. Si el cliente avisó de una alergia marcada en la línea, el aviso «El plato lleva …» cuenta también los de las
   opciones: «+Queso» en el plato de un alérgico a la leche dice «El plato lleva Leche».
4. Envía la ronda: Cocina recibe los alérgenos de la línea ya sumados y los cruza con la alergia del cliente como
   con cualquier plato.
Entra: los alérgenos del producto (INVENTORY-F35) y los de las opciones elegidas (F11), que da la valoración de las
opciones (F07).
Sale: la línea con los alérgenos sumados y congelados al pedirla, como el suplemento: cambiar o borrar la opción, o
sus alérgenos, después no cambia lo que dice esa línea ni lo que lee Cocina. Los alérgenos no cambian el precio ni
el cobro, y no salen en el tique, en la factura ni en la cuenta impresa para la mesa (SALE-F40).
Si falla: si no se pueden valorar las opciones, la línea no entra, como con cualquier suplemento. Una opción nunca
quita un alérgeno al plato: «Sin queso» no quita la Leche de una hamburguesa que la declara, porque lo que declara el
producto es lo que lleva su receta y lo que se quita es una indicación para cocina; si el cliente es alérgico, se
marca su alergia en la línea.
Implicados: MODIFIER-F06, MODIFIER-F07, MODIFIER-F11, SALE-F11, SALE-F40, SALE-F41, KITCHEN-F32

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de la propia
persona) y la API, con las mismas reglas y los mismos permisos. Pensado para la voz: un grupo se nombra
por su id o su nombre («grupo Salsas»), una opción por su id o su nombre y su grupo («opción Sin cebolla
de Extras»), un producto por su id, su SKU o su nombre y una categoría por su id o su nombre. Si un
nombre casa con varios, se rechaza diciendo cuáles (409 `*_ambiguous`). Antes de cambiar nada, el asistente pide
confirmar con su tarjeta (BASE-F97), que nombra cada registro como lo nombran las pantallas, nunca por su id. Un grupo
dicho por su nombre al cambiarlo o borrarlo, al añadir, cambiar o quitar una de sus opciones o al aplicarlo a un
producto o una categoría o soltarlo de ellos se busca como lo buscará la acción (el mismo nombre antes que uno que lo contenga), y la tarjeta enseña el
grupo que se va a tocar, con su nombre entero («Grupo: Salsas picantes» cuando se dijo «salsa»). Si lo dicho vale para
varios grupos o para ninguno, no sale ninguna tarjeta: el asistente oye ««salsas» nombra varios grupos: Salsas dulces,
Salsas picantes. Di cuál.» y pregunta cuál, o «Este grupo no existe.». El «sí» vale solo para lo que enseñó la
tarjeta: si antes de confirmar alguien crea un grupo que encaja mejor con lo dicho («Salsa» cuando la tarjeta decía
«Salsas picantes»), no se toca nada y sale la tarjeta nueva. Una opción dicha por su nombre sale como la encuentra,
con su grupo («Opción: Alioli (Salsas picantes)» cuando se dijo «ali»), y si vale para varias o para ninguna, no sale
tarjeta y el asistente pregunta cuál (hub#1245). Si el grupo, la opción o el enganche llegan por su identificador junto al nombre de otro grupo,
la tarjeta no lee ni enseña ese nombre, que la acción no usa: dice el registro del identificador (hub#1250). Una
opción por su identificador se busca dentro del grupo que se diga a su lado, así que ese grupo sí sale. Al soltar un
grupo por el identificador del enganche, la tarjeta tampoco enseña el grupo, el producto ni la categoría cuyo
identificador llegue a su lado, que la acción no mira (hub#1278). Al aplicar o soltar un grupo, un producto dicho por
su SKU o su nombre y una categoría dicha por su nombre se buscan como los buscará la acción, y la tarjeta enseña el que
se va a tocar («Producto: Pizza» cuando se dijo «pizz»); si lo dicho vale para varios o para ninguno, no sale tarjeta
y el asistente pregunta cuál, y el «sí» vale solo para lo que enseñó: si antes de confirmar alguien crea uno que encaja
mejor con lo dicho, no se aplica ni se suelta nada y sale la tarjeta nueva. Si el producto, la categoría o el
enganche llegan por su identificador junto al nombre de otro producto o de otra categoría, la tarjeta no enseña ese
nombre, que la acción no usa: dice el del identificador (hub#1291).

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los grupos, con búsqueda, filtros (nombre, obligatorio), orden y páginas (hasta 100) | ver | F01 | `modifier.group.list` |
| Un grupo por su id o su nombre | ver | F03 | `modifier.group.get` |
| Las opciones, de un grupo o todas, con búsqueda y páginas | ver | F04, F07 | `modifier.option.list` |
| Una opción por su id o su nombre y su grupo, con la `label` con la que la nombra la tarjeta del asistente (BASE-F97): «Sin cebolla (Extras)» | ver | F04 | `modifier.option.get` |
| Los enganches, de un grupo, de un producto o de una categoría, con páginas | ver | F05 | `modifier.link.list` |
| Un enganche por su id, o por su grupo y su producto o categoría, con su `label`: «Salsas · Hamburguesa» | ver | F05 | `modifier.link.get` |
| Una categoría de Inventario por su id o su nombre, como la nombra la lista de enganches | ver | F05 | `modifier.category.get` |
| Las categorías y los productos de Inventario que no están borrados, cada producto con su SKU y cada uno marcado si un grupo ya se aplica a él (`linked`); sin grupo, ninguno marcado: lo que lee el formulario del grupo en «Se aplica a»; no es herramienta del asistente | ver | F05 | `modifier.link.catalog` |
| El grupo dicho al añadirle una opción o al aplicarlo: lo que lee la tarjeta del asistente para nombrarlo y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | ver | F04, F05 | `modifier.group.find` |
| El producto dicho al aplicar un grupo, igual | ver | F05 | `modifier.link.product` |
| La categoría dicha al aplicar un grupo, igual | ver | F05 | `modifier.link.category` |
| Los grupos con sus opciones de un producto (los suyos y los de todas sus categorías, una vez cada uno), cada opción con sus alérgenos | ver | F06, F11 | `modifier.group.for_target` |
| La comprobación y valoración de unas opciones elegidas para un producto: precio, nombres, categoría fiscal, alérgenos, total a sumar y texto de cocina | ver | F07, F08, F12 | `modifier.selection.resolve` |

Los grupos, un grupo, las opciones, los enganches y los grupos de un producto se pueden seguir en vivo.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea un grupo | gestionar | F02 | `modifier.group.create` |
| Cambia un grupo (lo que no se manda se queda) | gestionar | F03 | `modifier.group.update` |
| Borra un grupo con sus opciones y enganches | gestionar | F03 | `modifier.group.delete` |
| Añade una opción a un grupo, con sus alérgenos | gestionar | F04, F11 | `modifier.option.create` |
| Cambia una opción, también sus alérgenos (lo que no se manda se queda) | gestionar | F04, F11 | `modifier.option.update` |
| Borra una opción | gestionar | F04 | `modifier.option.delete` |
| Engancha un grupo a un producto o una categoría | gestionar | F05, F10 | `modifier.link.attach` |
| Suelta un grupo de un producto o una categoría | gestionar | F05 | `modifier.link.detach` |
| Deja a qué se aplica un grupo exactamente como dicen sus listas de categorías y productos, de una vez: engancha lo que falta, suelta lo que sobra y devuelve el grupo | gestionar | F05 | `modifier.link.replace` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Grupo creado, cambiado o borrado | F02, F03 | El grupo (`id`, `name`) | `modifier.group.created`, `.updated`, `.deleted` |
| Opción creada, cambiada o borrada | F04 | La opción, su grupo, su nombre y su suplemento | `modifier.option.created`, `.updated`, `.deleted` |
| Enganche hecho o soltado | F05, F09, F10 | El grupo y el producto o la categoría | `modifier.link.attached`, `.detached` |

### A qué reacciona

| Aviso | De | Qué hace | Servicio |
|---|---|---|---|
| Producto borrado (`inventory.product.deleted`) | Inventario | Suelta los grupos de ese producto (F09) | `modifier.link.drop_product` |
| Categoría borrada (`inventory.category.deleted`) | Inventario | Suelta los grupos de esa categoría (F09) | `modifier.link.drop_category` |

### Lo que necesita de otras apps

- **Inventario** (requisito): sus productos y categorías, a los que apunta cada enganche, y las
  categorías de cada producto, para saber qué grupos lleva en el TPV.
- **Impuestos** (requisito): la categoría fiscal propia de una opción.
- **De la plataforma**: la recuperación desde una copia aparte (BASE-F114), a la que Suplementos dice qué grupos, con
  sus opciones, y qué enganches a categorías y productos devuelve (F10).

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| Ventas | Pregunta los grupos de un artículo en el TPV y comprueba y valora lo elegido al añadir la línea (SALE-F11; «Contrato con Ventas») | `modifier.group.for_target`, `modifier.selection.resolve` |
| Cocina | No lee Suplementos: recibe de Ventas las opciones congeladas de cada línea (KITCHEN-F07; «Contrato con Cocina») | — |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver grupos, opciones y enganches; pedir los grupos de un producto y valorar una elección | sí | sí | sí | sí | `modifier.view` |
| Crear, cambiar y borrar grupos y opciones; enganchar y soltar | sí | sí | sí | no | `modifier.manage` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).

## Para quien lo mantiene

- Anatomía completa: `apps.py`, `models.py` (`ModifierGroup`, `ModifierOption`, `ModifierLink`),
  `migrations/`, `schemas/`, `queries/` (con `selection.py`, la valoración, y `copy_columns.py`), `services/`
  (un módulo por entidad, `recovery.py`, lo que vuelve de una copia aparte, `defaults.py`, las opciones por defecto, y
  `writes.py`, lo que comparten), `events.py`, `live.py`, `api.py`,
  `admin.py`, `locale/`, `frontend/` y un `tests/test_<fichero>.py` por fichero (`tests/test_services_<módulo>.py` en
  `services/`; lo de `recovery.py`, en `tests/test_recovery*.py`), más
  `tests/test_integration_inventory.py`, `tests/test_integration_tax.py`, `tests/test_integration_sale.py`
  (F06 y F07 contra Ventas: descuento, repetido, a peso e IVA al céntimo) y
  `tests/test_integration_kitchen.py` (F08, Ventas → relay → Cocina) con las apps reales,
  `tests/test_relay.py` (F09 por un tick real del relay del worker, con dos negocios) y
  `tests/test_concurrency.py` con dos sesiones de verdad.
- **`requires = ["inventory", "tax"]`**. `ModifierLink.product` y `ModifierLink.category` son claves
  ajenas a `inventory.Product` y `inventory.Category` (exactamente una de las dos, `CheckConstraint`);
  `ModifierOption.tax_category` es clave ajena a `tax.TaxCategory` (`PROTECT`: Impuestos no borra
  categorías). Los productos y categorías se buscan con `find_product`/`find_category` de Inventario
  (su `requires`), que ya excluyen lo borrado y dicen 409 `inventory.*_ambiguous` con los candidatos.
  Las tablas de Suplementos solo existen en un hub que la encendió, y el borrado físico de un producto desde
  el admin pasa por alto la relación con una tabla que ese hub no tiene (`base/tenancy/deletion.py`).
- **Unicidad en la base de datos**: nombre del grupo sin mirar mayúsculas (`Lower(name)`), nombre de la
  opción dentro de su grupo, y un enganche por grupo y producto o grupo y categoría. Las operaciones
  comprueban antes y, si dos escrituras chocan a la vez, la segunda recibe el mismo 409 (captura del
  `IntegrityError` en un savepoint; test con hilos y sesiones reales).
- **Reglas del grupo, también en la base de datos**: mínimo y máximo entre 0 y 50 y máximo 0 o mayor o
  igual que el mínimo (`CheckConstraint`). Las opciones por defecto: en un grupo de máximo 1, marcar
  una desmarca la otra (en la misma transacción, con la fila del grupo bloqueada); con otro máximo, no
  más que el máximo (409 `modifier.too_many_defaults`). Bajar el máximo por debajo de las que ya hay
  por defecto, el mismo 409.
- **Valoración (`modifier.selection.resolve`, sus pasos en `queries/selection.py`)**: la única puerta del precio.
  Para un producto vivo, sus grupos son los suyos y los de todas sus categorías vivas, sin repetir; un grupo sin opciones no
  se pregunta ni se exige. Comprueba pertenencia (409 `modifier.option_not_offered`), mínimo
  (`modifier.choice_below_min`), máximo (`modifier.choice_above_max`) y repetición
  (`modifier.option_repeated`), con el campo `option_ids`. `own_line` = la opción tiene categoría fiscal
  y no es la del producto; `folded_delta` = la suma de las que no van en línea propia; `own_lines` = una
  por opción en línea propia, con su cantidad por unidad del plato; cada elección lleva sus `allergens` (F12).
  Rechaza también un plato que quedaría
  por debajo de cero (`modifier.price_below_zero`) y cualquier suplemento en un artículo que no se vende
  por unidad (`modifier.priced_by_measure`). Hasta 100 elecciones por llamada.
- **`modifier.group.for_target` no pagina** a propósito: es la respuesta de un solo artículo, en una
  llamada (sin N+1 por grupo), acotada por las 100 opciones como mucho de cada grupo (409
  `modifier.group_full`). El resto de listas pagina (hasta 100); los empates de la columna se desempatan por
  nombre y por `id` en la dirección de la lista: en descendente es la ascendente leída al revés, empates
  incluidos (`base.ordering`). El catálogo entero de opciones por
  `sort_order` va antes por el orden y el nombre de sus grupos, en los dos sentidos. Lo fijan los
  `test_tied_*` de `tests/test_queries_groups.py` y `tests/test_queries_options.py`, con las filas creadas fuera de orden.
- **Dinero**: céntimos enteros con signo, entre −99.999.999 y 99.999.999. Una opción con categoría
  fiscal propia tiene que valer más de cero (422 en `price_delta`): su línea propia no puede valer cero
  ni menos. Lo comprueba la operación antes y la base de datos después
  (`modifier_option_own_line_positive`, que `_save` convierte en el mismo 422). En pantalla, el campo del
  suplemento lleva un botón ± porque el teclado decimal de un móvil no tiene el signo menos.
- **Bloqueos**: crear o cambiar una opción y enganchar un grupo bloquean antes la fila del grupo; borrar
  el grupo a la vez espera, o es esperado y entonces se dice (404), nunca un enganche a un grupo borrado
  que rompe el COMMIT (test con hilos). Lo que la escritura nombra de otra app (el producto o la
  categoría de un enganche, la categoría fiscal propia de una opción) queda retenido hasta su COMMIT con
  `held()` de Inventario (`FOR KEY SHARE`): su borrado a la vez, el «Borrar» del negocio o el del admin
  del Hub, espera; uno que ya estaba en curso se ve acabado y se dice como uno borrado antes (404 del
  producto o la categoría, 422 en `tax_category_key`), nunca un enganche a algo borrado ni un
  `IntegrityError` en el COMMIT (500).
- **`modifier.link.replace`** deja los enganches vivos del grupo como dicen sus dos listas en una sola transacción, con
  la fila del grupo bloqueada: suelta lo que sobra y engancha lo que falta con los mismos ayudantes que
  `modifier.link.detach` y `modifier.link.attach` (un aviso por enganche), retiene cada producto o categoría nuevo con
  `held()` en el orden de sus ids, como un movimiento de stock bloquea sus productos, para no esperarse en círculo, y,
  si uno no existe o está borrado, no cambia nada (404); `tests/test_concurrency_link_replace.py` lo prueba con
  sesiones de verdad. Un enganche a algo ya borrado no lo toca: lo suelta
  F09. `modifier.link.catalog` (`INTERNAL`) lee en una sola consulta por lista las categorías y los productos no
  borrados, por nombre, sin páginas, con `linked` del grupo dicho.
- **Borrar es borrar**: un grupo arrastra sus opciones y enganches por `CASCADE`; Ventas guarda su
  copia congelada. Un producto o categoría de Inventario se borra lógicamente y el relay del outbox del
  worker (`base/relay.py`, cada tick) entrega su aviso a `events.REACTIONS` (F09); mientras llega, los
  enganches a lo borrado se excluyen de toda lectura (`LIVE_LINK`).
- **Reacciones** (`events.REACTIONS`): `inventory.product.deleted` → `modifier.link.drop_product`,
  `inventory.category.deleted` → `modifier.link.drop_category`; como sistema (`modifier.system`, que
  ningún papel tiene), sin ruta, idempotentes. A `inventory.product.restored` no reacciona: lo que el borrado soltó
  vuelve desde la copia aparte (F10); `live.py` solo repinta con él.
- **Desde una copia aparte** (BASE-F114, F10): `recoverable_from_copy` de `apps.py` declara tres cosas, «Modifier
  groups», «Modifier groups of categories» y después «Modifier groups of products», cada una contada aparte.
  `queries.recovery.groups_in_copy` lee con su propio SQL cada grupo de la copia con sus opciones, y los alérgenos de cada
  opción solo si la copia tiene la columna (`queries/copy_columns.py`, `LATER_OPTION_FIELDS`, igual que
  `queries.recovery.options_in_copy`): una copia anterior devuelve sus opciones sin ellos y `reads_since` no sube; y
  `queries.recovery.groups_not_in_business` deja los que el negocio no tiene ni por id ni con su nombre (sin mirar mayúsculas: el
  nombre es único, `modifier_group_name_unique`), cada opción con la clave de su categoría fiscal propia (Impuestos nunca
  borra una). Los crea `modifier.group.recover` (permiso `modifier.system`, sin ruta ni herramienta del asistente):
  `create_group` y después `create_option` por cada opción, en una sola transacción; la opción que su alta rechaza
  (`InvalidPayload` o `Conflict`) se devuelve en `left_out` con su código y `OPTION_LEFT`, y el grupo vuelve sin ella.
  Las dos lecturas de enganches llevan además los grupos de la copia por su nombre (`queries.recovery.group_names_in_copy`,
  `copy_groups`), y `_not_hung` pone cada enganche en el grupo que hace del de la copia
  (`queries.recovery.groups_standing_for`: el mismo mientras el negocio lo tiene; si no, el de su nombre que trajo una
  recuperación, `base.recovery.brought_back`, y que no es ninguno de la copia; uno hecho a mano no hace de ninguno).
  `queries.recovery.category_links_in_copy` lee los `ModifierLink` de la copia que cuelgan de una categoría no borrada allí, con
  las categorías vivas de la copia por su nombre (`apps.inventory.queries.recovery.category_names_in_copy`), y
  `queries.recovery.category_links_not_in_business` pone cada uno en la categoría que hace de ella en el negocio
  (`apps.inventory.queries.recovery.categories_standing_for`, la misma pareja que los enlaces de productos a categorías de
  Inventario: la misma mientras vive; si no, la viva con su nombre que trajo una recuperación; una hecha a mano no
  recibe nada). `queries.recovery.links_in_copy` lee con su propio SQL los `ModifierLink` de la copia que cuelgan de un
  producto no borrado allí, con el SKU del producto allí, y
  `queries.recovery.links_not_in_business` pone cada uno en el producto que hace de él en el negocio
  (`apps.inventory.queries.recovery.products_standing_for`, la misma pareja que Tarifas: el mismo mientras vive; si no, el vivo
  con su SKU que hizo una recuperación, `base.recovery.brought_back`; uno hecho a mano con su SKU no recibe nada) y deja
  los que el negocio no tiene en su sitio (grupo y producto, el índice único `modifier_link_product_unique`; grupo y
  categoría, `modifier_link_category_unique`; un enganche nunca cambia de grupo ni de destino, así que el mismo enganche
  ya está en el suyo); las dos lecturas comparten `_links_in_copy` y las dos parejas `_not_hung`; la plataforma los crea
  con `modifier.link.attach` como la recuperación (`copy_recovery:<id>`), y lo que `attach` rechaza sale «sin crear»
  con su motivo. Pruebas: `tests/test_recovery.py`.
- **Asistente**: cada operación declara `ai` (descripción; en las escrituras, `risk`: `high` al borrar
  un grupo o una opción) y cada campo de `schemas/` su `description`. Los datos que ningún modelo
  nombra llevan además un `title` en inglés con su `es` en el catálogo de la app (`option` «Opción»,
  `tax_category_key` «Categoría fiscal propia», el nombre del formulario de opción): así los nombra la
  tarjeta de confirmación del asistente, nunca por el título que pydantic inventa del campo
  (`tests/test_integration_assistant.py`). `kitchen_name` también lleva el suyo, «Kitchen ticket name» /
  «Nombre en la comanda», el de los formularios de grupo y opción: el modelo lo llama «kitchen name», que solo
  queda para el admin de Django (hub#958). `expose_api` en las nueve consultas. Cada herramienta dice además sus
  `asks`, las frases en `en` y `es` con que una persona la pide (`live.E020`: Suplementos está en
  `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1092), con platos y opciones de ejemplo que ninguna otra app usa (pizzas,
  salsas, el punto de la carne; nunca «Café» ni «hamburguesa», que ya dicen las frases y sondas de Ventas), y los
  `SYNONYMS` del Hub (`base/assistant/relevance.py`) leen «predeterminada» como el `default` de una opción (nunca «por defecto»,
  que también es el de un turno o un umbral). Así consultar los grupos, las opciones y los enganches, engancharlos y
  soltarlos, y cambiar o borrar grupos y opciones desde el chat (MODIFIER-F03 a F07) llegan a su operación: las frases
  reales de la QA del asistente (`tests/e2e/qa/probes/*-es-modifier-2026-11-08.json`, del dueño y del empleado) quedan
  entre las 15 herramientas que ofrece el turno o, las de ver una asignación y ver un grupo, las encuentra la
  búsqueda de su tarea; una frase propia por herramienta solo llega con sus `asks`
  (`tests/test_assistant_asks.py`), también la de borrar un grupo «sin cambiar los pedidos antiguos», desde que live
  deja de leer «sin cambiar» como una orden de cambiar (ERPlora/live#60).
- **La tarjeta de confirmación del asistente** (BASE-F97) nombra cada registro que una escritura señala por su id con
  las marcas `refers` de `schemas/fields.py` (`A_GROUP`, `AN_OPTION`, `A_LINK`, `A_PRODUCT`, `A_CATEGORY`), leídas como quien
  pregunta: el grupo, el producto y la categoría por su nombre, la opción por su nombre y su grupo, porque dos grupos
  pueden tener una opción con el mismo nombre, y el enganche por su grupo y lo que engancha. El id lleva su título
  («Grupo», «Opción», «Se aplica a»), nunca «Registro». Sin persona detrás, sin permiso, con un id de otro negocio o
  con un enganche a algo borrado, el registro queda fuera, nunca su id (hub#672). Dicho por su nombre, el `group` se
  lee con la misma lectura con que lo comprueba su escritura: el de `GroupRefIn`, con `modifier.group.get`
  (`A_GROUP_BY_NAME`, un grupo no pertenece a nada: se busca solo por su nombre); el de `_OwningGroup` y `LinkIn`, con
  `modifier.group.find` (`A_GROUP_SAID`); el de `OptionRefIn`, como el grupo de su opción, con `modifier.option.get`
  (`A_GROUP_OF_AN_OPTION`, `within` `id` y `option`), y el de `LinkRefIn`, como el de su enganche, con
  `modifier.link.get` (`of_a_link`). Las ocho escrituras que toman un grupo por su nombre declaran su `check`
  (`base.assistant.cards.checked`): `modifier.group.update` y `modifier.group.delete`, `modifier.group.get`;
  `modifier.option.update` y `modifier.option.delete`, `modifier.option.get`; `modifier.link.detach`,
  `modifier.link.get` (su `id` es la opción o el enganche: `modifier.group.get` lo leería como el de un grupo);
  `modifier.option.create` y `modifier.link.replace`, `modifier.group.find`, y `modifier.link.attach`, `modifier.group.find`,
  `modifier.link.product` y `modifier.link.category` (hub#3364). Esas tres son consultas internas de
  `queries/said.py` (`INTERNAL`, sin herramienta ni ruta) que toman sus datos con los nombres de las escrituras
  (`group_id` y `group`, `product_id` y `product`, `category_id` y `category`: `base.E012` solo deja comprobar con
  lecturas de la app cuya entrada quepa en la de la escritura) y buscan con los mismos `find_group`, `find_product` y
  `find_category`; un producto o una categoría que no se dicen no buscan nada, porque se aplica a uno de los dos. Piden
  ver Suplementos: ninguna escritura de la app espera una aprobación, así que su tarjeta solo la ve quien puede
  cambiarlos, y quien ve Suplementos ya ve a qué se aplica cada grupo (`modifier.link.list`). Antes de dibujar la
  tarjeta, el turno busca cada registro como lo hará la escritura, un nombre que encaja con varios o con ninguno vuelve
  al modelo, y la huella de la tarjeta lleva el id de lo encontrado, así que el «sí» vale solo para ello (hub#1208,
  hub#1218; `tests/test_assistant_yes_for_its_card.py`, con el trinquete de las escrituras que comprueban y las que
  leen el grupo o la opción por su nombre). La marca lleva `as_said` (`base.schemas.assistant.names`, hub#1245): lo que
  la tarjeta no puede leer (sin persona, otro negocio) sale como se dijo. El `option` dicho por su nombre se lee con su
  grupo (`AN_OPTION_BY_NAME`, `within` `group_id` y `group`). Con ese
  `check`, `modifier.link.detach` por el asistente rechaza antes de la tarjeta un
  enganche a algo borrado (`modifier.link.get` solo lee `LIVE_LINK`); la operación lo sigue soltando por su id. Junto
  al id con que la escritura toma su registro en su lugar (el del grupo, la opción o el enganche, o `group_id`), la
  tarjeta deja sin leer el nombre (`base.schemas.assistant.unless_given`, hub#1250); el `group` de `OptionRefIn` solo junto a
  `group_id`, porque la opción por su id se busca en ese grupo (`UNLESS` de `tests/test_assistant_yes_for_its_card.py`).
  Junto al `id` del enganche, `modifier.link.detach` deja sin leer también `group_id`, `product_id` y `category_id`, que
  `detach_link` no mira (hub#1278; `UNLESS_BY_ID`, que recorre todo dato leído por id). El `product` y la `category` de
  `LinkIn` se leen por sus palabras con `modifier.link.product` y `modifier.link.category` (`A_PRODUCT_SAID`,
  `A_CATEGORY_SAID`), los mismos `find_product` y `find_category` de `services.links._target`; los de `LinkRefIn`, como
  los de su enganche (`of_a_link`, con `name_of` hacia su propio id, para que Automatizaciones los junte con él y no con
  el `id` del enganche, que lee la misma consulta). Se dejan sin leer junto a `product_id` o `category_id` y, al
  soltar, también junto al `id` del enganche (hub#1291; `UNLESS_OF_A_TARGET`, por la marca con `unless_marked`).
- **Administrador de Django con CRUD completo** (PLAN §17), solo en `hubs.erplora.com` y para
  el staff: lo que guarda no pasa por las operaciones ni deja aviso, y no aplica sus reglas propias (las
  opciones por defecto dentro del máximo, las 100 opciones por grupo); la base de datos sí le rechaza
  nombres repetidos, un máximo por debajo del mínimo, una opción con IVA propio que no vale más de cero y
  enganches vacíos, dobles o repetidos.

- **Páginas** (`frontend/`): `pages/GroupsPage.vue` (la tabla, `useLiveList` en ventanas de hasta 100),
  `components/GroupSheet.vue` (la hoja: `modifier.group.get` vivo y una sola `DataTable`, las opciones, en modo
  servidor con `useServerTable` y `useLiveList` de `@erplora/ui/components`),
  `GroupFormModal` (con `GroupAppliesToFields`: «Categorías» y «Productos», dos `ion-select` múltiples que leen
  `modifier.link.catalog` al abrir; al guardar, primero el grupo y después, si cambió lo marcado,
  `modifier.link.replace`), `OptionFormModal` (con el `MoneyInput` de `@erplora/ui` con signo, `signed`, y el `Combo`
  de Impuestos), `PageNotices`; la búsqueda del `Combo` llama a la operación de Impuestos (`lib/pickers.ts`), nunca
  a sus modelos. Icono: `lucide:sliders-horizontal`, mientras `ion:options-outline` espera en
  `UI-REQUESTS.md`. Pruebas: Vitest por fichero, `tests/e2e/modifier-groups.spec.ts` (F01 a F05) contra
  Inventario e Impuestos reales y `tests/e2e/modifier-till.spec.ts` (F06 a F09) contra Inventario,
  Impuestos, Ventas y Cocina reales, con el relay del outbox corrido como lo corre cada tick.

### Contrato con Ventas

Lo que Ventas hace con Suplementos (SALE-F11, hecho; Suplementos no toca `apps/sale`).
Ventas **no requiere** Suplementos: llama a sus servicios por nombre (`call_app`), con la sesión de
quien vende, y sin Suplementos activo una línea con opciones se rechaza con su propio código
(`sale.modifier_unavailable`) y una sin opciones entra como siempre. El TPV solo pregunta los grupos con
Suplementos encendida y el permiso de verla (hub#1121); el empleado lo tiene, y cobra con su propia sesión
(hub#1219, `tests/test_integration_sale.py`).

1. **La hoja del TPV** (MODIFIER-F06): al tocar un artículo, `modifier.group.for_target` con
   `product_id`. Sin grupos, la línea entra directa. Con grupos, la hoja: regla por grupo («Elige N» con
   mínimo = máximo, «Elige de N a M» con mínimo ≥ 1 y un techo mayor, «Elige al menos N» con mínimo ≥ 1 sin
   techo, «Hasta N» opcional con techo, «Opcional»; `ruleOf` de `apps/sale/frontend/lib/modifierChoice.ts`,
   hub#143), opciones con su suplemento si no es 0, `is_default` ya marcadas, en los grupos con
   `allow_repeat` una opción por renglón con su contador y su «−», y «Añadir» desactivado («Elige una opción
   para continuar») mientras un grupo esté fuera de su mínimo y máximo.
2. **Añadir la línea** (`sale.order.add_line` y las líneas de `sale.sale.complete` y `sale.order.open`):
   un campo nuevo `option_ids` (lista de UUID en el orden de elección, hasta 100). En la misma
   transacción, `modifier.selection.resolve` con `product_id` y `option_ids`; sus 409 llegan a quien
   vende tal cual (con `fields.option_ids`). **Se llama SIEMPRE** que Suplementos esté activo, también
   con `option_ids` vacío: es lo que rechaza una línea sin un grupo obligatorio cuando llega por la API
   o el asistente, que no pasan por la hoja (probado: vacío y grupo obligatorio → 409
   `modifier.choice_below_min`).
3. **Congelar en la línea** la respuesta: por cada `picks[]`, `option_id`, `group_id`, `group_name`,
   `name`, `kitchen_name`, `price_delta`, `tax_category_key` y `own_line`, en el orden recibido; las
   `own_lines` y el `kitchen_text`. El precio unitario de la línea suma `folded_delta`. Lo que mande el navegador como
   precio del suplemento se ignora. Una cuenta abierta cobra lo congelado, aunque la opción cambie o se
   borre después.
4. **Al cobrar**, cada elemento de `own_lines` sale como línea hija de la del plato, con su
   `price_delta` como precio unitario y la categoría fiscal de la opción (sin producto ni stock); su
   cantidad es `quantity` (por unidad del plato) **por la cantidad de la línea del plato**: dos
   hamburguesas con un refresco cada una son una hija de 2; la misma opción elegida dos veces es una sola
   hija con `quantity` 2, no dos hijas. Siempre vale más de cero: Suplementos lo impide al guardar la
   opción, también en la base de datos.
   Decisión (`market-decision`): Square, Toast, Lightspeed, Clover y Revo multiplican el modificador por
   la cantidad del artículo y agrupan las repeticiones de una opción en una cantidad; ninguno factura un
   modificador por línea con independencia de cuántos platos lleva.
5. **El dinero que Suplementos ya garantiza** y Ventas no tiene que volver a comprobar:
   - `folded_delta` nunca deja el plato por debajo de cero: `price + folded_delta < 0` es 409
     `modifier.price_below_zero` (un «Sin carne −5,00 €» sobre un plato de 3,00 € no entra; a 0 sí, un
     plato gratis es un precio). Así `unit_price` nunca es negativo (es un entero positivo en Ventas y
     una línea negativa no cabe en un tique de VeriFactu).
   - Un artículo que no se vende por unidad (unidad o unidad de precio distinta de `ud`, o
     `price_quantity` distinto de 1: el jamón por kilo, los tornillos a 0,37 € el ciento) no admite
     ninguna opción con suplemento, ni sumada ni en línea propia: 409 `modifier.priced_by_measure`.
     Ventas valora esas líneas por su cantidad (`price_ratio`), y +1,00 € sobre 0,350 kg cobraría
     0,35 €. Las opciones gratis («loncheado») sí entran.
6. **El tique** (Impresión, `items[].modifiers`): los nombres comerciales (`name`) de la línea, sin
   importe, porque el suplemento ya está dentro del precio de la línea.
7. **La comanda** (`sale.order.fired`): cada línea lleva su `kitchen_text` congelado como
   `modifiers` (ver «Contrato con Cocina»).
8. **Dividir y juntar cuentas** mueven la línea con su copia congelada; no se vuelve a valorar.

Casos cubiertos: la hamburguesa con queso cobra 8,00 + 1,00 € y no 8,00 €; lo que vale la cuenta y lo que cobra la caja son el mismo número; la
opción con otro IVA sale en línea hija y base + cuota cuadran en las dos; una opción sin categoría propia
sigue siendo una sola línea (`apps/sale/tests/test_integration_modifier.py`); el descuento, el repetido, el
plato a peso y el IVA de cada suplemento al céntimo, tres platos con queso y refresco: 27,15 € al 10 %
(base 24,68 €, cuota 2,47 €) y 6,15 € al 21 % (base 5,08 €, cuota 1,07 €)
(`apps/modifier/tests/test_integration_sale.py`).

### Contrato con Cocina

Cocina **no lee** Suplementos (KITCHEN-F07, hecho). Ventas congela en cada línea lo que Suplementos dio
al valorar —cada opción con su `kitchen_name` (el nombre de comanda, o el nombre si no hay), en el orden
elegido, y el `kitchen_text` («+QUESO, -CEBOLLA»)— y lo manda con la ronda (`sale.order.fired`); el relay
del worker la entrega a Cocina (`kitchen.ticket.receive`), que guarda en el plato la lista de nombres de
comanda y la pinta debajo del nombre: en la pantalla separada por «, » y en el papel una por renglón
(hub#1156, hub#1138). Renombrar o borrar la opción, o su grupo, después de pedirla no cambia lo que lee
cocina (`tests/test_integration_kitchen.py`).

### Los alérgenos de una opción

F11 y F12 están `hecho`. La lista es la de la plataforma (`base.allergens`: su tipo, su comprobación y sus
esquemas `AllergensIn`, `AllergensPatchIn` y `AllergensOut`), la misma que declara un producto de Inventario
(INVENTORY-F35) y que leen Ventas y Cocina; `apps.py` declara sus nombres (`choices`) para la tarjeta del asistente.
`ModifierOption.allergens` (migración `0002_option_allergens`, con `db_default` para el código de antes) la guardan el
alta y la edición de la opción, y la devuelven `modifier.option.get` y `.list`, `modifier.group.for_target` y cada
elección de `modifier.selection.resolve`; la recuperación desde una copia aparte la trae. El formulario de la opción
la marca con `AllergenSelect` y la hoja del grupo la dice con `AllergenRow`, los dos de `@erplora/ui`, como Inventario y
Ventas. La hoja de suplementos del TPV, que es de Ventas, dice los de cada opción con la misma `AllergenRow`, y Ventas
suma a la línea los de las opciones elegidas al pedirla y los congela con el resto de la copia del suplemento (SALE-F40).

### Lo que NO hace, a propósito

- No guarda más alérgenos que los catorce de declaración obligatoria ni «puede contener trazas» en una opción (F11),
  igual que un producto; y una opción no quita alérgenos al plato (F12): lo que se quita es una indicación para
  cocina, y la alergia del cliente se marca en la línea.
- No tiene variantes de producto ni stock ni coste por opción (descontar ingredientes es otra cosa).
- No hace menús a precio cerrado: eso es Menús.
- No cobra ni factura por sí misma: Ventas pone el dinero.
- No pinta la hoja del TPV ni la comanda: son de Ventas y Cocina.

### Lo que queda fuera

- **Suplementos de un servicio** (peluquería: «+ tratamiento de keratina»): pide enganchar a servicios
  de la app Servicios, que hoy no es requisito; la vertical de esta app es el restaurante.
- **«Agotado» por opción y activar o desactivar un grupo sin borrarlo** (Square): hoy se retira
  borrando la opción o soltando el enganche.
- **Precio de la opción distinto por producto** (Toast «size-based pricing»).

### Lo que la ventana de ayuda no enseña

La ayuda del Hub publica el primer apartado hasta su primer `###`, el resumen de cada pestaña (lo que va antes de su
primer `####`) y, de cada flujo hecho en una pestaña o en una de sus ventanas, su título, sus pasos y «Si falla», sin
nombres de código, incidencias ni ids de flujo (`tests/test_help_workbooks.py`). Por eso la hoja del grupo y los
formularios son ventanas (`####`) de **Suplementos**: MODIFIER-F04, F05 y F11 se publican en esa pestaña. MODIFIER-F06
y F12 se hacen en el TPV de Ventas, y F07 a F10 los hace el sistema o el personal de ERPlora: ninguno sale en esta
ayuda. Lo que esas partes dejaron de decir, y quien mantiene Suplementos necesita:

- El aviso bajo un campo se quita al corregir ese campo, aunque otro diga lo mismo (hub#888: MODIFIER-F02 y F04), y el
  de «Elegida por defecto», al cambiar ese interruptor (hub#1437, F04).
- Sin la moneda del negocio, el suplemento se deja como se escribió hasta que llega (hub#945) y la ventana ofrece
  «Reintentar» si no se puede leer (hub#938), en F04.
- Lo que se cambia, se borra o se suelta por el asistente sigue la tarjeta de confirmación de BASE-F97 (F03, F04 y
  F05), y un enganche a algo ya borrado lo suelta MODIFIER-F09.
