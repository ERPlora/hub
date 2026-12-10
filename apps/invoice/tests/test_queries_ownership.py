"""«Only mine or all» in Invoicing (INVOICE-F16 to INVOICE-F20): a person without «See all invoices»
(``invoice.view_all_invoices``) lists, opens, prints and touches only their invoices, the ones they issued and the ones
of their sales (the sales they charged or that were attributed to their staff record, with their rectifying ones);
the owner, the administrator and the manager reach everyone's, as Odoo's «own documents only». An invoice a person
does not see does not exist for them: the same 404 as an unknown one.

Over HTTP, as the screens, the assistant and the API ask, with two employees and a manager of the same business.
"""

import dataclasses
import json

import pytest
from django.test import Client
from live.context import system_context
from live.errors import NotFound
from live.meta import all_live_app_configs, permissions_for_role

from apps.invoice.models import Invoice
from apps.invoice.queries.ownership import INVOICES
from apps.invoice.tests.conftest import A, HUB_DB, ctx_for, run
from apps.sale.models.sales import Sale
from base.services.sessions import ensure_hub_user
from base.tenancy.tests.business import HOST

pytestmark = HUB_DB

CARD = [{"method": "card"}]
NOT_FOUND = "invoice.not_found"
#: The VeriFactu receipt the invoice's screen asks for apart from the invoice itself.
RECEIPT = "/verifactu/records/by_invoice"
UNKNOWN = "01a25eca-0000-7000-8000-000000000000"
SALE_NOT_FOUND = "sale.sale_not_found"
LINE = {"description": "Course", "quantity": "1", "unit_price": 10000, "tax_rate": "21"}
RECIPIENT = {"customer_name": "Talleres Pérez SL", "customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}


def get(client, path, **params):
    return client.get(f"/api{path}", params, HTTP_HOST=HOST)


def post(client, path, data):
    return client.post(f"/api{path}", json.dumps(data), content_type="application/json", HTTP_HOST=HOST)


def missing(response, code: str = NOT_FOUND) -> bool:
    """A 404 that says the invoice (or the sale) does not exist."""
    return response.status_code == 404 and response.json()["error"]["code"] == code


def reaches_the_printer(response) -> bool:
    """Found and asked of Printing: in a business with no system printer, the only refusal is that none takes it."""
    return response.status_code == 409 and response.json()["error"]["code"] == "invoice.no_printer"


@pytest.fixture
def people(make_user, issuer, product):
    """Ana and Bea, two employees, and Marta, the manager, of a business that invoices: each on their own device."""
    product("Shampoo", "SHA", 1210, "product.generic")
    signed_in = {}
    for username, role in (("ana", "hub_employee"), ("bea", "hub_employee"), ("marta", "hub_manager")):
        user = make_user(username, role=role)
        client = Client()
        client.force_login(user)
        signed_in[username] = (user, client)
    return signed_in


def staff_record(user):
    """The staff record of ``user``, made in Staff."""
    made = {"first_name": "Ana", "last_name": "Ruiz", "user_id": str(ensure_hub_user(user).pk)}
    return run("staff.member.create", made, system_context(A)).id


def charge(client, key: str, **more) -> dict:
    body = {"idempotency_key": key, "lines": [{"product": "SHA"}], "payments": CARD, **more}
    response = post(client, "/sale/sales", body)
    assert response.status_code == 201, response.content
    return response.json()


def ticket_of(client, sale: dict) -> dict:
    found = get(client, "/invoice/invoices/by_source", sale_id=sale["id"]).json()
    assert found["found"] is True, found
    return found["invoice"]


def issue(client) -> dict:
    response = post(client, "/invoice/invoices", {"lines": [LINE], **RECIPIENT})
    assert response.status_code == 201, response.content
    return response.json()


def listed(client) -> set[str]:
    response = get(client, "/invoice/invoices")
    assert response.status_code == 200, response.content
    page = response.json()
    assert page["total"] == len(page["rows"])
    return {row["number"] for row in page["rows"]}


@pytest.fixture
def invoices(people):
    """Each employee charges a sale (its ticket is born in the charge) and issues an invoice by hand."""
    made = {}
    for name in ("ana", "bea"):
        client = people[name][1]
        sale = charge(client, f"own-invoices-{name}-0001")
        made[name] = {"sale": sale, "ticket": ticket_of(client, sale), "manual": issue(client)}
    return made


class TestAnEmployeeReachesOnlyTheirOwnInvoices:
    def test_the_list_has_the_ones_they_issued_and_the_ones_of_their_sales(self, people, invoices):
        for name in ("ana", "bea"):
            own = invoices[name]
            assert listed(people[name][1]) == {own["ticket"]["number"], own["manual"]["number"]}

    def test_someone_elses_does_not_open_by_its_number_nor_by_its_id(self, people, invoices):
        ana, theirs = people["ana"][1], invoices["bea"]["manual"]
        assert missing(get(ana, "/invoice/invoices/detail", number=theirs["number"]))
        assert missing(get(ana, "/invoice/invoices/detail", invoice_id=theirs["id"]))
        own = invoices["ana"]["manual"]
        assert get(ana, "/invoice/invoices/detail", number=own["number"]).json()["id"] == own["id"]

    def test_nor_its_document_nor_its_paper(self, people, invoices):
        ana, theirs = people["ana"][1], invoices["bea"]["ticket"]
        assert missing(get(ana, "/invoice/invoices/document", invoice_id=theirs["id"]))
        assert missing(get(ana, "/invoice/invoices/pdf", invoice_id=theirs["id"]))
        assert missing(post(ana, "/invoice/invoices/print", {"invoice_id": theirs["id"]}))
        own = invoices["ana"]["ticket"]
        assert get(ana, "/invoice/invoices/document", invoice_id=own["id"]).json()["number"] == own["number"]
        assert get(ana, "/invoice/invoices/pdf", invoice_id=own["id"]).json()["filename"] == f"{own['number']}.pdf"
        assert reaches_the_printer(post(ana, "/invoice/invoices/print", {"invoice_id": own["id"]}))

    def test_nor_its_verifactu_receipt_which_answers_as_for_an_unknown_one(self, people, invoices):
        # The receipt would tell that the invoice exists, and its number, date and amount (its link to the AEAT).
        ana = people["ana"][1]
        for theirs in (invoices["bea"]["manual"], invoices["bea"]["ticket"]):
            assert missing(get(ana, RECEIPT, invoice_id=theirs["id"]))
        assert missing(get(ana, RECEIPT, invoice_id=UNKNOWN))
        for own in (invoices["ana"]["manual"], invoices["ana"]["ticket"]):
            assert get(ana, RECEIPT, invoice_id=own["id"]).json()["record"]["invoice_number"] == own["number"]

    def test_whoever_may_read_a_sale_reads_the_receipt_of_its_document_not_of_an_invoice_by_hand(self, people, invoices):
        # As the print of an online payment does: the sale is nobody's and the till reads every sale, not every invoice.
        all_sales = dataclasses.replace(
            ctx_for("hub_employee", actor=people["ana"][0]),
            permissions=ctx_for("hub_employee").permissions | {"sale.view_all_sales"},
        )
        ticket = invoices["bea"]["ticket"]
        receipt = run("verifactu.record.by_invoice", {"invoice_id": ticket["id"]}, all_sales)
        assert receipt.record.invoice_number == ticket["number"]
        with pytest.raises(NotFound) as by_hand:
            run("verifactu.record.by_invoice", {"invoice_id": invoices["bea"]["manual"]["id"]}, all_sales)
        assert by_hand.value.code == NOT_FOUND

    def test_nor_the_invoice_of_someone_elses_sale(self, people, invoices):
        ana = people["ana"][1]
        assert missing(get(ana, "/invoice/invoices/by_source", sale=invoices["bea"]["sale"]["number"]), SALE_NOT_FOUND)
        assert missing(get(ana, "/invoice/invoices/by_source", sale_id=invoices["bea"]["sale"]["id"]), SALE_NOT_FOUND)
        assert ticket_of(ana, invoices["ana"]["sale"])["id"] == invoices["ana"]["ticket"]["id"]

    def test_a_role_that_sees_invoices_but_not_sales_still_reaches_only_the_invoice_of_their_own_sale(
        self, people, invoices
    ):
        # A role of the business may see invoices and not the till's sales: seeing invoices is enough to find the
        # invoice of a sale, and which sales the person reaches stays theirs.
        invoices_only = dataclasses.replace(
            ctx_for("hub_employee", actor=people["ana"][0]),
            permissions=ctx_for("hub_employee").permissions - {"sale.view_sale"},
        )
        own = run("invoice.invoice.by_source", {"sale_id": invoices["ana"]["sale"]["id"]}, invoices_only)
        assert str(own.invoice.id) == invoices["ana"]["ticket"]["id"]
        with pytest.raises(NotFound) as theirs:
            run("invoice.invoice.by_source", {"sale": invoices["bea"]["sale"]["number"]}, invoices_only)
        assert theirs.value.code == SALE_NOT_FOUND

    def test_nor_mark_it_paid_nor_turn_it_into_a_full_invoice(self, people, invoices):
        ana = people["ana"][1]
        assert missing(post(ana, "/invoice/invoices/mark_paid", {"number": invoices["bea"]["manual"]["number"]}))
        assert Invoice.objects.get(pk=invoices["bea"]["manual"]["id"]).status == Invoice.Status.ISSUED
        full = {"invoice_id": invoices["bea"]["ticket"]["id"], **RECIPIENT}
        assert missing(post(ana, "/invoice/invoices/substitute", full))
        assert not Invoice.objects.filter(substitutes_id=invoices["bea"]["ticket"]["id"]).exists()
        own = post(ana, "/invoice/invoices/substitute", {**full, "invoice_id": invoices["ana"]["ticket"]["id"]})
        assert (own.status_code, own.json()["issued"]) == (200, True), own.content

    def test_a_permission_to_rectify_does_not_reach_someone_elses_either(self, people, invoices):
        # What a role that rectifies without «See all invoices» opens is rectifying theirs, never everyone's.
        rectifier = dataclasses.replace(
            ctx_for("hub_employee", actor=people["ana"][0]),
            permissions=ctx_for("hub_employee").permissions | {"invoice.rectify_invoice"},
        )
        theirs = {"number": invoices["bea"]["manual"]["number"], "reason": "Wrong customer"}
        with pytest.raises(NotFound):
            run("invoice.invoice.rectification_preview", theirs, rectifier)
        with pytest.raises(NotFound):
            run("invoice.invoice.rectify", theirs, rectifier)
        assert Invoice.objects.get(pk=invoices["bea"]["manual"]["id"]).status == Invoice.Status.ISSUED
        own = run("invoice.invoice.rectify", {**theirs, "number": invoices["ana"]["manual"]["number"]}, rectifier)
        assert own.issued is True


class TestTheDocumentsOfTheirSales:
    def test_a_sale_attributed_to_their_staff_record_gives_them_its_ticket_whoever_charged_it(self, people):
        ana, marta = people["ana"], people["marta"][1]
        served = charge(marta, "own-invoices-served-0001", staff_id=str(staff_record(ana[0])))
        ticket = ticket_of(marta, served)
        assert listed(ana[1]) == {ticket["number"]}
        assert get(ana[1], "/invoice/invoices/detail", invoice_id=ticket["id"]).status_code == 200
        assert listed(people["bea"][1]) == set()

    def test_the_rectifying_invoice_of_their_sale_is_theirs_whoever_issued_it(self, people, invoices):
        voided = post(people["marta"][1], "/sale/sales/void", {"sale_id": invoices["ana"]["sale"]["id"], "reason": "Wrong table"})
        assert voided.status_code == 200, voided.content
        rectifying = Invoice.objects.get(source_sale_id=invoices["ana"]["sale"]["id"], source_type=Invoice.Source.VOID)
        assert rectifying.created_by == "marta"
        assert rectifying.number in listed(people["ana"][1])
        assert rectifying.number not in listed(people["bea"][1])


class TestWhatFollowsTheirDocuments:
    """A document follows its original, as Odoo's rectifying invoice keeps its original's salesperson: the full invoice
    that replaced a ticket of theirs and what rectifies either are theirs, whoever issued them."""

    def test_the_rectifying_invoice_of_one_they_issued_by_hand_is_theirs(self, people, invoices):
        ana, marta, own = people["ana"][1], people["marta"][1], invoices["ana"]["manual"]
        rectified = post(marta, "/invoice/invoices/rectify", {"number": own["number"], "reason": "Wrong customer"})
        assert rectified.status_code == 200, rectified.content
        link = get(ana, "/invoice/invoices/detail", invoice_id=own["id"]).json()["rectifications"][0]
        assert get(ana, "/invoice/invoices/detail", invoice_id=link["id"]).status_code == 200
        assert link["number"] in listed(ana)
        assert link["number"] not in listed(people["bea"][1])

    def test_a_ticket_they_issued_by_hand_brings_its_full_invoice_and_what_rectifies_it(self, people):
        ana, marta = people["ana"][1], people["marta"][1]
        ticket = post(ana, "/invoice/invoices", {"lines": [LINE], "series_code": "TICKET"})
        assert ticket.status_code == 201, ticket.content
        ticket = ticket.json()
        full = post(marta, "/invoice/invoices/substitute", {"invoice_id": ticket["id"], **RECIPIENT}).json()["invoice"]
        # Her own lookups that lock the document (mark paid) reach the one that replaced her ticket.
        paid = post(ana, "/invoice/invoices/mark_paid", {"invoice_id": full["id"]})
        assert (paid.status_code, paid.json().get("status")) == (200, "paid"), paid.content
        rectifying = post(marta, "/invoice/invoices/rectify", {"invoice_id": full["id"], "reason": "Wrong customer"})
        assert rectifying.status_code == 200, rectifying.content
        rectifying = rectifying.json()["invoice"]
        assert listed(ana) == {ticket["number"], full["number"], rectifying["number"]}
        for document in (full, rectifying):
            assert get(ana, "/invoice/invoices/detail", invoice_id=document["id"]).status_code == 200
        assert listed(people["bea"][1]) == set()


class TestWhoseADocumentIsIsReadFromIt:
    """A document of a sale keeps who charged the sale and the staff record it was attributed to, and whose it is is
    read from there, without asking Sales. Sales never changes either after the charge, so these tests change one side
    by hand to show which one is read."""

    def test_whoever_it_says_charged_its_sale_reaches_it(self, people, invoices):
        theirs = invoices["bea"]["ticket"]
        Invoice.objects.filter(pk=theirs["id"]).update(sold_by="ana")
        assert theirs["number"] in listed(people["ana"][1])

    def test_so_does_whoever_holds_the_staff_record_it_names(self, people, invoices):
        theirs = invoices["bea"]["ticket"]
        Invoice.objects.filter(pk=theirs["id"]).update(staff_id=staff_record(people["ana"][0]))
        assert theirs["number"] in listed(people["ana"][1])

    def test_what_its_sale_says_afterwards_does_not_move_it(self, people, invoices):
        theirs = invoices["bea"]
        Sale.objects.filter(pk=theirs["sale"]["id"]).update(created_by="ana")
        assert theirs["ticket"]["number"] not in listed(people["ana"][1])
        assert theirs["ticket"]["number"] in listed(people["bea"][1])


class TestWhoSeesEveryone:
    def test_the_manager_lists_opens_and_prints_everyones(self, people, invoices):
        marta = people["marta"][1]
        everyone = {invoices[name][kind]["number"] for name in ("ana", "bea") for kind in ("ticket", "manual")}
        assert listed(marta) == everyone
        assert get(marta, "/invoice/invoices/detail", invoice_id=invoices["bea"]["manual"]["id"]).status_code == 200
        assert reaches_the_printer(post(marta, "/invoice/invoices/print", {"invoice_id": invoices["bea"]["ticket"]["id"]}))
        assert ticket_of(marta, invoices["bea"]["sale"])["id"] == invoices["bea"]["ticket"]["id"]
        theirs = invoices["bea"]["manual"]
        assert get(marta, RECEIPT, invoice_id=theirs["id"]).json()["record"]["invoice_number"] == theirs["number"]

    def test_the_owner_the_administrator_and_the_manager_hold_it_the_employee_does_not(self):
        configs = all_live_app_configs()
        assert "invoice.view_all_invoices" in next(c for c in configs if c.label == "invoice").permissions
        assert INVOICES.all_permission == "invoice.view_all_invoices"
        held = {role: ctx_for(role).has("invoice.view_all_invoices") for role in ("hub_owner", "hub_admin", "hub_manager")}
        assert held == {"hub_owner": True, "hub_admin": True, "hub_manager": True}
        assert "invoice.view_all_invoices" not in permissions_for_role(configs, "hub_employee")

    def test_a_caller_that_is_not_a_person_reaches_every_invoice(self, invoices):
        # An API key, an automation or the platform has nothing of its own: its permission opens the invoices.
        automation = ctx_for("hub_employee", actor="flow:7")
        page = run("invoice.invoice.list", {}, automation)
        assert {row.number for row in page.rows} == {
            invoices[name][kind]["number"] for name in ("ana", "bea") for kind in ("ticket", "manual")
        }
        theirs = invoices["bea"]["manual"]
        receipt = run("verifactu.record.by_invoice", {"invoice_id": theirs["id"]}, automation)
        assert receipt.record.invoice_number == theirs["number"]
