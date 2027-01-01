"""What the assistant's cards of Expenses say: each row of an expense's VAT breakdown as the review shows it, «21 %: base
100,00 €, IVA 21,00 €», and a bank charge by what tells it from the others, «RECIBO LUZ · 15 oct 2026 · 45,00 €»."""

import datetime as dt
from decimal import Decimal

from babel.dates import format_date
from django.utils.translation import gettext
from live.context import OperationContext

from apps.expense.schemas import TaxLineIn
from apps.expense.schemas.bank import StatementRowIn
from base.business import babel_locale, money_text, percent_text
from base.operations import business_currency


def vat_breakdown(ctx: OperationContext, rows: list[TaxLineIn]) -> list[str]:
    currency = business_currency(ctx.scope)
    return [
        gettext("%(rate)s: base %(base)s, VAT %(tax)s")
        % {
            "rate": percent_text(Decimal(row.rate).normalize()),
            "base": money_text(row.base, currency),
            "tax": money_text(row.tax, currency),
        }
        for row in rows
    ]


def charge_words(ctx: OperationContext, *, date: dt.date, description: str, details: str, amount: int) -> str:
    """A bank charge in words: what the bank wrote of it (else who was paid), its day and its amount, since a bank
    repeats the same description every month."""
    day = format_date(date, "medium", locale=babel_locale(ctx.language))
    money = money_text(amount, business_currency(ctx.scope), language=ctx.language)
    return " · ".join(part for part in (description or details, day, money) if part)


def statement_rows(ctx: OperationContext, rows: list[StatementRowIn]) -> list[str]:
    return [
        charge_words(ctx, date=row.date, description=row.description, details=row.details, amount=row.amount)
        for row in rows
    ]
