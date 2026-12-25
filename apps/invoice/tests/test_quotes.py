"""Quotes (INVOICE-F28 to INVOICE-F31): made with their own number, changed only while a draft or pending, accepted or
rejected, expired once sent and their validity has passed, and found and read again. A quote is not a fiscal document: it spends no number
of an invoice series."""

import datetime as dt

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.tests.conftest import B, HUB_DB, ctx_for, fields, run
from apps.invoice.tests.quoted import WORK, change, decide, make_quote, spent, stored
from base.tenancy.context import use_hub

pytestmark = HUB_DB


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("created_at").values_list("payload", flat=True))


def listed(**params) -> list[str]:
    return [row.number for row in run("invoice.quote.list", params).rows]


def mark_sent(quote):
    return run("invoice.quote.mark_sent", {"number": quote.number})


def test_a_quote_takes_its_own_number_and_is_born_a_draft(today):
    quote = make_quote(notes="Materials not included.")
    assert quote.number == f"PRE-{today.year}-000001"
    assert (quote.status, quote.expired) == ("draft", False)
    assert (quote.date, quote.valid_until) == (today, today + dt.timedelta(days=30))
    assert (quote.customer_name, quote.customer_id, quote.notes) == ("Reformas Lema", None, "Materials not included.")
    assert (quote.base_amount, quote.tax_amount, quote.total_amount, quote.currency) == (80000, 16800, 96800, "EUR")
    [line] = quote.lines
    assert (line.description, line.quantity, line.unit_price, line.tax_rate) == ("Hours of work", 20, 4000, 21)
    assert (line.base_amount, line.tax_amount, line.total_amount) == (80000, 16800, 96800)
    assert make_quote().number == f"PRE-{today.year}-000002"


def test_a_quote_spends_no_number_of_an_invoice_series():
    make_quote()
    assert not Invoice.objects.exists()
    assert not InvoiceSeries.objects.exists()


def test_the_tax_is_closed_once_per_rate_as_on_a_manual_invoice():
    fifty = {**WORK, "quantity": "1", "unit_price": 50}
    quote = make_quote(lines=[fifty, fifty, fifty, {**fifty, "tax_rate": "10"}])
    # 3 × 0.50 € at 21 %: 0.32 € closed once over 1.50 €, not 3 × 0.11 €; and 0.05 € at 10 % apart.
    assert (quote.base_amount, quote.tax_amount, quote.total_amount) == (200, 37, 237)
    assert sum(line.tax_amount for line in quote.lines) == 37
    assert [line.position for line in quote.lines] == [1, 2, 3, 4]


def test_a_customer_card_gives_its_name_and_a_typed_one_wins(customer):
    card = customer("Reformas Lema SL")
    from_card = make_quote(customer_name="", customer_id=str(card.id))
    assert (from_card.customer_id, from_card.customer_name) == (card.id, "Reformas Lema SL")
    typed = make_quote(customer_name="Lema", customer=card.name)
    assert (typed.customer_id, typed.customer_name) == (card.id, "Lema")


def test_without_a_name_nor_a_card_it_is_refused_under_the_customer():
    with pytest.raises(ValidationError) as refused:
        make_quote(customer_name="  ")
    assert fields(refused.value) == {"customer_name"}
    assert spent() == (0, 0)


@pytest.mark.parametrize(
    ("lines", "field"),
    [
        ([], "lines"),
        ([{**WORK, "tax_rate": None}], "lines.0.tax_rate"),
        ([{**WORK, "quantity": "0"}], "lines.0.quantity"),
        ([{**WORK, "description": " "}], "lines.0.description"),
    ],
)
def test_a_line_that_cannot_be_quoted_is_refused_under_its_field(lines, field):
    with pytest.raises(ValidationError) as refused:
        make_quote(lines=lines)
    assert fields(refused.value) == {field}


def test_a_validity_before_its_date_is_refused_and_spends_no_number(today):
    with pytest.raises(Conflict) as refused:
        make_quote(date=str(today), valid_until=str(today - dt.timedelta(days=1)))
    assert refused.value.code == "invoice.quote_valid_until_before_date"
    assert set(refused.value.fields) == {"valid_until"}
    assert spent() == (0, 0)


def test_a_quote_is_numbered_in_the_year_of_its_date(today):
    last_year = dt.date(today.year - 1, 12, 30)
    quote = make_quote(date=str(last_year))
    assert quote.number == f"PRE-{today.year - 1}-000001"
    assert quote.valid_until == last_year + dt.timedelta(days=30)
    assert make_quote().number == f"PRE-{today.year}-000001"


def test_a_change_takes_only_what_is_sent_and_adds_up_again(today):
    quote = make_quote(notes="Materials not included.")
    changed = change(quote, valid_until=str(today + dt.timedelta(days=60)))
    assert changed.valid_until == today + dt.timedelta(days=60)
    assert (changed.notes, changed.total_amount, changed.number) == ("Materials not included.", 96800, quote.number)
    changed = change(quote, lines=[{**WORK, "quantity": "10"}, {**WORK, "description": "Paint", "tax_rate": "10"}])
    assert [line.description for line in changed.lines] == ["Hours of work", "Paint"]
    assert (changed.base_amount, changed.tax_amount, changed.total_amount) == (120000, 16400, 136400)
    assert stored(quote).lines.count() == 2
    assert [event["fields"] for event in events("invoice.quote.updated")] == [["valid_until"], ["lines"]]


def test_a_change_that_changes_nothing_tells_nothing():
    quote = make_quote(notes="Materials not included.")
    change(quote, notes="Materials not included.", customer_name="Reformas Lema", lines=[WORK])
    assert events("invoice.quote.updated") == []


def test_another_card_brings_its_name_unless_one_is_typed(customer):
    quote = make_quote()
    card = customer("Pinturas Sol")
    changed = change(quote, customer_id=str(card.id))
    assert (changed.customer_id, changed.customer_name) == (card.id, "Pinturas Sol")
    assert change(quote, customer_name="Sol Pinturas SL").customer_name == "Sol Pinturas SL"
    assert [event["fields"] for event in events("invoice.quote.updated")] == [
        ["customer_id", "customer_name"],
        ["customer_name"],
    ]


def test_an_empty_card_unlinks_the_quote_and_a_change_that_sends_none_keeps_it(customer):
    """The screen sends the card it shows: an empty one unlinks it and keeps the name; the assistant, which says only
    what changes, leaves the link as it was."""
    card = customer("Pinturas Sol")
    quote = make_quote(customer_name="", customer_id=str(card.id))
    kept = change(quote, notes="Paint included")
    assert (kept.customer_id, kept.customer_name) == (card.id, "Pinturas Sol")
    unlinked = change(quote, customer_id="", customer_name="Sol y Sombra")
    assert (unlinked.customer_id, unlinked.customer_name) == (None, "Sol y Sombra")
    assert stored(quote).customer_id is None
    assert change(quote, customer_id="").customer_id is None
    assert [event["fields"] for event in events("invoice.quote.updated")] == [
        ["notes"],
        ["customer_id", "customer_name"],
    ]


@pytest.mark.parametrize("moved", [0, -23, 48], ids=["same date", "earlier date", "date after the old validity"])
def test_an_empty_validity_is_30_days_after_its_date_as_when_it_is_made(today, moved):
    """The sheet sends the validity it shows: an empty one says «30 days after its date», also on the date it is
    changed to in the same change, which may be after the validity it had."""
    quote = make_quote(valid_until=str(today + dt.timedelta(days=40)))
    date = today + dt.timedelta(days=moved)
    changed = change(quote, valid_until="", **({"date": str(date)} if moved else {}))
    assert (changed.date, changed.valid_until) == (date, date + dt.timedelta(days=30))
    assert stored(quote).valid_until == date + dt.timedelta(days=30)
    assert [event["fields"] for event in events("invoice.quote.updated")] == [
        ["date", "valid_until"] if moved else ["valid_until"]
    ]


def test_a_change_keeps_its_date_and_validity_in_order(today):
    quote = make_quote()
    with pytest.raises(Conflict) as refused:
        change(quote, date=str(today + dt.timedelta(days=40)))
    assert refused.value.code == "invoice.quote_valid_until_before_date"
    assert stored(quote).date == today


@pytest.mark.parametrize("action", ["accept", "reject"])
def test_an_answered_quote_is_not_changed(action, today):
    quote = make_quote()
    decide(action, quote)
    with pytest.raises(Conflict) as refused:
        change(quote, notes="Too late")
    assert refused.value.code == "invoice.quote_not_pending"
    assert stored(quote).notes == ""


@pytest.mark.parametrize(("action", "status"), [("accept", "accepted"), ("reject", "rejected")])
def test_a_quote_is_accepted_or_rejected_once(action, status):
    quote = make_quote()
    decided = decide(action, quote)
    assert (decided.status, decided.decided_by) == (status, "tester")
    assert decided.decided_at is not None
    assert events(f"invoice.quote.{status}") == [{"quote_id": str(quote.id), "number": quote.number}]
    for again in ("accept", "reject"):
        with pytest.raises(Conflict) as refused:
            decide(again, quote)
        assert refused.value.code == "invoice.quote_not_pending"
    assert stored(quote).status == status


def test_a_quote_expires_the_day_after_its_validity_and_can_still_be_answered(today):
    yesterday = today - dt.timedelta(days=1)
    expired = mark_sent(make_quote(date=str(today - dt.timedelta(days=31)), valid_until=str(yesterday)))
    last_day = mark_sent(make_quote(valid_until=str(today)))
    assert (expired.status, expired.expired) == ("pending", True)
    assert last_day.expired is False
    assert listed(status="expired") == [expired.number]
    assert set(listed(status="pending")) == {expired.number, last_day.number}
    accepted = decide("accept", expired)
    assert (accepted.status, accepted.expired) == ("accepted", False)
    assert stored(expired).valid_until == yesterday


def test_a_row_says_its_status_as_the_list_shows_it_so_a_download_writes_expired(today):
    expired = mark_sent(make_quote(date=str(today - dt.timedelta(days=31)), valid_until=str(today - dt.timedelta(days=1))))
    pending = mark_sent(make_quote(valid_until=str(today)))
    draft = make_quote()
    shown = {row.number: row.shown_status for row in run("invoice.quote.list", {}).rows}
    assert shown == {expired.number: "expired", pending.number: "pending", draft.number: "draft"}
    assert decide("accept", expired).shown_status == "accepted"


def test_the_list_sorted_by_status_keeps_the_expired_ones_together(today):
    """Dated by turns with others still valid: by its date each one would land among them."""
    past, valid = str(today - dt.timedelta(days=1)), str(today + dt.timedelta(days=30))
    for days, valid_until in ((5, valid), (4, past), (3, valid), (2, past)):
        mark_sent(make_quote(date=str(today - dt.timedelta(days=days)), valid_until=valid_until))
    # Accepted, it is no longer expired however long ago its validity passed.
    decide("accept", mark_sent(make_quote(date=str(today - dt.timedelta(days=3)), valid_until=past)))
    make_quote()

    def shown(**params) -> list[str]:
        return [row.shown_status for row in run("invoice.quote.list", {"sort": "status", **params}).rows]

    ascending = ["accepted", "draft", "expired", "expired", "pending", "pending"]
    assert shown(dir="asc") == ascending
    assert shown(dir="desc") == ascending[::-1]
    # The order is of the whole list, not of each page.
    assert shown(dir="asc", limit=2, offset=2) == ascending[2:4]


def test_the_list_searches_filters_sorts_and_pages(today, customer):
    card = customer("Pinturas Sol")
    first = make_quote(date=str(today - dt.timedelta(days=2)))
    second = make_quote(customer_name="", customer_id=str(card.id), lines=[{**WORK, "quantity": "1"}])
    third = make_quote(customer_name="Bodas Mar")
    decide("reject", third)
    assert listed() == [third.number, second.number, first.number]
    assert listed(search="sol") == [second.number]
    assert listed(search=first.number) == [first.number]
    assert listed(status="rejected") == [third.number]
    assert listed(customer_id=str(card.id)) == [second.number]
    assert listed(date_from=str(today)) == [third.number, second.number]
    # A tie goes by the newest date first, as the list.
    assert listed(sort="total_amount", dir="asc") == [second.number, third.number, first.number]
    page = run("invoice.quote.list", {"limit": 1, "offset": 1})
    assert ([row.number for row in page.rows], page.total) == ([second.number], 3)


def test_a_quote_is_read_by_its_id_or_its_number():
    quote = make_quote()
    assert run("invoice.quote.get", {"quote_id": str(quote.id)}).number == quote.number
    assert run("invoice.quote.get", {"number": quote.number.lower()}).id == quote.id
    with pytest.raises(NotFound) as missing:
        run("invoice.quote.get", {"number": "PRE-1999-000001"})
    assert missing.value.code == "invoice.quote_not_found"
    with pytest.raises(ValidationError):
        run("invoice.quote.get", {})


def test_the_events_say_what_the_workbook_lists():
    quote = make_quote()
    assert events("invoice.quote.created") == [{"quote_id": str(quote.id), "number": quote.number, "total": 96800}]


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_the_staff_makes_changes_and_answers_quotes(role):
    ctx = ctx_for(role)
    quote = make_quote(ctx)
    change(quote, ctx, notes="Second visit")
    assert decide("accept", quote, ctx).status == "accepted"
    assert run("invoice.quote.list", {}, ctx).total == 1


def test_the_accountant_does_not_see_quotes():
    quote = make_quote()
    ctx = ctx_for("hub_accountant")
    with pytest.raises(PermissionDenied):
        run("invoice.quote.list", {}, ctx)
    with pytest.raises(PermissionDenied):
        run("invoice.quote.get", {"quote_id": str(quote.id)}, ctx)
    with pytest.raises(PermissionDenied):
        make_quote(ctx)


def test_each_business_numbers_and_sees_its_own_quotes(hub_b, today):
    make_quote()
    with use_hub(hub_b):
        other = make_quote(ctx_for(scope=B), customer_name="Bodas Mar")
        assert other.number == f"PRE-{today.year}-000001"
        assert [row.customer_name for row in run("invoice.quote.list", {}, ctx_for(scope=B)).rows] == ["Bodas Mar"]
    assert listed() == [f"PRE-{today.year}-000001"]
    assert run("invoice.quote.list", {}).rows[0].customer_name == "Reformas Lema"
