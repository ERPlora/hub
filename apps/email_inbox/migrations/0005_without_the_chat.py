from django.db import migrations, models


class Migration(migrations.Migration):
    """The business's chat has its own conversations, so the inbox loses the chat's account, the chat's mark of a
    conversation and of an email, and the footer of the replies.

    Their columns stay in the database with a default of their own: the code of before still reads and writes them while
    the deploy migrates, and the rows written from now on, which no longer name them, get it. They leave the database in
    a later deploy. The one chat's account a business could have stops being a constraint: no code from now on marks one.
    """

    dependencies = [
        ("email_inbox", "0004_microsoft_accounts_backwards"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="account",
            name="email_inbox_account_one_chat",
        ),
        migrations.AlterModelOptions(
            name="account",
            options={
                "ordering": ["connected_at", "id"],
                "verbose_name": "email account",
                "verbose_name_plural": "email accounts",
            },
        ),
        migrations.AlterField(
            model_name="account",
            name="is_chat",
            field=models.BooleanField(db_default=False, default=False, verbose_name="chat's account"),
        ),
        migrations.AlterField(
            model_name="conversation",
            name="channel",
            field=models.CharField(
                choices=[("email", "Email"), ("chat", "Chat")],
                db_default="email",
                default="email",
                max_length=10,
                verbose_name="channel",
            ),
        ),
        migrations.AlterField(
            model_name="conversation",
            name="reply_footer",
            field=models.TextField(blank=True, db_default="", default="", verbose_name="reply footer"),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name="account",
                    name="is_chat",
                ),
                migrations.RemoveField(
                    model_name="conversation",
                    name="channel",
                ),
                migrations.RemoveField(
                    model_name="conversation",
                    name="reply_footer",
                ),
            ],
            database_operations=[],
        ),
        migrations.AlterField(
            model_name="message",
            name="origin",
            field=models.CharField(
                choices=[("mailbox", "Mailbox"), ("hub", "Hub")],
                default="mailbox",
                max_length=10,
                verbose_name="origin",
            ),
        ),
    ]
