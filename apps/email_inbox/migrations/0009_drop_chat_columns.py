from django.db import migrations


class Migration(migrations.Migration):
    """The chat's marks leave the database: 0007 took them out of the state and no code names them since. Going back
    they come again as 0007 left them, each with its default in the database, so the code of 0008 still writes rows."""

    dependencies = [
        ("email_inbox", "0008_chat_emails_as_mailbox_emails"),
    ]

    operations = [
        migrations.RunSQL(
            [
                "ALTER TABLE email_inbox_account DROP COLUMN IF EXISTS is_chat",
                "ALTER TABLE email_inbox_conversation DROP COLUMN IF EXISTS channel, DROP COLUMN IF EXISTS reply_footer",
            ],
            [
                "ALTER TABLE email_inbox_account ADD COLUMN IF NOT EXISTS is_chat boolean NOT NULL DEFAULT false",
                "ALTER TABLE email_inbox_conversation ADD COLUMN IF NOT EXISTS channel varchar(10) NOT NULL DEFAULT 'email', "
                "ADD COLUMN IF NOT EXISTS reply_footer text NOT NULL DEFAULT ''",
            ],
        ),
    ]
