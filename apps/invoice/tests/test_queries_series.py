"""The Series list searched and sorted by the name each row shows: a series created by itself keeps its English name
and the list says it in the reader's language."""

import pytest
from django.utils import translation

from apps.invoice.models import InvoiceSeries
from apps.invoice.queries.series import born_series_values
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

YEAR = 2026


@pytest.fixture(autouse=True)
def born_by_themselves():
    """The three series the first sale, invoice and refund of the year create."""
    for code in ("TICKET", "FACT", "RECT"):
        InvoiceSeries.objects.create(code=code, year=YEAR, **born_series_values(code, YEAR))


def listed(language: str, **asked) -> list[tuple[str, str]]:
    """The Series list as a person reading the Hub in ``language`` sees it."""
    with translation.override(language):
        page = run("invoice.series.list", asked, ctx_for(language=language))
    return [(row.code, row.display_name) for row in page.rows]


def test_a_series_created_by_itself_is_found_by_the_name_the_list_shows():
    assert listed("es", search="Facturas", sort="code", dir="asc") == [
        ("FACT", "Facturas"),
        ("RECT", "Facturas rectificativas"),
    ]
    assert listed("es", search="tiques") == [("TICKET", "Tiques del TPV")]
    assert listed("en", search="pos tickets") == [("TICKET", "POS tickets")]


def test_a_series_the_business_named_is_found_by_its_own_name_and_not_by_the_factory_one():
    InvoiceSeries.objects.filter(code="RECT").update(name="Abonos")
    InvoiceSeries.objects.create(code="SHOP", year=YEAR, name="Tienda online", invoice_type="F1", prefix="SHOP")
    assert listed("es", search="rectificativas") == []
    assert listed("es", search="abonos") == [("RECT", "Abonos")]
    assert listed("en", search="tienda") == [("SHOP", "Tienda online")]


def test_the_name_column_sorts_by_the_name_the_list_shows():
    assert [code for code, _name in listed("es", sort="name", dir="asc")] == ["FACT", "RECT", "TICKET"]
    assert [code for code, _name in listed("en", sort="name", dir="asc")] == ["FACT", "TICKET", "RECT"]
    assert [code for code, _name in listed("es", sort="name", dir="desc")] == ["TICKET", "RECT", "FACT"]


def test_a_series_of_the_business_named_like_a_factory_one_is_not_found_by_the_factory_translation():
    InvoiceSeries.objects.create(code="WEB", year=YEAR, name="Invoices", invoice_type="F1", prefix="WEB")
    assert listed("es", search="facturas", sort="code", dir="asc") == [
        ("FACT", "Facturas"),
        ("RECT", "Facturas rectificativas"),
    ]
