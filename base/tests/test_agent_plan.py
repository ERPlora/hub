"""Whether a business has the agent and how many replies a month, from the photo erplora.com keeps on its row."""

import pytest

from base.agent_plan import agent_plan
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from control.models.hubs import Hub

__all__ = ["in_business_a"]


def photo(**fields) -> None:
    assert Hub.objects.filter(slug=A.key).update(**fields) == 1


@HUB_DB
def test_the_plan_s_monthly_replies_are_the_photo_s():
    photo(state={"plan": {"slug": "starter", "agent_replies_per_month": 1000}})
    plan = agent_plan(A)
    assert (plan.included, plan.replies_per_month, plan.missing) == (True, 1000, None)


@HUB_DB
@pytest.mark.parametrize(
    "state",
    [
        pytest.param({"plan": {"slug": "free", "agent_replies_per_month": 0}}, id="a plan without it"),
        pytest.param({"plan": {"slug": "starter"}}, id="a photo from before it existed"),
        pytest.param({"plan": {"slug": "starter", "agent_replies_per_month": "1000"}}, id="no count"),
        pytest.param({"plan": {"slug": "starter", "agent_replies_per_month": True}}, id="no number"),
        pytest.param({"plan": None}, id="no plan"),
        pytest.param({}, id="no photo"),
    ],
)
def test_without_replies_in_the_plan_there_is_no_agent(state):
    photo(state=state)
    plan = agent_plan(A)
    assert (plan.included, plan.replies_per_month, plan.missing) == (False, 0, "plan")


@HUB_DB
def test_a_demo_has_no_agent_whatever_its_photo_says():
    photo(is_demo=True, state={"plan": {"agent_replies_per_month": 1000}})
    plan = agent_plan(A)
    assert (plan.included, plan.replies_per_month, plan.missing) == (False, 0, "demo")


@HUB_DB
def test_erplora_s_own_business_has_it_without_a_plan_and_its_figure_stays_on_erplora_com():
    photo(is_platform=True, state={})
    plan = agent_plan(A)
    assert (plan.included, plan.replies_per_month, plan.missing) == (True, None, None)


@HUB_DB
def test_a_host_that_is_no_business_has_no_agent():
    from live.context import Scope

    assert agent_plan(Scope("host", "nobody-here")).included is False
