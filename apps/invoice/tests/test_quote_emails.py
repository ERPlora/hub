"""Emailing a quote (INVOICE-F34): the same delivery as an invoice's, after the COMMIT and told as it ended, with the
quote's PDF and its own words. A draft becomes pending once its email is asked for; any other quote stays as it was."""

import base64
import dataclasses
import datetime as dt
from types import SimpleNamespace

import pytest
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from apps.invoice import events
from apps.invoice.models import Invoice, InvoiceEmail
from apps.invoice.services import emails as service
from apps.invoice.tests.conftest import A, B, HUB_DB, ctx_for, deliver, run
from apps.invoice.tests.emailed import ANA, OWNER, key, mail_server_fails, owner
from apps.invoice.tests.manual import manual
from apps.invoice.tests.printed import text, words
from apps.invoice.tests.quoted import make_quote, stored
from base.models import Hub
from base.tenancy.context import current_alias, use_hub
from base.throttle import RateLimited

__all__ = ["owner"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner")]

SEND = "invoice.quote_email.send"
LIST = "invoice.quote_email.list"


@pytest.fixture
def send(django_capture_on_commit_callbacks):
    """``send(quote, ctx, **more)``: the email of that quote, asked for and, after the COMMIT, delivered."""

    def ask(quote, ctx=None, **more):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run(SEND, {"number": quote.number, **more}, ctx)

    return ask


def asked(quote, ctx=None, **more):
    return run(SEND, {"number": quote.number, **more}, ctx)


def emails(quote, ctx=None):
    return run(LIST, {"number": quote.number}, ctx)


def kept(out) -> InvoiceEmail:
    return InvoiceEmail.objects.get(pk=out.id)


def only_mail():
    [message] = mail.outbox
    return message


def attached_words(message):
    [(name, content, kind)] = [tuple(attachment) for attachment in message.attachments]
    return name, kind, words(text(SimpleNamespace(content_base64=base64.b64encode(content).decode())))


def events_of(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("id")]


def test_the_customer_gets_the_quote_with_its_pdf_and_replies_to_the_business(send, settings):
    settings.DEFAULT_FROM_EMAIL = "ERPlora <noreply@erplora.com>"
    quote = make_quote()
    out = send(quote, to=ANA)
    message = only_mail()
    assert (message.from_email, message.to, message.reply_to) == ("ERPlora <noreply@erplora.com>", [ANA], [OWNER])
    name, kind, said = attached_words(message)
    downloaded = run("invoice.quote.pdf", {"number": quote.number})
    assert (name, kind, said) == (f"{quote.number}.pdf", "application/pdf", words(text(downloaded)))
    email = kept(out)
    assert (email.status, email.quote_id, email.invoice_id, email.to_address) == ("sent", quote.id, None, ANA)


def test_it_says_quote_its_validity_and_its_total_in_the_language_of_the_business(send):
    Hub.objects.filter(slug=A.key).update(language="es", name="Reformas Lema SL")
    quote = make_quote(valid_until="2999-12-31")
    send(quote, ctx_for(language="en"), to=ANA)
    message = only_mail()
    assert message.subject == f"Presupuesto {quote.number} de Reformas Lema SL"
    for said in ("Hola, Reformas Lema:", f"Presupuesto {quote.number}", "Válido hasta: 31/12/2999", "Total: 968,00"):
        assert said in message.body, said
    assert "factura" not in message.body.casefold()


def test_the_list_proposes_the_email_of_the_customers_card_and_says_whom_it_went_to(customer, send):
    card = customer("Reformas Lema", email="lema@cliente.example")
    quote = make_quote(customer_name="", customer_id=str(card.id))
    assert emails(quote).customer_email == "lema@cliente.example"
    out = send(quote, to=ANA)
    assert (kept(out).to_address, only_mail().to) == (ANA, [ANA])
    [row] = emails(quote).emails
    assert (row.id, row.to, row.status) == (out.id, ANA, "sent")


def test_without_an_address_anywhere_it_asks_for_one_in_the_words_of_a_quote():
    with pytest.raises(InvalidPayload) as refused:
        asked(make_quote(), ctx_for(language="es"))
    assert refused.value.fields == {"to": "Escribe el correo al que enviar el presupuesto."}
    assert InvoiceEmail.objects.count() == 0


def test_the_same_request_twice_sends_once_and_its_key_is_of_that_quote_only(send):
    quote, attempt = make_quote(), key()
    first = send(quote, to=ANA, attempt_key=attempt)
    assert send(quote, to=ANA, attempt_key=attempt).id == first.id
    assert len(mail.outbox) == 1
    with pytest.raises(Conflict) as refused:
        send(make_quote(), to=ANA, attempt_key=attempt)
    assert refused.value.code == "invoice.email_key_reused"


def test_it_tells_the_request_and_the_end_by_the_quotes_own_events(send):
    quote = make_quote()
    out = send(quote, to=ANA)
    payload = {"id": str(out.id), "quote_id": str(quote.id), "number": quote.number}
    assert events_of(events.QUOTE_EMAIL_REQUESTED) == [payload]
    assert events_of(events.QUOTE_EMAIL_SENT) == [payload]
    assert events_of(events.EMAIL_REQUESTED) == []


def test_a_mail_that_does_not_leave_is_told_and_never_counts_as_sent(monkeypatch, send):
    mail_server_fails(monkeypatch)
    quote = make_quote()
    out = send(quote, to=ANA)
    [row] = emails(quote).emails
    assert (kept(out).status, row.reason) == ("failed", "The email could not be sent right now. Try again in a few minutes.")
    assert events_of(events.QUOTE_EMAIL_FAILED) == [{"id": str(out.id), "quote_id": str(quote.id), "number": quote.number}]


def test_the_emails_of_invoices_and_of_quotes_count_together_against_the_hourly_limit(monkeypatch, send):
    monkeypatch.setattr(service, "EMAILS_PER_HOUR", 1)
    run("invoice.email.send", {"invoice_id": str(manual().id), "to": ANA})
    with pytest.raises(RateLimited):
        send(make_quote(), to=ANA)


def test_one_nobody_took_goes_out_when_the_worker_resumes(django_capture_on_commit_callbacks):
    out = asked(make_quote(), to=ANA)
    InvoiceEmail.objects.filter(pk=out.id).update(status_at=timezone.now() - dt.timedelta(minutes=5))
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert run("invoice.email.resume", {}, system_context(A)).resumed == 1
    assert (len(mail.outbox), kept(out).status) == (1, "sent")


def test_an_erased_customer_leaves_no_address_on_the_emails_of_their_quotes(customer, send):
    card = customer("Reformas Lema", email=ANA)
    out = send(make_quote(customer_name="", customer_id=str(card.id)), to=ANA)
    run("customer.customer.erase", {"id": str(card.id), "reason": "They asked for it"})
    deliver("customer.customer.erased")
    assert (kept(out).to_address, kept(out).status) == ("", "sent")


def test_emailing_a_draft_makes_it_pending_and_tells_it_sent_once(send):
    quote, attempt = make_quote(), key()
    clerk = ctx_for(actor="clerk")
    send(quote, clerk, to=ANA, attempt_key=attempt)
    send(quote, clerk, to=ANA, attempt_key=attempt)
    assert (stored(quote).status, stored(quote).updated_by, Invoice.objects.count()) == ("pending", "clerk", 0)
    assert events_of(events.QUOTE_SENT) == [{"quote_id": str(quote.id), "number": quote.number}]


@pytest.mark.parametrize("before", ["invoice.quote.mark_sent", "invoice.quote.accept", "invoice.quote.reject"])
def test_a_quote_that_is_no_longer_a_draft_stays_as_it_was(send, before):
    quote = make_quote()
    run(before, {"number": quote.number})
    kept_as, told = stored(quote), events_of(events.QUOTE_SENT)
    send(quote, to=ANA)
    assert (stored(quote).updated_at, stored(quote).status) == (kept_as.updated_at, kept_as.status)
    assert (len(mail.outbox), events_of(events.QUOTE_SENT)) == (1, told)


def test_a_demo_sends_nothing():
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    quote = make_quote()
    with pytest.raises(Conflict) as refused:
        asked(quote, to=ANA)
    assert (refused.value.code, InvoiceEmail.objects.count()) == ("invoice.email_demo", 0)
    assert (stored(quote).status, events_of(events.QUOTE_SENT)) == ("draft", [])


def test_whoever_makes_quotes_sends_them_and_whoever_sees_them_reads_their_emails():
    quote = make_quote()
    admin = ctx_for()
    with pytest.raises(PermissionDenied):
        asked(quote, dataclasses.replace(admin, permissions=admin.permissions - {"invoice.add_quote"}), to=ANA)
    with pytest.raises(PermissionDenied):
        emails(quote, dataclasses.replace(admin, permissions=admin.permissions - {"invoice.view_quote"}))


def test_another_business_never_sees_them(hub_b, send):
    quote = make_quote()
    send(quote, to=ANA)
    with use_hub(hub_b), pytest.raises(NotFound):
        emails(quote, ctx_for(scope=B))


def test_the_assistant_asks_before_sending_and_no_automation_sends_alone():
    spec = get(SEND).ai_spec()
    assert (spec.risk, spec.preview["operation"]) == ("high", LIST)
    assert get(SEND).expose_api and get(LIST).expose_api
