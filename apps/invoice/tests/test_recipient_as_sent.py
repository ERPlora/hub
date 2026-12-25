"""The recipient a document is issued with is the one the sheet sent (INVOICE-F03, F05, F35, F38): a field that travels,
even empty, wins over the customer's card, and Spain chosen by hand wins over the card's country. The card, and the
quote's name, only fill in what whoever asks for the document does not say."""

import re

import pytest
from live.errors import Conflict

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, deliver, run
from apps.invoice.tests.quoted import WORK, decide, make_quote
from apps.verifactu.models.records import Record

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

LINE = {"description": "Works", "quantity": "1", "unit_price": 30000, "tax_rate": "21"}
MADRID = {
    "customer_name": "Reformas Lema SL",
    "customer_tax_id": "B58818501",
    "customer_address": "Calle Serrano, 5, 28001 Madrid",
    "customer_country": "",
    "customer_id_type": "",
}
#: What the sheet sends once the card's details are deleted from it.
NOBODY = dict.fromkeys(MADRID, "")


@pytest.fixture
def french(customer):
    return customer("Lema France", tax_id="FR40303265045", address="Rue 1", postal_code="75001", city="Paris", country="FR")


@pytest.fixture
def lema(customer):
    return customer("Reformas Lema", tax_id="B58818501", address="Calle de Bravo Murillo, 120", postal_code="28020", city="Madrid")


def recipient_of(invoice) -> dict:
    stored = Invoice.objects.get(pk=invoice.id)
    return {field: getattr(stored, field) for field in MADRID}


def declared(invoice) -> str:
    return Record.objects.get(invoice_id=invoice.id).xml


@pytest.mark.parametrize("home", ["", "ES"])
def test_spain_on_the_sheet_wins_over_the_country_of_the_card(french, home):
    sent = {**MADRID, "customer_country": home}
    invoice = run("invoice.invoice.create", {"customer_id": str(french.id), **sent, "lines": [LINE]})
    assert (invoice.customer_id, recipient_of(invoice)) == (french.id, MADRID)
    xml = declared(invoice)
    assert "IDOtro" not in xml
    assert re.search(r"<sum1:Destinatarios>.*<sum1:NIF>B58818501</sum1:NIF>.*</sum1:Destinatarios>", xml, re.DOTALL)


def test_spain_wins_too_when_a_ticket_becomes_a_full_invoice(french):
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": [LINE]})
    full = run("invoice.invoice.substitute", {"number": ticket.number, "customer_id": str(french.id), **MADRID}).invoice
    assert recipient_of(full) == MADRID
    assert "IDOtro" not in declared(full)


def test_a_sale_charged_as_an_invoice_goes_to_spain_when_the_till_says_so(product, charge, french):
    product()
    charge("spain-0001", customer_id=str(french.id), document_type="invoice", **MADRID)
    invoice = deliver("sale.sale.completed").invoice
    assert recipient_of(invoice) == MADRID
    assert "IDOtro" not in declared(invoice)


def test_a_ticket_goes_without_the_details_deleted_from_its_sheet(lema):
    sent = {**NOBODY, "customer_name": "Reformas Lema"}
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "customer_id": str(lema.id), **sent, "lines": [LINE]})
    assert (ticket.customer_id, recipient_of(ticket)) == (lema.id, sent)


@pytest.mark.parametrize("field", ["customer_name", "customer_tax_id", "customer_address"])
def test_a_full_invoice_asks_for_what_was_deleted_instead_of_taking_it_from_the_card(lema, field):
    with pytest.raises(Conflict) as refused:
        run("invoice.invoice.create", {"customer_id": str(lema.id), **MADRID, field: "", "lines": [LINE]})
    assert (refused.value.code, set(refused.value.fields)) == ("invoice.recipient_incomplete", {field})
    assert not Invoice.objects.exists()


@pytest.mark.parametrize("unsaid", [{}, dict.fromkeys(MADRID)], ids=["left out", "null"])
def test_what_is_not_said_is_the_cards(french, unsaid):
    sent = {**unsaid, "customer_id_type": "02"}
    invoice = run("invoice.invoice.create", {"customer_id": str(french.id), **sent, "lines": [LINE]})
    assert recipient_of(invoice) == {
        "customer_name": "Lema France",
        "customer_tax_id": "FR40303265045",
        "customer_address": "Rue 1, 75001 Paris",
        "customer_country": "FR",
        "customer_id_type": "02",
    }


def accepted(card):
    quote = make_quote(customer_name="Reformas Lema, S.L.", customer_id=str(card.id), lines=[WORK])
    decide("accept", quote)
    return quote


@pytest.mark.parametrize("keeps_card", [False, True])
def test_a_quote_turned_into_a_ticket_goes_without_the_name_deleted_from_its_sheet(lema, keeps_card):
    quote = accepted(lema)
    card = {"customer_id": str(lema.id) if keeps_card else ""}
    run("invoice.quote.convert", {"number": quote.number, "series_code": "TICKET", **card, **NOBODY})
    assert recipient_of(Invoice.objects.get()) == NOBODY


def test_a_quote_converted_without_naming_its_customer_keeps_its_own(lema):
    quote = accepted(lema)
    run("invoice.quote.convert", {"number": quote.number, "series_code": "TICKET"})
    assert recipient_of(Invoice.objects.get()) == {
        **MADRID,
        "customer_name": "Reformas Lema, S.L.",
        "customer_address": "Calle de Bravo Murillo, 120, 28020 Madrid",
    }
