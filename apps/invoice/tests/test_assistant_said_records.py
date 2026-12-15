"""A write of Invoicing that takes an invoice, a quote, a sale or a customer by the words a person said shows on its
card the one it found, never only those words: «make out the invoice to Luis» says «Customer: Luis Gómez», and a quote
said in small letters is named as it is numbered. The card reads each of them as the write will find it, and the write
checks it with that same read before any card: words several customers fit, or no record does, draw no card and the
model asks which one; and the yes holds only for what the card showed (hub#3364, INVOICE-F03, INVOICE-F05,
INVOICE-F06, INVOICE-F08, INVOICE-F18, INVOICE-F19, INVOICE-F26, INVOICE-F28, INVOICE-F29, INVOICE-F30, INVOICE-F34,
INVOICE-F35, INVOICE-F37, BASE-F97)."""

import pytest
from live.context import system_context
from live.meta import all_live_app_configs
from live.operations import get, registry

from apps.invoice.models_quote import Quote
from apps.invoice.schemas.fields import A_CUSTOMER_SAID, A_SALE_SAID, AN_INVOICE_SAID
from apps.invoice.schemas.quotes import A_QUOTE_CUSTOMER_SAID, A_QUOTE_SAID
from apps.invoice.tests.conftest import HUB_DB, A, ctx_for, ctx_with, run
from apps.invoice.tests.manual import LINE, manual
from apps.invoice.tests.quoted import WORK, make_quote
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, unless_marked, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

#: The permissions to see invoices and quotes, which none of the writes below asks.
SEEING = {"invoice.view_invoice", "invoice.view_all_invoices", "invoice.view_quote"}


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


def several_cases(office: dict) -> list[tuple[str, dict, str]]:
    """«Ana» is «Ana García» or «Ana Pérez»; the start of a number two invoices or quotes share is neither: a number is
    taken whole. The refusal the model hears instead of a card."""
    shared = office["invoices"][0][:-1]
    return [
        ("invoice.invoice.create", {"lines": [LINE], "customer": "Ana"}, "customer.customer_ambiguous"),
        ("invoice.invoice.substitute", {"number": office["ticket"], "customer": "Ana"}, "customer.customer_ambiguous"),
        ("invoice.quote.create", {"lines": [WORK], "customer": "Ana"}, "customer.customer_ambiguous"),
        ("invoice.quote.update", {"number": office["quote"], "customer": "Ana"}, "customer.customer_ambiguous"),
        ("invoice.quote.convert", {"number": office["quote"], "customer": "Ana"}, "customer.customer_ambiguous"),
        ("invoice.invoice.mark_paid", {"number": shared}, "invoice.not_found"),
        ("invoice.quote.accept", {"number": office["quote"][:-1]}, "invoice.quote_not_found"),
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
    card = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))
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


@pytest.mark.parametrize("case", range(7))
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(office, case):
    write, arguments, code = several_cases(office)[case]
    no_card_but_the_model_hears(turn_as(ctx_for(language="es"), call(write, arguments)), code)


@pytest.mark.parametrize(("write", "arguments", "code"), NONE, ids=[w for w, _, _ in NONE])
def test_words_no_record_fits_draw_no_card(office, write, arguments, code):
    no_card_but_the_model_hears(turn_as(ctx_for(language="es"), call(write, arguments)), code)


def test_whoever_may_issue_and_quote_without_seeing_invoices_or_quotes_passes_each_check(office):
    """A role of the business's own with every permission of Invoicing but those to see: each write's check asks what
    the write asks, so it lets them through and the card is drawn. Printing is seeing, and the accountant's turn below
    draws it. An email's card also shows the address it goes to, read from the emails already sent with the permission
    to send: the same one whoever sees everything is shown."""
    person = ctx_with("base.view_home", *(invoicing_permissions() - SEEING), language="es")
    for write, arguments, expected in found_cases(office):
        if write == "invoice.invoice.print":
            continue
        assert assistant.cards.checked(person, get(write), arguments) is None, write
        plan = turn_as(person, call(write, arguments))
        assert (plan["confirm"] or {}).get("operation") == write, (write, plan["executed"])
        shown = {field["name"]: field["value"] for field in plan["confirm"]["fields"]}
        assert {name: shown.get(name) for name in expected} == expected, write
        everything = turn_as(ctx_for(language="es"), call(write, arguments))
        assert plan["confirm"]["preview"] == everything["confirm"]["preview"], write


def test_whoever_may_only_quote_gets_no_card_to_convert_a_quote_and_hears_no_customer(office):
    """Converting a quote issues its invoice, which asks for the permission to issue: whoever may only make quotes is
    refused before the card, and the customer the words name is not told to them."""
    person = ctx_with("base.view_home", "invoice.add_quote", language="es")
    plan = turn_as(person, call("invoice.quote.convert", {"number": office["quote"], "customer": "Luis"}))
    refused = [(done["outcome"], done["code"]) for done in plan["executed"]]
    assert (plan["confirm"], refused) == (None, [("refused", "permission_denied")])
    assert "Gómez" not in str(plan)


def test_the_accountant_prints_an_invoice_said_by_its_number_and_hears_no_customer_of_a_document(office):
    """The accountancy firm prints everyone's invoices and issues nothing: asked to make one out to Luis, it hears no
    customer's name and gets no card."""
    accountant = ctx_for("hub_accountant", language="es")
    printed = turn_as(accountant, call("invoice.invoice.print", {"number": office["invoices"][0]}))
    assert printed["confirm"]["operation"] == "invoice.invoice.print"
    for write, arguments in (
        ("invoice.invoice.create", {"lines": [LINE], "customer": "Luis"}),
        ("invoice.quote.update", {"number": office["quote"], "customer": "Luis"}),
    ):
        plan = turn_as(accountant, call(write, arguments))
        assert (plan["confirm"], plan["pending"]) == (None, []), write
        assert "Gómez" not in str(plan), write


def test_the_yes_changes_nothing_when_another_customer_fits_the_words_better_before_it(office):
    """«Luis» showed «Luis Gómez»; before the yes somebody makes a card called «Luis» (the same name wins over one that
    holds it): the yes changes nothing, and the card it shows now names the new one."""
    done = yes_to_its_card(
        ctx_for(language="es"),
        "invoice.quote.update",
        {"number": office["quote"], "customer": "Luis"},
        meanwhile=lambda: run("customer.customer.create", {"name": "Luis"}, system_context(A)),
    )
    assert done["executed"] == []
    assert Quote.objects.get(number=office["quote"]).customer_id is None


def test_words_said_beside_their_own_records_id_are_left_unread_beside_it():
    writes = [op for name, op in registry.items() if name.startswith("invoice.") and op.kind == "command"]
    marks = (AN_INVOICE_SAID, A_QUOTE_SAID, A_SALE_SAID, A_CUSTOMER_SAID, A_QUOTE_CUSTOMER_SAID)
    marked = [unless_marked(writes, mark) for mark in marks]
    assert {key: value for table in marked for key, value in table.items()} == UNLESS_SAID
