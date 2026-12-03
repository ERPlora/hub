"""What the database itself keeps true of a quote, whoever writes it: its money adds up, its validity is not before its
date, its number is one and its year's counter is one."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.invoice.models import Quote, QuoteLine, QuoteSeries
from apps.invoice.tests.conftest import HUB_DB

pytestmark = HUB_DB


def quote(series, sequence=1, **more) -> Quote:
    values = {
        "series": series,
        "sequence": sequence,
        "number": f"PRE-2026-{sequence:06d}",
        "date": "2026-11-24",
        "valid_until": "2026-12-24",
        "customer_name": "Reformas Lema",
        "base_amount": 100,
        "tax_amount": 21,
        "total_amount": 121,
        "currency": "EUR",
        **more,
    }
    return Quote.objects.create(**values)


def refused(make) -> None:
    with pytest.raises(IntegrityError), atomic():
        make()


@pytest.fixture
def series(db):
    return QuoteSeries.objects.create(year=2026)


def test_a_quote_is_born_a_draft_with_its_counter_s_defaults(series):
    assert (series.prefix, series.format, series.current_number) == ("PRE", "", 0)
    assert quote(series).status == Quote.Status.DRAFT == "draft"


def test_its_total_is_its_base_and_its_tax(series):
    refused(lambda: quote(series, total_amount=120))


def test_its_validity_is_not_before_its_date(series):
    refused(lambda: quote(series, valid_until="2026-11-23"))


def test_a_number_and_a_place_in_its_counter_are_one_quote_s(series):
    quote(series)
    refused(lambda: quote(series, 2, number="PRE-2026-000001"))
    refused(lambda: quote(series, 1, number="PRE-2026-000099"))


def test_a_year_has_one_counter(series):
    refused(lambda: QuoteSeries.objects.create(year=2026))


def test_a_line_adds_up(series):
    owner = quote(series)
    values = {"quote": owner, "position": 1, "description": "Work", "quantity": 1, "unit_price": 100, "tax_rate": 21}
    refused(lambda: QuoteLine.objects.create(**values, base_amount=100, tax_amount=21, total_amount=100))
    assert QuoteLine.objects.create(**values, base_amount=100, tax_amount=21, total_amount=121).total_amount == 121
