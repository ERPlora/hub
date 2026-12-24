"""The Series list searched and sorted by the name each row shows: a series created by itself keeps its English name
and the list says it in the reader's language. And the next number the edit window says while it is being typed."""

import uuid

import pytest
from django.utils import translation
from live.errors import NotFound, PermissionDenied
from pydantic import ValidationError

from apps.invoice.models import InvoiceSeries
from apps.invoice.queries.series import born_series_values
from apps.invoice.tests.conftest import HUB_DB, ctx_for, fields, run
from apps.invoice.tests.test_services import manual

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


def preview(series_id, ctx=None, **typed) -> object:
    """The next number the edit window of a series says with what is typed in it."""
    return run("invoice.series.preview", {"series_id": str(series_id), "next_number": 1, **typed}, ctx)


def test_the_next_number_follows_the_prefix_the_format_and_the_next_number_typed_without_saving_them():
    series = InvoiceSeries.objects.create(
        code="EVT", year=YEAR, name="Events", invoice_type="F1", prefix="EV", format="{prefix}/{year}/{seq:04d}",
        current_number=119,
    )
    typed = {"prefix": "EV", "format": "{prefix}/{year}/{seq:04d}", "next_number": 125}
    shown = preview(series.id, **typed)
    assert (shown.series_id, shown.next_sequence, shown.next_number, shown.format_locked) == (
        series.id,
        125,
        "EV/2026/0125",
        False,
    )
    assert preview(series.id, **{**typed, "format": "{prefix}-{year}-{seq:04d}"}).next_number == "EV-2026-0125"
    assert preview(series.id, next_number=125).next_number == "EVT-2026-000125"
    assert InvoiceSeries.objects.get(pk=series.pk).current_number == 119


def test_a_series_that_numbered_a_document_says_its_own_next_number_whatever_is_typed(issuer, today):
    series = run("invoice.series.create", {"code": "SHOP", "invoice_type": "F1", "year": today.year})
    manual(series_code="SHOP")
    shown = preview(series.id, prefix="X", format="{prefix}{year}{seq:03d}", next_number=50)
    assert (shown.next_sequence, shown.next_number, shown.format_locked) == (2, f"SHOP-{today.year}-000002", True)


@pytest.mark.parametrize(
    ("typed", "field"),
    [
        ({"format": "{prefix}-{seq}"}, "format"),
        ({"prefix": "PRÉ"}, "prefix"),
        ({"next_number": 0}, "next_number"),
        ({"next_number": "120,5"}, "next_number"),
    ],
)
def test_what_the_series_would_refuse_gives_no_number(typed, field):
    with pytest.raises(ValidationError) as refused:
        preview(InvoiceSeries.objects.get(code="FACT", year=YEAR).id, **typed)
    assert fields(refused.value) == {field}


def test_a_series_that_does_not_exist_is_said_so():
    with pytest.raises(NotFound) as missing:
        preview(uuid.uuid4())
    assert missing.value.code == "invoice.series_not_found"


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
def test_only_whoever_keeps_the_series_reads_it(role):
    with pytest.raises(PermissionDenied):
        preview(InvoiceSeries.objects.get(code="FACT", year=YEAR).id, ctx_for(role))
