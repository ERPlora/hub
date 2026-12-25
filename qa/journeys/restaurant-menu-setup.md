---
title: Preparar la carta del restaurante
vertical: restaurant
roles: administrador, responsable, cliente (sin sesión)
---

Para qué: dejar la carta como se vende: productos con foto y alérgenos, suplementos, el menú del día y el TPV ajustado.

## Punto de partida

- Lo que deja `restaurant-new-business.md`: el restaurante con la carta de la plantilla.

## Recorrido

1. INVENTORY-F06 — la categoría «Mariscos», que la plantilla no trae.
2. INVENTORY-F01 — «Gambas a la plancha», 32,00 €, en «Mariscos».
3. INVENTORY-F30 — una imagen de la librería para las gambas.
4. INVENTORY-F31 — una foto propia del plato del día.
5. INVENTORY-F35 — la «Tarta de queso» de la plantilla lleva leche, huevo y gluten; las gambas, crustáceos.
6. INVENTORY-F02 — la tarta sube de 5,50 € a 6,00 €.
7. INVENTORY-F08 — las gambas, también en «Principales».
8. INVENTORY-F20 — solo las bebidas embotelladas llevan stock.
9. INVENTORY-F26 — las gambas se venden al peso: 32,00 € el kilo.
10. INVENTORY-F05 — ningún producto queda sin IVA.
11. INVENTORY-F03 — se desactiva un plato de temporada.
12. MODIFIER-F01, MODIFIER-F02 — los grupos «Punto de la carne» y «Extras».
13. MODIFIER-F04 — poco hecha, al punto y muy hecha; en «Extras», «Extra de queso», con «Extras» abierto desde el enlace copiado de su hoja.
14. MODIFIER-F11 — «Extra de queso» lleva leche.
15. MODIFIER-F05 — «Punto de la carne» al entrecot y a la hamburguesa, y «Extras» a la tarta.
16. MODIFIER-F01, MODIFIER-F03 — un grupo creado de más se renombra y luego se borra.
17. COMBO-F01, COMBO-F02 — «Menú del día» a 13,90 €.
18. COMBO-F05 — primero, segundo y postre, en el menú abierto desde el enlace que se copió de él.
19. COMBO-F06 — los productos de cada plato; el entrecot, con suplemento.
20. COMBO-F14 — la foto del menú.
21. COMBO-F03 — el menú, a la venta.
22. SALE-F36 — las notas rápidas «sin sal» y «para compartir»; «sin sal», corregida en la ventana abierta desde su enlace.
23. SALE-F35 — la sección «Varios», de precio libre, que se vuelve a abrir desde el enlace copiado de su ventana.
24. SALE-F34 — los ajustes del TPV; el descuento máximo sin un responsable, al 5 %, para el descuento de `restaurant-service-incidents.md`.
25. INVENTORY-F32 — la foto de la tarta, en la ficha del TPV.
26. COMBO-F16, COMBO-F17 — el «Menú del día», publicado; su dirección, abierta en un móvil sin sesión: con un solo menú, sin pestañas. Con «Precios con IVA incluido» apagado un momento en Ventas › Ajustes, un menú «para llevar» con un plato al 10 % y una cerveza al 21 % sale a lo que cobra el TPV con la primera elección de cada plato, aquí y en la carta de Pedidos online (ONLINE_ORDER-F03).
27. COMBO-F18 — en la ventana de su QR, la tarjeta en PDF, en A4 y por la impresora de tiques para la puerta, su enlace, copiado, y su imagen, en PNG y en SVG; el QR, escaneado con el móvil, abre la misma página.
28. COMBO-F19 — el entrecot del «Menú del día», «Siempre en el menú»; la marca sigue al recargar.
29. COMBO-F20 — la foto de la pizarra de hoy, adjunta en el asistente, con un plato que la carta no tiene (el pisto): la tarjeta deja el entrecot, cambia los demás platos por los de la pizarra y dice que el pisto es nuevo en Inventario; al confirmarla escribiendo CONFIRMAR, el constructor los enseña y el pisto sale en Inventario.
