"""The tax and the taxable base of the Sales figures take off what a refund gave back (SALE-F28), as «Revenue» takes
off its money: by what the refund's rectifying invoice took off, the same documents the Home's income adds up
(INVOICE-F44), so the two screens square. Sale and Invoicing together, no mocks; nothing leaves the machine.
"""

import datetime as dt

import pytest
from django.utils import timezone

from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, run
from apps.sale.tests.test_integration_invoice import ISSUER, issuer
from apps.sale.tests.test_queries_figures import CARD, get, post
from base.models import Membership
from base.permissions import permissions_of_role
from base.roles import ON
from base.tests.roles import a_role, held_by

pytestmark = [HUB_DB, pytest.mark.usefixtures("nothing_leaves")]

#: The business can issue its documents from the start; without it they wait.
issues = pytest.mark.usefixtures("issuer")

#: The issuer fixture of the invoice integration tests: the business's tax identity, as the owner sets it.
__all__ = ["issuer"]


@pytest.fixture(autouse=True)
def menu(product):
    product("Cane", "CAN", 220, "restaurant.drink")
    product("Tapa", "TAP", 150, "restaurant.food")
    product("Coffee", "COF", 121, "product.generic")
    product("Steak", "STK", 1800, "restaurant.food")


def charge(key: str, *lines: dict):
    return run("sale.sale.complete", {"idempotency_key": key, "lines": list(lines), "payments": [{"method": "card"}]})


def give_back(sale, amount: int, *returned: tuple, key: str | None = None, document: str = "issued"):
    """A refund of ``amount`` cents to the sale's card, bringing back ``returned`` (each a line and its units)."""
    refund = run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "Spilt",
            "allocations": [{"payment_id": str(sale.payments[0].id), "amount": amount}],
            "lines": [{"line_id": str(line.id), "quantity": units} for line, units in returned],
            **({"idempotency_key": key} if key else {}),
        },
    )
    assert refund.invoice_status == document
    return refund


def sales_figures(**period) -> tuple[int, int, int]:
    """Revenue, taxable base and tax, as the Sales screen's figures say them."""
    stats = run("sale.sale.stats", period)
    return stats.total_revenue, stats.net_total, stats.tax_total


def home_figures() -> tuple[int, int, int]:
    """The month's income with tax, without it and its tax, as the Home's panel says them."""
    income = run("invoice.invoice.revenue", {"period": "this_month"})
    return income.total, income.base, income.tax


@issues
def test_giving_back_one_of_two_canes_takes_its_tax_off_the_tax_figure():
    # 2 × 2.20 € at 10 %, VAT included: 4.00 € of base and 0.40 € of VAT; one cane back is 0.20 € of VAT.
    sale = charge("fig-cane", {"product": "CAN", "quantity": "2"})
    assert sales_figures() == (440, 400, 40)
    give_back(sale, 220, (sale.lines[0], "1"))
    assert sales_figures() == (220, 200, 20)


@issues
def test_an_article_given_back_takes_off_its_own_rate_not_the_sales_average():
    # A coffee at 21 % (1.00 € + 0.21 €) and a steak at 10 % (16.36 € + 1.64 €): the coffee back is 0.21 € of VAT.
    sale = charge("fig-mixed", {"product": "COF"}, {"product": "STK"})
    coffee = next(line for line in sale.lines if line.name == "Coffee")
    give_back(sale, 121, (coffee, "1"))
    assert sales_figures() == (1800, 1636, 164)


@issues
def test_the_sales_figures_square_with_the_homes_income_after_refunds_and_voids():
    two_drinks = charge("fig-square-1", {"product": "TAP"}, {"product": "CAN"})
    give_back(two_drinks, 220, (two_drinks.lines[1], "1"))
    steak = charge("fig-square-2", {"product": "STK"})
    give_back(steak, 300, key="fig-square-money")
    whole = charge("fig-square-3", {"product": "COF"}, {"product": "TAP"})
    give_back(whole, 100, key="fig-square-whole-1")
    give_back(whole, 171, key="fig-square-whole-2")
    voided = charge("fig-square-4", {"product": "STK"})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    assert sales_figures() == home_figures()
    revenue, base, tax = sales_figures()
    assert revenue == base + tax and revenue == 150 + 1800 - 300


@issues
def test_a_refund_counts_on_the_day_of_its_sale_as_revenue_does():
    today = timezone.localdate()
    yesterdays = charge("fig-yesterday", {"product": "CAN", "quantity": "2"})
    Sale.objects.filter(pk=yesterdays.id).update(business_day=today - dt.timedelta(days=1))
    give_back(yesterdays, 220, (yesterdays.lines[0], "1"))
    charge("fig-today", {"product": "COF"})
    assert sales_figures(date_from=str(today), date_to=str(today)) == (121, 100, 21)


def test_a_refund_waiting_for_its_rectifying_invoice_takes_its_tax_off_once_it_is_issued():
    # Without the business's tax identity the ticket and its rectifying invoice wait (INVOICE-F06).
    sale = charge("fig-waiting", {"product": "CAN", "quantity": "2"})
    give_back(sale, 220, (sale.lines[0], "1"), document="pending")
    assert sales_figures() == (220, 400, 40)
    assert listed_base_and_tax() == {sale.id: (400, 40)}
    run("invoice.issuer.update", ISSUER)
    run("sale.sale.issue_documents", {"sale_id": str(sale.id)})
    assert sales_figures() == (220, 200, 20) == home_figures()
    assert listed_base_and_tax() == {sale.id: (200, 20)}


def listed_base_and_tax() -> dict:
    """Each sale of the sales list with the taxable base and the tax it counts as sold."""
    return {row.id: (row.revenue_base, row.revenue_tax) for row in run("sale.sale.list", {}).rows}


@issues
def test_each_sale_of_the_list_says_its_base_and_tax_left_and_the_list_adds_up_to_the_sales_figures():
    """Reports adds up the tax of what was sold from the sales list: each sale came with the tax it was charged, what
    its refunds gave back left in, while its revenue took that off (144,19 € of VAT for 346,10 € of revenue, where Sales
    says 31,46 €). Each sale says the taxable base and the tax it counts as sold, as the figures count them: what its
    refunds' rectifying invoices took off, by the rate of what came back; nothing of a voided sale."""
    mixed = charge("list-mixed", {"product": "COF"}, {"product": "STK"})
    give_back(mixed, 121, (next(line for line in mixed.lines if line.name == "Coffee"), "1"))
    whole = charge("list-whole", {"product": "COF"})
    give_back(whole, 121, (whole.lines[0], "1"))
    kept = charge("list-kept", {"product": "CAN", "quantity": "2"})
    voided = charge("list-voided", {"product": "TAP"})
    run("sale.sale.void", {"sale_id": str(voided.id), "reason": "Wrong table"})
    assert listed_base_and_tax() == {
        mixed.id: (1636, 164),
        whole.id: (0, 0),
        kept.id: (400, 40),
        voided.id: (0, 0),
    }
    _revenue, base, tax = sales_figures()
    listed = listed_base_and_tax().values()
    assert (sum(row[0] for row in listed), sum(row[1] for row in listed)) == (base, tax) == (2036, 204)


def two_canes_each_and_one_given_back_by_the_manager(people) -> None:
    """Ana and Bea, employees, each sell 2 canes (4.40 €); Marta, the manager, gives one cane back of each sale."""
    marta = people["marta"][1]
    canes = {"product": "CAN", "quantity": "2"}
    for name in ("ana", "bea"):
        key = f"fig-{name}-0001"
        sale = post(people[name][1], "/sale/sales", {"idempotency_key": key, "lines": [canes], "payments": CARD})
        back = {
            "sale_id": sale["id"],
            "reason": "Spilt",
            "allocations": [{"payment_id": sale["payments"][0]["id"], "amount": 220}],
            "lines": [{"line_id": sale["lines"][0]["id"], "quantity": "1"}],
        }
        assert post(marta, "/sale/sales/refund", back)["invoice_status"] == "issued"


def figures_of(client) -> tuple[int, int, int]:
    stats = get(client, "/sale/sales/stats")
    return stats["total_revenue"], stats["net_total"], stats["tax_total"]


@issues
def test_an_employees_figures_take_off_what_a_manager_gave_back_on_her_sale_and_nothing_of_anothers(people):
    two_canes_each_and_one_given_back_by_the_manager(people)
    assert figures_of(people["ana"][1]) == (220, 200, 20)


@issues
def test_a_role_that_counts_everyones_sales_takes_off_every_refund_even_without_seeing_everyones_invoices(people):
    # The business's own role: everyone's sales and the business totals, but only her own invoices.
    employee = dict.fromkeys(permissions_of_role(Membership.Role.EMPLOYEE), ON)
    held_by(
        people["ana"][0],
        a_role("Shift lead", **employee, sale__view_all_sales=ON, base__view_business_totals=ON),
    )
    two_canes_each_and_one_given_back_by_the_manager(people)
    assert figures_of(people["ana"][1]) == (440, 400, 40)
