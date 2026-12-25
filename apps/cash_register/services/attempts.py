"""A movement or a count of the drawer sent again by the same attempt (CASH_REGISTER-F05, F06): the answer of the first
was lost on its way, and the retry gets what the first recorded instead of recording it again."""

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.errors import Conflict
from live.operations import atomic

from apps.cash_register.models import Count, Movement
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before

REUSED = {
    Movement: _(
        "This movement was already recorded as it was before your latest changes: it is in the session's detail. "
        "Recording again records another one."
    ),
    Count: _(
        "This count was already recorded as it was before your latest changes: it is in the session's detail. "
        "Recording again records another one."
    ),
}


def recorded_before[Record: Movement | Count](model: type[Record], data: AttemptIn) -> Record | None:
    """What this very attempt already recorded; its key with other content is refused."""
    refused = Conflict(str(REUSED[model]), code="cash_register.attempt_key_reused")
    return done_before(data, lambda key: model.objects.filter(attempt_key=key).first(), lambda _record: refused)


def record[Record: Movement | Count](model: type[Record], data: AttemptIn, **fields) -> tuple[Record, bool]:
    """The record of ``fields`` this attempt makes, and whether it made it now: the same attempt sent at the same time
    may have made it meanwhile."""
    try:
        with atomic():
            return model.objects.create(**fields, **attempt_of(data)), True
    except IntegrityError:
        already = recorded_before(model, data)
        if already is None:
            raise
        return already, False
