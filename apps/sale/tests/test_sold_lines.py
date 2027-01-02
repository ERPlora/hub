"""The lines of the sales, one per row (SALE-F43): each with its sale and what was sold, found by the same filters as the
sales list, read by the same people (an employee, the lines of their own sales) and paged as it pages, only in the
business's own database."""

import datetime as dt
import inspect
import json
from decimal import Decimal

import pytest
from live.context import OperationContext, system_context
from live.errors import PermissionDenied
from live.operations import registry

from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HOST, HUB_DB, A, B, ctx_for, professional, run
from base import assistant
from base.tenancy.context import use_hub

pytestmark = HUB_DB

CARD = [{"method": "card"}]


@pytest.fixture
def menu(product):
    """A coffee of 1,50 in Inventory's category «Drinks», and a lunch of 12,00 in none."""
    coffee = product("Coffee", "COF", 150, "restaurant.drink")
    drinks = run("inventory.category.create", {"name": "Drinks"}, system_context(A))
    run("inventory.product_category.add", {"product": "COF", "category_id": str(drinks.id)}, system_context(A))
    lunch = product("Lunch", "LUN", 1200, "restaurant.food")
    return {"coffee": coffee, "drinks": drinks, "lunch": lunch}


def charge(key: str, *lines: dict, ctx: OperationContext | None = None, **more):
    lines = lines or ({"product": "COF", "quantity": "2"}, {"product": "LUN"})
    return run("sale.sale.complete", {"idempotency_key": key, "lines": list(lines), "payments": CARD, **more}, ctx)


def listed(ctx: OperationContext | None = None, **params):
    return run("sale.sale_line.list", params, ctx)


def sold(page) -> list[tuple[str, str]]:
    return [(row.number, row.name) for row in page.rows]


# What each row says


def test_each_line_charged_is_a_row_with_its_sale_and_what_was_sold(menu):
    sale = Sale.objects.get(pk=charge("lines-key-0001").id)
    coffee, lunch = listed(sort="created_at", dir="asc").rows
    assert (coffee.id, lunch.id) == tuple(sale.lines.order_by("position").values_list("id", flat=True))
    for row in (coffee, lunch):
        assert (row.sale_id, row.number, row.business_day, row.created_at, row.status) == (
            sale.id,
            sale.number,
            sale.business_day,
            sale.created_at,
            "completed",
        )
        assert (row.currency, row.currency_decimals) == ("EUR", 2)
    assert (coffee.product_id, coffee.name, coffee.category_id) == (menu["coffee"].id, "Coffee", menu["drinks"].id)
    assert (coffee.quantity, coffee.unit_price, coffee.discount_percent, coffee.line_total) == (
        Decimal("2"),
        150,
        Decimal("0"),
        300,
    )
    assert (lunch.product_id, lunch.name, lunch.category_id, lunch.line_total) == (menu["lunch"].id, "Lunch", None, 1200)


def test_a_line_says_its_own_discount_and_its_total_after_it(menu):
    run("sale.settings.update", {"max_discount_percent": 10})
    order = run("sale.order.open", {"lines": [{"product": "COF", "quantity": "2"}]})
    ref = {"order_id": str(order.id), "line_id": str(order.lines[0].id)}
    run("sale.order.set_line_discount", {**ref, "discount_percent": "10"})
    run("sale.sale.complete", {"idempotency_key": "lines-discount-01", "order_id": str(order.id), "payments": CARD})
    (row,) = listed().rows
    assert (row.discount_percent, row.line_total) == (Decimal("10.00"), 270)


def test_a_line_says_who_served_its_sale(menu):
    lucia = professional("Lucía")
    charge("lines-staff-0001", staff_id=str(lucia))
    charge("lines-staff-0002")
    assert {row.staff_id for row in listed(staff_id=str(lucia)).rows} == {lucia}
    assert {row.staff_id for row in listed().rows} == {lucia, None}


def refund(sale, amount: int, *lines: dict) -> None:
    allocation = {"payment_id": str(sale.payments[0].id), "amount": amount}
    run("sale.sale.refund", {"sale_id": str(sale.id), "reason": "Cold", "allocations": [allocation], "lines": list(lines)})


def test_each_line_says_what_it_counts_as_sold_and_the_lines_add_up_to_the_sales_figures(menu):
    """Reports adds up what each product sold from these lines: a sale that took a coffee back, or gave money back
    alone, kept every line's whole total, so the products added up to more than Sales. Each line comes with what it
    counts as sold, sharing out what went back as the figures by professional do; a voided sale's lines, nothing."""
    given_back, money_back, voided = (charge(f"lines-sold-000{n}") for n in range(1, 4))
    coffee = Sale.objects.get(pk=given_back.id).lines.get(name="Coffee")
    refund(given_back, 150, {"line_id": str(coffee.id), "quantity": "1"})
    refund(money_back, 300)
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    rows = listed(sort="created_at", dir="asc").rows
    assert [(row.sale_id, row.name, row.revenue) for row in rows] == [
        (given_back.id, "Coffee", 150),
        (given_back.id, "Lunch", 1200),
        (money_back.id, "Coffee", 240),
        (money_back.id, "Lunch", 960),
        (voided.id, "Coffee", 0),
        (voided.id, "Lunch", 0),
    ]
    assert sum(row.revenue for row in rows) == run("sale.sale.stats", {}).total_revenue == 2550


def test_each_line_says_how_much_of_it_counts_as_sold_without_what_came_back_or_a_voided_sale(menu):
    """«46 bottles of water for 11,80 €», with the water at 2,00 €: Reports added up the units charged, also those
    that came back and those of the voided sales, while what each line sold in money took them off. Each line comes
    with how much of it counts as sold, as its money does: the quantity charged minus what came back with its sale's
    refunds, nothing of a voided sale; money given back alone takes no unit back."""
    given_back, money_back, all_back, voided = (charge(f"lines-units-000{n}") for n in range(1, 5))
    coffee = Sale.objects.get(pk=given_back.id).lines.get(name="Coffee")
    refund(given_back, 150, {"line_id": str(coffee.id), "quantity": "1"})
    refund(money_back, 300)
    back = {line.name: str(line.id) for line in Sale.objects.get(pk=all_back.id).lines.all()}
    refund(all_back, 150, {"line_id": back["Coffee"], "quantity": "1"})
    refund(all_back, 1350, {"line_id": back["Coffee"], "quantity": "1"}, {"line_id": back["Lunch"], "quantity": "1"})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    rows = listed(sort="created_at", dir="asc").rows
    assert [(row.sale_id, row.name, row.quantity, row.sold_quantity) for row in rows] == [
        (given_back.id, "Coffee", Decimal("2"), Decimal("1")),
        (given_back.id, "Lunch", Decimal("1"), Decimal("1")),
        (money_back.id, "Coffee", Decimal("2"), Decimal("2")),
        (money_back.id, "Lunch", Decimal("1"), Decimal("1")),
        (all_back.id, "Coffee", Decimal("2"), Decimal("0")),
        (all_back.id, "Lunch", Decimal("1"), Decimal("0")),
        (voided.id, "Coffee", Decimal("2"), Decimal("0")),
        (voided.id, "Lunch", Decimal("1"), Decimal("0")),
    ]


def test_what_is_sold_by_weight_counts_the_kilos_left_once_part_of_them_came_back(product):
    product("Ribeye", "RIB", 5200, "restaurant.food", unit="kg")
    sale = charge("lines-weight-0001", {"product": "RIB", "quantity": "0.750"})
    (line,) = Sale.objects.get(pk=sale.id).lines.all()
    refund(sale, 1300, {"line_id": str(line.id), "quantity": "0.250"})
    ((quantity, sold_quantity),) = [(row.quantity, row.sold_quantity) for row in listed().rows]
    assert (quantity, sold_quantity) == (Decimal("0.750"), Decimal("0.500"))


# Found by the sales list's filters


def test_the_filters_of_the_sales_list_find_the_lines_of_the_sales_they_find(menu, today):
    by_card = charge("lines-filter-0001")
    in_cash = charge("lines-filter-0002", payments=[{"method": "cash", "tendered": 1500}])
    assert {row.number for row in listed(payment_method_name="Cash").rows} == {in_cash.number}
    assert sold(listed(number=by_card.number, sort="created_at", dir="asc")) == [
        (by_card.number, "Coffee"),
        (by_card.number, "Lunch"),
    ]
    assert listed(date_from=today, date_to=today).total == 4
    assert listed(date_from=today + dt.timedelta(days=1)).total == 0
    assert listed(status="voided").total == 0


def test_the_search_finds_the_lines_of_what_was_sold_by_its_name_and_still_those_of_a_sale_by_its_number(menu):
    """«How many Coffee did I sell?» reads the lines searched by the product's name: only its lines, not the rest of
    the sales it was sold in. The sale's number and customer still find all the lines of that sale."""
    both = charge("lines-search-0001", customer_name="Ana López")
    lunch = charge("lines-search-0002", {"product": "LUN"})
    assert sold(listed(search="coffee")) == [(both.number, "Coffee")]
    assert sold(listed(search="Lunch", sort="created_at", dir="asc")) == [(both.number, "Lunch"), (lunch.number, "Lunch")]
    assert sold(listed(search=lunch.number)) == [(lunch.number, "Lunch")]
    assert sold(listed(search="lopez", sort="created_at", dir="asc")) == [(both.number, "Coffee"), (both.number, "Lunch")]
    assert listed(search="Tea").total == 0


def test_the_sales_lists_search_finds_every_line_of_the_sales_it_finds_and_never_by_what_was_sold(menu):
    """What Reports copies of a sales list searched for «López» when it is analysed: the lines of the sales that list
    showed, which the lines' own search narrows by what was sold."""
    ana = charge("lines-sale-search-0001", customer_name="Ana López")
    charge("lines-sale-search-0002")
    in_order = {"sort": "created_at", "dir": "asc"}
    assert sold(listed(sale_search="lopez", **in_order)) == [(ana.number, "Coffee"), (ana.number, "Lunch")]
    assert sold(listed(sale_search=ana.number, **in_order)) == [(ana.number, "Coffee"), (ana.number, "Lunch")]
    assert sold(listed(sale_search="lopez", search="Lunch")) == [(ana.number, "Lunch")]
    assert listed(sale_search="Lunch").total == 0


# Paged and ordered as a list


def test_the_lines_come_in_pages_in_the_order_their_sales_were_charged_and_the_receipt_s(menu):
    numbers = [charge(f"lines-page-000{n}").number for n in range(3)]
    first = listed(sort="created_at", dir="asc", limit=4)
    rest = listed(sort="created_at", dir="asc", limit=4, offset=4)
    assert (first.total, first.limit, rest.offset) == (6, 4, 4)
    in_order = [(number, name) for number in numbers for name in ("Coffee", "Lunch")]
    assert sold(first) + sold(rest) == in_order
    assert sold(listed()) == in_order[::-1]
    assert sold(listed(sort="number", dir="asc")) == in_order


# Who reads them


def http_lines(client) -> list[dict]:
    response = client.get("/api/sale/sale_lines", HTTP_HOST=HOST)
    assert response.status_code == 200, response.content
    return response.json()["rows"]


def test_an_employee_reads_only_the_lines_of_their_own_sales_and_a_manager_everyones(menu, people):
    for name in ("ana", "bea"):
        body = {"idempotency_key": f"lines-own-{name}-0001", "lines": [{"product": "COF"}], "payments": CARD}
        response = people[name][1].post("/api/sale/sales", json.dumps(body), content_type="application/json", HTTP_HOST=HOST)
        assert response.status_code == 201, response.content
    numbers = {name: Sale.objects.get(idempotency_key=f"lines-own-{name}-0001").number for name in ("ana", "bea")}
    assert [row["number"] for row in http_lines(people["ana"][1])] == [numbers["ana"]]
    assert [row["number"] for row in http_lines(people["bea"][1])] == [numbers["bea"]]
    assert {row["number"] for row in http_lines(people["marta"][1])} == set(numbers.values())


def test_without_the_permission_to_see_sales_nothing_is_read(menu):
    charge("lines-denied-0001")
    with pytest.raises(PermissionDenied):
        listed(OperationContext(scope=A, actor="x", permissions=frozenset({"inventory.view_product"})))


def test_a_business_reads_only_the_lines_of_its_own_sales(menu, hub_b):
    mine = charge("lines-tenant-0001")
    with use_hub(hub_b):
        data = {"name": "Tea", "sku": "TEA", "price": 200, "tax_category_key": "restaurant.drink"}
        run("inventory.product.create", data, system_context(B))
        theirs = charge("lines-tenant-0002", {"product": "TEA"}, ctx=ctx_for(scope=B))
        assert sold(listed(ctx_for(scope=B))) == [(theirs.number, "Tea")]
    assert {row.sale_id for row in listed().rows} == {mine.id}


def test_the_lines_are_read_by_reports_the_api_and_the_assistant_which_never_adds_a_page_of_them():
    """What sells most is asked in a Reports notebook, which calculates it over every line: a page of 100 lines would
    answer it from a part, and the model is told so."""
    lines = registry["sale.sale_line.list"]
    assert lines.expose_api is True
    assert assistant.tools.is_tool(lines)
    assert "never added up" in inspect.getdoc(lines.fn) and "Reports" in inspect.getdoc(lines.fn)
