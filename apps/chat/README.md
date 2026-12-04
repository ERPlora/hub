# Chat (`chat`)

El chat del negocio con sus clientes, encima de la Bandeja de correo: el cliente escribe en una página pública (desde
el botón de la web del negocio o con un QR) y el equipo le contesta en la bandeja, como a cualquier correo.

- **Especificación**: [`WORKBOOK.md`](WORKBOOK.md) (en inglés, [`WORKBOOK.en.md`](WORKBOOK.en.md), hasta «Para quien
  lo mantiene»). Lo que se cambie de la app se cambia antes allí.
- **Necesita** la Bandeja de correo (`email_inbox`): guarda solo qué cuenta de la bandeja usa y el hash de la llave de
  cada conversación; los mensajes, sus archivos y el cliente son de la bandeja.

## Ficha

| Qué | Valor |
|---|---|
| `LiveAppConfig` | `kind = "app"`, icono `ion:chatbubbles-outline`, categoría `people`, gratuita (`premium = False`), en la tienda |
| `requires` | `email_inbox` |
| Permisos | `chat.manage` (propietario y administrador) y `chat.public` (la página pública, sin sesión) |
| Pantallas | `/chat/settings` y la página pública `/p/<slug>/chat` |
| Operaciones | 4 consultas (`queries.py`: `settings.get`, `page.closed_count`, `public.page`, `public.messages`) y 3 acciones (`services.py`: `settings.update`, `public.send`, `public.attachment`); 3 rutas en `/api/chat/…` (las de los ajustes); las `public.*` entran por la puerta pública `/p/<slug>/api/<operación>` |
| Eventos | 2, `chat.settings.updated` y `chat.conversation.started` (`events.py`); no reacciona a ningún aviso |
| Ganchos del Inicio | `bell` (`closed`: el chat encendido sin cuenta) |
| Migraciones | `0001_initial` |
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
