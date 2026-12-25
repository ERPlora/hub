"""The two notices of the notification centre (REDSYS-F07, REDSYS-F11): how many receipts of online payments are left
to print, for whoever sees the online payments, and how many refunds are left to settle, for whoever decides them.
Each leads to the online payments, counts only its own business and is read again on the events that change it; a
refund also becomes one to settle when Redsys has not answered for a while, with no event, so the bell reads that one
again by the clock."""

from datetime import timedelta

import pytest
from django.apps import apps
from django.utils import timezone, translation
from live.context import OperationContext
from live.operations import get

from apps.redsys import events
from apps.redsys.apps import CHANGE_PAYMENT, VIEW_PAYMENT
from apps.redsys.models import Payment, Refund
from base.permissions import VIEW_HOME
from base.schemas.bell import BellCountersIn
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, make_payment, make_refund

pytestmark = HUB_DB

ROUTE = "/redsys/payments"


def only(*permissions: str, scope=A, language: str = "en") -> OperationContext:
    return OperationContext(scope=scope, actor="tester", permissions=frozenset({VIEW_HOME, *permissions}), language=language)


def bell(ctx: OperationContext) -> dict[str, dict]:
    """Redsys's rows of the bell for the person of ``ctx``, by key, as the screen receives them."""
    counters = get("base.bell.counters")(ctx, BellCountersIn()).model_dump(mode="json")["counters"]
    return {row["key"]: row for row in counters if row["app"] == "redsys"}


def to_print(count: int = 1) -> None:
    for number in range(count):
        make_payment(f"2612000000{number:02d}", status=Payment.Status.PAID, receipt_pending=True)


def to_settle() -> Refund:
    return make_refund(make_payment("261200000099", status=Payment.Status.REFUND_PENDING), status=Refund.Status.FAILED)


def test_the_receipts_left_to_print_lead_to_the_online_payments():
    to_print(2)
    assert bell(only(VIEW_PAYMENT))["redsys.receipts_to_print"] | {"due": None} == {
        "key": "redsys.receipts_to_print",
        "app": "redsys",
        "count": 2,
        "route": ROUTE,
        "label": "Receipts of online payments to print",
        "icon": "ion:receipt-outline",
        "severity": "warning",
        "title": "2 receipts of online payments to print",
        "body": "The checks are charged but their receipts did not come out: print them when the customers come to the till.",
        "action_label": "See the online payments",
        "due": None,
    }


def test_the_refunds_left_to_settle_lead_to_the_online_payments():
    to_settle()
    row = bell(only(CHANGE_PAYMENT))["redsys.refunds_to_settle"]
    assert (row["count"], row["route"], row["severity"], row["icon"]) == (1, ROUTE, "danger", "ion:card-outline")
    assert (row["title"], row["action_label"]) == ("1 refund of an online payment to settle", "See the online payments")
    assert row["body"] == (
        "The customer is still waiting for their money: check the refund in Redsys's portal, then retry it or mark it as "
        "returned."
    )


def test_in_spanish_they_say_what_the_manual_says():
    to_print(1)
    to_settle()
    rows = bell(only(VIEW_PAYMENT, CHANGE_PAYMENT, language="es"))
    assert rows["redsys.receipts_to_print"]["title"] == "1 tique de un pago online por imprimir"
    assert rows["redsys.refunds_to_settle"]["title"] == "1 devolución de un pago online por resolver"
    assert rows["redsys.receipts_to_print"]["body"] == (
        "La cuenta está cobrada, pero su tique no salió: imprímelo cuando el cliente pase por caja."
    )
    assert rows["redsys.refunds_to_settle"]["body"] == (
        "El cliente sigue esperando su dinero: mira la devolución en el portal de Redsys y reinténtala o dala por devuelta."
    )
    assert {row["action_label"] for row in rows.values()} == {"Ver los pagos online"}


def test_with_several_the_explanation_speaks_of_several_too():
    receipts, refunds = apps.get_app_config("redsys").bell
    with translation.override("es"):
        assert receipts.body % {"count": 2} == (
            "Las cuentas están cobradas, pero sus tiques no salieron: imprímelos cuando los clientes pasen por caja."
        )
        assert refunds.body % {"count": 2} == (
            "Los clientes siguen esperando su dinero: mira las devoluciones en el portal de Redsys y reinténtalas o "
            "dalas por devueltas."
        )


def test_each_is_shown_only_to_whoever_may_act_on_it_and_is_not_even_counted_for_anyone_else(caplog):
    to_print(1)
    to_settle()
    assert set(bell(only(VIEW_PAYMENT))) == {"redsys.receipts_to_print"}
    assert set(bell(only(CHANGE_PAYMENT))) == {"redsys.refunds_to_settle"}
    assert bell(only()) == {}
    assert "redsys." not in caplog.text


def test_at_zero_nothing_is_shown():
    make_payment(status=Payment.Status.PAID, receipt_pending=False)
    make_refund(make_payment("261200000002", status=Payment.Status.REFUNDED), status=Refund.Status.DONE)
    assert bell(only(VIEW_PAYMENT, CHANGE_PAYMENT)) == {}


def test_another_business_s_are_not_counted_here(hub_b):
    to_print(1)
    with use_hub(hub_b):
        to_print(3)
        to_settle()
        assert bell(only(VIEW_PAYMENT, CHANGE_PAYMENT, scope=B))["redsys.receipts_to_print"]["count"] == 3
    assert {key: row["count"] for key, row in bell(only(VIEW_PAYMENT, CHANGE_PAYMENT)).items()} == {
        "redsys.receipts_to_print": 1
    }


def test_a_refund_asked_a_while_ago_and_never_answered_is_counted_once_the_bell_reads_it_again():
    asked = make_refund(make_payment(status=Payment.Status.REFUND_PENDING), status=Refund.Status.SENDING)
    assert bell(only(CHANGE_PAYMENT)) == {}
    Refund.objects.filter(pk=asked.pk).update(sent_at=timezone.now() - timedelta(minutes=3))
    assert bell(only(CHANGE_PAYMENT))["redsys.refunds_to_settle"]["count"] == 1


def test_the_bell_reads_the_refunds_again_every_minute_for_whoever_decides_them():
    reread = get("base.bell.counters")(only(CHANGE_PAYMENT), BellCountersIn()).refresh_every
    assert reread == 60
    assert get("base.bell.counters")(only(VIEW_PAYMENT), BellCountersIn()).refresh_every is None


@pytest.mark.parametrize(
    ("key", "on"),
    [
        ("receipts_to_print", [events.PAYMENT_PAID, events.PAYMENT_RECEIPT_PRINTED]),
        ("refunds_to_settle", [events.REFUND_REQUESTED, events.REFUND_DONE, events.REFUND_FAILED]),
    ],
)
def test_each_is_read_again_on_the_events_that_change_it(key, on):
    counters = {counter.key: counter for counter in apps.get_app_config("redsys").bell}
    assert list(counters[key].refresh_on) == on
