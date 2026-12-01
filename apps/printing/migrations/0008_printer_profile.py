# Every printer gets the print profile the app composes its paper with. A new printer prints graphic, raster, CP858
# with table 19 and cuts, also one the previous code adds while the deploy migrates (the database defaults); the
# printers already there keep printing as the app always printed them: text in CP437, with no table selected.
# Backwards, the columns go with the profile.

import django.core.validators
from django.db import migrations, models


def forwards(apps, schema_editor):
    printer = apps.get_model("printing", "Printer")
    printer.objects.using(schema_editor.connection.alias).update(print_mode="text", encoding="cp437", code_table=None)


def backwards(apps, schema_editor):
    """Nothing to restore: removing the columns takes the profile away."""


class Migration(migrations.Migration):
    dependencies = [("printing", "0007_printdevice_hub_device")]

    operations = [
        migrations.AddField(
            model_name="printer",
            name="print_mode",
            field=models.CharField(
                choices=[("graphic", "Graphic"), ("text", "Text")],
                db_default="graphic",
                default="graphic",
                max_length=16,
                verbose_name="print mode",
            ),
        ),
        migrations.AddField(
            model_name="printer",
            name="graphic_command",
            field=models.CharField(
                choices=[("raster", "Raster (GS v 0)"), ("graphics", "Graphics (GS ( L)"), ("column", "Column (ESC *)")],
                db_default="raster",
                default="raster",
                max_length=16,
                verbose_name="graphic command",
            ),
        ),
        migrations.AddField(
            model_name="printer",
            name="encoding",
            field=models.CharField(
                choices=[
                    ("cp437", "CP437 (USA)"),
                    ("cp850", "CP850 (Multilingual)"),
                    ("cp852", "CP852 (Central European)"),
                    ("cp858", "CP858 (Multilingual with €)"),
                    ("cp1252", "CP1252 (Windows Western)"),
                    ("utf8", "UTF-8"),
                ],
                db_default="cp858",
                default="cp858",
                max_length=16,
                verbose_name="character set",
            ),
        ),
        migrations.AddField(
            model_name="printer",
            name="code_table",
            field=models.PositiveSmallIntegerField(
                blank=True,
                db_default=19,
                default=19,
                null=True,
                validators=[django.core.validators.MaxValueValidator(255)],
                verbose_name="code table",
            ),
        ),
        migrations.AddField(
            model_name="printer",
            name="auto_cut",
            field=models.BooleanField(db_default=True, default=True, verbose_name="automatic cut"),
        ),
        migrations.RunPython(forwards, backwards),
    ]
