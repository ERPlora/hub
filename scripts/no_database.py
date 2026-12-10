"""A pytest plugin, ``-p scripts.no_database``, that skips every test that needs a database: the ones marked
``django_db`` (on themselves, their class or their module) and the ones a fixture reaches one through. A skip mark is
read before any fixture is set up, so none of them opens a database, and the summary counts them, on xdist's workers too.
``scripts/checks.sh fast`` runs the tests that walk the whole repository with it: without a database those stop on an
error instead of on what they check, and the CI runs them.
"""

import pytest

#: pytest-django's fixture under every fixture that opens the database (db, transactional_db and the ones built on them).
DATABASE_SETUP = "django_db_setup"
NEEDS_A_DATABASE = pytest.mark.skip(reason="needs a database: the CI runs it")


def needs_a_database(item: pytest.Item) -> bool:
    return item.get_closest_marker("django_db") is not None or DATABASE_SETUP in getattr(item, "fixturenames", ())


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    for item in items:
        if needs_a_database(item):
            item.add_marker(NEEDS_A_DATABASE)
