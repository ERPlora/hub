"""The inbox's migrations: in step with the models, 0003 and 0004 both ways, 0005, which writes down who assigned a
conversation, and 0007, which takes the chat out. Forward, an account gains how it is reached (IMAP and SMTP, or
Microsoft Graph), the sealed grant and who signed in of a Microsoft one, whose server fields stay empty; a folder gains
the link its reading through Graph was left at, and an email its id at Microsoft. The code already running keeps writing
meanwhile: what it does not name takes the database's default. Back, the Microsoft accounts leave first (0004, a
migration of its own), with everything of theirs, so the server fields are required again; every other account stays.
0007 takes the chat's marks out of the state and leaves their columns in the database, with a default there, for the
code of before; the one chat's account a business could have is no longer a constraint. 0008 turns the emails the chat
left into emails of the mailbox, where their copy went, with nothing left to hand over. 0009 drops those columns, and
going back brings them again as 0007 left them, each with its default in the database. 0010 lets a conversation
hold scheduled emails beside its one reply, and back keeps every one of them as a draft. 0011 gives an email and a draft
their Bcc, and a draft the email it forwards with the files of it that go; the code of before keeps writing meanwhile.
0012 keeps a scheduled email whose email is with its server until the server answers, and back drops what waits for
that answer, as the code of before dropped it once its email was in the sending queue.

They run on a business's own database, cloned from the template for each test, through the migrator's alias as
``migrate_hubs`` runs them.
"""

import io
import uuid

from django.core.management import call_command
from django.db.migrations.executor import MigrationExecutor

from apps.email_inbox.tests.conftest import HUB_DB
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the WhatsApp inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "email_inbox"
BEFORE = [(APP, "0002_custom_data")]
AFTER = [(APP, "0004_microsoft_accounts_backwards")]
DRAFTS = [(APP, "0006_draft")]
WITHOUT_CHAT = [(APP, "0007_without_the_chat")]
CHAT_EMAILS = [(APP, "0008_chat_emails_as_mailbox_emails")]
DROPPED = [(APP, "0009_drop_chat_columns")]
CHAT_COLUMNS = {"email_inbox_account": {"is_chat"}, "email_inbox_conversation": {"channel", "reply_footer"}}
ONE_CHAT = "email_inbox_account_one_chat"
ACCOUNT_COLUMNS = {"transport", "grant_token", "signed_in_as"}
SERVERS = {
    "imap_host": "imap.salon.example",
    "imap_port": 993,
    "imap_security": "ssl",
    "imap_username": "citas@salon.example",
    "smtp_host": "smtp.salon.example",
    "smtp_port": 465,
    "smtp_security": "ssl",
    "smtp_username": "citas@salon.example",
}


@HUB_DB
def test_the_migrations_are_in_step_with_the_models():
    output = io.StringIO()
    call_command("makemigrations", APP, "--check", "--dry-run", stdout=output)
    assert "No changes detected" in output.getvalue()


def nullable(database, table: str) -> dict[str, bool]:
    with database.cursor() as cursor:
        return {column.name: column.null_ok for column in database.introspection.get_table_description(cursor, table)}


def test_0003_and_0004_go_forward_and_back_taking_the_microsoft_accounts_out_first(database):
    models = migrate(database, AFTER)
    accounts = models.get_model(APP, "Account").objects.using(database.alias)
    accounts.create(address="citas@salon.example", password_token="sealed", **SERVERS)
    microsoft = accounts.create(
        address="ana@salon.example", transport="graph", grant_token="sealed", signed_in_as="ana@salon.example"
    )
    conversation = models.get_model(APP, "Conversation").objects.using(database.alias).create(
        account=microsoft, contact_address="luis@cliente.example"
    )
    models.get_model(APP, "Message").objects.using(database.alias).create(
        account=microsoft, conversation=conversation, message_id="m1@cliente.example", remote_id="AAk1", sent_at="2026-10-15T10:00Z"
    )
    assert nullable(database, "email_inbox_account")["imap_port"]

    old = migrate(database, BEFORE)

    assert list(old.get_model(APP, "Account").objects.using(database.alias).values_list("address", flat=True)) == [
        "citas@salon.example"
    ]
    assert not old.get_model(APP, "Conversation").objects.using(database.alias).exists()
    assert not ACCOUNT_COLUMNS & columns(database, "email_inbox_account")
    assert "delta_link" not in columns(database, "email_inbox_folder")
    assert "remote_id" not in columns(database, "email_inbox_message")
    assert not nullable(database, "email_inbox_account")["imap_port"]

    migrate(database, AFTER)

    assert ACCOUNT_COLUMNS <= columns(database, "email_inbox_account")


def test_the_code_running_during_the_deploy_keeps_connecting_imap_accounts(database):
    old = migrate(database, BEFORE)
    models = migrate(database, AFTER)

    old.get_model(APP, "Account").objects.using(database.alias).create(
        address="citas@salon.example", password_token="sealed", **SERVERS
    )

    account = models.get_model(APP, "Account").objects.using(database.alias).get()
    assert (account.transport, account.grant_token, account.signed_in_as) == ("imap", "", "")


ASSIGNED_BEFORE = [(APP, "0004_microsoft_accounts_backwards")]
ASSIGNED_AFTER = [(APP, "0005_conversation_assigned_by_at")]
ASSIGNED_COLUMNS = {"assigned_by_hub_user_id", "assigned_at", "last_inbound_stored_at"}


def test_0005_writes_down_who_assigned_a_conversation_and_when_and_when_its_last_email_came_and_goes_back(database):
    old = migrate(database, ASSIGNED_BEFORE)
    account = old.get_model(APP, "Account").objects.using(database.alias).create(
        address="citas@salon.example", password_token="sealed", **SERVERS
    )
    old.get_model(APP, "Conversation").objects.using(database.alias).create(
        account=account, contact_address="ana@cliente.example"
    )

    new = migrate(database, ASSIGNED_AFTER)

    assert ASSIGNED_COLUMNS <= columns(database, "email_inbox_conversation")
    conversation = new.get_model(APP, "Conversation").objects.using(database.alias).get()
    # What was kept before has none: it goes by its emails' own date.
    assert (conversation.assigned_by_id, conversation.assigned_at, conversation.last_inbound_stored_at) == (None, None, None)

    migrate(database, ASSIGNED_BEFORE)

    assert not ASSIGNED_COLUMNS & columns(database, "email_inbox_conversation")
    assert old.get_model(APP, "Conversation").objects.using(database.alias).count() == 1


def constraints(database, table: str) -> set[str]:
    with database.cursor() as cursor:
        return set(database.introspection.get_constraints(cursor, table))


def fields(model) -> set[str]:
    return {field.name for field in model._meta.get_fields()}


def test_0007_takes_the_chat_out_of_the_state_and_keeps_its_columns_for_the_code_of_before(database):
    old = migrate(database, DRAFTS)
    new = migrate(database, WITHOUT_CHAT)
    Account, Conversation = new.get_model(APP, "Account"), new.get_model(APP, "Conversation")
    assert "is_chat" not in fields(Account)
    assert not {"channel", "reply_footer"} & fields(Conversation)
    assert Account._meta.ordering == ["connected_at", "id"]
    assert "chat" not in dict(new.get_model(APP, "Message")._meta.get_field("origin").choices)
    assert "is_chat" in columns(database, "email_inbox_account")
    assert {"channel", "reply_footer"} <= columns(database, "email_inbox_conversation")
    assert ONE_CHAT not in constraints(database, "email_inbox_account")

    # The new code no longer names them: the database fills them.
    first = Account.objects.using(database.alias).create(address="citas@salon.example", password_token="sealed", **SERVERS)
    second = Account.objects.using(database.alias).create(address="info@salon.example", password_token="sealed", **SERVERS)
    conversation = Conversation.objects.using(database.alias).create(account=first, contact_address="luis@cliente.example")
    before = old.get_model(APP, "Conversation").objects.using(database.alias).get(pk=conversation.pk)
    assert (before.channel, before.reply_footer, before.account.is_chat) == ("email", "", False)
    # The code of before still marks an account as the chat's, and nothing refuses a second one any more.
    old.get_model(APP, "Account").objects.using(database.alias).filter(pk__in=[first.pk, second.pk]).update(is_chat=True)

    old.get_model(APP, "Account").objects.using(database.alias).filter(pk=second.pk).update(is_chat=False)
    migrate(database, DRAFTS)
    assert ONE_CHAT in constraints(database, "email_inbox_account")
    migrate(database, WITHOUT_CHAT)
    assert ONE_CHAT not in constraints(database, "email_inbox_account")


def test_0008_turns_the_chat_s_emails_into_the_mailbox_s_with_nothing_left_to_hand_over(database):
    old = migrate(database, DRAFTS)
    account = old.get_model(APP, "Account").objects.using(database.alias).create(
        address="citas@salon.example", password_token="sealed", is_chat=True, **SERVERS
    )
    conversation = old.get_model(APP, "Conversation").objects.using(database.alias).create(
        account=account, contact_address="luis@cliente.example", channel="chat"
    )
    messages = old.get_model(APP, "Message").objects.using(database.alias)
    waiting = {"next_attempt_at": "2026-12-01T10:00Z", "claimed_until": "2026-12-01T10:10Z"}
    chat = messages.create(
        account=account, conversation=conversation, origin="chat", message_id="c1@salon.example", sent_at="2026-12-01T10:00Z", **waiting
    )
    reply = messages.create(
        account=account,
        conversation=conversation,
        origin="hub",
        direction="outbound",
        status="queued",
        message_id="r1@salon.example",
        sent_at="2026-12-01T10:05Z",
        **waiting,
    )

    new = migrate(database, CHAT_EMAILS).get_model(APP, "Message").objects.using(database.alias)

    chat, reply = new.get(pk=chat.pk), new.get(pk=reply.pk)
    assert (chat.origin, chat.next_attempt_at, chat.claimed_until) == ("mailbox", None, None)
    assert (reply.origin, reply.next_attempt_at is not None, reply.claimed_until is not None) == ("hub", True, True)
    migrate(database, WITHOUT_CHAT)
    assert new.get(pk=chat.pk).origin == "mailbox"


def test_0009_drops_the_chat_s_columns_and_keeps_the_rows(database):
    old = migrate(database, DRAFTS)
    account = old.get_model(APP, "Account").objects.using(database.alias).create(
        address="citas@salon.example", password_token="sealed", is_chat=True, **SERVERS
    )
    old.get_model(APP, "Conversation").objects.using(database.alias).create(
        account=account, contact_address="luis@cliente.example", channel="chat", reply_footer="Hasta pronto"
    )

    new = migrate(database, DROPPED)

    for table, dropped in CHAT_COLUMNS.items():
        assert not dropped & columns(database, table)
    assert new.get_model(APP, "Account").objects.using(database.alias).count() == 1
    assert new.get_model(APP, "Conversation").objects.using(database.alias).count() == 1


def test_a_new_business_never_has_the_chat_s_columns_and_0009_goes_back_to_them_with_their_defaults(database):
    for table, dropped in CHAT_COLUMNS.items():
        assert not dropped & columns(database, table)
    new = migrate(database, DROPPED)
    account = new.get_model(APP, "Account").objects.using(database.alias).create(
        address="citas@salon.example", password_token="sealed", **SERVERS
    )
    new.get_model(APP, "Conversation").objects.using(database.alias).create(
        account=account, contact_address="luis@cliente.example"
    )

    back = migrate(database, CHAT_EMAILS)
    for table, dropped in CHAT_COLUMNS.items():
        assert dropped <= columns(database, table)
        assert not {column for column, null in nullable(database, table).items() if column in dropped and null}
    # The code of 0008 still writes without naming them, and the code from before 0007 reads their defaults.
    back.get_model(APP, "Conversation").objects.using(database.alias).create(
        account_id=account.pk, contact_address="ana@cliente.example"
    )
    old = MigrationExecutor(database).loader.project_state(DRAFTS).apps
    conversations = old.get_model(APP, "Conversation").objects.using(database.alias).select_related("account")
    assert [(c.channel, c.reply_footer, c.account.is_chat) for c in conversations] == [("email", "", False)] * 2

    migrate(database, DROPPED)
    for table, dropped in CHAT_COLUMNS.items():
        assert not dropped & columns(database, table)


SCHEDULED = [(APP, "0010_draft_scheduled")]


def test_0010_goes_back_keeping_every_scheduled_email_as_a_draft_without_its_time(database):
    """Back, one reply per conversation again: what was scheduled or not sent is a draft without its time, and one whose
    conversation already holds another reply becomes a new email of its account, «Re:» of its conversation's subject."""
    new = migrate(database, SCHEDULED)
    using = database.alias
    account = new.get_model(APP, "Account").objects.using(using).create(
        address="citas@salon.example", password_token="sealed", **SERVERS
    )
    conversations = new.get_model(APP, "Conversation").objects.using(using)
    busy = conversations.create(account=account, contact_address="ana@cliente.example", subject="Cena")
    free = conversations.create(account=account, contact_address="eva@cliente.example", subject="Re: Mesa")
    drafts = new.get_model(APP, "Draft").objects.using(using)
    lucia = [{"address": "ana@cliente.example", "name": "Ana"}]

    def draft(conversation, status, minutes, **fields):
        at = None if status == "draft" else f"2026-12-17T08:{minutes:02d}Z"
        return drafts.create(
            account=account, conversation=conversation, status=status, send_at=at, send_key=uuid.uuid4(), to=lucia,
            text=f"{status} {minutes}", **fields,
        )

    being_written = draft(busy, "draft", 0)
    over_it = draft(busy, "scheduled", 5)
    stays = draft(free, "failed", 1, error_message="No salió.")
    second = draft(free, "scheduled", 9)
    new_email = draft(None, "scheduled", 3, subject="Pedido")

    old = migrate(database, DROPPED)

    kept = {row.pk: row for row in old.get_model(APP, "Draft").objects.using(using).all()}
    assert len(kept) == 5
    assert {row.status for row in kept.values()} == {"draft"}
    assert {row.send_at for row in kept.values()} == {None}
    assert kept[being_written.pk].conversation_id == busy.pk
    assert kept[stays.pk].conversation_id == free.pk
    assert [(kept[pk].conversation_id, kept[pk].subject) for pk in (over_it.pk, second.pk, new_email.pk)] == [
        (None, "Re: Cena"),
        (None, "Re: Mesa"),
        (None, "Pedido"),
    ]
    assert (kept[over_it.pk].text, kept[over_it.pk].to, kept[over_it.pk].account_id) == ("scheduled 5", lucia, account.pk)

    again = migrate(database, SCHEDULED)

    assert again.get_model(APP, "Draft").objects.using(using).count() == 5


FORWARDS = [(APP, "0011_bcc_and_forwards")]


def test_0011_gives_bcc_and_forwards_that_the_code_of_before_writes_around_and_goes_back(database):
    new = migrate(database, FORWARDS)
    using = database.alias
    account = new.get_model(APP, "Account").objects.using(using).create(
        address="citas@salon.example", password_token="sealed", **SERVERS
    )
    conversation = new.get_model(APP, "Conversation").objects.using(using).create(
        account=account, contact_address="ana@cliente.example"
    )
    source = new.get_model(APP, "Message").objects.using(using).create(
        account=account, conversation=conversation, message_id="m1@cliente.example", sent_at="2026-12-16T10:00Z",
        bcc=[{"address": "jefa@salon.example", "name": ""}],
    )
    new.get_model(APP, "Draft").objects.using(using).create(
        account=account, send_key=uuid.uuid4(), forward=True, forward_of=source, forward_files=["f1"],
        bcc=[{"address": "jefa@salon.example", "name": ""}],
    )
    with database.cursor() as cursor:
        # What the code of before writes, which names none of the new columns, takes the database's default.
        cursor.execute(
            "INSERT INTO email_inbox_draft (id, account_id, send_key, version, saved_at, created_at, status, \"to\", "
            "cc, subject, text, error_message, language) VALUES (%s, %s, %s, 1, now(), now(), 'draft', '[]', '[]', "
            "'', '', '', '')",
            [uuid.uuid4(), account.pk, uuid.uuid4()],
        )
        cursor.execute(
            "SELECT bcc::text, forward, forward_files::text, reply_all FROM email_inbox_draft WHERE forward_of_id IS NULL"
        )
        assert cursor.fetchall() == [("[]", False, "[]", False)]

    migrate(database, SCHEDULED)

    assert not {"bcc"} & columns(database, "email_inbox_message")
    assert not {"bcc", "forward", "forward_of_id", "forward_files", "reply_all"} & columns(database, "email_inbox_draft")
    assert migrate(database, FORWARDS).get_model(APP, "Draft").objects.using(using).count() == 2


HANDED = [(APP, "0012_draft_handed")]


def test_0012_goes_back_dropping_what_waits_for_its_servers_answer(database):
    new = migrate(database, HANDED)
    using = database.alias
    account = new.get_model(APP, "Account").objects.using(using).create(
        address="citas@salon.example", password_token="sealed", **SERVERS
    )
    drafts = new.get_model(APP, "Draft").objects.using(using)
    for status in ("handed", "scheduled", "failed"):
        drafts.create(account=account, status=status, send_at="2026-12-24T08:00Z", send_key=uuid.uuid4())

    old = migrate(database, FORWARDS)

    assert sorted(old.get_model(APP, "Draft").objects.using(using).values_list("status", flat=True)) == [
        "failed",
        "scheduled",
    ]
    assert migrate(database, HANDED).get_model(APP, "Draft").objects.using(using).count() == 2
