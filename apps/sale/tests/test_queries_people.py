"""How the till names the people it keeps by their username: the waiter of a kitchen ticket, who made a tip pool. As
everywhere in the Hub, a person whose account has no name is called by the Staff record the business linked to it."""

from django.db import connections
from django.test.utils import CaptureQueriesContext

from apps.sale.queries.people import cashier_name, person_names
from apps.sale.tests.conftest import HUB_DB
from apps.staff.models import Member
from base.tenancy.context import current_alias

pytestmark = HUB_DB


def nameless(make_user, username: str):
    """An invited person: erplora.com named their account by its address."""
    user = make_user(username)
    user.first_name = user.email = f"{username}+qa@example.com"
    user.save()
    return user


def test_each_person_by_their_staff_record_else_what_goes_before_the_at(make_user):
    irene = nameless(make_user, "irene")
    nameless(make_user, "luis")
    Member.objects.create(first_name="Irene", last_name="Propietaria", user=irene.person)

    assert person_names(["irene", "luis", "nobody", ""]) == {"irene": "Irene Propietaria", "luis": "luis+qa"}


def test_many_people_are_named_with_one_read_of_staff(make_user):
    business = connections[current_alias()]
    nameless(make_user, "irene")
    person_names(["irene"])  # the first read of a test also warms what every read shares
    with CaptureQueriesContext(business) as one:
        person_names(["irene"])
    for username in ("luis", "marta", "olga"):
        Member.objects.create(first_name=username.title(), last_name="QA", user=nameless(make_user, username).person)

    with CaptureQueriesContext(business) as four:
        names = person_names(["irene", "luis", "marta", "olga"])

    assert staff_reads(one) > 0
    assert (names["olga"], staff_reads(four)) == ("Olga QA", staff_reads(one))


def staff_reads(queries: CaptureQueriesContext) -> int:
    return sum('"staff_member"' in query["sql"] for query in queries.captured_queries)


def test_the_cashier_of_a_receipt_is_named_by_their_staff_record_and_never_by_their_address(make_user):
    irene = nameless(make_user, "irene")
    nameless(make_user, "luis")
    Member.objects.create(first_name="Irene", last_name="Propietaria", user=irene.person)

    assert [cashier_name(who) for who in ("irene", "luis", "nobody", "")] == ["Irene Propietaria", "", "", ""]


def test_what_goes_before_the_at_of_an_address_is_no_name_for_a_customer_s_paper(make_user):
    irene = make_user("saas:7")
    irene.first_name, irene.email = "irene+qa", "irene+qa@example.com"
    irene.save()

    assert cashier_name("saas:7") == ""
