"""The assistant's card of a discount rule by quantity tiers (``pricing.rule.create``, ``pricing.rule.update``): each
tier as the Rules table paints the rule's value, from how many and how much off («10+: 5 %»)."""

from django.utils.translation import gettext
from live.context import OperationContext

from apps.pricing.schemas.rules import Tier
from base.business import percent_text, quantity_text


def tiers(ctx: OperationContext, sent: list[Tier]) -> list[str]:
    return [
        gettext("%(quantity)s+: %(percent)s")
        % {"quantity": quantity_text(tier.min_quantity), "percent": percent_text(tier.percent)}
        for tier in sent
    ]
