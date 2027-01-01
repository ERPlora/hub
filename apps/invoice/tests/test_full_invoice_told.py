"""What the catalogue the assistant of the browser reads says of a customer's full invoice for a sale already charged
(INVOICE-F05, INVOICE-F06): a charged sale already has its ticket, the full invoice replaces that ticket, and it needs
the customer's name, tax ID and address, so the assistant goes the right way at once and asks for what is missing."""

import pytest

from base.operations_catalog import write_catalog
from base.operations_told import Catalog

FROM_SALE = "invoice.invoice.create_from_sale"
SUBSTITUTE = "invoice.invoice.substitute"
FROM_SALE_TOLD = (
    "Issue the fiscal document of a charged sale (by its id or its number): its ticket (F2) or, when it was charged as "
    "an invoice, its full invoice (F1). It is issued by itself when the sale is charged, so a charged sale already has "
    "it unless it was left pending: asking again issues nothing and answers that one (issued false, already true). A "
    "customer who asks for a full invoice of a sale charged with a ticket gets it with invoice.invoice.substitute on "
    "that ticket (the sale's invoice_id)."
)
SUBSTITUTE_TOLD = (
    "Give a customer the full invoice of their ticket (by its id or number): a full invoice (F3) that replaces it, "
    "with the ticket's very figures. The ticket is not touched. It needs the customer's name, tax ID and "
    "address: what is left out comes from their customer card, and one that neither gives refuses it, so ask the "
    "customer for it before. A ticket has one full invoice: asking again answers it without issuing another."
)
FULL_NEEDS_IT = " Leave it out for the one on their card; empty = none, which only a ticket (F2) takes: a full invoice (F1, F3) needs it."
RECIPIENT_TOLD = {
    "customer_name": "Recipient's name or company name." + FULL_NEEDS_IT,
    "customer_tax_id": (
        "Recipient's tax ID: a Spanish NIF, NIE or CIF (checked), or the foreign document's number." + FULL_NEEDS_IT
    ),
    "customer_address": "Recipient's address, in one line." + FULL_NEEDS_IT,
}


@pytest.fixture(scope="module")
def told(tmp_path_factory) -> dict:
    folder = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(folder)
    catalog = Catalog(folder)
    # One at a time: with their outputs described, the two contracts are longer than one answer tells at once.
    return {name: catalog.describe("invoice", [name])["operations"][name] for name in (FROM_SALE, SUBSTITUTE)}


def plain(text: str) -> str:
    """``text`` on one line: a description keeps the lines its docstring wraps into."""
    return " ".join(text.split())


def test_the_document_of_a_sale_says_a_charged_one_has_it_already_and_its_full_invoice_is_a_substitution(told):
    assert plain(told[FROM_SALE]["description"]) == FROM_SALE_TOLD


def test_the_full_invoice_of_a_ticket_says_it_needs_name_tax_id_and_address_and_to_ask_for_them(told):
    assert plain(told[SUBSTITUTE]["description"]) == SUBSTITUTE_TOLD


@pytest.mark.parametrize("operation", [FROM_SALE, SUBSTITUTE])
@pytest.mark.parametrize("field", sorted(RECIPIENT_TOLD))
def test_each_recipient_datum_says_only_a_ticket_goes_without_it(told, operation, field):
    assert told[operation]["input"]["properties"][field]["description"] == RECIPIENT_TOLD[field]
