---
title: Dar de alta un negocio que solo factura y mandar su primera factura
vertical: invoicing
roles: propietario
---

Para qué: el primer día de una consultoría en ERPlora, desde que su dueño la crea hasta que manda un presupuesto y su factura, sin TPV ni caja.

## Punto de partida

- Una cuenta nueva en erplora.com que acaba de crear una consultoría en el plan Gratis.
- Un certificado de pruebas para el entorno de pruebas de la AEAT (`verifactu-setup.md`).
- El buzón de la cuenta del propietario, para recibir el presupuesto y la factura y reenviárselos a la empresa cliente.

## Recorrido

1. BASE-F63 — se abre la dirección del negocio antes de que acabe el alta.
2. BASE-F52 — el propietario entra con la cuenta con la que creó el negocio.
3. BASE-F01 — el negocio recién creado: nada en la lista es del TPV (ni la caja ni las mesas), y VeriFactu sale como paso obligatorio.
4. BASE-F38 — la plantilla «Facturación»: llegan Clientes, Impuestos y Facturación, y ni Ventas ni Caja.
5. BASE-F05 — «Mis apps» tiene solo esas tres.
6. CUSTOMER-F27, CUSTOMER-F28 — los grupos y las etiquetas que trajo la plantilla; uno de cada, cambiado.
7. INVOICE-F21 — la razón social, el NIF y el domicilio de la consultoría.
8. INVOICE-F14 — la numeración del año en curso.
9. BASE-F18, VERIFACTU-F01 — VeriFactu, desde su paso del Inicio; el resto, como en `verifactu-setup.md`.
10. CUSTOMER-F01, CUSTOMER-F06 — la empresa cliente, con su NIF, en el grupo de empresas y con la etiqueta de cliente nuevo.
11. INVOICE-F28, INVOICE-F36 — en su hoja, un presupuesto a esa empresa por unas horas de consultoría.
12. INVOICE-F34, INVOICE-F37 — el presupuesto, que el propietario se envía por correo a sí mismo y reenvía a la empresa.
13. INVOICE-F30 — la empresa lo acepta.
14. INVOICE-F35 — convertido en factura.
15. INVOICE-F26 — la factura, que el propietario también se envía a sí mismo y reenvía a la empresa.
16. VERIFACTU-F16 — su registro, enviado al entorno de pruebas de la AEAT.
