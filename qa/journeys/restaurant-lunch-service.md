---
title: Abrir y servir las comidas
vertical: restaurant
roles: responsable, empleado, propietario
---

Para qué: un servicio de mediodía normal, desde que se abre la caja hasta que las mesas pagan en efectivo, con tarjeta, a medias o desde su QR.

## Punto de partida

- La carta, la sala, la cocina y la impresión preparadas: `restaurant-menu-setup.md`,
  `restaurant-floor-and-kitchen-setup.md` y `printing-setup.md`.
- Dos reservas confirmadas para hoy (`restaurant-reservations.md`): la de Lucía, a las 14:30 para seis en la mesa 8, y la de
  Marcos, a las 13:30 para dos en la mesa 3.
- El responsable y el camarero, el empleado de `team-access-and-devices.md`, con su ficha de Personal vinculada a su cuenta.
- La tableta de la barra, la de la cocina, el móvil de un camarero y el de un cliente.
- Propinas pidiendo propina al cobrar, con el 5 % marcado (TIP-F01, `restaurant-new-business.md`).
- «Enviar el tique por correo» encendido en los ajustes del TPV.
- Redsys con el pago desde la mesa encendido y el TPV virtual de pruebas (`restaurant-floor-and-kitchen-setup.md`), y una
  tarjeta de prueba de Redsys. Los pasos de Redsys se recorren en `pre`, donde un pago de prueba cobra la cuenta: los
  pasos 1 a 5 de REDSYS-F05. En producción, con el entorno Pruebas, el pago sale «Pago de prueba» (su paso 6), la
  cuenta sigue abierta y se cobra en el TPV, y de los pasos de Redsys solo se recorren el 40, el 41 y el 47.

## Recorrido

1. BASE-F55 — el responsable entra con su PIN en la tableta de la barra.
2. ATTENDANCE-F01 — ficha la entrada.
3. CASH_REGISTER-F04 — antes de abrir la caja, el primer café no se puede cobrar en efectivo.
4. CASH_REGISTER-F03 — fondo de 150,00 €; el café ya se cobra.
5. TABLE-F09 — la sala vacía, al abrir.
6. TABLE-F10, SALE-F19 — un grupo sin reserva: mesa 4, tres comensales.
7. TABLE-F10, SALE-F19 — dos clientes más: mesa 6, solo bebidas.
8. RESERVATION-F11 — llega Marcos: se le sienta desde Reservas en la mesa 3.
9. SALE-F11, MODIFIER-F06 — en la mesa 4, un entrecot al punto.
10. SALE-F12, COMBO-F07, SALE-F42 — dos menús del día, uno con el entrecot al punto.
11. CUSTOMER-F17 — la mesa 4 es de una clienta que ya tiene ficha.
12. SALE-F40, MODIFIER-F12 — los alérgenos de la tarta con «Extra de queso».
13. SALE-F41 — la clienta es alérgica al gluten: se marca en su plato.
14. SALE-F13 — «sin cebolla» en el segundo menú.
15. SALE-F20, KITCHEN-F18, PRINTING-F10 — la ronda de la mesa 4 sale en la pantalla de cocina y en papel.
16. KITCHEN-F16, KITCHEN-F10 — en la cocina suena y entra la comanda.
17. KITCHEN-F06, KITCHEN-F07, KITCHEN-F32 — el menú, la nota y la alergia, en la tarjeta.
18. KITCHEN-F15 — lo que queda por cocinar.
19. KITCHEN-F11 — los primeros, listos.
20. KITCHEN-F19 — el camarero lo ve desde el TPV.
21. KITCHEN-F13 — se entregan.
22. ONLINE_ORDER-F04, ONLINE_ORDER-F19 — en la mesa 7, aún sin cuenta, un cliente pide desde su móvil con el QR de la mesa dos cañas; antes de que nadie lo acepte cae en que faltan las croquetas y cancela el pedido desde «Tus pedidos»: sale «Cancelado», las dos cañas vuelven a su pedido, abierto, y la mesa 7 deja de salir «Ocupada» en «Elegir mesa» del TPV sin recargar; añade unas croquetas y una tapa que la cocina acaba de quitar de la carta: al enviarlo, el motivo sale debajo de la línea de esa tapa, a la vista con su nombre, y la tapa desaparece de la carta; la quita, lo envía otra vez y «Pedido enviado» queda a la vista sin subir la página.
23. ONLINE_ORDER-F05, ONLINE_ORDER-F06, ONLINE_ORDER-F08, SALE-F19 — en la tableta de la barra, la mesa 7 sale «Ocupada» en «Elegir mesa» del TPV en cuanto llega el pedido, sin recargar, con la marca del QR parpadeando, el botón de mesa de la cuenta parpadea igual y el centro de avisos no lo cuenta: el empleado toca la mesa 7 sin salir de Vender, ve lo que pide, su total y cuándo llegó, y lo acepta ahí; la mesa deja de parpadear, su cuenta queda en el TPV, con «Pedido online» en la cabecera, y la ronda sale en cocina «En sala», y en el móvil del cliente el pedido pasa solo de pendiente a aceptado; un segundo pedido de la mesa 7 entra solo en su cuenta y sale aceptado al momento; el empleado añade un café a la cuenta de la mesa 7 en el TPV y, sin recargar, «Ver la cuenta» del móvil enseña la misma cuenta que el TPV, las cañas, las croquetas, el segundo pedido y el café, con el mismo total.
24. ONLINE_ORDER-F09 — en un móvil sin sesión, desde la dirección para encargar del negocio, un cliente encarga unas croquetas para recoger a las 14:30 con su nombre y su teléfono, y el encargo sale en Pedidos de la tableta de la barra «Para recoger» con la hora, y el nombre y el teléfono del cliente, pendiente; una hora que ya ha pasado no se envía.
25. ONLINE_ORDER-F10, ONLINE_ORDER-F11 — el aviso de la tableta de la barra dice «1 pedido por aceptar» y lleva a Pedidos, donde el empleado acepta ese encargo: en Cuentas abiertas sale su cuenta para llevar, titulada con el nombre del cliente y la hora («Ana García · 14:30»), con «Pedido online» y el cliente puesto, la ronda sale en cocina con ese título, y en el móvil del cliente el encargo pasa solo de pendiente a aceptado; a las 14:30 se cobra al recogerlo con el cliente ya en el cobro.
26. ONLINE_ORDER-F14, ONLINE_ORDER-F15, ONLINE_ORDER-F16 — en el móvil, la dirección para encargar dice «Para recoger o a domicilio»; Ana García elige «A domicilio» con solo un café: con la Calle Mayor 3, 2.º B y el 28001 (la zona Centro), el pedido suma «Envío · 2,50 €» al total y avisa del pedido mínimo de 15 € justo encima de «Enviar pedido», que espera, a la vista sin desplazar la hoja y con el teclado abierto, y un código postal de fuera de las zonas se rechaza debajo de su campo. Con dos raciones de croquetas para las 15:00 lo envía: en su móvil sale en «Tus pedidos», pendiente, con «A domicilio · 15:00» y el total con el envío, sin su nombre ni su dirección, y espera en Pedidos «A domicilio» con el cliente, su dirección y «Envío 2,50 €»: el empleado lo acepta y en Cuentas abiertas sale su cuenta, «Ana García · 15:00», con «Pedido online», el cliente puesto y la línea «Envío» con la dirección, el código postal y el teléfono en su nota; la ronda sale en cocina con su título, en el móvil el encargo pasa solo a aceptado («Ya va a cocina. Se paga al recibirlo.»), la precuenta sale para el repartidor y, de vuelta, se cobra con el cliente ya en el cobro.
27. TABLE-F28 — llega Lucía: su reserva se sienta en la mesa 8.
28. SALE-F16 — la cuenta de la mesa 8, a nombre del camarero que la atiende, también al volver a ella desde el plano.
29. TABLE-F33 — cuánto lleva cada mesa.
30. TABLE-F11 — se vuelve a la mesa 4 a por los postres: una tarta de queso.
31. TABLE-F34 — la mesa 4 pide la cuenta.
32. SALE-F21, PRINTING-F09 — la precuenta de la mesa 4.
33. COMBO-F08, COMBO-F09 — los menús y el suplemento del entrecot, en la cuenta de la mesa 4; con la mesa aún sentada se quita del menú una elección que ya pidió: su cuenta se sigue pudiendo cobrar con lo pedido, y la elección se vuelve a añadir después.
34. SALE-F01, PRINTING-F07, PRINTING-F13 — la mesa 4 paga en efectivo con un billete de 100 €.
35. TABLE-F18, CASH_REGISTER-F13 — la mesa 4 queda libre y el cobro, en la caja.
36. BASE-F08 — en el móvil del propietario, los paneles de Inicio se ponen al día con ese cobro.
37. SALE-F02, SALE-F39, TIP-F02, SALE-F45 — la mesa 8 paga con tarjeta y deja el 5 % para el camarero que la atiende; Lucía quiere el tique en su correo: el camarero, que es quien cobra, se lo envía a sí mismo desde la ventana del tique y se lo reenvía a ella.
38. RESERVATION-F12 — Lucía y los suyos se van: su reserva se completa.
39. SALE-F03, TIP-F02 — la mesa 6 paga a medias, en efectivo y con tarjeta, cada parte con su propina.
40. REDSYS-F03, REDSYS-F04 — el cliente de la mesa 7 paga desde su QR, con la tarjeta de prueba, la cuenta entera de la mesa, y vuelve a la página de su mesa.
41. REDSYS-F05, TABLE-F18 — la confirmación de Redsys cobra la cuenta de la mesa 7 con «Pago online» y la mesa queda libre.
42. REDSYS-F07 — el cliente de la mesa 7 pasa por caja y el empleado le da su tique.
43. REDSYS-F08 — el responsable encuentra ese pago por el número de pedido que enseña el portal de pruebas de Redsys, copia el enlace de su ventana y abre su venta.
44. REDSYS-F10 — una de las cañas de la mesa 7 estaba mal tirada: el responsable la devuelve en Ventas y su importe vuelve a la tarjeta.
45. REDSYS-F11 — el propietario guarda por error otra clave en los ajustes de Redsys y el responsable devuelve la otra caña: Redsys no la hace y queda por resolver; con la clave buena otra vez, se reintenta.
46. REDSYS-F06 — en la mesa 5, con dos cafés, mientras su cliente paga desde el QR el camarero cobra la cuenta en efectivo: el pago del móvil se devuelve entero.
47. REDSYS-F09 — Marcos, en la mesa 3, con dos menús del día, deja el pago a medias en la página del banco: el responsable no lo ve en el portal de pruebas, lo da por no pagado y la mesa 3 paga con el camarero.
48. SALE-F01, TIP-F04 — en la barra, el camarero cobra un café pagado con una moneda de 2 €: el cliente deja el cambio; es la venta del camarero que se intenta anular y se devuelve en `restaurant-refunds-and-voids.md`.
49. CUSTOMER-F16, ONLINE_ORDER-F17 — otro cliente, Luis Gil, encarga a domicilio y, antes de que nadie lo acepte, pide que se borren sus datos: el propietario los borra en Clientes y, sin recargar, su encargo pasa en Pedidos a «Cliente borrado», sin dirección, con su hora, lo que pide y «Envío 2,50 €»; aceptarlo no abre nada y dice «Este encargo ya no tiene dirección de entrega: recházalo.», y se rechaza.
