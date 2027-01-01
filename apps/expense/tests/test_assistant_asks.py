"""That a person's own words bring the tools of Expenses a screen opens, which say no asks: the app's groups of words
(``assistant_synonyms``) say in Spanish what its operations name in English. The asks its other tools say are ranked, app
by app, in ``base/tests/test_assistant_asks.py``."""

from apps.invoice.tests.conftest import catalog_of, make_user
from base.tests.test_assistant_asks import by_group_test

__all__ = ["catalog_of", "make_user"]

#: A request, the tool it asks for and a word of the group without which that tool is not among the first ten.
BY_GROUP = [
    ("expense.expense.file", "dame el documento de ese gasto", "ese gasto"),
    ("expense.statement.upload", "guarda este extracto del banco", "extracto"),
    ("expense.charge.list", "¿qué cargos del banco siguen sin factura?", "cargo del banco"),
    ("expense.charge.mark_not_needed", "ese cargo del banco no necesita factura", "necesita factura"),
    ("expense.reading.retry", "vuelve a leer el documento de ese gasto", "vuelve a leer"),
    ("expense.expense.upload", "guárdame esta factura de la luz en gastos", "to my expenses"),
]

test_a_request_reaches_the_tool_of_a_screen_by_the_words_of_the_app = by_group_test(BY_GROUP)
