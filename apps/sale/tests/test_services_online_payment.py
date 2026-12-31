"""The method online payments are charged with: the till does not offer it, so nobody charges with it nor gives another
charge back through it, and only a context that adds the permission of an online charge takes it, by its id."""

import dataclasses
import json
from uuid import uuid7

import pytest
from django.test import Client
from django.utils import translation
from live.context import OperationContext
from live.errors import Conflict, PermissionDenied
from live.meta import declared_permissions
from live.models import OutboxEvent
from live.operations import INTERNAL, get, registry

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.refunds import Refund
from apps.sale.models.sales import Sale
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT, find_method
from apps.sale.tests.conftest import HOST, HUB_DB, A, B, ctx_for, run
from base import assistant
from base.models import Membership
from base.permissions import permissions_of_role
from base.tenancy.context import use_hub

pytestmark = HUB_DB

ENSURE = "sale.payment_method.ensure_online"
NOT_AVAILABLE = "sale.payment_method_not_available"
#: Every way a person, an API key or the assistant may name a method.
NAMES = ("Online payment", "online payment", "Pago online", "pago  ONLINE")


def charging_online(ctx: OperationContext | None = None) -> OperationContext:
    """The context of an app that charges online: its caller's, with the permission it adds for that charge."""
    ctx = ctx or ctx_for()
    return dataclasses.replace(ctx, permissions=ctx.permissions | {TAKE_ONLINE_PAYMENT})


@pytest.fixture
def online() -> str:
    """The id of the business's «Online payment»."""
    return str(run(ENSURE, {}, charging_online()).id)


@pytest.fixture
def coffee(product):
    return product()


def sell(payment: dict, ctx: OperationContext | None = None, key: str = "online-charge-01"):
    """A 1.50 € coffee charged with ``payment``."""
    return run("sale.sale.complete", {"idempotency_key": key, "lines": [{"product": "COF"}], "payments": [payment]}, ctx)


def give_back(sale, amount: int = 150, to: str | None = None, payment: int = 0):
    allocation = {"payment_id": str(sale.payments[payment].id), "amount": amount}
    if to is not None:
        allocation["to_method_id"] = to
    return run("sale.sale.refund", {"sale_id": str(sale.id), "reason": "cold", "allocations": [allocation]})


def refused(call, code: str) -> None:
    with pytest.raises(Conflict) as refusal:
        call()
    assert refusal.value.code == code


# ── The method ──────────────────────────────────────────────────────────────────────────────────


def test_it_is_made_once_active_of_type_other_and_not_offered_at_the_till(online):
    made = PaymentMethod.objects.get(pk=online)
    assert (made.name, made.type, made.is_system) == ("Online payment", "other", True)
    assert (made.is_active, made.available_in_pos) == (True, False)
    assert str(run(ENSURE, {}, charging_online()).id) == online
    assert PaymentMethod.objects.filter(available_in_pos=False).count() == 1


def test_it_is_announced_when_it_is_made_and_never_again(online):
    run(ENSURE, {}, charging_online())
    announced = OutboxEvent.objects.filter(name="sale.payment_method.created")
    assert [event.payload for event in announced] == [{"id": online, "type": "other"}]


def test_one_of_the_business_with_its_name_is_not_taken_for_it():
    own = run("sale.payment_method.create", {"name": "Online payment", "type": "card"})
    made = run(ENSURE, {}, charging_online())
    assert made.id != own.id
    assert PaymentMethod.objects.get(pk=own.id).available_in_pos is True


def test_one_turned_off_is_the_same_one_and_not_another(online):
    PaymentMethod.objects.filter(pk=online).update(is_active=False)
    assert str(run(ENSURE, {}, charging_online()).id) == online


def test_it_reads_in_the_reader_s_language(online):
    method = PaymentMethod.objects.get(pk=online)
    assert method.display_name == "Online payment"
    with translation.override("es"):
        assert method.display_name == "Pago online"


def test_each_business_has_its_own(online, hub_b):
    assert B != A
    with use_hub(hub_b):
        assert not PaymentMethod.objects.filter(available_in_pos=False).exists()
        theirs = run(ENSURE, {}, charging_online(ctx_for(scope=B)))
        assert str(theirs.id) != online
        assert PaymentMethod.objects.filter(available_in_pos=False).count() == 1
    assert PaymentMethod.objects.filter(available_in_pos=False).count() == 1


# ── Who may ─────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("role", [*Membership.Role.values, Membership.SUPPORT])
def test_no_role_of_a_business_charges_online(role):
    held = OperationContext(scope=A, actor="someone", permissions=permissions_of_role(role))
    assert not held.has(TAKE_ONLINE_PAYMENT)
    with pytest.raises(PermissionDenied):
        run(ENSURE, {}, held)
    assert not PaymentMethod.objects.filter(available_in_pos=False).exists()


def test_no_app_declares_the_permission_so_no_role_of_the_business_nor_automation_gets_it():
    assert TAKE_ONLINE_PAYMENT not in declared_permissions()


def test_it_is_no_tool_of_the_assistant_nor_opens_to_api_keys():
    op = get(ENSURE)
    assert (op.ai, op.expose_api) == (INTERNAL, False)


def test_nobody_changes_or_deletes_a_method():
    ops = {name for name in registry if name.startswith("sale.payment_method.")}
    assert ops == {"sale.payment_method.list", "sale.payment_method.find", "sale.payment_method.create", ENSURE}


def test_the_business_cannot_add_another_with_its_name(online):
    refused(
        lambda: run("sale.payment_method.create", {"name": "online payment", "type": "other"}),
        "sale.payment_method_exists",
    )


# ── What the till offers ────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize("search", [None, "online"])
def test_it_is_not_among_the_methods_of_the_charge_sheet(online, language, search):
    page = run("sale.payment_method.list", {"search": search}, ctx_for(language=language))
    assert online not in {str(row.id) for row in page.rows}
    assert page.total == (2 if search is None else 0)


def test_with_every_type_turned_off_the_till_takes_every_method_it_offers_again(online, coffee):
    run("sale.settings.update", {"allow_cash": False, "allow_card": False, "allow_transfer": False})
    assert [(row.name, row.allowed) for row in run("sale.payment_method.list").rows] == [("Cash", True), ("Card", True)]
    assert sell({"method": "card"}).payments[0].method_type == "card"


def test_a_method_added_with_every_type_turned_off_says_it_charges(online):
    run("sale.settings.update", {"allow_cash": False, "allow_card": False, "allow_transfer": False})
    assert run("sale.payment_method.create", {"name": "Wire", "type": "transfer"}).allowed is True


@pytest.mark.parametrize("said", NAMES)
def test_its_name_finds_nothing_whoever_says_it(online, said):
    refused(lambda: find_method(None, said), NOT_AVAILABLE)
    refused(lambda: find_method(None, said, online=True), NOT_AVAILABLE)


def test_its_type_finds_the_business_s_own_and_never_it(online):
    refused(lambda: find_method(None, "other"), NOT_AVAILABLE)
    bizum = run("sale.payment_method.create", {"name": "Bizum", "type": "other"})
    assert find_method(None, "other").pk == bizum.id


# ── Charging ────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("role", ["hub_owner", "hub_admin", "hub_manager", "hub_employee"])
def test_no_person_charges_with_it(online, coffee, role):
    for payment in ({"method_id": online}, *({"method": said} for said in NAMES), {"method": "other"}):
        refused(lambda payment=payment: sell(payment, ctx_for(role)), NOT_AVAILABLE)
    assert not Sale.objects.exists()


def test_the_assistant_does_not_charge_with_it(online, coffee):
    for payment in ({"method_id": online}, {"method": "Pago online"}):
        said = {"idempotency_key": "online-said-01", "lines": [{"product": "COF"}], "payments": [payment]}
        outcome = assistant.tools.run(ctx_for(language="es"), get("sale.sale.complete"), json.dumps(said))
        assert NOT_AVAILABLE in outcome.content
    assert not Sale.objects.exists()


def test_an_api_key_does_not_charge_with_it(online, coffee, client, make_user):
    client.force_login(make_user("boss", role="hub_owner"))
    made = client.post(
        "/api/keys",
        json.dumps({"name": "Shop", "rate_per_minute": 60, "scopes": {"*": ["read", "create", "update", "delete"]}}),
        content_type="application/json",
        HTTP_HOST=HOST,
    )
    assert made.status_code == 200, made.content

    check = run("sale.order.open", {"lines": [{"product": "COF"}]})

    def charge(payment):
        data = {"idempotency_key": "online-key-01", "order_id": str(check.id), "payments": [payment]}
        return Client().post(
            "/api/sale/sales",
            json.dumps(data),
            content_type="application/json",
            HTTP_HOST=HOST,
            HTTP_AUTHORIZATION=f"Bearer {made.json()['token']}",
        )

    for payment in ({"method_id": online}, {"method": "Online payment"}):
        answer = charge(payment)
        assert (answer.status_code, answer.json()["error"]["code"]) == (409, NOT_AVAILABLE)
    assert not Sale.objects.exists()
    assert charge({"method": "card"}).status_code == 201


def test_an_online_charge_takes_it_by_its_id(online, coffee):
    sale = sell({"method_id": online, "reference": "261200000001 / 501602"}, charging_online())
    (payment,) = sale.payments
    assert (str(payment.method_id), payment.method_name, payment.method_type) == (online, "Online payment", "other")
    assert (payment.amount, payment.change, payment.reference) == (150, 0, "261200000001 / 501602")
    read = run("sale.sale.get", {"sale_id": str(sale.id)}, ctx_for(language="es"))
    assert read.payments[0].method_name == "Pago online"


def test_an_online_charge_takes_it_whatever_the_settings_let_charge(online, coffee):
    run("sale.settings.update", {"allow_cash": False, "allow_card": False, "allow_transfer": False})
    assert sell({"method_id": online}, charging_online()).total == 150


def test_an_online_charge_names_it_by_its_id_only(online, coffee):
    for payment in (*({"method": said} for said in NAMES), {"method": "other"}):
        refused(lambda payment=payment: sell(payment, charging_online()), NOT_AVAILABLE)


def test_an_online_charge_still_takes_what_the_till_offers(online, coffee):
    assert sell({"method": "card"}, charging_online()).payments[0].method_type == "card"


def test_turned_off_it_charges_nothing(online, coffee):
    PaymentMethod.objects.filter(pk=online).update(is_active=False)
    refused(lambda: sell({"method_id": online}, charging_online()), NOT_AVAILABLE)


def test_a_method_that_never_was_is_refused_to_an_online_charge_too(coffee):
    refused(lambda: sell({"method_id": str(uuid7())}, charging_online()), NOT_AVAILABLE)


# ── Giving back ─────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("named", [False, True])
def test_what_it_charged_goes_back_through_it(online, coffee, named):
    sale = sell({"method_id": online}, charging_online())
    (tender,) = run("sale.refund.options", {"sale_id": str(sale.id)}).tenders
    assert (tender.refundable, tender.remaining) == (True, 150)
    back = give_back(sale, to=online if named else None)
    (payment,) = Refund.objects.get(pk=back.refund_id).payments.all()
    assert (str(payment.method_id), payment.amount) == (online, 150)


def test_what_it_charged_may_go_back_through_another(online, coffee):
    sale = sell({"method_id": online}, charging_online())
    cash = PaymentMethod.objects.get(type="cash")
    back = give_back(sale, to=str(cash.id))
    assert Refund.objects.get(pk=back.refund_id).payments.get().method_type == "cash"


def test_what_another_method_charged_never_goes_back_through_it(online, coffee):
    sale = sell({"method": "cash"})
    refused(lambda: give_back(sale, to=online), "sale.refund_method_unavailable")
    assert not Refund.objects.exists()


def test_nor_what_another_method_charged_in_the_same_sale(online, coffee):
    tenders = [{"method": "card", "amount": 50}, {"method_id": online, "amount": 100}]
    data = {"idempotency_key": "online-split-01", "lines": [{"product": "COF"}], "payments": tenders}
    sale = run("sale.sale.complete", data, charging_online())
    refused(lambda: give_back(sale, 50, to=online, payment=0), "sale.refund_method_unavailable")
    assert give_back(sale, 100, to=online, payment=1).total == 100


# ── Finding its sales ───────────────────────────────────────────────────────────────────────────


def methods_to_filter_by(search: str | None = None, language: str = "en") -> list[tuple[str, str]]:
    page = run("sale.sale.payment_methods", {"search": search}, ctx_for(language=language))
    return [(row.name, row.display_name) for row in page.rows]


def test_the_sales_are_filtered_by_it_too(online, coffee):
    assert methods_to_filter_by(language="es") == [
        ("Cash", "Efectivo"),
        ("Card", "Tarjeta"),
        ("Online payment", "Pago online"),
    ]
    paid = sell({"method_id": online}, charging_online())
    sell({"method": "card"}, key="by-card-01")
    rows = run("sale.sale.list", {"payment_method_name": "Online payment"}, ctx_for(language="es")).rows
    assert [(row.id, row.payment_method_name) for row in rows] == [(paid.id, "Pago online")]


def test_without_it_the_sales_are_filtered_by_the_methods_of_the_charge_sheet():
    run("sale.payment_method.create", {"name": "Bizum", "type": "other"})
    PaymentMethod.objects.filter(name="Card").update(is_active=False)
    offered = run("sale.payment_method.list").rows
    assert methods_to_filter_by() == [(row.name, row.display_name) for row in offered] == [("Cash", "Cash"), ("Bizum", "Bizum")]


def test_the_filter_searches_the_names_it_shows_and_comes_in_pages(online):
    assert methods_to_filter_by("pago", "es") == [("Online payment", "Pago online")]
    assert methods_to_filter_by("pago") == []
    page = run("sale.sale.payment_methods", {"limit": 1, "offset": 1})
    assert ([row.name for row in page.rows], page.total, page.limit, page.offset) == (["Card"], 3, 1, 1)


def test_the_filter_asks_what_the_list_of_methods_asks():
    op, listed = get("sale.sale.payment_methods"), get("sale.payment_method.list")
    assert (op.kind, op.permission, op.expose_api) == ("query", listed.permission, False)
    assert assistant.tools.is_tool(op)


def test_the_assistant_s_card_names_it_as_the_screen_does(online):
    with translation.override("es"):
        assert run("sale.record.get", {"method_id": online}, ctx_for(language="es")).name == "Pago online"
