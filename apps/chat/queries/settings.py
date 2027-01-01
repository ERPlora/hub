"""The chat's settings: whether it is open to customers, its page's address and whether the website shows its
button."""

from live.context import OperationContext
from live.operations import AI, operation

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


@operation(
    "chat.settings.get",
    kind="query",
    permission=MANAGE,
    input=NoIn,
    output=SettingsOut,
    ai=AI(
        description="Whether the page where the visitors of the business's website reach the team is open now, its address "
        "and whether the website shows its button.",
        asks={
            "en": ("is the website chat open to customers?", "what's the link of the website chat?"),
            "es": ("¿está abierto el chat de la web a los clientes?", "¿cuál es el enlace del chat de la web?"),
        },
    ),
)
def settings_get(ctx: OperationContext, data: NoIn) -> dict:
    """Reads the chat settings: whether the chat page is open to customers, its address for the link and the QR code,
    and whether the website shows the chat button.

    They change with chat.settings.update."""
    return settings_out(ctx, settings_row())
