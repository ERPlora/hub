"""A check as its customer reads it from a page without a session (a table's page, paying it by card): its lines at
their price, what its discount takes off and its total, from Sales' valuation of the check, without its taxes nor
anything about the business."""

from fractions import Fraction

from apps.sale import pricing

#: What reading and valuing a check asks of a caller that holds no permission of the business, added for those reads
#: alone: Sales', and Menus', with which Sales values each set menu of the check again.
VALUING = frozenset({"sale.view_sale", "combo.view"})


def _before_the_discount(valued) -> list[int]:
    """What each line comes to before the check's discount, as the customer pays it: what its row of the bill says, with
    its tax on top when the prices do not carry it, closed as the till closes the same check without the discount."""
    if valued.tax_included:
        return [line.listed_amount for line in valued.lines]
    if not valued.ticket_discount_amount:
        return [line.line_total for line in valued.lines]
    listed = [
        pricing.LineIn(index, line.listed_amount, Fraction(1), line.tax_category_key, name=line.name)
        for index, line in enumerate(valued.lines)
    ]
    return [line.line_total for line in pricing.value(listed, tax_included=False, close=pricing.tax_closer()).lines]


def customer_check(valued) -> dict:
    """The check ``sale.checkout.preview`` valued as its customer reads it: its lines less its discount make its
    total, to the cent."""
    amounts = _before_the_discount(valued)
    lines = [
        {
            "id": line.order_line_id,
            "name": line.name,
            "quantity": line.quantity,
            "unit": line.unit,
            "modifiers": line.modifiers,
            "components": line.components,
            "is_child": line.is_child,
            "amount": amount,
        }
        for line, amount in zip(valued.lines, amounts, strict=True)
    ]
    return {"lines": lines, "discount": sum(amounts) - valued.total, "total": valued.total}
