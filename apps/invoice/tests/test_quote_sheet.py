"""What the sheet of a quote reads to be written (INVOICE-F36, INVOICE-F47): the rate a typed line starts with and the
catalog its items come from, for whoever makes quotes, and the issuer its paper prints, for whoever sees them. A role
of the business's own that makes quotes and issues no invoices, as a sales rep's, writes its quotes as anyone else."""

from dataclasses import replace
from decimal import Decimal

import pytest
from live.context import system_context
from live.errors import PermissionDenied

from apps.invoice.tests.conftest import A, B, HUB_DB, ISSUER, ctx_for, ctx_with, run
from base.tenancy.context import use_hub

pytestmark = HUB_DB

DEFAULTS = "invoice.quote.line_defaults"
CATALOG = "invoice.quote.catalog"
PAPER_ISSUER = "invoice.quote.issuer"
#: What a sales rep's role takes away from the employee's it is made from: seeing and issuing invoices.
INVOICES = frozenset({"invoice.view_invoice", "invoice.add_invoice"})


def sales_rep():
    employee = ctx_for("hub_employee")
    return replace(employee, permissions=employee.permissions - INVOICES)


def a_product(name="Shampoo", scope=A):
    data = {"name": name, "sku": name[:3].upper(), "price": 1210, "tax_category_key": "product.generic"}
    return run("inventory.product.create", data, system_context(scope))


def test_a_role_that_makes_quotes_and_issues_no_invoices_starts_a_typed_line_at_the_general_rate():
    assert run(DEFAULTS, {}, sales_rep()).tax_rate == Decimal("21.00")


def test_that_role_takes_items_from_the_catalog():
    a_product()
    assert [row.description for row in run(CATALOG, {}, sales_rep()).rows] == ["Shampoo"]


def test_the_catalog_keeps_from_that_role_what_it_may_not_see_in_its_own_app():
    a_product()
    sees_no_products = ctx_with("invoice.add_quote", "service.view_service")
    answer = run(CATALOG, {}, sees_no_products)
    assert (answer.sources, answer.rows) == (["service"], [])


def test_whoever_sees_the_quotes_reads_the_issuer_their_paper_prints():
    run("invoice.issuer.update", ISSUER)
    issuer = run(PAPER_ISSUER, {}, ctx_with("invoice.view_quote"))
    assert (issuer.configured, issuer.legal_name, issuer.tax_id) == (True, ISSUER["legal_name"], ISSUER["tax_id"])


def test_they_answer_what_the_invoice_s_sheet_reads():
    a_product()
    run("invoice.issuer.update", ISSUER)
    assert run(DEFAULTS) == run("invoice.invoice.line_defaults")
    assert run(CATALOG, {"search": "sham"}) == run("invoice.catalog_item.search", {"search": "sham"})
    assert run(PAPER_ISSUER) == run("invoice.issuer.get")


@pytest.mark.parametrize("name", [DEFAULTS, CATALOG])
def test_whoever_makes_no_quotes_is_refused_the_line_s_reads(name):
    issues_and_sees_everything = ctx_with(
        "invoice.view_invoice",
        "invoice.add_invoice",
        "invoice.view_quote",
        "inventory.view_product",
        "service.view_service",
        "tax.view",
    )
    with pytest.raises(PermissionDenied):
        run(name, {}, issues_and_sees_everything)


def test_whoever_does_not_see_the_quotes_is_not_told_the_issuer_by_them():
    with pytest.raises(PermissionDenied):
        run(PAPER_ISSUER, {}, ctx_with("invoice.add_quote", "tax.view"))


def test_each_business_reads_its_own(hub_b):
    run("invoice.issuer.update", ISSUER)
    a_product("Shampoo")
    with use_hub(hub_b):
        a_product("Comb", scope=B)
        rep_of_b = replace(sales_rep(), scope=B)
        assert run(PAPER_ISSUER, {}, rep_of_b).configured is False
        assert [row.description for row in run(CATALOG, {}, rep_of_b).rows] == ["Comb"]
    assert [row.description for row in run(CATALOG, {}, sales_rep()).rows] == ["Shampoo"]
