"""Drafts (EMAIL_INBOX-F24, F25, F26): what is written in the Hub is kept as its author leaves it, a reply's for the team
that sees the conversation and a new email's for its author alone; only its author changes it, sends it or throws it
away, and anybody who may answer takes it. One draft is written in a conversation at a time; a disconnected account
takes its drafts and their files with it."""

import base64
import uuid

import pydantic
import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload, NotFound

from apps.email_inbox.models import Draft, OutgoingFile

from .conftest import HUB_DB, as_person, events, make_account, make_conversation, make_message, run, violates

pytestmark = HUB_DB


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis", last_name="Gil")


@pytest.fixture
def ana(make_user):
    return make_user("ana", first_name="Ana", last_name="Ruiz")


@pytest.fixture
def citas(luis, ana):
    return make_account("citas@salon.example", people=(luis.person, ana.person))


@pytest.fixture
def thread(citas):
    conversation = make_conversation(citas, "lucia@cliente.example", contact_name="Lucía Ferrer", subject="Cena")
    make_message(
        conversation,
        "m1@cliente.example",
        from_address="lucia@cliente.example",
        from_name="Lucía Ferrer",
        subject="Cena",
        text="¿Tenéis sitio el viernes?",
        reply_to=[{"address": "reservas@cliente.example", "name": "Lucía"}],
    )
    return conversation


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


def save(user, **fields):
    payload = {"send_key": str(fields.pop("send_key", uuid.uuid4())), "version": 0, **fields}
    return run("email_inbox.draft.save", payload, as_person(user))


def reply(user, thread, text="El viernes tenemos sitio.", **fields):
    return save(user, conversation_id=str(thread.id), text=text, **fields)


# ── The model ───────────────────────────────────────────────────────────────────────────────────────────────────────


def test_one_draft_is_written_in_a_conversation_at_a_time(citas, thread, luis, ana):
    Draft.objects.create(account=citas, conversation=thread, author=luis.person, send_key=uuid.uuid4())

    assert violates(
        "email_inbox_draft_one_per_conversation",
        lambda: Draft.objects.create(account=citas, conversation=thread, author=ana.person, send_key=uuid.uuid4()),
    )


def test_one_on_its_way_leaves_room_for_the_next_reply_and_new_emails_are_many(citas, thread, luis):
    sending = Draft.Status.SENDING
    Draft.objects.create(account=citas, conversation=thread, author=luis.person, send_key=uuid.uuid4(), status=sending)
    Draft.objects.create(account=citas, conversation=thread, author=luis.person, send_key=uuid.uuid4())
    Draft.objects.create(account=citas, author=luis.person, send_key=uuid.uuid4())
    Draft.objects.create(account=citas, author=luis.person, send_key=uuid.uuid4())

    assert Draft.objects.count() == 4


def test_disconnecting_the_account_takes_its_drafts_and_their_files(citas, thread, luis):
    draft = reply(luis, thread, attachments=[{"name": "menu.pdf", "content_type": "application/pdf", "data": b64(b"%PDF")}])

    run("email_inbox.account.disconnect", {"account_id": str(citas.id)})

    assert not Draft.objects.filter(pk=draft.id).exists()
    assert not OutgoingFile.objects.exists()


# ── Saving ──────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_reply_is_kept_as_its_author_leaves_it_answering_the_last_email(citas, thread, luis):
    to = [{"address": "reservas@cliente.example", "name": "Lucía"}]
    out = reply(luis, thread, to=to, cc=[{"address": "jorge@cliente.example"}])

    draft = Draft.objects.get(pk=out.id)
    assert (draft.account, draft.conversation, draft.author) == (citas, thread, luis.person)
    assert draft.answers == thread.messages.get()
    assert (draft.to, draft.cc) == (to, [{"address": "jorge@cliente.example", "name": ""}])
    assert (draft.text, draft.status, draft.version) == ("El viernes tenemos sitio.", "draft", 1)
    assert (out.mine, out.author_name, out.account_address, out.version) == (True, "Luis Gil", "citas@salon.example", 1)
    assert events("email_inbox.draft.saved") == [
        {"id": str(draft.id), "conversation_id": str(thread.id), "account_id": str(citas.id)}
    ]


def test_a_new_email_is_kept_for_its_account_without_a_conversation(citas, luis):
    out = save(luis, account_id=str(citas.id), to=[{"address": "pedidos@proveedor.example"}], subject="Pedido")

    draft = Draft.objects.get(pk=out.id)
    assert (draft.conversation, draft.answers, draft.subject) == (None, None, "Pedido")
    assert out.conversation_id is None


def test_each_save_raises_its_version_and_only_a_change_is_told(citas, thread, luis):
    first = reply(luis, thread, text="Hola")
    key = str(first.send_key)

    second = reply(luis, thread, text="Hola, Lucía", send_key=key, version=1)
    same = reply(luis, thread, text="Hola, Lucía", send_key=key, version=2)

    assert (second.id, second.version, same.version) == (first.id, 2, 2)
    assert len(events("email_inbox.draft.saved")) == 2


def test_a_save_based_on_an_older_version_is_refused_not_written_over(citas, thread, luis):
    first = reply(luis, thread, text="Desde el móvil")
    reply(luis, thread, text="Desde el ordenador", send_key=str(first.send_key), version=1)

    with pytest.raises(Conflict) as refused:
        reply(luis, thread, text="Otra vez desde el móvil", send_key=str(first.send_key), version=1)

    assert refused.value.code == "email_inbox.draft_changed"
    assert Draft.objects.get(pk=first.id).text == "Desde el ordenador"


def test_a_second_reply_in_the_same_conversation_is_refused_while_the_first_is_kept(citas, thread, luis, ana):
    reply(luis, thread, text="Lo escribe Luis")

    with pytest.raises(Conflict) as refused:
        reply(ana, thread, text="Lo escribe Ana")

    assert refused.value.code == "email_inbox.draft_changed"


def test_only_its_author_changes_it(citas, thread, luis, ana):
    first = reply(luis, thread, text="Lo escribe Luis")

    with pytest.raises(Conflict) as refused:
        reply(ana, thread, text="Lo cambia Ana", send_key=str(first.send_key), version=1)

    assert refused.value.code == "email_inbox.draft_not_yours"
    assert "Luis Gil" in refused.value.message


def test_one_that_is_gone_is_said_so(citas, thread, luis):
    first = reply(luis, thread)
    run("email_inbox.draft.discard", {"id": str(first.id)}, as_person(luis))

    with pytest.raises(Conflict) as refused:
        reply(luis, thread, text="Sigo", send_key=str(first.send_key), version=1)

    assert refused.value.code == "email_inbox.draft_gone"


def test_files_are_kept_with_it_and_those_left_out_go(citas, thread, luis):
    pdf = {"name": "menu.pdf", "content_type": "application/pdf", "data": b64(b"%PDF-menu")}
    png = {"name": "sala.png", "content_type": "image/png", "data": b64(b"PNG")}
    first = reply(luis, thread, attachments=[pdf, png])
    menu = next(file for file in first.attachments if file.name == "menu.pdf")

    second = reply(luis, thread, send_key=str(first.send_key), version=1, kept_files=[str(menu.id)])

    assert [(file.name, file.size) for file in second.attachments] == [("menu.pdf", 9)]
    assert list(OutgoingFile.objects.values_list("name", "message")) == [("menu.pdf", None)]


def test_a_file_of_another_draft_is_not_taken(citas, thread, luis):
    other = save(luis, account_id=str(citas.id), attachments=[{"name": "a.txt", "data": b64(b"a")}])

    out = reply(luis, thread, kept_files=[str(other.attachments[0].id)])

    assert out.attachments == []
    assert OutgoingFile.objects.get().draft_id == other.id


def test_the_files_of_a_draft_weigh_25_mb_at_most_all_of_them(citas, thread, luis, monkeypatch):
    monkeypatch.setattr("apps.email_inbox.services.drafts.MAX_ATTACHMENTS", 10)
    first = reply(luis, thread, attachments=[{"name": "a.txt", "data": b64(b"123456")}])

    with pytest.raises(InvalidPayload) as refused:
        reply(
            luis,
            thread,
            send_key=str(first.send_key),
            version=1,
            kept_files=[str(first.attachments[0].id)],
            attachments=[{"name": "b.txt", "data": b64(b"123456")}],
        )

    assert "attachments" in refused.value.fields


def test_a_reply_or_a_new_email_never_both(citas, thread, luis):
    with pytest.raises(pydantic.ValidationError):
        save(luis, conversation_id=str(thread.id), account_id=str(citas.id))


def test_an_account_out_of_reach_is_as_if_it_did_not_exist(make_user, luis):
    stranger = make_user("pablo", first_name="Pablo")
    other = make_account("info@salon.example", people=(stranger.person,))

    with pytest.raises(NotFound):
        save(luis, account_id=str(other.id))


def test_a_key_whose_email_already_left_is_not_a_new_draft(citas, thread, luis):
    make_message(thread, "x@salon.example", send_key=uuid.UUID("018f0000-0000-7000-8000-000000000001"))

    with pytest.raises(Conflict) as refused:
        reply(luis, thread, send_key="018f0000-0000-7000-8000-000000000001")

    assert refused.value.code == "email_inbox.already_sent"


# ── Reading ─────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_conversation_tells_its_draft_to_whoever_sees_it_and_where_a_reply_goes(citas, thread, luis, ana):
    out = reply(luis, thread, text="Lo escribe Luis")

    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(thread.id)}, as_person(ana))

    assert (seen.draft.id, seen.draft.mine, seen.draft.author_name, seen.draft.text) == (
        out.id,
        False,
        "Luis Gil",
        "Lo escribe Luis",
    )
    assert [(row.address, row.name) for row in seen.reply_to] == [("reservas@cliente.example", "Lucía")]


def test_a_conversation_without_a_draft_still_says_where_a_reply_goes(citas, thread, luis):
    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(thread.id)}, as_person(luis))

    assert seen.draft is None
    assert [row.address for row in seen.reply_to] == ["reservas@cliente.example"]


def test_a_new_email_is_seen_by_its_author_alone(citas, luis, ana):
    out = save(luis, account_id=str(citas.id), subject="Pedido")

    assert run("email_inbox.draft.get", {"id": str(out.id)}, as_person(luis)).subject == "Pedido"
    with pytest.raises(NotFound):
        run("email_inbox.draft.get", {"id": str(out.id)}, as_person(ana))


def test_drafts_lists_the_persons_own_latest_first_searched(citas, thread, luis, ana):
    reply(luis, thread, text="Para la cena", to=[{"address": "reservas@cliente.example", "name": "Lucía"}])
    save(luis, account_id=str(citas.id), to=[{"address": "pedidos@proveedor.example"}], subject="Pedido de cítricos")
    save(ana, account_id=str(citas.id), subject="El de Ana")

    mine = run("email_inbox.draft.list", {}, as_person(luis))
    found = run("email_inbox.draft.list", {"search": "citricos"}, as_person(luis))

    assert [row.subject for row in mine.rows] == ["Pedido de cítricos", "Re: Cena"]
    assert mine.total == 2
    assert [row.subject for row in found.rows] == ["Pedido de cítricos"]
    assert mine.rows[1].to[0].address == "reservas@cliente.example"


def test_one_on_its_way_is_not_among_the_drafts(citas, thread, luis):
    out = reply(luis, thread)
    Draft.objects.filter(pk=out.id).update(status=Draft.Status.SENDING, send_at=timezone.now())

    assert run("email_inbox.draft.list", {}, as_person(luis)).rows == []
    assert run("email_inbox.draft.for_conversation", {"conversation_id": str(thread.id)}, as_person(luis)).draft is None


def test_the_list_of_conversations_marks_whose_draft_each_one_has(citas, thread, luis, ana):
    reply(luis, thread)

    rows = run("email_inbox.conversation.list", {}, as_person(ana)).rows

    assert [(row.draft_author_id, row.draft_author_name) for row in rows] == [(luis.person.id, "Luis Gil")]


# ── Throwing it away and taking it ──────────────────────────────────────────────────────────────────────────────────


def test_its_author_throws_it_away_with_its_files(citas, thread, luis):
    out = reply(luis, thread, attachments=[{"name": "a.txt", "data": b64(b"a")}])

    run("email_inbox.draft.discard", {"id": str(out.id)}, as_person(luis))

    assert not Draft.objects.exists() and not OutgoingFile.objects.exists()
    assert events("email_inbox.draft.discarded") == [
        {"id": str(out.id), "conversation_id": str(thread.id), "account_id": str(citas.id)}
    ]


def test_nobody_else_throws_it_away(citas, thread, luis, ana):
    out = reply(luis, thread)

    with pytest.raises(Conflict) as refused:
        run("email_inbox.draft.discard", {"id": str(out.id)}, as_person(ana))

    assert refused.value.code == "email_inbox.draft_not_yours"


def test_anybody_who_may_answer_takes_it_and_it_is_theirs(citas, thread, luis, ana):
    out = reply(luis, thread, text="Empezado por Luis")

    taken = run("email_inbox.draft.take", {"id": str(out.id)}, as_person(ana))

    assert (taken.mine, taken.author_name, taken.text, taken.version) == (True, "Ana Ruiz", "Empezado por Luis", 2)
    assert Draft.objects.get().author == ana.person
    assert events("email_inbox.draft.taken") == [
        {"id": str(out.id), "conversation_id": str(thread.id), "account_id": str(citas.id)}
    ]
    with pytest.raises(Conflict) as refused:
        reply(luis, thread, text="Luis sigue", send_key=str(out.send_key), version=1)
    assert refused.value.code == "email_inbox.draft_not_yours"


def test_taking_ones_own_changes_nothing(citas, thread, luis):
    out = reply(luis, thread)

    taken = run("email_inbox.draft.take", {"id": str(out.id)}, as_person(luis))

    assert taken.version == 1 and events("email_inbox.draft.taken") == []


def test_a_new_email_moves_to_another_account_of_the_person(citas, luis, make_user):
    pedidos = make_account("pedidos@salon.example", people=(luis.person,))
    first = save(luis, account_id=str(citas.id), subject="Pedido")

    moved = save(luis, account_id=str(pedidos.id), subject="Pedido", send_key=str(first.send_key), version=1)

    assert (moved.account_id, moved.account_address, moved.version) == (pedidos.id, "pedidos@salon.example", 2)
    other = make_account("info@salon.example", people=(make_user("pablo").person,))
    with pytest.raises(NotFound):
        save(luis, account_id=str(other.id), send_key=str(first.send_key), version=2)
