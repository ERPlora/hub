"""Names the number a sale is found by as its receipt's or its invoice's, as the screens do: only the label changes."""

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("inventory", "0010_sale_stock_is_order")]

    operations = [
        migrations.AlterField(
            model_name="salestock",
            name="document_number",
            field=models.CharField(
                blank=True, db_default="", default="", max_length=64, verbose_name="receipt or invoice number"
            ),
        ),
    ]
