"""The assistant's card of creating several tax rules at once (``tax.rule.bulk_create``): each rule as the Rules list
names one («Cervezas · España (ES-CN) · 7 %»), then what changes its meaning, by the titles of the Rules screen: the
tax, the qualification, the exemption cause and the regime (the AEAT's codes, which Taxes keeps as they are), and its
days."""

from django.utils import translation
from live import assistant as shared
from live.assistant import label
from live.context import OperationContext
from live.operations import get

from apps.tax.models import TaxRule
from apps.tax.queries.rules import rule_words
from apps.tax.schemas.rules import RuleBulkItem
from base.assistant.cards import moment

BULK = "tax.rule.bulk_create"
CATEGORY = "tax.category.get"
#: The codes a rule keeps as the AEAT gives them, said after their titles («Causa de exención: E1»).
CODES = ("exempt_reason", "regime_key")
DAYS = ("valid_from", "valid_to")


def rules(ctx: OperationContext, sent: list[RuleBulkItem]) -> list[str]:
    return [_rule(ctx, row) for row in sent]


def _rule(ctx: OperationContext, row: RuleBulkItem) -> str:
    named = rule_words(_category(ctx, row.tax_category_key), "", row.country_code, row.region_code, row.rate_pct)
    return " · ".join([named, *_meaning(row)])


def _category(ctx: OperationContext, sent: str) -> str:
    """The category's name as the person reads it; the words as sent when they name none (the write refuses them)."""
    failure, category = shared.run(ctx, get(CATEGORY), {"key": sent})
    return sent if failure is not None else category.display_name


def _meaning(row: RuleBulkItem) -> list[str]:
    op = get(BULK)
    kinds = [TaxRule.TaxType(row.tax_type).label] if row.tax_type else []
    if row.operation_class != TaxRule.OperationClass.SUBJECT:
        kinds.append(TaxRule.OperationClass(row.operation_class).label)
    codes = [f"{label(op, name, None)}: {getattr(row, name)}" for name in CODES if getattr(row, name)]
    language = translation.get_language()
    days = [
        f"{label(op, name, None)}: {moment(getattr(row, name).isoformat(), 'date', language)}"
        for name in DAYS
        if getattr(row, name)
    ]
    return [str(kind) for kind in kinds] + codes + days
