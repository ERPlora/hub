"""The team's internal notes on a conversation (EMAIL_INBOX-F17): the other side never sees them and they never go to
the mailbox; each says who wrote it, by name; its author, a manager, an admin and the owner delete it, an employee
never somebody else's."""

import pytest
from live.errors import NotFound, PermissionDenied

from apps.email_inbox.models import Note

from .conftest import HUB_DB, NOW, as_person, events, make_account, make_conversation, run

pytestmark = HUB_DB


@pytest.fixture
def desk(make_user):
    luis = make_user("luis", first_name="Luis", email="luis@salon.example")
    marta = make_user("marta", first_name="Marta")
    sara = make_user("sara", first_name="Sara", role="hub_manager")
    diego = make_user("diego")
    citas = make_account("citas@salon.example", people=(luis.person, marta.person, sara.person))
    make_account("info@salon.example", people=(diego.person,))
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana", last_message_at=NOW)
    return {"luis": luis, "marta": marta, "sara": sara, "diego": diego, "ana": ana}


def add(user, text: str, conversation: str = "Ana"):
    return run("email_inbox.note.add", {"conversation": conversation, "text": text}, as_person(user))


def test_a_note_says_who_wrote_it_by_name_and_is_told_by_ids(desk):
    note = add(desk["luis"], "Llamarla después de las cinco")
    assert (note.text, note.author_id, note.author_name, note.can_delete) == (
        "Llamarla después de las cinco",
        desk["luis"].person.id,
        "Luis",
        True,
    )
    assert events("email_inbox.note.added") == [
        {"id": str(note.id), "conversation_id": str(desk["ana"].id), "account_id": str(desk["ana"].account_id)}
    ]


def test_the_notes_newest_first_and_who_may_delete_each(desk):
    first = add(desk["luis"], "Primera")
    second = add(desk["marta"], "Segunda")
    marta = run("email_inbox.note.list", {"id": str(desk["ana"].id)}, as_person(desk["marta"])).rows
    assert [(row.id, row.can_delete) for row in marta] == [(second.id, True), (first.id, False)]
    manager = run("email_inbox.note.list", {"conversation": "Ana"}, as_person(desk["sara"], role="hub_manager")).rows
    assert [row.can_delete for row in manager] == [True, True]


def test_an_employee_deletes_her_own_note_but_never_somebody_else_s(desk):
    note = add(desk["luis"], "Ojo con la señal")
    with pytest.raises(PermissionDenied):
        run("email_inbox.note.delete", {"id": str(note.id)}, as_person(desk["marta"]))
    assert Note.objects.filter(pk=note.id).exists()
    assert run("email_inbox.note.delete", {"id": str(note.id)}, as_person(desk["luis"])).id == note.id
    assert not Note.objects.filter(pk=note.id).exists()
    assert events("email_inbox.note.deleted") == [
        {"id": str(note.id), "conversation_id": str(desk["ana"].id), "account_id": str(desk["ana"].account_id)}
    ]


def test_a_manager_deletes_anybody_s_note(desk):
    note = add(desk["luis"], "Nota de Luis")
    run("email_inbox.note.delete", {"id": str(note.id)}, as_person(desk["sara"], role="hub_manager"))
    assert not Note.objects.exists()


def test_the_notes_of_an_account_out_of_reach_are_as_if_they_did_not_exist(desk):
    note = add(desk["luis"], "Solo para citas@")
    diego = as_person(desk["diego"], role="hub_owner")
    with pytest.raises(NotFound) as listed:
        run("email_inbox.note.list", {"id": str(desk["ana"].id)}, diego)
    assert listed.value.code == "email_inbox.no_access"
    for name in ("email_inbox.note.delete", "email_inbox.note.get"):
        with pytest.raises(NotFound) as excinfo:
            run(name, {"id": str(note.id)}, diego)
        assert excinfo.value.code == "email_inbox.note_not_found", name
    with pytest.raises(NotFound):
        run("email_inbox.note.add", {"id": str(desk["ana"].id), "text": "Hola"}, diego)
    assert Note.objects.count() == 1


def test_the_card_of_a_deletion_names_the_note_by_its_text(desk):
    note = add(desk["luis"], "Prefiere los martes")
    assert run("email_inbox.note.get", {"id": str(note.id)}, as_person(desk["marta"])).text == "Prefiere los martes"
