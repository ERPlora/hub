"""Who is in a business, as control and the SaaS's last photo know them, and the places of its plan they take."""

from typing import Any

from base import people as people_rules
from base.models import Hub, Membership

#: The roles the photo's ``members`` may carry: erplora.com's.
PHOTO_ROLES = frozenset(people_rules.ROLE_ORDER)


def members_of(slug: str) -> dict[str, dict[str, Any]]:
    """The people of the business of ``slug`` by username: those who entered (their ``Membership``, control's) and
    those the SaaS's last photo names that have not entered yet (``members``: erplora.com's accepted ones), each once."""
    found: dict[str, dict[str, Any]] = {}
    for membership in Membership.objects.team(slug).select_related("user"):
        user = membership.user
        found[user.get_username()] = {
            "user": user,
            "role": membership.role,
            "email": user.email,
            "name": user.get_full_name(),
            "entered": True,
        }
    for member in _photo_members(slug):
        username = f"{people_rules.SAAS_PREFIX}{member['user_id']}"
        if username not in found:
            found[username] = {
                "user": None,
                "role": member["role"],
                "email": member.get("email") or "",
                "name": member.get("name") or "",
                "entered": False,
            }
    return found


def seats_taken(slug: str) -> int:
    """The places of the plan the people of ``slug`` take: everyone in it, entered or not, but the roles that take none
    (the accountancy firm). erplora.com also counts its pending invitations, which its photo does not carry."""
    return sum(1 for person in members_of(slug).values() if person["role"] not in people_rules.FREE_ROLES)


def _photo_members(slug: str) -> list[dict[str, Any]]:
    """The ``members`` of the SaaS's last photo of ``slug`` that are well formed; none without a photo."""
    state = Hub.objects.filter(slug=slug).values_list("state", flat=True).first()
    members = state.get("members") if isinstance(state, dict) else None
    if not isinstance(members, list):
        return []
    return [
        member
        for member in members
        if isinstance(member, dict) and str(member.get("user_id") or "") and member.get("role") in PHOTO_ROLES
    ]
