---
title: Facturar y vigilar los envíos a la AEAT
vertical: any
roles: responsable, administrador, empleado, gestoría, cliente (sin sesión)
---

Para qué: las facturas que pide un cliente o se hacen a mano, sus rectificaciones y el seguimiento de cada registro fiscal hasta que la AEAT lo acepta.

## Punto de partida

- VeriFactu enviando en pruebas (`verifactu-setup.md`) y tiques cobrados de días anteriores.
- Inventario y Servicios encendidas, con un servicio por horas de trabajo y un producto de material dados de alta, a la
  venta y con su categoría fiscal.
- Tres presupuestos hechos antes de usar la app, uno en PDF, otro en Word y otro en Excel, inventados y sin datos de
  clientes reales; el del PDF, de un cliente que ya tiene ficha en Clientes.

## Recorrido

1. INVOICE-F12 — una serie para las facturas hechas a mano.
2. INVOICE-F13 — la serie, cambiada, abierta desde el enlace copiado de su ventana.
3. INVOICE-F27 — los datos de cobro del negocio: «Transferencia bancaria» y su IBAN.
4. SALE-F04 — un cliente pide factura al cobrar: sus datos y su NIF.
5. SALE-F05 — en un negocio que exige cliente, un cobro sin él.
6. INVOICE-F05 — un tique de ayer pasa a factura completa en el mostrador.
7. INVOICE-F04 — otro cliente la pide él mismo desde su tique.
8. INVOICE-F03, INVOICE-F38 — en su hoja, en la serie del primer paso, una factura a mano a una empresa por un evento privado, a la atención de su responsable, de ayer, con vencimiento a 30 días, retención del 15 %, los datos de cobro que trae puestos y unas veinte partidas en tres secciones: la hoja dice lo que se cobra mientras se escribe y, al emitirla, se abre su ficha, que es su A4 con el QR arriba, en papel blanco también con el tema oscuro; y otra de ayer que vencía ayer mismo, sin IBAN, que al salir de la hoja a medias pregunta antes de descartarla.
9. INVOICE-F16, INVOICE-F17 — las dos, buscadas y abiertas; las cifras de encima de la lista dicen lo pendiente de cobro de las dos y lo vencido de la segunda, y tocar «Vencido» deja en la lista solo la segunda. La ficha de la primera se abre también desde su enlace copiado.
10. INVOICE-F18 — la primera, impresa: el A4 de su ficha con sus márgenes, ninguna fila partida ni ningún subtotal solo al principio de una página, lo retenido y lo que se cobra, además de su total, y cómo pagarla.
11. INVOICE-F25 — la primera, descargada en PDF: es el mismo A4 que enseña su ficha, y su QR, leído con el móvil, abre el registro de esa factura.
12. INVOICE-F26, INVOICE-F43 — la primera, que el responsable se envía por correo a sí mismo para reenviársela a la empresa: la ficha dice a quién y cuándo, llega con el mismo PDF y, si contesta a ese correo, la respuesta va al propietario; y otra vez, a otra persona del negocio. Desde la línea de cada envío se descarga el PDF que llevaba, el mismo fichero que llegó al correo.
13. EMAIL_INBOX-F20 — la misma, otra vez, desde la cuenta info@ de la Bandeja de correo; la empresa contesta a ese correo.
14. INVOICE-F16, INVOICE-F17, INVOICE-F18 — una empleada solo ve, abre e imprime sus facturas: la de su compañero no le sale en la lista ni se abre por su número, y las cifras de encima de la lista suman solo las suyas.
15. INVOICE-F19 — la vencida, pagada por transferencia: ya no sale entre las vencidas.
16. INVOICE-F08 — rectificada a mano.
17. INVOICE-F24 — la gestoría descarga el mes en Excel: la factura con su retención, la rectificativa y los tiques.
18. INVOICE-F44 — en el Inicio, arriba del todo, «Ingresos de» este mes: la factura a mano, la rectificada que resta y los tiques, sin IVA y con IVA debajo, la línea del mes sobre la del anterior y lo pendiente de cobro; recién emitida otra factura, la cifra sube sola.
19. INVOICE-F45 — el panel lleva al informe de ingresos: este mes y el mes pasado, los últimos 12 meses con el actual resaltado, la base por tipo de IVA, los mejores clientes (en el teléfono, el nombre largo de la empresa se lee entero) y el Excel del mes.
20. VERIFACTU-F16, VERIFACTU-F17 — los registros de la factura y de la rectificativa.
21. VERIFACTU-F20 — sin conexión a internet, un cobro entra en la cola y sale al volver.
22. VERIFACTU-F21, VERIFACTU-F22 — la cola, a mano y entrada a entrada.
23. VERIFACTU-F35 — se pregunta a la AEAT si ya tiene uno de la cola.
24. SALE-F04, VERIFACTU-F24 — con el negocio en el entorno de pruebas de la AEAT, nunca en producción, un cobro con factura al NIF de persona 12345678Z: su letra cuadra, pero no está en el censo de la AEAT de pruebas, que lo rechaza con el código 1239. Le pasa a cualquier NIF que no esté en ese censo, aunque su letra o su dígito cuadren: una factura de los pasos anteriores a un cliente inventado también puede salir rechazada en pruebas, y no es un fallo del Hub; si sale aceptada, es que ese NIF está en el censo.
25. VERIFACTU-F25 — el registro que lo subsana, enviado desde su ficha mientras espera en la cola; con el mismo NIF, la AEAT también lo rechaza.
26. VERIFACTU-F30 — un registro enviado por error, anulado.
27. VERIFACTU-F26 — la cadena de huellas, verificada.
28. VERIFACTU-F27 — lo que tiene la AEAT.
29. VERIFACTU-F31 — los envíos, vigilados desde las pantallas.
30. INVOICE-F32 — los presupuestos pasan a empezar por OF.
31. INVOICE-F39 — en la hoja de un presupuesto nuevo, sin modelos: el objeto, lo que no incluye y una nota al pie, guardados como modelo «Eventos» con un logo y un color; un segundo modelo, «Reformas», sin logo propio; y el primero se queda para los documentos nuevos. La hoja nueva nace de «Eventos», con su aspecto, y al pasar a «Reformas» con algo escrito cambian solo el logo y el color.
32. INVOICE-F28, INVOICE-F36, INVOICE-F47 — en su hoja, un presupuesto a la empresa de la factura a mano, a la atención de su responsable, con una sección por las horas de un trabajo y otra por su material, una nota entre las partidas y un bloque con la forma de pago, llevado con el teclado encima de la tabla: queda en borrador. Las horas y el material salen del catálogo con «Añadir del catálogo», buscados por parte del nombre: entran con su precio sin impuesto y su tipo, y la lista dice cuál es un servicio y cuál un producto.
33. INVOICE-F40 — con esa hoja abierta, el asistente: «añade una partida de pintura de 45 €» sale resaltada al final de la tabla, con «Aceptar» y «Deshacer», y el total no cambia hasta aceptarla; otra pedida por error se deshace. Con el panel abierto en la tableta, ninguna cifra de la tabla se corta.
34. INVOICE-F28 — otro a un particular, escrito solo con su nombre.
35. INVOICE-F29 — al primero se le alarga la validez y se le cambia la nota al pie.
36. INVOICE-F34, INVOICE-F37, INVOICE-F43 — el primero, que el responsable se envía por correo a sí mismo para reenviárselo a la empresa: pasa a pendiente, la hoja dice a quién y cuándo, llega con el mismo PDF y, si contesta a ese correo, la respuesta va al propietario. Tras cambiarle un precio y enviarlo otra vez, cada línea de envío descarga lo que salió en ella: el primero, con el precio de antes.
37. INVOICE-F37 — el segundo se lo dieron en mano al particular: marcado como enviado.
38. INVOICE-F31 — los dos, buscados por su cliente y abiertos, el primero también desde el enlace copiado de su hoja; entre los borradores ya no sale ninguno.
39. INVOICE-F30 — la empresa acepta el primero y el particular rechaza el segundo: ya no se pueden cambiar y su página es su A4.
40. INVOICE-F33 — el presupuesto aceptado, descargado en PDF: es el mismo A4 que enseña su página, en el mismo orden, con el logo y el color de su modelo, sin QR y sin «Factura» en ningún sitio.
41. INVOICE-F35 — la hoja de su factura sale sin emitir, con todo lo del presupuesto y el NIF y la dirección de la empresa; en la serie del primer paso, quitando el bloque de la forma de pago y la nota al pie, cambiando el texto de una partida y facturando solo las horas (sin la sección del material), se emite: se abre la factura, que dice de qué presupuesto sale y lleva su modelo, y el presupuesto queda «Facturado en parte»; al convertirlo otra vez, la hoja trae solo el material; con su cantidad subida por encima de lo que quedaba y una fila nueva por el desplazamiento, que no estaba en el presupuesto, se emite, y el presupuesto queda «Facturado» con el número de sus dos facturas. Rectificada entera la primera, el presupuesto vuelve a «Facturado en parte» y, al convertirlo otra vez, la hoja trae las horas que facturó esa factura (sin emitirla).
42. INVOICE-F41 — en la tableta, el presupuesto en PDF pasado a la hoja de uno nuevo; antes de aceptarlo, hablando, se le quita la nota del final y se sube el precio por hora: queda en borrador.
43. INVOICE-F41 — en el ordenador, el de Word, de un cliente sin ficha: la ficha se elige después con «Asignar cliente».
44. INVOICE-F41, INVOICE-F34 — en el teléfono, el de Excel: guardado y enviado por correo al responsable, que se lo reenvía a su cliente.
45. INVOICE-F46 — la gestoría, al asistente: cuánto se ha facturado este mes, cuánto en octubre y cuánto el año pasado; cada respuesta da la cifra sin IVA, el IVA y el total, y cómo va frente al mes o al año anterior, y la de este mes es la del informe de ingresos.
