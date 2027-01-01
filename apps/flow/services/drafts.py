"""The assistant's drafts (``flow.draft.*``): proposed, dismissed, or used by the automation made from one."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import operation
from live.outbox import record_event

from apps.flow import assistant_card, events, phrasing
from apps.flow.models import Draft, Flow
from apps.flow.queries.drafts import DRAFT_NOT_FOUND, draft_row
from apps.flow.queries.reads import MANAGE
from apps.flow.schemas.drafts import DraftOut, DraftProposeIn, DraftRefIn

from .writes import _actor

DRAFT_DECIDED = _("That draft was already decided.")


def _decide_draft(
    ctx: OperationContext, draft_id, status: str, flow: Flow | None = None
) -> Draft:
    draft = Draft.objects.select_for_update().filter(pk=draft_id).first()
    if draft is None:
        raise NotFound(str(DRAFT_NOT_FOUND))
    if draft.status != Draft.Status.PENDING:
        raise Conflict(str(DRAFT_DECIDED), code="flow.draft_decided")
    draft.status = status
    draft.flow = flow
    draft.decided_by = _actor(ctx)
    draft.decided_at = timezone.now()
    draft.save(update_fields=["status", "flow", "decided_by", "decided_at"])
    return draft


@operation(
    "flow.draft.propose",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=DraftProposeIn,
    output=DraftOut,
    confirm=Confirm(summary=assistant_card.draft),
)
def propose_draft(ctx: OperationContext, data: DraftProposeIn) -> dict:
    """Proposes a draft automation («when X happens, do Y») that waits in Automations for someone to review it: it runs
    nothing and holds no permissions. It has one to eight steps, each an action, a condition or a wait;
    flow.flow.create with its draft_id makes it an automation. When a ready-made automation does it
    (flow.recipe.list), flow.recipe.enable turns that one on instead. What could not be worked out goes in notes,
    each datum by its name on the screens and never by its path."""
    definition = data.definition.model_dump(mode="json", exclude_none=True)
    said = phrasing.Phrasing(ctx.language, tuple(definition["steps"]))
    draft = Draft.objects.create(
        name=data.name,
        definition=definition,
        notes=[phrasing.data_in_words(note, said) for note in data.notes],
        created_by=_actor(ctx),
    )
    record_event(ctx, events.DRAFT_PROPOSED, {"id": str(draft.id)})
    return draft_row(draft)


@operation(
    "flow.draft.dismiss",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=DraftRefIn,
    output=DraftOut,
)
def dismiss_draft(ctx: OperationContext, data: DraftRefIn) -> dict:
    """Discards a draft automation still waiting for review; it is kept as a record. A draft already used or discarded
    cannot be decided again."""
    draft = _decide_draft(ctx, data.id, Draft.Status.DISMISSED)
    record_event(ctx, events.DRAFT_DISMISSED, {"id": str(draft.id)})
    return draft_row(draft)
