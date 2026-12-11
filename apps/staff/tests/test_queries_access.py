"""Whether the caller may run any of several writes: the reads that check them before the assistant's card ask for no
more than any of those writes asks for (STAFF-F01 to STAFF-F06, STAFF-F13, STAFF-F17)."""

import pytest
from live.errors import PermissionDenied

from apps.staff.queries.access import require_any

from .conftest import ctx_for

WRITES = ("staff.change_member", "staff.delete_member")


@pytest.mark.parametrize("permission", WRITES)
def test_any_one_of_the_writes_permissions_is_enough(permission):
    require_any(ctx_for(permissions={permission}), WRITES)


def test_none_of_them_is_refused_naming_the_first():
    with pytest.raises(PermissionDenied) as refused:
        require_any(ctx_for(permissions={"staff.view"}), WRITES)
    assert refused.value.permission == "staff.change_member"
