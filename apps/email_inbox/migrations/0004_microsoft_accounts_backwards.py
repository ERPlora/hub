from django.db import migrations


def drop_microsoft_accounts(apps, schema_editor):
    """Going back: a Microsoft account has no servers, which 0003 makes required again, so it leaves first with all of
    its own. Apart from 0003: Postgres alters no table whose rows the same transaction deleted."""
    Account = apps.get_model("email_inbox", "Account")
    Account.objects.using(schema_editor.connection.alias).filter(transport="graph").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("email_inbox", "0003_microsoft_graph"),
    ]

    operations = [
        migrations.RunPython(migrations.RunPython.noop, drop_microsoft_accounts),
    ]
