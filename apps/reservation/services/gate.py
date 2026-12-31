"""The lock of the book's settings row, under which every write that books asks the gate (queries/judging.py)."""

from apps.reservation.models import Settings


def lock_book() -> Settings:
    """The book's settings row, locked until the end of the transaction: every write that books waits
    here for the one before it (created the first time, with its factory rules)."""
    Settings.objects.get_or_create(singleton=True)
    return Settings.objects.select_for_update().get(singleton=True)
