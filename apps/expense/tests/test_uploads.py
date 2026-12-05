"""Uploading a document makes an expense «Reading» at once, with its event in the outbox, and keeps the file once; the
same file again gives the expense it already is. Discarding takes an unconfirmed expense and its document away."""

import base64
import hashlib

import pytest
from django.core.files.storage import storages
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, PDF, PNG, A, ctx_for, make_expense, run, upload
from base.operations import hub_id
from base.storage import hub_prefix
from base.tenancy.context import current_alias, use_hub

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files")]


def outbox():
    return list(OutboxEvent.objects.values_list("name", "payload"))


def kept(relative: str) -> bool:
    return storages["hub_files"].exists(f"{hub_prefix(hub_id(A))}/{relative}")


def test_uploading_makes_an_expense_being_read_and_keeps_the_file():
    from apps.expense.models import Expense

    answer = upload(PDF, "march.pdf")
    expense = Expense.objects.get()
    assert answer.existing is False
    assert (answer.expense.id, answer.expense.status) == (expense.id, "reading")
    assert (expense.file_name, expense.file_type, expense.file_size) == ("march.pdf", "application/pdf", len(PDF))
    assert expense.file_key == f"expense/{hashlib.sha256(PDF).hexdigest()}.pdf"
    assert expense.resume_at is not None
    assert kept(expense.file_key)
    assert outbox() == [("expense.expense.uploaded", {"id": str(expense.id)})]


def test_the_same_file_again_gives_the_expense_it_already_is_and_reads_nothing():
    from apps.expense.models import Expense

    first = upload(PDF, "march.pdf")
    again = upload(PDF, "another name.pdf")
    assert (again.existing, again.expense.id) == (True, first.expense.id)
    assert Expense.objects.count() == 1
    assert len(outbox()) == 1


def test_two_different_files_with_the_same_name_are_two_expenses():
    from apps.expense.models import Expense

    upload(PDF, "invoice.pdf")
    upload(PNG, "invoice.pdf")
    assert sorted(Expense.objects.values_list("file_type", flat=True)) == ["application/pdf", "image/png"]


def test_a_file_past_25_mb_is_refused_and_nothing_is_kept(monkeypatch):
    from apps.expense.models import Expense
    from base.files import create

    monkeypatch.setattr(create, "MAX_FILE_BYTES", len(PDF) - 1)
    with pytest.raises(InvalidPayload) as refused:
        upload(PDF)
    assert refused.value.code == "base.file_too_large"
    assert not Expense.objects.exists()


def test_a_file_past_the_plans_space_is_refused(monkeypatch):
    from apps.expense.models import Expense
    from base.queries import files

    monkeypatch.setattr(files, "space_limit", lambda ctx: 1)
    with pytest.raises(Conflict) as refused:
        upload(PDF)
    assert refused.value.code == "base.file_no_space"
    assert not Expense.objects.exists()


def test_a_file_that_did_not_arrive_whole_is_refused():
    with pytest.raises(InvalidPayload) as refused:
        run("expense.expense.upload", {"name": "a.pdf", "content_base64": "not base64!"})
    assert refused.value.code == "base.file_not_base64"


def test_only_who_manages_the_expenses_uploads():
    with pytest.raises(PermissionDenied):
        upload(PDF, ctx=ctx_for("hub_accountant"))


def test_what_business_a_uploads_business_b_never_sees(hub_b):
    from apps.expense.tests.conftest import B

    upload(PDF)
    with use_hub(hub_b):
        assert run("expense.expense.list", {}, ctx_for(scope=B)).total == 0


def test_discarding_takes_the_expense_and_its_document(django_capture_on_commit_callbacks):
    from apps.expense.models import Expense

    expense = upload(PDF).expense
    key = Expense.objects.get().file_key
    OutboxEvent.objects.all().delete()
    with django_capture_on_commit_callbacks(using=current_alias(), execute=True):
        assert run("expense.expense.discard", {"id": str(expense.id)}).id == expense.id
    assert not Expense.objects.exists()
    assert not kept(key)
    assert outbox() == [("expense.expense.discarded", {"id": str(expense.id)})]


def test_a_confirmed_expense_is_never_discarded():
    expense = make_expense(status="confirmed")
    with pytest.raises(Conflict) as refused:
        run("expense.expense.discard", {"id": str(expense.id)})
    assert refused.value.code == "expense.already_confirmed"


def test_an_expense_being_read_may_be_discarded():
    from apps.expense.models import Expense

    expense = make_expense(status="reading")
    run("expense.expense.discard", {"id": str(expense.id)})
    assert not Expense.objects.exists()


def test_the_upload_takes_the_file_in_base64():
    from apps.expense.models import Expense

    run("expense.expense.upload", {"name": "a.png", "content_base64": base64.b64encode(PNG).decode()})
    assert Expense.objects.get().file_key.endswith(".png")
