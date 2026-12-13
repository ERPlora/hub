"""A write of Payments that takes a payment by the reference a person said, or a new payment's method by its name, shows
on its card the one it found, never only the words: «aprueba el pay-20261014-0001» says «PAY-20261014-0001». The card
reads each one as the write will find it, and the write checks it with that same read before any card: a reference no
payment has, or only part of one, and a method name several fit or none has, draw no card and the model asks which one;
and the yes holds only for what the card showed (hub#3364, PAYMENT-F02, PAYMENT-F03, PAYMENT-F04, PAYMENT-F05,
BASE-F97)."""

import dataclasses

import pytest
from live.context import OperationContext
from live.operations import get

from apps.payment.models import Payment
from apps.payment.tests.conftest import HUB_DB, B, ctx_for, make_method, make_payment
from base import assistant
from base.tenancy.context import use_hub
from apps.payment.schemas import A_METHOD_TO_PAY_FROM_SAID, A_PAYMENT_SAID
from base.tests.test_assistant_yes_for_its_card import (
    no_card_but_the_model_hears,
    said,
    turn_as,
    unless_marked,
    yes_to_its_card,
)
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

#: What each write on a payment sends besides the payment, as the model would.
ON_A_PAYMENT = {
    "payment.payment.approve": {},
    "payment.payment.mark_sent": {},
    "payment.payment.mark_completed": {},
    "payment.payment.cancel": {"reason": "Duplicado"},
}
A_NEW_PAYMENT = {"payment_date": "2026-10-14", "amount": 120_00, "beneficiary_name": "Makro"}


@pytest.fixture
def books():
    """Two payments of the same day from «Cuenta BBVA 4821», and the method «BBVA empresa» beside it."""
    bbva = make_method("Cuenta BBVA 4821")
    make_method("BBVA empresa")
    return {
        "rent": make_payment(bbva, reference="PAY-20261014-0001"),
        "flour": make_payment(bbva, reference="PAY-20261014-0002"),
    }


def owner(language: str = "es") -> OperationContext:
    return dataclasses.replace(ctx_for("hub_admin"), language=language)


def with_only_of_payments(*permissions: str) -> OperationContext:
    """A person whose role of the business gives, of Payments, only ``permissions``: everything else of the Hub an
    administrator has, so the turn and the card stand as for anybody."""
    everything = owner()
    kept = {held for held in everything.permissions if not held.startswith("payment.")}
    return dataclasses.replace(everything, permissions=frozenset({*kept, *permissions}))


def card(write: str, arguments: dict, person: OperationContext | None = None) -> dict:
    plan = turn_as(person or owner(), call(write, arguments))
    assert (plan["confirm"] or {}).get("operation") == write, (write, plan["executed"])
    return dict(said(plan))


# ── What the card says ────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("write", ON_A_PAYMENT)
def test_a_payment_said_by_its_reference_is_shown_as_the_one_the_write_finds(books, write):
    """In Spanish and in English, the reference of the payment found, never the words as they were said."""
    for language in ("es", "en"):
        shown = card(write, {"reference": " pay-20261014-0002 ", **ON_A_PAYMENT[write]}, owner(language))
        assert shown["reference"] == "PAY-20261014-0002", (write, language)


def test_a_new_payment_names_the_method_it_leaves_from_as_recording_it_finds_it(books):
    shown = card("payment.payment.create", {"method": "cuenta bbva", **A_NEW_PAYMENT})
    assert shown["method"] == "Cuenta BBVA 4821"


@pytest.mark.parametrize("write", ON_A_PAYMENT)
def test_beside_the_id_the_write_takes_the_card_names_the_payment_once(books, write):
    """The write takes the payment by its id and leaves the reference aside: the card names it by the id only."""
    shown = card(write, {"id": str(books["rent"].id), "reference": "PAY-20261014-0002", **ON_A_PAYMENT[write]})
    assert (shown["id"], "reference" in shown) == ("PAY-20261014-0001", False)


def test_with_nobody_behind_the_request_the_reference_is_said_as_said(books):
    """Nothing is read without a person at hand, and the card still says which payment the words name, never nothing."""
    drawn = assistant.cards.card(get("payment.payment.cancel"), {"reference": "PAY-20261014-0002", "reason": "Duplicado"}, "es")
    assert {field["name"]: field["value"] for field in drawn["fields"]} == {
        "reference": "PAY-20261014-0002",
        "reason": "Duplicado",
    }


def test_the_words_of_a_payment_or_a_method_are_left_unread_beside_the_id_the_write_takes_it_by():
    """The table of ``unless``: beside its id, the card neither reads nor shows the reference or the method's name."""
    writes = [get(write) for write in (*ON_A_PAYMENT, "payment.payment.create")]
    assert {**unless_marked(writes, A_PAYMENT_SAID), **unless_marked(writes, A_METHOD_TO_PAY_FROM_SAID)} == {
        **{(write, "reference"): {"id"} for write in ON_A_PAYMENT},
        ("payment.payment.create", "method"): {"method_id"},
    }


# ── No card: the model asks which one ─────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("write", ON_A_PAYMENT)
@pytest.mark.parametrize("words", ["PAY-20261014", "0001", "PAY-20261014-0009"])
def test_a_reference_no_payment_has_or_only_part_of_several_draws_no_card(books, write, words):
    plan = turn_as(owner(), call(write, {"reference": words, **ON_A_PAYMENT[write]}))
    no_card_but_the_model_hears(plan, "payment.payment_not_found")
    assert set(Payment.objects.values_list("status", flat=True)) == {Payment.Status.DRAFT}


def test_a_reference_of_another_business_draws_no_card_here(hub_a, hub_b):
    with use_hub(hub_a):
        make_payment(reference="PAY-20261014-0001")
    in_b = dataclasses.replace(ctx_for(scope=B), language="es")
    with use_hub(hub_b):
        plan = turn_as(in_b, call("payment.payment.approve", {"reference": "PAY-20261014-0001"}))
        no_card_but_the_model_hears(plan, "payment.payment_not_found")


# ── Who gets the card ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_whoever_may_run_only_the_write_gets_its_card_with_what_it_found(books):
    """A role that only approves, or only records, without seeing the payments: the write would run for them, and its
    check asks for nothing more, so its card comes and names what it found."""
    cases = [
        *((write, {"reference": "pay-20261014-0002", **besides}, ("reference", "PAY-20261014-0002"))
          for write, besides in ON_A_PAYMENT.items()),
        ("payment.payment.create", {"method": "cuenta bbva", **A_NEW_PAYMENT}, ("method", "Cuenta BBVA 4821")),
    ]
    for write, arguments, (datum, found) in cases:
        person = with_only_of_payments(get(write).permission)
        assert not person.has("payment.view_payment")  # positive control: they do not see the payments
        assert card(write, arguments, person).get(datum) == found, write


def test_whoever_holds_every_permission_of_payments_but_seeing_them_gets_every_card(books):
    person = with_only_of_payments("payment.add_payment", "payment.approve_payment")
    for write, besides in ON_A_PAYMENT.items():
        assert card(write, {"reference": "PAY-20261014-0001", **besides}, person)["reference"] == "PAY-20261014-0001"


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
def test_whoever_may_not_run_the_write_gets_no_card_and_hears_no_record_named(books, role):
    """Payments asks no approval of a manager: who only sees the payments, or does not, is refused the write before its
    check, so nothing is looked for and no payment nor method is named to them."""
    person = dataclasses.replace(ctx_for(role), language="es")
    cases = [*((write, {"reference": "pay-20261014-0002", **besides}) for write, besides in ON_A_PAYMENT.items()),
             ("payment.payment.create", {"method": "cuenta bbva", **A_NEW_PAYMENT})]
    for write, arguments in cases:
        plan = turn_as(person, call(write, arguments))
        refused = [(done["outcome"], done["code"]) for done in plan["executed"]]
        assert (plan["confirm"], refused) == (None, [("refused", "not_available")]), (role, write)
        heard = str(plan["append"])
        assert "PAY-20261014-0002" not in heard and "Cuenta BBVA 4821" not in heard, (role, write)


# ── The yes ───────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_yes_to_the_card_approves_the_payment_it_named(books):
    yes_to_its_card(owner(), "payment.payment.approve", {"reference": "pay-20261014-0002"})
    assert {payment.reference: payment.status for payment in Payment.objects.all()} == {
        "PAY-20261014-0001": Payment.Status.DRAFT,
        "PAY-20261014-0002": Payment.Status.APPROVED,
    }
