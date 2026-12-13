"""Paying a table's check by card from its page (REDSYS-F03, REDSYS-F04), which its QR opens without a session.

``online_order.public.check`` says whether the table's open check may be paid now and what is left to charge,
``online_order.public.pay`` starts the payment of the check the customer had before them and ``online_order.public.payment``
says how a payment that phone started is going. They name the table by its QR's code, run as the page's visitor
(``online_order.public`` alone) and ask Redsys by its operations' names with ``redsys.pay`` added to those calls only,
while Redsys is on. Where Redsys sends the customer back is the table's page, which the server builds.
"""

import base64
import json
import uuid
from functools import partial

import pytest
from django.conf import settings
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.online_order.queries import table_payment as payment_reads
from apps.online_order.services import table_payment
from apps.redsys.models import Payment
from apps.redsys.tests.conftest import deployment, settings_saved
from base.models import Hub
from base.tenancy.context import use_hub
from base.tests.test_public_door import door, turn_off
from base.throttle import RateLimited

from .conftest import HUB_DB, A, B, ctx_for, employee, make_table, regenerate, run, visitor

__all__ = ["deployment"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "deployment")]

PAY = "online_order.public.pay"
NOT_FOUND = "online_order.payment_not_found"


def check(code: str, ctx=None):
    return run("online_order.public.check", {"code": code}, ctx or visitor())


def pay(code: str, order_id, version: int = 2, ctx=None):
    return run(PAY, {"code": code, "order_id": str(order_id), "version": version}, ctx or visitor())


def payment(code: str, payment_id, ctx=None):
    return run("online_order.public.payment", {"code": code, "id": str(payment_id)}, ctx or visitor())


def seated(table, *products, scope=A) -> uuid.UUID:
    """The table's check, opened by a waiter, with one of each of ``products``; its id in Sales."""
    check_id = run("table.session.open", {"table_id": str(table.id)}, employee(scope)).order_id
    for product in products:
        run("sale.order.add_line", {"order_id": str(check_id), "product_id": str(product.id)}, employee(scope))
    return check_id


def ended(check_id) -> None:
    """The check voided in Sales: the table has no open check any more."""
    run("sale.order.void", {"order_id": str(check_id)}, ctx_for("hub_manager"))


@pytest.fixture
def paying():
    """Redsys's test merchant saved in business A, and its tables may pay."""
    settings_saved(table_payments=True)


@pytest.fixture
def table():
    return make_table("4")


@pytest.fixture
def code(table) -> str:
    return regenerate(table)


def parameters(started) -> dict:
    sent = started.fields["Ds_MerchantParameters"]
    return json.loads(base64.urlsafe_b64decode(sent + "=" * (-len(sent) % 4)))


def table_page(code: str) -> str:
    return f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/p/{A.key}/order/{code}"


def nothing_started() -> bool:
    return Payment.objects.count() == 0 and not OutboxEvent.objects.filter(name="redsys.payment.started").exists()


# What is left to pay


@pytest.mark.usefixtures("paying")
def test_the_table_s_open_check_is_offered_with_what_is_left_to_charge(table, code, dishes):
    check_id = seated(table, dishes["croquettes"], dishes["cola"])
    said = check(code)
    # Opened, then a line each: its third version.
    assert (said.payable, said.reason, said.order_id, said.version) == (True, None, check_id, 3)
    assert [(line.name, line.quantity, line.amount) for line in said.lines] == [("Croquettes", 1, 750), ("Cola", 1, 250)]
    assert (said.total, said.discount, said.currency) == (1000, 0, "EUR")
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_a_table_without_an_open_check_has_nothing_to_pay(table, code, dishes):
    said = check(code)
    assert (said.payable, said.reason, said.order_id, said.lines, said.total) == (False, "no_check", None, [], 0)
    check_id = seated(table, dishes["cola"])
    ended(check_id)
    assert check(code).reason == "no_check"
    with pytest.raises(Conflict) as refused:
        pay(code, check_id)
    assert refused.value.code == "online_order.check_changed"
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_a_table_with_its_check_split_is_paid_with_the_staff(table, code, dishes):
    first = seated(table, dishes["cola"])
    [session] = run("table.session.by_order", {"order_id": str(first)}, employee()).rows
    run("table.session.split", {"id": str(session.id)}, employee())
    said = check(code)
    assert (said.payable, said.reason, said.order_id, said.version) == (False, "split", None, None)
    # Shown whole, both checks.
    assert ([line.name for line in said.lines], said.total) == (["Cola"], 250)
    with pytest.raises(Conflict) as refused:
        pay(code, first)
    assert (refused.value.code, str(refused.value.message)) == ("online_order.check_split", str(table_payment.SPLIT))
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_a_business_that_requires_a_customer_on_each_sale_is_paid_with_the_staff(table, code, dishes):
    check_id = seated(table, dishes["cola"])
    run("sale.settings.update", {"require_customer": True})
    assert (check(code).payable, check(code).reason) == (False, "customer_required")
    with pytest.raises(Conflict) as refused:
        pay(code, check_id)
    assert refused.value.code == "redsys.pay_with_staff"
    assert nothing_started()


def test_with_payments_from_the_table_off_the_check_is_shown_and_not_offered(table, code, dishes):
    settings_saved(table_payments=False)
    first = seated(table, dishes["cola"])
    said = check(code)
    assert (said.payable, said.reason, said.order_id, said.version) == (False, "off", None, None)
    assert ([line.name for line in said.lines], said.total) == (["Cola"], 250)
    # Also with the check split: the page says nothing of paying.
    [session] = run("table.session.by_order", {"order_id": str(first)}, employee()).rows
    run("table.session.split", {"id": str(session.id)}, employee())
    assert (check(code).payable, check(code).reason) == (False, "off")


@pytest.mark.usefixtures("paying")
def test_a_business_that_does_not_charge_in_euros_is_as_always_also_with_the_check_split(table, code, dishes):
    first = seated(table, dishes["cola"])
    [session] = run("table.session.by_order", {"order_id": str(first)}, employee()).rows
    run("table.session.split", {"id": str(session.id)}, employee())
    Hub.objects.filter(slug=A.key).update(country="US")
    # Sales cannot value the check there (no tax rule applies to its line): the page says nothing of it.
    said = check(code)
    assert (said.payable, said.reason, said.lines, said.total) == (False, "currency", [], 0)


@pytest.mark.usefixtures("paying")
def test_with_redsys_off_nothing_of_it_is_asked(hub_a, held_permissions, table, code, dishes):
    check_id = seated(table, dishes["cola"])
    started = pay(code, check_id)
    turn_off(hub_a, "redsys")
    held = held_permissions()
    said = check(code)
    assert (said.payable, said.reason, said.order_id, [line.name for line in said.lines]) == (False, "off", None, ["Cola"])
    with pytest.raises(Conflict) as refused:
        pay(code, check_id)
    assert (refused.value.code, str(refused.value.message)) == ("online_order.pay_with_staff", str(table_payment.STAFF))
    with pytest.raises(NotFound) as unknown:
        payment(code, started.id)
    assert unknown.value.code == NOT_FOUND
    assert not [name for name in held if name.startswith("redsys.")]
    assert Payment.objects.count() == 1


# Starting the payment


@pytest.mark.usefixtures("paying")
def test_paying_starts_the_payment_of_the_check_and_comes_back_to_the_table_s_page(table, code, dishes):
    check_id = seated(table, dishes["croquettes"])
    started = pay(code, check_id)
    attempt = Payment.objects.get()
    assert (started.id, started.url) == (attempt.id, "https://sis-t.redsys.es:25443/sis/realizarPago")
    assert set(started.fields) == {"Ds_SignatureVersion", "Ds_MerchantParameters", "Ds_Signature"}
    assert (attempt.order_id, attempt.amount, attempt.status) == (check_id, 750, "unconfirmed")
    sent = parameters(started)
    assert (sent["Ds_Merchant_UrlOK"], sent["Ds_Merchant_UrlKO"]) == (table_page(code), table_page(code))
    assert sent["Ds_Merchant_Amount"] == 750


@pytest.mark.usefixtures("paying")
def test_where_the_customer_comes_back_is_never_the_browser_s(client, table, code, dishes):
    check_id = seated(table, dishes["cola"])
    elsewhere = {"code": code, "order_id": str(check_id), "version": 2, "return_path": "/http://elsewhere.example/x"}
    with pytest.raises(ValidationError):
        run(PAY, elsewhere, visitor())
    refused = door(client, PAY, elsewhere)
    assert refused.status_code == 422
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_a_check_that_changed_since_the_customer_saw_it_is_not_paid(table, code, dishes):
    check_id = seated(table, dishes["cola"])
    with pytest.raises(Conflict) as refused:
        pay(code, check_id, version=1)
    assert refused.value.code == "redsys.check_changed"
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_another_table_s_check_is_never_paid_from_this_table_s_page(table, code, dishes):
    theirs = seated(make_table("5"), dishes["croquettes"])
    seated(table, dishes["cola"])
    with pytest.raises(Conflict) as refused:
        pay(code, theirs)
    assert refused.value.code == "online_order.check_changed"
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_a_regenerated_unknown_or_deleted_table_s_code_starts_nothing(table, dishes):
    check_id = seated(table, dishes["cola"])
    old = regenerate(table)
    regenerate(table)
    deleted = make_table("9")
    gone = regenerate(deleted)
    run("table.table.delete", {"id": str(deleted.id)})
    for refused_code in (old, "x" * 22, gone):
        for ask in (partial(check, refused_code), partial(pay, refused_code, check_id)):
            with pytest.raises(NotFound) as refused:
                ask()
            assert refused.value.code == "online_order.qr_not_active"
    assert nothing_started()


@pytest.mark.usefixtures("paying")
def test_too_many_attempts_from_a_table_or_in_the_business_are_refused(monkeypatch, table, code, dishes):
    monkeypatch.setattr(table_payment, "TABLE_ATTEMPTS", 2)
    monkeypatch.setattr(table_payment, "BUSINESS_ATTEMPTS", 3)
    check_id = seated(table, dishes["cola"])
    pay(code, check_id)
    pay(code, check_id)
    with pytest.raises(RateLimited) as table_full:
        pay(code, check_id)
    other = make_table("5")
    pay(regenerate(other), seated(other, dishes["cola"]))
    last = make_table("6")
    with pytest.raises(RateLimited) as business_full:
        pay(regenerate(last), seated(last, dishes["cola"]))
    assert (table_full.value.code, table_full.value.status) == ("base.rate_limited", 429)
    assert str(table_full.value.message) == str(business_full.value.message) == str(table_payment.TOO_MANY_ATTEMPTS)
    assert Payment.objects.count() == 3


@pytest.mark.usefixtures("paying")
def test_the_attempts_of_another_business_do_not_count_in_this_one(monkeypatch, hub_b, table, code, dishes):
    monkeypatch.setattr(table_payment, "BUSINESS_ATTEMPTS", 1)
    with use_hub(hub_b):
        their_code = regenerate(make_table("4"), scope=B)
        with pytest.raises(Conflict):
            pay(their_code, uuid.uuid7(), ctx=ctx_for(None, B, permissions={"online_order.public"}))
    started = pay(code, seated(table, dishes["cola"]))
    assert started.id == Payment.objects.get().id


# How the payment is going


@pytest.mark.usefixtures("paying")
def test_the_payment_is_told_to_its_table_s_page_also_once_the_check_is_closed(table, code, dishes):
    check_id = seated(table, dishes["croquettes"])
    started = pay(code, check_id)
    said = payment(code, started.id)
    attempt = Payment.objects.get()
    assert (said.id, said.status, said.amount, said.started_at) == (attempt.id, "unconfirmed", 750, attempt.created_at)
    Payment.objects.filter(pk=attempt.pk).update(status=Payment.Status.PAID)
    ended(check_id)
    assert check(code).reason == "no_check"
    assert payment(code, started.id).status == "paid"


@pytest.mark.usefixtures("paying")
def test_another_table_s_payment_or_an_unknown_one_is_not_found_alike(table, code, dishes):
    started = pay(code, seated(table, dishes["cola"]))
    other = make_table("5")
    seated(other, dishes["cola"])
    refusals = []
    for asked_code, asked_id in ((regenerate(other), started.id), (code, uuid.uuid7())):
        with pytest.raises(NotFound) as refused:
            payment(asked_code, asked_id)
        refusals.append((refused.value.code, str(refused.value.message), refused.value.status))
    assert refusals == [(NOT_FOUND, str(payment_reads.PAYMENT_NOT_FOUND), 404)] * 2


# Another business


@pytest.mark.usefixtures("paying")
def test_another_business_s_codes_and_payments_are_not_found(client, hub_b, table, code, dishes):
    with use_hub(hub_b):
        their_code = regenerate(make_table("4"), scope=B)
    for ask in (lambda: check(their_code), lambda: pay(their_code, uuid.uuid7())):
        with pytest.raises(NotFound) as refused:
            ask()
        assert refused.value.code == "online_order.qr_not_active"
    mine = pay(code, seated(table, dishes["cola"]))
    with use_hub(hub_b):
        assert Payment.objects.count() == 0
        theirs = Payment.objects.create(
            order_id=uuid.uuid7(), title="Mesa 4", amount=250, order_number="261200000009", environment="test",
            merchant_code="999008881", terminal="001",
        )
    with pytest.raises(NotFound) as refused:
        payment(code, theirs.id)
    assert refused.value.code == NOT_FOUND
    elsewhere = door(client, "online_order.public.payment", {"code": code, "id": str(mine.id)}, slug=B.key)
    assert elsewhere.status_code == 404
    assert list(Payment.objects.values_list("id", flat=True)) == [mine.id]


# Who holds redsys.pay


@pytest.mark.usefixtures("paying")
def test_the_page_s_visitor_holds_redsys_pay_only_on_its_calls_to_redsys(held_permissions, table, code, dishes):
    check_id = seated(table, dishes["cola"])
    held = held_permissions()
    started = pay(code, check(code).order_id)
    payment(code, started.id)
    redsys = {"redsys.payment.offer", "redsys.payment.start", "redsys.payment.status"}
    assert {name: held[name] for name in redsys} == dict.fromkeys(redsys, {"online_order.public", "redsys.pay"})
    asked_alone = [name for name in held if name.startswith(("online_order.", "table."))]
    assert {"table.table.get", "table.session.by_order", PAY} <= set(asked_alone)
    assert [name for name in asked_alone if "redsys.pay" in held[name]] == []
    data = {"order_id": str(check_id), "version": 2, "return_path": "/"}
    with pytest.raises(PermissionDenied):
        run("redsys.payment.start", data, visitor())


@pytest.mark.usefixtures("paying")
def test_through_the_door_the_page_pays_and_redsys_s_own_operations_are_not_found(client, table, code, dishes):
    check_id = seated(table, dishes["cola"])
    for name, data in (
        ("redsys.payment.offer", {"order_id": str(check_id)}),
        ("redsys.payment.start", {"order_id": str(check_id), "version": 2, "return_path": "/"}),
    ):
        refused = door(client, name, data)
        assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")
    assert nothing_started()
    answer = door(client, PAY, {"code": code, "order_id": str(check_id), "version": 2}, HTTP_ACCEPT_LANGUAGE="es")
    assert answer.status_code == 200
    assert answer.json()["id"] == str(Payment.objects.get().id)
    status = door(client, "online_order.public.payment", {"code": code, "id": answer.json()["id"]})
    assert (status.status_code, status.json()["status"]) == (200, "unconfirmed")
    # Neither the check's id nor anything of Sales: how the payment goes, and nothing more.
    assert set(status.json()) == {"id", "status", "amount", "started_at"}
