"""``sale.checkout.steps``: the steps the apps on in a business add to its charge, which the charge sheet mounts between
the amount and the tenders without knowing those apps (SALE-F39), and only those the business asks for (Tips asks for
its tip only with «Ask for a tip at the charge»). The reference app stands for one that declares a step, as Tips does
with its tip: one asked while it has an item open."""

import logging

import pytest
from django.apps import apps
from live.context import OperationContext
from live.errors import PermissionDenied
from live.meta import CheckoutStep, SetupCheck

from apps.demo.models import Item
from apps.sale.tests.conftest import DECLARED_STEP, HUB_DB, A, B, ctx_for, run
from base import activation
from base.tenancy.context import use_hub

pytestmark = HUB_DB


def steps(ctx: OperationContext | None = None) -> list[dict]:
    return run("sale.checkout.steps", {}, ctx).model_dump()["steps"]


def declare(monkeypatch, *declared: CheckoutStep) -> None:
    monkeypatch.setattr(apps.get_app_config("demo"), "checkout", list(declared))


def asked_while_open(operation: str = "demo.item.open_count", field: str = "count") -> CheckoutStep:
    """The reference app's step, asked while the first row of ``operation`` has ``field``: while it has an item open."""
    return CheckoutStep(key="tip", component="TipStep", operation=operation, asked_when=[SetupCheck(field=field, truthy=True)])


def test_the_charge_has_no_step_while_no_app_on_adds_one():
    assert steps() == []


def test_the_step_an_app_on_declares_names_its_app_and_the_component_that_paints_it(a_step_at_the_charge):
    assert steps() == [DECLARED_STEP]


def test_the_steps_of_an_app_come_in_the_order_it_declares_them(monkeypatch):
    declare(monkeypatch, CheckoutStep(key="tip", component="TipStep"), CheckoutStep(key="round_up", component="RoundUp"))
    assert [step["key"] for step in steps()] == ["demo.tip", "demo.round_up"]


def test_an_app_turned_off_takes_its_step_away(a_step_at_the_charge, monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"demo"}))
    assert steps() == []


def test_a_step_shows_only_to_whoever_has_its_permission(monkeypatch):
    declare(monkeypatch, CheckoutStep(key="tip", component="TipStep", permission="demo.manage"))
    assert steps(ctx_for("hub_admin")) == [DECLARED_STEP]
    assert steps(ctx_for("hub_employee")) == []


def test_only_whoever_charges_reads_the_steps_of_the_charge():
    with pytest.raises(PermissionDenied):
        steps(OperationContext(scope=A, actor="viewer", permissions=frozenset({"sale.view_sale"})))


def test_each_business_has_the_steps_of_its_own_apps(a_step_at_the_charge, monkeypatch, hub_b):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"demo"}) if scope == B else frozenset())
    assert steps() == [DECLARED_STEP]
    with use_hub(hub_b):
        assert steps(ctx_for(scope=B)) == []


def test_a_step_the_business_does_not_ask_for_never_comes_to_the_charge(monkeypatch):
    declare(monkeypatch, asked_while_open())
    assert steps() == []


def test_a_step_comes_to_the_charge_once_the_business_asks_for_it(monkeypatch):
    declare(monkeypatch, asked_while_open())
    Item.objects.create(name="Open")
    assert steps() == [DECLARED_STEP]


def test_what_the_business_asks_for_is_the_same_for_whoever_charges(monkeypatch):
    """The query is read as the business: an employee who may not read the reference app's figures gets the step where
    the business asks for it, and only there, as everyone else."""
    declare(monkeypatch, asked_while_open("demo.item.stats", "open"))
    assert steps(ctx_for("hub_employee")) == []
    Item.objects.create(name="Open")
    assert steps(ctx_for("hub_employee")) == [DECLARED_STEP]


def test_a_step_whose_query_fails_stays_at_the_charge_and_is_logged(monkeypatch, caplog):
    """Its own component says what it can: the charge never loses it on a failed read."""
    declare(monkeypatch, asked_while_open())

    def broken(*args, **kwargs):
        raise RuntimeError("no answer")

    monkeypatch.setattr("apps.sale.queries.checkout_steps.run_hook", broken)
    with caplog.at_level(logging.WARNING):
        assert steps() == [DECLARED_STEP]
    assert "demo.tip" in caplog.text


def test_each_business_asks_for_its_own_steps(monkeypatch, hub_b):
    declare(monkeypatch, asked_while_open())
    Item.objects.create(name="Open")
    assert steps() == [DECLARED_STEP]
    with use_hub(hub_b):
        assert steps(ctx_for(scope=B)) == []


@pytest.fixture
def coffee_sale(product):
    """A 1.50 € coffee charged in cash."""
    product("Coffee", "COF", 150, "product.generic")
    return run("sale.sale.complete", {"idempotency_key": "returned-0001", "lines": [{"product": "COF"}], "payments": [{"method": "cash"}]})


def also_returned(sale, ctx: OperationContext | None = None) -> list[dict]:
    """What the refund window says goes back with ``sale`` when it is refunded whole, besides its money."""
    return run("sale.refund.options", {"sale_id": str(sale.id)}, ctx).model_dump()["also_returned"]


def returning(monkeypatch, answer: dict | None) -> list[tuple]:
    """The reference app's step says what goes back with a sale by a query of its own, which answers ``answer``; each call
    is kept as (operation, params, who asked)."""
    declare(monkeypatch, CheckoutStep(key="tip", component="TipStep", returned="demo.item.open_count"))
    calls = []

    def hook(ctx, operation, params):
        calls.append((operation, dict(params), ctx.actor))
        return answer

    monkeypatch.setattr("apps.sale.queries.checkout_steps.run_hook", hook)
    return calls


def test_nothing_else_goes_back_with_a_sale_while_no_step_says_what(coffee_sale, a_step_at_the_charge):
    assert also_returned(coffee_sale) == []


def test_what_a_step_keeps_with_a_sale_goes_back_with_it_as_its_query_says(coffee_sale, monkeypatch):
    calls = returning(monkeypatch, {"amount": 50, "label": "Tip"})
    assert also_returned(coffee_sale) == [{"app": "demo", "label": "Tip", "amount": 50}]
    assert [call[:2] for call in calls] == [("demo.item.open_count", {"sale_id": str(coffee_sale.id)})]


def test_what_goes_back_is_read_as_the_business_whoever_refunds(coffee_sale, monkeypatch):
    """An employee who may read the sale but not the other app's figures is told the same."""
    calls = returning(monkeypatch, {"amount": 50, "label": "Tip"})
    assert also_returned(coffee_sale, ctx_for("hub_employee")) == [{"app": "demo", "label": "Tip", "amount": 50}]
    assert calls[0][2] != ctx_for("hub_employee").actor


@pytest.mark.parametrize("answer", [{"amount": 0, "label": "Tip"}, None, {"count": 0}])
def test_a_step_with_nothing_to_give_back_adds_nothing(coffee_sale, monkeypatch, answer):
    returning(monkeypatch, answer)
    assert also_returned(coffee_sale) == []


def test_a_step_whose_answer_is_no_amount_adds_nothing(coffee_sale, monkeypatch):
    declare(monkeypatch, CheckoutStep(key="tip", component="TipStep", returned="demo.item.open_count"))
    Item.objects.create(name="Open")
    assert also_returned(coffee_sale) == []


def test_an_app_turned_off_gives_nothing_back_with_the_sale(coffee_sale, monkeypatch):
    returning(monkeypatch, {"amount": 50, "label": "Tip"})
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"demo"}))
    assert also_returned(coffee_sale) == []


def test_a_step_whose_query_fails_adds_nothing_and_is_logged(coffee_sale, monkeypatch, caplog):
    """The refund still opens: a failed read of another app never keeps the money of a sale from going back."""
    declare(monkeypatch, CheckoutStep(key="tip", component="TipStep", returned="demo.item.open_count"))

    def broken(*args, **kwargs):
        raise RuntimeError("no answer")

    monkeypatch.setattr("apps.sale.queries.checkout_steps.run_hook", broken)
    with caplog.at_level(logging.WARNING):
        assert also_returned(coffee_sale) == []
    assert "demo.tip" in caplog.text
