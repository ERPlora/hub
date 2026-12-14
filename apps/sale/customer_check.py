"""A check as its customer reads it from a page without a session (a table's page, paying it by card): its lines and
what each comes to, from Sales' valuation of the check, without its taxes nor anything about the business."""

#: What reading and valuing a check asks of a caller that holds no permission of the business, added for those reads
#: alone: Sales', and Menus', with which Sales values each set menu of the check again.
VALUING = frozenset({"sale.view_sale", "combo.view"})


def customer_line(line) -> dict:
    """A line of ``sale.checkout.preview`` as its customer reads it."""
    return {
        "id": line.order_line_id,
        "name": line.name,
        "quantity": line.quantity,
        "unit": line.unit,
        "modifiers": line.modifiers,
        "components": line.components,
        "is_child": line.is_child,
        "amount": line.line_total,
    }
