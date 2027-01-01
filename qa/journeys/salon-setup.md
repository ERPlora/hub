---
title: Preparar la peluquería: horario, servicios y reglas de reserva
vertical: hair_salon
roles: propietario, administrador, responsable
---

Para qué: dejar el salón listo para dar citas: cuándo abre, qué servicios hace, quién hace cada uno, cómo se reserva y con qué datos factura.

## Punto de partida

- Una cuenta nueva en erplora.com que acaba de crear una peluquería, con el propietario dentro del hub como en los
  primeros pasos de `restaurant-new-business.md`.
- Desde el paso 16, Ana dada de alta en Personal (`salon-team-and-schedules.md`).

## Recorrido

1. BASE-F29, BASE-F31, BASE-F32 — la plantilla de peluquería.
2. SCHEDULE-F03 — la semana por defecto, desde Inicio.
3. SCHEDULE-F01 — el horario de la semana.
4. SCHEDULE-F02 — el sábado, de 9:00 a 14:00, en la ventana abierta desde el enlace copiado de su día.
5. SCHEDULE-F08 — la semana empieza en lunes.
6. SCHEDULE-F09 — la zona horaria con la que se lee.
7. SCHEDULE-F04 — el festivo local, cerrado.
8. SCHEDULE-F05 — el horario de verano, como cambio temporal.
9. SCHEDULE-F13 — el horario de verano, corregido en la ventana abierta desde su enlace, en la pestaña «Cambios temporales».
10. SCHEDULE-F06 — un día especial que sobra, borrado.
11. SCHEDULE-F07, SCHEDULE-F14 — al asistente: los festivos del año y, en una frase, la semana con las horas que ya tiene (lunes a viernes de 9:00 a 18:00, sábado de 9:00 a 14:00, domingo cerrado), en una sola tarjeta.
12. SERVICE-F07 — la categoría «Manicura», que la plantilla no trae.
13. SERVICE-F01 — «Corte y peinado», 30 minutos, 25,00 €.
14. SERVICE-F02 — pasa a 45 minutos.
15. SERVICE-F03 — «Mechas», a precio abierto.
16. SERVICE-F31 — Ana hace «Mechas».
17. SERVICE-F32 — «Mechas» pasa de Ana a otro profesional.
18. SERVICE-F34 — una imagen de la librería para «Corte y peinado».
19. SERVICE-F35 — una foto propia para «Mechas».
20. SERVICE-F11 — los ajustes de Servicios.
21. SERVICE-F04 — «Recogido», de la plantilla, archivado.
22. SERVICE-F05 — «Recogido», restaurado.
23. SERVICE-F08 — «Manicura», todavía vacía, eliminada.
24. APPOINTMENT-F19 — las reglas de reserva de citas.
25. INVOICE-F21 — la razón social y el NIF del salón, que pide `verifactu-setup.md` antes del primer cobro.
26. BASE-F145, SERVICE-F37 — el campo propio «Cabina» de los servicios, relleno en «Corte y peinado» y buscado en la lista.
