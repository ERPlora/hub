"""Quotes and manual invoices born from the business's templates (INVOICE-F39): a new one starts from the template used
for new documents, or from the one it names, with its free blocks and its footer note unless it sends its own; changing
the template of a quote changes only the look it will take, and deleting a template leaves its documents with the one
used for new documents. An invoice of a sale is born without any template, as before."""

import uuid

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent

from apps.invoice.models import Invoice, Quote
from apps.invoice.tests import manual as by_hand
from apps.invoice.tests.conftest import B, HUB_DB, ctx_for, deliver, run
from apps.invoice.tests.quoted import change, decide, make_quote, spent
from base.tenancy.context import use_hub

pytestmark = HUB_DB

LINES = {"kind": "lines", "title": "", "body": ""}
SCOPE = {"kind": "text", "title": "Scope", "body": "Bathroom renovation."}
TERMS = {"kind": "text", "title": "Conditions", "body": "Valid for 30 days."}
MINE = {"kind": "text", "title": "Scope", "body": "Kitchen."}


def template(name: str, *, is_default: bool = False, ctx=None, **more):
    return run("invoice.template.create", {"name": name, "is_default": is_default, **more}, ctx)


def renovations(ctx=None):
    """The template new documents start from: a scope, the conditions and a thank-you note."""
    return template("Reformas", is_default=True, ctx=ctx, color="#aa3300", blocks=[SCOPE, TERMS], notes="Thank you.")


def upkeep():
    return template("Mantenimiento", blocks=[TERMS], notes="Paid monthly.")


def texts(document) -> tuple[list[dict], str]:
    return [block.model_dump() for block in document.blocks], document.notes


def link(document) -> tuple | None:
    return (document.template.id, document.template.name) if document.template else None


def kept(answer, model=Quote):
    return model.objects.get(pk=answer.id).template_id


def test_a_new_quote_starts_from_the_template_for_new_documents_with_its_blocks_and_footer_note():
    default = renovations()
    quote = make_quote()
    assert texts(quote) == ([LINES, SCOPE, TERMS], "Thank you.")
    assert link(quote) == (default.id, "Reformas")
    assert kept(quote) == default.id


@pytest.mark.usefixtures("issuer")
def test_a_new_manual_invoice_starts_from_the_template_for_new_documents_with_its_blocks_and_footer_note():
    default = renovations()
    invoice = by_hand.manual()
    assert texts(invoice) == ([LINES, SCOPE, TERMS], "Thank you.")
    assert link(invoice) == (default.id, "Reformas")
    assert kept(invoice, Invoice) == default.id


def test_without_a_template_for_new_documents_a_quote_is_born_as_before():
    upkeep()
    quote = make_quote()
    assert (texts(quote), link(quote)) == (([], ""), None)


def test_what_a_new_document_sends_wins_over_its_template_and_it_still_takes_its_look():
    default = renovations()
    written = make_quote(blocks=[MINE], notes="Mine.")
    emptied = make_quote(blocks=[], notes="")
    assert texts(written) == ([LINES, MINE], "Mine.")
    assert texts(emptied) == ([], "")
    assert link(written) == link(emptied) == (default.id, "Reformas")


def test_a_new_quote_is_made_from_the_template_it_names():
    renovations()
    chosen = upkeep()
    quote = make_quote(template_id=str(chosen.id))
    assert texts(quote) == ([LINES, TERMS], "Paid monthly.")
    assert link(quote) == (chosen.id, "Mantenimiento")


@pytest.mark.usefixtures("issuer")
def test_a_new_manual_invoice_is_made_from_the_template_it_names():
    renovations()
    chosen = upkeep()
    invoice = by_hand.manual(template_id=str(chosen.id))
    assert texts(invoice) == ([LINES, TERMS], "Paid monthly.")
    assert kept(invoice, Invoice) == chosen.id


def test_whoever_makes_quotes_without_keeping_the_templates_makes_one_from_a_template():
    chosen = upkeep()
    quote = make_quote(ctx_for("hub_employee"), template_id=str(chosen.id))
    assert link(quote) == (chosen.id, "Mantenimiento")


def test_a_template_that_does_not_exist_is_refused_and_spends_no_number():
    renovations()
    with pytest.raises(NotFound) as error:
        make_quote(template_id=str(uuid.uuid7()))
    assert error.value.code == "invoice.template_not_found"
    assert spent() == (0, 0)


def test_another_business_s_template_is_not_found_nor_used_for_new_documents(hub_b):
    with use_hub(hub_b):
        theirs = renovations(ctx_for(scope=B))
    with pytest.raises(NotFound):
        make_quote(template_id=str(theirs.id))
    assert (texts(make_quote()), link(make_quote())) == (([], ""), None)


def test_changing_the_template_of_a_quote_changes_only_the_look_it_will_take():
    renovations()
    quote = make_quote()
    chosen = upkeep()
    changed = change(quote, template_id=str(chosen.id))
    assert link(changed) == (chosen.id, "Mantenimiento")
    assert texts(changed) == ([LINES, SCOPE, TERMS], "Thank you.")
    updated = OutboxEvent.objects.filter(name="invoice.quote.updated").values_list("payload", flat=True)
    assert [event["fields"] for event in updated] == [["template_id"]]


def test_a_quote_changed_to_a_template_that_does_not_exist_is_refused_and_keeps_its_own():
    default = renovations()
    quote = make_quote()
    with pytest.raises(NotFound) as error:
        change(quote, template_id=str(uuid.uuid7()))
    assert error.value.code == "invoice.template_not_found"
    assert kept(quote) == default.id


def test_a_quote_left_on_its_template_tells_no_change():
    default = renovations()
    quote = make_quote()
    change(quote, template_id=str(default.id))
    assert not OutboxEvent.objects.filter(name="invoice.quote.updated").exists()


@pytest.mark.usefixtures("issuer")
def test_deleting_a_template_leaves_its_documents_with_the_one_for_new_documents():
    default = renovations()
    chosen = upkeep()
    quote = make_quote(template_id=str(chosen.id))
    invoice = by_hand.manual(template_id=str(chosen.id))
    run("invoice.template.delete", {"template_id": str(chosen.id)})
    assert (kept(quote), kept(invoice, Invoice)) == (default.id, default.id)
    assert texts(run("invoice.quote.get", {"quote_id": str(quote.id)})) == ([LINES, TERMS], "Paid monthly.")


def test_deleting_the_template_for_new_documents_leaves_its_documents_without_one():
    default = renovations()
    upkeep()
    quote = make_quote()
    run("invoice.template.delete", {"template_id": str(default.id)})
    assert kept(quote) is None
    assert texts(run("invoice.quote.get", {"quote_id": str(quote.id)})) == ([LINES, SCOPE, TERMS], "Thank you.")


@pytest.mark.usefixtures("issuer")
def test_the_invoice_of_a_quote_keeps_the_quote_s_template_and_texts():
    renovations()
    chosen = upkeep()
    quote = make_quote(template_id=str(chosen.id), blocks=[MINE], notes="Mine.")
    decide("accept", quote)
    converted = run("invoice.quote.convert", {"number": quote.number, **by_hand.RECIPIENT})
    invoice = run("invoice.invoice.get", {"invoice_id": str(converted.invoices[0].id)})
    assert (link(invoice), texts(invoice)) == ((chosen.id, "Mantenimiento"), ([LINES, MINE], "Mine."))


@pytest.mark.usefixtures("issuer")
def test_the_invoice_of_a_quote_without_texts_takes_none_from_the_template():
    default = renovations()
    quote = make_quote(blocks=[], notes="")
    decide("accept", quote)
    converted = run("invoice.quote.convert", {"number": quote.number, **by_hand.RECIPIENT})
    invoice = run("invoice.invoice.get", {"invoice_id": str(converted.invoices[0].id)})
    assert (link(invoice), texts(invoice)) == ((default.id, "Reformas"), ([], ""))


def test_a_decided_quote_keeps_its_template():
    renovations()
    chosen = upkeep()
    quote = make_quote()
    decide("accept", quote)
    with pytest.raises(Conflict) as error:
        change(quote, template_id=str(chosen.id))
    assert error.value.code == "invoice.quote_not_pending"


def test_the_invoice_of_a_sale_is_born_without_a_template(issuer, product, charge):
    renovations()
    product("Shampoo", "SHA", 1210, "product.generic")
    sale = charge("inv-0001", [{"product": "SHA"}])
    ticket = deliver("sale.sale.completed").invoice
    stored = Invoice.objects.get(source_sale_id=sale.id)
    assert (stored.template_id, stored.blocks, stored.notes) == (None, [], "")
    assert ticket.template is None
