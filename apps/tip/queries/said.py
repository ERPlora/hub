"""What a write of Tips takes by the words a person said, found as the write finds it (BASE-F97): the sale a new tip is
recorded on and the payment method it was paid with, and the roles of Staff the lines of a rule of the split take. The
assistant's card names what each one finds, and the write checks them with the same read before its card: words no
record fits, or several payment methods do, draw no card and the model asks which one. No tool and no route: each read
takes its data by the names the write gives them."""

from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, operation

from apps.sale.models.sales import Sale
from apps.sale.queries.payment_methods import find_method
from apps.sale.queries.sales import find_sale
from apps.staff.queries.roles import role_for
from apps.tip.schemas.said import FoundAllOut, FoundOut, MethodSaidIn, RoleSaidIn, RuleLinesIn, SaleSaidIn

SALE_NOT_FOUND = _("That sale does not exist.")
SALE_VOIDED = _("That sale is voided: it takes no tip.")
POOL_IS_MANAGED = _("Only whoever manages the tips records one to the pool.")

NOTHING_SAID = {"id": None, "name": ""}
# A tip takes the sale and the payment method a person says with no permission of Sales: only whoever may record one
# hears what the words find.
RECORD_A_TIP = "tip.add_tip"
# A rule takes the roles of Staff with no permission of Staff: only whoever may change the split hears which ones.
CHANGE_THE_SPLIT = "tip.manage"


def tipped_sale(sale_id: UUID | None, number: str | None) -> Sale:
    """The sale a tip goes on, by its id or its number, among every sale of the business: one charged and neither voided
    nor refunded whole."""
    try:
        sale = find_sale(sale_id, number)
    except NotFound:
        raise Conflict(str(SALE_NOT_FOUND), code="tip.sale_not_found") from None
    if sale.status != Sale.Status.COMPLETED:
        raise Conflict(str(SALE_VOIDED), code="tip.sale_voided")
    return sale


def refuse_pool_to_others(ctx: OperationContext, pool: bool) -> None:
    """The jar's cash is the whole team's: whoever only records tips records those of a sale."""
    if pool and not ctx.has("tip.manage"):
        raise PermissionDenied(str(POOL_IS_MANAGED))


@operation(
    "tip.tip.sale",
    kind="query",
    permission=RECORD_A_TIP,
    input=SaleSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_sale(ctx: OperationContext, data: SaleSaidIn) -> dict:
    """The sale a tip is recorded on; none said, none (the tip goes to the pool, if the caller may put it there)."""
    refuse_pool_to_others(ctx, data.pool)
    if data.sale_id is None and data.sale is None:
        return NOTHING_SAID
    sale = tipped_sale(data.sale_id, data.sale)
    return {"id": sale.pk, "name": sale.number}


@operation(
    "tip.tip.method",
    kind="query",
    permission=RECORD_A_TIP,
    input=MethodSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_method(ctx: OperationContext, data: MethodSaidIn) -> dict:
    """The payment method a tip was paid with; none said, none (a tip to the pool is in cash)."""
    if data.method_id is None and data.method is None:
        return NOTHING_SAID
    method = find_method(data.method_id, data.method)
    return {"id": method.pk, "name": method.display_name}


@operation(
    "tip.rule.role",
    kind="query",
    permission=CHANGE_THE_SPLIT,
    input=RoleSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_role(ctx: OperationContext, data: RoleSaidIn) -> dict:
    """A role a line of a rule names: one of its pool, or the role that gives or receives in a tip-out."""
    role = role_for(None, data.role or data.from_role or data.to_role)
    return NOTHING_SAID if role is None else {"id": role.pk, "name": role.name}


@operation(
    "tip.rule.roles",
    kind="query",
    permission=CHANGE_THE_SPLIT,
    input=RuleLinesIn,
    output=FoundAllOut,
    ai=INTERNAL,
)
def find_rule_roles(ctx: OperationContext, data: RuleLinesIn) -> dict:
    """Every role the lines of a rule take, as the rule takes them: the pool's, then each tip-out's giver and receiver."""
    said = [(line.role_id, line.role) for line in data.roles or ()]
    for line in data.tip_outs or ():
        said += [(line.from_role_id, line.from_role), (line.to_role_id, line.to_role)]
    found = [role_for(role_id, name) for role_id, name in said]
    return {"ids": [role.pk for role in found], "names": [role.name for role in found]}
