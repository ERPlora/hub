"""Schemas of the revenue of a period (INVOICE-F44 to INVOICE-F46): its summary, for the Home's panel and the report's
figures, and its breakdown, for the report's charts. Money is whole cents of the business's currency, without tax
unless a field says otherwise."""

import datetime as dt
from typing import Annotated

from ninja import Field, Schema
from pydantic import StringConstraints

from apps.invoice.revenue_periods import GIVEN, RANGE, RevenuePeriod

MONEY = {"money": True}
#: One of the report's periods, a given month, quarter, half or year, or a range of dates.
Period = RevenuePeriod | Annotated[str, StringConstraints(pattern=GIVEN)] | Annotated[str, StringConstraints(pattern=RANGE)]
PERIOD = (
    "The period, on the business's calendar: this_month, last_month, this_quarter or this_year (this month by "
    "default), or a given month as YYYY-MM (2026-10; one said without its year is the latest that has started), "
    "quarter as YYYY-Q1 to YYYY-Q4 (2026-Q1), half-year as YYYY-H1 or YYYY-H2 (2026-H2, the second half) or year as "
    "YYYY (2025), compared with the one before; or any range of dates as YYYY-MM-DD/YYYY-MM-DD (2025-07-01/2026-06-30, "
    "both days included), compared with the same number of days just before it. One under way counts up to today."
)
DAILY = "The running total without tax at the end of each day, from the period's first day."
#: A day's running total: an amount, so the mark goes on each one, never on the list.
DayTotal = Annotated[
    int, Field(description="The running total without tax at the end of the day, in cents.", json_schema_extra=MONEY)
]


class RevenueIn(Schema):
    period: Period = Field(
        "this_month", description=PERIOD, examples=["this_month", "2026-10", "2026-Q3", "2026-07-01/2026-09-30"]
    )


class PeriodOut(Schema):
    period: Period = Field(description=PERIOD)
    date_from: dt.date = Field(description="The period's first day.")
    date_to: dt.date = Field(description="The period's last day.")
    up_to: dt.date = Field(description="The last day counted: today in a period under way, else its last day.")


class PreviousOut(Schema):
    date_from: dt.date = Field(description="The period before's first day.")
    date_to: dt.date = Field(description="The period before's last day.")
    up_to: dt.date = Field(description="The day its stretch ends: as far into it as this period has gone.")
    base: int = Field(description="Its revenue without tax up to that day, in cents.", json_schema_extra=MONEY)
    daily: list[DayTotal] = Field(description=DAILY + " Its whole period.")


class RevenueOut(PeriodOut):
    tax_kind: str = Field(description="The tax the business charges: vat, igic or ipsi.")
    base: int = Field(description="Revenue without tax, in cents: the documents issued, rectifying ones taken off.", json_schema_extra=MONEY)
    tax: int = Field(description="The tax charged on it, in cents.", json_schema_extra=MONEY)
    total: int = Field(description="Revenue with tax, in cents.", json_schema_extra=MONEY)
    invoice_base: int = Field(description="The part of the revenue without tax from invoices, in cents.", json_schema_extra=MONEY)
    ticket_base: int = Field(description="The part from tickets (simplified invoices), in cents.", json_schema_extra=MONEY)
    documents: int = Field(description="How many invoices and tickets were issued, rectifying ones apart.")
    average: int = Field(description="The average document without tax, in cents.", json_schema_extra=MONEY)
    pending_amount: int = Field(description="Still to be collected of the period's documents, with tax, in cents.", json_schema_extra=MONEY)
    pending_count: int = Field(description="How many of the period's documents are still to be collected.")
    daily: list[DayTotal] = Field(description=DAILY + " Up to the last day counted.")
    previous: PreviousOut | None = Field(description="The period before, to compare with; none when it has no documents.")
    change: int | None = Field(
        description="How much the revenue without tax changed against the same stretch of the period before, as a "
        "whole percentage; none without a period before or with nothing in its stretch."
    )


class MonthOut(Schema):
    month: dt.date = Field(description="The month's first day.")
    base: int = Field(description="Its revenue without tax, in cents.", json_schema_extra=MONEY)


class RateOut(Schema):
    rate: str = Field(description="The tax rate, a percentage with two decimals.")
    base: int = Field(description="The taxable base at that rate, in cents.", json_schema_extra=MONEY)


class CustomerOut(Schema):
    name: str = Field(description="The customer's name, as the documents carry it.")
    base: int = Field(description="What was invoiced to them without tax, in cents.", json_schema_extra=MONEY)


class RevenueBreakdownOut(PeriodOut):
    tax_kind: str = Field(description="The tax the business charges: vat, igic or ipsi.")
    months: list[MonthOut] = Field(description="The last twelve months up to the period's last day counted.")
    rates: list[RateOut] = Field(description="The period's taxable base by tax rate, the highest rate first.")
    customers: list[CustomerOut] = Field(description="The five customers with the most revenue in the period.")
