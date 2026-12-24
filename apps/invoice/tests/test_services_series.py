"""Numbering and series of the invoice app (INVOICE-F11–F13), run as the screens, the assistant and the API run them.
The rest of its write operations are in ``test_services.py``.
"""

import datetime as dt
from decimal import Decimal

import pytest
from django.utils import translation
from live.errors import Conflict, OperationError, PermissionDenied

from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.services.numbering import NUMBER_TAKEN
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.test_services import MADRID, at, events, manual

pytestmark = HUB_DB


# ── Numbering (INVOICE-F11) ─────────────────────────────────────────────────────────────────────


def test_a_new_year_opens_its_series_inheriting_the_last_ones_and_starts_again(
    issuer, monkeypatch
):
    run(
        "invoice.series.create",
        {
            "code": "FACT",
            "invoice_type": "F1",
            "year": 2026,
            "name": "Facturas",
            "format": "F{year}/{seq:04d}",
        },
    )
    at(monkeypatch, dt.datetime(2026, 12, 31, 22, 0, tzinfo=MADRID))
    assert manual().number == "F2026/0001"
    # 00:30 on 1 January in Madrid is still 2026 in UTC: the business's day decides.
    at(monkeypatch, dt.datetime(2026, 12, 31, 23, 30, tzinfo=dt.UTC))
    invoice = manual()
    assert (invoice.number, invoice.issue_date, invoice.year) == (
        "F2027/0001",
        dt.date(2027, 1, 1),
        2027,
    )
    new_year = InvoiceSeries.objects.get(code="FACT", year=2027)
    assert (new_year.name, new_year.format, new_year.is_default) == (
        "Facturas",
        "F{year}/{seq:04d}",
        False,
    )


def test_a_series_of_the_business_opens_the_new_year_on_its_first_invoice_after_another_series_has(
    issuer, monkeypatch
):
    # The «Series» select offers it in January with last year's row only: issuing in it must open its year.
    run(
        "invoice.series.create",
        {
            "code": "DEV",
            "invoice_type": "F1",
            "year": 2026,
            "name": "Devoluciones",
            "prefix": "D",
            "format": "{prefix}{year}/{seq:03d}",
        },
    )
    at(monkeypatch, dt.datetime(2027, 1, 15, 10, 0, tzinfo=MADRID))
    assert manual("FACT").year == 2027
    invoice = manual("DEV")
    assert (invoice.number, invoice.year) == ("D2027/001", 2027)
    born = InvoiceSeries.objects.get(code="DEV", year=2027)
    assert (born.name, born.invoice_type, born.prefix, born.is_active) == (
        "Devoluciones",
        "F1",
        "D",
        True,
    )


def test_a_series_continues_the_numbering_of_another_system(issuer, today):
    run(
        "invoice.series.create",
        {"code": "FACT", "invoice_type": "F1", "year": today.year, "next_number": 120},
    )
    assert manual().number == f"FACT-{today.year}-000120"


def test_a_manual_invoice_says_what_the_operation_is_by_its_lines(issuer):
    # VeriFactu's DescripcionOperacion: the concepts invoiced, at most 500 characters.
    invoice = manual(
        lines=[
            {"description": "Haircut course", "quantity": "1", "unit_price": 5000, "tax_rate": "21"},
            {"description": "Dye kit", "quantity": "2", "unit_price": 1000, "tax_rate": "21"},
        ]
    )
    assert invoice.description == "Haircut course, Dye kit"
    assert [(line.unit_price, line.discount_amount) for line in invoice.lines] == [
        (Decimal("5000"), 0),
        (Decimal("1000"), 0),
    ]
    many = manual(
        lines=[
            {"description": "x" * 255, "quantity": "1", "unit_price": 100, "tax_rate": "21"}
        ]
        * 3
    )
    assert len(many.description) == 500


def test_a_number_that_exists_in_the_series_is_refused_and_the_counter_does_not_move(
    issuer, monkeypatch
):
    # Series made before the year was required (a format without {year}): next year repeats the
    # numbers, and the guard refuses the second one without spending it.
    for year in (2026, 2027):
        InvoiceSeries.objects.create(
            code="FACT", invoice_type="F1", year=year, prefix="F", format="F-{seq}"
        )
    at(monkeypatch, dt.datetime(2026, 6, 1, 12, tzinfo=MADRID))
    assert manual().number == "F-1"
    at(monkeypatch, dt.datetime(2027, 6, 1, 12, tzinfo=MADRID))
    with pytest.raises(Conflict) as refused:
        manual()
    assert refused.value.code == "invoice.number_taken"
    said = refused.value.message
    assert (said.template, said.params) == (NUMBER_TAKEN, {"number": "F-1", "code": "FACT"})
    assert InvoiceSeries.objects.get(code="FACT", year=2027).current_number == 0


def test_a_number_longer_than_sixty_characters_is_refused_when_the_series_is_made(issuer, today):
    # NumSerieFactura holds 60 characters: the number with its widest sequence must fit.
    long = "{prefix}-{prefix}-{prefix}-{year}-{seq:09d}"
    with pytest.raises(OperationError) as refused:
        run(
            "invoice.series.create",
            {"code": "SHOP", "invoice_type": "F1", "year": today.year, "prefix": "A" * 20, "format": long},
        )
    assert (refused.value.status, set(refused.value.fields)) == (422, {"format"})
    series = run(
        "invoice.series.create",
        {"code": "SHOP", "invoice_type": "F1", "year": today.year, "format": long},
    )
    with pytest.raises(OperationError) as refused:
        run("invoice.series.update", {"series_id": str(series.id), "prefix": "B" * 20})
    assert (refused.value.status, set(refused.value.fields)) == (422, {"prefix"})


def test_a_manual_invoice_is_numbered_in_a_series_of_this_year(issuer, today):
    old = run(
        "invoice.series.create",
        {"code": "OLD", "invoice_type": "F1", "year": today.year - 1},
    )
    with pytest.raises(Conflict) as refused:
        manual(series_id=str(old.id))
    assert (refused.value.code, set(refused.value.fields)) == (
        "invoice.series_other_year",
        {"series_id"},
    )
    assert InvoiceSeries.objects.get(pk=old.id).current_number == 0


def test_a_manual_ticket_stops_at_the_tickets_limit(issuer):
    # The same limit as the till's (RD 1619/2012 art. 4): above it, only a full invoice.
    over = [{"description": "Course", "quantity": "1", "unit_price": 247935, "tax_rate": "21"}]
    with pytest.raises(Conflict) as refused:
        run("invoice.invoice.create", {"series_code": "TICKET", "lines": over})
    assert refused.value.code == "invoice.ticket_over_limit"
    assert not Invoice.objects.exists()
    at_limit = [{"description": "Course", "quantity": "1", "unit_price": 247934, "tax_rate": "21"}]
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": at_limit})
    assert (ticket.invoice_type, ticket.total_amount) == ("F2", 300000)


def test_the_tickets_limit_is_said_with_its_thousands_grouped(issuer):
    # «3.000,00 €» in Spanish and «€3,000.00» in English, never «3000.00 €».
    over = [{"description": "Course", "quantity": "1", "unit_price": 247935, "tax_rate": "21"}]
    for language, amount in (("es", "3.000,00 €"), ("en", "€3,000.00")):
        with translation.override(language), pytest.raises(Conflict) as refused:
            run("invoice.invoice.create", {"series_code": "TICKET", "lines": over})
        assert refused.value.code == "invoice.ticket_over_limit"
        assert amount in refused.value.message.replace("\u00a0", " ").replace("\u202f", " ")


# ── Series (INVOICE-F12, F13) ───────────────────────────────────────────────────────────────────


def test_a_series_is_created_with_the_code_as_prefix_and_the_next_number(db):
    series = run(
        "invoice.series.create",
        {
            "code": "shop",
            "name": "Shop",
            "invoice_type": "F1",
            "year": 2026,
            "next_number": 5,
        },
    )
    assert (series.code, series.prefix, series.current_number, series.next_number) == (
        "SHOP",
        "SHOP",
        4,
        "SHOP-2026-000005",
    )
    assert events("invoice.series.created")[-1].payload == {
        "id": str(series.id),
        "code": "SHOP",
        "year": 2026,
    }


def test_a_code_is_unique_in_its_year(db):
    run("invoice.series.create", {"code": "SHOP", "invoice_type": "F1", "year": 2026})
    with pytest.raises(Conflict) as refused:
        run(
            "invoice.series.create",
            {"code": "SHOP", "invoice_type": "F2", "year": 2026},
        )
    assert (refused.value.code, set(refused.value.fields)) == (
        "invoice.series_exists",
        {"code"},
    )
    run("invoice.series.create", {"code": "SHOP", "invoice_type": "F1", "year": 2027})


SAME_NUMBERS = {
    "en": "The {code} series already numbers like this ({number}): choose another prefix or another format.",
    "es": "La serie {code} ya numera así ({number}): elige otro prefijo u otro formato.",
}


def refused_as_shared(name: str, data: dict, *, language: str = "en") -> Conflict:
    with translation.override(language), pytest.raises(Conflict) as refused:
        run(name, data, ctx_for(language=language))
    assert refused.value.code == "invoice.series_numbers_taken"
    return refused.value


@pytest.mark.parametrize("language", ["en", "es"])
def test_a_series_is_not_created_with_the_numbers_another_series_of_its_year_gives(db, language):
    """hub#3432: «TIENDA» and «TALLER» both with the prefix «F» gave two invoices the number «F-2026-000001»."""
    run("invoice.series.create", {"code": "TIENDA", "invoice_type": "F1", "year": 2026, "prefix": "F"})
    refused = refused_as_shared(
        "invoice.series.create", {"code": "TALLER", "invoice_type": "F1", "year": 2026, "prefix": "F"}, language=language
    )
    said = SAME_NUMBERS[language].format(code="TIENDA", number="F-2026-000001")
    assert (refused.message, refused.fields) == (said, {"prefix": said})
    assert not InvoiceSeries.objects.filter(code="TALLER").exists()


def test_numbers_that_differ_only_in_the_width_of_the_counter_are_the_same_numbers(db):
    """«F-2026-0001» and «F-2026-000001» part ways only until the counter outgrows the narrower width."""
    run("invoice.series.create", {"code": "TIENDA", "invoice_type": "F1", "year": 2026, "prefix": "F"})
    refused = refused_as_shared(
        "invoice.series.create",
        {"code": "TALLER", "invoice_type": "F1", "year": 2026, "prefix": "F", "format": "{prefix}-{year}-{seq:04d}"},
    )
    assert set(refused.fields) == {"format"}
    taller = run(
        "invoice.series.create",
        {"code": "TALLER", "invoice_type": "F1", "year": 2026, "prefix": "F", "format": "{prefix}/{year}/{seq:04d}"},
    )
    assert taller.next_number == "F/2026/0001"


def test_a_series_is_not_changed_to_the_numbers_another_series_of_its_year_gives(issuer, today):
    year = today.year
    run("invoice.series.create", {"code": "TIENDA", "invoice_type": "F1", "year": year, "prefix": "F"})
    taller = str(run("invoice.series.create", {"code": "TALLER", "invoice_type": "F1", "year": year, "prefix": "T"}).id)
    assert set(refused_as_shared("invoice.series.update", {"series_id": taller, "prefix": "F"}).fields) == {"prefix"}
    run("invoice.series.update", {"series_id": taller, "prefix": "F", "format": "{prefix}/{year}/{seq:06d}"})
    refused = refused_as_shared("invoice.series.update", {"series_id": taller, "format": "{prefix}-{year}-{seq:06d}"})
    assert set(refused.fields) == {"format"}
    assert manual("TALLER").number == f"F/{year}/000001"


def test_a_series_that_will_be_born_that_year_numbers_like_it_already(db):
    """The till's series are born with their code as prefix on their first sale; a series of the business is born in
    another year with what it had, also in a year before it was created: their numbers are taken before they are born."""
    run("invoice.series.create", {"code": "OBRAS", "invoice_type": "F1", "year": 2026, "prefix": "O"})
    cases = (
        (2027, "FACT", "FACT", "FACT-2027-000001"),
        (2027, "OBRAS", "O", "O-2027-000001"),
        (2025, "OBRAS", "O", "O-2025-000001"),
    )
    for year, code, prefix, number in cases:
        refused = refused_as_shared(
            "invoice.series.create", {"code": "EVENTOS", "invoice_type": "F1", "year": year, "prefix": prefix}
        )
        assert refused.message == SAME_NUMBERS["en"].format(code=code, number=number)
    run("invoice.series.create", {"code": "EVENTOS", "invoice_type": "F1", "year": 2025, "prefix": "E"})


def test_a_series_numbers_with_what_it_has_that_year_not_with_what_it_had_before(db):
    """A code with another prefix each year takes, that year, only the numbers of that year's prefix."""
    run("invoice.series.create", {"code": "OBRAS", "invoice_type": "F1", "year": 2025, "prefix": "A"})
    run("invoice.series.create", {"code": "OBRAS", "invoice_type": "F1", "year": 2026, "prefix": "O"})
    refused = refused_as_shared(
        "invoice.series.create", {"code": "EVENTOS", "invoice_type": "F1", "year": 2026, "prefix": "O"}
    )
    assert refused.message == SAME_NUMBERS["en"].format(code="OBRAS", number="O-2026-000001")
    eventos = run("invoice.series.create", {"code": "EVENTOS", "invoice_type": "F1", "year": 2026, "prefix": "A"})
    assert eventos.next_number == "A-2026-000001"


def test_series_that_already_share_their_numbers_still_issue_and_change_the_rest(issuer, today):
    """Series kept before this was refused are left as they are: what they issued keeps its number."""
    for code in ("TIENDA", "TALLER"):
        InvoiceSeries.objects.create(code=code, invoice_type="F1", year=today.year, prefix="F")
    assert manual("TIENDA").number == f"F-{today.year}-000001"
    taller = InvoiceSeries.objects.get(code="TALLER")
    renamed = run("invoice.series.update", {"series_id": str(taller.id), "name": "Workshop", "prefix": "F"})
    assert (renamed.name, renamed.prefix) == ("Workshop", "F")
    run("invoice.series.update", {"series_id": str(taller.id), "prefix": "W"})
    assert manual("TALLER").number == f"W-{today.year}-000001"


def test_marking_a_series_default_demotes_the_one_of_its_year(db):
    first = run(
        "invoice.series.create",
        {"code": "A", "invoice_type": "F1", "year": 2026, "is_default": True},
    )
    other_year = run(
        "invoice.series.create",
        {"code": "A", "invoice_type": "F1", "year": 2027, "is_default": True},
    )
    second = run(
        "invoice.series.create",
        {"code": "B", "invoice_type": "F1", "year": 2026, "is_default": True},
    )
    assert InvoiceSeries.objects.get(pk=first.id).is_default is False
    assert InvoiceSeries.objects.get(pk=other_year.id).is_default is True
    run("invoice.series.update", {"series_id": str(first.id), "is_default": True})
    assert InvoiceSeries.objects.get(pk=second.id).is_default is False


def test_a_series_that_continues_another_system_stays_editable_until_its_first_document(
    issuer, today,
):
    # Starting at 7 moves the counter but numbers nothing: prefix, format and next number freeze only
    # with the first document the series issues (the e2e of INVOICE-F12 caught it locked at birth).
    series = run(
        "invoice.series.create",
        {"code": "SHOP", "invoice_type": "F1", "year": today.year, "next_number": 7},
    )
    assert series.format_locked is False
    changed = run(
        "invoice.series.update",
        {"series_id": str(series.id), "prefix": "W"},
    )
    changed = run(
        "invoice.series.update",
        {"series_id": str(series.id), "format": "{prefix}{year}{seq:03d}", "next_number": 8},
    )
    assert (changed.prefix, changed.next_number, changed.format_locked) == (
        "W",
        f"W{today.year}008",
        False,
    )
    assert manual(series_code="SHOP").number == f"W{today.year}008"
    with pytest.raises(Conflict) as refused:
        run("invoice.series.update", {"series_id": str(series.id), "prefix": "X"})
    assert refused.value.code == "invoice.series_locked"


def test_prefix_format_and_next_number_freeze_with_the_first_number(issuer, today):
    series = run(
        "invoice.series.create",
        {"code": "FACT", "invoice_type": "F1", "year": today.year},
    )
    changed = run(
        "invoice.series.update",
        {
            "series_id": str(series.id),
            "prefix": "F",
            "format": "{prefix}{year}{seq:05d}",
            "next_number": 10,
        },
    )
    assert (
        changed.prefix,
        changed.format,
        changed.current_number,
        changed.next_number,
    ) == ("F", "{prefix}{year}{seq:05d}", 9, f"F{today.year}00010")
    assert manual().number == f"F{today.year}00010"
    for change in ({"prefix": "G"}, {"format": "{year}{seq}"}, {"next_number": 99}):
        with pytest.raises(Conflict) as refused:
            run("invoice.series.update", {"series_id": str(series.id), **change})
        # Under the field as it was asked: the counter is «next_number» to whoever changes it.
        assert (refused.value.code, set(refused.value.fields)) == ("invoice.series_locked", set(change))
    renamed = run(
        "invoice.series.update",
        {
            "series_id": str(series.id),
            "name": "Main",
            "is_active": False,
            "prefix": "F",
        },
    )
    assert (renamed.name, renamed.is_active) == ("Main", False)
    assert events("invoice.series.updated")[0].payload["fields"] == ["format", "next_number", "prefix"]
    assert events("invoice.series.updated")[-1].payload["fields"] == [
        "is_active",
        "name",
    ]


def test_an_emptied_prefix_is_the_code_again_and_two_series_never_share_a_number(issuer, today):
    """hub#3423: «Prefix» emptied while editing is the code, as the window says and as when the series is made. Two
    series left without one gave their invoices the same number, «-2026-000001»."""
    for code, prefix in (("TIENDA", "X"), ("TALLER", "Y")):
        series = run("invoice.series.create", {"code": code, "invoice_type": "F1", "year": today.year, "prefix": prefix})
        changed = run("invoice.series.update", {"series_id": str(series.id), "prefix": " "})
        assert (changed.prefix, changed.next_number) == (code, f"{code}-{today.year}-000001")
        assert InvoiceSeries.objects.get(pk=series.id).prefix == code
    assert events("invoice.series.updated")[-1].payload["fields"] == ["prefix"]
    assert [manual(code).number for code in ("TIENDA", "TALLER")] == [
        f"TIENDA-{today.year}-000001",
        f"TALLER-{today.year}-000001",
    ]


def saved_without_prefix(code: str, year: int) -> InvoiceSeries:
    """A series as an earlier version left it when its prefix was emptied, with the invoice it issued then."""
    series = InvoiceSeries.objects.create(code=code, invoice_type="F1", year=year, prefix="")
    Invoice.objects.filter(pk=manual(code).id).update(number=f"-{year}-000001")
    series.refresh_from_db()
    return series


def test_a_series_saved_without_a_prefix_numbers_with_its_code_from_now_on(issuer, today):
    """hub#3423: its next numbers carry the code; the invoices it issued keep theirs."""
    for code in ("TIENDA", "TALLER"):
        saved_without_prefix(code, today.year)
        row = run("invoice.series.list", {"code": code}).rows[0]
        assert (row.prefix, row.next_number) == (code, f"{code}-{today.year}-000002")
    assert [manual(code).number for code in ("TIENDA", "TALLER")] == [
        f"TIENDA-{today.year}-000002",
        f"TALLER-{today.year}-000002",
    ]
    for code in ("TIENDA", "TALLER"):
        assert list(Invoice.objects.filter(series_code=code).order_by("sequence").values_list("number", flat=True)) == [
            f"-{today.year}-000001",
            f"{code}-{today.year}-000002",
        ]


def test_a_series_saved_without_a_prefix_is_still_kept_and_its_next_year_numbers_with_the_code(
    issuer, today, monkeypatch
):
    series = saved_without_prefix("TIENDA", today.year)
    # Sending back the prefix the list shows, or none, changes nothing: the series has issued and stays editable.
    for prefix in ("TIENDA", ""):
        renamed = run("invoice.series.update", {"series_id": str(series.id), "prefix": prefix, "name": f"Shop{prefix}"})
        assert (renamed.name, renamed.prefix) == (f"Shop{prefix}", "TIENDA")
        assert events("invoice.series.updated")[-1].payload["fields"] == ["name"]
    with pytest.raises(Conflict) as refused:
        run("invoice.series.update", {"series_id": str(series.id), "prefix": "OTHER"})
    assert refused.value.code == "invoice.series_locked"

    InvoiceSeries.objects.filter(pk=series.id).update(prefix="")
    at(monkeypatch, dt.datetime(today.year + 1, 1, 15, 10, 0, tzinfo=MADRID))
    assert manual("TIENDA").number == f"TIENDA-{today.year + 1}-000001"


def test_an_employee_cannot_keep_the_series(db):
    with pytest.raises(PermissionDenied):
        run(
            "invoice.series.create",
            {"code": "A", "invoice_type": "F1", "year": 2026},
            ctx_for("hub_employee"),
        )
