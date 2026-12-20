"""The rules of the split (TIP-F08, TIP-F09): the roles of a pool with their points, how its people share it and its
tip-outs to other roles; created, changed and deleted by whoever manages tips, each with its event."""

from decimal import Decimal

import pytest
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.outbox import OutboxEvent
from pydantic import ValidationError

from apps.tip.models import Rule, RuleRole, RuleTipOut
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, run

pytestmark = HUB_DB


@pytest.fixture
def roles():
    return {name: run("staff.role.create", {"name": name}) for name in ("Waiter", "Bar", "Kitchen")}


def create(ctx=None, **data):
    return run("tip.rule.create", {"name": "Floor pool", **data}, ctx)


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("created_at", "id")]


def test_a_rule_pools_its_roles_with_their_points_and_shares_by_hours_unless_said(roles):
    rule = create(roles=[{"role_id": str(roles["Waiter"].id), "points": "1"}, {"role": "kitchen", "points": "0.5"}])
    assert (rule.name, rule.split_by) == ("Floor pool", "hours")
    assert [(line.role_id, line.role_name, line.points) for line in rule.roles] == [
        (roles["Kitchen"].id, "Kitchen", Decimal("0.5")),
        (roles["Waiter"].id, "Waiter", Decimal("1")),
    ]
    assert rule.tip_outs == []
    assert events("tip.rule.created") == [{"rule_id": str(rule.id), "name": "Floor pool"}]


def test_a_rule_gives_a_percentage_of_a_role_s_sales_or_tips_to_another_role(roles):
    rule = create(
        split_by="equal",
        tip_outs=[
            {"from_role": "Waiter", "to_role": "Kitchen", "percent": "2"},
            {"from_role_id": str(roles["Waiter"].id), "to_role_id": str(roles["Bar"].id), "percent": "10", "base": "tips"},
        ],
    )
    assert rule.split_by == "equal"
    assert [(out.from_role_name, out.to_role_name, out.percent, out.base) for out in rule.tip_outs] == [
        ("Waiter", "Bar", Decimal("10"), "tips"),
        ("Waiter", "Kitchen", Decimal("2"), "sales"),
    ]


def test_the_policy_lists_every_rule_by_its_name(roles):
    create(name="Kitchen tip-out", tip_outs=[{"from_role": "Waiter", "to_role": "Kitchen", "percent": "2"}])
    create(name="Bar pool", roles=[{"role": "Bar"}])
    policy = run("tip.policy.get", {})
    assert [(rule.name, [line.points for line in rule.roles]) for rule in policy.rules] == [
        ("Bar pool", [Decimal("1")]),
        ("Kitchen tip-out", []),
    ]


def test_a_rule_is_read_by_its_id_or_its_name(roles):
    rule = create(roles=[{"role": "Waiter"}])
    assert run("tip.rule.get", {"id": str(rule.id)}).name == "Floor pool"
    assert run("tip.rule.get", {"rule": "FLOOR pool"}).id == rule.id
    with pytest.raises(NotFound) as missing:
        run("tip.rule.get", {"rule": "Bar pool"})
    assert missing.value.code == "tip.rule_not_found"


def test_a_role_is_in_one_pool_only(roles):
    create(roles=[{"role": "Waiter"}])
    with pytest.raises(Conflict) as refused:
        create(name="Bar pool", roles=[{"role": "Bar"}, {"role": "Waiter"}])
    assert (refused.value.code, str(refused.value)) == ("tip.role_in_a_pool", "That role is already in a pool.")
    with pytest.raises(Conflict) as twice:
        create(name="Bar pool", roles=[{"role": "Bar"}, {"role_id": str(roles["Bar"].id)}])
    assert twice.value.code == "tip.role_in_a_pool"
    assert Rule.objects.count() == 1


def test_a_role_already_in_a_pool_is_refused_on_its_own_line_so_choosing_another_role_takes_the_reason_away(roles):
    in_a_pool = {"roles.1.role_id": "That role is already in a pool."}
    rule = create(roles=[{"role": "Waiter"}])
    with pytest.raises(Conflict) as in_another_rule:
        create(name="Bar pool", roles=[{"role": "Bar"}, {"role": "Waiter"}])
    with pytest.raises(Conflict) as twice:
        create(name="Bar pool", roles=[{"role": "Bar"}, {"role_id": str(roles["Bar"].id)}, {"role": "Kitchen"}])
    with pytest.raises(Conflict) as edited:
        run("tip.rule.update", {"id": str(rule.id), "roles": [{"role": "Waiter"}, {"role": "Waiter"}, {"role": "Kitchen"}]})
    assert [refused.value.fields for refused in (in_another_rule, twice, edited)] == [in_a_pool] * 3
    create(name="Bar pool", roles=[{"role": "Bar"}])
    with pytest.raises(Conflict) as edited_into_another:
        run("tip.rule.update", {"id": str(rule.id), "roles": [{"role": "Kitchen"}, {"role": "Bar"}]})
    assert edited_into_another.value.fields == in_a_pool


def test_a_pool_needs_some_role_with_points_and_a_rule_needs_a_pool_or_a_tip_out(roles):
    with pytest.raises(ValidationError) as pointless:
        create(roles=[{"role": "Waiter", "points": "0"}])
    assert "Some role of the pool has to have points." in str(pointless.value)
    with pytest.raises(ValidationError) as empty:
        create()
    assert "Choose the roles of the pool or add a tip-out to another role." in str(empty.value)


def test_a_tip_out_goes_to_another_role_and_gives_more_than_nothing_and_at_most_all(roles):
    with pytest.raises(InvalidPayload) as same:
        create(tip_outs=[{"from_role": "Waiter", "to_role_id": str(roles["Waiter"].id), "percent": "2"}])
    assert same.value.fields == {"tip_outs": "A role cannot give and receive in the same tip-out."}
    for percent in ("0", "-1", "100.01"):
        with pytest.raises(ValidationError) as wrong:
            create(tip_outs=[{"from_role": "Waiter", "to_role": "Kitchen", "percent": percent}])
        assert [error["loc"] for error in wrong.value.errors()] == [("tip_outs", 0, "percent")], percent
    assert RuleTipOut.objects.count() == 0


def test_a_retired_or_unknown_role_is_refused_by_staff_s_own_words(roles):
    run("staff.role.update", {"id": str(roles["Bar"].id), "is_active": False})
    for named in ({"role": "Bar"}, {"role": "Dishwasher"}):
        with pytest.raises(InvalidPayload) as refused:
            create(roles=[named])
        assert "That role is not available" in str(refused.value)


def test_two_rules_never_share_a_name(roles):
    create(roles=[{"role": "Waiter"}])
    with pytest.raises(Conflict) as taken:
        create(name="floor POOL", roles=[{"role": "Bar"}])
    assert (taken.value.code, str(taken.value)) == ("tip.rule_name_taken", "There is already a rule with that name.")
    assert taken.value.fields == {"name": "There is already a rule with that name."}


def test_a_rule_changes_its_name_its_split_and_its_roles_or_tip_outs_whole(roles):
    rule = create(roles=[{"role": "Waiter"}, {"role": "Bar"}])
    changed = run(
        "tip.rule.update",
        {"rule": "Floor pool", "name": "Everyone", "split_by": "equal", "roles": [{"role": "Kitchen", "points": "2"}]},
    )
    assert (changed.id, changed.name, changed.split_by) == (rule.id, "Everyone", "equal")
    assert [(line.role_name, line.points) for line in changed.roles] == [("Kitchen", Decimal("2"))]
    kept = run("tip.rule.update", {"id": str(rule.id), "tip_outs": [{"from_role": "Waiter", "to_role": "Bar", "percent": "1"}]})
    assert [line.role_name for line in kept.roles] == ["Kitchen"]
    assert [out.to_role_name for out in kept.tip_outs] == ["Bar"]
    assert create(name="Waiters", roles=[{"role": "Waiter"}]).roles[0].role_name == "Waiter"
    assert [event["name"] for event in events("tip.rule.updated")] == ["Everyone", "Everyone"]


def test_a_change_that_would_leave_the_rule_with_nothing_or_a_role_in_two_pools_is_refused(roles):
    create(name="Bar pool", roles=[{"role": "Bar"}])
    rule = create(roles=[{"role": "Waiter"}])
    with pytest.raises(InvalidPayload):
        run("tip.rule.update", {"id": str(rule.id), "roles": []})
    with pytest.raises(Conflict) as refused:
        run("tip.rule.update", {"id": str(rule.id), "roles": [{"role": "Bar"}]})
    assert refused.value.code == "tip.role_in_a_pool"
    assert [line.role.name for line in RuleRole.objects.filter(rule_id=rule.id)] == ["Waiter"]
    with pytest.raises(ValidationError):
        run("tip.rule.update", {"id": str(rule.id)})


def test_a_rule_is_deleted_with_its_roles_and_tip_outs(roles):
    rule = create(roles=[{"role": "Waiter"}], tip_outs=[{"from_role": "Waiter", "to_role": "Kitchen", "percent": "2"}])
    deleted = run("tip.rule.delete", {"rule": "Floor pool"})
    assert deleted.id == rule.id
    assert (Rule.objects.count(), RuleRole.objects.count(), RuleTipOut.objects.count()) == (0, 0, 0)
    assert events("tip.rule.deleted") == [{"rule_id": str(rule.id), "name": "Floor pool"}]
    with pytest.raises(NotFound):
        run("tip.rule.delete", {"id": str(rule.id)})


def test_only_whoever_manages_tips_reads_and_changes_the_split(roles):
    employee = ctx_for("hub_employee")
    with pytest.raises(PermissionDenied):
        create(employee, roles=[{"role": "Waiter"}])
    with pytest.raises(PermissionDenied):
        run("tip.policy.get", {}, employee)
    manager = ctx_for("hub_manager")
    rule = create(manager, roles=[{"role": "Waiter"}])
    assert [found.id for found in run("tip.policy.get", {}, manager).rules] == [rule.id]


def test_a_business_never_reads_the_rules_of_another(roles, hub_b):
    create(roles=[{"role": "Waiter"}])
    with use_hub(hub_b):
        in_b = ctx_for(scope=B)
        assert run("tip.policy.get", {}, in_b).rules == []
        run("staff.role.create", {"name": "Waiter"}, in_b)
        assert run("tip.rule.create", {"name": "Floor pool", "roles": [{"role": "Waiter"}]}, in_b).name == "Floor pool"
    assert len(run("tip.policy.get", {}).rules) == 1
