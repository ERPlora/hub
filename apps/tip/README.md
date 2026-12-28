# Propinas (`tip`)

La propina que el cliente deja al pagar, con tarjeta o en efectivo, guardada aparte de la venta con **de quién es**.
La propina no es una venta: no lleva IVA, no cambia el tique y no llega a la AEAT. La de efectivo entra en el cajón y
la caja la enseña en su propia línea.

- **Estado**: parcial, en la tienda y en las plantillas de restaurante y peluquería. La hoja Cobro propone la propina y
  la anota con su venta en un cobro de una sola forma de pago; la pantalla **Propinas** anota, ajusta, anula y echa al
  bote, y **Ajustes** guarda las sugerencias; el **Informe** da las propinas por persona y por turno y cada empleado ve
  las suyas en **Mis propinas** (TIP-F01, F03, F05, F06, F13 y F14 hechos); la declaración del turno, las reglas del
  reparto, su vista previa, la aprobación del día y el pago van por la API y el asistente (TIP-F07 a F12, sin
  pantalla); faltan la propina de cada cobro al repartir, «Quédese el cambio» y las pantallas del reparto y del pago.
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien
  lo mantiene»). Lo que se cambie de la app se cambia antes allí.

## Qué hace hoy

- **El paso del cobro** (F02): la fila «Propina» de la hoja Cobro de Ventas (`frontend/components/TipStep.vue`, que
  Ventas monta por su nombre porque `apps.py` lo declara en `checkout`): «Sin propina», las tres sugerencias de la forma
  de pago con su importe (`tip.suggestion.get`, sobre el total antes de descuentos) y «Otra cantidad». Cobrada la
  venta, la anota con ella (`tip.tip.add`) con la clave del intento del cobro y la posición de su cobro.
- **Ajustes** (F01): pedir propina al cobrar (apagado de fábrica), la sugerencia marcada, «Otra cantidad» y tres
  sugerencias por forma de pago de Ventas, en porcentaje o en importe (3 %, 5 % y 10 % de fábrica).
- **Anotar** (F03 a F05): una propina sobre su venta, por su id o su número, con su forma de pago, para quien atendió
  la venta salvo que se diga otra persona del equipo; o, quien gestiona, al bote, en
  efectivo, sin venta ni persona. El empleado la anota desde «Mis propinas». La misma clave del
  intento (la del cobro o la de la ventana) la anota una sola vez.
- **La caja**: cada propina se apunta en la sesión abierta (`cash_register.movement.add` con `app="tip"`). Con
  «Activar caja» encendido y la caja cerrada, la de efectivo se rechaza; con la caja apagada se guarda solo aquí.
- **Ajustar y anular** (F06): con su motivo; la diferencia entra o sale de la sesión abierta y una cerrada no se toca.
  Anular una venta o devolverla entera anula su propina sola.
- **La lista y una propina**: las más nuevas primero, con búsqueda por venta o persona y filtros; una propina se lee
  por su id o por el número de su venta (la activa). Un empleado ve solo las suyas.
- **El informe** (F13, `tip.report.get`): las propinas activas de un periodo, con tarjeta, en efectivo y de otras
  formas, por persona (las sin asignar y las del bote, al final) o por jornada fichada en Control horario, que se lee
  por su nombre (`attendance.record.list`) si está activo; las anotadas fuera de toda jornada, en una línea aparte. Las
  anuladas del periodo van en `voided`, sin contar en ninguna línea ni en el total.
- **Mis propinas** (F14, `tip.report.mine`): las de la ficha de Personal de quien pregunta, de hoy y de la semana
  (desde el lunes), y aparte las suyas anuladas de esos días (`day_voided`, `week_voided`); sin ficha, 409
  `tip.member_not_linked`.
- **Declarar** (F07, `tip.declaration.add`): las propinas en efectivo que quien pregunta recibió en mano en su jornada
  de hoy de Control horario (o en la de ayer aún abierta); una por jornada, la última manda, y no entra en el cajón.
- **Las reglas del reparto** (F08 y F09, `tip.policy.get`, `tip.rule.{get,create,update,delete}`): el bote de cada
  regla son sus puestos de Personal con sus puntos, repartido por puntos y horas fichadas o a partes iguales; un puesto
  está en un solo bote; el reparto a otro puesto da un % de las ventas sin IVA o de las propinas de un puesto a otro.
- **La vista previa** (F10, `tip.policy.preview`): el reparto de un día con las reglas de ahora, calculado en
  `queries/split.py` sin base de datos, sin guardar nada; con reglas lee las jornadas de Control horario por su nombre
  y, si está apagado, 409 `tip.attendance_off`. Las jornadas y las ventas se leen como la plataforma, no como quien
  pregunta: el reparto es dinero y sale igual lo mire quien lo mire.
- **Aprobar y reabrir el día** (F11, `tip.pool.settle`, `tip.pool.reopen`, `tip.pool.get`): aprobar fija lo de cada
  persona (`Pool` y `PoolShare`) con ese mismo cálculo; mientras el día está aprobado no se ajustan ni anulan
  sus propinas, ni se echa al bote ni se declara en sus jornadas (409 `tip.day_settled`). La propina de una venta sí se
  anota: queda fuera de lo fijado y pendiente de pagar a quien atendió (`queries/late.py`). Reabrir borra lo fijado, salvo que a alguien de
  ese día se le haya pagado después.
- **Pagar** (F12, `tip.payout.add`, `tip.payout.due`): lo pendiente es lo fijado menos lo declarado, más las propinas anotadas con su día ya aprobado, más las propias
  propinas de los días sin aprobar en los que eran de quien atendió (sin reglas, o hasta el último pago hecho sin
  reglas, días que ya no se aprueban), menos lo pagado; en efectivo sale de la sesión abierta como «Pago de Propinas»
  (`cash_register.movement.add`). Reabrir y pagar bloquean a las mismas personas.
- **Las pantallas** (`frontend/`): **Propinas** (`pages/TipsPage.vue`: el periodo, la tabla, «Anotar
  propina», «Ajustar» y «Anular»), **Informe** (`pages/ReportPage.vue`: el periodo, por persona o por turno, las cifras
  y «Exportar» en CSV) y **Ajustes** (`pages/SettingsPage.vue`), en el menú de quien gestiona (`tip.manage`; los
  cambios de los ajustes, solo con `tip.manage_settings`), y **Mis propinas** (`pages/MyTipsPage.vue`), en el de
  quien ve propinas (`tip.view_tip`).

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:wallet-outline`, categoría `people`, gratuita (`premium = False`) |
| Verticales y tienda | `hair_salon` y `restaurant`, en la tienda |
| `requires` | `sale` (la venta y su forma de pago), `cash_register` (el cajón) y `staff` (de quién es) |
| Operaciones | 17 consultas (`queries/`) y 13 acciones (`services/`), todas con `ai=`; 22 rutas en `/api/tip/…` (sin ruta: `tip.sale.void` y `tip.sale.refund`, las reacciones a Ventas, `tip.sale.returned`, lo que vuelve con una venta devuelta entera, que lee Ventas, las dos de `queries/said.py`, `tip.tip.sale` y `tip.tip.method`, que buscan la venta y la forma de pago dichas con palabras para la tarjeta del asistente y su comprobación, `tip.tip.find`, la propina dicha por su venta al ajustarla o anularla, y `tip.rule.role` y `tip.rule.roles`, los puestos dichos en las líneas de una regla) |
| Paso del cobro | `checkout = [CheckoutStep(key="tip", component="TipStep", permission="tip.add_tip")]` |
| Eventos | 11, `tip.settings.updated`, `tip.tip.{added,adjusted,voided}`, `tip.declaration.added`, `tip.rule.{created,updated,deleted}`, `tip.pool.{settled,reopened}` y `tip.payout.paid` (`events.py`); reacciona a `sale.sale.voided` y `sale.sale.refunded` |
| Tarea programada | ninguna |
| Migraciones | `0001_initial`, `0002_preselected_choices`, `0003_split` y `0004_settle_payout` |
| Admin | Django admin de propinas y ajustes en `hubs.erplora.com` |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/tip
```
