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
        examples=[["appointment", "task"]],
    )
    names: list[Annotated[str, Field(max_length=96)]] | None = Field(
        None,
        max_length=30,
        description="These events and actions, by name (`cash_register.session.closed`, `task.task.create`).",
        examples=[["appointment.appointment.cancelled", "task.task.create"]],
    )
    only_names: bool = Field(
        False,
        description="The events and only the names of the actions (`action_names`), to choose which to read whole "
        "by `names`.",
        examples=[True],
    )


class EventChoiceOut(Schema):
    value: str | int = Field(description="The value as it is compared (`inbound`).")
    label: str = Field(description="Its words, in the reader's language.")


#: What a datum an event brings is: what its app declares (an ``amount``, a ``choice``) or, without it, what it brought.
DatumKind = Annotated[
    Literal["amount", "choice", "yes_no", "date", "time", "date_time", "number", "id", "text", "empty"],
    Field(json_schema_extra={"choices_of": "datum_kind"}),
]


class EventDatumOut(Schema):
    name: str = Field(description="Its name on the screens, in the reader's language.")
    kind: DatumKind | None = Field(
        description="What it is: an `amount` is in cents; a `choice` takes the values of a list; `empty` came with "
        "no value; none when the event has not happened here yet and its app does not declare it."
    )


class CatalogEventOut(Schema):
    name: str = Field(description="The event's name (`sale.sale.completed`).")
    app: str = Field(description="The app it happens in, by its id.")
    app_name: str = Field(description="That app's name, in the reader's language.")
    choices: dict[str, list[EventChoiceOut]] = Field(
        default_factory=dict,
        description="The data it brings that only take the values of a list, by name (`direction`), each value as it "
        "is compared (`inbound`) with its words.",
    )
    data: dict[str, EventDatumOut] | None = Field(
        None,
        description="Of an event read by its name (`names`), the data it brought the last time it happened here or, when it "
        "has not happened yet, the data its app sends, by path (`input.difference`), each with its name on the screens and "
        "what it is; empty when it brings nothing.",
    )


class ItemOut(Schema):
    type: str = Field(description="What each value is: a JSON type, a format (`uuid`, `date`) or `choice`.")
    choices: list[str] = Field(description="For a `choice`, the values it takes; empty otherwise.")
    words: str | None = Field(None, description="Each value is a record: the datum that says it in words (`service`).")
    by_id: str | None = Field(None, description="Of that record, the datum that takes it by its id (`service_id`).")


class FieldOut(Schema):
    name: str = Field(description="The datum's name, as a step's `params` writes it.")
    type: str = Field(
        description="What it takes: a JSON type (`string`, `integer`, `array`), a format (`uuid`, `date`, `date-time`, "
        "`time`) or `choice`."
    )
    required: bool = Field(description="Whether the action needs it.")
    description: str = Field(description="What the datum is, as the action describes it.")
    choices: list[str] = Field(description="For a `choice`, the values it takes; empty otherwise.")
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
    name: str = Field(description="The action's or the read's name (`task.task.create`).")
    kind: Literal["command", "query"] = Field(
        description="`command`: an action that changes something; `query`: a read.",
        json_schema_extra={"choices_of": "step_kind"},
    )
    app: str = Field(description="The app it belongs to, by its id.")
    app_name: str = Field(description="That app's name, in the reader's language.")
    description: str = Field(description="What it does.")
    fields: list[FieldOut] = Field(description="The data it takes, one each.")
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
    assistant: bool = Field(False, description="Whether an «Ask the agent» step may use it.")
    ask_first: bool = Field(
        False,
        description="Whether it needs a person's yes first: only an «Ask the agent» step with «Ask me first» may use it.",
    )


class CatalogAppOut(Schema):
    app: str = Field(description="The app's id.")
    app_name: str = Field(description="Its name, in the reader's language.")


class CatalogOut(Schema):
    events: list[CatalogEventOut] = Field(description="The events an automation can start on, by app and name.")
    actions: list[CatalogActionOut] = Field(
        description="The actions and reads an automation can be granted, whole, by app and name; empty with `only_names`."
    )
    action_names: list[str] = Field([], description="With `only_names`, the actions and reads by name alone.")
    off_apps: list[CatalogAppOut] = Field(
        description="The installed apps that are off in this business, which a saved automation may still name."
    )
    yes_no_words: dict[str, bool] = Field(
        {},
        description="How a yes and a no are written, in lower case and in every language of the Hub (`true`, `sí`, "
        "`si`, `no`), each with the value a condition typed with it compares with.",
    )
