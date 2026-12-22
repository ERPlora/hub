---
title: Montar la sala y la cocina
vertical: restaurant
roles: administrador, responsable
---

Para qué: dibujar la sala con sus zonas y mesas, repartir la carta por estaciones de cocina, preparar el cajón, imprimir el QR de cada mesa, abrir los encargos para recoger con su QR, preparar los encargos a domicilio con sus zonas de reparto y dejar que las mesas paguen su cuenta con tarjeta desde su QR.

## Punto de partida

- Lo que deja `restaurant-new-business.md`: el restaurante con las zonas y las mesas de la plantilla, de la 1 a la 6 en
  «Sala» y de la T1 a la T4 en «Terraza».
- Lo que deja `restaurant-menu-setup.md`: los suplementos y el «Menú del día».
- Una segunda tableta para la cocina, ya enlazada al negocio.
- Los datos del TPV virtual de pruebas que publica Redsys: el comercio 999008881, el terminal 001 y su clave.

## Recorrido

1. TABLE-F01 — la zona «Reservado», para los grupos.
2. TABLE-F02 — seis mesas más en la terraza, de la T5 a la T10.
3. TABLE-F03 — las mesas de la terraza, colocadas en el plano.
4. TABLE-F07 — veinte mesas más para la sala, de la 7 a la 26, pedidas al asistente.
5. TABLE-F04 — la mesa 12 pasa a seis plazas, abierta desde el enlace copiado de su ventana, y se borra la 20.
6. TABLE-F05 — la mesa 7 cojea: fuera de servicio y, arreglada, de vuelta.
7. TABLE-F06 — «Terraza» pasa a llamarse «Terraza cubierta».
8. TABLE-F08 — los comensales al sentar y los avisos de tiempo.
9. KITCHEN-F01 — las estaciones «Cocina» y «Barra».
10. KITCHEN-F04 — las bebidas a «Barra» y el resto de la carta a «Cocina».
11. KITCHEN-F02 — «Barra» pasa a «Barra y cafés», en la ventana abierta desde el enlace copiado de la estación.
12. KITCHEN-F03 — se borra una estación de prueba.
13. KITCHEN-F26 — la pantalla de cocina, en la tableta de la cocina.
14. CASH_REGISTER-F02 — el cajón de la barra.
15. BASE-F18, ONLINE_ORDER-F01 — Pedidos online, que no viene en la plantilla, se activa en «Añadir apps»; después, los QR que faltan de golpe y el de la mesa 7 regenerado.
16. ONLINE_ORDER-F02, BASE-F141 — la hoja con el QR de cada mesa para recortar, impresa en A4 y sacada por la impresora de tiques, una tarjeta por mesa, y la de la mesa 7 sola; después, filtrada por «Terraza cubierta», un solo PDF con los QR de sus mesas, y otro con las mesas 1 y 2 marcadas.
17. ONLINE_ORDER-F03 — en un móvil sin sesión, el QR nuevo de la mesa 7 abre su carta y un plato; el viejo, ya no.
18. ONLINE_ORDER-F04 — desde ese móvil, unas croquetas, un entrecot con su punto y un menú del día van al pedido y se envían; el QR viejo no envía nada.
19. ONLINE_ORDER-F05, ONLINE_ORDER-F06, SALE-F19 — ese pedido de prueba pone la mesa 7 «Ocupada» en el plano al llegar, parpadea en «Elegir mesa» del TPV y sale en Pedidos sin contar en el centro de avisos; se rechaza tocando la mesa 7 en Vender y confirmando: el móvil lo enseña rechazado y la mesa 7 vuelve a quedar libre, sin cuenta.
20. ONLINE_ORDER-F07 — en los ajustes de Pedidos online, con «Pedir solo dentro del horario» encendido, a una hora en que el negocio cierra (antes de las 13:00 o entre las comidas y las cenas) el móvil de la mesa 7 enseña la carta pero dice «Ahora no se aceptan pedidos»; con «Aceptar los pedidos automáticamente» encendido, un pedido de prueba de la mesa 2 abre solo su cuenta sin camarero, y se vuelve a apagar para el servicio.
21. SALE-F18, TABLE-F20, KITCHEN-F28 — la cuenta que abrió en la mesa 2 ese pedido de prueba se elimina en Cuentas abiertas: la mesa 2 queda libre para el servicio y su ronda sale de la cocina.
22. ONLINE_ORDER-F12 — en un móvil sin sesión, la dirección para encargar dice que el negocio no acepta encargos para recoger, solo con su nombre; en los ajustes se encienden «Encargos para recoger», se copia la dirección y, en la ventana de su QR, su tarjeta sale en PDF, en A4 y por la impresora de tiques para el escaparate y su imagen se baja en PNG, y el móvil ya enseña la carta para recoger.
23. ONLINE_ORDER-F13 — en los ajustes se enciende «Encargos a domicilio» y, sin zonas, la lista avisa de que nadie puede encargar a domicilio; desde ese aviso se añade la zona «Centro» con 28001 y 28002, 15 € de mínimo y 2,50 € de envío; una zona «Norte» con 28002 se rechaza porque ese código ya está en Centro, y con 28034 y sin mínimo sale «Sin mínimo» y «Gratis»; a Centro se le añade el 28012, se elimina Norte confirmándolo y se guarda el interruptor.
24. BASE-F18, REDSYS-F01 — Redsys, que no viene en la plantilla, se activa en «Añadir apps»; en sus ajustes, los datos del TPV virtual de pruebas con el entorno Pruebas. El pago de prueba de su paso 4 es el primer pago desde la mesa de `restaurant-lunch-service.md`.
25. REDSYS-F02 — se enciende el pago de la cuenta desde la mesa; el móvil de la mesa 7, sin cuenta abierta, sigue enseñando solo la carta.
26. TABLE-F09 — la sala, lista para el servicio.
