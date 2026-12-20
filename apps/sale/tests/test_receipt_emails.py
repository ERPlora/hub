"""Emailing a sale's receipt from its window (SALE-F45): the request is kept in a short transaction, the receipt's PDF is
printed and handed to the mail server after its COMMIT, as ERPlora with the replies to the business, and how it ended
is kept in another short one. The sale does not change."""

import base64
import dataclasses
import smtplib
from types import SimpleNamespace

import pytest
from django.core import mail
from django.utils import translation
from live import pdf
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import atomic, get
from pydantic import ValidationError

from apps.invoice.services import emails as invoice_emails
from apps.invoice.tests.emailed import ANA, OWNER, mail_server_fails, owned
from apps.invoice.tests.printed import text, unreadable_records, words
from apps.sale import events
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.models.sales import Sale
from apps.sale.services import receipt_emails as service
from apps.sale.tests.conftest import HUB_DB, A, B, ctx_for, run
from apps.sale.tests.test_receipt_pdf import bar, charge, pdf as receipt_pdf
from base import outbound
from base.business import money_text
from base.models import Hub
from base.tenancy.context import current_alias, use_hub
from base.throttle import RateLimited

__all__ = ["bar"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("bar", "owner")]

SEND = "sale.email.send"


@pytest.fixture
def owner(in_business_a):
    owned()


@pytest.fixture
def send(django_capture_on_commit_callbacks):
    """``send(sale, ctx, **more)``: the receipt's email, asked for and, after the COMMIT, delivered."""

    def ask(sale, ctx=None, **more):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return asked(sale, ctx, **more)

    return ask


def asked(sale, ctx=None, **more):
    """Asked for, with its COMMIT still to come."""
    return run(SEND, {"sale_id": str(sale.id), "to": ANA, **more}, ctx)


def kept(out) -> ReceiptEmail:
    return ReceiptEmail.objects.get(pk=out.id)


def only_mail():
    """The one mail that left."""
    assert len(mail.outbox) == 1, [message.subject for message in mail.outbox]
    return mail.outbox[0]


def attached(message) -> tuple[str, bytes, str]:
    """The name, the bytes and the type of the one file of ``message``."""
    assert len(message.attachments) == 1
    return tuple(message.attachments[0])


def as_answer(content: bytes):
    """The attached PDF as the helpers that read an answer of the server open it."""
    return SimpleNamespace(content_base64=base64.b64encode(content).decode())


def events_of(name: str) -> list[dict]:
    """The payloads of the events ``name`` in the outbox, in their order."""
    return list(OutboxEvent.objects.filter(name=name).order_by("id").values_list("payload", flat=True))


def business(**values) -> None:
    """The business of the tests, as erplora.com's photo leaves it."""
    Hub.objects.filter(slug=A.key).update(**values)


# What leaves


def test_the_customer_gets_the_receipt_as_a_pdf_and_replies_to_the_business(send, settings):
    settings.DEFAULT_FROM_EMAIL = "ERPlora <noreply@erplora.com>"
    sale = charge()
    out = send(sale)
    message = only_mail()
    assert (message.from_email, message.to, message.reply_to) == ("ERPlora <noreply@erplora.com>", [ANA], [OWNER])
    name, content, kind = attached(message)
    downloaded = receipt_pdf(sale)
    assert (name, kind) == (downloaded.filename, "application/pdf")
    assert words(text(as_answer(content))) == words(text(downloaded))
    assert (kept(out).status, kept(out).to_address, kept(out).requested_by) == ("sent", ANA, "tester")


def test_it_names_the_receipt_its_total_and_the_business(send):
    business(name="Bar Ana")
    sale = charge()
    send(sale)
    message = only_mail()
    number = receipt_pdf(sale).filename.removesuffix(".pdf")
    assert message.subject == f"Receipt {number} from Bar Ana"
    assert number in message.body and money_text(sale.total, sale.currency) in message.body
    assert message.body.rstrip().endswith("Bar Ana")


def test_a_full_invoice_is_sent_as_one(send):
    sale = charge("sale-email-invoice", document_type="invoice", customer_name="Javier Gomez Ruiz",
                  customer_tax_id="76543210S", customer_address="Calle Real 2")
    send(sale)
    assert only_mail().subject.startswith("Invoice ")
    assert "Javier Gomez Ruiz" in only_mail().body


def test_it_is_written_in_the_language_of_the_business_whoever_sends_it(send):
    business(language="es", name="Bar Ana")
    sale = charge()
    send(sale)
    message = only_mail()
    assert message.subject.startswith("Tique ") and message.subject.endswith(" de Bar Ana")
    assert "Adjuntamos en PDF este documento:" in message.body
    assert "tique:" in words(text(as_answer(attached(message)[1])))


def test_from_the_till_right_after_charging_it_is_the_original_and_from_sales_a_copy(send):
    sale = charge()
    send(sale, duplicate=False)
    send(sale)
    original, copy = (words(text(as_answer(attached(message)[1]))) for message in mail.outbox)
    assert ("duplicate" in original, "duplicate" in copy) == (False, True)


def test_nothing_is_printed_nor_sent_until_the_request_is_committed(monkeypatch):
    sale = charge()
    monkeypatch.setattr(pdf, "render_pdf", lambda html, **_: pytest.fail("printed inside the transaction"))
    out = asked(sale)
    assert (out.status, mail.outbox) == ("queued", [])


def test_a_request_that_rolls_back_sends_nothing(django_capture_on_commit_callbacks):
    sale = charge()
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()) as left:
        with pytest.raises(RuntimeError), atomic():
            asked(sale)
            raise RuntimeError
    assert (left, mail.outbox, ReceiptEmail.objects.count()) == ([], [], 0)


def test_the_sale_stays_as_it_was(send):
    sale = charge()
    before = run("sale.sale.get", {"sale_id": str(sale.id)}).model_dump()
    send(sale)
    assert run("sale.sale.get", {"sale_id": str(sale.id)}).model_dump() == before


# The address


@pytest.mark.parametrize("to", [None, "", "   ", "ana", "ana@", "ana@example.com, luis@example.com", "a@b.es\nBcc: x@y.es"])
def test_what_is_no_address_is_refused_in_its_field(to):
    with pytest.raises(ValidationError) as refused:
        asked(charge(), to=to)
    assert [error["loc"][-1] for error in refused.value.errors()] == ["to"]
    assert ReceiptEmail.objects.count() == 0


def test_it_is_sent_again_as_often_as_asked_each_one_kept(send):
    sale = charge()
    send(sale)
    send(sale, to="luis@example.com")
    assert [message.to for message in mail.outbox] == [[ANA], ["luis@example.com"]]
    assert ReceiptEmail.objects.filter(sale_id=sale.id, status="sent").count() == 2


def test_the_same_request_twice_sends_once(send):
    sale = charge()
    first = send(sale, attempt_key="receipt-email-0001")
    second = send(sale, attempt_key="receipt-email-0001")
    assert (second.id, len(mail.outbox), ReceiptEmail.objects.count()) == (first.id, 1, 1)


def test_a_key_is_of_one_request_only(send):
    send(charge(), attempt_key="receipt-email-0001")
    with pytest.raises(Conflict) as refused:
        asked(charge("sale-pdf-2"), attempt_key="receipt-email-0001")
    assert refused.value.code == "sale.email_key_reused"


# How many an hour


def test_a_business_sends_at_most_so_many_an_hour_and_past_them_nothing_leaves(monkeypatch, send):
    monkeypatch.setattr(service, "EMAILS_PER_HOUR", 2)
    sale = charge()
    send(sale)
    send(sale)
    with pytest.raises(RateLimited) as refused:
        send(sale)
    assert (refused.value.status, refused.value.code) == (429, "base.rate_limited")
    assert (len(mail.outbox), ReceiptEmail.objects.count()) == (2, 2)
    assert str(refused.value) == "This business has sent all the receipts it can send by email in an hour. Try again later."
    with translation.override("es"):
        assert str(service.TOO_MANY) == (
            "Este negocio ya ha enviado todos los tiques que puede enviar por correo en una hora. Inténtalo más tarde."
        )


def test_its_limit_is_as_big_as_the_invoices_and_counted_apart_for_each_business(monkeypatch, send):
    assert service.EMAILS_PER_HOUR == invoice_emails.EMAILS_PER_HOUR
    counted = []
    monkeypatch.setattr(service.throttle, "allow", lambda name, **limit: counted.append((name, limit)) or True)
    send(charge())
    assert counted == [(f"sale.email:{A.key}", {"limit": invoice_emails.EMAILS_PER_HOUR, "window": 3600})]


def test_a_request_asked_again_never_counts_twice_against_the_limit(monkeypatch, send):
    monkeypatch.setattr(service, "EMAILS_PER_HOUR", 1)
    sale = charge()
    first = send(sale, attempt_key="receipt-email-0001")
    assert send(sale, attempt_key="receipt-email-0001").id == first.id
    with pytest.raises(RateLimited):
        send(sale)


# Who sends it


def test_it_asks_the_permission_reprinting_asks():
    assert get(SEND).permission == get("sale.sale.print").permission == "sale.view_sale"
    assert get(SEND).expose_api


def test_who_may_not_see_sales_does_not_send_it():
    seller = ctx_for()
    with pytest.raises(PermissionDenied):
        asked(charge(), dataclasses.replace(seller, permissions=seller.permissions - {"sale.view_sale"}))


def test_an_employee_does_not_send_the_receipt_of_someone_else_s_sale(make_user):
    sale = charge()
    with pytest.raises(NotFound) as gone:
        asked(sale, ctx_for("hub_employee", actor=make_user("ana", role="hub_employee")))
    assert (gone.value.code, ReceiptEmail.objects.count()) == ("sale.sale_not_found", 0)


def test_a_sale_of_another_business_does_not_exist_in_this_one(hub_b, send):
    sale = charge()
    with use_hub(hub_b):
        with pytest.raises(NotFound):
            asked(sale, ctx_for(scope=B))
        assert ReceiptEmail.objects.count() == 0
    send(sale)
    assert kept(ReceiptEmail.objects.get()).status == "sent"


# When it cannot be sent


def test_a_demo_sends_nothing():
    business(is_demo=True)
    with pytest.raises(Conflict) as refused:
        asked(charge())
    assert (refused.value.code, ReceiptEmail.objects.count()) == ("sale.email_demo", 0)


def test_a_business_with_nowhere_to_reply_sends_nothing():
    owned("")
    with pytest.raises(Conflict) as refused:
        asked(charge())
    assert (refused.value.code, ReceiptEmail.objects.count()) == ("sale.email_no_reply", 0)


def test_a_ticket_whose_fiscal_document_is_pending_is_refused_at_once():
    sale = charge()
    Sale.objects.filter(pk=sale.id).update(invoice_status="pending")
    with pytest.raises(Conflict) as refused:
        asked(sale)
    assert (refused.value.code, ReceiptEmail.objects.count()) == ("sale.document_pending", 0)


@pytest.mark.parametrize(
    ("failure", "code"),
    [
        (smtplib.SMTPServerDisconnected("gone"), "sale.email_unavailable"),
        (smtplib.SMTPRecipientsRefused({ANA: (550, b"No such user")}), "sale.email_refused"),
    ],
)
def test_a_mail_that_does_not_leave_is_told_and_never_counts_as_sent(monkeypatch, send, failure, code):
    mail_server_fails(monkeypatch, failure)
    sale = charge()
    out = send(sale)
    email = kept(out)
    assert (email.status, email.sent_at, email.error_code) == ("failed", None, code)
    assert events_of(events.RECEIPT_EMAIL_SENT) == []
    assert events_of(events.RECEIPT_EMAIL_FAILED) == [{"id": str(email.id), "sale_id": str(sale.id), "number": sale.number}]


def test_after_a_failure_it_can_be_sent_again(monkeypatch, send):
    sale = charge()
    with monkeypatch.context() as failing:
        mail_server_fails(failing)
        send(sale)
    send(sale)
    assert sorted(ReceiptEmail.objects.values_list("status", flat=True)) == ["failed", "sent"]


def test_without_its_pdf_nothing_leaves(monkeypatch, send):
    sale = charge()

    def missing(html, **_):
        raise OSError("no pango")

    monkeypatch.setattr(pdf, "render_pdf", missing)
    out = send(sale)
    assert (kept(out).status, kept(out).error_code, mail.outbox) == ("failed", "invoice.pdf_unavailable", [])


def test_a_receipt_whose_record_cannot_be_read_never_leaves_without_its_qr(monkeypatch, send):
    sale = charge()
    unreadable_records(monkeypatch)
    out = send(sale)
    assert (kept(out).status, kept(out).error_code, mail.outbox) == ("failed", "sale.record_unreadable", [])


def test_what_nobody_foresaw_is_also_told_as_not_sent(monkeypatch, send):
    def broken(letter):
        raise RuntimeError("bug")

    monkeypatch.setattr(service.business_mail, "send", broken)
    out = send(charge())
    assert (kept(out).status, kept(out).error_code) == ("failed", "sale.email_unavailable")


def test_the_owner_left_meanwhile_and_there_is_nowhere_to_reply():
    out = asked(charge())
    owned("")
    service.deliver(A, out.id)
    assert (kept(out).status, kept(out).error_code, mail.outbox) == ("failed", "sale.email_no_reply", [])


# One delivery at a time


@pytest.mark.parametrize(("left_at", "mails", "ends"), [("queued", 1, "sent"), ("sending", 0, "sending")])
def test_a_delivery_takes_only_an_email_nobody_took_and_only_once(left_at, mails, ends):
    out = asked(charge())
    ReceiptEmail.objects.filter(pk=out.id).update(status=left_at)
    for _ in range(2):
        service.deliver(A, out.id)
    assert (len(mail.outbox), kept(out).status) == (mails, ends)


def test_no_connection_waits_for_the_mail_server(monkeypatch, send):
    steps: list[str] = []
    monkeypatch.setattr(outbound, "release", lambda: steps.append("connection given back"))
    monkeypatch.setattr(service.business_mail, "send", lambda scope, letter: steps.append(f"mail to {letter.to}"))
    assert kept(send(charge())).status == "sent"
    assert steps == ["connection given back", f"mail to {ANA}"]


def test_only_the_system_takes_and_ends_a_delivery():
    for name in ("sale.email.claim", "sale.email.record", "sale.email.resume", "sale.email.forget_customer"):
        assert not ctx_for("hub_owner").has(get(name).permission), name
        assert not get(name).expose_api, name


# What it tells


def test_it_tells_the_request_and_the_end_without_the_address(send):
    sale = charge()
    out = send(sale)
    payload = {"id": str(out.id), "sale_id": str(sale.id), "number": sale.number}
    assert events_of(events.RECEIPT_EMAIL_REQUESTED) == [payload]
    assert events_of(events.RECEIPT_EMAIL_SENT) == [payload]
    assert ANA not in str(list(OutboxEvent.objects.filter(name__startswith="sale.email").values()))
