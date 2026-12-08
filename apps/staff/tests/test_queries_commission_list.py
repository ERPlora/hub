"""The commissions as a list (STAFF-F21): the report's lines, searched, sorted and paged as its table does it, so that
«Download» and «Analyze» read the lines the screen shows."""

from decimal import Decimal

import pytest
from live.operations import get

from base import list_reading

from .conftest import HUB_DB, charge, ctx_for, make_member, make_role

pytestmark = HUB_DB

LIST = "staff.commission.list"


@pytest.fixture
def team(make_user, catalog):
    """Ana, a stylist at 15 % who did a cut; Bea, at 10 %, who sold a shampoo; Álvaro, at 5 %, who sold nothing."""
    account = make_user("ana", role="hub_employee")
    ana = make_member("Ana", user=account.person, commission_rate=Decimal("15"), role=make_role("Stylist"))
    bea = make_member("Bea", commission_rate=Decimal("10"))
    make_member("Álvaro", commission_rate=Decimal("5"))
    charge("commission-list-0001", ("CUT", ana))
    charge("commission-list-0002", ("SHP", bea))
    return account


def listed(params: dict, role: str = "hub_manager", **ctx) -> list[str]:
    op = get(LIST)
    return [row.full_name for row in op(ctx_for(role, **ctx), op.input.model_validate(params)).rows]


def test_it_is_a_list_that_download_and_reports_read():
    assert list_reading.list_operation(LIST) is not None


def test_it_lists_the_reports_lines_by_name_as_the_table_first_shows_them(team):
    op = get(LIST)
    page = op(ctx_for("hub_manager"), op.input.model_validate({"period": "today"}))
    report = get("staff.commission.report")
    lines = report(ctx_for("hub_manager"), report.input.model_validate({"period": "today"})).rows
    assert [row.full_name for row in page.rows] == ["Álvaro López", "Ana López", "Bea López"]
    assert sorted(page.rows, key=lambda row: row.full_name) == sorted(lines, key=lambda row: row.full_name)
    assert (page.total, page.limit, page.offset) == (3, 50, 0)


@pytest.mark.parametrize(
    ("sort", "names"),
    [
        pytest.param("-full_name", ["Bea López", "Ana López", "Álvaro López"], id="name-backwards"),
        pytest.param("sold", ["Álvaro López", "Bea López", "Ana López"], id="sold"),
        pytest.param("-commission", ["Ana López", "Bea López", "Álvaro López"], id="commission-backwards"),
        pytest.param("commission_rate", ["Álvaro López", "Bea López", "Ana López"], id="rate"),
        pytest.param("-role_name", ["Ana López", "Bea López", "Álvaro López"], id="role-backwards"),
    ],
)
def test_it_sorts_by_each_column_of_the_table(team, sort, names):
    assert listed({"sort": sort}) == names


def test_it_searches_the_name_and_the_role_ignoring_accents_and_case(team):
    assert listed({"search": "ALVARO"}) == ["Álvaro López"]
    assert listed({"search": "stylist"}) == ["Ana López"]


def test_it_pages_with_the_total_of_every_line(team):
    op = get(LIST)
    page = op(ctx_for("hub_manager"), op.input.model_validate({"limit": 1, "offset": 1}))
    assert ([row.full_name for row in page.rows], page.total) == (["Ana López"], 3)


def test_whoever_does_not_see_the_teams_pay_lists_only_their_own_line(team):
    assert listed({}, permissions={"staff.view"}, actor=team) == ["Ana López"]
