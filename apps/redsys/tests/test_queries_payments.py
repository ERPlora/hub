"""``redsys.payment.offer`` and ``redsys.payment.status``: what a table's page asks before sending its customer to pay,
and while they pay (REDSYS-F03, REDSYS-F04). Both run with the page's visitor's permission alone and write nothing."""

import pytest
from live.errors import NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.redsys.models import Payment, Settings
from apps.sale.models.orders import Order
from base.models import Hub
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, make_payment, open_check, run, settings_saved, visitor

pytestmark = HUB_DB


def offer(order_id, ctx=None):
    return run("redsys.payment.offer", {"order_id": str(order_id)}, ctx or visitor())


def status(payment_id, ctx=None):
    return run("redsys.payment.status", {"id": str(payment_id)}, ctx or visitor())


def test_a_check_with_something_to_charge_is_offered_with_its_lines_and_its_total():
    settings_saved(table_payments=True)
    order = open_check(250, 300, quantity="2")
    said = offer(order.id)
    assert (said.payable, said.reason, said.order_id, said.title) == (True, None, order.id, "Mesa 4")
    assert (said.total, said.discount, said.currency, said.version) == (1100, 0, "EUR", 1)
    said_lines = [(line.name, line.quantity, line.amount) for line in said.lines]
    assert said_lines == [("Drink 1", 2, 500), ("Drink 2", 2, 600)]
    assert [line.id for line in said.lines] == list(Order.objects.get(pk=order.id).lines.values_list("id", flat=True))
    assert Payment.objects.count() == 0 and not OutboxEvent.objects.filter(name__startswith="redsys.payment.").exists()


def test_the_ticket_discount_is_said_and_taken_off_the_total():
    settings_saved(table_payments=True)
    order = open_check(1000)
    run("sale.order.set_discount", {"order_id": str(order.id), "discount_percent": "10"})
    said = offer(order.id)
    assert (said.payable, [line.amount for line in said.lines], said.discount, said.total) == (True, [1000], 100, 900)


@pytest.mark.parametrize(
    "unusable",
    [
        "not saved",
        "not from the table",
        "key unreadable",
        "live outside production",
    ],
)
def test_until_the_tables_may_pay_with_the_terminal_here_nothing_is_offered(deployment, unusable):
    if unusable != "not saved":
        settings_saved(table_payments=unusable != "not from the table")
    if unusable == "key unreadable":
        Settings.objects.update(key_token="not a sealed key")
    if unusable == "live outside production":
        Settings.objects.update(environment="live")
    said = offer(open_check(250).id)
    assert (said.payable, said.reason, said.lines, said.total) == (False, "off", [], 0)


def test_a_business_that_does_not_charge_in_euros_is_not_offered():
    settings_saved(table_payments=True)
    order = open_check(250)
    Hub.objects.filter(slug=A.key).update(country="US")
    said = offer(order.id)
    assert (said.payable, said.reason, said.currency) == (False, "currency", "USD")


def test_a_business_that_requires_a_customer_on_every_sale_is_not_offered():
    settings_saved(table_payments=True)
    run("sale.settings.update", {"require_customer": True})
    said = offer(open_check(250).id)
    assert (said.payable, said.reason) == (False, "customer_required")


@pytest.mark.parametrize("how", ["charged", "nothing on it", "only comps"])
def test_a_check_with_nothing_left_to_charge_is_paid(how):
    settings_saved(table_payments=True)
    order = open_check() if how == "nothing on it" else open_check(250, is_gift=how == "only comps")
    if how == "charged":
        Order.objects.filter(pk=order.id).update(status=Order.Status.COMPLETED)
    said = offer(order.id)
    assert (said.payable, said.reason, said.total) == (False, "paid", 0)


def test_a_check_voided_or_joined_with_another_is_closed():
    settings_saved(table_payments=True)
    order = open_check(250)
    Order.objects.filter(pk=order.id).update(status=Order.Status.VOIDED)
    said = offer(order.id)
    assert (said.payable, said.reason, said.lines) == (False, "closed", [])


def test_a_check_of_another_business_is_not_found(hub_b):
    settings_saved(table_payments=True)
    with use_hub(hub_b):
        theirs = open_check(250, ctx=ctx_for(scope=B))
    with pytest.raises(NotFound) as refused:
        offer(theirs.id)
    assert refused.value.code == "sale.order_not_found"


def test_without_its_permission_nothing_is_read():
    settings_saved(table_payments=True)
    order = open_check(250)
    stranger = visitor().__class__(scope=A, actor=None, permissions=frozenset({"online_order.public"}), language="es")
    with pytest.raises(PermissionDenied):
        offer(order.id, stranger)
    with pytest.raises(PermissionDenied):
        status(make_payment().id, stranger)


def test_the_status_says_how_the_payment_a_phone_started_is_going():
    payment = make_payment()
    said = status(payment.id)
    assert (said.id, said.status, said.amount, said.started_at) == (payment.id, "unconfirmed", 2550, payment.created_at)
    # The check it pays: Online orders finds by it the table whose page asks.
    assert said.order_id == payment.order_id
    Payment.objects.filter(pk=payment.pk).update(status=Payment.Status.TEST)
    assert status(payment.id).status == "test"


def test_a_payment_of_another_business_is_not_found(hub_b):
    with use_hub(hub_b):
        theirs = make_payment()
    with pytest.raises(NotFound) as refused:
        status(theirs.id)
    assert refused.value.code == "redsys.payment_not_found"
