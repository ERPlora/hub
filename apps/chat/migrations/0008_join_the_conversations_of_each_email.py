import base64
import hashlib
import hmac
from collections import defaultdict

from django.conf import settings
from django.db import migrations, models

from apps.chat.keys import hash_key, key_for, normalized

#: The conversations whose key one statement signs again.
BATCH = 500
#: The emails of answers that have not left yet.
UNSENT = ("queued", "sending")
#: Taken before anything is read: the code of before, which serves while a deploy migrates, writes nothing meanwhile.
LOCK = "LOCK TABLE chat_conversation, chat_message IN SHARE ROW EXCLUSIVE MODE"
#: What joining changes of the conversation that stays.
JOINED_FIELDS = [
    "email",
    "started_at",
    "customer",
    "unsubscribed_at",
    "unread_since",
    "team_alerted_at",
    "team_alert_keys",
    "status",
]


def join_the_conversations_of_each_email(apps, schema_editor):
    # Before, each browser that gave an email started a conversation of its own. Each email keeps the one of its newest
    # message, with every message and file of the others, its card if it had none, the first message the team has not
    # read yet and the stop of its emails if any of them stopped them; the others, left empty, go. The email stays as
    # the chat compares it, without capitals or spaces around it.
    schema_editor.execute(LOCK)
    rows = apps.get_model("chat", "Conversation").objects.using(schema_editor.connection.alias)
    messages = apps.get_model("chat", "Message").objects.using(schema_editor.connection.alias)
    of_each = defaultdict(list)
    for row in rows.order_by("-last_message_at", "-id"):
        of_each[normalized(row.email)].append(row)
    joined = set()
    for address, (kept, *others) in of_each.items():
        if others:
            messages.filter(conversation__in=others).update(conversation=kept)
            _take_from(kept, others)
            rows.filter(pk__in=[row.pk for row in others]).delete()
            joined.add(kept.pk)
        if kept.unsubscribed_at is not None:
            messages.filter(conversation=kept, email_status__in=UNSENT).update(email_status="", email_due_at=None)
        if others or kept.email != address:
            kept.email = address
            kept.save(update_fields=JOINED_FIELDS)
    return joined


def _take_from(kept, others) -> None:
    kept.started_at = min(row.started_at for row in [kept, *others])
    kept.customer_id = kept.customer_id or next((row.customer_id for row in others if row.customer_id), None)
    kept.unsubscribed_at = kept.unsubscribed_at or min(
        (row.unsubscribed_at for row in others if row.unsubscribed_at), default=None
    )
    unread = [row for row in [kept, *others] if row.unread_since is not None]
    first = min(unread, key=lambda row: row.unread_since, default=kept)
    if first is not kept:
        kept.unread_since, kept.team_alerted_at, kept.team_alert_keys = (
            first.unread_since,
            first.team_alerted_at,
            first.team_alert_keys,
        )
        kept.status = "open"


def keep_them_joined(apps, schema_editor):
    # Going back does not part what was joined: which message was whose is not kept.
    pass


def join_and_sign(apps, schema_editor):
    # Each conversation is signed with its business and its email, the key only its emails carry. The key of before,
    # which its browser keeps, stays as that browser's provisional key; not in a conversation that took others, which
    # holds what other browsers wrote: there only the email's link opens it.
    joined = join_the_conversations_of_each_email(apps, schema_editor)

    def sign(business, row) -> None:
        if row.pk in joined:
            row.provisional_hash = ""
        elif row.token_hash == hash_key(_key_of_before(row.id)):
            row.provisional_hash = row.token_hash
        row.token_hash = hash_key(key_for(business, row.email))

    _sign(apps, schema_editor, sign)
    # The checks the moved messages left for the commit run now: the table's schema changes next, in this transaction.
    schema_editor.execute("SET CONSTRAINTS ALL IMMEDIATE")


def sign_each_key_as_before(apps, schema_editor):
    def sign(business, row) -> None:
        row.token_hash = hash_key(_key_of_before(row.id))

    _sign(apps, schema_editor, sign)


def _key_of_before(conversation_id) -> str:
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")


def _sign(apps, schema_editor, sign) -> None:
    conversations = apps.get_model("chat", "Conversation").objects.using(schema_editor.connection.alias)
    rows = list(conversations.only("id", "email", "token_hash", "provisional_hash"))
    if not rows:
        # A business without conversations, the templates among them, needs no identity.
        return
    identity = apps.get_model("base", "HubIdentity").objects.using(schema_editor.connection.alias)
    business = identity.values_list("hub_id", flat=True).get()
    for row in rows:
        sign(business, row)
    conversations.bulk_update(rows, ["token_hash", "provisional_hash"], batch_size=BATCH)


class Migration(migrations.Migration):
    dependencies = [
        ("base", "0007_registry_moves_to_control"),
        ("chat", "0007_blocked_emails"),
    ]

    operations = [
        migrations.AddField(
            model_name="conversation",
            name="provisional_hash",
            field=models.CharField(
                blank=True, db_default="", db_index=True, default="", max_length=64, verbose_name="provisional key hash"
            ),
        ),
        migrations.RunPython(join_and_sign, sign_each_key_as_before),
    ]
