"""Reading a document (EXPENSE-F03, F16): never in the request that uploads it; the worker sends it to the assistant with
the one tool it must answer with, and the expense is left «To review» with what was read, or with why it was not."""

import datetime as dt
import json

import pytest
from django.utils import timezone
from live.models import OutboxEvent

from apps.expense.services.reading import MAX_ATTEMPTS
from apps.expense.tests.conftest import keep_file, CHAT, HUB_DB, PDF, PNG, QUOTA, A, as_system, make_expense, run
from base.tests.fake_gateway import signed

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files", "no_pauses")]

READ = {
    "kind": "invoice",
    "supplier_name": "Iberdrola Clientes",
    "supplier_tax_id": "A95758389",
    "number": "F-2026-12",
    "issue_date": "2026-03-14",
    "vat_breakdown": [{"base": 100, "rate": 21, "tax": 21}],
    "total": 121,
    "category": "supplies",
    "paid": False,
}


def wants(arguments: dict) -> dict:
    call = {"type": "function_call", "call_id": "c1", "name": "record_expense", "arguments": json.dumps(arguments)}
    return {"output": [call], "continuation": "t", "quota": QUOTA}


def uploaded(worker, content=PDF, name="march.pdf"):
    import base64

    data = {"name": name, "content_base64": base64.b64encode(content).decode()}
    return worker.request("expense.expense.upload", data).expense


def expense_of(answer):
    from apps.expense.models import Expense

    return Expense.objects.get(pk=answer.id)


def test_the_upload_answers_at_once_and_the_worker_reads_the_pdf(gateway, worker):
    gateway.reply(CHAT, json=wants(READ))
    answer = uploaded(worker)
    assert (answer.status, gateway.sent(CHAT)) == ("reading", [])
    worker()
    [seen] = gateway.sent(CHAT)
    assert signed(seen)
    assert (seen.body["hub"], seen.body["tool_choice"]) == (A.key, "record_expense")
    assert [tool["name"] for tool in seen.body["tools"]] == ["record_expense"]
    [message] = seen.body["messages"]
    assert message["content"][1]["type"] == "input_file"
    expense = expense_of(answer)
    assert (expense.status, expense.reading_failure, expense.resume_at) == ("to_review", "", None)
    assert (expense.supplier_name, expense.number, expense.issue_date) == ("Iberdrola Clientes", "F-2026-12", dt.date(2026, 3, 14))
    assert (expense.total, expense.paid) == (12100, False)
    assert OutboxEvent.objects.filter(name="expense.expense.read").count() == 1


def test_a_total_with_its_vat_included_read_as_the_base_keeps_the_total_of_the_document(gateway, worker):
    read = {**READ, "total": 605, "vat_breakdown": [{"base": 605, "rate": 21, "tax": 105}]}
    gateway.reply(CHAT, json=wants(read))
    answer = uploaded(worker)
    worker()
    expense = expense_of(answer)
    assert expense.total == 60500
    assert list(expense.tax_lines.values_list("base", "tax")) == [(50000, 10500)]


def test_the_reading_never_takes_back_the_payment_of_an_expense_already_paid(gateway, worker):
    gateway.reply(CHAT, json=wants(READ))
    answer = uploaded(worker)
    expense_of(answer).__class__.objects.filter(pk=answer.id).update(paid=True)
    worker()
    assert expense_of(answer).paid is True


def test_a_document_in_another_currency_keeps_it_and_leaves_its_amounts_to_write(gateway, worker):
    read = {**READ, "currency": "USD", "vat_breakdown": [], "withholding_amount": 1, "total": 10.85}
    gateway.reply(CHAT, json=wants(read))
    answer = uploaded(worker)
    worker()
    expense = expense_of(answer)
    assert (expense.status, expense.document_currency, expense.supplier_name) == ("to_review", "USD", "Iberdrola Clientes")
    assert (expense.total, expense.withholding_amount, expense.tax_lines.count()) == (0, 0, 0)


def test_a_document_in_the_business_currency_is_read_as_always(gateway, worker):
    gateway.reply(CHAT, json=wants({**READ, "currency": "EUR"}))
    answer = uploaded(worker)
    worker()
    expense = expense_of(answer)
    assert (expense.document_currency, expense.total) == ("", 12100)


def test_a_photo_is_sent_smaller_as_an_image(gateway, worker):
    gateway.reply(CHAT, json=wants({"supplier_name": "Kiosk"}))
    uploaded(worker, PNG, "ticket.png")
    worker()
    [seen] = gateway.sent(CHAT)
    assert seen.body["messages"][0]["content"][1]["image_url"]["url"].startswith("data:image/webp;base64,")


@pytest.mark.parametrize(
    ("status", "error", "failure"),
    [
        (429, {"code": "assistant.quota_exceeded", "retriable": False}, "quota"),
        (502, {"code": "assistant.provider_rejected", "retriable": False}, "unreadable"),
        (413, {"code": "payload_too_large", "retriable": False}, "too_large"),
        (503, {"code": "assistant.tool_choice_unsupported", "retriable": False}, "unavailable"),
    ],
)
def test_what_waiting_does_not_mend_leaves_it_to_fill_by_hand_with_its_reason(gateway, worker, status, error, failure):
    gateway.reply(CHAT, status=status, json={"error": {"message": "x", **error}})
    expense = expense_of(uploaded(worker))
    worker()
    expense.refresh_from_db()
    assert (expense.status, expense.reading_failure, expense.supplier_name) == ("to_review", failure, "")


def busy(gateway, times=3):
    for _ in range(times):
        gateway.reply(CHAT, status=502, json={"error": {"code": "assistant.provider_unavailable", "retriable": True}})


def lease_ran_out(expense):
    from apps.expense.models import Expense

    Expense.objects.filter(pk=expense.pk).update(resume_at=timezone.now() - dt.timedelta(seconds=1))


def test_an_assistant_busy_for_a_moment_leaves_the_expense_being_read_for_the_task_to_send_again(gateway, worker):
    busy(gateway)
    expense = expense_of(uploaded(worker))
    worker()
    expense.refresh_from_db()
    assert len(gateway.sent(CHAT)) == 3
    assert (expense.status, expense.reading_failure, expense.reading_attempts) == ("reading", "", 1)
    gateway.reply(CHAT, json=wants(READ))
    lease_ran_out(expense)
    worker.request("expense.reading.resume_due", {}, as_system())
    expense.refresh_from_db()
    assert (expense.status, expense.supplier_name) == ("to_review", "Iberdrola Clientes")


def test_an_assistant_busy_every_time_leaves_it_to_fill_by_hand_after_its_last_try(gateway, worker):
    busy(gateway)
    expense = expense_of(uploaded(worker))
    worker()
    for _ in range(MAX_ATTEMPTS - 1):
        busy(gateway)
        lease_ran_out(expense)
        worker.request("expense.reading.resume_due", {}, as_system())
    expense.refresh_from_db()
    assert (expense.status, expense.reading_failure, expense.reading_attempts) == ("to_review", "unavailable", MAX_ATTEMPTS)


def test_reading_again_by_hand_sends_it_once_more(gateway, worker):
    keep_file("expense/again.pdf")
    expense = make_expense(reading_failure="unavailable", reading_attempts=MAX_ATTEMPTS, file_key="expense/again.pdf")
    gateway.reply(CHAT, json=wants({"supplier_name": "Kiosk"}))
    worker.request("expense.reading.retry", {"id": str(expense.id)})
    expense.refresh_from_db()
    assert (expense.status, expense.reading_failure, expense.supplier_name) == ("to_review", "", "Kiosk")


@pytest.mark.parametrize("failure", ["", "unsupported", "unreadable", "too_large"])
def test_only_a_reading_waiting_may_mend_is_read_again(failure):
    from live.errors import Conflict

    expense = make_expense(reading_failure=failure)
    with pytest.raises(Conflict) as refused:
        run("expense.reading.retry", {"id": str(expense.id)})
    assert refused.value.code == "expense.not_read_again"


def test_an_answer_without_the_form_is_a_document_not_read(gateway, worker):
    gateway.reply(CHAT, json={"output": [{"type": "message", "content": [{"type": "output_text", "text": "?"}]}]})
    expense = expense_of(uploaded(worker))
    worker()
    expense.refresh_from_db()
    assert (expense.status, expense.reading_failure) == ("to_review", "unreadable")


def test_a_file_the_assistant_cannot_read_is_never_sent(gateway, worker):
    expense = expense_of(uploaded(worker, b"PK\x03\x04 a word file", "bill.docx"))
    worker()
    expense.refresh_from_db()
    assert (gateway.sent(CHAT), expense.status, expense.reading_failure) == ([], "to_review", "unsupported")


def test_an_expense_discarded_while_it_was_read_stays_gone(gateway, worker):
    from apps.expense.models import Expense

    gateway.reply(CHAT, json=wants(READ))
    answer = uploaded(worker)
    worker.request("expense.expense.discard", {"id": str(answer.id)})
    worker()
    assert not Expense.objects.exists()


def test_recording_twice_records_once():
    expense = make_expense(status="reading")
    assert run("expense.reading.record", {"id": str(expense.id), "failure": "quota"}, as_system()).count == 1
    assert run("expense.reading.record", {"id": str(expense.id), "proposal": {"number": "F-1"}}, as_system()).count == 0
    expense.refresh_from_db()
    assert (expense.reading_failure, expense.number) == ("quota", "")


def test_a_reading_under_way_is_not_sent_twice(worker, gateway):
    expense = make_expense(status="reading", resume_at=timezone.now() + dt.timedelta(minutes=5))
    assert run("expense.reading.start", {"id": str(expense.id)}, as_system()).count == 0
    assert run("expense.reading.resume_due", {}, as_system()).count == 0


def test_a_reading_whose_lease_ran_out_is_sent_again(gateway, worker):
    gateway.reply(CHAT, json=wants({"supplier_name": "Kiosk"}))
    keep_file("expense/late.pdf")
    expense = make_expense(status="reading", resume_at=timezone.now() - dt.timedelta(minutes=1), file_key="expense/late.pdf")
    assert worker.request("expense.reading.resume_due", {}, as_system()).count == 1
    expense.refresh_from_db()
    assert (expense.status, expense.supplier_name) == ("to_review", "Kiosk")


def test_a_reading_sent_its_last_time_that_never_came_back_is_left_to_fill_by_hand(gateway, worker):
    expense = make_expense(
        status="reading", reading_attempts=MAX_ATTEMPTS, resume_at=timezone.now() - dt.timedelta(minutes=1)
    )
    worker.request("expense.reading.resume_due", {}, as_system())
    expense.refresh_from_db()
    assert (gateway.sent(CHAT), expense.status, expense.reading_failure) == ([], "to_review", "unavailable")
    assert OutboxEvent.objects.filter(name="expense.expense.read").count() == 1
