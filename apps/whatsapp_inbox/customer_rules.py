"""What the agent may do while it talks with a customer (WHATSAPP_INBOX-F19 to F25, F45): the operations it may use and,
of each, the data it takes, the data the server puts in and what of its result the model hears.

The limits are kept here and never asked of the model: an operation, a datum or a part of a result that is not named
does not exist for it, and whose record it is comes from the number that writes. A cancellation waits for the yes of
somebody of the team, and an order for the customer's."""

import json
from collections.abc import Collection, Iterator
from dataclasses import dataclass, field
from typing import Any, Literal

from live.assistant import SCREEN_NAMES, error_content

#: What the server puts in: the customer's card and the number they write from.
CARD, NUMBER = object(), object()
#: The datum the model adds to what waits for the customer's yes: the customer's own words.
THEIR_YES = "their_yes"
#: What an answer carries besides its data: how many rows there are and whether it was cut.
_ALWAYS = frozenset({"rows", "total", "cut"})

ONLY_THIS_CUSTOMER = "Not made: you only work for the customer of this conversation, never on what is another's."
NOT_TAKEN = "Not made: here it does not take %s. It takes: %s."
NO_CARD = "Not made: this customer has no card in the business yet, so there is nothing of theirs here."
WAITS_FOR_THE_TEAM = "It is not made at once: it waits for the yes of somebody of the team."
WAITS_FOR_THEM = (
    "The first time it saves nothing: it gives you the order with today's prices, for you to propose it. Once the "
    f"customer says yes to it, call it again with the same data and, in `{THEIR_YES}`, their words."
)
_THEIR_YES = {
    "type": "string",
    "description": "Only when they say yes to the order you proposed: the words of their new message that say it, copied "
    "as they wrote them. Empty to propose one.",
}


class Refused(Exception):
    """A call that is not made: ``content``, what the model hears."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.content = error_content(code, message)


@dataclass(frozen=True)
class Who:
    """The customer of the conversation: their number and their card, ``None`` while they have none."""

    phone: str
    card: str | None


@dataclass(frozen=True)
class Rule:
    app: str
    takes: tuple[str, ...]
    #: The data the model hears of its result, at any depth.
    tells: frozenset[str]
    pinned: dict[str, Any] = field(default_factory=dict)
    #: Data of an inner object it never takes.
    never: tuple[str, ...] = ()
    #: Whose yes it waits for.
    yes: Literal["", "team", "customer"] = ""
    #: The data that name a record and the read that says whose it is.
    whose: tuple[tuple[str, ...], str] | None = None
    #: Whether a customer with no card gets one with it: a first booking.
    opens_card: bool = False

    @property
    def needs_card(self) -> bool:
        return CARD in self.pinned.values()


_VISIT = frozenset(
    "id number start end duration_minutes status status_label services name price service_names total staff_name notes"
    " start_date_label start_time_label cancelled_at cancellation_reason".split()
)
_TABLE = frozenset(
    "id date time date_label time_label party_size guest_name table_label status notes cancellation_reason".split()
)
_ORDER = frozenset(
    "id number status created_at delivery_date note lines product_id boxes unit_price price_quantity discount amount"
    " base_amount tax_amount total_amount estimated name unit weighed box_weight".split()
)
_PRODUCT = frozenset(
    "last_order lines product_id boxes id number created_at name unit weighed box_weight price price_quantity discount"
    " tax_rate surcharge_rate last_boxes no_tax_rule".split()
)
_ON_HER_CARD = {"on_behalf_of_customer": True, "customer_id": CARD}

RULES: dict[str, Rule] = {
    "appointment.availability.slots": Rule(
        "appointment",
        ("date", "services", "service_ids", "staff", "staff_id"),
        frozenset({"date", "duration_minutes", "slots", "start", "end", "staff_ids"}),
        pinned={"for_customer": True},
    ),
    "appointment.appointment.list_for_customer": Rule(
        "appointment", ("upcoming", "limit", "offset"), _VISIT, pinned={"customer_id": CARD}
    ),
    "appointment.appointment.create": Rule(
        "appointment",
        ("services", "staff", "staff_id", "start", "notes"),
        _VISIT,
        pinned={"customer_id": CARD, "source": "whatsapp"},
        opens_card=True,
    ),
    "appointment.appointment.reschedule": Rule("appointment", ("id", "start"), _VISIT, pinned=_ON_HER_CARD),
    "appointment.appointment.cancel": Rule(
        "appointment",
        ("id", "reason"),
        _VISIT,
        pinned=_ON_HER_CARD,
        yes="team",
        whose=(("id",), "appointment.appointment.get"),
    ),
    "reservation.availability.day": Rule(
        "reservation", ("date",), frozenset("date today closed spans slots start end start_time end_time full in_hours".split())
    ),
    "reservation.availability.tables": Rule(
        "reservation", ("date", "time", "party_size"), frozenset({"zone_name", "capacity", "fits", "free"})
    ),
    "reservation.reservation.list": Rule(
        "reservation", ("upcoming", "limit", "offset"), _TABLE, pinned={"guest_phone": NUMBER}
    ),
    "reservation.reservation.create": Rule(
        "reservation",
        ("date", "time", "party_size", "guest_name", "zone", "notes"),
        _TABLE,
        pinned={"customer_id": CARD, "guest_phone": NUMBER, "source": "whatsapp"},
        opens_card=True,
    ),
    "reservation.reservation.update": Rule(
        "reservation", ("id", "date", "time", "party_size", "zone", "notes"), _TABLE, pinned={"on_behalf_of": CARD}
    ),
    "reservation.reservation.cancel": Rule(
        "reservation",
        ("id", "reason"),
        _TABLE,
        pinned={"on_behalf_of": CARD},
        yes="team",
        whose=(("id",), "reservation.reservation.get"),
    ),
    "reservation.waitlist.create": Rule(
        "reservation",
        ("date", "preferred_time", "party_size", "guest_name", "notes"),
        _TABLE | {"preferred_time"},
        pinned={"customer_id": CARD, "guest_phone": NUMBER},
        opens_card=True,
    ),
    "sales_order.order.usual": Rule("sales_order", (), _PRODUCT, pinned={"customer_id": CARD}),
    "sales_order.order.catalog": Rule(
        "sales_order", ("search", "limit", "offset"), _PRODUCT, pinned={"customer_id": CARD}
    ),
    "sales_order.order.list": Rule(
        "sales_order", ("status", "limit", "offset"), _ORDER, pinned={"customer_id": CARD}
    ),
    "sales_order.order.get": Rule(
        "sales_order", ("id", "number"), _ORDER, whose=(("id", "number"), "sales_order.order.get")
    ),
    "sales_order.order.create": Rule(
        "sales_order",
        ("lines", "delivery_date", "note"),
        _ORDER,
        pinned={"customer_id": CARD},
        never=("discount",),
        yes="customer",
    ),
}


def offered(active: Collection[str]) -> list[str]:
    """The operations of a business whose apps ``active`` are on."""
    return [name for name, rule in RULES.items() if rule.app in active]


def contract(name: str, written: dict) -> dict:
    """The ``written`` contract of ``name`` as it is here: only the data the model gives, and whose yes it waits for."""
    rule, schema = RULES[name], _without(written["input"], RULES[name].never)
    properties = {key: said for key, said in schema.get("properties", {}).items() if key in rule.takes}
    if rule.yes == "customer":
        properties[THEIR_YES] = _THEIR_YES
    waits = {"": "", "team": f" {WAITS_FOR_THE_TEAM}", "customer": f" {WAITS_FOR_THEM}"}[rule.yes]
    required = [key for key in schema.get("required", []) if key in properties]
    return {
        "kind": written["kind"],
        "description": f"{written['description']}{waits}",
        "input": {**schema, "properties": properties, "required": required},
    }


def filled(name: str, sent: dict, who: Who) -> dict:
    """``sent`` by the model with what the server puts in; ``Refused`` for a datum that is not taken here or that names
    another customer, and for what is of a card when they have none."""
    rule = RULES[name]
    if rule.needs_card and who.card is None:
        raise Refused("whatsapp_inbox.no_card", NO_CARD)
    fixed = {key: _of(value, who) for key, value in rule.pinned.items()}
    for key, value in rule.pinned.items():
        if value in (CARD, NUMBER) and sent.get(key) not in (None, "", fixed[key]):
            raise Refused("whatsapp_inbox.only_this_customer", ONLY_THIS_CUSTOMER)
    given = {key: value for key, value in sent.items() if key not in fixed}
    strange = [key for key in given if key not in rule.takes] + [key for key in _keys(given) if key in rule.never]
    if strange:
        raise Refused("whatsapp_inbox.datum_not_taken", NOT_TAKEN % (", ".join(strange), ", ".join(rule.takes)))
    return {**given, **fixed}


def told(name: str, content: str) -> str:
    """The result ``content`` of ``name`` with only what a customer may know."""
    tells = RULES[name].tells | _ALWAYS
    result = json.loads(content)
    names = {path: said for path, said in (result.pop(SCREEN_NAMES, None) or {}).items() if path.split(".")[-1] in tells}
    kept = _only(result, tells)
    return json.dumps({**kept, SCREEN_NAMES: names} if names else kept, ensure_ascii=False)


def _of(value: Any, who: Who) -> Any:
    if value is CARD:
        return who.card
    return who.phone if value is NUMBER else value


def _keys(value: Any) -> Iterator[str]:
    if isinstance(value, dict):
        for key, inner in value.items():
            yield key
            yield from _keys(inner)
    elif isinstance(value, list):
        for inner in value:
            yield from _keys(inner)


def _only(value: Any, tells: Collection[str]) -> Any:
    if isinstance(value, list):
        return [_only(one, tells) for one in value]
    if isinstance(value, dict):
        return {key: _only(inner, tells) for key, inner in value.items() if key in tells}
    return value


def _without(schema: Any, never: Collection[str]) -> Any:
    if isinstance(schema, list):
        return [_without(one, never) for one in schema]
    if isinstance(schema, dict):
        return {key: _without(inner, never) for key, inner in schema.items() if key not in never}
    return schema
