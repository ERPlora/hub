---
title: Dar de alta un distribuidor y dejarlo listo para que sus comerciales tomen pedidos
vertical: distribution
roles: propietario
---

Para qué: el primer día de un distribuidor de bebidas y alimentación en ERPlora, desde que su dueño lo crea hasta que
tiene su catálogo por cajas, sus clientes con su tarifa y puede facturar.

## Punto de partida

- Una cuenta nueva en erplora.com que acaba de crear un distribuidor en el plan Gratis.
- Un certificado de pruebas para el entorno de pruebas de la AEAT (`verifactu-setup.md`).

## Recorrido

1. BASE-F52 — el propietario entra con la cuenta con la que creó el negocio.
2. BASE-F38 — la plantilla «Distribución»: llegan Pedidos de venta, Clientes, Inventario, Tarifas, Facturación e Impuestos, y ni TPV ni mesas ni cocina.
3. BASE-F05 — «Mis apps» tiene solo esas seis.
4. INVENTORY-F26 — el lomo, la merluza y el tomate de la plantilla se venden al peso, con su peso aproximado por caja; uno de ellos, cambiado.
5. PRICING-F06 — la tarifa de hostelería de la plantilla, para el grupo de hostelería.
6. CUSTOMER-F01, CUSTOMER-F06 — dos bares, con su NIF y su dirección, en el grupo de hostelería, y un restaurante sin grupo.
7. INVOICE-F21 — la razón social, el NIF y el domicilio del distribuidor.
8. BASE-F18, VERIFACTU-F01 — VeriFactu, desde su paso del Inicio; el resto, como en `verifactu-setup.md`.
