"""The expense settings (EXPENSE-F18, EXPENSE-F19): the business's row, the factory values until it is saved."""

from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.expense.models import Settings
from apps.expense.queries.reminders import due_counts
from apps.expense.queries.sending import current_settings, last_send, next_send
from apps.expense.schemas import NothingIn
from apps.expense.schemas.settings import SettingsOut
from base import business_mail

FIELDS = ["send_enabled", "send_to", "send_from", "send_every", "remind_enabled", "remind_days"]


def settings_row(settings: Settings) -> dict:
    row = {field: getattr(settings, field) for field in FIELDS}
    row["updated_at"] = None if settings._state.adding else settings.updated_at
    row["next_send"] = next_send(settings, timezone.now())
    row["last_send"] = last_send()
    row["due"] = due_counts(settings)
    return row


@operation(
    "expense.settings.get",
    kind="query",
    permission="expense.view",
    input=NothingIn,
    output=SettingsOut,
    expose_api=True,
    # The screen's own read: one more read of the app would push its commands out of a turn's first ten tools.
    ai=INTERNAL,
)
def get_settings(ctx: OperationContext, data: NothingIn) -> dict:
    return {**settings_row(current_settings()), **mail_choices(ctx)}


def mail_choices(ctx: OperationContext) -> dict:
    """Whom ``ctx`` may choose to send the listing to from ERPlora's address, and the business's own addresses they may
    send it from."""
    return {"recipients": business_mail.recipients(ctx), "senders": business_mail.sender_addresses(ctx)}
