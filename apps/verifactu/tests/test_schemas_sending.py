"""A sending on its way between the platform's own operations carries the business's certificate, which no log nor
traceback shows (VERIFACTU-F02, F15)."""

import datetime as dt
import uuid

from apps.verifactu import gateway
from apps.verifactu.schemas.sending import AnsweredIn, OutgoingOut

CERTIFICATE = gateway.Certificate(p12_base64="TUlJ", password="s3cret-word")


def outgoing() -> OutgoingOut:
    return OutgoingOut(
        hub="acme",
        issuer_nif="B12345674",
        environment="testing",
        route="own",
        envelope="<sealed/>",
        certificate=CERTIFICATE,
        incident=False,
        started_at=dt.datetime(2026, 12, 30, tzinfo=dt.UTC),
        record_ids=[uuid.uuid7()],
    )


def test_what_is_shown_of_a_sending_never_has_its_certificate_nor_its_envelope():
    answered = AnsweredIn(outgoing=outgoing(), reply=gateway.Reply(kind=gateway.UNREACHABLE))

    for shown in (repr(outgoing()), str(outgoing()), repr(answered)):
        assert "acme" in shown  # positive control
        assert not any(secret in shown for secret in ("TUlJ", "s3cret-word", "<sealed/>"))


def test_the_certificate_and_the_reply_arrive_as_they_left():
    reply = gateway.Reply(kind=gateway.ANSWERED, aeat_status=200, aeat_body="<answer/>")

    answered = AnsweredIn.model_validate({"outgoing": outgoing(), "reply": reply})

    assert (answered.outgoing.certificate, answered.reply) == (CERTIFICATE, reply)
