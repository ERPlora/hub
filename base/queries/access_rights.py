"""Who can give a person a screen it may not open (``base.access.grantors``): the names «No access» shows."""

from typing import Any

from live.context import OperationContext
from live.operations import operation

from base import people as people_rules
from base.permissions import VIEW_HOME
from base.schemas.sessions import GrantorsIn, GrantorsOut

from .people import people_of, signed_in_role, without_address


@operation(
    "base.access.grantors",
    kind="query",
    permission=VIEW_HOME,
    input=GrantorsIn,
    output=GrantorsOut,
    ai={
        "description": "Not an assistant tool: names who of the business can give the person a screen it may not "
        "open (by changing its role on erplora.com), for the «No access» screen."
    },
)
def access_grantors(ctx: OperationContext, data: GrantorsIn) -> dict[str, Any]:
    """The people of the business who can give the person who asks more access, by name only, from the top role down.

    What the screen a person may not open shows. A role is changed on erplora.com by someone at least two roles above
    the person, who gives a role between the two: an employee asks the owner or an administrator, and a manager only the
    owner. People invited who have not entered yet count too; never an email, and an account without a name shows the
    part of its email before the at sign."""
    rank = people_rules.role_rank(signed_in_role(ctx))
    return {
        "grantors": [
            {"name": without_address(person["name"])}
            for person in people_of(ctx.scope.key)
            if people_rules.role_rank(person["role"]) + 1 < rank
        ]
    }
