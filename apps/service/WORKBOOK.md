# Workbook — Servicios (app)
Prefijo: SERVICE
Alcance MVP: peluquería
Estado de la app: completa (2026-10-21; la foto del servicio, F34 y F35, el 2026-10-30)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `service`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Servicios es el catálogo de lo que vende tu peluquería o tu centro de estética: cada servicio con su precio, su
duración y su categoría, y qué profesionales lo hacen. También guarda los bonos, paquetes de sesiones que una clienta
compra una vez y gasta en varias visitas. De este catálogo leen la agenda, el TPV y la reserva online.

### En detalle

Servicios es el **catálogo de lo que vende una peluquería o un centro de estética cuando lo que se
vende no es un artículo**: cada servicio con su nombre, su tarifa, su precio, su duración, su
categoría y su categoría fiscal (el IVA con el que se cobra), y **qué profesionales lo hacen**, con su
duración y su precio propios si los tienen. De este catálogo leen la agenda de Citas (qué se reserva,
cuánto dura y con quién), el TPV de Ventas (qué se cobra), la página de Reservas online (qué se puede
reservar desde fuera y si se enseñan su precio y su duración) y Tarifas (los precios especiales de un
servicio).

También guarda los **bonos**: un bono es un paquete de sesiones de servicios concretos que una
clienta compra una vez y gasta en varias visitas. Un bono paga una línea de servicio entera, no un
importe (no es una tarjeta regalo), y la titular es una sola clienta.

### Quién la usa y qué hace cada uno

- El **empleado** (recepción, caja): ve el catálogo, las categorías y los bonos, da de alta servicios,
  ve los bonos vendidos y sus movimientos, concede un bono a una clienta y gasta sesiones.
- El **responsable**: además edita servicios y categorías, crea y edita bonos, asigna profesionales a
  un servicio, anula o ajusta un bono vendido y ve los bonos que se quedaron sin cliente.
- El **propietario** y el **administrador**: además archivan servicios, eliminan categorías y bonos y
  cambian los ajustes.

Solo lo usa la peluquería: la plantilla de restaurante no lo trae y ningún flujo de restaurante
depende de él.

## Referencia adoptada

- **Catálogo de salón** (Fresha, Vagaro, Mangomint, DaySmart, Square Appointments): un servicio =
  nombre, precio, duración y categoría; archivar en vez de borrar; un servicio de precio no cerrado
  («Desde», «Variable») se cobra preguntando el importe.
- **Quién hace cada servicio se asigna en el servicio** (Fresha «Team members», Square Appointments,
  Vagaro, Mangomint, Odoo Appointments), con la duración y el precio propios de cada profesional.
- **Bonos** (Mindbody, Vagaro, Boulevard, Fresha): el bono se paga al venderlo y gastarlo no emite
  documento fiscal; cubre líneas de servicio, no importes; la caducidad cuenta desde la compra; lo
  vendido conserva las condiciones con que se vendió; regalar o corregir es un movimiento aparte con
  motivo; anular solo un bono que no se ha usado.
- **La venta de un bono dicha después** (Phorest, Square Appointments, DaySmart, Jane, MyTime y Pabau pagan la
  comisión de un bono con cada sesión, al hacerla; Phorest rehace su informe de comisiones hacia atrás cuando la
  comisión se asigna después de la venta, y Fresha solo lleva un cambio al periodo abierto cuando ese periodo ya se
  liquidó en la app): vale desde ese momento para las sesiones, y la línea deja de contar para quien lo vendió en el día
  de su venta, como si se hubiera dicho al concederlo. Esta app no registra liquidaciones de comisiones.
- Decisiones que mandan aquí: ADR-0386 (un bono cubre líneas; una tarjeta regalo,
  importes), ADR-0390 (la titularidad nace al venderlo, el reloj arranca en la compra y no se
  transfiere) y ADR-0085 (el IVA se enlaza por la categoría fiscal de Impuestos).

## Antes de empezar

1. Servicios enciende con él **Impuestos**, **Personal** y **Clientes**, y no se pueden apagar
   mientras Servicios esté encendida: la categoría fiscal de cada servicio es de Impuestos, los
   profesionales son de Personal y la titular de un bono es una ficha de Clientes.
2. En **Impuestos → Categorías** tiene que haber al menos una categoría fiscal activa: sin ella el
   formulario de servicio avisa «Todavía no hay categorías fiscales. Configúralas en Impuestos antes
   de añadir servicios.».
3. Crea las categorías que quieras para agrupar el catálogo (SERVICE-F07) y da de alta los servicios
   (SERVICE-F01). Para muchos a la vez, el asistente los da de alta de golpe (SERVICE-F06). Hasta que
   haya un servicio que se pueda cobrar, el Inicio te lo recuerda con «Tu catálogo de servicios».
4. Abre cada servicio y asígnale los profesionales que lo hacen (SERVICE-F31). Mientras un servicio
   no tenga a nadie asignado, la agenda deja que lo haga todo el equipo reservable (SERVICE-F33).
5. Crea los bonos en **Bonos y paquetes** (SERVICE-F12) poniendo siempre **Usos**: vacío significa
   sesiones ilimitadas.
6. En **Ajustes** elige la duración, el margen y la categoría fiscal que toma un servicio nuevo cuando
   no se dicen (SERVICE-F11).

Los importes (el precio de un servicio y el de cada profesional, el precio cerrado y el descuento en importe
de un bono, lo pagado por un bono) van en **la moneda del negocio**, la de su país, la que dice **Ajustes →
Negocio** (euros en España, złoty en Polonia, yenes en Japón), con sus decimales (el yen no tiene), escritos
con coma o punto: «1500» es un precio de 1500 yenes en Japón y de 1.500,00 € en España, y Ventas lo cobra igual.
Mientras el negocio no contesta, un importe sale como «—», nunca en euros ni con decimales supuestos. Los ejemplos
de este documento son de un negocio de España, en euros.

## Pantallas

Servicios se abre desde el menú **Servicios** y tiene tres pestañas: **Servicios**, **Categorías** y
**Bonos y paquetes**, más **Ajustes** para quien puede cambiarlos. Lo que una persona no puede hacer
no aparece, y la app lo rechaza aunque lo intente por la API o por el asistente.

### Servicios
Aquí está tu catálogo de servicios. La lista enseña cada uno con su foto, su categoría, su tarifa, su precio, su
duración y si ya se puede cobrar; búscalos, fíltralos y ordénalos. Con **Nuevo servicio** das de alta uno; toca una
fila para cambiarlo y decir qué profesionales lo hacen, y **Archivar** deja de ofrecerlo sin perder su historia.

#### Detalle
Tabla con buscador «Buscar servicio…», columnas **Nombre** (con la miniatura de la foto delante o, sin foto, el icono
de Servicios), **Categoría, Tarifa** (Precio fijo, Por hora,
Desde, Variable, Gratis), **Precio** (en la moneda del negocio), **Duración (min)** y **Estado**: **Activo**, **Sin configurar** (con
el motivo debajo, «Sin categoría fiscal: no se puede cobrar») o **Archivado**. Se ordena por
cualquier columna y, con el botón **Filtros**, se filtra por Nombre, Categoría, Tarifa, Precio
(desde–hasta, en la moneda del negocio), Duración y Estado (el filtro de Estado en **Archivado** cambia a la vista de
archivados): un extremo que no se puede leer lo dice debajo de su campo, con las mismas palabras que el precio del
servicio («Esto no es un importe…», «Este importe no puede ser negativo.» o las dos lecturas de «1.000»), o «Escribe un
número entero.» en la Duración, y no filtra; 50 por página. Es la misma tabla en el teléfono: se ven el nombre y el precio, y lo que no cabe sale
al abrir la fila con su flecha.

**Nuevo servicio** abre el formulario: **Nombre, Tarifa, Precio (<moneda>)** (en la moneda del negocio y
con sus decimales: «Precio (EUR)» y «22,50» en España, «Precio (JPY)» y «1500» en Japón; solo «Precio»
mientras el negocio no contesta; al salir del campo se reescribe con la notación del idioma, y no antes de
que conteste), **Duración (min)**, **Margen después (min)** (el tiempo libre que deja cada cita para limpiar o
preparar; vacío, el de los Ajustes), **Categoría** («Sin categoría» o
una de la lista) y **Categoría fiscal** (sin opción vacía; viene elegida la de los Ajustes) y el
botón **Crear servicio**. Tocar una fila (o su **Editar**) abre «Editando servicio — <nombre>» con el
botón **Guardar cambios** y, debajo, **Profesionales que lo hacen** (SERVICE-F31, F32). Por fila:
**Editar** y **Archivar**; en la vista de archivados, **Restaurar**. **Archivar** pide confirmar:
«Archivar servicio» — «<nombre> — dejará de ofrecerse y de poder reservarse. Se conservan su
histórico y las citas ya reservadas.» y, si Citas tiene citas próximas con él, «{count} citas
próximas siguen usando este servicio. Conservan su reserva, precio y duración; solo dejan de
admitirse reservas nuevas.».
Un servicio se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba. En la vista de archivados, un enlace no abre la ventana, y
el enlace de un servicio que se archivó después tampoco: dice «Este servicio está archivado. Restáuralo para
editarlo.» y deja la lista.

La foto del servicio (SERVICE-F34 y F35): para quien puede editar servicios, el formulario lleva «Foto»,
con la foto (o las iniciales y «Sin foto: se ven sus iniciales»), «Elegir de la librería» y «Subir foto»
si no tiene, o «Cambiar» y «Quitar foto» si la tiene, y la nota «JPG, PNG o WebP de hasta 2 MB». La
ventana «Librería de imágenes» es la de Inventario, con «Peluquería» y «Estética» primero; mientras sube
la foto, el botón dice «Subiendo foto…».

### Categorías
Las categorías agrupan tus servicios en la lista, en el TPV y en la reserva online, por ejemplo «Corte», «Color» o
«Estética», y una puede ir dentro de otra. Aquí las creas, las ordenas, les cambias el nombre y las eliminas; al
eliminar una, sus servicios se quedan sin categoría.

#### Detalle
Tabla con buscador «Buscar categoría…» y columnas **Nombre, Categoría padre, Orden** y **Servicios**
(cuántos servicios en oferta tiene). **Nueva categoría** abre el formulario: **Nombre, Categoría
padre** («Sin padre (raíz)» u otra) y **Orden**, con **Crear categoría** / **Guardar cambios**. Por
fila: **Editar** y **Eliminar**; **Eliminar** pide confirmar: «Eliminar categoría» — «<nombre> — la
categoría desaparece; los servicios que contiene se conservan, sin categoría.» y, si tiene servicios,
«{count} servicios se quedarán sin categoría.» (con uno, «1 servicio se quedará sin categoría.»).
Una categoría se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba.

### Bonos y paquetes
Aquí creas los bonos que vendes: su nombre, los servicios que incluye con sus sesiones, su precio o su descuento,
cuántos usos da y cuántos días vale. De cada bono ves quién lo ha comprado y sus movimientos, y desde ahí gastas una
sesión fuera del cobro, regalas sesiones o anulas uno vendido por error. Arriba, **Bonos sin cliente** reúne los
bonos cuya clienta se eliminó.

#### Detalle
Arriba, **Bonos sin cliente** (solo responsable, propietario y administrador). Tabla con buscador
«Buscar paquete…», columnas **Nombre, Descuento, Precio cerrado, Líneas** y **Estado** (Activo,
Archivado o Eliminado). En **Filtros**, el filtro de Estado en **Eliminado** cambia a la vista de los bonos
eliminados del catálogo que alguien compró: por fila solo **Movimientos** y **Bonos vendidos**.
Un bono se abre en una ventana sobre la lista, con su propia dirección: al recargar o al abrir su enlace,
también en otra pestaña, vuelve abierto, y en el teléfono ocupa toda la pantalla. Arriba, junto a cerrar, **Copiar
enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás del navegador o del teléfono la
cierra y deja la lista como estaba. En la vista de eliminados, un enlace no abre la ventana, y
el enlace de un bono que se eliminó después tampoco: dice «Este paquete se eliminó.» y deja la lista.
**Nuevo paquete** abre el formulario: **Nombre, Tipo de descuento** (Porcentaje o Importe fijo),
**Descuento (%)** o **Descuento (<moneda>)**, **Precio cerrado (<moneda>)** (en la moneda del negocio:
«Precio cerrado (PLN)» en Polonia; sin el código, «Descuento (importe)» y «Precio cerrado», mientras el
negocio no contesta; «Déjalo vacío para que valga la suma de sus líneas menos el descuento.»), **Vigencia (días)** («Días canjeables desde la compra; vacío = no
caduca.»), **Usos** («Usos que concede el bono; vacío = ilimitados.») y **Servicios incluidos**: una
fila por servicio con **Servicio** y, debajo, **Sesiones** y «Quitar línea»; **Añadir servicio**; botón **Crear
paquete**. Al editar, en lugar de las líneas sale «Los servicios incluidos no se cambian una vez
creado: elimina este paquete y crea uno nuevo.». Por fila: **Editar, Movimientos, Bonos vendidos** y
**Eliminar** (con «Eliminar paquete»: «<nombre> — el paquete y sus {count} líneas (o «su línea») salen del catálogo
y ya no se pueden vender; los bonos ya vendidos se siguen pudiendo gastar y los encuentras filtrando
Estado por Eliminado.»).

Hojas que se abren encima, todas con **Cerrar** y una tabla por páginas, como las de las pantallas: lo que no cabe
espera bajo la fila, que se abre con su flecha. «Cargando…» mientras llegan, su vacío y su error. Sus fechas, y la
caducidad que enseña **Ajustar**, son las del calendario del negocio (la zona horaria de «Ajustes»), aunque el
aparato esté en otra zona:

- **Movimientos del bono**: cada sesión y cada ajuste de ese bono, de todas las clientas, el más
  reciente primero, con Fecha, Movimiento (**Reservada**, **Entregada**, **Liberada**, **Caducada**,
  **Devuelta**, **Cortesía**, **Corrección**), Detalle (el servicio de la sesión, o lo que movió el ajuste), Cliente,
  Quién (o «la plataforma» si no fue una persona) y por qué, Profesional (en una sesión gastada diciendo quién la hizo) y Venta. Vacía: «Este bono aún no se ha
  usado.».
- **Bonos vendidos**: una fila por compra, con Cliente, Estado (**Activo** o **Anulado**, y **Caducado** si lo
  está), Sesiones («2 usadas · quedan 3»; «1 usada · queda 1»; o «· sin límite»), Vendido (la fecha), Importe,
  Caducidad (la fecha o «No caduca»), Venta y Cambios (lo regalado o corregido después; en una anulada, «Anulado por
  {who} el {when}», o «por la plataforma» si no fue una persona, y el motivo). Se ordena por la fecha de venta o por el importe. Acciones de la fila
  **Gastar una sesión** (en un bono sin anular ni caducar y al que le queda alguna sesión, o sin límite),
  **Ajustar** y **Anular** cuando proceden y para quien puede.
  Vacía: «Nadie ha comprado este bono todavía.».
  - **Gastar una sesión** abre su ventana: «Da por entregada una sesión del bono «<bono>» de <clienta>, fuera
    del cobro.», el saldo «Quedan {n} sesiones · {after} después de esta» («Queda 1 sesión · 0 después de
    esta»; «Sin límite de sesiones» en uno sin límite), **Servicio** (solo los que cubre
    el bono; con uno solo, ya elegido), **Profesional** (el equipo de Personal; «Quién la hizo: lo que vale la
    sesión cuenta en su producción en Ventas. Opcional.»), **Nota** y los botones **Cancelar** y **Gastar
    sesión**. Mientras comprueba el bono, «Comprobando el bono…».
- **Bonos sin cliente**: los bonos vivos cuya ficha se eliminó o se anonimizó, con Bono, Quedan («Quedan {count}
  sesiones», «Queda 1 sesión», «Sin límite de sesiones» o «Agotado», y «Caducado» si lo está), Importe, Cliente
  borrado (la fecha) y Referencia del cliente. Vacía: «Ningún bono se ha quedado sin cliente.».

### Ajustes
Aquí decides lo que toma un servicio nuevo cuando no lo dices: su duración, su tiempo de margen y su categoría
fiscal; y si la reserva online enseña los precios y la duración y deja reservar. Solo la ve quien puede cambiar los
ajustes.

#### Detalle
Solo para quien puede cambiarlos. Campos: «Duración por defecto (min)», «Tiempo de margen por
defecto (min)», «Categoría fiscal por defecto», «Mostrar precios», «Mostrar duración» y «Permitir
reserva online»; botón **Guardar**. Mientras el negocio no ha guardado nunca, salen los de fábrica
(60 min, 0 min, ninguna categoría, sí, sí, sí). Guardado: «Ajustes guardados.».

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado. |
| Vacío | «Sin servicios.», «No hay categorías.» o «No hay paquetes.»; con búsqueda o filtro, «Sin resultados». |
| Error | El aviso de la tabla con «Reintentar». Un rechazo de un formulario sale dentro del formulario, cada motivo debajo de su campo, sin perder lo tecleado; el de una acción de fila, en su confirmación o en un aviso que flota, sin mover la tabla. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

Importes, duraciones y fechas salen con el formato del idioma de quien mira.

## Cambios sin guardar en Android

En las ventanas de alta y edición de esta app, el botón atrás del móvil pregunta «¿Descartar los cambios?»
cuando hay algo escrito o elegido sin guardar: «Seguir editando» conserva lo tecleado y «Descartar cambios»
cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| SERVICE-F01 | Dar de alta un servicio | hecho |
| SERVICE-F02 | Editar un servicio | hecho |
| SERVICE-F03 | Poner un servicio a precio abierto | hecho |
| SERVICE-F04 | Archivar un servicio | hecho |
| SERVICE-F05 | Ver y restaurar los servicios archivados | hecho |
| SERVICE-F06 | Dar de alta muchos servicios de golpe | hecho (asistente y API; no hay importador en pantalla) |
| SERVICE-F07 | Crear y editar categorías | hecho |
| SERVICE-F08 | Eliminar una categoría | hecho |
| SERVICE-F09 | Vender un servicio en el TPV | hecho (lo hace Ventas, SALE-F38) |
| SERVICE-F10 | Dar el catálogo a Citas, Ventas, Reservas online y Tarifas | hecho |
| SERVICE-F11 | Cambiar los ajustes de Servicios | hecho |
| SERVICE-F12 | Crear un bono | hecho |
| SERVICE-F13 | Editar o eliminar un bono | hecho |
| SERVICE-F14 | Vender un bono a una clienta | hecho — la concesión, por el asistente y la API; la venta en el TPV, no (ver «Lo que queda fuera») |
| SERVICE-F15 | Consultar los bonos de una clienta | hecho (asistente y API) |
| SERVICE-F16 | Ver quién ha comprado un bono | hecho |
| SERVICE-F17 | Anular un bono vendido por error | hecho |
| SERVICE-F18 | Regalar sesiones, alargar la caducidad o corregir el saldo | hecho |
| SERVICE-F19 | Ver los movimientos de un bono | hecho |
| SERVICE-F20 | Un bono caduca | hecho |
| SERVICE-F21 | Gastar una sesión fuera del cobro | hecho |
| SERVICE-F22 | Pagar una línea con un bono | hecho (con Ventas, SALE-F27) |
| SERVICE-F23 | Soltar la sesión si la línea o la cuenta desaparecen | hecho |
| SERVICE-F24 | Dar por gastadas las sesiones al cobrar | hecho (conceder los bonos vendidos en el tique, no: ver «Lo que queda fuera») |
| SERVICE-F25 | La sesión retenida que nadie cobra vuelve sola | hecho (al leer y con la tarea programada) |
| SERVICE-F26 | Devolver la sesión al devolver la venta | hecho (con Ventas, SALE-F32) |
| SERVICE-F27 | Devolver la sesión al anular la venta | hecho (anular los bonos vendidos en ella, no: ver «Lo que queda fuera») |
| SERVICE-F28 | Unir dos fichas: los bonos pasan a la que queda | hecho |
| SERVICE-F29 | Eliminar o anonimizar una ficha: sus bonos quedan sin cliente | hecho |
| SERVICE-F30 | Rescatar los bonos sin cliente | hecho (la lista; un bono no se pasa a otra ficha) |
| SERVICE-F31 | Asignar un profesional a un servicio | hecho |
| SERVICE-F32 | Cambiar o quitar un profesional de un servicio | hecho |
| SERVICE-F33 | Saber quién puede hacer un servicio | hecho |
| SERVICE-F34 | Elegir la imagen de un servicio desde la librería | hecho |
| SERVICE-F35 | Subir una foto propia del servicio | hecho |
| SERVICE-F36 | Decir después qué venta cobró un bono | hecho (asistente y API); en **Bonos vendidos**, no (ver «Lo que queda fuera») |
| SERVICE-F37 | Rellenar los campos propios del negocio en un servicio y buscar por ellos | hecho |

### SERVICE-F01 Dar de alta un servicio
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Inicio, Servicios
Pasos:
1. En el **Inicio**, mientras no haya ningún servicio que se pueda cobrar, «Termina de configurar tu
   negocio» trae «Tu catálogo de servicios» («Añade los servicios que vendes, con su precio y su
   duración.»), «Importante», a quien puede dar de alta servicios. «Configurar» lleva a **Servicios**.
2. En **Servicios** pulsa **Nuevo servicio**.
3. Escribe el Nombre, elige la Tarifa (viene **Precio fijo**), el Precio, la Duración (min) y, si quieres, el
   Margen después (min): el tiempo que la agenda deja libre tras cada cita del servicio. Elige
   una Categoría o deja «Sin categoría». Por el asistente, un servicio pedido sin decir su precio («da de
   alta el corte y peinado») no saca la tarjeta: antes pregunta cuánto cuesta, y solo es gratis si la
   persona lo dice. La tarjeta dice primero el nombre, el precio y la duración con los que se crea; si no
   se dijo la duración, la de los Ajustes.
4. Elige la Categoría fiscal (son las de Impuestos, por su nombre y su tipo; viene la de los Ajustes
   si hay una). Sin ella, al pulsar **Crear servicio** la Categoría fiscal sale marcada con «Rellena este
   campo.» y no se crea nada. Por el asistente, si ni la frase ni los Ajustes traen una categoría fiscal,
   antes de sacar la tarjeta pone la que comparten los demás servicios del negocio o, si no tienen ninguna
   o son distintas, pregunta cuál. **Crear servicio** no se puede pulsar si Impuestos aún no tiene ninguna
   categoría fiscal (sale su aviso) ni mientras el negocio no haya dicho todavía su moneda, porque el precio se lee en ella (sin ella, «1500» yenes se guardaría como 150 000);
   hasta entonces, salir del precio lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un importe», y en
   cuanto llega la moneda se leen en ella.
   Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
   motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, **Crear servicio** se enciende.
5. Pulsa **Crear servicio**: el formulario se cierra y el servicio sale en la tabla como **Activo**.
Entra: las categorías de Servicios y las categorías fiscales activas de Impuestos.
Sale: el servicio en oferta y reservable (`service.service.created`); desde ese momento lo ven la
agenda y el TPV y, si se reserva online, la página de Reservas online. Lo que no se dice toma los Ajustes: duración, margen después,
reserva online y categoría fiscal; sin Ajustes, 60 min, sin margen y con reserva online. Con el primer
servicio en oferta y con su categoría fiscal activa, «Tu catálogo de servicios» queda «Hecho» en el Inicio
sin recargar; si se archivan todos (SERVICE-F04) o ninguno tiene ya una categoría fiscal activa, el paso
vuelve a pendiente solo, y al restaurar uno (SERVICE-F05) vuelve a «Hecho».
Si falla: dentro del formulario, cada motivo debajo de su campo: un importe que no se entiende
(«Esto no es un importe. Escribe una cifra, por ejemplo 12,50.», también con el símbolo de otra moneda:
«22,50 €» en un negocio de Polonia), uno que se lee de dos maneras o uno negativo; una categoría eliminada («Esa categoría no está disponible: no existe en este negocio o se
ha eliminado.»); una categoría fiscal que no existe o está desactivada («Esa categoría fiscal no
existe en Impuestos o está desactivada.»); sin ninguna categoría fiscal, el aviso de Impuestos. Lo
tecleado se conserva. Si al pulsar **Crear servicio** el primer campo marcado ha quedado fuera de la vista (el formulario bajado hasta el final, en el teléfono), el formulario sube hasta él, también cuando lo marca el propio formulario sin enviar nada (un precio negativo). El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo.
El coste interno, que solo se da por el asistente o la API, lo escribe solo quien ve los costes: un alta con coste de
quien no los ve se rechaza como una operación sin permiso y no se guarda nada; sin coste, el servicio cuesta 0.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el servicio se creó. Si
vuelves a crearlo no se duplicará.»; al volver a pulsar **Crear servicio**, si ya se había creado, se queda ese. Si antes
se cambia algo y ya se había creado, no se crea otro: «El servicio Corte de mujer ya está creado, tal como estaba antes de
tus últimos cambios. Búscalo en Servicios: si vuelves a crearlo, saldrá otro.».
Implicados: TAX-F01, BASE-F01, BASE-F119, BASE-F114 (el personal de ERPlora recupera desde una copia aparte los servicios que se
perdieron, cada uno por esta misma alta)

### SERVICE-F02 Editar un servicio
Estado: hecho
Actor: responsable, asistente
Pantalla: Servicios
Pasos:
1. Toca la fila del servicio o su **Editar**: se abre «Editando servicio — Corte de mujer» con sus datos. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el
   atrás la cierra.
2. Cambia Nombre, Tarifa, Precio, Duración, Margen después, Categoría o Categoría fiscal (esta no se puede vaciar).
3. Pulsa **Guardar cambios**: se guarda también lo escrito en las filas de «Profesionales que lo hacen» (sus minutos y
   su precio propios) y se asigna a la persona elegida en «Añadir profesional…», el formulario se cierra y la tabla se
   pone al día sola. Cerrar la ventana con algo escrito sin guardar, también en esa sección, pregunta «¿Descartar los
   cambios?»; con «Descartar cambios» se cierra sin ello, y abierta otra vez sale como está guardado, esa sección incluida.
Entra: el servicio completo.
Sale: el servicio cambiado (`service.service.updated`); se cambia solo lo que se tocó. Las citas ya
reservadas conservan el nombre, el precio y la duración que tenían; los bonos ya vendidos no cambian.
Si falla: los mismos motivos que al darlo de alta, cada uno debajo de su campo; una fila de «Profesionales que lo hacen»
que no se puede guardar, o una persona que no se puede asignar, deja la ventana abierta, con el motivo en esa sección, lo
escrito como estaba y el servicio sin guardar todavía; un servicio que ya no existe,
«Ese servicio no existe en este negocio.», también desde su enlace, que deja la lista; quien no puede editar los
servicios ve la lista, sin la ventana, y el aviso «No tienes permiso para abrir esto.». Un servicio cuya categoría se
eliminó sale «Sin categoría» y se guarda sin problema.
Cambiar el coste interno es de quien ve los costes: a quien no los ve se le rechaza como una operación sin permiso.
Implicados: SERVICE-F31, BASE-F119, APPOINTMENT-F02

### SERVICE-F03 Poner un servicio a precio abierto
Estado: hecho
Actor: responsable, asistente
Pantalla: Servicios
Pasos:
1. En el formulario elige la Tarifa **Desde**, **Por hora**, **Variable** o **Gratis** (o pídeselo al
   asistente: «Mechas desde 65 €»).
2. La columna Tarifa lo enseña.
Entra: el servicio.
Sale: el servicio con su tarifa (`service.service.updated`). Para Ventas, un servicio que no es de
precio fijo pide el importe al cobrarlo, con su precio como sugerencia; «Gratis» no fuerza el precio a
0. Los precios mínimo y máximo (asistente y API) se guardan; el mínimo no puede pasar del máximo.
Si falla: una tarifa fuera de las cinco o un mínimo por encima del máximo se rechazan con su motivo.
Implicados: SALE-F09

### SERVICE-F04 Archivar un servicio
Estado: hecho
Actor: propietario, administrador, asistente
Pantalla: Servicios
Pasos:
1. En la fila del servicio pulsa **Archivar**.
2. Lee «Archivar servicio»: «Corte de mujer — dejará de ofrecerse y de poder reservarse. Se conservan su
   histórico y las citas ya reservadas.» y, si Citas está activa y tiene citas próximas con ese
   servicio, cuántas son: «3 citas próximas siguen usando este servicio. Conservan su reserva, precio y
   duración; solo dejan de admitirse reservas nuevas.» (con una, «1 cita próxima sigue usando este servicio.
   Conserva …»).
3. Pulsa **Archivar** (o **Cancelar**). La fila desaparece de la lista.
Entra: el servicio y, si Citas está activa y quien archiva ve citas, cuántas citas pendientes o
confirmadas lo usan desde ahora.
Sale: el servicio fuera de oferta, no borrado (`service.service.archived`): deja de salir en la
agenda, en el TPV, en la página de Reservas online y en el selector de líneas de un bono. Las citas ya reservadas, los
bonos que lo incluyen y los profesionales asignados no cambian.
Si falla: en la confirmación, el motivo (por ejemplo, «Ese servicio no existe en este negocio.»).
Archivar uno ya archivado no cambia nada. El aviso de citas es un consejo: nunca impide
archivar, y si Citas no contesta la confirmación sale sin esa línea.
Implicados: APPOINTMENT-F01, APPOINTMENT-F26

### SERVICE-F05 Ver y restaurar los servicios archivados
Estado: hecho
Actor: responsable, asistente
Pantalla: Servicios
Pasos:
1. En **Filtros**, elige **Archivado** en Estado y pulsa **Aplicar**: la tabla enseña solo los archivados.
2. En la fila pulsa **Restaurar** (no pide confirmación).
3. El servicio vuelve a la lista como antes, con su nombre, precio, duración y categoría.
Entra: los servicios archivados.
Sale: el servicio otra vez en oferta y reservable (`service.service.restored`).
Si falla: en un aviso que flota, «No se pudo restaurar el servicio» o «Ese servicio no existe en este
negocio.». Restaurar uno que ya está en oferta no cambia nada. En la vista de archivados la fila no
ofrece Editar ni Archivar y tocarla no abre nada.
Implicados: SERVICE-F04

### SERVICE-F06 Dar de alta muchos servicios de golpe
Estado: hecho (asistente y API; no hay importador en pantalla)
Actor: responsable, asistente
Pantalla: ninguna
Pasos:
1. Pide al asistente que cree una lista de servicios (hasta 500), cada uno con nombre, precio,
   duración y, si quieres, categoría fiscal y categoría. El precio de cada uno se dice siempre (0 si es
   gratis): si falta, el asistente lo pregunta antes de la tarjeta.
2. Antes de crearlos, la tarjeta de confirmación dice cada servicio por su nombre («Servicios: Corte, Tinte,
   Peinado»), todos, aunque sean más de cuatro, y, debajo, las categorías y las categorías fiscales
   que llevan, una vez cada una («Categoría: Peluquería», «Categoría fiscal: Servicio — general · 21 %»).
3. El asistente responde cuántos se crearon.
Entra: la lista de servicios.
Sale: los servicios, todos o ninguno, cada uno con su aviso (`service.service.created`). Lo que una
línea no dice toma los Ajustes, como el alta suelta.
Si falla: una línea mal formada, con una categoría o una categoría fiscal que no existen, rechaza el
lote entero antes de crear nada, con el motivo de cada línea en su campo (por ejemplo, el precio
de la cuarta línea). Por el asistente, una categoría dicha con palabras que no existe o que casa con varias no saca
la tarjeta: el asistente pregunta cuál.
Implicados: SERVICE-F01, SERVICE-F11

### SERVICE-F07 Crear y editar categorías
Estado: hecho
Actor: responsable, asistente
Pantalla: Categorías
Pasos:
1. En **Categorías** pulsa **Nueva categoría**.
2. Escribe el Nombre y, si quieres, elige la Categoría padre y un Orden.
3. Pulsa **Crear categoría**. Para cambiarla, toca la fila o su **Editar** («Editando categoría —
   Color»), cambia lo que haga falta y pulsa **Guardar cambios**. Esa ventana tiene su propia dirección: con
   **Copiar enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
Entra: las categorías vivas del negocio.
Sale: la categoría (`service.category.created`, `service.category.updated`), que aparece en el campo
Categoría del formulario de servicio y en el filtro de la columna Categoría. Las listas y el TPV las
ordenan por Orden y nombre.
Si falla: un nombre que ya tiene otra categoría viva (sin distinguir mayúsculas ni espacios de más)
sale debajo del campo: «Ya hay una categoría con ese nombre. Elige otro nombre.». Una categoría no
puede ser su propio padre ni colgar de una de sus hijas: «Una categoría no puede colgar de sí misma
ni de una de sus subcategorías.». Un padre eliminado: «Esa categoría padre no está disponible: no
existe en este negocio o se ha eliminado.». El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo.
El enlace de una categoría que ya no existe dice «Esa categoría no existe en este negocio.» y deja la lista; quien no
puede editar categorías ve la lista, sin la ventana, y el aviso «No tienes permiso para abrir esto.».
Implicados: SERVICE-F01, SERVICE-F08, BASE-F114 (el personal de ERPlora recupera desde una copia aparte las categorías
que el negocio ya no tiene, cada una por esta misma alta)

### SERVICE-F08 Eliminar una categoría
Estado: hecho
Actor: propietario, administrador
Pantalla: Categorías
Pasos:
1. En la fila de la categoría pulsa **Eliminar**.
2. Lee «Eliminar categoría» y, si tiene servicios, cuántos se quedarán sin categoría.
3. Pulsa **Eliminar** (o **Cancelar**). La fila desaparece.
Entra: la categoría y cuántos servicios en oferta tiene.
Sale: la categoría eliminada, no borrada (`service.category.deleted`); su nombre queda libre. Sus
servicios se quedan **sin categoría** y sus subcategorías pasan a colgar de su padre (o a ser raíz).
Si falla: en la confirmación, el motivo (por ejemplo, «Esa categoría no existe en este negocio.»).
Implicados: SERVICE-F07, SERVICE-F02, BASE-F114 (desde una copia aparte, la categoría eliminada vuelve como una nueva,
con los servicios perdidos dentro y con lo que el negocio conserva donde lo dejó eliminarla: sus servicios sin
categoría y sus subcategorías donde colgaba ella, que Recuperaciones cuenta aparte («Enlaces de servicios a
categorías», «Enlaces de subcategorías a categorías»). Lo que el negocio movió después se queda donde está, y
Recuperaciones lo dice en las notas de la categoría; lo que cambió sin moverlo mientras volvía la categoría también se
queda como lo dejó, y Recuperaciones lo cuenta «sin crear» con su porqué. Si se pide otra vez, la categoría ya es del
negocio y no se rellena: lo que le quitó después se queda fuera; si la recuperación que la trajo falló a medias,
pedirla otra vez desde la misma copia la rellena con lo que el negocio conserva sin tocar)

### SERVICE-F09 Vender un servicio en el TPV
Estado: hecho (lo hace Ventas, SALE-F38)
Actor: empleado
Pantalla: Ventas: Vender
Pasos:
1. En la tira de categorías del TPV, **Todos** y **Servicios** enseñan cada servicio en oferta con su
   precio y su duración (también salen en el buscador).
2. Un servicio **Sin configurar** sale con la marca «Falta el IVA» y no se vende.
3. Un servicio que no es de precio fijo pide el importe, con su precio como sugerencia.
Entra: los servicios en oferta, su tarifa y su categoría fiscal.
Sale: la línea de venta con el servicio; Servicios no anota nada por vender un servicio suelto.
Si falla: lo dice Ventas (SALE-F38).
Implicados: SALE-F01, SALE-F38

### SERVICE-F10 Dar el catálogo a Citas, Ventas, Reservas online y Tarifas
Estado: hecho
Actor: sistema, asistente
Pantalla: ninguna
Pasos:
1. Quien reserva (la agenda de Citas y la página de Reservas online), cobra (el TPV de Ventas) o pone
   precios (Tarifas) no abre Servicios: lee su lista de servicios en oferta o un servicio concreto.
2. La lista trae solo los servicios en oferta, con nombre, tarifa, precio, mínimo y máximo, duración,
   margen, si es reservable, su categoría y su categoría fiscal (y si le falta); también los que aún
   no tienen categoría fiscal, marcados.
Entra: el catálogo.
Sale: nada; Servicios no guarda quién lo lee.
Si falla: cada lector decide.
Implicados: APPOINTMENT-F01, SALE-F01, ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, PRICING-F07,
WHATSAPP_INBOX-F21, INVOICE-F47

### SERVICE-F11 Cambiar los ajustes de Servicios
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes
Pasos:
1. Abre **Servicios → Ajustes**.
2. Cambia los campos y pulsa **Guardar**.
3. Sale «Ajustes guardados.».
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
4. Salir de **Servicios → Ajustes** con un cambio sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir
   editando» lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, salen como están guardados.
Entra: los ajustes guardados (o los de fábrica).
Sale: los ajustes (`service.settings.updated`). La duración, el margen después de cada cita, la reserva
online y la categoría fiscal por defecto los toma todo servicio nuevo que no los diga (formulario,
asistente, API y alta de golpe); el formulario trae elegida la categoría fiscal por defecto.
«Mostrar precios» y «Mostrar duración» los usa la página de Reservas online: sin ellos no enseña el
precio o la duración de cada servicio.
Si falla: el motivo debajo del campo, una sola vez (una duración de 0, una categoría fiscal que no
existe): el aviso «No se pudieron guardar los ajustes.» de encima de «Guardar» no lo repite. Como en las ventanas de formulario, el aviso se quita en cuanto se cambia
algo y el motivo de un campo en cuanto se corrige ese campo; los dos vuelven si el siguiente intento
también se rechaza. Un rechazo sin campo se quita con el primer cambio.
Implicados: SERVICE-F01, SERVICE-F06, ONLINE_BOOKING-F01

### SERVICE-F12 Crear un bono
Estado: hecho
Actor: responsable, asistente
Pantalla: Bonos y paquetes
Pasos:
1. Pulsa **Nuevo paquete**.
2. Escribe el Nombre («Bono 5 cortes»). Elige el Tipo de descuento y su valor, y si quieres un Precio
   cerrado.
3. Pon la Vigencia (días), que cuenta desde la compra (vacía = no caduca), y los **Usos**: las
   sesiones que da el bono en total (vacío = ilimitadas). Una cifra se puede escribir con el punto de
   los miles: «1.000» días son mil, también en los Usos y en las Sesiones.
4. En «Servicios incluidos» elige cada Servicio (los que están en oferta) y sus Sesiones; **Añadir
   servicio** añade otra fila y «Quitar línea» la quita.
5. Pulsa **Crear paquete**: sale en la tabla como **Activo** con su número de líneas.
Entra: los servicios en oferta.
Sale: el bono en el catálogo (`service.package.created`). Al gastarlo, cualquier servicio de sus
líneas consume uno de sus «Usos».
Si falla: sin ningún servicio, «Añade al menos un servicio: un paquete sin líneas no se puede
canjear.»; un servicio repetido, archivado o que no existe; un importe ilegible o negativo, debajo de
su campo; un nombre que ya tiene otro bono vivo, «Ya hay un paquete con ese nombre. Elige otro
nombre.». El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo, y el
de las líneas en conjunto (un servicio repetido), debajo de ellas, en cuanto se cambia, se añade o se quita una línea. «Crear paquete» (y «Guardar cambios» al editarlo) está en gris mientras el negocio
no haya dicho todavía su moneda, porque el precio cerrado y el descuento se leen en ella (sin ella,
«1500» yenes se guardaría como 150 000); hasta entonces, salir del precio cerrado o del descuento lo deja como se
escribió, sin inventarle decimales ni juzgarlo: «¥9500» o «7,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella. Si la moneda no se puede leer, la ventana lo dice («No se ha podido leer la moneda del negocio», con el
motivo) y ofrece «Reintentar», que la vuelve a pedir; en cuanto llega, el botón se enciende.
Solo cuenta el descuento del tipo elegido: si se escribió algo en el otro y después se cambió el Tipo de descuento, eso no
se lee ni impide guardar (tampoco al editar el bono).
Implicados: SERVICE-F14, SERVICE-F22

### SERVICE-F13 Editar o eliminar un bono
Estado: hecho
Actor: responsable (editar), propietario y administrador (eliminar)
Pantalla: Bonos y paquetes
Pasos:
1. Toca la fila o su **Editar** («Editando paquete — Bono 5 cortes»): cambia Nombre, Descuento, Precio
   cerrado, Vigencia o Usos; las líneas no se cambian. Pulsa **Guardar cambios**. Esa ventana tiene su propia dirección: con **Copiar enlace** se manda a otra persona, que la abre tal cual, y el
   atrás la cierra.
2. Para quitarlo del catálogo pulsa **Eliminar** y confirma.
3. Para ver lo vendido de un bono eliminado, en **Filtros** elige **Eliminado** en Estado.
Entra: el bono del catálogo.
Sale: al editar, el bono cambiado (`service.package.updated`); «Usos» y «Vigencia» valen para las
ventas futuras, los bonos vendidos conservan lo que se vendió; el nombre nuevo se ve también en ellos.
Al eliminar (`service.package.deleted`), el bono sale del catálogo y ya no se puede conceder; los ya
vendidos se siguen gastando, ajustando y anulando igual. Un bono eliminado que nadie compró no sale
en ninguna vista.
Si falla: al guardar, dentro del formulario, el motivo («Ese paquete no existe en este negocio.» si se
eliminó entretanto) o los mismos que al crearlo, debajo de su campo; al eliminar, el motivo en la confirmación. El
enlace de un bono que ya no existe dice «Ese paquete no existe en este negocio.» y deja la lista; quien no puede editar
los bonos ve la lista, sin la ventana, y el aviso «No tienes permiso para abrir esto.».
Implicados: SERVICE-F12, SERVICE-F16

### SERVICE-F14 Vender un bono a una clienta
Estado: hecho — la concesión, por el asistente y la API; la venta en el TPV, no (ver «Lo que queda fuera»)
Actor: empleado, responsable, asistente
Pantalla: asistente
Pasos:
1. Pide al asistente que conceda el bono a la clienta (por su nombre o su teléfono), con el importe
   cobrado y la venta que lo cobró. Si esa venta cobró varias líneas, también cuál de ellas.
2. La tarjeta de confirmación del asistente pone delante el bono, la clienta y la venta por su número
   («20261014-0007»), y después la línea por lo que cobra y los importes; confírmala.
3. El bono sale en **Bonos vendidos** de ese bono (SERVICE-F16).
Entra: el bono del catálogo, vivo y activo, y la clienta (Clientes).
Sale: un bono vendido con la titular, la fecha, el importe y los «Usos» y la «Vigencia» del catálogo
congelados; la caducidad cuenta desde ese momento (`service.grant.granted`). No sale ningún documento
fiscal: lo emite la venta del bono. Diciendo la venta, esa parte de su línea deja de ser producción de quien
lo vendió: la comisión va sobre las sesiones hechas (SALE-F28). Sin decirla, el bono se concede igual, pero
sus sesiones no cuentan para nadie (SERVICE-F24): su dinero puede estar ya contado en quien lo vendió. Se puede
decir después (SERVICE-F36).
Si falla: «Elige el cliente al que pertenece el bono…» si no se dice; «Ese paquete no existe en este
negocio.» si el bono se eliminó o está desactivado; una fecha de compra futura, «Un bono no se puede
comprar en el futuro.» (alargar un bono es **Ajustar**, SERVICE-F18), y una sin zona horaria, que la
diga; un nombre de clienta que vale para varias, la lista para elegir. De la venta: «Esa venta cobró varias
líneas: di cuál pagó el bono: …», «Esa línea no es de esa venta.», «A esa línea le quedan … para pagar
bonos: no puede pagar uno de ….» y «Esa venta se anuló: no pagó ningún bono.»; quien no puede cobrar no puede
decirlo. Nada se concede.
Implicados: CUSTOMER-F01, SALE-F28, SERVICE-F24, SERVICE-F36

### SERVICE-F15 Consultar los bonos de una clienta
Estado: hecho (asistente y API)
Actor: empleado, responsable, asistente
Pantalla: asistente
Pasos:
1. Pregunta al asistente por los bonos de la clienta, por su nombre o su teléfono.
2. Responde una fila por compra, con el bono, la fecha, lo pagado, las sesiones usadas y las que
   quedan, cuándo caduca y si ya caducó o se anuló; también los de una ficha unida a la suya.
Entra: la clienta (Clientes) y sus bonos vendidos.
Sale: nada; solo lectura.
Si falla: si el nombre vale para varias clientas, el asistente dice cuáles y pide que elija; si no
la encuentra, lo dice.
Implicados: SERVICE-F14, SERVICE-F28, CUSTOMER-F01

### SERVICE-F16 Ver quién ha comprado un bono
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Bonos y paquetes
Pasos:
1. En la fila del bono pulsa **Bonos vendidos** (de uno eliminado, con Estado en **Eliminado**).
2. Sale una fila por compra, la más reciente primero.
3. Una compra cobrada con su venta la dice en Venta por el número con que la nombra Ventas,
   «20261124-0001». Quien no puede ver esa venta (Ventas apagada, o una venta que no es suya) ve la fila
   sin venta.
4. La tabla va por páginas; **Cerrar** vuelve a la lista de paquetes.
Entra: las compras de ese bono y el nombre de cada clienta (Clientes); de una ficha eliminada, su
identificador; el número de la venta de cada compra, de la lectura de la venta de Ventas.
Sale: nada; solo lectura. **Gastar una sesión** (SERVICE-F21), **Ajustar** y **Anular** salen donde proceden
y para quien puede.
Si falla: vacía, «Nadie ha comprado este bono todavía.»; si no se puede leer, «No se han podido
cargar los bonos vendidos» con el motivo.
Implicados: SERVICE-F17, SERVICE-F18, SERVICE-F21

### SERVICE-F17 Anular un bono vendido por error
Estado: hecho
Actor: responsable, asistente
Pantalla: Bonos y paquetes
Pasos:
1. En **Bonos vendidos**, en la compra equivocada pulsa **Anular** (solo sale si no se ha gastado
   ninguna sesión).
2. Lee «¿Anular este bono?»: «El bono del cliente Lucía Pérez (45,00 €) deja de poder usarse y queda
   en la lista como anulado. El dinero no se devuelve aquí: si se cobró, devuelve la venta desde
   Ventas con una devolución.».
3. Escribe el Motivo (obligatorio) y pulsa **Anular**.
Entra: la compra y el motivo.
Sale: el bono deja de poder gastarse y queda como rastro, con quién (por su nombre o, si no tiene ninguno,
por lo que va antes de la @ de su correo, nunca el correo entero), cuándo y el motivo (`service.grant.voided`). No mueve dinero ni emite documento. Si una línea de una venta lo pagó, esa parte
vuelve a contar para quien la vendió, hasta que una devolución diga otra cosa (SALE-F28).
Si falla: sin motivo, al pulsar **Anular** el Motivo sale marcado con «Rellena este campo.» y no se
anula nada; «Ese bono ya se ha usado: no se puede anular.» o «Ese bono ya estaba anulado.». Si otra
caja gasta una sesión a la vez, la anulación espera y recibe el motivo real. El asistente y la API, sin
motivo, reciben «Indica por qué se anula este bono: el motivo queda en su registro.».
Implicados: SERVICE-F16, SALE-F28, SALE-F32, BASE-F119

### SERVICE-F18 Regalar sesiones, alargar la caducidad o corregir el saldo
Estado: hecho
Actor: responsable, asistente
Pantalla: Bonos y paquetes
Pasos:
1. En **Bonos vendidos** pulsa **Ajustar** en una compra viva con límite de sesiones o caducidad.
2. Elige **Añadir sesiones** o **Quitar sesiones** y cuántas (hasta 100; quitar, hasta las que le
   quedan), y/o «Días que se alarga» (hasta 366).
3. Escribe el Motivo y revisa cómo queda, por ejemplo «Tras el ajuste: quedan 4 sesiones · caduca el 31/12/2026»
   («queda 1 sesión»). Si quitas más sesiones de las que le quedan, no se enseña cómo queda, y al pulsar
   **Ajustar** sale «No puedes quitar más sesiones de las que le quedan al cliente.».
4. Pulsa **Ajustar**.
Entra: la compra, las cantidades y el motivo.
Sale: un movimiento aparte con quién, cuándo, cuánto y por qué (`service.grant.adjusted`), que sale en
**Movimientos** como **Cortesía** o **Corrección**; la compra no se reescribe. Revive un bono caducado
o agotado. Las sesiones ya entregadas conservan su valor; las que quedan se reparten lo que queda del
precio (SERVICE-F24).
Si falla: al pulsar **Ajustar** con algo sin rellenar, no se ajusta nada y cada campo que falta sale
marcado con «Rellena este campo.»: el Motivo vacío y, sin sesiones ni días, «Sesiones que se añaden»
(«Sesiones que se quitan» al quitar; en un bono sin límite de sesiones, «Días que se alarga»). Quitando
más de las que le quedan, «No puedes quitar más sesiones de las que le quedan al cliente.»; un bono
anulado mientras tanto, «Ese bono ya estaba anulado.». El asistente y la API reciben además «Indica por
qué se ajusta este bono…», «Añade o quita al menos una sesión, o añade al menos un día.», «Ese bono no
tiene límite de sesiones…» y «Ese bono no caduca…»: la ventana no ofrece sesiones a un bono sin límite
ni días a uno que no caduca. El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo.
Lo que se dice arriba de la ventana se quita con el primer cambio.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si el bono se ajustó. Si
vuelves a ajustarlo no se ajustará dos veces.»; al volver a pulsar **Ajustar**, si el ajuste ya se había hecho, se queda
ese y no se regalan ni se quitan más sesiones. Si antes se cambia algo y ya se había hecho, no se hace otro: «Este ajuste
ya se hizo tal como estaba antes de tus últimos cambios: está en los movimientos del bono. Si vuelves a ajustar, se hace
otro.».
Implicados: SERVICE-F16, SERVICE-F20

### SERVICE-F19 Ver los movimientos de un bono
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Bonos y paquetes
Pasos:
1. En la fila del bono pulsa **Movimientos**.
2. Sale cada sesión entregada y cada ajuste, el más reciente primero, por páginas, cada movimiento una sola vez
   aunque varios lleven la misma hora.
3. Una sesión gastada diciendo quién la hizo la nombra en Profesional, «Ana López»; si cambia su nombre en
   Personal, la fila lo dice al momento.
4. Una sesión gastada fuera del cobro dice en Quién y por qué quién la gastó y, si se escribió, la Nota:
   «Gastada por Bea Ruiz — hecha en el lavacabezas»; una del TPV lo deja en blanco, porque su venta ya dice
   por qué.
5. Una sesión cobrada en el TPV dice en Venta su venta por el número con que la nombra Ventas,
   «20261123-0003», también la devuelta, y la profesional de su línea (o la de la cuenta, si la línea no
   dice ninguna), como cuenta Ventas lo que hizo cada una. Quien no puede ver esa venta (Ventas apagada,
   o una venta que no es suya) ve la fila sin venta.
Entra: las sesiones y los ajustes de ese bono; quién gastó cada sesión fuera del cobro y su nota; el nombre de la
profesional de cada sesión (Personal); el número y la profesional de la venta de cada sesión del TPV, de la lectura
de la venta de Ventas.
Sale: nada; solo lectura.
Si falla: vacía, «Este bono aún no se ha usado.»; si no se puede leer, «No se han podido cargar los
movimientos» con el motivo.
Implicados: SERVICE-F18, SERVICE-F21, SERVICE-F22

### SERVICE-F20 Un bono caduca
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Un bono con «Vigencia (días)» caduca ese número de días después de su compra, más los días
   regalados con **Ajustar**.
2. Desde ese momento gastarlo se rechaza con «Este bono ha caducado.»; sus sesiones sin usar se quedan
   y **Ajustar** lo revive.
Entra: la fecha de compra, la vigencia vendida y los días regalados.
Sale: nada se escribe al caducar.
Si falla: nada falla al caducar; gastarlo después se rechaza con «Este bono ha caducado.».
Implicados: SERVICE-F18, SERVICE-F21

### SERVICE-F21 Gastar una sesión fuera del cobro
Estado: hecho
Actor: empleado, responsable, asistente
Pantalla: Bonos y paquetes, asistente
Pasos:
1. En **Bonos y paquetes**, en la fila del bono pulsa **Bonos vendidos** y, en la compra de la clienta, **Gastar una
   sesión**. El botón sale en un bono sin anular ni caducar y al que le queda alguna sesión (o sin límite): en uno
   caducado o agotado la fila ya lo dice, y **Ajustar** le devuelve días o sesiones.
2. La ventana comprueba al abrirse, y cada vez que cambias de servicio, si se puede gastar: si no, dice por qué
   («No se puede gastar esta sesión» y el motivo) y **Gastar sesión** no se puede pulsar; si sí, enseña el saldo,
   «Quedan 3 sesiones · 2 después de esta».
3. Elige el **Servicio** que se hizo (de los que cubre el bono; con uno solo ya está elegido), si quieres la
   **Profesional** que lo hizo y una **Nota**, y pulsa **Gastar sesión**. La ventana se cierra y la fila baja su
   saldo al momento. Con algo elegido o escrito, **Cancelar**, la «×», Escape o tocar fuera preguntan antes
   «¿Descartar los cambios?».
4. Con el asistente: si quieres, pregúntale antes si se podría gastar una sesión de ese bono y por qué no.
5. Pide al asistente que gaste una sesión de un bono comprado por la clienta, y si quieres que diga
   qué servicio se hizo, qué profesional lo hizo («la hizo Ana») y la enlace a la cita o a la venta.
6. La tarjeta de confirmación del asistente nombra el bono, el servicio y la profesional y, si la enlazas, la cita
   como la dicen las de Citas («Lucía Pérez · martes, 3 de noviembre de 2026 · 10:00 · Ana López») y la venta por su
   número; confírmala.
Entra: la compra del bono; el servicio y la profesional del equipo de Personal que lo hizo; la cita y la
venta, como referencia.
Sale: una sesión **Entregada** al momento (`service.grant.redeemed`), que cuenta contra los «Usos» y se
lleva su parte del precio (SERVICE-F24). Si dice quién la hizo, la sesión lo guarda y lo que vale cuenta en
la producción de esa profesional en Ventas, el día del negocio en que se gasta, y con ella en su comisión
(SALE-F28, STAFF-F21), igual que la que se gasta al cobrar. Una sesión de un bono sin límite no tiene entre
qué dividir: vale lo que esa profesional cobra por el servicio (su precio propio o el del servicio), como la
línea del cobro; sin decir el servicio, no suma. Sin decir quién la hizo, no cuenta en la producción de nadie.
Sin Ventas en el negocio, la sesión se gasta igual y guarda quién la hizo, pero no hay producción en la que
contarla. No emite documento fiscal.
Si falla: «Este bono está anulado: ya no se puede usar.», «Este bono ya no tiene sesiones
disponibles.», «Este bono ha caducado.», «Este bono no cubre ese servicio. Un bono de cortes paga
cortes, no el champú.» o «Esa venta de bono no existe en este negocio.». En la ventana, el motivo sale antes
de gastar, debajo de «No se puede gastar esta sesión» («Este bono está anulado: ya no se puede usar.», «Este bono
ha caducado.», «Este bono ya no tiene sesiones disponibles.» o «Este bono no cubre ese servicio.»: lo ve quien
tenía la hoja abierta cuando otra caja gastó la última sesión o el bono caducó); si no se
puede comprobar, «No se ha podido comprobar el bono» con el motivo, y al gastar decide el servidor; su negativa
se queda en la ventana sin perder lo elegido. Una profesional que no está en el
equipo (o ya se dio de baja), «Ese miembro del personal no existe en este negocio.»; un nombre que vale para
varias, «Hay varios miembros del personal que se llaman «…»: …. Di cuál.». Nada se gasta. Dos cajas que
gastan la última sesión a la vez van en fila y la segunda recibe el motivo real.
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la sesión se gastó. Si
vuelves a gastarla no se gastará dos veces.»; al volver a pulsar **Gastar sesión**, si ya se había gastado, se queda esa
(también cuando era la última) y el bono no pierde otra. Si antes se cambia algo y ya se había gastado, no se gasta otra:
«Esta sesión ya se gastó tal como estaba antes de tus últimos cambios: está en los movimientos del bono. Si vuelves a
gastarla, se gasta otra.».
Implicados: SERVICE-F16, SERVICE-F19, SERVICE-F20, SERVICE-F24, SALE-F28, STAFF-F21

### SERVICE-F22 Pagar una línea con un bono
Estado: hecho (con Ventas, SALE-F27)
Actor: empleado, responsable
Pantalla: Ventas: Cobro
Pasos:
1. Con la clienta asignada a la cuenta, abre el cobro. En «Líneas pagadas de otra forma», cada línea
   de un servicio enseña «Pagar esta línea con un bono» con los bonos de esa clienta que cubren ese
   servicio, tienen sesiones y no han caducado (también los de un bono eliminado del catálogo y los de
   una ficha unida a la suya). Una línea de varias unidades se separa antes («Separar en {n} líneas»).
2. Viene elegido el bono que se gasta primero, con el porqué: primero uno con sesiones contadas antes
   que uno ilimitado, después el que antes caduca, el ya empezado, al que le quedan menos sesiones y
   el comprado antes. Con dos o más dice «{count} bonos válidos». Toca otra tarjeta para gastar otro.
3. Revisa «Quedan {before} sesiones · {after} después de esta» y pulsa **Gastar una sesión**.
4. Sale «{name}: sesión gastada. Quedan {after}.» y la línea pasa a 0,00 € con «Ya pagado · {name}»; el
   importe del cobro baja. **Deshacer** la devuelve mientras la venta no esté cobrada.
5. Cobra lo demás con su medio (SERVICE-F24). Cerrar el cobro, aparcar la cuenta o recargar la
   pantalla no cambia nada: la marca vive en la línea de la cuenta, así que al volver la línea sigue
   pagada con el bono y el hueco enseña la sesión gastada con **Deshacer**.
Entra: la clienta, la cuenta, la línea y su servicio (Ventas); los bonos de la clienta (Servicios).
Sale: una sesión **Reservada** para esa línea durante un día (`service.session.reserved`), que cuenta
como usada y ya no se puede gastar en otra línea; la línea de la cuenta, pagada con el bono. No emite
documento fiscal: el bono se declaró al venderlo.
Si falla: si no se pueden leer los bonos, «No se han podido cargar los bonos del cliente. Inténtalo
otra vez antes de cobrar el precio completo.» con **Reintentar**, nunca «no tiene bonos». Sin bonos:
«Este cliente no tiene ningún bono que cubra este servicio.». Al gastar: «Este bono ya no tiene
sesiones disponibles.», «Este bono ha caducado.», «Este bono está anulado: ya no se puede usar.» o
«Este bono no cubre ese servicio…». Si otra caja gasta a la vez la última sesión, la segunda espera y
recibe el motivo real. **Deshacer** tras cobrar: «Esa sesión del bono ya no se puede soltar: la venta
está cobrada. Devolverla es una devolución.». Sin Servicios activa, o sin permiso para gastar
sesiones, el hueco no aparece.
Implicados: SALE-F27, CUSTOMER-F17

### SERVICE-F23 Soltar la sesión si la línea o la cuenta desaparecen
Estado: hecho
Actor: empleado, responsable
Pantalla: Ventas: Vender, Cobro
Pasos:
1. Quien cobra pulsa **Deshacer** en el hueco, quita de la cuenta la línea pagada con el bono, la
   anula si ya se envió a cocina o elimina la cuenta entera.
2. Ventas suelta la sesión reservada de esa línea en la misma operación.
3. En **Movimientos** la sesión sale como **Liberada**.
Entra: la sesión reservada de la línea (la guarda la línea de la cuenta).
Sale: la sesión de vuelta en el bono al momento (`service.session.released`). Soltar una sesión ya
liberada o caducada no cambia nada. Dividir o juntar cuentas no la toca: la sesión va con su línea.
Si falla: una sesión ya cobrada no se suelta (ver arriba). Si Servicios no está activa en ese momento,
la línea se quita igual y la sesión vuelve sola al cabo de un día (SERVICE-F25).
Implicados: SALE-F18, SALE-F20, SALE-F27

### SERVICE-F24 Dar por gastadas las sesiones al cobrar
Estado: hecho (conceder los bonos vendidos en el tique, no: ver «Lo que queda fuera»)
Actor: empleado, responsable
Pantalla: Ventas: Cobro
Pasos:
1. Se cobra una cuenta (entera o unas líneas) con líneas pagadas con bono.
2. En la misma operación del cobro, Ventas da por **Entregada** la sesión de cada línea pagada con
   bono que entra en ese cobro, enlazada a la venta. Las líneas que no entran en este cobro conservan
   su sesión reservada para cuando se cobren (SALE-F22).
3. Desde ese momento la sesión ya no se suelta: solo vuelve con una devolución (SERVICE-F26) o
   anulando la venta (SERVICE-F27).
Entra: las sesiones reservadas de las líneas cobradas, la venta y su clienta (Ventas).
Sale: las sesiones gastadas para siempre y enlazadas a la venta (`service.session.settled`). Repetir
el cobro con la misma clave no gasta dos veces. Cada sesión queda con **lo que vale**, que ya no se mueve:
lo que queda del precio pagado ÷ las sesiones que le quedan por entregar, al céntimo (media unidad sube).
100,00 € en 3 sesiones son 33,33 + 33,34 + 33,33: lo entregado suma justo lo pagado, también con
cortesías, correcciones y sesiones devueltas. Un bono regalado (0 €) da 0, y uno sin límite no tiene
entre qué dividir y no da valor. Un bono con importe que no dice la línea que lo cobró da 0 (SERVICE-F14), como
los vendidos antes de existir esta cifra, hasta que se diga (SERVICE-F36). Ventas lo guarda en la línea para la producción de quien la hace
(SALE-F28).
Si falla: nada se cobra y la cuenta sigue igual si una sesión ya no está reservada («La sesión
reservada de «{name}» ya no está reservada (pasó su día o se soltó). Quita el bono de la línea y vuelve
a aplicarlo.»), si la venta no es de la titular del bono («El bono «{name}» es de otro cliente: cobra la
venta a nombre de su titular o quita el bono de la línea.»). Si Servicios no está activa en el
negocio, tampoco se cobra.
Implicados: SALE-F01, SALE-F22, SALE-F27, SALE-F28

### SERVICE-F25 La sesión retenida que nadie cobra vuelve sola
Estado: hecho (al leer y con la tarea programada)
Actor: sistema
Pantalla: ninguna
Pasos:
1. Una sesión reservada en un cobro tiene un día de plazo para cobrarse (por ejemplo, una cuenta
   aparcada y olvidada).
2. Pasado el plazo deja de contar en el saldo del bono al momento; la tarea programada la marca como
   **Caducada** en **Movimientos** en la primera hora desde que vence. Mientras no hay ninguna sesión reservada, la
   tarea no corre.
3. Si se vuelve a esa cuenta, la línea sigue marcada, pero cobrarla se rechaza (SERVICE-F24): se
   deshace el bono y se vuelve a aplicar.
Entra: las sesiones reservadas sin cobrar y su plazo.
Sale: la sesión de vuelta en el bono (`service.session.expired`, uno por sesión, cuando la tarea las
marca).
Si falla: si la tarea no corre, la sesión vuelve igual en cuanto pasa el plazo: el saldo no la cuenta.
Implicados: SALE-F17

### SERVICE-F26 Devolver la sesión al devolver la venta
Estado: hecho (con Ventas, SALE-F32)
Actor: responsable
Pantalla: Ventas: Devolver
Pasos:
1. En **Ventas**, pulsa **Devolver** en la venta (también en una pagada entera con bono, a 0,00 €).
2. En «Qué se devuelve», cada línea pagada con bono dice «Ya pagado · {name}». Márcala: «La sesión
   vuelve a {name}.».
3. Pulsa el botón de devolver: se puede devolver solo la sesión, sin dinero.
Entra: las sesiones gastadas en esa venta (las guarda cada línea de la venta).
Sale: la sesión de vuelta en el bono, con quién, cuándo y el documento de devolución
(`service.session.returned`); en **Movimientos**, **Devuelta**. Su parte del precio vuelve al bono para
las sesiones que quedan. No mueve dinero ni emite documento;
si el bono ya caducó, la sesión consta pero no se puede gastar hasta alargarlo (SERVICE-F18). La
misma devolución repetida devuelve una sola sesión.
Si falla: «Esa sesión ya se devolvió en otra devolución.». Si Servicios no está activa en el negocio,
la devolución se rechaza entera.
Implicados: SALE-F31, SALE-F32

### SERVICE-F27 Devolver la sesión al anular la venta
Estado: hecho (anular los bonos vendidos en ella, no: ver «Lo que queda fuera»)
Actor: responsable
Pantalla: Ventas: Anular venta
Pasos:
1. Un responsable anula en Ventas una venta cobrada (SALE-F30).
2. En la misma operación, cada sesión gastada en esa venta vuelve a su bono, aunque haya caducado.
3. En **Movimientos** cada una sale como **Devuelta**, con quien anuló, la hora y el motivo.
Entra: la venta anulada, quién y el motivo; las sesiones gastadas en esa venta.
Sale: las sesiones de vuelta en su bono (`service.session.returned`), y con ellas su parte del precio.
No mueve dinero ni emite documento fiscal.
Si falla: repetir la anulación no devuelve dos veces. Si Servicios no está activa en el negocio, la
venta no se anula y se avisa en la ventana.
Implicados: SALE-F30

### SERVICE-F28 Unir dos fichas: los bonos pasan a la que queda
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En Clientes alguien une dos fichas de la misma persona.
2. Al momento, los bonos de la ficha absorbida ya salen entre los de la que queda (SERVICE-F15) y el
   cobro los acepta: ninguno queda invisible ni sin poder gastarse, y ninguno sale dos veces.
3. En unos segundos, Servicios pasa a la ficha que queda todos los bonos de la absorbida (vivos y
   anulados), con sus sesiones y sus ajustes.
Entra: la ficha que queda y la absorbida (avisa Clientes: `customer.customer.merged`).
Sale: los bonos apuntando a la ficha que queda (`service.grant.reassigned`); si dos compras son del
mismo bono, quedan dos, cada una con su saldo y su caducidad.
Si falla: repetir el aviso no cambia nada.
Implicados: CUSTOMER-F13, SERVICE-F15, SERVICE-F22

### SERVICE-F29 Eliminar o anonimizar una ficha: sus bonos quedan sin cliente
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. En Clientes un administrador elimina una ficha o borra sus datos personales.
2. Sus bonos vivos pasan a **Bonos sin cliente** (SERVICE-F30) con la fecha en que se eliminó.
3. Si se borraron sus datos personales (RGPD), Servicios vacía los textos libres de sus bonos: la nota
   de la compra, el motivo de una anulación, el motivo de cada ajuste y la nota y el motivo de
   devolución de cada sesión.
4. Si el personal de ERPlora recupera desde la copia aparte una ficha eliminada (CUSTOMER-F33), sus bonos salen
   de **Bonos sin cliente** y vuelven a su nombre al momento, también en una pantalla abierta; sesiones y saldos
   no cambian. Una ficha anonimizada no vuelve nunca.
Entra: la ficha eliminada o anonimizada (Clientes; al anonimizar avisa `customer.customer.erased`; al recuperarla,
`customer.customer.restored`).
Sale: el bono conserva la referencia de la ficha, que es lo que lo casa con la venta que lo pagó;
sesiones, importes y movimientos no cambian. Al anonimizar, los textos libres vacíos
(`service.grant.erased`). Los anulados no salen en la lista.
Si falla: repetir el aviso no cambia nada.
Implicados: CUSTOMER-F07, CUSTOMER-F16, CUSTOMER-F33

### SERVICE-F30 Rescatar los bonos sin cliente
Estado: hecho (la lista; un bono no se pasa a otra ficha)
Actor: responsable
Pantalla: Bonos y paquetes
Pasos:
1. Pulsa **Bonos sin cliente**.
2. Sale cada bono cuya ficha se eliminó o se anonimizó, el más reciente primero. No
   hay nombre, correo ni teléfono.
3. Para devolver el dinero, busca la venta en **Ventas** y haz una devolución; para anular el bono si
   no se usó, ábrelo desde **Bonos vendidos** de ese bono, donde sale con su referencia.
Entra: los bonos vivos de fichas eliminadas o anonimizadas.
Sale: nada; solo lectura.
Si falla: vacía, «Ningún bono se ha quedado sin cliente.»; si no se puede leer, «No se han podido
cargar los bonos sin cliente.».
Implicados: SERVICE-F29, SERVICE-F17

### SERVICE-F31 Asignar un profesional a un servicio
Estado: hecho
Actor: responsable, asistente
Pantalla: Servicios (Editando servicio)
Pasos:
1. Abre el servicio: en «Profesionales que lo hacen» sale la lista o «Nadie asignado todavía: lo
   puede hacer todo el equipo reservable.».
2. En «Añadir profesional…» elige a alguien de Personal (salen los que aún no lo tienen) y, si
   quieres, sus «Minutos (opcional)» y su precio propio, en la moneda del negocio: «Precio (EUR, opcional)»
   en España; «Precio (opcional)» mientras el negocio no contesta.
3. Pulsa **Asignar**, o **Guardar cambios** de la ventana, que la asigna con lo demás. Cerrar la ventana con alguien
   elegido, o con minutos o precio escritos, sin asignar pregunta «¿Descartar los cambios?».
Entra: el servicio y la ficha del profesional (Personal).
Sale: la asignación, activa y no principal (`service.assignment.assigned`). Citas la lee para filtrar
los profesionales de un servicio y tomar su duración y su precio propios, y Ventas cobra ese precio
propio (SALE-F38). Asignar otra vez a la misma persona (asistente o API) cambia sus minutos y su precio;
su servicio principal solo cambia si se dice.
Si falla: dentro de la sección, «Ese miembro del personal no existe en este negocio.», un nombre que
vale para varios (la lista para elegir) o el importe ilegible o negativo. **Guardar cambios** con minutos o precio
escritos y nadie elegido no guarda nada y lo dice en «Añadir profesional…»: «Elige al profesional o borra sus minutos y
su precio.». Lo que el Hub rechaza de los minutos o del precio sale bajo ese campo de «Añadir profesional…», con su
motivo (unos minutos a 0: «Debe ser mayor o igual que 1.»), además del aviso de arriba, y se quita al corregir ese campo.
**Asignar** está apagado
mientras el negocio no haya dicho todavía su moneda: el precio propio se lee en ella, y sin ella «1500»
yenes se guardaría como 150 000 (salir del precio propio lo deja como se escribió, sin inventarle decimales ni juzgarlo: «¥1500» o «12,50 zł» no salen en rojo como «Esto no es un importe», y en cuanto llega la moneda se leen en ella); si no se puede leer, «Editando servicio» lo dice arriba («No se ha podido
leer la moneda del negocio», con el motivo) y ofrece «Reintentar»; en cuanto llega, **Asignar** se
enciende. Mientras llega la lista sale
«Cargando…»; si no se puede leer, «No se han podido cargar los profesionales.» con el motivo y
«Reintentar», nunca «Nadie asignado todavía».
Implicados: STAFF-F01, SALE-F38, BASE-F114 (desde una copia aparte, un servicio recuperado vuelve asignado, por esta
misma operación, a quien lo hacía y el negocio sigue teniendo de alta; a quien no, Recuperaciones lo nombra con el
porqué)

### SERVICE-F32 Cambiar o quitar un profesional de un servicio
Estado: hecho
Actor: responsable, asistente
Pantalla: Servicios (Editando servicio)
Pasos:
1. En «Profesionales que lo hacen», cambia los «Minutos (opcional)» o el precio propio («Precio (EUR,
   opcional)» en España) de una persona y pulsa **Guardar**, o **Guardar cambios** de la ventana, que lo guarda con lo
   demás. Lo que se cambia mientras se guarda se queda como se escribió, sin guardar.
2. Pulsa «Hacerlo su servicio principal»: sale «Servicio principal» (uno por persona, el anterior deja
   de serlo).
3. Apaga «Lo hace» para que deje de hacerlo sin quitarla, o pulsa «Quitar».
4. Si en Personal se da de baja a una persona, deja de salir al momento en «Profesionales que lo hacen»
   y en quién puede hacer el servicio en la agenda, y en unos segundos Servicios la quita sola de todos los
   servicios que hacía.
Entra: la asignación.
Sale: el cambio (`service.assignment.updated`, `service.assignment.removed`). Dar de baja a una
persona en Personal la quita de todos los servicios que hacía.
Si falla: «Esa asignación no existe en este negocio.». Lo que el Hub rechaza de los minutos o del precio sale bajo ese
campo en la fila de esa persona, con su motivo (unos minutos a 0: «Debe ser mayor o igual que 1.»), y se quita al
corregirlo; escribir en otra fila no lo quita. **Guardar** espera apagado a la moneda del
negocio, como **Asignar**: el precio propio se lee en ella.
Implicados: SERVICE-F31, SERVICE-F33, STAFF-F06

### SERVICE-F33 Saber quién puede hacer un servicio
Estado: hecho
Actor: sistema, asistente
Pantalla: ninguna
Pasos:
1. Quien reserva pregunta qué profesionales pueden hacer un servicio.
2. Servicios contesta con las personas **Activas** y **Reservables** con una asignación activa para
   ese servicio, con su duración y su precio propios, las de servicio principal primero y luego por
   nombre.
Entra: el servicio.
Sale: la lista, de solo lectura. Vacía quiere decir «nadie declarado» o «quien lo tiene no está
activo y reservable»: la regla «entonces lo hace todo el equipo reservable» es de Citas.
Si falla: un servicio que no existe, «Ese servicio no existe en este negocio.».
Implicados: SERVICE-F31, APPOINTMENT-F01

### SERVICE-F34 Elegir la imagen de un servicio desde la librería
Estado: hecho
Actor: responsable, asistente
Pantalla: Servicios
Pasos:
1. En el formulario del servicio (**Nuevo servicio** o «Editando servicio — Corte de mujer»), en «Foto», pulsa
   «Elegir de la librería»: se abre la ventana «Librería de imágenes» con el buscador «Buscar imagen…» ya
   escrito con el nombre del servicio; entre las pestañas de sector, las mismas que en Inventario, «Peluquería»
   y «Estética» van primero.
2. Busca en español o en inglés («mechas», «balayage», «manicura»): el buscador mira el título y los
   sinónimos de cada imagen, nunca el nombre de su archivo. Toca una: la ventana se cierra y el
   formulario la enseña en «Foto», con «Cambiar» y «Quitar foto».
3. Pulsa **Crear servicio** o **Guardar cambios**: la foto queda en el servicio. Cerrar el formulario
   sin guardar la descarta.
4. Por el asistente: «ponle foto al corte de mujer». El asistente enseña hasta cinco imágenes
   candidatas solo por su título, sin su código interno, y pregunta cuál; nunca pone una por su cuenta.
   Al elegir una, pide la tarjeta de confirmación y la pone.
Entra: el servicio y la librería de imágenes de ERPlora, la misma que usa Inventario (INVENTORY-F30).
Sale: el servicio con su imagen de la librería; el negocio no guarda una copia, solo cuál es, y no gasta
espacio de su plan. Servicios avisa del cambio (`service.service.updated`). La baldosa del servicio en el
TPV enseña la foto, con las iniciales si no hay o no carga, como la de un artículo (INVENTORY-F32).
«Quitar foto» lo deja con sus iniciales. Las plantillas de peluquería traen cada servicio con su imagen.
Las candidatas las da `service.service.suggest_image`, el buscador es `base.catalog_image.search` y la
foto la pone o la quita `service.service.set_image`.
Si falla: si la librería no contesta, «No se pudo cargar la librería de imágenes.» con «Reintentar», y el
servicio se sigue pudiendo guardar sin foto. Sin resultados: «Ninguna imagen coincide con tu búsqueda.
Prueba con otra palabra o sube una foto.». Una imagen que la librería ya no tiene se rechaza al guardar
la foto: el formulario dice «El servicio se ha guardado, pero la foto no: Esa imagen ya no está en la
librería. Elige otra.» con «Reintentar», y el servicio se queda con la foto que tenía (por el asistente o
la API no se guarda nada). Quien no puede editar servicios no ve «Foto», y la app lo rechaza también por
el asistente o la API.
Implicados: SERVICE-F01, SERVICE-F02, SERVICE-F09, SALE-F38, INVENTORY-F30, INVENTORY-F32, BASE-F114

### SERVICE-F35 Subir una foto propia del servicio
Estado: hecho
Actor: responsable
Pantalla: Servicios
Pasos:
1. En el formulario del servicio, en «Foto», pulsa «Subir foto» y elige una imagen del dispositivo (en
   el móvil o la tableta, también con la cámara): JPG, PNG o WebP de hasta 2 MB.
2. El formulario la enseña en «Foto», recortada en cuadrado, con «Cambiar» y «Quitar foto».
3. Pulsa **Crear servicio** o **Guardar cambios**: se guarda el servicio y después su foto («Subiendo
   foto…»). Cerrar el formulario sin guardar la descarta.
Entra: la imagen elegida y el servicio.
Sale: la foto, convertida a WebP de 512 × 512 (recortada al centro), en la carpeta del negocio, que solo
ven las personas del negocio y que cuenta en el espacio de su plan. Servicios avisa del cambio
(`service.service.updated`) y el TPV la enseña en la baldosa del servicio (INVENTORY-F32). Subir otra,
elegir una de la librería o «Quitar foto» borra la anterior de la carpeta; archivar el servicio la
conserva, por si se restaura (SERVICE-F05). Al exportar el negocio (BASE-F35) la foto viaja dentro del
archivo y se copia al negocio que lo importa, como las de los artículos (INVENTORY-F33). La subida es
`service.service.upload_image`, también por la API.
Si falla: junto a «Foto», al elegirla, y no se sube nada: una imagen de más de 2 MB, «La foto pesa más de
2 MB. Elige una más ligera.»; un archivo que no es una imagen, «Ese archivo no es una foto. Sube una
imagen JPG, PNG o WebP.». Si el servicio se guardó y la foto no, el formulario lo dice («El servicio se ha
guardado, pero la foto no:» y el motivo) con «Reintentar», y el servicio se queda con la foto que tenía; el motivo
es, sin espacio en el plan, «No queda espacio para ese archivo: tu plan incluye…», con el espacio de tu plan, y, si
el almacén no contesta, «No se pudo guardar la foto. Inténtalo de nuevo.». El formulario sigue abierto sobre el
servicio ya guardado y **Guardar cambios** se puede pulsar: «Reintentar» o **Guardar cambios** guardan lo que se haya
cambiado después en ese mismo servicio (uno nuevo no se crea dos veces) y vuelven a subir la foto, y el formulario se
cierra cuando todo queda guardado. Elegir otra foto quita el aviso de la anterior.
Implicados: SERVICE-F01, SERVICE-F02, SERVICE-F04, SERVICE-F05, SERVICE-F09, INVENTORY-F31, INVENTORY-F33, BASE-F35

### SERVICE-F36 Decir después qué venta cobró un bono
Estado: hecho (asistente y API); en **Bonos vendidos**, no (ver «Lo que queda fuera»)
Actor: responsable, asistente
Pantalla: asistente
Pasos:
1. Pide al asistente que diga qué venta cobró un bono ya vendido a una clienta (el bono, por su nombre o el de su
   titular) y, si esa venta cobró varias líneas, cuál de ellas.
2. La tarjeta de confirmación nombra el bono, la venta por su número («20261014-0007») y la línea por lo que cobra;
   confírmala.
3. Desde ese momento, sus sesiones cuentan para quien las hace (SERVICE-F24).
Entra: un bono vendido con importe que todavía no dice su venta, sin anular, sin caducar y con sesiones por hacer (o
sin límite); la venta y, si cobró varias líneas, la línea (Ventas).
Sale: el bono dice la venta y la línea que lo cobraron (`service.grant.sale_linked`). Vale **desde ese momento**:
- Las sesiones ya hechas se quedan con lo que valían, 0: lo que vale una sesión se fija al hacerla y ya no se mueve, y
  el día en que se hizo no cambia.
- Lo que queda del precio, que es todo lo pagado porque esas no se llevaron nada, se reparte entre las sesiones que
  faltan, como siempre (SERVICE-F24): un bono de 100,00 € de 5 sesiones con 2 hechas da 33,33 + 33,34 + 33,33 a las
  tres que quedan.
- Esa parte de la línea deja de ser producción de quien lo vendió igual que si se hubiera dicho al concederlo
  (SERVICE-F14): en el día de esa venta. Así nada cuenta dos veces y la producción de nadie baja de 0, y es el mismo
  día que mueven anular el bono (SERVICE-F17) o devolver la venta (SALE-F28).
Si falla: «Ese bono ya dice la venta que lo cobró.»; «Ese bono se regaló: ninguna venta lo cobró.»; «Este bono está
anulado: ya no se puede usar.»; «Este bono ha caducado: alárgalo con Ajustar si aún se van a hacer sesiones.»;
«Este bono ya no tiene sesiones por hacer: lo que costó sigue contando para quien lo vendió.»; sin venta ni línea,
«Di qué venta cobró el bono.»; con Ventas apagada, «Ventas no está activa en este negocio.». De la venta, los mismos
que al concederlo (SERVICE-F14): «Esa venta cobró varias líneas: di cuál pagó el bono: …», «Esa línea no es de esa
venta.», «A esa línea le quedan … para pagar bonos: no puede pagar uno de ….» (también si ya pagó otro bono) y «Esa
venta se anuló: no pagó ningún bono.»; quien no puede cobrar no puede decirlo. Nada cambia.
Implicados: SERVICE-F14, SERVICE-F17, SERVICE-F24, SALE-F28, STAFF-F21

### SERVICE-F37 Rellenar los campos propios del negocio en un servicio y buscar por ellos
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Servicios
Pasos:
1. El negocio crea sus campos en Ajustes · Campos, en «Campos de» «Servicios»: la cabina, el material…
2. **Nuevo servicio** y «Editando servicio» los enseñan debajo de la foto, en «Campos personalizados», cada uno con su
   forma. Se rellenan y se guardan con el resto del servicio.
3. El buscador de la tabla encuentra también lo que dicen los de texto. Los de selección y los de sí o no son filtros;
   «No» incluye los servicios que no lo tienen dicho.
4. **Descargar** los lleva, cada uno en su columna; en la tabla no son columna.
Entra: los campos del negocio, de la plataforma.
Sale: el servicio con sus valores (`service.service.created`, `service.service.updated`). Son datos internos: no salen en
el TPV, en Citas, en un tique ni en Reservas online. En una copia de seguridad o una plantilla viajan los campos y sus
valores, cada uno en el servicio de ese nombre y categoría; los de un servicio archivado se quedan, como el servicio.
Si falla: el motivo sale debajo de su campo y no se guarda nada del servicio: «Este campo es obligatorio.», «Introduce un
número.», «Introduce una fecha válida.». Un campo obligatorio se pide al guardar el formulario; no lo piden el alta de
varios de golpe ni un alta del asistente o de la API que no diga ninguno.
Implicados: BASE-F145, SERVICE-F01, SERVICE-F02

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien
habla) y la API, con las mismas reglas y los mismos permisos. Un servicio, una categoría o un bono se
nombran por su id o por su nombre; un profesional, por su nombre; una clienta, por su nombre o su
teléfono. Si un nombre vale para varios, se dice cuáles y se pide que elija (409
`service.service_ambiguous`, `service.category_ambiguous`, `service.package_ambiguous`,
`staff.ambiguous_member`, `customer.customer_ambiguous`). Antes de cambiar nada, el asistente pide confirmar con su
tarjeta (BASE-F97), que nombra cada registro como lo nombran las pantallas, nunca por su id; también lo que es de
Ventas o de Citas: la venta por su número, su línea y la de la cuenta por lo que cobran, la cita como la dicen las
tarjetas de Citas y la devolución o la anulación que devuelve sesiones por su venta («Devolución de la venta
20261014-0007», «Anulación de la venta 20261014-0007»). Con Ventas o Citas apagadas, o si quien pregunta no puede
verlo, ese dato no sale, nunca su id. El coste interno de un servicio llega solo a quien ve los costes (el
propietario, el administrador y el encargado); a los demás les llega vacío. El TPV lo guarda igual en
la línea que vende, aunque quien cobra no lo vea.

Un servicio, una categoría, un bono, un profesional o la clienta a la que se vende un bono dichos con palabras se buscan
como los buscará la acción, y la tarjeta enseña lo que encuentra, entero: «Servicio: Corte de caballero» cuando se dijo
«el corte», «Profesional: Raquel Gómez» cuando se dijo «Raquel». El servicio que se restaura se busca entre los archivados, y el bono que se
vende, entre los que siguen a la venta. Si lo dicho vale para varios o para ninguno, no sale ninguna tarjeta: el
asistente oye cuáles encajan, o que no existe, y pregunta cuál. El «sí» vale solo para lo que enseñó la tarjeta: si
antes de confirmar otro encaja mejor con lo dicho, no se toca nada y sale la tarjeta nueva.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los servicios, con búsqueda, filtros y orden, en páginas (hasta 100) | ver servicios | F01–F05, F37 | `service.service.list` |
| Un servicio completo | ver servicios | F02, F10, F37 | `service.service.get` |
| El catálogo para vender y reservar: los servicios en oferta | ver servicios | F09, F10 | `service.service.list_for_sale` |
| Cuántos servicios hay en oferta y cuántos se pueden cobrar (el paso «Tu catálogo de servicios» del Inicio) | ver servicios | F01 | `service.catalog.status` |
| Las categorías, con los servicios en oferta de cada una | ver categorías | F07, F08 | `service.category.list` |
| Una categoría | ver categorías | F07 | `service.category.get` |
| Los ajustes | ver servicios | F11 | `service.settings.get` |
| Los profesionales de un servicio, o los servicios de un profesional | ver servicios | F31, F32 | `service.assignment.list` |
| Quién puede hacer un servicio | ver servicios | F33 | `service.assignment.eligible` |
| Los bonos del catálogo (y los eliminados que alguien compró) | ver bonos | F12, F13 | `service.package.list` |
| Un bono con sus líneas | ver bonos | F13 | `service.package.get` |
| Una asignación por su id: el servicio, el profesional y sus minutos y precio propios, con la `label` con la que la nombra la tarjeta del asistente (BASE-F97) | ver servicios | F32 | `service.assignment.get` |
| Un bono vendido por su id: el bono, la clienta, el día de la venta y su saldo, con su `label` | ver saldos de bonos | F17, F18, F21, F22 | `service.grant.get` |
| Una sesión de un bono vendido por su id: el bono, la clienta, el servicio y su estado, con su `label` | ver saldos de bonos | F23, F24, F26, F27 | `service.session.get` |
| El nombre de una venta, una línea de una venta o de la cuenta, una cita o la devolución o anulación que devuelve sesiones, por su id, leído en Ventas o en Citas como quien pregunta: solo para la tarjeta del asistente, no es herramienta; Ventas o Citas apagadas, 409 `service.sales_unavailable` o `service.appointments_unavailable` | ver saldos de bonos | F14, F21, F22, F24, F26, F27 | `service.record.get` |
| Los bonos vendidos, de un bono o de una clienta, con su saldo | ver saldos de bonos | F15, F16 | `service.grant.list` |
| Los bonos sin cliente | ver bonos sin cliente | F30 | `service.grant.list_orphans` |
| Si un bono vendido se puede anular y por qué no | anular bonos | F17 | `service.grant.void_check` |
| Qué se puede ajustar de un bono vendido | ajustar bonos | F18 | `service.grant.adjust_check` |
| Si se puede gastar una sesión y por qué no | gastar sesiones | F21 | `service.grant.redeem_check` |
| Los bonos de una clienta que pueden pagar un servicio, el que se gasta primero y por qué | gastar sesiones | F22 | `service.grant.tender_options` |
| Los movimientos de un bono | ver saldos de bonos | F19 | `service.movement.list` |
| Hasta cinco imágenes de la librería para la foto de un servicio, por su nombre y tituladas en el idioma de quien pregunta; no pone ninguna | ver servicios | F34 | `service.service.suggest_image` |
| El servicio dicho al asignar un profesional o al gastar una sesión: lo que lee la tarjeta del asistente para nombrarlo y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | ver servicios | F21, F31 | `service.service.find` |
| Los servicios de las líneas de un bono nuevo, igual | crear bonos | F12 | `service.package.services` |
| El servicio archivado que se restaura, entre los archivados, igual | editar servicios | F05 | `service.service.archived` |
| La categoría de un servicio que se da de alta o se cambia, igual | ver categorías | F01, F02 | `service.category.find` |
| Las categorías de los servicios que se dan de alta de golpe, igual | editar servicios | F06 | `service.service.categories` |
| La categoría dentro de la que va otra, igual | ver categorías | F07 | `service.category.parent` |
| El profesional dicho al asignarlo a un servicio o al gastar una sesión, igual | ver servicios | F21, F31 | `service.member.find` |
| El bono que se vende, entre los que siguen a la venta, igual | conceder bonos | F14 | `service.grant.package` |
| La clienta a la que se vende un bono, por su nombre, su teléfono o su correo, igual | conceder bonos | F14 | `service.grant.customer` |

Todas, menos las comprobaciones, las imágenes propuestas y las lecturas de una asignación, un bono vendido o una
sesión, se pueden seguir en vivo.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Da de alta un servicio | dar de alta servicios | F01, F03, F37 | `service.service.create` |
| Da de alta hasta 500 servicios de golpe | editar servicios | F06 | `service.service.bulk_create` |
| Cambia un servicio (solo lo enviado) | editar servicios | F02, F03, F37 | `service.service.update` |
| Archiva un servicio | archivar servicios | F04 | `service.service.archive` |
| Restaura un servicio archivado | editar servicios | F05 | `service.service.restore` |
| Pone la foto de un servicio, de la librería, o se la quita | editar servicios | F34 | `service.service.set_image` |
| Sube la foto propia de un servicio (JPG, PNG o WebP de hasta 2 MB; se guarda en WebP de 512 × 512) | editar servicios | F35 | `service.service.upload_image` |
| Crea una categoría | crear categorías | F07 | `service.category.create` |
| Cambia una categoría (solo lo enviado) | editar categorías | F07 | `service.category.update` |
| Elimina una categoría | eliminar categorías | F08 | `service.category.delete` |
| Guarda los ajustes (solo lo enviado) | ajustes | F11 | `service.settings.update` |
| Asigna un profesional a un servicio (o cambia su asignación) | editar servicios | F31 | `service.assignment.assign` |
| Cambia una asignación | editar servicios | F32 | `service.assignment.update` |
| Quita una asignación | editar servicios | F32 | `service.assignment.remove` |
| Crea un bono con sus líneas | crear bonos | F12 | `service.package.create` |
| Cambia un bono (solo lo enviado; las líneas no) | editar bonos | F13 | `service.package.update` |
| Elimina un bono del catálogo | eliminar bonos | F13 | `service.package.delete` |
| Concede un bono a una clienta y le dice a Ventas qué línea lo pagó | conceder bonos | F14 | `service.grant.create` |
| Dice qué venta y qué línea cobraron un bono ya concedido sin ellas, con la misma comprobación de Ventas | ajustar bonos | F36 | `service.grant.link` |
| Anula un bono vendido sin usar | anular bonos | F17 | `service.grant.void` |
| Regala o quita sesiones, o alarga la caducidad | ajustar bonos | F18 | `service.grant.adjust` |
| Gasta una sesión y, si se dice quién la hizo, le dice a Ventas que cuente lo que vale en su producción | gastar sesiones | F21 | `service.grant.redeem` |
| Reserva una sesión de un bono para una línea de la cuenta (la llama Ventas) | gastar sesiones | F22 | `service.session.hold` |
| Suelta una sesión reservada (la llama Ventas) | gastar sesiones | F23 | `service.session.release` |
| Da por gastadas las sesiones reservadas de una venta cobrada (la llama Ventas) | gastar sesiones | F24 | `service.session.settle` |
| Marca como caducadas las reservas vencidas (tarea programada) | sistema | F25 | `service.session.expire` |
| Devuelve al bono sesiones gastadas en una venta anulada o devuelta (la llama Ventas) | devolver sesiones | F26, F27 | `service.session.return` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Servicio nuevo | Alta (uno por servicio en el alta de golpe) | Cuál (`id`) y su nombre | `service.service.created` |
| Servicio cambiado | Edición con algún cambio | Cuál (`id`) | `service.service.updated` |
| Servicio archivado | Archivar | Cuál (`id`) | `service.service.archived` |
| Servicio restaurado | Restaurar | Cuál (`id`) | `service.service.restored` |
| Categoría nueva / cambiada / eliminada | Crear, editar, eliminar | Cuál (`id`) | `service.category.created`, `.updated`, `.deleted` |
| Ajustes cambiados | Guardar con algún cambio | Nada | `service.settings.updated` |
| Profesional asignado / cambiado / quitado | Asignar, cambiar, quitar (también al dar de baja a alguien) | La asignación, el servicio y el profesional | `service.assignment.assigned`, `.updated`, `.removed` |
| Bono nuevo / cambiado / eliminado | Crear, editar, eliminar | Cuál (`id`) | `service.package.created`, `.updated`, `.deleted` |
| Bono concedido | Conceder | La compra, el bono y la clienta | `service.grant.granted` |
| Venta del bono dicha después | Decir su venta | La compra, el bono, la clienta, la venta y la línea | `service.grant.sale_linked` |
| Bono anulado | Anular | La compra, el bono y la clienta, sin el motivo | `service.grant.voided` |
| Bono ajustado | Ajustar | La compra y las cantidades, sin el motivo | `service.grant.adjusted` |
| Sesión gastada | Gastar | La compra, la sesión y el servicio | `service.grant.redeemed` |
| Sesión reservada / soltada / caducada | Reservar en el cobro, soltarla, la tarea programada | La sesión y la compra | `service.session.reserved`, `.released`, `.expired` |
| Sesión entregada al cobrar | Cobrar la venta | La sesión, la compra y la venta | `service.session.settled` |
| Sesión devuelta | Anular o devolver la venta | La sesión, la compra y el documento, sin el motivo | `service.session.returned` |
| Bonos reasignados | Unir dos fichas | La ficha que queda y la absorbida | `service.grant.reassigned` |
| Textos de los bonos vaciados | Anonimizar una ficha con bonos con texto | La ficha | `service.grant.erased` |

### A qué reacciona y lo que necesita de otras apps

| Aviso de otra app | Qué hace Servicios | Flujos |
|---|---|---|
| `staff.member.terminated` (Personal) | Quita a esa persona de todos los servicios | F32 |
| `customer.customer.merged` (Clientes) | Pasa los bonos de la ficha absorbida a la que queda | F28 |
| `customer.customer.erased` (Clientes) | Vacía los textos libres de los bonos de esa ficha (RGPD) | F29 |

De Impuestos lee las categorías fiscales; de Personal, las fichas (nombre, si está activa y es
reservable); de Clientes, el nombre de la titular y si su ficha se eliminó.

### Contrato con Ventas

Ventas no depende de Servicios (Servicios no está en sus `requires`): usa sus operaciones por nombre,
con la sesión de quien vende, como hace con Inventario.

- **Vender un servicio (F09)**: `service.service.list_for_sale` (búsqueda, `category_id`, páginas de
  hasta 100) da por servicio `id`, `name`, `pricing_type`, `price`, `min_price`, `max_price`,
  `duration_minutes`, `category_id`, `category_name`, `tax_category_id`, `tax_category_key` y
  `needs_tax_setup` (sin categoría fiscal viva: no se vende). `service.service.get` da uno, también
  archivado. Al cobrar, la categoría fiscal de la línea es la de `tax_category_key`. Con la profesional de
  la línea, un servicio de precio fijo se cobra a su precio propio si su asignación activa lo tiene
  (`service.assignment.list` con `service_id` y `member_id`).
- **El bono en el cobro y en la devolución (F22–F27)**: Ventas llama por su nombre, con la sesión de
  quien cobra (su permiso y la app activa los comprueba cada operación), y **en la misma transacción**
  que su propia escritura, sin esperar a ningún aviso:
  - al pagar una línea con un bono, `service.session.hold` (`grant_id`, `service_id`,
    `order_line_id`) y guarda en la línea la sesión que le devuelve;
  - al deshacerlo, quitar la línea, anularla o eliminar la cuenta, `service.session.release` (`id`);
  - al cobrar, `service.session.settle` (`ids` de las líneas cobradas, `sale_id`, `customer_id` de la
    venta) y guarda en cada línea lo que vale su sesión (`value`; vacío, en un bono sin límite);
  - al anular la venta, `service.session.return` con todas sus sesiones (`reference` = la venta) y,
    al devolverla, con las de las líneas que vuelven (`reference` = la devolución).
  Para pintar el hueco, el cobro lee `service.grant.tender_options` (`customer_id`, `service_id`).
- **La línea que vendió un bono (F14, F17)**: es una de las dos cosas que Servicios le pide a Ventas, también por
  nombre y con la sesión de quien concede. `service.grant.create`, con importe y venta, llama a `sale.sale.voucher_sold`
  (`sale_id`, `line_id`, `amount`) y guarda en `sale_line_id` la línea que le devuelve; `service.grant.void` llama a
  `sale.sale.voucher_unsold` (`line_id`, `amount`). Sin Ventas en el negocio no hay cifra de la que apartarla:
  no se llama, el bono no guarda línea y sus sesiones no cuentan. `service.grant.link` (F36) hace después la
  misma llamada a `sale.sale.voucher_sold`, con el importe del bono, y guarda la venta y la línea; sin Ventas se niega
  (409 `service.sales_unavailable`), porque no hay venta que decir.
- **La sesión gastada fuera del cobro con su profesional (F21)**: la otra. `service.grant.redeem` con `member_id` o
  `member` llama a `sale.voucher_session.record` (`session_id`, `staff_id`, `value`) con la sesión de quien la gasta
  (su permiso de Ventas, «Montar la cuenta», lo tienen todos los papeles menos la gestoría) y en la misma transacción. `value` es el de
  la sesión o, en un bono sin límite, el precio de esa profesional para el servicio. Ventas lo guarda aparte, porque
  no hay línea, y lo suma en la producción (SALE-F28): una sesión del cobro nunca pasa por aquí, así que ninguna cuenta
  dos veces. Sin Ventas en el negocio no se llama.
  Servicios guarda la venta y la línea de la cuenta como identificadores opacos (`sale_id`,
  `order_line_id`): Ventas no es requisito de Servicios ni Servicios de Ventas.
- **Lo que la tarjeta del asistente nombra de Ventas y de Citas**: `service.record.get` llama por su nombre, con la
  sesión de quien pregunta, a `sale.sale.get` (el número de la venta), a `sale.record.get` (una línea de la venta con
  `sale_line_id`, una de la cuenta con `line_id` y una devolución con `refund_id`, «Devolución de la venta …») y a
  `appointment.appointment.get` (la `label` de la cita). Una `reference` que no es una devolución es la venta anulada.
- **Lo que los bonos vendidos y sus movimientos dicen de Ventas** (F16, F19): `service.grant.list` y
  `service.movement.list` llaman por su nombre, con la sesión de quien mira, a `sale.sale.get`, una vez por cada venta
  de la página (`queries/sale_numbers.py`): su `number`; los movimientos, además, quién sirvió la línea de la sesión,
  la de su `order_line_id` (su `staff_id` o, vacío, el de la venta, como cuenta Ventas la producción). Nada se copia
  en Servicios. Sin Ventas, sin permiso de ver ventas o con una venta que no es suya, `sale_number` va nulo y la
  lista sale igual. Las escrituras del bono responden `GrantOut`, sin `sale_number`: solo lo pide la lista.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver servicios, ajustes y profesionales asignados | sí | sí | sí | sí | `service.view_service` |
| Dar de alta servicios | sí | sí | sí | sí | `service.add_service` |
| Editar y restaurar servicios, alta de golpe y asignar profesionales | sí | sí | sí | no | `service.change_service` |
| Archivar servicios | sí | sí | no | no | `service.delete_service` |
| Ver categorías | sí | sí | sí | sí | `service.view_category` |
| Crear categorías | sí | sí | sí | no | `service.add_category` |
| Editar categorías | sí | sí | sí | no | `service.change_category` |
| Eliminar categorías | sí | sí | no | no | `service.delete_category` |
| Ver bonos | sí | sí | sí | sí | `service.view_package` |
| Crear bonos | sí | sí | sí | no | `service.add_package` |
| Editar bonos | sí | sí | sí | no | `service.change_package` |
| Eliminar bonos | sí | sí | no | no | `service.delete_package` |
| Conceder bonos | sí | sí | sí | sí | `service.grant_package` |
| Gastar sesiones | sí | sí | sí | sí | `service.redeem_package` |
| Ver bonos vendidos, saldos y movimientos | sí | sí | sí | sí | `service.view_package_balance` |
| Ver bonos sin cliente | sí | sí | sí | no | `service.view_orphan_grant` |
| Anular bonos vendidos | sí | sí | sí | no | `service.void_grant` |
| Ajustar bonos vendidos y decir después su venta | sí | sí | sí | no | `service.adjust_grant` |
| Devolver sesiones al anular o devolver una venta | sí | sí | sí | no | `service.return_session` |
| Ajustes | sí | sí | no | no | `service.manage_settings` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).

## Para quien lo mantiene

- **Orden de las listas** (`base.ordering.list_order_for`): servicios, categorías y
  paquetes van por la columna elegida, después por su orden y su nombre, y al final por `id`, todo en la dirección de la
  lista y con los vacíos al final en las dos: la descendente es la ascendente leída al revés, empates incluidos. Lo fija
  `test_ties_read_backwards_in_a_descending_list`, por lista.
- Anatomía completa de una app (copia de `apps/tax`): `apps.py`, `models/`, `migrations/`,
  `schemas/`, `queries/`, `services/`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`,
  `frontend/` y un `tests/test_<fichero>.py` por fichero, más `tests/test_integration_tax.py`,
  `test_integration_staff.py`, `test_integration_customer.py` (con las apps reales, sin dobles),
  `test_relay.py` (los avisos de Clientes y Personal por el relay real del worker, con dos hubs) y
  `test_concurrency.py` (hilos).
- **`requires = ["tax", "staff", "customer"]`**: `Service.tax_category` y
  `ServiceSettings.default_tax_category` son claves ajenas a `tax.TaxCategory`;
  `Assignment.member` y `Redemption.member` (la profesional que hizo una sesión gastada fuera del cobro, F21;
  `PROTECT`: una ficha no se borra, se da de baja), a `staff.Member`; `Grant.customer`, a `customer.Customer`. Los nombres se
  resuelven con `apps.staff.queries.reads.resolve_member` y `apps.customer.queries.reads.find_customer`. La venta
  y la cita de una sesión o de una compra son identificadores opacos (`sale_id`, `appointment_id`),
  sin clave ajena: Ventas y Citas no son requisito (como `sale` guarda `staff_id`).
- Modelos: `ServiceSettings` (una fila, restricción `service_settings_singleton`), `Category`,
  `Service`, `Assignment`, `Package`, `PackageItem`, `Grant`, `GrantAdjustment` y `Redemption`.
  UUIDv7, sin `hub_id`. Dinero en unidades menores enteras de la moneda del negocio (céntimos en euros; el
  yen no tiene), nunca negativo, la misma unidad que cobra Ventas (service-business-currency: la pantalla la
  lee y la escribe con `useBusinessMoney` de `base`); el descuento en porcentaje, en
  puntos básicos (1050 = 10,50 %).
- **Millares**: los importes agrupan los millares también con cuatro cifras («1.234,56 €»; `formatMoney` de
  `@erplora/ui/components`, con `useGrouping: 'always'`, porque el CLDR del español espera a cinco: hub#657).
- **El paso del Inicio**: `ServiceConfig.setup` declara el `setup`: clave `service.catalog`, sobre `service.catalog.status`, hecho
  con `sellable_services` (en oferta y con la categoría fiscal activa), orden 31, `required` (nivel «Importante»),
  permiso `service.add_service`, ruta `/service/services` y `refresh_on` los eventos de servicio (alta, una o varias;
  cambio; archivo; restauración). Una categoría fiscal no se desactiva por operación (solo en el admin), así que no
  hay evento de Impuestos que lo mueva. Sin paneles ni campana. Pruebas:
  `tests/test_apps.py` y `tests/test_integration_home.py` (con `base` real y dos hubs).
- **Archivar y eliminar son lógicos**: un servicio archivado (`is_active = False`, `archived_at`),
  una categoría o un bono eliminados (`is_deleted`) siguen en la base de datos. Una categoría
  eliminada suelta sus servicios y sube sus subcategorías a su padre en la misma transacción.
- **Nombres únicos** entre los vivos, sin distinguir mayúsculas: categorías
  (`service_category_live_name_unique`) y bonos (`service_package_live_name_unique`); el servicio lo
  comprueba antes para dar el 409 y traduce la violación (dos guardados a la vez) al mismo 409.
- **Recuperar desde una copia aparte** (BASE-F114, hub#1283, hub#1322, hub#1323, hub#1364): `apps.py` responde a la
  plataforma (`recoverable_from_copy`, `base.tenancy.recovery`) con lo que devuelve una copia aparte del negocio, en
  cuatro declaraciones que se devuelven en su orden. Primero sus categorías vivas que el negocio no tiene
  (`queries.recovery.categories_not_in_business`: eliminadas o perdidas, y no hechas otra vez, es decir, sin otra viva con su
  nombre sin distinguir mayúsculas ni espacios, que es único entre las vivas), cada una hecha otra vez por
  `service.category.recover` (solo el sistema, sin ruta ni herramienta del asistente), padres primero: creada por
  `service.category.create` dentro de su padre por su id si el negocio lo tiene (el mismo o hecho otra vez), por su
  nombre si vuelve también (se acaba de crear y aquí aún no tiene id), y en la raíz si la copia no lo tenía vivo; y con
  lo que tenía dentro en la copia (`service_ids` de `queries.recovery.categories_in_copy`, archivados también, y sus
  subcategorías vivas, `subcategory_ids`) que el negocio conserva con el mismo id donde lo dejó eliminarla
  (SERVICE-F08): el servicio sin categoría y la subcategoría colgando de donde colgaba la eliminada (`stands_for`, la
  fila eliminada que el negocio guarda con el id de la copia; la raíz si ya no la tiene: el «Eliminar» del admin de
  Hubs la borra y deja a sus hijas en la raíz). `service.category.recover` solo la crea, y su salida dice lo que el
  negocio movió después (un servicio con otra categoría, una subcategoría en otro sitio) o colgaría de una de sus propias
  subcategorías (`left_out`: `service.service_moved`, `service.subcategory_moved`, `service.subcategory_loop`), que
  Recuperaciones anota en la categoría. Lo demás vuelve a ella al final, en las dos últimas declaraciones, que
  Recuperaciones cuenta aparte (hub#1462): cada servicio por `service.service.return_to_category`
  (`queries.recovery.service_links_not_in_business`) y cada subcategoría por `service.category.return_to_parent`
  (`queries.recovery.subcategory_links_not_in_business`), solo el sistema; cogen primero la categoría (o el árbol, `lock_tree`)
  y después la fila, y la cambian como la pantalla, con su `service.service.updated` o `service.category.updated`. Solo
  se rellena la categoría que trajo la recuperación en marcha (su `created_by` es el actor de esa recuperación; si no,
  `service.category_brought_earlier`): una que el negocio conserva o rehízo a mano, o la que trajo una recuperación
  anterior, se queda como está, y la lectura deja fuera lo que el negocio tocó desde que volvió la categoría. Lo que
  toca mientras esa misma recuperación sigue en marcha (`base.recovery.at_work`, hub#1494) sí se lee, y su enlace lo
  rechaza (`service.service_changed`, `service.subcategory_changed`, también si lo cambia entre la lectura y su enlace)
  para que Recuperaciones lo cuente «sin crear» con su porqué, igual que lo que mueve mientras tanto
  (`service.service_moved`, `service.subcategory_moved`, `service.subcategory_loop`). `queries.recovery.categories_in_copy`
  las lee por SQL. Después sus servicios en oferta que el negocio no tiene
  (`queries.recovery.services_not_in_business`), cada uno hecho otra vez por `service.service.recover` (solo el sistema, sin
  ruta ni herramienta del asistente), todo o nada: el servicio, por `service.service.create` con la clave de su
  categoría fiscal y su categoría aquí (`_category_held`): la misma si sigue viva, si no la viva con su nombre en la
  copia (la que acaba de volver o una hecha a mano), si no ninguna; su imagen de la copia (`ServiceRecoverIn.image`,
  de `base.recovery.ImageInCopyIn`), puesta como la pone `service.service.set_image` (SERVICE-F34) si
  `base.images.from_copy` la deja: la de la librería, salvo una que la librería dice que ya no tiene; nunca una foto
  propia; con la librería sin leer, tal como estaba, para no dejar el servicio fuera (hub#1429); y cada profesional
  que lo hacía en la copia y el
  negocio sigue teniendo (no dado de baja, por su id: `staff.queries.reads.live_members`), por `service.assignment.assign`
  con sus minutos y su precio propios, principal solo si el negocio no le ha dado otro servicio principal desde
  entonces, y apagado por `service.assignment.update` si lo estaba. Va en la misma operación, y no en una declaración
  más, para que solo se asigne en los servicios que vuelven: en uno que el negocio conserva o rehízo a mano no se toca
  nada. `queries.recovery.services_in_copy` lee por SQL sobre los nombres del modelo (la copia no es un negocio y no tiene
  alias) todos los servicios de la copia, en oferta o archivados (`is_active`), con el nombre de su categoría allí
  (`category_name`), y `queries.recovery.recoverable_services_in_copy` les añade quién los hacía allí (`assignments`). Un servicio de la copia lo tiene el negocio (`queries.recovery.services_in_business`, `{id en la
  copia: id en el negocio}`, con la lista entera de la copia) si es el mismo, en oferta o archivado, o, si la copia lo
  tenía en oferta, uno hecho otra vez: un servicio que no es ninguno de la copia, con el mismo nombre (sin distinguir
  mayúsculas ni espacios) en la categoría a la que volvería. Los nombres no son únicos: cada hecho otra vez responde por
  un solo servicio de la copia, el más antiguo por el más antiguo, y dos perdidos con el mismo nombre vuelven los dos.
  Es lo que usa la recuperación de otra app (Citas, hub#1284) para emparejar un servicio de la copia con el del negocio;
  uno que la copia tenía archivado solo se empareja por su id. Un servicio hecho otra vez guarda por cuál de la copia lo
  hizo `service.service.recover` (`Service.stands_for`, de `0007_service_stands_for`; vacío en el que hace la pantalla), y
  `queries.recovery.services_standing_for` (`{id en la copia: id en el negocio}`) dice con él qué servicio hace de cada uno de la
  copia que el negocio ya no tiene: el que hizo una recuperación por él, archivado o renombrado después también; uno
  hecho a mano no hace de ninguno. Lo pide Tarifas, que no requiere Servicios, por `service.service.standing_for`
  (solo el sistema, sin ruta ni herramienta del asistente) para poner los precios de la copia (PRICING-F15, hub#1459).
  Las categorías se leen desde
  `0001_initial` y los servicios desde `0003_service_image`, la que les dio la imagen (a una copia anterior se le
  niegan los servicios con `recover_copy_behind`); una migración que añada, quite o renombre una de las columnas que
  se leen cambia también `services_in_copy` y su `reads_since`. Tests: `tests/test_recovery.py` (los servicios, y de
  punta a punta con la base del negocio y su copia) y, por tema, `tests/test_recovery_categories.py`,
  `tests/test_recovery_performers.py`, `tests/test_recovery_stands_for.py` y `tests/test_recovery_carried_on.py`.
- **Saldo de un bono vendido**: usos = los congelados + la suma de los ajustes; usadas = las sesiones
  entregadas más las reservadas cuyo plazo no ha vencido; quedan = usos − usadas (sin límite si los
  usos congelados son nulos); caduca = compra + vigencia congelada + días regalados. Se calcula al
  leer, no se guarda.
- **Estados de una sesión** (`Redemption.status`): `held` (reservada para una línea de la cuenta,
  `order_line_id`, hasta `hold_until`, un día) → `consumed` (entregada: la venta, `sale_id` y
  `settled_at`) | `released` (soltada) | `expired` (vencida, la marca la tarea); `consumed` →
  `returned` (devuelta, con `return_reference` = la devolución o la venta anulada y su motivo). Una
  sesión gastada fuera del cobro (F21) nace `consumed`. Una línea tiene como mucho una sesión viva
  (`held` o `consumed`): restricción `service_redemption_one_per_line`. `ended_at` y `ended_by` dicen
  cuándo y quién la soltó, la marcó vencida o la devolvió.
- **Concurrencia**: gastar, reservar, entregar, devolver, anular y ajustar bloquean primero la fila de
  la compra (`select_for_update`, en orden de id cuando son varias): dos cajas sobre el mismo bono van
  en fila y la segunda decide sobre lo que dejó la primera. Una escritura que nombra una fila (crear, dar
  de alta de golpe o editar un servicio con su categoría fiscal o su categoría, los ajustes, la categoría
  padre, asignar un profesional, las líneas de un bono, vender un bono y unir fichas) la retiene hasta su
  COMMIT: la categoría fiscal con la lectura retenida de Impuestos (`FOR KEY SHARE`), las filas propias con
  `FOR NO KEY UPDATE` en orden de id y la ficha con el bloqueo de Clientes. Su «Eliminar», archivarla o el
  borrado del admin esperan a la escritura, y una ya en curso se rechaza como una borrada antes (el mismo
  422 o 404). El orden evita las esperas en círculo: el borrado del admin de una categoría entra como su
  «Eliminar», bloqueando antes todas las categorías vivas, y luego vacía lo que la nombraba (sus servicios y
  subcategorías), ya con lo que dejó la escritura; editar un servicio retiene lo que nombra antes que su
  propia fila; asignar bloquea la asignación que ya existía antes de retener el servicio, el orden en que el
  borrado del admin de un servicio borra sus asignaciones y después el servicio. Hay tests con hilos de cada
  carrera.
- **Tareas programadas**: `scheduled_tasks` del `AppConfig` declara `service.session.expire`
  (`0 * * * *`, UTC, `collapse`) por demanda: su `pending`, `service.session.next_expiry`
  (`queries/scheduled_pending.py`, solo del sistema y sin ruta), dice el menor `hold_until` de las sesiones
  reservadas (`held_sessions` de `queries/grants.py`, el mismo filtro que usa la caducidad), o ninguno, y entonces el
  worker no entra en el negocio por ella; si lo hay, corre en la primera hora en punto desde ese plazo. La hora se
  rehace al terminar cada ejecución y al final de cada visita: reservar una sesión graba su evento y su aviso trae la
  visita (`tests/test_scheduled_pending.py`). La corre el worker (`base/scheduler.py`), en cada negocio y con su
  ámbito (`base.hub_visits`). Además, el saldo no cuenta una reserva vencida y reservar de nuevo la
  misma línea marca antes la vencida.
- **Bonos sin cliente** se calculan desde la ficha de Clientes (eliminada o anonimizada, y no unida a
  otra): no hace falta sellar nada al eliminarla. Unir dos fichas mueve los bonos con la reacción a
  `customer.customer.merged`; hasta que el relay la entrega (el siguiente tick del worker, o el
  reintento si falla), `service.grant.list`, `service.grant.tender_options` y el cobro leen también
  los de las fichas unidas a ella (Clientes deja la cadena en un nivel). Un bono tiene un solo dueño,
  así que antes y después del movimiento sale una sola vez. Anonimizar vacía sus textos libres con la
  reacción a `customer.customer.erased` (manda el WORKBOOK de Clientes). Igual con las bajas: quien
  está de baja en Personal ya no sale en las listas desde el momento de la baja, y la reacción a
  `staff.member.terminated` borra después sus asignaciones.
- **Árbol de categorías**: mover o eliminar una categoría bloquea antes todas las categorías vivas en
  orden de id (dos movimientos a la vez van en fila y el segundo ve el árbol que dejó el primero); el
  recorrido hacia arriba guarda las visitadas, así que un bucle que dejara una escritura cruda se
  rechaza (409 `service.category_cycle`) en vez de dar vueltas. El admin rechaza también un padre que
  cerraría un bucle.
- **Fecha de compra de un bono**: nunca en el futuro (5 minutos de margen de reloj) y con zona horaria;
  alargar un bono es **Ajustar**, con sus límites.
- **Reacciones**: el relay del outbox (`base/relay.py`, en cada tick del worker) entrega cada aviso de
  `REACTIONS` a `events.react(scope, name, payload)`, que ejecuta la operación de esta app que
  reacciona, como el sistema, en el hub del aviso y en su propia transacción; las tres son
  idempotentes (un aviso entregado otra vez no escribe nada ni anota otro evento). Sus operaciones
  piden `service.system`, que no tiene ningún papel.
- Asistente: toda operación declara `ai` (descripción; en las acciones, `risk`: `high` en archivar,
  eliminar categorías y bonos, anular, ajustar, alta de golpe y ajustes) y todo campo de entrada su
  `description`. Cada herramienta dice además sus `asks`, las frases en `en` y `es` con que una persona la
  pide (`live.E020`: Servicios está en `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1104), y los `SYNONYMS` del Hub
  (`base/assistant/relevance.py`) leen «bono» como el bono del catálogo y el vendido (`service.package`,
  `service.grant`) y «asignación», o lo que se «asigna», como la asignación de un profesional a un servicio
  (`service.assignment`). Así ver, vender, gastar, anular y ajustar bonos, retener y soltar sesiones,
  restaurar un servicio y asignar, cambiar o quitar un profesional desde el chat (SERVICE-F04, F05, F14 a
  F20, F31 y F32) llegan a su operación: las frases reales de la QA del asistente
  (`tests/e2e/qa/probes/owner-es-service-2026-11-08.json`) quedan entre las 15 herramientas que ofrece el
  turno o, las de quitar un profesional y ver el estado del catálogo, las encuentra la búsqueda de su tarea, cada herramienta tiene una frase propia que solo llega a ella por sus `asks`, y ni las `asks` ni
  los grupos de Servicios adelantan sus bonos, sesiones o asignaciones a una petición de Citas o de las
  cuentas de Ventas (`tests/test_assistant_asks.py`). Lo que solo se toma por su
  id (un bono vendido, una sesión, una asignación) dice en su descripción qué lectura lo encuentra
  (`service.grant.list`, la línea de `sale.order.get`, `service.assignment.list`), para que el asistente lo
  busque en vez de pedir un id.
- La tarjeta de confirmación del asistente (BASE-F97) nombra cada registro que una escritura señala por su id con las
  marcas `refers` de `schemas/fields.py` (`A_SERVICE`, `A_CATEGORY`, `A_PACKAGE`, `AN_ASSIGNMENT`, `A_GRANT`, `A_SESSION`,
  `A_MEMBER`, `A_CUSTOMER`), leídas como quien pregunta: el servicio, la categoría, el bono y la clienta por su nombre,
  el profesional por su nombre completo, la asignación por el servicio y el profesional («Corte · Ana López»), el bono
  vendido por el bono, la clienta y el día de la venta, porque una clienta puede tener dos iguales («Bono 5 cortes ·
  Lucía Pérez · 3 oct 2026»), y la sesión por el bono, la clienta y el servicio («Bono 5 cortes · Lucía Pérez · Corte»).
  Quien no puede ver clientas lee el bono y la sesión sin la clienta. El id lleva su título («Servicio», «Categoría»,
  «Paquete», «Profesional del servicio», «Bono vendido», «Sesión del bono», «Sesiones del bono»), nunca «Registro». Sin
  persona detrás, sin permiso o con un id de otro negocio, el registro queda fuera, nunca su id (hub#676).
- Lo que es de Ventas o de Citas, que no son requisito de Servicios (`base.E009` no deja marcar sus lecturas), lo
  nombra la lectura propia `service.record.get` (`ai=INTERNAL`) con las marcas `A_SALE`, `A_SALE_LINE`,
  `AN_APPOINTMENT`, `A_CHECK_LINE` y `A_RETURN`: la pide a la app dueña por la puerta de la plataforma (BASE-F84),
  como `customer.order.get` en Clientes. Sus títulos son los de los modelos («Venta», «Línea de venta», «Cita»,
  «Línea de la cuenta») y el de la escritura («Devolución o anulación»). La lectura de Ventas o de Citas corre como
  quien pregunta: sin «Ver ventas», o una cita que no es suya para quien solo ve las suyas, el dato queda fuera
  (`tests/test_integration_assistant.py`, hub#756).
- **Lo dicho con palabras, como lo encontrará la escritura** (hub#3364, BASE-F97): el servicio, la categoría, el bono,
  el profesional y la clienta que una escritura toma por palabras llevan la marca que los lee como los buscará esa escritura (los
  `A_*_SAID` de `schemas/fields.py`: junto al `id` de la escritura, con `service.service.get`, `service.category.get` y
  `service.package.get`). Donde los datos se llaman de otra forma o se buscan de otra forma (el servicio y el
  profesional de una asignación, de una sesión gastada y de las líneas de un bono nuevo; el servicio archivado que se
  restaura; la categoría de un servicio y las del alta de golpe; la categoría padre; el bono que se vende, solo entre
  los que siguen a la venta, y su clienta), los lee una consulta interna con esos mismos nombres (`queries/said.py`), sin
  herramienta ni ruta, con su nombre en el catálogo de Automatizaciones. Las quince escrituras que los toman declaran
  `check` con esas mismas lecturas (`CHECKED` de `tests/test_apps.py`): antes de la tarjeta, el turno busca lo dicho
  como lo hará la escritura, unas palabras que encajan con varios o con ninguno vuelven al modelo
  (`service.service_ambiguous`, `service.category_not_found`, `staff.ambiguous_member`…) y la huella de la tarjeta
  lleva el id encontrado, así que el «sí» vale solo para él (`tests/test_assistant_said_records.py`). Restaurar toma
  `ArchivedServiceRefIn`, los mismos datos que `ServiceRefIn` con la marca que busca entre los archivados. La tarjeta
  del alta de golpe dice, debajo de los servicios, las categorías dichas con palabras como las encontró, igual que
  las dichas por su id. El profesional, de Personal, lo busca `resolve_member` como la escritura, y la clienta, de
  Clientes, `said_customer`, sin pedir ningún permiso de Clientes, como vender un bono.
- **El permiso de esas lecturas**: la que comprueba una sola escritura pide el permiso de esa escritura y nada más
  (`service.service.archived` y `service.service.categories`, editar servicios; `service.package.services`, crear
  bonos; `service.grant.package` y `service.grant.customer`, conceder bonos): quien puede restaurar, dar de alta de
  golpe, crear o vender un bono llega a su tarjeta sin ver servicios, categorías ni bonos
  (`tests/test_said.py`, `tests/test_assistant_said_records.py`). Las que comprueban escrituras de permisos distintos
  (`service.service.find` y `service.member.find`, de asignar y de gastar una sesión; `service.category.find`, del
  alta y el cambio de un servicio; `service.category.parent`, del alta y el cambio de una categoría) piden ver
  servicios o ver categorías, como las consultas públicas `service.service.get`, `service.category.get` y
  `service.package.get` con las que comprueban archivar, poner la foto, cambiar un servicio, cambiar o eliminar una
  categoría y cambiar o eliminar un bono: un rol propio con el permiso de esas escrituras y sin el de ver no saca su
  tarjeta.
- El admin de Django del Hub tiene **CRUD completo** sobre todos los modelos (PLAN §17);
  una escritura cruda del admin no pasa por las reglas ni deja aviso, salvo la del árbol de categorías.
- Tenencia: el ámbito es la primera parte del Host y cada negocio tiene su propia BD: los datos de `a` no se ven en `b`.
  Cada negocio enciende y apaga sus
  apps (BASE-F23, BASE-F24; `base.apps_on.active_apps`): los rechazos por «Servicios no activa» de F24, F26 y F27
  los ve un negocio que apaga Servicios y sigue cobrando en Ventas, que no la tiene en sus `requires`.
- Quién lee el catálogo, contado por sus llamadas (`rg '"service\.' apps`): Citas
  (`service.service.list_for_sale`, `service.assignment.eligible` y los modelos, que requiere), Ventas
  (las de «Contrato con Ventas», sin requerirla), Reservas online (`service.service.list` y `.update` en sus
  Ajustes, y los modelos con «Mostrar precios» y «Mostrar duración», que requiere) y Tarifas
  (`service.service.list` y `.get`, sin requerirla). Menús no admite servicios (solo artículos de
  Inventario) y la respuesta automática de WhatsApp lo leerá por el asistente (WHATSAPP_INBOX-F21).
- **La foto del servicio (SERVICE-F34 y F35)**: la misma pieza que
  la foto del artículo (bullet «La foto del artículo» del WORKBOOK de Inventario, INVENTORY-F30 a F33).
  `Service.image` guarda una referencia lógica, nunca una URL: `catalog:<carpeta>/<nombre>` (la librería
  compartida de `ERPlora/blueprints`; para la peluquería, `beauty_hair/` y `beauty_body/`) o
  `file:service/services/<uuid>.webp` (en `hub_files` bajo `hub-<id>/service/services/`, servida por
  `/p/media/<hub>/service/services/…` declarando esa carpeta en `members_media`). Operaciones con `ai=` y nombres
  de tres partes: `service.service.suggest_image` (consulta), `service.service.set_image` y
  `service.service.upload_image` (acciones, permiso `service.change_service`; ≤ 2 MB, WebP 512×512, 409
  `base.file_no_space`), más la búsqueda común `base.catalog_image.search`; reutilizan `service.service.updated`
  y, al hacerlas, entran en «Lo que ofrece» y «Quién puede qué». El TPV pinta la foto en
  `apps/sale/frontend/components/pos/ServiceTile.vue` con `ItemImage` de base, las iniciales de respaldo. Pantallas:
  el campo común `base/frontend/components/ImageField.vue` en `ServiceFormModal.vue` (pestañas `beauty_hair` y
  `beauty_body` primero; tras guardar, `set_image` o `upload_image`, y un fallo con el aviso común
  `base/frontend/components/ImageNotSaved.vue`, cuyo «Reintentar» hace lo mismo que **Guardar cambios**) y la identidad de la columna del nombre del `DataTable` (`identity.image`) en `ServicesPage.vue`. Tests: `frontend/components/ServiceFormModal.test.ts`
  («ServiceFormModal: photo»), `frontend/components/ServiceFormModal.photo-retry.test.ts`, `frontend/pages/ServicesPage.test.ts`, `apps/sale/frontend/components/pos/ServiceTile.test.ts`
  y en Chrome `tests/e2e/service-photo.spec.ts`. Las semillas `base/seeds/hair_salon.<idioma>.json` (8 filas de `service.service`) llevan
  `image` en cada servicio; las fotos propias viajan en el blueprint como las de Inventario.

- `frontend/routes.ts`: `/service/services`, `/service/categories`, `/service/packages` y
  `/service/settings`; la barra de pestañas son las entradas del menú que la persona puede abrir
  (`useAppTabs`): «Ajustes», solo para quien puede guardarlos.
- Listas en vivo con `useLiveList` (ventanas de 100 filas) y `useServerTable`, los de
  `@erplora/ui/components`; filtros por columna del
  `DataTable`; escrituras con `useCommand`; los selectores de listas largas (categoría, categoría
  fiscal, servicio, profesional) son `Combo` que buscan en el servidor.
- Las hojas de un bono (Movimientos, Bonos vendidos, Bonos sin cliente) son un `DataTable` en modo servidor dentro de
  `SheetModal`, con `useServerTable` y `useLiveList` como las pantallas.

### Lo que la ventana de ayuda no enseña

La ayuda del Hub publica el primer apartado, el resumen de cada pestaña (lo que va antes de su primer `####`) y, de
cada flujo hecho con pantalla, su título, sus pasos y «Si falla», sin nombres de código, incidencias ni ids de flujo
(`tests/test_help_workbooks.py`). La pestaña de ajustes se llama «Ajustes», como en la barra de pestañas. Lo que esas
partes dejaron de decir, y quien mantiene Servicios necesita:

- Los mensajes llevan el nombre real del servicio, la categoría, el bono o la clienta, el importe y las cifras
  («Editando servicio — <nombre>», «{count} citas próximas…», «El bono del cliente {customer} ({amount})…», «Tras
  el ajuste: quedan {count} sesiones · caduca el {when}», «Precio (<moneda>, opcional)», «tu plan incluye
  <espacio>»); la ayuda los enseña con un ejemplo (Corte de mujer, Color, Bono 5 cortes, Lucía Pérez) o sin el hueco.
- Hasta que el negocio dice su moneda, un importe se deja como se escribió y se lee en ella cuando llega (hub#945);
  si no se puede leer, la ventana ofrece «Reintentar» y el botón se enciende al llegar (hub#938, hub#946). Lo
  cuentan SERVICE-F01, F12, F31 y F32.
- El aviso bajo un campo se quita al corregir ese campo, aunque otro diga lo mismo (hub#888: SERVICE-F01, F07, F12 y
  F18); en los ajustes, lo que se cambia mientras se guarda se queda por guardar (hub#914) y un rechazo sin campo se
  quita con el primer cambio (hub#821), en SERVICE-F11.
- Los motivos de SERVICE-F02 son los de SERVICE-F01, y los de SERVICE-F13, los de SERVICE-F12.
- Gastar una sesión diciendo quién la hizo es SERVICE-F21, y **Ajustar**, SERVICE-F18; quién puede hacer un
  servicio en la agenda es SERVICE-F33, y las pestañas de sector de la librería son las de INVENTORY-F30.

## Lo que queda fuera

- **Vender un bono en el TPV (F14) y, con ello, concederlo al cobrar (F24) y anularlo al anular o
  devolver su venta (F27)**: toda línea del TPV necesita una categoría fiscal y un bono del catálogo
  no la tiene. Mientras, el bono se cobra a precio libre (con
  la sección de su IVA) y se concede con la concesión (asistente o API, F14) diciendo la venta.
- **Decir en la pantalla la venta de un bono ya concedido** (F36, hub#786): en **Bonos vendidos** todavía no hay
  acción para hacerlo; por ahora se dice con el asistente o la API.
- **Importar servicios desde un fichero**: el alta de golpe es del asistente y la API.

## Lo que NO hace, a propósito

- No reserva (Citas), no cobra ni imprime (Ventas) y no calcula el IVA (Impuestos).
- No tiene variantes ni extras: la opción con precio es un suplemento (Suplementos).
- No pasa un bono de una clienta a otra ni lo comparte (ADR-0390).
- No es una tarjeta regalo: un bono paga una línea de servicio entera.
- No avisa a la clienta de que su bono va a caducar.
- Las «Sesiones» de cada línea de un bono no limitan nada: el tope es «Usos», para el bono entero.
