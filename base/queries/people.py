"""The business's people (``base.person.*``, ``base.hub_user.get``) and how a person is named in this hub."""

import sys
import weakref
from collections.abc import Iterable
from typing import Any
from uuid import UUID

from django.db.models import Case, CharField, F, Func, OuterRef, Q, QuerySet, Subquery, Value, When
from django.db.models.functions import Coalesce, Concat, NullIf, Trim
from django.utils.translation import gettext, gettext_lazy, pgettext
from live.context import OperationContext, Scope, system_context
from live.errors import AppInactive, Conflict, NotFound
from live.operations import AI, INTERNAL, operation

from base import access, people as people_rules
from base.catalog_groups import every_row
from base.list_search import matching
from base.models.access import Credential
from base.models import Hub, HubUser, Membership
from base.models.profile import Profile
from base.models.roles import BusinessRole
from base.operations import current_business_scope
from base.permissions import ADMINISTER_HUB, INVITATION_ALONE, MANAGE_ROLES, VIEW_HOME, RoleHeld, role_label
from base.schemas.people import PersonDetailOut, PersonIn, PersonListIn, PersonListOut
from base.schemas.sessions import HubUserGetIn, HubUserOut
from base.tenancy.context import HUB_SCOPE_KIND
from base.text_search import named_as

from .ownership import reads_as
from .seats import members_of, seats_taken
from .usage import _is_count


# ── People and permissions: people ──────────────────────────────────────────────────────────────────────────────────


#: What Employees searches in each person, as its table does.
SEARCHED = ("name", "email")


def people_of(slug: str) -> list[dict[str, Any]]:
    """The people of the business of ``slug``, owner first: those who entered (their ``Membership``, control's) and
    those the SaaS's last photo names that have not entered yet (``members``: erplora.com's accepted ones), each once,
    with what the hub keeps of their way in (``Credential``), their name as their face on the till shows it («My
    profile», else their Staff record, else their account's) and the role of the business
    that rules them (``business_role``; ``None``: their invitation's does, as it always does for the owner and the
    accountancy firm, ``INVITATION_ALONE``). Reads per side, never a join: who is a member is control's and the ways
    in and the roles are the hub's."""
    found = members_of(slug)
    credentials = {row.username: row for row in Credential.objects.filter(username__in=list(found))}
    profiles = {row.username: row for row in Profile.objects.filter(username__in=list(found))}
    records = staff_names(Scope(HUB_SCOPE_KIND, slug), found)
    held = _roles_held([username for username, person in found.items() if person["role"] not in INVITATION_ALONE])
    people = []
    for username, person in found.items():
        credential = credentials.get(username)
        profile = profiles.get(username)
        own = f"{profile.first_name} {profile.last_name}".strip() if profile is not None else ""
        shown = preferred_name(person["email"], own, records.get(username, ""), person["name"], person["email"])
        name = without_address(shown) or username
        people.append(
            {
                **person,
                "id": username,
                "name": name,
                "initials": access.initials(name),
                "credential": credential,
                "business_role": held.get(username),
                "ways": people_rules.ways(
                    pin=bool(credential and credential.pin_hash), badge=bool(credential and credential.badge_digest)
                ),
            }
        )
    return sorted(people, key=lambda person: (people_rules.role_rank(person["role"]), person["name"].casefold()))


def _roles_held(usernames: list[str]) -> dict[str, BusinessRole]:
    """The role of the business each of ``usernames`` holds, for those who hold one."""
    holders = HubUser.objects.filter(username__in=usernames, business_role__isnull=False).select_related("business_role")
    return {holder.username: holder.business_role for holder in holders}


def seats_of(slug: str) -> dict[str, Any]:
    """The places of the plan of the SaaS's last photo (``plan.max_users``; 0 is none) against those its people take."""
    used = seats_taken(slug)
    state = Hub.objects.filter(slug=slug).values_list("state", flat=True).first()
    plan = state.get("plan") if isinstance(state, dict) and isinstance(state.get("plan"), dict) else None
    known = plan is not None and _is_count(plan.get("max_users"))
    limit = plan["max_users"] or None if known else None
    return {"known": known, "used": used, "limit": limit, "full": limit is not None and used >= limit}


def _access(ways: dict[str, bool]) -> str:
    """How a person gets in, in words («Account + PIN»)."""
    words = {"account": pgettext("access", "Account"), "pin": pgettext("access", "PIN"), "badge": pgettext("access", "Badge")}
    return " + ".join(word for way, word in words.items() if ways[way])


def person_out(ctx: OperationContext, person: dict[str, Any]) -> dict[str, Any]:
    """A person as Employees shows them; their address only reaches whoever sees the team's contact details (the
    mark of ``PersonOut.email``)."""
    return {
        "id": person["id"],
        "name": person["name"],
        "initials": person["initials"],
        "email": person["email"],
        "role": person["role"],
        "role_name": role_name(person),
        "ways": person["ways"],
        "access": _access(person["ways"]),
        "entered": person["entered"],
        "me": signed_in_username(ctx) == person["id"],
    }


def role_name(person: dict[str, Any]) -> str:
    """The role that rules what ``person`` may do here, in words: the business's own by the name it gave it, else the
    one of their invitation in the reader's language."""
    return role_label(RoleHeld(person["role"], person["business_role"]))


def hub_user_of(ctx: OperationContext) -> HubUser | None:
    """The caller's ``HubUser`` in the active hub's database, read only (``base.services.sessions.acting_hub_user``
    makes it): an API key's is its maker's, whose own it reads as theirs (BASE-F125). ``None`` for the platform, a key
    made before its maker was recorded, nobody, or a person who has none there yet."""
    username = reads_as(ctx)
    return None if username is None else HubUser.objects.filter(username=username).first()


# Not an assistant tool: what the cards of the writes that link a person read to name them (``REFERS``).
@operation("base.hub_user.get", kind="query", permission=VIEW_HOME, input=HubUserGetIn, output=HubUserOut, ai=INTERNAL)
def hub_user_get(ctx: OperationContext, data: HubUserGetIn) -> dict[str, Any]:
    """A person of this business by their id in its database (``base.HubUser``), with access to it (a ``Membership``
    on the scope's host, control's): how a staff record's user or a conversation's assignee is named on the
    assistant's card. Anyone else, here or in another business, is ``NotFound``."""
    person = HubUser.objects.filter(pk=data.id).first()
    if person is None or not Membership.objects.filter(host=ctx.scope.key, user__username=person.username).exists():
        raise NotFound(gettext("That person is not in this business."), code="base.person_not_found")
    return {"id": person.pk, "name": team_name(person)}


def signed_in_username(ctx: OperationContext) -> str:
    return ctx.actor.get_username() if hasattr(ctx.actor, "get_username") else ""


#: What a person says that fits several people of the business (``person_of``).
PERSON_AMBIGUOUS = gettext_lazy("“%(said)s” matches several people: %(names)s. Say which one.")


def person_of(ctx: OperationContext, said: str) -> dict[str, Any]:
    """The person of this business ``said`` names: their id, else their name as a person says it (``named_as``).
    ``NotFound`` for anyone else (another business's, nobody) and ``Conflict`` naming them when several fit: the
    assistant asks which one."""
    people = people_of(ctx.scope.key)
    found = [person for person in people if person["id"] == said] or named_as(people, said, lambda person: person["name"])
    if not found:
        raise NotFound(gettext("That person is not in this business."), code="base.person_not_found")
    if len(found) > 1:
        names = ", ".join(person["name"] for person in found)
        raise Conflict(str(PERSON_AMBIGUOUS) % {"said": said.strip(), "names": names}, code="base.person_ambiguous")
    return found[0]


def signed_in_role(ctx: OperationContext) -> str:
    username = signed_in_username(ctx)
    role = Membership.objects.filter(host=ctx.scope.key, user__username=username).values_list("role", flat=True).first()
    return role or ""


def person_detail_out(ctx: OperationContext, person: dict[str, Any]) -> dict[str, Any]:
    """A person's page: what the hub keeps of their way in and of their role in this business, and what who asks may
    change of them."""
    actor, actor_role = signed_in_username(ctx), signed_in_role(ctx)
    credential = person["credential"]

    def may(badge: bool) -> bool:
        return people_rules.refusal(
            actor=actor, actor_role=actor_role, target=person["id"], target_role=person["role"], badge=badge
        ) is None

    manages = ctx.has(MANAGE_ROLES)
    refused = manages and people_rules.role_refusal(
        actor=actor, actor_role=actor_role, target=person["id"], target_role=person["role"]
    )
    return {
        **person_out(ctx, person),
        "pin_set_at": credential.pin_set_at if credential and credential.pin_hash else None,
        "badge_set_at": credential.badge_set_at if credential and credential.badge_digest else None,
        "business_role": str(person["business_role"].pk) if person["business_role"] else None,
        "role_refusal": refused or None,
        "may": {"remove_pin": may(False), "set_badge": may(True), "give_role": manages and not refused},
    }


@operation(
    "base.person.list",
    kind="query",
    permission=VIEW_HOME,
    input=PersonListIn,
    output=PersonListOut,
    ai=AI(
        description=(
            "Lists the people of this business: name, role (their invitation's: owner, admin, manager, employee; "
            "role_name, the one that rules them here: the business's own by its name when they hold one), how each one "
            "gets in (their erplora.com account, and a PIN or a badge at the shared tills) and whether they entered "
            "yet; and the places of the plan taken. Inviting, changing the role of an invitation or removing someone is "
            "done on erplora.com; a role of the business is given with base.role.assign."
        ),
        asks={
            "en": ("who has access to the business?", "list everyone and their role", "who still hasn't signed in?"),
            "es": ("¿quién tiene acceso al negocio?", "¿quién puede entrar en el negocio y con qué rol?"),
        },
    ),
)
def person_list(ctx: OperationContext, data: PersonListIn) -> dict:
    """Employees › Personal: every person once, owner first, with the plan's places."""
    shown = matching((person_out(ctx, person) for person in people_of(ctx.scope.key)), data.search, SEARCHED)
    return {"people": shown, "seats": seats_of(ctx.scope.key)}


@operation(
    "base.person.detail",
    kind="query",
    permission=ADMINISTER_HUB,
    input=PersonIn,
    output=PersonDetailOut,
    ai=AI(
        description=(
            "Reads one person of this business by their id: role, how they get in (PIN, badge), since when, and "
            "whether who asks may take their PIN away or give them a badge."
        ),
        asks={
            "en": ("how does Luis get in, PIN or badge?", "can Ana still use her PIN?"),
            "es": ("¿cómo entra Luis, con PIN o con placa?", "¿Ana tiene placa?"),
        },
    ),
)
def person_detail(ctx: OperationContext, data: PersonIn) -> dict:
    """A person's page, for who runs the business."""
    return person_detail_out(ctx, person_of(ctx, data.person))


def preferred_name(email: str, *names: str) -> str:
    """The first of ``names`` that is a name, else the first given; empty without any. erplora.com names an account
    without a name by its address (``email``), the hub keeps what goes before its «@», and «My profile» starts from
    that when a preference is saved: neither names a person while something else does."""
    given = [name for name in names if name]
    stand_in = without_address(email)
    return next((name for name in given if "@" not in name and name != stand_in), given[0] if given else "")


def person_label(user, scope: Scope | None) -> str:
    """How ``user`` is named in the business of ``scope``: their «My profile» name, else the name of their Staff record,
    else their erplora.com account's (:func:`preferred_name`), else their username. ``None`` where no business is at
    work (the platform's own host), which has no Staff to ask."""
    return _first_name_of(user, _record_of(scope, user), user.get_full_name()) or user.get_username()


def face_name(user, staff_name: str = "") -> str:
    """How ``user`` shows to a colleague, on the grid of a till and on what they do: their «My profile» name, else the
    name of their Staff record (``staff_name``), else their account's, else what goes before the «@» of their e-mail; never an address."""
    found = _first_name_of(user, staff_name, user.get_full_name(), user.email)
    return without_address(found or user.get_username())


def _first_name_of(user, *others: str) -> str:
    """``user``'s «My profile» name and ``others``, chosen by :func:`preferred_name`."""
    return preferred_name(user.email, _profile_name(user.get_username()), *others)


def _profile_name(username: str) -> str:
    profile = Profile.objects.filter(username=username).only("first_name", "last_name").first()
    return f"{profile.first_name} {profile.last_name}".strip() if profile is not None else ""


def team_name(person: HubUser | None) -> str:
    """How a person of this business's database (``base.HubUser``: the account of a staff record, who wrote a task,
    the agent of a conversation) shows to a colleague, as their face on the till does (``face_name``): their «My
    profile» name, else the name of their Staff record, else their account's, else what goes before the «@» of their
    e-mail, else their username; empty for nobody. A page of people is read with :func:`by_shown_name`, which brings
    the first two in its own query; for a person read without them, they are looked up."""
    return _team_name(person, person)


def team_name_at(row: Any, field: str) -> str:
    """:func:`team_name` of the person at ``row.<field>``, with the names its read brought (:func:`with_shown_names`)
    or, a row read without them, looked up."""
    return _team_name(getattr(row, field), row, f"{field}_")


def _team_name(person: HubUser | None, read: Any, prefix: str = "") -> str:
    """The name of ``person``, whose «My profile» and Staff names are the columns ``<prefix>own_name`` and
    ``<prefix>staff_name`` of ``read`` when its query brought them."""
    if person is None:
        return ""
    own = getattr(read, f"{prefix}own_name", None)
    if own is None:
        own = _profile_name(person.username)
    staff_name = getattr(read, f"{prefix}staff_name", None)
    if staff_name is None:
        staff_name = _records(current_business_scope()).get(person.pk, "")
    return without_address(preferred_name(person.email, own, staff_name, person.name, person.email) or person.username)


def team_names(usernames: Iterable[str]) -> dict[str, str]:
    """:func:`team_name` of each of ``usernames`` that is a person of this business, read now: a name kept when they
    did something goes stale once they name themselves in «My profile» or the business names them in Staff."""
    people = by_shown_name(HubUser.objects.filter(username__in=set(usernames)))
    return {person.username: team_name(person) for person in people}


def _own_name(username: str) -> Coalesce:
    """The «My profile» name of the person whose username is at ``username`` (``"author__username"``), as a column of
    the read, empty without one."""
    profile = Profile.objects.filter(username=OuterRef(username))
    full = profile.annotate(full=Trim(Concat("first_name", Value(" "), "last_name"))).values("full")[:1]
    return Coalesce(Subquery(full, output_field=CharField()), Value(""))


def _staff_name(person: str, records: dict[UUID, str]) -> Case:
    """The name of the Staff record (``records``, by its person's id) of the person whose id is at ``person``, as a
    column of the read, empty without one."""
    named = (When(**{person: pk}, then=Value(name)) for pk, name in records.items())
    return Case(*named, default=Value(""), output_field=CharField())


def with_shown_names(rows: QuerySet, *fields: str) -> QuerySet:
    """``rows`` with what names the person at each of ``fields`` (a key to ``base.HubUser``), for :func:`team_name_at`:
    their «My profile» and Staff names, with one read of Staff for the whole page."""
    records = _records(current_business_scope())
    own = {f"{field}_own_name": _own_name(f"{field}__username") for field in fields}
    return rows.annotate(**own, **{f"{field}_staff_name": _staff_name(f"{field}_id", records) for field in fields})


def team_roles(ctx: OperationContext) -> dict[str, str]:
    """``{username: role}`` of the team of this business: control's memberships of the scope's host, read first (a
    query never joins two databases)."""
    return dict(Membership.objects.team(ctx.scope.key).values_list("user__username", "role"))


def team(ctx: OperationContext, roles: dict[str, str] | None = None) -> QuerySet[HubUser]:
    """The people of this business in its own database (``base.HubUser``) who are still in it and have access to it."""
    return HubUser.objects.filter(username__in=list(team_roles(ctx) if roles is None else roles), is_active=True)


#: What a search among people looks into by the name each shows (:func:`by_shown_name`), before their account's.
SHOWN_NAMES = ("own_name", "staff_name")


def by_shown_name(people: QuerySet[HubUser]) -> QuerySet[HubUser]:
    """``people`` with what names each for :func:`team_name`, in the columns ``SHOWN_NAMES`` (their «My profile» name
    and their Staff record's, with one read of Staff), sorted by the first that names them, else by their account's name,
    else by their address: the order of the names a colleague reads."""
    shown = people.annotate(
        own_name=_own_name("username"), staff_name=_staff_name("pk", _records(current_business_scope()))
    )
    names = [_if_a_name(column) for column in (*SHOWN_NAMES, "name")]
    return shown.order_by(Coalesce(*names, NullIf("email", Value("")), "username"), "id")


def _if_a_name(column: str) -> Case:
    """The column ``column`` of a person where it names them as :func:`preferred_name` reads it: not empty, not an
    address and not what goes before the «@» of theirs, which a profile made by choosing a language starts from."""
    stand_in = Func(F("email"), Value("@"), Value(1), function="split_part")
    no_name = Q(**{column: ""}) | Q(**{f"{column}__contains": "@"}) | Q(**{column: stand_in})
    return Case(When(no_name, then=Value(None)), default=F(column), output_field=CharField())


def face_in(scope: Scope, user: Any) -> str:
    """The name on the face of ``user`` on a grid of the till (:func:`faces_of`), for what is said once it is tapped."""
    return face_name(user, _record_of(scope, user))


def faces_of(scope: Scope, people: Iterable[tuple[Any, Any]]) -> list[dict[str, Any]]:
    """The faces of ``people`` (each, their way in and their user) on a grid of the till: id, name, initials and how
    many digits their PIN has, sorted by name."""
    people = list(people)
    names = staff_names(scope, (user.get_username() for _, user in people))
    found = []
    for credential, user in people:
        name = face_name(user, names.get(user.get_username(), ""))
        found.append(
            {"id": str(credential.pk), "name": name, "initials": access.initials(name), "pin_length": credential.pin_length}
        )
    return sorted(found, key=lambda face: face["name"].casefold())


#: Staff's directory: the business's records of its team, each with the business user it hangs from (STAFF-F03).
STAFF_DIRECTORY = "staff.member.list"


def _records(scope: Scope) -> dict[UUID, str]:
    """The name of each Staff record linked to a person, by that person's id (``base.HubUser``): the name the business
    knows its team member by. Read from Staff's directory as the platform; none while Staff is off or absent."""
    try:
        rows = list(every_row(system_context(scope), STAFF_DIRECTORY, limit=sys.maxsize))
    except AppInactive:
        return {}
    return {row.user_id: row.full_name.strip() for row in rows if row.user_id and row.full_name.strip()}


def staff_names(scope: Scope, usernames: Iterable[str]) -> dict[str, str]:
    """The name of the Staff record each of ``usernames`` is linked to, for those that have one."""
    linked = dict(HubUser.objects.filter(username__in=set(usernames)).values_list("pk", "username"))
    records = _records(scope) if linked else {}
    return {username: records[pk] for pk, username in linked.items() if pk in records}


def _record_of(scope: Scope | None, user: Any) -> str:
    """The name of ``user``'s Staff record in the business of ``scope``; empty without one."""
    username = user.get_username()
    return staff_names(scope, [username]).get(username, "") if scope is not None else ""


def actor_name(who) -> str:
    """Whoever acts as a colleague reads them, kept on what they do (a note on a card, a kitchen ticket, a table's
    check): a person by the name their face shows in the business at work (``face_in``); anything else (the platform,
    an API key) as it is."""
    if who is None:
        return ""
    if hasattr(who, "get_username"):
        return face_in(current_business_scope(), who)
    return str(who)


#: The name of whoever acts, by the context of the operation that read it (``acting_name``), while that context lives.
_ACTING: dict[int, str] = {}


def acting_name(ctx: OperationContext) -> str:
    """:func:`actor_name` of whoever acts in ``ctx``, read once for the whole operation: creating ten services or
    booking a year of weekly appointments signs every row with one read of Staff. Each request brings its own context,
    so a name changed meanwhile is read again by the next one."""
    key = id(ctx)
    if key not in _ACTING:
        _ACTING[key] = actor_name(ctx.actor)
        weakref.finalize(ctx, _ACTING.pop, key, None)
    return _ACTING[key]


#: The characters most apps keep of whoever did something.
ACTOR_LENGTH = 128


def actor_label(ctx: OperationContext, length: int = ACTOR_LENGTH) -> str:
    """Whoever acts, to keep on what they do and show as it is: the name a colleague reads, never their address."""
    return acting_name(ctx)[:length]


def actor_account(ctx: OperationContext, length: int = ACTOR_LENGTH) -> str:
    """Whoever acts, to keep on what they do and compare or name when it is read: their account (``saas:<id>``), which
    does not change with their name."""
    return "" if ctx.actor is None else str(ctx.actor)[:length]


def actor_names(users: Iterable[Any]) -> dict[str, str]:
    """:func:`actor_name` of each of ``users``, by username, with one read of Staff for all of them."""
    users = list(users)
    names = staff_names(current_business_scope(), (user.get_username() for user in users))
    return {user.get_username(): face_name(user, names.get(user.get_username(), "")) for user in users}


def without_address(name: str) -> str:
    """``name`` without an email address in it: erplora.com names an account without a name by its address, and a
    colleague's address only reaches whoever sees the team's contact details. Then the part before the «@»."""
    return name.split("@", 1)[0]
