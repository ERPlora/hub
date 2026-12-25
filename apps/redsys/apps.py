"""Redsys: the customer at a table pays their check by card from their phone, with the virtual POS of the business's
bank."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy, pgettext_lazy
from live.meta import BellCounter, Category, Help, LiveAppConfig, Nav

from apps.redsys import events

VIEW_PAYMENT = "redsys.view_payment"
CHANGE_PAYMENT = "redsys.change_payment"
MANAGE_SETTINGS = "redsys.manage_settings"
PAY = "redsys.pay"
NOTIFY = "redsys.notify"
#: A payment's receipt as its list says it, which no model field holds.
RECEIPTS = (
    ("pending", pgettext_lazy("payment receipt", "To print")),
    ("printed", pgettext_lazy("payment receipt", "Printed")),
)


class RedsysConfig(LiveAppConfig):
    name = "apps.redsys"
    label = "redsys"
    blueprint_stays = {
        "Settings": "outside",
        "Payment": "history",
        "Refund": "history",
        "OrderCounter": "internal",
    }
    kind = "app"
    verbose_name = _("Redsys")
    icon = "ion:card-outline"
    category = Category.SALES
    premium = False
    summary = _("Let customers pay their table's check by card from their phone, with your bank's online terminal.")
    description = _(
        "Redsys lets the customer sitting at a table pay their check by card from their phone: they scan their table's "
        "QR, see what they have had, pay on their bank's secure page and stop by the till to pick up their receipt. At "
        "the POS the check is paid and the table free. It is for the business that already has its bank's online card "
        "terminal: the money goes straight to its account and ERPlora charges nothing per payment."
    )
    # In no vertical's template: a business that already has its bank's online card terminal turns it on itself.
    verticals = []
    # Redsys's signed notice of how a payment went comes in by the hub's door for notices.
    public_notifications = [NOTIFY]
    requires = ["sale"]
    # What people call the bank's online terminal names this app.
    assistant_synonyms = (("redsys", "tpv virtual", "tpvs virtuales", "virtual pos", "online terminal"),)
    choices = {"receipt": RECEIPTS}
    default_auto_field = "django.db.models.BigAutoField"
    permissions = {
        VIEW_PAYMENT: _("See the online payments and print their receipt"),
        CHANGE_PAYMENT: _("Decide the online payments and their refunds"),
        MANAGE_SETTINGS: _("Change the Redsys settings"),
        # Of no role: what Online orders adds to its page's visitor, and what comes with Redsys's signed notice.
        PAY: _("Start a payment from a table's page"),
        NOTIFY: _("Receive Redsys's payment notices"),
    }
    navigation = [
        Nav("payments", _("Online payments"), "ion:card-outline", "/redsys/payments", permission="redsys.view_payment"),
        Nav("settings", _("Settings"), "ion:settings-outline", "/redsys/settings", permission="redsys.manage_settings"),
    ]
    help = Help()
    # The notification centre leads to the online payments while a receipt is left to print or a refund to settle.
    bell = [
        BellCounter(
            key="receipts_to_print",
            operation="redsys.payment.count_to_print",
            route="/redsys/payments",
            label=_("Receipts of online payments to print"),
            icon="ion:receipt-outline",
            permission=VIEW_PAYMENT,
            refresh_on=[events.PAYMENT_PAID, events.PAYMENT_RECEIPT_PRINTED],
            severity="warning",
            title=ngettext_lazy(
                "%(count)d receipt of an online payment to print", "%(count)d receipts of online payments to print", "count"
            ),
            body=ngettext_lazy(
                "The check is charged but its receipt did not come out: print it when the customer comes to the till.",
                "The checks are charged but their receipts did not come out: print them when the customers come to the till.",
                "count",
            ),
            action_label=_("See the online payments"),
        ),
        BellCounter(
            key="refunds_to_settle",
            operation="redsys.refund.count_pending",
            route="/redsys/payments",
            label=_("Refunds of online payments to settle"),
            icon="ion:card-outline",
            permission=CHANGE_PAYMENT,
            refresh_on=[events.REFUND_REQUESTED, events.REFUND_DONE, events.REFUND_FAILED],
            severity="danger",
            title=ngettext_lazy(
                "%(count)d refund of an online payment to settle", "%(count)d refunds of online payments to settle", "count"
            ),
            body=ngettext_lazy(
                "The customer is still waiting for their money: check the refund in Redsys's portal, then retry it or "
                "mark it as returned.",
                "The customers are still waiting for their money: check the refunds in Redsys's portal, then retry them "
                "or mark them as returned.",
                "count",
            ),
            action_label=_("See the online payments"),
        ),
    ]
    # A refund Redsys has not answered for two minutes becomes one to settle with no event.
    bell_refresh_every = {"refunds_to_settle": 60}
    role_permissions = {
        "hub_owner": [VIEW_PAYMENT, CHANGE_PAYMENT, MANAGE_SETTINGS],
        "hub_admin": [VIEW_PAYMENT, CHANGE_PAYMENT, MANAGE_SETTINGS],
        "hub_manager": [VIEW_PAYMENT, CHANGE_PAYMENT],
        "hub_employee": [VIEW_PAYMENT],
    }
