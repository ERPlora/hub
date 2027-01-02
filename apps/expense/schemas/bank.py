"""Input and output schemas of the bank: the statements a business uploads and their charges, in positive cents."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator

from apps.expense.schemas import (
    AN_EXPENSE, D_ISSUED, D_NUMBER, D_PAGE, D_STATUS, EXPENSE_ID, T_EXPENSE, ExpenseUploadIn, PageIn, Status, money, total,
)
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
CHARGE_ID = "0196a0c2-5d4e-7f10-a3b2-6c8e0f1a2b3c"
STATEMENT_ID = "0196a0be-11f0-7a2c-b4d6-8e0f2a4c6e81"
D_CHARGE_STATUS = "`missing`: it needs an invoice and has none; `matched`: tied to an expense; `not_needed`: it needs none."
D_SAID = "What the bank statement says of it."


def _description(value: object) -> object:
    return " ".join(value.split())[:DESCRIPTION_MAX] if isinstance(value, str) else value


Description = Annotated[str, BeforeValidator(_description)]


class StatementRowIn(Schema):
    date: dt.date = Field(description="The day it was charged, YYYY-MM-DD.", examples=["2026-03-02"])
    description: Description = Field("", max_length=DESCRIPTION_MAX, description=D_SAID, examples=["RECIBO MAKRO"])
    details: Description = Field(
        "", max_length=DESCRIPTION_MAX, description="Who was paid and the bank's remarks.", examples=["Makro, factura F2026-0143"]
    )
    amount: int = Field(
        gt=0, description="What went out of the account, in cents.", examples=[12100], json_schema_extra={"money": True}
    )


class StatementImportIn(Schema):
    name: str = Field(
        min_length=1, max_length=255, description="The statement file's name, as it was on the device.",
        examples=["march-2026.xlsx"],
    )
    rows: list[StatementRowIn] = Field(
        min_length=1, max_length=ROWS_MAX, title=gettext_noop("Bank charges"), description="The statement's charges.",
        examples=[[{"date": "2026-03-02", "description": "RECIBO MAKRO", "details": "", "amount": 12100}]],
    )


StatementStatus = Literal["reading", "read", "not_read"]
StatementFailure = Literal["quota", "unsupported", "too_large", "unreadable", "unavailable", "cut", "empty", ""]


class StatementOut(Schema):
    id: UUID = Field(description="The statement's id.")
    file_name: str = Field(description="The name of the statement's file, as it was uploaded.")
    status: StatementStatus = Field(
        description="`read`: its charges are kept (a spreadsheet arrives so); `reading`: a PDF or a photo still being read; "
        "`not_read`: it could not be read."
    )
    reading_failure: StatementFailure = Field(
        description="Why it was not read: `quota` (the month's readings used up), `unsupported`, `too_large`, `unreadable`, "
        "`unavailable` (no answer), `cut` (the reading came back cut short) or `empty` (no charges found); empty when it was."
    )
    charges_read: int = Field(description="How many charges were read from it, those already there included.")
    period_from: dt.date | None = Field(description="The day of its first charge, YYYY-MM-DD; none until it is read.")
    period_to: dt.date | None = Field(description="The day of its last charge, YYYY-MM-DD; none until it is read.")
    created_at: dt.datetime = Field(description="When it was uploaded (ISO 8601, with its offset).")


class StatementImportOut(Schema):
    statement: StatementOut | None = Field(description="None when every charge was there already.")
    added: int = Field(description="How many charges were kept.")
    already: int = Field(description="How many were there already and were not kept twice.")


class StatementRefIn(Schema):
    id: UUID = Field(title=T_STATEMENT, description="The statement's id.", examples=[STATEMENT_ID], json_schema_extra=A_STATEMENT)


class StatementNameOut(Schema):
    """What the card of a statement's deletion says of it."""

    id: UUID
    name: str
    charges: int = Field(title=gettext_noop("Charges that are deleted"), description="How many charges go with it.")


class FoundOut(Schema):
    """What a write was checked on before its card."""

    id: UUID


class StatementDeletedOut(Schema):
    id: UUID = Field(description="The id of the statement deleted.")


class StatementListIn(PageIn):
    sort: Literal["created_at", "file_name", "period_from", "charges_read"] = Field(
        "created_at", description="Column to sort by; created_at is when it was uploaded."
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class StatementPage(Schema):
    rows: list[StatementOut] = Field(description="The statements of the page.")
    total: int = Field(description=D_PAGE)
    limit: int = Field(description="The rows per page asked for.")
    offset: int = Field(description="The rows skipped before the page.")


class ChargeRefIn(Schema):
    id: UUID = Field(title=T_CHARGE, description="The bank charge's id.", examples=[CHARGE_ID], json_schema_extra=A_CHARGE)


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
        examples=[EXPENSE_ID],
        json_schema_extra=AN_EXPENSE,
    )


class CandidatesIn(ChargeRefIn):
    search: str | None = Field(
        None, max_length=120, description="A piece of the supplier's name or of the number.", examples=["Makro"]
    )


class CandidateOut(Schema):
    id: UUID = Field(description="The expense's id.")
    status: Status = Field(description=D_STATUS)
    supplier_name: str = Field(description="Who issued it.")
    number: str = Field(description=D_NUMBER)
    issue_date: dt.date | None = Field(description=D_ISSUED)
    total: int = money("The expense's total, in cents.")
    file_name: str = Field(description="The name of its document's file.")


class CandidatesOut(Schema):
    rows: list[CandidateOut] = Field(description="Up to 20, the nearest in amount first.")


class ChargeSummaryIn(Schema):
    date_from: dt.date | None = Field(None, description="Charged on or after this day, YYYY-MM-DD.", examples=["2026-03-01"])
    date_to: dt.date | None = Field(None, description="Charged on or before this day, YYYY-MM-DD.", examples=["2026-03-31"])


class ChargeSummaryOut(Schema):
    statements: int = Field(description="How many statements are uploaded: with none, there is nothing to tell.")
    missing: int = Field(description="How many charges of the dates have no invoice and need one.")
    missing_amount: int | None = total("What those charges add up to, in cents.")
    difference: int | None = total("The charges of the dates less the totals of the expenses they go with, in cents.")


class ChargeExpenseOut(Schema):
    id: UUID = Field(description="The expense's id.")
    title: str = Field(description="How its list names it: its supplier, else the document's file.")
    status: Status = Field(description=D_STATUS)
    supplier_name: str = Field(description="Who issued it.")
    number: str = Field(description=D_NUMBER)
    issue_date: dt.date | None = Field(description=D_ISSUED)
    total: int = money("The expense's total, in cents: unlike the charge's amount when it was linked by hand.")
    file_name: str = Field(description="The name of its document's file.")


class ChargeOut(Schema):
    id: UUID = Field(description="The bank charge's id.")
    date: dt.date = Field(description="The day it was charged, YYYY-MM-DD.")
    description: str = Field(description=D_SAID)
    details: str = Field(description="Who was paid and the bank's remarks, when the statement brings them.")
    amount: int = money("What went out of the account, in cents.")
    status: ChargeStatus = Field(description=D_CHARGE_STATUS, json_schema_extra=OF_CHARGE)
    expense: ChargeExpenseOut | None = Field(description="The expense it is tied to; none when it is not.")
    difference: int | None = money(
        "The charge less its expense's total, in cents, when they differ (a pair linked by hand); none when they agree."
    )
    statement_id: UUID = Field(description="The id of the statement it came in.")
    statement_name: str = Field(description="The file name of that statement.")


class ChargeUploadOut(Schema):
    charge: ChargeOut = Field(description="The charge, tied to the expense of the document.")
    existing: bool = Field(description="True when the document was uploaded already and its expense is tied as it is.")


class ChargeListIn(PageIn):
    search: str | None = Field(None, max_length=120, description="A piece of the charge's description.", examples=["RECIBO"])
    status: ChargeStatus | None = Field(
        None, description="Only the charges in this status. " + D_CHARGE_STATUS, examples=["missing"], json_schema_extra=OF_CHARGE
    )
    statement_id: UUID | None = Field(
        None, title=T_STATEMENT, description="Only the charges of this statement, by its id.", json_schema_extra=A_STATEMENT
    )
    date_from: dt.date | None = Field(None, description="Charged on or after this day, YYYY-MM-DD.", examples=["2026-03-01"])
    date_to: dt.date | None = Field(None, description="Charged on or before this day, YYYY-MM-DD.", examples=["2026-03-31"])
    sort: Literal["date", "description", "amount"] = Field("date", description="Column to sort by.")
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class ChargePage(Schema):
    rows: list[ChargeOut] = Field(description="The charges of the page.")
    total: int = Field(description=D_PAGE)
    limit: int = Field(description="The rows per page asked for.")
    offset: int = Field(description="The rows skipped before the page.")


class MatchIn(Schema):
    id: UUID | None = Field(None, description="The expense whose change asked for the matching, if any.")


class StatementUploadOut(Schema):
    statement: StatementOut = Field(description="The statement uploaded; a new one is `reading` until its charges are read.")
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
