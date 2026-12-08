"""The pieces an app puts on the toolbar of every list's table, as it declares its panels of the Home (``widgets``):
``table_tools = [TableTool(component=…, permission=…)]`` in its ``LiveAppConfig``. Each is a component of the app's
``frontend/components/``, mounted with the list's query, its title and its filters; base hands the shell all of them
with their app, and the shell mounts those of the apps on, for whoever holds their permission."""

from dataclasses import dataclass

from live.meta import all_live_app_configs

#: The attribute of a module's ``LiveAppConfig`` with its pieces.
TABLE_TOOLS_ATTRIBUTE = "table_tools"


@dataclass(frozen=True)
class TableTool:
    #: The Vue component of the app's ``frontend/components/``, without ``.vue``.
    component: str
    #: What whoever sees it needs; none, everyone who sees the list.
    permission: str | None = None


def declared() -> list[dict]:
    """Every piece of every module, with its app, in the apps' order."""
    return [
        {"app": config.label, "component": tool.component, "permission": tool.permission}
        for config in all_live_app_configs()
        for tool in getattr(config, TABLE_TOOLS_ATTRIBUTE, ())
    ]
