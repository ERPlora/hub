"""Each item of a quote or of an invoice remembers the product or the service of the catalogue it came from and its tax
category (INVOICE-F47). On a quote, as on a manual invoice, a category gives the rate of its rule and wins over a rate
typed; a rate typed without it counts as written by hand. The invoice of a sale, and the full invoice that replaces its
ticket, carry the service of each line as they carry its product."""

from decimal import Decimal

import pytest
from live.context import system_context
from live.errors import InvalidPayload
from live.models import OutboxEvent

from apps.invoice.models import Invoice, InvoiceLine
from apps.invoice.tests.conftest import A, B, HUB_DB, ISSUER, ctx_for, deliver, run
from apps.invoice.tests.manual import RECIPIENT, manual
from apps.invoice.tests.quoted import CUSTOMER, change, make_quote, spent, stored
from base.tenancy.context import use_hub

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

SECTION = {"kind": "section", "description": "Care"}


@pytest.fixture
def shampoo(product):
    return product("Shampoo", "SHA", 1210, "product.generic")


@pytest.fixture
def physio(db):
    """A physiotherapy session of the Services app: health care, exempt from VAT (E1)."""
    data = {"name": "Physio session", "price": 4000, "tax_category_key": "service.health"}
    return run("service.service.create", data, system_context(A))


def bottles(shampoo) -> dict:
    return {
        "description": "Shampoo",
        "quantity": "2",
        "unit_price": 1000,
        "tax_category_key": "product.generic",
        "product_id": str(shampoo.id),
    }


def session(physio, **more) -> dict:
    # The 21 typed is what a sheet shows before it knows the rule: the category wins.
    return {
        "description": "Physio session",
        "quantity": "1",
        "unit_price": 4000,
        "tax_rate": "21",
        "tax_category_key": "service.health",
        "service_id": str(physio.id),
        **more,
    }


def refs(lines) -> list[tuple]:
    return [(line.kind, line.tax_category_key, line.product_id, line.service_id, line.tax_rate) for line in lines]


def updates() -> list[list[str]]:
    rows = OutboxEvent.objects.filter(name="invoice.quote.updated").order_by("created_at")
    return [event["fields"] for event in rows.values_list("payload", flat=True)]


def test_a_quote_keeps_the_product_and_the_service_of_each_item_and_prices_them_by_their_category(shampoo, physio):
    quote = make_quote(lines=[SECTION, bottles(shampoo), session(physio)])
    assert refs(quote.lines) == [
        ("section", "", None, None, 0),
        ("item", "product.generic", shampoo.id, None, Decimal("21")),
        ("item", "service.health", None, physio.id, Decimal("0")),
    ]
    assert (quote.base_amount, quote.tax_amount, quote.total_amount) == (6000, 420, 6420)
    assert refs(run("invoice.quote.get", {"number": quote.number}).lines) == refs(quote.lines)


def test_a_category_named_by_its_name_is_kept_by_its_key():
    lunch = {"description": "Lunch", "quantity": "1", "unit_price": 1000, "tax_category_key": "Restaurant — food"}
    [line] = make_quote(lines=[lunch]).lines
    assert (line.tax_category_key, line.tax_rate, line.tax_amount) == ("restaurant.food", Decimal("10"), 100)


def test_a_category_that_does_not_exist_is_refused_on_its_row_and_spends_no_number(shampoo):
    with pytest.raises(InvalidPayload) as refused:
        make_quote(lines=[bottles(shampoo), {**bottles(shampoo), "tax_category_key": "nothing.like.this"}])
    assert refused.value.code == "invoice.unknown_tax_category"
    assert set(refused.value.fields) == {"lines.1.tax_category_key"}
    assert spent() == (0, 0)


def test_the_rate_typed_without_its_category_counts_as_written_by_hand(physio):
    quote = make_quote(lines=[session(physio)])
    typed = {key: value for key, value in session(physio).items() if key != "tax_category_key"}
    [line] = change(quote, lines=[typed]).lines
    assert (line.tax_category_key, line.service_id, line.tax_rate, line.tax_amount) == ("", physio.id, 21, 840)
    assert updates() == [["lines"]]


def test_sending_the_same_rows_again_changes_nothing_and_dropping_a_reference_is_a_change(shampoo, physio):
    quote = make_quote(lines=[bottles(shampoo), session(physio)])
    change(quote, lines=[bottles(shampoo), session(physio)])
    assert updates() == []
    unlinked = {key: value for key, value in bottles(shampoo).items() if key != "product_id"}
    change(quote, lines=[unlinked, session(physio)])
    assert updates() == [["lines"]]
    assert list(stored(quote).lines.values_list("product_id", flat=True)) == [None, None]


def test_a_manual_invoice_and_its_rectification_keep_the_service_of_each_item(physio):
    invoice = manual(lines=[session(physio)])
    [line] = invoice.lines
    assert (line.service_id, line.product_id, line.tax_category_key, line.tax_rate) == (
        physio.id,
        None,
        "service.health",
        Decimal("0"),
    )
    assert InvoiceLine.objects.get(invoice_id=invoice.id).service_id == physio.id
    rectification = run("invoice.invoice.rectify", {"number": invoice.number, "reason": "Wrong customer"}).invoice
    assert list(InvoiceLine.objects.filter(invoice_id=rectification.id).values_list("service_id", flat=True)) == [
        physio.id
    ]


def test_the_invoice_of_a_sale_and_the_full_invoice_that_replaces_it_carry_the_service_of_each_line(
    shampoo, physio, charge
):
    sale = charge("inv-refs-0001", [{"product": "SHA"}], service_lines=[{"service_id": str(physio.id)}])
    ticket = deliver("sale.sale.completed").invoice
    full = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}).invoice
    for invoice in (ticket, full):
        lines = Invoice.objects.get(pk=invoice.id).lines.order_by("position")
        assert list(lines.values_list("product_id", "service_id")) == [(shampoo.id, None), (None, physio.id)]
    assert Invoice.objects.get(pk=ticket.id).source_sale_id == sale.id


def test_each_business_keeps_the_references_of_its_own_quotes(shampoo, physio, hub_b):
    ours = make_quote(lines=[bottles(shampoo), session(physio)])
    with use_hub(hub_b):
        run("invoice.issuer.update", ISSUER, ctx_for(scope=B))
        theirs = run("invoice.quote.create", {**CUSTOMER, "lines": [session(physio)]}, ctx_for(scope=B))
        assert refs(theirs.lines) == [("item", "service.health", None, physio.id, Decimal("0"))]
        assert list(stored(theirs).lines.values_list("product_id", flat=True)) == [None]
    assert list(stored(ours).lines.values_list("product_id", "service_id")) == [(shampoo.id, None), (None, physio.id)]
