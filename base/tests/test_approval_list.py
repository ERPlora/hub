"""Employees › Approvals reads the whole record a page at a time: the database sorts, filters and counts it. It is a
list like any other, so its table downloads it whole, and its CSV is the record's own export."""

import datetime as dt

from base import list_reading
from base.queries import list_export
from base.tenancy.tests.business import HUB_DB
from base.tests.test_approvals import adam, approvable, eva, get, in_business_a, recorded

__all__ = ["adam", "approvable", "eva", "in_business_a"]

pytestmark = HUB_DB

GHOST = "ghost.thing.do"


def day(n: int) -> dt.datetime:
    return dt.datetime(2026, 10, n, 12, tzinfo=dt.UTC)


def listed(client, **params) -> dict:
    response = get(client, "/approvals", **params)
    assert response.status_code == 200, response.content
    return response.json()


def asked(client, **params) -> list[str]:
    return [row["requested_by"] for row in listed(client, **params)["rows"]]


def test_a_page_of_the_record_with_its_total(client, adam, eva):
    for n, who in enumerate(["Ana", "Bea", "Carla"], start=20):
        recorded(at=day(n), asked=who)
    client.force_login(adam)
    first = listed(client, limit=2)
    assert ([row["requested_by"] for row in first["rows"]], first["total"]) == (["Carla", "Bea"], 3)
    assert asked(client, limit=2, offset=2) == ["Ana"]


def test_older_than_any_page_is_still_reached(client, adam, eva):
    recorded(at=day(1), asked="Oldest")
    for n in range(2, 8):
        recorded(at=day(n), asked=f"Newer {n}")
    client.force_login(adam)
    assert asked(client, sort="at", dir="asc", limit=1) == ["Oldest"]
    assert asked(client, search="oldest", limit=1) == ["Oldest"]


def test_sorted_by_the_column_asked_both_ways(client, adam, eva):
    recorded(at=day(20), asked="Eva", approver="Mario", way="badge", used=False)
    recorded(at=day(21), asked="Ana", approver="Zoe")
    recorded(at=day(22), asked="Luis", approver="Adam")
    client.force_login(adam)
    assert asked(client, sort="approved_by", dir="asc") == ["Luis", "Eva", "Ana"]
    assert asked(client, sort="approved_by", dir="desc") == ["Ana", "Eva", "Luis"]
    assert asked(client, sort="requested_by", dir="asc") == ["Ana", "Eva", "Luis"]
    assert asked(client, sort="at", dir="asc") == ["Eva", "Ana", "Luis"]
    assert asked(client, sort="way", dir="asc")[0] == "Eva"
    assert asked(client, sort="used", dir="asc")[0] == "Eva"
    assert asked(client, sort="used", dir="desc")[-1] == "Eva"


def test_a_column_it_cannot_sort_by_is_refused(client, adam, eva):
    client.force_login(adam)
    assert get(client, "/approvals", sort="action").status_code == 422
    assert get(client, "/approvals", limit=101).status_code == 422


def test_the_search_and_the_filters_of_the_export_narrow_the_count(client, adam, eva):
    recorded(at=day(20), asked="Eva")
    recorded(GHOST, at=day(22), asked="Ana")
    recorded(way="badge", used=False, at=day(24), asked="Luis", approver="Mario")
    client.force_login(adam)
    assert asked(client, at_from="2026-10-21") == ["Luis", "Ana"]
    assert asked(client, operation=GHOST) == ["Ana"]
    assert asked(client, way="badge") == ["Luis"]
    assert asked(client, used="true") == ["Ana", "Eva"]
    assert asked(client, search="mario") == ["Luis"]
    assert listed(client, search="till", way="pin")["total"] == 1


def test_the_action_filter_offers_each_action_of_the_whole_record_once(client, adam, eva):
    recorded(at=day(20))
    recorded(GHOST, at=day(21))
    recorded(at=day(22))
    client.force_login(adam)
    actions = listed(client, limit=1, way="badge")["actions"]
    assert sorted(actions, key=lambda action: action["operation"]) == [
        {"operation": "base.access.settings_update", "label": "Change how the till asks who is there"},
        {"operation": GHOST, "label": "An action no app names now"},
    ]


def test_it_is_a_list_its_table_downloads_and_its_csv_is_the_records_own_export():
    assert list_reading.list_operation("base.approval.list") is not None
    assert list_export.own_exports()[("base.approval.list", "csv")] == "base.approval.export"
