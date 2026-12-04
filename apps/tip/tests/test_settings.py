"""The tip settings (TIP-F01): off from the factory, three suggestions per payment method of Sales (3 %, 5 % and 10 % by
default, each a percentage or an amount), which one comes chosen and whether another amount is allowed."""

import dataclasses

import pytest
from live.errors import Conflict, PermissionDenied
from live.models import OutboxEvent

from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT

from .conftest import CARD, HUB_DB, add_tip, charge, coffee, ctx_for, run

pytestmark = HUB_DB

FACTORY = [{"percent": 3, "amount": None}, {"percent": 5, "amount": None}, {"percent": 10, "amount": None}]


def settings(ctx=None):
    return run("tip.settings.get", {}, ctx)


def by_method(read) -> dict[str, list[dict]]:
    return {row.method_name: [s.model_dump() for s in row.suggestions] for row in read.methods}


def card():
    return PaymentMethod.objects.get(type="card", is_active=True)


def test_from_the_factory_tips_are_off_with_3_5_and_10_percent_for_every_active_payment_method():
    read = settings()
    assert (read.enabled, read.allow_custom, read.preselected) == (False, True, 0)
    active = list(PaymentMethod.objects.filter(is_active=True).order_by("sort_order", "name", "id"))
    assert [(row.method_id, row.method_type) for row in read.methods] == [(m.id, m.type) for m in active]
    assert all(suggestions == FACTORY for suggestions in by_method(read).values())


def test_saving_turns_them_on_and_sets_the_suggestions_of_a_method():
    mine = [{"percent": None, "amount": 100}, {"percent": 5, "amount": None}, {"percent": 10, "amount": None}]
    saved = run(
        "tip.settings.update",
        {
            "enabled": True,
            "allow_custom": False,
            "preselected": 2,
            "methods": [{"method_id": str(card().id), "suggestions": mine}],
        },
    )
    assert (saved.enabled, saved.allow_custom, saved.preselected) == (True, False, 2)
    assert by_method(saved)["Card"] == mine
    assert by_method(saved)["Cash"] == FACTORY
    assert settings() == saved
    event = OutboxEvent.objects.get(name="tip.settings.updated")
    assert event.payload == {"changed": ["allow_custom", "enabled", "methods", "preselected"]}


def test_saving_the_same_records_nothing():
    run("tip.settings.update", {"enabled": False, "methods": [{"method_id": str(card().id), "suggestions": FACTORY}]})
    assert not OutboxEvent.objects.filter(name="tip.settings.updated").exists()


def test_a_method_left_out_keeps_its_suggestions():
    mine = [{"percent": None, "amount": 100}, {"percent": None, "amount": 200}, {"percent": None, "amount": 500}]
    run("tip.settings.update", {"methods": [{"method_id": str(card().id), "suggestions": mine}]})
    run("tip.settings.update", {"enabled": True})
    assert by_method(settings())["Card"] == mine


def test_a_payment_method_that_is_not_available_is_refused():
    with pytest.raises(Conflict) as refused:
        run(
            "tip.settings.update",
            {"methods": [{"method_id": "0190f0f0-0000-7000-8000-000000000000", "suggestions": FACTORY}]},
        )
    assert refused.value.code == "sale.payment_method_not_available"


def test_everyone_reads_them_and_only_the_owner_and_the_admin_change_them():
    assert settings(ctx_for("hub_employee")).enabled is False
    for role in ("hub_manager", "hub_employee"):
        with pytest.raises(PermissionDenied):
            run("tip.settings.update", {"enabled": True}, ctx_for(role))
    assert run("tip.settings.update", {"enabled": True}, ctx_for("hub_owner")).enabled is True


def test_a_method_the_till_does_not_offer_has_no_suggestions_and_takes_no_tip_from_a_person(coffee):
    before = settings()
    ctx = ctx_for()
    charging_online = dataclasses.replace(ctx, permissions=ctx.permissions | {TAKE_ONLINE_PAYMENT})
    online = run("sale.payment_method.ensure_online", {}, charging_online)
    assert settings() == before
    three = [{"percent": value, "amount": None} for value in (1, 2, 4)]
    with pytest.raises(Conflict) as refusal:
        run("tip.settings.update", {"methods": [{"method_id": str(online.id), "suggestions": three}]})
    assert refusal.value.code == "sale.payment_method_not_available"
    sale = str(charge(payments=CARD).id)
    for said in ({"method": "Online payment"}, {"method": None, "method_id": str(online.id)}):
        with pytest.raises(Conflict) as refusal:
            add_tip(**said, sale_id=sale)
        assert refusal.value.code == "sale.payment_method_not_available"
