"""Asking Redsys to give a payment's money back to its card: a refund (transaction type 3) of the payment's order, built
and signed by ``python-redsys`` with the business's key and posted to Redsys's REST door, ``trataPeticionREST``. Nothing
here reads the database, and the key only signs: it never goes in the request, an answer or a log."""

import logging
from dataclasses import dataclass
from decimal import Decimal

import httpx
from pydantic import SecretStr
from redsys.api import environments
from redsys.clients import DirectClient
from redsys.exceptions import RedsysError, ResponseError

from apps.redsys.models import CODE_LENGTH, Environment
from apps.redsys.queries.settings import on_production

logger = logging.getLogger(__name__)

TIMEOUT = httpx.Timeout(30.0, connect=5.0)
#: What is kept when Redsys did not answer: the request may have reached it all the same.
NO_ANSWER = ""


@dataclass(frozen=True)
class Answer:
    """Redsys's code (``0900``, another ``Ds_Response`` or an error such as ``SIS0057``; empty without an answer) and
    whether it made the refund."""

    code: str
    done: bool


def environment_of(payment_environment: str) -> str:
    """Where a payment made in ``payment_environment`` is refunded: Redsys's live environment only for a live payment
    on production; a live one anywhere else is a copy of production's, whose money is not asked for here."""
    live = payment_environment == Environment.LIVE and on_production()
    return environments.PROD if live else environments.TEST


def ask(claimed, key: SecretStr | None) -> Answer:
    """Ask Redsys to refund ``claimed.amount`` cents of the payment ``claimed`` names, signed with ``key``."""
    if key is None:
        logger.warning("Refund of order %s not asked: the business has no key this server opens", claimed.order_number)
        return Answer(NO_ANSWER, done=False)
    try:
        client = DirectClient(
            key.get_secret_value(),
            merchant_code=claimed.merchant_code,
            terminal=int(claimed.terminal),
            environment=environment_of(claimed.environment),
        )
        request = client.refund(order=claimed.order_number, amount=Decimal(claimed.amount).scaleb(-2))
    except ValueError, RedsysError:
        logger.warning("Refund of order %s not asked: Redsys does not take the terminal's details", claimed.order_number)
        return Answer(NO_ANSWER, done=False)
    return _sent(request, claimed.order_number)


def _sent(request, order: str) -> Answer:
    try:
        answer = request.send(timeout=TIMEOUT)
    except ResponseError as refusal:
        return Answer(str(refusal.error_code)[:CODE_LENGTH], done=False)
    except (httpx.HTTPError, ValueError, RedsysError) as error:
        logger.warning("Redsys did not answer the refund of order %s: %s", order, type(error).__name__)
        return Answer(NO_ANSWER, done=False)
    return Answer((answer.response or NO_ANSWER)[:CODE_LENGTH], done=answer.is_refunded())
