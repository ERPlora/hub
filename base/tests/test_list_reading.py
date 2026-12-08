"""Reading a list whole: any registered list of an app, called by its name with the context of whoever asks, page after
page up to the whole filtered set, each row once, in the order the list was asked for; with the columns that person
sees and the amounts its rows hold. What is not a list is no list here, and a list too long is refused before its
rows are read."""

import pytest
from live.context import OperationContext
from live.errors import PermissionDenied

from apps.customer.models import Customer
from apps.inventory.models import Product
from base import list_reading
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


@pytest.mark.parametrize("name", ["tip.report.get", "tip.payout.due", "customer.customer.by_phone"])
def test_a_read_that_answers_all_its_rows_at_once_is_a_list_too(name):
    assert list_reading.list_operation(name).name == name


@pytest.mark.parametrize(
    "name",
    [
        "customer.customer.get",  # a read of one row
        "customer.customer.create",  # a write
        "customer.customer.missing",  # nothing registered under it
        "base.session.me",  # a read with no rows
        "kitchen.ticket.notices",  # its last rows only: it takes a limit but no offset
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
def test_a_list_answered_at_once_is_read_in_one_call_with_its_filters_and_refused_when_too_long(monkeypatch):
    for name in ("Ana", "Bea", "Carla"):
        Customer.objects.create(name=name, phone="+34600111222")
    Customer.objects.create(name="Dora", phone="+34600999888")
    real = list_reading.platform.call
    calls = []
    monkeypatch.setattr(list_reading.platform, "call", lambda *args: calls.append(args[2]) or real(*args))
    asked = {"phone": "+34 600 111 222", "limit": 1, "offset": 5}
    assert names(admin(), "customer.customer.by_phone", asked) == ["Ana", "Bea", "Carla"]
    assert calls == [{"phone": "+34 600 111 222"}]
    with pytest.raises(list_reading.TooManyRows) as refused:
        names(admin(), "customer.customer.by_phone", asked, most=2)
    assert refused.value.total == 3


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
