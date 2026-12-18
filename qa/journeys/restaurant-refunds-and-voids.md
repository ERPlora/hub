---
title: Anular y devolver una venta cobrada
vertical: restaurant
roles: propietario, responsable, empleado
---

Para qué: deshacer un cobro equivocado y devolver parte de una cuenta, con su reflejo en la caja, las facturas y VeriFactu.

## Punto de partida

- Ventas cobradas del día y la caja abierta, como las deja `restaurant-lunch-service.md`; entre ellas, el café de la barra
  que cobró el empleado, el camarero de ese servicio.
- VeriFactu encendido en pruebas (`verifactu-setup.md`).
- El rol propio «Camarero», que dice «No» a anular y «Con aprobación» a devolver, todavía sin nadie
  (`team-access-and-devices.md`).

## Recorrido

1. SALE-F28 — la venta de la mesa 4, en el historial.
2. SALE-F29, PRINTING-F08 — se reimprime su tique, desde su ventana abierta con el enlace que se copió de ella.
3. SALE-F30, BASE-F84 — el empleado cobra por error una ronda a la mesa equivocada y la anula, con el PIN del responsable.
4. TABLE-F19 — la mesa deja de contar ese cobro, sin reabrir su cuenta.
5. CASH_REGISTER-F14 — la caja compensa la anulación.
6. BASE-F130 — el propietario le da «Camarero» al empleado, en su ficha.
7. SALE-F30, BASE-F84 — el empleado intenta anular el café de la barra: su rol se lo niega antes de empezar y nadie tiene que poner un PIN.
8. BASE-F100 — el empleado le pide la misma anulación al asistente, que tampoco la hace ni pide un PIN.
9. SALE-F31, BASE-F84 — el empleado devuelve ese café, con el PIN del responsable.
10. SALE-F31 — a la mesa 4 no le gustó la tarta de sus postres, que pagó en efectivo: se le devuelve en efectivo.
11. CASH_REGISTER-F15 — la devolución, en la caja.
12. INVOICE-F16, INVOICE-F17 — el tique y su rectificativa, en Facturas.
13. VERIFACTU-F16 — los registros de la venta, la anulación y la devolución.
14. BASE-F85 — el propietario encuentra lo que se aprobó con el PIN del responsable y la tarta que este devolvió por su rol.
