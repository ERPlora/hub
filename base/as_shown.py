"""What a public page showed its visitor of what they ask for (a total, a price, how long a service lasts), sent back
with the request. The business may change it while the page is open: the server compares it with what it would save
now and, when they differ, saves nothing and refuses with ``<app>.shown_changed`` in the page's own words. The page
then reads it again, so the visitor sees what they will get before asking again, as a shop's checkout does when a
price in the cart changes. A caller that sends nothing (the assistant, which reads what it booked in its answer) is not
compared. The pages know the refusal by its code (``base/frontend/lib/as-shown.ts``)."""

from django.utils.functional import Promise
from live.errors import Conflict

#: The end of the refusal's code: ``<app>.shown_changed``.
SHOWN_CHANGED = "shown_changed"


def as_shown[Value](shown: Value | None, now: Value, *, app: str, message: str | Promise) -> None:
    """Refuses with ``message`` (409 ``<app>.shown_changed``) when the page showed ``shown`` and it is ``now``."""
    if shown is not None and shown != now:
        raise Conflict(str(message), code=f"{app}.{SHOWN_CHANGED}")
