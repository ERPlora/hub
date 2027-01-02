"""The assistant's card of a consent given (``confirm=Confirm(summary=…)``): the words it stores, to read out to the customer."""

from django.utils.translation import gettext_lazy
from live.context import OperationContext

from apps.customer import consent_notice

READ_OUT = gettext_lazy("Read it out loud")


def consent_words(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """Right after the channel, where a card of one line still says it, the words to read out to the customer: the
    ones the consent stores."""
    words = {"name": "notice_text", "label": str(READ_OUT), "kind": "text", "value": str(consent_notice.WORDS)}
    at = next((index + 1 for index, field in enumerate(fields) if field["name"] == "channel"), len(fields))
    return [*fields[:at], words, *fields[at:]]
