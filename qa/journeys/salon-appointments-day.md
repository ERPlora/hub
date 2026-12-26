---
title: Un día de citas en la peluquería
vertical: hair_salon
roles: responsable, empleado
---

Para qué: abrir la caja, llevar la agenda del día (citas que llegan, se mueven, se cancelan o no se presentan), cobrar en el TPV y cerrar.

## Punto de partida

- El salón preparado (`salon-setup.md`) con sus profesionales y sus horarios (`salon-team-and-schedules.md`): Ana es
  la responsable y Bea, la empleada.
- VeriFactu encendido en pruebas (`verifactu-setup.md`).
- La caja configurada y algunas citas ya reservadas para esta semana.
- En los ajustes de Ventas, «Compartir el tique» encendido.

## Recorrido

1. BASE-F55 — Ana, la responsable, entra con su PIN en la tableta del mostrador.
2. CASH_REGISTER-F03 — abre la caja.
3. APPOINTMENT-F27, APPOINTMENT-F29 — la agenda de la semana; después, la del día por profesional, ampliada en la tableta para leer enteras las citas de media hora.
4. APPOINTMENT-F02, APPOINTMENT-F01 — una llamada: corte el jueves a las 10:00 con Ana. Otra clienta solo puede ese día a las 20:30, pasada la hora a la que termina el calendario: se reserva con «Introducir otra hora» y se ve en la columna de Ana.
5. CUSTOMER-F25 — la clienta es nueva: su ficha, sin salir de la agenda.
6. APPOINTMENT-F04 — la cita del jueves pasa a las 11:00 con otro profesional, que tiene su propio precio: el total del panel sigue siendo el reservado. Después se quita ese servicio a su profesional en Servicios y se vuelve a editar la cita para apuntar una nota: sigue con quien estaba, sin aviso.
7. APPOINTMENT-F22 — una nota en la cita: «trae foto del color»; después, el asistente le dice a Ana el teléfono de la clienta que tiene puesto la cita.
8. APPOINTMENT-F16 — la hora de comer de Ana, bloqueada desde un hueco libre de su columna, cada día hasta fin de mes; el viernes come más tarde y se cambia solo ese día. La reunión del equipo del lunes, pidiéndosela al asistente: su tarjeta dice de quién, el inicio y el fin.
9. APPOINTMENT-F07 — llega la clienta de las 10:00: empieza el servicio, desde la lista en el teléfono; el aviso dice que está en curso.
10. APPOINTMENT-F08 — la cita, completada.
11. APPOINTMENT-F17, SALE-F26, SALE-F22 — se cobra en el TPV desde la agenda. Otra cita, de dos servicios, la pagan entre dos: con la primera parte la agenda sigue llevando a la cuenta, y añadirle otro servicio se rechaza hasta cobrarla. En una tercera, pagada la primera parte, la clienta no se hace el otro servicio: se quita en el TPV y la cita queda cobrada. Una cuarta, de dos servicios, se divide en el TPV: la agenda lleva a lo que falta y queda cobrada con la segunda cuenta. Y dos citas de una madre y su hija se juntan en una cuenta y se cobran de una vez: quedan cobradas las dos.
12. SALE-F38, SERVICE-F09 — antes de cobrar se añade un tratamiento que no estaba en la cita.
13. SALE-F02, SALE-F44 — paga con tarjeta y quiere el tique en el móvil: se lo comparte desde la ventana del tique.
14. APPOINTMENT-F09 — la clienta de las 12:00 no se presenta.
15. APPOINTMENT-F05 — otra cancela por teléfono.
16. APPOINTMENT-F10 — el historial de una cita, también de una a la que solo se le cambió la duración.
17. APPOINTMENT-F20 — las citas de una clienta, en su ficha.
18. APPOINTMENT-F12 — un tinte cada mes, como cita periódica, pedida al asistente: su tarjeta dice la clienta, cuándo se repite y el servicio.
19. APPOINTMENT-F13 — se reservan las citas de la serie.
20. APPOINTMENT-F14 — desde la tercera, a otra hora y con otra profesional, pedido al asistente: su tarjeta dice desde cuándo, la hora y la profesional nuevas. Antes se cobra una de sus fechas y se abre la cuenta de otra: la ventana de la serie y el aviso al guardar cuentan las mismas y dicen cuál está cobrada y cuál tiene la cuenta abierta. En esa ventana se le cambia el servicio por otro más largo: «Duración (min)» dice lo que durarán las citas. Después, en «Por profesional», se arrastra una de sus citas a otra hora y otra a otro día de la semana: pregunta si cambian también las siguientes, y la cita queda donde se soltó.
21. APPOINTMENT-F15 — la serie, en pausa y reactivada.
22. APPOINTMENT-F11 — el propietario borra una cita de prueba.
23. BASE-F55, APPOINTMENT-F27 — Bea, empleada, entra con su PIN: en la agenda solo están su fila y sus citas.
24. CASH_REGISTER-F09 — Ana cierra la caja.
