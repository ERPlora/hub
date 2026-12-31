"""Why a step failed or a run ended, said when it is read, in the reader's language (FLOW-F16), and an action as
the History names it (``flow.operation.get``)."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation, registry

from apps.flow.phrasing import action_label
from apps.flow.schemas.catalog import OperationNameOut, OperationRefIn

from .problems import HIGH_RISK, HIGH_RISK_CODE, UNKNOWN_ACTION
from .reads import VIEW

NOT_ALLOWED = _("It tried to do something you have not allowed it to do (“%(name)s”).")
UNAVAILABLE = _("“%(name)s” is not available in this business any more (its app is off).")
INVALID_PARAMS = _("“%(name)s” did not accept the data it was given.")
CRASHED = _("Something went wrong while doing “%(name)s”. Nothing of that step was kept.")
LOOP = _("It was started by something its own steps did, so it did nothing.")
CHAIN_TOO_LONG = ngettext_lazy(
    "A chain of %(count)s automation started it, more than the %(max)s allowed, so it did nothing.",
    "A chain of %(count)s automations started it, more than the %(max)s allowed, so it did nothing.",
    "count",
)
FILTER_UNREADABLE = _(
    "Its “Only when…” can no longer be read, so it did nothing. Open it, check “Only when…” and save it again."
)
CONDITION_UNREADABLE = _(
    "This “Only continue if…” can no longer be read. Open the automation, check this step and save it "
    "again."
)
RUN_IF_UNREADABLE = _(
    "The “Only if…” of this step can no longer be read. Open the automation, check this step and save it "
    "again."
)
HTTP_STATUS = _("“%(host)s” answered %(status)s.")
HTTP_BLOCKED = _("“%(host)s” is inside a private network, so it was not called.")
HTTP_FAILED = _("It could not reach “%(host)s”.")
HTTP_TIMEOUT = ngettext_lazy(
    "“%(host)s” did not answer within %(seconds)s second.",
    "“%(host)s” did not answer within %(seconds)s seconds.",
    "seconds",
)
HTTP_INVALID = _("The address of this step is not a plain https address, so it was not called.")
HTTP_HEADER = _(
    "The header “%(header)s” has something that cannot be sent (an accent, a line break, or a space at its start or its "
    "end), so the call was not made."
)
SECRET_GONE = _(
    "The secret “%(name)s” no longer exists, so the call was not made. Save it again in this step."
)
SECRET_UNREADABLE = _(
    "The secret “%(name)s” cannot be opened with this server's key, so the call was not made. Save it "
    "again in this step."
)
SECRETS_KEY_GONE = _("This server cannot use secrets (its encryption key is missing), so the call was not made.")
CANCELLED_PAUSED = _("Cancelled: the automation was paused while it waited.")
CANCELLED_DELETED = _("Cancelled: the automation was deleted.")
CANCELLED_ERASED = _("Cancelled: the customer's personal data were erased.")
ANSWERED_NO = _("Cancelled: %(who)s answered no to “%(title)s”.")
NOBODY_ANSWERED = _("Cancelled: nobody answered “%(title)s” in time.")
ASSISTANT_ROUNDS = ngettext_lazy(
    "The assistant took its %(n)s turn without finishing.",
    "The assistant took its %(n)s turns without finishing.",
    "n",
)
#: Only in the History of the runs from before the agent did these steps, which spent the assistant's messages.
ASSISTANT_QUOTA = _(
    "The assistant's messages of this month are spent. They come back on the 1st; for more, upgrade the plan."
)
AGENT_NOT_IN_PLAN = _(
    "This business has no agent, who does this step: its plan does not include it. Upgrade the plan to have it."
)
AGENT_NOT_IN_DEMOS = _("This step is the agent's, and a demo has no agent.")
AGENT_NOT_ASSIGNED = _("The agent, who does this step, is not assigned to Automations. Assign it in “Agent”.")
AGENT_OFF = _("The Agent app, which does this step, is off. Turn it on in “Apps”.")
AGENT_QUOTA = _("The agent's replies of this month are spent. They come back on the 1st; for more, upgrade the plan.")
ASSISTANT_UNAVAILABLE = _("The assistant could not answer now.")
ASSISTANT_UNREACHABLE = _("It could not reach the assistant on erplora.com.")
ASSISTANT_REFUSED = _("erplora.com's assistant did not take the task.")
ASSISTANT_GONE = _("“%(name)s” is no longer allowed or available, so the assistant's change was not made.")
ASSISTANT_GONE_UNNAMED = _("That action is no longer allowed or available, so the assistant's change was not made.")

#: A change of the assistant no longer granted (code ``flow.not_allowed``), named for a person when it is read.
ASSISTANT_GONE_KEY = "flow.assistant_gone"
#: The reasons that name an action, by the value that keeps its operation and the value its words go in (``say``):
#: the assistant's change nobody said yes to («Cancel a reservation», not the title kept in the automation's
#: language) and every stop at an action's step («Create a task», as Permissions and Try name it). An action that no
#: longer exists, or the address of a call, is said as it was kept.
NAMED_BY_ITS_ACTION = {
    "flow.question_rejected": ("operation", "title"),
    "flow.question_expired": ("operation", "title"),
    HIGH_RISK_CODE: ("name", "name"),
    "flow.not_allowed": ("name", "name"),
    "flow.action_unavailable": ("name", "name"),
    "flow.invalid_params": ("name", "name"),
    "flow.step_crashed": ("name", "name"),
}
#: The engine's own reasons, by name (the code, but where one code says different things): a run and the entry of
#: the step that failed keep the name and its values, and the reason is said when it is read, in the reader's
#: language (FLOW-F16). None says that the run stopped or went on, nor asks to resume it: the same reason is said of a
#: step with «If it fails, carry on», and only the History knows which happened. A name never equals a code it does
#: not say whole: a run kept with its words alone (before names were kept) is said by its code (``say``).
REASONS = {
    HIGH_RISK_CODE: HIGH_RISK,
    "flow.not_allowed": NOT_ALLOWED,
    "flow.action_unavailable": UNAVAILABLE,
    "flow.invalid_params": INVALID_PARAMS,
    "flow.step_crashed": CRASHED,
    "flow.loop": LOOP,
    "flow.chain_too_long": CHAIN_TOO_LONG,
    "flow.filter_unreadable": FILTER_UNREADABLE,
    "flow.condition_unreadable": CONDITION_UNREADABLE,
    "flow.run_if_unreadable": RUN_IF_UNREADABLE,
    "flow.http_status": HTTP_STATUS,
    "flow.http_blocked": HTTP_BLOCKED,
    "flow.http_failed": HTTP_FAILED,
    "flow.http_timeout": HTTP_TIMEOUT,
    "flow.http_url_invalid": HTTP_INVALID,
    "flow.http_header_invalid": HTTP_HEADER,
    "flow.secret_not_found": SECRET_GONE,
    "flow.secret_unreadable": SECRET_UNREADABLE,
    "flow.secrets_key_missing": SECRETS_KEY_GONE,
    "flow.paused": CANCELLED_PAUSED,
    "flow.deleted": CANCELLED_DELETED,
    "flow.customer_erased": CANCELLED_ERASED,
    "flow.question_rejected": ANSWERED_NO,
    "flow.question_expired": NOBODY_ANSWERED,
    "flow.assistant_too_many_rounds": ASSISTANT_ROUNDS,
    "flow.assistant_quota_exceeded": ASSISTANT_QUOTA,
    "flow.agent_not_in_plan": AGENT_NOT_IN_PLAN,
    "flow.agent_not_in_demos": AGENT_NOT_IN_DEMOS,
    "flow.agent_not_assigned": AGENT_NOT_ASSIGNED,
    "flow.agent_off": AGENT_OFF,
    "flow.agent_quota_exceeded": AGENT_QUOTA,
    "flow.assistant_unavailable": ASSISTANT_UNAVAILABLE,
    "flow.assistant_unreachable": ASSISTANT_UNREACHABLE,
    "flow.assistant_refused": ASSISTANT_REFUSED,
    ASSISTANT_GONE_KEY: ASSISTANT_GONE,
}
@operation(
    "flow.operation.get",
    kind="query",
    permission=VIEW,
    input=OperationRefIn,
    output=OperationNameOut,
    ai=INTERNAL,
)
def operation_name(ctx: OperationContext, data: OperationRefIn) -> dict:
    """The label of a permission on a grant's card, as the History names that operation; no route and no assistant tool."""
    op = registry.get(data.operation)
    if op is None:
        raise NotFound(str(UNKNOWN_ACTION) % {"name": data.operation})
    return {"operation": op.name, "label": action_label(op, ctx.language)}


def say(reason: dict, said: str = "") -> str:
    """Why a step failed or a run ended, in the active language: the engine's own words for a reason it named
    (``{"key", "values"}``); ``said`` — what an action of another app answered, as it answered, or a reason kept
    before its values were — for anything else."""
    key = reason.get("key")
    words = REASONS.get(key)
    if words is None:
        return said
    values = dict(reason.get("values") or {})
    if key == ASSISTANT_GONE_KEY:
        # The action it wanted, named as the History names it now; one that no longer exists, not at all.
        label = _label(values.get("operation"))
        if label is None:
            return str(ASSISTANT_GONE_UNNAMED)
        values["name"] = label
    elif key in NAMED_BY_ITS_ACTION:
        source, target = NAMED_BY_ITS_ACTION[key]
        label = _label(values.get(source))
        if label is not None:
            values[target] = label
    try:
        # Formatted before ``str()``: a reason with a count picks its singular or its plural from ``values``.
        return str(words % values)
    except (KeyError, TypeError, ValueError):
        return said


def _label(name: object) -> str | None:
    """The action ``name`` as the History names it now, in the active language; ``None`` if no such action exists."""
    op = registry.get(str(name or ""))
    if op is None:
        return None
    return action_label(op, (translation.get_language() or "en").split("-")[0])


def _said_entry(entry: dict) -> dict:
    """A log entry with the reason of its failure, if any, in the active language (its name stays inside)."""
    error = entry.get("error")
    if not isinstance(error, dict):
        return entry
    shown = {name: value for name, value in error.items() if name != "reason"}
    shown["message"] = say(error.get("reason") or {"key": error.get("code")}, error.get("message", ""))
    return {**entry, "error": shown}
