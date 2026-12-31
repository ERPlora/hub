"""What the assistant's card says of the custom fields a change sets (``ai={"summary": said_values}``): each by its name
and its value as the record shows it — a yes or no in the person's language, a day as the card writes one, a number with
the language's decimal mark, a field left empty by a dash —, never the code the write takes («true», «2027-01-02»)."""

from babel.numbers import get_decimal_symbol
from django.utils import translation
from django.utils.translation import pgettext
from live import assistant as shared
from live.assistant import NAMED
from live.context import OperationContext
from live.operations import get

from base.assistant.cards import moment
from base.business import babel_locale
from base.models.custom_fields import CustomField
from base.services.custom_values import BOOLEANS, problem_of

#: The read that names a custom field on the card, which also says its type.
FIELD = "base.record_field.detail"
#: How the card says a datum left empty (@erplora/ui ``fieldText``).
EMPTY = "—"


def _value(ctx: OperationContext, field_id: str, value: str) -> str:
    """``value`` as the card of the field ``field_id`` shows it; as written when the write refuses it or keeps it as
    text, or when the field cannot be read."""
    if value == "":
        return EMPTY
    failure, field = shared.run(ctx, get(FIELD), {"id": field_id})
    if failure is not None:
        return value
    if field.field_type == "date":
        return moment(value, "date", translation.get_language() or "en") or value
    return in_words(field, value)


def in_words(field: CustomField, value: str) -> str:
    """``value`` of ``field`` in the person's language: a yes or no in words and a number with its decimal mark; anything
    else as it is kept, a day included."""
    if field.field_type == "boolean" and value.lower() in BOOLEANS:
        yes = BOOLEANS[value.lower()] == "true"
        return pgettext("custom field value", "Yes") if yes else pgettext("custom field value", "No")
    if field.field_type == "number" and problem_of(field, value) is None:
        return value.replace(".", get_decimal_symbol(babel_locale(translation.get_language() or "en")))
    return value


def said_values(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card's ``field_values`` with each value in words, when the card says them one by one (``NAMED``: each field
    by its name); counted, as they came."""
    return [
        {**field, "value": [_line(ctx, sent, said) for sent, said in zip(arguments["field_values"], field["value"], strict=True)]}
        if field["name"] == "field_values" and field.get(NAMED)
        else field
        for field in fields
    ]


def _line(ctx: OperationContext, sent: dict, said: dict) -> dict:
    return {**said, "value": _value(ctx, sent["field_id"], sent.get("value", ""))}
