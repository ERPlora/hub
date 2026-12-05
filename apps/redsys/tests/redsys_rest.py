"""Redsys's REST door as the refund tests meet it: where it is, and what it answers, signed as Redsys signs it."""

import json

import httpx
import pytest
import respx
from redsys.crypto import HMAC_SHA512_V2, get_signer
from redsys.models import decode_merchant_parameters

from .conftest import SECRET

TEST_DOOR = "https://sis-t.redsys.es:25443/sis/rest/trataPeticionREST"
LIVE_DOOR = "https://sis.redsys.es/sis/rest/trataPeticionREST"


def made(order: str, amount: int, *, response: str = "0900", key: str = SECRET) -> httpx.Response:
    """Redsys's signed answer to a refund of ``amount`` cents of ``order``, with the fields its REST door gives (the
    terminal without its zeros, every value a string)."""
    parameters = {
        "Ds_Amount": str(amount),
        "Ds_Currency": "978",
        "Ds_Order": order,
        "Ds_MerchantCode": "999008881",
        "Ds_Terminal": "1",
        "Ds_Response": response,
        "Ds_AuthorisationCode": "283912",
        "Ds_TransactionType": "3",
        "Ds_SecurePayment": "0",
        "Ds_Language": "1",
        "Ds_MerchantData": "",
        "Ds_Card_Country": "724",
    }
    signer = get_signer(key, HMAC_SHA512_V2)
    encoded = signer.encode_parameters(parameters)
    body = {
        "Ds_SignatureVersion": HMAC_SHA512_V2,
        "Ds_MerchantParameters": encoded.decode(),
        "Ds_Signature": signer.sign(order, encoded).decode(),
    }
    return httpx.Response(200, json=body)


def refused(code: str) -> httpx.Response:
    """Redsys's answer when it does not take the request: its error code alone."""
    return httpx.Response(200, json={"errorCode": code})


def asked(request: httpx.Request) -> dict:
    """The parameters a request to Redsys carries, decoded."""
    body = json.loads(request.content)
    return decode_merchant_parameters(body["Ds_MerchantParameters"].encode())


def answering(response: str = "0900", *, key: str = SECRET):
    """Redsys answering every refund it is asked for with ``response``, signed, for its order and amount; one not
    signed with the merchant's ``key`` it refuses as Redsys does, with ``SIS0042``."""

    def answer(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        parameters = asked(request)
        order = parameters["Ds_Merchant_Order"]
        signature = get_signer(key, HMAC_SHA512_V2).sign(order, body["Ds_MerchantParameters"].encode()).decode()
        if body["Ds_Signature"] != signature:
            return refused("SIS0042")
        return made(order, parameters["Ds_Merchant_Amount"], response=response, key=key)

    return answer


@pytest.fixture
def door():
    """Redsys's test door, making every refund it is asked for; any other request of the test fails it."""
    with respx.mock(assert_all_called=False) as mock:
        yield mock.post(TEST_DOOR).mock(side_effect=answering())
