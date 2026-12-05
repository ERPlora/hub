"""The staff's routes over the online payments and their refunds (REDSYS-F07 to REDSYS-F11): each runs its operation
with the permissions of whoever calls. Whoever sees the online payments and nothing of Sales reads a payment with its
sale and prints its receipt; only who decides the payments decides them; an API key reads them and decides them as far
as its maker may and its actions say."""

import pytest
from django.test import Client

from apps.redsys.apps import VIEW_PAYMENT
from apps.redsys.models import Payment, Refund
from base.models import Membership
from base.models.roles import BusinessRole
from base.permissions import permissions_of_role
from base.roles import OFF, ON
from base.tenancy.context import use_hub
from base.tests.roles import held_by

from .conftest import HUB_DB, A, make_payment, make_refund, run
from .test_api import call
from .test_receipts import TILL, paid

pytestmark = HUB_DB

__all__ = ["paid"]


def signed_in(make_user, name: str, role: str) -> Client:
    client = Client()
    client.force_login(make_user(name, host=A.key, role=role))
    return client


@pytest.fixture
def cashier(make_user) -> Client:
    """Someone whose role of the business sees the online payments and nothing else: no sale of Sales is theirs to read."""
    user = make_user("caja", host=A.key, role=Membership.Role.EMPLOYEE)
    states = dict.fromkeys(permissions_of_role(Membership.Role.EMPLOYEE), OFF) | {VIEW_PAYMENT: ON}
    held_by(user, BusinessRole.objects.create(name="Online payments", origin=Membership.Role.EMPLOYEE, states=states))
    client = Client()
    client.force_login(user)
    return client


def test_whoever_sees_the_online_payments_and_nothing_of_sales_reads_one_with_its_sale_and_prints_it(cashier, paid):
    refused = call(cashier, "GET", f"/sale/sales/detail?sale_id={paid.sale_id}")
    assert refused.status_code == 403, refused.content
    run("printing.printer.create", TILL)
    shown = call(cashier, "GET", f"/redsys/payments/detail?id={paid.id}")
    document = call(cashier, "GET", f"/redsys/payments/receipt?id={paid.id}")
    printed = call(cashier, "POST", "/redsys/payments/print_receipt", {"id": str(paid.id)})
    assert [answer.status_code for answer in (shown, document, printed)] == [200, 200, 200], printed.content
    assert (shown.json()["sale"]["id"], shown.json()["sale"]["opens"]) == (str(paid.sale_id), False)
    assert (document.json()["sale"]["id"], printed.json()["queued"]) == (str(paid.sale_id), True)
    assert call(cashier, "GET", "/redsys/payments/count_to_print").json() == {"count": 0}


def test_an_employee_lists_them_and_counts_the_receipts_but_neither_decides_nor_counts_the_refunds(make_user, paid):
    ana = signed_in(make_user, "ana", Membership.Role.EMPLOYEE)
    listed = call(ana, "GET", "/redsys/payments?search=mesa")
    assert (listed.status_code, [row["id"] for row in listed.json()["rows"]]) == (200, [str(paid.id)])
    assert call(ana, "GET", "/redsys/payments/count_to_print").json() == {"count": 1}
    refund = make_refund(make_payment("261200000009", status=Payment.Status.REFUND_PENDING), status=Refund.Status.FAILED)
    for method, path, body in (
        ("POST", "/redsys/payments/mark_not_paid", {"id": str(paid.id)}),
        ("POST", "/redsys/refunds/mark_done", {"id": str(refund.id)}),
        ("GET", "/redsys/refunds/count_pending", None),
    ):
        answer = call(ana, method, path, body)
        assert (answer.status_code, answer.json()["error"]["code"]) == (403, "permission_denied"), path


def test_the_manager_decides_a_payment_and_settles_a_refund(make_user):
    marta = signed_in(make_user, "marta", Membership.Role.MANAGER)
    unconfirmed = make_payment("261200000001")
    refund = make_refund(make_payment("261200000002", status=Payment.Status.REFUND_PENDING), status=Refund.Status.FAILED)
    assert call(marta, "GET", "/redsys/refunds/count_pending").json() == {"count": 1}
    shown = call(marta, "GET", f"/redsys/refunds/detail?id={refund.id}")
    assert (shown.status_code, shown.json()["order_number"]) == (200, "261200000002")
    decided = call(marta, "POST", "/redsys/payments/mark_not_paid", {"id": str(unconfirmed.id)})
    settled = call(marta, "POST", "/redsys/refunds/mark_done", {"id": str(refund.id)})
    assert [answer.json()["status"] for answer in (decided, settled)] == ["not_paid", "partly_refunded"]
    again = call(marta, "POST", "/redsys/payments/mark_paid", {"id": str(unconfirmed.id)})
    assert (again.status_code, again.json()["error"]["code"]) == (409, "redsys.payment_decided")
    assert call(marta, "GET", "/redsys/refunds/count_pending").json() == {"count": 0}


def test_marking_as_paid_and_retrying_a_refund_run_their_own_operation(make_user, on_production):
    marta = signed_in(make_user, "marta", Membership.Role.MANAGER)
    unconfirmed = make_payment("261200000001")
    refund = make_refund(make_payment("261200000002", status=Payment.Status.REFUND_PENDING), status=Refund.Status.FAILED)
    paid = call(marta, "POST", "/redsys/payments/mark_paid", {"id": str(unconfirmed.id)})
    # A payment of the test terminal where money is real: marked as paid it is a test payment, never «not paid».
    assert (paid.status_code, paid.json()["status"]) == (200, "test"), paid.content
    asked = call(marta, "POST", "/redsys/refunds/retry", {"id": str(refund.id)})
    assert asked.status_code == 200, asked.content
    refund.refresh_from_db()
    assert (refund.status, refund.resolved_by) == (Refund.Status.PENDING, "")


def a_key(owner: Client, client: Client, *actions: str) -> dict:
    """The header of an API key the owner makes that may do ``actions`` on Redsys."""
    made = call(owner, "POST", "/keys", {"name": "Contabilidad", "rate_per_minute": 60, "scopes": {"redsys": list(actions)}})
    assert made.status_code == 200, made.content
    return {"HTTP_AUTHORIZATION": f"Bearer {made.json()['token']}"}


def test_an_api_key_reads_them_and_decides_them_only_if_it_may_update(client, make_user):
    owner = signed_in(make_user, "boss", Membership.Role.OWNER)
    reader, decider = a_key(owner, client, "read"), a_key(owner, client, "read", "update")
    payment = make_payment()
    assert call(client, "GET", "/redsys/payments", **reader).json()["total"] == 1
    refused = call(client, "POST", "/redsys/payments/mark_not_paid", {"id": str(payment.id)}, **reader)
    assert refused.status_code == 403
    decided = call(client, "POST", "/redsys/payments/mark_not_paid", {"id": str(payment.id)}, **decider)
    assert (decided.status_code, decided.json()["status"]) == (200, "not_paid"), decided.content


def test_another_business_s_payments_and_refunds_are_not_reached_by_this_one_s_routes(make_user, hub_b):
    marta = signed_in(make_user, "marta", Membership.Role.MANAGER)
    with use_hub(hub_b):
        theirs = make_payment("261200000007", status=Payment.Status.REFUND_PENDING, receipt_pending=True)
        refund = make_refund(theirs, status=Refund.Status.FAILED)
    assert call(marta, "GET", "/redsys/payments").json()["total"] == 0
    for path, code in (
        (f"/redsys/payments/detail?id={theirs.id}", "redsys.payment_not_found"),
        (f"/redsys/refunds/detail?id={refund.id}", "redsys.refund_not_found"),
    ):
        answer = call(marta, "GET", path)
        assert (answer.status_code, answer.json()["error"]["code"]) == (404, code), path
    settled = call(marta, "POST", "/redsys/refunds/mark_done", {"id": str(refund.id)})
    assert (settled.status_code, settled.json()["error"]["code"]) == (404, "redsys.refund_not_found")
    counts = [call(marta, "GET", f"/redsys/{path}").json()["count"] for path in ("payments/count_to_print", "refunds/count_pending")]
    assert counts == [0, 0]
    with use_hub(hub_b):
        assert Refund.objects.get(pk=refund.pk).status == Refund.Status.FAILED
