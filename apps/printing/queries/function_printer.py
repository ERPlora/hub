"""The printer chosen for a function in the settings: one of that function and active, by its id or its name."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import InvalidPayload, NotFound
from live.operations import INTERNAL, operation

from apps.printing.models import Printer
from apps.printing.schemas.settings import ChosenPrintersOut, SettingsPatchIn

from .printers import find_printer
from .settings import DEFAULT_FIELDS

NOT_ITS_FUNCTION = _("That printer does not have this role.")
DEFAULT_INACTIVE = _("That printer is inactive.")


def chosen_printer(field: str, ref: str | None, usage: str, *, hold: bool = False) -> Printer | None:
    """The printer chosen for ``usage`` (by id or name): one of its own and active; ``None`` clears it. ``hold`` keeps
    it until the settings that name it are saved: a deletion waits for them."""
    if ref is None:
        return None
    try:
        printer = find_printer(None, ref, hold=hold)
    except NotFound as missing:  # said at the field the person filled
        raise InvalidPayload(missing.message, fields={field: missing.message}) from None
    if printer.usage != usage:
        raise InvalidPayload(str(NOT_ITS_FUNCTION), fields={field: str(NOT_ITS_FUNCTION)})
    if not printer.is_active:
        raise InvalidPayload(str(DEFAULT_INACTIVE), fields={field: str(DEFAULT_INACTIVE)})
    return printer


# Not an assistant tool: what the assistant reads before the card of a change of the settings (its ``check``), so a
# printer the change would refuse never reaches the card.
@operation(
    "printing.settings.check",
    kind="query",
    permission="printing.manage_settings",
    input=SettingsPatchIn,
    output=ChosenPrintersOut,
    ai=INTERNAL,
)
def check_chosen_printers(ctx: OperationContext, params: SettingsPatchIn) -> dict:
    chosen = {field: chosen_printer(field, getattr(params, field), usage) for usage, field in DEFAULT_FIELDS.items()}
    ids = {f"{field}_id": found.id if found else None for field, found in chosen.items()}
    return {**ids, **{f"{field}_name": found.name if found else None for field, found in chosen.items()}}
