---
title: Renovar la carta de temporada
vertical: restaurant
roles: administrador, responsable
---

Para qué: sacar la carta a una hoja de cálculo, traer la nueva y retirar lo que ya no se sirve.

## Punto de partida

- La carta preparada y el «Menú del día» a la venta (`restaurant-menu-setup.md`).
- Dos CSV de la carta de invierno: uno con sus categorías y otro con sus productos.

## Recorrido

1. INVENTORY-F06, INVENTORY-F01 — lo que se sirvió en verano y ahora se retira: la categoría «Verano», con un «Gazpacho».
2. COMBO-F02, COMBO-F05, COMBO-F06 — el «Menú de verano», con el gazpacho de primero.
3. INVENTORY-F11 — la carta, descargada en CSV desde Productos y otra vez pidiéndosela al asistente.
4. INVENTORY-F10, INVENTORY-F37 — las categorías de la carta de invierno, desde un CSV, y ordenadas en la tira del TPV.
5. INVENTORY-F09 — sus productos, desde un Excel.
6. INVENTORY-F04 — se elimina el gazpacho, que estaba en el menú de verano.
7. COMBO-F13 — el menú de verano, sin el gazpacho.
8. INVENTORY-F07 — se elimina la categoría «Verano», ya vacía.
9. COMBO-F04 — se retira el «Menú de verano».
10. BASE-F145, INVENTORY-F40 — el campo propio «Origen» de los productos, relleno en una carne de la carta y buscado en la lista.
