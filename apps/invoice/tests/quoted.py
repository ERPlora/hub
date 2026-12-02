"""A quote made through its operation, for the tests that need one, and how it was kept."""

from apps.invoice.models import Quote, QuoteSeries
from apps.invoice.tests.conftest import run

CUSTOMER = {"customer_name": "Reformas Lema"}
#: Twenty hours of work at 40 € before 21 % VAT: 800 € + 168 € = 968 €.
WORK = {"description": "Hours of work", "quantity": "20", "unit_price": 4000, "tax_rate": "21"}


def make_quote(ctx=None, **more):
    """A quote for Reformas Lema of twenty hours of work, unless ``more`` says another thing."""
    return run("invoice.quote.create", {**CUSTOMER, "lines": [WORK], **more}, ctx)


def change(answer, ctx=None, **more):
    return run("invoice.quote.update", {"quote_id": str(answer.id), **more}, ctx)


def decide(action: str, answer, ctx=None):
    return run(f"invoice.quote.{action}", {"number": answer.number}, ctx)


def stored(answer) -> Quote:
    return Quote.objects.get(pk=answer.id)


def spent() -> tuple[int, int]:
    """How many quotes there are and how many numbers their counters gave."""
    return Quote.objects.count(), sum(QuoteSeries.objects.values_list("current_number", flat=True))
