from django.db import migrations


class Migration(migrations.Migration):
    """The columns that linked the chat to the Email inbox leave the database: 0004 took them out of the state and no
    code names them since. Postgres drops with them what still hangs on them in a business that had the chat before
    (its foreign keys towards the inbox, an index). Going back they come again as 0004 left them: nullable, unlinked."""

    dependencies = [
        ("chat", "0005_close_chats_without_an_account"),
    ]

    operations = [
        migrations.RunSQL(
            [
                "ALTER TABLE chat_settings DROP COLUMN IF EXISTS account_id",
                "ALTER TABLE chat_conversation DROP COLUMN IF EXISTS inbox_conversation_id",
            ],
            [
                "ALTER TABLE chat_settings ADD COLUMN IF NOT EXISTS account_id uuid NULL",
                "ALTER TABLE chat_conversation ADD COLUMN IF NOT EXISTS inbox_conversation_id uuid NULL",
            ],
        ),
    ]
