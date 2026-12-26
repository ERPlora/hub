"""A name taken out of the notices the outbox keeps (``base.services.announced``)."""

from live.models import OutboxEvent

from base.services.announced import forget_announced
from base.tenancy.tests.business import HUB_DB, in_business_a

#: Business A's own database, where these tests run.
__all__ = ["in_business_a"]

pytestmark = HUB_DB


def announced(**payload) -> OutboxEvent:
    return OutboxEvent.objects.create(scope_kind="host", scope_key="a", name="demo.item.created", payload=payload)


def test_only_the_field_named_is_emptied_and_only_where_it_says_something():
    named = announced(id="1", who="Eva Ruiz", total=5)
    said_nothing = announced(id="2", who="")
    without_it = announced(id="3")

    assert forget_announced(OutboxEvent.objects.all(), "who") == 1

    assert OutboxEvent.objects.get(pk=named.pk).payload == {"id": "1", "who": "", "total": 5}
    assert OutboxEvent.objects.get(pk=said_nothing.pk).payload == {"id": "2", "who": ""}
    assert OutboxEvent.objects.get(pk=without_it.pk).payload == {"id": "3"}
    assert forget_announced(OutboxEvent.objects.all(), "who") == 0


def test_the_notices_not_asked_for_keep_it():
    announced(id="1", who="Eva Ruiz")
    other = announced(id="2", who="Ana López")

    assert forget_announced(OutboxEvent.objects.filter(payload__id="1"), "who") == 1

    assert OutboxEvent.objects.get(pk=other.pk).payload["who"] == "Ana López"
