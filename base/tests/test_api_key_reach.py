"""An API key reads and changes, of what belongs to someone, what its maker does on the screen (BASE-F125), also in the
apps that keep «their own» by hand, Tasks and Time clock: everyone's with the key of someone who sees everyone's, and
only its maker's with the key of someone who sees only theirs."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.attendance.models import Correction, Record
from apps.staff.models import Member
from apps.task.models import Task
from base.models import HubUser, Membership
from base.services.sessions import ensure_hub_user
from base.tenancy.context import use_hub
from base.tests.test_api_keys import HUB_DB, bearer, code, create, get, host, member, post

pytestmark = HUB_DB

MAKER, COLLEAGUE = "saas:1", "saas:2"
TASKS = "/task/tasks"
RECORDS = "/attendance/records"
MONDAY = dt.datetime(2026, 12, 21, 8, tzinfo=dt.UTC)


@pytest.fixture
def made(client, hub_a):
    """A full key made by an administrator of business A, who works there beside a colleague, each with their staff
    record; the client, signed out, calls with the key."""
    client.force_login(member(hub_a.slug, username=MAKER))
    token = create(client, hub_a)["token"]
    client.logout()
    colleague = member(hub_a.slug, role=Membership.Role.EMPLOYEE, username=COLLEAGUE)
    with use_hub(hub_a):
        ensure_hub_user(colleague)
        for username in (MAKER, COLLEAGUE):
            Member.objects.create(first_name=username, last_name="Team", user=HubUser.objects.get(username=username))
    return bearer(token)


def maker_becomes_employee(hub) -> None:
    Membership.objects.filter(user__username=MAKER, host=hub.slug).update(role=Membership.Role.EMPLOYEE)


def person(username: str) -> HubUser:
    return HubUser.objects.get(username=username)


def staff_record(username: str) -> Member:
    return Member.objects.get(user__username=username)


@pytest.fixture
def tasks(made, hub_a) -> dict[str, str]:
    """One task the maker created, one a colleague gave the maker and one that is only the colleague's: their ids."""
    with use_hub(hub_a):
        made_here = {
            "made by the maker": {"created_by": person(MAKER)},
            "given to the maker": {"created_by": person(COLLEAGUE), "assigned_to": staff_record(MAKER)},
            "the colleague's": {"created_by": person(COLLEAGUE)},
        }
        return {
            title: str(Task.objects.create(number=f"TSK-20261221-{n:04d}", title=title, **fields).pk)
            for n, (title, fields) in enumerate(made_here.items(), start=1)
        }


def titles(client, hub, key) -> list[str]:
    response = get(client, host(hub), TASKS, **key)
    assert response.status_code == 200, response.content
    return sorted(row["title"] for row in response.json()["rows"])


@pytest.fixture
def days(made, hub_a) -> None:
    """A closed working day of the maker and one of the colleague, the colleague's corrected once."""
    with use_hub(hub_a):
        for hours, username in enumerate((MAKER, COLLEAGUE), start=1):
            record = Record.objects.create(
                member=staff_record(username),
                clock_in_at=MONDAY,
                clock_out_at=MONDAY + dt.timedelta(hours=hours),
                status=Record.Status.CLOSED,
                work_date=timezone.localdate(MONDAY),
            )
        Correction.objects.create(
            record=record,
            old_clock_in_at=record.clock_in_at,
            old_clock_out_at=None,
            old_status=Record.Status.OPEN,
            new_clock_in_at=record.clock_in_at,
            new_clock_out_at=record.clock_out_at,
            new_status=record.status,
            reason="Forgot to clock out",
            is_system=True,
        )


def whose_days(client, hub, key, path: str = RECORDS) -> list[str]:
    response = get(client, host(hub), path, **key)
    assert response.status_code == 200, response.content
    return sorted(row["member_name"] for row in response.json()["rows"])


class TestTasks:
    def test_the_key_of_someone_who_sees_every_task_reads_them_all(self, client, hub_a, made, tasks):
        assert titles(client, hub_a, made) == ["given to the maker", "made by the maker", "the colleague's"]

    def test_the_key_of_someone_who_sees_only_theirs_reads_its_maker_s(self, client, hub_a, made, tasks):
        maker_becomes_employee(hub_a)

        assert titles(client, hub_a, made) == ["given to the maker", "made by the maker"]

    def test_a_key_opens_changes_completes_and_deletes_the_task_it_made(self, client, hub_a, made):
        created = post(client, host(hub_a), TASKS, {"title": "Call the technician"}, **made)
        assert created.status_code == 201, created.content
        task = {"id": created.json()["id"]}

        opened = get(client, host(hub_a), f"{TASKS}/detail?id={task['id']}", **made)
        changed = post(client, host(hub_a), f"{TASKS}/update", {**task, "title": "Call the plumber"}, **made)
        completed = post(client, host(hub_a), f"{TASKS}/complete", task, **made)
        deleted = post(client, host(hub_a), f"{TASKS}/delete", task, **made)

        assert [opened.status_code, changed.status_code, completed.status_code, deleted.status_code] == [200] * 4
        assert (changed.json()["title"], completed.json()["status"]) == ("Call the plumber", Task.Status.DONE)

    def test_the_key_of_someone_who_changes_only_theirs_changes_its_maker_s_task_and_no_other(
        self, client, hub_a, made, tasks
    ):
        maker_becomes_employee(hub_a)

        own = post(client, host(hub_a), f"{TASKS}/complete", {"id": tasks["given to the maker"]}, **made)
        other = post(client, host(hub_a), f"{TASKS}/complete", {"id": tasks["the colleague's"]}, **made)

        assert own.status_code == 200, own.content
        assert (other.status_code, code(other)) == (404, "not_found")

    def test_what_the_key_of_someone_who_sees_only_theirs_creates_is_its_maker_s(self, client, hub_a, made):
        maker_becomes_employee(hub_a)

        created = post(client, host(hub_a), TASKS, {"title": "Call the technician"}, **made)
        assert created.status_code == 201, created.content
        opened = get(client, host(hub_a), f"{TASKS}/detail?id={created.json()['id']}", **made)

        assert opened.status_code == 200, opened.content
        with use_hub(hub_a):
            assert Task.objects.get(pk=created.json()["id"]).created_by.username == MAKER


class TestTimeClock:
    def test_the_key_of_someone_who_sees_the_whole_team_reads_every_day_and_correction(self, client, hub_a, made, days):
        assert whose_days(client, hub_a, made) == ["saas:1 Team", "saas:2 Team"]
        corrections = get(client, host(hub_a), "/attendance/corrections", **made)
        assert corrections.status_code == 200, corrections.content
        assert corrections.json()["total"] == 1

    def test_the_key_of_someone_who_sees_only_theirs_reads_its_maker_s_days(self, client, hub_a, made, days):
        maker_becomes_employee(hub_a)

        assert whose_days(client, hub_a, made) == ["saas:1 Team"]

    def test_a_day_corrected_with_a_key_is_signed_by_its_maker_never_by_the_system(self, client, hub_a, made, days):
        with use_hub(hub_a):
            day = Record.objects.get(member__user__username=COLLEAGUE)
        fixed = {
            "record_id": str(day.pk),
            "clock_in_at": MONDAY.isoformat(),
            "clock_out_at": (MONDAY + dt.timedelta(hours=3)).isoformat(),
            "reason": "Forgot to clock out on time",
        }

        corrected = post(client, host(hub_a), f"{RECORDS}/correct", fixed, **made)

        assert corrected.status_code == 200, corrected.content
        with use_hub(hub_a):
            trail = Correction.objects.filter(record=day).latest("created_at")
            assert (trail.is_system, getattr(trail.created_by, "username", None)) == (False, MAKER)
