"""The text of what a refund gives back on its rectifying invoice: «2 × Shampoo, 0.25 kg × Prawns». The line keeps it
with each quantity as a number is stored, and its document writes each quantity as the page's language does, so a
rectifying invoice issued before reads right too."""

import re
from decimal import Decimal

from base.business import COUNT_UNIT, quantity_with_unit

#: The quantity, and its unit, that open each article of the text. A longer number is no quantity a line can keep (twelve
#: digits and three decimals): it belongs to a name or a reason, and is left alone.
_ARTICLE = re.compile(r"(?:^|(?<=, ))(\d{1,12}(?:\.\d{1,3})?)(?: ([^\s,×]+))? × ")


def returned_text(quantity: Decimal, unit: str, name: str) -> str:
    """«0.25 kg × Prawns», «2 × Shampoo»: the quantity without the zeros its decimals add, with its unit unless it
    counts units."""
    shown = "" if unit == COUNT_UNIT else f" {unit}"
    return f"{quantity.normalize():f}{shown} × {name}"


def printed_returned_text(text: str, language: str) -> str:
    """``text`` with the quantity of each article written as ``language`` writes one: «0,25 kg × Prawns» in Spanish."""
    return _ARTICLE.sub(
        lambda found: f"{quantity_with_unit(Decimal(found[1]), found[2] or '', language=language)} × ", text
    )
