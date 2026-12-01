"""The assistant's card of Tips' settings (``tip.settings.update``): each payment method sent by its name and its three
suggestions, as Tips › Settings shows them («Tarjeta: 5 %, 10 %, 2,00 €»)."""

from decimal import Decimal

from live import assistant as shared
from live.context import OperationContext
from live.operations import get

from apps.tip.schemas import MethodSuggestionsIn, Suggestion
from base.business import money_text, percent_text
from base.operations import business_currency

SETTINGS = "tip.settings.get"


def methods(ctx: OperationContext, sent: list[MethodSuggestionsIn]) -> list[str] | None:
    """Each payment method by its name in the person's language, as the settings read answers it to them, and its
    suggestions in order; ``None`` when they cannot read the settings or one is none of the business's active ones
    (the write refuses it): never a name made up."""
    failure, settings = shared.run(ctx, get(SETTINGS), {})
    if failure is not None:
        return None
    names = {row.method_id: row.method_name for row in settings.methods}
    if any(method.method_id not in names for method in sent):
        return None
    currency = business_currency(ctx.scope)
    return [
        f"{names[method.method_id]}: {', '.join(_suggestion(each, currency) for each in method.suggestions)}"
        for method in sent
    ]


def _suggestion(suggestion: Suggestion, currency: str) -> str:
    if suggestion.percent is not None:
        return percent_text(Decimal(suggestion.percent))
    return money_text(suggestion.amount, currency)
