"""A write of Services that takes a service, a category, a voucher or a professional by the words a person said shows on
its card the one it found, never only those words: «archive the haircut» says «Service: Haircut (short)» when that is
the one. The card reads each of them as the write will find it, and the write checks them with that same read before
any card: words several fit, or none, draw no card and the model asks which one; and the yes holds only for what the
card showed (hub#3364, SERVICE-F02 to F08, F12, F13, F14, F21, F31, F34, BASE-F97)."""

import pytest
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get

from apps.service.models.catalog import Category
from apps.service.tests.conftest import (
    HUB_DB, ctx_for, make_category, make_customer, make_grant, make_member, make_package, make_service,
)
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB


@pytest.fixture
def salon():
    """Two colour services and a short haircut on offer, an archived perm; the Nails category and two of hair; Raquel and
    two Sonias; a massage voucher, one no longer sold and two of manicures; a voucher Lucía bought; two Anas."""
    cut = make_service("Haircut (short)")
    make_service("Colour roots")
    make_service("Colour full head")
    make_service("Perm", is_active=False)
    make_category("Nails")
    make_category("Hair up")
    make_category("Hair down")
    make_member("Raquel", "Gómez")
    make_member("Sonia", "Ruiz")
    make_member("Sonia", "Vidal")
    massage = make_package("Bono 5 masajes", services=[cut])
    make_package("Bono láser", is_active=False)
    make_package("Bono 5 manicuras")
    make_package("Bono 10 manicuras")
    make_customer("Ana García")
    make_customer("Ana Pérez")
    return {"grant": make_grant(massage, make_customer("Lucía Pérez"))}


def found_cases(grant) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds."""
    return [
        ("service.service.archive", {"service": "haircut"}, {"service": "Haircut (short)"}),
        ("service.service.restore", {"service": "per"}, {"service": "Perm"}),
        ("service.service.set_image", {"service": "haircut", "image": ""}, {"service": "Haircut (short)"}),
        (
            "service.service.update",
            {"service": "haircut", "price": 1500, "category": "nail"},
            {"service": "Haircut (short)", "category": "Nails"},
        ),
        ("service.service.create", {"name": "Gel nails", "price": 2000, "category": "nail"}, {"category": "Nails"}),
        ("service.category.create", {"name": "Updo", "parent": "nail"}, {"parent": "Nails"}),
        ("service.category.update", {"category": "nail", "parent": "hair up"}, {"category": "Nails", "parent": "Hair up"}),
        ("service.category.delete", {"category": "nail"}, {"category": "Nails"}),
        ("service.package.update", {"package": "masajes", "fixed_price": 22000}, {"package": "Bono 5 masajes"}),
        ("service.package.delete", {"package": "masajes"}, {"package": "Bono 5 masajes"}),
        (
            "service.assignment.assign",
            {"service": "haircut", "member": "raquel"},
            {"service": "Haircut (short)", "member": "Raquel Gómez"},
        ),
        (
            "service.grant.redeem",
            {"id": str(grant.pk), "service": "haircut", "member": "raquel"},
            {"service": "Haircut (short)", "member": "Raquel Gómez"},
        ),
        (
            "service.grant.create",
            {"package": "masajes", "customer": "lucía"},
            {"package": "Bono 5 masajes", "customer": "Lucía Pérez"},
        ),
        (
            "service.service.bulk_create",
            {"services": [{"name": "Gel nails", "price": 2000, "category": "nail"}, {"name": "Updo", "price": 3000}]},
            {"category": ["Nails"]},
        ),
        (
            "service.package.create",
            {"name": "Bono cortes", "items": [{"service": "haircut", "sessions": 5}]},
            {"items": [{"service": "Haircut (short)", "sessions": 5}]},
        ),
    ]


#: What a person says of each write's records that several of them fit, and the refusal the model hears instead.
SEVERAL = [
    ("service.service.archive", {"service": "colour"}, "service.service_ambiguous"),
    ("service.service.set_image", {"service": "colour", "image": ""}, "service.service_ambiguous"),
    ("service.service.update", {"service": "colour", "price": 1500}, "service.service_ambiguous"),
    ("service.service.update", {"service": "haircut", "category": "hair"}, "service.category_ambiguous"),
    ("service.service.create", {"name": "Gel nails", "price": 2000, "category": "hair"}, "service.category_ambiguous"),
    ("service.category.create", {"name": "Updo", "parent": "hair"}, "service.category_ambiguous"),
    ("service.category.update", {"category": "hair", "name": "Hair"}, "service.category_ambiguous"),
    ("service.category.update", {"category": "nail", "parent": "hair"}, "service.category_ambiguous"),
    ("service.category.delete", {"category": "hair"}, "service.category_ambiguous"),
    ("service.package.update", {"package": "manicuras", "fixed_price": 9000}, "service.package_ambiguous"),
    ("service.package.delete", {"package": "manicuras"}, "service.package_ambiguous"),
    ("service.package.create", {"name": "Bono color", "items": [{"service": "colour"}]}, "service.service_ambiguous"),
    (
        "service.service.bulk_create",
        {"services": [{"name": "Gel nails", "price": 2000}, {"name": "Updo", "price": 3000, "category": "hair"}]},
        "service.category_ambiguous",
    ),
    ("service.assignment.assign", {"service": "colour", "member": "raquel"}, "service.service_ambiguous"),
    ("service.assignment.assign", {"service": "haircut", "member": "sonia"}, "staff.ambiguous_member"),
    ("service.grant.create", {"package": "manicuras", "customer": "Lucía"}, "service.package_ambiguous"),
    ("service.grant.create", {"package": "masajes", "customer": "Ana"}, "customer.customer_ambiguous"),
]

#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("service.service.archive", {"service": "Make-up"}, "service.service_not_found"),
    ("service.service.restore", {"service": "colour roots"}, "service.service_not_found"),
    ("service.service.create", {"name": "Gel nails", "price": 2000, "category": "Make-up"}, "service.category_not_found"),
    ("service.category.create", {"name": "Updo", "parent": "Make-up"}, "service.category_not_found"),
    ("service.category.delete", {"category": "Make-up"}, "service.category_not_found"),
    ("service.package.delete", {"package": "Bono pestañas"}, "service.package_not_found"),
    ("service.package.create", {"name": "Bono permanente", "items": [{"service": "perm"}]}, "service.service_not_found"),
    (
        "service.service.bulk_create",
        {"services": [{"name": "Updo", "price": 3000, "category": "Make-up"}]},
        "service.category_not_found",
    ),
    ("service.assignment.assign", {"service": "haircut", "member": "Marta"}, "not_found"),
    ("service.grant.create", {"package": "láser", "customer": "Lucía"}, "service.package_not_found"),
    ("service.grant.create", {"package": "masajes", "customer": "Marta"}, "customer.customer_unavailable"),
]


def shown(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(salon):
    """«haircut» is «Haircut (short)», «raquel» is «Raquel Gómez»: in Spanish and in English, never the words said."""
    for write, arguments, expected in found_cases(salon["grant"]):
        for language in ("es", "en"):
            said = shown(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


@pytest.mark.parametrize(("write", "arguments", "code"), SEVERAL, ids=[f"{w}-{c}" for w, _, c in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(salon, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[f"{w}-{c}" for w, _, c in NONE])
def test_words_no_record_fits_draw_no_card(salon, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize(("write", "arguments"), [
    ("service.service.create", {"name": "Gel nails", "price": 2000}),
    ("service.category.create", {"name": "Updo"}),
    ("service.service.update", {"service": "haircut", "category_id": None}),
    ("service.service.bulk_create", {"services": [{"name": "Gel nails", "price": 2000}]}),
])
def test_with_nothing_said_of_what_may_be_left_out_the_card_is_drawn(salon, write, arguments):
    """Positive control of the checks of what a write may go without: none said, nothing to find, and the card."""
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    assert plan["confirm"]["operation"] == write


def test_a_session_spent_with_no_service_nor_professional_said_draws_its_card(salon):
    plan = turn_as(ctx_for(language="es"), call("service.grant.redeem", {"id": str(salon["grant"].pk)}))
    assert plan["confirm"]["operation"] == "service.grant.redeem"


def test_a_session_spent_by_a_professional_several_fit_draws_no_card(salon):
    plan = turn_as(ctx_for(language="es"), call("service.grant.redeem", {"id": str(salon["grant"].pk), "member": "sonia"}))
    no_card_but_the_model_hears(plan, "staff.ambiguous_member")


def test_the_yes_deletes_nothing_when_another_category_fits_the_words_better_before_it():
    """«Nail» showed «Nails art»; before the yes somebody makes a category called «Nail» (the same name wins over one
    that holds it): the yes deletes neither, and the card it shows now names the new one."""
    first = make_category("Nails art")
    made = []
    done = yes_to_its_card(
        ctx_for(language="es"), "service.category.delete", {"category": "Nail"},
        meanwhile=lambda: made.append(make_category("Nail")),
    )
    assert done["executed"] == []
    assert [(field["name"], field["value"]) for field in done["confirm"]["fields"]] == [("category", "Nail")]
    assert Category.objects.filter(pk__in=[first.pk, made[0].pk], is_deleted=False).count() == 2


def test_the_yes_deletes_the_category_its_card_showed():
    """Positive control: nothing changed between the card and the yes."""
    category = make_category("Nails art")
    done = yes_to_its_card(ctx_for(language="es"), "service.category.delete", {"category": "Nail"})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert Category.objects.get(pk=category.pk).is_deleted


#: Writes whose check asks only the permission the write asks: whoever holds it, and no other of Services nor any of
#: Customers, gets the card.
BY_THEIR_OWN_PERMISSION = [
    ("service.service.restore", {"service": "perm"}, "service.change_service"),
    ("service.service.bulk_create", {"services": [{"name": "Gel nails", "price": 2000, "category": "nail"}]}, (
        "service.change_service"
    )),
    ("service.package.create", {"name": "Bono cortes", "items": [{"service": "haircut"}]}, "service.add_package"),
    ("service.grant.create", {"package": "masajes", "customer": "lucía"}, "service.grant_package"),
]


@pytest.mark.parametrize(
    ("write", "arguments", "permission"), BY_THEIR_OWN_PERMISSION, ids=[w for w, _, _ in BY_THEIR_OWN_PERMISSION]
)
def test_whoever_may_run_the_write_without_seeing_the_catalog_gets_its_card(salon, write, arguments, permission):
    employee = permissions_for_role(all_live_app_configs(), "hub_employee")
    held = {name for name in employee if not name.startswith(("service.", "customer."))} | {permission}
    plan = turn_as(ctx_for(language="es", permissions=held), call(write, arguments))
    assert plan["confirm"]["operation"] == write, plan["executed"]
