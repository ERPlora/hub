"""Who performs each service (SERVICE-F31, F32): a professional assigned, changed and removed, and every service of a
professional released at once; the professional's record is locked first, so two writes never fight over the «main
service».
"""

from django.utils import timezone
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation
from live.outbox import record_event

from apps.service import events
from apps.service.models.catalog import Assignment
from apps.service.queries.assignments import ASSIGNMENT_NOT_FOUND, load_assignment
from apps.service.queries.catalog import find_service
from apps.service.queries.reads import SYSTEM
from apps.service.schemas.assignments import (
    AssignIn,
    AssignmentOut,
    AssignmentPatchIn,
    AssignmentRefIn,
    MemberReleaseIn,
    ReleasedOut,
)
from apps.service.schemas.fields import DeletedOut
from apps.service.services.writes import _changes
from apps.staff.models import Member
from apps.staff.queries.reads import resolve_member


def _demote_other_primaries(member: Member, keep) -> None:
    Assignment.objects.filter(member=member, is_primary=True).exclude(pk=keep).update(
        is_primary=False, updated_at=timezone.now()
    )


def _assignment_payload(assignment: Assignment) -> dict:
    return {
        "id": str(assignment.id),
        "service_id": str(assignment.service_id),
        "member_id": str(assignment.member_id),
    }


@operation(
    "service.assignment.assign",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="service.change_service",
    input=AssignIn,
    output=AssignmentOut,
    expose_api=True,
    confirm=Confirm(check=("service.service.find", "service.member.find")),
)
def assign(ctx: OperationContext, data: AssignIn) -> dict:
    """Assigns a professional of Staff to a service, with their own duration and price if they have them.

    Assigning someone who already performs the service changes their own duration and price instead of adding another
    assignment."""
    service_id = find_service(data.service_id, data.service).pk
    member = resolve_member(data.member_id, data.member, lock=True)
    # The assignment is locked before the service is held, in the order the Hub admin's deletion of the
    # service takes them (its assignments, then itself): the other way round, each waited for the other.
    assignment = (
        Assignment.objects.select_for_update()
        .filter(service_id=service_id, member=member)
        .first()
    )
    service = find_service(service_id, None, hold=True)
    created = assignment is None
    if created:
        assignment = Assignment(service=service, member=member)
    assignment.custom_duration = data.custom_duration
    assignment.custom_price = data.custom_price
    # Assigning someone again changes their main service only when it is said.
    if created or "is_primary" in data.model_fields_set:
        assignment.is_primary = data.is_primary
    assignment.is_active = True
    if assignment.is_primary:
        _demote_other_primaries(member, keep=assignment.pk)
    assignment.save()
    name = events.ASSIGNMENT_ASSIGNED if created else events.ASSIGNMENT_UPDATED
    record_event(ctx, name, _assignment_payload(assignment))
    return load_assignment(assignment.id)


def _locked_assignment(assignment_id) -> Assignment:
    """An assignment of a live professional, the professional's record locked first and then its row."""
    found = (
        Assignment.objects.exclude(member__status=Member.Status.TERMINATED)
        .filter(pk=assignment_id)
        .first()
    )
    if found is None:
        raise NotFound(str(ASSIGNMENT_NOT_FOUND), code="service.assignment_not_found")
    resolve_member(found.member_id, None, lock=True)
    assignment = Assignment.objects.select_for_update().filter(pk=assignment_id).first()
    if assignment is None:
        raise NotFound(str(ASSIGNMENT_NOT_FOUND), code="service.assignment_not_found")
    return assignment


@operation(
    "service.assignment.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="service.change_service",
    input=AssignmentPatchIn,
    output=AssignmentOut,
    expose_api=True,
)
def update_assignment(ctx: OperationContext, data: AssignmentPatchIn) -> dict:
    """Changes a professional's assignment to a service: their own duration or price, whether it is their main service,
    or whether the assignment is on.

    Only the fields sent change; null on the duration or the price goes back to the service's. The assignment's id comes
    from service.assignment.list."""
    assignment = _locked_assignment(data.id)
    sent = data.model_fields_set
    values = {
        field: getattr(data, field)
        for field in ("custom_duration", "custom_price")
        if field in sent
    }
    values |= {
        field: getattr(data, field)
        for field in ("is_primary", "is_active")
        if getattr(data, field) is not None
    }
    changes = _changes(assignment, values)
    if changes:
        if changes.get("is_primary"):
            _demote_other_primaries(assignment.member, keep=assignment.pk)
        for field, value in changes.items():
            setattr(assignment, field, value)
        assignment.save()
        record_event(ctx, events.ASSIGNMENT_UPDATED, _assignment_payload(assignment))
    return load_assignment(assignment.id)


@operation(
    "service.assignment.remove",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="service.change_service",
    input=AssignmentRefIn,
    output=DeletedOut,
    expose_api=True,
)
def remove_assignment(ctx: OperationContext, data: AssignmentRefIn) -> dict:
    """Removes a professional from a service: they no longer perform it.

    The assignment's id comes from service.assignment.list, by the service or the professional."""
    assignment = _locked_assignment(data.id)
    payload = _assignment_payload(assignment)
    assignment.delete()
    record_event(ctx, events.ASSIGNMENT_REMOVED, payload)
    return {"id": data.id}


@operation(
    "service.assignment.release_member",
    kind="command",
    permission=SYSTEM,
    input=MemberReleaseIn,
    output=ReleasedOut,
)
def release_member(ctx: OperationContext, data: MemberReleaseIn) -> dict:
    """Takes a professional who left the team off every service they performed."""
    assignments = list(
        Assignment.objects.select_for_update().filter(member_id=data.id).order_by("id")
    )
    for assignment in assignments:
        payload = _assignment_payload(assignment)
        assignment.delete()
        record_event(ctx, events.ASSIGNMENT_REMOVED, payload)
    return {"removed": len(assignments)}
