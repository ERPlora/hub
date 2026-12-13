"""The special day or the temporary change a write of Schedules takes by the words a person said (its name, its reason
or a date), found as that write finds it: the assistant's card names the one found, and the write checks it with the
same read before its card, so words several records fit, or none, draw no card. No tool and no route."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.permissions import refusal

from apps.schedule.schemas.overrides import OverrideOut, OverrideSaidIn
from apps.schedule.schemas.special_days import SpecialDayOut, SpecialDaySaidIn

from .outputs import override_out, special_day_out
from .references import resolve_override, resolve_special_day

#: What the writes these reads check ask for: correcting the record or deleting it. Either is enough to find it; seeing
#: the hours is not asked, since those writes do not ask it either.
CORRECT_OR_DELETE = ("schedule.change", "schedule.delete")


def _may_correct_or_delete(ctx: OperationContext) -> None:
    if not any(ctx.has(permission) for permission in CORRECT_OR_DELETE):
        raise refusal(CORRECT_OR_DELETE[0])


@operation(
    "schedule.special_day.find",
    kind="query",
    permission=None,  # either of CORRECT_OR_DELETE, checked below: no more than the writes it checks ask for
    input=SpecialDaySaidIn,
    output=SpecialDayOut,
    ai=INTERNAL,
)
def find_special_day(ctx: OperationContext, data: SpecialDaySaidIn) -> dict:
    _may_correct_or_delete(ctx)
    return special_day_out(resolve_special_day(data.id, data.special_day))


@operation(
    "schedule.override.find",
    kind="query",
    permission=None,  # either of CORRECT_OR_DELETE, checked below
    input=OverrideSaidIn,
    output=OverrideOut,
    ai=INTERNAL,
)
def find_override(ctx: OperationContext, data: OverrideSaidIn) -> dict:
    _may_correct_or_delete(ctx)
    return override_out(resolve_override(data.id, data.override))
