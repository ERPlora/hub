from django.db import migrations


class Migration(migrations.Migration):
    # Before 0004 the chat was open to customers only while its settings named an email account. Those settings with
    # none stay closed, so a business's website does not start showing the chat's button on its own.

    dependencies = [
        ('chat', '0004_own_conversations'),
    ]

    operations = [
        migrations.RunSQL(
            "UPDATE chat_settings SET is_open = false WHERE account_id IS NULL",
            migrations.RunSQL.noop,
        ),
    ]
