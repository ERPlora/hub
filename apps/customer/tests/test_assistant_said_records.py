"""A write of Customers that takes a card, a group, a tag or a custom field by the words a person said checks them,
before any card, with the read its card names them by: words several records fit, or none, draw no card and the model
asks which one, and the card it draws names the one found in full, «Luis» as «Luis Gómez» (BASE-F97)."""

import pytest

from apps.customer.models import Customer, CustomerGroup, CustomerTag, CustomField
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, card, ctx_for

pytestmark = HUB_DB

MODELS = {"group": CustomerGroup, "tag": CustomerTag, "field": CustomField}


@pytest.fixture
def records() -> dict:
    """Four cards («Luis Gómez», «Ana García», «Ana Pérez», «Pedro Ruiz»), one active group, tag and field each
    («Regulars», «Punctual», «Allergies») and two of each no longer active with the same name («Old»), which a write by
    that name cannot tell apart."""
    luis = card("Luis Gómez")
    card("Ana García")
    card("Ana Pérez")
    for kind, name in (("group", "Regulars"), ("tag", "Punctual"), ("field", "Allergies")):
        MODELS[kind].objects.create(name=name)
        for _ in range(2):
            MODELS[kind].objects.create(name="Old", is_active=False)
    return {"luis": str(luis.id), "pedro": str(card("Pedro Ruiz").id)}


def found_cases(pedro: str) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its record, and what its card says of it: the one it finds."""
    return [
        ("customer.customer.update", {"customer": "luis", "city": "Madrid"}, {"customer": "Luis Gómez"}),
        ("customer.customer.set_groups", {"customer": "luis"}, {"customer": "Luis Gómez"}),
        ("customer.customer.set_tags", {"customer": "luis"}, {"customer": "Luis Gómez"}),
        ("customer.customer.merge", {"customer": "luis", "absorbed_id": pedro}, {"customer": "Luis Gómez"}),
        ("customer.group.update", {"group": "regulars", "color": "#ff0000"}, {"group": "Regulars"}),
        ("customer.group.delete", {"group": "regulars"}, {"group": "Regulars"}),
        ("customer.tag.update", {"tag": "punctual", "color": "#ff0000"}, {"tag": "Punctual"}),
        ("customer.tag.delete", {"tag": "punctual"}, {"tag": "Punctual"}),
        ("customer.field.update", {"field": "allergies", "is_required": True}, {"field": "Allergies"}),
        ("customer.field.delete", {"field": "allergies"}, {"field": "Allergies"}),
    ]


#: What a person says of each write's record that several fit (two cards called Ana, two groups, tags or fields called
#: «Old» no longer active), and the refusal the model hears instead of a card.
SEVERAL = [
    ("customer.customer.update", {"customer": "Ana", "city": "Madrid"}, "customer.customer_ambiguous"),
    ("customer.customer.set_groups", {"customer": "Ana"}, "customer.customer_ambiguous"),
    ("customer.customer.set_tags", {"customer": "Ana"}, "customer.customer_ambiguous"),
    ("customer.customer.merge", {"customer": "Ana", "absorbed": "Pedro"}, "customer.customer_ambiguous"),
    ("customer.group.update", {"group": "old", "color": "#ff0000"}, "customer.group_ambiguous"),
    ("customer.group.delete", {"group": "old"}, "customer.group_ambiguous"),
    ("customer.tag.update", {"tag": "old", "color": "#ff0000"}, "customer.tag_ambiguous"),
    ("customer.tag.delete", {"tag": "old"}, "customer.tag_ambiguous"),
    ("customer.field.update", {"field": "old", "is_required": True}, "customer.field_ambiguous"),
    ("customer.field.delete", {"field": "old"}, "customer.field_ambiguous"),
]

#: What a person says of each write's record that none fits, and the refusal the model hears.
NONE = [
    ("customer.customer.update", {"customer": "Marta", "city": "Madrid"}, "customer.customer_unavailable"),
    ("customer.customer.set_groups", {"customer": "Marta"}, "customer.customer_unavailable"),
    ("customer.customer.set_tags", {"customer": "Marta"}, "customer.customer_unavailable"),
    ("customer.customer.merge", {"customer": "Marta", "absorbed": "Pedro"}, "customer.customer_unavailable"),
    ("customer.group.update", {"group": "Garden", "color": "#ff0000"}, "customer.group_unavailable"),
    ("customer.group.delete", {"group": "Garden"}, "customer.group_unavailable"),
    ("customer.tag.update", {"tag": "Garden", "color": "#ff0000"}, "customer.tag_unavailable"),
    ("customer.tag.delete", {"tag": "Garden"}, "customer.tag_unavailable"),
    ("customer.field.update", {"field": "Garden", "is_required": True}, "customer.field_unavailable"),
    ("customer.field.delete", {"field": "Garden"}, "customer.field_unavailable"),
]

#: The writes a manager approves for whoever lacks their permission (``approvals`` of the app), with what a person says
#: of their record that one fits, and what their card says of it.
APPROVABLE = [
    ("customer.customer.merge", {"customer": "luis", "absorbed": "pedro"}, {"customer": "Luis Gómez"}),
    ("customer.group.update", {"group": "regulars", "color": "#ff0000"}, {"group": "Regulars"}),
    ("customer.tag.update", {"tag": "punctual", "color": "#ff0000"}, {"tag": "Punctual"}),
    ("customer.field.update", {"field": "allergies", "is_required": True}, {"field": "Allergies"}),
    ("customer.field.delete", {"field": "allergies"}, {"field": "Allergies"}),
]


def confirmed(plan: dict) -> dict:
    """What the card drawn in ``plan`` says of each datum."""
    return {field["name"]: field["value"] for field in plan["confirm"]["fields"]}


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_card_of_words_one_record_fits_names_the_one_found(records, language):
    for write, arguments, expected in found_cases(records["pedro"]):
        plan = turn_as(ctx_for(language=language), call(write, arguments))
        assert plan["confirm"] is not None, (write, plan["executed"])
        said = confirmed(plan)
        assert {name: said.get(name) for name in expected} == expected, (write, language)


@pytest.mark.parametrize(("write", "arguments", "code"), SEVERAL, ids=[f"{w}-{c}" for w, _, c in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(records, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_no_record_fits_draw_no_card(records, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments", "expected"), APPROVABLE, ids=[w for w, _, _ in APPROVABLE])
def test_a_write_that_waits_for_an_approval_names_the_record_to_whoever_may_see_the_customers(
    records, write, arguments, expected
):
    """An employee sees the customers but may not merge them nor change groups, tags or fields: the card a manager
    approves is drawn for them, naming the record found."""
    plan = turn_as(ctx_for("hub_employee", language="es"), call(write, arguments))
    assert plan["confirm"]["operation"] == write, plan["executed"]
    said = confirmed(plan)
    assert {name: said.get(name) for name in expected} == expected


@pytest.mark.parametrize(("write", "arguments", "expected"), APPROVABLE, ids=[w for w, _, _ in APPROVABLE])
def test_a_write_that_waits_for_an_approval_names_nothing_to_whoever_may_not_see_the_customers(
    records, write, arguments, expected
):
    """The accountant sees no customer, group, tag or field: no card names one for them, and the model hears why."""
    plan = turn_as(ctx_for("hub_accountant", language="es"), call(write, arguments))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(done["outcome"], done["code"]) for done in plan["executed"]] == [("refused", "permission_denied")]
    for name in expected.values():
        assert name not in str(plan)


def test_the_yes_changes_no_card_when_the_words_fit_another_one_better_before_it(records):
    """«Luis» showed «Luis Gómez»; before the yes somebody makes a card called «Luis» (the exact name wins over one that
    holds it): the yes changes neither."""
    done = yes_to_its_card(
        ctx_for(language="es"),
        "customer.customer.update",
        {"customer": "Luis", "city": "Madrid"},
        meanwhile=lambda: card("Luis"),
    )
    assert done["executed"] == []
    assert list(Customer.objects.filter(name__startswith="Luis").values_list("city", flat=True)) == ["", ""]
