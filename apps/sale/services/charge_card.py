"""The card of a charge through the assistant (``confirm=Confirm(summary=charge_card.summary)``): how much it charges and how,
as the charge sheet says it — the total as the server values it, each tender by its method and what it pays, and what
was handed over in cash with its change —, never the check's version, which only the charge sheet sends."""

from typing import Any

from live import assistant as shared
from live.assistant import NAMED, label
from live.context import OperationContext
from live.errors import Conflict
from live.operations import get
from pydantic import ValidationError

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.queries.payment_methods import find_method
from apps.sale.schemas.checkout import ChargeLinesIn, CompleteIn, PaymentIn
from apps.sale.services.charge_validation import money_for_nothing, tender_amounts
from base.cards import card_order

CHARGE = "sale.sale.complete"
PREVIEW = "sale.checkout.preview"
#: A newer version of the check refuses the charge; the person checks what it charges, its total.
SCREEN_ONLY = ("order_version",)


def _method(leg: PaymentIn) -> PaymentMethod | None:
    """The tender's method as the charge finds it, or ``None`` when it finds none."""
    try:
        return find_method(leg.method_id, leg.method)
    except Conflict:
        return None


def _money(name: str, cents: int) -> dict[str, Any]:
    return {"name": name, "label": label(get(CHARGE), name, None), "kind": "money", "value": cents}


def _tender(leg: PaymentIn, method: PaymentMethod | None, amount: int | None) -> dict[str, Any]:
    """The tender by its method in the active language (words it does not find, as said) and what it pays."""
    said: dict[str, Any] = {"method": method.display_name if method is not None else leg.method}
    return said if amount is None else {**said, "amount": {"kind": "money", "value": amount}}


def _cash(handed: list[tuple[int, int | None]]) -> list[dict]:
    """What was handed over in cash and the change that comes out of it, as the charge sheet says them under its
    tenders (``handed``: what each cash tender was handed and what it pays). No change when one does not cover what
    it pays, or pays what cannot be told: the charge refuses it, and the card makes none up."""
    if not handed:
        return []
    said = [_money("tendered_total", sum(tendered for tendered, _amount in handed))]
    if all(amount is not None and tendered >= amount for tendered, amount in handed):
        said.append(_money("change_total", sum(tendered - amount for tendered, amount in handed)))
    return said


def _paid(data: CompleteIn, total: int) -> list[dict]:
    """The tenders, each by its method and what it pays (``tender_amounts``); none sent is cash for the whole, as the
    charge takes it, and none at all when there is nothing to pay. Tenders that do not add up go with the amounts sent:
    the charge refuses them. Then what was handed over in cash, when a cash tender says it (``_cash``); with any other
    method, what is handed over is what it pays."""
    if total == 0 and not money_for_nothing(data.payments):
        return []
    legs = data.payments or [PaymentIn(method="cash")]
    sent = [leg.amount for leg in legs]
    amounts = tender_amounts(sent, total) or sent
    methods = [_method(leg) for leg in legs]
    tenders = [_tender(leg, method, amount) for leg, method, amount in zip(legs, methods, amounts, strict=True)]
    handed = [
        (leg.tendered, amount)
        for leg, method, amount in zip(legs, methods, amounts, strict=True)
        if method is not None and method.requires_change and leg.tendered is not None
    ]
    payments = {"name": "payments", "label": label(get(CHARGE), "payments", None), "kind": "list", "value": tenders, NAMED: True}
    return [payments, *_cash(handed)]


def summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """What is charged, its total and how it is paid. Data that cannot be valued (no check nor lines, a check this
    person cannot read) keep the card as their data say it: no total is made up, and the charge refuses them."""
    try:
        data = CompleteIn.model_validate(arguments)
    except ValidationError:
        return fields
    charge_lines = {name: arguments[name] for name in ChargeLinesIn.model_fields if name in arguments}
    failure, valued = shared.run(ctx, get(PREVIEW), charge_lines)
    if failure is not None:
        return fields
    total = _money("total", valued.total)
    charged = tuple(ChargeLinesIn.model_fields)
    return card_order.put_first(fields, charged, total, *_paid(data, valued.total), dropped=(*SCREEN_ONLY, "payments"))
