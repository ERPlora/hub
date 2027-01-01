# Workbook — Impresión (app)
Prefijo: PRINTING
Alcance MVP: núcleo
Estado de la app: completa (2026-10-31)
Lo que no entra todavía: ver «Lo que queda fuera».

> Manual de usuario y especificación de la app `printing`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas). Los números de flujo no cambian ni se reutilizan, porque otras apps los
> citan (INVENTORY-F25 → PRINTING-F04 y F12).

## Para qué sirve y para quién

Impresión es donde das de alta las impresoras del negocio, dices qué sale por cada una (tiques, comandas de cocina y
barra, etiquetas) y ves si el papel está saliendo. El papel lo saca la app de ERPlora del dispositivo que está junto a
la impresora; si algo no sale, la cola lo dice y te deja reintentarlo o cancelarlo.

### En detalle

Impresión es donde el negocio **da de alta sus impresoras, dice qué sale por cada una y ve si el
papel está saliendo**. Cada impresora tiene un nombre («Caja», «Cocina»), su conexión (red, USB,
Bluetooth o la impresora del sistema), su ancho de papel (58 u 80 mm) y su **función**: tiques,
cocina, barra o etiquetas. Las demás apps (Ventas al cobrar, Caja al cerrar el turno, Inventario para
las etiquetas) **piden** sus impresiones a Impresión, que las pone en la **cola de impresión** del
negocio; el dispositivo con la app de ERPlora instalada junto a la impresora las saca en papel y
confirma. Solo imprimen los **dispositivos dados de alta** con sus impresoras: una sesión de cualquier otro
dispositivo no se lleva el papel de nadie. Si algo no sale, la cola lo dice y deja reintentarlo o cancelarlo.

### Quién la usa y qué hace cada uno

- El **propietario** y el **administrador**: todo; además reintentan y cancelan trabajos atascados.
- El **responsable**: da de alta y cambia impresoras, los dispositivos que imprimen y los ajustes, y pide
  impresiones.
- El **empleado**: no abre sus pantallas (por su dirección, «Sin acceso» (BASE-F118)); pide impresiones desde donde trabaja (un tique en el TPV).

Sirve igual a la peluquería y al restaurante: los dos imprimen el tique y las etiquetas; la comanda de
cocina y barra es solo del restaurante.

Impresión **no compone** lo que se imprime (el tique es de Ventas, la factura de Facturación, el
informe del turno de Caja, la etiqueta de Inventario) y **no habla con la impresora**: lo hace la app
del dispositivo. Un navegador no llega a las impresoras: desde él se imprime a través del dispositivo dado de alta,
y la app solo hace falta en el que está junto a las impresoras.

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó.

- [Square — impresoras de recibos, pedidos y etiquetas](https://squareup.com/help/us/en/article/5530-set-up-a-printer):
  cada impresora se da de alta en el punto de venta con su nombre, su conexión y lo que imprime
  (recibos, tiques de cocina, etiquetas); una prueba de impresión por impresora.
- [Toast — impresión y estaciones de cocina](https://doc.toasttab.com/doc/platformguide/platformKDSWorkflowUsingCourses.html):
  cada documento sale por la impresora de su estación; la comanda no se desvía a la de tiques.
- [Toast — modo sin conexión](https://doc.toasttab.com/doc/platformguide/platformOfflineMode.html) y
  [Square — modo sin conexión](https://squareup.com/help/es/es/article/7777-process-card-payments-with-offline-mode):
  un trabajo que no puede salir **espera** y se avisa; recuperarlo no lo duplica.
- Epson TM y Star (manuales de las térmicas de 58 y 80 mm): el ancho del papel es de cada
  impresora, no del negocio.
- [escpos-printer-db](https://github.com/receipt-print-hq/escpos-printer-db), la base de perfiles de python-escpos y
  escpos-php: cada impresora tiene su perfil (cómo dibuja una imagen, qué juegos de caracteres tiene y con qué número
  de tabla); los números de tabla de fábrica de Impresión son los de sus perfiles genéricos.
- Lightspeed y Odoo TPV: la cola de impresión con reintento y el «abrir cajón al cobrar» por la
  impresora de tiques.
- [AEAT — SIF y VERI*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu.html):
  el tique lleva el QR de cotejo y la reimpresión es copia («DUPLICADO»); la cuenta de la mesa no
  lleva número, QR ni pago, y avisa de que no es factura. Lo pone quien compone el documento.

## Antes de empezar

- **Encender Impresión** en el negocio. No necesita ninguna otra app.
- **La app de ERPlora instalada** en el dispositivo que está junto a la impresora (en su red, con su
  cable USB o emparejado por Bluetooth). Ese dispositivo saca el papel de la cola; desde un navegador
  no se llega a las impresoras. Los demás dispositivos, como los móviles de los camareros, no necesitan la app:
  entran por el navegador y lo que piden sale por las impresoras a través de él.
- Una **impresora térmica** (ESC/POS) para tiques, comandas y etiquetas, encendida; para A4 (una
  factura completa), la impresora del sistema del ordenador.

Configuración inicial, paso a paso:

1. Abre **Impresión → Impresoras** y pulsa «Añadir impresora». Escribe su nombre, elige la conexión,
   escribe su dirección (la IP de su hoja de configuración, la MAC de Bluetooth o el nombre de la cola
   USB), el ancho de papel y su función (PRINTING-F03, PRINTING-F04).
2. En el dispositivo que está junto a la impresora, abre **Impresión → Dispositivos**, pulsa «Imprimir
   desde este dispositivo», ponle nombre y marca las impresoras a las que llega (PRINTING-F18). Hasta que
   llegue a una impresora de recibos, el Inicio te lo recuerda con «Configura la impresora» (PRINTING-F01).
3. Pulsa «Probar» en la fila de la impresora y comprueba que sale la hoja de prueba (PRINTING-F05).
4. En **Impresión → Ajustes** decide si el tique sale solo al cobrar, si se abre el cajón con él,
   cuántas copias y, si tienes varias impresoras con la misma función, cuál es la de cada una
   (PRINTING-F06).
5. La cabecera y el pie del tique se escriben en los ajustes de Ventas, no aquí.
6. Cobra una venta de prueba y comprueba en **Impresión → Cola** que el trabajo sale y queda «Impreso»
   (PRINTING-F07, PRINTING-F01).

## Pantallas

Cuatro pestañas abajo, las mismas que el menú: **Impresoras**, **Dispositivos**, **Cola** y **Ajustes**.

### Impresoras
Aquí ves de un vistazo si el papel sale. Arriba, una tarjeta por función (Recibo, Cocina, Barra, Etiqueta) dice si
tiene impresora y dispositivo, cuánto espera en cola y por qué impresora sale. Debajo están tus impresoras, con su
conexión, su papel y su estado. Con «Añadir impresora» das de alta una por su dirección, o con «Buscar impresoras» la
encuentras en la red; una impresora de red recién sacada de la caja la pones en automático desde esa búsqueda, con
«Configurar mi impresora de red». En cada fila, «Probar» saca una hoja de prueba y «Probar el cajón» abre el cajón
conectado a ella.

#### Detalle
Menú **Impresión → Impresoras**. Título «Impresión». Dos zonas, en este orden:

- **Cola de impresión**: una tarjeta por cada función que tenga alguna impresora o trabajos
  esperando (un negocio nuevo no ve ninguna), con su nombre («Recibo», «Cocina», «Barra»,
  «Etiqueta»), su estado («Listo», «En cola, sin impresora», «Sin dispositivo», «Dispositivo apagado», «Sesión
  cerrada», «Con errores»), «En cola: N · el más
  antiguo lleva 3 min» o «Nada en cola», los fallidos («Fallidos: N»), los que nadie sabe si salieron
  («Desconocidos: N»; la tarjeta sale aunque solo tenga esos) y por qué impresora sale ahora:
  «Imprime en: Caja.» (la elegida en los ajustes o, si no, la primera activa con esa función). Si
  tiene trabajos en cola que ningún dispositivo dado de alta puede sacar, sale «Sin dispositivo» con
  «Ningún dispositivo dado de alta lo imprime: dalo de alta en Dispositivos.». Si el dispositivo está dado de alta
  pero lleva 90 s sin dar señales y algún trabajo espera ya un minuto, sale «Dispositivo apagado» con «El dispositivo
  que lo imprime no responde: enciéndelo y abre en él la app de ERPlora.»; si no está apagado sino que perdió la
  sesión porque alguien entró en otro dispositivo y el plan no cubre más a la vez, sale «Sesión cerrada» con «El
  dispositivo que lo imprime perdió la sesión al entrar alguien en otro: tu plan no cubre más dispositivos a la vez.
  Vuelve a entrar en él, o amplía los dispositivos de tu plan.». Si el dispositivo está encendido pero la impresora
  no contesta (apagada o fuera de la red) y algún trabajo espera ya un minuto, sale «Con errores» con lo que dijo el
  dispositivo: «La impresora no contesta. Comprueba que está encendida y conectada.». Una
  función con trabajos esperando más de un minuto y sin ninguna impresora activa saca el aviso naranja
  «3 trabajos de impresión de Cocina llevan 3 min esperando. Ninguna impresora activa tiene esta
  función: añade una abajo o dale esta función a una de ellas.» («1 trabajo … lleva …» si es uno). Con
  todo vacío (también sin ninguno desconocido): «Todo al día: no hay nada en cola.». Error de lectura: «No se pudo
  leer la cola de impresión.» con «Reintentar».
- **Impresoras**: la tabla con Nombre, Función, Conexión, Dirección, Papel, Estado y Activa (en el móvil, lo que no
  cabe sale al abrir la fila; el estado es lo último que sale de la tabla). El estado es «Lista», «Esperando»
  (tiene trabajos que no salen desde hace más de un minuto), «Con errores» (el último intento falló: debajo, «Último error: …», dicho como en PRINTING-F19) o
  «Inactiva». Por fila:
  «Editar», «Probar», «Probar el cajón» (no en la impresora del sistema, que no tiene cajón) y
  «Desactivar»/«Activar»; «Probar» y «Probar el cajón», solo en una activa. En la barra de la tabla, «Añadir impresora»
  (el «+») y, a su lado, la lupa «Buscar impresoras» (PRINTING-F02), cada uno solo con su icono. Vacía: «Todavía no hay
  impresoras. Añade la de tu caja con su dirección.». Una nota recuerda que el papel lo saca la app de
  ERPlora del dispositivo que está junto a la impresora; en un navegador añade «un navegador no llega a
  las impresoras», y dentro de la app no habla de navegadores.

La ventana **Nueva impresora / Editar impresora** tiene «Nombre», «Conexión» («Red», «USB», «Bluetooth»,
«Impresora del sistema (A4)»), «Dirección IP o nombre» y «Puerto» (red; 9100 de fábrica), «MAC de
Bluetooth» (Bluetooth), «Nombre de la cola USB» (USB), «Ancho de papel» (80 mm o 58 mm; no en la del
sistema; debajo, «Se guarda con la impresora: la app de ERPlora ajusta cada línea al papel (58 mm: 32 caracteres,
80 mm: 48).»), «Corte automático» (no en la del sistema), «Función» y «Activa», con «Guardar» y «Cancelar». Al
final, plegada, la sección «Avanzado» (no en la del sistema) con «Solo si el papel sale mal como imagen: imprime la
prueba por letras y elige la línea que muestra bien el €.», el botón «Imprimir la prueba por letras» (al editar una
impresora ya guardada; en una nueva, «Guarda la impresora para imprimir la prueba por letras.») y los campos del
perfil de impresión: «Modo de impresión», «Orden gráfica», «Juego de caracteres» y «Tabla de caracteres» (vacía:
ninguna). Un rechazo de uno de esos campos despliega la sección.

La ventana **Buscar impresoras** lista lo que encuentra la app del dispositivo (nombre, conexión y
dirección), cada una con «Añadir» o «Ya añadida», con «Buscar otra vez», «Añadir por su dirección» y
«Cerrar»; mientras busca, «Buscando impresoras…». Dentro de la app, si sabe configurar alguna marca de impresora de
red, lleva además «Configurar mi impresora de red» (PRINTING-F25).

La ventana **Configurar mi impresora de red** tiene «Marca» (las que sabe configurar la app; hoy, Iggual y Xprinter,
que se enchufan al router, e Iggual WiFi y Epson WiFi, que se ponen en la WiFi del negocio: PRINTING-F27 y
PRINTING-F28). Con una marca de cable, lista las impresoras de esa marca que contestan, también una nueva en su dirección de fábrica: «Iggual · 192.168.1.100» y debajo
«Dirección fija · MAC …» o «Dirección automática · MAC …», cada una con «Configurar» (la de dirección fija), «Añadir»
(la que ya está en automático) o «Ya añadida» (el negocio ya tiene una impresora en esa dirección). Mientras busca,
«Buscando impresoras Iggual…»; mientras configura una, «Poniendo la impresora en automático… tarda unos segundos.», y
la ventana no se cierra hasta que acaba. Abajo, «Buscar otra vez» y «Cerrar».

Quien no puede cambiar impresoras no ve «Buscar impresoras», «Añadir impresora», «Editar» ni
«Desactivar»; quien no puede imprimir no ve «Probar», «Probar el cajón» ni «Imprimir la prueba por letras».

### Dispositivos
Aquí das de alta los dispositivos que sacan el papel: el que está junto a las impresoras, con la app de ERPlora
abierta. Solo imprimen los dispositivos de esta lista, con la sesión de cualquiera. Desde ese dispositivo, «Imprimir
desde este dispositivo» lo da de alta con las impresoras a las que llega; la lista dice cuándo se vio cada uno por
última vez, y en cada fila puedes cambiarlo o retirarlo.

#### Detalle
Menú **Impresión → Dispositivos**. Título «Dispositivos que imprimen». Debajo, una nota sobre el dispositivo en el que se mira: «Este dispositivo imprime para: Caja,
Cocina.» (en verde); si no está dado de alta, a quien gestiona las impresoras «Este dispositivo todavía no imprime:
«Imprimir desde este dispositivo» lo da de alta con las impresoras a las que llega.» y al resto «Este dispositivo no
imprime aquí: quien gestiona las impresoras lo da de alta desde él.». En un navegador, a todos y en azul: «Desde el
navegador se imprime a través del dispositivo dado de alta: lo que pides sale por la impresora de su función. La app
de ERPlora solo hace falta en el dispositivo que está junto a las impresoras: instálala allí y dalo de alta desde la
app, en Impresión → Dispositivos.», con un botón por sistema para descargarla debajo, como en PRINTING-F21.

La tabla, por nombre (en el móvil, lo que no cabe sale al abrir la fila): Nombre (con «Este dispositivo» en el suyo, y «Sesión cerrada» en el
que perdió la sesión porque alguien entró en otro dispositivo y el plan no cubre más a la vez), Impresoras (una
inactiva, «Cocina (inactiva)»), Visto por última vez («hace 3 min» o «Nunca») y Dado de alta por. Por cada uno con la
sesión cerrada, encima de la tabla y en ámbar: ««Tableta barra» no imprime: perdió la sesión al entrar alguien en otro
dispositivo.» con «Tu plan no cubre más dispositivos a la vez: vuelve a entrar en él, o amplía los dispositivos de tu
plan.»; deja de salir en cuanto alguien vuelve a entrar en él. Quien gestiona
las impresoras ve arriba «Imprimir desde este dispositivo» (solo dentro de la app y si este no está dado de alta) y en
cada fila «Editar» y «Retirar». Vacía: «Todavía no imprime ningún dispositivo. Da de alta el que está junto a las
impresoras desde ese dispositivo.». Error al cargar: «No se pudieron cargar los dispositivos.» con «Reintentar».

La ventana **Imprimir desde este dispositivo / Editar dispositivo** explica «Solo imprimen los dispositivos dados
de alta aquí, con la sesión de cualquiera. Elige las impresoras a las que llega este dispositivo: en su red, por
su cable o emparejadas por Bluetooth.» y tiene «Nombre del dispositivo» y «Impresoras a las que llega» (una
casilla por impresora activa, «Caja · Recibo»), con «Guardar» y «Cancelar». Sin nombre: «Escribe su nombre.»; sin
impresoras: «Elige las impresoras a las que llega este dispositivo.»; sin ninguna impresora activa: «Todavía no
hay ninguna impresora activa: añade una antes en Impresoras.». «Retirar» pregunta «¿Retirar …?», con el nombre del
dispositivo, y lo explica con «No imprimirá nada más; lo que estuviera imprimiendo queda «Desconocido» para que
revises el papel. Para imprimir otra vez desde él, dalo de alta de nuevo desde él.», «Sí, retirar» y «Volver».

### Cola
La cola es cada trabajo de impresión que se ha pedido, del más reciente al más antiguo, con su documento, su
impresora y su estado: Pendiente, Enviado, Impreso, Fallido, Desconocido o Cancelado. Fíltrala por estado, función o
impresora, o busca por número de documento. Un trabajo atascado se vuelve a mandar con «Reintentar» o se retira con
«Cancelar»; uno «Desconocido» (la impresora se cortó a medias y no se sabe si salió el papel) espera a que alguien
mire el papel y elija una de las dos.

#### Detalle
Menú **Impresión → Cola**. Título «Cola de impresión». La tabla de trabajos, del más reciente al más
antiguo, 50 por página: Documento («Recibo T-000123», o «Recibo · 14/10/26 23:05» si no trae número),
Función, Impresora, Estado («Pendiente», «Enviado», «Impreso», «Fallido», «Desconocido: revisa el papel»,
«Cancelado»), Intentos, Pedido el
y Detalle («Último error: …», «El dispositivo no contestó», «Cancelado por Ana · Motivo: …», «Reenviado
por Ana»); en el móvil se ven el documento y su estado, y lo demás sale al abrir la fila, cada dato con su nombre
delante («Pedido el 23 dic 2026, 21:04», «Función Recibo», «Intentos 1»); con más sitio, lo primero que vuelve a la
tabla es cuándo se pidió. Filtros por estado,
función e impresora (el de estado ofrece también «Desconocido: revisa el papel»), y buscador por número de
documento. Si la lista tiene algún trabajo «Desconocido», un aviso encima dice «No se sabe si salió: mira la
impresora y reinténtalo o cancélalo.». Quien puede
gestionar la cola ve en cada fila «Reintentar» y «Cancelar» en un trabajo en cola, fallido, desconocido, o enviado y
sin respuesta pasado su plazo; «Cancelar» abre una ventana con «Motivo (opcional)», «Sí, cancelar» y
«Volver». Vacía: «No hay trabajos de impresión.». Error al cargar: el mensaje con «Reintentar».

### Ajustes
Aquí decides cómo imprime el negocio: si el tique sale solo al cobrar, si se abre el cajón con él, cuántas copias
salen, si el tique, la cuenta y la factura llevan el logo del negocio, si los dispositivos sin impresora propia
pueden imprimir la cuenta y el tique y, si tienes varias impresoras con la misma función, por cuál sale cada cosa. El encabezado y el pie del tique
se escriben en los ajustes de Ventas: la nota de esta pantalla te lleva allí.

#### Detalle
Menú **Impresión → Ajustes**. Una tarjeta «Ajustes del tique» con «Imprimir tique al cobrar», «Abrir cajón al
cobrar», «Imprimir el logo» («En el tique, la cuenta de la mesa y la factura; nunca en las comandas. El logo se sube
en Ajustes › Negocio.»), «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique» («Apagado, solo los imprime un dispositivo dado de
alta con su propia impresora de tiques. La comanda sale siempre.») y «Copias del tique» (1, 2 o 3); otra «Impresora de cada función» con un desplegable por
función («Recibo», «Cocina», «Barra», «Etiqueta»): «La primera activa con esa función» o una de sus
impresoras activas; la elegida que después se desactivó sigue nombrada, «Cocina (inactiva)», y dice debajo
«Está inactiva: mientras tanto, sale por la primera activa con esa función.». La nota «El encabezado y el pie del tique forman parte de los ajustes de Ventas,
que es de donde sale el tique.» con el enlace «Abrir los ajustes del tique» (si Ventas está encendida). «Guardar ajustes» guarda lo que
cambió y dice «Ajustes guardados.». Quien no puede cambiarlos no los abre:
por su dirección, «Sin acceso» (BASE-F118). Cargando: «Cargando ajustes…». Error: «No se pudieron cargar los
ajustes.» con «Reintentar»; al guardar, «No se pudieron guardar los ajustes.» con el motivo, también
debajo de la función cuya impresora rechaza (PRINTING-F06).

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» (en Ajustes, «Cargando ajustes…») mientras llega el primer resultado. |
| Vacío | Impresoras: «Todavía no hay impresoras. Añade la de tu caja con su dirección.»; Dispositivos: «Todavía no imprime ningún dispositivo. Da de alta el que está junto a las impresoras desde ese dispositivo.»; Cola: «No hay trabajos de impresión.»; el estado de la impresión, «Todo al día: no hay nada en cola.». |
| Error | El aviso de su pantalla con «Reintentar»; un rechazo de una acción sale en su ventana, junto a su campo, o en un aviso. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26) |
| Sin permiso | No aparece lo que no puede hacer (en Dispositivos, ni «Imprimir desde este dispositivo», ni «Editar», ni «Retirar»); los ajustes, por su dirección, «Sin acceso» (BASE-F118). |

## Cambios sin guardar en Android

En «Imprimir desde este dispositivo», «Editar dispositivo», «Nueva impresora» y «Editar impresora», el botón atrás
del móvil pregunta «¿Descartar los cambios?» cuando hay algo escrito o elegido sin guardar: «Seguir editando»
conserva lo tecleado y «Descartar cambios» cierra la ventana sin guardarlo. Con la ventana como se abrió, atrás la
cierra sin preguntar (BASE-F05).

## Flujos

| ID | Flujo | Vertical | Estado |
|---|---|---|---|
| PRINTING-F01 | Ver cómo va la impresión | común | hecho |
| PRINTING-F02 | Encontrar una impresora de la red sin escribir su dirección | común | parcial — falta probar en un dispositivo la búsqueda en una red sin salida a internet |
| PRINTING-F03 | Añadir una impresora por su dirección | común | hecho |
| PRINTING-F04 | Asignar qué sale por cada impresora | común | hecho |
| PRINTING-F05 | Hacer una prueba de impresión | común | hecho |
| PRINTING-F06 | Elegir cómo imprime el negocio | común | hecho |
| PRINTING-F07 | Imprimir el tique al cobrar | común | hecho |
| PRINTING-F08 | Reimprimir un tique o una factura | común | hecho |
| PRINTING-F09 | Imprimir la cuenta de la mesa | restaurante | hecho |
| PRINTING-F10 | Imprimir la comanda en cocina y barra | restaurante | hecho |
| PRINTING-F11 | Reimprimir una comanda | restaurante | hecho |
| PRINTING-F12 | Imprimir la etiqueta de un código de barras | común | hecho |
| PRINTING-F13 | Abrir el cajón al cobrar | común | hecho |
| PRINTING-F14 | Sacar del atasco un trabajo de impresión | común | hecho |
| PRINTING-F15 | Ir al texto del tique, que se escribe en Ventas | común | hecho |
| PRINTING-F16 | Mandar imprimir desde el asistente | común | hecho |
| PRINTING-F17 | Imprimir el cierre de caja | común | hecho |
| PRINTING-F18 | Sacar el papel: el dispositivo recoge y confirma los trabajos | común | hecho |
| PRINTING-F19 | Ver el estado de una impresora | común | hecho |
| PRINTING-F20 | Cuánto tiempo guarda el hub los trabajos de impresión | común | hecho |
| PRINTING-F21 | Ver en Sistema quién imprime y dónde bajar la app de ERPlora | común | hecho |
| PRINTING-F22 | Sacar el tique y abrir el cajón en la caja que cobra | común | hecho |
| PRINTING-F23 | Probar el cajón de una impresora | común | hecho |
| PRINTING-F24 | El logo del negocio sale en el tique, la cuenta y la factura | común | hecho |
| PRINTING-F25 | Poner en automático una impresora de red recién sacada de la caja | común | hecho |
| PRINTING-F26 | Dejar la cuenta y el tique a la caja principal | común | hecho |
| PRINTING-F27 | Poner en marcha una impresora WiFi recién sacada de la caja | común | parcial — falta probar con una impresora una clave de WiFi equivocada, la foto de su hoja, otras unidades y otra familia |
| PRINTING-F28 | Poner en marcha una impresora Epson WiFi recién sacada de la caja | común | no hecho — hecho según la documentación de Epson, falta probarlo con una impresora |

### PRINTING-F01 Ver cómo va la impresión
Estado: hecho
Actor: administrador, responsable; el empleado, solo en el Inicio
Pantalla: Inicio, Impresoras, Cola
Pasos:
1. En el **Inicio**, mientras ningún dispositivo dado de alta llega a una impresora de recibos activa,
   «Termina de configurar tu negocio» trae «Configura la impresora» («Da de alta el dispositivo que
   imprime los tiques de tus clientes, para que la primera venta salga en papel.»), «Recomendado», a
   quien gestiona las impresoras. «Configurar» lleva a **Impresión → Dispositivos**; el
   paso queda «Hecho» en cuanto ese dispositivo está dado de alta, encendido o no.
2. Si una función tiene trabajos que llevan un minuto o más en cola y nada los saca (ningún dispositivo dado de alta
   llega a su impresora, o esperan impresora y ninguno llega a una de su función, o el que llega lleva 90 s sin dar
   señales: está apagado o sin la app de ERPlora abierta; o el dispositivo está encendido pero su impresora no
   contesta: está apagada o fuera de la red), la campana de todos
   los que ven Impresión enseña una fila por función: «Nadie está imprimiendo «Recibo»» (o «Cocina», «Barra»,
   «Etiqueta») con cuántos esperan, urgente para «Cocina» y «Barra» (un pedido que no sale en papel es un plato o
   una bebida que nadie prepara) y de atención para «Recibo» y «Etiqueta», con «No saldrán hasta que un dispositivo
   con la app de ERPlora abierta pueda imprimirlos.» o, si el dispositivo está encendido pero la impresora no contesta,
   con lo que dijo el dispositivo («La impresora no contesta. Comprueba que está encendida y conectada.»), lo mismo que
   la tarjeta de esa función. «Ver las impresoras» abre **Impresión → Impresoras**, donde la
   tarjeta de esa
   función dice por qué: «Sin dispositivo» y «Ningún dispositivo dado de alta lo imprime: dalo de alta en
   Dispositivos.», «Dispositivo apagado» y «El dispositivo que lo imprime no responde: enciéndelo y abre en él
   la app de ERPlora.», «Sesión cerrada» y «El dispositivo que lo imprime perdió la sesión al entrar alguien en otro:
   tu plan no cubre más dispositivos a la vez. Vuelve a entrar en él, o amplía los dispositivos de tu plan.» cuando
   no está apagado sino que su sesión se cerró porque alguien entró en otro dispositivo y el plan no cubre más a la
   vez (el Gratis cubre uno), «Con errores» y lo que dijo el dispositivo («La impresora no contesta. Comprueba que
   está encendida y conectada.») cuando el dispositivo está encendido pero la impresora no contesta, o «En cola, sin
   impresora» si no tiene ninguna impresora activa. Mientras el dispositivo vuelve a intentarlo con la impresora aún
   apagada, la fila sigue: no aparece y desaparece a cada intento.
3. Si un trabajo de una función queda «Desconocido» (la impresora se cortó a medias, o el dispositivo no contestó a
   tiempo, y nadie sabe si salió el papel), la campana de todos los que ven Impresión enseña una fila por función:
   «Revisa el papel de «Cocina»» (o «Recibo», «Barra», «Etiqueta») con cuántos, urgente para «Cocina» y «Barra» (una
   comanda que no salió es un plato que nadie prepara) y de atención para «Recibo» y «Etiqueta», con «No se sabe si
   salió: mira la impresora y, en la cola, vuelve a imprimirlo o descártalo.». «Ver la cola» abre **Impresión →
   Cola**, donde se decide. La fila se va sola en cuanto ninguno de esa función sigue «Desconocido»: se reimprime, se
   cancela o el dispositivo confirma tarde que sí salió. Si una comanda de «Cocina» o de «Barra» agota sus intentos (la
   impresora siguió sin contestar) y queda «Fallido», la campana enseña «Falló la impresión en «Cocina»» (o «Barra»)
   con cuántos, urgente, con «No saldrá solo: vuelve a imprimirlo o descártalo en la cola.» y «Ver la cola»; la fila se
   va sola en cuanto ninguno sigue «Fallido»: se reimprime o se cancela.
4. Abre **Impresión → Impresoras**: las tarjetas de función dicen si cada una tiene impresora y cuál
   la imprime, cuánto espera y desde cuándo.
5. Abre **Impresión → Cola** para ver cada trabajo con su estado, sus intentos y su último error.
6. Si una función sale «En cola, sin impresora» o hay un aviso naranja, el papel no está saliendo: dale esa
   función a una impresora en **Impresión → Impresoras** o saca el trabajo del atasco en **Impresión → Cola**.
Entra: la cola, las impresoras y los dispositivos del negocio.
Sale: nada guardado. Lo que depende del reloj (cuánto lleva esperando, el aviso naranja, «Esperando»,
«Dispositivo apagado» o «Sesión cerrada» en la tarjeta de la función y un enviado que no contestó a tiempo) se recalcula solo cada
30 s, sin esperar a otro cambio ni recargar; «Todo al
día» exige que no haya nada en cola, enviado sin confirmar, fallido ni desconocido. Las pantallas se refrescan solas al encolarse, enviarse, imprimirse, fallar,
reintentarse o cancelarse un trabajo. El paso del Inicio y las filas de la campana cambian solos, sin
recargar, al encolarse, fallar o cancelarse un trabajo (las filas de la campana, también al imprimirse o quedar
«Desconocido»: con una impresora que no contestaba, eso cambia lo que espera), al darse de alta, cambiarse o retirarse
un dispositivo y al cambiar una impresora; las de «Revisa el papel», al quedar un trabajo «Desconocido» y al
reimprimirse, cancelarse, confirmarse tarde u olvidarse (PRINTING-F20); lo que mueve el reloj (un trabajo que cumple el minuto, un dispositivo
que deja de dar señales o vuelve) lo recogen solas cada 30 s la campana y la tarjeta de la
función mientras hay algo en cola (una lectura que falla deja lo último). La fila se va sola
cuando un dispositivo encendido puede sacar lo que espera por una impresora que contesta (la impresora vuelve a
imprimir) o la cola de esa función se vacía (no hay «marcar como leído»).
Si falla: «No se pudo leer la cola de impresión.» con «Reintentar»; no se pinta «Todo al día» cuando
la lectura falla. Un dispositivo dado de alta pero apagado sí hace sonar la campana, pasado el minuto: el paso
del Inicio sigue «Hecho» (dado de alta basta), pero nadie está imprimiendo. Un trabajo que lleva menos de un
minuto no la hace sonar (un dispositivo que se reinicia no es una alarma). Lo mismo con el dispositivo encendido y su
impresora apagada: la app de ERPlora dice que no contesta, el trabajo vuelve a la cola y, pasado el minuto, suena
la misma fila, urgente para «Cocina» y «Barra».
Implicados: PRINTING-F14, PRINTING-F18, CASH_REGISTER-F08, BASE-F01, BASE-F57

### PRINTING-F02 Encontrar una impresora de la red sin escribir su dirección
Estado: parcial — la búsqueda está en Impresoras y la hace la app de ERPlora del dispositivo para el
negocio que se abre desde ella en erplora.com; desde la versión 1.1.34 de la app, también en una red sin salida a
internet (recorre la red de su wifi o de su cable). Falta probarlo en un dispositivo, con una impresora de verdad,
en una red así
Actor: administrador, responsable
Pantalla: Impresoras
Pasos:
1. En **Impresión → Impresoras**, pulsa la lupa «Buscar impresoras», al lado del «+» en la barra de la tabla.
2. La app del dispositivo busca en la red (en el móvil, también las Bluetooth emparejadas; en el
   ordenador, sus colas USB) y lista lo que encuentra: nombre, conexión y dirección. La que no da un nombre
   propio sale con uno en el idioma de quien mira, como «Impresora de red (192.168.1.50)». Las que el negocio
   ya tiene dicen «Ya añadida»; las impresoras de oficina (A4) no se ofrecen.
3. Pulsa «Añadir» en la que quieras: se abre «Nueva impresora» con su nombre, conexión, dirección y
   papel ya puestos; elige su «Función» y pulsa «Guardar» (PRINTING-F03).
4. Si no aparece, «Buscar otra vez» o «Añadir por su dirección»; si es una impresora de red recién sacada de la caja,
   «Configurar mi impresora de red» (PRINTING-F25).
Entra: lo que encuentra la app del dispositivo.
Sale: la impresora dada de alta en el negocio, como en PRINTING-F03.
Si falla: desde un navegador, «Desde el navegador no se puede buscar impresoras: añádela por su
dirección.»; sin permiso para la red local, «La app no tiene permiso para buscar en la red local: dáselo
en los ajustes del dispositivo y vuelve a buscar.» (nunca una lista vacía); con la app sin vincular, «Esta
app no está vinculada a este negocio: ábrelo desde la app para buscar sus impresoras.»; si la búsqueda
falla, «No se pudo buscar impresoras.»; sin resultados, «No se ha encontrado ninguna impresora. Comprueba
que está encendida y en la misma red, o añádela por su dirección.».
Implicados: PRINTING-F03, PRINTING-F25

### PRINTING-F03 Añadir una impresora por su dirección
Estado: hecho
Actor: administrador, responsable
Pantalla: Impresoras
Pasos:
1. Pulsa «Añadir impresora», el «+» de la barra de la tabla. A su lado, la lupa «Buscar impresoras» encuentra en la red
   una impresora sin escribir su dirección.
2. Escribe el «Nombre» («Caja», «Cocina»), elige la «Conexión» y escribe su dirección: la IP (o el
   nombre en la red) y el puerto para una de red (la IP sale en la hoja de configuración que imprime
   la impresora al encenderla con el botón de avance (FEED) pulsado, que se suelta en cuanto empieza a imprimir); la
   MAC para una Bluetooth emparejada; el
   nombre de la cola del sistema para una USB. La «Impresora del sistema (A4)» no lleva dirección: es
   la del ordenador.
3. Elige el «Ancho de papel» y la «Función», y pulsa «Guardar».
4. Sale «Impresora añadida» y aparece en la tabla.
5. La impresora guarda además su **perfil de impresión**, con el que la app del dispositivo compone el papel:
   - el «Modo de impresión»: «Gráfico» (la app manda el papel como una imagen) o «Texto» (manda el texto con el
     juego de caracteres de la impresora);
   - la «Orden gráfica» del modo gráfico: «Raster (GS v 0)», «Gráficos (GS ( L)» o «Columnas (ESC *)»;
   - el «Juego de caracteres» del texto: CP437, CP850, CP852, CP858, CP1252 o UTF-8;
   - la «Tabla de caracteres» que la app elige en la impresora antes del texto (de 0 a 255), o ninguna;
   - y el «Corte automático» del papel al terminar.

   Toda impresora, también las que ya estaban dadas de alta, imprime de fábrica el papel como una imagen (gráfico
   con Raster, CP858, la tabla 19 y corte): salen todas las letras y no hay que elegir modo ni juego de caracteres.
   El modo texto, con su juego de caracteres y su tabla, queda como opción avanzada para una impresora que no
   imprime bien las imágenes: en la ventana de la impresora, el «Corte automático» está a la vista y lo demás va
   plegado en «Avanzado». Si se elige otro juego de caracteres sin decir la tabla, se pone la genérica de ese
   juego: CP437 → 0, CP850 → 2, CP852 → 18, CP858 → 19, CP1252 → 16 y UTF-8 → ninguna. La tabla se puede cambiar,
   porque cada firmware numera las suyas a su manera. El perfil se cambia como el resto de la impresora, también
   pidiéndoselo al asistente («pon la impresora de cocina en modo texto»); al cambiarlo, lo que no se dice se queda
   como estaba. La impresora del sistema lo guarda pero no lo usa: imprime páginas A4 por el diálogo del
   ordenador.
Entra: el nombre, la conexión, la dirección, el papel, la función y, si se da, el perfil de impresión.
Sale: la impresora del negocio (avisa: `printing.printer.created`).
Si falla: el campo marcado con el motivo: «Ya hay una impresora con ese nombre.», «Escribe una IP o un
nombre de red válidos (por ejemplo 192.168.1.100).», «El puerto va de 1 a 65535.», «Escribe la MAC
como AA:BB:CC:DD:EE:FF.», «Escribe el nombre de la cola de impresión tal como lo da el sistema (sin
espacios, barras ni #).», «La impresora del sistema imprime páginas A4: dale la función Recibo.», «La tabla de
caracteres va de 0 a 255.». Sin
nombre, «Ponle un nombre a la impresora.». Cada aviso sale debajo de su campo y se quita en cuanto se cambia ese
campo, sin volver a pulsar «Guardar»; el de otro campo se queda hasta que se cambia el suyo.
Implicados: PRINTING-F02, PRINTING-F04, PRINTING-F05

### PRINTING-F04 Asignar qué sale por cada impresora
Estado: hecho
Actor: administrador, responsable
Pantalla: Impresoras, Ajustes
Pasos:
1. Al dar de alta o editar una impresora, elige su «Función»: «Recibo» (tique, factura, cuenta de la
   mesa, informe de caja, albarán), «Cocina» (comandas), «Barra» (comandas de barra) o «Etiqueta»
   (etiquetas de código de barras).
2. Si hay varias impresoras con la misma función, en **Ajustes → Impresora de cada función** elige la
   que la saca; si no eliges, sale por la primera activa con esa función (por nombre).
3. «Desactivar» deja una impresora fuera sin borrarla: no recibe trabajos nuevos y sus trabajos en
   cola esperan (reintentarlos los manda a la impresora que toque entonces). Si era la elegida para su
   función, en Ajustes sigue elegida y nombrada, «Cocina (inactiva)», con «Está inactiva: mientras tanto,
   sale por la primera activa con esa función.» debajo, y al activarla vuelve a salir por ella.
Entra: la función de cada impresora y, si hay varias, la elegida.
Sale: cada documento sale por la impresora de su función. Una impresora no se borra: la cola la nombra.
Si falla: si ninguna impresora activa tiene la función, el trabajo **espera** en la cola sin
impresora («En cola, sin impresora») y sale en cuanto una la tenga; la comanda de Cocina no, porque
Cocina entonces no la manda. En ajustes, una impresora de otra
función o inactiva se rechaza: «Esa impresora no tiene esta función.», «Esa impresora está inactiva.».
Implicados: PRINTING-F01, PRINTING-F06, INVENTORY-F25, PRINTING-F22

### PRINTING-F05 Hacer una prueba de impresión
Estado: hecho
Actor: administrador, responsable
Pantalla: Impresoras
Pasos:
1. Pulsa «Probar» en la fila de la impresora.
2. Sale «Hoja de prueba enviada a la cola de Caja.» y en la cola aparece «Hoja de prueba».
3. El dispositivo que imprime para esa impresora, con la app de ERPlora abierta, la saca enseguida:
   el nombre del negocio (el que tiene Facturación; sin Facturación o sin permiso para leerlo,
   «ERPlora»), «Impresora OK», la fecha y la dirección de la impresora. Una impresora del sistema saca la hoja en
   A4 con lo mismo. En la cola, la hoja queda «Impreso».
4. La hoja sale con el perfil de impresión de la impresora, como saldrá todo lo demás: si las tildes
   o el «€» salen como otras letras, el juego de caracteres o la tabla no son los de su firmware; si sale en blanco
   o con rayas, la orden gráfica no es la suya. Cámbialos y vuelve a probar.
5. La hoja de prueba nunca abre el cajón: el cajón se prueba aparte.
6. Toda impresora imprime de fábrica como una imagen, y así salen el «€» y cualquier letra. Solo si la imagen no sale
   bien hace falta el modo texto, y su juego de caracteres se elige mirando el papel, sin saber de tablas: la prueba
   por letras saca, en vez de la hoja de prueba, una línea por cada juego posible (de la A a la E) con el «€» y las
   tildes. «¿Qué línea muestra bien el €?»: la que se elige deja la impresora en texto con el juego y la tabla de esa
   línea («La impresora imprime en texto con la línea B.»); «Ninguna» la deja en imagen («La impresora imprime como
   imagen.»), también si antes se había elegido una línea. Se pide con «Editar» en la fila
   de la impresora, «Avanzado» e «Imprimir la prueba por letras» («Prueba por letras enviada a la cola de Caja: mira el
   papel.»), o pidiéndosela al asistente.
Entra: la impresora y, para la prueba por letras, que se pide así.
Sale: un trabajo «Hoja de prueba» para esa impresora (avisa: `printing.job.queued`).
Si falla: una impresora inactiva no se prueba: «Esa impresora está inactiva: actívala para probarla.».
Si el papel no sale, la hoja vuelve a la cola con el error del dispositivo (con la impresora apagada: «La impresora
no contesta. Comprueba que está encendida y conectada.») y, tras 5 intentos, queda «Fallido»: en **Impresión → Cola** se reintenta o se cancela.
Si la impresora se corta a mitad de la hoja, queda «Desconocido» y no se vuelve a mandar sola: se decide en
**Impresión → Cola**.
La impresora del sistema no tiene prueba por letras: «La impresora del sistema imprime páginas A4 desde el ordenador:
no tiene juego de caracteres que elegir.». Si la prueba por letras no se encola, la ventana lo dice junto al botón:
«No se pudo imprimir la prueba por letras.» con el motivo.
Implicados: PRINTING-F03, PRINTING-F18, PRINTING-F23

### PRINTING-F06 Elegir cómo imprime el negocio
Estado: hecho
Actor: administrador, responsable
Pantalla: Ajustes
Pasos:
1. Abre **Impresión → Ajustes**.
2. Enciende o apaga «Imprimir tique al cobrar», «Abrir cajón al cobrar», «Imprimir el logo» y
   «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique», elige las «Copias del tique» y, si quieres, la
   impresora de cada función.
3. Pulsa «Guardar ajustes» (apagado hasta que cambias algo). Se guarda lo que cambiaste; lo demás
   queda como estaba, y sale «Ajustes guardados.» encima del botón.
   Lo que se cambia mientras se está guardando no se pierde: se queda en pantalla, por guardar.
Entra: las decisiones del negocio.
Sale: los ajustes de impresión, una sola fila (avisa: `printing.settings.updated`). Sin guardar
nunca valen los de fábrica: tique al cobrar encendido, cajón apagado, logo encendido, la cuenta y el tique desde
cualquier dispositivo, una copia, sin impresora elegida.
Si falla: «No se pudieron guardar los ajustes.» con el motivo; si nombra la impresora de una función
(desactivada, borrada o pasada a otra función mientras se elegía), el motivo sale solo debajo de esa
función, una vez: el aviso de encima de «Guardar ajustes» no lo repite. Como en las ventanas de formulario, el aviso se quita en cuanto se cambia algo y el motivo de
una función en cuanto se elige otra impresora para ella; los dos vuelven si el siguiente intento también
se rechaza. Un rechazo sin campo se quita con el primer cambio. Si la lectura falla, la
pantalla no enseña valores y ofrece «Reintentar». Sin permiso, «Sin acceso».
Implicados: PRINTING-F07, PRINTING-F13, PRINTING-F22, PRINTING-F24, PRINTING-F26, BASE-F134

### PRINTING-F07 Imprimir el tique al cobrar
Estado: hecho
Actor: empleado
Pantalla: Vender (de Ventas)
Pasos:
1. El empleado cobra en **Ventas → Vender**.
2. Junto con el cobro, Ventas pide a Impresión el tique: el tique simplificado o la factura completa,
   con el QR de VeriFactu y el nombre de quien cobró («Cajero: Bea Ruiz»): el de «Mi perfil» en este
   negocio, si no el de su ficha de Personal, si no el de su cuenta. Sin nombre que poner, el papel no lleva esa línea:
   nunca su correo ni un identificador interno, porque el tique se lo lleva el cliente. El tique dice cada tipo
   de impuesto aplicado con su cuota, una línea por tipo y con el nombre del impuesto que se cobró, el mismo que
   en pantalla: «IVA 10 % 5,48 €»; en un negocio de Canarias, «IGIC 7 % 0,10 €»; en uno de Ceuta o Melilla,
   «IPSI 4 % 0,06 €». La factura completa lleva además su tabla de tipo, base y cuota.
3. Si «Imprimir tique al cobrar» está encendido, el tique entra en la cola de la función Recibo
   con las copias de los ajustes y, si «Abrir cajón al cobrar» está encendido y entró efectivo, con la
   orden de abrir el cajón (PRINTING-F13); el dispositivo lo saca (PRINTING-F18). Tras cobrar, Ventas dice
   a qué impresora fue y, si ahora ningún dispositivo imprime esa impresora, que espera en su cola hasta que el que
   está junto a ella esté encendido y dado de alta en Impresión → Dispositivos: «En la cola de Caja, pero ahora ningún
   dispositivo está imprimiendo: …».
4. Sin Impresión encendida, sin una impresora de tiques activa o con el documento fiscal aún pendiente,
   no se encola nada: el tique sale por el diálogo del dispositivo. Repetir el mismo cobro
   no saca otro tique.
Entra: el tique compuesto por Ventas.
Sale: un trabajo en la cola, o nada si el negocio no imprime al cobrar.
Si falla: una venta **nunca se cae** por la impresión: si Impresión no está encendida, rechaza el tique o
falla, Ventas cobra igual y el tique sale por el diálogo del dispositivo. Un trabajo que no sale queda en
la cola (PRINTING-F14). Con «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique»
apagado, un dispositivo sin impresora de tiques propia cobra igual y su tique no sale ni por el diálogo: se
reimprime desde la caja principal (PRINTING-F26).
Implicados: SALE-F08, PRINTING-F13, PRINTING-F18, PRINTING-F22, PRINTING-F26, REDSYS-F07

### PRINTING-F08 Reimprimir un tique o una factura
Estado: hecho
Actor: administrador, responsable, empleado
Pantalla: Ventas, Facturas (de esas apps)
Pasos:
1. En la ficha de la venta o de la factura, pulsa «Imprimir» («Imprimir / PDF» en Facturas).
2. Ventas pide a Impresión el tique (o la factura completa) marcado como copia («DUPLICADO»), con el
   cajero de la venta, no el de quien reimprime; Facturación
   pide la página A4 de la factura, en el idioma de quien imprime y con su QR de VeriFactu, para la
   impresora del sistema. La pantalla dice a qué impresora fue; en Ventas, como en F07, también que espera en su cola
   si ahora ningún dispositivo la imprime.
3. Sin Impresión encendida, sin una impresora que lo acepte (de tiques para el tique; del sistema para la
   página A4) o con el documento fiscal aún pendiente, no se encola nada: sale por el diálogo del
   dispositivo; en Facturas, con el A4 de la ficha, el mismo de su PDF.
Entra: el documento marcado como copia.
Sale: un trabajo en la cola de Recibo; una factura A4 va a la impresora del sistema. Cada pulsación, un
papel.
Si falla: como F07. Con «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique»
apagado, desde un dispositivo sin impresora de tiques propia el tique no se reimprime: «La cuenta y el tique se imprimen en la caja principal: este dispositivo no tiene impresora de tiques propia.»
(PRINTING-F26).
Implicados: SALE-F31, PRINTING-F22, PRINTING-F26

### PRINTING-F09 Imprimir la cuenta de la mesa
Estado: hecho
Actor: empleado
Pantalla: Vender (de Ventas)
Pasos:
1. Con la cuenta abierta, pulsa «Imprimir cuenta».
2. Ventas pide la cuenta (sin número, sin QR, sin pago y con el aviso de que no es factura) y la pantalla
   dice a qué impresora fue y, como en F07, si espera en su cola porque ahora ningún dispositivo la imprime; sin
   Impresión encendida o sin una impresora de tiques activa, sale por el diálogo del dispositivo.
Entra: la cuenta con sus líneas.
Sale: un trabajo en la cola de Recibo. Cada pulsación saca una cuenta.
Si falla: «Una cuenta lleva líneas que cobrar: esta no tiene ninguna.». Con «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique»
apagado, desde un dispositivo sin impresora de tiques propia la cuenta no se imprime: «La cuenta y el tique se imprimen en la caja principal: este dispositivo no tiene impresora de tiques propia.»
(PRINTING-F26).
Implicados: SALE-F15, PRINTING-F22, PRINTING-F26

### PRINTING-F10 Imprimir la comanda en cocina y barra
Estado: hecho
Actor: empleado
Pantalla: Vender (de Ventas)
Pasos:
1. En **Ventas → Vender**, con la cuenta abierta, el camarero pulsa «Enviar comanda» (o «Enviar
   URGENTE»).
2. Cocina abre la comanda y pide a Impresión una hoja por impresora: los platos de cada estación, por su
   función («Cocina» o «Barra») o por la impresora concreta de la estación (KITCHEN-F08).
3. Cada hoja entra en la cola de la impresora de su función con la mesa, el número, la ronda, el
   camarero y sus platos, cada uno con sus suplementos (un renglón cada uno) y su nota, toda en el idioma
   del negocio, mande quien mande la comanda (KITCHEN-F08); el dispositivo la saca (PRINTING-F18).
Entra: la comanda de Cocina (mesa, camarero, ronda y platos).
Sale: un trabajo por impresora en la cola de Impresión.
Si falla: la comanda no se desvía a la impresora de tiques. Si ninguna impresora activa tiene su
función, Cocina no la manda a la cola: la cocina trabaja con su pantalla y la campana no avisa. Si la
impresora existe pero ningún dispositivo encendido la saca, espera en la cola y la campana avisa
(PRINTING-F01). El papel nunca bloquea al camarero.
Implicados: KITCHEN-F08, KITCHEN-F18, PRINTING-F04, PRINTING-F18

### PRINTING-F11 Reimprimir una comanda
Estado: hecho
Actor: empleado, responsable
Pantalla: Comandas (de Cocina)
Pasos:
1. En **Cocina → Comandas**, en la fila de la comanda, «⋮ → Reimprimir».
2. Cocina pide a Impresión otra hoja por cada impresora de sus platos, marcada como copia (KITCHEN-F09).
Entra: la comanda.
Sale: un trabajo nuevo con otra clave cada vez, en la cola de la impresora de su función.
Si falla: como PRINTING-F10, salvo que sin ninguna impresora activa de su función Cocina lo dice y no
manda nada a la cola; si Impresión la rechaza, Cocina dice su motivo.
Implicados: KITCHEN-F09, PRINTING-F10

### PRINTING-F12 Imprimir la etiqueta de un código de barras
Estado: hecho
Actor: administrador, responsable, empleado
Pantalla: Ficha del producto (de Inventario), Impresoras
Pasos:
1. En **Inventario → Productos**, abre la ficha del producto y pulsa «Imprimir código de barras».
2. Inventario pide la etiqueta a Impresión: entra en la cola de la impresora con la función «Etiqueta»,
   con el nombre del producto, su SKU como código de barras y su precio. El código lo dibuja la impresora
   y la saca el dispositivo que recoge los trabajos de esa impresora.
3. En **Impresión → Impresoras**, la tarjeta «Etiqueta» de «Cola de impresión» dice cuántas esperan y por
   qué impresora salen.
Entra: el nombre del producto, su SKU (el código de barras) y su precio en la moneda del negocio.
Sale: un trabajo en la cola de Etiqueta. Cada pulsación saca una etiqueta.
Si falla: sin impresora con la función «Etiqueta», la etiqueta **espera** en la cola (nunca sale por la
impresora de tiques) y la tarjeta «Etiqueta» lo dice: «En cola, sin impresora» y «En cola: N». En cuanto
una impresora tiene esa función, la tarjeta la nombra («Imprime en: …») y pasa a «Listo» si un dispositivo
dado de alta llega a ella (si no, «Sin dispositivo»); ese dispositivo saca las etiquetas que esperaban, de la
más antigua a la más nueva.
Implicados: INVENTORY-F25, PRINTING-F01, PRINTING-F04, PRINTING-F18

### PRINTING-F13 Abrir el cajón al cobrar
Estado: hecho
Actor: empleado
Pantalla: Vender (de Ventas)
Pasos:
1. Con «Abrir cajón al cobrar» encendido en **Impresión → Ajustes**, cobra en **Ventas → Vender** con
   efectivo (solo o en un pago mixto).
2. El cobro (F07) pide el tique con la orden de abrir el cajón conectado a la impresora de tiques; con
   el tique apagado, un trabajo solo de cajón. Un cobro sin efectivo (tarjeta, Bizum…) no abre el cajón,
   como en Square, Toast, Odoo, Shopify y Lightspeed: no hay nada que guardar en él.
3. El dispositivo que imprime los tiques saca el tique y, después, abre el cajón (PRINTING-F18).
Entra: el ajuste y si el cobro llevó efectivo.
Sale: la orden de abrir el cajón, en el mismo trabajo que el tique; el dispositivo la manda al cajón
cuando saca el trabajo (PRINTING-F18).
Si falla: si el tique no sale, el cajón tampoco; el trabajo vuelve a la cola, o queda «Desconocido» si la impresora
se cortó a medias (PRINTING-F14). Si el tique sale y el
cajón no responde (la impresora se apagó, o el cajón no está conectado a ella), la pantalla del dispositivo lo dice:
«El cajón no se ha abierto: comprueba que «Caja» está encendida y conectada.», y el tique, que ya salió, no se
imprime otra vez; el cajón se abre a mano. Un trabajo solo de cajón que no se abre avisa igual y vuelve a la cola con
el error del dispositivo. Para comprobar el cajón sin cobrar, PRINTING-F23.
Implicados: PRINTING-F06, PRINTING-F07, PRINTING-F22, PRINTING-F23

### PRINTING-F14 Sacar del atasco un trabajo de impresión
Estado: hecho
Actor: propietario, administrador
Pantalla: Cola
Pasos:
1. En **Impresión → Cola**, busca el trabajo «Fallido», el «Desconocido: revisa el papel» (el filtro de estado los
   separa, y mientras hay uno en la lista un aviso encima dice qué hacer con él), el «Enviado» que no contestó («El
   dispositivo no contestó») o el que sigue «Pendiente».
2. Un trabajo «Desconocido» es uno que nadie sabe si salió: la impresora se cortó con parte del papel ya enviado, o el
   dispositivo que lo tenía no contestó en su plazo. No se vuelve a mandar solo, para que no salga dos veces: mira la
   impresora y decide. Si salió entero, «Cancelar»; si no salió, o salió cortado, «Reintentar». Si el dispositivo
   confirma después que sí salió, queda «Impreso» solo.
3. «Reintentar» lo devuelve a la cola con los intentos a cero, hacia la impresora que toque ahora:
   «Devuelto a la cola: lo imprimirá el próximo dispositivo que se conecte.».
4. «Cancelar» pide un motivo (opcional) y lo retira: «Trabajo cancelado. No se imprimirá.». Queda en
   la cola con quién (por su nombre o, si no tiene ninguno, por lo que va antes de la @ de su correo, nunca el
   correo entero), cuándo y por qué.
Entra: el trabajo y, al cancelar, el motivo.
Sale: el trabajo en cola otra vez o cancelado (avisa: `printing.job.retried`, `printing.job.cancelled`); nadie
lo borra a mano: la cola lo olvida 30 días después de acabar (PRINTING-F20).
Si falla: «Solo vuelve a la cola un trabajo pendiente, fallido o desconocido, o uno enviado que no contestó; este
está …», «Un trabajo que se está imprimiendo o ya se imprimió no se cancela; este está …». Sin permiso no se
ven los botones.
Implicados: PRINTING-F01, PRINTING-F18, BASE-F119

### PRINTING-F15 Ir al texto del tique, que se escribe en Ventas
Estado: hecho — el encabezado y el pie del tique viven en los ajustes de Ventas, y la nota de Ajustes lleva
allí
Actor: administrador
Pantalla: Ajustes
Operaciones: ninguna
Pasos:
1. Abre **Impresión → Ajustes**.
2. La nota del encabezado y el pie lleva, con «Abrir los ajustes del tique», a los ajustes de Ventas,
   donde se escribe el texto del tique.
Entra: nada.
Sale: nada: el texto del tique se guarda en los ajustes de Ventas.
Si falla: con Ventas apagada, la nota sale sin el enlace.
Implicados: SALE-F02

### PRINTING-F16 Mandar imprimir desde el asistente
Estado: hecho
Actor: administrador, responsable, empleado
Pantalla: Asistente
Pasos:
1. Pide al asistente «Imprime una prueba en la de cocina», «saca una página de prueba en la de la caja»,
   «cambia la IP, el papel y el nombre de la impresora de la caja», «reintenta los trabajos fallidos de
   etiquetas», «prueba el cajón de la impresora de la caja» o «¿cómo está la impresora de la caja?».
2. El asistente hace lo mismo que las pantallas, nombrando la impresora por su nombre y el trabajo por
   su número, y contesta con lo que ha hecho. Antes de cambiar algo, su tarjeta de confirmación dice la
   impresora y el dispositivo por su nombre, el trabajo como lo titula la cola (su documento y su número) y
   el documento de un trabajo nuevo con la palabra de la cola, nunca por un identificador; lo que quien
   pregunta no puede ver, o lo que ya no está (un dispositivo retirado), no sale en la tarjeta.
   La impresora y el trabajo dichos con palabras se buscan antes de enseñar la tarjeta, como los buscará la acción,
   y la tarjeta dice el que ha encontrado, nunca las palabras dichas: «prueba la zza-cocina» dice «ZZA-Cocina», y
   «reintenta el t-000123», el trabajo como lo titula la cola («Recibo T-000123»; de varios trabajos de ese número,
   el más reciente, que es el que toca la acción). Pedida por su función («la de cocina») o con un nombre que el
   negocio no tiene, la tarjeta sale con el nombre de la suya («ZZA-Cocina»), y nunca sale para una impresora o un
   trabajo que el negocio no tiene ni, al elegir la impresora de una función, para una de otra función o inactiva.
   Si no sabe cuál es, pregunta. El «sí» vale solo para lo que enseñó la tarjeta: si antes llega otro trabajo de
   ese número, no reintenta ni cancela ninguno y enseña la tarjeta de nuevo.
3. Lo que deja en una cola que ningún dispositivo encendido imprime (ninguno dado de alta con esa impresora,
   o el que la tiene, apagado) no lo da por impreso: dice que queda en la cola de esa impresora y que saldrá
   cuando un dispositivo dado de alta la imprima.
Entra: la petición.
Sale: lo mismo que la pantalla.
Si falla: lo mismo que la pantalla, con las palabras del servidor.
Implicados: PRINTING-F05, PRINTING-F14, PRINTING-F19, PRINTING-F23

### PRINTING-F17 Imprimir el cierre de caja
Estado: hecho
Actor: empleado
Pantalla: Detalle de la sesión (de Caja)
Pasos:
1. En el detalle de la sesión, «Imprimir».
2. Caja pide a Impresión el informe X (sesión abierta) o Z (cerrada) para la función Recibo, y dice a qué
   impresora fue.
3. Sin Impresión encendida o sin una impresora de tiques activa, no se encola nada: lo imprime el diálogo
   del dispositivo.
Entra: el informe (sesión, cajero, fondo, cierre y movimientos).
Sale: un trabajo en la cola de Recibo; cada pulsación, un papel.
Si falla: como F07.
Implicados: CASH_REGISTER-F16, PRINTING-F22

### PRINTING-F18 Sacar el papel: el dispositivo recoge y confirma los trabajos
Estado: hecho
Actor: el propietario, el administrador o el responsable (dan de alta el dispositivo) y la app del dispositivo
(recoge)
Pantalla: Dispositivos
Pasos:
1. En el dispositivo que está junto a las impresoras, quien gestiona las impresoras abre **Impresión →
   Dispositivos**, pulsa «Imprimir desde este dispositivo», le pone nombre («Caja del mostrador») y marca las
   impresoras a las que llega. Desde ese momento ese dispositivo imprime con la sesión de cualquiera: la lista lo
   marca «Este dispositivo» y la nota dice «Este dispositivo imprime para: …». Si quien gestiona las impresoras
   manda imprimir desde la app de ERPlora en un dispositivo nuevo (la cuenta o el tique en el TPV, una factura en A4,
   la etiqueta de un producto, el tique de un pago online, una prueba de impresión) en una impresora activa que
   ningún dispositivo dado de alta imprime, ese dispositivo también queda dado de alta solo, como «Dispositivo 1» (o
   el número que le toque), con esa impresora, y saca el papel en el acto, sin pasar por Dispositivos. Solo se da de
   alta dentro de la app de ERPlora: en un navegador no se ofrece «Imprimir desde este dispositivo», porque desde él
   no se llega a ninguna impresora, y la nota dice qué hacer y ofrece descargar la app.
2. Con la app de ERPlora abierta en ese dispositivo —en cualquier pantalla y con la sesión de cualquiera—, la app
   se conecta a Impresión para imprimir: dice qué dispositivo es y cuáles son las impresoras de su alta, y desde ahí
   saca sola el papel de sus impresoras activas en cuanto llega a la cola, sin que nadie toque nada. En un navegador
   no se conecta: desde él no se llega a ninguna impresora.
3. El dispositivo pide el siguiente trabajo de sus impresoras. Impresión le da el más antiguo en cola (de esa
   impresora, o sin impresora y de su función), lo marca «Enviado» con un plazo de 90 s, suma un intento y apunta
   qué dispositivo lo tiene, por su nombre. Mientras imprime uno, no pide otro de la misma función: al terminarlo
   pide el siguiente, hasta vaciar la cola.
4. El dispositivo lo imprime con el perfil de impresión de la impresora (su papel, su modo, su juego de caracteres,
   su tabla y su corte) —la primera copia como original y las demás de un tique o una factura
   como «DUPLICADO»— y confirma: «Impreso». Si no pudo ni conectar con la impresora en la primera copia, avisa con el
   error: vuelve a la cola hasta 5 intentos y después queda «Fallido». Si la impresora se cortó con parte del papel ya
   enviado, o si una copia falla, por lo que sea, cuando otra ya salió (volver a mandarlo sacaría otro original), lo
   dice: el trabajo queda «Desconocido» y no se vuelve a mandar solo, porque nadie sabe qué salió: se decide en
   **Impresión → Cola**. Tras un fallo, el dispositivo no vuelve a pedir esa función hasta que llega otro
   trabajo, alguien pulsa «Reintentar» en la cola o la app vuelve a conectarse: una impresora sin papel no gasta
   los 5 intentos en un momento.
5. Si el dispositivo se cae sin contestar, pasado el plazo el trabajo queda «Desconocido», como uno cortado a medias:
   el Hub no sabe si salió el papel. Si se corta la conexión, la app vuelve a conectarse sola, esperando cada vez un poco más (hasta
   30 s), y lo primero que hace es confirmar lo que imprimió y no llegó a confirmar, para que no salga dos veces.
   Si se cortó mientras la app estaba en segundo plano (en Android, al pasar un momento a otra app), al volver a
   tenerla delante se conecta en el acto, sin esperar su siguiente intento, y saca enseguida lo que haya en cola.
   Si la sesión se acaba, el negocio se da de baja o se suspende, Impresión se apaga o el dispositivo deja de
   imprimir para ninguna impresora, deja de intentarlo. Si la sesión se cerró porque alguien entró en otro
   dispositivo y el plan no cubre más a la vez, la lista lo marca «Sesión cerrada» y dice por qué no imprime, y la
   cola lo dice en vez de «Dispositivo apagado», hasta que alguien vuelve a entrar en él. Antes de que pase, quien
   entra en el otro dispositivo ve que este se quedará fuera y en qué impresoras imprime («Imprime en Barra,
   Cocina»), y elige entrar igualmente o cancelar.
6. Mientras la app de ERPlora del dispositivo está conectada para imprimir, dice que está ahí al conectarse y en
   cada latido (cada 30 s), con la sesión de quien la usa, también la de un empleado; darlo de alta desde él y
   pedir un trabajo también cuentan. Con cada una, Impresión apunta en qué dispositivo del negocio (el navegador o la
   app en la que se entró) está esa sesión, para saber si el tope del plan se la cerró. La lista lo enseña en «Visto por última vez». Si pasa 90 s sin dar señales,
   cuenta como apagado: sus trabajos hacen sonar la campana pasado el minuto.
7. Desde cualquier dispositivo, quien gestiona las impresoras cambia en la lista el nombre o las impresoras de
   un dispositivo («Editar») o lo retira («Retirar», tras confirmarlo): la app de ese dispositivo lo nota al
   momento, imprime para sus impresoras nuevas o deja de imprimir, y los trabajos que tenía quedan «Desconocido»
   cuando vence su plazo. Un dispositivo retirado no vuelve a recibir trabajos, tampoco con
   la sesión de quien gestiona las impresoras: hay que darlo de alta otra vez desde él («Imprimir desde este
   dispositivo»).
Entra: el nombre del dispositivo y las impresoras a las que llega; al pedir, sus impresoras; al confirmar, el
resultado.
Sale: el dispositivo dado de alta, cambiado o retirado (avisa: `printing.device.registered`,
`printing.device.updated`, `printing.device.retired`) y el trabajo con su estado (avisa: `printing.job.claimed`,
`printing.job.printed`, `printing.job.failed`, `printing.job.outcome_unknown`). Que el dispositivo está ahí no avisa a nadie: cada latido cada
30 s despertaría todas las pantallas; la campana mira el reloj.
Si falla: un dispositivo que nadie dio de alta, o retirado, no recoge nada aunque la sesión pueda imprimir: «Este
dispositivo no está dado de alta para imprimir aquí: quien gestiona las impresoras lo da de alta en Impresión →
Dispositivos.», y la cola no cambia; imprimir desde un dispositivo retirado no lo vuelve a dar de alta, ni
desde uno nuevo solo en impresoras inactivas lo da de alta, ni desde un navegador, ni con la sesión de quien no gestiona
las impresoras, ni en una impresora que ya imprime otro dispositivo dado de alta, aunque esté apagado: el papel espera en
la cola y Ventas lo dice. Pedir
trabajos de una impresora que el dispositivo no tiene se rechaza («Este dispositivo no imprime para «Cocina»…»).
Confirmar dos veces es una confirmación. Una confirmación tardía del mismo dispositivo (una impresora lenta con
copias pasa de los 90 s y el trabajo ya había quedado «Desconocido», o alguien ya lo había devuelto a la cola) se
acepta: el papel salió y no se imprime otra vez. Una confirmación o un fallo de otro dispositivo, o de una entrega que no es la suya, se rechaza y no cambia
nada. Dar de alta sin nombre o sin impresoras activas avisa en su campo, y el aviso se quita en cuanto se cambia
ese campo (se escribe el nombre, se marca una impresora), sin volver a pulsar «Guardar»; el del otro se queda hasta
que se cambia el suyo. Solo se da de alta desde el propio dispositivo, y en un navegador no: no sale «Imprimir desde
este dispositivo», así que la cola sigue diciendo que ningún dispositivo dado de alta lo imprime y el Inicio sigue
con «Configura la impresora». La cola y la lista nombran cada dispositivo por su nombre, nunca por su identificador: con él
cualquiera se haría pasar por la caja.
Implicados: PRINTING-F03, PRINTING-F05, PRINTING-F07, PRINTING-F14, PRINTING-F21, PRINTING-F22, BASE-F57

### PRINTING-F19 Ver el estado de una impresora
Estado: hecho
Actor: administrador, responsable; el empleado, desde el asistente
Pantalla: Impresoras
Pasos:
1. La columna «Estado» de cada impresora dice «Lista», «Esperando», «Con errores» o «Inactiva», con
   su último error. La app de ERPlora dice qué pasó con un código y la pantalla lo cuenta en el idioma de
   quien mira, con qué hacer: la impresora no contesta (apagada, fuera de la red o del alcance del
   Bluetooth: «La impresora no contesta. Comprueba que está encendida y conectada.»), la app no tiene permiso para usar el Bluetooth, la dirección de la impresora no
   es válida, el dispositivo no ha podido preparar el documento (hay que actualizar la app), o la impresora se cortó
   con parte del papel ya enviado («La impresora se cortó a mitad del papel: mira si salió entero.»). El detalle
   del sistema queda en el registro del dispositivo. Una app anterior a los códigos lo dice con sus
   palabras, que salen tal cual hasta que se actualiza.
2. El asistente lo contesta por el nombre de la impresora.
Entra: la impresora.
Sale: su estado, cuántos trabajos esperan y desde cuándo, cuándo imprimió por última vez y su último
error.
Si falla: con un nombre que el negocio no tiene, dice cuáles tiene, por su nombre y su función: «No hay ninguna
impresora llamada «Cocina». Las impresoras del negocio: «ZZA-Barra» (Recibo) y «ZZA-Cocina» (Cocina).».
Implicados: PRINTING-F01

### PRINTING-F20 Cuánto tiempo guarda el hub los trabajos de impresión
Estado: hecho
Actor: sistema
Pantalla: ninguna
Pasos:
1. Un trabajo se queda en la cola mientras espera, mientras el dispositivo lo imprime y después de
   acabar («Impreso», «Cancelado», «Fallido» o «Desconocido»), con su número, su función, su impresora y sus sellos;
   al imprimirse o cancelarse ya suelta el documento.
2. En la primera hora desde que un trabajo cumple 30 días de acabado, la cola olvida los que acabaron hace más de 30
   días (uno «Desconocido», 30 días después de la última vez que un dispositivo lo recogió); mientras ninguno los
   cumple, no corre. Uno en cola o enviado no se toca nunca.
3. Desde ese momento ya no sale en **Impresión → Cola** ni cuenta en el estado de la impresión.
Entra: nada: lo hace la plataforma sola.
Sale: los trabajos terminados hace más de 30 días, borrados (avisa: `printing.job.pruned`, con
cuántos). Pedir otra vez el mismo documento después vuelve a ponerlo en cola.
Si falla: si una hora no puede limpiar, lo hace la siguiente; un trabajo nunca se borra antes de su
plazo.
Implicados: PRINTING-F01, PRINTING-F14

### PRINTING-F21 Ver en Sistema quién imprime y dónde bajar la app de ERPlora
Estado: hecho
Actor: propietario, administrador
Pantalla: Sistema · Uso y plan
Pasos:
1. Con Impresión encendida en el negocio, **Sistema → Uso y plan** tiene, debajo de lo que usa el negocio, la
   tarjeta **Tu impresora**, la de la app de ERPlora que imprime los tiques, las comandas y las etiquetas desde el
   dispositivo que está junto a la impresora. La ve quien abre Sistema, el propietario y el administrador (BASE-F39).
   Con Impresión apagada no hay tarjeta: un negocio que no imprime no ve nada de esto.
2. Debajo, si la impresora de tiques responde ahora, con la misma lectura y los mismos colores que la fila del Inicio
   (BASE-F02): «Impresora lista — Los tiques salen solos al cobrar.», en verde; «Impresora sin conectar — El
   dispositivo que imprime los tiques no responde: enciéndelo y abre en él la app de ERPlora.», «Impresora sin
   conectar» con lo que dijo el dispositivo («La impresora no contesta. Comprueba que está encendida y conectada.»)
   si el dispositivo está encendido pero la impresora de tiques no contesta desde su último intento, o «Impresora sin
   configurar — Todavía no hay ningún dispositivo dado de alta que imprima los tiques.», en ámbar. Mientras lo
   comprueba, una línea gris.
3. «Configurar la impresión» abre **Impresión → Impresoras** (PRINTING-F01).
4. En un navegador, debajo, «Descargar la app de ERPlora» con «La app de ERPlora es la que habla con tus impresoras,
   el cajón y los escáneres. Elige tu sistema para continuar.» y un botón por sistema: **Windows** (el destacado),
   **Linux** y **Android**. No hay macOS: erplora.com no publica ninguno.
5. Cada botón abre, fuera del hub, la descarga que sirve erplora.com en ese momento: la tienda si su ficha está
   publicada o el último instalador; Android, siempre Google Play (PUBLIC-F24 de erplora.com).
6. Con la app instalada, la da de alta para imprimir desde ese dispositivo (PRINTING-F18). Dentro de la app no hay
   bloque de descarga: sería la app ofreciéndose a sí misma.
Entra: si Impresión está encendida en el negocio, los permisos de la persona, si la estación de tiques ha dado señales
y las direcciones de erplora.com.
Sale: nada guardado.
Si falla: si no se puede leer qué tarjetas tocan, no sale ninguna (nunca la de una app apagada) y el resto de la
pestaña dice lo suyo; si no se puede comprobar la impresora, «No hemos podido comprobar la impresora — No sabemos si
está conectada; no afecta a nada más.», en gris y nunca como lista; sin las direcciones de erplora.com no salen los
botones de descarga (nunca un botón que no lleva a ningún sitio).
Implicados: BASE-F02, BASE-F39, PRINTING-F18

### PRINTING-F22 Sacar el tique y abrir el cajón en la caja que cobra
Estado: hecho
Actor: empleado (cobra e imprime); el responsable da de alta cada caja con sus impresoras (PRINTING-F18)
Pantalla: Vender y Ventas (de Ventas), Detalle de la sesión (de Caja), Impresoras, Ajustes
Pasos:
1. Cada caja es un dispositivo dado de alta en **Impresión → Dispositivos** con las impresoras a las que llega: la de
   la barra con «Tique 1» y «Cocina», la de la terraza con «Tique 2» y «Cocina».
2. Al cobrar, reimprimir un tique, imprimir la cuenta de la mesa o el informe del turno desde un dispositivo, el papel
   sale por la impresora de tiques de ese dispositivo, y el cajón que se abre es el suyo: cobrar en la terraza saca el
   tique por «Tique 2» y abre su cajón, y «Tique 1» no imprime nada. Como en Square, Toast, Odoo, Lightspeed y Shopify: la impresora de tiques, con su
   cajón, es de cada caja, y las de cocina se comparten.
3. Si el dispositivo llega a varias impresoras de tiques activas, sale por la elegida en **Ajustes → Impresora de
   cada función** si es una de ellas y, si no, por la primera por nombre.
4. Un dispositivo que no llega a ninguna impresora de tiques activa, o que no está dado de alta (el portátil de la
   oficina), usa la del negocio, como hasta ahora: la elegida en Ajustes o, si no, la primera activa con esa función.
   En Ajustes, debajo del desplegable «Recibo», lo dice: «Desde un dispositivo con su propia impresora de tiques, el
   tique sale por la suya.». Con «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique» apagado,
   ese dispositivo no imprime la cuenta ni el tique.
5. Las comandas de cocina y barra, las etiquetas y la página A4 de una factura no cambian: salen por la impresora de
   su función en el negocio. Lo que nombra su impresora («imprímelo en Cocina», la hoja de prueba) sale por esa.
6. Tras cobrar, Ventas dice a qué impresora fue el tique, y en **Impresión → Impresoras** la tarjeta «Recibo» dice
   por cuál sale desde el dispositivo en el que se mira: «Imprime en: Tique 2.».
Entra: el dispositivo desde el que se pide (la app de ERPlora y el navegador lo dicen en cada petición), las
impresoras de su alta y los ajustes.
Sale: el trabajo en la cola de la impresora de tiques de ese dispositivo, con la orden de abrir el cajón cuando toca
(avisa: `printing.job.queued`).
Si falla: si la impresora de tiques del dispositivo está apagada o sin papel, el trabajo la espera en la cola y se
reintenta o se cancela en **Impresión → Cola**: nunca salta a la impresora de otra caja, que abriría un cajón que no
es el suyo. Si su impresora se desactiva o el dispositivo se retira, lo que pida desde entonces sale por la del
negocio, y lo que la impresora desactivada tenía en cola pasa a la del negocio, como al desactivar cualquier
impresora. Sin ninguna impresora de tiques activa, como hasta ahora: no se encola nada y el papel sale por el diálogo
del dispositivo.
Implicados: PRINTING-F04, PRINTING-F06, PRINTING-F07, PRINTING-F08, PRINTING-F09, PRINTING-F13, PRINTING-F17,
PRINTING-F18, PRINTING-F26

### PRINTING-F23 Probar el cajón de una impresora
Estado: hecho
Actor: administrador, responsable; el empleado, desde el asistente
Pantalla: Impresoras, Asistente
Pasos:
1. Pulsa «Probar el cajón» en la fila de la impresora de tiques a la que está conectado el cajón, o pídeselo al
   asistente («prueba el cajón de la impresora de la caja»).
2. Sale «Prueba del cajón enviada a la cola de Caja.» y en la cola aparece «Abrir el cajón».
3. El dispositivo que imprime para esa impresora, con la app de ERPlora abierta, abre el cajón sin imprimir nada. En
   la cola, el trabajo queda «Impreso».
4. Es una prueba del equipo, no un movimiento de caja: no lleva importe, no pide la caja abierta y no deja nada en la
   sesión de Caja. Solo sale cuando alguien la pide: ni la hoja de prueba ni nada automático abren el cajón
   así. Abrir el cajón sin venta sigue fuera, en Caja y en el TPV.
Entra: la impresora.
Sale: un trabajo «Abrir el cajón» para esa impresora (avisa: `printing.job.queued`).
Si falla: una impresora inactiva no se prueba: «Esa impresora está inactiva: actívala para probarla.»; la impresora
del sistema no tiene cajón: «La impresora del sistema no tiene cajón: el cajón va conectado a una impresora de
tiques.». Si el cajón no se abre, el dispositivo lo dice («El cajón no se ha abierto: comprueba que «Caja» está
encendida y conectada.») y el trabajo vuelve a la cola con su error, como cuando se abre al cobrar.
Implicados: PRINTING-F05, PRINTING-F13, PRINTING-F16, PRINTING-F18

### PRINTING-F24 El logo del negocio sale en el tique, la cuenta y la factura
Estado: hecho
Actor: ninguno: lo hace Impresión al encolar el papel
Pantalla: ninguna (se ve en el papel)
Pasos:
1. El negocio sube su logo en **Ajustes › Negocio** y deja encendido «Imprimir el logo» en **Impresión → Ajustes**.
2. Cada tique, cuenta de la mesa o factura que se pide a la impresora de tiques lleva el logo, en blanco y negro, y
   la impresora lo saca centrado: en el tique y en la factura, debajo del QR fiscal, que va primero; en la cuenta
   de la mesa, arriba del todo. Las comandas de cocina y barra, las etiquetas y el cierre de caja nunca lo llevan. La
   página A4 de una factura trae ya el suyo, a color, de Facturación (INVOICE-F18): Impresión no le pone ninguno, y
   «Imprimir el logo» no lo quita.
3. Sin logo, o con «Imprimir el logo» apagado, el papel sale como siempre, sin logo.
Entra: el logo del negocio, ya convertido a puntos de impresora al subirlo, y el ajuste.
Sale: el trabajo en la cola con el logo dentro de su documento.
Si falla: una app del dispositivo que aún no lee el logo imprime el papel como hasta ahora, sin él; en el modo de
texto de una impresora, el papel sale sin logo.
Implicados: BASE-F134, PRINTING-F06, PRINTING-F07, PRINTING-F08, PRINTING-F09, INVOICE-F18

### PRINTING-F25 Poner en automático una impresora de red recién sacada de la caja
Estado: hecho
Actor: administrador, responsable
Pantalla: Impresoras (ventanas «Buscar impresoras» y «Configurar mi impresora de red»; solo dentro de la app de ERPlora)
Pasos:
1. Enchufa al router la impresora nueva. Sale de fábrica con una dirección fija (la Iggual, 192.168.1.100) que casi
   nunca es la de la red del local, y por eso «Buscar impresoras» no la ve.
2. En **Impresión → Impresoras**, pulsa «Buscar impresoras» y, en la ventana, «Configurar mi impresora de red».
3. Elige la marca de tu impresora de cable en «Marca» (hoy, «Iggual» y «Xprinter»). La app pregunta a las impresoras
   de esa marca y lista las que contestan, aunque estén en otra red: la nueva es la de «Dirección fija». La Xprinter la
   configura la app según la documentación del fabricante: aún no la hemos probado con una impresora.
4. Pulsa «Configurar» en la tuya. La app la pone en automático, la impresora se reinicia y unos segundos después
   vuelve con la dirección que le da el router.
5. Se abre «Nueva impresora» con su nombre («Iggual (192.168.100.174)»), su dirección y el puerto 9100 ya puestos, y
   sale «Impresora lista en 192.168.100.174: dale su función y guárdala.». Elige su «Función» y pulsa «Guardar», como
   al añadir una impresora por su dirección.
6. Una que ya estaba en automático dice «Añadir»: no se reinicia, se añade tal cual.
Entra: la marca y la impresora que eliges.
Sale: la impresora en automático, con su dirección nueva, y dada de alta en el negocio como en PRINTING-F03.
Si falla: si no contesta ninguna, «No ha contestado ninguna impresora Iggual.» (con la marca elegida) y «Comprueba que
está encendida y conectada al router con su cable.». Si la impresora no vuelve con su dirección nueva: «La impresora no ha vuelto con su
dirección nueva. Imprime su hoja de configuración con el botón de la impresora y sigue su manual para ponerla en
automático.». Si el dispositivo no llega a ella, «Este dispositivo no ha podido hablar con la impresora.». Sin permiso
para la red local, con la app sin vincular al negocio o si la búsqueda falla, los mismos avisos que en «Buscar
impresoras».
Si el negocio ya tenía una impresora en su dirección nueva: «La impresora está lista: el negocio ya la tenía en
192.168.100.174.», sin abrir «Nueva impresora». En un navegador, o con una app que aún no sabe configurar ninguna marca,
«Configurar mi impresora de red» no sale.
Implicados: PRINTING-F02, PRINTING-F03, PRINTING-F04, PRINTING-F27, HUB_APP-F34 (ERPlora/app)

### PRINTING-F26 Dejar la cuenta y el tique a la caja principal
Estado: hecho
Actor: administrador, responsable (el ajuste); empleado (cobra o pide la cuenta desde su móvil)
Pantalla: Ajustes; Vender y Ventas (de Ventas)
Pasos:
1. En **Impresión → Ajustes**, apaga «Los dispositivos sin impresora propia pueden imprimir la cuenta y el tique» y pulsa
   «Guardar ajustes». Nace encendido, que es como imprime hasta ahora todo dispositivo: lo que pide uno sin impresora
   propia sale por la impresora del negocio para esa función.
2. Desde entonces, en un dispositivo que no está dado de alta en **Impresión → Dispositivos** con una impresora de
   tiques activa propia (el móvil de un camarero, en el navegador), la ventana del tique y la de la cuenta no tienen
   botón de imprimir: en su lugar dicen «Este dispositivo no imprime la cuenta ni el tique: se imprimen en la caja principal.», y en **Ventas** la fila no
   ofrece «Reimprimir». La cuenta se pide al empleado de la caja principal.
3. Si la petición llega igualmente (una pantalla abierta antes del cambio, el asistente, la API), Impresión la rechaza
   con «La cuenta y el tique se imprimen en la caja principal: este dispositivo no tiene impresora de tiques propia.», y no se abre el diálogo de imprimir
   del dispositivo.
4. Cobrar desde ese dispositivo cobra igual: su tique no sale ni por la impresora ni por el diálogo del dispositivo, y
   se reimprime desde la caja principal.
5. La comanda de cocina y barra sale siempre, con el ajuste encendido o apagado, y las etiquetas, el cierre de caja y
   la página A4 de una factura siguen como hasta ahora. El dispositivo dado de alta con su impresora de tiques no
   cambia en nada.
Entra: el ajuste y el dispositivo desde el que se pide (la app de ERPlora y el navegador lo dicen en cada petición).
Sale: el ajuste guardado (avisa: `printing.settings.updated`); la cuenta, el tique o la factura en papel de tiques
pedidos desde otro dispositivo, rechazados con `printing.main_device_only`.
Si falla: sin ningún dispositivo dado de alta con su impresora de tiques, con el ajuste apagado nadie imprime la cuenta
ni el tique: se vuelve a encender o se da de alta la caja principal desde ella.
Implicados: PRINTING-F06, PRINTING-F07, PRINTING-F08, PRINTING-F09, PRINTING-F10, PRINTING-F18, PRINTING-F22,
SALE-F21, SALE-F29

### PRINTING-F27 Poner en marcha una impresora WiFi recién sacada de la caja
Estado: parcial — la app de ERPlora para Android, desde la versión 1.1.42, y la ventana «Configurar mi impresora de
red» hacen todos los pasos, también el camino a mano con «Poner los datos de mi impresora» y «Rellenar con una foto».
Probado con la impresora en una tableta con Android 17 y la app 1.1.44: el camino automático con la impresora emitiendo
su red de fábrica, como la dejan los pasos del botón; rechazar la pregunta de Android y repetir; el camino a mano con una
red de la impresora de otro nombre y con clave; la impresora que el negocio ya tenía, y una clave de WiFi con símbolos,
que la impresora guarda tal cual.
Con una impresora delante falta probar una clave de WiFi equivocada, que la deja sin red hasta repetir los pasos del
botón; la foto de una hoja de configuración de verdad; que la dirección que reparte su red sea la de la impresora
también en otras unidades, y una impresora de otra familia (ERPlora/app#123)
Actor: administrador, responsable
Pantalla: Impresoras (ventanas «Buscar impresoras» y «Configurar mi impresora de red»; solo dentro de la app de ERPlora
para Android 10 o superior)
Pasos:
1. Enciende la impresora nueva cerca de la tableta. No conoce la WiFi del negocio, y por eso «Buscar impresoras» no
   la ve.
2. En **Impresión → Impresoras**, pulsa «Buscar impresoras» y, en la ventana, «Configurar mi impresora de red».
3. Elige «Iggual WiFi» en «Marca». La opción solo sale si la app instalada sabe configurarla.
4. «Red WiFi» sale ya rellena con la red a la que está conectada la tableta. Escribe su clave en «Clave de la WiFi» y
   pulsa «Configurar». La clave solo viaja a la impresora: no se guarda en el Hub ni en ningún registro. Debajo sale
   desde el principio «Poner los datos de mi impresora», para quien ya tiene la hoja de configuración (paso 9).
5. Android pregunta si la tableta se conecta a la red de la impresora, «Printer»: acéptalo. La ventana dice
   «Conectando con la impresora…», que puede durar hasta un minuto: la app espera ese tiempo a que aparezca la red de
   la impresora antes de decir que no ha podido conectarse.
6. La tableta se une un momento a la red de la impresora, le pasa la WiFi del negocio con la dirección en automático,
   la reinicia y vuelve sola a su red. Después espera a la impresora: «Esperando a la impresora en la WiFi del
   negocio…». No hay que tocar la impresora.
7. La impresora aparece en la WiFi del negocio y se abre «Nueva impresora» con su nombre («Iggual WiFi
   (192.168.100.175)»), su dirección y el puerto 9100 ya puestos, y sale «Impresora lista en 192.168.100.175: dale su
   función y guárdala.». Elige su «Función» y pulsa «Guardar», como al añadir una impresora por su dirección.
8. Mientras la app trabaja, la ventana no se cierra hasta que acaba, como al configurar una impresora de cable:
   «Cancelar» solo la cierra antes de empezar o cuando ya hay un resultado.
9. «Poner los datos de mi impresora» sale desde que eliges la marca, y si la app no consigue conectar sola («La tableta
   no se ha podido conectar a la impresora.», abajo) sigue debajo de ese aviso y de los pasos del botón. Abre tres
   campos ya rellenos con los valores de fábrica: «Red de la impresora» (Printer), «Clave de esa red» (vacía: no
   tiene) y «Dirección de la impresora» (10.10.100.254), con «Corrígelos con lo que dice la hoja de configuración de tu impresora. Para imprimirla, enciende
   la impresora con FEED pulsado y suéltalo en cuanto empiece a imprimir: sale solo la hoja larga.».
10. En vez de escribirlos, «Rellenar con una foto»: haz una foto de la hoja de configuración o elige una ya hecha. El
    asistente lee de ella el modo, la red, su clave y la dirección, con la misma lectura de fotos que Gastos y el menú
    del día, y deja los campos rellenos para que los revises; no se manda nada a la impresora hasta que pulsas
    «Configurar». Con un plan sin asistente o con los mensajes del mes gastados (BASE-F104), «Rellenar con una foto»
    no sale y los campos se escriben a mano.
11. Revisa los campos y pulsa «Configurar»: la app se une a esa red y habla con esa dirección en vez de con
    las de fábrica, y sigue como en los pasos 5 a 7. La app toma la dirección de la impresora de la propia red de la
    impresora cuando puede, así que el campo de la dirección solo hace falta cuando no puede. La clave de la WiFi del
    negocio sigue siendo la que escribes en «Clave de la WiFi»: los datos de la impresora solo dicen dónde está.
Entra: la marca, la WiFi de la tableta y la clave que escribes, que solo pasa de camino a la impresora; en el camino a
mano, además, la red, la clave y la dirección de la impresora, escritas o leídas de la foto de su hoja.
Sale: la impresora en la WiFi del negocio, con la dirección que le da el router, y dada de alta en el negocio como en
PRINTING-F03. La clave de la WiFi no queda guardada en el Hub.
Si falla:
- si la tableta no llega a la red de la impresora, porque no la ve (lo normal con una impresora tal como sale de la
  caja, que busca una WiFi en vez de emitir la suya) o porque no se aceptó la pregunta de Android, «La tableta no se ha
  podido conectar a la impresora.» y «Acepta la conexión que pide Android. Si no encuentra la impresora, haz que emita
  su red:», con estos pasos y «Poner los datos de mi impresora» (paso 9):
  1. «Apaga la impresora.»
  2. «Enciéndela con FEED pulsado y no lo sueltes: imprime una hoja larga y, justo después, un papel corto. Suéltalo
     cuando salga el corto.»
  3. «Pulsa FEED una vez y espera otro papel corto. Está en chino: no hace falta leerlo.»
  4. «Pulsa FEED una vez más.»
  5. «Cuando imprima la hoja, pulsa «Configurar» en la tableta.»
- si la hoja de la foto dice que la impresora está en modo cliente («Run mode: STA»: busca una WiFi en vez de emitir
  la suya), no hay red a la que conectarse: «Tu impresora está buscando una WiFi en vez de emitir la suya. Haz que
  emita su red:», con los mismos pasos del botón;
- si de la foto no sale ningún dato, los campos se quedan como estaban, con «No hemos encontrado los datos de la
  impresora en esta foto.» y «Puedes escribirlos a mano.»; si el asistente no contesta o se acaban los mensajes del
  mes, lo dice como al leer un gasto (EXPENSE-F03) y los campos se escriben a mano;
- si la tableta llega a la impresora pero esta no contesta como las de su familia, «Esta impresora no es de las que la
  app sabe configurar.» y «Ponle la WiFi con el programa de su fabricante y después búscala con «Buscar
  impresoras».»;
- si después la impresora no aparece en la WiFi del negocio, «La impresora no ha aparecido en la WiFi del negocio.» y
  «Revisa la clave y que la red no sea solo WPA3, y vuelve a pulsar «Configurar». Puede que la impresora ya no emita
  su red: si la tableta no la encuentra, repite los pasos del botón.»; es el mismo aviso si la orden de reiniciarla no
  le llega, porque la app no exige respuesta a esa orden: la impresora sigue emitiendo su red y volver a pulsar
  «Configurar» lo repite todo;
- sin permiso para la red local o con la app sin vincular al negocio, los mismos avisos que en «Buscar impresoras»;
- cualquier otro fallo de la app, también si la tableta llega a la red de la impresora pero no puede pasarle la WiFi,
  «Este dispositivo no ha podido hablar con la impresora.», como al configurar una impresora de cable.
Si el negocio ya tenía una impresora en su dirección nueva: «La impresora está lista: el negocio ya la tenía en
192.168.100.175.», sin abrir «Nueva impresora». En un navegador no sale «Configurar mi impresora de red»; con una app
que no sabe configurar esta marca, o en un Android anterior al 10, «Iggual WiFi» no sale en «Marca».
Implicados: PRINTING-F03, PRINTING-F25, PRINTING-F28, EXPENSE-F02, EXPENSE-F03, COMBO-F20, BASE-F104,
HUB_APP-F36 (ERPlora/app)

### PRINTING-F28 Poner en marcha una impresora Epson WiFi recién sacada de la caja
Estado: no hecho — la app de ERPlora para Android y la ventana «Configurar mi impresora de red» la ponen en marcha
según la documentación de Epson, pero aún no la hemos probado con una impresora (ERPlora/app#153)
Actor: administrador, responsable
Pantalla: Impresoras (ventanas «Buscar impresoras» y «Configurar mi impresora de red»; solo dentro de la app de ERPlora
para Android 10 o superior)
Pasos:
1. Enciende la impresora sin cable de red. Así emite su propia red e imprime una hoja con su nombre, su contraseña y un
   código QR.
2. En **Impresión → Impresoras**, pulsa «Buscar impresoras» y, en la ventana, «Configurar mi impresora de red».
3. Elige «Epson WiFi» en «Marca». La opción solo sale si la app instalada sabe configurarla.
4. «Red WiFi» sale ya rellena con la red a la que está conectada la tableta. Escribe su clave en «Clave de la WiFi» y,
   en «Contraseña de la impresora», la que trae la hoja que ha impreso o la etiqueta de la impresora. Al pulsar
   «Configurar», cada uno de estos datos que falte sale marcado con «Rellena este campo.» y no se configura nada. Las claves solo viajan a la impresora: no se guardan en el Hub ni en ningún registro. Debajo
   sale desde el principio «Poner los datos de mi impresora», como en PRINTING-F27.
5. Pulsa «Configurar». Android pregunta si la tableta se conecta a la red de la impresora: acéptalo. La ventana dice
   «Conectando con la impresora…».
6. La app le pasa la WiFi del negocio y espera a que la impresora se reinicie sola, alrededor de un minuto: «Esperando
   a la impresora en la WiFi del negocio…». No hay que tocar la impresora.
7. La impresora aparece en la WiFi del negocio y se abre «Nueva impresora» con su nombre («Epson WiFi
   (192.168.100.176)»), su dirección y el puerto 9100 ya puestos, y sale «Impresora lista en 192.168.100.176: dale su
   función y guárdala.». Elige su «Función» y pulsa «Guardar», como al añadir una impresora por su dirección.
8. Mientras la app trabaja, la ventana no se cierra hasta que acaba, como en PRINTING-F27.
Entra: la marca, la WiFi de la tableta, su clave y la contraseña de la impresora, que solo pasan de camino a la
impresora.
Sale: la impresora en la WiFi del negocio, con la dirección que le da el router, y dada de alta en el negocio como en
PRINTING-F03. Ninguna clave queda guardada en el Hub. La app no sabe la MAC de esta impresora: si el router le cambia
después la dirección, la app no la sigue; búscala otra vez con «Buscar impresoras» o reserva su dirección en el router.
Si falla:
- si la tableta no llega a la red de la impresora, «La tableta no se ha podido conectar a la impresora.» y «Acepta la
  conexión que pide Android. Si no encuentra la impresora, enciéndela sin cable de red para que emita su red.», con
  «Poner los datos de mi impresora», como en PRINTING-F27: abre la red y la dirección de la impresora, vacías porque la
  app las busca sola, con «Cópialos de la hoja que imprime al encenderla sin cable de red.». Con esta marca no salen
  los pasos del botón de la Iggual ni «Rellenar con una foto»;
- si después la impresora no aparece en la WiFi del negocio, «La impresora no ha aparecido en la WiFi del negocio.» y
  «Revisa la clave y que la red no sea solo WPA3, y vuelve a pulsar «Configurar». Si la tableta ya no encuentra la
  impresora, apágala y enciéndela sin cable de red.»;
- si la tableta llega a la impresora pero esta no contesta como espera la app, «Esta impresora no es de las que la app
  sabe configurar.» y «Ponle la WiFi con el programa de su fabricante y después búscala con «Buscar impresoras».»;
- sin permiso para la red local, con la app sin vincular al negocio o con cualquier otro fallo de la app, los mismos
  avisos que en PRINTING-F27.
Si el negocio ya tenía una impresora en su dirección nueva: «La impresora está lista: el negocio ya la tenía en
192.168.100.176.», sin abrir «Nueva impresora». Con una app que no sabe configurar esta marca, o en un Android anterior
al 10, «Epson WiFi» no sale en «Marca».
Implicados: PRINTING-F03, PRINTING-F27, HUB_APP-F37 (ERPlora/app)

## Servicios: lo que entra y lo que sale

Las demás apps y el asistente usan Impresión por estas operaciones, por su nombre; nunca sus tablas.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los ajustes de impresión (los de fábrica si nunca se guardaron) | ver | F06, F26 | `printing.settings.get` |
| Las impresoras, con búsqueda por nombre, filtros (función, conexión, activa) y páginas, cada una con su estado | ver | F03, F04, F19, F25 | `printing.printer.list` |
| Una impresora por id o por nombre | ver | F04 | `printing.printer.get` |
| Los dispositivos que imprimen, por nombre, con sus impresoras, quién los dio de alta, cuándo se vieron por última vez y cuál es el que pregunta | ver | F18 | `printing.device.list` |
| Un dispositivo que imprime, por su id de alta, con sus impresoras (uno retirado ya no está) | ver | F16, F18 | `printing.device.detail` |
| El dispositivo dado de alta con un identificador, con sus impresoras (para el canal del dispositivo, al conectarse; sin ruta ni asistente) | imprimir | F18 | `printing.device.get` |
| El estado de una impresora (por id o nombre) | ver | F19 | `printing.printer.status` |
| La cola, del más reciente al más antiguo, con búsqueda por documento, filtros (estado, función, impresora) y páginas | ver | F01, F14 | `printing.job.list` |
| Un trabajo de la cola por id o por el número de su documento (el más reciente), con su título como lo pone la cola | ver | F14, F16 | `printing.job.get` |
| El resumen de la cola por función, con la impresora por la que sale cada una, cuántos trabajos no puede sacar ningún dispositivo dado de alta, cuántos llevan un minuto sin dispositivo encendido, cuántos llevan un minuto con una impresora que no contesta y por qué, y cuántos son «Desconocido» | ver | F01, F22 | `printing.job.summary` |
| Cuántos trabajos de una función son «Desconocido» (la campana «Revisa el papel de «…»»; sin ruta ni asistente: el resumen dice lo mismo) | ver | F01 | `printing.job.count_unknown` |
| Cuántos trabajos de una función son «Fallido» (la campana «Falló la impresión en «…»» de Cocina y Barra; sin ruta ni asistente: el resumen dice lo mismo) | ver | F01 | `printing.job.count_failed` |
| Si una función tiene un dispositivo dado de alta que la imprime, encendido o no (el paso del Inicio), y cuántos de sus trabajos llevan un minuto o más en cola sin que nada los saque: sin un dispositivo encendido o con su impresora sin contestar (la campana) | ver | F01 | `printing.device.coverage` |
| Si la estación de una función responde ahora: lista (un dispositivo dado de alta que la imprime ha dado señales en los últimos 90 s y su impresora contesta), sin conectar (dado de alta, pero callado, o su impresora no contesta, con lo que dijo el dispositivo) o sin configurar (ninguno); para la fila de salud del Inicio y la tarjeta «Tu impresora» | ver | F21 | `printing.device.health` |
| Si el dispositivo que pregunta puede imprimir la cuenta y el tique: siempre con el ajuste encendido; apagado, solo uno dado de alta con su impresora de tiques activa (para esconder los botones de imprimir; sin ruta ni asistente) | imprimir | F26 | `printing.device.can_print_receipts` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Guarda los ajustes (solo lo que se manda) | ajustes | F06, F26 | `printing.settings.update` |
| Da de alta una impresora | ajustes | F03, F25, F27, F28 | `printing.printer.create` |
| Cambia una impresora, o la desactiva y activa | ajustes | F04 | `printing.printer.update` |
| Encola la hoja de prueba de una impresora, o su prueba por letras | imprimir | F05 | `printing.printer.test` |
| Encola la prueba del cajón de una impresora: lo abre sin imprimir nada | imprimir | F23 | `printing.printer.test_drawer` |
| Encola un documento (idempotente por su clave) | imprimir | F07–F13, F16, F17, F22, F26 | `printing.job.create` |
| Da de alta el dispositivo desde el que se pide, con su nombre y sus impresoras | ajustes | F18 | `printing.device.register` |
| Cambia el nombre o las impresoras de un dispositivo | ajustes | F18 | `printing.device.update` |
| Retira un dispositivo: ya no imprime | ajustes | F18 | `printing.device.retire` |
| Apunta que el dispositivo dado de alta con un identificador está ahí (para el canal del dispositivo, al conectarse y en cada latido; sin ruta, sin asistente y sin aviso) | imprimir | F18 | `printing.device.seen` |
| Da al dispositivo dado de alta el siguiente trabajo de sus impresoras | imprimir | F18 | `printing.job.claim` |
| Confirma un trabajo impreso | imprimir | F18 | `printing.job.complete` |
| Avisa de que un trabajo no salió, o de que no se sabe si salió | imprimir | F18 | `printing.job.fail` |
| Devuelve a la cola un trabajo fallido, desconocido o sin respuesta | cola | F14 | `printing.job.retry` |
| Cancela un trabajo | cola | F14 | `printing.job.cancel` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Ajustes guardados | Guardar los ajustes | Qué campos cambiaron | `printing.settings.updated` |
| Impresora nueva | Dar de alta una impresora | Cuál | `printing.printer.created` |
| Impresora cambiada | Editarla, desactivarla o activarla | Cuál y qué campos | `printing.printer.updated` |
| Trabajo en cola | Encolar (también reintentar) | El trabajo, su función y su impresora | `printing.job.queued` |
| Trabajo enviado | Un dispositivo lo recoge | El trabajo y su impresora | `printing.job.claimed` |
| Trabajo impreso | El dispositivo confirma | El trabajo | `printing.job.printed` |
| Trabajo fallido | El dispositivo avisa de que no pudo imprimirlo | El trabajo y si ya no se reintenta | `printing.job.failed` |
| No se sabe si salió | La impresora se cortó a medias, o el dispositivo no contestó en su plazo: queda «Desconocido» | El trabajo | `printing.job.outcome_unknown` |
| Trabajo devuelto a la cola | Reintentar | El trabajo | `printing.job.retried` |
| Trabajo cancelado | Cancelar | El trabajo | `printing.job.cancelled` |
| Trabajos olvidados | La limpieza programada borra lo terminado hace más de 30 días | Cuántos | `printing.job.pruned` |
| Dispositivo dado de alta | Darlo de alta (o imprimir por primera vez desde él quien gestiona las impresoras) | Cuál (su registro, nunca su identificador) | `printing.device.registered` |
| Dispositivo cambiado | Cambiar su nombre o sus impresoras (o imprimir desde él en otra impresora quien gestiona las impresoras) | Cuál | `printing.device.updated` |
| Dispositivo retirado | Retirarlo | Cuál | `printing.device.retired` |

Los avisos no llevan el documento (puede tener el nombre o el NIF de un cliente): solo ids.

### A qué reacciona

A nada. Las apps que imprimen llaman a `printing.job.create` por su nombre, dentro de su propia
transacción (la de la venta, la del cierre), y no esperan a un aviso.

### Lo que necesita de otras apps

Nada (`requires = []`). No lee modelos de nadie: quien imprime manda el documento ya compuesto. De la plataforma
lee el logo del negocio para el papel (`base.queries.business_logo.print_logo`, PRINTING-F24).

### Quién la usa

| App | Para qué | Servicio |
|---|---|---|
| Ventas | Tique al cobrar (con el cajón si entró efectivo), reimpresión y cuenta de la mesa | `printing.job.create` |
| Ventas | Si este dispositivo puede imprimir la cuenta y el tique, para esconder sus botones de imprimir | `printing.device.can_print_receipts` |
| Facturación | La página A4 de una factura, para la impresora del sistema | `printing.job.create` |
| Caja | Informe X y Z | `printing.job.create` |
| Inventario | Etiqueta de código de barras | `printing.job.create` |
| Cocina | La comanda de cada estación y su reimpresión, solo si hay una impresora activa de su función | `printing.printer.list`, `printing.job.create` |
| `base` (`/ws/print`) | Entregar y confirmar trabajos | `printing.job.claim`, `printing.job.complete`, `printing.job.fail` |
| `base` (Inicio y campana) | «Configura la impresora» y «Nadie está imprimiendo «…»» | `printing.device.coverage` |
| `base` (campana) | «Revisa el papel de «…»» | `printing.job.count_unknown` |
| `base` (campana) | «Falló la impresión en «…»» (Cocina y Barra) | `printing.job.count_failed` |
| `base` (fila de salud del Inicio) | «Impresora lista», «Impresora sin conectar» o «Impresora sin configurar» | `printing.device.health` |

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver impresoras, ajustes y cola | sí | sí | sí | sí | `printing.view_settings` |
| Impresoras, dispositivos que imprimen y ajustes | sí | sí | sí | no | `printing.manage_settings` |
| Imprimir (pedir, probar la impresora y el cajón y, desde un dispositivo dado de alta, recoger y confirmar) | sí | sí | sí | sí | `printing.print` |
| Reintentar y cancelar trabajos | sí | sí | no | no | `printing.manage_jobs` |

## Para quien lo mantiene

### Contrato con la plataforma

**Lo que pide cada app (`printing.job.create`).** La entrada es la del cuadro; los importes van en
unidades de la moneda (12.50), con `decimals` si no son 2, y las fechas, ya escritas:

| Campo | Qué es |
|---|---|
| `job_key` | Clave de idempotencia de quien pide (≤ 128): dos peticiones con la misma clave son **un** trabajo; la segunda contesta `duplicate: true` con el que ya estaba. Sin clave, Impresión pone una. |
| `document_type` | Uno de los que la impresora sabe pintar: `receipt`, `kitchen_order`, `invoice`, `delivery_note`, `barcode_label`, `cash_session_report`, `prebill`, `qr_card`, `generic`. Otro es 422. |
| `document` | El documento **estructurado** (objeto JSON, ≤ 512 KB): nunca HTML para una térmica. Los campos son los que lee `crates/peripherals/src/escpos` de la app (abajo). |
| `format` | `receipt` (térmica, de fábrica) o `a4` (impresora del sistema). |
| `html` | La página A4 completa (≤ 2 MB, sin scripts) cuando `format` es `a4`; obligatoria entonces y prohibida si no. |
| `usage` | La función: `receipt`, `kitchen`, `bar` o `label`. Sin ella sale del documento: `kitchen_order` → cocina, `barcode_label` → etiquetas, el resto → tiques. |
| `printer` | Una impresora concreta por id o por nombre («Cocina»); sin ella, la de la función (ajustes), o la primera activa con esa función, o ninguna (espera). |
| `copies` | De 1 a 5; sin ella, las copias del tique de los ajustes para `receipt` y 1 para lo demás. |
| `automatic` | `true` = la impresión sola al cobrar: respeta «Imprimir tique al cobrar» (apagado → nada en cola, `skipped: "print_on_sale_off"`) y añade «Abrir cajón al cobrar» (`open_drawer`; con el tique apagado y el cajón encendido, encola un trabajo solo de cajón). |
| `source_app`, `source_ref` | Quién lo pide y qué documento es («sale», «T-000123»): lo que se ve en la cola. |

Si el documento no trae `locale`, Impresión pone el idioma de quien lo pide; si no trae `decimals`
(salvo en `generic`, que imprime todas sus claves), los de la moneda (`currency`, ISO 4217; sin ella,
la del negocio, que Impresión pregunta a `base.operations.business_currency` como toda app que cobra
(BASE-F50), sin copia propia: la de su país que contesta `base.business.get`, y en el hub de ERPlora
la del país emisor; nunca un euro fijo): un tique en yenes sale sin decimales y uno en dinares
tunecinos, con tres. Los decimales los pone el servidor (CLDR), nunca el navegador
(`tests/test_business_currency.py`, hub#2129). Igual, y de la misma moneda, el `currency_symbol` que no
traiga: el símbolo con que CLDR la escribe en el idioma de quien lo pide (`base.business.currency_symbol`:
«€»; en inglés, «$» y «£»; en español, «US$»; el código cuando CLDR no tiene otro, «PLN»), que la app pone
junto a cada importe según el idioma del papel («26,50 €» en español, «€26.50» en inglés). Una app del
dispositivo que aún no lo lee imprime los importes sin símbolo (hub#2920).
Un valor que no es JSON (un `Decimal`, una fecha) es 422, nunca un error del servidor.

El `logo` lo pone siempre Impresión, nunca quien pide (`documents.LOGO_DOCUMENTS`, PRINTING-F24): en `receipt`,
`prebill` e `invoice` de la impresora de tiques, con el negocio con logo y «Imprimir el logo» encendido, la clave de
arriba `logo: {"width", "height", "data"}`: `width` en puntos, múltiplo de 8 y como mucho 384; `height`, como mucho
200; `data`, en base64, las filas de arriba abajo, cada una de `width / 8` bytes empaquetados de izquierda a derecha,
el bit más alto primero, 1 = negro. Sin la clave, el papel no lleva logo; un `logo` que traiga quien pide se descarta.
Los puntos los hace la plataforma una sola vez al subir el logo (BASE-F134), así que encolar no convierte imágenes.
El tope de 512 KB vale para el documento ya con el logo.

Campos del documento que lee la impresora (los demás se ignoran):

- `date` (en `receipt`, `invoice`, `prebill` y `cash_session_report`) y `time` (en `kitchen_order`): el
  momento de lo que cuenta el papel, ya escrito en el reloj del negocio tal como se imprime, `21/11/2026 15:41`
  y `15:41` (`base.business.paper_date` y `paper_time`). Es el cobro de la venta en el tique y en todas sus
  copias, el momento de pedir la cuenta, el cierre de la sesión en el Z (en el X, el momento de imprimirlo), el
  envío de la ronda en la comanda y en sus copias, y la anulación en la hoja de lo anulado. Una app del
  dispositivo que aún no los lee imprime su propia hora (ERPlora/app#77).
- `receipt` e `invoice`: `business_name`, `business_address`, `vat_number`, `phone`, `receipt_id`, `date`,
  `duplicate`, `rectifying`, `cashier`, `customer_name`, `customer_tax_id`, `customer_address`,
  `items` (`name`, `quantity`, `unit`, `unit_price`, `price_per`, `total`, `notes`, `components`, `modifiers`),
  `subtotal`,
  `tax_amount`, `tax_label`, `tax_breakdown` (`rate`, `base`, `tax`, `label`), `discount`, `total`,
  `payment_method`, `paid`, `added` (`label`, `amount`: lo que otra app añadió al pago, como la propina; un
  renglón cada uno entre lo pagado y el cambio, fuera del total, SALE-F39), `change`, `qr_data`, `qr_heading`,
  `qr_legend`, `receipt_header`,
  `receipt_footer`, `claim_*`, `promo_*`, `decimals`, `currency_symbol`, `locale`. Una `invoice` exige `vat_number`,
  `receipt_id`, `customer_name`, `customer_tax_id` y `tax_breakdown` no vacío (422 si falta). `label` es el texto
  de la fila del desglose («IGIC 7 %») y `tax_label`, el nombre de la línea única del impuesto («IGIC»): la app los
  escribe tal cual y, sin ellos, pone «IVA». Esa línea única la llevan la cuenta, la factura completa y el tique de
  una app que aún no imprime el desglose.
- En una línea vendida al peso o por medida, `unit` es la unidad de su cantidad (`kg`, `g`), `unit_price` su
  precio y `price_per` la cantidad a la que se refiere ese precio (`kg`, `100 g`; vacío en un precio por
  unidad): la app imprime el nombre con su importe y, debajo, «0,5 kg x 32,00 € / kg». Una línea por unidades
  no lleva ninguno y sale «2x Café». Una app del dispositivo que aún no los lee imprime «0,5x».
- `prebill`: lo mismo sin número, QR ni pago, con `notice`; exige `items` no vacío. La app del dispositivo no
  pinta `vat_number` en este papel: Ventas manda el NIF como última línea de `business_address` (SALE-F21).
- `kitchen_order`: `order_number`, `round_number`, `time`, `table`, `waiter`, `label`, `priority`, `allergy`, `items`
  (`name`, `quantity`, `modifiers`, `notes`, `combo_name`, `combo_ref`); `modifiers` es una lista de textos que
  la impresora pinta un renglón cada uno, en negrita, antes de `notes`: Cocina pone primero los de la alergia del
  cliente (`*** ALERGIA: GLUTEN ***`, `*** LLEVA: GLUTEN ***`) y después los suplementos en el orden elegido
  (KITCHEN-F32). `allergy` es la marca de la cabecera (`!! ALERGIA !!`, vacía sin alergia en la hoja). La app del
  dispositivo pinta bajo el número, en este orden, el texto de `priority` tal como llega (`HIGH`, el del contrato
  anterior, sale como su marca de urgente), el de `allergy` y la marca de copia cuando `duplicate` es verdadero.
- `barcode_label`: `product_name`, `barcode`, `price` y `price_per`: a qué cantidad se refiere el precio (`kg`,
  `100 g`; vacío en un precio por unidad), que la app imprime detrás del precio («32,00 € / kg»).
- `cash_session_report`: `receipt_id` (la sesión), `date`, `cashier`, `opening_balance`, `closing_balance`,
  `transactions` (`label`, `amount`).
- `delivery_note`: `receipt_id`, `customer_name`, `delivery_address`, `items` (`name`, `quantity`).
- `qr_card`, la tarjeta de un QR: `title` (lo que nombra, «Mesa 4»), `detail` (una línea debajo, su zona), `scan`
  (lo que hace escanear, «Escanea para pedir») y `qr_data` (la dirección que abre su QR). Exige `qr_data`
  (422 si falta). La app del dispositivo la pinta de arriba abajo, con el QR a unos 35 mm (HUB_PERIPHERALS-F17 de
  ERPlora/app). Una app del dispositivo anterior a este papel rechaza el trabajo (`unknown_document_type`): vuelve a
  la cola hasta 5 entregas y queda fallido con «Este dispositivo no ha podido preparar el documento. Actualiza la app
  de ERPlora.». La pide la tarjeta de un QR de la plataforma (`base.qr_card.print`, BASE-F141), una por
  tarjeta, con la función Recibo: hoy, desde los QR de las mesas de Pedidos online y su orden del asistente
  (`online_order.qr_code.print`, ONLINE_ORDER-F02).
- `generic`: `title` y cualquier par clave–valor.

**Lo que hace `base` con `/ws/print`.** El protocolo: `hello` con la sesión en el primer mensaje y el `deviceId`, `ready`, `claim`, `job`,
`done`/`failed`, `ack`, `beat`, `wake`, `idle`, `error`. Lo de Impresión es el estado de la cola; el
canal llama a sus operaciones con el contexto de la sesión del dispositivo:

1. `claim` → `printing.job.claim` con `printers` (los ids de las impresoras del negocio que ese
   dispositivo alcanza: las de su alta, que da `printing.device.get` por su `deviceId`) y `device` (su
   `deviceId`, el mismo `X-Device-Id` con el que la SPA lo dio de alta). Un `deviceId` sin alta (o retirado) →
   403 `printing.device_not_registered`; una impresora que no es de su alta → 403
   `printing.printer_not_on_device`; con la sesión de quien gestiona las impresoras, el dispositivo queda dado de
   alta (o suma la impresora) en vez de rechazarse. Contesta `{"job": null}` (→ `idle`) o el trabajo:
   `{"id", "kind", "printer_id", "target", "paper_width", "profile", "document_type", "document", "copy_document", "format", "html", "copies", "open_drawer", "attempts", "leased_until"}`.
   `profile` es el perfil de impresión de la impresora (PRINTING-F03):
   `{"paper_width", "print_mode", "graphic_command", "encoding", "code_table", "auto_cut"}`, con `code_table`
   nulo cuando no se elige tabla; es nulo en la impresora del sistema, que no compone ESC/POS. `base` pasa a
   camelCase solo las claves de primer nivel del trabajo, así que `profile` llega al dispositivo con sus claves
   como las escribe Impresión (`base/tests/test_ws_print_draining.py`).
2. El dispositivo lo imprime con los comandos nativos de la app, que reciben además el perfil, como argumento
   opcional `profile` = `{paperWidth, printMode, graphicCommand, encoding, codeTable, autoCut}` (`jobOf` de
   `print-job.ts` lo pasa a camelCase y `device-printer.ts` lo añade solo cuando el trabajo lo trae). Una versión
   de la app anterior al perfil lo ignora e imprime texto en CP437, sin tabla, a 32 caracteres por línea; la que lo
   lee imprime así también cuando no le llega.
   - `kind = "document"` y `format = "receipt"`: `erplora_print(printerId = target, documentType, data = document, jobId = id, profile)` una vez y, si `copies` > 1, `erplora_print(…, data = copy_document, …)` las `copies − 1` restantes. En un `receipt` o una `invoice`, `copy_document` es el documento con `"duplicate": true`: la app imprime «DUPLICADO» (`escpos.rs`) y nunca sale un segundo original (RD 1619/2012, art. 14.4). Una página A4 se imprime una vez;
   - `kind = "document"` y `format = "a4"`: `print_document(html)`;
   - `kind = "test_page"`: `erplora_test_print(printerId = target, data = document, profile)` (en la impresora del sistema, `print_document(html)`);
   - `kind = "drawer"`, o `open_drawer: true` después de imprimir: `erplora_open_drawer(printerId = target)`.
   `target` es el `printer_id` que entiende la app: `network:<ip>:<puerto>`, `bluetooth:<MAC>`,
   `usb:<cola>` o `system`.
3. `done` → `printing.job.complete` con `device` y `attempt` (`{"confirmed": true}` → `ack`); se acepta
   también si el trabajo ya quedó `unknown` o volvió a la cola, siempre que sea del mismo dispositivo (el de su alta,
   no retirado).
   `failed` → `printing.job.fail` con el error, `device`, `attempt` y `delivery`; solo vale para la entrega en curso. El
   error es el código de la app (`printer_unreachable`, `io_error`, `bluetooth_permission_denied`,
   `invalid_printer_address`, `unknown_document_type`, `invalid_payload`, `print_outcome_unknown`), que el
   servidor dice en palabras (`device_error` de `queries/words.py`, en `detail` de cada trabajo y en `last_error_text` de
   cada impresora); cualquier otro texto se enseña tal cual. `delivery` es
   `not_sent` (de fábrica: no llegó nada a la impresora, el trabajo vuelve a la cola hasta 5 entregas) o `unknown`
   (parte ya escrita: el trabajo queda `unknown`). La app rechaza `erplora_print`, `erplora_test_print` o
   `erplora_open_drawer` con el código `print_outcome_unknown` cuando escribió parte del trabajo y después falló la
   conexión; `deliveryOf` de `print-job.ts` lo mira por el código, nunca por el texto, y `print-channel.ts` manda
   entonces `delivery: "unknown"`. También manda `unknown` cuando una copia falla, por cualquier motivo, después de que
   otra ya saliera (`PrintedInPart` de `device-printer.ts`): reimprimir el trabajo sacaría otro original. Un fallo
   antes de que salga ninguna copia sigue la regla de siempre.
   Otro dispositivo, uno sin alta u otra entrega → 409 `printing.job_not_yours`.
4. `wake`: tras el COMMIT de un trabajo nuevo llega el aviso `printing.job.queued` por la BD de control
   (el mismo NOTIFY que `/api/live`); el canal despierta a los dispositivos de esa impresora o función.
   Es un empujón: el documento solo viaja en la respuesta a `claim`.
5. Quién puede ser dispositivo de impresión es de Impresión (`PrintDevice`, hub#342): lo da de alta `printing.device.register` desde el propio dispositivo (su `X-Device-Id`), con
   `printing.manage_settings`; el permiso de las tres operaciones sigue siendo `printing.print`, pero solo vale
   desde un dispositivo dado de alta. El dispositivo se guarda por el SHA-256 de su identificador, nunca por el
   identificador (es su credencial, hub#2551): ni la cola ni la lista lo enseñan. `hello` lee las
   impresoras del dispositivo con `printing.device.get` y rechaza el que no tiene alta (`base`, hub#135) y el
   retirado (`retired: true`), este con cualquier sesión, también la de quien gestiona las impresoras, que solo
   empareja un dispositivo nuevo; un `beat` del retirado contesta `refreshed: 0`.
   El cliente del canal solo se conecta con el alta hecha (punto 7), así que el alta al imprimir la hace la cola:
   `pair_asking_device` de `services/devices.py`, tras encolar en `printing.job.create`, `printing.printer.test` y
   `printing.printer.test_drawer`, da de alta el `X-Device-Id` de la petición como «Dispositivo N» con la impresora del
   trabajo si es nuevo (ni dado de alta ni retirado), la sesión tiene `printing.manage_settings`, la petición viene de la
   app (cabecera `X-Native-App: 1`, que `@erplora/ui` pone dentro de la app; `in_the_app` de `queries/device_reads.py`)
   y ningún dispositivo dado de alta llega a esa impresora. Lo deja visto en ese momento, así que `waits_for_device` de
   la respuesta ya es `false`. Tests: `tests/test_services_devices.py`.
6. **Presencia**:
   `PrintingConfig.print_presence = "printing.device.seen"` (`base.E006`). `/ws/print` la ejecuta en el `hello` y en
   cada `beat` de un dispositivo que imprime para alguna impresora, como mucho una vez cada `PRESENCE_SECONDS` (15 s),
   con el contexto de la sesión del dispositivo: por eso pide `printing.print`, que tiene el empleado (con
   `printing.manage_settings` la presencia de la caja de un empleado nunca se grabaría: el canal solo deja un aviso
   en el log). Escribe `last_seen_at` del alta no retirada con ese `deviceId` (`{"seen": true}`; si no, `false`, sin
   dar de alta nada) y no registra evento. `printing.device.register` y `printing.job.claim` también la escriben.
   Las tres apuntan además `hub_device`: el `TrustedDevice` de base que nombra la cookie `hub_device` de la petición
   (`base.queries.devices.device_of`), o nada sin ella (una llave de API). El tope de dispositivos del plan marca ese
   dispositivo con `ended_reason = device_limit` al cerrar su sesión (BASE-F57) y lo limpia en la siguiente entrada:
   `ended_by_the_device_limit()` de base da esos dispositivos, y `signed_out` de `printing.device.list` (y de cada
   fila) y de cada función de `printing.job.summary` sale de ahí. Sin clave ajena: la fila de base se borra con su
   dispositivo y la de Impresión se queda. Tests: `tests/test_signed_out_by_the_plan.py` y el del socket en
   `tests/test_presence.py`.
   Antes de que una entrada en otro dispositivo cierre esa sesión, base pregunta qué hace cada dispositivo que se
   quedaría fuera (`PrintingConfig.device_duties = "printing.device.duties"`, BASE-F57): la consulta da, para los
   `TrustedDevice` que se le piden, una línea por alta no retirada con alguna impresora activa («Imprime en Barra,
   Cocina», las impresoras por nombre). Sin ruta ni asistente, como la presencia. Tests:
   `tests/test_device_duties.py`.
   La campana (`printing.device.coverage`, `count`) cuenta los trabajos en cola desde hace `STALLED_AFTER` (60 s,
   `UNDRAINED_ALERT_SECONDS`) o más que ningún dispositivo con `last_seen_at` en los últimos `SEEN_WITHIN` (90 s,
   `HOST_TTL_SECONDS`) puede sacar; `configured` (el paso del Inicio) y `unattended` del resumen siguen mirando solo
   el alta. Como esa cifra cambia sin evento, `bell_refresh_every = {"stalled_<función>": 30}` (`base.E007`): la
   campana la vuelve a leer cada 30 s, el `POLL_MS` de `print-alert.ts`. Tests: `tests/test_queries_waiting.py`,
   `tests/test_services_devices.py`, `tests/test_presence.py` (por el socket de verdad, con un empleado) y
   `tests/test_integration_home.py`.
7. **El cliente del canal en el dispositivo**.
   `frontend/components/PrintHost.vue` es la pieza de fondo de Impresión: una ruta de
   `frontend/routes.ts` con `meta.background`, que el shell de `@erplora/ui` deja fuera del router y monta junto al
   panel en todas las pantallas mientras hay sesión. Solo dentro de la app (con `window.__TAURI__.core.invoke`) sigue
   en vivo `printing.device.list` (`limit: 100`, como Dispositivos) y pasa los ids de las impresoras **activas** de la
   fila `this_device` a `usePrintHost` de `@erplora/ui/shell`; sin fila, o sin ninguna activa, no se conecta. El
   bucle (`hello` con `deviceId` = `LiveClient.deviceId`, el mismo `X-Device-Id` del alta, y `printers`; un `claim`
   por función; `done`/`failed` con el error del dispositivo cortado a 500 y, en `failed`, su `delivery`; `beat` cada `heartbeatSeconds`; `wake`;
   reconexión de 1 s a 30 s; cierre 44xx o `refreshed: 0` = para) es `print-channel.ts` del SDK, y los comandos del
   punto 2 los llama `device-printer.ts` del shell (con el reintento mientras la app dice `not_the_linked_hub`). Un
   cajón que no se abre tras el papel no falla el trabajo (se imprimiría otra vez): `onDrawerFailed` saca el aviso
   `printing.host.drawerFailed` (con el nombre de la impresora de la fila) y deja la línea `[print-host]` en la
   consola. Tests: `frontend/components/PrintHost.test.ts`, los de `packages/ui` (`print-channel`, `device-printer`,
   `print-host`) y la e2e `tests/e2e/printing-ws-client.spec.ts` contra el `/ws/print` real.

**La tarjeta de Sistema** (hub#683, PRINTING-F21). `PrintingConfig.system_cards` declara «printer», que pinta
`frontend/components/SystemPrinterCard.vue`, con `printing.view_settings` (`base.E015`); `base.system.cards` la lista
solo con Impresión encendida y `SystemAppCards.vue` de `base` la monta bajo «Uso y plan». Las
descargas salen de `hub-home.app_downloads` (`base/spa.py`) por `useAppDownloads` de `base`, solo en un navegador, y
cada botón sale por `openExternalLink`. La tarjeta pide una vez, al montarse, `printing.device.health` de los tiques
(abajo) y pinta su estado con `HEALTH_PILLS` de `base/frontend/lib/home-health.ts`, la misma tabla de colores que la
fila del Inicio; si la lectura falla, `unknown`. Tests: `tests/test_apps.py`,
`tests/test_integration_home.py` y `frontend/components/SystemPrinterCard.test.ts`.

**La fila de salud del Inicio** (hub#573, BASE-F02). `printing.device.health` (`queries/health.py`, con su esquema en
`schemas/health.py`; `GET /api/printing/devices/health`) dice de una función `ok` si un dispositivo dado de alta que
llega a una impresora activa suya en papel de tique ha dado señales en los últimos `SEEN_WITHIN` (90 s), `no_signal`
si lo hay pero ninguno ha dado señales y `not_configured` si no hay ninguno. «Dado de alta» es el `configured` de
`printing.device.coverage` y «ha dado señales», lo que la campana llama un dispositivo que está: las tres lecturas usan
las mismas reglas. `SEEN_WITHIN` vive en `queries/device_reads.py`. `PrintingConfig.health` la declara con los tiques, para
quien ve Impresión (`printing.view_settings`), con «Configurar la impresión» hacia `/printing/printers` (`base.E021`).
Tests: `tests/test_queries_health.py` y `tests/test_integration_home_health.py`.

**Lo que se pide a cada app** (no se toca desde aquí):

- **Ventas** (`sale`): al cobrar, llamar a `printing.job.create` con el tique (`receipt`,
  `automatic: true`, `job_key` = `sale-<id>-receipt`, `source_app: "sale"`, `source_ref` = número) en
  la transacción del cobro, sin caerse si Impresión está apagada; en «Imprimir» de la ficha, lo mismo
  con `duplicate: true` y otra clave; en «Imprimir cuenta», `prebill`. Los importes en unidades
  (céntimos / 100).
- **Facturación** (`invoice`): «Imprimir» → `invoice` (térmica) o su página A4
  (`templates/invoice/invoice.html`) con `format: "a4"`.
- **Caja** (`cash_register`): «Imprimir» del detalle → `cash_session_report`.
- **Inventario** (`inventory`, INVENTORY-F25): ya lo hace — «Imprimir código de barras» →
  `inventory.product.print_label` → `barcode_label` con `product_name`, `barcode` = SKU, `price` en unidades y
  `price_per` (PRINTING-F12).
- **Cocina** (`kitchen`): ya lo hace — `kitchen_order` por estación (cada plato con sus suplementos en
  `modifiers` y su nota en `notes`), `usage` `kitchen` o `bar` o la impresora de la estación, en un savepoint
  de su transacción (KITCHEN-F08, F09).

- Anatomía completa: `apps.py`, `models.py`, `migrations/`, `schemas/`, `documents.py` (el
  vocabulario y las comprobaciones del documento), `queries/`, `services/`, `events.py`,
  `live.py`, `api.py`, `admin.py`, `templates/printing/`, `locale/`, `frontend/` y un
  `tests/test_<fichero>.py` por fichero, más `tests/test_integration_sale.py` (una venta real de Ventas
  encolada por nombre) y `tests/test_integration_kitchen.py` (la comanda y la reimpresión reales de
  Cocina, por estación) y `tests/test_integration_inventory.py` (la etiqueta real de Inventario: espera sin
  impresora de etiquetas, la tarjeta lo cuenta y la recoge la primera que la tenga).
- **`requires = []`**: Impresión no lee modelos de nadie. Quien imprime compone el documento.
- **Modelos**: `Settings` (una fila; sin ella valen los de fábrica), `Printer` (nunca se borra: la
  cola la nombra; nombre único sin distinguir mayúsculas), `PrintDevice` (el dispositivo que imprime: nombre,
  `key` = SHA-256 de su identificador, sus impresoras, quién y cuándo lo dio de alta, su última petición, el
  dispositivo del negocio de su sesión (`hub_device`) y, retirado, quién y cuándo; nunca se borra) y `PrintJob` (la cola: clave única
  `job_key`, tipo, documento, HTML, formato, función, impresora, copias, cajón, estado, intentos,
  plazo, dispositivo —su alta y su nombre—, último error y los sellos de quién reintentó o canceló). Nadie borra un trabajo a
  mano: la tarea programada `prune` (`printing.job.prune`, `23 * * * *`, como sistema y sin ruta) borra los
  terminados (`done`, `cancelled`, `failed`, `unknown`) 30 días después de acabar (un `unknown`, de su último
  `sent_at`), 500 como mucho por pasada. Corre por demanda: su `pending`, `printing.job.next_prune`
  (`queries/scheduled_pending.py`, solo del sistema y sin ruta), dice cuándo cumple `KEEP_FINISHED` (30 días) el
  trabajo acabado más viejo (`ended_jobs` de `queries/jobs.py`, el mismo filtro que usa la poda), o ninguna, y
  entonces el worker no entra en el negocio por ella; si la hay, corre en el primer minuto 23 desde esa hora. La hora
  se rehace al terminar cada ejecución y al final de cada visita: acabar un trabajo (imprimirlo, cancelarlo, que falle
  o quede «Desconocido») graba su evento y su aviso trae la visita (`tests/test_scheduled_pending.py`).
- **Estados**: `pending` → (`claim`) `sent` → (`complete`) `done`; `sent` → (`fail`, `delivery: "not_sent"`)
  `pending` hasta 5 intentos, después `failed`; `sent` → (`fail`, `delivery: "unknown"`) `unknown`; `sent` con el
  plazo vencido (90 s) pasa a `unknown`, con «El dispositivo no contestó.», en el siguiente `claim` (de cualquier
  dispositivo): el Hub no sabe si salió el papel. Un `unknown` no se entrega solo nunca más (`printing.job.outcome_unknown`;
  la campana «Revisa el papel de «…»» lo cuenta con `printing.job.count_unknown`). `failed`, `unknown` o `sent`
  vencido → (`retry`) `pending` con los intentos a cero (también un `pending`, que va a la impresora de su función de
  ahora); `pending`, `failed`, `unknown` o `sent` vencido → (`cancel`) `cancelled`. Un `done` tardío del mismo
  dispositivo se acepta desde `unknown` y desde `pending`. `attempts` cuenta
  entregas, no fallos: un dispositivo que se cae también gasta un intento.
- **Concurrencia**: `claim` bloquea el trabajo con `SELECT … FOR UPDATE SKIP LOCKED`: dos
  dispositivos a la vez nunca reciben el mismo. `complete`, `fail`, `retry` y `cancel` bloquean la
  fila (`select_for_update`). La clave `job_key` es única en la BD: dos peticiones a la vez encolan una.
- **Impresora de un trabajo**: la pedida; si no, la de su función en los ajustes (activa y
  compatible); si no, la primera activa con esa función por nombre; si no, ninguna: espera, y la
  recoge el primer dispositivo con una impresora compatible de esa función. Compatible: la del sistema
  imprime `a4` y las térmicas `receipt`. Reintentar vuelve a elegir si la suya ya no está activa.
  Cocina no llega a ese «ninguna»: sin impresora activa de la función no pide la hoja. La migración
  `0005_cancel_kitchen_orders_without_printer` canceló, sin quién ni motivo y con el documento vaciado,
  las comandas de Cocina que esperaban sin impresora en un negocio sin ninguna activa de su función.
- **Buscar impresoras** (PRINTING-F02): la ventana llama a `erplora_discover_printers` de la app, que solo
  busca para el hub vinculado (`hub_link.rs` de `ERPlora/app`; lo vincula el SaaS al abrir el negocio desde la
  app, `/shell/` con `?shell=1`, saas#66); otra página recibe `not_the_linked_hub` y la ventana lo dice. El
  barrido toma la red de la ruta por defecto y la de cada dirección IPv4 privada del dispositivo
  (`subnet_prefixes`, app#19).
- **Configurar mi impresora de red** (PRINTING-F25): tres órdenes de la app (`discovery::setup` de `ERPlora/app`,
  HUB_APP-F34), solo para el hub vinculado como la búsqueda. `erplora_printer_setup_brands` dice las marcas que sabe
  configurar; si la orden no existe (una app anterior) o se rechaza, la acción no sale. `erplora_find_printers_to_set_up
  {brand}` devuelve `[{mac, ip, automatic}]` y rechaza con `local_network_permission_denied` o `io_error`;
  `erplora_set_up_network_printer {brand, mac}` tarda unos 8 s (hasta 30) y devuelve la impresora como la búsqueda
  (`network:<ip>:9100`), o rechaza con `printer_unreachable` o `io_error`. La pantalla solo configura una impresora que
  la búsqueda acaba de encontrar: el permiso de red local solo lo mira la búsqueda. «Ya añadida» compara la dirección
  con el `target` de las impresoras del negocio, como en la búsqueda (`lib/discovery.ts`, `isAdded`).
- **Paso del Inicio**: «Configura la impresora» lo declara Impresión (`setup` de su `LiveAppConfig`, orden 70,
  «Recomendado»): queda hecho con un dispositivo dado de alta que llega a una impresora de recibos activa, y
  lleva a **Dispositivos**.
- **Hoja de prueba**: `kind = "test_page"` con `{"locale", "business_name"?}` para la térmica (el nombre,
  de `invoice.issuer.get` por su nombre, si Facturación está y lo deja leer), entregada con el `profile` de su
  impresora como cualquier trabajo; para la del sistema, `templates/printing/test_page.html`. Nunca lleva
  `open_drawer`: el cajón se prueba aparte. Con `encoding_probe: true` (la prueba por letras, PRINTING-F05), el
  documento lleva además `encoding_probe`, la lista de candidatos `[{"label", "encoding", "code_table"}]`, que vive en
  un solo sitio, `ENCODING_PROBE` de `models.py`, junto a `GENERIC_CODE_TABLES` (los identificadores de los perfiles
  genéricos de escpos-printer-db), y la app del dispositivo imprime una línea con su letra por candidato en vez de la
  hoja de diagnóstico. La respuesta de `printing.printer.test` devuelve la misma lista en `encoding_probe` (nula sin la
  prueba), para que la pantalla enseñe las letras sin otra consulta; la línea elegida se guarda con
  `printing.printer.update` (`print_mode: "text"`, su `encoding` y su `code_table`). La impresora del sistema → 409
  `printing.printer_no_encoding_probe`.
- **Prueba del cajón** (PRINTING-F23): `printing.printer.test_drawer` encola un trabajo `kind = "drawer"`, sin
  documento, para esa impresora, que el dispositivo manda a `erplora_open_drawer`. Solo se pide a mano: nada la lanza
  solo. No toca Caja (`requires = []`): sin importe, sin sesión abierta y sin rastro en ella. Una impresora inactiva →
  409 `printing.printer_inactive`; la del sistema → 409 `printing.printer_no_drawer`.
- **Perfil de impresión** (PRINTING-F03): cinco campos de `Printer`, `print_mode`, `graphic_command`, `encoding`,
  `code_table` y `auto_cut`, que `printing.printer.create` y `printing.printer.update` aceptan y las lecturas de
  impresoras devuelven. Al dar de alta, un `encoding` sin `code_table` toma la tabla genérica de ese juego
  (`GENERIC_CODE_TABLES` de `models.py`); un `code_table` nulo dicho a propósito es «sin tabla». Al
  cambiar, lo que no se manda no cambia (tampoco la tabla al cambiar el juego). No se comprueba que la tabla case
  con el juego: cada firmware numera las suyas. La migración `0008_printer_profile` da el mismo perfil a todas las
  impresoras, también a las que ya había: el de una nueva (gráfico, `raster`, CP858, tabla 19 y corte). Ese perfil
  es el valor por defecto de cada columna en la base de datos, así que también lo toma una impresora que añada el
  código anterior mientras se despliega.
- **Impresora que se va**: al desactivar una impresora o cambiar su función o su conexión, sus trabajos
  en cola que ya no puede imprimir pasan a la impresora de su función de ahora (o esperan sin impresora)
  y se avisa `printing.job.queued`.
- **RGPD (decidido)**: al pasar a `done` o `cancelled`, el trabajo vacía `document` y `html`; conserva su
  número (`reference`), su función, su impresora y los sellos. Reimprimir es un trabajo nuevo pedido desde
  la app de origen (Ventas, Facturación…). Un `failed` guarda el documento para reintentarlo hasta
  que se cancela o se olvida: 30 días después de acabar (PRINTING-F20; mercado: PrintNode borra el
  documento al entregarlo o a las 2 semanas, BarTender Cloud guarda el historial 30 días, Universal Print
  enseña lo liberado 30 días, CUPS no guarda el fichero y acota el historial; la plataforma guarda 90 días
  el historial de Automatizaciones, que es lo que se consulta, y la cola no se consulta pasado un mes).
- **Sin ESC/POS en el servidor**: los bytes los hace la app (`crates/peripherals/src/escpos.rs`), que
  solo acepta documentos estructurados (`erplora_print(printer_id, document_type, data, job_id, profile)`): el
  documento viaja estructurado y no hay traductor a ESC/POS en el servidor (hub#501). Por eso no hay `python-escpos` ni `python-barcode`: el código de
  barras lo dibuja la impresora (`GS k`).
- **Administrador de Django con CRUD completo**, solo en `hubs.erplora.com`; ids y
  fechas de solo lectura. Lo que guarda no pasa por las operaciones ni deja aviso.
- **Asistente**: cada operación declara `ai` con sus `asks` (frases en `en` y `es`, `live.E020`: Impresión está en
  `LIVE_ASSISTANT_ASKS_REQUIRED`, hub#1086) y cada campo de `schemas/` su `description`; la
  impresora se nombra por su nombre y el trabajo por su número de documento. La tarjeta de
  confirmación nombra cada dato por el `title` de su esquema (`gettext_noop`, con su `es` en el catálogo:
  «Trabajo» para `job_id`, «Dispositivo», «Intento», «Error de impresión», «Referencia») o, si no lo tiene,
  por el `verbose_name` de su campo en el modelo; un dato sin ninguno sale con el nombre técnico y lo para
  `tests/test_integration_assistant.py` (`test_i18n.py` exige el `es` de cada `title`).

### Lo que queda fuera

- **Probar en un dispositivo la búsqueda en una red sin salida a internet (PRINTING-F02)**: desde la 1.1.34 la
  app del dispositivo barre también la red de cada dirección privada suya (su wifi o su cable), no solo la de su
  ruta hacia internet (`discovery.rs` de `ERPlora/app`, app#19); falta probarlo en la tablet con una impresora de
  verdad en una red así. Lo del Hub está («Buscar impresoras», sus avisos y el alta por la dirección, PRINTING-F03).
- **Probar con una impresora lo que falta de la impresora WiFi (PRINTING-F27)**: la app de ERPlora para Android
  (HUB_APP-F36 de `ERPlora/app`) y la ventana «Configurar mi impresora de red» ponen en marcha la Iggual WiFi: la
  tableta se une a la red que emite la impresora, le pasa la WiFi del negocio, la reinicia y la encuentra en la WiFi
  del negocio con su dirección y su MAC. La clave va de la ventana a la app y de la app a la impresora: no la recibe
  ninguna operación del Hub ni se escribe en un registro. También está el camino a mano: «Poner los datos de mi
  impresora» con sus tres campos y «Rellenar con una foto», que lee la hoja de configuración con la misma pieza que
  Gastos y el menú del día (`printing.printer.read_sheet`); la orden de la app acepta la red, la clave y la dirección
  de la impresora y avisa de una impresora de otra familia. Lo probado con la impresora lo dice el `Estado:` del flujo.
  Falta, con una persona junto a la impresora, una clave de WiFi equivocada, que la deja sin red hasta que alguien
  repite los pasos del botón, y la foto de una hoja de configuración de verdad, que se imprime con el botón de la
  impresora; y, con otras unidades, que la dirección que reparte su red sea la de la impresora y una impresora de otra
  familia (ERPlora/app#123).
- **Probar con una impresora la Xprinter (PRINTING-F25) y la Epson WiFi (PRINTING-F28)**: la app de ERPlora las
  configura según la documentación de cada fabricante (ERPlora/app#154 y #153), sin haberlas probado con una impresora
  de verdad. La ventana lee de la marca que manda la app si es WiFi (`wifi`) y si pide la contraseña de la impresora
  (`needs_printer_password`); los textos propios de una marca van en `printing.setUp.wifi.brands.<marca>` y, sin ellos,
  salen los de todas las marcas.
- **El icono de Impresión**: `ion:print-outline` no está registrado en `@erplora/ui`; lo sustituye
  `lucide:receipt` (`UI-REQUESTS.md`, «Iconos»).

### Lo que NO hace, a propósito

- No compone documentos: cada app manda el suyo.
- No genera ESC/POS ni imágenes de códigos de barras: la app del dispositivo.
- No habla con las impresoras ni busca impresoras: la app del dispositivo.
- Nadie borra trabajos ni impresoras: se cancelan y se desactivan; la cola olvida sola lo terminado a los
  30 días (PRINTING-F20).
- No abre el cajón «sin venta»: eso es un movimiento de caja, con su permiso y su rastro, y sigue fuera en Caja y en
  el TPV. Lo que sí abre a mano es la prueba del cajón (PRINTING-F23), que es una prueba del equipo.
- No enruta por categoría de producto: las estaciones de cocina serán de Cocina.
