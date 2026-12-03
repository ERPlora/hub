"""The inbox's list and one conversation (EMAIL_INBOX-F09, F11): the conversations of the accounts one has access to,
by view, latest first, searched, filtered and ordered, with the unread figures the screen paints; a conversation named
by its id, its contact or its subject, as the assistant names it. What is of an account out of reach is answered as
if it did not exist."""

import datetime as dt

import pytest
from live.errors import Conflict, NotFound
from pydantic import ValidationError

from apps.email_inbox.models import Account
from apps.email_inbox.queries.conversations import masked_address

from .conftest import HUB_DB, NOW, as_person, make_account, make_conversation, make_message, run

pytestmark = HUB_DB

LIST = "email_inbox.conversation.list"
DETAIL = "email_inbox.conversation.detail"
HOUR = dt.timedelta(hours=1)


@pytest.fixture
def inbox(make_user):
    """Marta answers citas@; Diego answers info@. Citas@ has Ana (unread, waiting), Reformas Lema (pending, answered)
    and a newsletter in «Other»; info@ has Pedro."""
    marta, diego = make_user("marta", first_name="Marta"), make_user("diego", first_name="Diego")
    citas = make_account("citas@salon.example", people=(marta.person,))
    info = make_account("info@salon.example", people=(diego.person,))
    ana = make_conversation(
        citas,
        "Ana@Cliente.example",
        contact_name="Ana",
        subject="Cita del jueves",
        last_message_at=NOW - HOUR,
        last_inbound_at=NOW - HOUR,
        last_message_direction="inbound",
        unread_count=2,
    )
    make_message(ana, "a1@cliente.example", text="¿Tenéis hueco el jueves por la tarde?")
    lema = make_conversation(
        citas,
        "obras@reformaslema.example",
        contact_name="Reformas Lema",
        subject="Presupuesto de la cocina",
        status="pending",
        last_message_at=NOW - 2 * HOUR,
        last_inbound_at=NOW - 3 * HOUR,
        last_message_direction="outbound",
    )
    news = make_conversation(
        citas,
        "news@tienda.example",
        contact_name="Tienda",
        view="other",
        unread_count=1,
        last_message_at=NOW - 3 * HOUR,
        last_inbound_at=NOW - 3 * HOUR,
        last_message_direction="inbound",
    )
    pedro = make_conversation(info, "pedro@cliente.example", contact_name="Pedro", last_message_at=NOW, unread_count=1)
    return {
        "marta": marta,
        "diego": diego,
        "citas": citas,
        "info": info,
        "ana": ana,
        "lema": lema,
        "news": news,
        "pedro": pedro,
    }


def listed(ctx, **params) -> list[str]:
    return [row.display_name for row in run(LIST, params, ctx).rows]


# ── The list ──────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_one_sees_the_conversations_of_the_accounts_one_reaches_latest_first(inbox):
    marta = as_person(inbox["marta"])
    assert listed(marta) == ["Ana", "Reformas Lema"]
    assert listed(marta, view="other") == ["Tienda"]
    assert listed(as_person(inbox["diego"])) == ["Pedro"]
    row = run(LIST, {}, marta).rows[0]
    assert (row.account_id, row.account_address, row.status, row.view, row.channel) == (
        inbox["citas"].id,
        "citas@salon.example",
        "open",
        "important",
        "email",
    )


def test_one_account_is_chosen_and_one_out_of_reach_is_as_if_it_did_not_exist(inbox):
    marta = as_person(inbox["marta"])
    assert listed(marta, account_id=str(inbox["citas"].id)) == ["Ana", "Reformas Lema"]
    with pytest.raises(NotFound) as excinfo:
        run(LIST, {"account_id": str(inbox["info"].id)}, marta)
    assert excinfo.value.code == "email_inbox.no_access"


def test_the_unread_figures_of_each_account_and_view_come_with_the_list(inbox):
    page = run(LIST, {}, as_person(inbox["marta"]))
    assert [(row.account_id, row.important, row.other) for row in page.unread] == [(inbox["citas"].id, 1, 1)]
    # Searching or filtering does not change them: they paint the accounts and the views.
    assert run(LIST, {"search": "Lema"}, as_person(inbox["marta"])).unread == page.unread


@pytest.mark.parametrize(
    ("said", "found"),
    [
        ("ana", ["Ana"]),
        ("lema", ["Reformas Lema"]),
        ("cocina", ["Reformas Lema"]),
        ("hueco el jueves", ["Ana"]),
        ("ana@cliente", ["Ana"]),
        ("nadie", []),
    ],
)
def test_the_search_looks_into_the_contact_the_subject_and_the_text(inbox, said, found):
    assert listed(as_person(inbox["marta"], role="hub_owner"), search=said) == found


def test_the_search_finds_the_joined_card_by_its_name(inbox):
    card = run("customer.customer.create", {"name": "Ana López Ruiz", "email": "ana@cliente.example"})
    inbox["ana"].customer_id = card.id
    inbox["ana"].save(update_fields=["customer"])
    assert listed(as_person(inbox["marta"]), search="lópez") == ["Ana López Ruiz"]


def test_the_filters(inbox):
    marta = as_person(inbox["marta"])
    inbox["lema"].assigned_to = inbox["marta"].person
    inbox["lema"].save(update_fields=["assigned_to"])
    assert listed(marta, status="pending") == ["Reformas Lema"]
    assert listed(marta, assigned="me") == ["Reformas Lema"]
    assert listed(marta, assigned="none") == ["Ana"]
    assert listed(marta, assigned=str(inbox["marta"].person.id)) == ["Reformas Lema"]
    assert listed(marta, unread=True) == ["Ana"]
    assert listed(marta, unread=False) == ["Reformas Lema"]
    assert listed(marta, awaiting_reply=True) == ["Ana"]
    assert listed(marta, awaiting_reply=False) == ["Reformas Lema"]


def test_waiting_for_an_answer_is_an_open_conversation_whose_last_email_is_the_other_side_s(inbox):
    inbox["ana"].status = "closed"
    inbox["ana"].save(update_fields=["status"])
    assert listed(as_person(inbox["marta"]), awaiting_reply=True) == []


def test_received_since_a_day_counts_on_the_business_s_clock(inbox):
    # 15 October starts at 22:00 UTC of the 14th in Madrid: 22:30 UTC is that day, 21:30 UTC the day before.
    inbox["ana"].last_inbound_at = dt.datetime(2026, 10, 14, 22, 30, tzinfo=dt.UTC)
    inbox["ana"].save(update_fields=["last_inbound_at"])
    inbox["lema"].last_inbound_at = dt.datetime(2026, 10, 14, 21, 30, tzinfo=dt.UTC)
    inbox["lema"].save(update_fields=["last_inbound_at"])
    assert listed(as_person(inbox["marta"]), received_since="2026-10-15") == ["Ana"]


def test_the_customer_filter(inbox):
    card = run("customer.customer.create", {"name": "Lema SL"})
    inbox["lema"].customer_id = card.id
    inbox["lema"].save(update_fields=["customer"])
    assert listed(as_person(inbox["marta"]), customer_id=str(card.id)) == ["Lema SL"]
    run("customer.customer.delete", {"id": str(card.id)})
    assert listed(as_person(inbox["marta"]), customer_id=str(card.id)) == []


def test_oldest_first_and_pages_of_at_most_a_hundred(inbox):
    marta = as_person(inbox["marta"])
    assert listed(marta, order="oldest") == ["Reformas Lema", "Ana"]
    page = run(LIST, {"limit": 1, "offset": 1}, marta)
    assert ([row.display_name for row in page.rows], page.total, page.limit, page.offset) == (["Reformas Lema"], 2, 1, 1)
    with pytest.raises(ValidationError):
        run(LIST, {"limit": 101}, marta)


def test_a_tie_in_time_is_settled_by_the_id(inbox):
    inbox["lema"].last_message_at = inbox["ana"].last_message_at
    inbox["lema"].save(update_fields=["last_message_at"])
    rows = run(LIST, {}, as_person(inbox["marta"])).rows
    assert [row.id for row in rows] == sorted([inbox["ana"].id, inbox["lema"].id], reverse=True)


# ── One conversation ──────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_detail_by_its_id(inbox):
    detail = run(DETAIL, {"id": str(inbox["ana"].id)}, as_person(inbox["marta"]))
    assert (detail.display_name, detail.subject, detail.unread_count, detail.awaiting_reply) == (
        "Ana",
        "Cita del jueves",
        2,
        True,
    )


def test_a_conversation_out_of_reach_is_as_if_it_did_not_exist(inbox):
    with pytest.raises(NotFound) as excinfo:
        run(DETAIL, {"id": str(inbox["pedro"].id)}, as_person(inbox["marta"]))
    assert excinfo.value.code == "email_inbox.no_access"
    with pytest.raises(NotFound) as by_name:
        run(DETAIL, {"conversation": "Pedro"}, as_person(inbox["marta"]))
    assert by_name.value.code == "email_inbox.conversation_not_found"


@pytest.mark.parametrize("said", ["ana", "  ÁNA ", "Cita del jueves", "ana@cliente.example"])
def test_the_assistant_names_a_conversation_by_its_contact_its_subject_or_its_address(inbox, said):
    owner = as_person(inbox["marta"], role="hub_owner")
    assert run(DETAIL, {"conversation": said}, owner).id == inbox["ana"].id


def test_a_card_s_name_names_its_conversation(inbox):
    card = run("customer.customer.create", {"name": "Lema Construcciones"})
    inbox["lema"].customer_id = card.id
    inbox["lema"].save(update_fields=["customer"])
    assert run(DETAIL, {"conversation": "lema construcciones"}, as_person(inbox["marta"])).id == inbox["lema"].id


def test_several_threads_of_one_contact_name_her_latest(inbox):
    older = make_conversation(inbox["citas"], "ana@cliente.example", contact_name="Ana", last_message_at=NOW - 9 * HOUR)
    assert older.id != inbox["ana"].id
    assert run(DETAIL, {"conversation": "Ana"}, as_person(inbox["marta"])).id == inbox["ana"].id


def test_two_people_of_one_name_are_asked_apart(inbox):
    make_conversation(inbox["citas"], "ana.ruiz@otra.example", contact_name="Ana", last_message_at=NOW)
    with pytest.raises(Conflict) as excinfo:
        run(DETAIL, {"conversation": "Ana"}, as_person(inbox["marta"]))
    assert excinfo.value.code == "email_inbox.conversation_ambiguous"


def test_a_deleted_card_counts_as_none(inbox):
    card = run("customer.customer.create", {"name": "Ana López"})
    inbox["ana"].customer_id = card.id
    inbox["ana"].save(update_fields=["customer"])
    run("customer.customer.delete", {"id": str(card.id)})
    detail = run(DETAIL, {"id": str(inbox["ana"].id)}, as_person(inbox["marta"]))
    assert (detail.customer_id, detail.customer_name, detail.display_name) == (None, "", "Ana")


def test_an_address_is_masked_as_the_shared_inboxes_mask_it():
    assert masked_address("ana.lopez@gmail.com") == "a•••@gmail.com"
    assert masked_address("") == ""


def test_an_account_whose_password_was_rejected_still_lists_its_conversations(inbox):
    Account.objects.filter(pk=inbox["citas"].pk).update(status=Account.Status.PASSWORD_REJECTED)
    assert listed(as_person(inbox["marta"])) == ["Ana", "Reformas Lema"]
