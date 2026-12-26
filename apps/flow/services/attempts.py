"""An automation, its copy or its run by hand asked again by the same attempt (FLOW-F09, FLOW-F06, FLOW-F15): the answer
of the first was lost on its way, and the retry gets what the first made instead of making it, or running it, twice."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.flow.models import Flow, FlowRun
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before

FLOW_REUSED = _(
    "The automation %(name)s was already created, as it was before your latest changes. Find it in Automations: saving "
    "again creates another one."
)
COPY_REUSED = _("%(name)s was already made: copying again makes another copy.")
RUN_REUSED = _("%(name)s already ran, as it was before your latest changes: running it again runs it once more.")
REUSED = "flow.attempt_key_reused"


def flow_before(ctx: OperationContext, data: AttemptIn, said=FLOW_REUSED) -> Flow | None:
    """The automation (or the copy, ``said`` with ``COPY_REUSED``) this attempt made."""

    def reused(flow: Flow) -> Conflict:
        with translation.override(ctx.language):
            return Conflict(str(said) % {"name": flow.name}, code=REUSED)

    return done_before(data, lambda key: Flow.objects.filter(attempt_key=key).first(), reused)


def run_before(ctx: OperationContext, data: AttemptIn, flow: Flow) -> FlowRun | None:
    """Asked with the automation locked, so that the same attempt sent at the same time has finished. A run of a version
    the automation has left behind is not what the person asks for now."""

    def reused(run: FlowRun) -> Conflict:
        with translation.override(ctx.language):
            return Conflict(str(RUN_REUSED) % {"name": run.flow.name}, code=REUSED)

    made = done_before(data, lambda key: FlowRun.objects.filter(attempt_key=key).first(), reused)
    if made is not None and made.flow_version != flow.version:
        raise reused(made)
    return made


def keep_attempt(run: FlowRun, data: AttemptIn) -> None:
    """The run remembers the attempt that started it, before any of its steps does anything."""
    if fields := attempt_of(data):
        for field, value in fields.items():
            setattr(run, field, value)
        run.save(update_fields=list(fields))
