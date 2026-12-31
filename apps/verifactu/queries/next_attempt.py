"""When a record still to be sent goes out next, as the queue's pass decides it (``services.sending``): its own time
(when it was sealed, or its retry after a failure), never before the time the AEAT asked its chain to wait between two
sends (``SendControl.next_send_at``)."""

import datetime as dt

from django.db.models import DateTimeField, OuterRef, QuerySet, Subquery
from django.db.models.functions import Greatest

from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record


def with_next_attempt(queryset: QuerySet[Record]) -> QuerySet[Record]:
    """``queryset`` with each record's next attempt as ``next_attempt`` (PostgreSQL's ``GREATEST`` skips the NULL of a
    chain with no wait)."""
    chain = SendControl.objects.filter(issuer_nif=OuterRef("issuer_nif"), environment=OuterRef("environment"))
    wait = Subquery(chain.values("next_send_at")[:1], output_field=DateTimeField())
    return queryset.annotate(next_attempt=Greatest("next_attempt_at", wait))


def next_attempt(record: Record) -> dt.datetime:
    return with_next_attempt(Record.objects.filter(pk=record.pk)).values_list("next_attempt", flat=True).get()
