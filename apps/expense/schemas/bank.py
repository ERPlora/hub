"""Input and output schemas of the bank: the statements a business uploads and their charges, in positive cents."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator

from apps.expense.schemas import AN_EXPENSE, T_EXPENSE, ExpenseUploadIn, PageIn, Status, money, total
from base.schemas.assistant import names

ChargeStatus = Literal["missing", "matched", "not_needed"]
#: The longest description a charge keeps: a bank's own runs to a few lines at most.
DESCRIPTION_MAX = 300
#: The most charges one import carries: years of a small business's account, within the request body Django takes.
ROWS_MAX = 5000
T_CHARGE = gettext_noop("Bank charge")
T_STATEMENT = gettext_noop("Bank statement")
#: Where the names of a charge's status are (``ExpenseConfig.choices``).
OF_CHARGE = {"choices_of": "charge_status"}
A_CHARGE = names("expense.charge.get")
A_STATEMENT = names("expense.statement.get")


def _description(value: object) -> object:
    return " ".join(value.split())[:DESCRIPTION_MAX] if isinstance(value, str) else value


Description = Annotated[str, BeforeValidator(_description)]


class StatementRowIn(Schema):
    date: dt.date
    description: Description = Field("", max_length=DESCRIPTION_MAX)
    details: Description = Field("", max_length=DESCRIPTION_MAX, description="Who was paid and the bank's remarks.")
    amount: int = Field(gt=0, description="What went out of the account, in cents.", json_schema_extra={"money": True})


class StatementImportIn(Schema):
    name: str = Field(min_length=1, max_length=255, description="The statement file's name, as it was on the device.")
    rows: list[StatementRowIn] = Field(
        min_length=1, max_length=ROWS_MAX, title=gettext_noop("Bank charges"), description="The statement's charges."
    )


StatementStatus = Literal["reading", "read", "not_read"]
StatementFailure = Literal["quota", "unsupported", "too_large", "unreadable", "unavailable", "cut", "empty", ""]


class StatementOut(Schema):
    id: UUID
    file_name: str
    status: StatementStatus = Field(description="A PDF or a photo is `reading` until the assistant has read it.")
    reading_failure: StatementFailure = Field(description="Why it was not read, when it was not.")
    charges_read: int
    period_from: dt.date | None
    period_to: dt.date | None
    created_at: dt.datetime


class StatementImportOut(Schema):
    statement: StatementOut | None = Field(description="None when every charge was there already.")
    added: int
    already: int


class StatementRefIn(Schema):
    id: UUID = Field(title=T_STATEMENT, json_schema_extra=A_STATEMENT)


class StatementNameOut(Schema):
    """What the card of a statement's deletion says of it."""

    id: UUID
    name: str
    charges: int = Field(title=gettext_noop("Charges that are deleted"), description="How many charges go with it.")


class FoundOut(Schema):
    """What a write was checked on before its card."""

    id: UUID


class StatementDeletedOut(Schema):
    id: UUID


class StatementListIn(PageIn):
    sort: Literal["created_at", "file_name", "period_from", "charges_read"] = Field(
        "created_at", description="Column to sort by; created_at is when it was uploaded."
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class StatementPage(Schema):
    rows: list[StatementOut]
    total: int
    limit: int
    offset: int


class ChargeRefIn(Schema):
    id: UUID = Field(title=T_CHARGE, json_schema_extra=A_CHARGE)


class ChargeNameOut(Schema):
    """What the card of a write on a charge says of it."""

    id: UUID
    name: str


class ChargeUploadIn(ChargeRefIn, ExpenseUploadIn):
    pass


class ChargeLinkIn(ChargeRefIn):
    expense_id: UUID = Field(
        title=T_EXPENSE,
        description="The expense already in Expenses that goes with the charge.",
        json_schema_extra=AN_EXPENSE,
    )


class CandidatesIn(ChargeRefIn):
    search: str | None = Field(None, max_length=120, description="A piece of the supplier's name or of the number.")


class CandidateOut(Schema):
    id: UUID
    status: Status
    supplier_name: str
    number: str
    issue_date: dt.date | None
    total: int = money("The expense's total, in cents.")
    file_name: str


class CandidatesOut(Schema):
    rows: list[CandidateOut]


class ChargeSummaryIn(Schema):
    date_from: dt.date | None = Field(None, description="Charged on or after this day.")
    date_to: dt.date | None = Field(None, description="Charged on or before this day.")


class ChargeSummaryOut(Schema):
    statements: int = Field(description="How many statements are uploaded: with none, there is nothing to tell.")
    missing: int = Field(description="How many charges of the dates have no invoice and need one.")
    missing_amount: int | None = total("What those charges add up to, in cents.")
    difference: int | None = total("The charges of the dates less the totals of the expenses they go with, in cents.")


class ChargeExpenseOut(Schema):
    id: UUID
    title: str = Field(description="How its list names it: its supplier, else the document's file.")
    status: Status
    supplier_name: str
    number: str
    issue_date: dt.date | None
    total: int = money("The expense's total, in cents: unlike the charge's amount when it was linked by hand.")
    file_name: str


class ChargeOut(Schema):
    id: UUID
    date: dt.date
    description: str
    details: str = Field(description="Who was paid and the bank's remarks, when the statement brings them.")
    amount: int = money("What went out of the account, in cents.")
    status: ChargeStatus = Field(json_schema_extra=OF_CHARGE)
    expense: ChargeExpenseOut | None
    difference: int | None = money(
        "The charge less its expense's total, in cents, when they differ (a pair linked by hand); none when they agree."
    )
    statement_id: UUID
    statement_name: str


class ChargeUploadOut(Schema):
    charge: ChargeOut
    existing: bool = Field(description="True when the document was uploaded already and its expense is tied as it is.")


class ChargeListIn(PageIn):
    search: str | None = Field(None, max_length=120, description="A piece of the charge's description.")
    status: ChargeStatus | None = Field(None, json_schema_extra=OF_CHARGE)
    statement_id: UUID | None = Field(None, title=T_STATEMENT, json_schema_extra=A_STATEMENT)
    date_from: dt.date | None = Field(None, description="Charged on or after this day.")
    date_to: dt.date | None = Field(None, description="Charged on or before this day.")
    sort: Literal["date", "description", "amount"] = Field("date", description="Column to sort by.")
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class ChargePage(Schema):
    rows: list[ChargeOut]
    total: int
    limit: int
    offset: int


class MatchIn(Schema):
    id: UUID | None = Field(None, description="The expense whose change asked for the matching, if any.")


class StatementUploadOut(Schema):
    statement: StatementOut
    existing: bool = Field(description="True when the same file was uploaded already and its statement is given as it is.")


class MovementIn(Schema):
    date: dt.date
    description: Description = Field("", max_length=DESCRIPTION_MAX)
    amount: int = Field(description="In signed cents: below zero, a charge.")


class StatementRecordIn(Schema):
    id: UUID
    movements: list[MovementIn] | None = None
    failure: StatementFailure = ""
    #: The assistant said waiting may mend it: the reading is sent again later, while it has tries left.
    retriable: bool = False
