import importlib

import django.db.models.functions.text
from django.db import migrations, models

joining = importlib.import_module("apps.chat.migrations.0008_join_the_conversations_of_each_email")


def join_them_again(apps, schema_editor):
    # The code of before may have started another conversation of an email since 0008: joined again, and signed, with
    # the table locked against writes until the constraint below is in.
    schema_editor.execute("LOCK TABLE chat_conversation IN SHARE ROW EXCLUSIVE MODE")
    joining.join_the_conversations_of_each_email(apps, schema_editor)
    joining.sign_each_key_with_its_email(apps, schema_editor)
    # The checks the moved messages left for the commit run now: the table's schema changes next, in this transaction.
    schema_editor.execute("SET CONSTRAINTS ALL IMMEDIATE")


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0008_join_the_conversations_of_each_email'),
        ('customer', '0008_custom_data'),
    ]

    operations = [
        migrations.RunPython(join_them_again, joining.keep_them_joined),
        migrations.AddField(
            model_name='conversation',
            name='link_emailed_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='link emailed at'),
        ),
        migrations.AddConstraint(
            model_name='conversation',
            constraint=models.UniqueConstraint(django.db.models.functions.text.Lower(django.db.models.functions.text.Trim('email')), name='chat_conversation_one_per_email'),
        ),
    ]
