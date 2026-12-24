"""Schemas of the reads that find what a write of Tips takes by the words a person said, each with the names the write
gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema

from apps.sale.schemas.fields import Closed
from apps.tip.schemas import Said, SaleNumber
from apps.tip.schemas.split import PoolRoleIn, RoleName, TipOutIn


class SaleSaidIn(Closed):
    sale_id: UUID | None = Field(None, description="The sale's id.")
    sale: SaleNumber | None = Field(None, description="The sale's number, when its id is not known.")
    pool: bool = Field(False, description="Cash to the pool, of no sale.")


class MethodSaidIn(Closed):
    method_id: UUID | None = Field(None, description="The payment method's id.")
    method: Said | None = Field(None, description="Its name or its type (cash, card…), when its id is not known.")


class RoleSaidIn(Closed):
    """A role of Staff said on a line of a rule, by the name the rule gives it there."""

    role: RoleName | None = Field(None, description="A role of the pool, by its name.")
    from_role: RoleName | None = Field(None, description="The role that gives in a tip-out, by its name.")
    to_role: RoleName | None = Field(None, description="The role that receives in a tip-out, by its name.")


class RuleLinesIn(Closed):
    roles: list[PoolRoleIn] | None = Field(None, description="The roles of a rule's pool.")
    tip_outs: list[TipOutIn] | None = Field(None, description="Its tip-outs to another role.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name as the screens show it, a sale's its number; empty when nothing was said.")


class FoundAllOut(Schema):
    ids: list[UUID] = Field(description="The id of the role each line takes: the pool's, then each tip-out's two.")
    names: list[str] = Field(description="Their names, in the same order.")
