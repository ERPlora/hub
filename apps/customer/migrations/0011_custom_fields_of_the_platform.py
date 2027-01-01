# The custom fields of the cards become the platform's (base.CustomField), with their id, and what each card keeps in
# them goes to its custom_data under that id. Moved, not copied: an erased card would leave its values behind in a table
# nothing reads. The two tables leave the state empty and tied to no other, so a row the code of before writes while it is
# replaced never holds a card or a field back from being deleted. Reverting makes each row again.

from collections import defaultdict

import django.db.models.deletion
from django.db import migrations, models

ENTITY = "customer.customer"
SHAPE = ("id", "name", "field_type", "options", "is_required", "sort_order", "is_active")
BATCH = 500


def hold(schema_editor):
    """What the code of before writes meanwhile waits, instead of being lost between the read and the write."""
    schema_editor.execute(
        "LOCK TABLE customer_customfield, customer_customfieldvalue, customer_customer IN SHARE ROW EXCLUSIVE MODE"
    )


def moved(source, target, **extra):
    target.bulk_create([target.model(**row, **extra) for row in source.values(*SHAPE)], batch_size=BATCH)
    source.all().delete()


def forwards(apps, schema_editor):
    hold(schema_editor)
    old = apps.get_model("customer", "CustomFieldValue").objects.using(schema_editor.connection.alias)
    cards = apps.get_model("customer", "Customer").objects.using(schema_editor.connection.alias)
    kept = defaultdict(dict)
    for card, field, value in old.values_list("customer_id", "field_id", "value"):
        kept[card][str(field)] = value
    found = list(cards.filter(pk__in=list(kept)).only("custom_data"))
    for card in found:
        card.custom_data = {**card.custom_data, **kept[card.pk]}
    cards.bulk_update(found, ["custom_data"], batch_size=BATCH)
    old.all().delete()
    moved(
        apps.get_model("customer", "CustomField").objects.using(schema_editor.connection.alias),
        apps.get_model("base", "CustomField").objects.using(schema_editor.connection.alias),
        entity=ENTITY,
    )


def backwards(apps, schema_editor):
    hold(schema_editor)
    fields = apps.get_model("base", "CustomField").objects.using(schema_editor.connection.alias).filter(entity=ENTITY)
    cards = apps.get_model("customer", "Customer").objects.using(schema_editor.connection.alias)
    old = apps.get_model("customer", "CustomFieldValue").objects.using(schema_editor.connection.alias)
    ids = {str(pk): pk for pk in fields.values_list("pk", flat=True)}
    moved(fields, apps.get_model("customer", "CustomField").objects.using(schema_editor.connection.alias))
    found = list(cards.filter(custom_data__has_any_keys=list(ids)).only("custom_data")) if ids else []
    old.bulk_create(
        [
            old.model(customer_id=card.pk, field_id=ids[key], value=value)
            for card in found
            for key, value in card.custom_data.items()
            if key in ids
        ],
        batch_size=BATCH,
    )
    for card in found:
        card.custom_data = {key: value for key, value in card.custom_data.items() if key not in ids}
    cards.bulk_update(found, ["custom_data"], batch_size=BATCH)


class Migration(migrations.Migration):

    dependencies = [
        ("base", "0048_custom_fields"),
        ("customer", "0010_activity_attempt_key"),
    ]

    operations = [
        migrations.AlterField(
            model_name="customfieldvalue",
            name="customer",
            field=models.ForeignKey(
                db_constraint=False,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="field_values",
                to="customer.customer",
                verbose_name="customer",
            ),
        ),
        migrations.AlterField(
            model_name="customfieldvalue",
            name="field",
            field=models.ForeignKey(
                db_constraint=False,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="values",
                to="customer.customfield",
                verbose_name="field",
            ),
        ),
        migrations.RunPython(forwards, backwards),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.DeleteModel(name="CustomFieldValue"),
                migrations.DeleteModel(name="CustomField"),
            ],
        ),
    ]
