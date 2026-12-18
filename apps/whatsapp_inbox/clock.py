"""The WhatsApp inbox's clock: one seam for every «now», so the tests never read the real time."""

import datetime as dt

from django.utils import timezone


def now() -> dt.datetime:
    """The current instant, aware, in UTC."""
    return timezone.now()

