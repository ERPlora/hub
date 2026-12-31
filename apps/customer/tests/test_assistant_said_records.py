"""A write of Customers that takes a card, a group, a tag or a custom field by the words a person said checks them,
before any card, with the read its card names them by: words several records fit, or none, draw no card and the model
asks which one, and the card it draws names the one found in full, «Luis» as «Luis Gómez» (BASE-F97)."""

import pytest
from django.utils import timezone
from live.operations import get

from apps.customer.models import Customer, CustomerGroup, CustomerTag, CustomField
from base.permissions import permissions_of_role
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, card, ctx_for
from .test_assistant_card_records import an_order

pytestmark = HUB_DB

MODELS = {"group": CustomerGroup, "tag": CustomerTag, "field": CustomField}
A_MISSING_ID = "0192f0b2-3333-7000-8000-000000000003"
#: A visit another app notes in a card's activity.
A_VISIT = {"kind": "appointment.visit", "title": "Visit"}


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
    return {"luis": str(luis.id), "pedro": str(card("Pedro Ruiz").id), "order": str(an_order().id)}


def found_cases(luis: str, pedro: str, order: str) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its record, and what its card says of it: the one it finds."""
    return [
        ("customer.customer.delete", {"customer": "luis"}, {"customer": "Luis Gómez"}),
        ("customer.customer.erase", {"customer": "luis"}, {"customer": "Luis Gómez"}),
        ("customer.customer.merge", {"id": luis, "absorbed": "pedro"}, {"absorbed": "Pedro Ruiz"}),
        ("customer.note.add", {"customer": "luis", "content": "Window table"}, {"customer": "Luis Gómez"}),
        ("customer.activity.add", {"customer": "luis", **A_VISIT}, {"customer": "Luis Gómez"}),
        ("customer.consent.grant", {"customer": "luis", "channel": "email"}, {"customer": "Luis Gómez"}),
        ("customer.consent.withdraw", {"customer": "luis", "channel": "email"}, {"customer": "Luis Gómez"}),
        ("customer.order.link", {"order_id": order, "customer": "luis"}, {"customer": "Luis Gómez"}),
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
    ("customer.customer.delete", {"customer": "Ana"}, "customer.customer_ambiguous"),
    ("customer.customer.erase", {"customer": "Ana"}, "customer.customer_ambiguous"),
    ("customer.customer.merge", {"customer": "Luis", "absorbed": "Ana"}, "customer.customer_ambiguous"),
    ("customer.note.add", {"customer": "Ana", "content": "Window table"}, "customer.customer_ambiguous"),
    ("customer.activity.add", {"customer": "Ana", **A_VISIT}, "customer.customer_ambiguous"),
    ("customer.consent.grant", {"customer": "Ana", "channel": "email"}, "customer.customer_ambiguous"),
    ("customer.consent.withdraw", {"customer": "Ana", "channel": "email"}, "customer.customer_ambiguous"),
    ("customer.order.link", {"order_id": A_MISSING_ID, "customer": "Ana"}, "customer.customer_ambiguous"),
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
    ("customer.customer.delete", {"customer": "Marta"}, "customer.customer_unavailable"),
    ("customer.customer.erase", {"customer": "Marta"}, "customer.customer_unavailable"),
    ("customer.customer.merge", {"customer": "Luis", "absorbed": "Marta"}, "customer.customer_unavailable"),
    ("customer.note.add", {"customer": "Marta", "content": "Window table"}, "customer.customer_unavailable"),
    ("customer.activity.add", {"customer": "Marta", **A_VISIT}, "customer.customer_unavailable"),
    ("customer.consent.grant", {"customer": "Marta", "channel": "email"}, "customer.customer_unavailable"),
    ("customer.consent.withdraw", {"customer": "Marta", "channel": "email"}, "customer.customer_unavailable"),
    ("customer.order.link", {"order_id": A_MISSING_ID, "customer": "Marta"}, "customer.customer_unavailable"),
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
    for write, arguments, expected in found_cases(records["luis"], records["pedro"], records["order"]):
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


@pytest.mark.parametrize("write", ["customer.customer.delete", "customer.customer.erase"])
def test_a_card_already_deleted_by_its_id_still_draws_the_card_of_deleting_or_erasing_it(write):
    """Repeating either on a card already gone answers well, so its id is no refusal before the card."""
    gone = card("Luis Gómez", deleted_at=timezone.now())
    plan = turn_as(ctx_for(language="es"), call(write, {"id": str(gone.id)}))
    assert plan["confirm"]["operation"] == write, plan["executed"]


def test_putting_nobody_on_an_order_draws_its_card(records):
    """No customer said takes the customer off the order: nothing to find."""
    plan = turn_as(ctx_for(language="es"), call("customer.order.link", {"order_id": records["order"]}))
    assert plan["confirm"]["operation"] == "customer.order.link", plan["executed"]


def test_whoever_may_do_a_write_but_not_see_the_customers_still_gets_its_card(records):
    """The check asks for no more than its write: a role with every permission of the business but seeing the customers
    gets the card of each write it may do, naming what was found."""
    held = set(permissions_of_role("hub_admin")) - {"customer.view"}
    for write, arguments, expected in found_cases(records["luis"], records["pedro"], records["order"]):
        plan = turn_as(ctx_for(permissions=held, language="es"), call(write, arguments))
        assert plan["confirm"] is not None, (write, plan["executed"])
        said = confirmed(plan)
        assert {name: said.get(name) for name in expected} == expected, write


def test_whoever_holds_only_the_permission_of_a_write_gets_its_card_naming_what_was_found(records):
    """The check and the card read the record with what the write asks for: a role that holds only that permission (and
    the Home every person has) gets the card, and it names the record found, never the words said."""
    for write, arguments, expected in found_cases(records["luis"], records["pedro"], records["order"]):
        held = {get(write).permission, "base.view_home"}
        plan = turn_as(ctx_for(permissions=held, language="es"), call(write, arguments))
        assert plan["confirm"] is not None, (write, plan["executed"])
        said = confirmed(plan)
        assert {name: said.get(name) for name in expected} == expected, write
