"""A refund by its id, as Invoicing names it (INVOICE-F09, INVOICE-F10): the sale it gives back, what it gave back and
the number of its rectifying invoice. Only the system asks for it, and it locks nothing."""

import pytest
from live.context import OperationContext, system_context
from live.errors import NotFound, PermissionDenied
from live.operations import get

from apps.sale.models.refunds import Refund
from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, A, B, run
from base.models import Membership
from base.permissions import permissions_of_role
from base.tenancy.context import use_hub

pytestmark = HUB_DB

REFUND = "sale.refund.get"


def read(refund_id, scope=A):
    return run(REFUND, {"refund_id": str(refund_id)}, system_context(scope))


@pytest.fixture
def refunded(product) -> Refund:
    """Two coffees charged by card, one of them given back."""
    product()
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "refund-get-0001", "lines": [{"product": "COF", "quantity": "2"}], "payments": [{"method": "card"}]},
    )
    payment = Sale.objects.get(pk=sale.id).payments.get()
    refund = run(
        "sale.sale.refund",
        {"sale_id": str(sale.id), "reason": "Cold", "allocations": [{"payment_id": str(payment.id), "amount": 150}]},
    )
    return Refund.objects.select_related("sale").get(pk=refund.refund_id)


def test_the_system_reads_a_refund_with_the_sale_it_gives_back(refunded):
    found = read(refunded.id)
    assert (found.id, found.sale_id, found.sale_number, found.currency) == (
        refunded.id,
        refunded.sale_id,
        refunded.sale.number,
        "EUR",
    )
    assert (found.total, found.reason, found.created_by) == (150, "Cold", refunded.created_by)
    assert (found.invoice_status, found.invoice_number, found.invoice_type) == (
        refunded.invoice_status,
        refunded.invoice_number,
        refunded.invoice_type,
    )


def test_a_refund_that_does_not_exist_is_not_found(refunded):
    with pytest.raises(NotFound) as gone:
        read(refunded.sale_id)
    assert gone.value.code == "sale.refund_not_found"


def test_a_refund_of_another_business_is_not_found_in_this_one(refunded, hub_b):
    with use_hub(hub_b), pytest.raises(NotFound):
        read(refunded.id, scope=B)
    assert read(refunded.id).id == refunded.id


@pytest.mark.parametrize("role", Membership.Role.values)
def test_no_role_may_read_it_only_the_system(refunded, role):
    op = get(REFUND)
    assert op.permission not in permissions_of_role(role)
    person = OperationContext(scope=A, actor="ana", permissions=permissions_of_role(role))
    with pytest.raises(PermissionDenied):
        op(person, op.input.model_validate({"refund_id": str(refunded.id)}))
