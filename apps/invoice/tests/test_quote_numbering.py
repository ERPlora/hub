"""The numbering of the quotes (INVOICE-F32): PRE and the series' format unless the business says otherwise, a
counter of its own for each year taken with ``UPDATE … RETURNING``, apart from the invoice series."""

import datetime as dt

import pytest
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.invoice.models import QuoteSeries
from apps.invoice.tests.conftest import HUB_DB, ctx_for, fields, run
from apps.invoice.tests.quoted import make_quote, spent

pytestmark = HUB_DB


def numbering(ctx=None):
    return run("invoice.quote_numbering.get", {}, ctx)


def set_numbering(ctx=None, **data):
    return run("invoice.quote_numbering.update", data, ctx)


def test_it_starts_with_pre_and_the_format_of_the_series(today):
    shown = numbering()
    assert (shown.year, shown.prefix, shown.format) == (today.year, "PRE", "")
    assert shown.next_number == f"PRE-{today.year}-000001"
    make_quote()
    assert numbering().next_number == f"PRE-{today.year}-000002"


def test_its_prefix_and_format_change_for_the_quotes_made_from_now_on(today):
    before = make_quote()
    shown = set_numbering(prefix="OF", format="{prefix}/{year}/{seq:03d}")
    assert shown.next_number == f"OF/{today.year}/002"
    assert make_quote().number == f"OF/{today.year}/002"
    assert run("invoice.quote.get", {"quote_id": str(before.id)}).number == f"PRE-{today.year}-000001"
    changed = OutboxEvent.objects.filter(name="invoice.quote_numbering.updated").values_list("payload", flat=True)
    assert list(changed) == [{"year": today.year, "fields": ["format", "prefix"]}]


def test_saving_the_same_tells_nothing():
    set_numbering(prefix="PRE")
    set_numbering()
    assert not OutboxEvent.objects.filter(name="invoice.quote_numbering.updated").exists()


def test_each_year_starts_at_one_with_the_last_prefix_and_format(today):
    set_numbering(prefix="OF")
    make_quote()
    next_year = dt.date(today.year + 1, 1, 2)
    assert make_quote(date=str(next_year)).number == f"OF-{today.year + 1}-000001"
    assert QuoteSeries.objects.get(year=today.year + 1).prefix == "OF"


@pytest.mark.parametrize(
    ("data", "field"),
    [
        ({"format": "{prefix}-{seq}"}, "format"),
        ({"format": "{prefix}-{year}"}, "format"),
        ({"prefix": "PRÉ"}, "prefix"),
        ({"prefix": "D'O"}, "prefix"),
        ({"format": "{prefix}<{year}>-{seq}"}, "format"),
    ],
)
def test_a_format_or_a_prefix_the_series_refuse_is_refused(data, field):
    for change in (set_numbering, preview):
        with pytest.raises(ValidationError) as refused:
            change(**data)
        assert fields(refused.value) == {field}


def test_numbers_that_would_not_fit_are_refused_under_what_was_changed():
    with pytest.raises(InvalidPayload) as refused:
        set_numbering(prefix="P" * 20, format="{prefix}{prefix}{prefix}-{year}-{seq:09d}")
    assert set(refused.value.fields) == {"format"}
    assert numbering().prefix == "PRE"


def test_a_number_another_quote_has_is_refused_and_nothing_is_made(today):
    make_quote()
    QuoteSeries.objects.filter(year=today.year).update(current_number=0)
    with pytest.raises(Conflict) as refused:
        make_quote()
    assert refused.value.code == "invoice.quote_number_taken"
    assert spent() == (1, 0)


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
def test_only_who_keeps_the_series_changes_it(role):
    with pytest.raises(PermissionDenied):
        set_numbering(ctx_for(role), prefix="OF")
    assert numbering().prefix == "PRE"


def test_whoever_makes_quotes_reads_it(today):
    assert numbering(ctx_for("hub_employee")).next_number == f"PRE-{today.year}-000001"


def preview(ctx=None, **typed):
    """The next number «Quote numbering» says with the prefix and the format typed in it."""
    return run("invoice.quote_numbering.preview", {"prefix": "PRE", **typed}, ctx)


def test_the_next_number_follows_the_prefix_and_the_format_typed_without_saving_them(today):
    assert preview(prefix="OF").next_number == f"OF-{today.year}-000001"
    make_quote()
    shown = preview(prefix="OF", format="{prefix}/{year}/{seq:03d}")
    assert (shown.year, shown.prefix, shown.format, shown.next_number) == (
        today.year,
        "OF",
        "{prefix}/{year}/{seq:03d}",
        f"OF/{today.year}/002",
    )
    assert numbering().next_number == f"PRE-{today.year}-000002"
    assert make_quote().number == f"PRE-{today.year}-000002"


@pytest.mark.parametrize(
    ("typed", "field"),
    [
        ({"prefix": ""}, "prefix"),
        ({"prefix": "PRÉ"}, "prefix"),
        ({"format": "{prefix}-{seq}"}, "format"),
    ],
)
def test_what_the_numbering_would_refuse_gives_no_number(typed, field):
    with pytest.raises(ValidationError) as refused:
        preview(**typed)
    assert fields(refused.value) == {field}


@pytest.mark.parametrize("role", ["hub_employee", "hub_accountant"])
def test_only_whoever_keeps_the_series_reads_what_a_change_would_give(role):
    with pytest.raises(PermissionDenied):
        preview(ctx_for(role), prefix="OF")
