---
title: Registrar los documentos recibidos y revisar el mes
vertical: any
roles: propietario, administrador, responsable, gestoría
---

Para qué: incorporar al negocio las facturas y los tiques recibidos y comprobar su efecto en la actividad del mes.

## Punto de partida

- Gastos y su dependencia Facturación están activas.
- La persona tiene acceso al negocio y documentos de proveedores distintos, alguno pendiente de pago y alguno que no
  es una factura (una escritura de notaría, un recibo de un registro), y la factura de un proveedor que factura en
  dólares.

## Recorrido

1. EXPENSE-F01, EXPENSE-F02 — una tanda de varios proveedores y un documento suelto que abre su revisión al subirlo.
2. EXPENSE-F03, EXPENSE-F16 — las lecturas terminan con datos propuestos o con un motivo recuperable; una factura en dólares avisa de que está en USD y deja sus importes para escribirlos en euros.
3. EXPENSE-F10 — Gastos abre en su lista; en ella y en el Panel la persona distingue la cola, lo que no tiene datos de factura y lo que falta pagar.
4. EXPENSE-F04, EXPENSE-F06 — la tanda queda revisada, incluido un documento completado a mano, y el enlace copiado de uno de ellos lo vuelve a abrir.
5. EXPENSE-F05 — uno de los documentos coincide con otro ya recibido.
6. EXPENSE-F07 — se retira el documento que no debe entrar en el registro.
7. EXPENSE-F09 — uno de los gastos confirmados ya está cobrado por el proveedor.
8. EXPENSE-F10 — las cifras de encima de la lista dicen lo gastado, lo pendiente de pagar y lo vencido del periodo; tocar «Pendiente de pagar» deja en la lista los que faltan por pagar, sin el que se acaba de pagar, y tocar «Vencido», solo los vencidos.
9. EXPENSE-F08 — otro gasto confirmado se corrige y conserva su número de registro.
10. EXPENSE-F11 — la ficha del proveedor queda con sus datos fiscales correctos, abierta desde el enlace copiado de su ventana.
11. EXPENSE-F17 — un documento sin lectura disponible vuelve a la cola.
12. EXPENSE-F12 — en el Panel se contrastan el periodo, los meses, las categorías, los proveedores y los vencimientos; con «Fechas», un año fiscal de julio a junio, que sigue igual al recargar y al abrir la lista desde una categoría.
13. EXPENSE-F13 — en el Inicio el balance pasa al trimestre, sigue en el trimestre al volver al Inicio y abre el Panel en ese trimestre.
14. BASE-F136, EXPENSE-F14 — los documentos confirmados se localizan también desde Archivos.
15. EXPENSE-F15 — la misma consulta y un cambio se resuelven hablando con el asistente.
16. EXPENSE-F18, EXPENSE-F19 — Ajustes programa el envío del periodo a la gestoría y la campana avisa de lo que vence.
17. BASE-F145, EXPENSE-F30 — el campo propio «Persona de contacto» de los proveedores, relleno en la ficha de uno y buscado en la lista.
