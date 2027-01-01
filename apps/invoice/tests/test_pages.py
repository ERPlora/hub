"""The page of an invoice and of a quote that their screen shows: the A4 their PDF is printed from, the same string,
served to the screen's frame by a route of its own, framed only by the hub and running nothing."""

import dataclasses
import re
from pathlib import Path

import pytest
from django.utils.html import escape, strip_tags
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import registry
from live import pdf

from apps.invoice.tests.conftest import A, HUB_DB, ctx_for, run
from apps.invoice.tests.manual import manual
from apps.invoice.tests.printed import unreadable_records
from apps.invoice.tests.quoted import make_quote
from base.tests.framed_pages import keeps_its_text_size, turns_no_number_into_a_call

pytestmark = HUB_DB

BY_INVOICE = "verifactu.record.by_invoice"
TEMPLATE = Path(__file__).resolve().parents[1] / "templates" / "invoice" / "invoice.html"


def printed_from(monkeypatch, download) -> str:
    """The page the PDF that ``download()`` asks for is printed from."""
    pages = []

    def spied(html, **_):
        pages.append(html)
        return b"%PDF-"

    monkeypatch.setattr(pdf, "render_pdf", spied)
    download()
    [page] = pages
    return page


def invoice_page(invoice, ctx=None, **more) -> str:
    return run("invoice.invoice.page", {"invoice_id": str(invoice.id), **more}, ctx).html


# The invoice


def test_an_invoices_page_is_the_page_its_pdf_is_printed_from(issuer, monkeypatch):
    invoice = manual()

    shown = invoice_page(invoice)

    assert shown == printed_from(monkeypatch, lambda: run("invoice.invoice.pdf", {"invoice_id": str(invoice.id)}))


GERMAN = {
    "customer_name": "Stuttgart Handel GmbH",
    "customer_country": "DE",
    "customer_id_type": "02",
    "customer_tax_id": "DE136695976",
    "customer_address": "Königstraße 5, 70173 Stuttgart",
}


def billed_to(invoice, language: str) -> list[str]:
    """What the page of ``invoice`` says in its customer's box, a text per line."""
    box = invoice_page(invoice, ctx_for(language=language)).partition('<div class="bill-to">')[2]
    lines = strip_tags(box.partition('<table class="lines">')[0]).splitlines()
    return [line.strip() for line in lines if line.strip()]


@pytest.mark.parametrize(("language", "country"), [("en", "Germany"), ("es", "Alemania")])
def test_a_customer_abroad_goes_with_their_country_by_its_name(issuer, language, country):
    said = billed_to(manual(**GERMAN), language)

    assert said[1:4] == ["Stuttgart Handel GmbH", "Königstraße 5, 70173 Stuttgart", country]
    assert "DE" not in said


def test_the_rectifying_invoice_of_a_customer_abroad_names_the_country_too(issuer):
    rectifying = run("invoice.invoice.rectify", {"invoice_id": str(manual(**GERMAN).id), "reason": "Wrong price"}).invoice

    assert billed_to(rectifying, "es")[3] == "Alemania"


def test_an_address_that_already_ends_in_its_country_does_not_repeat_it(issuer):
    # The address a customer's card fills in on the sheet carries the country.
    invoice = manual(**{**GERMAN, "customer_address": "Königstraße 5, 70173 Stuttgart, Alemania"})

    assert billed_to(invoice, "es")[2:4] == ["Königstraße 5, 70173 Stuttgart, Alemania", "NIF: DE136695976"]


def test_a_city_named_as_its_country_does_not_hide_the_country(issuer):
    invoice = manual(
        **{**GERMAN, "customer_country": "LU", "customer_tax_id": "LU15027442", "customer_address": "Rue 1, L-1000 Luxembourg"}
    )

    assert billed_to(invoice, "en")[2:4] == ["Rue 1, L-1000 Luxembourg", "Luxembourg"]


def test_a_customer_in_spain_goes_without_a_country(issuer):
    assert billed_to(manual(), "es")[1:] == ["Talleres Pérez SL", "Calle Luna 3", "NIF: B12345674"]


def test_it_carries_the_qr_of_its_record_on_top(issuer):
    invoice = manual()
    record = run(BY_INVOICE, {"invoice_id": str(invoice.id)}).record

    shown = invoice_page(invoice)

    assert "QR tributario:" in shown and escape(record.qr_svg) in shown
    assert shown.index("QR tributario:") < shown.index(invoice.number, shown.index("<body"))


def test_a_copy_is_the_copy_its_pdf_prints(issuer, monkeypatch):
    invoice = manual()

    shown = invoice_page(invoice, duplicate=True)

    pdf_of_the_copy = {"invoice_id": str(invoice.id), "duplicate": True}
    assert shown == printed_from(monkeypatch, lambda: run("invoice.invoice.pdf", pdf_of_the_copy))
    assert 'class="doc-copy">Copy<' in shown and 'class="doc-copy"' not in invoice_page(invoice)


def test_on_screen_the_page_keeps_the_margins_and_the_boxes_of_its_paper():
    screen, _, printed = TEMPLATE.read_text(encoding="utf-8").partition("@media print")

    margin = re.search(r"@page \{ size: A4; margin: (\d+mm); \}", screen).group(1)
    assert re.search(rf"\.sheet \{{[^}}]*padding: {margin};", screen)
    assert re.search(r"\.bill-to \{[^}]*border: 1px solid #d9d6cf", screen)
    assert not re.search(r"\.bill-to \{[^}]*(background|border)", printed)


def test_a_record_that_cannot_be_read_shows_no_page(issuer, monkeypatch):
    """Never an invoice without its QR."""
    invoice = manual()
    unreadable_records(monkeypatch)

    with pytest.raises(Conflict) as refused:
        invoice_page(invoice)
    assert refused.value.code == "invoice.record_unreadable"


def test_an_employee_sees_the_page_of_theirs_and_never_of_someone_elses(issuer, make_user):
    ana = dataclasses.replace(ctx_for("hub_employee"), actor=make_user("ana", role="hub_employee"))
    theirs, other = manual(ana), manual()

    assert theirs.number in invoice_page(theirs, ana)
    with pytest.raises(NotFound) as refused:
        invoice_page(other, ana)
    assert refused.value.code == "invoice.not_found"


def test_without_permission_to_see_invoices_there_is_no_page(issuer):
    invoice = manual()
    admin = ctx_for()

    with pytest.raises(PermissionDenied):
        invoice_page(invoice, dataclasses.replace(admin, permissions=admin.permissions - {"invoice.view_invoice"}))


# The quote


def test_a_quotes_page_is_the_page_its_pdf_is_printed_from(issuer, monkeypatch):
    quote = make_quote()

    shown = run("invoice.quote.page", {"number": quote.number}).html

    assert shown == printed_from(monkeypatch, lambda: run("invoice.quote.pdf", {"number": quote.number}))
    assert "QR tributario:" not in shown


def test_without_permission_to_see_quotes_there_is_no_page(issuer):
    quote = make_quote()
    admin = ctx_for()

    with pytest.raises(PermissionDenied):
        run("invoice.quote.page", {"number": quote.number}, dataclasses.replace(admin, permissions=admin.permissions - {"invoice.view_quote"}))


def test_the_pages_are_the_screens_own_and_never_an_assistant_tool():
    assert registry["invoice.invoice.page"].not_for_models == "system"
    assert registry["invoice.quote.page"].not_for_models == "system"


# On a phone


def page_of(kind: str) -> str:
    if kind == "invoice":
        return invoice_page(manual())
    return run("invoice.quote.page", {"number": make_quote().number}).html


@pytest.mark.parametrize("kind", ["invoice", "quote"])
def test_on_a_phone_the_page_keeps_its_text_at_the_size_written(issuer, kind):
    assert keeps_its_text_size(page_of(kind))


@pytest.mark.parametrize("kind", ["invoice", "quote"])
def test_on_a_phone_no_number_of_the_page_is_a_call(issuer, kind):
    assert turns_no_number_into_a_call(page_of(kind))


# The routes the screen frames


@pytest.fixture
def admin_client(client, make_user):
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    return client


def framed(client, path: str, **params):
    return client.get(f"/api{path}", params, HTTP_HOST=f"{A.key}.localhost")


def policy(response) -> dict[str, str]:
    header = response["Content-Security-Policy"]
    return dict(directive.strip().partition(" ")[::2] for directive in header.split(";") if directive.strip())


@pytest.mark.parametrize("kind", ["invoice", "quote"])
def test_the_page_is_served_as_html_framed_only_by_the_hub_and_running_nothing(issuer, admin_client, kind):
    if kind == "invoice":
        document = manual()
        response = framed(admin_client, "/invoice/invoices/page", invoice_id=str(document.id))
        page = invoice_page(document)
    else:
        document = make_quote()
        response = framed(admin_client, "/invoice/quotes/page", quote_id=str(document.id))
        page = run("invoice.quote.page", {"number": document.number}).html

    assert (response.status_code, response["Content-Type"]) == (200, "text/html; charset=utf-8")
    assert response.content.decode() == page
    assert policy(response) == {
        "default-src": "'none'",
        "style-src": "'unsafe-inline'",
        "img-src": "data:",
        "base-uri": "'none'",
        "form-action": "'none'",
        "frame-ancestors": "'self'",
    }
    assert (response["X-Frame-Options"], response["Cache-Control"]) == ("SAMEORIGIN", "no-store")


def test_without_a_session_the_route_answers_the_401_envelope(issuer, client):
    invoice = manual()

    refused = framed(client, "/invoice/invoices/page", invoice_id=str(invoice.id))

    assert (refused.status_code, refused.json()["error"]["code"]) == (401, "unauthorized")
