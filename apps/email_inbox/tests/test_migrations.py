"""The inbox's migrations: in step with the models, and 0003 and 0004 both ways. Forward, an account gains how it is
reached (IMAP and SMTP, or Microsoft Graph), the sealed grant and who signed in of a Microsoft one, whose server fields
stay empty; a folder gains the link its reading through Graph was left at, and an email its id at Microsoft. The code
already running keeps writing meanwhile: what it does not name takes the database's default. Back, the Microsoft
accounts leave first (0004, a migration of its own), with everything of theirs, so the server fields are required
again; every other account stays.

They run on a business's own database, cloned from the template for each test, through the migrator's alias as
``migrate_hubs`` runs them.
"""

import io
import uuid

from django.core.management import call_command

from apps.email_inbox.tests.conftest import HUB_DB
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the WhatsApp inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "email_inbox"
BEFORE = [(APP, "0002_custom_data")]
AFTER = [(APP, "0004_microsoft_accounts_backwards")]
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


SCHEDULED_BEFORE = [(APP, "0006_draft")]
SCHEDULED_AFTER = [(APP, "0007_draft_scheduled")]


def test_0007_goes_back_keeping_every_scheduled_email_as_a_draft_without_its_time(database):
    """Back, one reply per conversation again: what was scheduled or not sent is a draft without its time, and one whose
    conversation already holds another reply becomes a new email of its account, «Re:» of its conversation's subject."""
    new = migrate(database, SCHEDULED_AFTER)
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

    old = migrate(database, SCHEDULED_BEFORE)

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

    again = migrate(database, SCHEDULED_AFTER)

    assert again.get_model(APP, "Draft").objects.using(using).count() == 5
