"""Schemas of a card's groups and tags, the whole set at once, and of who is in each, as a backup carries it."""

from typing import Annotated

from ninja import Field, Schema
from pydantic import ConfigDict

from apps.customer.schemas.contact import EMAIL, PHONE
from apps.customer.schemas.fields import GROUPS, TAGS, CustomerRefIn, GroupId, Page, Reference, TagId
from base.schemas.assistant import IN_OWN_WORDS

#: A group or a tag by the name the person says.
SaidName = Annotated[Reference, Field(json_schema_extra=IN_OWN_WORDS)]


class SetGroupsIn(CustomerRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"customer": "Lucía Martín", "groups": ["VIP", "Hairdressing"]}]}
    )

    group_ids: list[GroupId] = Field(
        [], max_length=200, title=GROUPS, description="The ids of the groups the customer is in."
    )
    groups: list[SaidName] = Field(
        [], max_length=200, description="The names of the groups the customer is in."
    )


class SetTagsIn(CustomerRefIn):
    model_config = ConfigDict(json_schema_extra={"examples": [{"customer": "Lucía Martín", "tags": ["Terrace"]}]})

    tag_ids: list[TagId] = Field(
        [], max_length=200, title=TAGS, description="The ids of the tags the customer has."
    )
    tags: list[SaidName] = Field(
        [], max_length=200, description="The names of the tags the customer has."
    )


class MembershipRow(Schema):
    """The groups and tags a card is in, with the card and each of them by name."""

    customer: str = Field(description="The card's name.")
    phone: str | None = PHONE
    email: str | None = EMAIL
    tax_id: str = Field(description="The card's tax id.")
    groups: list[str] = Field(description="The names of its active groups.")
    tags: list[str] = Field(description="The names of its active tags.")


MembershipPage = Page[MembershipRow]
