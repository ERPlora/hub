"""Redsys's notice of how a payment went, read by ``python-redsys``: its signature with the business's key, which
authenticates it, and then whether it speaks of the payment it names. Nothing here reads the database."""

import datetime as dt
from decimal import Decimal
from urllib.parse import unquote
from zoneinfo import ZoneInfo

from pydantic import SecretStr
from redsys.clients import RedirectClient
from redsys.exceptions import RedsysError
from redsys.models import Response

from apps.redsys.models import Payment

#: The euro, by the number Redsys gives currencies (ISO 4217).
EURO = 978
#: The clock of the date and the hour Redsys writes.
REDSYS_CLOCK = ZoneInfo("Europe/Madrid")


class Unsigned(Exception):
    """A notice the business's key did not sign, or that does not read as Redsys's."""


def read(fields: dict, key: SecretStr | None) -> Response:
    """The notice ``fields`` posted, if ``key`` signed it."""
    if key is None:
        raise Unsigned
    try:
        return RedirectClient(key.get_secret_value()).parse_response(fields)
    except (ValueError, RedsysError):
        raise Unsigned from None


def is_of(notice: Response, payment: Payment) -> bool:
    """Whether ``notice`` charges what ``payment`` asked for: its amount in euros, at its merchant and terminal. Redsys
    may write the terminal without its zeros."""
    terminal = notice.terminal or ""
    return (
        notice.currency == EURO
        and notice.amount == Decimal(payment.amount).scaleb(-2)
        and notice.merchant_code == payment.merchant_code
        and terminal.isdigit()
        and int(terminal) == int(payment.terminal)
    )


def answered_at(notice: Response) -> dt.datetime | None:
    """When Redsys says it answered, on its clock; none when it does not say it as Redsys writes it."""
    said = f"{unquote(notice.date or '')} {unquote(notice.hour or '')}"
    try:
        return dt.datetime.strptime(said, "%d/%m/%Y %H:%M").replace(tzinfo=REDSYS_CLOCK)
    except ValueError:
        return None
