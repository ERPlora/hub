"""The document of an automation, its steps: each kind of step and what it reads, and what is wrong with the
steps as a whole (repeated ids, data that no earlier step leaves)."""

from typing import Annotated, Any, Literal

from django.utils.translation import gettext_noop
from live.operations import NAME_RE
from ninja import Field
from pydantic import AfterValidator, StringConstraints, ValidationError, ValidatorFunctionWrapHandler, field_validator

from apps.flow import document, phrasing
from apps.flow.schemas.fields import (
    AN_ACTION,
    ASK_THEN,
    BAD_ACTION,
    BAD_HEADER,
    BAD_URL,
    CALL_ONLY,
    D_CONDITION,
    DUPLICATE_STEP,
    HEADER_NAME,
    NO_ACTION,
    STEP_READS_LATER,
    STEP_READS_NOTHING,
    WAIT_RANGE,
    Document,
    QuestionRole,
    StepCondition,
    StepId,
    _text,
)
from base.schemas.assistant import SYSTEM_DATUM, input_of
from base.schemas.shapes import says_shape

# What a step's «Only if…» and its failure do is said once, in the description of the steps that hold them.
D_RUN_IF = "«Only if…»: comparisons as in a condition's `when`."
D_ON_ERROR = "What a failure of this step does: `stop` (none) or `continue`."
# A step's kind, as the editor's buttons say it.
STEP_KIND = {"choices_of": "step_kind"}


class _OperationStep(Document):
    id: StepId = Field(json_schema_extra=SYSTEM_DATUM,
        description="The step's id; later steps read what it leaves as `steps.<id>.<field>`."
    )
    run_if: StepCondition | None = Field(None, title=gettext_noop("Only if"), description=D_RUN_IF)
    on_error: Literal["stop", "continue"] | None = Field(None, title=gettext_noop("If it fails"), description=D_ON_ERROR)
    operation: str = Field(title=gettext_noop("Action"), json_schema_extra=AN_ACTION,
        max_length=96, description="The operation of another app, by its name."
    )
    params: dict[str, Any] = Field(title=gettext_noop("With"), json_schema_extra=input_of("operation"),
        default_factory=dict,
        description="What the operation receives, each input by its name.",
    )

    @field_validator("operation")
    @classmethod
    def _operation(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError(str(NO_ACTION))
        if not NAME_RE.match(value):
            raise ValueError(str(BAD_ACTION))
        return value


class CommandStep(_OperationStep):
    kind: Literal["command"] = Field(title=gettext_noop("Step"),
        description="Do something: run an action of another app.",
        json_schema_extra=STEP_KIND,
    )


class QueryStep(_OperationStep):
    kind: Literal["query"] = Field(title=gettext_noop("Step"),
        description="Look something up: run a read of another app.",
        json_schema_extra=STEP_KIND,
    )
    result: Literal["first", "count"] = Field(
        "first", title=gettext_noop("What the result is"),
        description="`first`: the first row's fields; `count`: only how many. Both leave found and count.",
    )


class ConditionStep(Document):
    id: StepId = Field(json_schema_extra=SYSTEM_DATUM, description="The step's id.")
    kind: Literal["condition"] = Field(title=gettext_noop("Step"),
        description="Only continue if: otherwise the run ends here, without error.",
        json_schema_extra=STEP_KIND,
    )
    when: StepCondition = Field(description=D_CONDITION)


class DelayStep(Document):
    id: StepId = Field(json_schema_extra=SYSTEM_DATUM, description="The step's id.")
    run_if: StepCondition | None = Field(None, title=gettext_noop("Only if"), description=D_RUN_IF)
    kind: Literal["delay"] = Field(title=gettext_noop("Step"), description="Wait, counted from the previous step.", json_schema_extra=STEP_KIND)
    seconds: int = Field(title=gettext_noop("Wait (seconds)"),
        ge=document.MIN_DELAY_SECONDS,
        le=document.MAX_DELAY_SECONDS,
        description="How long, in seconds: a minute (60) to 30 days (2592000).",
    )

    @field_validator("seconds", mode="wrap")
    @classmethod
    def _seconds(cls, value: object, handler: ValidatorFunctionWrapHandler) -> int:
        # Its field asks for minutes, hours or days: «at least 60» would read as another number there.
        try:
            return handler(value)
        except ValidationError as error:
            if {item["type"] for item in error.errors()} & {"greater_than_equal", "less_than_equal"}:
                raise ValueError(str(WAIT_RANGE)) from None
            raise


HeaderName = Annotated[
    str,
    StringConstraints(pattern=r"^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$"),
    says_shape(HEADER_NAME),
]
#: Headers the Hub writes itself (or that HTTP forbids a caller to set).
OWN_HEADERS = frozenset({"host", "content-length", "transfer-encoding", "connection"})


class HttpStep(Document):
    id: StepId = Field(json_schema_extra=SYSTEM_DATUM, description="The step's id; later steps read `steps.<id>.status` and `steps.<id>.body`.")
    kind: Literal["http"] = Field(title=gettext_noop("Step"), description="Call another system: an https request, after the step's permission.", json_schema_extra=STEP_KIND)
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"] = Field("POST", title=gettext_noop("Method"), description="The HTTP method.")
    url: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] = Field(title=gettext_noop("Address"),
        description="The address: https:// and its host written by hand; `{{…}}` data only in the path or the "
        "query (percent-encoded). Its origin is the permission it asks for (`http:https://host`)."
    )
    headers: dict[HeaderName, Annotated[str, StringConstraints(max_length=4000)]] = Field(title=gettext_noop("Headers"),
        default_factory=dict,
        max_length=20,
        description="Headers to send; a value may read `{{secret.NAME}}` and `{{run.idempotency_key}}`. A key, token "
        "or password never goes in as it is, where whoever opens the automation would read it, and you never keep "
        "one: the person saves it in «Secrets», on the screen of this step, and the value names it "
        "(`Bearer {{secret.SHOP_KEY}}`); `flow.secret.list` says which are saved, so ask which one to use.",
    )
    body: Annotated[str, StringConstraints(max_length=65536)] = Field(
        "", description="What to send, as text (a datum inserted in a JSON body is JSON-escaped)."
    )
    timeout: int = Field(10, title=gettext_noop("Seconds to wait"), ge=1, le=30, description="Seconds to wait for the answer, 1 to 30.")
    run_if: StepCondition | None = Field(None, title=gettext_noop("Only if"), description=D_RUN_IF)
    on_error: Literal["stop", "continue"] | None = Field(None, title=gettext_noop("If it fails"), description=D_ON_ERROR)

    @field_validator("url")
    @classmethod
    def _plain_https(cls, value: str) -> str:
        if document.literal_origin(value) is None:
            raise ValueError(str(BAD_URL))
        return value

    @field_validator("headers")
    @classmethod
    def _own_headers(cls, value: dict[str, str]) -> dict[str, str]:
        for name in value:
            if name.lower() in OWN_HEADERS:
                raise ValueError(str(BAD_HEADER) % {"name": name})
        return value


class AskStep(Document):
    id: StepId = Field(json_schema_extra=SYSTEM_DATUM,
        description="The step's id; later steps read `steps.<id>.approved`, `.expired`, `.note` and `.answered_by`."
    )
    kind: Literal["ask"] = Field(title=gettext_noop("Step"), description="Ask someone first: the run waits for a person's yes or no.", json_schema_extra=STEP_KIND)
    title: _text(300, 1) = Field(description="The question, with `{{…}}` data filled in when it is asked.")
    details: _text(2000) = Field("", description="More words under the question, with `{{…}}` data.")
    role: QuestionRole = Field(
        "",
        description="Who answers: '' whoever runs the business, `manager` or `employee` (they always can too).",
        json_schema_extra={"choices_of": "asked_of"},
    )
    hours: int = Field(72, title=gettext_noop("Wait for the answer (hours)"), ge=1, le=720, description="How long to wait for the answer: 1 hour to 30 days.")
    on_no: Literal["stop", "continue"] = Field(
        "stop", description="A no: `stop` the run here or `continue`.", json_schema_extra=ASK_THEN
    )
    on_timeout: Literal["no", "stop", "continue"] = Field(
        "no",
        description="Nobody answered in time: `no` (what a no does), `stop` or `continue`.",
        json_schema_extra=ASK_THEN,
    )
    run_if: StepCondition | None = Field(None, title=gettext_noop("Only if"), description=D_RUN_IF)


OperationName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=96, pattern=NAME_RE.pattern)]
InputName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=64, pattern=r"^[A-Za-z_][A-Za-z0-9_]*$")]
D_PINNED = (
    "Data a tool always gets, fixed by the automation: `{tool: {input: value}}`, a tool of `tools` and an input of "
    "that tool, each value as in a step's `params` (a literal, a path such as `steps.s1.id` or text with `{{…}}`), "
    "filled in when it runs. The assistant never sees them and can neither change nor leave them out: what it sends "
    "for them is replaced. A tool whose fixed datum is empty when it runs is not used. E.g. "
    '`{"reservation.reservation.cancel": {"on_behalf_of": "{{steps.s1.id}}"}}`: it only cancels on behalf of the '
    "customer an earlier step read."
)


class UnansweredNotice(Document):
    operation: OperationName = Field(title=gettext_noop("Action"), json_schema_extra=AN_ACTION, description="The action done: a permission of the automation.")
    params: dict[str, Any] = Field(title=gettext_noop("With"), json_schema_extra=input_of("operation"), default_factory=dict, description="What it receives, each input by its name.")


class WaitingNotice(Document):
    operation: OperationName = Field(title=gettext_noop("Action"), json_schema_extra=AN_ACTION, description="The action that tells them: a permission of the automation.")
    params: dict[str, Any] = Field(title=gettext_noop("With"), json_schema_extra=input_of("operation"), default_factory=dict, description="What it receives, each input by its name.")
    said: InputName = Field(title=gettext_noop("Words said"),
        description="The input of `params` the assistant words, in the language of whoever waits; without its words, "
        "the one written there goes."
    )
    unanswered: UnansweredNotice | None = Field(
        None, title=gettext_noop("If nobody answers yes"), description="The action done when whoever was told gets no yes: a no, or nobody answering in time."
    )


class AssistantStep(Document):
    id: StepId = Field(json_schema_extra=SYSTEM_DATUM,
        description="The step's id; later steps read `steps.<id>.text` (what the assistant answered) and, when a change "
        "waited for a person, `.approved`, `.note` and `.answered_by`."
    )
    kind: Literal["assistant"] = Field(title=gettext_noop("Step"),
        description="Ask the agent: with nobody in front, it does the task with the reads and actions the step "
        "names and the automation was granted.",
        json_schema_extra=STEP_KIND,
    )
    prompt: _text(4000, 1) = Field(title=gettext_noop("What to ask it"), description="What it is asked to do, with `{{…}}` data filled in when it runs.")
    tools: list[OperationName] = Field(title=gettext_noop("What it may use"), json_schema_extra=AN_ACTION,
        default_factory=list,
        max_length=20,
        description="The reads and actions it may use, by name: each one is a permission of the automation.",
    )
    pinned: Annotated[dict[OperationName, dict[InputName, Any]], Field(max_length=20)] | None = Field(
        None, title=gettext_noop("Fixed data"), description=D_PINNED
    )
    mode: Literal["ask", "auto"] = Field(
        "ask", title=gettext_noop("Changes"),
        description="`ask`: a change it wants waits in «Waiting for your answer» for a yes; `auto`: it makes it on its "
        "own, as the automation. A read never waits.",
    )
    waiting: WaitingNotice | None = Field(
        None, title=gettext_noop("While a change waits"),
        description="With `ask`: tells whoever asked for a change, once per change, that it waits for a person's yes.",
    )
    also: Annotated[dict[InputName, _text(500, 1)], Field(max_length=5)] | None = Field(
        None, title=gettext_noop("Data it also hands over"),
        description="More data it hands over beside its answer, `{name: what to write in it}`: later steps read "
        "`steps.<id>.<name>`, a text, empty when it writes nothing.",
    )
    max_rounds: int = Field(6, title=gettext_noop("Most turns"), ge=1, le=10, description="Most times it may answer before it must be done: 1 to 10.")
    run_if: StepCondition | None = Field(None, title=gettext_noop("Only if"), description=D_RUN_IF)
    on_error: Literal["stop", "continue"] | None = Field(None, title=gettext_noop("If it fails"), description=D_ON_ERROR)


Step = Annotated[
    CommandStep | QueryStep | ConditionStep | DelayStep | HttpStep | AskStep | AssistantStep, Field(discriminator="kind")
]
DraftStep = Annotated[
    CommandStep | ConditionStep | DelayStep, Field(discriminator="kind")
]


def _condition_reads(condition: dict) -> list[str]:
    # The data it looks at and the data it compares with.
    return [*condition, *document.references(list(condition.values()))]


def _assistant_data(step: AssistantStep) -> list[Any]:
    unanswered = step.waiting.unanswered if step.waiting else None
    return [
        step.prompt,
        step.pinned or {},
        step.waiting.params if step.waiting else {},
        unanswered.params if unanswered else {},
    ]


def _reads(step: Any) -> list[str]:
    reads = _condition_reads(step.run_if) if getattr(step, "run_if", None) else []
    if step.kind in ("command", "query"):
        return reads + document.references(step.params)
    if step.kind == "condition":
        return _condition_reads(step.when)
    if step.kind == "http":
        texts = document.references([step.url, *step.headers.values(), step.body])
        return reads + [path for path in texts if not document.CALL_ONLY_RE.match(path)]
    if step.kind == "ask":
        return reads + document.references([step.title, step.details])
    if step.kind == "assistant":
        return reads + document.references(_assistant_data(step))
    return reads


def _call_only(step: Any) -> list[str]:
    """What a step reads of what only a call's texts may read (a secret, the call's key): anything in a
    condition, an «Only if…» (a call's own included) or the values of any other step."""
    found = _condition_reads(step.run_if) if getattr(step, "run_if", None) else []
    if step.kind in ("command", "query"):
        found += document.references(step.params)
    elif step.kind == "condition":
        found += _condition_reads(step.when)
    elif step.kind == "ask":
        found += document.references([step.title, step.details])
    elif step.kind == "assistant":
        found += document.references(_assistant_data(step))
    return [path for path in found if path.startswith(("secret.", "run."))]


def _repeated(steps: list[Any]) -> list[str]:
    """Two steps with the same id, said by their numbers."""
    problems: list[str] = []
    first: dict[str, int] = {}
    for number, step in enumerate(steps, start=1):
        if step.id in first:
            problems.append(str(DUPLICATE_STEP) % {"first": first[step.id], "second": number})
        first.setdefault(step.id, number)
    return problems


def document_problems(steps: list[Any]) -> list[str]:
    """What is wrong with ``steps`` as a whole: repeated ids, and data a step reads that is no data of
    the automation or that no earlier step leaves (only actions and reads leave something)."""
    problems = _repeated(steps)
    # A datum is named as the editor names it, with the steps the document has.
    said = phrasing.current([step.model_dump() for step in steps])
    leaves: set[str] = set()
    for number, step in enumerate(steps, start=1):
        for path in _call_only(step):
            problems.append(str(CALL_ONLY) % {"n": number, "path": phrasing.path_label(path, said)})
        for path in _reads(step):
            if path.startswith(("secret.", "run.")) and step.kind != "http":
                continue
            if not document.is_path(path):
                problems.append(str(STEP_READS_NOTHING) % {"n": number, "path": path})
            elif path.startswith("steps.") and path.split(".")[1] not in leaves:
                problems.append(str(STEP_READS_LATER) % {"n": number, "path": phrasing.path_label(path, said)})
        if step.kind in ("command", "query", "http", "ask", "assistant"):
            leaves.add(step.id)
    return problems


def _steps(value: list[Any]) -> list[Any]:
    problems = document_problems(value)
    if problems:
        raise ValueError(problems[0])
    return value


Steps = Annotated[
    list[Step], Field(max_length=document.MAX_STEPS), AfterValidator(_steps)
]
