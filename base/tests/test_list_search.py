"""The search of a list the browser searches, as its table does: the text, trimmed and in any case, inside any of the
fields its screen searches; an empty one keeps every row."""

from base.list_search import matching

ROWS = [{"name": "Ana Ruiz", "email": "ana@salon.example"}, {"name": "Bea", "email": None}]


def test_a_row_matches_when_any_of_its_searched_fields_holds_the_text_in_any_case():
    assert matching(ROWS, " RUIZ ", ("name", "email")) == ROWS[:1]
    assert matching(ROWS, "salon", ("name", "email")) == ROWS[:1]


def test_a_field_the_screen_does_not_search_never_matches():
    assert matching(ROWS, "salon", ("name",)) == []


def test_without_a_search_every_row_is_kept():
    assert matching(ROWS, None, ("name",)) == ROWS
    assert matching(ROWS, "   ", ("name",)) == ROWS
