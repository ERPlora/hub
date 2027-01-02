"""What the edits of one record share, called from inside an app's ``services``: the fields sent and what they change.
Finding and locking the row, saving it and when its event is recorded stay in each operation, which is where they
differ."""

from collections.abc import Collection
from typing import Any

from django.db.models import Model
from ninja import Schema


def sent_fields(data: Schema, *, exclude: Collection[str] = (), clearable: Collection[str] = ()) -> dict[str, Any]:
    """The fields the caller sent, without those in ``exclude`` (the ones that name the record). A ``null`` leaves its
    field as it is, except in ``clearable``, where it empties it."""
    sent = data.model_dump(exclude_unset=True, exclude=set(exclude))
    return {field: value for field, value in sent.items() if value is not None or field in clearable}


def apply_changes(row: Model, sent: dict[str, Any]) -> dict[str, Any]:
    """Sets on ``row`` the values of ``sent`` that differ from its own, and answers them; it does not save it."""
    changes = {field: value for field, value in sent.items() if getattr(row, field) != value}
    for field, value in changes.items():
        setattr(row, field, value)
    return changes
