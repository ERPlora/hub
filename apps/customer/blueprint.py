"""What of Customers travels in an export of the business (BASE-F35) besides the customers themselves: its active
groups, tags and custom fields, by their name, read with Customers' own lists and written with its own creates; and, in
a backup only, which of those groups and tags each card is in and what it keeps in those fields, by the card (its name,
phone, email and tax ID) and their name, written with the card's own changes. One whose card, group, tag or field the
business does not have is told and left out."""

from collections.abc import Callable

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from pydantic import ValidationError

from apps.customer.same_card import same_card
from base.blueprint.calls import Dataset, Loaded, by_name, call, count_of, ids_of, natural_key, pages, reason, remover
from base.blueprint.calls import rows_of, text_of

GROUP_FIELDS = ("name", "description", "color", "sort_order")
TAG_FIELDS = ("name", "color")
FIELD_FIELDS = ("name", "field_type", "options", "is_required", "sort_order")
ACTIVE = {"is_active": True}
VALUES = "customer.field_value.list"
VALUE_FIELDS = ("customer", "phone", "email", "tax_id", "field", "value")
MEMBERS = "customer.membership.list"
CARD_MISSING = _("its card is not there")
CARD_UNTOLD = _(
    "“%(name)s” is left out: several cards share this name, phone and email, and the file does not say whose it is"
)
FIELD_MISSING = _("the custom field “%(field)s” is not there")
#: What a card can be in: the list of them, the change that sets the card's whole selection, the ids of those it holds
#: on its detail, and what is told of one the business does not have.
JOINS = {
    "group": ("customer.group.list", "customer.customer.set_groups", "group_ids", _("the group “%(name)s” is not there")),
    "tag": ("customer.tag.list", "customer.customer.set_tags", "tag_ids", _("the tag “%(name)s” is not there")),
}


def _catalogue(entity: str, label, fields: tuple[str, ...], model: str) -> Dataset:
    listed = f"customer.{entity}.list"
    return Dataset(
        key=f"customer.{entity}",
        label=label,
        rows=rows_of(listed, fields, **ACTIVE),
        ids=ids_of(listed, **ACTIVE),
        count=count_of(listed, **ACTIVE),
        load=by_name(listed, f"customer.{entity}.create", fields),
        remove=remover(f"customer.{entity}.delete"),
        models=(model,),
    )


def _alike(name: str, phone: str, email: str) -> tuple[str, str, str]:
    return natural_key(name), phone.strip(), natural_key(email)


def _card_finder(ctx: OperationContext) -> Callable[[dict], list[str]]:
    """The ids of the business's live cards a row may speak of, by its name, phone, email and tax ID: none, one or, for
    a row of a backup made before the tax ID travelled, every card alike."""
    cards: dict[tuple[str, str, str], list[tuple[str, str]]] = {}
    for card in pages(ctx, "customer.customer.list"):
        cards.setdefault(_alike(card.name, card.phone or "", card.email or ""), []).append((card.id, card.tax_id))

    def find(row: dict) -> list[str]:
        alike = cards.get(_alike(text_of(row, "customer"), text_of(row, "phone"), text_of(row, "email")), [])
        if "tax_id" not in row:
            return [card for card, _tax_id in alike]
        card = same_card(alike, text_of(row, "tax_id"))
        return [] if card is None else [card]

    return find


def _pending(rows: list[dict], held: list[dict], cards_of: Callable, part: Callable, loaded: Loaded) -> list[tuple]:
    """Each card with its ``rows`` the business does not hold yet (``held``: the ones it does), those of a card it does
    not have by the card's name; ``part`` is what of its card a row speaks of. A row that may be of several cards is
    given to none: it is there already if one of them holds just that, and told if not."""
    existing = {(card, part(row)): text_of(row, "value") for row in held for card in cards_of(row)}
    by_card: dict[tuple, list[dict]] = {}
    for row in rows:
        cards = cards_of(row)
        holding = [existing[card, part(row)] for card in cards if (card, part(row)) in existing]
        if len(cards) > 1 and text_of(row, "value") not in holding:
            name = next((text_of(row, kind) for kind in ("group", "tag", "field") if kind in row), "")
            loaded.refuse(text_of(row, "customer"), str(CARD_UNTOLD) % {"name": name})
        elif holding:
            loaded.already += 1
        else:
            card = next(iter(cards), None)
            by_card.setdefault((card, "" if card else natural_key(text_of(row, "customer"))), []).append(row)
    return [(card, theirs) for (card, _name), theirs in by_card.items()]


def _value_part(row: dict) -> str:
    return natural_key(text_of(row, "field"))


def _set_values(ctx: OperationContext, loaded: Loaded, card, fields: dict, values: list[dict]) -> None:
    """The values of one card, in one change of it: one it refuses leaves all of them out, and is told once."""
    label = text_of(values[0], "customer")
    sent = []
    for row in values:
        field = fields.get(natural_key(text_of(row, "field")))
        if card is None or field is None:
            missing = CARD_MISSING if card is None else FIELD_MISSING
            loaded.refuse(label, str(missing) % {"field": text_of(row, "field")})
        else:
            sent.append({"field_id": field, "value": text_of(row, "value")})
    if not sent:
        return
    try:
        call(ctx, "customer.customer.update", id=card, field_values=sent)
    except (OperationError, ValidationError) as exc:
        loaded.failed += len(sent) - 1
        loaded.refuse(label, reason(exc))
        return
    loaded.created += [f"{card}:{value['field_id']}" for value in sent]


def _value_load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    fields = {natural_key(row.name): row.id for row in pages(ctx, "customer.field.list", **ACTIVE)}
    held = rows_of(VALUES, VALUE_FIELDS)(ctx)
    for card, values in _pending(rows, held, _card_finder(ctx), _value_part, loaded):
        _set_values(ctx, loaded, card, fields, values)


def _member_rows(ctx: OperationContext) -> list[dict]:
    """One row per group or tag a card is in."""
    return [
        {"customer": row.customer, "phone": row.phone or "", "email": row.email or "", "tax_id": row.tax_id, kind: name}
        for row in pages(ctx, MEMBERS)
        for kind, names in (("group", row.groups), ("tag", row.tags))
        for name in names
    ]


def _kind(row: dict) -> str:
    return "group" if text_of(row, "group") else "tag"


def _member_part(row: dict) -> tuple[str, str]:
    return _kind(row), natural_key(text_of(row, _kind(row)))


def _wanted(loaded: Loaded, card, catalogue: dict, members: list[dict]) -> dict[str, set]:
    """The ids of the groups and tags one card's rows name that the business has; each other one is told."""
    wanted: dict[str, set] = {kind: set() for kind in JOINS}
    for row in members:
        kind, name = _kind(row), text_of(row, _kind(row))
        found = catalogue[kind].get(natural_key(name))
        if card is None or found is None:
            missing = CARD_MISSING if card is None else JOINS[kind][3]
            loaded.refuse(text_of(row, "customer"), str(missing) % {"name": name})
        else:
            wanted[kind].add(found)
    return wanted


def _join(ctx: OperationContext, loaded: Loaded, card, wanted: dict[str, set], label: str) -> None:
    """The groups and tags of one card it is not in yet, each kind in one change that keeps those it is in: one it
    refuses leaves that kind out, and is told once."""
    held = call(ctx, "customer.customer.detail", id=card)
    for kind, ids in wanted.items():
        _, change, field, _ = JOINS[kind]
        current = set(getattr(held, field))
        new = ids - current
        if not new:
            continue
        try:
            call(ctx, change, id=card, **{field: sorted(current | new)})
        except (OperationError, ValidationError) as exc:
            loaded.failed += len(new) - 1
            loaded.refuse(label, reason(exc))
            continue
        loaded.created += [f"{card}:{pk}" for pk in new]


def _member_load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    catalogue = {kind: {natural_key(row.name): row.id for row in pages(ctx, join[0])} for kind, join in JOINS.items()}
    for card, members in _pending(rows, _member_rows(ctx), _card_finder(ctx), _member_part, loaded):
        wanted = _wanted(loaded, card, catalogue, members)
        if any(wanted.values()):
            _join(ctx, loaded, card, wanted, text_of(members[0], "customer"))


DATASETS = [
    _catalogue("group", _("Customer groups"), GROUP_FIELDS, "CustomerGroup"),
    _catalogue("tag", _("Customer tags"), TAG_FIELDS, "CustomerTag"),
    Dataset(
        key="customer.membership",
        label=_("Groups and tags of each customer"),
        rows=_member_rows,
        count=lambda ctx: len(_member_rows(ctx)),
        load=_member_load,
        personal=True,
        models=("Customer",),
    ),
    _catalogue("field", _("Custom fields"), FIELD_FIELDS, "CustomField"),
    Dataset(
        key="customer.field_value",
        label=_("Custom field values"),
        rows=rows_of(VALUES, VALUE_FIELDS),
        count=count_of(VALUES),
        load=_value_load,
        personal=True,
        models=("CustomFieldValue",),
    ),
]
