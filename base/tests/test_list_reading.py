"""Reading a list whole: any registered list of an app, called by its name with the context of whoever asks, page after
page up to the whole filtered set, each row once, in the order the list was asked for; with the columns that person
sees and the amounts its rows hold. What is not a list is no list here, and a list too long is refused before its
rows are read."""

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.errors import PermissionDenied
from live.models import OutboxEvent

from apps.customer.models import Customer
from apps.inventory.models import Product
from base import list_reading
from base.models.relay import EventDelivery
from base.schemas.approvals import ApprovalOut
from base.permissions import permissions_of_role
from base.tenancy.tests.business import A, HUB_DB, in_business_a

__all__ = ["in_business_a"]


def ctx_with(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions), language="en")


def admin() -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=permissions_of_role("hub_admin"), language="en")


def names(ctx: OperationContext, operation: str, params: dict, most: int = 50_000) -> list[str]:
    return [row.name for page in list_reading.pages(ctx, operation, params, most=most) for row in page]


# What a list is


def test_a_list_is_a_registered_read_that_answers_a_page_of_rows():
    assert list_reading.list_operation("customer.customer.list").name == "customer.customer.list"
    assert list_reading.list_operation("inventory.product.list").name == "inventory.product.list"


@pytest.mark.parametrize(
    "name",
    ["base.approval.list", "base.failed_event.list", "base.person.list", "base.role.list", "base.event.list"],
)
def test_the_platforms_own_lists_are_lists_though_their_rows_are_named_after_what_they_hold(name):
    assert list_reading.list_operation(name).name == name


def test_the_rows_of_the_approvals_are_its_approvals_not_the_actions_its_filter_offers():
    approvals = list_reading.list_operation("base.approval.list")
    assert list_reading.row_schema(approvals) is ApprovalOut
    assert "operation" in list_reading.columns(admin(), approvals)


@pytest.mark.parametrize(
    "name",
    [
        "customer.customer.get",  # a read of one row
        "customer.customer.create",  # a write
        "customer.customer.missing",  # nothing registered under it
        "base.session.me",  # a read with no rows
        "invoice.catalog_item.search",  # the first rows of a search: a limit and no offset to page with
        "",
    ],
)
def test_what_is_not_a_list_is_none(name):
    assert list_reading.list_operation(name) is None


def test_the_columns_are_the_fields_of_its_rows_the_person_sees():
    product_list = list_reading.list_operation("inventory.product.list")
    seen = list_reading.columns(ctx_with("inventory.view_product"), product_list)
    assert "price" in seen and "name" in seen
    assert "cost" not in seen
    assert "cost" in list_reading.columns(admin(), product_list)


def test_the_amounts_are_the_columns_its_schema_marks_as_money():
    product_list = list_reading.list_operation("inventory.product.list")
    assert {"price", "cost"} <= list_reading.money_columns(product_list)
    assert "name" not in list_reading.money_columns(product_list)


# Reading it


@HUB_DB
def test_every_page_is_read_once_in_the_order_it_was_asked():
    for number in range(230):
        Customer.objects.create(name=f"Customer {number:03}")
    read = names(admin(), "customer.customer.list", {"sort": "name", "descending": True})
    assert read == [f"Customer {number:03}" for number in reversed(range(230))]


@HUB_DB
def test_its_filters_and_its_search_apply_and_its_paging_is_its_own():
    Customer.objects.create(name="Ana", is_active=True)
    Customer.objects.create(name="Bea", is_active=False)
    Customer.objects.create(name="Berta", is_active=False)
    asked = {"is_active": False, "search": "Ber", "limit": 1, "offset": 5}
    assert names(admin(), "customer.customer.list", asked) == ["Berta"]


@HUB_DB
def test_a_list_longer_than_the_most_asked_is_refused_by_its_first_page():
    for name in ("Ana", "Bea", "Carla"):
        Customer.objects.create(name=name)
    with pytest.raises(list_reading.TooManyRows) as refused:
        names(admin(), "customer.customer.list", {}, most=2)
    assert refused.value.total == 3
    assert names(admin(), "customer.customer.list", {}, most=3) == ["Ana", "Bea", "Carla"]


@HUB_DB
def test_a_list_the_person_may_not_read_is_refused_as_its_own_read_refuses_it():
    Product.objects.create(name="Caña", sku="CANA", price=180)
    with pytest.raises(PermissionDenied):
        names(ctx_with("customer.view"), "inventory.product.list", {})


@HUB_DB
def test_a_row_a_new_one_pushes_to_the_next_page_is_not_read_twice(monkeypatch):
    for number in range(150):
        Customer.objects.create(name=f"Customer {number:03}")
    real = list_reading.platform.call
    calls = []

    def a_new_customer_after_the_first_page(*args, **kwargs):
        page = real(*args, **kwargs)
        calls.append(page)
        if len(calls) == 1:
            Customer.objects.create(name="Customer 000a")
        return page

    monkeypatch.setattr(list_reading.platform, "call", a_new_customer_after_the_first_page)
    read = names(admin(), "customer.customer.list", {"sort": "name"})
    assert len(read) == len(set(read)) == 150
    assert read[99] == "Customer 099"


def failed_event(number: int) -> None:
    """An event the relay gave up handing to Invoicing, the ``number``-th in time."""
    at = timezone.now() - timezone.timedelta(minutes=number)
    event = OutboxEvent.objects.create(
        scope_kind=A.kind, scope_key=A.key, name="sale.sale.completed", payload={"n": number}, created_at=at
    )
    EventDelivery.objects.create(
        event=event, app_label="invoice", status=EventDelivery.Status.DEAD, attempts=8, next_attempt_at=at
    )


@HUB_DB
def test_a_paged_list_whose_rows_are_not_named_rows_is_read_page_after_page():
    for number in range(130):
        failed_event(number)
    read = [row for page in list_reading.pages(admin(), "base.failed_event.list", {}, most=50_000) for row in page]
    assert len(read) == len({row.id for row in read}) == 130


@HUB_DB
def test_a_list_without_paging_is_read_whole_in_one_call_and_refused_whole_when_too_long():
    keys = [row.key for page in list_reading.pages(admin(), "base.role.list", {}, most=50_000) for row in page]
    assert keys and len(keys) == len(set(keys))
    with pytest.raises(list_reading.TooManyRows) as refused:
        list(list_reading.pages(admin(), "base.role.list", {}, most=len(keys) - 1))
    assert refused.value.total == len(keys)
