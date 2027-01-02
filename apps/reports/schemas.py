"""Input and output schemas of Reports' operations (OpenAPI, the notebook's tools, 422 per field)."""

import datetime as dt
from typing import Annotated, Any, Literal
from uuid import UUID

from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from live.operations import registry
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, field_validator, model_validator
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
EXAMPLE_REPORT = "019b7c2e-4a10-7d3f-9a2b-3c4d5e6f7a81"
EXAMPLE_BLOCK = "019b7c2e-5b21-7e40-8b3c-4d5e6f7a8b92"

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

    key: str = Field(
        title=gettext_noop("List"), max_length=100,
        description="`sales`, `sale_lines`, `products`, `customers`, `invoices` or `cash_sessions`, or any app's list by "
        "the name of its read (`expense.expense.list`).",
        examples=["sales"],
    )
    params: dict[str, Any] = Field(
        title=gettext_noop("Filters"), default_factory=dict,
        description="Filters of that list, by the names it takes; the report's period sets its dates. Empty: no filter.",
        examples=[{"payment_method_name": "Card"}],
    )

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
    name: str = Field("", max_length=120, description="The list's name as its screen gives it («Expenses»).", examples=["Sales"])


class SourceOut(Schema):
    key: str = Field(description="The source's key, as `SourceIn` takes it (`sales`, `sale.sale.list`).")
    label: str = Field(description="What a chip or a picker calls it: «Sales».")
    params: dict[str, Any] = Field(description="The filters of its list it is read with.")
    shown: list[str] = Field(default_factory=list, description="Each filter as its list showed it, for the notebook's header.")
    dates: list[str] = Field(
        default_factory=list, description="Its filters of its first and last day, which the report's period sets."
    )


# The period of a report


class PeriodIn(Schema):
    period: PeriodKey = Field("this_month", examples=["last_month"], description="The dates its blocks count, moving "
        "with time (`this_month` opened next month is the new month); `custom`, its own days; empty, all of them.")
    period_from: dt.date | None = Field(None, description="The first day of a `custom` period.", examples=["2026-12-01"])
    period_to: dt.date | None = Field(None, description="The last day of a `custom` period.", examples=["2026-12-31"])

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
        "(the report's sets it); for a change, only the change asked.",
        examples=["Which products sell the most?"],
    )
    sources: list[SourceIn] = Field(
        min_length=1, max_length=MAX_SOURCES, description="The data it reads, 1 to 4 sources.", examples=[[{"key": "sales"}]]
    )
    title: Request | None = Field(
        None, description="A new title for the block changed, only when the person asks to rename it; else it keeps its own."
    )
    period: PeriodIn | None = Field(
        None, description="Only when the person names a period: that one, which becomes the report's for every block."
    )


class ForCallIn(Schema):
    """The chat's call for a block, as the page that answers it hands it over: the ``continuation`` of the chat's turn
    that asked for it and the call's id, for its calculation to count in the message the chat already spent."""

    continuation: str = Field(json_schema_extra=SYSTEM_DATUM, min_length=1, max_length=4096, description="The `continuation` of the chat's turn that asked.")
    call_id: str = Field(json_schema_extra=SYSTEM_DATUM, min_length=1, max_length=256, description="The id of the chat's call that asked for the block.")


class BlockRunIn(BlockAskIn):
    report_id: UUID = Field(description="The report the block is in.", examples=[EXAMPLE_REPORT])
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
    id: UUID = Field(title=T_BLOCK, description="The block's id.", json_schema_extra=A_BLOCK, examples=[EXAMPLE_BLOCK])


class BlockFoundOut(Schema):
    """A block as a card names it."""

    id: UUID
    name: str = Field(description="What it asked.")
    report: str = Field(description="The name of its report.")


class BlockDuplicateIn(AttemptIn, BlockRefIn):
    """The block to copy: the same attempt sent again answers the copy it made."""


class BlockMoveIn(BlockRefIn):
    position: int = Field(ge=1, description="Its new place, from 1; past the last, the last.", examples=[1])


class BlockChartIn(BlockRefIn):
    chart: ChartView = Field(description="How its chart is shown, or `table`; empty, as its code drew it.", examples=["bar"])


# What the isolated function hands back


class TextOut(Schema):
    type: Literal["text"] = Field(description="A sentence of the result.")
    text: str = Field(description="The sentence, its dates and amounts written in the business's language.")


class FigureOut(Schema):
    type: Literal["figure"] = Field(description="One value with what it is.")
    label: str = Field(description="What the value is: «Sales».")
    value: float | None = Field(description="In units of its format: 1234.5 is 1,234.50 €, 21 is 21 %; none without one.")
    format: ValueFormat = Field(description="`currency` (the business's), `number` or `percent`.")


class TableOut(Schema):
    type: Literal["table"] = Field(description="A table of the result.")
    columns: list[str] = Field(description="The column names, in order.")
    rows: list[list[Any]] = Field(description="The rows, each with one value per column.")
    formats: dict[str, ValueFormat] = Field(
        default_factory=dict, description="The columns that hold amounts or percentages, by name, with a figure's formats."
    )


class ChartOut(Schema):
    type: Literal["chart"] = Field(description="A chart the app draws.")
    kind: ChartKind = Field(description="`line`, `bar` or `list` (a list with bars), as its code drew it.")
    title: str = Field("", description="The chart's title; empty without one.")
    labels: list[str] = Field(description="What each value is, in order: a day, a product.")
    values: list[float | None] = Field(description="One value per label; none where there is none.")
    format: ValueFormat = Field("number", description="What its values are, with the formats of a figure.")


class ImageOut(Schema):
    type: Literal["image"] = Field(description="A picture, such as a chart the app does not draw (a pie, a heat map).")
    media_type: str = Field(description="The image's type: `image/png`.")
    data: str = Field(description="The image, in base64.")


class FileOut(Schema):
    type: Literal["file"] = Field(description="A file to download.")
    name: str = Field(description="The file's name.")
    media_type: str = Field(description="The file's type.")
    data: str = Field(description="The file, in base64.")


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
    status: Literal["done", "empty", "failed"] = Field(
        description="`done`, calculated; `empty`, no source has rows in the period; `failed`, see `error`."
    )
    outputs: list[Output] = Field(description="The pieces of the result, in order: sentences, figures, tables, charts…")
    error: BlockErrorOut | None = Field(description="Why it failed; none unless `failed`.")
    duration_ms: int | None = Field(description="How long the calculation took, in milliseconds; none if nothing ran.")
    corrected: bool = Field(description="Whether a first code failed and a second came right.")
    calculated_at: dt.datetime = Field(description="When it was calculated, ISO 8601 with the UTC offset.")


class BlockOut(Schema):
    id: UUID = Field(description="The block's id.")
    report_id: UUID = Field(description="The id of its report.")
    position: int = Field(description="Its place in the report, from 1.")
    request: str = Field(description="What it asked, in the person's words: its title.")
    sources: list[SourceOut] = Field(description="The data it reads.")
    chart: ChartView = Field(description="How its chart is shown, or `table`; empty, as its code drew it.")
    pinned: bool = Field(description="Whether it is on the Home of every device, as a panel.")
    result: BlockResultOut | None = Field(
        description="The last result whoever asks calculated; none when someone else did, or nobody yet."
    )


class BlockRunOut(BlockOut):
    told: str = Field(description="What the assistant hears of this calculation: its outputs, or why it failed.")
    report_period: PeriodIn = Field(description="The report's period the block counted: the one the request named, if any.")


class DeletedOut(Schema):
    id: UUID = Field(description="The id of what was deleted.")


class PinnedBlocksIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{}]})


class PinnedBlockOut(Schema):
    """A block on the Home, as its panel: the Home's list of panels takes its title and its props from it."""

    id: UUID = Field(description="The block's id.")
    title: str = Field(description="The name of its report: the panel's title.")
    request: str = Field(description="What the block asked.")


class PinnedBlocksOut(Schema):
    rows: list[PinnedBlockOut] = Field(description="The blocks on the Home, by report and in their order.")


# Reports


class ReportCreateIn(PeriodIn):
    title: str = Field("", max_length=120, description="Its name; empty until it is saved with one.", examples=["Bar sales"])
    sources: list[ReportSourceIn] = Field(
        default_factory=list,
        max_length=MAX_SOURCES,
        description="The list a screen opens it with; leave it out: a report without one reads any data.",
        examples=[[{"key": "sales", "params": {"payment_method_name": "Card"}, "shown": ["Card"], "name": "Sales"}]],
    )


class ReportRefIn(Schema):
    id: UUID = Field(title=T_REPORT, description="The report's id.", json_schema_extra=A_REPORT, examples=[EXAMPLE_REPORT])


class ReportFoundOut(Schema):
    """A report as a card names it."""

    id: UUID
    name: str = Field(description="Its name, or how the screens call one without a name yet.")


class ReportDetailIn(ReportRefIn):
    offset: ReadOn = 0


class ReportDuplicateIn(AttemptIn, ReportRefIn):
    """The report to copy: the same attempt sent again answers the copy it made."""


class ReportTitleIn(ReportRefIn):
    title: Title = Field(description="Its name, up to 120 characters.", examples=["Bar sales"])


class ReportPeriodIn(PeriodIn, ReportRefIn):
    pass


class ReportListIn(Schema):
    limit: int = Field(50, ge=1, le=100, description="How many reports a page holds, 1 to 100.", examples=[20])
    offset: int = Field(0, ge=0, description="How many reports to skip: the first of the page, from 0.", examples=[0])
    search: str | None = Field(None, max_length=120, description="A piece of the name.", examples=["sales"])
    sort: ReportSort = Field(
        "-updated_at", description="By name or by last change; a leading «-» is descending. The most recently changed "
        "first by default.", examples=["title"]
    )


class ReportRowOut(Schema):
    id: UUID = Field(description="The report's id.")
    title: str = Field(description="Its name.")
    blocks: int = Field(description="How many blocks it has.")
    period: PeriodKey = Field(description="The dates its blocks count.")
    saved_at: dt.datetime = Field(description="When it was last saved, ISO 8601 with the UTC offset.")
    saved_by: PersonName = Field(description="Who saved it last, by name.")
    updated_at: dt.datetime = Field(description="When it last changed, ISO 8601 with the UTC offset.")
    calculated_at: dt.datetime | None = Field(description="When whoever asks last calculated one of its blocks; none if never.")


class ReportPageOut(Schema):
    rows: list[ReportRowOut] = Field(description="The reports of the page.")
    total: int = Field(description="How many reports there are in every page together.")
    limit: int = Field(description="The page's size, as asked.")
    offset: int = Field(description="How many reports were skipped, as asked.")


class ReportOut(Schema):
    id: UUID = Field(description="The report's id.")
    title: str = Field(description="Its name; empty until it is saved with one.")
    saved: bool = Field(description="Saved, for everybody who can see Reports; else a notebook only its opener sees.")
    sources: list[SourceOut] = Field(description="The lists it was opened with; empty, it reads any data.")
    period: PeriodKey = Field(description="The dates its blocks count.")
    period_from: dt.date | None = Field(description="The first day of a `custom` period; none for another.")
    period_to: dt.date | None = Field(description="The last day of a `custom` period; none for another.")
    updated_at: dt.datetime = Field(description="When it last changed, ISO 8601 with the UTC offset.")
    blocks: list[BlockOut] = Field(description="Its blocks, in their order.")


# What the notebook offers


class SourceInfoOut(Schema):
    key: str = Field(description="The source's key, as `SourceIn` takes it: `sales`.")
    label: str = Field(description="What a chip or a picker calls it: «Sales».")
    operation: str = Field(description="The list it reads: `sale.sale.list`.")
    dated: bool = Field(description="Whether the report's period filters it.")
    columns: list[str] = Field(description="The columns of its rows the person can see.")


class SourceListIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{}]})


class SourceListOut(Schema):
    sources: list[SourceInfoOut] = Field(description="Reports' own sources the person may read.")


class ToolListIn(Schema):
    report_id: UUID | None = Field(None, description="The report the notebook is on; none for a new one.", examples=[EXAMPLE_REPORT])


class ToolOut(Schema):
    name: str = Field(description="The tool's name: `run_block` or `cannot_answer`.")
    description: str = Field(description="What the assistant is told it does.")
    parameters: dict[str, Any] = Field(description="Its arguments, as a JSON Schema.")


class ToolListOut(Schema):
    tools: list[ToolOut] = Field(description="`run_block`, only when the person may read some source, and `cannot_answer`.")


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
