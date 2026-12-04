"""What only the public booking page needs: whose page it is (the business's name, its logo and the privacy policy its
form links to) and the trap field of its form, which a person never sees and a robot fills in. The customer's personal
link names the same business, with the same logo: the business's own (Settings › Business, ``base.business_logo``)."""

from typing import Annotated

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from ninja import Field, Schema
from pydantic import model_validator
from pydantic.json_schema import SkipJsonSchema

from base.operations import business_name, privacy_policy_url
from base.queries.business_logo import logo_url

# Says nothing of why: a robot learns nothing, and a person still has a way to book.
NOT_TAKEN = _("We could not take this booking. Try again, or call the business.")


BusinessName = Annotated[str, Field(description="The business's name, as erplora.com registered it; empty in a demo.")]
LogoUrl = Annotated[str, Field(description="Where the business's own address serves its logo; empty = none.")]


class LinkOwnerOut(Schema):
    business_name: BusinessName
    logo_url: LogoUrl

    @classmethod
    def owner(cls, ctx: OperationContext) -> dict:
        """Whose page or link it is, for ``ctx``'s business: read as the platform, as nobody signed in reads it."""
        return {
            "business_name": business_name(ctx.scope),
            "logo_url": logo_url(ctx.scope),
        }


class PageOwnerOut(Schema):
    business_name: BusinessName
    privacy_policy_url: str = Field(description="The privacy policy the booking form links to.")
    logo_url: LogoUrl

    @classmethod
    def owner(cls, ctx: OperationContext) -> dict:
        return LinkOwnerOut.owner(ctx) | {"privacy_policy_url": privacy_policy_url()}


class TrapIn(Schema):
    # Out of the OpenAPI and the assistant's tools: only the page's form sends it, and a person leaves it empty.
    # Any value, not only text: a wrong type would be refused by name, and the refusal never names this field.
    website: SkipJsonSchema[object] = Field("", description="The form's hidden field: empty, or the booking is refused.")

    @model_validator(mode="after")
    def _not_a_robot(self):
        if self.website:
            raise ValueError(str(NOT_TAKEN))
        return self
