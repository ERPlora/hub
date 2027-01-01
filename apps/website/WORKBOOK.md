# Workbook — Página web (app)
Prefijo: WEBSITE
Alcance MVP: transversal (peluquería y restaurante: la página del negocio en su propia dirección)
Estado de la app: completa (2026-10-23)
Lo que no entra todavía: ver «Lo que queda fuera» y «Lo que NO hace, a propósito».

> Manual de usuario y especificación de la app `website` (PLAN §29). Cada flujo está `hecho`
> con sus tests de servidor, de pantalla y de punta a punta en verde; dónde están, en «Para quien lo mantiene».

## Para qué sirve y para quién

Página web le da a tu negocio una página sencilla en su propia dirección de ERPlora (tu-negocio.erplora.com). Eliges
uno de cuatro diseños y sus colores, rellenas las secciones que quieras (portada, sobre nosotros, catálogo, galería,
reseñas de Google, contacto y ubicación) y la publicas. Tus clientes la ven al abrir esa dirección y tu equipo entra
desde su botón **Entrar**.

### En detalle

Página web le da a cada negocio una página sencilla en su propia dirección de ERPlora (tu-negocio.erplora.com). El
propietario elige uno de cuatro diseños, rellena sus secciones (nombre y logotipo, título y foto de portada, unas
palabras sobre el negocio, su catálogo, una galería de fotos, sus reseñas de Google, cómo contactar, dónde está) y sus
colores, esconde lo que no usa y publica. Quien abre esa dirección sin haber entrado ve la página; el equipo entra
desde su botón **Entrar**, que todas las plantillas llevan y no se puede quitar. Mientras la página no está publicada
(o se ha desconectado), la dirección sigue llevando al acceso del equipo, como siempre.

Está pensada como las páginas de Square Online, Wix o Squarespace, pero reducida a lo que un salón o un restaurante
necesita: secciones fijas, sin arrastrar bloques, sin HTML ni código del usuario. Cambiar de diseño no pierde nada:
el contenido y el diseño se guardan por separado.

## Referencia adoptada

- **Square Online, Wix y Squarespace**: plantillas intercambiables que no pierden el contenido, secciones que se
  muestran u ocultan, vista previa real al lado del editor en un ordenador y en su propia pestaña en un móvil,
  borrador frente a lo publicado, y **Publicar** y **Desconectar** («Unpublish») con confirmación. De aquí también las
  paletas con nombre, con su versión clara y oscura, y el fondo automático que sigue al dispositivo.
- **Square Online y Shopify**: el catálogo de la web sale de los productos y servicios del propio TPV, por categorías
  y con su precio, sin escribirlos dos veces; ninguna categoría elegida = todas.
- **Fresha y Booksy** (salones): la página del negocio con la galería de sus trabajos, el horario con **hoy**
  resaltado, WhatsApp como botón principal y cómo llegar.
- **Fresha, Booksy, Square Online y las webs de restaurante de Toast**: **Reservar** en el menú de arriba y como primer
  botón de la portada, hacia la página de reservas del propio negocio, solo mientras acepta reservas por internet.
- **Perfil de Empresa de Google**: la valoración, el número de reseñas, **Escribir una reseña** y las reseñas tal y
  como las da Google, con su autor y su fecha, como piden sus normas de atribución
  (https://developers.google.com/maps/documentation/places/web-service/policies).
- **El QR de Square y el de Toast**: un PNG para imprimir y un SVG para ampliar sin perder calidad, y el enlace para
  copiar.

## Antes de empezar

- La app está en la categoría **Organización** y no necesita ninguna otra. Si el negocio tiene **Inventario** o
  **Servicios** activos, la sección Catálogo puede mostrar sus productos a la venta o sus servicios ofrecidos.
- Solo el **propietario** y el **administrador** cambian, publican o desconectan la página; el **responsable** la ve
  y comparte su dirección y su QR; el **empleado** no la ve.
- Para las **reseñas de Google**, el negocio necesita su ficha en Google Maps (su Perfil de Empresa de Google): se
  pega el enlace de esa ficha y ERPlora lee de Google su valoración y sus reseñas.

## Pantallas

### Página web
Aquí preparas y publicas la página web del negocio. Arriba ves si está en línea y en qué dirección, con **Guardar**,
**Publicar**, **Desconectar**, **Compartir y QR** y, con el catálogo a la vista, **QR del catálogo**. Debajo, el editor (diseño, colores, fondo y cada sección) y la
vista previa tal y como la verán tus clientes; cuando la pantalla no deja sitio para los dos (en una tableta, en un
móvil o con el asistente abierto al lado), la pestaña **Editar / Vista previa** cambia entre los dos. Lo que cambias se guarda en un borrador, y tus clientes no lo ven hasta que pulsas **Publicar**.

#### Detalle
Arriba, el estado: «Tu página web aún no está en línea. Publícala para que tus clientes puedan verla.» (nunca
publicada), «Tu página web está fuera de línea. Publícala para volver a ponerla en línea.» (desconectada) o «Tu página
web está en línea en …» (con la dirección), y «Tienes cambios que aún no están publicados.» cuando el borrador ha
cambiado desde la última publicación. Al lado, **Guardar**, **Publicar**, **Desconectar** (solo en línea),
**Compartir y QR** (el icono del QR) y, si el borrador muestra el catálogo, **QR del catálogo**, y si todo está guardado o
no.

Debajo, el editor y la vista previa. En un ordenador, uno al lado del otro; cuando la pantalla no deja sitio para los
dos (en una tableta, en un móvil o con el asistente abierto al lado), una pestaña **Editar / Vista previa** cambia
entre los dos.

- **Diseño**: cuatro tarjetas con un dibujo de cada plantilla en los colores de la paleta: **Clásica** (centrada y
  cálida: la foto de portada a todo el ancho bajo un velo, título con serifa sobre una raya del color secundario y
  cada sección centrada), **Moderna** (cabecera partida: título, lema y botones al lado de la foto enmarcada, letra sin
  serifa gruesa y apretada, rejilla marcada), **Minimalista** (una sola columna estrecha con mucho aire, letra de
  lectura con serifa, títulos ligeros, líneas finas entre secciones y la foto ancha debajo del título) y **Llamativa**
  (barra oscura, cabecera a todo el ancho en el color principal, con la foto teñida de ese color, mayúsculas enormes y
  botones fuertes). Las cuatro sirven para un restaurante, una peluquería, una tienda o un servicio.
- **Colores**: ocho paletas en tarjetas con sus colores sobre el fondo claro y el oscuro, la elegida resaltada:
  **Océano**, **Bosque**, **Terracota**, **Pizarra**, **Rosa**, **Arena**, **Medianoche** y **Oliva**; hasta tres por
  fila, y dos cuando así no cabe el nombre entero (un móvil de 375 px): el nombre nunca se parte a mitad de palabra. Debajo, dos
  campos de color (**Color principal** y **Color secundario**) con los de la paleta elegida: cambiarlos hace tuya la
  paleta, y entonces aparece **Restablecer colores**, que vuelve a los de la paleta. Elegir otra paleta muestra los
  suyos (los cambios de la anterior se descartan). Cada paleta trae su versión clara y oscura y se lee bien en las dos
  (WCAG AA: textos, enlaces y botones); con colores cambiados, el fondo, las franjas y el texto salen de los dos
  colores y un color que no se leería se ajusta lo justo.
- **Fondo de la página**: **Claro**, **Oscuro** o **Automático** (por defecto): automático sigue el dispositivo de
  cada visitante, oscuro si está en modo oscuro y claro si no; lo dice una nota debajo.
- **Secciones**, en este orden, cada una plegable (las ocultas dicen «Oculta» bajo su nombre):
  - **Barra superior** (siempre en la página): nombre del negocio (hasta 80; vacío = el de **Ajustes › Negocio**, y lo
    dice debajo del campo) y logotipo; **Entrar** siempre.
  - **Cabecera** (siempre): título (hasta 80; vacío = el nombre del negocio), lema (hasta 160) y foto de portada.
  - **Sobre nosotros**: interruptor **Mostrar**, encabezado (vacío = «Sobre nosotros»), texto (hasta 4000, con
    **negrita**, listas y enlaces en Markdown; nada de HTML; cada línea escrita se lee en su línea, una lista puede ir
    justo debajo de una frase y una línea en blanco separa párrafos) y una foto.
  - **Catálogo**: **Mostrar**, encabezado (vacío = «Nuestros productos» o «Nuestros servicios»), **Qué mostrar**
    (Nada, Productos o Servicios; solo los de las apps activas en el negocio), las **Categorías** (ninguna elegida =
    todas) y **Mostrar precios**.
  - **Galería**: **Mostrar**, encabezado (vacío = «Galería») y hasta 12 fotos, en el orden en que se verán: cada una
    con **Cambiar imagen** y **Quitar** y las flechas **Subir** y **Bajar**; **Añadir una foto** pone otra al final
    mientras haya sitio, y un contador dice cuántas lleva («3 de 12 fotos»).
  - **Reseñas de Google**: **Mostrar**, encabezado (vacío = «Lo que dicen nuestros clientes») y **Enlace de Google
    Maps o Place ID**: el enlace de la ficha del negocio en Google Maps (el de la barra de direcciones o el de su botón
    **Compartir**) o su Place ID (empieza por ChIJ). Debajo, una nota dice cómo están (WEBSITE-F12).
  - **Contacto**: **Mostrar**, encabezado, teléfono, WhatsApp (sin prefijo, del país del negocio), correo, Instagram,
    Facebook, TikTok y X (enlaces seguros, que empiezan por https) y, si se activa **Mostrar el horario**, el horario de la semana: cada día
    abierto o cerrado y hasta tres franjas (una hora de cierre anterior a la de apertura pasa de medianoche).
  - **Ubicación**: **Mostrar**, encabezado, hasta cuatro líneas de dirección y un enlace al mapa (seguro, se abre
    aparte).
  - **Pie de página** (siempre): una línea de texto (por ejemplo, la razón social) y **Entrar**. Debajo va la firma
    «© <año> ERPlora», enlazada a erplora.com: es la misma en todas las webs y no se edita.
- Las imágenes (jpeg, png o webp, hasta 5 MB y 8000 px por lado) se suben desde cada campo de imagen: **Elegir
  imagen**, y después su miniatura, **Cambiar imagen** y **Quitar**.
- **Vista previa**: la página tal y como la verán los clientes con el diseño y el borrador de ahora, a ancho de
  **Ordenador** o de **Móvil**, y **Recargar la vista previa**. Se recarga sola tras cada guardado.

#### Compartir y QR
La ventana de la tarjeta de un QR, la de todos los QR del Hub, con la tarjeta de la dirección de la página
web: «Escanea para visitar nuestra web», su QR y «Página web». Al pie, **Descargar PDF**, **Imprimir en A4** e
**Imprimir en la impresora de tiques**, que sacan la tarjeta, y **Copiar enlace** (su icono), **PNG** (para imprimir) y
**SVG** (para ampliar sin perder calidad), que dan la dirección y la imagen de su QR. **QR del catálogo** abre la misma
ventana con la tarjeta del catálogo: «Escanea para ver nuestro catálogo», su QR y «Catálogo»; su dirección es la de la
página terminada en `#catalog`, que la abre directamente en el catálogo: es el QR para las mesas o el mostrador.

#### La página pública
La plantilla elegida con lo publicado, en la dirección del negocio: barra superior
fija y translúcida con el logotipo, el nombre, el menú de secciones (plegado en un móvil) y **Entrar** (botón de
contorno redondeado); cabecera con la foto de portada (o, sin foto, un degradado suave de la paleta, nunca vacía), el
título en letra grande, el lema y dos botones redondeados: **Escríbenos por WhatsApp** (o **Contáctanos**, a la
sección de contacto, si no hay WhatsApp) y **Cómo llegar** (a la dirección); sin contacto ni dirección, uno a la
primera sección. Cada sección lleva una línea pequeña encima del título («Quiénes somos», «Lo que ofrecemos», «Echa un
vistazo», «Reseñas de Google», «Hablemos», «Visítanos») y su contenido en tarjetas redondeadas: Sobre nosotros con su
foto enmarcada al lado del texto; el catálogo en una rejilla de tarjetas (la foto del producto o, sin foto, y en los
servicios, un degradado con la inicial; bajo el nombre, la duración de un servicio, la descripción del producto y sus
alérgenos, «Alérgenos: Gluten, Leche»; el precio en una píldora; píldoras para saltar de categoría si hay dos o más; las
fotos se cargan según aparecen en pantalla, así que una carta larga no se descarga entera al abrirla); la galería en
una rejilla de fotos cuadradas y redondeadas (dos por fila en el móvil, tres en una tableta, cuatro en un ordenador)
que crecen un poco al pasar el ratón y se abren enteras aparte; las reseñas de Google con la valoración en grande, sus
estrellas (redondeadas a la media estrella) y «128 reseñas en Google», los botones **Ver en Google** y **Escribir una
reseña** (se abren en Google) y hasta cinco tarjetas con la inicial y el nombre del autor (enlazado a su perfil),
cuándo la escribió (enlazado a la reseña), sus estrellas y su texto tal cual lo escribió (cortado a 280 caracteres,
entero al pasar el ratón), y debajo «Valoración y reseñas de», Google Maps y «Las más relevantes primero, como las
ordena Google.»; el contacto en fichas con icono (teléfono, correo), WhatsApp como botón y las redes como píldoras, y el
horario en una lista con **hoy** resaltado (el día del negocio, en la zona horaria del hub; sin zona, la del
despliegue), los dos uno al lado del otro en un ordenador y, si solo hay uno de los dos, bajo el título: centrado si
el título va centrado y al inicio si va a la izquierda (una ficha sola ocupa todo su ancho); la dirección en una tarjeta con **Abrir el mapa**. Pie en columnas: nombre y la línea del pie, enlaces a las secciones y
**Entrar**, y al final la firma «© <año> ERPlora» (se abre aparte). Si el negocio ha encendido el botón del chat en
los ajustes del **Chat** (de entrada está apagado) y tiene el chat abierto (CHAT-F05), abajo a la derecha flota un botón
redondo con el icono del chat, sin texto («Escribir a <negocio>» como etiqueta y título; sin nombre, «Escríbenos»), que
abre el chat del negocio en una ventana encima de la página, una sola tarjeta con los colores y las letras de la web, a
pantalla completa en el teléfono, con el botón de cerrar en su cabecera; la barra y el pie llevan además «Chat», que
abre la misma ventana; el pie deja sitio debajo para que el final de la página no quede tapado. Solo hay transiciones al pasar el ratón (y ninguna
si el sistema pide menos movimiento). La pestaña del navegador lleva el logotipo o, sin él, la inicial del nombre en
el color principal. Se adapta a móvil, tableta y ordenador (Bootstrap 5.3) sin desplazamiento lateral, con la paleta
elegida en claro o en oscuro; en automático, sigue el dispositivo del visitante y cambia si este cambia con la página
abierta (sin JavaScript, se ve en claro). El catálogo se pinta con lo publicado y, al abrir la página, se refresca con
los productos o servicios de ese momento y sus precios en el idioma del visitante y en la moneda del negocio (la de su
país). El resto de textos de la página
(Entrar, los días, los encabezados por defecto) sale en el idioma del navegador (inglés o español), y en español si
el navegador no pide ninguno de los dos, como un buscador; lo que escribe el propietario, tal cual.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando tu página web…» con un indicador; la vista previa, su indicador hasta que llega la página. |
| Nunca publicada | El aviso «Tu página web aún no está en línea. Publícala para que tus clientes puedan verla.» |
| Fuera de línea | «Tu página web está fuera de línea. Publícala para volver a ponerla en línea.» |
| En línea | «Tu página web está en línea en …» y, con cambios sin publicar, «Tienes cambios que aún no están publicados.» |
| Guardando | «Guardando…»; luego «Todos los cambios guardados», o «Cambios sin guardar» mientras hay cambios. |
| Vacío | Sin Inventario ni Servicios activos, Catálogo dice «Activa Inventario o Servicios para mostrar aquí tus productos o servicios.»; la galería sin fotos, «Aún no hay fotos: añade la primera. Se muestran en este orden.»; sin enlace de Google, «Pega el enlace para mostrar tu valoración y tus reseñas de Google.» |
| Error | Al cargar: «No se pudo cargar la página web» con el motivo. Al guardar: «No se pudo guardar la página web» y el mensaje bajo cada campo, sin perder lo escrito. Al publicar o desconectar: un aviso. La vista previa que no llega: «No se pudo cargar la página web» con **Recargar la vista previa**. Un catálogo cuyas categorías no se pueden leer: «No se pudieron cargar las categorías» bajo el selector. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | Sin permiso de ver: «Solo el propietario o un administrador pueden cambiar la página web.» Con el de ver (responsable): el estado, **Compartir y QR**, **QR del catálogo** si la página lo muestra y ese mismo aviso, sin editor. |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| WEBSITE-F01 | Rellenar y guardar el borrador | hecho |
| WEBSITE-F02 | Elegir el diseño, la paleta y el fondo | hecho |
| WEBSITE-F03 | Mostrar u ocultar una sección | hecho |
| WEBSITE-F04 | Subir una imagen | hecho |
| WEBSITE-F05 | Mostrar el catálogo | hecho |
| WEBSITE-F06 | Ver la vista previa | hecho |
| WEBSITE-F07 | Publicar | hecho |
| WEBSITE-F08 | Desconectar la página | hecho |
| WEBSITE-F09 | Compartir la dirección y el QR | hecho |
| WEBSITE-F10 | Visitar la página pública | hecho |
| WEBSITE-F11 | Mostrar una galería de fotos | hecho |
| WEBSITE-F12 | Mostrar las reseñas de Google | hecho |
| WEBSITE-F13 | Leer los platos en el idioma del visitante | no hecho — el catálogo enseña los productos como se escribieron (hub#2312) |

### WEBSITE-F01 Rellenar y guardar el borrador
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente, API
Pantalla: Página web
Pasos:
1. Abre **Página web** y despliega una sección.
2. Escribe: el borrador se guarda solo dos segundos después del último cambio, o al pulsar **Guardar**; también al
   salir de la pantalla si quedaba algo.
3. Arriba se lee «Guardando…» y después «Todos los cambios guardados» («Cambios sin guardar» mientras quedan
   cambios).
Entra: la plantilla, los colores y el contenido completo de las nueve secciones. Las imágenes se nombran por su
subida (WEBSITE-F04); la dirección donde se sirven la pone el servidor.
Sale: el borrador guardado; los clientes no ven nada hasta publicar (WEBSITE-F07). Aviso `website.site.updated`
(solo si algo cambió). El WhatsApp se guarda con el prefijo de su país: uno escrito sin él («600 000 111») es un número
del país del negocio (+34 600 000 111 en España).
Si falla: «No se pudo guardar la página web» y el motivo bajo cada campo (el de un horario, bajo su día), hasta que se corrige ese campo, sin perder lo escrito; un
motivo que ya sale bajo su campo no se repite en el aviso de arriba, que entonces no sale. Al pulsar **Guardar** o **Publicar**, la página va al primer campo rechazado y despliega su sección si estaba plegada; cuando el
borrador se guarda solo, la página no se mueve. Los motivos: textos demasiado
largos, un enlace que no empieza por https, «Escribe un teléfono: números, espacios y, si quieres, un + delante.»,
«No es un número válido del país del negocio: revisa las cifras o escríbelo con el prefijo de su país (+44…).» (el
WhatsApp),
«Escribe un correo electrónico válido.», «La hora de apertura y la de cierre no pueden ser la misma.», «Cada día solo
puede aparecer una vez.», «Pega el enlace de tu negocio en Google Maps, o su Place ID.» o «Esta imagen no se subió a
la página web de este negocio: vuelve a subirla.».
Con un cambio rechazado sin corregir, salir de la pantalla pregunta antes «¿Descartar los cambios?»: «Seguir editando»
se queda para corregirlo y «Descartar cambios» sale sin él, sin volver a mandarlo, y la página, abierta otra vez, sale
con el borrador guardado.
Implicados: WEBSITE-F02, WEBSITE-F03, WEBSITE-F04, WEBSITE-F11, WEBSITE-F12

### WEBSITE-F02 Elegir el diseño, la paleta y el fondo
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente, API
Pantalla: Página web
Pasos:
1. En **Diseño**, pulsa una de las cuatro tarjetas: **Clásica**, **Moderna**, **Minimalista** o **Llamativa**.
2. En **Colores**, pulsa una de las ocho paletas y, si quieres, cambia **Color principal** y **Color secundario**;
   **Restablecer colores** vuelve a los de la paleta.
3. En **Fondo de la página**, elige **Claro**, **Oscuro** o **Automático**. Se guarda solo, como el resto del borrador, y la vista previa lo
   enseña.
Entra: la plantilla, la paleta, los dos colores propios (o ninguno: los de la paleta) y el fondo.
Sale: el mismo contenido con otro diseño o con otros colores; nada se pierde al cambiar. Aviso
`website.site.updated`.
Si falla: un color mal escrito no se guarda y el campo lo dice:
«Escribe el color como #RRGGBB, por ejemplo #1A73E8.». Mientras siga mal escrito, arriba se lee «Cambios sin
guardar» y salir de la pantalla (la flecha de la barra, el Atrás de Android o el menú) pregunta antes «¿Descartar los
cambios?», sin esperar al guardado: «Seguir editando» lo conserva para corregirlo y «Descartar cambios» sale con los
colores guardados.
Implicados: WEBSITE-F01, WEBSITE-F06

### WEBSITE-F03 Mostrar u ocultar una sección
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente, API
Pantalla: Página web
Pasos:
1. Despliega **Sobre nosotros**, **Catálogo**, **Galería**, **Reseñas de Google**, **Contacto** o **Ubicación**.
2. Enciende o apaga su interruptor **Mostrar** (apagada, la lista dice «Oculta» bajo su nombre) y se guarda
   solo. La **Barra superior**, la **Cabecera** y el **Pie de página** no tienen interruptor: siempre están.
Entra: qué secciones se muestran.
Sale: lo oculto no se pinta en la página ni sale para los visitantes; se conserva para volver a mostrarlo. Una sección
que se muestra pero no tiene nada (sin texto ni foto, sin catálogo, sin fotos en la galería, sin reseñas de Google,
sin datos de contacto, sin dirección ni mapa) tampoco se pinta, ni su enlace en el menú. Aviso
`website.site.updated`.
Si falla: lo mismo que al guardar el borrador; ocultar nunca borra lo escrito.
Implicados: WEBSITE-F01, WEBSITE-F10

### WEBSITE-F04 Subir una imagen
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, API
Pantalla: Página web
Pasos:
1. En el logotipo (**Barra superior**), la foto de portada (**Cabecera**), la foto de **Sobre nosotros** o una foto
   de la **Galería**, pulsa **Elegir imagen** y escoge el archivo.
2. Aparece su miniatura con **Cambiar imagen** y **Quitar**; **Quitar** deja el campo vacío (en la galería, saca la
   foto de la lista). Se guarda solo, como el resto del borrador.
Entra: un archivo jpeg, png o webp de hasta 5 MB y 8000 píxeles por lado; se comprueba su contenido, no solo su
nombre.
Sale: la imagen guardada en el almacén de ficheros del negocio bajo un nombre sacado de su contenido (la misma imagen
dos veces es un solo fichero), servida desde la propia dirección del negocio y guardada un año en el navegador; se
guarda también el nombre del archivo con el que se subió la primera vez, que es como la nombra el asistente. Aviso
`website.image.uploaded`.
Si falla: bajo el campo: «El archivo no llegó entero: vuelve a elegirlo.», «El archivo está vacío.», «La imagen ocupa
más de 5 MB. Elige una más pequeña.», «Este archivo no es una imagen PNG.» (o JPEG, WEBP), «La imagen puede medir 8000
píxeles por lado como mucho.» o, si la imagen no cabe en el espacio de tu plan (el mismo que gastan los archivos de
Archivos), «No queda espacio para ese archivo…» con el espacio que incluye tu plan, como en Archivos. Una imagen que ya se subió
antes no ocupa más y se acepta igual.
Implicados: WEBSITE-F01, WEBSITE-F11

### WEBSITE-F05 Mostrar el catálogo
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente, API
Pantalla: Página web
Pasos:
1. Despliega **Catálogo** y enciende **Mostrar**.
2. En **Qué mostrar**, elige **Productos** (los de Inventario a la venta: activos, no agotados y sin ocultar de la página
   web) o **Servicios** (los
   ofrecidos); solo salen los de las apps activas en el negocio.
3. Si quieres, elige las **Categorías** (ninguna = **Todas las categorías**; una que se elimina deja de contar, y si no
   queda ninguna salen todas; una que se crea o se renombra en su app sale así al volver a Página web) y si se ven los
   precios con **Mostrar precios**. Se guarda solo, como el resto del borrador.
Entra: la fuente, las categorías elegidas y si se ven los precios.
Sale: en la vista previa y, al publicar, en la página: el catálogo agrupado por categoría en su orden (lo que no tiene
categoría, al final), hasta 200 elementos, con píldoras para saltar de categoría si hay dos o más: cada una deja el
título de su categoría justo debajo de la barra de arriba, ocupe esta una fila o dos. Cada producto lleva su foto (la propia o la de la librería de imágenes; sin foto, un degradado con su inicial), su descripción y sus
alérgenos por su nombre, en el idioma del visitante («Alérgenos: Gluten, Leche»); cada servicio, su duración. Con Citas
activa, el precio y la duración de un servicio son los de la página de reservas sin elegir profesional: los de quien lo
hace, «Desde» el más bajo si no todos cobran lo mismo y la duración del servicio si no todos tardan lo mismo; sin Citas,
los de su ficha. Precios, en la moneda del negocio (la de su país) con sus decimales; en un negocio de España:
«15,00 €», «Desde 40,00 €», «20,00 € / hora» o «Gratis»; un precio variable no se muestra. Cada precio es el que paga el
cliente, como lo cobra el TPV: con su IVA cuando los precios del negocio no lo llevan (Ventas › Ajustes, «Precios con
IVA incluido» apagado). Un producto que se vende al peso o por medida dice a qué se refiere su precio, como la carta del
QR de las mesas: «32,00 € / kg», «6,50 € / 100 g». Al publicar se guarda una copia, y la página la refresca al abrirse
con los productos o servicios de ese momento; si el país del negocio cambia, la página y la vista previa salen ya en la
nueva moneda, sin volver a publicar. Aviso `website.site.updated`.
Si falla: sin Inventario ni Servicios activos, la nota «Activa Inventario o Servicios para mostrar aquí tus productos
o servicios.»; si la fuente guardada es de una app que se ha apagado, «Inventario no está activa en este negocio: tu
página no muestra el catálogo hasta que la actives o elijas otra fuente.» (o Servicios) y la página no lleva catálogo,
nunca un error; si las categorías no se pueden leer, «No se pudieron cargar las categorías» bajo el selector.
Implicados: INVENTORY-F27, INVENTORY-F36, SERVICE-F10, WEBSITE-F07, WEBSITE-F10, WEBSITE-F13

### WEBSITE-F06 Ver la vista previa
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador
Pantalla: Página web
Pasos:
1. En un ordenador, la vista previa está al lado del editor; en una tableta, en un móvil o con el asistente abierto al
   lado, pulsa la pestaña **Vista previa** (**Editar** vuelve al editor).
2. **Ordenador** la enseña como en la ventana de un ordenador, reducida para que quepa en su caja, y **Móvil**, al ancho
   de un móvil; **Recargar la vista previa** la vuelve a pedir y se recarga sola tras cada guardado y al volver a
   Página web desde otra pantalla, con lo que las otras apps hayan cambiado mientras (un producto ocultado o vuelto a
   mostrar, su precio, su nombre).
Entra: el borrador guardado.
Sale: el borrador pintado por el mismo código que la página pública, con el diseño, los colores y el catálogo de ese
momento y lo que ponen en ella las otras apps del negocio: «Nuestros menús», **Reservar** (también el primer botón de
la portada) y «Chat» con su botón redondo, cuando la página pública los lleva (WEBSITE-F10). Los enlaces no se siguen
(el botón del chat tampoco abre su ventana) y los buscadores no la indexan. Sin reseñas guardadas, dice dónde saldrán.
Si falla: mientras llega, su indicador; si no llega, «No se pudo cargar la página web» con **Recargar la vista
previa**.
Implicados: WEBSITE-F01, WEBSITE-F02, WEBSITE-F05, WEBSITE-F10, WEBSITE-F12

### WEBSITE-F07 Publicar
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente, API
Pantalla: Página web
Pasos:
1. Pulsa **Publicar**: si había algo sin guardar, se guarda antes.
2. «¿Publicar tu página web?» dice «Quien abra tu-negocio.erplora.com verá esta versión, con tu catálogo tal y como está ahora.»; pulsa
   **Publicar** (si cancelas, no se publica nada).
3. Arriba se lee «Tu página web está en línea en …» con la dirección.
Entra: el borrador de ahora.
Sale: lo publicado = el borrador (diseño, colores, contenido y la copia del catálogo), una versión más y la página en
línea; cambiar después el borrador no toca lo publicado, y lo dice «Tienes cambios que aún no están publicados.».
Aviso `website.site.published` (con la versión).
Si falla: «No se pudo publicar la página web» y lo publicado sigue como estaba.
Implicados: WEBSITE-F05, WEBSITE-F10, WEBSITE-F12

### WEBSITE-F08 Desconectar la página
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente, API
Pantalla: Página web
Pasos:
1. Con la página en línea, pulsa **Desconectar**.
2. «¿Desconectar tu página web?» avisa de que la dirección volverá a mostrar la página de acceso del equipo y de que
   no se pierde nada; pulsa **Desconectar**.
3. Arriba se lee «Tu página web está fuera de línea. Publícala para volver a ponerla en línea.».
Entra: nada: es la página en línea del negocio.
Sale: la dirección vuelve a llevar al acceso del equipo; nada se pierde y publicar de nuevo sigue con la versión
siguiente. Aviso `website.site.unpublished`. Ya desconectada, no hace nada (ni avisa).
Si falla: «No se pudo desconectar la página web» y la página sigue en línea.
Implicados: WEBSITE-F07, WEBSITE-F10

### WEBSITE-F09 Compartir la dirección y el QR
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, responsable, API
Pantalla: Compartir y QR
Pasos:
1. En **Página web**, pulsa **Compartir y QR** (el icono del QR): se abre la ventana de la tarjeta de un QR
   con la tarjeta «Escanea para visitar nuestra web», su QR y «Página web».
2. **Descargar PDF** baja la tarjeta («QR de la página web.pdf»), **Imprimir en A4** la imprime en la impresora del
   aparato e **Imprimir en la impresora de tiques** la saca por la impresora de tiques del negocio. **Copiar enlace**
   copia la dirección («Enlace copiado»); **PNG** baja el QR para imprimirlo y **SVG** para ampliarlo sin perder calidad.
3. Si el borrador muestra el catálogo, al lado de **Compartir y QR** está **QR del catálogo**, que abre la misma ventana
   con la tarjeta «Escanea para ver nuestro catálogo», su QR y «Catálogo», y los mismos botones: es el QR para imprimir y
   dejar en las mesas.
4. La X o tocar fuera vuelve al editor.
Entra: nada: la dirección es la del negocio.
Sale: la dirección pública del negocio, la suya en erplora.com tal y como la ve el navegador, y la tarjeta de su QR,
impresa o en PDF, o su imagen («qr-web-<negocio>.png» o «.svg»); con el catálogo a la vista, también la del catálogo, la
misma dirección terminada en `#catalog`, que abre la página directamente en él (también en el dominio propio del
negocio, con su dirección), con su tarjeta («QR del catálogo.pdf») y su imagen («qr-catalogo-<negocio>.png»). Con el
catálogo oculto, sin fuente o con su app apagada, **QR del catálogo** no sale. Mientras la página no está en línea, el
estado de arriba lo dice: la dirección aún lleva al acceso del equipo.
Si falla: si no se puede copiar, «No se pudo copiar el enlace.»; si el QR no llega, «No se ha podido descargar el QR.»;
lo que falla al imprimir o al bajar el PDF lo dice la ventana con su motivo.
Implicados: WEBSITE-F05, WEBSITE-F07, WEBSITE-F10, BASE-F112 (dentro de la app), BASE-F141

### WEBSITE-F10 Visitar la página pública
Estado: hecho (servidor, página pública y e2e)
Actor: cualquiera, sin cuenta
Pantalla: La página pública
Pasos:
1. Abre la dirección del negocio (tu-negocio.erplora.com) en un móvil, una tableta o un ordenador, o escanea el QR
   del catálogo de la mesa, que abre la página directamente en el catálogo.
2. Se ve la página publicada en el idioma del navegador (inglés o español; en español si no pide ninguno de los dos,
   como un buscador), con lo que escribió el propietario tal cual; en el catálogo, cada producto con su foto, su
   descripción y sus alérgenos en ese idioma.
3. **Entrar** lleva al acceso de ERPlora y, al entrar, a la app; con la sesión abierta, la dirección abre la app como
   siempre.
4. Si el negocio ha encendido el botón del chat en los ajustes del Chat (de entrada está apagado) y tiene el chat
   abierto, el botón redondo del chat de abajo a la derecha abre la página del chat en una ventana encima de la web,
   una sola tarjeta con su paleta, su fondo, sus letras y sus esquinas redondeadas, y «Chat», en la barra y en el pie,
   abre la misma ventana; al cerrarla, con su botón o con **Esc**, el visitante sigue en el mismo sitio de la página.
   El chat se carga al acercarse al botón o a «Chat»; una visita que no se acerca no lo carga.
5. Si Menús y combos tiene algún menú publicado, la barra y el pie llevan primero «Nuestros menús», que abre la página
   de los menús del negocio con el aspecto de la web: su diseño, su paleta, su fondo y sus letras, y su barra y su pie,
   con sus mismos enlaces y «Entrar».
6. Si Reservas online acepta reservas (su página de reservas está encendida), **Reservar** va en la barra, después de
   «Nuestros menús», y es el primer botón de la portada, delante de «Escríbenos por WhatsApp» (o «Contáctanos») y
   «Cómo llegar»; los dos abren la página de reservas del negocio.
Entra: la dirección del negocio.
Sale: la página publicada, con su propia política de seguridad (sin scripts del usuario: solo el paquete de la
página), sin cookies y guardada un minuto en el navegador; la pestaña lleva el logotipo o la inicial del nombre. La
barra de arriba despliega sus enlaces en un ordenador y los pliega en su menú en un móvil o en una tableta en vertical,
sin partir nunca una palabra que quepa en su línea; un enlace de la barra a una sección deja su título justo debajo de
la barra, también con el menú abierto en el móvil. El nombre de la barra, de la cabecera sin título, del pie y de
la pestaña es el que
escribió el propietario o, vacío, el del negocio en **Ajustes › Negocio**, y un cambio de ese nombre en erplora.com se
ve en la siguiente visita. La
página le dice al buscador cuál es su dirección principal: el dominio propio del negocio si se abre en él (BASE-F110),
también desde esta dirección, que no redirige porque sigue siendo la entrada del equipo; sin dominio propio, esta. El
botón del chat sale o se va como mucho un minuto después de encender o apagar su interruptor, o de abrir o cerrar el
Chat; «Nuestros menús», como mucho un minuto después de publicar el primer menú o quitar el último, y **Reservar**,
como mucho un minuto después de encender o apagar la página de reservas (más el minuto que el navegador puede guardar
la página).
Si falla: sin publicar, desconectada o con la app apagada, la dirección lleva al acceso del equipo; quien hace más de
60 lecturas por minuto desde una misma conexión espera un momento. Por el dominio propio del negocio es la
misma página: **Entrar**, el botón del chat y «Chat» (allí sin ventana: llevan a la página del chat, con el aspecto de
la web), «Nuestros menús»
y **Reservar** llevan a su dirección de erplora.com y, sin página que
enseñar, el dominio dice que no hay nada ahí. Con el Chat apagado, sin él o si no contesta, la página sale sin el botón
ni «Chat»,
y con Menús y combos apagada o sin ningún menú publicado, sin «Nuestros menús»; con Reservas online apagada o su
página de reservas apagada, sin **Reservar**: nunca con un error.
Implicados: WEBSITE-F07, WEBSITE-F08, WEBSITE-F05, WEBSITE-F11, WEBSITE-F12, WEBSITE-F13, BASE-F110, HUBS-F17, CHAT-F05,
COMBO-F16, COMBO-F17, ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, CHAT-F20

### WEBSITE-F11 Mostrar una galería de fotos
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente (ordenar o quitar fotos ya subidas, que reconoce por el nombre del
archivo con el que se subieron: «pon primero la de la caña»), API
Pantalla: Página web
Pasos:
1. Despliega **Galería** y pulsa **Añadir una foto** (una a una, hasta 12; «3 de 12 fotos» dice cuántas lleva).
2. **Subir** o **Bajar** cambian su orden y **Quitar** la saca; con 12, «La galería está completa (12 fotos): quita
   una para añadir otra.».
3. Se guarda solo, como el resto del borrador, y se ve al publicar.
Entra: las fotos subidas (WEBSITE-F04), en su orden.
Sale: en la página, una rejilla de fotos cuadradas en ese orden (2, 3 o 4 por fila según la pantalla), servidas desde
la dirección del negocio y guardadas un año en el navegador; cada una se abre entera en otra pestaña. Sin fotos, o con
la galería oculta, no hay sección (ni enlace en el menú). Aviso `website.site.updated`.
Si falla: más de 12 fotos no se guardan; una foto que no es una subida de este negocio: «Esta imagen no se subió a la
página web de este negocio: vuelve a subirla.» bajo la galería.
Implicados: WEBSITE-F04, WEBSITE-F10

### WEBSITE-F12 Mostrar las reseñas de Google
Estado: hecho (servidor, pantalla y e2e)
Actor: propietario, administrador, asistente (el enlace), API
Pantalla: Página web
Pasos:
1. En Google Maps, abre la ficha del negocio, pulsa **Compartir** y copia su enlace (o su Place ID).
2. Despliega **Reseñas de Google** y pégalo en **Enlace de Google Maps o Place ID**; se guarda solo.
3. La nota de debajo dice cómo están: «Se preguntará a Google por este sitio en cuanto se guarde.» (sin guardar),
   «Tus reseñas aparecerán aquí y en tu página en cuanto Google responda por este sitio.» (aún sin respuesta) o
   «Valoración 4,7 de 5 · reseñas en Google: 128» (listas).
Entra: el enlace de la barra de direcciones de Google Maps, el de su botón **Compartir**, uno que lleve el Place ID
dentro, o el Place ID solo (empieza por ChIJ).
Sale: ERPlora pregunta a Google desde su servidor, nunca el navegador del visitante: al guardar un enlace nuevo, al
publicar y al pintar la página si no tiene nada guardado; un enlace por nombre se busca con ese nombre y la dirección
de **Ubicación**. La respuesta vale un día y la última buena se guarda 30 días, así que si Google falla se sigue
viendo. En la página: la valoración con sus estrellas, «128 reseñas en Google», **Ver en Google**, **Escribir una
reseña** y hasta cinco reseñas (las más relevantes, como las ordena Google). Sin enlace, oculta o sin nada de Google,
no hay sección; la vista previa dice dónde saldrán. Aviso `website.site.updated`.
Si falla: un enlace que no es de Google Maps ni un Place ID no se guarda: «Pega el enlace de tu negocio en Google
Maps, o su Place ID.». Si Google no responde (5 segundos como mucho), rechaza la clave o no encuentra el sitio: «Google
no respondió por este sitio. Revisa el enlace: se volverá a intentar en unos minutos.», y se reintenta a los 10
minutos; sin la clave de Google en el servidor: «Las reseñas de Google aún no están disponibles: tu enlace se guarda y
aparecerán en cuanto lo estén.».
Implicados: WEBSITE-F01, WEBSITE-F07, WEBSITE-F10

### WEBSITE-F13 Leer los platos en el idioma del visitante
Estado: no hecho — el catálogo enseña los productos como se escribieron (hub#2312)
Actor: cualquiera, sin cuenta
Pantalla: La página pública
Pasos:
1. Un cliente con el navegador en inglés abre la página de un restaurante español (WEBSITE-F10).
2. En el catálogo, cada producto que el negocio tradujo (INVENTORY-F38) sale con su nombre y su descripción en inglés, y
   cada categoría traducida, con su nombre en inglés en su píldora y en su encabezado. Lo que no está traducido sale
   como se escribió.
3. Con el navegador en el idioma del negocio, los productos salen como se escribieron. Con el navegador en un idioma que
   el Hub no habla (alemán, francés), la página sale en español, como para un buscador, y los productos, como se
   escribieron.
Entra: el catálogo publicado, refrescado al abrir la página, y las traducciones de Inventario.
Sale: el catálogo en el idioma en que ya sale la página (el del navegador, inglés o español), con la foto, los
alérgenos y los precios como siempre. Una traducción nueva o cambiada se ve en la siguiente visita, como cualquier
cambio del producto, sin volver a publicar. Los servicios (Servicios) salen como se escribieron.
Si falla: sin traducción, el texto que se escribió, nunca un hueco ni un error.
Implicados: INVENTORY-F38, WEBSITE-F05, WEBSITE-F10, ONLINE_ORDER-F18

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto, con la sesión de quien habla) y la API, con
las mismas reglas y los mismos permisos.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| El borrador, su estado de publicación y la dirección pública (se sigue en vivo) | ver | F01–F03, F07, F08, F11, F12 | `website.site.get` |
| El borrador pintado como la página pública (HTML, para la vista previa) | gestionar | F06 | `website.site.preview` |
| Las categorías de Inventario o de Servicios para elegir | gestionar | F05 | `website.catalog.categories` |
| Una imagen subida por el nombre de su archivo: lo que lee la tarjeta del asistente para nombrarla (BASE-F97) | ver | F04, F11 | `website.image.get` |
| Una categoría de Inventario o de Servicios por su nombre: lo que lee la tarjeta del asistente para nombrarla (BASE-F97) | gestionar | F05 | `website.category.get` |
| El QR de la dirección pública o del catálogo (`target`: `page` o `catalog`, la misma dirección con `#catalog`), en PNG o SVG | ver | F09 | `website.qr.get` |
| La tarjeta del QR de la dirección pública o del catálogo (`target`), de la que la ventana de la tarjeta de un QR hace su página, su PDF y lo que saca por la impresora de tiques; no es herramienta del asistente ni tiene ruta propia | ver | F09 | `website.qr.cards` |
| Lo publicado, sin las secciones ocultas (sin sesión) | cualquiera | F10 | `website.public.site` |
| El catálogo publicado, leído en ese momento: cada producto con su foto, su descripción y sus alérgenos, y los precios y los nombres de los alérgenos en el idioma de quien pregunta y en la moneda del negocio (sin sesión) | cualquiera | F05, F10 | `website.public.catalog` |
| Las reseñas de Google guardadas del sitio publicado, con sus textos en el idioma de quien pregunta (sin sesión; nunca pregunta a Google) | cualquiera | F10, F12 | `website.public.reviews` |

Las tres públicas responden solo con la página en línea (si no, 404 `website.not_published`) y cuentan a cada
visitante: 60 lecturas por minuto y dirección, después 429 `base.rate_limited`. El catálogo público se guarda un
minuto.

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Guarda el borrador (plantilla, paleta y fondo, contenido) | gestionar | F01–F03, F05, F11, F12 | `website.site.save` |
| Publica el borrador con la copia del catálogo | gestionar | F07 | `website.site.publish` |
| Desconecta la página | gestionar | F08 | `website.site.unpublish` |
| Sube una imagen (base64, hasta 5 MB) | gestionar | F04 | `website.image.upload` |

### Asistente
El asistente (por voz o por texto) usa, con la sesión y los permisos de quien habla, `website.site.get`,
`website.site.save`, `website.site.publish`, `website.site.unpublish` y `website.catalog.categories`. Cada campo del
borrador lleva su descripción (nombre, lema, texto de Sobre nosotros, galería, enlace de las reseñas de Google,
contacto, horario, ubicación, plantilla, paleta y fondo), y la descripción de guardar le dice que el borrador se manda entero: lo lee primero con `website.site.get`,
cambia solo lo pedido y lo devuelve. Ejemplo: «Ponme en la web el horario de lunes a viernes de 9 a 20» → lee el
borrador, pone en `contact.hours` los cinco días con la franja `09:00`–`20:00` (deja el resto como estaba) y llama a
`website.site.save`; si además dice «y publícala», `website.site.publish`. En lo que lee, cada imagen (logotipo,
portada, foto de Sobre nosotros y cada foto de la galería) lleva en `name` el nombre del archivo con el que se subió, o su
formato y tamaño si se subió antes de guardarse ese nombre: «En la galería de la web, pon la foto de la caña la primera»
→ lee el borrador, encuentra la foto cuyo archivo dice «caña» (`cerveza_cana.jpg`) y la devuelve la primera en
`gallery.images`. Ese nombre lo escribe el servidor en cada lectura y no se guarda: lo que se manda en `name` no cuenta
como cambio. No son herramientas del asistente, a propósito: la vista previa (`website.site.preview`, una página HTML), la subida de imágenes (`website.image.upload`,
un fichero en base64 de hasta 5 MB), el QR (`website.qr.get`, una imagen en base64) y su tarjeta (`website.qr.cards`,
la fuente de la ventana común del QR), que se usan desde la pantalla, ni
las tres lecturas públicas de los visitantes (`website.public.*`), ni las dos con las que su tarjeta nombra una imagen
o una categoría (`website.image.get` y `website.category.get`).

Antes de guardar, el asistente pide confirmar con su tarjeta (BASE-F97), que resume lo que cambia con las palabras del
editor, nunca volcando la web entera ni sus códigos: el diseño («Moderna»), el tema (la paleta «Bosque», los colores
propios si los hay y el fondo «Oscuro»), cada sección que se oculta o se muestra («Galería: se oculta») y, por sus
nombres, las demás secciones cuyo contenido cambia, cada una con los datos que cambian en ella, por la etiqueta que les
pone el editor («Contenido: Cabecera (Título), Contacto (Teléfono, Horario)»; una red social por su nombre y cada línea
de la dirección por la suya: «Ubicación (Línea 2 de la dirección)»), así que un lema puesto como título se ve antes de
guardarlo. Una foto que el asistente manda solo por su identificador, sin la dirección que escribe el servidor al
guardar, no es un cambio: poner las reseñas en una web con portada y galería dice «Contenido: Reseñas de Google (Enlace
de Google Maps o Place ID)», sin la cabecera ni la galería. Si el borrador no cambia, dice «Sin cambios».

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Borrador guardado | Guardar con algún cambio | `id` | `website.site.updated` |
| Página publicada | Publicar | `id`, `version` | `website.site.published` |
| Página desconectada | Desconectar una página en línea | `id`, `version` | `website.site.unpublished` |
| Imagen subida | Subir una imagen | `id` | `website.image.uploaded` |

### A qué reacciona y lo que necesita de otras apps
- No reacciona a avisos de otras apps y no requiere ninguna (`requires = []`).
- **Inventario** y **Servicios**, solo si están activas en el negocio: el catálogo los lee por el nombre de sus
  consultas (`inventory.product.list_for_sale` con `show_on_website=true`, `inventory.category.list`,
  `inventory.product_category.list`,
  `service.service.list_for_sale`, `service.category.list`; INVENTORY-F27 y SERVICE-F10), con un contexto que solo
  puede leerlos; con la app apagada o sin ella, el catálogo sale vacío, nunca un error, y el editor lo dice. Cada
  elemento lo arma `base/public_catalog.py` (`product_item`, `service_item`), que también lee WhatsApp: del producto, su `description`, su `image_url` y
  los códigos de sus `allergens`, que la copia publicada guarda tal cual; `render.catalog_view` escribe al pintar
  `allergens_label` («Alérgenos: Gluten, Leche», con los nombres de `base.allergens` en el idioma del visitante). Una
  copia publicada antes de las fotos se pinta sin ellas hasta la siguiente lectura en vivo. La foto propia de un
  producto la sirve `/p/media/` a cualquiera (`public_media` de Inventario).
- **Chat**, solo si está activo en el negocio: la página pública le pregunta por el nombre de su consulta
  `chat.public.page` (CHAT-F05), con un contexto que solo puede leerla (`chat.public`), si quiere su botón
  (`website_button`: el chat abierto a los clientes en sus ajustes, `is_open`, y el interruptor del botón encendido,
  que empieza apagado), y guarda la respuesta un minuto (`chat_button`), así que una visita servida de la página
  guardada no abre transacción. Con el Chat apagado, sin él o si no contesta, no hay botón, nunca un error. En la
  dirección del negocio el botón abre `/chat` en una ventana encima de la web, un `iframe` del mismo host que la puerta
  del Chat deja enmarcar (CHAT-F20), y «Chat», en la barra y en el pie (`_chat_link.html`), abre la misma ventana; por
  su dominio propio, donde esa página es de otro sitio, el botón y «Chat» son enlaces a la misma página en su
  dirección de erplora.com, `https://<negocio>.erplora.com/chat`.
- **Reservas online**, solo si está activa en el negocio: la página pública le pregunta por el nombre de su consulta
  `online_booking.public.page` (ONLINE_BOOKING-F01), con un contexto que solo puede leerla (`online_booking.public`), y
  guarda la respuesta un minuto (`booking_link`); con la página de reservas apagada la consulta dice que no existe
  (`online_booking.page_disabled`). Con Reservas online apagada, sin ella o con su página apagada, no hay **Reservar**,
  nunca un error. Lleva a `/p/<slug>/book` en la dirección del negocio y, por su dominio propio, a la misma página en su
  dirección de erplora.com.
- De la plataforma: el registro del hub (su id, para el almacén de ficheros; `base.operations.hub_id`), el almacén
  `storages["hub_files"]` y la vista `/p/media/…` (`base.storage`, `base.media`), el límite por visitante
  (`base.throttle`) y la entrada `/` (`base.public_home`, que llama al proveedor de la app).
- De fuera: la **Places API (New) de Google**, con la clave de la plataforma (`GOOGLE_PLACES_API_KEY`), solo desde el
  servidor: Text Search (solo el id: Google no lo cobra) y Place Details con reseñas (Google lo cobra como «Place
  Details Enterprise + Atmosphere»: 1000 al mes gratis y después unos 25 $ cada 1000; con la caché de un día, unas 30
  al mes por negocio con reseñas).

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver el estado, compartir la dirección y el QR | sí | sí | sí | no | `website.view` |
| Cambiar, subir imágenes, previsualizar, publicar y desconectar | sí | sí | no | no | `website.manage` |

## Para quien lo mantiene

- **La página en el dominio propio** (BASE-F110, `request.custom_domain`, `public_home.respond`): allí solo están `/` y las
  imágenes (las del negocio, `/p/media/<hex>/`, y las de la librería compartida que puede llevar un producto,
  `/p/catalog/`), ni `/auth` ni `/api`, así que es otra página, guardada aparte (`page_cache_key(…, own_domain=True)`): **Entrar**
  es la dirección absoluta del negocio (`render_site(hub_address=…)`), `<html data-ep-static>` deja a `catalog.ts` y
  `reviews.ts` sin pedir nada, su catálogo se lee al pintarla (`queries.public.live_catalog`, nunca la instantánea de la
  publicación) y se guarda un minuto, lo que la API guarda ese catálogo, en vez de una hora; su CSP no lleva `report-uri`,
  porque `/csp-report/` tampoco está. Sin página que enseñar, 404.
- **La dirección principal** (hub#818, `public_home.main_address`): las dos direcciones llevan en el `<head>` un
  `<link rel="canonical">` absoluto a `https://<dominio>/` mientras la puerta abre la web en ese dominio
  (`base.custom_domains.served_on`: el de la fila del negocio, si el mapa se lo da a él; uno que nombran dos negocios no
  es de nadie), y si no a `https://<slug>.<dominio del Hub>/`. Sin redirección, como el dominio integrado de Squarespace:
  la dirección de erplora.com sigue siendo la entrada del equipo. La página se guarda con la dirección que nombra y el
  nombre que enseña (`{"marks": {"main": …, "name": …, "chat": …}, "html": …}`) y se vuelve a pintar si alguna ya no es la de
  ahora, así que un cambio de dominio o de nombre no espera a que caduque; las claves y `forget_cached` no cambian. La
  vista previa no nombra ninguna (`render_site(canonical="")`).
- **El nombre de la página** (hub#2084, `render_site(name=…)`): el de la barra superior o, vacío, el del negocio tal
  como lo registró erplora.com (`Hub.name`, el de Ajustes › Negocio), y sin él (una demo) el slug de su dirección. La
  página pública lo lee de la fila del registro que ya cargó el host (ninguna operación por visita, como la moneda) y
  la vista previa, de `base.operations.business_name` (`base.business.get` leído como la plataforma).
- **Las páginas de otras apps** (`app_pages`): `public_home.respond` pregunta en cada visita a `app_pages.address` por
  la página de cada app que la web enlaza; pregunta a la app por el nombre de su lectura, solo con su permiso público y
  solo si está encendida, y guarda la respuesta un minuto (`website:<página>:<slug>`). La dirección (o nada) va en las
  marcas de la página guardada, así que un cambio en la otra app la vuelve a pintar sin tocar las claves. Son enlaces,
  sin script: también salen en la página del dominio propio, hacia su dirección de erplora.com. La vista previa no los
  lleva.
- **El botón del chat** (`chat_button`, `templates/website/_chat_button.html`): la página `chat` de `chat.public.page`,
  mientras su respuesta dice `website_button`. El icono es `chatbubbles` de Ionicons, el relleno: una máscara de CSS no
  pinta el trazo de `chatbubbles-outline`. En la dirección del negocio (`render_site` sin `hub_address`) es un botón que
  abre una ventana de Bootstrap (`modal`, `modal-fullscreen-sm-down`) por sus atributos `data-bs-*`, sin script en la
  página, sin cabecera propia: su caja (`modal-content`, `overflow-hidden` para que sus esquinas recorten el marco)
  lleva un `iframe` con la dirección de la página tal como la viste la ventana (`/chat?embed=1`) en `data-src`, y la
  página pinta la única cabecera, con su botón de cerrar; hasta que dice que se ve, la caja enseña su propio
  `btn-close` (`data-bs-dismiss`, «Cerrar»/«Close», `ws-chat-close`) sobre esa esquina. El paquete de la web
  (`frontend/website.ts`) importa el `modal` de Bootstrap y `frontend/public/chat.ts`, que le pone la dirección al marco
  al acercar el puntero, tocar o enfocar el botón o «Chat» o, como mucho, al abrirse (`show.bs.modal`), esconde el
  cierre propio y le da el foco al marco cuando la página dice que se ve, y cierra la ventana cuando la página de su
  marco, de su mismo origen, se lo pide (`postMessage`). La CSP de la página no cambia: su
  `default-src 'self'` ya deja enmarcar el mismo host. En el dominio propio es el enlace de siempre. El botón (o el
  enlace) va al final de una franja fija a lo ancho de la pantalla (`fixed-bottom`, `ws-chat-dock`) que deja pasar los
  toques (`pe-none`, el botón `pe-auto`): Bootstrap solo compensa con un relleno la barra de desplazamiento que esconde
  al abrir su ventana en los elementos fijos que ocupan todo el ancho, así que el botón no salta al abrirla.
- **La página de otra app con su propio paquete** (`wear.py`, `base.public_home.wear`): la del chat. La web la viste
  con su misma plantilla (`templates/website/wear.html`, que extiende la del diseño publicado y cambia sus bloques
  `head_assets`, `main` y `chat_button`), con su barra y su pie, cuyas secciones llevan a `/#<sección>` (`home`) y cuyo
  «Chat» es esa página, marcada (`here`: `active` en la barra y, en el pie, el color del texto en seminegrita, que
  `_chat_link.html` recibe como `here_class`), y un `<main data-ep-page>` vacío que ocupa la pantalla bajo la barra
  (`ws-screen`), que guarda su alto mientras el menú de la barra está abierto en el teléfono
  (`frontend/public/screen.ts`); dentro de su ventana (`?embed=1`, `wear_embed.html`), sin barra ni pie. No se guarda: lleva el nonce
  de la respuesta.
- **El enlace a los menús** (`menu_link`): la página `menu` de Menús y combos mientras `combo.public.menu` contesta, es
  decir, mientras hay algún menú publicado (sin ninguno, contesta que no existe). Va el primero de la barra y del pie
  (`_topbar.html` y `_footer_columns.html`, `data-ep-menus`), y con él la barra se despliega aunque no haya secciones.
- **Reservar** (`booking_link`): la página `book` de Reservas online mientras `online_booking.public.page` contesta, es
  decir, mientras la página de reservas está encendida. Va en la barra después de «Nuestros menús» (`_topbar.html`,
  `data-ep-book`), y con él la barra se despliega aunque no haya secciones; en la portada es el primer botón
  (`render._calls_to_action`), así que las cuatro plantillas lo pintan con el estilo principal sin tocar su marcado.
- **La barra y el pie de las cuatro plantillas** son componentes (`templates/website/_topbar.html`, `_footer.html`, y sus
  piezas `_footer_columns.html` y `_credit.html`, que usa también `minimal`, con otro marco): cada plantilla dice sus clases en
  una línea y el enlace **Entrar** (`login_url`) se escribe en dos sitios, la barra y el pie, nunca en cuatro ficheros.

- **Una web por negocio, en su propia BD**: la BD de cada negocio guarda su única web (`Site.singleton`, único, como
  los ajustes de las demás apps) y sus imágenes, y ninguna fila dice de qué negocio es. Toda operación lee y escribe la
  web de la BD del negocio de la petición (guardar, publicar, desconectar, subir, previsualizar, leer), y `/` y la API
  pública solo enseñan la web publicada de su propio negocio: lo que publica uno nunca sale en otro, y el equipo de uno
  no lee ni cambia la web de otro. La primera escritura crea la fila (`get_or_create` y después `select_for_update`):
  dos primeras escrituras a la vez no fallan, la segunda espera a la primera. La columna `hub_id` de antes sale del
  estado en la migración `0006` y sigue en la BD (las tablas y columnas no se borran): el código anterior la escribe
  mientras dura el despliegue, las filas nuevas la dejan vacía y la vuelta atrás se la rellena con el negocio de la BD.
  Esa misma migración borra las filas que nombraban a otro negocio, copiadas al partir las tablas compartidas y que
  ninguna lectura veía; los originales siguen en la BD de control. Las claves del almacén (`hub-<id>/website/img/…`) y
  de la caché (`website:home:{<slug>}:…`) sí llevan el hub, porque el almacén y la caché son de todos. La e2e
  desconecta la página al terminar para no dejar `/` de `a` con ella (las demás e2e esperan el salto al login).
- **El catálogo, solo de una app activa**: `source_on` (`base/public_catalog.py`) pregunta a
  `base.apps_on.active_apps` (la misma pregunta que la guarda de lo público), no a `apps.is_installed`: una
  app instalada puede estar apagada en el negocio (BASE-F23), y una que nunca encendió no tiene sus tablas. Con la fuente
  apagada, `read_catalog` y `website.catalog.categories` devuelven vacío, nunca un error, y el editor lista la fuente
  guardada sin dejar elegirla, con la nota `fields.sourceOff*` (`WebsitePage.test.ts`, «a catalog saved from an app
  that is off…»).
- **El icono de la página**: `render._icon` escribe `<link rel="icon">` con el logotipo o,
  sin él, la inicial en un SVG `data:` con los colores de la paleta (la inicial, escapada). Sin él, el navegador pedía
  `/favicon.ico` al hub, que es la SPA de `base` y le dejaba una cookie `csrftoken` al visitante: la página dejaba de
  ser «sin cookies» (lo cazó `website-flows.spec.ts`, WEBSITE-F10).
- **Una sola guarda para lo público**: `/` (`public_home.is_published`) y la API pública (`website.public.*`) pasan por
  `queries.public._live`: el módulo encendido en el hub (`base.apps_on.active_apps`; con él
  apagado la API responde 404 `app_inactive` y `/` salta al login) y una publicación en línea de ese hub (si no,
  404 `website.not_published`).
- Anatomía completa: `apps.py`, `models.py`, `schemas.py`, `render.py`, `csp.py`, `public_home.py`, `storage.py`,
  `qr.py`, `reviews.py`, `queries/`, `services.py`, `events.py`, `live.py`, `api.py`, `admin.py`, `locale/`, `templates/website/`
  y `frontend/`, con un `tests/test_<fichero>.py` por fichero. **Sin `views.py` ni `urls.py`** (PLAN §29): `/` es de
  `base` y `/p/media/…` también.
- Modelos: `Site` (una por BD de negocio, `singleton` único: `template`, `theme`, `content` = borrador;
  `published_content` = plantilla, tema, contenido y la copia del catálogo de la última publicación; `published_version`,
  `published_at`, `is_live`; `reviews_snapshot` = la última respuesta buena de Google para la sección de reseñas) e
  `Image` (`key` única, `sha256`, tipo, ancho, alto, tamaño y nombre del fichero). UUIDv7.
- **Contenido = JSON validado** por `schemas.Content` (nueve secciones cerradas; topbar, hero y footer sin
  `hidden`); `render_site` lo valida otra vez antes de pintar: una fila escrita a mano no cuela marcado. Lo que
  escribe el propietario pasa por el escape de Django, y el texto de Sobre nosotros por
  `live.markdown.render_typed_markdown` (CommonMark, como los comentarios de GitHub, y nh3, sin imágenes). Los enlaces
  solo `https://`.
- **Render y caché**: `public_home.respond` pinta la plantilla con lo publicado, en el idioma de `Accept-Language`
  (nunca una cookie) y, si no pide ninguno que el Hub hable, en español (`base.public_language.visitor_language`, el
  mismo de las páginas de la puerta pública y de sus llamadas; el guion de la página pide el catálogo y las reseñas con
  `Accept-Language` igual a su `<html lang>`), y guarda el HTML una hora en
  `website:home:{<slug>}:<versión>:<idioma>:<día>:<moneda>:<APP_VERSION>` (la moneda es la del negocio: la de su país,
  `base.business.currency_of` de la fila del registro que el host ya cargó (`request.hub`), lo mismo que contesta
  `base.business.get`, sin abrir una transacción de `@operation` por visita (una página servida de la caché cuesta lo
  que costaba: las transacciones de un hub se cuentan por plan); la vista previa y el catálogo público, que son
  operaciones, la preguntan con `base.operations.business_currency`, y el catálogo se guarda un minuto en
  `website:catalog:{<slug>}:<versión>:<idioma>:<moneda>`; la copia publicada guarda el precio sin formato, en la
  unidad menor de la moneda, con lo que es (`price_quantity` como texto y `pricing_unit`), y `render.price_label` lo
  divide entre `10 ** decimales` de esa moneda y le pone la unidad con `base.business.per_unit_price`, el gemelo en el
  servidor de `perUnitPrice` de Ventas que usa la carta del QR (una copia publicada sin esos dos campos se pinta por
  unidad hasta volver a publicar; el catálogo que la página refresca al abrirse ya los trae): si el país del
  negocio cambia, la clave cambia y la página se repinta en la nueva sin volver a publicar; el día es el del negocio,
  `render.local_day` con la zona horaria del hub o la del despliegue si no tiene (`base.business.zone_of`): el horario resalta hoy, así que cada
  día tiene su página; la vista previa usa el mismo día, `queries.editor.business_day`): publicar cambia la versión y un
  despliegue cambia los ficheros del paquete, así que nunca se sirve una página rancia; tras el COMMIT de publicar o
  desconectar se borran las entradas de la versión anterior en la moneda del negocio. `Cache-Control: public, max-age=60`, sin cookies, y `Vary: Accept-Language,
  Cookie`: «Entrar» vuelve a `/` con sesión, y el navegador no puede servirle la página que guardó para el visitante
  (con sesión, `/` es la SPA).
- **Límite por visitante**: 60 lecturas públicas por minuto por hub y dirección (`base.throttle`). La dirección es la
  entrada de `X-Forwarded-For` que añadió el proxy de confianza (`base.throttle.client_address`, la que está
  `TRUSTED_PROXY_HOPS` posiciones desde el final: 1 = el ALB en AWS, 0 = sin proxy en local, que usa
  `REMOTE_ADDR`), nunca la primera, que la escribe el cliente (y que Daphne con `--proxy-headers` pone en
  `REMOTE_ADDR`).
- **CSP** (`csp.py`): la página pública y la vista previa no llevan nonce (su HTML se cachea y se comparte):
  `script-src 'self'`, sin `strict-dynamic` ni Trusted Types; `frame-ancestors 'none'` en la pública y `'self'` en la
  vista previa (que además lleva `X-Frame-Options: SAMEORIGIN` y `Cache-Control: no-store`). Con DEBUG, el servidor
  de Vite.
- **El editor y la vista previa, lado a lado o con pestaña** (`WebsitePage.vue`): lo decide el ancho de la propia
  pantalla (`@container` sobre el `ion-content` de `AppPage`), no el de la ventana. Con el asistente acoplado, una
  ventana de ordenador deja a la pantalla el ancho de una tableta, y con `@media` la vista previa se quedaba en una
  tira de unos 136 px con las palabras partidas (hub#2642). Lado a lado desde 910 px: los 440 del formulario, los 390
  de un móvil para la vista previa y 80 de márgenes y separación. Lo mide `screens-text-fits.spec.ts`, también dentro
  de la vista previa.
- **Paquete público**: `frontend/website.ts` (entrada `website` de Vite): Bootstrap 5.3, su `collapse` (el menú de la
  barra, por atributos `data-bs-*`) y `apps/website/frontend/public/{site.css,mode.ts,catalog.ts,reviews.ts}`. El
  refresco del catálogo y el de las reseñas reconstruyen su bloque con `createElement`/`textContent`, nunca
  `innerHTML`; si fallan, se queda lo que pintó el servidor.
- **Imágenes**: `services.upload_image` valida con Pillow (tipo real, tamaño, píxeles), guarda en
  `storages["hub_files"]` con clave por contenido y responde la URL de `base.media` (`/p/media/<hex>/website/img/…`,
  caché de un año). `base.media` solo sirve las carpetas que declara cada app: la web declara `website/img/` como pública
  (`public_media` de `apps.py`); el almacén guarda también documentos privados de otros módulos, que nunca salen por ahí;
  un nombre que es una carpeta en disco responde 404. Al guardar, cada imagen del contenido tiene que ser una subida de este hub y su URL la escribe el
  servidor.
- **Reseñas de Google** (`reviews.py`; del servidor, sin JS de terceros, que la CSP prohíbe): `reviews.parse` lee la entrada (Place ID `ChIJ…`; enlace de Google Maps con `place_id=`,
  `query_place_id=`, `q=place_id:` o `!19sChIJ…`; `/maps/place/<nombre>/@lat,lng`, `/maps/search/<texto>/`, `q=<texto>`
  o `query=<texto>`, que se buscan por nombre; enlace corto `maps.app.goo.gl` o `goo.gl/maps`) y `schemas` rechaza lo
  demás. `reviews.load` pregunta con `httpx` (5 s por llamada): el enlace corto se
  sigue una vez (su redirección), el nombre se busca con Text Search (`POST
  https://places.googleapis.com/v1/places:searchText`, `X-Goog-FieldMask: places.id`, `pageSize` 1, `locationBias` de
  1 km alrededor del punto del enlace, `textQuery` = nombre + líneas de la Ubicación) y después Place Details (`GET
  https://places.googleapis.com/v1/places/{id}`, `X-Goog-Api-Key` y `X-Goog-FieldMask:
  id,displayName,rating,userRatingCount,reviews,googleMapsUri`). Se guarda el texto original de cada reseña
  (`originalText`, si no `text`), sin tocarlo; la fecha relativa la escribe el Hub en el idioma del visitante (desde
  `publishTime`), así una sola respuesta sirve para todos los idiomas. Solo se guardan enlaces `https://`.
  Caché: `website:reviews:{<slug>}:<place id>` un día (o `failed` 10 minutos), `website:place:{<slug>}:<hash>` el sitio
  encontrado por nombre o enlace corto, y `website:reviews-lock:…` (30 s) para que pregunte un solo proceso. Nunca dentro
  de una transacción: `services.refresh_reviews` corre tras el COMMIT de guardar un sitio nuevo y de publicar (este
  borra antes lo guardado) y en `public_home.respond` cuando la página no está en caché y no hay nada guardado; una
  respuesta nueva se guarda también en `Site.reviews_snapshot`, que vale 30 días y solo para su sitio. La vista previa,
  `website.site.get` (la nota del editor) y `website.public.reviews` solo leen. El bloque se pinta igual en el servidor
  (`sections/reviews.html`) y en el paquete (`frontend/public/reviews.ts`, que rehace el resumen y las tarjetas):
  `frontend/public/reviews.fixture.json` guarda ese marcado y lo comprueban los dos lados. Sin foto del autor (la CSP
  solo deja imágenes del Hub) ni logotipo: «Google Maps» va en texto, con `translate="no"`, como piden las normas de
  Google. **Clave**: `GOOGLE_PLACES_API_KEY` (`config/settings/businesses.py`, `.env.example`); en AWS va en Secrets Manager
  (`erplora/prod/hub` y `erplora/pre/app`) y Terraform la da a las tareas de la imagen del Hub (`hub`, `worker`,
  `hub-migrate` y `db-bootstrap`; ERPlora/aws#10), cuyo `scripts/post-apply-verify.sh` exige que esté rellena.
  Restringirla a la Places API (New).
- **Migración 0004** (`0004_site_reviews_snapshot`, reversible): añade `Site.reviews_snapshot` (JSON, `{}` por defecto).
- La subida va en base64 dentro del JSON de la operación (como el certificado de VeriFactu), con
  `accept_body_up_to(7 100 000)` en su ruta: una sola puerta para la SPA, las API keys y el asistente.
- El QR es `qrcode` (la misma librería del QR de VeriFactu: una sola librería de QR en el Hub), corrección media y
  zona tranquila de cuatro módulos.
- El admin del Hub (`hubs.erplora.com/admin`) es de solo lectura salvo `is_live` (desconectar una página por
  soporte): no se añade ni se borra nada desde allí, y esa escritura no deja aviso.
- Asistente: las cinco operaciones que usa (`website.site.get`, `website.site.save`, `website.site.publish`,
  `website.site.unpublish` y `website.catalog.categories`) declaran `ai={"description"…}`, con `risk` `normal` en las
  acciones, y sus `asks`: lo que una persona escribe para pedir cada una, en `en` y `es` (hub#1093; `website` está en
  `LIVE_ASSISTANT_ASKS_REQUIRED` y `base/tests/test_assistant_asks.py` exige que cada frase traiga su herramienta
  entre las diez primeras, por rol). Sin ellos, guardar y desconectar quedaban fuera de las 40 herramientas que se
  ofrecen en un turno y el asistente decía que no podía. `tests/test_assistant_asks.py` mide con las frases reales de
  la QA de la capa 2 (`tests/e2e/qa/probes/owner-es-website-2026-11-08.json`), nunca con los propios `asks`, y que el
  encargado solo recibe `website.site.get` y el empleado nada. «Borrador» no lleva sinónimo propio (`assistant_synonyms`):
  su raíz es la del verbo «borrar» y convertiría cada «borra …» en una mención del borrador. Las ocho que no son
  herramienta, a propósito, declaran `ai=INTERNAL` (`live.E017` exige a toda operación su `ai=`): la vista previa
  (HTML para el marco del editor), el QR (una imagen en base64), la subida (un fichero en base64 de hasta 5 MB), las
  tres lecturas públicas de los visitantes, sin sesión, y las dos con las que la tarjeta nombra una imagen o una
  categoría. Lo comprueba `tests/test_apps.py`, que también exige descripción en cada campo de `SaveIn`.
- La tarjeta de confirmación del asistente (BASE-F97, hub#679 y hub#693): `base.assistant.cards._card_details` traduce el
  detalle con las marcas `refers` de `schemas.py`, leídas como quien pregunta (cada imagen por `website.image.get` y
  cada categoría por `website.category.get`, las dos `INTERNAL`, sin ruta ni consulta viva) y las listas cerradas de
  `choices.py` (`WebsiteConfig.choices`). Después, el `summary` que `website.site.save` declara en su `ai=`
  (`services._save_summary`) lo sustituye por una sola línea que compara el borrador enviado con el guardado: diseño,
  tema, secciones que se ocultan o se muestran y nombres de las demás secciones cambiadas. `SECTION_LABELS` de
  `choices.py` da esos nombres con las palabras del editor en `en` y `es` (`tests/test_choices.py`). Sin permiso, de
  otro negocio o que ya no está: el registro queda fuera, nunca su id (`tests/test_assistant_card_records.py`); el
  trinquete de `base/tests/test_assistant_card_values_references.py` impide que entre un dato sin marca o una lista sin etiqueta.
- **Paletas** (`palettes.json` + `palettes.py`): las ocho paletas, cada una con su juego claro y
  oscuro (principal, página, franjas, texto, enlaces y bordes) y el color secundario; el editor lee el mismo fichero.
  `tests/test_palettes.py` comprueba WCAG AA (4,5:1) en los dos modos para texto, texto atenuado, enlaces, botones y
  el color secundario; los dos colores del propietario sobre cualquier paleta (`custom`) se derivan en `palettes._derived` (fondo blanco y uno oscuro teñido
  del color, texto AAA, enlaces y botones movidos hacia negro o blanco solo lo que haga falta) y pasa la misma prueba
  con colores difíciles (amarillo, gris medio, blanco, negro, neón). El tema es `{palette, custom, mode}`: `custom` son
  los dos colores cambiados sobre la paleta, `null` = los de la paleta (el servidor guarda como `null` el par propio
  de la paleta, y el editor lo pone a `null` al elegir otra paleta o con «Restablecer colores»).
- **Pintar la paleta**: `render._theme` escribe un solo `<style>` con las variables de Bootstrap 5.3 (`--bs-primary`,
  `--bs-body-bg`, `--bs-body-color`, `--bs-link-color`, `--bs-tertiary-bg`, `--bs-border-color`… y sus `-rgb`) para
  `data-bs-theme="light"` y para `"dark"`, más tres `--ws-*` que Bootstrap no tiene (el texto sobre el color principal
  y sobre el secundario, y el tono del principal al pasar el ratón). `<html>` lleva `data-bs-theme` (claro para
  automático) y `data-ep-mode`; `frontend/public/mode.ts` (en el paquete público, nada en línea) pone el modo del
  dispositivo y lo sigue. La vista previa es la misma página y se comporta igual.
- **Solo Bootstrap en las plantillas**: el marcado usa los componentes y utilidades de Bootstrap 5.3 (rejilla, navbar
  con collapse, card, list-group, `ratio`, `object-fit-cover`…). `frontend/public/site.css` es la única hoja propia:
  pasa la paleta a las variables de los botones primarios, de `text-bg-*` y de la navbar (donde Bootstrap escribe un
  color fijo) y dibuja con ganchos `ws-*` lo que Bootstrap no tiene: la barra translúcida (`ws-glass`; no se llama
  `ws-nav` porque `nav` ya es una clase de Bootstrap y el test lo prohíbe), el velo de la portada (`ws-hero-overlay`),
  el degradado sin portada (`ws-hero-glow`), la inicial (`ws-monogram`), los títulos enormes (`ws-mega`), el botón
  fantasma (`ws-btn-ghost`), la línea sobre los títulos (`ws-eyebrow`), las secciones (`ws-section`, `ws-rule`), las
  fichas y sus iconos (`ws-chip`, `ws-glyph`, `ws-icon` y `ws-icon-<nombre>`), las tarjetas que suben al pasar el ratón
  (`ws-lift`), el degradado del catálogo (`ws-thumb`), el panel del mapa (`ws-map`), el marco de la foto
  (`ws-frame`), el zum de las fotos de la galería (`ws-zoom`) y la media estrella de las reseñas (`ws-star-half`; la
  estrella es `ws-icon-star`), además de la letra de cada plantilla. Los iconos son
  de Ionicons (MIT, el juego `ion:`) tal como los
  trae `@erplora/ui`, escritos en `site.css` como máscaras CSS (la página no tiene script para pintarlos ni red para
  pedirlos): `frontend/public/icons.test.ts` comprueba que cada uno es exactamente el de `ionicons/icons` y que es
  relleno (los de contorno dibujan su trazo con clases de `ion-icon` que una máscara no ve). El catálogo se pinta igual
  en el servidor (`sections/catalog.html`) y en el paquete (`catalog.ts`): `frontend/public/catalog.fixture.json`
  guarda ese marcado y lo comprueban los dos lados (`tests/test_render.py` y `catalog.test.ts`).
  `frontend/public/classes.test.ts` recorre
  todas las plantillas y el catálogo que reconstruye el paquete: cada clase es de Bootstrap (leída del `bootstrap.css`
  instalado) o un gancho `ws-*` definido en `site.css`, ningún gancho sobra ni sustituye a una utilidad que exista, y
  ninguna clase se calcula con `{{ … }}`. Letras: solo pilas del sistema (CSP, nada por CDN), elegidas para macOS,
  iOS, Windows y Android.
- **Plantillas: inspiración y licencias**: se tomaron ideas de composición, no ficheros; las cuatro son plantillas
  Django propias. **Clásica**, de «Business Casual» de Start Bootstrap; **Moderna**, de «Agency» de Start Bootstrap y
  de los ejemplos «Heroes» y «Features» de Bootstrap; **Minimalista**, de «Clean Blog» de Start Bootstrap;
  **Llamativa**, de «Grayscale» y «One Page Wonder» de Start Bootstrap. Licencia MIT en todos (Start Bootstrap LLC;
  The Bootstrap Authors); registro en `knowledge/wiki/topics/licences.md` de la raíz de erplora-next.
- **Migración 0002** (`0002_theme_palettes`, reversible, solo JSON): el tema de antes `{primary, accent, mode}` del
  borrador y de lo publicado pasa a `{palette: "custom", custom: {primary, accent}, mode}`, así que ninguna página
  cambia de colores; a la inversa, una paleta vuelve a sus dos colores (congelados en la migración) y automático a
  claro.
- **Migración 0003** (`0003_theme_overrides`, reversible, solo JSON): «Tus colores» deja de ser una paleta; un tema
  `{palette: "custom", custom}` pasa a `ocean` con los mismos dos colores (se pinta igual: la página sale de ellos sea
  cual sea la paleta) y los colores que una paleta guardaba para un «Tus colores» posterior se descartan (nunca se
  pintaron y ahora se pintarían). Borrador y publicado por igual.
- **Escribir en el editor**: el grupo de secciones (`ion-accordion-group`) guarda las abiertas en el estado de la
  página (`openSections`) y solo atiende a su propio `ionChange`; con un valor fijo, Vue lo vuelve a poner en cada
  pulsación: la sección abierta se pliega, el campo pierde el foco y la página salta. Lo cubren `WebsitePage.test.ts` («a section opened by hand stays open…») y la e2e, que escribe tecla a
  tecla y cruza un autoguardado.
- **Tests por flujo**: servidor en `apps/website/tests/` (un `test_<fichero>.py`
  por fichero), pantallas en `frontend/**/*.test.ts` y, de punta a punta, `tests/e2e/website-flows.editor.spec.ts`
  (WEBSITE-F01 a F06) y `tests/e2e/website-flows.spec.ts` (F07 a F12), un test por flujo con su clave en el título, en
  390, 834 y 1440 px, capturas `APP-WEBSITE-<clave>-<ancho>`, y `tests/e2e/website.spec.ts` (las cuatro plantillas en
  claro y oscuro, la paleta y la regresión de escribir tecla a tecla). Las e2e nunca preguntan a Google: los dos
  `website-flows*.spec.ts` se niegan a correr con `GOOGLE_PLACES_API_KEY` y WEBSITE-F12 enseña las reseñas desde una
  última respuesta buena escrita en la fila del sitio. Los enlaces a las páginas de otras apps, cada uno en su
  `tests/e2e/website-<enlace>.spec.ts` (`website-menus-link.spec.ts`, `website-book-link.spec.ts`).

## Lo que queda fuera

- **La fuente del catálogo apagada no se ve en la e2e**: ese caso de WEBSITE-F05 lo cubren pytest (servidor) y
  Vitest (editor), no Playwright.

## Lo que NO hace, a propósito

- Una sola página por negocio: sin páginas adicionales ni `/p/<página>`.
- Sin HTML, CSS ni JS del usuario y sin más plantillas que las cuatro.
- El horario no se importa de Horarios.
- Las imágenes se guardan tal cual (sin variantes de tamaño ni recorte, y sin quitarles los metadatos EXIF); no se
  borran las que dejan de usarse ni las versiones antiguas.
- Sin sitemap ni robots más allá de la etiqueta `noindex` de la vista previa.
- La galería no lleva textos por foto ni un visor a pantalla completa: cada foto se abre entera en otra pestaña.
- Las reseñas de Google son las que da Google (cinco como mucho, las más relevantes): sin todas las reseñas, sin
  responderlas desde ERPlora, sin reseñas propias y sin la foto del autor (la página no carga imágenes de fuera: va su
  inicial). Sin la clave de Google en el servidor no se pregunta nada.
- La firma «© <año> ERPlora» del pie no se quita ni se cambia: el nombre y los datos legales del negocio van en la
  línea del pie.

## Cómo son las páginas (para quien lo mantiene)

- `frontend/routes.ts`: `/website` → `pages/WebsitePage.vue`.
- Componentes: `TemplatePicker` (las cuatro tarjetas, dibujos en CSS con los colores de la paleta), `PalettePicker`
  (las paletas en tarjetas, de `palettes.json`, con los dos `ColorInput` de los colores a la vista y «Restablecer
  colores»), `HoursEditor`, `GalleryEditor` (las fotos de la galería: una `ImageUpload` por foto, flechas para
  ordenarlas y otra `ImageUpload` para añadir al final, hasta 12), `ReviewsEditor` (el enlace de Google Maps y la nota
  de cómo están las reseñas, de `website.site.get` → `reviews`), `CategoryPicker` (lee
  `website.catalog.categories` al cambiar la fuente), `PreviewFrame` (el iframe de `/api/website/site/preview`); de
  `@erplora/ui/components`, `ColorInput` (en `PalettePicker`), `ImageUpload`, `InlineFeedback` y `useConfirm`.
  `WebsiteShare` es el botón de un QR de la web (`website-share`, «Compartir y QR», o `website-share-catalog`, «QR del
  catálogo») con la ventana común de la plataforma (`QrCardsWindow`, fuente `website.qr.cards` con su `target`) y, al
  pie, `QrShareActions` con la dirección y las URLs de su imagen (`website.qr.get`).
- `lib/draft.ts` (copia del borrador, comparación, errores por campo), `lib/hours.ts`, `lib/upload.ts` (fichero →
  base64 → `website.image.upload`), `lib/palettes.ts` (las paletas del fichero compartido, los colores de un tema:
  `ownColours`, `currentColours`, `withColour` y `themeColours`).
- Textos en `frontend/locale/{en,es}.json`; los de la página pública, en el catálogo de Django de la app.
