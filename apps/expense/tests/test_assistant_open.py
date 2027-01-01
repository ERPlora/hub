"""What a person does on the screens of Expenses, the assistant does too: the bank, the uploads, the documents and the
reads of each screen are its tools, and the card of each write says on what it acts, by its name and never by an id."""

import base64
import datetime as dt
import json

import pytest
from django.utils import translation
from live import assistant as shared
from live.operations import get

from apps.expense.tests.conftest import (
    HUB_DB,
    PDF,
    PNG,
    ctx_for,
    keep_file,
    make_charge,
    make_expense,
    make_statement,
    ready_to_confirm,
)
from base import assistant
from base.screen_lists import SCREEN_LISTS
from base.tests.assistant_context import asked, said_yes, turn
from base.tests.test_assistant_screen_names import closed_lists
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

GONE = "0190d1a3-0000-7000-8000-000000000000"
CHARGE = {"es": "RECIBO IBERDROLA CLIENTES · 15 oct 2026 · 121,00\xa0€", "en": "RECIBO IBERDROLA CLIENTES · Oct 15, 2026 · €121.00"}
#: What the screens of Expenses do that the assistant did not.
OPENED = (
    "expense.balance.payable",
    "expense.charge.candidates",
    "expense.charge.link",
    "expense.charge.list",
    "expense.charge.mark_needed",
    "expense.charge.mark_not_needed",
    "expense.charge.summary",
    "expense.charge.unmatch",
    "expense.charge.upload_invoice",
    "expense.expense.file",
    "expense.expense.statuses",
    "expense.expense.totals",
    "expense.expense.upload",
    "expense.folder.list",
    "expense.reading.retry",
    "expense.settings.get",
    "expense.statement.delete",
    "expense.statement.import",
    "expense.statement.list",
    "expense.statement.upload",
)
OF_ONE_CHARGE = ("expense.charge.mark_needed", "expense.charge.mark_not_needed", "expense.charge.unmatch")


def said(card: dict) -> dict:
    """What a card says of each datum, by its label."""
    return {field["label"]: field["value"] for field in card["fields"] if field["kind"] != "empty"}


def drawn(name: str, arguments: dict, language: str = "es") -> dict:
    plan = turn_as(ctx_for(language=language), call(name, arguments))
    assert plan["confirm"] is not None, plan["append"]
    return plan["confirm"]


def attaching(name: str, content: bytes) -> dict:
    file = {"type": "input_file", "filename": name, "mime_type": "application/pdf", "data": base64.b64encode(content).decode()}
    return {"role": "user", "content": [{"type": "text", "text": "guárdame esto"}, file]}


def with_attached(name: str, arguments: dict, content: bytes = PDF) -> tuple[dict, dict]:
    """The card of the write ``name`` given the file attached in the chat, and the turn after the person's yes."""
    pending = call(name, {"name": "luz.pdf", "content_base64": "luz.pdf", **arguments})
    messages = [attaching("luz.pdf", content), asked(pending)]
    person = ctx_for(language="es")
    plan = turn(person, messages, [pending])
    assert plan["confirm"] is not None, plan["append"]
    return plan["confirm"], said_yes(person, messages, plan)


@pytest.mark.parametrize("name", OPENED)
def test_what_a_screen_does_is_a_tool_that_says_what_it_does(name):
    assert assistant.tools.is_tool(get(name))
    assert len(shared.description(get(name))) > 60


def test_only_the_owner_and_the_administrator_are_offered_the_bank():
    offered = {op.name for op in assistant.tools.catalog(ctx_for("hub_admin")).values()}
    manager = {op.name for op in assistant.tools.catalog(ctx_for("hub_manager")).values()}
    bank = {name for name in OPENED if name.startswith(("expense.charge.", "expense.statement."))}
    assert bank <= offered
    assert not bank & manager


@pytest.mark.parametrize("name", OF_ONE_CHARGE)
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_change_of_a_charge_says_which_charge_by_its_words_its_day_and_its_amount(name, language):
    card = drawn(name, {"id": str(make_charge().pk)}, language)
    assert said(card) == {{"es": "Cargo del banco", "en": "Bank charge"}[language]: CHARGE[language]}


def test_a_charge_without_a_description_is_said_by_who_was_paid():
    charge = make_charge(description="", details="GESTORIA RUIZ")
    card = drawn("expense.charge.unmatch", {"id": str(charge.pk)})
    assert said(card)["Cargo del banco"].startswith("GESTORIA RUIZ · ")


@pytest.mark.parametrize("name", OF_ONE_CHARGE)
def test_a_charge_that_is_gone_draws_no_card(name):
    no_card_but_the_model_hears(turn_as(ctx_for(), call(name, {"id": GONE})), "not_found")


def test_marking_and_letting_go_do_it_with_the_persons_yes():
    charge = make_charge(expense=ready_to_confirm())
    yes_to_its_card(ctx_for(), "expense.charge.unmatch", {"id": str(charge.pk)})
    charge.refresh_from_db()
    assert charge.expense is None
    yes_to_its_card(ctx_for(), "expense.charge.mark_not_needed", {"id": str(charge.pk)})
    charge.refresh_from_db()
    assert charge.no_invoice_needed is True


def test_linking_a_charge_says_the_charge_and_the_expense():
    expense = ready_to_confirm(supplier_name="Cloud Hosting LLC", total=5)
    charge = make_charge()
    arguments = {"id": str(charge.pk), "expense_id": str(expense.pk)}
    assert said(drawn("expense.charge.link", arguments)) == {"Cargo del banco": CHARGE["es"], "Gasto": "Cloud Hosting LLC"}
    yes_to_its_card(ctx_for(), "expense.charge.link", arguments)
    charge.refresh_from_db()
    assert charge.expense_id == expense.pk


def test_linking_an_expense_that_goes_with_another_charge_draws_no_card():
    taken = ready_to_confirm()
    make_charge(expense=taken)
    free = make_charge(description="OTRO")
    arguments = {"id": str(free.pk), "expense_id": str(taken.pk)}
    no_card_but_the_model_hears(turn_as(ctx_for(), call("expense.charge.link", arguments)), "expense.invoice_taken")
    no_card_but_the_model_hears(
        turn_as(ctx_for(), call("expense.charge.link", {**arguments, "expense_id": GONE})), "not_found"
    )


def test_deleting_a_statement_asks_to_type_and_says_its_file_and_how_many_charges_go_with_it():
    statement = make_statement()
    make_charge(statement=statement)
    make_charge(statement=statement, description="OTRO")
    card = drawn("expense.statement.delete", {"id": str(statement.pk)})
    assert card["confirm_word"] == "CONFIRMAR"
    assert said(card) == {"Extracto del banco": "october.csv"}
    assert [(row["label"], row["value"]) for row in card["preview"]] == [("Cargos que se borran", 2)]
    no_card_but_the_model_hears(turn_as(ctx_for(), call("expense.statement.delete", {"id": GONE})), "not_found")


def test_importing_charges_says_each_of_them_and_keeps_them():
    from apps.expense.models import BankCharge

    rows = [{"date": "2026-10-15", "description": "RECIBO LUZ", "amount": 4500}]
    arguments = {"name": "octubre", "rows": rows}
    card = drawn("expense.statement.import", arguments)
    assert said(card)["Cargos del banco"] == ["RECIBO LUZ · 15 oct 2026 · 45,00\xa0€"]
    yes_to_its_card(ctx_for(), "expense.statement.import", arguments)
    assert list(BankCharge.objects.values_list("description", "amount")) == [("RECIBO LUZ", 4500)]


def test_an_attached_document_becomes_an_expense_and_its_card_says_the_file():
    from apps.expense.models import Expense

    card, done = with_attached("expense.expense.upload", {})
    assert set(said(card).values()) == {"luz.pdf"}
    assert [(row["name"], row["outcome"]) for row in done["executed"]] == [("expense.expense.upload", "ok")]
    expense = Expense.objects.get()
    assert (expense.file_name, expense.file_type, expense.file_size) == ("luz.pdf", "application/pdf", len(PDF))


def test_an_attached_invoice_is_tied_to_its_charge():
    charge = make_charge()
    card, done = with_attached("expense.charge.upload_invoice", {"id": str(charge.pk)})
    assert said(card)["Cargo del banco"] == CHARGE["es"]
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    charge.refresh_from_db()
    assert charge.expense.file_name == "luz.pdf"


def test_an_attached_statement_is_sent_to_be_read():
    from apps.expense.models import BankStatement

    _card, done = with_attached("expense.statement.upload", {})
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert BankStatement.objects.get().file_name == "luz.pdf"


def test_the_document_of_an_expense_is_handed_in_the_chat_and_never_told_to_the_model():
    expense = ready_to_confirm(file_key="expense/a.png", file_name="scan.png", file_type="image/png")
    keep_file("expense/a.png", PNG)
    plan = turn_as(ctx_for(), call("expense.expense.file", {"id": str(expense.pk)}))
    [ran] = plan["executed"]
    assert ran["file"] == {
        "filename": "2026-03-14 Iberdrola F-2026-12.png",
        "content_type": "image/png",
        "content": base64.b64encode(PNG).decode(),
    }
    assert ran["file"]["content"] not in plan["append"][0]["content"]


def test_a_document_the_store_does_not_give_says_so():
    expense = make_expense(file_key="expense/lost.pdf")
    plan = turn_as(ctx_for(), call("expense.expense.file", {"id": str(expense.pk)}))
    assert plan["executed"][0]["file"] is None
    assert json.loads(plan["append"][0]["content"])["error"]["code"] == "base.file_store_unavailable"


def test_only_a_reading_that_waiting_may_mend_is_done_again():
    busy = make_expense(supplier_name="Iberdrola", reading_failure="unavailable")
    assert said(drawn("expense.reading.retry", {"id": str(busy.pk)})) == {"Gasto": "Iberdrola"}
    read = ready_to_confirm()
    no_card_but_the_model_hears(
        turn_as(ctx_for(), call("expense.reading.retry", {"id": str(read.pk)})), "expense.not_read_again"
    )


def test_the_model_reads_the_state_of_a_charge_in_the_words_of_its_screen():
    make_charge(date=dt.date(2026, 10, 1))
    plan = turn_as(ctx_for(language="es"), call("expense.charge.list", {"status": "missing"}))
    heard = plan["append"][0]["content"]
    assert "RECIBO IBERDROLA CLIENTES" in heard
    assert "Sin factura" in heard


@pytest.mark.parametrize(("name", "path"), [("expense.expense.file", "preview"), ("expense.folder.list", "files[].preview")])
def test_the_model_reads_the_kind_of_a_document_in_the_words_of_the_files_screen(name, path):
    op = get(name)
    [kind] = [closed for closed in closed_lists(op) if closed.path == path]
    with translation.override("es"):
        named = {code: shared.screen_name(op, kind.name, kind.mark, code) for code in kind.values}
        assert named == {code: str(label) for code, label in SCREEN_LISTS["file_preview"]}
        assert named["table"] == "Hoja de cálculo"
