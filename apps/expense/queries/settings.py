"""The expense settings (EXPENSE-F18, EXPENSE-F19): the business's row, the factory values until it is saved."""

from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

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
)
def get_settings(ctx: OperationContext, data: NothingIn) -> dict:
    """The settings of Expenses: whether each period's listing is emailed to the accountant, to whom, how often and when the
    next one goes; and the reminder of what falls due, with how many days before."""
    row = settings_row(current_settings())
    return {**row, "recipients": business_mail.recipients(ctx), "senders": business_mail.sender_addresses(ctx)}
