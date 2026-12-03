"""A business's app rows as a test writes and reads them, in its own database."""

from live.models import OutboxEvent

from base import activation
from base.activation import OFF
from base.models.activation import AppActivation
from base.tenancy.context import use_hub
from control.models.hubs import Hub


def given(hub, *, created=(), **states: str) -> None:
    """``hub``'s rows: every app off but those given (``on``, ``creating*``…; ``*`` chosen), and its database's apps
    as control knows them (``schema_apps``)."""
    Hub.objects.filter(pk=hub.pk).update(schema_apps={label: "0001_initial" for label in created})
    with use_hub(Hub.objects.get(pk=hub.pk)):
        AppActivation.objects.filter(host=hub.slug).delete()
        AppActivation.objects.bulk_create(
            AppActivation(host=hub.slug, app=label, state=states.get(label, OFF).rstrip("*"),
                          chosen=states.get(label, "").endswith("*"))
            for label in activation.module_graph()
        )


def rows_of(hub) -> dict[str, tuple[str, bool]]:
    with use_hub(Hub.objects.get(pk=hub.pk)):
        return {row.app: (row.state, row.chosen) for row in AppActivation.objects.filter(host=hub.slug)}


def outbox(hub) -> list[tuple[str, dict]]:
    with use_hub(Hub.objects.get(pk=hub.pk)):
        return [(event.name, event.payload) for event in OutboxEvent.objects.order_by("id")]
