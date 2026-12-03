"""A quote is born a draft: it is changed and answered as a pending one, never reads as expired, and becomes pending
once it is marked sent, by hand when it was handed over or on its own when it is emailed."""

import datetime as dt

import pytest
from django.utils import translation
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.quoted import change, decide, make_quote, stored

pytestmark = HUB_DB

SENT = "invoice.quote.sent"


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("created_at").values_list("payload", flat=True))


def mark_sent(quote, ctx=None):
    return run("invoice.quote.mark_sent", {"number": quote.number}, ctx)


def listed(**params) -> list[str]:
    return [row.number for row in run("invoice.quote.list", params).rows]


def test_a_quote_is_born_a_draft_with_its_own_number_from_the_start(today):
    quote = make_quote()
    assert (quote.number, quote.status, quote.expired) == (f"PRE-{today.year}-000001", "draft", False)
    assert stored(quote).status == "draft"


def test_marking_a_draft_sent_makes_it_pending_and_tells_it():
    quote = make_quote()
    sent = mark_sent(quote, ctx_for(actor="clerk"))
    assert (sent.status, sent.number, sent.total_amount) == ("pending", quote.number, 96800)
    assert (stored(quote).status, stored(quote).updated_by) == ("pending", "clerk")
    assert events(SENT) == [{"quote_id": str(quote.id), "number": quote.number}]


@pytest.mark.parametrize("before", [None, "accept", "reject"])
def test_a_quote_that_is_no_longer_a_draft_is_refused_and_tells_nothing(before):
    quote = make_quote()
    if before is None:
        mark_sent(quote)
    else:
        decide(before, quote)
    status = stored(quote).status
    told = events(SENT)
    with pytest.raises(Conflict) as refused:
        mark_sent(quote)
    assert refused.value.code == "invoice.quote_not_draft"
    assert str(refused.value) == "This quote is no longer a draft."
    assert (stored(quote).status, events(SENT)) == (status, told)


def test_it_is_refused_in_the_language_of_the_request():
    quote = make_quote()
    mark_sent(quote)
    with translation.override("es"), pytest.raises(Conflict) as refused:
        mark_sent(quote)
    assert str(refused.value) == "Este presupuesto ya no es un borrador."


def test_a_quote_is_marked_sent_by_its_id_too_and_one_that_is_not_there_is_not_found():
    quote = make_quote()
    assert run("invoice.quote.mark_sent", {"quote_id": str(quote.id)}).status == "pending"
    with pytest.raises(NotFound) as missing:
        run("invoice.quote.mark_sent", {"number": "PRE-1999-000001"})
    assert missing.value.code == "invoice.quote_not_found"


def test_a_draft_is_changed_as_a_pending_one_is():
    quote = make_quote()
    changed = change(quote, notes="Materials not included.")
    assert (changed.status, changed.notes) == ("draft", "Materials not included.")
    mark_sent(quote)
    assert change(quote, notes="Paint included.").status == "pending"


@pytest.mark.parametrize(("action", "status"), [("accept", "accepted"), ("reject", "rejected")])
def test_a_draft_handed_over_is_answered_without_being_marked_sent(action, status):
    quote = make_quote()
    decided = decide(action, quote)
    assert (decided.status, decided.decided_by) == (status, "tester")
    assert events(f"invoice.quote.{status}") == [{"quote_id": str(quote.id), "number": quote.number}]
    assert events(SENT) == []


def test_once_answered_it_can_no_longer_be_changed_nor_answered_and_says_so():
    quote = make_quote()
    decide("accept", quote)
    with pytest.raises(Conflict) as changed:
        change(quote, notes="Too late")
    assert changed.value.code == "invoice.quote_not_pending"
    assert str(changed.value) == (
        "This quote can no longer be changed: a quote is changed only while it is a draft or pending."
    )
    with pytest.raises(Conflict) as answered:
        decide("reject", quote)
    assert answered.value.code == "invoice.quote_not_pending"
    assert str(answered.value) == (
        "This quote can no longer be answered: only a draft or pending quote is accepted or rejected. "
        "Nothing was changed."
    )


def test_the_refusals_say_draft_or_pending_in_spanish():
    quote = make_quote()
    decide("accept", quote)
    with translation.override("es"):
        with pytest.raises(Conflict) as changed:
            change(quote, notes="Too late")
        with pytest.raises(Conflict) as answered:
            decide("reject", quote)
    assert str(changed.value) == (
        "Este presupuesto ya no se puede cambiar: solo se cambia mientras está en borrador o pendiente."
    )
    assert str(answered.value) == (
        "Este presupuesto ya no se puede contestar: solo se acepta o se rechaza uno en borrador o pendiente. "
        "No se ha cambiado nada."
    )


def test_a_draft_past_its_validity_is_not_expired_until_it_is_sent(today):
    quote = make_quote(date=str(today - dt.timedelta(days=31)), valid_until=str(today - dt.timedelta(days=1)))
    assert (quote.status, quote.expired) == ("draft", False)
    assert listed(status="expired") == []
    assert (mark_sent(quote).expired, listed(status="expired")) == (True, [quote.number])


def test_the_list_filters_the_drafts():
    draft, sent, accepted = make_quote(), make_quote(), make_quote()
    mark_sent(sent)
    decide("accept", accepted)
    assert listed(status="draft") == [draft.number]
    assert listed(status="pending") == [sent.number]
    assert [row.status for row in run("invoice.quote.list", {"sort": "number", "dir": "asc"}).rows] == [
        "draft",
        "pending",
        "accepted",
    ]


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_whoever_makes_quotes_marks_them_sent(role):
    quote = make_quote()
    assert mark_sent(quote, ctx_for(role)).status == "pending"


def test_the_accountant_does_not_mark_quotes_sent():
    quote = make_quote()
    with pytest.raises(PermissionDenied):
        mark_sent(quote, ctx_for("hub_accountant"))
    assert stored(quote).status == "draft"
