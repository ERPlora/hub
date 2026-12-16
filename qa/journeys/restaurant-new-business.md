---
title: Dar de alta un restaurante y dejarlo listo para abrir
vertical: restaurant
roles: propietario
---

Para qué: el primer día de un restaurante en ERPlora, desde que su dueño lo crea hasta que puede abrir Ventas.

## Punto de partida

- Una cuenta nueva en erplora.com que acaba de crear un restaurante en el plan Gratis.
- El móvil del dueño y una tableta para la barra, sin haber entrado nunca en el hub.

## Recorrido

1. BASE-F63 — se abre la dirección del negocio antes de que acabe el alta.
2. BASE-F52 — el propietario entra con la cuenta con la que creó el negocio.
3. BASE-F53 — la vez siguiente, desde el panel de erplora.com.
4. BASE-F54 — su PIN, la primera vez que entra en la tableta de la barra.
5. BASE-F01 — el negocio recién creado, todavía sin carta ni mesas.
6. BASE-F29, BASE-F31, BASE-F32 — la plantilla de restaurante, en el idioma con el que se creó el negocio (el paso 11 lo cambia después).
7. INVENTORY-F12 — la carta de la plantilla queda en Inventario.
8. BASE-F38 — Inicio ya cuenta lo que trajo la plantilla.
9. BASE-F03, INVENTORY-F28 — el primer paso de la lista, «Tu catálogo».
10. BASE-F49, BASE-F50 — el país y la moneda elegidos al crear el negocio.
11. BASE-F51 — el idioma se cambia en erplora.com y llega al hub.
12. INVOICE-F21 — la razón social y el NIF del restaurante.
13. INVOICE-F14 — la numeración del año en curso.
14. TAX-F17 — los tipos de IVA del país del negocio.
15. CASH_REGISTER-F01 — una sola caja, la de la barra.
16. TIP-F01 — el propietario pide propina al cobrar y, con tarjeta, sugiere 2,00 € en lugar del 10 %.
17. SCHEDULE-F03 — «Confirma tu horario», desde Inicio: la semana por defecto no es la de un restaurante, así que se edita en vez de confirmarla.
18. SCHEDULE-F02 — todos los días, comidas de 13:00 a 16:30 y cenas de 20:00 a 23:30, para que las reservas de hoy y las cenas del viernes de `restaurant-reservations.md` entren cualquier día de la semana.
19. TABLE-F02 — las mesas que faltan, desde Inicio.
20. BASE-F12, BASE-F103 — el asistente repasa lo que queda por configurar.
21. BASE-F06, BASE-F07 — Caja y Ventas, arriba del tablero.
22. BASE-F05 — Ventas, desde «Mis apps».
