"""The PDF of a quote (INVOICE-F33): printed by the real WeasyPrint on the A4 of an invoice, then opened and read as
whoever receives it does. It calls itself a quote, says its validity and its money, and never says invoice."""

import dataclasses

import pytest
from django.utils.html import strip_tags
from live.errors import NotFound, OperationError, PermissionDenied
from live import pdf

from apps.invoice.models import Issuer
from apps.invoice.tests.conftest import A, B, HUB_DB, ctx_for, run
from apps.invoice.tests.printed import A4, content, fonts_not_embedded, language, qr_urls, sizes, text, title
from apps.invoice.tests.quoted import WORK, make_quote, stored
from base.models import Hub
from base.tenancy.context import use_hub

pytestmark = HUB_DB

MATERIALS = {"description": "Materials", "quantity": "2", "unit_price": 1000, "tax_rate": "10"}


def downloaded(quote, ctx=None):
    return run("invoice.quote.pdf", {"number": quote.number}, ctx)


def on_paper(out) -> str:
    """The words of the file, one space between them."""
    return " ".join(text(out).split())


def test_it_is_an_a4_pdf_called_as_the_quote(issuer):
    quote = make_quote()

    out = downloaded(quote)

    assert (out.filename, out.content_type) == (f"{quote.number}.pdf", "application/pdf")
    assert content(out).startswith(b"%PDF-")
    assert (sizes(out), qr_urls(out), fonts_not_embedded(out)) == ([A4], [], 0)


@pytest.mark.parametrize(("language_", "called"), [("en", "Quote"), ("es", "Presupuesto")])
def test_it_says_its_title_and_its_language_to_whoever_reads_it_aloud(issuer, language_, called):
    quote = make_quote()

    out = downloaded(quote, ctx_for(language=language_))

    assert (title(out), language(out)) == (f"{called} {quote.number}", language_)


@pytest.mark.parametrize(
    ("language_", "said", "never"),
    [
        ("en", ["quote", "valid until", "customer", "968.00"], "invoice"),
        ("es", ["presupuesto", "válido hasta", "cliente", "968,00"], "factura"),
    ],
)
def test_it_says_quote_its_validity_and_its_money_and_never_invoice(issuer, language_, said, never):
    quote = make_quote(notes="Materials not included.", valid_until="2999-12-31")

    paper = on_paper(downloaded(quote, ctx_for(language=language_))).casefold()

    for words_ in [*said, quote.number.casefold(), "reformas lema", "hours of work", "materials not included.", "2999"]:
        assert words_ in paper, words_
    assert never not in paper


def test_its_lines_and_its_tax_by_rate_add_up_to_its_total(issuer):
    quote = make_quote(lines=[WORK, MATERIALS])

    paper = on_paper(downloaded(quote))

    # 800 € at 21 % and 20 € at 10 %: 168 € and 2 € of tax, 990 € in all.
    for printed in ("Hours of work", "Materials", "VAT 21% (€800.00) €168.00", "VAT 10% (€20.00) €2.00"):
        assert printed in paper, printed
    assert "Tax base €820.00" in paper and "TOTAL €990.00" in paper


def test_the_business_on_top_is_its_issuer(issuer):
    paper = on_paper(downloaded(make_quote()))

    assert "Peluquería Ana SL" in paper and "B12345674" in paper and "Calle Mayor 1" in paper


def test_without_an_issuer_the_business_goes_by_its_name(db):
    Hub.objects.filter(slug=A.key).update(name="Bar Manolo")
    quote = make_quote()
    assert not Issuer.objects.exists()

    assert "Bar Manolo" in on_paper(downloaded(quote))


LEMA = {
    "company_name": "Reformas Lema SL",
    "tax_id": "B76543214",
    "address": "Calle Mar 2",
    "postal_code": "15001",
    "city": "A Coruña",
    "country": "ES",
}


def billed_to(quote, language_: str = "en") -> list[str]:
    """What the page of ``quote`` says in its customer's box, a text per line."""
    html = run("invoice.quote.page", {"number": quote.number}, ctx_for(language=language_)).html
    box = html.partition('<div class="bill-to">')[2].partition('<table class="lines">')[0]
    return [line.strip() for line in strip_tags(box).splitlines() if line.strip()]


@pytest.mark.parametrize(
    ("language_", "said"),
    [
        (
            "en",
            ["Customer", "Reformas Lema SL", "Attention of: Eva", "Calle Mar 2, 15001 A Coruña, Spain", "Tax ID: B76543214"],
        ),
        (
            "es",
            ["Cliente", "Reformas Lema SL", "A la atención de: Eva", "Calle Mar 2, 15001 A Coruña, España", "NIF: B76543214"],
        ),
    ],
)
def test_a_customer_with_a_card_goes_with_its_address_and_its_tax_id(issuer, customer, language_, said):
    quote = make_quote(customer_name="", customer_id=str(customer(**LEMA).id), customer_contact="Eva")

    assert billed_to(quote, language_) == said
    paper = on_paper(downloaded(quote, ctx_for(language=language_)))
    assert said[-2] in paper and said[-1] in paper


def test_a_customer_whose_card_has_no_tax_details_goes_by_its_name(issuer, customer):
    quote = make_quote(customer_name="", customer_id=str(customer("Ana López").id))

    assert billed_to(quote) == ["Customer", "Ana López"]


def test_a_customer_typed_without_a_card_goes_by_its_name(issuer, customer):
    customer("Reformas Lema", tax_id="B76543214")

    assert billed_to(make_quote()) == ["Customer", "Reformas Lema"]


def test_a_card_merged_into_another_gives_the_details_of_the_one_that_stays(issuer, customer):
    stays, absorbed = customer(**LEMA), customer("Reformas Lema")
    quote = make_quote(customer_name="", customer_id=str(absorbed.id))

    run("customer.customer.merge", {"id": str(stays.id), "absorbed_id": str(absorbed.id)})

    assert billed_to(quote)[-2:] == ["Calle Mar 2, 15001 A Coruña, Spain", "Tax ID: B76543214"]


def test_a_deleted_card_leaves_the_quote_only_its_name(issuer, customer):
    card = customer(**LEMA)
    quote = make_quote(customer_name="", customer_id=str(card.id))

    run("customer.customer.delete", {"id": str(card.id)})

    assert billed_to(quote) == ["Customer", "Reformas Lema SL"]


def test_it_changes_nothing_of_the_quote(issuer):
    quote = make_quote()
    before = stored(quote).updated_at

    downloaded(quote)

    assert (stored(quote).updated_at, stored(quote).status) == (before, "draft")


def test_without_permission_to_see_quotes_there_is_no_pdf(issuer):
    quote = make_quote()
    admin = ctx_for()

    with pytest.raises(PermissionDenied):
        downloaded(quote, dataclasses.replace(admin, permissions=admin.permissions - {"invoice.view_quote"}))


def test_the_quote_of_another_business_does_not_exist(issuer, hub_b):
    quote = make_quote()

    with use_hub(hub_b), pytest.raises(NotFound):
        downloaded(quote, ctx_for(scope=B))


def test_without_the_libraries_that_print_it_says_so(issuer, monkeypatch):
    quote = make_quote()

    def missing():
        raise OSError("cannot load library 'libpango-1.0-0'")

    monkeypatch.setattr(pdf, "_weasyprint", missing)

    with pytest.raises(OperationError) as refused:
        downloaded(quote)
    assert (refused.value.status, refused.value.code) == (503, "invoice.pdf_unavailable")
