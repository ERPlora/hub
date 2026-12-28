"""Who can do what a person's role cannot, for the model to say it: the roles above theirs by the name the screens give
them in the chat's language. Told «a manager» in English, the model called that role each time by another name."""

from django.utils import translation

from base.models import Membership
from base.permissions import OWNER_ONLY, permissions_of_role

Role = Membership.Role

#: What a manager may not do though most of what an employee may not is theirs (``base.administer_hub``).
RUNS_THE_BUSINESS = "running the business itself (its apps, settings, people and devices)"


def role_name(role: str, language: str) -> str:
    """A role as the screens name it in ``language``, quoted."""
    with translation.override(language):
        return f"«{Role(role).label}»"


def who_runs_it(language: str) -> str:
    return f"the {role_name(Role.OWNER, language)} or an {role_name(Role.ADMIN, language)}"


def _a_manager(language: str) -> str:
    return f"a {role_name(Role.MANAGER, language)} or the {role_name(Role.OWNER, language)}"


def who_can(invitation: str, permission: str | None, language: str) -> str:
    """Who holds ``permission`` above a person invited as ``invitation``; above an administrator there is only the
    owner."""
    if invitation not in (Role.EMPLOYEE, Role.MANAGER, Role.ACCOUNTANT) or permission in OWNER_ONLY:
        return f"the {role_name(Role.OWNER, language)}"
    if invitation == Role.EMPLOYEE and permission in permissions_of_role(Role.MANAGER):
        return _a_manager(language)
    return who_runs_it(language)


def who_can_in_general(invitation: str, language: str) -> str:
    """Who can do what a person invited as ``invitation`` cannot, whatever it is, as «… can»."""
    if invitation == Role.EMPLOYEE:
        return f"{_a_manager(language)} can ({RUNS_THE_BUSINESS}, only {who_runs_it(language)})"
    return f"{who_can(invitation, None, language)} can"
