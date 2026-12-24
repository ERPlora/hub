"""A series that opens by itself on its first document of a year (INVOICE-F11) never gives another series' numbers: it is
checked as one created by hand is, and what is shown before issuing says the same."""

import datetime as dt

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import LINE, RECIPIENT, manual, refused

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: 2 January 2027, the first days a business still invoices the year that ended.
NEW_YEAR = ("Europe/Madrid", dt.datetime(2027, 1, 2, 11, 0, tzinfo=dt.UTC))
SAME_NUMBERS = {
    "en": "The EVENTOS series already numbers like this (O-2027-000001): choose another prefix or another format.",
    "es": "La serie EVENTOS ya numera así (O-2027-000001): elige otro prefijo u otro formato.",
}


def series(code: str, year: int, prefix: str) -> None:
    run("invoice.series.create", {"code": code, "invoice_type": "F1", "year": year, "prefix": prefix})


@pytest.fixture
def taken_next_year(at):
    """OBRAS numbers with «O» in 2026, and EVENTOS does in 2027, the year OBRAS has not opened yet."""
    at(NEW_YEAR)
    series("EVENTOS", 2026, "E")
    series("EVENTOS", 2027, "O")
    series("OBRAS", 2026, "O")


def test_a_series_is_not_born_with_the_numbers_another_one_gives_that_year(taken_next_year):
    assert manual(series_code="EVENTOS", issue_date="2027-01-01").number == "O-2027-000001"
    error = refused(series_code="OBRAS", issue_date="2027-01-01")
    assert (error.code, error.message) == ("invoice.series_numbers_taken", SAME_NUMBERS["en"])
    assert not InvoiceSeries.objects.filter(code="OBRAS", year=2027).exists()
    # The year it does have is numbered as always, and so is the new one once it is opened with a prefix of its own.
    assert manual(series_code="OBRAS", issue_date="2026-12-31").number == "O-2026-000001"
    series("OBRAS", 2027, "OB")
    assert manual(series_code="OBRAS", issue_date="2027-01-01").number == "OB-2027-000001"


def test_nor_in_a_year_before_it_was_created(at):
    at(NEW_YEAR)
    series("EVENTOS", 2026, "O")
    series("EVENTOS", 2027, "E")
    series("OBRAS", 2027, "O")
    assert manual(series_code="EVENTOS", issue_date="2026-12-31").number == "O-2026-000001"
    assert refused(series_code="OBRAS", issue_date="2026-12-31").code == "invoice.series_numbers_taken"


@pytest.mark.parametrize("language", ["en", "es"])
def test_the_preview_of_the_invoice_says_the_same(taken_next_year, language):
    asked = {"lines": [LINE], **RECIPIENT, "series_code": "OBRAS", "issue_date": "2027-01-01"}
    with translation.override(language), pytest.raises(Conflict) as error:
        run("invoice.invoice.create_preview", asked, ctx_for(language=language))
    assert (error.value.code, error.value.message) == ("invoice.series_numbers_taken", SAME_NUMBERS[language])


def test_a_rectification_and_its_preview_are_refused_too(at):
    at(NEW_YEAR)
    series("EVENTOS", 2026, "E")
    series("EVENTOS", 2027, "R")
    series("RECT", 2026, "R")
    asked = {"invoice_id": str(manual().id), "reason": "Wrong price"}
    before = Invoice.objects.count()
    for name in ("invoice.invoice.rectification_preview", "invoice.invoice.rectify"):
        with pytest.raises(Conflict) as error:
            run(name, asked)
        assert error.value.code == "invoice.series_numbers_taken"
    assert Invoice.objects.count() == before


def test_a_charge_is_still_taken_and_its_ticket_waits_for_a_prefix_of_its_own(at, product, charge):
    at(NEW_YEAR)
    product("Shampoo", "SHA", 1210, "product.generic")
    series("EVENTOS", 2026, "E")
    series("EVENTOS", 2027, "T")
    run("invoice.series.create", {"code": "TICKET", "invoice_type": "F2", "year": 2026, "prefix": "T"})
    sale = charge("born-same-0001", [{"product": "SHA"}])
    assert (sale.status, sale.invoice_status, sale.invoice_number) == ("completed", "pending", "")
    with pytest.raises(Conflict) as error:
        run("sale.sale.issue_documents", {"sale_id": str(sale.id)})
    assert error.value.code == "invoice.series_numbers_taken"
    run("invoice.series.create", {"code": "TICKET", "invoice_type": "F2", "year": 2027, "prefix": "TK"})
    assert run("sale.sale.issue_documents", {"sale_id": str(sale.id)}).invoice_number == "TK-2027-000001"
    assert charge("born-same-0002", [{"product": "SHA"}]).invoice_number == "TK-2027-000002"
