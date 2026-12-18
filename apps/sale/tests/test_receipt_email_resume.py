"""The receipts' emails a stopped process left half-way (SALE-F45): one nobody took goes out; one already being sent is
told as not confirmed and is never sent twice on its own; the worker looks for them only when one is stuck. And a
customer whose personal data is erased leaves no address in the log of their receipts' emails."""

import datetime as dt

import pytest
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.models import OutboxEvent

from apps.invoice.tests.emailed import ANA
from apps.sale import events
from apps.sale.apps import SaleConfig
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.queries.receipt_emails import QUEUED_AT_MOST, SENDING_AT_MOST
from apps.sale.tests.conftest import HUB_DB, A, run
from apps.sale.tests.test_receipt_emails import asked, kept, owner, send
from apps.sale.tests.test_receipt_pdf import bar, charge
from base.tenancy.context import current_alias

__all__ = ["bar", "owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("bar", "owner")]


@pytest.fixture
def resume(django_capture_on_commit_callbacks):
    def sweep():
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run("sale.email.resume", {}, system_context(A))

    return sweep


def left(status: str, minutes: int, sale=None):
    """An email whose delivery stopped at ``status`` that many minutes ago."""
    out = asked(sale or charge())
    ReceiptEmail.objects.filter(pk=out.id).update(status=status, status_at=timezone.now() - dt.timedelta(minutes=minutes))
    return out


def next_resume():
    return run("sale.email.next_resume", {}, system_context(A)).at


def test_one_nobody_took_goes_out(resume):
    out = left("queued", 5)
    assert resume().resumed == 1
    assert (len(mail.outbox), kept(out).status) == (1, "sent")


def test_one_just_asked_for_is_left_to_its_own_delivery(resume):
    out = left("queued", 1)
    assert resume().resumed == 0
    assert (mail.outbox, kept(out).status) == ([], "queued")


def test_one_that_stopped_while_it_was_sent_is_told_as_not_confirmed_and_never_sent_twice(resume):
    out = left("sending", 11)
    assert resume().unconfirmed == 1
    assert (mail.outbox, kept(out).status, kept(out).error_code) == ([], "failed", "sale.email_unconfirmed")
    assert OutboxEvent.objects.filter(name=events.RECEIPT_EMAIL_FAILED).count() == 1
    assert resume().unconfirmed == 0


def test_one_still_being_sent_is_left_alone(resume):
    out = left("sending", 5)
    assert resume().unconfirmed == 0
    assert kept(out).status == "sending"


@pytest.mark.parametrize("status", ["sent", "failed"])
def test_what_already_ended_is_never_touched(resume, status):
    out = left(status, 60)
    resume()
    assert (mail.outbox, kept(out).status) == ([], status)


def test_the_worker_looks_for_them_only_when_one_is_left_stuck_and_at_most_every_five_minutes():
    [task] = [task for task in SaleConfig.scheduled_tasks if task["operation"] == "sale.email.resume"]
    assert (task["cron"], task["catch_up"], task["pending"]) == ("*/5 * * * *", "collapse", "sale.email.next_resume")


def test_with_every_email_ended_there_is_nothing_to_resume(send):
    send(charge())
    assert next_resume() is None


def test_the_first_stuck_one_says_when_to_come():
    queued = kept(left("queued", 0))
    sending = kept(left("sending", 0, charge("sale-pdf-2")))
    assert next_resume() == min(queued.status_at + QUEUED_AT_MOST, sending.status_at + SENDING_AT_MOST)


# A customer whose personal data is erased


def test_an_erased_customer_leaves_no_address_in_the_log_of_their_receipts(customer, send):
    card, other = customer("Ana López", email=ANA), customer("Luis Pérez")
    theirs = send(charge(customer_id=str(card.id)))
    someone_else_s = send(charge("sale-pdf-2", customer_id=str(other.id)), to="luis@example.com")
    assert run("sale.email.forget_customer", {"id": str(card.id)}, system_context(A)).forgotten == 1
    assert (kept(theirs).to_address, kept(theirs).status) == ("", "sent")
    assert kept(someone_else_s).to_address == "luis@example.com"


def test_erasing_a_customer_reaches_the_log_of_their_receipts(customer, send):
    card = customer("Ana López", email=ANA)
    theirs = send(charge(customer_id=str(card.id)))
    run("customer.customer.erase", {"id": str(card.id), "reason": "GDPR request"}, system_context(A))
    [erased] = OutboxEvent.objects.filter(name="customer.customer.erased").values_list("payload", flat=True)
    assert events.react(A, "customer.customer.erased", erased).forgotten == 1
    assert kept(theirs).to_address == ""
