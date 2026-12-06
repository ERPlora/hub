"""The assistant's card of a change to an expense (``expense.expense.update``): each row of its VAT breakdown said as the
review shows it, «21 %: base 100,00 €, IVA 21,00 €»."""

from decimal import Decimal

from django.utils.translation import gettext
from live.context import OperationContext

from apps.expense.schemas import TaxLineIn
from base.business import money_text, percent_text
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
