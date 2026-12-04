"""The form of a payment: each environment's page of Redsys, and details of the terminal Redsys does not take, which no
form is signed with. Nothing is sent anywhere: the form is the browser's to post."""

import pytest
from django.conf import settings
from pydantic import SecretStr

from apps.redsys import redirect
from apps.redsys.models import Payment

from .conftest import SECRET

PAGES = {"test": "https://sis-t.redsys.es:25443/sis/realizarPago", "live": "https://sis.redsys.es/sis/realizarPago"}


def payment(**more) -> Payment:
    given = {"order_number": "261200000001", "amount": 2550, "environment": "test"}
    return Payment(**given | {"merchant_code": "999008881", "terminal": "001"} | more)


def signed(attempt: Payment):
    pages = {"notice": "https://a.example/n", "back": "https://a.example/b"}
    return redirect.signed_form(attempt, SecretStr(SECRET), **pages, language="es")


@pytest.mark.parametrize("environment", ["test", "live"])
def test_each_environment_goes_to_its_page_of_redsys(environment):
    url, fields = signed(payment(environment=environment))
    assert url == PAGES[environment]
    assert set(fields) == {"Ds_SignatureVersion", "Ds_MerchantParameters", "Ds_Signature"}


@pytest.mark.parametrize("terminal", ["abc", "0"])
def test_a_terminal_redsys_does_not_take_signs_no_form(terminal):
    with pytest.raises(redirect.Unsigned):
        signed(payment(terminal=terminal))


def test_redsys_tells_the_hub_at_its_door_for_signed_notices_on_the_business_own_host():
    assert redirect.notice_url("bar-ana") == (
        f"https://bar-ana.{settings.HUB_BASE_DOMAIN}/p/bar-ana/notify/redsys.payment.notify"
    )
