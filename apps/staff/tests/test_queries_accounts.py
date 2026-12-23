"""The accounts a record can hang from: the «Hub user» selector of the form (STAFF-F03)."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import InvalidPayload, PermissionDenied
from live.operations import get

from apps.staff.models import Member
from apps.staff.queries.reads import TERMINATED
from apps.staff.queries.accounts import list_accounts
from apps.staff.schemas.accounts import AccountCheckIn, AccountListIn
from base.models.profile import Profile
from base.services.sessions import ensure_hub_user
from base.tenancy.context import current_alias

from .conftest import HUB_DB, A, B, ctx_for

pytestmark = HUB_DB


def accounts(role="hub_admin", **params):
    return list_accounts(ctx_for(role), AccountListIn(**params))


def test_the_accounts_with_access_to_this_business(make_user):
    marta = make_user("saas:1", host=A.key, role="hub_manager", first_name="Marta")
    eva = make_user("saas:2", host=A.key, role="hub_employee")
    eva.email = "eva@shop.es"
    eva.save()
    ensure_hub_user(eva)  # her next entry brings her person up to date
    make_user("saas:3", host=B.key, first_name="Other business")
    gone = make_user("saas:4", host=A.key, first_name="Deactivated")
    gone.is_active = False
    gone.save()

    page = accounts()

    # Eva has no name anywhere: what goes before the «@» of her address names her, never the address.
    assert [row.model_dump() for row in page.rows] == [
        {"user_id": eva.person.id, "name": "eva"},
        {"user_id": marta.person.id, "name": "Marta"},
    ]
    assert page.total == 2
    assert [row.user_id for row in accounts(search="MAR").rows] == [marta.person.id]
    assert [row.user_id for row in accounts(search="shop.es").rows] == [eva.person.id]


def an_invited_employee(make_user):
    """An employee as erplora.com hands her over: her account named by what goes before the «@» of her address, and
    «QA Empleado» in «My profile», the name Employees and the PIN pad call her by."""
    employee = make_user("saas:2", host=A.key, role="hub_employee", first_name="nombre+empleado")
    employee.email = "nombre+empleado@example.com"
    employee.save()
    employee.person = ensure_hub_user(employee)
    Profile.objects.create(username=employee.username, first_name="QA", last_name="Empleado")
    return employee


def test_each_account_is_named_as_the_rest_of_the_hub_names_that_person(make_user):
    employee = an_invited_employee(make_user)
    owner = make_user("saas:1", host=A.key, role="hub_owner", first_name="Olga Ruiz")

    assert [row.name for row in accounts().rows] == ["Olga Ruiz", "QA Empleado"]
    assert [row.user_id for row in accounts(search="QA Emp").rows] == [employee.person.id]
    assert [row.user_id for row in accounts(search="Olga").rows] == [owner.person.id]
    assert get("staff.account.check")(ctx_for(), AccountCheckIn(user_id=employee.person.id)).name == "QA Empleado"


def test_the_accounts_of_a_page_are_named_by_its_own_queries_however_many_there_are(
    make_user, django_assert_num_queries
):
    business = connections[current_alias()]
    make_user("saas:1", host=A.key, role="hub_owner", first_name="Ana")
    accounts()  # the first read of a test also warms what every read shares
    with CaptureQueriesContext(business) as one:
        accounts()
    for number in (2, 3):
        make_user(f"saas:{number}", host=A.key, role="hub_employee", first_name=f"Person {number}")

    with django_assert_num_queries(len(one), connection=business):
        assert accounts().total == 3


def test_one_account_by_its_user_to_name_the_one_a_record_hangs_from(make_user):
    marta = make_user("saas:1", host=A.key, role="hub_manager", first_name="Marta")
    make_user("saas:2", host=A.key, role="hub_employee", first_name="Eva")
    elsewhere = make_user("saas:3", host=B.key, first_name="Other business")
    gone = make_user("saas:4", host=A.key, first_name="Deactivated")
    gone.is_active = False
    gone.save()

    assert [row.name for row in accounts(user_id=marta.person.id).rows] == ["Marta"]
    # Without access to this business (another one's, or deactivated): nothing to name.
    assert accounts(user_id=elsewhere.person.id).rows == []
    assert accounts(user_id=gone.person.id).rows == []


def test_accounts_for_whoever_adds_or_edits_records():
    assert accounts(role="hub_manager").total == 0
    for permissions in ({"staff.view", "staff.add_member"}, {"staff.view", "staff.change_member"}):
        assert get("staff.account.list")(ctx_for(permissions=permissions), AccountListIn()).total == 0
    with pytest.raises(PermissionDenied) as refused:
        accounts(role="hub_employee")
    assert refused.value.permission == "staff.add_member"


def test_the_account_a_record_would_hang_from_is_checked_for_whoever_adds_or_edits_records(make_user):
    marta = make_user("saas:1", host=A.key, role="hub_manager", first_name="Marta")
    elsewhere = make_user("saas:3", host=B.key, first_name="Other business")
    check = get("staff.account.check")

    assert check(ctx_for(), AccountCheckIn(user_id=marta.person.id)).name == "Marta"
    assert check(ctx_for(), AccountCheckIn()).id is None
    with pytest.raises(InvalidPayload) as refused:
        check(ctx_for(), AccountCheckIn(user_id=elsewhere.person.id))
    assert set(refused.value.fields) == {"user_id"}
    with pytest.raises(PermissionDenied):
        check(ctx_for("hub_employee"), AccountCheckIn(user_id=marta.person.id))


def test_an_account_whose_only_name_is_its_staff_record_is_named_by_it(make_user):
    """erplora.com names an account without a name by its address; the record the business linked to it names that
    person on the PIN pad and in Employees, and so here too."""
    owner = make_user("saas:1", host=A.key, role="hub_owner", first_name="zoe+qa@example.com")
    owner.email = "zoe+qa@example.com"
    owner.save()
    person = ensure_hub_user(owner)
    Member.objects.create(first_name="Irene", last_name="Propietaria", user=person)
    Member.objects.create(first_name="Gone", last_name="Record", user=person, status=TERMINATED)
    make_user("saas:2", host=A.key, role="hub_employee", first_name="Marta")

    # Sorted by the names they show, as a colleague reads them.
    assert [row.name for row in accounts().rows] == ["Irene Propietaria", "Marta"]
    assert [row.user_id for row in accounts(search="Propietaria").rows] == [person.id]
    assert get("staff.account.check")(ctx_for(), AccountCheckIn(user_id=person.id)).name == "Irene Propietaria"
