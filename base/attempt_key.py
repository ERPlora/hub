"""The key of a caller's attempt at a write, as any app's schema declares it."""

from typing import Annotated

from ninja import Schema
from pydantic import Field, StringConstraints

#: Made once by the client and sent again on every retry of the same write, so a retry never charges, refunds or
#: sends twice. Its mark keeps it out of the assistant's card (``live.assistant.is_attempt_key``).
AttemptKey = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=8,
        max_length=128,
        pattern=r"^[A-Za-z0-9_.:-]+$",
    ),
    Field(json_schema_extra={"attempt_key": True}),
]


class AttemptIn(Schema):
    """A write whose retry makes nothing new."""

    attempt_key: AttemptKey | None = Field(
        None,
        description="A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again "
        "with it answers what the first try made and makes nothing else.",
    )
