"""Migration 0010 of the appointment app, both ways, on a business's own database and through the migrator's alias, as
``migrate_hubs`` runs it: the notices kept of the appointments of a customer erased before it lose her name; the others
keep theirs. Back, nothing changes."""

from django.utils import timezone

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

BEFORE = [("appointment", "0009_custom_data")]
AFTER = [("appointment", "0010_forget_erased_names")]
CREATED = "appointment.appointment.created"


def test_the_notices_of_who_was_already_erased_lose_her_name(database):
    state = migrate(database, BEFORE)
    customers = state.get_model("customer", "Customer").objects.using(database.alias)
    erased = customers.create(name="Deleted customer", erased_at=timezone.now())
    lucia = customers.create(name="Lucía Pérez")

    def announced(name: str, customer, **payload):
        rows = state.get_model("live", "OutboxEvent").objects.using(database.alias)
        payload = {"number": "APT-1", "customer_id": str(customer.pk), **payload}
        return rows.create(scope_kind="hub", scope_key="a", name=name, payload=payload)

    hers = announced(CREATED, erased, customer_name="Remedios Íñigo")
    others = announced(CREATED, lucia, customer_name="Lucía Pérez")
    nameless = announced("appointment.appointment.confirmed", erased)
    another_apps = announced("demo.item.created", erased, customer_name="Remedios Íñigo")

    for target in (AFTER, BEFORE):
        rows = migrate(database, target).get_model("live", "OutboxEvent").objects.using(database.alias)
        payloads = dict(rows.values_list("pk", "payload"))
        assert payloads[hers.pk] == {"number": "APT-1", "customer_id": str(erased.pk), "customer_name": ""}
        assert payloads[others.pk]["customer_name"] == "Lucía Pérez"
        assert payloads[nameless.pk] == nameless.payload
        assert payloads[another_apps.pk] == another_apps.payload
