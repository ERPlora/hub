---
title: Cerrar el día del restaurante
vertical: restaurant
roles: responsable, empleado
---

Para qué: comprobar que no queda nada abierto, cuadrar la caja con su descuadre e imprimir el cierre.

## Punto de partida

- El servicio terminado (`restaurant-lunch-service.md`), sin mesas abiertas por cobrar y la caja abierta con los
  cobros del día.
- En Personal, un camarero y un cocinero con su rol, los dos con la jornada de hoy fichada (ATTENDANCE-F01).

## Recorrido

1. TABLE-F22 — las cuentas de la sala de hoy.
2. TABLE-F23 — el administrador borra del historial una cuenta cerrada de prueba.
3. KITCHEN-F25 — el historial de cocina del día.
4. CASH_REGISTER-F08 — lo pendiente antes de cerrar.
5. TIP-F03 — la mesa 8 añadió 3,00 € de propina en el datáfono.
6. TIP-F06 — el responsable la deja en 2,50 € y anula otra apuntada por error.
7. TIP-F05 — el bote de la barra, 12,00 €.
8. CASH_REGISTER-F06 — el cajón, por billetes y monedas.
9. CASH_REGISTER-F07 — el empleado cuenta a ciegas.
10. CASH_REGISTER-F18 — las propinas del día, aparte, en la sesión y en la ventana del cierre.
11. TIP-F13 — el responsable ve las propinas del día por persona y por turno, y en «Por pagar» lo pagado y lo pendiente de cada uno, y las descarga en Excel con «Descargar» de la tabla.
12. TIP-F08, TIP-F09 — el responsable crea el «Bote de sala» (camarero 1 punto, cocina 0,5, por horas fichadas) con un reparto del 2 % de las ventas del camarero a cocina; cambia sus puntos y borra una regla de prueba.
13. TIP-F10, TIP-F11 — la vista previa del reparto de hoy: lo que aporta, recibe y le queda a cada uno; con jornadas aún abiertas no ofrece «Aprobar» y dice por qué; ayer, sin propinas, lo dice.
14. CASH_REGISTER-F09 — se cierra con 5,00 € de menos.
15. CASH_REGISTER-F11 — el responsable revisa el descuadre.
16. CASH_REGISTER-F11 — el empleado solo tiene en Caja los turnos que abrió o cerró él y el abierto; el de un compañero no se abre ni por su número.
17. SALE-F08 — con la caja cerrada, un café de última hora no se cobra en efectivo.
18. SALE-F02, CASH_REGISTER-F17 — se cobra con tarjeta y sale como cobro fuera de turno.
19. CASH_REGISTER-F16, PRINTING-F17 — el informe Z, en papel.
20. CASH_REGISTER-F12 — la caja, en Inicio.
21. TIP-F07 — antes de fichar la salida, el empleado declara en Mis propinas 8,00 € que le dieron en mano.
22. TIP-F14 — el empleado ve sus propinas de hoy y de la semana, y lo pagado y lo pendiente, sin nada de gestión.
23. SALE-F28, SALE-F29 — el empleado solo ve en Ventas los cobros que hizo él, con las cifras de esos cobros, y reimprime uno.
24. SALE-F28 — el responsable ve las ventas de todos y las cifras del día, también en Inicio, con las del empleado.
25. BASE-F138 — el responsable descarga las ventas del día con un filtro de pago en Excel, en PDF y en CSV, y abre los tres.
26. INVENTORY-F17 — lo que se ha quedado bajo de stock.
27. VERIFACTU-F31 — que todo ha llegado a la AEAT.
28. BASE-F09 — la actividad del día.
29. ATTENDANCE-F01 — el responsable ficha la salida.
30. TIP-F11 — con todas las jornadas cerradas, el responsable aprueba el reparto de hoy y la tabla pasa a lo fijado; lo reabre y lo vuelve a aprobar.
31. TIP-F12 — en el Informe, «Por pagar», paga al cocinero lo suyo por otra vía: con la caja ya cerrada, en efectivo lo diría.
32. BASE-F61 — cierra la sesión.
