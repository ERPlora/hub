---
title: Recibir citas, mesas y pedidos por WhatsApp
vertical: any
roles: propietario, responsable, cliente (WhatsApp)
---

Para qué: que el cliente pida, cambie o anule su cita o su mesa y repita su pedido escribiendo por WhatsApp, y que el agente le conteste sin que nadie descuelgue el teléfono.

## Punto de partida

- El número conectado (`whatsapp-inbox.md`) y Automatizaciones, con un plan que incluye el agente.
- Para el pedido, un negocio con Pedidos de venta y un cliente que ya tiene uno (`distribution-sales-rep-day.md`).
- Para las citas, una peluquería con su agenda (`salon-setup.md`); para las mesas, un restaurante con Reservas
  (`restaurant-reservations.md`).

## Recorrido

1. WHATSAPP_INBOX-F14 — en la peluquería, el agente contesta a los clientes sin configurar nada, y el aviso de cita confirmada queda encendido.
2. WHATSAPP_INBOX-F16 — las reservas por WhatsApp no se confirman solas.
3. WHATSAPP_INBOX-F21 — una clienta pide cita para el corte del sábado, dicho en varios mensajes.
4. WHATSAPP_INBOX-F19 — elige el hueco escribiendo «el de las once».
5. WHATSAPP_INBOX-F38 — el salón le manda una plantilla con respuestas rápidas y ella toca una: en la bandeja, a qué pregunta contestó.
6. WHATSAPP_INBOX-F23 — el salón confirma y a la clienta le llega el aviso.
7. WHATSAPP_INBOX-F22 — la clienta mueve la cita al domingo; después pide anularla y la encargada lo aprueba encima del hilo.
8. WHATSAPP_INBOX-F20 — vuelve a escribir cuando al agente ya no le quedan respuestas este mes; y, en otra prueba, con el agente quitado de WhatsApp.
9. WHATSAPP_INBOX-F24, RESERVATION-F17 — un cliente pide mesa para cuatro el viernes en tres mensajes (la mesa, el día y la hora, cuántos son).
10. RESERVATION-F19, WHATSAPP_INBOX-F26 — el restaurante confirma y al cliente le llega el aviso.
11. WHATSAPP_INBOX-F25, RESERVATION-F18 — el cliente pasa a seis personas; después pide anularla y el encargado lo rechaza.
12. WHATSAPP_INBOX-F41 — el cliente sigue escribiendo y le contesta una persona, una vez desde la bandeja y otra desde el móvil: el agente se calla y la conversación lo dice; al reanudarlo, contesta al siguiente mensaje. Con el mensaje de ausencia de la app del móvil encendido, el cliente recibe también la respuesta del agente.
13. WHATSAPP_INBOX-F43 — el cliente pregunta si abren el domingo y si hay terraza: lo primero se lo contesta; lo segundo dice que no lo sabe y la conversación queda «Necesita atención».
14. WHATSAPP_INBOX-F44 — pide la carta y le llega por categorías; después pide solo los postres.
15. WHATSAPP_INBOX-F45 — un bar pide «una caja como la de la última vez»: recibe la propuesta con su total, dice que sí y el pedido queda pendiente, sin factura; otro cambia la cantidad antes de decir que sí.
16. WHATSAPP_INBOX-F17 — el agente deja de contestar solo y el cliente espera a una persona.
