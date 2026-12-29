"""What each payment method took, gave back and kept in the sales figures of a period (SALE-F28)."""

import datetime as dt

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from base.tenancy.context import current_alias

pytestmark = HUB_DB


@pytest.fixture(autouse=True)
def steak(product):
    product("Steak", "STK", 1800, "restaurant.food")


def charge(key: str, *payments: dict, ctx=None):
    data = {"idempotency_key": key, "lines": [{"product": "STK"}], "payments": list(payments)}
    return run("sale.sale.complete", data, ctx)


def give_back(sale, *allocations: dict):
    return run("sale.sale.refund", {"sale_id": str(sale.id), "reason": "x", "allocations": list(allocations)})


def off(sale, amount: int, *, tender: int = 0, **more) -> dict:
    return {"payment_id": str(sale.payments[tender].id), "amount": amount, **more}


def figures(ctx=None, **period):
    return run("sale.sale.stats", period, ctx)


def by_method(stats) -> dict[str, tuple[str, int, int, int]]:
    return {row.name: (row.type, row.gross_total, row.refunded_total, row.total_revenue) for row in stats.by_payment_method}


def test_what_each_method_took_gave_back_and_kept_adds_up_to_the_revenue():
    charge("method-0001", {"method": "cash"})
    charge("method-0002", {"method": "card"})
    split = charge("method-0003", {"method": "cash", "amount": 500}, {"method": "card", "amount": 1300})
    give_back(split, off(split, 200, tender=1))
    stats = figures()
    assert by_method(stats) == {"Cash": ("cash", 2300, 0, 2300), "Card": ("card", 3100, 200, 2900)}
    assert sum(row.total_revenue for row in stats.by_payment_method) == stats.total_revenue == 5200
    assert sum(row.refunded_total for row in stats.by_payment_method) == stats.refunded_total == 200


def test_money_given_back_by_another_method_comes_off_the_one_it_left_by():
    sale = charge("method-0001", {"method": "card"})
    cash = PaymentMethod.objects.get(type="cash")
    give_back(sale, off(sale, 700, to_method_id=str(cash.id)))
    stats = figures()
    # Nothing was charged in cash: the drawer only gave money back.
    assert by_method(stats) == {"Card": ("card", 1800, 0, 1800), "Cash": ("cash", 0, 700, -700)}
    assert sum(row.total_revenue for row in stats.by_payment_method) == stats.total_revenue == 1100


@pytest.mark.usefixtures("a_step_at_the_charge")
def test_the_change_handed_back_and_a_tip_are_no_takings_of_the_method():
    charge("method-0001", {"method": "cash", "tendered": 2500, "extra": 200, "extra_label": "Tip"})
    stats = figures()
    assert by_method(stats) == {"Cash": ("cash", 1800, 0, 1800)}
    assert sum(row.total_revenue for row in stats.by_payment_method) == stats.total_revenue


def test_a_voided_sale_counts_in_no_method():
    voided = charge("method-0001", {"method": "cash"})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "x"})
    assert figures().by_payment_method == []


def test_a_refund_counts_on_the_business_day_of_its_sale():
    today = timezone.localdate()
    yesterday = today - dt.timedelta(days=1)
    old = charge("method-0001", {"method": "card"})
    give_back(old, off(old, 300))
    Sale.objects.filter(pk=old.id).update(business_day=yesterday)
    charge("method-0002", {"method": "cash"})
    assert by_method(figures(date_from=str(today))) == {"Cash": ("cash", 1800, 0, 1800)}
    assert by_method(figures(date_to=str(yesterday))) == {"Card": ("card", 1800, 300, 1500)}


def test_the_methods_read_in_the_language_of_whoever_asks():
    charge("method-0001", {"method": "cash"})
    charge("method-0002", {"method": "card"})
    assert set(by_method(figures(ctx_for(language="es")))) == {"Efectivo", "Tarjeta"}


def test_the_methods_cost_the_same_queries_with_one_sale_as_with_many():
    def queries() -> int:
        with CaptureQueriesContext(connections[current_alias()]) as captured:
            figures()
        return len(captured)

    first = charge("method-0001", {"method": "cash"})
    give_back(first, off(first, 100))
    before = queries()
    for number in range(2, 6):
        sale = charge(f"method-000{number}", {"method": "card"})
        give_back(sale, off(sale, 100))
    assert queries() == before
