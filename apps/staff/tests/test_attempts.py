"""A new record sent twice by the same attempt (STAFF-F01, STAFF-F13): the answer of the first was lost on its way, and
the window sends it again with its key. The retry gets the record the first made: the person is on the team once, and
their schedule is there once."""

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent
from live.operations import get

from apps.staff.models import Member, Schedule, ScheduleDay
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, WEEK, A, ctx_for, make_member, make_role

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def run(name: str, data: dict):
    operation = get(name)
    return operation(ctx_for("hub_admin"), operation.input.model_validate(data))


def create(**more):
    return run("staff.member.create", {"first_name": "Ana", "last_name": "López", **more})


def test_a_person_added_again_by_the_same_attempt_is_added_once():
    first, again = sent_twice("staff.member.create", create, KEY)
    assert (again.id, again.full_name) == (first.id, "Ana López")
    assert Member.objects.count() == 1
    assert OutboxEvent.objects.filter(name="staff.member.created").count() == 1


def test_a_person_linked_to_their_user_added_again_is_the_one_added_and_not_a_user_taken(make_user):
    ana = {"user_id": str(make_user("ana", host=A.key, role="hub_employee").person.id), "attempt_key": KEY}
    first = create(**ana)
    assert create(**ana).id == first.id
    assert Member.objects.count() == 1


def test_a_person_who_left_since_is_not_added_a_second_time():
    first = create(attempt_key=KEY)
    run("staff.member.terminate", {"id": str(first.id)})
    with pytest.raises(NotFound):
        create(attempt_key=KEY)
    assert Member.objects.count() == 1


def test_a_person_added_again_is_the_one_added_even_if_their_role_was_retired_since():
    role = make_role("Stylist")
    first = create(role_id=str(role.id), attempt_key=KEY)
    type(role).objects.filter(pk=role.pk).update(is_active=False)
    assert create(role_id=str(role.id), attempt_key=KEY).id == first.id


def test_a_person_without_a_key_or_with_another_is_another_person():
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    assert Member.objects.count() == 3


def test_the_key_with_other_content_is_refused_naming_the_person_added():
    create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(phone="600111222", attempt_key=KEY)
    assert refused.value.code == "staff.attempt_key_reused"
    assert refused.value.message == (
        "Ana López was already added, as they were before your latest changes. Find them in Staff: saving again adds "
        "another person."
    )
    assert Member.objects.count() == 1


def create_schedule(member: Member, **more):
    return run(
        "staff.schedule.create", {"member_id": str(member.id), "name": "Winter", "days": WEEK, "is_default": True, **more}
    )


def test_a_schedule_created_again_by_the_same_attempt_is_created_once_and_stays_the_default():
    ana = make_member()
    first, again = sent_twice("staff.schedule.create", lambda **key: create_schedule(ana, **key), KEY)
    assert (again.id, again.name, again.is_default) == (first.id, "Winter", True)
    assert Schedule.objects.count() == 1
    assert ScheduleDay.objects.count() == len(WEEK)
    assert OutboxEvent.objects.filter(name="staff.schedule.created").count() == 1


def test_a_schedule_without_a_key_or_with_another_is_another_schedule():
    ana = make_member()
    create_schedule(ana, attempt_key=KEY)
    create_schedule(ana, attempt_key=f"{KEY}-other")
    create_schedule(ana)
    assert Schedule.objects.count() == 3


def test_the_schedules_key_with_other_content_is_refused_naming_the_schedule_created():
    ana = make_member()
    create_schedule(ana, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create_schedule(ana, name="Summer", attempt_key=KEY)
    assert refused.value.code == "staff.attempt_key_reused"
    assert refused.value.message == (
        "The schedule Winter was already created, as it was before your latest changes: creating it again creates "
        "another one."
    )
    assert list(Schedule.objects.values_list("name", flat=True)) == ["Winter"]


def test_the_schedules_key_sent_for_another_person_is_refused():
    create_schedule(make_member(), attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create_schedule(make_member("Bea", "Ruiz"), attempt_key=KEY)
    assert refused.value.code == "staff.attempt_key_reused"
    assert Schedule.objects.count() == 1

