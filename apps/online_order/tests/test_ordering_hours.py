"""«Order only within opening hours» (ONLINE_ORDER-F07): with it on, the table's page still shows the menu outside the
hours of Schedules, but says ordering is closed and the send saves nothing; within them, or with it off, ordering works
as always. The hours are Schedules' own answer, read without any right in Schedules."""

import pytest
from live.errors import Conflict

from apps.online_order.models import Order

from .conftest import HUB_DB, ctx_for, dish, run, send, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def week(open_all_day: bool) -> None:
    """Every day of the business's usual week open 24 hours, or closed."""
    intervals = [{"open_time": "00:00", "close_time": "00:00"}] if open_all_day else []
    for weekday in range(7):
        run(
            "schedule.week.set_day",
            {"weekday": weekday, "is_closed": not open_all_day, "intervals": intervals},
            ctx_for("hub_owner"),
        )


def only_when_open(on: bool = True) -> None:
    run("online_order.settings.update", {"only_when_open": on})


def ordering_open(code: str) -> bool:
    return run("online_order.public.menu", {"code": code}, visitor()).ordering_open


def test_outside_the_hours_the_menu_shows_but_says_ordering_is_closed_and_nothing_is_sent(table_code, dishes):
    week(open_all_day=False)
    only_when_open()
    menu = run("online_order.public.menu", {"code": table_code}, visitor())
    assert (menu.ordering_open, [group.name for group in menu.groups]) == (False, ["Starters", "Drinks"])
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]))
    assert refused.value.code == "online_order.closed"
    assert Order.objects.count() == 0


def test_within_the_hours_ordering_works_as_always(table_code, dishes):
    week(open_all_day=True)
    only_when_open()
    assert ordering_open(table_code) is True
    assert send(table_code, dish(dishes["cola"])).status == "pending"


def test_with_it_off_the_hours_do_not_matter(table_code, dishes):
    week(open_all_day=False)
    assert ordering_open(table_code) is True
    assert send(table_code, dish(dishes["cola"])).status == "pending"
