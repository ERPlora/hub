"""The printing app: the business's printers (name, connection, address, paper and what each prints), its
settings (receipt at checkout, drawer, copies, the printer of each function) and the print queue the other
apps fill by name and the device next to the printer drains (WORKBOOK.md)."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, Help, LiveAppConfig, Nav, SetupCheck, SetupStep

from apps.printing.events import COVERAGE_EVENTS, FAILED_EVENTS, UNATTENDED_EVENTS, UNKNOWN_EVENTS

#: The bell's row of each function, named as Printing names it, never by its internal key.
NOTHING_PRINTING = {
    "receipt": _("Nothing is printing “Receipt”"),
    "kitchen": _("Nothing is printing “Kitchen”"),
    "bar": _("Nothing is printing “Bar”"),
    "label": _("Nothing is printing “Label”"),
}
#: An order the kitchen or the bar never gets on paper is a dish or a drink nobody makes.
URGENT_USAGES = frozenset({"kitchen", "bar"})
STALLED_TITLE = ngettext_lazy("%(label)s: %(count)d job waiting", "%(label)s: %(count)d jobs waiting", "count")
STALLED_BODY = ngettext_lazy(
    "It will not come out until a device with the ERPlora app open can print it.",
    "They will not come out until a device with the ERPlora app open can print them.",
    "count",
)
#: The bell's row of each function with jobs nobody knows whether they came out (PRINTING-F14).
PAPER_TO_CHECK = {
    "receipt": _("Check the paper of “Receipt”"),
    "kitchen": _("Check the paper of “Kitchen”"),
    "bar": _("Check the paper of “Bar”"),
    "label": _("Check the paper of “Label”"),
}
UNKNOWN_TITLE = ngettext_lazy(
    "%(label)s: %(count)d job may not have printed", "%(label)s: %(count)d jobs may not have printed", "count"
)
UNKNOWN_BODY = ngettext_lazy(
    "Nobody knows whether it came out: check the printer, then print it again or discard it in the queue.",
    "Nobody knows whether they came out: check the printer, then print them again or discard them in the queue.",
    "count",
)

#: The bell's row of the kitchen's and the bar's orders that used their last attempt: they never come out by themselves.
PRINTING_FAILED = {
    "kitchen": _("Printing failed in “Kitchen”"),
    "bar": _("Printing failed in “Bar”"),
}
FAILED_TITLE = ngettext_lazy("%(label)s: %(count)d job did not come out", "%(label)s: %(count)d jobs did not come out", "count")
FAILED_BODY = ngettext_lazy(
    "It will not come out by itself: print it again or discard it in the queue.",
    "They will not come out by themselves: print them again or discard them in the queue.",
    "count",
)


class PrintingConfig(LiveAppConfig):
    name = "apps.printing"
    label = "printing"
    blueprint_stays = {
        "Printer": "outside",
        "Settings": "settings",
        "PrintDevice": "outside",
        "PrintJob": "history",
    }
    kind = "app"
    verbose_name = _("Printing")
    # `ion:print-outline` waits in UI-REQUESTS.md; lucide's receipt is registered and unlike invoice's.
    icon = "lucide:receipt"
    category = Category.ORGANIZATION
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _("Your receipt, kitchen and label printers, and the print queue that shows whether paper is coming out.")
    description = _(
        "Printing keeps the business's printers: their name, how they are connected (network, USB, Bluetooth "
        "or the computer's own printer), their paper and what each one prints — receipts, kitchen and bar "
        "orders or barcode labels. The till, the cash register and the inventory send their papers to the "
        "print queue, and the ERPlora app on the device next to the printer prints them. Test a printer, "
        "choose whether the receipt prints and the drawer opens at checkout, and retry or cancel a job that "
        "did not come out."
    )
    verticals = ["hair_salon", "restaurant"]
    # Nobody's models are read: whoever prints sends its document composed (printing.job.create).
    requires = []
    default_auto_field = "django.db.models.BigAutoField"
    # The words of a closed list no field holds: what reached the printer of a job that did not print (printing.job.fail),
    # a printer's state as the list of printers says it and the state of the device that prints the receipts as its card
    # on the Home says it.
    choices = {
        "delivery": (
            ("not_sent", _("Nothing reached the printer")),
            ("unknown", _("Part of it reached the printer")),
        ),
        "state": (
            ("ready", pgettext_lazy("printer state", "Ready")),
            ("waiting", pgettext_lazy("printer state", "Waiting")),
            ("failing", pgettext_lazy("printer state", "With errors")),
            ("inactive", pgettext_lazy("printer state", "Inactive")),
            ("ok", _("Printer ready")),
            ("no_signal", _("Printer not connected")),
            ("not_configured", _("Printer not set up")),
        ),
    }
    permissions = {
        "printing.view_settings": _("View printers, settings and the queue"),
        "printing.manage_settings": _("Manage printers, printing devices and settings"),
        "printing.print": _("Print and test printers"),
        "printing.manage_jobs": _("Retry and cancel print jobs"),
    }
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included). The queue's retry
    # and cancel are the hub's administrator's.
    role_permissions = {
        "hub_owner": ["printing.*"],
        "hub_admin": ["printing.*"],
        "hub_manager": ["printing.view_settings", "printing.manage_settings", "printing.print"],
        "hub_employee": ["printing.view_settings", "printing.print"],
    }
    # The Home's step «Set up your printer» (order 70, recommended: without a printer the business still sells),
    # done once a device set up here reaches an active receipt printer, live or not; and the bell row «Nothing is
    # printing “…”», one per function, for everybody with Printing: whoever stands at the counter can switch the
    # till back on. It counts what has waited a minute with no device on to print it (seen in the last 90 s). And the
    # row «Check the paper of “…”», one per function, for the jobs nobody knows whether they came out: a person decides.
    setup = [
        SetupStep(
            key="printer",
            operation="printing.device.coverage",
            params={"usage": "receipt"},
            configured_when=[SetupCheck(field="configured", truthy=True)],
            title=_("Set up your printer"),
            description=_("Register the device that prints your customers' receipts, so the first sale comes out on paper."),
            icon="lucide:receipt",
            route="/printing/devices",
            permission="printing.manage_settings",
            order=70,
            required=False,
            refresh_on=COVERAGE_EVENTS,
        )
    ]
    bell = [
        BellCounter(
            key=f"stalled_{usage}",
            operation="printing.device.coverage",
            params={"usage": usage},
            route="/printing/printers",
            label=label,
            icon="lucide:receipt",
            permission="printing.view_settings",
            refresh_on=UNATTENDED_EVENTS,
            severity="danger" if usage in URGENT_USAGES else "warning",
            title=STALLED_TITLE,
            body=STALLED_BODY,
            action_label=_("See the printers"),
        )
        for usage, label in NOTHING_PRINTING.items()
    ] + [
        BellCounter(
            key=f"unknown_{usage}",
            operation="printing.job.count_unknown",
            params={"usage": usage},
            route="/printing/jobs",
            label=label,
            icon="lucide:receipt",
            permission="printing.view_settings",
            refresh_on=UNKNOWN_EVENTS,
            severity="danger" if usage in URGENT_USAGES else "warning",
            title=UNKNOWN_TITLE,
            body=UNKNOWN_BODY,
            action_label=_("See the queue"),
        )
        for usage, label in PAPER_TO_CHECK.items()
    ] + [
        BellCounter(
            key=f"failed_{usage}",
            operation="printing.job.count_failed",
            params={"usage": usage},
            route="/printing/jobs",
            label=label,
            icon="lucide:receipt",
            permission="printing.view_settings",
            refresh_on=FAILED_EVENTS,
            severity="danger",
            title=FAILED_TITLE,
            body=FAILED_BODY,
            action_label=_("See the queue"),
        )
        for usage, label in PRINTING_FAILED.items()
    ]
    # A job starts counting once it has waited a minute and a device stops counting 90 s after its last news: the
    # number moves with no event, so the bell reads it again every 30 s.
    bell_refresh_every = {f"stalled_{usage}": 30 for usage in NOTHING_PRINTING}
    # System › «Usage and plan» (hub#683): the card «Your printer», for everybody with Printing, while Printing is
    # on: who prints, «Set up printing» and, in a browser, where to get the ERPlora app. base mounts
    # frontend/components/SystemPrinterCard.vue (base.E015 checks the name at start).
    system_cards = [{"key": "printer", "component": "SystemPrinterCard", "permission": "printing.view_settings"}]
    # The Home's health row, for who runs the business (base.E021 checks it at start): whether the receipt station
    # answers now, the reading «Your printer» shares.
    health = {
        "operation": "printing.device.health",
        "params": {"usage": "receipt"},
        "permission": "printing.view_settings",
        "route": "/printing/printers",
        "action": _("Set up printing"),
        "titles": {
            "ok": _("Printer ready"),
            "no_signal": _("Printer not connected"),
            "not_configured": _("Printer not set up"),
            "unknown": _("We couldn't check the printer"),
        },
    }
    # The news that a device is there: base's /ws/print runs it at the hello and at every beat of a device that prints,
    # as the device's user (base.E006).
    print_presence = "printing.device.seen"
    # What a device of the hub prints, said before an entry on another device signs it out because the plan covers no
    # more devices at a time (base.device_duties, BASE-F57).
    device_duties = "printing.device.duties"
    # PRINTING-F20: the queue forgets the jobs that ended (printed, cancelled, failed) over 30 days ago, as the
    # platform (cron in UTC), at most once an hour and only from the hour its ``pending`` says a job is that old.
    scheduled_tasks = [
        {
            "name": "prune",
            "operation": "printing.job.prune",
            "cron": "23 * * * *",
            "catch_up": "collapse",
            "pending": "printing.job.next_prune",
        },
    ]
    # Positional (id, label, icon, path): scripts/app-icons.mjs reads every line starting with
    # `icon =` as the module's own icon. Registered icons only (packages/ui/src/shell/set-icons.ts).
    navigation = [
        Nav("printers", _("Printers"), "lucide:receipt", "/printing/printers", permission="printing.manage_settings"),
        Nav("devices", _("Devices"), "lucide:smartphone", "/printing/devices", permission="printing.manage_settings"),
        Nav("jobs", _("Queue"), "ion:list-outline", "/printing/jobs", permission="printing.manage_settings"),
        Nav(
            "settings", _("Settings"), "ion:settings-outline", "/printing/settings",
            permission="printing.manage_settings",
        ),
    ]
    help = Help(
        videos={"es": "uW6aQbBMWZY", "en": "L7PsjxqO-x0"},
        flow_videos={
            "PRINTING-F03": {"es": ["dyI_PmIvzTI"], "en": ["ULjehZ6kAd4"]},
            "PRINTING-F04": {"es": ["9W6PHb_rz_w"], "en": ["2B56aOPDrs0"]},
            "PRINTING-F06": {"es": ["RpcOHsdMT0M"], "en": ["7ljnN72MdDE"]},
            "PRINTING-F14": {"es": ["OLntimP0iLo"], "en": ["FFGQX3i87TY"]},
        },
    )
