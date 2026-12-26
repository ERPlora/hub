"""What the notices an app left in the outbox keep of a person, for the app that erases it: they stay there after they
are delivered."""

from django.db.models import QuerySet
from live.models import OutboxEvent


def forget_announced(notices: QuerySet[OutboxEvent], field: str) -> int:
    """Empties ``field`` in the payload of ``notices``, whose filter says whose they are; how many changed."""
    named = [notice for notice in notices.filter(payload__has_key=field) if notice.payload[field]]
    for notice in named:
        notice.payload = {**notice.payload, field: ""}
    OutboxEvent.objects.bulk_update(named, ["payload"])
    return len(named)
