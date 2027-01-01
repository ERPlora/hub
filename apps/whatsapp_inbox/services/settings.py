"""Changing the inbox's settings (WHATSAPP_INBOX-F40): saving the same records nothing."""

from live.confirm import Confirm
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.whatsapp_inbox import events
from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.queries.settings import settings_out
from apps.whatsapp_inbox.schemas.settings import SettingsOut, SettingsUpdateIn
from base.services.single_row import locked_single_row


@operation(
    "whatsapp_inbox.settings.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission="whatsapp_inbox.configure",
    input=SettingsUpdateIn,
    output=SettingsOut,
    expose_api=True,
    confirm=Confirm(check="whatsapp_inbox.settings.get"),
)
def settings_update(ctx: OperationContext, data: SettingsUpdateIn) -> dict:
    """Turns on or off the signature of the WhatsApp messages people write: the name of whoever writes, on the first
    line. Automatic answers and templates are never signed."""
    row = locked_single_row(Settings)
    changes = {name: value for name, value in data.model_dump(exclude_none=True).items() if value != getattr(row, name)}
    if changes:
        for name, value in changes.items():
            setattr(row, name, value)
        row.updated_by = str(ctx.actor or "")
        row.save()
        record_event(ctx, events.SETTINGS_UPDATED, {"id": str(row.id)})
    return settings_out()
