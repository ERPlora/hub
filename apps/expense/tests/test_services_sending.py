"""The listing of each period's expenses emailed to the accountant (EXPENSE-F18): made on the 1st after the period
ends, once to each email, delivered after the COMMIT with the replies to the owner, and kept as it ended."""

import datetime as dt
import io
import smtplib

import openpyxl
import pytest
from django.core import mail
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, as_system, make_expense, run
from apps.invoice.tests.emailed import OWNER, mail_server_fails, owned
from base.tenancy.context import current_alias

pytestmark = HUB_DB

MADRID = "Europe/Madrid"
#: Ten past midnight of the 1st of January in Madrid: the fourth quarter of 2026 has just ended.
NEW_YEAR = dt.datetime(2026, 12, 31, 23, 10, tzinfo=dt.UTC)
SINCE = dt.datetime(2026, 11, 2, tzinfo=dt.UTC)
ANA, LUIS = "ana@gestoria.es", "luis@gestoria.es"
SEND = "expense.period_email.send_due"


@pytest.fixture
def sending(at, django_capture_on_commit_callbacks):
    """``sending(moment)``: the scheduled task run as the worker runs it at ``moment``, with what its COMMIT leaves."""

    def tick(moment=NEW_YEAR):
        at((MADRID, moment))
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run(SEND, {}, as_system())

    return tick


def settings(**values):
    from apps.expense.models import Settings

    values = {"send_enabled": True, "send_to": [ANA, LUIS], "sending_since": SINCE, **values}
    return Settings.objects.create(**values)


def emails() -> list[tuple]:
    from apps.expense.models import PeriodEmail

    return list(PeriodEmail.objects.order_by("to_address").values_list("to_address", "status", "failure"))


def told(name: str) -> int:
    return OutboxEvent.objects.filter(name=name).count()


def suppliers_in(message) -> set[str]:
    [(_name, content, _kind)] = message.attachments
    sheet = openpyxl.load_workbook(io.BytesIO(content)).active
    return {cell for row in sheet.iter_rows(values_only=True) for cell in row if isinstance(cell, str)}


def test_each_email_gets_the_listing_of_the_quarters_confirmed_expenses(sending):
    owned(team=(ANA, LUIS))
    settings()
    make_expense(status="confirmed", supplier_name="Iberdrola", issue_date=dt.date(2026, 11, 10), total=12100)
    make_expense(status="confirmed", supplier_name="Makro", issue_date=dt.date(2026, 9, 30), total=5000)
    make_expense(status="to_review", supplier_name="Leroy Merlin", issue_date=dt.date(2026, 11, 12), total=900)
    out = sending()
    assert out.queued == 2
    assert sorted(message.to[0] for message in mail.outbox) == [ANA, LUIS]
    for message in mail.outbox:
        assert message.reply_to == [OWNER]
        assert "4th quarter 2026" in message.subject
        [(name, _content, kind)] = message.attachments
        assert name.endswith(".xlsx")
        assert kind == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        assert "Iberdrola" in suppliers_in(message)
        assert not {"Makro", "Leroy Merlin"} & suppliers_in(message)
    assert emails() == [(ANA, "sent", ""), (LUIS, "sent", "")]
    assert told("expense.period_email.sent") == 2


def test_a_period_goes_once_to_each_email(sending):
    owned(team=(ANA, LUIS))
    settings()
    sending()
    assert sending(NEW_YEAR + dt.timedelta(minutes=5)).queued == 0
    assert len(mail.outbox) == 2


def test_before_its_day_nothing_goes(sending):
    owned(team=(ANA, LUIS))
    settings()
    assert sending(NEW_YEAR - dt.timedelta(minutes=20)).queued == 0
    assert (mail.outbox, emails()) == ([], [])


def test_the_period_that_ended_before_the_sending_started_never_goes(sending):
    owned(team=(ANA, LUIS))
    settings(sending_since=dt.datetime(2027, 1, 2, tzinfo=dt.UTC))
    assert sending(dt.datetime(2027, 1, 3, tzinfo=dt.UTC)).queued == 0
    assert mail.outbox == []


def test_an_email_the_mail_server_refuses_stays_with_its_reason_and_is_not_sent_again(sending, monkeypatch):
    owned(team=(ANA, LUIS))
    settings(send_to=[ANA])
    mail_server_fails(monkeypatch, smtplib.SMTPRecipientsRefused({ANA: (550, b"no such user")}))
    sending()
    assert emails() == [(ANA, "failed", "refused")]
    assert told("expense.period_email.failed") == 1
    sending(NEW_YEAR + dt.timedelta(hours=1))
    assert emails() == [(ANA, "failed", "refused")]


def test_without_an_owners_email_for_the_replies_nothing_leaves(sending):
    settings(send_to=[ANA])
    sending()
    assert (mail.outbox, emails()) == ([], [(ANA, "failed", "no_reply")])


def test_an_email_nobody_took_goes_again_and_one_stuck_sending_is_not_confirmed(sending):
    from apps.expense.models import PeriodEmail

    owned(team=(ANA, LUIS))
    quarter = {"period_from": dt.date(2026, 7, 1), "period_to": dt.date(2026, 9, 30)}
    PeriodEmail.objects.create(**quarter, to_address=ANA, status_at=NEW_YEAR - dt.timedelta(minutes=11))
    PeriodEmail.objects.create(**quarter, to_address=LUIS, status="sending", status_at=NEW_YEAR - dt.timedelta(minutes=31))
    out = sending()
    assert (out.resumed, out.unconfirmed) == (1, 1)
    assert emails() == [(ANA, "sent", ""), (LUIS, "failed", "unconfirmed")]
    assert [message.to for message in mail.outbox] == [[ANA]]


def test_an_email_is_taken_once():
    from apps.expense.models import PeriodEmail

    email = PeriodEmail.objects.create(period_from=dt.date(2026, 7, 1), period_to=dt.date(2026, 9, 30), to_address=ANA)
    assert run("expense.period_email.claim", {"id": str(email.id)}, as_system()).claimed is True
    assert run("expense.period_email.claim", {"id": str(email.id)}, as_system()).claimed is False
