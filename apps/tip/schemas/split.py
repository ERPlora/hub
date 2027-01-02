"""Schemas of the split (TIP-F07 to TIP-F10): the cash tips declared at a working day, the rules of the split and its
preview. A role is said by its id or its name, a rule by its id or its name; money travels in whole cents."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, model_validator

from apps.sale.schemas.fields import Cents, Closed
from apps.staff.schemas.fields import A_ROLE
from base.schemas.assistant import names

SAY_ROLE = _("Choose the role.")
SAY_RULE = _("Say which rule: its id or its name.")
SOME_POINTS = _("Some role of the pool has to have points.")
NOTHING_TO_SPLIT = _("Choose the roles of the pool or add a tip-out to another role.")
NOTHING_TO_CHANGE = _("Say what changes: the name, how it is shared, the roles or the tip-outs.")

T_RULE = gettext_noop("Rule")
T_ROLE = gettext_noop("Role")
T_GIVES = gettext_noop("Role that gives")
T_RECEIVES = gettext_noop("Role that receives")
T_TIP_OUTS = gettext_noop("Tip-outs to another role")
T_POOL = gettext_noop("Roles of the pool")
A_RULE = names("tip.rule.get")
# A rule said by its name is read as the write will find it: the card names it as it is written; beside its id, the card
# neither reads nor shows the words.
A_RULE_SAID = {"name_of": "id", **names("tip.rule.get", by="rule", as_said=True, unless=("id",))}
# A role said by its name on a line of the pool or of a tip-out is read as the rule will find it, the role of Staff;
# beside its id, the card neither reads nor shows the words.
A_POOL_ROLE_SAID = {"name_of": "role_id", **names("tip.rule.role", by="role", as_said=True, unless=("role_id",))}
A_GIVER_SAID = {"name_of": "from_role_id", **names("tip.rule.role", by="from_role", as_said=True, unless=("from_role_id",))}
A_RECEIVER_SAID = {"name_of": "to_role_id", **names("tip.rule.role", by="to_role", as_said=True, unless=("to_role_id",))}

RuleName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
RoleName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Points = Annotated[Decimal, Field(ge=0, le=1000, max_digits=6, decimal_places=2)]
Percent = Annotated[Decimal, Field(gt=0, le=100, max_digits=5, decimal_places=2)]
SplitBy = Literal["hours", "equal"]
TipOutBase = Literal["sales", "tips"]

D_SPLIT_BY = "hours: each person's points times their clocked hours that day; equal: their points alone."


def _said(by_id: UUID | None, by_name: str | None) -> None:
    if by_id is None and by_name is None:
        raise ValueError(str(SAY_ROLE))


# Declarations


class DeclarationIn(Closed):
    model_config = ConfigDict(json_schema_extra={"examples": [{"amount": 1500}]})

    amount: Cents = Field(description="The cash tips received in hand during today's working day, in cents.")


class DeclarationOut(Schema):
    id: UUID = Field(description="The declaration's id.")
    member_id: UUID = Field(description="Whose they are: the caller's record of the team.")
    member_name: str = Field(description="Their name.")
    shift_id: UUID = Field(description="The working day of Time clock they were received in.")
    day: date = Field(description="That working day's business day.")
    amount: int = Field(description="In cents: the last declared.", json_schema_extra={"money": True})
    created_at: datetime = Field(description="When it was first declared, ISO 8601 with its offset.")
    updated_at: datetime = Field(description="When it was last declared, ISO 8601 with its offset.")


# Rules


class PoolRoleIn(Closed):
    role_id: UUID | None = Field(
        None,
        title=T_ROLE,
        json_schema_extra=A_ROLE,
        description="The id of the Staff role; empty when it is named by its name.",
    )
    role: RoleName | None = Field(
        None, title=T_ROLE, description="The role's name, when its id is not known.", json_schema_extra=A_POOL_ROLE_SAID
    )
    points: Points = Field(Decimal(1), description="Its points; 0 puts its people's tips in and gives them nothing.")

    @model_validator(mode="after")
    def _named(self):
        _said(self.role_id, self.role)
        return self


class TipOutIn(Closed):
    from_role_id: UUID | None = Field(
        None,
        title=T_GIVES,
        json_schema_extra=A_ROLE,
        description="The id of the Staff role that gives; empty when it is named by its name.",
    )
    from_role: RoleName | None = Field(
        None, title=T_GIVES, description="Its name, when its id is not known.", json_schema_extra=A_GIVER_SAID
    )
    to_role_id: UUID | None = Field(
        None,
        title=T_RECEIVES,
        json_schema_extra=A_ROLE,
        description="The id of the Staff role that receives; empty when it is named by its name.",
    )
    to_role: RoleName | None = Field(
        None, title=T_RECEIVES, description="Its name, when its id is not known.", json_schema_extra=A_RECEIVER_SAID
    )
    percent: Percent = Field(description="The percentage each person of the role that gives hands over.")
    base: TipOutBase = Field("sales", description="sales: of their day's sales without VAT; tips: of their day's tips.")

    @model_validator(mode="after")
    def _named(self):
        _said(self.from_role_id, self.from_role)
        _said(self.to_role_id, self.to_role)
        return self


def _some_points(roles: list[PoolRoleIn] | None) -> None:
    if roles and not any(line.points for line in roles):
        raise ValueError(str(SOME_POINTS))


class RuleIn(Closed):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "name": "Floor pool",
                    "split_by": "hours",
                    "roles": [{"role": "Waiter", "points": 2}, {"role": "Runner", "points": 1}],
                    "tip_outs": [{"from_role": "Waiter", "to_role": "Bar", "percent": 1.5, "base": "sales"}],
                },
            ],
        }
    )

    name: RuleName = Field(description="Its name, unique in the business (e.g. «Floor pool»).")
    split_by: SplitBy = Field("hours", description=D_SPLIT_BY)
    roles: list[PoolRoleIn] = Field(
        [],
        title=T_POOL,
        description="The roles of its pool: all the day's tips of their people go in and are shared among them.",
    )
    tip_outs: list[TipOutIn] = Field(
        [], title=T_TIP_OUTS, description="What a role hands over to another one before the pool."
    )

    @model_validator(mode="after")
    def _something_to_split(self):
        if not self.roles and not self.tip_outs:
            raise ValueError(str(NOTHING_TO_SPLIT))
        _some_points(self.roles)
        return self


class RuleRefIn(Closed):
    """A rule, by its id or by its name; the id wins."""

    id: UUID | None = Field(
        None,
        title=T_RULE,
        json_schema_extra=A_RULE,
        description="The rule's id; empty when it is named by its name.",
        examples=["0193a1c2-91a2-7db4-8e5f-6a7b8c9d0e1f"],
    )
    rule: RuleName | None = Field(
        None,
        title=T_RULE,
        description="Its name, when its id is not known.",
        json_schema_extra=A_RULE_SAID,
        examples=["Floor pool"],
    )

    @model_validator(mode="after")
    def _named(self):
        if self.id is None and self.rule is None:
            raise ValueError(str(SAY_RULE))
        return self


class RulePatchIn(RuleRefIn):
    """Only what is sent changes; roles or tip-outs sent replace the rule's whole list."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"rule": "Floor pool", "split_by": "equal"},
                {
                    "id": "0193a1c2-91a2-7db4-8e5f-6a7b8c9d0e1f",
                    "roles": [
                        {"role_id": "0193a1c2-a2b3-7ec5-9f6a-7b8c9d0e1f2a", "points": 2},
                        {"role_id": "0193a1c2-b3c4-7fd6-8a7b-8c9d0e1f2a3b", "points": 1},
                    ],
                },
            ],
        }
    )

    name: RuleName | None = Field(None, description="Its new name.")
    split_by: SplitBy | None = Field(None, description=D_SPLIT_BY)
    roles: list[PoolRoleIn] | None = Field(None, title=T_POOL, description="The roles of its pool, all of them.")
    tip_outs: list[TipOutIn] | None = Field(None, title=T_TIP_OUTS, description="Its tip-outs, all of them.")

    @model_validator(mode="after")
    def _something(self):
        if all(getattr(self, field) is None for field in ("name", "split_by", "roles", "tip_outs")):
            raise ValueError(str(NOTHING_TO_CHANGE))
        _some_points(self.roles)
        return self


class PoolRoleOut(Schema):
    role_id: UUID = Field(description="The id of the Staff role.")
    role_name: str = Field(description="The role's name in Staff.")
    points: Decimal = Field(description="Its points; 0: its people put their tips in and receive nothing.")


class TipOutOut(Schema):
    from_role_id: UUID = Field(description="The id of the Staff role that gives.")
    from_role_name: str = Field(description="The name of the role that gives.")
    to_role_id: UUID = Field(description="The id of the Staff role that receives.")
    to_role_name: str = Field(description="The name of the role that receives.")
    percent: Decimal = Field(description="The percentage each person of the role that gives hands over.")
    base: TipOutBase = Field(description="sales: of their day's sales without VAT; tips: of their day's tips.")


class RuleOut(Schema):
    id: UUID = Field(description="The rule's id.")
    name: str = Field(description="Its name, unique in the business.", examples=["Floor pool"])
    split_by: SplitBy = Field(
        description="hours: each person's points times their clocked hours that day; equal: their points alone."
    )
    roles: list[PoolRoleOut] = Field(description="The roles of its pool, by name.")
    tip_outs: list[TipOutOut] = Field(description="Its tip-outs, by the names of their roles.")
    created_at: datetime = Field(description="When it was created, ISO 8601 with its offset.")
    updated_at: datetime = Field(description="When it was last changed, ISO 8601 with its offset.")


class PolicyOut(Schema):
    rules: list[RuleOut] = Field(description="Every rule of the split, by name; none: each tip is whoever served's.")


# Preview


class PreviewIn(Closed):
    day: date | None = Field(None, description="The business day to split; empty: today.", examples=["2026-11-14"])


class PreviewLineOut(Schema):
    member_id: UUID = Field(description="The person's id in Staff.")
    member_name: str = Field(description="Their name.")
    role_name: str = Field(description="Their role in Staff; empty: none.")
    worked_seconds: int | None = Field(description="Seconds clocked that day; empty: no working day that day.")
    tips: int = Field(description="Their own tips of the day, in cents.", json_schema_extra={"money": True})
    declared: int = Field(description="The cash tips they declared that day, in cents.", json_schema_extra={"money": True})
    gives: int = Field(description="What they give (tip-outs and into the pool), in cents.", json_schema_extra={"money": True})
    receives: int = Field(description="What they receive (tip-outs and from the pool), in cents.", json_schema_extra={"money": True})
    total: int = Field(description="What is theirs after the split, in cents.", json_schema_extra={"money": True})


class PreviewOut(Schema):
    day: date = Field(description="The business day previewed.")
    has_rules: bool = Field(description="false: no rule, each tip is whoever served's.")
    open_shifts: bool = Field(
        description="true: a working day of that day is open or waiting for review in Time clock, so it cannot be "
        "approved yet; only read with rules."
    )
    rows: list[PreviewLineOut] = Field(description="A line per person with tips, a declaration or a working day, by name.")
    tips: int = Field(description="All the day's active tips, in cents.", json_schema_extra={"money": True})
    declared: int = Field(description="All the day's declared cash tips, in cents.", json_schema_extra={"money": True})
    unassigned: int = Field(
        description="The pool's tips of no person no rule takes, in cents.", json_schema_extra={"money": True}
    )
