"""«Your check» adds up for the customer about to pay it (ONLINE_ORDER-F06, REDSYS-F03): its lines, each at its price
with its own discount, less what the check's discount takes off, make its total to the cent, with prices that carry VAT
and with prices that do not, whether or not the customer may pay it by card. What is charged is the till's total."""

import pytest

from apps.combo.tests.conftest import ALCOHOL, FOOD, GENERIC, pick
from apps.redsys.models import Payment
from apps.redsys.tests.conftest import deployment, notice_of, notify, settings_saved
from apps.sale.models.sales import Sale

from .conftest import HUB_DB, ctx_for, employee, make_product, make_table, regenerate, run, visitor

__all__ = ["deployment"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "deployment")]


@pytest.fixture(params=[True, False], ids=["with VAT", "without VAT"])
def prices_carry_vat(request) -> bool:
    run("sale.settings.update", {"default_tax_included": request.param}, ctx_for("hub_owner"))
    return request.param


@pytest.fixture(params=[True, False], ids=["to pay", "only shown"])
def paid_from_the_table(request) -> bool:
    settings_saved(table_payments=request.param)
    return request.param


@pytest.fixture
def table():
    return make_table("4")


@pytest.fixture
def code(table) -> str:
    return regenerate(table)


@pytest.fixture
def check_id(table, menu_of_the_day) -> str:
    """The table's check with a burger, two waters, a set menu with a supplement, prawns by weight and a glass of wine:
    three rates of VAT and amounts no discount divides evenly."""
    opened = str(run("table.session.open", {"table_id": str(table.id)}, employee()).order_id)
    combo, lentils, hake = menu_of_the_day
    prawns = make_product("Prawns", price=2399, sku="PRA", tax=FOOD, unit="kg", pricing_unit="kg")
    dishes = [
        (make_product("Burger", price=1355, sku="BUR", tax=FOOD), "1"),
        (make_product("Water", price=199, sku="AGU", tax=GENERIC), "2"),
        (prawns, "0.347"),
        (make_product("Wine", price=333, sku="VIN", tax=ALCOHOL), "1"),
    ]
    for product, quantity in dishes:
        run("sale.order.add_line", {"order_id": opened, "product_id": str(product.id), "quantity": quantity}, employee())
    menu = {"order_id": opened, "combo_id": str(combo.id), "choices": [*pick(lentils), *pick(hake)]}
    run("sale.order.add_combo_line", menu, employee())
    return opened


def check(code: str):
    return run("online_order.public.check", {"code": code}, visitor())


def till(check_id: str):
    return run("sale.checkout.preview", {"order_id": check_id}, employee())


def line_id(check_id: str, name: str) -> str:
    return next(str(line.order_line_id) for line in till(check_id).lines if line.name == name)


def discount(check_id: str, **what) -> None:
    run("sale.order.set_discount", {"order_id": check_id, "discount_percent": "0", **what}, ctx_for("hub_manager"))


def line_discount(check_id: str, name: str = "Burger", percent: str = "15") -> None:
    data = {"order_id": check_id, "line_id": line_id(check_id, name), "discount_percent": percent}
    run("sale.order.set_line_discount", data, ctx_for("hub_manager"))


def comp(check_id: str) -> None:
    data = {"order_id": check_id, "line_id": line_id(check_id, "Wine"), "is_gift": True, "gift_reason": "Regular"}
    run("sale.order.update_line", data, ctx_for("hub_manager"))


def charge_a_part_with_a_tip(check_id: str) -> None:
    """The burger charged at the till with a tip on top: the rest is what the table has left."""
    run("tip.settings.update", {"enabled": True})
    run(
        "sale.sale.complete",
        {
            "idempotency_key": "a-part-of-it",
            "order_id": check_id,
            "line_ids": [line_id(check_id, "Burger")],
            "payments": [{"method": "card", "extra": 200, "extra_label": "Tip"}],
        },
    )


def amounts(said) -> list[int]:
    return [line.amount for line in said.lines]


#: What is done to the check before its own discount, and that discount.
CASES = {
    "no discount": (None, {}),
    "a percent": (None, {"discount_percent": "10"}),
    "a percent with decimals": (None, {"discount_percent": "33.33"}),
    "an amount": (None, {"discount_amount": 777}),
    "a line's": (line_discount, {}),
    "a line's and a percent": (line_discount, {"discount_percent": "10"}),
    "a line's and an amount": (line_discount, {"discount_amount": 777}),
    "a comp and a percent": (comp, {"discount_percent": "10"}),
    "a part paid with a tip and a percent": (charge_a_part_with_a_tip, {"discount_percent": "10"}),
    "a part paid with a tip and an amount": (charge_a_part_with_a_tip, {"discount_amount": 777}),
}


@pytest.mark.parametrize("case", CASES)
def test_the_lines_less_the_discount_make_the_total(case, prices_carry_vat, paid_from_the_table, code, check_id):
    before, off = CASES[case]
    if before:
        before(check_id)
    undiscounted = check(code)
    assert undiscounted.discount == 0
    if off:
        discount(check_id, **off)
    said, charged = check(code), till(check_id)
    assert said.payable is paid_from_the_table
    assert sum(amounts(said)) - said.discount == said.total == charged.total
    # The check's discount leaves each line at its price: it is said in its own row.
    assert amounts(said) == amounts(undiscounted)
    assert (said.discount > 0) is bool(off)
    if prices_carry_vat:
        assert amounts(said) == [line.listed_amount for line in charged.lines]
        assert said.discount == charged.ticket_discount_amount


def test_a_comp_comes_to_nothing_and_a_line_keeps_its_own_discount(prices_carry_vat, code, check_id):
    full = {line.name: line.amount for line in check(code).lines}
    line_discount(check_id, "Water", "50")
    comp(check_id)
    discount(check_id, discount_percent="10")
    now = {line.name: line.amount for line in check(code).lines}
    assert now["Wine"] == 0
    assert now["Water"] == pytest.approx(full["Water"] / 2, abs=1)
    assert now["Burger"] == pytest.approx(full["Burger"], abs=1)


@pytest.mark.parametrize("off", [{"discount_percent": "10"}, {"discount_amount": 777}], ids=["percent", "amount"])
def test_a_check_split_in_two_adds_up_whole(off, prices_carry_vat, paid_from_the_table, code, check_id):
    discount(check_id, **off)
    [session] = run("table.session.by_order", {"order_id": check_id}, employee()).rows
    run("table.session.split", {"id": str(session.id), "line_ids": [line_id(check_id, "Burger")]}, employee())
    said = check(code)
    assert (len(said.lines), said.payable) == (5, False)
    assert said.discount > 0
    assert sum(amounts(said)) - said.discount == said.total


def test_what_the_bank_and_the_till_charge_is_the_total_the_check_said(prices_carry_vat, code, check_id):
    settings_saved(table_payments=True)
    line_discount(check_id)
    discount(check_id, discount_percent="10")
    said, due = check(code), till(check_id).total
    run("online_order.public.pay", {"code": code, "order_id": check_id, "version": said.version}, visitor())
    attempt = Payment.objects.get()
    assert (said.total, attempt.amount) == (due, due)
    # The staff reads in the payment what the customer had before them, and it makes what was paid.
    kept = run("redsys.payment.get", {"id": str(attempt.id)})
    assert ([line.amount for line in kept.lines], kept.discount) == (amounts(said), said.discount)
    assert sum(line.amount for line in kept.lines) - kept.discount == kept.amount
    notify(notice_of(attempt))
    attempt.refresh_from_db()
    assert (attempt.status, Sale.objects.get().total) == ("paid", due)
