"""What a price list and a discount rule say in words, in the reader's language: their columns in the file their list
downloads, and on screen but for an amount, which the browser writes."""

import datetime as dt
from decimal import Decimal

from babel.numbers import format_decimal
from django.utils import translation
from django.utils.translation import pgettext

from apps.pricing.models import DiscountRule, PriceList
from base.assistant.cards import moment
from base.business import babel_locale, money_text, percent_text


def group_label(price_list: PriceList) -> str:
    """Who a list is for: everybody (the general one), its group, or a group Customers no longer has; empty for none."""
    if price_list.is_default:
        return pgettext("price list", "Everybody")
    if price_list.customer_group_name:
        return price_list.customer_group_name
    return pgettext("price list", "Deleted group") if price_list.customer_group_id else ""


#: The scopes that name one target, and the field of a rule's row with its name.
TARGETS = {
    DiscountRule.Scope.CATEGORY: "category_name",
    DiscountRule.Scope.PRODUCT: "product_name",
    DiscountRule.Scope.SERVICE: "service_name",
}


def applies_to_label(rule: dict) -> str:
    """What a rule's row applies to: its scope, or the name of its target («(deleted)» once Inventory deleted it), with
    its customer group after it, or «Deleted group» once Customers deleted that one."""
    scope = rule["applies_to"]
    if scope in TARGETS:
        name = rule[TARGETS[scope]] or ""
        target = pgettext("discount rule", "%(name)s (deleted)") % {"name": name} if rule["target_deleted"] else name
    else:
        target = str(DiscountRule.Scope(scope).label)
    if not rule["customer_group_id"]:
        return target
    group = rule["customer_group_name"] or pgettext("price list", "Deleted group")
    return pgettext("discount rule", "%(target)s · %(group)s") % {"target": target, "group": group}


def validity_label(valid_from: dt.date | None, valid_until: dt.date | None) -> str:
    """The days a list or a rule applies: «Always», «From Jul 1, 2026», «Until Aug 31, 2026» or both days."""
    start, end = _day(valid_from), _day(valid_until)
    if start and end:
        return f"{start} – {end}"
    if start:
        return pgettext("validity", "From %(day)s") % {"day": start}
    if end:
        return pgettext("validity", "Until %(day)s") % {"day": end}
    return pgettext("validity", "Always")


def rule_value(rule: DiscountRule, currency: str) -> str:
    """What a rule takes off: its percent, its amount per unit, the units paid and free, or the percent of each tier."""
    if rule.rule_type == DiscountRule.Type.PERCENT:
        return percent_text(rule.percent or Decimal(0))
    if rule.rule_type == DiscountRule.Type.FIXED:
        return pgettext("discount rule", "%(amount)s per unit") % {"amount": money_text(rule.amount or 0, currency)}
    if rule.rule_type == DiscountRule.Type.BUY_X_GET_Y:
        return pgettext("discount rule", "Buy %(buy)s, get %(get)s") % {"buy": rule.buy_quantity, "get": rule.get_quantity}
    return " · ".join(f"{_quantity(tier['min_quantity'])}+: {percent_text(Decimal(tier['percent']))}" for tier in rule.tiers)


def _day(day: dt.date | None) -> str | None:
    return day and moment(day.isoformat(), "date", translation.get_language() or "")


def _quantity(quantity: str) -> str:
    return format_decimal(Decimal(quantity), locale=babel_locale(translation.get_language() or ""))
