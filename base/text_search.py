"""How the hub finds a piece of text in a column: ignoring case and accents, so «cafe» finds «Café con leche».

PostgreSQL's ``unaccent``, which a migration of ``base`` installs in every hub's database, strips the accents of both
the column and the term, as stores, tills and search engines do.
"""

import unicodedata
from collections.abc import Callable, Iterable
from functools import reduce
from operator import or_

from django.contrib.postgres.lookups import Unaccent
from django.db.models import Case, CharField, Expression, F, Q, TextField, Value, When
from django.db.models.functions import Cast
from django.db.models.lookups import IContains


def contains_text(term: str, *fields: str | Expression) -> Q:
    """The rows where any of ``fields`` contains ``term``, ignoring case and accents.

    A field is a column, a path through relations (``"product__name"``) or an expression; one that is not text (a number, an id) is
    searched as its text. ``%`` and ``_`` in the term are searched as themselves.
    """
    # Unaccent is bilateral: the lookup strips the term's accents as well as the column's.
    return reduce(or_, (Q(IContains(Unaccent(Cast(F(field) if isinstance(field, str) else field, TextField())), term)) for field in fields))


def plain_text(text: str) -> str:
    """``text`` as a search compares it outside the database: lowercase, without accents and with single spaces, so
    «Crustáceos» and «crustaceos » are the same words, as ``contains_text`` finds them."""
    decomposed = unicodedata.normalize("NFD", text.casefold())
    return " ".join("".join(char for char in decomposed if not unicodedata.combining(char)).split())


def named_as[T](rows: Iterable[T], said: str, name: Callable[[T], str]) -> list[T]:
    """The ``rows`` a person names by saying ``said``, as ``plain_text`` compares them: the ones whose ``name`` it is
    whole, else every one whose ``name`` holds it, so a caller tells one from several; none when nothing is said."""
    wanted = plain_text(said)
    if not wanted:
        return []
    rows = list(rows)
    return [row for row in rows if plain_text(name(row)) == wanted] or [
        row for row in rows if wanted in plain_text(name(row))
    ]


def shown_text(column: str, shown: Iterable[tuple[Q, object]]) -> Case:
    """``column`` as a list shows it, to annotate and then search or sort by: the rows that match a condition read
    its text, the rest their own ``column``.

    A row created by itself keeps a fixed English name and the list says it in the reader's language; each text is
    taken in the language active when this is built.
    """
    whens = [When(condition, then=Value(str(text))) for condition, text in shown]
    return Case(*whens, default=F(column), output_field=CharField())
