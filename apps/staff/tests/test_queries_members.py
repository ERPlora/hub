"""The directory, a record, a person's own, the pay sheet and the statistics of the staff (STAFF-F08, F09, F21, F23)."""

import base64
import datetime as dt
import json
from decimal import Decimal

import pytest
from django.apps import apps
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get

from apps.staff.models import Member, TimeOff
from apps.staff.queries.members import list_members
from apps.staff.schemas.fields import MemberRefIn
from apps.staff.schemas.members import CompensationListIn, CurrentMemberIn, MemberListIn, MemberStatsIn, MineIn

from base.schemas.list_export import ListExportIn

from .conftest import HUB_DB, LATE_EVENING_UTC, TERMINATED, ctx_for, make_member, make_role, make_time_off, run, t, today

pytestmark = HUB_DB


# staff.member.list (STAFF-F09)


def members(role="hub_admin", **params):
    return list_members(ctx_for(role), MemberListIn(**params))


def test_empty_directory():
    assert members().model_dump() == {"rows": [], "total": 0, "limit": 50, "offset": 0}


def test_the_directory_by_name_without_terminated_records(make_user):
    stylist = make_role("Stylist")
    account = make_user("bea")
    bea = make_member(
        "Bea",
        "Ruiz",
        role=stylist,
        user=account.person,
        email="bea@example.com",
        hire_date=dt.date(2026, 1, 15),
    )
    ana = make_member("Ana", "López", status=Member.Status.ON_LEAVE, is_bookable=False)
    make_member("Carla", "Gil", status=TERMINATED)

    page = members()

    assert [row.id for row in page.rows] == [ana.id, bea.id]
    assert page.total == 2
    row = page.rows[1]
    assert (
        row.full_name,
        row.role_id,
        row.role_name,
        row.user_id,
        row.email,
        row.hire_date,
    ) == (
        "Bea Ruiz",
        stylist.id,
        "Stylist",
        account.person.id,
        "bea@example.com",
        dt.date(2026, 1, 15),
    )
    assert (page.rows[0].status, page.rows[0].is_bookable, page.rows[0].role_name) == (
        "on_leave",
        False,
        None,
    )


def test_search_ignores_case_across_name_contact_number_and_position():
    make_member(
        "Ana", "López", email="ana@shop.es", phone="600111222", employee_number="E-7"
    )
    make_member("Bea", "Ruiz", role=make_role("Barber"))
    make_member("Carla", "Gil")

    def found(search):
        return [row.first_name for row in members(search=search).rows]

    assert found("ANA LÓ") == ["Ana"]
    assert found("lópez") == ["Ana"]
    assert found("shop.es") == ["Ana"]
    assert found("1112") == ["Ana"]
    assert found("e-7") == ["Ana"]
    assert found("barb") == ["Bea"]
    assert found("nobody") == []


def test_filters_by_status_position_and_bookable():
    barber = make_role("Barber")
    make_member("Ana", status=Member.Status.INACTIVE, is_bookable=False)
    make_member("Bea", role=barber)
    make_member("Carla", role=barber, is_bookable=False)

    assert [row.first_name for row in members(status="inactive").rows] == ["Ana"]
    assert [row.first_name for row in members(role_id=barber.id).rows] == [
        "Bea",
        "Carla",
    ]
    page = members(role_id=barber.id, is_bookable=True)
    assert ([row.first_name for row in page.rows], page.total) == (["Bea"], 1)


def test_pages_are_stable_with_id_as_tie_break():
    created = [make_member("Ana", "López") for _ in range(5)]
    pages = [members(limit=2, offset=offset) for offset in (0, 2, 4)]
    assert [row.id for page in pages for row in page.rows] == sorted(
        member.id for member in created
    )


def test_an_employee_reads_the_directory_and_a_stranger_does_not():
    make_member()
    assert members(role="hub_employee").total == 1
    with pytest.raises(PermissionDenied):
        members(role="nobody")


def test_the_old_tables_filters():
    stylist = make_role("Stylist")
    ana = make_member("Ana", "López", email="ana@shop.es", phone="600", role=stylist, hire_date=dt.date(2025, 1, 10), color="#ff0000")
    bea = make_member("Bea", "Ruiz", email="bea@mail.com", phone="700", hire_date=dt.date(2026, 3, 1))

    def ids(**params):
        return [row.id for row in members(**params).rows]

    assert ids(first_name="an") == [ana.id]
    assert ids(last_name="RUI") == [bea.id]
    assert ids(email="mail.com") == [bea.id]
    assert ids(phone="70") == [bea.id]
    assert ids(role_name="stylist") == [ana.id]
    assert ids(hire_date_from=dt.date(2026, 1, 1)) == [bea.id]
    assert ids(hire_date_to=dt.date(2025, 12, 31)) == [ana.id]
    assert ids(color="#FF0000") == [ana.id]


def test_the_directory_by_its_linked_user(make_user):
    account = make_user("ana")
    ana = make_member("Ana", user=account.person)
    make_member("Bea")
    assert [row.id for row in members(user_id=account.person.id).rows] == [ana.id]


def test_every_column_sorts_both_ways_with_id_as_the_tie_break():
    ana = make_member("Ana", "Zamora", hire_date=dt.date(2026, 1, 1))
    bea = make_member("Bea", "Alonso", hire_date=dt.date(2025, 1, 1))
    carla = make_member("Carla", "Alonso")

    def order(sort):
        return [row.id for row in members(sort=sort).rows]

    assert order("name") == [ana.id, bea.id, carla.id]
    assert order("-name") == [carla.id, bea.id, ana.id]
    assert order("last_name") == [bea.id, carla.id, ana.id]
    # A missing date goes last whichever the direction, so the dated rows lead.
    assert order("hire_date") == [bea.id, ana.id, carla.id]
    assert order("-hire_date") == [ana.id, bea.id, carla.id]
    assert order("id") == sorted([ana.id, bea.id, carla.id])


# staff.member.detail


def test_detail():
    member = make_member(
        role=make_role("Stylist"),
        specialties="color",
        bio="Ten years",
    )
    detail = run("staff.member.detail", MemberRefIn(id=member.id), "hub_employee")
    assert (
        detail.id,
        detail.role_name,
        detail.specialties,
        detail.bio,
    ) == (
        member.id,
        "Stylist",
        "color",
        "Ten years",
    )
    assert "booking_buffer" not in detail.model_dump()


# staff.member.find (STAFF-F02, STAFF-F05), staff.member.leaving (STAFF-F06) and staff.member.holder (STAFF-F13,
# STAFF-F17), hub#3364: the person a change, a deactivation or a leaving acts on, and the person a new schedule or time
# off is for, checked before the assistant's card as those writes find them, asking no more than the writes they check
# ask for.

#: Each read, the datum it takes a person's id by, and the permissions of the writes it checks.
FINDS = [
    ("staff.member.find", "id", ("staff.change_member", "staff.delete_member")),
    ("staff.member.leaving", "id", ("staff.delete_member",)),
    ("staff.member.holder", "member_id", ("staff.manage_settings", "staff.manage_time_off")),
]


def find(read: str, permissions: set[str] | None = None, **data):
    op = get(read)
    return op(ctx_for(permissions=permissions), op.input.model_validate(data))


@pytest.mark.parametrize(("read", "by_id", "_"), FINDS)
def test_the_person_said_by_words_or_by_id_is_found_by_their_whole_name(read, by_id, _):
    luis = make_member("Luis", "Gómez")
    make_member("Ana", "López")
    expected = {"id": luis.id, "full_name": "Luis Gómez"}
    assert find(read, member="luis").model_dump() == expected
    assert find(read, **{by_id: str(luis.id)}).model_dump() == expected


@pytest.mark.parametrize(("read", "_", "__"), FINDS)
def test_words_several_people_fit_are_refused_naming_them(read, _, __):
    make_member("Ana", "López")
    make_member("Ana", "Ruiz")
    with pytest.raises(Conflict) as refused:
        find(read, member="ana")
    assert refused.value.code == "staff.ambiguous_member"
    assert "Ana López, Ana Ruiz" in str(refused.value)


@pytest.mark.parametrize(("read", "_", "__"), FINDS)
def test_words_nobody_live_fits_are_not_found(read, _, __):
    make_member("Marta", "Gil", status=TERMINATED)
    with pytest.raises(NotFound):
        find(read, member="marta")


@pytest.mark.parametrize(("read", "_", "permissions"), FINDS)
def test_whoever_may_run_a_write_it_checks_finds_the_person_without_seeing_the_team(read, _, permissions):
    make_member("Luis", "Gómez")
    for permission in permissions:
        assert find(read, {"base.view_home", permission}, member="luis").full_name == "Luis Gómez"
    with pytest.raises(PermissionDenied):
        find(read, {"base.view_home", "staff.view"}, member="luis")


@pytest.mark.parametrize(("read", "_", "permissions"), FINDS)
def test_every_other_permission_of_staff_together_finds_nobody(read, _, permissions):
    """Open to the writes it checks and to no other: whoever adds people, sees the team and its pay or asks for their
    own time off hears nobody's name from it."""
    make_member("Luis", "Gómez")
    others = set(apps.get_app_config("staff").permissions) - set(permissions)
    assert {"staff.view", "staff.add_member", "staff.request_time_off"} <= others
    with pytest.raises(PermissionDenied):
        find(read, {"base.view_home", *others}, member="luis")


def test_a_leaving_after_the_business_day_is_refused_before_the_card(frozen_now):
    """hub#4406: the last day the termination checks, as the write does, before the person's yes: the business's day
    (already the 19th in Madrid) is one, the next is refused."""
    frozen_now(LATE_EVENING_UTC)
    make_member("Ana", "López")
    with pytest.raises(Conflict) as refused:
        find("staff.member.leaving", member="ana", termination_date="2026-08-20")
    assert (refused.value.code, set(refused.value.fields)) == ("staff.termination_date_in_future", {"termination_date"})
    assert find("staff.member.leaving", member="ana", termination_date="2026-08-19").full_name == "Ana López"


# staff.member.mine (STAFF-F08)


def test_mine_is_the_callers_own_record_with_their_own_pay(make_user):
    ana_user, bea_user = make_user("ana"), make_user("bea")
    ana = make_member(
        "Ana", user=ana_user.person, hourly_rate=1500, commission_rate=Decimal("12.5")
    )
    make_member("Bea", user=bea_user.person, hourly_rate=9900)
    make_member("Carla")

    mine = run("staff.member.mine", MineIn(), "hub_employee", actor=ana_user).member

    assert (mine.id, mine.hourly_rate, mine.commission_rate) == (
        ana.id,
        1500,
        Decimal("12.50"),
    )


def test_mine_is_empty_without_a_live_linked_record(make_user):
    linked, unlinked = make_user("ana"), make_user("bea")
    make_member("Ana", user=linked.person, status=TERMINATED)
    for actor in (linked, unlinked, "system"):
        assert (
            run("staff.member.mine", MineIn(), "hub_employee", actor=actor).member
            is None
        )


# staff.member.current (SALE-F16: who «Me» is at the till)


def test_current_is_the_id_and_name_of_the_callers_own_record_without_any_staff_permission(make_user):
    ana_user, bea_user = make_user("ana"), make_user("bea")
    ana = make_member("Ana", user=ana_user.person, hourly_rate=1500, commission_rate=Decimal("12.5"))
    make_member("Bea", user=bea_user.person)
    make_member("Carla")

    # A cashier may sell without seeing the team: her own record is no secret to her.
    current = run("staff.member.current", CurrentMemberIn(), actor=ana_user, permissions={"sale.take_payment"})

    assert current.model_dump() == {"member": {"id": ana.id, "full_name": "Ana López"}}


def test_current_is_empty_without_a_live_linked_record_or_a_user_behind_the_session(make_user):
    linked, unlinked = make_user("ana"), make_user("bea")
    make_member("Ana", user=linked.person, status=TERMINATED)
    for actor in (linked, unlinked, "system", "tester"):
        assert run("staff.member.current", CurrentMemberIn(), actor=actor, permissions=set()).member is None


def test_current_names_a_record_that_is_inactive_or_on_leave_and_still_sells(make_user):
    away, idle = make_user("ana"), make_user("bea")
    ana = make_member("Ana", user=away.person, status=Member.Status.ON_LEAVE)
    bea = make_member("Bea", user=idle.person, status=Member.Status.INACTIVE)
    assert run("staff.member.current", CurrentMemberIn(), actor=away).member.id == ana.id
    assert run("staff.member.current", CurrentMemberIn(), actor=idle).member.id == bea.id


def directory_file(role: str) -> list[str]:
    """The directory downloaded as a CSV by ``role``, its name and «Rate/h» asked as the table asks them."""
    asked = ListExportIn(
        operation="staff.member.list",
        params=json.dumps({"sort": "last_name"}),
        format="csv",
        columns=json.dumps([{"key": "full_name", "label": "Name"}, {"key": "hourly_rate", "label": "Rate/h"}]),
    )
    file = run("base.list.export", asked, role)
    return [line.replace(";", ",") for line in base64.b64decode(file.content_base64).decode("utf-8-sig").splitlines()]


def test_the_downloaded_directory_says_the_hourly_rate_only_to_whoever_sees_the_pay():
    """The list painted «Rate/h» to whoever sees the pay, and its file had no such column: the pay was another read."""
    make_member("Ana", "López", hourly_rate=1250)
    make_member("Bea", "Ruiz")
    assert directory_file("hub_manager") == ["Name,Rate/h", "Ana López,12.50", "Bea Ruiz,0.00"]
    assert directory_file("hub_employee") == ["Name", "Ana López", "Bea Ruiz"]
    assert [row.hourly_rate for row in run("staff.member.list", MemberListIn(), "hub_employee").rows] == [None, None]


# staff.member.compensation (STAFF-F21)


def test_the_pay_sheet_names_both_ids_of_each_person(make_user):
    account = make_user("ana")
    ana = make_member(
        "Ana",
        user=account.person,
        hourly_rate=1500,
        commission_rate=Decimal("15"),
        role=make_role("Stylist"),
        notes="Reviews in March",
    )
    bea = make_member("Bea", status=Member.Status.INACTIVE)
    make_member("Carla", status=TERMINATED, hourly_rate=1)

    page = run("staff.member.compensation", CompensationListIn(), "hub_manager")

    assert [row.model_dump() for row in page.rows] == [
        {
            "id": ana.id,
            "user_id": account.person.id,
            "full_name": "Ana López",
            "role_id": ana.role_id,
            "role_name": "Stylist",
            "status": "active",
            "hourly_rate": 1500,
            "commission_rate": Decimal("15.00"),
            "notes": "Reviews in March",
        },
        {
            "id": bea.id,
            "user_id": None,
            "full_name": "Bea López",
            "role_id": None,
            "role_name": None,
            "status": "inactive",
            "hourly_rate": 0,
            "commission_rate": Decimal("0.00"),
            "notes": "",
        },
    ]


def test_the_pay_sheet_filters_by_record_status_and_name():
    ana = make_member("Ana")
    make_member("Bea", status=Member.Status.INACTIVE)

    assert [
        row.id
        for row in run("staff.member.compensation", CompensationListIn(id=ana.id)).rows
    ] == [ana.id]
    assert [
        row.full_name
        for row in run(
            "staff.member.compensation", CompensationListIn(status="inactive")
        ).rows
    ] == ["Bea López"]
    assert [
        row.full_name
        for row in run(
            "staff.member.compensation", CompensationListIn(search="ana")
        ).rows
    ] == ["Ana López"]


def test_the_pay_sheet_pages_and_sorts_as_the_directory():
    """The Rate/h column reads the pay of exactly the rows on screen: same filters, sort and window."""
    for name, email in (("Ana", "ana@shop.es"), ("Bea", "bea@shop.es"), ("Carla", "carla@else.es"), ("Dora", "dora@shop.es")):
        make_member(name, email=email)
    make_member("Eva", email="eva@shop.es", status=Member.Status.INACTIVE)
    for params in (
        {"search": "shop", "sort": "-name", "limit": 2, "offset": 1},
        {"email": "shop", "status": "active", "sort": "first_name", "limit": 2},
        {"is_bookable": True, "sort": "-first_name", "limit": 100},
    ):
        directory = run("staff.member.list", MemberListIn(**params))
        pay = run("staff.member.compensation", CompensationListIn(**params))
        assert [row.id for row in pay.rows] == [row.id for row in directory.rows], params
        assert pay.total == directory.total, params


def test_an_employee_does_not_see_the_pay_sheet():
    with pytest.raises(PermissionDenied):
        run("staff.member.compensation", CompensationListIn(), "hub_employee")


# staff.member.stats (STAFF-F23)


def test_stats():
    ana = make_member("Ana")
    bea = make_member("Bea", status=Member.Status.ON_LEAVE)
    make_member("Carla", status=Member.Status.INACTIVE)
    gone = make_member("Dora", status=TERMINATED)
    day = today().isoformat()
    # Two approved absences of Ana today count her once.
    make_time_off(
        ana,
        day,
        status=TimeOff.Status.APPROVED,
        is_full_day=False,
        start_time=t("09:00"),
        end_time=t("10:00"),
    )
    make_time_off(
        ana,
        day,
        status=TimeOff.Status.APPROVED,
        is_full_day=False,
        start_time=t("12:00"),
        end_time=t("13:00"),
    )
    make_time_off(bea, day)  # pending: not away, but waiting
    make_time_off(bea, (today() + dt.timedelta(days=3)).isoformat())  # pending
    make_time_off(gone, day, status=TimeOff.Status.APPROVED)
    make_time_off(
        gone, day
    )  # a terminated record's request no longer waits for anybody

    assert run("staff.member.stats", MemberStatsIn(), "hub_employee").model_dump() == {
        "total": 3,
        "active": 1,
        "on_leave": 1,
        "inactive": 1,
        "absent_today": 1,
        "pending_time_off": 2,
    }


def test_empty_stats():
    assert set(run("staff.member.stats", MemberStatsIn()).model_dump().values()) == {0}


def test_absent_today_is_the_business_day(frozen_now):
    frozen_now(LATE_EVENING_UTC)
    starts, ended, also_ended = make_member("Ana"), make_member("Bea"), make_member("Carla")
    make_time_off(starts, "2026-08-19", "2026-08-25", status=TimeOff.Status.APPROVED)
    # Two people ended yesterday: the server's UTC date would count them (2), the business's day counts Ana.
    make_time_off(ended, "2026-08-10", "2026-08-18", status=TimeOff.Status.APPROVED)
    make_time_off(also_ended, "2026-08-18", status=TimeOff.Status.APPROVED)
    assert run("staff.member.stats", MemberStatsIn()).absent_today == 1
