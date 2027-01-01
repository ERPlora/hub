"""The reads of the sale app (SALE-F06, F17, F21, F22, F28, F29, F31, F34–F36), each ``READ ONLY``."""

import dataclasses
import datetime as dt
from decimal import Decimal
from pathlib import Path
from uuid import uuid7

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone, translation
from live.errors import NotFound, PermissionDenied

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.sales import Sale
from apps.sale.schemas.checkout import BreakdownOut, PreviewLineOut, PreviewOut
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from base.tenancy.context import current_alias
from base.tests.typed_operations import ts_fields

pytestmark = HUB_DB

EMPLOYEE = "hub_employee"


@pytest.fixture
def catalog(product):
    product("Coffee", "COF", 121, "product.generic")
    product("Water", "WAT", 110, "restaurant.drink")
    product("Steak", "STK", 1800, "restaurant.food")


def charge(key: str, lines=({"product": "COF"},), **more):
    return run(
        "sale.sale.complete", {"idempotency_key": key, "lines": list(lines), **more}
    )


def set_day(sale, day: dt.date, at: dt.datetime | None = None) -> None:
    """Moves a sale to another business day (what a sale charged that day would have)."""
    Sale.objects.filter(pk=sale.id).update(
        business_day=day, created_at=at or dt.datetime.combine(day, dt.time(12), dt.UTC)
    )


# ── The sales list ──────────────────────────────────────────────────────────────────────────────


def test_the_list_newest_first_with_search_by_number_or_customer(catalog, customer):
    ana = customer("Ana López")
    first = charge("list-key-0001", customer_id=str(ana.id))
    second = charge(
        "list-key-0002", lines=[{"product": "STK"}], payments=[{"method": "card"}]
    )
    page = run("sale.sale.list", {})
    assert [row.id for row in page.rows] == [second.id, first.id] and page.total == 2
    row = page.rows[1]
    assert (
        row.number,
        row.customer_name,
        row.payment_method_name,
        row.total,
        row.status,
    ) == (first.number, "Ana López", "Cash", 121, "completed")
    assert [r.id for r in run("sale.sale.list", {"search": "lópez"}).rows] == [first.id]
    assert [
        r.id for r in run("sale.sale.list", {"search": second.number[-4:]}).rows
    ] == [second.id]
    # The method is filtered, never searched: the screen shows it translated.
    assert run("sale.sale.list", {"search": "Cash"}).rows == []
    assert [
        r.id for r in run("sale.sale.list", {"payment_method_name": "Card"}).rows
    ] == [second.id]


def test_the_list_filters_by_status_days_total_and_staff(catalog):
    staff = uuid7()
    old = charge("list-key-0001")
    big = charge("list-key-0002", lines=[{"product": "STK"}], staff_id=str(staff))
    voided = charge("list-key-0003")
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "x"})
    set_day(old, dt.date(2026, 9, 1))
    assert [r.id for r in run("sale.sale.list", {"status": "voided"}).rows] == [
        voided.id
    ]
    assert [
        r.id
        for r in run(
            "sale.sale.list", {"date_from": "2026-09-01", "date_to": "2026-09-01"}
        ).rows
    ] == [old.id]
    assert {
        r.id
        for r in run("sale.sale.list", {"date_from": str(timezone.localdate())}).rows
    } == {big.id, voided.id}
    assert [r.id for r in run("sale.sale.list", {"total_min": 1000}).rows] == [big.id]
    assert [r.id for r in run("sale.sale.list", {"staff_id": str(staff)}).rows] == [
        big.id
    ]


def test_the_list_sorts_numbers_as_numbers_and_pages(catalog):
    sales = [charge(f"list-key-{i:04}") for i in range(3)]
    Sale.objects.filter(pk=sales[0].id).update(number="20260901-10000", sequence=10000)
    Sale.objects.filter(pk=sales[1].id).update(number="20260901-2000", sequence=2000)
    Sale.objects.filter(pk=sales[2].id).update(number="20260901-0999", sequence=999)
    Sale.objects.update(business_day=dt.date(2026, 9, 1))
    rows = run("sale.sale.list", {"sort": "number", "dir": "asc"}).rows
    assert [row.number for row in rows] == [
        "20260901-0999",
        "20260901-2000",
        "20260901-10000",
    ]
    page = run(
        "sale.sale.list", {"sort": "number", "dir": "asc", "limit": 1, "offset": 1}
    )
    assert ([row.number for row in page.rows], page.total) == (["20260901-2000"], 3)


def test_a_partly_refunded_sale_says_what_is_left(catalog):
    sale = charge(
        "list-key-0001", lines=[{"product": "STK"}], payments=[{"method": "card"}]
    )
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "x",
            "allocations": [{"payment_id": str(sale.payments[0].id), "amount": 300}],
        },
    )
    (row,) = run("sale.sale.list", {}).rows
    assert (row.status, row.refunded_total, row.refundable_total) == (
        "completed",
        300,
        1500,
    )


def test_a_row_says_whether_the_sale_has_refunds_also_one_of_no_money(catalog):
    # A refund that gave back only a voucher's session moves no money: the row still says the sale has
    # refunds, so the screen offers «Refund» and never «Void» (the server refuses voiding it).
    from apps.sale.models.refunds import Refund

    plain = charge("list-key-0002", payments=[{"method": "card"}])
    session_only = charge("list-key-0003", payments=[{"method": "card"}])
    Refund.objects.create(sale_id=session_only.id, total=0, reason="the session")
    rows = {row.id: row for row in run("sale.sale.list", {}).rows}
    assert (rows[plain.id].has_refunds, rows[session_only.id].has_refunds) == (False, True)
    assert rows[session_only.id].refunded_total == 0


def test_an_employee_reads_the_sales_and_their_figures_and_nobody_else_does(catalog):
    charge("list-key-0001")
    employee = ctx_for(EMPLOYEE)
    assert run("sale.sale.list", {}, employee).total == 1
    assert run("sale.sale.stats", {}, employee).count == 1
    with pytest.raises(PermissionDenied):
        run("sale.sale.stats", {}, dataclasses.replace(employee, permissions=frozenset({"base.view_business_totals"})))


# ── One sale ────────────────────────────────────────────────────────────────────────────────────


def test_a_sale_by_its_id_or_its_number(catalog):
    sale = charge(
        "get-key-0001",
        lines=[{"product": "COF", "quantity": "2"}],
        payments=[{"method": "cash", "tendered": 500}],
    )
    found = run("sale.sale.get", {"sale": sale.number})
    assert found.id == sale.id and found.change_total == 258 and len(found.lines) == 1
    assert found.lines[0].returned_quantity == Decimal("0")
    with pytest.raises(NotFound):
        run("sale.sale.get", {"sale_id": str(uuid7())})


def test_the_factory_methods_read_in_the_readers_language(catalog):
    sale = charge("get-key-0001")
    with translation.override("es"):
        found = run("sale.sale.get", {"sale_id": str(sale.id)}, ctx_for(language="es"))
    assert (
        found.payments[0].method_name == "Efectivo"
        and found.payment_method_name == "Efectivo"
    )


def test_a_sale_by_its_attempt_key(catalog):
    sale = charge("key-lookup-01")
    assert (
        run(
            "sale.sale.by_idempotency_key", {"idempotency_key": "key-lookup-01"}
        ).sale.id
        == sale.id
    )
    assert (
        run("sale.sale.by_idempotency_key", {"idempotency_key": "key-lookup-02"}).found
        is False
    )


# ── Figures ─────────────────────────────────────────────────────────────────────────────────────


def test_the_figures_of_a_period(catalog):
    today = timezone.localdate()
    one = charge(
        "stats-key-0001", lines=[{"product": "STK"}], payments=[{"method": "card"}]
    )  # 1800
    two = charge(
        "stats-key-0002",
        lines=[{"product": "STK"}],
        discount_percent="50",
        payments=[{"method": "card"}],
    )
    voided = charge("stats-key-0003")
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "x"})
    run(
        "sale.sale.refund",
        {
            "sale_id": str(one.id),
            "reason": "x",
            "allocations": [{"payment_id": str(one.payments[0].id), "amount": 300}],
        },
    )
    old = charge("stats-key-0004")
    set_day(old, today - dt.timedelta(days=40))
    stats = run("sale.sale.stats", {"date_from": str(today), "date_to": str(today)})
    assert (stats.count, stats.voided_count) == (2, 1)
    assert stats.total_revenue == 1800 + 900 - 300
    assert stats.refunded_total == 300 and stats.discount_total == 900
    assert stats.avg_ticket == (1800 + 900 - 300) // 2
    assert (
        stats.net_total == one.subtotal + two.subtotal
        and stats.tax_total == one.tax_total + two.tax_total
    )
    assert run("sale.sale.stats", {}).count == 3


def test_a_sale_refunded_in_full_still_counts_as_a_ticket_with_no_revenue(catalog):
    sale = charge(
        "stats-key-0001", lines=[{"product": "STK"}], payments=[{"method": "card"}]
    )
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "x",
            "allocations": [{"payment_id": str(sale.payments[0].id), "amount": 1800}],
        },
    )
    stats = run("sale.sale.stats", {})
    assert (stats.count, stats.total_revenue) == (1, 0)


def test_today_and_the_last_seven_days(catalog):
    today = timezone.localdate()
    charge("days-key-0001")
    two_days_ago = charge(
        "days-key-0002", lines=[{"product": "STK"}], payments=[{"method": "card"}]
    )
    set_day(two_days_ago, today - dt.timedelta(days=2))
    eight_days_ago = charge("days-key-0003")
    set_day(eight_days_ago, today - dt.timedelta(days=8))
    voided = charge("days-key-0004")
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "x"})
    assert run("sale.sale.today", {}).model_dump() == {
        "day": today,
        "total": 121,
        "tickets": 1,
    }
    rows = run("sale.sale.last_7_days", {}).rows
    assert [row.day for row in rows] == [
        today - dt.timedelta(days=d) for d in range(6, -1, -1)
    ]
    assert [row.total for row in rows] == [0, 0, 0, 0, 1800, 0, 121]


def test_by_professional_the_lines_staff_wins_over_the_sales(catalog):
    ana, luis = uuid7(), uuid7()
    charge(
        "staff-key-0001",
        lines=[{"product": "STK", "staff_id": str(luis)}, {"product": "COF"}],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    charge("staff-key-0002", lines=[{"product": "COF"}], staff_id=str(ana))
    charge("staff-key-0003", lines=[{"product": "COF"}])
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.sales_count, row.gross_total) for row in rows] == [
        (luis, 1, 1800),
        (ana, 2, 242),
    ]
    assert all(row.net_total + row.tax_total == row.gross_total for row in rows)


def give_back(sale, amount: int, *lines: dict):
    """A refund of ``amount`` cents on the sale's first tender, returning ``lines`` (SALE-F31)."""
    return run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "returned",
            "allocations": [{"payment_id": str(sale.payments[0].id), "amount": amount}],
            "lines": list(lines),
        },
    )


def test_by_professional_a_refund_comes_off_who_sold_what_came_back(catalog):
    # flow: STAFF-F21: what each one sold
    # squares with the period's revenue to the cent, refunds taken off, so a commission is never paid
    # on money that went back.
    ana, luis, bea = uuid7(), uuid7(), uuid7()
    card = [{"method": "card"}]
    # 1 of Luis's 2 steaks comes back for 10.00: all of it comes off Luis, nothing off Ana.
    first = charge(
        "refund-staff-0001",
        lines=[{"product": "STK", "quantity": "2", "staff_id": str(luis)}, {"product": "COF"}],
        staff_id=str(ana),
        payments=card,
    )
    steaks = next(line for line in first.lines if line.sku == "STK")
    give_back(first, 1000, {"line_id": str(steaks.id), "quantity": "1"})
    # Money only, all of it: Bea's sale is refunded whole.
    second = charge(
        "refund-staff-0002", lines=[{"product": "STK"}], staff_id=str(bea), payments=card
    )
    give_back(second, 1800)
    # Money only, a part: shared by what each one's lines charged (1.21 and 1.10 → 0.52 and 0.48).
    third = charge(
        "refund-staff-0003",
        lines=[{"product": "COF"}, {"product": "WAT", "staff_id": str(luis)}],
        staff_id=str(ana),
        payments=card,
    )
    give_back(third, 100)
    charge("refund-staff-0004", staff_id=str(ana))
    rows = run("sale.sale.by_staff", {}).rows
    assert [
        (row.staff_id, row.sales_count, row.gross_total, row.refunded_total, row.total_revenue)
        for row in rows
    ] == [
        (luis, 2, 3710, 1048, 2662),
        (ana, 3, 363, 52, 311),
        (bea, 1, 1800, 1800, 0),
    ]
    assert sum(row.total_revenue for row in rows) == run("sale.sale.stats", {}).total_revenue == 2973


def test_by_professional_money_back_on_a_line_worth_nothing_is_shared_by_what_charged(catalog):
    ana, luis = uuid7(), uuid7()
    sale = charge(
        "refund-staff-0005",
        lines=[{"product": "COF", "is_gift": True}, {"product": "STK", "staff_id": str(luis)}],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    comp = next(line for line in sale.lines if line.is_gift)
    # The comp comes back with 10.00: it charged nothing, so the money comes off what did charge.
    give_back(sale, 1000, {"line_id": str(comp.id)})
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.gross_total, row.refunded_total, row.total_revenue) for row in rows] == [
        (luis, 1800, 1000, 800),
        (ana, 0, 0, 0),
    ]


def test_by_professional_several_lines_back_share_the_money_by_what_came_back(catalog):
    ana, luis = uuid7(), uuid7()
    sale = charge(
        "refund-staff-0007",
        lines=[
            {"product": "STK", "quantity": "2", "staff_id": str(luis)},
            {"product": "COF", "quantity": "3"},
        ],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    steaks, coffees = sorted(sale.lines, key=lambda line: line.sku != "STK")
    # 1 steak of 2 (18.00) and the 3 coffees (3.63) come back for 10.00: 8.32 and 1.68.
    give_back(
        sale,
        1000,
        {"line_id": str(steaks.id), "quantity": "1"},
        {"line_id": str(coffees.id)},
    )
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.refunded_total, row.total_revenue) for row in rows] == [
        (luis, 832, 2768),
        (ana, 168, 195),
    ]


def test_by_professional_a_refund_belongs_to_the_day_of_its_sale(catalog):
    ana = uuid7()
    today = timezone.localdate()
    yesterday = today - dt.timedelta(days=1)
    sale = charge(
        "refund-staff-0006", lines=[{"product": "STK"}], staff_id=str(ana), payments=[{"method": "card"}]
    )
    give_back(sale, 500)
    set_day(sale, yesterday)
    charge("refund-staff-0008", staff_id=str(ana))
    [row] = run("sale.sale.by_staff", {"date_from": today}).rows
    assert (row.gross_total, row.refunded_total, row.total_revenue) == (121, 0, 121)
    [row] = run("sale.sale.by_staff", {"date_to": yesterday}).rows
    assert (row.gross_total, row.refunded_total, row.total_revenue) == (1800, 500, 1300)


def test_by_professional_a_weighed_line_partly_back_weighs_the_quantity_returned(catalog, product):
    # Reviewer regression (hub#93): a decimal quantity (by weight) shares the money by what came back.
    product("Prawns", "PRW", 1200, "restaurant.food", unit="kg")
    ana, luis = uuid7(), uuid7()
    sale = charge(
        "refund-staff-0009",
        lines=[{"product": "PRW", "quantity": "1.5", "staff_id": str(luis)}, {"product": "COF"}],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    prawns = next(line for line in sale.lines if line.sku == "PRW")
    coffee = next(line for line in sale.lines if line.sku == "COF")
    # 0.5 kg of 1.5 kg (6.00 of 18.00) and the coffee (1.21) come back for 7.21: 6.00 and 1.21.
    give_back(sale, 721, {"line_id": str(prawns.id), "quantity": "0.5"}, {"line_id": str(coffee.id)})
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.gross_total, row.refunded_total, row.total_revenue) for row in rows] == [
        (luis, 1800, 600, 1200),
        (ana, 121, 121, 0),
    ]
    assert sum(row.total_revenue for row in rows) == run("sale.sale.stats", {}).total_revenue == 1200


def test_by_professional_several_refunds_of_one_sale_add_up_and_square_with_the_revenue(catalog):
    # Reviewer regression (hub#93): three refunds of one sale, one of them money only.
    ana, luis = uuid7(), uuid7()
    sale = charge(
        "refund-staff-0010",
        lines=[{"product": "STK", "quantity": "2", "staff_id": str(luis)}, {"product": "COF"}],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    steaks = next(line for line in sale.lines if line.sku == "STK")
    give_back(sale, 1800, {"line_id": str(steaks.id), "quantity": "1"})
    give_back(sale, 100)  # money only, over what is left (18.00 : 1.21): 0.94 and 0.06
    # The last steak back for 18.00: its line only has 17.06 left, so the 0.94 over goes to the coffee.
    give_back(sale, 1800, {"line_id": str(steaks.id), "quantity": "1"})
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.refunded_total, row.total_revenue) for row in rows] == [
        (ana, 100, 21),
        (luis, 3600, 0),
    ]
    stats = run("sale.sale.stats", {})
    assert sum(row.refunded_total for row in rows) == stats.refunded_total == 3700
    assert sum(row.total_revenue for row in rows) == stats.total_revenue == 21


def test_by_professional_money_back_after_a_line_came_back_whole_never_takes_it_below_zero(catalog, product):
    # Orchestrator finding (hub#93, round 1): money only, after another refund returned a line whole, is
    # shared by what each line has left to give back, never by what it charged.
    product("Cut", "CUT", 1000, "product.generic")
    x, y = uuid7(), uuid7()
    sale = charge(
        "refund-staff-0013",
        lines=[{"product": "CUT", "staff_id": str(x)}, {"product": "CUT", "staff_id": str(y)}],
        payments=[{"method": "card"}],
    )
    first = sale.lines[0]
    give_back(sale, 1000, {"line_id": str(first.id)})
    give_back(sale, 500)
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.gross_total, row.refunded_total, row.total_revenue) for row in rows] == [
        (y, 1000, 500, 500),
        (x, 1000, 1000, 0),
    ]
    assert sum(row.total_revenue for row in rows) == run("sale.sale.stats", {}).total_revenue == 500


def test_by_professional_money_only_after_two_partial_refunds_of_a_line_weighs_what_is_left(catalog):
    ana, luis = uuid7(), uuid7()
    sale = charge(
        "refund-staff-0014",
        lines=[{"product": "STK", "quantity": "3", "staff_id": str(luis)}, {"product": "COF"}],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    steaks = next(line for line in sale.lines if line.sku == "STK")
    give_back(sale, 1800, {"line_id": str(steaks.id), "quantity": "1"})
    give_back(sale, 1800, {"line_id": str(steaks.id), "quantity": "1"})
    # 10.00 of money only, over what is left: 18.00 of steak and 1.21 of coffee → 9.37 and 0.63.
    give_back(sale, 1000)
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.refunded_total, row.total_revenue) for row in rows] == [
        (luis, 4537, 863),
        (ana, 63, 58),
    ]
    assert sum(row.total_revenue for row in rows) == run("sale.sale.stats", {}).total_revenue == 921


def test_by_professional_refunds_of_two_sales_interleaved_in_time_keep_each_sale_apart(catalog):
    # Reviewer regression (hub#93, round 1): the refunds of a sale are taken together, in their order,
    # even when another sale's refund was made between them; a group split by time would start that
    # sale over from what it charged and share money only on a line already given back whole.
    ana, luis, bea = uuid7(), uuid7(), uuid7()
    first = charge(
        "refund-staff-0015",
        lines=[{"product": "STK", "staff_id": str(luis)}, {"product": "COF"}],
        staff_id=str(ana),
        payments=[{"method": "card"}],
    )
    other = charge("refund-staff-0016", staff_id=str(bea), payments=[{"method": "card"}])
    steak = next(line for line in first.lines if line.sku == "STK")
    give_back(first, 1800, {"line_id": str(steak.id)})
    give_back(other, 50)
    give_back(first, 100)  # money only: all of it to the coffee, the steak has nothing left
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.gross_total, row.refunded_total, row.total_revenue) for row in rows] == [
        (bea, 121, 50, 71),
        (ana, 121, 100, 21),
        (luis, 1800, 1800, 0),
    ]
    assert sum(row.total_revenue for row in rows) == run("sale.sale.stats", {}).total_revenue == 92


def test_by_professional_lines_nobody_served_keep_their_refund_out_of_the_rows(catalog):
    # Reviewer regression (hub#93): what nobody served is neither a row nor a refund of anyone, and the
    # rows plus it still square with the period's revenue.
    ana = uuid7()
    nobody = charge("refund-staff-0011", lines=[{"product": "STK"}], payments=[{"method": "card"}])
    give_back(nobody, 500)
    mixed = charge(
        "refund-staff-0012",
        lines=[{"product": "STK"}, {"product": "COF", "staff_id": str(ana)}],
        payments=[{"method": "card"}],
    )
    give_back(mixed, 1921)  # all of it: 18.00 to nobody, 1.21 to Ana
    rows = run("sale.sale.by_staff", {}).rows
    assert [(row.staff_id, row.gross_total, row.refunded_total, row.total_revenue) for row in rows] == [
        (ana, 121, 121, 0),
    ]
    unattributed_revenue = (1800 - 500) + (1800 - 1800)
    revenue = run("sale.sale.stats", {}).total_revenue
    assert sum(row.total_revenue for row in rows) + unattributed_revenue == revenue == 1300


def test_by_professional_reads_a_fixed_number_of_queries_whatever_the_refunds(catalog):
    # Reviewer regression (hub#93): no query per refund or per sale (the rows, the refunds and two prefetches).
    ana = uuid7()
    for i in range(6):
        sale = charge(
            f"refund-staff-n1-{i}",
            lines=[{"product": "STK"}, {"product": "COF"}],
            staff_id=str(ana),
            payments=[{"method": "card"}],
        )
        give_back(sale, 100)
        give_back(sale, 50)
    with CaptureQueriesContext(connections[current_alias()]) as captured:
        [row] = run("sale.sale.by_staff", {}).rows
    assert row.refunded_total == 900
    assert len(captured) <= 12, [query["sql"][:80] for query in captured]


def test_the_business_day():
    assert run("sale.business_day.get", {}).today == timezone.localdate()


# ── The preview of a charge ─────────────────────────────────────────────────────────────────────


def test_the_preview_values_a_check_without_writing_anything(catalog):
    order = run(
        "sale.order.open",
        {"lines": [{"product": "COF", "quantity": "2"}, {"product": "WAT"}]},
    )
    preview = run("sale.checkout.preview", {"order_id": str(order.id)})
    assert (
        preview.total,
        preview.subtotal,
        preview.tax_total,
        preview.lines_count,
    ) == (352, 300, 52, 2)
    assert (preview.order_version, preview.cash_limit, preview.ticket_limit) == (
        order.version,
        100000,
        300000,
    )
    assert [line.line_total for line in preview.lines] == [242, 110]
    assert Sale.objects.count() == 0


def test_the_preview_of_some_lines_or_of_loose_ones(catalog):
    order = run("sale.order.open", {"lines": [{"product": "COF"}, {"product": "STK"}]})
    part = run(
        "sale.checkout.preview",
        {"order_id": str(order.id), "line_ids": [str(order.lines[1].id)]},
    )
    assert (part.total, part.lines_count) == (1800, 1)
    loose = run(
        "sale.checkout.preview",
        {"lines": [{"product": "STK"}], "discount_percent": "10"},
    )
    assert (loose.total, loose.discount_amount, loose.order_id) == (1620, 180, None)


def test_the_preview_says_what_a_ticket_percent_takes_off_not_zero(product):
    # hub#457 (SALE-F14, SALE-F21): 2 espressos and a cheesecake, 8.50, with 10 % off the check. The till's
    # «Ticket discount» row and the bill read it here: 0.85, never the fixed amount's 0.
    product("Espresso", "ESP", 150, "restaurant.drink")
    product("Cheesecake", "CHK", 550, "restaurant.food")
    order = run(
        "sale.order.open",
        {"lines": [{"product": "ESP", "quantity": "2"}, {"product": "CHK"}]},
    )
    ref = {"order_id": str(order.id)}
    run("sale.order.set_discount", {**ref, "discount_percent": "10"})
    whole = run("sale.checkout.preview", ref)
    assert (whole.total, whole.ticket_discount_amount, whole.discount_amount) == (765, 85, 85)
    # Charging only the cheesecake, the 10 % comes off it too (SALE-F22): 0.55 of 5.50.
    part = run(
        "sale.checkout.preview", {**ref, "line_ids": [str(order.lines[1].id)]}
    )
    assert (part.total, part.ticket_discount_amount) == (495, 55)
    # A fixed amount on top is shared between the charges by what each takes: 0.43 of 0.65 comes off the cheesecake
    # (0.4206… rounded up).
    run("sale.order.set_discount", {**ref, "discount_percent": "10", "discount_amount": 65})
    assert run("sale.checkout.preview", ref).ticket_discount_amount == 150
    assert run("sale.checkout.preview", {**ref, "line_ids": [str(order.lines[1].id)]}).ticket_discount_amount == 55 + 43
    # Loose lines (a counter sale) say it the same way.
    loose = run(
        "sale.checkout.preview",
        {"lines": [{"product": "CHK"}], "discount_percent": "10"},
    )
    assert loose.ticket_discount_amount == 55


CHECKOUT_TS = Path(__file__).resolve().parents[3] / "frontend" / "generated" / "operation-types" / "sale.ts"


@pytest.mark.parametrize(
    ("interface", "schema"),
    [("PreviewOut", PreviewOut), ("PreviewLineOut", PreviewLineOut), ("BreakdownOut", BreakdownOut)],
)
def test_the_typed_preview_declares_its_schema_fields(interface, schema):
    # The till and the checkout read the preview through these TypeScript types (vue-tsc checks them): a field
    # the schema answers and the type does not declare is invisible to them, as the limits' currency was
    # (hub#1122, as hub#942 in Pricing).
    assert ts_fields(interface, CHECKOUT_TS) == set(schema.model_fields)


# ── Open checks ─────────────────────────────────────────────────────────────────────────────────


def test_the_open_checks_newest_first(catalog):
    first = run(
        "sale.order.open", {"label": "Ana — terrace", "lines": [{"product": "COF"}]}
    )
    second = run("sale.order.open", {"label": "Table 4"})
    closed = run("sale.order.open", {"lines": [{"product": "COF"}]})
    run("sale.order.void", {"order_id": str(closed.id)})
    page = run("sale.order.list", {})
    assert [row.id for row in page.rows] == [second.id, first.id]
    assert (
        page.rows[1].label,
        page.rows[1].provisional_total,
        page.rows[1].lines_count,
    ) == ("Ana — terrace", 121, 1)
    assert [row.id for row in run("sale.order.list", {"search": "terr"}).rows] == [
        first.id
    ]
    assert [row.id for row in run("sale.order.list", {"status": "voided"}).rows] == [
        closed.id
    ]


def test_a_check_shows_only_the_lines_left_to_charge(catalog):
    order = run("sale.order.open", {"lines": [{"product": "COF"}, {"product": "STK"}]})
    run(
        "sale.sale.complete",
        {
            "idempotency_key": "order-key-01",
            "order_id": str(order.id),
            "line_ids": [str(order.lines[0].id)],
        },
    )
    left = run("sale.order.get", {"order_id": str(order.id)})
    assert (
        [line.name for line in left.lines] == ["Steak"]
        and left.lines_count == 1
        and left.provisional_total == 1800
    )
    with pytest.raises(NotFound):
        run("sale.order.get", {"order_id": str(uuid7())})


# ── Catalogues and settings ─────────────────────────────────────────────────────────────────────


def test_the_payment_methods_say_which_ones_the_settings_allow():
    run("sale.payment_method.create", {"name": "Bizum", "type": "other"})
    run("sale.payment_method.create", {"name": "Transfer", "type": "transfer"})
    rows = run("sale.payment_method.list", {}).rows
    assert [(row.name, row.type, row.allowed) for row in rows] == [
        ("Cash", "cash", True),
        ("Card", "card", True),
        ("Bizum", "other", True),
        ("Transfer", "transfer", False),
    ]
    with translation.override("es"):
        names = [
            row.display_name
            for row in run("sale.payment_method.list", {}, ctx_for(language="es")).rows
        ]
    assert names[:2] == ["Efectivo", "Tarjeta"]
    PaymentMethod.objects.filter(name="Bizum").update(is_active=False)
    assert "Bizum" not in [row.name for row in run("sale.payment_method.list", {}).rows]


def test_the_settings_read_the_factory_values_until_saved():
    settings = run("sale.settings.get", {})
    assert (
        settings.updated_at,
        settings.allow_cash,
        settings.max_discount_percent,
        settings.default_document_type,
    ) == (None, True, 100, "ticket")
    run("sale.settings.update", {"max_discount_percent": 20})
    assert run("sale.settings.get", {}).max_discount_percent == 20
    with pytest.raises(PermissionDenied):
        run("sale.settings.get", {}, ctx_for(EMPLOYEE))
    # The till reads them with the permission to sell.
    assert (
        run("sale.pos_settings.get", {}, ctx_for(EMPLOYEE)).max_discount_percent == 20
    )


def test_departments_in_their_order_with_their_rate_today():
    run(
        "sale.department.create",
        {"name": "Meat", "tax_category_key": "product.reduced", "sort_order": 20},
    )
    run(
        "sale.department.create",
        {
            "name": "Fruit",
            "tax_category_key": "product.super_reduced",
            "sort_order": 10,
        },
    )
    deleted = run(
        "sale.department.create", {"name": "Old", "tax_category_key": "product.generic"}
    )
    run("sale.department.delete", {"id": str(deleted.id)})
    rows = run("sale.department.list", {}, ctx_for(EMPLOYEE)).rows
    assert [(row.name, row.tax_rate_pct) for row in rows] == [
        ("Fruit", Decimal("4.00")),
        ("Meat", Decimal("10.00")),
    ]
    assert [
        row.name for row in run("sale.department.list", {"search": "mea"}).rows
    ] == ["Meat"]
    assert [
        row.name
        for row in run("sale.department.list", {"sort": "name", "dir": "desc"}).rows
    ] == ["Meat", "Fruit"]


def _department(name: str):
    data = {"name": name, "tax_category_key": "product.reduced", "sort_order": 10}
    return run("sale.department.create", data).id


def _quick_note(text: str):
    return run("sale.quick_note.create", {"text": text, "sort_order": 10}).id


@pytest.mark.parametrize(
    ("listing", "create"),
    [("sale.department.list", _department), ("sale.quick_note.list", _quick_note)],
)
def test_rows_tied_on_the_column_go_by_their_label_then_id_in_the_lists_own_direction(
    listing, create
):
    """hub#684: a descending list is the ascending one read backwards, ties included."""
    tied = sorted(create("Tied") for _ in range(3))
    ascending = [create("Another"), *tied]

    def listed(direction, **page):
        data = {"sort": "sort_order", "dir": direction, **page}
        return [row.id for row in run(listing, data).rows]

    assert listed("asc") == ascending
    assert listed("desc") == ascending[::-1]
    assert [
        row for offset in (0, 2) for row in listed("desc", limit=2, offset=offset)
    ] == ascending[::-1]


def test_the_sales_list_settles_its_ties_by_id_in_its_own_direction(catalog):
    """hub#684: the sales list already settled its ties this way; now the shared order keeps it so."""
    by_id = sorted(charge(f"list-key-{n:04}").id for n in range(3))

    def listed(direction):
        data = {"sort": "status", "dir": direction}
        return [row.id for row in run("sale.sale.list", data).rows]

    assert listed("asc") == by_id
    assert listed("desc") == by_id[::-1]


def test_quick_notes_in_their_order():
    run("sale.quick_note.create", {"text": "no salt", "sort_order": 20})
    run("sale.quick_note.create", {"text": "medium rare", "sort_order": 10})
    assert [
        row.text for row in run("sale.quick_note.list", {}, ctx_for(EMPLOYEE)).rows
    ] == ["medium rare", "no salt"]
    assert [
        row.text for row in run("sale.quick_note.list", {"search": "salt"}).rows
    ] == ["no salt"]


# ── Refunds ─────────────────────────────────────────────────────────────────────────────────────


def test_what_a_sale_can_still_give_back(catalog):
    sale = charge(
        "refund-key-01",
        lines=[{"product": "STK"}, {"product": "COF", "quantity": "3"}],
        payments=[
            {"method": "card", "amount": 2000},
            {"method": "cash", "amount": 163},
        ],
    )
    card, cash = sale.payments
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "x",
            "idempotency_key": "refund-key-01",
            "allocations": [{"payment_id": str(cash.id), "amount": 163}],
            "lines": [{"line_id": str(sale.lines[1].id), "quantity": "1"}],
        },
    )
    options = run("sale.refund.options", {"sale_id": str(sale.id)})
    assert [
        (t.charged, t.refunded, t.remaining, t.refundable, t.reason)
        for t in options.tenders
    ] == [
        (2000, 0, 2000, True, ""),
        (163, 163, 0, False, "already_refunded"),
    ]
    assert [
        (line.name, line.quantity, line.returned, line.left) for line in options.lines
    ] == [
        ("Steak", Decimal("1.000"), Decimal("0"), Decimal("1.000")),
        ("Coffee", Decimal("3.000"), Decimal("1.000"), Decimal("2.000")),
    ]
    (row,) = run("sale.refund.list", {"sale_id": str(sale.id)}).rows
    assert (row.total, row.reason) == (163, "x")
    assert (
        run(
            "sale.refund.by_idempotency_key", {"idempotency_key": "refund-key-01"}
        ).refund.id
        == row.id
    )
    assert (
        run(
            "sale.refund.by_idempotency_key", {"idempotency_key": "refund-key-02"}
        ).found
        is False
    )
