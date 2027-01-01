# Workbook — Impuestos (app)
Prefijo: TAX
Alcance MVP: transversal
Estado de la app: completa (2026-10-22)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `tax`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Impuestos dice cuánto IVA lleva cada cosa que vendes: las categorías fiscales de tus productos y servicios, el tipo de
cada una en tu país y desde qué día, y los textos que el importador de productos reconoce como una categoría. Viene
lista con los tipos de España: se revisa al montar el negocio y se toca cuando cambia un tipo. El TPV y las facturas
cobran con lo que dice aquí.

### En detalle

Impuestos guarda lo que dice cuánto IVA lleva cada cosa que se vende:

- las **categorías fiscales** («Restauración — comida», «Servicio — general»…), a las que apuntan los
  productos de Inventario, los servicios de Servicios, las secciones del precio libre de Ventas, los menús
  y las opciones de suplemento que tributan aparte;
- las **reglas**, que fijan el tipo de cada categoría en un país o una región y entre unas fechas, con
  su calificación fiscal (sujeta, exenta, no sujeta, con inversión del sujeto pasivo);
- los **alias**, textos de fuera («comida», «beer», «IVA 10») que el importador de Inventario reconoce
  como una categoría.

Casi nadie lo abre a diario: se prepara al montar el negocio y se toca cuando cambia un tipo. Pero
cada línea que cobra Ventas, cada factura de Facturación y cada producto de Inventario o Servicios
lee de aquí. Sirve igual a la restauración, a la peluquería y al negocio que solo factura: lo que
cambia es qué categorías vende cada uno, no cómo funciona.

Quién la usa:

- El **propietario**, el **administrador** y el **responsable** crean categorías, reglas y alias, corrigen,
  desactivan o reactivan una categoría propia, ponen fecha de fin a una regla y la desactivan o reactivan.
- El **empleado** no abre sus pantallas (por su dirección, «Sin acceso» (BASE-F118)); el TPV y el asistente calculan con sus reglas.
- El **asistente** (por voz o por texto, con la sesión de quien habla) hace lo mismo: «desactiva la regla
  de la cerveza en Alemania», «pon fin al tipo reducido el 31 de diciembre». Antes de una acción pide
  confirmar con su tarjeta (BASE-F97), que nombra cada regla como la distingue la lista de Reglas, nunca
  por su identificador: por su categoría, la etiqueta de un componente, su país (y su región) y su tipo
  («Regla: Cervezas artesanas · España · 10 %»); y cada país por su nombre («País: Alemania»), nunca por su
  código. Lo que quien pregunta no puede ver, o lo que ya no existe, no sale.

No decide el precio, no emite facturas ni habla con la AEAT, y no guarda el país del negocio.

## Referencia adoptada

- [Ley 37/1992 del IVA](https://www.boe.es/buscar/act.php?id=BOE-A-1992-28740): tipos general,
  reducido y superreducido (arts. 90 y 91), exenciones (art. 20) y recargo de equivalencia. Los tipos
  de fábrica salen de aquí; su contraste con la asesoría es de cada negocio.
- Las listas de la AEAT (régimen `ClaveRegimen`, exención `OperacionExenta`, causas E1…E6) viajan como
  códigos opacos: Impuestos los guarda y los devuelve, no los interpreta.
- Odoo y Square: el impuesto se asigna al producto **por categoría**, no por un porcentaje suelto;
  varios impuestos sobre la misma línea; precio con el impuesto incluido o añadido.
- Cambiar un tipo = poner fecha de fin al vigente y crear el nuevo, nunca editar la regla (Oracle
  E-Business Tax, Dynamics 365 y SAP). Ninguno deja dos tipos vigentes el mismo día para lo mismo.

## Antes de empezar

- **Un negocio nace con Impuestos activa** (también una demo), sin contar para el tope de apps del plan, y con
  su catálogo de fábrica: **11 categorías**, **18 alias** y **los tipos de España** (TAX-F16). Con eso un negocio
  español puede vender sin tocar nada (hub#997).
- En un negocio de antes que aún no la tiene, activar Inventario, Servicios, Ventas, Facturación, Menús y combos
  o Suplementos activa Impuestos con ellas. Una vez activa, Impuestos no se desactiva: ni sola («Impuestos es
  obligatoria para los negocios de España: no se puede desactivar.») ni al desactivar la app con la que llegó
  (BASE-F25, hub#997).
- **Es obligatoria en todos los países**: sin ella no se cobra nada, y **Apps** la marca «Obligatoria en España» (o
  en el país del negocio). Mientras está desactivada (solo en un negocio de antes que nunca la activó), «Termina de
  configurar tu negocio» del Inicio pide a quien administra el negocio «Activa Impuestos» («Importante»), con
  «Configurar» que lleva a **Apps**; en cuanto la activa, ese paso se va y llega «Tus impuestos» (BASE-F01,
  hub#997).
- **País y territorio fiscal del negocio**: el país es el que se eligió al dar de alta el negocio en
  erplora.com, y no se cambia aquí (un negocio sin país, como una demo, está en España); el territorio
  fiscal —todo el país, o Canarias, Ceuta o Melilla en España— se elige en **Impuestos → Ajustes**
  (TAX-F11). Ventas, Facturación, las pantallas y el asistente calculan con los dos mientras no se pregunte
  por otro país.
- Las reglas de fábrica son solo de España. Un negocio de otro país también las tiene, pero nunca se le
  aplican: hasta que crea las suyas en Reglas (TAX-F04, TAX-F12), el TPV y las facturas no cobran nada de lo
  que vende, y el aviso «Tus impuestos» y el paso del Inicio (TAX-F17) le dicen que su país no trae tipos de
  fábrica.
- **«Hoy» es el día del negocio**, en su zona horaria (la de «Ajustes»): el día en que cambia un tipo
  (TAX-F07) empieza a su medianoche, también en Canarias (TAX-F11), y no a la de Madrid.

Configuración inicial, paso a paso:

1. Abre **Impuestos → Categorías** y revisa que están las que vendes; crea las que falten (TAX-F02).
2. Abre **Impuestos → Reglas** y comprueba que cada categoría tiene su tipo para tu país (TAX-F03).
   Crea las que falten (TAX-F04); si el negocio es de Canarias, Ceuta o Melilla, sigue TAX-F11.
3. Si el negocio es de Canarias, Ceuta o Melilla, elige su territorio en **Impuestos → Ajustes**
   (TAX-F11).
4. Haz una venta de prueba y comprueba el desglose del tique.

## Pantallas

Impuestos se abre desde el menú **Impuestos** y tiene cuatro pestañas en la barra de abajo:
**Categorías**, **Reglas**, **Alias** y **Ajustes**. Mientras ningún tipo del país del negocio esté vigente, las tres primeras llevan arriba el
aviso «Tus impuestos» para quien puede gestionarlos, el mismo paso que trae el Inicio en «Termina de configurar tu
negocio» (TAX-F17). Todas siguen el permiso de quien mira: con solo consulta
sale el aviso «Puedes consultar las reglas fiscales pero no modificarlas.», desaparece el botón **+** y,
en Categorías y Reglas, las acciones de fila. La app exige el permiso en cada acción aunque la pantalla enseñe el
botón.

### Categorías
Aquí están las categorías fiscales a las que apuntan tus productos, tus servicios y tus menús: su clave, que no cambia
nunca, su nombre y el tipo que se cobra hoy en tu país («21,00 %», «Exenta»…). Las de origen «Sistema» vienen de
fábrica; las «Propia» las creas tú con **+**, y en su fila corriges su nombre con «Editar» o la retiras con
«Desactivar». De entrada salen las activas, y el filtro Estado enseña las desactivadas; al recargar o abrir el enlace
sigue el estado elegido. Busca por clave o por nombre, o filtra por columna. Mientras tu país no tenga ningún tipo
vigente, arriba sale el aviso «Tus impuestos» para quien puede gestionarlos.

#### Detalle
Tabla con Nombre, Clave, Descripción, Origen («Sistema» o «Propia»), Activa y el tipo vigente en el
país del negocio («21,00 %», «Exenta»…); si no cabe, lo último en salir son el tipo vigente y si está activa, y lo que
sale espera al abrir la fila. Buscador «Buscar clave o nombre…» (clave, nombre y descripción,
guardados o traducidos), filtros por columna (Clave, Nombre, Descripción y Origen) y orden por cualquier
columna; 50 por página, ordenadas por clave de entrada. Filtro Estado («Activas», «Desactivadas», «Todas»; de
entrada, «Activas»), fuera del embudo. Las de fábrica salen con su nombre en el idioma
de la persona; las propias, con el texto que se tecleó. Botón **+** que abre el panel de alta (Clave,
Nombre, Descripción, «Añadir»). Acciones de fila, solo en una propia: «Editar», que abre «Editar categoría fiscal» (la
Clave se ve pero no se cambia; Nombre, Descripción y «Guardar»), y «Desactivar»; en una
desactivada, «Editar» y «Reactivar». Al desactivarla o reactivarla, un aviso dice en qué quedó («Libros:
Desactivada», «Libros: Activa»), también donde Activa no cabe. Una de fábrica no tiene acciones.

### Reglas
Aquí está el tipo de cada categoría en cada país o región y desde qué día se aplica, con su calificación: sujeta,
exenta, no sujeta o con inversión del sujeto pasivo. Un recargo de equivalencia sale justo debajo de su regla. Con **+**
creas una regla. Una regla no se edita: para cambiar un tipo, en su fila pulsa «Poner fecha de fin» y crea la nueva
desde el día siguiente; «Desactivar» la deja de aplicar. De entrada salen las activas, y el filtro Estado enseña las
desactivadas; al recargar o abrir el enlace sigue el estado elegido.

#### Detalle
Tabla con Categoría (su nombre), País, Región, %, Tipo, Calificación (con la causa de exención si la hay), Vigente
desde, Vigente hasta y Activa. Un componente (el recargo) sale justo debajo de su regla raíz, como
«↳ categoría · etiqueta». Si no cabe, lo último en salir son el % y la calificación, y lo que sale espera al abrir la
fila. Buscador «Buscar categoría o país…» y filtros de País, Región, Categoría, Tipo,
Calificación, Régimen, % (desde–hasta) y Estado («Activas», «Desactivadas», «Todas»; de entrada,
«Activas»); orden por cualquier columna. Botón **+** con el
panel de alta (País, Región, Categoría, %, Tipo, Calificación, Causa de exención —solo si es exenta—,
Régimen, Vigente desde, Vigente hasta, «Regla raíz (componente de)», «Etiqueta componente» y
«Añadir»). Acciones de fila: «Poner fecha de fin» y «Desactivar»; en una desactivada, «Reactivar».

### Alias
Aquí están los textos de fuera, como «comida», «beer» o «IVA 10», que el importador de productos entiende como una
categoría fiscal. Los «De fábrica» vienen con la app; los «Aprendido» se guardan cuando, al importar, dices qué
categoría es un texto, o los añades tú con **+**.

#### Detalle
Tabla con Alias, Categoría, Origen («De fábrica» o «Aprendido») y Activo; si no cabe, el origen es lo primero que
espera al abrir la fila. Buscador «Buscar alias o
categoría…», filtros de Alias, Categoría y Origen y orden por cualquier columna. Botón **+** con el
panel de alta (Alias, Categoría, Origen —«Aprendido» de entrada—, «Añadir»).

### Ajustes
Aquí eliges el territorio fiscal del negocio: todo el país, con IVA, o, en España, Canarias (IGIC), Ceuta (IPSI) o
Melilla (IPSI). El país es el de tu cuenta de ERPlora y no se cambia aquí. En Canarias, Ceuta y Melilla solo se cobra
con las reglas de su territorio, nunca con el IVA nacional. Quien solo consulta impuestos ve el territorio sin poder
cambiarlo.

#### Detalle
«Territorio fiscal del negocio»: el «País» del negocio, solo de lectura («Es el país de tu cuenta de
ERPlora.»), y el desplegable «Territorio fiscal» con «Todo el país (IVA)», «Canarias (IGIC)», «Ceuta
(IPSI)» y «Melilla (IPSI)», con su explicación debajo, y «Guardar» («Territorio fiscal guardado.»). Los
territorios son solo de España: en un negocio de otro país el desplegable solo trae «Todo el país (IVA)» y
la explicación dice «Portugal no tiene territorios con impuestos propios: cada categoría se cobra con la regla
de todo el país, que se crea en Reglas.», con el nombre de su país. Quien solo consulta impuestos ve el territorio sin poder cambiarlo («Puedes ver el territorio fiscal,
pero no cambiarlo.»). Es la pantalla de TAX-F11.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» mientras llega el primer resultado; en Ajustes, «Cargando los ajustes de impuestos…». |
| Vacío | «Sin categorías fiscales.», «Sin reglas fiscales.» o «Sin alias de categorías.» (o «Sin resultados» con búsqueda o filtro), con **+** si puede crear. |
| Error | El aviso de la tabla con «Reintentar»; un rechazo del alta sale dentro del panel, junto a su campo. En Ajustes, «No se pudieron cargar los ajustes de impuestos.» con «Reintentar» (sin enseñar ningún territorio como el del negocio), y un rechazo al guardar, «No se pudo guardar el territorio fiscal.» con el motivo bajo «Territorio fiscal». |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| Sin tipos vigentes | Para quien puede gestionar, el aviso «Tus impuestos» con «Configurar» (TAX-F17). |
| App inactiva (`app_inactive`) | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Cambios sin guardar en Android

En «Nueva categoría fiscal», «Editar categoría fiscal», «Nuevo alias de categoría», «Nueva regla fiscal» y «Fecha de
fin de la regla», el
botón atrás del móvil pregunta «¿Descartar los cambios?» cuando hay algo escrito o elegido sin guardar: «Seguir
editando» conserva lo tecleado y «Descartar cambios» cierra la ventana sin guardarlo. Con la ventana como se abrió,
atrás la cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| TAX-F01 | Ver las categorías fiscales | hecho |
| TAX-F02 | Crear una categoría fiscal propia | hecho |
| TAX-F03 | Ver y filtrar las reglas | hecho |
| TAX-F04 | Fijar el tipo de una categoría en un país o región | hecho |
| TAX-F05 | Declarar una operación exenta, no sujeta o con inversión del sujeto pasivo | hecho |
| TAX-F06 | Añadir un recargo de equivalencia a un tipo | hecho |
| TAX-F07 | Cambiar un tipo a partir de una fecha | hecho |
| TAX-F08 | Desactivar y reactivar una regla | hecho |
| TAX-F11 | Montar un negocio de Canarias, Ceuta o Melilla | hecho |
| TAX-F12 | Crear varias reglas de golpe | hecho |
| TAX-F13 | Ver los alias de categoría | hecho |
| TAX-F14 | Enseñar un alias de categoría a mano | hecho |
| TAX-F15 | Decir al importador de Inventario qué categoría es un texto | hecho |
| TAX-F16 | Sembrar el catálogo de fábrica al activar | hecho |
| TAX-F17 | Avisar de que faltan tipos para el país del negocio | hecho |
| TAX-F18 | Calcular el impuesto de un importe | hecho |
| TAX-F19 | Entregar las reglas y las categorías a Ventas, Facturación, Inventario y Servicios | hecho |
| TAX-F20 | Corregir una categoría fiscal propia | hecho |
| TAX-F21 | Desactivar y reactivar una categoría fiscal propia | hecho |

### TAX-F01 Ver las categorías fiscales
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Categorías
Pasos:
1. Abre **Impuestos**, en la pestaña **Categorías**.
2. Busca por clave o nombre, o filtra por Origen («Sistema» o «Propia»); con Estado «Desactivadas» (o «Todas») salen
   las propias que se retiraron. El estado elegido va en la dirección, como la búsqueda y los filtros: al recargar,
   volver atrás o abrir el enlace, la lista sale igual.
3. Lee la Clave: es lo que guardan los productos y los servicios y no cambia nunca; el Nombre es solo
   una etiqueta. La columna del tipo dice qué se cobra hoy en el país del negocio.
Entra: nada; lee las categorías y las reglas vigentes hoy.
Sale: nada (solo lectura). El nombre de una categoría de fábrica sale en el idioma de quien mira; una
propia, con su texto. La búsqueda encuentra lo que se ve: «comida» encuentra «Restauración — comida».
Si falla: el aviso de la tabla con «Reintentar». Sin permiso de consulta, «No tienes permiso».
Implicados: COMBO-F02, INVENTORY-F01, INVENTORY-F02, INVENTORY-F05, INVENTORY-F06, MODIFIER-F04, SALE-F01,
SALE-F35, SERVICE-F01

### TAX-F02 Crear una categoría fiscal propia
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Categorías
Pasos:
1. En Categorías pulsa **+**.
2. Escribe la Clave (minúsculas; empieza por letra; letras, dígitos, puntos y guiones bajos; hasta 80;
   por ejemplo «product.books») y el Nombre; la Descripción es opcional.
3. Pulsa «Añadir». El panel se cierra y la categoría sale en la tabla como «Propia».
Entra: clave, nombre y descripción que escribe la persona.
Sale: la categoría, única por clave en el negocio; Impuestos avisa de que hay una categoría nueva
(`tax.category.created`). No trae ninguna regla: hasta que se cree una (TAX-F04), una venta de esa
categoría se rechaza. Inventario también la crea cuando alguien elige «Crear» al importar un fichero
(TAX-F15).
Si falla: una clave con otra forma («Usa solo minúsculas sin tilde, números, puntos (.) y guiones bajos (_), empezando
por una letra (por ejemplo, comida.llevar).») o un nombre vacío salen debajo de su campo; una clave que ya existe,
«Ya hay una categoría fiscal con esa clave.» debajo de la Clave. El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo. No se guarda nada.
Implicados: INVENTORY-F09

### TAX-F03 Ver y filtrar las reglas
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Reglas
Pasos:
1. Abre **Impuestos**, en la pestaña **Reglas**: salen las activas, ordenadas por Categoría. Esa columna ordena por el
   nombre que enseña, en el idioma de quien mira, también el de una categoría propia.
2. Busca por categoría o país, o filtra por País, Región, Categoría, Tipo o Calificación.
3. Elige Estado «Desactivadas» (o «Todas») para ver las desactivadas; su fila ofrece «Reactivar». El estado
   elegido va en la dirección, como la búsqueda y los filtros: al recargar, volver atrás o abrir el enlace, la lista
   sale igual.
4. Reconoce un componente (recargo) porque sale justo debajo de su regla raíz.
Entra: nada; lee las reglas del negocio.
Sale: nada (solo lectura).
Si falla: el aviso de la tabla con «Reintentar».
Implicados: ninguno

### TAX-F04 Fijar el tipo de una categoría en un país o región
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Reglas
Pasos:
1. En Reglas pulsa **+**.
2. Escribe el País y elígelo de la lista que sale debajo (lista cerrada ISO 3166-1) y, solo si el tipo
   cambia dentro del país, la Región (por ejemplo ES-CN, que tiene que ser de ese país); vacía vale para
   todo el país.
3. Escribe parte del nombre de la Categoría, elígela de la lista y escribe el %, entre 0 y 100 (hasta
   dos decimales, con coma o con punto: «5,2» es el 5,2 %).
4. Elige el Tipo («IVA» de entrada; «IGIC (Canarias)», «IPSI (Ceuta/Melilla)»…) y, si quieres, Vigente
   desde y Vigente hasta (vacío = desde siempre / para siempre). Por el asistente o la API, una regla sin
   Tipo lleva el de su territorio: IGIC en ES-CN, IPSI en ES-CE y ES-ML, IVA en el resto.
5. Pulsa «Añadir»; el panel se cierra y la regla sale en la tabla.
Entra: país, región, categoría, %, tipo y fechas que elige la persona.
Sale: la regla activa; Impuestos avisa (`tax.rule.created`). Desde ese momento Ventas y Facturación la
usan para las ventas nuevas: gana la regla de la región del negocio y, si no hay, la del país entero,
salvo en Canarias, Ceuta y Melilla, donde solo vale la de su territorio (el IVA nacional no se aplica
allí); una regla de otra región nunca se usa. Las ventas ya hechas no cambian (TAX-F07).
Si falla: dos reglas activas de la misma categoría, país y región no pueden estar vigentes el mismo
día: el rechazo sale en «Vigente desde» con «Se solapa con otra regla activa de este país, región y
categoría…» (se resuelve poniendo fecha de fin a la otra regla o desactivándola). Un país que no existe, una región de otro país, un %
fuera de 0–100, un «Vigente hasta» anterior a «Vigente desde» o una categoría que no existe salen
debajo de su campo. Una regla del mismo país, región y categoría que empieza el mismo día que otra ya
guardada, aunque esté desactivada: «Ya hay una regla de este país, región y categoría desde ese día,
quizá desactivada: reactívala o empieza esta otro día.», en «Vigente desde». El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo;
el de una regla que se solapa o que ya existe, también al cambiar el país, la región o la categoría. No se guarda nada.
Implicados: INVOICE-F01, SALE-F01

### TAX-F05 Declarar una operación exenta, no sujeta o con inversión del sujeto pasivo
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Reglas
Pasos:
1. En Reglas pulsa **+** y rellena el país, la categoría y el tipo como en cualquier regla.
2. En Calificación elige «Exenta», «No sujeta», «No sujeta (reglas de localización)» o «Inversión del
   sujeto pasivo». El % se pone en 0 y se bloquea, con la nota «Esta operación no lleva impuesto, así
   que su tipo es 0 %.».
3. Si es «Exenta», escribe la Causa de exención (hasta 10 caracteres, por ejemplo E1); el Régimen es
   opcional (vacío = el general, 01).
4. Pulsa «Añadir».
Entra: calificación, causa de exención y régimen (códigos de la AEAT, opacos para esta app).
Sale: la regla con su calificación (`tax.rule.created`). La causa se guarda en mayúsculas y solo en una
regla exenta. Facturación toma la calificación de la regla vigente al emitir y VeriFactu la traduce
al registro de la AEAT.
Si falla: una calificación que no cobra impuesto con un % mayor que 0 sale debajo del % («Esta
operación no lleva impuesto: su tipo tiene que ser 0 %.») y no se guarda nada.
Implicados: INVOICE-F01

### TAX-F06 Añadir un recargo de equivalencia a un tipo
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Reglas
Pasos:
1. Crea antes la regla principal de la categoría: es la raíz.
2. En Reglas pulsa **+**, elige el mismo País, Región y Categoría y escribe el % del recargo (por
   ejemplo 5,2).
3. Elige el Tipo «Recargo»; en «Regla raíz (componente de)» elige la raíz y escribe la «Etiqueta
   componente» (por ejemplo «Recargo de equivalencia»).
4. Pulsa «Añadir».
Entra: el recargo, la raíz de la que cuelga y su etiqueta.
Sale: la regla componente (`tax.rule.created`). Las ventas de esa categoría llevan el tipo combinado
(21 + 5,2 = 26,2) con el desglose por componente; la calificación y la familia de impuesto siguen
siendo las de la raíz.
Si falla: «No se ha podido crear el componente: tiene que colgar de una regla raíz con el mismo país,
región y categoría, y una raíz que no cobra impuesto no admite componentes con tipo.», debajo de la
regla raíz. Si ninguna raíz lo admite, «Regla raíz» sale apagada y lo dice debajo antes de pulsar «Añadir»: «No hay
ninguna regla raíz de la que colgar un componente: tiene que ser del mismo país, región y categoría, y una raíz que
no cobra impuesto no admite componentes con tipo.»; sin país o categoría, «Elige antes el país y la categoría: las
reglas raíz son suyas.». Un componente de un componente no existe: solo hay un nivel.
Implicados: INVOICE-F01, SALE-F01

### TAX-F07 Cambiar un tipo a partir de una fecha
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Reglas
Pasos:
1. En la fila de la regla vigente pulsa «Poner fecha de fin».
2. Elige el último día que se aplica (el día antes de que empiece el tipo nuevo) y pulsa «Guardar
   fecha de fin».
3. Crea la regla nueva con **+** y «Vigente desde» el día siguiente.
4. La tabla enseña las dos con sus fechas; desde el día del cambio las ventas nuevas usan la nueva.
Entra: la fecha de fin (incluida) y los datos de la regla nueva.
Sale: la regla con su fecha de fin (`tax.rule.ended`). Una venta ya hecha conserva su tipo: la línea de
venta guarda su copia. Una factura ya emitida no cambia. Una regla no se edita: no existe esa acción.
Si falla: un fin anterior al inicio de la regla: «Esa regla no puede terminar antes del día en que
empieza.»; un fin que invade otra regla activa del mismo hueco, el aviso de solape. Dos tramos
seguidos (uno acaba el 31/12, el otro empieza el 1/1) no se solapan. Un fin en el pasado deja un hueco
sin tipo: las ventas de esa categoría se rechazan hasta crear la siguiente.
Implicados: INVOICE-F01, SALE-F01

### TAX-F08 Desactivar y reactivar una regla
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Reglas
Pasos:
1. En la fila pulsa «Desactivar» y confirma en «Desactivar regla fiscal» con «Desactivar regla» («La
   regla dejará de aplicarse a operaciones nuevas. Los documentos fiscales ya emitidos no se
   modifican.»).
2. La regla desaparece de la tabla; para verla, elige Estado «Desactivadas».
3. Para recuperarla, en esa vista pulsa «Reactivar» (sin confirmación).
4. Un aviso dice en qué quedó, también con Estado «Todas» en una tableta o un móvil, donde Activa no cabe:
   «Restaurante — comida: Desactivada» o «Restaurante — comida: Activa».
Entra: la regla elegida.
Sale: la regla inactiva o activa (`tax.rule.deactivated` / `tax.rule.activated`). Su %, su país, su
categoría, sus fechas y sus componentes no cambian. Desactivar una raíz deja de aplicar también sus
componentes; si era la única raíz de la categoría, las ventas de esa categoría se rechazan. No existe
borrar una regla.
Si falla: una regla que ya no existe: «Esta regla ya no existe.»; desactivar una ya desactivada o
reactivar una ya activa: «Esa regla ya está desactivada.» / «Esa regla ya está activa.»; reactivar
una que ahora se solapa con otra activa, el aviso de solape.
Implicados: SALE-F01

### TAX-F11 Montar un negocio de Canarias, Ceuta o Melilla
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Ajustes, Reglas
Pasos:
1. En **Impuestos**, en la pestaña **Ajustes**, elige el «Territorio fiscal» del negocio: «Canarias (IGIC)», «Ceuta
   (IPSI)» o «Melilla (IPSI)», y pulsa «Guardar»: sale «Territorio fiscal guardado.». El «País» es el
   de la cuenta de ERPlora del negocio.
2. En Reglas crea una regla por cada categoría que vendes: País «España», la Región (ES-CN Canarias,
   ES-CE Ceuta o ES-ML Melilla), el % del territorio y el Tipo «IGIC (Canarias)» o «IPSI
   (Ceuta/Melilla)».
3. Crea una regla del territorio por cada categoría que vendas: en Canarias, Ceuta y Melilla el IVA
   nacional no se aplica nunca, así que una categoría sin regla de su territorio no se puede cobrar hasta
   que la tenga. Las reglas del IVA no hace falta borrarlas: vuelven a usarse con «Todo el país (IVA)».
4. Haz una venta de prueba: el tique y su desglose dicen el impuesto del territorio («IGIC 7 %»), en pantalla
   y en el papel de la impresora de tiques, y la factura lo declara igual.
5. Salir de **Impuestos → Ajustes** con un territorio elegido sin guardar pregunta antes «¿Descartar los cambios?»:
   «Seguir editando» lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, salen como están
   guardados.
Entra: el territorio fiscal del negocio y un tipo regional por categoría que fija la persona (no se
siembra ninguno a propósito).
Sale: el territorio guardado, que desde ese momento usan todas las ventas, las facturas, el cálculo de
TAX-F18 y el tipo que enseñan Categorías y las secciones de Ventas: solo cuenta la regla del territorio
(la nacional, de IVA, nunca) y la familia del impuesto (IGIC, IPSI) es la de la regla. Una línea sin categoría ni regla —un
tipo escrito a mano en una factura, o una venta cuya regla ya no existe— se declara con el impuesto de su
territorio: IGIC en Canarias, IPSI en Ceuta y Melilla, IVA en el resto (la de una venta, el territorio con
que se cobró). Evento `tax.settings.updated`, que vuelve a calcular la caja abierta.
Si falla: un territorio que no tiene impuestos propios en el país del negocio se rechaza bajo
«Territorio fiscal» («Esta región no tiene impuestos propios en el país de tu negocio: elige uno de sus
territorios fiscales, o ninguno.», que se quita, con el aviso de arriba, en cuanto se elige otro); una categoría sin regla de su territorio no se cobra nunca al IVA
nacional, igual que una categoría sin ninguna regla: el TPV no deja cobrarla («… no se puede cobrar:
ninguna regla fiscal se aplica aquí a su categoría fiscal …»), la factura la rechaza debajo de su línea
(«Ninguna regla fiscal se aplica ese día a la categoría fiscal …») y Categorías y las secciones de Ventas no le
enseñan tipo; se arregla creando su regla (paso 2). Con «Todo el
país (IVA)», las reglas regionales no se usan nunca. Quien solo consulta impuestos ve el
territorio, pero no lo cambia.
Implicados: INVOICE-F01, INVOICE-F03, SALE-F01

### TAX-F12 Crear varias reglas de golpe
Estado: hecho
Actor: propietario, administrador, responsable (por el asistente o por la API con su sesión; una llave de API no llega)
Pantalla: ninguna (API)
Pasos:
1. Se envían hasta 100 reglas raíz de una vez (por ejemplo, «los tipos de IVA de España 2026»).
2. Cada regla pasa las mismas comprobaciones que una sola (TAX-F04, TAX-F05), también el solape con las
   demás del mismo envío.
3. Si todas valen, se guardan todas; si alguna falla, no se guarda ninguna y la respuesta dice qué
   regla falló y por qué.
4. Pedidas al asistente, su tarjeta dice cada regla como la nombra la lista de Reglas (categoría, país y región, %) y
   después lo que cambia su sentido, con los títulos de Reglas: el tipo de impuesto, la calificación, la causa de
   exención y el régimen (los códigos de la AEAT, tal cual) y sus fechas («Restauración — comida · España (ES-CN) ·
   0 % · IGIC (Canarias) · Exenta · Causa de exención: E1 · Régimen: 02 · Vigente desde: 1 ene 2026»); nunca cuántas
   reglas lleva.
Entra: la lista de reglas.
Sale: las reglas creadas; un `tax.rule.created` por cada una.
Si falla: cada rechazo lleva la posición de la regla (`rules.3.rate_pct`…). Los componentes no van por
lote: se crean de uno en uno (TAX-F06), porque necesitan su raíz ya guardada.
Implicados: ninguno

### TAX-F13 Ver los alias de categoría
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Alias
Pasos:
1. Abre **Impuestos**, en la pestaña **Alias**.
2. Busca por alias o categoría, o filtra por Categoría u Origen. Ordenar por Categoría sigue el nombre que enseña
   la columna, en el idioma de quien mira.
Entra: nada; lee los alias del negocio.
Sale: nada (solo lectura).
Si falla: el aviso de la tabla con «Reintentar».
Implicados: ninguno

### TAX-F14 Enseñar un alias de categoría a mano
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Alias
Pasos:
1. En Alias pulsa **+**.
2. Escribe el Alias (el texto que llega de fuera, por ejemplo «comida»), escribe parte del nombre de
   la Categoría y elígela de la lista, y elige el Origen («Aprendido» de entrada).
3. Pulsa «Añadir».
Entra: el texto externo, la categoría y el origen que elige la persona.
Sale: el alias, guardado en minúsculas y sin espacios de sobra, único en el negocio
(`tax.alias.created`). La próxima importación de Inventario lo entiende, se escriba como se escriba.
Si falla: un alias que ya existe: «Ese alias ya existe.» debajo del Alias; una categoría que no existe,
debajo de la Categoría. El motivo de un campo se quita en cuanto se corrige ese campo, aunque otro diga lo mismo. No se guarda nada.
Implicados: INVENTORY-F09

### TAX-F15 Decir al importador de Inventario qué categoría es un texto
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Quien importa un fichero de productos con una columna de IVA o de categoría no hace nada en
   Impuestos.
2. Inventario pregunta por cada texto. Impuestos lo pasa a minúsculas y sin espacios de sobra y lo
   contrasta, por este orden, con las claves de las categorías, con sus nombres (también los
   traducidos al español y al inglés) y con los alias.
3. Lo que no casa lo pregunta Inventario a la persona; su respuesta se guarda como alias aprendido o
   como categoría nueva (TAX-F02, TAX-F14).
Entra: el texto, de Inventario.
Sale: la clave de la categoría y por qué casó (clave, nombre o alias), o nada.
Si falla: un texto que no casa devuelve «nada», nunca una categoría parecida.
Implicados: INVENTORY-F09, INVENTORY-F10

### TAX-F16 Sembrar el catálogo de fábrica al activar
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. El negocio nace con Impuestos activa y el catálogo ya está (hub#997); en un negocio de antes, llega la
   primera vez que activa Impuestos. No se hace nada a mano.
2. Se comprueba en Categorías y Reglas.
Entra: nada.
Sale: 11 categorías de sistema (`restaurant.food`, `restaurant.drink`, `restaurant.alcohol`,
`restaurant.delivery`, `retail.alcohol`, `service.generic`, `service.health`, `service.education`,
`product.generic`, `product.reduced`, `product.super_reduced`), 18 alias de fábrica y 11 reglas de
España, para todo el país y desde el 01/09/2012: 21 % (`product.generic`, `service.generic`,
`retail.alcohol`), 10 % (`restaurant.food`, `restaurant.drink`, `restaurant.alcohol`,
`restaurant.delivery`, `product.reduced`), 4 % (`product.super_reduced`) y exentas con causa E1 al
0 % (`service.health`, `service.education`). Las bebidas alcohólicas servidas para consumir en el local
son hostelería, al 10 % (art. 91.Uno.2.2º de la Ley 37/1992): `restaurant.alcohol`; las que se venden
para llevar o a domicilio, al 21 %: `retail.alcohol` (alias `takeaway_beer` y `takeaway_wine`). No hay
reglas de IGIC, IPSI, recargo ni de ningún otro país: un tipo inventado se declararía.
Si falla: nunca pisa una fila que ya existe ni duplica nada.
Implicados: ONLINE_ORDER-F15

### TAX-F17 Avisar de que faltan tipos para el país del negocio
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Inicio, Categorías, Reglas, Alias
Pasos:
1. En el **Inicio**, mientras ninguna regla raíz activa del país del negocio esté vigente hoy, «Termina de
   configurar tu negocio» trae «Tus impuestos» («Configura los tipos de IVA del país en el que vendes para que cada venta y cada
   factura lleve el impuesto correcto.»), «Importante», a quien puede gestionar impuestos. «Configurar» lleva a la
   pestaña **Reglas** de Impuestos.
2. Abre **Impuestos**: mientras tanto, arriba de Categorías, Reglas y Alias sale el mismo aviso «Tus
   impuestos», solo para quien puede gestionar impuestos. En un país del que Impuestos no trae reglas de
   fábrica (todos menos España) dice, en su lugar, «Portugal no trae sus tipos de impuesto de fábrica: crea en
   Reglas el tipo de cada categoría que vendes para que cada venta y cada factura lleve el impuesto correcto.», con el
   nombre de su país.
3. Pulsa «Configurar»: lleva a la pestaña Reglas, donde se crea la que falta con **+**. En
   Reglas el aviso no lleva botón.
4. En cuanto una regla raíz activa del país del negocio está vigente hoy, el aviso desaparece solo y el paso
   del Inicio queda «Hecho» sin recargar.
Entra: las reglas del país del negocio, el que se eligió al darlo de alta en erplora.com (España, sin país).
Las de otro país no cuentan: un negocio de Portugal también tiene las de España de fábrica y no le sirven.
Sale: cuántas reglas aplican hoy y si los impuestos están configurados. No bloquea vender por sí mismo. Si
la última regla vigente termina (TAX-F07) o se desactiva (TAX-F08), el paso del Inicio vuelve a pendiente
solo, y al reactivarla (TAX-F08) o crear otra (TAX-F04, TAX-F12) vuelve a «Hecho». Cambiar el territorio
fiscal (TAX-F11) no lo mueve.
Si falla: basta una sola regla del país del negocio, de cualquier categoría, para darlo por hecho. Cuenta
las de cualquier territorio del país: un negocio de Canarias sin ninguna regla de IGIC no ve el aviso,
aunque el TPV le explica el motivo al cobrar y la ayuda de Ajustes lo dice. Una regla exenta o
de IGIC también cuenta: un negocio que solo vende servicios exentos está bien configurado.
Implicados: BASE-F01

### TAX-F18 Calcular el impuesto de un importe
Estado: hecho
Actor: empleado, responsable, administrador, propietario (por el asistente o por la API con su sesión; una llave de API no llega)
Pantalla: ninguna (API)
Pasos:
1. Se indica el importe (en céntimos), la categoría y, si hace falta, el país, la región, la fecha y si
   el importe ya lleva el impuesto.
2. Se obtiene la base, la cuota, el total, el tipo combinado, la calificación, la regla aplicada y el
   desglose por componente.
Entra: importe en céntimos, categoría, país (de entrada, el del negocio con su territorio fiscal,
TAX-F11: el que se eligió al darlo de alta en erplora.com, España sin país), región y fecha (de entrada, hoy en la zona horaria del negocio). Si se dice un país, se
calcula en ese país y en la región que se diga, sin el territorio del negocio.
Sale: solo la respuesta; no guarda nada ni avisa. Sin el impuesto incluido, la cuota de cada componente
es base × tipo redondeada al céntimo, la mitad hacia arriba. Con el impuesto incluido, la base es el
importe ÷ (1 + tipo combinado) redondeada y la cuota es lo que resta, así que lo cobrado no se mueve un
céntimo (el último componente absorbe el ajuste). Es el mismo cálculo con el que Ventas cierra el tique
y Facturación cuadra la cuota.
Si falla: sin regla aplicable, «Ninguna regla fiscal se aplica a esta categoría en este país.», también
en un país sin reglas propias: nunca se cobra con las de España; nunca se cobra un 0 % supuesto, salvo que quien pregunta lo pida expresamente (y entonces, con el impuesto
de su territorio: IGIC en Canarias, IPSI en Ceuta y Melilla). Sin importe o sin categoría,
debajo de su campo. Si las reglas no se pueden leer, el cálculo se detiene sin adivinar.
Implicados: INVOICE-F01, INVOICE-F03, SALE-F01, SALE-F09

### TAX-F19 Entregar las reglas y las categorías a Ventas, Facturación, Inventario y Servicios
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Quien cobra un tique, emite una factura o guarda un producto no abre Impuestos.
2. Ventas y Facturación resuelven el tipo de cada línea con el mismo cálculo de TAX-F18, dentro de su
   propia operación: si las reglas no se pueden leer, la operación se rechaza antes de escribir nada.
3. Inventario, Servicios, Ventas (sus secciones del precio libre), Menús y combos y Suplementos listan las
   categorías para elegirlas, por el nombre en el idioma de quien mira y con su tipo vigente.
Entra: lo que ya está guardado en Reglas y Categorías.
Sale: lo que la línea de venta congela: categoría, tipo combinado, país, región y regla. Una línea con
categoría y sin regla del país del negocio se rechaza (en un negocio de otro país, las reglas de España no
se aplican nunca), nunca cae al 0 %: el TPV dice «… no se puede cobrar: ninguna regla
fiscal se aplica aquí a su categoría fiscal …» y la factura, «Ninguna regla fiscal se aplica ese día a la
categoría fiscal …» (TAX-F11). Qué hacer con una línea sin categoría es cosa de Ventas.
Si falla: el cajero no cobra con un tipo supuesto.
Implicados: COMBO-F09, INVENTORY-F01, INVENTORY-F02, INVOICE-F01, INVOICE-F03, MODIFIER-F07, SALE-F01,
SALE-F07, SERVICE-F01

### TAX-F20 Corregir una categoría fiscal propia
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Categorías
Pasos:
1. En la fila de una categoría «Propia» pulsa «Editar»: se abre «Editar categoría fiscal».
2. La Clave se ve pero no se cambia; corrige el Nombre o la Descripción.
3. Pulsa «Guardar». La ventana se cierra y la fila sale con el texto nuevo.
Entra: la categoría y su nombre o su descripción nuevos.
Sale: la misma categoría, con la misma clave, con el texto nuevo (`tax.category.renamed`); las Reglas y los Alias la
nombran con él. Guardar el mismo texto no cambia nada. Lo ya vendido y lo ya enviado a VeriFactu no cambia: cada línea
guarda la clave, el tipo y la regla con que se cobró.
Si falla: un nombre vacío sale debajo de su campo; una categoría de fábrica no se cambia («Una categoría fiscal de
fábrica no se puede cambiar.»); una que ya no existe, «Esa categoría fiscal no existe.». No se guarda nada.
Implicados: ninguno

### TAX-F21 Desactivar y reactivar una categoría fiscal propia
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Categorías
Pasos:
1. En la fila de una categoría «Propia» pulsa «Desactivar» y confirma en «Desactivar categoría fiscal» con
   «Desactivar categoría» («Dejará de ofrecerse al elegir la categoría fiscal de un producto, un servicio o un menú, y lo
   que aún la tenga no se podrá vender hasta que le elijas otra o la reactives. Los presupuestos y los
   pedidos que ya la lleven no se podrán facturar hasta que la reactives. Lo ya vendido no cambia.»).
2. La categoría desaparece de la tabla; para verla, elige Estado «Desactivadas».
3. Para recuperarla, en esa vista pulsa «Reactivar» (sin confirmación).
Entra: la categoría elegida.
Sale: la categoría inactiva o activa (`tax.category.deactivated` / `tax.category.activated`); su clave, su nombre y sus
reglas no cambian. Una desactivada deja de salir al elegir la categoría fiscal de un producto, un servicio, una sección
del precio libre, un menú o una opción, y lo que todavía la tiene no se vende hasta que se le elija otra o se reactive:
Productos y Servicios lo marcan «Sin configurar», el TPV no añade ese producto, ese servicio, una línea de esa sección
ni esa opción, ni un menú que se cobra a ese tipo en el local (para llevar, un menú se cobra siempre por plato), y un
pedido de venta no lleva ese producto. Un presupuesto o un pedido pendiente que ya la llevaba se queda como está, pero no
se factura hasta reactivarla: el motivo dice qué partida es y qué categoría hay que reactivar (INVOICE-F35,
SALES_ORDER-F06), y en un presupuesto sin aceptar también vale volver a escribir el tipo de la partida (INVOICE-F36).
Reactivarla lo deja vender otra vez con sus reglas. Las dos cosas llegan al momento a un TPV ya abierto, sin recargar.
Lo ya vendido y lo ya enviado a VeriFactu no cambia.
Si falla: una de fábrica no se desactiva («Una categoría fiscal de fábrica no se puede cambiar.»); desactivar una ya
desactivada o reactivar una ya activa: «Esa categoría fiscal ya está desactivada.» / «Esa categoría fiscal ya está
activa.»; reactivar sale en un aviso.
Implicados: COMBO-F02, INVENTORY-F02, INVOICE-F03, INVOICE-F35, INVOICE-F36, MODIFIER-F04, MODIFIER-F07, SALE-F01, SALE-F07, SALE-F09, SALE-F35,
SALES_ORDER-F02, SALES_ORDER-F06, SERVICE-F01

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de la propia
persona) y la API, con las mismas reglas y los mismos permisos. Una llave de API del negocio llega a menos:
ver las categorías, las reglas y los alias, leer un texto como
categoría, y poner fecha de fin a una regla o reactivarla. Pensado para la voz: una
categoría se nombra por su clave, por su nombre (en español o en inglés) o por un alias («Restauración
— comida», «comida», `restaurant.food`), y una regla por su id o por su país, región y categoría
(«la del IVA de la comida en España»: al desactivarla o ponerle fecha de fin, la vigente hoy; al
reactivarla, la última desactivada).

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Las categorías (las activas o, al pedirlo, las desactivadas), con búsqueda, filtro de origen, páginas (hasta 100) y su tipo vigente hoy en un país y región | ver | F01, F19, F21 | `tax.category.list` |
| Una categoría por su clave, su nombre o un alias, con su nombre traducido y con la etiqueta que dice su tipo de hoy en el país y la región del negocio («Producto — general · 21 %»; sin una regla en vigor, solo el nombre): la que lee la tarjeta del asistente (BASE-F97) | ver | F02, F19 | `tax.category.get` |
| Las reglas, con búsqueda, filtros (país, región, categoría, tipo, calificación, estado) y páginas | ver | F03 | `tax.rule.list` |
| Cuántas reglas raíz aplican hoy en el país del negocio y si los impuestos están configurados (el aviso y el paso «Tus impuestos» del Inicio) | ver | F17 | `tax.rule.status` |
| Las reglas raíz de las que puede colgar un componente en un país, región y categoría: las mismas que acepta el alta (también una raíz que empieza en el futuro; una sin impuesto, solo para un componente al 0 %) | ver | F06 | `tax.rule.parent_candidates` |
| Los países en los que el negocio tiene reglas (todas, activas o desactivadas), para el filtro País | ver | F03, F11 | `tax.rule.countries` |
| Una regla por su id, activa o desactivada, con su nombre (categoría · país · tipo): lo que lee la tarjeta del asistente para nombrarla (BASE-F97); no es herramienta del asistente ni tiene ruta en la API | ver | F06, F07, F08 | `tax.rule.get` |
| Los alias, con búsqueda, filtros (categoría, origen) y páginas | ver | F13, F15 | `tax.alias.list` |
| La categoría que corresponde a un texto de fuera, y por qué casó | ver | F15 | `tax.alias.resolve` |
| El impuesto de un importe: base, cuota, total, tipo, calificación y desglose | ver | F18, F19 | `tax.rate.calculate` |
| El país y el territorio fiscal del negocio, el impuesto de ese territorio (`tax_kind`: IVA, IGIC o IPSI) y los territorios que puede elegir | ver | F11 | `tax.settings.get` |

Categorías, reglas, alias, el estado de configuración, las raíces de un componente, los países y los ajustes se pueden seguir en vivo.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Crea una categoría fiscal propia | gestionar | F02, F15 | `tax.category.create` |
| Corrige el nombre o la descripción de una categoría propia | gestionar | F20 | `tax.category.rename` |
| Desactiva una categoría propia | gestionar | F21 | `tax.category.deactivate` |
| Reactiva una categoría propia | gestionar | F21 | `tax.category.activate` |
| Crea una regla (raíz o componente) | gestionar | F04, F05, F06, F11 | `tax.rule.create` |
| Crea hasta 100 reglas raíz, todas o ninguna | gestionar | F12 | `tax.rule.bulk_create` |
| Pone la fecha de fin de una regla | gestionar | F07 | `tax.rule.end` |
| Desactiva una regla | gestionar | F08 | `tax.rule.deactivate` |
| Reactiva una regla | gestionar | F08 | `tax.rule.activate` |
| Crea un alias aprendido | gestionar | F14, F15 | `tax.alias.create` |
| Guarda el territorio fiscal del negocio (o todo el país) | gestionar | F11 | `tax.settings.update` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Categoría nueva | Crear una categoría | Cuál (`id`, `key`) | `tax.category.created` |
| Categoría corregida | Corregir su nombre o su descripción | Cuál (`id`, `key`) | `tax.category.renamed` |
| Categoría desactivada | Desactivarla | Cuál (`id`, `key`) | `tax.category.deactivated` |
| Categoría reactivada | Reactivarla | Cuál (`id`, `key`) | `tax.category.activated` |
| Regla nueva | Crear una regla (también por lote, una por regla) | Cuál, su país, región, categoría y % | `tax.rule.created` |
| Regla con fecha de fin | Poner la fecha de fin | Cuál y su fecha de fin | `tax.rule.ended` |
| Regla desactivada | Desactivar | Cuál | `tax.rule.deactivated` |
| Regla reactivada | Reactivar | Cuál | `tax.rule.activated` |
| Alias nuevo | Crear un alias | Cuál, su texto y su categoría | `tax.alias.created` |
| Territorio fiscal cambiado | Guardar otro territorio | El país y el territorio (vacío = todo el país) | `tax.settings.updated` |

Qué refresca cada aviso: las categorías, con los cuatro de categorías, con los cuatro de reglas y con
«territorio fiscal cambiado» (el tipo vigente sale en la tabla); las reglas, con los cuatro de reglas, el del
territorio y «categoría corregida» (nombran su categoría); el estado de configuración, con los cuatro de reglas y el
del territorio; los ajustes, con «territorio fiscal cambiado»; los alias, con «alias nuevo» y «categoría corregida». En Ventas, la caja abierta y el tipo de las secciones se
recalculan con los cuatro de reglas y con el del territorio; en Facturación, el tipo general con que arranca
una línea de la factura manual, también.

### A qué reacciona y lo que necesita de otras apps
Impuestos no reacciona a avisos de otras apps ni depende de ninguna. De la plataforma solo necesita cómo es cada
formulario:

| De | Para qué | Flujos | Servicio |
|---|---|---|---|
| Plataforma | Los campos de cada alta y corrección (su orden, su nombre en el idioma de la persona, cuáles son obligatorios, sus límites y sus opciones), tal como los define el servidor | F02, F04, F07, F14, F20 | `base.operation.form` |

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| Inventario | Elegir la categoría fiscal de un producto o de una categoría, con su tipo; reconocer la columna fiscal de un CSV y, al importar, aprender un texto o crear la categoría que falta | `tax.category.list`, `tax.alias.resolve`, `tax.alias.create`, `tax.category.create` |
| Servicios | Elegir la categoría fiscal de un servicio y la de por defecto, con su tipo | `tax.category.list` |
| Ventas | El tipo y la calificación de cada línea al cobrar, con el cálculo de TAX-F18, y el tipo de cada sección, en el país y el territorio fiscal del negocio; elegir la categoría de una sección; el nombre del impuesto del territorio («IVA», «IGIC», «IPSI») | `tax.rate.calculate` (su función, dentro de su operación), `tax.category.list`, `tax.settings.get` |
| Facturación | El tipo y la calificación de cada línea con categoría; el impuesto de una línea sin regla, el de su territorio; el nombre del impuesto del territorio | `tax.rate.calculate` (su función, dentro de su operación), `tax.settings.get` |
| Menús y combos, Suplementos | Elegir la categoría fiscal propia de un menú o de una opción, con su tipo | `tax.category.list` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver categorías, reglas, alias y el territorio fiscal, y calcular | sí | sí | sí | sí | `tax.view` |
| Crear categorías, reglas y alias; corregir, desactivar y reactivar categorías propias; poner fecha de fin, desactivar y reactivar reglas; cambiar el territorio fiscal | sí | sí | sí | no | `tax.manage` |

Los papeles llegan del SaaS con prefijo (`hub_owner`, `hub_admin`, `hub_manager`, `hub_employee`).
La gestoría (`hub_accountant`) solo tiene «Ver categorías, reglas, alias y el territorio fiscal, y calcular», como
el empleado: lee los impuestos en cada venta y en cada factura, y no cambia nada.

## Para quien lo mantiene

- **Orden de las listas** (`base.ordering.list_order`): categorías, reglas y alias
  van por la columna elegida, después por su clave natural y al final por `id`, todo en la dirección de la lista y con
  los vacíos al final en las dos: la descendente es la ascendente leída al revés, empates incluidos. Lo fija
  `test_ties_read_backwards_in_a_descending_list`, por lista. La única excepción, a propósito: en Reglas un componente
  sale justo debajo de su raíz en las dos direcciones (TAX-F03), y lo fija
  `test_a_component_stays_right_under_its_root_in_a_descending_list`.
- Anatomía de servidor completa: `apps.py`, `models.py` (`TaxCategory`, `TaxRule`, `TaxAlias`, `TaxSettings`),
  `migrations/` (`0002` siembra el catálogo de fábrica, con reverso; `0005` añade `retail.alcohol` sin tocar lo
  que el hub ya tenga; `0006` crea `TaxSettings`), `schemas/`, `queries/`, `services/`, `events.py`,
  `live.py`, `api.py`, `admin.py`, `locale/` y un `tests/test_<fichero>.py` por fichero, y las páginas
  (`frontend/`: Categorías, Reglas, Alias y Ajustes, con sus diálogos) con su Vitest y su e2e por flujo en
  tres tamaños (`tests/e2e/tax-flows.spec.ts`, más `tax-categories`, `tax-rules`, `tax-employee`,
  `tax-region-sale` y `tax-region-no-national-fallback`). País y Categoría de las altas son el `Combo` de
  `@erplora/ui`: la categoría se busca en el servidor (`tax.category.list` por
  nombre), nunca se carga entera.
- **Contrato con quien enlaza una categoría**: `TaxCategory` tiene clave UUIDv7 y `key` única (la
  `tax_category_key` enlazable). Ponen su FK aquí, todas `PROTECT`, Inventario (producto y categoría),
  Servicios (servicio y ajustes), Ventas (sección), Menús y combos (menú) y Suplementos (opción). Ninguna
  operación borra una categoría. `tax.category.deactivate` desactiva una propia (una de fábrica, nunca) y, como
  desactivarla en el admin del Hub, no es un borrado: toma la fila con `FOR NO KEY UPDATE`, que no espera a la lectura
  retenida de otra app (`FOR KEY SHARE`), y deja sin vender lo que la nombra hasta que se elija otra o se reactive.
  La regla es una sola, `queries.categories.chargeable(categoría)` (y `not_chargeable()`, el mismo filtro para una
  lista): la leen Inventario y Servicios («Sin configurar»), Ventas para la sección de una línea a precio libre,
  Suplementos para una opción con categoría propia (409 `modifier.tax_category_missing`), Menús y combos para el
  menú y sus platos, y Pedidos de venta, por la marca del producto de Inventario. Corregir una propia (`tax.category.rename`) no
  toca su clave. Lo vigilan `tests/test_services_categories.py` y, con Ventas, Facturación y VeriFactu de verdad,
  `apps/sale/tests/test_integration_invoice.py` y `apps/sale/tests/test_integration_tax.py`.
- **La lectura retenida de una categoría** (`queries.categories.held_categories(keys)`, hub#62): `FOR KEY SHARE` en
  orden de clave, el mismo patrón que `held()` de Inventario. La usa Servicios al guardar un servicio, el
  alta en bloque o sus ajustes, para que un borrado a la vez espere a la escritura o la rechace como una
  clave que no existe (422 `service.tax_category_unknown`), nunca con un 500 en el COMMIT.
- **La resolución, una sola vez** (`queries.resolution.resolve_tax` y `queries.calculation.calculate_tax`): raíces activas y
  vigentes en la fecha, del país y la categoría; la región exacta gana a la del país entero y nunca se
  usa otra región; una región con impuesto propio (`own_tax_kind`: ES-CN, ES-CE, ES-ML) solo toma sus
  reglas, nunca las del país entero (`pick_root`, también en `current_rates`): sin la suya, `tax.no_rate`; dentro de un nivel, la de «Vigente desde» más reciente y, a igualdad, el `id` menor.
  Sus componentes (hijos activos y vigentes, por `id`) se suman sobre la misma base. La calificación y
  la familia del impuesto son siempre las de la raíz. Ventas y Facturación (que requieren Impuestos)
  llaman a esas funciones dentro de su propia operación.
- **Dinero**: céntimos enteros; `Decimal` exacto y redondeo a mitad hacia arriba (`ROUND_HALF_UP`).
  Los % se guardan con dos decimales. Con el impuesto incluido, el céntimo de ajuste va al último
  componente con tipo mayor que 0: uno al 0 % nunca lleva cuota.
- **País y región en cualquier caso**: `resolve_tax` y `calculate_tax` los pasan a mayúsculas, porque
  Ventas y Facturación los llaman sin pasar por los esquemas.
- **La jurisdicción del negocio, una sola fuente** (TAX-F11, pm#629 VF-17): `queries.jurisdiction.business_jurisdiction()`
  da `(país, región)`: el país es el que erplora.com registró para el negocio activo
  (`base.operations.current_business_country`: el de `base.business.get` del hub del contexto, `use_hub`, por
  `base.business.country_or_market`, la misma regla que Clientes y VeriFactu; España sin país; hub#996) y la
  región es la fila única `TaxSettings` (`tax_settings_single_row`; vacía = todo el país), solo si es uno de
  los `TAX_REGIONS` de ese país (una guardada de otro país no cuenta). Las reglas de fábrica de España
  (`FACTORY_COUNTRIES`) siguen en la BD de un negocio de otro país y no se le aplican nunca. `resolve_tax`, `calculate_tax`,
  `tax.rate.calculate` y `tax.category.list` la usan cuando no se nombra país; nombrar un país pide ese
  país solo, con la región que se diga. Una región de otro país que el que toca es 422 en `region_code`,
  nunca el tipo nacional en silencio. `tax.settings.update` solo admite los territorios con impuestos
  propios del país (`TAX_REGIONS`: ES-CN, ES-CE, ES-ML), 422 `tax.region_not_available`; su evento va en
  `RULE_EVENTS`, así que la caja y las listas vivas se recalculan. Ventas (el tipo de las secciones y
  `tax_closer`) y Facturación (`resolve_tax` de una línea con categoría) no pasan región suelta: leen esta
  fuente, y su país, con `business_country()`. Con él leen las dos el límite del tique de cada país
  (`TICKET_LIMIT`, en la moneda en que la ley escribe sus límites, `LIMITS_CURRENCY`), que aplican Ventas al
  cobrar y Facturación en la factura a mano, y por eso vive aquí; `queries.categories.tax_category_name` da el
  nombre con que las dos dicen la categoría de una línea que se rechaza por no tener regla.
- **El impuesto de un territorio** (`REGION_TAX_KINDS`; `queries.jurisdiction.tax_kind_of(país, región)` y
  `business_tax_kind()`): `igic` en ES-CN, `ipsi` en ES-CE y ES-ML, `vat` en el resto (una región de otro
  país, también). Lo llevan lo que no tiene regla de la que sacarlo: la línea de factura con tipo tecleado
  (el territorio del negocio hoy), la línea de venta sin su regla (`_charged_kind` de Facturación: el
  territorio que la línea congeló al cobrarse), el 0 % pedido expresamente (`fallback_zero`) y el alta de
  una regla sin `tax_type`. VeriFactu lo declara como `Impuesto` 03, 02 o 01.
- **El impuesto del territorio lo publica solo Impuestos**: `tax.settings.get`
  (y la respuesta de `tax.settings.update`) lo devuelve en `tax_kind`, vivo sobre `tax.settings.updated`.
  Ninguna otra app lo republica con una operación propia. En la SPA, `useTaxKind()` y `useTaxName()` de `frontend/composables/useTaxName.ts` lo leen
  con una sola suscripción por pestaña y dan la familia y su nombre corto («IVA», «IGIC», «IPSI»,
  `tax.common.taxName.*`); `taxNameKey(familia)` nombra cualquier otra (la que declararon las ventas de un
  periodo). En el servidor, `schemas.jurisdiction.TAX_KIND_NAMES` da el mismo nombre corto a un mensaje («Falta configurar
  su IGIC.», el 409 `sale.tax_category_missing` de Ventas). Todo rol que vende o factura tiene `tax.view`.
- **Solape**: crear, reactivar, poner fecha de fin y el lote bloquean la fila de la categoría
  (`select_for_update`) antes de comprobar; dos escrituras a la vez sobre la misma categoría se ponen
  en cola y la segunda ve la primera (tests con dos sesiones reales para crear, reactivar, poner fecha
  de fin y el lote). Las fechas son inclusivas; vacías = abiertas.
- **Clave natural de la raíz** (`tax_rule_root_natural_key`): una raíz por país, región, categoría y primer día, también las desactivadas; un primer día
  vacío es «desde siempre», así que dos vacías son la misma. Las operaciones la comprueban antes y
  responden 409 `tax.rule_exists`; si la gemela está activa, el rechazo es el del solape.
- **Reactivar por país, región y categoría** trae la desactivada más recientemente (`updated_at`).
- **Comprobaciones también en la base de datos**: % entre 0 y 100, 0 % en las clases que no cobran
  impuesto y rango de fechas hacia delante (`CheckConstraint`).
- Los nombres de las categorías de fábrica se traducen en el código (`SYSTEM_CATEGORY_LABELS`, con su
  `es` en `locale/`), no en la base de datos: en la fila queda el nombre en inglés.
- **Administrador de Django con CRUD completo** (PLAN §17), solo en `hubs.erplora.com` y
  para el staff de la plataforma. Lo que guarda de categorías, reglas y alias no pasa por las operaciones:
  no deja aviso ni comprueba el solape ni la coherencia de un componente; la base de datos sigue rechazando
  el % fuera de 0–100, el % en una clase sin impuesto, el rango al revés y la raíz gemela. Los ajustes del
  negocio sí (hub#42): el territorio es un desplegable con los del país del negocio más «Todo el país», se
  guarda por `tax.settings.update` (su actor y su evento en el outbox) y no se añade una segunda fila ni se
  borra la que hay (borrarla movería el negocio a todo el país en silencio).
- **Listas y API**: las listas aceptan los filtros, la búsqueda y el orden (`sort`, `dir`) de sus tablas;
  las filas llevan también Activa. Categorías acepta además `status` (`active` de entrada, lo que ven los selectores
  de las otras apps; `inactive`; `all`); ninguna operación archiva un alias, así que en Alias es siempre «Sí». Una
  categoría propia desactivada se nombra también por su nombre (`own_category_by_name`) para reactivarla por voz. El
  volcado de una copia (`blueprint.py`) lleva las activas, y una carga deja como está una categoría cuya clave ya
  existe, también desactivada. El alta
  de alias acepta Origen y la de categoría, `is_system` (solo por la API). `expose_api`: `tax.category.list`/`get`, `tax.rule.list`, `tax.alias.list`/`resolve`, `tax.rule.end` y
  `tax.rule.activate`.
- **Asistente**: cada operación declara `ai` (descripción; en las escrituras, `risk`: `high` en las de
  reglas, que deciden lo que se cobra y se declara, y en el lote) y cada campo de `schemas/` su
  `description` (el JSON Schema de la herramienta). La tarjeta de confirmación nombra cada dato por el
  `verbose_name` del modelo; el que ningún modelo nombra (`tax_category_key`) lleva un `title` en inglés con
  `gettext_noop` y su español en el catálogo de Impuestos, la palabra de las pantallas («Categoría»). Lo
  vigila `tests/test_integration_assistant.py`, que recorre todas las escrituras `tax.*` del registro.
  Cada herramienta dice además sus `asks`, las frases en `en` y `es` con que una persona la pide
  (`live.E020`: Impuestos está en `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1094; `tests/test_services_declarations.py` y
  `tests/test_queries_declarations.py` exigen la clave). Sin ellas, desactivar, reactivar o poner fecha de fin a una
  regla desde el chat (TAX-F07 y TAX-F08) queda fuera de las herramientas que ofrece un turno y el
  asistente manda a la pantalla o busca una automatización. `tests/test_assistant_asks.py` mide con las
  frases reales de la QA de la capa 2 (`tests/e2e/qa/probes/owner-es-tax-2026-11-08.json` y la del
  empleado), nunca con los propios `asks`: cada una trae su herramienta entre las 15 que ofrece el turno, y lo que el
  empleado no puede hacer (las escrituras, `tax.manage`) ni se le ofrece. Además, una frase propia por
  herramienta (`OWN_WORDS`, ni ask ni sonda) que solo llega entre las diez primeras por sus `asks`: cambiar
  las de cualquier herramienta lo ve un test. live lee «activar» y «desactivar» como las acciones `activate` y
  `deactivate`, y «regla» como `rule`: aunque «de product.qa»
  nombre Productos, en esas frases de la QA reactivar y desactivar la regla salen antes que encender o apagar
  una app (`base.app.enable`/`disable`), y lo vigila
  `test_the_reported_request_offers_its_tool_before_the_switch_of_an_app`.
  Sin sinónimos propios
  (`assistant_synonyms`): «desactiva» ya lo lee el grupo de Personal (hub#1103), y una palabra suelta
  para «termina» o «activa» arrastraría las tareas terminadas o las reglas «activas» de una lista.
  Como una regla no se edita (TAX-F04 y TAX-F07), `tax.rule.create` dice además que pone y cambia
  (`does`: `set` y `update`): «ponle el IVA a la comida para llevar» o «sube el IVA de los libros al 10 %»
  la ofrecen, y la búsqueda de herramientas la encuentra por «poner el IVA de una categoría»
  (`tests/test_assistant_rate_rule.py`). Con una palabra propia para «regla» en «el IVA de…» subiría la regla de
  descuento de Tarifas, que también es una regla.
- **Tarjeta de confirmación del asistente** (BASE-F97, hub#678): nombra la regla que una escritura señala por su id
  con la marca `refers` de `schemas/references.py` (`A_RULE`), leída como quien pregunta con `tax.rule.get`, lectura interna
  (`ai=INTERNAL`, sin API ni consulta viva): solo nombra la regla en la tarjeta; el modelo encuentra las reglas en
  su lista. Su `label` dice la categoría (su nombre en el idioma de quien pregunta), la etiqueta de un componente, el
  país por su nombre (y la región por su código, como la columna Región) y el tipo como lo escribe ese idioma
  («Cervezas artesanas · España (ES-CN) · 7 %»). La llevan el `id` de `RuleRefIn` (activar, desactivar y poner fin),
  titulado «Regla» como la lista (`T_RULE`, con su español en el catálogo de la app), y el `parent_id` de `RuleIn`
  (el alta de un componente), que ya sale «Regla raíz» por el `verbose_name` de `TaxRule.parent`. Una regla
  desactivada se sigue nombrando (para reactivarla). Sin persona detrás, sin `tax.view`, con un id de otro negocio o
  de una regla que no existe, queda fuera, nunca su id (`tests/test_assistant_card_records.py`).
- **La categoría fiscal en la tarjeta**: toda escritura de cualquier app que toma una la marca con `A_TAX_CATEGORY`
  (`schemas/references.py`), leída con `tax.category.get` por su clave, su nombre o un alias. Su `label` es el nombre en
  el idioma de quien lee y el tipo de hoy en la jurisdicción del negocio (`current_rates`, como las Secciones de
  Ventas), escrito con `base.business.percent_text`, el mismo con el que se escribe el de una regla; solo esa lectura lo
  calcula. Las escrituras de reglas usan `A_RULE_CATEGORY`, que dice el nombre solo: el tipo del país del negocio junto
  al de una regla de otro país se leería como el nuevo (`tests/test_assistant_card_category.py`).
- **Países en la tarjeta**: `country_code` es una lista cerrada (los 249 códigos ISO 3166-1) que ningún campo del
  modelo etiqueta; `choices.py` la declara (`TaxConfig.choices`) con el nombre de cada país en el idioma de quien
  lee (CLDR por `base.business.country_name`, el mismo que enseña el selector de País de la pantalla con
  `Intl.DisplayNames`), en las escrituras de reglas y en cada línea del lote (`tests/test_choices.py`). El
  trinquete de `base/tests/test_assistant_card_values_references.py` (`UNNAMED_REFERENCES`, `UNLABELLED_LISTS`) impide que
  entre un dato sin marca o una lista sin etiquetas.
- **País y región** salen de `pycountry` (ISO 3166-1 y 3166-2), no de una lista copiada.
- **Decisión de mercado: «Tus impuestos» (TAX-F17) en las pantallas de Impuestos**: el mercado avisa de
  los tipos que faltan en una lista de primeros pasos del inicio (Square, Odoo, Lightspeed, Business
  Central) y en la propia pantalla de impuestos (WooCommerce, Shopify, Toast). El aviso va en Categorías,
  Reglas y Alias y lee `tax.rule.status` sin país; el paso «Tus impuestos» de la lista «Termina de
  configurar tu negocio» del Inicio (una lista de `base`) lee la misma consulta y dice las mismas
  palabras.
- **El paso del Inicio**: `TaxConfig.setup` declara el `setup`: clave `tax.rules`, sobre `tax.rule.status` sin
  país, hecho con `configured` (el mismo campo que lee el aviso), orden 20,
  `required` (nivel «Importante»), permiso `tax.manage`, ruta `/tax/rules` y `refresh_on`
  `events.RULE_IN_FORCE_EVENTS` (regla creada, una o varias; terminada; desactivada; reactivada). El cambio de
  territorio (`tax.settings.updated`) no entra: el paso cuenta las reglas del país del negocio, de cualquier
  región. `tax.rule.status` sin país cuenta las del país del negocio (con uno, las de ese) y devuelve
  `factory_rules` (`FACTORY_COUNTRIES`, solo España), con el que `SetupNotice.vue` dice que el país no trae
  tipos de fábrica (`tax.setup.ownRules`); el paso del Inicio no cambia de texto. Una regla con
  fecha de inicio futura que empieza a regir no emite evento: el Inicio la ve al volver a abrirse, como el aviso.
  El título y la descripción son los del aviso, con su español en `locale/`. Sin paneles ni campana. Pruebas: `tests/test_apps.py` y `tests/test_integration_home.py` (con `base` real y dos hubs).
- **Decisión de mercado: el territorio fiscal del negocio (TAX-F11)**: vive en Impuestos, en la pestaña
  **Ajustes**, como el «país fiscal» de Odoo en los ajustes de Contabilidad y el régimen IGIC de Holded o Sage
  en los de impuestos; Square, Shopify y Toast lo sacan de la dirección del local. El país no se edita aquí:
  es el de la cuenta del SaaS, que lo bloquea cuando el negocio está listo, y llega al Hub con su registro,
  de donde lo lee Impuestos. Ventas y Facturación leen los dos de la
  misma fuente (pm#629, VF-17).

## Lo que queda fuera

- **Que «Tus impuestos» mire el territorio del negocio**: cuenta solo las reglas del país del
  negocio, pero de cualquier territorio; un negocio de Canarias, Ceuta o Melilla con solo las reglas de fábrica
  (IVA) no ve el aviso, aunque el TPV no le deja cobrar esas categorías y le dice por qué. Es comportamiento
  nuevo, todavía sin hacer.
- **«Hoy» en la zona del negocio**: `business_today()` lee el reloj del negocio (`base.business.business_zone`). La
  vista previa de Ventas y `invoice.invoice.line_defaults` toman de él el tipo, que tiene que ser el del día del
  registro, y ese tipo llega al `TipoImpositivo` y a la `Huella` de VeriFactu: por eso va en el mismo reloj que la
  fecha de la factura y el día de una venta, y lo congela `tests/test_guardrails_fiscal_clock.py`.
- **Tipos de fábrica de IGIC, IPSI, recargo de equivalencia o de otros países**: no se siembran, a propósito
  (un tipo inventado se declararía); los crea el negocio (TAX-F04, TAX-F06, TAX-F11).
- **`formatPercent`/`formatDate` en `@erplora/ui`**: siguen en
  [`UI-REQUESTS.md`](UI-REQUESTS.md), sin llegar a `ui`.

## Lo que NO hace, a propósito

- No fija el precio ni decide si va con el impuesto incluido: eso es de Ventas.
- No cierra el tique ni agrupa por tipo para la factura o el registro de la AEAT: eso es de Ventas y
  Facturación.
- No guarda el país del negocio: es el de su cuenta de ERPlora. Sí guarda su territorio fiscal (TAX-F11).
- No edita una regla (se cambia con fecha de fin y una regla nueva) ni borra reglas, categorías o
  alias; no renombra ni archiva un alias ni una categoría de fábrica (una propia, sí: TAX-F20 y TAX-F21).
- No hace depender el recargo de equivalencia del cliente: se suma a toda venta de la categoría.
- No traduce los códigos de exención ni de régimen ni habla con la AEAT.
- No siembra tipos de IGIC, IPSI, recargo de equivalencia ni de otros países.
