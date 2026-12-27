"""The common check of a write sent again by the same attempt (``base.attempt_key.AttemptIn``): the answer of the
first was lost on its way and the window sends it again with its key. The retry answers, and writes nothing more
anywhere in the business's database: no other record, line, event or print.

Each app's own test of its write calls it with the way it sends that write, and ``base/tests/test_attempts_class.py``
checks that every write that takes the attempt has one."""

from collections import Counter
from collections.abc import Callable
from typing import Any

from django.db import connections
from live.operations import get

from base.tenancy.context import current_alias

KEY = "attempt-0190c5a0-sent-twice"


def rows() -> Counter[str]:
    """How many rows each table of the business's database at work has."""
    connection = connections[current_alias()]
    with connection.cursor() as cursor:
        tables = connection.introspection.table_names(cursor)
        quote = connection.ops.quote_name
        cursor.execute(" UNION ALL ".join(f"SELECT %s, count(*) FROM {quote(table)}" for table in tables), tables)
        return Counter(dict(cursor.fetchall()))


def sent_twice(name: str, send: Callable[..., Any], key: str = KEY) -> tuple[Any, Any]:
    """The answers of ``send(attempt_key=key)`` sent twice, once the second has written nothing new: ``send`` is how
    the app's test sends the write ``name``, and it has to run it each time."""
    write = get(name)
    calls = []
    body = write.fn

    def counted(ctx, data):
        calls.append(data.attempt_key)
        return body(ctx, data)

    write.fn = counted
    try:
        first = send(attempt_key=key)
        before = rows()
        again = send(attempt_key=key)
        after = rows()
    finally:
        write.fn = body
    assert calls == [key, key], f"{name} was not sent twice with its key: {calls}"
    assert after == before, f"{name} sent again wrote {dict(after - before)} and took away {dict(before - after)}"
    return first, again
