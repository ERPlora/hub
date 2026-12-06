---
title: Comprobar la plataforma con Demo en dos tabletas
vertical: any
roles: administrador, empleado
---

Para qué: la comprobación rápida de que la plataforma funciona de punta a punta: lo que cambia en una tableta llega a la otra, lo optimista se deshace si el servidor lo rechaza y los permisos se cumplen.

## Punto de partida

- La pila local de desarrollo: Demo no está en la tienda, así que en `pre` y en producción ningún negocio puede
  añadirla.
- Un negocio de esa pila con Demo activada y dos tabletas con sesión: una del administrador y otra de una empleada.

## Recorrido

1. DEMO-F01 — el administrador crea «Pedido de prueba».
2. DEMO-F05 — aparece en la otra tableta sin recargar.
3. DEMO-F04 — dos líneas, añadidas al instante.
4. DEMO-F02 — «Pedido de prueba» pasa a «Hecho».
5. DEMO-F06 — la empleada intenta borrarlo sin permiso.
6. DEMO-F03 — el administrador lo borra.
