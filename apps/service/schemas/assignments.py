"""Schemas of who performs each service: assigning a professional, their own duration and price, and who leaves."""

from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import model_validator

from base.reactions import Reaction

from apps.service.schemas.fields import (
    AN_ASSIGNMENT,
    ASSIGNMENT,
    A_MEMBER,
    A_MEMBER_SAID,
    A_PERFORMED_SERVICE_SAID,
    A_SERVICE,
    EX_ASSIGNMENT_ID,
    EX_MEMBER_ID,
    EX_SERVICE,
    EX_SERVICE_ID,
    SAY_WHICH_SERVICE,
    ByIdIn,
    Cents,
    In,
    Minutes,
    Page,
    PageIn,
    Said,
    _named,
)

SAY_WHICH_MEMBER = _("Say which professional: their id, or their name.")


class AssignmentListIn(PageIn):
    service_id: UUID | None = Field(
        None, description="Only the professionals of this service, by its id.", examples=[EX_SERVICE_ID]
    )
    service: str | None = Field(
        None,
        max_length=200,
        description="Only the professionals of the service with this name.",
        examples=[EX_SERVICE],
    )
    member_id: UUID | None = Field(
        None, description="Only the services of this professional (Staff), by their id.", examples=[EX_MEMBER_ID]
    )
    member: str | None = Field(
        None,
        max_length=200,
        description="Only the services of the professional with this name.",
        examples=["Ana López"],
    )


class EligibleIn(PageIn):
    service_id: UUID | None = Field(None, description="The service, by id.", examples=[EX_SERVICE_ID])
    service: Said | None = Field(None, description="The service, by name.", examples=[EX_SERVICE])

    @model_validator(mode="after")
    def _said(self):
        _named(self.service_id, self.service, SAY_WHICH_SERVICE)
        return self


class AssignIn(In):
    """Assigning someone who already has the service changes their own duration and price."""

    service_id: UUID | None = Field(None, description="The service, by id.", json_schema_extra=A_SERVICE)
    service: Said | None = Field(
        None, description="The service, by name.", json_schema_extra=A_PERFORMED_SERVICE_SAID, examples=[EX_SERVICE]
    )
    member_id: UUID | None = Field(None, description="The professional (Staff), by id.", json_schema_extra=A_MEMBER)
    member: Said | None = Field(
        None, description="The professional (Staff), by name.", json_schema_extra=A_MEMBER_SAID, examples=["Ana López"]
    )
    custom_duration: Minutes | None = Field(
        None, description="Their own duration in minutes; none = the service's.", examples=[40]
    )
    custom_price: Cents | None = Field(
        None, description="Their own price in cents (minor units of the business's currency); none = the service's.",
        examples=[3000],
    )
    is_primary: bool = Field(
        False, description="Whether it is their main service (one per professional); assigning again without it keeps it.",
        examples=[True],
    )

    @model_validator(mode="after")
    def _said(self):
        _named(self.service_id, self.service, SAY_WHICH_SERVICE)
        _named(self.member_id, self.member, SAY_WHICH_MEMBER)
        return self


class AssignmentRefIn(ByIdIn):
    id: UUID = Field(
        title=ASSIGNMENT,
        description="The assignment's id, from service.assignment.list.",
        json_schema_extra=AN_ASSIGNMENT,
        examples=[EX_ASSIGNMENT_ID],
    )


class AssignmentPatchIn(AssignmentRefIn):
    """Only the fields sent change; ``null`` removes an own duration or price."""

    custom_duration: Minutes | None = Field(
        None, description="Own duration in minutes; null = the service's.", examples=[35]
    )
    custom_price: Cents | None = Field(
        None, description="Own price in cents (minor units of the business's currency); null = the service's.",
        examples=[None],
    )
    is_primary: bool | None = Field(
        None, description="Make it (true) or stop it being (false) their main service."
    )
    is_active: bool | None = Field(
        None, description="Switch the assignment on (true) or off (false).", examples=[False]
    )


class MemberReleaseIn(Reaction):
    """The payload of ``staff.member.terminated``."""

    id: UUID = Field(description="The professional who left.")


class AssignmentOut(Schema):
    id: UUID = Field(description="The assignment's id.")
    service_id: UUID = Field(description="The service's id.")
    service_name: str = Field(description="The service's name.")
    member_id: UUID = Field(description="The professional's id (Staff).")
    member_name: str = Field(description="The professional's full name.")
    custom_duration: int | None = Field(description="Their own duration in minutes; null = the service's.")
    custom_price: int | None = Field(
        description="Their own price in cents; null = the service's.", json_schema_extra={"money": True}
    )
    is_primary: bool = Field(description="Whether it is their main service.")
    is_active: bool = Field(description="Whether the assignment is on: an assignment switched off is not eligible.")
    duration: int = Field(
        description="What it lasts with this professional: their own duration or the service's."
    )
    price: int = Field(
        description="What it costs with this professional: their own price or the service's.",
        json_schema_extra={"money": True},
    )


class AssignmentDetailOut(AssignmentOut):
    label: str = Field(description="How a person tells it apart: the service and the professional, «Haircut · Ana López».")


class EligibleOut(Schema):
    member_id: UUID = Field(description="The professional's id (Staff).")
    full_name: str = Field(description="The professional's full name.")
    color: str = Field(description="The professional's colour in the diary, #rrggbb; empty for none.")
    custom_duration: int | None = Field(description="Their own duration in minutes; null = the service's.")
    custom_price: int | None = Field(
        description="Their own price in cents; null = the service's.", json_schema_extra={"money": True}
    )
    is_primary: bool = Field(description="Whether it is their main service.")
    duration: int = Field(description="What it lasts with this professional, in minutes.")
    price: int = Field(
        description="What it costs with this professional, in cents.", json_schema_extra={"money": True}
    )


class ReleasedOut(Schema):
    removed: int = Field(description="How many assignments were removed.")


AssignmentPage = Page[AssignmentOut]
EligiblePage = Page[EligibleOut]
