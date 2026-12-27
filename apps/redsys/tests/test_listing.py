"""The online payments as the staff reads them (REDSYS-F07, REDSYS-F08): the list, newest first, with its search, its
status filter and its pages; one payment with what was paid, its sale and its refunds; and how many receipts are left
to print. Everyone who sees the online payments sees all of them, the employee too: a sale opens in Sales only for
whoever Sales lets see it."""

import uuid
from datetime import timedelta

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied

from apps.redsys.models import Payment, Refund
from base.models import Membership
from base.permissions import access_for
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, make_payment, make_refund, open_check, run

pytestmark = HUB_DB


@pytest.fixture
def now():
    return timezone.now()


def person(make_user, name: str, role: str) -> OperationContext:
    """``name``, signed in to business A with ``role``, with what their role holds."""
    user = make_user(name, host=A.key, role=role)
    return OperationContext(scope=A, actor=user, permissions=access_for(user, A), language="es")


def charged_by(ctx: OperationContext, key: str):
    """A check of a drink charged by card by whoever ``ctx`` is: their sale."""
    order = open_check(1050)
    return run("sale.sale.complete", {"idempotency_key": key, "order_id": str(order.id), "payments": [{"method": "card"}]}, ctx)


def listed(ctx: OperationContext | None = None, **params) -> list[str]:
    return [row.order_number for row in run("redsys.payment.list", params, ctx).rows]


@pytest.fixture
def three(now):
    """Three payments of three tables, the newest last made."""
    return [
        make_payment("261200000001", title="Mesa 4", created_at=now - timedelta(hours=2)),
        make_payment("261200000002", title="Terraza 2", status=Payment.Status.NOT_PAID, created_at=now - timedelta(hours=1)),
        make_payment("261200000003", title="Mesa 12", status=Payment.Status.TEST, created_at=now),
    ]


def test_the_list_goes_from_the_newest_to_the_oldest(three):
    assert listed() == ["261200000003", "261200000002", "261200000001"]


def test_a_check_s_title_or_an_order_number_finds_its_payments(three):
    assert listed(search="terraza") == ["261200000002"]
    assert listed(search="mesa") == ["261200000003", "261200000001"]
    assert listed(search="0000001") == ["261200000001"]


def test_the_status_filter_keeps_those_in_that_status(three):
    assert listed(status="not_paid") == ["261200000002"]


def test_the_list_sorts_by_the_column_asked_both_ways(three):
    assert listed(sort="created_at", dir="asc") == ["261200000001", "261200000002", "261200000003"]
    assert listed(sort="title", dir="asc") == ["261200000003", "261200000001", "261200000002"]
    assert listed(sort="order_number", dir="desc") == ["261200000003", "261200000002", "261200000001"]
    assert listed(sort="status", dir="asc")[0] == "261200000002"


def test_the_list_sorts_by_amount():
    make_payment("261200000011", amount=900)
    make_payment("261200000012", amount=300)
    assert listed(sort="amount", dir="asc") == ["261200000012", "261200000011"]


def test_a_column_it_cannot_sort_by_is_refused():
    from pydantic import ValidationError

    from apps.redsys.schemas.listing import PaymentListIn

    with pytest.raises(ValidationError):
        PaymentListIn(sort="receipt_pending")
    with pytest.raises(ValidationError):
        PaymentListIn(dir="up")


def test_a_page_says_how_many_there_are_on_every_page(three):
    page = run("redsys.payment.list", {"limit": 1, "offset": 1})
    assert ([row.order_number for row in page.rows], page.total, page.limit, page.offset) == (["261200000002"], 3, 1, 1)


def test_a_row_says_what_its_screen_shows():
    payment = make_payment(status=Payment.Status.PARTLY_REFUNDED, receipt_pending=True)
    make_refund(payment, amount=500, status=Refund.Status.DONE)
    make_refund(payment, amount=300, status=Refund.Status.PENDING)
    [row] = run("redsys.payment.list", {}).rows
    assert row.model_dump() == {
        "id": payment.id,
        "created_at": payment.created_at,
        "title": "Mesa 4",
        "amount": 2550,
        "refunded": 500,
        "order_number": "261200000001",
        "status": "partly_refunded",
        "sale_id": None,
        "receipt_pending": True,
        "receipt": None,
    }


def test_a_row_says_its_receipt_as_the_screen_does_and_none_before_it_has_a_sale():
    make_payment("261200000001", status=Payment.Status.PAID, sale_id=uuid.uuid7(), receipt_pending=True)
    make_payment("261200000002", status=Payment.Status.PAID, sale_id=uuid.uuid7(), receipt_pending=False)
    make_payment("261200000003", status=Payment.Status.UNCONFIRMED)
    rows = run("redsys.payment.list", {"sort": "order_number", "dir": "asc"}).rows
    assert [row.receipt for row in rows] == ["pending", "printed", None]


def test_one_payment_has_what_was_paid_its_refunds_and_who_decided_it(now):
    lines = [{"id": "0193e1a0-0000-7000-8000-000000000001", "name": "Caña", "quantity": "2", "unit": "unit",
              "modifiers": [], "components": [], "is_child": False, "amount": 500}]  # fmt: skip
    payment = make_payment(
        lines=lines, status=Payment.Status.NOT_PAID, authorization_code="", decided_by="Marta", decided_at=now
    )
    refund = make_refund(payment, reason=Refund.Reason.REJECTED, status=Refund.Status.FAILED, response_code="SIS0057")
    shown = run("redsys.payment.get", {"id": str(payment.id)})
    assert [(line.name, line.quantity, line.amount) for line in shown.lines] == [("Caña", 2, 500)]
    assert (shown.environment, shown.sale, shown.decided_by, shown.decided_at) == ("test", None, "Marta", now)
    assert [(each.id, each.amount, each.reason, each.status, each.response_code) for each in shown.refunds] == [
        (refund.id, 500, "rejected", "failed", "SIS0057")
    ]


@pytest.mark.parametrize(("amount", "discount"), [(450, 50), (500, 0)], ids=["discounted", "kept without its discount"])
def test_the_lines_of_a_payment_less_the_check_s_discount_make_what_was_paid(amount, discount):
    line = {"id": "0193e1a0-0000-7000-8000-000000000001", "name": "Caña", "quantity": "2", "unit": "unit",
            "modifiers": [], "components": [], "is_child": False, "amount": 500}  # fmt: skip
    payment = make_payment(lines=[line], amount=amount)
    assert run("redsys.payment.get", {"id": str(payment.id)}).discount == discount


def test_an_unknown_payment_is_not_found():
    with pytest.raises(NotFound) as refused:
        run("redsys.payment.get", {"id": "0193e1a0-0000-7000-8000-00000000dead"})
    assert refused.value.code == "redsys.payment_not_found"


def test_the_receipts_left_to_print_are_counted():
    make_payment("261200000001", status=Payment.Status.PAID, receipt_pending=True)
    make_payment("261200000002", status=Payment.Status.PAID, receipt_pending=False)
    make_payment("261200000003", status=Payment.Status.REFUND_PENDING)
    assert run("redsys.payment.count_to_print", {}).count == 1


class TestWhoSeesWhat:
    @pytest.fixture
    def staff(self, make_user):
        return {
            "ana": person(make_user, "ana", Membership.Role.EMPLOYEE),
            "bea": person(make_user, "bea", Membership.Role.EMPLOYEE),
            "marta": person(make_user, "marta", Membership.Role.MANAGER),
        }

    @pytest.fixture
    def paid(self, staff):
        """A payment of a sale Ana charged, one of Bea's and one nobody has charged yet."""
        ana, bea = charged_by(staff["ana"], "ana-0001"), charged_by(staff["bea"], "bea-0001")
        return {
            "ana": make_payment("261200000001", status=Payment.Status.PAID, sale_id=ana.id),
            "bea": make_payment("261200000002", status=Payment.Status.PAID, sale_id=bea.id),
            "nobody": make_payment("261200000003"),
            "numbers": {"ana": ana.number, "bea": bea.number},
        }

    def test_an_employee_sees_every_online_payment_not_only_those_of_their_sales(self, staff, paid):
        assert "sale.view_all_sales" not in staff["ana"].permissions
        assert sorted(listed(staff["ana"])) == ["261200000001", "261200000002", "261200000003"]
        assert run("redsys.payment.count_to_print", {}, staff["ana"]).count == 0

    def test_an_employee_reads_the_number_of_someone_else_s_sale_and_it_does_not_open_for_them(self, staff, paid):
        shown = run("redsys.payment.get", {"id": str(paid["bea"].id)}, staff["ana"])
        assert (shown.sale.id, shown.sale.number, shown.sale.opens) == (paid["bea"].sale_id, paid["numbers"]["bea"], False)
        with pytest.raises(NotFound):
            run("sale.sale.get", {"sale_id": str(paid["bea"].sale_id)}, staff["ana"])

    def test_an_employee_s_own_sale_opens_for_them(self, staff, paid):
        shown = run("redsys.payment.get", {"id": str(paid["ana"].id)}, staff["ana"])
        assert (shown.sale.number, shown.sale.opens) == (paid["numbers"]["ana"], True)

    def test_whoever_sees_everyone_s_sales_opens_each_one(self, staff, paid):
        assert "sale.view_all_sales" in staff["marta"].permissions
        for whose in ("ana", "bea"):
            assert run("redsys.payment.get", {"id": str(paid[whose].id)}, staff["marta"]).sale.opens

    def test_whoever_sees_the_online_payments_and_no_sales_reads_one_and_its_sale_does_not_open(self, staff, paid):
        cashier = OperationContext(scope=A, actor=staff["ana"].actor, permissions=frozenset({"redsys.view_payment"}))
        shown = run("redsys.payment.get", {"id": str(paid["bea"].id)}, cashier)
        assert (shown.sale.number, shown.sale.opens) == (paid["numbers"]["bea"], False)
        with pytest.raises(PermissionDenied):
            run("sale.sale.get", {"sale_id": str(paid["bea"].sale_id)}, cashier)

    def test_without_seeing_the_online_payments_nothing_is_read(self, staff, paid):
        nobody = OperationContext(scope=A, actor=staff["ana"].actor, permissions=frozenset({"sale.view_sale"}))
        for name, data in (("redsys.payment.list", {}), ("redsys.payment.get", {"id": str(paid["ana"].id)})):
            with pytest.raises(PermissionDenied):
                run(name, data, nobody)


class TestAnotherBusiness:
    def test_its_payments_are_neither_listed_nor_counted_nor_found_here(self, hub_b):
        mine = make_payment("261200000001", status=Payment.Status.PAID, receipt_pending=True)
        with use_hub(hub_b):
            theirs = make_payment("261200000002", status=Payment.Status.PAID, receipt_pending=True)
            assert listed(ctx_for(scope=B)) == ["261200000002"]
        assert listed() == ["261200000001"]
        assert run("redsys.payment.count_to_print", {}).count == 1
        with pytest.raises(NotFound):
            run("redsys.payment.get", {"id": str(theirs.id)})
        assert run("redsys.payment.get", {"id": str(mine.id)}).order_number == "261200000001"
