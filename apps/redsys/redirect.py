"""The form a table's customer's browser posts to Redsys's payment page, built and signed by ``python-redsys``: the Hub
calls no bank, the browser goes. Redsys answers by a signed notice to the Hub's door, and sends the customer back to
the table's page."""

from decimal import Decimal
from urllib.parse import urljoin

import pydantic
from django.urls import reverse
from pydantic import SecretStr
from redsys.api import environments, languages
from redsys.clients import RedirectClient
from redsys.exceptions import RedsysError

from apps.redsys.models import Environment, Payment
from base.qr import public_url

#: The operation Redsys's notice runs, at the Hub's door for signed notices.
NOTICE = "redsys.payment.notify"
ENVIRONMENTS = {Environment.TEST: environments.TEST, Environment.LIVE: environments.PROD}


class Unsigned(Exception):
    """Details of the terminal Redsys does not take: no form can be signed with them."""


def notice_url(slug: str) -> str:
    """Where Redsys tells the Hub how a payment went: always on the business's own host, never a domain of its own."""
    return urljoin(public_url(slug), reverse("public-notice", kwargs={"slug": slug, "operation": NOTICE}).lstrip("/"))


def signed_form(payment: Payment, key: SecretStr, *, notice: str, back: str, language: str) -> tuple[str, dict]:
    """Redsys's page for ``payment``'s environment and the three fields posted to it, signed with ``key``."""
    client = RedirectClient(
        key.get_secret_value(),
        merchant_code=payment.merchant_code,
        terminal=payment.terminal,
        environment=ENVIRONMENTS[payment.environment],
    )
    try:
        request = client.payment(
            order=payment.order_number,
            amount=Decimal(payment.amount).scaleb(-2),
            merchant_url=notice,
            url_ok=back,
            url_ko=back,
            consumer_language=languages.ENGLISH if language.startswith("en") else languages.SPANISH,
        )
    except (pydantic.ValidationError, RedsysError):
        raise Unsigned from None
    return request.endpoint, request.to_dict()
