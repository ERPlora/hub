"""WHATSAPP_INBOX-F33, F28 · Sending a template whose header is a photo, a video or a document.

As WATI, respond.io, Twilio and WhatsApp Manager do, sending such a template asks for the header's file: one made here
comes with its own (``Template.header_sample``), which may be changed; one made in WhatsApp Manager asks for it. The
file is one of the business's kept files (``whatsapp_inbox.template_sample.upload``), of the header's kind; the message
names it (``Message.header_sample``) and its hand-over to erplora.com (door 5, after the COMMIT, the file read from the
store with no connection held) carries it in base64, so erplora.com uploads it to the number and sends the template
with it. A retry carries the same file with the same key. An automation (``message.notify``) sends the same templates
the inbox fills: one with a file header goes with the file its step «Send a message» chose (FLOW-F32), else with its
own, and with neither it does not leave. Meta not answering is said as Meta's.
"""

import base64
import datetime as dt
import json

import httpx
import pytest
import respx
from live.context import Scope
from live.errors import Conflict, InvalidPayload

from apps.whatsapp_inbox.models.conversations import Message
from apps.whatsapp_inbox.models.templates import Template, TemplateSample
from apps.whatsapp_inbox.tests.conftest import (
    HUB_DB,
    NOW,
    SEND,
    connect,
    conv,
    ctx_for,
    key,
    receive,
    run,
    send,
    stored,
    system,
    template,
)
from apps.whatsapp_inbox.tests.test_template_header_file import JPEG, MP4, OTHER_JPEG, approved_with_photo, upload
from apps.whatsapp_inbox.tests.test_template_header_file import hub_files  # noqa: F401 - fixture
from base.tenancy.context import use_hub

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files")]

MANAGER_PHOTO = "promo_foto"


def answering(status: int = 200, body: dict | None = None):
    return respx.post(SEND).mock(return_value=httpx.Response(status, json=body or {"wa_message_id": "wamid.OUT"}))


def door_5(route) -> dict:
    return json.loads(route.calls.last.request.content)


def a_conversation():
    """A customer who wrote three days ago: only a template reaches her."""
    receive("wamid.IN", sent_at=(NOW - dt.timedelta(days=3)).isoformat())
    return conv()


def with_photo(delivered) -> Template:
    """A template made here with a photo header, approved by Meta, and a conversation to send it to."""
    row = approved_with_photo(delivered)
    a_conversation()
    return row


def from_manager(scope=None):
    """A photo template made in WhatsApp Manager (no file of its own here), and a conversation."""
    if scope is None:
        connect(templates=[template(MANAGER_PHOTO, header_format="IMAGE", body="¡Hola {{1}}!", variables=1)])
        return a_conversation()
    system(
        "whatsapp_inbox.channel.sync",
        {"version": 1, "status": "connected", "phone_number": "+34910000000",
         "templates": [template(MANAGER_PHOTO, header_format="IMAGE", body="¡Hola {{1}}!", variables=1)]},
        scope,
    )
    receive("wamid.IN", sent_at=(NOW - dt.timedelta(days=3)).isoformat(), scope=scope)
    return conv()


def sending(row: Template, **fields) -> dict:
    return {"name": row.name, "variables": ["Ana", "viernes"], **fields}


# ── A template made here: its own file ──────────────────────────────────────────────────────────


@respx.mock
def test_a_photo_template_made_here_goes_with_its_own_photo(delivered):
    row = with_photo(delivered)
    route = answering()

    out = delivered(lambda: send({"id": str(conv().id), "template": sending(row)}))

    sent = door_5(route)["template"]
    assert (sent["name"], sent["variables"], sent["header_format"]) == (row.name, ["Ana", "viernes"], "IMAGE")
    assert sent["header_sample"]["name"] == "carta.jpg"
    assert base64.b64decode(sent["header_sample"]["content_base64"]) == JPEG
    assert (out.kind, out.media_filename, out.media_mime_type) == ("template", "carta.jpg", "image/jpeg")
    assert stored(out).header_sample_id == row.header_sample_id
    assert stored(out).status == Message.Status.SENT


@respx.mock
def test_another_photo_chosen_when_sending_goes_instead(delivered):
    row = with_photo(delivered)
    other = upload(OTHER_JPEG, name="carta-otono.jpg")
    route = answering()

    out = delivered(lambda: send({"id": str(conv().id), "template": sending(row, header_sample=str(other.id))}))

    assert base64.b64decode(door_5(route)["template"]["header_sample"]["content_base64"]) == OTHER_JPEG
    assert stored(out).header_sample_id == other.id
    assert Template.objects.get(pk=row.pk).header_sample_id == row.header_sample_id, "the template keeps its own"


@respx.mock
def test_a_retry_carries_the_same_file_with_the_same_key(delivered):
    row = with_photo(delivered)
    route = respx.post(SEND).mock(side_effect=httpx.ConnectError("down"))
    out = delivered(lambda: send({"id": str(conv().id), "template": sending(row)}))
    assert stored(out).status == Message.Status.SENDING
    first_key = route.calls.last.request.headers["Idempotency-Key"]

    route.mock(side_effect=None, return_value=httpx.Response(200, json={"wa_message_id": "wamid.OUT"}))
    delivered(lambda: run("whatsapp_inbox.message.retry", {"id": str(out.id)}))

    assert route.calls.last.request.headers["Idempotency-Key"] == first_key
    assert base64.b64decode(door_5(route)["template"]["header_sample"]["content_base64"]) == JPEG
    assert stored(out).status == Message.Status.SENT


def send_again_with(delivered, row: Template, photo, k: str):
    payload = {"id": str(conv().id), "template": sending(row, header_sample=str(photo)), "client_message_id": k}
    return delivered(lambda: send(payload))


@respx.mock
def test_its_key_with_its_own_photo_named_is_the_same_message(delivered):
    row = with_photo(delivered)
    route = answering()
    k = key()
    kept = delivered(lambda: send({"id": str(conv().id), "template": sending(row), "client_message_id": k}))
    assert send_again_with(delivered, row, row.header_sample_id, k).id == kept.id
    assert route.call_count == 1


@respx.mock
def test_its_key_with_another_photo_is_another_message_and_is_refused(delivered):
    row = with_photo(delivered)
    other = upload(OTHER_JPEG, name="carta-otono.jpg")
    route = answering()
    k = key()
    delivered(lambda: send({"id": str(conv().id), "template": sending(row), "client_message_id": k}))
    with pytest.raises(Conflict) as refused:
        send_again_with(delivered, row, other.id, k)
    assert refused.value.code == "whatsapp_inbox.attempt_key_reused"
    assert Message.objects.filter(direction="outbound").count() == 1
    assert route.call_count == 1


# ── One made in WhatsApp Manager: it asks for the file ──────────────────────────────────────────


def test_a_photo_template_from_whatsapp_manager_is_offered_to_send_asking_for_its_file():
    from_manager()

    [row] = run("whatsapp_inbox.template.list", {"fillable": True}).rows
    assert (row.name, row.editable, row.header_format, row.header_sample) == (MANAGER_PHOTO, False, "IMAGE", None)
    assert run("whatsapp_inbox.template.list", {"sendable": True}).rows == [], "it asks for its file: never as it is"


@respx.mock
def test_a_photo_template_from_whatsapp_manager_goes_with_the_file_chosen(delivered):
    c = from_manager()
    chosen = upload(name="foto.jpg")
    route = answering()

    out = delivered(
        lambda: send(
            {"id": str(c.id), "template": {"name": MANAGER_PHOTO, "variables": ["Ana"], "header_sample": str(chosen.id)}}
        )
    )

    assert door_5(route)["template"]["header_sample"]["name"] == "foto.jpg"
    assert out.media_filename == "foto.jpg"


def test_without_its_file_it_does_not_leave():
    c = from_manager()

    with pytest.raises(InvalidPayload) as refused:
        send({"id": str(c.id), "template": {"name": MANAGER_PHOTO, "variables": ["Ana"]}})

    assert "file" in refused.value.fields["header_sample"]
    assert not Message.objects.filter(direction=Message.Direction.OUTBOUND).exists()


@HUB_DB
@pytest.mark.parametrize("sample", ["another_kind", "another_business"])
def test_the_file_is_of_its_kind_and_of_its_business(hub_a, hub_b, sample):
    with use_hub(hub_a):
        c = from_manager(Scope("host", hub_a.slug))
        if sample == "another_kind":
            chosen = upload(MP4, "VIDEO", name="visita.mp4", ctx=ctx_for(scope=Scope("host", hub_a.slug)))
        else:
            with use_hub(hub_b):
                chosen = upload(ctx=ctx_for(scope=Scope("host", hub_b.slug)))

        with pytest.raises(InvalidPayload) as refused:
            send({"id": str(c.id), "template": {"name": MANAGER_PHOTO, "variables": ["Ana"], "header_sample": str(chosen.id)}}, ctx_for(scope=Scope("host", hub_a.slug)))

    assert "file" in refused.value.fields["header_sample"]


def test_a_template_without_a_file_header_takes_no_file():
    connect(templates=[template("recordatorio")])
    c = a_conversation()

    with pytest.raises(InvalidPayload) as refused:
        send({"id": str(c.id), "template": {"name": "recordatorio", "variables": ["Ana", "viernes"], "header_sample": str(upload().id)}})

    assert "header_sample" in refused.value.fields


# ── What reaches erplora.com, and what does not ─────────────────────────────────────────────────


@respx.mock
def test_a_file_gone_from_the_store_fails_the_message_saying_so(delivered, hub_files):
    row = with_photo(delivered)
    hub_files.delete(TemplateSample.objects.get(pk=row.header_sample_id).key)
    route = answering()

    out = delivered(lambda: send({"id": str(conv().id), "template": sending(row)}))

    assert route.call_count == 0
    message = stored(out)
    assert (message.status, message.error_code) == (Message.Status.FAILED, "whatsapp_inbox.header_sample_missing")
    [listed] = [m for m in run("whatsapp_inbox.message.list", {"id": str(conv().id)}).rows if m.id == out.id]
    assert "file" in listed.error_message


@respx.mock
def test_the_store_not_answering_leaves_it_to_be_handed_again(delivered, hub_files, monkeypatch):
    row = with_photo(delivered)
    route = answering()

    def not_answering(*args, **kwargs):
        raise OSError("the store did not answer")

    monkeypatch.setattr(hub_files, "open", not_answering)
    out = delivered(lambda: send({"id": str(conv().id), "template": sending(row)}))

    assert route.call_count == 0
    assert stored(out).status == Message.Status.SENDING


@respx.mock
def test_meta_not_taking_the_file_is_said_as_metas_never_erploras(delivered):
    row = with_photo(delivered)
    answering(503, {"error": {"code": "whatsapp.meta_unreachable", "message": "Meta did not take the header's file."}})

    out = delivered(lambda: send({"id": str(conv().id), "template": sending(row)}))

    message = stored(out)
    assert (message.status, message.error_code) == (Message.Status.SENDING, "whatsapp_inbox.meta_unreachable")
    [listed] = [m for m in run("whatsapp_inbox.message.list", {"id": str(conv().id)}).rows if m.id == out.id]
    assert "Meta" in listed.error_message and "erplora" not in listed.error_message.lower()


# ── An automation (notify) ──────────────────────────────────────────────────────────────────────


@respx.mock
def test_an_automation_sends_a_template_made_here_with_its_own_photo(delivered):
    row = with_photo(delivered)
    route = answering()

    delivered(
        lambda: run("whatsapp_inbox.message.notify", {"phone": conv().phone, "template": sending(row)})
    )

    assert base64.b64decode(door_5(route)["template"]["header_sample"]["content_base64"]) == JPEG


@respx.mock
def test_an_automation_sends_one_from_whatsapp_manager_with_the_file_its_step_chose(delivered):
    """FLOW-F32: the step «Send a message» offers the fillable templates and keeps the file chosen in the editor."""
    c = from_manager()
    chosen = upload(OTHER_JPEG, name="carta-otono.jpg")
    route = answering()

    out = delivered(
        lambda: run(
            "whatsapp_inbox.message.notify",
            {"phone": c.phone, "template": {"name": MANAGER_PHOTO, "variables": ["Ana"], "header_sample": str(chosen.id)}},
        )
    )

    sent = door_5(route)["template"]["header_sample"]
    assert (sent["name"], base64.b64decode(sent["content_base64"])) == ("carta-otono.jpg", OTHER_JPEG)
    assert stored(out).header_sample_id == chosen.id


def test_an_automation_cannot_send_one_that_asks_for_its_file_when_its_step_chose_none():
    c = from_manager()

    with pytest.raises(InvalidPayload) as refused:
        run("whatsapp_inbox.message.notify", {"phone": c.phone, "template": {"name": MANAGER_PHOTO, "variables": ["Ana"]}})

    assert "header_sample" in refused.value.fields


# ── Meta's list keeps a template made here as it was (F28) ──────────────────────────────────────


@respx.mock
def test_metas_list_keeps_a_photo_template_made_here_editable_and_sendable_with_its_file(delivered):
    """Its row matched by name and language: never a new one that lost its file (the e2e's leftover row came from
    deleting the Hub's rows by hand while erplora.com kept its copy)."""
    row = approved_with_photo(delivered)

    connect(version=2, templates=[template(row.name, language=row.language, header_format="IMAGE", body=row.body)])

    [listed] = run("whatsapp_inbox.template.list", {}).rows
    assert (listed.id, listed.editable, listed.sendable) == (row.id, True, True)
    assert listed.header_sample.id == row.header_sample_id


# ── Whoever answers chooses the file (F33's actor is also the employee) ─────────────────────────


@respx.mock
def test_whoever_answers_chooses_the_file_of_a_whatsapp_manager_template_and_sends_it(delivered):
    """F33: an employee, who only replies (never Settings), sends a photo template made in WhatsApp Manager choosing
    its file: keeping the header's file is part of sending, not of configuring the channel."""
    c = from_manager()
    employee = ctx_for("hub_employee")
    chosen = upload(name="foto.jpg", ctx=employee)
    route = answering()

    out = delivered(
        lambda: send(
            {"id": str(c.id), "template": {"name": MANAGER_PHOTO, "variables": ["Ana"], "header_sample": str(chosen.id)}},
            employee,
        )
    )

    assert door_5(route)["template"]["header_sample"]["name"] == "foto.jpg"
    assert out.media_filename == "foto.jpg"
