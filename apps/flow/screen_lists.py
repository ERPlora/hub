"""The closed lists of Automations that no field of its models holds, by the words its screens say: how an automation
starts and how often, the steps the editor adds (an action of the catalogue and each step of «Try it») and what each one
of them takes (what a failure does, a call's method, what a read gives back, whether the assistant asks first), what «Try it» says each step would do, how a datum an «Ask
the assistant» step fixes would be in the trial, who a question is asked of and what a no or a silence does there, and
the kind of each datum an event brings.
The app declares them (``FlowConfig.choices``) so the assistant reads each value by that word, never by its code."""

from django.utils.translation import pgettext_lazy

SCREEN_LISTS = {
    "trigger_kind": (
        ("event", pgettext_lazy("automation start", "Something happens")),
        ("schedule", pgettext_lazy("automation start", "On a schedule")),
        ("at", pgettext_lazy("automation start", "Once, at a date and time")),
        ("manual", pgettext_lazy("automation start", "Only by hand")),
    ),
    "every": (
        ("day", pgettext_lazy("automation schedule", "Every day")),
        ("week", pgettext_lazy("automation schedule", "Every week")),
        ("month", pgettext_lazy("automation schedule", "Every month")),
    ),
    "on_error": (
        ("stop", pgettext_lazy("automation step", "Stop the automation")),
        ("continue", pgettext_lazy("automation step", "Carry on with the next steps")),
    ),
    # An HTTP method is said by its own name in every language.
    "method": tuple((method, method) for method in ("GET", "POST", "PUT", "PATCH", "DELETE")),
    "result": (
        ("first", pgettext_lazy("automation read", "The first one it finds")),
        ("count", pgettext_lazy("automation read", "How many there are")),
    ),
    "mode": (
        ("ask", pgettext_lazy("automation assistant", "Ask me first")),
        ("auto", pgettext_lazy("automation assistant", "On its own")),
    ),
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
