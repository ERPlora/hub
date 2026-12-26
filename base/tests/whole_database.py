"""Where a text is kept in the database of the business at work, whatever the table: what an erasure must leave nowhere."""

from django.db import connections, router
from live.models import OutboxEvent


def tables_keeping(text: str) -> set[str]:
    """The tables of the business at work with a row that holds ``text`` in any of its columns (JSON included)."""
    connection = connections[router.db_for_read(OutboxEvent)]
    quote = connection.ops.quote_name
    with connection.cursor() as cursor:
        found = set()
        for table in connection.introspection.table_names(cursor):
            cursor.execute(f"SELECT EXISTS (SELECT 1 FROM {quote(table)} AS kept WHERE strpos(kept::text, %s) > 0)", [text])
            if cursor.fetchone()[0]:
                found.add(table)
    return found
