import base64
import hashlib
import hmac

from django.conf import settings
from django.db import migrations
from django.db.models import Count
from django.db.models.functions import Lower, Trim

from apps.chat.keys import hash_key, key_for

#: The conversations whose key one statement signs again.
BATCH = 500


def join_the_conversations_of_each_email(apps, schema_editor):
    # Before, each browser that gave an email started a conversation of its own. Each email keeps the one of its newest
    # message, with every message and file of the others, its card if it had none and the first message the team has
    # not read yet; the others, left empty, go.
    Conversation = apps.get_model("chat", "Conversation")
    rows = Conversation.objects.using(schema_editor.connection.alias).annotate(address=Lower(Trim("email")))
    messages = apps.get_model("chat", "Message").objects.using(schema_editor.connection.alias)
    repeated = rows.values("address").annotate(count=Count("id")).filter(count__gt=1).values_list("address", flat=True)
    for address in list(repeated):
        kept, *others = rows.filter(address=address).order_by("-last_message_at", "-id")
        messages.filter(conversation__in=others).update(conversation=kept)
        _take_from(kept, others)
        kept.save()
        rows.filter(pk__in=[row.pk for row in others]).delete()


def _take_from(kept, others) -> None:
    kept.started_at = min(row.started_at for row in [kept, *others])
    kept.customer_id = kept.customer_id or next((row.customer_id for row in others if row.customer_id), None)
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


def sign_each_key_with_its_email(apps, schema_editor):
    _sign(apps, schema_editor, lambda business, row: key_for(business, row.email))


def sign_each_key_as_before(apps, schema_editor):
    _sign(apps, schema_editor, lambda business, row: _key_of_before(row.id))


def _key_of_before(conversation_id) -> str:
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")


def _sign(apps, schema_editor, key) -> None:
    conversations = apps.get_model("chat", "Conversation").objects.using(schema_editor.connection.alias)
    rows = list(conversations.only("id", "email"))
    if not rows:
        # A business without conversations, the templates among them, needs no identity.
        return
    identity = apps.get_model("base", "HubIdentity").objects.using(schema_editor.connection.alias)
    business = identity.values_list("hub_id", flat=True).get()
    for row in rows:
        row.token_hash = hash_key(key(business, row))
    conversations.bulk_update(rows, ["token_hash"], batch_size=BATCH)


class Migration(migrations.Migration):
    dependencies = [
        ("base", "0007_registry_moves_to_control"),
        ("chat", "0007_blocked_emails"),
    ]

    operations = [
        migrations.RunPython(join_the_conversations_of_each_email, keep_them_joined),
        migrations.RunPython(sign_each_key_with_its_email, sign_each_key_as_before),
    ]
