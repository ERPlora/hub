"""A check titled after its table («Table 4», «Mesa 4»). Sales keeps that title in the business's language, which the
kitchen, the paper and the search share, and says it to each person in theirs, whoever titled it. Any other title is
someone's own words and stays as written."""

from django.utils import translation
from django.utils.translation import gettext, gettext_noop
from live.context import OperationContext

from base.queries.catalog_images import business_language

TABLE_TITLE = gettext_noop("Table %(number)s")
NUMBER = "%(number)s"


def table_title(number: str, language: str) -> str:
    with translation.override(language):
        return gettext(TABLE_TITLE) % {"number": number}


def retold(label: str, said_in: str, to: str) -> str:
    """``label`` said in ``to`` when it is a table's title in ``said_in`` («Table 4» → «Mesa 4»); any other as written."""
    if said_in == to:
        return label
    with translation.override(said_in):
        before, _, after = gettext(TABLE_TITLE).partition(NUMBER)
    head, rest = label[: len(before)], label[len(before) :]
    if head.casefold() != before.casefold() or not rest.casefold().endswith(after.casefold()):
        return label
    number = rest[: len(rest) - len(after)].strip()
    return table_title(number, to) if number else label


def kept_title(ctx: OperationContext, label: str) -> str:
    """A title as whoever writes it says it, as Sales keeps it."""
    return retold(label, ctx.language, business_language(ctx)) if label else label


def read_title(ctx: OperationContext, label: str, business: str | None = None) -> str:
    """A kept title as whoever reads it says it; ``business``, the business's language when the caller has it."""
    return retold(label, business or business_language(ctx), ctx.language) if label else label
