"""A write of Schedules that takes a special day or a temporary change by the words a person said shows on its card the
one it found, never only those words: «delete the Christmas one» says «Navidad», «the summer hours end on the 20th»
says «Horario de verano». The card reads it as the write will find it, and the write checks it with that same read
before any card: words several records fit, or none, draw no card and the model asks which one; and the yes holds only
for what the card showed (hub#3364, SCHEDULE-F06, SCHEDULE-F13, BASE-F97)."""

import dataclasses

import pytest
from live.context import OperationContext
from live.meta import all_live_app_configs, permissions_for_role
from live.operations import get

from apps.schedule.models import Override, SpecialDay
from apps.schedule.tests.conftest import HUB_DB, ctx_for, make_override, make_special_day
from base import assistant
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

WRITES = [
    "schedule.special_day.delete",
    "schedule.special_day.update",
    "schedule.override.delete",
    "schedule.override.update",
]


def person(language: str = "es", permissions: set[str] | None = None) -> OperationContext:
    ctx = ctx_for(permissions=permissions)
    return dataclasses.replace(ctx, language=language)


def all_but_seeing_the_hours() -> set[str]:
    """An administrator's permissions without the one of seeing the hours: a role a business may make itself."""
    return permissions_for_role(all_live_app_configs(), "hub_admin") - {"schedule.view"}


def shown(write: str, arguments: dict, language: str) -> dict:
    card = assistant.cards.card(get(write), arguments, language, person(language))
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.fixture
def calendar():
    """Christmas (yearly), Epiphany, the summer hours and some works in March."""
    make_special_day("2025-12-25", "Navidad", recurring_yearly=True)
    make_special_day("2026-01-06", "Reyes")
    make_override("2026-07-01", "2026-08-31", "Horario de verano", ("08:00", "15:00"))
    make_override("2026-03-02", "2026-03-08", "Obras")


FOUND = [
    ("schedule.special_day.delete", {"special_day": "navid"}, {"special_day": "Navidad"}),
    ("schedule.special_day.delete", {"special_day": "2026-01-06"}, {"special_day": "Reyes"}),
    (
        "schedule.special_day.update",
        {"special_day": "2027-12-25", "name": "Nochebuena"},
        {"special_day": "Navidad", "name": "Nochebuena"},
    ),
    ("schedule.override.delete", {"override": "verano"}, {"override": "Horario de verano"}),
    ("schedule.override.delete", {"override": "2026-03-05"}, {"override": "Obras"}),
    ("schedule.override.update", {"override": "obr", "reason": "Reforma"}, {"override": "Obras", "reason": "Reforma"}),
]

#: Words several records fit (two names with «noche», two reasons with «vacaciones»), and words none fits.
SEVERAL = [
    ("schedule.special_day.delete", {"special_day": "noche"}),
    ("schedule.special_day.update", {"special_day": "noche", "name": "Fiesta"}),
    ("schedule.override.delete", {"override": "vacaciones"}),
    ("schedule.override.update", {"override": "vacaciones", "reason": "Cierre"}),
]
NONE = [
    ("schedule.special_day.delete", {"special_day": "Carnaval"}),
    ("schedule.special_day.update", {"special_day": "2026-02-17", "name": "Fiesta"}),
    ("schedule.override.delete", {"override": "Inventario"}),
    ("schedule.override.update", {"override": "2026-10-12", "reason": "Cierre"}),
]


@pytest.mark.parametrize(("write", "arguments", "expected"), FOUND, ids=[f"{w}-{i}" for i, (w, _, _) in enumerate(FOUND)])
@pytest.mark.parametrize("language", ["es", "en"])
def test_what_is_said_by_words_is_shown_as_what_the_write_finds(calendar, write, arguments, expected, language):
    """«navid» is «Navidad», the 25th of December of any year is the yearly Christmas, «verano» is «Horario de
    verano» and a day of March is the works: never the words said."""
    assert shown(write, arguments, language) == expected


@pytest.mark.parametrize(("write", "arguments"), SEVERAL, ids=[w for w, _ in SEVERAL])
def test_words_several_records_fit_draw_no_card_and_the_model_hears_it(write, arguments):
    make_special_day("2026-12-24", "Nochebuena")
    make_special_day("2026-12-31", "Nochevieja")
    make_override("2026-07-01", "2026-07-31", "Vacaciones de julio")
    make_override("2026-08-01", "2026-08-31", "Vacaciones de agosto")
    no_card_but_the_model_hears(turn_as(person(), call(write, arguments)), "schedule.ambiguous_reference")


@pytest.mark.parametrize(("write", "arguments"), NONE, ids=[w for w, _ in NONE])
def test_words_no_record_fits_draw_no_card(calendar, write, arguments):
    no_card_but_the_model_hears(turn_as(person(), call(write, arguments)), "not_found")


#: What each write asks for, beside entering the business: a role a business may make with only that.
ONLY_ITS_OWN = {
    "schedule.special_day.delete": "schedule.delete",
    "schedule.special_day.update": "schedule.change",
    "schedule.override.delete": "schedule.delete",
    "schedule.override.update": "schedule.change",
}


@pytest.mark.parametrize("write", WRITES)
@pytest.mark.parametrize("held", ["all but seeing the hours", "only its own"])
def test_whoever_may_do_the_write_without_seeing_the_hours_is_shown_the_record_it_finds(calendar, write, held):
    """The check and the card's name ask what the write asks: every permission but seeing the hours, or only the
    write's own, shows the card with the record found, as the write would run for that person."""
    permissions = all_but_seeing_the_hours() if held == "all but seeing the hours" else {"base.view_home", ONLY_ITS_OWN[write]}
    said = {"special_day": "navidad"} if ".special_day." in write else {"override": "verano"}
    plan = turn_as(person(permissions=permissions), call(write, said))
    assert (plan["confirm"]["operation"], plan["executed"]) == (write, [])
    assert [field["value"] for field in plan["confirm"]["fields"]] == (
        ["Navidad"] if ".special_day." in write else ["Horario de verano"]
    )


@pytest.mark.parametrize("write", WRITES)
def test_whoever_only_sees_the_hours_hears_the_write_is_not_theirs_and_nothing_is_named(calendar, write):
    """Schedules asks for no approvals: the employee, who only sees the hours, never reaches the check, and no card
    names a special day or a temporary change for them."""
    said = {"special_day": "navidad"} if ".special_day." in write else {"override": "verano"}
    plan = turn_as(person(permissions=permissions_for_role(all_live_app_configs(), "hub_employee")), call(write, said))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]


@pytest.mark.parametrize(
    ("write", "found", "meanwhile"),
    [
        ("schedule.special_day.delete", lambda: make_special_day("2026-12-20", "Cena de Navidad"),
         lambda: make_special_day("2026-12-25", "Navidad")),
        ("schedule.override.delete", lambda: make_override("2026-07-01", "2026-08-31", "Horario de verano"),
         lambda: make_override("2026-10-01", "2026-10-15", "Verano")),
    ],
    ids=["special_day", "override"],
)
def test_the_yes_deletes_nothing_when_another_record_fits_the_words_better_before_it(write, found, meanwhile):
    """«Navidad» showed «Cena de Navidad»; before the yes somebody adds a special day called «Navidad» (the same name
    wins over one that holds it): the yes deletes neither, and the card it shows now names the new one."""
    first = found()
    said = {"special_day": "Navidad"} if ".special_day." in write else {"override": "Verano"}
    made = []
    done = yes_to_its_card(person(), write, said, meanwhile=lambda: made.append(meanwhile()))
    assert done["executed"] == []
    assert [field["value"] for field in done["confirm"]["fields"]] == [list(said.values())[0].capitalize()]
    model = SpecialDay if ".special_day." in write else Override
    assert model.objects.filter(pk__in=[first.pk, made[0].pk]).count() == 2


@pytest.mark.parametrize(
    ("write", "found", "said", "meanwhile"),
    [
        ("schedule.special_day.delete", lambda: make_special_day("2026-12-20", "Cena de Navidad"),
         {"special_day": "Navidad"}, lambda: make_special_day("2026-12-25", "Navidad")),
        ("schedule.override.delete", lambda: make_override("2026-07-01", "2026-08-31", "Horario de verano"),
         {"override": "Verano"}, lambda: make_override("2026-10-01", "2026-10-15", "Verano")),
    ],
    ids=["special_day", "override"],
)
def test_beside_its_id_the_yes_holds_whatever_the_words_fit_meanwhile(write, found, said, meanwhile):
    """The write takes its record by the id and leaves the words beside it aside: the card neither reads them nor ties
    the yes to them, so a record that comes to fit them better before the yes changes nothing."""
    record = found()
    done = yes_to_its_card(person(), write, {"id": str(record.pk), **said}, meanwhile=meanwhile)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    assert not type(record).objects.filter(pk=record.pk).exists()


@pytest.mark.parametrize("write", ["schedule.special_day.delete", "schedule.override.delete"])
def test_the_yes_deletes_the_record_its_card_showed(calendar, write):
    """Positive control: nothing changed between the card and the yes."""
    said = {"special_day": "navid"} if ".special_day." in write else {"override": "verano"}
    done = yes_to_its_card(person(), write, said)
    assert [row["outcome"] for row in done["executed"]] == ["ok"]
    if ".special_day." in write:
        assert not SpecialDay.objects.filter(name="Navidad").exists()
    else:
        assert not Override.objects.filter(reason="Horario de verano").exists()
