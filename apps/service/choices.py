"""The closed lists of Services that no field of its models holds, by the words its screens say: the state of a
service, a voucher or a voucher sold (their lists' «Status» column), the kind of a movement (the voucher's movements),
why a voucher cannot be spent, voided or adjusted (the dialogs and their refusals) and why the till spends one voucher
first (the till's voucher chooser). The app declares them (``ServiceConfig.choices``) so the assistant reads each value
by that word, never by its code."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy

VOIDED_ALREADY = _("That voucher was already voided.")
USED_ALREADY = _("That voucher was already used: it cannot be voided.")
VOIDED = _("This voucher was voided: it can no longer be used.")
EXPIRED = _("This voucher has expired.")
NO_USES_LEFT = _("This voucher has no sessions left.")

STATUS_LABELS = (
    ("active", pgettext_lazy("service status", "Active")),
    ("unconfigured", pgettext_lazy("service status", "Not configured")),
    ("archived", pgettext_lazy("service status", "Archived")),
    ("deleted", pgettext_lazy("service status", "Deleted")),
    ("voided", pgettext_lazy("service status", "Voided")),
)
MOVEMENT_KIND_LABELS = (
    ("held", _("Held")),
    ("consumed", _("Delivered")),
    ("released", _("Released")),
    ("expired", _("Expired")),
    ("returned", _("Given back")),
    ("adjusted", pgettext_lazy("voucher movement", "Courtesy")),
    ("corrected", pgettext_lazy("voucher movement", "Correction")),
)
REDEEM_REFUSAL_LABELS = (
    ("voided", VOIDED),
    ("expired", EXPIRED),
    ("no_uses_left", NO_USES_LEFT),
    ("does_not_cover_service", _("This voucher does not cover that service.")),
)
VOID_REFUSAL_LABELS = (("already_voided", VOIDED_ALREADY), ("in_use", USED_ALREADY))
DEFAULT_REASON_LABELS = (
    ("only_option", _("It is the only voucher that covers this service.")),
    ("finite_before_unlimited", _("Spent first because it has a limited number of sessions.")),
    ("expires_first", _("Spent first because it is the one that expires first.")),
    ("already_started", _("Spent first to finish the voucher already started.")),
    ("fewest_sessions_left", _("Spent first because it is the one with fewest sessions left.")),
    ("oldest_voucher", _("Spent first because it was bought first.")),
    ("stable_order", _("Both vouchers are the same; this one always goes first.")),
)

CHOICES = {
    "status": STATUS_LABELS,
    "movement_kind": MOVEMENT_KIND_LABELS,
    "redeem_refusal": REDEEM_REFUSAL_LABELS,
    "void_refusal": VOID_REFUSAL_LABELS,
    "default_reason": DEFAULT_REASON_LABELS,
}
