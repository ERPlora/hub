"""Redsys keeps the terminal's details once per business, each attempt to pay with an order number of its own and the
money to give back; it points at Sales by id and keeps nothing of the customer nor of their card."""

import uuid

import pytest
from django.apps import apps
from django.db import IntegrityError
from django.db.models import ProtectedError
from live.operations import atomic

from apps.redsys.models import Environment, OrderCounter, Payment, Refund, Settings
from base.tenancy.context import use_hub

from .conftest import HUB_DB, make_payment, make_refund

pytestmark = HUB_DB

#: Every column, so that one more (a name, a phone, a card) cannot come in unseen.
COLUMNS = {
    Settings: {
        "id", "custom_data", "singleton", "merchant_code", "terminal", "key_token", "environment", "table_payments",
        "updated_at", "updated_by",
    },
    Payment: {
        "id", "custom_data", "order_id", "title", "lines", "amount", "order_number", "environment", "merchant_code",
        "terminal", "status", "response_code", "authorization_code", "answered_at", "sale_id", "receipt_pending",
        "decided_by", "decided_at", "created_at",
    },
    Refund: {
        "id", "custom_data", "payment_id", "amount", "reason", "sale_refund_id", "status", "response_code",
        "created_at", "sent_at", "resolved_by", "resolved_at",
    },
    OrderCounter: {"id", "custom_data", "singleton", "last"},
}  # fmt: skip


@pytest.mark.parametrize("model", COLUMNS, ids=lambda model: model.__name__)
def test_a_model_keeps_these_columns_and_no_other(model):
    assert {field.column for field in model._meta.concrete_fields} == COLUMNS[model]


def test_it_has_no_other_model():
    assert set(apps.get_app_config("redsys").get_models()) == set(COLUMNS)


def test_every_key_is_a_uuid7():
    payment = make_payment()
    rows = [payment, make_refund(payment), Settings.objects.create(), OrderCounter.objects.create()]
    assert [row.pk.version for row in rows] == [7, 7, 7, 7]


def test_no_foreign_key_leaves_the_app():
    related = {
        field.related_model._meta.app_label for model in COLUMNS for field in model._meta.get_fields() if field.is_relation
    }
    assert related == {"redsys"}


def test_the_settings_come_from_the_factory_with_the_test_environment_and_the_table_payment_off():
    settings = Settings.objects.create()
    settings.refresh_from_db()
    assert (settings.merchant_code, settings.terminal, settings.key_token) == ("", "", "")
    assert (settings.environment, settings.table_payments) == (Environment.TEST, False)
    assert (settings.updated_by, settings.updated_at is not None) == ("", True)


@pytest.mark.parametrize("model", [Settings, OrderCounter], ids=lambda model: model.__name__)
@pytest.mark.parametrize("singleton", [True, False])
def test_a_business_has_one_row_of_settings_and_one_counter_at_most(model, singleton):
    model.objects.create()
    with pytest.raises(IntegrityError), atomic():
        model.objects.create(singleton=singleton)
    assert model.objects.count() == 1


def test_the_order_numbers_start_before_the_first_one():
    assert OrderCounter.objects.create().last == 0


def test_a_payment_starts_unconfirmed_without_a_sale_nor_a_receipt_to_print():
    payment = Payment.objects.get(pk=make_payment().pk)
    assert payment.status == Payment.Status.UNCONFIRMED
    assert (payment.lines, payment.response_code, payment.authorization_code, payment.decided_by) == ([], "", "", "")
    assert (payment.sale_id, payment.answered_at, payment.decided_at) == (None, None, None)
    assert payment.receipt_pending is False
    assert payment.created_at is not None


def test_a_payment_keeps_the_lines_as_the_page_showed_them():
    lines = [{"line_id": str(uuid.uuid7()), "name": "Croquetas", "quantity": "2", "amount": 1500}]
    assert Payment.objects.get(pk=make_payment(lines=lines).pk).lines == lines


def test_two_payments_never_share_an_order_number():
    make_payment("261200000001")
    make_payment("261200000002")
    with pytest.raises(IntegrityError), atomic():
        make_payment("261200000001")


def test_the_same_check_can_be_tried_again_with_another_order_number():
    first = make_payment("261200000001")
    second = make_payment("261200000002", order_id=first.order_id)
    assert list(Payment.objects.filter(order_id=first.order_id)) == [second, first]


def test_the_same_refund_of_sales_is_given_back_once():
    payment, refund_of_sales = make_payment(), uuid.uuid7()
    make_refund(payment, sale_refund_id=refund_of_sales)
    with pytest.raises(IntegrityError), atomic():
        make_refund(payment, sale_refund_id=refund_of_sales)


def test_a_payment_charged_to_nobody_or_voided_goes_back_without_a_refund_of_sales():
    make_refund(make_payment("261200000001"), reason=Refund.Reason.REJECTED)
    make_refund(make_payment("261200000002"), reason=Refund.Reason.VOIDED)
    assert Refund.objects.filter(sale_refund_id=None).count() == 2


def test_a_refund_starts_pending_and_unanswered():
    refund = Refund.objects.get(pk=make_refund(make_payment()).pk)
    assert refund.status == Refund.Status.PENDING
    assert (refund.response_code, refund.resolved_by) == ("", "")
    assert (refund.sale_refund_id, refund.sent_at, refund.resolved_at) == (None, None, None)
    assert refund.created_at is not None


@pytest.mark.parametrize("make", [make_payment, lambda **more: make_refund(make_payment(), **more)], ids=["payment", "refund"])
def test_an_amount_is_never_negative(make):
    with pytest.raises(IntegrityError), atomic():
        make(amount=-1)


def test_a_payment_with_money_given_back_is_not_deleted():
    payment = make_payment()
    make_refund(payment)
    with pytest.raises(ProtectedError):
        payment.delete()


def test_the_last_payment_and_the_last_refund_come_first():
    payments = [make_payment("261200000001"), make_payment("261200000002")]
    refunds = [make_refund(payments[0]), make_refund(payments[0])]
    assert list(Payment.objects.all()) == payments[::-1]
    assert list(payments[0].refunds.all()) == refunds[::-1]


def test_the_key_is_in_no_text_a_row_says_of_itself():
    settings = Settings.objects.create(key_token="gAAAA-sealed")
    assert "gAAAA-sealed" not in f"{settings} {settings!r}"


def test_each_business_has_its_own_settings_counter_payments_and_refunds(hub_b):
    Settings.objects.create(merchant_code="999008881")
    OrderCounter.objects.create(last=7)
    refund_of_sales = uuid.uuid7()
    make_refund(make_payment("261200000001"), sale_refund_id=refund_of_sales)
    with use_hub(hub_b):
        assert [model.objects.count() for model in COLUMNS] == [0, 0, 0, 0]
        # Another business numbers from 1 too, and may have its own row of each.
        Settings.objects.create(merchant_code="000000002")
        OrderCounter.objects.create(last=1)
        make_refund(make_payment("261200000001"), sale_refund_id=refund_of_sales)
        assert [model.objects.count() for model in COLUMNS] == [1, 1, 1, 1]
    assert Settings.objects.get().merchant_code == "999008881"
    assert OrderCounter.objects.get().last == 7
    assert [Payment.objects.count(), Refund.objects.count()] == [1, 1]
