"""The drawer's settings: the business's row, the factory values until it is saved."""

from live.context import OperationContext
from live.operations import operation

from apps.cash_register.models import Settings
from apps.cash_register.schemas.fields import EmptyIn
from apps.cash_register.schemas.settings import SettingsOut

SETTINGS_FIELDS = [
    "enable_cash_register",
    "require_opening_balance",
    "require_closing_balance",
    "allow_negative_balance",
    "require_blind_count",
    "auto_close_enabled",
]


def current_settings() -> Settings:
    """The business's row, or an unsaved one with the factory values."""
    return Settings.objects.first() or Settings()


def settings_row(settings: Settings) -> dict:
    row = {field: getattr(settings, field) for field in SETTINGS_FIELDS}
    row["auto_close_time"] = f"{settings.auto_close_time:%H:%M}"
    row["updated_at"] = None if settings._state.adding else settings.updated_at
    return row


@operation(
    "cash_register.settings.get",
    kind="query",
    permission="cash_register.view_session",
    input=EmptyIn,
    output=SettingsOut,
    expose_api=True,
)
def get_settings(ctx: OperationContext, params: EmptyIn) -> dict:
    """Reads how the cash register works: on or off, opening float and closing count required, negative balance,
    blind count and the daily auto-close hour.

    Until the settings are first saved it answers the factory values, with updated_at empty.
    cash_register.settings.update changes them."""
    return settings_row(current_settings())
