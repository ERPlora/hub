"""Every operation's input and output schemas, built once on a thread of their own when the Hub starts serving. A read
that walks hundreds of operations, as the catalog of Automations does, would otherwise build them inside its business's
transaction, the Free plan's only one, and keep every other read of the business waiting until 503 ``base.hub_busy``
the first time after a deploy. Off in the tests, which import ``config.asgi`` too."""

import threading

from django.conf import settings
from live.assistant import input_schema, output_schema
from live.operations import registry


def warm() -> None:
    for op in list(registry.values()):
        input_schema(op)
        output_schema(op)


def start() -> threading.Thread | None:
    if not settings.SCHEMA_WARMUP_ENABLED:
        return None
    thread = threading.Thread(target=warm, name="hub-schema-warmup", daemon=True)
    thread.start()
    return thread
