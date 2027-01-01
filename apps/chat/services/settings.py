"""Changing the chat's settings: opening or closing it to customers, and its website button."""

from live.context import OperationContext
from live.operations import AI, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.models import Settings
from apps.chat.queries.settings import MANAGE, settings_out, settings_row
from apps.chat.schemas import SettingsIn, SettingsOut

#: What each field of the input changes in the row.
FIELDS = {"open": "is_open", "website_button": "website_button"}


@operation(
    "chat.settings.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=MANAGE,
    input=SettingsIn,
    output=SettingsOut,
    ai=AI(
        description="Opens or closes to the visitors of the business's website the page where they reach the team, and shows "
        "or hides its button. Closed, the team still answers whoever is waiting.",
        does=("close",),
        asks={
            "en": ("close the website chat to customers", "put the chat button on the website"),
            "es": ("cierra el chat de la web a los clientes", "pon el botón del chat en la web"),
        },
    ),
)
def settings_update(ctx: OperationContext, data: SettingsIn) -> dict:
    """Opens or closes the chat page to the visitors of the business's website, and shows or hides the chat button on
    the website; a field left empty keeps its value.

    Closed, the team still answers the conversations already there. It answers the settings as chat.settings.get reads
    them."""
    row = settings_row(lock=True) or Settings.objects.create()
    changed = {
        column: value
        for field, column in FIELDS.items()
        if (value := getattr(data, field)) is not None and value != getattr(row, column)
    }
    if changed:
        for column, value in changed.items():
            setattr(row, column, value)
        row.updated_by = str(ctx.actor or "")
        row.save()
        record_event(ctx, events.SETTINGS_UPDATED, {"id": str(row.id)})
    return settings_out(ctx, row)
