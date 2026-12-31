---
title: Recibir citas y reservas de mesa por WhatsApp
vertical: any
roles: propietario, responsable, cliente (WhatsApp)
---

Para qué: que el cliente pida, cambie o anule su cita o su mesa escribiendo por WhatsApp, y que el negocio lo confirme sin descolgar el teléfono.

## Punto de partida

- El número conectado (`whatsapp-inbox.md`) y Automatizaciones, con un plan que incluye el agente y el agente asignado a
  Automatizaciones (AGENT-F01).
- Para las citas, una peluquería con su agenda (`salon-setup.md`); para las mesas, un restaurante con Reservas
  (`restaurant-reservations.md`).

## Recorrido

1. WHATSAPP_INBOX-F14 — en la peluquería, «Reservar citas» activado.
2. WHATSAPP_INBOX-F16 — las reservas por WhatsApp no se confirman solas.
3. WHATSAPP_INBOX-F21 — una clienta pide cita para el corte del sábado, dicho en varios mensajes.
4. WHATSAPP_INBOX-F19 — elige el hueco escribiendo «el de las once».
5. WHATSAPP_INBOX-F38 — el salón le manda una plantilla con respuestas rápidas y ella toca una: en la bandeja, a qué pregunta contestó.
6. WHATSAPP_INBOX-F23 — el salón confirma y a la clienta le llega el aviso.
7. WHATSAPP_INBOX-F22 — la clienta mueve la cita al domingo.
8. WHATSAPP_INBOX-F20 — vuelve a escribir cuando al agente ya no le quedan respuestas este mes.
9. WHATSAPP_INBOX-F15 — en el restaurante, «Reservar mesa» activado.
10. WHATSAPP_INBOX-F24, RESERVATION-F17 — un cliente pide mesa para cuatro el viernes en tres mensajes (la mesa, el día y la hora, cuántos son).
11. RESERVATION-F19, WHATSAPP_INBOX-F26 — el restaurante confirma y al cliente le llega el aviso.
12. WHATSAPP_INBOX-F25, RESERVATION-F18 — el cliente pasa a seis personas.
13. WHATSAPP_INBOX-F41 — el cliente sigue escribiendo y le contesta una persona, una vez desde la bandeja y otra desde el móvil: la respuesta automática se calla y la conversación lo dice; al reanudarla, contesta al siguiente mensaje. Con el mensaje de ausencia de la app del móvil encendido, el cliente recibe también la respuesta automática.
14. WHATSAPP_INBOX-F43 — el cliente pregunta si abren el domingo y si hay terraza: lo primero se lo contesta; lo segundo dice que no lo sabe y la conversación queda «Necesita atención».
15. WHATSAPP_INBOX-F44 — pide la carta y le llega por categorías; después pide solo los postres.
16. WHATSAPP_INBOX-F42 — «Contestar preguntas» activado en lugar de las reservas.
17. WHATSAPP_INBOX-F17 — una respuesta automática, desactivada.
18. WHATSAPP_INBOX-F18 — otra, actualizada a su versión mejorada.
