"""Sales charges in the business's currency (flow business-currency): its country's, as ``base.business.get`` reads it
from this hub's registry, never a euro fixed in the app nor a call to erplora.com. A sale keeps the
currency it was charged in: what was charged is shown, refused and printed with its own, never rewritten when the
business's changes. Its decimals are the ones the server counts (CLDR): the yen has none, the forint two. A business
in Spain still charges in euros, with its legal limits in euros as the law writes them."""

import pytest
from django.utils import translation
from live.context import OperationContext, Scope, system_context
from live.errors import Conflict

from apps.printing.models import PrintJob
from apps.sale.models.sales import Sale
from apps.sale.queries.business import business_currency as sales_business_currency
from apps.sale.queries.business import money_text
from apps.sale.tests.conftest import HUB_DB, A, B, ctx_for, run
from base import operations as base_operations
from base.models import Hub
from base.tenancy.context import use_hub

pytestmark = HUB_DB

ISSUER = {
    "legal_name": "Bar Ana SL",
    "tax_id": "B12345674",
    "address": "Calle Mayor 1",
    "postal_code": "28001",
    "city": "Madrid",
    "province": "Madrid",
}


def business_in(country: str, slug: str = A.key) -> None:
    """The country erplora.com registered for the business of ``slug`` (``PUT /internal/hubs/{id}``)."""
    Hub.objects.filter(slug=slug).update(country=country)


def taxed_in(country: str, scope: Scope = A) -> None:
    """Taxes' rules of ``country`` for what these tests sell, in ``scope``'s business: a business charges by its own
    country's rules, and the factory catalogue only has Spain's."""
    for key in ("restaurant.drink", "service.generic"):
        data = {"country_code": country, "tax_category_key": key, "rate_pct": "10"}
        run("tax.rule.create", data, system_context(scope))


@pytest.fixture
def coffee(product):
    product("Coffee", "COF", 150, "restaurant.drink")


def a_till(ctx: OperationContext | None = None):
    return run("printing.printer.create", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"}, ctx)


@pytest.fixture
def till(db):
    return a_till()


@pytest.fixture
def platform(settings, hub_b):
    """ERPlora's own hub (``PLATFORM_HUB_SLUG``), here the business ``B``'s: a registry row with a database of its own,
    as any business, and no business on erplora.com, so no country of its own."""
    settings.PLATFORM_HUB_SLUG = hub_b.slug
    return hub_b


def charge(key: str = "sale-currency-1", ctx: OperationContext | None = None, sku: str = "COF", **more):
    return run(
        "sale.sale.complete",
        {"idempotency_key": key, "lines": [{"product": sku, "quantity": "2"}], "payments": [{"method": "card"}], **more},
        ctx,
    )


def coffee_in(scope: Scope, sku: str = "COF") -> None:
    """A coffee of 150 in ``scope``'s catalog, inside its business."""
    data = {"name": "Coffee", "sku": sku, "price": 150, "tax_category_key": "restaurant.drink"}
    run("inventory.product.create", data, system_context(scope))


def jobs() -> list[PrintJob]:
    return list(PrintJob.objects.order_by("created_at", "id"))


# ── The sale keeps the business's currency ───────────────────────────────────────────────────────


def test_a_business_in_poland_charges_in_zlotys(coffee):
    business_in("PL")
    taxed_in("PL")
    sale = charge()
    assert sale.currency == "PLN" and Sale.objects.get(pk=sale.id).currency == "PLN"
    detail = run("sale.sale.get", {"sale_id": str(sale.id)})
    assert (detail.currency, detail.currency_decimals, detail.total) == ("PLN", 2, 300)


def test_a_business_in_spain_still_charges_in_euros(coffee):
    business_in("ES")
    sale = charge()
    assert (sale.currency, sale.currency_decimals) == ("EUR", 2)


def test_each_hub_charges_in_its_own_business_s_currency(coffee, hub_b):
    business_in("PL")
    taxed_in("PL")
    business_in("ES", hub_b.slug)
    with use_hub(hub_b):
        coffee_in(B)
        assert charge("sale-currency-b", ctx_for(scope=B)).currency == "EUR"
    assert charge("sale-currency-a").currency == "PLN"


def test_an_api_key_with_only_its_operation_s_permission_charges_in_the_business_s_currency(coffee):
    business_in("PL")
    taxed_in("PL")
    # A key that charges holds what an employee charging holds, not the Home's permission that reads the business.
    charging = ctx_for("hub_employee").permissions - {"base.view_home"}
    key = OperationContext(scope=A, actor="key", permissions=charging)
    assert charge(ctx=key).currency == "PLN"


@pytest.mark.parametrize(("country", "currency", "decimals"), [("PL", "PLN", 2), ("JP", "JPY", 0), ("HU", "HUF", 2)])
def test_a_sale_says_the_decimals_of_its_currency_as_the_server_counts_them(coffee, country, currency, decimals):
    # Intl gives the forint no decimals; the server (CLDR) two: a screen paints with these, never the browser's.
    business_in(country)
    taxed_in(country)
    sale = charge()
    assert (sale.currency, sale.currency_decimals) == (currency, decimals)
    (row,) = run("sale.sale.list", {}).rows
    assert (row.currency, row.currency_decimals) == (currency, decimals)


def test_a_charged_sale_keeps_its_currency_when_the_business_s_changes(coffee):
    business_in("PL")
    taxed_in("PL")
    zlotys = charge("sale-currency-pl")
    business_in("ES")
    euros = charge("sale-currency-es")
    assert run("sale.sale.get", {"sale_id": str(zlotys.id)}).currency == "PLN"
    assert euros.currency == "EUR"
    rows = {row.number: row.currency for row in run("sale.sale.list", {}).rows}
    assert rows == {zlotys.number: "PLN", euros.number: "EUR"}


@pytest.mark.parametrize("country", ["PL", "JP"])
def test_erploras_own_hub_charges_in_the_currency_of_its_issuer_s_country(settings, platform, country):
    # ERPlora's own hub has no business on erplora.com: its sales keep the currency of its issuer's country, as its
    # invoices do (hub#273), and the charge never fails for it.
    settings.PLATFORM_ISSUER_COUNTRY = country
    with use_hub(platform):
        taxed_in(country, B)
        coffee_in(B)
        sale = charge(ctx=ctx_for(scope=B))
    assert sale.currency == {"PL": "PLN", "JP": "JPY"}[country]


# ── What a sale says and prints, in its currency ─────────────────────────────────────────────────


def test_money_in_a_sentence_takes_the_decimals_and_the_sign_of_its_currency():
    with translation.override("en"):
        assert money_text(5003, "JPY") == "¥5,003"
        assert money_text(123456, "PLN") == "PLN\xa01,234.56"
        assert money_text(None, "PLN") == "—"
    with translation.override("es"):
        assert money_text(123456, "EUR") == "1.234,56\xa0€"


def test_a_refused_refund_says_the_amounts_in_the_sale_s_currency(coffee):
    business_in("PL")
    taxed_in("PL")
    sale = charge()
    card = str(sale.payments[0].id)
    with translation.override("en"), pytest.raises(Conflict) as refusal:
        run("sale.sale.refund", {"sale_id": str(sale.id), "reason": "returned", "allocations": [{"payment_id": card, "amount": 400}], "lines": []})
    assert refusal.value.code == "sale.refund_exceeds_tender"
    assert "PLN\xa04.00" in refusal.value.message and "PLN\xa03.00" in refusal.value.message and "€" not in refusal.value.message


def test_a_service_s_range_is_said_in_the_business_s_currency(db):
    business_in("JP")
    taxed_in("JP")
    colour = run(
        "service.service.create",
        {"name": "Colour", "pricing_type": "from", "price": 6000, "min_price": 5000, "max_price": 9000, "tax_category_key": "service.generic"},
        system_context(A),
    )
    order = run("sale.order.open", {})
    with translation.override("en"), pytest.raises(Conflict) as refusal:
        run("sale.order.add_service_line", {"order_id": str(order.id), "service_id": str(colour.id), "unit_price": 3000})
    assert refusal.value.code == "sale.service_price_out_of_range"
    assert "¥5,000" in refusal.value.message and "¥9,000" in refusal.value.message


def test_the_preview_says_its_legal_limits_are_in_euros_whatever_the_business_charges_in(coffee):
    # hub#926: the law writes them in euros; the preview says so beside them, as a payment says its currency beside its
    # amount, so whoever reads them (Automations, the assistant) never takes them for yen. They are Spain's law: a
    # business of Japan, which charges in yen, has none, and still says the currency they would be in.
    business_in("ES")
    preview = run("sale.checkout.preview", {"lines": [{"product": "COF"}]})
    assert (preview.cash_limit, preview.ticket_limit, preview.limits_currency) == (100000, 300000, "EUR")
    business_in("JP")
    taxed_in("JP")
    preview = run("sale.checkout.preview", {"lines": [{"product": "COF"}]})
    assert (preview.cash_limit, preview.ticket_limit, preview.limits_currency) == (None, None, "EUR")


def test_the_cash_limit_of_spain_is_still_said_in_euros(product):
    # Ley 7/2012 writes it in euros: a business of Spain is told «1.000,00 €» whatever language it reads.
    business_in("ES")
    product("Gold", "GLD", 100000, "product.generic")
    with translation.override("es"), pytest.raises(Conflict) as refusal:
        run("sale.sale.complete", {"idempotency_key": "sale-gold", "lines": [{"product": "GLD"}], "payments": [{"method": "cash"}]})
    assert refusal.value.code == "sale.cash_limit_exceeded" and "1.000,00\xa0€" in refusal.value.message


def test_the_bill_on_paper_takes_the_decimals_of_the_business_s_currency(coffee, till):
    # The yen has no cents: two coffees of 150 are ¥300 on the paper, not 3.00.
    business_in("JP")
    taxed_in("JP")
    order = run("sale.order.open", {"lines": [{"product": "COF", "quantity": "2"}], "label": "Table 4"})
    run("sale.order.print_bill", {"order_id": str(order.id)})
    (job,) = jobs()
    assert (job.document["decimals"], job.document["total"]) == (0, 300.0)


def test_the_receipt_prints_in_the_currency_of_its_sale_even_after_the_business_s_changes(coffee, till):
    run("invoice.issuer.update", ISSUER)
    business_in("JP")
    taxed_in("JP")
    sale = charge()
    business_in("ES")
    run("sale.sale.print", {"sale_id": str(sale.id), "duplicate": True})
    receipt, copy = jobs()
    assert (receipt.document["decimals"], receipt.document["total"]) == (0, 300.0)
    assert (copy.document["decimals"], copy.document["total"]) == (0, 300.0)


@pytest.mark.parametrize(("country", "symbol"), [("ES", "€"), ("JP", "¥")])
def test_the_bill_on_paper_carries_the_symbol_of_the_business_s_currency(coffee, till, country, symbol):
    business_in(country)
    if country != "ES":
        taxed_in(country)  # the factory catalogue only has Spain's rules
    order = run("sale.order.open", {"lines": [{"product": "COF", "quantity": "2"}], "label": "Table 4"})
    run("sale.order.print_bill", {"order_id": str(order.id)})
    (job,) = jobs()
    assert job.document["currency_symbol"] == symbol


def test_the_receipt_and_its_reprint_carry_the_symbol_of_their_sale_s_currency_after_the_business_s_changes(coffee, till):
    run("invoice.issuer.update", ISSUER)
    business_in("JP")
    taxed_in("JP")
    sale = charge()
    business_in("ES")
    run("sale.sale.print", {"sale_id": str(sale.id), "duplicate": True})
    receipt, copy = jobs()
    assert (receipt.document["currency_symbol"], copy.document["currency_symbol"]) == ("¥", "¥")


def test_a_receipt_in_euros_carries_the_euro_sign(coffee, till):
    run("invoice.issuer.update", ISSUER)
    business_in("ES")
    charge()
    (receipt,) = jobs()
    assert (receipt.document_type, receipt.document["currency_symbol"]) == ("receipt", "€")


def test_what_a_sale_can_give_back_is_said_in_its_own_currency(coffee):
    # The refund screen paints what each tender has left with the sale's money, whatever the business's is now.
    business_in("JP")
    taxed_in("JP")
    sale = charge()
    business_in("ES")
    options = run("sale.refund.options", {"sale_id": str(sale.id)})
    assert (options.currency, options.currency_decimals, options.refundable_total) == ("JPY", 0, 300)


# ── One way to the currency ─────────────────────────
# Sales asks the one question every app that charges asks (``base.operations.business_currency``, BASE-F50), on
# ERPlora's own hub too, never a copy of its own that drifts in silence (here, an answer other than the one of the
# business's or the issuer's country). ``queries.business.business_currency`` stays as Sales' public answer (Cash register
# counts with it, ``requires = ["sale"]``), and it is base's.


def coffee_for(scope: Scope) -> str:
    """A coffee of 150 in ``scope``'s catalog, and its SKU."""
    coffee_in(scope)
    return "COF"


def colour_for(scope: Scope) -> str:
    """A «from» service of 50.00 to 90.00 in ``scope``'s business, and its id."""
    data = {"name": "Colour", "pricing_type": "from", "price": 6000, "min_price": 5000, "max_price": 9000, "tax_category_key": "service.generic"}
    return str(run("service.service.create", data, system_context(scope)).id)


def charged(ctx: OperationContext, sku: str) -> str:
    """The currency a sale charged now (SALE-F01) keeps."""
    sale = charge("sale-currency-base", ctx, sku=sku)
    return Sale.objects.get(pk=sale.id).currency


def answered(ctx: OperationContext, _sku: str) -> str:
    """What Sales answers Cash register: the currency a sale charged now keeps."""
    return sales_business_currency(ctx)


def range_said(ctx: OperationContext, service_id: str) -> str:
    """The refusal of a service line typed out of its range (SALE-F38), its amounts said in the business's currency."""
    order = run("sale.order.open", {}, ctx)
    with translation.override("en"), pytest.raises(Conflict) as refusal:
        run("sale.order.add_service_line", {"order_id": str(order.id), "service_id": service_id, "unit_price": 3000}, ctx)
    return refusal.value.message


def bill_printed(ctx: OperationContext, sku: str) -> tuple:
    """The decimals and the total of the bill of an open check on paper (SALE-F21)."""
    order = run("sale.order.open", {"lines": [{"product": sku, "quantity": "2"}], "label": "Table 4"}, ctx)
    run("sale.order.print_bill", {"order_id": str(order.id)}, ctx)
    (job,) = jobs()
    return job.document["decimals"], job.document["total"]


#: Each place Sales takes the business's currency: what it needs first, what it does, what base answers and what that
#: gives. The bill asks in yens: the zloty and the euro both have two decimals, the paper would not tell them apart.
FROM_BASE = {
    "charge": (coffee_for, charged, "PLN", "PLN"),
    "cash-register-s-answer": (coffee_for, answered, "PLN", "PLN"),
    "service-range": (colour_for, range_said, "PLN", "That amount is outside what the service allows (PLN\xa050.00 – PLN\xa090.00)."),
    "bill": (coffee_for, bill_printed, "JPY", (0, 300.0)),
}


@pytest.mark.parametrize("platform_hub", [False, True], ids=["a-business-s-hub", "erploras-own-hub"])
@pytest.mark.parametrize("caller", sorted(FROM_BASE))
def test_each_place_takes_the_currency_base_answers(caller, platform_hub, settings, monkeypatch, in_business_a, platform):
    settings.PLATFORM_ISSUER_COUNTRY = "ES"
    business_in("ES")
    hub, scope = (platform, B) if platform_hub else (in_business_a, A)
    prepare, through, base_says, gives = FROM_BASE[caller]
    asked = []
    with use_hub(hub):
        a_till(ctx_for(scope=scope))
        ready = prepare(scope)
        monkeypatch.setattr(base_operations, "business_currency", lambda scope: asked.append(scope) or base_says)
        assert through(ctx_for(scope=scope), ready) == gives
    assert asked and set(asked) == {scope}
