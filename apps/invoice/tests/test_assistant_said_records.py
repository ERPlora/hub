"""A write of Invoicing that takes an invoice, a quote, a sale or a customer by the words a person said shows on its
card the one it found, never only those words: «make out the invoice to Luis» says «Customer: Luis Gómez», and a quote
said in small letters is named as it is numbered. The card reads each of them as the write will find it, and the write
checks it with that same read before any card: words several customers fit, or no record does, draw no card and the
model asks which one; and the yes holds only for what the card showed (hub#3364, INVOICE-F03, INVOICE-F05,
INVOICE-F06, INVOICE-F08, INVOICE-F18, INVOICE-F19, INVOICE-F26, INVOICE-F28, INVOICE-F29, INVOICE-F30, INVOICE-F34,
INVOICE-F35, INVOICE-F37, BASE-F97)."""

import pytest
from live.meta import all_live_app_configs
from live.operations import get, registry

from apps.invoice.schemas.fields import A_CUSTOMER_SAID, A_SALE_SAID, AN_INVOICE_SAID
from apps.invoice.schemas.quotes import A_QUOTE_CUSTOMER_SAID, A_QUOTE_SAID
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import LINE, manual
from apps.invoice.tests.quoted import WORK, make_quote
from base import cards
from base.tests.test_assistant_yes_for_its_card import unless_marked

pytestmark = HUB_DB


@pytest.fixture
def office(issuer, product, charge, customer):
    """Three customers («Luis Gómez», «Ana García», «Ana Pérez»), two invoices issued by hand, the ticket of a sale
    charged, a quote and another sale charged, with no document yet."""
    for name in ("Luis Gómez", "Ana García", "Ana Pérez"):
        customer(name)
    product()
    invoices = [manual().number, manual().number]
    ticket = run("invoice.invoice.create_from_sale", {"sale": charge("said-0101").number}).invoice.number
    return {"invoices": invoices, "ticket": ticket, "quote": make_quote().number, "sale": charge("said-0102").number}


def found_cases(office: dict) -> list[tuple[str, dict, dict]]:
    """Each write with what a person says of its records, and what its card says of each: the one it finds. A quote's
    number is said in small letters, as a voice writes it."""
    invoice, ticket, quote = office["invoices"][0], office["ticket"], office["quote"]
    said_quote = quote.lower()
    return [
        ("invoice.email.send", {"number": invoice}, {"number": invoice}),
        ("invoice.invoice.mark_paid", {"number": invoice}, {"number": invoice}),
        ("invoice.invoice.print", {"number": invoice}, {"number": invoice}),
        ("invoice.invoice.rectify", {"number": invoice, "reason": "Wrong price"}, {"number": invoice}),
        ("invoice.invoice.substitute", {"number": ticket, "customer": "Luis"}, {"number": ticket, "customer": "Luis Gómez"}),
        ("invoice.invoice.create", {"lines": [LINE], "customer": "Luis"}, {"customer": "Luis Gómez"}),
        ("invoice.invoice.create_from_sale", {"sale": office["sale"]}, {"sale": office["sale"]}),
        ("invoice.quote.create", {"lines": [WORK], "customer": "Luis"}, {"customer": "Luis Gómez"}),
        ("invoice.quote.update", {"number": said_quote, "customer": "Luis"}, {"number": quote, "customer": "Luis Gómez"}),
        ("invoice.quote.accept", {"number": said_quote}, {"number": quote}),
        ("invoice.quote.reject", {"number": said_quote}, {"number": quote}),
        ("invoice.quote.mark_sent", {"number": said_quote}, {"number": quote}),
        ("invoice.quote.convert", {"number": said_quote, "customer": "Luis"}, {"number": quote, "customer": "Luis Gómez"}),
        ("invoice.quote_email.send", {"number": said_quote}, {"number": quote}),
    ]


#: What a person says of each write's records that none of them fits, and the refusal the model hears.
NONE = [
    ("invoice.email.send", {"number": "FACT-2099-000042"}, "invoice.not_found"),
    ("invoice.invoice.mark_paid", {"number": "FACT-2099-000042"}, "invoice.not_found"),
    ("invoice.invoice.print", {"number": "FACT-2099-000042"}, "invoice.not_found"),
    ("invoice.invoice.rectify", {"number": "FACT-2099-000042", "reason": "Wrong price"}, "invoice.not_found"),
    ("invoice.invoice.substitute", {"number": "FACT-2099-000042"}, "invoice.not_found"),
    ("invoice.invoice.create", {"lines": [LINE], "customer": "Marta"}, "customer.customer_unavailable"),
    ("invoice.invoice.create_from_sale", {"sale": "20991231-0042"}, "sale.sale_not_found"),
    ("invoice.quote.create", {"lines": [WORK], "customer": "Marta"}, "customer.customer_unavailable"),
    ("invoice.quote.update", {"number": "PRE-2099-000042", "notes": "Thanks."}, "invoice.quote_not_found"),
    ("invoice.quote.accept", {"number": "PRE-2099-000042"}, "invoice.quote_not_found"),
    ("invoice.quote.reject", {"number": "PRE-2099-000042"}, "invoice.quote_not_found"),
    ("invoice.quote.mark_sent", {"number": "PRE-2099-000042"}, "invoice.quote_not_found"),
    ("invoice.quote.convert", {"number": "PRE-2099-000042"}, "invoice.quote_not_found"),
    ("invoice.quote_email.send", {"number": "PRE-2099-000042"}, "invoice.quote_not_found"),
]

#: Beside which id each datum said in words is left unread: the write takes its record by that id instead.
UNLESS_SAID = {
    **{(write, "number"): {"invoice_id"} for write in (
        "invoice.email.send",
        "invoice.invoice.mark_paid",
        "invoice.invoice.print",
        "invoice.invoice.rectify",
        "invoice.invoice.substitute",
    )},
    **{(write, "number"): {"quote_id"} for write in (
        "invoice.quote.update",
        "invoice.quote.accept",
        "invoice.quote.reject",
        "invoice.quote.mark_sent",
        "invoice.quote.convert",
        "invoice.quote_email.send",
    )},
    ("invoice.invoice.create_from_sale", "sale"): {"sale_id"},
    **{(write, "customer"): {"customer_id"} for write in (
        "invoice.invoice.create",
        "invoice.invoice.substitute",
        "invoice.quote.convert",
        "invoice.quote.create",
        "invoice.quote.update",
    )},
}


def card_of(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, ctx_for(language=language))
    return {field["name"]: field["value"] for field in card["fields"]}


def invoicing_permissions() -> frozenset[str]:
    (config,) = [config for config in all_live_app_configs() if config.label == "invoice"]
    return frozenset(config.permissions)


def test_what_is_said_by_words_is_shown_as_what_the_write_finds(office):
    """«Luis» is «Luis Gómez» and a quote's number in small letters is the quote's own: in Spanish and in English."""
    for write, arguments, expected in found_cases(office):
        for language in ("es", "en"):
            said = card_of(write, arguments, language)
            assert {name: said.get(name) for name in expected} == expected, (write, language)


def test_words_said_beside_their_own_records_id_are_left_unread_beside_it():
    writes = [op for name, op in registry.items() if name.startswith("invoice.") and op.kind == "command"]
    marks = (AN_INVOICE_SAID, A_QUOTE_SAID, A_SALE_SAID, A_CUSTOMER_SAID, A_QUOTE_CUSTOMER_SAID)
    marked = [unless_marked(writes, mark) for mark in marks]
    assert {key: value for table in marked for key, value in table.items()} == UNLESS_SAID
