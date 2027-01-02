"""A write of Tips that takes a rule, a sale, a payment method or a tip by the words a person said shows on its card the
one it found, never only those words: «borra la regla bote de sala» says «Bote de sala», «con tarjeta» says «Tarjeta».
The card reads each of them as the write will find it, and the write checks it with that same read before any card:
words several fit, or none, draw no card and the model asks which one; and the yes holds only for what the card showed
(hub#3364, TIP-F03, TIP-F04, TIP-F06, TIP-F08, TIP-F09, BASE-F97)."""


import pytest
from live.operations import get, registry

from apps.tip.schemas.split import PoolRoleIn, TipOutIn
from base import cards

from .conftest import CARD, HUB_DB, add_tip, charge, ctx_for, run, void

pytestmark = HUB_DB

NOBODY_S_SALE = "20991231-0042"


@pytest.fixture
def floor(coffee):
    """The rule «Floor pool» of the waiters, the role «Kitchen», two sales charged by card with a 2 € tip each, a third
    one whose tip was recorded twice, a fourth whose tip is voided, a voided sale, and two payment methods of another
    type («Bizum», «PayPal»)."""
    waiter = run("staff.role.create", {"name": "Waiter"})
    run("staff.role.create", {"name": "Kitchen"})
    rule = run("tip.rule.create", {"name": "Floor pool", "roles": [{"role_id": str(waiter.id)}]})
    first, second, twice, tip_voided, voided = (charge(payments=CARD) for _ in range(5))
    tips = {sale.number: add_tip(200, sale_id=str(sale.id)) for sale in (first, second)}
    for _ in range(2):
        add_tip(100, sale_id=str(twice.id))
    run("tip.tip.void", {"id": str(add_tip(200, sale_id=str(tip_voided.id)).id), "reason": "Wrong sale"})
    void(voided)
    for name in ("Bizum", "PayPal"):
        run("sale.payment_method.create", {"name": name, "type": "other"})
    return {
        "rule": rule,
        "sale": first,
        "tip": tips[first.number],
        "twice": twice.number,
        "tip_voided": tip_voided.number,
        "voided": voided.number,
    }


def found_cases(floor: dict) -> list[tuple[str, dict, dict, object]]:
    """Each write with what a person says of its records, what its card says of each (by language where the screens
    name it in the person's language) and the record it reads to say it."""
    sale, tip, rule = floor["sale"], floor["tip"], floor["rule"]
    adjusted = {"sale": sale.number, "amount": 300, "reason": "It was 3 €"}
    return [
        ("tip.rule.update", {"rule": "floor POOL", "split_by": "equal"}, {"rule": "Floor pool"}, rule.id),
        ("tip.rule.delete", {"rule": "floor POOL"}, {"rule": "Floor pool"}, rule.id),
        ("tip.tip.add", {"sale": sale.number, "method": "visa", "amount": 150}, {"sale": sale.number}, sale.id),
        ("tip.tip.update", adjusted, {"sale": sale.number}, tip.id),
        ("tip.tip.void", {"sale": sale.number, "reason": "Wrong sale"}, {"sale": sale.number}, tip.id),
    ]


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(floor):
    """«floor POOL» is «Floor pool», a sale's number is that sale, the tip of a sale is its active tip: read, in Spanish
    and in English, never only the words."""
    run("sale.payment_method.create", {"name": "Visa", "type": "card"})
    for write, arguments, expected, _record in found_cases(floor):
        for language in ("es", "en"):
            said = card_of(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


@pytest.mark.parametrize(("language", "method"), [("es", "Tarjeta"), ("en", "Card")])
def test_a_payment_method_said_by_its_type_is_named_as_the_screens_name_it(floor, language, method):
    said = card_of("tip.tip.add", {"sale": floor["sale"].number, "method": "card", "amount": 150}, language)
    assert said["method"] == method


#: What a person says of each write's records that several of them fit (two tips of one sale, two payment methods of
#: the type «other»), and the refusal the model hears instead of a card. A rule's name and a sale's number belong to
#: one record each.
SEVERAL = [
    ("tip.tip.add", {"sale": "{sale}", "method": "other", "amount": 150}, "sale.payment_method_ambiguous"),
    ("tip.tip.update", {"sale": "{twice}", "amount": 300, "reason": "It was 3 €"}, "tip.tip_ambiguous"),
    ("tip.tip.void", {"sale": "{twice}", "reason": "Wrong sale"}, "tip.tip_ambiguous"),
]

#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("tip.rule.update", {"rule": "Bar pool", "split_by": "equal"}, "tip.rule_not_found"),
    ("tip.rule.delete", {"rule": "Bar pool"}, "tip.rule_not_found"),
    ("tip.tip.add", {"sale": NOBODY_S_SALE, "method": "card", "amount": 150}, "tip.sale_not_found"),
    ("tip.tip.add", {"sale": "{voided}", "method": "card", "amount": 150}, "tip.sale_voided"),
    ("tip.tip.add", {"sale": "{sale}", "method": "bitcoin", "amount": 150}, "sale.payment_method_not_available"),
    ("tip.tip.update", {"sale": NOBODY_S_SALE, "amount": 300, "reason": "It was 3 €"}, "tip.tip_not_found"),
    ("tip.tip.void", {"sale": NOBODY_S_SALE, "reason": "Wrong sale"}, "tip.tip_not_found"),
    ("tip.rule.create", {"name": "Bar pool", "roles": [{"role": "Chef"}]}, "invalid_payload"),
    (
        "tip.rule.update",
        {"rule": "Floor pool", "tip_outs": [{"from_role": "Waiter", "to_role": "Chef", "percent": "2"}]},
        "invalid_payload",
    ),
]


def said_of(floor: dict, arguments: dict) -> dict:
    numbers = {key: floor[key] for key in ("twice", "tip_voided", "voided")} | {"sale": floor["sale"].number}
    return {name: value.format(**numbers) if isinstance(value, str) else value for name, value in arguments.items()}


#: A tip each change of a tip finds but will refuse after the yes: voided already, or of a day already distributed.
CHANGES = [
    ("tip.tip.update", {"sale": "{tip_voided}", "amount": 300, "reason": "Again"}),
    ("tip.tip.void", {"sale": "{tip_voided}", "reason": "Again"}),
]


def test_the_words_beside_the_id_a_write_takes_its_record_by_are_neither_read_nor_shown():
    """A rule's name, a sale's number and a payment method's name beside the id the write takes the record by: the card
    leaves them unread, as the write does."""
    writes = [op for name, op in registry.items() if name.startswith("tip.") and op.kind == "command"]
    marked = {
        (op.name, datum): set(field.json_schema_extra["refers"].get("unless", ()))
        for op in writes
        for datum, field in op.input.model_fields.items()
        if isinstance(field.json_schema_extra, dict) and field.json_schema_extra.get("refers", {}).get("as_said")
    }
    assert marked == {
        ("tip.rule.update", "rule"): {"id"},
        ("tip.rule.delete", "rule"): {"id"},
        ("tip.tip.add", "sale"): {"sale_id"},
        ("tip.tip.add", "method"): {"method_id"},
        ("tip.tip.update", "sale"): {"id"},
        ("tip.tip.void", "sale"): {"id"},
    }


def test_the_roles_beside_their_id_on_the_lines_of_a_rule_are_neither_read_nor_shown():
    """A role's name beside its id, on a line of the pool or of a tip-out: the rule takes the id, and the card leaves the
    words unread."""
    marked = {
        (line.__name__, datum): set(field.json_schema_extra["refers"].get("unless", ()))
        for line in (PoolRoleIn, TipOutIn)
        for datum, field in line.model_fields.items()
        if isinstance(field.json_schema_extra, dict) and field.json_schema_extra.get("refers", {}).get("as_said")
    }
    assert marked == {
        ("PoolRoleIn", "role"): {"role_id"},
        ("TipOutIn", "from_role"): {"from_role_id"},
        ("TipOutIn", "to_role"): {"to_role_id"},
    }


#: The lines of a rule as a person says them: the waiters in the pool, and 2 % of what they sell to the kitchen.
LINES = {
    "roles": [{"role": "waiter", "points": "1"}],
    "tip_outs": [{"from_role": "WAITER", "to_role": "kitchen", "percent": "2"}],
}


@pytest.mark.parametrize(("write", "rule"), [("tip.rule.create", {"name": "Bar pool"}), ("tip.rule.update", {"rule": "Floor pool"})])
def test_the_roles_of_the_lines_of_a_rule_are_said_as_the_rule_finds_them(floor, write, rule):
    """«waiter» is «Waiter» and «kitchen» is «Kitchen», in the pool and in the tip-out, never the words said."""
    said = card_of(write, {**rule, **LINES}, "en")
    pool, tip_outs = str(said["roles"]), str(said["tip_outs"])
    assert ("Waiter" in pool, "Waiter" in tip_outs, "Kitchen" in tip_outs) == (True, True, True), (pool, tip_outs)
    assert not any(word in pool + tip_outs for word in ("waiter", "WAITER", "kitchen")), (pool, tip_outs)


