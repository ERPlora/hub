import django.db.models.functions.text
import uuid
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0005_close_chats_without_an_account'),
    ]

    operations = [
        migrations.CreateModel(
            name='BlockedEmail',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid7, editable=False, primary_key=True, serialize=False)),
                ('custom_data', models.JSONField(blank=True, db_default={}, default=dict, editable=False, verbose_name='custom data')),
                ('email', models.CharField(max_length=254, verbose_name='email')),
                ('blocked_at', models.DateTimeField(auto_now_add=True, verbose_name='blocked at')),
                ('blocked_by', models.CharField(blank=True, max_length=128, verbose_name='blocked by')),
            ],
            options={
                'verbose_name': 'blocked email',
                'verbose_name_plural': 'blocked emails',
                'constraints': [models.UniqueConstraint(django.db.models.functions.text.Upper('email'), name='chat_blocked_email_once')],
            },
        ),
    ]
