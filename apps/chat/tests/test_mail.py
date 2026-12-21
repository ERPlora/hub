"""Handing the chat's emails to the mail server: each letter on its own, and the ones that did not leave, with why."""

import uuid

from django.core import mail

from apps.chat.mail import hand_over
from apps.chat.schemas import LetterOut
from base import business_mail


def letter(to: str) -> LetterOut:
    return LetterOut(to=to, subject="Hola", body="Sí, a las 10.", key=uuid.uuid4())


def test_each_letter_leaves_and_those_that_did_not_say_why(monkeypatch):
    send = business_mail.send_notice
    refusals = {"nadie@correo.example": business_mail.REFUSED, "luis@correo.example": business_mail.UNAVAILABLE}

    def server(sent):
        if sent.to in refusals:
            raise business_mail.NotSent(refusals[sent.to])
        send(sent)

    monkeypatch.setattr(business_mail, "send_notice", server)
    letters = [letter("carmen@correo.example"), letter("nadie@correo.example"), letter("luis@correo.example")]

    failures = hand_over(letters)

    assert failures == {letters[1].key: business_mail.REFUSED, letters[2].key: business_mail.UNAVAILABLE}
    [email] = mail.outbox
    assert (email.to, email.subject, email.body, email.reply_to) == (["carmen@correo.example"], "Hola", "Sí, a las 10.", [])
    assert email.extra_headers["Message-ID"].startswith(f"<{letters[0].key}@")


def test_nothing_to_hand_over_fails_nothing():
    assert hand_over([]) == {}
    assert mail.outbox == []
