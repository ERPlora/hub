"""``redsys.payment.notify`` (REDSYS-F05, REDSYS-F06): Redsys's signed notice of how a payment went. Its signature is
checked before anything of the payment is read; then the amount, the currency, the merchant, the terminal and the order
must be the payment's. An authorised payment charges in Sales the lines the customer paid, as a ticket with «Online
payment»; whatever Sales refuses leaves the money to give back. The same notice again changes nothing. The notices are
signed with the key Redsys publishes for its test merchant, as Redsys signs them."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from live.errors import PermissionDenied
from live.models import OutboxEvent
from redsys.crypto import HMAC_SHA256_V1

from apps.redsys.models import Payment, Refund, Settings
from apps.sale.models.orders import Order
from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.sales import Sale
from base.tenancy.context import current_alias, use_hub

from .conftest import HUB_DB, SECRET, B, ctx_for, notice_of, notify, run, sender, settings_saved, started

pytestmark = HUB_DB

REFUSED = "redsys.notice_refused"
#: Another merchant's key: a notice it signs is not this business's.
ANOTHER_KEY = "Mk9m98IfEblmPfrpsawt7BmxObt98Jev"
DECLINED = "0190"
#: How the waiter charges the check at the till meanwhile.
BY_CARD = [{"method": "card"}]


@pytest.fixture
def payment():
    settings_saved(table_payments=True)
    return started(1050, 1500)[0]


def refused(fields: dict, ctx=None) -> None:
    with pytest.raises(PermissionDenied) as refusal:
        notify(fields, ctx)
    assert refusal.value.code == REFUSED


def online_method() -> PaymentMethod:
    return PaymentMethod.objects.get(available_in_pos=False)


def event_names() -> list[str]:
    return sorted(OutboxEvent.objects.filter(name__startswith="redsys.payment.").values_list("name", flat=True))


def unchanged(payment: Payment) -> bool:
    """Whether nothing of ``payment`` nor of its check moved: unconfirmed, no sale, no refund, its check open."""
    payment.refresh_from_db()
    kept = (payment.status, payment.sale_id, payment.response_code, payment.answered_at)
    order = Order.objects.get(pk=payment.order_id)
    return kept == ("unconfirmed", None, "", None) and not Refund.objects.exists() and order.status == "open"


# ── An authorised payment charges the check ────────────────────────────────────────────────────


def test_an_authorised_notice_charges_the_lines_paid_as_a_ticket_with_online_payment(payment):
    before = timezone.now()
    answer = notify(notice_of(payment))
    payment.refresh_from_db()
    sale = Sale.objects.get()
    assert (answer.id, answer.status) == (payment.id, "paid")
    assert (payment.status, payment.sale_id, payment.response_code, payment.authorization_code) == (
        "paid", sale.id, "0000", "283912",
    )  # fmt: skip
    # When the notice came in: the date and the hour Redsys writes in it name no time zone.
    assert before <= payment.answered_at <= timezone.now()
    assert (sale.order_id, sale.document_type, sale.total, sale.idempotency_key) == (
        payment.order_id, "ticket", 2550, str(payment.id),
    )  # fmt: skip
    (paid,) = sale.payments.all()
    assert (paid.method_id, paid.amount) == (online_method().id, 2550)
    assert payment.order_number in paid.reference and "283912" in paid.reference
    assert Order.objects.get(pk=payment.order_id).status == "completed"


def test_it_is_a_ticket_also_where_the_till_issues_invoices(payment):
    """A full invoice needs the customer's details, which nobody asked the customer for."""
    run("sale.settings.update", {"default_document_type": "invoice"})
    notify(notice_of(payment))
    assert (Payment.objects.get().status, Sale.objects.get().document_type) == ("paid", "ticket")


def test_it_announces_the_payment_paid_with_its_sale(payment):
    notify(notice_of(payment))
    payment.refresh_from_db()
    event = OutboxEvent.objects.get(name="redsys.payment.paid")
    assert event.payload == {
        "id": str(payment.id), "sale_id": str(payment.sale_id), "order_id": str(payment.order_id), "amount": 2550,
    }  # fmt: skip
    assert OutboxEvent.objects.filter(name="sale.sale.completed").count() == 1


def test_whoever_sends_the_notice_holds_nothing_but_its_permission(payment):
    """The charge's permissions are added to its own call: the notice's context, and the app, keep none of them."""
    ctx = sender()
    notify(notice_of(payment), ctx)
    assert ctx.permissions == frozenset({"redsys.notify"})
    assert Payment.objects.get().status == "paid"


def test_what_was_added_while_the_customer_paid_stays_on_the_open_check(payment):
    added = {"order_id": str(payment.order_id), "name": "Coffee", "unit_price": 150, "tax_category_key": "restaurant.drink"}
    run("sale.order.add_open_line", added)
    notify(notice_of(payment))
    sale = Sale.objects.get()
    order = Order.objects.get(pk=payment.order_id)
    assert (sale.total, Payment.objects.get().status) == (2550, "paid")
    assert order.status == "open"
    assert [line.name for line in order.lines.filter(sale__isnull=True)] == ["Coffee"]


def test_its_receipt_is_left_to_print_when_no_printer_takes_it(payment):
    notify(notice_of(payment))
    assert Payment.objects.get().receipt_pending is True


def test_a_notice_signed_with_the_older_signature_version_is_read(payment):
    notify(notice_of(payment, version=HMAC_SHA256_V1))
    assert Payment.objects.get().status == "paid"


@pytest.mark.parametrize("terminal", ["1", "001"])
def test_the_terminal_is_the_payment_s_with_or_without_its_zeros(payment, terminal):
    notify(notice_of(payment, Ds_Terminal=terminal))
    assert Payment.objects.get().status == "paid"


def test_a_live_payment_on_production_charges(on_production):
    settings_saved(table_payments=True, environment="live")
    payment, _order = started(1050)
    assert payment.environment == "live"
    notify(notice_of(payment))
    assert (Payment.objects.get().status, Sale.objects.count()) == ("paid", 1)


def test_in_pre_a_test_payment_charges_as_everything_there_is_a_test(payment):
    assert payment.environment == "test"
    notify(notice_of(payment))
    assert (Payment.objects.get().status, Sale.objects.count()) == ("paid", 1)


def test_a_test_payment_on_production_charges_nothing(on_production):
    settings_saved(table_payments=True)
    payment, order = started(1050)
    answer = notify(notice_of(payment))
    payment.refresh_from_db()
    assert (answer.status, payment.status, payment.sale_id, payment.response_code) == ("test", "test", None, "0000")
    assert not Sale.objects.exists() and not Refund.objects.exists()
    assert Order.objects.get(pk=order.id).status == "open"
    # Announced as a test payment, never as paid: a screen open on the payments follows it, and nothing that follows a
    # charge hears of it.
    assert event_names() == ["redsys.payment.started", "redsys.payment.tested"]
    tested = OutboxEvent.objects.get(name="redsys.payment.tested").payload
    assert tested == {"id": str(payment.id), "order_id": str(order.id), "amount": 1050}


# ── A payment that is not made ─────────────────────────────────────────────────────────────────


def test_a_declined_notice_leaves_the_payment_not_paid_and_the_check_as_it_was(payment):
    answer = notify(notice_of(payment, DECLINED))
    payment.refresh_from_db()
    assert (answer.status, payment.status, payment.response_code, payment.sale_id) == (
        "not_paid", "not_paid", DECLINED, None,
    )  # fmt: skip
    assert not Sale.objects.exists() and not Refund.objects.exists()
    assert Order.objects.get(pk=payment.order_id).status == "open"
    event = OutboxEvent.objects.get(name="redsys.payment.declined")
    assert event.payload == {"id": str(payment.id), "order_id": str(payment.order_id)}


def test_an_authorisation_after_a_refusal_of_the_same_payment_charges_it(payment):
    notify(notice_of(payment, DECLINED))
    notify(notice_of(payment))
    payment.refresh_from_db()
    assert (payment.status, payment.response_code, payment.sale_id) == ("paid", "0000", Sale.objects.get().id)


# ── What Sales refuses is given back ───────────────────────────────────────────────────────────


def refund_left(payment: Payment) -> Refund:
    payment.refresh_from_db()
    assert (payment.status, payment.sale_id, payment.response_code) == ("refund_pending", None, "0000")
    refund = Refund.objects.get()
    assert (refund.payment_id, refund.amount, refund.reason, refund.status) == (payment.id, 2550, "rejected", "pending")
    assert refund.sale_refund_id is None
    return refund


def test_a_check_charged_meanwhile_leaves_the_whole_payment_to_give_back(payment):
    run("sale.sale.complete", {"idempotency_key": "waiter-card-01", "order_id": str(payment.order_id), "payments": BY_CARD})
    answer = notify(notice_of(payment))
    refund = refund_left(payment)
    assert answer.status == "refund_pending"
    assert list(Sale.objects.values_list("idempotency_key", flat=True)) == ["waiter-card-01"]
    event = OutboxEvent.objects.get(name="redsys.refund.requested")
    assert event.payload == {"id": str(refund.id), "payment_id": str(payment.id), "amount": 2550}
    assert "redsys.payment.paid" not in event_names()


@pytest.mark.parametrize("change", ["quantity", "removed", "voided"])
def test_a_check_changed_meanwhile_is_not_charged_and_the_payment_is_given_back(payment, change):
    order = Order.objects.get(pk=payment.order_id)
    line = order.lines.order_by("id").first()
    ref = {"order_id": str(order.id), "line_id": str(line.id)}
    if change == "quantity":
        run("sale.order.update_line", ref | {"quantity": "2"})
    elif change == "removed":
        run("sale.order.remove_line", ref)
    else:
        run("sale.order.void", {"order_id": str(order.id)})
    notify(notice_of(payment))
    refund_left(payment)
    assert not Sale.objects.exists()


def test_nothing_of_the_charge_sales_refused_is_left_behind(payment):
    run("sale.order.void", {"order_id": str(payment.order_id)})
    notify(notice_of(payment))
    assert not Sale.objects.filter(idempotency_key=str(payment.id)).exists()
    assert not OutboxEvent.objects.filter(name__startswith="sale.sale.").exists()
    assert not OutboxEvent.objects.filter(name__startswith="invoice.").exists()


def test_an_authorisation_after_a_refusal_of_a_check_charged_meanwhile_is_given_back(payment):
    notify(notice_of(payment, DECLINED))
    run("sale.sale.complete", {"idempotency_key": "waiter-card-02", "order_id": str(payment.order_id), "payments": BY_CARD})
    notify(notice_of(payment))
    refund_left(payment)


# ── The same notice again ──────────────────────────────────────────────────────────────────────


def test_the_same_notice_twice_charges_once(payment):
    notify(notice_of(payment))
    again = notify(notice_of(payment))
    assert again.status == "paid"
    assert Sale.objects.count() == 1
    assert event_names() == ["redsys.payment.paid", "redsys.payment.started"]


def test_the_same_refusal_twice_gives_back_once(payment):
    run("sale.order.void", {"order_id": str(payment.order_id)})
    notify(notice_of(payment))
    notify(notice_of(payment))
    assert Refund.objects.count() == 1
    assert OutboxEvent.objects.filter(name="redsys.refund.requested").count() == 1


@pytest.mark.parametrize("response", [DECLINED, "0000"])
def test_after_the_charge_another_notice_changes_nothing(payment, response):
    notify(notice_of(payment))
    payment.refresh_from_db()
    kept = (payment.status, payment.sale_id, payment.response_code, payment.authorization_code)
    notify(notice_of(payment, response, Ds_AuthorisationCode="999999"))
    payment.refresh_from_db()
    assert (payment.status, payment.sale_id, payment.response_code, payment.authorization_code) == kept
    assert Sale.objects.count() == 1


def test_a_declined_notice_again_announces_once(payment):
    notify(notice_of(payment, DECLINED))
    notify(notice_of(payment, DECLINED))
    assert OutboxEvent.objects.filter(name="redsys.payment.declined").count() == 1


# ── A notice that is not the business's changes nothing ────────────────────────────────────────


@pytest.mark.parametrize(
    "forge",
    [
        pytest.param(lambda payment: notice_of(payment, key=ANOTHER_KEY), id="another key"),
        pytest.param(lambda payment: notice_of(payment) | {"Ds_Signature": notice_of(payment, DECLINED)["Ds_Signature"]}, id="other data"),
        pytest.param(lambda payment: notice_of(payment) | {"Ds_SignatureVersion": "HMAC_SHA1"}, id="unknown version"),
        pytest.param(lambda payment: notice_of(payment) | {"Ds_MerchantParameters": "not base64 ✓"}, id="unreadable"),
        pytest.param(lambda payment: notice_of(payment) | {"Ds_Signature": ""}, id="no signature"),
    ],
)
def test_a_notice_not_signed_with_the_business_key_is_refused(payment, forge):
    refused(forge(payment))
    assert unchanged(payment)
    assert event_names() == ["redsys.payment.started"]


def test_without_a_key_that_opens_no_notice_is_taken(payment):
    Settings.objects.update(key_token="")
    refused(notice_of(payment))
    assert unchanged(payment)


def test_the_signature_is_checked_before_anything_of_the_payments_is_read(payment):
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        refused(notice_of(payment, key=ANOTHER_KEY))
    read = " ".join(query["sql"] for query in queries.captured_queries)
    assert "redsys_settings" in read
    assert "redsys_payment" not in read and "sale_" not in read


@pytest.mark.parametrize(
    "other",
    [
        pytest.param({"Ds_Amount": "2549"}, id="amount"),
        pytest.param({"Ds_Currency": "840"}, id="currency"),
        pytest.param({"Ds_MerchantCode": "999008882"}, id="merchant"),
        pytest.param({"Ds_Terminal": "2"}, id="terminal"),
        pytest.param({"Ds_Order": "261299999999"}, id="order"),
    ],
)
def test_a_signed_notice_of_another_payment_is_refused(payment, other):
    refused(notice_of(payment, **other))
    assert unchanged(payment)


@pytest.mark.parametrize("missing", ["Ds_Amount", "Ds_Currency", "Ds_MerchantCode", "Ds_Terminal"])
def test_a_signed_notice_missing_what_identifies_the_payment_is_refused(payment, missing):
    refused(notice_of(payment, **{missing: ""}))
    assert unchanged(payment)


def test_the_public_test_key_never_decides_a_payment_started_live(on_production):
    """A business that goes back to the test environment keeps its live payments undecided: anybody signs with the key
    Redsys publishes for its test merchant."""
    settings_saved(table_payments=True, environment="live")
    payment, _order = started(1050)
    assert payment.environment == "live"
    run("redsys.settings.update", {"environment": "test"})
    refused(notice_of(payment))
    assert unchanged(payment)


def test_another_business_never_takes_the_notice_of_a_payment_of_this_one(payment, hub_b):
    with use_hub(hub_b):
        run("redsys.settings.set_key", {"key": SECRET}, ctx_for(scope=B))
        refused(notice_of(payment), sender(B))
    assert unchanged(payment)
