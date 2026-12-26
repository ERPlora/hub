"""Finding a table by what a person types in a search: its number, or the name the screens give it."""

from django.db.models import Q
from django.utils.translation import gettext

from base.text_search import contains_text, plain_text


def finds_table(typed: str, *fields: str) -> Q:
    """The rows whose ``fields`` hold what was typed. The screens name a table «Table 3» («Mesa 3») and it is kept as
    «3», so that word before the number, in the reader's language, finds what the number does."""
    found = contains_text(typed.strip(), *fields)
    first, *rest = typed.split() or [""]
    if plain_text(first) == plain_text(gettext("Table %(number)s") % {"number": ""}):
        found |= contains_text(" ".join(rest), *fields)
    return found
