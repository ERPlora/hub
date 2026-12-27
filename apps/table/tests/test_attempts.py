"""A table with no number of its own added twice by the same attempt (TABLE-F02): the answer of the first was lost on its
way and «Add table» sends it again with its key. One table; the retry gets the one the first made."""

import pytest
from django.utils import translation
from live.errors import Conflict

from apps.table import events
from apps.table.models import Table
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, make_zone, run
from .test_services import payloads

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def add(zone, **more):
    return run("table.table.create", {"zone_id": str(zone.pk), **more})


def numbers() -> list[str]:
    return list(Table.objects.order_by("number").values_list("number", flat=True))


@pytest.mark.parametrize("typed", [{}, {"number": "S1"}])
def test_a_table_added_again_by_the_same_attempt_is_added_once(typed):
    zone = make_zone()
    first, again = sent_twice("table.table.create", lambda **key: add(zone, **typed, **key), KEY)
    assert (again.id, again.number) == (first.id, typed.get("number", "1"))
    assert numbers() == [first.number]
    assert payloads(events.TABLE_CREATED) == [{"id": str(first.id)}]


def test_the_retry_gets_its_table_though_its_zone_was_renamed_meanwhile():
    zone = make_zone("Terrace")
    first = run("table.table.create", {"zone": "Terrace", "attempt_key": KEY})
    zone.name = "Garden"
    zone.save()
    assert run("table.table.create", {"zone": "Terrace", "attempt_key": KEY}).id == first.id


def test_tables_added_by_other_attempts_or_without_one_are_added_each_time():
    zone = make_zone()
    add(zone, attempt_key=KEY)
    add(zone, attempt_key=f"{KEY}-other")
    add(zone)
    assert numbers() == ["1", "2", "3"]


@pytest.mark.parametrize(
    ("language", "said"),
    [
        (
            "en",
            "Table 1 was already added, as it was before your latest changes. Find it in Tables: adding again makes "
            "another one.",
        ),
        (
            "es",
            "La mesa 1 ya se añadió, como estaba antes de tus últimos cambios. Búscala en Mesas: si vuelves a añadir se "
            "creará otra.",
        ),
    ],
)
def test_the_key_of_a_table_with_other_data_is_refused_saying_what_it_made(language, said):
    zone = make_zone()
    add(zone, attempt_key=KEY)
    with translation.override(language), pytest.raises(Conflict) as refused:
        add(zone, capacity=6, attempt_key=KEY)
    assert (refused.value.code, refused.value.message) == ("table.attempt_key_reused", said)
    assert numbers() == ["1"]
