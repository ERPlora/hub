---
title: Un día de citas en la peluquería
vertical: hair_salon
roles: responsable, empleado
---

Para qué: abrir la caja, llevar la agenda del día (citas que llegan, se mueven, se cancelan o no se presentan), cobrar en el TPV y cerrar.

## Punto de partida

- El salón preparado (`salon-setup.md`) con sus profesionales y sus horarios (`salon-team-and-schedules.md`).
- La caja configurada y algunas citas ya reservadas para esta semana.

## Recorrido

1. BASE-F55 — Ana entra con su PIN en la tableta del mostrador.
2. CASH_REGISTER-F03 — abre la caja.
3. APPOINTMENT-F27, APPOINTMENT-F29 — la agenda de la semana; después, la del día por profesional, ampliada en la tableta para leer enteras las citas de media hora.
4. APPOINTMENT-F02, APPOINTMENT-F01 — una llamada: corte el jueves a las 10:00 con Ana.
5. APPOINTMENT-F01, APPOINTMENT-F30 — otra llamada: unas mechas el jueves a las 9:00 con quien hace «Mechas», que desde la preparación del salón no es Ana. Y para otra clienta, un «Corte de hombre» (30 minutos) con ese profesional el jueves, con las citas solapadas permitidas, como vienen de fábrica: en las horas libres salen las 10:15, cuando las mechas están en exposición (de 10:15 a 10:45), y entran sin preguntar; se reservan. Las 10:00 y las 10:30, que pisan su aplicación o su acabado, también salen y piden «Reservar igual». Con los solapes apagados (APPOINTMENT-F19), esas dos horas no salen.
6. CUSTOMER-F25 — la clienta es nueva: su ficha, sin salir de la agenda.
7. APPOINTMENT-F28 — el aviso de la cita nueva.
8. APPOINTMENT-F03 — una cita pendiente, confirmada.
9. APPOINTMENT-F04 — la cita del jueves pasa a las 11:00 con otro profesional.
10. APPOINTMENT-F22 — una nota en la cita: «trae foto del color»; después, el asistente le dice a Ana el teléfono de la clienta que tiene puesto la cita.
11. APPOINTMENT-F16 — la hora de comer de Ana, bloqueada pidiéndoselo al asistente: su tarjeta dice de quién, el inicio y el fin.
12. APPOINTMENT-F07 — llega la clienta de las 10:00: empieza el servicio.
13. APPOINTMENT-F08 — la cita, completada.
14. APPOINTMENT-F17, SALE-F26 — se cobra en el TPV desde la agenda.
15. SALE-F38, SERVICE-F09 — antes de cobrar se añade un tratamiento que no estaba en la cita.
16. SALE-F02 — paga con tarjeta.
17. APPOINTMENT-F09 — la clienta de las 12:00 no se presenta.
18. APPOINTMENT-F05 — otra cancela por teléfono.
19. APPOINTMENT-F10 — el historial de una cita.
20. APPOINTMENT-F20 — las citas de una clienta, en su ficha.
21. APPOINTMENT-F12 — un tinte cada cuatro semanas, como cita periódica, pedida al asistente: su tarjeta dice la clienta, cuándo se repite y el servicio.
22. APPOINTMENT-F13 — se reservan las citas de la serie.
23. APPOINTMENT-F14 — desde la tercera, a otra hora y con otra profesional, pedido al asistente: su tarjeta dice desde cuándo, la hora y la profesional nuevas.
24. APPOINTMENT-F15 — la serie, en pausa y reactivada.
25. APPOINTMENT-F11 — el propietario borra una cita de prueba.
26. BASE-F55, APPOINTMENT-F27 — Bea, empleada, entra con su PIN: en la agenda solo están su fila y sus citas.
27. CASH_REGISTER-F09 — Ana cierra la caja.
