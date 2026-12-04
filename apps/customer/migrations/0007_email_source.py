# A card may come from email (the email inbox makes it from a conversation). Only the field's choices change:
# nothing is written to the database.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('customer', '0006_annual_dates_without_year'),
    ]

    operations = [
        migrations.AlterField(
            model_name='customer',
            name='source',
            field=models.CharField(choices=[('walk_in', 'Walk-in'), ('website', 'Website'), ('phone', 'Phone'), ('referral', 'Referral'), ('social', 'Social media'), ('whatsapp', 'WhatsApp'), ('email', 'Email'), ('import', 'Import'), ('other', 'Other')], default='walk_in', max_length=16, verbose_name='source'),
        ),
    ]
