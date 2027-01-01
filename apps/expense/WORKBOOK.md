# Workbook — Gastos (app)
Prefijo: EXPENSE
Alcance MVP: facturas y tiques recibidos, su lectura, el balance de ingresos y gastos y los cargos del banco sin factura
Estado de la app: disponible con sus pantallas

> Manual de usuario y especificación de la app `expense`. Se escribe **antes** que el código: no se
> programa nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde
> (servidor y páginas).

## Para qué sirve y para quién

Gastos guarda lo que el negocio **recibe** de sus proveedores: las **facturas** (la luz, el género, el
gestor) y los **tiques** (la gasolina, la ferretería). Se suelta el PDF o se hace una foto; el programa
lee el documento y propone sus datos; la persona los revisa junto al documento y confirma. Con lo
confirmado y lo facturado, el **balance**: lo que entra, lo que sale, el IVA que saldrá a pagar y lo que
se debe a los proveedores.

### En detalle

- El balance se ve por mes, trimestre, semestre o año, también de periodos pasados, o entre dos fechas cualesquiera,
  y siempre por la fecha de emisión de cada documento.
- Cada documento crea al momento un gasto **«Leyendo»**; el programa lo lee aparte, sin que la persona
  espere, y lo deja **«Por revisar»** con los datos propuestos.
- Nada cuenta en el balance hasta que la persona lo **confirma**. La lectura solo propone: las sumas las
  hace el programa.
- El mismo documento dos veces, o la misma factura en otra foto, sale como **aviso**, nunca como un
  bloqueo: la persona decide.
- Los documentos se guardan tal cual y se ven también en **Archivos**, en la carpeta «Gastos».
- En **Extractos** se sube el extracto que se descarga del banco y se ve qué **cargos** no tienen factura: cada cargo se
  empareja con un gasto subido del mismo importe y una fecha cercana, y lo que no casa se justifica subiendo su factura
  o marcándolo como que no la necesita.

### Quién la usa

- El **propietario**, el **administrador** y el **responsable** suben, revisan, confirman, corrigen y
  borran gastos sin confirmar, cambian los proveedores y ven el balance.
- La **gestoría** ve los gastos, los proveedores y el balance, sin cambiar nada.
- El **empleado** no la ve.
- **Extractos** solo lo ven el **propietario** y el **administrador**: un extracto lleva más que los gastos (nóminas,
  traspasos a personas), así que ni el responsable ni la gestoría lo reciben.

## Referencia adoptada

Es la app de gastos con cola de revisión de Holded, Quipu, QuickBooks, Xero y Odoo: se suelta el
documento, la lectura con IA propone los datos y la persona los revisa en una cola antes de que cuenten.
Los estados son los de Holded («Analizando», «Revisar», «Confirmado»). El fichero idéntico se para al
subir, sin gastar lectura, como en AutoEntry y Dext; la misma factura (proveedor, número y año) avisa con
salida, como en AutoEntry, Xero, Holded y Quipu, porque el número lo lee una IA y puede venir mal.

Los datos de un gasto son los del libro registro de facturas recibidas (Reglamento del IVA, art. 64): el
número de registro correlativo, la fecha, el proveedor con su NIF, la base, el tipo y la cuota de cada
tipo de IVA y el total. Las categorías son los subgrupos de gasto del Plan General de Contabilidad (60 y
62), los que usan las gestorías: Género y materiales, Suministros, Alquiler, Servicios profesionales,
Reparaciones y mantenimiento, Seguros, Publicidad, Transporte, Comisiones bancarias y Otros.

Comparar con el banco es como lo hacen Xero, Odoo, Sage y Declarando cuando no hay conexión con el banco: se sube el
extracto en fichero. El emparejamiento es el de QuickBooks: el mismo importe y la fecha del gasto entre 90 días antes y
20 después del cargo, uno con uno, con el concepto para desempatar, como Holded y Quipu. Lo que no casa queda a la vista
para subir su factura o excluirlo («no necesita factura»), y «No es esta» deshace una pareja mal hecha.

## Antes de empezar

- Gastos necesita **Facturación**: los ingresos y el IVA repercutido del balance salen de ella, y
  encender Gastos la enciende.
- La lectura gasta **un mensaje del asistente** del plan por documento. Con los mensajes del mes
  gastados se sigue pudiendo subir y rellenar a mano.
- Los documentos cuentan en el **espacio del plan**, como los de Archivos, con un tope de 25 MB por
  fichero.

## Pantallas

Gastos se abre desde **«Mis apps»** en su lista de **Gastos**, como Facturación en la de facturas. Sus pantallas son
las pestañas de abajo, como en las demás apps: Gastos, Proveedores, Extractos, Panel y Ajustes (este, solo para quien
puede cambiar los ajustes); la revisión de un gasto se abre desde la lista. El Panel es el informe de la app, con el
balance dentro, y también se abre desde el panel del balance del Inicio.

### Panel
El informe de la app para el periodo que elijas (mes, trimestre, semestre, año o entre dos fechas): lo que entra, lo
que sale, el resultado y lo pendiente de pagar a los proveedores, con el IVA a pagar como estimación. Debajo, lo que
queda por revisar, los gastos por mes y por categoría, los proveedores con más gasto y los próximos vencimientos; las
cifras de gastos, una categoría o un proveedor abren la lista con esos gastos.

#### Detalle
El informe de la app, con un solo periodo para toda la página: Mes, Trimestre, Semestre o Año, con flechas al
periodo anterior y al siguiente, también de años pasados, o «Fechas», con una fecha de inicio y una de fin en
lugar de las flechas; se abre en el mes en curso y todo cuenta por la fecha de emisión. El periodo va en la
dirección. De arriba abajo:
- las cifras del periodo: Ingresos, Gastos, Resultado (con «Resultado positivo» o «Resultado negativo») y
  Pendiente de pagar a proveedores, con cuántos gastos son;
- debajo, «Por revisar» y «Sin datos de factura», de todas las fechas; para quien ve el banco, «Cargos sin factura»
  del periodo (EXPENSE-F29); e IVA repercutido, IVA soportado e IVA a pagar (o, si sale a favor, IVA a compensar),
  como estimación;
- los gastos por mes en barras, de los doce meses hasta el último del periodo, que va resaltado;
- los gastos por categoría y los proveedores con más gasto (los cinco primeros);
- los últimos documentos por revisar y los próximos vencimientos.

«Gastos», «Pendiente de pagar», «Por revisar» y «Sin datos de factura» abren la lista con esos gastos (las tres
últimas, en «Todas las fechas»); una categoría o un proveedor, la lista de ese periodo filtrada por él; con
«Fechas», la lista sale en esas mismas fechas; un
documento por revisar o un vencimiento, su gasto. Los gastos por mes, los últimos por revisar y los próximos
vencimientos llevan un botón que abre la lista con todos ellos.

#### En el Inicio
Un panel con el balance —ingresos, gastos y resultado— del periodo que se elija en él (Mes, Trimestre, Semestre, Año o «Fechas», con el mismo selector que el Panel), y los gastos por revisar y pendientes de pagar; abre el Panel de la app en ese periodo.

### Gastos
La lista de lo recibido, del más reciente al más antiguo, con su proveedor, su fecha, su total, su estado («Leyendo»,
«Por revisar» o «Confirmado») y si está pagado. Encima eliges el periodo y ves lo gastado, lo pendiente de pagar y lo
vencido; buscas por proveedor, NIF o número, o filtras. Con los botones de icono subes facturas y tiques o haces una
foto, y en el ordenador también puedes soltarlos en la pantalla; tocar una fila abre su revisión, con el documento a un
lado y sus datos al otro, para confirmarlo.

#### Detalle
La lista de lo recibido, del más reciente al más antiguo: Proveedor, Registro, Número, Fecha («30 nov 2026»,
o «30/11/26» si su columna es estrecha), Base, IVA, Total, Estado («Leyendo», «Por revisar» o «Confirmado») y Pago («Pagada» o «Pendiente», con su
vencimiento); Proveedor, Número, Fecha, Total, Estado y Pago la ordenan entera al tocar su cabecera; mientras un documento se lee, su base y su IVA salen con «—». En el teléfono quedan a la vista
el proveedor y el total, y lo demás sale al abrir la fila; con más ancho entran antes el estado, la fecha y el
pago. Encima, el periodo: Mes,
Trimestre, Semestre, Año, «Fechas» (una fecha de inicio y una de fin, sin flechas) o «Todas las fechas», con
flechas al periodo anterior y al siguiente; se abre en el mes en curso. Debajo, tres cifras con lo que suma la lista:
«Gastado», «Pendiente de pagar» y «Vencido»; tocar una deja en la lista esos gastos (EXPENSE-F10). Buscador por
proveedor, NIF o número y filtros de estado («Leyendo», «Por revisar», «Confirmado», «Pendiente de pagar» o «Vencido»),
tipo (factura o tique), categoría, pago, proveedor y «Sin datos de factura». Botones de icono para **subir** (elegir
uno o varios PDF o imágenes) y para **hacer una foto**. En el ordenador, los ficheros también se arrastran
y se sueltan en cualquier punto de la pantalla: mientras se arrastran, toda ella se oscurece como detrás de una
ventana y en el centro sale una tarjeta con un icono, «Suelta aquí tus facturas y tiques» y los formatos; en el
teléfono y la tableta no hay arrastre. Sin gastos, la lista invita a soltarlos o a usar el botón de subir. Un gasto por revisar que puede ser un duplicado lleva la marca
«Posible duplicado», y uno cuya lectura no encontró ningún dato de una factura, «Sin datos de factura». Tocar una
fila abre la revisión; al subir un solo documento, su revisión se abre sola.

#### Revisión del gasto
El documento a un lado y el formulario al otro (en el móvil, o en la tableta con el asistente al lado, el
documento plegado arriba). El documento se amplía y se reduce desde su barra: una foto se ve siempre con su proporción
y, ampliada, se recorre entera. Campos: Tipo
(«Factura» o «Tique»), Proveedor (nombre y NIF), Número, Fecha, una línea por tipo de IVA (Base, Tipo y
Cuota), Retención (tipo e importe), Total, Categoría, Pago («Pagada» o «Pendiente» y Vencimiento). Con
líneas de IVA, el total lo calcula el programa: la suma de bases y cuotas menos la retención. Mientras el
documento se lee, ya se ve, y los datos salen en gris con «Este gasto aún se está leyendo»; al terminar la
lectura, el formulario se rellena solo, sin recargar. Mientras el gasto está por revisar, si la
lectura no pudo hacerse, el motivo sale arriba y el formulario queda vacío para rellenarlo a mano, y si
puede ser un duplicado, el aviso sale arriba con los gastos con los que coincide; un gasto confirmado no
enseña ninguno de los dos. A quien solo ve los gastos, el aviso le dice por qué no se leyó o que puede ser un
duplicado, sin ofrecerle nada que hacer. Acciones: «Confirmar»,
«Descartar» (solo sin confirmar), «Marcar como pagada», «Volver a leer» (si el asistente no contestó o
se acabaron los mensajes) y abrir el documento.
Si el gasto va con un cargo del extracto del banco, bajo el formulario sale «Pago visto en el extracto» con la fecha y
el concepto del cargo.
Cada gasto es su propia página, con su dirección: al recargar o al abrir su enlace, también en otra pestaña, vuelve tal
cual. En la barra, **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado», también para quien solo
ve los gastos; «Todo revisado», al acabar la cola, no es un gasto y no lo lleva.

#### En Archivos
La carpeta **«Gastos»**, con una carpeta por año y, dentro, «Facturas recibidas» y «Tiques». Cada
documento se llama `<fecha> <proveedor> <número>` y lleva «Abrir el gasto». En Archivos solo se ven y se
descargan: cambiar el nombre, moverlos o borrarlos se hace desde el gasto.

### Proveedores
La lista de los proveedores (nombre, NIF y cuántos gastos tienen, y cada columna la ordena) y su ficha, donde se cambian el nombre
y el NIF. Un proveedor nace al confirmar su primer gasto. La ficha se abre en una ventana sobre la lista, con su propia
dirección: al recargar o al abrir su enlace, también en otra pestaña, vuelve abierta, y en el teléfono ocupa toda la
pantalla. Arriba, junto a cerrar, **Copiar enlace** (solo el icono) copia esa dirección y avisa «Enlace copiado». El atrás
del navegador o del teléfono la cierra y deja la lista como estaba.

### Extractos
Aquí subes el extracto que descargas del banco (Excel, CSV, PDF o foto) y ves sus cargos, empezando por los que no
tienen factura. Cada cargo se empareja con el gasto del mismo importe y una fecha cercana; al que no casa le subes su
factura, lo vinculas con un gasto o lo marcas como que no la necesita. En «Extractos» están los extractos subidos, que
se borran con sus cargos.

#### Detalle
Dos listas que se eligen arriba, «Cargos» y «Extractos», con un botón de icono para **subir un extracto** (Excel,
CSV, PDF o foto); en el ordenador, el extracto también se arrastra y se suelta en cualquier punto de la pantalla.

- **Cargos**: las salidas de los extractos subidos, de la más reciente a la más antigua: Fecha, Concepto (con el
  beneficiario y las observaciones del banco debajo, cuando el extracto los trae), Importe, Estado («Sin factura», «Con
  factura» o «No necesita factura»), Factura (el gasto con el que casa, con el nombre que le da Gastos —su proveedor
  o, si aún no se ha leído, su documento—, su número y su fecha, y debajo la diferencia si su importe no es el del
  cargo) y Extracto. Se abre en «Sin factura»; buscador por concepto, beneficiario u observaciones y filtros de estado, extracto y fechas, que van en
  la dirección, como la lista abierta. Fecha,
  Concepto e Importe la ordenan. En el teléfono quedan a la vista el concepto y el importe. Acciones de icono: en un
  cargo sin factura, **subir la factura**, **vincular con un gasto** y **no necesita factura**; en uno con factura, **No
  es esta**, y su factura abre el gasto; en uno que no la necesita, **necesita factura**.
- **Extractos**: los extractos subidos, del último al primero: Nombre, Subido, Periodo (la fecha del primer cargo y la
  del último), Cargos (cuántos tenía) y Estado («Leyendo», «Leído» o «No leído», con su motivo). Tocar uno abre sus cargos; la acción de icono **borrar** lo quita con sus
  cargos.

### Ajustes
Dos apartados, uno al lado del otro cuando caben, con un solo «Guardar»:
- **Envío a la gestoría**: «Enviar los gastos de cada periodo», «Enviar a» (una o varias personas del negocio con
  correo, «Nombre · correo», con la nota «Personas del negocio. Invita a tu gestoría al negocio para poder elegirla.») y
  «Cada» (mes o trimestre). Debajo, el próximo envío con su periodo y el último hecho: a cuántos correos
  salió y, si alguno no salió, por qué.
- **Avisos de pago**: «Avisar de los gastos por pagar» y «Días antes del vencimiento». Debajo, cuántos gastos hay
  ahora vencidos y cuántos vencen en ese plazo.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» en la lista, los proveedores y Ajustes; en el Panel, cada cifra, el gráfico y cada lista se pintan en gris hasta que llegan, y al cambiar de periodo nunca se ven las cifras del anterior; en la revisión, el documento y el formulario se pintan cuando llegan. |
| Leyendo | El gasto sale en la lista con «Leyendo» y se pone al día solo, sin recargar, cuando termina la lectura. En la revisión, el documento se ve y los datos salen en gris hasta que termina; entonces el formulario se rellena solo. |
| Vacío | En un periodo sin gastos, «No hay gastos en este periodo»; en «Todas las fechas», «Todavía no hay gastos»; los dos, con subir y hacer una foto. Con búsqueda o filtro, «Sin resultados». En el Panel, las cifras de un periodo sin nada salen a cero; sin gastos confirmados, las categorías y los proveedores dicen «No hay gastos confirmados en este periodo»; sin vencimientos, «No hay próximos vencimientos», y sin nada por revisar, «No queda nada por revisar». |
| Error | «No se pudieron cargar los gastos» con el motivo y «Reintentar»; un fallo nunca sale como una lista vacía. En el Panel, «No se pudo cargar el balance» con el motivo y «Reintentar»; la cifra o el bloque que no se pudo cargar lo dice con «Reintentar», sin tapar los demás. En Ajustes, «No se pudieron cargar los ajustes» con el motivo y «Reintentar». En Extractos, «No se pudieron cargar los cargos» o «No se pudieron cargar los extractos», con el motivo y «Reintentar». |
| Extractos vacío | Sin extractos, «Todavía no has subido ningún extracto», con subir; con extractos y ningún cargo sin factura, «No falta ninguna factura»; con búsqueda o filtro, «Sin resultados». |
| Lectura no hecha | El motivo, a la vista en la revisión: los mensajes del asistente del mes están gastados, el documento no se pudo leer, es demasiado grande para leerlo o el asistente no contestó. El gasto queda «Por revisar» para rellenarlo a mano. |
| Sin datos de factura | La lectura terminó sin fallo pero no leyó ningún dato: la revisión dice «No hemos encontrado datos de una factura en este documento.» y «Puedes rellenarlo a mano.». El gasto queda «Por revisar» y en la lista lleva la marca «Sin datos de factura». |
| Otra moneda | El documento está en una moneda que no es la del negocio: la revisión dice «Este documento está en USD» (la suya) y «Escribe sus importes en EUR: los que te cobró el banco.» (la del negocio). La lectura deja vacíos sus importes y el gasto queda «Por revisar». |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26). |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». En el Panel, quien no ve las cifras del negocio tiene «No tienes permiso para ver las cifras del negocio» y «El balance está oculto, no vale cero.» en lugar del periodo, las cifras, el gráfico y los desgloses, nunca ceros, y sigue viendo «Por revisar», «Sin datos de factura» y los últimos por revisar. |

## Flujos

| ID | Flujo | Estado |
|---|---|---|
| EXPENSE-F01 | Subir facturas y tiques | hecho |
| EXPENSE-F02 | Hacer una foto de una factura o un tique | hecho |
| EXPENSE-F03 | Leer el documento y proponer sus datos | hecho |
| EXPENSE-F04 | Revisar y confirmar un gasto | hecho |
| EXPENSE-F05 | Decidir sobre un posible duplicado | hecho |
| EXPENSE-F06 | Rellenar a mano un gasto que no se pudo leer | hecho |
| EXPENSE-F07 | Descartar un gasto sin confirmar | hecho |
| EXPENSE-F08 | Corregir un gasto confirmado | hecho |
| EXPENSE-F09 | Marcar un gasto como pagado | hecho |
| EXPENSE-F10 | Ver los gastos y los que quedan por revisar | hecho |
| EXPENSE-F11 | Ver y corregir un proveedor | hecho |
| EXPENSE-F12 | Ver el balance de ingresos y gastos | hecho |
| EXPENSE-F13 | Ver en el Inicio el balance del periodo | hecho |
| EXPENSE-F14 | Ver los documentos de los gastos en Archivos | hecho |
| EXPENSE-F15 | Preguntar al asistente por los gastos y el balance | hecho |
| EXPENSE-F16 | Retomar una lectura que se quedó a medias | hecho |
| EXPENSE-F17 | Volver a leer un documento | hecho |
| EXPENSE-F18 | Enviar los gastos a la gestoría cada mes o cada trimestre | hecho |
| EXPENSE-F19 | Avisar de los gastos por pagar | hecho |
| EXPENSE-F20 | Subir el extracto del banco en Excel o CSV | hecho |
| EXPENSE-F21 | Ver los cargos del banco y los que no tienen factura | hecho |
| EXPENSE-F22 | Emparejar los cargos con los gastos | hecho |
| EXPENSE-F23 | Subir la factura de un cargo | hecho |
| EXPENSE-F24 | Marcar que un cargo no necesita factura | hecho |
| EXPENSE-F25 | Soltar un gasto mal emparejado | hecho |
| EXPENSE-F26 | Borrar un extracto | hecho |
| EXPENSE-F27 | Leer un extracto en PDF o foto | hecho |
| EXPENSE-F28 | Vincular un cargo con un gasto que ya está en Gastos | hecho |
| EXPENSE-F29 | Ver en el Panel los cargos del banco sin factura | hecho |
| EXPENSE-F30 | Rellenar los campos propios del negocio en un proveedor y buscar por ellos | hecho |

### EXPENSE-F01 Subir facturas y tiques
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Gastos
Pasos:
1. En **Gastos**, suelta uno o varios PDF o imágenes en cualquier punto de la pantalla (sobre las filas, la
   lista vacía, el hueco de debajo, la barra de arriba o el menú), o pulsa el botón de subir y elígelos. Si
   el arrastre sale de la ventana o se pulsa Escape, no se sube nada.
2. La lista pasa a «Todas las fechas», sin búsqueda ni filtros, porque un documento aún sin leer no tiene
   fecha, y cada fichero aparece al momento arriba como un gasto «Leyendo».
3. Con un solo fichero, en cuanto está subido se abre su revisión: el documento a la vista
   y los datos en gris mientras se lee, que se rellenan solos al terminar la lectura. Con varios, se
   quedan en la lista y cada uno se revisa desde ella.
4. La lectura sigue aparte: la persona puede seguir trabajando o subir más. Mientras quede
   alguno por leer, encima de la lista sale «Leyendo N de M», que se quita cuando ya no queda ninguno
   leyéndose, también si alguno se ha descartado entretanto.
Entra: los ficheros, de hasta 25 MB cada uno.
Sale: un gasto «Leyendo» por fichero, con el documento guardado tal cual; Gastos avisa de cada uno
(`expense.expense.uploaded`). Un fichero idéntico a uno ya subido (el mismo contenido, se llame como se
llame) no crea otro gasto ni gasta lectura: «Ese fichero ya estaba subido» y, si era el único, se abre
el gasto que ya existe; en una tanda, el aviso lleva «Abrir el gasto». Dos ficheros distintos con el
mismo nombre son dos gastos.
Si falla: un fichero de más de 25 MB, «El archivo pasa de 25 MB»; sin espacio en el plan, «No queda
espacio para ese archivo», con el espacio del plan; en los dos casos no se guarda nada de ese fichero y
los demás siguen. Si era el único, no se abre ninguna revisión: el fallo queda en la lista con
«Reintentar».
Implicados: EXPENSE-F03, EXPENSE-F04, EXPENSE-F05, BASE-F40

### EXPENSE-F02 Hacer una foto de una factura o un tique
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Gastos
Pasos:
1. En **Gastos**, en la tableta o el móvil, pulsa el botón de la cámara: se abre la cámara del
   dispositivo.
2. Haz la foto y acéptala: sube como cualquier documento y se abre su revisión mientras se lee.
3. Para el siguiente documento, vuelve a la lista y repite.
Entra: la foto, tal como la hace el dispositivo.
Sale: lo mismo que EXPENSE-F01. La foto se guarda tal cual; para leerla se manda reducida.
Si falla: lo mismo que al subir un documento; sin permiso de cámara, el dispositivo lo dice y se puede elegir una
foto ya hecha.
Implicados: EXPENSE-F01, EXPENSE-F03, EXPENSE-F04

### EXPENSE-F03 Leer el documento y proponer sus datos
Estado: hecho
Actor: el sistema
Pantalla: ninguna (el resultado se ve en Gastos y en la revisión)
Pasos:
1. Tras subir un documento, el Hub lo manda a leer aparte, nunca mientras la persona espera: el PDF
   entero, o la foto reducida.
2. La lectura devuelve los datos del formulario: tipo, proveedor y NIF, número, fecha, líneas de IVA,
   retención, total, categoría y pago.
3. El Hub guarda lo leído como propuesta, calcula el total con las líneas de IVA, deja el gasto «Por
   revisar» y mira si puede ser un duplicado. La lista y la revisión abiertas se ponen al
   día solas. El total impreso es lo que se pagó: si el documento trae una sola línea de IVA que no cuadra con
   él (una base leída con el IVA dentro), la base de esa línea es el total menos su IVA, más la retención. Si el
   documento está en otra moneda que la del negocio, el gasto guarda esa moneda y la lectura no escribe sus importes
   (las líneas de IVA, la retención y el total), que la persona escribe en la moneda del negocio: no se convierte
   nada. Un documento que no dice que está pagado no cambia el pago: un gasto ya «Pagada» (subido desde un cargo
   del banco, por ejemplo) lo sigue estando.
Entra: el documento guardado en EXPENSE-F01; un mensaje del asistente del plan.
Sale: el gasto «Por revisar» con los datos propuestos; Gastos avisa (`expense.expense.read`). Un dato
que la lectura no supo leer, o que no vale (una fecha que no existe, un tipo de IVA fuera de 0 a 100,
una categoría que no es de la lista), queda vacío para rellenarlo. Una factura en la que la lectura no
encuentra IVA pero sí el total (la de un proveedor de fuera de España, una tasa exenta) trae una línea
al 0 % con la base igual al total (más la retención, si la lleva), en lugar de dejar sin líneas «Tipos de
IVA»; un tique sin IVA leído se queda sin líneas. Si no leyó ningún dato (el documento no
es una factura ni un tique), la revisión dice «No hemos encontrado datos de una factura en este
documento.» y «Puedes rellenarlo a mano.» (EXPENSE-F06), y en la lista lleva la marca «Sin datos de
factura», con la que se filtra (EXPENSE-F10).
Si falla: si el asistente está ocupado un momento, el gasto sigue «Leyendo» y se vuelve a mandar
pasados unos minutos, hasta tres veces; si sigue sin contestar, queda «Por revisar» con
«El asistente no contestó». Lo que no se arregla esperando deja el gasto «Por revisar» sin propuesta y
con su motivo a la vista: los mensajes del mes gastados, un documento que no se puede leer (un fichero
que no es PDF ni imagen, uno dañado o protegido, uno que el asistente rechaza) o un PDF de más de
9 MB. Lo que no se puede leer nunca se manda ni gasta mensaje. Se rellena a mano o, si
el asistente no contestó o se acabaron los mensajes, se vuelve a leer.
Implicados: EXPENSE-F01, EXPENSE-F05, EXPENSE-F06, EXPENSE-F16, EXPENSE-F17

### EXPENSE-F04 Revisar y confirmar un gasto
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Revisión del gasto
Pasos:
1. En **Gastos**, toca un gasto «Por revisar»: se abre con el documento junto al formulario, o encima de
   él cuando la pantalla no deja sitio a los dos (el teléfono, o la tableta con el asistente al lado). Tras
   subir un solo documento se abre sola, y el formulario se rellena en cuanto termina la lectura. Esa
   página tiene su propia dirección: con **Copiar enlace**, en la barra, se manda a otra persona, que la abre tal cual si
   puede ver los gastos.
2. Comprueba lo propuesto contra el documento y corrige lo que haga falta. En una línea de IVA, el IVA
   se calcula solo con la base y el tipo (al 0 %, 0) mientras no se escriba a mano. Lo mismo el total: con
   líneas de IVA es la suma de bases y cuotas menos la retención mientras no se escriba a mano, y un total
   escrito que no cuadra con ellas saca «El total no cuadra» con el que dan las líneas. El tipo de IVA y el
   % de retención se escriben con coma o con punto («5,2» es el 5,2 %) y se enseñan como el resto de
   cifras del idioma («21», «5,2»).
3. Pulsa «Confirmar», o Intro en un campo de texto. El gasto recibe su número de registro, el siguiente
   del año, y cuenta desde ese momento en el balance. En «Tipo de documento» y «Pago», Intro solo elige la
   opción, y en la fecha abre el calendario. Confirmado, se abre el siguiente por revisar; tras el último sale
   «Todo revisado», con cuántos gastos se han registrado en esa tanda, su total y su IVA soportado. Es solo de ese
   momento: el gasto, abierto otra vez, sale con su documento y sus datos.
4. Si el proveedor no tenía ficha (por su NIF; sin NIF, por su nombre), se da de alta.
Entra: el gasto «Por revisar».
Sale: el gasto confirmado, con su año y su número de registro; Gastos avisa
(`expense.expense.confirmed` y, con un proveedor nuevo, `expense.supplier.created`). Confirmar otra vez
un gasto ya confirmado no cambia nada.
Si falla: un dato que falta o que no vale sale debajo de su campo, también la base, el tipo o el IVA de
una línea, y no se confirma nada; lo que no tiene un campo en el formulario sale en un aviso. Hace falta
siempre el proveedor, la fecha y el total (o las líneas de IVA); en una factura, además, el número y al
menos una línea de IVA: sin ninguna, bajo «Tipos de IVA» sale «Añade al menos una línea de IVA. Si la
factura no lleva IVA, pon 0 %.». El NIF del proveedor no hace falta: la factura de un proveedor
extranjero puede no traer ninguno. El motivo de un campo se quita en cuanto se corrige ese campo, también el del IVA de
una línea y el del total cuando los calcula el programa; al
pasar de «Factura» a «Tique» se quitan los del número y de las líneas de IVA, y al pasar a «Factura», el
del total; al añadir una línea de IVA se quita «Añade al menos una línea de IVA», y al quitar una línea,
los motivos de esa línea y de las que vienen detrás. Volver a pulsar «Confirmar» vuelve a decir lo que
siga faltando. Si «Confirmar» se rechaza, lo que se cambió mientras tanto sigue en el formulario.
Si puede ser un duplicado, sale el aviso de posible duplicado. Un gasto que aún se está leyendo: «Este gasto aún se está leyendo».
Un enlace a un gasto que ya no existe, también uno mal copiado: «Este gasto ya no existe», sin «Reintentar».
Salir de la revisión con una corrección sin guardar, también la de un gasto confirmado, pregunta antes
«¿Descartar los cambios?»: «Seguir editando» la conserva y «Descartar cambios» sale sin ella, y el gasto, abierto otra
vez, sale como está guardado. Pasar a otro gasto con las flechas no pregunta y la corrección sigue ahí al volver a él; salir
de la revisión desde ese otro gasto sí pregunta por ella, y con «Descartar cambios» el primero también sale como está
guardado. Si se sale por descartar ese otro gasto, «Seguir editando» lleva al primero, con su corrección.
Implicados: EXPENSE-F01, EXPENSE-F05, EXPENSE-F11, EXPENSE-F12

### EXPENSE-F05 Decidir sobre un posible duplicado
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Revisión del gasto
Pasos:
1. Una factura por revisar del mismo proveedor (por su NIF; sin NIF, por su nombre), con el mismo número y
   del mismo año que otro gasto, o un tique sin número con el mismo proveedor, fecha y total, sale con el aviso «Posible duplicado» y los gastos
   con los que coincide.
2. La persona elige «Descartar» o «Es otra factura», que confirma el gasto igualmente.
Entra: el gasto por revisar y los que coinciden con él, confirmados o por revisar.
Sale: lo de EXPENSE-F07 o lo de EXPENSE-F04. Ya confirmado, ni él ni los gastos confirmados con los que
coincidía llevan la marca ni el aviso, también al recargar; uno por revisar que coincide la sigue llevando
hasta que se decide sobre él.
Si falla: lo mismo que al confirmar o descartar un gasto.
Implicados: EXPENSE-F03, EXPENSE-F04, EXPENSE-F07

### EXPENSE-F06 Rellenar a mano un gasto que no se pudo leer
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Revisión del gasto
Pasos:
1. En **Gastos**, toca un gasto «Por revisar» sin propuesta: arriba sale por qué no se leyó o, si la
   lectura terminó sin leer ningún dato, «No hemos encontrado datos de una factura en este documento.» y
   «Puedes rellenarlo a mano.».
2. Rellena el formulario mirando el documento y pulsa «Guardar» para seguir más tarde, o «Confirmar». Lo que se cambia
   mientras se guarda se queda como se escribió, sin guardar hasta el siguiente «Guardar».
Entra: el gasto «Por revisar» con su motivo, o sin ningún dato leído.
Sale: el gasto con los datos escritos; Gastos avisa (`expense.expense.updated`), y al confirmar, lo de
EXPENSE-F04.
Si falla: lo mismo que al confirmar un gasto.
Implicados: EXPENSE-F03, EXPENSE-F04

### EXPENSE-F07 Descartar un gasto sin confirmar
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Revisión del gasto
Pasos:
1. En la revisión de un gasto sin confirmar, pulsa «Descartar»: sale «¿Descartar este gasto y su
   documento?».
2. Pulsa «Descartar» para confirmar («Cancelar» no borra nada). Vuelves a la lista tal como la
   dejaste, con su periodo, sus filtros y su búsqueda, también si llegaste al gasto con las flechas de la
   revisión, y el gasto ya no está, sin que la revisión llegue a decir que no se pudo cargar.
Entra: un gasto «Leyendo» o «Por revisar».
Sale: el gasto y su documento, borrados; Gastos avisa (`expense.expense.discarded`). Si se estaba
leyendo, la lectura que llegue después no hace nada.
Si falla: un gasto confirmado no se descarta: «Este gasto ya está confirmado». Si ya no existe, «Este
gasto ya no existe».
Implicados: EXPENSE-F05

### EXPENSE-F08 Corregir un gasto confirmado
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Revisión del gasto
Pasos:
1. Abre un gasto confirmado y cambia lo que haga falta. Ya no enseña por qué no se pudo leer, «Volver a
   leer» ni el aviso de posible duplicado.
2. Pulsa «Guardar». El gasto conserva su número de registro; el balance, Archivos y el proveedor se ponen
   al día.
Entra: el gasto confirmado.
Sale: el gasto corregido; Gastos avisa (`expense.expense.updated`). Si el proveedor corregido no tiene
ficha (por su NIF; sin NIF, por su nombre), se da de alta (`expense.supplier.created`). Guardar sin cambiar nada no avisa.
Si falla: un gasto confirmado no puede quedarse sin un dato que hace falta para confirmar:
sale debajo de su campo, se quita en cuanto se corrige y no se guarda nada.
Implicados: EXPENSE-F04, EXPENSE-F14

### EXPENSE-F09 Marcar un gasto como pagado
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Gastos, Revisión del gasto
Pasos:
1. En la lista o en la revisión de un gasto pendiente, pulsa el botón de pagado.
2. El gasto pasa a «Pagada» y deja de contar como pendiente de pagar.
Entra: un gasto sin pagar.
Sale: el gasto pagado; Gastos avisa (`expense.expense.paid`). Un gasto emparejado con un cargo del extracto del banco ya
queda pagado solo (EXPENSE-F22). Marcar otra vez uno ya pagado no cambia
nada. Para volver a dejarlo pendiente se corrige el gasto (EXPENSE-F08).
Si falla: un gasto que aún se está leyendo: «Este gasto aún se está leyendo».
Implicados: EXPENSE-F08, EXPENSE-F12

### EXPENSE-F10 Ver los gastos y los que quedan por revisar
Estado: hecho
Actor: propietario, administrador, responsable, gestoría
Pantalla: Gastos, Panel
Pasos:
1. Abre **Gastos**: sale la lista del mes en curso, del más reciente al más antiguo, 50 por página (hasta
   100), con la base, el IVA y el total de cada gasto. El mes en curso es el del negocio, y pasa solo al
   siguiente a medianoche aunque la pantalla siga abierta; también en el Panel y en el panel del Inicio.
2. Cambia el periodo: Mes, Trimestre, Semestre o Año, con flechas al anterior y al siguiente, también de
   años pasados; «Fechas», con la fecha de inicio y la de fin que quiera (al elegirlo, salen las del periodo
   que tenía), o «Todas las fechas». Las fechas son las de emisión del documento, nunca la de subida ni
   la de confirmación; un documento que aún se está leyendo no tiene fecha y solo sale en «Todas las
   fechas».
3. Encima de la lista, tres cifras dicen lo que suma con su búsqueda, sus filtros y su periodo, menos el estado:
   «Gastado», el total con IVA de los gastos confirmados; «Pendiente de pagar», lo que queda por pagar de ellos; y
   «Vencido», la parte de eso cuyo vencimiento ya pasó, en el día del negocio. Cada cifra dice cuántos gastos son, los
   mismos que deja en la lista su estado. Tocar «Gastado» deja los confirmados; «Pendiente de pagar», los que quedan
   por pagar, y «Vencido», los vencidos; tocar otra vez la cifra marcada los enseña todos. Sale marcada la cifra de lo
   que enseña la lista. En el teléfono cada cifra va en su propia fila, con el importe entero. Quien no ve las cifras
   del negocio no tiene la franja.
4. Busca o filtra, y toca un gasto para abrirlo. El estado «Pendiente de pagar» deja los gastos confirmados sin
   pagar, y «Vencido», los de ellos cuyo vencimiento ya pasó: la misma regla que sus cifras y que «Pendiente de
   pagar» del Panel.
5. O abre la pestaña **Panel**: da «Por revisar» y «Sin datos de factura», los últimos documentos por revisar
   y «Pendiente de pagar». Pulsa «Por revisar», «Sin datos de factura» o «Pendiente de pagar» para ver solo
   esos en la lista, en todas las fechas (con «Pendiente de pagar», su cifra sale marcada), o toca un documento
   para revisarlo.
Entra: los gastos del negocio.
Sale: nada guardado. Las cifras se mueven solas al confirmar, corregir o pagar un gasto. Un periodo sin gastos dice
«No hay gastos en este periodo».
Si falla: «No se pudieron cargar los gastos» con el motivo y «Reintentar»; si las cifras no se pueden leer, cada una
lo dice con «Reintentar», y la lista sigue.
Implicados: EXPENSE-F04

### EXPENSE-F11 Ver y corregir un proveedor
Estado: hecho
Actor: propietario, administrador, responsable; la gestoría solo lo ve
Pantalla: Proveedores
Pasos:
1. Abre **Proveedores** y toca uno: su nombre, su NIF y sus gastos. Esa ventana tiene su propia dirección: con **Copiar
   enlace** se manda a otra persona, que la abre tal cual, y el atrás la cierra.
2. Cambia el nombre o el NIF y pulsa «Guardar».
Entra: el proveedor.
Sale: el proveedor cambiado; Gastos avisa (`expense.supplier.updated`). Los gastos ya registrados
conservan el nombre y el NIF de su documento.
Si falla: un NIF que ya tiene otro proveedor, «Ya hay un proveedor con ese NIF.», debajo del NIF; un
nombre vacío sale debajo de su campo. Cada motivo se quita en cuanto se corrige su campo. El enlace de un proveedor que
ya no existe dice «Este proveedor ya no existe.» y deja la lista; quien solo ve los proveedores (la gestoría) ve la lista,
sin la ventana.
Implicados: EXPENSE-F04

### EXPENSE-F12 Ver el balance de ingresos y gastos
Estado: hecho
Actor: propietario, administrador, responsable, gestoría
Pantalla: Panel
Pasos:
1. Abre **Gastos** y toca la pestaña **Panel**: sale en el mes en curso. Elige el tipo de periodo (Mes,
   Trimestre, Semestre o Año) y pasa al anterior o al siguiente con las flechas, también a años pasados; o
   elige «Fechas» y escribe la fecha de inicio y la de fin, por ejemplo del 1 de julio al 30 de junio para un
   año fiscal que no es el natural (al elegirlo, salen las del periodo que tenía). Al pasar a otro tipo, sale el
   periodo en curso de ese tipo si el que se veía incluye el día de hoy del negocio (del «4.º trimestre» a «Mes»,
   el mes en curso), y si no, el del principio del que se veía (del «2.º trimestre» a «Mes», abril). El periodo
   queda en la dirección: al recargar o compartir el enlace, sale el mismo.
2. Mira las cifras, los gastos por mes, los gastos por categoría, los proveedores con más gasto y los
   próximos vencimientos. Toca una categoría o un proveedor para ver sus gastos del periodo en la lista, en
   las mismas fechas.
Entra: los ingresos de Facturación del mismo periodo (INVOICE-F45, INVOICE-F46) y los gastos confirmados
por su fecha de emisión, nunca por la de subida ni la de confirmación: una factura de marzo confirmada en
diciembre cuenta en marzo, en el primer trimestre, en el primer semestre y en su año.
Sale: nada guardado. Las cifras:
- Ingresos: los de Facturación del periodo, sin IVA.
- Gastos: de cada factura confirmada, sus bases; de cada tique confirmado, su total, porque su IVA no se
  deduce.
- Resultado: ingresos menos gastos. Es lo que le queda al negocio con el IVA ya liquidado: el IVA a pagar ya está
  descontado y el IVA a compensar, ya contado.
- IVA repercutido (de Facturación), IVA soportado (las cuotas de las facturas confirmadas, nunca de los
  tiques) y su resta, como estimación: «IVA a pagar» si el repercutido es mayor, o «IVA a compensar», en
  positivo, si es mayor el soportado.
- Pendiente de pagar: el total de los gastos confirmados sin pagar, de cualquier fecha, y cuántos son.
- Próximos vencimientos: los diez gastos confirmados sin pagar con la fecha de vencimiento más cercana, de
  cualquier fecha, primero los vencidos.
- Gastos por mes: los de cada uno de los doce meses hasta el último del periodo, con el mismo criterio que
  Gastos.
- Gastos por categoría y proveedores con más gasto: los gastos del periodo, con el mismo criterio que Gastos;
  de los proveedores, los cinco con más gasto.
Si falla: «No se pudo cargar el balance» con el motivo y «Reintentar». Un periodo que aún no ha empezado,
también unas fechas que empiezan después de hoy, no es un fallo: debajo del selector sale «Ese periodo aún no ha
empezado.» y cada bloque del periodo dice que no hay datos, sin «Reintentar»; «Pendiente de pagar» y los próximos
vencimientos, que son de cualquier fecha, siguen a la vista. Si lo pendiente no se puede cargar, su cifra y los
próximos vencimientos lo dicen con su «Reintentar», sin tocar el resto.
Implicados: INVOICE-F45, INVOICE-F46, EXPENSE-F04, EXPENSE-F13

### EXPENSE-F13 Ver en el Inicio el balance del periodo
Estado: hecho
Actor: propietario, administrador, responsable, gestoría
Pantalla: Inicio
Pasos:
1. Abre el **Inicio**: el panel del balance da los ingresos, los gastos y el resultado del periodo, con el
   mismo selector que el Panel de la app: Mes, Trimestre, Semestre o Año, con flechas al
   anterior y al siguiente, o «Fechas», con una fecha de inicio y una de fin.
2. Elige otro tipo de periodo: sale como en el Panel, el panel lo recuerda en este dispositivo y,
   cada vez que se vuelve al Inicio, también desde otra pantalla, abre en el periodo en curso de ese tipo. Las
   fechas elegidas con «Fechas» y el periodo al que se llega con las flechas valen para esa visita.
3. Tócalo para abrir el Panel de la app en el mismo periodo.
Entra: lo mismo que EXPENSE-F12, para el periodo elegido; si nunca se eligió ninguno, el mes en curso.
Sale: nada guardado en el negocio; el dispositivo recuerda el tipo de periodo, no el periodo al que se llegó
con las flechas ni las fechas elegidas.
Si falla: el panel dice que no se pudo cargar, sin tapar el resto del Inicio. Un periodo que aún no ha empezado
no es un fallo: debajo del selector sale «Ese periodo aún no ha empezado.», el panel dice que no hay datos en ese
periodo y lo pendiente de pagar sigue a la vista.
Implicados: EXPENSE-F12

### EXPENSE-F14 Ver los documentos de los gastos en Archivos
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Archivos
Pasos:
1. En **Archivos**, abre la carpeta «Gastos»: una carpeta por año con «Facturas recibidas» y «Tiques».
2. Cada documento se llama con su fecha, su proveedor y su número; ábrelo, descárgalo o pulsa «Abrir el
   gasto».
Entra: los gastos confirmados y sus documentos; un gasto sin confirmar no sale aquí.
Sale: nada guardado. Corregir un gasto cambia el nombre y la carpeta de su documento sin moverlo en el
almacén; descartarlo lo borra.
Si falla: lo mismo que BASE-F72.
Implicados: BASE-F136, BASE-F72, EXPENSE-F08

### EXPENSE-F15 Preguntar al asistente por los gastos y el balance
Estado: hecho
Actor: propietario, administrador, responsable, gestoría
Pantalla: el asistente
Pasos:
1. Pregunta al asistente, por ejemplo «¿cuánto he gastado este trimestre?», «¿cuánto gasté en el primer
   semestre de 2026?», «¿cuánto gasté del 1 de julio de 2025 al 30 de junio de 2026?», «¿qué facturas tengo
   por revisar?» o «¿qué le debo a mis proveedores?».
2. Pide un cambio, por ejemplo «marca como pagada la factura de Iberdrola de marzo»: el asistente enseña
   la tarjeta y lo hace al decirle que sí.
3. Adjunta en el chat una factura, un tique o el extracto del banco, en PDF o foto, y pídele que lo guarde: entra en
   Gastos o en Extractos como si lo subieras tú. Con la factura de un cargo, dile de qué cargo es.
4. Pídele el documento de un gasto, por ejemplo «dame el documento del gasto de Iberdrola»: sale bajo su respuesta, con el
   botón para descargarlo.
5. Quien ve el banco le pregunta por los cargos, por ejemplo «¿qué cargos del banco no tienen factura?», y le pide
   vincular uno con su gasto, soltar el que no es suyo o marcar que no necesita factura. La tarjeta dice el concepto, el
   día y el importe del cargo. Para borrar un extracto pide además escribir la palabra de confirmación, y dice cuántos
   cargos se borran con él.
Entra: los gastos, los proveedores, el balance, los extractos y sus cargos, y los ajustes que la persona puede ver; y el
fichero que adjunta. Los cargos de un extracto también pueden ir escritos en el chat; un Excel o un CSV se importa en
Extractos.
Sale: lo de cada flujo que pide (EXPENSE-F01, EXPENSE-F04, EXPENSE-F07 a EXPENSE-F11, EXPENSE-F14, EXPENSE-F17 a
EXPENSE-F21 y EXPENSE-F23 a EXPENSE-F29). Si pregunta
cuánto le ha quedado, el resultado del balance y, si acaso, el IVA a pagar o a compensar aparte, como en
EXPENSE-F12. Junto al resultado, el asistente recibe qué es, en el idioma de la persona: «Lo que le queda al negocio,
con el IVA a pagar ya descontado» o «Lo que le queda al negocio, con el IVA a compensar ya contado».
Si falla: lo mismo que en cada flujo; sin permiso, el asistente no ofrece lo que no se puede hacer. Si el cargo, el
extracto o el gasto ya no existe, si ese gasto ya va con otro cargo o si el documento no se puede volver a leer, lo dice
sin enseñar la tarjeta.
Implicados: EXPENSE-F01, EXPENSE-F04, EXPENSE-F09, EXPENSE-F12, EXPENSE-F14, EXPENSE-F17, EXPENSE-F21, EXPENSE-F23,
EXPENSE-F24, EXPENSE-F25, EXPENSE-F26, EXPENSE-F27, EXPENSE-F28

### EXPENSE-F16 Retomar una lectura que se quedó a medias
Estado: hecho
Actor: el sistema
Pantalla: ninguna
Pasos:
1. Cada minuto en que hay algún gasto «Leyendo» cuyo plazo de lectura ha vencido (el aviso se perdió, el
   proceso se paró a medias o el asistente estaba ocupado), el Hub lo vuelve a mandar a leer como en
   EXPENSE-F03, hasta tres veces.
2. Sin gastos «Leyendo», no se programa nada.
Entra: los gastos «Leyendo» con el plazo vencido.
Sale: lo de EXPENSE-F03.
Si falla: lo de EXPENSE-F03; un gasto mandado ya tres veces que nunca volvió queda «Por revisar» con «El
asistente no contestó».
Implicados: EXPENSE-F03

### EXPENSE-F17 Volver a leer un documento
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Revisión del gasto
Pasos:
1. En un gasto «Por revisar» que no se leyó porque el asistente no contestó o porque se acabaron los
   mensajes del mes, pulsa «Volver a leer».
2. El gasto vuelve a «Leyendo» y se lee como la primera vez.
Entra: el gasto «Por revisar» con ese motivo.
Sale: el gasto «Leyendo»; Gastos avisa (`expense.expense.updated`) y, al terminar, lo de EXPENSE-F03.
Lo escrito a mano se queda donde la lectura no proponga nada.
Si falla: con otro motivo (un documento que no se puede leer), «Este documento no se puede volver a
leer: rellena el gasto a mano». Quien solo ve los gastos (la gestoría) lee por qué no se leyó, sin «Volver a leer» ni
«Puedes rellenarlo a mano».
Implicados: EXPENSE-F03, EXPENSE-F06

### EXPENSE-F18 Enviar los gastos a la gestoría cada mes o cada trimestre
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Ajustes
Pasos:
1. En Ajustes, activa «Enviar los gastos de cada periodo», elige en «Enviar a» a las personas del negocio que lo
   reciben y elige «Cada»: mes o trimestre. El listado sale de la dirección de ERPlora, así que solo va a personas del
   negocio, nunca a un correo escrito a mano; la gestoría, una vez invitada al negocio, es una más.
   Si quien lo configura tiene acceso a alguna cuenta conectada de la Bandeja de correo, Ajustes ofrece además «Enviar
   desde»: ERPlora en nombre del negocio o una de esas cuentas. Desde una cuenta, «Enviar a» pasa a ser «Correos de la
   gestoría», donde se escriben uno o varios correos separados por comas, y la ayuda dice a qué dirección llegan las
   respuestas; al volver a ERPlora, entre los destinatarios solo se quedan las personas del negocio.
2. Pulsa «Guardar».
3. El día 1 de cada mes o de cada trimestre, cada correo recibe el listado en Excel de los gastos
   confirmados del periodo que acaba de terminar, por fecha de emisión, el mismo que se descarga de la
   lista. Desde ERPlora, las respuestas van al correo del propietario; desde una cuenta, el listado sale de ella, como
   la persona que la eligió, y las respuestas llegan a esa cuenta.
4. Ajustes dice cuándo es el próximo envío y de qué periodo, y el último que se hizo: a cuántos correos
   salió y, si alguno no salió, por qué.
Entra: una o varias personas del negocio (por su correo) o, desde una cuenta de la Bandeja, la cuenta y los correos
escritos; y la periodicidad.
Sale: los ajustes guardados; Gastos avisa (`expense.settings.updated`). Cada periodo sale una sola vez a
cada correo, y el primero que sale es el que termina después de activar el envío o de cambiar la
periodicidad. Al desactivarlo no sale ninguno más.
Si falla: un correo que no vale: «Escribe un correo electrónico válido.» bajo el campo; uno que no es de nadie del negocio
(por la API o el asistente): «Desde la dirección de ERPlora el correo solo va a alguien del negocio, que lo reenvía.»;
activarlo sin ningún correo: «Escribe al menos un correo.»; una cuenta desde la que no puede enviar: «No puedes enviar
desde esa dirección.» bajo «Enviar desde», y quien no tiene acceso a la cuenta elegida tampoco puede cambiar a quién va
(el resto de los ajustes, sí). Un envío que no sale se queda en Ajustes con su motivo (el correo no admite mensajes, el
servidor de correo no contestó, el negocio no tiene un correo de propietario para las respuestas, ya no es el correo de
nadie del negocio, la dirección desde la que sale ya no acepta su contraseña o ha perdido su permiso en Microsoft) y no
se vuelve a mandar solo.
Implicados: EXPENSE-F10, BASE-F138, EMAIL_INBOX-F20

### EXPENSE-F19 Avisar de los gastos por pagar
Estado: hecho
Actor: propietario, administrador, responsable
Pantalla: Ajustes
Pasos:
1. En Ajustes, activa «Avisar de los gastos por pagar» y escribe cuántos días antes del vencimiento
   quieres el aviso.
2. Pulsa «Guardar».
3. Mientras haya gastos confirmados sin pagar que vencen en ese plazo o ya vencidos, la campana lo dice
   con cuántos son, y su botón lleva a la lista de los gastos pendientes de pago.
4. Al marcarlos como pagados, el aviso baja solo.
Entra: los días antes del vencimiento (con 0, solo los que vencen hoy o ya vencieron).
Sale: los ajustes guardados; Gastos avisa (`expense.settings.updated`). El aviso lo ve quien puede
gestionar los gastos.
Si falla: un número que no es entero o es negativo, su motivo bajo el campo.
Implicados: EXPENSE-F09, EXPENSE-F10

### EXPENSE-F20 Subir el extracto del banco en Excel o CSV
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. Descarga del banco el extracto de la cuenta en Excel (.xlsx) o CSV.
2. En **Extractos**, suéltalo en la pantalla o pulsa el botón de subir y elígelo. El fichero se lee en el dispositivo, sin
   mandarlo entero ni gastar mensajes del asistente.
3. Sale «Importar extracto» con las columnas que se han reconocido (Fecha, Concepto e Importe, o Cargo si el banco
   separa cargos y abonos; y en «Beneficiario y observaciones», las que dicen a quién se pagó y lo que anota el banco,
   como Beneficiario, Ordenante, Observaciones o Más datos) y cuántos cargos salen y de qué fechas. Cambia una columna
   si no es la buena.
4. Pulsa «Importar»: los cargos entran en la lista y se emparejan con los gastos.
Entra: el extracto, con una fila de cabecera; las filas de antes de la cabecera (el titular, la cuenta) no cuentan.
Fechas como `31/12/2026` o `2026-12-31` e importes como `-1.234,56` o `-1234.56`.
Sale: el extracto con sus **cargos**, las filas de importe negativo (o con importe en la columna de cargos), cada uno
en positivo; los ingresos no se guardan. Un cargo que ya estaba (la misma fecha, concepto e importe, contados por
veces) no se repite; si ahora trae el beneficiario o las observaciones que le faltaban, se completan. Sale «Se han
añadido N cargos» y, si alguno ya estaba, cuántos. Gastos avisa (`expense.statement.imported`).
Si falla: un .xls antiguo, «Este Excel es del formato antiguo (.xls): ábrelo y guárdalo como .xlsx o descarga el
extracto en CSV»; un fichero que no se lee, «No se pudo leer el extracto»; sin una columna de fecha o de importe, o sin
ningún cargo, «No hay cargos con estas columnas» y no se importa nada; con todos los cargos ya subidos, «Todos los
cargos de este extracto ya estaban» y no se guarda el extracto.
Implicados: EXPENSE-F21, EXPENSE-F22

### EXPENSE-F21 Ver los cargos del banco y los que no tienen factura
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. Abre **Extractos**: la lista de los cargos sin factura, del más reciente al más antiguo.
2. Cambia el estado para ver los que tienen factura, los que no la necesitan o todos; filtra por extracto o fechas, o
   busca por concepto.
3. En un cargo con factura, toca su factura para abrir el gasto.
4. En **Extractos**, toca un extracto para ver sus cargos.
Entra: los cargos de los extractos subidos.
Sale: nada guardado.
Si falla: «No se pudieron cargar los cargos» con el motivo y «Reintentar».
Implicados: EXPENSE-F20, EXPENSE-F23, EXPENSE-F24, EXPENSE-F25

### EXPENSE-F22 Emparejar los cargos con los gastos
Estado: hecho
Actor: el sistema
Pantalla: ninguna (se ve en Extractos)
Pasos:
1. Al importar un extracto, y cada vez que un gasto se lee, se corrige, se confirma o se descarta, se vuelven a
   calcular las parejas: cada cargo busca los gastos con el mismo importe y la fecha de emisión entre 90 días antes y 20
   días después del cargo. Cuentan los gastos por revisar y los confirmados; un gasto va con un solo cargo.
2. Un cargo con un solo gasto posible, que no es posible para otro cargo, se empareja con él.
3. Si hay varios, solo se empareja el gasto del mismo día que el cargo (la fecha de emisión igual a la del cargo), uno con
   uno; y si aun así quedan varios, el único cuyo proveedor nombra el concepto, el beneficiario o las observaciones.
   Cada pareja hecha puede dejar a otro cargo sin dudas, y se vuelve a mirar.
4. Si sigue habiendo varios, no se adivina: el cargo queda «Sin factura» y el gasto sin cargo, para que la persona suba
   la factura desde el cargo o lo vincule con su gasto.
Entra: los cargos y los gastos; los cargos de una pareja que hizo la persona y las parejas rechazadas no cuentan.
Sale: los cargos emparejados pasan a «Con factura»; Gastos avisa de cada uno (`expense.charge.updated`). Su gasto pasa a
«Pagada» si aún no lo estaba, porque el cargo dice que el dinero ya salió (`expense.expense.paid`), y en su revisión sale
la fecha y el concepto del cargo. Una pareja que ya no cumple la regla se suelta, y su gasto vuelve a «Pendiente» si fue
ella quien lo marcó. Un gasto que se descarta suelta su cargo, que vuelve a buscar.
Si falla: nada se empareja dos veces; un cargo que no casa sigue «Sin factura». Un gasto rechazado con «No es esta»
 no vuelve a ese cargo.
Implicados: EXPENSE-F20, EXPENSE-F25, EXPENSE-F28

### EXPENSE-F23 Subir la factura de un cargo
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. En un cargo sin factura, pulsa el botón de subir la factura y elige el PDF o la foto.
2. El documento entra en Gastos como cualquier documento subido, «Leyendo», y el cargo pasa a «Con factura» con ese gasto.
3. Revisa y confirma el gasto como siempre.
Entra: un cargo sin factura y el documento, de hasta 25 MB.
Sale: el gasto «Leyendo» unido al cargo y «Pagada», como en EXPENSE-F22; esta pareja la ha hecho la persona y el
emparejamiento no la vuelve a calcular. Gastos avisa (`expense.expense.uploaded` y `expense.charge.updated`). Si el
documento ya estaba subido, se une ese gasto.
Si falla: lo mismo que al subir un documento; si el documento es el de un gasto que ya va con otro cargo, «Esa factura ya va con
otro cargo» y no se une.
Implicados: EXPENSE-F01, EXPENSE-F04

### EXPENSE-F24 Marcar que un cargo no necesita factura
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. En un cargo sin factura que no la lleva (una comisión del banco, un impuesto, una nómina, un traspaso), pulsa el
   botón de no necesita factura: pasa a «No necesita factura».
2. Para deshacerlo, en ese cargo pulsa el botón de necesita factura: vuelve a «Sin factura» y busca pareja.
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «COMISION MANTENIMIENTO: No necesita factura».
Entra: un cargo.
Sale: el cargo marcado o desmarcado; Gastos avisa (`expense.charge.updated`). Un cargo que no necesita factura no toca
ningún gasto.
Si falla: un cargo que ya no existe, «Este cargo ya no existe».
Implicados: EXPENSE-F21, EXPENSE-F22

### EXPENSE-F25 Soltar un gasto mal emparejado
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. En un cargo con factura cuyo gasto no es el suyo, también uno que se vinculó a mano, pulsa el botón de
   No es esta.
2. El cargo suelta ese gasto, que no vuelve a proponerse para él, y busca otro; si no lo hay, queda «Sin
   factura».
3. Un aviso dice en qué quedó, también donde la columna Estado no cabe: 
   «RECIBO GESTORIA RUIZ: Sin factura».
Entra: un cargo con factura.
Sale: el cargo sin ese gasto; el gasto sigue en Gastos y vuelve a «Pendiente» si fue el emparejamiento quien lo marcó
como pagado (uno que la persona ya había marcado se queda «Pagada»); Gastos avisa (`expense.charge.updated` y, si
cambia el pago, `expense.expense.updated`).
Si falla: un cargo que ya no existe, «Este cargo ya no existe».
Implicados: EXPENSE-F22

### EXPENSE-F26 Borrar un extracto
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. En **Extractos**, pulsa el botón de borrar de un extracto: sale «¿Borrar este extracto y sus cargos?».
2. Pulsa «Borrar» («Cancelar» no borra nada).
Entra: un extracto subido.
Sale: el extracto y los cargos que trajo, borrados; sus gastos siguen en Gastos, y los que sus cargos habían marcado
como pagados vuelven a «Pendiente». Gastos avisa (`expense.statement.deleted`).
Si falla: un extracto que ya no existe, «Este extracto ya no existe».
Implicados: EXPENSE-F20

### EXPENSE-F27 Leer un extracto en PDF o foto
Estado: hecho
Actor: propietario, administrador; el sistema
Pantalla: Extractos
Pasos:
1. En **Extractos**, suelta el extracto en PDF o una foto, o pulsa el botón de subir y elígelo: sale en **Extractos**
   «Leyendo».
2. El Hub lo manda a leer aparte, como el documento de un gasto; la persona puede seguir trabajando.
3. Al terminar, el extracto pasa a «Leído» con cuántos cargos se han leído y de qué fechas, y un aviso lo dice en la
   pantalla, para que se vea si falta alguno. Sus cargos entran en la lista y se emparejan.
Entra: el extracto, de hasta 25 MB (un PDF se lee hasta 9 MB); un mensaje del asistente del plan.
Sale: el extracto «Leído» con sus cargos, los movimientos de importe negativo, en positivo; los ingresos no se guardan
y un cargo que ya estaba no se repite. El fichero se borra al terminar la lectura. Gastos avisa
(`expense.statement.uploaded` y `expense.statement.read`).
Si falla: el extracto queda «No leído», con su motivo y sin ningún cargo: la lectura llegó cortada (un extracto muy
largo, que se sube por partes o en Excel), no se encontraron cargos, los mensajes del mes están gastados, el archivo no
se puede leer o es demasiado grande, o el asistente no contestó tras tres envíos. Un fichero que no es PDF ni imagen:
«Un extracto se lee de un PDF o una foto; un Excel o un CSV se importa tal cual». El mismo fichero otra vez da el
extracto que ya existe. Un fichero de más de 25 MB: «El archivo pasa de 25 MB», y no se sube.
Implicados: EXPENSE-F03, EXPENSE-F20, EXPENSE-F22

### EXPENSE-F28 Vincular un cargo con un gasto que ya está en Gastos
Estado: hecho
Actor: propietario, administrador
Pantalla: Extractos
Pasos:
1. En un cargo sin factura cuya factura ya está en Gastos, pero que no se emparejó (su importe no es el del cargo, o
   había varias que encajaban), pulsa el botón de vincular con un gasto.
2. Sale «Vincular con un gasto» con un buscador de los gastos que aún no van con ningún cargo, los más parecidos
   primero: el importe más cercano al del cargo y, a igual importe, la fecha más cercana. Cada uno enseña el proveedor y
   el número, la fecha y el total; se busca por proveedor o número.
3. Elige uno y pulsa «Vincular» («Cancelar» no cambia nada).
Entra: un cargo sin factura y un gasto leído (por revisar o confirmado) que no va con ningún cargo ni se rechazó para
este con «No es esta».
Sale: el cargo «Con factura» con ese gasto, que pasa a «Pagada» como en EXPENSE-F22; la pareja la ha hecho la persona y
el emparejamiento no la vuelve a calcular. «No es esta» la deshace (EXPENSE-F25). Gastos avisa
(`expense.charge.updated` y, si cambia el pago, `expense.expense.paid`).
Si falla: sin gastos que vincular, «No hay gastos sin cargo»; si la lista no se pudo cargar, «Reintentar»; un gasto que ya
va con otro cargo, «Esa factura ya va con otro cargo»; un cargo que ya no existe, «Este cargo ya no existe».
Implicados: EXPENSE-F21, EXPENSE-F22, EXPENSE-F25

### EXPENSE-F29 Ver en el Panel los cargos del banco sin factura
Estado: hecho
Actor: propietario, administrador
Pantalla: Panel
Pasos:
1. Abre el **Panel** de Gastos: junto a «Por revisar» y «Sin datos de factura» está «Cargos sin factura», con cuántos
   cargos del periodo elegido no tienen factura y cuánto suman.
2. Si algún cargo del periodo va con un gasto de otro importe, debajo sale «Diferencia en vinculados» con
   la suma de esas diferencias, el cargo menos el total del gasto.
3. Toca la cifra: se abre Extractos en los cargos sin factura de ese periodo.
Entra: los cargos de los extractos subidos, por su fecha; los que no necesitan factura no cuentan.
Sale: nada guardado. Si aún no se ha subido ningún extracto, la cifra no dice cero: dice «Subir un extracto» y lleva a
Extractos. Quien no ve el banco no la tiene, y quien lo ve sin ver las cifras del negocio ve cuántos son, sin importes.
Si falla: la cifra dice que no se pudo cargar, con «Reintentar».
Implicados: EXPENSE-F12, EXPENSE-F21, EXPENSE-F28

### EXPENSE-F30 Rellenar los campos propios del negocio en un proveedor y buscar por ellos
Estado: hecho
Actor: propietario, administrador, responsable; la gestoría los busca y los filtra
Pantalla: Proveedores
Pasos:
1. El negocio crea sus campos en Ajustes · Campos, en «Campos de» «Proveedores»: la persona de contacto, el
   día de reparto…
2. En **Proveedores**, la ventana de un proveedor los enseña debajo del NIF, en «Campos personalizados», cada uno con su
   forma. Se rellenan y se pulsa «Guardar».
3. El buscador de la tabla encuentra también lo que dicen los de texto. Los de selección y los de sí o no son sus filtros;
   «No» incluye los proveedores que no lo tienen dicho.
4. **Descargar** los lleva, cada uno en su columna; en la tabla no son columna.
Entra: los campos del negocio, de la plataforma.
Sale: el proveedor con sus valores; Gastos avisa (`expense.supplier.updated`). Son datos internos: no van en el envío a la
gestoría. Como los proveedores, sus valores no viajan en una copia de seguridad ni en una plantilla; los campos, sí.
Si falla: el motivo sale debajo de su campo y no se guarda nada del proveedor: «Este campo es obligatorio.», «Introduce un
número.», «Introduce una fecha válida.». Un campo obligatorio se pide al guardar la ventana, no al confirmar un gasto que
da de alta a su proveedor.
Implicados: BASE-F145, EXPENSE-F11

## Servicios: lo que entra y lo que sale

### Lo que ofrece: consultas (leen, no cambian nada; todas se pueden seguir en vivo)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los gastos, con búsqueda, filtros y páginas (hasta 100 por página) | ver | F10, F15 | `expense.expense.list` |
| Un gasto entero, con sus líneas de IVA, su documento y sus posibles duplicados | ver | F04–F09, F15 | `expense.expense.get` |
| El documento de un gasto | ver | F04, F14, F15 | `expense.expense.file` |
| En qué punto de la lectura está cada uno de unos gastos dados, o que ya no existe: lo que sigue la lista de los ficheros que acaba de subir, sea cual sea su periodo | ver | F01, F07, F15 | `expense.expense.statuses` |
| Cuánto suman los gastos de una búsqueda: los confirmados, los que quedan por pagar y los vencidos | ver | F10, F15 | `expense.expense.totals` |
| Los proveedores, con búsqueda y páginas | ver | F11, F15, F30 | `expense.supplier.list` |
| Un proveedor y cuántos gastos tiene | ver | F11, F15, F30 | `expense.supplier.get` |
| Las cifras del balance de un periodo | ver el balance | F12, F13, F15 | `expense.balance.summary` |
| Los gastos por categoría, por mes y por proveedor, y los próximos vencimientos | ver el balance | F12, F15 | `expense.balance.breakdown` |
| Lo que se debe a los proveedores hoy, con los próximos vencimientos | ver el balance | F12, F15 | `expense.balance.payable` |
| La carpeta «Gastos» de Archivos | ver | F14, F15 | `expense.folder.list` |
| Cuándo vence la lectura más antigua a medias, de un gasto o de un extracto | el sistema | F16, F27 | `expense.reading.next_resume` |
| Los ajustes de Gastos, con el próximo envío a la gestoría y el último | ver | F15, F18, F19 | `expense.settings.get` |
| Cuántos gastos sin pagar vencen en el plazo del aviso o ya vencieron | gestionar | F19 | `expense.expense.count_due` |
| Cuándo toca el próximo envío a la gestoría o recoger uno a medias | el sistema | F18 | `expense.period_email.next_due` |
| Los cargos del banco, con búsqueda, filtros y páginas | ver el banco | F15, F21 | `expense.charge.list` |
| Los extractos subidos, con páginas | ver el banco | F15, F21, F26 | `expense.statement.list` |
| Los gastos que se pueden vincular con un cargo, los más parecidos primero | ver el banco | F15, F28 | `expense.charge.candidates` |
| Cuántos cargos de unas fechas no tienen factura, cuánto suman y la diferencia de los vinculados | ver el banco | F15, F29 | `expense.charge.summary` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Sube un documento y crea su gasto «Leyendo»; el mismo fichero otra vez devuelve el que ya existe | gestionar | F01, F02, F15 | `expense.expense.upload` |
| Cambia un gasto (solo lo enviado) | gestionar | F06, F08, F15 | `expense.expense.update` |
| Confirma un gasto y le da su número de registro | gestionar | F04, F05, F15 | `expense.expense.confirm` |
| Borra un gasto sin confirmar y su documento | gestionar | F05, F07, F15 | `expense.expense.discard` |
| Marca un gasto como pagado | gestionar | F09, F15 | `expense.expense.mark_paid` |
| Cambia el nombre o el NIF de un proveedor | gestionar | F11, F15, F30 | `expense.supplier.update` |
| Manda a leer un gasto recién subido | el sistema | F03 | `expense.reading.start` |
| Guarda lo leído, o el motivo de no haberlo leído | el sistema | F03 | `expense.reading.record` |
| Vuelve a mandar a leer las lecturas a medias, de gastos y de extractos | el sistema | F16, F27 | `expense.reading.resume_due` |
| Vuelve a leer un gasto que no se leyó porque el asistente no contestó o no quedaban mensajes | gestionar | F15, F17 | `expense.reading.retry` |
| Cambia los ajustes (solo lo enviado) | cambiar los ajustes | F15, F18, F19 | `expense.settings.update` |
| Prepara los envíos del periodo a la gestoría y recoge los que se quedaron a medias | el sistema | F18 | `expense.period_email.send_due` |
| Toma un envío que espera salir, para que nadie más lo mande | el sistema | F18 | `expense.period_email.claim` |
| Guarda cómo acabó un envío: si salió o por qué no | el sistema | F18 | `expense.period_email.record` |
| Guarda los cargos de un extracto leído en el dispositivo y los empareja | gestionar el banco | F15, F20 | `expense.statement.import` |
| Borra un extracto y sus cargos | gestionar el banco | F15, F26 | `expense.statement.delete` |
| Sube un extracto en PDF o foto y lo deja «Leyendo» | gestionar el banco | F15, F27 | `expense.statement.upload` |
| Manda a leer un extracto recién subido | el sistema | F27 | `expense.statement.read_start` |
| Guarda los cargos leídos de un extracto, o el motivo de no haberlo leído | el sistema | F27 | `expense.statement.record` |
| Sube la factura de un cargo y la une a él | gestionar el banco | F15, F23 | `expense.charge.upload_invoice` |
| Marca que un cargo no necesita factura | gestionar el banco | F15, F24 | `expense.charge.mark_not_needed` |
| Vuelve a pedir factura para un cargo | gestionar el banco | F15, F24 | `expense.charge.mark_needed` |
| Suelta el gasto de un cargo y no lo vuelve a proponer | gestionar el banco | F15, F25 | `expense.charge.unmatch` |
| Vincula un cargo con un gasto que ya está en Gastos | gestionar el banco | F15, F28 | `expense.charge.link` |
| Empareja los cargos sin factura con los gastos | el sistema | F22 | `expense.charge.match` |

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Documento subido | Subir un fichero nuevo | El gasto (`id`) | `expense.expense.uploaded` |
| Documento leído | Termina la lectura, con datos o con su motivo | El gasto (`id`) | `expense.expense.read` |
| Gasto cambiado | Cambiar algo de un gasto, o volver a leerlo | El gasto (`id`) | `expense.expense.updated` |
| Gasto confirmado | Confirmar | El gasto (`id`) | `expense.expense.confirmed` |
| Gasto borrado sin confirmar | Descartar | El gasto (`id`) | `expense.expense.discarded` |
| Gasto pagado | Marcarlo como pagado | El gasto (`id`) | `expense.expense.paid` |
| Proveedor nuevo | Confirmar o corregir un gasto de un proveedor sin ficha | El proveedor (`id`) | `expense.supplier.created` |
| Proveedor cambiado | Cambiar su nombre o su NIF | El proveedor (`id`) | `expense.supplier.updated` |
| Ajustes cambiados | Guardar los ajustes | Los campos cambiados (`fields`) | `expense.settings.updated` |
| Envío a la gestoría hecho | Sale el correo de un periodo | El envío (`id`) | `expense.period_email.sent` |
| Envío a la gestoría no hecho | El correo de un periodo no sale | El envío (`id`) y su motivo (`failure`) | `expense.period_email.failed` |
| Extracto importado | Importar un extracto | El extracto (`id`) | `expense.statement.imported` |
| Extracto borrado | Borrar un extracto | El extracto (`id`) | `expense.statement.deleted` |
| Extracto subido | Subir un extracto en PDF o foto | El extracto (`id`) | `expense.statement.uploaded` |
| Extracto leído | Termina la lectura de un extracto, con cargos o con su motivo | El extracto (`id`) | `expense.statement.read` |
| Cargo cambiado | Emparejarlo, vincularlo, soltarlo, subir su factura o marcar si la necesita | El cargo (`id`) | `expense.charge.updated` |

Qué refresca cada aviso: la lista y la revisión, con todos los del gasto; los proveedores, con los del
proveedor y la confirmación; el balance, con la confirmación, el cambio, el pago y el borrado, y con
los avisos de Facturación que cambian sus ingresos; la carpeta de Archivos, con la confirmación, el
cambio y el borrado; Ajustes, con los ajustes cambiados y cada envío hecho o no hecho; el aviso de los
gastos por pagar, con todos los del gasto y los ajustes cambiados.

### A qué reacciona y lo que necesita de otras apps

- Reacciona a su propio aviso de documento subido para mandarlo a leer (EXPENSE-F03), y al de extracto subido para
  leerlo (EXPENSE-F27).
- Reacciona a sus avisos de gasto leído, cambiado, confirmado y borrado para emparejar los cargos sin factura
  (EXPENSE-F22).
- Necesita **Facturación** (`requires`): los ingresos sin IVA y el IVA repercutido del balance salen de
  `invoice.invoice.revenue`, con los permisos de quien pregunta.
- Usa el asistente del plan, en erplora.com, para leer los documentos.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Gestoría | Servicio |
|---|---|---|---|---|---|---|
| Ver los gastos y los proveedores | sí | sí | sí | no | sí | `expense.view` |
| Subir, revisar, confirmar y descartar gastos y cambiar proveedores | sí | sí | sí | no | no | `expense.manage` |
| Ver el balance de ingresos y gastos | sí | sí | sí | no | sí | `expense.view_balance` |
| Ver los cargos del banco y los extractos | sí | sí | no | no | no | `expense.view_bank` |
| Subir y borrar extractos y justificar los cargos del banco | sí | sí | no | no | no | `expense.manage_bank` |
| Cambiar los ajustes de Gastos | sí | sí | sí | no | no | `expense.manage_settings` |

El balance enseña los ingresos de todo el negocio solo a quien puede ver las facturas de todos y las
cifras del negocio (Facturación).

## Para quien lo mantiene

- Modelos: `Supplier` (nombre y NIF; un NIF no vacío es único), `Expense` (tipo, estado `reading`,
  `to_review` o `confirmed`, el proveedor leído o escrito y su ficha al confirmar, número, fecha, total,
  retención, categoría, pago y vencimiento, el fichero con su clave, tipo, tamaño y SHA-256, el motivo de
  una lectura no hecha, el plazo de la lectura `resume_at`, `document_currency` (la moneda del documento si no es
  la del negocio, vacía si lo es) y, al confirmar, `registry_year` y `registry_number`), `ExpenseTaxLine` (base,
  tipo y cuota) y `RegistryCounter` (uno por año). Importes en céntimos, siempre en la moneda del negocio, y
  claves UUIDv7.
- Ajustes: `Settings`, una fila como mucho (`singleton`); sin ella valen los de fábrica (sin envío, cada
  trimestre, sin avisos, 3 días). `sending_since` guarda desde cuándo envía con la periodicidad de ahora:
  se pone al activar el envío o al cambiar la periodicidad, y solo sale un periodo que termina después.
- El envío a la gestoría: `PeriodEmail`, uno por periodo y correo (único), con su estado `queued`,
  `sending`, `sent` o `failed` y su motivo. La tarea `send_period_emails` (cada 5 minutos, `pending`:
  `expense.period_email.next_due`, el día 1 a las 00:00 en la zona del negocio) crea los de cada correo y
  deja su entrega a `base.outbound.after_commit`: `expense.period_email.claim` la toma, el Excel sale de
  `base.list.export` sobre `expense.expense.list` (confirmados, por fecha de emisión) en el idioma del
  negocio y `base.business_mail.send` lo entrega, solo a una persona del negocio, con las respuestas al propietario;
  `expense.period_email.record` guarda cómo acabó. La misma tarea vuelve a entregar uno que nadie tomó en
  10 minutos y deja como no confirmado (`unconfirmed`) uno que lleva 30 minutos saliendo. Los motivos:
  `refused`, `unavailable`, `no_reply`, `not_built` y `unconfirmed`.
- El aviso de los gastos por pagar es un contador de la campana (`BellCounter` `payments_due`) sobre
  `expense.expense.count_due`: los confirmados sin pagar con vencimiento hasta hoy más los días del ajuste,
  y la fecha del más antiguo (`earliest`). Con el aviso apagado cuenta cero. Como un día nuevo mete gastos en el
  plazo sin ningún aviso de la app, la campana lo vuelve a leer cada hora (`bell_refresh_every`).
- El número de registro sale del contador del año con `UPDATE … RETURNING` (un `F() + 1` que Django lee
  de vuelta), nunca con secuencias ni optimista; dos confirmaciones a la vez nunca comparten número. El
  año es el de la confirmación, en la zona del negocio.
- El SHA-256 del fichero es único: dos subidas iguales a la vez dejan un solo gasto.
- El fichero se guarda una vez con la clave `expense/<SHA-256>.<extensión>` (la huella: una subida repetida tras un
  corte de la base de datos escribe el mismo objeto, nunca otro) del almacén del
  negocio, cuenta en el espacio del plan (no está en `uncounted_media`) y se borra tras el COMMIT de
  «Descartar». Su nombre y su carpeta en Archivos salen de los datos del gasto.
- La lectura: `expense.expense.upload` graba `expense.expense.uploaded` en la misma transacción y la
  reacción `expense.reading.start` toma el plazo de lectura (`resume_at`, 5 minutos) y deja la llamada
  a `base.outbound.after_commit`, en los hilos del worker; el trabajo suelta su conexión antes de esperar
  al modelo y graba el resultado con `expense.reading.record`, que no hace nada si el gasto ya no está
  «Leyendo». La tarea `resume_readings` (cada minuto, `pending`: `expense.reading.next_resume`) recoge
  los plazos vencidos. Cada envío cuenta en `reading_attempts`: un rechazo que la pasarela marca
  `retriable` deja el gasto «Leyendo» hasta el tercer envío, y el último lo deja `unavailable`; lo que
  decide si se reintenta es ese campo, nunca una lista de códigos del Hub.
- La pregunta va por `POST /internal/assistant/chat` (`base/assistant/once.py`, el mismo turno que
  los pasos del asistente de Automatizaciones, con sus tres intentos): el documento como adjunto (la
  imagen reducida a WebP de 2048 px como `image_url`, el PDF de hasta 9 MB como `input_file`), unas
  instrucciones y una sola herramienta, `record_expense`, con `tool_choice` para que el modelo conteste
  llamándola. Los importes llegan en euros y se guardan en céntimos; un dato que no vale se deja vacío.
  Los motivos de una lectura no hecha: `quota` (`assistant.quota_exceeded`), `unsupported`, `too_large`
  (también un 413 `payload_too_large`), `unreadable` (el modelo no devolvió el formulario o
  `assistant.provider_rejected`) y `unavailable` (cualquier otro fallo, como
  `assistant.tool_choice_unsupported`). Un PDF dañado o cifrado o una imagen que no se abre no se
  mandan (`pypdfium2` y Pillow lo comprueban antes): llegarían al modelo como una nota y gastarían un
  mensaje. El Hub no pone tope de páginas: si el proveedor rechaza un PDF, es `unreadable`.
- Duplicados: la huella al subir; al leer y al confirmar, una factura por NIF del proveedor (o nombre,
  sin NIF), número y año de la fecha (sin distinguir mayúsculas), y un tique sin número por NIF (o
  nombre, sin NIF), fecha y total. Confirmar con un posible duplicado da 409 `expense.possible_duplicate` salvo con
  `other_invoice`. Solo un gasto por revisar lleva `possible_duplicate` y sus `duplicates` (confirmados o por revisar):
  confirmarlo es la decisión de la persona, así que uno confirmado nunca los lleva.
- Errores: 422 `invalid_payload` con `fields` por campo (lo que falta para confirmar); 404 `not_found`
  («Este gasto ya no existe»); 409 `expense.still_reading`, `expense.already_confirmed`,
  `expense.possible_duplicate`, `expense.not_read_again` y `expense.supplier_exists`; 503
  `expense.document_not_kept` si el almacén no guarda el documento; 422 `base.file_too_large` (más de 25 MB);
  409 `base.file_no_space`.
- Archivos enseña la carpeta porque `ExpenseConfig.files_folder` la declara (BASE-F136): nombre
  «Gastos», lo que lleva a la ficha («Abrir el gasto»), la consulta `expense.folder.list` y el permiso `expense.view`. Las rutas son
  `<año>/invoices` y `<año>/receipts`, con el año de la fecha del gasto, y cada documento
  `<año>/<carpeta>/<id>.<extensión>`; el documento se ve en el visor y se
  descarga con `expense.expense.file`.
- El menú tiene una entrada por pestaña, como las demás apps: Gastos (`/expense/expenses`, con el icono de la app,
  porque «Mis apps» abre la primera, y la revisión en `/expense/expenses/<id>`), Proveedores (`/expense/suppliers`),
  Extractos (`/expense/bank`, con `expense.view_bank`), Panel (`/expense/dashboard`, con el icono del balance del
  Inicio, `ion:wallet-outline`, en el sitio de «Ingresos» de Facturación) y Ajustes (`/expense/settings`, solo con
  `expense.manage_settings`); las pestañas salen de ese menú (`useAppTabs`). El Panel lleva el balance si la
  persona tiene `expense.view_balance`, y si no, solo lo que queda por revisar. Las palabras del menú también son cómo
  el asistente nombra la app: las frases de ejemplo de todas las apps siguen llevando cada herramienta entre las diez
  primeras con estas entradas
  (`test_assistant_asks.py`). Las descripciones y las frases de ejemplo de las herramientas de Gastos evitan
  «proveedor», «número», «pagado» o «marcar» cuando no son su asunto.

- Lo que leen las tarjetas del asistente antes de una escritura no tiene pantalla: `expense.charge.get` (el cargo en
  palabras: concepto o beneficiario, día e importe), `expense.statement.get` (el fichero y cuántos cargos se van con él),
  `expense.charge.link_check` y `expense.reading.retry_check` (`queries/card_records.py`), que rechazan lo mismo que la
  escritura con la misma función. El documento de un gasto va al chat en `content_base64` de `expense.expense.file`; la
  ruta que lo sirve en la página pide `content=false` y lo manda en trozos. Si el almacén no lo da, 503
  `base.file_store_unavailable`.
- Extractos: `BankStatement` (el nombre y el tipo del fichero, cuántos cargos traía y de qué fechas), `BankCharge`
  (fecha, concepto, importe en céntimos y positivo, `no_invoice_needed`, el gasto con el que casa, uno a uno, que se
  suelta solo al borrar el gasto, `marked_paid`, si fue el emparejamiento quien marcó ese gasto como pagado, y `details`,
  el beneficiario y las observaciones; un cargo repetido se reconoce sin ellos, para no repetir los ya guardados; y
  `matched_by_hand`, si la pareja la hizo la persona al subir la factura desde el cargo o al vincularlo a mano) y `BankChargeRejection` (las parejas que la persona rechazó). El Excel y el CSV se
  leen en el navegador con `readTableFile` (`base/frontend/lib/table-file.ts`), que reconoce la fila de cabecera y las
  columnas por su nombre en español o en inglés; al servidor llegan solo los cargos. Un cargo repetido se cuenta por
  fecha, concepto e importe. El emparejamiento corre al importar y como reacción (`expense.charge.match`) a
  `expense.expense.read`, `updated`, `confirmed` y `discarded`. El selector de «Vincular con un gasto» pregunta a
  `expense.charge.candidates` (hasta 20, por proveedor o número) y vincula con `expense.charge.link`. La cifra del Panel
  sale de `expense.charge.summary`, viva con los mismos avisos que la lista de cargos. Un extracto en PDF o foto se lee como un gasto
  (`statement_reader.py`, con la herramienta `record_bank_movements`, el mismo arriendo y los mismos tres envíos, y la
  tarea de las lecturas a medias, que recoge gastos y extractos); unos argumentos que no se leen son una respuesta
  cortada (`cut`) y no guardan nada. El fichero va a `expense/statements/<SHA-256>.<extensión>` y se borra tras el
  COMMIT que guarda la lectura.

## Lo que NO hace, a propósito

- Asientos y plan contable, el detalle línea a línea de cada factura, pedidos de compra, aprobaciones,
  recibir gastos reenviando un correo, pagar al proveedor desde la app y convertir monedas: un documento en otra
  moneda guarda la suya y sus importes van en la del negocio, los que escribe la persona.
- Del banco: la conexión directa con el banco, los ingresos del extracto y su comparación con las facturas
  emitidas, la Norma 43 y el `.xls` antiguo, los pagos parciales, las reglas para los cargos que se repiten y varias
  cuentas por separado.
- No comprueba el NIF contra ninguna lista: se guarda como está en el documento.
- No borra un gasto confirmado: se corrige.
- El envío a la gestoría lleva el listado, no los documentos: la gestoría los ve y los descarga con su
  propio acceso (el rol Gestoría).
- Los avisos de pago salen en la campana, no por correo.
