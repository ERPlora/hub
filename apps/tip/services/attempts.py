"""A tip or a payout sent again by the same attempt (TIP-F02 to F05, F12): the answer of the first was lost on its way,
and the retry gets what the first recorded instead of moving the money again."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.tip.models import Payout, Tip
from base.attempt_key import AttemptIn
from base.attempts import done_before

REUSED = "tip.attempt_key_reused"
TIP_REUSED = _(
    "This tip was already recorded, as it was before your latest changes. Saving again records another one."
)
PAYOUT_REUSED = _(
    "These tips were already paid, as they were before your latest changes. Paying again makes another payment."
)


def tip_before(data: AttemptIn) -> Tip | None:
    def reused(_tip: Tip) -> Conflict:
        return Conflict(str(TIP_REUSED), code=REUSED)

    return done_before(data, lambda key: Tip.objects.filter(attempt_key=key).first(), reused)


def payout_before(data: AttemptIn) -> Payout | None:
    """Asked with the person locked, so that the same attempt sent at the same time has finished."""

    def reused(_payout: Payout) -> Conflict:
        return Conflict(str(PAYOUT_REUSED), code=REUSED)

    return done_before(data, lambda key: Payout.objects.filter(attempt_key=key).first(), reused)
