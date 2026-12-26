"""A new record sent twice by the same attempt (STAFF-F01): the answer of the first was lost on its way, and the window
sends it again with its key. The retry gets the record the first made, and the person is on the team once."""

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent
from live.operations import get

from apps.staff.models import Member

from .conftest import HUB_DB, A, ctx_for, make_role

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def run(name: str, data: dict):
    operation = get(name)
    return operation(ctx_for("hub_admin"), operation.input.model_validate(data))


def create(**more):
    return run("staff.member.create", {"first_name": "Ana", "last_name": "López", **more})


def test_a_person_added_again_by_the_same_attempt_is_added_once():
    first, again = create(attempt_key=KEY), create(attempt_key=KEY)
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
