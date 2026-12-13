"""Handing an email to an account's own servers, against the fake ones: sending it by SMTP and keeping a copy in a folder
of the mailbox by IMAP (APPEND, the one write the Hub makes there). What the servers answer comes back as an outcome."""

import datetime as dt
import email
import socket
from email import policy

from imapclient import SEEN

from apps.email_inbox import mailserver, transmit
from apps.email_inbox.composing import Outgoing, compose
from apps.email_inbox.mailserver import Endpoint
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate

__all__ = ["fake_mail", "fake_mail_certificate"]

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"


def endpoints(fake_mail) -> tuple[Endpoint, Endpoint]:
    fields = fake_mail.account_fields(ADDRESS)
    return (
        Endpoint(fields["imap_host"], fields["imap_port"], "ssl", ADDRESS),
        Endpoint(fields["smtp_host"], fields["smtp_port"], "ssl", ADDRESS),
    )


def reply(**fields):
    return compose(
        Outgoing(
            account=ADDRESS,
            sender_name="Luis Gil",
            to=(("Ana", "ana@cliente.example"),),
            cc=(("", "jefa@salon.example"),),
            message_id="k1@salon.example",
            date=dt.datetime(2026, 10, 15, 10, tzinfo=dt.UTC),
            subject="Re: Cita",
            text="El jueves a las 10.",
            **fields,
        )
    )


def closed_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def test_the_accounts_server_takes_the_email(fake_mail, mailbox):
    _incoming, outgoing = endpoints(fake_mail)

    assert transmit.send(outgoing, PASSWORD, reply()) == transmit.Outcome(transmit.DONE)

    [taken] = fake_mail.received
    assert taken.login == ADDRESS
    assert sorted(taken.recipients) == ["ana@cliente.example", "jefa@salon.example"]
    assert taken.message["Message-ID"] == "<k1@salon.example>"


def test_a_password_the_server_no_longer_accepts(fake_mail, mailbox):
    _incoming, outgoing = endpoints(fake_mail)
    fake_mail.refuse_smtp_login("535 5.7.8 Username and Password not accepted")

    outcome = transmit.send(outgoing, PASSWORD, reply())

    assert outcome.kind == transmit.PASSWORD_REJECTED
    assert "not accepted" in outcome.said


def test_what_the_server_refuses_is_said_as_it_said_it(fake_mail, mailbox):
    _incoming, outgoing = endpoints(fake_mail)
    fake_mail.reject_recipient("ana@cliente.example", "552 5.3.4 Message size exceeds fixed limit")
    fake_mail.reject_recipient("jefa@salon.example", "552 5.3.4 Message size exceeds fixed limit")

    outcome = transmit.send(outgoing, PASSWORD, reply())

    assert outcome.kind == transmit.REFUSED
    assert "ana@cliente.example: 5.3.4 Message size exceeds fixed limit" in outcome.said
    assert fake_mail.received == []


def test_a_server_that_does_not_answer_is_tried_later(fake_mail, mailbox):
    _incoming, outgoing = endpoints(fake_mail)

    outcome = transmit.send(Endpoint("127.0.0.1", closed_port(), "ssl", ADDRESS), PASSWORD, reply())

    assert outcome.kind == transmit.NO_ANSWER
    assert fake_mail.received == []


def test_its_copy_goes_to_the_sent_folder_already_read(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    raw = reply().message().as_bytes()

    assert transmit.keep(incoming, PASSWORD, raw, transmit.SENT_FOLDER) == transmit.Outcome(transmit.DONE)

    [kept] = mailbox.messages("Sent")
    assert email.message_from_bytes(kept.raw, policy=policy.default)["Message-ID"] == "<k1@salon.example>"
    assert kept.flags == {SEEN.decode()}
    assert fake_mail.changes() == []


def test_the_sent_folder_is_the_one_the_server_marks_whatever_its_name(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    mailbox.add_folder("Elementos enviados", "\\Sent")
    mailbox.folder("Sent").attributes = ()

    transmit.keep(incoming, PASSWORD, reply().message().as_bytes(), transmit.SENT_FOLDER)

    assert len(mailbox.messages("Elementos enviados")) == 1
    assert mailbox.messages("Sent") == []


def test_a_folder_named_by_the_reading_is_used_as_it_is(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    mailbox.add_folder("Enviados")

    transmit.keep(incoming, PASSWORD, reply().message().as_bytes(), "Enviados")

    assert len(mailbox.messages("Enviados")) == 1


def test_a_chats_message_goes_to_the_inbox_unread(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)

    assert transmit.keep(incoming, PASSWORD, b"Subject: Hola\r\n\r\nHola\r\n", "INBOX", seen=False).kind == transmit.DONE

    [kept] = mailbox.messages("INBOX")
    assert kept.flags == set()


def test_a_mailbox_without_a_sent_folder_keeps_no_copy(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    mailbox._folders.pop("Sent")  # the fake mailbox has no way to drop a folder of its own

    assert transmit.keep(incoming, PASSWORD, b"Subject: x\r\n\r\nx\r\n", transmit.SENT_FOLDER).kind == transmit.NOWHERE


def test_the_mailbox_refusing_the_password_or_not_answering(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    fake_mail.refuse_imap_login("[AUTHENTICATIONFAILED] Invalid credentials")

    assert transmit.keep(incoming, PASSWORD, b"x", "INBOX").kind == transmit.PASSWORD_REJECTED
    assert transmit.keep(Endpoint("127.0.0.1", closed_port(), "ssl", ADDRESS), PASSWORD, b"x", "INBOX").kind == (
        transmit.NO_ANSWER
    )


def test_a_server_inside_is_taken_as_not_answering_and_never_connected_to(fake_mail, mailbox, settings):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    incoming, outgoing = endpoints(fake_mail)
    why = "That server cannot be used: it is not a public internet address."
    assert transmit.send(outgoing, PASSWORD, reply()) == transmit.Outcome(transmit.NO_ANSWER, why)
    assert transmit.keep(incoming, PASSWORD, b"x", "INBOX") == transmit.Outcome(transmit.NO_ANSWER, why)
    assert (fake_mail.commands, fake_mail.received) == ([], [])


def test_what_another_way_of_handing_over_answered_comes_back_as_an_outcome():
    def failing(failure):
        def hand():
            raise failure

        return hand

    assert transmit.carried(lambda: None) == transmit.Outcome(transmit.DONE)
    assert transmit.carried(failing(mailserver.Refused("No."))) == transmit.Outcome(transmit.REFUSED, "No.")
    assert transmit.carried(failing(mailserver.Unreachable("Later."))) == transmit.Outcome(transmit.NO_ANSWER, "Later.")
    assert transmit.carried(failing(mailserver.PasswordRejected("Again."))) == transmit.Outcome(
        transmit.PASSWORD_REJECTED, "Again."
    )
