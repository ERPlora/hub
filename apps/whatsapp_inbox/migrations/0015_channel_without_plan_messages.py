from django.db import migrations, models


class Migration(migrations.Migration):
    """Meta charges the business for its WhatsApp messages, so no plan counts them: the plan's monthly figures leave
    the channel.

    The columns stay in the database with a default of their own: the code of before still reads and writes them
    while the deploy migrates, and the rows written from now on, which no longer name them, get 0 and an empty month.
    """

    dependencies = [
        ('whatsapp_inbox', '0014_conversation_assigned_by_at'),
    ]

    operations = [
        migrations.AlterField(
            model_name='channel',
            name='monthly_limit',
            field=models.PositiveIntegerField(db_default=0, default=0, verbose_name='monthly limit'),
        ),
        migrations.AlterField(
            model_name='channel',
            name='monthly_usage',
            field=models.PositiveIntegerField(db_default=0, default=0, verbose_name='used this month'),
        ),
        migrations.AlterField(
            model_name='channel',
            name='usage_month',
            field=models.CharField(blank=True, db_default='', default='', max_length=7, verbose_name='month of the figure'),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name='channel',
                    name='monthly_limit',
                ),
                migrations.RemoveField(
                    model_name='channel',
                    name='monthly_usage',
                ),
                migrations.RemoveField(
                    model_name='channel',
                    name='usage_month',
                ),
            ],
            database_operations=[],
        ),
    ]
