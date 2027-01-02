"""Schemas of the system's status (``base.system.status``) and its event log (``base.event.list``)."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Schema
from pydantic import Field


# ── System ─────────────────────────────────────────────────────────────────────────────────────────────────────


class SystemStatusIn(Schema):
    """No input: the status of the hub of the request."""


class SystemStatusOut(Schema):
    """``base.system.status``: what runs. No usage figures: one service runs every business, so CPU, memory and
    connections have no figure per business."""

    version: str = Field(
        description="The release running: its commit, short; dev in local development.", examples=["87d68e7"]
    )
    released_at: dt.datetime | None = Field(
        description="When that release was published, ISO 8601; null when it is not known, never made up.",
        examples=["2026-12-30T09:15:00+00:00"],
    )


class EventListIn(Schema):
    """The last events between apps of the hub of the request."""

    search: str | None = Field(
        None,
        max_length=120,
        description="Only those holding this text, as System › Logs searches.",
        examples=["venta"],
    )
    level: Literal["info", "warning", "error"] | None = Field(
        None, description="Only the events of this level.", examples=["error"]
    )


class EventLogEntryOut(Schema):
    """An event between apps as System › Logs shows it: when, how it went and where it went; never its content."""

    id: UUID = Field(description="The event's id.")
    at: dt.datetime = Field(description="When it happened, ISO 8601 with its UTC offset.")
    level: Literal["info", "warning", "error"] = Field(
        description="info: delivered, waiting or nobody listens; warning: a delivery being tried again; error: a "
        "delivery given up on.",
        examples=["info"],
    )
    label: str = Field(
        description="The event in the person's words; its own name when nobody wrote them.",
        examples=["Se cobra una venta"],
    )
    name: str = Field(
        description="The event's own name, for whoever has to look it up.", examples=["sale.sale.completed"]
    )
    app: str = Field(description="The app that recorded it, by id.", examples=["sale"])
    app_name: str = Field(description="That app's name as the business knows it.", examples=["Ventas / TPV"])
    detail: str = Field(
        description="What happened to it, in the person's language.", examples=["Entregado a Facturación."]
    )


class EventListOut(Schema):
    entries: list[EventLogEntryOut] = Field(description="The last events, newest first.")

