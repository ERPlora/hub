"""Chat's routes for the team: each route calls exactly one operation and holds no logic.

The public page's operations have no route here: its script calls them through the Hub's public door
(``/p/<slug>/api/<operation>``), as nobody signed in.
"""

from live.ninja import bind, run_operation
from ninja import Router

from apps.chat import queries, services
from apps.chat.schemas import SettingsIn

router = Router(tags=["chat"])


@bind(router, "chat.settings.get", "/chat/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings_get)


@bind(router, "chat.settings.update", "/chat/settings/update")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings_update, data)


@bind(router, "chat.page.closed_count", "/chat/page/closed_count")
async def closed_count(request):
    return await run_operation(request, queries.closed_count)
