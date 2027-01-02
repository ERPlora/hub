"""The assistant's chat: a report of an answer (``base.assistant.report``), and what the assistant that works from the
browser tells the model of the last round of a request and of the screens it may link.
"""


from django.utils import translation
from django.utils.translation import gettext, pgettext
from live.context import OperationContext
from live.errors import OperationError
from live.operations import operation

from base import assistant, platform_screens, queries
from base.permissions import ADMINISTER_HUB, VIEW_HOME
from base.schemas.assistant import (
    AssistantReportIn,
    AssistantReportOut,
)

#: What the model hears on the last round of a request, the one that offers it no tool.
LAST_ROUND = (
    "This request has used all its steps: no more tools. Answer the person now: say what was done and what is left, "
    "for them to ask for it in another message."
)


def linkable_screens(ctx: OperationContext, apps: dict) -> dict[str, str]:
    """The screens the assistant may link: the platform's, each of its tabs the person may open as its help names it
    (``platform_screens.SCREENS``) with the menu's «›», and the menus of the apps on (``apps``), by name. A tab of its
    own keeps a screen of the platform apart from an app's of the same name: Employees › Roles, not Staff › Roles."""
    with translation.override(ctx.language):
        screens = {
            "/": pgettext("base", "Home"),
            # In everybody's menu.
            "/employees": pgettext("base", "Employees"),
            "/apps": pgettext("base", "Apps"),
            "/settings": pgettext("base", "Settings"),
            "/profile": pgettext("base", "My profile"),
            "/support": pgettext("base", "Support"),
        }
        if ctx.has(ADMINISTER_HUB):
            screens["/system"] = pgettext("base", "System")
        if ctx.has(queries.files.VIEW_FILES):
            screens["/files"] = pgettext("base", "Files")
        screens.update(
            (tab.path, str(tab.label).replace(" · ", " › "))
            for tab in platform_screens.SCREENS
            if "#" in tab.path and ctx.has(tab.permission)
        )
        for config in apps.values():
            for nav in getattr(config, "navigation", []) or []:
                screens.setdefault(nav.path, f"{config.verbose_name} › {nav.label}")
    return screens


def _gateway_failure(code: str, message: str) -> OperationError:
    """erplora.com did not do it (unreachable, down, refused): a 503 the panel says in its own words."""
    return OperationError(message, code=code, status=503)


@operation(
    "base.assistant.report",
    kind="command",
    permission=VIEW_HOME,
    input=AssistantReportIn,
    output=AssistantReportOut,
    not_for_models="system",
    # It waits on erplora.com: no transaction holds the hub's connection meanwhile.
    database=False,
)
def assistant_report(ctx: OperationContext, data: AssistantReportIn) -> dict:
    """Sends erplora.com's team an assistant's answer the person reports, with the question that led to it and their
    comment. The reason is incorrect, harmful, not following instructions or other."""
    try:
        return assistant.gateway.report(ctx.scope, **data.model_dump())
    except assistant.gateway.GatewayError:
        raise _gateway_failure(
            "base.assistant_report_not_sent", gettext("The report could not be sent: try again in a moment.")
        ) from None
