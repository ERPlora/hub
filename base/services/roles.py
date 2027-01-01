"""The roles a business makes for itself (``base.role.create``, ``update`` and ``delete``, BASE-F127 to BASE-F129) and who
has each (``base.role.assign``, BASE-F130)."""

from collections.abc import Mapping
from functools import partial

from django.db import IntegrityError
from django.utils import translation
from django.utils.translation import gettext, gettext_lazy as _, ngettext
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.meta import all_live_app_configs
from live.operations import AI, atomic, on_commit, operation
from live.outbox import record_event

from base import events, queries, roles
from base import people as people_rules
from base.models import HubUser
from base.approvals import approvable_permissions
from base.models.roles import NAME_UNIQUE, BusinessRole
from base.permissions import (
    MANAGE_ROLES, OWNER_ONLY, RoleHeld, approvable_for, grantable, permissions_of_role, refused_outright, role_label,
)
from base.schemas.roles import RoleAssignIn, RoleAssignOut, RoleCreateIn, RoleDeleteOut, RoleIn, RoleRowOut, RoleUpdateIn
from base.services.sessions import _account_id, _wake_open_apps

STATE_LABELS = {
    roles.ON: _("Allowed"),
    roles.APPROVAL: _("With approval"),
    roles.OFF: _("No"),
}


@operation(
    "base.role.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_ROLES,
    input=RoleCreateIn,
    output=RoleRowOut,
    ai=AI(
        description=(
            "Makes a role of this business by duplicating another, basic or the business's own: it allows the same "
            "until base.role.update changes it. Give it the name the person says. It never allows more than who makes "
            "it may do."
        ),
        asks={
            "en": (
                "create a Cashier role from the employee one",
                "duplicate the manager role and call it Shift lead",
                "make a new role for the kitchen copied from the employee one",
            ),
            "es": (
                "crea el rol Cajero a partir del de empleado",
                "duplica el rol de encargado y llámalo Jefe de turno",
                "hazme un rol nuevo para cocina copiado del de empleado",
            ),
        },
    ),
)
def role_create(ctx: OperationContext, data: RoleCreateIn) -> dict:
    """Makes a role of the business's own as a copy of another, basic or own, with a new name and description; it starts
    with what the other allows.

    Change what it allows with base.role.update and give it to a person with base.role.assign."""
    basic = queries.roles.basic_role(data.based_on)
    if basic is None:
        source = queries.roles.business_role(data.based_on)
        origin, states = source.origin, dict(source.states)
    else:
        origin, states = basic.value, _states_of_basic(ctx, basic.value)
    role = BusinessRole(name=_named(data.name), description=data.description.strip(), origin=origin, states=states)
    _held_by_who_asks(ctx, _does(RoleHeld(origin, role)))
    _save(role)
    record_event(ctx, events.ROLE_CREATED, {"id": str(role.pk)})
    return queries.roles.role_row(ctx, role)


def _states_of_basic(ctx: OperationContext, origin: str) -> dict[str, str]:
    on = queries.roles.configs_on(ctx.scope)
    approved = approvable_for(origin, approvable_permissions(on))
    return roles.effective({}, grantable(on), given=permissions_of_role(origin), approvable=approved)


def _update_summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """Each permission in its business words, as «What it allows» says it, and what it becomes."""
    phrases = {
        permission: str(phrase)
        for config in queries.roles.configs_on(ctx.scope)
        for permission, phrase in config.permissions.items()
    }
    changes = arguments.get("states")
    if not isinstance(changes, dict) or not changes:
        return fields
    lines = [
        {"name": permission, "label": phrases[permission], "kind": "text", "value": str(STATE_LABELS[state])}
        for permission, state in changes.items()
        if permission in phrases and state in STATE_LABELS
    ]
    return [*(field for field in fields if field["name"] != "states"), *lines]


@operation(
    "base.role.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_ROLES,
    input=RoleUpdateIn,
    output=RoleRowOut,
    ai={
        "description": (
            "Changes a role the business made (never a basic one: duplicate it with base.role.create): its name, its "
            "description or what it allows. Send only the permissions that change, by their name in base.role.detail. "
            "It never allows more than who changes it may do, and nobody changes the role they hold themselves (mine "
            "in base.role.detail). Whoever has the role notices at once."
        ),
        "risk": "high",
        # The role said in words, found as the write finds it: several or none draw no card.
        "check": "base.role.find",
        "preview": {"operation": "base.role.find", "fields": ["members"]},
        "summary": _update_summary,
        "asks": {
            "en": (
                "the Cashier role shouldn't be able to void sales",
                "let the Shift lead role see the costs",
                "rename the Cashier role to Evening till",
            ),
            "es": (
                "que el rol Cajero no pueda anular ventas",
                "deja que el rol Jefe de turno vea los costes",
                "cambia el nombre del rol Cajero a Caja de tarde",
            ),
        },
    },
)
def role_update(ctx: OperationContext, data: RoleUpdateIn) -> dict:
    """Changes a role of the business's own: its name, its description or what it allows, permission by permission; only
    what is sent changes.

    Every open device of the business reads the change at once."""
    sent = data.model_dump(exclude_none=True, exclude={"role"})
    if not sent:
        raise InvalidPayload(gettext("Nothing to change."), code="base.nothing_to_change")
    role = _own_role(ctx, data.role)
    _not_their_own(ctx, role)
    if data.name is not None:
        role.name = _named(data.name)
    if data.description is not None:
        role.description = data.description.strip()
    if data.states:
        before = _does(RoleHeld(role.origin, role))
        role.states = _changed_states(ctx, role, data.states)
        _held_by_who_asks(ctx, roles.raised(before, _does(RoleHeld(role.origin, role))))
    _save(role)
    record_event(ctx, events.ROLE_UPDATED, {"id": str(role.pk)})
    on_commit(partial(_wake_open_apps, ctx.scope.key))
    return queries.roles.role_row(ctx, role)


def _changed_states(ctx: OperationContext, role: BusinessRole, changes: dict[str, str]) -> dict[str, str]:
    """What ``role`` keeps once ``changes`` are saved in it: permissions of the apps that are on, none of them the
    owner's alone, and left to approval only what a manager can approve."""
    if OWNER_ONLY & changes.keys():
        message = gettext("That is only the owner's of the business: no role gives it.")
        raise PermissionDenied(message, code="base.role_owner_only", fields={"states": message})
    on = queries.roles.configs_on(ctx.scope)
    apps, approved = grantable(on), approvable_permissions(on)
    if not changes.keys() <= {permission for permissions in apps.values() for permission in permissions}:
        message = gettext("That permission is not of any app that is on in this business.")
        raise InvalidPayload(message, code="base.role_permission_unknown", fields={"states": message})
    if any(state == roles.APPROVAL and permission not in approved for permission, state in changes.items()):
        message = gettext("That cannot be approved with a PIN: choose allowed or no.")
        raise InvalidPayload(message, code="base.role_not_approvable", fields={"states": message})
    return roles.saved(role.states, apps, permissions_of_role(role.origin), approvable_for(role.origin, approved), changes)


@operation(
    "base.role.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_ROLES,
    input=RoleIn,
    output=RoleDeleteOut,
    ai={
        "description": (
            "Deletes a role the business made, for good; never a basic one. Refused while somebody of the business has "
            "it."
        ),
        "risk": "high",
        "check": "base.role.find",
        "preview": {"operation": "base.role.find", "fields": ["members"]},
        "asks": {
            "en": ("delete the Cashier role", "we don't use the Shift lead role any more, remove it"),
            "es": ("borra el rol Cajero", "ya no usamos el rol Jefe de turno, elimínalo"),
        },
    },
)
def role_delete(ctx: OperationContext, data: RoleIn) -> dict:
    """Deletes a role of the business's own, only while nobody of the business holds it."""
    role = _own_role(ctx, data.role)
    key = str(role.pk)
    members = queries.roles.members_by_role(ctx.scope)[key]
    if members:
        raise Conflict(
            ngettext(
                "%(n)s person has this role. Give them another before deleting it.",
                "%(n)s people have this role. Give them another before deleting it.",
                members,
            )
            % {"n": members},
            code="base.role_in_use",
        )
    HubUser.objects.filter(business_role=role).update(business_role=None)
    role.delete()
    record_event(ctx, events.ROLE_DELETED, {"id": key})
    return {"key": key}


@operation(
    "base.role.assign",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE_ROLES,
    input=RoleAssignIn,
    output=RoleAssignOut,
    ai={
        "description": (
            "Gives a person one of the business's own roles (origin own in base.role.list), or returns them to the one "
            "of their invitation. Never the owner, the accountancy firm nor oneself, and never more than who gives it "
            "may do. It takes effect at once. Another basic one is given on erplora.com."
        ),
        "risk": "high",
        # The person and the role said in words, found as the write finds them: several or none draw no card.
        "check": ("base.role.person", "base.role.find"),
        "preview": {"operation": "base.role.find", "fields": ["members"]},
        "asks": {
            "en": (
                "give Luis the Cashier role",
                "put Ana on the Shift lead role",
                "take the Cashier role away from Luis",
            ),
            "es": (
                "dale a Luis el rol Cajero",
                "pon a Ana con el rol Jefe de turno",
                "quítale a Luis el rol Cajero",
            ),
        },
    },
)
def role_assign(ctx: OperationContext, data: RoleAssignIn) -> dict:
    """Gives a person a role of the business's own, or returns them to the role of their invitation. Their open devices
    follow what they may do now, without signing in again.

    Other basic roles are given on erplora.com. Refused for the owner, the accountancy firm, oneself and anyone who is
    not below the person who asks."""
    person = queries.people.person_of(ctx, data.person)
    why = people_rules.role_refusal(
        actor=queries.people.signed_in_username(ctx),
        actor_role=queries.people.signed_in_role(ctx),
        target=person["id"],
        target_role=person["role"],
    )
    if why is not None:
        message = str(people_rules.ROLE_REFUSALS[why])
        raise PermissionDenied(message, code=why, fields={"person": message})
    held = RoleHeld(person["role"], _role_to_give(ctx, data.role, person))
    _held_by_who_asks(ctx, _does(held), field="role")
    HubUser.objects.update_or_create(
        username=person["id"],
        defaults={"business_role": held.own},
        # Somebody erplora.com names who has no row here yet: their entry brings the rest up to date.
        create_defaults={
            "business_role": held.own,
            "account_id": _account_id(person["id"]),
            "email": person["email"],
            "name": person["name"],
        },
    )
    record_event(ctx, events.ROLE_ASSIGNED, {"person": person["id"], "id": str(held.own.pk) if held.own else None})
    on_commit(partial(_wake_open_apps, ctx.scope.key))
    with translation.override(ctx.language):
        return {
            "person": person["id"],
            "name": person["name"],
            "role": str(held.own.pk) if held.own else held.invitation,
            "label": role_label(held),
        }


def _role_to_give(ctx: OperationContext, said: str, person: dict) -> BusinessRole | None:
    """The role of the business ``said`` names (``role_key``), held until the COMMIT so nobody deletes it meanwhile;
    ``None`` for the role of the person's invitation."""
    key = queries.roles.role_key(ctx, said)
    basic = queries.roles.basic_role(key)
    if basic is None:
        return queries.roles.business_role(key, for_update=True)
    if basic.value != person["role"]:
        message = gettext("That role is given on erplora.com. Here you give one of the business's own.")
        raise Conflict(message, code="base.role_basic", fields={"role": message})
    return None


def _own_role(ctx: OperationContext, said: str) -> BusinessRole:
    """The role of the business ``said`` names (``role_key``), held until the COMMIT; never a basic one."""
    key = queries.roles.role_key(ctx, said)
    if queries.roles.basic_role(key) is not None:
        raise Conflict(
            gettext("This is one of erplora.com's roles. Duplicate it and change the copy."), code="base.role_basic"
        )
    return queries.roles.business_role(key, for_update=True)


def _not_their_own(ctx: OperationContext, role: BusinessRole) -> None:
    """Nobody changes the role that rules what they may do, not even to give it less: somebody else who manages roles
    does, as with the role of a person (``base.people.role_refusal``)."""
    held = queries.roles.signed_in_role_held(ctx)
    if held is not None and held.own is not None and held.own.pk == role.pk:
        message = str(people_rules.ROLE_REFUSALS[people_rules.ROLE_OWN])
        raise PermissionDenied(message, code=people_rules.ROLE_OWN)


def _named(name: str) -> str:
    name = " ".join(name.split())
    if not name:
        message = gettext("Give the role a name.")
        raise InvalidPayload(message, code="base.role_name_required", fields={"name": message})
    return name


def _does(held: RoleHeld) -> dict[str, str]:
    """What a role does with each permission of every app of this deployment, also one that is off today."""
    return queries.roles.states_of(held, all_live_app_configs())


def _held_by_who_asks(ctx: OperationContext, states: Mapping[str, str], *, field: str = "states") -> None:
    """Nobody lets a role, or a person by a role, do more than they may do themselves: what it does they do too, and what
    it leaves to approval their own role does not say no to."""
    lacking = {permission: state for permission, state in states.items() if state != roles.OFF and not ctx.has(permission)}
    if roles.ON in lacking.values() or refused_outright(ctx.actor, ctx.scope, lacking):
        message = gettext("A role may not allow more than you may do yourself.")
        raise PermissionDenied(message, code="base.role_beyond_editor", fields={field: message})


def _save(role: BusinessRole) -> None:
    try:
        with atomic():
            role.save()
    except IntegrityError as error:
        if NAME_UNIQUE not in str(error):
            raise
        message = gettext("There is already a role with that name. Choose another.")
        raise Conflict(message, code="base.role_name_taken", fields={"name": message}) from None
