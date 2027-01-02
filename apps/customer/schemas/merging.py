"""Schemas of merging a duplicate card into the one that stays, and of finding that duplicate as the merge does."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict, field_validator

from apps.customer.schemas.fields import (
    ABSORBED_REF_MISSING,
    A_CUSTOMER,
    CUSTOMER,
    DUPLICATE_CUSTOMER,
    CustomerRefIn,
    Reference,
    _named_unless,
)
from base.schemas.assistant import names, unless_given

#: The card that stays and the duplicate said in words, each read as the merge finds it; beside its own id, left unread.
#: Unlike the words of every other write, they are never said as said: a merge cannot be undone, so the card names the two
#: cards it joins or leaves the datum out.
A_MERGE_TARGET = {"name_of": "id", **unless_given(names("customer.customer.merge_target", by="customer"), "id")}
A_DUPLICATE = unless_given(names("customer.customer.duplicate", by="absorbed"), "absorbed_id")
DUPLICATE_REFERENCE = "The duplicate's name (or a part of it), phone or email, when its id is not known."


class MergeIn(CustomerRefIn):
    """``id``/``customer`` is the card that stays; ``absorbed_id``/``absorbed`` the duplicate."""

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"customer": "Lucía Martín Pérez", "absorbed": "Lucia M."}]}
    )

    id: UUID | None = Field(
        None,
        title=CUSTOMER,
        description="The id of the card that stays.",
        json_schema_extra=A_CUSTOMER,
    )
    customer: Reference | None = Field(
        None,
        validate_default=True,
        description="The card that stays: its name (or a part of it), phone or email, when its id is not known.",
        json_schema_extra=A_MERGE_TARGET,
    )
    absorbed_id: UUID | None = Field(
        None,
        title=DUPLICATE_CUSTOMER,
        description="The duplicate's id: it is merged into the card that stays.",
        json_schema_extra=A_CUSTOMER,
    )
    absorbed: Reference | None = Field(
        None,
        validate_default=True,
        title=DUPLICATE_CUSTOMER,
        description=DUPLICATE_REFERENCE,
        json_schema_extra=A_DUPLICATE,
    )

    _absorbed_named = field_validator("absorbed")(_named_unless("absorbed_id", ABSORBED_REF_MISSING))


class DuplicateRefIn(Schema):
    """The duplicate a merge absorbs: ``absorbed_id``, or its name (or a part of it), phone or email."""

    absorbed_id: UUID | None = Field(None, description="The duplicate's id.")
    absorbed: Reference | None = Field(None, validate_default=True, description=DUPLICATE_REFERENCE)

    _absorbed_named = field_validator("absorbed")(_named_unless("absorbed_id", ABSORBED_REF_MISSING))
