import django.db.models.deletion
import django.db.models.functions.datetime
import django.utils.timezone
import uuid
from django.db import migrations, models

#: The columns that linked the chat to the Email inbox, by table.
INBOX_LINKS = {"chat_settings": "account_id", "chat_conversation": "inbox_conversation_id"}


def drop_inbox_links(apps, schema_editor):
    # A business that had the chat before keeps the foreign keys its first migration made towards the inbox's tables;
    # one that turns it on now has none.
    connection = schema_editor.connection
    with connection.cursor() as cursor:
        for table, column in INBOX_LINKS.items():
            for name, constraint in connection.introspection.get_constraints(cursor, table).items():
                if constraint["foreign_key"] and constraint["columns"] == [column]:
                    quote = schema_editor.quote_name
                    schema_editor.execute(f"ALTER TABLE {quote(table)} DROP CONSTRAINT {quote(name)}")


def forget_own_conversations(apps, schema_editor):
    # Going back, a conversation of the chat's own has no inbox conversation to point at.
    apps.get_model("chat", "Conversation").objects.using(schema_editor.connection.alias).all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0003_forget_inbox_conversations'),
        ('customer', '0008_custom_data'),
    ]

    operations = [
        # The links to the Email inbox leave the state; their columns stay, nullable and unlinked, for the code of
        # before, until a later deploy drops them.
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunPython(drop_inbox_links, migrations.RunPython.noop),
                migrations.AlterField(
                    model_name='settings',
                    name='account',
                    field=models.UUIDField(blank=True, db_column='account_id', editable=False, null=True),
                ),
                migrations.AlterField(
                    model_name='conversation',
                    name='inbox_conversation',
                    field=models.UUIDField(blank=True, db_column='inbox_conversation_id', editable=False, null=True),
                ),
            ],
            state_operations=[
                migrations.RemoveField(
                    model_name='settings',
                    name='account',
                ),
                migrations.RemoveField(
                    model_name='conversation',
                    name='inbox_conversation',
                ),
            ],
        ),
        migrations.RunPython(migrations.RunPython.noop, forget_own_conversations),
        migrations.AddField(
            model_name='settings',
            name='is_open',
            field=models.BooleanField(db_default=True, default=True, verbose_name='open to customers'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='email',
            field=models.CharField(db_default='', default='', max_length=254, verbose_name="customer's email"),
        ),
        migrations.AddField(
            model_name='conversation',
            name='customer',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='chat_conversations', to='customer.customer', verbose_name='customer'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='status',
            field=models.CharField(choices=[('open', 'Open'), ('closed', 'Closed')], db_default='open', default='open', max_length=10, verbose_name='status'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='last_message_at',
            field=models.DateTimeField(db_default=django.db.models.functions.datetime.Now(), default=django.utils.timezone.now, verbose_name='last message'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='last_message_preview',
            field=models.CharField(blank=True, db_default='', default='', max_length=160, verbose_name='last message, preview'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='unread_since',
            field=models.DateTimeField(blank=True, null=True, verbose_name='unread since'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='customer_seen_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='seen by the customer until'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='customer_emailed_until',
            field=models.DateTimeField(blank=True, null=True, verbose_name='emailed to the customer until'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='team_alerted_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='team alerted at'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='email_claimed_until',
            field=models.DateTimeField(blank=True, null=True, verbose_name='email to the customer claimed until'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='alert_claimed_until',
            field=models.DateTimeField(blank=True, null=True, verbose_name='email to the team claimed until'),
        ),
        migrations.AddField(
            model_name='conversation',
            name='updated_at',
            field=models.DateTimeField(auto_now=True, db_default=django.db.models.functions.datetime.Now(), verbose_name='updated at'),
        ),
        migrations.AddIndex(
            model_name='conversation',
            index=models.Index(fields=['-last_message_at'], name='chat_conversation_newest'),
        ),
        migrations.CreateModel(
            name='Message',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid7, editable=False, primary_key=True, serialize=False)),
                ('custom_data', models.JSONField(blank=True, db_default={}, default=dict, editable=False, verbose_name='custom data')),
                ('author', models.CharField(choices=[('customer', 'Customer'), ('team', 'Team')], max_length=10, verbose_name='author')),
                ('author_name', models.CharField(blank=True, max_length=200, verbose_name="author's name")),
                ('text', models.TextField(blank=True, verbose_name='text')),
                ('client_key', models.UUIDField(editable=False, unique=True, verbose_name="sender's key")),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='sent at')),
                ('conversation', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='messages', to='chat.conversation', verbose_name='conversation')),
            ],
            options={
                'verbose_name': 'chat message',
                'verbose_name_plural': 'chat messages',
                'indexes': [models.Index(fields=['conversation', '-created_at'], name='chat_message_newest')],
            },
        ),
        migrations.CreateModel(
            name='Attachment',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid7, editable=False, primary_key=True, serialize=False)),
                ('custom_data', models.JSONField(blank=True, db_default={}, default=dict, editable=False, verbose_name='custom data')),
                ('name', models.CharField(max_length=255, verbose_name='name')),
                ('content_type', models.CharField(max_length=255, verbose_name='type')),
                ('size', models.PositiveBigIntegerField(verbose_name='size')),
                ('file_key', models.CharField(editable=False, max_length=255, verbose_name='file')),
                ('message', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='attachments', to='chat.message', verbose_name='message')),
            ],
            options={
                'verbose_name': 'chat file',
                'verbose_name_plural': 'chat files',
            },
        ),
        migrations.CreateModel(
            name='Device',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid7, editable=False, primary_key=True, serialize=False)),
                ('custom_data', models.JSONField(blank=True, db_default={}, default=dict, editable=False, verbose_name='custom data')),
                ('key_hash', models.CharField(max_length=64, unique=True, verbose_name='key hash')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='created at')),
            ],
            options={
                'verbose_name': 'chat device',
                'verbose_name_plural': 'chat devices',
            },
        ),
        migrations.CreateModel(
            name='DeviceConversation',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid7, editable=False, primary_key=True, serialize=False)),
                ('custom_data', models.JSONField(blank=True, db_default={}, default=dict, editable=False, verbose_name='custom data')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='created at')),
                ('conversation', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='devices', to='chat.conversation', verbose_name='conversation')),
                ('device', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='held', to='chat.device', verbose_name='device')),
            ],
            options={
                'verbose_name': "chat device's conversation",
                'verbose_name_plural': "chat devices' conversations",
                'constraints': [models.UniqueConstraint(fields=('device', 'conversation'), name='chat_device_conversation_once')],
            },
        ),
    ]
