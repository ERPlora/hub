"""Declaring the cash tips received in hand during today's working day (TIP-F07): one per working day of Time clock, the
last declared counts, and it never enters the drawer (that money did not go through it)."""

import datetime as dt

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.sale.queries.business import actor
from apps.tip import events
from apps.tip.models import Declaration
from apps.tip.queries import CURRENT_MEMBER, MEMBER_NOT_LINKED
from apps.tip.queries.days import business_today
from apps.tip.queries.policy import attendance_off
from apps.tip.queries.pools import TO_ADD, refuse_on_settled
from apps.tip.queries.shift_day import SHIFTS
from apps.tip.schemas.split import DeclarationIn, DeclarationOut
from base.operations import call

NO_SHIFT_TODAY = _("You have no clocked working day today.")


def _todays_shift(ctx: OperationContext):
    """The caller's newest working day of today, or of yesterday still open (a bar closing past midnight)."""
    today = business_today()
    asked = {"mine": True, "date_from": today - dt.timedelta(days=1), "date_to": today, "limit": 1}
    page = call(ctx, SHIFTS, asked, unavailable=attendance_off())
    shift = page.rows[0] if page.rows else None
    if shift is None or (shift.work_date != today and shift.clock_out_at is not None):
        raise Conflict(str(NO_SHIFT_TODAY), code="tip.no_shift_today")
    return shift


def _row(declaration: Declaration, member) -> dict:
    return {
        "id": declaration.id,
        "member_id": member.id,
        "member_name": member.full_name,
        "shift_id": declaration.shift_id,
        "day": declaration.day,
        "amount": declaration.amount,
        "created_at": declaration.created_at,
        "updated_at": declaration.updated_at,
    }


@operation(
    "tip.declaration.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tip.add_tip",
    input=DeclarationIn,
    output=DeclarationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("I got 15 € in cash tips this shift", "declare 8 euros of tips in hand"),
            "es": ("hoy me han dado 15 € de propina en efectivo", "declara 8 euros de propinas en mano"),
        },
        "description": "Declare, in cents, the cash tips the caller received in hand during today's working day of Time "
        "clock (those that did not go through the POS). One per working day: declaring again replaces it. It never "
        "enters the drawer and it counts in the day's split. Refused without a working day today, with Time clock off "
        "or when the caller's user has no record of the team.",
        "risk": "normal",
    },
)
def add_declaration(ctx: OperationContext, data: DeclarationIn) -> dict:
    """Declares, in cents, the cash tips the caller received in hand during today's working day, outside the POS. One
    per working day: declaring again replaces it; it never enters the drawer and counts in the day's split."""
    member = call(ctx, CURRENT_MEMBER, {}).member
    if member is None:
        raise Conflict(str(MEMBER_NOT_LINKED), code="tip.member_not_linked")
    shift = _todays_shift(ctx)
    refuse_on_settled(shift.work_date, TO_ADD)
    by = actor(ctx)
    first = {"member_id": member.id, "day": shift.work_date, "amount": data.amount, "created_by": by, "updated_by": by}
    declaration, created = Declaration.objects.select_for_update().get_or_create(shift_id=shift.id, defaults=first)
    before = None if created else {"amount": declaration.amount}
    if not created:
        declaration.amount, declaration.updated_by = data.amount, by
        declaration.save(update_fields=["amount", "updated_by", "updated_at"])
    record_event(
        ctx,
        events.DECLARATION_ADDED,
        {
            "declaration_id": str(declaration.id),
            "member_id": str(member.id),
            "shift_id": str(shift.id),
            "day": declaration.day.isoformat(),
            "amount": declaration.amount,
            "before": before,
        },
    )
    return _row(declaration, member)
