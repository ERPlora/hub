"""Another device changes the customer of an open check while its charge is open: it counts as any other change of the
check, so the charge that screen sends is refused, nothing is charged, and the next one is whole for the new customer."""

from dataclasses import replace

import pytest
from django.utils import translation
from live.errors import Conflict
from live.models import OutboxEvent

from apps.sale.models.orders import Order
from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB


@pytest.fixture
def coffee(product):
    return product("Coffee", "COF", 180, "product.generic")


@pytest.fixture
def lucia(customer):
    return customer("Lucía Ferrer", phone="600111222")


@pytest.fixture
def mateo(customer):
    return customer("Mateo Gil", phone="600333444")


def link(order, card, **more):
    return run("customer.order.link", {"order_id": str(order.id), "customer_id": str(card.id) if card else None}, **more)


def open_check(card=None, *lines):
    order = run("sale.order.open", {"lines": list(lines) or [{"product": "COF", "quantity": "2"}]})
    if card is not None:
        link(order, card)
    return order


def shown(order) -> int:
    """The version of the check the charge sheet paints."""
    return run("sale.checkout.preview", {"order_id": str(order.id)}).order_version


def charge(order, version, card=None, key="changed-charge-01", **more):
    named = {"customer_id": str(card.id), "customer_name": card.name} if card else {}
    data = {"idempotency_key": key, "order_id": str(order.id), "order_version": version, **named, **more}
    return run("sale.sale.complete", data)


def assert_refused(order, version, card):
    with pytest.raises(Conflict) as refused:
        charge(order, version, card)
    assert refused.value.code == "sale.order_changed"
    assert not Sale.objects.exists()
    assert Order.objects.get(pk=order.id).status == Order.Status.OPEN


def test_another_customer_put_on_the_check_refuses_the_charge_and_the_next_one_is_whole_for_her(coffee, lucia, mateo):
    order = open_check(lucia)
    version = shown(order)
    link(order, mateo)
    assert_refused(order, version, lucia)
    sale = charge(order, shown(order), mateo, key="changed-charge-02")
    assert (sale.customer_id, sale.customer_name) == (mateo.id, "Mateo Gil")


@pytest.mark.parametrize(("language", "words"), [("en", "its customer was changed"), ("es", "se cambió su cliente")])
def test_the_refusal_names_the_customer_among_what_may_have_changed(coffee, lucia, mateo, language, words):
    order = open_check(lucia)
    version = shown(order)
    link(order, mateo)
    with translation.override(language), pytest.raises(Conflict) as refused:
        charge(order, version, lucia)
    assert words in str(refused.value)


def test_an_invoice_is_not_issued_to_the_customer_the_check_had_before(coffee, lucia, mateo):
    order = open_check(lucia)
    version = shown(order)
    link(order, mateo)
    recipient = {"customer_tax_id": "B12345674", "customer_address": "Calle Mayor 1, 28001 Madrid"}
    with pytest.raises(Conflict) as refused:
        charge(order, version, lucia, document_type="invoice", **recipient)
    assert refused.value.code == "sale.order_changed"
    assert not Sale.objects.exists()
    assert not OutboxEvent.objects.filter(name="invoice.invoice.issued").exists()


def test_a_customer_put_on_a_check_that_had_none_refuses_the_charge(coffee, mateo):
    order = open_check()
    version = shown(order)
    link(order, mateo)
    assert_refused(order, version, None)


def test_the_customer_taken_off_the_check_refuses_the_charge(coffee, lucia):
    order = open_check(lucia)
    version = shown(order)
    link(order, None)
    assert_refused(order, version, lucia)


def test_an_employee_who_changes_the_customer_changes_the_check_too(coffee, lucia, mateo):
    order = open_check(lucia)
    version = shown(order)
    link(order, mateo, ctx=ctx_for("hub_employee"))
    assert_refused(order, version, lucia)


def test_whoever_changes_the_customer_without_rights_in_sales_changes_the_check_too(coffee, lucia, mateo):
    order = open_check(lucia)
    version = shown(order)
    link(order, mateo, ctx=replace(ctx_for(), permissions=frozenset({"customer.view", "customer.manage"})))
    assert_refused(order, version, lucia)


def test_the_change_is_told_so_every_open_screen_reads_the_check_again(coffee, lucia, mateo):
    order = open_check(lucia)
    told = OutboxEvent.objects.filter(name="sale.order.changed", payload__order_id=str(order.id))
    before = told.count()
    link(order, mateo)
    assert told.count() == before + 1


def test_the_same_customer_put_again_leaves_the_charge_as_it_was(coffee, lucia):
    order = open_check(lucia)
    version = shown(order)
    link(order, lucia)
    assert shown(order) == version
    assert charge(order, version, lucia).customer_id == lucia.id


def test_the_charge_may_name_a_customer_the_check_is_not_linked_to(coffee, lucia):
    order = open_check()
    assert charge(order, shown(order), lucia).customer_id == lucia.id


def test_the_retry_of_a_charge_already_made_answers_its_sale_whoever_the_check_is_for_now(coffee, lucia, mateo):
    order = open_check(lucia, {"product": "COF"}, {"product": "COF"})
    part = {"line_ids": [str(run("sale.order.get", {"order_id": str(order.id)}).lines[0].id)]}
    version = shown(order)
    sale = charge(order, version, lucia, **part)
    link(order, mateo)
    again = charge(order, version, lucia, **part)
    assert (again.id, again.already, again.customer_id) == (sale.id, True, lucia.id)
    assert Sale.objects.count() == 1


def test_a_check_already_charged_does_not_change_with_its_customer(coffee, lucia, mateo):
    order = open_check(lucia)
    charge(order, shown(order), lucia)
    version = Order.objects.get(pk=order.id).version
    link(order, mateo)
    assert Order.objects.get(pk=order.id).version == version
