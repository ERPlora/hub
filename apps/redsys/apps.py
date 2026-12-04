"""Redsys: the customer at a table pays their check by card from their phone, with the virtual POS of the business's
bank."""

from django.utils.translation import gettext_lazy as _
from live.meta import Category, LiveAppConfig, Nav

VIEW_PAYMENT = "redsys.view_payment"
CHANGE_PAYMENT = "redsys.change_payment"
MANAGE_SETTINGS = "redsys.manage_settings"
PAY = "redsys.pay"
NOTIFY = "redsys.notify"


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
    verticals = []
    # Out of the store until a customer can pay.
    listed = False
    # Redsys's signed notice of how a payment went comes in by the hub's door for notices.
    public_notifications = [NOTIFY]
    requires = ["sale"]
    # What people call the bank's online terminal names this app.
    assistant_synonyms = (("redsys", "tpv virtual", "tpvs virtuales", "virtual pos", "online terminal"),)
    default_auto_field = "django.db.models.BigAutoField"
    permissions = {
        VIEW_PAYMENT: _("See the online payments and print their receipt"),
        CHANGE_PAYMENT: _("Decide the online payments and their refunds"),
        MANAGE_SETTINGS: _("Change the Redsys settings"),
        # Of no role: what Online orders adds to its page's visitor, and what comes with Redsys's signed notice.
        PAY: _("Start a payment from a table's page"),
        NOTIFY: _("Receive Redsys's payment notices"),
    }
    navigation = [Nav("settings", _("Settings"), "ion:settings-outline", "/redsys/settings", permission="redsys.manage_settings")]
    role_permissions = {
        "hub_owner": [VIEW_PAYMENT, CHANGE_PAYMENT, MANAGE_SETTINGS],
        "hub_admin": [VIEW_PAYMENT, CHANGE_PAYMENT, MANAGE_SETTINGS],
        "hub_manager": [VIEW_PAYMENT, CHANGE_PAYMENT],
        "hub_employee": [VIEW_PAYMENT],
    }
