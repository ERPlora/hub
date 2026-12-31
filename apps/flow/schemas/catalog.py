"""Schemas of what an automation is built from (``flow.catalog.read``, ``flow.operation.get``, ``flow.event.get``): the
events, actions and reads of the active apps, and an operation or an event by its name."""

from typing import Annotated, Literal

from ninja import Field, Schema

from apps.flow.models import EVENT_MAX_LENGTH
from apps.flow.schemas.fields import In


class OperationRefIn(In):
    operation: str = Field(max_length=96, description="The operation to name, by its registered name.")


class OperationNameOut(Schema):
    operation: str
    label: str


class EventRefIn(In):
    event: str = Field(max_length=EVENT_MAX_LENGTH, description="The event to name, by its name.")


class EventNameOut(Schema):
    event: str
    label: str


class CatalogIn(In):
    apps: list[Annotated[str, Field(max_length=64)]] | None = Field(
        None,
        max_length=30,
        description="Every event and action of these apps, by their id (`task`, `cash_register`).",
    )
    names: list[Annotated[str, Field(max_length=96)]] | None = Field(
        None,
        max_length=30,
        description="These events and actions, by name (`cash_register.session.closed`, `task.task.create`).",
    )
    only_names: bool = Field(
        False,
        description="The events and only the names of the actions (`action_names`), to choose which to read whole "
        "by `names`.",
    )


class EventChoiceOut(Schema):
    value: str | int
    label: str


#: What a datum an event brings is: what its app declares (an ``amount``, a ``choice``) or, without it, what it brought.
DatumKind = Annotated[
    Literal["amount", "choice", "yes_no", "date", "time", "date_time", "number", "id", "text", "empty"],
    Field(json_schema_extra={"choices_of": "datum_kind"}),
]


class EventDatumOut(Schema):
    name: str
    kind: DatumKind


class CatalogEventOut(Schema):
    name: str
    app: str
    app_name: str
    choices: dict[str, list[EventChoiceOut]] = Field(
        default_factory=dict,
        description="The data it brings that only take the values of a list, by name (`direction`), each value as it "
        "is compared (`inbound`) with its words.",
    )
    data: dict[str, EventDatumOut] | None = Field(
        None,
        description="Of an event read by its name (`names`), the data it brought the last time it happened here, by path "
        "(`input.difference`), each with its name on the screens and what it is; empty when it has not happened yet or brought nothing.",
    )


class ItemOut(Schema):
    type: str
    choices: list[str]
    words: str | None = Field(None, description="Each value is a record: the datum that says it in words (`service`).")
    by_id: str | None = Field(None, description="Of that record, the datum that takes it by its id (`service_id`).")


class FieldOut(Schema):
    name: str
    type: str
    required: bool
    description: str
    choices: list[str]
    by_id: str | None = Field(
        None,
        description="The datum that takes by its id the record this one says in words: the action takes it either way, "
        "never both (`assigned_to_id` for `assignee`, `id` for `task`).",
    )
    item: ItemOut | None = Field(
        None,
        description="Of an `array`, what each of its values is: it always takes a list, also for one value.",
    )


class CatalogActionOut(Schema):
    name: str
    kind: Literal["command", "query"] = Field(json_schema_extra={"choices_of": "step_kind"})
    app: str
    app_name: str
    description: str
    fields: list[FieldOut]
    outputs: list[str] = Field(
        description="What a step of it leaves for the later ones, by its path below the step (`steps.<id>.<path>`): "
        "its fields, each object among them followed by what it holds (`item`, `item.unit_price`), never what is inside "
        "a list; and a read's `found` and `count`."
    )
    output_choices: dict[str, list[EventChoiceOut]] = Field(
        default_factory=dict,
        description="The `outputs` that only take the values of a list, by name (`priority`), each value as it is "
        "compared (`high`) with its words.",
    )
    yes_no: list[str] = Field(
        default_factory=list,
        description="The `outputs` that are a yes or a no (`is_active`), compared with `true` or `false`.",
    )
    #: Whether «Ask the assistant» may use it (its ``ai=`` offers it to the assistant).
    assistant: bool = False
    #: Whether it needs a person's yes first: only an «Ask the assistant» step with «Ask me first» may use it.
    ask_first: bool = False


class CatalogAppOut(Schema):
    app: str
    app_name: str


class CatalogOut(Schema):
    events: list[CatalogEventOut]
    actions: list[CatalogActionOut]
    #: With ``only_names``, the actions by name alone, instead of whole in ``actions``.
    action_names: list[str] = []
    #: The installed apps that are off in the business: what a saved automation may still name (hub#1054).
    off_apps: list[CatalogAppOut]
    #: How a yes and a no are written, in lower case: what a condition saved before with one typed opens as.
    yes_no_words: dict[str, bool] = {}
