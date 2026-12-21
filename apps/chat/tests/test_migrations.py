"""Chat's migrations: in step with the models, needing nothing of the Email inbox, and the move off the inbox onto its
own conversations, both ways.

0003 forgets the conversations of before, whose messages were the inbox's. 0004 drops the foreign keys a business that
had the chat before still has towards the inbox, takes the inbox's columns out of the state and keeps them in the
database, nullable, for the code of before, adds the chat's own messages and files, and leaves the website button off
for the settings saved from then on. 0005 keeps closed the chat whose settings named no account, as it was. 0006
drops those columns, with whatever still hangs on them, and going back brings them again as 0004 left them. 0007 adds
the blocked emails, once each whatever their capitals. 0008 joins each email's conversations in its newest one,
signs every conversation's key with its business and its email, and keeps the key of before, which its browser has, as
the provisional key of each conversation it does not join; 0009 keeps one conversation per email from then on.
They run on a business's own database, cloned from the template for each test, through the migrator's alias.
"""

import base64
import datetime as dt
import hashlib
import hmac
import io
import threading
import time
import uuid
from contextlib import contextmanager

import pytest
from django.conf import settings
from django.core.management import call_command
from django.db import IntegrityError, connections, transaction
from django.db.migrations.loader import MigrationLoader

from apps.chat.keys import hash_key, key_for
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

from .conftest import HUB_DB

#: The template's database per test, from the inbox's migration tests.
__all__ = ["database"]

APP = "chat"
BEFORE = [(APP, "0002_custom_data")]
FORGOTTEN = [(APP, "0003_forget_inbox_conversations")]
OWN = [(APP, "0004_own_conversations")]
CLOSED = [(APP, "0005_close_chats_without_an_account")]
BLOCKS = [(APP, "0007_blocked_emails")]
DROPPED = [(APP, "0006_drop_inbox_columns")]
JOINED = [(APP, "0008_join_the_conversations_of_each_email")]
ONE_PER_EMAIL = [(APP, "0009_one_conversation_per_email")]
CONFIRMED = [(APP, "0010_conversation_email_confirmed_at")]
INBOX_COLUMNS = {"chat_settings": "account_id", "chat_conversation": "inbox_conversation_id"}


@HUB_DB
def test_the_migrations_are_in_step_with_the_models():
    output = io.StringIO()
    call_command("makemigrations", APP, "--check", "--dry-run", stdout=output)
    assert "No changes detected" in output.getvalue()


def test_turning_the_chat_on_brings_nothing_of_the_email_inbox():
    graph = MigrationLoader(None, ignore_no_migrations=True).graph
    needed = {node[0] for node in graph.forwards_plan(graph.leaf_nodes(APP)[0])}
    assert "email_inbox" not in needed


def foreign_keys(database, table: str, column: str) -> list[str]:
    with database.cursor() as cursor:
        found = database.introspection.get_constraints(cursor, table).items()
    return [name for name, constraint in found if constraint["foreign_key"] and constraint["columns"] == [column]]


def linked_as_before(database) -> None:
    """The foreign keys towards the inbox a business that had the chat before still has."""
    with database.cursor() as cursor:
        cursor.execute(
            "ALTER TABLE chat_settings ADD CONSTRAINT chat_settings_account_id_fk FOREIGN KEY (account_id) "
            "REFERENCES email_inbox_account (id) DEFERRABLE INITIALLY DEFERRED"
        )
        cursor.execute(
            "ALTER TABLE chat_conversation ADD CONSTRAINT chat_conversation_inbox_conversation_id_fk FOREIGN KEY "
            "(inbox_conversation_id) REFERENCES email_inbox_conversation (id) DEFERRABLE INITIALLY DEFERRED"
        )


def an_inbox_conversation(database):
    """An account of the inbox and one of its conversations, as the inbox is today."""
    loader = MigrationLoader(database)
    inbox = loader.project_state(loader.graph.leaf_nodes("email_inbox")).apps
    account = inbox.get_model("email_inbox", "Account").objects.using(database.alias).create(
        address="citas@salon.example",
        imap_host="imap.salon.example",
        imap_port=993,
        imap_security="ssl",
        imap_username="citas",
        smtp_host="smtp.salon.example",
        smtp_port=465,
        smtp_security="ssl",
        smtp_username="citas",
        password_token="sealed",
    )
    conversation = inbox.get_model("email_inbox", "Conversation").objects.using(database.alias).create(account=account)
    return account, conversation


def test_0003_forgets_the_conversations_whose_messages_were_the_inbox_s(database):
    alias = database.alias
    old = migrate(database, BEFORE)
    account, inbox = an_inbox_conversation(database)
    old.get_model(APP, "Settings").objects.using(alias).create(account=account.id, website_button=False)
    old.get_model(APP, "Conversation").objects.using(alias).create(
        inbox_conversation=inbox.id, token_hash="a" * 64, language="es"
    )

    new = migrate(database, FORGOTTEN)
    assert not new.get_model(APP, "Conversation").objects.using(alias).exists()
    assert new.get_model(APP, "Settings").objects.using(alias).get().website_button is False
    assert type(inbox).objects.using(alias).filter(pk=inbox.id).exists()


def test_0004_drops_the_links_of_before_keeps_their_columns_and_adds_the_chat_s_own_tables(database):
    alias = database.alias
    old = migrate(database, FORGOTTEN)
    linked_as_before(database)
    account, inbox = an_inbox_conversation(database)
    old.get_model(APP, "Settings").objects.using(alias).create(account=account.id)

    new = migrate(database, OWN)
    assert foreign_keys(database, "chat_settings", "account_id") == []
    assert foreign_keys(database, "chat_conversation", "inbox_conversation_id") == []
    # The settings a business saved keep its website button: only the default of the settings saved from now on changes.
    settings = new.get_model(APP, "Settings").objects.using(alias).get()
    assert (settings.is_open, settings.website_button) == (True, True)
    assert new.get_model(APP, "Settings")._meta.get_field("website_button").default is False
    assert "account_id" in columns(database, "chat_settings")
    assert "inbox_conversation_id" in columns(database, "chat_conversation")
    assert columns(database, "chat_message") and columns(database, "chat_attachment")
    tables = database.introspection.table_names()
    assert "chat_device" not in tables and "chat_deviceconversation" not in tables
    assert {"team_alerted_at", "alert_claimed_until", "team_alert_keys"} <= columns(database, "chat_conversation")
    assert {"replies_in_a_row", "unsubscribed_at"} <= columns(database, "chat_conversation")
    assert {"email_status", "email_due_at", "email_tries"} <= columns(database, "chat_message")
    assert not {"customer_seen_at", "customer_emailed_until", "email_claimed_until"} & columns(database, "chat_conversation")
    # Unlinked: the new code writes a conversation without any of the inbox's, and the account may go.
    chat = new.get_model(APP, "Conversation").objects.using(alias).create(
        email="carmen@correo.example", token_hash="b" * 64, language="es"
    )
    new.get_model(APP, "Message").objects.using(alias).create(
        conversation=chat, author="customer", text="Hola", client_key=uuid.uuid4()
    )
    type(account).objects.using(alias).filter(pk=account.id).delete()
    assert new.get_model(APP, "Settings").objects.using(alias).get().pk == settings.pk


def test_0004_runs_on_a_business_that_turns_the_chat_on_now_without_links(database):
    migrate(database, FORGOTTEN)
    migrate(database, OWN)
    assert foreign_keys(database, "chat_settings", "account_id") == []


def test_the_code_of_before_still_writes_while_0004_is_deployed(database):
    alias = database.alias
    old = migrate(database, FORGOTTEN)
    account, inbox = an_inbox_conversation(database)

    migrate(database, OWN)
    old.get_model(APP, "Settings").objects.using(alias).create(account=account.id)
    old.get_model(APP, "Conversation").objects.using(alias).create(
        inbox_conversation=inbox.id, token_hash="c" * 64, language="en"
    )
    new = MigrationLoader(database).project_state(OWN).apps
    written = new.get_model(APP, "Conversation").objects.using(alias).get()
    assert (written.email, written.status, written.last_message_preview) == ("", "open", "")
    assert new.get_model(APP, "Settings").objects.using(alias).get().is_open is True


def test_0004_goes_back_without_the_chat_s_own_conversations(database):
    alias = database.alias
    new = migrate(database, OWN)
    chat = new.get_model(APP, "Conversation").objects.using(alias).create(
        email="carmen@correo.example", token_hash="d" * 64, language="es"
    )
    new.get_model(APP, "Message").objects.using(alias).create(
        conversation=chat, author="customer", text="Hola", client_key=uuid.uuid4()
    )
    new.get_model(APP, "Settings").objects.using(alias).create(is_open=False)

    old = migrate(database, FORGOTTEN)
    assert not old.get_model(APP, "Conversation").objects.using(alias).exists()
    assert old.get_model(APP, "Settings").objects.using(alias).get().account is None
    assert "chat_message" not in database.introspection.table_names()
    assert "is_open" not in columns(database, "chat_settings")
    assert not {"replies_in_a_row", "unsubscribed_at", "team_alert_keys"} & columns(database, "chat_conversation")


@pytest.mark.parametrize("website_button", [True, False])
def test_0005_closes_the_chat_of_a_business_without_an_email_account_and_keeps_its_button(database, website_button):
    alias = database.alias
    old = migrate(database, FORGOTTEN)
    old.get_model(APP, "Settings").objects.using(alias).create(website_button=website_button)

    new = migrate(database, CLOSED)
    settings = new.get_model(APP, "Settings").objects.using(alias).get()
    assert (settings.is_open, settings.website_button) == (False, website_button)


def test_0005_keeps_open_the_chat_of_a_business_with_an_email_account(database):
    alias = database.alias
    old = migrate(database, FORGOTTEN)
    account, _ = an_inbox_conversation(database)
    old.get_model(APP, "Settings").objects.using(alias).create(account=account.id)

    new = migrate(database, CLOSED)
    settings = new.get_model(APP, "Settings").objects.using(alias).get()
    assert (settings.is_open, settings.website_button) == (True, True)


def test_0005_goes_back_leaving_the_settings_as_they_are(database):
    alias = database.alias
    new = migrate(database, CLOSED)
    new.get_model(APP, "Settings").objects.using(alias).create(is_open=False, website_button=True)

    old = migrate(database, OWN)
    settings = old.get_model(APP, "Settings").objects.using(alias).get()
    assert (settings.is_open, settings.website_button) == (False, True)


def links_towards_the_inbox(database, table: str) -> list[str]:
    with database.cursor() as cursor:
        found = database.introspection.get_constraints(cursor, table).items()
    return [name for name, link in found if link["foreign_key"] and link["foreign_key"][0].startswith("email_inbox_")]


def test_0006_drops_the_inbox_columns_with_the_links_a_business_of_before_still_has(database):
    alias = database.alias
    old = migrate(database, FORGOTTEN)
    account, inbox = an_inbox_conversation(database)
    old.get_model(APP, "Settings").objects.using(alias).create(account=account.id)
    old.get_model(APP, "Conversation").objects.using(alias).create(
        inbox_conversation=inbox.id, token_hash="e" * 64, language="es"
    )
    migrate(database, CLOSED)
    linked_as_before(database)
    with database.cursor() as cursor:
        cursor.execute("CREATE INDEX chat_settings_account_id_left ON chat_settings (account_id)")

    new = migrate(database, DROPPED)
    for table, column in INBOX_COLUMNS.items():
        assert column not in columns(database, table)
        assert links_towards_the_inbox(database, table) == []
    assert new.get_model(APP, "Settings").objects.using(alias).count() == 1
    assert new.get_model(APP, "Conversation").objects.using(alias).count() == 1
    type(inbox).objects.using(alias).filter(pk=inbox.id).delete()
    type(account).objects.using(alias).filter(pk=account.id).delete()


def test_a_new_business_never_has_the_inbox_columns_and_0006_goes_back_to_them_as_0004_left_them(database):
    for table, column in INBOX_COLUMNS.items():
        assert column not in columns(database, table)

    migrate(database, CLOSED)
    for table, column in INBOX_COLUMNS.items():
        with database.cursor() as cursor:
            description = {c.name: c for c in database.introspection.get_table_description(cursor, table)}
            kept = database.introspection.get_constraints(cursor, table).values()
        assert description[column].null_ok
        assert database.introspection.get_field_type(description[column].type_code, description[column]) == "UUIDField"
        assert not [constraint for constraint in kept if column in constraint["columns"]]
    old = migrate(database, FORGOTTEN)
    old.get_model(APP, "Settings").objects.using(database.alias).create(account=uuid.uuid4())

    migrate(database, DROPPED)
    for table, column in INBOX_COLUMNS.items():
        assert column not in columns(database, table)


def test_0007_keeps_each_blocked_email_once_whatever_its_capitals_and_goes_back_without_them(database):
    alias = database.alias
    new = migrate(database, BLOCKS)
    BlockedEmail = new.get_model(APP, "BlockedEmail")
    BlockedEmail.objects.using(alias).create(email="carmen@correo.example")
    with pytest.raises(IntegrityError), transaction.atomic(using=alias):
        BlockedEmail.objects.using(alias).create(email="CARMEN@correo.example")

    migrate(database, DROPPED)
    assert "chat_blockedemail" not in database.introspection.table_names()


def identified(database) -> uuid.UUID:
    """The database says which business it is, as every business's own database does."""
    business = uuid.uuid7()
    with database.cursor() as cursor:
        cursor.execute("INSERT INTO base_hub_identity (hub_id) VALUES (%s)", [business])
    return business


def key_of_before(conversation_id: uuid.UUID) -> str:
    """A conversation's key as the code before 0008 signs it: by the conversation, not by its email."""
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")


class Before0008:
    """Conversations as the code before 0008 writes them: two of Carmen, from two browsers, and one of Lucía."""

    T0 = dt.datetime(2026, 12, 1, 10, tzinfo=dt.UTC)

    def __init__(self, database):
        self.alias = database.alias
        state = migrate(database, BLOCKS)
        self.Conversation = state.get_model(APP, "Conversation")
        self.Message = state.get_model(APP, "Message")
        self.card = state.get_model("customer", "Customer").objects.using(self.alias).create(name="Carmen Ruiz")
        self.older = self.conversation(
            "carmen@correo.example", customer_id=self.card.id, unread_since=self.at(0), team_alerted_at=self.at(5)
        )
        self.newer = self.conversation(" CARMEN@Correo.example", status="closed", replies_in_a_row=2)
        self.lucia = self.conversation("lucia@correo.example")
        self.texts = ["Hola", "¿Hay hueco?", "Este color", "Gracias"]
        for minute, (chat, text) in enumerate(zip([self.older, self.newer, self.older, self.newer], self.texts, strict=True)):
            self.write(chat, text, minute)
        photo = self.Message.objects.using(self.alias).get(text="Este color")
        state.get_model(APP, "Attachment").objects.using(self.alias).create(
            message=photo, name="color.jpg", content_type="image/jpeg", size=3, file_key="chat/color"
        )

    def at(self, minute: int) -> dt.datetime:
        return self.T0 + dt.timedelta(minutes=minute)

    def conversation(self, email: str, **fields):
        pk = uuid.uuid7()
        return self.Conversation.objects.using(self.alias).create(
            id=pk, email=email, language="es", token_hash=hash_key(key_of_before(pk)), **fields
        )

    def write(self, chat, text: str, minute: int) -> None:
        message = self.Message.objects.using(self.alias).create(
            conversation=chat, author="customer", text=text, client_key=uuid.uuid4()
        )
        self.Message.objects.using(self.alias).filter(pk=message.pk).update(created_at=self.at(minute))
        self.Conversation.objects.using(self.alias).filter(pk=chat.pk).update(last_message_at=self.at(minute))


def test_0008_joins_an_email_s_conversations_in_the_one_of_the_newest_message_with_every_message_and_file(database):
    business = identified(database)
    before = Before0008(database)

    joined = migrate(database, JOINED)
    Conversation = joined.get_model(APP, "Conversation")
    rows = Conversation.objects.using(before.alias)
    assert set(rows.values_list("id", flat=True)) == {before.newer.id, before.lucia.id}
    carmen = rows.get(pk=before.newer.id)
    messages = joined.get_model(APP, "Message").objects.using(before.alias).filter(conversation=carmen)
    assert list(messages.order_by("created_at").values_list("text", flat=True)) == before.texts
    photo = joined.get_model(APP, "Attachment").objects.using(before.alias).get()
    assert photo.message.conversation_id == carmen.id
    # Its card, and the first message nobody of the team read, come with the older one.
    assert carmen.customer_id == before.card.id
    assert (carmen.unread_since, carmen.team_alerted_at, carmen.status) == (before.at(0), before.at(5), "open")
    assert (carmen.replies_in_a_row, carmen.last_message_at) == (2, before.at(3))
    # Each email is kept as the chat compares it, and its key is that email's.
    assert carmen.email == "carmen@correo.example"
    for row in rows:
        assert row.token_hash == hash_key(key_for(business, row.email))


def test_0008_keeps_the_emails_stopped_if_any_of_the_joined_conversations_stopped_them(database):
    identified(database)
    before = Before0008(database)
    stopped = before.at(6)
    before.Conversation.objects.using(before.alias).filter(pk=before.older.pk).update(unsubscribed_at=stopped)
    waiting = before.Message.objects.using(before.alias).create(
        conversation=before.newer, author="team", text="Sí", client_key=uuid.uuid4(), email_status="queued",
        email_due_at=before.at(7),
    )

    joined = migrate(database, JOINED)
    carmen = joined.get_model(APP, "Conversation").objects.using(before.alias).get(pk=before.newer.id)
    assert carmen.unsubscribed_at == stopped
    answer = joined.get_model(APP, "Message").objects.using(before.alias).get(pk=waiting.pk)
    assert (answer.email_status, answer.email_due_at) == ("", None)


#: What the joining locks before it reads anything: whatever the code of before writes meanwhile waits for it.
LOCK = "LOCK TABLE chat_conversation, chat_message IN SHARE ROW EXCLUSIVE MODE"


def blocked(pid: int) -> bool:
    with connections["default"].cursor() as cursor:
        cursor.execute("SELECT cardinality(pg_blocking_pids(%s)) > 0", [pid])
        return cursor.fetchone()[0]


@contextmanager
def the_code_of_before_meanwhile(database, write):
    """Runs ``write`` in another session of the business's database, as the code of before does while a deploy migrates,
    right after the joining locks its tables; the migration goes on once that session waits for it. Yields its
    outcome (an error raised is the outcome)."""
    outcome, pid = [None], []

    def target():
        session = connections[database.alias]
        try:
            with session.cursor() as cursor:
                cursor.execute("SELECT pg_backend_pid()")
                pid.append(cursor.fetchone()[0])
            outcome[0] = write(session)
        except Exception as error:  # reported to the test
            outcome[0] = error
        finally:
            session.close()

    thread = threading.Thread(target=target)

    def after_the_lock(execute, sql, params, many, context):
        result = execute(sql, params, many, context)
        if sql == LOCK and thread.ident is None:
            thread.start()
            deadline = time.monotonic() + 10
            while not (pid and blocked(pid[0])) and time.monotonic() < deadline:
                time.sleep(0.02)
            assert pid and blocked(pid[0]), "the code of before did not wait for the joining"
        return result

    with database.execute_wrapper(after_the_lock):
        yield outcome
    assert thread.ident is not None, "the joining never locked its tables"
    thread.join(30)


def test_0008_refuses_a_message_the_code_of_before_writes_in_a_conversation_it_joins_and_deletes_none(database):
    identified(database)
    before = Before0008(database)
    planted = uuid.uuid4()

    def writes_in_the_older_one(session):
        return before.Message.objects.using(session.alias).create(
            conversation_id=before.older.id, author="customer", text="¿Me llamáis?", client_key=planted
        )

    with the_code_of_before_meanwhile(database, writes_in_the_older_one) as outcome:
        joined = migrate(database, JOINED)

    assert isinstance(outcome[0], IntegrityError), outcome[0]
    messages = joined.get_model(APP, "Message").objects.using(before.alias)
    assert set(messages.values_list("text", flat=True)) == set(before.texts)


def test_0008_keeps_a_stop_of_the_emails_the_code_of_before_writes_while_it_joins(database):
    identified(database)
    before = Before0008(database)

    def stops_the_emails(session):
        with session.cursor() as cursor:
            cursor.execute("UPDATE chat_conversation SET unsubscribed_at = now() WHERE id = %s", [before.newer.id])

    with the_code_of_before_meanwhile(database, stops_the_emails) as outcome:
        joined = migrate(database, JOINED)

    assert outcome[0] is None
    kept = joined.get_model(APP, "Conversation").objects.using(before.alias).get(pk=before.newer.id)
    assert kept.unsubscribed_at is not None


def test_0008_keeps_a_browser_s_key_of_before_as_its_provisional_key_but_in_a_conversation_it_joins(database):
    business = identified(database)
    before = Before0008(database)

    joined = migrate(database, JOINED)

    rows = joined.get_model(APP, "Conversation").objects.using(before.alias)
    lucia = rows.get(pk=before.lucia.id)
    assert (lucia.token_hash, lucia.provisional_hash) == (
        hash_key(key_for(business, "lucia@correo.example")),
        hash_key(key_of_before(lucia.id)),
    )
    # Carmen's holds what two browsers wrote: neither key of before opens it, only her email's link.
    assert rows.get(pk=before.newer.id).provisional_hash == ""
    for chat in (before.older, before.newer):
        kept = hash_key(key_of_before(chat.id))
        assert not rows.filter(token_hash=kept).exists() and not rows.filter(provisional_hash=kept).exists()


def test_0008_goes_back_to_the_keys_of_before_and_keeps_what_it_joined(database):
    identified(database)
    before = Before0008(database)
    migrate(database, JOINED)

    back = migrate(database, BLOCKS)
    assert "provisional_hash" not in columns(database, "chat_conversation")
    rows = back.get_model(APP, "Conversation").objects.using(before.alias)
    assert set(rows.values_list("id", flat=True)) == {before.newer.id, before.lucia.id}
    for row in rows:
        assert row.token_hash == hash_key(key_of_before(row.id))


def test_0009_joins_again_with_the_table_locked_what_the_code_of_before_started_after_0008(database):
    business = identified(database)
    before = Before0008(database)
    state = migrate(database, JOINED)
    Conversation = state.get_model(APP, "Conversation")
    pk = uuid.uuid7()
    late = Conversation.objects.using(before.alias).create(
        id=pk, email="Carmen@Correo.example", language="es", token_hash=hash_key(key_of_before(pk))
    )
    state.get_model(APP, "Message").objects.using(before.alias).create(
        conversation=late, author="customer", text="Otra vez", client_key=uuid.uuid4()
    )
    pk = uuid.uuid7()
    pedro = Conversation.objects.using(before.alias).create(
        id=pk, email="pedro@correo.example", language="es", token_hash=hash_key(key_of_before(pk))
    )
    statements = []

    def seen(execute, sql, params, many, context):
        statements.append(sql)
        return execute(sql, params, many, context)

    with database.execute_wrapper(seen):
        new = migrate(database, ONE_PER_EMAIL)

    # The late one has the newest message: it keeps all of Carmen's.
    rows = new.get_model(APP, "Conversation").objects.using(before.alias)
    assert set(rows.values_list("id", flat=True)) == {late.id, before.lucia.id, pedro.id}
    carmen = rows.get(pk=late.id)
    assert set(carmen.messages.values_list("text", flat=True)) == {*before.texts, "Otra vez"}
    assert (carmen.email, carmen.token_hash, carmen.provisional_hash) == (
        "carmen@correo.example",
        hash_key(key_for(business, "carmen@correo.example")),
        "",
    )
    # What 0008 signed stays as it left it, and the one of an email of its own keeps its browser's key.
    lucia = rows.get(pk=before.lucia.id)
    assert lucia.provisional_hash == hash_key(key_of_before(lucia.id))
    assert rows.get(pk=pedro.id).provisional_hash == hash_key(key_of_before(pedro.id))
    locks = [n for n, sql in enumerate(statements) if sql == LOCK]
    joins = [n for n, sql in enumerate(statements) if sql.startswith('DELETE FROM "chat_conversation"')]
    assert locks and joins and locks[0] < joins[0]


def test_0009_keeps_one_conversation_per_email_and_goes_back_without_that_rule(database):
    alias = database.alias
    new = migrate(database, ONE_PER_EMAIL)
    assert "link_emailed_at" in columns(database, "chat_conversation")
    Conversation = new.get_model(APP, "Conversation")
    Conversation.objects.using(alias).create(email="carmen@correo.example", language="es", token_hash="f" * 64)
    with pytest.raises(IntegrityError), transaction.atomic(using=alias):
        Conversation.objects.using(alias).create(email=" Carmen@Correo.example ", language="es", token_hash="0" * 64)

    old = migrate(database, JOINED)
    assert "link_emailed_at" not in columns(database, "chat_conversation")
    old.get_model(APP, "Conversation").objects.using(alias).create(
        email="CARMEN@correo.example", language="es", token_hash="1" * 64
    )


def test_0010_leaves_every_email_of_before_unconfirmed_and_goes_back_without_the_column(database):
    alias = database.alias
    before = migrate(database, ONE_PER_EMAIL)
    before.get_model(APP, "Conversation").objects.using(alias).create(
        email="carmen@correo.example", language="es", token_hash="f" * 64
    )

    new = migrate(database, CONFIRMED)
    assert new.get_model(APP, "Conversation").objects.using(alias).get().email_confirmed_at is None

    migrate(database, ONE_PER_EMAIL)
    assert "email_confirmed_at" not in columns(database, "chat_conversation")
