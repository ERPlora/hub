"""An entry held back while the person decides, because it would sign another device of the business out: its plan
covers no more devices at a time (BASE-F57).

What would open the session waits in this browser's session for five minutes, for ``/auth/entry``
(``base.entry_views``) to enter anyway or leave it. On a browser nobody is signed in on, that session lives just as
long and leaving the entry empties it, so its cookie goes too; over someone's session (a till's «Switch user») it
neither shortens nor ends that session.
"""

import dataclasses
import datetime as dt

from django.http import HttpRequest
from django.utils import timezone

from base import queries
from base.auth import RedeemedUser

#: Where the session keeps the held entry.
HELD_ENTRY_KEY = "held_entry"
#: How long the person has to decide.
HOLD_SECONDS = 300
#: The two kinds of entry held: with the account (erplora.com's code) and on a device (its PIN or its badge).
ACCOUNT = "account"
DEVICE = "device"


def leaves_others_out(request: HttpRequest, slug: str) -> bool:
    """Whether an entry on this browser's device would sign another device of the business out now."""
    device = queries.devices.device_of(request)
    return bool(queries.devices.left_out_by_an_entry(slug, device))


def hold(request: HttpRequest, slug: str, entry: dict) -> None:
    """Keep ``entry`` (what opens its session, JSON) for :data:`HOLD_SECONDS` on ``slug``."""
    until = timezone.now() + dt.timedelta(seconds=HOLD_SECONDS)
    known = queries.devices.device_of(request) is not None
    request.session[HELD_ENTRY_KEY] = {**entry, "hub": slug, "until": until.isoformat(), "known_device": known}
    if not request.user.is_authenticated:
        request.session.set_expiry(HOLD_SECONDS)


def hold_account(request: HttpRequest, slug: str, user: RedeemedUser, next_path: str) -> None:
    """Hold an entry with the account, noting which photo of the business erplora.com had sent by then."""
    version, _ = queries.access.photo_roles(slug)
    entry = {"kind": ACCOUNT, "user": dataclasses.asdict(user), "next": next_path, "photo_version": version}
    hold(request, slug, entry)


def account_person(slug: str, entry: dict) -> RedeemedUser | None:
    """The person of a held entry with the account as the business has them now: as erplora.com said when the code was
    redeemed, unless a newer photo of the business came while it waited, which says their role or that they are no
    longer one of its people (``None``)."""
    user = RedeemedUser(**entry["user"])
    version, roles = queries.access.photo_roles(slug)
    if version <= entry["photo_version"] or roles is None:
        return user
    role = roles.get(user.user_id)
    return None if role is None else dataclasses.replace(user, role=role)


def held(request: HttpRequest, slug: str) -> dict | None:
    """The entry this browser holds on ``slug`` and still in time, else ``None``: also when the business removed its
    device while it waited. On one removed before, whoever holds the entry signed in on it, so the entry stands."""
    entry = request.session.get(HELD_ENTRY_KEY)
    if not isinstance(entry, dict) or entry.get("hub") != slug:
        return None
    if dt.datetime.fromisoformat(entry["until"]) <= timezone.now():
        return None
    if entry.get("known_device") and queries.devices.was_removed(request):
        return None
    return entry


def take(request: HttpRequest, slug: str) -> dict | None:
    """The held entry (:func:`held`), forgotten: it opens one session at most."""
    entry = held(request, slug)
    if entry is not None:
        del request.session[HELD_ENTRY_KEY]
    return entry


def leave(request: HttpRequest) -> None:
    """Forget the held entry; on a browser nobody is signed in on, with the whole session."""
    if request.user.is_authenticated:
        request.session.pop(HELD_ENTRY_KEY, None)
    else:
        request.session.flush()
