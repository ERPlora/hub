"""The card the assistant shows before a write of the email inbox runs (EMAIL_INBOX-F19): every datum by its name in the
person's language, every record as the inbox names it and never by its id. No card sends an email: the assistant writes
in the composer and the person sends it (``test_assistant_never_sends.py``)."""

import json
import re

import pytest
from live.operations import get

from apps.email_inbox.tests.conftest import HUB_DB, as_person, make_account, make_conversation
from base import assistant
from base.models import Membership

pytestmark = HUB_DB

AN_ID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


@pytest.fixture
def owner(make_user):
    return make_user("marta", role=Membership.Role.OWNER, first_name="Marta", last_name="Ruiz")


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis", last_name="Gil")


def card_of(name: str, arguments: dict, user, language: str) -> dict:
    ctx = as_person(user, Membership.Role.OWNER, language=language)
    return assistant.cards.card(get(name), arguments, language, ctx)


def said(card: dict) -> dict:
    """The card's data as the person reads them: by their label, never by an id."""
    assert not AN_ID.search(json.dumps(card, default=str))
    return {field["label"]: field["value"] for field in card["fields"]}


def test_choosing_who_sees_an_account_names_the_account_and_each_person(owner, luis):
    account = make_account("pedidos@salon.example", people=(owner.person,))
    arguments = {"account_id": str(account.id), "people": [str(owner.person.id), str(luis.person.id)]}

    assert said(card_of("email_inbox.account.set_access", arguments, owner, "es")) == {
        "Cuenta de correo": "pedidos@salon.example",
        "Quién la ve": ["Marta Ruiz", "Luis Gil"],
    }


def test_an_account_out_of_its_list_is_named_to_whoever_configures(owner):
    """Settings sees every account: the owner names one whose list leaves them out, to disconnect it."""
    account = make_account("info@salon.example")

    assert said(card_of("email_inbox.account.disconnect", {"account_id": str(account.id)}, owner, "es")) == {
        "Cuenta de correo": "info@salon.example"
    }


@pytest.mark.parametrize(
    ("name", "arguments", "expected"),
    [
        (
            "email_inbox.conversation.move",
            {"view": "other", "always": True},
            {"Mover a": "Otros", "Siempre los de este remitente": True},
        ),
        ("email_inbox.conversation.set_status", {"status": "closed"}, {"Estado": "Cerrada"}),
    ],
)
def test_a_change_of_a_conversation_says_its_values_in_spanish(owner, name, arguments, expected):
    conversation = make_conversation(make_account(people=(owner.person,)), contact_name="Ana Pérez")

    card = card_of(name, {"id": str(conversation.id), **arguments}, owner, "es")

    assert said(card) == {"Conversación": "Ana Pérez", **expected}
