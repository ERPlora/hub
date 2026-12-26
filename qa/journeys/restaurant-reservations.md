---
title: Llevar las reservas y la lista de espera
vertical: restaurant
roles: responsable, empleado, administrador
---

Para qué: preparar cuándo se puede reservar, tomar y cambiar reservas por teléfono, llevar la lista de espera y las reservas que se cancelan o no se presentan.

## Punto de partida

- La sala montada (`restaurant-floor-and-kitchen-setup.md`) y el horario de la semana, con comidas y cenas todos los días (`restaurant-new-business.md`).
- Una clienta con ficha, Lucía (`customers-crm.md`).
- La mañana del día de `restaurant-lunch-service.md`, antes de las 13:30: las reservas de hoy no aceptan una hora que ya
  ha pasado.

## Recorrido

1. RESERVATION-F01 — franjas de comidas y de cenas, para hoy y para el viernes.
2. RESERVATION-F03 — las reglas de reserva.
3. RESERVATION-F04 — las reservas no se confirman solas.
4. RESERVATION-F02 — el lunes que viene, cerrado por inventario.
5. RESERVATION-F06 — Lucía llama: hoy a las 14:00, cuatro personas; el empleado la busca por su móvil y ve su teléfono en el libro.
6. RESERVATION-F23 — la mesa 8.
7. RESERVATION-F07 — la reserva de Lucía, confirmada; se sienta en `restaurant-lunch-service.md`.
8. RESERVATION-F05 — cuánto queda libre hoy.
9. RESERVATION-F08 — pasan a ser seis, a las 14:30, en la ventana abierta desde el enlace copiado de la reserva.
10. RESERVATION-F06, RESERVATION-F07 — Marcos, hoy a las 13:30, dos personas en la mesa 3, confirmada; se sienta en `restaurant-lunch-service.md`.
11. TABLE-F30 — el asistente aparta la mesa 12 para Pedro, el viernes de 21:00 a 23:00.
12. RESERVATION-F14 — el viernes a las 21:00 está lleno: Antonio, con su nombre y su teléfono, a la lista de espera.
13. RESERVATION-F15 — se le llama: contactado.
14. RESERVATION-F16 — queda una mesa libre: la entrada de Antonio pasa a reserva.
15. RESERVATION-F09 — otra reserva se cancela.
16. RESERVATION-F13 — una reserva pendiente que nadie confirmó se libera sola.
17. RESERVATION-F10 — otra reserva no se presenta.
18. TABLE-F30 — Pedro llama y no viene: en una conversación nueva, el asistente encuentra su mesa apartada y la suelta.
19. RESERVATION-F20 — el administrador borra una reserva de prueba.
20. CUSTOMER-F16, RESERVATION-F22 — Antonio pide que se borren sus datos: también desaparecen de su reserva y de la lista de espera.
