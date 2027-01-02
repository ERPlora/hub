"""What an automation carries that the card of a write cannot say by itself, as its editor says it: a condition, and a
text a run fills with its data. The card of the assistant of the browser asks them by the name of a datum
(``base.operation.name``); no route and no assistant tool."""

from django.utils import translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.flow import phrasing
from apps.flow.schemas.card_words import ConditionIn, SaidOut, TextIn

from .catalog import event_choices
from .reads import VIEW


@operation("flow.condition.get", kind="query", permission=VIEW, input=ConditionIn, output=SaidOut, ai=INTERNAL)
def condition_words(ctx: OperationContext, data: ConditionIn) -> dict:
    """«Total greater than or equal to 10000»: each comparison as the editor says it, a value of a list of the event's
    data by its name."""
    with translation.override(ctx.language):
        said = phrasing.current((), event_choices(data.event) if data.event else {})
        clauses = [
            phrasing.describe_clause(path, op, value, said)
            for path, comparisons in data.when.items()
            for op, value in comparisons.items()
        ]
    return {"label": "; ".join(clauses) or None}


@operation("flow.text.get", kind="query", permission=VIEW, input=TextIn, output=SaidOut, ai=INTERNAL)
def text_words(ctx: OperationContext, data: TextIn) -> dict:
    """A text with each datum of the automation it holds by its name between quotation marks, as the editor says it."""
    with translation.override(ctx.language):
        said = phrasing.templated(data.text, phrasing.current())
    return {"label": said if said != data.text.strip() else None}
