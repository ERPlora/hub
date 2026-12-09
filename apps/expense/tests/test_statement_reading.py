"""A bank statement in PDF or a photo (EXPENSE-F25): uploaded, it waits «Reading» and the worker reads it with the
assistant, never in the request; only its charges are kept, the file goes once read, and an answer cut short keeps
nothing and says so. A busy assistant is asked again, up to three times."""

import base64
import datetime as dt
import json

import pytest
from django.core.files.storage import storages
from django.utils import timezone
from live.errors import Conflict, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import CHAT, HUB_DB, PDF, PNG, QUOTA, A, as_system, ctx_for, make_expense, run
from base.operations import hub_id
from base.storage import hub_prefix

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files", "no_pauses")]

MOVEMENTS = [
    {"date": "2026-10-03", "description": "RECIBO IBERDROLA CLIENTES", "amount": -121.0},
    {"date": "2026-10-15", "description": "TRANSFERENCIA RECIBIDA", "amount": 500.0},
    {"date": "2026-10-20", "description": "COMISION MANTENIMIENTO", "amount": -9.0},
]


def reply(gateway, arguments: str) -> None:
    call = {"type": "function_call", "call_id": "c1", "name": "record_bank_movements", "arguments": arguments}
    gateway.reply(CHAT, json={"output": [call], "continuation": "t", "quota": QUOTA})


def uploaded(worker, content: bytes = PDF, name: str = "october.pdf"):
    data = {"name": name, "content_base64": base64.b64encode(content).decode()}
    return worker.request("expense.statement.upload", data)


def statement_of(answer):
    from apps.expense.models import BankStatement

    return BankStatement.objects.get(pk=answer.statement.id)


def kept(key: str) -> bool:
    return storages["hub_files"].exists(f"{hub_prefix(hub_id(A))}/{key}")


def names() -> list[str]:
    return list(OutboxEvent.objects.order_by("id").values_list("name", flat=True))


def test_uploading_a_pdf_leaves_it_reading_and_keeps_its_file(worker):
    answer = uploaded(worker)
    statement = statement_of(answer)
    assert (answer.existing, answer.statement.status) == (False, "reading")
    assert (statement.file_name, statement.file_type) == ("october.pdf", "application/pdf")
    assert kept(statement.file_key)
    assert names() == ["expense.statement.uploaded"]


def test_the_same_file_again_gives_the_statement_it_already_is(worker):
    first = uploaded(worker)
    again = uploaded(worker, name="other name.pdf")
    assert (again.existing, again.statement.id) == (True, first.statement.id)


def test_a_file_that_is_not_a_pdf_or_an_image_is_refused(worker):
    with pytest.raises(Conflict) as refused:
        uploaded(worker, b"Fecha;Concepto;Importe\n", "october.csv")
    assert refused.value.code == "expense.statement_unsupported"


def test_only_who_manages_the_bank_uploads_a_statement():
    with pytest.raises(PermissionDenied):
        run("expense.statement.upload", {"name": "october.pdf", "content_base64": base64.b64encode(PDF).decode()}, ctx_for("hub_manager"))


def test_the_worker_reads_it_and_keeps_only_its_charges(gateway, worker):
    from apps.expense.models import BankCharge

    expense = make_expense(total=12100, issue_date=dt.date(2026, 10, 1))
    reply(gateway, json.dumps({"movements": MOVEMENTS}))
    answer = uploaded(worker, PNG, "october.png")
    worker()
    [seen] = gateway.sent(CHAT)
    assert (seen.body["tool_choice"], [tool["name"] for tool in seen.body["tools"]]) == ("record_bank_movements", ["record_bank_movements"])
    statement = statement_of(answer)
    assert (statement.status, statement.reading_failure, statement.charges_read) == ("read", "", 2)
    assert (statement.period_from, statement.period_to) == (dt.date(2026, 10, 3), dt.date(2026, 10, 20))
    assert sorted(BankCharge.objects.values_list("description", "amount", "expense")) == [
        ("COMISION MANTENIMIENTO", 900, None),
        ("RECIBO IBERDROLA CLIENTES", 12100, expense.pk),
    ]
    assert not kept(statement.file_key)
    assert "expense.statement.read" in names()


def test_an_answer_cut_short_keeps_nothing_and_says_so(gateway, worker):
    from apps.expense.models import BankCharge

    reply(gateway, '{"movements": [{"date": "2026-10-03", "description": "RECIBO", "amount": -1')
    answer = uploaded(worker)
    worker()
    statement = statement_of(answer)
    assert (statement.status, statement.reading_failure) == ("not_read", "cut")
    assert not BankCharge.objects.exists()


def test_a_statement_without_charges_is_said_so(gateway, worker):
    reply(gateway, json.dumps({"movements": [MOVEMENTS[1]]}))
    answer = uploaded(worker)
    worker()
    assert (statement_of(answer).status, statement_of(answer).reading_failure) == ("not_read", "empty")


def test_the_months_messages_used_up_leave_it_not_read(gateway, worker):
    gateway.reply(CHAT, status=429, json={"error": {"code": "assistant.quota_exceeded", "message": "No", "retriable": False}})
    answer = uploaded(worker)
    worker()
    assert (statement_of(answer).status, statement_of(answer).reading_failure) == ("not_read", "quota")


def busy(gateway) -> None:
    for _ in range(3):
        gateway.reply(CHAT, status=502, json={"error": {"code": "assistant.provider_unavailable", "retriable": True}})


def test_a_busy_assistant_is_asked_again_up_to_three_times(gateway, worker):
    from apps.expense.models import BankStatement

    busy(gateway)
    answer = uploaded(worker)
    worker()
    assert (statement_of(answer).status, statement_of(answer).reading_attempts) == ("reading", 1)
    for _ in range(2):
        busy(gateway)
        BankStatement.objects.filter(pk=answer.statement.id).update(resume_at=timezone.now() - dt.timedelta(seconds=1))
        worker.request("expense.reading.resume_due", {}, as_system())
    assert (statement_of(answer).status, statement_of(answer).reading_failure) == ("not_read", "unavailable")


def test_the_next_reading_due_counts_the_statements(worker):
    answer = uploaded(worker)
    due = run("expense.reading.next_resume", {}, as_system())
    assert due.at == statement_of(answer).resume_at


def test_the_statements_list_says_how_each_was_read(worker):
    uploaded(worker)
    [row] = run("expense.statement.list", {}).rows
    assert (row.status, row.reading_failure) == ("reading", "")


def test_deleting_a_statement_being_read_takes_its_file(worker):
    answer = uploaded(worker)
    key = statement_of(answer).file_key
    worker.request("expense.statement.delete", {"id": str(answer.statement.id)})
    assert not kept(key)
