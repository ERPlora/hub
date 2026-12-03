"""The key of a caller's attempt at a write, as any app's schema declares it."""

from typing import Annotated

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
