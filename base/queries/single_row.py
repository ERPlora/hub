"""Reading what a business keeps in one row at most, like an app's settings (``base.services.single_row`` locks it to
write it)."""

from django.db.models import Manager, Model, QuerySet


def single_row[Row: Model](rows: Manager[Row] | QuerySet[Row]) -> Row:
    """The only one of ``rows`` (``Settings.objects``); without any, one with its defaults that is not saved."""
    return rows.first() or rows.model()
