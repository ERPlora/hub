from django.db import migrations


def as_mailbox_emails(apps, schema_editor):
    """The emails the business's chat left in the inbox went into the mailbox too: they stay as its emails, and a copy
    still waiting to go there is not handed over any more. Apart from 0007: data and schema never share a migration."""
    Message = apps.get_model("email_inbox", "Message")
    Message.objects.using(schema_editor.connection.alias).filter(origin="chat").update(
        origin="mailbox", next_attempt_at=None, claimed_until=None
    )


class Migration(migrations.Migration):

    dependencies = [
        ("email_inbox", "0007_without_the_chat"),
    ]

    operations = [
        migrations.RunPython(as_mailbox_emails, migrations.RunPython.noop),
    ]
