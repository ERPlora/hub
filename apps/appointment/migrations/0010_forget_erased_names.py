# The notice of an appointment booked keeps the customer's name in the outbox, and erasing her personal data did not
# reach it: the ones of whoever was erased before lose it here. Backwards, nothing changes: the name is kept nowhere to
# give it back.

from django.db import migrations


def forwards(apps, schema_editor):
    customers = apps.get_model("customer", "Customer").objects.using(schema_editor.connection.alias)
    erased = customers.filter(erased_at__isnull=False)
    events = apps.get_model("live", "OutboxEvent").objects.using(schema_editor.connection.alias)
    notices = events.filter(
        name="appointment.appointment.created",
        payload__has_key="customer_name",
        payload__customer_id__in=[str(pk) for pk in erased.values_list("pk", flat=True)],
    )
    for notice in notices:
        notice.payload["customer_name"] = ""
        notice.save(update_fields=["payload"])


class Migration(migrations.Migration):

    dependencies = [
        ("appointment", "0009_custom_data"),
        ("customer", "0009_attempt_key"),
        ("live", "0003_custom_data"),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
