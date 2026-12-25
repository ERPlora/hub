"""What a record keeps of the caller's attempt that made it, so the attempt sent again finds it and makes no other.

An answer can be lost on its way after the record was made: the caller cannot tell, and tries again with the same key
(``base.attempt_key``)."""

import hashlib
from collections.abc import Callable

from django.db import models
from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from base.attempt_key import AttemptIn


class Attempted(models.Model):
    attempt_key = models.CharField(_("attempt key"), max_length=128, null=True, blank=True, unique=True, editable=False)
    # Of all the attempt sent: its key with other content is another write, not a retry.
    attempt_digest = models.CharField(
        _("attempt content"), max_length=64, blank=True, default="", db_default="", editable=False
    )

    class Meta:
        abstract = True


def _digest(data: AttemptIn) -> str:
    return hashlib.sha256(data.model_dump_json(exclude={"attempt_key"}).encode()).hexdigest()


def attempt_of(data: AttemptIn) -> dict[str, str]:
    """The fields of the record ``data`` makes; none without a key."""
    return {} if data.attempt_key is None else {"attempt_key": data.attempt_key, "attempt_digest": _digest(data)}


def done_before[Record: Attempted](
    data: AttemptIn, find: Callable[[str], Record | None], reused: Callable[[Record], Conflict]
) -> Record | None:
    """The record this very attempt made, if any: ``find`` reads it by its key, and other content raises ``reused``."""
    if data.attempt_key is None:
        return None
    record = find(data.attempt_key)
    if record is not None and record.attempt_digest != _digest(data):
        raise reused(record)
    return record
