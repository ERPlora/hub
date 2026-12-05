"""Downloading the PDF an email of an invoice or a quote carried (INVOICE-F43): the very bytes the mail server got, given to
whoever sees the emails of that document, only from the business's own store; and the list of emails says which ones
have a copy and why one has none."""

import base64
import dataclasses
import logging

import pytest
from botocore.exceptions import EndpointConnectionError
from django.core import mail
from django.core.files.storage import storages
from live.errors import NotFound, OperationError, PermissionDenied

from apps.invoice.models import InvoiceEmail
from apps.invoice.tests.conftest import A, B, HUB_DB, ISSUER, ctx_for, run
from apps.invoice.tests.emailed import ANA, emails, mail_server_fails, owned, owner, send
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import WORK, change, make_quote
from apps.invoice.tests.test_email_copies import attached, store_fails
from base.storage import hub_prefix
from base.tenancy.context import current_alias, use_hub
from base.tenancy.tests.hubs import HUB_B_ID
from base.tests.test_images import hub_files

__all__ = ["hub_files", "owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner", "hub_files")]

COPY = "invoice.email.copy"
QUOTE_COPY = "invoice.quote_email.copy"


@pytest.fixture
def send_quote(django_capture_on_commit_callbacks):
    """``send_quote(answer, ctx)``: the email of that quote, asked for and, after the COMMIT, delivered."""

    def ask(answer, ctx=None):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return run("invoice.quote_email.send", {"quote_id": str(answer.id), "to": ANA}, ctx)

    return ask


def copy_of(invoice, email, ctx=None):
    return run(COPY, {"invoice_id": str(invoice.id), "email_id": str(email.id)}, ctx)


def quote_copy_of(quote, email, ctx=None):
    return run(QUOTE_COPY, {"quote_id": str(quote.id), "email_id": str(email.id)}, ctx)


def content(out) -> bytes:
    return base64.b64decode(out.content_base64)


def refused(attempt) -> str:
    with pytest.raises(OperationError) as refusal:
        attempt()
    return refusal.value.code


def store_unreadable(monkeypatch, failure: Exception) -> None:
    def refuse(*args, **kwargs):
        raise failure

    monkeypatch.setattr(storages["hub_files"], "open", refuse)


def employee(make_user, name: str):
    return dataclasses.replace(ctx_for("hub_employee"), actor=make_user(name, role="hub_employee"))


# What it gives


def test_it_gives_the_very_pdf_the_mail_server_got_named_as_it_was_attached(send):
    invoice = manual()
    email = send(invoice, to=ANA)
    [(filename, _content, _kind)] = mail.outbox[0].attachments

    out = copy_of(invoice, email)

    assert content(out) == attached()
    assert (out.filename, out.content_type) == (filename, "application/pdf")


def test_each_email_gives_what_left_in_it_after_the_quote_changed(send_quote):
    quote = make_quote()
    first = send_quote(quote)
    change(quote, lines=[{**WORK, "unit_price": 6000}])
    second = send_quote(quote)
    [before, after] = [message.attachments[0][1] for message in mail.outbox]

    assert before != after
    assert (content(quote_copy_of(quote, first)), content(quote_copy_of(quote, second))) == (before, after)


def test_a_quote_gives_the_pdf_its_email_carried(send_quote):
    quote = make_quote()
    email = send_quote(quote)

    out = quote_copy_of(quote, email)

    assert content(out) == attached()
    assert out.filename == mail.outbox[0].attachments[0][0]


def test_the_api_gives_it_too(send, client, make_user):
    invoice = manual()
    email = send(invoice, to=ANA)
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    host = f"{A.key}.localhost"

    answer = client.get(
        "/api/invoice/emails/copy", {"invoice_id": str(invoice.id), "email_id": str(email.id)}, HTTP_HOST=host
    )
    missing = client.get(
        "/api/invoice/quote_emails/copy", {"quote_id": str(make_quote().id), "email_id": str(email.id)}, HTTP_HOST=host
    )

    assert answer.status_code == 200
    assert base64.b64decode(answer.json()["content_base64"]) == attached()
    assert (missing.status_code, missing.json()["error"]["code"]) == (404, "invoice.email_copy_not_found")


# When there is none


def test_an_email_that_did_not_leave_has_no_copy(send, monkeypatch):
    invoice = manual()
    mail_server_fails(monkeypatch)
    email = send(invoice, to=ANA)

    assert refused(lambda: copy_of(invoice, email)) == "invoice.email_copy_not_found"


def test_an_email_whose_copy_was_not_kept_has_none(send, monkeypatch):
    invoice = manual()
    store_fails(monkeypatch, OSError("No space left on device"))
    email = send(invoice, to=ANA)

    assert refused(lambda: copy_of(invoice, email)) == "invoice.email_copy_not_found"


def test_an_email_of_another_document_is_not_this_ones(send, send_quote):
    invoice, other, quote = manual(), manual(), make_quote()
    theirs = send(other, to=ANA)
    of_the_quote = send_quote(quote)

    assert refused(lambda: copy_of(invoice, theirs)) == "invoice.email_copy_not_found"
    assert refused(lambda: copy_of(invoice, of_the_quote)) == "invoice.email_copy_not_found"
    assert refused(lambda: quote_copy_of(quote, theirs)) == "invoice.email_copy_not_found"


@pytest.mark.parametrize("failure", [OSError("disk gone"), EndpointConnectionError(endpoint_url="https://s3")])
def test_a_store_that_cannot_read_it_now_says_so_with_a_503(send, monkeypatch, caplog, failure):
    invoice = manual()
    email = send(invoice, to=ANA)
    store_unreadable(monkeypatch, failure)

    with pytest.raises(OperationError) as refusal, caplog.at_level(logging.ERROR):
        copy_of(invoice, email)

    assert (refusal.value.code, refusal.value.status) == ("invoice.email_copy_unavailable", 503)
    assert str(email.id) in caplog.text
    assert ANA not in caplog.text


# Who gets it


def test_another_business_never_reads_this_ones_copy(send, hub_b):
    invoice = manual()
    in_a = send(invoice, to=ANA)
    with use_hub(hub_b):
        owned(scope=B)
        theirs = ctx_for(scope=B)
        run("invoice.issuer.update", ISSUER, theirs)
        their_invoice = manual(theirs)
        in_b = send(their_invoice, theirs, to=ANA)

        assert refused(lambda: copy_of(invoice, in_a, theirs)) == "invoice.not_found"
        assert content(copy_of(their_invoice, in_b, theirs)) == mail.outbox[1].attachments[0][1]
    assert content(copy_of(invoice, in_a)) == mail.outbox[0].attachments[0][1]


def test_a_copy_named_outside_its_folder_is_never_read(send, settings, tmp_path):
    """On a disk store a name that climbs out of the folder reaches another business's files: it is no copy."""
    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.FileSystemStorage",
                                                            "OPTIONS": {"location": str(tmp_path)}}}
    storages._storages.pop("hub_files", None)
    theirs = tmp_path / hub_prefix(HUB_B_ID) / "invoice" / "sent" / "theirs.pdf"
    theirs.parent.mkdir(parents=True)
    theirs.write_bytes(b"%PDF-their own")
    invoice = manual()
    email = send(invoice, to=ANA)
    InvoiceEmail.objects.filter(pk=email.id).update(copy_name=f"invoice/sent/../../../{hub_prefix(HUB_B_ID)}/invoice/sent/theirs.pdf")

    assert refused(lambda: copy_of(invoice, email)) == "invoice.email_copy_not_found"
    assert [(row.copied, row.copy_error) for row in emails(invoice).emails] == [(False, "")]


def test_an_employee_gets_those_of_their_invoices_and_never_someone_elses(send, make_user):
    eva = employee(make_user, "eva")
    hers = manual(eva)
    her_email = send(hers, eva, to=ANA)
    someone_elses = manual()
    their_email = send(someone_elses, to=ANA)

    assert content(copy_of(hers, her_email, eva)) == mail.outbox[0].attachments[0][1]
    assert refused(lambda: copy_of(someone_elses, their_email, eva)) == "invoice.not_found"
    assert refused(lambda: copy_of(hers, their_email, eva)) == "invoice.email_copy_not_found"


def test_an_employee_gets_those_of_every_quote(send_quote, make_user):
    quote = make_quote()
    email = send_quote(quote)

    assert content(quote_copy_of(quote, email, employee(make_user, "eva"))) == attached()


def test_the_accountancy_firm_gets_those_of_the_invoices_and_not_of_the_quotes(send, send_quote):
    invoice, quote = manual(), make_quote()
    email = send(invoice, to=ANA)
    quote_email = send_quote(quote)
    firm = ctx_for("hub_accountant")

    assert content(copy_of(invoice, email, firm)) == mail.outbox[0].attachments[0][1]
    with pytest.raises(PermissionDenied):
        quote_copy_of(quote, quote_email, firm)


def test_a_quote_that_does_not_exist_is_said_so(send_quote):
    email = send_quote(make_quote())

    with pytest.raises(NotFound) as refusal:
        run(QUOTE_COPY, {"number": "PRE-2099-000001", "email_id": str(email.id)})

    assert refusal.value.code == "invoice.quote_not_found"


# What the list of emails says


def test_the_list_says_which_emails_have_a_copy_and_why_one_has_none(send, monkeypatch):
    invoice = manual()
    copied = send(invoice, to=ANA)
    with monkeypatch.context() as failing:
        store_fails(failing, OSError("No space left on device"))
        not_kept = send(invoice, to=ANA)
    mail_server_fails(monkeypatch)
    not_sent = send(invoice, to=ANA)

    rows = {row.id: (row.copied, row.copy_error) for row in emails(invoice).emails}
    said_in_spanish = {row.id: row.copy_error for row in emails(invoice, ctx_for(language="es")).emails}

    why = rows[not_kept.id][1]
    assert rows == {copied.id: (True, ""), not_kept.id: (False, why), not_sent.id: (False, "")}
    assert why and said_in_spanish[not_kept.id] not in ("", why)


def test_the_list_of_a_quote_says_it_too(send_quote):
    quote = make_quote()
    email = send_quote(quote)

    [row] = run("invoice.quote_email.list", {"quote_id": str(quote.id)}).emails

    assert (row.id, row.copied, row.copy_error) == (email.id, True, "")
