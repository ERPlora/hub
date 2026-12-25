# Bandeja de correo (`email_inbox`)

Las direcciones de correo compartidas del negocio (citas@, info@, pedidos@…) dentro del Hub: el negocio conecta, si
quiere, una o varias cuentas con su dirección y su contraseña (IMAP para leer, SMTP para enviar) y decide quién del
equipo ve cada una. Cada hilo es una conversación que se asigna, se marca abierta, pendiente o cerrada y lleva notas
internas, con lo importante aparte de boletines y avisos. El correo se queda en su servidor: el Hub lo lee y contesta,
nunca marca, mueve ni borra nada en el buzón.

- **Estado**: completa (2026-12-04): sus 22 flujos, `EMAIL_INBOX-F01` … `F22`, están `hecho`.
- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta
  «Para quien lo mantiene»). Lo que se cambie de la app se cambia antes allí.

## Qué hace hoy

- **Las cuentas** (F01–F04): conectar con la configuración que se busca sola como en Thunderbird (o escrita a mano),
  probando la entrada y el envío; elegir quién la ve; corregir la contraseña cuando el servidor deja de aceptarla
  (la campana lo avisa a quien puede configurar); desconectar, que borra la copia del Hub.
- **La lectura** (F05, F06, F08, F14): el worker lee la bandeja de entrada y la de enviados por UID, sin tocar el
  buzón, cada 5 minutos en un negocio con visita en la última semana y en la comprobación de cada hora si no; hilos por
  cabeceras, «Importantes» y «Otros» por las cabeceras de quien envía en masa, la ficha de Clientes por la dirección.
- **La bandeja** (F07, F09–F11, F15–F18): dos columnas (cuentas y conversaciones), la conversación en una ventana,
  adjuntos pedidos al buzón al abrirlos, filtros, asignar, estado, notas internas y unir a una ficha o crearla.
- **Contestar y escribir** (F12, F13, F20): por el servidor de la cuenta, en el mismo hilo y con el nombre de quien
  contesta, con su copia en «Enviados» y reintento con la misma clave; «Enviar desde» en Facturación.
- **El asistente** (F19) y **Clientes** (F21, F22): las mismas operaciones con los mismos permisos y cuentas; borrar o
  unir fichas se lleva o mueve sus conversaciones.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:mail-outline`, categoría `organization`, gratuita (`premium = False`) |
| Verticales | ninguna: cada negocio la enciende si quiere |
| `requires` | `customer` |
| La usan | Facturación, por el punto de extensión de `base/business_mail.py` («Enviar desde») |
| Pantallas | `/email_inbox/inbox` (la bandeja, con la conversación en una ventana) y `/email_inbox/settings` (las cuentas) |
| Operaciones | 28 consultas (`queries/`) y 41 acciones (`services/`), todas con `ai=`; las del sistema, las que nombran un registro en la tarjeta del asistente, las que encuentran lo que el asistente toma por palabras (`queries/said.py`), las de la contraseña, el inicio de sesión y el permiso de Microsoft, las de la campana y los avisos del dispositivo (`queries/notices.py`), las de los borradores (`queries/drafts.py`, `services/drafts.py` y `services/draft_sending.py`) y las de mover un correo a una conversación nueva (`services/splitting.py`), sin herramienta del asistente; 36 rutas en `/api/email_inbox/…` |
| Permisos | `view`, `reply`, `assign` y `configure` (`email_inbox.*`), y la lista de acceso de cada cuenta, que comprueba `queries/access.py` en toda operación sobre su correo |
| Hooks del Inicio | `bell` «Cuentas de correo que ya no aceptan su contraseña», con `account.count_rejected` |
| Tareas programadas | `email_inbox.account.sync` (`read_accounts`, por demanda y al ritmo de uso del negocio) y `email_inbox.delivery.resume` (`resume_deliveries`, por demanda) |
| Eventos | 17, `email_inbox.<entidad>.<hecho>` (`events.py`), solo con identificadores |
| Migraciones | `0001_initial` |
| Admin | Django admin de solo lectura en `hubs.erplora.com`, sin la contraseña |
| Ajuste | `FLOW_SECRETS_KEY`, la clave Fernet con la que el Hub guarda lo que tiene de otros sistemas (la misma de Automatizaciones; Secrets Manager en AWS): sin ella, conectar y corregir se rechazan a la vista |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/email_inbox base/tests/test_paced_by_use.py base/tests/test_outbound_apart.py \
  base/tests/test_business_mail_senders.py apps/invoice/tests/test_emails_send_from.py
pnpm test apps/email_inbox
CI=1 pnpm e2e tests/e2e/email-inbox-accounts.spec.ts tests/e2e/email-inbox-conversations.spec.ts
```

Los servidores de correo de las pruebas son de mentira y locales (`tests/fake_mail.py`): nunca una cuenta real.
