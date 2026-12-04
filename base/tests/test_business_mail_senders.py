"""«Send from»: the addresses of its own a business connected, which an app keeps and sends through, offered to the person
who sends a letter; without any, the letter leaves as ERPlora's, as always."""

import uuid

import pytest
from django.contrib.auth import get_user_model
from live.context import OperationContext, system_context

from base import business_mail
from base.models import Membership
from base.permissions import access_for
from base.tenancy.tests.business import A, HUB_DB, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

KEY = uuid.UUID("01a16000-0000-7000-8000-0000000000aa")


def letter() -> business_mail.Letter:
    return business_mail.Letter(
        to="ana@example.com",
        reply_to="olga@example.com",
        subject="Quote PRE-2026-000001",
        body="Hello",
        key=KEY,
        filename="PRE-2026-000001.pdf",
        content=b"%PDF-1.7 x",
        content_type="application/pdf",
    )


class Mailboxes:
    """An app that keeps the business's own addresses: who may send from which, and what it sent."""

    label = "letters"

    def __init__(self, keeps: dict[str, list[tuple[str, str]]], refuse: str = "") -> None:
        self.keeps = keeps
        self.refuse = refuse
        self.sent: list[tuple[OperationContext, str, business_mail.Letter]] = []

    def mail_senders(self, ctx: OperationContext) -> list[tuple[str, str]]:
        return self.keeps.get(ctx.actor.get_username(), [])

    def mail_send(self, ctx: OperationContext, address: str, sent: business_mail.Letter) -> None:
        if self.refuse:
            raise business_mail.NotSent(self.refuse)
        self.sent.append((ctx, address, sent))


class Elsewhere:
    """An app that keeps no addresses."""

    label = "elsewhere"


@pytest.fixture
def apps(monkeypatch):
    def install(*configs, on=None):
        monkeypatch.setattr(business_mail, "all_live_app_configs", lambda: list(configs))
        labels = {config.label for config in configs} if on is None else set(on)
        monkeypatch.setattr(business_mail, "active_apps", lambda scope: frozenset(labels))

    return install


@pytest.fixture
def luis(db):
    user = get_user_model().objects.create_user(username="luis", password="pw")
    Membership.objects.create(user=user, host=A.key, role=Membership.Role.EMPLOYEE)
    return user


def as_luis(user) -> OperationContext:
    return OperationContext(scope=A, actor=user, permissions=frozenset({"invoice.add_quote"}))


def test_a_person_is_offered_the_addresses_the_apps_that_are_on_keep_for_them(apps, luis):
    apps(Mailboxes({"luis": [("citas@salon.example", ""), ("info@salon.example", "password_rejected")]}), Elsewhere())

    assert business_mail.senders(as_luis(luis)) == [
        business_mail.Sender("citas@salon.example", "letters"),
        business_mail.Sender("info@salon.example", "letters", business_mail.PASSWORD_REJECTED),
    ]


def test_an_app_that_is_off_offers_nothing(apps, luis):
    apps(Mailboxes({"luis": [("citas@salon.example", "")]}), on=[])

    assert business_mail.senders(as_luis(luis)) == []


def test_a_caller_who_is_no_person_is_offered_nothing(apps):
    apps(Mailboxes({"system": [("citas@salon.example", "")]}))

    assert business_mail.senders(system_context(A)) == []


def test_an_address_is_found_whatever_its_capitals(apps, luis):
    apps(Mailboxes({"luis": [("citas@salon.example", "")]}))

    assert business_mail.sender_of(as_luis(luis), " Citas@Salon.Example ") == business_mail.Sender(
        "citas@salon.example", "letters"
    )
    assert business_mail.sender_of(as_luis(luis), "otra@salon.example") is None


def test_a_letter_leaves_from_the_address_chosen_as_the_person_who_asked(apps, luis):
    mailboxes = Mailboxes({"luis": [("citas@salon.example", "")]})
    apps(mailboxes)

    business_mail.send_from(A, "citas@salon.example", letter(), "luis")

    [(ctx, address, sent)] = mailboxes.sent
    assert (ctx.scope, ctx.actor, address, sent) == (A, luis, "citas@salon.example", letter())
    # The employee's own permissions, as a request of theirs would carry them: never the platform's.
    assert ctx.permissions == access_for(luis, A)
    assert not ctx.has("*")


def test_what_the_app_could_not_send_is_told(apps, luis):
    apps(Mailboxes({"luis": [("citas@salon.example", "")]}, refuse=business_mail.REFUSED))

    with pytest.raises(business_mail.NotSent) as refused:
        business_mail.send_from(A, "citas@salon.example", letter(), "luis")
    assert refused.value.code == business_mail.REFUSED


def test_an_address_that_no_longer_sends_sends_nothing(apps, luis):
    mailboxes = Mailboxes({"luis": [("citas@salon.example", business_mail.PASSWORD_REJECTED)]})
    apps(mailboxes)

    with pytest.raises(business_mail.NotSent) as refused:
        business_mail.send_from(A, "citas@salon.example", letter(), "luis")
    assert refused.value.code == business_mail.PASSWORD_REJECTED
    assert mailboxes.sent == []


@pytest.mark.parametrize("username", ["luis", "nadie"])
def test_an_address_out_of_reach_or_a_person_gone_sends_nothing(apps, luis, username):
    mailboxes = Mailboxes({"luis": [("info@salon.example", "")]})
    apps(mailboxes)

    with pytest.raises(business_mail.NotSent) as refused:
        business_mail.send_from(A, "citas@salon.example" if username == "luis" else "info@salon.example", letter(), username)
    assert refused.value.code == business_mail.UNAVAILABLE
    assert mailboxes.sent == []
