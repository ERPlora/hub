"""Saving the expense settings (EXPENSE-F18, EXPENSE-F19), field by field."""

from django.db import IntegrityError
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import InvalidPayload
from live.operations import atomic, operation
from live.outbox import record_event

from apps.expense.events import SETTINGS_UPDATED
from apps.expense.models import Settings
from apps.expense.queries.settings import settings_row
from apps.expense.schemas.settings import SettingsOut, SettingsPatchIn
from apps.invoice.queries.emails import NOT_A_SENDER
from base import business_mail
from base.queries.people import acting_name

NO_EMAIL = _("Write at least one email.")
#: What starts the sending again: turning it on or changing its frequency.
RESTARTS = {"send_enabled", "send_every"}
#: Where it goes and where it leaves from: who changes them sends it.
ADDRESSES = {"send_to", "send_from"}


def _locked_settings() -> tuple[Settings, bool]:
    """The business's settings row, locked, and whether this save made it (with the factory values)."""
    settings = Settings.objects.select_for_update().first()
    if settings is not None:
        return settings, False
    try:
        with atomic():
            return Settings.objects.create(), True
    except IntegrityError:
        return Settings.objects.select_for_update().get(), False


def _once(addresses: list[str]) -> list[str]:
    """Each address once, as first written, whatever its capitals."""
    kept: dict[str, str] = {}
    for address in addresses:
        kept.setdefault(address.lower(), address)
    return list(kept.values())


def _refused(ctx: OperationContext, field: str, message) -> InvalidPayload:
    with translation.override(ctx.language):
        said = str(message)
    return InvalidPayload(said, code="invalid_payload", fields={field: said})


def _own_address(ctx: OperationContext, wanted: str) -> str:
    """``wanted`` as the business's mail knows it, once ``ctx`` may send from it (EMAIL_INBOX-F20)."""
    sender = business_mail.sender_of(ctx, wanted)
    if sender is None:
        raise _refused(ctx, "send_from", NOT_A_SENDER)
    return sender.address


def _check_addresses(ctx: OperationContext, settings: Settings) -> None:
    """From an address of the business's own it goes anywhere, as whoever set where it goes, who may send from it; from
    ERPlora's, only to people of the business."""
    if settings.send_from:
        settings.send_from = _own_address(ctx, settings.send_from)
        settings.send_from_by = str(ctx.actor)[:150]
        return
    settings.send_from_by = ""
    if not all(business_mail.is_member(ctx.scope, address) for address in settings.send_to):
        raise _refused(ctx, "send_to", business_mail.NOT_ONE_OF_US)


@operation(
    "expense.settings.update",
    kind="command",
    repeatable=True,
    permission="expense.manage_settings",
    input=SettingsPatchIn,
    output=SettingsOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "email the expense listing to our bookkeeper every quarter",
                "remind me of the bills to pay 5 days before they fall due",
                "stop emailing the expense listing to the bookkeeper",
            ),
            "es": (
                "manda a la gestoría el listado de cada trimestre",
                "avísame de las facturas por pagar 5 días antes de que venzan",
                "deja de mandar el listado a la gestoría",
            ),
        },
        "description": "Change, field by field, the expense listing emailed each month or quarter to the bookkeeper (on "
        "or off, to which emails, how often) and the reminder in the bell of the bills to pay (on or off, how many days "
        "before). The listing goes only to people of the business. What is not sent is kept.",
        "risk": "normal",
    },
)
def update_settings(ctx: OperationContext, data: SettingsPatchIn) -> dict:
    """Changes the settings of Expenses, only in the fields sent: the listing emailed each month or quarter to the
    accountant and the reminder of the bills to pay. Turning the listing on needs at least one email; from ERPlora's
    address it goes only to people of the business, from the business's own address to anyone. It answers the settings
    as expense.settings.get gives them."""
    settings, created = _locked_settings()
    sent = data.model_dump(exclude_unset=True, exclude_none=True)
    if "send_to" in sent:
        sent["send_to"] = _once(sent["send_to"])
    changes = {field: value for field, value in sent.items() if getattr(settings, field) != value}
    for field, value in changes.items():
        setattr(settings, field, value)
    if settings.send_enabled and not settings.send_to:
        raise InvalidPayload(str(NO_EMAIL), code="invalid_payload", fields={"send_to": str(NO_EMAIL)})
    if ADDRESSES & changes.keys():
        _check_addresses(ctx, settings)
    if RESTARTS & changes.keys():
        settings.sending_since = timezone.now() if settings.send_enabled else None
    if changes:
        settings.updated_by = acting_name(ctx)[:150]
        settings.save()
    # The first save is the business's decision even with the factory values: the row and its date are born.
    if changes or created:
        record_event(ctx, SETTINGS_UPDATED, {"fields": sorted(changes)})
    row = settings_row(settings)
    return {**row, "recipients": business_mail.recipients(ctx), "senders": business_mail.sender_addresses(ctx)}
