"""Reading Redsys's notice with ``python-redsys``: its signature with the business's key first, then whether it speaks
of the payment it names, and when Redsys says it answered. No database: what it reads is the form and the payment."""

import datetime as dt
from zoneinfo import ZoneInfo

import pytest
from pydantic import SecretStr

from apps.redsys import signed_notice
from apps.redsys.models import Payment

from .conftest import SECRET, notice_of

KEY = SecretStr(SECRET)


def payment(**more) -> Payment:
    """25,50 € on Redsys's test merchant, kept in memory."""
    return Payment(order_number="261200000001", amount=2550, merchant_code="999008881", terminal="001", **more)


def test_a_notice_signed_with_the_key_is_read():
    notice = signed_notice.read(notice_of(payment()), KEY)
    assert (notice.order, notice.response, notice.authorization_code) == ("261200000001", "0000", "283912")
    assert notice.is_paid()


@pytest.mark.parametrize("key", [None, SecretStr("Mk9m98IfEblmPfrpsawt7BmxObt98Jev")])
def test_without_the_key_that_signed_it_it_is_not_read(key):
    with pytest.raises(signed_notice.Unsigned):
        signed_notice.read(notice_of(payment()), key)


@pytest.mark.parametrize(
    ("changed", "its"),
    [({}, True), ({"Ds_Terminal": "001"}, True), ({"Ds_Amount": "2551"}, False), ({"Ds_Currency": "826"}, False),
     ({"Ds_MerchantCode": "999008882"}, False), ({"Ds_Terminal": "2"}, False), ({"Ds_Terminal": "T1"}, False)],
)  # fmt: skip
def test_it_is_the_payment_s_with_its_amount_in_euros_its_merchant_and_its_terminal(changed, its):
    notice = signed_notice.read(notice_of(payment(), **changed), KEY)
    assert signed_notice.is_of(notice, payment()) is its


@pytest.mark.parametrize(
    ("date", "hour", "said"),
    [("04%2F12%2F2026", "13%3A05", dt.datetime(2026, 12, 4, 13, 5)), ("04/07/2026", "09:30", dt.datetime(2026, 7, 4, 9, 30)),
     ("", "", None), ("2026-12-04", "13:05", None)],
)  # fmt: skip
def test_when_redsys_says_it_answered_on_its_clock(date, hour, said):
    notice = signed_notice.read(notice_of(payment(), Ds_Date=date, Ds_Hour=hour), KEY)
    expected = said.replace(tzinfo=ZoneInfo("Europe/Madrid")) if said else None
    assert signed_notice.answered_at(notice) == expected
