"""An invoice or a quote asked for again by the same attempt (INVOICE-F03, F35, F36): the one it already made."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.invoice.models import Invoice
from apps.invoice.models_quote import Quote
from base.attempt_key import AttemptIn
from base.attempts import done_before

KEY_REUSED = _(
    "Invoice %(number)s was already issued, as it was before your latest changes. Open it in Invoices: issuing again "
    "makes another invoice."
)
QUOTE_KEY_REUSED = _(
    "Quote %(number)s was already saved, as it was before your latest changes. Open it in Quotes: saving again makes "
    "another quote."
)


def _reused(invoice: Invoice) -> Conflict:
    return Conflict(str(KEY_REUSED) % {"number": invoice.number}, code="invoice.attempt_key_reused")


def issued_before(data: AttemptIn) -> Invoice | None:
    return done_before(data, lambda key: Invoice.objects.filter(attempt_key=key).first(), _reused)


def _quote_reused(quote: Quote) -> Conflict:
    return Conflict(str(QUOTE_KEY_REUSED) % {"number": quote.number}, code="invoice.quote_attempt_key_reused")


def quoted_before(data: AttemptIn) -> Quote | None:
    return done_before(data, lambda key: Quote.objects.filter(attempt_key=key).first(), _quote_reused)
