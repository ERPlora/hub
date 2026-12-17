"""Drafts (EMAIL_INBOX-F24, F25, F26): what is written in the Hub is kept as its author leaves it, a reply's for the team
that sees the conversation and a new email's for its author alone; only its author changes it, sends it or throws it
away, and anybody who may answer takes it. One draft is written in a conversation at a time; a disconnected account
takes its drafts and their files with it."""

import base64
import dataclasses
import uuid

import pydantic
import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload, NotFound

from apps.email_inbox.models import Draft, OutgoingFile

from base.sensitive import VIEW_CUSTOMER_CONTACT

from .conftest import HUB_DB, as_person, events, make_account, make_conversation, make_message, run, violates

pytestmark = HUB_DB


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


def save(user, **fields):
    payload = {"send_key": str(fields.pop("send_key", uuid.uuid4())), "version": 0, **fields}
    return run("email_inbox.draft.save", payload, as_person(user))


def reply(user, lucia, text="El viernes tenemos sitio.", **fields):
    return save(user, conversation_id=str(lucia.id), text=text, **fields)


# ── The model ───────────────────────────────────────────────────────────────────────────────────────────────────────


def test_one_draft_is_written_in_a_conversation_at_a_time(citas, lucia, luis, ana):
    Draft.objects.create(account=citas, conversation=lucia, author=luis.person, send_key=uuid.uuid4())

    assert violates(
        "email_inbox_draft_one_per_conversation",
        lambda: Draft.objects.create(account=citas, conversation=lucia, author=ana.person, send_key=uuid.uuid4()),
    )


def test_one_on_its_way_holds_its_conversation_and_new_emails_are_many(citas, lucia, luis):
    sending = Draft.Status.SENDING
    Draft.objects.create(account=citas, conversation=lucia, author=luis.person, send_key=uuid.uuid4(), status=sending)
    Draft.objects.create(account=citas, author=luis.person, send_key=uuid.uuid4())
    Draft.objects.create(account=citas, author=luis.person, send_key=uuid.uuid4())

    assert violates(
        "email_inbox_draft_one_per_conversation",
        lambda: Draft.objects.create(account=citas, conversation=lucia, author=luis.person, send_key=uuid.uuid4()),
    )
    assert Draft.objects.count() == 3


def test_disconnecting_the_account_takes_its_drafts_and_their_files(citas, lucia, luis):
    draft = reply(luis, lucia, attachments=[{"name": "menu.pdf", "content_type": "application/pdf", "data": b64(b"%PDF")}])

    run("email_inbox.account.disconnect", {"account_id": str(citas.id)})

    assert not Draft.objects.filter(pk=draft.id).exists()
    assert not OutgoingFile.objects.exists()


# ── Saving ──────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_reply_is_kept_as_its_author_leaves_it_answering_the_last_email(citas, lucia, luis):
    to = [{"address": "reservas@cliente.example", "name": "Lucía"}]
    out = reply(luis, lucia, to=to, cc=[{"address": "jorge@cliente.example"}])

    draft = Draft.objects.get(pk=out.id)
    assert (draft.account, draft.conversation, draft.author) == (citas, lucia, luis.person)
    assert draft.answers == lucia.messages.get()
    assert (draft.to, draft.cc) == (to, [{"address": "jorge@cliente.example", "name": ""}])
    assert (draft.text, draft.status, draft.version) == ("El viernes tenemos sitio.", "draft", 1)
    assert (out.mine, out.author_name, out.account_address, out.version) == (True, "Luis Gil", "citas@salon.example", 1)
    assert events("email_inbox.draft.created") == [
        {"id": str(draft.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]
    assert events("email_inbox.draft.saved") == []


def test_a_new_email_is_kept_for_its_account_without_a_conversation(citas, luis):
    out = save(luis, account_id=str(citas.id), to=[{"address": "pedidos@proveedor.example"}], subject="Pedido")

    draft = Draft.objects.get(pk=out.id)
    assert (draft.conversation, draft.answers, draft.subject) == (None, None, "Pedido")
    assert out.conversation_id is None


def test_each_save_raises_its_version_and_only_a_change_is_told(citas, lucia, luis):
    first = reply(luis, lucia, text="Hola")
    key = str(first.send_key)

    second = reply(luis, lucia, text="Hola, Lucía", send_key=key, version=1)
    same = reply(luis, lucia, text="Hola, Lucía", send_key=key, version=2)

    assert (second.id, second.version, same.version) == (first.id, 2, 2)
    assert (len(events("email_inbox.draft.created")), len(events("email_inbox.draft.saved"))) == (1, 1)


def test_a_save_based_on_an_older_version_is_refused_not_written_over(citas, lucia, luis):
    first = reply(luis, lucia, text="Desde el móvil")
    reply(luis, lucia, text="Desde el ordenador", send_key=str(first.send_key), version=1)

    with pytest.raises(Conflict) as refused:
        reply(luis, lucia, text="Otra vez desde el móvil", send_key=str(first.send_key), version=1)

    assert refused.value.code == "email_inbox.draft_changed"
    assert Draft.objects.get(pk=first.id).text == "Desde el ordenador"


def test_a_second_reply_in_the_same_conversation_is_refused_while_the_first_is_kept(citas, lucia, luis, ana):
    reply(luis, lucia, text="Lo escribe Luis")

    with pytest.raises(Conflict) as refused:
        reply(ana, lucia, text="Lo escribe Ana")

    assert refused.value.code == "email_inbox.draft_changed"


def test_no_reply_is_started_while_one_is_on_its_way_and_it_says_why(citas, lucia, luis, ana):
    out = reply(luis, lucia, to=[{"address": "reservas@cliente.example"}])
    run("email_inbox.draft.send", {"id": str(out.id), "version": 1}, as_person(luis))

    with pytest.raises(Conflict) as refused:
        reply(ana, lucia, text="Lo escribe Ana")

    assert refused.value.code == "email_inbox.reply_on_its_way"
    assert "on its way" in refused.value.message


def test_a_reply_started_without_its_addresses_goes_to_whom_the_email_asks(citas, lucia, luis):
    out = reply(luis, lucia, to=None, cc=None)

    assert Draft.objects.get(pk=out.id).to == [{"address": "reservas@cliente.example", "name": "Lucía"}]
    assert Draft.objects.get(pk=out.id).cc == []


def test_only_its_author_changes_it(citas, lucia, luis, ana):
    first = reply(luis, lucia, text="Lo escribe Luis")

    with pytest.raises(Conflict) as refused:
        reply(ana, lucia, text="Lo cambia Ana", send_key=str(first.send_key), version=1)

    assert refused.value.code == "email_inbox.draft_not_yours"
    assert "Luis Gil" in refused.value.message


def test_one_that_is_gone_is_said_so(citas, lucia, luis):
    first = reply(luis, lucia)
    run("email_inbox.draft.discard", {"id": str(first.id)}, as_person(luis))

    with pytest.raises(Conflict) as refused:
        reply(luis, lucia, text="Sigo", send_key=str(first.send_key), version=1)

    assert refused.value.code == "email_inbox.draft_gone"


def test_files_are_kept_with_it_and_those_left_out_go(citas, lucia, luis):
    pdf = {"name": "menu.pdf", "content_type": "application/pdf", "data": b64(b"%PDF-menu")}
    png = {"name": "sala.png", "content_type": "image/png", "data": b64(b"PNG")}
    first = reply(luis, lucia, attachments=[pdf, png])
    menu = next(file for file in first.attachments if file.name == "menu.pdf")

    second = reply(luis, lucia, send_key=str(first.send_key), version=1, kept_files=[str(menu.id)])

    assert [(file.name, file.size) for file in second.attachments] == [("menu.pdf", 9)]
    assert list(OutgoingFile.objects.values_list("name", "message")) == [("menu.pdf", None)]


def test_a_file_of_another_draft_is_not_taken(citas, lucia, luis):
    other = save(luis, account_id=str(citas.id), attachments=[{"name": "a.txt", "data": b64(b"a")}])

    out = reply(luis, lucia, kept_files=[str(other.attachments[0].id)])

    assert out.attachments == []
    assert OutgoingFile.objects.get().draft_id == other.id


def test_the_files_of_a_draft_weigh_25_mb_at_most_all_of_them(citas, lucia, luis, monkeypatch):
    monkeypatch.setattr("apps.email_inbox.services.drafts.MAX_ATTACHMENTS", 10)
    first = reply(luis, lucia, attachments=[{"name": "a.txt", "data": b64(b"123456")}])

    with pytest.raises(InvalidPayload) as refused:
        reply(
            luis,
            lucia,
            send_key=str(first.send_key),
            version=1,
            kept_files=[str(first.attachments[0].id)],
            attachments=[{"name": "b.txt", "data": b64(b"123456")}],
        )

    assert "attachments" in refused.value.fields


def test_a_reply_or_a_new_email_never_both(citas, lucia, luis):
    with pytest.raises(pydantic.ValidationError):
        save(luis, conversation_id=str(lucia.id), account_id=str(citas.id))


def test_an_account_out_of_reach_is_as_if_it_did_not_exist(make_user, luis):
    stranger = make_user("pablo", first_name="Pablo")
    other = make_account("info@salon.example", people=(stranger.person,))

    with pytest.raises(NotFound):
        save(luis, account_id=str(other.id))


def test_a_key_whose_email_already_left_is_not_a_new_draft(citas, lucia, luis):
    make_message(lucia, "x@salon.example", send_key=uuid.UUID("018f0000-0000-7000-8000-000000000001"))

    with pytest.raises(Conflict) as refused:
        reply(luis, lucia, send_key="018f0000-0000-7000-8000-000000000001")

    assert refused.value.code == "email_inbox.already_sent"


# ── Reading ─────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_conversation_tells_its_draft_to_whoever_sees_it_and_where_a_reply_goes(citas, lucia, luis, ana):
    out = reply(luis, lucia, text="Lo escribe Luis")

    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(ana))

    assert (seen.draft.id, seen.draft.mine, seen.draft.author_name, seen.draft.text) == (
        out.id,
        False,
        "Luis Gil",
        "Lo escribe Luis",
    )
    assert [(row.address, row.name) for row in seen.reply_to] == [("reservas@cliente.example", "Lucía")]


def test_a_conversation_without_a_draft_still_says_where_a_reply_goes(citas, lucia, luis):
    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(luis))

    assert seen.draft is None
    assert [row.address for row in seen.reply_to] == ["reservas@cliente.example"]


def test_a_new_email_is_seen_by_its_author_alone(citas, luis, ana):
    out = save(luis, account_id=str(citas.id), subject="Pedido")

    assert run("email_inbox.draft.get", {"id": str(out.id)}, as_person(luis)).subject == "Pedido"
    with pytest.raises(NotFound):
        run("email_inbox.draft.get", {"id": str(out.id)}, as_person(ana))


def test_drafts_lists_the_persons_own_latest_first_searched(citas, lucia, luis, ana):
    reply(luis, lucia, text="Para la cena", to=[{"address": "reservas@cliente.example", "name": "Lucía"}])
    save(luis, account_id=str(citas.id), to=[{"address": "pedidos@proveedor.example"}], subject="Pedido de cítricos")
    save(ana, account_id=str(citas.id), subject="El de Ana")

    mine = run("email_inbox.draft.list", {}, as_person(luis))
    found = run("email_inbox.draft.list", {"search": "citricos"}, as_person(luis))

    assert [row.subject for row in mine.rows] == ["Pedido de cítricos", "Re: Cena"]
    assert mine.total == 2
    assert [row.subject for row in found.rows] == ["Pedido de cítricos"]
    assert mine.rows[1].to[0].address == "reservas@cliente.example"


def test_one_on_its_way_is_not_among_the_drafts_and_its_conversation_shows_it_to_all(citas, lucia, luis, ana):
    out = reply(luis, lucia)
    Draft.objects.filter(pk=out.id).update(status=Draft.Status.SENDING, send_at=timezone.now())

    assert run("email_inbox.draft.list", {}, as_person(luis)).rows == []
    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(ana)).draft
    assert (seen.id, seen.status, seen.author_name, seen.mine) == (out.id, "sending", "Luis Gil", False)


def test_the_list_of_conversations_marks_whose_draft_each_one_has_also_on_its_way(citas, lucia, luis, ana):
    out = reply(luis, lucia)

    rows = run("email_inbox.conversation.list", {}, as_person(ana)).rows
    Draft.objects.filter(pk=out.id).update(status=Draft.Status.SENDING, send_at=timezone.now())
    sending = run("email_inbox.conversation.list", {}, as_person(ana)).rows

    assert [(row.draft_author_id, row.draft_author_name) for row in rows] == [(luis.person.id, "Luis Gil")]
    assert [(row.draft_author_id, row.draft_author_name) for row in sending] == [(luis.person.id, "Luis Gil")]


# ── Throwing it away and taking it ──────────────────────────────────────────────────────────────────────────────────


def test_its_author_throws_it_away_with_its_files(citas, lucia, luis):
    out = reply(luis, lucia, attachments=[{"name": "a.txt", "data": b64(b"a")}])

    run("email_inbox.draft.discard", {"id": str(out.id)}, as_person(luis))

    assert not Draft.objects.exists() and not OutgoingFile.objects.exists()
    assert events("email_inbox.draft.discarded") == [
        {"id": str(out.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]


def test_nobody_else_throws_it_away(citas, lucia, luis, ana):
    out = reply(luis, lucia)

    with pytest.raises(Conflict) as refused:
        run("email_inbox.draft.discard", {"id": str(out.id)}, as_person(ana))

    assert refused.value.code == "email_inbox.draft_not_yours"


def test_anybody_who_may_answer_takes_it_and_it_is_theirs(citas, lucia, luis, ana):
    out = reply(luis, lucia, text="Empezado por Luis")

    taken = run("email_inbox.draft.take", {"id": str(out.id)}, as_person(ana))

    assert (taken.mine, taken.author_name, taken.text, taken.version) == (True, "Ana Ruiz", "Empezado por Luis", 2)
    assert Draft.objects.get().author == ana.person
    assert events("email_inbox.draft.taken") == [
        {"id": str(out.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]
    with pytest.raises(Conflict) as refused:
        reply(luis, lucia, text="Luis sigue", send_key=str(out.send_key), version=1)
    assert refused.value.code == "email_inbox.draft_not_yours"


def test_taking_ones_own_changes_nothing(citas, lucia, luis):
    out = reply(luis, lucia)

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


# ── Bcc and reply to all ────────────────────────────────────────────────────────────────────────────────────────────

JEFA = {"address": "jefa@salon.example", "name": "Marta"}


def test_bcc_is_kept_and_left_out_it_stays_as_it_was(citas, lucia, luis):
    draft = reply(luis, lucia, to=[{"address": "lucia@cliente.example"}], bcc=[JEFA])

    again = reply(luis, lucia, text="Cambio", to=[{"address": "lucia@cliente.example"}], bcc=None,
                  send_key=draft.send_key, version=draft.version)

    assert [entry.model_dump() for entry in again.bcc] == [JEFA]
    assert Draft.objects.get(pk=draft.id).bcc == [JEFA]


def test_whoever_does_not_see_the_customers_addresses_reads_no_bcc(citas, lucia, luis, ana):
    draft = reply(luis, lucia, to=[{"address": "lucia@cliente.example"}], bcc=[JEFA])
    hidden = dataclasses.replace(as_person(ana), permissions=as_person(ana).permissions - {VIEW_CUSTOMER_CONTACT})

    read = run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, hidden)

    assert read.draft.id == draft.id and read.draft.bcc is None


def everyone(lucia):
    """Lucía's last email went to the account, to Eva and to Lucía herself, with Luis in copy."""
    return make_message(
        lucia,
        "m2@cliente.example",
        from_address="lucia@cliente.example",
        from_name="Lucía Ferrer",
        to=[{"address": "CITAS@salon.example", "name": ""}, {"address": "eva@cliente.example", "name": "Eva"}],
        cc=[{"address": "luis@proveedor.example", "name": "Luis"}, {"address": "reservas@cliente.example", "name": ""}],
        reply_to=[{"address": "reservas@cliente.example", "name": "Lucía"}],
        sent_at=timezone.now(),
    )


def test_a_reply_to_all_goes_to_whom_the_email_asks_with_everyone_else_in_copy(citas, lucia, luis):
    everyone(lucia)

    draft = reply(luis, lucia, to=None, cc=None, reply_all=True)

    assert [entry.address for entry in draft.to] == ["reservas@cliente.example"]
    assert [(entry.address, entry.name) for entry in draft.cc] == [
        ("eva@cliente.example", "Eva"),
        ("luis@proveedor.example", "Luis"),
    ]


def test_a_plain_reply_copies_nobody(citas, lucia, luis):
    everyone(lucia)

    assert reply(luis, lucia, to=None, cc=None).cc == []


def test_a_reply_answers_the_email_it_was_started_on(citas, lucia, luis):
    later = everyone(lucia)
    first = lucia.messages.get(message_id="m1@cliente.example")

    draft = reply(luis, lucia, to=None, cc=None, reply_all=True, answers_id=str(first.id))

    assert draft.answers_id == first.id
    assert (draft.cc, later.id != first.id) == ([], True)


def test_an_email_of_another_conversation_is_not_answered(citas, lucia, luis):
    other = make_message(make_conversation(citas, "eva@cliente.example"), "m9@cliente.example")

    with pytest.raises(NotFound):
        reply(luis, lucia, answers_id=str(other.id))

    assert not Draft.objects.exists()


def again(user, lucia, draft, **fields):
    return reply(user, lucia, send_key=draft.send_key, version=draft.version, **fields)


def test_a_reply_switched_to_reply_all_copies_everyone_else_and_back_copies_nobody(citas, lucia, luis):
    everyone(lucia)
    draft = reply(luis, lucia, to=None, cc=None)

    all_of_them = again(luis, lucia, draft, to=None, cc=None, reply_all=True)
    back = again(luis, lucia, all_of_them, to=None, cc=[])

    assert [entry.address for entry in all_of_them.cc] == ["eva@cliente.example", "luis@proveedor.example"]
    assert [entry.address for entry in all_of_them.to] == ["reservas@cliente.example"]
    assert back.cc == []


def test_a_reply_moved_to_another_email_answers_it_and_goes_to_whom_it_asks(citas, lucia, luis):
    later = make_message(lucia, "m3@cliente.example", from_address="eva@cliente.example", from_name="Eva",
                         sent_at=timezone.now())
    first = lucia.messages.get(message_id="m1@cliente.example")
    draft = reply(luis, lucia, to=None, cc=None)
    assert draft.answers_id == later.id

    moved = again(luis, lucia, draft, to=None, cc=None, answers_id=str(first.id))

    assert moved.answers_id == first.id
    assert [entry.address for entry in moved.to] == ["reservas@cliente.example"]
    assert moved.version == draft.version + 1


def test_a_reply_says_whether_it_answers_all_until_it_is_turned_back(citas, lucia, luis):
    everyone(lucia)
    draft = reply(luis, lucia, to=None, cc=None, reply_all=True)
    assert (draft.reply_all, Draft.objects.get(pk=draft.id).reply_all) == (True, True)

    kept = again(luis, lucia, draft, text="Hola a todos", to=None, cc=None)
    back = again(luis, lucia, kept, to=None, cc=[], reply_all=False)

    assert (kept.reply_all, [entry.address for entry in kept.cc]) == (True, ["eva@cliente.example", "luis@proveedor.example"])
    assert (back.reply_all, back.cc) == (False, [])
