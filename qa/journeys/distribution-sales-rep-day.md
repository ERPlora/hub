---
title: Un día de un comercial de un distribuidor, de bar en bar
vertical: distribution
roles: empleado, responsable
---

Para qué: el comercial visita sus bares, apunta lo que le piden por cajas al precio de su tarifa, entrega y factura en
el momento o deja el pedido para el reparto, y al final del día se revisan los pedidos.

## Punto de partida

- Lo que deja `distribution-new-business.md`: el catálogo por cajas, la tarifa de hostelería, dos bares en ese grupo y un
  restaurante sin grupo, y VeriFactu con su certificado de pruebas.
- Una factura vencida y sin cobrar de uno de los bares (INVOICE-F03, con su vencimiento en el pasado).

## Recorrido

1. SALES_ORDER-F01 — el comercial, en la tableta: el bar con la factura vencida sale con lo que debe y su aviso.
2. SALES_ORDER-F02 — en «Catálogo», diez cajas de cerveza, cuatro de refresco y dos de lomo, que sale estimado.
3. SALES_ORDER-F04 — un 5 % de descuento en el refresco y la entrega para el lunes.
4. SALES_ORDER-F05 — guardado para el reparto: queda pendiente con el total estimado.
5. SALES_ORDER-F01, SALES_ORDER-F02 — el segundo bar, en el teléfono: seis cajas de agua y tres de tónica.
6. SALES_ORDER-F06 — entregado y facturado en el momento, en efectivo.
7. SALES_ORDER-F03 — al día siguiente, en el mismo bar: su último pedido, repetido con los precios de hoy.
8. SALES_ORDER-F06, SALES_ORDER-F07 — en el restaurante, una caja de merluza: se pesa y se factura a 30 días.
9. SALES_ORDER-F08 — el responsable, en el escritorio: los pedidos del día, filtrados por pendientes y descargados en Excel.
10. SALES_ORDER-F09 — el pedido del primer bar, con su total estimado.
11. SALES_ORDER-F10 — dos cajas más de cerveza en ese pedido antes del reparto.
12. SALES_ORDER-F06, SALES_ORDER-F07 — al repartirlo, desde su fila: se pesa el lomo y se factura a 15 días.
13. SALES_ORDER-F12 — el pedido facturado del segundo bar, repetido para la semana que viene.
14. SALES_ORDER-F11 — un pedido que el bar ya no quiere, cancelado.
15. INVENTORY-F16 — los movimientos «Venta» de cada entrega, con el número de su pedido.
