"""The closed lists of the platform's answers that no field of its models names, by the words its screens say: the PIN
pad's settings, what an API key publishes, an app's state on the Apps screen, an import's report and why it cannot be
retried, what a file to import brings, the level of an event and of a setup step, a file's preview, the reset and the
copies of the business, the files' space of the plan, the release notes, a role's type and its permissions, the
setup checklist and the kind of a datum of the assistant's card. ``BaseConfig.choices`` declares them, each answer's
datum points at its own (``choices_of``), and the assistant reads each value by that word, never by its code."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy

APP_ACTIVE = pgettext_lazy("app state", "Active")

SCREEN_LISTS = {
    # What a person reports of an answer of the assistant, as its dialog asks it.
    "report_reason": (
        ("incorrect", pgettext_lazy("assistant report", "It is wrong")),
        ("harmful", pgettext_lazy("assistant report", "It is harmful or offensive")),
        ("instructions", pgettext_lazy("assistant report", "It did not do what I asked")),
        ("other", pgettext_lazy("assistant report", "Something else")),
    ),
    # Where the pass to erplora.com leads.
    "saas_page": (
        ("plan", pgettext_lazy("erplora.com page", "The business's plan")),
        ("business", pgettext_lazy("erplora.com page", "The business")),
    ),
    "pin_minutes": tuple((minutes, f"{minutes} min") for minutes in (1, 5, 10, 15, 30)),
    "pin_digits": ((4, pgettext_lazy("pin length", "4 digits")), (6, pgettext_lazy("pin length", "6 digits"))),
    "api_action": (
        ("read", pgettext_lazy("api key action", "Read")),
        ("create", pgettext_lazy("api key action", "Create")),
        ("update", pgettext_lazy("api key action", "Update")),
        ("delete", pgettext_lazy("api key action", "Delete")),
    ),
    "app_state": (
        ("on", APP_ACTIVE),
        ("off", pgettext_lazy("app state", "Off")),
        ("blocked", pgettext_lazy("app state", "Needs a subscription")),
        ("creating", pgettext_lazy("app state", "Turning on…")),
        ("failed", pgettext_lazy("app state", "Could not turn on")),
    ),
    "retry_blocked": (
        (
            "file",
            _(
                "This import came from a file uploaded by hand, so it cannot be retried by itself. Upload the file "
                "again and choose only what failed."
            )),
        (
            "version_gone",
            _(
                "The version of the template this import used is no longer in the catalogue, so it was not retried: "
                "another version could load different data."
            )),
        ("complete", _("Everything of this import went in: there is nothing to retry.")),
        ("undone", _("This import was undone, so there is nothing to retry.")),
        ("waiting", _("What is missing is coming by itself as soon as its apps are ready: there is nothing to retry yet.")),
    ),
    "load_status": (
        ("applied", pgettext_lazy("import report", "Applied")),
        ("partial", pgettext_lazy("import report", "Applied in part")),
        ("already", pgettext_lazy("import report", "You had it already")),
        ("failed", pgettext_lazy("import report", "Failed")),
        ("empty", pgettext_lazy("import report", "Nothing to copy")),
        ("discarded", pgettext_lazy("import report", "Left out")),
        ("inactive", pgettext_lazy("import report", "App off")),
        ("unknown", pgettext_lazy("import report", "Not in this business")),
        ("not_selected", pgettext_lazy("import report", "Not chosen")),
        ("waiting", pgettext_lazy("import report", "Being set up")),
        ("setup_failed", pgettext_lazy("import report", "Could not be set up")),
    ),
    "review_status": (
        ("on", APP_ACTIVE),
        ("turns_on", _("It is off in your business: loading it turns it on.")),
        ("inactive", _("This app is off in your business: nothing of it will load.")),
        ("unknown", _("This business does not have this app: nothing of it will load.")),
    ),
    "blueprint_purpose": (
        ("backup", pgettext_lazy("blueprint purpose", "Backup")),
        ("template", pgettext_lazy("blueprint purpose", "Template")),
    ),
    "level": (
        ("info", pgettext_lazy("event level", "Info")),
        ("warning", pgettext_lazy("event level", "Warning")),
        ("error", pgettext_lazy("event level", "Error")),
        ("legal", pgettext_lazy("setup level", "Needed to invoice")),
        ("functional", pgettext_lazy("setup level", "Important")),
        ("recommended", pgettext_lazy("setup level", "Recommended")),
    ),
    "file_preview": (
        ("image", pgettext_lazy("file preview", "Image")),
        ("pdf", "PDF"),
        ("text", pgettext_lazy("file preview", "Text")),
        ("table", pgettext_lazy("file preview", "Spreadsheet")),
        ("json", "JSON"),
        ("audio", pgettext_lazy("file preview", "Audio")),
        ("video", pgettext_lazy("file preview", "Video")),
    ),
    "reset_state": (
        ("copying", _("Copying the business's data before emptying…")),
        ("emptying", _("Emptying the sections…")),
        ("done", _("Business reset")),
        ("failed", _("Nothing was emptied")),
    ),
    "dump_kind": (
        ("reset", _("Before a reset")),
        ("offboarding", _("When the business was deleted")),
    ),
    "usage_status": (
        ("within", pgettext_lazy("files space", "Within the limit")),
        ("near", pgettext_lazy("files space", "Close")),
        ("full", pgettext_lazy("files space", "Full")),
    ),
    "release_kind": (
        ("new", pgettext_lazy("release note", "New")),
        ("improved", pgettext_lazy("release note", "Improved")),
        ("fixed", pgettext_lazy("release note", "Fixed")),
    ),
    "origin": (("basic", pgettext_lazy("role origin", "Basic")), ("own", pgettext_lazy("role origin", "Custom"))),
    "permission_state": (
        ("on", pgettext_lazy("role permission", "Allowed")),
        ("approval", pgettext_lazy("role permission", "With approval")),
        ("off", pgettext_lazy("role permission", "No")),
    ),
    "setup_state": (
        ("done", pgettext_lazy("setup step", "Done")),
        ("pending", pgettext_lazy("setup step", "Pending")),
        ("unavailable", pgettext_lazy("setup step", "Not available yet")),
    ),
    # The card paints each datum by its kind and never says it: a plain name, for an answer that carries a card's data
    # (what an automation's question asks about).
    "field_kind": (
        ("text", pgettext_lazy("card datum", "Text")),
        ("money", pgettext_lazy("card datum", "Amount")),
        ("bool", pgettext_lazy("card datum", "Yes or no")),
        ("list", pgettext_lazy("card datum", "List")),
        ("object", pgettext_lazy("card datum", "Object")),
        ("empty", pgettext_lazy("card datum", "Empty")),
    ),
}
