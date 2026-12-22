---
title: Recibir citas por la página de reservas
vertical: hair_salon
roles: propietario, administrador, responsable, cliente (sin sesión)
---

Para qué: que las clientas reserven solas desde el móvil y que el salón confirme, atienda o cancele esas reservas.

## Punto de partida

- El salón preparado (`salon-setup.md`) con Reservas online.
- El móvil de una clienta, sin cuenta en ERPlora.

## Recorrido

1. BASE-F134, ONLINE_BOOKING-F07 — el logo del salón, en los datos del negocio, y la página de reservas del salón, con la confirmación automática apagada: las reservas de las clientas llegan pendientes.
2. ONLINE_BOOKING-F01, APPOINTMENT-F28 — la clienta reserva un corte desde su móvil y la tableta del mostrador, con la app de ERPlora, lo avisa; otras clientas reservan también, para los pasos siguientes.
3. ONLINE_BOOKING-F10 — la clienta vuelve a ver su reserva con su enlace.
4. ONLINE_BOOKING-F08 — en el salón, la reserva nueva, buscada por el móvil de la clienta: el responsable la ve con su teléfono.
5. ONLINE_BOOKING-F02 — la reserva, confirmada.
6. APPOINTMENT-F03 — la reserva de una segunda clienta, confirmada desde la Agenda.
7. ONLINE_BOOKING-F11 — otra clienta cancela la suya con su enlace.
8. ONLINE_BOOKING-F05 — el salón cancela otra más.
9. ONLINE_BOOKING-F03 — la de la primera clienta, completada.
10. ONLINE_BOOKING-F04 — otra reserva, no presentada.
11. ONLINE_BOOKING-F06 — se borra una reserva de prueba.
