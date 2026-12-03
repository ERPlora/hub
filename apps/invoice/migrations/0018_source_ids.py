"""A document's sale and refund become plain ids. In the database only the foreign keys to Sales' tables go: the
columns, their rows, their index and the one-document-per-sale, per-void and per-refund unique indexes stay as they
are. Back, the foreign keys come again over the same rows."""

import django.db.models.deletion
from django.db import migrations, models


def to_sales(model: str, name: str, *, db_constraint: bool) -> models.ForeignKey:
    return models.ForeignKey(
        blank=True,
        null=True,
        db_constraint=db_constraint,
        on_delete=django.db.models.deletion.PROTECT,
        related_name="+",
        to=model,
        verbose_name=name,
    )


class Migration(migrations.Migration):
    dependencies = [
        ("invoice", "0017_sale_origin_catch_up"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.AlterField("invoice", "source_sale", to_sales("sale.sale", "sale", db_constraint=False)),
                migrations.AlterField("invoice", "source_refund", to_sales("sale.refund", "refund", db_constraint=False)),
            ],
            state_operations=[
                migrations.RemoveConstraint("invoice", "invoice_one_per_sale"),
                migrations.RemoveConstraint("invoice", "invoice_one_per_void"),
                migrations.RemoveConstraint("invoice", "invoice_one_per_refund"),
                migrations.RemoveField("invoice", "source_sale"),
                migrations.RemoveField("invoice", "source_refund"),
                migrations.AddField(
                    "invoice",
                    "source_sale_id",
                    models.UUIDField(blank=True, db_index=True, null=True, verbose_name="sale"),
                ),
                migrations.AddField(
                    "invoice",
                    "source_refund_id",
                    models.UUIDField(blank=True, db_index=True, null=True, verbose_name="refund"),
                ),
                migrations.AddConstraint(
                    "invoice",
                    models.UniqueConstraint(
                        condition=models.Q(("source_type", "sale")),
                        fields=("source_sale_id",),
                        name="invoice_one_per_sale",
                    ),
                ),
                migrations.AddConstraint(
                    "invoice",
                    models.UniqueConstraint(
                        condition=models.Q(("source_type", "void")),
                        fields=("source_sale_id",),
                        name="invoice_one_per_void",
                    ),
                ),
                migrations.AddConstraint(
                    "invoice",
                    models.UniqueConstraint(
                        condition=models.Q(("source_refund_id__isnull", False)),
                        fields=("source_refund_id",),
                        name="invoice_one_per_refund",
                    ),
                ),
            ],
        ),
    ]
