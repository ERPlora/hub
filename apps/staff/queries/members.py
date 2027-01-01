"""The directory, a record, a person's own, the pay sheet and the staff figures (STAFF-F08, F09, F20, F21, F23)."""


from uuid import UUID

from django.db.models import Count, Q, QuerySet, Value
from django.db.models.functions import Concat
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.staff.models import Member, TimeOff
from apps.staff.schemas.fields import MemberDetailIn, MemberOfIn
from apps.staff.schemas.members import (
    CompensationListIn,
    CompensationPage,
    CurrentMemberIn,
    CurrentMemberOut,
    CurrentMemberRecordOut,
    MemberDetailOut,
    MemberListIn,
    MemberPage,
    MemberStatsIn,
    MemberStatsOut,
    MineIn,
    MineOut,
    TerminateIn,
)
from base.ordering import list_order_for
from base.permissions import require_any
from base.queries.custom_field_lists import narrowed, saying, with_values
from base.queries.custom_fields import shown_on
from base.sensitive import VIEW_TEAM_CONTACT
from base.text_search import contains_text

from .reads import _page, business_today, last_day, live_members, own_member, resolve_member
from .time_off_reads import _away_on, live_time_off

# The model columns behind each sort key of the schemas.
MEMBER_ORDER = {
    "name": ("first_name", "last_name"),
    "first_name": ("first_name",),
    "last_name": ("last_name",),
    "role_name": ("role__name",),
    "status": ("status",),
    "is_bookable": ("is_bookable",),
    "hire_date": ("hire_date",),
    "color": ("color",),
    "user_id": ("user_id",),
    "id": (),
}
# The filters of the directory that search their column's text, and the model lookup behind each of the others; a
# filter left out keeps every record.
MEMBER_TEXT_FILTERS = ("first_name", "last_name", "email", "phone")
MEMBER_FILTERS = {
    "status": "status",
    "role_id": "role_id",
    "role_name": "role__name__iexact",
    "is_bookable": "is_bookable",
    "hire_date_from": "hire_date__gte",
    "hire_date_to": "hire_date__lte",
    "color": "color__iexact",
    "user_id": "user_id",
}
NO_FILTER = (None, "")
# The columns the directory's search looks into, and the contact ones only for whoever sees the team's contact.
MEMBER_SEARCH = ("search_name", "employee_number", "role__name")
CONTACT_SEARCH = ("email", "phone")


@operation(
    "staff.member.list",
    kind="query",
    permission="staff.view",
    input=MemberListIn,
    output=MemberPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "who works on the team?",
                "list the active staff",
                "show me the staff with their roles",
            ),
            "es": (
                "¿quién trabaja en el equipo?",
                "lista de empleados activos",
                "muéstrame la plantilla con sus roles",
            ),
        },
        "description": "Lists the staff members (the directory) with their status and role, and their hourly rate "
        "only to whoever may see the pay."
    },
)
def list_members(ctx: OperationContext, params: MemberListIn) -> dict:
    """Lists the staff members (the team directory) with their status, role and contact details, filtered (also by
    custom fields) and sorted, in pages of up to 100.

    The hourly rate comes only to whoever may see the team's pay, and the email and phone only to whoever may see
    the team's contact details. Terminated records are never listed; the pay sheet is staff.member.compensation."""
    members = filter_members(ctx, live_members(), params)
    found = _page(members.order_by(*list_order_for(params.sort, columns=MEMBER_ORDER, nulls_last=True)), params)
    with_values(ctx, Member, found["rows"])
    return found


def filter_members(ctx: OperationContext, members: QuerySet[Member], params: MemberListIn) -> QuerySet[Member]:
    """The directory's search and filters, shared by the pay sheet so both give the same rows. The search looks into
    the email and the phone, and into the custom fields, only for whoever sees each."""
    members = members.annotate(search_name=Concat("first_name", Value(" "), "last_name"))
    if params.search:
        columns = MEMBER_SEARCH + (CONTACT_SEARCH if ctx.has(VIEW_TEAM_CONTACT) else ())
        members = members.filter(contains_text(params.search, *columns) | saying(ctx, Member, params.search))
    for column in MEMBER_TEXT_FILTERS:
        if getattr(params, column):
            members = members.filter(contains_text(getattr(params, column), column))
    given = {name: getattr(params, name) for name in MEMBER_FILTERS}
    members = members.filter(**{MEMBER_FILTERS[name]: value for name, value in given.items() if value not in NO_FILTER})
    return narrowed(ctx, members, params.field_filters)


@operation(
    "staff.member.detail",
    kind="query",
    permission="staff.view",
    input=MemberDetailIn,
    output=MemberDetailOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "Lucía's staff record: role, status and phone",
                "Pablo's contact details",
                "what role does Ana have and is she still active?",
            ),
            "es": (
                "¿qué datos tiene la ficha de Lucía?",
                "datos de contacto de Pablo",
                "¿qué rol tiene Ana y sigue activa?",
            ),
        },
        "description": "Returns the record of one staff member, by id or by name; never their pay."
    },
)
def member_detail(ctx: OperationContext, data: MemberDetailIn) -> Member:
    """Returns one staff member's record, named by id or by name, never with their pay. It has their contact details,
    role, status, whether they take appointments, hire date, specialties, biography and custom fields.

    The email and phone come only to whoever may see the team's contact details, and the custom fields only to whoever
    manages the records. The pay is staff.member.compensation."""
    return with_fields(ctx, resolve_member(data.id, data.member))


def with_fields(ctx: OperationContext, member: Member) -> Member:
    """``member`` with its ``custom_fields`` (a ``MemberDetailOut``)."""
    member.custom_fields = shown_on(ctx, member)
    return member


def load_detail(ctx: OperationContext, member_id: UUID) -> Member:
    """A live record as a ``MemberDetailOut``; services returns it after a write."""
    return with_fields(ctx, resolve_member(member_id, None))


#: Who changes, deactivates or ends a record, and who creates a person's schedule or time off: what the reads of the
#: person each of those writes takes ask for, no more.
RECORD_PERMISSIONS = ("staff.change_member", "staff.delete_member")
HOLDER_PERMISSIONS = ("staff.manage_settings", "staff.manage_time_off")


# Not assistant tools: the person a write takes by their id or by what was said of them, found as the write finds them;
# its card names the one found, and the write checks it with the same read before the card.
@operation(
    "staff.member.find",
    kind="query",
    permission=None,  # either of RECORD_PERMISSIONS, checked below
    input=MemberDetailIn,
    output=CurrentMemberRecordOut,
    ai=INTERNAL,
)
def find_member(ctx: OperationContext, data: MemberDetailIn) -> Member:
    """The person a change or a deactivation acts on."""
    require_any(ctx, RECORD_PERMISSIONS)
    return resolve_member(data.id, data.member)


@operation(
    "staff.member.leaving",
    kind="query",
    permission="staff.delete_member",
    input=TerminateIn,
    output=CurrentMemberRecordOut,
    ai=INTERNAL,
)
def find_leaving(ctx: OperationContext, data: TerminateIn) -> Member:
    """The person a termination acts on, and its last day: never a later one than today."""
    member = resolve_member(data.id, data.member)
    last_day(data.termination_date)
    return member


@operation(
    "staff.member.holder",
    kind="query",
    permission=None,  # either of HOLDER_PERMISSIONS, checked below
    input=MemberOfIn,
    output=CurrentMemberRecordOut,
    ai=INTERNAL,
)
def find_holder(ctx: OperationContext, data: MemberOfIn) -> Member:
    """The person a new schedule or a new time off is for."""
    require_any(ctx, HOLDER_PERMISSIONS)
    return resolve_member(data.member_id, data.member)


@operation(
    "staff.member.mine",
    kind="query",
    permission="staff.view",
    input=MineIn,
    output=MineOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "what is my own staff record?",
                "how much do I earn per hour and what is my commission?",
                "my details linked to my user",
            ),
            "es": (
                "¿qué ficha de empleado es la mía?",
                "mi comisión y lo que gano por hora",
                "mis datos vinculados a mi usuario",
            ),
        },
        "description": "Returns the staff record of the current user, with their own hourly rate and "
        "commission; empty when the user has no record."
    },
)
def my_record(ctx: OperationContext, data: MineIn) -> dict:
    """Returns the signed-in user's own staff record, with their own contact details, hourly rate and commission;
    member is null when the user has no record.

    The team's records are staff.member.detail; the id and name alone, staff.member.current."""
    return {"member": own_member(ctx)}


# Not an assistant tool: the till's own record (the assistant reads it with staff.member.mine).
@operation(
    "staff.member.current",
    kind="query",
    # No Staff permission: whoever holds the session may know their own record, and a cashier who does
    # not see the team still sells as herself (SALE-F16). Only the id and the name: never the pay.
    permission=None,
    input=CurrentMemberIn,
    output=CurrentMemberOut,
    ai=INTERNAL,
)
def current_record(ctx: OperationContext, data: CurrentMemberIn) -> dict:
    """Returns the id and the name of the staff record linked to the signed-in user, or null without one; never
    their pay or contact details.

    It needs no Staff permission, so a cashier who does not see the team still sells under her own name. The whole
    record with its pay is staff.member.mine."""
    return {"member": own_member(ctx)}


@operation(
    "staff.member.compensation",
    kind="query",
    permission="staff.view_compensation",
    input=CompensationListIn,
    output=CompensationPage,
    ai={
        "asks": {
            "en": (
                "how much does each person earn per hour?",
                "hourly rates and HR notes",
                "show me Pablo's hourly rate, commission and private notes",
            ),
            "es": (
                "¿cuánto gana por hora cada persona?",
                "lo que gana cada uno por hora y sus notas internas",
                "enséñame el sueldo y las notas privadas de Pablo",
            ),
        },
        "description": "Lists the hourly rate, commission and private HR notes of the staff members."
    },
)
def compensation(ctx: OperationContext, params: CompensationListIn) -> dict:
    """Lists the pay of the staff members: hourly rate, commission rate and private HR notes, with the record id and
    the user id a person's sales can carry.

    It takes the same filters, sort and pages as staff.member.list, so a screen reads the pay of exactly the rows it
    shows; id narrows it to one person."""
    members = filter_members(ctx, live_members(), params)
    if params.id:
        members = members.filter(pk=params.id)
    return _page(members.order_by(*list_order_for(params.sort, columns=MEMBER_ORDER, nulls_last=True)), params)


@operation(
    "staff.member.stats",
    kind="query",
    permission="staff.view",
    input=MemberStatsIn,
    output=MemberStatsOut,
    ai={
        "asks": {
            "en": (
                "how many active staff are there?",
                "summary: active, on leave and away today",
                "how many time-off requests are waiting for approval?",
            ),
            "es": (
                "¿cuántos empleados activos hay?",
                "resumen: activos, de baja y ausentes hoy",
                "¿cuántas ausencias faltan por aprobar?",
            ),
        },
        "description": "Returns staff statistics: members by status, members away today and time-off "
        "requests waiting for an answer."
    },
)
def member_stats(ctx: OperationContext, data: MemberStatsIn) -> dict:
    """Counts the team: staff members by status, how many are away today on approved time off and how many time-off
    requests wait for an answer.

    Terminated records are not counted."""
    counts = live_members().aggregate(
        total=Count("id"),
        active=Count("id", filter=Q(status=Member.Status.ACTIVE)),
        on_leave=Count("id", filter=Q(status=Member.Status.ON_LEAVE)),
        inactive=Count("id", filter=Q(status=Member.Status.INACTIVE)),
    )
    away = _away_on(business_today()).values("member_id").distinct().count()
    pending = live_time_off().filter(status=TimeOff.Status.PENDING).count()
    return {**counts, "absent_today": away, "pending_time_off": pending}
