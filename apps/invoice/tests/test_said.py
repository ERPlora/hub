"""The reads that find what a write of Invoicing takes by the words a person said, as that write finds it: an invoice
and a quote by their number, a sale by its number of the day, and the customer of an invoice or of a quote. One record
fits: its id and its name; several or none: the refusal the write gives (hub#3364, BASE-F97). Each asks the permission
of the writes it checks, never one to see that they do not ask."""

import pytest
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.meta import all_live_app_configs
from live.operations import INTERNAL, registry

from apps.invoice.tests.conftest import HUB_DB, A, ctx_with, run
from base.permissions import access_for
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import make_quote

pytestmark = HUB_DB

#: Each read, and the permissions of the writes it checks: whoever holds any of them finds the record.
READS = {
    "invoice.invoice.find": ("invoice.add_invoice", "invoice.view_invoice", "invoice.rectify_invoice"),
    "invoice.quote.find": ("invoice.add_quote",),
    "invoice.invoice.sale": ("invoice.add_invoice",),
    "invoice.invoice.customer": ("invoice.add_invoice",),
    "invoice.quote.customer": ("invoice.add_quote",),
}


def found(read: str, data: dict, ctx=None) -> tuple:
    answer = run(read, data, ctx)
    return str(answer.id) if answer.id else None, answer.name


def refused(read: str, data: dict, ctx=None) -> str:
    with pytest.raises((Conflict, NotFound)) as refusal:
        run(read, data, ctx)
    return refusal.value.code


def invoicing_permissions() -> frozenset[str]:
    (config,) = [config for config in all_live_app_configs() if config.label == "invoice"]
    return frozenset(config.permissions)


@pytest.fixture
def employee(make_user):
    """Bea, an employee signed in, who sees only her own invoices and sales."""
    bea = make_user("bea", role="hub_employee")
    return OperationContext(scope=A, actor=bea, permissions=access_for(bea, A))


@pytest.mark.parametrize("read", READS)
def test_each_read_is_no_tool_of_the_assistant_nor_a_route(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api) == ("query", INTERNAL, False)


@pytest.fixture
def said(issuer, product, charge, customer):
    """What each read is asked, of an invoice, a quote, a sale charged and a customer: the words that name each one."""
    product()
    customer("Luis Gómez")
    return {
        "invoice.invoice.find": {"number": manual().number},
        "invoice.quote.find": {"number": make_quote().number},
        "invoice.invoice.sale": {"sale": charge("said-0001").number},
        "invoice.invoice.customer": {"customer": "Luis"},
        "invoice.quote.customer": {"customer": "Luis"},
    }


@pytest.mark.parametrize(("read", "permission"), [(read, one) for read, held in READS.items() for one in held])
def test_whoever_may_run_one_of_the_writes_a_read_checks_finds_what_it_names(said, read, permission):
    """A role of the business's own with only that permission, and none to see invoices or quotes, finds it."""
    assert found(read, said[read], ctx_with(permission))[0] is not None


@pytest.mark.parametrize("read", READS)
def test_every_other_permission_of_invoicing_finds_nothing(said, read):
    """Seeing every invoice and quote, managing series and the issuer: none of them runs a write the read checks."""
    others = invoicing_permissions() - set(READS[read])
    with pytest.raises(PermissionDenied):
        run(read, said[read], ctx_with(*others))


def test_an_invoice_is_found_by_its_number_or_its_id(issuer):
    """The id wins over a number beside it, as the write takes it; a part of a number two invoices share is neither of
    them: the write takes the number whole."""
    first, second = manual(), manual()
    read = "invoice.invoice.find"
    assert found(read, {"number": first.number}) == (str(first.id), first.number)
    assert found(read, {"invoice_id": str(second.id)}) == (str(second.id), second.number)
    assert found(read, {"invoice_id": str(first.id), "number": second.number}) == (str(first.id), first.number)
    assert refused(read, {"number": first.number[:-1]}) == "invoice.not_found"
    assert refused(read, {"number": "FACT-2099-000042"}) == "invoice.not_found"


def test_whoever_sees_only_their_own_invoices_finds_no_one_elses(issuer, employee):
    """As the write: somebody else's invoice is the same «not found» as one that does not exist."""
    number = manual().number
    assert refused("invoice.invoice.find", {"number": number}, employee) == "invoice.not_found"


def test_a_quote_is_found_by_its_number_in_any_case_or_its_id():
    first, second = make_quote(), make_quote()
    read = "invoice.quote.find"
    assert found(read, {"number": first.number.lower()}) == (str(first.id), first.number)
    assert found(read, {"quote_id": str(second.id)}) == (str(second.id), second.number)
    assert refused(read, {"number": first.number[:-1]}) == "invoice.quote_not_found"
    assert refused(read, {"number": "PRE-2099-000042"}) == "invoice.quote_not_found"


def test_a_sale_is_found_by_its_number_of_the_day_or_its_id_also_one_charged_by_somebody_else(product, charge, employee):
    """Invoicing a sale takes it as Sales gives it to issue its document, whoever charged it: so does the read."""
    product()
    first, second = charge("said-0002"), charge("said-0003")
    read = "invoice.invoice.sale"
    assert found(read, {"sale": first.number}) == (str(first.id), first.number)
    assert found(read, {"sale_id": str(second.id)}) == (str(second.id), second.number)
    assert found(read, {"sale": first.number}, employee) == (str(first.id), first.number)
    assert refused(read, {"sale": first.number[:-1]}) == "sale.sale_not_found"


@pytest.mark.parametrize("read", ["invoice.invoice.customer", "invoice.quote.customer"])
def test_the_customer_of_a_document_is_found_by_their_words_and_none_said_finds_none(customer, read):
    luis = str(customer("Luis Gómez").id)
    customer("Ana García")
    customer("Ana Pérez")
    assert found(read, {"customer": "Luis"}) == (luis, "Luis Gómez")
    assert found(read, {"customer_id": luis}) == (luis, "Luis Gómez")
    assert found(read, {}) == (None, "")
    assert refused(read, {"customer": "Ana"}) == "customer.customer_ambiguous"
    assert refused(read, {"customer": "Marta"}) == "customer.customer_unavailable"


def test_an_empty_card_unlinks_a_quotes_customer_and_issues_its_invoice_to_the_one_the_words_name(customer):
    """Changing a quote with an empty card unlinks the one it has and looks at no words; converting it with one issues
    the invoice to the card the words name, as issuing an invoice by hand finds it."""
    luis = str(customer("Luis Gómez").id)
    assert found("invoice.quote.customer", {"customer_id": "", "customer": "Luis"}) == (None, "")
    assert found("invoice.invoice.customer", {"customer_id": "", "customer": "Luis"}) == (luis, "Luis Gómez")
    assert found("invoice.invoice.customer", {"customer_id": ""}) == (None, "")
