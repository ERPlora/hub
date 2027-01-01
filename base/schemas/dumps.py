"""Schemas of the copies of the business's data (``base.hub.dumps``, ``base.hub.dump_list``, ``base.hub.dump_link``)."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Schema
from pydantic import Field

from base.schemas.blueprints import RemovalOut
from base.who_acted import PersonName


class HubDumpsIn(Schema):
    """No input: the copies of the business of the request."""


class ResetSectionNameOut(Schema):
    id: str = Field(description="The section's app, by id.", examples=["inventory"])
    label: str = Field(description="Its name, in the person's language.", examples=["Inventario"])


class ResetStateOut(Schema):
    """How the last reset of the business went (``Hub.reset_sections``): asked, copying, emptying, done or failed."""

    state: Literal["copying", "emptying", "done", "failed"] = Field(
        description="copying the data first; emptying the sections; done; failed.",
        examples=["done"],
        json_schema_extra={"choices_of": "reset_state"},
    )
    sections: list[ResetSectionNameOut] = Field(description="The sections asked, by name.")
    requested_by: PersonName = Field(description="Who asked for it, by name.", examples=["Manolo García"])
    error: str = Field(
        description="Why it failed: dumps_unavailable, dump_failed, emptying_failed or hub_not_ready; empty otherwise."
    )
    removed: list[RemovalOut] = Field(description="What was removed of each section (done).")
    finished_at: dt.datetime | None = Field(description="When it ended, ISO 8601; null while it runs.")


class HubDumpOut(Schema):
    id: UUID = Field(description="The copy's id.", examples=["0190fad4-8f90-7ab2-9c34-e5f607182930"])
    kind: Literal["reset", "offboarding"] = Field(
        description="reset: made before a reset; offboarding: made when the business left.",
        examples=["reset"],
        json_schema_extra={"choices_of": "dump_kind"},
    )
    created_at: dt.datetime = Field(description="When it was made, ISO 8601 with its UTC offset.")
    bytes: int = Field(description="Its size in bytes.", examples=[7340032])


class HubDumpsOut(Schema):
    """``base.hub.dumps``: the copies of the business's data (newest first) and its last reset."""

    reset: ResetStateOut | None = Field(description="How the last reset went; null when there was none.")
    dumps: list[HubDumpOut] = Field(description="The copies, newest first.")


class HubDumpLinkIn(Schema):
    id: UUID = Field(description="The copy's id (base.hub.dumps).", examples=["0190fad4-8f90-7ab2-9c34-e5f607182930"])


class HubDumpLinkOut(Schema):
    url: str = Field(description="A link that downloads the copy, for 15 minutes.")
    expires_at: dt.datetime = Field(
        description="When the link stops working, ISO 8601 with its UTC offset.", examples=["2027-01-01T10:15:00+00:00"]
    )


class InternalDumpOut(Schema):
    id: str = Field(description="Its key in the bucket.")
    kind: Literal["reset", "offboarding"] = Field(json_schema_extra={"choices_of": "dump_kind"})
    created_at: dt.datetime
    bytes: int
    url: str


class InternalDumpsOut(Schema):
    """``GET /internal/hubs/{id}/dumps`` (saas ``hubs/README.md``, «Contrato para el Hub»)."""

    available: bool
    dumps: list[InternalDumpOut]

