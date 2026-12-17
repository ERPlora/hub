"""The chat's settings: whether it is open to customers, its page's address and whether the website shows its
button."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.models import Settings
from apps.chat.schemas import NoIn, SettingsOut
from base.public_door import page_path
from base.qr import public_url

MANAGE = "chat.manage"
#: The chat page, which base's public door serves (``public_pages`` of ``apps.py``).
PAGE = "chat"


def settings_row(lock: bool = False) -> Settings | None:
    rows = Settings.objects.select_for_update() if lock else Settings.objects
    return rows.first()


def is_open(row: Settings | None) -> bool:
    """Whether customers can write: open until the business closes it."""
    return row is None or row.is_open


def page_url(ctx: OperationContext) -> str:
    """The chat page's address: ``/chat`` of the hub's public address."""
    slug = ctx.scope.key
    return f"{public_url(slug, ctx.request)}{page_path(PAGE, slug)}"


def settings_out(ctx: OperationContext, row: Settings | None) -> dict:
    """Without a row yet, the settings read as the defaults their first save gives them."""
    return {"open": is_open(row), "page_url": page_url(ctx), "website_button": row is not None and row.website_button}


# Not an assistant tool, like every operation of the Chat: «el chat de Raúl» is a conversation of an inbox, and a tool
# of an app named Chat would draw every such phrase to it.
@operation("chat.settings.get", kind="query", permission=MANAGE, input=NoIn, output=SettingsOut, ai=INTERNAL)
def settings_get(ctx: OperationContext, data: NoIn) -> dict:
    return settings_out(ctx, settings_row())
