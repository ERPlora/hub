"""The page of a list: its rows from ``offset``, ``limit`` at most, beside how many there are in all."""

import pytest
from live.models import OutboxEvent
from ninja import Schema

from base.queries.paging import page, page_of
from base.tenancy.tests.business import HUB_DB, in_business_a

__all__ = ["in_business_a"]


class Asked(Schema):
    limit: int = 2
    offset: int = 0


@pytest.fixture
def events():
    for number in range(5):
        OutboxEvent.objects.create(name=f"demo.item.n{number}", scope_kind="host", scope_key="a", payload={})
    return OutboxEvent.objects.order_by("name")


def names(answer):
    return [row.name[-2:] for row in answer["rows"]]


@HUB_DB
def test_a_page_holds_its_rows_and_how_many_there_are_in_all(events):
    answer = page(events, Asked(limit=2, offset=1))

    assert isinstance(answer["rows"], list)
    assert (names(answer), answer["total"], answer["limit"], answer["offset"]) == (["n1", "n2"], 5, 2, 1)


@HUB_DB
def test_the_last_page_is_shorter_and_past_the_end_there_are_no_rows_but_still_a_total(events):
    last, past = page(events, Asked(offset=4)), page(events, Asked(offset=9))

    assert (names(last), last["total"]) == (["n4"], 5)
    assert (past["rows"], past["total"]) == ([], 5)


@HUB_DB
def test_each_row_is_answered_as_the_list_says(events):
    assert page(events, Asked(), lambda event: event.name)["rows"] == ["demo.item.n0", "demo.item.n1"]


def test_rows_already_read_go_in_the_same_answer():
    assert page_of(["a", "b"], 7, Asked(offset=3)) == {"rows": ["a", "b"], "total": 7, "limit": 2, "offset": 3}
