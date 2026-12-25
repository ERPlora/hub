"""A person of the team whose only name is their Staff record, and how many times a reading asks Staff for its names."""

from django.db import connections
from django.test.utils import CaptureQueriesContext

from apps.staff.models import Member
from base.models import HubUser
from base.operations import current_business_scope
from base.queries.people import staff_names
from base.services.sessions import ensure_hub_user
from base.tenancy.context import current_alias


def named_only_in_staff(user, first_name: str = "Irene", last_name: str = "Propietaria"):
    """``user`` as an invitation leaves them (their account called by what goes before the «@» of their address), with
    the Staff record the business names them by; their person in the business is ``user.person``."""
    user.first_name, user.last_name, user.email = f"{user.username}+qa", "", f"{user.username}+qa@example.com"
    user.save()
    user.person = ensure_hub_user(user)
    Member.objects.create(first_name=first_name, last_name=last_name, user=user.person)
    return user


def staff_reads(queries) -> int:
    """How many of the captured ``queries`` read Staff's records."""
    return sum('FROM "staff_member"' in query["sql"] for query in queries.captured_queries)


def one_read_of_staff() -> int:
    """What :func:`staff_reads` counts when the names of the team are read from Staff a single time."""
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        staff_names(current_business_scope(), HubUser.objects.values_list("username", flat=True))
    return staff_reads(queries)
