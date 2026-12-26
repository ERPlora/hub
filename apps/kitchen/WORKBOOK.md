# Workbook — Cocina (app)
Prefijo: KITCHEN
Alcance MVP: restaurante
Estado de la app: completa (2026-10-21)
Lo que no entra todavía: ver «Lo que queda fuera». Las dos piezas que Cocina pone en el TPV (el botón
«Enviar comanda» con su urgencia y la hoja «Comandas de la cuenta») están en la pantalla «Vender» de
Ventas, con las operaciones de aquí (KITCHEN-F18–F20).

> Manual de usuario y especificación de la app `kitchen`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Cocina recibe cada ronda que el camarero envía desde el TPV, antes de cobrar, y la convierte en una
**comanda**: la enseña en una pantalla de cocina legible a un metro (la **Pantalla**), reparte sus
platos entre **estaciones** (plancha, barra, postres…), deja que cada estación los marque **listos** y
que el pase los **entregue**, y guarda un **historial** de lo que se hizo.

### Quién la usa y qué hace cada uno

- El **empleado** de cocina o de sala (cocinero, camarero): marca platos listos, los recupera, entrega,
  marca urgente una ronda y envía rondas desde el TPV. Solo cambia estados.
- El **responsable**: además cancela y borra comandas, gestiona las estaciones y el enrutado de
  productos y categorías, y guarda los ajustes de la pantalla.
- El **administrador** y el **propietario**: todo.

Cocina no sabe qué es una mesa ni un cliente: recibe una **etiqueta** («Mesa 4»; sin etiqueta, la
tarjeta dice el tipo: «En sala», «Para llevar», «A domicilio») que pinta e imprime tal cual. No cobra,
no descuenta stock y no lleva recetas.

Lo que se hace en sus pantallas se puede pedir también al asistente (por voz o por texto, con los permisos de quien
habla). Antes de una acción, el asistente pide confirmar con su tarjeta (BASE-F97), que nombra cada registro como lo
nombran las pantallas, nunca por su identificador: la comanda como titula el tablero su tarjeta, por su destino (o su
tipo) y su número corto («Comanda: Mesa 4 · #0012»), los platos uno a uno por su nombre («Platos: Hamburguesa, Tortilla»), la estación por su nombre («Estación: Plancha»), el producto y
la categoría por su nombre, la cuenta del TPV por su título («Cuenta: Terraza 2») y cada línea de la ronda por su
plato; el tipo de comanda y su prioridad, con sus palabras («Para llevar», «Urgente»). Lo que quien pregunta no puede
ver, o lo que ya no existe, no sale. Una comanda, una estación, un producto o una categoría dichos con palabras
(también el producto de cada plato de una comanda a mano) se buscan como los buscará la acción, y la tarjeta enseña lo
que encuentra, entero («Comanda: Barra a mano · #0023» cuando se dijo «Barra»; «Estación: Barra y cafés» cuando se dijo
«barra»; «Producto: Café con leche» cuando se dijo «leche»). Si lo dicho vale para varios o para ninguno, no sale
ninguna tarjeta: el asistente oye cuáles encajan, o que no existe, y pregunta cuál. El «sí» vale solo para lo que
enseñó la tarjeta: si antes de confirmar otro encaja mejor con lo dicho, no se toca nada y sale la tarjeta nueva.

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó.

- **Estaciones de preparación, vista de pase (todas las estaciones), marcar listo por plato y por
  comanda, «urgente» después de enviar**:
  [Toast — flujo KDS](https://doc.toasttab.com/doc/platformguide/platformKDSWorkflowUsingCourses.html).
  Los cursos con retener y lanzar no se adoptan (fuera del MVP).
- **Un plato anulado en el TPV se ve en cocina, tachado**:
  [Toast — anulaciones](https://doc.toasttab.com/doc/platformguide/adminVoidingOrders.html).
- **Completar un plato suelto o la comanda entera, y la vista de completadas**:
  [Square KDS](https://squareup.com/help/us/en/article/8171-complete-orders-with-square-kds).
- **Cada toque hace avanzar el plato; semáforo de dos tiempos que cuenta desde que se envió**:
  [Lightspeed K-Series KDS 2.0](https://k-series-support.lightspeedhq.com/hc/en-us/articles/22708154090267-Using-the-Kitchen-Display-System-2-0).
- **La comanda pasa sola a la siguiente etapa cuando se tacha el último plato**:
  [Odoo — pantalla de preparación](https://www.odoo.com/documentation/18.0/applications/sales/point_of_sale/preparation.html).
- **Una estación deja de ver una comanda en cuanto termina su parte; el pase («Todas») la sigue
  viendo entera** (Toast prep stations, Square KDS por estación, Fresh KDS): decisión de mercado.
- **Cada tableta recuerda su estación** (Toast, Square y Fresh configuran cada pantalla a una
  estación): decisión de mercado.
- **Imprimir el pase al marcar listo, apagado de fábrica; un solo interruptor de sonido con volumen
  y tono de una lista cerrada** (Toast, Fresh KDS, MobiPOS).
- **Lo que va solo a impresora no espera a que nadie lo marque**, y **cobrar no para la cocina**
  (Toast, Lightspeed K, Odoo, LS Central, Simphony): al cobrar sale lo que nadie va a marcar.
- **La comanda nombra a quien atiende la cuenta («Atiende» del TPV) y, si es «Yo», a quien la envía**
  (decisión de mercado del 21/10/2026). Así el pase sabe a quién llamar,
  aunque esa persona no entre en la app.
  - Los TPV de sala nombran al camarero dueño de la cuenta o de la mesa:
    [Toast](https://support.toasttab.com/en/article/Why-Aren-t-Server-Names-Showing-on-Kitchen-Tickets)
    siempre imprime al camarero, la cuenta es de quien la abre y al traspasarla
    [reenvía la comanda](https://doc.toasttab.com/doc/platformguide/adminTransferringOrders.html);
    [TouchBistro](https://cdn.touchbistro.com/help/articles/using-the-kds) pone al camarero de la mesa,
    que se [traspasa](https://cdn.touchbistro.com/help/articles/table-options);
    [Loyverse](https://help.loyverse.com/help/kitchen-display-system) pone al camarero del ticket;
    [Square](https://community.squareup.com/t5/Questions-How-To/Changing-Employee-Name-on-Printed-Tickets/td-p/273546)
    imprime el nombre del camarero de su ficha del equipo.
  - Los TPV de mostrador ponen a quien la toma o tiene la sesión, que en sala suele ser la misma persona:
    [Clover](https://community.clover.com/answers/4424/view.html),
    [Qamarero](https://qamarero.com/comandero-digital/),
    [Odoo (módulo de camarero)](https://apps.odoo.com/apps/modules/17.0/pos_waiter_name) y la guía de
    [Square en español](https://squareup.com/es/es/townsquare/restaurant-order-taking).
    De ahí sale el respaldo de «Yo».
  - [Lightspeed K](https://k-series-support.lightspeedhq.com/hc/articles/4403006478107) deja elegir los
    campos del ticket.
  - Es lo que promete el propio TPV en «Quién atiende esta cuenta».
- **La comanda dice la mesa donde está hoy su cuenta**: el KDS nombra la comanda por la mesa de su cuenta
  ([Toast — lo que enseña la comanda en el KDS](https://doc.toasttab.com/doc/platformguide/adminUnderstandingOrderInfoAppearsKDSTickets.html))
  y pasar la cuenta a otra mesa le cambia la mesa a la cuenta entera
  ([Toast — traspasar cuentas](https://support.toasttab.com/en/article/Transferring-Items-Checks-and-Payments)).
  Así, la comanda en marcha de una cuenta que se pasa a otra mesa, se junta con otra o se vuelve a sentar dice
  la mesa nueva; la Servida o Cancelada se queda con la que tenía, que es donde fue.

## Antes de empezar

- Al encender Cocina se encienden con ella **Ventas** e **Inventario**. **Mesas** y **Clientes** no
  hacen falta: sin Mesas, la comanda lleva la etiqueta de la cuenta o su tipo.
- Para que salga papel hace falta **Impresión** con una impresora activa de la función «Cocina» (o
  «Barra») dada de alta (PRINTING-F04). Sin Impresión, o sin ninguna impresora activa de esa función,
  Cocina funciona solo con la pantalla: no manda nada a la cola de impresión y la campana no avisa.
- Configuración inicial, paso a paso:
  1. En **Cocina → Estaciones**, crea las estaciones reales (Plancha, Barra, Postres) con su destino
     (pantalla, papel o ambos) y su impresora (KITCHEN-F01).
  2. En la ventana de cada estación, elige en «Categorías que recibe» las categorías que van a ella y, en
     «Productos sueltos», los productos que deban ir a ella aunque su categoría vaya a otra (KITCHEN-F04).
     Lo que no tenga estación sale en la pantalla bajo «Sin estación» y por la impresora de cocina.
  3. En **Cocina → Ajustes**, ajusta los avisos ámbar y rojo, el sonido y, si se quiere, el pase en
     papel. Si en la cocina nadie va a marcar nada en la pantalla, apaga «La cocina trabaja con la
     pantalla» (KITCHEN-F26).
  4. En la tableta de la cocina abre **Cocina → Pantalla**, elige su estación, pulsa «Pantalla
     completa» y toca la pantalla una vez para que el navegador deje sonar el aviso (KITCHEN-F16).
  5. Envía una ronda de prueba desde el TPV y comprueba que cada plato sale en su estación.

## Pantallas

### Pantalla
El tablero de la cocina: una tarjeta por comanda que se cocina, con sus platos, la espera en color y quién la
atiende. Arriba eliges la vista («Comandas», «Listas» o «Resumen») y, si hay platos de varias estaciones, la tuya,
que la tableta recuerda. Toca un plato para marcarlo listo, «Listo» para la tarjeta entera y «Servida» cuando sale;
en «⋮» están «Marcar urgente» y «Recuperar». Se pone al día sola, sin recargar.

#### Detalle
Menú **Cocina → Pantalla**. El tablero de cocina. Una sola barra arriba, fija al desplazar: las tres
vistas en pestañas con su contador («Comandas» y «Listas»; «Resumen» sin contador), el botón «Pantalla completa»
y, si en las comandas en marcha hay platos de más de una estación, los botones de estación («Todas»,
cada estación por su nombre y con su color, y «Sin estación»). La estación elegida se recuerda en ese
dispositivo. Debajo, una rejilla de tarjetas de columnas iguales, tantas como quepan (una sola en el móvil, sin
desplazamiento lateral). Cada tarjeta: a la izquierda, el tipo en un icono, la etiqueta («Mesa 4»; sin etiqueta, el
tipo) y «Camarero: <nombre>» (nada si nadie del equipo envió la ronda, como la de un pedido online); a la derecha, el reloj, la espera en palabras con su icono («En tiempo», «Aviso» o
«Retraso») y el número corto «#0012»; debajo, el estado («Por preparar», «En preparación» o «Lista») y las marcas
«Urgente», «VIP», «Alergia», «Ronda N» (desde la segunda) y «Pedido online» si su cuenta la abrió un pedido online
(ONLINE_ORDER-F08). Los platos con la cantidad grande («2×»; uno al peso,
con su unidad: «0,35 kg»), el nombre, la alergia del cliente en un bloque rojo, sus suplementos en negrita, la nota
en cursiva, en «Todas» la estación con su
color, «Solo papel» si la estación es solo de papel y, a la derecha, un icono con su estado (por preparar, en
preparación, listo o anulado); los platos de un menú, junto a una raya bajo la cabecera del menú, que dice cuántos
platos lleva («2 platos») y al tocarla marca listos sus platos. Un plato listo sale tachado y atenuado. Un plato
anulado en el TPV sale tachado, con «Anulado» y el motivo en rojo, y no
responde al toque. Al pie, según el permiso y el estado, la acción principal a todo el ancho («Listo» mientras se
cocina con platos por hacer, «Servida» cuando está lista) y, a su derecha, «⋮», que abre las demás: «Marcar urgente» /
«Quitar urgente» y «Recuperar»; sin ninguna de ellas no hay «⋮». Todo se pulsa bien con el dedo en una tableta. La
franja superior de la tarjeta va en verde, ámbar o rojo según el tiempo desde que se envió. Vacía: «No hay comandas en marcha.» (Comandas), «No hay nada esperando a
recoger.» (Listas), «No queda nada por cocinar.» (Resumen). Cargando: «Cargando la pantalla…» sobre tarjetas
grises. Error:
«No se pudo cargar la pantalla de cocina» con «Reintentar». Un fallo al pedir papel deja «No se ha
podido imprimir el pase. Revisa la impresora de la estación.» o «No se ha podido imprimir el aviso de
urgencia. Avisa a cocina de viva voz y revisa su impresora.» hasta que una impresión posterior salga
bien. Estos avisos, y el de una acción rechazada, salen encima de la barra de las vistas, y el tablero sube hasta
ellos aunque esté desplazado. Se actualiza sola con cada cambio, sin recargar.

### Comandas
Todas las comandas, la más nueva primero, con su número, su destino, su tipo, su prioridad, su estado, sus platos y
su total. Búscalas por número o por destino y fíltralas por tipo, prioridad o estado. Desde cada fila la lanzas, la
marcas lista, la recuperas, la sirves, la reimprimes o la cancelas; al tocarla ves su detalle. «Nueva comanda» crea
una a mano, para lo que no pasa por el TPV.

#### Detalle
Menú **Cocina → Comandas**. Tabla de todas las comandas, la más nueva primero, 50 por página (otro
tamaño se elige al pie):
Comanda (el número corto y el destino: «#0013 Mesa 9»), Tipo, Prioridad, Estado, Platos (en palabras:
«2 platos»), Total (en la moneda del negocio, la de su país) y Enviada; buscador «Buscar comanda o destino…» (por número y etiqueta), filtros por Tipo, Prioridad y
Estado (cada uno, una lista con sus palabras: «En sala», «Urgente», «Por preparar»…). En una pantalla estrecha es la
misma tabla: la comanda y sus acciones se quedan, las demás columnas salen una a una (primero el tipo; las últimas,
el estado y la hora de envío) y se ven al abrir la fila con su flecha. Acciones por fila, solo icono: «Lanzar», «Lista», «Servida»,
«Recuperar» y «Cancelar» (en el menú «⋮», con confirmación y motivo opcional); solo salen las que el
perfil puede hacer y se esconden las que el estado no admite. Tocar una fila abre su detalle: los
platos con la alergia del cliente, su menú, sus suplementos, su estación y su estado. El detalle tiene su propia
dirección: al recargar o al abrir su enlace, también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la
pantalla; arriba, junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado», y el
atrás lo cierra y deja la lista como estaba. El enlace de una comanda que ya no existe dice «Esa comanda no existe en
este negocio.» y deja la lista. «Nueva comanda» abre el panel
(a pantalla completa en el móvil) con Tipo, Destino, Notas y sus platos (producto del catálogo, cantidad y nota;
«Añadir plato», su +), y «Crear comanda». Vacía: «Sin comandas.». Cargando: el esqueleto de la tabla. Error de carga: el de la
tabla con reintento; un rechazo de una acción sale en su diálogo o en un aviso que flota, sin mover la tabla, y uno del alta,
dentro del panel.

### Estaciones
Las estaciones de tu cocina (plancha, barra, postres…), cada una con su color, lo que recibe, dónde sale lo suyo (en
la pantalla, en papel o en las dos) y por qué impresora. Con «Añadir estación» creas una; en cada fila la cambias o la
eliminas. En la ventana de cada estación eliges las categorías y los productos que van a ella: lo que no tiene
estación sale en «Sin estación» y por la impresora de cocina.

#### Detalle
Menú **Cocina → Estaciones**. Una sola tabla, que llena la pantalla: Estación (con su color), Recibe (las
categorías que van a ella, por su nombre, y cuántos productos sueltos: «Bebidas, Cafés y 2 productos»; «—» si no
recibe nada; es la primera columna que se esconde cuando no cabe), Destino («Pantalla y papel», «Solo pantalla»,
«Solo papel»), Impresora (la función —«Cocina», «Barra»— y, si se eligió, la impresora concreta), En curso (platos
por hacer de esa estación) y Activa («Sí»/«No»); buscador «Buscar estación…». «Añadir estación»
abre el panel con Nombre («p. ej. Plancha»), Color, Destino, Función de impresora, Impresora («La impresora de su
función» o una de las impresoras activas de Impresión; la que la estación ya tenía y Impresión no tiene sale como
«<nombre> (no está en Impresión)»), «Categorías que recibe», «Productos sueltos» y Activa. Sin impresoras para
elegir, debajo de Impresora sale «Añade una impresora en Impresión para elegirla.», y si no se han podido leer,
«No se han podido cargar las impresoras. Cierra y vuelve a abrir la ventana.». Las dos selecciones son múltiples
y ofrecen las categorías y los productos del catálogo de Inventario, cada producto con su SKU («Hamburguesa (HAM-01)»),
porque dos productos pueden llamarse igual; la opción que hoy va a otra estación lo dice («Bebidas · en Barra»). Mientras el catálogo carga, esperan; si no se ha podido leer, debajo sale «No se ha podido
cargar el catálogo. Cierra y vuelve a abrir la ventana.». Por fila: «Editar» (también tocando la fila) y
«Eliminar», que pregunta «¿Eliminar «<nombre>»?». Vacía: «Sin estaciones.». Cargando: el esqueleto.
Error: el de la tabla con reintento; cada rechazo dentro de su formulario o de su diálogo. Las
acciones solo salen a quien puede gestionar estaciones (responsable, administrador, propietario).
Una estación se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

### Historial
Lo que ha pasado en la cocina, lo último primero: qué se hizo, en qué comanda y con qué plato, quién y cuándo.
Busca por el número de la comanda o por palabras de sus notas, filtra por acción («Recibida», «Lista»,
«Cancelada»…) y ordena por acción o por cuándo.

#### Detalle
Menú **Cocina → Historial**, título «Historial de cocina». Tabla de lo que pasó en cocina, lo último
primero, 50 por página (otro tamaño se elige al pie): Acción, Comanda (el número), Plato, Quién (el
nombre de la persona o, si no tiene, lo que va antes de la @ de su correo, nunca el correo entero, o el de
la API key; «Sistema» si no lo hizo una persona: Cocina sola o una automatización), Notas y Cuándo (fecha y
hora del negocio). Buscador «Buscar comanda o
notas…» (un trozo del número o palabras de las notas); filtro de acción con las mismas palabras de la columna («Recibida», «Creada», «Lanzada»,
«Lista», «Plato listo», «Plato recuperado», «Plato anulado», «Servida», «Recuperada», «Cancelada»,
«Urgente», «Urgencia quitada», «Reimpresa», «Borrada»). Vacía: «Sin actividad reciente en cocina.». Cargando: el esqueleto. Error:
el de la tabla con reintento.

### Ajustes
Cómo trabaja la pantalla de cocina: el cronómetro, a los cuántos minutos una tarjeta pasa a ámbar y a rojo, el
sonido al entrar una comanda (con su volumen y su tono), si sale el pase en papel al marcar lista, si la cocina
trabaja con la pantalla y el tipo de comanda de entrada. Solo la ve quien puede guardar los ajustes.

#### Detalle
Pestaña **Cocina → Ajustes** (solo para quien puede guardarlos: responsable, administrador,
propietario). «Mostrar cronómetro», «Aviso ámbar (minutos)», «Aviso rojo (minutos)», «Semáforo de
color», «Sonar al entrar una comanda», «Volumen del sonido (0-100)», «Tono del sonido» («Campanilla»,
«Timbre», «Zumbador»), «Imprimir el pase al marcar listo», «La cocina trabaja con la pantalla» y
«Tipo de comanda por defecto» («En sala», «Para llevar», «A domicilio»), con «Guardar» (solo se puede
pulsar cuando algo cambió; al guardar, «Ajustes guardados.») y «Probar sonido». Cargando: «Cargando ajustes…». Error:
«No se pudieron cargar los ajustes.» con reintento; un rechazo al guardar, bajo el formulario con el
campo marcado.

## Estados de cada pantalla

| Pantalla | Cargando | Vacía | Error |
|---|---|---|---|
| Pantalla | «Cargando la pantalla…» | «No hay comandas en marcha.» · «No hay nada esperando a recoger.» · «No queda nada por cocinar.» | «No se pudo cargar la pantalla de cocina» + Reintentar |
| Comandas | esqueleto de la tabla | «Sin comandas.» (con búsqueda: «Sin resultados») | el de la tabla + Reintentar |
| Estaciones | esqueleto de la tabla; en la ventana de una estación, sus dos selecciones esperan al catálogo | «Sin estaciones.» (con búsqueda: «Sin resultados») | el de la tabla + Reintentar; el del catálogo, debajo de sus selecciones |
| Historial | esqueleto de la tabla | «Sin actividad reciente en cocina.» | el de la tabla + Reintentar |
| Ajustes | «Cargando ajustes…» | — | «No se pudieron cargar los ajustes.» + Reintentar |

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| KITCHEN-F01 | Crear una estación | hecho |
| KITCHEN-F02 | Editar, renombrar o desactivar una estación | hecho |
| KITCHEN-F03 | Eliminar una estación | hecho |
| KITCHEN-F04 | Mandar productos y categorías a una estación (y quitarlos) | hecho |
| KITCHEN-F05 | Recibir la ronda que envía el TPV | hecho |
| KITCHEN-F06 | Un menú del día en la comanda | hecho |
| KITCHEN-F07 | Notas de cada plato | hecho |
| KITCHEN-F08 | La comanda sale en papel en cada estación | hecho |
| KITCHEN-F09 | Reimprimir una comanda | hecho |
| KITCHEN-F10 | Ver el tablero de cocina | hecho |
| KITCHEN-F11 | Marcar platos listos | hecho |
| KITCHEN-F12 | Recuperar lo marcado por error | hecho |
| KITCHEN-F13 | Entregar lo que está listo | hecho |
| KITCHEN-F14 | Marcar urgente una ronda desde la pantalla de cocina | hecho |
| KITCHEN-F15 | Ver cuánto queda por cocinar | hecho |
| KITCHEN-F16 | Sonar al entrar una comanda | hecho |
| KITCHEN-F17 | Imprimir el pase al marcar lista | hecho |
| KITCHEN-F18 | Enviar la ronda desde el TPV, normal o urgente | hecho |
| KITCHEN-F19 | Seguir las comandas de la cuenta desde el TPV | hecho |
| KITCHEN-F20 | Marcar urgente una ronda desde el TPV | hecho |
| KITCHEN-F21 | Mover una comanda desde la lista de Comandas | hecho |
| KITCHEN-F22 | Cancelar una comanda | hecho |
| KITCHEN-F23 | Crear una comanda a mano | hecho |
| KITCHEN-F24 | Borrar una comanda | hecho |
| KITCHEN-F25 | Consultar el historial de cocina | hecho |
| KITCHEN-F26 | Ajustar la pantalla de cocina | hecho |
| KITCHEN-F27 | Cerrar las rondas al cobrar la cuenta entera | hecho |
| KITCHEN-F28 | Retirar las rondas de una cuenta eliminada o unida a otra | hecho |
| KITCHEN-F29 | Anular un plato ya enviado con aviso a cocina | hecho |
| KITCHEN-F31 | Dar a Caja las comandas que siguen en marcha | hecho |
| KITCHEN-F32 | Resaltar la alergia del cliente en la tarjeta y en el papel | hecho |

### KITCHEN-F01 Crear una estación
Estado: hecho
Actor: responsable, administrador
Pantalla: Estaciones
Pasos:
1. Pulsa «Añadir estación»: se abre el panel.
2. Escribe el nombre («p. ej. Plancha») y elige el color, el destino («Pantalla y papel», «Solo
   pantalla», «Solo papel»), la función de impresora («Cocina» o «Barra») y la impresora: «La impresora
   de su función» o una de las impresoras activas de tique de Impresión (las desactivadas y la de folio A4
   no salen).
3. Pulsa «Crear estación»: el panel se cierra y la estación sale en la tabla, «Activa: Sí», «En
   curso: 0».
Entra: lo que escribe quien la crea.
Sale: la estación (avisa: estación creada). Una estación nueva no recibe nada hasta que se le eligen
categorías o productos, en su misma ventana (KITCHEN-F04): lo que se envía sin enrutar sale en «Sin estación».
Pedida al asistente, al crearla dice que aún no le llega nada y se ofrece a enrutarle los productos o las
categorías.
Si falla: el rechazo sale dentro del panel; el motivo de un campo, debajo de él, y se quita en cuanto se
corrige ese campo, aunque otro diga lo mismo. Un nombre que ya tiene otra estación viva se rechaza
(«Ya hay una estación con ese nombre. Elige otro nombre.»); el de una eliminada vuelve a estar libre.
Una impresora que el negocio no tiene (escrita por la API o pedida al asistente) se rechaza bajo su campo,
con las que hay: «Impresión no tiene ninguna impresora activa llamada «Kitchen». Elige una de estas: Barra,
Cocina 2; o déjalo vacío para imprimir en la impresora de su función.» (sin ninguna, «Impresión no tiene
ninguna impresora activa para elegir. Déjalo vacío o añade antes la impresora en Impresión.»); al asistente,
antes de enseñar su tarjeta. Con Impresión apagada no hay impresoras que elegir ni nada que comprobar: la
estación guarda la impresora que se le da. Quien no puede gestionar estaciones no ve el botón.
Implicados: KITCHEN-F02, KITCHEN-F03, KITCHEN-F04, KITCHEN-F08, PRINTING-F04

### KITCHEN-F02 Editar, renombrar o desactivar una estación
Estado: hecho
Actor: responsable, administrador
Pantalla: Estaciones
Pasos:
1. Toca la fila (o «Editar»): se abre «Editar estación · Plancha». Esa ventana tiene su propia dirección:
   con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Cambia el nombre, el color, el destino, la impresora, «Activa» o lo que recibe.
3. Pulsa «Guardar»: la tabla se actualiza.
Entra: la estación y lo que cambia.
Sale: la estación cambiada (avisa: estación cambiada). Desactivarla hace que los platos que se envíen
después busquen la estación de su categoría y, si no hay, salgan «Sin estación». Lo ya enviado no cambia
de estación ni de destino; el nombre y el color que pinta la pantalla sí son los vivos.
Si falla: dentro del formulario, cada motivo bajo su campo hasta que se corrige ese campo, aunque otro
diga lo mismo. Un nombre repetido se rechaza; guardar una estación que otro
dispositivo acaba de eliminar dice que ya no existe. Una impresora que el negocio no tiene se rechaza como al
crearla, con las que hay; cambiar otra cosa de una estación cuya impresora ya no está en Impresión la guarda sin
tocar su impresora. El enlace de una estación que ya no existe dice «Esa estación no existe en este negocio.» y deja la
lista; a quien no puede gestionar las estaciones, su dirección le dice «Sin acceso».
Implicados: KITCHEN-F01, KITCHEN-F04, KITCHEN-F10, PRINTING-F04

### KITCHEN-F03 Eliminar una estación
Estado: hecho
Actor: responsable, administrador
Pantalla: Estaciones
Pasos:
1. En la fila, «Eliminar»: sale «¿Eliminar «Plancha»?» con «La estación sale de la lista y deja de
   recibir comandas. Las comandas ya enviadas la conservan en su historial.».
2. Pulsa «Eliminar estación».
Entra: la estación.
Sale: la estación retirada (no se borra) y su nombre libre (avisa: estación eliminada).
Si falla: con productos o categorías enrutados a ella, o con platos suyos por hacer, se rechaza con
«Esta estación no se puede eliminar: tiene productos o categorías enrutados, o platos por hacer.
Pásalos antes a otra estación.», dentro del diálogo.
Implicados: KITCHEN-F01, KITCHEN-F04, KITCHEN-F10

### KITCHEN-F04 Mandar productos y categorías a una estación (y quitarlos)
Estado: hecho
Actor: responsable, administrador
Pantalla: Estaciones
Pasos:
1. Abre la estación: toca su fila (o «Editar»), o pulsa «Añadir estación» para una nueva.
2. En «Categorías que recibe» marca las categorías del catálogo de Inventario que van a ella y, en «Productos
   sueltos», los productos que deban ir a ella aunque su categoría vaya a otra. La opción que ya va a otra
   estación lo dice («Bebidas · en Barra»); al marcarla, un aviso debajo dice «Bebidas deja de ir a Barra».
3. Desmarca lo que ya no va a ella: el aviso dice que esa categoría pasa a «Sin estación» o que ese producto
   irá por su categoría o a «Sin estación».
4. Pulsa «Guardar» (o «Crear estación»): la ventana se cierra y la columna Recibe lo enseña.
Entra: la estación y los productos y categorías de Inventario.
Sale: lo que recibe la estación, exactamente como quedó en la ventana (avisa: enrutado cambiado, por cada producto
o categoría que cambia, a la estación que lo recibe y a la que lo pierde). Una categoría o un producto va a una sola estación: marcarlo en otra lo quita de
la que tenía. «Guardar» guarda primero la estación y después lo que recibe. Solo afecta a lo que se envíe después. Al enviar, cada
plato va a la estación de su producto; si no tiene, a la que recibe cualquiera de sus categorías de Inventario
(si varias tienen estación, gana la primera por nombre); si no, «Sin estación», que se ve en la pantalla y sale por la impresora de cocina. Una bebida
enrutada a una estación de barra sale por la impresora de la barra; si su cuenta no tiene título ni
canal, la comanda es «En sala», nunca «Para llevar».
Si falla: marcar algo nuevo en una estación inactiva (también si se desactiva en la misma ventana) se rechaza
dentro del formulario antes de guardar nada («Esa estación está desactivada: actívala o elige otra.»); quitarle lo
que recibe sí se puede. Si la estación se guarda y lo que recibe se rechaza, el formulario lo dice («La estación se
ha guardado; lo que recibe, no: …») y lo que queda por guardar es solo lo que recibe; al crearla, la ventana pasa a
editarla («Editar estación · Plancha»). Un producto, una categoría o una
estación que no existe también se rechaza. Si alguien lo borra en ese mismo
momento, el enrutado se rechaza igual o se guarda antes del borrado: nunca da error. Pedido al asistente, un
producto, una categoría o una estación dichos con palabras que valen para varios o para ninguno no sacan tarjeta:
el asistente pregunta cuál.
Implicados: KITCHEN-F01, KITCHEN-F05, KITCHEN-F08, INVENTORY-F04, INVENTORY-F06, INVENTORY-F07, INVENTORY-F27

### KITCHEN-F05 Recibir la ronda que envía el TPV
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. El camarero envía la ronda (KITCHEN-F18) o Ventas la envía sola (por el asistente o la API); la
   que envía Ventas sola llega a Cocina un momento después, sin que nadie haga nada.
2. Cocina abre una comanda con el número del día (`AAAAMMDD-NNNN`, el día del negocio, en su
   zona horaria), la ronda de la cuenta, la etiqueta de la cuenta («Mesa 4»), el tipo, la prioridad y el
   camarero: su nombre o, si no tiene ninguno, lo que va antes de la @ de su correo, nunca el correo
   entero (BASE-F119); una comanda guardada antes con el correo también se lee así. La ronda que envía un pedido
   online sin que la toque nadie del equipo (ONLINE_ORDER-F07) no nombra camarero, salvo el que atiende la cuenta.
3. Cada línea que no es un servicio es un plato, en el orden de la cuenta, mandado a su estación
   (KITCHEN-F04); un menú, un plato por cada plato elegido (KITCHEN-F06). Las líneas de servicio no se
   cocinan.
4. La comanda aparece en la pantalla «Por preparar», suena (KITCHEN-F16), sale en papel
   (KITCHEN-F08) y la app instalada muestra su aviso del sistema, que abre Cocina al tocarlo.
5. Si después su cuenta se pasa a otra mesa (TABLE-F15), se junta con otra (TABLE-F16) o se vuelve a
   sentar (TABLE-F24), también después de dividirla (TABLE-F17), la comanda en marcha dice el título nuevo
   de la cuenta («Mesa 9») en la pantalla, en «Comandas» y para el asistente («marca urgente lo de la mesa
   9»), sin recargar. Si se le quita la mesa (TABLE-F13), la comanda en marcha deja de decirla: sin otro
   título, dice su tipo («En sala»). Una comanda Servida o Cancelada se queda con el título que tenía.
Entra: de Ventas, las líneas enviadas de la cuenta (su ronda, su hora de envío, su producto, su
cantidad, su nota, sus suplementos, su categoría y, si es un menú, sus platos), el título de su cuenta y,
cuando el envío lo hace Cocina, la prioridad, el canal y quién envía.
Sale: la comanda «Por preparar» con sus platos y «Recibida» en el Historial, a la hora del envío
(avisa: comanda recibida).
Si falla: una ronda de solo servicios no abre comanda. Lo que se envió antes de que existiera Cocina en
el negocio no aparece. Una misma ronda nunca abre dos comandas, aunque llegue dos veces. Ningún fallo de
aquí bloquea al camarero. Si la cuenta no tiene título, la comanda dice el nombre que se dio al enviarla
(«Recoge Ana»), si se dio uno. Si sus platos acabaron en dos cuentas (una cuenta dividida), la comanda sigue a la cuenta
que la envió (o a la que quedó, si se juntó con otra) mientras tenga alguno de sus platos; si todos pasaron
a otra cuenta, sigue a esa, y si pasaron a dos cuentas nuevas de títulos distintos, se queda con el suyo.
Implicados: SALE-F20, KITCHEN-F04, KITCHEN-F06, KITCHEN-F07, KITCHEN-F08, KITCHEN-F16, KITCHEN-F18, BASE-F119,
TABLE-F13, TABLE-F15, TABLE-F16, TABLE-F17, TABLE-F24

### KITCHEN-F06 Un menú del día en la comanda
Estado: hecho
Actor: empleado
Pantalla: Pantalla
Pasos:
1. En el TPV, añade un menú eligiendo un plato de cada tanda y pulsa «Enviar comanda».
2. En la tarjeta sale la cabecera del menú (su nombre de cocina o, si no tiene, su nombre) con cuántos
   platos lleva («2 platos»; «1 plato» si es uno) y, debajo, junto a una raya, cada plato elegido con la
   cantidad multiplicada por los menús pedidos.
3. Cada plato va a la estación de su propio producto o, si no tiene, a la que recibe cualquiera de sus categorías,
   nunca a la del menú: cada estación ve solo sus platos, con la misma cabecera encima.
4. Toca un plato para marcarlo listo, o toca la cabecera del menú para marcar listos de una vez sus
   platos que quedan en pantalla; el resto de la comanda no cambia.
5. En el papel de cada estación sale la cabecera del menú y, sangrados debajo, sus platos.
Entra: de Ventas, el menú tal como se pidió: sus platos elegidos (cada uno con su producto, su
categoría y sus suplementos, que salen debajo del plato como en KITCHEN-F07: SALE-F42), su nombre de cocina,
cuántos menús y la nota del menú, que sale en cada uno de sus platos.
Sale: un plato por cada plato del menú, cada uno en su estación, que se marca listo y se entrega por
separado; el importe del menú cuenta una sola vez en el total de la comanda (avisa: comanda recibida).
Si falla: un plato del menú que es un servicio no se cocina ni sale; un menú cuyos platos son todos
servicios no abre comanda. El TPV no deja añadir un menú sin elegir nada ni al que le falta una tanda
obligatoria, así que nunca llega vacío ni a medias. Anular el menú en el TPV tacha todos sus platos. Lo ya enviado no cambia aunque
el menú cambie después.
Implicados: SALE-F12, SALE-F20, SALE-F42, COMBO-F11, KITCHEN-F04, KITCHEN-F08, KITCHEN-F29

### KITCHEN-F07 Notas de cada plato
Estado: hecho
Actor: empleado
Pantalla: Pantalla
Pasos:
1. En el TPV, elige los suplementos del plato («+QUESO», «sin cebolla», el punto) y, si hace
   falta, escribe una nota en la línea; después envía la ronda.
2. En la tarjeta, debajo del nombre del plato salen sus suplementos en negrita, separados por comas y en
   el orden en que se eligieron, y debajo la nota en cursiva.
3. En el papel salen igual: cada suplemento en su renglón, sangrado bajo el plato, y después la nota.
Entra: de Ventas, los suplementos elegidos con su nombre de cocina (si no tiene, su nombre), la nota de
la línea y, si la línea va invitada, el motivo.
Sale: los suplementos y la nota congelados en el plato: cambiar el catálogo después no cambia esta
comanda.
Si falla: una alergia escrita solo en la nota sale como cualquier nota; la que el camarero marca en la línea
sale aparte, antes de los suplementos. Un suplemento que se cobra en una línea aparte (otro IVA)
sale igual bajo su plato.
Implicados: SALE-F11, SALE-F13, SALE-F20, MODIFIER-F08, KITCHEN-F08

### KITCHEN-F08 La comanda sale en papel en cada estación
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Al recibir la ronda, Cocina pide a Impresión una hoja por impresora: los platos de cada estación
   que no es «Solo pantalla», por su función («Cocina», «Barra») o por la impresora concreta de la
   estación; un plato sin estación, por «Cocina». Si ninguna impresora activa tiene esa función (y la
   estación no nombra una impresora concreta), no pide hoja: esos platos se ven solo en la pantalla.
   Vale igual para la ronda que envía el camarero (KITCHEN-F18) y para la que Ventas envía sola, que se
   imprime cuando llega a Cocina.
2. La hoja lleva la etiqueta (con «· Pedido online» detrás si su cuenta la abrió un pedido online), el número, la
   ronda, el camarero y cada plato con su cantidad («2x»; uno al
   peso, con su unidad: «0.35 kg»), sus suplementos (uno por renglón) y su nota, y los platos de un menú
   sangrados bajo su cabecera (KITCHEN-F06, F07); si la ronda va urgente, `!! URGENTE !!`.
3. La hoja sale entera en el idioma del negocio, mande quien mande la ronda, porque la leen los cocineros:
   lo que escribe Cocina («En sala», `!! URGENTE !!`, la alergia de KITCHEN-F32) y lo que pone la impresora
   del dispositivo («COCINA», «Camarero», «Hora», «DUPLICADO»). Vale igual para su copia (KITCHEN-F09), el
   pase (KITCHEN-F17) y el papel de anulación (KITCHEN-F22, F29).
Entra: los platos con el destino y la impresora congelados al recibir.
Sale: un trabajo por impresora en la cola de Impresión, una sola vez aunque se pida dos veces: la ronda
que envió Cocina no vuelve a imprimirse cuando le llega el aviso de Ventas.
Si falla: nunca bloquea al camarero. Sin Impresión, o sin ninguna impresora activa de la función de
sus platos, no sale papel, no se manda nada a la cola y no se avisa (la cocina trabaja con la
pantalla); vale también para el pase y el aviso de urgencia. Si Impresión rechaza el trabajo, la comanda sigue en la pantalla y se puede reimprimir
(KITCHEN-F09); en el TPV, el camarero ve «Comanda N enviada a cocina, pero no se imprimió. Revisa la
impresora de cocina en Impresión.» (KITCHEN-F18).
Implicados: KITCHEN-F05, KITCHEN-F06, KITCHEN-F07, KITCHEN-F09, KITCHEN-F18, SALE-F20, PRINTING-F04, PRINTING-F10, PRINTING-F18

### KITCHEN-F09 Reimprimir una comanda
Estado: hecho
Actor: empleado, responsable
Pantalla: Comandas
Pasos:
1. En la fila, «⋮ → Reimprimir». Una comanda cancelada no lo tiene: lo que le quedaba ya salió en su vale de
   anulación.
2. Sale otra hoja por cada impresora de sus platos, marcada como copia. Una comanda que nunca salió en
   papel sale como su primera hoja, sin «copia».
3. Lo dice un aviso que flota y se va solo, sin mover la tabla: «Enviado a Cocina.» (con varias impresoras, sus
   nombres). Si ahora ningún dispositivo imprime una de ellas, el aviso dice que la copia espera en la cola de esa
   impresora hasta que el que está junto a ella esté encendido y dado de alta en Impresión → Dispositivos («En la
   cola de Cocina, pero ahora ningún dispositivo está imprimiendo: …»), nunca «Enviado a …». Pedida al asistente,
   dice lo mismo: nunca que se ha impreso una copia que espera.
Entra: la comanda Por preparar, En preparación, Lista o Servida.
Sale: trabajos nuevos en la cola de Impresión (cada reimpresión es un trabajo distinto).
Si falla: «No se pudo imprimir la comanda:», seguido del motivo que da Impresión; sin Impresión, o
sin ninguna impresora activa de la función de sus platos, «Ninguna impresora imprime esta comanda:
activa Impresión y añade una impresora de cocina o de barra activa.» y no se manda nada a la cola. Una
comanda cancelada pedida al asistente o por la API no se reimprime: «Esa comanda está cancelada: no hay nada que
reimprimir.», y no se manda nada a la cola.
Implicados: KITCHEN-F08, KITCHEN-F21, KITCHEN-F22, PRINTING-F11

### KITCHEN-F10 Ver el tablero de cocina
Estado: hecho
Actor: empleado, responsable
Pantalla: Pantalla
Pasos:
1. Abre **Cocina → Pantalla**. En una tableta, «Pantalla completa» deja solo el tablero en la
   pantalla, sin el menú del Hub; otro toque («Salir de pantalla completa») lo devuelve.
2. Arriba, las pestañas «Comandas», «Listas» y «Resumen». En «Comandas» están las que se cocinan: primero las urgentes, después las VIP y después el resto,
   la más antigua primero dentro de cada grupo. Con tantas en marcha que no caben todas, se enseñan las
   primeras de ese orden, el número de la pestaña las cuenta todas y un aviso lo dice: «Se enseñan las primeras
   comandas: 120 de 225.»; al salir una, entra la siguiente. En «Listas» pasa igual.
3. Si hay platos de más de una estación, elige la tuya: «Todas» enseña todos los platos (el pase);
   una estación enseña solo sus platos y solo las comandas que aún tienen algo suyo por hacer; «Sin
   estación», los platos sin enrutar. La elección se recuerda en ese dispositivo: al volver, su botón sale
   marcado y a la vista en la fila, aunque haya más estaciones de las que caben o la tuya no tenga nada en
   marcha.
4. La franja de cada tarjeta pasa de verde a ámbar al llegar a «Aviso ámbar» y a rojo al llegar a «Aviso
   rojo», contando desde que se envió, y junto al reloj lo dice en palabras: «En tiempo», «Aviso» o «Retraso»
   (el reloj y la palabra, en ámbar o en rojo). Sin «Semáforo de color» la franja queda gris y no dice la
   espera; sin «Mostrar cronómetro» no hay reloj, pero sí la espera.
Entra: las comandas Por preparar, En preparación y Listas con sus platos; los ajustes; los nombres y
colores vivos de las estaciones.
Sale: nada; solo enseña. Los botones de cada tarjeta se ven enteros y se pulsan bien con el dedo en una
tableta.
Si falla: «No se pudo cargar la pantalla de cocina» con «Reintentar», un botón de tamaño normal. Sin
permiso de cambiar comandas, la pantalla es de solo mirar: sin botones y los platos no responden.
Implicados: KITCHEN-F11, KITCHEN-F12, KITCHEN-F13, KITCHEN-F14, KITCHEN-F15, KITCHEN-F16, KITCHEN-F26

### KITCHEN-F11 Marcar platos listos
Estado: hecho
Actor: empleado, responsable
Pantalla: Pantalla (también el asistente: «marca lista la mesa 4»)
Pasos:
1. Toca un plato cuando esté hecho: se tacha y su icono pasa a listo.
2. O toca la cabecera de la tarjeta, o «Listo»: se marcan los platos de esa tarjeta que se ven en tu
   pantalla y siguen por hacer (en una estación, solo los suyos).
3. El primer plato marcado pasa la comanda a «En preparación». Cuando no queda ningún plato por hacer,
   de ninguna estación, la comanda pasa a «Lista»: sale de «Comandas» y aparece en «Listas».
Entra: los platos de la tarjeta.
Sale: cada plato listo (avisa: plato listo; Historial «Plato listo»), la comanda empezada («Lanzada»)
o lista («Lista»); con el pase encendido, sale en papel (KITCHEN-F17).
Si falla: dos cocineros que marcan el mismo plato a la vez lo marcan una vez. Un plato de una comanda
Servida o Cancelada se rechaza con «Esa comanda ya no está en el estado que requiere esta acción.
Actualiza e inténtalo de nuevo.».
Implicados: KITCHEN-F10, KITCHEN-F12, KITCHEN-F17, KITCHEN-F25

### KITCHEN-F12 Recuperar lo marcado por error
Estado: hecho
Actor: empleado, responsable
Pantalla: Pantalla
Pasos:
1. Toca un plato tachado: vuelve a estar por hacer.
2. O «⋮» → «Recuperar» en la tarjeta: vuelven los platos tachados que se ven en tu pantalla.
3. Una comanda de «Listas» se recupera con «⋮» → «Recuperar»: vuelve a «En preparación» y a «Comandas».
Entra: los platos tachados.
Sale: cada plato por hacer (avisa: plato recuperado; Historial «Plato recuperado») y, si la comanda
estaba Lista, «Recuperada». Recuperar lo que ya está por hacer no cambia nada.
Si falla: una comanda Servida o Cancelada no se recupera.
Implicados: KITCHEN-F10, KITCHEN-F11, KITCHEN-F16, KITCHEN-F21, KITCHEN-F25

### KITCHEN-F13 Entregar lo que está listo
Estado: hecho
Actor: empleado, responsable
Pantalla: Pantalla, Comandas
Pasos:
1. En «Listas», las comandas terminadas esperan a que alguien las recoja, la más antigua primero.
2. Cuando sale el plato, pulsa «Servida»: la tarjeta desaparece.
Entra: la comanda Lista.
Sale: la comanda Servida (avisa: comanda servida; Historial «Servida»). Al cobrar la cuenta entera,
las Listas pasan solas a Servidas (KITCHEN-F27).
Si falla: solo una comanda Lista se entrega.
Implicados: KITCHEN-F11, KITCHEN-F21, KITCHEN-F27

### KITCHEN-F14 Marcar urgente una ronda desde la pantalla de cocina
Estado: hecho
Actor: empleado, responsable
Pantalla: Pantalla
Pasos:
1. En una tarjeta que se cocina, «⋮» → «Marcar urgente»: lleva «Urgente» y salta al principio del tablero
   en todas las pantallas, que suenan una vez.
2. Las estaciones que imprimen y aún tienen platos de esa ronda por hacer reciben un aviso corto en
   papel: la cabecera de la comanda con «!! URGENTE !!» y sin platos.
3. «Quitar urgente» lo deshace y no imprime nada. Una ronda VIP no lo ofrece, y por el asistente
   o la API se rechaza («Esa comanda es VIP: marcarla urgente no cambia su prioridad.»).
Entra: la comanda que se cocina.
Sale: la ronda urgente (avisa: comanda cambiada; Historial «Urgente»); cada paso a urgente da un aviso
en papel nuevo.
Si falla: solo una comanda Por preparar o En preparación se marca urgente («Esa comanda ya no se
cocina.»). Si el aviso no se imprime, la pantalla lo dice.
Implicados: KITCHEN-F10, KITCHEN-F16, KITCHEN-F20, PRINTING-F10

### KITCHEN-F15 Ver cuánto queda por cocinar
Estado: hecho
Actor: empleado, responsable
Pantalla: Pantalla (también el asistente: «qué hay pendiente en plancha»)
Pasos:
1. Pulsa «Resumen»: cada plato y la cantidad que falta por hacer (con su unidad si se vende al peso, «0,35 kg»)
   sumando todas las comandas que se cocinan, de más a menos; en «Todas», con su estación.
2. Con una estación elegida, solo lo suyo.
Entra: los platos por hacer de las comandas Por preparar y En preparación.
Sale: nada.
Si falla: sin nada por hacer, «No queda nada por cocinar.».
Implicados: KITCHEN-F10, KITCHEN-F29

### KITCHEN-F16 Sonar al entrar una comanda
Estado: hecho
Actor: sistema
Pantalla: Pantalla
Pasos:
1. Con «Sonar al entrar una comanda», la pantalla suena cuando llega una comanda que no tenía o cuando
   una que tenía pasa a urgente; si llegan varias a la vez, una vez.
2. Suena con el tono y el volumen de Ajustes; al abrir la pantalla no suena por lo que ya estaba.
   Recuperar una comanda de «Listas» no vuelve a sonar: solo suenan las rondas nuevas y las urgencias.
   Con más comandas de las que caben en la pantalla, suena también la nueva que aún no se ve, y no la que
   entra porque otra ha salido.
3. En la app instalada, cada comanda nueva muestra un aviso del sistema con su etiqueta (o su número),
   sus platos y quien atiende; al tocarlo se abre **Cocina → Pantalla**. El navegador no muestra este
   aviso.
Entra: las comandas de cada actualización y los ajustes.
Sale: el sonido y el aviso del sistema, una vez por comanda y dispositivo, también si la ronda aún no se
ha guardado; guardarla no lo repite.
Si falla: si el navegador no deja sonar hasta el primer toque, lo que llegó antes suena una sola vez con
ese toque, y desde ahí cada comanda suena al llegar. Con volumen 0 no suena. Si Android aún no permite notificar, la app pide el permiso una vez; la comanda sigue llegando.
Implicados: KITCHEN-F05, KITCHEN-F10, KITCHEN-F12, KITCHEN-F14, KITCHEN-F26

### KITCHEN-F17 Imprimir el pase al marcar lista
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En **Cocina → Ajustes**, enciende «Imprimir el pase al marcar listo» (apagado de fábrica) y pulsa
   «Guardar».
2. Cada vez que una comanda pasa a Lista (KITCHEN-F11), sale el pase en la impresora de la estación de
   sus platos: una hoja por impresora con sus platos (no los de estaciones solo de pantalla), la
   etiqueta, el número, la ronda y el camarero.
Entra: la comanda que pasa a Lista.
Sale: trabajos en la cola de Impresión; una comanda recuperada y vuelta a marcar lista saca otro pase.
Si falla: la pantalla enseña «No se ha podido imprimir el pase. Revisa la impresora de la estación.».
Implicados: KITCHEN-F11, KITCHEN-F26, PRINTING-F10

### KITCHEN-F18 Enviar la ronda desde el TPV, normal o urgente
Estado: hecho
Actor: empleado
Pantalla: Ventas: Vender
Pasos:
1. En **Ventas → Vender**, con la cuenta abierta, abre la pestaña «Comanda actual»: lo que falta por
   enviar. Al añadir el primer producto, que abre la cuenta, el TPV se queda en esa pestaña.
2. Si la ronda corre prisa, toca la llama: el botón se pone rojo y pasa a llamarse «Enviar URGENTE (N)». Cada
   toque la arma o la desarma.
3. Pulsa «Enviar comanda (N)» (o «Enviar URGENTE (N)»): sale «Comanda N enviada a cocina.» y la llama
   se desarma.
4. Ventas marca las líneas pendientes con una ronda nueva (SALE-F20) y Cocina abre la comanda
   (KITCHEN-F05), urgente si se armó la llama, y la imprime en cada estación (KITCHEN-F08).
Entra: la cuenta abierta con sus líneas sin enviar, su etiqueta, el canal, la prioridad y quién atiende
la cuenta («Atiende», SALE-F16).
Sale: la comanda en la pantalla de cocina y en papel, con el nombre de quien atiende la cuenta, aunque
no entre en la app; con «Atiende yo», el de quien envía la ronda (avisa: comanda recibida).
Si falla: sin nada nuevo, «No hay nada nuevo que enviar a cocina.»: no es un error y no se envía nada.
Si la ronda se envía pero su hoja no se imprime, el TPV dice «Comanda N enviada a cocina, pero no se
imprimió. Revisa la impresora de cocina en Impresión.», nunca el motivo técnico; la comanda ya está en
la pantalla de cocina y se puede reimprimir (KITCHEN-F09). Si Cocina no responde, «No se ha podido
enviar la comanda a cocina. Inténtalo de nuevo.». Sin Cocina activa, el TPV no tiene pestaña ni botón.
Implicados: SALE-F20, KITCHEN-F05, KITCHEN-F08, KITCHEN-F09, KITCHEN-F19, PRINTING-F10

### KITCHEN-F19 Seguir las comandas de la cuenta desde el TPV
Estado: hecho
Actor: empleado
Pantalla: Ventas: Vender (hoja «Comandas de la cuenta»)
Pasos:
1. En **Ventas → Vender**, con Cocina activa y permiso de ver comandas, la pestaña «Cuenta» enseña
   «Comandas · N» junto a la cabecera de lo enviado; púlsalo.
2. Se abre la hoja «Comandas de la cuenta»: una tarjeta por ronda, la más reciente primero, con
   «Comanda N», la hora de envío (la del negocio), su estado con las mismas palabras que la cocina
   («Por preparar», «En preparación», «Lista», «Servida», «Cancelada»), «Urgente» si lo es y sus platos
   con su cantidad, como en la cocina («2×»; uno al peso, «0,35 kg»; uno anulado, tachado con «Anulado»).
3. La hoja se actualiza sola mientras está abierta: lo que la cocina marca se ve sin recargar.
Entra: las comandas de esa cuenta, también las que llegaron de una cuenta unida a ella.
Sale: nada; solo enseña.
Si falla: si no se pueden cargar, «No se pudieron cargar las comandas de la cuenta.» con «Reintentar».
Sin permiso de ver comandas, o sin Cocina activa, el TPV no enseña «Comandas · N».
Implicados: SALE-F20, SALE-F24, KITCHEN-F05, KITCHEN-F20, KITCHEN-F28, KITCHEN-F29

### KITCHEN-F20 Marcar urgente una ronda desde el TPV
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender (hoja «Comandas de la cuenta»)
Pasos:
1. Abre «Comandas de la cuenta» (KITCHEN-F19).
2. En la tarjeta de una ronda que se cocina (Por preparar o En preparación), pulsa «Marcar urgente»: la
   tarjeta lleva «Urgente» y, en la cocina, la ronda salta al principio del tablero y suena, como desde
   la pantalla de cocina (KITCHEN-F14).
3. Las estaciones que imprimen y aún tienen platos de esa ronda por hacer reciben el aviso corto en
   papel.
4. «Quitar urgente» lo deshace y no imprime nada.
Entra: la ronda que se cocina y quien la marca, con el permiso de cambiar comandas (el de KITCHEN-F14).
Sale: la ronda urgente o de vuelta a normal (avisa: comanda cambiada; Historial «Urgente» o «Urgencia
quitada»).
Si falla: si no se puede cambiar, «No se pudo actualizar la comanda». Si el aviso en papel no se
imprime, la hoja lo dice: «No se ha podido imprimir el aviso de urgencia. Avisa a cocina de viva voz y
revisa su impresora.». Una ronda Lista, Servida, Cancelada o VIP no lleva el botón, ni quien no puede
cambiar comandas lo ve. Sin Cocina activa, el TPV no enseña nada de esto.
Implicados: SALE-F20, KITCHEN-F14, KITCHEN-F19

### KITCHEN-F21 Mover una comanda desde la lista de Comandas
Estado: hecho
Actor: empleado, responsable
Pantalla: Comandas
Pasos:
1. Busca la comanda o filtra por Tipo, Prioridad o Estado (cada filtro, una lista con sus palabras). Al
   pie, elige cuántas ver por página: con 25 se ven 25.
2. Usa la acción de su fila: «Lanzar» (Por preparar → En preparación), «Lista» (→ Lista, con todos sus
   platos), «Recuperar» (Lista → En preparación; sus platos listos vuelven a por hacer) o «Servida»
   (Lista → Servida).
Entra: la comanda.
Sale: el estado nuevo y su entrada en el Historial; la pantalla de cocina y el TPV se actualizan solos.
Si falla: si la comanda cambió en otra pantalla, «Esa comanda ya no está en el estado que requiere
esta acción. Actualiza e inténtalo de nuevo.».
Implicados: KITCHEN-F11, KITCHEN-F12, KITCHEN-F13, KITCHEN-F19, KITCHEN-F22, KITCHEN-F23, KITCHEN-F25

### KITCHEN-F22 Cancelar una comanda
Estado: hecho
Actor: responsable
Pantalla: Comandas (también el asistente)
Pasos:
1. En la fila, «⋮ → Cancelar»: sale «¿Cancelar la comanda 20261014-0012?» con «Sale de la pantalla de
   cocina. La cuenta del TPV no cambia: los platos siguen en ella.» y un motivo opcional.
2. Pulsa «Cancelar comanda»: la comanda y sus platos pasan a «Cancelada» (un plato anulado sigue
   «Anulado»).
Entra: la comanda Por preparar, En preparación o Lista.
Sale: la comanda cancelada (avisa: comanda cancelada; Historial «Cancelada» con el motivo). Si la
ronda salió en papel, Cocina pide a Impresión un vale de anulación con lo que quedaba por hacer
(«ANULADA · Mesa 4», los platos en negativo), para que la cocina deje de prepararlo; también cuando la
ronda se cancela porque su cuenta se elimina en el TPV (KITCHEN-F28).
Si falla: una comanda Servida o Cancelada no se cancela. Una que nunca salió en papel no imprime vale.
Implicados: KITCHEN-F21, KITCHEN-F25, KITCHEN-F28, KITCHEN-F29, PRINTING-F10

### KITCHEN-F23 Crear una comanda a mano
Estado: hecho
Actor: empleado, responsable
Pantalla: Comandas
Pasos:
1. «Nueva comanda»: elige el Tipo (empieza en el de Ajustes), escribe el Destino y unas Notas si
   quieres, y añade sus platos (producto del catálogo, cantidad y nota).
2. «Crear comanda»: el panel se cierra y la comanda sale arriba de la lista (aunque estuvieras en
   otra página, la lista vuelve a la primera) y en la pantalla.
Entra: el tipo, el destino, las notas y los platos. Por el asistente, cada plato va por un producto del
catálogo, por su nombre o por lo que se cocina, y su tarjeta dice en su línea el destino y los platos, cada uno
por el producto que encuentra (como lo buscará la comanda) o por lo que se cocina, su nota y cuántos («Crear en
Cocina: Staff · Platos: Espresso doble · 2, Café con leche · 1» cuando se dijo «espresso»); el tipo y las notas van
detrás. Si el producto de un plato dicho con palabras vale para varios o para ninguno, no sale tarjeta y el
asistente pregunta cuál.
Sale: una comanda Por preparar, ronda 1, sin cuenta, con el nombre de quien la crea (avisa: comanda
creada; Historial «Creada»); sus platos van a su estación como los de una ronda.
Si falla: dentro del panel, y lo escrito se queda. Una comanda sin platos se rechaza («Añade al menos un
plato.»). Lo que el servidor rechaza de un campo se marca bajo ese campo, con su motivo: una cantidad 0
marca la cantidad de ese plato («Debe ser mayor que 0.»), aunque haya filas vacías encima, y la ventana
trae el campo a la vista si la persona estaba más abajo. La marca se va al cambiar ese campo o al quitar
el plato, y solo la de ese campo aunque otro diga lo mismo (también la del producto de un plato, al elegir otro). Como no cuelga de ninguna cuenta, cobrar no la cierra.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la comanda se creó. Si vuelves
a crearla no irá dos veces a cocina.»; al volver a pulsar «Crear comanda», si ya se había creado, el panel se cierra con
esa comanda, que no se repite en la pantalla, no toma otro número ni vuelve a imprimirse. Si antes se cambia algo y ya se
había creado, no se crea nada más: «La comanda 20261014-0001 ya se creó, tal como estaba antes de tus últimos cambios.
Búscala en Comandas: si vuelves a crearla, irá otra a cocina.».
Implicados: KITCHEN-F04, KITCHEN-F10, KITCHEN-F21, KITCHEN-F24, KITCHEN-F27, INVENTORY-F27

### KITCHEN-F24 Borrar una comanda
Estado: hecho
Actor: responsable
Pantalla: asistente o API
Pasos:
1. Pide al asistente que borre la comanda.
2. Solo se borra una comanda hecha a mano que esté Por preparar o Cancelada: se retira (no se borra de
   verdad) y desaparece de las listas.
Entra: la comanda.
Sale: la comanda retirada (avisa: comanda borrada; Historial «Borrada»).
Si falla: una comanda de una cuenta del TPV, o en marcha, se rechaza con «Esa comanda no se puede
borrar: viene de una cuenta o ya se está cocinando. Cancélala.». Borrar otra vez una ya borrada contesta
lo mismo y no cambia nada.
Implicados: KITCHEN-F22, KITCHEN-F23, KITCHEN-F25

### KITCHEN-F25 Consultar el historial de cocina
Estado: hecho
Actor: empleado, responsable, administrador
Pantalla: Historial
Pasos:
1. Abre **Cocina → Historial**: qué pasó, en qué comanda y con qué plato, quién (su nombre o, si no
   tiene, lo que va antes de la @ de su correo, nunca el correo entero; «Sistema» si no fue una persona:
   Cocina sola o una automatización), sus notas y cuándo, lo último primero.
2. En «Buscar comanda o notas…», escribe un trozo del número de la comanda o unas palabras de las
   notas; filtra por acción («Recibida», «Cancelada»…).
3. Al pie, pasa de página o elige cuántas entradas ver (25, 50…).
Entra: las entradas que Cocina apunta sola: recibida, creada, lanzada, plato listo, recuperado o
anulado (con el motivo), lista, recuperada, servida, cancelada (con el motivo), urgente, urgencia
quitada, reimpresa y borrada.
Sale: nada; solo enseña.
Si falla: si no se puede cargar, «No se pudo cargar el historial» con «Reintentar». Quien no tiene
permiso de ver el historial lee «No tienes permiso para ver esto.».
Implicados: KITCHEN-F05, KITCHEN-F11, KITCHEN-F12, KITCHEN-F14, KITCHEN-F21, KITCHEN-F22, KITCHEN-F24, KITCHEN-F29, BASE-F119

### KITCHEN-F26 Ajustar la pantalla de cocina
Estado: hecho
Actor: responsable, administrador
Pantalla: Ajustes
Pasos:
1. Cambia lo que haga falta: «Mostrar cronómetro», «Aviso ámbar (minutos)» (15), «Aviso rojo
   (minutos)» (30), «Semáforo de color», «Sonar al entrar una comanda», «Volumen del sonido (0-100)»
   (70), «Tono del sonido» («Campanilla»), «Imprimir el pase al marcar listo» (apagado), «La cocina
   trabaja con la pantalla» (encendido) y «Tipo de comanda por defecto» («En sala»). El tono y el tipo
   se eligen por sus palabras («Campanilla», «Timbre», «Zumbador»; «En sala», «Para llevar», «A
   domicilio»).
2. «Guardar» solo se puede pulsar cuando algo cambió: sale «Ajustes guardados.» y las pantallas
   abiertas los toman al momento.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
Entra: los valores.
Sale: los ajustes (avisa: ajustes cambiados). «La cocina trabaja con la pantalla» vale desde el
siguiente cobro: lo cobrado antes se sirve a mano.
Si falla: minutos fuera de 1–120 o volumen fuera de 0–100 se rechazan; el ámbar igual o mayor que el
rojo, también («El aviso ámbar tiene que llegar antes que el rojo.», bajo el rojo, o bajo el ámbar si solo se
cambió ese, y se quita al corregir cualquiera de los dos). El rechazo sale bajo el
formulario, con el campo marcado, y lo escrito se queda. Como en las ventanas de formulario, el aviso se quita
en cuanto se cambia algo y el motivo de un campo en cuanto se corrige ese campo; los dos vuelven si el
siguiente intento también se rechaza. Un rechazo sin campo se quita con el primer cambio.
Implicados: KITCHEN-F10, KITCHEN-F16, KITCHEN-F17, KITCHEN-F23, KITCHEN-F27

### KITCHEN-F27 Cerrar las rondas al cobrar la cuenta entera
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. El cajero cobra la cuenta entera; un cobro parcial no cuenta.
2. Un momento después del cobro, sin que nadie haga nada, las rondas de esa cuenta que ya estaban
   Listas pasan a Servidas y salen de la pantalla. Las Por
   preparar y En preparación **no se tocan**: cobrar no para la cocina; cuando terminen, van a «Listas»
   y el pase las entrega.
3. Salvo lo que nadie va a marcar: con «La cocina trabaja con la pantalla» apagado (desde que se
   apagó), todas las rondas en marcha de la cuenta; y, con él encendido, la ronda cuyos platos fueron
   todos a estaciones «Solo papel». Esas pasan a Servidas con sus platos.
Entra: de Ventas, la cuenta cerrada.
Sale: cada ronda cerrada Servida, con su entrada en el Historial. Las comandas a mano no se tocan.
Si falla: un cobro de una parte de la cuenta (SALE-F22) no cierra ninguna ronda: siguen en la cocina
hasta que se cobra la cuenta entera. Con «La cocina trabaja con la pantalla» apagado, lo cobrado se
sirve al cobrar aunque nadie lo haya marcado; lo cobrado antes de apagarlo se sirve a mano
(KITCHEN-F26). Un aviso de cobro repetido no cambia nada: ninguna ronda se sirve dos veces.
Implicados: SALE-F01, SALE-F22, KITCHEN-F13, KITCHEN-F25, KITCHEN-F26

### KITCHEN-F28 Retirar las rondas de una cuenta eliminada o unida a otra
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Un responsable elimina en Ventas una cuenta abierta que ya envió rondas: un momento después, sin
   recargar, Cocina cancela las que siguen en marcha, con sus platos; salen de la pantalla y quedan en
   el Historial como canceladas. Si la ronda salió en papel, sale el vale «ANULADA · Mesa 4» con lo que
   quedaba por hacer (KITCHEN-F22).
2. Se juntan dos cuentas: las rondas enviadas desde la absorbida pasan a la que queda, como sus
   platos, en el mismo estado y con el título de la que queda (KITCHEN-F05); al cobrar la que queda se
   cierran como las suyas. Lo que ya se cobró en la absorbida antes de juntarlas va también con la que
   queda: se sigue preparando y se cierra al cobrarla.
3. Se elimina una de las dos cuentas de una división (TABLE-F17) cuando una ronda en marcha tiene platos en
   las dos: los platos de la eliminada salen de la comanda como anulados (KITCHEN-F29) y la ronda sigue con
   los de la otra cuenta, con su título. Si se eliminan las dos, la ronda se cancela entera (paso 1).
Entra: de Ventas, la cuenta anulada o las líneas que cambiaron de cuenta.
Sale: rondas canceladas (avisa: comanda cancelada), platos anulados (avisa: plato anulado) o rondas de otra
cuenta.
Si falla: una ronda ya Servida o Cancelada no se toca. Una cuenta sin rondas en marcha no cambia nada
en la cocina, y un aviso repetido tampoco: ninguna ronda se cancela dos veces.
Implicados: SALE-F18, SALE-F24, TABLE-F17, KITCHEN-F19, KITCHEN-F22, KITCHEN-F25, KITCHEN-F27, KITCHEN-F29

### KITCHEN-F29 Anular un plato ya enviado con aviso a cocina
Estado: hecho
Actor: responsable (en el TPV)
Pantalla: Ventas: Vender
Pasos:
1. En el TPV se anula una línea ya enviada, con su motivo (SALE-F20).
2. Un momento después, en la pantalla de cocina y sin recargar, ese plato sale tachado con «Anulado» y el motivo; no se
   puede tocar, «Listo» ya no lo incluye y deja de contar en el «Resumen» y en «En curso».
3. La ronda sigue con lo que queda: si no queda nada vivo, pasa a Cancelada; si lo que queda ya está
   listo, pasa a Lista.
Entra: de Ventas, la línea anulada y su motivo.
Sale: el plato Anulado (avisa: plato anulado; Historial «Plato anulado» con el motivo). Si la ronda
salió en papel, sale el vale «PLATO ANULADO · Mesa 4» con ese plato.
Si falla: una ronda Servida o Cancelada no se toca.
Implicados: SALE-F20, COMBO-F11, KITCHEN-F06, KITCHEN-F10, KITCHEN-F15, KITCHEN-F19, KITCHEN-F25

### KITCHEN-F31 Dar a Caja las comandas que siguen en marcha
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Al pulsar «Cerrar sesión» en Caja, Caja pregunta a Cocina qué comandas siguen en marcha.
2. Cocina devuelve las Por preparar, En preparación y Listas con su etiqueta, su número y sus platos;
   Caja las enseña en «Revisión del turno» como «Comandas sin servir: N» (CASH_REGISTER-F08).
Entra: la consulta, con el permiso de ver comandas de quien cierra.
Sale: la lista; en Cocina no cambia nada.
Si falla: si quien cierra no tiene permiso de ver comandas, Caja no las lista y avisa de que la revisión
puede estar incompleta («No se ha podido comprobar lo que queda pendiente, así que esta revisión puede
estar incompleta.»). Con Cocina apagada no hay comandas pendientes. Nunca impide cerrar la caja.
Implicados: CASH_REGISTER-F08, CASH_REGISTER-F09, KITCHEN-F10, KITCHEN-F13

### KITCHEN-F32 Resaltar la alergia del cliente en la tarjeta y en el papel
Estado: hecho
Actor: empleado
Pantalla: Pantalla, Comandas
Pasos:
1. En el TPV, el camarero marca la alergia del cliente en la línea de su plato y envía la ronda.
2. En la tarjeta, la cabecera lleva la marca «Alergia», en rojo, junto a «Urgente» y «VIP», si alguno de sus
   platos tiene una alergia marcada. Cada estación la ve solo si la tiene uno de sus platos.
3. Debajo del nombre de ese plato, antes de sus suplementos y de su nota, sale un bloque propio en rojo: «Alergia:
   Gluten». Si el plato lleva ese alérgeno, por su producto o por un suplemento elegido, el bloque añade «El plato
   lleva Gluten». Un plato sin alergia marcada no lleva bloque, aunque tenga alérgenos: la pantalla no repite los de
   cada plato.
4. En un menú, el bloque sale en cada uno de sus platos, y «El plato lleva» nombra solo los alérgenos de ese plato.
5. En el papel de la estación, la cabecera lleva «!! ALERGIA !!» (debajo de «!! URGENTE !!» si la ronda va
   urgente) y, justo debajo del plato y antes de sus suplementos, «ALERGIA: GLUTEN» y, si lo lleva, «LLEVA: GLUTEN»,
   cada uno en su renglón, en mayúsculas y entre asteriscos, para que se distinga sin color. La reimpresión
   sale igual.
6. El cocinero sigue como siempre: marcar listo, recuperar y entregar no cambian, y el
   bloque sigue a la vista mientras el plato está en la pantalla. En **Comandas**, el detalle de la comanda lo
   enseña también en su plato.
Entra: de Ventas, por cada línea enviada, la alergia del cliente y los alérgenos congelados de la línea, los de su
producto con los de sus suplementos (SALE-F40, SALE-F41, MODIFIER-F12).
Sale: la alergia y los alérgenos que coinciden, congelados en el plato como sus suplementos: cambiar la línea o el
catálogo después no cambia esta comanda (avisa: comanda recibida).
Si falla: si la hoja no se imprime, la alergia sigue en la pantalla y la comanda se reimprime como cualquier otra.
Sin alergia marcada, el plato sale como hoy, con su nota tal cual. Una alergia que el cliente dice
después de enviar no llega sola: se avisa de viva voz. Una comanda hecha a mano no lleva
bloque de alergia: es para lo que no pasa por el TPV, y su nota sigue ahí.
Implicados: SALE-F20, SALE-F40, SALE-F41, INVENTORY-F35, KITCHEN-F05, KITCHEN-F06, KITCHEN-F07, KITCHEN-F08, KITCHEN-F09

## Para quien lo mantiene

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| El tablero: las comandas en marcha y las listas, por estación, con sus platos, las estaciones que salen en ellas y la que se pide, y los contadores | ver comandas | F06, F07, F10, F13, F31, F32 | `kitchen.ticket.board` |
| Lo que queda por cocinar, sumado por plato y estación | ver comandas | F15 | `kitchen.ticket.all_day` |
| Las comandas, con búsqueda, filtros y páginas, y cuándo se recibió, se empezó, quedó lista y se sirvió cada una: con eso Informes calcula lo que tarda la cocina en sacarlas (REPORTS-F02) | ver comandas | F21, F32 | `kitchen.ticket.list` |
| Una comanda por id, número o etiqueta («la mesa 4») | ver comandas | F21, F32 | `kitchen.ticket.get` |
| Las comandas de una cuenta de Ventas | ver comandas | F19 | `kitchen.ticket.by_order` |
| Las comandas nuevas de las últimas 24 horas para el aviso del dispositivo, también las aún no guardadas | ver comandas | F05, F16 | `kitchen.ticket.notices` |
| Las estaciones, con lo que tienen en curso y lo que reciben (las categorías por su nombre y cuántos productos) | ver comandas | F01–F04 | `kitchen.station.list` |
| Una estación por su id o su nombre: lo que lee la tarjeta del asistente para nombrarla (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver comandas | F02, F03, F04 | `kitchen.station.get` |
| La estación de los platos dicha en un solo texto (su id, su nombre o «none»): lo que lee la tarjeta del asistente al marcar o recuperar platos, «Sin estación» para los que no tienen (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver comandas | F11, F12 | `kitchen.station.scope` |
| Un plato de una comanda por su id, guardada o recién enviada: lo que lee la tarjeta del asistente para nombrarlo (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver comandas | F11, F12 | `kitchen.item.get` |
| El producto de un enrutado por su id, su nombre o su SKU, como lo busca la acción: lo que lee la tarjeta del asistente y con lo que la acción lo comprueba antes (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | gestionar estaciones | F04 | `kitchen.routing.product` |
| La categoría de un enrutado por su id o su nombre, como la busca la acción: lo que lee la tarjeta del asistente y con lo que la acción la comprueba antes (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | gestionar estaciones | F04 | `kitchen.routing.category` |
| El producto de un plato de una comanda a mano por su id, su nombre o su SKU, como lo busca la acción: lo que lee la tarjeta del asistente para nombrarlo (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | enviar | F23 | `kitchen.item.product` |
| Los productos de todos los platos de una comanda a mano, como los busca la acción: con lo que la acción los comprueba antes de su tarjeta (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | enviar | F23 | `kitchen.ticket.products` |
| El enrutado de productos y categorías | ver comandas | F04 | `kitchen.routing.list` |
| Las categorías y los productos vivos de Inventario, cada uno con la estación a la que va hoy, en una sola lectura: lo que ofrece la ventana de una estación; no es herramienta del asistente | gestionar estaciones | F04 | `kitchen.routing.catalog` |
| Los ajustes (los de fábrica si nunca se guardaron) | ver comandas | F26 | `kitchen.settings.get` |
| El historial | ver el historial | F25 | `kitchen.log.list` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Envía a cocina lo pendiente de una cuenta (por Ventas) y abre la comanda, normal o urgente | enviar | F06, F07, F18, F32 | `kitchen.ticket.send` |
| Abre la comanda de una ronda ya enviada (la reacción al envío y lo que Ventas llama por nombre) | enviar | F05 | `kitchen.ticket.receive` |
| Crea una comanda a mano | enviar | F23 | `kitchen.ticket.create` |
| Lanza, marca lista, recupera una comanda | cambiar comandas | F21 | `kitchen.ticket.start`, `.ready`, `.recall` |
| Marca servida una comanda | entregar | F13 | `kitchen.ticket.serve` |
| Marca o quita la urgencia | cambiar comandas | F14, F20 | `kitchen.ticket.set_rush` |
| Reimprime una comanda | cambiar comandas | F09 | `kitchen.ticket.reprint` |
| Cancela una comanda (riesgo alto) | cancelar | F22 | `kitchen.ticket.cancel` |
| Borra una comanda a mano (riesgo alto) | borrar | F24 | `kitchen.ticket.delete` |
| Marca listos platos | cambiar comandas | F06, F11 | `kitchen.item.bump` |
| Recupera platos | cambiar comandas | F12 | `kitchen.item.recall` |
| Crea, cambia y elimina estaciones (eliminar, riesgo alto) | gestionar estaciones | F01–F03 | `kitchen.station.create`, `.update`, `.delete` |
| Enruta y quita el enrutado | gestionar estaciones | F04 | `kitchen.routing.set`, `kitchen.routing.clear` |
| Deja lo que recibe una estación exactamente como las listas dadas: lo que no está deja de ir a ella y lo que iba a otra pasa a ella | gestionar estaciones | F04 | `kitchen.routing.replace` |
| Guarda los ajustes | ajustes | F26 | `kitchen.settings.update` |
| Pone al día las comandas de una cuenta con lo que hizo Ventas (reacción del sistema) | sistema | F27–F29 | `kitchen.ticket.sync` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Comanda recibida | Llega una ronda | La comanda, su número, la cuenta y la ronda | `kitchen.ticket.received` |
| Comanda creada | Alta a mano | La comanda y su número | `kitchen.ticket.created` |
| Comanda lanzada, lista, recuperada, servida, cancelada, borrada | Sus acciones y los cierres de F27–F29 | La comanda y su número (la cancelada, su motivo) | `kitchen.ticket.started`, `.ready`, `.recalled`, `.served`, `.cancelled`, `.deleted` |
| Comanda cambiada | Urgencia (F14, F20), o el aviso del envío le trae otra etiqueta, tipo, urgencia o camarero (F05, F18) | La comanda y su prioridad | `kitchen.ticket.updated` |
| Comanda reimpresa | F09 | La comanda y su número | `kitchen.ticket.reprinted` |
| Plato listo, recuperado, anulado | Sus acciones y F29 | La comanda y los platos (el anulado, su motivo) | `kitchen.item.bumped`, `.recalled`, `.voided` |
| Estación creada, cambiada, eliminada | F01–F03 | La estación | `kitchen.station.created`, `.updated`, `.deleted` |
| Enrutado cambiado | F04 | La estación y el producto o la categoría | `kitchen.routing.changed` |
| Ajustes cambiados | F26 | Los campos que cambiaron | `kitchen.settings.updated` |

### A qué reacciona

| Aviso | De | Qué hace | Servicio |
|---|---|---|---|
| Comanda enviada (`sale.order.fired`) | Ventas | Abre la comanda de esa ronda con su prioridad, su canal y su camarero, e imprime | `kitchen.ticket.receive` |
| Cuenta cerrada (`sale.order.completed`), anulada (`sale.order.voided`), línea anulada (`sale.order.line_voided`) | Ventas | Pone al día las comandas de la cuenta (F27–F29) | `kitchen.ticket.sync` |

Las reacciones las entrega el relay del outbox, en el worker (hub#105), que corre en producción: una
ronda que Ventas envía sola, un cobro, una cuenta eliminada o unida y una línea anulada llegan solos a
Cocina un momento después del COMMIT de Ventas (y la ronda se imprime, una sola vez). Además, **lo que
hizo Ventas se lee en cada lectura y se asienta en cada escritura**, para el rato entre el COMMIT y la
reacción. Una ronda enviada que
Cocina aún no tiene se pinta igual (comanda «por recibir», con el número que tendrá) y la primera
escritura de Cocina la guarda; una cuenta cobrada, anulada o una línea anulada cambian el estado que se
lee, y la primera escritura lo guarda con su Historial. Igual el título: una comanda en marcha lee el de la
cuenta de sus platos (`queries.views.check_title`) y la primera escritura lo guarda. `live.py` re-ejecuta las
consultas con los avisos de Ventas (`sale.order.*`), también el del cambio de título (`sale.order.relabeled`).

### Lo que necesita de otras apps

- **Ventas** (requisito): sus cuentas y sus líneas enviadas (`Order`, `OrderLine`: ronda, hora de
  envío, producto, nombre, cantidad, nota, categoría, anulación y su motivo, estado, título y hora de cierre
  de la cuenta, y lo que la línea congeló al pedirse: los suplementos con su nombre de cocina, `modifiers`,
  y el menú con su `kitchen_name` y sus platos, `combo.components`; los alérgenos del producto con los de sus
  suplementos, `allergens`, y en un menú los de cada plato, `combo.components[].allergens`, y la alergia del
  cliente, `allergy`), leídas con sus modelos; el envío,
  por su operación `sale.order.fire`. Un plato de un menú guarda la línea del menú y su número dentro de
  él (`menu_dish`); su id sale del de la línea (`queries.rounds.dish_id`), así que la comanda por recibir y la
  guardada comparten los ids de sus platos.
- **Inventario** (requisito): los productos y las categorías del enrutado (claves ajenas) y sus
  listas para elegirlos (`inventory.product.list`, `inventory.category.list`).
- **Impresión** (opcional): `printing.job.create` por nombre, con el documento `kitchen_order`
  («Contrato con la plataforma» de Impresión). Las impresoras que una estación puede nombrar son las de
  `printing.printer.list` (`is_active: true`) sin las de folio A4 (`kind: system`), leídas como la plataforma
  (quien gestiona estaciones puede no ver los ajustes de Impresión) por la lectura `kitchen.station.printers`,
  que también comprueba la impresora de `kitchen.station.create` y `kitchen.station.update` antes de la
  tarjeta del asistente. Al cargar una copia (BASE-F35), una estación conserva su impresora si el negocio la
  tiene y, si no, queda con la de su función: las impresoras no viajan. Antes de cada hoja sin impresora concreta pregunta con
  `printing.printer.list` (`usage`, `is_active: true`, `limit: 1`) si hay una impresora activa de su
  función; si no la hay, no pide la hoja. Sin Impresión (`UnknownOperation`, `app_inactive`) o sin esa
  impresora no sale papel y no es un error; otro rechazo se dice en la pantalla y no deshace la acción.

### Lo que pide a otras apps

- **A Ventas** (ya hecho, en su pantalla «Vender»): la pestaña «Comanda actual» con «Enviar comanda»
  y la llama de urgencia (SALE-F20, KITCHEN-F18): con Cocina activa, el botón llama a
  `kitchen.ticket.send` (`priority: "rush"` si se armó la llama), y sin ella, a `sale.order.fire`; y la
  hoja «Comandas de la cuenta» (KITCHEN-F19, F20): `useLive('kitchen.ticket.by_order', {order_id})` y
  `kitchen.ticket.set_rush`, con los textos y estados de la pantalla de cocina.
- **A Ventas** (ya hecho): el aviso propio del cambio de título de una cuenta, `sale.order.relabeled`
  (solo el id de la cuenta), que relanza la pantalla sin relanzarla con cada línea añadida
  (`sale.order.changed`).
- **A Ventas** (sigue pedido): índices parciales para la lectura de las rondas por recibir:
  `sale_orderline(fired_at) WHERE fired_at IS NOT NULL` y `sale_order(closed_at)`.
- **A Impresión**: nada nuevo; usa `kitchen_order` tal como está. Cada plato lleva además sus
  suplementos (`modifiers`, una lista) y, si es de un menú, `combo_ref` (la línea del menú) y
  `combo_name` (su cabecera), que la impresora de la app ya pinta (KITCHEN-F06, F07). Un plato con alergia
  lleva primero en `modifiers` sus renglones (`*** ALERGIA: … ***` y, si coincide, `*** LLEVA: … ***`), con los
  nombres en el idioma del negocio y en mayúsculas, y la hoja lleva `allergy` (`!! ALERGIA !!`, vacío si ningún
  plato de esa hoja la tiene) para la cabecera (KITCHEN-F32). Toda hoja lleva `locale`, el idioma del negocio,
  y lo que escribe Cocina va en ese idioma: así Impresión no le pone el de quien la manda y la impresora de la
  app escribe sus propias palabras en el mismo (KITCHEN-F08).
- **A la app del dispositivo** (ya hecho, ERPlora/app): la comanda pinta en su cabecera `priority`, `allergy` y la
  marca de copia (`duplicate`), y las mayúsculas con tilde salen sin acento, nunca como «?».
- **A Caja** (ya hecho): avisar al cerrar de las comandas sin servir con `kitchen.ticket.board`
  (CASH_REGISTER-F08, KITCHEN-F31).

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver comandas, estaciones, enrutado y ajustes | sí | sí | sí | sí | `kitchen.view_ticket` |
| Enviar rondas y crear comandas a mano | sí | sí | sí | sí | `kitchen.add_ticket` |
| Cambiar comandas (lanzar, listo, recuperar, urgencia, reimprimir) | sí | sí | sí | sí | `kitchen.change_ticket` |
| Entregar (servida) | sí | sí | sí | sí | `kitchen.complete_ticket` |
| Cancelar comandas | sí | sí | sí | no | `kitchen.cancel_ticket` |
| Borrar comandas a mano | sí | sí | sí | no | `kitchen.delete_ticket` |
| Gestionar estaciones y enrutado | sí | sí | sí | no | `kitchen.manage_station` |
| Guardar los ajustes | sí | sí | sí | no | `kitchen.change_settings` |
| Ver el historial | sí | sí | sí | sí | `kitchen.view_log` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
`kitchen.ticket.sync` pide `kitchen.system`,
que no tiene ningún papel: solo el sistema (`*`).

### Notas técnicas

- Anatomía completa: `apps.py`, `models/` (un módulo por tema), `migrations/` (`0001_initial`;
  `0002_settings_row` crea la fila de ajustes con la hora desde la que Cocina recibe, con reverso; `0003_ticket_printed_at`;
  `0004_item_options_and_menu`, los suplementos y el menú de cada plato; `0005_item_allergy`, la alergia y los
  alérgenos que coinciden de cada plato), `allergy.py` (la alergia de un plato y sus renglones en el papel),
  `schemas/`, `queries/` (un módulo por tema),
  `services/` (un módulo por tema), `events.py`, `live.py`, `api.py` (28 rutas: todas las operaciones salvo `receive` y
  `sync`, que son del sistema, y las dos lecturas internas de la tarjeta del asistente), `admin.py`, `locale/`, `frontend/` y un `tests/test_<fichero>.py` por
  fichero, más `test_integration_sale.py`, `test_integration_inventory.py`, `test_integration_combo.py`,
  `test_integration_modifier.py` y `test_concurrency.py` con las apps reales.
- **Avisos del dispositivo** (KITCHEN-F05/F16): `apps.py` declara un `DeviceNotice` sobre
  `kitchen.ticket.notices`; incluye las rondas de Ventas aún no guardadas y las ya guardadas con el mismo
  id, las de las últimas 24 horas, lo más nuevo primero. `base.notice.list` rellena título y cuerpo en el
  idioma de la persona y la shell avisa una vez por dispositivo con `erplora_notify`; el toque abre
  `/kitchen/display`. Se actualiza con `sale.order.fired`, `kitchen.ticket.received` y
  `kitchen.ticket.created`, sin esperar al relay.
- **`requires = ["sale", "inventory"]`**. El enrutado apunta a `inventory.Product` y
  `inventory.Category` con clave ajena. Las cuentas y las líneas de Ventas, por UUID opaco
  (`Ticket.order_id`, `TicketItem.sale_line_id`): sin clave ajena, como Mesas.
- **Modelos**: `Station`, `ProductRoute`, `CategoryRoute`, `KitchenSettings` (una fila), `DayCounter`
  (uno por día del negocio), `Ticket` (la comanda: número, día, cuenta y ronda, etiqueta, nombre dicho al enviarla, tipo,
  prioridad, estado, camarero, horas de recibida, empezada, lista, servida y cancelada, urgencias,
  total informativo, borrado lógico), `TicketItem` (el plato: línea de Ventas, nombre, cantidad, nota,
  estación, destino, función e impresora congelados, estado, motivo de anulación) y `LogEntry`.
- **La comanda de una ronda se identifica por su primera línea**: el id de la comanda es el de la
  primera línea de Ventas de la ronda y el de cada plato el de su línea (UUIDv7 de Ventas), así una
  comanda «por recibir» y la guardada tienen el mismo id y la pantalla no salta. Las comandas a mano
  y sus platos, UUIDv7 nuevos. Una ronda = las líneas de una cuenta con la misma ronda y la misma hora
  de envío.
- **Estados**. Comanda: `pending` → `preparing` → `ready` → `served`; `ready` → `preparing`
  (recuperar); `pending|preparing|ready` → `cancelled`. Plato: `pending`, `preparing`, `ready`,
  `served`, `cancelled`, `voided`. Lo que se sale del camino es 409 `kitchen.invalid_transition`, sin
  escribir nada ni avisar.
- **Asentar** (`settle`, al empezar toda escritura): bloquea la fila de ajustes (todas las escrituras
  de Cocina de un negocio van en fila: dos cocineros a la vez no se pisan), guarda las rondas por
  recibir y aplica lo que hizo Ventas. El «Eliminar» de una estación en el admin del Hub entra en la misma
  fila (`StationAdmin.delete_model`/`delete_queryset` bloquean antes la fila de ajustes), como el de Cocina:
  espera a la escritura en curso, así ninguna ruta, plato ni línea del Historial nombra una estación borrada
  a la vez, y la escritura que llega detrás ya no la ve (su plato va por su categoría o a «Sin estación»).
  **Enrutar** bloquea primero la ruta que sustituye y después retiene su producto o su categoría hasta el
  COMMIT (`held` de Inventario, `FOR KEY SHARE`), en el mismo orden en que borra el admin (primero lo que
  apunta a la fila, la fila al final): el «Eliminar» de Inventario o el del admin espera a la ruta, uno ya en
  curso se lee terminado, como uno borrado antes (404 `kitchen.product_not_found`,
  `kitchen.category_not_found`, `kitchen.station_not_found`), y nunca hay un 500, un interbloqueo ni una ruta
  creada a algo ya borrado. Quitar una ruta solo la bloquea (no nombra nada). **Reemplazar** lo que recibe una
  estación bloquea la estación y recorre lo que cambia ordenado por id, con esas mismas reglas para cada producto
  o categoría, así dos guardados a la vez no se esperan en círculo. Probado con hilos en
  `test_concurrency.py`. Las mismas reglas las aplica la lectura sin escribir
  (`queries.state.effective`): F29 (plato anulado), F28 (cuenta anulada; si la ronda tiene platos en otra
  cuenta viva, solo se anulan los de la eliminada) y F27 (cerrada: la Lista desde
  antes del cierre pasa a Servida; la de papel o con la cocina en papel desde antes del cierre, a
  Servida con sus platos).
- **Quién envió y quién hizo cada cosa** (BASE-F119): la comanda guarda el camarero como texto y el Historial el
  usuario de quien actúa, que se nombra al leer; los dos salen de `actor_name` de `base.queries.people` (al leer, por
  `person_names` de Ventas, `apps/sale/queries/people.py`), que da el nombre de Mi perfil o el de la cuenta o, sin
  ninguno, lo que va antes de la @ de su correo: el correo de un compañero solo llega a quien ve el contacto del
  equipo, y la comanda en papel la lee cualquiera. Una comanda guardada antes con un correo se lee sin él en la vista
  de la comanda (`queries/views.py`: tablero, detalle, por cuenta, avisos, vivo y asistente) y en su papel
  (`services/paper.py`, la reimpresión), para todos: el nombre de quien la envió no es un dato de contacto.
- **Número del día** por `DayCounter` con `select_for_update` en la transacción; una comanda por
  recibir enseña el que tendrá (el siguiente del contador por orden de envío).
- **Desde cuándo recibe**: `KitchenSettings.receiving_since` (la hora a la que se crearon sus tablas):
  lo enviado antes no aparece. Sin fila de ajustes (una base de datos vaciada), recibe todo.
- **Rondas por recibir, solo de cuentas vivas**: una ronda que Cocina no ha guardado se lee de Ventas
  mientras su cuenta sigue abierta o se cerró hace menos de un día (`UNSAVED_WINDOW`); así una cocina
  que no escribe nunca (en papel) no relee un pasado creciente. La reacción al envío guarda cada ronda
  un momento después de enviarse, así que la ventana solo cubre el rato hasta que llega.
- **Papel**: `printing.job.create` en la misma transacción, en un savepoint; un rechazo no deshace la
  acción (vuelve en `print_error`). `Ticket.printed_at` dice cuándo se encoló su primera hoja: solo una
  comanda que salió en papel recibe vales de anulación (F22, F29) y copias (F09). El pase sale también
  cuando la comanda queda Lista por una anulación del TPV (F17). Claves: `kitchen-<comanda>-<función>-<impresora>` (comanda),
  `…-pass-<hora de lista>` (pase), `…-rush-<n>` (urgencia), `…-void` (vale), `…-copy-<n>` (copia).
- **Coste de lo vivo**: las rondas por recibir se leen en dos consultas (cuentas abiertas, por su
  estado; cerradas hace menos de un día, por su cierre). La pantalla, la lista y el Historial no se
  relanzan con `sale.order.opened`/`changed` (líneas añadidas en cualquier TPV); solo las comandas de una
  cuenta (`by_order`), que una división mueve. «Resumen» se sigue solo mientras está abierto.
- **Estación eliminada**: no se encuentra ni por id ni por nombre (`kitchen.station_not_found`) y ya no
  sale entre los botones; la pantalla que la recordaba vuelve a «Todas» en vez de quedarse vacía para
  siempre (eliminarla exige que no tenga platos por hacer ni enrutado, F03).
- **Frases del asistente** (hub#1088): cada una de las 29 herramientas declara sus `asks`, 2–3 frases en `en` y `es`
  como las diría quien la usa (Cocina está en `LIVE_ASSISTANT_ASKS_REQUIRED`, `live.E020`), sin «cocina», «ticket»,
  «mesa» ni «cuenta» salvo donde la herramienta es eso (las rondas de una cuenta: `send`, `receive`, `by_order`):
  esas palabras ya nombran la app o su comanda, y repetidas en 29 herramientas las ponían por delante de Ventas en
  cada frase que las dice. Para el Hub (`assistant_synonyms`, en `apps.py`), «la comanda» (por sus frases: «la comanda», «qué
  comandas», «las comandas de…»; la palabra sola sigue siendo la cuenta de Ventas para live) es la comanda de cocina
  (`ticket`), una «estación» y «el puesto» la estación, «urgente» o «prisa» la urgencia (`set_rush`), el «enrutado»
  y la «regla» que manda un plato a una estación el enrutado (live lee «regla» como cualquier regla, la de Impuestos
  o la de Tarifas, desde ERPlora/live#73), un plato «como listo» o «como hecho» se marca listo (`item.bump`) y lo que
  vuelve «a pendientes» o «a preparación» se recupera (`*.recall`). `tests/test_assistant_asks.py` comprueba con las frases reales de la QA del
  asistente (hub#1088, dueño y empleado) que cada una trae su herramienta en la primera mitad de las que ofrece un
  turno (F04, F09, F11, F12, F14, F18–F25), que el empleado no recibe lo que es solo de quien lleva la cocina, y una
  frase por grupo de sinónimos que sin él no llega. Marcar platos «listos» (F11, F12) necesita además que live lea
  «listo» y «listos» como terminado y no como la acción de listar (ERPlora/live#54, en `packages/live`).
- **Tarjeta de confirmación del asistente** (BASE-F97, hub#671): nombra el registro que una escritura señala por su
  id con las marcas `refers` de `schemas/fields.py`, leídas como quien pregunta: la comanda por su `heading` (destino
  o tipo y número corto, como el tablero) con `kitchen.ticket.get` (`A_TICKET`: el `ticket_id` de `TicketRefIn`, en todas las escrituras de comandas y platos),
  cada plato por su `name` con `kitchen.item.get` (`A_DISH`: cada elemento de `item_ids`; lo busca en su comanda
  guardada y, si aún no lo está, en las rondas por recibir), la estación por su `name` con `kitchen.station.get`
  (`A_STATION`: el `station_id` de `StationRefIn` y de `RoutingSetIn`), el producto y la categoría por su `name` con
  `inventory.product.get` e `inventory.category.get` (`A_PRODUCT`, `A_CATEGORY`), y la cuenta y cada línea de la
  ronda con `sale.record.get` (`A_CHECK`: el `order_id` de `send` y `receive`, por su título o, sin él, su importe;
  `A_CHECK_LINE`: el `order_item_id` de cada línea, por su plato). Los títulos ya salen con la palabra de las
  pantallas por el `verbose_name` de la clave del modelo («Comanda», «Estación», «Cuenta», «Producto», «Categoría»)
  y por `DISHES` («Platos»). El tipo de `send` y `receive` lleva `choices_of: order_type` (`OF_ORDER_TYPE`) y la
  prioridad de `receive` es la lista cerrada de la comanda: la tarjeta los dice con las etiquetas de `Ticket`
  («Para llevar», «Urgente»). Lo que Ventas manda se sigue leyendo antes (`_channel`, `_priority`): una palabra
  desconocida cae a «En sala» y «Normal», y una ronda pedida sin prioridad queda «Normal». Sin persona detrás, sin `kitchen.view_ticket`,
  `inventory.view_product`, `inventory.view_category` o `sale.view_sale`, con un id de otro negocio o de algo
  borrado, el registro queda fuera, nunca su id (`tests/test_assistant_card_records.py`); el trinquete de
  `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca o una lista sin etiqueta. Las dos
  lecturas nuevas son internas (`ai=INTERNAL`, sin ruta ni consulta viva: el modelo lee las estaciones en su lista
  y los platos con su comanda) y tienen su nombre en el catálogo de Automatizaciones. En el navegador,
  `tests/e2e/kitchen-assistant-card.spec.ts` (la tarjeta en español e inglés, en tres tamaños), que borra lo suyo.
  Dichos con palabras, el `ticket` de `TicketRefIn` y la `station` de `StationRefIn` y `RoutingSetIn` llevan la misma
  marca leída por esas palabras (`A_TICKET_SAID`, `A_STATION_SAID`); la `station` de `item.bump` e `item.recall`, un
  solo texto con su id, su nombre o «none», la lee `kitchen.station.scope` (`A_SCOPE_SAID`), que dice «Sin estación»
  para «none». Las trece escrituras que los toman declaran `check` con esas mismas lecturas, `kitchen.ticket.get`,
  `kitchen.station.get` o, al marcar y recuperar platos, `kitchen.ticket.get` y después `kitchen.station.scope`
  (`CHECKED` de `tests/test_apps.py`): antes de la tarjeta, el turno busca la comanda o la estación como lo hará la
  escritura, un nombre que encaja con varias o con ninguna vuelve al modelo (`kitchen.ticket_ambiguous`,
  `kitchen.station_not_found`…) y la huella de la tarjeta lleva el id encontrado, así que el «sí» vale solo para ella
  (hub#3355, `tests/test_assistant_said_records.py`). El producto y la categoría de `routing.set` y `routing.clear` y
  el producto de cada plato de `ticket.create` dichos por su nombre se leen igual, con `kitchen.routing.product`,
  `kitchen.routing.category` y `kitchen.item.product` (`A_ROUTE_PRODUCT_SAID`, `A_ROUTE_CATEGORY_SAID`,
  `A_DISH_PRODUCT_SAID`; junto a su id no se leen ni se enseñan), y esas escrituras los comprueban antes de la tarjeta
  con las mismas lecturas (los platos, todos a la vez, con `kitchen.ticket.products`), que buscan con `find_product` y
  `find_category` de `queries/catalog.py`, los mismos que la escritura: un nombre que vale para varios o para ninguno
  vuelve al modelo (`kitchen.product_ambiguous`, `kitchen.category_not_found`…), sin tarjeta (hub#3364,
  `tests/test_said.py` y `tests/test_assistant_said_records.py`). Cada una pide el permiso de la escritura que la usa
  (gestionar estaciones, enviar), no el de ver comandas: un rol propio que puede enrutar o crear comandas sin
  verlas tiene su tarjeta. Ninguna escritura de Cocina espera una aprobación, así que esa tarjeta solo la ve quien
  puede hacerla. `kitchen.station.get` y `kitchen.ticket.get`, con las que se comprueban la estación y la comanda, aún
  piden ver comandas.
- **Zona horaria**: la del hub (`base.business.business_zone`): día del número y horas del Historial.
- **Millares**: los importes agrupan los millares también con cuatro cifras («1.234,56 €»; `formatMoney` de
  `@erplora/ui/components`, con `useGrouping: 'always'`, porque el CLDR del español espera a cinco: hub#655).
- **Moneda**: el Total de Comandas va en la moneda del negocio (`useBusinessMoney` de `base`, la de
  `base.business.get`) con los decimales del servidor, nunca los de `Intl` (el forint) ni un euro por defecto:
  mientras el negocio no contesta, un importe es «—», nunca con decimales supuestos. El `total` del servidor ya va en unidades menores de la
  moneda de la venta (como Caja, hub#273).
- Toda lista pagina (`limit` ≤ 100) con desempate por `id`; el tablero no pagina: lleva las primeras
  comandas que caben en una respuesta en vivo (256 KB, medidos sobre lo que ocupa cada una), la mitad del sitio para
  las que se cocinan y la mitad para las listas, y lo que una lista deja libre es para la otra. `cooking_count` y
  `ready_count` las cuentan todas y `truncated` dice que hay más (hub#4160, `tests/test_queries_board_fits.py`).

### Lo que la ventana de ayuda no enseña

La ayuda del Hub publica el primer apartado hasta su primer `###`, el resumen de cada pestaña (lo que va antes de su
primer `####`) y, de cada flujo hecho en una pestaña, su título, sus pasos y «Si falla», sin nombres de código,
incidencias ni ids de flujo (`tests/test_help_workbooks.py`). Lo que esas partes dejaron de decir, y quien mantiene
Cocina necesita:

- Los mensajes llevan el nombre real de la estación y el número de la comanda («Editar estación · <nombre>»,
  «¿Eliminar «<nombre>»?», «¿Cancelar la comanda <número>?», «No se pudo imprimir la comanda: <motivo>»); la ayuda
  los enseña con un ejemplo (Plancha, 20261014-0012) o sin el hueco.
- El aviso bajo un campo se quita al corregir ese campo, aunque otro diga lo mismo (hub#888: KITCHEN-F01, F02 y
  F23); en los ajustes, lo que se cambia mientras se guarda se queda por guardar (hub#914) y un rechazo sin campo se
  quita con el primer cambio (hub#854), en KITCHEN-F26.
- Las marcas del papel (`!! URGENTE !!`, `!! ALERGIA !!`, `*** ALERGIA: GLUTEN ***`, `*** LLEVA: GLUTEN ***`) salen
  en la ayuda entre comillas, y las de asteriscos dichas con palabras, porque la ventana leería los asteriscos como
  negrita; el envío de la ronda es KITCHEN-F18, el papel KITCHEN-F08 y la reimpresión
  KITCHEN-F09, que KITCHEN-F06, F07 y F32 ya no citan en sus pasos; la alergia en la línea es SALE-F41 y los
  alérgenos del producto, SALE-F40.

### Contradicciones (sin resolver; se señalan)

- **Ronda de una cuenta fusionada**: Ventas conserva su `round_no`, así que la cuenta que queda puede
  tener dos «Comanda 1».

### Lo que queda fuera

- Iconos deseados, las copias de `useT`/`useNow` y el selector de color
  (`UI-REQUESTS.md`): no han llegado a `@erplora/ui` y cada uno tiene su sustituto.
- Lo que sigue pedido a Ventas («Lo que pide a otras apps»): los índices parciales de las rondas por
  recibir. Sin ellos no se rompe ningún flujo.
- Cursos de verdad, retener y lanzar (kitchen#71): fuera del MVP («Referencia adoptada»).
- Vaciar de golpe las comandas cobradas antes de pasar la cocina a papel (kitchen#158): hoy se sirven a
  mano (KITCHEN-F26, F27). Comportamiento nuevo, después del MVP.
