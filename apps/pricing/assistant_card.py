"""The assistant's card of a discount rule by quantity tiers (``pricing.rule.create``, ``pricing.rule.update``): each
tier as the Rules table paints the rule's value, from how many and how much off («10+: 5 %»)."""

from babel.numbers import format_decimal
from django.utils import translation
from django.utils.translation import gettext
from live.context import OperationContext

from apps.pricing.schemas.rules import Tier
from base.business import babel_locale, percent_text


def tiers(ctx: OperationContext, sent: list[Tier]) -> list[str]:
    locale = babel_locale(translation.get_language())
    return [
        gettext("%(quantity)s+: %(percent)s")
        % {
            "quantity": format_decimal(tier.min_quantity.normalize(), locale=locale, decimal_quantization=False),
            "percent": percent_text(tier.percent),
        }
        for tier in sent
    ]
