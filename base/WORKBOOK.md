# Workbook — Base (plataforma)
Prefijo: BASE
Alcance MVP: núcleo (la plataforma del hub: siempre está, no se activa ni se apaga)
Estado de la app: completa (2026-11-01)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de `base`, la plataforma del Hub: siempre está, no se activa ni se
> apaga. Esta primera parte describe el **Inicio**, la pantalla a la que se llega al entrar en el negocio
> (saludo, «Mis apps», la lista de lo que falta por configurar, los paneles de las apps y
> la actividad), con lo que acompaña a cualquier pantalla: la campana con sus avisos (también el de que todavía no
> se puede facturar), «Mejorar plan» y «Gestionar en erplora.com». También «Apps», «Uso y plan» de
> Sistema y las plantillas: la tarjeta del Inicio y Ajustes › Datos y copias (importar, exportar, deshacer y
> restablecer). El acceso (entrar con la cuenta, con PIN o con la placa, cambiar de usuario, Mi perfil y los
> dispositivos) está en sus propias pantallas, más abajo.
> Y «Archivos»: los documentos del negocio, en carpetas; y el asistente, en su panel, al final.

## Para qué sirve y para quién

Es lo que el Hub trae siempre, sin activar ninguna app: el **Inicio**, las **personas** del negocio, sus **archivos**,
sus **apps**, el **sistema** y los **ajustes**. Desde aquí se abre cada app y se prepara el negocio para trabajar.

### De un vistazo

El Inicio es lo primero que ve cualquier persona del negocio al entrar. De un vistazo:

- **Sus apps**, para abrir la que necesite sin buscarla en ningún menú.
- **Lo que le falta al negocio** para funcionar del todo: cada app dice qué paso necesita y la lista los
  junta, ordenados y con lo que pasa si no se hacen; el que impide facturar va el primero y en rojo.
- **Los paneles de las apps**: cifras, listas y gráficos que se mueven solos cuando algo cambia en el
  negocio, sin recargar.
- **La actividad**: las últimas ventas.
- **Empezar con una plantilla** de un negocio como el suyo y, en «Ajustes», guardar una copia de sus datos o
  cargar la de otro negocio.
- **Los datos del negocio**, en «Ajustes»: su nombre, su país, su zona horaria, su moneda y su idioma, tal como
  los tiene erplora.com, y adónde ir para cambiarlos.
- **Los archivos del negocio**, en «Archivos»: los documentos que el equipo guarda en carpetas (facturas de
  proveedores, contratos, cartas, fotos), para abrirlos, descargarlos y ordenarlos desde cualquier dispositivo.
- **El asistente**, con los destellos de la barra de arriba: se le pregunta por el negocio, escribiendo o dictando con
  el micrófono del teclado, y hace lo que la persona podría hacer con sus botones, siempre después de que ella lo confirme.
- **El soporte de ERPlora**, en el menú de usuario: «Soporte» es un chat con una persona del equipo, para una duda o para
  hablar de lo que haga falta; «Reportar un problema» avisa de un fallo, que se analiza y se contesta por correo.

Quién lo usa:

- El **propietario** y el **administrador** ven todo y son quienes pueden resolver los pasos de la
  plataforma («Tus apps», «Activa …» de cada app obligatoria en su país, «Tu equipo»), y en la campana ven los
  avisos entre apps que no se entregaron. Solo el **propietario** compra para el negocio (mejorar el plan o contratar
  una app de pago en erplora.com), restablece el negocio y descarga las copias de sus datos, como en erplora.com, donde el
  plan, el cobro y la propiedad son solo suyos.
- El **responsable** y el **empleado** ven sus apps, los pasos que les tocan, los paneles que pueden ver
  y la actividad. Un paso que solo puede resolver un administrador también lo ven, para saber por qué no se
  puede facturar, pero sin botón.

## Referencia adoptada

El Inicio tiene esta estructura: saludo y fecha, lanzador de apps, lista de configuración con barra de progreso, tablero de paneles y pestañas
«Resumen» y «Actividad». Sigue lo que hace el mercado: la lista de «Setup guide» de Shopify y Square
(pasos con su botón, el progreso arriba y lo hecho plegado), el lanzador de apps de Odoo, el tablero de
paneles que cada uno elige y ordena de Lightspeed y Toast, y la campana de los avisos que piden una acción, que se
quedan hasta que se resuelven y llegan arriba a la derecha (Shopify, Business Central, Stripe; el centro de
notificaciones de macOS). «Uso y plan» de Sistema sigue a «Capacity» de Business Central y a las páginas de uso de Supabase, Vercel y
Neon: cada cifra frente a lo que incluye el plan y, como Google Workspace, el aviso amarillo al 80 % y el rojo al
llenarse.

## Antes de empezar

- Se entra con la cuenta de ERPlora; el Hub no tiene entrada propia. En una caja compartida, después, cada persona
  entra con su PIN o con su placa.
- Lo que cada persona ve depende de su papel en el negocio y de las apps que el negocio tiene encendidas.
- Las apps declaran sus pasos, sus paneles y sus contadores; el Inicio solo los junta. Mientras una app no
  declara los suyos, no aparece nada suyo en la lista ni en el tablero.
- La app de ejemplo (Demo) sale en el menú, en «Mis apps» y con un paso, un panel y un contador de ejemplo
  en el Inicio solo en desarrollo, en las pruebas y en un negocio de demostración: nunca en el de un cliente.
- Un doble toque en un botón o en una acción de una fila (en una tableta un toque se repite a menudo) hace la acción
  una sola vez y no enseña ningún aviso de error; si la acción avisa de que salió bien, lo avisa una vez. Vale también
  para el botón que añade o quita una fila de un formulario sin guardar todavía (un cobro repartido, un intervalo de un
  horario): añade o quita una.
- Si el primer toque cambia lo que hay debajo del dedo (una ventana que se encoge, una lista que sube la fila
  siguiente, un botón que pasa a pedir que se pulse otra vez, como «Cerrar de todos modos» o «Toca otra vez para
  eliminar»), el segundo toque de un doble toque no llega a lo que queda debajo: esa confirmación se hace con un toque
  aparte. Dos toques seguidos sobre lo mismo, que sigue diciendo lo mismo (un artículo del TPV, el «+» de una
  cantidad, la flecha de mes de un calendario, aunque el segundo llegue mientras el calendario aún se desliza al mes
  del primero), cuentan dos, y también sobre lo que lleva la cuenta de sus toques en su propio botón (una opción que
  se repite, de «Queso» a «Queso × 2»).

## Pantallas

### Inicio · Resumen
Arriba, el nombre del negocio y «Hoy» con la fecha larga. Debajo, en este orden:

- **Cómo está funcionando el negocio**, solo para quien lo administra: una etiqueta de color por cada app encendida que
  dice cómo está (la impresora de tiques, el número de WhatsApp), con lo que lo arregla, y «Ver sistema».
- **«Empieza con un negocio como el tuyo»**, solo para quien administra el negocio y mientras el negocio no
  tiene nada de lo que trae una plantilla.
- **«Mis apps»**: una baldosa por app que la persona puede abrir, con su icono y su nombre; las que más se abren
  en este navegador, primero.
- **«Termina de configurar tu negocio»**: cuántos pasos lleva hechos, una barra y los pasos que faltan, cada uno con
  «Configurar».
- **El tablero de paneles**, con «Personalizar panel» (⋮) arriba a la derecha.

#### Lo que trae cada parte
- **El nombre del negocio**: mientras no lo tiene, un saludo según la hora («Buenos días», «Buenas tardes», «Buenas
  noches»).
- **Las plantillas**: hasta cuatro, con «Usar esta», «Ver todas las plantillas» y «Ahora no».
- **«Mis apps»**: en una pantalla estrecha (el móvil, o la tableta con el panel del asistente abierto), con seis apps o
  más, las cuatro primeras y «Ver todas las apps».
- **Cada paso por configurar**: su icono, su explicación, una etiqueta («Necesario para facturar», «Importante»,
  «Recomendado», «Hecho» o «Todavía no disponible») y «Configurar». La lista, plegada: cinco pasos (dos en una
  pantalla estrecha), primero los que impiden facturar, con «Ver todo» y «Ver menos». Cuando no falta nada: «Tu negocio
  está listo».

### Inicio · Actividad
La tabla de las últimas ventas: «Fecha», «Venta», «Cliente», «Método», «Importe» y «Estado», con
«Buscar actividad…», el embudo de filtros (método y estado), el orden y «Columnas». En el teléfono quedan la fecha
y el importe; lo demás se ve al abrir la fila con su flecha. Se abre también con el enlace del Inicio terminado en #actividad.

### La campana
Arriba a la derecha, la última de la barra, después de «Mis apps», de los destellos del asistente y, en la aplicación
instalada, de «Cambiar de negocio» (HUB_APP-F04 de ERPlora/app), también en el móvil. Reúne lo que pide una acción
y sigue siendo verdad hasta que se resuelve: «Todavía no puedes facturar», una factura del plan sin pagar, los
eventos caídos, los límites del plan, los roles por revisar, las citas por confirmar, los clientes de WhatsApp
esperando respuesta, una impresora que no imprime, una versión nueva de la app de Google Play… Ningún aviso se
descarta: se va solo cuando se resuelve.

- **La campana.** Sin nada pendiente, solo la campana. Con algo, pasa a una píldora con la campana y el número, en el
  color y con el icono del aviso más grave (urgente, atención o información). Si un aviso tiene plazo, como la hora de
  la cita más próxima por confirmar, el anillo de la campana se va vaciando en la última semana antes de él.
- **La llegada.** Un aviso nuevo entra como tarjeta bajo la barra, arriba a la derecha (a lo ancho en el móvil), se
  queda unos segundos y se recoge en la campana, que late; con el asistente abierto, entra a su izquierda. Mientras
  se cobra en el TPV no sale: solo late la campana. El primer resultado al abrir la página no anuncia nada. Como los
  avisos breves, la tarjeta no le quita el toque a ningún botón ni campo de la pantalla: baja por debajo de los que
  taparía, un tramo corto como mucho, y si ahí no hay sitio (una lista con sus herramientas y su primera fila, como
  Pedidos online › Pedidos) se queda donde está y el toque llega a lo que tiene debajo, salvo en sus propios botones.
  Con el ratón encima se queda quieta; tocada con el dedo, se va igual a su tiempo. En cuanto su botón lleva a su
  pantalla, se recoge en la campana.
- **El panel.** Al tocarla se abre un panel desde la derecha, por encima de la pantalla y del asistente (a lo ancho en
  el móvil): arriba, el aviso más grave, con su frase y su botón (por ejemplo, «Configurar los datos del negocio»);
  debajo, los demás en filas («3 citas por confirmar»), y tocar una fila la pone arriba. Cada aviso lo dice la app que
  lo da, en el idioma de la persona: el problema en el titular («3 citas por confirmar»), la consecuencia en una frase
  («Tus clientes esperan a que les confirmes las citas antes de que empiecen.») y la acción en su botón («Confirmar las
  citas»). Se cierra con su ✕, con Esc o tocando fuera, y la campana recupera el foco. Sin nada: «Todo al día». Un
  aviso resuelto se queda un momento con «Resuelto» antes de irse.

### El menú lateral
A la izquierda (en el móvil, desde el botón de la barra): la persona arriba y las entradas de la plataforma en dos
grupos, «Inicio», «Empleados», «Agente», «Archivos» · «Apps», «Sistema», «API», «Ajustes». Cada una sale solo a quien
tiene el permiso con el que se abre su pantalla, como en Square o Toast: «Sistema» y «Agente», a quien administra el
negocio; «API», además, mientras la documentación de la API está mostrada (BASE-F91), y aparece o se va al cambiar el
interruptor, sin recargar. Un empleado ve «Inicio», «Empleados», «Archivos», «Apps» y «Ajustes». Una entrada que la
persona no tiene, abierta por su dirección, dice «Sin acceso» (BASE-F118). Abajo, el código QR para abrirlo en el móvil
(BASE-F132), «Mejorar plan» (solo el propietario) y «Gestionar en erplora.com». Las entradas van antes que el pie: si el
menú no tiene alto para las dos cosas, el código se pliega a una fila que lo enseña al tocarla. En una pantalla ancha
(un ordenador, una tableta en horizontal) el menú está fijo y nace recogido a sus iconos; el botón de la barra lo
despliega y lo recoge, y el dispositivo recuerda cómo se dejó (BASE-F140).

### «Mejorar plan»
Al pie del menú lateral, entre el código QR y «Gestionar en erplora.com». Abre la página del plan de este negocio en
erplora.com, en una pestaña nueva y ya dentro con su cuenta, sin volver a escribir la contraseña. Solo lo ve el
propietario, el único que cambia el plan en erplora.com, y solo en el navegador: en la app instalada no está.

### «Gestionar en erplora.com»
Al pie del menú lateral, justo debajo de «Mejorar plan» (si lo hay), con el icono de enlace externo; con el menú plegado a sus
iconos (escritorio), queda solo el icono, que dice «Gestionar en erplora.com» al pasar por encima. Abre este negocio en
el panel de erplora.com, ya dentro con su cuenta: en una pestaña nueva en el navegador y, en la app instalada, en el
navegador del dispositivo.
Solo lo tienen el propietario, el administrador y el encargado, y solo si entraron con su cuenta: nunca en una sesión
abierta con PIN o con la placa. No vende, así que también está en la app instalada, salvo en la de Google Play.

### El menú de usuario
Se abre tocando a la persona, arriba del menú lateral. Primero «Perfil» y, en una caja compartida de un negocio
que pide PIN, «Cambiar de usuario»; después, solo si se entró con la cuenta (nunca en una sesión de PIN), «Mi
cuenta», que abre esa página en erplora.com (en una pestaña nueva; en la app instalada, en el navegador del
dispositivo), «Soporte», la conversación con el soporte de ERPlora, sin salir del hub (BASE-F135), y «Reportar un
problema», que abre un formulario en una ventana para avisar de un fallo, también sin salir del hub (BASE-F108); al
final «Tema» (claro, oscuro o el del sistema), que se guarda en su perfil como el de «Mi perfil» (BASE-F64), y «Cerrar
sesión». Las tres salen también en la app instalada: ninguna vende nada.

### El aviso «Todavía no puedes facturar»
Mientras falta un paso que impide facturar, la campana lleva el aviso urgente «Todavía no puedes facturar», en
cualquier pantalla (también en el Inicio) y sin ocupar sitio en ninguna: «No se podrá emitir ningún tique ni factura
hasta que configures esto: Los datos de tu negocio.», con «Configurar los datos del negocio» y, si falta otro paso,
un segundo botón con el suyo («Configurar VeriFactu»). A quien no puede configurarlo le dice, sin botones, «Esto lo
tiene que configurar un administrador.». Se va solo en cuanto el paso queda hecho, en cualquier dispositivo.

### Apps
Desde «Apps» en el menú lateral. Tres pestañas abajo: «Mis apps» (las apps que el negocio tiene en marcha),
«Añadir apps» (todas las apps de ERPlora) y «De pago» (las que se contratan aparte). Arriba, cuántas apps tiene
activadas el negocio y cuántas de las que deja su plan ha elegido: «27 apps activadas · 17 de 20 de tu plan».
Cada pestaña, una tabla con su buscador, el embudo de filtros, el orden y «Columnas»: «App» (icono y
nombre), «Categoría», «Estado» y, para quien administra, «Activar», con su interruptor; en «Añadir apps» y «De pago»,
además «Descripción», «Precio» y «Viene con». En el teléfono quedan la app y su interruptor; lo demás, el estado
incluido, se ve al abrir la fila. El «⋮» ofrece «Abrir» y, cuando toca, «Reintentar», «Mejorar plan» o «Desactivar».
«De pago» y «Precio» solo salen si alguna app se contrata aparte; hoy ninguna: todas van en todos los planes.

#### La cuenta de apps y los avisos
Cuentan las de «Mis apps», también las que nacen activadas, como Impuestos, y las que llegaron con otra. Sin límite:
«27 apps activadas · Sin límite». También es sin límite un tope que las apps de ERPlora no alcanzan, porque nunca frena a
nadie: el de Starter, con menos apps que su tope, como lo dice erplora.com. Un negocio recién dado de alta: «1 app
activada · 0 de 20 de tu plan» (hub#1286).
El aviso del límite del plan y el de por qué no se ha cambiado una app flotan sobre la pantalla, sin mover la tabla;
mientras las apps elegidas llenan el plan, el contador ofrece «Mejorar plan» al propietario en el navegador.

### La pantalla de una app que no se abre
En la misma dirección de la pantalla de la app, el motivo: «Suscripción necesaria» o «Esta app no está
disponible en este negocio», con «Ir a Apps» (y «Mejorar plan» para el propietario, en el
navegador).

### Sin acceso
En la misma dirección de una pantalla que el rol de la persona no abre, un candado con «No tienes acceso a esta
pantalla» — «Tu rol en este negocio no la abre.», los nombres de quien puede darle acceso, cada uno con su avatar, y
«Ir al Inicio».

### Ajustes · Negocio
La segunda pestaña de las de abajo de «Ajustes» («General», «Negocio», «Impresión», «Campos» y «Datos y copias»). La
tarjeta «Tu negocio» enseña, sin campos que rellenar, «Nombre del negocio», «País», «Zona
horaria» (con el nombre con que se elige en erplora.com y la hora que es allí: «Canarias (hora de Europa
occidental) · 15:38»), «Moneda» e «Idioma del negocio», cada uno con una línea que dice para qué sirve. Debajo, dónde se cambian y, para el propietario y el administrador, «Cambiar en erplora.com» (en la app instalada, en el navegador del dispositivo; en la de Google Play no está). Más abajo,
la tarjeta «Logo», con el logo del negocio y cómo sale en el papel, y «Datos fiscales», que abre el emisor de
Facturación.

### Ajustes · Impresión
La pestaña «Impresión»: una sola fila, «Impresoras y tique», que abre la app Impresión.

### Ajustes · Campos
La pestaña «Campos»: los datos que tu negocio quiere guardar de sus fichas y que no traen, como la talla de un
cliente. En «Campos de» se elige de qué fichas; debajo, la tabla de sus campos («Nombre», «Tipo», «Obligatorio»,
«Orden» y «Activo»), con «Buscar campo…», filtros por tipo, obligatorio y activo, y «Añadir», «Editar» y «Eliminar».

### Ajustes · Datos y copias
La pestaña «Datos y copias» de «Ajustes», la última, tras «General», «Negocio», «Impresión» y «Campos». Arriba, un selector
con «Importar» (lo que se abre), «Exportar» y
«Restablecer»; lo elegido queda en el enlace, así que se puede compartir y Atrás sale de Ajustes.

- **Importar**: «Elige qué cargar», con «Subir desde archivo» y la tabla de las plantillas, con
  «Buscar plantillas»; cada una con su descripción, su país, su versión, lo que trae y «Usar plantilla». Después,
  «Revisa lo que trae» y el «Informe de la importación».
- **Exportar**: el nombre y el idioma del archivo, «¿Para qué es este archivo?», las apps con sus casillas
  «App» y «Datos», y «Exportar».
- **Restablecer**: «Deshacer una importación», con una fila por importación que se puede deshacer,
  «Restablecer el negocio», con lo que tiene cada sección, y «Copias de los datos», con las copias que se guardan
  y su «Descargar».

### Sistema · Uso y plan
Desde «Sistema» en el menú lateral, que solo tiene quien administra el negocio. Cuatro pestañas abajo: «Uso y plan»,
«Actualizaciones», «Eventos caídos» y «Registros»; se abre «Uso y plan»: su plan con «Mejorar plan» (para el
propietario), una línea
que dice si le alcanza o tiene que ampliar y por qué, «Lo que incluye tu plan», de lo más lleno a lo menos, con su barra,
y «Para tu información», con las cifras que ningún plan limita. En la app de ERPlora en Android, con los avisos del
dispositivo negados, la tarjeta «Los avisos están desactivados» los vuelve a activar.

### Sistema · Actualizaciones
«Qué te hemos actualizado»: la versión que corre y cuándo se publicó. El hub se actualiza solo cuando publicamos una
versión nueva, sin cortar el servicio: no hay nada que instalar.

### Sistema · Eventos caídos
Una tabla con una fila por aviso entre apps que agotó sus reintentos, la más reciente primero y por páginas, con
«Reenviar» y «Descartar» en la fila; arriba, «Reenviar todos».

### Sistema · Registros
«Registro de eventos»: la tabla «Hora», «Nivel» y «Evento» (en el móvil, la hora y el nivel; el evento, al abrir la fila), con «Buscar
evento…» y el filtro de nivel.

### Acceso
La entrada de una caja compartida, o de un dispositivo al que otra entrada le cerró la sesión, sin menú ni barra:
el logo, «Entra en tu negocio», el aviso de lo que pasó si lo hay y una tarjeta con dos pestañas, «PIN» (las
caras, el teclado y la placa) y «Cuenta» («Entrar con tu cuenta», que lleva a erplora.com). Al pie, «ERPlora ·
dispositivo de confianza»; arriba a la derecha, el cambio entre claro y oscuro.

### Crea tu PIN de acceso
Tras entrar con la cuenta en una caja: el teclado de círculos para elegir el PIN y repetirlo, y «Ahora no».

### Cambiar de usuario
Sobre la pantalla en curso, sin menú: «La venta sigue abierta. A partir de ahora queda a nombre de quien entre
aquí.», «¿Quién se pone?» con las caras, el teclado y «Cancelar».

### Mi perfil
Desde «Perfil» del menú de usuario. Arriba, la persona (cara, nombre y rol); debajo, «Datos de la cuenta» (con la
foto), «Preferencias» (idioma y apariencia: paleta, tema y tamaño de interfaz del 60 al 120%, por defecto 100%, que
guarda el dispositivo) y «PIN».

### Soporte
Desde «Soporte» del menú de usuario o con «Leer la respuesta» de la campana. La conversación con el soporte de ERPlora
ocupa toda la pantalla: los mensajes de la persona a la derecha, los de soporte a la izquierda con el nombre de quien
contesta, la hora de cada uno y el día encima de los suyos. Abajo, «Escribe un mensaje…», con el clip («Adjuntar
archivos») y el avión («Enviar»).

### Ajustes · General
Lo que se abre con «Ajustes» en el menú lateral: la primera pestaña de abajo, «General», con «Este dispositivo»
(en la app de ERPlora de un ordenador, también «Arrancar al iniciar sesión»), «Pinpad», para quien administra
«Dispositivos» y, al final, la tarjeta de la documentación de la API.

### Estamos preparando tu negocio
La página que sale en la dirección de un negocio que erplora.com aún está preparando; se actualiza sola.

### Archivos
Desde «Archivos» en el menú lateral; la ve todo el equipo. A la izquierda, «Carpetas»: el árbol de carpetas del
negocio, que empieza en «Archivos» (lo de arriba del todo), con la carpeta abierta resaltada; en una pantalla
estrecha, el árbol se pliega en el selector «Carpetas». A la derecha, «Buscar archivos…», «Lista» y «Cuadrícula» y,
para quien administra el negocio, «Nueva carpeta» y «Subir archivo» (solo su nube). Debajo, lo que hay en la carpeta abierta: pulsar
un archivo lo abre.

#### La carpeta abierta
Arriba, la ruta de la carpeta, con ⋮ al lado si la persona puede renombrar, mover o eliminar esa carpeta; «Espacio», con
lo usado y el límite del plan («{used} de {limit}») o «{used} en uso · Sin límite»; y lo que hay en la carpeta: primero las
carpetas y luego los archivos, cada uno con su icono, su nombre, su tamaño (en la lista, también cuándo cambió) y un ⋮ con
lo que la persona puede hacer: «Abrir» y «Descargar», solo en los archivos, «Renombrar», «Mover a…» y «Eliminar»; en
la carpeta que enseña una app, «Abrir», «Descargar» y la opción que lleva a su ficha («Abrir el gasto»). Una
carpeta con la que no puede hacer nada de eso no lleva ⋮. En la lista, cada nombre se lee entero, en las líneas que
necesite; en el móvil, el tamaño y la fecha van debajo del nombre, en gris. Pulsar un archivo lo abre en el visor, con su
nombre, «Descargar» y «Cerrar» («Ampliar» y «Reducir» en imágenes y PDF).

### Empleados · Personal
Lo que se abre con «Empleados» en el menú lateral: la primera pestaña de abajo, «Personal», con las plazas del plan,
«Invitar en erplora.com» para el propietario y el administrador (en la app instalada, en el navegador del dispositivo; en la de Google Play no está), «Las personas se invitan, se les cambia el rol y se quitan en
erplora.com, en «Miembros» del negocio.» y la tabla de personas (en el móvil, cada persona y su estado; lo demás, al abrir la fila). Las otras
pestañas: «Roles» y, solo para quien administra, «API keys» y «Aprobaciones»; cada una en la dirección, así que
«Atrás» sale de Empleados.

### Empleados · Roles
Los cinco roles de erplora.com y, debajo, los propios del negocio, con «Básico» o «Propio», cuántas personas los
tienen y cuántos permisos dan; uno propio con permisos nuevos lleva «Por revisar». Tocar uno abre «Qué permite». Quien
gestiona los roles tiene «Nuevo rol» arriba y, en cada fila, «Duplicar»; en los propios, también «Editar» y «Borrar»
en «⋮».

### Empleados · Roles · Qué permite
Un rol: cuántas personas lo tienen y, en un panel por app encendida, cada permiso con su frase
y si lo da («Permitido»), lo deja hacer con la aprobación de un responsable («Con aprobación») o no («No»). Es de solo
lectura, salvo uno propio para quien gestiona los roles, que ahí mismo le cambia el nombre, la descripción y lo que
permite, y pulsa «Guardar».

### Empleados · API keys
Las llaves con las que otro sistema llama a la API del negocio: «Nueva API key», la tabla de llaves y, al pie, el
enlace a la documentación de la API.

### Empleados · Aprobaciones
El registro, solo de lectura, de las acciones que pueden necesitar la aprobación de un responsable: quién la hizo y
quién se la aprobó, o que la hizo por su cuenta alguien a quien su rol se lo permite.

### Ficha de una persona
Desde una fila de **Empleados › Personal**, para quien administra, con el botón de volver: «Sus datos» (con «Abrir
en erplora.com»), «Rol en este negocio», «PIN» y «Placa».

### Hace falta una aprobación
Sobre la pantalla en la que se intentó la acción: qué se aprueba, «¿Quién lo aprueba?» con las caras y el teclado
(entero y sin desplazar en el móvil, la tableta y el escritorio), y «Cancelar».

### Documentación de la API
Con el botón de volver: cómo se llama a la API, «Descargar el fichero OpenAPI» y una sección por app con sus llamadas.

### Asistente
El panel que se abre con los destellos «Asistente» de la barra de arriba (en una pantalla estrecha, dentro de «⋮», junto a «Mis apps»), a la
derecha. En una tableta o un ordenador se queda al lado de la pantalla y la empuja, así que se sigue trabajando con él
abierto; en un móvil la tapa, sobre un velo oscuro. Arriba, «Asistente», «Nueva conversación» cuando ya hay una y la ×
«Cerrar». En medio, la conversación: vacía, los destellos, la frase de bienvenida y los atajos de la puesta en marcha;
luego, los mensajes, cada respuesta con sus botones «Ir a …», sus avisos y los recibos de lo que se hizo. Abajo, los
avisos del pie (sin conexión, los mensajes que quedan este mes, un plan sin asistente) y el cuadro «Escribe un
mensaje…» con «Adjuntar archivo» y «Enviar».

### Tarjeta de confirmación del asistente
Sale encima de todo, también con el panel cerrado, cuando el asistente quiere cambiar algo: «¿Ejecutar esta acción?»,
qué va a hacer, en qué app y con qué datos, y «Ejecutar» y «Cancelar» («Cancelar todo» cuando detrás esperan más). En
una acción peligrosa, cada dato en su línea y un cuadro para escribir lo que pide antes de «Ejecutar».

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | La fila de cómo está funcionando el negocio en gris, baldosas grises en «Mis apps» («Cargando tus apps…» para el lector de pantalla), la lista en gris, «Cargando widgets…» en el tablero, la cifra de cada panel en gris y «Cargando…» en «Actividad»; «Cargando…» en el pinpad, «Cargando tu perfil…» y «Cargando los dispositivos…». |
| Vacío | «Aquí aparecerán tus apps. Añade las que necesite tu negocio.»; sin pasos, la lista no sale; «Panel vacío. Pulsa ⋮ para añadir widgets.»; un panel sin datos, «Sin datos»; el panel de la campana, «Todo al día» y «No queda nada que requiera acción.»; «Todavía no ha entrado nadie desde ningún dispositivo.»; en «Cambiar de usuario», «Aquí nadie tiene PIN todavía: se pone en Mi perfil o en Empleados.». |
| Error | Cada zona falla por su cuenta: «No hemos podido comprobar cómo está funcionando tu negocio.» con «Reintentar», «No se han podido cargar tus apps. Recarga la página; si sigue fallando, vuelve a iniciar sesión.», «No se ha podido cargar lo que te falta por configurar» con «Reintentar», «No se han podido cargar los paneles» con «Reintentar», un panel con «No disponible» (nunca la cifra de antes), «No se han podido cargar las últimas ventas» con «Reintentar» y, en el panel de la campana, «No se pudieron cargar los avisos» con «Reintentar» o, si ya tenía avisos, «No se pudieron actualizar los avisos. Lo que ves puede no estar al día.» con los de antes. En el acceso: «No se pudo cargar el pinpad. Puedes entrar con tu cuenta.», «No se pudo cargar el perfil» con «Reintentar», «No se pudo cargar este dispositivo. Comprueba la conexión e inténtalo de nuevo.», «No se pudo cargar cómo pide el PIN el negocio. Comprueba la conexión e inténtalo de nuevo.» y «No se pudieron cargar los dispositivos. Comprueba la conexión e inténtalo de nuevo.». En la app de un ordenador, «No se pudo cambiar el ajuste de arranque al iniciar sesión.» (BASE-F120). |
| Reconectando | Sin conexión, las pantallas que se leen en vivo dicen «Reconectando…» en una franja arriba mientras la conexión se recupera: Archivos, Empleados (Personal, Roles y API keys), Inicio › Actividad, Apps, Sistema · Registros, Ajustes · Campos, las plantillas de Ajustes · Datos y copias, la ficha de una persona y la de un rol, Mi perfil, la documentación de la API, Cambiar de usuario y las pantallas de una app apagada o sin acceso. Lo pintado se queda y lo que aún no había llegado sigue «Cargando…»; al volver la conexión, la franja se va. |
| Sin permiso | Un paso que la persona no puede hacer: sin botón y «Esto lo tiene que configurar un administrador.». Un panel o un contador que no puede ver, no sale. En Ajustes, quien no administra ve «Este dispositivo» y «Pinpad» con los controles apagados («Solo un administrador puede cambiar cómo entra la gente en este dispositivo.», «Solo un administrador puede cambiar si se pregunta.»), salvo «Arrancar al iniciar sesión», que es del ordenador y no del negocio, y, en lugar de la lista, «Solo un administrador puede ver y quitar los dispositivos.». Una pantalla que su rol no abre, de una app o de la plataforma (como «Sistema»), abierta por su dirección: «Sin acceso» (BASE-F118). Lo que se intenta sin el permiso por otra puerta (la API, el asistente o una pantalla que seguía abierta cuando cambió su rol) se rechaza nombrando el permiso con lo que dice su interruptor en el rol, nunca con su nombre interno: «No tienes permiso para «Cobrar».»; uno que ninguna app nombra, «No tienes permiso para hacer esto.». |

En la pantalla Ajustes · Negocio:

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando los datos del negocio…». |
| Vacío | Una demo no tiene nombre ni país: esas filas dicen «—», y debajo, «Esta demo no tiene un negocio en erplora.com: sus datos no se cambian.». |
| Error | «No se pudieron cargar los datos del negocio» con «Nada ha cambiado. Comprueba la conexión y vuelve a intentarlo.» y «Reintentar»; nunca la tarjeta en blanco. |
| Sin permiso | Quien no administra el negocio lo ve igual, sin «Cambiar en erplora.com» y con «Solo el propietario o un administrador los cambian, en erplora.com.»; «Datos fiscales» no le sale a quien no puede escribir el emisor. |

En la pantalla Soporte:

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando la conversación…»; ya se puede escribir. |
| Vacío | «¿En qué podemos ayudarte?» y «Escríbenos aquí. Te contestará una persona, en este chat y por correo.». |
| Error | «No se ha podido cargar la conversación. Si sigue fallando, escríbenos a », con la dirección de soporte, y «Reintentar»; lo que ya se veía sigue ahí. Un mensaje que no sale, con su motivo encima del cuadro; lo escrito y sus archivos se quedan para enviarlos otra vez. |
| Sin permiso | Quien entró con un PIN o una placa no tiene la entrada en el menú; si abre su dirección, «Entra con tu cuenta de erplora.com para hablar con soporte.», sin cuadro donde escribir. |

En el panel del asistente:

| Estado | Qué ve la persona |
|---|---|
| Cargando | Tres puntos que se mueven en la burbuja del asistente hasta que llega el primer texto («El asistente está escribiendo» para el lector de pantalla). |
| Vacío | Los destellos, «Pregúntame por tus ventas, tu inventario o cualquier cosa de tu negocio.» (abierto desde la puesta en marcha, «Revisa la configuración de tu negocio. Elige una opción o escribe tu duda.») y los atajos. Una respuesta que acaba sin decir nada: «No he podido contestar a esto. Prueba a preguntarlo de otra forma.». |
| Error | En la burbuja, con su salida: «No se pudo contactar con el asistente. Comprueba la conexión y vuelve a intentarlo.», «El asistente no está disponible ahora mismo. Vuelve a intentarlo en unos minutos.» o «La respuesta se cortó.», con «Reintentar»; «El asistente no está disponible para este negocio: contacta con el soporte de ERPlora.», sin «Reintentar»; «Esta conversación es demasiado larga: empieza una nueva.» con «Nueva conversación»; «Tu sesión ha terminado. Vuelve a entrar para seguir hablando.» con «Volver a entrar». Sin Internet, en el pie, «Sin conexión: puedes escribir y enviar cuando vuelva.». |
| Sin permiso | Lo que la persona no puede hacer con sus botones, el asistente tampoco: no se le ofrece y, si lo intenta, el recibo dice «No se hizo, sin permiso: …». Con los mensajes del mes agotados, quien no es el propietario ve «Pídele al propietario del negocio que mejore el plan.» en lugar de «Mejorar plan»; en el negocio de ERPlora, que no tiene plan, nadie ve ninguna de las dos: «Este es el negocio de ERPlora: no tiene plan.». |

En la pantalla Ajustes · Campos:

| Estado | Qué ve la persona |
|---|---|
| Cargando | Las filas de la tabla en gris. |
| Vacío | «Sin campos personalizados.» o, con búsqueda o filtro, «Sin resultados»; sin ninguna app encendida que los admita, «Ninguna de tus apps admite campos personalizados». |
| Error | «No se pudieron cargar los campos personalizados» con «Reintentar». |
| Sin permiso | Quien no puede crear, cambiar y eliminar campos no tiene la pestaña «Campos»: su dirección le abre «General» (BASE-F48). |

En la pantalla Ajustes · Datos y copias:

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando plantillas…»; en «Exportar» y «Restablecer», las filas en gris. |
| Vacío | «Todavía no hay plantillas para tu negocio.», «Ninguna plantilla coincide con tu búsqueda.», «Este negocio no tiene ninguna app encendida que exportar.» y «No hay nada que restablecer: ninguna sección tiene datos.». |
| Error | «No se han podido cargar las plantillas ahora mismo. Puedes importar un archivo igualmente.» con «Reintentar»; «No se han podido cargar las apps de este negocio.» y «No se ha podido calcular lo que tiene cada sección.», con «Reintentar». |
| Sin permiso | Quien no administra el negocio no tiene la pestaña «Datos y copias»: su dirección le abre «General» (BASE-F48), y la tarjeta de plantillas del Inicio no sale. Un administrador, en «Restablecer», deshace importaciones y, en lugar de «Restablecer el negocio» y «Copias de los datos», lee «Solo el propietario del negocio puede restablecerlo o descargar las copias de sus datos.». |

En la pantalla Archivos:

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando archivos…»; en el visor, «Abriendo el archivo…». |
| Vacío | «Sin archivos» y, a quien administra el negocio, «Sube un archivo o arrástralo aquí.»; una búsqueda sin resultados, «Ningún archivo de esta carpeta coincide con «{search}».». |
| Error | «No se pudieron cargar los archivos» con el motivo y «Reintentar», nunca «Sin archivos»; en el visor, «No se pudo abrir el archivo» con «No llegó el contenido del archivo. Revisa la conexión e inténtalo de nuevo.». |
| Sin permiso | Quien no administra el negocio ve, abre y descarga, sin «Nueva carpeta», «Subir archivo», «Renombrar», «Mover a…» ni «Eliminar». |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| BASE-F01 | Ver lo que le falta por configurar al negocio | hecho |
| BASE-F02 | Ver el negocio de un vistazo al entrar | hecho |
| BASE-F03 | Ir a configurar desde «Termina de configurar tu negocio» | hecho |
| BASE-F04 | Ver qué pasos de la lista tiene que configurar un administrador | hecho |
| BASE-F05 | Abrir una app desde «Mis apps» | hecho |
| BASE-F06 | Ver los paneles de las apps en Inicio | hecho |
| BASE-F07 | Personalizar el tablero de paneles | hecho |
| BASE-F08 | Mantener los paneles al día sin recargar | hecho |
| BASE-F09 | Consultar la actividad reciente | hecho |
| BASE-F10 | Ver en la campana los avisos entre apps que no se entregaron | hecho |
| BASE-F11 | Ir a erplora.com a gestionar o mejorar el plan | hecho |
| BASE-F12 | Pedirle al asistente que repase la configuración | hecho |
| BASE-F13 | Cambiar de rol o salir del negocio con el hub abierto | hecho |
| BASE-F14 | Ver las apps del negocio | hecho |
| BASE-F15 | Abrir una app desde Apps | hecho |
| BASE-F16 | Buscar una app en el catálogo | hecho |
| BASE-F17 | Saber cuánto cuesta una app antes de tenerla | hecho |
| BASE-F18 | Activar una app | hecho |
| BASE-F19 | Saber qué más viene con una app | hecho |
| BASE-F20 | Intentar usar una app que necesita suscripción | hecho |
| BASE-F21 | Ver por qué no se ha podido activar una app y reintentarlo | hecho |
| BASE-F22 | Seguir la activación de una app mientras se navega | hecho |
| BASE-F23 | Desactivar una app | hecho |
| BASE-F24 | Volver a activar una app | hecho |
| BASE-F25 | Ver que una app se niega a desactivarse | hecho |
| BASE-F26 | Entender por qué una app no se abre | hecho |
| BASE-F27 | Ver una app de pago bloqueada | hecho |
| BASE-F29 | Elegir una plantilla del catálogo para importar | hecho |
| BASE-F30 | Subir un fichero para importar | hecho |
| BASE-F31 | Revisar y cargar lo que trae el fichero | hecho |
| BASE-F32 | Leer el informe de la importación | hecho |
| BASE-F33 | Volver al informe de una importación que no entró entera y reintentar | hecho |
| BASE-F34 | Deshacer una importación | hecho |
| BASE-F35 | Exportar una copia de seguridad o una plantilla | hecho |
| BASE-F36 | Elegir qué apps, datos y tablas viajan en la exportación | hecho |
| BASE-F37 | Restablecer el negocio por secciones | hecho |
| BASE-F38 | Ver Inicio al día después de importar una plantilla | hecho |
| BASE-F39 | Abrir Sistema y moverse por sus pestañas | hecho |
| BASE-F40 | Ver lo que usa el negocio y si tiene que ampliar el plan | hecho |
| BASE-F41 | Saber qué versión corre y cuándo se actualizó | hecho |
| BASE-F42 | Ver el registro de sucesos del sistema | hecho |
| BASE-F43 | Ver los eventos caídos | hecho |
| BASE-F44 | Reenviar un evento caído | hecho |
| BASE-F45 | Reenviar todos los eventos caídos | hecho |
| BASE-F46 | Descartar un evento caído | hecho |
| BASE-F47 | Informar de un error de la pantalla sin que nadie lo pida | hecho |
| BASE-F48 | Abrir Ajustes y moverse por sus pestañas | hecho |
| BASE-F49 | Ver el país del negocio | hecho |
| BASE-F50 | Ver la moneda del negocio | hecho |
| BASE-F51 | Cambiar el idioma del negocio en erplora.com | hecho |
| BASE-F52 | Entrar con la cuenta de erplora.com | hecho |
| BASE-F53 | Entrar desde el panel de erplora.com sin volver a teclear la contraseña | hecho |
| BASE-F54 | Elegir el PIN la primera vez que se entra en una caja | hecho |
| BASE-F55 | Entrar con PIN | hecho |
| BASE-F56 | Entrar pasando la placa | hecho |
| BASE-F57 | Perder la sesión porque se abrió en otro dispositivo | hecho |
| BASE-F58 | La sesión termina mientras se trabaja | hecho |
| BASE-F59 | Cerrar la sesión de una caja que nadie toca | hecho |
| BASE-F60 | Cambiar de usuario sin perder la venta | hecho |
| BASE-F61 | Cerrar sesión | hecho |
| BASE-F62 | Decidir si este dispositivo es compartido o personal | hecho |
| BASE-F63 | Abrir un hub que todavía no está dado de alta | hecho |
| BASE-F64 | Cambiar mis datos, foto, idioma y apariencia | hecho |
| BASE-F65 | Cambiar mi PIN desde Mi perfil | hecho |
| BASE-F66 | Elegir cuántos dígitos tiene el PIN del negocio | hecho |
| BASE-F67 | Decidir si se pide PIN en la caja y cuándo se vuelve a pedir | hecho |
| BASE-F68 | Ver los dispositivos en los que se ha entrado | hecho |
| BASE-F69 | Ponerle nombre a un dispositivo | hecho |
| BASE-F70 | Quitar un dispositivo que se ha perdido | hecho |
| BASE-F71 | Quitar de golpe los dispositivos que nadie usa | hecho |
| BASE-F72 | Ver los archivos del negocio | hecho |
| BASE-F73 | Subir archivos y crear carpetas | hecho |
| BASE-F74 | Previsualizar y descargar un archivo | hecho |
| BASE-F75 | Mover y renombrar un archivo o una carpeta | hecho |
| BASE-F76 | Borrar un archivo o una carpeta | hecho |
| BASE-F77 | Llegar al tope de personas del plan | hecho |
| BASE-F78 | Retirar el PIN a una persona | hecho |
| BASE-F79 | Dar de alta la placa de una persona | hecho |
| BASE-F80 | Reincorporar a una persona que salió del negocio | hecho |
| BASE-F81 | Entender cómo entra cada persona | hecho |
| BASE-F82 | Ver los roles del negocio y lo que permite cada uno | hecho |
| BASE-F83 | Asignar un rol básico a una persona | hecho |
| BASE-F84 | Aprobar con el PIN de un responsable | hecho |
| BASE-F85 | Consultar quién aprobó qué | hecho |
| BASE-F86 | Crear una llave de API y copiar su token | hecho |
| BASE-F87 | Rotar una llave de API | hecho |
| BASE-F88 | Revocar una llave de API | hecho |
| BASE-F89 | Ver las llaves de API y qué puede cada una | hecho |
| BASE-F90 | Consultar la documentación de la API | hecho |
| BASE-F91 | Mostrar u ocultar la documentación de la API | hecho |
| BASE-F92 | Abrir y cerrar el panel del asistente | hecho |
| BASE-F93 | Preguntar al asistente y leer cómo escribe | hecho |
| BASE-F94 | Adjuntar un archivo | hecho |
| BASE-F95 | Leer la respuesta: texto, listas, tablas y enlaces | hecho |
| BASE-F96 | Ir a una pantalla desde una respuesta | hecho |
| BASE-F97 | Confirmar una acción antes de que se ejecute | hecho |
| BASE-F98 | Acciones peligrosas: escribir para confirmar, o no desde el chat | hecho |
| BASE-F99 | Comprobar lo que dice el asistente contra lo que de verdad hizo | hecho |
| BASE-F100 | Lo que el asistente puede hacer según quién pregunta: permisos y PIN de un responsable | hecho |
| BASE-F101 | Pedirle varias cosas seguidas | hecho |
| BASE-F102 | La conversación: qué se guarda, dónde y cuándo se borra | hecho |
| BASE-F103 | El asistente en la puesta en marcha | hecho |
| BASE-F104 | Ver el plan del asistente, el límite de uso y ampliarlo | hecho |
| BASE-F105 | Informar de una respuesta mala | hecho |
| BASE-F106 | El asistente sin conexión, con el servicio caído o sin plan | hecho |
| BASE-F107 | Pasar la QA maestra del Hub | hecho |
| BASE-F108 | Reportar un problema a soporte | hecho |
| BASE-F109 | Borrar un negocio eliminado pasados sus 90 días | hecho |
| BASE-F110 | Abrir la web del negocio por su dominio propio | hecho |
| BASE-F111 | Esperar a la base de datos cuando se corta un momento | hecho |
| BASE-F112 | Guardar un archivo descargado dentro de la app | hecho |
| BASE-F113 | Seguir avisando con la pantalla apagada (app de Android) | hecho |
| BASE-F114 | Devolver un negocio a un momento pasado desde el admin de Hubs | hecho |
| BASE-F115 | Ver la ayuda de la pantalla en la que se está | hecho |
| BASE-F116 | Leer las novedades de ERPlora | hecho |
| BASE-F117 | Ver en la campana que el plan tiene una factura sin pagar | hecho |
| BASE-F118 | Abrir una pantalla sin permiso: «Sin acceso» y a quién pedirlo | hecho |
| BASE-F119 | Lo que se ve según los permisos de dato | hecho |
| BASE-F120 | Arrancar ERPlora al iniciar sesión en el ordenador | hecho |
| BASE-F125 | Una llave deja de servir si su creador ya no puede | hecho |
| BASE-F126 | Encender o apagar el acceso de soporte de ERPlora | hecho |
| BASE-F127 | Crear un rol propio a partir de otro | hecho |
| BASE-F128 | Ajustar lo que permite un rol propio | hecho |
| BASE-F129 | Borrar un rol propio | hecho |
| BASE-F130 | Dar un rol propio a una persona | hecho |
| BASE-F131 | Ver en la campana los roles por revisar | hecho |
| BASE-F132 | Abrir el Hub en el móvil con el código del menú lateral | hecho |
| BASE-F133 | Volver a activar los avisos de este dispositivo (app de Android) | hecho |
| BASE-F134 | Poner el logo del negocio | hecho |
| BASE-F135 | Hablar con soporte por el chat | hecho |
| BASE-F136 | Ver los documentos de una app en Archivos | hecho |
| BASE-F137 | Retirar la placa de una persona | hecho |
| BASE-F138 | Descargar una lista en Excel, PDF o CSV | hecho |
| BASE-F139 | Ver en la campana que hay una versión nueva de la app de Google Play y actualizarla | parcial — falta comprobarlo en una tableta con la app instalada desde Google Play |
| BASE-F140 | Recoger y desplegar el menú lateral | hecho |
| BASE-F141 | Ver, descargar e imprimir la tarjeta de un QR | hecho |
| BASE-F142 | Elegir de dónde viene un archivo en Android | hecho |
| BASE-F143 | Irse de la página del navegador con cambios sin guardar | hecho |
| BASE-F144 | Abrir el asistente que trabaja desde el navegador | hecho |
| BASE-F145 | Añadir a las fichas los campos propios del negocio | hecho |

### BASE-F01 Ver lo que le falta por configurar al negocio
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Resumen, El aviso «Todavía no puedes facturar»
Pasos:
  1. Entra en el Inicio. En «Termina de configurar tu negocio» ve cuántos pasos lleva hechos y una barra.
  2. Debajo, los pasos que faltan: primero los que impiden facturar («Necesario para facturar», en rojo) y
     luego los «Importante», cada grupo en el orden que fijan las apps, también en una pantalla estrecha, donde
     solo caben dos filas. Los «Recomendado» salen plegados solo si no queda otra cosa. «Ver todo» enseña todos los pasos,
     también los hechos, en el orden que fijan las apps.
  3. Los de la plataforma son «Tus apps» (encender al menos una app de negocio: «Configurar» lleva a **Apps**, a
     «Añadir apps»; Impuestos, con la que nace todo negocio, no cuenta, porque con ella sola no hay nada que vender ni
     que facturar) y «Tu equipo» (añadir a las personas que trabajan contigo); el resto los trae cada app encendida.
  4. Además, por cada app obligatoria en el país del negocio que está desactivada, un paso «Importante» de la
     plataforma: «Activa VeriFactu» con «Es obligatoria para los negocios de España.» (VeriFactu, en España) o «Activa
     Impuestos» con el país del negocio (Impuestos, en todos). Solo lo ve quien administra el negocio, que es quien
     activa apps; «Configurar» lleva a **Apps**, a «Añadir apps». En cuanto la activa, el paso se va solo y llegan los
     de la propia app («Configura VeriFactu», «Tus impuestos»). Un negocio de otro país no ve el de VeriFactu. Un
     negocio recién dado de alta no ve «Activa Impuestos», porque nace con ella activada; en España sí ve «Activa
     VeriFactu»: VeriFactu nunca se activa sola.
  5. Un paso que solo vale para otro país, o que la persona no puede ver, no sale. Un negocio sin país (una demo, el de
     ERPlora) cuenta como España, el mercado de ERPlora: ve los pasos de España y ninguno de otro país. Un paso cuya
     comprobación falla tampoco sale: nunca se da por hecho ni por pendiente lo que no se pudo comprobar.
  6. Mientras falta un paso «Necesario para facturar», la campana lleva el aviso «Todavía no puedes facturar», con
     el botón de ese paso («Configurar los datos del negocio»), en cualquier pantalla.
  7. Cuando otra persona completa un paso en otro dispositivo, o activa una app, la lista se pone al día sola.
Entra: los pasos que declara cada app encendida, con su comprobación, su país, su permiso y su pantalla; y los
países donde cada app dice que es obligatoria.
Sale: nada guardado.
Si falla: «No se ha podido cargar lo que te falta por configurar» con «Reintentar». Un paso que es cosa
nuestra (no hay ninguna app de negocio que encender) sale como «Todavía no disponible» con «Esto es cosa
nuestra: por tu parte no hay nada que hacer aún. Estamos en ello.».
Implicados: INVENTORY-F28, BASE-F24, BASE-F25, VERIFACTU-F01, TAX-F17, BASE-F14

### BASE-F02 Ver el negocio de un vistazo al entrar
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Resumen
Pasos:
  1. Tras entrar se abre el Inicio (también desde «Inicio» en el menú lateral).
  2. Arriba, el nombre del negocio (el de erplora.com) y «Hoy» con la fecha larga del negocio, en su zona horaria
     aunque el dispositivo esté en otra, en el idioma de la aplicación; mientras el negocio no tiene nombre, «Buenos días», «Buenas tardes» o «Buenas noches». La fecha y
     el saludo cambian solos al pasar de día o de franja, aunque la aplicación lleve días abierta sin recargarse.
  3. Para quien administra el negocio, bajo el saludo, una fila con cómo está lo que el negocio necesita para
     trabajar y «Ver sistema», que lleva a Sistema. Cada app encendida que la persona puede ver dice lo suyo en una
     etiqueta de color: verde lo que funciona, ámbar lo que hay que arreglar y gris lo que no se pudo comprobar. Con
     Impresión, «Impresora lista» si el dispositivo que saca los tiques ha dado señales en el último minuto y medio y
     su impresora contesta, «Impresora sin conectar» si está dado de alta pero no responde o su impresora no contesta,
     o «Impresora sin configurar» si no hay ninguno;
     las dos últimas con «Configurar la impresión», que abre Impresión. Con la Bandeja de WhatsApp, «WhatsApp
     conectado», «Hay que volver a conectar WhatsApp» si WhatsApp lo pide, o «WhatsApp sin conectar» si no hay número
     conectado; las dos últimas con «Conectar WhatsApp», que abre los ajustes de la Bandeja. La fila se vuelve a
     comprobar cada vez que se vuelve al Inicio. Sin ninguna app encendida que diga cómo está, no hay fila. Quien no
     administra el negocio no la ve.
  4. Debajo, en este orden: «Empieza con un negocio como el tuyo» (solo mientras el negocio está vacío y
     para quien lo administra), «Mis apps», «Termina de configurar tu negocio» y el tablero de
     paneles.
  5. Al cambiar el idioma de la interfaz, los nombres de «Mis apps» y los textos del checklist cambian en el
     sitio, sin recargar ni reabrir la aplicación.
  6. Abajo, dos pestañas: «Resumen» (lo anterior) y «Actividad».
Entra: el nombre del negocio, la fecha del dispositivo y lo que cada app encendida dice de sí misma.
Sale: nada guardado.
Si falla: una zona que no carga no tumba las demás; cada una dice lo suyo. En el móvil las zonas se
apilan y «Mis apps» se pliega. Lo que no se pudo comprobar sale en neutro, nunca como listo y sin botón,
porque no es tarea de quien mira: «No hemos podido comprobar la impresora», «No hemos podido comprobar WhatsApp». Si
no se puede leer la fila entera: «No hemos podido comprobar cómo está funcionando tu negocio.» con «Reintentar».
Implicados: PRINTING-F21, WHATSAPP_INBOX-F01, WHATSAPP_INBOX-F02, BASE-F38

### BASE-F03 Ir a configurar desde «Termina de configurar tu negocio»
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Inicio · Resumen
Pasos:
  1. En «Termina de configurar tu negocio», un paso pendiente que la persona puede hacer lleva
     «Configurar».
  2. Pulsa «Configurar»: se abre la pantalla de la app que completa ese paso.
  3. Al volver al Inicio, la lista ya cuenta el paso como hecho si se completó.
  4. Mientras el negocio está vacío, quien lo administra empieza más arriba, en «Empieza con un negocio como el
     tuyo», con las plantillas en el idioma del negocio: «Ver todas las plantillas» abre «Datos y copias», donde se
     carga una plantilla o una copia.
Entra: la pantalla que cada paso declara.
Sale: nada desde aquí.
Si falla: mientras esa pantalla no existe en el hub, el paso sale sin «Configurar» (un botón que lleva a
«no encontrado» es peor que ninguno).
Implicados: BASE-F38

### BASE-F04 Ver qué pasos de la lista tiene que configurar un administrador
Estado: hecho
Actor: responsable, empleado
Pantalla: Inicio · Resumen, El aviso «Todavía no puedes facturar»
Pasos:
  1. Un paso que impide facturar y que esta persona no puede hacer sigue en su lista, con su etiqueta
     «Necesario para facturar», y en el aviso «Todavía no puedes facturar» de la campana.
  2. No lleva «Configurar»: dice «Esto lo tiene que configurar un administrador.».
  3. Los pasos que no impiden facturar y que esta persona no puede hacer no salen en su lista.
Entra: los permisos de la persona en este negocio.
Sale: nada.
Si falla: si no se puede comprobar ese paso, no sale.
Implicados: ninguno

### BASE-F05 Abrir una app desde «Mis apps»
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Resumen, la barra de arriba de cualquier pantalla
Pasos:
  1. En «Mis apps», una baldosa por app que esta persona puede abrir, con su icono y su nombre (si no
     cabe, el nombre entero sale al pasar por encima). Una app sale si su rol le deja abrir al menos una de sus
     pantallas. Un empleado tiene las de su trabajo diario: Ventas / TPV, Caja, Mesas, Cocina, Reservas, Reservas
     online, Citas, Clientes, Inventario, Facturación, VeriFactu, Servicios, Personal, Control horario, Tareas
     y la Bandeja de WhatsApp, y Automatizaciones para contestar lo que le pregunta una automatización.
     Las que configuran el negocio (Impuestos, Tarifas, Suplementos, Menús y combos, Horarios, Impresión y
     Página web) son de quien las gestiona: el empleado no las tiene, aunque el TPV y el asistente sigan usando lo que
     leen de ellas. Página web la abre también el responsable, que no la cambia: comparte su dirección y su QR.
  2. Las más abiertas en este navegador van primero.
  3. Toca una baldosa: se abre la primera pantalla de la app que la persona puede abrir. Una app que se está
     encendiendo dice «Activando…» y no abre nada.
  4. En una pantalla estrecha (el móvil, o la tableta con el panel del asistente abierto), con seis apps o más, se ven
     las cuatro primeras y «Ver todas las apps», que enseña el resto. «Añadir apps», la última, lleva a Apps, a
     «Añadir apps», donde están las apps apagadas para encenderlas.
  5. Para salir de una app, la flecha atrás de la barra: está en todas las pantallas salvo el Inicio, también en la
     pantalla principal de cada app, siempre en el extremo izquierdo de la barra y solo con su icono (su nombre,
     «Atrás», al pasar por encima y para el lector de pantalla); en la tableta y el móvil, la hamburguesa del menú va
     a su lado. Vuelve a la pantalla desde la que se bajó; si se llegó de otra forma (un enlace, una recarga, el menú
     lateral o «Mis apps»), va a la pantalla de la que cuelga: de una ficha, a su lista, y de la pantalla principal
     de una app, al Inicio. En una pantalla con cambios sin guardar (unos ajustes, una ficha o un editor con su
     «Guardar» sin pulsar), la flecha pregunta antes «¿Descartar los cambios?» («Lo que has cambiado en esta pantalla
     no se ha guardado.»): «Seguir editando» se queda con lo cambiado y «Descartar cambios» sale. Lo mismo pregunta
     cualquier otra salida de esa pantalla (el menú lateral, «Mis apps», un enlace, una pestaña de la barra de abajo);
     tras «Seguir editando», la barra de abajo sigue marcando la pestaña de la pantalla y la siguiente salida vuelve a
     preguntar. Sin cambios, sale al momento.
     También sale «Mis apps» en la barra: la hoja empieza por «Inicio», que vuelve al Inicio, y sigue con las apps;
     tocar una la abre. Una palabra que no cabe en su baldosa, como «Automatizaciones», sigue debajo con un guion.
     «Inicio» está ahí aunque la lista aún cargue, esté vacía o no se haya podido leer. La hoja cabe siempre en la
     página, con su título y su «×» a la vista, también en el Chrome de una tableta o de un móvil con la barra de
     direcciones y con el tamaño de la interfaz al 120 %; las apps que no caben se desplazan dentro de la hoja.
  6. En la aplicación de Android, el botón atrás del móvil cierra primero lo que haya abierto encima (una ventana, una
     hoja, el menú o el panel del asistente); una ventana que no se puede cerrar así se queda, y una de alta, de edición o de anulación con algo
     escrito sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando», o atrás otra vez, la deja como
     estaba, y «Descartar cambios» la cierra. Esas mismas ventanas hacen la misma pregunta al pulsar «Cancelar»,
     «Cerrar», la «×» o Escape y al tocar fuera, en el móvil y en el ordenador, y sin nada escrito se cierran sin
     preguntar. Sin nada abierto, hace lo mismo que la flecha atrás de la barra, también su pregunta en una pantalla
     con cambios sin guardar (en la pantalla principal de una app, vuelve al Inicio, también si se llegó a ella por un
     enlace), y en el Inicio deja la aplicación en segundo plano.
  7. En el navegador (el Chrome de una tableta o de un móvil, o la flecha atrás del ordenador), el Atrás con una
     ventana o una hoja abierta encima hace lo mismo: la pantalla de debajo no se mueve, la ventana con algo escrito sin
     guardar pregunta antes «¿Descartar los cambios?» («Seguir editando», o atrás otra vez, la deja como estaba, y
     «Descartar cambios» cierra solo la ventana) y sin nada escrito se cierra. También cierra, de una en una, lo que la
     propia pantalla tiene abierto encima: el menú lateral, el cajón de la cuenta, el buscador de productos y «Cuentas
     abiertas» en el TPV, o el panel de filtros de una lista. Vale igual en la primera pantalla que se abre (un marcador,
     un enlace o un QR) y en las páginas de los clientes. El panel del asistente lo cierra solo en
     un móvil. Sin nada abierto, una pantalla con cambios sin guardar pregunta cada vez, como con la flecha, y su
     dirección no cambia hasta «Descartar cambios»; sin cambios, vuelve a la pantalla anterior.
Entra: las apps del menú de la persona (las mismas del botón «Mis apps» de la barra).
Sale: cuántas veces se abre cada app en este navegador (solo para ordenar).
Si falla: mientras carga, baldosas grises y «Cargando tus apps…» para el lector de pantalla. Sin apps:
«Aquí aparecerán tus apps. Añade las que necesite tu negocio.». Si no se pudo leer la lista: «No se han
podido cargar tus apps. Recarga la página; si sigue fallando, vuelve a iniciar sesión.», nunca que no
hay apps. En una aplicación de Android antigua, que aún no sabe quedarse en segundo plano, el botón atrás
vuelve a ser el del sistema. Tras una actualización de ERPlora, una pantalla que esa pestaña aún no había abierto
se abre igual (desde una baldosa, «Mis apps», el menú o cualquier botón), en una carga nueva de la página, que ya
trae la versión nueva; nunca se queda el toque sin hacer nada. Mientras se publica la versión nueva, esa carga puede
no recibir alguno de los ficheros con los que arranca: entonces vuelve a cargarse sola, una vez, y si sigue sin poder
dice «ERPlora no ha podido cargar. Puede que se esté actualizando o que se haya cortado la conexión: vuelve a intentarlo
en un momento.», con «Reintentar», que la vuelve a cargar; antes de cada carga vuelve a pedir al servidor los ficheros
que no llegaron, saltándose lo que guardó el navegador, y así la abre en cuanto la versión nueva ya está, también en el
Safari de un iPhone o un iPad. Nunca se queda la pantalla en blanco. Si el servidor no
responde (sin conexión o con la red
inestable), la persona se queda donde estaba y un aviso dice «No se ha podido abrir Reservas. Comprueba la conexión e
inténtalo de nuevo.» («esa página» si la pantalla no es de una app), con «Reintentar», que vuelve a probar y la abre
en cuanto el servidor responde. Si lo que no se abrió era una pestaña de la barra de abajo, la barra sigue marcando la
pestaña de la pantalla que se ve, y tocar otra vez la otra la abre en cuanto hay conexión.
Lo mismo con lo que una pantalla carga aparte de otra app o de la plataforma al usarlo (la fila de la propina en
«Cobrar», un panel del Inicio, una tarjeta de «Uso y plan», un bloque de la ficha del cliente, la ventana para abrir la
caja desde el cobro, «Archivos del Hub» en el selector de archivos): si tras una actualización no llega, la página se
vuelve a cargar sola, ya con la versión nueva, en la misma pantalla y sin perder la cuenta abierta del TPV; nunca falta
sin más. La página se recarga sola una vez por cada pieza: si después sigue sin llegar, no se recarga otra vez. Si el
servidor no responde, o si la fila de la propina sigue sin llegar tras la recarga, la hoja «Cobrar» lo dice con «Reintentar».
Implicados: INVENTORY-F01, INVENTORY-F02, SALE-F35, TABLE-F01, KITCHEN-F01, CUSTOMER-F01, RESERVATION-F06, APPOINTMENT-F01, STAFF-F01, SERVICE-F01, ATTENDANCE-F08, CASH_REGISTER-F02, COMBO-F02, INVENTORY-F06, MODIFIER-F02, PRICING-F02, INVOICE-F03, PRINTING-F03, SCHEDULE-F04, TASK-F01, TAX-F02, WHATSAPP_INBOX-F29, BASE-F86, ONLINE_BOOKING-F05, PRINTING-F14, RESERVATION-F09, SERVICE-F17, VERIFACTU-F30, BASE-F73, BASE-F75, INVENTORY-F09, TASK-F09, TASK-F10, TASK-F13, CUSTOMER-F18, KITCHEN-F22, BASE-F46, BASE-F92

### BASE-F06 Ver los paneles de las apps en Inicio
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Resumen
Pasos:
  1. Bajo la lista está el tablero, con sus paneles desde que se abre el Inicio («Cargando widgets…» solo mientras
     no se sabe cuáles le tocan).
  2. Cada panel es una tarjeta con su título e icono: una cifra (con lo que cuenta bajo el título, si su app lo
     dice), una lista con barras, una cronología, un gráfico o un trozo de la pantalla de su app, con sus textos en
     el idioma de quien mira. Cada cifra lleva el color de su medida, el mismo en todas las pantallas: ventas,
     tickets e inventario, cada una el suyo. Las primeras cifras del tablero que tienen color van en una fila de
     color, una por color y de dos a cuatro, en el sitio de la primera de ellas: lo que va antes en el orden elegido
     queda encima de la fila (de entrada, los ingresos del mes); las demás van en una tarjeta clara con
     el color en su icono, en el orden elegido. En el teléfono las cifras van de dos en dos. Una cifra con un estado que vigilar (la cola
     de contingencia de VeriFactu cuando algo espera o ya ha fallado) lo dice en una etiqueta naranja o roja con
     icono, sin cambiar el color de la cifra. En una lista con barras, cada barra mide lo grande que es su cifra frente a la mayor
     de la lista, sea del signo que sea; una cifra negativa, como un descuadre de caja en el que faltó dinero o
     un producto con existencias por debajo de cero, sale en rojo y con su signo (-0,40 €), y las demás
     conservan el color del panel o, si su app da un color a cada fila, el de la suya. El rojo de una cifra
     negativa gana siempre al color de su fila. El nombre de cada fila se lee entero, en varias líneas si no cabe
     en una, como el de un producto largo en un teléfono.
  3. En un gráfico de días, cada barra lleva debajo su día de la semana (o su fecha, si abarca más de una
     semana) y encima salen el día y su importe: los de la última barra hasta que tocas otra. Un día por debajo
     de cero tiene su barra tan alta como su cifra, en rojo; los demás conservan su color.
  4. En una cronología, cada entrada dice cuándo pasó, en la hora del dispositivo: solo la hora si fue hoy
     (9:15); si fue ayer, Ayer delante (Ayer 18:10); si no, la fecha corta con la hora (20 oct, 18:10), con
     el año si es de otro. Al dejar el puntero encima sale la fecha entera. Con el Inicio abierto, lo de hoy
     pasa a ayer al cambiar el día.
  5. De entrada salen los que cada app marca como recomendados para el sector del negocio.
  6. Solo salen los paneles de las apps encendidas que esta persona puede ver, y no sale ninguno cuya cifra es un
     dato que su rol no ve.
Entra: los paneles que declara cada app encendida; los datos de cada uno, pedidos con los permisos de
quien mira.
Sale: nada guardado en el hub.
Si falla: un panel sin datos dice «Sin datos» (una cifra, con una raya en su sitio); una cifra cuyos datos no se
pueden leer dice «No se pudo cargar» con «Reintentar», que la vuelve a pedir, y cualquier otro panel, «No
disponible»: nunca una cifra vieja o inventada. Una fila de una lista con barras (o un día de un gráfico) que no tiene cifra,
como una sesión de caja cerrada sin recuento, sale con una raya (—) y sin barra, nunca como un cero; un cero
de verdad sí sale como cero (0,00 €). Si no se puede leer el tablero: «No se han podido cargar los paneles»
con «Reintentar».
Implicados: BASE-F119

### BASE-F07 Personalizar el tablero de paneles
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Resumen
Pasos:
  1. Pulsa ⋮ («Personalizar panel») sobre el tablero.
  2. En «Empezar desde un preset», «Recomendado» vuelve a los paneles recomendados.
  3. En «Activos · arrastra para reordenar» ordena o quita; en «Disponibles» añade.
  4. «Cerrar» deja el tablero como quedó.
Entra: los paneles que esta persona puede poner.
Sale: el tablero elegido, guardado en este navegador: lo comparten las personas que usan este dispositivo
y no viaja a otro.
Si falla: un panel guardado cuya app se apagó desaparece del tablero sin aviso. Sin ninguna app que
ofrezca paneles: «Ninguna app activa ofrece widgets todavía.».
Implicados: REPORTS-F13, SALE-F28, BASE-F119

### BASE-F08 Mantener los paneles al día sin recargar
Estado: hecho
Actor: sistema
Pantalla: Inicio · Resumen
Pasos:
  1. Cada panel dice qué avisos de su app lo cambian (una venta, un movimiento de caja, un recuento).
  2. Cuando pasa uno de esos avisos en cualquier dispositivo del negocio, el panel recibe sus datos nuevos
     solo, sin vaciarse mientras tanto.
  3. Un panel cuyos datos no se siguen en vivo se pinta una vez al entrar y no se mueve hasta volver a
     cargar el Inicio.
  4. A medianoche, en la hora del negocio, el Hub vuelve a pedir los datos de todo lo que está abierto, en el
     Inicio y en cualquier otra pantalla: lo que dice «hoy» (las ventas del día, lo que vence o ya venció,
     quién falta hoy, las horas de hoy) pasa solo al día nuevo, aunque la aplicación lleve días abierta.
Entra: los avisos del negocio que declara cada panel.
Sale: nada guardado.
Si falla: si los datos nuevos no llegan, el panel dice «No disponible» (una cifra, «No se pudo cargar» con
«Reintentar»), no el valor de antes; cuando vuelve la conexión, se pone al día solo.
Implicados: SALE-F28

### BASE-F09 Consultar la actividad reciente
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Actividad
Pasos:
  1. En el Inicio, pestaña «Actividad».
  2. «Cargando…» y después una tabla con las últimas 100 ventas: «Fecha» (con la hora), «Venta»,
     «Cliente», «Método», «Importe» (con euros: 1,50 € sale «1,50 €») y «Estado», con las palabras del
     historial de Ventas: «Completada» en verde, «Anulada» en rojo, «Devuelta» en ámbar y «Otro» en gris
     para un estado que esta pantalla aún no conoce.
  3. Busca con «Buscar actividad…» (venta, cliente o método), filtra por método o estado, ordena o elige
     columnas; 15 por página. Una venta cobrada con varios medios dice todos en «Método»
     («Efectivo + Tarjeta»); el filtro de método ofrece cada medio una vez y la encuentra por cualquiera.
  4. Una venta cobrada en otro dispositivo aparece sola, sin recargar.
Entra: las ventas de la app Ventas, si está encendida, con los permisos de quien mira. Solo ventas: los
demás movimientos del negocio no salen aquí.
Sale: nada guardado.
Si falla: sin la app Ventas, la tabla vacía. Si no se pueden leer las ventas: «No se han podido cargar las
últimas ventas» — «Comprueba la conexión y vuelve a intentarlo.» con «Reintentar», en lugar de la tabla;
si ya había ventas en pantalla, se quedan debajo del aviso.
Implicados: SALE-F28

### BASE-F10 Ver en la campana los avisos entre apps que no se entregaron
Estado: hecho
Actor: propietario, administrador
Pantalla: La campana
Pasos:
  1. Un aviso entre apps (por ejemplo, «venta cobrada» hacia Facturación) agotó sus reintentos.
  2. La campana de un administrador sube en el momento, sin esperar ni recargar: el aviso urgente «2 eventos
     caídos», con «Una app no recibió lo que otra le mandó: lo que tenía que hacer sigue sin hacerse hasta que lo
     reenvíes.», llega como tarjeta y se recoge en ella.
  3. «Revisar los eventos» abre «Sistema» en «Eventos caídos», donde se reenvían o se descartan (BASE-F43).
  4. Cuando no queda ninguno (reenviados, descartados o ya hechos por otro camino), el aviso desaparece.
Entra: cuántos avisos de este negocio quedaron sin entregar, solo para quien administra el negocio.
Sale: nada.
Si falla: un empleado o un responsable no ve el aviso. Si no se puede preguntar, la campana se queda con
lo último que supo y su panel dice «No se pudieron actualizar los avisos. Lo que ves puede no estar al día.»; si
nunca lo supo: «No se pudieron cargar los avisos» con «Reintentar».
Implicados: BASE-F135, BASE-F40

### BASE-F11 Ir a erplora.com a gestionar o mejorar el plan
Estado: hecho
Actor: propietario, administrador
Pantalla: El menú lateral, «Mejorar plan», «Gestionar en erplora.com»
Pasos:
  1. Al pie del menú lateral, bajo el código QR y alineado con él, está «Mejorar plan». Solo lo ve el
     propietario: en erplora.com solo el propietario cambia el plan y paga. Con el menú plegado a sus iconos
     (escritorio), queda solo su icono, que dice «Mejorar plan» al pasar por encima. Solo en el navegador: en la
     app instalada no está.
  2. Lo pulsa: se abre en una pestaña nueva la página del plan de este negocio en erplora.com, ya dentro con su
     cuenta: no vuelve a escribir la contraseña aunque ese navegador no tuviera abierta la sesión de erplora.com. Igual
     desde cualquier otro «Mejorar plan» del Hub: Sistema, Empleados, Apps y el panel del asistente.
  3. El propietario o el administrador que entró con su cuenta tiene además, al pie del menú (justo debajo de «Mejorar
     plan», si lo tiene), «Gestionar en erplora.com», con el icono de enlace externo (en el menú plegado, solo el
     icono). Son quienes gestionan el negocio en erplora.com, por el rol con el que se les invitó allí: un rol propio
     del negocio no lo da ni lo quita.
     No vende: también está en la app instalada, salvo en la de Google Play.
  4. Lo pulsa: se abre este negocio en el panel de erplora.com, ya dentro con su cuenta, en una pestaña nueva; en la
     app instalada, en el navegador del dispositivo. El Hub se queda donde estaba.
Entra: el negocio en el que está.
Sale: nada guardado en el hub. A erplora.com va un pase de un solo uso y de un minuto, de la cuenta de quien pulsa y de
este negocio; erplora.com vuelve a comprobar que esa cuenta es de este negocio.
Si falla: si el hub no sabe a qué negocio pertenece, ninguno de los dos sale (nunca un botón que no hace nada). Si la
app instalada no consigue abrir el navegador, lo dice: «No se ha podido abrir esa página. Inténtalo de nuevo.». Si el
pase no llega (el servidor da un error o no contesta en 8 segundos), se abre la dirección de siempre: erplora.com pide
entrar con la cuenta y sigue hasta el mismo sitio. Si el navegador bloquea la pestaña nueva, abre esa dirección el
propio enlace. Con el pase gastado o pasado el minuto, erplora.com lo dice y ofrece entrar y seguir allí; a una cuenta
que ya no es de este negocio le dice que no lo es (ACCOUNTS-F29). El encargado, el empleado y la gestoría no tienen
«Gestionar en erplora.com»: en erplora.com solo abren el negocio, y allí les diría que no tienen permiso para
gestionarlo. Tampoco lo tienen una sesión abierta con PIN o con la placa ni la app de Google Play. Quien no es el propietario no tiene «Mejorar plan» en
ningún sitio del Hub, ni la Tienda de erplora.com: el administrador, el encargado y el empleado no compran. En el negocio
propio de ERPlora, que no tiene plan ni compra nada, tampoco los tiene su propietario; «Gestionar en erplora.com», sí.
Implicados: BASE-F40, BASE-F104, ACCOUNTS-F29, BASE-F132

### BASE-F132 Abrir el Hub en el móvil con el código del menú lateral
Estado: hecho
Actor: cualquiera que haya entrado en el negocio
Pantalla: El menú lateral, «Ábrelo en el móvil»
Operaciones: ninguna
Pasos:
  1. Al pie del menú lateral, encima de «Mejorar plan» y «Gestionar en erplora.com», está el código QR de la dirección
     de este negocio, con «Ábrelo en el móvil» y cómo dejarlo en la pantalla de inicio del móvil. Sale a todo el mundo,
     sin permiso ni plan.
  2. Si el menú no tiene alto para sus entradas y el código a la vez (una tableta en horizontal, un portátil, un
     teléfono o la interfaz a un tamaño mayor en Mi perfil), las entradas se ven enteras y el código se pliega a una
     fila, «Ábrelo en el móvil», con el icono del QR. Al tocarla, el código sale encima de la página, sobre la fila; se
     cierra con Esc o tocando fuera, y el foco vuelve a la fila.
  3. Con el menú plegado a sus iconos (escritorio), queda solo el icono del QR, que dice «Ábrelo en el móvil» al pasar
     por encima; al pulsarlo, el menú se despliega.
  4. Escanea el código con la cámara del móvil y se abre la dirección de este negocio en su navegador.
  5. Para dejarlo fijo, lo instala desde el menú del navegador: en Chrome de Android, «Instalar app»; en Safari del
     iPhone o del iPad, Compartir → «Añadir a pantalla de inicio». Queda en la pantalla de inicio con su icono y el
     nombre «ERPlora», y al tocarlo el Hub se abre a pantalla completa, sin la barra del navegador, como una app; la
     franja de arriba del móvil, la de la hora y la batería, tiene el color de la barra del Hub, con el tema claro y con
     el oscuro, desde que se abre, al tocar su icono, por su dirección o al recargar, y cambia con el tema (en el iPhone,
     la próxima vez que se abre). No hace falta la app de ERPlora en ese móvil. En un teléfono o una tableta,
     instalado o en el navegador, al tocar un campo la pantalla se ajusta a lo que deja libre el teclado y el campo queda
     a la vista encima, también los últimos de un formulario, en una ventana o en una página. Al cerrar el teclado, la
     pantalla vuelve a estar entera.
Entra: la dirección del negocio.
Sale: nada guardado en el negocio.
Si falla: si el código no se puede dibujar, en su lugar sale la dirección para escribirla en el móvil, también encima de
la página al tocar la fila. Una ventana privada no instala nada: ahí el Hub funciona igual, como una página más.
Implicados: BASE-F11

### BASE-F140 Recoger y desplegar el menú lateral
Estado: hecho
Actor: cualquiera que haya entrado en el negocio
Pantalla: El menú lateral y su botón en la barra superior
Operaciones: ninguna
Pasos:
  1. En una pantalla ancha (un ordenador, una tableta en horizontal), el menú lateral está fijo a la izquierda y, en un
     dispositivo en el que nadie lo ha desplegado, nace recogido a sus iconos: cada entrada es su icono, que dice su
     nombre al pasar por encima; la persona, arriba, sus iniciales, y el código QR, su icono (BASE-F132). La pantalla
     ocupa el resto del ancho.
  2. Pulsa el botón del menú en la barra superior («Expandir menú»): el menú se despliega con sus textos, el nombre de la
     persona y el código QR. Pulsado otra vez («Colapsar menú»), vuelve a sus iconos.
  3. Como lo deja, se queda: en todas las pantallas y apps, al recargar la página y al volver otro día. Lo recuerda el
     dispositivo, no la cuenta: vale para todo el que entre en él, y otro dispositivo de la misma persona sigue como lo
     dejaron allí.
  4. En el teléfono y en la tableta en vertical el menú no está fijo: se abre con el botón de la barra, siempre con sus
     textos, y se cierra al elegir una entrada.
Entra: nada.
Sale: nada guardado en el negocio ni en la cuenta; el dispositivo recuerda si el menú queda recogido o desplegado.
Si falla: si el navegador no deja guardar nada (el almacenamiento del sitio bloqueado), el menú se recoge y se despliega
igual, pero al recargar vuelve a nacer recogido.
Implicados: BASE-F132, BASE-F11

### BASE-F12 Pedirle al asistente que repase la configuración
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Inicio · Resumen
Pasos:
  1. En «Termina de configurar tu negocio», pulsa «Pedírselo al asistente», sus destellos (o pregúntaselo desde su
     panel).
  2. El asistente lee la misma lista del Inicio, con lo que esa persona puede ver, y le dice qué falta y
     dónde se hace; cada paso sigue teniendo su «Configurar» en la lista. Si nombra la lista, la llama como sale
     en el Inicio, en el idioma de esa persona: «Te faltan 4 pasos de Termina de configurar tu negocio».
  3. De un paso hecho dice que está hecho, sin sacar una cifra, un nombre ni un ajuste de su texto, que dice lo que
     pide el paso y no lo que tiene el negocio: «Tu catálogo» está hecho porque ya hay productos, nunca «tienes uno».
     Si se le pregunta cuántos o cuál, lo lee en la app del paso (los productos activos, en Inventario).
Entra: la lista de lo que falta, con los permisos de quien pregunta.
Sale: nada guardado.
Si falla: sin asistente, los pasos siguen llevando a su pantalla desde la lista.
Implicados: BASE-F103, INVENTORY-F28

### BASE-F13 Cambiar de rol o salir del negocio con el hub abierto
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: cualquier pantalla del hub
Pasos:
  1. En erplora.com, quien gestiona el negocio le cambia el rol a una persona, la quita del negocio o le
     traspasa la propiedad; o en el Hub le da un rol propio o cambia lo que permite el suyo (BASE-F130, BASE-F128).
  2. Si le ha cambiado el rol, su sesión sigue abierta y lo que tiene abierto, en todos sus dispositivos,
     pasa en ese momento a lo que permite el rol nuevo, sin recargar ni volver a entrar: el menú, «Mis apps»
     y las pestañas enseñan solo lo que puede abrir; la pantalla que tiene delante pasa a «Sin acceso» si el
     rol nuevo no la abre, y la que le decía «Sin acceso» se abre si ahora puede.
  3. Si la han quitado del negocio, en ese momento se cierra su sesión en este negocio, en todos sus
     dispositivos: lo que tiene abierto deja de ponerse al día y lo siguiente que haga le pide volver a
     entrar; al volver, erplora.com le dice «No tienes acceso a este hub» y no entra. Sus sesiones en otros
     negocios siguen abiertas.
  4. Un traspaso de la propiedad cierra la sesión de las dos personas en este negocio (HUBS-F28): vuelven
     a entrar desde erplora.com y trabajan ya con su rol nuevo.
  5. Si cambia su contraseña, cierra la sesión en todas partes o borra su cuenta en erplora.com, se cierran
     todas sus sesiones del hub, en todos sus negocios.
Entra: el cambio que hizo erplora.com (quién, en qué negocio y con qué rol, o que ya no está).
Sale: su rol en el negocio, al día, y lo que tiene abierto con lo que ese rol permite; las sesiones de quien
ya no está en el negocio, cerradas.
Si falla: si el hub no responde en ese momento, erplora.com se lo vuelve a pasar al poco y el cambio llega
entonces. Un dispositivo sin conexión lo recibe al reconectar.
Implicados: HUBS-F26, HUBS-F27, HUBS-F28, BASE-F118, BASE-F128, BASE-F130

### BASE-F14 Ver las apps del negocio
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Apps
Pasos:
  1. Pulsa «Apps» en el menú lateral. Se abre en la pestaña «Mis apps»; «Añadir apps» y «De pago» tienen
     también su dirección, que se puede enlazar.
  2. Mientras llega la lista: «Cargando tus apps…». Después, una fila por cada app que
     el negocio tiene en marcha, con su icono y su nombre, su «Categoría» y su «Estado» («Activa»). Una app que el
     país del negocio exige lleva además, junto a su estado, «Obligatoria en España» (o el país del negocio): Impuestos
     en todos, VeriFactu en España. Un negocio recién dado de alta ya tiene Impuestos aquí, «Activa»: nace
     activada con los impuestos de su país y no cuenta para el tope de apps del plan: el contador de arriba dice
     «1 app activada · 0 de 20 de tu plan». Las demás apps nacen desactivadas, también VeriFactu, que activa el
     dueño. Junto al estado, cuando toca, «Mejorar plan», «Reintentar» y por qué la app no se puede
     activar o desactivar.
  3. Busca en «Buscar en tus apps…» (nombre, descripción o categoría), filtra por categoría con el embudo,
     ordena o elige columnas.
  4. Cuando el negocio contrata una app en erplora.com o deja de tenerla, la lista se pone al día sola, sin
     recargar.
Entra: las apps que trae el hub y lo que el negocio tiene contratado en erplora.com.
Sale: nada guardado.
Si falla: «No hemos podido leer tus apps» — «No ha habido respuesta, o esta sesión ya no es válida: vuelve a
entrar si sigue pasando.» con «Reintentar»; la lista que ya había se queda debajo (un fallo nunca dice que no
hay apps). Sin ninguna app: «Aún no tienes apps. Abre «Añadir apps» para verlas todas.».
Implicados: BASE-F01, BASE-F16, BASE-F17, BASE-F25, BASE-F107

### BASE-F15 Abrir una app desde Apps
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Apps
Pasos:
  1. En la fila de una app de «Mis apps», abre su «⋮» y pulsa «Abrir».
  2. Se abre la primera pantalla de esa app que el rol de la persona le deja abrir.
Entra: el menú de la app y lo que la persona puede ver.
Sale: nada guardado.
Si falla: una app que la persona no puede abrir, o que no está en marcha, no lleva «Abrir» (no sale apagado: no
sale). Al pulsarlo se vuelve a comprobar, por si acaba de cambiar: si ya no está en marcha, no abre nada.
Implicados: ninguno

### BASE-F16 Buscar una app en el catálogo
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Apps
Pasos:
  1. En Apps, pulsa «Añadir apps» (todas las apps de ERPlora) o «De pago» (solo las que se contratan aparte).
  2. Mientras llega: «Cargando el catálogo…». Después, una fila por app con «App», «Categoría», «Descripción»,
     «Precio», «Viene con» y «Estado» («Activa» o «Necesita suscripción»), con los nombres y las
     descripciones en el idioma de quien mira. Una app que el país del negocio exige lleva «Obligatoria en España» (o
     el país del negocio) junto a su estado, también desactivada: así se ve cuál falta por activar.
  3. Busca en «Buscar apps para añadir…» (en «De pago», «Buscar apps de pago…») por nombre, descripción o
     categoría, y filtra por categoría o por estado.
Entra: las apps que trae el hub y lo que el negocio tiene contratado en erplora.com.
Sale: nada guardado.
Si falla: como en «Mis apps». Una búsqueda sin resultados: «No hay apps que coincidan con tu
búsqueda.».
Implicados: APPS-F01, BASE-F14

### BASE-F17 Saber cuánto cuesta una app antes de tenerla
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Apps
Pasos:
  1. En «Añadir apps» o «De pago», la columna «Precio» dice de cada app: «Gratis» (va con cualquier plan),
     «Incluida en tu plan», «Contratada», «Incluida con» y la app que la trae (una de pago que viene con otra que
     el negocio tiene) o «De pago».
  2. El importe de una app «De pago» está en la Tienda de erplora.com; quien administra el negocio la abre desde
     «Mejorar plan».
  3. «De pago» reúne solo las apps que se contratan aparte: una gratis nunca sale ahí. Si ninguna se vende
     aparte (hoy, todas van en todos los planes), no hay «De pago» ni «Precio», y un enlace a «De pago» abre
     «Añadir apps».
Entra: si cada app se contrata aparte y lo que el negocio tiene contratado en erplora.com.
Sale: nada guardado. El hub no cobra ni enseña importes: el precio y la compra son de erplora.com.
Si falla: sin la lista, como en «Mis apps».
Implicados: APPS-F01, APPS-F07, BASE-F14, BASE-F20

### BASE-F18 Activar una app
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. Las apps que el negocio usa ya están en «Mis apps» y en el menú; una de pago aparece sola en los dos, sin
     recargar, en cuanto se contrata en erplora.com.
  2. En «Añadir apps», quien administra busca una app que el negocio no usa, «Desactivada», y pulsa «Activar». Si
     necesita otras apps que están desactivadas, antes le pregunta nombrándolas.
  3. La app pasa a «Activa» al momento y sale en «Mis apps» y, sin recargar, en el menú de todos los
     dispositivos del negocio. El contador de arriba suma las apps que se activan y una de las del plan: al activar
     Tareas, de «26 apps activadas · 16 de 20 de tu plan» a «27 apps activadas · 17 de 20 de tu plan»; las que
     llegan con ella suman a las activadas, no a las del plan.
Entra: la app elegida, las que necesita y lo que el negocio tiene contratado en erplora.com.
Sale: la app en marcha en este negocio, elegida por él: cuenta para el límite de apps de su plan, salvo Agente, que viene con la plataforma.
Si falla: con el límite del plan alcanzado no se activa nada y un aviso que flota, que se queda hasta que se cierra, dice
«Has llegado al límite de 20 apps de tu plan. Mejora el plan o desactiva una.»; mientras las apps elegidas llenan el
plan, el contador de arriba ofrece «Mejorar plan» al propietario en el navegador (en la app instalada no sale). El límite nunca frena una app que el país del negocio exige (VeriFactu en
España): se activa aunque el plan esté en su límite. Una app de pago sin contratar no ofrece «Activar». Una app que
este negocio no puede usar tampoco: sale «No disponible» y, para quien administra, el motivo debajo («VeriFactu solo
es para negocios de España.»). Cualquier otro fallo sale en un aviso con el nombre de la app y el
motivo, que se queda hasta cerrarlo.
Implicados: APPS-F07, VERIFACTU-F01, BASE-F19, BASE-F20

### BASE-F19 Saber qué más viene con una app
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. En «Añadir apps», la columna «Viene con» nombra las apps que necesita cada una, una etiqueta por app (por ejemplo,
     «Ventas / TPV» viene con «Clientes», «Facturación» e «Impuestos», y «Facturación» con «Clientes» e «Impuestos»,
     sin el TPV): quien tiene una tiene también las que trae. Si no caben todas, la última dice cuántas faltan («+2») y
     se leen al pasar por encima; bajo la fila abierta están todas.
  2. Una app de pago que el negocio tiene porque la necesita otra que ha contratado dice en «Precio» «Incluida
     con» y el nombre de esa otra.
  3. Al pulsar «Activar» en una app que necesita otras que están desactivadas, antes pregunta y las nombra:
     «¿Activar Reservas?» — «Reservas necesita Mesas: se activa con ella.».
  4. Al confirmar con «Activar», el aviso nombra también las que se activaron con ella: «Reservas está activada.
     También se ha activado: Mesas.». Las que llegan así no cuentan para el límite de apps del plan: solo cuenta
     la que se eligió.
  5. Con el asistente, lo que viene con una app lo dice la tarjeta de activarla: antes del sí, nombra las
     que necesita y están desactivadas («Reservas necesita Horarios y Mesas: se activan con ella.»). Fuera de esa
     tarjeta no sabe qué trae cada app: lo dice y manda a la columna «Viene con» de «Añadir apps».
Entra: lo que necesita cada app y cuáles están desactivadas.
Sale: nada guardado al preguntar; al confirmar, la app y las que necesita en marcha (BASE-F18).
Si falla: si una app de pago trae otra de pago que no se ha contratado, las dos se contratan juntas: hasta
entonces, «Necesita suscripción». Con «Cancelar», no cambia nada.
Implicados: BASE-F24

### BASE-F20 Intentar usar una app que necesita suscripción
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Apps
Pasos:
  1. Una app de pago que el negocio no tiene contratada sale en «Añadir apps» y en «De pago» con «Necesita
     suscripción», y no está en «Mis apps» ni en el menú.
  2. El propietario, en el navegador, ve a su lado «Mejorar plan» (también en el «⋮» de la fila), que abre la Tienda
     de erplora.com de este negocio en una pestaña nueva: allí ve el precio y la contrata.
  3. En cuanto erplora.com se lo dice al hub, la app pasa a «Activa» y aparece en «Mis apps» y en el menú, sin
     recargar.
  4. Quien no es el propietario, y cualquiera en la app instalada, ve «Se contrata en erplora.com, desde tu
     cuenta de ERPlora.» y ningún botón: el hub nunca vende, y en erplora.com solo compra el propietario.
Entra: lo que el negocio tiene contratado, tal y como erplora.com se lo pasa al hub.
Sale: nada guardado ni cobrado en el hub.
Si falla: hasta que erplora.com se lo dice al hub, la app sigue con «Necesita suscripción»; una pantalla suya
que se abra dice por qué.
Implicados: APPS-F07, BASE-F27

### BASE-F21 Ver por qué no se ha podido activar una app y reintentarlo
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. Una app que se estaba preparando no termina porque sus datos no se han podido preparar. El hub lo vuelve
     a intentar solo: al minuto, a los 5 minutos, a los 15 y después cada hora.
  2. Su fila, en «Mis apps», dice «No se ha podido activar» y, a quien administra el negocio, le ofrece «Reintentar» y
     «Desactivar»; quien no lo administra ve el estado, sin botones. Mientras tanto la app no se abre y su pantalla dice
     «No se ha podido preparar Página web» — «Ve a Apps para volver a intentarlo. No se ha perdido nada del negocio.».
  3. «Reintentar» la vuelve a pedir: «Activando Página web… Estará lista en un momento.» y la fila vuelve a
     «Activándose…».
  4. Desde el asistente («Vuelve a intentar activar la web») la app se nombra como en «Volver a activar una app» y la
     tarjeta la pone con su nombre entero.
Entra: la app que no se ha podido preparar.
Sale: la activación pedida de nuevo (`base.app.activation_requested`).
Si falla: si vuelve a fallar, vuelve a decirlo con su «Reintentar». Si ya no estaba esperando, porque otro dispositivo
la ha reintentado, sale en un aviso con el nombre de la app y «Esta app no está esperando a que se vuelva a preparar.»,
que se queda hasta cerrarlo. Desde el asistente, un nombre que vale para varias apps, o para ninguna, no saca tarjeta.
Implicados: BASE-F32, BASE-F22, BASE-F24

### BASE-F22 Seguir la activación de una app mientras se navega
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. Quien administra activa una app cuyos datos aún no están preparados en este negocio: una que llegó a
     ERPlora después de que el negocio naciera. Con las demás no hay espera: quedan activas al momento.
  2. Sale «Activando Página web… Estará lista en un momento.»; su fila dice «Activándose…», con «Desactivar», y en «Mis
     apps» del Inicio sale «Activando…», sin abrirse. Puede irse a otra pantalla: sigue sola. Aún no sale en el menú.
  3. Si se abre su pantalla por su dirección, dice «Se está preparando Página web» — «Se abre en un momento: esta página
     lo muestra en cuanto esté lista.».
  4. Cuando está lista se abre como cualquier otra: pasa a «Activa» con «Abrir», sale en el menú de todos los
     dispositivos del negocio sin recargar y su pantalla dice «Página web ya está lista» — «Ya se puede usar.», con
     «Abrir Página web».
Entra: cómo va la activación.
Sale: la app en marcha en este negocio (`base.app.enabled`).
Si falla: lo dice su fila y se reintenta, como en «Ver por qué no se ha podido activar una app y reintentarlo». Mientras
el personal de ERPlora tiene congelada la plataforma por una subida de la base de datos (unos minutos), la app sigue
«Activándose…» y termina sola en cuanto se descongela.
Implicados: BASE-F31, BASE-F32, BASE-F18, BASE-F21

### BASE-F23 Desactivar una app
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. En «Mis apps», quien administra pulsa «Desactivar» en la fila de una app.
  2. Le pregunta siempre, con el nombre de la app: «¿Desactivar Reservas?» — «Sale del menú de todos en este
     negocio. No se borra nada: al volver a activarla, tiene sus datos.». Si con ella se van otras que llegaron solo
     por ella, las nombra: «Mesas se desactiva con ella: solo la necesitaba Reservas.». Nunca se va con ella una app
     que el país del negocio exige: al desactivar Ventas, Impuestos se queda activa y no se nombra. Tampoco una
     que el negocio eligió o que otra app en marcha necesita: un negocio que factura a mano con VeriFactu desactiva
     Ventas y sigue facturando, porque Facturación se queda con VeriFactu.
  3. Confirma con «Desactivar»: «Reservas está desactivada. También se ha desactivado: Mesas.». Las dos salen de
     «Mis apps» y, sin recargar, del menú de todos los dispositivos del negocio; sus pantallas dicen que la app no
     está disponible y el contador de arriba resta las que se desactivan y, de las del plan, la que
     eligió el negocio.
  4. En «Añadir apps» siguen, con su icono, su nombre y «Desactivada»: desde ahí se vuelven a activar.
  5. Desde el asistente («Desactiva la app de reservas», o sin decir «app»: «quita Reservas del menú», «no quiero ver
     Reservas en el menú») la app se nombra como en «Volver a activar una app» y la tarjeta de riesgo alto la pone con
     su nombre entero. Antes del sí nombra también las que se van con ella, con la misma regla y las mismas palabras que
     el paso 2: «Otras apps: Horarios y Mesas se desactivan con ella: solo las necesitaba Reservas.». Si ya estaba
     desactivada, el asistente lo dice y no cambia nada.
Entra: las apps del negocio, lo que necesita cada una y cuáles eligió el negocio.
Sale: la app apagada en este negocio, y las que llegaron solo con ella, con sus datos intactos.
Si falla: si otra app en marcha la necesita, no cambia nada; si no se puede desactivar, no ofrece «Desactivar». Con
«Cancelar», tampoco cambia nada. Desde el asistente, un nombre que vale para varias apps no saca tarjeta: pregunta cuál.
Tampoco la saca una app que otra en marcha necesita: dice cuál hay que desactivar antes («Desactiva antes Reservas.»).
Implicados: VERIFACTU-F32, BASE-F24, BASE-F25, BASE-F26

### BASE-F24 Volver a activar una app
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. En «Añadir apps», quien administra pulsa «Activar» en una app que apagó, que sale «Desactivada».
  2. Si necesita otras que también están desactivadas, antes le pregunta y las nombra; si no, la activa
     sin preguntar.
  3. La app vuelve a «Mis apps» y al menú, sin recargar, con los datos que tenía: «Reservas está activada.» y, si
     llegó con otras, «También se ha activado: Mesas.».
  4. Desde el asistente («Activa la app de reservas», o sin decir «app»: «vuelve a poner Reservas en el menú») la app
     se nombra como la dice la persona: por su nombre en
     cualquier idioma del Hub, sin mirar mayúsculas ni acentos, o, si ninguna se llama así, por la única con una
     palabra de su nombre que empieza así («booking» es Reservas online). «Reservas» es Reservas, nunca Reservas online
     aunque empiece igual. La tarjeta la pone con su nombre entero, nunca con su identificador, y antes del
     sí nombra las que necesita y están desactivadas, como el aviso del paso 2: «Activar en Apps: Reservas · Otras apps»
     y «Reservas necesita Horarios y Mesas: se activan con ella.». Si ya estaba activada el asistente lo dice
     («Clientes ya estaba activada») en vez de «activada».
  5. Si el país del negocio la exige (VeriFactu en España), la tarjeta dice además, antes del sí, que ya no se podrá
     desactivar, con el motivo de Apps: «Activar en Apps: VeriFactu · Una vez activada: VeriFactu es obligatoria para
     los negocios de España: no se puede desactivar.». El asistente lo sabe también al preguntarle por ella.
  6. Si al asistente se le pide algo de una app desactivada diciendo su nombre, aunque no se diga «app» («quiero
     gestionar reservas», «apunta una cita»), o si lo nombra lo que el asistente busca para hacerlo, dice qué app lo
     hace, para qué sirve como lo dice Apps y que está desactivada, en vez de decir que no puede o de intentarlo con otra
     cosa. Si ese nombre lo lleva también una app activada, o una sección de su menú, y no se dice entero el nombre más
     largo de esa («quiero gestionar reservas» con Reservas desactivada y Reservas online activada; «¿qué horario tengo
     puesto?» con Horarios desactivada, que también es Personal › Horarios), antes de nada pregunta cuál, nombrando las
     dos con para qué sirve cada una y su estado; «quiero ver las reservas online» va directo a Reservas online. A quien
     administra le pone la tarjeta de activarla del paso 4; con el sí, sigue con lo que se le pidió en la
     misma conversación, ya con lo que hace esa app. A quien no puede activar apps le dice que la activa quien
     administra el negocio; de una de pago sin contratar, que se contrata en erplora.com, sin ofrecer activarla; de una
     que se está preparando o que no se pudo activar, su estado, como Apps. Lo que ya hacen las apps activadas («¿cuántos
     servicios tengo?», «sube el precio del tinte a 40 €») no le hace nombrar ninguna.
Entra: lo que necesita la app y lo que el negocio tiene contratado.
Sale: la app en marcha en este negocio, elegida por él.
Si falla: con el límite de apps del plan alcanzado, un aviso que flota lo dice y el contador ofrece «Mejorar plan»; una app
de pago sin contratar no se puede activar. Bajar de plan no apaga nada: con más apps elegidas que las del plan nuevo,
todas siguen en marcha y solo no se puede activar otra hasta quedar por debajo. Desde el asistente, un nombre que vale
para varias apps («reserva»: Reservas y Reservas online) no saca tarjeta ni activa ninguna: el asistente pregunta cuál,
nombrándolas; uno que no es de ninguna: «Ninguna app tiene ese nombre o identificador.».
Implicados: BASE-F93, BASE-F97, BASE-F18, BASE-F19, BASE-F20, BASE-F25

### BASE-F25 Ver que una app se niega a desactivarse
Estado: hecho
Actor: administrador
Pantalla: Apps
Pasos:
  1. Una app que se niega a desactivarse no ofrece «Desactivar»: debajo de su estado, quien administra lee el motivo
     de la propia app en su idioma: «VeriFactu no se puede desactivar una vez activada: la ley obliga a que tus
     facturas sigan llegando a la AEAT.».
  2. Tampoco lo ofrecen las apps que esa necesita, que no se pueden desactivar antes, y cada una dice por cuál:
     «Facturación no se puede desactivar: hace falta para VeriFactu. VeriFactu no se puede desactivar una vez
     activada: la ley obliga a que tus facturas sigan llegando a la AEAT.».
  3. Una app activa que el país del negocio exige («Obligatoria en España») tampoco lo ofrece, y dice por
     qué: «Impuestos es obligatoria para los negocios de España: no se puede desactivar.». Lo dice ella misma aunque
     otra app la necesite, porque desactivar esa otra no cambiaría nada; una app con motivo propio (VeriFactu) dice
     el suyo. Mientras se está activando, o si no se pudo activar, todavía se puede dejar.
  4. Quien administra pulsa «Desactivar» en una app que otra en marcha necesita y que sí se puede desactivar (por
     ejemplo, «Mesas» mientras «Reservas» está activada). El hub no cambia nada: un aviso que flota dice lo que
     hay que hacer antes, «Desactiva antes Reservas.» (sin preguntar), y la tabla no se mueve.
  5. El aviso se queda hasta que se cierra o hasta que se activa o desactiva otra app; la app sigue «Activa».
Entra: las apps en marcha que la necesitan, el motivo de la app que se niega, o el país del negocio y las apps que
exige.
Sale: nada.
Si falla: si aun así se pide por la API, el hub contesta el mismo motivo y no cambia nada. Si se le pide al
asistente («Lo de VeriFactu desactívalo también»), no sale la tarjeta de confirmación: el asistente dice ese mismo
motivo, el que Apps enseña debajo de la app, sin pedir que se escriba CONFIRMAR para algo que no se va a hacer. Sin
motivo propio de la app, el mismo aviso dice que no se ha podido cambiar, con el nombre de la app y lo que ha
contestado el hub.
Implicados: VERIFACTU-F32, BASE-F01, BASE-F14, BASE-F97

### BASE-F26 Entender por qué una app no se abre
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: La pantalla de una app que no se abre
Pasos:
  1. Abre una pantalla de una app (desde un enlace, el historial o una pestaña que se quedó abierta) que en este
     negocio no se puede usar ahora.
  2. En lugar de la app, en la misma dirección, mientras lo comprueba: «Comprobando por qué no se abre esta
     app…».
  3. Después, el motivo: «Suscripción necesaria» (BASE-F27), o «Esta app no está disponible en este negocio» —
     «Búscala en Apps, o abre otra desde el menú.»; los dos con «Ir a Apps».
Entra: lo que el negocio tiene de cada app.
Sale: nada.
Si falla: «No se ha podido comprobar por qué no se abre esta app» — «Comprueba la conexión y vuelve a
intentarlo.» con «Reintentar»: nunca un motivo inventado. Una dirección que no existe en el hub dice que no
existe, como cualquier otra. Una pantalla que el rol de la persona no abre dice «Sin acceso» (BASE-F118); si la app
entera no se abre en el negocio, manda este motivo, que vale para todos.
Implicados: BASE-F118

### BASE-F27 Ver una app de pago bloqueada
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: La pantalla de una app que no se abre
Pasos:
  1. El negocio deja de tener una app de pago (su suscripción en erplora.com termina) o alguien abre una que no
     ha contratado.
  2. Al abrir cualquier pantalla suya ve «Suscripción necesaria»: el nombre de la app y «está deshabilitada porque
     este negocio no tiene su suscripción. Tus datos están a salvo y vuelven en cuanto se contrate.», con «Ir a
     Apps» y, para el propietario en el navegador, «Mejorar plan».
  3. La app sale del menú y de «Mis apps», y el hub no hace nada de lo que se le pida a esa app, venga de esta
     pantalla, de otro dispositivo, del asistente o de una integración.
  4. Si se contrata con la pantalla abierta, cambia al nombre de la app con «ya está lista» — «Ya se puede
     usar.» y «Abrir» con su nombre, que la abre al día.
Entra: lo que el negocio tiene contratado, tal y como erplora.com se lo pasa al hub.
Sale: nada; los datos de la app no se tocan.
Si falla: si nadie avisa al hub cuando termina el periodo contratado, el hub lo nota solo al pasar la fecha. Un
negocio de demostración tiene todas las apps, también las de pago, para probarlas.
Implicados: APPS-F07

### BASE-F29 Elegir una plantilla del catálogo para importar
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Importar)
Pasos:
  1. Abre «Ajustes» en el menú lateral; en «Datos y copias», «Importar» es lo que se abre, con «Elige qué cargar».
     Una plantilla llena tus apps con sus datos —una carta, servicios, mesas— listos para usar.
  2. Mientras llegan, «Cargando plantillas…». Después, una fila por tipo de negocio, con su plantilla en el idioma del
     negocio (si el negocio no tiene idioma, en el de la persona; si un tipo de negocio no tiene plantilla en ese
     idioma, la de inglés y, si tampoco la tiene, la que haya): su nombre, su «Descripción», su «País» por su nombre,
     la «Versión» en palabras («Versión 1») y lo que «Trae» (cuántas categorías, productos, servicios, zonas, mesas o
     grupos y etiquetas de clientes). En el teléfono queda el nombre; lo demás se ve al abrir la fila con su flecha.
     Primero las del país del negocio y, dentro, la del tipo de negocio que eligió al darse de alta. Son las mismas que
     ofrecen el Inicio y el asistente.
  3. «Buscar plantillas» busca por el nombre, la descripción o las apps que trae.
  4. Pulsa «Usar plantilla» en la que le sirva: el botón gira mientras se lee y se abre «Revisa lo que
     trae».
Entra: las plantillas del Hub, una por tipo de negocio en el idioma del negocio (hoy restaurante, peluquería,
facturación y distribución, cada una en español y en inglés). Un fichero `.blueprint.zip` propio se carga en cualquier
idioma (BASE-F30).
Sale: nada guardado hasta cargarla.
Si falla: «No se han podido cargar las plantillas ahora mismo. Puedes importar un archivo igualmente.» con «Reintentar»;
sin plantillas, «Todavía no hay plantillas para tu negocio.»; una búsqueda sin resultado, «Ninguna plantilla coincide
con tu búsqueda.»; si la plantilla no se puede leer, «No se pudo leer el fichero:» con el motivo y se queda en la
elección. Quien no administra el negocio lee «Solo un administrador puede ver e importar plantillas.».
Implicados: INVENTORY-F12, BASE-F31, BASE-F38

### BASE-F30 Subir un fichero para importar
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Importar)
Pasos:
  1. En «Importar», pulsa «Subir desde archivo» y elige un .blueprint.zip: una copia de seguridad de este
     negocio o una plantilla que exportó otro.
  2. Mientras se lee, el botón gira. Después se abre «Revisa lo que trae».
  3. Tras un error se puede elegir el mismo fichero otra vez.
Entra: el fichero, de 20 MB como mucho (con las fotos propias de sus artículos y servicios, INVENTORY-F33).
Sale: nada guardado hasta cargarlo.
Si falla: «No se pudo leer el fichero:» con el motivo (no es un .blueprint.zip, está dañado, lo
hizo una versión más nueva de ERPlora o pasa de 20 MB) y se queda en la elección.
Implicados: BASE-F31

### BASE-F31 Revisar y cargar lo que trae el fichero
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Importar)
Pasos:
  1. Tras elegir una plantilla o un fichero sale «Revisa lo que trae»: «Nombre», «Tipo» («Plantilla» o
     «Copia de seguridad»), «Idioma» y «País» por su nombre, cuántas «Apps» y, si es un fichero, cuándo se
     hizo («Creado»).
  2. Debajo, una casilla por app con lo que trae (cada parte y sus filas). Vienen marcadas las que están activadas
     en el negocio y las que la carga activa: una app de la plantilla o del fichero que está desactivada dice
     «Está desactivada en tu negocio: se activará al cargarla.». Una app que solo nombran sus datos, o que el
     plan no incluye, dice «Esta app está desactivada en tu negocio: no se cargará nada suyo.» y una que este
     negocio no tiene, «Este negocio no tiene esta app: no se cargará nada suyo.». Los clientes de
     una plantilla se quedan fuera: «Datos personales: solo se cargan desde una copia de seguridad.». Lo que
     el Hub nunca carga (personas, PIN, datos fiscales) sale en «Nunca se carga aquí». Ninguna plantilla del
     catálogo trae VeriFactu, tampoco en España: no sale en la revisión y la carga no la activa, porque ata el negocio
     a la AEAT y la activa el dueño desde Apps.
  3. Desmarca las apps que no quiera y pulsa «Importar», o «Elegir otro» para volver. Mientras importa, el botón dice
     «Importando…» con una rueda y otro toque no lo vuelve a cargar.
  4. Al terminar sale el informe. Lo que ya había en el negocio se queda como estaba: no se duplica ni se sobrescribe,
     aunque después de hacer la copia se le haya cambiado el precio, la categoría u otro dato. Cada cosa se reconoce por
     su nombre (o su código), como la llama su pantalla, y lo que distingue a dos que se llaman igual solo sirve para
     elegir entre ellas: de un servicio, su categoría; de una tarea, su proyecto y la tarea de la que cuelga; de una
     mesa, su zona; de un menú, su precio, y de una automatización, cuándo empieza. Dos que se llaman igual y faltan
     vuelven las dos, de dos que se llaman igual y falta una vuelve esa, y cargar otra vez el mismo fichero no duplica
     nada. Lo que apunta a otra cosa la encuentra igual: el servicio de un bono, de un precio de una tarifa o de una
     regla de descuento, por su nombre y su categoría, y la tarea de la que cuelga una subtarea, por su título y su
     proyecto. Si una app de la plantilla aún se está preparando, lo suyo entra solo en cuanto queda lista, sin volver
     ni pulsar nada.
Entra: la plantilla o el fichero y las apps marcadas.
Sale: las apps marcadas que estaban desactivadas, activadas antes de cargar y dentro del tope de apps del plan,
cada una elegida por el negocio como si se activara en Apps (`base.app.enabled`): cuentan para el límite de
apps del plan y desactivar otra no se las lleva; las que necesitan y no se marcaron llegan con ellas, e Impuestos,
que el país exige, llega con las que la necesitan sin contar para el plan, como al darse de alta. En cada app
marcada, lo que trae y faltaba, dado de alta como si se hiciera a mano en esa app (sus categorías, productos,
servicios, zonas, mesas y, desde una copia de seguridad, clientes), y el informe guardado
(`base.blueprint.imported`).
Si falla: «La importación falló:» con el motivo y se queda en la revisión; sin ninguna app marcada, «Elige al
menos una app.» y no se puede importar; si ninguna de sus apps se puede activar aquí, «Nada de este fichero
puede cargarse en tu negocio: ninguna de sus apps se puede activar aquí.». Una app que no se pudo activar (el
tope de apps del plan, una app que el plan no incluye) se queda desactivada, no carga nada y el informe dice
por qué; el resto se carga. Un fichero no se guarda: si una de sus apps aún se está preparando, su fila dice «Se está
preparando para este negocio. Vuelve a subir el archivo dentro de un minuto para traer sus datos.». Una copia antigua no
dice el NIF del cliente en sus grupos, etiquetas y campos propios: si en el negocio hay varias fichas con ese nombre,
teléfono y email, lo que ninguna tiene ya no se le pone a ninguna y el informe lo dice.
Implicados: BASE-F22, INVENTORY-F01, INVENTORY-F12, INVENTORY-F26, INVENTORY-F36, VERIFACTU-F01, BASE-F32

### BASE-F32 Leer el informe de la importación
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Importar)
Pasos:
  1. Al terminar, «Informe de la importación» con cómo fue: «Todo ha entrado.», «No todo entró.» o «No ha
     entrado nada.». Si una app de la plantilla aún se está preparando, «Aún se está cargando: lo que
     falta entrará solo en cuanto sus apps estén listas. Puedes salir de esta pantalla.», sin nada que pulsar.
  2. Una fila por app con su etiqueta: «Aplicado», «Ya lo tenías», «Aplicado en parte», «Falló», «Nada que
     copiar», «Descartado», «App desactivada», «No está en este negocio», «No elegida», «Preparándose» o «No se ha
     podido preparar». «Ya lo tenías» sale solo cuando todo lo que trae la app ya estaba en el negocio; una app de la
     que no trae nada, como las que la plantilla solo activa, dice «Nada que copiar». Debajo, por cada parte, «12
     filas nuevas · 3 ya estaban · 2 con error» y, de lo que falló, su nombre y el motivo, en el idioma de quien importa
     y con el dato como lo llama su pantalla («Precio: Introduce un número entero.»); cada cifra va en singular con una
     sola fila («1 fila nueva · 1 ya estaba · 1 con error»).
  3. Lo dejado fuera a propósito sale en «Se ha dejado fuera a propósito».
  4. «Ver las plantillas» vuelve al catálogo; «Ir al inicio» lleva al Inicio.
  5. Cuando la app queda lista, lo suyo se carga solo y el informe se pone al día sin recargar, esté en esta pantalla
     o se haya ido: al volver, ya está dentro.
Entra: el informe de la importación.
Sale: nada; el informe queda guardado en el negocio. Lo que se cargó después cuenta en esa misma importación: se deshace
con ella (BASE-F34).
Si falla: una etiqueta que la pantalla no conoce sale como «Falló» con su texto tal cual, nunca como un éxito. Si la app
no se puede preparar, arriba dice «Aún no se ha podido preparar: Página web. Se sigue intentando sola y sus datos se
cargarán en cuanto funcione.» y su fila, «No se ha podido preparar» con «Aún no se ha podido preparar. Se sigue
intentando sola y sus datos se cargarán en cuanto funcione; «Reintentar lo que falta» lo intenta otra vez ahora.». Si
mientras tanto la app se desactiva, la importación se deshace, el negocio se restablece o cambia la versión de la
plantilla, no se carga nada suyo y su fila dice por qué. Si la carga falla ya con la app lista, la app queda activa y su
fila dice «Falló» con «Algo falló al cargar esta parte; lo demás no se ha visto afectado.», con «Reintentar lo que
falta».
Implicados: BASE-F21, BASE-F22, BASE-F33, BASE-F34

### BASE-F33 Volver al informe de una importación que no entró entera y reintentar
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Importar)
Pasos:
  1. Al abrir «Importar», si la última importación no entró entera y no se deshizo, sale primero su informe, con «Este
     es el informe de tu última importación de Restaurante (24 nov 2026, 10:30). No todo entró.» o, si aún espera a una
     app que se está preparando, con «Aún se está cargando…» y sin «Reintentar lo que falta», que no hace falta. Cuando
     entra, ese mismo informe dice «Todo ha entrado.», sin saltar al catálogo.
  2. Si vino de una plantilla, pulsa «Reintentar lo que falta»: mientras dice «Reintentando…» con una rueda, otro toque
     no lo vuelve a mandar. Se vuelve a cargar la misma versión de la plantilla y solo entra lo que faltaba; lo que ya
     entró no se toca ni se duplica. Sale el informe nuevo.
  3. Si vino de un fichero subido a mano, el botón sale apagado con «Esta importación vino de un archivo
     subido a mano, así que no se puede reintentar sola. Vuelve a subir el archivo y elige solo lo que
     falló.»; si esa versión de la plantilla ya no está, con «La versión de la plantilla que usó esta
     importación ya no está en el catálogo, así que no se ha reintentado: otra versión podría cargar datos
     distintos.».
  4. «Ver las plantillas» deja ese informe y abre el catálogo.
Entra: la última importación y su informe.
Sale: lo que faltaba, si ahora entra, y el informe nuevo (`base.blueprint.imported`).
Si falla: «El reintento falló:» con el motivo y el informe sigue a la vista.
Implicados: BASE-F32

### BASE-F34 Deshacer una importación
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Restablecer)
Pasos:
  1. En «Restablecer», «Deshacer una importación» («Quita solo lo que trajo esa importación. Lo que hayas
     creado después se conserva.»): una fila por importación que trajo algo y no se deshizo, con su nombre,
     cuándo, quién («Lo hizo la plataforma» si no fue una persona) y cuántas filas trajo, y «Deshacer».
  2. Pulsa «Deshacer»: «Deshacer «Restaurante»», con «Se borrarán las 120 filas que trajo esta importación. Lo que
     creaste después se conserva.». No pide escribir nada: se puede volver a importar.
  3. Confirma con «Deshacer» (o «Cancelar»).
  4. Sale «Importación deshecha:» con una línea por app («Inventario — 85 filas borradas»); lo que no se pudo
     borrar (algo que otra app todavía usa) sale aparte con su motivo. Lo que tiene cada sección se pone al
     día.
Entra: la importación elegida.
Sale: borradas exactamente las filas que trajo, también lo que entró después porque esperaba a una app, y lo que aún
esperaba ya no entra; lo creado después se queda (`base.import.undone`). Las categorías fiscales propias y sus tipos,
los roles de Personal y los cajones de Caja que trajo se quedan, como el resto de los ajustes del negocio: no cuentan
entre las filas que se van a borrar.
Si falla: el motivo sale en la propia ventana, que no se cierra; una
importación ya deshecha, «Esta importación ya se deshizo.».
Implicados: BASE-F32

### BASE-F35 Exportar una copia de seguridad o una plantilla
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Exportar)
Pasos:
  1. Abre «Exportar»: empaqueta las apps de este negocio —y, si quieres, sus datos— en un archivo que puedes
     cargar en otro negocio o guardar como copia.
  2. Escribe el «Nombre» (viene el del negocio; sin él, el de su dirección) y elige el «Idioma»; debajo, el
     nombre final del archivo («Archivo: casa-ramon_es.blueprint.zip»).
  3. Responde «¿Para qué es este archivo?»: «Copia de seguridad de este negocio» (la que viene marcada; lleva
     también los clientes) o «Plantilla para compartir» (nunca lleva clientes).
  4. Elige las apps y sus datos y pulsa «Exportar» («Exportando…»).
  5. El archivo baja con el navegador y sale «casa-ramon_es.blueprint.zip descargado.».
  6. Pedido al asistente («Voy a abrir otro bar y quiero llevarme la carta y los clientes»), dice que se hace aquí,
     en Ajustes › Datos y copias › Exportar, con «Plantilla para compartir» o «Copia de seguridad de este negocio», y
     qué lleva: los productos y los servicios van con sus fotos propias dentro. El archivo no lo saca él.
Entra: el nombre, el idioma, para qué es y lo marcado.
Sale: un .blueprint.zip con las apps marcadas y, de las que llevan datos, sus filas: de Inventario, las categorías y los
productos, y de Servicios, las categorías y los servicios, con sus fotos propias dentro (INVENTORY-F33); de Mesas, las
zonas y las mesas; de Suplementos, los grupos, cada uno con sus opciones y con los productos (por su código) y las
categorías a los que se aplica; de Menús y combos, los menús, cada uno con su precio cerrado, sus platos, los productos
a elegir en cada plato (por su código) con su suplemento, y su foto propia dentro; de Impuestos, las categorías fiscales
propias del negocio, cada una con sus tipos y sus recargos, nunca las de fábrica, que ya trae todo negocio y que un
archivo no toca; de Servicios, además, los bonos, cada uno con sus servicios por su nombre y su categoría y sus sesiones; de Horarios, la
semana habitual que el negocio confirmó, los días especiales y los cambios temporales, cada uno con sus horas (la semana
con la que nace todo negocio, que nadie ha confirmado, no viaja ni cuenta como dato del negocio, y es la que sustituye
la del archivo; una semana confirmada nunca la pisa un archivo); de Citas, los bloqueos de la agenda que aún no han
pasado, los de todo el negocio y los de cada profesional por su nombre (si el negocio que carga no tiene esa
profesional, el bloqueo no entra y el informe lo dice); de Reservas, las franjas y los días bloqueados; de Personal, los roles en uso; de Tareas, los proyectos
activos y las tareas abiertas, con su proyecto, la tarea de la que cuelgan, su prioridad, su fecha límite, sus etiquetas
y su estado; de Automatizaciones, las automatizaciones, que llegan en pausa y sin ningún permiso dado, para que el dueño
las revise; de Cocina, los puestos con los productos y las categorías que van a cada uno; de Ventas, las secciones de
precio libre y las notas rápidas; de Clientes, los grupos, las etiquetas y los campos propios en uso; de
Tarifas, las tarifas activas, cada una con sus precios (los productos por su código y los servicios por su nombre y su categoría), su
grupo de clientes por su nombre, sus fechas y si es la general, y las reglas de descuento activas, con lo que
descuentan y a qué se aplican por su nombre (un servicio, también por su categoría; una tarifa o una regla de un grupo de clientes que el negocio que carga
no tiene no entra y el informe lo dice, para que el precio o el descuento de un grupo nunca llegue a todos; la tarifa
general del archivo llega como una tarifa más si el negocio ya tiene la suya, y el informe lo dice); de
Caja, los cajones en uso; de Demo, sus elementos con sus líneas; de Página web, la página tal como se está editando
(la plantilla, los colores y lo que dice cada sección), con sus imágenes propias dentro, como WebP de 2560 px de lado
como mucho, y las categorías de su catálogo por su nombre: llega como borrador sin publicar y lo que Google dice de las
reseñas se vuelve a leer (una web que el negocio nunca ha guardado no viaja ni cuenta, una web guardada no la pisa un
archivo, y una imagen o una categoría que no entra lo dice el informe); y, solo en una copia de seguridad, los clientes,
cada ficha con su cumpleaños, su aniversario, su canal preferido, si está activa, los grupos y las etiquetas en los que
está y lo que guarda en sus campos propios (un grupo, una etiqueta o un campo que el negocio que carga no tiene no entra, y el informe
lo dice). Nunca el historial (ventas, cobros, sesiones
de caja, reservas y citas, fichajes, comandas, tareas hechas, ejecuciones), las personas y sus accesos, los PIN, los datos
fiscales, los ajustes de cada app (como los medios de pago de Ventas) ni lo ligado a algo de fuera del negocio (WhatsApp, impresoras, códigos QR ya impresos,
secretos). Cargado en otro negocio, o en este mismo (BASE-F30), devuelve lo que lleva tal como era. En el
negocio no se guarda nada.
Si falla: «La exportación falló:» con el motivo; sin nombre, «Escribe un nombre para el archivo.», y sin ninguna
app marcada, al pulsar «Exportar», «Elige al menos una app.»: no se exporta nada. Quien no administra el negocio lee «Solo un administrador puede exportar el negocio.». El administrador
exporta igual que el propietario: lo que es solo del propietario son las copias completas que ERPlora guarda antes de
restablecer.
Implicados: BASE-F112 (dentro de la app), BASE-F37, INVENTORY-F01, INVENTORY-F26, INVENTORY-F33, INVENTORY-F36, BASE-F36

### BASE-F36 Elegir qué apps, datos y tablas viajan en la exportación
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Datos y copias (Exportar)
Pasos:
  1. En «Exportar», bajo «Apps» («Elige qué apps registra el archivo y si sus datos viajan con él.»), una fila
     por app encendida, por orden alfabético (la tilde no cambia el sitio de la letra: «Página web» va entre «Mesas» y
     «Personal»), con dos casillas, «App» y «Datos». Vienen todas con la app marcada y sin datos; una app
     cuyos datos no viajan en el archivo (solo historial, personas, datos fiscales, ajustes o lo ligado a algo de
     fuera) dice «Sus datos no viajan en el archivo», y una sin datos propios, «Nada propio que copiar».
  2. Desmarcar la app desmarca sus datos. «Seleccionar todo» marca todas las apps y los datos que viajan: los de
     una app que no viajan, o que no tiene, siguen sin marcar. «Deseleccionar todo» las desmarca todas.
  3. Al marcar «Datos» de una app sale debajo «Datos de Inventario», con una casilla por cada parte y sus filas;
     desmarcar una la deja fuera. En una plantilla los clientes no se pueden marcar:
     «Solo en una copia de seguridad».
  4. Mientras no se desmarque ninguna parte de una app, viaja todo lo suyo, también lo que esa app traiga
     más adelante.
Entra: las apps encendidas y cuántas filas tiene cada parte.
Sale: nada guardado; lo marcado viaja al exportar.
Si falla: «No se han podido cargar las apps de este negocio.» con «Reintentar»; sin ninguna app marcada no
se puede exportar.
Implicados: INVENTORY-F33, BASE-F35

### BASE-F37 Restablecer el negocio por secciones
Estado: hecho
Actor: propietario
Pantalla: Ajustes · Datos y copias (Restablecer)
Pasos:
  1. En «Restablecer», «Restablecer el negocio» borra definitivamente los datos que marques y no se puede deshacer:
     si dudas, «Exportar una copia antes» abre «Exportar».
  2. Dice qué no se borra nunca: «Solo se borra lo que cada sección enumera aquí. Las ventas, las facturas,
     los registros fiscales, las personas y sus accesos, los archivos y los ajustes del negocio se quedan
     siempre.», y «Antes de vaciar se hace una copia completa de los datos del negocio y se guarda 90 días, en
     «Copias», aquí debajo.».
  3. Una fila por sección (una app) que tiene algo, con lo que tiene (cada parte y sus filas) y su total. Impuestos,
     Personal y Caja no salen como sección: sus categorías fiscales y sus tipos, sus roles y sus cajones son ajustes del
     negocio. De Tareas se borran las tareas abiertas y los proyectos activos; las
     tareas hechas o canceladas se quedan, como el resto del historial. De Tarifas se borran las tarifas activas con
     sus precios, también la general, y las reglas de descuento activas; las desactivadas se quedan.
  4. Marca las secciones y pulsa «Restablecer el negocio»: «Esto no se puede deshacer», con «Se borrarán
     definitivamente 120 filas:» y el desglose. Escribe en «Nombre del negocio» el que dice la frase de encima («Para
     confirmar, escribe Casa Ramón:») y pulsa «Borrar definitivamente» (o «Cancelar»).
  5. Sale «Copiando los datos del negocio antes de vaciar…», con «Después se vaciará: Inventario, Clientes. Puedes salir
     de esta pantalla: sigue sola.», y luego «Vaciando: Inventario, Clientes…». Mientras tanto no se ofrece otro: «Se
     está restableciendo el negocio: espera a que termine.».
  6. Sale «Negocio restablecido:» con una línea por sección («Inventario — 85 filas borradas») y «Se guarda una copia
     completa de los datos de antes en «Copias».», y la lista se recalcula. Sale solo si acaba con la pestaña abierta: al
     volver a abrirla ya no sale, y queda su copia, con su fecha, en «Copias de los datos».
  7. Abajo, «Copias de los datos»: una fila por copia, con por qué se hizo («Antes de restablecer» o «Al eliminar el
     negocio»), su fecha, lo que ocupa y «Descargar». Sin ninguna: «Todavía no hay copias: se hace una antes de cada
     restablecimiento.». Una copia guarda 90 días todos los datos del negocio tal como estaban: se descarga para
     guardarla y no se carga en «Importar»; para llevar tus productos, servicios o ajustes a otro negocio, usa
     «Exportar».
Entra: lo que tiene cada sección y lo marcado.
Sale: una copia de todos los datos del negocio, guardada 90 días, y después el borrado definitivo de lo marcado
(`base.hub.data_reset`).
Si falla: el motivo sale en la ventana, que no se cierra: un nombre que no es el del negocio, «El nombre no
coincide.». Si la copia no se puede hacer, no se vacía nada: «No se ha vaciado nada», con «No se ha podido hacer la
copia de los datos, así que no se ha vaciado nada.» y «Volver a intentarlo», con las mismas secciones; sale con la fecha
y la hora del intento y se queda hasta que se pide otro. Si lo que falla es vaciar, la copia se guarda: «No se han podido
vaciar las secciones, así que no se ha quitado nada. La copia de los datos de antes se guarda.». Quien no administra el negocio lee «Solo un administrador puede deshacer importaciones o
restablecer el negocio.». Un administrador deshace importaciones, pero en lugar de «Restablecer el negocio»
y «Copias de los datos» lee «Solo el propietario del negocio puede restablecerlo o descargar las copias de sus datos.»:
restablecer, ver las copias y descargarlas es solo del propietario, también por la API y desde el asistente, que le
responden que no tiene permiso.
Implicados: BASE-F34, BASE-F35

### BASE-F38 Ver Inicio al día después de importar una plantilla
Estado: hecho
Actor: propietario, administrador
Pantalla: Inicio · Resumen
Pasos:
  1. Mientras el negocio no tiene nada de lo que trae una plantilla (un negocio nace con todas las apps
     desactivadas salvo Impuestos), quien lo administra ve arriba «Empieza con un negocio como el tuyo» («Elige el que más se
     parezca al tuyo: activamos sus apps y cargamos su catálogo de una vez. Después tendrás que poner tus
     propios datos.»): hasta cuatro plantillas, una por tipo de negocio y en el idioma del negocio (primero las de su
     país), las mismas que «Datos y copias», con su descripción y «Usar esta»; «Ver todas las plantillas» abre «Datos
     y copias» y «Ahora no» cierra la tarjeta en este dispositivo.
  2. Pulsa «Usar esta»: «Preparando «Restaurante»…» mientras se activan sus apps y se carga, sin pantallas
     intermedias.
  3. En la misma tarjeta, «Ya tienes tus apps y tu catálogo» («Lo que queda es lo que solo puedes contestar tú: los
     datos de tu negocio. Los tienes en la lista de abajo.») con «Continuar», que la cierra. Si alguna app aún se está
     preparando, primero «Tus apps se están preparando» («Sus datos se cargarán solos en cuanto estén listas: Página
     web. Puedes seguir trabajando.») con «Ver el informe» y «Continuar»; la tarjeta pasa sola a «Ya tienes tus apps y
     tu catálogo» cuando entra, sin pulsar nada.
  4. Sin recargar, el Inicio se pone al día: «Termina de configurar tu negocio» cuenta como hechos los pasos
     que resolvió la plantilla y los paneles se refrescan. Igual tras cargar una plantilla o un fichero desde
     «Datos y copias».
Entra: las plantillas y si el negocio todavía está vacío.
Sale: lo que trae la plantilla, como en BASE-F31 (`base.blueprint.imported`): VeriFactu se queda desactivada
(VERIFACTU-F01).
Si falla: si no entró todo, «No todo ha entrado» con «Estas no han entrado: Página web.» (o «Hay algo más que no ha
entrado.») y «Ver el informe»; si una app no se ha podido preparar, «Una app aún no se ha podido preparar» con «Se sigue
intentando sola y sus datos se cargarán cuando lo consiga: Página web. En el informe puedes reintentarlo ahora.» y «Ver
el informe»; si no se pudo abrir, «No se ha podido abrir esa plantilla» con «No ha cambiado nada en tu negocio:» con el
motivo e «Intentar otra vez»; si se cortó a medias, «La configuración no ha terminado» con «Puede que parte ya esté
dentro. Compruébalo en Ajustes › Datos antes de volver a intentarlo.» y «Ver el informe», sin reintento. Si las
plantillas no se pueden leer, «No se han podido cargar las plantillas para empezar.» con «Reintentar» y «Ahora no».
Implicados: BASE-F01, BASE-F29, INVENTORY-F12, VERIFACTU-F01

### BASE-F39 Abrir Sistema y moverse por sus pestañas
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Uso y plan
Pasos:
  1. Pulsa «Sistema» en el menú lateral, o llega desde el aviso de los eventos caídos de la campana.
  2. Abajo hay cuatro pestañas, en este orden: «Uso y plan», «Actualizaciones», «Eventos caídos» y «Registros». Se abre
     «Uso y plan». La pestaña elegida queda en la dirección: un enlace o recargar abre la misma.
  3. Una pestaña que no existe abre «Uso y plan», y también los enlaces de antes a «Recursos» y a «Plan y límites»; la
     antigua de las copias lleva a «Ajustes» › «Datos y copias».
  4. Quien no administra el negocio no tiene «Sistema» en el menú lateral: su dirección, también la de cualquiera de
     sus pestañas, le dice que no tiene acceso.
  5. Al final de «Uso y plan» salen las tarjetas que ponen ahí las apps encendidas en el negocio y que la persona puede
     ver, cada una con lo suyo: la de Impresión es «Tu impresora». Una app apagada no pone
     la suya; al encenderla o apagarla, la tarjeta aparece o se va sin recargar. Antes de ellas, en la app de ERPlora en
     Android con los avisos negados, la de los avisos de este dispositivo.
Entra: las tarjetas de las apps encendidas que la persona puede ver.
Sale: nada guardado.
Si falla: cada pestaña dice lo suyo. Si no se puede leer qué tarjetas tocan, no sale ninguna y el
resto de la pestaña sigue; una tarjeta que no carga se queda fuera y las demás salen.
Implicados: BASE-F40, BASE-F118, PRINTING-F21, BASE-F41, BASE-F42, BASE-F43, BASE-F133

### BASE-F40 Ver lo que usa el negocio y si tiene que ampliar el plan
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Uso y plan
Pasos:
  1. Abre «Sistema»: se abre «Uso y plan». Mientras carga: «Consultando el sistema…». Arriba, su plan («Plan Starter»)
     y, para el propietario, «Mejorar plan», que abre la página del plan de este negocio en erplora.com; al
     administrador, en la app instalada o donde ese enlace no sale, sin botón, «Los planes se gestionan desde tu cuenta
     de ERPlora, en erplora.com.».
  2. Debajo, una línea le dice si tiene que ampliar. En verde, «Tu plan te alcanza». En ámbar, «Te conviene ampliar:» y
     el motivo, con los archivos o los mensajes del asistente del mes desde el 80 %: «casi no te quedan archivos» o
     «casi no te quedan mensajes del asistente este mes». En rojo, «Tienes que ampliar:» y el motivo: «ya no caben más
     archivos», «se han acabado los mensajes del asistente de este mes» o «tu negocio se queda sin capacidad en los
     momentos de más trabajo».
     Con varios motivos, gana el más grave y, a igualdad, el más lleno. El verde sale solo cuando todo lo que aplica se
     ha podido leer: sin motivos, mientras algo contesta, «Comprobando tu plan…»; si algo no se ha podido leer, «No
     hemos podido comprobarlo todo», con «Reintentar». Un motivo se dice igual, porque sigue siendo cierto, y lo que su
     plan no incluye no queda por comprobar.
  3. «Lo que incluye tu plan», de lo más lleno a lo menos: «Archivos» («1,2 GB de 5 GB», con «Medido el 24 nov 2026»),
     «Apps», «Personas» y «Dispositivos» («3 de 5») y el asistente («120 de 500 al mes»), cada uno con su barra, del
     color de la línea de arriba. Desde el 80 %, los archivos y los mensajes del asistente dicen «Cerca»; al llegar al
     tope, cualquiera dice «Completo».
  4. Personas, dispositivos y apps al tope no cambian el color de arriba: un negocio Gratis con 1 de 1 dispositivo está
     bien. Debajo de la línea verde se lee «Personas al completo: para añadir más, amplía el plan.».
  5. Con tope 0, «3 · Sin límite», sin barra; las apps, también con un tope que las apps de ERPlora no alcanzan, como
     en Apps. Los mensajes del asistente no tienen esa posibilidad: con 0, «Tu plan no incluye asistente», sin barra, y
     no son motivo de nada.
  6. Al final de la lista, «Capacidad»: «2 de 5 conexiones», el máximo medido hoy frente a lo que de verdad
     tiene (lo que incluye su plan o, si es menos, lo que da el servicio), con su barra. Nunca va por porcentaje, porque
     con tope 1 la primera operación del día ya es el 100 %, sino por las veces que a alguien le salió «Demasiadas
     peticiones. Inténtalo de nuevo en un momento.»: «Se quedó corta 3 veces esta semana». Entonces, si un plan
     mayor daría más, sube al principio de la lista y la línea de arriba se pone en rojo.
  7. Si su plan ya incluye toda la capacidad que da el servicio, un plan mayor no le daría más: la fila no ofrece
     ampliar, no pone rojo arriba y, cuando se queda corta, dice «Ya tienes la capacidad máxima: cuéntanoslo en
     «Soporte».». Arriba tampoco sale el verde: la línea, neutra, dice «No hace falta que amplíes: ya tienes la capacidad
     máxima, pero a veces se queda corta.». Si hay otro motivo (los archivos o los mensajes), gana ese.
  8. «Para tu información», lo que ningún plan limita, sin barra ni pastilla: «Peticiones este mes», las que ha atendido
     el negocio desde el día 1; «Activas ahora», las personas con actividad en los últimos 5 minutos; «Últimos 30 días»
     y «Tamaño de la base», con «Medido el 24 nov 2026». Ni CPU ni memoria: no se pueden atribuir a un negocio, así que
     no salen, ni una frase en su lugar.
  9. Con motivos que el hub sabe sin preguntar a erplora.com (los archivos y la capacidad), la campana de quien
     administra el negocio lleva el aviso «1 límite del plan por revisar», que suma uno por motivo, con «Tu negocio
     está llegando a lo que incluye su plan: algunas cosas pueden pararse o ir lentas hasta que lo amplíes.», y «Ver el
     uso del plan» abre «Sistema» en «Uso y plan». Sin ellos, el aviso desaparece.
  10. Quien administra el negocio puede preguntar lo mismo al asistente («¿cuánto espacio me queda?», «¿cuántas
      peticiones llevamos este mes?») y contesta con estas cifras. Los mensajes del asistente del mes se los puede
      preguntar cualquiera.
Entra: lo que se mide de este negocio: cada noche, lo que ocupan sus archivos y su base de datos y las personas que
tuvieron actividad; durante el día, sus peticiones, sus conexiones y quién tiene actividad. Los topes del plan que
erplora.com le pasa al hub, las apps que eligió y los mensajes del asistente que cuenta erplora.com.
Sale: nada guardado al mirar la pantalla. Lo medido queda por negocio y día, y erplora.com lo recoge cada noche para
que el equipo de ERPlora vea lo mismo (HUBS-F22).
Si falla: «No se pudo consultar el sistema» — «Las métricas y los registros no están disponibles ahora. Puedes volver a
intentarlo.» con «Reintentar». Lo que aún no se ha medido lo dice, nunca con un cero: antes de la primera noche, «Se
mide cada noche: la primera cifra llega mañana.»; sin medida de la capacidad o de las peticiones hoy, «Todavía sin medir
hoy.»; si las peticiones o las veces que se quedó corta llevan contándose menos que su periodo, dicen «Desde el 24 nov
2026». Todos esos días son los del negocio, en su zona horaria. El asistente se pregunta a erplora.com aparte:
si no contesta, su fila dice «No disponible ahora», sin cifra, y la pantalla sigue. En una demo, en lugar de todo: «En una demo no se mide el uso: sus datos se borran al terminar.». Mientras el
hub no conoce el plan: «Todavía no conocemos el plan de este negocio: aparecerá en cuanto erplora.com lo envíe.» y, bajo
«Lo que usas», las cifras sin tope, barra, pastilla ni línea de arriba. El negocio propio de ERPlora no lo tendrá nunca:
en su lugar dice «Este es el negocio de ERPlora: no tiene plan.», con las mismas cifras.
Implicados: BASE-F10, BASE-F11, BASE-F39, BASE-F57, BASE-F72, BASE-F73, BASE-F135, HUBS-F21, HUBS-F22, BASE-F104

### BASE-F41 Saber qué versión corre y cuándo se actualizó
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Actualizaciones
Pasos:
  1. Abre la pestaña «Actualizaciones». El título es «Qué te hemos actualizado» y una pastilla dice por qué
     versión va el hub. Mientras carga: «Consultando la versión…».
  2. Debajo, el día en que se actualizó o, si no se sabe, «No sabemos cuándo se publicó esta versión.»: nunca una
     fecha inventada.
  3. Este hub se actualiza solo cuando publicamos una versión nueva, sin cortar el servicio: no tienes que instalar
     nada, y no hay botón de actualizar.
  4. Quien no administra el negocio no llega aquí, como al resto de «Sistema»: no lo tiene en el menú
     lateral y la dirección de la pestaña le dice que no tiene acceso.
Entra: la versión que corre y cuándo se publicó.
Sale: nada guardado.
Si falla: debajo del título y a lo ancho de la pestaña, «No se pudo consultar el sistema» — «Las métricas y los
registros no están disponibles ahora. Puedes volver a intentarlo.» con «Reintentar»; las novedades siguen debajo.
Implicados: BASE-F39, BASE-F116

### BASE-F42 Ver el registro de sucesos del sistema
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Registros
Pasos:
  1. Abre la pestaña «Registros»: el título es «Registro de eventos».
  2. Ve los 50 últimos sucesos entre las apps del negocio, el más reciente primero, con «Hora», «Nivel»
     («Información», «Aviso» o «Error», en una pastilla) y «Evento»: qué pasó, en su idioma («Se cobra una venta»), la
     app que lo anotó («ERPlora» cuando lo anotó el propio Hub), qué ha pasado con él (entregado, esperando, en «Eventos
     caídos»…) y, debajo y pequeño, su nombre interno para quien tenga que buscarlo. Nunca lo que llevaba dentro.
  3. Busca con «Buscar evento…» (por lo que pasó o por su nombre interno), filtra por nivel y va de 20 en 20. En el
     móvil, cada suceso deja a la vista su hora y su nivel, y lo que pasó se ve entero al abrir la fila.
  4. El registro se pone al día solo cuando un aviso cae, se reenvía o se descarta; lo demás, al volver a abrir la
     pestaña.
Entra: los últimos sucesos de este negocio, nunca los de otro.
Sale: nada guardado.
Si falla: «No se pudo cargar el registro. Comprueba la conexión y reintenta.» con «Reintentar». Sin sucesos: «Sin
eventos: todavía no ha pasado nada entre las apps de este negocio.».
Implicados: BASE-F39

### BASE-F43 Ver los eventos caídos
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Eventos caídos
Pasos:
  1. Llega desde el aviso de los eventos caídos de la campana o pulsando la pestaña «Eventos caídos».
  2. Mientras carga, la tabla lo dice. Cada aviso es una fila, la más reciente primero, por páginas: Cuándo pasó,
     Evento (lo que pasó, en su idioma: «Se cobra una venta»), Apps (de qué app a cuál iba, por ejemplo, de «Ventas /
     TPV» para «Facturación»; el propio Hub, «ERPlora»), Intentos, Último error (en una línea; uno
     largo acaba en «…» y se lee entero al pasar por encima, al tocarlo o bajo la fila abierta) y Nombre interno; lo
     que no cabe espera bajo la fila, que se abre con su flecha. El motivo de un rechazo del negocio se lee en su
     idioma, con los datos que nombra (por ejemplo, «Configura el emisor…» o «La venta 20261223-0003 aún no tiene
     factura: su rectificativa espera a que la tenga.»), y también el de un aviso que pasó del nivel más profundo de
     eventos; un fallo inesperado sale tal cual, con el nombre del error.
  3. En la fila, «Reenviar» y «Descartar». El asistente lo nombra igual en su tarjeta al reenviarlo o descartarlo («Se
     cobra una venta»). Arriba, «Reenviar todos». Si la app a la que iba ya no está activa, el evento dice que no se
     puede reenviar hasta activarla, sin «Reenviar».
  4. Con más de una página, la tabla pasa de página; en el teléfono, las filas siguientes llegan al bajar.
  5. La lista y la campana se ponen al día solas cuando un aviso cae, se reenvía o se descarta, y también cuando la
     app a la que iba hace por otro camino lo que pedía: si Facturación emite con «Emitir ahora» el documento de una
     venta, el aviso de esa venta se va solo.
  6. Sin ninguno: «Todo en orden» — «No hay eventos caídos. La cola de eventos vive en la base de datos: un reinicio
     nunca la pierde.».
Entra: los avisos entre apps de este negocio que agotaron sus reintentos, nunca los de otro.
Sale: nada guardado.
Si falla: «No se pudo consultar el sistema» — «No se pudo cargar la cola de eventos caídos. Comprueba la conexión y
reintenta.» con «Reintentar» a la vista: un fallo nunca sale como «Todo en orden».
Implicados: BASE-F10

### BASE-F44 Reenviar un evento caído
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Eventos caídos
Pasos:
  1. Quien arregló la causa (encendió la app, completó los datos del negocio…) pulsa «Reenviar» en su fila; el
     botón se desactiva mientras se hace.
  2. Sale «Evento reenviado.», la fila desaparece y la campana baja en el momento.
  3. El aviso vuelve a la cola con los intentos a cero y solo lo recibe la app que había fallado; si la causa
     sigue, vuelve a caer aquí.
Entra: el aviso elegido.
Sale: el aviso, otra vez en la cola; `base.failed_event.retried`.
Si falla: «No se pudo reenviar:» y el motivo: «ese evento ya no está en la cola; actualiza la lista.» (alguien lo
reenvió o lo descartó antes), «la app a la que iba ya no está activa en este negocio; actívala y vuelve a
reenviarlo.» o «solo el dueño o un administrador puede hacerlo.».
Implicados: BASE-F45, BASE-F46

### BASE-F45 Reenviar todos los eventos caídos
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Eventos caídos
Pasos:
  1. Tras un fallo que tumbó varios avisos, arregla la causa y pulsa «Reenviar todos» (solo sale con avisos en la
     lista).
  2. Confirma en «¿Reenviar todos los eventos caídos?» — «Los que se pueden reenviar vuelven a la cola; los que iban
     a una app parada se quedan aquí.» con «Reenviar todos» (o «Cancelar»: no pasa nada).
  3. Sale cuántos se reenviaron («Eventos reenviados: 2.») y la lista y la campana se vacían; si no había ninguno
     que se pudiera reenviar: «No había nada que reenviar.».
  4. Vuelven a la cola todos los reenviables del negocio, también los que no caben en la lista; los que iban a una
     app parada se quedan.
Entra: los avisos caídos de este negocio.
Sale: los avisos, otra vez en la cola; `base.failed_event.retried`, con cuántos.
Si falla: «No se pudo reenviar:» y el motivo, como en «Reenviar un evento caído».
Implicados: BASE-F44

### BASE-F46 Descartar un evento caído
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Eventos caídos
Pasos:
  1. Decide que un aviso no debe entregarse nunca (está repetido, ya se hizo a mano) y pulsa «Descartar» en su
     fila.
  2. Se abre la ventana «¿Descartar este evento para siempre?», que dice qué aviso, por lo que pasó («Se cobra una
     venta»), no llegará nunca a qué app y que se guarda quién lo descartó, cuándo y por qué, avisa «Si era una venta
     para Facturación, esa venta se queda sin factura.» y pide «Por qué (opcional)».
  3. Pulsa «Descartar para siempre» (o «Cancelar»: no pasa nada).
  4. Sale «Evento descartado (se guarda para auditoría).», la fila desaparece y la campana baja.
Entra: el aviso elegido y, si quiere, por qué.
Sale: el aviso cerrado para siempre, con quién, cuándo y por qué; no se borra ni se vuelve a intentar.
`base.failed_event.discarded`.
Si falla: «No se pudo descartar:» y el motivo, como en «Reenviar un evento caído».
Implicados: BASE-F44

### BASE-F47 Informar de un error de la pantalla sin que nadie lo pida
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
  1. La persona no hace nada: cuando la pantalla tiene un error que nadie recogió (también al pintar una parte de la
     pantalla o en una espera que falló sin tratar), se apunta solo.
  2. Se envía al hub sin ventana, sin captura y sin preguntar, aunque la pestaña se esté cerrando.
  3. Un error idéntico no se vuelve a enviar en 30 segundos, y se recuerdan como mucho 50 distintos. Un aviso del
     propio navegador que no es un error de la pantalla, el de que dejó parte del dibujo para el momento siguiente, no
     se envía: no rompe nada y ninguna app lo puede arreglar.
  4. El hub lo deja en su registro de errores con el negocio, la persona y la pantalla donde pasó.
Entra: el mensaje del error, su traza y la pantalla, solo con sesión.
Sale: una línea en el registro de errores del hub; en el navegador no se guarda nada.
Si falla: no pasa nada visible: el envío no se reintenta ni genera otro informe. Sin sesión, o con más de 30
informes por minuto de la misma persona, el hub no lo apunta. Para contar un fallo a mano, «Reportar un problema» del
menú de usuario (BASE-F108).
Implicados: ninguno

### BASE-F48 Abrir Ajustes y moverse por sus pestañas
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Ajustes · General, Ajustes · Negocio, Ajustes · Impresión, Ajustes · Campos, Ajustes · Datos y copias
Operaciones: ninguna
Pasos:
  1. Pulsa «Ajustes» en el menú lateral, o llega desde un enlace de otra pantalla.
  2. Abajo, las pestañas «General», «Negocio», «Impresión», «Campos» y «Datos y copias», cada una solo para quien puede usar lo
     que lleva: «Impresión», para quien configura la app Impresión (propietario, administrador y responsable), «Campos», para quien configura los campos propios (los mismos), y «Datos
     y copias», para quien administra el negocio. Un empleado tiene «General» y «Negocio». Se abre «General». La pestaña
     elegida queda en el enlace, así que un enlace guardado vuelve a ella y Atrás sale de Ajustes en vez de recorrer sus
     pestañas. En el móvil caben las cinco, enteras.
  3. Los enlaces antiguos siguen llevando a su sitio: el de la antigua «General» abre «General», el de la antigua
     pestaña de impuestos abre «Negocio», y el de una pestaña que ya no existe, o que la persona no tiene, abre la
     primera.
  4. En «Impresión», «Impresoras y tique» («Da de alta tu impresora y configura el tique impreso y digital»)
     abre la app Impresión; si no está, dice «Instala la app Impresión para dar de alta tu impresora y configurar
     el tique» y lleva a Apps, a «Añadir apps».
Entra: las apps del negocio.
Sale: nada guardado.
Si falla: no falla: es navegación. Cada pestaña dice en ella misma si no ha podido cargar lo suyo.
Implicados: PRINTING-F06, BASE-F29, BASE-F49, BASE-F62

### BASE-F145 Añadir a las fichas los campos propios del negocio
Estado: hecho
Actor: propietario, administrador, responsable; un empleado, pidiéndoselo al asistente y con el PIN de un responsable
Pantalla: Ajustes · Campos
Operaciones: `base.record_field.entities`, `base.record_field.list`, `base.record_field.create`, `base.record_field.update`, `base.record_field.delete`
Pasos:
  1. En «Campos de» elige las fichas a las que quiere añadir un dato; salen las de las apps encendidas que los
     admiten.
  2. Pulsa «Añadir» («Nuevo campo personalizado»): «Nombre», «Tipo» («Texto», «Número», «Fecha», «Sí/No», «Selección»
     o «Texto largo»), las «Opciones» si es de selección, «Orden» y, si hace falta, «Obligatorio».
  3. Pulsa «Guardar»: sale «Campo creado», y el campo aparece en todas esas fichas, al crearlas, al verlas y al editarlas,
     con su forma. Los campos salen siempre en el mismo orden: por «Orden» y, si dos tienen el mismo, por nombre.
  4. Al editar («Editar · Talla») aparece «Activo»: un campo inactivo no sale en las fichas ni se exige, y sus valores
     se quedan. Se cambia todo menos el tipo, si ya hay fichas con un valor. Quitar una opción no toca las fichas que la
     tenían: la conservan y se siguen pudiendo editar. Esa ventana tiene su propia dirección y «Copiar enlace».
  5. «Eliminar» pregunta antes («¿Eliminar Talla? Se borran también los valores guardados.»): el campo y lo que cada
     ficha guardaba en él se borran, y sale «Campo Talla eliminado».
Entra: la definición del campo.
Sale: el campo y su aviso (`base.record_field.created`, `.updated`, `.deleted`). «Obligatorio» solo se exige al guardar
la ficha completa en su formulario, nunca en un alta rápida, al importarla ni cuando la crea otra app. Los valores son
datos internos del negocio: no se imprimen ni salen en la web pública, el TPV ni la reserva online.
Si falla: «Ya hay un campo con ese nombre. Elige otro nombre.» debajo de «Nombre»; un campo de selección sin opciones,
«Añade al menos una opción.»; cambiar el tipo de un campo con valores, «Este campo ya tiene valores: su tipo no se puede
cambiar.». El motivo de un campo se quita en cuanto se corrige ese campo. El enlace de un campo que ya no existe dice
«Ese campo ya no existe.» y deja la lista.
Implicados: BASE-F48, BASE-F84, BASE-F35, CUSTOMER-F03, CUSTOMER-F04, CUSTOMER-F13, CUSTOMER-F16, CUSTOMER-F33

### BASE-F49 Ver el país del negocio
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Ajustes · Negocio
Pasos:
  1. En «Negocio», «País» («El de sus impuestos y sus facturas») dice, en el idioma de la persona, el país con
     el que el negocio se dio de alta en erplora.com.
  2. Aquí no se elige: debajo pone «El país no cambia una vez listo el negocio.», porque sus facturas son de un
     país. Mientras el negocio se prepara, se cambia en erplora.com.
Entra: el país con el que erplora.com dio de alta el negocio.
Sale: nada guardado; con él, las plantillas del negocio salen primero y «Termina de configurar tu negocio» sabe
qué pasos le tocan.
Si falla: si los datos del negocio no se pueden leer, «No se pudieron cargar los datos del negocio» con
«Reintentar». Una demo no tiene país: «—».
Implicados: HUBS-F15, BASE-F01, BASE-F29

### BASE-F50 Ver la moneda del negocio
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Ajustes · Negocio, Inicio · Resumen, Inicio · Actividad
Pasos:
  1. En «Negocio», «Moneda» («La de su país, para precios y totales») dice la moneda con su código y su nombre
     en el idioma de la persona: «EUR · Euro».
  2. No se elige: es la del país del negocio, como en los terminales de cobro del mercado. Un negocio sin país
     (una demo) va en euros.
  3. En el Inicio, los importes de los paneles (como «Ventas últimos 7 días») y de «Actividad» van en esa moneda,
     con su símbolo y sus decimales, como los imprime una caja de ese país: «zł» en un negocio de Polonia, «€» en
     uno de España. Mientras el negocio no ha contestado, el importe sale como «—», nunca en otra moneda ni con
     decimales supuestos.
  4. Las apps que enseñan precios o importes van en esa misma moneda, también Citas (el precio de cada servicio
     al reservar y el «Total» de la cita) y la vista previa de Reserva online.
Entra: el país del negocio.
Sale: nada guardado.
Si falla: como en «Ver el país del negocio».
Implicados: BASE-F49

### BASE-F134 Poner el logo del negocio
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Negocio
Pasos:
  1. En «Negocio», la tarjeta «Logo» enseña el logo del negocio y, a su lado, «Así sale en el papel»: el mismo logo en
     blanco y negro, del tamaño con que lo imprime la impresora de tiques. Sin logo, «Todavía no hay imagen».
  2. Pulsa **Elegir imagen** y elige una imagen JPG, PNG o WebP (hasta 5 MB y 8000 píxeles por lado): se guarda al
     momento, sin otro botón, y salen las dos imágenes. **Cambiar imagen** pone otra en su lugar y **Quitar** deja el
     negocio sin logo.
  3. El logo es uno por negocio y lo usa quien lo necesita: la página de reservas lo enseña arriba y la impresora de
     tiques lo imprime en blanco y negro, centrado, en el tique y en la factura (debajo del QR fiscal, que va primero) y
     arriba del todo en la cuenta de la mesa, si «Imprimir el logo» de Impresión está encendido. El A4 de las facturas y
     de los presupuestos lo lleva arriba, a color, salvo que su modelo tenga un logo propio.
Entra: la imagen que elige el negocio.
Sale: el logo del negocio y su versión para el papel (blanco y negro, como mucho 384 puntos de ancho y 200 de alto,
con tramado), guardados juntos; `base.business.get` da sus dos direcciones (`logo_url`, `logo_print_url`), servidas
desde la dirección del propio negocio. Evento `base.business.logo_changed`.
Si falla: un archivo que no es una imagen JPG, PNG o WebP, que pesa más de 5 MB o que mide más de 8000 píxeles por lado
se rechaza debajo de la imagen («Este archivo no es una imagen PNG.», «La imagen ocupa más de 5 MB. Elige una más
pequeña.») y el logo se queda como estaba; uno que no cabe en el espacio del plan, con el aviso de Archivos. Si no se
puede quitar, debajo sale «No se pudo quitar el logo.». Quien no administra el negocio lo ve sin poder cambiarlo:
«Solo el propietario o un administrador cambian el logo.».
Implicados: ONLINE_BOOKING-F01, ONLINE_BOOKING-F07, PRINTING-F06, PRINTING-F24, INVOICE-F18, INVOICE-F33, INVOICE-F39

### BASE-F51 Cambiar el idioma del negocio en erplora.com
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · Negocio
Pasos:
  1. En «Negocio», «Idioma del negocio» («El de quien no haya elegido el suyo») dice el idioma del negocio por su
     nombre.
  2. Pulsa «Cambiar en erplora.com»: se abren en otra pestaña (en la app instalada, en el navegador del dispositivo)
     los ajustes del negocio en erplora.com, donde lo cambia y pulsa «Guardar cambios». En la app de
     Google Play el botón no está: se cambia en erplora.com desde un navegador.
  3. Sin recargar, «Negocio» enseña el idioma nuevo en cuanto el negocio lo recibe; igual con el nombre y la zona
     horaria.
Entra: el idioma que guardó erplora.com.
Sale: nada guardado en el negocio: lo recibe de erplora.com (`base.hub.registered`). Quien no ha elegido un idioma
propio en «Mi perfil» ve el hub en el del negocio, entre con su PIN, su placa o su cuenta, no en el de su navegador
ni en el de su cuenta de erplora.com; cuando el negocio lo cambia, en el nuevo al recargar (BASE-F64).
Si falla: si el negocio no responde, erplora.com se queda con el cambio y se lo vuelve a mandar;
mientras tanto, «Negocio» sigue con el anterior. Quien no administra el negocio no ve el botón: «Solo el
propietario o un administrador los cambian, en erplora.com.». En una demo, «Esta demo no tiene un negocio en
erplora.com: sus datos no se cambian.».
Implicados: HUBS-F15, HUBS-F08, BASE-F64

### BASE-F52 Entrar con la cuenta de erplora.com
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Acceso
Pasos:
  1. Abre el negocio sin sesión. En un dispositivo que no ofrece PIN va directo a la entrada de erplora.com para
     este negocio; en una caja que sí lo ofrece sale **Acceso** y pulsa la pestaña «Cuenta» y después «Entrar con
     tu cuenta».
  2. En erplora.com entra como siempre: email y contraseña, Google o su código de verificación. En una caja lo pide
     siempre, aunque ese navegador ya tenga abierta la sesión de erplora.com de alguien; en un dispositivo que se
     quitó del negocio, también (BASE-F70).
  3. Vuelve al negocio ya dentro, en la pantalla que había pedido (un enlace a una pestaña, como
     `/settings#data` o `/system#plan`, vuelve a esa pestaña) o en **Inicio**. Si este dispositivo pide PIN,
     el negocio ya entra en sus cajas con PIN y la persona aún no tiene uno, antes le pide elegirlo (BASE-F54). Si
     entrar aquí cerraría la sesión de otro dispositivo, porque el plan no cubre más a la vez, antes lo pregunta
     (BASE-F57).
Entra: la cuenta que comprueba erplora.com; este navegador.
Sale: la sesión de la persona en este negocio y este navegador convertido en un dispositivo de confianza del
negocio (sale en «Dispositivos», compartido mientras nadie diga lo contrario). La sesión dura un turno de 12 horas
en un dispositivo compartido, 30 días en uno personal y como mucho 1 hora si el negocio pide siempre el PIN. En una
caja (también en el primer navegador que entra en un negocio que ya entra con PIN) erplora.com no se queda con la
sesión: la siguiente persona no encuentra detrás la cuenta de nadie.
Si falla: erplora.com dice por qué no entra (credenciales, verificación, «No tienes acceso a este hub»); el
negocio no guarda nada hasta que vuelve con la persona identificada.
Implicados: BASE-F13, BASE-F57

### BASE-F53 Entrar desde el panel de erplora.com sin volver a teclear la contraseña
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Acceso
Operaciones: ninguna
Pasos:
  1. En erplora.com, con la sesión abierta, pulsa entrar en su negocio o acepta su invitación a él.
  2. El negocio se abre con la persona ya dentro, en **Inicio**, sin pasar por ninguna pantalla de entrada. En una
     caja del negocio en la que no hay nadie dentro no: antes se identifica ahí, con el PIN en **Acceso** o entrando
     de nuevo en erplora.com (BASE-F52).
  3. Si en una caja del negocio ya hay alguien dentro y es la misma persona, el negocio se abre y sigue como estaba,
     con la misma sesión y sin pedir el PIN. Si es otra, se identifica en **Acceso** como cuando no hay nadie dentro,
     también si viene de un enlace de fuera; quien estaba sigue dentro hasta que ella entra, y entonces su sesión se
     cierra en ese navegador, como en «Cambiar de usuario» (BASE-F60).
  4. Donde no se pide el PIN (un dispositivo personal, o un negocio que no lo usa) entra quien viene de erplora.com,
     haya o no alguien dentro.
Entra: el pase de un solo uso que da erplora.com, que dice quién es la persona. Un enlace de las propias páginas del
negocio no trae pase y se abre con quien ya está dentro; el «Entrar» de una web con dominio propio cuenta como venir
de fuera.
Sale: lo mismo que BASE-F52: la sesión y este navegador como dispositivo de confianza del negocio, así que
después ofrece el pinpad, sale en «Dispositivos» y su modo se puede cambiar.
Si falla: un pase caducado o ya usado no abre nada ni cierra la sesión que hubiera: el negocio vuelve a pedir la entrada
de erplora.com o, en una caja, muestra **Acceso**. Si en erplora.com ya no hay nadie con la sesión abierta, la pide
allí, y mientras tanto en el negocio sigue quien estaba.
Implicados: BASE-F52

### BASE-F54 Elegir el PIN la primera vez que se entra en una caja
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Crea tu PIN de acceso
Pasos:
  1. Tras entrar con la cuenta (BASE-F52) en un dispositivo compartido de un negocio que pide PIN, donde otra
     persona ya entra con el suyo, y si la persona aún no tiene PIN, sale «Crea tu PIN de acceso» — «Con él
     entrarás en esta caja sin tu contraseña.».
  2. Teclea el PIN en el teclado de círculos: «Elige un PIN de {n} dígitos» (4 o 6, lo que diga el negocio).
  3. Repite: «Confirma tu PIN». Al acertar se guarda y entra donde iba.
  4. «Ahora no» lo deja para más tarde: entra igual y puede elegirlo en **Mi perfil** (BASE-F65).
Entra: la sesión recién abierta; los dígitos del PIN del negocio.
Sale: el PIN de la persona, guardado cifrado; su cara aparece en «Cambiar de usuario» al momento y en el pinpad
de **Acceso** en menos de un minuto.
Si falla: la repetición no coincide: «Los PIN no coinciden, inténtalo de nuevo» y vuelve al primer paso. Dígitos
repetidos o seguidos: «Ese PIN es demasiado fácil de adivinar: evita dígitos repetidos (1111) y secuencias
(1234).». Ya lo usa otra persona: «Ese PIN ya lo tiene otra persona activa: elige otro.». Sin conexión: «No se
pudo guardar el PIN. Vuelve a intentarlo.». Un negocio en el que nadie tiene PIN no lo pide al entrar: el primero
se elige en **Mi perfil**.
Implicados: BASE-F52, BASE-F65

### BASE-F55 Entrar con PIN
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Acceso
Pasos:
  1. En un dispositivo compartido de un negocio que pide PIN, **Acceso** abre en la pestaña «PIN»: «Introduce tu
     PIN», «…o pasa tu placa: no hace falta elegir tu nombre antes.» y «Elige tu usuario» con una cara por
     persona (iniciales y nombre; nunca su correo). El nombre es el de su perfil en este negocio; sin él, el de su
     ficha de Personal vinculada (STAFF-F03), y si tampoco la tiene, el de su cuenta. Es igual para todos los roles, y
     lo que va antes de la @ de su correo no cuenta como nombre mientras haya otro. Con una sola persona, ya sale
     elegida.
  2. Toca tu nombre: sale «PIN de {name}» y el teclado con tantos círculos como dígitos tenga tu PIN, también si lo
     elegiste antes de que el negocio cambiara los dígitos del PIN (BASE-F66). La flecha («Cambiar usuario») vuelve a
     las caras. El teclado se ve entero, hasta el 0 y el de borrar, sin
     desplazar la pantalla: en una tablet en horizontal (también dentro de su navegador), un portátil o un móvil
     bajo, el nombre sale sin la cara grande y las teclas se juntan algo, siempre del tamaño de un dedo.
  3. Teclea el PIN: entra solo al último dígito, sin botón.
  4. Entras en la pantalla que habías pedido o en **Inicio**. El pie dice «ERPlora · dispositivo de confianza». Si
     entrar aquí cerraría la sesión de otro dispositivo, porque el plan no cubre más a la vez, antes lo pregunta
     (BASE-F57).
Entra: las personas del negocio con PIN, releídas cada minuto y al volver a la pantalla: quien recibe un PIN
aparece y quien se va desaparece sin recargar. Solo las ve un dispositivo compartido del negocio que las dejaría
entrar.
Sale: la sesión de esa persona en este dispositivo, por un turno (como mucho 1 hora si el negocio pide siempre el
PIN), en su idioma desde el primer momento. Funciona aunque erplora.com no responda.
Si falla: PIN erróneo: los círculos se vacían y debajo «PIN incorrecto.». Cinco PIN erróneos seguidos para una
persona, o demasiados desde la misma conexión: «Demasiados intentos fallidos.» y los minutos que tiene que esperar.
Un dispositivo en el que nunca se entró con una cuenta, o que un administrador quitó: «En este dispositivo
todavía no funciona el PIN. Entra una vez con tu cuenta aquí y a partir de entonces sí funcionará.». Sin
conexión, «No se pudo entrar. Comprueba la conexión e inténtalo de nuevo.»; si no se puede leer quién trabaja
aquí, «No se pudo cargar el pinpad. Puedes entrar con tu cuenta.».
Implicados: BASE-F54, BASE-F57, BASE-F67, STAFF-F03

### BASE-F56 Entrar pasando la placa
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Acceso
Pasos:
  1. En la pestaña «PIN» de **Acceso** (con persona elegida o sin ella), pasa la tarjeta por el lector. No hace
     falta tocar ningún campo.
  2. La pantalla reconoce la ráfaga del lector por su velocidad (una persona tecleando nunca es una placa).
  3. Entras como el dueño de la tarjeta.
Entra: el número que lee el lector. Solo se atiende en la pestaña «PIN» de un dispositivo que ofrece el pinpad y
en **Cambiar de usuario**; en «Cuenta» o mientras se elige el PIN, no.
Sale: lo mismo que BASE-F55.
Si falla: una tarjeta que no es de nadie o cuyo dueño ya no está: «Esa placa no abre nada aquí. Entra con tu PIN
o pídeselo a un administrador.»; cuenta como un intento fallido. El pinpad sigue disponible.
Implicados: BASE-F55

### BASE-F57 Perder la sesión porque se abrió en otro dispositivo
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Acceso
Pasos:
  1. El plan del negocio cubre un número de dispositivos a la vez (el Gratis, uno) y alguien entra en otro, con su
     cuenta (BASE-F52, BASE-F53) o con su PIN o su placa (BASE-F55, BASE-F56), mientras los que cubre el plan tienen
     su sesión abierta.
  2. Antes de entrar, **Acceso** pregunta «Se cerrará la sesión de otro dispositivo» — «Tu plan cubre un dispositivo
     a la vez. Si entras aquí, se cerrará la sesión de este y dejará de funcionar hasta que alguien vuelva a entrar en
     él:» y debajo el dispositivo que se queda fuera (el que lleva más tiempo sin entrar): su nombre en
     «Dispositivos» (sin nombre, su navegador), quién lo usó por última vez y lo que hace para las apps (el que
     imprime: «Imprime en Barra, Cocina», PRINTING-F18). En el navegador, debajo, «Mejorar plan». Botones «Entrar
     aquí» y «Cancelar».
  3. «Cancelar» no cierra nada: el otro dispositivo sigue con su sesión y esta pantalla se queda en **Acceso**, desde
     donde se puede volver a entrar. La pregunta espera 5 minutos; pasados, **Acceso** dice «Aquí ya no hay ninguna
     entrada pendiente: vuelve a entrar.».
  4. «Entrar aquí» entra donde iba, con el rol que la persona tiene en el negocio en ese momento (si se lo cambiaron
     mientras esperaba, con el nuevo), y en ese momento se cierra la sesión del otro dispositivo: lo que tiene abierto
     deja de ponerse al día.
  5. La siguiente pantalla del otro dispositivo es **Acceso**, que arriba dice «Sesión abierta en otro dispositivo»
     — «Tu plan cubre un dispositivo a la vez: vuelve a entrar para usarlo aquí.» con «Mejorar plan» en el navegador
     (en la app instalada no está: lo que vende solo está en la web). El aviso ocupa el sitio del logotipo, de «…o
     pasa tu placa…» (la placa sigue entrando) y de «Introduce tu PIN», así que el teclado del PIN se ve entero
     debajo, hasta el 0 y el de borrar, sin desplazar la pantalla, también con un nombre que ocupa dos líneas: en una
     tablet en horizontal (en la app o en su navegador), un portátil y un móvil, con el Hub instalado o en su
     navegador, bajo sus barras (en una pantalla muy baja, las teclas a la medida de un dedo).
  6. Desde ahí puede volver a entrar (con la misma pregunta, y cierra la del otro) o ir a ampliar el plan a
     erplora.com.
Entra: los dispositivos que cubre el plan y las personas del negocio con su rol, que erplora.com le pasa al negocio;
lo que cada app dice de un dispositivo (Impresión: las impresoras activas en las que imprime).
Sale: mientras pregunta, nada. Al entrar, las sesiones de los dispositivos que sobran, cerradas, y el motivo guardado
en cada uno para decírselo. Si el que pierde la sesión es el que imprime, Impresión lo dice en su lista de
dispositivos y en la cola en vez de «Dispositivo apagado» (PRINTING-F18, PRINTING-F01).
Si falla: sin tope en el plan, o si entrar no deja fuera a nadie (se vuelve a entrar en el mismo dispositivo, o los
demás no tienen sesión), se entra sin preguntar. Si no se puede leer qué dispositivo se queda fuera, la pregunta dice
«No se pudo conectar con el negocio. Comprueba la conexión e inténtalo de nuevo.» y deja igualmente entrar o
cancelar. Una persona que mientras tanto ya no puede entrar, porque la quitaron del negocio o desactivaron su cuenta:
«Esta cuenta ya no puede entrar en este negocio.». La entrada del soporte de ERPlora no es un dispositivo del negocio:
ni pregunta ni cierra nada.
Implicados: BASE-F11, BASE-F40, BASE-F52, BASE-F53, BASE-F55, BASE-F56, PRINTING-F01, PRINTING-F18

### BASE-F58 La sesión termina mientras se trabaja
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Acceso
Pasos:
  1. La sesión termina: acaba el turno (12 horas en un dispositivo compartido, 30 días en uno personal, 1 hora si
     el negocio pide siempre el PIN), un administrador quita el dispositivo o la persona deja el negocio.
  2. Lo siguiente que abre la lleva a la entrada; si la sesión se cerró porque quitaron el dispositivo o la
     persona dejó el negocio, lo que tiene abierto se entera al momento. Mientras la página vuelve a cargar, no enseña
     ningún error: la lista que abría sigue como estaba y la acción que pidió no contesta.
  3. En una caja con pinpad, **Acceso** dice arriba «Tu sesión ha terminado» — «Caducó o se cerró. Vuelve a
     entrar.» y, debajo, el teclado entero, sin desplazar la pantalla (también en una tablet en horizontal o un móvil
     bajo): el aviso ocupa el sitio del logotipo, de «…o pasa tu placa…» y de «Introduce tu PIN», y la siguiente persona entra con su PIN. En un dispositivo sin pinpad va a la entrada de erplora.com,
     que la devuelve dentro si su sesión allí sigue abierta. Si la sesión se cerró porque quitaron el dispositivo,
     erplora.com pide siempre la cuenta (BASE-F70).
Entra: la sesión que ya no existe.
Sale: nada guardado; la venta a medias la conserva su app.
Si falla: sin red, la pantalla no da la sesión por terminada. Si la página ya volvió a cargar por lo mismo hace menos de
30 segundos, no vuelve a cargar: la lista dice, en el idioma de la persona, «Inicia sesión para continuar.» con
«Reintentar».
Implicados: BASE-F13, BASE-F70

### BASE-F59 Cerrar la sesión de una caja que nadie toca
Estado: hecho
Actor: sistema
Pantalla: Acceso
Pasos:
  1. El negocio eligió en **Ajustes › General**, bajo «Volver a preguntar tras inactividad», unos minutos (1, 5,
     10, 15 o 30) y este dispositivo es compartido.
  2. Nadie toca la pantalla (ni dedo, ni tecla, ni rueda) durante esos minutos en ninguna de las pestañas del negocio
     abiertas en ese navegador; abrir una también cuenta. Con el negocio en dos pestañas, la que nadie toca no cierra
     la sesión de la que se está usando.
  3. La sesión se cierra y la caja vuelve a **Acceso**, al pinpad, también con algo escrito sin guardar en la pantalla:
     no hay nadie delante para contestar, así que no pregunta.
Entra: los minutos del negocio, que llegan con la propia página. Si el negocio los cambia con la caja ya abierta, o
este dispositivo deja de ser compartido, la caja cuenta con los nuevos desde ese momento, sin recargar: con «1 min»
se cierra al minuto sin tocarla y con «Hasta cerrar sesión» deja de cerrarse.
Sale: la sesión cerrada en el negocio. La cuenta abierta la conserva su app.
Si falla: con «Hasta cerrar sesión», en un dispositivo personal o donde no se pide PIN no se cierra nada; aunque
la pantalla se quede colgada, una sesión abierta mientras el negocio pide siempre el PIN no dura más de 1 hora. Si
la caja no consigue leer los minutos nuevos, sigue con los que tenía. Si el navegador no deja guardar datos de la
página, cada pestaña cuenta sus propios minutos.
Implicados: BASE-F67

### BASE-F60 Cambiar de usuario sin perder la venta
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Cambiar de usuario
Pasos:
  1. En una caja compartida de un negocio que pide PIN, abre la tarjeta de usuario del menú y pulsa «Cambiar de
     usuario» (no sale en ningún otro caso). Sale en cuanto alguien del negocio se pone su PIN, también desde otro
     dispositivo, y se va si deja de haber PIN o el negocio quita el pinpad, sin recargar la caja.
  2. Sobre la pantalla en curso se abre **Cambiar de usuario**: «La venta sigue abierta. A partir de ahora queda a
     nombre de quien entre aquí.» y «¿Quién se pone?» con una cara por persona.
  3. Toca la tuya y teclea el PIN, o pasa tu placa. La flecha («Otra persona») vuelve a las caras; «Cancelar»
     vuelve sin cambiar nada.
  4. Sale «Ahora atiende {name}» y la pantalla sigue donde estaba, cargada de nuevo para quien entró: lo que se ve
     es lo que su rol permite, y volver atrás ya no lleva a las pantallas de quien se fue. La cuenta abierta de la caja
     sigue en pantalla, con sus líneas, y lo siguiente queda a nombre de quien entró.
  5. Si el negocio está abierto en más pestañas del mismo navegador, cada una se carga de nuevo, en la pantalla en
     que estaba, con quien entró. Lo que hubiera sin guardar en ellas era de quien se fue y se pierde: el navegador
     no pregunta (BASE-F143).
Entra: el nombre y el PIN (o la placa) de quien entra; la sesión de quien sale.
Sale: la sesión de quien entra; la de quien sale se cierra solo cuando la nueva está abierta. La apariencia de
quien se fue se olvida, y erplora.com no queda a nombre de nadie en una sesión de PIN.
Si falla: PIN erróneo: «PIN incorrecto.» y quien estaba dentro sigue dentro. Demasiados intentos: «Demasiados
intentos fallidos.» y los minutos que tiene que esperar. Nadie con PIN: «Aquí nadie tiene PIN todavía: se
pone en Mi perfil o en Empleados.». Sin poder leer quién trabaja aquí: «No se pudo cargar quién trabaja aquí.
Comprueba la conexión e inténtalo de nuevo.».
Implicados: BASE-F55, BASE-F56

### BASE-F61 Cerrar sesión
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: El menú de usuario
Operaciones: ninguna
Pasos:
  1. Abre la tarjeta de usuario arriba del menú lateral (en el móvil, primero el menú con el botón de la barra).
  2. Pulsa «Cerrar sesión».
  3. En una caja con pinpad vuelve a **Acceso**, lista para la siguiente persona, sin la cuenta de erplora.com de nadie
     detrás: «Entrar con tu cuenta» pide de nuevo entrar en erplora.com. En otro dispositivo, erplora.com
     pregunta si se cierra también su sesión: «Cerrar sesión» la cierra también y erplora.com pide entrar de
     nuevo; «Seguir conectado» la deja abierta y enseña los negocios de la cuenta.
  4. Si se lo pide al asistente («ciérrame la sesión en esta tableta»), le dice que se cierra con «Cerrar sesión» de
     la tarjeta de usuario: ninguna herramienta cierra la sesión, y quitar el dispositivo (BASE-F70) es para uno
     perdido.
Entra: la sesión.
Sale: la sesión cerrada en el negocio; la de erplora.com, en otro dispositivo, solo si la persona lo confirma (una
caja no la guarda, BASE-F52).
Si falla: si el negocio no contesta, la sesión caduca sola.
Implicados: BASE-F113 (en la app de Android, antes de salir deja de estar a la escucha); HUB_APP-F04 (ERPlora/app: dentro
de la aplicación, «Cambiar de negocio» de la barra cierra la sesión igual y solo después olvida el negocio)

### BASE-F62 Decidir si este dispositivo es compartido o personal
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. Desde el propio dispositivo, abre **Ajustes**; en «Este dispositivo» se decide cómo pregunta este dispositivo
     quién lo está usando. Cada dispositivo del negocio se decide por separado.
  2. Elige «Compartido — una caja o tablet que usan varias personas» («Pide PIN al entrar y lo olvida al acabar el
     turno, así que cada venta queda atribuida a quien la hizo.») o «Personal — un dispositivo que solo usas tú»
     («La sesión se queda abierta y nunca pide PIN.»).
  3. Se guarda al momento; la marca se mueve cuando el negocio lo confirma.
  4. La entrada de este dispositivo cambia en consecuencia: pinpad en compartido, solo la cuenta en personal.
Entra: el dispositivo desde el que se pide (nunca otro).
Sale: el modo del dispositivo, con quién y cuándo lo eligió.
Si falla: quien no administra ve las opciones apagadas y «Solo un administrador puede cambiar cómo entra la gente
en este dispositivo.». Un navegador en el que nunca se entró con la cuenta: «Este navegador todavía no es un
dispositivo del negocio: entra una vez aquí con tu cuenta y podrás elegir.». Sin conexión: «No se pudo cambiar
este dispositivo. Comprueba la conexión e inténtalo de nuevo.».
Implicados: BASE-F55

### BASE-F63 Abrir un hub que todavía no está dado de alta
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Estamos preparando tu negocio
Operaciones: ninguna
Pasos:
  1. Abre la dirección de un negocio que erplora.com aún está preparando (recién creado).
  2. Sale «Estamos preparando tu negocio» — «Tarda unos segundos. Esta página se actualiza sola.».
  3. Cuando está listo, la página se actualiza y entra como siempre, con Impuestos ya activa (BASE-F14).
Entra: el estado del negocio que le pasa erplora.com.
Sale: nada guardado.
Si falla: una dirección que no es de ningún negocio dice «Este negocio no existe», en el idioma del navegador, con
«Ir a ERPlora»; un negocio dado de baja dice «Este negocio ya no está disponible», con el mismo camino. Mientras el personal de ERPlora tiene congelada la plataforma por una subida de la base de datos
(unos minutos, hub#930), el negocio espera a prepararse: la página sigue en «Estamos preparando tu negocio» y entra
sola en cuanto se descongela y termina.
Implicados: ninguno

### BASE-F64 Cambiar mis datos, foto, idioma y apariencia
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Mi perfil
Pasos:
  1. Abre la tarjeta de usuario del menú y pulsa «Perfil». Arriba, su cara, su nombre y su rol: su identidad
     y sus preferencias personales en este negocio. El rol es el que manda en lo que puede hacer aquí, el mismo que
     dice la columna «Rol» de Empleados › Personal: el rol propio del negocio, con el nombre que le dio, cuando lo
     tiene, y si no, el de su invitación; el propietario y la gestoría, siempre el de su invitación. «Datos de la
     cuenta» lo repite: «Rol en este negocio: Camarero». Si le dan otro rol o se lo renombran con la pantalla
     abierta, la pantalla lo dice al momento, sin recargar.
  2. En «Datos de la cuenta» cambia «Nombre», «Apellidos» o «Correo electrónico» («Solo para contactarte: no es el
     correo con el que entras.») y pulsa «Guardar mis datos»: «Perfil guardado», y el menú lateral ya dice el nombre nuevo, sin recargar.
     El botón se enciende al cambiar algo, y lo que se cambia mientras se guarda se queda como se escribió, sin
     guardar hasta que se pulse otra vez. Salir de **Mi perfil** con un dato cambiado sin guardar pregunta antes
     «¿Descartar los cambios?»: «Seguir editando» lo conserva y «Descartar cambios» sale sin él, y Mi perfil, abierto
     otra vez, sale con los datos guardados.
     Mientras no los cambie aquí, «Nombre» y «Apellidos» traen los de su cuenta de erplora.com, cada uno en el suyo.
     Si su cuenta de erplora.com no tiene nombre, «Nombre» trae lo que va antes de la @ de su correo, nunca el correo
     entero.
  3. «Elegir imagen» sube una foto JPG, PNG o WebP de hasta 2 MB («Foto actualizada»); «Quitar» la borra («Foto
     quitada»).
  4. En «Preferencias», «Idioma» («Usar el idioma del negocio», «Español», «English») y «Apariencia» («Paleta de
     tema», «Tema»: «Sistema (auto)», «Claro», «Oscuro») se guardan al elegir y se aplican al momento en cualquier
     dispositivo; «Usar la apariencia del negocio» deshace lo propio. «Tamaño de la interfaz» (60, 70, 80, 90, 100,
     110 o 120 %, por defecto 100 %; «Escala toda la interfaz del 60 % al 120 %. Se guarda en este dispositivo, para
     quien lo use.») se aplica al momento y lo guarda este dispositivo, no la cuenta: cada dispositivo recuerda el suyo, sea
     quien sea quien entre, y «Usar la apariencia del negocio» no lo toca. El idioma pasa a toda la aplicación abierta, también a
     los textos que manda el servidor (el menú lateral, «Mis apps», el checklist, los paneles de Inicio y la campana),
     sin recargar ni volver a Inicio, y lo mismo en sus otros dispositivos con la sesión abierta, al momento y al
     recargar, aunque allí se eligiera otro idioma la última vez. Con «Usar el idioma del negocio», el dispositivo donde
     lo elige pasa al del negocio, y los demás, al recargar. El tema se elige también en «Tema» del menú de usuario, y se
     guarda igual: sigue al recargar y en sus otros dispositivos.
  5. Si se lo pide al asistente («ponme el idioma en inglés»), la tarjeta dice solo lo que ha pedido, con el nombre de
     su dato («Idioma: English», «Paleta de tema: Océano»; lo que vuelve a ser del negocio, por su nombre: «El
     idioma del negocio»). Al confirmarla cambia solo eso, y el tema y la
     paleta que no nombra siguen como estaban. El idioma nuevo se aplica igual que desde el selector: la
     aplicación abierta pasa a él sin recargar, y sigue en él al recargar o volver a abrirla, también en sus otros
     dispositivos. Con la apariencia («ponme el modo oscuro»), igual: la aplicación abierta pasa al tema o la paleta
     nuevos sin recargar. El tamaño de la interfaz no lo cambia el asistente: es de cada dispositivo y se elige aquí.
Entra: el perfil de quien tiene la sesión.
Sale: su nombre en este negocio (el que sale en el menú lateral, en las caras y en «Dispositivos»; sin él, el menú
lateral y las caras dicen el de su ficha de Personal vinculada, STAFF-F03, también si aquí solo eligió idioma,
apariencia o foto), su foto, su idioma
y su apariencia, que le siguen en cualquier dispositivo en el que entre, con su PIN,
su placa o su cuenta, o en el que ya tenga la sesión abierta. Con «Usar el idioma del negocio», el del negocio, entre
como entre, también cuando el negocio lo cambia (BASE-F51). El correo es solo de contacto: no cambia la cuenta de erplora.com.
El tamaño de la interfaz se queda en el navegador de este dispositivo, para quien entre después, también tras cerrar
la sesión; «Cambiar de negocio» en la app lo borra con lo demás que el negocio guardaba en él.
Si falla: si el perfil no se pudo leer, «No se pudo cargar el perfil» — «Tus datos siguen igual. Comprueba la
conexión y vuelve a intentarlo.» con «Reintentar». Al guardar: el motivo bajo su campo o,
sin campo, «No se pudo guardar el perfil» encima del botón; una foto de más de 2 MB o de otro tipo no se sube y se
rechaza debajo de la imagen («La imagen ocupa más de 2 MB. Elige una más pequeña.», «Ese tipo de archivo no se admite.
Elige un archivo JPEG, PNG o WebP.»), como el logo del negocio; una que el servidor no guarda: «No se pudo guardar la
foto. Usa JPG, PNG o WebP de hasta 2 MB.»; preferencias: «No se pudieron guardar tus
preferencias», con el motivo debajo, y el idioma, la paleta o el tema vuelven a lo que había guardado; un tema elegido
en el menú de usuario que no se guarda: el aviso «No se pudieron guardar tus preferencias», y el tema elegido se sigue
viendo hasta recargar; un navegador
que no deja guardar el tamaño: «Este dispositivo no ha podido guardar el tamaño de la interfaz: se aplica hasta que
recargues la página.», y el tamaño elegido se ve igual.
Implicados: BASE-F51

### BASE-F65 Cambiar mi PIN desde Mi perfil
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Mi perfil
Pasos:
  1. En **Mi perfil**, tarjeta «PIN»: el PIN con el que entras en la caja. Lo cambias cuando quieras, sin que lo haga
     nadie más; si aún no tienes uno, lo estableces aquí para poder entrar también desde la caja.
  2. Si ya tiene PIN, escribe «PIN actual».
  3. Escribe «PIN nuevo» y «Repite el PIN nuevo» y pulsa «Cambiar PIN» (o «Establecer PIN»): «PIN actualizado».
  4. Salir de **Mi perfil** con un PIN escrito sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando»
     lo conserva y «Descartar cambios» sale sin él, y Mi perfil, abierto otra vez, sale con la tarjeta «PIN» vacía.
Entra: la sesión; los dígitos del PIN del negocio, para el PIN nuevo. El «PIN actual» se escribe con los dígitos que
tenga, aunque el negocio los haya cambiado después (BASE-F66).
Sale: el PIN nuevo, guardado cifrado; las cajas lo aceptan al momento.
Si falla: longitud distinta: «El PIN debe tener 4 dígitos.»; los dos no coinciden: «Los dos PIN no
coinciden.»; fácil de adivinar: «Ese PIN es demasiado fácil de adivinar: evita dígitos repetidos (1111) y
secuencias (1234).»; ya lo usa otra persona: «Ese PIN ya lo tiene otra persona activa: elige otro.»; el actual no
es: «Ese no es tu PIN actual. Escríbelo bien para poder fijar uno nuevo.»; treinta intentos en una hora:
«Demasiados intentos de cambiar el PIN.» y los minutos que tiene que esperar. El aviso se quita en cuanto se vuelve a
escribir un PIN.
Implicados: BASE-F54

### BASE-F66 Elegir cuántos dígitos tiene el PIN del negocio
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. Con el pinpad encendido, bajo «Dígitos del PIN» elige «4 dígitos» o «6 dígitos».
  2. Se guarda al momento. Debajo: «Cada persona teclea tantos dígitos como tiene su PIN, así que el teclado entra al
     último en vez de pedirte confirmar. Los PIN nuevos tienen esta longitud; los que ya se usan conservan la suya
     hasta que su dueño los cambie.».
  3. Desde ese momento, la pantalla donde cada persona crea su PIN y **Mi perfil** piden esa longitud para un PIN
     nuevo. Quien ya tiene PIN lo sigue tecleando con sus dígitos hasta que lo cambie: su teclado, en **Acceso**, en
     **Cambiar de usuario** y al aprobar algo con su PIN, tiene tantos círculos como su PIN.
Entra: la elección.
Sale: la longitud de los PIN nuevos del negocio. No toca los PIN que ya hay.
Si falla: «No se pudo cambiar. Comprueba la conexión e inténtalo de nuevo.».
Implicados: BASE-F55, BASE-F60, BASE-F65, BASE-F67, BASE-F84

### BASE-F67 Decidir si se pide PIN en la caja y cuándo se vuelve a pedir
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. En **Ajustes**, bajo «Pinpad», ve «Mostrar pinpad»: «Si se muestra el pinpad y se pregunta quién está en la
     caja. Vale para todo el negocio: además, cada dispositivo decide por su cuenta, arriba.».
  2. Lo enciende o lo apaga. Debajo, la consecuencia. Encendido: «El personal elige su nombre y teclea su PIN, así
     que cada venta lleva el nombre de quien la hizo.». Apagado: «Nadie teclea un PIN. Quien abriera la caja por la
     mañana es el nombre de todas las ventas hasta que acabe el turno, las hiciera quien las hiciera: no podrás
     saber quién vendió qué ni quién hizo un descuento. El personal que solo tiene PIN y no tiene cuenta no podrá
     entrar.».
  3. Con el pinpad encendido, «Volver a preguntar tras inactividad»: 1, 5, 10, 15 o 30 min, o «Hasta cerrar
     sesión», y debajo qué pasa («Una caja que nadie toca durante 10 minutos cierra la sesión y muestra el pinpad:
     la siguiente venta lleva el nombre de la siguiente persona.»).
  4. Cada cambio se guarda al momento, sin botón, y la tarjeta enseña lo que el negocio confirma.
  5. Por el asistente («quiero que en la caja cada uno tenga que meter su PIN para saber quién vende»), el
     asistente lee cómo está y lo dice con los nombres de esta tarjeta: con el pinpad encendido y «Hasta cerrar
     sesión», cada persona ya entra con su PIN y cada venta lleva su nombre. Para que vuelva a preguntar tras
     inactividad, antes le pregunta cuántos minutos (1, 5, 10, 15 o 30): nunca los pone él ni se quedan sin verse
     los que hubiera guardados. La tarjeta, con cada dato en su línea, dice cada control que cambia con
     su nombre y el valor que tendrá aquí: «Mostrar pinpad: Sí» y «Volver a preguntar tras inactividad: 10 min»;
     «Hasta cerrar sesión», «Mostrar pinpad: No» o «Dígitos del PIN: 6 dígitos» según el cambio. Si solo cambian
     los minutos y el negocio pregunta «Hasta cerrar sesión», dice «Volver a preguntar tras inactividad: Hasta
     cerrar sesión», que es lo que seguirá diciendo aquí.
Entra: cómo pide el PIN el negocio.
Sale: si se pide y cuándo se vuelve a pedir, para todas las cajas del negocio. Apagarlo y volver a encenderlo
vuelve a pedirlo por turno.
Si falla: «No se pudo cambiar. Comprueba la conexión e inténtalo de nuevo.». Si no se puede leer: «No se pudo
cargar cómo pide el PIN el negocio. Comprueba la conexión e inténtalo de nuevo.». Quien no administra ve los
controles apagados y «Solo un administrador puede cambiar si se pregunta.». Por el asistente, «tras
inactividad» sin sus minutos no llega a la tarjeta: vuelve al asistente, que pregunta cuántos.
Implicados: BASE-F55, BASE-F59, BASE-F97, BASE-F98

### BASE-F68 Ver los dispositivos en los que se ha entrado
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. En **Ajustes**, bajo «Dispositivos», los dispositivos en los que alguien ha entrado. Si pierdes uno, quítalo
     aquí: su sesión se cierra al momento y deja de poder entrar con PIN.
  2. Una fila por dispositivo, el último en usarse primero: el nombre que le puso el negocio (o «Dispositivo sin nombre»
     y qué es, por ejemplo Chrome · Android), «El que estás usando» en el actual, el modo («Pide PIN» o «Se queda
     abierto»), «En uso ahora mismo» o «Se usó por última vez 24 nov 2026, 10:30», «Su sesión sigue abierta hasta 24 nov
     2026, 22:00» y «La última vez entró Ana», con el nombre con el que la conoce hoy el equipo: el de su Mi perfil, si
     no el de su ficha de Personal, si no el de su cuenta y, sin ninguno, lo de antes de la @ de su correo; también si
     se puso el nombre después de entrar. Nunca su identificador.
     «En uso ahora mismo» es que alguien lo ha usado en los últimos 5 minutos, como cuenta Sistema las personas
     «Activas ahora», o que tiene el negocio abierto y conectado aunque nadie lo toque (una pantalla que solo mira, como
     la de Cocina), y siempre el que estás usando. Los demás dicen cuándo se usaron por última vez aunque su sesión
     siga abierta (su última actividad o, si alguien entró después, esa entrada; sin sesión abierta, su última
     entrada): un móvil que se cerró por la tarde no sale en uso, y así se sabe cuál quitar.
  3. Se pone al día sola cuando alguien cambia, nombra o quita un dispositivo.
Entra: los dispositivos del negocio.
Sale: nada guardado.
Si falla: quien no administra ve «Solo un administrador puede ver y quitar los dispositivos.», sin lista. Si no
llega: «No se pudieron cargar los dispositivos. Comprueba la conexión e inténtalo de nuevo.», nunca «Todavía no ha
entrado nadie desde ningún dispositivo.», que es solo para una lista de verdad vacía.
Implicados: BASE-F69, BASE-F70, BASE-F71

### BASE-F69 Ponerle nombre a un dispositivo
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. En la fila del dispositivo, pulsa el icono «Ponerle nombre».
  2. Debajo sale un campo: «Ponle el nombre del sitio: Barra, Cocina, Portátil del despacho» (hasta 60
     caracteres).
  3. Escribe y pulsa «Guardar» (o «Dejarlo» para cerrar). La fila pasa a titularse con ese nombre.
  4. Desde el asistente («ponle Barra a este aparato»), la tarjeta dice qué dispositivo: por su nombre o, sin nombre,
     por lo que es; si además es el que se está usando, lo dice como la lista («Chrome · Linux · El que estás
     usando»), porque varios sin nombre se llaman igual.
  5. Salir de **Ajustes** con un nombre escrito sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando»
     lo conserva y «Descartar cambios» sale sin él, y los ajustes, abiertos otra vez, enseñan el dispositivo con el
     nombre guardado y sin el campo abierto.
Entra: el nombre.
Sale: el nombre del dispositivo, el único dato de la fila que decide el negocio.
Si falla: «No se pudo cambiar el nombre. Comprueba la conexión e inténtalo de nuevo.» o «Ese nombre es demasiado
largo. Ponle uno más corto y vuelve a guardar.».
Implicados: BASE-F68

### BASE-F70 Quitar un dispositivo que se ha perdido
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. En la fila del dispositivo, pulsa el icono «Quitar este dispositivo».
  2. Debajo sale «¿Quitar este dispositivo?» con la consecuencia: «Su sesión se cierra al momento. Para volver a
     usarlo, alguien tiene que entrar en él con su cuenta.». Si es el que está usando: «Es el dispositivo que estás
     usando: al quitarlo se cerrará tu sesión y tendrás que volver a entrar.».
  3. Confirma con «Quitar este dispositivo» (o «Dejarlo»). La fila desaparece y su sesión se cierra al momento. Si
     era el suyo, sale del negocio.
  4. Desde el asistente («quita el móvil que perdí esta tarde»), la tarjeta pide escribir CONFIRMAR y, bajo
     «Lo que va a pasar», dice cuándo se usó por última vez («Último uso: 22 nov 2026, 16:18»): dos dispositivos sin
     nombre se llaman igual («Chrome · Linux») y solo su último uso los distingue. Si es el que está usando, lo avisa
     como la pantalla: «Es el dispositivo que estás usando: al quitarlo se cerrará tu sesión y tendrás que volver a
     entrar.».
Entra: el dispositivo.
Sale: el dispositivo olvidado y sus sesiones cerradas: se corta el dispositivo, no la persona, que puede volver a
entrar en él con su cuenta. Al abrir el negocio en él, erplora.com cierra la sesión que tuviera abierta ese navegador y
pide entrar de nuevo; tampoco entra con una entrada que esperaba respuesta en él (BASE-F57). Las sesiones de la
persona en otros dispositivos no cambian.
Si falla: «No se pudo quitar este dispositivo. Comprueba la conexión e inténtalo de nuevo.» o «Ese dispositivo ya
no está registrado aquí. Actualiza la lista.»; nunca queda como hecho lo que se rechazó.
Implicados: BASE-F58, BASE-F68, BASE-F98

### BASE-F71 Quitar de golpe los dispositivos que nadie usa
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. Si hay dispositivos que nadie ha usado en 30 días (nunca el que se tiene en la mano), sale «Quitar el
     dispositivo sin usar desde hace 30 días» o «Quitar los 3 dispositivos sin usar desde hace 30 días».
  2. Al pulsarlo, «¿Quitar 3 dispositivos que nadie usa desde hace 30 días?» (o «¿Quitar el dispositivo que nadie
     usa desde hace 30 días?») con «Dejan de aparecer aquí y, para volver a usar uno, alguien tendrá que entrar en
     él con su cuenta. Los usados en los últimos 30 días y el que estás usando se quedan.».
  3. Confirma con «Quitar».
  4. Desde el asistente («quita los dispositivos viejos que ya no usa nadie»), la tarjeta pide escribir CONFIRMAR y,
     bajo «Lo que va a pasar», dice cuántos va a quitar y cuáles, por su nombre, el último usado primero («Dispositivos
     que se quitan: 2» y «Cuáles: Chrome · Linux, Barra»); el que se está usando nunca está entre ellos. Si ninguno
     lleva 30 días sin usarse, no sale tarjeta y el asistente lo dice: «Ningún dispositivo lleva 30 días sin usarse, así
     que no hay nada que quitar.».
Entra: qué dispositivos lleva 30 días sin usar nadie.
Sale: esos dispositivos olvidados, como BASE-F70.
Si falla: «No se pudieron quitar los dispositivos sin usar. Comprueba la conexión y vuelve a intentarlo.».
Implicados: BASE-F70, BASE-F98

### BASE-F72 Ver los archivos del negocio
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Archivos
Pasos:
  1. Pulsa «Archivos» en el menú lateral. Mientras carga: «Cargando archivos…».
  2. Ve el árbol de carpetas a la izquierda (en una pantalla estrecha, el selector «Carpetas»), la ruta de la
     carpeta abierta, lo que hay en ella en «Cuadrícula» (lo primero que sale) o en «Lista», y «Espacio»: lo que
     ocupan los archivos del negocio y los de sus apps, contra el límite del plan («1,2 GB de 5 GB») o, si no tiene,
     «1,2 GB en uso · Sin límite». Las copias que guardan las apps de lo que envían (el PDF de cada correo de una
     factura o de un presupuesto) no cuentan.
  3. Entra en una carpeta pulsándola en el árbol, en la cuadrícula o en el selector, y vuelve por la ruta. La carpeta
     abierta queda en el enlace, así que se puede compartir con el equipo.
  4. Busca por el nombre en «Buscar archivos…», solo dentro de la carpeta abierta; sin resultados, «Ningún archivo
     de esta carpeta coincide con «factura».».
  5. Una carpeta vacía dice «Sin archivos» (a quien administra el negocio, también «Sube un archivo o arrástralo
     aquí.»).
  6. La carpeta se pone al día sola cuando alguien del equipo sube, mueve, renombra o elimina algo, desde cualquier
     dispositivo.
  7. Cada archivo lleva un ⋮ con lo que la persona puede hacer con él. Una carpeta solo lo lleva si la persona puede
     renombrarla, moverla o eliminarla: quien solo ve los archivos la abre pulsándola, sin ⋮, igual que las carpetas
     de una app.
Entra: los archivos y las carpetas de este negocio, nunca los de otro. Las carpetas que usan las apps para lo suyo
(las imágenes de la web) no salen aquí, salvo la que una app enseña de solo lectura (BASE-F136).
Sale: nada guardado.
Si falla: «No se pudieron cargar los archivos» con el motivo («El almacén de archivos no ha respondido. Inténtalo de
nuevo en un momento.» o «Comprueba la conexión y vuelve a intentarlo.») y «Reintentar»; un fallo nunca sale como «Sin
archivos».
Implicados: BASE-F40

### BASE-F73 Subir archivos y crear carpetas
Estado: hecho
Actor: propietario, administrador
Pantalla: Archivos
Pasos:
  1. En la carpeta abierta pulsa «Subir archivo» (la nube) y elige uno o varios, o los arrastra al gestor («Suelta los
     archivos para subirlos aquí»). Mientras suben: «Subiendo 2 de 5…». Lo que elige o suelta mientras tanto no se
     pierde: se sube detrás, en la carpeta que tenía abierta, y el contador crece («Subiendo 2 de 7…»).
  2. Al acabar todo sale «Archivos subidos.» y aparecen en la carpeta. Si ya había uno con el mismo nombre, no se pisa: el nuevo se
     guarda como «carta (1).pdf» y sale «Se ha subido como «carta (1).pdf»: ya había uno con ese nombre.».
  3. Para una carpeta nueva pulsa «Nueva carpeta», escribe el «Nombre de la carpeta» (hasta 100 caracteres) y pulsa
     «Crear carpeta». Sale «Carpeta creada.» y la carpeta aparece en el árbol y en la carpeta abierta.
  4. Desde el asistente se guarda igual un archivo adjunto en el chat: la persona le pide guardarlo en una carpeta, el
     asistente lo sube con su tarjeta, que lo dice por su nombre, y tras el «sí» queda en la carpeta, con las mismas
     reglas.
Entra: los archivos, de hasta 25 MB cada uno, o el nombre de la carpeta; la carpeta abierta.
Sale: el archivo o la carpeta, en los archivos del negocio (`base.file.uploaded`, `base.file.folder_created`).
Si falla: cada archivo rechazado dice por qué, sin parar los demás: «No se pudo subir «carta.pdf»:» y el motivo, «Ese
archivo pesa más de 25 MB, lo máximo que admite Archivos.», «Los programas (.exe) no se pueden guardar en Archivos:
podrían dañar a quien los abra.», «No queda espacio para ese archivo: tu plan incluye 5 GB.» o «El archivo no llegó
entero. Vuelve a subirlo.». Lo subido y lo rechazado salen en un solo aviso: se ve un aviso a la vez y el nuevo cierra
el anterior, nunca uno encima de otro. Al crear una carpeta, el diálogo sigue abierto con el motivo: «Ese nombre no es
válido. Usa un nombre sin barras ni puntos sueltos.» o «Ya hay un archivo o una carpeta con ese nombre aquí.», que se
quita en cuanto se escribe otro nombre. Quien no
administra el negocio no ve los botones y, si lo intenta igual, lee «Solo un administrador puede modificar los
archivos.».
Implicados: BASE-F40, BASE-F94

### BASE-F74 Previsualizar y descargar un archivo
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Archivos
Pasos:
  1. Pulsa un archivo, o «Abrir» en su ⋮. Se abre un visor grande dentro del hub, con el nombre como título,
     «Descargar» y «Cerrar».
  2. Enseña imágenes (enteras en el visor, nunca más grandes que el original, con «Ampliar» y «Reducir»), PDF (las
     primeras 30 páginas; si es más largo, «Mostrando las primeras 30 de 48 páginas. Descarga el archivo
     para leerlo entero.»), texto, registros y código, CSV y TSV como tabla (un CSV con sus columnas, vaya separado
     por comas o por punto y coma, como lo guarda Excel en español), audio y vídeo. De un texto muy largo,
     «Mostrando el principio del archivo. Descárgalo para leerlo entero.»; de una tabla de más de 500 filas,
     «Mostrando las primeras 500 filas. Descarga el archivo para verlas todas.».
  3. Un archivo de datos (.json) se ve como un árbol que se pliega y se despliega por partes, como el visor de JSON de
     los navegadores: los dos primeros niveles abiertos y cada objeto o lista con lo que tiene («6 campos»,
     «2 elementos»); de una rama abierta con más de 500 entradas, «120 más. Descarga el archivo para verlos
     todos.». Uno que no es JSON válido se ve tal cual, con «Este archivo no es un JSON válido: se muestra tal cual.».
  4. Una hoja de Excel (.xlsx o .xlsm) se ve como tabla, con una pestaña por hoja si tiene varias, como Excel: la
     primera fila de cabecera, los números y las fechas como los enseña la hoja, en el idioma de la persona, y las
     primeras 500 filas de cada hoja (con el mismo aviso); una hoja vacía, «Esta hoja está vacía.». Sus macros nunca
     se ejecutan.
  5. Un documento de Word (.docx) se ve como texto con su formato básico: títulos, negrita, cursiva, subrayado,
     listas, tablas, sus propias imágenes y enlaces (que se abren aparte); uno sin texto, «Este documento no tiene
     texto.». Nada del documento se ejecuta: ni código ni enlaces que no sean a una web o a un correo.
  6. Cualquier otro tipo (los .xls y .doc antiguos, presentaciones…): «Sin vista previa» con «Este tipo de archivo no
     se puede mostrar aquí. Descárgalo para abrirlo con una aplicación de tu dispositivo.».
  7. «Descargar», en el visor o en el ⋮, guarda el archivo con su nombre.
Entra: el archivo, que el hub lee de su almacén con la sesión de la persona; el navegador nunca va al almacén y el
archivo no queda guardado en ninguna caché. La hoja y el documento se leen en el propio navegador.
Sale: nada guardado.
Si falla: «No se pudo abrir el archivo» con «No llegó el contenido del archivo. Revisa la conexión e inténtalo de
nuevo.», nunca un visor en blanco; si llegó pero no se pudo leer (dañado o guardado en otro formato), «No se pudo leer
el archivo» con «Puede que esté dañado o guardado en otro formato. Descárgalo para abrirlo con una aplicación de tu
dispositivo.»; una hoja o un documento de más de 10 MB (o que al abrirlo ocuparía demasiado) ni se trae:
«Demasiado grande para la vista previa» con «La vista previa abre archivos de hasta 10 MB. Descárgalo para abrirlo
con una aplicación de tu dispositivo.». «Descargar» sigue siempre arriba. Si no se pudo descargar, «No se pudo
descargar «carta.pdf»:» y el motivo. Tras una actualización de ERPlora, con la página aún en la versión anterior, la
pieza con la que la página lee un PDF, una hoja o un documento puede no llegar: la página se vuelve a cargar sola, en la
misma carpeta y ya con la versión nueva, y el archivo se abre al pulsarlo otra vez; nunca dice que un archivo bueno está
dañado. Si el servidor no responde, «No se pudo abrir el archivo» con «No llegó el contenido del archivo. Revisa la
conexión e inténtalo de nuevo.».
Implicados: CHAT-F03, EMAIL_INBOX-F10, BASE-F112 (dentro de la app)

### BASE-F75 Mover y renombrar un archivo o una carpeta
Estado: hecho
Actor: propietario, administrador
Pantalla: Archivos
Pasos:
  1. Para renombrar, elige «Renombrar» (o «Renombrar carpeta») en el ⋮: un diálogo con el nombre actual ya escrito
     (hasta 255 caracteres). Pulsa «Renombrar» y sale «Renombrado.».
  2. Para mover, elige «Mover a…»: «Mover «carta.pdf»» con las carpetas del negocio en árbol, empezando por
     «Archivos»; elige una y pulsa «Mover». También puede arrastrar el archivo o la carpeta a una carpeta del árbol o
     de la cuadrícula. Sale «Movido a «Facturas».» (a lo de arriba del todo, «Movido a «Archivos».»).
  3. Una carpeta se mueve o se renombra con todo lo que tiene. Si es la carpeta abierta (su ⋮, junto a la ruta), la
     pantalla la sigue a su sitio nuevo. Nunca se ofrece como destino de sí misma ni de las suyas.
Entra: el archivo o la carpeta y el nombre nuevo, o la carpeta de destino.
Sale: el cambio, en los archivos del negocio (`base.file.renamed`, `base.file.moved`).
Si falla: el diálogo sigue abierto con el motivo: «Ya hay un archivo o una carpeta con ese nombre aquí.», «Ya está en
esa carpeta.», «Una carpeta no se puede mover dentro de sí misma.», «Ese nombre no es válido. Usa un nombre sin barras
ni puntos sueltos.» o «Ese archivo o carpeta ya no existe. Actualiza la lista.»; el motivo de un nombre se quita en
cuanto se escribe otro, y el de un destino en cuanto se elige otra carpeta; al arrastrar, «No se pudo mover:» y el
motivo. Quien no administra el negocio no ve «Renombrar» ni «Mover a…» y, si lo intenta igual, lee «Solo un
administrador puede modificar los archivos.».
Implicados: BASE-F05

### BASE-F76 Borrar un archivo o una carpeta
Estado: hecho
Actor: propietario, administrador
Pantalla: Archivos
Pasos:
  1. Elige «Eliminar» (o «Eliminar carpeta») en el ⋮ de un archivo, de una carpeta o de la carpeta abierta.
  2. La pantalla pregunta: «Eliminar archivo» con «Vas a eliminar «carta.pdf». Esta acción no se puede deshacer.», o
     «Eliminar carpeta» con «Vas a eliminar «Facturas» y todo su contenido. Esto no se puede deshacer.».
  3. Pulsa «Eliminar» (o «Cancelar»). Sale «Archivo eliminado.» o «Carpeta eliminada.». Si eliminó la carpeta
     abierta, la pantalla sube a la de arriba.
Entra: el archivo o la carpeta.
Sale: el archivo o la carpeta, con todo lo que tenía, fuera de los archivos del negocio; no hay papelera
(`base.file.deleted`).
Si falla: «No se pudo eliminar:» y el motivo, «Ese archivo o carpeta ya no existe. Actualiza la lista.» o «Tu sesión
ha caducado. Vuelve a entrar e inténtalo otra vez.». Quien no administra el negocio no ve «Eliminar» y, si lo intenta
igual, lee «Solo un administrador puede modificar los archivos.».
Implicados: ninguno

### BASE-F136 Ver los documentos de una app en Archivos
Estado: hecho
Actor: propietario, administrador, responsable, empleado (cada uno, las de las apps que puede ver)
Pantalla: Archivos
Pasos:
  1. En **Archivos**, junto a las carpetas del negocio, salen las carpetas que enseñan las apps encendidas que la
     persona puede ver (hoy, la de Gastos).
  2. Al abrir una, se ven sus subcarpetas y sus documentos con su nombre, su tamaño y su fecha, como los demás.
  3. Pulsar un documento, o «Abrir» en su ⋮, lo enseña en el visor de Archivos, sin salir de la carpeta;
     «Descargar» lo guarda, y la última opción del ⋮ lleva a la ficha de la que viene en su app, con las palabras de
     esa app («Abrir el gasto»).
  4. No se puede subir, renombrar, mover ni borrar nada en ellas: eso se hace desde la app.
Entra: las carpetas que declaran las apps encendidas, con lo que lista la consulta de cada app, solo a quien tiene el
permiso de ver de esa app.
Sale: nada guardado.
Si falla: el mismo motivo que al abrir los archivos del negocio; la carpeta de una app apagada o que la persona no puede ver, «Esa carpeta ya no existe.
Actualiza la lista.».
Implicados: BASE-F72, BASE-F74, EXPENSE-F14

### BASE-F77 Llegar al tope de personas del plan
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Personal
Pasos:
  1. En **Empleados › Personal**, encima de la tabla, cuántas plazas del plan están ocupadas: «3 de 5 plazas ocupadas»,
     «3 personas · sin límite» o, si erplora.com no ha dicho el plan, «3 personas». Ocupa plaza toda persona de la
     lista, también quien aún no ha entrado, salvo la gestoría, que sale en la lista pero no ocupa plaza. «Personas» de
     «Uso y plan» en Sistema dice la misma cifra.
  2. Con todas ocupadas sale «Tu plan tiene todas las plazas ocupadas» y «Quita en erplora.com a alguien que ya no
     trabaje aquí, o pasa a un plan con más plazas.»; en la web, y para el propietario, con «Mejorar plan».
  3. Para invitar a alguien más, «Invitar en erplora.com» lleva a «Miembros» del negocio, donde se aplica el tope
     (en la app instalada, en el navegador del dispositivo; en la de Google Play no está).
Entra: las personas del negocio y las plazas de su plan, como las manda erplora.com.
Sale: nada guardado.
Si falla: «No se pudo cargar el personal de este negocio.» con «Reintentar», nunca «Todavía no hay nadie en este
negocio.».
Implicados: BASE-F81, BASE-F83

### BASE-F78 Retirar el PIN a una persona
Estado: hecho
Actor: propietario, administrador
Pantalla: Ficha de una persona
Pasos:
  1. En **Empleados › Personal**, toca a la persona: se abre su ficha.
  2. En «PIN», «Tiene PIN desde el 24 nov 2026, 10:30.» y «Retirar el PIN».
  3. Lo pulsa: «Retirar el PIN» con «Ana dejará de entrar en las cajas con su PIN. Con su cuenta de erplora.com
     sigue entrando.». Confirma con «Retirar el PIN».
  4. Sale «PIN retirado.» y la ficha dice «Sin PIN: lo elige la propia persona en «Mi perfil» o la primera vez que
     entra en una caja.».
  5. El asistente no retira un PIN: si se lo piden («quítale el PIN a Ana, que se le ha olvidado»), dice que se hace
     en la ficha de la persona y da el enlace a **Empleados**.
Entra: la persona.
Sale: la persona sin PIN: desaparece de las caras de las cajas al momento. Evento `base.person.pin_removed`.
Si falla: «No se pudo retirar el PIN.»; el acceso del propietario solo lo cambia el propietario: «Solo el
propietario cambia el acceso del propietario.».
Implicados: BASE-F81, BASE-F55, BASE-F98

### BASE-F79 Dar de alta la placa de una persona
Estado: hecho
Actor: propietario, administrador
Pantalla: Ficha de una persona
Pasos:
  1. En la ficha de la persona, en «Placa»: «Pasa la tarjeta y se rellena sola: no hace falta hacer clic aquí antes.
     También puedes teclear el número, para un llavero o una etiqueta grabada.».
  2. Pasa la tarjeta por el lector (o teclea el número) y pulsa «Guardar placa»: «Placa guardada.» y «Tiene placa
     desde el 24 nov 2026, 10:30.».
  3. El asistente no da placas, porque una placa es una tarjeta que se pasa por el lector: lo dice y manda a la ficha
     de la persona.
  4. Salir de la ficha con una placa escrita sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando» la
     conserva y «Descartar cambios» sale sin ella, y la ficha, abierta otra vez, sale sin la placa escrita.
Entra: la persona y su placa.
Sale: la placa de la persona, guardada sin su número (solo lo que permite reconocerla). Evento `base.person.badge_set`.
Si falla: «Una placa tiene entre 4 y 64 caracteres: letras, dígitos, «-» y «_».», «Esa placa ya la lleva otra
persona. La placa dice quién está en la caja, así que no la pueden compartir dos personas.», «Demasiadas placas
probadas. Espera unos minutos y vuelve a intentarlo.» o «No se pudo guardar la placa.». Nadie da de alta la suya
(«Nadie da de alta su propia placa: pídeselo a otro administrador.»), salvo el propietario, que guarda la suya en su
propia ficha: el acceso del propietario solo lo cambia el propietario («Solo el propietario cambia el acceso del
propietario.»).
Implicados: BASE-F56, BASE-F81, BASE-F137

### BASE-F137 Retirar la placa de una persona
Estado: hecho
Actor: propietario, administrador
Pantalla: Ficha de una persona
Pasos:
  1. En la ficha de una persona con placa, «Retirar la placa»: «Placa retirada.» y «Sin placa.». Esa tarjeta ya no abre
     la caja; su PIN y su cuenta siguen como estaban.
  2. El asistente no retira una placa: si se lo piden («Luis ha perdido la tarjeta, quítale la placa»), dice que se hace
     en la ficha de la persona y da el enlace a **Empleados**.
Entra: la persona.
Sale: la persona sin placa. Evento `base.person.badge_removed`.
Si falla: «No se pudo retirar la placa.»; a quien no tiene placa, «Esta persona no tiene placa que quitar.».
Implicados: BASE-F79, BASE-F81, BASE-F98

### BASE-F80 Reincorporar a una persona que salió del negocio
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Personal
Pasos:
  1. Quien salió del negocio ya no está en **Empleados › Personal**: se quitó en erplora.com.
  2. Para que vuelva, «Invitar en erplora.com» y se la invita otra vez en «Miembros» del negocio, con su rol (en la
     app instalada, en el navegador del dispositivo; en la de Google Play no está).
  3. Cuando acepta, vuelve a la lista como «Activo», con lo que el negocio guardaba de ella y sin tener que entrar antes
     con su cuenta: su cara sale en **Cambiar de usuario** y en **Acceso** del dispositivo compartido, y su PIN y su placa
     siguen valiendo.
Entra: la invitación en erplora.com.
Sale: la persona otra vez en el negocio, con su PIN y su placa de antes.
Si falla: mientras no acepta, no está en la lista ni puede entrar. Si se fue sin haber entrado nunca, al aceptar sale
  como «Aún no ha entrado» hasta que entre con su cuenta.
Implicados: BASE-F77, BASE-F81

### BASE-F81 Entender cómo entra cada persona
Estado: hecho
Actor: propietario, administrador, encargado, empleado, gestoría
Pantalla: Empleados · Personal
Pasos:
  1. En **Empleados › Personal**, una fila por persona (en el móvil, el usuario y su estado; lo demás, al abrir la fila): **Usuario** (sus iniciales y
     su nombre, con «Tú» debajo en la suya; un nombre que no cabe sigue en otra línea). El nombre es el de su Mi perfil,
     si no el de su ficha de Personal vinculada, si no el de su cuenta y, sin ninguno, lo que va antes de la @ de su
     correo; la API dice el mismo, **Email** (solo para quien ve el
     contacto del equipo: propietario, administrador y encargado), **Rol** (el que manda en este negocio: el propio del
     negocio, por su nombre, si se le ha dado uno, y si no el de su invitación; la gestoría, la última), **Acceso** y
     **Estado**.
  2. **Acceso** dice cómo entra: «Cuenta» siempre, y «PIN» y «Placa» si los tiene (por ejemplo, «Cuenta + PIN +
     Placa»).
  3. **Estado** dice «Activo» o, si erplora.com ya la invitó y aún no ha entrado, «Aún no ha entrado».
  4. Busca con «Buscar persona…». Quien administra toca una fila para abrir su ficha, que tiene su propia dirección: con
     «Copiar enlace», en la barra, se manda a otra persona que administra, que la abre tal cual.
Entra: las personas del negocio.
Sale: nada guardado. Se pone al día sola cuando alguien elige o pierde su PIN o su placa, o recibe otro rol del negocio.
Si falla: «No se pudo cargar el personal de este negocio.» con «Reintentar».
Implicados: BASE-F77, BASE-F78, BASE-F79, BASE-F119, BASE-F130, BASE-F137

### BASE-F82 Ver los roles del negocio y lo que permite cada uno
Estado: hecho
Actor: propietario, administrador, encargado, empleado, gestoría
Pantalla: Empleados · Roles; Empleados · Roles · Qué permite
Pasos:
  1. En **Empleados › Roles**, los roles de este negocio. Cada persona recibe uno al invitarla en erplora.com, y
     allí se cambia.
  2. Una fila por rol (en el móvil, el rol y cuántas personas lo tienen; lo demás, al abrir la fila): «Propietario», «Administrador», «Encargado», «Empleado» y
     «Gestoría», con «Básico», cuántas personas lo tienen y cuántos permisos da. Son los roles básicos de erplora.com:
     cada app aporta lo que da a cada rol básico en ella, y una app puede traer un rol básico propio cuando su
     funcionalidad lo pida. Debajo, por su nombre, los roles propios del negocio, con «Propio»: quien
     tiene uno cuenta en él y no en el de su invitación, salvo el propietario, que siempre es el propietario. Uno propio
     con permisos que aún no lleva dice además «Por revisar».
  3. «Gestoría» es el de la asesoría que lleva las cuentas del negocio, y solo lee: las ventas de todos, con los
     totales del negocio, y las facturas emitidas, que abre, imprime y descarga, cada una con sus impuestos y su
     registro de VeriFactu. En el menú le salen Ventas y Facturación. No vende, no cobra, no emite ni rectifica
     facturas y no cambia ningún ajuste, y no ocupa plaza del plan. Tampoco se le aprueba nada: lo que otros roles
     hacen «Con aprobación», como anular o devolver una venta, a la gestoría le sale en «No». Por eso no se le da un
     rol propio: con él, una plaza gratis podría hacer más que leer.
  4. Al tocar un rol se abre «Qué permite»: lo que este rol deja hacer en este negocio, app por app. Arriba, el nombre
     del rol, «Copiar enlace» en la barra (lo manda a otra persona, que lo abre tal cual) y «Personas con este rol: 2»;
     un rol de erplora.com se da allí y aquí no se cambia. Debajo, un panel por app: «El
     negocio» primero, después cada app encendida por su nombre y «Datos sensibles» al final. En cada panel, la frase de
     cada permiso y su estado: «Permitido», «Con aprobación» (lo hace si un responsable lo aprueba con su PIN en ese
     momento) o «No». Por ejemplo, el empleado ve en «Ventas / TPV» «Anular una venta» con «Con aprobación». Una app
     apagada no sale. Es solo lectura: aquí no se cambia nada. En un rol propio sale lo que el negocio guardó; lo que no se puede dar en un rol propio, ser el propietario
     del negocio, no sale. Quien gestiona los roles lo ajusta ahí mismo, salvo el rol que tiene él, que ve igual,
     de solo lectura, con «Nadie se cambia su propio rol: pídeselo a alguien por encima de ti.».
  5. Quien gestiona los roles (el propietario y el administrador, o quien lo tenga en su rol propio) crea uno con
     «Nuevo rol» o «Duplicar» y, en «⋮», edita o borra los propios.
  6. Quien administra tiene «Cambiar roles en erplora.com» (en la app instalada, en el navegador del dispositivo; en la de Google Play no está).
Entra: los roles, las personas del negocio, las apps encendidas y lo que cada app da a cada rol.
Sale: nada guardado.
Si falla: «No se pudo cargar el catálogo de roles.» con «Reintentar»; en «Qué permite», «No se pudo cargar lo que
permite este rol.» con «Reintentar», y un rol que no es de los cinco ni de los propios, «Este rol no existe en este
negocio.».
Implicados: BASE-F83, BASE-F84, BASE-F127, BASE-F128, BASE-F129, BASE-F130, BASE-F131, BASE-F77

### BASE-F83 Asignar un rol básico a una persona
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Roles
Pasos:
  1. En **Empleados › Roles** o en la ficha de una persona, «Cambiar roles en erplora.com» o «Abrir en
     erplora.com» lleva a «Miembros» del negocio (en la app instalada, en el navegador del dispositivo; en la de
     Google Play no están).
  2. Allí le cambia el rol.
  3. Al volver, la persona sale con su rol nuevo. Si tiene el hub abierto, lo que ve y lo que puede hacer
     cambian al momento, sin cerrar su sesión. Si el negocio le dio un rol propio, ese sigue mandando.
Entra: el rol que se elige en erplora.com.
Sale: la persona con su rol nuevo, como lo manda erplora.com, y su sesión abierta.
Si falla: lo que diga erplora.com.
Implicados: BASE-F82, BASE-F13, BASE-F130

### BASE-F127 Crear un rol propio a partir de otro
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Roles; Asistente
Pasos:
  1. En **Empleados › Roles**, «Duplicar» en la fila de un rol, básico o propio, o «Nuevo rol» arriba, que parte del
     de empleado.
  2. En «Nuevo rol» escribe el «Nombre» y, si quiere otro, elige «A partir de» entre todos los roles: «Permitirá lo
     mismo que ese rol. Después ajustas lo que permite.».
  3. «Crear rol»: el rol queda creado con lo mismo que permite el otro, app por app, menos ser el propietario del
     negocio, que ningún rol propio da. Sale «Rol Cajero creado» y se abre para ajustarlo.
  4. Sale al momento en **Empleados › Roles**, con «Propio» y nadie en él; se da a una persona en su ficha, en «Rol en
     este negocio», o pidiéndoselo al asistente. Desde entonces no cambia con el rol del que salió.
  5. También se pide al asistente: «crea el rol Cajero a partir de Empleado», con una descripción si se quiere. La
     tarjeta dice primero el rol nuevo y después de cuál parte, «Crear en Empleados: Cajero · A partir de: Empleado», y
     al aceptarla queda creado igual.
Entra: el rol del que parte, el nombre (hasta 80 letras) y, si se quiere, la descripción.
Sale: el rol propio del negocio. Evento `base.role.created`. No sale del negocio: erplora.com no lo conoce.
Si falla: sin nombre, «Crear rol» marca el campo y no crea nada (el asistente y la API: «Ponle nombre al rol.»); con el nombre de otro rol propio, sin contar mayúsculas, «Ya hay un rol
con ese nombre. Elige otro.»; un rol que no está, «Este rol no existe en este negocio.». Nadie da lo que no tiene: si
el rol del que parte permite algo que quien lo crea no puede hacer, o deja «Con aprobación» algo a lo que su propio rol
le dice «No», «Un rol no puede permitir más de lo que puedes hacer tú.» y no se crea. Lo que se rechaza se dice en
la propia ventana, que sigue abierta. A quien no gestiona roles no le salen «Nuevo rol» ni «Duplicar», el asistente no
se lo ofrece y la API contesta 403.
Implicados: BASE-F82, BASE-F97, BASE-F128, BASE-F129, BASE-F130

### BASE-F128 Ajustar lo que permite un rol propio
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Roles · Qué permite; Asistente
Pasos:
  1. En **Empleados › Roles**, toca un rol propio, o «Editar» en su «⋮» (el rol que tiene uno mismo no tiene «Editar»).
     Arriba, cuántas personas lo tienen y su «Nombre» y «Descripción», que se cambian ahí; al guardar, quien lo tiene
     lo nota al momento. Debajo, los mismos paneles de «Qué permite»: cada permiso con su frase
     y un interruptor o, en lo que un responsable puede aprobar con su PIN, «Permitido», «Con aprobación» o «No».
  2. Cambia lo que quiera y pulsa «Guardar» al final: «Rol guardado.». Sin nada cambiado, «Guardar» no se puede pulsar.
     Salir de la pantalla con algo cambiado sin guardar pregunta antes «¿Descartar los cambios?»: «Seguir editando» lo
     conserva y «Descartar cambios» sale sin ello, y el rol, abierto otra vez, sale como está guardado.
  3. Si otra persona lo guarda mientras tanto, lo que aquí no se ha tocado se pone al día.
  4. También se pide al asistente: «que el rol Cajero no pueda cobrar ni anular ventas», «llama Caja de tarde al rol
     Cajero». Antes de proponer el cambio lee todo lo que permite el rol, también con muchas apps encendidas, así que
     quita justo lo que se le pide: «Cobrar» y «Anular una venta», y nada más de Ventas / TPV.
     La tarjeta dice el rol que encuentra por lo dicho, por su nombre, cada permiso con la misma frase de «Qué
     permite» y lo que pasará a hacer («Permitido», «Con aprobación» o «No»), y, bajo «Lo que va a pasar», cuántas
     personas tienen ese rol. Si lo dicho vale para varios roles («Caj» coincide con varios roles: Cajero, Cajero de
     tarde. Di cuál.) o para ninguno («Este rol no existe en este negocio.»), no sale tarjeta y el asistente pregunta
     cuál. Pide escribir CONFIRMAR, y al aceptarla solo cambia lo que se pidió.
  5. Si alguien tiene el rol, lo que ve y lo que puede hacer cambian al momento en sus dispositivos, sin cerrar su
     sesión.
  6. Una app que se enciende después de guardar el rol da lo que da al rol básico del que salió; un permiso que una app
     añade después entra en «No». En los dos casos el rol queda por revisar hasta que se guarda con ellos, y la campana
     lo dice. Al abrirlo, «Permisos nuevos por revisar» arriba y «Por revisar» en cada uno: «Guardar», cambiando algo o
     sin cambiar nada, los da por revisados.
Entra: el rol y lo que cambia: el nombre, la descripción o el estado de cada permiso.
Sale: el rol cambiado. Evento `base.role.updated`.
Si falla: un rol básico no se cambia: «Este rol es de erplora.com. Duplícalo y cambia la copia.». Nadie da lo que no
tiene, tampoco «Con aprobación» lo que su propio rol le niega: «Un rol no puede permitir más de lo que puedes hacer
tú.»; y ser el propietario no se da a nadie: «Eso es solo del propietario del negocio: ningún rol lo da.». Un permiso que
no es de una app encendida, «Ese permiso no es de ninguna app encendida de este negocio.»; «Con aprobación» en algo que
un responsable no puede aprobar con su PIN, «Eso no se puede aprobar con un PIN: elige permitido o no.». El nombre, como
al crearlo. Lo que se rechaza en la pantalla se dice junto a «Guardar», con «No se pudo guardar el rol», o bajo el
nombre, y lo que se estaba cambiando sigue puesto. Quien no gestiona los roles lo ve de solo lectura. Nadie cambia el
rol que tiene él, ni para quitarle algo: lo ve de solo lectura, con «Nadie se cambia su propio rol: pídeselo a alguien
por encima de ti.», y el asistente y la API contestan lo mismo y no cambian nada; se lo cambia otra persona que gestione
los roles.
Implicados: BASE-F13, BASE-F82, BASE-F84, BASE-F97, BASE-F98, BASE-F127, BASE-F130, BASE-F131

### BASE-F129 Borrar un rol propio
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Roles; Asistente
Pasos:
  1. En **Empleados › Roles**, «Borrar» en el «⋮» de un rol propio.
  2. «¿Borrar el rol Cajero? No se puede deshacer.»: al confirmarlo, «Rol Cajero borrado», y desaparece de la lista.
  3. También se pide al asistente: «borra el rol Cajero». La tarjeta dice el rol que encuentra por lo dicho y, bajo «Lo
     que va a pasar», cuántas personas lo tienen, y pide escribir CONFIRMAR. Si lo dicho vale para varios roles o para
     ninguno, no sale tarjeta y el asistente pregunta cuál.
  4. Quien salió del negocio con ese rol, si vuelve, entra con el de su invitación.
Entra: el rol.
Sale: el rol borrado. Evento `base.role.deleted`.
Si falla: si alguien del negocio lo tiene, no se borra: «2 personas tienen este rol. Dales otro antes de borrarlo.», en
la misma pregunta, que sigue abierta. Un rol básico no tiene «Borrar»; al asistente y a la API se les contesta «Este rol
es de erplora.com. Duplícalo y cambia la copia.».
Implicados: BASE-F82, BASE-F97, BASE-F98, BASE-F127, BASE-F130

### BASE-F130 Dar un rol propio a una persona
Estado: hecho
Actor: propietario, administrador
Pantalla: Ficha de una persona; Asistente
Pasos:
  1. En **Empleados › Personal**, toca a una persona. En su ficha, bajo «Sus datos», está «Rol en este negocio», que manda
     sobre el rol de su invitación: lo que ve y puede hacer aquí cambia al momento, sin volver a entrar.
  2. En «Rol» sale el que tiene: uno propio del negocio, por su nombre, o «El de la invitación (Empleado)». Elige otro de
     los propios, o «El de la invitación (Empleado)» para devolverla al de su invitación, y se da al elegirlo: «Eva Gil
     tiene ahora el rol Cajero.».
  3. Desde ese momento ese rol manda sobre el de su invitación: lo que ve y lo que puede hacer cambian en sus
     dispositivos sin cerrar su sesión, y lo que ese rol le deja hacer también lo aprueba con su PIN cuando otro lo pide.
     Cada persona tiene un solo rol.
  4. Si el negocio aún no tiene roles propios, la ficha dice «Este negocio aún no tiene roles propios: se crean en
     Empleados › Roles, a partir de cualquier rol.», y «Crear un rol» lleva a **Empleados › Roles**.
  5. Si a esa persona no se le puede dar un rol, su ficha enseña el que tiene y por qué, sin nada que elegir. Quien no
     gestiona los roles solo ve el que tiene.
  6. También se pide al asistente: «dale a Luis el rol Cajero» o «quítale a Luis el rol Cajero». La tarjeta dice la
     persona y el rol que encuentra por lo dicho, por sus nombres («Persona: Luis Gómez» · «Rol: Cajero») y, bajo «Lo
     que va a pasar», cuántas personas tienen ese rol, y pide escribir CONFIRMAR. Si lo dicho de la persona o del rol
     vale para varios o para ninguno, no sale tarjeta y el asistente pregunta cuál.
  7. El asistente de esa persona sabe con qué rol habla: el propio, por el nombre que le puso el negocio.
Entra: la persona y el rol, uno propio del negocio o el de su invitación.
Sale: la persona con ese rol. Evento `base.role.assigned`. erplora.com no lo sabe: allí sigue con el de su invitación.
Si falla: al propietario nadie le da otro rol, «El propietario siempre es el propietario: nadie le da otro rol.»; a la
gestoría tampoco, porque solo lee y no ocupa plaza del plan, «La gestoría solo lee y no ocupa plaza del plan: se queda
con el rol de su invitación.», y un rol propio que le dieran antes de pasar a gestoría en erplora.com deja de mandar;
nadie se lo cambia a sí mismo, «Nadie se cambia su propio rol: pídeselo a alguien por encima de ti.»; ni a quien no está
por debajo en su invitación, «Solo puedes dar un rol a quien está por debajo de ti en el negocio.». Nadie da un rol que
permite más de lo que puede hacer él, tampoco el de la invitación al devolverla, ni lo que daría una app apagada, ni
«Con aprobación» lo que su propio rol le niega: «Un rol no puede permitir más de lo que puedes hacer tú.». Otro rol
básico, «Ese rol se da en erplora.com. Aquí se da uno propio del negocio.»; un rol que no está, «Este rol no existe en
este negocio.»; una persona que no es del negocio, «Esa persona no está en este negocio.». Si alguien borra el rol a la
vez, o se borra o se da, nunca las dos cosas: se oye el «Este rol no existe en este negocio.» o el «2 personas tienen
este rol. Dales otro antes de borrarlo.». En la ficha, lo que se rechaza al elegir se dice bajo «Rol», que vuelve al
rol que tenía; si no se pueden cargar los roles, «No se pudieron cargar los roles.» con «Reintentar».
Implicados: BASE-F13, BASE-F81, BASE-F82, BASE-F84, BASE-F97, BASE-F98, BASE-F100, BASE-F127, BASE-F128, BASE-F129

### BASE-F131 Ver en la campana los roles por revisar
Estado: hecho
Actor: propietario, administrador
Pantalla: La campana; Empleados · Roles; Empleados · Roles · Qué permite
Pasos:
  1. Se enciende una app, o una app gana un permiso, después de guardar un rol propio: ese rol queda por revisar.
  2. La campana de quien gestiona los roles sube sin recargar con el aviso «2 roles por revisar» y su frase: «Hay una
     app encendida o un permiso nuevo que aún no llevan: mira lo que permite cada rol.».
  3. «Revisar los roles» abre **Empleados › Roles**, donde ese rol lleva «Por revisar».
  4. Al abrirlo, «Permisos nuevos por revisar» y cada uno marcado con «Por revisar». Elige qué hace el rol con cada uno y
     pulsa «Guardar», aunque no cambie nada.
  5. Al guardarlo deja de llevar la marca y de contar; sin ninguno, el aviso desaparece.
Entra: los roles propios del negocio y las apps encendidas.
Sale: nada guardado.
Si falla: quien no gestiona los roles no ve el aviso. Si no se pueden leer los avisos, la campana se queda con lo último
que supo, como con los demás avisos.
Implicados: BASE-F10, BASE-F82, BASE-F128

### BASE-F84 Aprobar con el PIN de un responsable
Estado: hecho
Actor: empleado, encargado
Pantalla: Hace falta una aprobación
Pasos:
  1. Alguien intenta algo que su rol no permite y que la app deja aprobar a un responsable. En lugar de un error
     sale «Hace falta una aprobación» con «Se aprueba: {action}», en palabras de la app y en el idioma de quien lo
     pide; cuando la app lo dice con cifras, con las de eso mismo que se pide (el porcentaje o el importe de un
     descuento, en la moneda del negocio, o la cantidad), para que el responsable sepa cuánto aprueba. Si alguna
     cifra falta o es cero, la frase no la nombra.
  2. Lee «Pide a un encargado que introduzca su PIN para aprobarlo.» y «…o que pase su placa: no hace falta pulsar
     nada antes.».
  3. En «¿Quién lo aprueba?», las caras de quienes pueden hacerlo ellos mismos y tienen PIN (con una sola, su teclado
     sale ya). El responsable toca la suya y teclea su PIN en el teclado, entero a la vista sin desplazar, también el
     0 y «Borrar» («Otra persona» vuelve a las caras), o pasa su placa en cualquier momento.
  4. La acción se hace una vez y sale «Aprobado por {name}», con el nombre de su cara. La sesión de quien lo pidió no se cierra.
  5. A quien tiene un rol propio (BASE-F130) se le pregunta según lo que ese rol dice de esa acción: «Permitido», la
     hace sin preguntar; «Con aprobación», sale la pregunta; «No», no hay pregunta: se rechaza y ningún PIN la deja
     pasar, tampoco una aprobación que ya le hubieran dado. Si el rol cambia, vale desde la acción siguiente, sin cerrar
     la sesión (BASE-F13). Una app que se encendió después de guardar el rol pregunta como el rol básico del que salió;
     un permiso que una app añadió después está en «No» hasta que se revisa (BASE-F131). Al propietario no se le pregunta
     nunca, y a la gestoría tampoco: solo lee, y lo que intenta se le rechaza sin la pregunta, como con «No».
  6. Quien puede hacerla por su rol no ve la pregunta: la hace y queda anotada como hecha por él, sin que nadie la
     apruebe (BASE-F85).
  También desde el asistente: el «sí» de su tarjeta abre el mismo diálogo, con las cifras de lo que se le pidió.
Entra: el nombre y el PIN, o la placa, de quien aprueba.
Sale: una aprobación que vale para esa acción, de esa persona, una sola vez y durante dos minutos; queda anotada en
**Empleados › Aprobaciones** (BASE-F85). Eventos `base.approval.granted` y `base.approval.used`; el de una acción hecha
por quien puede, `base.approval.noted`. La aprobación se gasta junto con la acción:
si la acción falla por un motivo del negocio, la aprobación sigue sin usar y la misma acción, repetida en esos dos
minutos, pasa con ella; si salió bien, no se repite; dos a la vez con la misma, solo pasa una. Lo que la acción
aprobada hace por el camino en otras apps (la factura rectificativa de una anulación, las sesiones de bono que
devuelve) va con la aprobación, como cuando lo hace el propio responsable; nada más: ni lo que solo se consulta ni la
acción siguiente. Quien no es del negocio recibe el rechazo de siempre, sin la pregunta de la aprobación.
Si falla: el diálogo se queda abierto con «Esos datos no aprueban esto. Revisa el nombre y el PIN, y vuelve a
intentarlo.», «Esa persona no puede aprobarlo: pídeselo a alguien que pueda hacerlo.» (tampoco quien lo hace «Con
aprobación»), «Esto ya no necesita aprobación: vuelve a hacerlo.», «Esto no se aprueba con un PIN.» (también si
mientras tanto el rol de quien lo pide pasó a «No»), la espera tras demasiados intentos o «No se pudo enviar la
aprobación. Comprueba la conexión y vuelve a intentarlo.». Sin nadie con PIN que pueda: «Aquí nadie puede aprobarlo con
un PIN. Quien pueda hacerlo puede pasar su placa.». «Cancelar» devuelve a la app su rechazo. Tras una actualización
de ERPlora, con la página aún en la versión anterior, la ventana puede no llegar: la página se vuelve a cargar sola, ya
con la versión nueva, y al repetir la acción sale la pregunta. Si el servidor no responde, la app dice su rechazo, como
con «Cancelar».
Implicados: BASE-F85, BASE-F55, BASE-F56, BASE-F100, BASE-F128, BASE-F130, SALE-F30, SALE-F31

### BASE-F85 Consultar quién aprobó qué
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · Aprobaciones
Pasos:
  1. En **Empleados › Aprobaciones** (la pestaña solo existe para quien administra), cada acción que puede necesitar la
     autorización de un encargado: quién la hizo, quién la autorizó y con qué. Nadie, tampoco un administrador, puede
     editarlo ni borrarlo.
  2. Una fila por acción, la última primero y 20 por página: «Acción» (en palabras y en su idioma; con las cifras de lo que se hizo,
     cuando la app las da: una aprobación que nadie usó no hizo nada y no lleva cifras), «Cuándo», «Autorizado por»,
     «Quién» (quien la hizo, o la pidió), «Con» («PIN», «Placa» o «Su rol») y «Estado» («Hecha», o «Sin hacer» si la
     aprobación no se usó). Se ordena por «Cuándo», «Autorizado por», «Quién», «Con» o «Estado», sobre todo el
     registro. En el teléfono quedan la acción y cuándo; lo demás, al abrir la fila con su flecha.
  3. Las que hizo por su cuenta alguien a quien su rol se lo permite salen también: el encargado que anula una venta o da
     un descuento por encima del máximo, el propietario, quien lo tiene «Permitido» en su rol propio y lo
     mismo pedido al asistente, con quien dijo que sí. Dicen «Su rol» en «Con» y dejan vacío «Autorizado
     por». Una fila por acción: no sale la que se rechazó o falló, ni el reintento de una que ya se hizo, ni la que no
     cambió nada, ni lo que hace el sistema o una automatización, ni lo que una app hace por el camino de otra acción:
     el envío que Pedidos online pone en la cuenta de un encargo a domicilio al aceptarlo no es una venta a precio
     libre de quien lo acepta.
  4. Busca con «Buscar persona o acción…» (también por sus cifras) y, en «Filtros» (el embudo), filtra por
     «Acción» (las que hay en el registro, cada una una vez y sin cifras), «Cuándo» (un día o unos días seguidos),
     «Con» y «Estado».
  5. **Descargar**, en la barra de la tabla, baja en Excel, PDF o CSV todas las acciones que dejan la búsqueda y los
     filtros, de todas las páginas, como cualquier lista; el CSV es el del registro, con las mismas columnas en su
     idioma.
Entra: el registro de aprobaciones.
Sale: nada; es solo lectura (el archivo exportado no cambia nada). Se pone al día sola con cada aprobación y con cada
acción.
Si falla: «No se pudo cargar el registro de aprobaciones.» con «Reintentar»; sin ninguna, «Todavía no hay ninguna acción
de este tipo en este negocio.» (y el archivo descargado trae solo la cabecera). Si no se puede descargar, «No se pudo
descargar la lista.» y no se descarga nada.
Implicados: BASE-F84, BASE-F100, BASE-F128, BASE-F138, SALE-F30, SALE-F31, BASE-F112 (dentro de la app),
ONLINE_ORDER-F15

### BASE-F86 Crear una llave de API y copiar su token
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · API keys
Pasos:
  1. En **Empleados › API keys**, «Nueva API key»: una llave deja que otro sistema (el de tu gestoría, tu tienda
     online) lea o escriba datos de este negocio por su API.
  2. En «Nueva API key», el «Nombre» («Gestoría — facturas»), las «Peticiones por minuto» («De 1 a 10.000.») y
     «Qué puede hacer esta key»: «Elegir apps» o «Todas las apps», con las casillas «Leer», «Crear», «Modificar» y
     «Borrar» de cada app o, en «Todas las apps», una sola vez para todas («Todas las apps de tu negocio, también las
     que añadas después.»). Solo sale la casilla de lo que quien la crea puede dar: en lo demás hay un guion, y la app
     en la que no puede dar nada no sale, ni «Todas las apps» si no puede dar nada en todas. Con «Crear key» vale lo
     marcado en la opción elegida.
  3. Pulsa «Crear key»: sale «API key creada» con «Copia el token ahora», «Este es el único momento en que se
     muestra el secreto completo. Guárdalo en un lugar seguro: no se volverá a mostrar.» y «Copiar» (dos segundos
     dice «Copiado»). «Hecho» la cierra.
  4. Lo que puede hacer una llave son cuatro acciones, en todas las apps (también las que se añadan después) o app
     por app: leer, crear, modificar y borrar, cada una por separado. Una llave con «Leer» en Inventario lee sus
     productos; crear, modificar o borrar uno, o abrir otra app, se le niega. En cada app, una llave solo llega a lo que
     esa app publica para otros sistemas, que es lo que lista la documentación de la API: con «Leer» en todas
     las apps, no lee lo que una app no publica, como las fichas de Clientes, que de una ficha publica su consentimiento
     y sus pedidos.
  5. Una llave nunca recibe más de lo que puede hacer quien la crea: en una app, una acción que no puede hacer en
     ninguna de sus llamadas; en todas las apps, una acción que no puede hacer en alguna app que la publica.
Entra: el nombre, el ritmo y lo que puede hacer.
Sale: la llave, de la que el negocio solo guarda lo que permite reconocerla, y quién la creó, que pone su techo
(BASE-F125). Evento `base.api_key.created`.
Si falla: sin nombre o sin ninguna casilla marcada, «Crear key» no crea nada y dice qué falta; sin ninguna app en la que dar
nada, «No hay ninguna app a la que puedas dar acceso.». «No se pudo crear la API key.», «Elige al menos una app y qué
puede hacer la key en ella.», «Esa app no publica lo que la key haría en ella.», «Una key no puede hacer más de lo que
puedes hacer tú.» o «No se pudo copiar al portapapeles.».
Implicados: BASE-F89, BASE-F90, BASE-F119, BASE-F125

### BASE-F87 Rotar una llave de API
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · API keys
Pasos:
  1. En la fila de la llave, «Rotar».
  2. «Rotar la API key» con ««Tienda online» recibe un token nuevo. El actual deja de funcionar de inmediato.»; confirma
     con «Rotar».
  3. Sale «API key rotada» con el token nuevo, una sola vez, «Copia el token ahora» y «Copiar»: es la misma llave, con
     su nombre y lo que puede hacer, y solo cambia su token.
Entra: la llave.
Sale: la llave con un token nuevo; el anterior deja de abrir nada al momento. Evento `base.api_key.rotated`.
Si falla: «No se pudo rotar la API key.», «Esa key está revocada: no vuelve a funcionar.» o «Esa key ya no existe.
Actualiza la lista y vuelve a intentarlo.».
Implicados: BASE-F86, BASE-F89

### BASE-F88 Revocar una llave de API
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · API keys
Pasos:
  1. En la fila de la llave, «Revocar».
  2. «Revocar API key» con «Vas a revocar «Tienda online». Cualquier sistema que use este token dejará de tener acceso
     de inmediato. Esta acción no se puede deshacer.»; confirma con «Revocar».
  3. Sale ««Tienda online» revocada.» y la fila queda como «Revocada», sin «Rotar» ni «Revocar».
Entra: la llave.
Sale: la llave revocada para siempre; se guarda en la lista. Evento `base.api_key.revoked`.
Si falla: «No se pudo revocar la API key.».
Implicados: BASE-F89

### BASE-F89 Ver las llaves de API y qué puede cada una
Estado: hecho
Actor: propietario, administrador
Pantalla: Empleados · API keys
Pasos:
  1. En **Empleados › API keys** (la pestaña solo existe para quien administra), una fila por llave: «Nombre»,
     «Token» (solo su principio), «Permisos», «Estado» («Activa» o «Revocada»), «Creada por», «Creada», «Último uso»
     («Nunca» si no se ha usado) y «Límite». «Permisos» dice «Acceso total», «Solo lectura» o «Solo escritura» si la
     llave lo es en todas las apps; si no, sus acciones en «Todas las apps» y app por app, con su inicial: L (leer),
     C (crear), M (modificar) y B (borrar), como «Tienda online L/C · Impuestos L». «Creada por» dice el nombre de
     quien la creó, nunca su dirección de correo.
  2. Busca con «Buscar API key…». Al pie, un enlace lleva a la documentación de la API.
Entra: las llaves del negocio.
Sale: nada guardado. Se pone al día sola al crear, rotar o revocar una.
Si falla: «No se pudieron cargar tus API keys.» con «Reintentar»; sin ninguna, «Aún no hay API keys. Crea una para
que un sistema externo pueda leer o escribir datos de tu negocio.».
Implicados: BASE-F86, BASE-F87, BASE-F88, BASE-F125

### BASE-F90 Consultar la documentación de la API
Estado: hecho
Actor: propietario, administrador, encargado, empleado
Pantalla: Documentación de la API
Pasos:
  1. Con la documentación mostrada (BASE-F91), se abre desde «API» en el menú lateral, desde **Ajustes › General**
     («Abrir la documentación de la API») o desde **Empleados › API keys** («Documentación de la API»).
  2. Lee «La API de este negocio: lo que publican sus apps para otros sistemas. Para llamarla, crea una llave en
     Empleados › API keys y envíala como «Authorization: Bearer <llave>».».
  3. Una sección por app, con sus llamadas (el método, la dirección y qué hace); al abrir una, sus «Parámetros» y su
     «Cuerpo».
  4. «Descargar el fichero OpenAPI» la guarda para llevarla a otra herramienta.
Entra: lo que publican las apps del negocio.
Sale: nada guardado. Crece o mengua con las apps del negocio.
Si falla: oculta, «La documentación de la API está oculta en este negocio.» y, para quien administra, «Muéstrala en
Ajustes › General»; si no llega, «No se pudo cargar la documentación.» con «Reintentar»; sin nada publicado,
«Ninguna app de este negocio publica todavía su API.».
Implicados: BASE-F91, BASE-F86, BASE-F112 (dentro de la app)

### BASE-F91 Mostrar u ocultar la documentación de la API
Estado: hecho
Actor: propietario, administrador
Pantalla: Ajustes · General
Pasos:
  1. En **Ajustes › General**, en la tarjeta de la documentación de la API, el interruptor «Mostrar documentación de la
     API» («Añade una página con la documentación de la API, para quien conecte otro sistema.»). Viene apagado.
  2. Al encenderlo se guarda al instante y salen «Abrir la documentación de la API» y, en el menú lateral, «API»
     (entre «Sistema» y «Ajustes»), sin recargar; al apagarlo, desaparecen los dos.
Entra: el interruptor.
Sale: el ajuste del negocio. Evento `base.api_doc.settings_changed`.
Si falla: «No se pudo guardar el cambio.» y el interruptor vuelve a lo guardado; «No se pudo cargar el ajuste.» con
«Reintentar». A quien no administra le sale apagado: «Solo quien administra el negocio puede cambiarlo.».
Implicados: BASE-F90

En las pantallas de Empleados y en la Documentación de la API:

| Estado | Qué ve la persona |
|---|---|
| Cargando | La tabla en gris en «Personal», «Roles», «API keys» y «Aprobaciones»; «Cargando…» en la ficha de una persona; «Cargando lo que permite este rol…» en «Qué permite»; las caras en gris en «Hace falta una aprobación»; «Cargando la documentación…». |
| Vacío | «Todavía no hay nadie en este negocio.», «Aún no hay API keys. Crea una para que un sistema externo pueda leer o escribir datos de tu negocio.», «Todavía no hay ninguna acción de este tipo en este negocio.», «Aquí nadie puede aprobarlo con un PIN. Quien pueda hacerlo puede pasar su placa.» y «Ninguna app de este negocio publica todavía su API.». |
| Error | «No se pudo cargar el personal de este negocio.», «No se pudo cargar el catálogo de roles.», «No se pudieron cargar tus API keys.», «No se pudo cargar el registro de aprobaciones.», «No se pudo abrir a esta persona.», «No se pudo cargar lo que permite este rol.», «No se pudo cargar quién puede aprobarlo.» y «No se pudo cargar la documentación.», cada uno con «Reintentar»; nunca la lista vacía. |
| Sin permiso | Quien no administra no tiene las pestañas «API keys» ni «Aprobaciones» (su dirección abre «Personal»), no ve el email de nadie ni abre la ficha de una persona; en Ajustes, «Solo quien administra el negocio puede cambiarlo.». Con la documentación oculta: «La documentación de la API está oculta en este negocio.». |

### BASE-F92 Abrir y cerrar el panel del asistente
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Con la sesión abierta, pulsa los destellos «Asistente» de la barra de arriba, al lado de la campana. Volver a
     pulsarlos lo cierra. En una pantalla estrecha (el móvil, o la tableta con el panel del asistente abierto, que le deja
     unos 460 px), los destellos, «Mis apps» y el «?» de la ayuda van en «⋮» («Más acciones»), para que el título
     se lea entero, y la campana se queda a la vista: ahí, «Asistente» abre el panel en cuanto el
     menú termina de cerrarse, así que lo que se escribe enseguida va a la caja del chat y el Intro lo envía.
  2. El panel entra por la derecha. En una tableta o un ordenador ocupa una columna al lado de la pantalla y la
     empuja: se puede seguir trabajando con el panel abierto, y la pantalla se coloca por el ancho que le queda (en la
     tableta, unos 460 px, como en el móvil) y se lee entera. Una ventana que se abre con el panel al lado (un
     formulario) se coloca también en lo que queda y deja tocar y escribir en el panel: se le puede pedir un cambio
     sin cerrarla, y sigue abierta con lo que tenga. En un móvil tapa la pantalla, sobre un velo oscuro, y una ventana
     que se abre lo tapa a él.
  3. Se cierra con la × «Cerrar», con la tecla Esc (esté donde esté el cursor), tocando el velo en el móvil, volviendo
     a pulsar los destellos o con «Ir a …» en una respuesta (BASE-F96). Esc cierra primero lo que está encima del
     panel: con un menú (como «⋮») o una ventana abiertos, aunque el menú aún se esté abriendo, cierra solo eso y el
     panel sigue abierto; el siguiente Esc cierra el panel. En la aplicación de Android, y en el navegador
     de un móvil, también lo cierra el botón atrás, con el mismo orden, y la pantalla se queda como estaba; el siguiente
     atrás, ya sin panel, hace lo de siempre (BASE-F05). En el navegador de una tableta o un ordenador, con el panel al
     lado, atrás cambia de pantalla y el panel sigue abierto.
  4. Si se deja abierto, sigue abierto al cambiar de pantalla y al recargar: el dispositivo recuerda solo si estaba
     abierto o cerrado.
Entra: la sesión.
Sale: al abrirlo, el panel lee los mensajes del asistente que le quedan al negocio este mes (BASE-F104) y la lista de
lo que falta por configurar, para sus atajos (BASE-F103); cerrarlo no pide nada.
Si falla: no tiene fallo propio. Sin sesión (la entrada, el PIN) no hay destellos. Cerrar el panel no corta una
respuesta que ya viene: sigue escribiéndose y, si pide confirmación, la tarjeta sale encima de la pantalla que haya
(BASE-F97).
Implicados: BASE-F05, BASE-F93, BASE-F97, BASE-F103, BASE-F104

### BASE-F93 Preguntar al asistente y leer cómo escribe
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Con la conversación vacía, el panel enseña los destellos, «Pregúntame por tus ventas, tu inventario o cualquier
     cosa de tu negocio.» y los atajos de la puesta en marcha (BASE-F103).
  2. Escribe en «Escribe un mensaje…» y pulsa Intro o «Enviar». Con teclado, Mayús+Intro salta de línea; en una
     pantalla táctil, Intro salta de línea y se envía con «Enviar». «Enviar» no se activa con el cuadro vacío y sin
     adjuntos. Para hablar en lugar de escribir, el micrófono del teclado del dispositivo escribe en el cuadro como en
     cualquier campo, y lo dictado espera ahí a que la persona pulse «Enviar».
  3. Su mensaje sale a la derecha tal cual lo escribió. Debajo, la burbuja del asistente, con tres puntos que se
     mueven hasta que llega el primer texto. En español, el asistente le trata de tú o de usted como ella le escribe
     (si no se nota, de tú, como las pantallas) y lo mantiene hasta el final de la respuesta, sin mezclarlos. Todo lo
     que escribe va en el idioma de la persona: ni una frase en inglés ni palabras de otro alfabeto; los nombres de los
     registros, tal como están escritos. Lo que escribe justo antes de consultar algo por su cuenta o de sacar la
     tarjeta de un cambio es su nota de trabajo, no la respuesta: sale de la burbuja en cuanto llega la consulta o la
     tarjeta (si no queda nada escrito, vuelven los tres puntos) y no se guarda en la conversación. Solo se quedan lo
     que dice antes de la tarjeta de una acción peligrosa, el resumen que la persona revisa antes de confirmarla
     (BASE-F97), y el aviso de que la tarjeta pedirá la aprobación de un responsable (BASE-F100).
  4. Mientras responde, «Enviar» se convierte en «Detener», «Adjuntar archivo» se apaga y la respuesta va
     apareciendo; la conversación baja sola hasta el final. Se puede ir escribiendo la siguiente
     pregunta, pero no se envía hasta que acaba esta.
  5. Si pregunta cómo se hace algo en ERPlora, qué significa una opción o qué incluye un plan («¿cómo abro la caja?»),
     el asistente busca en la documentación de ERPlora (la ayuda, la de cada app, el manual de las pantallas propias
     del Hub, como el Inicio o los avisos, y los planes) y contesta solo con lo que dice, y termina la respuesta con
     una línea «Fuente: …» que nombra la sección de la que sale (sus títulos o, si no los tiene, su ruta), para que la
     persona pueda comprobarla y leer más; si la documentación no lo cubre, lo dice en lugar de inventarlo.
  6. Si el asistente acaba sin decir nada, la burbuja dice «No he podido contestar a esto. Prueba a preguntarlo de
     otra forma.».
  7. «Detener» corta lo que faltaba: lo ya escrito se queda, con «Detenido.» debajo.
  8. Si le pide algo que se hace con los datos del negocio («sube un 5 % las bebidas», «da de alta la tónica a
     2,50 €»), el asistente lo hace con las mismas acciones que esa persona tiene en las pantallas de sus apps, y lo
     que cambia algo, con la confirmación de BASE-F97. Si entre las que tiene a mano para ese mensaje no está la que
     hace falta, la busca entre todas las de esa persona y la usa en el paso siguiente; solo si no existe dice en qué
     pantalla se hace. Si lo pedido lo hace una app que el negocio no tiene activada, dice qué app es y ofrece
     activarla (BASE-F24). Antes de usar una app lee su manual, el mismo que enseña su ayuda: para qué sirve y qué
     tareas tiene. Si no tiene claro cómo se hace una, lee sus pasos antes de actuar.
  9. El asistente sabe de entrada dónde está el negocio y qué hora es allí: su país, su zona horaria con la fecha y la
     hora de ese momento y los siete días siguientes con su nombre, el idioma del negocio y el que la persona eligió
     en «Mi perfil», su sector, las apps que tiene encendidas y para qué sirve cada una, a quien lo administra su plan y cuántas apps le cuenta
     (solo las que eligió el negocio, como dice Apps) y, a quien puede verlos, los ajustes de Ventas / TPV, Caja y
     Reservas cuando están encendidas (cómo se cobra, cómo se abre y se cierra la caja, si cada reserva pide
     teléfono); no tiene que buscarlos en cada pregunta. Toda fecha y hora que dice va en la hora del negocio, la
     misma que enseñan las pantallas, nunca en UTC: en un bar de Madrid, lo que pasó a las 16:18 lo cuenta a las
     16:18, no a las 15:18. El día de la semana lo dice como es: un martes 29 de diciembre, «mañana» es el miércoles
     30 de diciembre. Hoy es la fecha que marca el reloj del negocio, también pasada la medianoche con el local aún
     abierto. Todo importe que dice va en la moneda y con los decimales que enseñan las pantallas: lo que la ficha de
     un cliente dice «3,60 €» lo cuenta como 3,60 €, nunca como 360,00 €. Una opción de una lista cerrada la dice con
     el nombre que le dan las pantallas en su idioma, nunca con su código: de una clienta recién dada de alta dice que
     ha quedado en la etapa «Contacto» y con origen «En el local», no «lead» ni «walk_in». Una categoría fiscal la
     dice por su nombre, el de Impuestos, nunca por su clave: de un producto recién dado de alta dice «Restauración —
     comida», no «restaurant.food».
Entra: lo que escribe la persona; la conversación entera viaja con cada pregunta (BASE-F102).
Sale: la pregunta a erplora.com, que la responde y la cuenta en los mensajes del mes (BASE-F104).
Si falla: sin conexión, con el servicio caído, sin plan o sin mensajes: BASE-F106 y BASE-F104. Si la documentación no
se puede consultar en ese momento, el asistente lo dice y no contesta de memoria. «Detener» no deshace una acción que
ya se había hecho.
Implicados: BASE-F24, BASE-F102, BASE-F104, BASE-F106

### BASE-F94 Adjuntar un archivo
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Para adjuntar, pulsa «Adjuntar archivo» y elige uno o varios: imágenes, PDF, Word, Excel, texto o CSV, o la
     copia de un negocio (un .blueprint.zip, la misma que admite Ajustes · Datos y copias › Importar, BASE-F30). Cada
     uno sale sobre el cuadro con su nombre y su × «Quitar adjunto».
  2. Se envían con el siguiente mensaje, con texto o sin él, y en la burbuja de la persona quedan con su nombre.
     Viajan con la conversación mientras la página sigue abierta; al recargarla, la conversación solo recuerda cómo
     se llamaban.
  3. La copia de un negocio no la lee el asistente: si la persona le pide cargarla, el asistente la carga con su
     tarjeta, como Importar (BASE-F31, BASE-F97). Cualquier adjunto, también una foto o un PDF, lo guarda en Archivos
     si se le pide: lo sube a la carpeta con su tarjeta, que lo dice por su nombre, y en la carpeta queda el mismo
     archivo, como con «Subir archivo» (BASE-F73). Si esa carpeta no existe, no sale la tarjeta de subirlo: el
     asistente propone antes crearla, y la persona confirma una sola vez cada cosa. Lo mismo al crear una carpeta,
     renombrar, mover o borrar desde el chat: lo que Archivos no admitiría (algo que no está, un nombre ya cogido) no
     llega a la tarjeta. También lo adjunta a un correo que escribe desde la Bandeja de
     correo, con la tarjeta del correo, que lo nombra entre los adjuntos (EMAIL_INBOX-F19). Si la página se recargó
     antes de decir «sí», no carga, ni guarda, ni adjunta nada y pide adjuntarlo otra vez.
Entra: los archivos (8 MB cada uno; la copia de un negocio, 20 MB como en Importar; y 20 MB entre todos los de una
pregunta).
Sale: el archivo viaja con la pregunta a erplora.com, que lo lee; la copia de un negocio se queda en el negocio:
erplora.com solo recibe su nombre. Lo que se carga, se guarda en Archivos o va adjunto a un correo es el archivo que
adjuntó la persona, tal cual.
Si falla: en una línea sobre el cuadro, y el archivo no se adjunta: «menu.pdf es demasiado grande: 8 MB como mucho
por archivo.», «No se pudo leer el fichero: el fichero pasa de 20 MB.» (la copia de un negocio, como Importar), «Los
archivos de una pregunta suman 20 MB como mucho.», «menu.rar no se puede adjuntar: imágenes, PDF, Word, Excel, texto
o CSV.» o «No se ha podido leer menu.pdf.». Un archivo que ya no está en la conversación no se carga, ni se guarda, ni
se adjunta: «No hay ningún archivo «copia.blueprint.zip» adjunto en esta conversación: vuelve a adjuntarlo.».
Implicados: BASE-F73, BASE-F93, BASE-F97, EMAIL_INBOX-F19

### BASE-F95 Leer la respuesta: texto, listas, tablas y enlaces
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. La respuesta se pinta con formato: negrita, cursiva, código, encabezados, listas con viñetas o numeradas, tablas,
     citas (un aviso apartado con una barra a su lado) y líneas que separan dos partes.
  2. Una tabla cabe en la burbuja sin ensanchar el panel, también en un móvil y junto a la pantalla de la tableta: el
     texto corrido de una celda (una nota, una descripción) se parte en varias líneas, y una palabra larga también, con
     guion donde el navegador conoce el idioma; una etiqueta (un nombre, un importe, una fecha) se lee con sus palabras
     enteras. Una tabla de tantas columnas que ni así cabe se desplaza de lado dentro de su caja; el panel, nunca.
  3. Un enlace se lee por su texto, sin corchetes ni dirección. Solo se puede pulsar si lleva a una pantalla de este
     negocio (BASE-F96); cualquier otra dirección, de fuera o inventada, se queda como texto.
  4. Lo que el panel no entiende (bloques de código, imágenes) se queda como texto corriente. El mensaje de la persona
     sale siempre tal cual lo escribió.
Entra: el texto del asistente.
Sale: nada; solo se pinta. El panel nunca pinta HTML que venga en una respuesta.
Si falla: una respuesta mal escrita se lee como texto: nunca se pierde ni rompe el panel.
Implicados: BASE-F96

### BASE-F96 Ir a una pantalla desde una respuesta
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Si la respuesta nombra una pantalla de este negocio, bajo la burbuja sale «Ir a …» con su nombre (hasta cuatro,
     sin repetir) y la propia mención se puede pulsar.
  2. Puede llevar al Inicio, a Empleados, a Apps, a Ajustes, a Mi perfil, a Soporte, a Archivos (a quien los ve), a
     Sistema (a quien administra), a cada pestaña de esas pantallas que la persona puede abrir (Empleados › Roles, Ajustes ›
     Negocio…) y a las pantallas del menú de cada app encendida. Los roles del negocio los manda a Empleados › Roles,
     no a los puestos de la app Personal.
  3. El botón usa el nombre que la persona ve en el menú («Ir a Ajustes», «Ir a Inicio» y, para una app, su nombre y
     el de la pantalla), nunca la dirección; el de una pestaña dice su pantalla («Ir a Empleados») y la abre en esa
     pestaña.
  4. Al pulsarlo se abre esa pantalla y el panel se cierra para que se vea.
Entra: las pantallas que nombra la respuesta; las de este negocio y las de sus apps encendidas.
Sale: la pantalla abierta; no se pide nada.
Si falla: una pantalla que este negocio no tiene (la de una app apagada, una dirección inventada) no sale como botón
ni como enlace, y la respuesta lleva el aviso de BASE-F99. Si la persona no puede ver la pantalla a la que llega, se
lo dice esa pantalla.
Implicados: BASE-F92, BASE-F99

### BASE-F97 Confirmar una acción antes de que se ejecute
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Tarjeta de confirmación del asistente
Operaciones: `base.operation.check`
Pasos:
  1. La persona le pide algo que cambia datos («crea el servicio Corte a 15 € de 30 minutos»). Lo que la acción
     necesita y la persona no ha dicho, el asistente lo busca con sus herramientas; si ninguna lo da, se lo pregunta
     en una sola pregunta corta y nunca se lo inventa («¿con qué impuesto lo vendes?»), y si la petición vale para
     varios registros, le pregunta cuál. Nunca pregunta en su texto si sigue adelante: eso lo pregunta la tarjeta.
  2. Antes de hacerlo sale, encima de todo, «¿Ejecutar esta acción?» con la acción, la app y todos los datos que manda
     en una línea, también los que el asistente eligió sin preguntar, por ejemplo «Crear en Servicios: Corte · Precio:
     15,00 € · Duración (minutos): 30» o «Crear en Inventario: Tarta de la abuela QA · Precio: 5,50 € · Categoría
     fiscal: Restauración — comida · 10 % · Categorías: Postres». El primero, lo que la acción toca (su registro o su
     nombre), sale solo por su valor cuando se entiende solo (un nombre, un registro, una fecha o unos registros por su
     nombre); en un alta es el nombre de lo nuevo, nunca otro registro de su clase, que se leería como el nuevo: «Crear
     en Empleados: Cajero · A partir de: Empleado». Una acción que no toca ningún registro, como cambiar los ajustes de
     una app o los de Mi perfil, no tiene ese primero: todos sus datos llevan delante el nombre de su dato, también el
     primero y también un texto («Cambiar en Ventas / TPV: Pie del recibo: Gracias por su visita», nunca «Gracias por su
     visita» suelto, que se lee como si se cambiara algo que se llama así). Cada dato detrás, y una cifra, un
     importe, un sí o un no o un valor de una lista cerrada en primer lugar, lleva delante el nombre de su dato, el mismo que en su pantalla, porque suelto no
     dice qué es: «Cambiar en Servicios: Mechas · Precio mínimo: 65,00 €», nunca «Mechas · 65,00 €», que se lee igual
     que su precio; «Cambiar en Mi perfil: Paleta de tema: Océano» y «Cambiar en Control horario: Radio permitido
     (m): 50 m», nunca «Océano» ni «50 m» sueltos, que no dicen qué cambia; «Crear en
     Ventas / TPV: Varios · Categoría fiscal: Producto — general · 21 % · Posición: 0»; «Abrir en Mesas: Mesa: 4 · Comensales:
     3». Un importe, todo dato que su app declara como
     dinero, sale en la moneda del negocio (nunca en céntimos), también dentro de un dato que agrupa otros, y el
     asistente lo entiende igual aunque la app cambie cómo lo explica: «a 15 €» sale «15,00 €», nunca «1500». La
     tarjeta enseña cada dato tal como lo toma la acción, no como lo escribió el asistente: un suplemento que el
     asistente manda como el texto «300» sale «Suplemento: 3,00 €», nunca «300», y los alérgenos salen en el orden en
     que se guardan, el del Reglamento. Lo que su pantalla dice con palabras, la tarjeta también: un máximo que en su
     app quiere decir sin límite sale «Máximo de elecciones: Sin límite», nunca «0» (igual los días de antelación de
     una reserva y el descuento máximo sin un responsable, cuyo 100 % es sin límite); un precio que no es por unidad
     dice para qué unidad es, como lo escribe el TPV: «Precio por kg: 45,00 €», «Precio por 100 g: 2,50 €» (y el
     coste, por la unidad del producto), también al cambiar solo el precio, con la unidad que ya tiene el producto
     («Precio por kg: 50,00 €»); la carpeta principal de Archivos, adonde va lo que se mueve sin decir carpeta, por el
     nombre que le da el diálogo «Mover a…» («Mover a: Archivos»), nunca sin decir adónde; un número que su pantalla nombra sale por ese nombre: el día en que empieza la
     semana, «Lunes», nunca «1», y la sugerencia que sale marcada en Propinas, «Sugerencia 1» o «Sin propina», nunca
     «1» o «0»; uno que no dice nada no sale (unos comensales a 0, que son sin decir), y un color sale con su código y
     su muestra al lado, como en su formulario («Color: #800080 ●»). Un texto que es un código interno de un registro
     nunca sale: si la tarjeta no puede nombrarlo, lo deja fuera; tampoco la referencia que el asistente inventa para
     pedir otra vez lo mismo (al apartar una mesa). Si la
     acción nombra su propia moneda, sale en ella y con sus decimales, como en Stripe o Square: un importe en dólares dice
     «15,00 $», y en yenes, sin decimales; una moneda que no existe no se inventa: si la acción ya no la acepta en sus
     datos, no sale tarjeta (ver «Si falla»); si no, el importe sale tal como se escribió y la acción la rechaza al
     ejecutarse. Si la acción se hace sobre algo que tiene su propia moneda, sale en
     la de eso: poner un precio en una tarifa en dólares dice «12,50 $», y en una en yenes,
     «1.500 ¥»; si eso no se puede leer (no existe o quien pregunta no puede verlo), el importe sale tal como se
     escribió y lo decide la acción. Todos los importes de una tarjeta se escriben igual, arriba o dentro de un dato
     que agrupa otros: «1,50 $» en los dos, nunca «1,50 US$» al lado. Uno de «Lo que va a pasar» que su app da en otra moneda sale en la
     suya: rectificar una factura emitida en euros dice «Total: -121,00 €» aunque el negocio cobre ya en złoty, y el asistente lo dice en
     la misma moneda en su respuesta. Una diferencia sale con su signo como en la pantalla de su app, para ver de un
     vistazo si sobra o falta (el cierre de caja dice «Diferencia: +137,90 €» si sobra, «-4,90 €» si falta y sin signo si cuadra); un sí o un no, como «Sí» o «No», con el nombre de su dato delante, también en la línea de una acción normal,
     porque solo no dice qué cambia («Exigir fondo de apertura: Sí · Exigir recuento al cierre: Sí», nunca «Sí · Sí»);
     una cifra con decimales (un porcentaje, una cantidad, un peso, una coordenada) como la escribe su pantalla en el
     idioma de la persona, sin los ceros que no hacen falta y con el nombre de su dato delante («Tipo (%): 5,2»,
     «Cantidad: 0,5», «Stock contado: 1.500,25»; en inglés, «5.2»), nunca «5.2» en español ni «2.000» por dos;
     una lista que su app (el servidor) nombra, por todos sus elementos uno tras otro, aunque sean más de cuatro,
     porque la tarjeta es lo que se revisa antes de confirmar («Impresoras: Caja, Cocina»; el que no puede nombrar, porque
     no existe o quien pregunta no puede verlo, cuenta entre los «más»: «Caja, Cocina y 1 más»; si un elemento lleva coma, como una
     fecha, separados por punto y coma: «2 nov 2026, 10:00; 9 nov 2026, 10:00»; si alguno acaba como una frase, como
     las notas de un borrador de automatización, cada uno en su línea); los permisos que se conceden a una
     automatización, por la acción de cada uno como la nombra su Historial («Permisos: Crear una tarea, Crear un
     cliente»); una plantilla del catálogo, por su nombre y su idioma, como en Importar («Plantilla: Restaurante
     (español)»), nunca por su código, y las apps que carga, por su nombre («Apps que se cargan: Ventas / TPV,
     Facturación»), también cuando no se elige ninguna y carga todas las suyas, cada una por su nombre; las filas de un fichero que se importa (productos, categorías o clientes), por el nombre de cada una,
     como lo guarda la importación («Filas del fichero: Cucharas, Guisos»; una fila sin nombre cuenta entre los «más»,
     nunca por otra de sus celdas) y, en Inventario, las categorías fiscales que llevan, una vez cada una, por su nombre y su tipo
     de hoy («Categoría fiscal: Restauración — comida · 10 %»); las filas de un alta de golpe que dicta la persona,
     igual, por el nombre de cada una: cada persona de Personal por su nombre y apellidos («Crear en Personal:
     Carla Ruiz, Diego Martín, Elena Sanz»; una sin nombre o sin apellidos cuenta entre los «más») y cada servicio por
     su nombre («Servicios: Corte, Tinte»), con las categorías y las categorías fiscales que llevan aparte, una vez cada
     una;
     una lista de líneas que solo llevan
     su registro, como los servicios de una cita, igual, por el nombre de cada uno («Servicios: Corte de pelo, Tinte»;
     uno que no se puede nombrar cuenta entre los «más»), también cuando el asistente manda un servicio por su nombre
     porque no sabe cuál es («Servicios: Tinte»; si manda el servicio y además un nombre, dice el servicio que se
     reserva); una lista de lo que escribió la persona, como las opciones de un campo de selección, las etiquetas o
     los grupos de un cliente, las etiquetas de una tarea, las notas de un borrador de automatización o los ejemplos de
     una plantilla de WhatsApp, por cada una tal cual («Opciones: Terraza, Dentro»; «Etiquetas: VIP, Habitual»); una
     lista de líneas que llevan en palabras su registro, el nombre que dijo la
     persona, lo que escribió o una hora o una fecha y, al lado, solo cifras —una recepción de mercancía (producto y
     cantidad), los servicios de un bono (servicio y sesiones), los platos de una comanda hecha a mano, los tramos de
     un horario o las líneas de una factura hecha a mano—, por sus palabras seguidas de sus cifras, la cantidad como se
     escribe en el idioma de la persona, un importe como dinero y el IVA escrito a mano como porcentaje («Productos:
     Vino tinto · 6; Cerveza · 2,5»; «Servicios incluidos: Corte · 5, Tinte · 3»; «Platos: Espresso · 2, Café con
     leche · 1»; «Tramos horarios: 9:00 · 14:00»; «Líneas: Menús de cumpleaños privado · 10 % · 1 · 681,82 €»; si una
     línea no se puede nombrar, la lista dice cuántas lleva: se leería como una cifra suelta), y lo mismo con lo que
     la línea dice en palabras además de su registro: lo que se elige en un menú que se añade a una cuenta, por lo
     elegido y el plato del menú en que va («Platos: Ensalada mixta · Primeros, Lubina a la plancha · Segundos»), una línea de una venta con su nota, su
     sección o su nombre, una forma de pago por su nombre y su referencia, y los botones de una plantilla de WhatsApp
     por su tipo, como lo llama su ficha, y lo que dicen («Botones: Respuesta rápida · Sí, Llamada · Llamar ·
     +34910000000»); una lista cuyas líneas llevan sus propios ajustes, cada línea con las palabras de la pantalla de
     su app: las sugerencias de propina de cada forma de pago, como Propinas › Ajustes («Tarjeta: 5 %, 10 %, 2,00 €»),
     los pasos de una automatización que se crea o se cambia, como su editor («Pasos: Total mayor o igual que 10000,
     Crear una tarea»), los tramos de un descuento por cantidad, como la tabla de Reglas de descuento («Tramos: 10+:
     5 %, 20+: 7,5 %»), las reglas fiscales que se crean de golpe, como las nombra la lista de Reglas y con lo que
     cambia su sentido («Restauración — comida · España (ES-CN) · 0 % · IGIC (Canarias) · Exenta · Causa de exención:
     E1»), y las líneas de una cuenta que se abre o se cobra, como las pinta la cuenta: con sus suplementos, los platos
     de su menú y si es una invitación y por qué («Hamburguesa (Queso, Bacon) · 2», «Menú del día · Lentejas, 2× Café
     (Leche de avena)», «Tarta · Invitación: Cumpleaños»); los campos
     personalizados de una ficha, cada uno por su nombre y su valor como lo enseña la ficha: un sí o un no en el idioma
     de la persona, una fecha como se escribe en él y un campo que se vacía, con una raya («Campos personalizados:
     Preferencia de mesa · Terraza, VIP · Sí»; «VIP · —»); los días especiales que se cargan de golpe, por su fecha y
     su nombre y, si ese día abre, sus horas, todos («1 ene 2027 · Año Nuevo, 6 ene 2027 · Epifanía del Señor, 26 mar
     2027 · Viernes Santo»); una línea con dos registros que la tarjeta nombra, por los dos (el producto y quien lo
     atiende en una venta, «Champú · Bea Ruiz · 2»); y cualquier otra, como una línea con un registro que la tarjeta
     no puede nombrar, una con un sí o un no o una lista dentro o una lista de códigos, por cuántos elementos lleva;
     un cobro,
     por su total y cómo se paga, como el botón de la hoja **Cobro**: el total, tal como lo calcula el TPV para quien
     pregunta («Total: 12,50 €»), y cada forma de pago con lo que paga («Pagos: Efectivo · 12,50 €»; la que va sin
     importe paga lo que dejan las otras y, si no se dice ninguna, todo en efectivo, como cobra la acción; si no queda
     nada que pagar porque los bonos o las invitaciones lo pagan todo, ninguna: «Total: 0,00 €» sin «Pagos») y, en
     efectivo, lo entregado y el cambio, como la hoja **Cobro** («Entregado: 70,00 € · Cambio: 9,20 €»; si lo entregado
     no llega a lo que paga, sin cambio, y la acción lo rechaza), nunca «1 elemento» ni la versión de la cuenta, que
     solo usa la hoja **Cobro**; unos pagos que no suman el total salen
     tal como se dijeron, junto al total, y si el total no se puede calcular (la cuenta ya no está o quien pregunta no
     puede verla) no se inventa: en los dos casos la acción lo rechaza al ejecutarse; y un dato
     que agrupa otros, como la plantilla de un WhatsApp, por sus
     valores, sin el nombre de cada uno («Plantilla: cita_recordatorio · es · Ana, 10:00»; del recuento de una caja
     quedan los billetes y monedas contados: «50: 2»). Una fecha y una hora salen como se escriben en el idioma
     de la persona y a la hora del negocio («2 nov 2026, 10:00»; un día solo, «2 nov 2026»; una hora sola,
     «21:30»); un valor de una lista cerrada, con el nombre que le da su app («Mostrador», no el valor interno),
     también el de un dato que su app no llama como el campo que lo nombra («Rectificativa: resto de causas (R4)», no «R4»); y
     un registro, por su nombre cuando su app deja leerlo a quien pregunta («Persona: Eva Gil»): si no, la tarjeta
     no lo pone, nunca por su código. Quien puede hacer la acción lee lo que la tarjeta busca en la app de esa acción
     aunque su rol no le deje ver su lista, como quien puede cambiar un registro lo ve en su ficha: con un rol que
     cambia tarifas sin verlas, «desactiva la tarifa Mayorista» saca «Desactivar en Tarifas: Mayorista»; lo de otra
     app lo lee con lo que esa app le deje o con el permiso con que la acción lo toma. Solo presta su permiso una
     acción que cambia datos, nunca una lista ni una consulta, y las tarjetas de VeriFactu leen siempre con los
     permisos de la persona. Lo que la acción hace además por dentro tampoco se presta: convertir un presupuesto emite
     su factura, así que con un rol que solo hace presupuestos no sale tarjeta. Una categoría fiscal lleva además el tipo que cobra hoy en el país y la región
     del negocio, como la pantalla **Secciones** («Categoría fiscal: Producto — general · 21 %»); sin una regla en
     vigor, solo su nombre, y también solo su nombre en una regla de Impuestos, que lleva su propio país y su propio
     tipo. El alta de un producto la dice en su línea, tras el nombre y el precio («Crear en Inventario: Cuchara · Precio:
     2,50 € · Categoría fiscal: Producto — general · 21 %»). Un registro que se dijo con palabras se busca como lo buscará la acción, también
     dentro de otro (un plato dentro de su menú), y sale el que encuentra («Plato: Postres caseros» cuando se dijo
     «postres»); si esas palabras valen para varios o para ninguno, salen tal como se dijeron; y si la acción no las usa
     porque llega el identificador de su registro, ni se leen ni salen. Un registro que vive dentro de otro, y que dos
     de ellos pueden tener con el mismo nombre, sale seguido de lo que lo contiene, sacado del propio registro: un plato,
     de su menú, y una elección, de su plato y su menú («Crear en Menús y combos: Bebida · Menú: Merienda · Productos:
     Mosto, Agua mineral»). Tampoco pone la clave con que su app evita hacer dos veces lo mismo si se
     reintenta (cobrar, enviar un WhatsApp, imprimir): nadie puede juzgarla, y la acción la recibe igual al
     ejecutarse. Todo sale en el idioma de la persona, también el nombre de cada dato
     cuando la tarjeta lo pone en su línea (BASE-F98): el mismo con que lo llama su app, nunca un nombre
     técnico. Una acción de la propia plataforma se nombra por la pantalla donde se hace, por ejemplo «Cambiar en
     Ajustes» o «Borrar en Archivos». Cada acción sale con su propio verbo, nunca con uno genérico: rectificar una
     factura dice «Rectificar en Facturación». Dos acciones que se llaman igual en dos apps dicen cada una lo que
     hace: quitar la ruta de un producto en la cocina dice «Quitar en Cocina»; un arqueo dice «Registrar arqueo en Caja» y una
     entrada o salida de efectivo «Registrar movimiento en Caja», como sus pantallas, nunca «Añadir»; y la prueba en
     vivo de VeriFactu, como sus botones, «Probar la conexión en VeriFactu» y «Crear factura de prueba en VeriFactu»,
     nunca «Ejecutar» ni «Crear». Una acción que no lleva ningún dato que enseñar dice solo su acción y su app, acabada
     en punto y sin dos puntos vacíos detrás: «Probar la conexión en VeriFactu». Lo que se abre o se crea sin decir
     nada de ello sale como lo llama su pantalla, para que se sepa qué es: «Abrir en Ventas / TPV: Cuenta nueva, vacía y
     sin mesa ni título», «Crear en Mesas: Nueva mesa».
  3. «Ejecutar» lo hace con la sesión de quien preguntó, con los mismos permisos y las mismas comprobaciones que el
     botón de su pantalla. «Cancelar» o Esc no hacen nada: el asistente sabe que la persona dijo que no y dice que no
     se hizo porque lo canceló, sin pedirle que lo confirme, porque esa tarjeta ya está cerrada. El no es solo de esa
     tarjeta: lo que la persona aceptó antes en la misma petición lo sigue contando como hecho, y tras «Ejecutar» en la
     tarjeta de un menú y en la de su plato y «Cancelar» en la de las opciones, dice que el menú y el plato están
     creados y que solo faltan las opciones. Tras «Ejecutar», el
     asistente sabe que la persona lo confirmó: lo da por hecho tal como se pidió, dice lo que quedó hecho y no propone
     deshacerlo salvo que se lo pidan. En un cambio (un ajuste, como los de la caja, o los datos de un registro), sabe
     además cómo estaban los datos que mandó, así que nunca lo supone: tras «Ejecutar» dice lo que cambió y lo que ya
     estaba así («Hecho: ahora hay que contar el dinero al cerrar (antes no); el fondo al abrir ya se pedía»), y tras
     «Cancelar», cómo siguen («No lo he cambiado: la semana sigue empezando en lunes»).
  4. Lo que solo lee (ver las ventas, buscar un cliente) no pide tarjeta; cada acción que cambia algo pide la suya.
  5. Bajo la respuesta queda el recibo de cada acción del turno que se le propuso a la persona, con la acción nombrada
     como en su tarjeta: «Hecho: Crear en Servicios», o «No se hizo, cancelado: …», «No se hizo, falló: …» y «No se
     hizo, sin permiso: …». El de un fallo dice el motivo en una frase: si su app la rechaza, la misma que daría su
     pantalla («No se hizo, falló: Imprimir en Ventas / TPV. Ninguna impresora de tiques recibe el papel de esta
     venta: abre la venta para imprimirlo en este dispositivo.»); si lo que no valía eran los datos que envió el
     asistente (un fichero adjunto que pesa más de lo que admite la acción), cuáles, con el nombre que les da la
     tarjeta («El asistente envió datos que no valen: Archivo.»). Lo que el Hub rechaza antes de enseñar la tarjeta
     (datos que no valen, un cambio sin nada que cambiar, un registro que no encuentra) no deja recibo, como en los
     asistentes de Shopify o Intercom: a la persona no se le preguntó nada, y el asistente oye el motivo y lo corrige o
     se lo cuenta. Así, «Quita la paella de la carta» deja solo «Hecho: Cambiar en Inventario», aunque antes el
     asistente probara otra acción con datos que no valían. Si la persona cambia de idioma, los recibos de antes salen
     enteros en el nuevo, también el nombre de la app; el motivo, que se dijo en el otro idioma, ya no sale.
Entra: la acción, sus datos y su riesgo, tal como los declara su app; la moneda del negocio, la del registro sobre el
que se hace (leída como la persona, con el permiso de la acción) y, en «Lo que va a pasar», la que dé su app; la zona
horaria del negocio; y, si su app la declara, la comprobación que hace antes de la tarjeta, como la persona y con el
permiso de la acción: si rechaza los datos (dar de alta a
alguien con un rol que el negocio no tiene, STAFF-F01), no sale tarjeta y el asistente lo cuenta como su error.
Sale: si se acepta, la acción hecha en su app, con el mismo evento que si se hubiera pulsado su botón.
Si falla: una acción que su app rechaza vuelve al asistente como error y él lo cuenta; el recibo dice «No se hizo,
falló: …». Unos datos que la acción no acepta (un país o una moneda que no existe, un valor fuera de su lista) no
llegan a la tarjeta ni dejan recibo: vuelven al asistente, que los corrige, y la persona confirma una sola vez. Tampoco llega un
cambio que solo nombra su registro, sin ningún dato que cambiar (nunca «Cambiar en Clientes: Lucía QA» a secas): el
asistente oye que no hay nada que cambiar y sigue con lo que se le pidió, con la acción que lo hace, o pregunta qué
quiere cambiar; si el registro no está, oye eso. «Ejecutar» vale solo
para lo que enseña la tarjeta: si antes de pulsarlo cambia —la acción encuentra por su nombre otro registro, porque
alguien ha creado uno que encaja mejor con lo dicho («Mesa» cuando la tarjeta decía «Mesa 4»), el registro cambia de
nombre, el tipo de su categoría fiscal cambia o lo que dice «Lo que va a pasar» ya no es lo mismo—, no se hace nada y sale la tarjeta nueva, para
confirmarla otra vez; si lo que encontró ya no está, no sale tarjeta y el asistente lo cuenta como su error.
«Cancelar» y lo escrito que no coincide valen igual aunque haya cambiado. Si se recarga la página con la tarjeta
abierta no se hace nada, y la respuesta acaba en «La respuesta se cortó.» con «Reintentar».
Implicados: BASE-F98, BASE-F99, BASE-F101

### BASE-F98 Acciones peligrosas: escribir para confirmar, o no desde el chat
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Tarjeta de confirmación del asistente
Pasos:
  1. Una acción que su app marca como peligrosa no se confirma con un clic: la tarjeta dice, por ejemplo, «Borrar en
     Servicios. Revisa cada dato antes de seguir.», pone cada dato en su línea con su nombre en el idioma de la
     persona y pide «Para confirmar, escribe CONFIRMAR:». Con ratón, el cursor ya está en esa casilla; en una pantalla
     táctil la tarjeta empieza por lo que confirma y el teclado no sale hasta que se toca la casilla.
  2. Si su app lo declara, la tarjeta dice antes, bajo «Lo que va a pasar», lo que la acción va a hacer, tal como su
     app lo calcula para quien pregunta y con sus permisos. Lo que la app no le enseña a esa persona tampoco sale en la
     tarjeta.
  3. Si la acción nombra los registros uno a uno, dice cuántos («Afecta a 3 registros.») y pide escribir ese número
     en lugar de la palabra.
  4. Si no los nombra (todos, o los que cumplen un filtro), no se hace desde el chat: no sale tarjeta, la respuesta dice «No puedo
     saber cuántos registros cambiaría esto, así que no lo hago desde aquí. Ábrelo en su pantalla, donde puedes
     verlos.» y el asistente explica dónde se hace.
  5. «Ejecutar» solo se puede pulsar cuando lo escrito coincide (sin importar las mayúsculas ni los espacios de los
     extremos), y el negocio lo vuelve a comprobar antes de hacerlo.
  6. Restablecer el negocio y exportar una copia nunca se hacen desde el chat: se hacen en Ajustes › Datos y copias.
     Tampoco lo que crea, cambia, enseña o borra un secreto: poner o quitar un PIN o una placa, crear, renovar o revocar
     una API key, subir o quitar el certificado, las claves de los pagos y de otros servicios, y conectar o desconectar
     una cuenta de correo o el número de WhatsApp. Pedido al asistente, tampoco por el propietario, dice en una frase que
     se hace en su pantalla y da el enlace («Empleados › API keys», «Mi perfil»). La contraseña con la que se entra es la
     de la cuenta de erplora.com, y en Mi perfil solo está el PIN: si se le pide cambiarla, lo dice y pone debajo «Ir a
     Mi cuenta», que abre esa cuenta en otra pestaña; a quien no la recuerda le dice que
     ponga una nueva desde la pantalla de entrada de erplora.com. En una caja abierta con PIN lo dice sin el botón. Lo mismo hace el asistente que trabaja
     desde el navegador (BASE-F144).
Entra: el riesgo que la app declara en cada acción y sus datos; si la declara, su vista previa, leída con el permiso
de la acción, como lo demás de la tarjeta (BASE-F97): quien puede enviar una factura por correo sin poder ver las
facturas ve a qué dirección va.
Sale: si se acepta, como BASE-F97.
Si falla: lo escrito que no coincide no deja ejecutar; cancelar no hace nada y el asistente lo cuenta como cancelado.
Si la vista previa no se puede leer (el registro ya no está, o quien espera la aprobación de un responsable no puede
verlo), no sale la tarjeta ni se
hace nada: nada se confirma a ciegas, y el asistente cuenta por qué. Si el registro no está, no queda recibo, porque a
la persona no se le preguntó nada (BASE-F97); si no puede verlo, el recibo dice «No se hizo, sin permiso: …». Si deja
de poderse leer después de pulsar «Ejecutar», el recibo dice «No se hizo, falló: …».
Implicados: BASE-F35, BASE-F37, BASE-F97

### BASE-F99 Comprobar lo que dice el asistente contra lo que de verdad hizo
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Al acabar cada respuesta, el panel la compara con lo que de verdad se hizo en ese turno: no se fía de lo que la
     respuesta dice de sí misma.
  2. Si dice que cambió algo («he creado…», «se ha guardado…», «has been updated…») y en el turno no se hizo ninguna
     acción (o se canceló, falló o no tenía permiso), sale, fuera de la burbuja, «En esta respuesta no se ha completado
     ninguna acción. Si más arriba hay un recibo «Hecho», eso sí se hizo.». Sale también si cuenta algo que hizo en una
     respuesta anterior: ese recibo dice qué se hizo. Describir cómo está un dato no lo saca:
     «el nombre, que ya está registrado como…» o «un ticket cuyo cliente se ha borrado» hablan del dato, no de un
     cambio hecho en el turno. Tampoco lo saca contar cómo encontró lo que solo ha consultado en el turno («el cliente
     ya está registrado», tras leer los clientes), ni contar cómo está algo en una respuesta que dice que no ha cambiado
     nada cuando no se intentó ningún cambio; lo que el asistente dice que hizo él («he creado…») lo saca igual.
  3. Si escribe un identificador que ninguna consulta del turno devolvió y que la persona no escribió: «Esta
     respuesta muestra un identificador que el asistente no ha leído de verdad. No te fíes de él.». Con una dirección
     web, lo mismo: el asistente solo da las que ha consultado en el turno (una búsqueda en la web, un tipo de cambio o
     lo que devolvió una herramienta), y si escribe otra que la persona no escribió: «Esta respuesta muestra una
     dirección web que el asistente no ha consultado de verdad. No te fíes de ella.». La misma página escrita de otra
     forma (con o sin «https://», «www.» o la barra del final) cuenta como consultada.
  4. Si señala una pantalla que este negocio no tiene: «Esta respuesta señala una pantalla que no existe aquí.», y
     sin «Ir a …» (BASE-F96).
  5. Los avisos llevan su icono de alerta, no los escribe el asistente y se quedan con el mensaje, también al
     recargar. Una respuesta limpia no lleva ninguno.
  6. Los recibos de BASE-F97 dicen qué se hizo de verdad, acción por acción.
Entra: lo que se hizo en el turno, con su resultado, lo que devolvieron sus consultas y las direcciones web que
consultaron las herramientas de erplora.com.
Sale: los avisos y los recibos, guardados con la conversación.
Si falla: «Hecho» quiere decir que la acción de su app acabó sin error. En un cambio, el asistente sabe qué datos
cambiaron y cuáles ya estaban así, y lo dice (BASE-F97); en otra acción que responde bien sin haber cambiado nada, es esa
acción la que tiene que decirlo. Si el turno acaba en error, la burbuja lleva su fallo (BASE-F106), los
avisos de lo que llegó a decir y los recibos de lo que sí se hizo.
Implicados: BASE-F96, BASE-F97, BASE-F106

### BASE-F100 Lo que el asistente puede hacer según quién pregunta: permisos y PIN de un responsable
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. El asistente trabaja con la sesión de quien está delante: ve y hace lo que esa persona vería y haría con sus
     botones, en las apps encendidas del negocio, y nada más. Una acción para la que no tiene permiso no se le ofrece
     al asistente, que así se lo dice; la que su app deja aprobar a un responsable sí, igual que su botón en la
     pantalla, salvo que el rol propio de la persona le diga «No» (BASE-F84): esa no se le ofrece ni se le encuentra, y
     ningún PIN la deja pasar. El asistente sabe con qué rol habla (propietario, administrador, encargado o empleado,
     dicho en el idioma de la conversación, o el propio que el negocio le dio, por su nombre, BASE-F130) y que sus
     herramientas son las de ese rol: si le piden algo que ninguna hace, no busca otro camino ni cuenta el estado de otra
     cosa, sino que dice en una frase que no lo tiene disponible aquí, porque su rol no puede o porque esa app no está
     encendida, y quién puede (al empleado, un encargado o el propietario; al encargado, el propietario o un
     administrador; y a cualquiera, el propietario o un administrador si es de quien administra el negocio, como
     encender una app) o en qué pantalla se hace. A cada rol lo llama como las pantallas, en el idioma de la
     conversación: «encargado», nunca «gestor» ni «gerente». Lo que pide existe aunque su rol no lo tenga: si pide una acción de una
     app encendida que su rol no le deja hacer («Anula mi venta del café solo» a quien su rol dice «No» a anular), el
     asistente sabe cuál es y no hace otra en su lugar (una devolución por una anulación): dice que su rol no le deja y
     quién puede, como la pantalla al pulsar el botón, y otra cosa solo la ofrece preguntando.
  2. Esa acción sale con su tarjeta, como cualquier otra, y el asistente avisa antes de que la tarjeta pedirá la
     aprobación de un responsable. Al pulsar «Ejecutar» se abre «Hace falta una aprobación», la misma de la pantalla:
     un responsable toca su cara y teclea su PIN, o pasa su placa, y la acción se hace una vez, con quien la pidió
     como autor. Queda anotada en **Empleados › Aprobaciones**.
  3. Si nadie la aprueba («Cancelar»), no se hace: el recibo dice «No se hizo, cancelado: …» y el asistente lo sabe.
  4. Si aun así intenta una acción sin permiso que nadie puede aprobar, no se hace: el recibo dice «No se hizo, sin
     permiso: …» y el asistente explica que no puede.
  5. Lo que el asistente cuenta (listas, cifras) es lo que esa persona puede leer. Si su rol solo le deja ver lo suyo
     (sus citas, su comisión, sus tareas, sus fichajes, sus propinas, sus ventas), el asistente lo sabe: preguntado por
     lo de otra persona, dice que solo puede ver lo suyo («Solo puedo ver tus citas; las de Ana no»), nunca que la otra
     persona no tiene nada. Lo que suma con ello es solo suyo: preguntado por las cifras del negocio (lo facturado, lo
     vendido, lo que ha entrado), dice que su rol no le deja ver las cifras del negocio, nunca da las suyas como las del
     negocio (INVOICE-F46).
Entra: la sesión de quien pregunta, que firma cada acción; para lo que aprueba un responsable, su PIN o su placa.
Sale: la acción hecha con esa persona como autora. La aprobación vale para esa acción de esa conversación, una sola
vez y durante dos minutos, y se gasta junto con la acción (BASE-F84). La que un responsable podría aprobar y la persona
puede hacer por su rol queda también anotada, a su nombre (BASE-F85).
Si falla: si el permiso se pierde entre ofrecer la acción y hacerla, su app la rechaza y el recibo lo dice. Una
aprobación ya usada o caducada no deja pasar la acción: el recibo dice «No se hizo, falló: …» y el asistente lo
cuenta.
Implicados: BASE-F13, BASE-F84, BASE-F85, BASE-F97, BASE-F130

### BASE-F101 Pedirle varias cosas seguidas
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. La persona pide una cadena («crea la categoría Bebidas y el producto Caña a 2,50 €»).
  2. El asistente la resuelve por rondas: lee lo que necesita sin preguntar (varias cosas en la misma ronda, si le
     hacen falta), pide una acción, se hace y sigue. Todo lo que dice va a la misma burbuja, y lo de cada ronda en su
     propio párrafo: nunca pegado a lo de la anterior. Lo que escribe junto a una consulta o a la tarjeta de un cambio
     es su nota de trabajo y sale de la burbuja (BASE-F93); se quedan lo que dice junto a la tarjeta de una acción
     peligrosa, el aviso de que una tarjeta pedirá la aprobación de un responsable (BASE-F100) y lo que contesta al
     final.
  3. Cada acción que cambia algo pide su propia tarjeta (BASE-F97), una detrás de otra, también las que pide en la
     misma ronda: aceptar o cancelar la primera no responde por las siguientes. Si detrás esperan más, la tarjeta lleva
     «Cancelar todo», que cancela esta y las que faltan.
  4. Si cancela una, el asistente lo sabe y decide cómo seguir. Lo ya hecho se queda hecho.
  5. Una petición admite como mucho veinte rondas, cada una con todo lo que el asistente pide de una vez: es un freno
     contra los bucles, no un cupo, y una lectura y un cambio por cada día de la semana caben de sobra aunque los pida
     de uno en uno. En la vigésima el asistente ya no puede hacer
     nada más y contesta con lo que ha hecho y lo que falta, para pedirlo en otro mensaje; si aun así pide una acción,
     no se hace ni sale su tarjeta, y se le dice que conteste. Si sigue intentándolo, «He parado: esto necesitaba
     demasiados pasos. Pídelo por partes.».
Entra: la petición; el resultado de cada acción, que vuelve al asistente.
Sale: tantas acciones como tarjetas aceptadas, cada una en su app y con su recibo.
Si falla: si una acción falla a mitad, el asistente lo recibe y lo cuenta; las anteriores no se deshacen. Con la red
cortada a mitad, BASE-F106.
Implicados: BASE-F97, BASE-F106

### BASE-F102 La conversación: qué se guarda, dónde y cuándo se borra
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. La conversación vive solo en esa pestaña del navegador: el negocio no la guarda. Recargar la página la recupera;
     cerrar la pestaña la pierde. Cerrar el panel no la borra.
  2. Una respuesta que se estaba escribiendo al recargar se queda con lo que había llegado y «La respuesta se
     cortó.», con «Reintentar».
  3. «Nueva conversación», arriba del panel, la vacía y empieza de cero.
  4. Al cerrar sesión (también cuando la caja se cierra sola por inactividad) se borra, y se corta la respuesta que
     estuviera llegando. Al cambiar de usuario, con PIN o con placa, la de quien se fue se borra con lo que hubiera
     escrito sin enviar y sus adjuntos. En los dos casos, quien entra después encuentra el panel cerrado y vacío.
  5. Se guarda lo que escribió la persona (de sus adjuntos, solo el nombre), lo que respondió el asistente, sus avisos
     y sus recibos.
Entra: los mensajes del panel; los cierres de sesión y los cambios de usuario.
Sale: nada fuera del navegador; con cada pregunta, la conversación entera viaja para responderla.
Si falla: si el navegador no deja guardar (modo privado, almacenamiento lleno), la conversación sigue mientras la
pestaña está abierta, pero no sobrevive a una recarga. Una guardada que no se puede leer, o de otra persona, empieza
vacía. Una conversación demasiado larga dice «Esta conversación es demasiado larga: empieza una nueva.» con «Nueva
conversación».
Implicados: BASE-F59, BASE-F60, BASE-F61

### BASE-F103 El asistente en la puesta en marcha
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. En el Inicio, mientras falta algo, «Termina de configurar tu negocio» lleva «Pedírselo al asistente», sus
     destellos. Abre el
     panel con «Revisa la configuración de tu negocio. Elige una opción o escribe tu duda.».
  2. Abierto desde la barra, la conversación vacía ofrece los mismos atajos: «¿Qué falta por configurar?» y, por cada
     paso pendiente que esta persona puede hacer (hasta cuatro, en el orden de la lista), «¿Cómo configuro «Tu
     equipo»?», con el nombre del paso tal como sale en la lista. Los pasos que solo puede hacer un administrador y los
     «Todavía no disponible» no salen como atajo.
  3. Pulsar un atajo lo pregunta en el acto.
  4. Desde la puesta en marcha (el botón o un atajo), antes de cada pregunta el asistente vuelve a leer la lista: lo
     pendiente, lo que impide facturar, lo hecho y lo que le toca a un administrador. Un negocio que se configura a
     mitad de la charla deja de describirse como sin configurar.
  5. Lo que pida hacer (encender una app, cargar una plantilla) pasa por su tarjeta (BASE-F97).
Entra: la lista de lo que falta, con lo que esa persona puede ver (BASE-F01).
Sale: la lista, para el asistente; la conversación normal.
Si falla: si la lista no se puede leer, el asistente lo sabe y no dice que el negocio está configurado, y los atajos
se quedan en «¿Qué falta por configurar?». Cada paso sigue teniendo su «Configurar» en la lista: con el asistente
caído nadie se queda sin salida.
Implicados: BASE-F01, BASE-F12, BASE-F97

### BASE-F104 Ver el plan del asistente, el límite de uso y ampliarlo
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Al abrir el panel se leen los mensajes del asistente que le quedan al negocio este mes. Si no se pueden leer, no
     se enseña nada: nunca un número inventado.
  2. Desde el 80 %, el pie dice, por ejemplo, «Te quedan 30 de 300 mensajes este mes.» con «Se renuevan el 1 de
     noviembre.». Por debajo del 80 %, nada.
  3. La cuenta se mueve al terminar cada respuesta, sin recargar.
  4. Agotados, la respuesta es «Has usado todos los mensajes del asistente de este mes (300 de 300).» con «Se
     renuevan el 1 de noviembre.», y no un fallo de conexión. El pie dice lo mismo, sin repetir «Mejorar plan»:
     «Has usado los 300 mensajes de este mes.» con «Se renuevan el 1 de noviembre.»; también al abrir el panel con
     el mes ya gastado.
  5. El propietario ve, en el navegador, «Mejorar plan», que abre en otra pestaña la página del plan en
     erplora.com, ya dentro con su cuenta (BASE-F11); en la app instalada desde la tienda no sale, ni tampoco en un
     dispositivo en el que entró con su PIN, y entonces ve solo las cifras y el día en que se renuevan: al propietario
     nunca se le dice que se lo pida al propietario. Quien no es el propietario ve «Pídele al propietario del negocio
     que mejore el plan.», también en la app. No hay paquetes de mensajes: se amplía mejorando de plan. En el negocio de ERPlora, que no tiene plan, nadie ve «Mejorar plan» ni a quién pedírselo:
     la respuesta dice «Este es el negocio de ERPlora: no tiene plan.».
  6. Con un plan sin asistente, el pie dice «Tu plan no incluye el asistente.», con «Mejorar plan» para el
     propietario; el panel se abre igual.
  7. Al preguntarle al asistente cuántos mensajes le quedan o cuántos lleva este mes («¿cuántos mensajes me quedan
     este mes?»), contesta con las mismas cifras que «Uso y plan» (BASE-F40) y con el día en que se renuevan. Solo
     las lee al preguntarlo; si no se pueden leer, lo dice, sin inventar un número.
Entra: los mensajes usados, el límite y el día en que se renuevan, de erplora.com.
Sale: la página del plan de erplora.com, en otra pestaña. El negocio no lleva su propia cuenta de mensajes.
Si falla: si no se puede leer el plan, no se enseña nada y se puede preguntar igual: lo que diga erplora.com al
responder es lo que vale. Si el pase de «Mejorar plan» no llega, se abre la dirección de siempre, que pide entrar (BASE-F11).
Implicados: BASE-F11, BASE-F40, BASE-F106

### BASE-F105 Informar de una respuesta mala
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Bajo cada respuesta terminada sale «Denunciar un problema»; no en la que aún se escribe ni bajo un fallo sin
     respuesta, que no es del asistente.
  2. Se abre «Denunciar esta respuesta»: «Si esta respuesta del asistente te parece incorrecta o dañina, envíanosla y
     la revisaremos.», con «¿Qué le pasa?» («Es incorrecta», ya marcada; «Es dañina u ofensiva», «No hace lo que
     pedí» u «Otra cosa») y «Comentario (opcional)».
  3. «Denunciar» la envía con la pregunta que la provocó y con si su turno trajo páginas de la web: el Hub lo dice al
     cerrar cada ronda del turno (también la que se para en la tarjeta de un cambio o tras demasiados pasos, que no
     trae ninguna), y el chat lo guarda con la respuesta; basta con que una ronda las trajera. «Cancelar» no manda nada;
     con un motivo elegido o un comentario escrito, cerrarla sin denunciar («Cancelar», la «×», Escape, tocar fuera o
     el Atrás del sistema) pregunta antes «¿Descartar los cambios?».
  4. Sale «Gracias, hemos recibido tu denuncia.» y se cierra.
Entra: la respuesta, la pregunta, el motivo, el comentario y si su turno trajo páginas de la web (si el chat no lo
sabe, una respuesta de antes de la marca o una ronda que se paró escribiendo, no lo dice).
Sale: la denuncia, para que el equipo de erplora.com la revise. Cualquier persona puede denunciar. Con la búsqueda
en la web encendida, si la respuesta trajo páginas de la web o el chat no sabe de dónde vino, al equipo le llega todo
menos la respuesta: los términos del buscador no dejan guardar sus resultados.
Si falla: «No se pudo enviar la denuncia. Inténtalo de nuevo.», y la ventana sigue abierta con lo elegido y lo
escrito.
Implicados: ASSISTANT-F23

### BASE-F106 El asistente sin conexión, con el servicio caído o sin plan
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Pasos:
  1. Sin Internet en el dispositivo, el pie dice «Sin conexión: puedes escribir y enviar cuando vuelva.» y «Enviar»
     se apaga hasta que vuelve.
  2. Si la pregunta no llega a erplora.com, la burbuja dice «No se pudo contactar con el asistente. Comprueba la
     conexión y vuelve a intentarlo.» con «Reintentar».
  3. Si erplora.com o su servicio fallan, «El asistente no está disponible ahora mismo. Vuelve a intentarlo en unos
     minutos.» con «Reintentar». Si la respuesta se corta a mitad, lo escrito se queda, con «La respuesta se cortó.»
     y «Reintentar».
  4. Con demasiadas preguntas seguidas, «Demasiadas preguntas seguidas: espera 60 segundos y vuelve a intentarlo.».
     Si erplora.com no atiende al asistente de este negocio (no lo conoce o el negocio no funciona ahora), «El
     asistente no está disponible para este negocio: contacta con el soporte de ERPlora.», sin «Reintentar»: volver a
     preguntar no lo cambia.
  5. Si la sesión termina a mitad de la charla, «Tu sesión ha terminado. Vuelve a entrar para seguir hablando.» con
     «Volver a entrar».
  6. Quedarse sin mensajes o tener un plan sin asistente no es una avería: BASE-F104.
  7. «Reintentar» vuelve a hacer la misma pregunta: nunca se pierde. Ni «Reintentar» ni la pregunta siguiente
     arrastran lo que una respuesta cortada dejó a medias (las herramientas que el asistente pidió sin llegar a tener
     su resultado); lo que sí llegó a hacer se queda, para que no lo repita.
Entra: lo que pasó con la pregunta.
Sale: el fallo, en la burbuja y guardado con la conversación (BASE-F102); al asistente no le llega como si lo hubiera
dicho él.
Si falla: un fallo sin nada escrito no deja una burbuja vacía: solo la frase con su salida.
Implicados: BASE-F93, BASE-F102, BASE-F104

### BASE-F144 Abrir el asistente que trabaja desde el navegador
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Asistente
Operaciones: `base.operation.find`
Pasos:
  1. En un negocio en el que ERPlora lo ha activado, pulsa el robot «Asistente (API)» de la barra de arriba, al lado de
     los destellos. En una pantalla estrecha, los dos van en «⋮». Se abre el mismo panel; si había una conversación
     con el otro asistente, empieza una nueva. Donde ERPlora ha dejado solo este asistente, la barra tiene un único
     botón, los destellos «Asistente», y todo lo que abre el asistente (la ayuda «?», la puesta en marcha, el redactor
     de un correo, las hojas de factura y presupuesto y el cuaderno de un informe) abre este; una conversación del otro
     que siguiera abierta no continúa: empieza una nueva.
  2. Pide lo que necesita con sus palabras. El asistente mira qué se puede hacer en cada app activa, consulta los
     datos y la ayuda de la app y contesta, igual que si la persona abriera ella las pantallas. Sabe el nombre de cada
     app activa y para qué sirve, también de las que su rol no le deja ver, así que entiende de qué app le habla la
     persona: «el agente» es la app Agente, no el propio asistente, y a un empleado le dice que su rol no le deja
     asignarlo y quién puede. Si le pide encender una app apagada, diga o no «app» («actívame la reserva online»,
     «vuelve a poner Reservas en el menú»), saca la tarjeta de BASE-F24 a quien administra el negocio, y a quien no
     puede encenderla le dice quién puede. Si lo que pide es de una app que el negocio tiene apagada, se lo dice y le indica que se
     enciende en Apps › «Añadir apps», sin hacerlo con otra app. Una pantalla la nombra como la ve la persona, con su
     «Ir a …» debajo, y nunca escribe su dirección interna. La hora a la que pasó algo la dice en la hora del
     negocio, como las pantallas; un importe, en su moneda («25,00 €»); una fecha o una serie que se repite, con su día
     de la semana, y cada opción de una lista, por el nombre que le da su pantalla («Contacto», «En el local»,
     «Esperando»), nunca por su código. Antes de proponer un
     cambio hace una pregunta corta, y no propone nada, si la persona cuenta algo sin pedir nada («se han roto 3
     botellas»), si lo que nombra encaja con más de un registro o con ninguno seguro, si falta un dato obligatorio que
     ninguna consulta da o si puede ser una vez o siempre («cerramos el viernes»). Lo que se sabe consultando lo
     consulta, y lo opcional o lo que tiene un valor por defecto no lo pregunta. Lo que dice un fichero que adjunta
     (las líneas de un albarán, una factura) cuenta como dicho por ella.
  3. Antes de cada cambio sale la tarjeta «¿Ejecutar esta acción?»: una frase que dice lo que se va a hacer y, debajo,
     cada dato que se va a mandar en su línea, como lo dice la pantalla que lo guarda: con su etiqueta en el idioma de
     la persona, los importes con su moneda («Precio: 5,90 €»), las fechas y las horas en su idioma, cada opción por su
     nombre («Origen: Teléfono», «Día de la semana: Lunes») y lo que se toca (el producto, la categoría, la reserva) por
     el suyo, para comprobar que coinciden. Lo nombra como en la pantalla que guarda el cambio, también cuando lo que se
     toca es de otra pantalla o va dentro de una lista (el plato de un menú, la ausencia de un empleado, el medio de un
     cobro), y lo dice una vez: si va por su identificador y por su nombre, sale solo el registro que se toca. Lo que va
     dentro de una lista o de otro dato lleva también su etiqueta en su idioma («Línea: Caña de cerveza», «Trabaja: No»),
     y lo que el Hub pone por su cuenta y la persona no lee (la versión de la cuenta que leyó la pantalla, la clave de un
     paso dentro de su automatización, lo que manda Microsoft al volver de iniciar sesión) no sale. Una automatización
     sale con las frases de su lista y de su editor (FLOW-F17): cuándo arranca («Arranca con: Cuando un artículo cruza su
     stock mínimo») y cada paso («Pasos: Crear una tarea»). Cuando la app de la acción tiene algo que
     la persona ha de ver antes de decir que sí, la tarjeta lo enseña entre esos datos, calculado por el Hub y no por el
     asistente: la frase que se le lee a un cliente al apuntar su consentimiento («Léelo en voz alta», CUSTOMER-F14), las
     apps que se apagan o se encienden con otra («Otras apps», BASE-F23 y BASE-F24) o, al cobrar en efectivo, el «Total» y
     el «Cambio» (SALE-F01). Un campo propio nuevo dice de qué fichas es por su nombre
     («En: Clientes»), y el valor de un campo de sí o no, como la ficha («Valor: Sí»). Un
     registro cuyo nombre la persona no puede leer sale con su identificador,
     y una contraseña, tapada. La frase va en el idioma de la persona, y un texto suyo que se guarda (un motivo, una nota)
     va con sus palabras. Con «Ejecutar» se hace; con «Cancelar» no se hace nada, y el asistente lo sabe. Si lo
     tiene que aprobar un responsable, se le pide aquí mismo (BASE-F100). Un mensaje que manda el asistente (una respuesta del
     Chat, un WhatsApp) sale una sola vez aunque repita el cambio tras un fallo de la red: como en las pantallas, el Hub
     pone la clave que evita el envío doble, y la tarjeta no la enseña. Una acción que su app marca como peligrosa
     (borrar un producto o la ficha de un cliente) no se confirma con un clic: como en BASE-F98, pide escribir
     CONFIRMAR o, si nombra los registros uno a uno, cuántos son. Si no se puede saber si lo es, se pide igual. Si su
     app lo declara, antes dice, bajo «Lo que va a pasar», lo que va a hacer, como en BASE-F98: el Hub lo calcula para
     esa persona con los datos que se van a mandar, sin hacer nada todavía; en una factura, el «Siguiente número» de su
     serie, la «Fecha de emisión», la «Base imponible», el «Impuesto» y el «Total». Es una previsión: el número no
     queda reservado, y la factura lleva el que le toca al emitirla. Si no se puede calcular (el registro ya no está, la
     persona no puede verlo o la acción se rechazaría), no sale la tarjeta ni se hace nada, y el asistente cuenta por
     qué.
  4. Si adjunta un fichero y pide guardarlo donde una pantalla lo admite (en Archivos, la factura de un cargo de
     Gastos), el cambio lo lleva entero, y la tarjeta dice su nombre y su tamaño.
  5. Para lo que la persona quiere ver antes, o es un texto que va a enviar ella (una respuesta del Chat, un correo),
     el asistente va a la pantalla, rellena sus campos sin abrir el teclado de una tableta y lo deja ahí, sin el cursor
     en ninguno ni nada abierto encima, para que el teclado no tape lo rellenado. Pulsa lo que solo abre (una fila, una
     pestaña, «Añadir» o un botón que abre una ventana, como «Asignar cliente») y elige en la ventana que abrió desde un
     formulario, como la clienta de una cita; nunca pulsa «Guardar», «Enviar», «Cobrar» ni «Borrar», que son de la
     persona. Si un campo no queda puesto, lo dice. Si después la persona le pide que mande él el texto que dejó en un
     cuadro, lo manda con su tarjeta y el cuadro queda vacío, como al pulsar «Enviar».
     Lo que hizo en la pantalla cuenta como hecho: debajo de esa respuesta no sale «En esta respuesta no se ha completado
     ninguna acción…» (BASE-F99).
  6. Lo que la persona no puede hacer con sus botones, el asistente tampoco. Sabe con qué rol habla y qué acciones de
     las apps encendidas no le deja hacer ese rol, con quién puede (BASE-F100): si le pide una, no sale la tarjeta ni se
     hace nada, y le dice en una frase que su rol no le deja y quién puede, como la pantalla al pulsar el botón. La que un
     responsable puede aprobar sí sale con su tarjeta, que pide la aprobación. Lo que el Hub rechaza por otro motivo, el
     asistente lo intenta y le dice por qué no se hizo. Lo que nunca se hace desde el chat (BASE-F98) tampoco lo hace
     este: da el enlace a su pantalla.
     Si su rol solo le deja ver lo suyo en una app (sus ventas, sus citas), el asistente lo sabe: de lo de otra persona
     dice que solo puede ver lo suyo, nunca que la otra no tiene nada, y por las cifras del negocio, que su rol no le deja
     verlas, nunca da las suyas como las del negocio.
     Vaciar el negocio y descargar una copia de sus datos no los hace nunca él, tampoco para el propietario: son de la
     persona, en Ajustes › Datos y copias.
  7. Si pide un fichero («Sácame la carta entera en un CSV», el PDF de una factura, una lista en Excel), bajo la
     respuesta sale «Descargar» con el nombre del fichero: el mismo que da el botón de su pantalla, que baja como
     cualquier descarga (BASE-F112). El asistente dice que lo tiene ahí, sin pegar su contenido en el chat.
  8. Volver a pulsar el botón cierra el panel. Con los dos asistentes, el dispositivo recuerda cuál usó la última vez.
Entra: la sesión, el mensaje y los ficheros que adjunte.
Sale: lo que se haya aceptado, hecho como si lo hiciera la persona. Cada mensaje cuenta para el límite del mes
(BASE-F104).
Si falla: igual que con el otro asistente (BASE-F106). Lo que ya se sabe que el Hub va a rechazar (un dato que no vale,
un registro que no existe, lo que comprueba la app de esa acción) no llega a la tarjeta: el asistente dice por qué, o
corrige el dato y sigue; tampoco sale la tarjeta si el Hub no contesta a esa comprobación, porque no se sabría qué tiene
que decir; y si la app tiene otra acción que hace lo mismo con la aprobación de un responsable (eliminar
una cuenta con algo pedido, SALE-F18), propone esa y avisa de que hará falta. Si un cambio se rechaza después, el recibo
dice por qué y no se guarda nada; si el asistente lo vuelve a proponer, cambia solo lo que dice el rechazo y conserva los demás datos, también los
que tomó de un fichero adjunto. Un fichero adjuntado antes de recargar la página ya no está: no sale la tarjeta y el
asistente pide adjuntarlo otra vez.
Implicados: BASE-F92, BASE-F93, BASE-F97, BASE-F98, BASE-F99, BASE-F100, BASE-F104, BASE-F106, BASE-F112

### BASE-F107 Pasar la QA maestra del Hub
Estado: hecho
Actor: el equipo de QA de ERPlora
Pantalla: todas las de la plataforma del hub
Operaciones: ninguna
Pasos:
  1. El equipo crea en erplora.com, con una cuenta nueva, un negocio de su tipo (un restaurante): el hub lo recibe
     con su sector y en «Datos y copias» le ofrece primero la plantilla de ese sector, que deja el negocio con su
     carta y sus mesas.
  2. Recorre la plataforma como su dueño, en el móvil, la tableta y el ordenador, en español y en inglés: el Inicio
     con «Resumen» y «Actividad», «Mis apps» y la campana; «Añadir apps» y las pestañas de Apps («De pago» no sale
     mientras ninguna app se contrate aparte); las pestañas de Ajustes y las secciones de «Datos y copias»; Empleados, la ficha de una persona, los roles, las llaves y las
     aprobaciones; las cuatro pestañas de Sistema; Archivos; «Mi perfil»; una dirección que no existe; y el
     asistente, que se abre y contesta.
  3. En cada pantalla comprueba que carga sin error, que nada se sale por un lado y que no queda ningún texto en el
     otro idioma ni sin traducir.
  4. El día de un restaurante o de una peluquería (abrir la caja, sentar o dar cita, pedir, cocinar, cobrar con el
     tique firmado para la AEAT, imprimir y cerrar la caja) lo prueban las apps que lo hacen, cada una con sus flujos.
Entra: un negocio nuevo creado en erplora.com y sus cuentas de prueba.
Sale: cada pantalla de la plataforma vista y comprobada en los dos idiomas y los tres tamaños.
Si falla: lo que falla en una pantalla es un fallo de la app que la tiene y se arregla allí; si erplora.com no tiene
todavía los tipos de negocio o el asistente de pruebas, la QA no empieza y dice cuál falta.
Implicados: HUBS-F01, BASE-F05, BASE-F14, BASE-F29, BASE-F38, BASE-F39, BASE-F48, BASE-F92

### BASE-F108 Reportar un problema a soporte
Estado: hecho
Actor: propietario, administrador, responsable, empleado (quien entró con su cuenta de erplora.com)
Pantalla: El menú de usuario
Pasos:
  1. En el menú de usuario, «Reportar un problema», para avisar de algo que falla: se analiza y se contesta por correo.
     Una duda o una conversación va en «Soporte». Solo sale si se entró con la cuenta: nunca en una sesión
     de PIN de una caja compartida, que no tiene una cuenta a la que responder.
  2. Se abre «Reportar un problema» en una ventana, sin salir del hub: «Cuéntanos qué ha fallado. Te responderemos
     por correo electrónico.», con «Asunto» y «¿Qué pasó?» («Describe los pasos y lo que esperabas que pasara») y,
     debajo, «Con tu informe van tu cuenta, tus negocios, la página de la que vienes y tu navegador.».
  3. «Enviar informe» espera a que los dos estén escritos; mientras se envía, la ventana no se cierra ni se envía
     dos veces.
  4. Sale «Informe enviado», con el correo al que soporte responderá, y «Cerrar».
  5. «Cancelar» o cerrar la ventana no manda nada, y lo escrito sigue ahí si se vuelve a abrir.
  6. También se le puede pedir al asistente: «avisa a soporte de que la app se queda colgada». Enseña el asunto y lo que
     pasó, y lo envía cuando la persona lo confirma.
Entra: el asunto y lo que pasó.
Sale: un correo al buzón de soporte de erplora.com con el asunto, el texto y, debajo, la cuenta, sus negocios, este
negocio, la pantalla en la que estaba y su navegador; soporte contesta al correo de la cuenta (ACCOUNTS-F38). El hub
no guarda nada.
Si falla: con demasiados envíos en una hora (los informes y los mensajes a soporte, del hub y de erplora.com juntos),
«Demasiados intentos. Vuelve a intentarlo en unos minutos.»; si erplora.com no responde o no puede enviarlo, un aviso con
la dirección de soporte para escribir directamente. En los dos casos lo escrito se queda y se puede volver a enviar.
Implicados: BASE-F135, ACCOUNTS-F38

### BASE-F135 Hablar con soporte por el chat
Estado: hecho
Actor: propietario, administrador, responsable, empleado (quien entró con su cuenta de erplora.com)
Pantalla: Soporte, La campana
Pasos:
  1. En el menú de usuario, «Soporte», para una duda o para hablar con una persona del equipo; de un fallo se avisa con
     «Reportar un problema». Quien entró con su cuenta tiene una conversación con el soporte de ERPlora, una sola: la
     misma en erplora.com y en todos sus negocios. En una sesión de PIN de una caja compartida no sale, porque
     no tiene una cuenta a la que responder.
  2. Escribe como en un chat y adjunta lo que haga falta con el clip («Adjuntar archivos»): hasta cinco archivos de
     cualquier tipo por mensaje, 20 MB entre todos, que ve antes de enviarlos y puede quitar. Un mensaje lleva texto
     (hasta 10.000 caracteres), archivos o las dos cosas. Con él van su cuenta, el negocio, la pantalla de la que venía y
     su navegador. Intro lo envía y Mayús+Intro salta de línea; en una pantalla táctil lo envía el avión («Enviar»).
     Con teclado y ratón el cursor se queda en el cuadro para escribir el siguiente; en una pantalla táctil el teclado
     se cierra y el cuadro queda abajo, con el mensaje a la vista.
  3. Ve toda la conversación, los mensajes de soporte con el nombre de quien contesta y cada mensaje con su hora,
     separados por días («Hoy», «Ayer» o la fecha) en el reloj del negocio, y lee hacia atrás con «Ver mensajes
     anteriores». Las fotos y los vídeos se ven ahí mismo; cualquier otro archivo se descarga. En la app de ERPlora, una
     foto o un archivo, al tocarlo, se guarda en la carpeta de descargas del dispositivo, y un aviso dice dónde.
  4. Cuando soporte contesta, sube sin recargar a su campana «1 respuesta nueva de soporte», con «Leer la respuesta», y
     el dispositivo avisa con «Soporte · » y el nombre de quien contesta y el principio de lo que dice. Solo se entera la
     persona a la que contestan, en los dispositivos en los que entró con su cuenta; la respuesta le llega también a su
     correo.
  5. «Leer la respuesta», o tocar el aviso del dispositivo, abre la conversación. Con ella abierta, la respuesta entra
     sola. Al verla queda leída, también en erplora.com, y el aviso desaparece de la campana; en una pestaña que no está a
     la vista espera a que se mire.
  6. También se le puede pedir al asistente: «pregúntale al equipo de ERPlora qué plan me conviene». Enseña el mensaje y lo
     envía cuando la persona lo confirma; los archivos se adjuntan en «Soporte».
Entra: el texto y los archivos de la persona; las respuestas que erplora.com avisa al negocio.
Sale: el mensaje en la conversación, que guarda erplora.com: el negocio no tiene copia de los mensajes ni de los
archivos, solo cuántas respuestas le quedan por leer a cada persona y el principio de la última, que se borra al
leerla. Eventos `base.support_message.received` y `base.support_message.read`.
Si falla: un mensaje sin texto ni archivos, «Escribe un mensaje o adjunta un archivo.»; un archivo que pasa de
cinco o de 20 MB entre todos no se adjunta, y se dice cuál; con demasiados envíos en una hora (los mensajes y los informes),
«Demasiados intentos. Vuelve a intentarlo en unos minutos.»; si erplora.com no responde, «No hemos podido enviar tu
mensaje.» o «No se ha podido cargar la conversación.», con la dirección de soporte para escribir directamente; lo
escrito y sus archivos se quedan para enviarlos otra vez. Un archivo que no llega en la app de ERPlora, «No se pudo
descargar «factura.pdf»» con el motivo. Una respuesta que no pudo avisarse al negocio en su momento se vuelve a avisar, y la misma respuesta
nunca cuenta dos veces.
Implicados: BASE-F10, BASE-F40, BASE-F108, BASE-F112, BASE-F113, SUPPORT-F02 (erplora.com), SUPPORT-F04 (erplora.com)

### BASE-F109 Borrar un negocio eliminado pasados sus 90 días
Estado: hecho
Actor: nadie: lo hace el Hub solo, sin que nadie pulse nada
Pantalla: Ninguna; la dirección del negocio sigue diciendo «Este hub ya no está disponible.»
Pasos:
  1. Un negocio eliminado en erplora.com (HUBS-F18, HUBS-F20) cumple 90 días. Hasta ese momento su base de datos se
     queda intacta y se puede recuperar.
  2. El Hub mira si guarda documentos: ventas, facturas, registros de VeriFactu, movimientos de caja o compras de un
     cliente, en cualquier estado y aunque la app esté apagada. Si guarda alguno y aún no
     se pueden archivar (no hay archivo fiscal, o un registro de VeriFactu espera la respuesta de la AEAT), se detiene:
     el negocio sigue eliminado, con su base de datos, y lo vuelve a mirar al día siguiente.
  3. Hace la copia final de sus datos, que se guarda 90 días en el almacén de copias; si ya tiene una de menos de un
     día (un intento anterior que no llegó a borrar), no hace otra. Mientras se hace, el negocio aún se puede
     recuperar y erplora.com sigue viendo sus copias.
  4. Al terminar vuelve a mirar si guarda documentos, también los que entraran durante la copia, y si guarda alguno
     los escribe en el archivo fiscal, donde se guardan 6 años sin que nadie los pueda borrar: cada tabla de esos
     documentos tal como está guardada, sin rehacer nada; el PDF de lo que dice cada factura, en su
     idioma o en el del negocio y con el QR de VeriFactu si tiene su registro, uno por factura; y al final una
     lista que cuenta las filas y los PDF y lleva la huella de cada fichero, que solo se escribe cuando todos se han
     vuelto a leer iguales. Un archivo hecho antes de la copia final no vale: se vuelve a hacer después de ella.
  5. Borra la base de datos de ese negocio, y solo esa. Desde aquí ya no vuelve.
  6. Borra sus ficheros del almacén, los de Archivos y los que guardan sus apps, y solo los suyos.
  7. Queda solo una marca, sin nombre ni datos, para que su dirección siga diciendo «Este hub ya no está disponible.»;
     sus personas y sus sesiones se van con ella.
Entra: el negocio eliminado y sus 90 días cumplidos. Nunca una demo, que se borra a su manera al caducar, el negocio
de la plataforma ni uno que se está moviendo de servidor.
Sale: la copia final y, con documentos, su archivo fiscal (en la fila, `fiscal_archived_at`); y la base de datos y los
ficheros borrados, con el evento `base.hub.purged`; desde ahí erplora.com ya no lista sus copias. Si sus documentos no
se pueden archivar, no se borra nada: la base de datos y los ficheros se guardan y la fila dice por qué,
`fiscal_archive_missing: <apps>` donde no hay archivo fiscal, `fiscal_archive_waiting: verifactu` mientras un registro
espera a la AEAT y `fiscal_archive_failed` si el archivo no se pudo escribir entero.
Si falla: una copia que falla no borra nada, y sin almacén de copias tampoco; una copia o un borrado que falla se
reintenta (1 min, 5 min, 15 min y luego cada hora) con el error anotado en la fila, sin hacer otra copia si ya la había
de menos de un día. Si el almacén no borra sus ficheros, el negocio sigue borrándose, sin marca, con
`files_purge_failed` en la fila, y se reintenta igual. Si una app no se puede leer, la base de datos se queda. Una fila
que no nombra la base de datos propia del negocio no borra nada (`invalid_database_name`). Un negocio recuperado
durante la copia sigue abierto con su base de datos; ya borrándose, erplora.com recibe `hub_purged`. Si el Hub se apaga
a media copia, el siguiente la retoma. Si se apaga a medio archivo fiscal, el siguiente intento de esa baja aprovecha
los PDF que ya subió y no los vuelve a hacer. Si el archivo fiscal no se puede escribir entero, o un fichero no se lee
igual que se escribió, no se da por hecho y no se borra nada: la fila dice `fiscal_archive_failed` con el motivo y se
reintenta al día siguiente en otra carpeta del archivo (lo ya subido se queda, porque nadie lo puede borrar, y sin su
lista final no cuenta), con una copia final nueva si la que había tiene más de un día.
Implicados: HUBS-F18, HUBS-F19, HUBS-F20, PUBLIC-F34 (el mismo borrado de ficheros, al retirar una demo), INVOICE-F18
(el A4 de cada factura que va al archivo)

### BASE-F110 Abrir la web del negocio por su dominio propio
Estado: hecho (la dirección y lo que sirve; conectar el dominio es HUBS-F17 de erplora.com, que lo enseña en el panel)
Actor: cualquiera, sin cuenta
Pantalla: La página pública del negocio (WEBSITE-F10), en su dominio
Operaciones: ninguna
Pasos:
  1. Alguien abre el dominio del negocio (por ejemplo, www.minegocio.es) en un móvil, una tableta o un ordenador.
  2. Se ve la página publicada del negocio, con sus fotos, en el idioma del navegador.
  3. **Entrar** lleva a la dirección del negocio en erplora.com: la app y la entrada siguen solo allí.
Entra: un dominio que erplora.com ha dicho que es de ese negocio.
Sale: la web pública del negocio y sus imágenes, sin cookies; nada más: ni la app, ni la API, ni el acceso. Con la sesión
del negocio abierta en ese navegador se ve lo mismo, porque la sesión no llega a otro dominio. La página le dice al
buscador que su dirección principal es el dominio, también cuando se abre por la dirección de erplora.com, que no
redirige (WEBSITE-F10).
Si falla: un dominio que nadie ha conectado no abre nada. Si el negocio lo quita, se da de baja o está suspendido, o no
tiene una página publicada, el dominio dice que no hay nada ahí. Un negocio que se está preparando o mudando pide volver
en un momento.
Implicados: HUBS-F17, WEBSITE-F10

### BASE-F111 Esperar a la base de datos cuando se corta un momento
Estado: hecho
Actor: cualquier persona del negocio en el Hub, en la web o en la app, y cualquier programa conectado por la API
Pantalla: cualquiera del Hub, Página «Volvemos enseguida»
Operaciones: ninguna
Pasos:
  1. La persona abre una pantalla o guarda algo mientras la base de datos se corta unos segundos: un reinicio, un
     mantenimiento de AWS o el cambio de versión.
  2. Lo que estaba leyendo espera y se vuelve a pedir solo, hasta 20 segundos en total. Si la base vuelve antes, la
     pantalla llega como siempre: la persona solo nota que ha tardado.
  3. Lo que estaba guardando espera igual cuando consta que no se aplicó nada: no llegó a empezar (abrir la base del
     negocio o comprobar quién es la persona), o es un cambio que solo toca la base de datos y todavía no se había
     confirmado. Esto vale para Demo y para los comandos locales de las demás apps. Se guarda una sola vez y en su
     negocio, y el aviso a las demás pantallas sale después de confirmarse.
  4. Mientras espera no ocupa ninguna de las transacciones a la vez que da el plan del negocio: las demás personas del
     negocio siguen trabajando.
  5. Si se acaba el tiempo, quien abre la dirección del negocio en el navegador ve «Volvemos enseguida» con «ERPlora
     vuelve en un momento: inténtalo de nuevo en unos segundos.», en una página que se recarga sola. Dentro de la app,
     lo que no se pudo cargar o guardar lo dice en su sitio, como cualquier otro error.
Entra: nada: la persona no hace nada distinto.
Sale: la misma respuesta de siempre, con unos segundos de retraso; o, pasado el tiempo, una respuesta 503 con
`Retry-After` y nunca un error del servidor. Un programa recibe el código `database_unavailable`, o
`base.hub_unavailable` si lo que no responde es la base del negocio al abrirla.
Si falla: lo que pudo aplicarse no se repite nunca a ciegas, y cada resultado dice el suyo. Un comando excluido porque
numera, cobra, genera un QR, envía a la AEAT, manda un correo o un WhatsApp, llama a un tercero o escribe fuera de su
transacción (en caché, sesiones, control o el almacén de ficheros), cortado a medias o mientras se confirmaba: la
persona lee «Se ha perdido la conexión mientras se guardaba. Comprueba si se ha guardado antes de volver a intentarlo.»
y un programa, el código `database_outcome_unknown`. Si el guardado ya se había confirmado y el corte se llevó solo la
respuesta, lee «Se ha guardado, pero la conexión se ha perdido antes de llegar la respuesta. Recarga la página en unos
segundos para verlo.» (`database_answer_lost`). Lo que no es un corte (una consulta que tarda demasiado, un fallo del
programa) sigue siendo el error de siempre. Las llamadas de erplora.com a `/internal` y `/readyz` reciben su 503 al
momento, sin esperar: erplora.com reintenta por su cuenta, y `/readyz` tiene que decir que la base no está antes de que
sus sondas se cansen.
Implicados: ACCOUNTS-F50 (su gemelo de erplora.com), todas las apps con cambios locales que se repiten, las demás páginas
de espera del Hub (un negocio que se prepara o se muda de servidor: el mismo aspecto); hub#831, hub#1051 y hub#1052

### BASE-F112 Guardar un archivo descargado dentro de la app
Estado: hecho
Actor: cualquier persona del negocio que descarga un archivo en el Hub
Pantalla: las que descargan un archivo que la pantalla ya tiene: VeriFactu › Configuración (el modelo del
otorgamiento), Ajustes · Datos y copias (Exportar), Archivos, Empleados · Aprobaciones, la documentación de la API,
Fichajes, Inventario (Productos y Categorías), Clientes, «Compartir y QR» de la web, Soporte (una foto o un archivo de la
conversación) y el asistente (la exportación que se le pide)
Pasos:
  1. La persona pulsa descargar: el modelo del otorgamiento, una exportación, un archivo, un CSV, el fichero OpenAPI o
     el QR.
  2. En un navegador, el archivo baja con su nombre a las descargas del navegador, que ya lo dicen.
  3. Dentro de la app de ERPlora (ordenador o Android 10 o posterior), el Hub le da el archivo a la app, que lo guarda
     en la carpeta Descargas, y sale «Guardado en» con la ruta del archivo (en Android, «Guardado en
     Download/carta.pdf»): dentro de la app no hay barra de descargas ni otro aviso.
  4. En el asistente, al pedirle una exportación («Sácame la carta entera en un CSV»), bajo su respuesta sale
     «Descargar» con el nombre del archivo: el mismo archivo que da el botón de exportar de esa pantalla, que baja como
     en los dos pasos anteriores. El asistente dice que lo tiene ahí, sin pegar su contenido en el chat.
Entra: el archivo que la pantalla ya tiene, con su nombre.
Sale: el archivo en Descargas y, dentro de la app, el aviso con su ruta. En el Hub no se guarda nada.
Si falla: dentro de la app el botón nunca se queda sin respuesta. Sin una carpeta de descargas que la persona pueda
abrir (Android 9 o anterior, iOS): «Esta app no puede guardar archivos en un móvil o una tablet. Abre tu negocio en un
navegador para descargarlo.»; con la app enlazada a otro negocio: «No se ha podido guardar el archivo: esta app está
vinculada a otro negocio.»; una versión de la app sin esta función: «Esta versión de la app de ERPlora no puede guardar
archivos. Actualízala para descargar.»; cualquier otro fallo (un nombre que la app rechaza, sin espacio):
«No se ha podido descargar el archivo.». En esos casos la pantalla no dice que se descargó. El archivo que dio el
asistente vive en esa pestaña: tras recargar la página, en su lugar dice «El fichero «carta.csv» ya no está aquí: pídelo
otra vez para descargarlo.». Las copias que guarda
ERPlora (Datos y copias › Copias) bajan por un enlace firmado y no pasan por aquí.
Implicados: BASE-F135, HUB_APP-F30 (ERPlora/app), BASE-F35, BASE-F74, BASE-F85, BASE-F90, VERIFACTU-F05, ATTENDANCE-F10,
INVENTORY-F11, CUSTOMER-F09, WEBSITE-F09; hub#1041

### BASE-F138 Descargar una lista en Excel, PDF o CSV
Estado: hecho
Actor: cualquier persona del negocio que puede ver esa lista
Pantalla: las listas de las apps (Ventas, Facturas, Clientes, Productos, Categorías, Caja, las bandejas de correo y de
WhatsApp, Automatizaciones, Informes…) y las de la plataforma (en Empleados, Personal, Roles y Aprobaciones; en Sistema,
los eventos caídos y el registro de eventos), en la barra de su tabla
Pasos:
  1. En la lista, con la búsqueda, los filtros y el orden que quiera, pulsa **Descargar** (el icono de descarga; en el
     teléfono, dentro del menú «⋮» de la barra, «Acciones de la lista»).
  2. Elige **Excel**, **PDF** o **CSV**. Mientras se prepara, el botón da vueltas y no se puede volver a pulsar.
  3. Baja la lista entera tal como está buscada, filtrada y ordenada, de todas sus páginas y no solo la que se ve, con
     las columnas de la tabla y sus cabeceras en su idioma; un estado o un tipo sale con las palabras de la pantalla
     («Pagada», no «paid»), y una celda sin dato, con las que pone la pantalla en su lugar («Sin asignar», «Al bote»,
     «Sin mesa»); donde la pantalla pone «—», sale vacía. Una celda dice lo mismo que en la lista aunque la lista la
     componga con varios datos («Caña de cerveza» en «Se aplica a», no «Un producto»), y lo que la celda enseña de
     otro dato (la mesa de una comanda, la causa de una exención) sale en su propia columna. Una columna que su permiso
     le esconde (el coste de un producto) no sale. En Personal, Roles y el registro de eventos, que se buscan en la propia pantalla, el archivo
     lleva la misma búsqueda y los mismos filtros, en el orden de la lista.
  4. En el **Excel**, los importes son cifras con el formato de la moneda del negocio y las fechas y horas son fechas, en
     el reloj del negocio, que la hoja enseña en su idioma; la primera fila, con las cabeceras, se queda fija.
  5. El **PDF** lleva arriba el nombre de la lista, cuándo se descargó, los filtros puestos y la búsqueda; cada filtro dice
     lo elegido como lo dice la lista (la persona o el cliente, por su nombre), también lo que se elige fuera de la
     tabla (el estado de la Agenda, el periodo de Ventas), y también al recargar o al abrir la lista desde su enlace,
     igual que el panel de filtros y **Analizar** (REPORTS-F09). Si no puede ver el nombre de lo elegido, o ya no
     existe, dice «No disponible»; la cabecera de la tabla se repite en cada
     página y, con muchas columnas, la página va apaisada. Las cifras, los importes y las fechas van como se escriben en
     su idioma.
  6. El **CSV** lleva la marca para que Excel lea bien los acentos, los importes en unidades de su moneda con punto
     decimal (12.50) y las fechas como `2026-12-08 10:30`, en el reloj del negocio.
  7. En una lista con su propia exportación, ese formato es el suyo, para quien puede exportarla: el Excel de Facturas es
     el de la gestoría (INVOICE-F24), el CSV de Productos, Categorías, Clientes y Control horario es el que ya daban
     (INVENTORY-F11, CUSTOMER-F09, ATTENDANCE-F10), el que su importación vuelve a leer, y el de Aprobaciones es el del
     registro (BASE-F85).
  8. El archivo se llama como la lista y el día («Ventas-2026-12-08.xlsx»); en Empleados y Sistema, como su pestaña,
     que es el nombre que la tabla lleva encima: «Personal», «Roles», «Aprobaciones», «Eventos caídos» o «Registro de
     eventos» («Roles-2026-12-08.xlsx»). Se guarda como cualquier descarga (BASE-F112).
Entra: la lista con su búsqueda, sus filtros y su orden, y el formato elegido.
Sale: el archivo descargado. No cambia nada del negocio. Un texto que una hoja de cálculo ejecutaría como una fórmula
(«=…», «+…») sale como texto.
Si falla: una lista de más de 50.000 filas en Excel o CSV no baja: «Esta lista tiene más de 50.000 filas, el máximo de
una descarga: filtra más.»; en PDF, el tope es de 2.000: «Esta lista tiene más de 2.000 filas, el máximo de un PDF:
filtra más o descárgala en Excel.». Nunca baja a medias. Sin permiso para ver esa lista, lo dice como su pantalla. Si no
se puede preparar por otra razón, un aviso «No se pudo descargar la lista.» y el botón vuelve a estar listo.
Implicados: BASE-F112, BASE-F119, REPORTS-F09, INVOICE-F24, INVENTORY-F11, CUSTOMER-F09, ATTENDANCE-F10, BASE-F85

### BASE-F141 Ver, descargar e imprimir la tarjeta de un QR
Estado: hecho
Actor: quien puede ver ese QR en su pantalla; para sacarlo por la impresora de tiques, además, quien puede imprimir en
Impresión
Pantalla: la ventana de la tarjeta de un QR, que abre cada QR del negocio desde su pantalla: los de las mesas en
Pedidos online › Códigos QR («Ver QR» de una mesa e «Imprimir hoja», ONLINE_ORDER-F02), el de la dirección para encargar
(ONLINE_ORDER-F12), el de la página de los menús (COMBO-F18), los de la página web (WEBSITE-F09) y el de la página del
chat (CHAT-F04)
Pasos:
  1. Desde la pantalla de un QR, abre su ventana: enseña la tarjeta tal como sale en papel, con lo que hace escanearla
     («Escanea para pedir»), el QR, su título («Mesa 4») y, si la tiene, una línea debajo (la zona). Una tarjeta sale
     sola y centrada, en una ventana estrecha como un tique; varias, en su hoja A4, tres por fila y con el borde
     discontinuo para recortarlas. En una pantalla estrecha la hoja se encoge a su ancho.
  2. Abajo, tres botones de solo icono, con su nombre al pasar el ratón: **Descargar PDF** baja esa misma hoja en un PDF
     A4; **Imprimir en A4** la imprime en la impresora del aparato (en la app instalada, por su pantalla de imprimir; en
     el navegador, por su diálogo); los dos esperan a que se vea la hoja. **Imprimir en la impresora de tiques** saca
     cada tarjeta, una por papel, por la impresora de tiques del negocio, la de la función Recibo de Impresión.
  3. Al mandarlas a la impresora de tiques, un aviso nombra la impresora («Enviado a Caja.») o dice que esperan en su
     cola porque ningún dispositivo la imprime ahora, como los tiques de Ventas.
  4. La pantalla de un QR puede poner sus propios botones detrás de los tres (bajar la imagen del QR, por ejemplo). La ✕
     cierra la ventana.
Entra: el QR o los QR que da la pantalla que abre la ventana.
Sale: el PDF descargado, la hoja impresa en el aparato o un trabajo por tarjeta en la cola de Impresión. No cambia nada
más del negocio. El QR va dibujado dentro de la tarjeta: no pide nada a internet.
Si falla: si no se puede preparar el PDF, «No se han podido descargar los QR: …» con el motivo; si el aparato no
imprime, «No se han podido imprimir los QR.», con su motivo cuando lo da; si la hoja no llega, «No se pudo cargar el
documento», con el motivo y «Reintentar». Por la impresora de tiques, con Impresión apagada, «Impresión está apagada:
actívala en Apps para imprimir en la impresora de tiques.», y sin ninguna impresora con la función Recibo, «No hay
ninguna impresora de tiques: añade una en Impresión para imprimir el QR.»; en los dos casos no queda nada en la cola.
Quien no puede imprimir en Impresión recibe su «No tienes permiso». Lo que dice la pantalla del QR (que una mesa aún no
tiene QR, por ejemplo) sale con sus palabras.
Implicados: ONLINE_ORDER-F02, ONLINE_ORDER-F12, COMBO-F18, WEBSITE-F09, CHAT-F04, BASE-F112

### BASE-F142 Elegir de dónde viene un archivo en Android
Estado: hecho
Actor: quien adjunta, sube o importa un archivo en una pantalla del Hub
Pantalla: todo botón que adjunta, sube o importa un archivo, en la app de ERPlora o en Chrome de Android
Pasos:
  1. Al pulsar adjuntar, subir o importar se abre una hoja desde abajo con lo que hace el botón («Adjuntar», «Importar»)
     y lo que admite ese campo, cada opción con su icono y su texto: «Hacer foto» (la cámara del dispositivo, también en
     la app), «Fotos» (el selector de fotos de Android), «Archivos del Hub» (lo ya subido a
     Archivos) y «Archivos del dispositivo», que lleva debajo «Se abre a pantalla completa. Para volver sin elegir, usa
     Atrás.». Un campo que no admite imágenes (un Excel, un CSV, un certificado) no ofrece cámara ni fotos. «Archivos
     del Hub» solo sale a quien puede ver los archivos del negocio, y nunca al subir en la propia pantalla Archivos.
  2. «Hacer foto», «Fotos» y «Archivos del dispositivo» abren su pantalla de Android en el mismo toque. «Archivos del
     dispositivo» abre el explorador directamente sobre todos los archivos (PDF, Excel, descargas, fotos guardadas),
     sin pasar antes por el selector de cámara y fotos. Lo elegido llega al campo como siempre.
  3. «Archivos del Hub» abre una ventana de la app con un buscador, las carpetas del negocio y sus archivos más
     recientes. Tocar una carpeta la abre, con el camino arriba para volver; el buscador busca por nombre en todas las
     carpetas. Lo que el campo no admite sale atenuado y no se puede elegir. Al tocar un archivo la ventana se cierra y
     el archivo queda en el campo como si viniera del dispositivo.
  4. La hoja se cierra con «Cancelar», tocando fuera o con Atrás, y la ventana, con su ✕, tocando fuera o con Atrás: se
     vuelve a la misma pantalla, sin salir de ella. Si el botón está en una ventana (la de un servicio o un producto),
     esa ventana sigue abierta, con lo escrito y sin preguntar nada, al elegir una opción y al cerrar la hoja o la
     ventana. Si al campo solo le queda una opción, no hay hoja: se abre esa.
  5. En un ordenador o en un iPhone no hay hoja: el botón abre el selector de archivos del sistema, como siempre.
Entra: lo que admite el campo (sus tipos y si acepta varios) y, en «Archivos del Hub», los archivos del negocio.
Sale: el archivo o los archivos elegidos, en el campo que los pidió; nada se sube ni se guarda hasta que la pantalla lo
hace como siempre.
Si falla: si los archivos del negocio no se pueden cargar, la ventana dice «No se pudieron cargar los archivos» con
«Reintentar»; sin ninguno, «Sin archivos»; si la búsqueda no encuentra nada, «Ningún archivo coincide con
«factura».»; si el archivo elegido no se puede traer, «No se pudo abrir «carta.pdf»:» y el motivo, y la ventana sigue
abierta; si el explorador no da el archivo, «No se pudo abrir el archivo. Inténtalo de nuevo.».
Implicados: BASE-F72, BASE-F73, BASE-F94

### BASE-F143 Irse de la página del navegador con cambios sin guardar
Estado: hecho
Actor: cualquiera que haya entrado en el negocio
Pantalla: toda pantalla con su «Guardar» (unos ajustes, una ficha, una hoja, un editor), en un navegador
Operaciones: ninguna
Pasos:
  1. Cambia algo en la pantalla y, sin guardar, se va de la página entera: con el Atrás del navegador cuando esa pantalla
     es la primera que abrió (un marcador, un enlace), al recargar, al cerrar la pestaña o al ir a otra dirección.
  2. Pregunta el propio navegador, con su aviso y sus palabras. Si se queda, la pantalla sigue como estaba, con lo
     escrito, y la siguiente salida vuelve a preguntar; si sale, lo escrito se pierde.
  3. Sin cambios, o una vez guardados o descartados, sale al momento. Las demás salidas, dentro del Hub, las pregunta la
     propia pantalla (BASE-F05).
Entra: nada.
Sale: nada guardado.
Si falla: si es el Hub quien cierra la sesión (BASE-F58, BASE-F59) o quien carga de nuevo la pestaña porque en otra
ha entrado otra persona (BASE-F60), sale sin preguntar.
Implicados: BASE-F05, BASE-F58, BASE-F59, BASE-F60, INVOICE-F03, INVOICE-F36

### BASE-F113 Seguir avisando con la pantalla apagada (app de Android)
Estado: hecho
Actor: sistema
Pantalla: ninguna; en Android, el aviso fijo «ERPlora está a la escucha»
Pasos:
  1. En la app de ERPlora, una persona entra en el negocio y oye algún aviso (una comanda nueva de Cocina, una cita
     que pidió la clienta, un cliente que espera respuesta en WhatsApp o un correo de un cliente en la Bandeja de
     correo, una conversación de cualquiera de las dos bandejas que otra persona le ha asignado, una automatización que
     espera su respuesta), y Android no tiene negados los avisos.
  2. Después de la pregunta de los avisos, si toca (HUB_APP-F07), el Hub pide a la app que se quede a la escucha, con
     las palabras de su aviso fijo en el idioma de la persona: «ERPlora está a la escucha» y «Te avisará cuando algo
     necesite tu atención, aunque la pantalla esté apagada.», en el canal «Avisos con la pantalla apagada».
  3. Con la pantalla apagada o la app en segundo plano, los avisos siguen llegando al momento (KITCHEN-F16,
     APPOINTMENT-F28).
  4. Al cerrar la sesión, también por inactividad (BASE-F61), o cuando ya no queda nada que avisar (la app que avisaba
     se desactiva), el Hub pide a la app que deje de escuchar; al cerrar la sesión, antes de salir de la página.
Entra: los avisos que oye la persona y lo que dice Android de los avisos.
Sale: la orden a la app de quedarse a la escucha o de dejarlo. En el Hub no se guarda nada.
Si falla: con los avisos negados («Ahora no» a nuestra pregunta, o negados en Android), sin nada que avisar o sin saber
qué dice Android, la app no se queda despierta. Una app sin esta orden (la 1.1.34 y la 1.1.35) la rechaza: el Hub lo anota en la
consola, no se la vuelve a pedir en esa página y la persona no ve ningún error; los avisos llegan con la app en
pantalla. Si Android no deja empezar, igual, y se vuelve a pedir en la siguiente entrada. Mientras el Hub
no sabe aún si hay algo que avisar, no pide nada a la app: recargar la página no la para ni la vuelve a encender.
Cerrar la sesión nunca espera a la app más de 2 segundos. En un navegador no hay app a la que pedírselo. Los avisos
negados se vuelven a activar desde «Sistema» (BASE-F133).
Implicados: BASE-F135, HUB_APP-F26 (ERPlora/app), HUB_APP-F07 (ERPlora/app), KITCHEN-F16, APPOINTMENT-F28, BASE-F61, BASE-F133,
WHATSAPP_INBOX-F07, WHATSAPP_INBOX-F09, EMAIL_INBOX-F05, EMAIL_INBOX-F15, FLOW-F40;
hub#836

### BASE-F133 Volver a activar los avisos de este dispositivo (app de Android)
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Uso y plan
Operaciones: ninguna
Pasos:
  1. En la app de ERPlora en Android, a «Deja que te avisemos» se contestó «Ahora no», o los avisos se negaron en el
     diálogo de Android o en sus ajustes. Nada vuelve a preguntar solo.
  2. Quien administra el negocio abre «Sistema» en ese dispositivo. En «Uso y plan», debajo de lo que incluye su plan,
     una tarjeta dice «Los avisos están desactivados»: «Este dispositivo no te avisará cuando algo necesite tu atención
     mientras nadie mire la pantalla.», con «Activar los avisos».
  3. «Activar los avisos» vuelve a preguntar a Android, que enseña su diálogo. Si los permite, la tarjeta se va y sale
     «Listo: este dispositivo te avisará cuando algo necesite tu atención.».
  4. Si Android ya no pregunta (tras dos negativas deja de enseñar su diálogo) o los vuelve a negar, la tarjeta dice
     «Tu dispositivo ya no vuelve a preguntar: actívalos en sus ajustes.» y ofrece «Abrir los ajustes», que abre la
     página de ERPlora en los ajustes del sistema.
  5. La persona activa allí las notificaciones y vuelve a la app: la tarjeta se va sola, con el mismo «Listo…».
Entra: lo que dice Android de los avisos de la app, sin molestar, y si la persona oye algún aviso en este negocio (una
comanda nueva de Cocina, una cita que pidió la clienta, un cliente que espera respuesta en WhatsApp).
Sale: nada guardado en el Hub: el permiso lo guarda Android.
Si falla: si no se pueden abrir los ajustes (una app anterior a esa orden o un dispositivo sin esa página), la tarjeta
dice dónde ir en vez de quedarse muda: «No se han podido abrir los ajustes. Abre los ajustes de tu dispositivo, busca
ERPlora y activa sus notificaciones.». No sale en un navegador ni en el ordenador, en un Android anterior al 13 (no hay
permiso que dar), si la app no sabe decir qué dice Android, con los avisos permitidos, ni en un negocio donde nada
avisaría a esta persona. Quien no administra el negocio no tiene «Sistema»: los activa quien lo administra, en ese
dispositivo.
Implicados: HUB_APP-F08 (ERPlora/app), HUB_APP-F07 (ERPlora/app), HUB_APP-F24 (ERPlora/app), BASE-F39, BASE-F113,
KITCHEN-F16, APPOINTMENT-F28

### BASE-F139 Ver en la campana que hay una versión nueva de la app de Google Play y actualizarla
Estado: parcial — falta comprobarlo en una tableta con la app instalada desde Google Play
Actor: propietario, administrador
Pantalla: la campana
Operaciones: ninguna
Pasos:
  1. En la app de ERPlora instalada desde Google Play, el Hub pregunta a la app si hay una versión nueva al abrirse,
     cada vez que vuelve a primer plano y cada 6 horas, y la app se lo pregunta a Google Play (HUB_APP-F31).
  2. Si la hay, a quien administra el negocio la campana le enseña «Nueva versión de ERPlora: {versión}», con «Se
     descarga mientras sigues trabajando y se instala cuando reinicies la aplicación.» y el botón «Actualizar». Llega
     como un aviso nuevo, salvo mientras se cobra, y se queda en la campana.
  3. «Actualizar» abre la ventana de Google Play. Si la persona acepta, la versión se descarga mientras se sigue
     trabajando y el aviso pasa a «Descargando ERPlora {versión}», con «Puedes seguir trabajando. Cuando termine,
     podrás reiniciar la aplicación para instalarla.», sin botón; el Hub vuelve a preguntar cada 30 segundos.
  4. Con la descarga terminada llega un aviso nuevo, «ERPlora {versión} está lista para instalarse», con «Reinicia la
     aplicación cuando no estés atendiendo a nadie.» y el botón «Reiniciar». Al pulsarlo, Google Play instala la
     versión y abre la app otra vez en ella. La app nunca se reinicia sola.
Entra: lo que dice Google Play de la app de este dispositivo.
Sale: nada guardado en el Hub: la versión la instala Google Play.
Si falla: si Google Play no abre su ventana o no instala la versión, «Google Play no ha podido actualizar ERPlora.
Inténtalo más tarde.», y el aviso sigue ahí. Si la persona cierra la ventana de Google Play sin aceptar, el aviso
sigue ofreciendo la versión. Sin Google Play, sin cuenta de Google en la tableta, si Google no contesta o con una app
anterior a esta función, no sale nada. No sale en un navegador, en las apps del ordenador ni en la de Microsoft Store,
ni a quien no administra el negocio.
Implicados: HUB_APP-F31 (ERPlora/app), BASE-F133

### BASE-F114 Devolver un negocio a un momento pasado desde el admin de Hubs
Estado: hecho (la acción y la restauración, en su sitio o en una copia aparte, y recuperar desde la copia aparte los
clientes que se perdieron, los eliminados tal como eran, los productos, los servicios con sus categorías, las citas,
las citas periódicas, los precios de tarifa, los grupos de suplementos que el negocio borró, con sus opciones, las
opciones que quitó de un grupo de suplementos que conserva, los grupos de suplementos de las categorías y de los
productos, los menús que el negocio retiró y los platos que quitó de un
menú y las elecciones de menú de los productos; crear y borrar el clúster temporal es el procedimiento «Devolver un
negocio a un momento» de ERPlora/aws)
Actor: el personal de ERPlora que administra la plataforma, cuando un negocio lo pide
Pantalla: el admin de Hubs (`hubs.erplora.com/admin`) › Hubs, acciones «Restaurar desde una copia…» y «Restaurar en una
copia aparte…»; Copias aparte, acción «Recuperar en el negocio…»; y Recuperaciones
Pasos:
  1. Un negocio pide volver a cómo estaban sus datos en un momento de los últimos días. El personal crea un clúster
     temporal restaurado a ese momento y lo da de alta en Clústeres, cerrado a hubs nuevos.
  2. En Hubs elige el negocio (o varios del mismo clúster) y la acción «Restaurar desde una copia…».
  3. La página de confirmación explica lo que va a pasar, dice debajo de cada negocio el tamaño de su base de datos y
     hasta cuánto puede estar cerrado («476,8 MB: cerrado hasta 2 minutos»; varios se restauran uno tras otro) y pide
     el clúster temporal (solo salen los cerrados a hubs nuevos) y el momento con su zona horaria
     («2026-11-09T14:30:00Z es UTC»). Pulsa **Restaurarlos**.
  4. Sale «1 hub se restaurará desde <clúster> tal como estaba el 2026-11-09 14:30 UTC: cerrado mientras se restaura,
     hasta 2 minutos. Si se rechaza, su ficha dice por qué en «último error».» (con varios, el tiempo de todos). Mientras
     dura, la lista dice en la columna del clúster de dónde viene la copia («<su clúster> ← <clúster temporal>»), y quien
     abre el negocio ve que está en mantenimiento.
  5. Cuando acaba, en ese tiempo como mucho, el sistema ha copiado la base del negocio desde el clúster temporal, ha
     guardado aparte la que tenía y ha puesto la copia en su sitio. El negocio vuelve a abrirse con sus datos de ese momento y la flecha desaparece de la
     lista.
  En una copia aparte (hub#1213), para un negocio que factura con VeriFactu en producción o cuando solo se quiere
  recuperar lo perdido sin tocar lo demás:
  6. En Hubs elige el negocio y la acción «Restaurar en una copia aparte…». La misma página pide el clúster temporal y
     el momento, y explica que el negocio sigue abierto sin cambiar nada y que la copia no es un negocio: nadie la abre y
     nada de ella se envía a Hacienda. Pulsa **Hacer las copias**.
  7. Sale «1 hub tendrá una copia aparte tal como estaba el 2026-11-09 14:30 UTC, hecha desde <clúster>: el negocio
     sigue abierto tal como está. Copias aparte la lista y dice si no se pudo hacer.». El negocio no se cierra ni un
     segundo.
  8. En Copias aparte la ve «Haciéndose» y, unos minutos después, «Hecha», con su momento y hasta cuándo se guarda
     (7 días); su ficha dice además su base de datos, su clúster, quién la pidió y cuándo. Si no se pudo hacer, dice «No
     se pudo hacer» y por qué en «último error».
  Recuperar en el negocio lo que la copia aparte tiene y al negocio le falta (hub#1257):
  9. En Copias aparte elige la copia hecha y la acción «Recuperar en el negocio…». La página explica que lo que el
     negocio eliminó y aún guarda vuelve tal como era, con su historial, y que lo que ya no tiene se crea de nuevo como lo
     crea su propia pantalla, sin copiar nada; que lo que el negocio tiene, o ha vuelto a crear, se queda como está,
     salvo una cosa: una categoría que vuelve recupera lo que tenía dentro y el negocio aún conserva, sin sacarlo de
     donde el negocio lo haya puesto después; que los registros para Hacienda no se recuperan nunca y que el negocio
     sigue abierto. Y que lo que vuelve no es nada
     nuevo para el negocio: no arranca ninguna de sus automatizaciones, así que a nadie se le da la bienvenida ni se le
     avisa otra vez de una cita que ya tenía (hub#1307).
     Debajo, «Qué recuperar», con lo que se puede traer marcado (hoy, **Clientes**, **Categorías de productos,
     Productos, Enlaces de productos a categorías**, **Categorías de servicios, Servicios, Enlaces de servicios a
     categorías, Enlaces de subcategorías a categorías**, **Citas, Citas periódicas**, **Precios de tarifa**,
     **Menús, Platos de menú, Elecciones de menú de productos** y **Grupos de suplementos, Opciones de suplementos,
     Grupos de suplementos de categorías, Grupos de suplementos de productos**). Pulsa **Recuperar**.
  10. Sale «1 copia aparte devolverá … a su negocio en unos minutos: Recuperaciones dice cómo fue.»,
      con el nombre de cada cosa marcada. En Recuperaciones la ve «Pedida» con la copia, qué se pidió y cuándo.
  11. Unos minutos después dice «Hecha» y qué volvió, cada cosa aparte y con su nombre: «Clientes: se restauró 1, se
      crearon 2» o «Clientes: se crearon 2, 1 sin crear». Su ficha dice además cuáles no volvieron y por qué (por su identificador en la copia, sin datos
      personales). Si uno volvió sin algo de lo que tenía, su cuenta lo dice («Servicios: se crearon 2, 1 con notas») y
      su ficha, en «notas», qué le falta y por qué, por su identificador en la copia. Un cliente que el negocio eliminó y
      aún guarda vuelve LA MISMA ficha, con sus compras y lo gastado, sus
      consentimientos, notas y actividad, sus grupos, etiquetas y campos propios y sus pedidos enlazados (CUSTOMER-F33).
      Uno que el negocio ya no tiene vuelve como ficha nueva, creada como la crea la pantalla de Clientes, con su nombre,
      contacto, NIF, dirección, fechas, origen, etapa, canal y notas, y con sus grupos, etiquetas y campos propios: el
      grupo, la etiqueta o el campo que el negocio tiene con ese nombre es ese, sin hacer otro, y el que ya no tiene se
      vuelve a crear como estaba (hub#1285); un valor de un campo que el negocio desactivó, o que su campo ya no
      admite, no vuelve, y la ficha vuelve sin él, con su nota («Clientes: se crearon 2, 1 con notas»; hub#1438). A una ficha
      eliminada que vuelve le vuelven también el grupo, la etiqueta o el campo propio que el negocio borró después, igual
      que a la ficha nueva (hub#1356); lo que el negocio aún tiene se queda como está, aunque la sacara de un grupo o le
      quitara un valor antes de eliminarla, y un valor que ya tiene en un campo que el negocio volvió a crear se queda.
      Nunca vuelve una ficha cuyos datos personales se borraron (RGPD) ni una que se unió a otra, ni se repite una que el
      negocio ya volvió a crear (el mismo nombre, teléfono y email, y sin otro NIF). Con Productos, «Categorías de productos: se
      creó 1; Productos: se restauró 1, se creó 1; Enlaces de productos a categorías: se creó 1» (las categorías, los
      productos y los enlaces que volvieron, cada uno con su cuenta): primero vuelve
      cada categoría de productos que el negocio ya no tiene (la eliminó o la perdió), como una nueva, creada como la
      crea la pantalla de Categorías, con su nombre, slug, descripción, icono, color, orden y categoría fiscal; la
      eliminada sigue eliminada (INVENTORY-F07). Una que el negocio conserva, aunque la renombrara, es la misma, y una
      que ya volvió a crear (otra viva con su nombre, sin distinguir mayúsculas ni espacios, que no sea ya una de la
      copia; la más antigua si hay dos) no se repite: se usa la suya, tal como está. Después, un producto que el negocio
      eliminó y aún guarda vuelve EL MISMO y cuenta como restaurado, con su stock, sus categorías que siguen vivas, la que
      acaba de volver si la tenía en la copia, su imagen de la librería (la que tenía en la copia si lo eliminó antes de
      que eliminar se la dejara y se quedó sin ninguna) y en Movimientos su historial entero, activo y a la venta
      (INVENTORY-F34).
      Uno que el negocio ya no tiene vuelve como uno nuevo, creado como lo crea la pantalla de Productos, con su nombre,
      SKU, EAN-13, descripción, tipo, precio, coste, unidades, umbral, control de stock y categoría fiscal, activo o
      desactivado como estaba y en sus categorías: la misma si el negocio aún la tiene, y si no, la que acaba de volver
      o la que el negocio volvió a crear con su nombre; sin stock, que se cuenta (INVENTORY-F14), porque el de la copia es
      de otro día, y con la imagen de la librería que tenía (una que la librería ya no tiene, no; una foto propia,
      nunca, porque se borró con el producto). No vuelve ni se repite uno que el negocio ya volvió a dar de alta (otro
      vivo con su SKU o su EAN-13). Al final, los productos que el negocio conserva vivos y estaban en la copia en una
      categoría que acaba de volver vuelven a ella, sin perder ninguna otra (INVENTORY-F07): es lo único que la
      recuperación toca de lo que el negocio tiene, y se cuenta aparte, como «Enlaces de productos a categorías». Una
      categoría que el negocio conserva (aunque le quitara productos) o que volvió a crear a mano no se rellena. Con
      Servicios,
      «Categorías de servicios: se creó 1; Servicios: se crearon 2; Enlaces de servicios a categorías: se crearon 3;
      Enlaces de subcategorías a categorías: se creó 1» (las categorías, los servicios y lo que el negocio conservaba y
      volvió a ellas, cada uno con su cuenta): primero
      vuelve cada categoría de servicios que el negocio ya no tiene (la eliminó o la perdió), como una nueva, creada como
      la crea la pantalla de Categorías, con su nombre, descripción, icono, color y orden, dentro de su categoría padre si
      el negocio la tiene o vuelve también (si no, en la raíz); la eliminada sigue eliminada. Al final vuelve a ella lo
      que tenía dentro en la copia y el negocio conserva donde lo dejó eliminarla (SERVICE-F08): sus servicios que siguen
      sin categoría, archivados también, y sus subcategorías que siguen colgando de donde colgaba ella (la raíz, si estaba
      en la raíz), cada uno cambiado como lo cambia la pantalla: es lo que la recuperación toca de lo que el negocio
      tiene, y se cuenta aparte, como «Enlaces de servicios a categorías» y «Enlaces de subcategorías a categorías»; si
      el negocio lo mueve mientras tanto, se queda donde lo puso y se cuenta «sin crear» con su porqué
      (`service.service_moved`), y si lo cambia sin moverlo mientras vuelve la categoría (otro precio, otro icono), se
      queda como lo dejó y se cuenta igual, «sin crear» con su porqué («service.service_changed: volvió sin el servicio
      <su identificador>: el negocio lo cambió mientras tanto», o `service.subcategory_changed`). Lo que el negocio
      movió después (un servicio en otra categoría, una subcategoría en otro sitio) se queda donde está, y la cuenta de
      la categoría lo dice («Categorías de
      servicios: se creó 1, 1 con notas»), con el porqué en sus notas («service.service_moved: volvió sin el servicio <su
      identificador>: se movió a otra categoría después»). Una que el negocio ya volvió
      a crear (otra viva con su nombre, sin distinguir mayúsculas ni espacios) no se repite: se usa la suya, tal como está,
      y no se rellena, como tampoco la que trajo una recuperación anterior si se pide otra vez. Si aquella recuperación
      falló a medias, pedirla otra vez desde la misma copia termina lo que dejó: lo que el negocio conserva sin tocar
      desde que volvió la categoría vuelve a ella, contado en sus enlaces.
      Después, cada servicio que el negocio ya no tiene vuelve como uno nuevo, en oferta, creado como lo crea la pantalla
      de Servicios, con su nombre, tarifa, precios, coste, duración, márgenes, capacidad, descripciones, reservas, orden,
      destacado, SKU, código de barras y notas, su categoría fiscal y su categoría: la misma si el negocio aún la tiene,
      y si no, la que acaba de volver o la que el negocio volvió a crear con su nombre; y con los profesionales que lo
      hacían y el negocio sigue teniendo de alta, cada uno con sus minutos y su precio propios, asignados como los asigna
      Servicios (SERVICE-F31): como su servicio principal si el negocio no le ha dado otro desde entonces, y apagado si lo
      estaba. A quien Personal dio de baja, o el negocio ya no tiene, no se le asigna, porque ya no se le puede reservar,
      y Recuperaciones lo dice en las notas del servicio («service.member_terminated: volvió sin el profesional <su
      identificador>: dado de baja en Personal», o «…: ya no está en Personal»). Vuelve con la imagen de la librería que
      tenía, como la pone Servicios (SERVICE-F34): una que la librería ya no tiene, no; una foto propia, nunca, porque la
      copia aparte es de la base de datos y no de los ficheros. Uno archivado sigue
      en el negocio y no vuelve (se restaura en Servicios), tampoco uno que la copia tenía archivado, y no se repite uno
      que el negocio ya volvió a crear (otro con el mismo nombre en la misma categoría, que no sea ya uno de la copia; cada
      uno vale por uno solo, así que dos servicios con el mismo nombre vuelven los dos). Pedirlo otra vez no crea nada
      dos veces.
      Con Citas, «Citas: se restauró 1; Citas periódicas: se restauró 1» (las citas y las citas periódicas que
      volvieron, cada una con su cuenta).
      Las citas van siempre después de los clientes y los servicios, se pidan en el orden que se pidan, para que cada
      una encuentre a su clienta y sus servicios. Vuelve cada cita que aún no ha llegado y seguía reservada (pendiente o
      confirmada, sin cobrar). Una que el negocio borró y aún guarda vuelve LA MISMA y cuenta como restaurada, tal como
      estaba al borrarla: con su número, su clienta, sus servicios, su profesional, su hora, sus notas, su serie y su
      historial, que suma «Recuperada» (APPOINTMENT-F11). Una que el negocio ya no tiene vuelve reservada como la reserva
      la agenda: para la ficha de su clienta en el negocio (la misma, aquella en la que se unió o la que se volvió a
      crear), con sus servicios en el negocio como los empareja Servicios (el mismo o, si ya no está, el que se volvió a
      crear a mano o acaba de volver con Servicios: el mismo nombre en la misma categoría, el más antiguo si hay dos), su
      profesional, su hora, sus minutos y sus notas; como cita nueva, con otro número y sin su historial. Nunca se
      reserva encima de otra: una cuya hora ya está ocupada, ya no encaja en el horario del negocio o del profesional o
      está bloqueada, o cuya clienta, servicio o profesional ya no están, no vuelve y su motivo lo dice
      («appointment.slot_taken: …», «service.service_not_found: …»); una borrada que no vuelve por eso no se crea de
      nuevo. Las que ya pasaron no vuelven, y tampoco una que el negocio tiene (aunque la cancelara) o que volvió a
      reservar (la misma clienta a la misma hora, o su serie en esa fecha).
      Detrás de las citas van sus citas periódicas, las que en la copia seguían reservando (activas, con su profesional y
      sin terminar). Una que el negocio borró y aún guarda vuelve LA MISMA a Periódicas y cuenta como restaurada: activa,
      con su clienta, sus servicios, su profesional, su repetición y las citas que ya había reservado (APPOINTMENT-F15).
      No reserva nada por sí sola, así que nada se reserva dos veces: sus fechas siguientes las reserva «Reservar citas»,
      que salta las que ya tienen cita. Una que el negocio ya no tiene se crea de nuevo como la crea Periódicas
      (APPOINTMENT-F12), para la ficha de su clienta y sus servicios en el negocio como las citas, y reserva solo las
      fechas de su ventana que aún caben: ninguna en la que ya volvió una cita. Si su clienta ya no está o su profesional
      o uno de sus servicios ya no se reservan, no vuelve y su motivo lo dice; una que el negocio volvió a crear (la
      misma clienta, que se repite igual el mismo día a la misma hora) se queda como está.
      Los precios de tarifa van siempre después de los productos: «Precios de tarifa: se crearon 2». Cada precio de la
      copia que el negocio ya no tiene vuelve a su tarifa, con su precio y su «desde cantidad», puesto como lo pone el
      detalle de la tarifa, así que un producto eliminado que vuelve, el mismo o como uno nuevo, recupera sus precios en
      las tarifas donde estaba (PRICING-F15), y un servicio que vuelve como uno nuevo, también: van después de los
      servicios, al que la recuperación hizo por él (uno que el negocio volvió a crear a mano no recibe ninguno, y el
      precio dice por qué). No se repite uno cuyo sitio (la misma tarifa, el mismo producto o
      servicio y la misma «desde cantidad») el negocio ya volvió a ocupar: se queda el suyo. Uno que la tarifa no acepta hoy (desactivada, o su
      producto sigue eliminado) no vuelve y su motivo lo dice. Las reglas de descuento del producto, que eliminarlo solo
      apagó, se vuelven a encender solas con él (PRICING-F14).
      Los grupos de suplementos de los productos van también después de los productos: «Grupos de suplementos de
      productos: se crearon 2». Cada grupo que en la copia colgaba de un producto vivo allí y que el negocio ya no tiene
      enganchado a ese producto se vuelve a enganchar, como lo engancha la hoja del grupo, así que un producto eliminado
      que vuelve, el mismo o como uno nuevo, pregunta otra vez en el TPV sus salsas, su punto o sus extras
      (MODIFIER-F10). No se repite uno cuyo grupo el negocio ya volvió a enganchar a ese producto: se queda el suyo. Uno
      que la hoja del grupo no acepta hoy (su producto sigue eliminado, o el negocio ya hizo otro a mano con su SKU, o
      borró el grupo y ya hizo otro a mano con su nombre) no vuelve y su motivo lo dice. Justo antes van, contados
      aparte, los grupos de suplementos de las categorías: «Grupos de suplementos de categorías: se crearon 2». Cada
      grupo que en la copia colgaba de una categoría viva allí y que el negocio ya no tiene enganchado a ella se vuelve
      a enganchar del mismo modo: a la misma categoría si el negocio la conserva, o a la que la recuperación trajo por
      ella con su nombre, así que sus productos vuelven a preguntarlo en el TPV. Una categoría que sigue eliminada o que
      el negocio volvió a crear a mano se queda sin él, y su motivo lo dice. Antes, contadas aparte, las opciones que el
      negocio quitó de un grupo que conserva: «Opciones de suplementos: se creó 1». Cada una vuelve a su grupo, el mismo
      aunque lo renombrara, como la añade la hoja del grupo, con su suplemento, su categoría fiscal propia y su orden;
      no se repite una que el negocio ya volvió a crear con su nombre en ese grupo. Si estaba elegida por defecto y el
      grupo ya trae tantas como admite (otra, en uno de «elige una»), vuelve sin elegir, las del negocio siguen elegidas
      y su nota lo dice («Opciones de suplementos: se creó 1, 1 con notas») (MODIFIER-F10). Y antes de todo eso,
      contados aparte, los propios grupos: «Grupos de suplementos: se creó 1». Cada grupo que la copia tiene y el
      negocio ya no (lo borró, con sus opciones y sus enganches) se vuelve a crear como lo crea la pantalla de
      Suplementos, con sus opciones como las añade la hoja del grupo, y sus enganches de la copia se le hacen a ese, así
      que vuelve a salir en el TPV con sus opciones y sus suplementos (MODIFIER-F10). Uno que el negocio volvió a crear
      a mano con su nombre se queda como está, sin otro igual, y uno que conserva, con las opciones que tenga más las
      que le quitó. Una opción que la hoja del grupo no acepta hoy (su categoría fiscal propia ya no está activa en
      Impuestos) no vuelve: el grupo vuelve sin ella y su nota lo dice («Grupos de suplementos: se creó 1, 1 con
      notas»).
      Las elecciones de menú de los productos van también después de los productos: «Elecciones de menú de productos:
      se crearon 2». Cada elección que en la copia ofrecía un producto vivo allí y que el negocio ya no tiene se vuelve a
      añadir a su plato, como la añade el constructor del menú, con su suplemento y, si estaba agotada, agotada, así que
      un producto que vuelve, el mismo o como uno nuevo, sale otra vez en sus menús del TPV (COMBO-F15). No se repite una
      que el negocio aún tiene, aunque le cambiara el producto, ni una cuyo producto el negocio ya volvió a ofrecer en ese
      plato: se queda la suya. Una que el constructor no acepta hoy (su producto sigue eliminado o está desactivado, o el
      negocio ya hizo otro a mano con su SKU) no vuelve y su motivo lo dice. Justo antes van, contados aparte, los menús
      y sus platos: «Menús: se creó 1; Platos de menú: se crearon 2». Cada menú que la copia tiene y el negocio retiró
      (con sus platos y sus elecciones) se vuelve a crear como lo crea la pantalla de Menús, con su precio, su categoría
      fiscal y la imagen de la librería que tenía; después, cada plato que su menú ya no tiene (el menú acaba de volver
      o el negocio quitó el plato) se vuelve a añadir al final del menú como lo añade el constructor, y sus elecciones
      van a ese plato, así que el menú vuelve a salir en el TPV con sus platos y sus suplementos (COMBO-F15). Uno que el
      negocio volvió a crear a mano con su nombre (el menú, o el plato en su menú) se queda como está, sin otro igual, y
      lo que en la copia colgaba de él no vuelve y su motivo lo dice; lo que vuelve se reconoce aunque se renombre, así
      que pedirlo otra vez no lo repite.
Entra: los negocios elegidos, el clúster temporal con su copia y el momento; para recuperar, la copia aparte hecha y qué
recuperar.
Sale: la base del negocio como estaba en ese momento; la que tenía, guardada 7 días en su servidor; el aviso
`control.hub.restore_requested` con quién lo pidió. Los demás negocios no notan nada. En una copia aparte: el negocio
tal como estaba, sin tocarlo; una base aparte en su clúster con los datos de ese momento, cerrada a la aplicación y
guardada 7 días; el aviso `control.hub.restore_aside_requested` con quién lo pidió. Al recuperar: en el negocio, cada ficha
eliminada que aún guardaba, viva otra vez con su aviso de ficha recuperada (`customer.customer.restored`), una ficha
nueva por cada cliente que ya no tenía, con su aviso de ficha creada (`customer.customer.created`), y en las dos los de
sus grupos y etiquetas puestos (`customer.customer.groups_changed`, `customer.customer.tags_changed`), cada grupo, etiqueta o campo
propio que le faltaba hecho otra vez, con su aviso (`customer.group.created`, `customer.tag.created`,
`base.record_field.created`, y `customer.group.updated` o `customer.tag.updated` si estaba desactivado), una categoría de
productos nueva por cada una que le faltaba, con su aviso de categoría creada (`inventory.category.created`) y el de cada
producto eliminado que vuelve en ella (`inventory.product.categorized`), cada producto
eliminado que aún guardaba, vivo otra vez con su aviso de producto recuperado (`inventory.product.restored`), un
producto nuevo por cada producto que ya no tenía, con su aviso de producto creado (`inventory.product.created`), una
categoría de servicios nueva por cada una que le faltaba, con su aviso de categoría creada (`service.category.created`)
y el de cada servicio o subcategoría que el negocio conservaba y vuelve a ella (`service.service.updated`,
`service.category.updated`), un servicio nuevo por cada uno que ya no tenía, con su aviso de servicio creado (`service.service.created`) y uno de
profesional asignado (`service.assignment.assigned`) por cada profesional que vuelve con él, cada cita borrada que aún
guardaba, viva otra vez con su aviso de cita recuperada (`appointment.appointment.restored`), una cita nueva por cada
una que ya no tenía, con su aviso de cita creada (`appointment.appointment.created`), cada cita periódica borrada que
aún guardaba, activa otra vez con su aviso de serie recuperada (`appointment.recurring.restored`), una cita periódica
nueva por cada una que ya no tenía, con su aviso de serie creada (`appointment.recurring.created`) y el de cada cita que
reserva, un precio de tarifa por cada uno que le faltaba, con su aviso de precio puesto (`pricing.price_item.added`),
un grupo de suplementos nuevo por cada uno que le faltaba, con su aviso de grupo creado (`modifier.group.created`) y el
de cada una de sus opciones (`modifier.option.created`), una opción por cada una que le faltaba a un grupo de
suplementos que conserva, con su aviso de opción creada (`modifier.option.created`), un grupo de suplementos enganchado
a una categoría o a un producto por cada uno que le faltaba, con su aviso de enganche hecho (`modifier.link.attached`),
un menú por cada uno que le faltaba, con su aviso de menú nuevo (`combo.combo.created`), un plato por cada uno que le
faltaba, con su aviso de plato nuevo (`combo.group.created`), y una elección de menú por cada una que le faltaba, con su aviso de elección nueva (`combo.option.created`), y nada más. Cada uno
de esos avisos dice que lo hizo la recuperación (su autor es `copy_recovery:<id>`, el de la fila de Recuperaciones), así
que ninguna automatización del negocio arranca con ellos (FLOW-F21), sea de algo creado o de algo recuperado; lo que
solo pone al día lo del negocio con ellos sigue igual (la Bandeja de WhatsApp enlaza a la ficha su conversación;
Tarifas vuelve a encender las reglas del producto que vuelve, `pricing.rule.activated`), y lo
que graba al hacerlo lleva la misma marca, así que tampoco arranca ninguna, ni de primera ni de segunda mano (la
conversación enlazada otra vez no arranca «se vincula una conversación de WhatsApp a un cliente»; hub#1365). La
copia, sin tocar; el aviso `control.copy.recovery_requested` con quién lo pidió.
Si falla: lo que la restauración no admite lo dice el aviso, negocio a negocio, y ese negocio no se toca: uno que no está
listo o no tiene base propia, una demo, uno que se está trasladando o restaurando, un clúster abierto a hubs nuevos o con
negocios vivos, el propio clúster del negocio, una copia que no está en ese clúster o que es demasiado grande, y un
momento que aún no ha llegado. Sin clúster o sin momento, la página los vuelve a pedir. Si el negocio tiene registros
VeriFactu de producción hechos, enviados o cambiados después de ese momento, no se restaura y no cambia nada, porque
volvería a usar números que la AEAT ya tiene: su ficha lo dice en «último error» («restore_fiscal_records: …»); para ese
caso está «Restaurar en una copia aparte…», que no los compara porque no toca el negocio. Cualquier otro fallo deshace la
restauración sola: el negocio sigue con su base de siempre y su ficha dice por qué. Una copia aparte admite lo mismo que
la restauración y lo que no admite lo dice el aviso igual; si falla al hacerla, no queda nada de ella y Copias aparte dice
por qué («restore_aside_<paso>: …»); el negocio no se entera. Recuperar solo se puede desde una copia hecha y una sola
vez a la vez por copia; si no, el aviso lo dice («Solo una copia aparte ya hecha devuelve algo.»), y sin nada marcado la
página lo vuelve a pedir. Lo que no se puede traer de una app lo
dice su resultado y lo demás sigue: la app está apagada en el negocio («Clientes: nada (app_inactive: …)»; en una app
que devuelve varias cosas, cada una lo dice: «Categorías de servicios: nada (app_inactive: …); Servicios: nada
(app_inactive: …)»), o la copia no la tenía, le falta la migración que su lectura necesita o
tiene una que este código no conoce (`recover_not_in_copy`, `recover_copy_behind`, `recover_copy_ahead`). Lo que la
operación de crear no acepta hoy (un teléfono que ya no vale, un producto sin categoría fiscal o con una que Impuestos
ya no tiene activa, un servicio cuya categoría fiscal se desactivó (`service.tax_category_unknown`), una hora ocupada,
una clienta que ya no está, un servicio que el negocio ya no tiene ni volvió a crear) se cuenta «sin crear» con su
motivo, y lo demás vuelve; también una ficha eliminada que
entretanto se unió a otra o se borró («customer.customer_unavailable: …»). Si la copia ya no está,
la recuperación dice «No se pudo hacer» y por qué («recover_copy_unreadable: …»). Mientras el negocio se traslada o se
restaura, la recuperación espera sin hacer nada. Con la plataforma congelada para una subida de la base de datos, la restauración espera, con el negocio en
mantenimiento, hasta que se descongela. Con registros solo del entorno de pruebas, después se recupera la cadena
(VERIFACTU-F28). El personal de soporte ve la lista, Copias aparte y Recuperaciones, pero no las acciones.
Implicados: VERIFACTU-F28, BASE-F111 (la misma página de espera que un traslado), CUSTOMER-F01, CUSTOMER-F04, CUSTOMER-F06,
CUSTOMER-F07, CUSTOMER-F12, CUSTOMER-F13, CUSTOMER-F16, BASE-F145, CUSTOMER-F33, INVENTORY-F01, INVENTORY-F04,
INVENTORY-F07, INVENTORY-F30, INVENTORY-F34, SERVICE-F01, SERVICE-F04, SERVICE-F05, SERVICE-F07, SERVICE-F08,
SERVICE-F31, SERVICE-F34, APPOINTMENT-F01, APPOINTMENT-F10, APPOINTMENT-F11, APPOINTMENT-F12, APPOINTMENT-F15, PRICING-F07,
PRICING-F14, PRICING-F15, MODIFIER-F02, MODIFIER-F04, MODIFIER-F05, MODIFIER-F10, COMBO-F04, COMBO-F05, COMBO-F06, COMBO-F15, FLOW-F21, WHATSAPP_INBOX-F04; hub#1198,
hub#1213, hub#1257,
hub#1282, hub#1283, hub#1284,
hub#1285, hub#1306, hub#1307, hub#1319, hub#1320, hub#1321, hub#1322, hub#1323, hub#1326, hub#1327, hub#1341, hub#1343,
hub#1355, hub#1356, hub#1364, hub#1365, hub#1373, hub#1375, hub#1429, hub#1431, hub#1438, hub#1442, hub#1456, hub#1457,
hub#1458, hub#1459, hub#1473, hub#1474, hub#1495, hub#1505, aws#77

### BASE-F115 Ver la ayuda de la pantalla en la que se está
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: la barra de arriba de un módulo con la ayuda lista o de una pantalla del Hub (botón «?», «Ayuda») y la ventana
de ayuda
Pasos:
  1. En un módulo con la ayuda lista y en las pantallas propias del Hub (Inicio, Empleados, la ficha de una persona, lo
     que permite un rol, Archivos, Apps, Sistema, Ajustes, Mi perfil y Soporte), arriba a la derecha, junto al asistente, está el
     botón «?» («Ayuda»), también al volver atrás. En una pantalla estrecha (el móvil, o la tableta con el panel del
     asistente abierto) es la fila «Ayuda» de «⋮» («Más acciones»), la última, y abre la ayuda en cuanto el menú termina
     de cerrarse. No sale en un módulo cuya ayuda aún no está lista, en una pantalla sin
     ayuda (la documentación de la API), en la de «Sin acceso» ni a quien no puede ver el Inicio.
  2. Al pulsarlo se abre la ventana «Ayuda · <módulo>», con el icono del módulo («Ayuda · ERPlora» en una pantalla del
     Hub), centrada en una tableta o un ordenador y desde abajo en un móvil. Nunca se abre sola, y se cierra al pasar a
     otro módulo.
  3. Arriba, el vídeo del módulo, si tiene uno, en el idioma de la persona o, si no lo hay, en español. No se pide
     nada a YouTube hasta que se pulsa, y se ve dentro de la ventana, a todo su ancho, con el reproductor de YouTube
     completo: pantalla completa, subtítulos encendidos en el idioma de la ayuda y su logotipo, que abre el vídeo en
     YouTube en otra pestaña.
  4. Debajo, «Para qué sirve», con un texto corto, de dos o tres frases, de lo que se hace en el módulo (en una pantalla
     del Hub, de lo que trae el Hub siempre), y «En esta pantalla · <pestaña>», marcado «Estás aquí», con el resumen de
     lo que enseña la pestaña en la que se está: corto y entero, sin «Ver más».
  5. «Cómo se hace» trae cada tarea terminada del módulo, agrupada por pestaña, primero las de la pestaña en la que se
     está; en una pantalla del Hub, las de las pantallas del Hub que la persona puede ver, y solo las que hace su rol: a
     un empleado no le sale cómo se activa una app. Cada tarea es una fila plegada que se abre con sus pasos y su «Si
     algo falla», una a la vez. Una tarea con
     vídeo corto lo enseña al abrirse, antes de sus pasos, con el mismo reproductor que el del módulo y en el idioma de
     la persona o, si no lo hay, en español; con varios, uno debajo de otro. Abrir la ayuda o una tarea no pide nada a
     YouTube hasta que se pulsa el vídeo. Con más de ocho tareas, arriba sale «Buscar tareas…», que filtra por el título y los pasos sin mirar acentos ni mayúsculas;
     si nada coincide, dice «Nada coincide con tu búsqueda» y «Borrar búsqueda» vuelve a enseñarlas todas.
  6. «Otras pantallas» trae las demás pestañas del módulo, o las demás pantallas del Hub que la persona puede ver,
     plegadas, cada una con su resumen corto. Un enlace de la ayuda a una pantalla del Hub lleva a ella y cierra la
     ayuda.
  7. «Pregúntale al asistente», los destellos del pie, cierra la ayuda y abre el asistente con la pregunta escrita, sin enviarla: «¿Cómo hago
     esto: <tarea>?» sobre la última tarea que se abrió o, si no se abrió ninguna, «¿Cómo uso <módulo> en
     <pantalla>?»; si ya había algo escrito, la pregunta va debajo. «Cerrar» cierra la ayuda.
Entra: el módulo, o la pantalla del Hub, y la pestaña en la que se está.
Sale: nada: la ayuda solo se lee. Es la parte del manual de uso del módulo, o de las pantallas del Hub, que lee el
cliente, en el idioma de la persona.
Si falla: mientras se lee, la ventana enseña su esqueleto; si no se puede leer, dice «No se ha podido cargar la
ayuda.» y «Reintentar» la vuelve a pedir. La ayuda ya leída se queda guardada hasta que se recarga la página: sin
conexión se vuelve a abrir, también desde otra pestaña del módulo u otra pantalla del Hub, y cada vídeo dice «Sin
conexión: el vídeo no está disponible», con el texto a la vista. Si el manual no está traducido al idioma de la persona,
o su traducción se quedó atrás, la ayuda sale en español.
Implicados: BASE-F92, BASE-F93, PUBLIC-F38 (erplora.com, la ficha pública del módulo con el mismo vídeo), PUBLIC-F23 (erplora.com, la documentación pública del módulo con los mismos vídeos cortos de cada tarea)

### BASE-F116 Leer las novedades de ERPlora
Estado: hecho
Actor: propietario, administrador; por el asistente, cualquiera del negocio
Pantalla: Sistema · Actualizaciones
Pasos:
  1. En la pestaña «Actualizaciones», debajo de la versión y su fecha, sale «Novedades»: lo que ha cambiado
     en ERPlora que el negocio nota, lo más reciente primero. Mientras carga: «Consultando las novedades…».
  2. Cada novedad dice su día, si es algo nuevo, una mejora o un arreglo («Nuevo», «Mejora» o «Arreglo»), un título
     corto y una o dos frases de lo que se puede hacer ahora, tal cual se escribieron. Son notas escritas para el
     negocio, nunca la lista de cambios del código.
  3. Salen las 20 más recientes, sin páginas.
  4. Sin ninguna, dice «Todavía no hay novedades.».
  5. Por el asistente, «¿qué hay de nuevo en ERPlora?» o «¿qué ha cambiado en la última actualización?» las lee igual,
     en el idioma de la persona. Así las lee también quien no administra el negocio, que no tiene Sistema:
     no dicen nada del negocio.
Entra: las novedades de la versión que corre: viajan con ella, así que siempre son las suyas.
Sale: nada guardado: las novedades solo se leen.
Si falla: «No se pudieron cargar las novedades» con «Reintentar»; la versión y su fecha siguen a la vista.
Implicados: BASE-F41, BASE-F39

### BASE-F117 Ver en la campana que el plan tiene una factura sin pagar
Estado: hecho
Actor: propietario, administrador
Pantalla: La campana
Pasos:
  1. erplora.com no consigue cobrar la renovación del plan del negocio y le da sus 7 días de margen (BILLING-F16): el
     negocio sigue funcionando con todo su plan.
  2. La campana de quien administra el negocio sube sin recargar con el aviso urgente «Tu plan de ERPlora tiene una
     factura sin pagar», que llega como tarjeta y se recoge en ella. Su frase dice hasta cuándo: «Págala en
     erplora.com: si no se paga antes del 24 de noviembre de 2026, el negocio se suspende. No se borra nada.», con la
     fecha en el reloj del negocio, y el anillo de la campana se va vaciando en esa última semana.
  3. «Pagar en erplora.com» abre en una pestaña nueva las facturas pendientes de este negocio en erplora.com, donde se
     paga (BILLING-F17). Solo en el navegador: en la app instalada el aviso sale igual, sin el botón, y su frase ya
     dice dónde pagarla.
  4. Si se pasa el plazo y erplora.com todavía no lo ha suspendido, el aviso lo dice en el momento, sin recargar:
     «Págala en erplora.com: su plazo terminó el 24 de noviembre de 2026 y el negocio se puede suspender en cualquier
     momento. No se borra nada.», con el anillo vacío.
  5. Al pagarla, el aviso desaparece en cuanto erplora.com se lo dice al negocio. Si se suspende, el negocio deja de
     abrirse hasta que se pague (BILLING-F16).
Entra: el estado del negocio y el momento en que se suspende, tal como los manda erplora.com en su foto del negocio
(HUBS-F31). El Hub no le pregunta a erplora.com ni cuenta los 7 días por su cuenta.
Sale: nada guardado en el Hub.
Si falla: un responsable o un empleado no ve el aviso. Si la foto no trae el plazo, el aviso sale sin fecha: «Págala en
erplora.com: si no se paga pronto, el negocio se suspende. No se borra nada.». Si no se pueden leer los avisos, la
campana se queda con lo último que supo, como en BASE-F10.
Implicados: BASE-F10, BASE-F11, BILLING-F16 (erplora.com), BILLING-F17 (erplora.com), HUBS-F31 (erplora.com)

### BASE-F118 Abrir una pantalla sin permiso: «Sin acceso» y a quién pedirlo
Estado: hecho
Actor: responsable, empleado
Pantalla: Sin acceso
Pasos:
  1. Abre por su dirección (un enlace, el historial, una pestaña que se quedó abierta o escribiéndola) una pantalla que
     su rol no abre: una entrada de una app que no sale en su menú, como «Reglas» de Impuestos para un empleado, una
     de la plataforma que no sale en su menú lateral, como «Sistema» para quien no administra el negocio, o cualquier
     pantalla que cuelgue de ellas. También la ficha de otra persona en **Empleados** para quien no administra el
     negocio, aunque llegue a ella porque la caja cambió de usuario con la ficha abierta (BASE-F60).
  2. En lugar de la pantalla, en la misma dirección, sale «Sin acceso»: «No tienes acceso a esta pantalla» — «Tu rol en
     este negocio no la abre.». Mientras busca a quién pedirlo: «Buscando quién puede darte acceso…».
  3. Debajo, «Pide acceso a una de estas personas:» y el nombre de cada una, el mismo que en **Empleados › Personal**
     (BASE-F81), con su avatar: quien le puede cambiar el rol en erplora.com (HUBS-F26). Un empleado ve al propietario y a los administradores; un responsable, solo al
     propietario. Solo el nombre: ni el email ni el teléfono. Cuentan también los invitados que aún no han entrado.
  4. «Ir al Inicio» lleva al Inicio.
Entra: la sesión de la persona, que dice qué pantallas de cada app tiene cerradas por su rol y qué permisos tiene,
los que abren cada entrada del menú lateral (las mismas que no salen en sus menús); las personas del negocio con su rol, de la última foto de erplora.com.
Sale: nada.
Si falla: si no se puede saber a quién pedirlo, «No hemos podido saber quién puede darte acceso» — «Pregunta a quien
lleva el negocio o vuelve a intentarlo.» con «Reintentar», y la pantalla sigue diciendo que no tiene acceso. Sin nadie
a quien nombrar: «Pide acceso a quien lleva el negocio.». Si la app entera no se abre en el negocio (apagada o sin su
suscripción), sale su motivo (BASE-F26). El Hub rechaza igual lo que esa pantalla pediría: «Sin acceso» solo ahorra
una pantalla de errores.
Implicados: BASE-F26, HUBS-F26 (erplora.com)

### BASE-F119 Lo que se ve según los permisos de dato
Estado: hecho
Actor: propietario, administrador, encargado, empleado, gestoría
Pantalla: Empleados · Personal, Inicio · Resumen, Ventas · Ventas, Clientes
Pasos:
  1. Además de lo que puede hacer, cada rol dice qué datos delicados ve, con cuatro permisos de dato: ver los costes,
     ver el contacto de los clientes, ver el contacto del equipo y ver los totales del negocio. El propietario, el
     administrador y el encargado tienen los cuatro; el empleado, solo el contacto de los clientes, que necesita
     para atenderlos; la gestoría, solo los totales del negocio.
  2. Quien no tiene un permiso de dato no recibe ese dato por ningún camino: ni en la pantalla, ni por la API, ni en
     lo que contesta el asistente. Donde iría, el dato llega vacío y la pantalla no lo enseña.
  3. En **Empleados › Personal**, la columna «Email» solo sale a quien ve el contacto del equipo. Un empleado no ve
     el email de nadie, tampoco el suyo, ni dentro de un nombre: una cuenta de erplora.com sin nombre sale con lo que
     va antes de la @.
  4. Un panel de Inicio cuya cifra es un dato que la persona no ve no le sale en el tablero ni entre los que puede
     añadir.
  5. Una llave de API ve los datos que ve hoy quien la creó: una llave del propietario o de un
     administrador, que los ven todos, lee y escribe el coste de un producto como antes.
  6. Los totales del negocio son las cifras de todo el negocio, más allá de lo que hace cada uno: con las ventas de
     todos, las cifras de **Ventas** y sus paneles de Inicio son las del negocio entero; sin ellos, las de las ventas
     de la persona. En **Clientes**, «Ingresos» solo sale a quien los ve.
Entra: el rol de la persona en este negocio.
Sale: nada guardado.
Si falla: una petición por la API o al asistente que filtra u ordena por un dato que la persona no ve se rechaza como si
no tuviera permiso, sin hacer nada.
Implicados: BASE-F06, BASE-F07, BASE-F81, BASE-F82, BASE-F86, BASE-F125, SALE-F28, CUSTOMER-F31

### BASE-F125 Una llave deja de servir si su creador ya no puede
Estado: hecho
Actor: API (otro programa), propietario, administrador
Pantalla: ninguna (se ve en lo que la API contesta al otro programa)
Pasos:
  1. Cada llave recuerda quién la creó. Una llave creada antes de que se guardara pasa a nombre del propietario del
     negocio con la siguiente foto de erplora.com, que llega como mucho cada noche; hasta entonces puede lo mismo que
     el propietario, como antes.
  2. Una llave nunca hace más que quien la creó, con lo que esa persona puede hoy en el negocio: abre una operación
     solo si su creador tiene su permiso; recibe un dato delicado (los costes, el contacto, los totales del negocio)
     solo si su creador lo ve, y si no le llega vacío (BASE-F119); en lo que tiene dueño (las ventas, las cajas, las
     facturas, las citas, las comisiones, las tareas, las jornadas de Control horario, las propinas) lee todo solo si
     su creador lo ve todo, y si no, solo lo de su creador, que es también lo que la llave llama «lo mío»; y dentro
     de la app que abre cambia lo que su creador puede cambiar (la tarea de otra persona, solo si su creador puede).
     Lo que crea o firma es de su creador: la tarea que crea es de quien la creó y la vuelve a abrir, y una jornada
     que corrige queda corregida por esa persona, nunca por el sistema.
     Lo que la operación que abre lee por dentro de otra app (vender un artículo por su línea lee su ficha de
     Inventario) lo lee si su creador puede leerlo, como en pantalla, y solo ahí: no le abre las llamadas de esa app
     ni le deja cambiar nada en ella. Al dar una cita o atender a una clienta, la llave sigue del lado de la clienta,
     como hasta hoy.
  3. Si a quien la creó le cambian el rol en erplora.com y pierde un permiso, la llave lo pierde a la vez, sin
     tocarla: lo que lo necesita contesta 403 `permission_denied`, y el dato que ya no ve llega vacío.
  4. Si quien la creó deja el negocio, la llave deja de abrir nada: cada petición contesta 403
     `base.api_key_owner_gone`, «Quien creó esta API key ya no está en el negocio. Crea una nueva.». La llave sigue
     en **Empleados › API keys**: quien lleva el negocio la revoca (BASE-F88) y crea otra (BASE-F86).
Entra: la llave con la que llama el otro programa y el rol de hoy de quien la creó, de la última foto de erplora.com.
Sale: nada guardado.
Si falla: el 403 dice si a quien la creó le falta el permiso (`permission_denied`) o si ya no está en el negocio
(`base.api_key_owner_gone`); lo demás que rechaza una llave no cambia: lo que la propia llave no puede hacer, 403
`base.api_key_scope`, y pasada de sus peticiones por minuto, 429 `base.api_key_rate_limited`.
Implicados: BASE-F86, BASE-F88, BASE-F89, BASE-F119, HUBS-F26 (erplora.com)

### BASE-F120 Arrancar ERPlora al iniciar sesión en el ordenador
Estado: hecho
Actor: propietario, administrador, responsable, empleado
Pantalla: Ajustes · General
Operaciones: ninguna
Pasos:
  1. En la app de ERPlora de un ordenador, **Ajustes › General** lleva en «Este dispositivo» el interruptor
     «Arrancar al iniciar sesión» («Abre ERPlora al iniciar sesión en este ordenador, para que los tiques siempre
     tengan dónde imprimirse.»), apagado de fábrica. En un navegador y en la app de Android no sale.
  2. Al moverlo, el Hub se lo pide a la app, que lo apunta en el sistema y vuelve a leer qué dice;
     mientras tanto, el interruptor espera.
  3. El interruptor queda donde dice el sistema, no donde se movió.
Entra: el interruptor, en el propio ordenador.
Sale: el arranque del sistema de este ordenador, no del negocio. En el Hub no se guarda nada.
Si falla: debajo, «No se pudo cambiar el ajuste de arranque al iniciar sesión.», y el interruptor vuelve a lo que
dice el sistema. Una app anterior a esta orden no lo enseña.
Implicados: HUB_APP-F27 (ERPlora/app), BASE-F62

### BASE-F126 Encender o apagar el acceso de soporte de ERPlora
Estado: hecho
Actor: propietario, administrador, personal de soporte de ERPlora
Pantalla: Ajustes · General, la página «Este negocio no deja entrar a soporte»
Pasos:
  1. Cuando el negocio quiere que el personal de soporte de ERPlora entre para ayudarle a configurarlo (cargar los
     productos, ajustar sus apps), el propietario o un administrador enciende «Dejar entrar al soporte de ERPlora» en
     la tarjeta «Acceso de soporte», la última de Ajustes › General. Viene apagado. También se enciende y se apaga por
     la API o pidiéndoselo al asistente, que lo confirma antes de cambiarlo.
  2. El cambio se guarda al instante, con quién lo hizo y cuándo, y lo confirma un aviso: «Acceso de soporte
     encendido: el soporte de ERPlora puede entrar.» o «Acceso de soporte apagado: el soporte de ERPlora ya no puede
     entrar.». No caduca: sigue encendido hasta que alguien del negocio lo apaga, porque una puesta en marcha puede
     durar varios días.
  3. Cualquiera del negocio ve en la tarjeta si está encendido, quién lo cambió por última vez y cuándo («Último
     cambio: Ana, 24/11/2026, 10:30.») y, en «Últimas entradas de soporte», las 10 últimas entradas de soporte (quién y
     cuándo; una cuenta de soporte sin nombre, por lo que va antes de la @ de su correo), la más reciente primero;
     lo mismo da la API. Mientras nadie de soporte haya entrado, dice «Nadie del
     soporte de ERPlora ha entrado todavía.». A quien no administra el negocio el interruptor le sale desactivado, con
     «Solo quien administra el negocio puede cambiarlo.».
  4. Con el acceso encendido, una persona del soporte de ERPlora entra en el negocio con «Entrar como soporte», en el
     admin de erplora.com, con su propia cuenta, y llega como un administrador: puede hacer
     todo menos lo que solo hace el propietario (comprar para el negocio, reiniciarlo, sus copias). No sale en Empleados
     ni entre quienes pueden dar acceso, no entra en las cajas con PIN ni con tarjeta, no ocupa plaza ni cuenta en el
     uso del plan y su navegador no se queda como dispositivo del negocio: ni cierra la sesión de otro dispositivo ni se
     la cierra la entrada de otro. Cada entrada se suma al momento a la lista de las últimas entradas, y lo
     que hace queda a su nombre en los registros.
  5. Con el acceso apagado no entra: ve «Este negocio no deja entrar a soporte» — «El propietario o un administrador
     de este negocio tiene que encender el acceso de soporte de ERPlora para que puedas entrar. Pídeselo y vuelve a
     intentarlo.» con «Volver a intentarlo».
  6. Cuando alguien del negocio lo apaga, las sesiones de soporte abiertas en el negocio se cierran al momento y lo
     que tienen abierto se entera; las del resto del equipo siguen.
Entra: encendido o apagado; la cuenta de soporte que comprueba erplora.com.
Sale: el ajuste del negocio, con quién lo cambió y cuándo. Evento `base.support_access.changed`. Cada entrada de
soporte, con quién y cuándo. Evento `base.support_access.entered`.
Si falla: a quien no administra el negocio se le rechaza el cambio y el ajuste se queda como
estaba; al consultarlo, le sale que no puede cambiarlo. Si el cambio no se puede guardar, debajo sale «No se pudo
guardar el cambio.» y el interruptor vuelve a lo guardado; si la tarjeta no puede leer el ajuste, «No se pudo cargar
el acceso de soporte.» con «Reintentar». Con el acceso apagado, soporte no abre sesión ni deja entrada (la página del
paso 5).
Implicados: BASE-F52, BASE-F57, BASE-F97, BASE-F100, HUBS-F38 (erplora.com)

## Para quien lo mantiene

- **Permisos de dato** (BASE-F119; `base/sensitive.py`, `base/visibility.py`, `live.sensitive`): un campo de un
  esquema se marca con `Field(json_schema_extra=COSTS)` (o `CUSTOMER_CONTACT`, `TEAM_CONTACT`, `BUSINESS_TOTALS`) y, en
  una respuesta, admite nulo (`live.E026`). live lo pone a nulo a quien no tiene el permiso en `Operation.__call__`,
  también cuando una operación corre dentro de otra: un cálculo con costes los lee por su propia puerta, nunca llamando
  a otra operación con el contexto de la persona. Una entrada que rellena un campo marcado (un filtro, el orden) se
  rechaza con 403 `permission_denied`. Un panel de Inicio no sale a quien no tiene el permiso de un campo marcado que
  lee su `map` (`visibility.widget_open`). `tests/test_guardrails_sensitive.py` exige la marca en todo campo de
  respuesta con nombre de coste, contacto o sueldo, o su entrada en `UNMARKED` con su motivo (la lista solo encoge), y
  la misma marca en el filtro o el orden de una lectura que lo nombra. Una lectura de cifras (`stats`, `summary`,
  `report`, `by_staff`… o en un módulo `figures`) marca sus importes (`BUSINESS_TOTALS` los de todo el negocio) o está
  en `UNMARKED_FIGURES` con su motivo: las de Ventas suman con `Owned.counted`, que ya cuenta solo lo propio a quien
  no tiene los totales.
- **Dominio propio de un negocio** (BASE-F110, HUBS-F17, PLAN-SAAS §37 punto 2; `base/custom_domains.py`,
  `base.middleware.CustomDomainMiddleware`): `ALLOWED_HOSTS` no cambia. El SaaS nombra el dominio en la foto
  (`custom_domain`: minúsculas, sin puerto, sin punto final, en su forma ASCII; `null`, vacío o ausente, ninguno, porque la
  foto es entera), que lo guarda en `Hub.custom_domain`, y nunca se le pregunta por petición. Cada proceso guarda en memoria qué
  dominio es de quién y lo relee cada 30 s (al momento en el proceso que aplicó la foto): un host desconocido sigue siendo
  el 400 de `CommonMiddleware` **sin una sola lectura** y sin línea en el registro (hub#817: `django.security.DisallowedHost`
  va a un `NullHandler` en `LOGGING`; el 400 queda en la línea de acceso de daphne y cualquier otro `django.security` sigue
  en ERROR; `config/tests/test_security_logging.py`), y uno de los hosts del Hub ni pregunta. Un host conocido se
  responde en ese middleware, antes de `CommonMiddleware`, y no sigue por la cadena: `/` (la web, `base.public_home`),
  `/p/media/<su id>/` (sus imágenes públicas) y `/.well-known/erplora-hub` (la sonda del SaaS: `{"hub_id": …}`, sin lectura);
  cualquier otra ruta es 404 sin lectura, `/api` con su sobre, y nunca se lee la sesión. La página y sus imágenes releen la
  fila del negocio, como cualquier otro host: `base/tenancy/connections.py` necesita fresco dónde está su base de datos y
  una fila vieja devolvería el alias a un servidor anterior a una mudanza; esa lectura se hace una vez, y la página lee lo
  mismo que en su dirección. Un dominio que nombran dos negocios (se está moviendo entre ellos: sus dos fotos llegan en
  cualquier orden) no es de nadie hasta que el que lo deja manda la suya: se avisa con `base.custom_domain_taken`, no se
  rechaza ninguna foto y nunca se sirve la web equivocada. `custom_domains.served_on(hub)` dice en qué dominio abre la
  puerta la web de un negocio ahora (el de su fila, si el mapa se lo da a él), y es lo que su página nombra como
  dirección principal (WEBSITE-F10, hub#818).
- **Orden de una lista** (`base/ordering.py`): `list_order(*columnas, descending=…,
  nulls_last=…)` devuelve lo que necesita `order_by`, con todas las columnas y después el `id` en la dirección de la
  lista: la descendente es la ascendente leída al revés, empates incluidos, y las páginas ni repiten ni pierden filas.
  `list_order_for(sort, *desempates, columns=…, nulls_last=…)` es lo mismo para un `sort` que dice su dirección con un
  «-» delante, y `columns` dice qué columnas ordena cuando no es la de su nombre. Una columna puede ser una expresión
  (`Lower("name")`), y la nombrada dos veces cuenta donde aparece primero. Una app no escribe su propia copia; solo
  Facturación y Verifactu conservan la suya, en zona fiscal validada (hub#789). Sus pruebas por lista usan
  `base/tests/ordering.py`.
- Las tres consultas vivas del Inicio son de `base/queries/`, con permiso `base.view_home` y ruta ninja en
  `base/api/home.py` (`GET /api/home/setup`, `/home/widgets`, `/home/bell`): `base.setup.status` (también
  herramienta del asistente), `base.widget.list` y `base.bell.counters`. Las reglas puras viven en
  `base/home/` (sin ORM).
- Punto de extensión: cada módulo declara en su `LiveAppConfig` `setup` (`SetupStep`), `widgets`
  (`Widget`) y `bell` (`BellCounter`), dataclasses de `live.meta` comprobadas por `live.checks`
  (E009–E016). Cada consulta que nombran es un `kind="query"` de la propia app; base la ejecuta como la
  persona (`run_hook`).
- Un panel por fila: un módulo marca en `widget_rows` de su `LiveAppConfig` (clave del panel → consulta propia) uno de
  sus `widgets` que sale una vez por cada fila de esa consulta (`base/home/widgets.py`): el `id` de la fila cierra su
  clave (`<app>.<panel>.<id>`), su `title` es el título y la fila entera son las props de su `component`
  (`WidgetPanel.vue` pasa los `params` de un panel de componente como props). Sin el permiso del panel la consulta no
  se pide; si falla, esos paneles no salen y se anota en el log. Informes lo usa para los bloques puestos en Inicio
  (REPORTS-F13). La elección del tablero de este navegador vive en `base/frontend/lib/home-board.ts`, que comparten el
  Inicio y la pantalla que pone un panel en él (`addToBoard`), así que un Inicio ya abierto lo pinta sin recargar.
- País: un paso con `countries` solo sale en un hub de esos países (`home.setup_steps.applies_to_country`); el país del hub
  se lee con `base.business.country_or_market`, la única lectura de la plataforma: sin país (una demo, el hub de
  ERPlora sin fila) es `MARKET_COUNTRY`, España, el mercado de ERPlora, como lo cuenta VeriFactu
  (`queries.outside_spain` la usa), hub#682.
- Nivel: ⛔ `legal` para `LEGAL_STEPS` (`invoice.business_identity`) y, donde la primera fila de su propia
  consulta dice que el hub presenta en producción, para `LEGAL_IN_PRODUCTION` (`verifactu.sending_route`, con
  `environment` de `verifactu.config.get`: sin vía lista en producción se rechaza toda venta; en pruebas se vende
  sin ella y sigue `functional`, gh:hub#1726); si no, `required` → `functional` y si no `recommended`. Un ⛔ (o un
  paso de `LEGAL_IN_PRODUCTION`) cuya consulta la persona no puede leer se evalúa como sistema (`system_context`) y,
  si sale ⛔ pendiente, `actionable: false`; si no es ⛔, se omite como cualquier otro paso. Un paso cuya consulta
  falla se omite y se anota en el log.
- Pasos de plataforma (solo con `base.administer_hub`): `base.apps` (orden 10; `unavailable` si no hay
  ninguna app de negocio en el catálogo) y `base.team` (orden 80; hecho con dos personas activas).
- `base/live.py`: cada consulta se re-ejecuta tras los eventos de `refresh_on` de su gancho más
  `base.hub.state_applied` (la foto del SaaS puede encender o apagar apps). Escribir en el hub B no avisa
  al A (test de dos hubs en `base/tests/test_queries_home.py`).
- Campana por reloj: un contador cuya cifra cambia porque pasa el
  tiempo, sin evento (un trabajo que lleva un minuto en cola sin dispositivo vivo), lo dice su módulo en
  `bell_refresh_every` de su `LiveAppConfig` (clave del contador → segundos; la forma de `scheduled_tasks` y
  `approvals`, que también lee y comprueba `base`). `base.E007` (`base/home/bell_counters.py`) exige claves de su propio `bell` y
  segundos enteros desde `MIN_BELL_REFRESH_SECONDS` (30). `base.bell.counters` devuelve
  `refresh_every`, el menor de los contadores que la persona puede ver de las apps encendidas (también a cero: es el
  tiempo el que los sube), y `base/frontend/lib/bell-counters.ts` vuelve a leer `GET /api/home/bell` cada tantos
  segundos mientras la página está a la vista; una lectura más vieja que un resultado vivo llegado mientras tanto se
  descarta, y una que falla deja lo último. Sin `refresh_every`, la campana solo se mueve por eventos. Tests:
  `test_bell_counters.py`, `test_queries_home_bell.py` y `bell-counters.test.ts`.
- El centro de avisos: la campana, la tarjeta de llegada y el panel son de `@erplora/ui` y los monta el shell; el Hub
  solo le da su fuente, `useHubActionNotices` (`base/frontend/lib/action-notices.ts`), en `actionNotices` de
  `createShell`. Cada contador de `base.bell.counters` por encima de cero es un aviso con lo que dice el servidor
  (`id` = su `key`, su icono, su gravedad, su `title` como fila y titular, su `body`, su número, su plazo `due` y una
  acción con su `action_label` a su `route`, sin acción si el Hub no tiene esa pantalla; una `route` que es una
  dirección de otro sitio, `http(s)://…`, es un enlace fuera del Hub y solo sale en el navegador), y `base.setup.status` da
  `base.blocking`, urgente, mientras queda un ⛔ pendiente (`blockingItems` de `lib/home.ts`): «Configurar» a los dos
  primeros pasos que la persona puede hacer, o «Esto lo tiene que configurar un administrador.» si no puede ninguno.
  La pantalla no pone palabras a un contador. La hoja
  de cobro del TPV (`CheckoutSheet.vue`) retiene las tarjetas mientras está abierta (`useQuietActionNotices`).
  Tests: `action-notices.test.ts`, `frontend/main.chrome.test.ts`, `CheckoutSheet.test.ts`; e2e
  `tests/e2e/base-action-center.spec.ts`.
- Lo que dice cada contador de la campana: su `BellCounter` (`live.meta`) declara, todo opcional, la gravedad
  (`severity`: `danger`, `warning` o `info`), el titular (`title`), la frase con la consecuencia (`body`) y el texto del
  botón (`action_label`), textos traducibles rellenados con `%(count)d` y `%(label)s` (el plural, con
  `ngettext_lazy(…, "count")`), y `due`, el campo de la primera fila de su consulta con el plazo (Citas declara
  `earliest`, el comienzo de la cita pendiente más próxima). Una fila que sabe por qué esta vez trae su propia frase en
  `body`, ya en el idioma de la persona, y manda sobre la declarada (Impresión dice así que la impresora no contesta, en
  vez de pedir que se abra la app de ERPlora). `base/bell.py` es el único sitio de los valores por
  defecto (atención, «{etiqueta} ({número})», sin frase, «Abrir» y el icono de la campana) y de los dos contadores
  de la plataforma (`FAILED_EVENTS`, urgente, y `PLAN_LIMITS`); `base.bell.counters` los devuelve en el idioma de la
  persona, y un plazo que no es una fecha y hora ISO deja el contador fuera, como un número que no es entero.
  `live.E024` comprueba la gravedad, los textos y que `due` nombre un campo de la respuesta. El esquema vive en
  `base/schemas/bell.py` y sus tipos en `frontend/generated/operation-types/base.ts`. Tests: `test_bell.py` (también que cada
  contador de los módulos dice sus palabras en inglés y en español y que los tipos siguen al esquema),
  `test_queries_home_bell.py` y los de cada app (`test_integration_home.py` de Citas e Impresión, `test_home_hooks.py`
  de WhatsApp).
- Factura del plan sin pagar (BASE-F117): `base/unpaid_plan.py` da a quien administra el negocio la fila
  `base.payment_pending` de `base.bell.counters` mientras la foto de erplora.com guardada en `Hub.state` dice
  `status: past_due`; su plazo es `suspends_on` de la misma foto, tal cual (el Hub no cuenta los 7 días), y uno que no
  es un instante con zona se queda sin fecha y se anota en el log como `base.unpaid_plan_bad_deadline`. La frase,
  con la fecha en la zona del negocio, cambia cuando el plazo pasa: `refresh_every` pide leer otra vez la campana en
  ese momento (entre 30 s y un día, o antes si una app lo pide). Su `route` son las facturas pendientes del negocio
  en erplora.com (`/dashboard/billing/invoices?business=<id>&status=open`). La foto aplicada
  (`base.hub.state_applied`) ya vuelve a calcular la campana: el aviso llega y se va sin recargar. Tests:
  `test_unpaid_plan.py` y `action-notices.test.ts`.
- Presencia del dispositivo que imprime (misma tarea): la app que
  lleva los dispositivos declara en su `LiveAppConfig` `print_presence`, el nombre de una orden suya cuya entrada lleva
  `device`; `/ws/print` (`base/ws_print/`) la ejecuta con el contexto del dispositivo en su `hello` y en cada `beat`
  mientras imprime para alguna impresora, como mucho una vez cada `PRESENCE_SECONDS` (15 s, medio latido). Si falla,
  se anota en el log y el socket sigue (contesta el latido y sigue sacando trabajos). `base.E006` comprueba al arrancar
  que es una orden de la propia app, con `device`, y que solo una app la declara. Sin declarar, el socket no avisa a
  nadie. Tests: `base/tests/test_ws_print_presence.py`.
- Un panel con `operation` viva (está en un `live.py`) se sigue con `useLive`; si no, se pide una vez
  (`live` en `WidgetOut`). Un panel con `component` monta `apps/<app>/frontend/components/<Nombre>.vue`, que carga
  `frontend/lib/app-components.ts`, la única puerta de `base/frontend` hacia `apps/` (`platform-boundary.test.ts`).
- Tarjetas de Sistema (hub#683, BASE-F39): una app declara en su `LiveAppConfig` `system_cards`, una lista de
  `{"key", "component"}` y, si no la ve todo el mundo, `"permission"`. `base.E015` (`base/home/system_cards.py`) comprueba al arrancar
  que cada clave es única, que el componente es un nombre (nunca una ruta) con su fichero en
  `apps/<app>/frontend/components/` y que el permiso es de la app. `base.system.cards` (viva: la foto y
  encender o apagar una app la re-ejecutan; `GET /api/system/cards`) lista las de las apps encendidas que la persona
  puede ver, y `SystemAppCards.vue` las monta al final de «Uso y plan».
- Los avisos del dispositivo en Sistema (BASE-F133): `SystemDeviceNotices.vue`, que `SystemPage.vue` monta solo con el
  puente de la app instalada (`nativeBridge()`). Lee y pide con `noticesAllowed`, `askNoticesAgain` y `openAppSettings`
  de `@erplora/ui/shell` (las órdenes `check_permissions`, `request_permissions` y `open_app_settings` del plugin
  `erplora-android`), y sale solo si `base.notice.list` trae algún `sources` para la persona. La prueba e2e
  `tests/e2e/base-system-device-notices.spec.ts` simula el puente de la app.
  Lo que dice una tarjeta es de su app. Las puertas de erplora.com a la app de ERPlora de cada sistema
  (`/app/download/<windows|linux|android>/`) van en `hub-home.app_downloads` (`base/spa.py`) para cualquier sesión, y
  `lib/app-downloads.ts` las ofrece solo en un navegador. Tests: `test_system_cards.py`, `test_queries_home.py`, `test_spa.py`,
  `SystemAppCards.test.ts` y `app-downloads.test.ts`.
- La fila de salud del Inicio (hub#573, BASE-F02): una app declara en su `LiveAppConfig` `health`, un diccionario con
  `operation` (una consulta suya cuya primera fila dice `state`: `ok`, `no_signal` o `not_configured`), `params`, el
  `permission` que hace falta para verla, `route` y `action` (dónde se arregla y con qué texto) y `titles`, el texto
  traducible de cada estado y de `unknown`. `base.E021` (`base/home_health.py`) comprueba al arrancar que la consulta
  existe y su salida tiene `state`, que el permiso es de la app, que la ruta empieza por `/` y que hay un título por
  estado, ni uno más. `base.health.list` (`GET /api/home/health`, en `base/api_home_health.py`, que monta
  `config/api.py`; no es herramienta del asistente) ejecuta la consulta de cada app encendida como la persona, solo
  para quien tiene `base.administer_hub` (para el resto, lista vacía: el Inicio la pide para todos) y solo de las apps
  cuyo permiso tiene. Devuelve `{key, app, state, title, action, route}`; `action` y `route` solo con `no_signal` o
  `not_configured`. Si la consulta falla o contesta un estado que no conoce, `unknown` con el título de la app y sin
  acción, y se anota en el log. No es viva: cambia con el paso del tiempo, sin evento. Impresión la declara con
  `printing.device.health` de los tiques, la misma lectura que tiene la tarjeta «Tu impresora»; la Bandeja de WhatsApp,
  con `whatsapp_inbox.channel.health` (el estado del número de la foto de erplora.com). En pantalla la pinta
  `components/HomeHealthRow.vue`, bajo el saludo, solo si la sesión tiene `base.administer_hub` (si no, ni la pide),
  y la vuelve a pedir cuando la ruta vuelve al Inicio: en la pila de Ionic la página sigue montada mientras se va a
  otra pantalla, y `onIonViewWillEnter` solo llega a la página, no a sus piezas. Una lectura que falla quita la de
  antes, que podría decir «lista» cuando ya no lo está. Los colores e iconos de cada estado son `HEALTH_PILLS`
  (`lib/home-health.ts`), los mismos que usa «Tu impresora». Tests: `test_home_health.py`, `test_queries_health.py`,
  `test_api_health.py` (también el tipo `HomeHealthItem` de `operations/home.ts` contra el esquema),
  `apps/printing/tests/test_integration_home_health.py`, `apps/whatsapp_inbox/tests/test_integration_home_health.py`,
  `HomeHealthRow.test.ts`, `home-health.test.ts` y `tests/e2e/home-health.spec.ts`.
- Apps obligatorias por país (hub#997, BASE-F01): una app declara en su `LiveAppConfig`
  `mandatory = {"countries": "all" | ["ES", …], "platform_turns_on": bool}`: dónde tiene que estar encendida y si la
  plataforma puede encenderla sola al alta (Impuestos: `"all"`, sí; VeriFactu: `["ES"]`, nunca, porque ata al negocio
  con la AEAT). `base.E016` (`base/home/mandatory_apps.py`) comprueba al arrancar la forma: `"all"` o códigos ISO 3166-1 alfa-2 en
  mayúsculas sin repetir (nunca una lista vacía, que leería «en ninguno» o «en todos») y `platform_turns_on`
  booleano. `base` la lee con `getattr` sin nombrar ninguna app: `home.mandatory_apps.mandatory_steps` da un paso `base.mandatory.<app>`
  (nivel `functional`, orden 15, ruta `/apps#all`, el icono con que el shell pinta la app: el de su primera entrada de
  menú, `home.shown_modules.shell_icon`, nunca el de la tienda, que `HubIcon` rechazaría) por cada una obligatoria en el país del negocio
  (`country_or_market`: sin país, España) que no está encendida, solo a quien tiene `base.administer_hub`, dentro de
  `base.setup.status`, que ya se re-ejecuta al encender o apagar una app (`APP_EVENTS`). Mientras se crean sus tablas
  (`creating`) el paso sigue: todavía no está encendida. Tests:
  `test_mandatory_apps.py` y `test_queries_home.py` (con apps de paja), `apps/verifactu/tests/test_mandatory_in_spain.py` (dos
  hubs reales) y `apps/tax/tests/test_apps.py`.
  Una vez encendida no se apaga en ese país (hub#997, parte 2; BASE-F14, F16, F23 y F25): `activation.mandatory_on`
  da las obligatorias del país que están `on` (no `creating` ni `failed`, que aún no atan y se pueden dejar), que
  `activation.disabling` nunca apaga en cascada (ni lo que necesitan: siguen queriéndolo) y a las que
  `activation.refusals` da el motivo de `base` (`MANDATORY_OFF`, con el nombre de la app y el del país en el idioma
  de quien pregunta) cuando la app no da uno propio (VeriFactu da el suyo, VERIFACTU-F32). `base.app.disable` y
  `base.app.list` leen el país de la fila del negocio (`Hub.country`); `queries.apps.app_off_refusal` pone el motivo
  propio de la app por delante del de las que la necesitan, porque desactivarlas no la apagaría. `base.app.list` trae
  `mandatory` por app y `country_name` (CLDR, `business.country_name`), y Apps pinta «Obligatoria en {país}» con un
  `StatusPill` de `@erplora/ui` junto al estado. Lo que se va o llega con una app lo dice cada fila de `base.app.list`
  (`along_said`, de `base/app_switch.py`, la misma frase que la tarjeta del asistente), que deja fuera la obligatoria
  encendida. Tests: `test_activation.py` (las reglas), `test_app_activation.py` (409, cascada y dos hubs reales),
  `test_app_switch.py`, `test_assistant_app_cascade.py`, `test_queries_apps.py`,
  `apps/verifactu/tests/test_app_disable.py`, `pages/AppsPage.test.ts` y las e2e
  `tests/e2e/base-app-activation.spec.ts` y `tests/e2e/base-assistant-app-card.spec.ts`.
  Al alta nacen encendidas (hub#997, parte 3; BASE-F63, F14, F01): `activation.born_on(país)` da las obligatorias del
  país que dicen `platform_turns_on`, y `activation.born_apps(país)` les suma lo que necesitan. `provision._prepare` hace
  sus tablas en `migrating` (junto a las del vertical) y, en `seeding`, tras la semilla y antes de la foto del SaaS
  (cuyos bloques son de las apps encendidas), `services.turn_on_born_apps` escribe todas las filas del negocio: esas
  `on` y sin elegir (no gastan `max_apps`), las demás `off`, y olvida lo que la caché guardaba de sus apps. Si la semilla
  ya escribió filas (los hubs locales `a` y `b`, todo encendido) o la preparación se repite, no toca nada. Una demo
  nace igual (sin país: España). Los hubs que ya existían no cambian. «Tus apps» (`queries.home._platform_steps`) no cuenta
  las de `born_apps`: con ellas solas el TPV no vende nada. Tests: `test_activation.py`, `test_queries_home.py` (con
  apps de paja), `base/tenancy/tests/test_provision_apps.py` (dos BD reales: España, Portugal, sin país, una demo, dos
  negocios a la vez y una app de paja obligatoria solo en Portugal), `apps/tax/tests/test_apps.py` y la e2e
  `tests/e2e/base-sign-up-taxes-on.spec.ts`.
- Un panel `chart` cuyas etiquetas son días (`YYYY-MM-DD`: día civil de negocio, sin zona) los nombra con
  `Intl` en UTC, nunca con `new Date(<día>)` en la zona del navegador (`isoDay` y `formatDay` de
  `base/frontend/lib/home-dates.ts`): una semana, por su día de la semana corto (`vie`); una serie más larga, por su
  fecha (`17 oct`); una etiqueta que no es un día se queda tal cual. Encima de las barras salen el día entero y el
  importe (`options.format`) de la barra elegida: la última hasta que se toca o enfoca otra (`tests/e2e/fix-hub-home-chart-iso-day-labels.spec.ts`).
- Un panel `bar-list` cuyo `map` declara `color` pinta cada barra con el color de su fila (`color: row[map.color]`), solo si es un hex `#rgb` o `#rrggbb` (`HEX_COLOR` de `base/frontend/lib/home-panels.ts`):
  lo teclea una persona y va al estilo de la barra, así que cualquier otra cosa (un nombre CSS, `var(…)`, `url(…)`)
  pinta como sin `map.color`. Una barra negativa no lleva color: su rojo gana, porque una alarma pesa más que la
  categoría (las barras de datos de Excel con su relleno de negativo, el formato condicional de Power BI sobre los
  colores de categoría, los umbrales de Grafana sobre su color fijo).
  Un color claro casi no se ve sobre la pista gris: el contraste es el del color que eligió quien lo tecleó. Un
  `chart` no pinta `map.color`.
- Un panel `timeline` dice cuándo pasó cada entrada con `formatMoment` de `base/frontend/lib/home-dates.ts` (`Intl`, en
  la zona del dispositivo: el Hub aún no tiene la del negocio en el navegador, gh:hub#1212): de hoy, la hora sola;
  de ayer, la palabra de `Intl.RelativeTimeFormat` y la hora; antes, la fecha corta y la hora (con el año si es de
  otro). Un día civil `YYYY-MM-DD` dice hoy, ayer o su fecha, en UTC y sin hora; lo que no es un ISO se pinta tal
  cual y fuera de `<time>`. Cada entrada va en un `<time>` con el ISO del servidor en `datetime` y la fecha entera
  (`formatDateTime` de `@erplora/ui`) en `title`; el panel relee la hora cada minuto (solo un `timeline`, y lo
  para al desmontarse) para pasar lo de hoy a ayer a medianoche
  (`tests/e2e/fix-hub-home-timeline-raw-utc-time.spec.ts`).
- `demo` (módulo no listado) sale en el menú, en «Mis apps» y con su ejemplo en el Inicio solo con
  `SHOW_UNLISTED_MODULES` (por defecto, `DEBUG`) o en un hub de demo (`Hub.is_demo`); nunca en el de un cliente.
  Una sola regla, `base.home.shown_modules.shown_modules`, para `base.session.me` y los ganchos del Inicio.
- Cada entrada del menú de un módulo (`Nav` de su `apps.py`) declara el permiso que la abre (`permission`, uno de los
  del propio módulo; `live.E025` lo exige). `base.session.me` lleva en `menu` solo las entradas abiertas a la persona y
  solo los módulos con alguna (`_can_see` de `base/queries/apps.py`), y «Mis apps» (`useMyApps` de `@erplora/ui`) sale
  de ese menú; la primera entrada abierta es la que abre una baldosa y el «Abrir» de Apps. `apps` sigue listando todo
  módulo del que la persona tiene algún permiso (`_may_use`): otras pantallas leen de ahí si una app está encendida,
  como el TPV con Suplementos y Menús, que un empleado usa sin abrir esas apps. Toda ruta con sesión de
  `apps/<id>/frontend/routes.ts` cuelga de una entrada de su app (el prefijo de `path` más largo), salvo las de fondo
  (`meta.background`) y las de solo desarrollo; lo comprueba `tests/test_guardrails_navigation.py`, y por eso los
  ajustes de cada app son una entrada más (`settings`, con el permiso que los guarda).
- Qué abre cada rol (skill `market-decision`, 2026-11-21): una entrada de trabajo diario se abre con el permiso que
  usa quien atiende (vender, cobrar, la caja, las mesas, la cocina, las reservas, la agenda, los clientes, fichar);
  una de configurar (ajustes, catálogos de estaciones, zonas, mesas, grupos, etiquetas y campos, series y emisor,
  franjas de reservas) y las apps de configurar el negocio (Impuestos, Tarifas, Suplementos, Menús y combos,
  Horarios, VeriFactu e Impresión) se abren con el permiso que las cambia, no con el de leer que necesita
  el TPV. Página web se abre con el de verla (`website.view`), que solo tienen el propietario, el administrador y el
  responsable: este comparte su dirección y su QR sin el editor (WEBSITE-F09). Automatizaciones se abre con `flow.answer`: ahí contesta cada persona lo que le pregunta una automatización
  (FLOW-F29).

  | Producto | Qué abre el rol más bajo | Fuente |
  |---|---|---|
  | Square | El nivel «Standard» es para cobrar en el TPV (cajeros, baristas, sala); el resto se da permiso a permiso | https://square.com/help/us/en/article/6455-setting-up-your-employees-with-square-for-retail |
  | Toast | El puesto de camarero lleva solo «POS Access»; el de cajero, además, el cajón; la trastienda es aparte | https://doc.toasttab.com/doc/platformguide/adminExampleConfigurationForEnterprises.html |
  | Lightspeed | Roles por zona (TPV y trastienda); solo el administrador crea y cambia roles | https://o-series-support.lightspeedhq.com/hc/en-us/sections/30076369973787-User-and-staff-management |
  | Odoo | El usuario del TPV cobra y lleva la caja, sin informes ni configuración; una app sin derecho no sale en su menú | https://www.odoo.com/blog/business-hacks-1/point-of-sale-user-access-rights-1808 |
  | Fresha | La agenda: solo la suya o la de todo el equipo, según su rol | https://www.fresha.com/help-center/knowledge-base/team/100687-create-permission-roles |
  | Shopify POS | Rol por defecto «Associate», ajustable; la configuración del canal es de quien gestiona | https://help.shopify.com/en/manual/sell-in-person/shopify-pos/staff-management/pos-roles |
  | Clover | El empleado ficha, vende y cobra; lo demás lo activa el propietario | https://www.stitchflow.com/user-management/clover/manual |
  | Business Central | El menú de cada persona sale de su perfil y de sus permisos | https://learn.microsoft.com/en-us/training/modules/users-security-dynamics-365-business-central/5-understand |
  | Booksy | El profesional básico ve y reserva solo en su agenda | https://support.booksy.com/hc/en-ie/articles/16535688940946-How-do-I-manage-staff-permissions |
- `base/spa.py` incrusta `hub-home` (`name` del registro y `plan_url` =
  `SAAS_URL/dashboard/store/plans?business=<id del hub>`) y `widget-list`, `base.widget.list` tal como su consulta viva se lo
  contesta a la persona (sin el permiso del Inicio no va): `WidgetBoard.vue` monta sus paneles con él, así que los
  datos de los paneles van en el mismo flujo vivo que la lista y el Inicio abre un solo `/api/live` por carga
  (sin él lo reabriría al llegar la lista, `net::ERR_ABORTED`, con cada consulta dos veces); manda la respuesta viva.
  Lo comprueban `test_the_shell_embeds_the_persons_panels_so_the_home_opens_one_live_stream` y
  `tests/e2e/base-home.live.spec.ts` («one live stream»).
- Las piezas de base en el marco (`CHROME` de `frontend/main.ts`: los destellos del asistente, las apps seguidas
  junto al panel y «Mejorar plan») van cada una en su trozo, que la SPA carga a la vez que la primera pantalla, y
  monta cuando han llegado (o han fallado: una que no carga lo vuelve a intentar al pintarse y Vue lo pasa al informe
  de errores de base), y como mucho 3 s (`CHROME_WAIT_MS`): un trozo que la red deja colgado nunca deja la página en
  blanco; monta sin él, lo avisa en la consola y la pieza se pinta cuando llega. Así sus consultas vivas (`base.app.list`) van en el
  mismo `/api/live` de la pantalla. Montadas al llegar su trozo, con un equipo lento (la CPU de la pestaña ×6)
  llegarían más de 150 ms después que las de la pantalla y reabrirían el flujo (`net::ERR_ABORTED`). Se precargan con el cargador del propio componente de Vue: otro `import()` de un módulo ya cargado se
  resuelve en otra tarea, cuando el flujo ya ha abierto. Lo comprueban `frontend/main.chrome.test.ts`, `frontend/main.chrome-wait.test.ts` y
  `tests/e2e/base-home.live.spec.ts` («when base's chrome arrives late»: cada pieza llega un segundo tarde).
- Lo mismo con los paneles del Inicio que traen su propio componente (los ingresos y los gastos del mes,
  `component` de su `Widget`): una página que abre en el Inicio carga, con el marco, el componente de cada panel que
  monta su tablero (`widget-list` y lo elegido en este navegador, `base/frontend/lib/board-components.ts`), y monta
  cuando han llegado o como mucho a los 3 s. Lo que trae cada uno se guarda (`preloaded` de
  `base/frontend/lib/app-components.ts`) y el panel recibe el componente mismo, que se pinta en el mismo render que el
  Inicio: otro `import()` se resolvería en otra tarea, que en el escritorio llegaba con el flujo ya abierto. Montados
  al llegar su trozo, sus consultas vivas llegaban tarde y reabrían el flujo. Otra pantalla no los espera. Lo
  comprueban `base/frontend/lib/board-components.test.ts`, `base/frontend/lib/app-components.test.ts`,
  `frontend/main.chrome.test.ts` y `tests/e2e/base-home.live.spec.ts` («when its panels' own components arrive late»).
- La SPA responde toda ruta sin URL propia en Django, salvo la que nombra un fichero (`base.spa.NOT_A_FILE`: el
  último segmento lleva extensión, con barra final o sin ella, como `/robots.txt`, `/favicon.ico` o
  `/wp-login.php`): esa no es ruta de la SPA (`spa_route` en `config/urls.py`) y recibe el 404 llano de Django, sin
  la SPA y sin cookie, con sesión o sin ella y acepte lo que acepte. Así la
  web pública sigue «sin cookies» y un buscador no lee HTML como `robots.txt`. Un 404 en `robots.txt` es «sin reglas» (RFC 9309), así que la web de `/` sigue indexable. Es la regla
  del punto de connect-history-api-fallback y de `{*path:nonfile}` de ASP.NET Core; ninguna ruta de la SPA lleva
  punto (sus parámetros son ids). Una navegación (sin extensión) sigue igual: con sesión, la SPA y su `csrftoken`;
  sin sesión y pidiendo HTML, el salto al login del SaaS; sin pedir HTML, la SPA; `/` con web publicada, la web
  (`base/tests/test_spa.py`, `test_public_home.py`; e2e `tests/e2e/fix-hub-spa-static-probes.spec.ts`). Ese salto
  es una página propia (`base/templates/base/jump.html`, `base.auth_views.jump_page`, 200 sin caché) y no un 302: el
  navegador nunca manda al servidor lo que va tras `#`, y la vuelta por erplora.com (un POST a `/auth/callback`) lo
  perdía, así que su único script, con el nonce de la CSP, va a `/auth/login?next=<ruta>` con el `#` dentro del
  `next`, y `/auth/login` salta con su `state` nuevo; sin scripts, `<noscript>` lo hace sin el `#`. El Acceso
  (`/login`) sigue siendo un 302 de la misma petición: el navegador conserva el `#` en un salto del mismo origen
  (`nextWithHash` de `base/frontend/lib/access.ts` lo junta al `next`) y el aviso de la sesión terminada se calcula
  antes de que el middleware de sesiones borre su cookie (`base/tests/test_middleware.py`, `test_access_entry.py`;
  e2e `tests/e2e/base-deep-link.spec.ts` y BASE-G58 de `base-access.spec.ts`). Como
  `/favicon.ico` es un 404, la SPA declara sus iconos, el de la pestaña y el de la pantalla de inicio
  (`LIVE["spa"]["icons"]` de `live.spa`, estáticos de `base` en `base/static/base/icons/`; nunca por CDN). En la
  misma lista va el manifiesto web (`rel="manifest"`, `base/static/base/manifest.webmanifest`) con el que el navegador
  instala el Hub (BASE-F132): nombre «ERPlora», `display: standalone`, `start_url` y `scope` `/`, y los iconos de 192 y
  512 px y el de 512 recortable (`maskable`), el mismo dibujo que el de la pestaña. El color de la franja de la hora no
  sale del `theme_color` fijo del manifiesto, que la etiqueta de la página pisa: el HTML lleva su
  `<meta name="theme-color">` antes de pintar (`LIVE["spa"]["theme_colors"]`, el lienzo de cada paleta en claro y en
  oscuro), en el modo y la paleta que el dispositivo pintó la última vez (cookies `ep_mode` y `ep_palette`), uno por
  esquema con `media` mientras sigue al sistema; la SPA lo repinta al cambiar el tema. El iPhone, además, pinta esa
  franja con el fondo que la página tiene la primera vez que se pinta, así que el modo oscuro va ya en el `<html>` que
  llega (la clase `ion-palette-dark`, de `live.spa`): lo escribe el servidor si se eligió, y un script de la cabecera
  lo pregunta al dispositivo mientras se sigue al sistema. Sin service worker: Chrome ya no lo
  pide para instalar, y así no queda ninguna copia vieja de la SPA guardada en el dispositivo. La CSP lo deja cargar
  por `default-src 'self'` (no lleva `manifest-src`). Lo comprueban `base/tests/test_spa.py` y la e2e
  `tests/e2e/base-install-app.spec.ts`, que le pregunta a Chrome por DevTools si el Hub es instalable, en un perfil
  propio porque una ventana privada nunca lo es.
- Navegador: el tablero se guarda en `localStorage["dashboard-hub"]` y el uso de
  apps en `localStorage["hub-app-usage"]`. La pestaña «Actividad» es el hash `#actividad`.
- Frontend en `base/frontend/` (rutas, catálogos `en`/`es` bajo `base`, componentes y su `lib/home.ts`);
  los destellos y «Mejorar plan» se enchufan en `frontend/main.ts` por `chrome` de `createShell`, y los avisos de la
  campana por `actionNotices`. La ruta `/` de base (`base-home`) gana a la rejilla del shell (`home`).
- Tests: los `base/tests/test_<módulo>.py` de cada módulo de `base/home/`, `test_queries_home.py`, `test_live.py`, `test_api.py`, `test_spa.py`;
  Vitest en `base/frontend/**`; e2e `tests/e2e/base-home.spec.ts`, `base-home.live.spec.ts` y `base-home-activity.spec.ts`.
- BASE-F13: cada login anota de quién y dónde es su sesión (`base.SessionOwner`, en control junto a las
  sesiones de Django; `CASCADE` con la sesión). `POST /internal/sessions/revoke {user_id, hub_id?}`
  (`base.internal.sessions_revoke` → `base.session.revoke`, firmada como todo `/internal`) borra por ese
  índice, sin descodificar ninguna sesión: las del negocio y las que no anotaron host (de antes de la regla),
  o sin `hub_id` todas, las del admin incluidas; idempotente, un negocio desconocido responde `{ended: 0}` y
  un cuerpo fuera de contrato, 422 `internal.payload_invalid`. La foto (`base.hub.state_apply`) aplica
  `members` en su transacción, sin crear copias locales; de la del negocio propio de ERPlora, nada más que eso
  (`base/tests/test_platform_hub_people.py`). Una baja borra la `Membership` y cierra las sesiones de
  ese negocio; tras el COMMIT se despierta el host (`_wake_open_apps`): el stream vivo re-ejecuta,
  `HubContextBuilder.refresh` ve la sesión borrada (`SessionEnded`, 401) y acaba con `bye`; `/ws/print`
  relee la sesión en cada mensaje. Un rol nuevo cambia la `Membership` y no cierra nada: tras el COMMIT también se
  despierta el host, cada stream re-ejecuta con los permisos del rol nuevo (`refresh` los relee) y
  `base.session.access` (una huella de los permisos, del nombre del rol y de lo aprobable, con `base.view_home`, que
  tienen todos los roles) cambia.
  `AccessFollower` (en `BackgroundChrome`, junto a `AppsFollower`) llama entonces a `sessionChanged()` y, si la
  sesión releída abre o cierra la pantalla de delante, la vuelve a pasar por la guarda (`gateAgain`,
  `lib/app-gate.ts`). Tests: `base/tests/test_session_revoke.py`, `test_hub_state_members.py`,
  `test_queries_sessions.py`, `test_migrations.py` (relleno de 0008); Vitest `AccessFollower.test.ts`; e2e
  `tests/e2e/base-role-change.spec.ts` y, con el SaaS real, `tests/e2e/base-session-revoke.spec.ts`.
- Plantillas y Ajustes › Datos (BASE-F29–F38): el paquete `base/blueprint/` (sin ORM) tiene el formato
  `.blueprint.zip` (`manifest.json` con `format` `erplora.blueprint` y `format_version` 1, más
  `data/<app>.<parte>.json`, más las fotos propias en `media/<nombre>`, WebP de 2 MB como mucho; 20 MB, 100 MB al
  descomprimir y 1 000 entradas como mucho, para que quepan 300 fotos de 60 KB; `BlueprintInvalid.reason`),
  el catálogo (`base/seeds/<vertical>.<idioma>.json`, sus apps = `catalog.verticals.template_apps(vertical)`) y las siete
  partes que viajan (`inventory.category`, `inventory.product`, `service.category`, `service.service`, `table.zone`,
  `table.table` y `customer.customer`, personal: solo en una copia), cada una leída y escrita por las operaciones
  de su app (nunca su ORM; las filas se enlazan por nombre, gh:hub#2626). Lo que ya existe se salta. Las demás partes
  las declara cada app en `blueprint_datasets()` de su `apps.py` (su `blueprint.py`), y cada `Dataset` nombra en
  `models` los modelos cuyas filas lleva. Lo que no viaja lo dice el `blueprint_stays` del mismo `apps.py`, modelo a
  modelo, con su motivo (`base.blueprint.calls.Stays`: historial, personas, fiscal, ajustes, ligado a algo de fuera,
  o de la propia app). `base/tests/test_blueprint_coverage.py` recorre todas las apps y falla
  si un modelo no está ni en una parte ni en `blueprint_stays`: una app nueva, o un modelo nuevo de una que ya viaja,
  no se queda fuera de la copia sin que se vea. Exportar dice «Sus datos no viajan en el archivo» de una app sin partes
  con `blueprint_stays` (`keeps_data` de `base.dataset.list`).
- Operaciones (permiso `base.administer_hub`, ruta en `base/api/data.py` bajo `/api/settings/data/`): consultas
  `base.blueprint.list` (con `empty`, viva), `base.blueprint.export` (GET, el fichero en base64),
  `base.import.list` (con `unfinished`, viva) y `base.dataset.list`; órdenes `base.blueprint.inspect` (no escribe;
  orden porque su entrada es un fichero), `base.blueprint.import` (plantilla, fichero o `retry_of`),
  `base.import.undo` y `base.hub.reset` (`dry_run` = el plan; en el negocio propio de ERPlora, 409
  `base.platform_hub_kept`: no se vacía nunca). Eventos `base.blueprint.imported`,
  `base.import.undone` y `base.hub.data_reset`, tras los que se re-ejecutan las consultas vivas del Inicio.
- `base.ImportBatch` (modelo de hub, migración `0009`) guarda cada importación: informe, filas creadas por parte
  (lo que deshace), origen y versión de la plantilla (lo que reintenta).
- Una plantilla espera a sus apps (hub#609; BASE-F31–F33, F38): una app `creating` queda en su informe como `waiting`, y
  esa fila de `ImportBatch` es todo el estado (sin columna, ni cola, ni migración; el idioma de quien cargó va en
  `report["language"]` mientras espera). Lo que le toca entra en la misma transacción que la enciende:
  `base.app.activation_settle` (o `base.app.enable`, si tenía las tablas) llama a `services.blueprints._load_what_waited` →
  `blueprint.loads.finish_waiting`, que reusa `apply`, con su orden y sus operaciones, en el hub activo. Si el worker muere, no
  ha pasado ninguna de las dos cosas y el siguiente pase, o el barrido de las visitas del worker (`base.hub_visits`) si se perdió el aviso, hace las
  dos: por eso sobrevive a un reinicio sin nada más. Cómo va la preparación (`setup_failed`) nunca se escribe: se lee de
  la fila de la app al describir la carga (`describe_load`). Lo que corta la espera: desactivar la app, deshacer la
  carga, reintentarla (la nueva toma el relevo) y restablecer el negocio (`services.blueprints._stop_waiting`). Un fichero no se
  guarda, así que no espera. Una carga que rompe deja la app encendida y su fila en `failed`: una app no se queda sin
  encender por sus datos. `base.import.list` se re-ejecuta también con `APP_EVENTS`, y `ImportPanel` y
  `BlueprintCardPending` siguen esa lista. Tests: `base/tests/test_blueprint_waits_for_apps.py`, con dos BD reales y el
  worker de verdad; e2e `tests/e2e/base-template-waits-for-apps.spec.ts`.
- **Campos propios (BASE-F145).** Una app dice qué fichas suyas los admiten (`custom_field_entities` de su `AppConfig`,
  `base.custom_fields.CustomFieldEntity`) y nada más: no hay lista central. La definición es una sola tabla
  (`base.models.custom_fields.CustomField`, con el modelo en `entity`) y el valor vive en el `custom_data` de la ficha,
  bajo el id de su campo: renombrarlo no pierde nada y borrarlo lo quita de todas (`forget_values`). Las lecturas de
  la app los dan con `base.queries.custom_fields.shown_on` y sus escrituras los comprueban con
  `base.services.custom_values.set_values`, que toma antes los campos (`hold_fields`) que la ficha; el alta y el cambio
  de su formulario usan `hold_sent` y `put_sent`, que no tocan nada ni piden los obligatorios si no llega `field_values`. Un permiso propio
  de la entidad los esconde a quien no lo tiene, también en Ajustes. Viajan solos en la exportación
  (`base.blueprint.custom_fields`): los campos antes que las fichas de su app y los valores después, con el cambio de
  la propia ficha. En la lista de sus fichas, `base.queries.custom_field_lists` busca en los de texto (`saying`), filtra
  por los de selección y de sí o no (`narrowed`) y da a cada fila sus valores para la descarga (`with_values`), y
  `useCustomFieldList` pone esas columnas y filtros en la tabla y da al formulario y a la ficha los campos de cada fila
  (`of`); con 20.000 fichas, filtrar tarda unos 2 ms y buscar
  unos 9 sin índice, así que no lleva ninguno. Son datos internos: ninguna lectura para imprimir, vender o publicar los lleva. En pantalla,
  `CustomFieldsForm.vue`, `CustomFieldFacts.vue`, `lib/custom-fields.ts` y `lib/custom-fields-form.ts` (lo escrito, si
  queda algo por guardar y lo que se envía, que es solo lo cambiado); en la tarjeta del asistente,
  `base.custom_field_words.said_values`.
- Frontend: `base/frontend/pages/SettingsPage.vue` (`/settings`, pestaña en el hash `#data`; `/import` y `/export`
  llevan aquí), `components/data/*` y `lib/data.ts`; la tarjeta `components/BlueprintCard.vue` («Ahora
  no» en `localStorage["hub-blueprint-card-dismissed"]`). Tests: `base/tests/test_blueprint.py`,
  `test_services_data.py`, `test_queries_data.py`; Vitest en `base/frontend/**`; e2e `tests/e2e/base-data.spec.ts`
  (vacía lo que trae una plantilla por las operaciones de cada app antes de empezar).

- **Apps (BASE-F14…F28).** `base/entitlement.py` aplica el derecho de uso (PLAN §20.4–§20.5): un
  módulo con `premium = False` siempre lo tiene; uno con `premium = True` necesita su id en `modules[]` de la última
  foto (`Hub.state`, `source` `plan` o `purchase`, con `valid_until` leído contra el reloj) o el de un módulo que lo
  requiere (cierre por `requires`, que solo conoce el Hub); un slug sin módulo se ignora y queda en el log; un hub de
  demo tiene todos. Lo bloqueado: 402 `app_entitlement_blocked` en toda operación de esa app
  (`LIVE["operation_database"] = base.entitlement.operation_database`, que delega en el de la tenencia), fuera de
  `base.apps_on.active_apps` (relay e Inicio), `off` y sin menú en `base.session.me`. Sin ningún módulo de pago en el
  despliegue (hoy) no se lee nada. Tests: `base/tests/test_entitlement.py` (dos hubs, demo, fin del derecho, 402).
- `base.app.list` (`GET /api/apps`, `base.view_home`, viva con `base.hub.state_applied`): los módulos de
  `home.shown_modules.shown_modules` desde su `LiveAppConfig` (nunca el catálogo del SaaS), con `right`, `state`, `path` (primera
  entrada del menú si la persona ve la app), `icon` (el de la primera entrada del menú, el que pinta el shell, como el
  lanzador y «Mis apps»: el `icon` del módulo es el de la Tienda, horneado aparte, y `HubIcon` rechaza un nombre no
  registrado, que dejaba la pantalla en blanco), `requires` (cierre) y `required_by`, y `store_url` =
  `SAAS_URL/dashboard/store/modules?business=<id del hub>`. La foto se aplica como la plataforma (`/internal`): tras su COMMIT,
  `base.hub.state_apply` avisa también al canal del propio negocio (`base/tests/test_hub_state_wake.py`), que es
  donde escuchan las consultas vivas que la siguen. `base.plan.usage` (`GET /api/system/plan`, `base.administer_hub`,
  viva con la foto): `plan.max_users`/`max_devices` de la foto (0 = sin tope) frente a las `Membership` activas del
  host; los dispositivos, sin cuenta. Tests: `base/tests/test_queries_apps.py`.
- `base.app.get` (`GET /api/apps/detail?app=…`, `base.view_home`, no es viva; hub#539): qué app del negocio nombra
  `app`, como la dice la persona (`queries.apps.find_app`): su id; si no, la que se llama exactamente así en cualquier idioma
  del Hub, sin mirar mayúsculas ni acentos («reservas» es Reservas, nunca Reservas online); si no, la única con una
  palabra de su nombre que empieza así («booking»). Devuelve `id`, `name` y `summary` (en el idioma de quien pide; para
  qué sirve, el `summary` de su config, como en Apps), `state` como lo dice la pantalla de Apps: `on`, `off`, `blocked` (de pago sin derecho de uso), `creating` o `failed` (mientras la BD
  del hub recibe sus tablas), y `mandatory`, como `base.app.list`: el país del negocio la exige y, una vez activada,
  no se desactiva. La tarjeta de `base.app.enable` de una así añade el dato `mandatory` con el motivo de Apps
  (`activation.mandatory_off`, el mismo `MANDATORY_OFF`). Tests: `base/tests/test_assistant_mandatory_apps.py`. Si no es de ninguna, 404 «Ninguna app tiene ese nombre o identificador.» (la plataforma no
  es una app); si vale para varias («reserva»), 409 `base.app_ambiguous` nombrándolas en el idioma de quien pide.
  `base.app.enable`, `base.app.disable` y `base.app.retry` resuelven `AppChangeIn.app` con la misma `find_app` y declaran
  `check="base.app.get"` en su `confirm=` (hub#542): el asistente la lee antes de la tarjeta, y un nombre de varias apps o
  de ninguna no saca tarjeta, vuelve al modelo, que pregunta cuál. `AppChangeIn.app` la marca `REFERS`, así que la
  tarjeta nombra la app por su nombre entero, nunca por su id. Tests: `base/tests/test_app_activation.py`,
  `test_app_activation_tables.py` y `test_api.py`.
- Las apps no activadas en el asistente (BASE-F24 paso 6, hub#2178; `base/assistant/apps_not_on.py`): el catálogo de
  un turno sigue siendo solo de las apps activas. `named` nombra una app no activada de `home.shown_modules.shown_modules` cuando las
  palabras de la petición abierta o las búsquedas del modelo dicen su nombre en el idioma de la persona (`_names`: las
  raíces de su `verbose_name`, comparadas con las palabras tal como se dicen, sin el vocabulario de `live`, que haría
  de «precio» una palabra de Tarifas) y tiene una herramienta en los `PLACES` puestos de ese turno contra el catálogo
  que la persona tendría con todas las apps encendidas (`relevance.relevant`); como mucho `NAMED` = 3, la mejor
  primero, con lo que lee `base.app.get` (nombre, estado y `summary`), tras lo que se sabe del negocio. Si no se dice
  ninguna, no se clasifica nada más. A quien tiene el permiso de `base.app.enable` se le ofrece esa herramienta antes de
  la búsqueda (`with_switch`, solo si alguna está `off`), sin mover ninguna de las ofrecidas. Tras una escritura de
  `SWITCHES` (encender, apagar o reintentar), el resto del turno lee las apps de sus filas, aún sin COMMIT
  (`activation.changing`): la ronda siguiente ofrece las herramientas de la app encendida y ya no las de la apagada, y
  no nombra ninguna app (lo que está activado se acaba de decidir). Medido con el tokenizador o200k_base: las frases de
  uso diario de una peluquería y un restaurante no nombran ninguna (0 tokens más); las seis de la issue, de 145 a 513
  más. Tests: `base/tests/test_apps_not_on.py`.
- «Uso y plan» (BASE-F40, hub#603). `SystemUsage.vue` lee `base.plan.usage` y, aparte,
  `base.assistant.usage`, que espera a erplora.com; `lib/plan-usage.ts` saca de ahí la línea de arriba y las filas, sin
  estado. La fila de la campana (`base.plan_limits` de `base.bell.counters`) la calcula `queries.usage._plan_motives`, sin
  preguntar a erplora.com, con los mismos umbrales. `base/meter.py` cuenta en la memoria de cada proceso que atiende
  peticiones y lo vuelca cada 60 s y al salir (`services.usage.activity_recorded`, `services.usage.people_seen`):
  peticiones en `HubDatabaseMiddleware`, personas en `HubContextBuilder.from_request`, pico en `Limiter.take`, fuera de
  su lock. «Sin hueco» solo cuando llega a un cliente
  (`HubBusy.reached_client`, gancho de `live`): nunca un reintento del ejecutor vivo. Solo lo arranca `config/asgi.py`: lo
  que hace el worker no es la petición de nadie. Una lectura suma lo que su proceso aún no ha volcado (`meter.unflushed`).
  El tope es el efectivo (`PGBOUNCER_MAX_DB_CONNECTIONS`, `limits.plan_limits`), también en el semáforo. El hub de
  ERPlora (`Hub.is_platform`) no tiene plan y su foto solo trae a sus personas: es su fila la que le da
  `limits.PLATFORM`, 6 a la vez dentro de ese tope y `statement_timeout` de 30 s, con la misma función en el semáforo y
  en esta pantalla (`limits.hub_limits`), y nunca se le ofrece ampliar (`limits.bigger_plan_gives_hub_more`). `known` sigue
  en falso porque no hay plan que leer, y `platform` dice que no lo habrá: la pantalla lo cuenta en vez de prometer uno.
  Tests: `base/tests/test_meter.py`, `test_meter_requests.py`, `test_plan_usage_figures.py` y
  `test_platform_hub_no_plan.py`, y `SystemUsage.platform.test.ts`.
- Una transacción que va a esperar una respuesta de fuera lo dice con `base.operations.allow_idle_wait(segundos)`:
  `SET LOCAL idle_in_transaction_session_timeout` en el alias activo (`base.tenancy.connections.allow_idle_wait`), solo
  para esa transacción (PgBouncer en modo transacción); todas las demás siguen con los 30 s del clúster. Test:
  `base/tenancy/tests/test_limits.py`.
- Pantallas: `base/frontend/pages/AppsPage.vue` (`/apps`, pestañas por hash `#all`/`#paid`;
  reglas en `lib/apps.ts`), `SystemPage.vue` (`/system`, cuatro pestañas por hash: ver «Sistema» abajo) y `AppGatePage.vue`, que monta la guarda de `lib/app-gate.ts` (`frontend/main.ts`: cada ruta
  de `apps/<id>/frontend/routes.ts` lleva `meta.app`; la página va por nombre en la misma dirección, como `NotInAppPage`
  del shell, y se comprueba también la primera dirección antes de montar). Pinta `AppBlockedPage.vue` cuando la app no
  está `on` en `base.session.me` y `NoAccessPage.vue` («Sin acceso», BASE-F118) cuando la entrada de menú más larga de
  la app que cubre la dirección está en `locked` de la sesión (las rutas de las entradas `Nav` que la persona no
  abre); la decide `gateVerdict`, nunca la lista `apps`, que lleva toda app de la que la persona tiene algún permiso.
  Una ruta de base, sin `meta.app`, la juzga con el `permission` de la entrada de `SIDEBAR` (`lib/sidebar.ts`) más
  larga que cubre la dirección, segmento a segmento; la que ninguna cubre (el Inicio, «Mi perfil») se abre.
  Los nombres salen de `base.access.grantors` (`base/queries/access_rights.py`): quien puede subirle el rol en
  erplora.com, solo el nombre.
  «Mejorar plan» y la Tienda, solo con `useMayBuy` (`base/frontend/lib/plan-link.ts`). e2e:
  `tests/e2e/base-apps.spec.ts` y `tests/e2e/base-app-activation.spec.ts`.
- Activación por negocio y tope del plan (hub#256, PLAN-HUB §9): `base.AppActivation` (por `host`, la dirección web, que
  al cambiar se lleva las apps como estaban: `base.services.address_change`; un negocio nace con todo
  apagado, también una demo, salvo las obligatorias de su país que la plataforma
  enciende sola, con sus filas escritas al nacer (Impuestos, hub#997); un hub sin filas lo tiene todo apagado; los hubs
  anteriores a la migración `base/0017` conservan todo encendido con sus raíces elegidas, y los locales `a`/`b` salen así de `seed_local_hubs`; un
  ámbito que no es de ningún negocio lo tiene todo encendido siempre, `activation.is_platform`; `base/activation.py`).
  El hub de ERPlora (`base.platform_hub`) elige sus apps como cualquier negocio, pero empieza con todas las de la tienda
  encendidas: nace sin filas (`turn_on_born_apps` no le escribe ninguna), sin filas las tiene encendidas y su primer
  cambio parte de ahí (`services.apps._locked_states`). Una app que llegó a la tienda después de hacerse su base, cuyas
  tablas esa base no tiene (ningún despliegue le añade una app que nunca encendió), está apagada allí, tenga filas o no:
  no corren sus tareas programadas ni sus reacciones, y su propietario la enciende en Apps como en cualquier negocio,
  primero sus tablas (`creating`; `activation.platform_states`, hub#3588). Una app fuera de la tienda (`listed = False`: la de referencia y
  Pedidos online) está apagada allí, como en cualquier negocio: no sale en Apps, así que nadie podría apagarla, y
  Pedidos online tendría encendidas Mesas, Horarios e Inventario. De las filas que escribió mientras nadie las leía, la
  migración `base/0039` borra las que parten de todo apagado (VeriFactu apagada: su primer cambio escribía eso y no
  cambiaba nada) y deja las que tienen VeriFactu encendida, que guardan lo que su propietario apagó; la `base/0040`
  apaga en sus filas las apps fuera de la tienda que su primer cambio escribió encendidas (lo que llegó con ellas se
  queda como está y lo apaga su propietario en Apps).
  Lo que necesita para emitir las facturas de ERPlora (`platform_hub.ISSUING_APPS`: Facturación y VeriFactu, con lo
  que requieren: Clientes e Impuestos; Ventas no, y se puede desactivar) está siempre encendido, digan lo que digan sus filas
  (`activation.platform_states`), y no se puede desactivar: VeriFactu, encendida en España, se niega (BASE-F25). Tests:
  `test_app_activation_platform.py`, `test_platform_rows_migration.py`, `test_platform_unlisted_rows_migration.py` y
  `apps/invoice/tests/test_platform_apps_chosen.py`.
  `base.blueprint.import` enciende antes de cargar las apps que lista el manifiesto, cada una elegida, por
  `base.app.enable` y primero lo que necesita cada una (tope, derechos y evento), salvo las que la plataforma enciende
  al darse de alta (`activation.born_on`: Impuestos), que van al final y llegan sin elegir con las que las necesitan;
  la que ya estaba encendida se queda como estaba, y los negocios montados antes con una plantilla o una copia las
  tienen elegidas desde la migración `base/0033`. La que no puede encender sale `inactive` con su `reason` en el
  informe. La que nunca se enciende en este negocio (`can_enable`) no se promete en la revisión (`inactive`, no `turns_on`)
  y, sin filas suyas en el blueprint, no deja la carga a medias ni ofrece un reintento que no cambiaría nada (hub#694). `base.app.enable`/`base.app.disable`
  (`POST /api/apps/enable|disable`, `base.administer_hub`: cierre de `requires`, 409 `base.app_required`, negativas
  `can_disable` y `can_enable` del `LiveAppConfig` → 409 `base.app_vetoed`, que `base.app.list` adelanta en el `refusal`
  de cada fila, con cada gancho una sola vez por lista (hub#618, hub#694), y la de una app que otra en marcha necesita
  dice el motivo de esa otra, nunca «Desactiva antes» (`app_off_refusal`, hub#619), 402 `base.app_limit_reached` con `max_apps`/`enabled`,
  nunca para una app que el país del negocio exige, `mandatory_in`; bajar de plan no apaga nada). Una app apagada da 404 `app_inactive` y sale del menú, del relay y del asistente
  (caché `base.apps_off:<host>`, olvidada al COMMIT). Una app cuyas tablas la BD del hub aún no tiene (`Hub.schema_apps`;
  las plantillas traen las de todas las portables, así que solo pasa con la que llega con un código posterior) da 202
  `creating` (el OpenAPI documenta 200 y 202 con el mismo esquema, hub#705): el worker las crea (`_activations`, `base.app.activation_settle`) o la deja `failed` con `attempts`,
  `last_error` y `next_attempt_at` (1, 5 y 15 min, luego cada hora), y `base.app.retry` la vuelve a pedir (BASE-F21, F22;
  hub#601). Fuera de una operación (un `events.py`, el admin, una tarea) tocar un modelo de esa app da el mismo 404: el `TenantRouter`
  lanza `AppNotCreated` antes de mandar SQL (hub#608). Lo decide `base.activation.has_tables`: lo que lista la fila que el
  contexto ya tiene pasa sin consulta ni caché; lo que no lista se pregunta a control por `base.apps_created:<host>`,
  olvidada con `activation.forget` y al acabar `ensure_schema`, porque esa fila puede ser de antes de crear las tablas. Una
  fila sin confirmar (sin `base`) no niega nada, y el alias `__ddl` del migrador nunca pregunta. El índice del admin deja
  fuera esas apps y su página vuelve al índice con el aviso. No cubre SQL crudo ni el JOIN de un `select_related`. Borrar un registro del que cuelga una de esas apps lo borra con normalidad: el `Collector` de Django recorre las relaciones con `.using()` y no pasa por el router, así que `base.tenancy.deletion` deja fuera del recorrido las de una app sin tablas según esa misma lectura, solo en el alias del contexto activo, nunca en `__ddl` ni en otro negocio. Una app con tablas conserva PROTECT, CASCADE y SET_NULL, y si la lista va por detrás de una tabla recién creada, la clave ajena de la BD rechaza el COMMIT (hub#778). `last_error` no llega a la pantalla, que dice «No se ha podido activar»: se queda en la fila, y el
  evento `base.app.activation_failed` lleva su código. La sesión da `activating` a la que se prepara y `off` a la que falló, y ninguna
  de las dos sale en el menú. El veto de VeriFactu está en su app (VERIFACTU-F32). Los ganchos `can_disable(ctx)` y `can_enable(ctx)` corren en `translation.override(ctx.language)`: un
  `gettext` a secas ya responde en el idioma de quien pide (gh:hub#2595). En Apps, la negativa (409 o cualquier otro
  fallo al cambiar) es un `InlineFeedback` `apps-refused` que se queda hasta cerrarlo o hasta el siguiente cambio,
  nunca un toast (gh:hub#2594). F18, F19 y F23–F25 los prueba la e2e
  `tests/e2e/base-app-activation.spec.ts`, en español y en los 3 tamaños.
- Tras un despliegue que cambia lo que requiere una app, un negocio que ya la tenía encendida puede quedarse sin lo que
  ahora necesita. `manage.py close_requires` lo cierra en cada negocio: entra en su base de datos (`use_hub`) y, como la
  plataforma, corre `base.app.close_requires`, que enciende lo que una app encendida (o preparándose) requiere y está
  apagado, como traído (no elegida: no cuenta para el límite de apps del plan), con el mismo camino que `base.app.enable`
  (filas bloqueadas, `creating` y el worker avisado si su base no tiene las tablas, `base.app.enabled` de cada una). Se
  niega como al activar: una de pago sin derecho, o una que no se enciende en ese negocio (`can_enable`, VeriFactu fuera
  de España), deja el negocio como estaba. `--dry-run` solo dice, negocio por negocio, qué se encendería. Es repetible:
  una segunda pasada no encuentra nada. Un negocio cerrado, aún preparándose, copiándose o sin base propia se salta y se
  dice; uno que falla o se niega se dice, los demás siguen y la orden acaba en error nombrándolos. La corre cada
  despliegue, en `pre` y en producción, justo después de migrar los negocios: una tarea suelta de la familia
  `hub-migrate` con su orden cambiada (`scripts/ecs_deploy.py`), que el despliegue espera; si falla, para antes de
  cambiar los servicios. Tests: `base/tests/test_close_requires.py` y `tests/test_ecs_deploy_requires.py`.

- **Sistema (BASE-F39…F47).** Pestañas por hash en `base/frontend/lib/system.ts` (`#resources`, `#plan`,
  `#updates`, `#events`, `#logs`; `#backups` → `/settings#data`, la pestaña «Datos y copias» de Ajustes). La pantalla
  no tiene vista para quien no administra el negocio: la guarda le dice «Sin acceso» antes de montarla (BASE-F118).
- Consultas (`base/queries/`, `base.administer_hub`): `base.system.status` (`GET /api/system/status`: motor,
  `shared`/`own` según `Hub.db_name`, `version` y `released_at` de `base/system.py`, que lee `APP_VERSION` y
  `APP_RELEASED_AT` del entorno del despliegue; sin ellos, `dev` y `null`), `base.event.list` (`GET /api/system/events`:
  las 50 últimas `live.OutboxEvent` del host con su `EventDelivery` resumida y traducida; nunca el `payload`) y
  `base.failed_event.list` (`GET /api/system/failed-events`: las `EventDelivery` `dead` del host, hasta 100, con
  `retryable` = su app está en `base.apps_on.active_apps`). Las tres filtran por `scope_kind`/`scope_key` del contexto
  (test de dos hubs en `base/tests/test_queries_system.py`).
- Novedades (BASE-F116): `base.release_note.list` (`GET /api/system/release-notes`, `base.view_home`,
  `database=False`) devuelve una página (`limit` hasta 100, 20 por defecto; `offset`; `total`) de las notas que
  trae la imagen, la más reciente primero, en el idioma de la persona (sin él, en inglés). Cada nota es un fichero de
  `base/release-notes/` llamado `<AAAA-MM-DD>-<nombre-en-minúsculas>.toml` (el día en que el cambio llega a los
  negocios), con `kind` (`new`, `improved` o `fixed`) y una tabla por idioma del despliegue con `title` (hasta 80
  caracteres) y `body` (hasta 400), en texto llano. `base/release_notes.py` las lee una vez por proceso (con `DEBUG`, en
  cada llamada) y rechaza la que no lo cumple; `base/tests/test_release_notes.py` lee todas las del repositorio, así
  que una nota rota no llega a la imagen. Se escribe una por cambio que nota un negocio (algo nuevo, una mejora o un
  arreglo que se ve), en su lenguaje: nunca el título del commit ni los cambios internos. La pantalla
  (`base/frontend/components/SystemReleaseNotes.vue`) la pide una vez con la página por defecto, y otra vez si la
  persona cambia de idioma, porque el Hub contesta en el suyo.
- Comandos (`base/services/`, `base.administer_hub`, `confirm=` con `risk`), con el id en el cuerpo:
  `base.failed_event.retry` (`POST /api/system/failed-events/retry`: `pending`, `attempts` 0, solo a su `app_label`;
  409 `base.failed_event_app_off` si la app no está activa), `base.failed_event.retry_all` (`POST
  /api/system/failed-events/retry_all`: `SKIP LOCKED`, todas las reenviables del host) y `base.failed_event.discard`
  (`POST /api/system/failed-events/discard`: estado `discarded` con `closed_at`, `closed_by` y `close_reason`, migración
  `0010_event_delivery_discard`; la fila no se borra). Una que ya no está `dead` o es de otro host: 404 `not_found`.
  Cada uno anota su evento en el outbox.
- El relay (`base/relay.py`, `relay_deliver_next` en `services.py`) avisa `base.failed_event.created` al host tras el COMMIT
  cuando se rinde (último intento o más allá de la profundidad máxima); no va al outbox (un oyente de todo evento que
  fallara en él se alimentaría solo). `base/live.py` re-ejecuta `base.failed_event.list`, `base.event.list` y
  `base.bell.counters` con `created`, `retried` y `discarded`; `base.system.status`, con `base.hub.state_applied`. Tests:
  `base/tests/test_services_system.py`, `test_relay.py`, `test_live.py`.
- Lo que una reacción graba como el sistema al contestar un aviso cuyo autor se pasa (`base.relay.carried`) lleva ese
  autor, de primera y de segunda mano; lo que graba como alguien propio conserva el suyo. Se pasan el de una
  recuperación (`copy_recovery:<id>`, BASE-F114) y los que una app declara en `carried_actors` de su `LiveAppConfig`
  (`<label>:` o `<label>_<nombre>:`; hoy Automatizaciones, para que su guarda de bucles siga una cadena a través de
  otra app). Una declaración que no es de la propia app (vacía, `system`, la de otra) la rechaza `base.E017` al
  arrancar y no se usa. Tests: `base/tests/test_relay_carried.py`.
- **Cuándo entra el worker en cada negocio** (`base/hub_visits.py`, `base/visit_index.py`): en cada vuelta (cada
  5 s, o en cuanto llega un aviso: la espera mira cada `WAKE_SECONDS`, 0,25 s, si hay alguno, y ese es también el
  mínimo entre dos vueltas, así que una ráfaga se atiende junta; `worker.rest`) el
  worker toma de una lista ordenada «negocio → hora de su próxima visita» los negocios cuya hora llegó, uno a uno y
  durante `HUB_PASS_SECONDS` (3 s) como mucho; la vuelta siguiente sigue con los que quedan, primero el que más esperó.
  Al salir de cada uno apunta su próxima hora: la primera entre su próxima tarea, su próxima entrega pendiente y su
  comprobación, un minuto después si el negocio está en uso (alguien hizo algo en él en la última hora,
  `IN_USE_WINDOW`, por el `last_seen_at` de las filas `HubVisit`, que el contador de uso escribe cada minuto mientras
  alguien trabaja) y una hora después si no; un negocio en reposo pasa de unas 1.440 visitas al día a unas 24. La
  comprobación de cada minuto solo hace falta mientras alguien trabaja, que es cuando se notaría un aviso perdido. El
  aviso de un negocio tras su COMMIT lo adelanta a ahora, también si llega durante la visita, y una escucha rehecha los
  adelanta todos; un negocio que vuelve a estar en uso se adelanta en la pasada siguiente por control, por si su primer
  aviso se perdió, y una hora después de la última actividad vuelve a la comprobación de cada hora. El barrido de apps
  por preparar va aparte: en cada visita mira, como mucho cada 10 minutos, un negocio que alguien abrió en los últimos
  7 días (`ACTIVE_WINDOW`), y una vez al día los demás; las dos cosas salen de una sola lectura en control por pasada
  (`services.activation.hubs_seen_since`). Un
  negocio que pasa a servirse entra con la hora de ahora y uno que deja de servirse sale de la lista en la pasada
  siguiente del worker por control (como mucho, un minuto). En AWS la lista es un único conjunto ordenado de Valkey
  (`<prefijo de la caché>:1:base.visits:{due}`, que caduca a un día y se renueva en cada escritura) que comparten todos
  los workers, así que se pueden añadir workers sin cambiar código: solo visita un negocio quien lo saca de la lista
  (`ZREM`), y al devolverlo (`ZADD LT`) no retrasa un aviso llegado entretanto. Los avisos de los negocios los escucha
  un solo worker, con un arriendo de 60 s en `…{due}:ear` que renueva en cada vuelta y suelta al parar: si los
  escucharan todos, cada aviso traería una visita por worker. Sin Valkey (desarrollo, la suite) la lista vive en la
  memoria del proceso y el worker escucha él mismo. La lista es solo un índice; la verdad sigue en cada negocio. Si un
  worker muere con un negocio tomado, la pasada siguiente de cualquiera lo devuelve con la hora de ahora. Si Valkey no
  contesta, el worker lo registra (`base.worker.visit_index_lost`, ERROR), sigue con una lista en su memoria con todos
  los negocios vencidos, los escucha todos y vuelve a probar Valkey en cada pasada por control; cuando contesta,
  rehace allí la lista con todos vencidos (`base.worker.visit_index_back`). Un negocio cuya visita falla vuelve
  a los 5 s (`hub_visits.RETRY`) o con su propio aviso, no en cada vuelta que traen los avisos de los demás. Una visita
  doble ocasional no hace daño:
  cada toma dentro del negocio es `SKIP LOCKED`. Tests: `base/tests/test_worker_wakes.py`, `base/tests/test_visit_index.py`,
  `base/tests/test_hub_visits_rest.py` y `base/tests/test_hub_visits.py`.
- **Las métricas del worker en CloudWatch no entran en ningún negocio** (`base/metrics.py`,
  `base/visit_readings.py`): al final de cada visita, en la misma transacción que lee lo próximo, el worker lee en el
  negocio desde cuándo espera su registro fiscal más antiguo sin enviar y qué apps fallaron al encenderse o siguen
  creando sus tablas, y lo guarda en la caché (Valkey en AWS) con una clave por negocio,
  `…base.visits:{due}:reading:<id>`, en la misma ranura que la lista de visitas y con caducidad de 2 horas (un negocio
  sin uso se visita cada hora). El pase de métricas, una vez por minuto, lee en control la lista de negocios servidos y
  sus lecturas de una vez (`get_many`), y publica `OldestPendingAgeSeconds`, `AppsActivationStuck` y
  `AgentOldestPendingAgeSeconds` (desde cuándo espera el turno más antiguo del agente que nadie ha empezado; no cuentan
  el que está en marcha ni lo que espera el sí de una persona; mientras espera uno, su negocio se visita cada 5 s y la
  visita lo reparte al worker que tenga un hilo libre, `base/agent_waits.py`) con las edades
  contadas en el momento de publicar; nunca abre conexión con la base de un negocio. Un negocio con algo fiscal
  pendiente se visita cada minuto (la cola de VeriFactu); uno sin nada pendiente sigue diciendo «nada pendiente» hasta
  que algo cambia allí, y lo que cambia trae su visita. Un negocio sin lectura (aún no visitado, su última visita falló,
  la lectura caducó o Valkey no contesta) conserva la última que tuvo el pase y, si no la había, cuenta como pendiente
  desde ese primer pase sin leerla: nunca se publica un cero inventado. Con varios workers solo publica uno, con un
  arriendo de 60 s en `…{due}:metrics` que renueva en cada vuelta y suelta al parar; sin Valkey, o mientras no
  contesta, publica cada uno. Tests: `base/tests/test_metrics.py`, `base/tests/test_metrics_from_visits.py`,
  `base/tests/test_visit_readings.py` y `base/tests/test_worker_metrics.py`.
- **Tareas programadas por demanda** (`base/scheduler.py`, `base.hub_visits`): una app declara cada tarea en
  `scheduled_tasks` de su `LiveAppConfig` (`name`, `operation`, `cron` en UTC y `catch_up`) y, si solo tiene trabajo a
  veces, `"pending": "<app>.<entidad>.<acción>"`: una consulta `@operation` de la propia app, sin entrada, que devuelve
  `{"at": datetime | None}` leyendo sus propias filas, la primera hora a la que la tarea tiene algo que hacer (`None`,
  nada). Mientras `at` es `None` la tarea no tiene `next_run` y el worker no entra en el negocio por ella; si no, corre
  en la primera hora de su cron que sea igual o posterior a `at` y aún por llegar. El cron es el ritmo máximo: un
  trabajo vencido, una ejecución que falla o una consulta que falla (queda en el log) esperan a la siguiente hora del
  cron, nunca en bucle. La hora se rehace al terminar cada ejecución, en su misma transacción, y al final de cada
  visita (`scheduler.refresh`, con `SKIP LOCKED`, en la misma transacción que lee lo próximo,
  `queries.due_work.next_due`). La app no avisa a nadie más: la operación que deja trabajo graba su evento, su aviso
  tras el COMMIT trae la visita y el refresco lo ve. `base.E022` rechaza al arrancar un `pending` que no es una
  consulta de la misma app, sin entrada y con `at`. Una tarea sin `pending` sigue su cron. Una tarea con
  `"paced_by_use": True` va al ritmo de uso del negocio: su hora solo trae al worker mientras el negocio está activo
  (uso en la última semana, `ACTIVE_WINDOW`); si no, corre en la comprobación de cada hora (`DueWork.paced_at`). La usa
  la lectura de la Bandeja de correo; test: `base/tests/test_paced_by_use.py`. Hoy son por demanda todas
  las del Hub: la cola de VeriFactu y las tres de cada minuto de Automatizaciones, las de cada 5 minutos de Caja (el
  cierre automático), del correo de las facturas y de la bandeja de WhatsApp, las de cada 15 minutos de Control
  horario (las jornadas olvidadas) y Reservas (las pendientes que nadie confirmó), y las de
  cada hora de Automatizaciones (la poda del historial), Impresión (la de la cola), Servicios (las sesiones reservadas
  sin cobrar) y Mesas (las retenciones vencidas); la respuesta de su `pending` es
  `base.schemas.scheduler.PendingOut`. La
  versión anterior no corre una fila sin `next_run`: si se vuelve a ella, bajar `base` a la migración 0040 da la hora
  actual a todas. Tests: `base/tests/test_scheduler_pending.py` y
  `base/tests/test_hub_visits_on_demand.py`.
- Lo que una reacción o una tarea programada deja para después del COMMIT y espera a la red va por
  `base.outbound.after_commit(fn, *args)`: `THREADS` (4) hilos del
  worker en el contexto de BD de la operación que lo pidió (`base.tenancy.context.use_again`), `QUEUED` (1000) en
  espera, sin encolar dos veces lo que ya espera; `release()` suelta la conexión antes de esperar a la red; al parar, el
  worker da `OUTBOUND_GRACE_SECONDS` (15) a lo que corre y tira lo que espera. Un trabajo puede perderse: solo vale para
  lo que su app recupera sola (reclamo con plazo y barrido, como `flow.run.claim_call`). En los tests corre en línea
  (`conftest.py`); la marca `outbound_threads` da los hilos de verdad. Tests: `base/tests/test_outbound.py` y
  `apps/flow/tests/test_relay.py`.
- Una operación sin base de datos (`database=False`) que necesita leer algo antes de esperar a la red lo lee con
  `base.outbound.apart(fn, *args)`: `fn` corre en un hilo propio con el contexto de BD y el idioma de quien llama, en
  una transacción suya que termina antes de la espera; quien llama recibe su resultado o su excepción y el hilo
  devuelve sus conexiones. Lo usa abrir un adjunto de la Bandeja de correo. Test: `base/tests/test_outbound_apart.py`.
- Un secreto que un negocio guarda se cifra con `base/sealing.py` (Fernet de `cryptography`):
  `seal(valor, key_name=…)`, `open_value(guardado, key_name=…)` y `available(key_name)`, con el nombre del ajuste que
  trae la clave del entorno; cada app, la suya. Sin una clave utilizable da `Unavailable`; con otra clave, lo guardado
  da `Unreadable`; cada app los traduce a su error. Ninguna app nueva copia el cifrado: hoy la usan Automatizaciones
  (`apps/flow/vault.py`) y la Bandeja de correo (`apps/email_inbox/credentials.py`), y el certificado propio de
  VeriFactu conserva el suyo. Tests: `base/tests/test_sealing.py`.
- Un trabajo corre en el contexto de quien lo pide, fijado al pedirlo (`Job` inmutable): cada BD solo guarda sus
  filas, la operación de otro hub se rechaza (`HubContextMismatch`) y ningún trabajo entra jamás en la BD de otro hub
  (hub#1053).
- Informe de errores de la pantalla: `base/frontend/lib/error-report.ts` (`error`, `unhandledrejection` y
  `app.config.errorHandler`; `navigator.sendBeacon`, el mismo error una vez cada 30 s, 50 recordados), instalado en
  `frontend/main.ts`. No envía los avisos del navegador de `BROWSER_NOTICES` («ResizeObserver loop completed with
  undelivered notifications.» y la forma vieja «ResizeObserver loop limit exceeded»): solo un `error` de `window` sin
  `Error` detrás (traza vacía) con el mensaje entero, como `ignoreErrors` de Sentry o las reglas de TrackJS; otro mensaje
  que nombre ResizeObserver, o las mismas palabras lanzadas por la app, sí se envían (`error-report.test.ts`, «the
  browser notices that are no error»). `POST /api/error-report` (`base/error_report.py`, fuera de ninja: un beacon no lleva CSRF) exige
  sesión, 30 por minuto y persona (`base.rate_limited`), cuerpo ≤ 16 KB y JSON, y escribe una línea `frontend.error
  {json}` en ERROR del logger `base.error_report` (host, usuario, pantalla, mensaje y traza recortados); el logging
  va a la consola y de ahí a CloudWatch (`config/settings/observability.py` `LOGGING`). Tests: `base/tests/test_error_report.py`,
  `base/frontend/lib/error-report.test.ts`.
- Pantalla: `SystemPage.vue` con `SystemUsage.vue`, `SystemRelease.vue`, `FailedEvents.vue` (descartar en
  `ConfirmDialog` con motivo; reenviar todos con `confirm`) y `SystemLog.vue` (`DataTable`; en el móvil, la hora y el nivel, y el evento al abrir la fila).
  e2e: `tests/e2e/base-system.spec.ts` (tres tamaños, dos hubs, campana → `#events`).

- **Ajustes del negocio (BASE-F48…F51).** `base.business.get` (`GET /api/business`, `base.view_home`,
  viva con `base.hub.registered`): la fila del registro del ámbito, la que manda el SaaS por `PUT /internal/hubs/{id}`
  (nombre, país, zona e idioma, HUBS-F15), con la moneda del país (`base/business.py`: CLDR por Babel; sin país,
  `EUR`), los nombres en el idioma de la persona y `settings_url` = `SAAS_URL/dashboard/businesses/<id>/settings` (vacío en una
  demo). El registro se aplica como la plataforma: tras su COMMIT, `base.hub.register` avisa también al canal del
  propio negocio (`base/tests/test_business_live.py`). El Hub no guarda ni cambia nada de esto y no hay almacén
  clave/valor de ajustes: cada ajuste es de su dueño (país, zona e idioma en el registro; territorio en Impuestos, TAX-F11; emisor en Facturación, INVOICE-F21; la moneda, la del país). El hub
  propio de ERPlora (`PLATFORM_HUB_SLUG`; una fila del registro con BD propia, de `create_platform_hub`)
  contesta el negocio de ERPlora, su emisor:
  `PLATFORM_ISSUER_LEGAL_NAME` y `PLATFORM_ISSUER_COUNTRY` con la moneda de ese país, la zona del despliegue y el idioma
  `PLATFORM_HUB_LANGUAGE` (español por defecto; `create_platform_hub` lo pone también en su fila),
  `demo` falso y `settings_url` vacío (nada suyo se cambia en erplora.com, y `BusinessPanel` dice en todos los roles que
  esos datos los pone ERPlora en su servidor, sin enlace), con fila o sin ella; su host es el de
  `PLATFORM_HUB_SLUG` (`erp`), el único nombre reservado que se sirve (`base/tests/test_platform_hub_host.py`). La moneda
  que cobra cada app (BASE-F50, hub#577) es
  `base.operations.business_currency(scope)`: la de `base.business.get` leída como la plataforma (`system_context`;
  una API key solo tiene los permisos de lo que cobra) y, en un ámbito que no es de ningún hub, su `NotFound`, nunca un
  `EUR` por defecto (`base/tests/test_business_currency.py`). Un importe con su moneda lo escribe el servidor solo con
  `base.business.money_text(cents, currency)` (unidad menor → texto con los decimales de la moneda, en el idioma activo
  o el que se le pase), igual que `Intl.NumberFormat` en el navegador: el patrón de CLDR por Babel más el espaciado de
  moneda de CLDR, que Babel no aplica («PLN 15.50» con U+00A0, nunca «PLN15.50»; «€15.50»; «15,50 PLN»), y
  `grouped=False` para la exportación que su importación relee (flujo money-text). Lo usan el aviso y el tique de
  Ventas, el documento de Facturación, la exportación de Inventario, la web pública y los huecos de las aprobaciones;
  `tests/test_guardrails_money.py` no deja llamar a `format_currency` ni a `get_currency_symbol` de Babel fuera de él.
  El símbolo solo, para el papel que compone la app del dispositivo, lo da `base.business.currency_symbol(currency,
  language)`: el de CLDR en ese idioma («€»; «$» y «£» en inglés; «US$» en español; el código cuando CLDR no tiene
  otro), que Impresión pone en cada documento que imprime (hub#2920).
  Ventas, Facturación, Inventario, Tarifas e
  Impresión la leen con `base.operations.business_currency(ctx.scope)`, sin copia propia (la `business_currency(ctx)`
  de `apps/sale/queries/business.py` solo la llama); en pantalla,
  Clientes, Menús y combos, Citas y la vista previa de Reserva online la leen con `useBusinessMoney` (ninguna fija
  una moneda; la ficha de prueba de `base.business.get` es `base/frontend/__tests__/business.ts`). Pantallas: `SettingsPage.vue` (pestañas por hash `#business`, `#tickets`,
  `#data`; `#tax` abre Negocio; `lib/settings-tabs.ts`) y `components/settings/{BusinessPanel,TicketsPanel,SettingsRow}.vue`.
  Tests: `base/tests/test_business.py`, `test_queries_business.py`, `test_business_live.py`; e2e
  `tests/e2e/base-settings-business.spec.ts`, con el Hub y el SaaS reales.
- **El logo del negocio (BASE-F134).** Es del negocio, no del registro: una sola fila en su base (`BusinessLogo`,
  `base/models/business_logo.py`). `base.business.logo_set` (`POST /api/business/logo`, `base.administer_hub`, sin
  asistente: lleva el fichero) lo guarda como toda imagen que el negocio enseña a cualquiera (`base.public_images`) en
  la carpeta pública de base `logo/` (`base.media.LOGO_FOLDER`), y al subirlo hace una sola vez su versión para el papel
  (`base/logo_raster.py`, con Pillow: sobre blanco, en grises, reducida sin agrandar a 384 × 200 puntos, el ancho a
  múltiplo de 8 y tramado de Floyd–Steinberg): las filas empaquetadas van en la fila, para que imprimir no abra
  Pillow, y un PNG de un bit al lado del original (`<nombre>.print.png`) para la vista previa.
  `base.business.logo_remove` (`POST /api/business/logo/remove`) lo quita y deja los ficheros, que se nombran por su
  contenido. Las dos avisan con `base.business.logo_changed`, y `base.business.get` sigue viva con él.
  `base.queries.business_logo` da a las apps lo que necesitan: `logo_url(scope)` (Reserva online), `logo_file()`
  (Facturación: el fichero que su A4 lleva dentro, con `base.page_images`, porque una página impresa sin red solo admite
  imágenes `data:`) y `print_logo()` (Impresión: `{width, height, data}` en base64, o `None`).
- **La hora del negocio** (hub#687): la zona la lee un solo sitio, `base.business.business_zone()`: la del hub en el que se
  trabaja (`control.Hub.timezone`, la manda el SaaS), la del despliegue en la plataforma o si no tiene una que Python
  conozca (`zone_of`); sin contexto, `HubContextMissing`, como un modelo de hub. La usan la tarjeta del asistente, los
  avisos del Inicio y los textos de las automatizaciones (`base.home.device_notices.moment`), el CSV de autorizaciones y las apps; una
  lectura nueva del reloj del despliegue la para `tests/test_guardrails_zone.py`. En pantalla, `useBusinessZone`
  (`base/frontend/lib/zone.ts`), que también siguen Fichajes, Tareas y la bandeja de WhatsApp (hub#779): toda pantalla
  escribe un instante con esa zona (la `timeZone` de `formatDateTime` o de `Intl.DateTimeFormat`, o el `format` propio de
  una columna `dateTime`), y una que lo escribe sin nombrar zona la para `tests/test_guardrails_zone.py` (hub#4296). Las fechas de
  la factura, el día y el número de una venta, el «hoy» de Impuestos y las horas de VeriFactu (la de generación de cada
  registro, con su huso) van juntos en ese reloj, porque llegan a un registro fiscal (lo congela
  `tests/test_guardrails_fiscal_clock.py`). Solo Ajustes › Negocio del hub de plataforma dice a propósito la zona del
  despliegue.
- **Acceso (BASE-F52…F71).** Modelos de hub en el paquete `base/models/`: `TrustedDevice` (el dispositivo:
  `token_digest` = SHA-256 del token de 256 bits de la cookie `hub_device`, httpOnly; nunca el token; `mode`
  `shared`/`personal` con quién y cuándo, `name`, `agent`, última persona y entrada, `ended_reason` `device_limit`),
  `Credential` (por `username`: `pin_hash` argon2id y `badge_digest` = HMAC-SHA256 del número con
  `AccessSettings.badge_key`), `AccessSettings` (fila única del negocio: `pin_policy` `always`/`per_shift`/`never`,
  `pin_inactivity_minutes`, `pin_length` 4/6; un valor que esta versión no entiende se lee como el de fábrica,
  `base/access.py`) y `Profile` (nombre, correo de contacto, foto, idioma, apariencia). En control, `SessionOwner`
  anota además `device_id` y `credential` (`account`, `pin`, `badge`).
- Entrar con la cuenta (BASE-F52, F53) es el canje de siempre (`/auth/callback`) más `services.trust_device` (la
  cookie `hub_device`), la duración de la sesión por dispositivo y negocio (`access.session_lifetime`: 12 h
  compartido, 30 días personal, tope de 1 h con `always`) y `_end_other_devices`, que aplica `plan.max_devices` de
  la foto (BASE-F57) con la misma selección que el aviso (`queries.devices.sessions_past_the_cap`). Una entrada que
  dejaría fuera a otro dispositivo no abre sesión: se guarda en la sesión del navegador, 5 minutos
  (`base/entry_hold.py`; en uno sin sesión, la sesión dura lo mismo y cancelar la vacía, así que se va su cookie), y
  la cuenta vuelve a `/login?entry=held`; el PIN y la placa responden 409 `base.entry_held`. `/auth/entry`
  (`base/entry_views.py`, CSRF como el PIN) dice con `GET` si hay una pendiente (`held`) y qué dispositivos cerraría
  (`covered`, `devices` con `name`, `agent`, `last_user` y `duties`, y `plan_url`), con `POST` entra igualmente y con
  `DELETE` la olvida; `POST` sin entrada pendiente, 404 `base.entry_not_held`. Lo que cada app dice de un dispositivo sale de la consulta que
  declara en `device_duties` de su `apps.py` (`base/device_duties.py`; Impresión, `printing.device.duties`), con el
  contexto del sistema y solo si la app está encendida. El PIN y la placa son vistas de Django tras el CSRF, porque abren sesión (ninguna operación
  lo hace): `POST /auth/pin {person, pin, next}` y `POST /auth/badge {badge, next}` (`base/auth_views.py`), en este
  orden: freno por dirección (`PIN_ADDRESS_LIMIT`, 20 en 15 min), dispositivo compartido de un negocio que pregunta
  (403 `base.device_not_trusted`, `base.pin_not_offered`), freno por persona (`PIN_PERSON_LIMIT`, 5 en 5 min; la
  placa, por su número) y la credencial de una persona activa del negocio (401 `base.pin_incorrect`,
  `base.badge_unknown`; 429 `base.too_many_attempts` con `Retry-After`). Lo aceptado no cuenta y reinicia el freno
  de esa persona. La entrada deja la cookie del idioma de la persona (gh:hub#2639). Cada freno guarda en la caché la
  cuenta y el final de su ventana, y los lee y los olvida en una sola llamada: su clave va entre llaves
  (`base.throttle:{limit:pin:<hub>:<persona>}` y `…}:until`) para que el clúster de Valkey de AWS las guarde en la
  misma ranura. Sin eso el clúster rechazaba la lectura (`CROSSSLOT`), el freno se apartaba y el pinpad aceptó
  nueve PIN erróneos seguidos en producción (hub#440).
- El salto a erplora.com sale de `base/account_jump.py`: lleva `prompt=login` desde un navegador cuya cookie
  `hub_device` nombra un dispositivo que el negocio ya no conoce (`queries.devices.was_removed`), hasta que alguien entra
  ahí y la cookie es la de un dispositivo nuevo.
- `way_in` (sin sesión, pidiendo HTML): al Acceso (`/login`) si el dispositivo ofrece el pinpad
  (`queries.access.pin_door_open`), con `notice=ended` si llegó la cookie de una sesión que ya no existe, o si otra entrada
  cerró la suya (`notice=device_limit`); si no, el salto de siempre a la entrada de erplora.com, que devuelve dentro
  mientras su sesión vive (BASE-F13, `tests/e2e/helpers-login-hub-session.spec.ts`). `/auth/logout` en una caja con
  pinpad vuelve a `/login`.
- Esa cookie solo la olvida una carga de página (`base/session_cookie.py`, el `SessionMiddleware` de Django con un
  cambio): la página abierta se entera del cierre por una llamada (la reconexión de su flujo vivo, cualquier llamada que
  recibe el 401) y recarga, y si la respuesta de esa llamada borrase la cookie, como hace Django, la recarga llegaría sin
  ella y Acceso no diría «Tu sesión ha terminado» (gh:hub#4032). Cerrar la sesión la sigue borrando en su propia
  respuesta. Dentro de la app instalada, antes de recargar la página pregunta si el negocio ya no existe (HUB_APP-F05 de
  ERPlora/app) con `GET /api/me`, que no cierra nada (`base/frontend/lib/change-business.ts`): preguntarlo cerrando la
  sesión borraría la cookie, y la app saldría a Acceso sin el aviso. Lo recorre
  `tests/e2e/base-session-ended-till.spec.ts`: la caja con PIN de la persona que la propietaria quita del negocio en
  erplora.com, en un navegador y dentro de la app.
- Operaciones (`base/queries/`, `base/services/`; rutas en `base/api/access.py` y `frontend/generated/operations.json`):
  `base.access.door` (sin sesión: la cookie decide; nunca da caras a quien el PIN no dejaría entrar, ni correos:
  `queries.people.face_name`, gh:hub#2536), `base.access.faces` (viva, `base.view_home`), `base.pin.set` (freno
  `PIN_CHANGE_LIMIT`, 30 en 1 h; 409 `base.pin_taken`, 403 `base.pin_current_wrong`), `base.device.current` y
  `base.device.mode_set`, `base.device.list|rename|remove|prune` y `base.access.settings|settings_update`
  (`base.administer_hub`), y `base.profile.get|update|preferences_set|avatar_set|avatar_remove` (`preferences_set` cambia solo lo
  que se le manda, y sin el idioma no deja su cookie; la foto, en `avatars/` del almacén del hub, servida solo a una
  sesión: `AVATARS_FOLDER` de `base/media.py`). Eventos
  `base.pin.set`, `base.device.mode_changed|renamed|removed|pruned`, `base.access.settings_changed` y
  `base.profile.updated`; `base/live.py` sigue con ellos las caras, los dispositivos, el dial y el perfil.
- El pase a erplora.com (BASE-F11; ACCOUNTS-F29 del SaaS): `base.saas_pass.create` (`base/services/`, `not_for_models="secret"`:
  en un chat se quedaría en su historial; `database=False`) firma al pulsar, nunca en el HTML de `hub-home`, donde
  caducaría en un minuto y lo leería cualquier script: `signing.dumps({user, hub, next, nonce}, key=INTERNAL_SHARED_SECRET,
  salt="erplora.hub-pass.v1")`, y devuelve `SAAS_URL/hub-pass/?pass=…`. Solo en una sesión abierta con la cuenta
  (`_session_account`; si no, `base.saas_pass_needs_account`: nunca PIN, placa ni demo); `next=business`, además, con
  `base.open_management`, solo del propietario y del administrador (`base.saas_pass_needs_management`); `next=plan`, nunca en el hub de ERPlora (409
  `base.saas_pass_no_plan`); sin secreto, 503 `base.saas_pass_unavailable`, porque el
  firmante de Django caería en `SECRET_KEY`. No se consulta al SaaS (PLAN-SAAS §2) y el pase no va a ningún log.
  `base/frontend/lib/saas-pass.ts` (`useSaasPass`) es la segunda puerta de salida del Hub: abre `about:blank` dentro del
  clic (tras un `await` el navegador la bloquea), le quita `opener` y le pone la dirección al llegar; en la app instalada
  la saca por `openExternalLink`. Un error u 8 s sin respuesta (`SIGN_TIMEOUT_MS`: `client.api.call` no tiene tiempo
  límite) abren la dirección de siempre, que sigue en el `href`. Todo «Mejorar plan» con pase es una sola pieza,
  `base/frontend/components/PlanUpgradeLink.vue` (`plan`; hub#853): recibe la dirección (`url`), dice «Mejorar plan» o lo
  que su sitio le pone dentro, y quien la coloca decide su clase y `data-testid`. Si sale lo decide una sola regla,
  `useMayBuy` de `base/frontend/lib/plan-link.ts`: en la web y con `base.own_business`, porque en erplora.com solo el
  propietario compra (`usePlanLink` la aplica a la dirección de `hub-home`; `canUpgrade` del asistente y los enlaces a
  la Tienda de `AppsPage` y `AppBlockedPage`, también). Las direcciones de los planes y de la Tienda las da
  `base/saas_store.py`, vacías en el hub de ERPlora (`platform_hub.is_platform_slug`): sin dirección no sale ninguno
  (`base/tests/test_saas_store.py`, `test_platform_hub_no_plan.py`). La colocan
  `UpgradePlanLink` (pie del menú, con su icono), `SystemUsage`, `PeopleList` y `AppsPage`; su test prohíbe que un `.vue` vuelva a
  escribir a mano `openSaasPass('plan', …)`. Además usan `useSaasPass` `ManageLink` (`business`) y `openPlan` de
  `lib/assistant-hub.ts`, que recibe el clic de «Mejorar plan» del panel de `@erplora/ui` (`plan`) y pasa el cliente del
  panel a `useSaasPass`, porque ese clic corre fuera del `setup` de un componente. Tests: `base/tests/test_saas_pass.py`,
  `lib/saas-pass.test.ts`, `components/PlanUpgradeLink.test.ts`, `lib/assistant-hub.test.ts`,
  `frontend/external-links.test.ts`; e2e
  `tests/e2e/base-chrome.spec.ts`, `tests/e2e/base-assistant.spec.ts` y `tests/e2e/whatsapp-inbox-plan-cap.spec.ts`.
- `base/spa.py` incrusta en `hub-home` `access` (`credential`, `switch_user`, `idle_minutes`) y `preferences` (la
  apariencia propia); `plan_url` y `account_url` solo en una sesión abierta con la cuenta
  (gh:hub#2506), y `manage_url` (`SAAS_URL/dashboard/businesses/<id del hub>`, BASE-F11) y `members_url` (sus
  «Miembros») además solo con el permiso `base.open_management`: del propietario y del administrador por `base.*`, que son
  a quienes erplora.com deja gestionar el negocio (al encargado, al empleado y a la gestoría les dice «No tienes permiso
  para gestionar este negocio»). Lo da solo el rol de la invitación (`INVITATION_ONLY` de `base/permissions.py`): un rol
  del negocio no lo tiene entre los suyos (`grantable`), y `access_for` se lo suma al administrador que tiene uno, porque
  erplora.com no conoce los roles del negocio. Lo que es solo del propietario es `base.own_business` (`OWNER_ONLY` de `base/permissions.py`):
  `permissions_of_role` da al propietario todo lo declarado y al administrador todo menos eso, y ninguna app lo da a
  otro rol (`base/tests/test_permissions.py`). Lo exigen `base.hub.reset`, `base.hub.dumps` y `base.hub.dump_link`, y
  en la pantalla, «Mejorar plan», la Tienda y «Restablecer el negocio» con «Copias de los datos»
  (`components/data/ResetPanel.vue`). Lo pinta `ManageLink.vue` (`menu-manage`, `ion:open-outline`) al pie del menú lateral,
  justo debajo de «Mejorar plan» (`UpgradePlanLink.vue`): los dos van en `SidebarFooter.vue`, la pieza
  `sidebarFooter` de `createShell` en `frontend/main.ts`; la barra de arriba solo lleva los destellos y la campana. Es
  un enlace con `target=_blank rel=noopener` que al pulsarlo lleva el pase y en la app instalada sale por
  `openExternalLink` de `@erplora/ui/shell` (`open_external_url`); `base/frontend/lib/management.ts` lo oculta en la copia
  de Google Play (`device_context` → `distribution: "play"`, gh:hub#1897) y no lo enseña hasta que la app contesta. Esos
  son los dos únicos caminos de salida del Hub (gh:hub#439): todo enlace `_blank` de `base/frontend` y de las apps llama a
  `openExternalLink` u `openSaasPass` en su `@click` (o en la función que nombra), los que llevan al panel de erplora.com («Invitar»,
  «Cambiar roles», «Abrir en erplora.com», «Cambiar en erplora.com») llevan además `managementOffered()`, y lo que
  vende («Mejorar plan» del acceso, de Sistema…) va con `isWeb`; lo vigila `frontend/external-links.test.ts`, con
  su lista de espera por issue, hoy vacía. Tests:
  `base/tests/test_spa.py`, `test_access_spa.py`, `ManageLink.test.ts`, `SidebarFooter.test.ts`,
  `ShellChrome.test.ts`, `lib/management.test.ts`; e2e
  `tests/e2e/base-chrome.spec.ts` y `base-access.spec.ts` (BASE-G56). En `frontend/main.ts`, el menú de usuario lleva «Perfil» y «Cambiar de usuario», y `startWayIn`
  (`base/frontend/lib/access.ts`) arma el bloqueo por inactividad con esos minutos (gh:hub#2537, #2677: no hay
  lectura aparte que pueda fallar), contados desde la última actividad de cualquier pestaña del navegador, que cada
  una deja en `localStorage` (`erplora.base.lastActivity`; gh:hub#4400), pinta la apariencia propia y, tras un cambio de usuario (anunciado en
  `sessionStorage`), dice «Ahora atiende {name}» y olvida la apariencia anterior. Cambiar de usuario abre la sesión
  nueva sobre la vieja y recarga la pantalla en curso (`location.replace`): nada de quien se fue queda en memoria
  (gh:hub#2538, #2539); la cuenta abierta de Ventas la recuerda su app (`useCurrentCheck`). Guardar el nombre en Mi
  perfil llama a `sessionChanged()` (`lib/access.ts`) y `frontend/main.ts` vuelve a leer `base.session.me`, que es la
  sesión que pinta el shell (el menú lateral); si esa lectura falla, se queda la que había.
- «Uso y plan» (BASE-F40, `queries.usage.plan_usage`) cuenta los dispositivos en uso con la regla del tope de BASE-F57
  (`services._end_other_devices`): los `device_id` distintos de las sesiones vivas del host (`SessionOwner`).
- `TrustedDevice`, `Credential`, `AccessSettings` y `Profile` viven en la BD de cada negocio, y no hay ninguno en una
  compartida: la lista de dispositivos, el dial y «Quitar» son de ese negocio. Las caras y los PIN se
  filtran además por las personas del negocio (`Membership`, en control). El e2e devuelve el dial al de fábrica al
  acabar.
- Tests: `base/tests/test_access*.py` y `test_api.py`; Vitest de `base/frontend/lib/access.test.ts`,
  `components/{PinPad,PinDoor,DeviceModeCard,PinPolicyCard,DevicesCard}.test.ts`,
  `pages/{Login,PinSetup,SwitchUser,Profile,Settings}Page.test.ts` y `frontend/main.test.ts`; e2e
  `tests/e2e/base-access.spec.ts` (dos personas, dos dispositivos, plan Gratis, una cuenta de Ventas abierta durante
  el cambio de usuario).
- Archivos (BASE-F72…F76) no tiene modelo ni tabla: lista el almacén `STORAGES["hub_files"]` (`base/storage.py`: S3
  con bucket, si no disco bajo `MEDIA_ROOT`) bajo `hub-<hex>/files/<ruta>` con `base/files/` (sin ORM: nombres y
  rutas, el `.keep` de una carpeta vacía, listar, subir, carpeta, renombrar, mover, borrar y `file_response`). Las
  operaciones: `base.file.list` y `base.file.read` (`queries.py`, `base.view_files`), y en
  `services.py` `base.file.upload`, `create_folder` y `rename` (`base.upload_files`), `move` (`base.delete_files` y
  además `base.upload_files`) y `delete` (`base.delete_files`). Rutas `/api/files`, `/api/files/raw` (los bytes con
  `Cache-Control: private, no-store`, adjunto salvo `inline` en un tipo que se puede enseñar, CSP `sandbox`; su
  descripción en JSON con `Accept: application/json`) y `/api/files/{upload,folder,rename,move,delete}`; eventos
  `base.file.*` y consulta viva `base.file.list`. Nunca por `/p/media/` (solo sirve las carpetas que declaran las apps,
  abajo, y las fotos de las personas). Topes: 25 MB por archivo (cuerpo de 35,1 MB en base64), nombre de 255 bytes, carpeta de 100
  caracteres y ruta de 980 bytes; los programas (`BLOCKED_EXTENSIONS`, la lista de Gmail) se rechazan. Subir nunca pisa:
  la escritura es condicional (`If-None-Match: *` en S3, `O_EXCL` en disco) y, si otra subida del mismo nombre llegó
  antes, toma el siguiente nombre libre. Un listado lee solo la carpeta abierta (`Delimiter` en S3); el árbol de carpetas
  y lo que ocupan los archivos salen del índice del hub, guardado en la caché (`base.files:{<hex>}:*`: el hub entre
  llaves, para que sus tres claves caigan en una ranura del clúster; 10 minutos como mucho): una subida le suma sus
  bytes y crear, renombrar, mover o borrar lo olvidan, así que un lote de subidas y los
  listados de después recorren los archivos una sola vez; lo que guardan las apps se cuenta en cada llamada. El espacio
  es el de todo el prefijo del hub, contra `plan.max_storage_bytes` de la foto del SaaS (sin él, «Sin límite»). Una app que
  guarde archivos lo hace en su carpeta propia del prefijo (como `website/`), fuera de `files/`, y Archivos no la
  enseña; antes de guardar uno nuevo pasa por la misma comprobación del espacio que Archivos,
  `base.queries.files.refuse_past_the_plans_space(ctx, store, size)` (el plan del hub de `ctx`, en su idioma): el límite, el
  409 `base.file_no_space` y su frase viven solo en `base.files.space.refuse_past_the_space`, nunca copiados en una app.
  Lo que una app guarda como registro y nadie sube (la copia del PDF de cada correo de una factura, `invoice/sent/`) no
  cuenta en el espacio ni pasa por esa comprobación: la app declara esas carpetas suyas en `uncounted_media` de su
  `LiveAppConfig` y `base.files.space` las salta (baja carpeta a carpeta solo donde hay una), así que tampoco entran en
  `s3_bytes` del uso nocturno. Test: `base/tests/test_files_space_uncounted.py`.
  Pantalla: `pages/FilesPage.vue`, `components/{FileTree,FilePreview}.vue` y `lib/{files,pdf}.ts` (pdf.js en el
  hilo principal). Tests: `base/tests/test_files.py`, `test_files_api.py`, el Vitest de cada pieza y el e2e
  `tests/e2e/base-files.spec.ts` (tres tamaños, el empleado y el hub B que nunca ve los de A),
  `tests/e2e/base-files.documents.spec.ts` (la vista previa de un JSON, una hoja de cálculo y un Word, en los tres
  tamaños) y `tests/e2e/fix-base-plan-space-check.spec.ts` (el tope en español: Archivos y la web dicen la misma
  frase), con sus ayudantes comunes en `tests/e2e/base-files-helpers.ts`.
- Al purgar un hub, `base.files.delete_hub.delete_hub_files` borra su prefijo entero (`base.storage.hub_prefix`) y ningún otro: lo
  llaman `base.services.demos.purge_demo_data` (demo, PUBLIC-F34) y `base.tenancy.offboarding` (baja, BASE-F109), siempre tras el
  `DROP` (PLAN-DB §6 «Baja», paso 4), fuera de toda transacción y antes de la fila. Un fallo es `HubFilesNotDeleted`, también
  las claves que `DeleteObjects` rechaza dentro de un 200: el hub sigue `dropping` con el error en `last_error`
  (`drop_failed: HubFilesNotDeleted: …`, `files_purge_failed: …`) y se reintenta; nunca queda `purged` con ficheros. El
  bucket tiene versionado: la clave deja su marcador de borrado y la versión antigua se va a los 90 días por la regla
  `noncurrent` de aws (`s3.tf`). Tests: `base/tests/test_files_delete_hub.py`, `test_offboarding.py`,
  `test_provision_demos.py`.
- Lo que dejaron las purgas de antes de hub#781 (una fila `purged` no vuelve a pasar por la purga) se borra una vez con
  `manage.py delete_leftover_hub_files` (hub#785): busca en el almacén las carpetas de arriba con forma de prefijo de hub
  (`base.files.delete_hub.hubs_in_store`, `hub-<hex>`) y, después de listarlas, lee el registro (`base.services.demos.gone_hubs`): solo
  cuenta un hub `purged` o sin fila (la lápida de una demo, olvidada a los `DEMO_TOMBSTONE_DAYS`) cuyo prefijo aún guarda
  claves. Cualquier otro estado conserva sus ficheros, `shared/`, `_inventory/` y lo que no es un prefijo de hub no se
  miran, y no abre la base de datos de ningún hub. Sin `--delete` solo lista (prefijo, motivo, claves y bytes); con él
  borra cada uno con `delete_hub_files`, y un prefijo que falla no para a los demás y deja el comando en error. Corre como
  tarea suelta de la familia `worker`, la que borra del bucket. Test: `base/tests/test_delete_leftover_hub_files.py`.
- **`/p/media/<hex>/<nombre>`** (`base/media.py`): sirve, desde el
  host de su hub y nunca el de otro, solo las carpetas del almacén que declara cada app en su `LiveAppConfig`:
  `public_media` (cualquiera; caché pública de un año: `website/img/`, las imágenes de la web) y `members_media` (solo una
  sesión de este hub, caché `private`: `whatsapp_inbox/samples/`, el archivo de la cabecera de una plantilla); las fotos de
  las personas (`AVATARS_FOLDER`, `avatars/`) son de `base`, para las sesiones. Un visitante que pide un archivo de
  miembros recibe el 404 de uno que no existe; una carpeta de miembros dentro de una pública sigue siendo de miembros, y
  una app apagada en el negocio (`base.activation.off_apps`) no sirve ninguna de las suyas. Cada carpeta empieza por la
  etiqueta de su app y una `/`, acaba en `/` y no sube (`..`, `.`, segmento vacío, `\`): una app nunca abre la carpeta de
  otra. Lo que no cumple no se sirve y `base.E010` lo dice al arrancar. Una app que guarde archivos para enseñarlos los
  declara ahí, sin tocar `base/`. Con el almacén en el bucket (AWS), el archivo de una carpeta pública no pasa por el
  proceso web: tras esas comprobaciones, la respuesta es una redirección (302, que el navegador guarda 5 minutos) a su
  enlace en el bucket, firmado con SigV4 para 10 minutos (`base.media.to_the_bucket`, `base.storage.LINK_SECONDS`), que
  lo da con su tipo y con la caché de un año; así una página con muchas fotos no frena lo demás del negocio. Un archivo
  de miembros sigue saliendo del Hub, tras mirar la sesión, porque un enlace firmado vale para quien lo tenga. Las
  páginas dejan entrar imágenes de la dirección de ese bucket y de ninguna otra (`HUB_FILES_ORIGIN`, en `img-src` de la
  CSP del Hub y de la web pública). Sin bucket (local, tests) el Hub sirve el archivo. Tests: `base/tests/test_media.py`
  (miembro, visitante, otro hub, app apagada, `..` y la carpeta de otra app), `base/tests/test_media_bucket.py` (lo
  mismo con un S3 de verdad, siguiendo la redirección) y, por app, el suyo
  (`apps/whatsapp_inbox/tests/test_template_header_file.py`).
- **La puerta pública `/p/<slug>/<página>`** (`base/public_door.py`): las páginas sin sesión que una app da a los
  clientes del negocio, en el host de su hub. La app la pide en su `LiveAppConfig` con `public_pages = {"<página>":
  "<permiso>"}`, un permiso suyo (uno de otra app, o que no declara, no abre nada: la puerta se lo da a cualquiera; ni
  una página que también da otra app; `base.E020` lo dice al arrancar);
  hoy, Reservas online (`{"book": "online_booking.public"}`). `GET /p/<slug>/<página>` es el HTML del shell
  (`base.spa.shell`), con el dinero y la zona horaria del negocio en el bloque `public-door`, y la ruta de la app de ese camino pinta la
  página; `GET /p/<slug>/<página>/<clave>` (un solo segmento de letras, cifras, `-` y `_`: el enlace personal de una
  clienta) es el mismo HTML, para la ruta de la página que lee la clave; la puerta no la lee ni dice si abre algo, y la
  ruta va antes de las de `/p/media` y `/p/catalog` para que un negocio que se llame así también abra la suya; `POST /p/<slug>/api/<operación>` corre en el proceso una operación de esa app que pide justo ese permiso,
  como nadie (`actor=None`) y con ese permiso y ningún otro, también con una sesión abierta, con la entrada en el
  cuerpo JSON (nunca en la query) y la respuesta o el sobre de error del API, en el idioma del visitante; lleva el
  token CSRF del HTML. La página y sus llamadas hablan a quien no tiene sesión en el primer idioma de su navegador que
  el Hub habla y, si no pide ninguno, como un buscador, en español (`base/public_language.py`, el mismo de la web del
  negocio; nunca la cookie); con sesión, en el de la sesión. El negocio es el del Host: un `<slug>` que no es el suyo, una página que ninguna app da, una
  operación fuera de la página o la app apagada en el negocio, 404, con la página «Esta página no existe» de la
  plataforma, en el idioma del navegador (`base/templates/404.html`; 400, 403 y 500 tienen la suya: sin ellas Django
  escribe la suya en inglés; `base/tests/test_error_pages.py`). Tests: `base/tests/test_public_door.py` (otro
  negocio por slug y por host, app apagada, permiso ajeno, CSP, CSRF, el visitante por `X-Forwarded-For`, y el enlace
  personal: su HTML, el de otro negocio y el token de otro negocio, que da lo mismo que uno inventado) y el e2e
  `tests/e2e/online-booking-public-page.spec.ts`.
- **El aviso firmado de un tercero, `POST /p/<slug>/notify/<operación>`** (`base/public_notices.py`): el aviso que manda
  un servidor de fuera (la confirmación de un pago del banco), como formulario (`application/x-www-form-urlencoded`),
  sin sesión y sin CSRF, en el host del negocio. La app lo pide en su `LiveAppConfig` con `public_notifications =
  ["<permiso>"]`, una lista de permisos suyos (uno de otra app, o que no declara, no admite nada; `base.E023` lo dice al
  arrancar); hoy, ninguna. La puerta corre la operación que pide justo uno de esos permisos, por el mismo camino que
  las llamadas de las páginas, como nadie y con ese permiso y ningún otro. **Lo autentica la firma, que comprueba la
  operación antes de leer ni contestar nada**: la puerta no conoce ninguna clave. De la petición solo le llega el
  formulario y el negocio del Host (`ctx.request` es `None`: ni cookies, ni sesión, ni cabeceras), y corre en el idioma
  del negocio, porque quien avisa es una máquina y lo que imprima es del negocio. Los campos llegan por su nombre; uno
  repetido llega con todos sus valores, y una entrada que pide uno lo rechaza (422). Lo que no es un formulario, 422
  `invalid_payload`; el cuerpo, hasta 16 KB (413 `payload_too_large`, antes de buscar nada); hasta 60 avisos por minuto
  de una dirección a un negocio (429 `base.rate_limited`, `base.throttle`; sin caché el aviso entra y queda en el log,
  porque nadie lo manda dos veces y la firma vale por sí sola); todo método que no sea POST, 405. Otro
  negocio, la app apagada o una operación que ninguna app admite son el mismo 404, sin decir cuál. La respuesta es la
  de la operación o el sobre de error del API. Tests: `base/tests/test_public_notices.py`.
- **Asistente** (BASE-F92…F106): es **plataforma** dentro de `base/`, no un
  módulo `kind="app"`: lo traen todos los planes (el cupo mensual llega en la foto; 0 = sin asistente) y sus piezas son
  del shell y del Inicio. Las mecánicas que no dependen de la pasarela son de `live.assistant` (las mismas del panel
  del SaaS; `knowledge/raw/plans/2026-10-30-asistente-saas.md` §2 de la raíz) y `base/assistant/` (sin ORM) les añade
  lo suyo, un módulo por pieza (`_Words`, pantallas, `ALWAYS`, `NOT_FROM_CHAT`, checks y pasarela): el catálogo de herramientas (`catalog`:
  toda `@operation` de las apps activas que es una herramienta (`Operation.ai_spec()` es un `AI`) y cuyo permiso
  tiene la persona, o que su app deja aprobar a un responsable (`approvals.label_of`) y el rol propio de la persona no
  le niega (`permissions.refused_outright`). Lo que hace una pantalla lo hace también el asistente: una operación con
  ruta o consulta viva y con un permiso que declara una app es herramienta, y el modelo lee su
  docstring; sin pantalla solo lo es la que lo dice con `AI(description=…, risk=…)`. Dejar fuera algo con pantalla pide
  `not_for_models="<motivo>"`, con un motivo de `live.hidden.REASONS`: secreto, dato de salud, tarea del sistema o puerta
  pública sin sesión, vacía el negocio o documento de identidad; lleva su `risk`, que Automatizaciones respeta. Lo exige
  `base/tests/test_assistant_open_by_default.py`. Qué se ofrece a un modelo lo dice una sola pieza,
  `base.usable_operations.offered_to_a_model` (pantalla, permiso que declara una app, sin `not_for_models=` y fuera de
  `NOT_FROM_CHAT`): la leen Informes y lo que el rol no deja hacer (`base.operation.reach`). Lo que solo
  corre la plataforma (sin permiso, o con uno que ninguna app declara: `live.meta.declared_permissions`) no se abre
  nunca, ni para un superusuario. Fuera también las `base.assistant.*` y `NOT_FROM_CHAT`: `base.hub.reset`,
  `base.blueprint.export` y las que crean, cambian, enseñan o borran un secreto (`base/secret_operations.py`, la lista
  que también lee el agente), cada una con la pantalla en la que la hace una persona; `base.assistant.not_from_chat` la
  pone en las instrucciones de los dos asistentes, con el enlace de cada pantalla que la persona puede abrir, y una
  prueba falla si una operación con un dato con nombre o formato de secreto no está en la lista), `relevant` (solo las que nombran las palabras, en los `PLACES` = 15 puestos de un turno, y la búsqueda `base.assistant.find_tools` al final, por las
  palabras de la petición que sigue abierta: lo que la persona escribió desde que el modelo pidió su última escritura,
  con sus respuestas a las preguntas del asistente, y nunca menos de sus dos últimos mensajes; lo que el modelo encuentra
  al buscar va justo detrás de `ALWAYS` y se suma a lo que ofrecían las palabras, sin sacar ninguna, porque el modelo
  suele buscar antes la lista que encuentra qué cambiar que llamar al cambio que ya trajeron (decir qué venta cobró un
  bono, SERVICE-F36): tras una búsqueda, los puestos llegan como mucho al doble; tampoco saca las herramientas que ya ha
  llamado en esa petición, que puede tener que llamar otra vez (las últimas, en la mitad de los puestos como mucho y en
  el orden que tenían, para que la caché del proveedor siga valiendo; `called` de `live.assistant`); `base.setup.status` y
  `base.business.get` siempre; `ranking` lo ordena con las palabras propias del Hub: las de la plataforma, `SYNONYMS`
  («placa», «empleado»), y las que cada app declara en `assistant_synonyms` de su `LiveAppConfig`, con su forma comprobada por `base.E018`; las de `base`, en el suyo, salen de los nombres de las
  apps de la tienda en `en` y `es` (cada uno de los dos de «Ventas / TPV» o «Menús y combos»): el nombre junto a «del
  menú», «en el menú», «al menú» o «disponible en el menú», delante o detrás («quita Tareas del menú», «quita del menú
  Tareas», «put Tasks back on the menu»), es la app (`base.app`), y lo que sale del menú la apaga y lo que entra o
  está en él la enciende; nunca la frase suelta, porque «los postres del menú vegano» o «quita la tarta del menú» son
  de Menús y combos. Lo comprueba `base/tests/test_assistant_synonyms.py`; cuentan en todo turno, salvo las de una app fuera de
  la tienda, `listed = False` como Demo, que solo cuentan donde se ofrecen sus herramientas), la tarjeta (`card`: `confirm=Confirm(risk="high")` pide
  `CONFIRM_WORD`, «CONFIRMAR» por `pgettext` con contexto `assistant` del catálogo de `live`, o el número de `ids`; sin `ids`, `blocked`; cada
  dato con su nombre en el idioma de la persona, `_label`: el `title` del esquema si un catálogo lo traduce, o tal
  cual en inglés; si no, el `verbose_name` del campo del mismo nombre en los modelos de su app, primero el de la
  entidad de la operación; si no, el `title` por los catálogos. Un dato sin campo de modelo lleva
  `title=gettext_noop(…)` y su `es` en el `.po` de su app, como los de Archivos, Plantillas y Personas en
  `base/schemas/`; lo comprueba `test_no_datum_of_a_write_of_base_reaches_a_spanish_card_by_its_technical_name`;
  la app de la tarjeta y del recibo, `app_name`: la de una app por su `verbose_name`, una acción de `base` por la
  pantalla de su entidad, `BASE_SCREENS`, nunca «Base»; el recibo usa el `app_name` que manda el turno en
  `executed`; lo comprueba `test_every_action_of_base_names_its_screen`; la acción de la tarjeta y del recibo, el
  último trozo del nombre de la operación (`action`), por su verbo en `base.assistant.card.actions` de los catálogos
  `en` y `es` de `base` (`actionKey` de `lib/assistant-hub.ts`, que recibe el nombre entero de la operación, por clave
  exacta; sin clave, «Do this»): una app con una acción nueva añade ahí su verbo en los dos idiomas, y lo comprueba
  `test_every_write_the_assistant_may_call_names_its_action_in_english_and_spanish`; antes que el de su acción va el
  verbo de la operación entera, `base.assistant.card.operations.<app>.<entidad>.<acción>`, para la que el de su acción
  no dice lo que hace (`cash_register.count.add` y `cash_register.movement.add` registran un arqueo y un movimiento,
  no añaden nada, mientras `kitchen.routing.clear` sigue con el de su acción, «Quitar»): lo comprueban
  `test_a_write_whose_actions_verb_does_not_say_what_it_does_is_named_by_its_own` y
  `test_each_verb_of_its_own_names_a_write_the_assistant_may_call_in_english_and_spanish` (una clave que no nombra una
  escritura del asistente, o sin palabras en un idioma, caería en silencio al verbo de su acción); un dato secreto, el que su
  esquema marca `format: password` o `writeOnly` (`SecretStr`), a cualquier profundidad, sale tapado con `HIDDEN`,
  «••••••••», igual en todos los idiomas (`_hidden`, desde `_field`, el mismo en la tarjeta y en la vista previa): ni
  la pantalla ni lo que recibe el navegador lo llevan tal como se escribió, y la escritura lo recibe entero al
  aceptarla; uno vacío sale vacío; lo comprueban `test_no_operation_lets_a_secret_reach_its_card_in_clear`, que
  recorre el registro entero, y
  `test_a_secret_reaches_the_browser_hidden_on_its_card_and_its_write_as_typed`); una clave de intento
  (idempotencia: la que el llamador crea una vez y repite en cada reintento), la que su esquema marca
  `json_schema_extra={"attempt_key": True}` (`ATTEMPT_KEY`, siempre sobre un texto; en un tipo anotado, como
  `AttemptKey` de `base.attempt_key`, vale en cada uso), no sale ni en la tarjeta ni en la vista previa, a cualquier profundidad y
  aunque vaya vacía (`_said` la deja fuera como `_LEFT_OUT`), y la escritura la recibe entera; lo comprueban
  `test_an_attempt_key_its_schema_marks_never_reaches_the_card_at_any_depth`,
  `test_the_yes_runs_the_write_with_its_attempt_keys_as_sent` y el trinquete
  `test_every_attempt_key_of_a_write_is_marked_but_the_known_ones` (`UNMARKED_ATTEMPT_KEYS`, que solo baja: detecta
  por el nombre, `idempotency_key`, `job_key`, `submit_key`, `client_<x>_id` o con «idempoten»/«attempt_key», un
  texto sin la marca; hoy queda Bandeja de WhatsApp), con `test_an_attempt_key_is_marked_only_on_a_text`
  (`base/tests/test_assistant_card_values_attempt_keys.py`); un importe, el que su esquema marca `json_schema_extra={"money": True}`
  (`MONEY`, siempre sobre un entero en la unidad menor de su moneda; en un tipo anotado, como `Cents` de Servicios,
  vale en cada uso), sale arriba como `kind="money"` (lo pinta la pantalla en la moneda del negocio o, en la vista
  previa, en la que dé su lectura) y, dentro de un objeto o de una lista, igual: el servidor lo manda como dinero
  (`_Words.amount`: `{"kind": "money", "value": …, "money"?: …}`) y la pantalla lo escribe como el de arriba
  (`card.ts` del chat compartido, `isAmount` y `formatMoney` con `narrowSymbol`: un mismo símbolo en toda la tarjeta, «1,50 $» y
  no «1,50 US$» al lado; `money_text` queda para correos, PDF y avisos, donde «US$» desambigua); las palabras de su descripción no cuentan
  («in minor units», «in whole cents»), ni su nombre (hub#917: un `…_cents` sin la marca
  no es un importe, arriba, dentro de un objeto o en una lista; lo fijan
  `test_a_name_in_cents_alone_makes_no_amount_its_mark_does` y, en Automatizaciones,
  `test_each_datum_of_the_change_comes_as_the_chat_card_says_it`), `signed` exige la marca (`base.E005`, también a un
  `…_cents` sin ella: `test_a_preview_marks_signed_only_an_amount`) y las instrucciones del turno
  dicen al modelo que un dato marcado `"money": true` va en la unidad menor y que un importe de un resultado llega ya
  en su moneda y lo dice tal cual; lo comprueban
  `test_an_amount_its_schema_marks_is_money_whatever_its_words_at_any_depth`,
  `test_the_model_is_told_an_amount_by_its_mark_whatever_its_description_says`,
  `test_no_amount_the_card_painted_as_money_stops_being_one` y el trinquete
  `test_every_amount_the_assistant_shows_or_fills_is_marked_but_the_known_ones` (`UNMARKED_AMOUNTS`, que solo baja:
  detecta un entero llamado `amount`, `price` (o acabado en `_amount`, `_price` o `_cents`) o `price_delta`, o cuya
  descripción habla de «cents», «minor unit» o «céntimos», sin la marca y salvo los decimales de una moneda, en la
  entrada de cada herramienta y en los datos de su vista previa; hoy vacío), el de lo que responde cada herramienta
  (`test_every_amount_a_tool_answers_is_marked`, con la misma detección; hoy vacío), con
  `test_an_amount_is_marked_only_on_a_whole_number`; la moneda de esos importes, la que nombra el dato de su
  escritura que su esquema marca `json_schema_extra={"currency": True}` (`CURRENCY`, siempre sobre un texto; vale
  para los importes de su mismo objeto y de lo que cuelga de él; hoy no lo lleva ninguna escritura del Hub) o, sobre
  el dato que nombra un registro con moneda propia, la lectura de su app que la da
  (`base.schemas.assistant.in_currency_of("<query>", by="<su entrada>", code="<el dato de su respuesta>")`, que es
  `{"currency": {"read", "by", "code"}}`; hoy `price_list_id` y `price_list` de `pricing.price_item.add`, con
  `pricing.price_list.get`, e `id` de `pricing.price_item.update`, con `pricing.price_item.get`), corrida como la persona (`_run`, como el nombre de un registro) solo si el objeto lleva
  algún importe (`_sends_amount`) y del primer dato marcado que venga relleno; tomada como la toman las escrituras
  (sin espacios, en mayúsculas, un código ISO 4217 que `pycountry` conoce) y con los decimales de esa moneda
  (`currency_decimals`: ninguno en yenes): arriba y dentro de un objeto va en el `money` del importe; vacía o sin ese
  dato, la del negocio; una que no lo es, o un registro cuya moneda no se puede leer (no existe, la persona no puede
  leerlo, su respuesta no es una moneda o no hay persona, como en una automatización), no se inventa: sus importes
  salen tal cual (arriba, `kind="text"`) y lo decide la escritura; `base.E011` comprueba al arrancar que cada marca
  `currency` es `True` o una query de su app, de `base` o de una que requiere, que toma ese dato y da ese código; las
  instrucciones dicen al modelo que la unidad menor es la de esa moneda, también la del registro; lo comprueban
  `test_an_amount_of_a_write_on_a_record_is_in_that_records_currency` (por id, por nombre y en yenes),
  `test_an_amount_only_inside_an_object_is_also_in_the_records_currency`,
  `test_an_amount_on_a_record_whose_currency_cannot_be_read_is_shown_as_sent`,
  `test_without_the_person_a_records_currency_is_never_read`,
  `test_a_record_is_read_only_for_its_amounts_and_one_not_named_leaves_the_businesss`,
  `test_a_currency_mark_is_checked_at_start`, `test_the_model_is_told_an_amount_on_a_record_is_in_that_records_currency`,
  el de Tarifas en su `tests/test_integration_assistant.py` (una tarifa en dólares y en
  yenes, de verdad), el trinquete
  `test_every_amount_on_a_record_in_a_currency_of_its_own_says_how_to_read_it_but_the_known_ones`
  (`UNPRICED_RECORD_AMOUNTS`, que solo baja: un importe de una escritura cuya descripción dice «<x>'s currency», salvo
  la del negocio, sin marca `currency` en su objeto ni encima; hoy ninguno),
  `test_an_amount_of_a_write_that_names_its_currency_is_in_that_currency` (dólares, yenes y « usd »),
  `test_an_amount_in_a_currency_that_is_none_is_shown_as_sent_never_in_another`,
  `test_inside_an_object_the_currency_it_names_is_the_one_of_its_amounts`, el trinquete
  `test_every_currency_a_write_names_beside_its_amount_is_marked_but_the_known_ones` (`UNMARKED_CURRENCIES`, que
  solo baja: un texto llamado `currency` o `<x>_currency`, o cuya descripción dice ISO 4217, junto a un importe
  marcado de una escritura, sin la marca; hoy vacío) y `test_a_currency_is_marked_only_on_a_text`; la vista previa de una
  escritura peligrosa (BASE-F98: su `confirm` lleva `preview={"operation": "<una query de su app>",
  "fields": [<datos de su respuesta>]}`; el turno la corre como la persona, `_run` con su `ctx`, con los datos de la
  escritura que su entrada toma, antes de la tarjeta; quita los vacíos y los `None`, lo que la lectura oculta; si no
  se puede leer, su error es el de la escritura y no sale tarjeta; `base.E005` comprueba al arrancar que es una
  query de la misma app, que da esos campos, que la escritura lleva toda su entrada y que es `risk="high"`; la
  tarjeta la pinta bajo «Lo que va a pasar», `AssistantConfirm.vue`; hoy la declaran `base.device.remove` con
  `base.device.removal` y `base.device.prune` con `base.device.unused`), la
  comparación del servidor (`confirmed`, como `ConfirmDialog`: sin mayúsculas ni espacios de los extremos),
  `run_tool` (la operación como la persona; `PermissionDenied`, `AppInactive` y `Unauthorized` → `refused`) y las
  puertas firmadas del SaaS (`/internal/assistant/chat/stream`, `usage`, `report`, `docs/search`,
  con el HMAC de `base.signing`). No hay dictado ni lectura en voz alta propios: para hablar, el micrófono del
  teclado del dispositivo escribe en el cuadro, y el cuadro no lleva nada que lo estorbe (`autocomplete`,
  `inputmode` ni `spellcheck`).
- **La tarjeta es la confirmación** (hub#1140, hub#1175, hub#3394): ninguna descripción de una herramienta, ni
  ningún texto que el chat añade a las instrucciones de un turno, manda preguntar, confirmar, ofrecer o esperar un sí en
  el chat antes de llamarla («Ask first.», «confirm it first», «tell the person…, then…», «offer to turn it on with
  `…`» y, en la lectura previa de una escritura, «Read it before … and tell the person …»): con esa frase el modelo
  pregunta en el chat y la tarjeta no sale (Reservas, hub#1105; Mesas; Caja, hub#1138; Facturación, hub#1102; una app
  desactivada y las automatizaciones que traen las apps, hub#3394). Lo que se cuenta antes de una escritura va en la
  misma respuesta que su llamada. Lo guarda `tests/test_guardrails_assistant.py` sobre todas las herramientas del Hub,
  sin excepciones (hub#1175 arregló las nueve que quedaban en Control horario, Automatizaciones, Personal y
  Facturación), y `tests/test_guardrails_assistant_turns.py` sobre las instrucciones enteras de los turnos que añaden
  cada texto: una app desactivada (a quien la puede activar, con otra app que comparte su nombre y a quien no
  puede), una acción que su rol no le deja, las herramientas de la pantalla abierta, la lista de puesta en marcha y
  la última ronda. Lo citado («…», `código`, nombres con punto), lo negado, preguntar cuál de varios y ofrecer sin
  nombrar herramienta (lo que la persona quizá quiera después) no cuentan.
- **El asistente que trabaja desde el navegador** (BASE-F144) convive con el del servidor sin compartir nada suyo
  (ni catálogo, ni relevancia, ni tarjetas, ni instrucciones), para comparar los dos. Está en los negocios de
  `ASSISTANT_BROWSER_HUBS` (`base/ai/browser_mode.py`; `hub-home.assistant_browser`). El servidor solo reenvía
  cada ronda a erplora.com (`base.assistant.browser_turn`), porque el navegador no puede llamarlo. Lo demás es
  `base/frontend/lib/assistant-browser.ts` y sus vecinos: el índice de operaciones de las apps activas, cada app
  activa por su id, su nombre y para qué sirve, y las apagadas por su nombre (`assistant-apps.ts`, con el `name` y el
  `summary` de `base.app.list`, leídos una vez por idioma), las instrucciones y seis herramientas: `hub_describe`,
  `hub_read` y `hub_write`, que llaman a la API con la sesión de la persona, `hub_find`, que busca la operación que
  hace lo que le piden, y `screen_read` y `screen_fill` (`base/frontend/lib/screen/`), que leen y rellenan la pantalla
  sin guardar. Los
  permisos los decide la API; toda escritura por la API pide antes el sí. La tarjeta (`assistant-card.ts`) lleva la frase
  del modelo (`summary`) y, debajo, los datos que se mandan de verdad, con las palabras de su operación
  (`base.operation.words`, `base/operation_words.py`: etiqueta, importe, opciones, secreto y la lectura que nombra un
  registro, sacadas de su esquema y de los modelos de su app, y el riesgo que declara (`confirm`), sin nada escrito por app;
  y, en `answer`, qué números de su respuesta son un importe o un día de la semana, con los que `assistant-answer.ts` le
  da al modelo lo que lee: el importe en su moneda y cada fecha con su día, que no calcula él) y con los nombres que leen esas
  lecturas, como la persona (`assistant-card-words.ts`): las pide todas a `base.operation.name`, que corre en el
  servidor la lectura que marca el dato de esa escritura (tenga ruta o no) con el permiso con el que la tarjeta del
  servidor la lee (`base/cards/card_reads.py`) y devuelve solo el nombre; un dato marcado `unless` no sale si viene
  el que nombra lo mismo por su identificador.
  Antes de la tarjeta, la página pregunta a `base.operation.check` (`assistant-check.ts`,
  `base/services/operation_check.py`) con los mismos datos que mandaría: valida la entrada de la escritura y corre las
  lecturas que declara en `confirm=Confirm(check=…)`, como la persona. Un rechazo no saca tarjeta y lo oye el modelo; el de
  permiso deja además su recibo, salvo que la escritura declare en `confirm=Confirm(approved_as=…)` la que hace lo mismo con la
  aprobación de un responsable, que es la que el modelo propone entonces. Quien necesita esa aprobación para la propia
  escritura recibe su tarjeta. No se pregunta por una escritura repetida tras perderse su respuesta (la misma clave de
  intento): la contesta el servidor con lo que ya hizo. Si la pregunta no llega, sale la tarjeta y decide la escritura.
  Lo que se resuelve antes del sí tiene su sitio en la operación, `@operation(confirm=Confirm(…))` (`live.confirm`):
  `risk`, `check`, `preview`, `approved_as`, `summary`, `items`, `in_person` y `yes_permission`. Todo el Hub lo lee de
  `Operation.confirmation` (`base/tests/test_operation_confirm.py`). `ai=` solo la llevan las dos herramientas propias del
  chat del servidor, `base.assistant.find_tools` y `base.docs.search`; lo mismo dicho en `confirm=` y en `ai=` no arranca.
  Un fichero adjunto va en los datos como
  `{"$attachment": "<nombre>"}` (`assistant-attachments.ts`): el navegador pone ahí su contenido, de los ficheros que la
  librería da en `PageCall.files`, y solo va a la API. Una respuesta que trae un fichero entero (`filename`,
  `content_type` y su contenido en `content_base64`, `content` o `csv`, la forma de toda exportación y de todo PDF del
  Hub) no la oye el modelo con el fichero: `assistant-read-file.ts` lo saca, el modelo oye el resto y que está bajo la
  respuesta, y la librería lo deja allí para descargar (`pageReply` con `handed`), con la marca de Excel si es un CSV
  escrito, como el asistente del servidor (`base/assistant/handed_files.py`). `ASSISTANT_BROWSER_HUBS=*` lo pone en
  todos los negocios. Con
  `ASSISTANT_SERVER_CHAT_ENABLED=false` (`base/assistant/server_chat.py`; `hub-home.assistant_server`) el chat no corre
  en el servidor: `base.assistant.turn` responde 403 `base.assistant_server_off` y la librería recibe
  `browser.only`, que deja un solo botón con los destellos y manda toda conversación, también la de `usePageAssistant`,
  por el reenvío; las herramientas que una app ofrece solas (`assistant_page_tools_alone`) van solas también aquí. Lo
  que no es el chat (`base/ai/once.py`) no cambia. Va junto con `*`: un negocio fuera de la lista se quedaría sin
  asistente que conteste. Lo que hay y lo que puede llamar lo aprende solo del catálogo de operaciones: el índice, del
  que salen también qué operaciones existen y cuáles escriben, y lo que responde `hub_describe`, por
  `base.operation.index` y `base.operation.describe` (`base/operations_told.py`, que quita de los esquemas lo que no es
  JSON Schema, dice con palabras la unidad de cada importe y deja fuera `NOT_FROM_CHAT`). Lo que no está en el índice no
  se llama. `operations.json` es solo la tabla de rutas del cliente de la API, la de todas las pantallas. El catálogo
  no es un fichero: cada proceso lo calcula en memoria desde el código (`base/operations_catalog.py`: los esquemas y los
  docstrings de las operaciones, las tareas de los WORKBOOK y las rutas del OpenAPI que guarda `base/api_docs.py`), una
  vez y al arrancar (`base/operations_warmup.py`: el web y el worker, en un hilo aparte), así que cada despliegue cuenta
  lo suyo. Si el cálculo falla, el registro dice por qué, quien lo pide recibe 503 `base.operations_catalog_missing` y no
  se repite hasta un minuto después (`base/worked_out.py`). Lo que
  responde `base.operation.describe` solo cambia con la versión: va con su `ETag` y el navegador lo guarda y solo
  pregunta si cambió (`base/release_cache.py`, un 304 sin cuerpo). Junto a los contratos que pide, `hub_describe`
  recibe en `choose_from` las demás operaciones de la app, cada una con la primera frase de su descripción (su
  docstring, hasta 160 caracteres), para que el modelo vea la que hace de una vez lo que le costaría varias escrituras:
  sin eso, al cambiar el menú del día con una foto iba elección por elección y no usaba `combo.combo.renew` (hub#5370).
  Por entorno, `deploy/app-env.json`: en `pre` y en producción,
  este asistente en todos los negocios y el chat por servidor apagado.
- **El asistente del navegador busca qué operación hace lo que le piden** (`hub_find`, `assistant-find.ts`): cuando no
  lo sabe, la busca por palabras con `base.operation.find`
  (`base/operations_search.py`). Busca en lo que dice cada operación (en inglés) y cada tarea hecha de los WORKBOOK (en
  los dos idiomas), que lleva a las operaciones que cita su tabla de servicios; por eso el modelo escribe las palabras,
  con sus sinónimos, en inglés y en español, hable como hable la persona. Responde los contratos de las 5 que mejor
  encajan, hasta 15 más por su nombre y las 5 tareas, solo de las apps encendidas y de lo que deja el rol (también lo que
  puede aprobar un responsable). El índice de palabras (pesos BM25, `base/operations_search_index.py`) lo calcula el
  proceso web en memoria al arrancar, desde el catálogo y los WORKBOOK del mismo código: cada despliegue busca en lo
  suyo, sin proveedor, sin red y sin gastar mensajes. `base/tests/test_operations_search.py` guarda 20 peticiones reales
  con lo que tienen que encontrar.
- Operaciones del asistente, todas con `base.view_home` y `not_for_models="system"`: `base.assistant.turn`
  (command: corre las lecturas pendientes, para en la tarjeta de una escritura hasta su `decision`; una respuesta del
  modelo puede pedir varias herramientas y es una sola ronda (`rounds` de live): sus lecturas corren seguidas en la
  misma vuelta y cada escritura espera su tarjeta, de una en una, con un sí o un no que vale solo para la llamada que
  nombra (`base/tests/test_services_assistant.py`, `…_in_one_answer_…`); la ronda que llega
  a `MAX_ROUNDS` = 20 (de live) va a la pasarela sin herramientas y con `LAST_ROUND` en las
  instrucciones, para que el modelo conteste con lo hecho y lo que falta; lo que pide después no corre ni saca tarjeta
  ni recibo, y vuelve con `base.assistant_out_of_steps` (`OUT_OF_STEPS`) para que conteste, y si aun así pide otra
  cosa, corta con `assistant.too_many_steps`; la pantalla abierta puede ofrecer herramientas suyas en `page_tools`
  (hasta 16: `name`, en minúsculas y con palabras unidas por un solo `_`, así que nunca coincide con una del Hub;
  `description` en inglés y `parameters`, el JSON Schema de sus argumentos), y el modelo las recibe detrás de las
  lecturas del Hub y de las escrituras que buscó con `base.assistant.find_tools`, nunca en la última ronda, con una
  frase en las instrucciones que las nombra, dice que no guardan nada y que lo que se pide con la pantalla abierta va a
  ella aunque se llame como algo del catálogo (un servicio, un producto, una venta): una escritura que traen por sí
  solas las palabras de la persona no se ofrece a su lado ni se nombra entre lo que su rol no le deja hacer, y solo si
  se le pide de forma expresa hacerlo en otro sitio la busca y la siguiente ronda se la ofrece (`share` y `beside` de
  `base/assistant/page_tools.py`); sus llamadas las hace la pantalla y llegan ya contestadas en `messages`, sin
  tarjeta, recibo ni permiso del Hub (lo que se guarde después lo comprueba su operación), gastan ronda como las demás
  y una que llegue en `pending` se rechaza como cualquiera que no se ofreció; sin `page_tools`, a erplora.com no
  va nada de ellas; lo que cambia en la pantalla sin que el modelo lo sepa (en la hoja de Facturación, lo que sigue
  propuesto y lo que la persona aceptó o deshizo) llega en `page_now`, leído al enviar ella su mensaje, y el modelo lo
  oye al final de ese mensaje como datos, nunca como instrucciones: igual en todas las rondas del turno, sin guardarse
  en la conversación ni enseñarse (`with_now` de `base/assistant/page_tools.py`; `base/tests/test_page_tools.py`); la llamada que espera su tarjeta vuelve con `shown`, la
  huella de lo que enseñó (`assistant.fingerprint`: sus datos y «Lo que va a pasar» como los ve la persona, más el id
  de cada registro que leyó, por sus datos marcados con `names(…)` —por id o por nombre— y por su `check`), y el
  panel la devuelve tal cual con el «sí»; con él la tarjeta se vuelve a dibujar y, si la huella no coincide (o no
  viene), no corre nada y sale la tarjeta nueva (hub#1208; lo comprueba `base/tests/test_assistant_yes_for_its_card.py`).
  Una escritura que toma su registro por el nombre sin marcarlo ni comprobarlo no queda fijada: su tarjeta tiene que
  leerlo (patrón de Demo, hub#1206). `base/tests/test_assistant_card_said_records.py` busca, por herramienta y por
  dato, los textos de una escritura que toman un registro por palabras y cuya tarjeta aún dice las palabras: sin la
  marca `names(…, by=<ese texto>)` o, en los datos propios de la escritura, sin un `check` con esa misma lectura.
  Toma un registro por palabras el texto junto a su `<dato>_id`, el del id del que dice ser el nombre (`name_of`), el
  que se llama como la entidad de la escritura o como la del registro que nombra su `id` junto a ese `id`, el que se
  llama (entero o al final de su nombre) como un dato por el que otra escritura ya toma un registro, aunque admita el
  id o el nombre en un solo texto, y el que dice que es el registro cuando no se sabe su id. Lo que la regla tomaría
  por registro y no lo es (un código, un texto libre, el número de algo nuevo) va en `NOT_COUNTED` con su porqué; un
  texto que nombra un registro con una palabra que ninguna escritura usó aún y no dice que hace de id no se ve por su
  forma: lo ve la revisión. Lo que queda está en `base/tests/assistant_said_as_said_known.json`: la prueba falla con
  uno nuevo y con uno arreglado que siga en la lista, y `tests/test_guardrails_assistant_said_as_said.py` impide que la
  lista crezca respecto a main (hub#3355; lo que queda, hub#3364); el «sí» a una escritura que la persona no puede hacer y un
  responsable puede aprobar responde `requires_elevation` para esa misma petición y, repetida con el pase, la corre
  con ese permiso más y gasta el pase en su transacción (`_assistant_approved` + `base.approval_spend`; si su rol propio
  dice «No», la herramienta no está en su catálogo y no corre ni con pase), y arma las
  instrucciones con las pantallas que puede enlazar (las de la plataforma, cada pestaña que la persona puede abrir con
  el nombre que le da `base/platform_screens.py`, y las del menú de cada app encendida;
  `base/tests/test_assistant_screen_links.py`), lo que sabe del negocio (`base/assistant/business_facts.py`: país,
  zona y hora de allí con los siete días siguientes por su nombre (`clock`, que llevan también las instrucciones del
  paso «Pedírselo al agente» de Automatizaciones, FLOW-F38), el idioma del negocio y el de «Mi perfil» de la
  persona (`base.profile.get`), sector, apps
  encendidas (`APPS_ON`: una línea por app con su nombre, su identificador y su `summary`), con `base.administer_hub` el plan de la foto con las apps que cuenta, `activation.chosen_on` contra
  `plan.max_apps`, y los ajustes de cada app encendida que los declara en `assistant_settings` de su `LiveAppConfig`
  (Ventas, Caja y Reservas), tal como los contesta esa lectura por `base.assistant.tools.run` y solo si la persona
  puede correrla; una línea corta por dato) y, con `setup`, la lista de `base.setup.status` releída; lo que
  el modelo lee de una herramienta sale de `base.assistant.tools.run`, que llama a `run_tool` de `live` con
  `ResultWords(zone=business_zone(), money, reference)`, así que sus horas van en la zona del negocio y no en UTC, y cada importe marcado
  como dinero va como lo escriben las pantallas en el idioma de la persona («3,60 €» en español, «€3.60» en inglés:
  lo escribe `base.business.money_text`), en la moneda del objeto que la nombra (`currency`) o en la del negocio,
  nunca en la unidad menor: lo comprueban
  `base/tests/test_business_facts.py`, también con dos negocios en zonas distintas, y
  `base/tests/test_assistant_result_amounts.py`; cada valor de una lista cerrada que nombran las pantallas va
  escrito con ese nombre en el idioma de la persona, en lugar de su código (`base.assistant.screen_words`, con
  la etiqueta de las opciones del modelo que usa la tarjeta, `choice_label` de `live.assistant`; un sí o no conserva su
  valor, con su nombre bajo `screen_names`; los valores de un diccionario de claves abiertas, como las acciones de una
  clave API en cada app, se nombran como su diccionario, por el mismo recorrido, `each_datum` de `live.assistant`), y el nombre que el modelo devuelve donde una herramienta toma ese valor se
  toma como su código, en el chat antes de comprobar los datos y dibujar la tarjeta y en el paso del asistente de una
  automatización (`base/tests/test_screen_words.py`), también dentro de un texto JSON que una herramienta toma con los
  datos de otra operación (marca `json_of`, como la automatización que prueba «Probar»): lo comprueban
  `base/tests/test_assistant_screen_names.py` (toda lista cerrada que devuelve una herramienta, también bajo claves
  abiertas y en cada rama de una unión, con `schema_data` de `live.assistant`, la que declara su esquema y la que solo tiene opciones en el modelo, como los días de la semana; las que aún no nombra ninguna app o
  que el esquema no declara van por herramienta en `assistant_closed_lists_known.json`, que solo encoge; un dato que ya
  es un nombre y se llama como una lista de los modelos lleva su propia marca `choices_of`, como el rol de «Mi perfil»,
  `role_name`, que el de un miembro no convierte en lista de códigos),
  `apps/customer/tests/test_assistant_screen_names.py` y `apps/staff/tests/test_assistant_schedule_days.py`; los
  catorce alérgenos los nombra la plataforma (`base.allergens.NAMED`); el paso del asistente de Automatizaciones lo
  lee igual); y cada registro que una respuesta nombra por su clave (la categoría fiscal de un producto, de una línea
  o de un cálculo) va escrito con el nombre que lee para la persona la misma lectura que la tarjeta, en lugar de la clave
  (`reference`: `base.cards.record_name` con la marca `refers` del dato, en Impuestos `ITS_TAX_CATEGORY`, el
  nombre solo, porque la línea o el cálculo dicen su propio tipo; ese nombre devuelto lo resuelve a su clave la lectura
  de la marca, `tax.category.get`), mientras que un registro que se nombra por su id conserva el id, con su nombre bajo
  `screen_names`: lo comprueba `base/tests/test_assistant_record_names.py`
  (todo dato de una respuesta que guarda la clave de un registro que alguna herramienta toma por su `key` lleva la
  marca o su `<dato>_name` al lado, como `tax_category_name`), `base.assistant.usage` (query), `base.assistant.report`
  (command). Rutas en `base/api/assistant.py` (`/api/assistant/turn`, `usage`, `report`): el turno responde en streaming (`text/event-stream`, `turn_response`) a
  **una** petición `fetch` + `ReadableStream` que se cierra al acabar (tramas `text`, `executed`, `confirm`, `usage`,
  `error` y `done`), no una segunda SSE permanente (PLAN §14). El navegador nunca habla con la pasarela ni con un
  proveedor.
- **El manual de cada app en el turno** (BASE-F93, `base/assistant/app_manual.py`): la app que la persona pide, la de la
  mayoría de las mejores herramientas del turno (`asked_for`; «una reserva» es de Reservas y no de Reservas online), llega
  al modelo como una lectura de `base.help.get` ya hecha, con para qué sirve y el id y el título de sus tareas, sin sus
  pasos (`opening`); la de una herramienta que el modelo busca o llama, dentro de su resultado, bajo `app_manual`
  (`with_results`: un mensaje más tras los resultados haría que erplora.com contara la ronda como otro mensaje del mes).
  Va en `append`, así que el navegador la guarda y no se repite mientras el modelo la lee: erplora.com vacía los
  resultados de las peticiones anteriores a las dos últimas, y entonces vuelve a ir (`read_in`). Con un manual a la
  vista se ofrece también `base.help.get` y las instrucciones dicen cuándo leer una tarea (`READ_THE_TASK`). Ocupa como
  mucho `MAX_CHARS`; una app sin ayuda, la plataforma y la hoja abierta de otra pantalla no traen ninguno.
- **La ayuda de un módulo** (BASE-F115): `base.help.get` (query, `base.view_home`, en
  `base/queries/app_help.py`; su ruta, `GET /api/help`, en `base/api_help.py`, que monta `config/api.py`) lee la parte
  del cliente del WORKBOOK del módulo con `base/workbook_help.py`. Con `flow`, el id
  de una tarea, devuelve esa sola, sin las pantallas y con las operaciones que la hacen (`tools`): las que citan la
  columna «Flujos» de las tablas de servicios y la clave «Operaciones» del flujo (`base/workbook_tasks.py`), de las que
  tienen pantalla y puede usar la persona (`base/usable_operations.py`, lo mismo que encuentra `base.operation.find`);
  una que la ayuda no publica o que su rol no hace es `base.help_task_missing`. Con `offset` deja fuera los
  primeros flujos, para que el asistente siga leyendo donde se cortó una respuesta que no le cabía de una vez, y las
  pantallas, que llegaron en la primera página: repetidas en cada una, las de base no dejaban sitio a un flujo largo y la
  lectura no seguía; la ventana de ayuda no lo manda. Un módulo tiene la ayuda
  lista cuando declara `help = Help(…)` (`live.meta.Help`, con un vídeo de YouTube opcional por idioma, que valida
  `live.E023` y que `register_apps` registra también en el catálogo de erplora.com, para su ficha pública, con los vídeos
  cortos de cada tarea, para su documentación pública), y el JSON `hub-home` de `base/spa.py` nombra esas apps en `help_apps`. Todo módulo que un
  negocio puede encender la declara (lo exige `tests/test_help_declared.py`; la app de demostración, fuera de la tienda,
  no la necesita). Con ellas, `HelpButton.vue`
  pinta el «?» como la última pieza de base en la barra (`TopbarChrome.vue`, que el shell pliega en «⋮» en una pantalla
  estrecha) y `HelpEntry.vue`, junto al panel, abre `HelpWindow.vue` (con `HelpContent.vue` y `HelpFlowList.vue`, en
  `base/frontend/components/`); los dos leen de `base/frontend/lib/help.ts` qué ayuda tiene la pantalla y si está abierta; `base/frontend/lib/help.ts` guarda lo leído por módulo e idioma hasta que se recarga la
  página, y `tests/e2e/base-help.spec.ts` la recorre en tres tamaños (`tests/e2e/base-help-video.spec.ts`, con el
  vídeo de Inventario en el reproductor de YouTube de verdad). El idioma es `ctx.language`:
  el original, `SOURCE_LANGUAGE` (`es`), se lee de `WORKBOOK.md`, y cualquier otro de `WORKBOOK.<idioma>.md` solo si
  lleva, bajo cada encabezado, la marca con la huella del mismo apartado de la parte española
  (`base/workbook_sections.py`; `manage.py translate_workbooks --check` dice cuáles faltan); si no, el de su idioma base
  (`en` para `en-gb`), y si tampoco, el español; `language` dice cuál salió. El vídeo, igual. Lo leído se guarda en
  memoria por módulo e idioma (`_READ`): los WORKBOOK solo cambian con una imagen nueva; con `DEBUG` se relee en cada
  llamada. De la primera
  sección («Para qué sirve») se publica solo lo que va antes de su primer `###` (toda la sección, si no tiene ninguno):
  dos o tres frases; desde el primer `###` (quién lo usa, lo que no hace) se queda en el fichero y nunca se publica.
  Cada `###` bajo el encabezado de las pantallas es
  la pestaña del menú que tiene esa etiqueta en el idioma del fichero, más la de ajustes (`/<módulo>/settings`) si el
  menú no la trae. De cada pestaña se publica solo su resumen: lo que va entre su `###` y su primer `####` (o el final
  de la sección, si no tiene ninguno). Desde el primer `####` es detalle para quien mantiene el módulo: se queda en el
  fichero y nunca se publica; cada `####` es una ventana de esa pestaña y su título sirve de lugar para la `Pantalla:`
  de un flujo. De los flujos se publican los que están hechos (lo que
  sigue en `Estado:` a una raya, dos puntos o un paréntesis es una nota) y cuya `Pantalla:` (partida por «,» y «;»)
  nombra una pestaña o una de sus ventanas, sin lo que va entre paréntesis en un lado ni en el otro; y de ellos solo el
  título sin el id, los pasos y «Si falla:», que empiezan con mayúscula. El encabezado, las claves de un flujo y «hecho» son el
  vocabulario `pgettext("workbook", …)` del `.po` de `base`, así que el código no nombra más idioma que el original.
  Un párrafo o un elemento de lista que el fichero parte en varias líneas sale en una sola, salvo tras un salto forzado
  (dos espacios o una barra al final de la línea), porque la pantalla respeta cada salto de línea y su `parseMarkdown`
  cierra un elemento en su primera línea. La CSP deja `frame-src 'self' https://www.youtube-nocookie.com` (`live.csp.with_frames`;
  `'self'` es la vista previa del editor de la web). `tests/test_help_workbooks.py` vigila cada módulo con la ayuda
  lista en cada idioma: cada entrada del menú con su `###`, una sola vez, y cada `###` una pestaña; «Para qué sirve»,
  que no está vacío y no pasa de 500 caracteres; cada pestaña, con
  un resumen que no está vacío y no pasa de 900 caracteres (dos o tres frases y, si la pantalla la tiene, una lista
  corta como la leyenda de colores); lo publicado (y solo eso: el detalle bajo un `###` de la primera sección o un
  `####` de una pestaña no se vigila), sin
  código, sin referencias a issues, sin tamaños en px, sin ids de flujo ni nombres de operación o de evento; cada flujo
  publicado, con sus pasos; ningún flujo que se lea como hecho en una pestaña, fuera; y cada traducción, con las mismas
  pestañas y flujos que el original.
- **La ayuda de las pantallas propias del Hub** (BASE-F115): `base.help.get` con `app=base` la sirve igual que la de un
  módulo, por la misma ruta y con el mismo permiso. `base` declara `help = Help()`, y `base/platform_screens.py` dice
  cada pantalla (una por pestaña, si la página las tiene) con la etiqueta de su `###` en los dos idiomas (msgids
  `pgettext("workbook", …)`), su ruta en el router de la SPA (sin leer sus parámetros y con el `#` de su pestaña) y el
  permiso que pide su página. Quien no tiene ese permiso no recibe su ayuda: el filtro se aplica en cada llamada, fuera
  de lo guardado en `_READ`. Un `###` que no es una de esas pantallas (la campana, el menú lateral, el asistente) se
  queda en el fichero. Los flujos se publican como los de un módulo, en las pantallas que la persona ve y solo si su rol
  los hace: de los roles que nombra `Actor:` (gestoría, empleado, responsable, administrador y propietario, `ROLES` de
  `base/platform_screens.py`, msgids `pgettext("workbook", …)`), `permission_of` toma el que menos puede y pide lo que
  tiene ese rol y no tienen los de abajo (`base.view_home`, `base.view_team_contact`, `base.administer_hub` o
  `base.own_business`); lo que no es un rol (soporte, el sistema, cualquiera del negocio) no cuenta, y un flujo sin
  ninguno le sale a quien ve su pantalla. Un rol propio recibe los flujos de lo que puede, por el mismo permiso. La
  ayuda de un módulo no mira el `Actor:`: la recibe entera quien lo abre. Las rutas de `base` no llevan `meta.app`: las que tienen ayuda llevan `help: true`
  en su `meta` (`base/frontend/routes.ts`), así que ni una pantalla sin ayuda ni la de «Sin acceso» enseñan el «?», y la
  ventana sabe en cuál está por la ruta del router y el `#` (`resolvePlatformScreen`, en `base/frontend/lib/help.ts`).
  `tests/test_help_workbooks.py` exige de cada pantalla su `###`, una sola vez, y las mismas reglas de texto y de tareas
  que a un módulo; `base/tests/test_queries_app_help.py`, las tareas de cada rol; `base/tests/test_platform_screens.py`,
  que cada tarea pida lo mismo en todos los idiomas, que cada dirección exista en la SPA, que las rutas con `help: true` sean
  justo las de esas pantallas y que su permiso sea el de la operación que lee; `tests/e2e/base-help-platform.spec.ts` la
  recorre en tres tamaños y en los dos idiomas.
- **La documentación de ERPlora** (saas ASSISTANT-F28): `base.docs.search` (query, `base.view_home`, `database=False`, `ai=AI(…)`; herramienta
  `base__docs__search`, en `ALWAYS` porque una pregunta de «cómo se hace» no comparte palabras con ella) pregunta al
  único índice de erplora.com (`assistant.DocChunk`: la ayuda pública, la documentación de cada app, los WORKBOOK del
  panel y los planes) por `POST /internal/assistant/docs/search` (`assistant.docs_search`: `hub`, `query`, `language`
  —`es` para cualquier español, si no `en`— y `limit`, ≤ 12, 8 por defecto). El Hub no guarda índice ni llama a
  `/internal/assistant/embeddings`. Dentro de un turno la espera no puede quedar en su transacción (PLAN §14.2): la
  ruta pregunta antes (`assistant.prepare` → `prepare_docs`, solo con sesión y `base.view_home` y solo lo que el
  esquema acepta) y el turno lee esa respuesta (`prepared_docs`, `searched_docs`); fuera de un turno pregunta en el
  momento. Lo que la pasarela no contesta (409 sin proveedor, 503, 429, una respuesta que no es el contrato, sin red)
  es 503 `base.assistant_unavailable`, «Ahora no se puede buscar en la documentación de ERPlora.», que el modelo
  cuenta: nunca fragmentos inventados. Cada extracto vuelve con su `cite`, la línea con la que la respuesta lo cita,
  escrita por el Hub en el idioma de la persona: «Fuente: <heading>» (`pgettext("assistant answer", "Source")`), o su
  `path` si no trae títulos (hub#1079: la respuesta daba los pasos sin nombrar ningún extracto), y sin decir de cuál de
  las fuentes de erplora.com sale (`source`: `help`, `app_doc`, `workbook` o `plans`, códigos que no nombra ninguna
  pantalla), como el asistente del panel con la misma búsqueda (hub#2675). Las instrucciones
  mandan contestar el «cómo se hace» solo con lo que devuelve y terminar la respuesta con el `cite` de cada extracto
  usado, al menos uno, tal cual y en su propia línea, y decir que la documentación no lo cubre si no devuelve nada; la
  regla de no inventar un registro sigue. Su pantalla de recibo es `help` («Ayuda»; el chat solo pinta recibos de escrituras). Necesita la
  puerta de ERPlora/saas#178 desplegada: sin ella contesta 503.
- Panel: el chat compartido de `@erplora/ui/components` (`packages/ui/src/components/Assistant/`; el SaaS
  monta el mismo con sus herramientas): `AssistantPanel`, `AssistantMessage`, `AssistantMarkdown`,
  `AssistantComposer`, `AssistantConfirm` sobre `ConfirmDialog`, `AssistantReport` sobre `FormModal`, `AssistantEmpty`
  y `AssistantButton`, montado por `createShell({ chrome: { topbar: TopbarChrome, background: BackgroundChrome } })`
  en `frontend/main.ts`. El Hub lo configura con `configureAssistant(HUB_ASSISTANT)` (`base/frontend/lib/assistant-hub.ts`:
  ruta del turno, `base.assistant.usage`/`report`, `base.view_home` para usarlo, `base.administer_hub` y
  el `plan_url` de `hub-home` para mejorar el plan, la aprobación de encargado y los verbos y pantallas del catálogo de
  `base`) al arrancar y en los helpers de test que montan sus piezas (`mountBase`, `mount-sale`), y le pone su
  conversación vacía con los atajos de la configuración (`AssistantSetupEmpty.vue`, en el slot `empty` del panel). Los textos propios del chat son
  `assistantMessages` del paquete (raíz `assistant`, `en` + `es`), que `appMessages` de `frontend/main.ts` mezcla con
  los de las apps; en `base.assistant` quedan solo los del Hub (`empty`, `setupIntro`, `shortcuts`, `setup`,
  `card.actions`, `card.operations` y `screens`). Estado por pestaña en `state.ts` del paquete; la conversación, en
  `sessionStorage` (`erplora.assistant.history`, de una persona: otra empieza vacía) y el abierto o cerrado en
  `localStorage` (`erplora.assistant.open`); sin IndexedDB. Quien deja la caja se lleva su conversación y deja el
  panel cerrado (`handOverAssistant()` de `lib/sign-out.ts`): `signOut()` de `frontend/main.ts` lo hace antes de
  `logout` (también el bloqueo por inactividad) y «Cambiar de usuario» antes de recargar la pantalla para quien entra,
  con PIN y con placa. El abierto o cerrado es del dispositivo y, sin eso, pasaría a la persona siguiente. Comprobaciones de la respuesta en `grounding.ts`, formato en
  `markdown.ts` (nunca `v-html`), adjuntos en `input.ts`, fallos y cupo en `guide.ts`, todos en
  `packages/ui/src/components/Assistant/`. Desde 768 px el panel se ancla (clase `assistant-docked` en `<html>`, que
  empuja el pane); por debajo, velo.
- **El registro cuando la pasarela falla** (ERPlora/saas#167): el panel dice cada fallo con sus palabras (BASE-F94,
  BASE-F106), así que el motivo solo queda en el registro. Cada llamada a erplora.com que no sale deja una línea
  `WARNING` del logger `base.assistant` con la puerta (`path`) y el negocio (`hub`): `base.assistant.gateway_refused`
  (`status` y el `code` del sobre de error; `-` si no lo trae, la página de un proxy),
  `base.assistant.gateway_unreachable` (`kind`, la clase del fallo de `httpx`), `base.assistant.gateway_failed` (el
  proveedor falló a mitad del turno: su `code` y `retriable`) o `base.assistant.gateway_cut` (el turno se cortó:
  `kind`, la excepción o `no_done`). Nunca lo que la persona dijo, dictó o se le contestó. El 30/10 una producción
  sin proveedores contestaba 503 `assistant.no_model` y `assistant.provider_not_configured` a todo, y el Hub no lo
  decía.
- Ningún test del asistente llega a un proveedor real: los de Python hablan con una pasarela falsa y los e2e, con un
  SaaS de verdad y su pasarela, detrás de la cual hay un proveedor falso que habla la API de OpenAI (receta en
  `tests/e2e/README.md`, «El asistente»).
- **Resumen propio de una escritura** (hub#693): `ai["summary"]` es un callable
  `(ctx, arguments, fields) -> list[dict]`; `base.cards.card` lo ejecuta solo con `ctx`, como esa persona y bajo
  `translation.override(language)`, con `fields` ya en ese idioma, y pone exactamente los campos que devuelve. Sin
  `ctx` o sin callable, deja el detalle normal. `website.site.save` es el primer uso; su contrato está en
  `base/tests/test_assistant.py`.

- Personas y permisos: las personas son `Membership` (control) más la foto de erplora.com
  (`hub.state["members"]`, `plan.max_users`); invitar, cambiar el rol y quitar son de erplora.com (HUBS-F24…F29):
  el hub enlaza a «Miembros» (`members_url` de `hub-home`). Reglas puras en `base/people.py`; operaciones
  `base.person.{list,detail,pin_remove,badge_set,badge_remove}` y `base.role.{list,detail,create,update,delete,assign}`
  (rutas `/api/people…`, `/api/roles`, `/api/roles/{detail,update,delete,assign}`). El PIN y la placa son los de Acceso
  (`Credential`): mismo hash, mismos frenos. Una persona se toma por su id o por su nombre (`queries.people.person_of`:
  el nombre entero, sin mayúsculas ni acentos, y si no, la única cuyo nombre lo contiene; varias, 409
  `base.person_ambiguous` que las nombra) y un rol por su clave, su id o su nombre tal como lo lee la lista
  (`queries.roles.role_key`, 409 `base.role_ambiguous`), las dos con `base.text_search.named_as`. Antes de la tarjeta del
  asistente, cambiar, borrar o dar un rol comprueban el rol con `base.role.find` y la persona con `base.role.person`: lecturas internas sin ruta, con el
  permiso de su escritura (`base.manage_roles`), que la tarjeta lee para nombrar lo que encuentran.
- Roles propios (`base.models.roles.BusinessRole`, en la BD del negocio): `base/roles.py` dice sin ORM lo que permite
  uno hoy y lo que queda por revisar; `base.permissions.permissions_of_business_role` es el único cálculo, el mismo de
  quien lo tiene (`access_for`), y `base/services/roles.py` mide la escalada con `queries.roles.states_of`: solo lo que
  sube (`roles.raised`: de «No» a «Con aprobación» o de cualquiera a «Permitido»), en todas las apps de este despliegue,
  también las apagadas (una app que se encienda da lo de su rol de origen). Lo «Permitido» lo da quien lo tiene; lo «Con
  aprobación», quien lo tiene o lo hace también con aprobación: sin eso, quien gestiona roles se quitaría a sí mismo el
  «No» que le puso el dueño. Guardar `states` escribe lo que llega; si llega algo de una app que el rol no había
  guardado, se escribe la app entera con lo que ya daba, para que nombrar un permiso no apague los demás. `base.role.update`
  despierta todas las consultas vivas del negocio tras el COMMIT (`_wake_open_apps`). El nombre es único sin contar
  mayúsculas (`base_businessrole_name_unique`), como en Shopify POS, Lightspeed, Odoo, NetSuite, Business Central y
  WordPress; y solo quien está en el negocio impide borrarlo, como en Square y Lightspeed. `base.role.assign` escribe
  `HubUser.business_role` (nulo es el rol de la invitación) con la regla de rangos de `base.people.role_refusal`, mide
  lo que el rol da con la misma vara y bloquea la fila del rol hasta el COMMIT, para que borrarlo a la vez espere
  (`base/tests/test_role_assign_race.py`). `base.permissions.role_held` dice el rol de la invitación y el propio que
  manda: lo leen `access_for`, `base.session.me` (el nombre del rol y los permisos que un responsable puede aprobar),
  la huella de `base.session.access` y el asistente. Los «Roles por revisar» los cuenta
  `base.queries.roles.roles_to_review` en `base.bell.counters`. `base.role.detail` dice de cada permiso si un responsable
  puede aprobarlo (`approvable`) y si queda por revisar (`to_review`). Con `offset` deja fuera los primeros paneles: el
  asistente sigue leyendo donde se cortó una respuesta que no le cabía de una vez (con 23 apps encendidas ya no cabe);
  la pantalla no lo manda. `base/tests/test_assistant_reads_whole.py` comprueba que toda lectura del asistente que crece
  con las apps encendidas (lo que permite un rol, la ayuda de una app, las recetas de Automatizaciones) y se corta pide
  solo lo que su entrada admite y, siguiendo el corte, se lee entera. En la SPA, `RolesList.vue` es la lista, `NewRoleModal.vue`
  el alta y `RolePage.vue` la página de un rol, que pinta `RoleEditor.vue` (con `useSettingsForm`) en uno propio para
  quien tiene `base.manage_roles`; al cambiar algo de lo que permite manda todos los permisos que enseña, y así queda revisado.
- Llaves de API: `base.models.api_keys.ApiKey` en la BD del hub (token `erpk_live_` + 256 bits, se guarda su SHA-256 y su
  principio); `base/api_keys.py` pone la puerta de la llave (`KeyDoor`) delante de la sesión en toda ruta de una
  operación `expose_api`; la llave recibe el permiso de esa operación y nada más, con su ritmo por minuto y el freno
  por dirección (`KEY_ADDRESS_LIMIT`). La llave vive en la BD del negocio, así que la de uno nunca abre otro (test
  A≠B en `base/tests/test_api_keys.py`); un negocio sin BD propia no se sirve y su dirección responde 503
  `base.hub_maintenance`, con llave o sin ella. Crear una llave con más de lo que puede quien la crea (BASE-F86) responde
  403 `base.api_key_beyond_maker`. «Nueva API key» solo ofrece lo que dice `grantable` de `base.api_key.list` y manda lo
  marcado que siga ahí (`askedScopes`, `base/frontend/lib/api-key-scopes.ts`).
- Aprobación con PIN de un responsable: una app nombra sus órdenes aprobables en su `LiveAppConfig`
  (`approvals = {"sale.sale.void": _("Void a sale")}`; una consulta nunca, ni una orden `database=False`, que no abre
  transacción en la que gastar el pase: `base.E004` lo dice al arrancar). `base/approvals.py` pone su puerta
  (`ApprovalDoor`) delante de la sesión en toda orden: a quien es del negocio y le falta el permiso le responde 403
  `requires_elevation` con `approval: {operation, label, fingerprint}` (huella de negocio, método, ruta y cuerpo); a
  quien no es del negocio (sin `base.view_home`) y a quien su rol propio le dice «No»
  (`permissions.refused_outright`, leído en cada petición), el `permission_denied` de siempre, también con un pase: el
  pase no se marca ni se gasta. `base.approval.approve` tampoco lo da (`base.approval_not_offered`). Un rol básico no
  dice «No»: lo que no da y su app deja aprobar es «Con aprobación». La frase con cifras:
  junto a `approvals`, la
  app declara `approval_figures = {"<orden>": [_("… {campo} …"), …]}`, frases que se prueban en orden con huecos de
  la entrada de la orden: `{campo}` (texto o número), `{campo, percent}` (0–100, `format_percent`) y
  `{campo, money}` (unidades menores en la moneda del negocio, `business_currency`); gana la primera cuyos huecos se
  llenan todos (ni vacío, ni `None`, ni cero), y si ninguna, la frase fija. Las cifras salen de la entrada
  **validada** por el esquema de la orden (`approvals.figures_from`: `json.loads` + `op.input.model_validate`, como la
  ruta y el asistente), solo de los campos que nombran sus frases (`figures_of`); una entrada que no valida da la
  frase fija y el error es el de la propia orden. La huella y el gasto del pase no cambian; el pase gastado guarda
  esas cifras (`Approval.figures`, JSON, migración `0018`), y la lista y el CSV las dicen en el idioma de quien lee
  (`operation_label` es el nombre sin cifras, para el filtro «Acción»). `base.E008` comprueba la declaración al
  arrancar: orden de la propia app que su `approvals` nombra, campos que existen en su entrada, `percent` de un
  número y `money` de un entero, y los mismos huecos en `en` y `es`. Hoy la declaran `demo` (`demo.item.add_line`) y
  Ventas (los descuentos y el cobro por encima del máximo de SALE-F14, y el precio libre de SALE-F09).
  `base.approval.approve` comprueba el PIN o la placa como la puerta del PIN (`queries.access.pin_owner`,
  `services.devices.badge_owner`, `PIN_PERSON_LIMIT`/`PIN_ADDRESS_LIMIT`) y que quien aprueba tenga el permiso, y devuelve un
  pase de un uso (120 s, `X-Elevation-Token`); la puerta marca la petición con él (`Approved`), `base.operations`
  añade ese permiso a esa llamada y el pase se gasta en la transacción de la propia orden: `LIVE["operation_database"]`
  (`base/entitlement.py`) abre esa transacción en `base/approval_spend.py` y gasta el pase dentro
  (`base.approval.spend`, sin ruta, con la fila bloqueada), así que una orden que falla lo deja sin gastar, una que
  salió bien no se repite y de dos a la vez solo corre una (`base/tests/test_approval_spend.py`; excepción razonada
  en `tests/test_guardrails.py`, `APPROVAL_SPEND_REASON`).
  Lo que la orden aprobada pide a otras apps por el camino va con ella (hub#250):
  una app corre la operación de otra con
  `base.operations.call(ctx, name, data, unavailable=…)` (la entrada se valida como en una ruta y lo que no valida es
  el 422 del que llama; la app ausente o apagada, su `unavailable`, o `UnknownOperation`/`AppInactive` sin él), que la
  corre con `approvals.consequence_context`: mientras corre la orden aprobada de esa petición (el `current_operation`
  de live es la orden de la marca `Approved`, cuyo pase ya se gastó en su transacción), una orden (`kind="command"`) de
  **otra** app recibe su permiso. Una consulta nunca, una orden de la propia app nunca y nada fuera de la orden
  aprobada (la petición siguiente, otra herramienta del turno del asistente, que marca la petición del turno entero);
  quien ya tiene el permiso sigue con su contexto tal cual. Solo las llamadas directas de la orden aprobada: lo que
  esa otra orden llame a su vez va con el contexto que recibió. La huella y el gasto del pase no cambian
  (`base/tests/test_approved_calls.py`). Ventas aún lleva su copia (`approval_of`, `consequence_context` y `call_app`
  de `apps/sale/queries/other_apps.py`) y pasa a `call` en su FIX; Reservas y Mesas, sin órdenes aprobables, llevan su
  `call_app` propio, al que no llega ninguna aprobación. En el cliente, `withApproval(() => command.run(input))` de
  `base/frontend/lib/approval.ts` abre el diálogo y repite la orden una vez (`getElevationToken` en
  `frontend/main.ts`). Para decirlo antes de empezar, `useAccess(permiso)` de `base/frontend/lib/use-access.ts` da
  `allowed`, `approval` o `no` desde `permissions` y `approvable` de `base.session.me`, que se vuelve a leer al cambiar el
  rol; lo usa Ventas (SALE-F30, SALE-F31). El registro es `base.models.approvals.Approval` (`base.approval.list`).
  Lo que hizo quien ya podía lo anota `base.approval_note.note`, que live llama dentro de la transacción de cada orden
  cuando su cuerpo ha contestado (`LIVE["after_command"]`): una fila con `way = "role"`, sin pase, sin límite de tiempo y
  sin quien la apruebe, y el evento `base.approval.noted`. No anota lo que dejó pasar un pase ni lo que la orden
  aprobada llama por el camino, una orden que no registró ningún evento (la respuesta repetida de una clave de
  reintento), ni a quien no es una persona o una API key (la plataforma, una automatización). Ninguna orden aprobable
  se publica hoy en la API; si una app publica una, la llave queda con su nombre («API · …»).
- Documentación de la API: `base/api_docs.py` recorta el OpenAPI de ninja a las rutas `expose_api` de las apps que
  tiene el negocio, con la llave como `bearer` y solo los esquemas que usan (`base.api_doc.get`, pedido una vez y no
  en vivo: con todas las apps pasa de 1 MB, más que el tope de un resultado vivo). Cada esquema llega al documento
  con el nombre de la app dueña delante (`table.SettingsOut`, `base.DeviceOut`; un paquete ajeno, con el suyo:
  `pydantic.JsonValue`), puesto en un solo sitio, `config/openapi.py`: así dos apps con un esquema del mismo nombre
  no se pisan y cada ruta enseña el suyo; `tests/test_guardrails_openapi_schema_names.py` cae si dos clases acaban
  con el mismo nombre o un nombre llega con dos cuerpos distintos. Cada llamada se describe con lo que dice de sí
  su operación, el docstring de su función (`base.operation_description`, `tests/test_guardrails_api_descriptions.py`). El ajuste es
  `base.models.api_keys.ApiSettings` (`base.api_doc.settings`, `base.api_doc.settings_update`). Sin Swagger UI: producción
  aplica Trusted Types; la página propia la lee y la descarga. La entrada «API» del menú lateral sale con el ajuste
  (`useApiDocsShown` de `base/frontend/lib/sidebar.ts`, que se suscribe a `base.api_doc.settings` solo con sesión).
- Acceso de soporte (BASE-F126): el ajuste es `base.models.support_access.SupportAccess`, de una sola fila como
  `ApiSettings` (sin fila, apagado), y cada entrada de soporte, una fila de `SupportVisit`; los dos, en la base de datos
  del negocio. `base.support_access.get` (`base/queries/support_access.py`) da el estado, quién lo cambió y cuándo, si
  quien pregunta puede cambiarlo y las 10 últimas entradas, y se sigue en vivo con `base.support_access.changed`;
  `base.support_access.update` (`base/services/support_access.py`, con `base.administer_hub`) lo guarda y deja ese
  evento en el outbox en la misma transacción (sin ese permiso, 403 `permission_denied`). Rutas en
  `base/api/access.py`; tests en `base/tests/test_support_access.py`. La entrada de soporte (`base/services/support_entry.py`, tests en
  `base/tests/test_support_entry.py`): erplora.com manda el rol `hub_support`, un valor de `Membership` que no es un rol
  del negocio (`Membership.Role` no lo lleva); `/auth/callback` abre la sesión en la copia `saas-support:<id>` con la
  forma de entrar `support`, y la operación interna `base.support_access.enter` anota la visita
  (`base.support_access.entered`) o, apagado, la rechaza con `base/templates/base/support_access_off.html`. El equipo del
  negocio es `Membership.objects.team(host)`, que deja fuera a soporte: quien liste personas lo usa. Al apagar, el mismo
  `base.support_access.update` cierra sus sesiones. La tarjeta es `base/frontend/components/SupportAccessCard.vue` (e2e
  en `tests/e2e/base-support-access.spec.ts`); su interruptor, como el de `ApiDocsCard`, se guarda al moverlo con
  `useSavedSwitch` (`base/frontend/lib/saved-switch.ts`), que lo vuelve a pintar en lo guardado si falla.
- Ventanas que preguntan «¿Descartar los cambios?» antes de cerrarse con algo escrito sin guardar (BASE-F05; hub#1015,
  hub#1020, hub#1023, hub#1031, hub#1046, hub#1156): el alta y la edición de producto de Inventario y las ventanas de alta
  y edición de Ventas, Mesas, Cocina, Clientes, Reservas, Citas, Personal, Servicios, Control horario,
  Caja, Menús, Suplementos, Tarifas, Facturación, Impresión, Horarios, Tareas, Impuestos y la Bandeja de WhatsApp;
  las de categoría y stock de Inventario; «Nueva API key»; las anulaciones con motivo de Reservas online,
  Impresión, Reservas, Servicios, VeriFactu y Cocina (cancelar una comanda); el motivo de «Descartar» un evento caído;
  «Nueva carpeta» y «Renombrar» de Archivos; los pasos de importar productos; las fichas de Tarea y Proyecto y el alta
  rápida de cliente del TPV (hub#1233), y las de abrir el turno, entrada o salida, contar y cerrar de Caja (hub#1234).
- Menú lateral: `SIDEBAR` de `base/frontend/lib/sidebar.ts`; cada entrada declara `permission`, el de la operación de
  su pantalla, y `shellSidebar` lo convierte en el `visible` del shell (`ShellSidebarItem`, `packages/ui`); «API» lleva
  además `shownWhile` (la documentación mostrada). Un empleado no ve «Sistema» (`base.administer_hub`), y su dirección
  le dice «Sin acceso» (`gateVerdict` de `lib/app-gate.ts`, con el mismo `permission`).
- Pestañas de Ajustes: `SETTINGS_TABS` de `base/frontend/lib/settings-tabs.ts`, cada una con el permiso de lo que
  lleva («Impresión», `printing.manage_settings`, el de la app a la que lleva; «Datos y copias», `base.administer_hub`);
  `settingsTab` abre la del hash solo si la persona la tiene y, si no, la primera suya.
- Tests: `base/tests/test_people.py`, `test_api_keys.py`, `test_approvals.py`, `test_approval_spend.py`, `test_approved_calls.py` y `test_api_docs.py`; Vitest de
  `base/frontend/lib/{people,approval,api-docs,sidebar}.test.ts`, `components/{PeopleList,RolesList,ApiKeysPanel,
  ApprovalDialog,ApprovalsList,ApiDocsCard}.test.ts` y `pages/{Employees,Person,ApiDocs}Page.test.ts`; e2e
  `tests/e2e/base-employees.spec.ts` y `tests/e2e/base-api-keys.spec.ts` (crear, copiar, usar, rotar y revocar una
  llave que solo lee Inventario en el hub `a`, con su BD propia, en los tres tamaños; borra lo que crea).
- La QA maestra del Hub (BASE-F107 = BASE-G152) es una e2e de `base`, `tests/e2e/base-qa-master.spec.ts`,
  contra el SaaS de la pila
  (alta en sus pantallas, negocio por su API con `business_type` del vertical) y su pasarela del asistente con el
  proveedor de `tests/e2e/assistant-provider.ts`. Pide al SaaS su taxonomía (`seed_taxonomy`, que corre en cada
  despliegue) y el proveedor sembrado (README de `tests/e2e`, «El asistente» y «La QA maestra»). Cada pantalla se
  comprueba contra los catálogos del propio hub (`tests/e2e/translations.ts`: los `en`/`es` de la SPA y los `.po`;
  un texto que solo escribe el otro idioma o una clave a la vista es un fallo) y deja
  `APP-BASE-10-BASE-G152-<idioma>-<pantalla>-<ancho>`.
- Lo que el día de cada vertical recorre en otras apps (cada flujo con su estado en su WORKBOOK y su e2e): la
  siembra por vertical = BASE-F29/F31 + plantillas `base/seeds/<vertical>.<idioma>.json` (la carta con la categoría de
  IVA de cada producto y la sala, de la plantilla; la cocina y la caja, de sus apps). Restaurante: CASH_REGISTER-F03,
  TABLE-F09; RESERVATION-F06/F10/F11, TABLE-F28; TABLE-F10; SALE-F19, MODIFIER-F07, KITCHEN-F07;
  KITCHEN-F04/F05/F10/F18; TABLE-F15/F16/F17, SALE-F23/F24; SALE-F21, PRINTING-F09; SALE-F01/F02/F03,
  INVOICE-F01/F02, VERIFACTU-F19, PRINTING-F07/F13; TABLE-F21, CASH_REGISTER-F09/F16, SALE-F28;
  SALE-F14/F15/F20/F29/F30/F31, INVOICE-F07/F09/F10. Peluquería: CASH_REGISTER-F03, APPOINTMENT-F01;
  APPOINTMENT-F01/F02/F04/F05/F09; APPOINTMENT-F07, CUSTOMER-F01; APPOINTMENT-F04; APPOINTMENT-F17, SALE-F38; el
  cobro como en el restaurante; CASH_REGISTER-F09, SALE-F16/F28, STAFF-F21; APPOINTMENT-F09, SALE-F30/F31, STAFF-F21,
  SERVICE-F12/F14/F22. Fiscal: INVOICE-F01/F02/F07/F09/F10/F15 y VERIFACTU-F15/F18/F19/F26/F28 (solo contra el
  entorno de pruebas de la AEAT). Impresión: PRINTING-F01/F02/F04/F07/F09/F10/F13/F14/F17/F18 (la cola de
  `/ws/print`). Sus specs: `cash-register-*`, `table-flows`, `reservation-book`,
  `sale-*` (con `sale-invoice-chain`), `modifier-till`, `kitchen-*`, `invoice-sale`, `verifactu-flows`,
  `printing-*`, `appointment-*`, `staff-commissions`, `service-flows` y `customer-flows`. Lo que aún no está entero
  lo dice su app: PRINTING-F02 (buscar la impresora en la red) es `parcial` (la app la barre también sin salida a
  internet desde la 1.1.34, pero falta probarlo en un dispositivo con una impresora de verdad), y de SERVICE-F14 la
  venta del bono en el
  TPV está en «Lo que queda fuera» de Servicios. La propina queda fuera (pm#100).
- «Reportar un problema» (BASE-F108): la entrada `report` del menú de usuario
  (`frontend/main.ts`) es una acción (`run` de `ShellUserMenuItem`, `packages/ui`) que abre `ReportProblemDialog.vue`
  (en `BackgroundChrome.vue`, con `lib/report-problem.ts`), el `ReportProblemModal` de `@erplora/ui/components`
  sobre `FormModal`. Sale con `account_url` (la sesión abierta con la cuenta). `base.support.report`
  (`base/services/support_report.py`, `database=False`: espera a erplora.com sin transacción abierta) solo acepta una
  sesión abierta con la cuenta (`base/account_session.py`); si no, 403 `base.support_needs_account`. Una sesión sin
  `CREDENTIAL_SESSION_KEY` no es de la cuenta, y el shell (`base/spa.py`) la copia de `SessionOwner` al cargar: la de la
  cuenta puede, la de un turno con PIN no. Va por el mismo cliente firmado que el chat (`base/support_chat.py`), a
  `POST {SAAS_INTERNAL_URL}/internal/support/report` del SaaS (`accounts/internal.py`), que llama al mismo
  `send_support_report` que su panel (límite `SUPPORT_REPORT_RATELIMIT` por cuenta, uno solo con el del chat, «Reply-To»
  la cuenta, «From: Hub» y el negocio). Un 429 del SaaS es 429 `base.too_many_attempts`; caído, fuera de tiempo o
  cualquier otra respuesta, 503 `base.report_not_sent` con `SUPPORT_EMAIL`. El hub no pone límite propio (el del SaaS ya
  va por cuenta) ni registra el texto. En el asistente es una herramienta distinta de `base.support.send`, cada una con sus
  frases y con su sitio en la tarjeta y en el recibo (`BASE_SCREENS` de `base/cards/__init__.py`). Tests:
  `base/tests/test_support_report.py` y `test_support_tool.py`; Vitest de `base/frontend/lib/report-problem.test.ts`,
  `components/ReportProblemDialog.test.ts` y `frontend/main.test.ts`; e2e `tests/e2e/base-report-problem.spec.ts`
  contra el SaaS de la pila.
- El chat de soporte (BASE-F135). erplora.com es la única fuente: guarda la conversación (una por cuenta) y sus ficheros,
  y el Hub se los pide cuando la persona abre la pantalla, sin copia. `base/support_chat.py` es el cliente de sus puertas
  (`POST {SAAS_INTERNAL_URL}/internal/support/messages/{send,list,read}` y `/internal/support/attachments/get`, firmadas
  v1 + v2, con la cuenta de la sesión, el `slug` y el id del negocio) y dice a la persona cada negativa; los textos no se
  registran. Las cinco operaciones piden una sesión abierta con la cuenta (`base/account_session.py`, la misma regla que
  `base.support.report` y el pase a erplora.com); si no, 403 `base.support_needs_account`. Enviar, leer la conversación y
  bajar un fichero no abren transacción (`database=False`); los adjuntos viajan en base64 en el mismo JSON
  (`accept_body_up_to` en `base/api/support.py`). `GET /api/support/attachments?id=…` sirve el fichero desde el propio
  origen, con `nosniff`, sin caché y en un `sandbox`: en línea solo fotos y vídeos (`SHOWN_TYPES`); lo demás, como
  descarga. `base.support.send` es una herramienta del asistente: `attachments` queda fuera de su esquema
  (`SkipJsonSchema` en `base/schemas/support_chat.py`), así que el modelo no lo ve (`base/tests/test_support_tool.py`).
- La pantalla (BASE-F135) es `base/frontend/pages/SupportPage.vue`, el `SupportChat` de `@erplora/ui` a pantalla completa, y
  su lógica, `base/frontend/lib/support-chat.ts`: pide la conversación al abrirla, al volver a ella y cuando
  `base.support.unread` trae una respuesta que aún no enseña; la marca leída (`base.support.read`) solo con la pestaña a la
  vista y, al enviar, manda como `page` la pantalla anterior del historial del navegador. La dirección de soporte llega en
  `hub-home` (`support_email`, `base/spa.py`), solo en una sesión abierta con la cuenta, la misma que da la entrada del
  menú (`userMenu` en `frontend/main.ts`). En la app instalada, una foto o un fichero se baja y se guarda con
  `save_download` (`base/frontend/lib/download.ts`). e2e: `tests/e2e/base-support.spec.ts`, entera contra el SaaS de
  la pila, que guarda la respuesta del agente y avisa al Hub (`tests/e2e/support-agent.ts`).
- Lo que soporte contesta (BASE-F135) llega por `POST /internal/support/message` (`base/internal_support.py`), que ejecuta
  `base.support.receive` como el sistema en el negocio que nombra el cuerpo, por el mismo camino que las puertas de
  WhatsApp (`base/internal_business.py`). El negocio guarda una fila por persona (`SupportUnread`,
  `base/models/support_chat.py`): cuántas respuestas quedan por leer, la última (id, instante, autor y 140 caracteres) y
  los ids de las 50 últimas avisadas, para que una repetida no cuente dos veces ni vuelva a avisar una ya leída. De ella
  salen la fila de la campana (`base.support_replies`), el aviso del dispositivo (`base.support_reply`) y la consulta viva
  `base.support.unread`, cuyo `last_message_id` dice a una conversación abierta que se vuelva a pedir.
  `base.support.read` se lo dice primero a erplora.com y después vacía la fila: si erplora.com no responde, sigue sin leer
  en los dos sitios. Tests: `base/tests/test_support_chat.py`, `test_support_unread.py`, `test_internal_support.py`,
  `test_internal_business.py` y `test_account_session.py`.

- **La caché es un clúster** (hub#440): en AWS es ElastiCache Serverless, un Valkey en modo clúster, que rechaza
  con `CROSSSLOT` una llamada con varias claves de ranuras distintas (`get_many`, `set_many`, `delete_many`). Las
  claves que van juntas comparten una etiqueta de hash: lo que va entre la primera `{` y la siguiente `}`
  (`base.files:{<hex>}:…`, `website:home:{<slug>}:…`). Sin Valkey la caché aplica esa misma regla con el
  mismo error, así que lo que fallaría en AWS falla antes en local o en el test: en local es
  `base.cache.ClusterFileBasedCache`, una carpeta del disco por BD de control (`<tmp>/erplora-hub-cache/<DB_NAME>`) que
  comparten el `runserver` y el worker como comparten Valkey en AWS, y lo que uno olvida al confirmar un cambio (una app
  que el worker deja encendida) ya no lo lee el otro (hub#707); en los tests es `base.cache.ClusterLocMemCache`, la
  memoria del proceso. La carpeta sobrevive a reiniciar el `runserver`, como Valkey a un despliegue: lo guardado caduca
  con su plazo, y para vaciarla basta borrarla.

- **`Hub.cluster` vacío es el servidor por defecto** (hub#614), el de los settings: es un valor válido, no un dato por
  rellenar, y con él conecta, migra, mide y se traslada el hub (`base.tenancy.connections`, `credentials`, `migrator`,
  `control.hub.move`). Por eso ese servidor no se da de alta como fila `Cluster`: una fila cambia el camino de conexión
  de sus hubs (y sus credenciales, si lleva secreto), y desde la primera ningún hub nuevo cae ya en el de los settings
  (`place_hub`). El admin de Hubs lo dice con palabras en la lista, su filtro y la ficha (`control/admin.py`), salvo en
  un hub sin BD hecha (`base.registry.database_is_made`): en preparación, cancelado antes de estar listo o ya borrado.

- **«Mover a otro clúster…» de madrugada** (hub#1508, parte de hub#931) es `control.admin.HubAdmin.move_to_cluster`
  con «Cuándo»: «En su próxima madrugada» (marcada de entrada, como la «próxima ventana de mantenimiento» de RDS) o
  «Ahora» (lo de siempre; también lo que hace `control.hub.move` sin `when`). La de madrugada deja en el hub
  `move_scheduled_to` y `move_scheduled_for` (`control.services.move.night_start`: arranca entre las 03:00 y las 05:00 de
  su `Hub.timezone`, o de la del despliegue si no tiene una válida; dentro de esa franja, en el acto) y el negocio
  sigue abierto: la lista de Hubs lo dice en la columna del clúster, con la hora en su reloj. La franja acota el
  arranque, no el final, como la ventana de AWS; sale del mercado (Square actualiza a las 03:00 de la hora del
  negocio; Business Central y Azure SQL ponen su ventana en la hora local del entorno; RDS, «Apply immediately» o
  «next maintenance window»). La arranca el worker al principio de `base.tenancy.move.worker_pass.run_due`
  (`launch_due`), con el arriendo del hub (`claim_hub`, el de `HubDue`) y en una transacción sobre su fila bloqueada
  (`control.services.worker_move.start_scheduled_move`): si en su reloj ya no es de madrugada (el worker estuvo parado, la zona
  cambió) la deja para la siguiente; si una comprobación de `control.hub.move` la rechaza en ese momento (clúster
  cerrado o lleno, base que no está en su servidor, en restauración…), la quita y lo dice en `Hub.last_error`
  (`move_not_started: <código>: …`); si no, pone `moving_to` y el mismo pase la mueve. Cuenta para el hueco del
  clúster destino y lo protege de borrarse. «Cancelar el traslado» la quita mientras no ha empezado
  (`control.hub.scheduled_move_cancelled`), sin cerrar nada. Tests:
  `control/tests/test_services_move_at_night.py::TestTheNight` y `::TestMoveAtNight`,
  `base/tenancy/tests/test_move.py::TestAMoveAskedForTheNight` (dos BD reales y el arriendo) y
  `control/tests/test_admin_move.py::TestMoveToCluster` y `::TestCancelTheMove`. El sondeo firmado de erplora.com
  (`base.hub.get`, `GET /internal/hubs/{id}`) dice cuándo empieza, en `move_scheduled_for` (un instante en UTC; `null`
  sin traslado, una vez arrancado o cancelado), junto a la congelación de `maintenance` y sin decir adónde va ni cambiar
  `state_version` (`base/tests/test_internal_scheduled_move.py`); erplora.com aún no se lo enseña al dueño (hub#1510).
- **Un negocio de cualquier tamaño se traslada** (hub#1509): la copia pasa por el bucket de volcados
  (`HUB_DUMPS_BUCKET`), nunca por el disco del worker, así que `control.hub.move` no rechaza por tamaño (solo
  comprueba que la base está en su servidor). El negocio está en mantenimiento mientras dura la copia, y por eso se
  pide de madrugada. `pg_dump` sube la copia en
  partes según la hace (`base.tenancy.dumps.stream_to_bucket`, partes de 32 MiB, una en memoria), y la subida solo se
  completa si `pg_dump` acabó bien: si falla, se para o se pasa de tiempo, se aborta y no queda nada. En el destino,
  `pg_restore` lee la copia desde el bucket por su entrada (`dumps.stream_from_bucket` en `move._restore_from_bucket`:
  primero su índice y después la restauración en una transacción, las dos sin fichero). Cada mitad tiene una hora
  (`move.COPY_TIMEOUT_SECONDS`): de madrugada acaba antes de las 07:00 y una hora da para decenas de GiB; se puede
  cancelar en cualquier momento. La copia queda en `<hex>/<AAAAMMDDTHHMMSSZ>-move.dump` los 90 días del bucket, sin
  fila `HubDump` (no es una copia del negocio para descargar; el worker no puede borrar del bucket). Sin bucket no se
  cierra nada: el traslado acaba con `move_dump_failed` en `Hub.last_error` y el negocio sigue donde estaba. La
  restauración a un momento y la copia aparte (BASE-F114) copian con las mismas piezas (hub#1524, nota siguiente).
  Tests: `base/tenancy/tests/test_dumps.py` (los `stream`),
  `base/tenancy/tests/test_move_bucket.py::TestTheCopyGoesThroughTheBucket` y `::TestFeedingAProgram` (dos BD reales y el S3
  de moto), `control/tests/test_services_move.py::TestMove` y
  `control/tests/test_admin_move.py::test_its_confirmation_page_promises_no_refusal_by_size`.
- **«Restaurar desde una copia…»** (BASE-F114, hub#1198) es `control.admin.HubAdmin.restore_from_a_copy`: su página de
  confirmación (`RestoreFromACopyForm`, la plantilla `action_confirmation.html` que comparte con «Mover a otro
  clúster…») y, por cada hub, `control.hub.restore` con el actor del personal; el admin no comprueba nada que la
  operación compruebe. Restaura el worker (`base.tenancy.restore`), y su negativa fiscal (`restore_fiscal_records`, con
  el gancho `fiscal_record_states` de cada app que presenta a Hacienda) queda en `Hub.last_error`, que la ficha enseña
  tal cual. Tests: `control/tests/test_admin_restore.py::TestRestoreFromACopy` y, de punta a punta con el worker y dos BD
  reales, `base/tenancy/tests/test_restore.py::TestAskedInTheHubAdmin`.
- **Cuánto puede estar cerrado el negocio** (hub#1527): las páginas de «Mover a otro clúster…» y «Restaurar desde una
  copia…» dicen debajo de cada hub el tamaño de su base (el que mide la lista, `control.cluster.sizes`, una vez por
  petición) y hasta cuánto puede estar cerrado (`base.tenancy.move.bucket.longest_closure`: las dos mitades de la
  copia a `COPY_SLOWEST_BYTES_PER_SECOND`, 10 MB/s, cada una con su `COPY_TIMEOUT_SECONDS`, en minutos enteros; un
  tamaño que no se lee cuenta como el plazo entero), y el aviso suma los elegidos, que se copian uno tras otro: cada
  uno se cierra al pedirlo y espera cerrado su turno (hub#1532). La copia aparte no cierra nada y no lo dice. Tests:
  `base/tenancy/tests/test_move_closure.py` y `control/tests/test_admin_closure.py`.
- **Un negocio de cualquier tamaño se restaura o se copia aparte** (hub#1524): la copia del clúster temporal pasa por el
  bucket de volcados como la de un traslado, nunca por el disco del worker: `pg_dump` la sube según la hace
  (`move._dump_to_bucket`) y `pg_restore` la lee desde allí por su entrada (`move._restore_from_bucket`), así que
  `control.hub.restore` y `control.hub.restore_aside` no miran el tamaño: solo comprueban que la copia está en el
  clúster temporal. La
  restauración en su sitio vuelca a `<hex>/<AAAAMMDDTHHMMSSZ>-restore.dump` antes de cerrar el negocio, así que sin
  bucket no se cierra nada y acaba con `restore_dump_failed` en `Hub.last_error`; la copia aparte vuelca a
  `<hex del hub>/<AAAAMMDDTHHMMSSZ>-aside-<hex de la fila>.dump` (lleva el arriendo de su fila y no el del hub, así que
  dos copias del mismo negocio pueden volcarse en el mismo segundo y ninguna lee la de otra) y sin bucket la fila falla
  con `restore_aside_dump_failed`. Cada mitad tiene `move.COPY_TIMEOUT_SECONDS`; en la restauración en su sitio el
  negocio está en mantenimiento desde que se pide (`registry.is_copying`) y su base se cierra a la app antes de la
  segunda. Una subida que falla o se para se aborta y no deja nada; la copia queda los 90 días del bucket, sin fila
  `HubDump`. Tests: `base/tenancy/tests/test_restore.py::TestTheCopyGoesThroughTheBucket`,
  `base/tenancy/tests/test_restore_aside.py::TestTheCopyGoesThroughTheBucket` (dos BD reales y el S3 de moto) y
  `control/tests/test_services_restore.py::TestRestore` y `::TestRestoreAside`, con
  `control/tests/test_services_restore_any_size.py::test_a_copy_of_any_size_is_asked`.
- **«Restaurar en una copia aparte…»** (BASE-F114, hub#1213, capa 1) es `control.admin.HubAdmin.restore_aside`: el mismo
  formulario y la misma página (`HubAdmin.from_a_copy`), con `control.hub.restore_aside`, que comprueba lo mismo que
  `control.hub.restore` (`control.services.restore._restorable`) y escribe una fila `control.RestoredCopy` con su nombre
  `<control>_copy_<hex de la fila>` (`base.tenancy.names.copy_db_name`). El worker la hace en el hilo de los traslados
  (`base.tenancy.restore.run_aside_due`), una por pasada y con el arriendo de la propia fila, nunca el del hub: vuelca la
  copia al bucket, clona sin conceder nada (`ops.clone_database(aside=True)`), vacía, `pg_restore` desde el bucket,
  comprueba la identidad, la cierra otra vez y suelta el clúster temporal. El envío a Hacienda está apagado por construcción: ninguna fila de `base_hub` la nombra
  (el worker sirve solo las del registro), ningún rol de la app conecta y su nombre es de copia que queda atrás
  (`names.is_left_behind`), así que `connections.register_hub_alias` se niega a darle alias. Se borra con su fila a los
  `move.MOVED_COPY_DAYS` (`restore.drop_old_aside_copies`); mientras se hace cuenta en `control.freeze.get`. Su esquema
  es el del momento. Tests: `base/tenancy/tests/test_restore_aside.py` (dos BD reales, la guarda de red y
  `TestSendingToTheTaxAuthorityIsOffInTheCopy`, que nunca puede caer),
  `control/tests/test_services_restore.py::TestRestoreAside` y
  `control/tests/test_admin_restore.py::TestRestoreToASeparateCopy`.
- **«Recuperar en el negocio…»** (BASE-F114, hub#1257, capa 2a) es `control.admin.RestoredCopyAdmin.recover_into_the_business`:
  su página (`RecoverForm`, la misma `action_confirmation.html` de las acciones de Hubs, con `AsksFirst`) y, por cada
  copia, `control.copy.recover`, que escribe una fila `control.CopyRecovery` con las apps pedidas y el idioma del personal.
  La hace el worker en el hilo de los traslados (`base.tenancy.recovery.run_due`), una por pasada, con el arriendo de la
  propia fila (`still_recovering` lo renueva antes de cada ficha). La web no puede leer la copia: no tiene el rol del
  migrador y la copia está cerrada a los de la app. El worker la lee con la conexión directa del migrador
  (`ops.connect_ops`) con `default_transaction_read_only`, nunca con un alias de hub (`names.is_left_behind`): ni tareas ni
  cola de VeriFactu corren en ella. Antes de leer lo de cada app mira su `django_migrations` en la copia. Qué devuelve lo
  dice cada app con el gancho `recoverable_from_copy` de su `LiveAppConfig` (una lista de `base.recovery.Recoverable`:
  `label`, `reads_since`, `read(conn)` por SQL sobre los nombres del modelo en su `queries.py`, `missing(records)` en su
  `queries.py` y `create`, la operación que crea cada uno; y, los dos o ninguno, `deleted(records)` en su `queries.py` y
  `restore`, la operación que devuelve lo que el negocio guarda eliminado, hub#1306, que recibe del registro leído lo
  que declara su entrada: el `id` y, si quiere devolverle lo que el negocio le quitó después, lo demás que nombre,
  hub#1356; la de Inventario, además, la imagen que el producto tenía en la copia, hub#1431; las de Citas, solo el
  `id`); `base/` no nombra ninguna. La imagen de lo que vuelve (productos, servicios) la lleva la entrada con
  `base.recovery.ImageInCopyIn` y se queda lo que deja `base.images.from_copy`: la de la librería, salvo una que la
  librería dice que ya no tiene; nunca una foto propia; con la librería sin leer, tal como estaba, para no dejar el
  registro fuera. Primero vuelve lo eliminado y después se crea lo que falta, con las operaciones de la app, en el contexto del
  sistema y en el idioma del personal, dentro de `use_hub`; un `InvalidPayload` o un `NotFound` es de ese registro y los
  demás siguen, cualquier otro rechazo para la app. Mientras devuelve, `base.recovery.at_work()` dice el actor de la
  recuperación en marcha (fuera de una, `None`): con él la lectura de una app distingue lo que trajo esta misma
  recuperación de lo que dejó una anterior (Servicios, hub#1494). Clientes responde con `recoverable_cards_in_copy`,
  `cards_deleted_in_business` con `customer.customer.restore`, que le devuelve lo que el negocio borró después
  (hub#1356), y `cards_not_in_business` (con `live_twin`, la regla de la importación) con
  `customer.customer.recover`, que rehace la ficha con sus grupos, etiquetas y campos (hub#1285). Ninguna app cuyos
  registros llegan a Hacienda responde (contrato en `test_recovery.py`). Tests: `base/tenancy/tests/test_recovery.py`
  (dos BD reales: la copia y el negocio), `apps/customer/tests/test_recovery.py`,
  `control/tests/test_services_recover.py::TestRecover`, `control/tests/test_admin_restore.py::TestRecoverIntoTheBusiness`
  y `tests/e2e/base-recover-from-copy.spec.ts`.

### La descarga de una lista (BASE-F138)

- `base.list.export` (lectura, `GET /api/lists/export`) recibe la operación de lista, sus parámetros sin páginas (en
  JSON), el formato, el título, las columnas de la tabla (`key`, `label`, `options`, en JSON) y los filtros como los
  dice la pantalla (`shown`, para la cabecera del PDF). Una lista es toda lectura registrada que contesta `rows` y
  `total` y toma `limit` y `offset` (`base/list_reading.py`, la misma lectura que usan las fuentes de Informes); otra
  cosa se rechaza como una lista que la persona no puede descargar (`base.list_unknown`, 403), sin decir qué lecturas
  existen. Lee todas las páginas con el contexto de quien descarga, dentro de su única transacción y en el orden de la
  propia lista, cada fila una vez, y deja fuera las columnas que no son campos de las filas o que la persona no ve.
  Topes: 50.000 filas en Excel y CSV y 2.000 en PDF (`base.list_too_long`).
- El fichero escribe el campo de la fila, no lo que pinta la celda. Una columna que compone su texto de otros campos (la
  ubicación de una jornada, la vigencia de una tarifa) lo lee de un campo que el servidor da en palabras (`exportKey`, o
  la propia `key`), y una que pone palabras cuando no hay dato las da en `exportOptions` con `value: ''`. Lo exige en
  toda tabla con su consulta de lista `base/frontend/datatable-download-cells.test.ts`; lo que se queda fuera a
  propósito (la tarifa por hora de cada persona, que se lee aparte con su permiso) está allí con su motivo.
- Los escritores son de `live` (`live.list_files`), los mismos para el Hub y el panel de erplora.com: el CSV con la
  marca BOM y sin celdas que una hoja ejecute como fórmula, el Excel con XlsxWriter y el PDF con `live.pdf`
  (WeasyPrint) y su plantilla `live/list_file.html` con su hoja `live/list_file.css`. Lo que el fichero dice en
  palabras lo pone el Hub (`base/list_writing.py`): el importe en la moneda del negocio y, como CLDR, las cifras y las
  fechas en el idioma de quien descarga.
- Un formato que la app escribe ella misma se declara en su `LiveAppConfig`, `list_exports = {"<lista>": {"<formato>":
  "<su exportación>"}}`, y sale de esa exportación para quien puede ejecutarla, con los filtros de la lista que toma;
  quien puede leer la lista pero no exportarla recibe el común.
- Si los ficheros comunes de una lista no llevan las mismas filas que su tabla, la app declara en su `LiveAppConfig`
  `list_downloads = {"<lista>": ListDownload("<su lectura>", columns=(("<campo>", "<cabecera>"),))}`
  (`base/list_downloads.py`): se escriben de esa lectura, que toma lo mismo que la lista y pide su mismo permiso, y las
  columnas que añade van detrás de las de la tabla, solo si alguna fila las llena. Facturas la usa para no sumar dos veces
  un tique y su factura completa (INVOICE-F24).
- Cada tabla que descarga está enlazada a la tabla de servidor que enseña (`:table`): `useServerTable({ operation })` de
  `@erplora/ui` lleva su consulta de lista, la operación con su búsqueda, sus filtros y su orden, sin la página, y los
  parámetros propios de la pantalla (el periodo, un estado aparte) van en su opción `filters`. Una lista que se lee de
  otro modo (una lectura que toma `descending`, los eventos caídos, los borradores del correo) se enlaza con `listLink`
  (`base/frontend/lib/list-link.ts`). Lo exige `base/frontend/datatable-list-query.test.ts`.

- Las piezas que una app pone en la barra de toda tabla con su consulta de lista se declaran en su `LiveAppConfig`
  como sus paneles de Inicio: `table_tools = [TableTool(component="<Componente>", permission="<permiso>")]`
  (`base/table_tools.py`), con el componente en `apps/<app>/frontend/components/`. `base/spa.py` las da todas en
  `hub-home.table_tools`, y la carcasa (`frontend/main.ts`, `base/frontend/lib/table-tools.ts`) monta en cada tabla las de
  las apps encendidas para quien tiene su permiso, con las props `listQuery`, `title`, `filterColumns` y `filters`. La
  primera es «Analizar» de Informes (REPORTS-F09). «Descargar» de toda tabla es `base/frontend/lib/export-list.ts`.
- Importar (Productos, Categorías y Clientes) lee el fichero elegido, CSV o Excel, con `base/frontend/lib/table-file.ts`:
  la primera hoja de un Excel sale con las mismas filas que su CSV.

### La tarjeta de un QR (BASE-F141)

- `base.qr_card.page` (lectura, `GET /api/qr_cards/page`, servida como página con `framed_page`) y `base.qr_card.pdf`
  (lectura, `GET /api/qr_cards/pdf`) reciben `source`, la lectura de una app que da las tarjetas, por su nombre, y sus
  `params` en JSON; `base.qr_card.print` (acción, `POST /api/qr_cards/print`, permiso `printing.print`) recibe lo mismo y
  pide a Impresión, por su nombre (`printing.job.create`), un trabajo por tarjeta con el papel `qr_card` y la función
  Recibo; Impresión apagada o ausente es 409 `base.printing_off`, y sin impresora de esa función, 409
  `base.no_receipt_printer`, sin dejar nada en la cola. Las tres son de la pantalla (`not_for_models="system"`).
- Una fuente es toda lectura registrada cuya salida es `QrCardsOut` (`base/schemas/qr_cards.py`: `name`, el de la hoja
  y del PDF, y `cards`, una o más, cada una con `title`, `detail`, `scan` y `url`); otro nombre se rechaza como una
  fuente que la persona no puede usar (`base.qr_card_source_unknown`, 403), sin decir qué lecturas existen. La fuente
  corre con el contexto de quien pide: su permiso y sus rechazos llegan tal cual.
- La hoja es `base/templates/base/qr_cards.html`, con su aspecto dentro (`qr_cards.css`): de ella salen la página y el
  PDF (`live.pdf`). `cards_page` y `cards_file` (`base/queries/qr_cards.py`) y `send_cards` (`base/services/qr_cards.py`)
  sirven a la orden de una app que hace lo mismo para el asistente (`online_order.qr_code.pdf` y `.print`).
- En la interfaz, `base/frontend/components/QrCardsWindow.vue` (`source`, `params`, `title`, `testid`, `sheet`,
  `v-model:open` y el slot `actions`, con `PaperModal` de `@erplora/ui` y `PageFrame`) y `base/frontend/lib/qr-cards.ts`
  (`qrCardsAsked`, y `useQrCardsPdf` para el PDF desde la barra de una pantalla).
- Un QR nuevo es una lectura de su app con `output=QrCardsOut`, sin ruta y con el permiso de su
  pantalla, que da las tarjetas en el idioma de quien pide o rechaza con su motivo, y su pantalla abre `QrCardsWindow`
  con ella. Pruebas: `base/tests/test_qr_cards.py`, `base/tests/test_services_qr_cards.py`,
  `base/frontend/components/QrCardsWindow.test.ts` y `base/frontend/lib/qr-cards.test.ts`; la pantalla prueba solo que
  abre la ventana con su fuente.

### Operaciones y sus flujos

Cada operación de la plataforma, y la de otra app que pide un flujo de la plataforma, con los flujos que la usan; las que no
usa ningún flujo del Hub dicen quién las llama.

| Servicios | Flujos |
|---|---|
| `base.setup.status` | F01, F03, F04, F12, F103 |
| `base.health.list` | F02 |
| `base.widget.list` | F06, F07, F08 |
| `base.bell.counters` | F10, F117 |
| `base.notice.list` | F113, KITCHEN-F16 |
| `base.session.me` | F05, F13, F118 |
| `base.session.access` | F13 |
| `base.access.grantors` | F118 |
| `base.saas_pass.create` | F11 |
| `base.hub.state_apply` | ninguno: erplora.com, cada vez que cambia algo del negocio |
| `base.session.revoke` | ninguno: erplora.com, al cerrar las sesiones de una persona |
| `base.app.list` | F14–F17, F19, F20, F22, F26, F27 |
| `base.app.get` | F18, F21, F23, F24, F97 |
| `base.app.enable` | F18, F19, F24, F31, VERIFACTU-F01 |
| `base.app.retry` | F21 |
| `base.app.activation_settle` | ninguno: el worker, al terminar de preparar los datos de una app |
| `base.app.close_requires` | ninguno: `manage.py close_requires`, tras un despliegue que cambia lo que requiere una app |
| `base.app.disable` | F23, F25, VERIFACTU-F32 |
| `base.blueprint.list` | F29, F38, INVENTORY-F12, INVENTORY-F33 |
| `base.blueprint.inspect` | F30, F31, INVENTORY-F12, INVENTORY-F33 |
| `base.blueprint.import` | F31, F33, F38, F94, INVENTORY-F12, INVENTORY-F33 |
| `base.import.list` | F32, F33, F34, F38 |
| `base.import.detail` | F33, F34, F97 |
| `base.import.undo` | F34 |
| `base.blueprint.export` | F35, F36, INVENTORY-F33 |
| `base.dataset.list` | F36 |
| `base.hub.reset`, `base.hub.dumps`, `base.hub.dump_link` | F37 |
| `base.hub.reset_apply` | ninguno: el worker, al vaciar lo que pidió un restablecimiento |
| `base.system.cards` | F39 |
| `base.plan.usage` | F40, F77 |
| `base.assistant.usage` | F40, F104 |
| `base.system.status` | F41 |
| `base.event.list` | F42 |
| `base.failed_event.list` | F43 |
| `base.failed_event.retry` | F44 |
| `base.failed_event.retry_all` | F45 |
| `base.failed_event.discard` | F46 |
| `base.failed_event.detail` | F44, F46, F97 |
| `base.business.get` | F49, F50, F51, F134 |
| `base.business.logo_set`, `base.business.logo_remove` | F134 |
| `base.access.door` | F52, F55, F56, F57, F58, F59 |
| `base.hub_user.sync` | ninguno: erplora.com, al mandar las personas del negocio |
| `base.pin.set` | F54, F65 |
| `base.access.faces` | F60 |
| `base.device.current`, `base.device.mode_set` | F62 |
| `base.hub.register` | ninguno: erplora.com, al crear el negocio |
| `base.profile.get` | F54, F64, F65 |
| `base.profile.update`, `base.profile.preferences_set`, `base.profile.avatar_set`, `base.profile.avatar_remove` | F64 |
| `base.access.settings`, `base.access.settings_update` | F66, F67 |
| `base.device.list` | F68 |
| `base.device.rename` | F69 |
| `base.device.remove` | F70 |
| `base.device.detail` | F69, F70, F97 |
| `base.device.prune` | F71 |
| `base.file.list` | F72, F136, F142 |
| `base.file.upload`, `base.file.create_folder` | F73 |
| `base.file.read` | F74 |
| `base.file.recent` | F142 |
| `base.file.move`, `base.file.rename` | F75 |
| `base.file.delete` | F76 |
| `base.person.list` | F77, F80, F81, F119 |
| `base.person.detail` | F78, F79, F137 |
| `base.person.pin_remove` | F78 |
| `base.person.badge_set` | F79 |
| `base.person.badge_remove` | F137 |
| `base.role.list` | F82, F83, F127, F129, F130, F131 |
| `base.role.detail` | F82, F97, F128, F129, F130, F131 |
| `base.role.create` | F127 |
| `base.role.update` | F128, F131 |
| `base.role.delete` | F129 |
| `base.role.assign` | F130 |
| `base.record_field.entities`, `base.record_field.list`, `base.record_field.create`, `base.record_field.update`, `base.record_field.delete` | F145 |
| `base.record_field.detail`, `base.record_field.find` | F97, F145 |
| `base.record_field.values` | F35 |
| `base.role.find`, `base.role.person` | F128, F129, F130 |
| `base.approval.approvers`, `base.approval.approve`, `base.approval.spend` | F84 |
| `base.approval.list`, `base.approval.export` | F85 |
| `base.list.export` | F138 |
| `base.qr_card.page`, `base.qr_card.pdf`, `base.qr_card.print` | F141 |
| `base.api_key.create` | F86 |
| `base.api_key.rotate` | F87 |
| `base.api_key.revoke` | F88 |
| `base.api_key.detail` | F87, F88, F97 |
| `base.api_key.list` | F89 |
| `base.api_doc.get` | F90 |
| `base.api_doc.settings` | F90, F91 |
| `base.api_doc.settings_update` | F91 |
| `base.support_access.get`, `base.support_access.update` | F126 |
| `base.assistant.turn` | F93, F97, F101 |
| `base.assistant.browser_turn` | F144 |
| `base.assistant.find_tools`, `base.docs.search` | F93 |
| `base.assistant.report` | F105 |
| `base.support.report` | F108 |
| `base.support.messages`, `base.support.send`, `base.support.read`, `base.support.unread`, `base.support.attachment` | F135 |
| `base.support.receive` | F135: erplora.com, al contestar soporte |
| `base.hub.cancel` | ninguno: erplora.com, al eliminar un negocio o darlo de baja por impago |
| `base.hub.purge` | F109 |
| `base.help.get` | F115 |
| `base.release_note.list` | F116 |
| `base.hub.restore` | ninguno: erplora.com, al recuperar un negocio eliminado |
| `base.hub.dump_list` | ninguno: erplora.com, al enseñar las copias de un negocio |
| `base.hub.get` | ninguno: erplora.com, al esperar a que el negocio esté listo y al enseñar su estado |
| `base.usage.list` | ninguno: erplora.com, cada noche |
| `base.demo.create`, `base.demo.code_create` | ninguno: erplora.com, al crear una demo y entrar en ella |
| `base.demo.expire` | ninguno: el admin de Hubs y `manage.py demo_expire` |
| `base.demo.get` | ninguno: `manage.py demo_expire` |
| `base.demo.purge` | ninguno: el worker, al retirar una demo vencida |
| `base.catalog_image.search`, `base.catalog_image.get` | INVENTORY-F30, SERVICE-F34, COMBO-F14 |
| `control.hub.restore`, `control.hub.restore_aside`, `control.copy.recover` | F114 |
| `sale.sale.list` | F09 |
| `sale.sale.stats` | F119 |
| `inventory.product.export`, `inventory.category.export`, `customer.customer.export`, `invoice.invoice.export` | F112 |
| `base.hub_user.get` | F97, en las tarjetas de Personal y de la Bandeja de WhatsApp; F138, el filtro por persona de la Bandeja de correo |
| `base.location.list` | F93 |
| `base.hub.cut_finish` | ninguno: `manage.py cut_shared_hubs` y el migrador, al dar a un negocio su propia base de datos |
| `base.hub.by_slugs`, `base.hub.seed_local` | ninguno: `manage.py seed_local_hubs`, solo en desarrollo |
| `base.hub.platform_rename` | ninguno: `manage.py create_platform_hub --rename`, el nombre del negocio propio de ERPlora |

## Lo que queda fuera

- **Avisar por correo al dueño cuando debe ampliar (BASE-F40)**: el mercado lo da por supuesto, pero lo manda erplora.com
  (PLAN-SAAS §28) y lleva su flujo y su issue allí.
- **La cola de PgBouncer de cada negocio en CloudWatch**, hub#572.
- **Peticiones a `@erplora/ui`** que siguen abiertas: [`UI-REQUESTS.md`](UI-REQUESTS.md) (los iconos de documento de
  Archivos, los del cuadro del asistente y `useI18n` en el shell).

## Lo que NO hace, a propósito

- No inventa cifras: un panel o un paso que no se puede comprobar no sale o dice «No disponible».
- No guarda el tablero en el servidor: es de cada dispositivo.
- No enseña nunca a un cliente los ejemplos de la app Demo.
- Importar no trae personas, PIN, datos fiscales ni los ajustes del negocio; exportar no los lleva nunca, ni
  archivos ni imágenes.
- No guarda la conversación con soporte ni sus archivos, que son de erplora.com, ni la abre en una sesión de PIN, que no
  tiene una cuenta a la que responder (BASE-F135).
- No guarda los informes de «Reportar un problema» ni abre incidencias: los manda a erplora.com, que los envía al
  buzón de soporte con la cuenta y el negocio (BASE-F108). No acepta un informe desde una sesión de PIN, ni capturas
  adjuntas.
- No vende ni enseña importes: el precio y la compra de una app de pago son de la Tienda de erplora.com, y en la
  app instalada ni siquiera lleva a ella.
- No pregunta a erplora.com al abrir una app: usa lo último que erplora.com le pasó del negocio.
- No inventa cifras de uso: la CPU, la memoria y las conexiones no son de un negocio, así que Sistema no las enseña.
- No edita un aviso caído ni enseña lo que llevaba: se reenvía tal cual o se descarta, y el descartado se guarda.
- No cambia el nombre, el país, la zona horaria ni el idioma del negocio: los guarda erplora.com y el hub los
  recibe. Tampoco deja elegir la moneda: es la del país del negocio.
- No guarda un PIN ni el número de una placa: solo lo que permite comprobarlos, y nunca enseña el correo de nadie
  en las caras de una caja.
- No tiene contraseña propia: la cuenta es la de erplora.com; el PIN y la placa solo abren una caja en la que ya se
  entró con una cuenta.
- Archivos no enseña las carpetas que usan las apps para lo suyo (las imágenes de la web): las gestiona cada app; los
  registros del sistema están en «Sistema» › «Registros».
- Archivos no tiene papelera, no copia, no comparte por enlace ni busca en todas las carpetas a la vez; tampoco guarda
  programas ni archivos de más de 25 MB.
- No invita, no cambia el rol ni quita a nadie: es de erplora.com, que lleva las plazas del plan; el hub lo enseña y
  enlaza a «Miembros».
- No cambia, borra ni apaga un rol básico: son los de erplora.com, que se dan al invitar; cada app aporta lo que da a
  cada uno en ella y puede traer uno propio cuando su funcionalidad lo pida. Lo que un negocio quiere distinto lo hace
  en un rol propio, a partir de otro (BASE-F127); ninguno da ser el propietario.
- No enseña nunca el token entero de una llave después de crearla o rotarla, ni guarda el PIN de quien aprueba.
- El asistente no guarda la conversación en el servidor: vive en la pestaña de quien pregunta y se olvida al cerrar
  sesión o cambiar de usuario.
- El asistente no busca en Internet ni convierte divisas (llegan con la etapa ERP), y no hace nada que la persona no
  pueda hacer con sus botones, ni sin su «Ejecutar».
