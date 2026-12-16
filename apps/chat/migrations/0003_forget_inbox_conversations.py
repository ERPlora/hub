from django.db import migrations


def forget(apps, schema_editor):
    # A conversation of before kept its messages in the Email inbox: the chat's own has none of them to show.
    apps.get_model("chat", "Conversation").objects.using(schema_editor.connection.alias).all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ('chat', '0002_custom_data'),
    ]

    operations = [
        migrations.RunPython(forget, migrations.RunPython.noop),
    ]
