"""A quote whose customer's card is no longer there (INVOICE-F29, F35): merged into another, the quote and the invoices go
on with the card that stays; deleted, the quote goes on with the customer written and no card. Neither leaves an accepted
quote that cannot be invoiced, nor a pending one that cannot be changed."""

import pytest
from live.context import system_context
from live.errors import Conflict, NotFound, PermissionDenied

from apps.invoice import events
from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import A, B, HUB_DB, ctx_for, deliver, run
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import change, make_quote, stored
from apps.invoice.tests.test_quote_conversion import TAX_DATA, accepted, convert, spent
from apps.invoice.tests.test_quote_conversion import events as told
from base.tenancy.context import use_hub

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

MERGED = "customer.customer.merged"
KEPT = {"tax_id": "B12345674", "address": "Calle Luna 3", "postal_code": "27001", "city": "Lugo"}


@pytest.fixture
def cards(customer):
    """The card that stays, with its tax details, and its duplicate, with only a name."""
    return customer("Reformas Lema SL", **KEPT), customer("Reformas Lema")


def merge(stays, absorbed) -> None:
    run("customer.customer.merge", {"id": str(stays.id), "absorbed_id": str(absorbed.id)})


def delete(card) -> None:
    run("customer.customer.delete", {"id": str(card.id)})


def shown(quote):
    return run("invoice.quote.get", {"number": quote.number})


def quoted_to(card, make=accepted, **more):
    return make(customer_name="", customer_id=str(card.id), **more)


def invoice_of(answer) -> Invoice:
    return Invoice.objects.get(pk=answer.invoices[0].id)


def test_a_merge_moves_the_quotes_of_the_duplicate_to_the_card_that_stays_and_tells_it(cards):
    stays, absorbed = cards
    quote = quoted_to(absorbed)
    merge(stays, absorbed)
    assert deliver(MERGED).model_dump() == {"quotes": 1, "invoices": 0}
    assert (stored(quote).customer_id, stored(quote).customer_name) == (stays.id, "Reformas Lema SL")
    assert [row.id for row in run("invoice.quote.list", {"customer_id": str(stays.id)}).rows] == [quote.id]
    assert told(events.QUOTE_UPDATED) == [
        {"quote_id": str(quote.id), "number": quote.number, "fields": ["customer_id", "customer_name"]}
    ]


def test_a_merge_keeps_the_name_written_by_hand_on_a_quote(cards):
    stays, absorbed = cards
    quote = accepted(customer_name="Obra del puerto", customer_id=str(absorbed.id))
    merge(stays, absorbed)
    deliver(MERGED)
    assert (stored(quote).customer_id, stored(quote).customer_name) == (stays.id, "Obra del puerto")
    assert told(events.QUOTE_UPDATED)[0]["fields"] == ["customer_id"]


def test_a_merge_moves_the_link_of_an_issued_invoice_and_nothing_it_says(cards):
    stays, absorbed = cards
    issued = manual(customer_id=str(absorbed.id), **TAX_DATA)
    before = Invoice.objects.filter(pk=issued.id).values().get()
    merge(stays, absorbed)
    assert deliver(MERGED).model_dump() == {"quotes": 0, "invoices": 1}
    assert Invoice.objects.filter(pk=issued.id).values().get() == {**before, "customer_id": stays.id}
    owed = run("invoice.invoice.owed", {"customer_ids": [str(stays.id)]})
    assert [row.customer_id for row in owed.rows] == [stays.id]


def test_a_second_notice_of_the_merge_changes_nothing(cards):
    stays, absorbed = cards
    quoted_to(absorbed)
    merge(stays, absorbed)
    deliver(MERGED)
    assert deliver(MERGED).model_dump() == {"quotes": 0, "invoices": 0}
    assert len(told(events.QUOTE_UPDATED)) == 1


def test_the_documents_of_another_customer_stay_where_they_are(cards, customer):
    other = customer("Bodas Mar")
    quote = quoted_to(other)
    merge(*cards)
    deliver(MERGED)
    assert (stored(quote).customer_id, stored(quote).customer_name) == (other.id, "Bodas Mar")


def test_a_merge_in_one_business_moves_nothing_of_another(cards, hub_b):
    stays, absorbed = cards
    quote = quoted_to(absorbed)
    merge(stays, absorbed)
    with use_hub(hub_b):
        moved = events.react(B, MERGED, {"id": str(stays.id), "absorbed_id": str(absorbed.id)})
    assert moved.model_dump() == {"quotes": 0, "invoices": 0}
    assert stored(quote).customer_id == absorbed.id


@pytest.mark.parametrize("told_first", [True, False], ids=["after the notice", "before the notice"])
def test_the_accepted_quote_of_a_merged_card_is_invoiced_to_the_card_that_stays(cards, told_first):
    stays, absorbed = cards
    quote = quoted_to(absorbed)
    merge(stays, absorbed)
    if told_first:
        deliver(MERGED)
    assert shown(quote).customer_id == stays.id
    invoice = invoice_of(convert(quote))
    assert (invoice.customer_id, invoice.customer_name, invoice.customer_tax_id, invoice.customer_address) == (
        stays.id,
        "Reformas Lema SL",
        "B12345674",
        "Calle Luna 3, 27001 Lugo",
    )


@pytest.mark.parametrize("told_first", [True, False], ids=["after the notice", "before the notice"])
def test_the_invoice_of_a_merged_card_keeps_the_name_written_by_hand_on_its_quote(cards, told_first):
    stays, absorbed = cards
    quote = accepted(customer_name="Obra del puerto", customer_id=str(absorbed.id))
    merge(stays, absorbed)
    if told_first:
        deliver(MERGED)
    invoice = invoice_of(convert(quote))
    assert (invoice.customer_id, invoice.customer_name) == (stays.id, "Obra del puerto")


def test_the_accepted_quote_of_a_deleted_card_is_invoiced_to_the_customer_written(customer):
    card = customer("Reformas Lema", **KEPT)
    quote = quoted_to(card)
    delete(card)
    assert (shown(quote).customer_id, shown(quote).customer_name) == (None, "Reformas Lema")
    invoice = invoice_of(convert(quote, **TAX_DATA))
    assert (invoice.customer_id, invoice.customer_name, invoice.customer_tax_id, invoice.customer_address) == (
        None,
        "Reformas Lema",
        "B12345674",
        "Calle Luna 3",
    )


def test_a_sheet_opened_before_its_card_was_deleted_still_issues_its_invoice(customer):
    card = customer("Reformas Lema", **KEPT)
    quote = quoted_to(card)
    delete(card)
    invoice = invoice_of(convert(quote, customer_id=str(card.id), customer_name="Reformas Lema", **TAX_DATA))
    assert (invoice.customer_id, invoice.customer_name) == (None, "Reformas Lema")


def test_a_deleted_card_gives_no_tax_details_and_the_missing_ones_are_said(customer):
    card = customer("Reformas Lema", **KEPT)
    quote = quoted_to(card)
    delete(card)
    before = spent()
    with pytest.raises(Conflict) as error:
        convert(quote)
    assert (error.value.code, set(error.value.fields)) == (
        "invoice.recipient_incomplete",
        {"customer_tax_id", "customer_address"},
    )
    assert spent() == before


def test_another_card_chosen_that_is_no_longer_there_is_still_refused(customer):
    other = customer("Bodas Mar")
    quote = quoted_to(customer("Reformas Lema", **KEPT))
    delete(other)
    with pytest.raises(NotFound) as error:
        convert(quote, customer_id=str(other.id))
    assert error.value.code == "customer.customer_unavailable"


def test_a_pending_quote_whose_card_was_deleted_is_changed_with_the_card_its_sheet_had(customer):
    card = customer("Reformas Lema")
    quote = quoted_to(card, make_quote)
    delete(card)
    changed = change(quote, customer_id=str(card.id), customer_name="Reformas Lema", notes="Materials not included.")
    assert (changed.customer_id, changed.customer_name, changed.notes) == (None, "Reformas Lema", "Materials not included.")


def test_a_card_that_comes_back_is_the_quotes_again(customer):
    card = customer("Reformas Lema", **KEPT)
    quote = quoted_to(card)
    delete(card)
    run("customer.customer.restore", {"id": str(card.id)}, system_context(A))
    assert shown(quote).customer_id == card.id


def test_only_the_platform_moves_the_documents_of_a_merged_card(cards):
    stays, absorbed = cards
    with pytest.raises(PermissionDenied):
        run(
            "invoice.customer.reassign",
            {"id": str(stays.id), "absorbed_id": str(absorbed.id)},
            ctx_for("hub_owner"),
        )
