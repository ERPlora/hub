# Chat (`chat`)

El chat del negocio con sus clientes: el cliente escribe con su correo en una página pública (desde el botón de la web
del negocio o con un QR) y el equipo le contesta desde el Hub.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien
  lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Necesita** Clientes (`customer`): une cada conversación a la ficha con ese correo. Las conversaciones, sus mensajes,
  sus archivos (en el almacén de ficheros del negocio) y los dispositivos que las abren son del Chat.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:chatbubbles-outline`, categoría `people`, gratuita (`premium = False`), en la tienda |
| `requires` | `customer` |
| Permisos | `chat.reply` (todo el equipo), `chat.manage` (propietario y administrador) y `chat.public` (la página pública, sin sesión); `chat.receive`, sin declarar, solo para el sistema |
| Pantallas | `/chat/settings` y la página pública `/p/<slug>/chat` |
| Operaciones | 5 consultas (`queries/`: `settings.get`, `public.page`, `public.conversations`, `public.messages`, `public.attachment`) y 4 acciones (`services/`: `settings.update`, `public.send`, `public.open`, `public.read`); 2 rutas en `/api/chat/…` (las de los ajustes); las `public.*` entran por la puerta pública `/p/<slug>/api/<operación>`, con la cookie `chat_device` del dispositivo |
| Eventos | 3, `chat.settings.updated`, `chat.conversation.started` y `chat.message.received` (`events.py`) |
| Migraciones | `0001`–`0004`, sin depender de la Bandeja de correo: `0001` nombra como columnas sin enlace las que antes apuntaban a ella, `0003` borra las conversaciones de antes y `0004` quita las claves ajenas que conservan los negocios que ya tenían el chat y deja sin uso las columnas `account_id` e `inbox_conversation_id` |
| Admin | de solo lectura; la llave de una conversación nunca se ve |

## Tests

```bash
cd hub   # o tu worktree
TEST_DB_NAME=test_hub_<tema> uv run pytest -q apps/chat
pnpm exec vitest run apps/chat
CI=1 pnpm e2e tests/e2e/chat-settings.spec.ts tests/e2e/chat-website.spec.ts tests/e2e/chat-customer.spec.ts tests/e2e/chat-replies.spec.ts
```

Las de navegador van contra una pila propia del e2e con los servidores de correo de mentira de la Bandeja de correo,
como las suyas: el Hub de esa pila arranca con `DJANGO_SETTINGS_MODULE=config.settings_e2e` y `SSL_CERT_FILE` en el
`ca-bundle.pem` de esos servidores (`tests/e2e/README.md`, «La Bandeja de correo»).
