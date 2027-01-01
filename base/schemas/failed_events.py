"""Schemas of the failed events (``base.failed_event.*``)."""

import datetime as dt
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import names

#: The assistant's card names a failed event as System does: by its words, never by its id.
SAID = names("base.failed_event.detail", name=("label",))


class FailedEventListIn(Schema):
    """A page of the failed events of the hub of the request, newest first."""

    limit: int = Field(default=50, ge=1, le=100, description="How many to return (1 to 100).", examples=[50])
    offset: int = Field(default=0, ge=0, description="How many to skip, to read the next pages.", examples=[0])


class FailedEventOut(Schema):
    """A delivery the relay gave up on: which event, from which app to which, how many attempts and the last error."""

    id: UUID = Field(
        description="The delivery's id: what is resent or discarded.", examples=["0190f8b2-6d7e-7f80-9a12-c3d4e5f60718"]
    )
    event_id: UUID = Field(description="The event's id.")
    label: str = Field(
        description="The event in the person's words; its own name when nobody wrote them.",
        examples=["Se cobra una venta"],
    )
    name: str = Field(
        description="The event's own name, for whoever has to look it up.", examples=["sale.sale.completed"]
    )
    source_app: str = Field(description="The app that recorded the event, by id.", examples=["sale"])
    source_app_name: str = Field(description="That app's name as the business knows it.", examples=["Ventas / TPV"])
    target_app: str = Field(description="The app it was for, by id.", examples=["invoice"])
    target_app_name: str = Field(description="That app's name as the business knows it.", examples=["Facturación"])
    route: str = Field(
        description="From which app to which, in the person's words.", examples=["De Ventas / TPV para Facturación"]
    )
    attempts: int = Field(description="How many times it was tried.", examples=[8])
    occurred_at: dt.datetime = Field(description="When the event happened, ISO 8601 with its UTC offset.")
    last_error: str = Field(
        description="The start of the last error, as the app said it; it may carry a customer's data."
    )
    retryable: bool = Field(
        description="false when the app it was for is no longer on in the business: resending it would fail again."
    )


class FailedEventListOut(Schema):
    items: list[FailedEventOut] = Field(description="The page asked, newest first.")
    total: int = Field(description="How many failed events the business has, beyond this page.", examples=[3])


class FailedEventIn(Schema):
    """A failed event of the hub of the request, by its id."""

    id: UUID = Field(
        title=gettext_noop("Failed event"),
        description="The delivery's id, as the list of failed events gives it.",
        examples=["0190f8b2-6d7e-7f80-9a12-c3d4e5f60718"],
        json_schema_extra=SAID,
    )


class FailedEventDiscardIn(Schema):
    id: UUID = Field(
        title=gettext_noop("Failed event"),
        description="The delivery's id, as the list of failed events gives it.",
        examples=["0190f8b2-6d7e-7f80-9a12-c3d4e5f60718"],
        json_schema_extra=SAID,
    )
    reason: str = Field(
        title=gettext_noop("Reason"),
        default="",
        max_length=500,
        description="Why it is discarded, optional: kept with who and when.",
        examples=["Factura hecha a mano"],
    )


class FailedEventOutId(Schema):
    id: UUID = Field(description="The delivery's id.", examples=["0190f8b2-6d7e-7f80-9a12-c3d4e5f60718"])


class FailedEventRetryAllIn(Schema):
    """No input: every failed event of the hub of the request that can be resent."""


class FailedEventCountOut(Schema):
    count: int = Field(description="How many failed events went back to the queue.", examples=[3])

