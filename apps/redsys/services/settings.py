"""Saving the settings and the secret key; a payment half way keeps the details it was started with."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import AI, operation
from live.outbox import record_event

from apps.redsys import events, signing_key
from apps.redsys.apps import MANAGE_SETTINGS
from apps.redsys.models import Environment, Settings
from apps.redsys.queries.settings import on_production, ready, settings_row
from apps.redsys.schemas.settings import KeyIn, SettingsIn, SettingsOut
from base.models.access import ACTOR_MAX_LENGTH
from base.queries.people import acting_name
from base.services.single_row import locked_single_row

LIVE_ONLY_ON_PRODUCTION = _("The live environment can only be chosen in the production Hub.")
DETAILS_MISSING = _("Enter your terminal's details first.")


def _save(ctx: OperationContext, settings: Settings, fields: list[str]) -> None:
    settings.updated_by = acting_name(ctx)[:ACTOR_MAX_LENGTH]
    settings.save()
    record_event(ctx, events.SETTINGS_UPDATED, {"fields": fields})


@operation(
    "redsys.settings.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission=MANAGE_SETTINGS,
    input=SettingsIn,
    output=SettingsOut,
    expose_api=True,
    ai=AI(
        description="Changes the Redsys settings, the bank's online terminal customers pay their table's check with: "
        "the merchant code, the terminal, the test or live environment, and whether customers pay their check by card "
        "from their table's page. Only what is sent changes. The secret key is not among them: NEVER ask anybody for it, "
        "say that it is typed in Redsys › Settings.",
        risk="normal",
        asks={
            "en": (
                "let customers pay their table's check by card from their phone",
                "switch Redsys to the live environment",
                "change the Redsys terminal to 002",
            ),
            "es": (
                "deja que las mesas paguen con tarjeta desde su QR",
                "pon Redsys en real",
                "cambia el terminal de Redsys al 002",
            ),
        },
    ),
)
def update_settings(ctx: OperationContext, data: SettingsIn) -> dict:
    """Changes the Redsys settings: the merchant code, the terminal, the test or live environment and whether customers
    pay their table's check by card.

    Only the fields sent change. The live environment is refused outside the production Hub, and paying from the
    table without the merchant code, the terminal and the key. The secret key is saved apart, with
    redsys.settings.set_key."""
    settings = locked_single_row(Settings)
    changes = {
        field: value for field, value in data.model_dump(exclude_none=True).items() if getattr(settings, field) != value
    }
    if changes.get("environment") == Environment.LIVE and not on_production():
        raise InvalidPayload(str(LIVE_ONLY_ON_PRODUCTION), fields={"environment": str(LIVE_ONLY_ON_PRODUCTION)})
    for field, value in changes.items():
        setattr(settings, field, value)
    if changes and settings.table_payments and not ready(settings):
        raise Conflict(
            str(DETAILS_MISSING),
            code="redsys.terminal_details_missing",
            fields={"table_payments": str(DETAILS_MISSING)},
        )
    if changes:
        _save(ctx, settings, sorted(changes))
    return settings_row(settings)


@operation(
    "redsys.settings.set_key",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission=MANAGE_SETTINGS,
    input=KeyIn,
    output=SettingsOut,
    ai={
        "description": "Not an assistant tool: saves the secret key the business signs its Redsys payments with. NEVER "
        "ask anybody for it in a conversation: the person types it in Redsys › Settings. It is never shown again.",
        # Nor an automation's: its step would keep the key.
        "risk": "high",
    },
)
def set_key(ctx: OperationContext, data: KeyIn) -> dict:
    """Saves, sealed, the secret key the business signs its Redsys payments with, replacing the one saved before; it is
    never shown again.

    It answers with the settings, which say only whether a key is saved. The rest of the settings change with
    redsys.settings.update."""
    token = signing_key.sealed(data.key.get_secret_value())
    settings = locked_single_row(Settings)
    settings.key_token = token
    _save(ctx, settings, ["key"])
    return settings_row(settings)
