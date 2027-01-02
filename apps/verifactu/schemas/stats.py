"""The figures of VeriFactu's widgets: compliance, records by status, the queue and the latest events."""

from typing import Literal

from ninja import Field, Schema

from apps.verifactu.schemas.events import EventOut
from apps.verifactu.schemas.fields import D_STATUS, EnvironmentCode, StatusCode


class ComplianceSummaryOut(Schema):
    not_in_aeat_count: int = Field(
        description="Records not in the AEAT yet: queued plus rejected, the Home panel's figure.", examples=[3]
    )
    queued_count: int = Field(
        description="Records in the queue (pending or sent without answer).", examples=[2]
    )
    rejected_count: int = Field(
        description="Records the AEAT rejected that no newer record corrects yet.", examples=[1]
    )
    in_aeat_count: int = Field(
        description="Records in the AEAT (accepted, with or without errors).", examples=[1284]
    )
    total: int = Field(
        description="Every record but the ones a newer record corrects: each counts as its correction.",
        examples=[1287],
    )
    environment: EnvironmentCode = Field(description="The environment now.", examples=["production"])


class StatusCountOut(Schema):
    status: StatusCode = Field(description="A status. " + D_STATUS, examples=["accepted"])
    label: str = Field(description="Its name in the reader's language.", examples=["Accepted"])
    total: int = Field(description="Records in it.", examples=[1280])


class RecordsByStatusOut(Schema):
    rows: list[StatusCountOut] = Field(description="One row per status.")


class ContingencySummaryOut(Schema):
    queued_count: int = Field(description="Records in the queue.", examples=[2])
    overdue_count: int = Field(description="Records whose attempt is due now.", examples=[1])
    severity: Literal["ok", "warning", "danger"] = Field(
        description="`ok`: the queue is empty; `warning`: records wait and none has failed yet; `danger`: at least one "
        "failed to go out.",
        examples=["warning"],
    )


class EventsRecentIn(Schema):
    limit: int = Field(10, ge=1, le=20, description="How many, 1 to 20.", examples=[5])


class EventsOut(Schema):
    rows: list[EventOut] = Field(description="The latest events.")
