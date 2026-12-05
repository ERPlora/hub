"""The copy of the PDF each email of an invoice or a quote carried (INVOICE-F43): once the mail server took it, the very
bytes it got are kept under the business's own prefix of the hub file store, out of the plan's space. A store that fails
never holds the email back, and an email that did not leave keeps no copy."""

import logging

import pytest
from botocore.exceptions import EndpointConnectionError
from django.core import mail
from django.core.files.storage import storages

from apps.invoice.tests.conftest import B, HUB_DB, ISSUER, ctx_for, run
from apps.invoice.tests.emailed import ANA, kept, mail_server_fails, owned, owner, send
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import make_quote
from apps.invoice.tests.test_emails_send_from import CITAS, mailbox
from base import business_mail, files
from base.storage import hub_prefix
from base.tenancy.context import current_alias, use_hub
from base.tenancy.tests.hubs import HUB_A_ID, HUB_B_ID
from base.tests.test_images import hub_files

__all__ = ["hub_files", "mailbox", "owner", "send"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner", "hub_files")]


def attached() -> bytes:
    """The file of the one mail the mail server got."""
    [message] = mail.outbox
    [(_name, content, _kind)] = message.attachments
    return content


def copy_of(out, hub=HUB_A_ID) -> bytes:
    with storages["hub_files"].open(f"{hub_prefix(hub)}/{kept(out).copy_name}", "rb") as file:
        return file.read()


def held(hub) -> list[str]:
    """Every key under ``hub``'s prefix."""
    return sorted(item.key for item in files.store.scan(storages["hub_files"], hub_prefix(hub)))


def store_fails(monkeypatch, failure: Exception) -> None:
    def refuse(*args, **kwargs):
        raise failure

    monkeypatch.setattr(storages["hub_files"], "save", refuse)


# What is kept


def test_the_copy_is_the_very_pdf_the_mail_server_got(send):
    out = send(manual(), to=ANA)

    assert attached().startswith(b"%PDF")
    assert copy_of(out) == attached()
    assert (kept(out).status, kept(out).copy_name, kept(out).copy_error) == ("sent", f"invoice/sent/{out.id}.pdf", "")
    assert held(HUB_A_ID) == [kept(out).copy_name]


def test_a_quote_keeps_its_copy_too(django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = run("invoice.quote_email.send", {"quote_id": str(make_quote().id), "to": ANA})

    assert (kept(out).status, copy_of(out)) == ("sent", attached())


def test_sent_from_an_address_of_the_inbox_it_keeps_what_that_address_sent(mailbox, send):
    out = send(manual(), to=ANA, send_from=CITAS)

    [(_scope, _address, letter, _sent_by)] = mailbox["sent"]
    assert (kept(out).status, copy_of(out)) == ("sent", letter.content)


def test_each_business_keeps_its_copies_under_its_own_prefix(send, hub_b):
    in_a = kept(send(manual(), to=ANA)).copy_name
    with use_hub(hub_b):
        owned(scope=B)
        theirs = ctx_for(scope=B)
        run("invoice.issuer.update", ISSUER, theirs)
        in_b = kept(send(manual(theirs), theirs, to=ANA)).copy_name

    assert in_a != in_b
    assert (held(HUB_A_ID), held(HUB_B_ID)) == ([in_a], [in_b])


def test_the_copies_do_not_count_in_the_plans_space_nor_show_in_files(send):
    store = storages["hub_files"]
    before = files.space.used_bytes(store, HUB_A_ID)

    send(manual(), to=ANA)

    assert held(HUB_A_ID) != []
    assert files.space.used_bytes(store, HUB_A_ID) == before
    assert files.listing.listing(store, HUB_A_ID, "")["files"] == []


# When there is none


@pytest.mark.parametrize(
    "failure",
    [OSError("No space left on device"), EndpointConnectionError(endpoint_url="https://s3"), RuntimeError("unforeseen")],
)
def test_a_store_that_fails_never_holds_the_email_back_and_the_email_says_it_has_no_copy(send, monkeypatch, caplog, failure):
    store_fails(monkeypatch, failure)

    with caplog.at_level(logging.ERROR):
        out = send(manual(), to=ANA)

    assert len(mail.outbox) == 1
    assert (kept(out).status, kept(out).copy_name, kept(out).copy_error) == ("sent", "", "invoice.email_copy_not_kept")
    assert str(out.id) in caplog.text
    assert ANA not in caplog.text


def test_an_email_that_did_not_leave_keeps_no_copy(send, monkeypatch):
    mail_server_fails(monkeypatch)

    out = send(manual(), to=ANA)

    assert (kept(out).status, kept(out).copy_name, kept(out).copy_error) == ("failed", "", "")
    assert held(HUB_A_ID) == []


def test_one_the_address_of_the_inbox_did_not_send_keeps_no_copy(mailbox, send):
    mailbox["refuse"] = business_mail.REFUSED

    out = send(manual(), to=ANA, send_from=CITAS)

    assert (kept(out).status, kept(out).copy_name, kept(out).copy_error) == ("failed", "", "")
    assert held(HUB_A_ID) == []
