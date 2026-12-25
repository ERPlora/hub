"""A session spent, an adjustment or a new service sent again by the same attempt (SERVICE-F01, F18, F21): the answer of
the first was lost on its way, and the retry gets what the first made instead of making it again."""

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.errors import Conflict
from live.operations import atomic

from apps.service.models.catalog import Service
from apps.service.models.grants import GrantAdjustment, Redemption
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before

REUSED = "service.attempt_key_reused"
SESSION_REUSED = _(
    "This session was already spent, as it was before your latest changes: it is in the voucher's movements. "
    "Spending again spends another one."
)
ADJUSTMENT_REUSED = _(
    "This adjustment was already made, as it was before your latest changes: it is in the voucher's movements. "
    "Adjusting again makes another one."
)
SERVICE_REUSED = _(
    "The service %(name)s was already created, as it was before your latest changes. Find it in Services: creating "
    "again creates another one."
)


def spent_before(data: AttemptIn) -> Redemption | None:
    refused = Conflict(str(SESSION_REUSED), code=REUSED)
    return done_before(data, lambda key: Redemption.objects.filter(attempt_key=key).first(), lambda _made: refused)


def adjusted_before(data: AttemptIn) -> GrantAdjustment | None:
    refused = Conflict(str(ADJUSTMENT_REUSED), code=REUSED)
    return done_before(data, lambda key: GrantAdjustment.objects.filter(attempt_key=key).first(), lambda _made: refused)


def _service_reused(service: Service) -> Conflict:
    return Conflict(str(SERVICE_REUSED) % {"name": service.name}, code=REUSED)


def created_before(data: AttemptIn) -> Service | None:
    return done_before(data, lambda key: Service.objects.filter(attempt_key=key).first(), _service_reused)


def save_once(service: Service, data: AttemptIn) -> tuple[Service, bool]:
    """``service`` saved with the attempt that makes it, and whether it was saved now: the same attempt sent at the same
    time may have made it meanwhile."""
    for field, value in attempt_of(data).items():
        setattr(service, field, value)
    try:
        with atomic():
            service.save()
    except IntegrityError:
        already = created_before(data)
        if already is None:
            raise
        return already, False
    return service, True
