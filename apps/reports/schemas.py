"""Input and output schemas of Reports' operations (OpenAPI, the notebook's tools, 422 per field)."""

import datetime as dt
from typing import Annotated, Any, Literal
from uuid import UUID

from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from live.operations import registry
from ninja import Field, Schema
from pydantic import StringConstraints, field_validator, model_validator
from pydantic_core import PydanticCustomError, ValidationError

from apps.reports import sources
from apps.reports.sources import PAGING
from base.attempt_key import AttemptIn
from base.schemas.assistant import A_HANDED_FILE, ReadOn, SYSTEM_DATUM, held_in, names
from base.who_acted import PersonName

PeriodKey = Literal[
    "", "today", "yesterday", "last_7_days", "last_30_days", "this_week", "last_week", "this_month", "last_month",
    "this_year", "last_year", "custom",
]
#: The kinds a block's chart is drawn as, named as its chart switch names them (the block's ``chart``).
ChartKind = Annotated[Literal["line", "bar", "list"], Field(json_schema_extra={"choices_of": "chart"})]
#: What a figure, a chart or a column of a table holds (``ReportsConfig.choices``).
ValueFormat = Annotated[Literal["currency", "number", "percent"], Field(json_schema_extra={"choices_of": "value_format"})]
#: How a block's chart is shown: one of the kinds the function draws, or as a table.
ChartView = Literal["", "line", "bar", "list", "table"]
ReportSort = Literal["updated_at", "-updated_at", "title", "-title"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Request = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
Shown = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
#: The longest code a block keeps: far more than a calculation needs, far less than the call to the function takes.
MAX_CODE = 50_000
MAX_SOURCES = 4
#: The filters of a list, at most, as the notebook's header names them.
MAX_SHOWN = 12

NOT_A_FILTER = _("This list has no such filter.")
NOT_A_SOURCE = _("This is not a list Reports can read.")
ITS_OWN_ORDER = _("Reports reads every row in its own order: leave it out.")
PERIOD_DAYS = _("A custom period needs its first and its last day, the last not before the first.")

#: What the assistant's card calls the record a write acts on, and the reads that name it (never by its id): a report by
#: its name, a block by what it asked, with its report.
T_REPORT = gettext_noop("Report")
T_BLOCK = gettext_noop("Block")
A_REPORT = names("reports.report.find")
A_BLOCK = held_in(names("reports.block.find"), report=T_REPORT)


# What a block reads


class SourceIn(Schema):
    """A source by its key, with the filters of its list (those its list takes, checked as it checks them): one of
    Reports' own sources, or any list of an app by the name of its read."""

    key: str = Field(title=gettext_noop("List"), max_length=100)
    params: dict[str, Any] = Field(title=gettext_noop("Filters"), default_factory=dict)

    @field_validator("key")
    @classmethod
    def _a_list(cls, value: str) -> str:
        key = sources.source_key(value)
        if key is None:
            raise PydanticCustomError("invalid_source", gettext(NOT_A_SOURCE))
        return key

    @field_validator("params")
    @classmethod
    def _its_lists_filters(cls, value: dict, info) -> dict:
        key = info.data.get("key")
        if key is None:
            return value
        accepted = registry[sources.source_of(key).operation].input
        wrong = [
            {"type": PydanticCustomError("invalid_filter", gettext(ITS_OWN_ORDER if name in PAGING else NOT_A_FILTER)),
             "loc": (name,), "input": given}
            for name, given in value.items()
            if name in PAGING or name not in accepted.model_fields
        ]
        if wrong:
            raise ValidationError.from_exception_data("SourceIn", wrong)
        accepted.model_validate(value)
        return value


class ReportSourceIn(SourceIn):
    """The data a notebook is opened with: a list and its filters, with those filters as the list showed them, and the
    list's name as its screen gives it."""

    shown: list[Shown] = Field(json_schema_extra=SYSTEM_DATUM,
        default_factory=list,
        max_length=MAX_SHOWN,
        description="Each filter as the list showed it to the person («Card», «Total: 10 – 50»), for the notebook's "
        "header.",
    )
    name: str = Field("", max_length=120, description="The list's name as its screen gives it («Expenses»).")


class SourceOut(Schema):
    key: str
    #: What a chip or a picker calls it: «Sales».
    label: str
    params: dict[str, Any]
    shown: list[str] = Field(default_factory=list)
    dates: list[str] = Field(
        default_factory=list, description="Its filters of its first and last day, which the report's period sets."
    )


# The period of a report


class PeriodIn(Schema):
    period: PeriodKey = Field("this_month", description="The dates its blocks count; empty, all of them.")
    period_from: dt.date | None = Field(None, description="The first day of a `custom` period.")
    period_to: dt.date | None = Field(None, description="The last day of a `custom` period.")

    @model_validator(mode="after")
    def _its_days(self):
        if self.period != "custom":
            self.period_from = self.period_to = None
            return self
        if self.period_from is None or self.period_to is None or self.period_to < self.period_from:
            error = {"type": PydanticCustomError("invalid_period", gettext(PERIOD_DAYS)), "loc": ("period_to",), "input": self.period_to}
            raise ValidationError.from_exception_data("PeriodIn", [error])
        return self


# What a block asks for


class BlockAskIn(Schema):
    """A block asked of the notebook in words: what it answers and the data it reads. The Hub writes how it is
    calculated."""

    block_id: UUID | None = Field(None, title=gettext_noop("Block"), description="The block to change; leave it out for a new block.")
    request: Request = Field(
        description="What the block answers, in the person's words and language, as its title, without naming a period "
        "(the report's sets it); for a change, only the change asked."
    )
    sources: list[SourceIn] = Field(min_length=1, max_length=MAX_SOURCES)
    title: Request | None = Field(
        None, description="A new title for the block changed, only when the person asks to rename it; else it keeps its own."
    )
    period: PeriodIn | None = Field(
        None, description="Only when the person names a period: that one, which becomes the report's for every block."
    )


class ForCallIn(Schema):
    """The chat's call for a block, as the page that answers it hands it over: the ``continuation`` of the chat's turn
    that asked for it and the call's id, for its calculation to count in the message the chat already spent."""

    continuation: str = Field(json_schema_extra=SYSTEM_DATUM, min_length=1, max_length=4096)
    call_id: str = Field(json_schema_extra=SYSTEM_DATUM, min_length=1, max_length=256)


class BlockRunIn(BlockAskIn):
    report_id: UUID
    again: bool = Field(
        False, title=gettext_noop("Calculated again"),
        description="The block asked again because its own calculation failed: its code is written anew from its "
        "request and its data, never changed from the code that failed.",
    )
    for_call: ForCallIn | None = Field(None, json_schema_extra=SYSTEM_DATUM, description="The chat's call the block is asked from; none from elsewhere.")


class BlockKeptIn(Schema):
    """A block asked for, as the Hub keeps it: with the code written for it, which never leaves the Hub."""

    request: Request
    sources: list[SourceIn] = Field(min_length=1, max_length=MAX_SOURCES)
    code: str = Field(max_length=MAX_CODE)


class BlockRefIn(Schema):
    id: UUID = Field(title=T_BLOCK, json_schema_extra=A_BLOCK)


class BlockFoundOut(Schema):
    """A block as a card names it."""

    id: UUID
    name: str = Field(description="What it asked.")
    report: str = Field(description="The name of its report.")


class BlockDuplicateIn(AttemptIn, BlockRefIn):
    """The block to copy: the same attempt sent again answers the copy it made."""


class BlockMoveIn(BlockRefIn):
    position: int = Field(ge=1, description="Its new place, from 1; past the last, the last.")


class BlockChartIn(BlockRefIn):
    chart: ChartView = Field(description="How its chart is shown; empty, as the code drew it.")


# What the isolated function hands back


class TextOut(Schema):
    type: Literal["text"]
    text: str


class FigureOut(Schema):
    type: Literal["figure"]
    label: str
    value: float | None
    format: ValueFormat


class TableOut(Schema):
    type: Literal["table"]
    columns: list[str]
    rows: list[list[Any]]
    #: The columns that hold amounts or percentages, by name, with the formats of a figure.
    formats: dict[str, ValueFormat] = Field(default_factory=dict)


class ChartOut(Schema):
    type: Literal["chart"]
    kind: ChartKind
    title: str = ""
    labels: list[str]
    values: list[float | None]
    #: What its values are, with the formats of a figure.
    format: ValueFormat = "number"


class ImageOut(Schema):
    type: Literal["image"]
    media_type: str
    data: str


class FileOut(Schema):
    type: Literal["file"]
    name: str
    media_type: str
    data: str


Output = Annotated[TextOut | FigureOut | TableOut | ChartOut | ImageOut | FileOut, Field(discriminator="type")]


class RunnerErrorOut(Schema):
    kind: Literal["code_error", "timeout", "output_too_large", "bad_request"]
    message: str
    traceback: str = ""


class RunnerAnswer(Schema):
    ok: bool
    outputs: list[Output] = Field(default_factory=list)
    stdout: str = ""
    duration_ms: int = 0
    error: RunnerErrorOut | None = None

    @model_validator(mode="after")
    def _a_failure_says_why(self):
        if not self.ok and self.error is None:
            raise ValueError("A failed calculation comes with its error.")
        return self


# What a block keeps of its last calculation


class OutcomeIn(Schema):
    status: Literal["done", "empty", "failed"]
    outputs: list[Output] = Field(default_factory=list)
    stdout: str = ""
    error_code: str = ""
    error_message: str = ""
    traceback: str = ""
    duration_ms: int | None = None
    #: A first code failed and a second came right.
    corrected: bool = False


class BlockRecordIn(Schema):
    """The outcome of a calculation, kept with its block; with ``asked``, the block it asked for (new or changed)."""

    report_id: UUID
    block_id: UUID | None = None
    asked: BlockKeptIn | None = None
    outcome: OutcomeIn

    @model_validator(mode="after")
    def _a_block_to_keep_it_in(self):
        if self.block_id is None and self.asked is None:
            raise ValueError("A new block comes with what it asked.")
        return self


class BlockErrorOut(Schema):
    reason: str = Field(description="Why it failed: a code of the function's or of its data (`timeout`, `source_forbidden`…).")
    message: str = Field(description="What the person reads.")


class BlockResultOut(Schema):
    status: Literal["done", "empty", "failed"]
    outputs: list[Output]
    error: BlockErrorOut | None
    duration_ms: int | None
    corrected: bool
    calculated_at: dt.datetime


class BlockOut(Schema):
    id: UUID
    report_id: UUID
    position: int
    request: str
    sources: list[SourceOut]
    chart: ChartView
    #: On the Home of every device, as a panel.
    pinned: bool
    #: The last result whoever asks calculated; none when someone else did, or nobody yet.
    result: BlockResultOut | None


class BlockRunOut(BlockOut):
    told: str = Field(description="What the assistant hears of this calculation: its outputs, or why it failed.")
    report_period: PeriodIn = Field(description="The report's period the block counted: the one the request named, if any.")


class DeletedOut(Schema):
    id: UUID


class PinnedBlocksIn(Schema):
    pass


class PinnedBlockOut(Schema):
    """A block on the Home, as its panel: the Home's list of panels takes its title and its props from it."""

    id: UUID
    title: str = Field(description="The name of its report: the panel's title.")
    request: str = Field(description="What the block asked.")


class PinnedBlocksOut(Schema):
    rows: list[PinnedBlockOut]


# Reports


class ReportCreateIn(PeriodIn):
    title: str = Field("", max_length=120)
    sources: list[ReportSourceIn] = Field(
        default_factory=list,
        max_length=MAX_SOURCES,
        description="The list a screen opens it with; leave it out: a report without one reads any data.",
    )


class ReportRefIn(Schema):
    id: UUID = Field(title=T_REPORT, json_schema_extra=A_REPORT)


class ReportFoundOut(Schema):
    """A report as a card names it."""

    id: UUID
    name: str = Field(description="Its name, or how the screens call one without a name yet.")


class ReportDetailIn(ReportRefIn):
    offset: ReadOn = 0


class ReportDuplicateIn(AttemptIn, ReportRefIn):
    """The report to copy: the same attempt sent again answers the copy it made."""


class ReportTitleIn(ReportRefIn):
    title: Title


class ReportPeriodIn(PeriodIn, ReportRefIn):
    pass


class ReportListIn(Schema):
    limit: int = Field(50, ge=1, le=100)
    offset: int = Field(0, ge=0)
    search: str | None = Field(None, max_length=120)
    #: The most recently changed first by default; a leading «-» is descending.
    sort: ReportSort = "-updated_at"


class ReportRowOut(Schema):
    id: UUID
    title: str
    blocks: int
    period: PeriodKey
    saved_at: dt.datetime
    #: Who saved it last, by name.
    saved_by: PersonName
    updated_at: dt.datetime
    #: When whoever asks last calculated one of its blocks.
    calculated_at: dt.datetime | None


class ReportPageOut(Schema):
    rows: list[ReportRowOut]
    total: int
    limit: int
    offset: int


class ReportOut(Schema):
    id: UUID
    title: str
    saved: bool
    sources: list[SourceOut]
    period: PeriodKey
    period_from: dt.date | None
    period_to: dt.date | None
    updated_at: dt.datetime
    blocks: list[BlockOut]


# What the notebook offers


class SourceInfoOut(Schema):
    key: str
    label: str
    operation: str
    #: Whether the report's period filters it.
    dated: bool
    columns: list[str]


class SourceListIn(Schema):
    pass


class SourceListOut(Schema):
    sources: list[SourceInfoOut]


class ToolListIn(Schema):
    report_id: UUID | None = None


class ToolOut(Schema):
    name: str
    description: str
    parameters: dict[str, Any]


class ToolListOut(Schema):
    tools: list[ToolOut]


class ExportFileOut(Schema):
    """A report exported to a file, for the person to download."""

    filename: str = Field(description="The file's name: the report's.")
    content_type: str = Field(description="The file's type: a PDF or an Excel.")
    content_base64: str = Field(description="The file, in base64.", json_schema_extra=A_HANDED_FILE)


class BlockCsvOut(Schema):
    """The table of a block as a CSV, for the person to download."""

    filename: str = Field(description="The file's name: what the block asked.")
    content_type: str = Field(description="The file's type, a CSV.")
    csv: str = Field(description="The file's contents, with a header row.", json_schema_extra=A_HANDED_FILE)
