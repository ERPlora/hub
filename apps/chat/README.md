# Chat (`chat`)

El chat del negocio con sus clientes: el cliente escribe con su correo en una página pública (desde el botón de la web
del negocio o con un QR) y el equipo le contesta desde el Hub.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien
  lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Necesita** Clientes (`customer`): une cada conversación a la ficha con ese correo. Las conversaciones, sus mensajes
  y sus archivos (en el almacén de ficheros del negocio) son del Chat.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:chatbubbles-outline`, categoría `people`, gratuita (`premium = False`), en la tienda |
| `requires` | `customer` |
| Permisos | `chat.reply` (todo el equipo), `chat.manage` (propietario y administrador) y `chat.public` (la página pública, sin sesión); `chat.receive`, sin declarar, solo para el sistema |
| Pantallas | `/chat/conversations` (la lista y, encima, la ventana de cada conversación), `/chat/settings` y la página pública `/chat` y `/chat/<llave>` (la del enlace de los correos), en la raíz de la dirección del negocio; en todas las pantallas del Hub, la pieza de fondo `/chat/entry`, que toca el timbre al llegar un mensaje de un cliente y lleva la ventana del chat de la barra superior, y la pieza de la barra `/chat/bar`, el botón que la abre |
| Operaciones | 16 consultas (`queries/`: `settings.get`, el QR de la página, `page.cards` y `page.qr`, `conversation.list`, `conversation.get`, `conversation.count_unread`, `conversation.notices`, `message.list`, `message.check`, `attachment.get`, las de la página, `public.page`, `public.messages` y `public.attachment`, y, con `chat.receive`, `reply_email.next_due`, `team_alert.next_due` y `conversation.next_expiry`) y 20 acciones (`services/`: `settings.update`, `message.send`, `conversation.read`, `conversation.set_status`, `conversation.block`, `conversation.unblock`, las de la página, `public.send`, `public.confirm` y `public.set_emails`, y, con `chat.receive`, las cuatro reacciones a Clientes, `conversation.claim_for_customer`, `move_customer`, `release_customer` y `erase_for_customer`, las del correo de cada respuesta al cliente, `reply_email.run`, `reply_email.claim` y `reply_email.record`, las del correo al equipo, `team_alert.run`, `team_alert.claim` y `team_alert.record`, y el borrado al año, `conversation.expire`); 14 rutas en `/api/chat/…` (las del equipo); las `public.*` entran por la puerta pública `/p/<slug>/api/<operación>`, con la llave de la conversación en el cuerpo |
| Eventos | 11 (`events.py`): `chat.settings.updated`, `chat.conversation.started`, `chat.message.received`, `chat.message.sent`, `chat.conversation.read`, `chat.conversation.status_changed`, `chat.conversation.customer_linked`, `chat.conversation.erased`, `chat.conversation.emails_changed`, `chat.conversation.blocked` y `chat.conversation.unblocked`; reacciona a `customer.customer.created`, `updated`, `restored`, `merged`, `deleted` y `erased` |
| Migraciones | `0001`–`0009`, sin depender de la Bandeja de correo: `0001` nombra como columnas sin enlace las que antes apuntaban a ella, `0003` borra las conversaciones de antes y `0004` quita las claves ajenas que conservan los negocios que ya tenían el chat, deja sin uso las columnas `account_id` e `inbox_conversation_id`, crea los mensajes (con el estado del correo de cada respuesta) y los archivos del Chat, añade a la conversación la cuenta de respuestas seguidas, la baja de los correos y quién recibió ya el correo al equipo, y apaga de entrada el botón de la web en los ajustes que se guarden desde entonces (los ya guardados conservan el suyo); `0005` deja cerrado el chat de los ajustes guardados sin cuenta de correo, que antes estaba cerrado; `0006` quita de la base esas dos columnas sin uso; `0007` crea los correos bloqueados, uno por correo sin distinguir mayúsculas; `0008` junta en una las conversaciones de cada correo (la de su último mensaje se queda con los mensajes y los archivos de las demás), firma de nuevo cada llave con su correo y deja la llave de antes, la que guarda el navegador, como llave provisional de cada conversación que no junta; `0009` las vuelve a juntar con la tabla bloqueada, añade cuándo salió por última vez el enlace de la conversación a su correo y deja una sola conversación por correo, sin distinguir mayúsculas ni espacios alrededor |
| Admin | de solo lectura; la llave de una conversación nunca se ve |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/chat
pnpm exec vitest run apps/chat
CI=1 pnpm e2e tests/e2e/chat-customer.spec.ts tests/e2e/chat-notice.spec.ts tests/e2e/chat-replies.spec.ts tests/e2e/chat-settings.spec.ts tests/e2e/chat-window.spec.ts tests/e2e/chat-bar.spec.ts tests/e2e/chat-block.spec.ts
```

Las de navegador no necesitan servidores de correo: el correo de cada respuesta sale por el de la plataforma, que la
pila escribe en la consola, y la prueba mira que salió en la base (`tests/e2e/README.md`, «El Chat»). Lo que dice cada
correo, al cliente y al equipo, lo prueban los tests de pytest de la app.
