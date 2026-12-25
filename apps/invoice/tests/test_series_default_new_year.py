"""The default series goes on being the default one in a new year (INVOICE-F11): the series that opens by itself inherits
it, unless a later choice of the business says another, and no number changes for it. An invoice asked for without naming
its series, to the assistant or through the API (INVOICE-F03), is numbered in the one its sheet starts on: that default
one, also while the new year has not opened it, else FACT."""

import datetime as dt

import pytest

from apps.invoice.models import InvoiceSeries
from apps.invoice.queries import series as series_queries
from apps.invoice.services.numbering import series_of_year
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.manual import LINE, RECIPIENT, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: 2 January 2027, the first days of a new year.
NEW_YEAR = ("Europe/Madrid", dt.datetime(2027, 1, 2, 11, 0, tzinfo=dt.UTC))
FORMAT = "{prefix}/{year}/{seq:04d}"


@pytest.fixture(autouse=True)
def in_january(at):
    at(NEW_YEAR)


def series(code: str, year: int, *, default: bool = False, **more):
    data = {"code": code, "invoice_type": "F1", "year": year, "is_default": default, **more}
    return run("invoice.series.create", data)


def defaults() -> list[tuple[str, int]]:
    return list(InvoiceSeries.objects.filter(is_default=True).order_by("year").values_list("code", "year"))


def test_the_default_series_is_still_the_default_one_after_the_first_invoice_of_the_year():
    series("CONS", 2026, default=True, prefix="C", format=FORMAT)
    assert manual(series_code="CONS").number == "C/2027/0001"
    assert defaults() == [("CONS", 2026), ("CONS", 2027)]
    # An invoice asked for without a series goes on in it.
    asked = {"lines": [LINE], **RECIPIENT}
    assert run("invoice.invoice.create_preview", asked).next_number == "C/2027/0002"
    assert manual().number == "C/2027/0002"


def test_a_series_that_is_not_the_default_one_is_not_born_as_it():
    series("CONS", 2026, default=True)
    series("OBRAS", 2026)
    assert manual(series_code="OBRAS").number == "OBRAS-2027-000001"
    assert manual(series_code="FACT").number == "FACT-2027-000001"
    assert defaults() == [("CONS", 2026)]


def test_the_one_the_business_marked_for_the_new_year_stays_the_default_one():
    series("CONS", 2026, default=True)
    series("WEB", 2027, default=True)
    assert manual(series_code="CONS").number == "CONS-2027-000001"
    assert defaults() == [("CONS", 2026), ("WEB", 2027)]


def test_the_default_one_of_an_older_year_does_not_come_back_over_the_last_one():
    series("CONS", 2025, default=True)
    series("WEB", 2026, default=True)
    assert manual(series_code="CONS").number == "CONS-2027-000001"
    assert defaults() == [("CONS", 2025), ("WEB", 2026)]
    assert manual(series_code="WEB").number == "WEB-2027-000001"
    assert defaults() == [("CONS", 2025), ("WEB", 2026), ("WEB", 2027)]


def test_a_year_before_the_series_was_created_does_not_take_its_default():
    series("CONS", 2027, default=True)
    assert manual(series_code="CONS", issue_date="2026-12-31").number == "CONS-2026-000001"
    assert defaults() == [("CONS", 2027)]


def test_a_series_marked_for_a_later_year_does_not_take_it_from_the_years_before():
    series("CONS", 2025, default=True)
    series("WEB", 2027, default=True)
    assert manual(series_code="CONS", issue_date="2026-12-31").number == "CONS-2026-000001"
    assert defaults() == [("CONS", 2025), ("CONS", 2026), ("WEB", 2027)]


def test_being_the_default_one_changes_no_number():
    """The same series, default or not, gives the same numbers in the year it opens and in the ones it has."""
    series("CONS", 2026, default=True, prefix="C", format=FORMAT, next_number=41)
    series("OBRAS", 2026, prefix="O", format=FORMAT, next_number=41)
    dates = ("2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02")
    numbers = {code: [manual(series_code=code, issue_date=day).number for day in dates] for code in ("CONS", "OBRAS")}
    assert numbers == {
        "CONS": ["C/2026/0041", "C/2026/0042", "C/2027/0001", "C/2027/0002"],
        "OBRAS": ["O/2026/0041", "O/2026/0042", "O/2027/0001", "O/2027/0002"],
    }


def test_another_series_marked_default_while_this_one_opens_leaves_it_open_without_being_it(monkeypatch):
    series("CONS", 2026, default=True)
    born = series_queries.born_series

    def marked_meanwhile(code: str, year: int) -> InvoiceSeries:
        opening = born(code, year)
        if not InvoiceSeries.objects.filter(code="WEB", year=year).exists():
            series("WEB", year, default=True)
        return opening

    monkeypatch.setattr("apps.invoice.services.numbering.born_series", marked_meanwhile)
    opened = series_of_year("CONS", 2027)
    assert (opened.code, opened.year, opened.is_default) == ("CONS", 2027, False)
    assert defaults() == [("CONS", 2026), ("WEB", 2027)]


def said_and_issued(**asked) -> tuple[str, str]:
    """The number the assistant's card says before the yes, and the one the invoice gets."""
    said = run("invoice.invoice.create_preview", {"lines": [LINE], **RECIPIENT, **asked}).next_number
    return said, manual(**asked).number


def test_the_first_invoice_of_the_year_is_numbered_in_last_years_default_series():
    series("CONS", 2026, default=True, prefix="C", format="{prefix}/{year}/{seq:04d}")
    assert said_and_issued() == ("C/2027/0001", "C/2027/0001")
    assert said_and_issued() == ("C/2027/0002", "C/2027/0002")
    assert not InvoiceSeries.objects.filter(code="FACT").exists()


def test_the_card_opens_no_series():
    series("CONS", 2026, default=True)
    run("invoice.invoice.create_preview", {"lines": [LINE], **RECIPIENT})
    assert [(row.code, row.year) for row in InvoiceSeries.objects.all()] == [("CONS", 2026)]


def test_the_last_one_marked_is_the_one():
    series("CONS", 2025, default=True)
    series("WEB", 2026, default=True)
    assert said_and_issued() == ("WEB-2027-000001", "WEB-2027-000001")


def test_a_default_series_the_new_year_has_without_being_it_leaves_fact():
    series("OLD", 2025, default=True)
    series("CONS", 2026, default=True)
    series("CONS", 2027)
    assert said_and_issued() == ("FACT-2027-000001", "FACT-2027-000001")


def test_a_default_series_marked_later_does_not_number_an_earlier_year():
    series("CONS", 2027, default=True)
    assert said_and_issued(issue_date="2026-12-31") == ("FACT-2026-000001", "FACT-2026-000001")


@pytest.mark.parametrize("year", [2026, 2027])
@pytest.mark.parametrize("unusable", [{"is_active": False}, {"invoice_type": "R1"}])
def test_a_default_series_that_issues_no_manual_invoice_leaves_fact(year, unusable):
    series("CONS", year, default=True, **unusable)
    assert said_and_issued() == ("FACT-2027-000001", "FACT-2027-000001")


def test_a_named_series_is_the_one_whatever_is_default():
    series("CONS", 2026, default=True)
    assert said_and_issued(series_code="FACT") == ("FACT-2027-000001", "FACT-2027-000001")
