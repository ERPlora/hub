"""How a manual invoice says it is paid (INVOICE-F27): a short text the customer reads and the IBAN of the account it is
paid to. The IBAN is checked by its country's length and its check digits (ISO 13616) with python-stdnum, kept as a bank
takes it and printed in groups of four.
"""

from stdnum import iban
from stdnum.exceptions import ValidationError

#: «Transferencia bancaria», «Bizum al 600 000 000».
METHOD_MAX = 100
#: The longest IBAN of ISO 13616.
IBAN_MAX = 34


class InvalidIban(ValueError):
    """Its country, its length or its check digits do not add up."""


def compact_iban(value: str) -> str:
    """``value`` without spaces and in upper case, as a bank takes it; an empty one stays empty."""
    if not value.strip():
        return ""
    try:
        return iban.validate(value)
    except ValidationError as error:
        raise InvalidIban(value) from error


def printed_iban(value: str) -> str:
    """A kept IBAN in groups of four, as an invoice prints it."""
    return iban.format(value) if value else ""
