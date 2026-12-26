"""What of Tables travels in an export of the business (BASE-F35): its zones and its tables, each table by its number
and its zone, so that loading the file brings back the one missing of two tables with the same number in two zones.

Every test runs against the real app, in business A's own database, as production does.
"""

import pytest

from apps.table.tests.conftest import HUB_DB, in_business_a
from base.tests.blueprint_round_trip import app_report, call, ctx, exported, loaded_back

__all__ = ["ctx", "in_business_a"]
pytestmark = HUB_DB


def two_ones(ctx):
    """Table «1» on the terrace and table «1» in the dining room."""
    for zone in ("Terrace", "Dining room"):
        call(ctx, "table.zone.create", name=zone)
        call(ctx, "table.table.create", number="1", zone=zone, capacity=4)


def the_tables(ctx) -> list[tuple]:
    return sorted((row.number, row.zone_name) for row in call(ctx, "table.table.list", limit=100).rows)


def tables_part(report: dict) -> tuple:
    part = next(part for part in app_report(report, "table")["datasets"] if part["key"] == "table.table")
    return part["created"], part["already"], part["failed"]


@pytest.mark.parametrize("gone", ["Terrace", "Dining room"])
def test_of_two_tables_with_the_same_number_in_two_zones_the_one_missing_comes_back_whichever_it_is(ctx, gone):
    two_ones(ctx)
    before = the_tables(ctx)
    file = exported(ctx, ["table"])
    call(ctx, "table.table.delete", id=next(row.id for row in call(ctx, "table.table.list", limit=100).rows
                                           if row.zone_name == gone))

    report = loaded_back(ctx, file)

    assert the_tables(ctx) == before
    assert tables_part(report) == (1, 1, 0)


def test_loading_two_tables_with_the_same_number_again_duplicates_neither(ctx):
    two_ones(ctx)

    report = loaded_back(ctx, exported(ctx, ["table"]))

    assert the_tables(ctx) == [("1", "Dining room"), ("1", "Terrace")]
    assert tables_part(report) == (0, 2, 0)
