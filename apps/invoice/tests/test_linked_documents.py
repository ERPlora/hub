"""The documents an invoice and a quote are linked with (INVOICE-F17, INVOICE-F31, INVOICE-F35) say whether whoever reads
them may open each one: an employee reads every quote but only their own invoices, and the accountancy firm reads every
invoice but no quote. The number is always told; ``can_open`` is what opening it would answer.

Over HTTP, as the screens ask, and through the operations for a role of the business and for the assistant.
"""

import dataclasses

import pytest
from django.test import Client

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.test_queries_ownership import RECIPIENT, get, issue, post
from base.only_theirs import hearing

pytestmark = [HUB_DB, pytest.mark.usefixtures("nothing_leaves")]

WORK = {"description": "Course", "quantity": "2", "unit_price": 10000, "tax_rate": "21"}


@pytest.fixture
def people(make_user, issuer):
    """Ana, an employee; Marta, the manager; and Gema, of the accountancy firm: each on their own device."""
    signed_in = {}
    for username, role in (("ana", "hub_employee"), ("marta", "hub_manager"), ("gema", "hub_accountant")):
        user = make_user(username, role=role)
        client = Client()
        client.force_login(user)
        signed_in[username] = (user, client)
    return signed_in


def convert(client, quote: dict, quantity: str) -> dict:
    line = {**WORK, "quantity": quantity, "quote_position": 1}
    answer = post(client, "/invoice/quotes/convert", {"quote_id": quote["id"], "lines": [line], **RECIPIENT})
    assert answer.status_code == 200, answer.content
    return answer.json()


@pytest.fixture
def quote(people):
    """Ana's accepted quote, half invoiced by Marta and then half by Ana."""
    ana, marta = people["ana"][1], people["marta"][1]
    made = post(ana, "/invoice/quotes", {"customer_name": "Talleres Pérez SL", "lines": [WORK]})
    assert made.status_code == 201, made.content
    assert post(ana, "/invoice/quotes/accept", {"quote_id": made.json()["id"]}).status_code == 200
    convert(marta, made.json(), "1")
    return convert(ana, made.json(), "1")


def opens(client, invoice: dict) -> bool:
    return get(client, "/invoice/invoices/detail", invoice_id=invoice["id"]).status_code == 200


def test_a_quote_says_which_of_its_invoices_whoever_reads_it_may_open(people, quote):
    ana, marta = people["ana"][1], people["marta"][1]
    for client, expected in ((ana, [False, True]), (marta, [True, True])):
        invoices = get(client, "/invoice/quotes/detail", quote_id=quote["id"]).json()["invoices"]
        assert [invoice["can_open"] for invoice in invoices] == expected
        assert [opens(client, invoice) for invoice in invoices] == expected
        assert all(invoice["number"].startswith("FACT-") for invoice in invoices)


def test_so_does_the_answer_of_whoever_converts_it(quote):
    # The fixture's last answer is Ana's own conversion.
    assert [invoice["can_open"] for invoice in quote["invoices"]] == [False, True]


def test_an_invoice_says_its_quote_opens_only_for_whoever_sees_quotes(people, quote):
    invoice = quote["invoices"][1]
    for name, expected in (("ana", True), ("marta", True), ("gema", False)):
        client = people[name][1]
        link = get(client, "/invoice/invoices/detail", invoice_id=invoice["id"]).json()["quote"]
        assert link == {"id": quote["id"], "number": quote["number"], "can_open": expected}
        assert (get(client, "/invoice/quotes/detail", quote_id=quote["id"]).status_code == 200) is expected


def test_a_role_that_sees_quotes_and_no_invoices_opens_none_of_them(people, quote):
    quotes_only = dataclasses.replace(
        ctx_for("hub_manager", actor=people["marta"][0]),
        permissions=frozenset({"invoice.view_quote", "invoice.view_all_invoices"}),
    )
    read = run("invoice.quote.get", {"quote_id": quote["id"]}, quotes_only)
    assert [invoice.can_open for invoice in read.invoices] == [False, False]


def test_the_invoices_linked_with_one_say_it_too(people):
    ana, marta = people["ana"][1], people["marta"][1]
    original = issue(ana)
    rectified = post(marta, "/invoice/invoices/rectify", {"number": original["number"], "reason": "Wrong customer"})
    assert rectified.status_code == 200, rectified.content
    for client in (ana, marta):
        read = get(client, "/invoice/invoices/detail", invoice_id=original["id"]).json()
        assert [link["can_open"] for link in read["rectifications"]] == [True]


def test_a_document_that_is_theirs_names_the_one_it_rectifies_without_opening_it_when_that_is_not(people):
    # Whoever gives back a sale of another person issues its rectifying invoice, which is theirs; the ticket is not.
    ana, marta = people["ana"][1], people["marta"][1]
    original = issue(marta)
    answer = post(marta, "/invoice/invoices/rectify", {"number": original["number"], "reason": "Wrong customer"}).json()
    rectifying = answer["invoice"]
    Invoice.objects.filter(pk=rectifying["id"]).update(created_by="ana")
    link = get(ana, "/invoice/invoices/detail", invoice_id=rectifying["id"]).json()["rectifies"]
    assert (link["number"], link["can_open"]) == (original["number"], False)
    assert opens(ana, original) is False
    assert get(marta, "/invoice/invoices/detail", invoice_id=rectifying["id"]).json()["rectifies"]["can_open"] is True


def test_asking_whether_its_invoices_open_does_not_tell_the_assistant_the_quote_is_only_theirs(people, quote):
    ana = ctx_for("hub_employee", actor=people["ana"][0])
    with hearing() as heard:
        run("invoice.quote.get", {"quote_id": quote["id"]}, ana)
    assert heard == []
