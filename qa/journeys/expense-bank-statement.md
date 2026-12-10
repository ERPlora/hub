---
title: Comparar el extracto del banco con los gastos
vertical: any
roles: propietario, administrador
---

Para qué: saber qué facturas faltan por subir comparando los cargos de la cuenta del banco con los gastos.

## Punto de partida

- Gastos y Facturación están activas, con algunos gastos ya revisados y alguno confirmado (lo que deja
  expense-documents).
- La persona tiene el extracto de un mes de su banco en Excel o CSV, el del mes siguiente en PDF, con cargos que casan con esos gastos, una
  comisión del banco, una nómina, un cargo cuya factura aún no ha subido y otro cuya factura ya está en Gastos con
  un importe distinto del cargado (una factura en dólares que el banco cobró en euros).

## Recorrido

1. EXPENSE-F20 — el extracto entra con las columnas reconocidas y se ve cuántos cargos trae.
2. EXPENSE-F22 — los cargos con un gasto seguro quedan emparejados solos y esos gastos, pagados; dos cobros iguales de una suscripción van cada uno con la factura de su día, y los que no se pueden distinguir se quedan sin factura.
3. EXPENSE-F21 — la lista abre en los cargos sin factura, y en Extractos se ve el periodo subido.
4. EXPENSE-F29 — el Panel dice cuántos cargos del mes no tienen factura y cuánto suman, y al tocar la cifra abre Extractos en ellos.
5. EXPENSE-F23 — la factura que faltaba se sube desde su cargo y aparece en Gastos «Leyendo».
6. EXPENSE-F24 — la comisión y la nómina quedan como que no necesitan factura; una se deshace.
7. EXPENSE-F28 — el cargo de la factura en dólares se vincula a mano con su gasto, elegido en el buscador, y el gasto queda pagado; en el Panel sale la «Diferencia en vinculados».
8. EXPENSE-F25 — un cargo emparejado con el gasto equivocado lo suelta y ese gasto vuelve a pendiente.
9. EXPENSE-F26 — un extracto subido por error se borra con sus cargos.
10. EXPENSE-F27 — el extracto del mes siguiente, en PDF, se lee aparte y dice cuántos cargos trae y de qué fechas.
