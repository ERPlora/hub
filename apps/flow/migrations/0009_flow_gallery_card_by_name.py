# Automations created with a gallery card before the card was kept (``0008``) are known by the card's name, as the
# business's language wrote it, and by what starts them: the card says again how its own is (FLOW-F04). One renamed since
# is not known and stays without a card. Backwards nothing changes: ``0008`` takes the column away.

from django.db import migrations

#: Each card's names (English, Spanish) and what starts it: its event, or ``None`` for a schedule.
CARDS = {
    "welcome": ("Welcome a new customer", "Dar la bienvenida a un cliente nuevo", "customer.customer.created"),
    "bigSaleNote": ("Note the big sales on the card", "Apuntar las ventas grandes en la ficha", "sale.sale.completed"),
    "bigSaleTask": ("Hear about big sales", "Avisar de una venta grande", "sale.sale.completed"),
    "newStaff": (
        "The checklist of someone new in the team",
        "La lista de bienvenida de alguien nuevo en el equipo",
        "staff.member.created",
    ),
    "cashClose": ("Review the till when it closes", "Revisar la caja al cerrarla", "cash_register.session.closed"),
    "fiscalRejected": (
        "Find out when the tax agency rejects a record",
        "Enterarte cuando Hacienda rechaza un registro",
        "verifactu.record.rejected",
    ),
    "weekReview": ("Review the week on Friday", "Repasar la semana el viernes", None),
    "morning": ("Check the agenda every morning", "Revisar la agenda cada mañana", None),
    "noShow": ("Call whoever did not come", "Llamar a quien no vino", "appointment.appointment.marked_no_show"),
    "bigParty": ("Prepare the tables of big groups", "Preparar las mesas de grupos grandes", "reservation.reservation.created"),
}


def forwards(apps, schema_editor):
    flows = apps.get_model("flow", "Flow").objects.using(schema_editor.connection.alias).filter(gallery_card="")
    for card, (english, spanish, event) in CARDS.items():
        started = {"trigger_kind": "schedule"} if event is None else {"trigger_kind": "event", "trigger_event": event}
        flows.filter(name__in=[english, spanish], **started).update(gallery_card=card)


class Migration(migrations.Migration):

    dependencies = [
        ("flow", "0008_flow_gallery_card"),
    ]

    operations = [
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
