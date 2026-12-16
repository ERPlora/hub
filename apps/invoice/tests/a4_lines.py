"""What the A4 of an invoice writes on one of its lines, read from the page as a person reads it."""

import re

from apps.invoice.tests.conftest import ctx_for, run


def printed_line(invoice, description: str, language: str) -> tuple[str, str]:
    """The quantity and the price the A4 of ``invoice`` writes on the line of ``description``, in ``language``."""
    page = run("invoice.invoice.page", {"invoice_id": str(invoice.id)}, ctx_for(language=language)).html
    row = re.search(rf"<tr[^>]*>\s*<td[^>]*>{re.escape(description)}</td>(.*?)</tr>", page, re.S)
    assert row is not None, f"no line {description!r} on the page"
    quantity, price = re.findall(r'<td class="num">(.*?)</td>', row.group(1))[:2]
    return quantity, price
