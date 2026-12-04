---
title: Abrir y servir las comidas
vertical: restaurant
roles: responsable, empleado, propietario
---

Para qué: un servicio de mediodía normal, desde que se abre la caja hasta que las mesas pagan en efectivo, con tarjeta o a medias.

## Punto de partida

- La carta, la sala, la cocina y la impresión preparadas: `restaurant-menu-setup.md`,
  `restaurant-floor-and-kitchen-setup.md` y `printing-setup.md`.
- Una reserva confirmada para hoy a las 14:00, a nombre de Lucía, en la mesa 8 (`restaurant-reservations.md`).
- La tableta de la barra, la de la cocina, el móvil de un camarero y el de un cliente.
- Propinas pidiendo propina al cobrar, con el 5 % marcado (TIP-F01, `restaurant-new-business.md`).

## Recorrido

1. BASE-F55 — el responsable entra con su PIN en la tableta de la barra.
2. ATTENDANCE-F01 — ficha la entrada.
3. CASH_REGISTER-F04 — antes de abrir la caja, el primer café no se puede cobrar en efectivo.
4. CASH_REGISTER-F03 — fondo de 150,00 €; el café ya se cobra.
5. TABLE-F09 — la sala vacía, al abrir.
6. TABLE-F10, SALE-F19 — un grupo sin reserva: mesa 4, tres comensales.
7. TABLE-F10, SALE-F19 — dos clientes más: mesa 6, solo bebidas.
8. SALE-F11, MODIFIER-F06 — en la mesa 4, un entrecot al punto.
9. SALE-F12, COMBO-F07, SALE-F42 — dos menús del día, uno con el entrecot al punto.
10. CUSTOMER-F17 — la mesa 4 es de una clienta que ya tiene ficha.
11. SALE-F40, MODIFIER-F12 — los alérgenos de la tarta con «Extra de queso».
12. SALE-F41 — la clienta es alérgica al gluten: se marca en su plato.
13. SALE-F13 — «sin cebolla» en el segundo menú.
14. SALE-F20, KITCHEN-F18, PRINTING-F10 — la ronda de la mesa 4 sale en la pantalla de cocina y en papel.
15. KITCHEN-F16, KITCHEN-F10 — en la cocina suena y entra la comanda.
16. KITCHEN-F06, KITCHEN-F07, KITCHEN-F32 — el menú, la nota y la alergia, en la tarjeta.
17. KITCHEN-F15 — lo que queda por cocinar.
18. KITCHEN-F11 — los primeros, listos.
19. KITCHEN-F19 — el camarero lo ve desde el TPV.
20. KITCHEN-F13 — se entregan.
21. ONLINE_ORDER-F04 — en la mesa 7, aún sin cuenta, un cliente pide desde su móvil con el QR de la mesa dos cañas y unas croquetas.
22. ONLINE_ORDER-F05, ONLINE_ORDER-F06, ONLINE_ORDER-F08 — en la tableta de la barra, el aviso «1 pedido por aceptar»: el empleado lo acepta, la mesa 7 se abre con él, con «Pedido online» en la cabecera de su cuenta, y la ronda sale en cocina «En sala», y en el móvil del cliente el pedido pasa solo de pendiente a aceptado; un segundo pedido de la mesa 7 entra solo en su cuenta y sale aceptado al momento.
23. ONLINE_ORDER-F09 — en un móvil sin sesión, desde la dirección para encargar del negocio, un cliente encarga unas croquetas para recoger a las 14:30 con su nombre y su teléfono, y el encargo sale en Pedidos de la tableta de la barra «Para recoger» con la hora, y el nombre y el teléfono del cliente, pendiente; una hora que ya ha pasado no se envía.
24. ONLINE_ORDER-F10, ONLINE_ORDER-F11 — el empleado acepta ese encargo: en Cuentas abiertas sale su cuenta para llevar, titulada con el nombre del cliente y la hora («Ana García · 14:30»), con «Pedido online» y el cliente puesto, la ronda sale en cocina «Para llevar» con ese título, y en el móvil del cliente el encargo pasa solo de pendiente a aceptado; a las 14:30 se cobra al recogerlo con el cliente ya en el cobro.
25. ONLINE_ORDER-F14, ONLINE_ORDER-F15, ONLINE_ORDER-F16 — en el móvil, la dirección para encargar dice «Para recoger o a domicilio»; Ana García elige «A domicilio» con solo un café: con la Calle Mayor 3, 2.º B y el 28001 (la zona Centro), el pedido suma «Envío · 2,50 €» al total y avisa del pedido mínimo de 15 € con «Enviar pedido» esperando, y un código postal de fuera de las zonas se rechaza debajo de su campo. Con dos raciones de croquetas para las 15:00 lo envía: en su móvil sale en «Tus pedidos», pendiente, con «A domicilio · 15:00» y el total con el envío, sin su nombre ni su dirección, y espera en Pedidos «A domicilio» con el cliente, su dirección y «Envío 2,50 €»: el empleado lo acepta y en Cuentas abiertas sale su cuenta, «Ana García · 15:00», con «Pedido online», el cliente puesto y la línea «Envío» con la dirección, el código postal y el teléfono en su nota; la ronda sale en cocina «A domicilio», en el móvil el encargo pasa solo a aceptado («Ya va a cocina. Se paga al recibirlo.»), la precuenta sale para el repartidor y, de vuelta, se cobra con el cliente ya en el cobro.
26. TABLE-F28 — llega Lucía: su reserva se sienta en la mesa 8.
27. SALE-F16 — la cuenta de la mesa 8, a nombre del camarero que la atiende, también al volver a ella desde el plano.
28. TABLE-F33 — cuánto lleva cada mesa.
29. TABLE-F11 — se vuelve a la mesa 4 a por los postres.
30. TABLE-F34 — la mesa 4 pide la cuenta.
31. SALE-F21, PRINTING-F09 — la precuenta de la mesa 4.
32. COMBO-F08, COMBO-F09 — los menús y el suplemento del entrecot, en la cuenta de la mesa 4.
33. SALE-F01, PRINTING-F07, PRINTING-F13 — la mesa 4 paga en efectivo con un billete de 50 €.
34. TABLE-F18, CASH_REGISTER-F13 — la mesa 4 queda libre y el cobro, en la caja.
35. BASE-F08 — en el móvil del propietario, los paneles de Inicio se ponen al día con ese cobro.
36. SALE-F02, SALE-F39, TIP-F02 — la mesa 8 paga con tarjeta y deja el 5 % para el camarero que la atiende.
37. SALE-F03, TIP-F02 — la mesa 6 paga a medias, en efectivo y con tarjeta, cada parte con su propina.
38. SALE-F01, TIP-F04 — en la barra, un café pagado con una moneda de 2 €: el cliente deja el cambio.
39. CUSTOMER-F16, ONLINE_ORDER-F17 — otro cliente, Luis Gil, encarga a domicilio y, antes de que nadie lo acepte, pide que se borren sus datos: el propietario los borra en Clientes y, sin recargar, su encargo pasa en Pedidos a «Cliente borrado», sin dirección, con su hora, lo que pide y «Envío 2,50 €»; aceptarlo no abre nada y dice «Este encargo ya no tiene dirección de entrega: recházalo.», y se rechaza.
