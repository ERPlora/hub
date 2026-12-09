"""What of a sale's tips goes back to the customer when the sale is refunded whole (TIP-F06): its active tips, which
Tips voids by itself, and which the refund window of Sales adds to what it says goes back (SALE-F31), so what the person
hands over is what the drawer takes out (CASH_REGISTER-F15)."""

import dataclasses

import pytest
from django.apps import apps
from live.context import system_context
from live.errors import PermissionDenied
from live.models import OutboxEvent

from apps.tip import events

from .conftest import CARD, HUB_DB, A, add_tip, charge, ctx_for, open_session, refund, run
from .test_tips import summary

pytestmark = HUB_DB


def returned(sale, ctx=None) -> dict:
    return run("tip.sale.returned", {"sale_id": str(sale.id)}, ctx or system_context(A)).model_dump()


def also_returned(sale, ctx=None) -> list[dict]:
    """What Sales' refund window says goes back with ``sale`` besides its money, as a manager opens it."""
    return run("sale.refund.options", {"sale_id": str(sale.id)}, ctx or ctx_for("hub_manager")).model_dump()["also_returned"]


def deliver(name: str):
    """Hands the last event ``name`` of the outbox to Tips, as the worker's relay does."""
    event = OutboxEvent.objects.filter(name=name).latest("created_at")
    return events.react(A, name, event.payload)


def test_what_goes_back_with_a_sale_is_its_active_tips(coffee):
    sale = charge(payments=CARD)
    add_tip(100, sale_id=str(sale.id))
    add_tip(50, sale_id=str(sale.id))
    voided = add_tip(30, sale_id=str(sale.id))
    run("tip.tip.void", {"id": str(voided.id), "reason": "wrong sale"})
    other = charge(payments=CARD)
    add_tip(70, sale_id=str(other.id))
    assert returned(sale) == {"amount": 150, "label": "Tip"}


def test_a_sale_without_tips_gives_nothing_back(coffee):
    assert returned(charge(payments=CARD)) == {"amount": 0, "label": "Tip"}


def test_it_is_named_in_the_language_of_whoever_asks(coffee):
    sale = charge(payments=CARD)
    add_tip(100, sale_id=str(sale.id))
    spanish = run("tip.sale.returned", {"sale_id": str(sale.id)}, dataclasses.replace(system_context(A), language="es"))
    assert spanish.label == "Propina"


def test_only_the_platform_reads_it(coffee):
    sale = charge(payments=CARD)
    for role in ("hub_owner", "hub_manager", "hub_employee"):
        with pytest.raises(PermissionDenied):
            returned(sale, ctx_for(role))


def test_the_step_of_the_charge_says_what_goes_back_with_its_sale():
    [step] = apps.get_app_config("tip").checkout
    assert step.returned == "tip.sale.returned"


def test_the_refund_window_counts_the_cash_tip_the_drawer_gives_back_with_the_sale(coffee):
    """A 1.50 € coffee paid with 2.00 € in cash, 0.50 € of it a tip: refunded whole, 2.00 € leave the drawer."""
    session = open_session()
    sale = charge()
    add_tip(50, "cash", sale_id=str(sale.id))
    before = summary(session).expected_cash
    [tip] = also_returned(sale)
    assert tip == {"app": "tip", "label": "Tip", "amount": 50}

    refund(sale, sale.total)
    deliver("sale.sale.refunded")
    assert before - summary(session).expected_cash == sale.total + tip["amount"]
    # Refunded whole, nothing is left to go back.
    assert also_returned(sale) == []


def test_a_refund_window_of_another_sale_says_nothing_of_this_one_s_tip(coffee):
    sale = charge(payments=CARD)
    add_tip(100, sale_id=str(sale.id))
    assert also_returned(charge(payments=CARD)) == []
