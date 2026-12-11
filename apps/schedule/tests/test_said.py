"""The reads that find the special day or the temporary change a person names with words, as the write that corrects
or deletes it will find it (hub#3364, SCHEDULE-F06, SCHEDULE-F13, BASE-F97): one by its name or its date, the id
first when it comes; words several records fit, or none, are refused. Whoever may correct or delete the hours reads
them, also without seeing the hours; nobody else."""

import dataclasses

import pytest
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.meta import all_live_app_configs
from live.operations import INTERNAL, get

from apps.schedule.tests.conftest import HUB_DB, A, B, ctx_for, make_override, make_special_day
from base.tenancy.context import use_hub

SPECIAL_DAY = "schedule.special_day.find"
OVERRIDE = "schedule.override.find"
#: What each write that takes its record by words asks: correcting it, deleting it.
WRITE_PERMISSIONS = ("schedule.change", "schedule.delete")


def find(read: str, arguments: dict, ctx: OperationContext | None = None):
    op = get(read)
    return op(ctx or ctx_for(), op.input.model_validate(arguments))


def holding(*permissions: str) -> OperationContext:
    return dataclasses.replace(ctx_for(), permissions=frozenset(permissions))


def every_other_permission() -> set[str]:
    """Every permission of Schedules but the two of its writes that take a record by words."""
    schedule = next(config for config in all_live_app_configs() if config.label == "schedule")
    return set(schedule.permissions) - set(WRITE_PERMISSIONS)


# ── A special day ─────────────────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_a_special_day_is_found_by_a_part_of_its_name():
    make_special_day("2026-01-06", "Reyes")
    christmas = make_special_day("2026-12-25", "Navidad")
    found = find(SPECIAL_DAY, {"special_day": "navid"})
    assert (found.id, found.name) == (christmas.id, "Navidad")


@HUB_DB
def test_a_special_day_is_found_by_its_date_and_a_yearly_one_by_its_day_of_any_year():
    christmas = make_special_day("2025-12-25", "Navidad", recurring_yearly=True)
    reyes = make_special_day("2026-01-06", "Reyes")
    assert find(SPECIAL_DAY, {"special_day": "2026-01-06"}).id == reyes.id
    assert find(SPECIAL_DAY, {"special_day": "2027-12-25"}).id == christmas.id


@HUB_DB
def test_the_id_of_a_special_day_wins_over_the_words_beside_it():
    """As the write takes it: by its id, whatever the words fit."""
    reyes = make_special_day("2026-01-06", "Reyes")
    make_special_day("2026-12-25", "Navidad")
    assert find(SPECIAL_DAY, {"id": str(reyes.id), "special_day": "Navidad"}).name == "Reyes"


@HUB_DB
def test_words_several_special_days_fit_are_refused_with_the_names_that_fit():
    make_special_day("2026-12-24", "Nochebuena")
    make_special_day("2026-12-31", "Nochevieja")
    with pytest.raises(Conflict) as refused:
        find(SPECIAL_DAY, {"special_day": "noche"})
    assert refused.value.code == "schedule.ambiguous_reference"
    assert "Nochebuena" in refused.value.message and "Nochevieja" in refused.value.message


@HUB_DB
@pytest.mark.parametrize("said", [{"special_day": "Carnaval"}, {"special_day": "2026-02-17"}])
def test_words_no_special_day_fits_are_refused(said):
    make_special_day("2026-12-25", "Navidad")
    with pytest.raises(NotFound):
        find(SPECIAL_DAY, said)


# ── A temporary change ────────────────────────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_a_temporary_change_is_found_by_a_part_of_its_reason_or_a_date_it_covers():
    make_override("2026-03-02", "2026-03-08", "Obras")
    summer = make_override("2026-07-01", "2026-08-31", "Horario de verano", ("08:00", "15:00"))
    by_reason = find(OVERRIDE, {"override": "verano"})
    assert (by_reason.id, by_reason.reason) == (summer.id, "Horario de verano")
    assert find(OVERRIDE, {"override": "2026-08-10"}).id == summer.id


@HUB_DB
def test_the_id_of_a_temporary_change_wins_over_the_words_beside_it():
    works = make_override("2026-03-02", "2026-03-08", "Obras")
    make_override("2026-07-01", "2026-08-31", "Horario de verano")
    assert find(OVERRIDE, {"id": str(works.id), "override": "verano"}).reason == "Obras"


@HUB_DB
def test_words_several_temporary_changes_fit_are_refused():
    make_override("2026-07-01", "2026-07-31", "Vacaciones de julio")
    make_override("2026-08-01", "2026-08-31", "Vacaciones de agosto")
    with pytest.raises(Conflict) as refused:
        find(OVERRIDE, {"override": "vacaciones"})
    assert refused.value.code == "schedule.ambiguous_reference"


@HUB_DB
@pytest.mark.parametrize("said", [{"override": "Inventario"}, {"override": "2026-10-12"}])
def test_words_no_temporary_change_fits_are_refused(said):
    make_override("2026-07-01", "2026-08-31", "Horario de verano")
    with pytest.raises(NotFound):
        find(OVERRIDE, said)


@pytest.mark.parametrize(("read", "said"), [(SPECIAL_DAY, "special_day"), (OVERRIDE, "override")])
def test_nothing_said_is_refused_before_anything_is_read(read, said):
    with pytest.raises(ValueError, match="Say which"):
        get(read).input.model_validate({said: None})


@HUB_DB
def test_a_record_of_another_business_is_not_found(hub_b):
    make_special_day("2026-12-25", "Navidad")
    make_override(reason="Horario de verano")
    assert find(SPECIAL_DAY, {"special_day": "Navidad"}, ctx_for(scope=A)).name == "Navidad"  # positive control
    with use_hub(hub_b):
        for read, said in ((SPECIAL_DAY, {"special_day": "Navidad"}), (OVERRIDE, {"override": "verano"})):
            with pytest.raises(NotFound):
                find(read, said, ctx_for(scope=B))


# ── Who reads them ────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("read", [SPECIAL_DAY, OVERRIDE])
def test_they_are_no_tool_no_door_of_the_api_and_check_their_permissions_themselves(read):
    op = get(read)
    assert (op.kind, op.permission, op.ai, op.expose_api) == ("query", None, INTERNAL, False)


@HUB_DB
@pytest.mark.parametrize("permission", WRITE_PERMISSIONS)
def test_whoever_may_correct_or_delete_the_hours_reads_them_without_seeing_the_hours(permission):
    """The permission of the write each read checks, alone: not the one of seeing the hours, which those writes do not
    ask for."""
    make_special_day("2026-12-25", "Navidad")
    make_override(reason="Horario de verano")
    assert find(SPECIAL_DAY, {"special_day": "navidad"}, holding(permission)).name == "Navidad"
    assert find(OVERRIDE, {"override": "verano"}, holding(permission)).reason == "Horario de verano"


@HUB_DB
@pytest.mark.parametrize(("read", "said"), [(SPECIAL_DAY, {"special_day": "Navidad"}), (OVERRIDE, {"override": "verano"})])
def test_every_other_permission_of_the_app_together_reads_nothing(read, said):
    make_special_day("2026-12-25", "Navidad")
    make_override(reason="Horario de verano")
    with pytest.raises(PermissionDenied):
        find(read, said, holding(*every_other_permission()))
