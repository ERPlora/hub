"""Ninja routes of Redsys: each route calls exactly one operation and holds no logic."""

from live.ninja import bind, run_operation
from ninja import Router

from apps.redsys import queries, services
from apps.redsys.schemas.settings import KeyIn, SettingsIn

router = Router(tags=["redsys"])


@bind(router, "redsys.settings.get", "/redsys/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "redsys.settings.update", "/redsys/settings")
async def settings_update(request, data: SettingsIn):
    return await run_operation(request, services.settings.update_settings, data)


@bind(router, "redsys.settings.set_key", "/redsys/settings/key")
async def settings_set_key(request, data: KeyIn):
    return await run_operation(request, services.settings.set_key, data)
