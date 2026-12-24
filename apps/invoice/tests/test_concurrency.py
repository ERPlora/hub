"""Two devices at once (INVOICE-F01, F08, F09, F11): real sessions in threads, real row locks.

A series numbers every document once and never leaves a hole, also with six issuing at once; the same
charge or the same refund delivered twice at once is one document and one number; two rectifications of
the same invoice at once are one rectification, and the other is refused without spending a number
(the current product's open question 12, closed here with its test).
"""

import datetime as dt
from contextlib import contextmanager
from functools import partial

import pytest
from django.db import connections
from django.utils import timezone
from live.errors import OperationError

from apps.customer.models import Customer
from apps.customer.tests.conftest import card_protected, reads, writes
from apps.invoice.models import Invoice, InvoiceSeries, Issuer, Quote, QuoteSeries
from apps.invoice.tests.conftest import HUB_DB_COMMITTED, ISSUER, deliver, run
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import make_quote
from apps.invoice.tests.test_attempts import KEY, accepted, convert, issued
from apps.sale.models.sales import Sale
from base.tenancy import context
from base.tenancy.tests import hubs
from base.tenancy.tests.concurrency import (
    HOW,
    admin_delete,
    at_once,
    in_a_thread,
    meanwhile,
    waits_for_this_session,
)

#: Several sessions of business A at once, each committing: its plan has room for them all.
pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]

@pytest.fixture(autouse=True)
def issuer_set_up(factory_data):
    run("invoice.issuer.update", ISSUER)


def outcome(result) -> str:
    code = getattr(result, "code", None)
    if code:
        return code
    if isinstance(result, Exception):
        return repr(result)
    return "already" if getattr(result, "already", False) else "ok"


def test_six_documents_at_once_take_six_numbers_in_a_row_without_a_hole(today):
    results = at_once(*(manual for _ in range(6)))
    assert [outcome(result) for result in results] == ["ok"] * 6
    assert sorted(result.number for result in results) == [
        f"FACT-{today.year}-{n:06d}" for n in range(1, 7)
    ]
    assert InvoiceSeries.objects.get(code="FACT", year=today.year).current_number == 6


def test_a_day_before_an_invoice_being_issued_meanwhile_is_refused_and_spends_no_number(at):
    # The last invoice of a series is read with the series locked: one that is being issued counts. The series is there
    # from before, so what the second one waits for is that lock, not the series' birth.
    at(("Europe/Madrid", dt.datetime(2026, 11, 24, 11, 0, tzinfo=dt.UTC)))
    manual(issue_date="2026-11-22")
    with meanwhile(writes("invoice_invoice"), lambda: manual(issue_date="2026-11-23")) as outcomes:
        manual()
    assert [outcome(result) for result in outcomes] == ["invoice.issue_date_before_last"]
    assert sorted(str(day) for day in Invoice.objects.values_list("issue_date", flat=True)) == ["2026-11-22", "2026-11-24"]
    assert fact_numbers() == 2


def charged_without_document(charge, key: str):
    """A sale charged while Invoicing cannot issue (no issuer yet): the till leaves its document pending
    and Invoicing's reaction to the outbox issues it later (INVOICE-F06), here raced twice."""
    Issuer.objects.all().delete()
    sale = charge(key)
    assert not Invoice.objects.exists()
    run("invoice.issuer.update", ISSUER)
    return sale


def test_the_same_charge_delivered_twice_at_once_is_one_invoice_and_one_number(
    product, charge, today
):
    product()
    charged_without_document(charge, "race-0001")
    results = at_once(
        lambda: deliver("sale.sale.completed"), lambda: deliver("sale.sale.completed")
    )
    assert sorted(outcome(result) for result in results) == ["already", "ok"]
    assert results[0].invoice.id == results[1].invoice.id
    assert Invoice.objects.count() == 1
    assert InvoiceSeries.objects.get(code="TICKET", year=today.year).current_number == 1


def test_two_rectifications_of_one_invoice_at_once_are_one_and_spend_one_number(today):
    invoice = manual()
    results = at_once(
        lambda: run(
            "invoice.invoice.rectify",
            {"invoice_id": str(invoice.id), "reason": "first"},
        ),
        lambda: run(
            "invoice.invoice.rectify",
            {"invoice_id": str(invoice.id), "reason": "second"},
        ),
    )
    assert sorted(outcome(result) for result in results) == [
        "invoice.already_cancelled",
        "ok",
    ]
    assert Invoice.objects.filter(rectifies_id=invoice.id).count() == 1
    assert InvoiceSeries.objects.get(code="RECT", year=today.year).current_number == 1


def test_the_same_refund_delivered_twice_at_once_is_one_rectification(product, charge, today):
    product()
    Issuer.objects.all().delete()
    sale = charge("race-0002")
    payment = Sale.objects.get(pk=sale.id).payments.get()
    # Refunded before its ticket exists: the till leaves the rectification pending too.
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "x",
            "allocations": [{"payment_id": str(payment.id), "amount": 500}],
        },
    )
    run("invoice.issuer.update", ISSUER)
    deliver("sale.sale.completed")
    results = at_once(
        lambda: deliver("sale.sale.refunded"), lambda: deliver("sale.sale.refunded")
    )
    assert sorted(outcome(result) for result in results) == ["already", "ok"]
    assert Invoice.objects.filter(invoice_type__startswith="R").count() == 1
    assert InvoiceSeries.objects.get(code="RECT", year=today.year).current_number == 1


# ── A rectifying invoice of a refund or a void holds its sale ────────────────────────────────────
#
# Sales locks the sale before it refunds or voids it, and so does the rectifying invoice it asks for. Issued later
# (the relay, «Issue now», the assistant), the rectification locks the sale before anything else, through Sales, and
# keeps it until it is issued: a refund or a void of the same sale that comes meanwhile waits for it.


def a_refund_of(sale, amount: int) -> dict:
    payment = Sale.objects.get(pk=sale.id).payments.get()
    return {"sale_id": str(sale.id), "reason": "Broken", "allocations": [{"payment_id": str(payment.id), "amount": amount}]}


def waiting_rectification(charge, write: str):
    """A sale refunded or voided while Invoicing could not issue (no issuer yet), its ticket issued afterwards: the
    rectification that still waits (INVOICE-F06), and the other write of the same sale that comes while it is issued."""
    Issuer.objects.all().delete()
    sale = charge(f"held-{write}")
    void = {"sale_id": str(sale.id), "reason": "Wrong table"}
    if write == "refund":
        refund = run("sale.sale.refund", a_refund_of(sale, 500))
        rectification = ("invoice.invoice.rectify_from_refund", {"refund_id": str(refund.refund_id)})
        other = partial(run, "sale.sale.void", void)
    else:
        run("sale.sale.void", void)
        rectification = ("invoice.invoice.rectify_from_void", {"sale_id": str(sale.id)})
        other = partial(run, "sale.sale.refund", a_refund_of(sale, 500))
    run("invoice.issuer.update", ISSUER)
    deliver("sale.sale.completed")
    return rectification, other


def rows_waited_for() -> list[str]:
    """The tables whose row another session waits for behind this one."""
    with connections[context.current_alias()].cursor() as cursor:
        cursor.execute("SELECT pg_stat_clear_snapshot()")
        cursor.execute(
            "SELECT DISTINCT c.relname FROM pg_locks l JOIN pg_class c ON c.oid = l.relation WHERE l.locktype = 'tuple' "
            "AND l.pid IN (SELECT pid FROM pg_stat_activity WHERE pg_backend_pid() = ANY (pg_blocking_pids(pid)))"
        )
        return sorted(row[0] for row in cursor.fetchall())


@contextmanager
def once_the_document_is_written(call):
    """Runs ``call`` in another session right after this one writes its document (its INSERT into invoice_invoice)
    and lets this one go on once ``call`` waits for it. Yields what this one ran until then, the tables whose row
    ``call`` waited for and its outcome."""
    seen: dict = {"statements": [], "waits_on": None, "outcome": [None]}
    thread = in_a_thread(call, seen["outcome"])

    def wrapper(execute, sql, params, many, executing):
        result = execute(sql, params, many, executing)
        if thread.ident is None:
            seen["statements"].append(sql)
            if writes("invoice_invoice")(sql):
                waits_for_this_session(thread)
                seen["waits_on"] = rows_waited_for()
        return result

    try:
        with connections[context.current_alias()].execute_wrapper(wrapper):
            yield seen
    finally:
        if thread.ident is not None:
            thread.join(30)


@pytest.mark.parametrize(
    ("write", "refused"),
    [("refund", "sale.sale_already_refunded"), ("void", "sale.refund_requires_completed")],
)
def test_a_rectifying_invoice_locks_its_sale_first_and_holds_it_until_it_is_issued(product, charge, write, refused):
    product()
    (name, data), other = waiting_rectification(charge, write)
    with once_the_document_is_written(other) as seen:
        assert run(name, data).issued
    first_lock = next(sql for sql in seen["statements"] if "FOR UPDATE" in sql)
    assert 'FROM "sale_sale"' in first_lock
    assert seen["waits_on"] == ["sale_sale"]
    assert outcome(seen["outcome"][0]) == refused


# ── The Hub admin's «Delete» of the customer's card while a document names it ────────────────────
#
# An invoice by hand and the full invoice that replaces a ticket find the recipient's card and then write the
# document that points at it. The Hub admin's «Delete» of that card between the two found nothing protecting it
# and deleted it: the document then failed at its COMMIT (an IntegrityError, a 500; its number was not spent).
# The document locks the card when it finds it, before its ticket and its series' number, as a charge does: the
# deletion waits for it and answers «Cannot delete», since the document protects the card; a document that comes
# second waits for the deletion and is told the card is gone, spending no number.

def by_hand(card):
    data = {
        "lines": [{"description": "Course", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}],
        "customer_id": str(card.id),
    }
    return lambda: run("invoice.invoice.create", data)


def full_for_a_ticket(card):
    simplified = run(
        "invoice.invoice.create",
        {
            "series_code": "TICKET",
            "lines": [{"description": "Coffee", "quantity": "2", "unit_price": 150, "tax_rate": "10"}],
        },
    )
    data = {"number": simplified.number, "customer_id": str(card.id)}
    return lambda: run("invoice.invoice.substitute", data)


#: The documents that name a card, and the series that numbers them.
CARD_DOCUMENTS = {"by hand": by_hand, "full for a ticket": full_for_a_ticket}


def a_card() -> Customer:
    return Customer.objects.create(
        name="Talleres Pérez SL", tax_id="B12345674", address="Calle Luna 3", city="Madrid"
    )


def fact_numbers() -> int:
    series = InvoiceSeries.objects.filter(code="FACT", year=timezone.localdate().year).first()
    return series.current_number if series else 0


@pytest.mark.parametrize("how", HOW)
@pytest.mark.parametrize("document", sorted(CARD_DOCUMENTS))
def test_the_hub_admin_cannot_delete_a_card_a_document_names_meanwhile(document, how, today, hub_staff):
    card = a_card()
    issue = CARD_DOCUMENTS[document](card)
    with meanwhile(writes("invoice_invoice"), admin_delete(hub_staff, how, card), first=True) as answers:
        issue()
    [answer] = answers
    assert card_protected(answer)
    assert Invoice.objects.get(customer=card).number == f"FACT-{today.year}-000001"


@pytest.mark.parametrize("how", HOW)
@pytest.mark.parametrize("document", sorted(CARD_DOCUMENTS))
def test_a_document_whose_card_the_hub_admin_deletes_first_is_told_it_is_gone(document, how, hub_staff):
    card = a_card()
    issue = CARD_DOCUMENTS[document](card)
    with meanwhile(reads("customer_customer"), admin_delete(hub_staff, how, card), first=True) as answers:
        with pytest.raises(OperationError) as refused:
            issue()
    [answer] = answers
    assert answer.status_code == 302
    assert (refused.value.status, refused.value.code) == (404, "customer.customer_unavailable")
    assert not Customer.objects.filter(pk=card.pk).exists()
    assert not Invoice.objects.filter(invoice_type__in=["F1", "F3"]).exists()
    assert fact_numbers() == 0


def test_a_statement_run_while_the_card_is_deleted_reaches_the_next_wrapper_with_its_own_context(hub_staff):
    card = a_card()
    seen = []

    def next_wrapper(execute, sql, params, many, context):
        seen.append(context)
        return execute(sql, params, many, context)

    with meanwhile(reads("customer_customer"), admin_delete(hub_staff, "page", card), first=True):
        with connections[hubs.HUB_A_ALIAS].execute_wrapper(next_wrapper):
            Customer.objects.filter(pk=card.pk).exists()
    assert seen
    assert all(context["connection"].alias == hubs.HUB_A_ALIAS for context in seen)


def test_the_same_attempt_twice_at_once_is_one_invoice_and_one_number():
    results = at_once(*[partial(manual, attempt_key=KEY)] * 3)
    assert len({result.number for result in results}) == 1
    assert issued() == (1, 1)


def test_the_same_conversion_twice_at_once_is_one_invoice():
    quote = accepted()
    results = at_once(*[partial(convert, quote, attempt_key=KEY)] * 2)
    assert [len(result.invoices) for result in results] == [1, 1]
    assert issued() == (1, 1)


def test_the_same_quote_twice_at_once_is_one_quote_and_one_number():
    # The year's counter exists already: being born in the same step would make the attempts wait for each other.
    make_quote()
    results = at_once(*[partial(make_quote, attempt_key=KEY)] * 3)
    assert len({result.id for result in results}) == 1
    assert Quote.objects.count() == 2
    assert QuoteSeries.objects.get().current_number == 2
