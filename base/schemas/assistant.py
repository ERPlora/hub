"""Schemas of the assistant (``base.assistant.*``, ``base.docs.search``), and the marks an app's
schemas give the data its card names (``names``, ``unless_given``, ``in_currency_of``) or says as its screen does
(``no_limit``, ``per_unit``) or as written (``IN_OWN_WORDS``), a file the person attaches in the chat (``AN_ATTACHED_FILE``), a file a read hands the person
(``A_HANDED_FILE``) and the names it reads (``exactly_one``, ``RecordNameOut``)."""

from typing import Annotated, Any, Literal

from django.utils.translation import gettext_noop
from live.assistant import OWN_WORDS
from ninja import Schema
from pydantic import Field, StringConstraints, field_validator


def names(  # noqa: PLR0913
    read: str,
    by: str = "id",
    name: tuple[str, ...] = ("name",),
    *,
    within: tuple[str, ...] = (),
    as_said: bool = False,
    unless: tuple[str, ...] = (),
) -> dict:
    """The mark of a datum that names a record by its id (base/cards/__init__.py ``REFERS``): the assistant's card names it
    as ``read`` answers it (the first of ``name`` not empty), never by the id. ``within``: the data of its own object
    ``read`` takes beside it, when the record is found inside another (a course by its name with its menu; hub#1245).
    ``as_said``: a datum the person says in words, which the card says as said when it cannot be read (several fit,
    none does, nobody is at hand) rather than leaving it out; never an id (``base.E009``). ``unless``: the data of its
    own object any of which, when it comes, makes the write take its record by it and not by this datum (a course's
    menu said by its name beside the course's id): the card then neither reads nor shows it (hub#1250)."""
    refers: dict = {"read": read, "by": by, "name": list(name)}
    if within:
        refers["within"] = list(within)
    if as_said:
        refers["as_said"] = True
    if unless:
        refers["unless"] = list(unless)
    return {"refers": refers}


def unless_given(mark: dict, *data: str) -> dict:
    """``mark`` (``names``) left unread when any of ``data`` of its own object comes (``unless``): one mark declared
    once, beside the datum each object takes its record by instead (a course's ``id``, a menu's ``combo_id``)."""
    return {"refers": {**mark["refers"], "unless": list(data)}}


def held_in(mark: dict, **titles: str) -> dict:
    """``mark`` (``names``) of a record held inside another, which two holders may each have one of with one name (a
    course in its menu): the card says, right after it, each datum of the read's answer ``titles`` names, under its
    title (``room_name="Room"``), in their order, as it says the record (base/cards/card_holders.py). A list of
    pairs, as a schema keeps the order of a list and not of the keys of an object."""
    return {"refers": {**mark["refers"], "held_in": [[datum, title] for datum, title in titles.items()]}}


#: The mark of a text of a list, or of its lines, that is the person's own words (``live.assistant.OWN_WORDS``): an
#: option of a select field, the value of a custom field, what an invoice line bills. The card says it as written, so
#: a list of them is said item by item, never by how many it carries.
IN_OWN_WORDS: dict = {OWN_WORDS: True}

#: The mark of a datum of the system, which the page fills and the person never reads (the version of the record the page
#: read, a step's key inside its automation, the state of a sign-in): the card of a write leaves it out, as it leaves
#: out the key of an attempt.
SYSTEM_DATUM: dict = {"system": True}


def input_of(operation_datum: str) -> dict:
    """The mark of an object that is the data of the operation the datum ``operation_datum`` beside it names (a step's
    ``params``): the card says each of them with the words of that operation."""
    return {"input_of": operation_datum}


#: The mark of a datum that takes a whole file in base64 (base/ai/attachments.py): from the chat, the model gives
#: the name of a file the person attached, and the turn gives the operation that file.
AN_ATTACHED_FILE: dict = {"attached_file": True}

#: The mark of the datum of a read's output that holds a whole file for the person (a CSV export as it is, or a file of
#: another type in base64), beside its ``filename`` and ``content_type`` (base/assistant/handed_files.py): in the chat,
#: the panel offers it to download and the model hears its name.
A_HANDED_FILE: dict = {"handed_file": True}

#: The mark of the datum of a read's output that is a whole HTML page (base/assistant/read_pages.py): the model hears it
#: without the images the page carries in itself.
A_PAGE: dict = {"page": True}

#: The ``offset`` of a read whose answer grows with the apps that are on and can be too long to be told to the assistant
#: at once: its cut says how many to leave out to read on (``live.assistant``). A screen reads it whole, without one.
ReadOn = Annotated[
    int,
    Field(ge=0, description="How many items of the answer's list to leave out, to read on where a cut answer stopped."),
]


def in_currency_of(read: str, by: str = "id", code: str = "currency") -> dict:
    """The mark of a datum that names a record in a currency of its own, a cart or a price list (base/cards/__init__.py
    ``CURRENCY``): the assistant's card says the amounts beside it in the currency ``read`` answers (its ``code``)."""
    return {"currency": {"read": read, "by": by, "code": code}}


def no_limit(value: int = 0) -> dict:
    """The mark of a whole number whose ``value`` means there is no limit (base/cards/card_marks.py ``NO_LIMIT``):
    the card says «No limit» for it, never the figure."""
    return {"no_limit": value}


def per_unit(*units: str, quantity: str = "", each: str = "", read: str = "") -> dict:
    """The mark of an amount that is a price for a unit (base/cards/card_marks.py ``PER_UNIT``): ``units``, the data
    beside it that name the unit, the first one sent; ``quantity``, the one that says how many of it; ``each``, the unit
    that is just each one; ``read``, on a change of a record, the read that answers those data of it by the same names:
    the ones the change does not send are the record's. The card names it «Price per kg», as the till writes
    «45,00 € / kg»."""
    declared = {"units": list(units), "quantity": quantity, "each": each}
    return {"per_unit": {**declared, "read": read} if read else declared}


def not_said(value: int = 0) -> dict:
    """The mark of a whole number whose ``value`` stands for nothing said (base/cards/card_marks.py ``NOT_SAID``):
    the card leaves it out, as a datum not sent."""
    return {"not_said": value}


def colour() -> dict:
    """The mark of a text that is a colour as ``#RRGGBB`` (base/cards/card_marks.py ``COLOUR``): the card paints its
    swatch beside the code, as the form does."""
    return {"colour": True}


def exactly_one(data: Any, message: Any) -> Any:
    """``data``, the input of an app's read of the names its assistant's card shows (``sale.record.get``,
    ``service.record.get``): one field per kind of record, of which exactly one is given; else ``message``, in the
    app's own words, refuses it (a 422). For a ``model_validator(mode="after")``."""
    if sum(getattr(data, name) is not None for name in type(data).model_fields) != 1:
        raise ValueError(str(message))
    return data


class RecordNameOut(Schema):
    """What an app's read of the names its assistant's card shows answers for a record (``exactly_one``)."""

    name: str = Field(description="What the screens of its app call it, in the reader's language.")



# ── Assistant ───────────────────────────────────────────────────────────────────────────────────────────────────


class AssistantCallIn(Schema):
    """A tool the model asked for, as the gateway gave it: its id, its name (``demo__item__create``) and its
    arguments as the model wrote them (JSON text); ``shown``, set by the Hub on the one whose card waits, the
    fingerprint of what that card showed, which the panel gives back with the calls that wait, so that the yes is
    for that card alone."""

    call_id: str = Field(
        json_schema_extra=SYSTEM_DATUM,
        min_length=1,
        max_length=200,
        description="The call's id, as the gateway gave it.",
        examples=["call_8f2k"],
    )
    name: str = Field(
        min_length=1, max_length=200, description="The tool's name.", examples=["inventory__product__list"]
    )
    arguments: str = Field(
        json_schema_extra=SYSTEM_DATUM,
        default="{}",
        max_length=1_000_000,
        description="Its arguments, JSON text.",
        examples=['{"search": "caña"}'],
    )
    shown: str = Field(json_schema_extra=SYSTEM_DATUM,
        default="",
        max_length=64,
        description="The fingerprint of what the card of this call showed the person; empty while no card was drawn "
        "for it.",
    )


class AssistantDecisionIn(Schema):
    """The person's answer to the card of the first pending write: ``accepted``, what it typed when the card asks to
    type (a word, or how many) and ``stop`` («Cancel all»: this write and the rest of the turn)."""

    call_id: str = Field(
        json_schema_extra=SYSTEM_DATUM,
        min_length=1,
        max_length=200,
        description="The call whose card was answered.",
        examples=["call_8f2k"],
    )
    accepted: bool = Field(description="true: yes to the card; false: no to this write.", examples=[True])
    typed: str = Field(
        json_schema_extra=SYSTEM_DATUM,
        default="",
        max_length=200,
        description="What the person typed when the card asks to type.",
    )
    stop: bool = Field(
        False, json_schema_extra=SYSTEM_DATUM, description="true: cancel this write and the rest of the turn."
    )


class AssistantPageToolIn(Schema):
    """A tool the page open in the browser offers the assistant, which does its calls itself: a name no tool of the Hub
    may have (theirs join their words with two ``_``), what it is for, in English, and the JSON Schema of its
    arguments."""

    name: str = Field(
        max_length=64, pattern=r"^[a-z][a-z0-9]*(_[a-z0-9]+)*$", description="The tool's name.", examples=["fill_form"]
    )
    description: str = Field(min_length=1, max_length=4000, description="What the tool does, in English.")
    parameters: dict[str, Any] = Field(
        json_schema_extra=SYSTEM_DATUM,
        description="The JSON Schema of its arguments.",
        examples=[{"type": "object", "properties": {}}],
    )


class AssistantTurnIn(Schema):
    """A turn of the assistant: the whole conversation (the person's browser keeps it), the tools the model asked for
    that still wait (``pending``) with their ``continuation``, the person's answer to the first one's card, whether
    the person is setting up the business (``setup``: the checklist goes to the model, read again), the tools the
    open page offers (``page_tools``) and what it says of itself (``page_now``)."""

    messages: list[dict[str, Any]] = Field(
        min_length=1,
        max_length=1000,
        description="The whole conversation, oldest first, in the chat format of role and content.",
        examples=[[{"role": "user", "content": "¿Cuántas cañas vendimos ayer?"}]],
    )
    continuation: str | None = Field(
        json_schema_extra=SYSTEM_DATUM, default=None, max_length=4096, description="The previous turn's continuation."
    )
    pending: list[AssistantCallIn] = Field(
        default_factory=list,
        max_length=64,
        description="The tools asked for that still wait, as the last turn gave them.",
    )
    decision: AssistantDecisionIn | None = Field(
        None, json_schema_extra=SYSTEM_DATUM, description="The person's answer to the first one's card."
    )
    setup: bool = Field(
        False,
        json_schema_extra=SYSTEM_DATUM,
        description="The person is setting up the business: the checklist goes along.",
    )
    page_tools: list[AssistantPageToolIn] = Field(json_schema_extra=SYSTEM_DATUM,
        default_factory=list,
        max_length=16,
        description="The tools the page open in the browser offers: the model is offered them too, and the page does "
        "their calls, so they come back answered in the conversation and never in the calls that wait.",
    )
    page_now: dict[str, Any] = Field(json_schema_extra=SYSTEM_DATUM,
        default_factory=dict,
        description="What the open page said of itself when the person sent the message, by the name of the tool that "
        "says it: the model hears it beside that message, as data, and the conversation never keeps it.",
    )


class AssistantHandedFileOut(Schema):
    filename: str = Field(description="The file's name.", examples=["productos.csv"])
    content_type: str = Field(description="The file's type.", examples=["text/csv"])
    content: str = Field(
        description="The whole file, as its screen's button saves it: a text as it is, any other type in base64."
    )


class AssistantExecutedOut(Schema):
    call_id: str = Field(description="The call's id.", examples=["call_8f2k"])
    name: str = Field(description="The operation («demo.item.create»), or the tool's name when there was none.")
    app: str = Field(description="The operation's app, by id; empty when there was none.", examples=["inventory"])
    app_name: str = Field(
        description="Where it happened, in the person's language, as its card says it: the app's name, or the "
        "platform's screen («Settings»); empty when there was no operation."
    )
    screen: str = Field(
        default="",
        description="The platform's screen it happened on, by its key («settings»), for the receipt to name it in the "
        "language it is read in; empty for an app's (its menu names it).",
    )
    kind: Literal["query", "command", ""] = Field(description="A read, a write, or empty without an operation.")
    outcome: Literal["ok", "error", "refused", "cancelled"] = Field(
        description="ok; error; refused (not allowed); cancelled (the person said no).", examples=["ok"]
    )
    code: str = Field(description="The error's code when it failed; empty when it went well.")
    reason: dict[str, str] = Field(
        default_factory=dict,
        description="Why it failed, for its receipt, keyed by the language it is said in («es»); empty unless it failed.",
    )
    file: AssistantHandedFileOut | None = Field(
        default=None, description="The file a read hands the person (a CSV export), to download under the answer."
    )


class AssistantMoneyOut(Schema):
    currency: str = Field(description="ISO 4217 code.", examples=["EUR"])
    decimals: int = Field(description="Decimals of its amounts, which come in the smallest unit.", examples=[2])


class AssistantFieldOut(Schema):
    name: str = Field(description="The datum's name in the operation.", examples=["price"])
    label: str = Field(description="How the screens call it, in the person's language.", examples=["Precio"])
    kind: Literal["text", "money", "bool", "list", "object", "empty"] = Field(
        description="How the card shows its value.",
        examples=["money"],
        json_schema_extra={"choices_of": "base.field_kind"},
    )
    value: Any = Field(default=None, description="Its value, said in words or as sent.", examples=[250])
    titled: bool = Field(
        default=False,
        description="Its label is the title its app wrote (a check, a table): the card calls it so over its own word "
        "for a datum it knows by its name.",
    )
    signed: bool = Field(
        default=False,
        description="An amount its app declares signed (a difference): written with its sign, «+» over.",
    )
    named: bool = Field(
        default=False,
        description="A list whose every item the server said in words (a record by its name, a moment, a value by its "
        "label, an amount): the card says its items; without it, how many it carries.",
    )
    choice: bool = Field(
        default=False,
        description="A value of a closed list («Light», «50 m»): the card says it by the name of its datum, also first.",
    )
    colour: bool = Field(
        default=False,
        description="A colour as #RRGGBB its schema declares: the card paints its swatch beside the code.",
    )
    money: AssistantMoneyOut | None = Field(
        default=None,
        description="The currency of an amount of a preview, as its read answers it (an invoice's); none = the "
        "business's, the card's own.",
    )


class AssistantCardOut(Schema):
    operation: str = Field(description="The write, by its operation's name.", examples=["inventory.product.create"])
    app: str = Field(description="Its app, by id.", examples=["inventory"])
    app_name: str = Field(description="Where it happens, in the person's language.", examples=["Inventario"])
    action: str = Field(description="The last part of the operation's name.", examples=["create"])
    risk: Literal["normal", "high"] = Field(
        description="high: a dangerous write, confirmed by typing.", examples=["normal"]
    )
    fields: list[AssistantFieldOut] = Field(description="The data it sends, as the card shows them.")
    count: int | None = Field(default=None, description="How many records it touches, for a write over several.")
    confirm_word: str = Field(description="What to type to confirm a dangerous write; empty for a normal one.")
    blocked: bool = Field(description="A dangerous write that names no record: not done from the chat.")
    money: AssistantMoneyOut | None = Field(default=None, description="The business's currency, for its amounts.")
    preview: list[AssistantFieldOut] | None = Field(
        default=None,
        description="What a dangerous write will do, as the read its app declares answers it for this person; none "
        "when its app declares no preview.",
    )
    settings: bool = Field(
        default=False,
        description="A write of settings (an app's, or the person's own): it touches no record, so the card names "
        "every datum, the first too.",
    )


class AssistantTurnOut(Schema):
    """The turn made ready (the route streams it, ``text/event-stream``): the tools' results to keep (``append``),
    what ran (``executed``), the card of the write that waits (``confirm``) with what still waits (``pending``), and
    what goes to the gateway (``messages``, ``tools``, ``instructions``, ``continuation``; no tool on the last round of
    the request); ``stop``, why it goes no further (``assistant.too_many_steps``)."""

    messages: list[dict[str, Any]] = Field(description="The conversation for the gateway.")
    append: list[dict[str, Any]] = Field(description="The tools' results to keep in the conversation.")
    executed: list[AssistantExecutedOut] = Field(description="What ran in this turn, for its receipts.")
    confirm: AssistantCardOut | None = Field(default=None, description="The card of the write that waits for a yes.")
    pending: list[AssistantCallIn] = Field(description="The tools asked for that still wait, to send back.")
    tools: list[dict[str, Any]] = Field(description="The tools offered to the model; none on the last round.")
    instructions: str = Field(description="The model's instructions for this round.")
    continuation: str | None = Field(default=None, description="To send back with the next turn.")
    stop: str = Field(
        default="", description="Why it goes no further; empty while it may.", examples=["assistant.too_many_steps"]
    )
    approvable: list[str] = Field(
        default_factory=list,
        description="The writes offered that this person runs only with a manager's approval, by operation name: the model "
        "says so before their card, and what it wrote beside them is kept with that card.",
    )


class AssistantUsageIn(Schema):
    """No input: this business's allowance of the month."""


class AssistantUsageOut(Schema):
    used: int = Field(description="Messages used this month.", examples=[137])
    limit: int = Field(description="Messages of the month in the plan; 0: the plan has no assistant.")
    resets_at: str | None = Field(
        None, description="When the allowance comes back (UTC); none for a demo.", examples=["2027-02-01T00:00:00Z"]
    )
    demo: bool = Field(description="A demo's allowance, which does not come back.")


#: The most excerpts of ERPlora's documentation a search returns (erplora.com's own cap, saas ASSISTANT-F28).
DOCS_SEARCH_MAX = 12


class DocsSearchIn(Schema):
    """A question about how ERPlora works, in the person's words; ``limit`` excerpts at most (up to 12)."""

    query: str = Field(min_length=1, max_length=500, description="The how-to question, in the person's words.")
    limit: int = Field(
        default=8,
        ge=1,
        description=f"How many excerpts to return, at most {DOCS_SEARCH_MAX}.",
        json_schema_extra={"maximum": DOCS_SEARCH_MAX},
    )

    @field_validator("query")
    @classmethod
    def _something_asked(cls, query: str) -> str:
        query = query.strip()
        if not query:
            raise ValueError("ask something")
        return query

    @field_validator("limit")
    @classmethod
    def _capped(cls, limit: int) -> int:
        return min(limit, DOCS_SEARCH_MAX)


class DocsExcerptOut(Schema):
    """An excerpt of ERPlora's documentation that answers, with where it comes from to cite it. Not which of
    erplora.com's sources it comes from: a code no screen names, which its panel's assistant leaves out too."""

    path: str
    heading: str = Field(description="The headings it sits under, to cite it.")
    text: str
    score: float = Field(description="How close it is to the question: 1 the same meaning, 0 nothing in common.")
    lang: str
    #: Written by the Hub, not by erplora.com (hub#1079): the model ends its answer with it as it comes.
    cite: str = Field(
        default="",
        description="The line the answer ends with to say where it comes from: «Source: <its headings>», in the "
        "person's language.",
    )


class DocsSearchOut(Schema):
    results: list[DocsExcerptOut]


class FindToolsIn(Schema):
    query: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)] = Field(
        description="The task, in a few words: «list the products of a category», «create a product»."
    )


class FoundToolOut(Schema):
    name: str = Field(description="The tool's name, to call it.")
    description: str = Field(description="What the tool does.")


class FindToolsOut(Schema):
    tools: list[FoundToolOut] = Field(description="The tools found, best first.")


class AssistantReportIn(Schema):
    """What erplora.com's ``report`` door takes, with its limits: a long answer is reported whole."""

    message_id: str = Field(
        json_schema_extra=SYSTEM_DATUM,
        min_length=1,
        max_length=128,
        description="The answer's id in the chat.",
        examples=["msg_01"],
    )
    reason: Literal["incorrect", "harmful", "instructions", "other"] = Field(
        title=gettext_noop("What is wrong with it"),
        description="incorrect; harmful; instructions (it did not follow them); other.",
        examples=["incorrect"],
        json_schema_extra={"choices_of": "report_reason"},
    )
    comment: str = Field(
        title=gettext_noop("Comment"),
        default="",
        max_length=20_000,
        description="What the person adds.",
        examples=["El total no cuadra"],
    )
    question: str = Field(default="", max_length=200_000, description="The question that led to it.")
    answer: str = Field(min_length=1, max_length=200_000, description="The answer reported, whole.")
    #: None, a browser that does not know.
    web: bool | None = Field(
        None, json_schema_extra=SYSTEM_DATUM, description="The answer brought pages of the web: its text is not mailed."
    )
    mode: Literal["server", "browser"] = Field(
        default="server", json_schema_extra=SYSTEM_DATUM, description="Which assistant gave the answer: the one of the server or the one of the browser."
    )


class AssistantReportOut(Schema):
    sent: bool = Field(description="erplora.com took the report.", examples=[True])
    duplicate: bool = Field(description="That answer was reported already: nothing new was sent.", examples=[False])
