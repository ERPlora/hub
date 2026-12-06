"""Deciding an unconfirmed payment (REDSYS-F09): «Mark as paid» charges the check with the very charge Redsys's
confirmation makes, once, and «Mark as not paid» leaves the check as it was; either says who decided and when. Only an
unconfirmed payment is decided by a person: one already confirmed or decided is «already decided». A confirmation that
comes later rules, as with any notice."""

import pytest
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.redsys.models import Payment, Refund
from apps.sale.models.orders import Order
from apps.sale.models.sales import Sale
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import ISSUER
from base.models import Membership
from base.permissions import access_for
from base.queries.people import actor_name
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, make_payment, notice_of, notify, run, settings_saved, started
from .test_charges import connections_opened

pytestmark = HUB_DB

__all__ = ["connections_opened"]

DECIDED = "redsys.payment_decided"
#: Every status but the unconfirmed one: a person no longer decides them.
DECIDED_ALREADY = [status for status in Payment.Status.values if status != Payment.Status.UNCONFIRMED]


def person(make_user, name: str, role: str) -> OperationContext:
    user = make_user(name, host=A.key, role=role)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language="es")


@pytest.fixture
def marta(make_user) -> OperationContext:
    """The manager, who decides the online payments."""
    return person(make_user, "marta", Membership.Role.MANAGER)


@pytest.fixture(autouse=True)
def table_payments():
    settings_saved(table_payments=True)
    run("invoice.issuer.update", ISSUER)


def decided(name: str, payment: Payment, ctx: OperationContext | None = None):
    return run(f"redsys.payment.{name}", {"id": str(payment.id)}, ctx)


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).values_list("payload", flat=True))


class TestMarkPaid:
    def test_it_charges_the_check_as_redsys_s_confirmation_does_and_says_who_decided(self, marta):
        payment, order = started(1050, 1500)
        answer = decided("mark_paid", payment, marta)
        payment.refresh_from_db()
        sale = Sale.objects.get()
        assert (answer.id, answer.status, payment.status, payment.sale_id) == (payment.id, "paid", "paid", sale.id)
        assert (sale.idempotency_key, sale.total) == (str(payment.id), 2550)
        assert (payment.decided_by, payment.decided_at is not None) == (actor_name(marta.actor), True)
        assert Order.objects.get(pk=order.id).status == "completed"
        paid = {"id": str(payment.id), "sale_id": str(sale.id), "order_id": str(order.id), "amount": 2550}
        assert events("redsys.payment.paid") == [paid]

    def test_its_fiscal_document_goes_to_the_aeat_test_environment_only(self, marta, connections_opened):
        payment, _order = started(1050)
        decided("mark_paid", payment, marta)
        record = Record.objects.get(invoice_id=Sale.objects.get().invoice_id)
        assert record.environment == "testing", "a payment marked as paid would go to the AEAT's production"
        assert record.qr_url.startswith("https://prewww2.aeat.es/")
        assert connections_opened == []

    def test_a_check_that_changed_meanwhile_leaves_the_money_to_give_back(self, marta):
        payment, order = started(1050)
        run("sale.sale.complete", {"idempotency_key": "waiter-card-01", "order_id": str(order.id), "payments": [{"method": "card"}]})
        decided("mark_paid", payment, marta)
        payment.refresh_from_db()
        assert (payment.status, payment.sale_id, payment.decided_by) == ("refund_pending", None, actor_name(marta.actor))
        refund = Refund.objects.get()
        assert (refund.payment_id, refund.amount, refund.reason) == (payment.id, 1050, "rejected")
        assert len(events("redsys.refund.requested")) == 1

    def test_in_production_a_test_payment_charges_nothing(self, marta, on_production):
        payment, _order = started(1050)
        decided("mark_paid", payment, marta)
        payment.refresh_from_db()
        assert (payment.status, payment.decided_by) == ("test", actor_name(marta.actor))
        assert not Sale.objects.exists() and not events("redsys.payment.paid")
        tested = {"id": str(payment.id), "order_id": str(payment.order_id), "amount": 1050}
        assert events("redsys.payment.tested") == [tested]

    def test_in_production_a_live_payment_is_charged_also_after_the_settings_went_back_to_test(self, marta, on_production):
        payment, _order = started(1050)
        Payment.objects.filter(pk=payment.pk).update(environment="live")
        assert decided("mark_paid", payment, marta).status == "paid"
        assert Sale.objects.count() == 1 and len(events("redsys.payment.paid")) == 1

    def test_twice_charges_once(self, marta):
        payment, _order = started(1050)
        decided("mark_paid", payment, marta)
        with pytest.raises(Conflict) as refused:
            decided("mark_paid", payment, marta)
        assert refused.value.code == DECIDED
        assert Sale.objects.count() == 1 and len(events("redsys.payment.paid")) == 1

    def test_redsys_s_confirmation_coming_later_charges_nothing_more(self, marta):
        payment, _order = started(1050)
        decided("mark_paid", payment, marta)
        assert notify(notice_of(payment)).status == "paid"
        assert Sale.objects.count() == 1


class TestMarkNotPaid:
    def test_the_check_stays_as_it_was_and_it_says_who_decided(self, marta):
        payment, order = started(1050)
        answer = decided("mark_not_paid", payment, marta)
        payment.refresh_from_db()
        assert (answer.status, payment.status, payment.decided_by) == ("not_paid", "not_paid", actor_name(marta.actor))
        assert payment.decided_at is not None
        assert Order.objects.get(pk=order.id).status == "open" and not Sale.objects.exists()
        assert events("redsys.payment.declined") == [{"id": str(payment.id), "order_id": str(order.id)}]

    def test_redsys_s_confirmation_coming_later_charges_it(self, marta):
        payment, _order = started(1050)
        decided("mark_not_paid", payment, marta)
        assert notify(notice_of(payment)).status == "paid"
        assert Sale.objects.count() == 1


@pytest.mark.parametrize("status", DECIDED_ALREADY)
@pytest.mark.parametrize("name", ["mark_paid", "mark_not_paid"])
def test_a_payment_already_decided_is_not_decided_again(marta, name, status):
    payment = make_payment(status=status)
    with pytest.raises(Conflict) as refused:
        decided(name, payment, marta)
    assert refused.value.code == DECIDED
    payment.refresh_from_db()
    assert (payment.status, payment.decided_by) == (status, "")
    news = OutboxEvent.objects.filter(name__startswith="redsys.").exclude(name="redsys.settings.updated")
    assert not Sale.objects.exists() and not news.exists()


@pytest.mark.parametrize("name", ["mark_paid", "mark_not_paid"])
def test_an_employee_does_not_decide(make_user, name):
    ana = person(make_user, "ana", Membership.Role.EMPLOYEE)
    payment = make_payment()
    with pytest.raises(PermissionDenied):
        decided(name, payment, ana)
    assert Payment.objects.get().status == "unconfirmed"


@pytest.mark.parametrize("name", ["mark_paid", "mark_not_paid"])
def test_a_payment_of_another_business_is_not_found_here(marta, hub_b, name):
    with use_hub(hub_b):
        theirs = make_payment()
    with pytest.raises(NotFound) as refused:
        decided(name, theirs, marta)
    assert refused.value.code == "redsys.payment_not_found"
