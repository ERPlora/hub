"""Asking Redsys for a refund by its REST door (REDSYS-F06, REDSYS-F10, REDSYS-F11): a refund, transaction type 3, of the
payment's order and amount, signed with the business's key. Redsys's ``0900`` is a refund made; any other answer, a
refund not made with its code; and no answer is told apart from an answer. A refund goes to Redsys's live door only for
a live payment on production: anywhere else, to its test door. No test leaves for the Internet: ``respx`` answers as
Redsys does, and refuses any other request."""

import json
import logging
from types import SimpleNamespace

import httpx
import pytest
import respx
from pydantic import SecretStr
from redsys.crypto import HMAC_SHA512_V2, get_signer

from apps.redsys import refund_call

from .conftest import SECRET
from .redsys_rest import LIVE_DOOR, TEST_DOOR, asked, made, refused

KEY = SecretStr(SECRET)
ORDER = "261200000001"


def claimed(**more) -> SimpleNamespace:
    """A refund of 5,00 € of a payment made on Redsys's public test merchant, as its claim gives it."""
    given = {"order_number": ORDER, "amount": 500, "merchant_code": "999008881", "terminal": "001", "environment": "test"}
    return SimpleNamespace(**given | more)


@pytest.fixture
def doors():
    """Redsys's two doors; the test one answers the refund made unless a test says otherwise."""
    with respx.mock(assert_all_called=False) as mock:
        test = mock.post(TEST_DOOR).mock(return_value=made(ORDER, 500))
        live = mock.post(LIVE_DOOR).mock(return_value=made(ORDER, 500))
        yield SimpleNamespace(test=test, live=live)


@pytest.fixture
def production(settings):
    settings.ERPLORA_ENVIRONMENT, settings.DEBUG = "prod", False


def test_a_refund_of_the_order_and_its_amount_signed_with_the_key_is_made_on_0900(doors):
    assert refund_call.ask(claimed(), KEY) == refund_call.Answer(code="0900", done=True)
    [call] = doors.test.calls
    body = json.loads(call.request.content)
    parameters = asked(call.request)
    assert parameters["Ds_Merchant_TransactionType"] == 3
    assert (parameters["Ds_Merchant_Order"], parameters["Ds_Merchant_Amount"]) == (ORDER, 500)
    assert (parameters["Ds_Merchant_MerchantCode"], parameters["Ds_Merchant_Terminal"]) == ("999008881", 1)
    assert parameters["Ds_Merchant_Currency"] == 978
    assert body["Ds_SignatureVersion"] == HMAC_SHA512_V2
    expected = get_signer(SECRET, HMAC_SHA512_V2).sign(ORDER, body["Ds_MerchantParameters"].encode()).decode()
    assert body["Ds_Signature"] == expected
    assert SECRET not in call.request.content.decode()


@pytest.mark.parametrize("environment", ["test", "live"])
def test_outside_production_a_refund_never_goes_to_redsys_live_door(doors, environment):
    """A live payment outside production can only be a copy of production's: its money is not asked here."""
    refund_call.ask(claimed(environment=environment), KEY)
    assert not doors.live.called
    assert [call.request.url.host for call in doors.test.calls] == ["sis-t.redsys.es"]


def test_on_production_a_test_payment_s_refund_goes_to_the_test_door(doors, production):
    refund_call.ask(claimed(environment="test"), KEY)
    assert (doors.test.call_count, doors.live.call_count) == (1, 0)


def test_on_production_a_live_payment_s_refund_goes_to_the_live_door(doors, production):
    refund_call.ask(claimed(environment="live"), KEY)
    assert (doors.test.call_count, doors.live.call_count) == (0, 1)
    assert doors.live.calls.last.request.url.host == "sis.redsys.es"


@pytest.mark.parametrize(
    ("answer", "code"),
    [(refused("SIS0057"), "SIS0057"), (refused("SIS0042"), "SIS0042"), (made(ORDER, 500, response="0950"), "0950")],
)
def test_what_redsys_answers_but_0900_is_a_refund_not_made_with_its_code(doors, answer, code):
    doors.test.mock(return_value=answer)
    assert refund_call.ask(claimed(), KEY) == refund_call.Answer(code=code, done=False)


@pytest.mark.parametrize(
    "outcome",
    [
        httpx.ReadTimeout("no answer in time"),
        httpx.ConnectError("unreachable"),
        httpx.Response(500, text="Internal Server Error"),
        httpx.Response(200, text="<html>maintenance</html>"),
        made(ORDER, 500, key="another-key-of-32-characters-xyz"),
    ],
    ids=["timeout", "unreachable", "server-error", "not-json", "not-signed-with-the-key"],
)
def test_no_answer_of_redsys_is_told_apart_from_a_refusal(doors, outcome, caplog):
    caplog.set_level(logging.DEBUG)
    if isinstance(outcome, Exception):
        doors.test.mock(side_effect=outcome)
    else:
        doors.test.mock(return_value=outcome)
    assert refund_call.ask(claimed(), KEY) == refund_call.Answer(code="", done=False)
    assert doors.test.call_count == 1
    assert SECRET not in caplog.text


def test_without_a_key_nothing_is_asked(doors):
    assert refund_call.ask(claimed(), None) == refund_call.Answer(code="", done=False)
    assert not doors.test.called and not doors.live.called


def test_details_redsys_does_not_take_ask_nothing(doors):
    assert refund_call.ask(claimed(terminal="T01"), KEY) == refund_call.Answer(code="", done=False)
    assert not doors.test.called
