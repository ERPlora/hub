"""A file the person hands the assistant in the chat (a photo, a PDF) goes as an attachment of the email it writes
(EMAIL_INBOX-F19): the model names it among the email's files, its card says it by that name, and the email the person
sends carries that very file, never what the model writes."""

import base64
import json
import uuid

import pytest
from live import assistant as shared

from apps.email_inbox.models import Message, OutgoingFile
from apps.email_inbox.tests.conftest import HUB_DB, as_person, make_account
from base.models import Membership
from base.tests.assistant_context import asked, turn

pytestmark = HUB_DB

QUOTE = b"%PDF-1.7\n" + b"presupuesto" * 16


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


@pytest.fixture
def owner(make_user):
    return make_user("marta", role=Membership.Role.OWNER, first_name="Marta", last_name="Ruiz")


@pytest.fixture
def account(owner):
    return make_account("pedidos@salon.example", people=(owner.person,))


def attaching() -> dict:
    pdf = {"type": "input_file", "filename": "presupuesto.pdf", "mime_type": "application/pdf", "data": b64(QUOTE)}
    asking = {"type": "text", "text": "mándale este presupuesto a pedidos@proveedor.example"}
    return {"role": "user", "content": [asking, pdf]}


def sending(account, attached) -> dict:
    """The model's call that writes the email with the file the person attached as ``attached``."""
    arguments = {
        "account_id": str(account.id),
        "to": ["pedidos@proveedor.example"],
        "subject": "Presupuesto",
        "text": "Te paso el presupuesto.",
        "attachments": [{"name": "presupuesto.pdf", "content_type": "application/pdf", "data": attached}],
        "send_key": str(uuid.uuid4()),
    }
    return {"call_id": "c1", "name": shared.tool_name("email_inbox.message.send"), "arguments": json.dumps(arguments)}


def test_a_file_attached_in_the_chat_goes_with_the_email_after_its_card_and_the_persons_yes(owner, account):
    ctx = as_person(owner, Membership.Role.OWNER, language="es")
    call = sending(account, "presupuesto.pdf")
    messages = [attaching(), asked(call)]

    drawn = turn(ctx, messages, [call])

    card = drawn["confirm"]
    assert card["operation"] == "email_inbox.message.send"
    assert {field["label"]: field["value"] for field in card["fields"]}["Adjuntos"] == ["presupuesto.pdf"]
    # The card names the file, never its bytes.
    assert b64(QUOTE) not in json.dumps(card)

    yes = {"call_id": drawn["pending"][0]["call_id"], "accepted": True, "typed": card["confirm_word"]}
    done = turn(ctx, messages, drawn["pending"], decision=yes)

    assert [(row["name"], row["outcome"]) for row in done["executed"]] == [("email_inbox.message.send", "ok")]
    [file] = OutgoingFile.objects.all()
    assert (file.name, file.content_type, bytes(file.content)) == ("presupuesto.pdf", "application/pdf", QUOTE)


def test_a_file_no_longer_in_the_conversation_is_not_attached_and_the_model_hears_why(owner, account):
    # After the page reloads, the panel keeps an attachment by its name alone.
    reloaded = {"role": "user", "content": [{"type": "text", "text": "[Attached: presupuesto.pdf]"}]}
    call = sending(account, "presupuesto.pdf")

    plan = turn(as_person(owner, Membership.Role.OWNER, language="es"), [reloaded, asked(call)], [call])

    assert plan["confirm"] is None
    assert json.loads(plan["append"][0]["content"])["error"]["code"] == "base.assistant_attachment_missing"
    assert not Message.objects.exists()


@pytest.mark.parametrize("content", [["presupuesto.pdf"], {"file": "presupuesto.pdf"}, 7])
def test_an_attachment_whose_content_is_not_text_is_refused_as_any_other_datum_that_does_not_fit(owner, account, content):
    call = sending(account, content)

    plan = turn(as_person(owner, Membership.Role.OWNER, language="es"), [attaching(), asked(call)], [call])

    assert plan["confirm"] is None
    error = json.loads(plan["append"][0]["content"])["error"]
    assert (error["code"], list(error["fields"])) == ("invalid_payload", ["attachments.0.data"])
    assert not Message.objects.exists()
