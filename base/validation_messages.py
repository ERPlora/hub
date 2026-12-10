"""A refusal of an operation's input as the person reads it, in the active language.

Pydantic's own message is English and names the datum by its code (``price: Input should be a valid integer``): no
screen shows it. Why a datum is refused is the message an API route answers (``live.ninja.field_message``), and the
datum is named as the assistant's cards and the app's screens name it (``live.assistant.fields.label``).
"""

import pydantic
from django.utils.translation import gettext_lazy as _
from live.assistant.fields import label
from live.ninja import NON_FIELD_ERRORS, field_message
from live.operations import Operation

DATUM_REFUSED = _("%(datum)s: %(reason)s")


def refused_fields(invalid: pydantic.ValidationError) -> dict[str, str]:
    """Why each datum ``invalid`` refuses, under its path (``lines.0.price``; ``__all__`` for the input as a whole), the
    first reason of each, as a route answers it."""
    fields: dict[str, str] = {}
    for error in invalid.errors():
        fields.setdefault(".".join(map(str, error["loc"])) or NON_FIELD_ERRORS, field_message(error))
    return fields


def refused_datum(op: Operation, invalid: pydantic.ValidationError) -> str:
    """The first datum of ``op``'s input that ``invalid`` refuses and why, the datum by the name its screens give it
    («Precio: Introduce un número entero.»); the reason alone when it refuses the input as a whole."""
    error = invalid.errors()[0]
    reason = field_message(error)
    name = next(iter(error["loc"]), None)
    field = op.input.model_fields.get(name) if isinstance(name, str) else None
    if field is None:
        return reason
    return str(DATUM_REFUSED) % {"datum": label(op, name, field.title), "reason": reason}
