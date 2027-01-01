"""What the card of a write says of a datum beyond its value, as the datum's screen says it: each datum as the write
takes it (``as_taken``), never one of our ids nor the words of a record beside the id the write takes it by, a value
that means there is no limit (``NO_LIMIT``), a figure with decimals as the person's language writes it, a price with
the unit it is for (``PER_UNIT``), a colour beside its swatch (``COLOUR``) and none for a value that stands for nothing
said (``NOT_SAID``). The marks are declared on the datum's schema, as its other marks are
(``base.schemas.assistant.no_limit``, ``per_unit``, ``colour`` and ``not_said``)."""

import re
from decimal import Decimal, InvalidOperation
from functools import cache
from typing import Annotated, Any

from babel.numbers import format_decimal
from django.utils import translation
from django.utils.translation import pgettext
from live import assistant as shared
from live.assistant import CHOICE
from live.context import OperationContext
from live.operations import Operation, registry
from pydantic import Field, TypeAdapter, ValidationError
from pydantic.fields import FieldInfo

from base.business import babel_locale

from . import card_reads

#: The mark of a whole number one of whose values means there is no limit (``{"no_limit": 0}``, a maximum of 0): the
#: card says «No limit» for it, never the figure.
NO_LIMIT = "no_limit"

#: The mark of an amount that is a price for a unit (``{"per_unit": {"units": [...], "quantity": ..., "each": ...}}``):
#: the data of its own object that name the unit, the first one sent; the datum that says how many of it; and the unit
#: that is just «each one». The card names it «Price per kg» or «Price per 100 g», as the till writes «45,00 € / kg».
#: On a change of a record, its ``read`` answers those data of the record: what the change does not send is the
#: record's (``with_units``).
PER_UNIT = "per_unit"

#: The mark of a whole number one of whose values stands for nothing said (``{"not_said": 0}``, guests expected 0): the
#: card leaves it out, as a datum not sent.
NOT_SAID = "not_said"

#: The mark of a text that is a colour as ``#RRGGBB`` (``{"colour": True}``): the card marks the datum so (``colour``)
#: and the chat paints its swatch beside the code, as the form that asks for it does.
COLOUR = "colour"
_HEX_COLOUR = re.compile(r"#[0-9A-Fa-f]{6}")


def as_taken(op: Operation, arguments: dict) -> dict:
    """``arguments`` as ``op`` takes them, datum by datum: each one validated by its field and written as JSON writes it
    (a figure the model sent as a text is the number the write takes), or as sent when its field refuses it."""
    takers = _takers(op.input)
    return {key: _taken(takers.get(key), value) for key, value in arguments.items()}


def taker(op: Operation, name: str) -> TypeAdapter | None:
    """What validates the datum ``name`` of ``op`` as the write does, or ``None`` when it takes no such datum."""
    return _takers(op.input).get(name)


@cache
def _takers(model: type) -> dict[str, TypeAdapter]:
    return {info.alias or name: _taker(info) for name, info in model.model_fields.items()}


def _taker(info: FieldInfo) -> TypeAdapter:
    """What validates a datum as its field does: its type with its constraints and validators, and the tag of its union."""
    tagged = [Field(discriminator=info.discriminator)] if info.discriminator is not None else []
    annotations = [*info.metadata, *tagged]
    return TypeAdapter(Annotated[info.annotation, *annotations] if annotations else info.annotation)


def _taken(taker: TypeAdapter | None, value: Any) -> Any:
    if taker is None:
        return value
    try:
        return taker.dump_python(taker.validate_python(value), mode="json", by_alias=True, exclude_unset=True)
    except ValidationError:
        return value


def with_units(op: Operation, data: dict, ctx: OperationContext | None) -> dict:
    """``data`` with the data that say the unit of a price it sends (``PER_UNIT``) and does not send them, as the record
    it changes has them: its mark's ``read``, run as ``ctx``'s person with the write's own data, as its check is. A new
    price alone of prawns sold by the kilo is per kg. Without a person at hand (an automation's card reads nothing for
    somebody else), or with a read that fails (not there, not theirs to read), ``data`` as it is."""
    if ctx is None:
        return data
    schema = shared.input_schema(op)
    props, defs = schema.get("properties", {}), schema.get("$defs", {})
    missing: dict[str, set[str]] = {}
    for name, prop in props.items():
        per = shared.resolved(prop, defs).get(PER_UNIT)
        if data.get(name) is not None and isinstance(per, dict) and per.get("read"):
            unsent = {datum for datum in (*per["units"], per["quantity"]) if datum and data.get(datum) in (None, "")}
            missing.setdefault(per["read"], set()).update(unsent)
    had = [_record_data(ctx, op, read, data, wanted) for read, wanted in missing.items() if wanted]
    return data | {key: value for record in had for key, value in record.items()}


def _record_data(ctx: OperationContext, op: Operation, name: str, data: dict, wanted: set[str]) -> dict:
    """The ``wanted`` data of the record the read ``name`` answers for the write ``op``'s own ``data``; none when it
    fails."""
    read = registry.get(name)
    if read is None:
        return {}
    failure, answer = card_reads.run(ctx, op, read, {key: value for key, value in data.items() if key in read.input.model_fields})
    if failure is not None:
        return {}
    said = answer.model_dump(mode="json")
    return {datum: said[datum] for datum in wanted if datum in said}


def marked(op: Operation, fields: list[dict], data: dict, language: str) -> list[dict]:
    """The ``fields`` of the card of ``op`` as their screens say them: none that is one of our ids (a record the card
    could not name) nor the words of a record the write takes by its id beside them, a value that means no limit in
    words and a price with its unit. ``data``: what the write takes."""
    schema = shared.input_schema(op)
    props, defs = schema.get("properties", {}), schema.get("$defs", {})
    beside_their_id = _said_beside_their_id(props, set(schema.get("required", [])), data)
    with translation.override(language):
        return [
            _said(field, prop, data, language)
            for field in fields
            if not (field["kind"] == "text" and shared.is_uuid(field["value"]))
            and field["name"] not in beside_their_id
            and not _stands_for_nothing(field, prop := shared.resolved(props.get(field["name"], {}), defs))
        ]


def _said_beside_their_id(props: dict, required: set[str], data: dict) -> set[str]:
    """The data that say in words the record another datum of the write takes by its id — the one their ``name_of``
    mark names, else ``<datum>_id`` —, when that id came: the write takes the record by it and leaves the words aside,
    so the card names it once. Not words the write needs (required), nor those it takes over the id, whose own mark
    leaves it unread beside them (``unless``)."""
    left = set()
    for name, prop in props.items():
        of = prop.get(shared.NAME_OF) or f"{name}_id"
        if of not in props or {name, of} & required or data.get(of) in (None, ""):
            continue
        if name not in (shared.refers_of(props[of]) or {}).get("unless", ()):
            left.add(name)
    return left


def _stands_for_nothing(field: dict, prop: dict) -> bool:
    return NOT_SAID in prop and type(field["value"]) is int and field["value"] == prop[NOT_SAID]


def _said(field: dict, prop: dict, data: dict, language: str) -> dict:
    if prop.get(COLOUR) is True and field["kind"] == "text" and _HEX_COLOUR.fullmatch(str(field["value"])):
        return {**field, COLOUR: True}
    if NO_LIMIT in prop and type(field["value"]) is int and field["value"] == prop[NO_LIMIT]:
        return {**field, "kind": "text", "value": pgettext("base", "No limit"), CHOICE: True}
    if field["kind"] == "text" and _takes_a_fraction(prop) and _is_figure(field["value"]):
        # A figure says nothing of which datum it is: marked as a value of a closed list is, the screen names it.
        return {**field, "value": _number(Decimal(str(field["value"])), language), CHOICE: True}
    per = prop.get(PER_UNIT)
    unit = _unit(per, data, language) if field["kind"] == "money" and isinstance(per, dict) else None
    if unit is None:
        return field
    return {**field, "label": pgettext("base", "%(datum)s per %(unit)s") % {"datum": field["label"], "unit": unit}, "titled": True}


#: A figure as JSON and the text of a decimal write one («5.2», «-1.250»), as the write takes it.
_FIGURE = re.compile(r"-?\d+(?:\.\d+)?")


def _takes_a_fraction(prop: dict) -> bool:
    """Whether a datum takes a number that may carry decimals (a quantity, a percentage, a coordinate): a ``number``,
    or the number branch of a decimal; never a whole number, nor a text that looks like one (a phone, a postal code)."""
    return any(branch.get("type") == "number" for branch in prop.get("anyOf", []) or [prop])


def _is_figure(value: Any) -> bool:
    if isinstance(value, bool):
        return False
    return isinstance(value, int | float) or (isinstance(value, str) and _FIGURE.fullmatch(value) is not None)


def _number(value: Decimal, language: str) -> str:
    """``value`` as the screens write a quantity in ``language`` («5,2», «1.500,25»; «1,500.25» in English): every
    decimal it carries and none it does not need."""
    return format_decimal(value, locale=babel_locale(language), decimal_quantization=False)


def _unit(per: dict, data: dict, language: str) -> str | None:
    """The unit a price is for, as the till writes it («kg», «100 g»), or ``None`` when it is for each one."""
    unit = next((data[name] for name in per.get("units", ()) if isinstance(data.get(name), str) and data[name]), None)
    quantity = _quantity(data.get(per.get("quantity", "")))
    if unit is None or (unit == per.get("each") and quantity == 1):
        return None
    return unit if quantity == 1 else f"{_number(quantity, language)} {unit}"


def _quantity(value: Any) -> Decimal:
    """How many units a price is for: one unless the write takes another."""
    try:
        quantity = Decimal(str(value)) if value not in (None, "") else Decimal(1)
    except InvalidOperation:
        return Decimal(1)
    return quantity if quantity.is_finite() and quantity > 0 else Decimal(1)
