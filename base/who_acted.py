"""How the data and the papers of the Hub say who did something: a person or an API key by their name, and what no
person did (the system, an automation, a recovery: ``base.actors.by_platform``) as done by the platform, never by the
mark it signs with."""

from typing import Annotated, Any

from django.utils.translation import pgettext
from ninja import Field
from pydantic import AfterValidator, BaseModel

from base.actors import AGENT, by_platform

#: On the field that says whether the platform acted, the fields with whoever acted.
PLATFORM_OF = "platform_of"


def says_platform(field: str, *also: str, unsigned: bool = True) -> Any:
    """The boolean that goes after ``field`` in an output and says whether the platform is who acted there; ``also``,
    the other fields that name the same one. Empty is the platform's too, unless ``unsigned=False``: what may not have
    happened yet (who voided a sale that stands)."""

    def acted(row: dict[str, Any]) -> bool:
        actor = row.get(field) or ""
        return by_platform(actor) if actor else unsigned

    return Field(
        default_factory=acted,
        description=f"No person did it ({field}): the platform (the system, an automation, a recovery).",
        json_schema_extra={PLATFORM_OF: [field, *also]},
    )


def platform_fields(schema: type[BaseModel]) -> dict[str, str]:
    """The fields of ``schema`` with whoever acted, each with the boolean beside it that says whether it was the platform."""
    return {
        named: said
        for said, field in schema.model_fields.items()
        if isinstance(field.json_schema_extra, dict)
        for named in field.json_schema_extra.get(PLATFORM_OF, ())
    }


def person_or_nobody(name: str) -> str:
    """``name`` when it is a person's or an API key's; empty when the platform signed."""
    return "" if by_platform(name) else name


#: The name of a person where the platform is nobody: who serves a table, who took an order, who answers a chat.
PersonName = Annotated[str, AfterValidator(person_or_nobody)]


def name_on_paper(actor: str) -> str:
    """Whoever acted, for a text the server writes: their name, the agent, or that the platform did it, in the active
    language."""
    if actor == AGENT:
        return pgettext("who acted", "ERPlora Agent")
    return pgettext("who acted", "Done by the platform") if by_platform(actor) else actor
