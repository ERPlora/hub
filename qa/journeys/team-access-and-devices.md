---
title: Dar acceso al equipo y cuidar los dispositivos
vertical: any
roles: propietario, administrador, responsable, empleado
---

Para qué: que cada persona entre como le toca (cuenta, PIN o placa), con su rol, y que solo los dispositivos del negocio tengan sesión.

## Punto de partida

- Un negocio con tres personas en Empleados: el propietario y dos empleados.
- La tableta de la barra y el móvil del propietario.
- Una persona del soporte de ERPlora, con su cuenta del personal en erplora.com.

## Recorrido

1. BASE-F81 — cómo entra cada persona; la ficha de una, abierta desde el enlace que se copió de ella.
2. BASE-F82, BASE-F83 — antes del cambio, «Qué permite» de Encargado; uno de los dos empleados pasa a responsable: desde aquí, el responsable y el empleado.
3. BASE-F127 — el propietario duplica «Empleado» con «Duplicar» y lo llama «Cajero»; después, «Nuevo rol» a partir de «Cajero» con el mismo nombre, que se rechaza en la ventana.
4. BASE-F128 — a «Cajero» le quita «Cobrar», deja «Anular una venta» en «No» y lo guarda; lo vuelve a abrir desde «Editar».
5. BASE-F131 — se enciende Informes, que la plantilla no trae: la campana cuenta «Cajero», que se abre, lleva «Por revisar» y se guarda sin cambiar nada.
6. BASE-F130 — en la ficha del empleado, el propietario le da «Cajero» en «Rol en este negocio» y la tableta del empleado deja de cobrar sin volver a entrar; lo devuelve a «El de la invitación (Empleado)». En su propia ficha, el propietario ve su rol sin nada que elegir.
7. BASE-F129 — nadie tiene «Cajero» y se borra.
8. BASE-F127, BASE-F128 — un rol que se queda: «Camarero», duplicado de «Empleado», con «Anular una venta» en «No»; nadie lo tiene hasta `restaurant-refunds-and-voids.md`.
9. STAFF-F01, STAFF-F03 — las fichas de Personal del responsable y del empleado, vinculadas a sus cuentas: en `restaurant-lunch-service.md` el responsable ficha y el empleado atiende las mesas.
10. BASE-F119 — el responsable ve el email de todos en Personal; el empleado no ve el de nadie.
11. BASE-F77 — el tope de personas del plan.
12. BASE-F66 — el PIN del negocio, de cuatro dígitos.
13. BASE-F67 — se pide PIN en la caja.
14. BASE-F62 — la tableta de la barra es compartida; el móvil del propietario, personal.
15. BASE-F04 — el responsable entra y ve qué pasos tiene que configurar un administrador.
16. BASE-F54 — la primera vez que el responsable entra en la tableta de la barra, donde el propietario ya entra con su PIN, elige el suyo.
17. BASE-F55 — el responsable entra en la tableta con su PIN.
18. BASE-F53 — en la tableta, con el propietario dentro, el responsable entra en erplora.com con su cuenta y abre el negocio: sale **Acceso** y el propietario sigue dentro hasta que el responsable pone su PIN; lo vuelve a abrir desde allí y sigue igual, sin PIN.
19. BASE-F65 — el responsable cambia su PIN en Mi perfil.
20. BASE-F64 — su foto, su idioma y la apariencia oscura; en la tableta pone la interfaz al 70 %, y en su móvil sigue al 100 % y el empleado que entra después en la tableta la ve al 70 %.
21. BASE-F79, BASE-F56 — el empleado recibe una placa y entra pasándola.
22. BASE-F78 — al empleado se le retira el PIN.
23. BASE-F137 — el empleado pierde la tarjeta: se le retira la placa.
24. BASE-F84 — el empleado necesita una aprobación y el responsable la da con su PIN.
25. BASE-F85 — quién aprobó qué.
26. BASE-F118 — el empleado abre por su dirección «Reglas» de Impuestos y después «Sistema»: en las dos, «Sin acceso», con el nombre del propietario.
27. BASE-F57 — el responsable abre sesión en otro dispositivo.
28. BASE-F58 — la sesión termina mientras se trabaja.
29. BASE-F59 — la tableta que nadie toca cierra la sesión.
30. BASE-F68, BASE-F69 — los dispositivos; la tableta pasa a llamarse «Barra».
31. BASE-F70 — se quita un móvil perdido.
32. BASE-F71 — se quitan de golpe los que nadie usa.
33. BASE-F13 — el empleado sale del negocio y pierde el acceso.
34. BASE-F80 — el empleado vuelve al negocio.
35. BASE-F126 — el propietario deja entrar al soporte de ERPlora para que le ayude a configurar el negocio y, al acabar, lo apaga.
36. BASE-F61 — el propietario cierra la sesión.
