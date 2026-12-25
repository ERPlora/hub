"""One time off read whole: its reason and who approved it, by their name or their username; a terminated record's is gone."""

import uuid

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from live.errors import NotFound

from apps.staff.models import TimeOff
from apps.staff.queries.time_off_reads import load_time_off
from apps.staff.schemas.fields import ByIdIn
from apps.staff.schemas.time_off import MyTimeOffIn
from base.models.profile import Profile
from base.tenancy.context import current_alias
from base.tests.staff_named import named_only_in_staff

from .conftest import HUB_DB, TERMINATED, make_member, make_time_off, run

pytestmark = HUB_DB


def test_time_off_detail_with_its_reason_and_approver(make_user):
    boss = make_user("boss", first_name="Marta")
    leave = make_time_off(
        make_member(),
        "2026-10-12",
        reason="Surgery",
        notes="Back on Monday",
        status=TimeOff.Status.APPROVED,
        approved_by=boss.person,
        approved_at=timezone.now(),
    )
    detail = run("staff.time_off.detail", ByIdIn(id=leave.id), "hub_manager")
    assert (detail.reason, detail.notes, detail.approved_by_name, detail.approved_at) == (
        "Surgery",
        "Back on Monday",
        "Marta",
        leave.approved_at,
    )


def test_time_off_detail_names_an_approver_without_a_name_by_username(make_user):
    leave = make_time_off(make_member(), "2026-10-12", approved_by=make_user("saas:42").person)
    assert (
        run("staff.time_off.detail", ByIdIn(id=leave.id)).approved_by_name == "saas:42"
    )
    assert load_time_off(leave.id).approved_by_name == "saas:42"


def test_time_off_detail_names_its_approver_by_their_my_profile_name_before_their_account_s(make_user):
    boss = make_user("saas:9", first_name="nombre+jefa")
    Profile.objects.create(username=boss.username, first_name="QA", last_name="Jefa")
    leave = make_time_off(make_member(), "2026-10-12", approved_by=boss.person)

    assert run("staff.time_off.detail", ByIdIn(id=leave.id)).approved_by_name == "QA Jefa"

def test_time_off_detail_of_a_missing_or_terminated_record_is_not_found():
    gone = make_time_off(make_member(status=TERMINATED), "2026-10-12")
    for time_off_id in (gone.id, uuid.uuid7()):
        with pytest.raises(NotFound):
            run("staff.time_off.detail", ByIdIn(id=time_off_id))


def test_the_approvers_of_my_time_off_are_named_by_its_own_queries_however_many_there_are(
    make_user, django_assert_num_queries
):
    me = make_user("saas:5", role="hub_employee")
    member = make_member(user=me.person)
    business = connections[current_alias()]
    make_time_off(member, "2026-10-12", approved_by=make_user("saas:1", first_name="Ana").person)
    run("staff.time_off.mine", MyTimeOffIn(), "hub_employee", actor=me)  # the first read of a test also warms what every read shares
    with CaptureQueriesContext(business) as one:
        run("staff.time_off.mine", MyTimeOffIn(), "hub_employee", actor=me)
    for number, day in ((2, "2026-10-13"), (3, "2026-10-14")):
        make_time_off(member, day, approved_by=make_user(f"saas:{number}", first_name=f"Person {number}").person)

    with django_assert_num_queries(len(one), connection=business):
        assert run("staff.time_off.mine", MyTimeOffIn(), "hub_employee", actor=me).total == 3


def test_an_approver_named_only_in_staff_is_called_by_it(make_user):
    me = make_user("saas:5", role="hub_employee")
    leave = make_time_off(
        make_member(user=me.person), "2026-10-12", approved_by=named_only_in_staff(make_user("saas:9")).person
    )

    mine = run("staff.time_off.mine", MyTimeOffIn(), "hub_employee", actor=me).rows
    assert [row.approved_by_name for row in mine] == ["Irene Propietaria"]
    assert run("staff.time_off.detail", ByIdIn(id=leave.id)).approved_by_name == "Irene Propietaria"
