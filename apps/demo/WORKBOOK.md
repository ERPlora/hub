# Workbook — Demo (app)
Prefijo: DEMO
Alcance MVP: fase 1 (referencia técnica, no se vende)
Estado de la app: completa (2026-10-21)

> Manual de usuario y especificación de la app `demo`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas). Demo es la app que se **copia** para escribir cualquier otra (plan de la fase 1,
> §4.5): enseña el patrón completo con el mínimo de negocio posible.

## Para qué sirve y para quién

Demo guarda **elementos** con un nombre, un estado («Abierto» o «Hecho») y una nota, y cada elemento
lleva una lista de **líneas** (texto y cantidad). No resuelve ningún problema del negocio: sirve para
comprobar, en la tableta, que la plataforma funciona de punta a punta.

- Lo que se crea, cambia o borra en una tableta aparece en las demás **en menos de un segundo**, sin
  recargar.
- «Añadir línea» se ve **al instante**, antes de que conteste el servidor; si el servidor la rechaza,
  la línea desaparece sola y sale el motivo.
- Una persona sin permiso no ve lo que no puede hacer, y la app lo rechaza aunque lo intente por la API.

Quién la usa:

- El **propietario**, el **administrador** y el **responsable** ven, crean, cambian y borran
  elementos y añaden líneas, y ven las cifras.
- El **empleado** solo ve la lista y la ficha.

## Referencia adoptada

Es el patrón de lista y ficha de cualquier backoffice del mercado (Odoo, Shopify, Square Dashboard):
lista paginada con buscador y filtro de estado, ficha con sus líneas, formulario con el error junto a
cada campo y borrado con confirmación. La línea que aparece al instante y se deshace si el servidor
la rechaza es la «actualización optimista» de Linear, Trello o Google Docs. La repetición segura de
una petición con un identificador que pone el cliente es la clave de idempotencia de Stripe. Una ficha
que se borra en otro sitio, o que la persona deja de poder ver, deja de enseñarse y dice por qué, como
el «registro que ya no existe» de Odoo.

## Antes de empezar

- Hace falta entrar con una cuenta que tenga papel en ese negocio. Demo no tiene entrada propia: sin
  sesión, lleva a la entrada de ERPlora, que vuelve al negocio ya con su papel.
- El negocio es la **primera parte de la dirección** (el negocio `a` y el negocio `b`), y cada negocio
  tiene sus propios datos: los elementos de `a` no salen en `b`, y guardar en `a` solo refresca las
  pantallas abiertas en `a`.

## Pantallas

Demo se abre desde **«Mis apps»**, arriba a la derecha, y tiene dos pantallas y dos formularios.

### Demo
La pestaña abre la lista «Elementos»: una tabla con Nombre, Estado («Abierto» / «Hecho»), Líneas (cuántas
tiene) y Actualizado. Buscador «Buscar…» por nombre (sin distinguir mayúsculas); el embudo abre
«Filtros», con el de estado («Todos», «Abierto», «Hecho»); 50 por página (se puede cambiar), del cambiado
más recientemente al más antiguo; las cuatro columnas ordenan la lista entera al tocar su cabecera. En el móvil es la misma tabla, con Nombre, Estado y Líneas (Actualizado se ve al
abrir la fila con su flecha), y los siguientes llegan al llegar al final de la lista, hasta el último, sin pasar
a páginas. Botón
**«Nuevo elemento»** solo para quien puede gestionar. Tocar una fila abre la ficha. Encima, las cifras
«Abiertos», «Hechos» y «Líneas», solo para quien puede gestionar.

![La lista de elementos en el escritorio, con las cifras, el buscador, el embudo de filtros y «Nuevo elemento»](docs/img/items-list.png)

### Ficha del elemento
Nombre, estado, nota y la lista de líneas (texto y cantidad, en el orden en que se añadieron).
La ficha es una página con su propia dirección (`/demo/items/<id>`), que vuelve al recargar y se abre por su
enlace, también en otra pestaña; **Copiar enlace** (solo el icono), para cualquiera que vea el elemento, la copia
y avisa «Enlace copiado».
Acciones para quien puede gestionar: «Editar», «Marcar como hecho» (o «Reabrir»), «Eliminar»,
«Guardar nota» y «Añadir línea»; en el móvil, «Copiar enlace» y las tres primeras se abren desde «Más
acciones» (⋮), arriba a la derecha, para que el nombre se lea entero. Si otra persona cambia la nota mientras se escribe, la nota escrita
**no se pisa** y sale «Actualizado en otro sitio», con «Recargar» para tomar la de la otra persona. Si
el elemento se borra en otro sitio, o la persona deja de poder verlo, la ficha deja de enseñarlo y
dice por qué.

### Nuevo elemento y Editar elemento (formularios)
Campos Nombre (obligatorio, hasta 120 caracteres), Estado y Nota. «Guardar». Un dato que no vale
sale debajo de su campo y no se guarda nada. Quien no puede gestionar ve «No tienes permiso» en lugar
del formulario.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» en la lista y una rueda en la ficha mientras llega el primer resultado. |
| Vacío | «Todavía no hay elementos» (o «Sin resultados» si hay búsqueda o filtro), con «Nuevo elemento» si puede crear; una ficha sin líneas, «Todavía no hay líneas». |
| Error | «No se pudieron cargar los elementos» con «Reintentar»; en la ficha, «No se pudo cargar el elemento» con el motivo. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). No se reintenta solo: vuelve cuando la app se activa. |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| DEMO-F01 | Crear un elemento | hecho |
| DEMO-F02 | Editar un elemento | hecho |
| DEMO-F03 | Borrar un elemento | hecho |
| DEMO-F04 | Añadir una línea al instante (optimista e idempotente) | hecho |
| DEMO-F05 | Ver el cambio en otra tableta en menos de un segundo | hecho |
| DEMO-F06 | Intentarlo sin permiso | hecho |

### DEMO-F01 Crear un elemento
Estado: hecho
Actor: administrador, responsable
Pantalla: Demo
Pasos:
1. En **Elementos**, pulsa «Nuevo elemento»: se abre el formulario «Nuevo elemento».
2. Escribe el Nombre; Estado («Abierto» de entrada) y Nota son opcionales.
3. Pulsa «Guardar». Vuelves a la lista y el elemento sale el primero, «sin líneas».
4. Salir de «Nuevo elemento» con algo escrito pregunta antes «¿Descartar los cambios?»: «Seguir editando» lo conserva
   y «Descartar cambios» sale sin él, y «Nuevo elemento», abierto otra vez, sale en blanco.
Entra: nada de otras apps.
Sale: el elemento, en un solo paso; Demo avisa de que hay un elemento nuevo
(`demo.item.created`) y se refrescan la lista y las cifras.
Si falla: un Nombre vacío (o solo espacios) o de más de 120 caracteres sale debajo del campo y no se
guarda nada.
Implicados: ninguno

### DEMO-F02 Editar un elemento
Estado: hecho
Actor: administrador, responsable
Pantalla: Ficha del elemento
Pasos:
1. En la ficha, pulsa «Editar»: se abre «Editar elemento» con los datos guardados.
2. Cambia lo que haga falta y pulsa «Guardar». Solo se cambia lo que has tocado; lo demás queda como
   estaba.
3. Vuelves a la ficha con los datos nuevos, y el elemento sube al principio de la lista.
4. Sin abrir el formulario, en la misma ficha: «Marcar como hecho» (o «Reabrir») cambia el estado y
   sale «Marcado como hecho.» (o «Reabierto.»), y «Guardar nota» guarda la nota escrita.
5. Salir de «Editar elemento» con un cambio sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando» lo
   conserva y «Descartar cambios» sale sin él, y el elemento, abierto otra vez para editarlo, sale como está guardado.
   Un cambio que ya se estaba guardando no se descarta.
Entra: el elemento tal como está guardado.
Sale: el elemento cambiado; Demo avisa del cambio (`demo.item.updated`). Guardar sin cambiar nada
no avisa a nadie.
Si falla: los mismos rechazos por campo que al crear. Si el elemento ya no existe (otra persona lo
borró): «Este elemento ya no existe».
Implicados: ninguno

### DEMO-F03 Borrar un elemento
Estado: hecho
Actor: administrador, responsable
Pantalla: Ficha del elemento
Pasos:
1. En la ficha, pulsa «Eliminar»: sale «¿Eliminar este elemento y sus líneas?».
2. Pulsa «Eliminar» para confirmar («Cancelar» no borra nada). Vuelves a la lista tal como la dejaste,
   con su búsqueda, y el elemento ya no está, ni sus líneas, sin que tu ficha llegue a decir que ya no existe.
Entra: el elemento elegido.
Sale: el elemento y sus líneas, borrados; Demo avisa (`demo.item.deleted`). Las otras tabletas que
tengan abierta su ficha ven «Este elemento ya no existe», sin el elemento ni sus botones.
Si falla: «Este elemento ya no existe» si otra persona lo borró antes.
Implicados: ninguno

### DEMO-F04 Añadir una línea al instante (optimista e idempotente)
Estado: hecho
Actor: administrador, responsable
Pantalla: Ficha del elemento
Pasos:
1. En la ficha de un elemento abierto, escribe el texto y la cantidad y pulsa «Añadir línea».
2. La línea aparece **en el acto**, al final, antes de que conteste el servidor.
3. Cuando contesta, la línea provisional se cambia por la guardada sin que se note.
Entra: el elemento, su estado y sus líneas.
Sale: la línea, al final (posición siguiente a la última), y el elemento como recién cambiado; Demo
avisa (`demo.item.line_added`). Repetir es seguro: cada línea lleva un identificador que pone la
tableta, y si la misma línea llega dos veces (un reintento por mala cobertura), la segunda devuelve la
ficha tal cual, **sin duplicar la línea ni volver a avisar**; con el mismo identificador gana la
primera línea guardada, y un reintento de una línea que ya entró se acepta aunque el elemento se haya
cerrado después.
Si falla: si el elemento está «Hecho», la línea provisional **se deshace** y sale «Este elemento está
cerrado: ábrelo para añadir líneas». Sin texto, «Añadir línea» no se puede pulsar, y el texto no pasa
de 200 caracteres; una cantidad que no sea mayor que cero (hasta 3 decimales) sale debajo de su campo.
Si el elemento ya no existe: «Este elemento ya no existe».
Implicados: ninguno

### DEMO-F05 Ver el cambio en otra tableta en menos de un segundo
Estado: hecho
Actor: cualquiera con permiso de ver
Pantalla: Demo, Ficha del elemento
Pasos:
1. Abre la lista (o la misma ficha) en dos tabletas del mismo negocio.
2. En una, crea, cambia, borra o añade una línea.
3. La otra lo enseña en menos de un segundo, sin recargar.
Entra: los avisos de Demo de ese negocio.
Sale: la lista, la ficha y las cifras al día. Cada pantalla recibe el resultado completo, nunca el
aviso suelto.
Si falla: sin conexión, lo pintado se queda con «Reconectando…»; al volver llegan los resultados
completos. Lo hecho en `a` no avisa a las pantallas de `b` (ni al revés).
Implicados: ninguno

### DEMO-F06 Intentarlo sin permiso
Estado: hecho
Actor: empleado
Pantalla: Demo, Ficha del elemento
Pasos:
1. Un empleado abre **Demo**: ve la lista y la ficha, sin «Nuevo elemento», «Editar», «Marcar como
   hecho», «Eliminar», «Guardar nota», «Añadir línea» ni cifras; la nota solo se lee.
2. Si abre a mano el formulario de crear o de editar, ve «No tienes permiso»; si lo intenta por la API
   o el asistente, se rechaza.
3. Una línea, en cambio, la puede añadir con la aprobación de un responsable (por el asistente o la
   API): en lugar del rechazo sale «Hace falta una aprobación» con lo que se aprueba y sus cifras,
   «Añadir una línea: {qty} × {text}» (la cantidad y el texto de esa misma línea), y con el PIN o la
   placa del responsable la línea se añade una vez.
Entra: su papel en ese negocio.
Sale: nada cambia, salvo la línea que aprueba un responsable (queda en **Empleados › Aprobaciones**).
Si falla: «No tienes permiso». Sin sesión, lleva a la entrada. Si le quitan el permiso con la
pantalla abierta, en el siguiente refresco la ficha deja de enseñar el elemento y dice «No tienes
permiso».
Implicados: ninguno

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente y la API, con las mismas reglas y los
mismos permisos. Antes de cambiar o borrar un elemento o de añadirle una línea, el asistente pide confirmar con su
tarjeta (BASE-F97), que nombra el elemento como lo nombran las pantallas, nunca por su id: por su nombre
(«Elemento: Mesa 4»), y el estado con su palabra («Abierto», «Hecho»). Lo que quien pregunta no puede ver no sale.
El asistente llega a cada una por lo que la persona dice («¿cuántos elementos abiertos hay en Demo?», «borra Ensayo
2») y, si nombra un elemento como «el elemento …», le ofrece también la lista con la que lo busca por su nombre.
La ficha y las acciones sobre un elemento (cambiarlo, borrarlo, añadirle una línea) lo toman por su id o por su
nombre, como lo dice la persona: el mismo nombre, sin distinguir mayúsculas, antes que uno que lo contenga
(«borra otoño» encuentra «Ensayo de otoño» si es el único que lo lleva), y la tarjeta enseña el elemento que se va a
tocar, con su nombre entero. Si lo dicho encaja con varios elementos, no sale ninguna tarjeta: el asistente oye
«Hay varios elementos que se llaman «Ensayo»: Ensayo 1, Ensayo 2. Di cuál.» y pregunta cuál; si no encaja con
ninguno, «Ningún elemento se llama «Ensayo»». El «sí» vale solo para el elemento que enseñó la tarjeta (BASE-F97): si
antes de confirmar alguien crea uno que encaja mejor con lo dicho («Mesa» cuando la tarjeta decía «Mesa 4») o el
elemento cambia de nombre, no se toca nada y sale la tarjeta nueva; si lo han borrado, el asistente lo cuenta. Si el
elemento llega por su id junto al nombre de otro, la tarjeta no lee ni enseña ese nombre, que la acción no usa: dice
solo el elemento del id (hub#1272).

### Lo que ofrece: consultas (leen, no cambian nada; todas se pueden seguir en vivo)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los elementos, con búsqueda por nombre, filtro de estado, orden y páginas (hasta 100 por página) | ver | F01–F06 | `demo.item.list` |
| La ficha de un elemento con sus líneas | ver | F02–F06 | `demo.item.detail` |
| Las cifras: total, abiertos, hechos y líneas | gestionar | F05 | `demo.item.stats` |
| Cuántos elementos siguen abiertos (el contador de la campana) | ver | F05 | `demo.item.open_count` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea un elemento | gestionar | F01 | `demo.item.create` |
| Cambia un elemento (solo lo enviado) | gestionar | F02 | `demo.item.update` |
| Borra un elemento y sus líneas | gestionar | F03 | `demo.item.delete` |
| Añade una línea; repetir con el mismo identificador no la duplica | gestionar | F04, F06 | `demo.item.add_line` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Elemento nuevo | Crear | Cuál (`id`) | `demo.item.created` |
| Elemento cambiado | Editar con algún cambio | Cuál (`id`) | `demo.item.updated` |
| Elemento borrado | Borrar | Cuál (`id`) | `demo.item.deleted` |
| Línea añadida | Añadir una línea nueva (no en una repetición) | El elemento (`id`) y la línea (`line_id`) | `demo.item.line_added` |

Qué refresca cada aviso: la lista y las cifras, con los cuatro; la ficha, con «cambiado», «borrado» y
«línea añadida».

### A qué reacciona y lo que necesita de otras apps
Nada: Demo no depende de ninguna app.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver elementos | sí | sí | sí | sí | `demo.view` |
| Gestionar elementos y ver las cifras | sí | sí | sí | no | `demo.manage` |

El propietario y el administrador tienen siempre todos los permisos de todas las apps; el responsable y
el empleado, los que declara cada app. Los papeles de la plataforma (el equipo de ERPlora) no tienen
papel en ningún negocio.

## Para quien lo mantiene

- Ejemplo de los ganchos del Inicio, el que copian los módulos: `DemoConfig`
  declara un paso (`setup`: «Crea tu primer elemento», hecho con `total` de `demo.item.stats`), un panel
  (`widgets`: «Elementos abiertos», `kpi` sobre `demo.item.stats`) y un contador de la campana (`bell`:
  «Elementos de demo abiertos», sobre `demo.item.open_count`, de información, con su titular en plural
  «N elementos de demo abiertos», su frase y «Ver los elementos»). Demo no está en la tienda (`listed = False`):
  base solo la enseña (menú, «Mis apps» y estos ejemplos) con `SHOW_UNLISTED_MODULES` (desarrollo y tests) o en
  un hub de demo, nunca a un cliente.
- Anatomía completa de una app: `apps.py`, `models.py`, `schemas.py`, `queries.py`, `services.py`,
  `events.py`, `live.py`, `api.py`, `admin.py`, `locale/` y un `tests/test_<fichero>.py` por fichero.
- Las rutas no llevan parámetros en la ruta: el `id` viaja en la entrada (consulta en GET, cuerpo en
  POST), porque cada ruta toma **un** parámetro igual a la entrada de su operación.
- La línea es idempotente por `(elemento, client_line_id)` (restricción `demo_line_client_id_unique`);
  `add_line` bloquea la fila del elemento, así que dos líneas a la vez no comparten posición.
- Errores: 422 `invalid_payload` con `fields` por campo (mensaje en el idioma de la petición; sin `id` ni nombre,
  en `called`: «Di qué elemento: su id o su nombre»); 404 `not_found` («Este elemento ya no existe»; por un nombre
  que no tiene nadie, «Ningún elemento se llama «…»»); 409 `demo.item_done` (línea en un elemento hecho); 409
  `demo.item_ambiguous` (un nombre que encaja con varios elementos, con ellos, hasta cinco); 403
  `permission_denied`; 401 `unauthorized`; 404 `app_inactive`. En la ficha, un error de la consulta
  viva que dice que el elemento ya no es de quien mira (`not_found`, `permission_denied`,
  `unauthorized`, `app_inactive`, `app_entitlement_blocked`) deja de pintarlo con sus acciones
  (`ItemDetailPage.vue`, `GONE`); un fallo pasajero (`internal_error`) lo deja a la vista bajo el
  aviso. `permission_denied` se titula «No tienes permiso».
- Cada operación es una herramienta del asistente: `ai=` con su descripción, sus `asks` (las frases en `en` y `es`
  con que una persona la pide; `live.E020`: Demo está en `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1095) y, en las
  acciones, su `risk` (`high` solo para borrar un elemento, que se lleva sus líneas y no se deshace). Los
  `SYNONYMS` del Hub (`base/assistant/relevance.py`) leen «elemento» como `item`, así que «el elemento X» nombra lo que
  tocan sus operaciones y trae la lista que lo busca por su nombre. Las frases reales de la QA del asistente
  (`tests/e2e/qa/probes/*-es-demo-2026-11-08.json`) quedan entre las 15 herramientas que ofrece el turno
  (`tests/test_assistant_asks.py`), y las que nombran el elemento solo por su nombre («elimina Ejemplo QA…») llegan a
  una herramienta que lo toma por ese nombre (hub#1162).
- Un elemento por su id o por su nombre (hub#1162): `ItemRefIn` (`id` o `called`; el id gana), del que heredan
  `ItemPatchIn` y `LineIn`, y `queries.find_item`, que lo busca (el mismo nombre sin distinguir mayúsculas, después
  uno que lo contenga; el primero que encaja decide; los cambiados más recientemente primero) y lo bloquea en las
  escrituras. Es el patrón de los menús (`combo.find_combo`) y las tareas (`task.resolve_task`). El nombre viaja como
  `called` y no como `item`: el turno sube 1 punto a cada herramienta que toma un dato que la frase nombra
  (`live.assistant.relevant`), e «item»/«elemento» nombran también las cosas de Carrito y Tarifas; con `item`, tres
  `asks` de `inventory.product.bulk_create` bajaban del 4.º al 8.º, y con `called` no se mueve ningún `ask` ni sonda
  del Hub. Las tres escrituras declaran `check: demo.item.detail` (`base.assistant.cards.checked`): antes de dibujar la
  tarjeta, el turno busca el elemento como lo hará la escritura, y un nombre que encaja con varios o con ninguno
  vuelve al modelo en lugar de una tarjeta que fallaría tras el sí.
- La tarjeta de confirmación del asistente (BASE-F97, hub#670) nombra el elemento que una escritura señala por su id
  con la marca `refers` de `schemas.py` (`AN_ITEM`, en el `id` de `ItemRefIn`, `ItemPatchIn` y `LineIn`), leída como
  quien pregunta con `demo.item.detail`: el elemento por su `name`, como la lista y el diálogo «Eliminar». Dicho por
  su nombre, `called` lleva la misma marca leída por ese nombre (`AN_ITEM_BY_NAME`), así que la tarjeta dice el
  elemento que la escritura va a encontrar, no solo lo dicho; junto al `id`, que `find_item` usa sin mirar el nombre,
  lo deja sin leer (`unless_given(AN_ITEM_BY_NAME, "id")`, hub#1272; `UNLESS` de
  `tests/test_assistant_card_records.py`). Con eso y su `check`, la huella de la tarjeta lleva el id
  del elemento encontrado y el «sí» vale solo para él (hub#1208, `base/tests/test_assistant_yes_for_its_card.py` y
  `test_the_yes_deletes_only_the_item_its_card_showed_although_another_fits_the_name_better_meanwhile`). Ese `id`
  lleva el título de su pantalla (`T_ITEM`: «Elemento», «Item»), nunca «Registro». Sin persona detrás, sin `demo.view`,
  con un id de otro negocio o de algo que ya no está, el elemento queda fuera, nunca su id
  (`tests/test_assistant_card_records.py`); el trinquete `UNNAMED_REFERENCES` de
  `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca. El estado, la única lista cerrada de
  sus escrituras, sale con las etiquetas de `Item.Status` en cada idioma.
- Ninguna consulta de la lista pide más de 100 filas (el `le=100` de `ItemListIn`): al llegar al final en el móvil,
  la lista crece con una ventana viva más por cada 100 filas (`useServerTable` y `useLiveList`, los de
  `@erplora/ui/components`) y nunca pasa a páginas.
- El administrador de Django tiene CRUD sobre los elementos y sus líneas (en línea), como el de las
  demás apps (PLAN §17 y PLAN-HUB §3.2): es la vía de soporte para reparar una fila, por el
  ORM, sin aviso ni las reglas de `services.py` (ni elemento cerrado ni posición siguiente); las
  pantallas, la API y el asistente escriben por las operaciones. Vive solo en `http://hubs.localhost:8000/admin/`
  (en `a.localhost:8000/admin/`, 404) y entra el staff desde la página «Hubs» del admin del SaaS
  (`platform@example.com` / `platform`); ningún papel de negocio entra en él.
- Entrada en desarrollo: sin sesión, el Hub manda al login del SaaS
  (`http://localhost:8001/hub-login/?hub=a`), que vuelve con un código de un solo uso y el papel en
  ese negocio. Cuentas del SaaS: `owner@example.com` / `owner` (propietario de `a` y `b`) y
  `employee@example.com` / `employee` (empleado de `a`).
- Los papeles de negocio llegan del SaaS tal cual y se guardan con prefijo: `hub_owner`, `hub_admin`,
  `hub_manager` y `hub_employee` (las claves de `role_permissions`); en pantalla solo se ve su nombre
  traducido. Un papel sin el prefijo se rechaza al entrar. Ningún papel de negocio da `is_staff`: los
  papeles de plataforma (superusuario y grupo `support`) solo llegan al Hub por la audiencia
  `hub-admin` (el admin del Hub en `hubs`), sobre una copia local propia del staff, `saas-staff:<id>`,
  separada de la copia de cliente `saas:<id>` y sin papel en ningún hub.
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD (desde el corte S5,
  hub#602): `base` entra en la del hub (`use_hub`) y esta app no hace nada propio para separarlos;
  `two-orgs-isolated` mide la separación de verdad.
- Pruebas por flujo: `tests/e2e/demo-flows.spec.ts` recorre DEMO-F01 a F06 en 390, 834 y 1440 (capturas
  `APP-DEMO-<flujo>-<ancho>`) y la lista con más de 100 elementos (`APP-DEMO-CLOSE-DEMO-*`); las medidas finas siguen en `two-tabs-live`, `optimistic-add-line`,
  `two-orgs-isolated`, `reconnect`, `delete-item`, `create-edit-pages`, `edit-keeps-text`,
  `list-filters-stats`, `datatable` y `employee-permissions`. `tests/e2e/demo.spec.ts` no es de esta
  app: prueba los negocios de demostración (`demo-<hex>`, el `/demo/` del SaaS; README del Hub, «Demo»).

## Lo que NO hace, a propósito

- No tiene precios, impuestos ni nada fiscal: no es una app de negocio.
- No borra ni reordena líneas: con añadir basta para enseñar el patrón optimista.
