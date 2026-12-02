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

1. BASE-F134, ONLINE_BOOKING-F07 — el logo del salón, en los datos del negocio, y la página de reservas del salón.
2. ONLINE_BOOKING-F01 — la clienta reserva un corte desde su móvil.
3. ONLINE_BOOKING-F10 — la clienta vuelve a ver su reserva con su enlace.
4. ONLINE_BOOKING-F08 — en el salón, la reserva nueva, buscada por el móvil de la clienta: el responsable la ve con su teléfono.
5. ONLINE_BOOKING-F02 — la reserva, confirmada.
6. ONLINE_BOOKING-F11 — otra clienta cancela la suya con su enlace.
7. ONLINE_BOOKING-F05 — el salón cancela una tercera.
8. ONLINE_BOOKING-F03 — la de la primera clienta, completada.
9. ONLINE_BOOKING-F04 — otra reserva, no presentada.
10. ONLINE_BOOKING-F06 — se borra una reserva de prueba.
