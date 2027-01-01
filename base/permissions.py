"""What a user may do on a host.

Exception to "only services.py and queries.py touch the ORM": the context builder needs the Membership, the role the
business gave the person (in the business's own database) and a fresh copy of the user before any operation runs, so it
cannot go through one. This module only reads.
"""

from collections.abc import Collection, Iterable
from typing import Any, NamedTuple

from django.contrib.auth import get_user_model
from live.context import OperationContext, Scope
from live.meta import LiveAppConfig, all_live_app_configs, permissions_for_role
from live.permissions import refusal

from base import roles
from base.models import Membership
from base.models.roles import BusinessRole
from base.tenancy.context import PLATFORM_SCOPE_KIND


#: Everyone of the hub sees the Home; who runs it (owner, admin) is told the platform's steps and counters, and keeps
#: its devices and the way in. Here, not in ``base.queries``, so ``base.services`` can name them too.
VIEW_HOME = "base.view_home"
ADMINISTER_HUB = "base.administer_hub"
#: Who makes, adjusts and deletes the roles of the business (``base.role.*``): the owner, an administrator and whoever a
#: role of the business lets.
MANAGE_ROLES = "base.manage_roles"
#: Who creates, changes and deletes the fields the business adds to its records (``base.record_field.*``).
CONFIGURE_CUSTOM_FIELDS = "base.configure_custom_fields"
#: Who may open this business and its «Members» on erplora.com's panel from the Hub. erplora.com lets only the owner and
#: an administrator manage it, by the role of their invitation, and knows no role of the business.
OPEN_MANAGEMENT = "base.open_management"

#: Owning the business: buying for it on erplora.com (the plan, an app of the Store), resetting it and its copies. Only
#: its owner, as on erplora.com, where the plan, the billing and the hand-over are the owner's alone.
OWN_BUSINESS = "base.own_business"
#: What the owner holds and no other role does: an administrator runs the business, it does not own it.
OWNER_ONLY = frozenset({OWN_BUSINESS})
#: The invitations no role of the business rules over: the owner always owns the business, and the accountancy firm
#: only reads, which is why it takes no place of the plan.
INVITATION_ALONE = frozenset({Membership.Role.OWNER, Membership.Role.ACCOUNTANT})
#: What only the role of the invitation gives, whatever role of the business rules over it.
INVITATION_ONLY = frozenset({OPEN_MANAGEMENT})
#: The basic role that only reads: nobody approves it anything, so what it may not do is a no, never a manager's PIN.
READS_ONLY = frozenset({Membership.Role.ACCOUNTANT})


def approvable_for(role: str, approvable: Collection[str]) -> Collection[str]:
    """What of ``approvable`` a manager may approve for whoever basic ``role`` rules, or a role of the business made
    from it: nothing for the accountancy firm, which only reads."""
    return frozenset() if role in READS_ONLY else approvable


class RoleHeld(NamedTuple):
    """What a person is in a business: the role of their invitation (a ``Membership.Role`` value) and, if they were given
    one, the role of the business that rules over it."""

    invitation: str
    own: BusinessRole | None


def role_label(held: RoleHeld) -> str:
    """How the role that rules is named: as the business wrote it, or the membership's one in the active language
    (a basic role, or ERPlora's support)."""
    if held.own is not None:
        return held.own.name
    return str(dict(Membership._meta.get_field("role").flatchoices)[held.invitation])


def is_a_person(actor: Any) -> bool:
    """Whether ``actor`` is a signed-in person (a control user), not the platform, an API key or nobody."""
    return hasattr(actor, "get_username") and bool(getattr(actor, "is_authenticated", False))


def role_held(user: Any, scope: Scope) -> RoleHeld | None:
    """The role of ``user`` on ``scope``, read from the business at work; ``None`` without a ``Membership`` there, as for
    whoever is no person. The owner and the accountancy firm keep the role of their invitation whatever role of the
    business their row names."""
    if not is_a_person(user):
        return None
    invitation = Membership.objects.filter(user=user, host=scope.key).values_list("role", flat=True).first()
    if invitation is None:
        return None
    own = None
    if invitation not in INVITATION_ALONE:
        own = BusinessRole.objects.filter(people__username=user.get_username()).first()
    return RoleHeld(invitation, own)


def access_for(user: Any, scope: Scope) -> frozenset[str]:
    """What ``user`` may do on ``scope``: ``{"*"}`` for an active superuser on the platform's scope; else what the role
    the business gave them allows, or without one, what the role of their invitation there gives; else nothing.

    A superuser is ERPlora's staff, whose place is the Hub admin on the platform host: on a
    business's host it holds only what a ``Membership`` there gives it, like anyone (the staff copy ``saas-staff:<id>``
    never has one). What each basic role gets, ``permissions_of_role``. The owner and the accountancy firm keep the role
    of their invitation whatever role of the business their row names (``INVITATION_ALONE``), and what only the
    invitation gives (``INVITATION_ONLY``) comes from it under any role of the business. The role of the business
    is read from the business's own database, the one at work (``use_hub``); outside one it fails, as any model of a
    business does.
    """
    if user is None or not user.is_authenticated or not user.is_active:
        return frozenset()
    if user.is_superuser and scope.kind == PLATFORM_SCOPE_KIND:
        return frozenset({"*"})
    held = role_held(user, scope)
    if held is None:
        return frozenset()
    if held.own is None:
        return permissions_of_role(held.invitation)
    return permissions_of_business_role(held.own) | (permissions_of_role(held.invitation) & INVITATION_ONLY)


def states_of_business_role(
    role: BusinessRole, configs: Iterable[LiveAppConfig], approvable: Collection[str] = frozenset()
) -> dict[str, str]:
    """What a role of the business does with each permission of ``configs`` it may hold. An app turned on after it was
    saved does what it does for the basic role it came from (``base.roles``): what that role lacks of ``approvable`` it
    leaves to approval."""
    return roles.effective(
        role.states,
        grantable(configs),
        given=permissions_of_role(role.origin),
        approvable=approvable_for(role.origin, approvable),
    )


def permissions_of_business_role(role: BusinessRole) -> frozenset[str]:
    """What a role of the business allows, of every app of this deployment."""
    allowed = states_of_business_role(role, all_live_app_configs())
    return frozenset(permission for permission, state in allowed.items() if state == roles.ON)


def require_any(ctx: OperationContext, permissions: tuple[str, ...]) -> None:
    """Refuse whoever holds none of ``permissions``: a read that checks several writes before the assistant's card asks
    for what any of those writes asks for, no more."""
    if not any(ctx.has(permission) for permission in permissions):
        raise refusal(permissions[0])


def refused_outright(user: Any, scope: Scope, approvable: Collection[str]) -> frozenset[str]:
    """Which of ``approvable``, the permissions of commands a manager may approve (``base.approvals``), the role that
    rules ``user`` on ``scope`` says no to: refused, with no approval to ask for. A basic role says no to none but the
    accountancy firm's, which only reads: to all it does not hold."""
    return refused_by(role_held(user, scope), approvable)


def refused_by(held: RoleHeld | None, approvable: Collection[str]) -> frozenset[str]:
    """Which of ``approvable`` the role ``held`` says no to (``refused_outright``); none for nobody of the business."""
    if held is None:
        return frozenset()
    if held.own is None:
        given, allowed = permissions_of_role(held.invitation), approvable_for(held.invitation, approvable)
        states = {permission: roles.basic_state(permission, given, allowed) for permission in approvable}
    else:
        states = states_of_business_role(held.own, all_live_app_configs(), approvable)
    return frozenset(permission for permission in approvable if states.get(permission, roles.OFF) == roles.OFF)


def grantable(configs: Iterable[LiveAppConfig]) -> dict[str, tuple[str, ...]]:
    """Each app's permissions a role of the business may hold: all it declares but what is the owner's alone and what
    only the invitation gives."""
    withheld = OWNER_ONLY | INVITATION_ONLY
    return {
        config.label: tuple(permission for permission in config.permissions if permission not in withheld)
        for config in configs
    }


def permissions_of_role(role: str) -> frozenset[str]:
    """What ``role`` (a ``Membership.Role``) gives on a host: the owner, every permission declared by every app; an
    administrator and ERPlora's support, all of them but ``OWNER_ONLY``; manager and employee, what each app's
    ``role_permissions`` gives them, which never names ``OWNER_ONLY`` (``base/tests/test_permissions.py``)."""
    configs = all_live_app_configs()
    declared = frozenset(permission for config in configs for permission in config.permissions)
    if role == Membership.Role.OWNER:
        return declared
    if role in (Membership.Role.ADMIN, Membership.SUPPORT):
        return declared - OWNER_ONLY
    return permissions_for_role(configs, role)


def reload_user(user: Any) -> Any:
    """The same user read again from the database (``None`` if there is no user or it was deleted)."""
    if user is None or not user.is_authenticated:
        return None
    return get_user_model().objects.filter(pk=user.pk).first()
