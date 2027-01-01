"""The catalogue of operations as the assistant of the browser reads it (``base.operation.index``,
``describe``, ``words``, ``name``, ``check``, ``reach`` and ``preview``), and the form of an operation as a screen paints
it (``base.operation.form``)."""

from typing import Any, Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import ConfigDict, Field, Json

from base.schemas.assistant import input_of


class OperationIndexIn(Schema):
    """The operations this business can use; it needs no data."""


class OperationIndexOut(Schema):
    index: str = Field(
        description=(
            "A line per app that is on, with its operations by entity, `!` on the ones that write and `[help]` on the "
            "apps with a help."
        )
    )


class OperationDescribeIn(Schema):
    """An app, and which of its operations."""

    app: str = Field(max_length=100, description="The app's id, as the index starts its line.")
    operations: list[str] = Field(
        default_factory=list,
        max_length=20,
        description="The operations to read, as the index names them. Empty: all of the app's.",
    )


class OperationDescribeOut(Schema):
    operations: dict[str, dict[str, Any]] = Field(
        description="The contract of each operation by its name: what it is for and the JSON Schema of its data."
    )
    notes: list[str] = Field(description="What was not told, and why.")
    choose_from: list[str] = Field(
        description=(
            "The other operations of the app, to name the ones needed, as the index marks them and followed by what "
            "each is for when its description says it: `combo.combo.renew! — Change the dishes of a menu…`."
        )
    )


class OperationWordsIn(Schema):
    """An operation, by its name."""

    operation: str = Field(max_length=100, description="The operation's name, as the index says it.")


class RecordRead(Schema):
    """The read that names the record a datum takes."""

    read: str
    param: str = Field(description="The datum of the read that takes the value.")
    name: list[str] = Field(description="The data of its answer that name the record: the first one that is not empty.")
    within: list[str] = Field(description="The data beside this one the read takes too.")
    unless: list[str] = Field(description="The data beside this one that, when they come, name the record instead.")


class CurrencyRead(Schema):
    """Where the currency of the amounts beside a datum is: in its record or, with no read, in the datum itself."""

    read: str
    param: str
    code: str = Field(description="The datum of the read's answer that is the currency.")


class DatumWords(Schema):
    """A datum as the screens say it; a list, by what each of its items is."""

    label: str = Field(description="Its name, in the person's language.")
    money: bool = Field(description="An amount, in the minor unit of its currency.")
    number: bool = Field(description="A figure that may carry decimals.")
    secret: bool = Field(description="Never to be shown.")
    options: dict[str, str] = Field(description="The name of each value of a closed list, by its code.")
    refers: RecordRead | None
    currency: CurrencyRead | None
    fields: dict[str, DatumWords] = Field(description="The data of an object, by their names.")
    hidden: bool = Field(description="Never on the card: the key of an attempt or a datum of the system.")
    input_of: str | None = Field(description="The datum beside it that names the operation whose words say this object.")


class OperationNameIn(Schema):
    """A datum of an operation that names a record, and its value."""

    operation: str = Field(max_length=100, description="The operation's name, as the index says it.")
    datum: str = Field(max_length=200, description="The datum, by its path in the data: `payments.method`.")
    value: str = Field(max_length=500, description="What the datum says of the record: its id, its number or its name.")
    beside: Json[dict[str, str | int | float | bool | None]] = Field(
        default_factory=dict,
        description="The data of its own object, as JSON: the ones its record is read with, as its words say.",
    )


class OperationNameOut(Schema):
    name: str | None = Field(description="The record's name, as the person reads it; none when it cannot be read.")


class BusinessMoney(Schema):
    currency: str = Field(description="The ISO 4217 code of the business's currency.")
    decimals: int = Field(description="How many decimals its amounts carry.")


class OperationWordsOut(Schema):
    risk: Literal["normal", "high"] = Field(description="High when its app declares it dangerous: the person types to confirm it.")
    fields: dict[str, DatumWords] = Field(description="Each datum the operation takes, by its name.")
    answer: dict[str, Literal["money", "weekday", "iso_weekday"]] = Field(
        description=(
            "The numbers of its answer that say another thing, by their path through its objects and lists "
            "(`rows.price`): an amount in the minor unit of its currency, or a day of the week (from Monday, 0 or 1)."
        )
    )
    money: BusinessMoney = Field(description="The business's currency, which its amounts are said in unless a datum names another.")


class OperationFormIn(Schema):
    """An operation, by its name."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"operation": "tax.category.create"}]})

    operation: str = Field(max_length=100, description="The operation's name, as the index says it.")


class OperationFormOption(Schema):
    value: str = Field(description="The value that is sent.")
    label: str = Field(description="Its name, in the person's language.")


class OperationFormSearch(Schema):
    """Where a person searches the record a datum names."""

    read: str = Field(description="The list of its records, which takes a `search`.")
    value: str = Field(description="The datum of each row that is sent.")
    label: str = Field(description="The datum of each row that names it.")


class OperationFormField(Schema):
    name: str = Field(description="The datum's name, as it is sent.")
    label: str = Field(description="Its name, in the person's language.")
    kind: Literal[
        "text",
        "textarea",
        "email",
        "phone",
        "integer",
        "number",
        "money",
        "date",
        "time",
        "datetime",
        "choice",
        "switch",
        "reference",
    ] = Field(description="The control it is typed with.")
    required: bool = Field(description="It cannot be left out.")
    min_length: int | None = Field(description="The fewest characters of a text.")
    max_length: int | None = Field(description="The most characters of a text.")
    minimum: float | None = Field(description="The least a number may be.")
    maximum: float | None = Field(description="The most a number may be.")
    options: list[OperationFormOption] = Field(description="The values of a closed list, in their order.")
    placeholder: str = Field(description="An example of what goes in it, in the person's language; empty without one.")
    default: str | int | float | bool | None = Field(description="What it is when it is left out.")
    hint: str = Field(description="What is said under it, in the person's language; empty without it.")
    search: OperationFormSearch | None = Field(description="Where the record it names is searched; none for any other.")


class OperationFormOut(Schema):
    operation: str = Field(description="The operation's name.")
    fields: list[OperationFormField] = Field(
        description="Each datum a form of the operation shows, in the order its model declares them."
    )


class OperationCheckIn(Schema):
    """A write and the data it would run with."""

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"operation": "customer.tag.create", "input": {"name": "VIP"}}]}
    )

    operation: str = Field(max_length=100, description="The operation's name, as the index says it.")
    input: dict[str, Any] = Field(
        title=gettext_noop("Data"), description="The data the write would be called with.", json_schema_extra=input_of("operation")
    )


class OperationRefusal(Schema):
    outcome: Literal["error", "refused"] = Field(description="`refused` when the person may not do it, `error` otherwise.")
    code: str
    message: str = Field(description="Why, in the person's language.")
    fields: dict[str, str] | None = Field(default=None, description="What is wrong with each datum, by its name.")
    approved_as: str | None = Field(
        default=None, description="The write that does the same with a manager's approval, when this person may ask for it."
    )


class OperationCheckOut(Schema):
    refused: OperationRefusal | None = Field(description="Why the write would do nothing; none when nothing is known against it.")


class OperationReachIn(Schema):
    """What the role of the person who asks reaches; it needs no data."""


class OperationReachOut(Schema):
    told: str = Field(
        description=(
            "Whom the assistant serves and the writes of the apps on that their role does not let them run, by who can;"
            " empty for a caller that is no person of the business."
        )
    )
    denied: list[str] = Field(description="Those writes, by name: the page shows no card for one.")


class OperationPreviewIn(Schema):
    """A write and the data it would be sent with."""

    operation: str = Field(max_length=100, description="The operation's name, as the index says it.")
    input: Json[dict[str, Any]] = Field(description="The data the write would be sent with, as JSON.")


class OperationPreviewOut(Schema):
    preview: list[dict[str, Any]] | None = Field(
        description=(
            "What the write will do, datum by datum as its card says it (name, label, kind and value), read for the "
            "person by the read its app declares; none when its app declares no preview."
        )
    )
