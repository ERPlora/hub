"""What the tests of a check's discounts do to a check: set its discount, read what the till charges and charge it, whole
or in parts, also as an employee, who cannot approve a discount above the business's maximum."""

from apps.sale.tests.conftest import ctx_for, run


def ref(order) -> dict:
    return {"order_id": str(order.id)}


def discount(order, percent: str = "0", amount: int = 0, *, operation: str = "sale.order.set_discount"):
    run(operation, {**ref(order), "discount_percent": percent, "discount_amount": amount})


def till_total(order) -> int:
    return run("sale.checkout.preview", ref(order)).total


def charge_as_an_employee(order):
    return run(
        "sale.sale.complete",
        {"idempotency_key": f"pos-{order.id}", **ref(order), "payments": [{"method": "card"}]},
        ctx_for("hub_employee"),
    )


def charge_lines(order, lines=(), *, key: str, ctx=None):
    """Charges the open check ``order`` by card: ``lines`` of it, or what is left when none, as ``key``'s attempt."""
    marked = {"line_ids": [str(line.id) for line in lines]} if lines else {}
    return run(
        "sale.sale.complete",
        {"idempotency_key": f"pos-{order.id}-{key}", **ref(order), **marked, "payments": [{"method": "card"}]},
        ctx,
    )
