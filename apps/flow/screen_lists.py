"""The closed lists of Automations that no field of its models holds, by the words its screens say: the steps the editor
adds (an action of the catalogue and each step of «Try it»), what «Try it» says each step would do, how a datum an «Ask
the assistant» step fixes would be in the trial, who a question is asked of and what a no or a silence does there, and
the kind of each datum an event brings.
The app declares them (``FlowConfig.choices``) so the assistant reads each value by that word, never by its code."""

from django.utils.translation import pgettext_lazy

SCREEN_LISTS = {
    "step_kind": (
        ("command", pgettext_lazy("automation step", "Do something")),
        ("query", pgettext_lazy("automation step", "Look something up")),
        ("condition", pgettext_lazy("automation step", "Only continue if…")),
        ("delay", pgettext_lazy("automation step", "Wait")),
        ("http", pgettext_lazy("automation step", "Call another system")),
        ("ask", pgettext_lazy("automation step", "Ask someone first")),
        ("assistant", pgettext_lazy("automation step", "Ask the assistant")),
    ),
    # «Try it» writes the action, the wait or the host into most of them; here they are said without it, which the
    # step's own data gives.
    "test_outcome": (
        ("high_risk", pgettext_lazy("automation trial", "Needs a person in front: an automation cannot do it")),
        ("would_run", pgettext_lazy("automation trial", "Would do it")),
        ("stops_here", pgettext_lazy("automation trial", "It would stop here, and that is the automation working")),
        (
            "cannot_tell",
            pgettext_lazy("automation trial", "This cannot be checked here: it depends on a step that has not run"),
        ),
        ("waits", pgettext_lazy("automation trial", "Would wait")),
        ("refused", pgettext_lazy("automation trial", "They would refuse it")),
        ("not_allowed", pgettext_lazy("automation trial", "They would refuse it: you have not allowed it yet")),
        ("unavailable", pgettext_lazy("automation trial", "Not available in this business")),
        ("not_reached", pgettext_lazy("automation trial", "Would not get here")),
        ("skipped", pgettext_lazy("automation trial", "Would be skipped: its “Only if…” does not hold")),
        ("would_call", pgettext_lazy("automation trial", "Would call another system with this")),
        ("would_ask", pgettext_lazy("automation trial", "Would ask and wait for the answer")),
        ("would_ask_assistant", pgettext_lazy("automation trial", "Would ask the assistant")),
    ),
    "pinned_state": (
        ("filled", pgettext_lazy("automation trial datum", "Filled")),
        ("empty", pgettext_lazy("automation trial datum", "Empty")),
        ("unknown", pgettext_lazy("automation trial datum", "Comes from an earlier step that has not run")),
    ),
    # Whoever runs the business is asked with no role: an empty code, which says nothing.
    "asked_of": (
        ("manager", pgettext_lazy("automation question", "The managers")),
        ("employee", pgettext_lazy("automation question", "The employees")),
    ),
    # The editor picks the input that fits each datum an event brings and never says its kind: a plain name.
    "datum_kind": (
        ("amount", pgettext_lazy("automation datum", "Amount")),
        ("choice", pgettext_lazy("automation datum", "One of a list")),
        ("yes_no", pgettext_lazy("automation datum", "Yes or no")),
        ("date", pgettext_lazy("automation datum", "Date")),
        ("time", pgettext_lazy("automation datum", "Time")),
        ("date_time", pgettext_lazy("automation datum", "Date and time")),
        ("number", pgettext_lazy("automation datum", "Number")),
        ("id", pgettext_lazy("automation datum", "Record")),
        ("text", pgettext_lazy("automation datum", "Text")),
        ("empty", pgettext_lazy("automation datum", "Empty")),
    ),
    "ask_then": (
        ("no", pgettext_lazy("automation question", "Count it as a no")),
        ("stop", pgettext_lazy("automation question", "Stop the automation here")),
        ("continue", pgettext_lazy("automation question", "Carry on with the next steps")),
    ),
}
