"""``redsys.payment.start`` (REDSYS-F03): the attempt to pay a table's check, with an order number that never repeats,
and the three signed fields the customer's browser posts to Redsys. The Hub calls no bank: the browser goes. In the
tests, the destination is always Redsys's test environment, and the form is signed with its public test merchant."""

import base64
import datetime as dt
import json
import logging
from urllib.parse import urlsplit

import pytest
from django.conf import settings
from django.utils import timezone
from live.errors import Conflict, NotFound
from live.models import OutboxEvent
from redsys.crypto import get_signer

from apps.redsys.models import OrderCounter, Payment, Settings
from apps.sale.models.orders import Order
from base.models import Hub
from base.tenancy.context import use_hub

from .conftest import DETAILS, HUB_DB, SECRET, A, B, ctx_for, open_check, run, settings_saved, visitor

pytestmark = HUB_DB

TEST_PAGE = "https://sis-t.redsys.es:25443/sis/realizarPago"
LIVE_PAGE = "https://sis.redsys.es/sis/realizarPago"
TABLE_PAGE = "/p/a/order/K7P2XQ"
#: 31 December in Madrid, already 1 January in Tokyo.
NEW_YEAR_IN_TOKYO = dt.datetime(2026, 12, 31, 16, 0, tzinfo=dt.UTC)


def start(order, version=1, ctx=None, return_path=TABLE_PAGE):
    data = {"order_id": str(order.id), "version": version, "return_path": return_path}
    return run("redsys.payment.start", data, ctx or visitor())


def parameters(started) -> dict:
    sent = started.fields.Ds_MerchantParameters
    return json.loads(base64.urlsafe_b64decode(sent + "=" * (-len(sent) % 4)))


def nothing_started():
    return (Payment.objects.count(), OrderCounter.objects.filter(last__gt=0).count()) == (0, 0) and not (
        OutboxEvent.objects.filter(name="redsys.payment.started").exists()
    )


def test_the_attempt_is_kept_unconfirmed_with_the_lines_the_customer_had_before_them():
    settings_saved(table_payments=True)
    order = open_check(250, 300, quantity="2")
    started = start(order)
    payment = Payment.objects.get()
    assert started.id == payment.id
    kept = (payment.order_id, payment.title, payment.amount, payment.status)
    assert kept == (order.id, "Mesa 4", 1100, "unconfirmed")
    assert (payment.environment, payment.merchant_code, payment.terminal) == ("test", *DETAILS.values())
    line_ids = [str(line_id) for line_id in Order.objects.get(pk=order.id).lines.values_list("id", flat=True)]
    assert [(line["id"], line["name"], line["quantity"], line["amount"]) for line in payment.lines] == [
        (line_ids[0], "Drink 1", "2.000", 500),
        (line_ids[1], "Drink 2", "2.000", 600),
    ]
    event = OutboxEvent.objects.get(name="redsys.payment.started")
    assert event.payload == {"id": str(payment.id), "order_id": str(order.id), "amount": 1100}


def test_the_form_goes_to_redsys_test_environment_signed_with_the_business_key():
    settings_saved(table_payments=True)
    started = start(open_check(1050))
    assert started.url == TEST_PAGE
    assert urlsplit(started.url).netloc == "sis-t.redsys.es:25443"
    fields = started.fields
    assert fields.Ds_SignatureVersion == "HMAC_SHA512_V2"
    order_number = Payment.objects.get().order_number
    expected = get_signer(SECRET, fields.Ds_SignatureVersion).sign(order_number, fields.Ds_MerchantParameters.encode())
    assert fields.Ds_Signature == expected.decode()
    sent = parameters(started)
    hub = f"https://{A.key}.{settings.HUB_BASE_DOMAIN}"
    assert {name: sent[name] for name in sent if name != "Ds_Merchant_Module"} == {
        "Ds_Merchant_Amount": 1050,
        "Ds_Merchant_Currency": 978,
        "Ds_Merchant_Order": order_number,
        "Ds_Merchant_MerchantCode": "999008881",
        "Ds_Merchant_Terminal": 1,
        "Ds_Merchant_TransactionType": 0,
        "Ds_Merchant_MerchantURL": f"{hub}/p/{A.key}/notify/redsys.payment.notify",
        "Ds_Merchant_UrlOK": f"{hub}{TABLE_PAGE}",
        "Ds_Merchant_UrlKO": f"{hub}{TABLE_PAGE}",
        "Ds_Merchant_ConsumerLanguage": 1,
    }


@pytest.mark.parametrize("path", ["/http://elsewhere.example/pay", "/javascript:alert(1)", "/x:y", "/?next=//x.example"])
def test_a_path_that_reads_as_an_address_still_comes_back_to_the_hub(path):
    settings_saved(table_payments=True)
    sent = parameters(start(open_check(250), return_path=path))
    back = f"https://{A.key}.{settings.HUB_BASE_DOMAIN}{path}"
    assert (sent["Ds_Merchant_UrlOK"], sent["Ds_Merchant_UrlKO"]) == (back, back)


def test_the_page_of_redsys_is_one_the_hubs_pages_may_post_to():
    settings_saved(table_payments=True)
    origin = "{0.scheme}://{0.netloc}".format(urlsplit(start(open_check(250)).url))
    assert origin in settings.SECURE_CSP["form-action"]


def test_the_customer_who_reads_english_pays_in_english():
    settings_saved(table_payments=True)
    assert parameters(start(open_check(250), ctx=visitor(language="en")))["Ds_Merchant_ConsumerLanguage"] == 2


def test_the_live_environment_only_on_production(on_production):
    settings_saved(table_payments=True, environment="live")
    started = start(open_check(250))
    assert (started.url, Payment.objects.get().environment) == (LIVE_PAGE, "live")


def test_outside_production_a_live_environment_copied_here_never_sends_anyone_to_the_real_one():
    settings_saved(table_payments=True)
    Settings.objects.update(environment="live")
    with pytest.raises(Conflict) as refused:
        start(open_check(250))
    assert refused.value.code == "redsys.pay_with_staff"
    assert nothing_started()


def test_each_attempt_has_its_own_order_number_with_the_year_and_month_of_the_business(monkeypatch, in_business_a):
    monkeypatch.setattr(timezone, "now", lambda: NEW_YEAR_IN_TOKYO)
    monkeypatch.setattr(in_business_a, "timezone", "Asia/Tokyo")
    settings_saved(table_payments=True)
    order = open_check(250)
    first, again = start(order), start(order)
    numbers = dict(Payment.objects.values_list("id", "order_number"))
    assert [numbers[first.id], numbers[again.id]] == ["270100000001", "270100000002"]
    assert OrderCounter.objects.get().last == 2


@pytest.mark.parametrize(
    ("how", "code"),
    [
        ("the check changed", "redsys.check_changed"),
        ("charged", "redsys.check_paid"),
        ("nothing to charge", "redsys.check_paid"),
        ("voided", "redsys.check_changed"),
        ("off", "redsys.pay_with_staff"),
        ("customer required", "redsys.pay_with_staff"),
        ("not in euros", "redsys.pay_with_staff"),
        ("a terminal Redsys does not take", "redsys.pay_with_staff"),
    ],
)
def test_what_cannot_be_paid_now_starts_nothing(how, code):
    settings_saved(table_payments=how != "off")
    order = open_check(250, is_gift=how == "nothing to charge")
    if how == "the check changed":
        tapa = {"order_id": str(order.id), "name": "Tapa", "unit_price": 400, "tax_category_key": "restaurant.drink"}
        run("sale.order.add_open_line", tapa)
    if how in ("charged", "voided"):
        status = Order.Status.COMPLETED if how == "charged" else Order.Status.VOIDED
        Order.objects.filter(pk=order.id).update(status=status)
    if how == "customer required":
        run("sale.settings.update", {"require_customer": True})
    if how == "not in euros":
        Hub.objects.filter(slug=A.key).update(country="US")
    if how == "a terminal Redsys does not take":
        Settings.objects.update(terminal="abc")
    with pytest.raises(Conflict) as refused:
        start(order)
    assert refused.value.code == code
    assert nothing_started()


def test_a_check_of_another_business_is_not_started(hub_b):
    settings_saved(table_payments=True)
    with use_hub(hub_b):
        theirs = open_check(250, ctx=ctx_for(scope=B))
    with pytest.raises(NotFound):
        start(theirs)
    assert nothing_started()


def test_the_key_is_in_no_answer_payment_event_nor_log(caplog):
    caplog.set_level(logging.DEBUG)
    settings_saved(table_payments=True)
    started = start(open_check(250))
    said = [started.model_dump_json(), json.dumps(list(Payment.objects.values()), default=str)]
    said += [json.dumps(event.payload) for event in OutboxEvent.objects.filter(name__startswith="redsys.payment")]
    assert all(SECRET not in text for text in said) and SECRET not in caplog.text
