# Workbook — Propinas (app)
Prefijo: TIP
Alcance MVP: etapa TPV (restaurante y peluquería)
Estado de la app: hecho — la hoja Cobro propone la propina, también en cada cobro al repartir y con «Quédese el cambio»
en efectivo, y la anota con su venta; en la pantalla Propinas se anota, se ajusta, se anula y se echa al bote, y sale aparte
en la caja; Ajustes guarda las sugerencias de cada forma de pago; el Informe da las propinas por persona y por turno y lo
que se debe a cada uno, con «Pagar»; cada empleado ve las suyas en «Mis propinas», donde declara las del turno y ve lo
pagado y lo pendiente; en Reparto se crean, cambian y borran las reglas del reparto, se ve su vista previa y se aprueba o
se reabre el reparto de un día

> Manual de usuario y especificación de la app `tip`. Se escribe **antes** que el código: no se programa
> nada que no esté aquí, y cada flujo pasa a `Estado: hecho` cuando sus tests están en verde (servidor y
> páginas). Su ficha funcional es Toast, completada con lo que hacen Square, Lightspeed, SumUp, Odoo, Shopify y los TPV
> españoles (Revo, Ágora, Glop); ver «Referencia adoptada».

## Para qué sirve y para quién

Propinas guarda la propina que el cliente deja al pagar, con tarjeta o en efectivo, y de quién es. Se elige en la hoja
Cobro de Ventas con un toque: una sugerencia, otra cantidad o «Quédese el cambio». La de efectivo entra en la caja y,
después, se le paga a quien le toca; en el restaurante, las propinas pueden ir a un bote que se reparte entre el equipo.
La propina no es una venta: no lleva IVA ni cambia el tique.

### En detalle

Propinas guarda **la propina que el cliente deja al pagar**, con tarjeta o en efectivo, y **de quién es**.
La propina no es una venta: no lleva IVA, no cambia el tique y no llega a la AEAT. Se anota en el propio
cobro de Ventas, con un toque (un porcentaje sugerido, otra cantidad o «quédese el cambio»), entra en la
caja si es en efectivo y se le paga después a quien le toca. Sirve a los dos negocios:

- En el **restaurante**, la propina es del camarero que atiende la mesa o, si el negocio lo decide, va a un
  bote que se reparte entre sala, barra y cocina por horas fichadas o por puntos.
- En la **peluquería**, la propina es de la profesional que atendió a la clienta.

### Quién la usa y qué hace cada uno

- El **empleado** que cobra: anota la propina al cobrar o después sobre el tique, y ve las suyas.
- El **responsable**: además ajusta o anula una propina, define el reparto, lo aprueba y paga las
  propinas, y ve el informe de todo el equipo.
- El **propietario** y el **administrador**: todo, y además los ajustes.

### Lo que no hace

Propinas no cobra (es de Ventas), no cuadra la caja (es de Caja: Propinas le apunta lo que entra y sale) y
no hace nóminas.

## Referencia adoptada

ERPlora no inventa flujos: adopta los que el mercado ya probó (consultado el 2026-11-14).

- **La propina se anota en el cobro, con sugerencias y otra cantidad.** Square (en España) ofrece tres
  sugerencias, «otro importe» y «sin propina», en importes fijos para las cuentas pequeñas y en porcentaje
  para las grandes ([Square — liquidar pagos y gestionar propinas](https://squareup.com/help/es/es/article/8375-settle-payments-and-manage-tips));
  Shopify POS, hasta tres sugerencias y una cantidad libre ([Shopify — propinas en el TPV](https://help.shopify.com/manual/sell-in-person/transactions/tips));
  Odoo, el botón «Tip» de la pantalla de pago ([Odoo — propinas](https://www.odoo.com/documentation/17.0/applications/sales/point_of_sale/restaurant/tips.html));
  Lightspeed, «Add tip» en el pago ([Lightspeed K-Series — propinas](https://k-series-support.lightspeedhq.com/hc/articles/4415116773403)).
- **Sugerencias por forma de pago**: Revo XEF pide propina según la forma de pago y desde su versión 5.0 sugiere
  propinas por método ([Revo — formas de pago](https://support.revo.works/es/articles/66),
  [Revo XEF 5.0](https://support.revoxef.works/es/articles/1096)); Ágora deja configurar la propina sugerida
  al cobrar con tarjeta ([Ágora Payments](https://www.agorapos.com/agora-payments/)).
- **El cambio, de propina, si el empleado lo confirma**: Revo «convierte el cambio en propina» (también «con
  confirmación»), SumUp ofrece «Use for tip» cuando lo pagado pasa de la cuenta
  ([SumUp — gestión de propinas](https://help.sumup.com/en-GB/pos/articles/75000112645-tips-management)) y
  Lightspeed calcula la propina de lo entregado.
- **La propina es de quien atiende o cobra**: Square la atribuye a quien procesa el pago y por defecto
  «cada empleado se queda con las que recibe»
  ([Square — repartir propinas](https://squareup.com/help/es/es/article/8141-tip-out-team-members-with-square-for-restaurants));
  Toast, a quien lleva la cuenta ([Toast — cómo gestiona las propinas](https://support.toasttab.com/en/article/How-Toast-Handles-and-Distributes-Tips));
  SumUp y Lightspeed, a quien cobra. El bote y el reparto entre puestos son **opcionales** (Square y Toast los
  activan a mano; Toast con su Tips Manager).
- **La propina en efectivo que no pasa por el TPV se declara al cerrar el turno**, con aviso si es baja,
  como en Toast ([Toast — declarar propinas en efectivo](https://support.toasttab.com/en/article/Declaring-Cash-Tips)).
- **La caja cuenta la propina aparte**: SumUp la pone en el informe X y en el Z; Square da en el informe de turno
  las propinas con tarjeta y el efectivo que se debe al personal
  ([Square — informe de turno](https://squareup.com/help/es/es/article/8140-run-shift-report-with-square-for-restaurants)).
  Y pagar en efectivo propinas cobradas con tarjeta se apunta como salida de caja, o el cajón parece corto: es
  la queja repetida en los foros de Square
  ([comunidad de Square — propinas y caja](https://community.squareup.com/t5/Archived-Discussions-Read-Only/How-do-I-track-cash-in-my-till-and-pay-out-and-account-for-tips/td-p/2511/page/3))
  y de Toast ([comunidad de Toast — depósitos y propinas de fin de noche](https://community.toasttab.com/t5/back-office-team/server-bartender-tip-logs-and-end-of-night-deposits/m-p/3863)).
- **En España se deja poco**: el 63 % de quien deja propina deja menos del 5 % de la cuenta, el 35 % entre el 5 y
  el 10 % y solo el 2 % más (TheFork Lab, en
  [Finantres](https://finantresnoticias.com/negocios-y-autonomos/propina-se-enfria-en-restaurantes-dato-deben-mirar-pequenos-negocios/)).
  De ahí las sugerencias de fábrica: 3 %, 5 % y 10 %.
- **La propina voluntaria no lleva IVA** (ver «Por qué la propina no entra en el tique» en «Para quien lo
  mantiene»): [Garrigues — cómo tributan las propinas](https://www.garrigues.com/es_ES/noticia/como-tributan-las-propinas)
  y el blog de Ágora ([¿debemos declarar las propinas?](https://www.agorapos.com/blog/debemos-declarar-las-propinas/)).

## Antes de empezar

- **Ventas**, **Caja** y **Personal** se encienden con Propinas: la propina va con su venta, la de efectivo entra
  en la caja y es de una persona del equipo.
- **Control horario**: declarar las propinas del turno y repartirlas salen de las jornadas fichadas (TIP-F07 a TIP-F10);
  enciéndelo si el negocio reparte.
- **Ajustes**: de fábrica, las propinas están **apagadas** (como en Square, SumUp, Revo u Odoo). Se encienden en
  **Propinas → Ajustes** (TIP-F01).
- **Quien atiende**: la propina es de la persona del chip «Atiende» de la cuenta (SALE-F16); con «Yo», de quien
  cobra. Para que cuente para alguien, esa persona tiene que tener ficha en Personal.
- **Moneda**: la del negocio, con sus decimales; un porcentaje se redondea a la unidad más pequeña de la moneda
  (el céntimo en euros, el yen entero en Japón), la mitad hacia arriba.

Configuración inicial, paso a paso:

1. Como administrador, abre **Propinas → Ajustes**, enciende «Pedir propina al cobrar» y revisa las
   sugerencias de cada forma de pago (TIP-F01).
2. Si el negocio reparte las propinas, define el reparto en **Propinas → Reparto** (TIP-F08, TIP-F09) y mira su
   vista previa (TIP-F10). Sin reparto, cada propina es de quien atendió.
3. Haz un cobro de prueba con propina con tarjeta y otro en efectivo, y comprueba en **Caja** las líneas de
   propina (CASH_REGISTER-F18) y en **Propinas** que llevan el nombre de quien atendió.

## Pantallas

Propinas se abre desde el menú **Propinas**. Quien gestiona tiene **Propinas**, **Reparto**, **Informe**, **Ajustes**
y también **Mis propinas**; quien no puede gestionar ve solo **Mis propinas**.

### Propinas
La lista de las propinas anotadas, de la más reciente a la más antigua, con su venta, a quién van, la forma de pago, el
importe y su estado. Elige el periodo, busca por venta o persona, filtra y ordena por fecha, persona, importe o
estado. Con **+** anotas la que no se puso al cobrar o la del bote sin tique; en cada fila la ajustas o la anulas, con su motivo, mientras no haya entrado en un reparto aprobado.

#### Detalle
Título «Propinas», periodo («Hoy», «7 días», «30 días»), tabla (Fecha, Venta, Para, Forma de pago, Importe,
Estado) con el buscador «Buscar venta o persona…», filtros (persona, forma de pago, estado), 50 por página; en el
teléfono se ven la fecha y el importe, y lo demás sale al abrir la fila. **+** «Anotar propina» y, por fila, «Ajustar» y «Anular» (solo en una propina
activa que no haya entrado en un reparto aprobado, TIP-F11). Vacía: «Todavía no hay propinas.»; cargando: «Cargando propinas…». El periodo va en la dirección,
como la búsqueda y los filtros: al recargar, volver atrás o abrir el enlace sigue el mismo.

### Reparto
Aquí se decide cómo se reparten las propinas cuando no son solo de quien atendió. En «Reglas» creas el bote, con los
puestos que entran y sus puntos, y los repartos a otro puesto, como un porcentaje de las ventas del camarero para cocina.
En «Vista previa» eliges un día y ves lo que aporta, recibe y se queda cada persona; cuando cuadra, lo apruebas para
fijarlo, y si hay que corregir algo, lo reabres.

#### Detalle
Arriba, «Reglas» y «Vista previa». La elegida y el día de la vista previa van en la dirección: al recargar, volver atrás
o abrir el enlace siguen igual.

- **Reglas** (TIP-F08, TIP-F09): una fila por regla con su nombre, cómo se reparte («Por horas
  fichadas» o «A partes iguales»), los puestos del bote con sus puntos («Camarero 1 · Cocina 0,5») y los repartos a otro
  puesto («Camarero → Cocina: 2 % de las ventas»). **+** «Nueva regla» y, por regla, «Editar» y «Borrar» (pregunta antes).
  La ventana de la regla lleva «Nombre», «Cómo se reparte», «Puestos del bote» (cada uno con su puesto y sus puntos, y
  «Añadir puesto») y «Repartos a otro puesto» (el puesto que da, el que recibe, el % y si es de sus ventas sin IVA o de sus
  propinas, y «Añadir reparto a otro puesto»); lo que el servidor rechaza sale dentro de la ventana, junto a su campo. Sin
  reglas: «Sin reparto: cada propina es de quien atendió.»; cargando: «Cargando las reglas…».
- **Vista previa** (TIP-F10): el día (de fábrica, hoy); arriba, las cifras del día, «Propinas», «Declarado» y «Sin
  asignar»; debajo, una línea por persona con su puesto, sus horas fichadas, sus propinas, lo declarado, lo que aporta, lo
  que recibe y lo que le queda (en el teléfono, la persona, sus propinas y lo que le queda; lo demás, al abrir la
  fila). Sin reglas, encima, «Sin reparto: cada propina es de quien
  atendió.». Un día sin propinas no es un error: sale «Ese día no tiene propinas.» como estado vacío (la consulta lo
  contesta con el código `tip.day_without_tips`); cargando: «Cargando la vista previa…».
  Encima de la tabla, el estado del día (TIP-F11). Sin aprobar, «Sin aprobar: lo de cada persona aún cambia con las
  propinas y las reglas.» con «Aprobar», que pregunta antes. Aprobado, la tabla y las cifras son lo fijado al aprobar, no la
  vista previa, y la franja dice «Aprobado el <fecha y hora> por <quién>.» con «Reabrir». No se ofrece lo que el servidor
  rechazaría: con alguna jornada del día sin cerrar o por revisar, en lugar de «Aprobar» sale «Hay jornadas de ese día sin
  cerrar o por revisar: corrígelas en Control horario antes de aprobar.»; en un día con propinas ya pagadas (sin aprobar,
  hasta el último pago hecho sin reglas; aprobado, con un pago a alguien de ese día después de aprobarlo), «Ese día ya
  tiene propinas pagadas.», sin «Aprobar» ni «Reabrir». Sin reglas, sin propinas o con Control horario apagado no hay
  estado del día: lo dicen los avisos de arriba. Lo que el servidor rechace al pulsar sale en la misma franja.

### Informe
Las propinas de un periodo, por persona o por turno fichado, con lo cobrado con tarjeta, en efectivo y de otras formas.
En «Por pagar» ves lo que se le debe a cada persona y se lo pagas con «Pagar», en efectivo de la caja o por otra vía.
«Exportar» baja en CSV lo que se ve.

#### Detalle
El periodo («Hoy», «7 días», «30 días») y la vista, «Por persona», «Por turno» o «Por pagar» (TIP-F13), que van en la
dirección: al recargar, volver atrás o abrir el enlace siguen igual. Arriba, las
cifras del periodo: «Total», «Con tarjeta», «En efectivo» y «Otras formas», con cuántas propinas son. Debajo, una línea
por persona (o por jornada fichada) con «Propinas», «Con tarjeta», «En efectivo», «Otras formas» y «Total» (en el
teléfono, la persona, sus propinas y el total; lo demás, al abrir la fila), y «Exportar», que baja en CSV lo que se ve. «Por pagar» no va por periodo: arriba, «Pendiente de pagar», lo
que se debe al equipo a día de hoy, y debajo una línea por persona con «Pagado» y «Pendiente» y, si le queda algo por
pagar, «Pagar» (TIP-F12). Vacío: «No hay propinas en este periodo.» (en «Por pagar», «No hay propinas por pagar.»);
cargando: «Cargando el informe…».

### Mis propinas
Tus propinas de hoy y de la semana, con tarjeta, en efectivo y de otras formas, y lo que el negocio ya te ha pagado y
lo que aún te debe. Con **+** anotas la propina de una venta que no se puso al cobrar, y con «Declarar propinas del
turno», las que te dieron en mano en efectivo durante el turno.

#### Detalle
Las propias, de hoy y de la semana (TIP-F14): para cada una, «Total», «Con tarjeta», «En efectivo» y «Otras formas».
Debajo, «Pagos»: «Pagado» y «Pendiente», lo que el negocio ya le pagó y lo que aún le debe (TIP-F12). En la barra,
**+** «Anotar propina», solo de una venta (TIP-F03, TIP-F04), y «Declarar propinas del turno», con su icono y su texto
(TIP-F07); en el teléfono van en el «⋮» de la barra, cada una como una fila con su icono y su nombre. Vacía: «Todavía no
tienes propinas esta semana.».

### Ajustes
Aquí decides si la hoja Cobro pide propina y qué propone. Cada forma de pago que ofrece el TPV lleva tres sugerencias,
y cada una es un porcentaje del total de la cuenta antes de descuentos o un importe fijo; de fábrica, 3 %, 5 % y 10 %.
Eliges también cuál sale marcada al abrir el cobro y si se puede teclear otra cantidad.

#### Detalle
«Pedir propina al cobrar», y por cada forma de pago que ofrece el TPV sus tres sugerencias (cada una en «%» o en
importe), cuál sale marcada, «Permitir otra cantidad» y «Guardar».

#### El paso «Propina» en el Cobro de Ventas
Lo que pinta con estos ajustes la hoja **Cobro** de Ventas (SALE-F39), solo con las propinas encendidas: la fila
«Propina» con las tres sugerencias de la forma de pago elegida («3 %», «5 %», «10 %», cada una con su importe debajo),
«Otra cantidad» y «Sin propina»; la marcada de fábrica es «Sin propina». Debajo, «Para <nombre>»: quien atiende la
cuenta, a quien va la propina, o «Sin asignar» si no tiene ficha en Personal. En efectivo, el botón «Quédese el cambio»,
que se puede pulsar cuando lo entregado pasa del total. Con una propina puesta, bajo el importe grande sale
«+ <propina> de propina». Al repartir el cobro, la fila es la del cobro que se está tomando, y cada cobro tomado dice la
suya.

## Estados de cada pantalla

| Estado | Qué ve la persona |
|---|---|
| Cargando | «Cargando…» (o el texto de su pantalla) mientras llega el primer resultado. |
| Vacío | El texto de su pantalla, con **+** si puede anotar. |
| Error | El aviso con «Reintentar»; un rechazo de una acción sale dentro de su ventana, junto a su campo. |
| Reconectando | Lo pintado se queda; una franja avisa «Reconectando…» hasta que vuelve la conexión. |
| App inactiva | «Esta app no está disponible en este negocio» (BASE-F26); la hoja **Cobro** no pinta el paso. |
| Sin permiso | No aparece lo que no puede hacer; si llega por otra puerta, «No tienes permiso». |

## Flujos

| ID | Flujo | Vertical | Estado |
|---|---|---|---|
| TIP-F01 | Configurar las propinas | común | hecho |
| TIP-F02 | Proponer la propina al cobrar | común | hecho |
| TIP-F03 | Anotar una propina con tarjeta | común | hecho |
| TIP-F04 | Anotar una propina en efectivo | común | hecho |
| TIP-F05 | Echar al bote una propina sin tique | restaurante | hecho |
| TIP-F06 | Ajustar o anular una propina | común | hecho |
| TIP-F07 | Declarar las propinas en efectivo del turno | restaurante | hecho |
| TIP-F08 | Definir el reparto | restaurante | hecho |
| TIP-F09 | Repartir a otro puesto (tip-out) | restaurante | hecho |
| TIP-F10 | Ver la vista previa del reparto | restaurante | hecho |
| TIP-F11 | Aprobar el reparto de un día | restaurante | hecho |
| TIP-F12 | Pagar las propinas | común | hecho |
| TIP-F13 | Ver el informe por persona y por turno | común | hecho |
| TIP-F14 | Ver mis propinas | común | hecho |

### TIP-F01 Configurar las propinas
Estado: hecho
Vertical: común
Actor: propietario, administrador, asistente
Pantalla: Ajustes
Pasos:
1. Abre **Propinas → Ajustes** y enciende «Pedir propina al cobrar».
2. En cada forma de pago que ofrece el TPV (Efectivo, Tarjeta, Bizum…) revisa sus tres sugerencias: cada una es un
   porcentaje del total de la cuenta antes de descuentos («5 %») o un importe («2,00 €»). De fábrica, 3 %, 5 % y 10 %
   en todas.
3. Elige cuál sale marcada al abrir el cobro (de fábrica, «Sin propina») y si se permite «Otra cantidad».
4. Pulsa «Guardar». Sale «Ajustes guardados.».
5. Pedido al asistente, su tarjeta dice la que sale marcada como esta pantalla («Sugerencia marcada: Sugerencia 1»,
   «Sin propina»), nunca su posición, y cada forma de pago que cambia por su nombre y sus tres sugerencias, bajo el
   nombre que les da esta pantalla («Sugerencias por forma de pago: Tarjeta: 5 %, 10 %, 2,00 €»), nunca cuántas
   formas de pago cambian.
Entra: las formas de pago de Ventas.
Sale: los ajustes; el siguiente cobro ya los usa. El porcentaje se calcula sobre el total de la cuenta antes de
descuentos, como en Toast, y se redondea a la unidad de la moneda.
Si falla: una sugerencia vacía, cero, negativa o de más del 100 % se dice debajo de su campo y no se guarda; dos
sugerencias iguales en la misma forma de pago, «Esa sugerencia ya está.». Sin permiso, la pantalla se ve
bloqueada con «No tienes permiso para cambiar estos ajustes.».
Implicados: SALE-F37

### TIP-F02 Proponer la propina al cobrar
Estado: hecho
Vertical: común
Actor: empleado, responsable
Pantalla: Cobro
Pasos:
1. Con las propinas encendidas, pulsa «Cobrar · <total>»: la hoja **Cobro** enseña la fila «Propina» con las
   sugerencias de la forma de pago elegida y su importe debajo. La fila llega con la hoja: los medios de pago y el
   teclado esperan a las sugerencias y no se mueven cuando llegan. En un móvil y en una tableta en vertical, las
   sugerencias van en una sola línea que se desliza de lado, para que en un móvil bajo el teclado del efectivo quepa
   entero encima de «Cobrar». Sin «Pedir propina al cobrar», la hoja no la enseña en ningún momento.
2. Debajo de las sugerencias, «Para <nombre>» dice a quién va la propina: quien atiende la cuenta (SALE-F16) o, con
   «Atiende yo», quien tiene la sesión. Si esa persona no tiene ficha en Personal, dice «Sin asignar». Para dársela a
   otra persona, se cambia quién atiende antes de cobrar.
3. Toca la que dice el cliente, o «Otra cantidad» y teclea el importe, o «Sin propina». Cambiar de forma de pago
   cambia las sugerencias y conserva la elegida si es un importe.
4. El importe grande pasa a «<total> + <propina> de propina» y el botón a «Cobrar <total + propina>».
5. Cobra como siempre (SALE-F01, F02): con tarjeta, TIP-F03; en efectivo, TIP-F04.
6. Con «Repartir el cobro» (SALE-F03), la fila es la del cobro que se está tomando: sus sugerencias salen sobre el
   importe de ese cobro y su forma de pago. «Añadir este cobro» se lleva la propina elegida y la fila vuelve a abrir
   como al principio para el siguiente. Cada cobro tomado dice la suya («+ 0,75 € de propina») y «Restante» cuenta
   solo la venta.
Entra: el total de la cuenta, la forma de pago y quien atiende (SALE-F16).
Sale: la venta, igual que sin propina, y la propina guardada con su venta, su forma de pago, su importe y la
persona a quien pertenece (avisa: `tip.tip.added`); al repartir, una propina por cada cobro que la lleva, con la
forma de pago de ese cobro.
Si falla: una cantidad negativa o ilegible se dice debajo de su campo y no cobra. Si la venta se cobra y la
propina no se guarda (se corta la red), la hoja dice «La venta está cobrada, pero la propina no se ha
guardado.» con «Reintentar» y «Cerrar», y detrás la cuenta ya está vacía, como en cualquier cobro; el
reintento no la duplica, y también se puede anotar después (TIP-F03, TIP-F04).
Si tras una actualización de ERPlora la fila no llega a la hoja, la página se vuelve a cargar sola con la misma cuenta,
o la hoja dice que no se ha podido cargar con «Reintentar» (SALE-F39); nunca falta la fila sin decirlo.
Con quien atiende sin ficha en Personal, la propina se guarda «Sin asignar» y entra en el reparto o se asigna
al ajustarla (TIP-F06). Con el reparto del día ya aprobado, la propina se guarda igual, aparte de lo fijado (TIP-F11).
Implicados: SALE-F39, SALE-F16, CASH_REGISTER-F18

### TIP-F03 Anotar una propina con tarjeta
Estado: hecho
Vertical: común
Actor: empleado, responsable, asistente
Pantalla: Cobro, Propinas, Mis propinas
Pasos:
1. En el cobro con tarjeta, con la propina elegida, la hoja dice cuánto cobrar en el datáfono, el total más la
   propina, y pide confirmarlo: el datáfono cobra la cuenta y la propina juntas.
2. Si el cliente la añade en el datáfono después (o se olvidó en el cobro), en **Propinas** (el empleado, en
   **Mis propinas**) pulsa **+** «Anotar propina», elige la venta por su número, «Tarjeta» y el importe que el
   datáfono cobró de más, y «Guardar».
Entra: la venta y lo que el datáfono cobró de más (ERPlora no habla con el datáfono).
Sale: la propina con tarjeta. En la caja abierta sale como «Propinas con tarjeta», sin tocar el efectivo esperado
(CASH_REGISTER-F18).
Si falla: anotarla sobre una venta anulada o devuelta entera, «Esa venta está anulada: no admite propina.»; un importe
que no se puede leer o que no pasa de cero se dice debajo de su campo y se quita en cuanto se corrige.
Si en la ventana «Anotar propina» la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar
si la propina se anotó. Si vuelves a guardar no se duplicará.»; al volver a pulsar «Guardar», si ya se había anotado, se
queda esa y no entra otra en la caja. Si antes se cambia algo y ya se había anotado, no se anota nada más: «Esta propina
ya se anotó, tal como estaba antes de tus últimos cambios. Si vuelves a guardar se anotará otra.».
Implicados: CASH_REGISTER-F18

### TIP-F04 Anotar una propina en efectivo
Estado: hecho
Vertical: común
Actor: empleado, responsable, asistente
Pantalla: Cobro, Propinas, Mis propinas
Pasos:
1. En el cobro en efectivo con propina, lo entregado tiene que cubrir el total más la propina; el cambio es lo
   entregado menos los dos. Al repartir el cobro, si lo entregado no llega a lo que falta, la propina sale de lo
   entregado y el resto paga la cuenta.
2. O marca lo entregado: en efectivo, la fila «Propina» lleva «Quédese el cambio» desde que se abre (así el teclado no
   se mueve), y se puede pulsar en cuanto lo entregado deja cambio. Púlsalo si el cliente deja el cambio: la propina
   es todo lo que sobra sobre el total y el cambio queda en 0. Al repartir el cobro, vale para el cobro en efectivo que
   se está tomando.
3. Después del cobro, en **Propinas** (el empleado, en **Mis propinas**), **+** «Anotar propina», la venta,
   «Efectivo» y el importe.
Entra: la venta, lo entregado y la propina.
Sale: la propina en efectivo, que entra en el cajón: en la caja abierta sale como «Propinas en efectivo» y sube
el esperado (CASH_REGISTER-F18).
Si falla: con «Activar caja» encendido y la caja cerrada, «La caja está cerrada: abre una sesión de caja para
anotar una propina en efectivo.»; lo entregado que no cubre el total más la propina no cobra, y encima del teclado
dice «Lo entregado no cubre el total + 0,50 € de propina».
Si la respuesta del servidor no llega en la ventana «Anotar propina», la ventana lo dice, y volver a pulsar «Guardar» no
la anota dos veces.
Implicados: SALE-F01, SALE-F39, CASH_REGISTER-F18

### TIP-F05 Echar al bote una propina sin tique
Estado: hecho
Vertical: restaurante
Actor: responsable
Pantalla: Propinas
Pasos:
1. Al final del servicio, cuenta el bote de la barra y, en **Propinas**, pulsa **+** «Anotar propina» y elige
   «Al bote, sin tique». Solo se le ofrece a quien gestiona las propinas.
2. Escribe el importe y pulsa «Guardar».
Entra: el importe en efectivo.
Sale: una propina sin venta ni persona, del turno abierto, que entra en el cajón (CASH_REGISTER-F18) y se reparte
con las reglas del día (TIP-F08); sin reglas, queda «Sin asignar» hasta que se asigna (TIP-F06).
Si falla: con «Activar caja» encendido y la caja cerrada, «La caja está cerrada: abre una sesión de caja para anotar una
propina en efectivo.»; un empleado que lo pide por el asistente o la API, «Solo quien gestiona las propinas anota una al
bote.».
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si la propina se anotó. Si
vuelves a guardar no se duplicará.»; al volver a pulsar «Guardar», el efectivo no entra dos veces en la caja ni en el
reparto.
Implicados: TIP-F08, CASH_REGISTER-F18

### TIP-F06 Ajustar o anular una propina
Estado: hecho
Vertical: común
Actor: responsable, asistente
Pantalla: Propinas
Pasos:
1. En la fila de la propina, pulsa «Ajustar»: cambia el importe o la persona y escribe el «Motivo». Una propina que ya
   entró en el reparto aprobado de su día no ofrece «Ajustar» ni «Anular» hasta que el día se reabre.
2. O pulsa «Anular», escribe el «Motivo» y confirma.
3. Anular o devolver entera una venta anula su propina sola: el cliente recupera lo que pagó, propina incluida.
   La ventana de la devolución de **Ventas** lo dice antes de confirmar y lo suma a lo que se devuelve: «1,50 € de
   la venta + 0,50 € de propina» y «Devolver 2,00 €». Una devolución de solo unas líneas no la toca.
Entra: la propina, el importe o la persona nuevos y el motivo; las anulaciones y devoluciones de Ventas.
Sale: la propina ajustada o anulada, con quién, cuándo y por qué (avisa: `tip.tip.adjusted`, `tip.tip.voided`).
En la caja abierta, la diferencia entra o sale en su forma de pago (CASH_REGISTER-F18): nunca se toca la sesión
ya cerrada.
Si falla: sin motivo, «Escribe el motivo.»; un importe que no se puede leer o que no pasa de cero se dice debajo de su
campo y se quita en cuanto se corrige; una propina ya anulada no cambia: «Esa propina está anulada: ya no cambia.».
Implicados: SALE-F30, SALE-F31, CASH_REGISTER-F18

### TIP-F07 Declarar las propinas en efectivo del turno
Estado: hecho
Vertical: restaurante
Actor: empleado, asistente
Pantalla: Mis propinas
Pasos:
1. Antes de fichar la salida, en **Propinas → Mis propinas** pulsa «Declarar propinas del turno».
2. Escribe las propinas en efectivo que recibiste en mano (las que no pasaron por el TPV) y pulsa «Declarar»: sale
   «Propinas del turno declaradas.».
3. Si te equivocas, vuelve a declarar en la misma jornada: cuenta lo último que declaraste.
Entra: tu jornada de hoy en Control horario (ATTENDANCE-F01).
Sale: lo declarado en esa jornada (avisa: `tip.declaration.added`); entra en el reparto del día (TIP-F10), pero no en la
caja: ese dinero no pasó por el cajón.
Si falla: sin una jornada fichada hoy, «No tienes una jornada fichada hoy.»; con Control horario apagado, «Control horario
no está activo: el reparto sale de las jornadas fichadas.»; con el día de la jornada ya repartido, «Ese día ya está
repartido: reábrelo para añadir propinas.»; sin ficha de Personal vinculada, «Tu usuario no está vinculado a ninguna
ficha de Personal: pide a un responsable que la vincule en Personal.», y «Mis propinas» no ofrece declarar; un importe
negativo o que no se puede leer se dice debajo de su campo y se quita en cuanto se corrige. Cada aviso sale dentro de la
ventana, que se queda abierta.
Implicados: ATTENDANCE-F01, TIP-F10, TIP-F14

### TIP-F08 Definir el reparto
Estado: hecho
Vertical: restaurante
Actor: responsable, administrador, asistente
Pantalla: Reparto
Pasos:
1. En **Propinas → Reparto**, en «Reglas», pulsa **+** «Nueva regla» y ponle nombre («Bote de sala»).
2. Elige los puestos del bote (los roles de Personal) y los puntos de cada uno: camarero 1, barra 1, cocina 0,5. Van al
   bote todas las propinas del día de las personas de esos puestos, lo que declararon en efectivo y las propinas del
   bote sin tique y sin asignar.
3. Elige cómo se reparte entre las personas que ficharon ese día: «Por horas fichadas» (sus puntos por sus horas) o «A
   partes iguales» (sus puntos).
4. Pulsa «Guardar».
5. Para cambiar una regla, pulsa «Editar» en su tarjeta; para quitarla, «Borrar» y confirma: deja de contar en la vista
   previa.
Entra: los roles de Personal (STAFF-F04).
Sale: la regla (avisa: `tip.rule.created`, `tip.rule.updated`, `tip.rule.deleted`), que cuenta en la vista previa
(TIP-F10). Un puesto con 0 puntos pone sus propinas en el bote y no recibe. Con varias reglas con bote, las propinas del
bote sin tique y las sin asignar se reparten a partes iguales entre ellas.
Si falla: un puesto que ya está en un bote (de otra regla o dos veces en esta), «Ese puesto ya está en un bote.» bajo
ese puesto, que se quita en cuanto se elige otro; un bote sin ningún puesto con puntos, «Algún puesto del bote tiene
que tener puntos.»; una regla sin puestos ni reparto a otro puesto, «Elige los puestos del bote o añade un reparto a
otro puesto.»; un nombre que ya tiene otra regla, «Ya hay una regla con ese nombre.»; un rol retirado o que no existe,
el aviso de Personal.
Implicados: STAFF-F04, TIP-F05, TIP-F10

### TIP-F09 Repartir a otro puesto (tip-out)
Estado: hecho
Vertical: restaurante
Actor: responsable, administrador, asistente
Pantalla: Reparto
Pasos:
1. En la ventana de una regla (nueva o «Editar»), pulsa «Añadir reparto a otro puesto».
2. Elige el puesto que da (camarero), el que recibe (cocina o barra) y qué da: un % de sus ventas del día, sin IVA, o
   de sus propinas del día. Pulsa «Guardar».
Entra: las ventas cobradas y las propinas del día de cada persona del puesto que da. Como sus propinas (TIP-F11), una
venta cobrada durante una jornada que pasa de medianoche cuenta en el día en que empezó esa jornada: la de su persona o,
si su persona no estaba fichada al cobrarla, la del equipo empezada el día anterior que seguía en curso (una olvidada,
por revisar, no cuenta hasta que se corrige en Control horario). La venta conserva su propio día, el de su numeración y
su registro fiscal: solo el reparto la cuenta así.
Sale: la regla con su reparto a otro puesto. Cada persona del puesto que da entrega su parte antes del bote, nunca más de
las propinas que tiene ese día, y su parte se reparte entre las personas del puesto que recibe que ficharon ese día, como
dice la regla (por horas o a partes iguales). Sin nadie de ese puesto fichado ese día, no da nada.
Si falla: un % de más de 100, cero o negativo se dice debajo de su campo; el mismo puesto que da y recibe, «Un puesto no
puede dar y recibir en el mismo reparto.».
Implicados: TIP-F08

### TIP-F10 Ver la vista previa del reparto
Estado: hecho
Vertical: restaurante
Actor: responsable, administrador, asistente
Pantalla: Reparto
Pasos:
1. En **Reparto**, pulsa «Vista previa» y elige un día (de fábrica, hoy).
2. Sale, por persona, sus propinas y lo que declaró ese día, lo que aporta, lo que recibe y lo que le queda con las
   reglas de ahora, sin guardar nada; y lo que queda sin asignar.
Entra: las reglas, y las propinas, lo declarado, las ventas y las jornadas fichadas del día.
Sale: nada; enseña. Sin reglas, cada propina es de quien atendió y las del bote sin tique quedan sin asignar.
Si falla: un día sin propinas ni nada declarado, «Ese día no tiene propinas.»; con reglas y Control horario apagado,
«Control horario no está activo: el reparto sale de las jornadas fichadas.».
Implicados: TIP-F08, TIP-F09, ATTENDANCE-F01

### TIP-F11 Aprobar el reparto de un día
Estado: hecho
Vertical: restaurante
Actor: responsable, administrador, asistente
Pantalla: Reparto
Pasos:
1. En **Propinas → Reparto**, pulsa «Vista previa», elige el día y revisa lo de cada persona.
2. Pulsa «Aprobar» y confirma: sale «Reparto aprobado.», la tabla pasa a lo fijado y la franja dice cuándo y quién lo
   aprobó («la plataforma» si no fue una persona).
3. Para corregir algo de un día aprobado, pulsa «Reabrir»: sale «Reparto reabierto.»; corrige y vuelve a aprobar.
Entra: las propinas, lo declarado, las ventas y las jornadas fichadas del día de todo el equipo, aunque quien aprueba no
pueda ver todas las ventas o jornadas, y las reglas de ahora. Una jornada que pasa de medianoche es entera del día en que
empezó, como en Control horario (ATTENDANCE-F01), y con ella las propinas que se anotan mientras dura: las de su persona
y, si la persona de la propina no tiene una jornada abierta o la propina es del bote, las que se anotan mientras sigue
abierta alguna del equipo empezada el día anterior (una olvidada, por revisar, ya no cuenta). Las demás son del día en
que se anotan, de 00:00 a 24:00 en la hora del negocio. El Informe, la lista de propinas y Mis propinas cuentan cada
propina el día en que se anota. Las ventas de un reparto a otro puesto van con la misma jornada (TIP-F09).
Sale: lo de cada persona, fijado (avisa: `tip.pool.settled`, `tip.pool.reopened`): sus propinas, lo declarado, lo que
aporta, lo que recibe y lo que le queda; cambiar después las reglas no lo toca, y entra en lo pendiente de pagar (TIP-F12).
Mientras el día está aprobado, las propinas que entraron en su reparto no se ajustan ni se anulan, no se echa nada al bote
ni se declara en sus jornadas: «Ese día ya está repartido: reábrelo para añadir propinas.» y «Ese día ya está repartido:
reábrelo para cambiar sus propinas.»; si ya no se puede reabrir, «Ese día ya tiene propinas pagadas.». La propina de una
venta sí se anota, porque el cliente ya la ha pagado: queda fuera de lo fijado, pendiente de pagar a quien atendió
(TIP-F12), y se ajusta o se anula como cualquiera; al reabrir el día, entra en su reparto. Anular o devolver entera una venta de ese día sigue anulando su propina, porque el cliente recupera lo que
pagó; lo fijado no cambia hasta que se reabre.
Si falla: sin reglas, «Sin reparto: cada propina es de quien atendió.» (no hay nada que aprobar: en el Informe se le
pagan a cada uno sus propinas); un día sin propinas, «Ese día no tiene propinas.»; un día ya aprobado, «Ese día ya está
repartido.»; con una jornada de ese día abierta o por revisar, «Hay jornadas de ese día sin cerrar o por revisar:
corrígelas en Control horario antes de aprobar.»; con Control horario apagado, «Control horario no está activo: el
reparto sale de las jornadas fichadas.»; aprobar un día hasta el que ya se pagaron propinas sin reglas de reparto (eran
de quien atendió), «Ese día ya tiene propinas pagadas.»; reabrir un día sin aprobar, «Ese día no está repartido.»;
reabrir un día en el que ya se pagó a alguien de su reparto, o una propina anotada después de aprobarlo, «Ese día ya tiene propinas pagadas.».
Implicados: TIP-F10, TIP-F12, ATTENDANCE-F01, ATTENDANCE-F05, ATTENDANCE-F08

### TIP-F12 Pagar las propinas
Estado: hecho
Vertical: común
Actor: responsable, administrador, asistente
Pantalla: Informe
Pasos:
1. En **Propinas → Informe**, elige «Por pagar» y, en la línea de la persona, pulsa «Pagar».
2. En la ventana para pagarle, con su nombre en el título, elige «En efectivo, de la caja» o «Por otra vía» (transferencia, nómina) y el importe
   (de fábrica, todo lo pendiente), y pulsa «Pagar»: sale «Propinas pagadas.» y la línea baja sola.
Entra: lo pendiente de esa persona: lo que le queda de cada día aprobado menos lo que declaró ese día (ese efectivo ya lo
tiene en mano), sus propinas anotadas con el día ya aprobado (TIP-F11) y las de los días sin aprobar en los que eran suyas
(sin reglas de reparto, o hasta el último pago hecho sin reglas); menos lo ya pagado.
Sale: el pago (avisa: `tip.payout.paid`). En efectivo, sale del cajón como «Pago de Propinas» y baja el esperado
(CASH_REGISTER-F18), para que la caja no salga descuadrada. Lo pagado y lo pendiente de cada persona salen en el
Informe (TIP-F13) y en Mis propinas (TIP-F14).
Si falla: en efectivo con la caja cerrada, «La caja está cerrada: abre una sesión de caja para pagar en
efectivo.», que se quita en cuanto se elige «Por otra vía»; un pago que dejaría la caja en negativo sin permitirlo, el aviso de Caja; pagar
más de lo pendiente, o sin nada pendiente, «No se puede pagar más de lo pendiente.»; eso, un importe que no se puede
leer o que no pasa de cero se dicen debajo del importe y se quitan en cuanto se corrige. Cada aviso sale dentro de la ventana, que
se queda abierta. Sin nada
pendiente, la línea no ofrece «Pagar».
Si la respuesta del servidor no llega (la conexión se corta): «No hemos podido confirmar si las propinas se pagaron. Si
vuelves a pagar no se pagarán dos veces.»; al volver a pulsar «Pagar», si ya se habían pagado, se queda ese pago y no sale
más dinero de la caja. Si antes se cambia algo y ya se habían pagado, no se paga nada más: «Estas propinas ya se pagaron,
tal como estaban antes de tus últimos cambios. Si vuelves a pagar se hará otro pago.».
Implicados: TIP-F11, CASH_REGISTER-F05, CASH_REGISTER-F18

### TIP-F13 Ver el informe por persona y por turno
Estado: hecho
Vertical: común
Actor: responsable, administrador, asistente
Pantalla: Informe
Pasos:
1. En **Propinas → Informe**, elige el periodo («Hoy», «7 días» o «30 días») y «Por persona» o «Por turno» (la jornada
   fichada en Control horario).
2. Arriba salen las cifras del periodo: el total, con tarjeta, en efectivo y de otras formas (transferencia, Bizum…),
   con cuántas propinas son. Se cuentan las propinas activas, no las anuladas.
3. «Por persona», una línea por persona con cuántas propinas tiene y cuánto con tarjeta, en efectivo, de otras formas
   y en total; las del bote y las que no son de nadie van juntas al final, en «Sin asignar».
4. «Por turno», una línea por jornada fichada (la persona, la entrada y la salida, o «en curso») con las propinas de esa
   persona anotadas mientras duraba, también las jornadas sin propinas; las anotadas fuera de toda jornada van juntas
   al final, en «Fuera de una jornada fichada».
5. «Por pagar», lo que se debe al equipo a día de hoy, sin periodo: arriba, «Pendiente de pagar», y una línea por
   persona con lo que se le ha pagado y lo que queda por pagarle, y «Pagar» si le queda algo. Lo pendiente sale
   negativo si declaró más de lo que le tocaba, y «Pendiente de pagar» no lo resta.
6. «Exportar» baja en CSV las líneas que se ven, con los importes como números, en un fichero que se llama en el idioma
   de quien lo baja, por la vista y los días: «propinas-por-persona-2026-11-19_2026-11-25.csv», «propinas-por-turno-…»
   o «propinas-por-pagar-2026-11-25.csv» («tips-by-person-…», «tips-by-shift-…» o «tips-due-…» en inglés).
Entra: las propinas, las jornadas fichadas y lo pendiente de pagar (TIP-F12).
Sale: nada; enseña. Una propina anotada, ajustada o anulada, una jornada fichada o corregida, un día aprobado o reabierto,
una regla del reparto o un pago cambian el informe solos.
Si falla: el error de carga con «Reintentar». «Por turno» con Control horario apagado dice «Control horario no está
activo» en lugar de las líneas, con las cifras del periodo arriba. Sin permiso para gestionar las propinas, «No tienes
permiso».
Implicados: ATTENDANCE-F01, TIP-F12

### TIP-F14 Ver mis propinas
Estado: hecho
Vertical: común
Actor: empleado, asistente
Pantalla: Mis propinas
Pasos:
1. Abre **Propinas** (quien no gestiona ve directamente **Mis propinas**).
2. Ve las suyas de hoy y de la semana, desde el lunes: el total, con tarjeta, en efectivo y de otras formas, con cuántas
   propinas son. Solo las suyas y solo las activas.
3. En «Pagos», lo que el negocio ya le ha pagado de propinas y lo que aún le debe, aunque esta semana no tenga
   propinas; sin nada pagado ni pendiente, no sale.
Entra: las propinas de su ficha de Personal y lo pendiente de pagarle (TIP-F12).
Sale: nada; enseña. Una propina suya anotada, ajustada o anulada, un día aprobado o reabierto, una regla del reparto o un
pago la cambian sola.
Si falla: sin ficha de Personal vinculada, «Tu usuario no está vinculado a ninguna ficha de Personal: pide a un
responsable que la vincule en Personal.». Sin propinas esta semana, «Todavía no tienes propinas esta semana.». El
error de carga, con «Reintentar».
Implicados: STAFF-F03, TIP-F12

## Servicios: lo que entra y lo que sale

Todo se puede pedir por las pantallas, el asistente (por voz o por texto) y la API, con las mismas reglas y
permisos. Una propina se nombra por su venta («la propina de la 20261114-0007») y una persona, por su nombre.

Una regla, una venta, una forma de pago, una propina o un puesto dichos con palabras se buscan como los buscará la
acción, y la tarjeta del asistente enseña lo que encuentra: «Bote de sala» cuando se dijo «bote de sala», «Tarjeta»
cuando se dijo «card», «Camarero» cuando se dijo «camarero». Si lo dicho vale para varios o para ninguno (una venta que
no existe o está anulada, dos formas de pago del tipo dicho, una venta con dos propinas, un puesto que el negocio no
tiene o ha retirado), no sale ninguna tarjeta: el asistente oye cuáles encajan, o que no existe, y pregunta cuál. Tampoco
sale al ajustar o anular una propina que ya no cambia, porque está anulada o ya entró en un reparto aprobado: el asistente lo
dice antes del «sí». El «sí» vale solo para lo que enseñó la tarjeta: si antes de confirmar la venta recibe otra
propina, no se toca nada.

### Lo que ofrece: consultas (leen, no cambian nada)

| Qué da | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Los ajustes de propinas | ver propinas | F01, F02 | `tip.settings.get` |
| Las sugerencias para un cobro: total, forma de pago y su importe, y para quién es la propina | anotar | F02 | `tip.suggestion.get` |
| Las propinas, con búsqueda, filtros y páginas | ver propinas | F03–F06 | `tip.tip.list` |
| Una propina, por su id o por el número de su venta (la activa) | ver propinas | F06 | `tip.tip.get` |
| La venta dicha al anotar una propina: lo que lee la tarjeta del asistente para nombrarla y lo que comprueba antes de sacarla; no es herramienta del asistente ni tiene ruta en la API | anotar | F03, F04 | `tip.tip.sale` |
| La forma de pago dicha al anotar una propina, igual | anotar | F03, F04 | `tip.tip.method` |
| La propina dicha por el número de su venta al ajustarla o anularla, igual | gestionar | F06 | `tip.tip.find` |
| Un puesto dicho en una línea de una regla (del bote, o el que da o recibe en un reparto a otro puesto), igual | gestionar | F08, F09 | `tip.rule.role` |
| Todos los puestos de las líneas de una regla, que se comprueban antes de sacar la tarjeta de crearla o cambiarla; no es herramienta del asistente ni tiene ruta en la API | gestionar | F08, F09 | `tip.rule.roles` |
| Las reglas del reparto | gestionar | F08, F09 | `tip.policy.get` |
| Una regla del reparto, por su id o su nombre | gestionar | F08, F09 | `tip.rule.get` |
| La vista previa del reparto de un día | gestionar | F10 | `tip.policy.preview` |
| Un día del reparto: si está aprobado y lo fijado de cada persona | gestionar | F11 | `tip.pool.get` |
| Lo pendiente de pagar de cada persona, o de una: lo aprobado, lo pagado y lo que queda | gestionar | F12, F13 | `tip.payout.due` |
| El informe de un periodo, por persona o por turno, y aparte cuántas propinas anuladas hay en él y cuánto suman | gestionar | F13 | `tip.report.get` |
| Las propias de quien pregunta, de hoy y de la semana, y aparte cuántas suyas anuladas hay y cuánto suman, y lo que se le ha pagado y lo que se le debe | ver propinas | F14 | `tip.report.mine` |

### Lo que ofrece: acciones (cambian datos)

| Qué hace | Quién puede | Flujos | Servicio |
|---|---|---|---|
| Guarda los ajustes | ajustes | F01 | `tip.settings.update` |
| Anota una propina (de una venta o, quien gestiona, al bote) | anotar; al bote, gestionar | F02–F05 | `tip.tip.add` |
| Ajusta una propina | gestionar | F06 | `tip.tip.update` |
| Anula una propina | gestionar | F06 | `tip.tip.void` |
| Declara las propinas en efectivo del turno | anotar | F07 | `tip.declaration.add` |
| Crea, cambia o borra una regla del reparto | gestionar | F08, F09 | `tip.rule.create`, `tip.rule.update`, `tip.rule.delete` |
| Aprueba o reabre el reparto de un día | gestionar | F11 | `tip.pool.settle`, `tip.pool.reopen` |
| Paga lo pendiente de una persona | gestionar | F12 | `tip.payout.add` |

`tip.pool.settle` y `tip.payout.add` son de riesgo alto: el asistente enseña la vista previa completa antes de
confirmar.

### Lo que avisa

| Aviso | Cuándo | Qué lleva | Servicio |
|---|---|---|---|
| Ajustes guardados | Guardar los ajustes | Qué cambió | `tip.settings.updated` |
| Propina anotada | Anotarla | La venta, la persona, la forma de pago y el importe | `tip.tip.added` |
| Propina ajustada o anulada | Ajustarla o anularla | Lo de antes, lo nuevo y el motivo | `tip.tip.adjusted`, `tip.tip.voided` |
| Propinas declaradas | Declarar | La persona, la jornada, el día y el importe | `tip.declaration.added` |
| Regla creada, cambiada o borrada | Cambiar el reparto | La regla | `tip.rule.created`, `tip.rule.updated`, `tip.rule.deleted` |
| Reparto aprobado o reabierto | Aprobar o reabrir | El día, lo de cada persona y lo repartido | `tip.pool.settled`, `tip.pool.reopened` |
| Propinas pagadas | Pagar | La persona, el importe y la vía | `tip.payout.paid` |

### A qué reacciona

- `sale.sale.voided` y `sale.sale.refunded` (devolución entera): anula la propina de esa venta (F06).
- `attendance.record.clocked_in`, `attendance.record.clocked_out` y `attendance.record.corrected`: el informe por turno
  se refresca solo, y también la vista previa del reparto (TIP-F10).

### Lo que necesita de otras apps

- **Ventas** (requisito): la venta de la propina, quién atendió y sus formas de pago; la hoja **Cobro** pinta el
  paso «Propina» porque Propinas lo declara (SALE-F39), sin que Ventas sepa de propinas.
- **Caja** (requisito): apunta en la sesión abierta lo que entra y sale de propinas (`cash_register.movement.add`,
  CASH_REGISTER-F18).
- **Personal** (requisito): las personas y su rol, para saber de quién es cada propina y repartir por puesto.
- **Control horario** (no es requisito): las jornadas fichadas, para el informe por turno, la declaración del turno y el
  reparto (quién fichó ese día y sus horas). Se leen si Control horario está activo; si no, el informe por turno lo dice
  y la declaración y el reparto con reglas avisan de que no está activo.

### Quién puede qué

| Permiso | Propietario | Administrador | Responsable | Empleado | Servicio |
|---|---|---|---|---|---|
| Ver propinas (las propias el empleado) | sí | sí | sí | sí | `tip.view_tip` |
| Anotar la propina de una venta y declarar | sí | sí | sí | sí | `tip.add_tip` |
| Anotar al bote, ajustar, anular, reparto, aprobar, pagar e informe | sí | sí | sí | no | `tip.manage` |
| Ajustes | sí | sí | no | no | `tip.manage_settings` |

## Para quien lo mantiene

### Por qué la propina no entra en el tique

La propina **nunca** entra en la base imponible, ni en el IVA, ni en el total del tique o de la factura, ni en
su registro de VeriFactu. En lenguaje llano:

- **El IVA se paga sobre el precio de lo que se vende** (la «contraprestación», art. 78 de la Ley del IVA). La
  propina voluntaria no es precio: es un regalo del cliente al personal, que el negocio solo recoge y entrega.
  Por eso no es base imponible: lo dijo el Tribunal de Justicia de la UE (sentencia de 3 de marzo de 1994,
  asunto C-16/93) y la Dirección General de Tributos lo repite para la hostelería (consultas 2174-03,
  V2604-10 y V1808-22).
- **VeriFactu guarda una copia de cada factura** (su base, su IVA y su total): si la propina entrara en el
  tique, el negocio pagaría IVA por un dinero que no es suyo y el registro no cuadraría con lo que se vendió.
- Para quien la recibe es **sueldo** (rendimiento del trabajo en su IRPF): eso es de la nómina, no de esta app.
- Un **cargo de servicio obligatorio** («servicio 10 %») sí es precio y lleva IVA: no es una propina y esta app
  no lo hace.
- El tope del efectivo (1.000 € en un negocio de España, SALE-F03) mira el total de la venta, como hoy: la
  propina no es parte del precio.

Por eso la propina es una fila propia de esta app, ligada a su venta, y Ventas solo la lleva en el bloque de
pago del papel (SALE-F39), fuera del bloque fiscal.

### Decisiones de plataforma

- **Ventas no conoce a Propinas.** Propinas declara en su `LiveAppConfig` un paso `checkout` (el mismo patrón
  que `setup`, `widgets` y `bell` del Inicio) y Ventas pinta los pasos de las apps activas sin saber cuáles son
  (SALE-F39). El paso de Propinas llama él mismo a `tip.suggestion.get` y `tip.tip.add`.
- **La caja la lleva Caja.** Propinas apunta sus entradas y salidas con `cash_register.movement.add`, marcadas
  como suyas para que Caja las enseñe en su propia línea (CASH_REGISTER-F18).
- **Una propina se anota una sola vez por intento, y un pago se hace una sola vez**: al cobrar, con la clave del intento
  del cobro de Ventas (SALE-F06) y la posición de su cobro; en «Anotar propina» y en «Pagar», con la de la ventana. El
  reintento recibe lo que hizo el primero y no mueve más dinero.
- **Control horario no es requisito.** Propinas lee las jornadas por el nombre de su operación
  (`attendance.record.list`): una peluquería que no reparte no tiene que encenderlo, y la declaración y el reparto dicen
  cuándo falta. Encenderlo con Propinas lo contaría en el límite de apps del plan.
- **El reparto se calcula con todo el equipo.** La vista previa y la aprobación leen las jornadas y las ventas como la
  plataforma, no como quien pregunta, igual que las comisiones de Personal: lo que se fija es dinero y no puede depender
  de quién pulsa «Aprobar». Solo lo ve quien gestiona las propinas. El informe por turno sigue leyendo las jornadas con
  los permisos de quien pregunta.
- **Lo pendiente de pagar** de una persona es lo que le queda de cada día aprobado menos lo que declaró ese día (ese
  efectivo ya lo tiene), más las que se anotaron con su día ya aprobado, más las de los días sin aprobar en los que eran
  suyas, menos lo ya pagado. Sus propinas
  de un día sin aprobar son suyas mientras el negocio no tiene reglas de reparto, y siempre en los días hasta el último
  pago hecho sin reglas: lo pagado como propinas de quien atendió no se reparte después, así que crear la primera regla
  no deja a nadie a deber, y esos días ya no se aprueban. Sale negativo si declaró más de lo que le toca: entonces no hay
  nada que pagarle, y el total pendiente no lo resta. Reabrir un día borra lo fijado; no se reabre si a alguien de su
  reparto ya se le pagó después de aprobarlo, ni si ya se pagó una propina anotada después. Reabrir y pagar bloquean a las mismas personas, así que un pago en curso
  frena la reapertura de su día.
- **El reparto se calcula, no se guarda**, hasta que se aprueba (TIP-F11): la vista previa aplica las reglas de ahora a
  las propinas, lo declarado, las ventas y las jornadas del día. Primero cada persona da su reparto a otro puesto (nunca
  más de sus propinas del día) y después cada bote se reparte por puntos, por horas o a partes iguales. Los céntimos
  que sobran del redondeo van a quien más fracción tenía, como en el método del resto mayor: la suma cuadra siempre.

### Lo que NO hace, a propósito

- No cobra con el datáfono ni deja que el cliente elija la propina en una pantalla suya: el empleado la marca en
  el TPV (ERPlora no habla con el datáfono).
- No ajusta la autorización de la tarjeta antes del cierre del lote, no retiene la comisión de la tarjeta sobre la
  propina y no paga a una tarjeta del empleado.
- No pone propina en los pedidos en línea.
- No cobra un cargo de servicio obligatorio (es precio con IVA, ver arriba).
- No reparte por categoría de producto ni por el puesto fichado ese día: manda el rol de la ficha de Personal.
- No reparte por servicio (comida, cena) ni por tique: el reparto es del día del negocio, como el bote de toda la vida.
- No da una parte distinta de cada forma de pago al bote: van todas las propinas del puesto; quien quiera que el puesto
  se quede una parte usa un reparto a otro puesto sobre sus propinas (TIP-F09).
- No pide un mínimo a lo declarado en efectivo ni guarda lo que se dio en mano a otros puestos: el mínimo responde en
  Toast a una norma fiscal de Estados Unidos, y lo que va a otros puestos ya lo calcula el reparto.
- No imprime sugerencias de propina en la cuenta de la mesa.
- No exporta a nómina: eso es de la etapa ERP.
- No desglosa en el Informe ni en Mis propinas lo declarado, lo aportado al bote y lo recibido del reparto: lo de cada
  persona en un día está en **Reparto → Vista previa** (lo fijado, si está aprobado), y lo que se le debe, en «Por
  pagar» y en «Pagos».
- «Pagar» va solo en «Por pagar» del Informe, la lista de lo que se debe a cada uno, y no se repite en Reparto: pagar es
  de los dos negocios (una peluquería sin reparto paga ahí las propinas de cada profesional), y una sola lista de lo
  pendiente no se descuadra con otra.
