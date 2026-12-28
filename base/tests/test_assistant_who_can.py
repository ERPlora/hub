"""Who the model is told can do what a person's role cannot: by the permission it takes and by the names the screens
give the roles in the chat's language."""

import pytest

from base.assistant.who_can import role_name, who_can
from base.models import Membership

Role = Membership.Role

BY_A_MANAGER = "demo.manage"
BY_WHO_RUNS_IT = "base.administer_hub"


@pytest.mark.parametrize(
    ("role", "es", "en"),
    [
        (Role.OWNER, "«Propietario»", "«Owner»"),
        (Role.ADMIN, "«Administrador»", "«Admin»"),
        (Role.MANAGER, "«Encargado»", "«Manager»"),
        (Role.EMPLOYEE, "«Empleado»", "«Employee»"),
    ],
)
def test_a_role_is_named_as_the_screens_do_in_the_language_of_the_chat(role, es, en):
    assert (role_name(role, "es"), role_name(role, "en")) == (es, en)


@pytest.mark.parametrize(
    ("role", "permission", "who"),
    [
        (Role.EMPLOYEE, BY_A_MANAGER, "a «Encargado» or the «Propietario»"),
        (Role.EMPLOYEE, BY_WHO_RUNS_IT, "the «Propietario» or an «Administrador»"),
        (Role.MANAGER, BY_WHO_RUNS_IT, "the «Propietario» or an «Administrador»"),
        (Role.ACCOUNTANT, BY_A_MANAGER, "the «Propietario» or an «Administrador»"),
        (Role.ADMIN, BY_WHO_RUNS_IT, "the «Propietario»"),
    ],
)
def test_who_can_is_who_holds_the_permission_above_the_person(role, permission, who):
    assert who_can(role, permission, "es") == who
